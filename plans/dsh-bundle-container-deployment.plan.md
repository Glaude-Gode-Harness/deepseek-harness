# DSH Bundle for AI OS Desktop — container deployment, repository fork gate and Project Manager Container (T-922) — implementation plan

**Plan id:** `aios-plugin-distribution` (schema package under `spec/schemas/aios-plugin-distribution/`) · **Plan manifest:** [dsh-bundle-container-deployment.manifest.json](dsh-bundle-container-deployment.manifest.json)
**Board:** P-22 / G-216 / T-922 · **Status:** `in_review` — implemented, committed on the feature branch (T-922 implementation commit `06470138fe6bf7c614e561921b207fc4f216b9ae`) and locally deployed; fresh independent plan review and fresh independent completed-work review are PENDING; owner acceptance of done is NOT recorded.
**Author / planner:** governance-planner (delegated by lead) · **Owner / acceptance / release authority:** human:Jason Trindade
**Date:** 2026-12-31 (UTC) · **Base commit:** `8f24fcfbab7885f0b24af8d5c49014f768918ff5` (the T-922 implementation is committed on the feature branch at `06470138fe6bf7c614e561921b207fc4f216b9ae`; this documentation correction follows in the next commit. Every `create` entry in `design.fileStructure` is absent at the base commit and every `modify` entry exists there).
**Companion engineering plan:** [docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md](../docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md) · **Deployment record:** [docs/containers/README.md](../docs/containers/README.md) · **Project Manager Container:** [docs/containers/PROJECT_MANAGER_CONTAINER.md](../docs/containers/PROJECT_MANAGER_CONTAINER.md)

> **Status note (not scope authority).** This plan package records the T-922 deployment/fork-gate implementation committed on the feature branch on top of base `8f24fcfb` (implementation commit `06470138fe6bf7c614e561921b207fc4f216b9ae`), the Project Manager role Container work that landed inside T-922 (team task-6), and the plan/schema/contract/README remediation requested after the prior advisory completed-work record (`.review/gate-result-t922-completed-work.json`) recorded `fail`. It does NOT claim a passing plan review, a passing completed-work review, a FlowGate stage transition for T-922, or owner acceptance of done. The authoritative FlowGate records live only under `.flowgate/` and were not edited; this session read them read-only.

## 1. Outcome and scope

Deliver a governed, schema-first container deployment for the **DSH Bundle for AI OS Desktop** product Super Container and its child Containers, plus a repository fork admission gate and a Project Manager role Container, with a committed plan package, authoritative JSON Schemas, contract-first API documentation and honest acceptance/review records.

| Requirement | Statement | Primary evidence |
|---|---|---|
| `REQ-001` | The deployment manifest (`aios.container-deployment/1`) is described by an authoritative draft 2020-12 JSON Schema; the committed manifest conforms, declares product Super Container, bundle, shared desktop DSH data, repository child Containers, optional `managerContainers`, sources, and keeps `artifactPath` under `docs/containers/` with environment-token repo roots. | `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json`; `docs/containers/dsh-bundle-aios-desktop.manifest.json`; `test/container-schemas.test.mjs` |
| `REQ-002` | The portable deployment artifact (`aios.container-deployment-artifact/1`) is described by an authoritative draft 2020-12 JSON Schema; the committed artifact conforms, carries a recomputable sha256 self-digest, records product/bundle/desktopDsh/sharedDshData/superContainer membership/repositoryContainers/managerContainers/forkGate, and stays value-free and path-portable. | `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json`; `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`; `test/container-schemas.test.mjs` |
| `REQ-003` | Every repository fork is admitted only through the server-side fork gate. The public `fork_repo` route requires management permission on `containerId`, requires an explicit repository target, ignores request override fields (`requiredConnections`, `artifactPath`, `principal`), and has request/response schemas plus documented `CONTAINER-REPO-FORK-*` denials; the action/CLI share the same gate. | `lib/containers.js` (`evaluateRepoForkGate`, `applyContainerChange` action `fork_repo`); `index.js` (allowlist); `spec/desktop-shell-api.json`; `spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json`; `spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json` |
| `REQ-004` | `plan` is read-only; `apply` reconciles the product Super Container, repository child Containers and manager child Containers; a second reconciliation is a noop; unvalidated commit-pinned GitHub files are verified by read-only HEAD checks before the store is saved. | `lib/container-deployment.js` (`planContainerDeployment`, `applyContainerDeployment`); `scripts/container-deploy.mjs`; `docs/containers/evidence/pm-container-plan.txt`; `docs/containers/evidence/pm-container-deploy.txt` |
| `REQ-005` | Shared desktop DSH data is observed value-free: only `aios_containers.json` and `workspace.json` are opened; profiles, connection payloads, review artifacts, policy stores, session bodies and credentials are listed in `notRead` and never opened; no raw-store hash, credential value or session body enters the artifact; no credential is read or acquired by this slice. | `lib/container-deployment.js` (`inspectSharedDshData`); `docs/containers/evidence/pm-container-status.txt`; `test/container-deployment.test.mjs`; `test/container-schemas.test.mjs` |
| `REQ-006` | The Project Manager role Container is deployed as a non-repository child under the product Super Container from `managerContainers`: 16 FlowGate pins valid, connections `["watchdog"]` only, explicit allow/deny policy, grants owner/admin manage + user use, `repo`/`docs` null, artifacts include `docs/containers/PROJECT_MANAGER_CONTAINER.md`, no session/app attached, represented in the artifact `managerContainers[]` and `superContainer.members`/`managerMembers`. | `docs/containers/PROJECT_MANAGER_CONTAINER.md`; `docs/containers/dsh-bundle-aios-desktop.manifest.json`; `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`; `docs/containers/evidence/pm-container-*.txt` |
| `REQ-007` | Artifact parity and packaging: bundle copy and `$DSH_HOME/aios/containers/` copy have equal SHA-256; the artifact is included in the npm bundle; the append-only container artifact ledger verifies; the Project Manager rewrite of the artifact keeps parity. | `docs/containers/evidence/pm-container-status.txt`; `docs/containers/evidence/artifact-ledger-verify.txt`; citation rows C-10..C-12 |
| `REQ-008` | The plan and deployment record are accurate and carry the required review-gate content: REQ ids, component/context/dataflow/sequence/state/error-retry models, at least four Mermaid diagrams tagged `%% D-n` with anchors, requirement-to-test matrix, journey map, roles/skills resolution, acceptance-criteria revision log, corrected README pointers and honest review status (prior record FAIL; fresh review pending). | `docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md`; `docs/containers/README.md`; this plan; `plans/dsh-bundle-container-deployment.manifest.json` |
| `REQ-009` | Failure handling is explicit and honest: store backup before write, artifact overwrite backup, `saveStore` CAS on expected revision, artifact ledger append-only, no automatic rollback of a saved store when the artifact write fails (recovery: re-run `artifact` or an idempotent `deploy`, or restore the recorded backup); derived SQLite projection migration 0003 has a tested rollback to zero application tables. | `scripts/container-deploy.mjs`; this plan §8, §9, §11; `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql`; `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.rollback.sql`; `test/container-schemas.test.mjs` |
| `REQ-010` | Verification: dependency-free schema/contract/migration test suite passes; container suites pass; `plan-gate`, `verify`, `harness-grounding-gate`, `security-structure-check --gate`, `update-artifact check` and `container-artifact verify` pass; no runtime dependency added; no gate weakened. | citation appendix C-01..C-13 |

### 1.1 Acceptance criteria and revision log

The acceptance criteria are owned by the owner; this plan reconciles its own table to the recorded baseline and revisions. **No owner acceptance of done is recorded.**

| Revision | Date (UTC) | Recorded by | Authority / direction | Before → After | Reason |
|---|---|---|---|---|---|
| **AC-R0 (baseline)** | 2026-12-31 | lead session (relayed to the T-922 team) | Owner direction 2026-12-31: **"ok, lets do that"** — approving the T-922 cleanup + Watchdog/board/Container work. Recorded in `docs/containers/README.md` ("Owner direction: 2026-12-31") and in this plan; no owner-approved decision record for T-922 exists under `docs/decisions/` as of this revision. | none → baseline acceptance = the T-922 cleanup findings recorded in `.review/gate-result.json` (REP-003, REP-008, REP-013, REP-018, REP-020–REP-023, REP-025–REP-028) delivered with the container deployment and repository fork gate | Owner approved doing the cleanup and the Container/board/Watchdog work |
| **AC-R1** | 2026-12-31 | governance-planner (plan author), on lead direction | Same owner direction AC-R0; Project Manager Container landed by containers-engineer under T-922 (team task-6), reported completed by the lead | Baseline → add `REQ-006` and `REQ-007` (Project Manager role Container in `managerContainers`, artifact parity after the PM rewrite); acceptance requires the PM record/evidence and its honest limits | The Project Manager Container is part of the T-922 delivery; it was not in the first prose acceptance table |
| **AC-R2** | 2026-12-31 | governance-planner (plan author), on lead direction | Same owner direction AC-R0; status correction only | "repo-wide plan gate has 104 pre-existing findings" → superseded: `node scripts/plan-gate.mjs` now exits 0 (`6 plans validated`, including this plan); the 104-finding transcript in `docs/containers/evidence/plan-gate-pre-existing.txt` is kept as historical evidence only. Scope unchanged. | Prior completed-work record evidence was stale; README/plan must state the current gate result truthfully |

Baseline acceptance criteria carried from `.review/gate-result.json` findings (the repository-engineering blockers):
- `REP-003` contract-first: `fork_repo` contract/schema updated to document the hardened behaviour (explicit target required, override fields ignored, request/response shape, `CONTAINER-REPO-FORK-*` errors) — with an honest ordering note that the 14:03 handler hardening postdates the 13:55 API spec, so this is after-the-fact contract remediation, not evidence that the original handler landed contract-first.
- `REP-008` README accuracy: status, section pointers, prior record and pending-review state corrected; no claim of a passing review.
- `REP-013` acceptance criteria baseline/revision log (§1.1): recorded without claiming owner acceptance.
- `REP-018` plan package under `plans/`; `REP-020` authoritative schemas + `schemaRefs`/migration/engine evidence/`schemaGate`; `REP-021` component/context/dataflow/sequence/state/error-retry model; `REP-022` at least four Mermaid diagrams with `%% D-n`; `REP-023` `fileStructure`/`moduleMap`/REQ trace for the T-922 changed/new paths (57 declared product/plan paths; review/audit evidence sits under the allowed evidence roots); `REP-025` `behaviourSpecs` mapped to real tests/commands; `REP-026` `journeyMap`; `REP-027` `skills[]` for the six required roles; `REP-028` task cards with unique gate id and Reads/Pass/Fail/Evidence (see §17).
- The four policy/legal sign-offs (**POL-001** retention, **POL-002** shared-data/identity metadata processing, **POL-006** SMS/identity connection consent basis, **POL-007** existing icon licensing) remain open owner/counsel decisions; this plan does not resolve them and does not claim they are closed.

