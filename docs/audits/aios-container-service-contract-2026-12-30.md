# AI OS Container service contract (DRAFT for owner review)

**Status:** DRAFT for owner review. Not approved, not implemented, and it authorizes no app extraction, profile change or credential change. It defines the proposed kernel Container service and the role/scope-scoped tool and Watchdog MCP connection contract. Section 15 lists the decisions the owner must make; nothing here answers a deferred P-22-01 question.

**Date:** 2026-12-30 (UTC)

**Owner direction:** "containers work ... moved outside of Open Chat into a first class object that can be used anywhere in the AI OS ... Any agent with access to a container would then have access to the tools of their user role and scope." Also: "we need to fix the MCP connections for watchdog as well."

**Related records:** [dependency-inversion finding](aios-container-dependency-inversion-finding-2026-12-30.md), [target architecture](aios-target-architecture-core-app-split-2026-12-30.md), [extraction plan](aios-core-app-extraction-plan-2026-12-30.md), Peer Review #1 (owner-pasted 2026-12-30), board G-199/T-865.

## 1. Purpose and scope

This contract defines what a first-class Container is in the AI OS, who owns it, how it persists and relates to sessions, workers and apps, how it declares resources and MCP connections, and how its policy together with the acting user's role and scope controls which tools an agent can use.

In scope:

- Kernel Container service: identity, persistence, lifecycle, resource graph and policy.
- Attachment of DSH sessions, agents, workers/subagents and apps to containers.
- Effective role/scope tool policy and guard enforcement, including structured denials and unlock hints.
- Watchdog MCP connection ownership, auth modes (including the stale OAuth limitation), per-tool scope and health, and container binding.
- App binding contract and migration from the current chat-owned `aios_chat_container` pins.

Out of scope for this record:

- Implementing the service, changing product code, extracting Open Chat/Watchdog/Browser/Canvas or any other app.
- Registry/store decisions, base user-administration redesign, FlowGate adoption or porting, base upgrades, provider deployments.
- Installing OAuth clients or `mcp-remote`, editing the daily desktop profile, or entering credentials.
- Answering the deferred P-22-01 questions or choosing a role/scope matrix for the owner.

## 2. Core boundary and ownership

The base DeepSeek Harness (`a27af8b2` / `0.4.0-rc.1` installed) provides the session log, goal service, tools registry and guard, sandbox, storage domains and MCP manager. The AI OS kernel/shell sits above it and provides the Container service, the connection boundary, the app registry and the owner-facing surfaces. Apps sit on top and attach to containers through the contract.

Proposed ownership:

| Concern | Owner | Notes |
|---|---|---|
| Container identity, records, resources, lifecycle, policy | Kernel Container service | First-class persistent object, not a tab in Open Chat. |
| Session/goal/conversation truth | DSH session log | The container stores attachments and execution policy, not a second transcript or goal store. |
| Tool registry and dispatch | DSH base | Kernel guard installs through `ctx.tools.guard` and evaluates container + role/scope effective policy. |
| MCP connections: definitions, health, tool catalog, auth modes | Core connection service contract with Watchdog as owner-facing administration UI (proposed; ownership decision open) | Watchdog is the Vault/connection admin surface; containers reference connections by immutable id/name. The current route `/api/aios-watchdog/connections` is shared with the Container view and cannot stay Watchdog-app-private. |
| Credential values | DSH Host credential seam / owner-only Vault | Only names/refs and OAuth credential handles live in connection or container records. No values in containers or logs. |
| Container view / management surface | Core shell surface (placement open) | Usable without Open Chat; Open Chat's current Container tab becomes a view. |
| Apps and their UIs | App bundles after the gated extraction | Apps declare container requirements and read the active container through the contract. |

The Container composes with the base; it does not duplicate or fork session/goal truth. Execution state in the container (attached sessions, workers and apps, active policy) is a projection/binding layer over the DSH session log.

## 3. Terminology

