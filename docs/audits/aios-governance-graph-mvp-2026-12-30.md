# Governance knowledge graph — Phase 1 evidence

- **Recorded:** 2026-12-30 (working date). **Current build:** `b_f9bdf6d9aa0341f3` (generated `2026-12-31T04:37:05.808Z`), which adds FlowGate live-state projection — see §8. Sections 1–7 describe the preceding static-source-only build `b_9fc404d5b44105ed` and remain accurate for the parts not superseded by §8.
- **Authority for scope:** owner approval of the governance-graph decision slate in Watchdog artifact `UPD-2026-12-30-P22-03` — all eleven decisions D1–D11 recorded as option **A** ("approved decisions" for D1–D9; D10 and D11 recorded earlier). Proposal: [2026-12-30-governance-graph-phase1-proposal.md](../decisions/2026-12-30-governance-graph-phase1-proposal.md). Owner direction on the loop: [2026-12-30-container-completed-agent-loop.md](../decisions/2026-12-30-container-completed-agent-loop.md).
- **Board:** G-205 / T-872 (Phase-1 build); T-873 (D11 registry-hygiene amendment, ready, not started here).
- **Status:** Phase-1 implementation is in the working tree and built locally from the pinned sources. This document reports what the build proved and what it did **not** prove. It is **not** a conformance assessment and makes no end-to-end runtime claim.

## 1. What was implemented

A **derived, rebuildable, read-mostly** SQLite property graph (Node built-in `node:sqlite`). Systems of record remain the pinned source repositories, FlowGate's ledger/artifacts, DSH session log and AIOS stores; the graph only projects them. The database is disposable and can be rebuilt from the sources.

| File | Role |
| --- | --- |
| `settings/governance-graph.json` | Expected pinned-source counts, pins path, status vocabulary. No secrets or host paths. |
| `lib/governance-graph.js` | Single-writer builder and read-only query functions (`buildGovernanceGraph`, `openGraph`, `graphStatus`, `graphParity`, `graphGet`, `graphFind`, `graphNeighbors`, `graphCoverage`, `graphReadOnlySql`). |
| `scripts/governance-graph.mjs` | CLI: `build`, `status`, `parity`, `get`, `neighbors`, `find`, `coverage`, `sql`. |
| `research/governance-graph/engine-proof.mjs` | `node:sqlite` engine proof: foreign keys, recursive CTE, deterministic digest, fail-closed atomic build, read-only open. |
| `test/governance-graph.test.mjs` | Fixture tests: build with enforcement evidence + DESIGN/source-only labels, deterministic/fail-closed rebuild, read-only SQL rejection, engine proof. |
| `docs/audits/aios-governance-graph-mvp-2026-12-30.md` | This evidence record. |

How the approved decisions are implemented:

- **D1** — one vocabulary/namespace set (`std:`, `gov:`, `flowgate:`, `aios:`, `dsh:`); the `crosswalks` table is empty and only a ratified amendment may commit mappings. Agents can propose; the builder does not invent mappings.
- **D2** — SQLite property graph + as-of build/parity records; no RDF/OWL/SHACL/SPARQL dependency.
- **D3** — local-first, single-writer builder, read-only consumers; no daemon and no write API.
- **D4** — no board/Cloudflare D1 mirror in v1; the board is not read as primary graph data.
- **D5** — v1 sources: AIOS Governing Documents, AGF schemas/fixtures/specs, TRACE schemas, AGAF capability-ticket model, FlowGate static source model, and **AIOS enforcement evidence** (`.review/review-ledger.jsonl`, `.review/gate-result-*.json`, baseline/reference/external-dependency manifests, `aios_containers.json`). DSH session events are deferred to v1.5 (recorded as a gap). RuleGraph is referenced, not merged.
- **D6** — the builder is not key-bearing: it never reads a FlowGate ledger key or `.flowgate/`. Build metadata stores `flowgate_head` (none here) and `hmac_verified=0`; live HMAC verification remains owner-gated.
- **D7** — Node built-ins only; no external OSS dependency added.
- **D8** — pure projection; no FlowGate schema or event change.
- **D9** — evidence references only (locator + content hash where applicable); no secret values or private bodies stored; local retention.
- **D10** — all FlowGate nodes and edges carry `status: source-only` (188 nodes); runtime binding is not implied.
- **D11** — governing-docs defects are emitted as gaps with a **SOURCE NOT CLEAN** caveat; the registry is never rewritten.

