# RuleGraph Phase 1 — read-only telemetry graph bundle and Cloudflare service

**Plan id:** `rulegraph-phase1`
**Manifest:** [rulegraph-phase1.manifest.json](rulegraph-phase1.manifest.json)
**Status:** `in_review` — revision 3 (gate-criteria + external-dependency register amendment); owner review requested; no product code or deployment is authorized by this plan.
**Owner:** Jason
**Author:** `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`)
**Live board chain:** goal `G-244` / task `T-820` / assignment `asg_b47d01d1d33741c9893b0a10`
**Workspace mirror:** goal `G-191` / task `T-833` under `P-22`
**Date:** 2026-12-29 UTC

## 1. Problem & intent

Agents currently rely on prompt instructions, large `AGENTS.md` files and post-hoc checks to follow repository rules. The peer proposal is right that structured session logs are enough to build a queryable relationship graph of reasoning episodes, tool use, supervision and rule outcomes, and that the first implementation must be a read-only consumer. The graph is intended to become the improvement loop: source-level rules and logic patterns are referenced as catalog nodes, OTel/session telemetry and watchdog artifacts become graph observations, conformance queries expose where behaviour deviated, and later separately reviewed phases may improve rules and container grounding.

This plan implements **Phase 1 only**: a new installable DSH bundle (`@local/dsh-rulegraph`) that observes the canonical DSH host event feed, normalises metadata-only graph deltas, buffers them in a durable local outbox, and sends them to a new Cloudflare Worker/D1 RuleGraph service. The Worker stores an idempotent graph, exposes authenticated read-only session/conformance queries, and computes evidence-linked conformance observations against a static logic-pattern and code-rule catalog. It does not change the harness, Watchdog plugins, guard code, containers, prompts, routing, permissions or deployment state of existing services.

A second, parity-focused peer review adds a prerequisite: the session log is already canonical for session events and goal state, but board, memory/KG and watchdog state need declared ownership and parity checks. Slice 0 is therefore a **read-only System-of-Record and Parity Audit** that classifies authority, names drift with IDs/fields/severity, defines the rule activation gate and recommends repair order. **Owner decision OD-RG-002** accepts `GATE-RG-PARITY-0` as a hard precondition for the collector: pass only when all eight explicit criteria in [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) are evidenced; drift need not be repaired for pass; provisional research/schema drafts and read-only parity scripts may proceed, but nothing that writes proceeds until the gate passes.

## 2. Current boundary (facts)

- DSH 0.4.0-rc.1 exposes `ctx.otel` as an independent channel/reporter factory (`createEventReporter`, `createSessionLogReporter`) plus execution-environment snapshots. It is not a collector; mounting it creates no transport or identity.
- `ctx.sessionTelemetry` is a single backend service per context. The shipped OTel backend supports only `FEEDBACK_ONLY` (default) and `DISABLED`, captures on-demand only after explicit feedback, and withholds ops records lacking `sourceEvent`. Direct `emit()` is a no-op. A second backend cannot be mounted; replacing the shipped backend would change harness composition.
- **Named seam:** `HostCanonicalEventSeam` observes canonical session events as an append-only typed stream with ordered `seq`, `time`, `type` and `data` through read-only `session/event` listeners (plus lifecycle listeners only for in-memory priming/closing). `goal/change` is a canonical session event and is consumed there; `agent/error`/`goal/changed` emitted signals are not primary outbox rows because they lack `event.seq`.
- **Named consent/redaction boundary:** `RuleGraphMetadataBoundaryV1` (recorded in [spec/rulegraph/consent-boundary.v1.json](../spec/rulegraph/consent-boundary.v1.json)) with redaction point `normalizer.preOutbox`. Under owner decision **OD-RG-001** the owner explicitly approves continuous metadata-only shipping from `HostCanonicalEventSeam`; this is more permissive than the shipped telemetry default `FEEDBACK_ONLY` and is therefore a recorded owner-approved deviation. A second `SessionTelemetryBackend` is not registered and `FULL` export is not assumed or needed.
- The session telemetry package ships no redaction rules, and its handoff is best-effort. Its internal ledger dedupe includes `session.format_version`, but RuleGraph's outbox/Worker dedup contract fixes the ledger key to `(session.id, event.seq)` and uses a separate explicit ops-record key for records without a canonical `event.seq` (see §7).
- Goals persist through session-log `goal/change` events; `goal/changed` fires after commit. A session's end reason is not a goal phase; goal phases are `active|paused|blocked|complete` with `roundsStarted`/`maxGoalRounds`.
- The peer-named `.dsh-watchdog` / goal-watchdog plugins and artifacts are not present in the inspected desktop profile/workspace. Their external layout is OQ-01 and the watchdog adapter is feature-detected and optional.
- Cloudflare deployment is owner-routed through Watchdog and `settings/cloudflare.json`; the T-792/T-800 security hold is active, Watchdog runner/cloudflare adapters are inactive, and the new RuleGraph credentials are not provisioned. `vaultReady` is therefore false for this slice.

## 3. Scope and non-goals

### In scope (Phase 1)

- **Slice 0 (first):** read-only System-of-Record and Parity Audit producing `docs/audits/system-of-record-parity-audit-2026-12-29.md` under the proposed [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json) contract and [parity-report.schema.json](../spec/parity/parity-report.schema.json). It queries session log, goal projection, local and live board stores, memory/KG, watchdog registries and rule claims; it writes no source state. The observed local `pm_*` board versus live MCP board split is explicitly in scope for this audit; no repair happens before the report.
- **Gate `GATE-RG-PARITY-0` (hard precondition):** explicit pass criteria, provisional-work allowance, write freeze and recorded ordering live in [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) and §16.1. Research/schema drafts may be marked provisional and dependent on the report; read-only parity scripts may be written; no writes to board, memory, watchdog, session log or any graph store, and no collector implementation, proceed until the gate passes.
- New Host-only DSH bundle `services/rulegraph-bundle/` installed through the owner/plugin-manager route after review.
- Read-only canonical event collector, metadata-only normalizer, durable local outbox, strict watchdog artifact adapter and Worker batch client.
- New Cloudflare Worker `aios-rulegraph` and D1 database `aios-rulegraph` under `services/rulegraph-service/`, with OpenAPI contract `spec/rulegraph-api.json`, D1 SQL contract/rollback under `spec/schemas/rulegraph-phase1/`, and an owner-audited deploy tool.
- Static `spec/rulegraph/logic-patterns.v1.json` and `spec/rulegraph/code-rules.v1.json` catalog mapping FlowGate S0–S6/gates, GATE-REPO-01 and planned RepoRuleGuard ruleId/unlock metadata to graph reference nodes.
- Idempotent ingest, authenticated query, evidence-linked conformance observations, retention/rollback, tests and smoke script.

### Explicitly out of scope (do not build here)

- Modifying DSH harness packages, replacing the shipped sessionTelemetry backend, changing `ctx.otel`, changing Watchdog code or changing RepoRuleGuard/guard code.
- Raw prompts, chain-of-thought, tool arguments/results or full command text in D1; content-bearing graph mode is a later approved phase.
- Feeding graph observations back into routing, supervision, prompt/container grounding, permissions or rule decisions.
- Neo4j, R2 raw archives, Cloudflare Queues, public dashboards, a Client UI or new model-facing tools in Phase 1.
- Deploying or provisioning anything while the security hold is active.

### Ownership and parity contract (Slice 0)

Proposed contract: [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json), with report shape [spec/parity/parity-report.schema.json](../spec/parity/parity-report.schema.json). Status is `proposed_for_owner_review`. One canonical owner per entity; every other subsystem derives or replicates and names a deterministic, fail-closed parity check.

| Entity | Canonical owner | Derived replicas | Parity check |
|---|---|---|---|
| `session_event_stream` | DSH Session log (append-only canonical `session/event` stream) | RuleGraph Session/Turn/Step/ToolCall nodes, telemetry exporters, memory extractors | `(session.id, event.seq)` set equality with contiguous-seq/gap report and replay digest; missing/extra events are findings |
| `goal_phase_revision_rounds` | DSH Session log via canonical `goal/change` events | dsh-goal projection (`ctx.goals`), RuleGraph GoalRound nodes, watchdog resume inputs, board/report display | goal id/revision/phase/roundsStarted/maxGoalRounds equality; watchdog CAS revision matches latest canonical goal; armed flag is process-local and not persisted or authoritative |
| `task_gate_definition` | Approved plan and manifest (`GATE-*`, `REQ-*`, `B-*` ids and required fields) | board task detail/acceptance, RuleGraph LogicPattern/CodeRule nodes, reports | GATE/REQ/B id set equality and required field equality; absent or conflicting rule claim is a failing finding |
| `task_workflow_status` | Live project board for human workflow status; DSH goal service/session log for automated goal phase (separate fields) | dashboards, workspace mirror, RuleGraph observations | board transition state machine; no orphan task without a goal; goal phase parity against canonical `goal/change`; never require human workflow status to equal automated goal phase; local `pm_*` board versus live board MCP mismatch is a finding until owner names the canonical board |
| `memory_node_provenance` | DSH Session log event plus extraction provenance (`session.id` + `event.seq`) | memory and knowledge-graph stores, RuleGraph memory references | every authoritative memory node resolves to `session.id+seq` and replay digest; unprovenanced nodes are advisory and fail rule activation when claimed authoritative |
| `watchdog_resume_decision` | Latest goal revision in canonical session log; watchdog registry is runtime execution state | watchdog registry and wake list, RuleGraph WatchdogEvent nodes | resume allowed only when canonical goal phase is active/paused/blocked, not armed, rounds < max, and CAS revision matches; stale revision, complete or budget-exhausted goal is a finding |
| `rule_definition` | Repository policy/spec with one `ruleId`, scope, unlock and version (for RuleGraph: `spec/rulegraph/code-rules.v1.json` plus repo rule policy) | guard code reference, board gate/task detail, plan/manifest, memory schema where claimed | rule existence and outcome parity across policy/spec, guard code, board gate, plan/manifest and memory where claimed; guard denials carry `ruleId` + `unlock` and each `ruleId` resolves in board gate definitions and repo rule docs; any missing/conflicting subsystem fails rule activation |