| Term | Meaning in this contract |
|---|---|
| Principal / acting user | The local profile account (`usr_...`) on whose behalf a session/agent executes. Resolved by the Host; never asserted by an agent. |
| Role and scope | A profile role (`admin`, `user`), group membership role (`owner`, `admin`, `customer`), and the explicit grants attached to them. Grants name tools, connection/tool scopes, container actions and other resource actions. The role-to-scope matrix is an owner decision (section 15). |
| Session / agent | A DSH chat session or delegated agent which executes tools. Each attached session has a `containerId` and an acting principal. |
| Container | Persisted first-class record with the identity, resources, policy, lifecycle and attachments defined here. |
| Attachment | Association of a session, worker or app with a container. One container can have many sessions/workers/apps; a session has at most one active container unless the owner decides otherwise. |
| Connection | An MCP server known to DSH's MCP manager (profile-inherited or staged through Watchdog), with transport, auth mode (none, Vault token ref, OAuth), health and tool list. |
| Tool | A DSH tool. MCP tools have the DSH name `mcp__<connectionName>__<toolName>`. Non-MCP tools have ordinary names (for example `pm_task`, `cua_run_code`). |
| Effective policy | The computed allow/deny decision for a principal + attached container + session/agent: role/scope grants intersected with container policy and bound connections, with any remaining per-agent rule as a restriction-only layer. |
| Guard | The `ctx.tools.guard` evaluation point that denies disallowed tool calls before dispatch and returns a structured ruleId, reason and unlock hint. |

"An agent with access to a container" means an agent session/worker attached to that container for an authorized principal. Access to the container never widens the principal's role or scope: a shared container grants another user only what that user's own role/scope permits inside the container.

## 4. Container record (proposed `aios.container/1`)

The following is the proposed record shape for review. Field names and value sets require review; the table after the example explains required semantics.

```json
{
  "schema": "aios.container/1",
  "id": "ctn_0123456789abcdef0123456789abcdef",
  "name": "Cloudflare board work",
  "revision": 3,
  "ownerUserId": "usr_0123456789abcdef0123456789abcdef",
  "createdAt": "2026-12-30T23:10:00.000Z",
  "updatedAt": "2026-12-30T23:10:00.000Z",
  "status": "active",
  "mode": "developer",
  "access": {
    "visibility": "private",
    "grants": [
      { "principalType": "user", "principalId": "usr_0123456789abcdef0123456789abcdef", "access": "owner" }
    ]
  },
  "resources": {
    "workspace": { "workspaceId": "ws_...", "cwd": "C:/Apps/ai-os-desktop-2027" },
    "repo": { "url": "https://github.com/deepseek-ai/deepseek-harness", "branch": "master", "commit": null, "provider": "GitHub" },
    "docs": [
      { "repo": "https://github.com/deepseek-ai/deepseek-harness", "commit": null, "required": true }
    ],
    "artifacts": [
      { "kind": "audit-report", "ref": "docs/audits/example.md", "sha256": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" }
    ],
    "connections": [
      { "connectionId": "cloudflare", "provider": "cloudflare", "allowedTools": ["search", "execute"], "required": true },
      { "connectionId": "board", "provider": "codings-lab-board", "allowedTools": ["*"], "required": true }
    ],
    "secretScopes": [
      { "credentialRef": "CLOUDFLARE_API_TOKEN", "provider": "cloudflare", "purpose": "Cloudflare MCP and API access", "required": true }
    ],
    "publishing": [
      { "provider": "cloudflare", "connectionId": "cloudflare", "destination": "Cloudflare account (governance)" }
    ]
  },
  "policy": {
    "allowedTools": null,
    "deniedTools": [],
    "requiredDocs": true,
    "stageGates": null
  },
  "execution": {
    "sessions": [
      { "sessionId": "session-...", "attachedBy": "usr_...", "attachedAt": "2026-12-30T23:10:00.000Z", "status": "active" }
    ],
    "workers": [],
    "apps": ["open-chat"]
  }
}
```

Field semantics:

- **Identity.** `id` is stable and opaque (`ctn_` + random hex); `name` is a display label and is not an identifier; `revision` is an integer CAS counter; `ownerUserId` is a profile account id; timestamps are UTC ISO instants and are server-generated.
- **Lifecycle.** `status` is proposed as `draft | active | paused | closed`; `mode` is proposed as `developer | player`. Exact values and transition semantics are an owner decision (section 15).
- **Access.** `visibility` is `private | shared`; `grants` map users or groups to `owner | edit | use`. A `use` grant permits attachment and execution; `edit` permits resource/policy changes; `owner` permits lifecycle and grant management. The container creator is the initial owner. Group grants expand to active members with a role defined by the role/scope decision; disabled/suspended members get no new access. `owner` does not imply access to another user's credentials or broader role/scope.
- **Resources.** Resources are declarations and pins, not secret values. `connectionId` is the immutable connection namespace; `allowedTools` is `["*"]` or a list of raw MCP tool names exposed by that connection; the full tool name is `mcp__<connectionId>__<tool>`. The effective allow list for an MCP connection is the declared subset intersected with the container policy and the principal's role/scope. `required: true` means a missing/unhealthy resource produces a structured denial/unlock, not a silent fallback. `secretScopes` lists names only (`credentialRef`); values live only in the Host credential seam/Vault. `docs` entries carry a repo and optional commit; secret values are never placed in URLs (existing `normalizeDocsRepo` rules still apply). The example uses `required: true` on docs to illustrate the proposed `requiredDocs` behavior; whether docs are required is a container policy choice.
- **Policy.** `allowedTools` is an optional container-level allowlist over full tool names (glob patterns allowed), `null` means no extra allowlist beyond role/scope and bound-connection rules; `deniedTools` always wins. `requiredDocs` is a proposed switch for requiring pinned docs; `stageGates` is reserved for FlowGate only if adopted. The exact default and precedence are open owner questions (section 15).
- **Execution.** `execution` is a projection/binding index of attached sessions, workers and apps and active policy. DSH session metadata carries `containerId`; session logs remain the conversation/goal truth. Workers/subagents inherit or get a child container with a restrictive subset (section 6). The record may store the projection or compute it from bindings; that storage choice is open.

