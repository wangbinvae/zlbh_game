package com.typingtug;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

@Service
public class FreeRoomService {
  private final Map<String, Room> rooms = new LinkedHashMap<String, Room>();
  private final Map<String, String> sessionRooms = new LinkedHashMap<String, String>();
  private final TournamentService identities;

  public FreeRoomService(TournamentService identities) { this.identities = identities; }

  public synchronized Result createRoom(String sessionId, String name, String mode) {
    if (identities.employeeNoFor(sessionId).isEmpty()) return Result.error("身份尚未建立，请刷新页面后重试。");
    if (sessionRooms.containsKey(sessionId)) return Result.error("请先离开当前自由对战房。");
    String cleanName = cleanName(name);
    String cleanMode = normalizeMode(mode);
    if (cleanName == null) return Result.error("房间名称需要 2–18 个字符。");
    if (cleanMode == null) return Result.error("请选择单挑房或团队房。");
    String id = "FR-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
    Room room = new Room(id, cleanName, cleanMode, sessionId, System.currentTimeMillis());
    room.attendeeIds.add(sessionId);
    rooms.put(id, room);
    sessionRooms.put(sessionId, id);
    return Result.ok(id);
  }

  public synchronized Result enterRoom(String sessionId, String roomId) {
    Room room = rooms.get(roomId);
    if (room == null) return Result.error("自由对战房不存在或已经关闭。");
    String current = sessionRooms.get(sessionId);
    if (current != null && !current.equals(roomId)) return Result.error("请先离开当前自由对战房。");
    room.attendeeIds.add(sessionId);
    sessionRooms.put(sessionId, room.id);
    return Result.ok(room.id);
  }

  public synchronized Result leaveRoom(String sessionId) {
    Room room = currentRoom(sessionId);
    if (room == null) return Result.error("你尚未进入自由对战房。");
    if ("RUNNING".equals(room.status)) return Result.error("比赛进行中，离线不会暂停本场；请等待本场结算后再离开。");
    leaveInternal(room, sessionId);
    return Result.ok(null);
  }

  public synchronized void disconnect(String sessionId) {
    Room room = currentRoom(sessionId);
    if (room != null) leaveInternal(room, sessionId);
  }

  public synchronized Result closeRoom(String sessionId) {
    Room room = currentRoom(sessionId);
    if (room == null || !sessionId.equals(room.ownerSessionId)) return Result.error("只有房主可以关闭自由对战房。");
    if ("RUNNING".equals(room.status)) return Result.error("比赛进行中，不能关闭房间。");
    removeRoom(room);
    return Result.ok(null);
  }

  public synchronized Result joinSide(String sessionId, String side) {
    Room room = currentRoom(sessionId);
    if (room == null) return Result.error("请先进入自由对战房。");
    if ("RUNNING".equals(room.status)) return Result.error("比赛已经开始，不能中途加入。");
    String cleanSide = normalizeSide(side);
    if (cleanSide == null) return Result.error("请选择 A 队或 B 队。");
    LinkedHashSet<String> target = room.members(cleanSide);
    LinkedHashSet<String> other = room.members("A".equals(cleanSide) ? "B" : "A");
    int limit = "SOLO".equals(room.mode) ? 1 : 5;
    if (target.size() >= limit && !target.contains(sessionId)) return Result.error(cleanSide + " 队席位已满。");
    other.remove(sessionId);
    target.add(sessionId);
    room.readyA = false;
    room.readyB = false;
    return Result.ok(room.id);
  }

  public synchronized Result leaveSide(String sessionId) {
    Room room = currentRoom(sessionId);
    if (room == null) return Result.error("请先进入自由对战房。");
    if ("RUNNING".equals(room.status)) return Result.error("比赛已经开始，当前席位将保留至结算。");
    if (!room.teamAIds.remove(sessionId) && !room.teamBIds.remove(sessionId)) return Result.error("你尚未加入参赛队伍。");
    room.readyA = false;
    room.readyB = false;
    return Result.ok(room.id);
  }

  public synchronized Result setReady(String sessionId, boolean ready) {
    Room room = currentRoom(sessionId);
    if (room == null) return Result.error("请先进入自由对战房。");
    String side = sideFor(room, sessionId);
    if (side == null) return Result.error("请先加入 A 队或 B 队。");
    if (!sessionId.equals(captain(room, side))) return Result.error("只有本队队长可以改变准备状态。");
    if ("RUNNING".equals(room.status)) return Result.error("比赛已经开始。");
    if ("A".equals(side)) room.readyA = ready; else room.readyB = ready;
    return Result.ok(room.id);
  }

