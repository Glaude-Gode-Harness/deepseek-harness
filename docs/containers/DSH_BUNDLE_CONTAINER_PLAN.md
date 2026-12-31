# DSH Bundle for AI OS Desktop — container deployment and Project Manager Container plan (T-922)

**Date:** 2026-12-31 (UTC) · **Board:** P-22 / G-216 / T-922 · **Author:** lead (engineering plan) · **Plan author:** governance-planner · **Owner / acceptance / release authority:** human:Jason Trindade
**Status:** implemented and live-deployed on the working tree at base `8f24fcfbab7885f0b24af8d5c49014f768918ff5`; **owner acceptance of done is NOT recorded**; the prior advisory completed-work record `.review/gate-result.json` is **FAIL** and a **fresh independent review is PENDING** at the current tree.
**Machine-readable plan package:** [plans/dsh-bundle-container-deployment.plan.md](../../plans/dsh-bundle-container-deployment.plan.md) + [plans/dsh-bundle-container-deployment.manifest.json](../../plans/dsh-bundle-container-deployment.manifest.json) · **Deployment record:** [README.md](README.md) · **Project Manager Container:** [PROJECT_MANAGER_CONTAINER.md](PROJECT_MANAGER_CONTAINER.md)
**Manifest:** [dsh-bundle-aios-desktop.manifest.json](dsh-bundle-aios-desktop.manifest.json) · **Artifact:** [dsh-bundle-aios-desktop.container-artifact.json](dsh-bundle-aios-desktop.container-artifact.json)

> **Status note (not scope authority).** This engineering plan is reconciled to the plan package under `plans/` and to the deployed state observed 2026-12-31. It does not claim a passing review or owner acceptance; the owner is the only acceptor. Recorded authority: owner direction 2026-12-31 ("ok, lets do that", approving the T-922 cleanup + Watchdog/board/Container work — see §14 revision log). No owner-approved decision record for T-922 exists under `docs/decisions/` as of this revision.


## 1. Outcome and scope

Deploy the product **Super Container — "DSH Bundle for AI OS Desktop"** (`cnt_d10984492467`) with per-repository child Containers, a **Project Manager role child Container** (`cnt_c1a0eae3bd58`), commit-pinned GitHub file validation, explicit shared desktop DSH connections, and a portable container artifact shipped in the bundle and copied into the current desktop DSH home. Every repository fork must pass the Container fork gate before it is admitted. A committed plan package, authoritative JSON Schemas and the hardened `fork_repo` contract document the whole slice.

| Requirement | Statement | Primary proof |
|---|---|---|
| `REQ-001` | Manifest `aios.container-deployment/1` has an authoritative draft 2020-12 schema; the committed manifest conforms and declares product, bundle, sharedDshData, superContainer, repositoryContainers, optional `managerContainers`, sources; `artifactPath` stays directly under `docs/containers/`; repo roots use environment tokens. | `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json`; `docs/containers/dsh-bundle-aios-desktop.manifest.json`; `B-01` |
| `REQ-002` | Artifact `aios.container-deployment-artifact/1` has an authoritative draft 2020-12 schema; the committed artifact conforms, self-digests (sha256 over body without `digest`), records membership/pins/validation/grants, and stays value-free and path-portable. | `spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json`; `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`; `B-02`, `B-03` |
| `REQ-003` | Repository fork admission goes only through the server-side gate: explicit target required, request override fields ignored, manage permission, active pin-validated child under active pin-validated Super Container, shared connections bound, artifact referenced by both; request/response schemas and `CONTAINER-REPO-FORK-*` denials documented. | `lib/containers.js` (`evaluateRepoForkGate`, `applyContainerChange` action `fork_repo`); `index.js`; `spec/desktop-shell-api.json`; `fork-repo-request.schema.json`; `fork-repo-response.schema.json`; `B-04`, `B-05`, `B-06`, `B-11` |
| `REQ-004` | `plan` is read-only; `apply` reconciles Super Container, repository children and manager children; a second reconciliation is all-noop; unvalidated pins are HEAD-verified before save. | `lib/container-deployment.js`; `scripts/container-deploy.mjs`; evidence `pm-container-plan.txt`, `pm-container-deploy.txt`; `B-06`, `B-07` |
| `REQ-005` | Shared desktop DSH data is observed value-free: only `aios_containers.json` and `workspace.json` opened; profiles/connections/review/policy/session bodies/credentials in `notRead`; no raw-store hash; no credential read or acquired. | `inspectSharedDshData`; `B-08`; `test/container-deployment.test.mjs` |
| `REQ-006` | Project Manager role Container deployed under the Super Container from `managerContainers`: 16 FlowGate pins valid, `["watchdog"]` only, allow/deny policy, grants owner/admin manage + user use, `repo`/`docs` null, artifact + `PROJECT_MANAGER_CONTAINER.md`, no session attached, in artifact `managerContainers[]`/`members`/`managerMembers`. | `PROJECT_MANAGER_CONTAINER.md`; evidence `pm-container-*.txt`; `B-03`, `B-07`, `B-09` |
| `REQ-007` | Artifact parity and packaging: bundle copy equals desktop copy SHA-256, artifact included in npm bundle, append-only container artifact ledger verifies. | evidence `pm-container-status.txt`, `artifact-ledger-verify.txt`; `B-12` |
| `REQ-008` | This plan and the README are accurate: REQ ids, component/context/dataflow/sequence/state/error-retry models, Mermaid D-1..D-5 with `%% D-n` anchors, requirement-to-test matrix, journey map, roles/skills, acceptance revision log, honest review status. | this file; [README.md](README.md); `plans/dsh-bundle-container-deployment.plan.md`; `B-11` |
| `REQ-009` | Failure handling is explicit: backup before write, artifact overwrite backup, store CAS, append-only artifact ledger, no automatic store rollback when the artifact write fails after the store save (recovery: re-run `artifact` or idempotent `deploy`, or restore backup); migration 0003 rolls back to zero application tables. | this file §6, §7, §11; `spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql` + rollback; `B-05`, `B-10` |
| `REQ-010` | Verification: schema/contract/migration tests, container suites, plan-gate, verify, grounding, structure gate, update-artifact and artifact-ledger verify pass; no runtime dependency added; no gate weakened. | evidence table §15; `B-12` |