The record is versioned by schema and revision. A write takes `expectedRevision`; a stale revision returns 409 and changes nothing.

## 5. Lifecycle and attachment

Proposed lifecycle:

| Transition | Actor | Effect |
|---|---|---|
| Create (`draft`) | Authenticated principal (creator becomes owner) | New container record with identity, owner, default private access and no execution. |
| Activate (`draft` -> `active`) | Owner or `edit` grant | Allows attachment and tool execution; required-resource readiness is checked and missing required resources surface through policy denials/unlock, not silent omission. |
| Pause (`active` -> `paused`) | Owner or `edit` | Tool execution and new attachments denied with a structured rule; sessions/resources are preserved. |
| Resume (`paused` -> `active`) | Owner or `edit` | Reactivates the same identity, resources and attachments. |
| Close (`active|paused` -> `closed`) | Owner | Terminal for execution: no new attachment or execution; record remains readable for evidence; no automatic deletion of DSH sessions or logs. Reopen/delete is a separate owner action if allowed. |
| Attach session | Principal with `use` access, or the owner | Adds the session to `execution.sessions`, records `containerId` on session metadata; one container to many sessions. |
| Detach session | Attaching principal, owner or `edit` | Removes the active attachment; does not delete the session, its log or container resources. |
| Attach worker/child agent | Session owner/principal as above | Child inherits the parent principal and container, or receives an explicit child container whose grants are a subset of the parent's. No ambient escalation. |

Invariants:

- Closing Open Chat, starting a new session, changing the model or compacting the conversation does not close, reset or fork the container. A new session attaches to the same container to continue the same execution environment.
- A container outlives its sessions. Closing the last session does not automatically close the container.
- A paused or closed container cannot execute tools. Detaching a session does not widen access.
- The container does not duplicate or replace the DSH session log. The session/goal truth remains in DSH; the container holds environment, resource and policy state.

## 6. Users, roles and scopes

Current facts (see the finding for line-level evidence): profile roles are only `admin` and `user`; group memberships carry `owner | admin | customer`; the active local profile account is global (`activeAccountId`); the live policy roster exposes agent id, status, preset and cwd only; there is no session-to-user binding and no role-to-tool/scope mapping. The current Watchdog policy is keyed by DSH session id plus a default, is server-level not per-tool, and allows all when no rule exists.

Required contract behavior:

1. **Acting principal.** Every session/worker attached to a container resolves to a local user (`usr_...`) and that user's role/memberships/grants. The Host resolves this binding; an agent or container record cannot self-assert a role or user. If the principal cannot be resolved, container-scoped tool calls fail closed with a ruleId/unlock; the user must resolve or the owner must decide the policy. The mechanism for binding a DSH session to a local profile account (single active desktop profile versus shared web profiles/groups) is an owner decision.
2. **Role and scope grants.** A role/scope grant policy maps principals (user, role and/or group) to allowed tools, connection/tool scopes, container actions and publishing actions. Its storage location and exact matrix are open; it may extend profiles/groups or the existing Watchdog policy store, but it must be Host-administered and owner-controlled.
3. **Effective tool access.** For a principal, session and container, the effective allowed tool set is computed as:
   - start from the principal's role/scope grants;
   - intersect with the container's explicit `policy.allowedTools` when not `null`;
   - for MCP tools, additionally require that the tool's connection is declared in `resources.connections` and that the raw tool is allowed for that connection (or `*`);
   - remove any `policy.deniedTools` and any remaining per-agent restriction rules;
   - block tools whose required resource is missing or unhealthy when the container policy marks the resource required;
   - apply the guard; no tool outside the resulting set executes.
