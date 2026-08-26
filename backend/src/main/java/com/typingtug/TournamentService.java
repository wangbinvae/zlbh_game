package com.typingtug;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class TournamentService {
  static final int MAX_TEAM_SIZE = 5;
  private final Map<String, Participant> participants = new LinkedHashMap<String, Participant>();
  private final Map<String, Team> teams = new LinkedHashMap<String, Team>();
  private final List<Round> rounds = new ArrayList<Round>();
  private final List<Map<String, Object>> auditLog = new ArrayList<Map<String, Object>>();
  private final Set<String> adminEmployeeNos;
  private String eventId = "official-current";
  private String eventName = "第一届“极速键盘侠”杯";
  private String ownerEmployeeNo;
  private long createdAt = System.currentTimeMillis();
  private boolean locked;
  private boolean rosterFrozen;
  private String status = "REGISTRATION";
  private String activeBracketMatchId;
  private String championTeamId;

  public TournamentService(@Value("${tug.admin.employee-nos:W32299}") String configuredAdmins) {
    adminEmployeeNos = new LinkedHashSet<String>();
    for (String value : configuredAdmins.split(",")) if (!value.trim().isEmpty()) adminEmployeeNos.add(value.trim());
    if (adminEmployeeNos.isEmpty()) adminEmployeeNos.add("W32299");
    ownerEmployeeNo = adminEmployeeNos.iterator().next();
  }

  public synchronized void identify(String sessionId, String employeeNo) {
    String normalizedEmployeeNo = normalizeEmployeeNo(employeeNo, sessionId);
    Participant participant = participants.get(sessionId);
    if (participant == null) {
      String disconnectedSessionId = null;
      Participant disconnected = null;
      for (Map.Entry<String, Participant> entry : participants.entrySet()) {
        Participant candidate = entry.getValue();
        if (!candidate.online && candidate.employeeNo.equals(normalizedEmployeeNo)) {
          disconnectedSessionId = entry.getKey();
          disconnected = candidate;
          break;
        }
      }
      if (disconnected != null) {
        participant = restoreParticipantSession(disconnectedSessionId, sessionId, disconnected);
      } else {
        participant = new Participant(sessionId, normalizedEmployeeNo);
        participants.put(sessionId, participant);
      }
    } else {
      participant.employeeNo = normalizedEmployeeNo;
      participant.online = true;
    }
  }

  public synchronized void disconnect(String sessionId) {
    Participant participant = participants.get(sessionId);
    if (participant == null) return;
    participant.online = false;
    participant.spectating = false;
    refreshReadyAt(teams.get(participant.teamId));
  }

  public synchronized Result createEvent(String sessionId, String name) {
    if (!isAdmin(sessionId)) return Result.error("只有平台管理员可以创建官方赛事。");
    if (activeBracketMatchId != null) return Result.error("当前赛事仍有比赛进行中，不能创建新赛事。");
    if ((!teams.isEmpty() || locked) && !"COMPLETED".equals(status)) return Result.error("当前赛事已有战队或赛程，请完成本届赛事后再创建下一届。");
    String cleanName = cleanEventName(name);
    if (cleanName == null) return Result.error("赛事名称需要 4–30 个字符。");
    eventId = "EVT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    eventName = cleanName;
    ownerEmployeeNo = employeeNoFor(sessionId);
    createdAt = System.currentTimeMillis();
    status = "REGISTRATION";
    rosterFrozen = false;
    locked = false;
    championTeamId = null;
    for (Participant participant : participants.values()) { participant.teamId = null; participant.spectating = false; }
    teams.clear();
    rounds.clear();
    auditLog.clear();
    audit(sessionId, "CREATE_EVENT", "创建官方赛事：“" + eventName + "”");
    return Result.ok();
  }

  public synchronized Result createTeam(String sessionId, String name) {
    Participant participant = participant(sessionId);
    if (participant == null) return Result.error("身份尚未建立，请刷新页面后重试。");
    if (locked) return Result.error("参赛战队已锁定，暂不能创建新战队。");
    if (participant.teamId != null) return Result.error("请先离开或解散当前战队。");
    String cleanName = cleanTeamName(name);
    if (cleanName == null) return Result.error("战队名称需要 2–14 个字符。");
    for (Team team : teams.values()) if (team.name.equalsIgnoreCase(cleanName)) return Result.error("该战队名称已经存在。");
    Team team = new Team(UUID.randomUUID().toString(), cleanName, sessionId);
    team.memberIds.add(sessionId);
    teams.put(team.id, team);
    participant.teamId = team.id;
    participant.spectating = false;
    return Result.ok();
  }

  public synchronized Result joinTeam(String sessionId, String teamId) {
    Participant participant = participant(sessionId);
    Team team = teams.get(teamId);
    if (participant == null || team == null) return Result.error("战队不存在或已经关闭。");
    if (rosterFrozen) return Result.error("赛事阵容已冻结，不能新增成员。");
    if (participant.teamId != null && !participant.teamId.equals(teamId)) return Result.error("请先离开当前战队。");
    if (team.memberIds.size() >= MAX_TEAM_SIZE && !team.memberIds.contains(sessionId)) return Result.error("该战队已满员。");
    team.memberIds.add(sessionId);
    team.readyMemberIds.remove(sessionId);
    participant.teamId = team.id;
    participant.spectating = false;
    refreshReadyAt(team);
    return Result.ok();
  }

  public synchronized Result leaveTeam(String sessionId) {
    Participant participant = participant(sessionId);
    if (participant == null || participant.teamId == null) return Result.error("你尚未加入战队。");
    Team team = teams.get(participant.teamId);
    if (team != null && locked && sessionId.equals(team.captainId)) return Result.error("赛事已锁定，队长不能退出战队。可由在线队员在你离线后接任队长。");
    participant.teamId = null;
    if (team == null) return Result.ok();
    team.memberIds.remove(sessionId);
    team.readyMemberIds.remove(sessionId);
    if (team.memberIds.isEmpty()) {
      if (!locked) teams.remove(team.id);
      else team.captainId = null;
    } else if (sessionId.equals(team.captainId)) {
      team.captainId = team.memberIds.iterator().next();
    }
    refreshReadyAt(team);
    return Result.ok();
  }

  public synchronized Result dissolveTeam(String sessionId) {
    Participant participant = participant(sessionId);
    Team team = participant == null ? null : teams.get(participant.teamId);
    if (team == null || !sessionId.equals(team.captainId)) return Result.error("只有队长可以解散战队。");
    if (locked) return Result.error("赛事已锁定，队长不能解散战队。");
    for (String memberId : new ArrayList<String>(team.memberIds)) {
      Participant member = participants.get(memberId);
      if (member != null) member.teamId = null;
    }
    teams.remove(team.id);
    return Result.ok();
  }

  public synchronized Result renameTeam(String sessionId, String name) {
    Participant participant = participant(sessionId);
    Team team = participant == null ? null : teams.get(participant.teamId);
    if (team == null || !sessionId.equals(team.captainId)) return Result.error("只有队长可以修改战队名称。");
    String cleanName = cleanTeamName(name);
    if (cleanName == null) return Result.error("战队名称需要 2–14 个字符。");
    for (Team existing : teams.values()) if (!existing.id.equals(team.id) && existing.name.equalsIgnoreCase(cleanName)) return Result.error("该战队名称已经存在。");
    team.name = cleanName;
    return Result.ok();
  }

  public synchronized Result setReady(String sessionId, boolean ready) {
    Participant participant = participant(sessionId);
    Team team = participant == null ? null : teams.get(participant.teamId);
    if (team == null) return Result.error("你尚未加入战队。");
    if (team.memberIds.isEmpty()) return Result.error("空战队不能准备。");
    if (ready) team.readyMemberIds.add(sessionId);
    else team.readyMemberIds.remove(sessionId);
    refreshReadyAt(team);
    return Result.ok();
  }

  public synchronized Result setSpectating(String sessionId, boolean active) {
    Participant participant = participant(sessionId);
    if (participant == null) return Result.error("身份尚未建立。");
    participant.spectating = active;
    return Result.ok();
  }

  public synchronized Result lockAndGenerate(String sessionId, long now) {
    if (!isAdmin(sessionId)) return Result.error("只有赛事管理员可以锁定参赛战队。");
    if (teams.size() < 2) return Result.error("至少需要两支战队才能生成比赛树。");
    if (locked) return Result.error("参赛战队已经锁定。");
    locked = true;
    status = "BRACKET_DRAFT";
    rounds.clear();
    championTeamId = null;
    generateRound(new ArrayList<String>(teams.keySet()), now);
    audit(sessionId, "LOCK_AND_GENERATE", "锁定 " + teams.size() + " 支战队并生成初赛");
    return Result.ok();
  }

  public synchronized Result unlock(String sessionId) {
    if (!isAdmin(sessionId)) return Result.error("只有赛事管理员可以解除锁定。");
    if (activeBracketMatchId != null || rounds.stream().anyMatch(round -> round.matches.stream().anyMatch(match -> "COMPLETE".equals(match.status)))) return Result.error("赛事已经产生比赛结果，不能解除锁定。");
    locked = false;
    rosterFrozen = false;
    status = "REGISTRATION";
    rounds.clear();
    audit(sessionId, "UNLOCK", "解除赛事锁定");
    return Result.ok();
  }

  public synchronized Result swapDraftTeams(String sessionId, String firstTeamId, String secondTeamId, String reason) {
    if (!isAdmin(sessionId)) return Result.error("只有赛事管理员可以调整对阵。");
    Round round = currentRound();
    if (round == null || round.published) return Result.error("当前没有可调整的未发布赛程。");
    if (reason == null || reason.trim().length() < 2) return Result.error("请填写本次调整原因。");
    if (firstTeamId == null || firstTeamId.equals(secondTeamId) || !containsTeam(round, firstTeamId) || !containsTeam(round, secondTeamId)) return Result.error("请选择当前轮次中的两支不同战队。");
    replaceTeam(round, firstTeamId, "__swap__");
    replaceTeam(round, secondTeamId, firstTeamId);
    replaceTeam(round, "__swap__", secondTeamId);
    audit(sessionId, "ADJUST_BRACKET", reason.trim());
    return Result.ok();
  }

  public synchronized Result publishCurrentRound(String sessionId) {
    if (!isAdmin(sessionId)) return Result.error("只有赛事管理员可以发布赛程。");
    Round round = currentRound();
    if (round == null) return Result.error("尚未生成待发布赛程。");
    if (round.published) return Result.error("当前轮次已经发布。");
    round.published = true;
    status = "RUNNING";
    audit(sessionId, "PUBLISH_ROUND", "发布第 " + round.number + " 轮");
    return Result.ok();
  }

  public synchronized StartResult prepareMatch(String sessionId, String bracketMatchId) {
    if (!isAdmin(sessionId)) return StartResult.error("只有赛事管理员可以开始比赛。");
    if (activeBracketMatchId != null) return StartResult.error("已有比赛正在进行。");
    BracketMatch match = findMatch(bracketMatchId);
    if (match == null || !"PENDING".equals(match.status)) return StartResult.error("该对局不存在或已结束。");
    Round round = roundFor(match.id);
    if (round == null || !round.published) return StartResult.error("请先发布当前轮次。");
    Team teamA = teams.get(match.teamAId), teamB = teams.get(match.teamBId);
    if (teamA == null || teamB == null) return StartResult.error("对阵战队不存在。");
    List<String> unreadyTeams = new ArrayList<String>();
    if (!teamReady(teamA)) unreadyTeams.add(teamA.name + "（" + unreadyOnlineCount(teamA) + " 人未准备）");
    if (!teamReady(teamB)) unreadyTeams.add(teamB.name + "（" + unreadyOnlineCount(teamB) + " 人未准备）");
    if (!unreadyTeams.isEmpty()) return StartResult.error("暂不能开始：“" + String.join("”、“", unreadyTeams) + "”尚未准备。请所有在线队员完成准备后重试。");
    List<MemberAssignment> assignments = new ArrayList<MemberAssignment>();
    addOnlineAssignments(assignments, teamA, "A");
    addOnlineAssignments(assignments, teamB, "B");
    long teamACount = assignments.stream().filter(value -> "A".equals(value.side)).count();
    long teamBCount = assignments.stream().filter(value -> "B".equals(value.side)).count();
    List<String> offlineTeams = new ArrayList<String>();
    if (teamACount == 0) offlineTeams.add(teamA.name);
    if (teamBCount == 0) offlineTeams.add(teamB.name);
    if (!offlineTeams.isEmpty()) return StartResult.error("暂不能开始：“" + String.join("”、“", offlineTeams) + "”当前没有在线成员。请等待成员重连后重试。");
    activeBracketMatchId = match.id;
    match.status = "RUNNING";
    rosterFrozen = true;
    audit(sessionId, "START_MATCH", teamA.name + " vs " + teamB.name);
    return StartResult.ok(match.id, teamA.id, teamB.id, assignments);
  }

  public synchronized void finishActiveMatch(String winnerSide, int teamAScore, int teamBScore, long now) {
    if (activeBracketMatchId == null) return;
    BracketMatch match = findMatch(activeBracketMatchId);
    if (match == null || !"RUNNING".equals(match.status)) return;
    match.winnerTeamId = "A".equals(winnerSide) ? match.teamAId : match.teamBId;
    match.teamAScore = teamAScore;
    match.teamBScore = teamBScore;
    match.status = "COMPLETE";
    Team winner = teams.get(match.winnerTeamId);
    Team loser = teams.get(match.winnerTeamId.equals(match.teamAId) ? match.teamBId : match.teamAId);
    if (winner != null) { winner.wins++; winner.totalScore += "A".equals(winnerSide) ? teamAScore : teamBScore; winner.netScore += Math.abs(teamAScore - teamBScore); }
    if (loser != null) { loser.totalScore += "A".equals(winnerSide) ? teamBScore : teamAScore; loser.netScore -= Math.abs(teamAScore - teamBScore); loser.eliminatedRound = roundFor(match.id).number; }
    activeBracketMatchId = null;
    Round round = roundFor(match.id);
    if (round != null && roundComplete(round)) {
      List<String> advancing = new ArrayList<String>();
      if (round.byeTeamId != null) advancing.add(round.byeTeamId);
      for (BracketMatch item : round.matches) advancing.add(item.winnerTeamId);
      if (advancing.size() == 1) {
        championTeamId = advancing.get(0);
        status = "COMPLETED";
      } else {
        generateRound(advancing, now);
        status = "ROUND_DRAFT";
      }
    }
  }

  public synchronized Map<String, Object> publicStateFor(String sessionId) {
    Participant me = participants.get(sessionId);
    Map<String, Object> state = new LinkedHashMap<String, Object>();
    state.put("type", "event:state");
    state.put("id", eventId);
    state.put("name", eventName);
    state.put("owner", ownerEmployeeNo);
    state.put("createdAt", createdAt);
    state.put("adminCount", adminEmployeeNos.size());
    state.put("status", status);
    state.put("locked", locked);
    state.put("rosterFrozen", rosterFrozen);
    state.put("activeMatchId", activeBracketMatchId);
    state.put("championTeamId", championTeamId);
    state.put("onlineCount", participants.values().stream().filter(value -> value.online).count());
    state.put("spectatorCount", participants.values().stream().filter(value -> value.spectating && value.online).count());
    state.put("teams", publicTeams());
    state.put("rounds", publicRounds());
    Map<String, Object> identity = new LinkedHashMap<String, Object>();
    identity.put("sessionId", sessionId);
    identity.put("employeeNo", me == null ? "" : me.employeeNo);
    identity.put("teamId", me == null ? null : me.teamId);
    identity.put("spectating", me != null && me.spectating);
    identity.put("admin", isAdmin(sessionId));
    state.put("me", identity);
    state.put("ranking", ranking());
    return state;
  }

  public synchronized boolean isSpectating(String sessionId) {
    Participant participant = participants.get(sessionId);
    return participant != null && participant.spectating;
  }

  public synchronized boolean isAssignedToActiveMatch(String sessionId) {
    if (activeBracketMatchId == null) return false;
    BracketMatch match = findMatch(activeBracketMatchId);
    Participant participant = participants.get(sessionId);
    return match != null && participant != null && (match.teamAId.equals(participant.teamId) || match.teamBId.equals(participant.teamId));
  }

  public synchronized boolean canAdmin(String sessionId) { return isAdmin(sessionId); }

  public synchronized String currentEventId() { return eventId; }

  public synchronized String employeeNoFor(String sessionId) {
    Participant participant = participants.get(sessionId);
    return participant == null ? "" : participant.employeeNo;
  }

  public synchronized void rollbackPreparedMatch(String bracketMatchId) {
    if (bracketMatchId == null || !bracketMatchId.equals(activeBracketMatchId)) return;
    BracketMatch match = findMatch(bracketMatchId);
    if (match != null && "RUNNING".equals(match.status)) match.status = "PENDING";
    activeBracketMatchId = null;
  }

  public synchronized void recordAdministrativeAction(String sessionId, String action, String detail) {
    if (isAdmin(sessionId)) audit(sessionId, action, detail);
  }

  private void generateRound(List<String> candidates, long now) {
    int roundNumber = rounds.size() + 1;
    long seed = now ^ (((long) roundNumber) << 32) ^ candidates.hashCode();
    List<String> shuffled = new ArrayList<String>(candidates);
    String byeTeamId = null;
    Collections.shuffle(shuffled, new Random(seed));
    if (shuffled.size() % 2 == 1) {
      byeTeamId = shuffled.remove(shuffled.size() - 1);
      teams.get(byeTeamId).byeCount++;
    }
    Round round = new Round(roundNumber, seed, byeTeamId);
    for (int index = 0; index < shuffled.size(); index += 2) round.matches.add(new BracketMatch(UUID.randomUUID().toString(), shuffled.get(index), shuffled.get(index + 1)));
    rounds.add(round);
  }

  private List<Map<String, Object>> publicTeams() {
    List<Map<String, Object>> output = new ArrayList<Map<String, Object>>();
    for (Team team : teams.values()) {
      Map<String, Object> item = new LinkedHashMap<String, Object>();
      item.put("id", team.id); item.put("name", team.name); item.put("captain", employeeNo(team.captainId)); item.put("captainId", team.captainId);
      List<Map<String, Object>> members = new ArrayList<Map<String, Object>>();
      for (String memberId : team.memberIds) {
        Participant participant = participants.get(memberId);
        if (participant == null) continue;
        Map<String, Object> member = new LinkedHashMap<String, Object>();
        member.put("id", memberId); member.put("employeeNo", participant.employeeNo); member.put("online", participant.online);
        member.put("ready", team.readyMemberIds.contains(memberId)); member.put("captain", memberId.equals(team.captainId)); members.add(member);
      }
      item.put("members", members); item.put("ready", teamReady(team)); item.put("readyAt", team.readyAt); item.put("readyCount", team.readyMemberIds.size()); item.put("byeCount", team.byeCount);
      item.put("wins", team.wins); item.put("netScore", team.netScore); item.put("totalScore", team.totalScore); item.put("eliminatedRound", team.eliminatedRound);
      output.add(item);
    }
    return output;
  }

  private List<Map<String, Object>> publicRounds() {
    List<Map<String, Object>> output = new ArrayList<Map<String, Object>>();
    for (Round round : rounds) {
      Map<String, Object> item = new LinkedHashMap<String, Object>();
      item.put("number", round.number); item.put("published", round.published); item.put("seed", round.seed); item.put("byeTeamId", round.byeTeamId);
      List<Map<String, Object>> matches = new ArrayList<Map<String, Object>>();
      for (BracketMatch match : round.matches) {
        Map<String, Object> value = new LinkedHashMap<String, Object>();
        value.put("id", match.id); value.put("teamAId", match.teamAId); value.put("teamBId", match.teamBId); value.put("winnerTeamId", match.winnerTeamId);
        value.put("status", match.status); value.put("teamAScore", match.teamAScore); value.put("teamBScore", match.teamBScore); matches.add(value);
      }
      item.put("matches", matches); output.add(item);
    }
    return output;
  }

  private List<Map<String, Object>> ranking() {
    List<Team> ordered = new ArrayList<Team>(teams.values());
    ordered.sort(Comparator.comparing((Team value) -> championTeamId != null && championTeamId.equals(value.id) ? 1 : 0).reversed()
        .thenComparing(Team::progressRound, Comparator.reverseOrder()).thenComparing(value -> value.wins, Comparator.reverseOrder())
        .thenComparing(value -> value.netScore, Comparator.reverseOrder()).thenComparing(value -> value.totalScore, Comparator.reverseOrder()));
    List<Map<String, Object>> output = new ArrayList<Map<String, Object>>();
    int rank = 1;
    for (Team team : ordered) {
      Map<String, Object> item = new LinkedHashMap<String, Object>();
      item.put("rank", rank++); item.put("teamId", team.id); item.put("name", team.name); item.put("wins", team.wins); item.put("netScore", team.netScore); item.put("totalScore", team.totalScore); item.put("champion", team.id.equals(championTeamId)); output.add(item);
    }
    return output;
  }

  private void addOnlineAssignments(List<MemberAssignment> output, Team team, String side) {
    for (String memberId : team.memberIds) {
      Participant participant = participants.get(memberId);
      if (participant != null && participant.online) output.add(new MemberAssignment(memberId, participant.employeeNo, team.id, side));
    }
  }
  private Participant restoreParticipantSession(String oldSessionId, String newSessionId, Participant previous) {
    Participant restored = new Participant(newSessionId, previous.employeeNo);
    restored.teamId = previous.teamId;
    restored.spectating = false;
    participants.remove(oldSessionId);
    participants.put(newSessionId, restored);
    Team team = teams.get(restored.teamId);
    if (team != null) {
      List<String> memberIds = new ArrayList<String>(team.memberIds);
      boolean wasReady = team.readyMemberIds.remove(oldSessionId);
      team.memberIds.clear();
      for (String memberId : memberIds) team.memberIds.add(oldSessionId.equals(memberId) ? newSessionId : memberId);
      if (wasReady) team.readyMemberIds.add(newSessionId);
      if (oldSessionId.equals(team.captainId)) team.captainId = newSessionId;
      refreshReadyAt(team);
    }
    return restored;
  }
  private boolean isOnline(String sessionId) { Participant participant = participants.get(sessionId); return participant != null && participant.online; }
  private boolean teamReady(Team team) {
    if (team == null) return false;
    boolean hasOnlineMember = false;
    for (String memberId : team.memberIds) {
      if (!isOnline(memberId)) continue;
      hasOnlineMember = true;
      if (!team.readyMemberIds.contains(memberId)) return false;
    }
    return hasOnlineMember;
  }
  private int unreadyOnlineCount(Team team) {
    int count = 0;
    for (String memberId : team.memberIds) if (isOnline(memberId) && !team.readyMemberIds.contains(memberId)) count++;
    return count;
  }
  private void refreshReadyAt(Team team) {
    if (team == null) return;
    boolean ready = teamReady(team);
    if (ready && team.readyAt == 0) team.readyAt = System.currentTimeMillis();
    if (!ready) team.readyAt = 0;
  }
  private boolean isAdmin(String sessionId) { Participant participant = participants.get(sessionId); return participant != null && adminEmployeeNos.contains(participant.employeeNo); }
  private Participant participant(String sessionId) { return participants.get(sessionId); }
  private String employeeNo(String sessionId) { Participant participant = participants.get(sessionId); return participant == null ? "待指定" : participant.employeeNo; }
  private Round currentRound() { return rounds.isEmpty() ? null : rounds.get(rounds.size() - 1); }
  private Round roundFor(String matchId) { for (Round round : rounds) for (BracketMatch match : round.matches) if (match.id.equals(matchId)) return round; return null; }
  private BracketMatch findMatch(String matchId) { if (matchId == null) return null; for (Round round : rounds) for (BracketMatch match : round.matches) if (match.id.equals(matchId)) return match; return null; }
  private boolean roundComplete(Round round) { return round.matches.stream().allMatch(match -> "COMPLETE".equals(match.status)); }
  private boolean containsTeam(Round round, String teamId) { if (teamId.equals(round.byeTeamId)) return true; for (BracketMatch match : round.matches) if (teamId.equals(match.teamAId) || teamId.equals(match.teamBId)) return true; return false; }
  private void replaceTeam(Round round, String source, String target) { if (source.equals(round.byeTeamId)) round.byeTeamId = target; for (BracketMatch match : round.matches) { if (source.equals(match.teamAId)) match.teamAId = target; if (source.equals(match.teamBId)) match.teamBId = target; } }
  private void audit(String sessionId, String action, String detail) { Map<String, Object> item = new LinkedHashMap<String, Object>(); item.put("at", System.currentTimeMillis()); item.put("employeeNo", employeeNo(sessionId)); item.put("action", action); item.put("detail", detail); auditLog.add(item); }
  private static String normalizeEmployeeNo(String value, String sessionId) { String text = value == null ? "" : value.trim(); return text.isEmpty() || "演示工号".equals(text) ? "演示-" + sessionId.substring(0, Math.min(4, sessionId.length())) : text.substring(0, Math.min(32, text.length())); }
  private static String cleanTeamName(String value) { String text = value == null ? "" : value.trim(); int length = text.codePointCount(0, text.length()); return length >= 2 && length <= 14 ? text : null; }
  private static String cleanEventName(String value) { String text = value == null ? "" : value.trim(); int length = text.codePointCount(0, text.length()); return length >= 4 && length <= 30 ? text : null; }

  static final class Participant { final String sessionId; String employeeNo, teamId; boolean online = true, spectating; Participant(String sessionId, String employeeNo) { this.sessionId = sessionId; this.employeeNo = employeeNo; } }
  static final class Team { final String id; String name, captainId; final LinkedHashSet<String> memberIds = new LinkedHashSet<String>(), readyMemberIds = new LinkedHashSet<String>(); long readyAt; int byeCount, wins, netScore, totalScore, eliminatedRound; Team(String id, String name, String captainId) { this.id = id; this.name = name; this.captainId = captainId; } int progressRound() { return eliminatedRound == 0 ? Integer.MAX_VALUE : eliminatedRound; } }
  static final class Round { final int number; final long seed; String byeTeamId; boolean published; final List<BracketMatch> matches = new ArrayList<BracketMatch>(); Round(int number, long seed, String byeTeamId) { this.number = number; this.seed = seed; this.byeTeamId = byeTeamId; } }
  static final class BracketMatch { final String id; String teamAId, teamBId, winnerTeamId, status = "PENDING"; int teamAScore, teamBScore; BracketMatch(String id, String teamAId, String teamBId) { this.id = id; this.teamAId = teamAId; this.teamBId = teamBId; } }
  public static final class MemberAssignment { public final String sessionId, employeeNo, teamId, side; MemberAssignment(String sessionId, String employeeNo, String teamId, String side) { this.sessionId = sessionId; this.employeeNo = employeeNo; this.teamId = teamId; this.side = side; } }
  public static class Result { final String error; private Result(String error) { this.error = error; } static Result ok() { return new Result(null); } static Result error(String error) { return new Result(error); } }
  public static final class StartResult extends Result { final String matchId, teamAId, teamBId; final List<MemberAssignment> assignments; private StartResult(String error, String matchId, String teamAId, String teamBId, List<MemberAssignment> assignments) { super(error); this.matchId = matchId; this.teamAId = teamAId; this.teamBId = teamBId; this.assignments = assignments; } static StartResult ok(String matchId, String teamAId, String teamBId, List<MemberAssignment> assignments) { return new StartResult(null, matchId, teamAId, teamBId, assignments); } static StartResult error(String error) { return new StartResult(error, null, null, null, Collections.emptyList()); } }
}