## 2. Target container model (deployed state, store revision 13)

| Container | Id | Kind / parent | Record rev | Repo / key | Pins | Connections |
|---|---|---|---|---|---|---|
| **DSH Bundle for AI OS Desktop** | `cnt_d10984492467` | `super-container`, no parent | 3 | product-level, key `product:ai-os-desktop` | 13 DSH files at `c66d0951286d8351e85186dc50d660ae2703ba4c`, digest `aef04c8f…`, valid 13/13 | `cloudflare`, `identity`, `microsoft_learn`, `watchdog`, `board` |
| **ai-os-desktop-2027 (repository)** | `cnt_ac9da952e2f2` | `container`, parent `cnt_d10984492467` | 6 | `$WORKSPACE`, branch `feature/flowgate-onboarding-2026-12-31` | 16 FlowGate files at `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, digest `5e765d45…`, valid 16/16 | same five shared connections |
| **deepseek-harness (fork repository)** | `cnt_7ee2bb9ef079` | `container`, parent `cnt_d10984492467` | 2 | `$AIOS_DSH_FORK_ROOT` / `Glaude-Gode-Harness/deepseek-harness` at `c66d095…`, branch `master` | 13 DSH files at `c66d095…`, digest `aef04c8f…`, valid 13/13 (real HEAD checks) | same five shared connections |
| **Project Manager** (role child) | `cnt_c1a0eae3bd58` | `container`, parent `cnt_d10984492467` | 2 | `role:project-manager`; `repo: null`, `docs: null` | 16 FlowGate files at `ChthollyWn/dsh-flowgate@0ac2d48f…`, digest `5e765d45…`, valid 16/16 (real HEAD checks 2026-12-31T20:38:28.847Z) | **`watchdog` only** |

All four records are active and owned by `usr_8f9d670ab08e088a`. Total verified pins: **58** (42 prior + 16 Project Manager; the 16 FlowGate URLs are duplicated on the repository child and the Project Manager). The Super Container and both repository children were unchanged by the Project Manager deployment on the store (`noop`); they still bind the five shared connections. The Project Manager excludes `board`, `cloudflare`, `identity` and `microsoft_learn`; its policy is `allowedTools`: `pm_*`, `flow_*`, `mcp__watchdog__*`, `read`, `glob`, `grep`, `todo_write`; `deniedTools`: `mcp__board__*`; grants: owner/manage, admin/manage, user/use; no session or app attached. See [PROJECT_MANAGER_CONTAINER.md](PROJECT_MANAGER_CONTAINER.md) §2–§6 for the rationale.

Live store: `$DSH_HOME/storages/aios_containers.json` at document revision **13** (4 Containers = 1 Super Container + 2 repository children + 1 manager child). Pre-PM backup (revision 11) `$DSH_HOME/backups/containers-deploy-2026-12-31T20-38-28-843Z/aios_containers.json`; idempotency rerun backup `.../containers-deploy-2026-12-31T20-38-32-385Z/aios_containers.json`. Earlier pre-T-922 backup at `.../containers-deploy-2026-12-31T13-53-57-081Z/aios_containers.json` remains historical.

**Shared desktop DSH data (value-free):** the artifact records only observed revision/count metadata: `aios_containers.json` revision 13 / 4 containers; `workspace.json` 17 workspaces, default `6e038eaf-0d2b-41e6-b2a0-d99c663247ed`; sessions count 233; project-office present (`project-office.sqlite`). It opens only `aios_containers.json` and `workspace.json`; `notRead` lists `aios_profiles.json`, `aios_watchdog_connections.json`, `aios_review_artifacts.json`, `aios_watchdog_policy.json`, session bodies and credentials; no raw-store hash is recorded. Containment grants no implicit access: every child binds its connections explicitly.

**Artifact placement and parity:** bundle copy `docs/containers/dsh-bundle-aios-desktop.container-artifact.json`, desktop copy `$DSH_HOME/aios/containers/dsh-bundle-aios-desktop.container-artifact.json`; both SHA-256 `1f3fb47da704931496b0758a9b60e2dd494c1ede8a41b0971041557da05629db`; artifact digest `d91899c527f073d522811e5d3326ee7e7159839c33220f6a90a36143b3437544` (generated 2026-12-31T20:38:32.397Z). The artifact includes `managerContainers[]`, `superContainer.members` (3 ids), `managerMembers` (`[cnt_c1a0eae3bd58]`) and `repositoryMembers` (2 ids). The npm bundle includes the artifact and the Project Manager record (481 files in the current dry-run).

## 3. Component and context view

Components: operator/agent; `scripts/container-deploy.mjs` (CLI: plan/deploy/artifact/status/fork-check/fork-admit); `lib/container-deployment.js` (manifest validation, plan/apply reconcile, artifact build/verify, value-free shared DSH summary); `lib/containers.js` (record model, `applyContainerChange` incl. `fork_repo`, `evaluateRepoForkGate`, rule ids); `lib/github-pins.js` (read-only HEAD pin validation); `lib/container-artifact.js` (observed snapshots, classification, ledger); `index.js` (Host route `POST /api/aios-containers`, manage permission, `fork_repo` allowlist, tool guard); the committed manifest and artifact; `$DSH_HOME/storages/aios_containers.json` (mutable authority) and the pin files under `docs/audits/aios-container-github-pins-2026-12-31/pins/`.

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

## 4. System logic and how it works

- **W1 Deployment reconcile and artifact publish** — entrypoint `node scripts/container-deploy.mjs deploy`: load store → `backupStore` (store + desktop artifact) → `planContainerDeployment` → `applyContainerDeployment` (super/repository/manager) → `verifyTargets` (read-only HEAD for unvalidated pins) → `saveStore` (re-read, expected-revision check, temp+rename) → `buildDeploymentArtifact` (self-digest, value-free observed summary) → `writeArtifact` (verify, containment, artifact overwrite backup, bundle + desktop copies) → `status`. Invariants: read-only plan/status/fork-check; second deploy all-noop; self-digest recomputes; writes only under `docs/containers/` and `$DSH_HOME/aios/containers/`.
- **W2 Repository fork admission gate** — entrypoint `POST /api/aios-containers` action `fork_repo` or `fork-check|fork-admit`: route requires `containerId` and manage permission; `normalizeForkTarget` keeps only explicit target fields; `evaluateRepoForkGate` checks explicit target → registered active child → kind → principal/manage → Super Container active → parent pins → child pins → target match → shared connections → artifact reference; on allow records target/branch (revision +1); `fork-admit` backs up the store and saves with the expected-revision check.
- **W3 Partial-failure recovery and rollback** — entrypoint re-run `artifact`/`deploy` or restore the recorded backup: store already saved at revision N+1; re-run `artifact` (no store change) or `deploy` (all-noop, rebuild+write) or restore backup and reload; artifact ledger append-only; migration rollback drops the derived tables to zero.

**Modules and dependencies:** `lib/container-deployment.js` → `lib/containers.js`, `lib/github-pins.js`, `lib/watchdog-policy.js`; `lib/containers.js` → `lib/github-pins.js`; `lib/container-artifact.js` → `lib/containers.js`; `scripts/container-deploy.mjs` → `lib/container-deployment.js`, `lib/containers.js`, `lib/github-pins.js`; `index.js` → `lib/containers.js`, `lib/github-pins.js`; response schema → `container-record.schema.json`.

## 5. Data and control flow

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

## 6. Sequence and partial-failure path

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

**Honest partial-failure statement.** `deploy` calls `saveStore` before `buildArtifact`/`writeArtifact`. If the artifact write fails, the store has already advanced to revision N+1 while the artifact copies may be missing or stale; there is **no automatic rollback** of the saved store and no transaction spanning both writes. Recovery is explicit: re-run `node scripts/container-deploy.mjs artifact` (rebuild+write from the saved store; no store change), re-run `deploy` (all-noop on the store, then rebuild+write), or restore `$DSH_HOME/backups/containers-deploy-<UTC>/aios_containers.json` and reload the Host. Backup directories are kept per run; the artifact ledger is append-only and never rewritten. This is documented recovery, not atomicity; an automated rollback-on-artifact-failure fix remains open scope for the code owner.

## 7. State transitions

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

`active` ↔ `paused`; `active|paused` → `closed` (terminal). A paused/closed Super Container suspends work in its children; the fork gate and the tool guard refuse until active pins validate. `StoreAheadOfArtifact` is the durable partial-failure state after a failed artifact write; it is recoverable forward or by restore. A second `deploy` is all-noop on the store but rebuilds the artifact with a new `generatedAt`, so the artifact digest changes while the store revision does not.

## 8. Fork admission gate decision flow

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

The gate is server-side policy in `lib/containers.js` (`evaluateRepoForkGate`). The route handler (`index.js`) forwards only `containerId` plus `repo`/`cwd`/`root`/`remote`/`branch`/`provider`; request `requiredConnections`, `artifactPath` and `principal` never reach the gate. The gate fixes `artifactPath` to `docs/containers/dsh-bundle-aios-desktop.container-artifact.json` and derives required connections from the parent Super Container. `fork-check --container <id>` resolves the stored repo target before calling the gate (read-only, exit 0 allow / 1 deny); `fork-admit` backs up the store, runs the same action and saves with the expected-revision check. The gate does not call GitHub or create a remote fork; a caller that ignores the gate could still run `git` directly. Live checks ([evidence/fork-gate.txt](evidence/fork-gate.txt)): `fork-check --container cnt_ac9da952e2f2` ALLOW, `fork-check --container cnt_7ee2bb9ef079` ALLOW, no target DENY `CONTAINER-REPO-FORK-DENIED` exit 1, unregistered remote DENY `CONTAINER-REPO-FORK-UNREGISTERED` exit 1 with unlock text.

**Contract-first ordering (honest):** the 14:03 handler hardening (explicit target required, overrides ignored) postdates the earlier 13:55 API spec. The contract (`spec/desktop-shell-api.json` `forkRepoContract`, plus `fork-repo-request.schema.json` and `fork-repo-response.schema.json`) was updated in the T-922 cleanup after the handler. This is recorded as after-the-fact contract remediation, not as original contract-first ordering.

## 9. Clean install and filesystem contract

- Approved roots: `$WORKSPACE` (this repository), `$DSH_HOME` (shared desktop DSH data and bundle profile), `$AIOS_DSH_FORK_ROOT` (forked `deepseek-harness` checkout, supplied by the environment or inferred from the deployed repository Container; no hard-coded host-path default), and `$DSH_HOME_PIN` for the isolated pinned FlowGate runtime/home. Parameters resolve from the manifest tokens/config; no credential value is read or written.
- Proper ignores: `.flowgate/.gitignore` (`*`), `.agents/worktrees/.gitignore` (`*`), root `.gitignore` for `.agents/worktrees/` and `relay/`.
- No new routes: `ROUTE_PREFIXES` in `index.js` are unchanged vs HEAD; T-922 adds only the `fork_repo` action on the existing `/api/aios-containers` route, no new URL prefix.
- Pinned FlowGate: `dsh-flowgate` tarball SHA-256 `751616d0…` from source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` on DSH `0.2.1-rc.5`; feature branch `feature/flowgate-onboarding-2026-12-31` carries the research docs and current AI OS bundle. FlowGate `<0.3.0` and the AI OS bundle `>=0.4.0-rc.1` cannot share one DSH host; the clean install is two separated installs over the same branch. Evidence: [clean-install.txt](evidence/clean-install.txt), [compat-0.2.1.txt](evidence/compat-0.2.1.txt).
- No symlink, junction, `link:` or `file:` dependency added; the 15 pre-existing owner/host profile links are outside the repository and not introduced by this slice.

