# Architecture finding F-CONTAINER-INVERSION-001: Open Chat owns the Container; target is a kernel Container service

**Status (updated 2026-12-30):** The inversion is **fixed and confirmed by owner review**. The finding below is retained as the historical diagnosis; the implemented state is recorded in [the implementation and live-test record](aios-container-service-implementation-2026-12-30.md) and formalized in [D-CONTAINER-01..10](../decisions/2026-12-30-container-first-class.md): persisted `aios_containers` records, a second Host `ctx.tools.guard` that denied a real `mcp__board__project_task_list` call after unbinding `board`, Open Chat's tab as a view, legacy `aios_chat_container` as a deprecated non-authoritative mirror, and explicit attach (a docs pin never attaches). The original record was read-only; implementation followed under T-866. The role matrix remains an open owner decision ([role-matrix record](../decisions/2026-12-30-container-role-matrix.md)).

**Date:** 2026-12-30 (UTC)

**Owner:** lead, P-22 / G-199 / T-865

**Related records:** [target architecture](aios-target-architecture-core-app-split-2026-12-30.md), [extraction plan](aios-core-app-extraction-plan-2026-12-30.md), [Container service contract DRAFT](aios-container-service-contract-2026-12-30.md), [Peer Review #1](#peer-review-1), board task T-865, knowledge note K-779.

## 1. Owner direction

On 2026-12-30 the owner directed:

> "we need to fix the MCP connections for watchdog as well. That would eliminate a lot of issues if the containers work and if the containers are moved outside of Open Chat into a first class object that can be used anywhere in the AI OS. Thats the main problem. Any agent with access to a container would then have access to the tools of their user role and scope."

This follows the earlier owner direction that Open Chat, Watchdog, Browser and Canvas are apps/plugins, and the first-deployment core is Harness plus kernel/shell, FlowGate, containers, app store/registry, and base user administration. It resolves the target direction for containers: containers are first-class kernel objects, outside Open Chat, usable across the AI OS; tool access for an agent comes from the user's role and scope through the container it is attached to.

## 2. Finding

**The current dependency is inverted.** The Container is not a first-class object. It is a tab owned by the Open Chat app component; that component is one of the inline apps in the controlled shell bundle; the only persisted "container" state is a per-workspace/directory/session `docsRepo` pin; the rest of the Container view is derived at render time; and its only runtime effect on an agent is a docs-repo sentence prepended to the user prompt. No guard or policy reads the Container. No other app reads the Container. Roles and scopes do not participate in tool access. MCP connections are global.

Peer Review #1 confirms this diagnosis against the code evidence below. The peer review calls it "Finding #27"; in the existing verified findings file, finding 27 is the separate "Owner-focus addendum omission" finding whose assessment identifies the Container limitation (Container persists only `docsRepo`, its runtime effect is a system reminder, no resource-pin graph exists). This record is the follow-up architecture finding and decision. The verified findings JSON is not edited.

## 3. Verified current state

All line references are to `index.js` and `client.js` in this repository at the recorded state unless another file is named. The local board, not the repository, is the source of task status.

| Dimension | Current fact | Evidence |
|---|---|---|
| Owner | Container is a tab of Open Chat. Open Chat is one of the inline apps in `APPS`. Other apps do not read a Container. | `client.js`: `OPEN_CHAT_TABS` 2082-2088 (`container` tab); `ContainerPanel` 3443-3675; rendered only inside the chat surface at 8528; `APPS` 2060-2073 (`open-chat` is inline). |
| Identity | No persisted container id, owner, name, revision or lifecycle. The storage revision is the only revision. The lookup key is workspace, directory or session. | `containerKeyOf` `index.js` 876-884; `initialContainerDocument` 839-841; `validateContainerDocument` 858-874. |
| Persistence | `aios_chat_container` is a single global document `{ version, revision, pins }`; each pin stores only `{ docsRepo, updatedAt }`. Live storage on 2026-12-30: `pins: {}`, revision 2. | `index.js` 61, 839-874, 907-913; `~/.dsh/storages/aios_chat_container.json`. |
| Resources | `containerSnapshot` derives workspace from the active session (`cwd`, `workspaceId`, `sessionId`), derives the repo with read-only git inspection, and the client reads DataSource and Publishing live from the Watchdog connections route. Nothing is declared or pinned except the docs repo. | `containerSnapshot` `index.js` 1037-1056; `handleContainerAction` 1058-1069; `client.js` ContainerPanel 3443-3675; knowledge note K-778. |
| Docs repo effect | The saved pin is prepended to outgoing user prompts as a `system-reminder`. It is not a gate; deleting the pin or changing the model does not trigger a rule. | `client.js` 8110-8121 (load pin for a session), 8140-8143 (prompt reminder). |
| Lifecycle | None. The view is tied to the active session; closing Open Chat or starting a new session loses the view. There is no create/attach/activate/pause/close flow and no container that outlives a session. | `client.js` 8528 (render condition); `index.js` 1037-1069. |
| Cross-app | Only Open Chat renders the Container panel. Browser, Canvas, Watchdog, Video Reviewer and Project Manager do not receive a container id or policy. | `client.js` grep of `ContainerPanel` and `OPEN_CHAT_TABS`; only the Open Chat render path at 8528. |
| Enforcement | The only tool guard is the Watchdog per-agent policy (`ctx.tools.guard` evaluates `evaluateToolAccess(doc, execution)`). The live policy is empty (`defaults: null`, `agents: {}`). No container participates in the guard. | `index.js` 2451-2467 (guard install); `lib/watchdog-policy.js` 110-145 (`policyRuleForAgent`, `evaluateToolAccess`); `~/.dsh/storages/aios_watchdog_policy.json`; `docs/WATCHDOG.md` 333-369. |
| Roles and scopes | Profile roles are `admin` and `user` (`PROFILE_ROLES`). Group member roles are `owner`, `admin`, `customer`. The active profile account is a global `activeAccountId`; the live agent roster for policy exposes only id, status, preset and cwd. There is no session-to-user binding, no role-to-tool mapping, no scope model and no container access grant. | `lib/profiles.js` 21, 165-166; `index.js` 1845-1846, 1940-1968, 1692-1715. |
| Watchdog MCP connections | `aios_watchdog_connections` is a staged registry. Enabled entries are registered globally with `ctx.mcpManager.register`; the Container DataSource only reads their status; no container or role restricts their tools. `/api/aios-watchdog/connections` is shared by Watchdog and the Container view. Live storage revision 6 has two enabled connections, `cfwatch` and `CloudflareMCP`, both to `https://mcp.cloudflare.com/mcp` using `CLOUDFLARE_API_TOKEN`; both failed with `InsufficientScopeError: Insufficient scope: required "user:read account:read"`. The working profile-level `cloudflare` MCP is a separate bearer connection; the loopback `watchdog` MCP (7 tools) is also live. | `index.js` 470-543 (store), 573-832 (runtime), 643-656 (global registration), 2589-2621 (route), 2664-2702 (Container route); `~/.dsh/storages/aios_watchdog_connections.json`; T-864 access log. |
| OAuth in connections | Watchdog's native connection schema and UI do not expose OAuth; the UI still shows the "OAuth MCP connections are not available in this DSH runtime" note and `docs/WATCHDOG.md` 326-330 cites `mcp-manager 0.2.2-rc.5`. The installed runtime reports `@deepseek-ai/dsh-mcp-manager` and `@deepseek-ai/dsh-mcp-client` both at `0.4.0-rc.1`; the installed client schema has an `oauth` field and the manager source handles OAuth credential keys and passes `entry.oauth` into the client config. The T-782 conclusion is therefore stale for this runtime, while OAuth support in the Watchdog UI/connection document is still missing. No OAuth change was made in this record. | `docs/WATCHDOG.md` 277-330; T-782; installed package metadata/source in the DeepSeek Harness app (`dsh-mcp-manager`, `dsh-mcp-client` 0.4.0-rc.1). |

## 4. Dependency-inversion decision

The target is a **kernel-level Container service** with identity, persistence, resources, lifecycle and policy. Open Chat is a view over that service, as are the other apps.

1. **Ownership.** The Container service belongs to the core shell/kernel, not to Open Chat. Open Chat's Container tab becomes a view (or is later removed from Open Chat) after app binding is agreed. The first-class Container surface is usable without Open Chat.
2. **Identity and persistence.** A container has a persistent `containerId`, name, revision, owner, timestamps, lifecycle state and declared resources. The store is not chat-scoped. One container can have many sessions, workers and apps attached. The DSH session log remains the authority for conversation and goal truth; the container's execution state is which sessions/workers/apps are attached and which policy is active, not a second session store.
3. **Resources.** The container declares and pins its resources: workspace, repo/branch, docs repos, artifacts/provenance, MCP connections with tool scopes and health, secret-scope names only (never values), publishing providers and policy. The resource graph is a first-class part of the contract.
4. **Guard is the enforcement point.** `ctx.tools.guard` must consult the container policy for the executing session/agent and its acting user's role and scope before tool dispatch. A denial returns a structured `ruleId`, reason and unlock hint; the tool body does not run. A prompt reminder may remain as a view of persisted state, but it is never the enforcement.
5. **Role/scope-scoped tools.** Any agent with access to a container receives the tools granted by its acting user's role and scope, restricted by the container's declared resources and policy. Container access does not itself widen a user's role or scope: a shared container grants another user only what that user's role and scope allow inside that container. The acting user must be resolved by the Host; an agent cannot assert a role.
6. **Watchdog MCP connections.** The connection registry and credential boundary must be part of the same core contract, not a global ambient tool source. Watchdog remains the owner-facing Vault/connection administration surface unless the owner later extracts it. Existing broken staged connections are removed. OAuth support, per-tool/connection scopes and container binding are defined in the contract and implemented only after review.
7. **App binding.** Apps declare container requirements and read the active container through the service contract. Extraction of an app becomes a manifest/ownership change, not a rewrite of container logic.
8. **FlowGate.** FlowGate remains a candidate. If adopted, stage gates belong in the container policy section; FlowGate is not a prerequisite for the Container contract or the Open Chat pilot.

### Boundaries

- The **base** sits underneath: DeepSeek Harness `a27af8b2` / `0.4.0-rc.1` provides the session log, goal service, tools, sandbox and MCP manager. The Container composes with these and does not duplicate them.
- **Execution state composes, not forks, truth**: conversation/goal truth stays in the DSH session log; container bindings and policy are execution state.
- The **guard** is the enforcement point. The current Watchdog per-agent guard becomes one input layer (or is replaced by) the container-aware policy evaluation.

## 5. Peer Review #1

The owner pasted Peer Review #1 on 2026-12-30. Its confirmed points are adopted here:

- The evidence matches the two owner diagrams exactly: the Container is a tab inside Open Chat; Open Chat is inline in `client.js`; `aios_chat_container` holds only empty pins; workspace and DataSource and Publishing are derived; and the Container's only runtime effect is a prompt reminder (the review's "Finding #27" point).
- Current versus intended properties: chat-owned, derived and injected versus a kernel service with identity, persistence, lifecycle, cross-app visibility, role/scope enforcement, declared secret scopes and worker/subagent inheritance.
- Boundaries: base under the kernel; execution state composes with session/goal truth; the guard enforces container policy and returns `ruleId + unlock`.
- Before extraction, define: Container service contract; storage replacement; guard enforcement; app binding; resource graph; FlowGate placement (candidate only).

