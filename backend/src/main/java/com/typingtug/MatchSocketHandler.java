package com.typingtug;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Component
public class MatchSocketHandler extends TextWebSocketHandler {
  private final MatchRegistry matches;
  private final TournamentCatalogService tournament;
  private final FreeRoomService freeRooms;
  private final ObjectMapper json = new ObjectMapper();
  private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<String, WebSocketSession>();
  private final Map<String, Long> lastAudienceEffectAt = new ConcurrentHashMap<String, Long>();
  private final Map<String, PendingEffect> pendingEffects = new LinkedHashMap<String, PendingEffect>();
  private final Map<String, Boolean> dirtyMatches = new ConcurrentHashMap<String, Boolean>();
  private final Map<String, String> activeOfficialMatchKeys = new ConcurrentHashMap<String, String>();

  public MatchSocketHandler(MatchRegistry matches, TournamentCatalogService tournament, FreeRoomService freeRooms) {
    this.matches = matches;
    this.tournament = tournament;
    this.freeRooms = freeRooms;
  }

  @Override public void afterConnectionEstablished(WebSocketSession session) throws IOException {
    sessions.put(session.getId(), session);
    send(session, idleMatchState());
  }

  @Override public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
    sessions.remove(session.getId());
    tournament.disconnect(session.getId());
    freeRooms.disconnect(session.getId());
    broadcastPlatformStatesQuietly();
    broadcastRolesQuietly();
  }

  @Override protected void handleTextMessage(WebSocketSession session, TextMessage payload) throws IOException {
    Map<String, Object> event;
    try { event = json.readValue(payload.getPayload(), new TypeReference<Map<String, Object>>() { }); }
    catch (IOException invalid) { error(session, "消息格式错误。"); return; }
    String type = text(event.get("type"));
    if ("identity:set".equals(type)) identify(session, event);
    else if ("event:create".equals(type)) eventAction(session, tournament.createEvent(session.getId(), text(event.get("name"))));
    else if ("event:replace".equals(type)) eventAction(session, tournament.replaceEvent(session.getId(), text(event.get("eventId")), text(event.get("name"))));
    else if ("event:select".equals(type)) eventAction(session, tournament.selectEvent(session.getId(), text(event.get("eventId"))));
    else if ("event:team:create".equals(type)) eventAction(session, tournament.createTeam(session.getId(), text(event.get("name"))));
    else if ("event:team:join".equals(type)) eventAction(session, tournament.joinTeam(session.getId(), text(event.get("teamId"))));
    else if ("event:team:leave".equals(type)) eventAction(session, tournament.leaveTeam(session.getId()));
    else if ("event:team:dissolve".equals(type)) eventAction(session, tournament.dissolveTeam(session.getId()));
    else if ("event:team:rename".equals(type)) eventAction(session, tournament.renameTeam(session.getId(), text(event.get("name"))));
    else if ("event:team:ready".equals(type)) eventAction(session, tournament.setReady(session.getId(), Boolean.TRUE.equals(event.get("ready"))));
    else if ("event:admin:generate".equals(type)) eventAction(session, tournament.lockAndGenerate(session.getId(), System.currentTimeMillis()));
    else if ("event:admin:unlock".equals(type)) eventAction(session, tournament.unlock(session.getId()));
    else if ("event:admin:publish".equals(type)) eventAction(session, tournament.publishCurrentRound(session.getId()));
    else if ("event:admin:swap".equals(type)) eventAction(session, tournament.swapDraftTeams(session.getId(), text(event.get("firstTeamId")), text(event.get("secondTeamId")), text(event.get("reason"))));
    else if ("event:admin:start".equals(type)) startTournamentMatch(session, text(event.get("matchId")));
    else if ("free:room:create".equals(type)) freeAction(session, freeRooms.createRoom(session.getId(), text(event.get("name")), text(event.get("mode"))));
    else if ("free:room:enter".equals(type)) freeAction(session, freeRooms.enterRoom(session.getId(), text(event.get("roomId"))));
    else if ("free:room:leave".equals(type)) freeAction(session, freeRooms.leaveRoom(session.getId()));
    else if ("free:room:close".equals(type)) freeAction(session, freeRooms.closeRoom(session.getId()));
    else if ("free:side:join".equals(type)) freeAction(session, freeRooms.joinSide(session.getId(), text(event.get("side"))));
    else if ("free:side:leave".equals(type)) freeAction(session, freeRooms.leaveSide(session.getId()));
    else if ("free:side:ready".equals(type)) freeAction(session, freeRooms.setReady(session.getId(), Boolean.TRUE.equals(event.get("ready"))));
    else if ("free:match:start".equals(type)) startFreeMatch(session);
    else if ("spectator:toggle".equals(type)) toggleSpectator(session, event);
    else if ("spectator:effect".equals(type)) audienceEffect(session, text(event.get("code")));
    else if ("event:admin:pause".equals(type) || "free:match:pause".equals(type)) controlMatch(session, true);
    else if ("event:admin:resume".equals(type) || "free:match:resume".equals(type)) controlMatch(session, false);
    else if ("input:update".equals(type)) input(session, event);
    else error(session, "不支持的事件类型。");
  }

  private void identify(WebSocketSession session, Map<String, Object> event) throws IOException {
    tournament.identify(session.getId(), text(event.get("employeeNo")));
    send(session, tournament.publicStateFor(session.getId()));
    send(session, freeRooms.publicStateFor(session.getId()));
    sendMatchRole(session);
    broadcastPlatformStates();
  }

  private void eventAction(WebSocketSession session, TournamentService.Result result) throws IOException {
    if (result.error != null) { error(session, result.error); return; }
    broadcastPlatformStates();
    for (WebSocketSession target : sessions.values()) sendMatchRole(target);
  }

  private void freeAction(WebSocketSession session, FreeRoomService.Result result) throws IOException {
    if (result.error != null) { error(session, result.error); return; }
    broadcastPlatformStates();
    for (WebSocketSession target : sessions.values()) sendMatchRole(target);
  }

  private void startTournamentMatch(WebSocketSession session, String bracketMatchId) throws IOException {
    TournamentService.StartResult prepared = tournament.prepareMatch(session.getId(), bracketMatchId);
    if (prepared.error != null) { error(session, prepared.error); return; }
    String eventId = tournament.currentEventId(session.getId());
    String key = "official:" + eventId + ":" + prepared.matchId;
    MatchRegistry.StartResult started = matches.start(key, "OFFICIAL", eventId, prepared.assignments, System.currentTimeMillis());
    if (started.error != null) { tournament.rollbackPreparedMatch(eventId, prepared.matchId); error(session, started.error); broadcastPlatformStates(); return; }
    activeOfficialMatchKeys.put(eventId, key);
    matchStarted(key);
  }

  private void startFreeMatch(WebSocketSession session) throws IOException {
    FreeRoomService.StartResult prepared = freeRooms.prepareMatch(session.getId());
    if (prepared.error != null) { error(session, prepared.error); return; }
    MatchRegistry.StartResult started = matches.start(prepared.matchKey, "FREE", prepared.roomId, prepared.assignments, System.currentTimeMillis());
    if (started.error != null) { freeRooms.rollbackPreparedMatch(prepared.roomId); error(session, started.error); broadcastPlatformStates(); return; }
    matchStarted(prepared.matchKey);
  }

  private void matchStarted(String key) throws IOException {
    for (WebSocketSession target : sessions.values()) sendMatchRole(target);
    broadcastMatchState(key);
    sendSentences(key);
    broadcastPlatformStates();
  }

  private void input(WebSocketSession session, Map<String, Object> event) throws IOException {
    String key = matches.playerMatchKey(session.getId());
    MatchService match = matches.match(key);
    if (match == null) { error(session, "你不是当前对局参赛者。"); return; }
    long sequence = event.get("sequence") instanceof Number ? ((Number) event.get("sequence")).longValue() : -1;
    MatchService.InputResult result = match.input(session.getId(), sequence, text(event.get("inputBuffer")), System.currentTimeMillis());
    if (result.error != null) { error(session, result.error); return; }
    if (result.completed) send(session, match.sentenceFor(session.getId()));
    Map<String, Object> message = new LinkedHashMap<String, Object>();
    message.put("type", "player:input-result"); message.put("confirmedPrefixLength", result.confirmed); message.put("playerScore", result.score); message.put("completed", result.completed);
    message.put("positionStates", result.positionStates); message.put("correctionDeadlineAt", result.correctionDeadlineAt); send(session, message);
    dirtyMatches.put(key, Boolean.TRUE);
    recordEnded(key);
  }

  private void toggleSpectator(WebSocketSession session, Map<String, Object> event) throws IOException {
    boolean active = Boolean.TRUE.equals(event.get("active"));
    String context = text(event.get("context"));
    if (!"FREE".equals(context)) {
      TournamentService.Result result = tournament.setSpectating(session.getId(), active);
      if (result.error != null) { error(session, result.error); return; }
    }
    Map<String, Object> response = new LinkedHashMap<String, Object>(); response.put("type", "spectator:state"); response.put("active", active); send(session, response);
    sendMatchRole(session);
    broadcastPlatformStates();
    String key = matchKeyForViewer(session.getId());
    if (key != null) broadcastMatchState(key);
  }

  private void controlMatch(WebSocketSession session, boolean pause) throws IOException {
    String key = matchKeyForViewer(session.getId());
    MatchRegistry.Slot slot = matches.slot(key);
    if (slot == null || !canControl(session.getId(), slot)) { error(session, "你没有本场比赛的主持权限。"); return; }
    MatchService.ControlResult result = pause ? slot.match.pause(System.currentTimeMillis()) : slot.match.resume(System.currentTimeMillis());
    if (result.error != null) { error(session, result.error); return; }
    if ("OFFICIAL".equals(slot.kind)) tournament.recordAdministrativeAction(session.getId(), slot.referenceId, pause ? "PAUSE_MATCH" : "RESUME_MATCH", pause ? "暂停当前比赛" : "继续当前比赛");
    broadcastMatchState(key);
  }

  private void audienceEffect(WebSocketSession session, String code) throws IOException {
    String key = matchKeyForViewer(session.getId());
    MatchService match = matches.match(key);
    if (match == null || match.isPlayer(session.getId())) { error(session, "只有当前对局观战者可以发送助威互动。"); return; }
    String label = effectLabel(code);
    if (label == null) { error(session, "不支持的助威互动。"); return; }
    long now = System.currentTimeMillis();
    Long previous = lastAudienceEffectAt.get(session.getId());
    if (previous != null && now - previous < 3000) { error(session, "助威太快了，请 3 秒后再试。"); return; }
    lastAudienceEffectAt.put(session.getId(), now);
    String effectKey = key + ":" + code;
    synchronized (pendingEffects) {
      PendingEffect effect = pendingEffects.get(effectKey);
      if (effect == null) pendingEffects.put(effectKey, new PendingEffect(key, code, label, tournament.employeeNoFor(session.getId())));
      else effect.count++;
    }
  }

  @Scheduled(fixedDelay = 100) public void advanceClock() {
    List<String> changed = matches.tick(System.currentTimeMillis());
    for (String key : changed) {
      sendSentencesQuietly(key);
      recordEndedQuietly(key);
    }
    for (String key : new ArrayList<String>(dirtyMatches.keySet())) {
      dirtyMatches.remove(key);
      if (!changed.contains(key)) changed.add(key);
    }
    for (String key : changed) broadcastMatchStateQuietly(key);
  }

  @Scheduled(fixedDelay = 500) public void flushAudienceEffects() {
    Map<String, PendingEffect> effects;
    synchronized (pendingEffects) {
      if (pendingEffects.isEmpty()) return;
      effects = new LinkedHashMap<String, PendingEffect>(pendingEffects);
      pendingEffects.clear();
    }
    for (PendingEffect effect : effects.values()) {
      Map<String, Object> event = new LinkedHashMap<String, Object>();
      event.put("type", "spectator:effect"); event.put("code", effect.code); event.put("label", effect.label);
      event.put("sender", effect.sender); event.put("count", effect.count); event.put("at", System.currentTimeMillis());
      broadcastToMatchQuietly(effect.matchKey, event);
    }
  }

  private void recordEnded(String key) throws IOException {
    MatchRegistry.Slot slot = matches.slot(key);
    if (slot == null) return;
    Map<String, Object> ended = slot.match.ended();
    if (ended == null) return;
    broadcastToMatch(key, ended);
    if ("OFFICIAL".equals(slot.kind)) {
      tournament.finishActiveMatch(slot.referenceId, text(ended.get("winner")), number(ended.get("teamAScore")), number(ended.get("teamBScore")), System.currentTimeMillis());
      activeOfficialMatchKeys.remove(slot.referenceId, key);
    } else {
      freeRooms.finishMatch(slot.referenceId, text(ended.get("winner")), number(ended.get("teamAScore")), number(ended.get("teamBScore")));
    }
    matches.remove(key);
    broadcastPlatformStates();
    for (WebSocketSession target : sessions.values()) sendMatchRole(target);
  }

  private void sendMatchRole(WebSocketSession session) throws IOException {
    if (!session.isOpen()) return;
    String key = matchKeyForViewer(session.getId());
    MatchRegistry.Slot slot = matches.slot(key);
    MatchService match = slot == null ? null : slot.match;
    boolean participant = match != null && match.isPlayer(session.getId());
    boolean spectator = match != null && !participant;
    Map<String, Object> role = new LinkedHashMap<String, Object>();
    role.put("type", "match:role"); role.put("participant", participant); role.put("team", participant ? match.teamFor(session.getId()) : null);
    role.put("spectator", spectator); role.put("waiting", match == null); role.put("context", slot == null ? null : slot.kind);
    role.put("roomId", slot != null && "FREE".equals(slot.kind) ? slot.referenceId : null); role.put("controller", slot != null && canControl(session.getId(), slot));
    send(session, role);
  }

  private String matchKeyForViewer(String sessionId) {
    String playerKey = matches.playerMatchKey(sessionId);
    if (playerKey != null) return playerKey;
    String freeKey = freeRooms.activeMatchKeyFor(sessionId);
    if (matches.match(freeKey) != null) return freeKey;
    String officialKey = activeOfficialMatchKeys.get(tournament.currentEventId(sessionId));
    if (matches.match(officialKey) != null && (tournament.isSpectating(sessionId) || tournament.canAdmin(sessionId))) return officialKey;
    return null;
  }

  private boolean canControl(String sessionId, MatchRegistry.Slot slot) {
    return "OFFICIAL".equals(slot.kind) ? tournament.canAdmin(sessionId) : freeRooms.isOwner(sessionId, slot.referenceId) || tournament.canAdmin(sessionId);
  }

  private void sendSentences(String key) throws IOException {
    MatchService match = matches.match(key);
    if (match == null) return;
    for (WebSocketSession session : sessions.values()) {
      if (!key.equals(matches.playerMatchKey(session.getId()))) continue;
      Map<String, Object> sentence = match.sentenceFor(session.getId());
      if (sentence != null) send(session, sentence);
    }
  }

  private void broadcastMatchState(String key) throws IOException {
    MatchService match = matches.match(key);
    if (match == null) return;
    Map<String, Object> state = match.publicState();
    state.put("spectatorCount", sessions.values().stream().filter(session -> key.equals(matchKeyForViewer(session.getId())) && !match.isPlayer(session.getId())).count());
    broadcastToMatch(key, state);
  }

  private void broadcastPlatformStates() throws IOException {
    for (WebSocketSession session : sessions.values()) {
      send(session, tournament.publicStateFor(session.getId()));
      send(session, freeRooms.publicStateFor(session.getId()));
    }
  }

  private void broadcastToMatch(String key, Map<String, Object> event) throws IOException {
    for (WebSocketSession session : sessions.values()) if (key.equals(matchKeyForViewer(session.getId()))) send(session, event);
  }

  private static Map<String, Object> idleMatchState() {
    Map<String, Object> state = new LinkedHashMap<String, Object>();
    state.put("type", "match:state"); state.put("matchId", null); state.put("phase", "LOBBY"); state.put("playerCount", 0);
    state.put("teamACount", 0); state.put("teamBCount", 0); state.put("teamAScore", 0); state.put("teamBScore", 0); state.put("scoreDifference", 0);
    state.put("ropePosition", 50); state.put("warning", false); state.put("warningGap", MatchService.WARNING_GAP); state.put("trailingTeam", null); state.put("trailingBy", 0); state.put("deadlineAt", null); state.put("players", new ArrayList<Object>()); state.put("spectatorCount", 0);
    return state;
  }

  private static String effectLabel(String code) {
    if ("cheer-steady".equals(code)) return "稳住节奏";
    if ("cheer-push".equals(code)) return "继续拉开";
    if ("cheer-sprint".equals(code)) return "最后冲刺";
    if ("flower".equals(code)) return "鲜花助威";
    if ("bomb".equals(code)) return "能量冲击";
    return null;
  }

  private void send(WebSocketSession session, Map<String, Object> event) throws IOException { if (event != null && session.isOpen()) synchronized (session) { session.sendMessage(new TextMessage(json.writeValueAsString(event))); } }
  private void error(WebSocketSession session, String message) throws IOException { Map<String, Object> event = new LinkedHashMap<String, Object>(); event.put("type", "error"); event.put("message", message); send(session, event); }
  private static String text(Object value) { return value == null ? "" : String.valueOf(value); }
  private static int number(Object value) { return value instanceof Number ? ((Number) value).intValue() : 0; }
  private void broadcastPlatformStatesQuietly() { try { broadcastPlatformStates(); } catch (IOException ignored) { } }
  private void broadcastRolesQuietly() { try { for (WebSocketSession session : sessions.values()) sendMatchRole(session); } catch (IOException ignored) { } }
  private void broadcastMatchStateQuietly(String key) { try { broadcastMatchState(key); } catch (IOException ignored) { } }
  private void sendSentencesQuietly(String key) { try { sendSentences(key); } catch (IOException ignored) { } }
  private void recordEndedQuietly(String key) { try { recordEnded(key); } catch (IOException ignored) { } }
  private void broadcastToMatchQuietly(String key, Map<String, Object> event) { try { broadcastToMatch(key, event); } catch (IOException ignored) { } }

  private static final class PendingEffect {
    final String matchKey, code, label, sender;
    int count = 1;
    PendingEffect(String matchKey, String code, String label, String sender) { this.matchKey = matchKey; this.code = code; this.label = label; this.sender = sender; }
  }

}
