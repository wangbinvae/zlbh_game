package com.typingtug;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

class FreeRoomServiceTest {
  @Test void anyEmployeeMayCreateRoomAndOwnerTransfersToEarliestRemainingMember() {
    TournamentService identities = identities();
    FreeRoomService rooms = new FreeRoomService(identities);
    FreeRoomService.Result created = rooms.createRoom("a", "午休约战", "TEAM");
    assertNull(created.error);
    assertNull(rooms.enterRoom("b", created.roomId).error);
    assertNull(rooms.leaveRoom("a").error);
    Map<?, ?> current = (Map<?, ?>) rooms.publicStateFor("b").get("currentRoom");
    assertEquals("W10002", current.get("owner"));
    assertEquals(true, ((Map<?, ?>) current.get("me")).get("owner"));
  }

  @Test void roomOwnerStartsOnlyAfterBothCaptainsReady() {
    TournamentService identities = identities();
    FreeRoomService rooms = new FreeRoomService(identities);
    String roomId = rooms.createRoom("a", "一对一挑战", "SOLO").roomId;
    rooms.enterRoom("b", roomId);
    rooms.joinSide("a", "A");
    rooms.joinSide("b", "B");
    assertTrue(rooms.prepareMatch("a").error != null);
    assertNull(rooms.setReady("a", true).error);
    assertNull(rooms.setReady("b", true).error);
    FreeRoomService.StartResult started = rooms.prepareMatch("a");
    assertNull(started.error);
    assertEquals(2, started.assignments.size());
    assertTrue(started.matchKey.startsWith("free:" + roomId));
  }

  @Test void matchRegistryKeepsConcurrentRoomsIsolated() {
    MatchRegistry registry = new MatchRegistry(MatchArchive.noop(), SentenceProvider.builtIn());
    List<TournamentService.MemberAssignment> first = List.of(
        new TournamentService.MemberAssignment("a", "W1", "room-1", "A"),
        new TournamentService.MemberAssignment("b", "W2", "room-1", "B"));
    List<TournamentService.MemberAssignment> second = List.of(
        new TournamentService.MemberAssignment("c", "W3", "room-2", "A"),
        new TournamentService.MemberAssignment("d", "W4", "room-2", "B"));
    assertNull(registry.start("free:1", "FREE", "room-1", first, 100).error);
    assertNull(registry.start("free:2", "FREE", "room-2", second, 100).error);
    assertEquals("free:1", registry.playerMatchKey("a"));
    assertEquals("free:2", registry.playerMatchKey("c"));
    assertEquals(2, registry.keys().size());
  }

  private TournamentService identities() {
    TournamentService service = new TournamentService("W32299");
    service.identify("a", "W10001");
    service.identify("b", "W10002");
    return service;
  }
}