**Known current drift used as audit input:** the local `pm_*` board chain (`P-22` / `G-191` / `T-833`) and the live MCP board chain (`G-244` / `T-820` / `asg_b47d01d1d33741c9893b0a10`) are separate stores; neither is declared canonical yet. Slice 0 records this with exact IDs, fields and severity. It is not repaired by this plan.

## 4. Requirements (testable)

- **REQ-001** — The bundle consumes `HostCanonicalEventSeam` read-only (`session/event` canonical events; lifecycle listeners only for priming/closing); it never mounts a second `sessionTelemetry` backend, writes to session logs, or alters harness/tool behavior.
- **REQ-002** — With `mode=cloud`, every outbound graph item passes `RuleGraphMetadataBoundaryV1` at redaction point `normalizer.preOutbox` before any outbox/disk/log/network write: allowlisted identifiers, counts, hashes, tool/command classes and outcomes; raw prompts/reasoning/tool content/command strings are absent and secret-like strings fail closed.
- **REQ-003** — Canonical events are persisted in a bounded durable local outbox keyed by `(session.id, event.seq)`; retries are at-least-once, idempotent at the Worker by that pair, and gaps/dropped events are recorded rather than hidden.
- **REQ-004** — The D1 migration and JSON Schemas define typed nodes/edges, ingest runs/watermarks, installations and conformance runs; `engine-proof.mjs` applies forward, queries a session path and rolls back on `node:sqlite`.
- **REQ-005** — The Worker validates auth and JSON Schema, caps batches at 500 events/1 MB, returns accepted/partial/rejected counts, dedupes by event key and batch digest, and persists graph/conformance rows transactionally.
- **REQ-006** — Static catalogs carry FlowGate S0–S6/G0–G6, GATE-REPO-01 and planned RepoRuleGuard ruleId/unlock/requirement mappings with provenance; missing/unknown evidence yields `insufficient_evidence` or `not_applicable`, never a fabricated result.
- **REQ-007** — Conformance queries operate per session over ordered tool/command classes, errors, watchdog events and goal phases, return evidence node/event keys, and never write back to supervision or routing.
- **REQ-008** — Deployment tooling is dry-run by default and `--apply` only through the owner-approved Watchdog route with `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` references, new Vault refs for ingest/query tokens, owner approval, TTL/revocation, migration ordering and rollback; no secret value is read or printed.
- **REQ-009** — Automated tests cover normalizer privacy, outbox durability/dedupe/gaps, Worker auth/schema/idempotency/D1 SQL/conformance, catalog integrity, rollout/rollback and bundle install/read-only behavior; completion requires observed outputs.
- **REQ-010** — The bundle is read-only and has no model tools or Client UI in Phase 1; its status is observable locally without exposing graph queries to prompts, and docs state enablement/disablement and limitations.
- **REQ-011** — Slice 0 runs first as a read-only System-of-Record and Parity Audit, writing only the report artifact `docs/audits/system-of-record-parity-audit-2026-12-29.md`; it inventories every state-holding subsystem, assigns canonical owners/derived replicas, classifies authority, lists drift findings, builds a rule-claim parity matrix, defines the rule activation gate and recommends repair order without mutating boards, memory, watchdog or session state; the report declares `authorityBoundary`, `consentBoundary` and `dedupKeyContract` per [spec/parity/parity-report.schema.json](../spec/parity/parity-report.schema.json).
- **REQ-012** — [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json) declares one canonical owner per entity, derived replicas and deterministic parity checks, including the board-vs-goal status boundary (live board for human workflow, canonical session log/goal service for automated goal phase, separate fields) and the local-board/live-board mismatch.
- **REQ-013** — Read-only parity checks fail closed with named fields/IDs for rule-existence parity, rule-outcome parity, task/gate definition parity, goal/watchdog readiness parity, memory provenance parity and local-vs-live board parity; checks never mutate source systems.
- **REQ-014** — Rule activation gate: a rule is declared once with ruleId/scope/unlock/revision, has parity fixtures across policy/guard/board-plan/manifest/memory where claimed, passes positive, negative and bypass behavioral tests plus the parity suite, and records its revision before it can be marked active; any missing/conflicting subsystem fails activation.
- **REQ-015** — Audit and parity checks precede any repair; later board/memory/watchdog repairs are separately reviewed changes behind the parity gate and are not performed by RuleGraph read-only collection or conformance.
- **REQ-016** — Gate `GATE-RG-PARITY-0` passes only when all eight explicit criteria in [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) are evidenced: (1) report exists and is read-only, (2) entity ownership table complete, (3) authority classification complete with the board-vs-goal boundary, (4) consent boundary declared (seam, redaction point, owner-approved continuous deviation from `FEEDBACK_ONLY`), (5) rule-claim parity matrix with `ruleId` resolution status, (6) drift findings with exact record IDs/fields/severity, (7) fixed dedup key contract (`(session.id, event.seq)` ledger; explicit ops-record key), (8) test-before-deploy rule lifecycle defined. Drift repair is not required for gate pass. Research/schema drafts may proceed only marked dependent on the report and provisional; read-only parity scripts may proceed; nothing that writes to board, memory, watchdog, session log or any graph store proceeds until gate pass. Ordering: parity audit → classification report → gate pass → collector contract finalized against report inputs → collector research/schema contracts → plan/manifest → board planning artifact → implementation. Scoring, supervision feedback and routing stay Phase 2 behind their own review.

## 5. Research and provenance

Index: [research/rulegraph-phase1/research.md](../research/rulegraph-phase1/research.md)
Provenance: [research/rulegraph-phase1/provenance.json](../research/rulegraph-phase1/provenance.json)
Open questions: [research/rulegraph-phase1/open-questions.json](../research/rulegraph-phase1/open-questions.json)
Bundle: [01-landscape.md](../research/rulegraph-phase1/01-landscape.md), [02-oss.md](../research/rulegraph-phase1/02-oss.md), [03-specs/schemas/README.md](../research/rulegraph-phase1/03-specs/schemas/README.md), [04-capabilities.md](../research/rulegraph-phase1/04-capabilities.md), [05-qualification.md](../research/rulegraph-phase1/05-qualification.md), [pinned/dsh-telemetry-contract.md](../research/rulegraph-phase1/pinned/dsh-telemetry-contract.md), [pinned/cloudflare-deploy-route.md](../research/rulegraph-phase1/pinned/cloudflare-deploy-route.md).
External-dependency register: [external-dependencies.json](../research/rulegraph-phase1/external-dependencies.json) — canonical owner of the external-contract facts that `apiDocs[]`, capability rows and citations derive from. Every external API/doc/schema/validator the plan relies on has one register row (`sourceRef`, `versionPin`, `retrievedAt`, `capabilityIds`, `status`); `scripts/plan-gate.mjs` fails closed on an unresolved prose reference, a register/apiDocs mismatch or a capability row without a register reference.

