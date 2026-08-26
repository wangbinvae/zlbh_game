package com.typingtug;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Keeps the active official events separate while reusing the established
 * single-event tournament rules in {@link TournamentService}.
 */
@Service
public class TournamentCatalogService {
  static final int MAX_EVENTS = 3;

  private final String configuredAdmins;
  private final Map<String, TournamentService> events = new LinkedHashMap<String, TournamentService>();
  private final Map<String, String> selectedEventIds = new LinkedHashMap<String, String>();
  private final Map<String, String> identities = new LinkedHashMap<String, String>();

  public TournamentCatalogService(@Value("${tug.admin.employee-nos:W32299}") String configuredAdmins) {
    this.configuredAdmins = configuredAdmins;
    TournamentService initial = new TournamentService(configuredAdmins);
    events.put(initial.currentEventId(), initial);
  }

  public synchronized void identify(String sessionId, String employeeNo) {
    identities.put(sessionId, employeeNo);
    for (TournamentService event : events.values()) event.identify(sessionId, employeeNo);
    selectedEventIds.putIfAbsent(sessionId, firstEventId());
  }

  public synchronized void disconnect(String sessionId) {
    for (TournamentService event : events.values()) event.disconnect(sessionId);
    selectedEventIds.remove(sessionId);
    identities.remove(sessionId);
  }

  public synchronized TournamentService.Result selectEvent(String sessionId, String eventId) {
    if (!events.containsKey(eventId)) return TournamentService.Result.error("该赛事不存在或已经关闭。");
    TournamentService previous = selectedEvent(sessionId);
    if (previous != null && !previous.currentEventId().equals(eventId)) previous.setSpectating(sessionId, false);
    selectedEventIds.put(sessionId, eventId);
    return TournamentService.Result.ok();
  }

  public synchronized TournamentService.Result createEvent(String sessionId, String name) {
    if (!canAdmin(sessionId)) return TournamentService.Result.error("只有平台管理员可以创建官方赛事。");
    if (events.size() >= MAX_EVENTS) return TournamentService.Result.error("最多只能同时开放 3 场赛事，请先更换其中一场。");
    TournamentService event = new TournamentService(configuredAdmins);
    identifyAll(event);
    TournamentService.Result result = event.createEvent(sessionId, name);
    if (result.error != null) return result;
    events.put(event.currentEventId(), event);
    selectedEventIds.put(sessionId, event.currentEventId());
    return TournamentService.Result.ok();
  }

  public synchronized TournamentService.Result replaceEvent(String sessionId, String eventId, String name) {
    if (!canAdmin(sessionId)) return TournamentService.Result.error("只有平台管理员可以更换官方赛事。");
    TournamentService target = events.get(eventId);
    if (target == null) return TournamentService.Result.error("请先选择要更换的赛事。");
    Map<String, Object> targetState = target.publicStateFor(sessionId);
    if (targetState.get("activeMatchId") != null) return TournamentService.Result.error("所选赛事仍有比赛进行中，暂不能更换。");
    List<?> teams = (List<?>) targetState.get("teams");
    if ((!teams.isEmpty() || Boolean.TRUE.equals(targetState.get("locked"))) && !"COMPLETED".equals(targetState.get("status"))) {
      return TournamentService.Result.error("所选赛事已有战队或赛程，请完成本届赛事后再更换。");
    }

    TournamentService replacement = new TournamentService(configuredAdmins);
    identifyAll(replacement);
    TournamentService.Result result = replacement.createEvent(sessionId, name);
    if (result.error != null) return result;

    String replacementId = replacement.currentEventId();
    Map<String, TournamentService> reordered = new LinkedHashMap<String, TournamentService>();
    for (Map.Entry<String, TournamentService> entry : events.entrySet()) {
      if (entry.getKey().equals(eventId)) reordered.put(replacementId, replacement);
      else reordered.put(entry.getKey(), entry.getValue());
    }
    events.clear();
    events.putAll(reordered);
    for (Map.Entry<String, String> selection : selectedEventIds.entrySet()) {
      if (eventId.equals(selection.getValue())) selection.setValue(replacementId);
    }
    selectedEventIds.put(sessionId, replacementId);
    return TournamentService.Result.ok();
  }