## 10. Roles, skills and role identities resolution

| Role | Identity / skill | Resolved path / pin |
|---|---|---|
| Owner / acceptance / release authority | `human:Jason Trindade` | owner direction 2026-12-31; only the owner accepts done (not recorded) |
| Planner / plan author | `governance-planner` | `planning-runbook` at `.dsh/skills/planning-runbook/SKILL.md`; `flowgate-session` at `.dsh/skills/flowgate-session/SKILL.md` |
| Author / builder / local deploy operator | `lead` (root session); `containers-engineer` for the Project Manager Container (task-6) | `schema-first` at `.dsh/skills/schema-first/SKILL.md`; `critical-security-audit` at `.dsh/skills/critical-security-audit/SKILL.md` |
| Plan reviewer | independent reviewer (pending) | `plan-review` plugin `@local/dsh-review-gate` 1.3.0, checklist 1.1 |
| Completed-work reviewer | independent reviewers (prior advisory round: `mechanics-reviewer`, `repository-reviewer`, `security-reviewer`, `policy-router`; fresh review pending) | `completed-work-review` plugin `@local/dsh-review-gate` 1.3.0; `critical-security-audit` at `.dsh/skills/critical-security-audit/SKILL.md` |
| Gate lead | `lead` | `planning-runbook` at `.dsh/skills/planning-runbook/SKILL.md` |
| Release operator | `lead` (local deploy operator only; no external release) | `cloudflare-deploy-access` at `.dsh/skills/cloudflare-deploy-access/SKILL.md` |

