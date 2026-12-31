# Container role matrix — OPEN owner decision record

- **Recorded:** 2026-12-30 (UTC)
- **Status:** **SUPERSEDED 2026-12-30** by the owner-adopted six-role direction in [2026-12-30-container-role-matrix-adopted.md](2026-12-30-container-role-matrix-adopted.md) and the attached [proposal](2026-12-30-container-role-matrix-proposal.md). This options draft is retained for history only; it records no decision and is no longer the open owner question.
- **Authority:** human owner (Jason Trindade), owner review 2026-12-30: *"Role scope defaults unrestricted for `admin` and `user` — this is the one real product gap left... Owner decision required: the role matrix (what `admin` vs `user` vs worker may do). Until recorded, role-based least privilege does not exist — only container-binding enforcement does."*
- **Related:** [container-first-class decision](2026-12-30-container-first-class.md), [Container service contract DRAFT](../audits/aios-container-service-contract-2026-12-30.md) §15 question 1, [implementation record](../audits/aios-container-service-implementation-2026-12-30.md), K-779.

## What already works (not waiting on this decision)

- Every attached session gets container-binding enforcement: MCP tools are allowed only for servers bound to its container (plus a per-connection `allowedTools`), then narrowed by the container's `policy.allowedTools` / `deniedTools` and any non-null role/connection grants.
- `admin` and `user` role grants are stored in `aios_containers.roleGrants` and editable in the Containers app (patterns use `*`; empty = inherit all). Group membership roles (`owner`, `admin`, `customer`) can also carry grants; all applicable non-null grants intersect, so a group can only narrow.
- Container access is separate: admin/owner have access; others need an access grant (`principalId`, `role`, or `groupId`, level `use` or `manage`).
- **Current default (until this decision):** `admin: {tools:null, connections:null}`, `user: {tools:null, connections:null}`. A `user` attached to a container with `board`, `cloudflare`, `identity`, `microsoft_learn`, `watchdog` bound has the same tool surface as an `admin` in that container.

## What the owner must decide

1. **Profile role `admin`:** confirm admin keeps all non-MCP tools, all bound MCP servers, and container management (create/rename/close/delete, bind/unbind, attach/detach any session, role-scope and access grants). Should admin also be unrestricted for tools, or subject to a deny list (for example no direct credential-value tools)?
2. **Profile role `user`:** choose the non-MCP tool set and whether every bound MCP server is usable or only a role-allowed subset.
3. **Worker sessions (`kind: worker`):** inherit the parent principal's role grants only (never more), or get a separate `worker` grant key? Who may attach a worker? Should worker grants be narrower than the parent (for example no container/role administration)?
4. **Group membership roles (`owner`, `admin`, `customer`):** map them to the same role keys, or keep groups only as container *access* grants (as today) and base tool scope solely on the profile role?
5. **Unknown/new role keys:** deny (fail-closed) or inherit the `user` grant? What happens when there is no role grant at all?
6. **Where the matrix is owned:** the existing `aios_containers.roleGrants` document and Containers app editor (implemented), or a separate profile/group policy record? If it stays in `aios_containers`, the owner should confirm the role matrix is a container-service setting rather than a profile-editor setting.
7. **Approval ordering and catalog:** the guard denies before dispatch after approvals; confirm this remains acceptable or require a DSH pre-execute hook so approval never appears for a denied tool.

## Candidate options for `user` (owner may choose, amend or supply an explicit list)

Patterns are tool-name globs; `mcp__*` is only reachable through container-bound servers. Admin stays unrestricted in both options unless the owner adds restrictions.

| Surface | Option A — read-only user | Option B — workspace collaborator |
|---|---|---|
| `read`, `glob`, `grep`, `web_search`, `web_fetch`, `skill`, `ask_user_question`, `todo_write`, `present`, `container_status` | allowed | allowed |
| `write`, `edit`, `pwsh`, `bash` | denied | allowed |
| `cua_run_code` (computer use), `video_reviewer`, `agent`/`subagent`/agent-team tools | denied | denied (or allowed by explicit owner list) |
| `mcp__watchdog__*`, `mcp__identity__*` | denied | denied unless bound and explicitly granted |
| Other bound MCP servers (for example `board`, `cloudflare`, `microsoft_learn`) | container-bound only | container-bound only |
| Container administration (create/rename/close, bind/unbind, attach other sessions, role scope, access grants) | `use` only (own attach/detach) | `use` only (own attach/detach) |

Both options still require the role grant to be recorded in `roleGrants.user`; until then the default is unrestricted. A separate proposed option is an explicit allowlist supplied by the owner (for example `read, glob, grep, web_search, web_fetch, ask_user_question, todo_write, container_status, mcp__board__*`).

## Proposed worker rule (for confirmation)

- A worker attachment inherits the attaching parent principal's applicable role grants; no separate `worker` grant is required.
- Workers may never exceed the parent: role grants and container policy intersect as for any attached session.
- Only the container owner, an administrator, or a `manage` grant holder may attach a worker under another session's parent; the parent must already be attached to the same container.
- Automatic parent discovery is not wired (DSH exposes only the executing `agent.id`); workers attach explicitly under the parent in this slice.

## Recorded outcome (to be filled only after the owner decides)

- **Decision date / authority:** _pending_
- **Admin tools / connections:** _pending_
- **User tools / connections:** _pending_
- **Worker rule:** _pending_
- **Group role handling:** _pending_
- **Unknown role behavior:** _pending_
- **Matrix storage owner:** _pending_

Until this record is completed and signed by the owner, the role-scope default remains `{tools:null, connections:null}` for `admin` and `user`, and no least-privilege claim is made for role-based access. Container-binding enforcement is independent of this decision and is live.