  public synchronized Map<String, Object> publicStateFor(String sessionId) {
    TournamentService current = selectedEvent(sessionId);
    Map<String, Object> state = new LinkedHashMap<String, Object>(current.publicStateFor(sessionId));
    List<Map<String, Object>> summaries = new ArrayList<Map<String, Object>>();
    for (TournamentService event : events.values()) {
      Map<String, Object> source = event.publicStateFor(sessionId);
      Map<String, Object> summary = new LinkedHashMap<String, Object>();
      summary.put("id", source.get("id"));
      summary.put("name", source.get("name"));
      summary.put("createdAt", source.get("createdAt"));
      summary.put("status", source.get("status"));
      summary.put("teamCount", ((List<?>) source.get("teams")).size());
      summaries.add(summary);
    }
    state.put("events", summaries);
    @SuppressWarnings("unchecked")
    Map<String, Object> me = (Map<String, Object>) state.get("me");
    me.put("selectedEventId", current.currentEventId());
    return state;
  }

  public synchronized TournamentService.Result createTeam(String sessionId, String name) { return selectedEvent(sessionId).createTeam(sessionId, name); }
  public synchronized TournamentService.Result joinTeam(String sessionId, String teamId) { return selectedEvent(sessionId).joinTeam(sessionId, teamId); }
  public synchronized TournamentService.Result leaveTeam(String sessionId) { return selectedEvent(sessionId).leaveTeam(sessionId); }
  public synchronized TournamentService.Result dissolveTeam(String sessionId) { return selectedEvent(sessionId).dissolveTeam(sessionId); }
  public synchronized TournamentService.Result renameTeam(String sessionId, String name) { return selectedEvent(sessionId).renameTeam(sessionId, name); }
  public synchronized TournamentService.Result setReady(String sessionId, boolean ready) { return selectedEvent(sessionId).setReady(sessionId, ready); }
  public synchronized TournamentService.Result setSpectating(String sessionId, boolean active) { return selectedEvent(sessionId).setSpectating(sessionId, active); }
  public synchronized TournamentService.Result lockAndGenerate(String sessionId, long now) { return selectedEvent(sessionId).lockAndGenerate(sessionId, now); }
  public synchronized TournamentService.Result unlock(String sessionId) { return selectedEvent(sessionId).unlock(sessionId); }
  public synchronized TournamentService.Result swapDraftTeams(String sessionId, String firstTeamId, String secondTeamId, String reason) { return selectedEvent(sessionId).swapDraftTeams(sessionId, firstTeamId, secondTeamId, reason); }
  public synchronized TournamentService.Result publishCurrentRound(String sessionId) { return selectedEvent(sessionId).publishCurrentRound(sessionId); }
  public synchronized TournamentService.StartResult prepareMatch(String sessionId, String bracketMatchId) { return selectedEvent(sessionId).prepareMatch(sessionId, bracketMatchId); }

  public synchronized void finishActiveMatch(String eventId, String winnerSide, int teamAScore, int teamBScore, long now) {
    TournamentService event = events.get(eventId);
    if (event != null) event.finishActiveMatch(winnerSide, teamAScore, teamBScore, now);
  }

  public synchronized void rollbackPreparedMatch(String eventId, String bracketMatchId) {
    TournamentService event = events.get(eventId);
    if (event != null) event.rollbackPreparedMatch(bracketMatchId);
  }

  public synchronized boolean isSpectating(String sessionId) { return selectedEvent(sessionId).isSpectating(sessionId); }
  public synchronized boolean isAssignedToActiveMatch(String sessionId) { return selectedEvent(sessionId).isAssignedToActiveMatch(sessionId); }
  public synchronized boolean canAdmin(String sessionId) { return selectedEvent(sessionId).canAdmin(sessionId); }
  public synchronized String currentEventId(String sessionId) { return selectedEvent(sessionId).currentEventId(); }
  public synchronized String employeeNoFor(String sessionId) { return selectedEvent(sessionId).employeeNoFor(sessionId); }

  public synchronized void recordAdministrativeAction(String sessionId, String eventId, String action, String detail) {
    TournamentService event = events.get(eventId);
    if (event != null) event.recordAdministrativeAction(sessionId, action, detail);
  }

  private TournamentService selectedEvent(String sessionId) {
    String eventId = selectedEventIds.get(sessionId);
    TournamentService event = events.get(eventId);
    if (event != null) return event;
    String fallback = firstEventId();
    selectedEventIds.put(sessionId, fallback);
    return events.get(fallback);
  }

  private String firstEventId() { return events.keySet().iterator().next(); }

  private void identifyAll(TournamentService event) {
    for (Map.Entry<String, String> identity : identities.entrySet()) event.identify(identity.getKey(), identity.getValue());
  }
}