No self-review is recorded; the prior advisory reviewer identity differs from the author. Combined builder/local-deploy duty is disclosed: the owner directed the lead to implement and deploy the local Containers; the lead is not the acceptance authority and no external publication or push occurred. The fresh independent plan/completed-work reviews are pending at the current tree.

## 11. Error, retry and partial-failure model

| Failure | Detection | Behaviour | Recovery / retry |
|---|---|---|---|
| Invalid manifest (`schema`, missing `product.name`/`artifactPath`, unsafe `artifactPath`, malformed `managerContainers`) | `loadDeploymentManifest` throws before any write | CLI exits 1; no store/artifact change | Fix manifest; re-run |
| Artifact path traversal/absolute/drive/outside `docs/containers/` | manifest validation + `writeArtifact` containment | Refused before write | Use a relative JSON path directly under `docs/containers/` |
| Store changed between load and save (concurrent writer / Host in-memory state) | `saveStore` re-reads; revision mismatch | Throws; refuses to overwrite; no temp rename | Re-run `plan`/`deploy`; avoid concurrent writers; reload Host; backup exists |
| Store missing/unavailable | `loadStore` throws | CLI exits 1; read-only commands fail closed | Restore store or reload Host |
| Unvalidated/expired GitHub pins | `evaluateGithubPinGate`; `verifyTargets` HEAD checks | `plan` reports `githubPins`; `deploy` re-verifies before save; fork gate denies `CONTAINER-GITHUB-PINS-*`/`CONTAINER-SUPER-CONTAINER-PINS-INVALID` | Re-run `deploy`/`container_verify_pins`; repair pins |
| Artifact write fails **after** `saveStore` | `writeArtifact` throws after store revision advanced | CLI exits 1; store at N+1; artifact may be missing/stale; existing artifacts backed up; **no automatic store rollback** | Re-run `artifact` or idempotent `deploy`, or restore `$DSH_HOME/backups/containers-deploy-<UTC>/aios_containers.json` and reload; never hand-edit `.flowgate/` or the ledger |
| Artifact digest mismatch / tampering | `verifyDeploymentArtifact` recomputes sha256 | `writeArtifact` refuses; `status` reports `{ok:false}` | Rebuild with `artifact`; restore backup if store is wrong |
| Fork gate denial | `evaluateRepoForkGate` returns `{allowed:false, ruleId, reason, unlock}`; action throws 403 with rule id; route returns 403 `{ok:false,error}` | No store mutation; `fork-check` exit 1; `fork-admit` exits 1 | Follow the unlock hint; repair Container; retry |
| Override attempt (`requiredConnections`, `artifactPath`, `principal`) | Handler allowlist drops fields; gate ignores them | Cannot weaken gate; evaluated as a normal request | None needed |
| Migration 0003 rollback/CHECK/FK guard failure | schema test suite | Test fails | Fix SQL; re-run tests |