4. **No widening through sharing.** A container's access grants never lend the owner's credentials, role or scope to another user. A shared container used by a lower-scope user produces that user's scope intersected with the container policy. An agent's preset is not a user role.
5. **Delegation.** A worker/subagent gets the parent's principal and container or a child container with a subset of grants; it never gains tools beyond the parent's effective set. Worker identity and container inheritance are enforced Host-side.
6. **Admin distinction.** Being an admin profile account grants administrative UI/management capabilities as decided by the role matrix; it does not silently grant unrestricted tools to agents acting in a container unless the role matrix says so. The owner's direct UI operations remain outside agent tool rules.

Open questions: role/scope matrix, session-to-user binding, group/role precedence, whether admin agents can bypass container tool policy, and the default allow/deny posture (section 15).

## 7. Effective policy and guard enforcement

The guard is the enforcement point. It runs Host-side for every tool dispatch by an agent/session/worker. Prompt text (including the current docs-repo system reminder) may remain as a view of container state but is never the mechanism that allows or denies a tool.

Proposed evaluation for a tool call:

1. Resolve the executing session/agent to its principal and attached container. If the call is from an agent requiring container context and no active attachment exists, deny `CONTAINER-NOT-ATTACHED`.
2. Check the principal has `use` (or higher) access to an active container. Otherwise deny `CONTAINER-ACCESS-DENIED`.
3. Build the role/scope allowed set for the principal; if the tool is not allowed, deny `ROLE-SCOPE-DENIED`.
4. For an MCP tool `mcp__<connection>__<tool>`, require the connection to be declared in the container and the raw tool allowed; otherwise deny `CONTAINER-CONNECTION-NOT-BOUND` or `CONTAINER-TOOL-NOT-ALLOWED`.
5. Apply container `policy.allowedTools` (if not `null`) and `policy.deniedTools`; check required resources:
   - required docs missing -> `CONTAINER-DOCS-UNPINNED` (proposed example rule);
   - required connection unhealthy/missing -> `CONNECTION-UNHEALTHY`;
   - otherwise allow.
6. Apply any per-agent restriction rule (if retained) as a denial that can only further restrict.
7. On allow, dispatch; on deny, return a structured result and do not execute the tool.

Proposed denial shape (extends the current `ToolGuardDenial`):

```json
{
  "reason": "Watchdog policy: tool \"mcp__cloudflare__execute\" is not allowed in this container.",
  "info": {
    "name": "WatchdogPermission",
    "code": "CONTAINER-TOOL-NOT-ALLOWED",
    "ruleId": "CONTAINER-TOOL-NOT-ALLOWED",
    "unlock": "Owner: add the tool to container policy and the user's role scope; or attach a container that permits it."
  }
}
```

Rule IDs and unlock hints are a proposed vocabulary; exact strings and UX are implementation detail subject to review. Denials must identify the rule and the unlock path without disclosing secret values or other users' private data.

Guarantees and current gaps:

- **Enforced before execution.** The tool body must never run after a deny. This is required even if the model sees the tool.
- **Fail closed.** If the container store, guard or principal resolution is unavailable, container-attached agents must be denied rather than falling back to allow-all. The owner's direct UI actions are outside agent policy, as today.
- **Catalog visibility.** Current DSH exposes the global tool catalog; the current Watchdog guard blocks execution but does not hide tools from the model catalog (`docs/WATCHDOG.md` section 1.8 limits). The contract's target is that an agent's available tools reflect its effective scope. Whether per-agent/per-container catalog filtering is implemented in Phase 1 or enforced by guard-only first is an open owner/architecture decision; guard enforcement is mandatory in either case.
- **Approval ordering.** DSH currently runs pre-execute policy and owner-approval resolution before the guard, so an approval prompt may appear before a denied tool is refused (`docs/WATCHDOG.md` section 1.8). The contract requires policy denials to be authoritative and, where feasible, resolved before an owner is asked to approve an already-denied call. The implementation must verify DSH hook ordering; this record does not claim it is solved.
- **Per-tool scopes.** Current Watchdog rules are server-level in the UI; the contract requires per-tool patterns (`mcp__<connection>__<tool>`) for role/scope and container policy, while the UI may continue to offer connection-level shortcuts.
- **No prompt-only rule.** Removing the docs reminder or losing container state must not grant access. The reminder may be kept as an informational projection of the container's docs resource.

## 8. Watchdog MCP connections and OAuth

