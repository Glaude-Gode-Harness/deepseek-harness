# RuleGraph Phase 1 — research index

**Slice / planId:** `rulegraph-phase1`
**Researcher:** `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`)
**Date:** 2026-12-29 UTC
**Status:** research recorded; independent documentation and schema gates are `MISSING` pending owner/reviewer action.

## Artefact list

- [01-landscape.md](01-landscape.md) — peer-proposal review and the corrected read-only architecture.
- [02-oss.md](02-oss.md) — prior art and the pinned FlowGate reference only.
- [03-specs/schemas/README.md](03-specs/schemas/README.md) — GraphNode/GraphEdge/IngestBatch/ConformanceRun/IngestState derivation map.
- [04-capabilities.md](04-capabilities.md) — verified DSH event, goal, telemetry and repository capabilities.
- [05-qualification.md](05-qualification.md) — adopt/adapt/reject decisions, limits and gated future phases.
- [pinned/dsh-telemetry-contract.md](pinned/dsh-telemetry-contract.md) — pinned installed-runtime contracts.
- [pinned/cloudflare-deploy-route.md](pinned/cloudflare-deploy-route.md) — owner-routed Cloudflare deployment contract.
- [owner-decision-od-rg-001.md](owner-decision-od-rg-001.md) — owner approval of the named seam/boundary and continuous metadata deviation.
- [owner-decision-od-rg-002.md](owner-decision-od-rg-002.md) — owner acceptance of the parity gate as a hard precondition, with eight criteria, provisional-work allowance, write freeze and ordering.
- [engine-proof.mjs](engine-proof.mjs) — `node:sqlite` forward/query/rollback proof for the D1 schema.
- [provenance.json](provenance.json) — sources and claim entries.
- [open-questions.json](open-questions.json) — unresolved owner/deployment questions.
- [external-dependencies.json](external-dependencies.json) — canonical external-contract register: sourceRef, versionPin, retrievedAt, capabilityIds and status for every external API/doc/schema/validator the plan relies on.
- Proposed parity contracts: `spec/parity/ownership.v1.json` (one canonical owner per entity) and `spec/parity/parity-report.schema.json` (read-only report shape).

## Findings that change the peer proposal

1. In installed DSH 0.4.0-rc.1, `ctx.otel` is a channel/reporter factory (`createEventReporter`, `createSessionLogReporter`, execution-environment snapshots), not a collector or graph source.
2. `ctx.sessionTelemetry` is one backend service per context. The shipped `@deepseek-ai/dsh-session-telemetry-otel` backend supports only `FEEDBACK_ONLY` and `DISABLED`, captures on-demand after explicit feedback, and deliberately withholds operational records that lack a `sourceEvent`. Direct `emit()` is a no-op. A second backend cannot be mounted, and a graph cannot assume a continuous ledger+ops feed from it.
3. `HostCanonicalEventSeam` is the read-only Host listener seam for canonical `session/event` records (plus lifecycle listeners only for in-memory priming/closing); `goal/change` is consumed as a canonical session event with `event.seq`. Outbox and Worker idempotency are keyed by `(session.id, event.seq)`; `agent/error`/`goal/changed` emitted signals are not primary rows. Redaction happens at `normalizer.preOutbox` under `RuleGraphMetadataBoundaryV1`.
4. Session end reasons and goal phases are different state machines. `goal/change` is the durable goal event; `goal/changed` fires after commit. Do not infer `complete`/`blocked`/`round-limit` from a session ending.
5. Watchdog artifacts named by the peer proposal are not present in this workspace/profile (no `.dsh-watchdog` directory and no installed watchdog/goal-watchdog packages found). The adapter is optional and feature-detected; its exact external artifact schema remains OQ-01.
6. Raw reasoning, prompts, tool arguments/results and command texts must not be the default graph payload. Phase 1 transmits metadata, counts, hashes, tool/command classes, outcomes and allowlisted identifiers; no chain-of-thought cloud archive. Any content-bearing mode is a separate consent/retention decision.
7. The repository's T-792/T-800 security hold and inactive Watchdog runner mean deployment is planned but not authorized now. New graph tokens are not yet in the owner Vault, so `vaultReady` is recorded false for this slice.
8. **Parity peer review (2026-12-29):** the append-only session log is already canonical for session events and goal state; board, memory/KG and watchdog are the subsystems that need explicit ownership boundaries and deterministic parity checks. Slice 0 is therefore a read-only System-of-Record and Parity Audit report before any collector work or repair. Observed drift: the local `pm_*` board chain (`P-22` / `G-191` / `T-833`) and the live MCP board chain (`G-244` / `T-820` / `asg_b47d01d1d33741c9893b0a10`) are separate stores; neither is declared canonical yet, and Slice 0 must record the mismatch with IDs/fields/severity rather than reconcile it.
9. **Owner decision OD-RG-002 (2026-12-29):** `GATE-RG-PARITY-0` is a hard precondition for the collector. Pass requires the report plus all eight explicit criteria in `spec/parity/slice0-gate.v1.json`: read-only report, complete entity ownership, complete authority classification with board-vs-goal boundary, consent boundary (seam `HostCanonicalEventSeam`, redaction point `normalizer.preOutbox`, owner-approved deviation from `FEEDBACK_ONLY`), rule-claim parity matrix with `ruleId` resolution, drift findings with exact IDs/fields/severity, fixed dedup keys (ledger `(session.id, event.seq)`; ops `(session.id, source, op, ruleId, turn, step, errorName, observedAtUtcMinute)`), and the declare→parity fixtures→behavioral tests→activate rule lifecycle. Drift need not be repaired for pass. Research/schema drafts and read-only parity scripts may proceed marked provisional; nothing that writes proceeds until pass. Ordering: audit → report → gate pass → collector contract finalized against report inputs → collector research/schema contracts → plan/manifest → board planning artifact → implementation. Scoring, supervision feedback and routing stay Phase 2 behind their own review.