Retry/concurrency: the CLI is local and synchronous; `saveStore` CAS prevents overwriting a changed revision; retrying `deploy`/`artifact` is safe and idempotent on the store; each run creates its own backup directory. No exponential backoff or distributed lock is needed for this local desktop path.

## 12. Requirement-to-test matrix

| Requirement | Behaviour specs | Exact test files / commands | Recorded evidence |
|---|---|---|---|
| `REQ-001` | `B-01` | `node --test --test-isolation=none test/container-schemas.test.mjs` | C-02; real manifest conforms |
| `REQ-002` | `B-02`, `B-03` | `node --test --test-isolation=none test/container-schemas.test.mjs`; `node --test --test-isolation=none test/container-deployment.test.mjs` | C-02, C-03, C-05 |
| `REQ-003` | `B-04`, `B-05`, `B-06`, `B-11` | `node --test --test-isolation=none test/container-schemas.test.mjs`; `node --test --test-isolation=none test/container-deployment.test.mjs`; `node scripts/container-deploy.mjs fork-check --container cnt_ac9da952e2f2` | C-02, C-05, `evidence/fork-gate.txt` |
| `REQ-004` | `B-06`, `B-07` | `node --test --test-isolation=none test/container-deployment.test.mjs`; `node --test --test-isolation=none test/container-deployment.test.mjs test/container-artifact.test.mjs`; `node scripts/container-deploy.mjs plan` | C-03, C-05, `evidence/pm-container-plan.txt`, `evidence/pm-container-deploy.txt` |
| `REQ-005` | `B-08` | `node --test --test-isolation=none test/container-deployment.test.mjs`; `node --test --test-isolation=none test/container-schemas.test.mjs` | C-05, C-02 |
| `REQ-006` | `B-03`, `B-07`, `B-09` | `node --test --test-isolation=none test/container-schemas.test.mjs`; `node --test --test-isolation=none test/container-deployment.test.mjs`; `node --test --test-isolation=none test/container-artifact.test.mjs`; `npm run container:test` | C-02, C-03, C-04, C-06, `evidence/pm-container-*.txt`, `PROJECT_MANAGER_CONTAINER.md` |
| `REQ-007` | `B-12` | `node scripts/container-artifact.mjs verify`; `node scripts/container-deploy.mjs status`; `npm pack --dry-run --json` | C-10, C-11, C-12, `evidence/artifact-ledger-verify.txt` |
| `REQ-008` | `B-11` | `node --test --test-isolation=none test/container-schemas.test.mjs`; `node scripts/plan-gate.mjs` | C-01, C-02 |
| `REQ-009` | `B-05`, `B-10` | `node --test --test-isolation=none test/container-schemas.test.mjs` | C-02 (migration 0003 forward/CHECK/FK/rollback) |
| `REQ-010` | `B-12` | `node scripts/plan-gate.mjs`; `node scripts/verify.mjs`; `node scripts/harness-grounding-gate.mjs`; `node scripts/security-structure-check.mjs --gate`; `node scripts/update-artifact.mjs check`; `npm run container:test` | C-01, C-04, C-07, C-08, C-09, C-13 |

## 13. Journey map

