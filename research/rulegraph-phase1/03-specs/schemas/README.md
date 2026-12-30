# RuleGraph Phase 1 — schema derivation map

Authoritative JSON Schemas live under `spec/schemas/rulegraph-phase1/`:

| Entity | Schema | D1 table | Research justification |
|---|---|---|---|
| `GraphNode` | `graph-node.schema.json` | `graph_nodes` | `ENT-NODE`, `CON-PRIVACY` |
| `GraphEdge` | `graph-edge.schema.json` | `graph_edges` | `ENT-EDGE`, `CON-CONFORMANCE` |
| `IngestBatch` | `ingest-batch.schema.json` | `ingest_runs` | `ENT-BATCH`, `CON-OUTBOX` |
| `ConformanceRun` | `conformance-run.schema.json` | `conformance_runs` | `ENT-CONFORMANCE`, `CON-CONFORMANCE` |
| `IngestState` | `ingest-state.schema.json` | `installations`, `ingest_watermarks` | `ENT-STATE`, `CON-INTEGRITY`, `CON-DEPLOY` |

The SQL contract is `migrations/0001_rulegraph.sql` with `migrations/0001_rulegraph.rollback.sql`. Node and edge payloads are strict, allowlisted metadata; free-form prompts, reasoning text, tool arguments and secrets are not part of the schema. `node research/rulegraph-phase1/engine-proof.mjs` applies the migration to `node:sqlite`, inserts a sample session graph, runs a recursive CTE and rolls back.
