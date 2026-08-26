package com.typingtug;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component @Profile({"mysql", "local"})
final class MySqlMatchArchive implements MatchArchive, SentenceProvider {
  private static final int ROUNDS = 8, CATEGORY_COUNT = 9;
  private final String url, username, password;

  MySqlMatchArchive(@Value("${tug.mysql.url}") String url, @Value("${tug.mysql.username}") String username, @Value("${tug.mysql.password}") String password) {
    this.url = url; this.username = username; this.password = password;
    try (Connection connection = connection()) { ensureSchema(connection); }
    catch (SQLException error) { throw new IllegalStateException("无法连接 MySQL；请检查 TUG_MYSQL_URL、TUG_MYSQL_USERNAME 和 TUG_MYSQL_PASSWORD。", error); }
  }

  @Override public List<SentencePlanEntry> planFor(String matchId, String playerKey) {
    try (Connection connection = connection()) {
      Map<Long, List<SentencePlanEntry>> candidates = loadCandidates(connection);
      if (candidates.size() != CATEGORY_COUNT) throw new IllegalStateException("当前可出题分类必须恰好为 9 类，实际为 " + candidates.size() + " 类。");
      for (List<SentencePlanEntry> values : candidates.values()) if (values.size() < ROUNDS) throw new IllegalStateException("至少有一个分类的合格题句不足 8 条。");
      List<Long> categories = new ArrayList<Long>(candidates.keySet());
      Map<Long, List<SentencePlanEntry>> picks = new HashMap<Long, List<SentencePlanEntry>>();
      for (Long category : categories) {
        List<SentencePlanEntry> shuffled = new ArrayList<SentencePlanEntry>(candidates.get(category));
        Collections.shuffle(shuffled, ThreadLocalRandom.current());
        picks.put(category, new ArrayList<SentencePlanEntry>(shuffled.subList(0, ROUNDS)));
      }
      List<SentencePlanEntry> plan = new ArrayList<SentencePlanEntry>();
      Long previousLast = null;
      for (int round = 0; round < ROUNDS; round++) {
        List<Long> order = new ArrayList<Long>(categories);
        Collections.shuffle(order, ThreadLocalRandom.current());
        if (previousLast != null && previousLast.equals(order.get(0))) Collections.swap(order, 0, 1);
        for (Long category : order) plan.add(picks.get(category).get(round));
        previousLast = order.get(order.size() - 1);
      }
      savePlan(connection, matchId, playerKey, plan);
      return plan;
    } catch (SQLException error) { throw new IllegalStateException("无法从 MySQL 生成个人题单。", error); }
  }

  @Override public void started(String matchId, long startedAt, List<Map<String, Object>> players) {
    try (Connection connection = connection()) {
      try (PreparedStatement insert = connection.prepareStatement("INSERT INTO tug_match (id, started_at, status) VALUES (?, ?, 'RUNNING')")) {
        insert.setString(1, matchId); insert.setTimestamp(2, java.sql.Timestamp.from(Instant.ofEpochMilli(startedAt))); insert.executeUpdate();
      }
      savePlayers(connection, matchId, players, false);
    } catch (SQLException error) { throw new IllegalStateException("无法保存比赛开始记录。", error); }
  }
  @Override public void finished(String matchId, long finishedAt, String winner, String reason, List<Map<String, Object>> players) {
    if (matchId == null) return;
    try (Connection connection = connection()) {
      try (PreparedStatement update = connection.prepareStatement("UPDATE tug_match SET status = 'ENDED', winner_team = ?, end_reason = ?, finished_at = ? WHERE id = ?")) {
        update.setString(1, winner); update.setString(2, reason); update.setTimestamp(3, java.sql.Timestamp.from(Instant.ofEpochMilli(finishedAt))); update.setString(4, matchId); update.executeUpdate();
      }
      savePlayers(connection, matchId, players, true);
    } catch (SQLException error) { throw new IllegalStateException("无法保存比赛结算记录。", error); }
  }