  public synchronized StartResult prepareMatch(String sessionId) {
    Room room = currentRoom(sessionId);
    if (room == null || !sessionId.equals(room.ownerSessionId)) return StartResult.error("只有房主可以开始本场比赛。");
    if ("RUNNING".equals(room.status)) return StartResult.error("本房已有比赛正在进行。");
    if (room.teamAIds.isEmpty() || room.teamBIds.isEmpty()) return StartResult.error("双方至少各有一名参赛者才能开始。");
    if (!room.readyA || !room.readyB) return StartResult.error("双方队长都准备后才能开始。");
    List<TournamentService.MemberAssignment> assignments = new ArrayList<TournamentService.MemberAssignment>();
    addAssignments(assignments, room, "A");
    addAssignments(assignments, room, "B");
    room.status = "RUNNING";
    room.activeMatchKey = "free:" + room.id + ":" + UUID.randomUUID();
    room.lastResult = null;
    return StartResult.ok(room.id, room.activeMatchKey, assignments);
  }

  public synchronized void rollbackPreparedMatch(String roomId) {
    Room room = rooms.get(roomId);
    if (room == null || !"RUNNING".equals(room.status)) return;
    room.status = "WAITING";
    room.activeMatchKey = null;
  }

  public synchronized void finishMatch(String roomId, String winner, int teamAScore, int teamBScore) {
    Room room = rooms.get(roomId);
    if (room == null) return;
    Map<String, Object> result = new LinkedHashMap<String, Object>();
    result.put("winner", winner); result.put("teamAScore", teamAScore); result.put("teamBScore", teamBScore); result.put("endedAt", System.currentTimeMillis());
    room.lastResult = result;
    room.status = "WAITING";
    room.activeMatchKey = null;
    room.readyA = false;
    room.readyB = false;
    if (room.attendeeIds.isEmpty()) removeRoom(room);
  }

  public synchronized Map<String, Object> publicStateFor(String sessionId) {
    Map<String, Object> state = new LinkedHashMap<String, Object>();
    state.put("type", "free:state");
    List<Map<String, Object>> summaries = new ArrayList<Map<String, Object>>();
    for (Room room : rooms.values()) summaries.add(summary(room));
    state.put("rooms", summaries);
    Room current = currentRoom(sessionId);
    state.put("currentRoom", current == null ? null : details(current, sessionId));
    return state;
  }

  public synchronized String currentRoomId(String sessionId) { return sessionRooms.get(sessionId); }
  public synchronized String activeMatchKeyFor(String sessionId) { Room room = currentRoom(sessionId); return room == null ? null : room.activeMatchKey; }
  public synchronized boolean isOwner(String sessionId, String roomId) { Room room = rooms.get(roomId); return room != null && sessionId.equals(room.ownerSessionId); }
  public synchronized boolean isAttendee(String sessionId, String roomId) { Room room = rooms.get(roomId); return room != null && room.attendeeIds.contains(sessionId); }
  public synchronized String sideForCurrentRoom(String sessionId) { Room room = currentRoom(sessionId); return room == null ? null : sideFor(room, sessionId); }

  private void leaveInternal(Room room, String sessionId) {
    room.attendeeIds.remove(sessionId);
    room.teamAIds.remove(sessionId);
    room.teamBIds.remove(sessionId);
    room.readyA = false;
    room.readyB = false;
    sessionRooms.remove(sessionId);
    if (sessionId.equals(room.ownerSessionId)) room.ownerSessionId = room.attendeeIds.isEmpty() ? null : room.attendeeIds.iterator().next();
    if (room.attendeeIds.isEmpty() && !"RUNNING".equals(room.status)) removeRoom(room);
  }

  private void removeRoom(Room room) {
    rooms.remove(room.id);
    for (String attendeeId : new ArrayList<String>(room.attendeeIds)) sessionRooms.remove(attendeeId);
  }

  private void addAssignments(List<TournamentService.MemberAssignment> output, Room room, String side) {
    for (String memberId : room.members(side)) output.add(new TournamentService.MemberAssignment(memberId, identities.employeeNoFor(memberId), room.id, side));
  }

