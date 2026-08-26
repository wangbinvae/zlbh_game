package com.typingtug;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class MatchService {
  enum Phase { LOBBY, PREPARING, REGULAR, PAUSED, REST, OVERTIME, ENDED }
  static final int TEAM_SIZE = 5, PREPARING_MILLIS = 10000, WARNING_GAP = 20, WIN_GAP = 50, CORRECTION_MILLIS = 5000;
  private final Map<String, Player> players = new LinkedHashMap<String, Player>();
  private Phase phase = Phase.LOBBY;
  private long deadlineAt;
  private String winner, endReason;
  private String matchId;
  private long startedAt;
  private long pausedAt;
  private Phase phaseBeforePause;
  private final MatchArchive archive;
  private final SentenceProvider sentences;

  public MatchService() { this(MatchArchive.noop(), SentenceProvider.builtIn()); }
  @Autowired public MatchService(MatchArchive archive, SentenceProvider sentences) { this.archive = archive; this.sentences = sentences; }

  public synchronized JoinResult join(String id, String employeeNo, String team, long now) {
    if (phase != Phase.LOBBY) return JoinResult.error("对局已开始，当前房间不支持中途加入。");
    if (players.containsKey(id)) return JoinResult.error("你已经在房间中。");
    if (!("A".equals(team) || "B".equals(team))) return JoinResult.error("请选择 A 队或 B 队。");
    if (teamCount(team) >= TEAM_SIZE) return JoinResult.error(team + " 队已满，请选择另一队。");
    String displayEmployeeNo = employeeNo == null || employeeNo.trim().isEmpty() ? "演示工号" : employeeNo.trim();
    players.put(id, new Player(id, displayEmployeeNo, team));
    boolean started = teamCount("A") == TEAM_SIZE && teamCount("B") == TEAM_SIZE;
    if (started) startImmediately(now);
    return JoinResult.ok(started);
  }

  public synchronized StartResult prepareTournamentMatch(List<TournamentService.MemberAssignment> assignments, long now) {
    if (!(phase == Phase.LOBBY || phase == Phase.ENDED)) return StartResult.error("已有比赛正在进行。");
    players.clear();
    winner = null; endReason = null; deadlineAt = 0;
    for (TournamentService.MemberAssignment assignment : assignments) {
      if (teamCount(assignment.side) >= TEAM_SIZE) continue;
      players.put(assignment.sessionId, new Player(assignment.sessionId, assignment.employeeNo, assignment.side));
    }
    if (teamCount("A") < 1 || teamCount("B") < 1) { players.clear(); return StartResult.error("双方至少各有一名在线成员才能开始。"); }
    matchId = UUID.randomUUID().toString();
    startedAt = now + PREPARING_MILLIS;
    phase = Phase.PREPARING;
    deadlineAt = startedAt;
    for (Player player : players.values()) assignPlan(player);
    return StartResult.ok(matchId);
  }

  public synchronized LeaveResult leave(String id) {
    if (!players.containsKey(id)) return LeaveResult.error("你尚未加入队伍。");
    if (!(phase == Phase.LOBBY || phase == Phase.ENDED)) return LeaveResult.error("比赛结束前不能退出；关闭页面只会按掉线处理，本场将按少一人继续。");
    players.remove(id);
    return LeaveResult.ok();
  }

  public synchronized InputResult input(String id, long sequence, String input, long now) {
    Player player = players.get(id);
    if (player == null) return InputResult.error("你不是当前对局参赛者。");
    if (!(phase == Phase.REGULAR || phase == Phase.OVERTIME)) return InputResult.error("当前阶段不能输入。");
    if (sequence <= player.sequence) return InputResult.ok(player.confirmed, player.score, false, positionStates(player), player.correctionDeadlineAt);
    player.sequence = sequence;
    String nextBuffer = input == null ? "" : input;
    player.buffer = nextBuffer.substring(0, Math.min(nextBuffer.length(), player.sentence.length()));
    player.lastInputAt = now;

    int correctCount = 0;
    boolean hasError = nextBuffer.length() > player.sentence.length();
    for (int index = 0; index < player.sentence.length(); index++) {
      boolean typed = index < player.buffer.length();
      boolean correct = typed && player.buffer.charAt(index) == player.sentence.charAt(index);
      player.currentCorrect[index] = correct;
      if (correct) {
        correctCount++;
        if (!player.scored[index]) { player.scored[index] = true; player.score++; }
      } else if (typed) {
        hasError = true;
        if (!player.wrongSeen[index]) { player.wrongSeen[index] = true; player.errorCount++; }
      }
    }
    player.confirmed = correctCount;
    player.hasError = hasError;
    boolean completed = correctCount == player.sentence.length() && player.buffer.length() == player.sentence.length();
    if (completed) {
      assignSentence(player);
    } else if (player.buffer.length() == player.sentence.length() && player.correctionDeadlineAt == 0) {
      player.correctionDeadlineAt = now + CORRECTION_MILLIS;
    }
    evaluateEarlyWin();
    return InputResult.ok(completed ? 0 : player.confirmed, player.score, completed, completed ? "" : positionStates(player), completed ? 0 : player.correctionDeadlineAt);
  }

  public synchronized boolean tick(long now) {
    boolean changed = settleExpiredCorrections(now);
    if (phase == Phase.ENDED) return changed;
    if (phase == Phase.PAUSED) return changed;
    if (deadlineAt == 0 || now < deadlineAt || phase == Phase.LOBBY) return changed;
    if (phase == Phase.PREPARING) {
      phase = Phase.REGULAR;
      deadlineAt = now + 120000;
      startedAt = now;
      archive.started(matchId, startedAt, archivePlayers());
      return true;
    }
    if (phase == Phase.REST) { phase = Phase.OVERTIME; deadlineAt = now + 30000; return true; }
    if (teamScore("A") != teamScore("B")) { finish(teamScore("A") > teamScore("B") ? "A" : "B", "计时结算"); return true; }
    phase = Phase.REST;
    deadlineAt = now + 10000;
    return true;
  }

  public synchronized Map<String, Object> publicState() {
    int a = teamScore("A"), b = teamScore("B"), difference = a - b;
    Map<String, Object> state = new LinkedHashMap<String, Object>();
    state.put("type", "match:state"); state.put("matchId", matchId); state.put("phase", phase.name()); state.put("playerCount", players.size());
    state.put("teamACount", teamCount("A")); state.put("teamBCount", teamCount("B")); state.put("teamAScore", a); state.put("teamBScore", b);
    state.put("scoreDifference", difference); state.put("ropePosition", Math.max(0, Math.min(100, 50 - difference)));
    long publicDeadline = phase == Phase.PAUSED && deadlineAt > 0 ? deadlineAt + Math.max(0, System.currentTimeMillis() - pausedAt) : deadlineAt;
    boolean warning = phase != Phase.ENDED && Math.abs(difference) >= WARNING_GAP;
    state.put("warning", warning); state.put("warningGap", WARNING_GAP); state.put("trailingTeam", warning ? (difference > 0 ? "B" : "A") : null); state.put("trailingBy", warning ? Math.abs(difference) : 0); state.put("deadlineAt", publicDeadline == 0 ? null : publicDeadline);
    state.put("pausedRemainingMillis", phase == Phase.PAUSED && deadlineAt > 0 ? Math.max(0, deadlineAt - pausedAt) : null);
    state.put("players", publicPlayers());
    return state;
  }

  public synchronized Map<String, Object> sentenceFor(String id) {
    Player player = players.get(id); if (player == null || player.sentence == null) return null;
    Map<String, Object> message = new LinkedHashMap<String, Object>();
    message.put("type", "player:sentence"); message.put("sentence", player.sentence); message.put("sentenceVersion", player.sentenceVersion);
    message.put("inputBuffer", player.buffer); message.put("positionStates", positionStates(player)); message.put("correctionDeadlineAt", player.correctionDeadlineAt);
    return message;
  }

  public synchronized Map<String, Object> ended() {
    if (phase != Phase.ENDED) return null;
    Map<String, Object> message = new LinkedHashMap<String, Object>();
    message.put("type", "match:ended"); message.put("matchId", matchId); message.put("winner", winner); message.put("reason", endReason); message.put("teamAScore", teamScore("A")); message.put("teamBScore", teamScore("B")); return message;
  }

  public synchronized boolean isPlayer(String id) { return players.containsKey(id); }
  public synchronized String teamFor(String id) { Player player = players.get(id); return player == null ? null : player.team; }

  public synchronized ControlResult pause(long now) {
    if (!(phase == Phase.PREPARING || phase == Phase.REGULAR || phase == Phase.REST || phase == Phase.OVERTIME)) return ControlResult.error("当前阶段不能暂停。");
    phaseBeforePause = phase;
    phase = Phase.PAUSED;
    pausedAt = now;
    return ControlResult.ok();
  }

  public synchronized ControlResult resume(long now) {
    if (phase != Phase.PAUSED || phaseBeforePause == null) return ControlResult.error("当前比赛没有暂停。");
    long pausedFor = Math.max(0, now - pausedAt);
    if (deadlineAt > 0) deadlineAt += pausedFor;
    if (phaseBeforePause == Phase.PREPARING) startedAt += pausedFor;
    for (Player player : players.values()) if (player.correctionDeadlineAt > 0) player.correctionDeadlineAt += pausedFor;
    phase = phaseBeforePause;
    phaseBeforePause = null;
    pausedAt = 0;
    return ControlResult.ok();
  }

  private void startImmediately(long now) {
    phase = Phase.PREPARING; matchId = UUID.randomUUID().toString(); startedAt = now + PREPARING_MILLIS; deadlineAt = startedAt;
    for (Player player : players.values()) assignPlan(player);
  }

  private boolean settleExpiredCorrections(long now) {
    if (!(phase == Phase.REGULAR || phase == Phase.OVERTIME)) return false;
    boolean changed = false;
    for (Player player : players.values()) {
      if (player.correctionDeadlineAt == 0 || now < player.correctionDeadlineAt) continue;
      for (int index = 0; index < player.currentCorrect.length; index++) if (!player.currentCorrect[index]) player.score -= 2;
      assignSentence(player);
      changed = true;
    }
    if (changed) evaluateEarlyWin();
    return changed;
  }

  private void assignPlan(Player player) {
    player.plan = sentences.planFor(matchId, player.id);
    player.planIndex = 0;
    if (player.plan == null || player.plan.size() != 72) throw new IllegalStateException("每位选手必须预先获得 72 道题。");
    assignSentence(player);
  }

  private void assignSentence(Player player) {
    if (player.planIndex >= player.plan.size()) throw new IllegalStateException("本场 72 道预分配题目已用尽。");
    player.sentence = player.plan.get(player.planIndex++).content;
    player.sentenceVersion++;
    player.buffer = "";
    player.confirmed = 0;
    player.hasError = false;
    player.correctionDeadlineAt = 0;
    player.scored = new boolean[player.sentence.length()];
    player.currentCorrect = new boolean[player.sentence.length()];
    player.wrongSeen = new boolean[player.sentence.length()];
  }

  private void evaluateEarlyWin() { int difference = teamScore("A") - teamScore("B"); if (Math.abs(difference) >= WIN_GAP) finish(difference > 0 ? "A" : "B", "红色结带到达端线"); }
  private void finish(String team, String reason) { phase = Phase.ENDED; winner = team; endReason = reason; deadlineAt = 0; archive.finished(matchId, System.currentTimeMillis(), winner, endReason, archivePlayers()); }
  private int teamCount(String team) { int count = 0; for (Player player : players.values()) if (team.equals(player.team)) count++; return count; }
  private int teamScore(String team) { int score = 0; for (Player player : players.values()) if (team.equals(player.team)) score += player.score; return score; }
  static int prefixLength(String input, String target) { int max = Math.min(input.length(), target.length()), index = 0; while (index < max && input.charAt(index) == target.charAt(index)) index++; return index; }

  private List<Map<String, Object>> publicPlayers() {
    List<Map<String, Object>> output = new ArrayList<Map<String, Object>>();
    for (Player player : players.values()) {
      Map<String, Object> item = new LinkedHashMap<String, Object>();
      item.put("id", player.id); item.put("employeeNo", player.employeeNo); item.put("team", player.team);
      item.put("typedText", player.buffer); item.put("confirmed", player.confirmed); item.put("sentenceLength", player.sentence == null ? 0 : player.sentence.length());
      item.put("positionStates", positionStates(player)); item.put("correctionDeadlineAt", player.correctionDeadlineAt);
      item.put("score", player.score); item.put("hasError", player.hasError); item.put("errorCount", player.errorCount); item.put("lastInputAt", player.lastInputAt);
      output.add(item);
    }
    return output;
  }

  private List<Map<String, Object>> archivePlayers() {
    List<Map<String, Object>> output = publicPlayers();
    for (Map<String, Object> item : output) { Player player = players.get(String.valueOf(item.get("id"))); item.put("sentence", player == null ? "" : player.sentence); }
    return output;
  }

  private static String positionStates(Player player) {
    if (player.sentence == null) return "";
    StringBuilder states = new StringBuilder(player.sentence.length());
    for (int index = 0; index < player.sentence.length(); index++) {
      if (index >= player.buffer.length()) states.append('p');
      else states.append(player.currentCorrect[index] ? 'c' : 'e');
    }
    return states.toString();
  }

  private static class Player {
    final String id, employeeNo, team;
    long sequence = -1, lastInputAt, correctionDeadlineAt;
    int score, confirmed, sentenceVersion, errorCount;
    boolean hasError;
    String sentence, buffer = "";
    List<SentencePlanEntry> plan = new ArrayList<SentencePlanEntry>();
    int planIndex;
    boolean[] scored = new boolean[0], currentCorrect = new boolean[0], wrongSeen = new boolean[0];
    Player(String id, String employeeNo, String team) { this.id = id; this.employeeNo = employeeNo; this.team = team; }
  }
  public static class InputResult {
    final String error, positionStates; final int confirmed, score; final boolean completed; final long correctionDeadlineAt;
    private InputResult(String error, int confirmed, int score, boolean completed, String positionStates, long correctionDeadlineAt) { this.error = error; this.confirmed = confirmed; this.score = score; this.completed = completed; this.positionStates = positionStates; this.correctionDeadlineAt = correctionDeadlineAt; }
    static InputResult error(String error) { return new InputResult(error, 0, 0, false, "", 0); }
    static InputResult ok(int confirmed, int score, boolean completed, String positionStates, long correctionDeadlineAt) { return new InputResult(null, confirmed, score, completed, positionStates, correctionDeadlineAt); }
  }
  public static class JoinResult { final String error; final boolean started; private JoinResult(String error, boolean started) { this.error = error; this.started = started; } static JoinResult error(String error) { return new JoinResult(error, false); } static JoinResult ok(boolean started) { return new JoinResult(null, started); } }
  public static class LeaveResult { final String error; private LeaveResult(String error) { this.error = error; } static LeaveResult error(String error) { return new LeaveResult(error); } static LeaveResult ok() { return new LeaveResult(null); } }
  public static class StartResult { final String error, matchId; private StartResult(String error, String matchId) { this.error = error; this.matchId = matchId; } static StartResult error(String error) { return new StartResult(error, null); } static StartResult ok(String matchId) { return new StartResult(null, matchId); } }
  public static class ControlResult { final String error; private ControlResult(String error) { this.error = error; } static ControlResult error(String error) { return new ControlResult(error); } static ControlResult ok() { return new ControlResult(null); } }
}