### Current state (2026-12-30)

- The staged connection registry is the Watchdog-owned storage domain `aios_watchdog_connections`; enabled entries are registered globally with the DSH MCP manager and expose `mcp__<name>__*` tools to agents regardless of container, role or scope. The Container view only lists their status.
- The route `/api/aios-watchdog/connections` is used by both Watchdog and the Container view. The present Watchdog per-agent policy is the only tool guard and is empty at the time of this record.
- The two dead test connections (`cfwatch`, `CloudflareMCP`) used the Vault ref `CLOUDFLARE_API_TOKEN`, which lacks `user:read`/`account:read` for `mcp.cloudflare.com`; both failed with `InsufficientScopeError`. They were removed on 2026-12-30. The working profile-level `cloudflare` connection (bearer token with MCP read scopes; read-only for D1) and the loopback `watchdog` MCP server remain.
- The installed DSH runtime is `@deepseek-ai/dsh-mcp-manager` and `@deepseek-ai/dsh-mcp-client` `0.4.0-rc.1`. The installed client configuration includes `oauth` and the manager source handles OAuth credential keys and passes `entry.oauth` to the client config. The Watchdog native connection schema/UI still offers only None and Vault token ref, and `docs/WATCHDOG.md` section 1.7 plus T-782 still cite the older `mcp-manager 0.2.2-rc.5` OAuth limitation. That limitation is stale for the installed runtime; the Watchdog OAuth implementation is still absent.

### Proposed connection contract

A connection record (conceptual; exact field names to review) contains:

- immutable `id`/`name` used as the MCP tool namespace `mcp__<name>__<tool>`;
- transport (`streamable-http` or `stdio`), endpoint (URL or command/args/cwd) with no userinfo/query secrets;
- auth mode: `none`, `vault_ref` (credentialRef name only) or `oauth` (provider/credential handle, never a raw token in the record);
- connection-level allowed tool list (optional), required OAuth scopes/permission groups for health/preflight, and UI metadata;
- live health: state, tool count, last error (redacted), last checked timestamp;
- `createdAt`, `updatedAt`, `revision`, and origin (profile-inherited read-only in this UI, or staged in Watchdog).

Rules:

1. **Connection boundary is core.** The connection registry and its read/health API must be a core service contract (or a frozen cross-bundle service owned by Watchdog), not a private Watchdog-app route that containers and other apps call directly. Watchdog remains the owner-facing Vault and connection administration UI unless the owner later extracts it. This resolves the current shared `/api/aios-watchdog/connections` coupling before extraction.
2. **Container binding, not ambient exposure.** An agent's MCP tool access is derived from its attached container's `resources.connections` (and role/scope). An enabled global connection does not automatically become usable by an agent in a container. Existing profile-inherited MCP connections remain available to the owner/admin outside container-scoped agent calls; the contract defines how they appear in the connection catalog and may be bound to containers by id/name.
3. **Per-tool scope.** A container may limit a bound connection to specific tools (`allowedTools`), and role/scope may further restrict. The older server-level-only permission UI is insufficient for the target; role/scope and container policy must support per-tool patterns.
4. **Health and required resources.** Connections report health. A required connection that is unhealthy, missing or disconnected produces a structured policy denial/unlock for dependent tools; it never falls back to a broader connection or an ambient tool.
5. **No secret values.** Vault refs are names only; OAuth tokens/cookies are held by the DSH credential seam/manager. Neither the connection document nor the container record contains a secret value. Errors and responses are redacted.
6. **OAuth.** Add OAuth as an auth mode only if the owner chooses it; use the installed runtime's OAuth support with the owner completing browser authorization, and verify scopes per provider. If a provider or flow needs a bridge such as `mcp-remote`, that is an explicit owner decision and a separate implementation review; do not fake OAuth or fall back to a file-based admin key. A Vault-ref bearer remains valid for services/CI and existing connections. The stale `docs/WATCHDOG.md` OAuth statement and the T-782 limitation note must be corrected in the implementation slice.
7. **Connection lifecycle.** Renaming a connection changes its namespace and would break container pins and tool names; treat the connection name as immutable after first use, or define an explicit alias/migration with CAS and owner approval. Disabling/removing a connection that containers require must surface the dependency and deny dependent tools; it must not silently orphan them.

Minimum connection fix for the implementation phase (after owner review): surface connection health/error detail in the Watchdog UI; support OAuth and Vault-ref modes per the decision; per-tool allowlists; bind connections to containers with required/optional status; expose inherited versus staged connections consistently; update docs/tests; verify live with a working OAuth/token connection and a deliberately unhealthy one without leaving dead enabled entries.

