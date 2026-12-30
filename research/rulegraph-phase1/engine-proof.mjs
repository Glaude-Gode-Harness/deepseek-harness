import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const root = 'spec/schemas/rulegraph-phase1/migrations'
const db = new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys = ON')
db.exec(fs.readFileSync(root + '/0001_rulegraph.sql', 'utf8'))
const now = '2026-12-29T18:10:00.000Z'
db.prepare('INSERT INTO installations (installation_id, label, workspace_hash, schema_version, consent_mode, redaction_policy_version, created_at, last_seen_at) VALUES (?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'fixture', 'a'.repeat(64), 1, 'metadata_only', 1, now, now)
db.prepare('INSERT INTO graph_nodes (installation_id, node_id, kind, session_id, occurred_at, attrs_json, provenance_event_key, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'session:s1', 'Session', 's1', now, '{}', 'ledger:s1:0', now, now)
db.prepare('INSERT INTO graph_nodes (installation_id, node_id, kind, session_id, occurred_at, attrs_json, provenance_event_key, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'tool:s1:1:1:c1', 'ToolCall', 's1', now, '{"tool_name":"pwsh"}', 'ledger:s1:5', now, now)
db.prepare('INSERT INTO graph_edges (installation_id, edge_id, src_id, dst_id, relation, session_id, occurred_at, created_at) VALUES (?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'edge-1', 'session:s1', 'tool:s1:1:1:c1', 'CONTAINS', 's1', now, now)
db.prepare('INSERT INTO ingest_runs (installation_id, batch_id, schema_version, received_at, payload_digest, event_count, accepted_count, duplicate_count, rejected_count, status) VALUES (?,?,?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'batch-fixture-0001', 1, now, 'b'.repeat(64), 2, 2, 0, 0, 'accepted')
db.prepare('INSERT INTO ingest_watermarks (installation_id, session_id, format_version, last_contiguous_seq, updated_at) VALUES (?,?,?,?,?)')
  .run('inst-fixture-0001', 's1', 4, 5, now)
db.prepare('INSERT INTO conformance_runs (installation_id, run_id, session_id, pattern_id, pattern_version, decision, evidence_json, created_at) VALUES (?,?,?,?,?,?,?,?)')
  .run('inst-fixture-0001', 'run-fixture-0001', 's1', 'GATE-REPO-01', '1', 'insufficient_evidence', '[]', now)
const reachable = db.prepare(`
  WITH RECURSIVE reach(node_id) AS (
    SELECT 'session:s1'
    UNION ALL
    SELECT e.dst_id FROM graph_edges e JOIN reach r ON e.src_id = r.node_id
    WHERE e.installation_id = ? AND e.relation IN ('CONTAINS','HAS_TURN','HAS_STEP','HAS_TOOL_CALL','DENIED_BY')
  )
  SELECT count(*) AS n FROM reach
`).get('inst-fixture-0001').n
const counts = Object.fromEntries(['graph_nodes', 'graph_edges', 'ingest_runs', 'ingest_watermarks', 'conformance_runs']
  .map((table) => [table, db.prepare('SELECT count(*) AS n FROM ' + table).get().n]))
db.exec(fs.readFileSync(root + '/0001_rulegraph.rollback.sql', 'utf8'))
const tablesAfterRollback = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
console.log(JSON.stringify({ forward: true, reachableFromSession: reachable, counts, tablesAfterRollback, exitCode: 0 }))