| Step | Actor | Step | Served by | testRef |
|---|---|---|---|---|
| `J-01` | Operator | Plan read-only and inspect per-Container actions | `node scripts/container-deploy.mjs plan` (`scripts/container-deploy.mjs`) | `test/container-deployment.test.mjs` |
| `J-02` | Operator | Deploy: backup, reconcile Super + repository + Project Manager, verify pins, save store, rebuild artifact | `node scripts/container-deploy.mjs deploy` (`scripts/container-deploy.mjs`) | `test/container-deployment.test.mjs` |
| `J-03` | Operator | Check status: revision, all-noop plan, bundle/desktop digest parity | `node scripts/container-deploy.mjs status` (`scripts/container-deploy.mjs`) | `test/container-schemas.test.mjs` |
| `J-04` | Operator | Rebuild/write only the artifact (also the partial-failure recovery step) | `node scripts/container-deploy.mjs artifact` (`docs/containers/evidence/pm-container-deploy.txt`) | `test/container-deployment.test.mjs` |
| `J-05` | Operator | Check whether a repository fork would be admitted | `node scripts/container-deploy.mjs fork-check --container cnt_ac9da952e2f2` (`docs/containers/evidence/fork-gate.txt`) | `test/container-deployment.test.mjs` |
| `J-06` | Operator | Admit a fork: backup, gate action, record target/branch, save with expected-revision check | `node scripts/container-deploy.mjs fork-admit --container cnt_7ee2bb9ef079` (`scripts/container-deploy.mjs`) | `test/container-deployment.test.mjs` |
| `J-07` | Agent/operator | Admit a fork through the Host route: manage permission, explicit target, overrides ignored | `POST /api/aios-containers` (`index.js`) | `test/container-deployment.test.mjs` |
| `J-08` | Agent/operator | Validate real manifest/artifact/fork contracts and migration rollback | `node --test --test-isolation=none test/container-schemas.test.mjs` (`test/container-schemas.test.mjs`) | `test/container-schemas.test.mjs` |
| `J-09` | Operator | Verify the append-only artifact ledger | `node scripts/container-artifact.mjs verify` (`docs/containers/evidence/artifact-ledger-verify.txt`) | `test/container-artifact.test.mjs` |
| `J-10` | Owner/operator | Read the Project Manager record, policy/grants, FlowGate/local-board boundary and limits | `docs/containers/PROJECT_MANAGER_CONTAINER.md` | `test/container-artifact.test.mjs` |
| `J-11` | Agent/operator | Inspect the acceptance revision log and review state | `plans/dsh-bundle-container-deployment.plan.md` (`plans/dsh-bundle-container-deployment.manifest.json`) | `test/container-schemas.test.mjs` |

Unserved surfaces (honest): no Containers UI/Open Chat rendering for kind/parent/manager roles/pins/artifacts; no remote GitHub fork executed by the gate; Watchdog token issuance is separate in-progress work; the Project Manager has no attached session; the running Host has not been reloaded; the Project Manager is not yet in the immutable container-artifact ledger.

## 14. Acceptance criteria and revision log

**No owner acceptance of done is recorded.** Criteria baseline and revisions:

| Revision | Date (UTC) | Recorded by | Authority / direction | Before → After | Reason |
|---|---|---|---|---|---|
| **AC-R0 (baseline)** | 2026-12-31 | lead session (relayed to the T-922 team) | Owner direction 2026-12-31: **"ok, lets do that"** — approving the T-922 cleanup + Watchdog/board/Container work. Recorded in `docs/containers/README.md` ("Owner direction: 2026-12-31") and here; no owner-approved decision record for T-922 exists under `docs/decisions/` as of this revision. | none → baseline = T-922 cleanup findings from `.review/gate-result.json` (REP-003, REP-008, REP-013, REP-018, REP-020–REP-023, REP-025–REP-028) delivered with the container deployment and repository fork gate | Owner approved doing the cleanup and the Container/board/Watchdog work |
| **AC-R1** | 2026-12-31 | governance-planner (plan author), on lead direction | same owner direction; Project Manager Container landed by containers-engineer under T-922 (task-6) | baseline → add `REQ-006` and `REQ-007` (Project Manager Container in `managerContainers`; artifact parity after PM rewrite); acceptance requires the PM record/evidence and honest limits | The Project Manager Container is part of the T-922 delivery; it was not in the first prose acceptance table |
| **AC-R2** | 2026-12-31 | governance-planner (plan author), on lead direction | same owner direction; status correction only | "repo-wide plan gate has 104 pre-existing findings" → superseded: `node scripts/plan-gate.mjs` exits 0 (`6 plans validated`, including this plan); `docs/containers/evidence/plan-gate-pre-existing.txt` is historical only. Scope unchanged. | Prior review evidence was stale; the record must state the current gate result truthfully |

Prior advisory completed-work record (`.review/gate-result.json`, mirrored at `.review/gate-result-t922-completed-work.json`, returns under `.review/returns-t922/`): decision **fail** — 45 checks: 28 pass, 13 repository-engineering blocker fails, 4 policy/legal sign-offs routed to the owner. The technical passes (mechanics 9/9, security 7/7 after fixes) and the FAIL record are facts; the record has **not** been flipped and no pass is claimed. Fresh independent plan and completed-work reviews are pending at the current tree.

Acceptance of done remains with the owner. Builder/planner do not move the task to done.

## 15. Verification evidence (current after the Project Manager deployment)