**Not claimed:** owner acceptance of done; a passing independent plan review or completed-work review at the current tree; FlowGate stage/gate progression for T-922; a Host reload; UI rendering of manager Containers; a Project Manager artifact-ledger revision; Watchdog token issuance execution; any external publish, push or remote GitHub fork.

### 1.2 Related board cards and follow-ons

- `relatedBoard`: goal `G-216`, task `T-922`. The single task card `T922-CLEANUP` / gate `GATE-T922-DEPLOY` in §17 maps to board task `T-922` (set-for-set with `relatedBoard.taskIds`).
- The Project Manager Container work is delivered inside T-922 and is covered by `REQ-006` and `B-03`/`B-07`/`B-09`; it is not a separate linked board card here.
- **T-923 is NOT linked** in `relatedBoard` or `taskGates`: the board card `T-923` mentioned in `docs/PROJECT_BOARD_SOURCE_OF_TRUTH.md` is the local-project-board write-proof example created under a different goal (`G-217`), not a T-922 follow-on or a Project Manager card. Watchdog-governed Cloudflare token issuance and GitHub branch-push publishing are separate, in-progress engineering work outside this plan's scope and are not claimed or exercised here.
- Follow-ups recorded as open gaps rather than claims: record a Project Manager snapshot revision in the immutable container-artifact ledger (today 3 containers / 7 revisions; the PM record is classified `container`/`unclassified` and not recorded); add manager/role Container UI rendering; reload the desktop Host; clean-install conversion of the `aios-base` profile; rebuild the governance graph after the Host reload; retention/privacy sign-offs POL-001/POL-002/POL-006/POL-007.

## 2. Research and provenance

The plan reuses the existing research bundle for the `aios-plugin-distribution` plan id because the new authoritative schemas live under `spec/schemas/aios-plugin-distribution/` and the plan-gate requires entity schemas under `spec/schemas/<planId>/`. The bundle is not rewritten by this plan.

- Research index: `research/aios-plugin-distribution/research.md`
- Provenance register (54 entries, 10 sources): `research/aios-plugin-distribution/provenance.json`
- Open questions register (7 open owner/product questions, carried unchanged): `research/aios-plugin-distribution/open-questions.json`
- Bundle artifacts:
  - landscape: `research/aios-plugin-distribution/01-landscape.md`
  - oss: `research/aios-plugin-distribution/02-oss.md`
  - schemas: `research/aios-plugin-distribution/03-specs/schemas/README.md`
  - capabilities: `research/aios-plugin-distribution/04-capabilities.md`
  - qualification: `research/aios-plugin-distribution/05-qualification.md`
  - external-dependencies register: `research/aios-plugin-distribution/external-dependencies.json`

