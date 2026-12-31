# Container artifact evolution — the Container as a versioned artifact through the pipeline

- **Recorded:** 2026-12-30 (working date; artifact recorded 2026-12-31T04:53:03.382Z).
- **Authority:** human owner (Jason Trindade), owner messages of 2026-12-30:
  > "ok lets proceed with the runtime evidence to fill using the shape of the container. We have to record the container as an artifact that is evolved through the pipeline. Correct?"
  >
  > "and the gate for the pipeline steps becomes whats required to produce the outcome and validate it."
- **Status:** Recorded and first slice implemented. Container artifact schema `aios.container-artifact/1`, append-only local ledger, CLI, pipeline gate definitions, graph projection, tests, and the first real revision r1 are in place. Runtime bindings remain **0**; the agent-level FlowGate test still awaits model credentials in the pinned host.
- **Related:** [container-completed loop](2026-12-30-container-completed-agent-loop.md); [FlowGate in place](2026-12-30-flowgate-in-place-owner-direction.md); [container first-class](2026-12-30-container-first-class.md); [Super Container](2026-12-30-super-container-product-bundle.md); [governance graph evidence](../audits/aios-governance-graph-mvp-2026-12-30.md); [FlowGate in-place evidence](../audits/aios-flowgate-in-place-2026-12-30.md); Watchdog `UPD-2026-12-30-P22-03`.

## Decisions (D-CONTAINER-19..24)

| ID | Decision |
|---|---|
| D-CONTAINER-19 | **The Container is recorded as a first-class, versioned artifact.** `aios_containers` remains the live mutable source (`aios.container/1`, revision increments in place). Immutable snapshots are recorded as `aios.container-artifact/1` revisions in an append-only local ledger (`$DSH_HOME/aios/container-artifacts.jsonl`), each with a digest and `previousDigest` chain. Revisions are never rewritten; a new observation appends a new revision. |
| D-CONTAINER-20 | **Each revision records the pipeline point, the shape role and observed evidence.** A revision carries stage/stageLabel/stageStatus (FlowGate), the FlowGate project/change/ledger head, the candidate role in the container loop shape (RepoContainer via `aios:design:repo-container`; candidate because `aios.container/1` still lacks kind/parent/members), the observed container record, and evidence refs with hashes. No secrets; no key read; no fabricated runtime facts. |
| D-CONTAINER-21 | **A gate is what is required to produce the outcome and validate it.** `settings/container-artifact-pipeline.json` defines per pipeline step: the outcome, what is required to produce it, what validation proves it (FlowGate gate/checks and owner approval where human), and the FlowGate gate/approval. Every artifact revision records its `gate` block: gate id, label, approval, outcome, required[], validation[], checks[], the observed gate status and `validated`/`validationEvidence`. A gate is not a ceremonial checkpoint: it passes only when the outcome exists and the validation evidence is present. |
| D-CONTAINER-22 | **Pipeline steps and gates stay aligned with FlowGate (process definition) and the container loop (runtime authority).** FlowGate owns stages/gates/checks (pinned source); the container artifact revision records the observed pipeline point and the gate requirements for that step. FlowGate static nodes remain `source-only`; the artifact revision is observed runtime evidence; role/gate mappings are `confidence: design`. |
| D-CONTAINER-23 | **The graph projects artifact revisions read-only.** `ContainerArtifactRevision` nodes and edges: `HAS_ARTIFACT_REVISION` (live Container → revision), `EVOLVED_FROM` (rN → rN-1), `RECORDED_AT_STAGE`, `IN_PIPELINE_PROJECT`, `DESIGN_EVALUATED_AT_GATE` (design), `DESIGN_MAPS_TO_ROLE` (design). The builder verifies every digest and the revision chain fail-closed. |
| D-CONTAINER-24 | **Honest boundary.** No automatic capture on every container mutation yet (the CLI records a revision; a hook/step trigger is next). Gate validation evidence is empty for the baseline because no change/execution exists yet. Container loop topology remains DESIGN-only; `Worker`, `Delegation`, `ExecutionEvent` runtime records and guard-denial persistence do not exist yet; runtime bindings stay 0 until observed execution events link FlowGate change/task/receipt IDs to containers. |

## First recorded revision (r1)

Recorded by `node scripts/container-artifact.mjs record` from the live stores; verified by `verify` (PASS) and ingested by the graph:

- **Container:** `cnt_ac9da952e2f2` ("Containers"), observed `aios.container/1` **record revision 3**, status active, owner `usr_8f9d670ab08e088a`, repo root this workspace, connections cloudflare/identity/microsoft_learn/watchdog/board, docs `null`, one attached session.
- **Pipeline point:** stage `S0` (Scoping), `stageStatus: pending` — FlowGate is initialized (`flow.init` seq 1, ledger head `f31b62e1…`) and no change has started. `flowgate.changeId: null`, `flowgate.changes: []`.
- **Gate:** `G0` Kickoff (auto); status **pending**, `validated: false`, `validationEvidence: []`. Recorded requirements for the outcome: change created from the requested outcome; title, contract and complexity/risk levels set; change directory and S0 artifacts (`proposal.md`, `status.json`) exist. Validation: G0 checks `g0.changeDir`, `g0.title`, `g0.contract`, `g0.levels`.
- **Role:** `repo-container` (candidate) → `aios:design:repo-container` from the DESIGN loop shape.
- **Evidence (hashes recorded):** `aios_containers.json#containers/cnt_ac9da952e2f2`; `.flowgate/state/ledger.jsonl#seq=1`; `.flowgate/project.md`; `.flowgate/config.yaml`.
- **Artifact:** `ctrart_cnt_ac9da952e2f2` r1, digest `9155d8b900937b3a3eb92b614e40e67d4835e021c3e476b40cceb102ae2e386e`, `previousDigest: null`.
- **Graph build:** `b_350d9e58fdc11887` — 629 nodes, 1,475 edges, parity pass, integrity **9/9**, gaps 17; `containerArtifacts`: 1 revision, 1 container, latest S0/G0 pending, chain verified.

## How evolution works

1. Runtime state changes (e.g. FlowGate advances stage / starts a change, Container resources or membership change, execution evidence appears).
2. Run `node scripts/container-artifact.mjs record`; if the material fingerprint (observed container + FlowGate point + gate/pipeline + evidence) changed, a new revision `rN+1` is appended with `previousDigest`.
3. Verification: `node scripts/container-artifact.mjs verify` checks schema, per-record digest and revision/previousDigest chain.
4. Rebuild the graph; the new revision is projected with `EVOLVED_FROM` to the prior revision, the observed stage and gate, and the shape role. Missing/ broken chains fail the graph build closed.

The CLI is keyless and reads only `aios_containers.json` and `.flowgate/config.yaml`, `project.md`, `state/ledger.jsonl`, `changes/*/status.json`. The builder never reads the ledger key.

## Next steps

- Add automatic revision recording at pipeline transitions (FlowGate gate/change events, container mutations) and carry FlowGate change/task/receipt IDs as they appear.
- Populate `validated`/`validationEvidence` only from observed evidence (FlowGate gate results, `flow_verify` receipts, review records, execution events); do not set validated from inference.
- Extend `aios.container/1` with kind/parent/members so roles become observed rather than candidate; implement Worker/Delegation/ExecutionEvent records and guard-denial persistence so the loop shape gets runtime bindings.
- Run the agent-level FlowGate test once model access is available in the pinned host (unplanned-write denial, change lifecycle, G1/G3/G6, receipts); then record r2+ at each step.
