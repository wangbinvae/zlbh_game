CREATE TABLE IF NOT EXISTS tug_match (
  id VARCHAR(36) PRIMARY KEY,
  status VARCHAR(16) NOT NULL,
  winner_team VARCHAR(1),
  end_reason VARCHAR(128),
  started_at TIMESTAMP NOT NULL,
  finished_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS tug_match_player (
  match_id VARCHAR(36) NOT NULL,
  player_key VARCHAR(128) NOT NULL,
  employee_no VARCHAR(64) NOT NULL,
  team_code VARCHAR(1) NOT NULL,
  sentence_snapshot VARCHAR(500) NOT NULL,
  score INT NOT NULL DEFAULT 0,
  error_count INT NOT NULL DEFAULT 0,
  confirmed INT NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, player_key),
  CONSTRAINT fk_tug_match_player_match FOREIGN KEY (match_id) REFERENCES tug_match(id)
);

CREATE TABLE IF NOT EXISTS tug_sentence (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  content VARCHAR(500) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