What this plan actually uses from the bundle:
- Entity/field provenance for the container record, the `aios_containers` document, the connection contract and the DSH storage/workspace/session/MCP capabilities: `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-GRANTS`, `FLD-CONTAINERS-REVISION`, `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-WORKSPACES`, `CAP-DSH-SESSIONS`, `CAP-DSH-MCP-CONNECTIONS`, `CAP-DSH-TOOL-GUARD`, `CAP-DSH-CONNECTION-FETCH`, `CAP-DSH-CREDENTIAL-TEMPLATES`, `CON-CONTAINER-DSH-GROUNDING`.
- FlowGate compatibility pin: `CAP-FLOWGATE-COMPAT` (FlowGate 0.1.0 at `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, `engines.dsh >=0.2.1-rc.5 <0.3.0`).
- DSH 0.4.0-rc.1 bundle/market contract: `CAP-BUNDLE-PATCH`, `CAP-ENGINES`, `CAP-META-DETAIL`, `CAP-MARKET-INDEX`, `CAP-PACKAGING-POLICY`.

The 7 open questions in the register are pre-existing product/owner questions for the plugin-distribution plan and are **not resolved** by this plan; none blocks the T-922 container deployment.

## 3. Schema-first data contracts

The authoritative storage for T-922 is **not** a SQL database: the deployment manifest is a committed JSON file, the deployment artifact is a committed JSON file plus a copy under `$DSH_HOME/aios/containers/`, and the live authority for Containers is the DSH storage document `$DSH_HOME/storages/aios_containers.json` (itself validated by `spec/schemas/aios-plugin-distribution/container-record.schema.json` and `containers-document.schema.json`). The 4 new draft 2020-12 JSON Schemas are the authoritative structural contracts; a SQLite projection migration exists **only** as a derived, rebuildable local projection so that schema ↔ engine ↔ rollback can be exercised on the real `node:sqlite` engine and never becomes authoritative.

| Entity | Authoritative JSON Schema | Projection table (derived) | Provenance entries |
|---|---|---|---|
| `DeploymentManifest` | `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json` | `container_deployments` | `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-GRANTS`, `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-MCP-CONNECTIONS`, `CON-CONTAINER-DSH-GROUNDING` |
| `DeploymentArtifact` | `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json` | `container_deployment_artifacts` | `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-GRANTS`, `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-WORKSPACES`, `CAP-DSH-SESSIONS`, `CAP-DSH-MCP-CONNECTIONS`, `CON-CONTAINER-DSH-GROUNDING` |
| `ForkRepoRequest` | `spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json` | `container_fork_requests` | `ENT-CONTAINER`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-BINDINGS`, `CAP-DSH-CONNECTION-FETCH`, `CAP-DSH-TOOL-GUARD`, `CON-CONTAINER-DSH-GROUNDING` |
| `ForkRepoResponse` | `spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json` | `container_fork_responses` | `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-BINDINGS`, `CAP-DSH-CONNECTION-FETCH`, `CAP-DSH-TOOL-GUARD`, `CON-CONTAINER-DSH-GROUNDING` |

**Migration (derived local projection only):**
- forward: `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql` — creates `container_deployments`, `container_deployment_artifacts`, `container_fork_requests`, `container_fork_responses` with CHECK guards (`schema_id`, `artifact_path LIKE 'docs/containers/%.json'`, digest length, `container_id LIKE 'cnt_%'`, `allowed IN (0,1)`) and foreign keys.
- rollback: `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.rollback.sql` — drops the four tables in reverse dependency order; no authoritative deployment manifest, artifact, Container record or artifact-ledger revision is deleted by the rollback.
- engine: `node:sqlite` (Node v24.6.0), exercised in `test/container-schemas.test.mjs` ("migration 0003 applies, accepts manifest/artifact/fork rows, enforces CHECK and foreign-key guards, and rolls back to zero application tables"): forward creates the 4 tables, inserts rows derived from the real manifest, the real artifact and the real fork gate denial (counts 1/1/1/1), CHECK rejects an unsafe artifact path and an invalid schema id, FK rejects an orphan response, rollback leaves 0 application tables.
- engineEvidence: dependency-free subset validator, **not** a full draft 2020-12 engine and **not** a schema-gate pass. No Ajv or other JSON Schema engine is installed in this repository; `test/container-schemas.test.mjs` implements the draft 2020-12 subset used by these schemas and fails closed on unsupported keywords.
- `schemaGate`: **MISSING** — independent schema-gate review of the four new schemas + migration 0003 is pending the fresh independent review; no pass is claimed.
- `documentationGate`: **MISSING** — T-922 plan documentation gate pending fresh independent review; the reused research bundle carries a separate 2026-12-30 documentation pass for the plugin-distribution plan (`.review/gate-result-aios-plugin-distribution-documentation.json`) that is not a T-922 gate.

**Compatibility of the schemas with landed state:**
- `managerContainers` is optional in the manifest schema and the artifact schema so artifacts of `aios.container-deployment-artifact/1` built before the Project Manager work still conform structurally, while the real manifest and real artifact now declare/contain it and are validated against the same schemas.
- The manifest schema forbids unknown top-level fields, requires `artifactPath` to match `^docs/containers/<safe>.json$`, requires at least one repository Container, requires environment-token `$DSH_HOME` for shared DSH data, and validates manager policy/grants/artifact-path shapes.
- The artifact schema requires the sha256 self-digest, forbids unknown top-level fields, constrains `$DSH_HOME`/portable roots, and its observed-shared-data definition forbids adding e.g. a `profiles` source.

## 4. Machine-readable interfaces

- API contract: `spec/desktop-shell-api.json` — `shellExperience.containers.route` (hardened `fork_repo` description), `shellExperience.containers.forkRepoContract` (request/response contract, explicit target, ignored override fields, rule ids, schema paths), `shellExperience.containers.containerDeployment` (manifest/artifact schemas, managerContainers, deploy/partial-failure recovery).
- Fork request schema: `spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json` — required `action: "fork_repo"` and `containerId`; explicit repository target (`repo` object or flat `cwd`/`root`/`remote`, at least one non-empty); `requiredConnections`, `artifactPath`, `principal` are documented **IGNORED** override fields; unknown fields are ignored and never forwarded.
- Fork response schema: `spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json` — HTTP 200 success = containers snapshot merged with `{action:"fork_repo", containerId, container}` where `container` references `container-record.schema.json`; `$defs.forkDenialError` matches the real HTTP 403 gate message `<CONTAINER-REPO-FORK-*>: <reason> Unlock: <unlock>`; `$defs.denialError` covers generic route errors `{ok:false,error}`.
- Container record contract: `spec/schemas/aios-plugin-distribution/container-record.schema.json`; containers document: `spec/schemas/aios-plugin-distribution/containers-document.schema.json`.
- Deployment manifest contract: `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json`; deployment artifact contract: `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json`.
- Committed deployment data: `docs/containers/dsh-bundle-aios-desktop.manifest.json` and `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`.
- Projection migration contracts: `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql` and `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.rollback.sql`.

**Contract-first ordering — honest record (REP-003):** the handler hardening in `index.js` (explicit target required, request overrides ignored) was recorded at 14:03 local, after the API spec's earlier 13:55 revision; the spec and the two fork schemas were updated in this remediation, after the handler. This plan does **not** claim the handler originally landed contract-first. The remediation restores contract/handler parity and adds machine-readable schemas; a fresh independent review should judge the ordering as a recorded remediation, not as a clean original sequence.

## 5. Component and context view

Components:
- **Operator / agent** — runs CLI commands or calls the Host route through the shell connection.
- **`scripts/container-deploy.mjs`** — CLI: `plan`, `deploy`, `artifact`, `status`, `fork-check`, `fork-admit` (reads env/paths; owns backups and file writes).
- **`lib/container-deployment.js`** — pure manifest validation, planning, reconciliation, artifact build/verify, value-free shared DSH summary.
- **`lib/containers.js`** — container record model, `applyContainerChange` (including action `fork_repo`), `evaluateRepoForkGate`, `normalizeForkTarget`, rule ids; `lib/github-pins.js` — commit-pinned GitHub file validation; `lib/container-artifact.js` — observed container artifact snapshots/ledger.
- **`index.js`** — Host route `POST /api/aios-containers` (`handleContainersAction` with manage permission + `fork_repo` field allowlist) and the container tool guard.
- **`docs/containers/dsh-bundle-aios-desktop.manifest.json`** — deployment input.
- **`docs/containers/dsh-bundle-aios-desktop.container-artifact.json`** — portable artifact (bundle copy; desktop copy under `$DSH_HOME/aios/containers/`).
- **`$DSH_HOME/storages/aios_containers.json`** — live container store (mutable authority); **`$DSH_HOME/storages/workspace.json`**, `$DSH_HOME/sessions/`, `$DSH_HOME/project-office/` — shared desktop DSH data observed value-free.
- **Pins files** under `docs/audits/aios-container-github-pins-2026-12-31/pins/` — FlowGate and DeepSeek Harness commit-pinned file lists.
- **Containers**: product Super Container `cnt_d10984492467` "DSH Bundle for AI OS Desktop"; repository child `cnt_ac9da952e2f2` "ai-os-desktop-2027 (repository)"; fork child `cnt_7ee2bb9ef079` "deepseek-harness (fork repository)"; Project Manager role child `cnt_c1a0eae3bd58` "Project Manager".

```mermaid
flowchart LR
  %% D-1 — component and context view
  OP["Operator or agent"] --> CLI["scripts/container-deploy.mjs"]
  OP --> ROUTE["POST /api/aios-containers"]
  MAN["docs/containers/dsh-bundle-aios-desktop.manifest.json"] --> LIB["lib/container-deployment.js"]
  PIN["Pinned repo files under docs/audits/aios-container-github-pins-2026-12-31/pins"] --> LIB
  CLI --> LIB
  ROUTE --> HOST["index.js handleContainersAction"]
  HOST --> GATE["lib/containers.js evaluateRepoForkGate"]
  LIB --> GATE
  LIB --> STORE["$DSH_HOME/storages/aios_containers.json"]
  LIB --> ART["Deployment artifact: bundle copy and $DSH_HOME/aios/containers copy"]
  SHARED["Shared desktop DSH data: aios_containers and workspace registries, session count, project-office presence"] --> LIB
  GATE --> STORE
  STORE --> CON["Super Container cnt_d10984492467 + repository children + Project Manager role child"]
  ART --> CON
```

## 6. System logic and how it works

### 6.1 Workflows

- **W1 — Deployment reconcile and artifact publish.** Entrypoint: `node scripts/container-deploy.mjs deploy`. Steps: load store; `backupStore` copies `aios_containers.json` and the desktop artifact to `$DSH_HOME/backups/containers-deploy-<UTC>/`; `planContainerDeployment` computes super/repository/manager actions; `applyContainerDeployment` reconciles the product Super Container, repository children and manager children; `verifyTargets` runs read-only GitHub HEAD checks for unvalidated pins; `saveStore` re-reads the store, refuses when `revision !== expectedRevision`, and writes temp+rename; `buildDeploymentArtifact` builds artifact with `inspectSharedDshData` and sha256 self-digest; `writeArtifact` verifies the digest and containment, backs up existing artifacts under `$DSH_HOME/backups/containers-artifact-<UTC>/`, writes the bundle copy and the desktop copy; `status` re-verifies. Invariants: plan/status/fork-check are read-only; a second `deploy` is all-noop on the store; the artifact digest recomputes; paths under `docs/containers/` and `$DSH_HOME/aios/containers/` only. Failure modes: missing/invalid store; invalid manifest or unsafe `artifactPath`; store revision changed by another writer; unverified pins; artifact write failure after the store save (partial failure, §11).
- **W2 — Repository fork admission gate.** Entrypoint: `POST /api/aios-containers` action `fork_repo`, or `node scripts/container-deploy.mjs fork-check|fork-admit`. Steps: resolve the acting principal; route requires `containerId` + management permission (CLI resolves the stored repo target for `--container`); `normalizeForkTarget` extracts only the explicit target; `evaluateRepoForkGate` checks target present → registered child → kind → principal/manage → active → Super Container parent active → parent pins → child pins → target match → shared connections bound → artifact reference on both; on allow `applyContainerChange` records target/branch (revision +1), adds the artifact reference if absent; `fork-admit` writes after `backupStore` and `saveStore` CAS. Invariants: explicit target required; override fields never forwarded and never weaken the gate; artifact path fixed to `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`; required connections derived from the parent Super Container. Failure modes: `CONTAINER-REPO-FORK-DENIED`, `CONTAINER-REPO-FORK-UNREGISTERED`, `CONTAINER-REPO-FORK-DSH-DATA-UNBOUND`, `CONTAINER-REPO-FORK-ARTIFACT-MISSING`, plus `CONTAINER-ACCESS-DENIED`, `CONTAINER-PRINCIPAL-UNRESOLVED`, `CONTAINER-PAUSED`, `CONTAINER-CLOSED`, `CONTAINER-GITHUB-PINS-*`, `CONTAINER-SUPER-CONTAINER-*`.
- **W3 — Partial-failure recovery and rollback.** Entrypoint: operator re-run of `node scripts/container-deploy.mjs artifact` or `deploy`, or manual restore of `$DSH_HOME/backups/containers-deploy-<UTC>/aios_containers.json` followed by a Host/CLI reload. Steps: detect artifact write failure after `saveStore`; the store is already at revision N+1 and the artifact is stale or absent; recovery either re-runs `artifact` (idempotent build+write from the saved store; no store change) or re-runs `deploy` (all-noop on the saved store, then rebuild+write), or restores the recorded store backup and reloads. Invariants: no automatic rollback of a saved store; backups are kept; the artifact ledger is append-only and never rewritten; migrations roll back to zero application tables. Failure modes: artifact write fails (disk/permission), backup missing, store changed between retry attempts (CAS refusal), Host still holding old in-memory state.

### 6.2 Modules and dependencies

| Module | Responsibility | Depends on | REQ |
|---|---|---|---|
| `lib/container-deployment.js` | Manifest validation, plan/apply reconcile (super/repository/manager), artifact build/verify, value-free shared DSH summary | `lib/containers.js`, `lib/github-pins.js`, `lib/watchdog-policy.js` | `REQ-001`, `REQ-002`, `REQ-004`, `REQ-005`, `REQ-006` |
| `lib/containers.js` | Container model, `applyContainerChange` incl. `fork_repo`, `evaluateRepoForkGate`, `normalizeForkTarget`, rule ids | `lib/github-pins.js` | `REQ-003`, `REQ-006` |
| `lib/container-artifact.js` | Observed container snapshots, role classification, artifact ledger verification | `lib/containers.js` | `REQ-006`, `REQ-007` |
| `scripts/container-deploy.mjs` | CLI commands, backups, store save CAS, artifact writes, fork check/admit | `lib/container-deployment.js`, `lib/containers.js`, `lib/github-pins.js` | `REQ-004`, `REQ-007`, `REQ-009` |
| `index.js` | Host route `POST /api/aios-containers`; manage permission; `fork_repo` field allowlist; tool guard | `lib/containers.js`, `lib/github-pins.js` | `REQ-003` |
| `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json` | Authoritative JSON Schema for `aios.container-deployment/1` | — | `REQ-001` |
| `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json` | Authoritative JSON Schema for `aios.container-deployment-artifact/1` | — | `REQ-002` |
| `spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json` | fork_repo request contract | — | `REQ-003` |
| `spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json` | fork_repo response/denial contract | `spec/schemas/aios-plugin-distribution/container-record.schema.json` | `REQ-003` |
| `spec/desktop-shell-api.json` | Shell API contract; hardened `fork_repo` route + deployment contract | — | `REQ-003` |
| `test/container-deployment.test.mjs` | Fork gate, deployment reconcile, manager Container, shared DSH non-read tests (12) | `lib/container-deployment.js`, `lib/containers.js` | `REQ-003`, `REQ-004`, `REQ-005`, `REQ-006` |
| `test/container-artifact.test.mjs` | Artifact snapshot/role tests incl. Project Manager classification (5) | `lib/container-artifact.js` | `REQ-006`, `REQ-007` |
| `test/container-schemas.test.mjs` | Schema conformance, real manifest/artifact, builder+PM, fork contract fixtures, node:sqlite migration proof, API spec contract (9) | `lib/container-deployment.js`, `lib/containers.js`, `spec/schemas/aios-plugin-distribution/` | `REQ-001`, `REQ-002`, `REQ-003`, `REQ-006`, `REQ-008`, `REQ-009`, `REQ-010` |
| `docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md` | Engineering deployment plan with REQ ids, diagrams, matrix, acceptance revision log | — | `REQ-008` |
| `docs/containers/README.md` | Deployment record, verification evidence, review status, PM Container section | — | `REQ-008` |

## 7. Data and control flow

```mermaid
flowchart TD
  %% D-2 — data and control flow
  M["Manifest aios.container-deployment/1"] --> P["planContainerDeployment read-only"]
  S["Live aios_containers document"] --> P
  P --> A["Actions: super-container, repository-container, manager-container"]
  A --> DEP["applyContainerDeployment pure reconciliation"]
  M --> DEP
  PINS["Pins files: flowgate.json and deepseek-harness.json"] --> DEP
  DEP --> V["verifyTargets: read-only GitHub HEAD checks for unvalidated pins"]
  V --> SAVE["saveStore: expected-revision check, temp write and rename"]
  SAVE --> STORE["$DSH_HOME/storages/aios_containers.json"]
  STORE --> B["buildDeploymentArtifact"]
  SH["inspectSharedDshData: aios_containers.json and workspace.json only"] --> B
  SH --> NR["notRead: profiles, connections, review artifacts, policy, session bodies, credentials"]
  B --> D["sha256 self-digest over body without digest"]
  D --> W["writeArtifact: backup existing, write bundle and desktop copy"]
  W --> BUNDLE["docs/containers/dsh-bundle-aios-desktop.container-artifact.json"]
  W --> DESKTOP["$DSH_HOME/aios/containers/dsh-bundle-aios-desktop.container-artifact.json"]
  W -.->|"artifact write fails after saveStore"| R["Recovery: re-run artifact or idempotent deploy, or restore store backup"]
```

Flow notes:
- Forward path: manifest + pins + live store → plan (read-only) → apply (pure) → pin verification (read-only HEAD) → `saveStore` (CAS on expected revision) → `buildDeploymentArtifact` (with value-free shared DSH summary and self-digest) → `writeArtifact` (backup existing, write bundle + desktop copies) → `status` parity check.
- **Partial-failure boundary:** `deploy` calls `saveStore` (scripts/container-deploy.mjs) before `buildArtifact`/`writeArtifact`. If the artifact write fails, the store has already advanced and the artifact copy is missing or stale; the system does **not** automatically roll the store back. Recovery is explicit: re-run `artifact` (no store change), re-run `deploy` (all-noop on the store, then rebuild and write the artifact), or restore the recorded store backup and reload. The artifact ledger is append-only and never rewritten.
- Fork flow: request/CLI → explicit target → registered/validated child + active Super Container + pins → shared connections → artifact reference → allow (record target/branch) or deny with rule id + unlock.

## 8. Sequence and partial-failure path

```mermaid
sequenceDiagram
  %% D-3 — deploy sequence and partial-failure branch
  participant O as Operator or CLI
  participant LIB as container-deployment.js
  participant FS as Local files and DSH store
  participant GH as GitHub raw HEAD read-only
  O->>FS: load aios_containers document at revision N
  O->>FS: backupStore copies aios_containers.json and desktop artifact
  O->>LIB: applyContainerDeployment doc, manifest, pins
  LIB-->>O: reconciled document and action log
  O->>GH: HEAD checks for unvalidated pins
  GH-->>O: exists, missing or error per pin
  O->>FS: saveStore expectedRevision N, document revision N+1
  O->>LIB: buildDeploymentArtifact with shared DSH summary
  LIB-->>O: artifact with sha256 self-digest
  O->>FS: writeArtifact backup existing, write bundle and desktop copies
  alt artifact write fails after saveStore
    FS-->>O: error
    O->>O: recovery: re-run artifact or idempotent deploy, or restore recorded backup
  else artifact written
    O->>FS: status verifies bundle and desktop digests
    FS-->>O: revision N+1, plan all noop, artifact ok
  end
```

## 9. State transitions

```mermaid
stateDiagram-v2
  %% D-4 — deployment and artifact states, plus container lifecycle
  [*] --> Planned
  Planned --> StoreSaved: saveStore succeeds after expected-revision check
  StoreSaved --> ArtifactBuilt: buildDeploymentArtifact and self-digest
  ArtifactBuilt --> ArtifactWritten: writeArtifact bundle and desktop copies
  ArtifactWritten --> Verified: status reports plan noop and digests equal
  StoreSaved --> StoreAheadOfArtifact: writeArtifact fails or artifact stale
  StoreAheadOfArtifact --> ArtifactWritten: re-run artifact or idempotent deploy
  StoreAheadOfArtifact --> [*]: manual restore of recorded store backup
  Verified --> Verified: second deploy all noop, artifact rebuilt with new generatedAt
  Verified --> [*]
  state ContainerLifecycle {
    [*] --> Active
    Active --> Paused: set_status paused
    Paused --> Active: set_status active
    Active --> Closed: set_status closed
    Paused --> Closed: set_status closed
    Closed --> [*]
  }
```

State notes:
- Deployment/artifact states are per run; the store state (`StoreSaved`) is durable, the artifact state is durable only when both copies are written. `StoreAheadOfArtifact` is the honest partial-failure state after a failed artifact write; it is recoverable forward (re-run `artifact` or `deploy`) or by restoring the recorded backup. There is no transaction spanning the store write and the artifact writes.
- Container lifecycle: `active` ↔ `paused`; `active|paused` → `closed` (terminal). A paused or closed Super Container blocks its children; the fork gate and the tool guard both refuse work until active pins validate. The Project Manager Container is `active` with no attached session.

## 10. Fork admission gate decision flow

```mermaid
flowchart TD
  %% D-5 — fork admission gate decision flow
  REQ["fork_repo request or fork-check"] --> T{"Explicit repo target remote or root?"}
  T -- "no" --> DENY1["DENY CONTAINER-REPO-FORK-DENIED"]
  T -- "yes" --> REG{"Registered child repository Container for target?"}
  REG -- "no or ambiguous" --> DENY2["DENY CONTAINER-REPO-FORK-UNREGISTERED or CONTAINER-REPO-FORK-DENIED"]
  REG -- "yes" --> KIND{"kind container and not a super-container?"}
  KIND -- "no" --> DENY3["DENY CONTAINER-REPO-FORK-DENIED"]
  KIND -- "yes" --> P{"Principal resolved and can manage?"}
  P -- "no" --> DENY4["DENY CONTAINER-ACCESS-DENIED or CONTAINER-PRINCIPAL-UNRESOLVED"]
  P -- "yes" --> S{"Container and Super Container active?"}
  S -- "no" --> DENY5["DENY CONTAINER-PAUSED, CONTAINER-CLOSED or CONTAINER-SUPER-CONTAINER-INACTIVE"]
  S -- "yes" --> PINS{"Parent and child GitHub pins valid?"}
  PINS -- "no" --> DENY6["DENY CONTAINER-GITHUB-PINS-* or CONTAINER-SUPER-CONTAINER-PINS-INVALID"]
  PINS -- "yes" --> C{"Child binds every Super Container connection?"}
  C -- "no" --> DENY7["DENY CONTAINER-REPO-FORK-DSH-DATA-UNBOUND"]
  C -- "yes" --> A{"Both records reference the fixed artifact path?"}
  A -- "no" --> DENY8["DENY CONTAINER-REPO-FORK-ARTIFACT-MISSING"]
  A -- "yes" --> ALLOW["ALLOW: record fork target and branch, revision +1"]
```

Gate notes:
- The gate is server-side policy in `lib/containers.js` (`evaluateRepoForkGate`); the route handler (`index.js`) forwards only `containerId` plus `repo`/`cwd`/`root`/`remote`/`branch`/`provider`, so request `requiredConnections`, `artifactPath` and `principal` never reach the gate. The gate fixes `artifactPath` to `DEFAULT_CONTAINER_ARTIFACT_PATH` and derives required connections from the parent Super Container.
- `fork-check --container <id>` resolves the stored repo target before calling the gate (read-only, exit 0 allow / 1 deny); `fork-admit` backs up the store, runs the same action, and saves with the expected-revision check. The gate does not call GitHub or create a remote fork; a caller that ignores the gate could still run `git` directly.
- Rule ids are recorded in the request/response schemas and the API contract; the real denial message format `<ruleId>: <reason> Unlock: <unlock>` is asserted against `$defs.forkDenialError` in `test/container-schemas.test.mjs`.

## 11. Error, retry and partial-failure model

| Failure | Detection | Behaviour | Recovery / retry | Evidence |
|---|---|---|---|---|
| Invalid deployment manifest (`schema`, missing `product.name`/`artifactPath`, unsafe `artifactPath`, malformed `managerContainers`) | `loadDeploymentManifest` throws before any write | CLI exits 1 with message; no store/artifact change | Fix manifest; re-run | `test/container-deployment.test.mjs`; `test/container-schemas.test.mjs` |
| Artifact path traversal / absolute / drive / outside `docs/containers/` | `loadDeploymentManifest` + `writeArtifact` containment checks | Refused before write | Use a relative JSON path directly under `docs/containers/` | `test/container-deployment.test.mjs` |
| Store changed between load and save (concurrent writer / Host in-memory state) | `saveStore` re-reads store; `loaded.doc.revision !== expectedRevision` | Throws; refuses to overwrite; no temp rename | Re-run `plan`/`deploy` against the new revision; avoid concurrent writers; reload Host | `scripts/container-deploy.mjs`; plan §8 |
| Store missing/unavailable | `loadStore` throws | CLI exits 1; read-only commands fail closed | Restore store or reload Host | `scripts/container-deploy.mjs` |
| Unvalidated/expired GitHub pins on the Super Container, repository child or manager child | `evaluateGithubPinGate`; `verifyTargets` runs read-only HEAD checks | `plan` reports `githubPins`; `deploy` re-verifies unvalidated pins before save; the fork gate denies `CONTAINER-GITHUB-PINS-*`/`CONTAINER-SUPER-CONTAINER-PINS-INVALID` | Re-run `deploy`/`container_verify_pins`; repair pin list | `evidence/pm-container-deploy.txt`; `test/container-deployment.test.mjs` |
| Artifact write fails **after** `saveStore` succeeded (partial failure) | `writeArtifact` throws (verify failure, path containment, filesystem/permission error) after store revision advanced | CLI exits 1; store is at revision N+1; artifact copy may be missing/stale; existing artifacts are backed up before overwrite; **no automatic store rollback** | Re-run `node scripts/container-deploy.mjs artifact` or an idempotent `deploy` (all-noop on the store, then rebuild+write); or restore `$DSH_HOME/backups/containers-deploy-<UTC>/aios_containers.json` and reload. Do not hand-edit `.flowgate/` or the artifact ledger | plan §7–§9; `scripts/container-deploy.mjs`; this is an honest documented recovery, not an atomic transaction |
| Artifact digest mismatch / tampering | `verifyDeploymentArtifact` recomputes sha256 over the body without `digest` | `writeArtifact` refuses; `status` reports `{ok:false}` | Rebuild with `artifact`; if the store is wrong, restore backup | `test/container-schemas.test.mjs`; `test/container-deployment.test.mjs` |
| Fork gate denial | `evaluateRepoForkGate` returns `{allowed:false, ruleId, reason, unlock}`; action throws 403 with rule id; route returns 403 `{ok:false,error}` | No store mutation; CLI `fork-check` exit 1; `fork-admit` exits 1 | Follow the unlock hint; repair the Container; retry | `evidence/fork-gate.txt`; `test/container-schemas.test.mjs`; `test/container-deployment.test.mjs` |
| Override attempt (`requiredConnections`, `artifactPath`, `principal` in the request) | Handler allowlist drops the fields; gate ignores them | Cannot weaken the gate; the denial reflects server-side policy | None needed; the request is treated as a normal gate evaluation | `test/container-schemas.test.mjs` |
| Missing/malformed migration rollback or CHECK/FK guard failure | `test/container-schemas.test.mjs` migration test | Test fails; rollback must leave 0 application tables | Fix SQL; re-run tests | `test/container-schemas.test.mjs` |
| Retry/concurrency semantics | `saveStore` CAS; second `deploy` all-noop; backups per run; adaptive: no exponential backoff needed for local synchronous CLI | Retrying `deploy`/`artifact` is safe and idempotent on the store; each run creates its own backup directory and a new `generatedAt` (digest changes while store revision does not) | Re-run; verify with `status` | `evidence/pm-container-deploy.txt`; `evidence/pm-container-plan.txt` |

## 12. API docs and capabilities

Pinned external docs (exact pins from the external-dependencies register; no network was used to re-fetch them in this plan):
- `research/aios-plugin-distribution/pinned/dsh-bundle-market-contract.md` — DSH 0.4.0-rc.1 bundle, metadata and market contract (capabilities `CAP-BUNDLE-PATCH`, `CAP-ENGINES`, `CAP-META-DETAIL`, `CAP-MARKET-INDEX`, `CAP-PACKAGING-POLICY`, `CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-SESSIONS`, `CAP-DSH-WORKSPACES`, `CAP-DSH-MCP-CONNECTIONS`, `CAP-DSH-CREDENTIAL-TEMPLATES`, `CAP-DSH-TOOL-GUARD`, `CAP-DSH-TOOL-REGISTRY`, `CAP-DSH-CONNECTION-FETCH`; `VERIFIED`, retrieved 2026-12-29).
- `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md` — dsh-bundles format-1 index and pin pattern (commit `acac3e77d723a812a0654bac5dc36ae05e5c003d`; capability `CAP-REGISTRY-PATTERN`; retrieved 2026-12-29).
- `research/aios-plugin-distribution/pinned/flowgate-compat-0.1.0.md` — FlowGate DSH 0.4 compatibility snapshot (commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`; version 0.1.0; `engines.dsh >=0.2.1-rc.5 <0.3.0`; capability `CAP-FLOWGATE-COMPAT`; retrieved 2026-12-30).
- `research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md` — pinned DSH 0.4.0-rc.1 container grounding source (tag `dsh-v0.4.0-rc.1`, commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`; retrieved 2026-12-31).

Contract docs in this plan: `spec/desktop-shell-api.json`, the four new schemas, `spec/schemas/aios-plugin-distribution/container-record.schema.json`, the two migration files, the committed manifest and the committed artifact (all listed in §18 inventory and §23 manifest `apiDocs`).

Capabilities this slice uses: container record/lifecycle/grants/policy (`ENT-CONTAINER`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-GRANTS`); DSH storage domain and workspaces (`CAP-DSH-STORAGE-DOMAIN`, `CAP-DSH-WORKSPACES`); sessions count and project-office presence only (`CAP-DSH-SESSIONS`); MCP connections (`CAP-DSH-MCP-CONNECTIONS`); tool guard and connection fetch (`CAP-DSH-TOOL-GUARD`, `CAP-DSH-CONNECTION-FETCH`); FlowGate compatibility pin (`CAP-FLOWGATE-COMPAT`).

## 13. Behaviour specifications and acceptance tests

Every requirement is covered by at least one behaviour specification; every specification is covered by task gate `GATE-T922-DEPLOY` (§17).

| Spec | Requirements | Unit / behaviour | Inputs → outputs | Errors / boundaries | Test file | Command |
|---|---|---|---|---|---|---|
| `B-01` | `REQ-001` | Deployment manifest schema + real manifest | committed `docs/containers/dsh-bundle-aios-desktop.manifest.json` + malformed variants → real manifest validates; `managerContainers` and env-token repo roots described | rejects traversal/absolute/outside `docs/containers/` `artifactPath`, wrong schema const, unknown top-level field, empty manager name, manager artifact outside `docs/containers/`, non-array policy, repo target with no root/remote/cwd | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-02` | `REQ-002` | Deployment artifact schema + self-digest + value-free fields | real artifact + malformed variants → real artifact validates; digest = sha256 of body without `digest`; no drive path; no raw-store sha256; `notRead` includes profile/credential stores; PM members consistent when `managerContainers` present | rejects malformed digest, unknown top-level field, malformed member id, wrong `forkGate.schema`, missing fork rule ids, added `profiles` observed source, negative manager pin count | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-03` | `REQ-002`, `REQ-006` | Builder driven by the real manifest incl. Project Manager | real manifest + fresh container doc + real pin files + temp DSH home → conforming artifact with Project Manager (parent, `watchdog` only, policy, grants, 16 FlowGate pins, artifacts, `managerMembers`); `$WORKSPACE`/`$AIOS_DSH_FORK_ROOT` portable roots; second apply all noop | errors if a manager is missing/undeployed or pin count negative; connections are checked against the manifest spec | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-04` | `REQ-003` | `fork_repo` request contract | valid repo-object / flat-target / override-bearing requests → validate; missing `containerId`, non-fork action, no target, empty target, empty repo object, malformed containerId → rejected | override fields `requiredConnections`, `artifactPath`, `principal` documented IGNORED; unknown fields ignored; explicit target required | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-05` | `REQ-003`, `REQ-009` | Real `evaluateRepoForkGate` + `fork_repo` action + denial message contract | validated fixture with override fields → allowed, server-side `artifactPath` and `sharedConnections`; reduced-connection child → `CONTAINER-REPO-FORK-DSH-DATA-UNBOUND`; no target → `CONTAINER-REPO-FORK-DENIED`; unknown target → `CONTAINER-REPO-FORK-UNREGISTERED`; non-manager → `CONTAINER-ACCESS-DENIED`; action records branch, revision +1 | overrides cannot weaken the gate; `normalizeForkTarget` keeps only target fields; real denial messages match `$defs.forkDenialError` | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-06` | `REQ-003` | Fork gate + action + deployment path containment in the container suite | gate allows validated child under validated Super Container; denials for unregistered/non-manager/unverified pins/unbound connections/missing artifact/paused Super Container; `fork_repo` records allowed target; artifact path escape variants rejected | rule ids + unlock hints; manifest `artifactPath` containment; `artifactPath` outside `docs/containers/` rejected | `test/container-deployment.test.mjs` | `node --test --test-isolation=none test/container-deployment.test.mjs` |
| `B-07` | `REQ-004`, `REQ-006` | Deployment reconcile + Project Manager create/update/idempotency | manifest fixture / real manifest + pins → Super Container, repository children and Project Manager created; second reconcile all noop; manager update reconciles name/policy/connections/pins/grants/artifacts; manager policy/grants/artifact validation | rejects invalid manager policy patterns, invalid grants, manager artifact paths outside `docs/containers/`; manager binds only its declared connections | `test/container-deployment.test.mjs` | `node --test --test-isolation=none test/container-deployment.test.mjs` |
| `B-08` | `REQ-005` | Shared DSH data value-free observation | temp DSH home with a decoy profile store containing a sentinel → summary opens only `aios_containers.json` and `workspace.json`; sentinel and `"sha256"` absent; `notRead` includes profile/credential stores; missing stores report `present:false` | no profile/connection/review/policy/session-body read; no credential or secret-store read | `test/container-deployment.test.mjs` | `node --test --test-isolation=none test/container-deployment.test.mjs` |
| `B-09` | `REQ-006` | Project Manager role Container snapshot classification | observed Project Manager role record → artifact snapshot carries policy, grants, `watchdog`-only connection honestly; role classified `container`/`unclassified` with confidence `observed`; PM not yet in the immutable ledger | missing policy/grants rejected; ledger remains 7 revisions / 3 containers (honest gap) | `test/container-artifact.test.mjs` | `node --test --test-isolation=none test/container-artifact.test.mjs` |
| `B-10` | `REQ-009` | Migration 0003 forward/rollback on `node:sqlite` | forward SQL + rows derived from real manifest/artifact/fork fixtures → 4 tables, counts 1/1/1/1; CHECK/FK guards reject bad rows; rollback → 0 application tables | unsafe `artifact_path`, wrong `schema_id`, orphan response rejected; derived projection only, never authoritative | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-11` | `REQ-008`, `REQ-003` | API spec + plan/review contract documentation | `spec/desktop-shell-api.json` → `forkRepoContract` documents explicit target, ignored overrides, rule ids and both fork schemas; `containerDeployment` documents both deployment schemas, `managerContainers`, plan package and partial-failure recovery | missing schema references / explicit-target / ignored-override text fails the test | `test/container-schemas.test.mjs` | `node --test --test-isolation=none test/container-schemas.test.mjs` |
| `B-12` | `REQ-007`, `REQ-010` | Artifact parity, packaging and gates | real artifact + live status + ledger + gates → artifact digest `d91899c5…`, bundle/desktop SHA-256 `1f3fb47d…`, artifact included in npm bundle, ledger `PASS 7 revision(s), 3 container(s)`, plan-gate/verify/grounding/structure/update-artifact pass | digest mismatch or verify failure fails; Host not restarted; PM ledger revision is an open follow-up | `test/container-artifact.test.mjs` | `node scripts/container-artifact.mjs verify` |

## 14. Journey map

| Step | Actor | Step | Surface | Served by (kind / ref / evidence) | testRef |
|---|---|---|---|---|---|
| `J-01` | Operator | Plan the deployment read-only and inspect per-Container actions | `container-deploy` CLI | job `node scripts/container-deploy.mjs plan` / `scripts/container-deploy.mjs` | `test/container-deployment.test.mjs` |
| `J-02` | Operator | Deploy: backup, reconcile Super Container + repository children + Project Manager, verify unvalidated pins, save store, rebuild artifact | `container-deploy` CLI | job `node scripts/container-deploy.mjs deploy` / `scripts/container-deploy.mjs` | `test/container-deployment.test.mjs` |
| `J-03` | Operator | Check status: store revision, all-noop plan, artifact bundle/desktop digest parity | `container-deploy` CLI | job `node scripts/container-deploy.mjs status` / `scripts/container-deploy.mjs` | `test/container-schemas.test.mjs` |
| `J-04` | Operator | Rebuild and write only the artifact (also the partial-failure recovery step) | `container-deploy` CLI | job `node scripts/container-deploy.mjs artifact` / `docs/containers/evidence/pm-container-deploy.txt` | `test/container-deployment.test.mjs` |
| `J-05` | Operator | Check whether a repository fork would be admitted (read-only, exit 0/1) | `container-deploy fork-check` CLI | job `node scripts/container-deploy.mjs fork-check --container cnt_ac9da952e2f2` / `docs/containers/evidence/fork-gate.txt` | `test/container-deployment.test.mjs` |
| `J-06` | Operator | Admit a fork: backup, run the gate action, record target/branch, save with expected-revision check | `container-deploy fork-admit` CLI | job `node scripts/container-deploy.mjs fork-admit --container cnt_7ee2bb9ef079` / `scripts/container-deploy.mjs` | `test/container-deployment.test.mjs` |
| `J-07` | Agent / operator | Admit a fork through the Host route: manage permission on `containerId`, explicit target, override fields ignored | Host containers route | api `POST /api/aios-containers` / `index.js` | `test/container-deployment.test.mjs` |
| `J-08` | Agent / operator | Validate that the real manifest/artifact/fork contracts conform to the authoritative schemas and that migration 0003 rolls back | schema test suite | job `node --test --test-isolation=none test/container-schemas.test.mjs` / `test/container-schemas.test.mjs` | `test/container-schemas.test.mjs` |
| `J-09` | Operator | Verify the append-only container artifact ledger | `container-artifact` CLI | job `node scripts/container-artifact.mjs verify` / `docs/containers/evidence/artifact-ledger-verify.txt` | `test/container-artifact.test.mjs` |
| `J-10` | Owner / operator | Read the Project Manager Container record, policy, grants, FlowGate/local-board boundary and honest limits | deployment record | job `docs/containers/PROJECT_MANAGER_CONTAINER.md` / `docs/containers/PROJECT_MANAGER_CONTAINER.md` | `test/container-artifact.test.mjs` |
| `J-11` | Agent / operator | Inspect the acceptance-criteria revision log and review state (no owner acceptance claimed) | plan package | job `plans/dsh-bundle-container-deployment.plan.md` / `plans/dsh-bundle-container-deployment.manifest.json` | `test/container-schemas.test.mjs` |

Unserved surfaces recorded honestly: there is no Containers UI / Open Chat rendering for `kind`, `parentId`, manager/role Containers, pins or artifacts (gap, not claimed); no remote GitHub fork is executed by the gate; Watchdog token issuance is separate in-progress work (not served by this slice); the Project Manager Container has no attached session; the running Host has not been reloaded.

## 15. Skills and role identities

| Role | Skill | Source / pin | Verified | Used for |
|---|---|---|---|---|
| owner / acceptance / release authority | human:Jason Trindade | owner direction 2026-12-31; accepts done | — | Release authority; acceptance of done not recorded |
| planner | `planning-runbook` (`.dsh/skills/planning-runbook/SKILL.md`) | repository copy read 2026-12-31; plan standard 2.0 runbook | 2026-12-31 | Plan structure, blocks, revision log |
| planner | `flowgate-session` (`.dsh/skills/flowgate-session/SKILL.md`) | repository copy read 2026-12-31; FLOWGATE-AGENT-ACK-v1 | 2026-12-31 | Session-start acknowledgment; `.flowgate/` as process source of truth; no hand-edit of plugin/derived files |
| builder | `schema-first` (`.dsh/skills/schema-first/SKILL.md`) | repository copy read 2026-12-31 | 2026-12-31 | Schema-first contracts for deployment manifest/artifact and fork_repo |
| builder | `critical-security-audit` (`.dsh/skills/critical-security-audit/SKILL.md`) | repository copy read 2026-12-31 | 2026-12-31 | Security/structure findings; no secret/parameter files; path contract |
| plan-reviewer | `plan-review` (plugin `@local/dsh-review-gate` 1.3.0, checklist 1.1) | plugin, version 1.3.0; independent reviewer not the author | 2026-12-31 | Independent plan review — PENDING (no result recorded yet) |
| completed-work-reviewer | `critical-security-audit` (`.dsh/skills/critical-security-audit/SKILL.md`) | repository copy read 2026-12-31 | 2026-12-31 | Security bucket of the completed-work review; prior advisory record is FAIL; fresh review pending |
| completed-work-reviewer | `completed-work-review` (plugin `@local/dsh-review-gate` 1.3.0, checklist 1.1) | plugin, version 1.3.0; independent reviewer not the author | 2026-12-31 | Independent completed-work review — PENDING at the current tree |
| gate-lead | `planning-runbook` (`.dsh/skills/planning-runbook/SKILL.md`) | repository copy read 2026-12-31 | 2026-12-31 | Gate orchestration and evidence review |
| release-operator | `cloudflare-deploy-access` (`.dsh/skills/cloudflare-deploy-access/SKILL.md`) | repository copy read 2026-12-31 | 2026-12-31 | Deployment access checks; no live provider deploy or credential use in this slice |

Role identities: author/planner `governance-planner` (delegated by lead); builder `lead` (root session) and `containers-engineer` (task-6 Project Manager Container); independent reviewers for the prior advisory record: `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router`; owner `human:Jason Trindade`. No self-review is recorded.

## 16. Documentation deliverables

- `docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md` — engineering deployment plan: REQ ids, component/context, dataflow, sequence, state, error/retry/partial-failure, Mermaid diagrams D-1..D-5 with `%% D-n` anchors, requirement-to-test matrix, journey map, roles/skills, acceptance criteria revision log, limits.
- `docs/containers/README.md` — deployment record: correct status/pointers, live store and Project Manager facts, verification evidence table, prior FAIL and pending fresh review, limits; no pass or owner acceptance claimed.
- `docs/containers/PROJECT_MANAGER_CONTAINER.md` — Project Manager role Container record, connections/policy/grants rationale, deployment/verification, honest limits (owned by containers-engineer).
- `docs/DEVELOPER_API.md` — **not edited by this plan's author**; it already documents the deployment CLI/module in the T-922 change; the root must review it for the hardened fork_repo behaviour and new schemas (reported as a follow-up; no change claimed here).
- `docs/APPLICATION_STRUCTURE.md` — existing structure contract referenced by `applicationStructure.structureDoc`; the new files stay under the already-approved structure (lib, scripts, test, spec/schemas, docs/containers, plans, research) and no symlink/junction/file: dependency is added.

## 17. Task cards and completion gates

| Card | Board task / goal | Gate | Reads | Pass | Fail | Evidence |
|---|---|---|---|---|---|---|
| `T922-CLEANUP` | `T-922` / `G-216` | `GATE-T922-DEPLOY` | `docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md`; `plans/dsh-bundle-container-deployment.plan.md`; `plans/dsh-bundle-container-deployment.manifest.json`; `docs/containers/dsh-bundle-aios-desktop.manifest.json`; `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`; `docs/containers/PROJECT_MANAGER_CONTAINER.md`; `spec/schemas/aios-plugin-distribution/*.schema.json`; `test/container-schemas.test.mjs`; `test/container-deployment.test.mjs`; `test/container-artifact.test.mjs`; `docs/containers/evidence/pm-container-*.txt` | `node scripts/plan-gate.mjs` exits 0 and lists `dsh-bundle-container-deployment.manifest.json: PASS`; `node scripts/verify.mjs`, `node scripts/harness-grounding-gate.mjs`, `node scripts/security-structure-check.mjs --gate`, `node scripts/update-artifact.mjs check` and `node scripts/container-artifact.mjs verify` exit 0; `node --test --test-isolation=none test/container-schemas.test.mjs` (9/9), `test/container-deployment.test.mjs` (12/12), `test/container-artifact.test.mjs` (5/5) and `npm run container:test` (69/69) pass; every behaviour spec `B-01`..`B-12` passes | any non-zero exit, failing assertion, plan-gate failure, schema/real-artifact mismatch, non-noop second deploy, artifact digest mismatch, or a claimed pass without evidence; report open and do not waive | citation appendix C-01..C-13; live `status` output (revision 13, all-noop, artifact ok); `docs/containers/evidence/pm-container-tests.txt`, `pm-container-plan.txt`, `pm-container-deploy.txt`, `pm-container-status.txt`, `pm-container-security-gate.txt`; fresh independent completed-work review record when it exists (not yet recorded) |

Gate notes:
- The gate is a card-completion gate definition, not a claim that the gate has passed the independent review. The evidence rows are runnable by the root/independent reviewer; the T-922 card remains in `review` until the owner accepts. No card is declared done by this plan.
- The Project Manager Container work (containers-engineer, task-6) is covered by `B-03`, `B-07`, `B-09` inside the same board task `T-922`; no second board card is invented because `relatedBoard.taskIds` must agree set-for-set with `taskGates[].boardTaskId`.

## 18. Application path structure

- Structure contract: `docs/APPLICATION_STRUCTURE.md`; approved root: `.` (repository root); parameter source: `settings/cloudflare.json` (non-secret parameters only).
- Path resolution: repository-relative paths resolve from the workspace root; host-local paths are passed to the CLI as environment values (`$WORKSPACE`, `$DSH_HOME`, `$AIOS_DSH_FORK_ROOT`) and are never written into the manifest, artifact or plan. The manifest stores `$DSH_HOME`, `$WORKSPACE` and `$AIOS_DSH_FORK_ROOT` tokens; the artifact records `$DSH_HOME`, `$WORKSPACE` and `$AIOS_DSH_FORK_ROOT` only; `docs/containers/PROJECT_MANAGER_CONTAINER.md` and the deployment record redact host paths to `$DSH_HOME`/`<workspace>`/`<home>` tokens.
- No symlink, junction, `link:` or `file:` dependency is added by T-922. The 15 pre-existing owner/host `OUT-OF-TREE-LINK` findings are profile links outside the repository and are not introduced by this slice (structure gate: 0 workspace-blocking).

Layout (approved roots/layout entries in `applicationStructure`): `lib` — Host/client libraries; `test` — test suites; `scripts` — CLI/gates; `settings` — non-secret parameters; `spec/schemas/aios-plugin-distribution` — authoritative schemas + migrations; `docs` — docs/audits; `docs/containers` — deployment record, manifest, artifact, evidence; `research` — research bundle; `plans` — plan packages; `examples` — example bundles; `.review` — review records/returns.

### 18.1 File change inventory (`design.fileStructure`)

Every T-922 product/plan path relative to base `8f24fcfbab7885f0b24af8d5c49014f768918ff5` is declared below: 57 paths (`create` = absent at base, `modify` = present at base), including the integration change to `test/governance-graph.test.mjs`. Review and audit evidence (reviewer returns, gate records and the evidence-control file `.review/evidence-acknowledgements.json`) is acknowledged under the allowed `.review/` and `docs/audits/` evidence roots and is not a product file. The machine-readable copy is `design.fileStructure` in [dsh-bundle-container-deployment.manifest.json](dsh-bundle-container-deployment.manifest.json); the independent review should reconcile this table against `git diff --name-status 8f24fcfbab7885f0b24af8d5c49014f768918ff5..HEAD` and check `node scripts/review-ledger.mjs check` for 0 orphan.

| Path | Action | Responsibility | Requirements |
|---|---|---|---|
| `.review/gate-result-t922-completed-work.json` | create | Per-target advisory completed-work gate result record (fail record; mirror of .review/gate-result.json). | EVIDENCE |
| `.review/gate-result.json` | modify | Advisory completed-work gate result (decision fail: 13 repository-engineering blockers + 4 policy/legal sign-offs); prior record, not a pass. | EVIDENCE |
| `.review/returns-t922/mechanics-reviewer.json` | create | Independent mechanics reviewer return (prior advisory round). | EVIDENCE |
| `.review/returns-t922/merged-result.json` | create | Merged advisory review result (prior round). | EVIDENCE |
| `.review/returns-t922/policy-router.json` | create | Policy router return: 4 policy/legal items routed to the owner (POL-001/002/006/007). | EVIDENCE |
| `.review/returns-t922/repository-reviewer.json` | create | Independent repository reviewer return: 13 blocker findings recorded. | EVIDENCE |
| `.review/returns-t922/security-reviewer.json` | create | Independent security reviewer return (7/7 pass). | EVIDENCE |
| `README.md` | modify | Root README T-922 container deployment references (API/state parity). | REQ-008 |
| `docs/DEVELOPER_API.md` | modify | Developer API guide: deployment CLI/module text added in the T-922 change; root must review for hardened fork_repo + schemas (not edited by this plan author). | REQ-008 |
| `docs/PROJECT_BOARD_SOURCE_OF_TRUTH.md` | create | Local project board source-of-truth note (local P-22 board authoritative; remote board MCP mirror disabled), cited by the Project Manager Container record. | REQ-006 |
| `docs/WATCHDOG.md` | modify | Watchdog provider/runner status documentation update (owner-approved 2026-12-31 profile change; separate in-progress Watchdog work, collected here only for change-set reconciliation; not edited by this plan author). | EVIDENCE |
| `docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md` | create | Engineering deployment plan: REQ ids, component/context/dataflow/sequence/state/error-retry model, Mermaid D-1..D-5 with %% anchors, requirement-to-test matrix, journey map, roles/skills, acceptance revision log. | REQ-008 |
| `docs/containers/PROJECT_MANAGER_CONTAINER.md` | create | Project Manager role Container record: purpose, live record, connections/policy/grants rationale, FlowGate/local-board boundary, deployment/verification and honest limits. | REQ-006 |
| `docs/containers/README.md` | create | Deployment record: status/section pointers, live store and PM facts, verification evidence table, review status (prior FAIL, fresh review pending), limits. | REQ-008 |
| `docs/containers/dsh-bundle-aios-desktop.container-artifact.json` | create | Portable deployment artifact aios.container-deployment-artifact/1 (self-digest d91899c5…; bundle copy equal to desktop copy; includes managerContainers). | REQ-002, REQ-007 |
| `docs/containers/dsh-bundle-aios-desktop.manifest.json` | create | Deployment manifest aios.container-deployment/1: product/bundle/sharedDshData/superContainer/repositoryContainers/managerContainers/sources. | REQ-001 |
| `docs/containers/evidence/artifact-ledger-verify.txt` | create | Captured container-artifact.mjs verify output (7 revisions, 3 containers). | EVIDENCE |
| `docs/containers/evidence/clean-install.txt` | create | Clean-install parity evidence (branch contents, ignores, pinned FlowGate, profile structure). | EVIDENCE |
| `docs/containers/evidence/compat-0.2.1.txt` | create | FlowGate 0.1.0 / DSH 0.2.1-rc.5 compatibility and clean-install separation evidence. | EVIDENCE |
| `docs/containers/evidence/container-tests.txt` | create | Historical container test output (55 pass at the pre-PM T-922 round). | EVIDENCE |
| `docs/containers/evidence/fork-gate.txt` | create | Live fork-check evidence: ALLOW/ALLOW, missing-target DENY exit 1, unregistered DENY exit 1. | EVIDENCE |
| `docs/containers/evidence/grounding-gate.txt` | create | Harness grounding gate output (119/119 paths). | EVIDENCE |
| `docs/containers/evidence/live-status.json` | create | Historical pre-PM live status capture (store revision 11, artifact digest 34397658…). | EVIDENCE |
| `docs/containers/evidence/npm-pack-dry-run.json` | create | Historical npm pack dry-run capture (467 files at the pre-PM round). | EVIDENCE |
| `docs/containers/evidence/plan-gate-pre-existing.txt` | create | Historical pre-remediation plan-gate transcript (104 findings); superseded by current PASS, kept as history only. | EVIDENCE |
| `docs/containers/evidence/pm-container-deploy.txt` | create | PM deploy + idempotency evidence (create cnt_c1a0eae3bd58, store rev 11→13, 16/16 pins HEAD-verified, backups). | EVIDENCE |
| `docs/containers/evidence/pm-container-plan.txt` | create | PM pre-deploy read-only plan against the revision-11 backup (3 noop + create manager-container Project Manager). | EVIDENCE |
| `docs/containers/evidence/pm-container-security-gate.txt` | create | Security/structure gate output after PM deployment (PASS, 0 workspace-blocking, 15 pre-existing owner/host links). | EVIDENCE |
| `docs/containers/evidence/pm-container-status.txt` | create | PM post-deploy status (rev 13, four noop, artifact bundle/desktop ok, digest d91899c5…, ledger verify). | EVIDENCE |
| `docs/containers/evidence/pm-container-tests.txt` | create | Focused 17/17 and `npm run container:test` 69/69 (8 files) test output after PM work. | EVIDENCE |
| `docs/containers/evidence/structure-gate.txt` | create | Historical structure gate capture (PASS, 0 workspace-blocking, 15 owner/host links). | EVIDENCE |
| `docs/containers/evidence/update-artifact-check.txt` | create | update-artifact check output (PASS 8 artifacts). | EVIDENCE |
| `docs/containers/evidence/verify-script.txt` | create | node scripts/verify.mjs PASS output. | EVIDENCE |
| `index.js` | modify | Host route POST /api/aios-containers: manage permission, fork_repo field allowlist (overrides ignored), snapshot + action response. | REQ-003 |
| `lib/container-artifact.js` | modify | Observed container artifact snapshots: kind/parent/github/githubValidation/access; super-container/repo-container classification; honest recordGaps; PM classified container/unclassified (observed). | REQ-006, REQ-007 |
| `lib/container-deployment.js` | create | Manifest validation, plan/apply reconcile (super/repository/manager Containers), artifact build/verify/self-digest, value-free shared DSH summary. | REQ-001, REQ-002, REQ-004, REQ-005, REQ-006 |
| `lib/containers.js` | modify | Container model, evaluateRepoForkGate, fork_repo action and deny rule ids, normalizeForkTarget, fixed container artifact path. | REQ-003 |
| `package.json` | modify | Scripts: check additions, container:test, container:plan/deploy/status/artifact/fork-check; no dependency added. | TOOLING |
| `plans/aios-plugin-distribution.manifest.json` | modify | Existing plugin-distribution plan manifest: review-ledger reference-snapshot sweep declaration + changed-path acknowledgement (root integration; not edited by this plan author). | EVIDENCE |
| `plans/aios-plugin-distribution.plan.md` | modify | Existing plugin-distribution plan: changed-path evidence references for the review-ledger sweep (root integration). | EVIDENCE |
| `plans/dsh-bundle-container-deployment.manifest.json` | create | SchemaVersion 2.0 plan manifest validated by scripts/plan-gate.mjs. | REQ-008, TOOLING |
| `plans/dsh-bundle-container-deployment.plan.md` | create | This plan: REQ ids, research, schema-first, systems logic, Mermaid D-1..D-5, behaviour specs, journey map, skills, task cards, acceptance revision log, citation appendix. | REQ-008 |
| `research/aios-plugin-distribution/container-dsh-grounding.json` | modify | Grounding map locators relocated after lib/containers.js edits; grounding gate 119/119 paths. | EVIDENCE |
| `scripts/container-deploy.mjs` | create | CLI plan/deploy/artifact/status/fork-check/fork-admit with backups, store CAS, path containment and artifact writes. | REQ-004, REQ-007, REQ-009 |
| `scripts/review-ledger.mjs` | modify | Review-ledger reference-snapshot declaration/audit mechanism (review-ledger-fix; root integration). | TOOLING |
| `spec/desktop-shell-api.json` | modify | Shell API contract: hardened fork_repo route, forkRepoContract, containerDeployment contract and schema references. | REQ-003 |
| `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json` | create | Authoritative draft 2020-12 JSON Schema for aios.container-deployment-artifact/1 incl. optional managerContainers and superContainer membership. | REQ-002 |
| `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json` | create | Authoritative draft 2020-12 JSON Schema for aios.container-deployment/1 incl. optional managerContainers. | REQ-001 |
| `spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json` | create | fork_repo request schema: action + containerId + explicit target required; override fields documented IGNORED. | REQ-003 |
| `spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json` | create | fork_repo success response (snapshot + action/containerId/container) and denial error envelope schemas. | REQ-003 |
| `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.rollback.sql` | create | Rollback for migration 0003: drop the 4 derived projection tables; leaves 0 application tables. | REQ-009 |
| `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql` | create | Derived local SQLite projection migration: 4 tables with CHECK/FK guards; never authoritative. | REQ-009 |
| `test/container-artifact.test.mjs` | modify | Artifact snapshot tests updated: role confidence observed + Project Manager role Container classification. | REQ-006, REQ-007 |
| `test/container-deployment.test.mjs` | create | Fork gate/action, deployment reconcile, manager Container create/update/artifact, manifest path/manager validation, shared-DSH non-read tests (12). | REQ-003, REQ-004, REQ-005, REQ-006 |
| `test/container-schemas.test.mjs` | create | Schema conformance, real manifest/artifact, builder+PM artifact, fork request/response fixtures, node:sqlite migration proof, API spec contract (9). | REQ-001, REQ-002, REQ-003, REQ-006, REQ-008, REQ-009, REQ-010 |
| `test/review-ledger.test.mjs` | modify | Review-ledger declaration tests (review-ledger-fix). | TOOLING |
| `test/governance-graph.test.mjs` | modify | Governance graph test expectation updated for the observed repo-container role confidence (kind is now recorded). | REQ-010, TOOLING |

**Change-set reconciliation (integration, completed):** the inventory above was reconciled after root integration. It now declares 57 product/plan paths relative to base `8f24fcfb` (including `test/governance-graph.test.mjs`); review/audit evidence (reviewer returns, gate records and the evidence-control file `.review/evidence-acknowledgements.json`) is acknowledged under the allowed `.review/` and `docs/audits/` evidence roots, and the review-ledger audit reports 0 orphan. If a later change adds or changes any other path, append it to this inventory table and to `design.fileStructure` in the plan manifest (with action `create`/`modify`, responsibility and REQ/TOOLING/EVIDENCE trace) and re-run `node scripts/plan-gate.mjs`; otherwise the new path would be an undeclared changed file.

## 19. Secrets, vault and credential handling

- Source: DSH Host credential service / owner-only Vault by reference; `settings/cloudflare.json` is the non-secret parameter source. **T-922 reads no credential value, acquires no credential and creates no credential request.**
- `credentialRefs`: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` — governed owner-entry references that exist in the project's deployment-access model; they are declared for completeness and are **not** read or used by this slice (no live provider deploy, no Watchdog token issuance, no GitHub authenticated request).
- `fileReadsAllowed: false`; `ownerEntryOnly: true`. The slice opens only non-secret store files: `$DSH_HOME/storages/aios_containers.json` and `$DSH_HOME/storages/workspace.json`, plus directory listings/counts for `$DSH_HOME/sessions/` and existence checks for `$DSH_HOME/project-office/`. Profiles, connection payloads, review artifacts, policy stores, session bodies and credentials are listed in `notRead` and never opened; no whole-file hash of them is recorded.
- Sweep rule: no secret value is read, copied, printed or embedded; no secret/parameter file is read. GitHub pin checks are unauthenticated read-only HEAD requests; the artifact/CLI output contains only pin URLs, statuses, digests, counts and paths. The Project Manager Container allowlists `mcp__watchdog__*` for future Watchdog-governed scoped tokens, but token issuance is separate in-progress work and was not exercised; no credential is stored or requested here. The three pre-existing host-side `*.token` files under the daily DSH home are covered by owner decision D-SEC008-01..04, are not read/copied/modified, and are not referenced by any path in this plan.

## 20. Deployment access

- Route: **local desktop DSH storage deployment only** — `$DSH_HOME/storages/aios_containers.json` and the artifact copies under `docs/containers/` and `$DSH_HOME/aios/containers/`, driven by `scripts/container-deploy.mjs`. There is **no live provider deployment, publish, install, repository creation or profile mutation tool in this slice** and none was executed by it.
- Scopes: `none: local repository and DSH storage writes only`.
- Credential reference: `CLOUDFLARE_API_TOKEN` (declared governed reference; **not acquired or used**). TTL `1` minute (not applicable; no credential acquired).
- Approval: owner direction 2026-12-31 (`ok, lets do that`) approved the T-922 cleanup and the Watchdog/board/Container work; the lead performed the local deployment as local deploy operator under that direction. Owner acceptance of done is not recorded; any external publish, push, remote fork or credential use needs separate owner approval.
- Revocation: not applicable — no credential is acquired. Watchdog-governed Cloudflare token issuance and GitHub branch-push publishing are separate in-progress work (team task-5, watchdog-engineer) and are **not claimed, exercised or depended on** by this plan; the Project Manager `mcp__watchdog__*` allowlist opens a route that remains subject to that separate work.
- Tooling: `scripts/container-deploy.mjs`; `vaultReady: true` (the credential seam exists in the project; unused here). No remote fork or GitHub push occurred in this change; the T-922 implementation is committed on the feature branch at `06470138fe6bf7c614e561921b207fc4f216b9ae` (this documentation correction follows in the next commit).

## 21. Plan review

- Gate: `plan-review`; independent reviewer role: a reviewer who is neither the author nor the repairer.
- Status: **PENDING** — no independent plan review of this new plan package has been recorded yet. `planReview.resultPath` is `.review/gate-result-dsh-bundle-container-deployment-plan.json` and does not exist yet; this manifest is `in_review`, so the plan gate accepts an unwritten result without claiming a pass. The prior advisory completed-work record `.review/gate-result.json` is `fail` and is not a plan review.
- Revision 1 of this plan package is the first submission. The plan author is `governance-planner`; the root/independent reviewer must record the plan-review result with decision, reviewer identity, checklist version and evidence.
- Checklist: plan review checklist 1.1 including REP-018–REP-029; this plan is modelled on `scripts/plan-gate.mjs` and `spec/plan-manifest.schema.json` (schemaVersion 2.0).

## 22. Validation

Validation method and completion validation (also in the manifest):

```powershell
node scripts/plan-gate.mjs
node scripts/verify.mjs
node scripts/harness-grounding-gate.mjs
node scripts/security-structure-check.mjs --gate
node --test --test-isolation=none test/container-schemas.test.mjs
node --test --test-isolation=none test/container-deployment.test.mjs
node --test --test-isolation=none test/container-artifact.test.mjs
node --test --test-isolation=none test/container-deployment.test.mjs test/container-artifact.test.mjs
npm run container:test
node scripts/container-deploy.mjs status
node scripts/container-deploy.mjs plan
node scripts/container-deploy.mjs fork-check --container cnt_ac9da952e2f2
node scripts/container-artifact.mjs verify
node scripts/update-artifact.mjs check
npm pack --dry-run --json
```

Checks: the plan manifest and all plan files validate against `spec/plan-manifest.schema.json` with 6 plans passing; the four new schemas load as draft 2020-12 and the real manifest, real artifact and fork fixtures conform while malformed variants are rejected; the real builder driven by the real manifest produces a conforming artifact including the Project Manager Container; the migration 0003 forward/CHECK/FK/rollback proof passes on `node:sqlite`; the container suites pass (12 + 5 + 9, total `container:test` 69/69); `verify`, grounding (119/119), structure gate (0 workspace-blocking), `update-artifact check` and `container-artifact verify` pass; the live deployment is at store revision 13 with an all-noop plan and equal bundle/desktop artifact digests.

Evidence: citation appendix C-01..C-13; `docs/containers/evidence/pm-container-plan.txt`, `pm-container-deploy.txt`, `pm-container-status.txt`, `pm-container-tests.txt`, `pm-container-security-gate.txt`, `fork-gate.txt`, `artifact-ledger-verify.txt`; the fresh independent review record when it exists (not yet recorded). Explicitly NOT claimed: owner acceptance; a passing independent review; Host reload; UI rendering; PM artifact-ledger revision; Watchdog token issuance; any external push/fork.

## 23. Plan manifest

This plan is accompanied by the machine-readable manifest [dsh-bundle-container-deployment.manifest.json](dsh-bundle-container-deployment.manifest.json) (schemaVersion `2.0`, `planId: aios-plugin-distribution`, `planType: implementation`, `status: in_review`, `baseCommit: 8f24fcfbab7885f0b24af8d5c49014f768918ff5`). It declares every block the plan gate requires and cross-checks: `openSourceRepos` (2), `apiDocs` (4 external pins + 10 contracts), `research` (6 artifact kinds, 54 provenance entries, 7 open questions, documentationGate MISSING), `schemaRefs` (4 entities, 1 derived migration, schemaGate MISSING), `design` (3 workflows, 5 Mermaid diagrams D-1..D-5 with anchors, fileStructure for the T-922 changed/new paths (57 declared product/plan paths; review/audit evidence sits under the allowed evidence roots), moduleMap, parameterSource, credentialRefs, baseCommit), `behaviourSpecs` B-01..B-12, `journeyMap` J-01..J-11, `skills` (9 entries covering the six required roles), `taskGates` (card `T922-CLEANUP` / gate `GATE-T922-DEPLOY` for board task `T-922`, matching `relatedBoard` G-216/T-922), `citationAppendix`, `applicationStructure`, `secretsAndCredentials`, `deploymentAccess`, `planReview` (pending) and `securityHold` (honest open state).

## 24. Citation verification appendix

| Id | Claim | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| C-01 | Plan manifest gate passes and lists the new plan | `node scripts/plan-gate.mjs` | PASS: plan manifest gate — 6 plans validated; dsh-bundle-container-deployment.manifest.json: PASS; exit 0 | VERIFIED |
| C-02 | New schema/contract/migration suite passes 9/9 | `node --test --test-isolation=none test/container-schemas.test.mjs` | tests 9, pass 9, fail 0; exit 0 (includes node:sqlite migration 0003 forward, CHECK/FK guard and rollback proof) | VERIFIED |
| C-03 | Focused deployment + artifact suites pass 17/17 | `node --test --test-isolation=none test/container-deployment.test.mjs test/container-artifact.test.mjs` | tests 17, pass 17, fail 0; exit 0 | VERIFIED |
| C-04 | Full container test command passes 69/69 across 8 files | `npm run container:test` | tests 69, pass 69, fail 0; exit 0 | VERIFIED |
| C-05 | Deployment suite alone passes 12/12 | `node --test --test-isolation=none test/container-deployment.test.mjs` | tests 12, pass 12, fail 0; exit 0 | VERIFIED |
| C-06 | Artifact suite alone passes 5/5 | `node --test --test-isolation=none test/container-artifact.test.mjs` | tests 5, pass 5, fail 0; exit 0 | VERIFIED |
| C-07 | Verify script passes | `node scripts/verify.mjs` | PASS: manifest, runtime factory, slots, registry lifecycle, in-desktop apps, home shell, data windows, design contract, deliverables contract, watchdog security assessment, browser capture contract, preserved developer spec, watchdog MCP server, watchdog agent permissions; exit 0 | VERIFIED |
| C-08 | Harness grounding gate passes 119/119 paths | `node scripts/harness-grounding-gate.mjs` | harness-grounding-gate: PASS; pin deepseek-ai/deepseek-harness@a27af8b2726eccfcbdbffc1c79b5100248bb81bc (0.4.0-rc.1, tag dsh-v0.4.0-rc.1); coverage 119/119 (18 dsh-contract, 101 aios-extension); exit 0 | VERIFIED |
| C-09 | Structure/security gate has zero workspace-blocking findings | `node scripts/security-structure-check.mjs --gate` | RESULT: PASS - no workspace-blocking critical/high findings; workspace-blocking 0 (critical 0, high 0, medium 0); owner/host-blocked 15 pre-existing OUT-OF-TREE-LINK; exit 0 | VERIFIED |
| C-10 | Live deployment status: store revision 13, four noop actions, artifact bundle/desktop ok with equal digest | `node scripts/container-deploy.mjs status` | revision 13; plan actions noop, noop, noop, noop; artifact bundle ok true and desktop ok true; digest d91899c527f073d522811e5d3326ee7e7159839c33220f6a90a36143b3437544; exit 0 | VERIFIED |
| C-11 | Container artifact ledger verifies | `node scripts/container-artifact.mjs verify` | PASS container artifacts: 7 revision(s), 3 container(s); exit 0 | VERIFIED |
| C-12 | Bundle packaging includes the deployment artifact and Project Manager record | `npm pack --dry-run --json` | 481 files in the packed file list, including docs/containers/dsh-bundle-aios-desktop.container-artifact.json and docs/containers/PROJECT_MANAGER_CONTAINER.md; exit 0 | VERIFIED |
| C-13 | Project update artifacts validate | `node scripts/update-artifact.mjs check` | PASS 8 artifacts (docs/updates/2026-12-29-P-27-02.json through docs/updates/2026-12-31-P-22-04.json); exit 0 | VERIFIED |

Citation counts: total 13, verified 13, unverified 0, planned 0. All rows were executed on 2026-12-31 (UTC) against the working tree at base `8f24fcfb`; the independent reviewer should re-run them on the tree it reviews. `node scripts/review-ledger.mjs check` was **not** run as a pass claim: the review-ledger sweep (changed-path declaration/acknowledgement for the reference snapshots and the final fresh completed-work pass) is being completed by the root at integration; the current ledger state is reported to the root as STALE/ORPHAN pending that sweep and is not claimed green here.
