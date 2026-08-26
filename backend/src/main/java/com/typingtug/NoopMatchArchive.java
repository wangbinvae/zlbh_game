package com.typingtug;

import java.util.List;
import java.util.Map;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!mysql & !local")
final class NoopMatchArchive implements MatchArchive {
  public void started(String matchId, long startedAt, List<Map<String, Object>> players) { }
  public void finished(String matchId, long finishedAt, String winner, String reason, List<Map<String, Object>> players) { }
}
