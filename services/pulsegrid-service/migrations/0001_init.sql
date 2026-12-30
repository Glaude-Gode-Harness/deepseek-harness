-- Pulsegrid leaderboard: one row per submitted run.
-- No IP, account, email, device id or raw request body is stored.
CREATE TABLE IF NOT EXISTS scores (
  id TEXT PRIMARY KEY,
  client_run_id TEXT NOT NULL UNIQUE,
  callsign TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0),
  collected INTEGER NOT NULL CHECK (collected >= 0),
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_leaderboard
  ON scores (score DESC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_scores_callsign_created
  ON scores (callsign, created_at);