  private Map<Long, List<SentencePlanEntry>> loadCandidates(Connection connection) throws SQLException {
    Map<Long, List<SentencePlanEntry>> output = new HashMap<Long, List<SentencePlanEntry>>();
    String sql = "SELECT s.id, s.category_id, s.content FROM tug_sentence s JOIN tug_sentence_category c ON c.id = s.category_id "
      + "WHERE s.review_status = 'APPROVED' AND s.is_active <> 0 AND c.is_active <> 0 AND s.char_count BETWEEN 20 AND 30 AND s.punctuation_count * 5 <= s.char_count";
    try (PreparedStatement statement = connection.prepareStatement(sql); java.sql.ResultSet rows = statement.executeQuery()) {
      while (rows.next()) { long category = rows.getLong(2); if (!output.containsKey(category)) output.put(category, new ArrayList<SentencePlanEntry>()); output.get(category).add(new SentencePlanEntry(category, rows.getLong(1), rows.getString(3))); }
    }
    return output;
  }
  private void savePlan(Connection connection, String matchId, String playerKey, List<SentencePlanEntry> plan) throws SQLException {
    try (PreparedStatement clear = connection.prepareStatement("DELETE FROM tug_match_player_sentence WHERE match_id = ? AND player_key = ?")) { clear.setString(1, matchId); clear.setString(2, playerKey); clear.executeUpdate(); }
    try (PreparedStatement insert = connection.prepareStatement("INSERT INTO tug_match_player_sentence (match_id, player_key, queue_no, round_no, slot_no, category_id, sentence_id, sentence_snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")) {
      for (int index = 0; index < plan.size(); index++) { SentencePlanEntry entry = plan.get(index); insert.setString(1, matchId); insert.setString(2, playerKey); insert.setInt(3, index + 1); insert.setInt(4, index / CATEGORY_COUNT + 1); insert.setInt(5, index % CATEGORY_COUNT + 1); insert.setLong(6, entry.categoryId); insert.setLong(7, entry.sentenceId); insert.setString(8, entry.content); insert.addBatch(); }
      insert.executeBatch();
    }
  }
  private void savePlayers(Connection connection, String matchId, List<Map<String, Object>> players, boolean update) throws SQLException {
    String sql = update ? "UPDATE tug_match_player SET score = ?, error_count = ?, confirmed = ? WHERE match_id = ? AND player_key = ?" : "INSERT INTO tug_match_player (match_id, player_key, employee_no, team_code, sentence_snapshot, score, error_count, confirmed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    try (PreparedStatement statement = connection.prepareStatement(sql)) {
      for (Map<String, Object> player : players) { if (update) { statement.setInt(1, number(player, "score")); statement.setInt(2, number(player, "errorCount")); statement.setInt(3, number(player, "confirmed")); statement.setString(4, matchId); statement.setString(5, text(player, "id")); } else { statement.setString(1, matchId); statement.setString(2, text(player, "id")); statement.setString(3, text(player, "employeeNo")); statement.setString(4, text(player, "team")); statement.setString(5, text(player, "sentence")); statement.setInt(6, number(player, "score")); statement.setInt(7, number(player, "errorCount")); statement.setInt(8, number(player, "confirmed")); } statement.addBatch(); }
      statement.executeBatch();
    }
  }
  private Connection connection() throws SQLException { return DriverManager.getConnection(url, username, password); }
  private void ensureSchema(Connection connection) throws SQLException {
    try (Statement statement = connection.createStatement()) {
      statement.executeUpdate("CREATE TABLE IF NOT EXISTS tug_match (id VARCHAR(36) PRIMARY KEY, status VARCHAR(16) NOT NULL, winner_team VARCHAR(1), end_reason VARCHAR(128), started_at TIMESTAMP NOT NULL, finished_at TIMESTAMP NULL)");
      statement.executeUpdate("CREATE TABLE IF NOT EXISTS tug_match_player (match_id VARCHAR(36) NOT NULL, player_key VARCHAR(128) NOT NULL, employee_no VARCHAR(64) NOT NULL, team_code VARCHAR(1) NOT NULL, sentence_snapshot VARCHAR(1000) NOT NULL, score INT NOT NULL DEFAULT 0, error_count INT NOT NULL DEFAULT 0, confirmed INT NOT NULL DEFAULT 0, PRIMARY KEY (match_id, player_key))");
      statement.executeUpdate("CREATE TABLE IF NOT EXISTS tug_match_player_sentence (match_id VARCHAR(36) NOT NULL, player_key VARCHAR(128) NOT NULL, queue_no TINYINT UNSIGNED NOT NULL, round_no TINYINT UNSIGNED NOT NULL, slot_no TINYINT UNSIGNED NOT NULL, category_id BIGINT UNSIGNED NOT NULL, sentence_id BIGINT UNSIGNED NOT NULL, sentence_snapshot VARCHAR(1000) NOT NULL, PRIMARY KEY (match_id, player_key, queue_no), KEY idx_tug_match_player_sentence_next (match_id, player_key, queue_no))");
    }
  }
  private static String text(Map<String, Object> value, String key) { Object output = value.get(key); return output == null ? "" : String.valueOf(output); }
  private static int number(Map<String, Object> value, String key) { Object output = value.get(key); return output instanceof Number ? ((Number) output).intValue() : 0; }
}