## 2. Build result

Run from the repository root with the pinned sources:

```
node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs build \
  --sources ~/.dsh-pin-0.2.1/refs \
  --flowgate ~/.dsh-pin-0.2.1/src/dsh-flowgate \
  --storages $DSH_HOME/storages \
  --db $DSH_HOME/aios/governance-graph.sqlite
```

Pins verified by the builder (git HEADs and AGAF PDF sha256) before writing: AIOS Governing Documents `c09b2dff65617ffbbc6fc03dc85b55c920fccaa1`, AGF `277bde7130c2aef3bb2150fd4c02d06562592e14`, TRACE `e3a70d0e3f9008cc413f4072d13aab4ede0471c5`, FlowGate `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`; AGAF spec/DEK hashes from the pin manifest.

| Field | Value |
| --- | --- |
| Build id | `b_9fc404d5b44105ed` |
| Graph schema | `aios.governance-graph/1` |
| Tool version | `0.1.0` |
| Result | **pass** |
| Content digest (sha256) | `f9c55852bff79ccf1e49519915ec3511c06955edc97f9728f43a2d1f63d2fb73` |
| Sources digest (sha256) | `41dcbdfbf15479019fb97754ba2af7d909ccb834e590595d0cbf4cb4431453e7` |
| Nodes / edges | **621 / 1,422** |
| Sources | 10 (pinned repositories/documents + working-tree enforcement evidence + owner decisions) |
| Evidence references | 1,429 (1,422 edge refs + 7 node refs); every edge carries an `evidence_ref` |
| Crosswalks | 0 rows (ratified only) |
| Parity runs | 1 (this build) |
| `flowgate_head` / `hmac_verified` | `null` / `0` (key never read; no live FlowGate state) |
| Engine | Node `v24.6.0`, SQLite `3.50.4` (`node:sqlite`, experimental warning suppressed in commands only) |

Two consecutive builds produced the same build id and content digest; a third independent build after the fixture-count correction produced the same digest. The build is deterministic on the pinned inputs and writes to a temp database, validates, then atomically swaps; a failure keeps the prior database.

### Node status distribution

| Status | Count | Meaning here |
| --- | --- | --- |
| `UNVERIFIED` | 295 | Working-draft/unverified source claims: 145 AGF fixture files, 103 registry documents not marked ratified, 31 AGF working-draft specs, 6 AGF kernel schemas + 5 AGF core-format schemas, and 5 AGAF design-model concepts (CapabilityTicket, WorkOrder, ContainmentState, DeterministicEnforcementKernel, SafetyTelemetryExchange). |
| `source-only` | 188 | FlowGate static process model (9 stages, 9 gates, 52 gate checks, 96 ledger event types, 22 artifacts) — not runtime-bound. |
| `VERIFIED` | 130 | Pinned source records/observed evidence: 47 ratified registry documents, 5 TRACE schemas, 6 standards, 5 associations, 4 repo pins, 6 doc pins, 16 reference pins, 16 gate results, 6 review runs, 4 reviewers, 3 baselines, 3 external dependencies, and the live Container/User/Connection/Session/Workspace records. "VERIFIED" means traceable to a pinned source or observed record, **not** conformance. |
| `DESIGN` | 8 | Design-only container-loop and identity entities. |

Note: TRACE's 5 schemas are recorded `VERIFIED` (pinned research-grade reference implementation); AGF specs/schemas/fixtures are `UNVERIFIED` working drafts. AGAF design-model concepts are `UNVERIFIED`; the live Container/User/Connection/Session/Workspace records are `VERIFIED` observed records.

### Nodes by kind

| Kind | Count | Kind | Count | Kind | Count |
| --- | --- | --- | --- | --- | --- |
| Document | 150 | Fixture | 145 | LedgerEventType | 96 |
| GateCheck | 52 | Spec | 31 | Artifact | 22 |
| GateResult | 16 | ReferencePin | 16 | Schema | 10 |
| Gate | 9 | Stage | 9 | DocPin | 6 |
| KernelObject | 6 | ReviewRun | 6 | Standard | 6 |
| Association | 5 | Connection | 5 | RepoPin | 4 |
| Reviewer | 4 | Baseline | 3 | ExternalDependency | 3 |
| CapabilityTicket, Container, ContainmentState, Delegation, DeterministicEnforcementKernel, ExecutionEvent, GovernanceContainer, HostContainer, KernelContainer, SafetyTelemetryExchange, Session, ShellContainer, SuperContainer, User, WorkOrder, Worker, Workspace | 1 each (17) | | | |
| **Total** | **621** | | | |

