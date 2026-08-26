package com.typingtug;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class TournamentServiceTest {
  @Test void onlyConfiguredAdminMayCreateEventAndAdminStillActsAsEmployee() {
    TournamentService event = new TournamentService("W32299");
    event.identify("admin", "W32299");
    event.identify("employee", "W10001");
    assertTrue(event.createEvent("employee", "研发部夏季打字赛").error != null);
    assertNull(event.createEvent("admin", "研发部夏季打字赛").error);
    assertEquals("研发部夏季打字赛", event.publicStateFor("admin").get("name"));
    assertEquals("W32299", event.publicStateFor("admin").get("owner"));
    assertEquals(true, ((Map<?, ?>) event.publicStateFor("admin").get("me")).get("admin"));
    assertNull(event.createTeam("admin", "管理员也参赛").error);
  }

  @Test void sixTeamsAllPlayInThreeOpeningMatches() {
    TournamentService event = eventWithTeams(6);
    assertNull(event.lockAndGenerate("s0", 100).error);
    Map<?, ?> round = currentRound(event, "s0");
    assertEquals(3, ((List<?>) round.get("matches")).size());
    assertEquals(null, round.get("byeTeamId"));
  }

  @Test void sevenTeamsCreateThreeMatchesAndOneBye() {
    TournamentService event = eventWithTeams(7);
    assertNull(event.lockAndGenerate("s0", 100).error);
    Map<?, ?> round = currentRound(event, "s0");
    assertEquals(3, ((List<?>) round.get("matches")).size());
    assertTrue(round.get("byeTeamId") != null);
  }

  @Test void publishedRoundRequiresReadyTeamsAndFreezesEveryRosterOnStart() {
    TournamentService event = eventWithTeams(2);
    assertNull(event.lockAndGenerate("s0", 100).error);
    assertNull(event.publishCurrentRound("s0").error);
    Map<?, ?> match = firstMatch(event, "s0");
    assertTrue(event.prepareMatch("s0", String.valueOf(match.get("id"))).error != null);
    assertNull(event.setReady("s0", true).error);
    assertNull(event.setReady("s1", true).error);
    assertNull(event.prepareMatch("s0", String.valueOf(match.get("id"))).error);
    event.identify("late", "迟到成员");
    String teamId = String.valueOf(match.get("teamAId"));
    assertTrue(event.joinTeam("late", teamId).error != null);
    assertEquals(true, event.publicStateFor("s0").get("rosterFrozen"));
  }

  @Test void teamMemberMayWatchWithoutLeavingTheirTeam() {
    TournamentService event = eventWithTeams(2);
    assertNull(event.setSpectating("s1", true).error);
    Map<?, ?> me = (Map<?, ?>) event.publicStateFor("s1").get("me");
    assertEquals(true, me.get("spectating"));
    assertTrue(me.get("teamId") != null);
  }

  @Test void lockedCaptainCannotLeaveButOrdinaryMemberMayLeave() {
    TournamentService event = eventWithTeams(2);
    Map<?, ?> firstTeam = (Map<?, ?>) ((List<?>) event.publicStateFor("s0").get("teams")).get(0);
    String firstTeamId = String.valueOf(firstTeam.get("id"));
    event.identify("member", "普通成员");
    assertNull(event.joinTeam("member", firstTeamId).error);
    assertNull(event.lockAndGenerate("s0", 100).error);

    assertTrue(event.leaveTeam("s0").error.contains("队长不能退出"));
    assertNull(event.leaveTeam("member").error);
    assertEquals(firstTeamId, ((Map<?, ?>) event.publicStateFor("s0").get("me")).get("teamId"));
    assertEquals(null, ((Map<?, ?>) event.publicStateFor("member").get("me")).get("teamId"));
  }

  @Test void disconnectedMemberKeepsSeatAndSameEmployeeReconnectsIntoIt() {
    TournamentService event = eventWithTeams(2);
    Map<?, ?> before = (Map<?, ?>) ((List<?>) event.publicStateFor("s0").get("teams")).get(0);
    String teamId = String.valueOf(before.get("id"));
    event.lockAndGenerate("s0", 100);

    event.disconnect("s0");
    Map<?, ?> offlineMember = (Map<?, ?>) ((List<?>) ((Map<?, ?>) ((List<?>) event.publicStateFor("s1").get("teams")).get(0)).get("members")).get(0);
    assertEquals(false, offlineMember.get("online"));
    event.identify("s0-reconnected", "admin-001");

    Map<?, ?> reconnectedState = event.publicStateFor("s0-reconnected");
    assertEquals(teamId, ((Map<?, ?>) reconnectedState.get("me")).get("teamId"));
    Map<?, ?> restoredTeam = (Map<?, ?>) ((List<?>) reconnectedState.get("teams")).get(0);
    assertEquals("s0-reconnected", restoredTeam.get("captainId"));
    Map<?, ?> restoredMember = (Map<?, ?>) ((List<?>) restoredTeam.get("members")).get(0);
    assertEquals(true, restoredMember.get("online"));
    assertEquals("s0-reconnected", restoredMember.get("id"));
  }

  @Test void eachOnlineMemberControlsOnlyTheirOwnReadyState() {
    TournamentService event = eventWithTeams(2);
    Map<?, ?> firstTeam = (Map<?, ?>) ((List<?>) event.publicStateFor("s0").get("teams")).get(0);
    String firstTeamId = String.valueOf(firstTeam.get("id"));
    event.identify("member", "接任成员");
    assertNull(event.joinTeam("member", firstTeamId).error);

    assertNull(event.setReady("member", true).error);
    Map<?, ?> partiallyReady = (Map<?, ?>) ((List<?>) event.publicStateFor("member").get("teams")).get(0);
    assertEquals("s0", partiallyReady.get("captainId"));
    assertEquals(false, partiallyReady.get("ready"));
    assertNull(event.setReady("s0", true).error);
    Map<?, ?> allReady = (Map<?, ?>) ((List<?>) event.publicStateFor("member").get("teams")).get(0);
    assertEquals(true, allReady.get("ready"));
    assertEquals(2, allReady.get("readyCount"));
  }

  @Test void offlineUnreadySeatDoesNotBlockTheOnlineLineup() {
    TournamentService event = eventWithTeams(2);
    Map<?, ?> firstTeam = (Map<?, ?>) ((List<?>) event.publicStateFor("s0").get("teams")).get(0);
    String firstTeamId = String.valueOf(firstTeam.get("id"));
    event.identify("member", "临时离线成员");
    assertNull(event.joinTeam("member", firstTeamId).error);
    assertNull(event.setReady("s0", true).error);
    event.disconnect("member");
    Map<?, ?> team = (Map<?, ?>) ((List<?>) event.publicStateFor("s0").get("teams")).get(0);
    assertEquals(true, team.get("ready"));
  }

  @Test void startErrorNamesEveryUnreadyTeam() {
    TournamentService event = eventWithTeams(2);
    event.lockAndGenerate("s0", 100);
    event.publishCurrentRound("s0");
    Map<?, ?> match = firstMatch(event, "s0");
    TournamentService.StartResult result = event.prepareMatch("s0", String.valueOf(match.get("id")));
    assertTrue(result.error.contains("战队0"));
    assertTrue(result.error.contains("战队1"));
    assertTrue(result.error.contains("尚未准备"));
  }

  @Test void bracketAdjustmentRequiresReasonAndIsLockedAfterPublish() {
    TournamentService event = eventWithTeams(4);
    event.lockAndGenerate("s0", 100);
    Map<?, ?> round = currentRound(event, "s0");
    List<?> matches = (List<?>) round.get("matches");
    Map<?, ?> first = (Map<?, ?>) matches.get(0), second = (Map<?, ?>) matches.get(1);
    assertTrue(event.swapDraftTeams("s0", String.valueOf(first.get("teamAId")), String.valueOf(second.get("teamAId")), "").error != null);
    assertNull(event.swapDraftTeams("s0", String.valueOf(first.get("teamAId")), String.valueOf(second.get("teamAId")), "部门回避").error);
    event.publishCurrentRound("s0");
    assertTrue(event.swapDraftTeams("s0", String.valueOf(first.get("teamAId")), String.valueOf(second.get("teamAId")), "再次调整").error != null);
  }

  private TournamentService eventWithTeams(int count) {
    TournamentService event = new TournamentService("admin-001");
    for (int index = 0; index < count; index++) {
      String sessionId = "s" + index;
      event.identify(sessionId, index == 0 ? "admin-001" : "员工" + index);
      assertNull(event.createTeam(sessionId, "战队" + index).error);
    }
    return event;
  }
  private Map<?, ?> currentRound(TournamentService event, String sessionId) {
    List<?> rounds = (List<?>) event.publicStateFor(sessionId).get("rounds");
    return (Map<?, ?>) rounds.get(rounds.size() - 1);
  }
  private Map<?, ?> firstMatch(TournamentService event, String sessionId) {
    return (Map<?, ?>) ((List<?>) currentRound(event, sessionId).get("matches")).get(0);
  }
}