**Owner decision OD-RG-001 (2026-12-29):** the owner approves the read-only collector consuming **`HostCanonicalEventSeam`** under **`RuleGraphMetadataBoundaryV1`** at redaction point **`normalizer.preOutbox`**, with durable outbox keyed by **`(session.id, event.seq)`**, shipping authenticated batches to the Worker/D1 graph API. This continuous metadata stream is explicitly more permissive than the shipped `FEEDBACK_ONLY` default; it is a recorded owner-approved deviation. No second `SessionTelemetryBackend` is registered and no `FULL` export is assumed.

## Capability summary

- Canonical Session events carry ordered `seq`, `time`, `type`, `data` and append-only truth; event types include turn/step boundaries, tool calls/results, assistant messages/attempts, goal changes and model/request metadata.
- Goal state uses one current goal per session, durable `goal/change` events, CAS revisions, `roundsStarted`/`maxGoalRounds` and phases `active|paused|blocked|complete`; activation is process-local.
- The shipped OTel backend and `ctx.otel` reporters are caller-authorized and caller-redacted; a graph consumer cannot inherit their redaction or consent by mounting `ctx.otel`.
- Cloudflare Workers + D1 is the chosen deployed graph store: relational node/edge rows plus indexes and recursive CTE queries, no Neo4j/R2/Queue in Phase 1. R2 raw archives are rejected for data minimisation; Queues/R2 may be reconsidered only if measured D1/backpressure limits require them.

## Schema derivation map

`GraphNode`, `GraphEdge`, `IngestBatch`, `ConformanceRun` and `IngestState` are justified by `ENT-NODE`, `ENT-EDGE`, `ENT-BATCH`, `ENT-CONFORMANCE`, `ENT-STATE`, and the constraints `CON-PRIVACY`, `CON-OUTBOX`, `CON-CONFORMANCE`, `CON-DEPLOY`. The D1 migration creates `installations`, `graph_nodes`, `graph_edges`, `ingest_runs`, `ingest_watermarks` and `conformance_runs`; the rollback drops them. The JSON schemas are authoritative for the API and bundle-to-Worker payload; the SQL migration is the engine-validated D1 shape.

## Explicitly still unknown / owner decisions

- OQ-01: exact external watchdog artifact layout (`.dsh-watchdog` reports and goal-watchdog resume logs); probe when/if that plugin is installed or supplied. The Phase 1 adapter contract is defined and tested from fixtures, but the optional external format is not claimed verified.
- OQ-02: Cloudflare Worker/D1 resource IDs and new credential refs are not provisioned; owner fills them from `settings/cloudflare.json` at the deployment gate.
- OQ-03: retention duration for metadata-only graph records still requires owner decision; default is local outbox retention 14 days and Cloud D1 metadata retention 30 days, configurable and not yet approved. Consent basis is owner-approved by OD-RG-001.
- OQ-04: whether any content-bearing (redacted text) graph mode is wanted later; Phase 1 explicitly excludes it.
- OQ-05: the canonical board is not named; the owner must resolve live MCP board vs local `pm_*` board and confirm the board-vs-goal status boundary in `spec/parity/ownership.v1.json`.
- OQ-06: the Slice 0 audit report `docs/audits/system-of-record-parity-audit-2026-12-29.md` is planned but not yet generated; it is the first implementation step after plan approval and must complete and pass `GATE-RG-PARITY-0` before any write, collector contract finalization or rule activation.

## Rejected options

1. Mounting a second `sessionTelemetry` backend — throws duplicate service; replacing the shipped backend would change harness behaviour.
2. Using the shipped OTel feedback backend as the continuous graph source — only feedback-authorized on-demand prefixes, no ops records, FEEDBACK_ONLY/DISABLED only.
3. Neo4j or a separate graph database — not required for Phase 1 volume; adds a non-Cloudflare dependency and another credential/data boundary.
4. Storing full reasoning/prompt/tool content in the graph by default — unacceptable privacy/retention and not needed to classify patterns or rule outcomes.
5. Feeding graph scores back into Watchdog/routing in this phase — excluded; requires a separate reviewed change with measurable calibration.

## Evidence index

- `CAP-EVENTS`, `CAP-GOAL`, `CAP-OTEL`, `CAP-TELEMETRY`, `CON-CONSENT`, `CON-PRIVACY`, `CON-OUTBOX`, `CON-CONFORMANCE`, `CON-DEPLOY`, `CON-INTEGRITY`
- `ENT-NODE`, `ENT-EDGE`, `ENT-BATCH`, `ENT-CONFORMANCE`, `ENT-STATE`
- `CON-PARITY`, `CON-RULE-GATE`, `CON-REPAIR`, `DEC-PARITY-ORDER`
- `CON-PARITY-GATE`, `DEC-COLLECTOR-PROVISIONAL`