### Edges by kind (44 kinds)

`untyped_reference` 538 · `BELONGS_TO_STANDARD` 483 · `references` 118 · `HAS_CHECK` 57 · `constrained_by` 23 · `HAS_GATE_RESULT` 16 · `LISTS_REFERENCE_PIN` 16 · `REVIEWED_BY` 16 · `PRODUCES` 14 · `complements` 13 · `implements` 13 · `CLOSED_BY` 9 · `ratification_motion` 8 · `HAS_DESIGN` 7 · `amends` 7 · `HAS_REVIEW` 6 · `PINS_DOC` 6 · `SOURCE_DOC` 6 · `USES_RECORD` 6 · `extends` 6 · `BINDS_CONNECTION` 5 · `HAS_ASSOCIATION` 5 · `HAS_CONNECTION` 5 · `REPRESENTS` 5 · `HAS_REVIEWER` 4 · `PINS_REPO` 4 · `HAS_BASELINE` 3 · `LISTS_EXTERNAL_DEPENDENCY` 3 · `SOURCE_REPO` 3 · `constrains` 2 · `enforced_by` 2 · `ATTACHED_TO` 1 · `GOVERNS` 1 · `HAS_CONTAINER` 1 · `HAS_SESSION` 1 · `HAS_USER` 1 · `OWNS` 1 · `POINTS_TO_STANDARD` 1 · `extended_by` 1 · `governed_by` 1 · `incorporated_by` 1 · `incorporates` 1 · `operationalizes` 1 · `ratifies` 1.

Cross-reference math: 771 registry cross-references = 200 typed + 571 untyped; 736 resolve to a target node and become edges (200 typed + 538 `untyped_reference`); 35 do not resolve (33 untyped + 2 typed) and are reported, never invented.

## 3. Parity / integrity checks

`node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs parity --db $DSH_HOME/aios/governance-graph.sqlite` → `result=pass` (for build `b_9fc404d5b44105ed`).

| Check | Status | Evidence |
| --- | --- | --- |
| `pins.source-heads` | pass | Pinned source git HEADs and AGAF document digests match the pin manifest; no FlowGate ledger key was read or used. |
| `counts.pinned-sources` | pass | Documents 150; cross-references 771 (200 typed / 571 untyped); documents with outgoing refs 124; AGF specs 31, schemas 11, kernel schemas 6, fixtures 145; TRACE schemas 5; FlowGate stages 9, gates 9, gate checks 52, event types 96, artifacts 22. |
| `graph.foreign-keys` | pass | `PRAGMA foreign_key_check` returned no problems. |
| `graph.evidence-refs` | pass | Every edge carries an `evidence_ref`. |
| `graph.design-status` | pass | 8 `DESIGN` nodes; 188 FlowGate nodes are `source-only`. |
| `graph.node-count` | pass | 621 nodes inserted, 621 read back. |

### Gaps recorded (16) — nothing hidden

