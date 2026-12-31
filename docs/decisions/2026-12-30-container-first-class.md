# Container is a first-class kernel object — owner-confirmed decision record

- **Recorded:** 2026-12-30 (UTC)
- **Authority:** human owner (Jason Trindade), owner messages of 2026-12-30 quoted below
- **Task:** P-22 / G-199 / T-865 / T-866
- **Related:** [dependency-inversion finding F-CONTAINER-INVERSION-001](../audits/aios-container-dependency-inversion-finding-2026-12-30.md), [Container service contract DRAFT](../audits/aios-container-service-contract-2026-12-30.md), [implementation and live-test record](../audits/aios-container-service-implementation-2026-12-30.md), [role matrix OPEN decision](2026-12-30-container-role-matrix.md), Peer Review #1, knowledge note K-779.

## Owner citations

1. **Fix and test direction, 2026-12-30:**
   > "If the containers do not work, we cant operate the OS in a structured way. The containers give use the ability to communicate essentially the bridge between humans and the computer systems and resources. So I want to fix the system and test the system."
2. **Owner review confirming the fix, 2026-12-30:**
   > "This is the fix — and the live evidence is exactly the T5/T6 proof that was missing."
   > "The dependency inversion is fixed and the live evidence is the right one: a persisted kernel container record, a second Host ctx.tools.guard that denied a real mcp__board__project_task_list call after board was unbound, and an unlock path that restored it. That is T5/T6 class proof — enforcement from the record, not from a prompt reminder."
3. **Owner direction on remaining items, 2026-12-30:** declare the files in the plan, commit, run a fresh completed-work review; record the role-matrix decision separately; record this decision; confirm legacy-store disposition and naming.

## Decisions (recorded)

| ID | Decision | Reason / evidence |
|---|---|---|
| D-CONTAINER-01 | **The Container is a first-class kernel object**, not an Open Chat tab. | Owner direction; Peer Review #1; implementation `lib/containers.js` + `aios_containers`. |
| D-CONTAINER-02 | **Identity/persistence is the `aios_containers` DSH storage domain with `aios.container/1` records** (id `cnt_<hex>`, name, revision, owner, status, mode, key, resources {repo, docs, artifacts, connections[]}, policy, access grants, attachments {sessions, apps}). | The old `aios_chat_container` held only `pins: {}`; a persisted record is required for cross-session, cross-app and guard use. |
| D-CONTAINER-03 | **The Host guard enforces the persisted record at `ctx.tools.guard`.** Effective policy = role/group grants ∩ container policy ∩ bound MCP connections (and per-connection tool allowlist), with the existing Watchdog per-agent rule remaining restriction-only. Deny shape is `ToolGuardDenial {reason, info:{name:'ContainerPolicy', code: ruleId, reason: unlock}}`. | Live proof: after `board` was unbound (revision 2), a real `mcp__board__project_task_list` call was refused with `CONTAINER-MCP-UNBOUND` and an unlock hint; after re-binding (revision 3) it worked again. Not a prompt reminder. |
| D-CONTAINER-04 | **Open Chat's Container tab is a view** over the same record; the first-class Containers app is reachable outside Open Chat from the home tile, user Menu drawer and Admin drawer. | Owner direction to make containers usable anywhere; the tab keeps attach/detach and the docs pin, and opens the Containers app. |
| D-CONTAINER-05 | **A docs pin never attaches a session.** Pinning docs only writes the container's docs resource and the legacy mirror; attachment is an explicit Containers action. | Prevents the old silent-attach path; attachments are explicit and guarded. |
| D-CONTAINER-06 | **`container_status {tool?}` is a first-class read-only agent tool** that reports the attached container, resources, principal/role, effective grants and a guard probe. It is always allowed (even paused/closed) so a denied agent can explain what it needs. | Agent-visible "attached vs consulted vs enforced"; live probe and direct denial verified. |
| D-CONTAINER-07 | **`aios_chat_container` is retained as a DEPRECATED compatibility mirror, never authoritative.** The container record wins on read; the legacy endpoint writes the container first and fails without touching the pin if the authoritative write fails; existing pins migrate once at startup; removal is deferred until Open Chat stops reading pins. | Owner asked for an explicit disposition that cannot silently ignore or silently win. See `containerSnapshot` (`legacyStore`) and `handleContainerAction` ordering; tests in `test/container-acceptance.test.mjs`. |
| D-CONTAINER-08 | **Container names are required on create and editable by rename.** Host `create` rejects a blank name; the Containers UI disables Create until a name is entered and provides Rename on the same record. The legacy pin upsert may derive a name from its key. | Owner asked to confirm naming; the live default-named container can now be renamed in place. |
| D-CONTAINER-09 | **Worker inheritance uses explicit parent attachment in this slice.** A worker attaches under an already-attached parent (`kind: worker`, `parentSessionId`), inherits the same container policy, and detaches with the parent; automatic discovery of a spawned subagent's parent is deferred because DSH `ToolExecution` exposes only the executing `agent.id`. | Documented limit accepted by the owner as a slice boundary; T8 test covers parent/worker attach, denial, allow and detach. |
| D-CONTAINER-10 | **Watchdog Connections supports OAuth** for streamable-http MCP servers via DSH 0.4.0-rc.1 `entry.oauth {credentialKey, clientId?, scope?}` with no static Authorization header; per-connection `allowedTools`; Authorize (`mcpManager.startAuthorization`), Sign out (`mcpManager.signOut`) and probe (`mcpManager.probe`). External provider sign-in was not exercised and is not claimed end-to-end. | Live form/schema/registration verified; provider authorization requires the owner's browser. |
| D-CONTAINER-11 | **The Kernel and the Shell are first-class Containers owned by Super Admin.** Platform Containers use the same identity, resources, policy, access and lifecycle records; only Super Admin (or an explicitly delegated administrator) can own/manage them. | Owner clarification 2026-12-30; six-role proposal; see [adopted role-matrix decision](2026-12-30-container-role-matrix-adopted.md). |
| D-CONTAINER-12 | **The Host is a Container that can deploy reusable Workers.** Pin resources to a Container, deploy a Worker identity into it, assign a task-scoped delegation (targets, expiry, budget, revocation), and the Worker executes and returns results through the Host. Workers are reusable identities, not standing access; ownership and management never pass to a machine. | Owner clarification 2026-12-30; six-role proposal §1/§4; implementation tracked under G-201/T-868. |
| D-CONTAINER-13 | **A Super Container is a first-class product Container; per-repository Containers are its children/members.** Each repository gets its own Container with pinned resources, and those Containers are part of the product's Super Container — the product that is shipped. Containment is recorded, not implicit access; ownership/management stay human; Kernel/Shell platform Containers stay Super-Admin-owned. | Owner clarification 2026-12-30; see [Super Container decision](2026-12-30-super-container-product-bundle.md). Schema/migration/implementation not yet coded (G-201/T-868 and base assembly G-202/T-869). |