  private Map<String, Object> summary(Room room) {
    Map<String, Object> item = new LinkedHashMap<String, Object>();
    item.put("id", room.id); item.put("name", room.name); item.put("mode", room.mode); item.put("status", room.status);
    item.put("owner", identities.employeeNoFor(room.ownerSessionId)); item.put("attendeeCount", room.attendeeIds.size());
    item.put("teamACount", room.teamAIds.size()); item.put("teamBCount", room.teamBIds.size()); item.put("createdAt", room.createdAt);
    return item;
  }

  private Map<String, Object> details(Room room, String sessionId) {
    Map<String, Object> item = summary(room);
    item.put("ownerSessionId", room.ownerSessionId); item.put("teamA", members(room.teamAIds)); item.put("teamB", members(room.teamBIds));
    item.put("readyA", room.readyA); item.put("readyB", room.readyB); item.put("activeMatchKey", room.activeMatchKey); item.put("lastResult", room.lastResult);
    Map<String, Object> me = new LinkedHashMap<String, Object>();
    me.put("owner", sessionId.equals(room.ownerSessionId)); me.put("side", sideFor(room, sessionId)); me.put("captain", sessionId.equals(captain(room, sideFor(room, sessionId))));
    item.put("me", me);
    return item;
  }

  private List<Map<String, Object>> members(LinkedHashSet<String> ids) {
    List<Map<String, Object>> output = new ArrayList<Map<String, Object>>();
    for (String id : ids) {
      Map<String, Object> item = new LinkedHashMap<String, Object>();
      item.put("id", id); item.put("employeeNo", identities.employeeNoFor(id)); output.add(item);
    }
    return output;
  }

  private Room currentRoom(String sessionId) { return rooms.get(sessionRooms.get(sessionId)); }
  private static String sideFor(Room room, String sessionId) { if (sessionId == null) return null; if (room.teamAIds.contains(sessionId)) return "A"; if (room.teamBIds.contains(sessionId)) return "B"; return null; }
  private static String captain(Room room, String side) { if (side == null) return null; LinkedHashSet<String> members = room.members(side); return members.isEmpty() ? null : members.iterator().next(); }
  private static String normalizeMode(String value) { String mode = value == null ? "" : value.trim().toUpperCase(); return "SOLO".equals(mode) || "TEAM".equals(mode) ? mode : null; }
  private static String normalizeSide(String value) { String side = value == null ? "" : value.trim().toUpperCase(); return "A".equals(side) || "B".equals(side) ? side : null; }
  private static String cleanName(String value) { String text = value == null ? "" : value.trim(); int length = text.codePointCount(0, text.length()); return length >= 2 && length <= 18 ? text : null; }

  static final class Room {
    final String id, name, mode;
    final long createdAt;
    String ownerSessionId, status = "WAITING", activeMatchKey;
    boolean readyA, readyB;
    Map<String, Object> lastResult;
    final LinkedHashSet<String> attendeeIds = new LinkedHashSet<String>();
    final LinkedHashSet<String> teamAIds = new LinkedHashSet<String>();
    final LinkedHashSet<String> teamBIds = new LinkedHashSet<String>();
    Room(String id, String name, String mode, String ownerSessionId, long createdAt) { this.id = id; this.name = name; this.mode = mode; this.ownerSessionId = ownerSessionId; this.createdAt = createdAt; }
    LinkedHashSet<String> members(String side) { return "A".equals(side) ? teamAIds : teamBIds; }
  }

  static class Result {
    final String error, roomId;
    private Result(String error, String roomId) { this.error = error; this.roomId = roomId; }
    static Result ok(String roomId) { return new Result(null, roomId); }
    static Result error(String error) { return new Result(error, null); }
  }

  static final class StartResult extends Result {
    final String matchKey;
    final List<TournamentService.MemberAssignment> assignments;
    private StartResult(String error, String roomId, String matchKey, List<TournamentService.MemberAssignment> assignments) { super(error, roomId); this.matchKey = matchKey; this.assignments = assignments; }
    static StartResult ok(String roomId, String matchKey, List<TournamentService.MemberAssignment> assignments) { return new StartResult(null, roomId, matchKey, assignments); }
    static StartResult error(String error) { return new StartResult(error, null, null, Collections.emptyList()); }
  }
}