1. `aiosdocs.untyped-crossrefs` — **571 of 771** cross-references have no relationship label; 538 resolved untyped references are projected as `untyped_reference` edges and 33 are unresolved.
2. `aiosdocs.unresolved-crossrefs` — **35 of 771** cross-references have no resolvable `document_id` target (sample: `AIOS-CANI-CAPTURE-SURFACE-AND-NORMALIZATION-HANDOFF-CONTRACT-001 -> AIOS-AMENDMENT-INTAKE-SCAFFOLD-001`).
3. `aiosdocs.upstream-g3-inert` — upstream G-3 broken-reference validation skips dict-form refs; this graph resolves `document_id` targets directly and reports unresolved refs. The source registry was not modified.
4. `aiosdocs.source-not-clean` — **SOURCE NOT CLEAN**: unresolved refs, untyped edges and alias drops in the pinned registry; D11=A requires the ratified registry-hygiene amendment (T-873) first. Parity carries this caveat until fixed.
5. `aiosdocs.standards-mapping` — no governing document is mapped to AGAF/TRACE/AGF/Agile AI concepts; ratified crosswalk coverage is 0.
6. `flowgate.live-state` — FlowGate is not initialized on the pinned base (`.flowgate/` absent); only the static source model is loaded — no live changes, tasks or receipts.
7. `flowgate.runtime-binding` — FlowGate nodes/edges are `source-only`; engine to execution events exists only as DESIGN; no end-to-end binding is claimed.
8. `flowgate.schema-versioning` — FlowGate `status.json`/ledger/receipts have no `schemaVersion`; a version-gated read-only adapter is required before any owner-gated live-state ingestion (D6/D8).
9. `aios.container.docs-unpinned` — live Container `cnt_ac9da952e2f2` ("Containers") has `resources.docs = null`; no governance/DSH/FlowGate docs are pinned in this record.
10. `aios.guard-denials-unpersisted` — Host/Container guard denials (`info.code` ruleId + `info.reason` unlock) are returned but **not persisted**; no guard-denial events exist to ingest. First-class evidence gap; D5 requires evidence-persistence work.
11. `aios.execution-events-absent` — no `ExecutionEvent` ledger exists; Worker/Host/Agent identities, task-scoped delegation/capability and execution events are DESIGN-only. End-to-end FlowGate → Container → Worker → evidence binding cannot be claimed.
12. `aios.runtime-split` — Container service exists only in the 0.4-targeted native plugin; the pinned 0.2.1 FlowGate host has no Container service. Under D10 the completed loop runs on the Container stack with FlowGate referenced as source, not executed; a single-runtime end-to-end trace is not yet proven.
13. `aios.identity-authorities` — two user/group authorities exist (local `aios_profiles` vs hosted account-service Cloudflare D1, under hold); member/session joins are not FK-validated and `sessionId` vs `execution.agent.id` must be resolved before runtime-binding edges are trusted.
14. `dsh.agent-loop` — DSH runtime/session extractor deferred to v1.5 per D5; no DSH session events are ingested.
15. `rulegraph.boundary` — RuleGraph Phase 1 remains `in_review` and separate; no runtime tool-call graph nodes are merged or duplicated; RuleGraph IDs may be referenced later.
16. `standards.crosswalk` — `crosswalks` table empty: no ratified `maps_to` mapping exists yet.

## 4. Engine proof and tests

Engine proof: `node research/governance-graph/engine-proof.mjs` (exit 0; Node `v24.6.0`, SQLite `3.50.4`):

- `foreign-keys` — pass
- `recursive-cte-traversal` — pass (3 rows)
- `deterministic-content-digest` — pass
- `read-only-open-refuses-write` — pass
- `reopen-read-only-node-count` — pass

Targeted tests: `node --disable-warning=ExperimentalWarning --test test/governance-graph.test.mjs` → **4 pass, 0 fail** (build with enforcement evidence + DESIGN/source-only labels; deterministic fail-closed rebuild keeps prior DB on count drift; read-only SQL rejects writes/stacked statements; engine proof passes).

Repository suite: `node --disable-warning=ExperimentalWarning --test` → **304 pass, 0 fail**.

## 5. Sample queries (read-only CLI)

```
$ node scripts/governance-graph.mjs find --kind GovernanceContainer
gov:container:AIOS-GOVERNANCE [GovernanceContainer/DESIGN] AIOS Governance

$ node scripts/governance-graph.mjs get gov:container:AIOS-GOVERNANCE
{ node: { node_id, kind: GovernanceContainer, status: DESIGN, attrs: { declaredStatus: "declared-not-written" }, ... }, outgoing: [...] }

$ node scripts/governance-graph.mjs neighbors flowgate:gate:G3 --depth 1
neighbors of flowgate:gate:G3: 17 nodes, 16 edges
  (gate G3, its gate checks like g3.design/g3.risk/g3.taskCards, stage S3, std:flowgate ...)

$ node scripts/governance-graph.mjs sql "SELECT node_id, kind, status, label FROM nodes WHERE status = 'DESIGN' ORDER BY kind"
[8 rows: governance/host/kernel/shell/super containers, Worker, Delegation, ExecutionEvent]

$ node scripts/governance-graph.mjs sql "DELETE FROM nodes"
governance-graph: Only read-only SELECT/WITH queries are allowed.       (refused)

$ node scripts/governance-graph.mjs sql "SELECT 1; DROP TABLE nodes"
governance-graph: Exactly one read-only statement is allowed (no semicolons).   (refused)
```

