# Project Manager Container — role child Container under the product Super Container

**Date:** 2026-12-31 (UTC) · **Board:** P-22 · **Owner direction:** 2026-12-31 (Project Manager Container uses FlowGate and the local Project Board)
**Status:** deployed in the live `aios_containers` store; pins verified 16/16; part of the deployed container artifact. Owner acceptance pending.

Record: [`dsh-bundle-aios-desktop.manifest.json`](dsh-bundle-aios-desktop.manifest.json) (`managerContainers`) ·
Artifact: [`dsh-bundle-aios-desktop.container-artifact.json`](dsh-bundle-aios-desktop.container-artifact.json) ·
Deployment record: [`README.md`](README.md) · Plan: [`DSH_BUNDLE_CONTAINER_PLAN.md`](DSH_BUNDLE_CONTAINER_PLAN.md)

## 1. What it is for

The **Project Manager** is a non-repository role child Container under the product
Super Container "DSH Bundle for AI OS Desktop" (`cnt_d10984492467`). It exists so a
governed session can run the project-management loop from one place:

- **FlowGate** is the process source of truth (`.flowgate/` in the workspace; `flow_*`
  tools on the pinned FlowGate host).
- **The local project board** is the work source of truth — project **P-22** ("AI OS
  Desktop & Multi-Repo") in `$DSH_HOME/project-office/state.json`, driven by the
  `pm_*` tools (`pm_board`, `pm_goal`, `pm_task`, `pm_knowledge`, `pm_repo`, …).
- **Watchdog** (`mcp__watchdog__*`) is the only route for scoped Cloudflare tokens and
  GitHub publishing approvals; it is the only MCP connection the Container binds.

It is **not** a repository Container: it does not own a checkout and it does not
receive repository write tools. The workspace repository is represented by the sibling
child `ai-os-desktop-2027 (repository)` (`cnt_ac9da952e2f2`); the fork is
`deepseek-harness (fork repository)` (`cnt_7ee2bb9ef079`).

## 2. Live record (observed 2026-12-31T20:38Z, store revision 13)

| Field | Value |
|---|---|
| Container id | `cnt_c1a0eae3bd58` |
| Name / kind / key | `Project Manager` · `container` · `role:project-manager` |
| Parent | `cnt_d10984492467` (`DSH Bundle for AI OS Desktop`, `super-container`) |
| Record revision / status / owner | `2` · `active` · `usr_8f9d670ab08e088a` |
| Connections | `["watchdog"]` — **only** |
| GitHub pins | 16 FlowGate files at `ChthollyWn/dsh-flowgate@0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, digest `5e765d45806dc9a537f958f8d3e4e9ffc5bc4b3f54d4549cc1d97719d5ecba92`, validation `valid` 16/16 (real HEAD checks, 2026-12-31T20:38:28.847Z) |
| Policy | `allowedTools`: `pm_*`, `flow_*`, `mcp__watchdog__*`, `read`, `glob`, `grep`, `todo_write`; `deniedTools`: `mcp__board__*` |
| Grants | `owner/manage`, `admin/manage`, `user/use` |
| Artifacts | `docs/containers/dsh-bundle-aios-desktop.container-artifact.json` and `docs/containers/PROJECT_MANAGER_CONTAINER.md` |
| `resources.repo` / `resources.docs` | `null` / `null` (see §6) |
| Attachments | none — `sessions: []`, `apps: []` (no session is granted or attached automatically) |

The record is part of the live store document revision **13** (4 Containers: 1 Super
Container + 2 repository children + 1 manager child). The Super Container and both
repository children were unchanged by this deployment (record revisions 3, 6 and 2;
their actions were `noop`). The pre-deploy store backup is
`$DSH_HOME/backups/containers-deploy-2026-12-31T20-38-28-843Z/aios_containers.json`
(store revision 11).

## 3. Pinned FlowGate runtime and the local board

**FlowGate is pinned; it is not upgraded by this Container.**

| Item | Value | Source |
|---|---|---|
| FlowGate | package `0.1.0`, source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` | 16 pins in [`pins/flowgate.json`](../audits/aios-container-github-pins-2026-12-31/pins/flowgate.json); [FlowGate agent acknowledgment](../FLOWGATE_AGENT_ACK.md) §1 |
| Base runtime | DSH `0.2.1-rc.5`, isolated pinned home `~/.dsh-pin-0.2.1/home`, pinned profile `aios-base` | [base pin decision](../decisions/2026-12-30-base-pin-rollback-flowgate.md) D-BASE-01/D-BASE-02/D-BASE-06; [base assembly audit](../audits/aios-base-platform-assembly-2026-12-30.md) §8 |
| Pinned host | `http://127.0.0.1:56880` (FlowGate panel live; `takeover: enforce`) | [FlowGate agent acknowledgment](../FLOWGATE_AGENT_ACK.md) §5 |
| Process source of truth | `$WORKSPACE/.flowgate/` — append-only hash-chained `state/ledger.jsonl`, plugin-owned `status.json`, stage artifacts; never hand-edited by an agent | [FlowGate agent acknowledgment](../FLOWGATE_AGENT_ACK.md) §2 |
| Local board state | `$DSH_HOME/project-office/state.json`; project **P-22** (`AI OS Desktop & Multi-Repo`, active); tools `pm_*` | [Project board source of truth](../PROJECT_BOARD_SOURCE_OF_TRUTH.md); local state observed 2026-12-31 |

**Merge boundary (honest).** FlowGate 0.1.0 declares
`engines.dsh ">=0.2.1-rc.5 <0.3.0"` while the AI OS bundle declares
`>=0.4.0-rc.1 <0.5.0-0`; they cannot load in the same DSH host, so the clean install is
two separated installs over the same branch and desktop plugins merge with the pinned
FlowGate host as the integration path
([plan §9](DSH_BUNDLE_CONTAINER_PLAN.md), [base decision](../decisions/2026-12-30-base-pin-rollback-flowgate.md)
D-BASE-01/D-BASE-06). At the time of writing the daily desktop profile
(`~/.dsh`) has **no** `dsh-flowgate` dependency, so `flow_*` tools are guaranteed only
on the pinned host, not in the daily desktop host. The Container's `flow_*` allowlist
does not by itself install or expose FlowGate tools in another host.

## 4. Connections: why `watchdog` only

`resources.connections = ["watchdog"]`. Containment grants no implicit access: every
tool outside the bound connection is refused by the Container guard before policy
(`CONTAINER-MCP-UNBOUND`).

- **`watchdog` (bound)** — `mcp__watchdog__*` admin-request tools are the approved
  route for scoped Cloudflare tokens and GitHub publishing; the Container's allowlist
  only opens the `mcp__watchdog__*` namespace, and the bound connection further
  narrows it. Token issuance through Watchdog is pending the WSL reload (see §9); it
  was not exercised in this deployment.
- **`board` (excluded)** — the remote board MCP is a **stale paid mirror**, disabled
  in the desktop profile; the local board (`$DSH_HOME/project-office/state.json`,
  `pm_*`) is the single source of truth and the only write path
  ([Project board source of truth](../PROJECT_BOARD_SOURCE_OF_TRUTH.md)). The
  Project Manager must never bind or write through the remote `board` server, so it is
  not in `resources.connections` and `mcp__board__*` is explicitly denied.
- **`cloudflare`, `identity`, `microsoft_learn` (excluded)** — ambient connections
  the repository children and Super Container carry for their own work. The Project
  Manager is not granted them: it requests scoped Cloudflare tokens through Watchdog
  instead of holding ambient provider access, and it has no identity/SMS or docs-lookup
  duty.

The Super Container and the two repository children keep their existing shared
connections (`cloudflare`, `identity`, `microsoft_learn`, `watchdog`, `board`) because
that is the prior deployed manifest state and the repo-fork gate requires a child
repository Container to bind all Super Container connections. Changing those existing
records is a separate owner decision, not part of this Container.

## 5. Policy, tool allow/deny rationale and grants

`policy.allowedTools` is a **non-null strict allowlist**: a tool call in an attached
session is allowed only when its name matches one of the patterns (and the connection,
role scope and pin gate also allow it). `deniedTools` is checked first. Patterns are
validated by `lib/watchdog-policy.js` (`policyPatternIsValid`, grammar
`^[A-Za-z0-9_.*:/-]{1,128}$`; `*` globs) and normalized by `lib/containers.js`.

| Pattern | Why it is allowed |
|---|---|
| `pm_*` | Local project board tools (`pm_board`, `pm_goal`, `pm_task`, `pm_knowledge`, `pm_repo`, …) — the work source of truth (P-22). |
| `flow_*` | FlowGate process tools (`flow_status`, `flow_new_change`, `flow_verify`, …) on the pinned host — the process source of truth (`.flowgate/`). |
| `mcp__watchdog__*` | Scoped admin requests for Cloudflare tokens / GitHub publishing; requires the bound `watchdog` connection. |
| `read`, `glob`, `grep`, `todo_write` | Read-only inspection and planning/todo tracking; no repository mutation. |
| `deniedTools: mcp__board__*` | Explicitly disables the stale remote mirror read/write path even if a `board` connection were ever ambient. Deny wins over allow. |

Deliberately **not** in the allowlist: repository mutation tools (`write`, `edit`,
`apply_patch`, `pwsh`, …), remote-board tools, and the unbound provider namespaces. The
Project Manager coordinates process and work; coding edits belong in the repository
child Containers. Diagnostic tools (`container_status`, `resource_status`,
`container_verify_pins`) remain available as read-only introspection because
`lib/containers.js` permits them before policy evaluation. Pin validation is required
before any work tool is allowed in the Container or its parent.

**Access grants.** `access.grants` is `[{role:"owner",level:"manage"},
{role:"admin",level:"manage"},{role:"user",level:"use"}]`, verified against
`normalizeGrants` / `canAccessContainer` / `canManageContainer` in `lib/containers.js`:
an `admin` principal always accesses and manages; an `owner` principal matches the
`owner` grant (manage); a `user` principal matches the `user` grant (use only, cannot
manage); other roles are not granted access; the owner id also has access. No
`doc.roleGrants` entry was needed — `roleGrants` defaults (`admin`/`user` tools and
connections `null`) only narrow tool/server scope and already grant everything the
Container policy allows. **Grants do not attach sessions**: `attachments.sessions` is
empty; attaching a session remains an explicit admin action (Host ownership
verification is still pending, so self-attachment stays disabled).

## 6. Resources: why `repo` and `docs` are `null`

- **`resources.repo: null`** — a role Container is not a checkout. It has no
  repository root/remote/branch to fork or edit; the workspace repo is the sibling
  `ai-os-desktop-2027 (repository)` child. Setting a repo here would make it look like
  a repository Container to the fork gate and to `roleForContainer`, which would be
  wrong.
- **`resources.docs: null`** — the local board
  (`$DSH_HOME/project-office/state.json`) and the FlowGate workspace (`.flowgate/`) are
  **local runtime resources**, not GitHub documentation repositories. The PM record
  itself is a repository artifact (`docs/containers/PROJECT_MANAGER_CONTAINER.md`,
  referenced in `resources.artifacts` alongside the deployment artifact), not a
  `docs` repo pin.

## 7. How it is deployed and verified

`managerContainers` is a backward-compatible addition to the
`aios.container-deployment/1` manifest. `lib/container-deployment.js` plans,
reconciles and emits it:

- plan: `planContainerDeployment` emits `target: "manager-container"` actions with
  changes `name`, `parentId`, `kind`, `status`, `repo`, `docs`, `connections`, `policy`,
  `grants`, `artifacts`, `pins`, `githubPins`;
- apply: `applyContainerDeployment` creates/updates the record under the product Super
  Container (FlowGate pins from `pinsFile`, explicit connections, policy, grants,
  artifacts, `repo`/`docs`), and is a **noop** on the second run;
- artifact: `buildDeploymentArtifact` emits `managerContainers[]` (id, role, name, kind,
  key, parentId, revision, status, repo, docs, connections, artifacts, policy, access
  grants, githubPins) and lists the manager id in `superContainer.members` /
  `superContainer.managerMembers` (repository ids stay in
  `superContainer.repositoryMembers`). `verifyDeploymentArtifact` verifies the digest.

```powershell
node scripts/container-deploy.mjs plan
node scripts/container-deploy.mjs deploy
node scripts/container-deploy.mjs status
node scripts/container-deploy.mjs artifact
node scripts/container-artifact.mjs verify
node --test --test-isolation=none test/container-deployment.test.mjs test/container-artifact.test.mjs
npm run container:test
node scripts/security-structure-check.mjs --gate
```

Observed results on 2026-12-31 (evidence under [`evidence/`](evidence/)):

| Check | Result | Evidence |
|---|---|---|
| Pre-deploy plan (against the revision-11 backup) | 3 existing Containers `noop`; `[create] manager-container Project Manager` | [pm-container-plan.txt](evidence/pm-container-plan.txt) |
| Deploy 1 | `create` `cnt_c1a0eae3bd58` (`pins: 16`, `connections: ["watchdog"]`); 16/16 FlowGate pins verified (`exists`, HTTP 200); store revision 11 → 13; `allPinsValid: true` | [pm-container-deploy.txt](evidence/pm-container-deploy.txt) |
| Deploy 2 (idempotency) | all four Containers `noop`; store revision stays 13; PM pins `already-valid` | [pm-container-deploy.txt](evidence/pm-container-deploy.txt) |
| Status | plan all `noop`; artifact bundle and desktop digest equal; `ok: true` | [pm-container-status.txt](evidence/pm-container-status.txt) |
| Artifact | digest `d91899c527f073d522811e5d3326ee7e7159839c33220f6a90a36143b3437544`; bundle and desktop copy SHA-256 `1f3fb47da704931496b0758a9b60e2dd494c1ede8a41b0971041557da05629db` | [pm-container-status.txt](evidence/pm-container-status.txt) |
| Artifact ledger | `PASS container artifacts: 7 revision(s), 3 container(s)` (unchanged; PM not recorded there — see §9) | [pm-container-status.txt](evidence/pm-container-status.txt) |
| Tests | 17 pass, 0 fail (focused deployment + artifact files); 69 pass, 0 fail (`npm run container:test`, 8 files) | [pm-container-tests.txt](evidence/pm-container-tests.txt) |
| Security/structure gate | **PASS** — 0 workspace-blocking findings; 15 pre-existing owner/host-blocked OUT-OF-TREE-LINK findings (profile links, not in-repo, not introduced by this slice) | [pm-container-security-gate.txt](evidence/pm-container-security-gate.txt) |

A `deploy` always rebuilds the portable artifact with a new `generatedAt` timestamp,
so the artifact digest/sha changes between otherwise identical runs while the store
document revision does not. The first deploy produced digest `8cef25d0…`; the second
(noop) deploy produced the checked-in `d91899c5…`.

## 8. Honest limits and not done

- **Host UI not exercised.** The Containers app / Open Chat Container view does not
  yet display `kind`, `parentId`, pins/validation, policy or artifacts, and there is no
  manager/role-specific rendering; no UI evidence that the Project Manager appears as a
  child Container was produced. The live record, plan and artifact are the evidence.
- **No session attached.** The Container has `attachments.sessions: []`; no session
  was created, attached or verified under its policy. The allowlist/grant behavior is
  verified by unit tests against `lib/containers.js`, not by a live attached session.
- **FlowGate tools are not in the daily desktop host.** `flow_*` exists on the pinned
  DSH `0.2.1-rc.5` host at `127.0.0.1:56880`; the daily desktop profile has no
  `dsh-flowgate` dependency. Until the desktop plugins merge with the pinned host, an
  attached session on the daily host will not see FlowGate tools even though the
  allowlist permits them.
- **Watchdog token issuance pending.** `mcp__watchdog__*` is allowlisted and the
  `watchdog` connection is bound, but issuing scoped Cloudflare tokens through Watchdog
  is pending the WSL reload and was not exercised here; no credential was requested,
  read or stored.
- **Not in the immutable container-artifact ledger.** `container-artifact.mjs verify`
  still reports 7 revisions / 3 containers; the Project Manager snapshot was not
  appended. `roleForContainer` in `lib/container-artifact.js` currently maps a
  `kind: container` record with no `repo` resource to shape `container`, confidence
  `unclassified` (asserted in the tests as the honest current state); adding a
  role/manager classification and recording r1 is a follow-up
  (`node scripts/container-artifact.mjs record --container cnt_c1a0eae3bd58`).
- **Grants reconciliation is deployment-layer only.** `applyContainerChange` has no
  update action for `access.grants`; the reconciler patches grants through
  `validateContainersDocument` after bumping the record revision. A Host API edit that
  changes grants directly is not covered by this slice.
- **Host not restarted.** The running desktop Host still holds pre-change in-memory
  code; the updated `managerContainers` support and record enforcement require a Host
  reload to run inside the live GUI. Store, artifact and CLI are updated.
- **Existing Containers still bind `board`.** The Super Container and repository
  children keep the prior manifest's shared connections; only the Project Manager
  excludes `board`/`cloudflare`/`identity`/`microsoft_learn`. Removing `board` from the
  existing records is a separate owner decision (the fork gate requires the children to
  include every Super Container connection).
- **Owner acceptance is separate.** Deployment and passing technical checks are facts;
  a `review`/`done` transition and owner acceptance remain with the owner.

## 9. Sources

- [`docs/FLOWGATE_AGENT_ACK.md`](../FLOWGATE_AGENT_ACK.md) — FlowGate 0.1.0 @ `0ac2d48…`, pinned DSH `0.2.1-rc.5` host, `.flowgate/` source of truth, limits.
- [`docs/decisions/2026-12-30-base-pin-rollback-flowgate.md`](../decisions/2026-12-30-base-pin-rollback-flowgate.md) — D-BASE-01/02/06: pinned base runtime, isolated home, FlowGate not part of the daily desktop yet.
- [`docs/audits/aios-base-platform-assembly-2026-12-30.md`](../audits/aios-base-platform-assembly-2026-12-30.md) §8 — pinned assembly and FlowGate pins.
- [`docs/containers/DSH_BUNDLE_CONTAINER_PLAN.md`](DSH_BUNDLE_CONTAINER_PLAN.md) §9–§10 — clean install/filesystem contract and role identities.
- [`docs/PROJECT_BOARD_SOURCE_OF_TRUTH.md`](../PROJECT_BOARD_SOURCE_OF_TRUTH.md) — local board is the source of truth; remote `board` is the disabled paid mirror.
- [`docs/audits/aios-container-github-pins-2026-12-31/pins/flowgate.json`](../audits/aios-container-github-pins-2026-12-31/pins/flowgate.json) — the 16 FlowGate pins used by the Project Manager Container.
- [`lib/containers.js`](../../lib/containers.js) — record normalization, grants/access semantics, tool-policy evaluation and pin gate.
- [`lib/watchdog-policy.js`](../../lib/watchdog-policy.js) — tool pattern grammar and matching.
- [`lib/container-deployment.js`](../../lib/container-deployment.js), [`manifest`](dsh-bundle-aios-desktop.manifest.json), [`artifact`](dsh-bundle-aios-desktop.container-artifact.json), [`scripts/container-deploy.mjs`](../../scripts/container-deploy.mjs) — reconciler, artifact builder/verifier and CLI.
- [`test/container-deployment.test.mjs`](../../test/container-deployment.test.mjs), [`test/container-artifact.test.mjs`](../../test/container-artifact.test.mjs) — manager plan/create/update/artifact tests and observed role-container snapshot test.
- Evidence: [`evidence/pm-container-plan.txt`](evidence/pm-container-plan.txt), [`evidence/pm-container-deploy.txt`](evidence/pm-container-deploy.txt), [`evidence/pm-container-status.txt`](evidence/pm-container-status.txt), [`evidence/pm-container-tests.txt`](evidence/pm-container-tests.txt), [`evidence/pm-container-security-gate.txt`](evidence/pm-container-security-gate.txt).