The peer review's next step is adopted: record this finding and the dependency-inversion decision, then produce the Container service contract as the next reviewed change. No extraction or implementation starts from this record.

## 6. What must be defined before extraction

All six items are addressed as a proposed contract in [aios-container-service-contract-2026-12-30.md](aios-container-service-contract-2026-12-30.md), with proposed fields and open owner questions marked rather than decided:

1. **Container service contract**: identity, persisted resources, lifecycle, read/update API, app binding, and policy.
2. **Storage domain**: replace the chat-scoped pin store with a persisted container store; link sessions to `containerId`; one container to many sessions.
3. **Guard enforcement**: container-aware `ctx.tools.guard` with act-as principal resolution, role/scope grants, structured denies and unlock hints. No prompt-only enforcement.
4. **App binding**: apps declare container requirements and read the active container through the core service; Open Chat's tab becomes a view.
5. **Resource graph and MCP connections**: repo/docs/artifacts/secret scopes/MCP connections and tool scopes, plus connection health and OAuth/bearer handling; this is where the Watchdog MCP connection fix lands.
6. **FlowGate**: remains a candidate; reserved policy section only if adopted.

Two additional prerequisites are made explicit because the owner's requirement depends on them:

- **User role and scope data model.** Today there is only global `activeAccountId`, profile roles `admin`/`user`, and group roles `owner`/`admin`/`customer`. There is no session-to-user binding and no role-to-tool/scope mapping. The contract proposes the inputs and effective-policy algebra, but the actual role/scope matrix and the session-to-user binding are owner decisions.
- **Watchdog MCP connection ownership and auth.** The connection registry is currently a Watchdog-owned storage domain registered globally with the MCP manager. Container scoping requires a core connection contract (or a frozen cross-bundle service) and per-tool scopes; OAuth exists in the installed DSH runtime but not in the Watchdog connection schema/UI or in `docs/WATCHDOG.md` (stale 0.2.2-rc.5 note).