## 6. Limitations and what is not claimed

- **No conformance claim:** this is a derived evidence graph, not a conformance assessment against AGAF/TRACE/AGF or any other approved standard.
- **FlowGate is source-only:** no live FlowGate state, no ledger HMAC verification, no change → session → receipt binding. `hmac_verified=0` records that honestly.
- **Container loop is design-only except the existing live Container/User/Connection/Session record:** execution events, guard-denial persistence, machine identities, delegation/capability and Worker deployment are not implemented. "Container model completes the loop end to end" is the approved target; this build records the gaps, not a proven trace.
- **Governing-docs registry is not clean:** 35 unresolved refs, 571 untyped refs, placeholder document IDs (synthesized local IDs `unregistered-<hash>` are used so nodes are unique) and alias drops remain. D11=A requires the amendment first (T-873).
- **Crosswalks are empty:** no ratified mappings yet; coverage shows 0.
- **DSH session events are not ingested** in v1 (D5 defers to v1.5).
- **Unverified sources:** AGF specs are working drafts (`UNVERIFIED`); no ratified-standard claim is made for them.
- **Local database only:** `$DSH_HOME/aios/governance-graph.sqlite` is disposable and outside the repo; the builder writes only that temp/atomic file. No board/Cloudflare D1 mirror, no MCP server exposure was added in this change (CLI is the read-only interface; MCP read-only exposure remains a follow-up).
- **Fresh completed-work review is still required** before T-872 can be accepted; the existing review ledger is STALE after this change and T-866 is not claimed closed.

## 7. Next steps

1. **T-873 (D11):** draft/route the ratified governing-docs registry-hygiene amendment; then rebuild and re-run parity on a clean source.
2. **Evidence persistence (D5):** persist Host/Container guard denials; implement the `ExecutionEvent` ledger, machine identities, task-scoped delegation and revocable capability; deploy Workers; expose the Container service on the runtime under the D10 container-completed loop.
3. **D6 owner-gated activation:** version-gated FlowGate live-state adapter and owner-gated HMAC verification; then re-run parity.
4. **v1.5:** DSH session-event extractor and read-only MCP exposure; RuleGraph references only.
5. **Review:** commit this change and run the repository completed-work review gate; fresh review after commit; T-866 remains failed/not closed until separately fixed and reviewed.

## 8. Update — FlowGate live in place (build `b_f9bdf6d9aa0341f3`)

Owner direction [2026-12-30-flowgate-in-place-owner-direction.md](../decisions/2026-12-30-flowgate-in-place-owner-direction.md) (D-FLOWGATE-01..06): use FlowGate's working part now and test with FlowGate in place. Test evidence: [aios-flowgate-in-place-2026-12-30.md](aios-flowgate-in-place-2026-12-30.md).