| Check | Result | Evidence |
|---|---|---|
| Container + fork + deployment + artifact tests (`npm run container:test`, 8 files) | **69 pass, 0 fail** | [pm-container-tests.txt](evidence/pm-container-tests.txt) |
| Focused deployment + artifact files | **17 pass, 0 fail** | [pm-container-tests.txt](evidence/pm-container-tests.txt) |
| New schema/contract/migration suite (`test/container-schemas.test.mjs`) | **9 pass, 0 fail** (includes node:sqlite migration 0003 forward/CHECK/FK/rollback) | citation C-02 in the plan package |
| Plan manifest gate (`node scripts/plan-gate.mjs`) | **PASS — 6 plans validated**, including `dsh-bundle-container-deployment.manifest.json` (with `documentationGate MISSING` / `schemaGate MISSING` honestly open) | citation C-01; `evidence/plan-gate-pre-existing.txt` is historical only |
| `node scripts/verify.mjs` | **PASS** | [verify-script.txt](evidence/verify-script.txt) (historical capture; re-run PASS on 2026-12-31) |
| Harness grounding gate | **PASS** — 119/119 paths (18 dsh-contract, 101 aios-extension) | [grounding-gate.txt](evidence/grounding-gate.txt) |
| Structure/security gate (`--gate`) | **PASS** — 0 workspace-blocking; 15 pre-existing owner/host OUT-OF-TREE-LINK findings | [pm-container-security-gate.txt](evidence/pm-container-security-gate.txt), [structure-gate.txt](evidence/structure-gate.txt) |
| Live deployment status | store revision **13**; plan all four **noop**; artifact bundle and desktop `ok: true`, digest `d91899c5…` | [pm-container-status.txt](evidence/pm-container-status.txt) |
| Pre-deploy plan (rev-11 backup) | 3 existing Containers `noop`; `[create] manager-container Project Manager` | [pm-container-plan.txt](evidence/pm-container-plan.txt) |
| Deploy + idempotency | create `cnt_c1a0eae3bd58` (16 pins, connections `["watchdog"]`, 16/16 HEAD-verified); second run all four `noop`, revision stays 13 | [pm-container-deploy.txt](evidence/pm-container-deploy.txt) |
| Artifact parity | bundle == desktop SHA-256 `1f3fb47da704931496b0758a9b60e2dd494c1ede8a41b0971041557da05629db`; digest `d91899c527f073d522811e5d3326ee7e7159839c33220f6a90a36143b3437544` | [pm-container-status.txt](evidence/pm-container-status.txt) |
| Container artifact ledger | **PASS** — 7 revisions / 3 containers (Project Manager not yet recorded — open follow-up) | [artifact-ledger-verify.txt](evidence/artifact-ledger-verify.txt) |
| Bundle packaging | `npm pack --dry-run --json` → **481 files**, includes the deployment artifact and `PROJECT_MANAGER_CONTAINER.md` | citation C-12 |
| Project updates | `node scripts/update-artifact.mjs check` → PASS 8 artifacts | [update-artifact-check.txt](evidence/update-artifact-check.txt) |

Historical evidence files from the pre-Project-Manager round (kept for traceability, superseded where noted): `container-tests.txt` (55 pass), `live-status.json` (store revision 11, artifact digest `34397658…`), `npm-pack-dry-run.json` (467 files), `verify-script.txt`, `structure-gate.txt`, `grounding-gate.txt`, `fork-gate.txt`, `artifact-ledger-verify.txt`, `update-artifact-check.txt`, `plan-gate-pre-existing.txt` (104-finding transcript, superseded by current PASS), `clean-install.txt`, `compat-0.2.1.txt`. Evidence files use `$DSH_HOME`, `<workspace>`, `<home>` and `<host>` tokens for paths the capture scripts control; the security-gate transcripts reproduce the pre-existing owner/host profile-link findings verbatim (including the WSL profile `link://wsl.localhost/...` entry and `~/.dsh` paths), which are owner/host-blocked and not workspace-blocking.

## 16. Limits / not claimed

