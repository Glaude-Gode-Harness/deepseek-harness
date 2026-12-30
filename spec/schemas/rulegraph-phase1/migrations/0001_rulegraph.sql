-- RuleGraph Phase 1 D1 schema. Graph payloads are metadata-only.
-- @prov ENT-STATE, ENT-NODE, ENT-EDGE, ENT-BATCH, ENT-CONFORMANCE
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS installations (
  installation_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  workspace_hash TEXT NOT NULL,
  host_label TEXT,
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  consent_mode TEXT NOT NULL CHECK (consent_mode = 'metadata_only'),
  redaction_policy_version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS graph_nodes (
  installation_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'Session', 'Turn', 'Step', 'ToolCall', 'ReasoningStep', 'Error',
    'WatchdogEvent', 'CodeRule', 'LogicPattern', 'RuleViolation',
    'GoalRound', 'ConformanceRun', 'ExecutionEnvironment'
  )),
  session_id TEXT,
  occurred_at TEXT NOT NULL,
  attrs_json TEXT NOT NULL,
  provenance_event_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (installation_id, node_id),
  FOREIGN KEY (installation_id) REFERENCES installations(installation_id)
);
CREATE INDEX IF NOT EXISTS idx_nodes_kind_time ON graph_nodes(installation_id, kind, occurred_at);
CREATE INDEX IF NOT EXISTS idx_nodes_session_kind ON graph_nodes(installation_id, session_id, kind);

CREATE TABLE IF NOT EXISTS graph_edges (
  installation_id TEXT NOT NULL,
  edge_id TEXT NOT NULL,
  src_id TEXT NOT NULL,
  dst_id TEXT NOT NULL,
  relation TEXT NOT NULL CHECK (relation IN (
    'CONTAINS', 'HAS_TURN', 'HAS_STEP', 'HAS_TOOL_CALL', 'HAS_REASONING_STEP',
    'HAS_ERROR', 'PRODUCES', 'DENIED_BY', 'UNLOCKS', 'OBSERVED',
    'EVENTS', 'VIOLATES', 'RUNS', 'COVERS'
  )),
  session_id TEXT,
  occurred_at TEXT NOT NULL,
  attrs_json TEXT,
  provenance_event_key TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (installation_id, edge_id),
  FOREIGN KEY (installation_id) REFERENCES installations(installation_id)
);
CREATE INDEX IF NOT EXISTS idx_edges_src ON graph_edges(installation_id, src_id, relation);
CREATE INDEX IF NOT EXISTS idx_edges_dst ON graph_edges(installation_id, dst_id, relation);
CREATE INDEX IF NOT EXISTS idx_edges_session ON graph_edges(installation_id, session_id, relation);

CREATE TABLE IF NOT EXISTS ingest_runs (
  installation_id TEXT NOT NULL,
  batch_id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  received_at TEXT NOT NULL,
  payload_digest TEXT NOT NULL,
  event_count INTEGER NOT NULL CHECK (event_count >= 0),
  accepted_count INTEGER NOT NULL CHECK (accepted_count >= 0),
  duplicate_count INTEGER NOT NULL CHECK (duplicate_count >= 0),
  rejected_count INTEGER NOT NULL CHECK (rejected_count >= 0),
  status TEXT NOT NULL CHECK (status IN ('accepted', 'partial', 'rejected')),
  error_code TEXT,
  FOREIGN KEY (installation_id) REFERENCES installations(installation_id)
);

CREATE TABLE IF NOT EXISTS ingest_watermarks (
  installation_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  format_version INTEGER NOT NULL,
  last_contiguous_seq INTEGER NOT NULL,
  gap_from_seq INTEGER,
  gap_to_seq INTEGER,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (installation_id, session_id, format_version),
  FOREIGN KEY (installation_id) REFERENCES installations(installation_id)
);

CREATE TABLE IF NOT EXISTS conformance_runs (
  installation_id TEXT NOT NULL,
  run_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  pattern_version TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN (
    'match', 'deviation', 'insufficient_evidence', 'not_applicable'
  )),
  evidence_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (installation_id) REFERENCES installations(installation_id)
);
CREATE INDEX IF NOT EXISTS idx_conformance_session ON conformance_runs(installation_id, session_id, created_at);