The peer proposal is accepted in direction (read-only graph first; separate later feedback phase) and corrected in source, content and deployment details as recorded in `01-landscape.md`. FlowGate is a pinned design reference only (MIT, commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`); no FlowGate or watchdog code is copied. Research documentation/schema gates remain honestly `MISSING` until the owner/reviewer records them.

Owner decision [OD-RG-002](../research/rulegraph-phase1/owner-decision-od-rg-002.md) accepts `GATE-RG-PARITY-0` as a hard precondition for the collector and records the eight criteria, provisional-work allowance, write freeze and ordering; its machine-readable contract is [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json).

## 6. Schema-first data contracts

Authoritative schemas:

- [graph-node.schema.json](../spec/schemas/rulegraph-phase1/graph-node.schema.json) — `GraphNode` with metadata-only `attrs` allowlist.
- [graph-edge.schema.json](../spec/schemas/rulegraph-phase1/graph-edge.schema.json) — `GraphEdge` relation set and provenance.
- [ingest-run.schema.json](../spec/schemas/rulegraph-phase1/ingest-run.schema.json) — `IngestRun` idempotent batch receipt.
- [conformance-run.schema.json](../spec/schemas/rulegraph-phase1/conformance-run.schema.json) — `ConformanceRun` decision/evidence record.
- [ingest-state.schema.json](../spec/schemas/rulegraph-phase1/ingest-state.schema.json) — `IngestState` installation/watermark shape.

SQL contract: [0001_rulegraph.sql](../spec/schemas/rulegraph-phase1/migrations/0001_rulegraph.sql) creates `installations`, `graph_nodes`, `graph_edges`, `ingest_runs`, `ingest_watermarks`, `conformance_runs`; [0001_rulegraph.rollback.sql](../spec/schemas/rulegraph-phase1/migrations/0001_rulegraph.rollback.sql) drops them in dependency order. Engine proof: `node research/rulegraph-phase1/engine-proof.mjs` on Node v24.6.0 `node:sqlite` reported `forward:true`, `reachableFromSession:2`, one each of graph/ingest/conformance rows, `tablesAfterRollback:0`, exit 0.

Each entity is justified by `ENT-NODE`, `ENT-EDGE`, `ENT-BATCH`, `ENT-CONFORMANCE`, `ENT-STATE`; privacy/outbox/conformance constraints are `CON-PRIVACY`, `CON-OUTBOX`, `CON-CONFORMANCE`, `CON-INTEGRITY`. The API contract [spec/rulegraph-api.json](../spec/rulegraph-api.json) defines `IngestBatch`, `IngestResult`, `ConformanceRequest`, `ConformanceResult` and 5 paths (`GET /v1/health`, `POST /v1/ingest/batches`, `GET /v1/graph/sessions/{sessionId}`, `POST /v1/graph/sessions/{sessionId}/conformance`, `GET /v1/rules/patterns`).

Parity contracts: [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json) (proposed canonical-owner table), [spec/parity/parity-report.schema.json](../spec/parity/parity-report.schema.json) (required report shape including `authorityBoundary`, `consentBoundary`, `dedupKeyContract`, findings with `recordIds`, rule claims with `ruleIdResolution`, and the activation-gate lifecycle) and [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) (`GATE-RG-PARITY-0`: eight pass criteria, `driftRepairRequiredForPass:false`, provisional-work allowance, write freeze and ordering). The audit report is a read-only baseline; findings name entity, record IDs, fields, subsystems and severity.

**Provisional status:** the collector schemas, API and config in §6/§7 are drafts dependent on the Slice 0 report and are **not final** until `GATE-RG-PARITY-0` passes; they must not be treated as implementation authorization.

## 7. Machine-readable interfaces

### Bundle config contract (profile-scoped, owner-provided)

`mode`: `disabled` (default) | `cloud` | `local-preview`. `endpoint` (https URL), `installationId` (opaque UUID), `installationLabel`, `credentialRef` (`RULEGRAPH_INGEST_TOKEN`), `redactionPolicyVersion` (const 1), `outboxPath` (DSH profile plugin storage directory, resolved at run time), `batchSize` (1–500, default 100), `flushIntervalSeconds` (5–300, default 30), `outboxMaxEvents` (default 5000), `outboxMaxBytes` (default 20 MB), `watchdogArtifactPaths` (0–8 allowlisted paths, default empty), `watchdogPollSeconds` (default 30), `localRetentionDays` (default 14). Binding `mode=cloud` requires resolved credential metadata `configured=true`; missing credential/config fails closed without blocking the agent loop.

### Graph API

- `POST /v1/ingest/batches` — `Authorization: Bearer <RULEGRAPH_INGEST_TOKEN>`; strict `IngestBatch`; max 500 events / 1 MB body; returns 202 `IngestResult` with accepted/duplicates/rejected counts; 400 schema/size, 401 auth, 409 same batch id with different payload digest.
- `GET /v1/health` — query bearer; `{ok, schema_version}` only.
- `GET /v1/graph/sessions/{sessionId}?limit=100` — query bearer; bounded nodes/edges/summary, 401/404/400.
- `POST /v1/graph/sessions/{sessionId}/conformance` — query bearer `{pattern_id}`; computes and stores a `ConformanceRun`, returns decision/evidence.
- `GET /v1/rules/patterns` — query bearer; static pattern/code-rule catalog read-back.
- No endpoint mutates rules, permissions, prompts, Watchdog state or routing; no delete endpoint in Phase 1 (retention cleanup is an owner-run internal task with audit).

### Graph identity and idempotency

Node IDs are deterministic strings scoped by installation: `session:<sid>`, `turn:<sid>:<n>`, `step:<sid>:<n>:<m>`, `tool:<sid>:<n>:<m>:<callId>`, `reasoning:<sid>:<n>:<m>:<kind>:<hash>`, `goal:<sid>:<goalId>:<revision>`, `rule:<ruleId>:<version>`, `pattern:<patternId>:<version>`, `watchdog:<source>:<eventHash>`, `conformance:<runId>`.

The dedup keys are fixed in [spec/rulegraph/consent-boundary.v1.json](../spec/rulegraph/consent-boundary.v1.json) (`dedupKeys`):

- **Ledger key (canonical session events; outbox and Worker idempotency):** `(session.id, event.seq)`. `format_version` is a payload attribute for audit, never part of the key. Event key string: `ledger:<session.id>:<event.seq>`.
- **Ops-record key (operational/watchdog records without a canonical `event.seq`):** `(session.id, source, op, ruleId, turn, step, errorName, observedAtUtcMinute)`, where `observedAtUtcMinute` is the UTC minute bucket `YYYY-MM-DDTHH:mmZ`, missing optional components are encoded `-`, and `source` is an allowlisted source id (`ops` or a watchdog source name). Event key string: `ops:<session.id>:<source>:<op>:<ruleId>:<turn>:<step>:<errorName>:<observedAtUtcMinute>`.

Only canonical events with `event.seq` enter the primary outbox. Batch IDs are client-generated UUIDs; payload digest mismatch for a reused batch id is rejected.

## 8. System logic and how it works

### 8.1 Component / context

```mermaid
%% D-1
flowchart LR
  DSH[DSH Host canonical events] --> B[RuleGraph bundle collector]
  B --> N[Metadata normalizer]
  N --> O[(Local durable outbox)]
  O --> W[Worker POST /v1/ingest/batches]
  W --> D[(D1 graph tables)]
  D --> Q[Query + conformance handlers]
  R[Static logic patterns and code rules] --> Q
  Q --> API[Authenticated RuleGraph API]
```

### 8.2 Data and control flow

```mermaid
%% D-2
flowchart TD
  E[HostCanonicalEventSeam: session/event with event.seq] --> A{Mode enabled?}
  A -- disabled --> DROP[No outbox or network write]
  A -- local-preview --> L[Local counters only]
  A -- cloud --> X[Allowlist normalizer]
  X -- disallowed content --> REJECT[Record rejection count, drop payload]
  X -- valid metadata after normalizer.preOutbox --> B[Batch builder]
  B --> O[(Outbox SQLite, bounded)]
  O --> P[POST with ingest bearer]
  P --> V[Schema + auth + digest check]
  V --> I[Idempotent D1 apply]
  I --> G[Graph nodes, edges, watermarks, ingest_runs]
```

### 8.3 Collector sequence — W1

```mermaid
%% D-3
sequenceDiagram
  participant H as DSH Host event bus
  participant C as Collector
  participant N as Normalizer
  participant O as Outbox
  participant W as Worker
  H->>C: session/event (canonical, with event.seq)
  C->>N: metadata extraction at normalizer.preOutbox
  N-->>C: node/edge/watermark deltas
  C->>O: append keyed by (session.id, event.seq)
  O->>W: batch (ingest bearer)
  W-->>O: accepted / duplicate / rejected counts
  O->>O: mark acknowledged or retain for retry
```

### 8.4 State transitions — W2/W3

```mermaid
%% D-4
flowchart LR
  S([Outbox event pending]) --> B{batch sent?}
  B -- no --> R[Retry with backoff, bounded queue]
  B -- yes --> A{Worker response}
  A -- 202 accepted/duplicate --> M[Mark delivered, advance watermark]
  A -- 409 digest conflict --> F[Quarantine batch and record gap]
  A -- 400/401/5xx --> R
  R --> Q{Outbox capacity exhausted?}
  Q -- no --> S
  Q -- yes --> G[Record dropped range and stop accepting]
```

### 8.5 Worker sequence — W2/W3

```mermaid
%% D-5
sequenceDiagram
  participant O as Outbox client
  participant API as Worker
  participant D1 as D1
  participant C as Conformance engine
  O->>API: POST /v1/ingest/batches
  API->>API: auth, schema, size, digest
  API->>D1: idempotent batch insert + graph rows
  D1-->>API: accepted/duplicate counts
  API-->>O: 202 IngestResult
  Note over API,C: Later owner/CLI query
  API->>C: pattern + ordered session graph
  C->>D1: read nodes/edges/evidence
  C->>D1: insert conformance_runs
  API-->>API: return decision/evidence; no feedback to DSH
```

For W1, invariants are `REQ-001`/`B-01` (read-only listeners, no second backend), `REQ-002`/`B-02` (metadata-only), `REQ-003`/`B-03` (durable idempotent outbox). Failure modes are disallowed content (`B-02`), missing credential/config (`B-07`), and outbox overflow/gap (`B-03`). For W2, invariants are `REQ-005`/`B-05` (authorised idempotent Worker apply) and `REQ-008`/`B-07` (owner-routed deployment); failure modes are 400 schema/size, 401 auth, 409 digest conflict and D1 transient error (`B-05`). For W3, invariants are `REQ-006`/`B-06` and `REQ-007`/`B-06` (catalog provenance, evidence-linked non-invented decisions); failure modes are missing pattern/evidence (`insufficient_evidence`/`not_applicable`), invalid pattern id and D1 read error (`B-06`).

### 8.6 Parity audit sequence — W0

```mermaid
%% D-6
sequenceDiagram
  participant Owner as Owner/reviewer
  participant Audit as Read-only parity audit
  participant Log as DSH session log + goal projection
  participant Board as Local pm_* board + live MCP board
  participant Mem as Memory / knowledge graph
  participant WD as Watchdog registries
  participant Spec as Plan/manifest + rule specs
  participant Gate as GATE-RG-PARITY-0
  Owner->>Audit: npm run parity:audit (read-only)
  Audit->>Log: session/event seq + goal/change projection
  Audit->>Board: goals, tasks, gates, workflow status
  Audit->>Mem: node provenance session.id + event.seq
  Audit->>WD: resume registry/wake list vs goal revision
  Audit->>Spec: GATE/REQ/B ids and rule definitions
  Log-->>Audit: canonical rows
  Audit->>Audit: compare + name mismatched fields, IDs, severity
  Audit-->>Owner: report artifact docs/audits/system-of-record-parity-audit-2026-12-29.md + contract inputs
  Owner->>Gate: npm run parity:gate (read-only)
  Gate->>Spec: evaluate all 8 criteria + write freeze
  Gate-->>Owner: pass only when report is complete and contract inputs are declared
  Note over Audit,Spec: Drift need not be repaired for pass; provisional research/schema drafts allowed; no writes until pass
```

W0 invariants: `REQ-011`/`B-09` (read-only audit and schema-valid report with all declared inputs), `REQ-012`/`B-10` (declared ownership), `REQ-013`/`B-10` (fail-closed named parity checks), `REQ-015`/`B-12` (no repair before the report) and `REQ-016`/`B-13` (eight explicit gate criteria, provisional research/schema drafts, write freeze and recorded ordering). Failure modes: a source-system mutation attempt, any missing gate criterion, any write before gate pass, a collector contract treated as final before the report, an unprovenanced memory node treated as authoritative, a local/live board mismatch silently reconciled, or a rule claim missing from a claimed subsystem (`B-10`, `B-12`, `B-13`).

## 9. Application path structure and file/module map

Structure contract: [docs/APPLICATION_STRUCTURE.md](../docs/APPLICATION_STRUCTURE.md). Approved root is `.` only; every artifact is repository-relative. Parameter source is [settings/cloudflare.json](../settings/cloudflare.json); Cloudflare parameters for this slice will be added under `rulegraph` keys and referenced by name (no literal account/subdomain IDs in plan, manifest or code). New code lives in the approved `services/` layout: `services/rulegraph-bundle/` (DSH Host bundle) and `services/rulegraph-service/` (Cloudflare Worker, migrations reference, deploy tooling, tests, README/VALIDATION/release record). Specification data lives in `spec/rulegraph/` and `spec/schemas/rulegraph-phase1/`; shared contract tests live in `test/rulegraph-contract.test.mjs`; smoke tooling in `scripts/rulegraph-smoke.mjs`.

| Path | Action | Responsibility | Requirements |
|---|---|---|---|
| `services/rulegraph-bundle/package.json` | create | Installable DSH bundle manifest for `@local/dsh-rulegraph`, no runtime dependency beyond DSH peers/Node built-ins | `REQ-001`, `REQ-010` |
| `services/rulegraph-bundle/cordis.patch.yml` | create | Bundle composition row for the Host-only plugin; no Client UI row in Phase 1 | `REQ-001`, `REQ-010` |
| `services/rulegraph-bundle/index.js` | create | Host plugin composition and status registration; read-only listeners only | `REQ-001` |
| `services/rulegraph-bundle/lib/config.js` | create | Config validation, default disabled mode, credential/setting checks | `REQ-002`, `REQ-008` |
| `services/rulegraph-bundle/lib/normalizer.js` | create | Allowlisted metadata mapping for sessions/turns/steps/tools/reasoning/errors/goals; command classification; hash/length only | `REQ-002` |
| `services/rulegraph-bundle/lib/outbox.js` | create | Bounded durable SQLite outbox, deterministic keys, retries/backoff, gap/dropped records | `REQ-003` |
| `services/rulegraph-bundle/lib/collector.js` | create | Canonical event listeners, batching, shutdown/drain; no blocking work on agent loop | `REQ-001`, `REQ-003` |
| `services/rulegraph-bundle/lib/watchdog-adapter.js` | create | Optional allowlisted artifact reader for OQ-01; no-op/unavailable when paths absent or format unverified | `REQ-006` |
| `services/rulegraph-bundle/lib/worker-client.js` | create | HTTPS ingest client with bearer credential from Host credential seam, retry/backoff, no logging of payloads | `REQ-003`, `REQ-008` |
| `services/rulegraph-bundle/test/collector.test.mjs` | create | Listener/read-only/no-backend/replacement behavior and shutdown tests | `REQ-001`, `REQ-010` |
| `services/rulegraph-bundle/test/normalizer.test.mjs` | create | Metadata allowlist, content exclusion, secret-like rejection, command class tests | `REQ-002` |
| `services/rulegraph-bundle/test/outbox.test.mjs` | create | Persistence, idempotency, retry, capacity/gap tests | `REQ-003` |
| `services/rulegraph-service/wrangler.jsonc` | create | Worker name/entry/compat date, D1 binding, observability, vars; no secrets | `REQ-005`, `REQ-008` |
| `services/rulegraph-service/src/index.js` | create | Worker fetch router, request size limits, JSON responses, no body logging | `REQ-005` |
| `services/rulegraph-service/src/auth.js` | create | Constant-time bearer checks against owner-provisioned secrets, query/ingest role separation | `REQ-005`, `REQ-008` |
| `services/rulegraph-service/src/validate.js` | create | Strict batch/node/edge/conformance validation matching JSON Schemas and caps | `REQ-005`, `REQ-006` |
| `services/rulegraph-service/src/store.js` | create | D1 prepared statements, idempotent batch transaction, watermarks/gaps, retention cleanup helper | `REQ-004`, `REQ-005` |
| `services/rulegraph-service/src/handlers.js` | create | Ingest, health, session graph, rules catalog handlers | `REQ-005`, `REQ-007` |
| `services/rulegraph-service/src/conformance.js` | create | Deterministic pattern matching over tool/command classes, errors, goals; evidence-linked decisions | `REQ-006`, `REQ-007` |
| `services/rulegraph-service/src/catalog.js` | create | Load embedded static pattern/rule catalog and validate versions | `REQ-006` |
| `services/rulegraph-service/test/handlers.test.mjs` | create | Auth, validation, batch caps, idempotency, D1 adapter and pagination tests | `REQ-005`, `REQ-009` |
| `services/rulegraph-service/test/conformance.test.mjs` | create | Pattern/evidence/insufficient/not-applicable tests, no feedback side effects | `REQ-006`, `REQ-007` |
| `services/rulegraph-service/test/auth.test.mjs` | create | Missing/wrong/role-mismatched bearer tests | `REQ-005`, `REQ-008` |
| `services/rulegraph-service/deploy/deploy.mjs` | create | Dry-run default deployment/preflight/prepare/apply tool; D1 migration order, Worker version, rollback plan; no direct secret file reads | `REQ-008`, `REQ-009` |
| `services/rulegraph-service/deploy/deploy.test.mjs` | create | Dry-run, missing credential, non-owner apply, migration ordering, rollback tests | `REQ-008`, `REQ-009` |
| `services/rulegraph-service/README.md` | create | Operator/developer guide: architecture, endpoints, install/enable, deployment, limits | `REQ-009`, `REQ-010` |
| `services/rulegraph-service/VALIDATION.md` | create | Recorded test/deployment/smoke evidence template and limits | `REQ-009` |
| `services/rulegraph-service/release-record.json` | create | Planned release/deployment evidence record (written only after authorized deployment) | `REQ-008`, `REQ-009` |
| `spec/rulegraph/logic-patterns.v1.json` | create | Static FlowGate S0–S6/G0–G6, GATE-REPO-01 and general work-observation pattern catalog | `REQ-006` |
| `spec/rulegraph/code-rules.v1.json` | create | Planned RepoRuleGuard ruleId/unlock/REQ/B/GATE mapping; entries reference implementation status without claiming it exists | `REQ-006` |
| `spec/rulegraph/consent-boundary.v1.json` | modify | Named `RuleGraphMetadataBoundaryV1` contract and owner decision OD-RG-001 | `REQ-002` |
| `spec/parity/ownership.v1.json` | modify | One-canonical-owner entity ownership table with derived replicas and parity checks | `REQ-011`, `REQ-012` |
| `spec/parity/parity-report.schema.json` | modify | JSON Schema for the read-only System-of-Record and Parity Audit report | `REQ-011` |
| `spec/parity/slice0-gate.v1.json` | modify | Machine-readable `GATE-RG-PARITY-0` criteria: eight pass conditions, provisional-work allowance, write freeze and ordering | `REQ-016` |
| `spec/parity/rule-activation-fixtures.v1.json` | create | Declared rule fixtures: `ruleId`, scope, unlock, revision, claimed subsystems and positive/negative/bypass cases | `REQ-014` |
| `scripts/rulegraph-smoke.mjs` | create | Owner-run deploy/health/ingest/query smoke and rollback check; dry-run default, no secret printing | `REQ-008`, `REQ-009` |
| `scripts/parity-audit.mjs` | create | Read-only cross-subsystem audit that generates the report artifact; no source-system writes | `REQ-011` |
| `scripts/parity-checks.mjs` | create | Fail-closed read-only parity checks for ownership, rule existence/outcome, workflow/status boundary, memory provenance, watchdog readiness and local-vs-live board | `REQ-012`, `REQ-013` |
| `scripts/parity-gate.mjs` | create | Read-only gate evaluator for `GATE-RG-PARITY-0`: checks report completeness, all eight criteria and declared contract inputs; exits non-zero on any missing criterion | `REQ-016` |
| `scripts/rule-activation-gate.mjs` | create | Fail-closed rule activation gate: declaration, parity fixtures, positive/negative/bypass tests, parity suite and recorded revision before a rule is active | `REQ-014` |
| `scripts/parity-audit.test.mjs` | create | Read-only audit/parity fixtures, named drift, schema-valid report and no-write tests | `REQ-011`, `REQ-013` |
| `test/parity-report.test.mjs` | create | Ownership/report schema contract and rule-activation fixture tests | `REQ-013`, `REQ-014` |
| `docs/audits/system-of-record-parity-audit-2026-12-29.md` | create | Slice 0 read-only audit report with all seven sections and drift findings | `REQ-011`, `REQ-015` |
| `test/rulegraph-contract.test.mjs` | create | Contract tests linking JSON Schemas, OpenAPI, SQL tables and catalog provenance | `REQ-004`, `REQ-006`, `REQ-009` |
| `docs/RULEGRAPH.md` | create | Owner/developer guide, enable/disable, privacy, retention, phases and non-goals | `REQ-009`, `REQ-010` |
| `services/rulegraph-bundle/README.md` | create | Bundle install/config/read-only surface and failure behavior | `REQ-001`, `REQ-010` |
| `settings/cloudflare.json` | modify | Add `rulegraph` parameter keys and four credential reference names; no secret values | `REQ-008` |
| `package.json` | modify | Add `rulegraph:test`, `rulegraph:check`, `rulegraph:smoke` and `parity:audit`, `parity:gate`, `parity:check`, `parity:test` scripts; include checks in `npm run check` after implementation | `REQ-009`, `REQ-011`, `REQ-013`, `REQ-014`, `REQ-016` |
| `docs/APPLICATION_STRUCTURE.md` | modify | Record new service/spec/parity paths, ownership boundary, explicit gate and dedup keys, data-minimisation boundary and RuleGraph deployment route | `REQ-008`, `REQ-012`, `REQ-016` |
| `README.md` | modify | Add RuleGraph plan/implementation pointer | `REQ-010` |

Module map: the bundle modules (`collector.js`, `normalizer.js`, `outbox.js`, `worker-client.js`, `watchdog-adapter.js`, `config.js`) depend only on Node built-ins and injected DSH context; they do not import Worker code. Worker modules (`index.js`, `auth.js`, `validate.js`, `store.js`, `handlers.js`, `conformance.js`, `catalog.js`) depend on the D1 binding and static catalog; `catalog.js` reads embedded data generated from `spec/rulegraph/logic-patterns.v1.json` and `code-rules.v1.json` at build time (no network). Deploy tooling `services/rulegraph-service/deploy/deploy.mjs` reads `settings/cloudflare.json` and invokes only the approved owner/Watchdog route; it is not a bundle dependency. Contract tests in `test/rulegraph-contract.test.mjs` bind the schemas, API and catalog to the planned modules. Slice 0 parity modules (`scripts/parity-audit.mjs`, `scripts/parity-checks.mjs`, `scripts/parity-gate.mjs`, `scripts/rule-activation-gate.mjs`) read `spec/parity/ownership.v1.json`, `spec/parity/parity-report.schema.json`, `spec/parity/slice0-gate.v1.json`, `spec/rulegraph/consent-boundary.v1.json` and `spec/parity/rule-activation-fixtures.v1.json`; they are read-only and never write to session, board, memory or watchdog stores.

## 10. Secrets, vault and credential handling

No secret value is committed, prompted, printed or stored in graph data. `RuleGraphMetadataBoundaryV1` applies at `normalizer.preOutbox`: raw canonical payload is held only in process memory for synchronous normalisation and never enters the outbox, logs or Worker; outbox rows are keyed by `(session.id, event.seq)`. Existing deployment credentials remain `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` by reference. New runtime secrets are `RULEGRAPH_INGEST_TOKEN` (bundle→Worker ingest) and `RULEGRAPH_QUERY_TOKEN` (owner/CLI→Worker query), created and entered by the owner in the DSH Host credential seam / Vault and set as Worker secret bindings by the owner-approved Watchdog runner. The bundle resolves only credential metadata/availability and asks the Host credential seam at send time; it never reads a credential file. Worker responses never echo secrets; logs record only request id, route, status, counts and durations. If a required ref is unset, cloud mode fails closed with a local diagnostic and no network call.

## 11. Deployment access, tooling and release

**No deployment is authorized while T-792/T-800 hold remains active.** Deployment order after owner approval and hold release:

1. Owner confirms the plan, resource names and retention/consent decisions; verify `vault_status` operational and required credential refs configured (including the two new refs).
2. Owner/Watchdog provisions the new D1 database and adds its ID plus Worker name/URL/parameters under `settings/cloudflare.json.rulegraph`; the deploy tool reads only these keys. Parameters are resolved at run time, never hardcoded.
3. Apply `spec/schemas/rulegraph-phase1/migrations/0001_rulegraph.sql` through the D1 migration gate (order 0001; rollback `0001_rulegraph.rollback.sql`). The migration is additive and creates only new tables; no existing database is touched.
4. Deploy `services/rulegraph-service` (`aios-rulegraph`) with D1 binding `DB`, `RULEGRAPH_SCHEMA_VERSION="1"`, `observability.enabled=true`, `traces.enabled=true`, and Worker secrets `RULEGRAPH_INGEST_TOKEN`/`RULEGRAPH_QUERY_TOKEN` set by the owner route. No secrets in `wrangler.jsonc`.
5. Install `@local/dsh-rulegraph` from the reviewed package through the owner-approved plugin-manager route; configure `mode=disabled` first, run bundle/unit smoke, then owner switches to `cloud` with endpoint/credential refs. No agent edits the profile.
6. Run `scripts/rulegraph-smoke.mjs` (dry-run by default; with owner-provided endpoint and credential metadata): health, one synthetic metadata batch, duplicate replay, query session, conformance `insufficient_evidence`, D1 no-content check. Record exact outputs in `services/rulegraph-service/VALIDATION.md`/`release-record.json`.
7. Rollback: switch bundle `mode=disabled`; route Worker to previous deployed version; if schema rollback required, run `0001_rulegraph.rollback.sql` only after confirming no rows are needed; delete newly created Worker/D1 only with owner approval and a value-free disposal record. No rollback touches existing account-service/resources.

Deployment access manifest: route = owner-approved Watchdog Cloudflare deployment with dry-run-first in-repo tooling; scopes = Workers Scripts Read/Write, D1 Edit, Workers Observability Read; credentialRef = `CLOUDFLARE_API_TOKEN`; TTL 45 minutes; owner approval required; short-lived token revoked in finally with token id only; `vaultReady=false` until owner provisions new refs. `settings/cloudflare.json` is the only parameter source. Current hold/readiness is recorded in `docs/rulegraph-phase1-pinned`? The pinned deploy route is [research/rulegraph-phase1/pinned/cloudflare-deploy-route.md](../research/rulegraph-phase1/pinned/cloudflare-deploy-route.md).

## 12. API docs and capabilities

- Pinned external Harness contract: [research/rulegraph-phase1/pinned/dsh-telemetry-contract.md](../research/rulegraph-phase1/pinned/dsh-telemetry-contract.md) — version 0.4.0-rc.1; capabilities `CAP-EVENTS`, `CAP-GOAL`, `CAP-OTEL`, `CAP-TELEMETRY`, `CON-CONSENT`, `CON-OUTBOX`.
- Machine-readable API contract: [spec/rulegraph-api.json](../spec/rulegraph-api.json) — OpenAPI 3.1.0, 5 paths, ingest/query bearer schemes.
- Schema contracts: [spec/schemas/rulegraph-phase1/graph-node.schema.json](../spec/schemas/rulegraph-phase1/graph-node.schema.json), `graph-edge.schema.json`, `ingest-run.schema.json`, `conformance-run.schema.json`, `ingest-state.schema.json`.
- Consent/redaction contract: [spec/rulegraph/consent-boundary.v1.json](../spec/rulegraph/consent-boundary.v1.json) — `RuleGraphMetadataBoundaryV1`, seam `HostCanonicalEventSeam`, redaction point `normalizer.preOutbox`, owner decision `OD-RG-001`.
- External-dependency register: [research/rulegraph-phase1/external-dependencies.json](../research/rulegraph-phase1/external-dependencies.json) — canonical owner for `DSH 0.4.0-rc.1 session, telemetry, OTel and goal contracts`, `Cloudflare deployment route (pinned contract)`, `Cloudflare Workers documentation`, `Cloudflare D1 documentation`, `Cloudflare API — D1`, `FlowGate stage/gate design reference` and `Watchdog artifact format (not present in inspected workspace/profile)`. `apiDocs[]`, capability rows and citations derive from it; the plan gate enforces the mapping.
- Ownership contract: [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json) — seven entities with canonical owner, derived replicas and parity check.
- Parity report contract: [spec/parity/parity-report.schema.json](../spec/parity/parity-report.schema.json) — schema for the read-only System-of-Record and Parity Audit report, including `authorityBoundary`, `consentBoundary`, `dedupKeyContract`, `recordIds`, `ruleIdResolution` and the rule lifecycle.
- Slice 0 gate contract: [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) — `GATE-RG-PARITY-0` with the eight pass criteria, `driftRepairRequiredForPass:false`, provisional-work allowance, write freeze and recorded ordering.
- Cloudflare deployment route: [research/rulegraph-phase1/pinned/cloudflare-deploy-route.md](../research/rulegraph-phase1/pinned/cloudflare-deploy-route.md).

Capabilities relied on: canonical event observation, goal event semantics, `ctx.otel`/`ctx.sessionTelemetry` separation, best-effort dedupe semantics and owner-routed deployment. The graph has no new public model tool; `GET/POST` routes above are the entire Phase 1 external interface.

## 13. Behaviour specifications and acceptance tests

| Id | Requirements | Behaviour | Error/boundary | Test | Command |
|---|---|---|---|---|---|
| `B-01` | `REQ-001` | Bundle registers read-only listeners only; no sessionTelemetry service registration, no session log writes, no tool/UI surface | Duplicate backend mount is absent by construction; disabled mode performs no writes | `services/rulegraph-bundle/test/collector.test.mjs`, `test/rulegraph-contract.test.mjs` | `npm run rulegraph:test` |
| `B-02` | `REQ-002` | Normalizer emits only allowlisted metadata/counts/hashes/classes; content and secret-like strings are rejected or stripped | Missing field/oversize/secret-like value fails closed; no raw payload is logged | `services/rulegraph-bundle/test/normalizer.test.mjs` | `npm run rulegraph:test` |
| `B-03` | `REQ-003` | Outbox persists pending events, retries with backoff, dedupes keys and records gap/dropped ranges | Capacity/crash/409 conflict never silently claims delivery | `services/rulegraph-bundle/test/outbox.test.mjs` | `npm run rulegraph:test` |
| `B-04` | `REQ-004` | Migration creates tables; engine proof inserts a session graph, traverses it by CTE and rolls back | SQL constraint/FK failure exits non-zero | `research/rulegraph-phase1/engine-proof.mjs`, `test/rulegraph-contract.test.mjs` | `npm run rulegraph:check` |
| `B-05` | `REQ-005` | Worker rejects wrong bearer/schema/oversize batches, accepts valid batches, dedupes replay and persists counts | 400/401/409/5xx paths; no partial writes on invalid batch | `services/rulegraph-service/test/handlers.test.mjs`, `auth.test.mjs` | `npm run rulegraph:test` |
| `B-06` | `REQ-006`, `REQ-007` | Catalog loads S0–S6/GATE-REPO-01/RepoRuleGuard refs; conformance returns match/deviation/insufficient_evidence/not_applicable with node/event evidence | Missing pattern/evidence never invents pass; no supervision/routing write exists | `services/rulegraph-service/test/conformance.test.mjs`, `test/rulegraph-contract.test.mjs` | `npm run rulegraph:test` |
| `B-07` | `REQ-008`, `REQ-009` | Deploy tool defaults dry-run, refuses apply without owner approval/credentials, orders migration before deploy and exposes rollback | Missing ref/hold/approval exits non-zero without mutation | `services/rulegraph-service/deploy/deploy.test.mjs` | `npm run rulegraph:test` |
| `B-08` | `REQ-010` | Bundle package installs as Host-only bundle with disabled default and documented status; no Client UI/model tool in its exports | Invalid/missing config remains disabled and logs a non-secret diagnostic | `services/rulegraph-bundle/test/collector.test.mjs`, `scripts/rulegraph-smoke.mjs` | `npm run rulegraph:check` |
| `B-09` | `REQ-011` | Slice 0 produces a schema-valid read-only System-of-Record and Parity Audit report with subsystem inventory, entity ownership, authority classification + board-vs-goal boundary, consent boundary, dedup key contract, drift findings with record IDs, rule-claim matrix with ruleId resolution, activation-gate lifecycle and repair order | Any attempted write to session, board, memory or watchdog store fails the read-only test; report missing a required section or declared contract input fails | `scripts/parity-audit.test.mjs`, `test/parity-report.test.mjs` | `npm run parity:test` |
| `B-10` | `REQ-012`, `REQ-013` | Fail-closed parity checks compare canonical owners against replicas and name mismatched fields/IDs: event seq/replay digest, goal/watchdog CAS, GATE/REQ/B claim sets, memory provenance, rule existence/outcome and local-vs-live board | Missing/extra/mismatched field yields a finding; an unprovenanced memory node is advisory and never authoritative; boards/tasks/goal phase are never forced equal | `scripts/parity-audit.test.mjs`, `test/parity-report.test.mjs` | `npm run parity:test` |
| `B-11` | `REQ-014` | Rule activation gate requires declaration with ruleId/scope/unlock/revision, parity fixtures in every claimed subsystem, positive/negative/bypass behavioral tests and a passing parity suite before active | Rule present in code but absent from policy, board gate or plan/manifest fails; conflicting revision or cosmetic-only bypass fails | `scripts/parity-audit.test.mjs`, `test/parity-report.test.mjs` | `npm run parity:test` |
| `B-12` | `REQ-015` | Audit and parity checks complete before any repair; repairs to board, memory or watchdog are later separately reviewed changes behind the parity gate and are not performed by RuleGraph collection or conformance | Any repair step executed before the report, or any repair without a later review and parity pass, fails | `scripts/parity-audit.test.mjs` | `npm run parity:test` |
| `B-13` | `REQ-016` | `GATE-RG-PARITY-0` passes only when all eight explicit criteria in `spec/parity/slice0-gate.v1.json` are evidenced and the report plus collector contract inputs are declared; unrepaired drift is allowed; provisional research/schema drafts must be marked dependent and not final; read-only parity scripts are allowed; ordering and write freeze are enforced | Any missing criterion, any write before gate pass, any collector contract treated as final before the report, or any repair-to-pass requirement fails | `test/parity-report.test.mjs`, `scripts/parity-audit.test.mjs` | `npm run parity:gate` |

## 14. Journey map

- **J-01** — Owner enables the installed bundle from disabled to cloud mode after credentials exist; served by `services/rulegraph-bundle/lib/config.js` and documented in `docs/RULEGRAPH.md`; test `B-07`/`B-08`.
- **J-02** — A session event is observed, normalised to metadata and persisted in the local outbox; served by `services/rulegraph-bundle/lib/collector.js`, `lib/normalizer.js`, `lib/outbox.js`; test `B-01`–`B-03`.
- **J-03** — The outbox posts a batch to `POST /v1/ingest/batches` and a query reads `GET /v1/graph/sessions/{sessionId}`; served by `services/rulegraph-service/src/index.js` and `spec/rulegraph-api.json`; test `B-05`.
- **J-04** — The owner/CLI requests `POST /v1/graph/sessions/{sessionId}/conformance` and sees a decision plus evidence; served by `services/rulegraph-service/src/conformance.js`; test `B-06`.
- **J-05** — The owner deploys, verifies, rolls back and disables via `scripts/rulegraph-smoke.mjs` and `services/rulegraph-service/deploy/deploy.mjs`; served by the owner-routed route in `pinned/cloudflare-deploy-route.md`; test `B-07`.
- **J-06** — The owner runs the read-only audit first via `npm run parity:audit` and receives `docs/audits/system-of-record-parity-audit-2026-12-29.md` under [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json); served by `scripts/parity-audit.mjs` and `scripts/parity-checks.mjs`; test `B-09`/`B-10`.
- **J-07** — A rule author declares a rule and runs the parity plus positive/negative/bypass behavioral gate before the rule becomes active; served by `scripts/rule-activation-gate.mjs` and `spec/parity/rule-activation-fixtures.v1.json`; test `B-11`.
- **J-08** — The owner runs `npm run parity:gate`; on pass the collector contract is finalized against the report inputs, then research/schema contracts, plan/manifest, board artifact and implementation follow in that order. Provisional drafts and read-only parity scripts may proceed before pass; all writes are frozen until pass. Served by `scripts/parity-gate.mjs`, [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json) and [spec/parity/parity-report.schema.json](../spec/parity/parity-report.schema.json); test `B-13`.

## 15. Skills and role identities

| Role | Skill | Path | Version / verification | Actual identity | Authored / assigned scope |
|---|---|---|---|---|---|
| owner | — | — | policy/legal authority | `human:Jason Trindade` | plan review/approval, retention/consent, deployment authorization |
| planner | `planning-runbook` | `.dsh/skills/planning-runbook/SKILL.md` | repository copy read 2026-12-29 | `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`) | plan, manifest, research and schemas |
| researcher | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `lead` | telemetry/session contract research |
| schema-reviewer | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `owner-requested independent reviewer` | schema gate; not the author |
| builder | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `lead` (only after plan approval) | bundle/Worker/deploy implementation |
| plan-reviewer | `critical-security-audit` | `.dsh/skills/critical-security-audit/SKILL.md` | repository copy read 2026-12-29 | `owner-requested independent reviewer` | plan review; not the author |
| completed-work-reviewer | `critical-security-audit` | `.dsh/skills/critical-security-audit/SKILL.md` | repository copy read 2026-12-29 | `owner-requested independent reviewer` | completed-work review; not the builder |
| gate-lead | `planning-runbook` | `.dsh/skills/planning-runbook/SKILL.md` | repository copy read 2026-12-29 | `lead` | records returns/status; no reviewer verdict authored |
| release-operator | `cloudflare-deploy-access` | `.dsh/skills/cloudflare-deploy-access/SKILL.md` | repository copy read 2026-12-29 | `human:Jason Trindade` | owner-authorized Watchdog deployment after hold release |

Independence: the author is `lead`; the owner-requested independent reviewer(s) must be different identities and must not author or repair the candidate. Policy/legal items are routed to `human:Jason Trindade`; no legal/policy answer is made here.

## 16. Task cards and completion gates

One board card for Phase 1 planning is `PC-01` / live board task `T-820` / goal `G-244`; workspace mirror `T-833` / `G-191`. Gates must be re-evaluated for implementation slices after plan approval.

| Gate | Reads | Pass | Fail | Evidence |
|---|---|---|---|---|
| `GATE-RG-PH1` | Plan package, `npm run parity:audit`, `npm run parity:gate`, `npm run parity:test`, `npm run rulegraph:test`, `npm run rulegraph:check`, deployment dry-run and smoke outputs | Plan gate validates; owner-requested independent review passes; `GATE-RG-PARITY-0` passes all eight explicit criteria in `spec/parity/slice0-gate.v1.json` with no writes to board/memory/watchdog/session log; every B-01..B-13 command returns expected result; the read-only parity report exists before any repair or rule activation and names drift with record IDs/fields/severity; no product files created/deployed by the planning task; implementation separately reviewed before deployment | Any behavior fails, plan gate fails, any gate criterion is missing, any write occurs before gate pass, parity audit/report is missing or mutating, or unauthorized code/deploy appears | citation appendix C-01..C-08, review return, parity report + `parity:gate` output, test/smoke outputs, owner approval and release record |

### 16.1 `GATE-RG-PARITY-0` — explicit pass criteria

Gate contract: [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json). This gate is a **hard precondition** for the RuleGraph collector (owner decision OD-RG-002). Pass is not a judgment call: `npm run parity:gate` evaluates the eight required criteria and exits 0 only when all are evidenced. The report is [docs/audits/system-of-record-parity-audit-2026-12-29.md](../docs/audits/system-of-record-parity-audit-2026-12-29.md).

1. **G-01 Report exists and is read-only** — the report exists, validates against the parity-report schema with `mode: "read_only"`, and the audit performs no writes to board, memory, watchdog or session log.
2. **G-02 Entity ownership table complete** — every state-holding subsystem has a declared canonical owner, derived replicas and parity check; report entities match [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json).
3. **G-03 Authority classification complete** — each subsystem is labeled `authoritative`, `derived_projection`, `independent_workflow_store` or `advisory`; the report declares `authorityBoundary` explicitly: board = human workflow status, goal = automated goal phase, never require equality.
4. **G-04 Consent boundary declared** — report `consentBoundary` names seam `HostCanonicalEventSeam`, redaction point `normalizer.preOutbox`, metadata-only continuous mode and the owner-approved deviation from `FEEDBACK_ONLY`.
5. **G-05 Rule claim parity matrix produced** — every rule/claim × subsystem is `present`, `absent`, `conflicting` or `not_applicable`, with `ruleIdResolution` resolved/unresolved/not_applicable.
6. **G-06 Drift findings enumerated** — each mismatch has `recordIds`, `fields`, `subsystems` and severity, even if unrepaired.
7. **G-07 Dedup key contract fixed** — report `dedupKeyContract` fixes ledger `(session.id, event.seq)` and ops `(session.id, source, op, ruleId, turn, step, errorName, observedAtUtcMinute)`; `format_version` is excluded from the ledger key.
8. **G-08 Test-before-deploy gate defined** — activation-gate lifecycle is `declare → parity_fixtures → behavioral_tests → activate`, `collectorRuleNodesSubject: true`, and the rule revision is recorded.

**Pass condition:** the report is complete and schema-valid, all eight criteria are evidenced, and the collector contract inputs the report names — seam, consent boundary, ownership, dedup keys and rule-claim parity — are declared. **Drift findings do not need to be repaired for pass:** the read-only audit is the baseline, and repairs follow behind their own gates.

### 16.2 What `GATE-RG-PARITY-0` does not block

- Research and schema contracts for the collector may be drafted in parallel, provided each is marked dependent on the report and provisional/not final.
- Read-only parity check scripts may be written; they are part of producing the report.
- Nothing that writes to board, memory, watchdog, session log or any graph store proceeds until the gate passes.

The collector schemas and API in §6/§7 of this revision are such provisional drafts. Implementation remains blocked until the report and gate pass.

### 16.3 Ordering to record

```text
Parity audit (read-only)
  → classification report
  → gate pass (criteria above)
  → collector contract finalized against report inputs
  → collector research + schema contracts
  → plan/manifest
  → board planning artifact
  → implementation
```

Scoring, supervision feedback and routing stay Phase 2 behind their own review.

## 17. Validation, completion and citation verification

Plan-time: `node scripts/plan-gate.mjs` (which now runs the external-dependency register completeness check: `apiDocs[]` ↔ register ↔ capability provenance ↔ plan/research prose, fail-closed), `node scripts/security-structure-check.mjs --gate`, `node research/rulegraph-phase1/engine-proof.mjs`, JSON parse of every new schema/OpenAPI/parity contract. Implementation-time: Slice 0 first with `npm run parity:audit` (read-only report), then `npm run parity:gate` (reads the report and declared contract inputs); **only after gate pass** may the collector contract be finalized against report inputs, followed by `npm run parity:test`, `npm run parity:check`, `npm run rulegraph:test`, `npm run rulegraph:check`, `npm run plan:check`, `npm run security:gate`, `npm run check` in the §16.3 order. Deployment only after owner hold release with dry-run, owner-approved apply, smoke and rollback verification. Completion requires independent completed-work review and owner acceptance; the builder never moves a card to done.

| Requirement | Positive | Negative |
|---|---|---|
| `REQ-001` | listeners observe events without altering session | no sessionTelemetry registration or log write in bundle |
| `REQ-002` | allowlisted metadata crosses to outbox | prompt/reasoning/tool text and secret-like values rejected |
| `REQ-003` | outbox persists/retries/dedupes | crash/capacity/conflict records gap and does not claim delivery |
| `REQ-004` | migration forward/CTE/rollback passes | bad FK/constraint/SQL fails |
| `REQ-005` | valid auth/schema batch accepted idempotently | invalid auth/schema/oversize/digest conflict rejected |
| `REQ-006` | catalog provenance resolves and decisions carry evidence | missing pattern/evidence gives insufficient/not_applicable |
| `REQ-007` | session conformance query returns evidence-bound decision | no supervision/routing mutation endpoint |
| `REQ-008` | dry-run/owner gate/migration order/rollback works | missing refs/hold/non-owner apply refuses |
| `REQ-009` | all test commands pass in implementation | any suite/contract check fails |
| `REQ-010` | bundle disabled default/no UI/tools; documented status | invalid config stays disabled with diagnostic |
| `REQ-011` | read-only audit produces schema-valid report with seven sections and no source mutation | any write attempt or missing section fails the run |
| `REQ-012` | ownership contract names one canonical owner, replicas and a parity check for all seven entities | entity without owner, replica list or parity check fails |
| `REQ-013` | parity checks emit named field/ID findings for all parity classes, including local-vs-live board | silent reconciliation or missing mismatch field fails |
| `REQ-014` | rule activation gate passes only with declaration, fixtures, positive/negative/bypass tests, parity pass and revision | any missing/conflicting subsystem fails activation |
| `REQ-015` | audit and parity precede any repair; repair ordering and separate review recorded | repair before report or without parity-gated review fails |
| `REQ-016` | all eight gate criteria evidenced, unrepaired drift allowed, provisional research/schema drafts allowed, read-only parity scripts allowed, recorded ordering enforced | any missing criterion, any write before gate pass, a collector contract treated as final before the report, or a repair-to-pass requirement fails |

### Citation verification appendix

| Id | Claim | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | The repository plan gate validates all manifests including this plan | `node scripts/plan-gate.mjs` | `PASS: plan manifest gate — 4 plans validated` after this manifest is added | VERIFIED |
| `C-02` | The workspace security gate has zero workspace-blocking findings | `node scripts/security-structure-check.mjs --gate --json` | `summary.exitCode 0; workspaceBlocking.total 0; ownerHost.total 15` | VERIFIED |
| `C-03` | The D1 SQL contract applies, permits a recursive graph path and rolls back on node:sqlite | `node research/rulegraph-phase1/engine-proof.mjs` | `{"forward":true,"reachableFromSession":2,"counts":{"graph_nodes":2,"graph_edges":1,"ingest_runs":1,"ingest_watermarks":1,"conformance_runs":1},"tablesAfterRollback":0,"exitCode":0}` | VERIFIED |
| `C-04` | The OpenAPI contract is valid JSON with OpenAPI 3.1 and five paths | `node -e "const s=require('./spec/rulegraph-api.json'); console.log(s.openapi,Object.keys(s.paths).length)"` | `3.1.0 5` | VERIFIED |
| `C-05` | The implementation test suite will pass before completion | `npm run rulegraph:test` | `UNVERIFIED (planned)` — expected exit 0 after implementation | UNVERIFIED (planned) |
| `C-06` | The ownership contract declares seven entities, each with canonical owner, derived replicas and a parity check | `node -e "const o=require('./spec/parity/ownership.v1.json'); console.log(o.entities.length, o.entities.every(e=>e.canonicalOwner&&e.parityCheck&&Array.isArray(e.derivedReplicas)))"` | `7 true` | VERIFIED |
| `C-07` | The parity report schema requires the twelve fields covering the report sections and declared contract inputs | `node -e "const s=require('./spec/parity/parity-report.schema.json'); console.log(s.required.join(','))"` | `reportId,generatedAt,mode,subsystems,entities,authorityBoundary,consentBoundary,dedupKeyContract,findings,ruleClaimMatrix,activationGate,repairOrder` | VERIFIED |
| `C-08` | The Slice 0 gate contract declares eight pass criteria and allows unrepaired drift for pass | `node -e "const g=require('./spec/parity/slice0-gate.v1.json'); console.log(g.gateId, g.passCriteria.length, g.driftRepairRequiredForPass)"` | `GATE-RG-PARITY-0 8 false` | VERIFIED |
| `C-09` | The consent boundary fixes both dedup keys explicitly | `node -e "const c=require('./spec/rulegraph/consent-boundary.v1.json'); console.log(JSON.stringify(c.ledgerKey), JSON.stringify(c.opsRecordKey))"` | `["session.id","event.seq"] ["session.id","source","op","ruleId","turn","step","errorName","observedAtUtcMinute"]` | VERIFIED |

Counts: 9 total, 8 verified, 1 unverified, 1 planned.

## 18. Independent plan review

This revision is a provisional planning draft submitted for owner review; it does not authorize implementation. Per OD-RG-002 and §16.3, the collector contract and the implementation plan/manifest/board artifact are finalized after `GATE-RG-PARITY-0` passes. An independent `plan-review` must run `npm run plan:check` (including the external-dependency register completeness gate), inspect every manifest pointer, re-run C-01..C-04 and C-06..C-09, classify the live plan checklist and record the result at `.review/gate-result-rulegraph-phase1.json` before implementation. Owner-requested review is the gate; no code, profile installation, cloud resource or deployment is performed before that pass. A failed review is repaired in this plan and re-reviewed; revisions are recorded in the manifest.

## 19. Risks, rejected alternatives and accepted risks

- **Privacy/content risk:** mitigated by metadata-only allowlist, hashes/lengths, no request-body logging, strict retention default (pending owner approval) and no content mode in Phase 1.
- **Loss/duplication:** session telemetry handoff is best-effort; host outbox plus Worker idempotency/gap watermarks reduce silent loss, while overflow is recorded as a gap and surfaced.
- **Source risk:** no second sessionTelemetry backend; collector is a read-only event listener with explicit contract tests; harness/watchdog/guard changes are out of scope.
- **Cloudflare risk:** D1 graph queries can become expensive at volume; Phase 1 uses indexes, bounded limits and single-owner volume, with D1 metrics/query budgets measured before any scale assumption. Worker/D1 failures do not block agent turns; outbox retries.
- **Deployment risk:** owner hold and missing refs block cloud mode; dry-run tooling, additive migration, previous Worker version and disable switch provide rollback.
- **Rejected:** Neo4j, R2 raw archive, Queue, second telemetry backend, content-bearing default, score feedback into supervision/routing, Client UI or model tools in Phase 1.

## 20. Owner decisions

Required before implementation or deployment:

1. Consent basis is **approved by owner decision OD-RG-001** for continuous metadata-only shipping under `RuleGraphMetadataBoundaryV1` (more permissive than `FEEDBACK_ONLY`; redaction at `normalizer.preOutbox`). Approve or change the retention defaults (14-day local outbox, 30-day D1 metadata).
2. Approve Cloudflare Worker+D1 as the Phase 1 graph store and the owner/Watchdog deployment route after T-792/T-800 hold release.
3. Approve creating/entering `RULEGRAPH_INGEST_TOKEN` and `RULEGRAPH_QUERY_TOKEN` in the owner Vault and Worker secret bindings; no agent handles values.
4. Approve later Phase 5 feedback only as a separate plan after observing Phase 1; no automatic routing/supervision authority now.
5. Confirm the proposed entity ownership table in [spec/parity/ownership.v1.json](../spec/parity/ownership.v1.json) and the report schema; Slice 0 runs read-only first and produces `docs/audits/system-of-record-parity-audit-2026-12-29.md`.
6. Resolve the board-vs-goal status boundary explicitly and name the canonical board (live MCP board vs local `pm_*` board). Until the owner resolves it, the local-vs-live mismatch is a finding; no check may silently reconcile, overwrite or repair either store.
7. The rule activation gate is required by OD-RG-002 and criterion G-08: one canonical rule declaration with `ruleId`, scope, unlock and revision; parity fixtures across every claimed subsystem; positive, negative and bypass behavioral tests; a passing parity suite; and recorded rule revision before a rule may be marked active.
8. **Gate `GATE-RG-PARITY-0` is accepted by OD-RG-002 as a hard precondition for the collector.** No repair to board, memory or watchdog state before the Slice 0 report and parity checks; no writes to board, memory, watchdog, session log or any graph store before gate pass; drift need not be repaired for gate pass; later repairs are separately reviewed changes behind the parity gate.
9. Research and schema drafts may proceed marked dependent on the report and provisional/not final; read-only parity scripts may proceed; the collector contract is finalized against report inputs after gate pass; scoring, supervision feedback and routing stay Phase 2 behind their own review.

No deployment is authorized by this plan; the security hold remains active.

## 21. Plan manifest

[rulegraph-phase1.manifest.json](rulegraph-phase1.manifest.json) carries schemaVersion 2.0, research, schemaRefs, design/workflows/diagrams/files/modules, behaviours, journey, skills, task gate, citation counts, application structure, secrets and deployment access. The Slice 0 gate contract and its explicit criteria are declared in [spec/parity/slice0-gate.v1.json](../spec/parity/slice0-gate.v1.json). Every path is repository-relative; no secret values or absolute host paths are included.

## 22. Evidence map

| Claim | Evidence |
|---|---|
| Read-only canonical event observation is possible without a second backend | `research/rulegraph-phase1/pinned/dsh-telemetry-contract.md`; `CAP-EVENTS`, `CAP-TELEMETRY`, `CON-CONSENT` |
| Peer proposal's `ctx.otel`/telemetry graph feed needs correction | `research/rulegraph-phase1/01-landscape.md`; `CAP-OTEL`, `CAP-TELEMETRY` |
| Goal phases/rounds are separate from session end | `pinned/dsh-telemetry-contract.md`; `CAP-GOAL`, `CON-CONFORMANCE` |
| D1 graph schema and rollback are executable | `spec/schemas/rulegraph-phase1/migrations/*`; `research/rulegraph-phase1/engine-proof.mjs`; C-03 |
| Cloudflare deployment is owner-routed and hold-aware | `pinned/cloudflare-deploy-route.md`; `docs/APPLICATION_STRUCTURE.md`; `settings/cloudflare.json` |
| Existing repo gates are green at plan time | C-01, C-02 |
| Ownership and parity contracts are declared with the peer-required entities and report fields | `spec/parity/ownership.v1.json`; `spec/parity/parity-report.schema.json`; C-06, C-07 |
| Local `pm_*` board and live MCP board are separate stores and currently disagree | local chain `P-22`/`G-191`/`T-833` vs live chain `G-244`/`T-820`/`asg_b47d01d1d33741c9893b0a10`; recorded as audit input under `task_workflow_status` |
| `GATE-RG-PARITY-0` has explicit pass criteria and does not require drift repair | `spec/parity/slice0-gate.v1.json`; OD-RG-002; C-08 |
| Ledger key is `(session.id, event.seq)` and the ops-record key is explicit | `spec/rulegraph/consent-boundary.v1.json` `dedupKeys`; C-09 |

## Appendix — pre-submission self-check

- [x] Research bundle, provenance register, open questions and index exist.
- [x] Schema contracts and rollback exist before interfaces; SQLite engine proof recorded.
- [x] Logic, six Mermaid diagrams, file structure and module map exist.
- [x] Pinned DSH external contract and OpenAPI contract are declared.
- [x] Behaviour specs, journey, skills, task gate and citation appendix are present.
- [x] Slice 0 ownership/parity contract, parity workflow/diagram, fail-closed checks and rule activation gate are planned before implementation.
- [x] Explicit `GATE-RG-PARITY-0` pass criteria, provisional-work allowance, write freeze and ordering are recorded before implementation.
- [ ] Independent owner-requested plan review has passed (pending).