- **In place:** FlowGate 0.1.0 is enabled on the pinned `aios-base` profile and initialized in this repo (`.flowgate/config.yaml`, `project.md`, `state/ledger.jsonl` with `flow.init` seq 1 at `2026-12-30T20:35:15-08:00`); the pinned FlowGate panel shows the live seven-stage pipeline bound to the repo session. The ledger key is isolated under the pinned home via the profile `ledgerKeyPath` override; no key content was read.
- **Graph change:** `lib/governance-graph.js` now reads `.flowgate/` read-only and keyless (source `FLOWGATE-LIVE`, family `flowgate-live-state`): project and config observed as `VERIFIED`; ledger and entry observed as `UNVERIFIED` with `macVerified:false`; entry links to the static `flowgate:eventtype:flow.init` and to the project (`INITIALIZED_PROJECT`). Static FlowGate model nodes remain `source-only`.
- **Current build:** `b_f9bdf6d9aa0341f3`, `content_digest 62f0cf6c811d63a0cfff134b14712346c121086da95f6c0b675faab03e70f987`, **625 nodes, 1,428 edges**, 11 sources, parity **pass**, integrity **7/7**. Statuses: `VERIFIED` 132, `UNVERIFIED` 297, `source-only` 188, `DESIGN` 8. New node kinds: FlowGateProject, FlowGateConfig, FlowGateLedger, FlowGateLedgerEntry (1 each). Build metadata: `flowgate_head=seq:1:unverified`, `hmac_verified=0`.
- **Checks/gaps:** `flowgate.live-state` is now a passing integrity check; gaps remain **16** (previous 16 minus `flowgate.live-state`, plus `flowgate.hmac-unverified`): the builder is keyless and did not verify the live ledger HMAC/chain (owner-gated, D6). `flowgate.runtime-binding` and `flowgate.schema-versioning` remain. No end-to-end container/worker binding is claimed.
- **Tests:** governance-graph suite **5/5** (new live-state test); settings `flowgateState: ".flowgate"`; CLI accepts `--flowgate-state` / `AIOS_FLOWGATE_STATE`.
- **Corrections found while testing:** FlowGate 0.1.0 resolves its default ledger key against the OS home and tracks one main session per host process; the first trial initialized DSH's `Default workspace` and created `~/.dsh/flowgate/ledger.key`. Both were corrected (profile key override, repo session bound first); the stray default-workspace `.flowgate` and created daily `~/.dsh/flowgate` were removed. The detected test command was corrected from `npm test` to `node --disable-warning=ExperimentalWarning --test` in `.flowgate/config.yaml` and `project.md`.
- **Not yet exercised:** agent-level gating (unplanned write denied by `R-NO-CHANGE`, change lifecycle, human gates, verification receipts) — the pinned home has no model credentials (`Select model`: "No models available"). Host init, signed ledger, live panel and graph projection are verified; the agent-level test needs sign-in/model access on the pinned host.

## 9. Update — container shape across the FlowGate pipeline (build `b_699e196f8a3e96a7`)

The owner asked whether the container shape is in place across the pipeline knowledge graph. Before this update it was not: containers were a side cluster and the only FlowGate bridge was `workspace → flowgate:live:project`. The approved loop in [2026-12-30-container-completed-agent-loop.md](../decisions/2026-12-30-container-completed-agent-loop.md) (§2–§3) is now modelled as **DESIGN** topology across the pipeline.

- **New DESIGN entities:** `RepoContainer` (repo/child Container), `ProductRelease` (Super Container release), `EvidenceReceipt` (execution evidence bound by FlowGate IDs). DESIGN total is now **11** nodes (was 8); the loop entities are GovernanceContainer, SuperContainer, HostContainer, RepoContainer, Worker, Delegation, ExecutionEvent, EvidenceReceipt, ProductRelease.
- **39 DESIGN-labelled edges** (22 kinds; `confidence: design`, source `AIOS-DECISIONS`, evidence refs to the loop decision) plus 3 `HAS_DESIGN` edges for the new nodes:
  - loop: Governance → Super (`DESIGN_GOVERNS_PRODUCT`), Super → Repo (`DESIGN_HAS_MEMBER`), Host/Repo → Worker (`DESIGN_HOSTS_WORKER`), Worker → Repo (`DESIGN_DEPLOYED_INTO`), Worker → Delegation (`DESIGN_ACTS_UNDER`), Delegation → Repo (`DESIGN_SCOPED_TO`), Delegation → ExecutionEvent (`DESIGN_AUTHORIZES`), Worker → ExecutionEvent (`DESIGN_PRODUCES`), ExecutionEvent → Repo (`DESIGN_OCCURS_IN`), ExecutionEvent → EvidenceReceipt (`DESIGN_EMITS`), Super → ProductRelease (`DESIGN_RELEASES`), ProductRelease → Repo (`DESIGN_PINS_MEMBER`);
  - FlowGate references: Governance → live project (`DESIGN_PINS_PROCESS_CONTRACT`), live project → Host (`DESIGN_PROCESS_CONTRACT_FOR`), EvidenceReceipt → live project (`DESIGN_BOUND_TO`), EvidenceReceipt → static `flowgate:artifact:evidence` (`DESIGN_USES_ARTIFACT`);
  - every FlowGate stage (**9**) → Host (`DESIGN_WORKFLOW_IN`); every gate (**9**) → Host (`DESIGN_WORKFLOW_STEP_IN`); `S4 → Worker` (`DESIGN_EXECUTED_BY`), `S5 → EvidenceReceipt` (`DESIGN_EVIDENCED_BY`), `S6 → ProductRelease` (`DESIGN_RELEASED_BY`);
  - the live Container `aios:container:cnt_ac9da952e2f2` → RepoContainer (`DESIGN_PLAYS_ROLE`, candidate role only; `aios.container/1` still lacks kind/parent/members).