## Legacy store disposition (detail)

- **Authority:** `aios_containers` is the only source of truth for guard decisions and container docs. `aios_chat_container` is a compatibility mirror for the existing Open Chat docs-pin contract.
- **Read:** `containerSnapshot` returns the container's `resources.docs` first; the legacy pin is only a fallback when no container record exists for the key. A stale legacy pin cannot override a stored container (`legacyStore.shadowedByContainer` reports the case).
- **Write:** `POST /api/aios-chat/container` writes/updates the container first. If that fails the request returns 503 and the legacy pin is not written. On success it mirrors the docs pin into the legacy document for the existing tab/prompt-reminder path.
- **Migration:** at Host startup any existing non-empty legacy pins are copied into containers when no container exists for the key; current pins were `{}`.
- **Retirement:** the legacy domain, route and Open Chat prompt reminder can be removed after the owner accepts the Containers app and Open Chat no longer needs pin storage. Until then the shim is documented as deprecated and non-authoritative.

## Role scope — owner direction adopted

The owner provided and adopted the six-role proposal on 2026-12-30: human roles Super Admin, Admin and User; machine roles Host, Agent and Worker; four access levels View/Use/Manage/Owner; Host decision order; delegation and execution-event accountability; Kernel and Shell as Super Admin-owned Containers; the Host Container deploying reusable Workers. The full direction is recorded in [2026-12-30-container-role-matrix-adopted.md](2026-12-30-container-role-matrix-adopted.md) with the verbatim [proposal](2026-12-30-container-role-matrix-proposal.md). Implementation is **not yet done** — the current code still has `admin`/`user` defaults unrestricted and the T-866 review blockers remain; the new slice is tracked under G-201/T-868. The superseded options draft is [2026-12-30-container-role-matrix.md](2026-12-30-container-role-matrix.md).

## Acceptance test mapping

| Behavior | Automated coverage | Live coverage |
|---|---|---|
| T1 close Open Chat / reopen | `test/container-acceptance.test.mjs` T1 (store reload + guard) | container record persisted before and after UI checks; Open Chat close not separately scripted (the record is independent of Open Chat) |
| T2/T3 new + two sessions same container | `test/container-acceptance.test.mjs` T2/T3 | session attached in live UI; second-session attach covered by test |
| T4 model change | `test/container-acceptance.test.mjs` T4 | model is not part of the container record; guard decisions equal across model variants |
| T5 context compaction | `test/container-acceptance.test.mjs` T5 | guard reads persisted store, not prompt; post-compaction denial identical |
| T6/T7 unbound MCP denied at guard + probe | `test/containers.test.mjs`, `test/container-guard.test.mjs` | live probe `stripe` denied; live `board` unbind → real board call denied → rebind worked |
| T8 worker scope | `test/container-acceptance.test.mjs` T8 | explicit parent-attach path covered by test; automatic parent discovery deferred |

## Status

Implemented and live-tested; owner review confirmed the inversion fix. Governance remainder (declare files, commit, fresh completed-work review) is tracked under T-866. The role direction is now owner-adopted (six-role matrix, [2026-12-30-container-role-matrix-adopted.md](2026-12-30-container-role-matrix-adopted.md); implementation slice G-201/T-868), and the Super Container / per-repository child Container model is recorded in [2026-12-30-super-container-product-bundle.md](2026-12-30-super-container-product-bundle.md) (D-CONTAINER-13). Legacy disposition and naming are recorded above. No secrets are included in this record.