## 9. Service interface and route contract (proposed)

The exact API names are a review detail. The proposed Host service surface is:

| Operation | Purpose | Authorization | Notes |
|---|---|---|---|
| `container.list({ principal, includeClosed? })` | List containers visible to the principal (own + granted). | Principal / role scope | Admin listing only if role matrix allows. |
| `container.get({ principal, containerId })` | Read a container record/projection. | Owner, grant, or admin role | No secret values. |
| `container.create({ principal, input })` | Create draft container with identity, owner, initial resources. | Authenticated principal | Creator becomes owner; validates names/resources. |
| `container.update({ principal, containerId, expectedRevision, patch })` | Update name, resources or policy. | Owner/edit grant | CAS; 409 on stale revision; resource validation. |
| `container.setLifecycle({ principal, containerId, expectedRevision, action })` | Activate/pause/resume/close. | Owner (edit for pause/resume if allowed) | Transitions per section 5. |
| `container.attachSession({ principal, containerId, sessionId })` / `detachSession` | Bind/unbind a session. | `use`/owner; Host resolves principal | Session must exist and belong to the principal; one active container per session unless decided otherwise. |
| `container.attachWorker` / `container.setChildScope` | Bind a worker/subagent or derive a child container. | Owner/parent session principal | Child grants must be a subset. |
| `container.effectivePolicy({ principal, containerId, sessionId/agentId })` | Read the computed decision for a principal/agent (Host/owner diagnostic). | Host/owner | No secret values; explains ruleId/unlock. |
| `container.assertToolAccess({ principal, containerId, sessionId/agentId, toolName })` | Guard evaluation for a tool call. | Host guard only | Return allow or structured deny; never dispatch on deny. |
| `connection.list / health / bind` | Connection catalog and binding operations. | Owner/admin UI; Host read for containers | Per section 8. |

Proposed routes for owner-facing UI (names subject to review): a new `/api/aios-containers` (or `/api/aios-container`) surface with owner/principal authorization, and compatibility handling for `/api/aios-chat/container`. The current `/api/aios-chat/container` GET/POST becomes a compatibility adapter over the Container service during migration, not the service's storage owner. Agent tool access is enforced in the Host guard; an agent is not given an owner-only management route. Requests that fail authorization must not reveal secret values or other users' private containers.

## 10. App binding and UI surfaces

- **First-class Container surface.** Add a core shell surface/window for Containers, outside Open Chat, accessible from the shell menu/workspace UI (home tile versus Admin/Workspace menu is an owner decision). It can list visible containers, create/open/attach, inspect resources and effective policy, and open Watchdog for connection management. It works with Open Chat closed.
- **Open Chat.** Its Container tab becomes a view over the same Container service for the active session's container. The docs-repo pin is edited/saved through the container service; the prompt reminder is generated from persisted container state as a view only. When an active container exists, the session attaches to it; the session metadata carries `containerId`.
- **Other apps.** Browser, Canvas, Watchdog, Video Reviewer, Project Manager and future apps read the active container via the core service/contract. Apps declare container requirements (required/optional resources and connections) in their manifest/registration; a missing requirement is reported, not silently invented. `aiosDesktopApps` app descriptors should carry these declarations when the shared contract is frozen. App extraction is not authorized by this contract.
- **Watchdog.** Remains the owner-facing Vault and connection administration UI, and shows container binding/health status through the core connection service.
- The first-class Container surface may be implemented in Phase 1 without extracting Open Chat; the extraction plan's gates still apply to app extraction.

## 11. Storage, migration and compatibility

- **Target store.** Replace the chat-scoped `aios_chat_container` single-document pins store with a dedicated container store (proposed name `aios_containers` or equivalent) holding `aios.container/1` records with identity, revisions and bindings. The exact backend (DSH storage domain, SQLite, or another local store) and multi-profile sharing are open decisions; the service contract hides the backend from apps.
- **Migration from pins.** The current live store is `{ version: 1, revision: 2, pins: {} }`; no real pin data exists in this workspace, but other profiles may have pins. A migration must be deterministic and idempotent: existing docsRepo pins keyed by workspace/directory/session need an explicit mapping to a container record and session attachment; no pin is silently discarded; the legacy store is retained read-only until verification; no secret values are involved. The migration policy (auto-migrate, start clean, or prompt the owner) is an open decision.
- **Session mapping.** Existing/new sessions without a `containerId` need a rule: attach to a default container for the workspace, create one on demand, or run without a container (and therefore without container-scoped MCP tools). The default behavior is an owner decision; no implicit creation of shared or credential-bearing containers.
- **Compatibility route.** `/api/aios-chat/container` remains as a compatibility adapter over the service during the transition. Its old response shape may be preserved for the Open Chat tab until the tab is migrated; direct writes to `aios_chat_container` by apps must stop once the service is live.
- **Backup and remote D1.** The local board/state is primary and the external D1 board is the paid external-backup feature (K-778). Whether containers are included in that external backup, and the scope of any sync, is a separate decision; this contract does not add container rows to D1 or change the paid-backup boundary.
- **Rollback.** The legacy store stays intact/readable; migration records a clear source-to-container mapping; if the service fails, no permissive fallback is allowed for container-attached agents.