## 7. Decisions and open questions

**Recorded direction (2026-12-30):**

- Containers are first-class kernel objects outside Open Chat and usable anywhere in the AI OS.
- Any agent with access to a container receives the tools of its user role and scope.
- Watchdog MCP connections are part of the same fix.
- The target Container service is defined before extraction; no app extraction is authorized by this finding.

**Still not decided / deferred (not answered here):**

- The 11 P-22-01 open questions remain deferred.
- Registry and base user-administration placement remain separate owner decisions.
- Role-to-scope matrix, session-to-user binding, container sharing/access grants, effective-policy default, persistence backend, lifecycle/mode names, first-class view placement, OAuth vs bridge implementation, and the App/Watchdog extraction order are listed as open questions in the contract (section 15). No recommended defaults are recorded as decisions.

**No product code, app extraction, profile or credential change was made in this record.** The review findings JSON is unchanged. The only operational change made with this finding is removal of the two dead staged MCP connections described in section 8.

## 8. Operational state and cleanup

On 2026-12-30 the staged connection store held two dead enabled connections, `cfwatch` and `CloudflareMCP`, both pointing at `https://mcp.cloudflare.com/mcp` with the Vault ref `CLOUDFLARE_API_TOKEN`. Both failed with `InsufficientScopeError: Insufficient scope: required "user:read account:read"`. They were created during the T-864 board-import access investigation and are not needed. Cleanup: both were removed from Watchdog Connections. The working profile-level `cloudflare` MCP connection and the loopback `watchdog` MCP server were not touched. No credential values were read or written. The underlying connection/OAuth fix is defined in the contract (section 8), not implemented in this record.

## 9. Next step

1. Owner reviews this finding and the [Container service contract DRAFT](aios-container-service-contract-2026-12-30.md), and answers the open questions required before implementation.
2. If the direction is accepted, promote the relevant contract parts into a reviewed plan/spec (a non-evidence change: commit, then fresh independent review), then implement Phase 1 (kernel Container service, storage, guard, first-class Container view) without extracting apps first.
3. Then fix the Watchdog MCP connection contract (connection service boundary, OAuth support, per-tool scopes, dead-connection cleanup already done) and bind connections into containers.

No extraction, no code implementation and no owner-decided answer is implied by recording this finding.
