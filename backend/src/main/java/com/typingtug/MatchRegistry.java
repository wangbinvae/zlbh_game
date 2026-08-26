package com.typingtug;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

@Service
public class MatchRegistry {
  private final MatchArchive archive;
  private final SentenceProvider sentences;
  private final Map<String, Slot> slots = new LinkedHashMap<String, Slot>();
  private final Map<String, String> playerMatches = new LinkedHashMap<String, String>();

  public MatchRegistry(MatchArchive archive, SentenceProvider sentences) { this.archive = archive; this.sentences = sentences; }

  public synchronized StartResult start(String key, String kind, String referenceId, List<TournamentService.MemberAssignment> assignments, long now) {
    if (key == null || key.trim().isEmpty() || slots.containsKey(key)) return StartResult.error("该比赛上下文已经存在。");
    for (TournamentService.MemberAssignment assignment : assignments) {
      if (playerMatches.containsKey(assignment.sessionId)) return StartResult.error(assignment.employeeNo + " 已在另一场比赛中。");
    }
    MatchService match = new MatchService(archive, sentences);
    MatchService.StartResult prepared = match.prepareTournamentMatch(assignments, now);
    if (prepared.error != null) return StartResult.error(prepared.error);
    Slot slot = new Slot(key, kind, referenceId, match);
    slots.put(key, slot);
    for (TournamentService.MemberAssignment assignment : assignments) playerMatches.put(assignment.sessionId, key);
    return StartResult.ok(prepared.matchId);
  }

  public synchronized MatchService match(String key) { Slot slot = slots.get(key); return slot == null ? null : slot.match; }
  public synchronized String playerMatchKey(String sessionId) { return playerMatches.get(sessionId); }
  public synchronized Slot slot(String key) { return slots.get(key); }
  public synchronized List<String> keys() { return new ArrayList<String>(slots.keySet()); }

  public synchronized void remove(String key) {
    Slot slot = slots.remove(key);
    if (slot == null) return;
    for (String sessionId : new ArrayList<String>(playerMatches.keySet())) if (key.equals(playerMatches.get(sessionId))) playerMatches.remove(sessionId);
  }

  public synchronized List<String> tick(long now) {
    List<String> changed = new ArrayList<String>();
    for (Slot slot : slots.values()) if (slot.match.tick(now)) changed.add(slot.key);
    return changed;
  }

  public static final class Slot {
    public final String key, kind, referenceId;
    public final MatchService match;
    Slot(String key, String kind, String referenceId, MatchService match) { this.key = key; this.kind = kind; this.referenceId = referenceId; this.match = match; }
  }

  static final class StartResult {
    final String error, matchId;
    private StartResult(String error, String matchId) { this.error = error; this.matchId = matchId; }
    static StartResult ok(String matchId) { return new StartResult(null, matchId); }
    static StartResult error(String error) { return new StartResult(error, null); }
  }
}