## 12. Security, secrets and audit

- Container records, API responses, logs, errors and policy explanations contain resource names/refs and metadata only; never credential values, OAuth tokens, cookies or private keys.
- Secret entry stays owner-only in the Watchdog Vault / Host credential seam. OAuth authorization tokens are held by the credential seam/manager, not the container or connection document. Existing `.gitignore` and token-file rules remain.
- The connection layer and container service are Host-side. Agents cannot call owner-only management routes to widen their own policy; any agent-facing container operations are subject to the same authorization and guard.
- Audit container create/update/lifecycle/attach/detach/grant changes and guard denials (actor, principal, container id, revision, ruleId, unlock) without secret values. The existing owner audit / board event practices should be followed where applicable.
- The guard and policy service fail closed for container-attached agents when unavailable. No prompt-only security control is accepted.

## 13. FlowGate (reserved, candidate)

FlowGate remains a candidate (enabled false; not installed/adopted) and is not a prerequisite for this contract. If the owner adopts it, stage gates/progress envelopes can be represented in the container policy section (`policy.stageGates`, reserved above); the container service remains the ownership and enforcement locus. This contract creates no FlowGate integration and authorizes no adoption.

## 14. Phased delivery and acceptance criteria

Each phase is a separate non-evidence change: commit, then fresh independent review. No app extraction before the contract is reviewed and Phase 1 is in place.

**Phase 0 (this record).** Dependency-inversion finding and this DRAFT contract; board G-199/T-865; no code/extraction/profile change. Evidence acknowledged; review ledger PASS.

**Phase 1 (after owner review and an approved plan): core Container service and enforcement.**

- Persisted `aios.container/1` store and service operations; CAS and validation; migration adapter from `aios_chat_container`; session attachment/`containerId`; one container to many sessions.
- First-class Container surface outside Open Chat (create/open/attach/inspect); Open Chat Container tab becomes a view; docs reminder generated from persisted state as a view only.
- Principal resolution and role/scope policy inputs (per owner matrix decision); container-aware guard with the ruleId/unlock shape; fail-closed behavior; per-tool patterns; no ambient MCP access outside bound containers.
- Tests: create/activate/pause/close; attach/detach; new session attaches and inherits; close Open Chat/new session persistence; shared-container no-widening; out-of-scope tool denial with no execution; unbound connection denial; required docs/connection denial; per-agent restriction; worker/subagent inheritance; storage unavailable fail-closed; no secret values in records/responses; legacy route compatibility.
- Live verification on a non-daily test path or clean profile per the plan; daily `desktop` profile untouched unless the owner explicitly approves a live test step.

**Phase 2: Watchdog MCP connections and OAuth fix (after the connection ownership/OAuth decision).**

- Connection service contract/ownership; connection catalog includes inherited and staged connections; immutable names; per-tool allowlists; health/error surfacing; OAuth mode if chosen; Vault-ref bearer remains; OAuth no-fake and no file-based admin-key fallback.
- Container binding of connections with required/optional and health; policy denials for unhealthy required connections; removal of remaining dead connections; docs corrections (`docs/WATCHDOG.md`, T-782 note).
- Tests: bind and allow per tool; unbound tool denied; required unhealthy connection denies and unlock; optional unhealthy does not widen; OAuth flow (if chosen) with owner consent and redaction; connection rename/disable dependency behavior; no dead enabled connections after cleanup.
- Live verification as approved; no credential values in evidence.

**Phase 3: App binding and extraction.** Under the extraction plan and its gates: freeze the shared `aiosDesktopApps`/Container contract, migrate Open Chat's Container tab to the view, then extract apps in the recorded order (Open Chat pilot, Watchdog, Browser, Canvas, Video Reviewer, Memory, Project Manager, API/Design/Deliverables). Extraction is not authorized by this contract.

