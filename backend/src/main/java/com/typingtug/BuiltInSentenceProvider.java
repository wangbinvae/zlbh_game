package com.typingtug;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!mysql & !local")
final class BuiltInSentenceProvider implements SentenceProvider {
  public java.util.List<SentencePlanEntry> planFor(String matchId, String playerKey) { return SentenceProvider.builtIn().planFor(matchId, playerKey); }
}