- **Build:** `b_699e196f8a3e96a7`, content digest `89cc5338a86eac47a8e52b7abc166a39ea7293982b90e4ffccd32d4ccb9d2788`, **628 nodes, 1,470 edges**, parity **pass**, integrity **8/8** (`containers.loop-shape` pass). Statuses: VERIFIED 132, UNVERIFIED 297, source-only 188, DESIGN 11. `containerLoop` counts: 9 loop entities, 39 DESIGN edges, 9 stages, 9 gates, 1 live Container, **0 runtime bindings**.
- **New gap `container.loop.design-only`:** the container topology across the pipeline is DESIGN-only. No observed container kind/parent/members, Worker/Delegation record or ExecutionEvent exists yet to bind a FlowGate change/task/receipt ID to a Container. `flowgate.runtime-binding`, `aios.execution-events-absent`, `aios.guard-denials-unpersisted` and `aios.runtime-split` are unchanged. End-to-end container binding is **not** claimed.
- **Tests:** governance-graph suite 5/5 with new assertions for the loop nodes, `DESIGN_WORKFLOW_IN`/`DESIGN_EXECUTED_BY`, Super→Repo→release, ExecutionEvent→EvidenceReceipt and the `container.loop.design-only` gap.

## 10. Update — Container artifact evolution and gate semantics (build `b_350d9e58fdc11887`)

Owner direction [2026-12-30-container-artifact-evolution.md](../decisions/2026-12-30-container-artifact-evolution.md) (D-CONTAINER-19..24): record the Container as a versioned artifact evolved through the pipeline; each pipeline step's gate is what is required to produce the outcome and validate it. Implemented:

- **Artifact model (`lib/container-artifact.js`):** `aios.container-artifact/1` immutable revisions in an append-only local ledger (`$DSH_HOME/aios/container-artifacts.jsonl`), digest over the record plus `previousDigest` chain, `verifyArtifacts` fail-closed. Each revision records the observed `aios.container/1` snapshot, the FlowGate stage/change/ledger head, the candidate shape role (`repo-container` → `aios:design:repo-container`), evidence refs with hashes, and the gate block.
- **Gate semantics (`settings/container-artifact-pipeline.json`):** nine pipeline steps (roadmap/GR, S0/G0, S1/G1, S2/G2, S3/G3, S4/G4+TG, S5/G5, S6/G6, archived). Each step defines the **outcome**, what is **required to produce it** (`required[]`), what **validation** proves it (`validation[]` + FlowGate check ids and owner approval where human). Each revision records `gate: { id, label, approval, outcome, required, validation, checks, status, validated, validationEvidence }`. Gate status comes only from observed FlowGate state; `validated` is false until observed validation evidence exists.
- **CLI (`scripts/container-artifact.mjs`):** `record`, `list`, `verify`; keyless; appends a new revision only when the observed material fingerprint changes (or `--force`); default store `$DSH_HOME/aios/container-artifacts.jsonl`.
- **First real revision r1:** container `cnt_ac9da952e2f2` (observed record revision 3, active, repo workspace, docs `null`, five connections, one attached session) at stage `S0` pending, gate `G0` pending, role `repo-container` candidate, digest `9155d8b900937b3a3eb92b614e40e67d4835e021c3e476b40cceb102ae2e386e`; evidence `aios_containers.json#containers/cnt_ac9da952e2f2`, `.flowgate/state/ledger.jsonl#seq=1`, `.flowgate/project.md`, `.flowgate/config.yaml`. G0 requirements recorded (change record/title/contract/levels + change dir and S0 artifacts; validation g0.*); `validated:false`, `validationEvidence:[]`.
- **Graph ingestion:** `ContainerArtifactRevision` node (VERIFIED observed record; digest in `content_hash`) and edges `HAS_ARTIFACT_REVISION` (live Container → r1), `RECORDED_AT_STAGE` (r1 → `flowgate:stage:S0`), `IN_PIPELINE_PROJECT` (r1 → live project), `DESIGN_EVALUATED_AT_GATE` (r1 → `flowgate:gate:G0`, design), `DESIGN_MAPS_TO_ROLE` (r1 → `aios:design:repo-container`, design). Builder verifies artifact digests/chain fail-closed; `containers.artifact-revisions` integrity check passes.
- **Current build:** `b_350d9e58fdc11887`, content digest `8de8d624a08d4039fc8df78397e49fc62797469913948b858c99ad119992b898`, **629 nodes, 1,475 edges**, parity **pass**, integrity **9/9**, gaps **17**; `containerArtifacts`: 1 revision, 1 container, latest S0/G0 pending, chain verified. `container.loop.design-only` updated: observed evidence is the baseline artifact revision(s) only; no Worker/Delegation/ExecutionEvent binding yet, runtime bindings 0.
- **Tests:** `test/container-artifact.test.mjs` 4/4 (pipeline gate definitions; artifact revision/gate/role/evidence/digest/chain/tamper; active change moves gate to current stage; store reader) and governance-graph 5/5 with artifact assertions. Full suite **309/309**.
- **Not yet done:** automatic capture on every pipeline transition/container mutation (CLI-triggered for now); observed `validated` evidence (no change/execution yet); actor/worker/delegation/execution-event runtime records; model-credential-dependent agent gating test in the pinned host.

