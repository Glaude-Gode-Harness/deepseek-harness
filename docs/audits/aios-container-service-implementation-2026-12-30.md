# First-class Container service, role/scope guard and OAuth MCP connections: implementation and live-test record

**Date:** 2026-12-30 (UTC)
**Task:** T-866, P-22 / G-199 (owner-directed: "I want to fix the system and test the system.")
**Status:** Implemented and live-tested in the running desktop Host. Awaiting owner acceptance and a fresh completed-work review/commit. This is an implementation evidence record, not an approval.

**Related:** [dependency-inversion finding](aios-container-dependency-inversion-finding-2026-12-30.md), [Container service contract DRAFT](aios-container-service-contract-2026-12-30.md), board G-199 / T-865 / T-866, knowledge note K-779.

## 1. What changed

| File | Change |
|---|---|
| `lib/containers.js` (new) | Pure, dependency-free Container model: `aios.container/1` records, document validation, create/update/lifecycle/attach/detach/app/connection/docs/role-grant mutations, legacy docs-pin upsert + migration, `evaluateContainerToolAccess`, `describeContainerAccess`, access checks. |
| `index.js` | New Host storage domain `aios_containers`; `createContainerServiceRuntime`; `GET/HEAD/POST /api/aios-containers`; second `ctx.tools.guard` (`evaluateContainerGuard`); `container_status` agent tool; principal resolution from the active local profile (+ group memberships); legacy `/api/aios-chat/container` now returns the resolved container record and writes docs into both stores (a docs pin never attaches a session); OAuth-capable connection schema; `authorize` / `sign_out` / `probe` connection actions. |
| `client.js` | New home + Menu + Admin drawer app **Containers** (`ContainerApp`) outside Open Chat: create (with MCP binding), attach/detach this session, activate/pause/close, bind/unbind MCP servers per container, policy summary, role-scope editor, links to Watchdog. Open Chat's Container tab now shows the persistent container record and Attach/Detach/Open Containers controls. Watchdog Connections form offers OAuth, optional client id/scope, per-connection tool allowlist, Authorize and Sign out. |
| `spec/desktop-shell-api.json` | Records the `container` app, `aios_containers`/`/api/aios-containers`, the aios.container/1 record, guard rule IDs, role-scope default, `container_status`, Open Chat as a view, and the updated OAuth connection contract (replaces the stale 0.2.2-rc.5 statement). |
| `docs/WATCHDOG.md` | Connections section updated: OAuth via DSH 0.4.0-rc.1 `entry.oauth`, per-connection tool scope, authorize/sign_out/probe, Container binding and guard, corrected limitations. |
| `scripts/verify.mjs` | Updated app/home/spec assertions (Container is a first-class home app; OAuth is supported and offered; `container_status` and the guard are registered; stale no-OAuth copy removed). |
| `test/containers.test.mjs` (new) | 14 model tests: validation, create, single-container attachment, worker attach/detach, connection binding, docs edits, pause/close lifecycle, unattached sessions, bound MCP enforcement, connection tool scope, container policy, role + group scope, access grants, legacy migration. |
| `test/connections.test.mjs` (new) | 6 connection tests: legacy token inference, OAuth registration entry (`entry.oauth`), dynamic registration, build/stdio handling, tool scope validation, fail-closed bad shapes. |
| `test/container-guard.test.mjs` (new) | 5 Host-guard tests: principal resolution, structured denial (`info.name=ContainerPolicy`, `info.code=<ruleId>`, `info.reason=<unlock>`), allowed/unattached/unavailable-store behavior, role-scope + pause enforcement, `container_status` probe and non-mutation. |
| `package.json` | `check` runs `node --check lib/containers.js` and the three new test files. |

## 2. Container contract as implemented

