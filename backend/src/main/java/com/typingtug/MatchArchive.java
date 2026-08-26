package com.typingtug;

import java.util.List;
import java.util.Map;

interface MatchArchive {
  void started(String matchId, long startedAt, List<Map<String, Object>> players);
  void finished(String matchId, long finishedAt, String winner, String reason, List<Map<String, Object>> players);
  static MatchArchive noop() {
    return new MatchArchive() {
      public void started(String matchId, long startedAt, List<Map<String, Object>> players) { }
      public void finished(String matchId, long finishedAt, String winner, String reason, List<Map<String, Object>> players) { }
    };
  }
}
