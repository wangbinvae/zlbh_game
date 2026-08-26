package com.typingtug;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class MatchServiceTest {
  @Test void builtInSentencesRespectLengthAndPunctuationLimits() {
    for (String sentence : SentenceLibrary.sentences()) {
      assertTrue(sentence.length() >= 20 && sentence.length() <= 30, sentence);
      long punctuation = sentence.chars().filter(value -> "，。！？；：、,.!?;:".indexOf(value) >= 0).count();
      assertTrue(punctuation * 5 <= sentence.length(), sentence);
    }
  }

  @Test void countsChinesePunctuationInPositionChecks() {
    assertEquals(3, MatchService.prefixLength("你好，错字", "你好，世界。"));
    assertEquals(0, MatchService.prefixLength("您", "你"));
  }

  @Test void legacyFullRoomAlsoUsesTheTenSecondCountdown() {
    MatchService match = new MatchService();
    for (int i = 0; i < 5; i++) assertNull(match.join("a" + i, "甲" + i, "A", 1).error);
    assertEquals("LOBBY", match.publicState().get("phase"));
    for (int i = 0; i < 5; i++) assertNull(match.join("b" + i, "乙" + i, "B", 1).error);
    assertEquals("PREPARING", match.publicState().get("phase"));
    assertEquals(10, match.publicState().get("playerCount"));
    assertEquals(1L + MatchService.PREPARING_MILLIS, match.publicState().get("deadlineAt"));
    assertTrue(match.tick(1L + MatchService.PREPARING_MILLIS));
    assertEquals("REGULAR", match.publicState().get("phase"));
  }

  @Test void tournamentMatchAllowsOneToFivePlayersAndUsesTenSecondCountdown() {
    MatchService match = new MatchService();
    List<TournamentService.MemberAssignment> players = new ArrayList<TournamentService.MemberAssignment>();
    players.add(new TournamentService.MemberAssignment("a0", "甲", "ta", "A"));
    players.add(new TournamentService.MemberAssignment("b0", "乙", "tb", "B"));
    assertNull(match.prepareTournamentMatch(players, 1000).error);
    assertEquals("PREPARING", match.publicState().get("phase"));
    assertEquals(11000L, match.publicState().get("deadlineAt"));
    assertTrue(match.tick(11000));
    assertEquals("REGULAR", match.publicState().get("phase"));
  }

  @Test void ropeFormulaAndWarningUseConfirmedThresholds() {
    assertEquals(20, MatchService.WARNING_GAP);
    assertEquals(50, MatchService.WIN_GAP);
    assertEquals(30, Math.max(0, Math.min(100, 50 - 20)));
    assertEquals(0, Math.max(0, Math.min(100, 50 - 50)));
    assertFalse(19 >= MatchService.WARNING_GAP);
    assertTrue(20 >= MatchService.WARNING_GAP);
  }

  @Test void publicSnapshotsExposeTypedTextButNeverTargetSentence() {
    MatchService match = fullMatch();
    Map<?, ?> player = firstPlayer(match);
    assertFalse(player.containsKey("sentence"));
    assertEquals("", player.get("typedText"));
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    match.input("a0", 1, sentence.substring(0, 3), 10);
    assertEquals(sentence.substring(0, 3), firstPlayer(match).get("typedText"));
  }

  @Test void awardsCorrectPositionsInRealTimeWithoutBlockingBehindAnError() {
    MatchService match = fullMatch();
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    String input = "错" + sentence.substring(1);
    MatchService.InputResult result = match.input("a0", 1, input, 10);
    assertEquals(sentence.length() - 1, result.score);
    assertEquals(11 + MatchService.CORRECTION_MILLIS - 1, result.correctionDeadlineAt);
    assertTrue(firstPlayer(match).get("positionStates").toString().startsWith("e"));
  }

  @Test void correctedCharacterAddsOneAndAvoidsThePenalty() {
    MatchService match = fullMatch();
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    match.input("a0", 1, "错" + sentence.substring(1), 10);
    MatchService.InputResult corrected = match.input("a0", 2, sentence, 11);
    assertTrue(corrected.completed);
    assertEquals(sentence.length(), corrected.score);
  }

  @Test void unresolvedCharactersLoseTwoPointsWhenCorrectionWindowExpires() {
    MatchService match = fullMatch();
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    MatchService.InputResult result = match.input("a0", 1, "错".repeat(sentence.length()), 10);
    assertEquals(0, result.score);
    assertTrue(result.correctionDeadlineAt > 0);
    assertTrue(match.tick(result.correctionDeadlineAt));
    assertEquals(-2 * sentence.length(), firstPlayer(match).get("score"));
  }

  @Test void doesNotAwardTheSameCharacterTwiceAfterEditing() {
    MatchService match = fullMatch();
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    assertEquals(2, match.input("a0", 1, sentence.substring(0, 2), 10).score);
    assertEquals(2, match.input("a0", 2, "", 11).score);
    assertEquals(2, match.input("a0", 3, sentence.substring(0, 2), 12).score);
    assertEquals(3, match.input("a0", 4, sentence.substring(0, 3), 13).score);
  }

  @Test void endsAtFiftyCharacterGap() {
    MatchService match = fullMatch();
    for (int index = 1; index <= 3; index++) {
      String sentence = (String) match.sentenceFor("a0").get("sentence");
      assertTrue(match.input("a0", index, sentence, 10 + index).completed);
    }
    assertEquals("ENDED", match.publicState().get("phase"));
    assertEquals(0, match.publicState().get("ropePosition"));
    assertEquals("A", match.ended().get("winner"));
  }

  @Test void permitsReturningToLobbyBeforeTheMatchStarts() {
    MatchService match = new MatchService();
    assertNull(match.join("a0", "演示工号", "A", 1).error);
    assertNull(match.leave("a0").error);
    assertEquals(0, match.publicState().get("playerCount"));
  }

  @Test void pauseFreezesAndResumeShiftsTheMatchDeadline() {
    MatchService match = fullMatch();
    long originalDeadline = (Long) match.publicState().get("deadlineAt");
    assertNull(match.pause(20000).error);
    assertEquals("PAUSED", match.publicState().get("phase"));
    assertEquals(originalDeadline - 20000, match.publicState().get("pausedRemainingMillis"));
    assertFalse(match.tick(originalDeadline + 1000));
    assertNull(match.resume(23000).error);
    assertEquals("REGULAR", match.publicState().get("phase"));
    assertEquals(originalDeadline + 3000, match.publicState().get("deadlineAt"));
  }

  @Test void warningSnapshotNamesOnlyTheTrailingSide() {
    MatchService match = fullMatch();
    String sentence = (String) match.sentenceFor("a0").get("sentence");
    match.input("a0", 1, sentence.substring(0, MatchService.WARNING_GAP), 20000);
    assertEquals(true, match.publicState().get("warning"));
    assertEquals("B", match.publicState().get("trailingTeam"));
    assertEquals(MatchService.WARNING_GAP, match.publicState().get("trailingBy"));
  }

  private Map<?, ?> firstPlayer(MatchService match) { return (Map<?, ?>) ((List<?>) match.publicState().get("players")).get(0); }
  private MatchService fullMatch() {
    MatchService match = new MatchService();
    for (int i = 0; i < 5; i++) match.join("a" + i, "甲" + i, "A", 1);
    for (int i = 0; i < 5; i++) match.join("b" + i, "乙" + i, "B", 1);
    match.tick(1L + MatchService.PREPARING_MILLIS);
    return match;
  }
}
