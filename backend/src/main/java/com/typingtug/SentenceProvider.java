package com.typingtug;

import java.util.ArrayList;
import java.util.List;

interface SentenceProvider {
  List<SentencePlanEntry> planFor(String matchId, String playerKey);

  static SentenceProvider builtIn() {
    return (matchId, playerKey) -> {
      List<SentencePlanEntry> plan = new ArrayList<SentencePlanEntry>();
      for (int round = 0; round < 8; round++) for (int category = 1; category <= 9; category++)
        plan.add(new SentencePlanEntry(category, 0, SentenceLibrary.randomSentence(playerKey, round * 9 + category)));
      return plan;
    };
  }
}