## 15. Open questions for owner decision (no defaults recorded)

These are decisions, not implementation details. They must be resolved before the relevant phase; none is answered by this draft.

1. **Role/scope matrix.** What tools, connections, container actions and publishing actions does each profile role (`admin`, `user`) and group membership role (`owner`, `admin`, `customer`) receive? How do multiple groups combine (union/intersection)? Where is the matrix stored?
2. **Acting user binding.** How does a DSH session/agent resolve to a local profile user in a single-desktop setup, in shared-account web profiles, and for worker/subagents? What happens when the binding is ambiguous or unavailable?
3. **Container access and sharing.** Who may attach to and use a container? Are group-shared containers in scope for Phase 1? What access levels and grant operations exist, and what is the owner/admin override?
4. **Effective policy defaults.** Confirm the intersection/no-widening model and choose the default posture: is `policy.allowedTools: null` plus bound connections the rule (MCP tools only from bound connections; non-MCP tools from role/scope unless container narrows), or is an explicit allowlist required? What is the default when no role/scope rule exists?
5. **Per-agent rules.** Should the existing Watchdog per-session rules remain as restriction-only rules, be migrated to role/scope policy, or be retired?
6. **Tool catalog visibility.** Must disallowed tools be hidden from each agent's model catalog in Phase 1, or is guard-enforced denial with a clear ruleId/unlock acceptable initially? What is the required behavior if DSH cannot filter per agent?
7. **Approval ordering.** Do you require denial before any owner approval prompt, and is a DSH pre-execute hook change acceptable to achieve it?
8. **Storage and backup.** Which store/backend and retention for containers; per-profile or shared storage; is container state included in the paid external D1 backup/sync, and if so under what scope?
9. **Migration and legacy routes.** Auto-migrate existing docs pins, start clean, or prompt? What default container do sessions without one attach to? When are `/api/aios-chat/container` and the Open Chat Container tab retired or retained as views?
10. **Lifecycle, mode and FlowGate.** Confirm lifecycle state names/transitions and `developer`/`player` mode semantics; is FlowGate adopted, and if so which stage gates live in container policy?
11. **First-class surface placement.** Should Container be a home tile, an Admin/Options-menu app, or both, and is it a core surface separate from the extracted apps? What does the first-class view show for a principal with multiple containers?
12. **Connection ownership and OAuth.** Is the connection registry a core service with Watchdog as admin UI, or Watchdog-owned under a frozen core contract? Implement OAuth natively in Watchdog Connections or use an external bridge (for example `mcp-remote`)? Which provider OAuth clients/scopes, and which connections must support OAuth first?
13. **Registry and user administration.** Confirm registry and base-user-administration decisions remain separate and identify which role/scope data belongs with profiles/groups versus a new policy store.
14. **Extraction order and Watchdog.** Confirm Watchdog's extraction timing and whether the first-class Container service must be in place before any app is extracted.

## 16. Current-state facts and references

The line-level facts and the dependency-inversion finding are in [aios-container-dependency-inversion-finding-2026-12-30.md](aios-container-dependency-inversion-finding-2026-12-30.md) section 3. Key references:

- `index.js`: Container store/snapshot/routes 59, 61, 839-874, 876-884, 1037-1069, 2664-2702; connection store/runtime/routes 470-543, 573-832, 643-656, 2589-2621; policy guard 2451-2467; profiles/roles 1845-1846, 1940-1968; live agents 1692-1715.
- `client.js`: APPS 2060-2073; `OPEN_CHAT_TABS` 2082-2088; ContainerPanel 3443-3675; rendered in Open Chat at 8528; docs reminder 8110-8121, 8140-8143.
- `lib/watchdog-policy.js`: rule selection and evaluation 110-145.
- `lib/profiles.js`: `PROFILE_ROLES` 21; group membership roles 165-166.
- `docs/WATCHDOG.md`: connections 277-330 (including the stale OAuth note); permissions 333-369 (limits); Watchdog MCP server 371+.
- Installed runtime package metadata: `@deepseek-ai/dsh-mcp-manager` and `@deepseek-ai/dsh-mcp-client` `0.4.0-rc.1`; client `oauth` config and manager OAuth handling.
- Owner direction: message 2026-12-30; [target architecture](aios-target-architecture-core-app-split-2026-12-30.md); [extraction plan](aios-core-app-extraction-plan-2026-12-30.md); Peer Review #1.

No implementation is implied. The next action is owner review of this draft and the finding, then the decisions in section 15 that are required for the first implementation slice.