- **Owner acceptance not recorded.** The live deployment and passing technical checks are facts; acceptance of done and any `done` transition remain with the owner.
- **Fresh independent review pending.** The prior advisory completed-work record is FAIL (13 repository-engineering blockers, 4 policy/legal sign-offs open); the cleanup addresses the repository-engineering items, but no fresh pass is claimed. Policy/legal: POL-001 retention, POL-002 processing of account/workspace metadata and shared connections, POL-006 SMS/identity connection consent basis, POL-007 existing icon licensing — owner/counsel decisions, not agent-resolvable.
- **Host not restarted.** The running desktop Host still holds pre-change in-memory code; the new `fork_repo` allowlist, `managerContainers` support and record enforcement require a Host reload to run inside the live GUI. Store, artifact and CLI are updated. Older Host in-memory container state could overwrite the store if mutated before reload; backups exist.
- **UI not updated.** Containers app / Open Chat Container view do not render `kind`, `parentId`, manager/role Containers, GitHub pins/validation, policy or the artifact reference; no UI evidence that the Project Manager appears as a child Container was produced.
- **No session attached to the Project Manager.** `attachments.sessions: []`; allowlist/grant behaviour is verified by unit tests against `lib/containers.js`, not by a live attached session. Attaching remains an explicit admin action; session ownership verification is pending.
- **FlowGate tools host boundary.** `flow_*` exists on the pinned DSH `0.2.1-rc.5` FlowGate host at `127.0.0.1:56880`; the daily desktop profile (`~/.dsh`) has no `dsh-flowgate` dependency, so an attached session on the daily host will not see FlowGate tools even though the allowlist permits them. The Project Manager uses the local project board (`$DSH_HOME/project-office/state.json`, `pm_*`, project P-22); the remote `board` MCP mirror is disabled/denied.
- **Watchdog token issuance pending.** `mcp__watchdog__*` is allowlisted and `watchdog` is bound, but scoped Cloudflare token / GitHub publishing issuance through Watchdog is separate in-progress work (task-5) and was not exercised; no credential was requested, read or stored.
- **Project Manager not in the immutable artifact ledger.** `container-artifact.mjs verify` reports 7 revisions / 3 containers; the PM snapshot was not appended; `roleForContainer` classifies a `kind: container` record with no `repo` as `container`/`unclassified` (asserted as the honest current state in tests). Adding role classification and recording a PM revision is an open follow-up (`node scripts/container-artifact.mjs record --container cnt_c1a0eae3bd58`).
- **Partial-failure path is documented recovery, not atomic.** `deploy` saves the store before writing the artifact; a failed artifact write leaves the store ahead of the artifact and requires an explicit re-run or backup restore (see §6, §11). No automated rollback-on-artifact-failure fix is claimed.
- **Grant reconciliation is deployment-layer only.** `applyContainerChange` has no update action for `access.grants`; the reconciler patches grants through `validateContainersDocument` after bumping the revision. A Host API edit that changes grants directly is not covered.
- **Existing Containers still bind `board`.** The Super Container and repository children keep the prior shared connections; only the Project Manager excludes `board`/`cloudflare`/`identity`/`microsoft_learn`. Removing `board` from existing records is a separate owner decision (the fork gate requires children to include every Super Container connection).
- **Target model remains partial.** Product membership lists are only `superContainer.members`; release/export, six-role access-level matrix, Host Workers/Delegations/ExecutionEvents and Kernel/Shell Containers remain unimplemented.
- **Fork gate boundary.** The gate is enforced at the Container service/route/CLI; it does not call GitHub or create a remote fork, and a caller that ignores it could still run `git` directly. CLI `fork-check --container` resolves its target from the selected record; the API route does not.
- **Graph DB not rebuilt.** The governance graph still holds an earlier build; rebuild after Host reload is a follow-up.

## 17. Plan package, schemas and contracts

- Plan: [plans/dsh-bundle-container-deployment.plan.md](../../plans/dsh-bundle-container-deployment.plan.md) · Manifest: [plans/dsh-bundle-container-deployment.manifest.json](../../plans/dsh-bundle-container-deployment.manifest.json) · base commit `8f24fcfbab7885f0b24af8d5c49014f768918ff5` · `planId: aios-plugin-distribution` · `status: in_review`.
- Schemas: `spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json`, `container-deployment-artifact.schema.json`, `fork-repo-request.schema.json`, `fork-repo-response.schema.json`; derived migration `migrations/0003_container_deployment.sql` + `.rollback.sql`.
- API contract: `spec/desktop-shell-api.json` (`shellExperience.containers.route`, `forkRepoContract`, `containerDeployment`).
- Test: `test/container-schemas.test.mjs` (9 tests) — root integration added it to the `check` and `container:test` entries in `package.json`; `npm run container:test` now runs the 8 container files (69 tests, 69 pass, 0 fail).
- Review state: `.review/gate-result-t922-completed-work.json` = FAIL (prior advisory round); `.review/gate-result.json` = current gate slot overwritten by the fresh review; `.review/gate-result-dsh-bundle-container-deployment-plan.json` = not yet recorded; fresh independent reviews pending. Do not claim a pass until the independent records exist.

## 18. Sources

- [docs/FLOWGATE_AGENT_ACK.md](../FLOWGATE_AGENT_ACK.md) — FlowGate 0.1.0 @ `0ac2d48…`, pinned DSH `0.2.1-rc.5` host, `.flowgate/` source of truth, limits.
- [Super Container and per-repository child Containers](../decisions/2026-12-30-super-container-product-bundle.md) (D-SUPERCONTAINER-01..07).
- [Container is a first-class kernel object](../decisions/2026-12-30-container-first-class.md) (D-CONTAINER-01..13).
- [Base pin decision](../decisions/2026-12-30-base-pin-rollback-flowgate.md) (D-BASE-01/02/06); [FlowGate agent acknowledgment](../FLOWGATE_AGENT_ACK.md).
- [GitHub pin array and validation gate audit](../audits/aios-container-github-pins-2026-12-31/README.md) (T-918); pins under `docs/audits/aios-container-github-pins-2026-12-31/pins/`.
- [Local project board source of truth](../PROJECT_BOARD_SOURCE_OF_TRUTH.md).
- [Project Manager Container](PROJECT_MANAGER_CONTAINER.md); [deployment record](README.md); [manifest](dsh-bundle-aios-desktop.manifest.json); [artifact](dsh-bundle-aios-desktop.container-artifact.json).
- [Plan package](../../plans/dsh-bundle-container-deployment.plan.md); [research index](../../research/aios-plugin-distribution/research.md); [provenance](../../research/aios-plugin-distribution/provenance.json); [external-dependencies register](../../research/aios-plugin-distribution/external-dependencies.json).
- Code: `lib/containers.js`, `lib/container-deployment.js`, `lib/container-artifact.js`, `lib/github-pins.js`, `scripts/container-deploy.mjs`, `index.js`.