## 11. Update — Agent-level FlowGate test, artifact r2/r3, ledger-chain fix (build `b_045db508474e9b12`)

The owner added a DeepSeek model/API key to the pinned `aios-base` host. Full test record: [aios-flowgate-in-place-2026-12-30.md §6](aios-flowgate-in-place-2026-12-30.md).

- **Enforcement verified:** unplanned write prompt → `R-NO-CHANGE` denial; `flowgate-denial-probe.txt` absent; agent did not bypass. FlowGate live panel shows the repo session.
- **Pipeline verified:** analysis task **A-001** created (`change.created` seq 2); **G0 passed** (`gate.passed` seq 3 with g0.changeDir/title/levels/contract); **S1 entered** (seq 4); G1 human gate pending; `.flowgate/changes/A-001/{proposal,clarify,handoff}.md` + `status.json` exist.
- **Risk/budget enforcement verified:** `budget.exceeded` RK-1 (205,072 > 200,000 low budget) → `R-BUDGET` denials on `read` and `flow_submit_analysis`; owner approved RK-1 (seq 14–15); RK-2 raised at 295,421 (seq 17), owner approved (seq 19–20); A-001 remains active at S1, analysis unsubmitted at capture. No source files modified.
- **Artifact evolution observed:** r1 `S0:pending` (digest `9155d8b9…`) → r2 `S1:active / G1:in-progress` (`0aeb5776…`, recorded 05:01:32Z, ledger seq 16) → r3 same stage (`7f310e4e…`, recorded 05:03:24Z, ledger seq 21). `verify` PASS: 3 revisions, 1 container, digest chain intact. Gate `validated` remains false and `validationEvidence` empty (G0 pass is in FlowGate ledger/status, not yet consumed into the artifact gate block).
- **Graph fix:** FlowGate's ledger `prev` is `sha256(stableJson(previous event incl. mac))`, not the previous mac. The keyless chain check was corrected; the false `flowgate.live-ledger-chain-break` gap is gone; a two-entry chained ledger test was added. HMAC remains unverified (`hmac_verified=0`, builder keyless).
- **Current build:** `b_045db508474e9b12`, content digest `1e3577bf7dd6e4b93e712a454e17b3e5f5ffe9a7cb342850984669602b604df0`, **652 nodes, 1,528 edges**, parity **pass**, integrity **9/9**, gaps **17**. `flowgateLive`: ledger 21 entries, 1 change; `containerArtifacts`: 3 revisions, latest S1/G1 in-progress, chains verified; new live node `flowgate:live:change:A-001` (UNVERIFIED observed), artifact r2/r3 with `EVOLVED_FROM` and stage/gate edges. Container loop remains DESIGN-only; runtime bindings 0.
- **Tests:** governance-graph 5/5 (including two-entry FlowGate ledger chain); full suite to be run before commit.