- **Identity:** `cnt_<12 hex>`, name, revision (record), owner, status `active | paused | closed`, mode `developer | player`, key (`workspace:` / `directory:` / `session:`), timestamps.
- **Resources:** `repo {cwd, root, remote, branch, provider}`, `docs {repo, required, pinnedAt}`, `artifacts[]`, `connections[]` (bound MCP server names).
- **Policy:** `allowedTools` (patterns or null), `deniedTools[]`.
- **Access:** grants by `principalId`, `role`, or `groupId` with `level: use | manage`; admin and owner always have access.
- **Attachments:** sessions (`session` or `worker`, worker requires an attached parent and detaches with it), apps. A session belongs to at most one container; attaching elsewhere moves it. Closed is terminal.
- **Storage:** `aios_containers` DSH storage domain, single global document `{version:1, revision, defaultContainerId, containers, roleGrants}`. The file is created lazily on first write.
- **Routes:** `GET /api/aios-containers?sessionId=&workspaceId=&cwd=`; `POST` actions `create`, `attach_session`, `detach_session`, `attach_app`, `detach_app`, `set_status`, `bind_connection`, `unbind_connection`, `set_docs`, `set_repo`, `update`, `set_role_grants`, `delete`. Owner-only `connection.fetch` route.
- **Guard:** unattached sessions are unchanged. For an attached session, effective policy = role/group grants ∩ container policy ∩ bound MCP connections (plus a connection's own `allowedTools`), with the existing Watchdog per-agent rule remaining restriction-only. Deny returns `ToolGuardDenial { reason, info: { name: 'ContainerPolicy', code: ruleId, reason: unlock } }`.
- **Rule IDs:** `CONTAINER-ACCESS-DENIED`, `CONTAINER-PRINCIPAL-UNRESOLVED`, `CONTAINER-PAUSED`, `CONTAINER-CLOSED`, `CONTAINER-MCP-UNBOUND`, `CONTAINER-MCP-TOOL-DENIED`, `CONTAINER-TOOL-DENIED`, `CONTAINER-TOOL-NOT-ALLOWED`, `CONTAINER-SCOPE-DENIED`.
- **Diagnostics:** `container_status {tool?}` reports the attached container, resources, acting principal/role, access summary, and (when `tool` is supplied) the exact guard decision. It is read-only and is always allowed, even when paused or closed, so a denied agent can explain its state.
- **Role-scope default:** `admin` and `user` both default to `{tools:null, connections:null}` (inherit all) so no role matrix is invented; the Containers app lets an admin set patterns per role. Container binding always applies and role scope can only narrow.
- **MCP connections (OAuth):** a streamable-http connection with `auth: 'oauth'` registers `entry.oauth {credentialKey: 'mcp-client/aios-watchdog-<name>', clientId?, scope?}` with no static Authorization header. `credentialKey` is stable and customizable; client id/scope are optional (dynamic registration / server challenge). `waiting-authorization` renders as **Authorization required** with an **Open authorization page** link; **Authorize** calls `mcpManager.startAuthorization(name)`, **Sign out** calls `mcpManager.signOut(name)`, **probe** calls `mcpManager.probe(name)`. Tokens/grants stay in DSH credential storage; no value is in the connection document.
- **Backward compatibility:** a token connection without `auth` infers `token` from `tokenRef`; `aios_chat_container` and `/api/aios-chat/container` remain as a legacy view/pin store and are migrated/synced into `aios_containers`. Current legacy pins were `{}`.

## 3. Live verification in the running desktop

Host plugin loading: the desktop profile links `@local/dsh-aios-desktop-native` directly to `C:\Apps\ai-os-desktop-2027`. The client half hot-reloaded, so the new **Containers** home tile appeared; the Host half did not reload on its own (`/api/aios-containers` returned HTTP 404 before reload). The bundle was reloaded with `plugin_manager set_bundle @local/dsh-aios-desktop-native` (disable then enable, both `application: applied`). No other plugin or profile row was changed and no app restart was needed. After reload the new `container_status` tool was exposed to this session.

Live state after tests (2026-12-30):

- **Containers app** opens from the home tile outside Open Chat and shows the acting user `usr_8f9d670ab08e088a` (admin), six MCP servers (`board`, `cloudflare`, `identity`, `microsoft_learn`, `stripe`, `watchdog`), the create form, and "No containers yet" initially.
- **Created + attached:** "Create & attach this session" created container **`cnt_ac9da952e2f2`** (default name "Containers", owner `usr_8f9d670ab08e088a`, status active, revision 1, key `workspace:80c7fb36-cdb7-4a97-8760-fb69df547b29`, repo root `C:/Apps/ai-os-desktop-2027`, branch `master`) and attached session **`session-da4812b0-a45a-4a36-8f9a-e3dea741313c`** as admin. Bound MCP servers: `board`, `cloudflare`, `identity`, `microsoft_learn`, `watchdog`. The UI showed "Container created and attached to this session." `aios_containers.json` persisted the full record.
- **`container_status`** returned `available:true, attached:true`, the record/resources, access summary and probe results: `tool: mcp__board__project_task_list` → allowed (`server: board`); `tool: mcp__stripe__list_products` → denied `CONTAINER-MCP-UNBOUND` with unlock `Bind "stripe" to this container in Containers, or attach a container that includes it.`
- **Real guard denial:** in the Containers card the `board` checkbox was unchecked (revision 2; bound servers became `cloudflare, identity, microsoft_learn, watchdog`). The next real `mcp__board__project_task_list` tool call was refused by the Host guard: `Error: Container policy CONTAINER-MCP-UNBOUND: MCP server "board" is not bound to container "Containers". Unlock: Bind "board" to this container in Containers, or attach a container that includes it.` The tool body did not run.
- **Restored:** `board` was re-checked (revision 3; bound servers `board, cloudflare, identity, microsoft_learn, watchdog`). `mcp__board__project_task_list` then returned P-22 (count 2 shown, total 13: 12 review, 1 in progress).
- **Watchdog Connections** opened from the Containers app and showed the existing provider/MCP view ("No connections yet", providers Off/On). **Add connection** showed the updated form: Name, Streamable HTTP, URL, Auth, per-connection "Tool allowlist (optional, comma separated)", the note that empty allows every tool while container policy and role scope still apply, and the OAuth 0.4.0-rc.1 note. The temporary Watchdog window was closed after the check; the Containers window remains open on the attached container.
- **Remaining live state:** the container is active, revision 3, attached to this session with the five bound MCP servers; legacy `aios_chat_container` still has empty pins. This is a real state change for the owner to keep or detach from Containers.

No credential values were read, printed, written or rotated in this slice. No OAuth provider sign-in was started (the authorize/sign_out paths were exercised by conversion/validation tests and the live UI form, not against an external provider; that requires the owner's browser sign-in).

## 4. Test and gate results

Run 2026-12-30 from the workspace root (danger-full-access session; no approval requests):

| Check | Result |
|---|---|
| `node --check client.js`, `index.js`, `lib/containers.js` | PASS |
| `node scripts/verify.mjs` | **PASS** (manifest, runtime factory, slots, registry lifecycle, apps/home shell, data windows, design/deliverables, device security, browser capture, developer spec, Watchdog MCP, permissions) |
| `node scripts/plan-gate.mjs` | **PASS** — 5 plans validated |
| `node --test ...` (all 14 test files incl. 3 new) | **100 pass, 0 fail** (25 new Container/connection/guard tests; 0 cancelled/skipped) |
| `node scripts/verify-baseline-manifest.mjs` | PASS (mismatchCount 0) |
| `node scripts/bundle-manifest-gate.mjs --all` | PASS (exit 0) |
| `node scripts/plugin-registry-check.mjs --self-test` | PASS (exit 0) |
| `node scripts/plugin-inventory.mjs --check` | PASS (exit 0) |
| `node scripts/update-artifact.mjs check` | PASS (all artifacts) |
| `node scripts/security-structure-check.mjs --gate` | PASS — 0 workspace-blocking; 15 owner/host-blocked findings remain owner action |
| `npm run game:test` | **50 pass, 0 fail** |
| `npm run reference:verify` | FAIL — reference cache path is outside the workspace / `AIOS_REFERENCE_CACHE` not set (environment condition, not a code regression; no reference cache files were changed) |
| `node scripts/review-ledger.mjs check` | **FAIL (expected for an unreviewed code change):** STALE — latest completed_work pass `1c47c89` does not cover non-evidence changes (`client.js`, `docs/WATCHDOG.md`, `index.js`, `lib/containers.js`, `package.json`, `scripts/verify.mjs`, `spec/desktop-shell-api.json`, `test/connections.test.mjs`, `test/container-guard.test.mjs`, `test/containers.test.mjs`); ORPHAN — `client.js`, `docs/WATCHDOG.md`, `index.js`, `lib/containers.js`, `spec/desktop-shell-api.json`, `test/connections.test.mjs`, `test/container-guard.test.mjs`, `test/containers.test.mjs` are not yet in `plans/aios-plugin-distribution.manifest.json` `design.fileStructure`. |

`npm run check` therefore runs syntax + `verify.mjs` + plan-gate successfully and stops at the review ledger. The code, tests and spec are green; committing this non-evidence change and obtaining a fresh independent completed-work pass (plus declaring the new/modified files in the active plan) is the remaining governance step, not a product failure.

## 5. Known limits and next steps

- **Worker inheritance:** a worker session attaches under an already-attached parent (`kind: worker`, `parentSessionId`) and detaches with it; the guard resolves the worker's own session id. Automatic discovery of a spawned subagent's parent is not wired because `ToolExecution` exposes only the executing `agent.id` (no parent-session link). A worker must be attached (or spawned under a session attached by the host) to inherit the container.
- **Tool catalog:** the guard blocks execution before dispatch; it does not hide disallowed tools from the model's tool catalog (contract open question 6). Owner approval may still appear before a guard denial because DSH checks approvals before guards.
- **Role matrix:** defaults are unrestricted (inherit all); the owner still needs to record the role/scope matrix. The UI path (`set_role_grants`) and tests prove narrowing works; default does not invent a matrix.
- **OAuth:** schema/registration/actions and the live form are implemented; no external provider authorization was completed in this test. Cloudflare's OAuth capability still depends on the client/redirect setup the owner chooses.
- **Connection editing:** existing staged connections still use remove/re-add (no edit-existing action); connections remain Host-plugin-scoped while enabled, not profile `mcp-server-*` rows.
- **Open Chat legacy:** `/api/aios-chat/container` remains for compatibility and the Open Chat tab now reads/attaches through the first-class service. The legacy pin store can be retired after the owner accepts the new surface.
- **Next:** owner tests/accepts T-866; declare code/test/spec/docs changes in the active plan; commit; run the fresh completed-work review; then migrate any remaining app-level Container assumptions and consider hiding disallowed tools per agent if DSH supports it.

## 6. Owner-review follow-up (2026-12-30)

The owner reviewed the implementation and confirmed the inversion fix ("This is the fix — and the live evidence is exactly the T5/T6 proof that was missing"). Four items were requested before closing:

1. **Acceptance behaviors T1, T2, T3, T4, T5, T8** — added `test/container-acceptance.test.mjs` (7 tests):
   - T1 close Open Chat / reopen: JSON round-trip + `validateContainersDocument` models the store reload; record, docs and attachment survive and the guard still denies an unbound tool and allows a bound one.
   - T2/T3 new session and two sessions on the same container: attaching `sess-b` keeps one container with both sessions attached and both guarded; detaching `sess-a` leaves `sess-b` attached and takes `sess-a` out of enforcement.
   - T4 model change: the same unbound call gets the identical denial with different `model`/`callId`/`contextWindow` metadata; the stored record is byte-identical; bound tool stays allowed.
   - T5 compaction: a post-compaction turn (`compacted: true`, small context) still gets the same `CONTAINER-MCP-UNBOUND` denial because the guard reads the persisted container, not the prompt.
   - T8 worker scope: a worker attaches only under an attached parent, inherits the container's bound/denied tool policy, is denied an unbound tool with the same ruleId, is allowed a bound tool, and detaches with the parent.
   - Rename/required name: `update {name}` persists on the same record (id/attachments unchanged, revision increments); a blank Host create is rejected with 400 `A container name is required.` The Containers UI disables Create until a name is typed and provides Rename on the card.
   - Legacy authority: the container docs win over a stale legacy pin (`legacyStore.shadowedByContainer: true`); with no container the legacy pin remains a readable fallback; if the authoritative container write fails the legacy pin is untouched and the request rejects; a successful legacy write updates the container first and clears the mirror.
   Full Container/connection/guard/acceptance run: **32 pass, 0 fail**. The full unit suite is **107 pass, 0 fail** after adding the 7 acceptance tests.
2. **Legacy store disposition** — recorded as D-CONTAINER-07 in `docs/decisions/2026-12-30-container-first-class.md`: `aios_chat_container` is a deprecated, non-authoritative compatibility mirror; `aios_containers` wins on read; the legacy endpoint writes the container first and fails without touching the pin if that write fails; existing pins migrate once at startup; removal deferred until Open Chat stops reading pins.
3. **Naming** — recorded as D-CONTAINER-08: create requires a non-blank name (Host 400, UI disabled Create + "Enter a name for the container."), Rename is available on each manager card, the record id is stable, and denials use the current name. The reloaded Containers window visibly shows the required-name note with Create disabled and the Rename input/button on the existing record. A live CUA rename was not completed in this pass (the window-directed text entry did not land in the field while the page text was selected); the rename persistence path is covered by `test/container-acceptance.test.mjs`. The existing test container remains named "Containers" until renamed in the UI.
4. **Role matrix** — recorded as an OPEN owner decision in `docs/decisions/2026-12-30-container-role-matrix.md` (options for admin, user, worker, group handling, unknown roles and storage ownership; no matrix is decided). Container-binding enforcement is live and independent; least privilege by role awaits the owner's matrix.

The [decision record](../decisions/2026-12-30-container-first-class.md) supersedes the finding's read-only status with owner-confirmed D-CONTAINER-01..10. Plan/manifest `design.fileStructure` now declares every T-866 code/test/spec/doc path (66 entries, `plan:check` PASS). After declaration the review ledger reports only STALE (uncommitted non-evidence changes and the two governance decisions pending the fresh completed-work pass), no ORPHAN. Commit + fresh completed-work review on the frozen commit is the final governance step.

## 7. Fresh completed-work review of e37507a (2026-12-30) — FAIL, blockers remain

Commit `e37507a` ("feat(container): first-class Container service, role guard and OAuth MCP connections (T-866)") was reviewed by four independent bucket reviewers via `review_team_dispatch`: mechanics-reviewer (9/9 pass), repository-reviewer (17 pass, 8 fail), security-reviewer (5 pass, 2 fail), policy-router (4 owner/legal signoffs). Merged result: **31 pass, 10 blocking fail, 4 policy; decision fail.** Record: `.review/gate-result-aios-plugin-distribution-t866.json` (sha256 `ce27ffd6b180f2c03d8e6f623b736fcbfd2cc76408884f428d6474ef44c63299`), ledger seq 6. `review_gate_decision` returned `allow: false`; **T-866 is not closed.**

### Blocking findings

| ID | Finding | Status |
|---|---|---|
| SEC-001 | New authorization boundary did not hold: use-grantee could attach/detach arbitrary sessions, legacy endpoint could overwrite another owner's docs, private containers/legacy pins were readable/listed, and the guard/principal failed open when the store was unavailable or no active profile existed. | **Fixed after review** (see below); requires a new review of the new commit. |
| SEC-008 | The reviewer treated the three pre-existing host MCP token files (`~/.dsh/cloudflare-mcp.token`, `findings-mcp.token`, `board-mcp.token`) as unretired Vault-migration candidates under the expired Phase 1 exception. | **Resolved by owner clarification, 2026-12-30** (D-SEC008-01..04): these are Cordis installation/manager runtime tokens tied to the package manifest and boot sequence, not Vault-owned secrets. They stay in place, are ignore-listed in `secrets.sweep` (`ignore.sources`), and are not migrated, swapped or deleted. No SEC-008 vault-migration blocker remains for these three files; the review record is not rewritten. |
| REP-016 | Added `docs/audits/` evidence from this session embeds absolute host paths while plan §21 says none are recorded. | Open — evidence records from earlier T-864/T-865 work contain host paths; redact/replace with repo-relative or env labels and correct plan §21. |
| REP-020 | No authoritative JSON Schema / `schemaRefs` entities / engine proof for `aios.container/1`, `aios_containers` and OAuth/allowedTools connection fields. | Open — schema-first follow-up or owner-approved scope decision. |
| REP-021 | Plan §8 workflows/failure modes do not model the Container lifecycle, guard, legacy authority or OAuth flows. | Open — plan integration. |
| REP-022 | No Container Mermaid diagram / workflow (D-1..D-8 only cover plugin inventory/gate/registry/migration). | Open — add lifecycle, guard and OAuth diagrams and workflow IDs. |
| REP-023 | Plan §9 tree/module map/§21 counts still show 55 files/19 modules and omit the 11 T-866 paths; manifest is 66. | Open — update plan sections 9 and 21 and `design.moduleMap`. |
| REP-025 | No Container behaviour specs (B-01..B-13 cover plugin tooling only); new tests are unmapped to specs/task gates. | Open — add behaviour specs and commands. |
| REP-026 | Journey map J-01..J-05 does not cover the Containers app, container-bound tools/`container_status`, or Watchdog OAuth. | Open — add journey steps and `servedBy` refs. |
| REP-028 | No T-866 task card / completion gate; manifest `relatedBoard` and `taskGates` only name G-192/T-837 while live board has G-199/T-866. | Open — add T-866 card/gate and board link. |

Policy signoffs outstanding (advisory, routed to `human:Jason Trindade`): POL-001 retention/disposal for `aios_containers`, legacy mirror and OAuth metadata; POL-002 identity/access-data handling and least privilege with the role matrix OPEN; POL-006 confirm no outreach-consent obligation (no outreach path added); POL-007 icon licence/attribution (no new artwork added).

### SEC-001 remediation applied after the review (new commit, pending fresh review)

- `resolveActingPrincipal` now returns `null` when there is no active (or the active account is disabled); no admin fallback for container requests or guard evaluation. Internal startup migration uses an explicit `system` actor only for copying legacy pins.
- `containerSnapshot` only resolves a record when the principal can access it and never discloses a private container or a legacy pin to a non-admin; `collectContainersSnapshot` lists only containers the principal can access, returns no containers/principal without an active profile, and uses `canManageContainer` for `canManage`.
- `handleContainerAction` (legacy endpoint) requires an active principal and `canManageContainer` on the existing container before writing; a failed authoritative write still leaves the pin untouched (503), and a permission refusal is 403 before any write.
- `handleContainersAction`: `create` requires a name and only an administrator may attach a session during create; `attach_session`, `detach_session`, `attach_app` and `detach_app` require `canManageContainer` (owner/admin/manage grant); a use-only grantee cannot attach/detach arbitrary sessions. UI Attach and Create & attach are disabled unless the UI shows `canManage` / admin.
- `evaluateContainerGuard` fails closed with `CONTAINER-STORE-UNAVAILABLE` when the store is unavailable (except the read-only `container_status` diagnostic) and `CONTAINER-PRINCIPAL-UNRESOLVED` when an attached session has no active principal. `containerStatusForExecution` hides container data from a non-accessible principal and reports access denial.
- Regression tests added in `test/container-acceptance.test.mjs`: private read/list filtering, legacy overwrite refusal, use-grantee attach/detach refusal, non-admin create-attach refusal, admin attach allowed, unavailable-store and unresolved-principal guard denials. After the fix the four Container/connection/guard/acceptance suites are **35 pass, 0 fail** and the full 15-file unit run is **110 pass, 0 fail**; `scripts/verify.mjs`, `scripts/plan-gate.mjs` and the security gate pass. These are fixes on the new commit, not a reviewed pass; the ledger entry remains fail.

**Remaining governance path (not completed):** owner decision on the role matrix (doc is OPEN); reconcile the plan/schema/workflow/diagram/spec/journey/task-gate findings (REP-016, 020, 021, 022, 023, 025, 026, 028); obtain a new completed-work review of the new commit (`d33ed63` plus the SEC-008 clarification). SEC-008's three Cordis runtime token files are resolved as ignore-listed out-of-Vault-scope by the owner decision of 2026-12-30 (`docs/decisions/2026-12-30-sec-008-cordis-runtime-tokens.md`); the current ledger entry is still a **fail**; do not report T-866 closed.
