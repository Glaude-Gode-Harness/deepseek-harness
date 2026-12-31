# Container role matrix — owner-adopted six-role direction

- **Recorded:** 2026-12-30 (UTC)
- **Authority:** human owner (Jason Trindade), owner message of 2026-12-30 and attached proposal `AIOS-T866-Container-Role-Matrix-Proposal (1).md`
- **Status:** **Owner-adopted direction for design and implementation planning.** The six-role model, access levels, Host decision process and worker boundaries below are the target. Implementation in `lib/containers.js`, `lib/profiles.js`, `index.js`, `client.js` and the plan is **not yet done**; the existing T-866 review blockers remain until the new slice is built and reviewed.
- **Supersedes:** the OPEN options draft [2026-12-30-container-role-matrix.md](2026-12-30-container-role-matrix.md) and the "role matrix open" status in [2026-12-30-container-first-class.md](2026-12-30-container-first-class.md).
- **Attached source:** [2026-12-30-container-role-matrix-proposal.md](2026-12-30-container-role-matrix-proposal.md) (owner-provided proposal, retained verbatim; sha256 `3806022457b982360ca2a29f5488d646c21d79f89cce5bdaeb984db879053f6b`).
- **Task:** P-22 / G-199 / T-866 follow-up; new implementation slice T-868 under G-201.

## Owner statement

> "This will provide a lot of clarity. The Host(Container) can have workers and they are re-usable so this would be one. You pin the resources to a container, deploy a worker in the container, and then they do the work. This fits the system and answers the questions about the Kernal and Shell Roles and accounts. Super-Admin can own the Kernel and Shell as Containers."

## Adopted roles

Store identifiers as `super-admin`, `admin`, `user`, `host`, `agent`, `worker`. Human roles are Super Admin, Admin and User; machine roles are Host, Agent and Worker. Only the trusted runtime establishes a machine identity; a human may hold several assignments in different scopes.

| Role | Kind | Scope | Responsibility | Boundary |
|---|---|---|---|---|
| **Super Admin** | Human | Installation | Set installation policy, appoint admins, approve integration types, maintain recovery; owns the Kernel and Shell Containers. | Requires a separate grant to use private resources. |
| **Admin** | Human | Named organization | Manage users, groups, applications and budgets within that organization. | Cannot change installation policy or administer another organization. |
| **User** | Human | Account | Create personal Containers, work with shared resources, delegate permitted tasks. | Cannot manage an organization through a Container grant. |
| **Host** | Machine | Trusted runtime / Container | Verify identities, enforce policy, attach sessions, dispatch authorized calls, record outcomes; hosts reusable Workers in its Container. | Cannot originate business decisions, grant itself access or approve a request. |
| **Agent** | Machine | Delegated objective | Plan work, invoke permitted tools, coordinate Workers within the assigned budget. | Cannot extend its mandate or approve its own plan. |
| **Worker** | Machine | Specific task | Execute assigned operations against named targets and return results; pinned into a Container and reusable across task deployments. | No standing access, administration, approval or further delegation. |

### Owner clarifications: Kernel, Shell, Host Container and reusable Workers

1. **Super Admin owns the Kernel and the Shell as Containers.** The Kernel and Shell are first-class Containers (platform Containers), not implicit root privileges. Access, policy, resources and lifecycle are recorded like any other Container; only the Super Admin (or an explicitly delegated administrator) can own or manage them.
2. **The Host is a Container that can have Workers.** The trusted runtime Container can host reusable Worker identities. A Worker is an identity/role deployed into a Container, not a one-off chat session.
3. **Operating flow:** pin the resources to a Container (repo/docs/artifacts/MCP connections), deploy a Worker into that Container, assign a task/delegation with named targets, and the Worker executes. Results and execution events return through the Host to the delegating human/Agent.
4. **Workers are reusable, authority is not standing.** Reusing a Worker identity across tasks never carries standing access; each deployment gets a fresh task-scoped delegation with expiry, budget, permitted operations, named targets and revocation state. Revocation/detachment/expiry stops the next queued call and any external action.
5. **Ownership and management never pass to a machine.** When an Agent creates a Container under explicit delegation, the Host assigns ownership to the authorized human custodian; an Agent or Worker cannot own, administer or approve a Container.
6. **Administrative titles alone confer no access to private content.** Admin of one organization/agency adds no authority in another; group membership roles and profile roles are separate, paired memberships must match together.
7. **Super Container product bundle.** A product is shipped as a Super Container; each repository gets its own child Container with pinned resources, and those Containers are part of the Super Container. Containment is recorded but grants no implicit access; Workers are scoped to the repository Container they are deployed into. Recorded in [2026-12-30-super-container-product-bundle.md](2026-12-30-super-container-product-bundle.md) (D-SUPERCONTAINER-01..07, D-CONTAINER-13). Implementation not yet coded.

## Access levels

| Action | View | Use | Manage | Owner |
|---|---|---|---|---|
| Read shared content | Named items | Assigned scope | Assigned scope | Owned scope |
| Attach or detach a confirmed personal session | No | Yes | Yes | Yes |
| Run tools or edit assigned resources | No | Explicit grant | Explicit grant | Explicit grant |
| Request a Worker | No | If delegated | If delegated | If delegated |
| Rename, pause or resume | No | No | Yes | Yes |
| Revoke another session in this Container | No | No | Yes | Yes |
| Share access, bind approved connections or change Container policy | No | No | No | Yes, within installation limits |
| Permanently close, delete or transfer ownership | No | No | No | Confirmed human owner |

A grant can cover a single object (for example one artifact, case or project). Guest artifact shares never grant Container browsing. Self-attachment stays disabled until the Host verifies session ownership. Every organization-owned Container has an accountable human custodian.

## Groups and presets

Five presets (custom groups allowed): **Agency** (organization with a group ID), **Employee** (active relationship to that agency), **Customer** (relationship to a named case/account), **Subscriber** (plan entitlement only, no private Container/tool access), **Guest** (expiring invitation to one explicitly shared artifact; no listing, attachment, tool execution, resharing or worker dispatch). Keep group IDs paired with membership role and status; use `owner`, `admin`, `member` for group administration. Retain legacy `agency` and `agents` types during migration; convert legacy customer memberships only when the case/account is known.

## Host decision order (target)

1. Verify identity — authenticated human, session owner, executing identity, target Container; reject missing/disabled/unknown/mismatched; re-authorize after profile change.
2. Match access to target — direct grant or qualifying active membership; all selectors in a grant match together; independent grants are alternatives; explicit denials win.
3. Apply limits — installation rules, organization scope, Container policy, connection binding, allowed operation, target, Watchdog restrictions; missing required policy or grant = deny; purchased feature/budget limits separate.
4. Constrain delegation — Agent ≤ human's current permissions and mandate; Worker ≤ Agent's current permissions + assigned task + Worker policy; only the Host attaches a Worker under a verified parent in the same Container; reject expired/detached/revoked delegations including queued calls.
5. Decide before prompting — filter tool catalog and check eligibility before approval; routine authorized work runs automatically; approval is bound to actor/operation/target/params and rechecked at dispatch; approval cannot override denial.
6. Record result — authorizing human, Host, Agent, Worker, parent delegation, Container, task, target, policy revision, outcome, reason, resource use; exclude credentials/private payloads; minimal diagnostic on failure.

## Persistence and accountability

| Record | Authority | Required information |
|---|---|---|
| Human account | Profiles | Account ID, explicit system role, scoped memberships, status, plan |
| Container | Container service | Owner, grants, resources, connections, policy revision |
| Machine identity | Trusted runtime | Stable ID, role (`host`/`agent`/`worker`), runtime instance, parent/issuer, state, validity period |
| Delegation | Container service | Issuing human, parent, executing identity, permitted operations/targets, expiry, budget, revocation state |
| Execution event | Host | Decision, approval reference when required, duration, usage, artifact/failure |

Container identity, resource grants and restrictions survive closing Open Chat, model changes and compaction. Detaching a Worker ends its authority even when an ordinary unattached human chat keeps its own baseline. Installation limits stay outside agent-writable project files; storage/editor distinguish explicit inheritance, deny-all and allowlist; blank/malformed values never expand authority.

## Gap against the current checkout (`7868f52` baseline; proposal §5)

| Area | Current state | Required change |
|---|---|---|
| Profile roles | `lib/profiles.js` has `admin`/`user`; a missing/empty role becomes `admin`; no `super-admin`; no org-scoped admin. | Explicit role set `super-admin`/`admin`/`user`; reserve Super Admin creation for verified setup/recovery; never default missing/unknown to admin; migrate legacy admins explicitly; add organization scopes. |
| Memberships/grants | `index.js` `resolveActingPrincipal` flattens `groupRoles`/`groupIds`; `lib/containers.js` matches selectors independently. | Preserve paired memberships (group ID + membership role + status + relationship/preset); a role selector must match the same membership; stop flattening. |
| Role defaults | `DEFAULT_ROLE_GRANTS` null for admin/user; role grants only narrow. | Add explicit policy modes (`inherit` / `deny-all` / `allowlist`); positive scoped action grants beneath a role maximum; no implicit grant from title; blank/malformed ≠ allow. |
| UI policy editor | Deny-all list can render blank and save as null. | Preserve policy mode on unchanged save; tests for deny-all across save/restart/reload. |
| Access levels | `use` / `manage` only; owner/admin implicit. | Add `view`, `use`, `manage`, `owner`; separate rename/pause, revoke session, share/bind/policy, close/delete/transfer; ownership/management never pass to machines; accountable human custodian. |
| Create/attach/update/delete | Handlers have distinct checks after the SEC-001 fix, but no `view`/`owner`, no distinct close/transfer, no org scope. | Dedicated authorization per operation; identical limits on initial values and later changes; owner-confirmed close/delete/transfer. |
| Machine identities & delegation | No `host`/`agent`/`worker` identities, no delegation or execution-event records; guard only resolves the active human profile. | Trusted-runtime machine identities; delegation records with expiry/budget/targets/revocation; Host dispatch; execution events; queued-call rejection after revocation/detach/expiry. |
| Workers | Manual session attachment (`kind: worker`, `parentSessionId`) in Container attachments; not reusable identities. | Reusable Worker identities deployed in a Container (Host/Kernel/Shell/app Containers); task-scoped delegation per deployment; Worker ≤ Agent ≤ human; no standing access/admin/approval/delegation. |
| Worker detachment | T8 expects no denial after detachment (worker becomes unattached and falls outside container guard). | Dispatcher must terminate the Worker or reject its next call on detach/revocation; unattached human chats keep their baseline; tests must assert the next worker call is denied. |
| Kernel/Shell | No platform Containers; bootstrap/profile roles implicit. | Kernel and Shell as first-class Containers owned by Super Admin; recovery path for verified owner; platform policy stored outside agent-writable project files. |
| Groups | `agency`/`agents` types; group roles owner/admin/customer; no presets/relationships. | Five presets Agency/Employee/Customer/Subscriber/Guest; group roles owner/admin/member; relationship scopes; migration. |
| Tool defaults | Container policy `allowedTools`/`deniedTools`; connection `allowedTools`; role grants patterns; null unrestricted. | Scoped reads/interaction/presentation default; edits via resource-specific tools; shell/computer control/identity admin/infrastructure/Worker dispatch separate; bound server = upper limit; no blanket server wildcards; catalog filtered before approval; approval rechecked at dispatch. |
| Audit/accountability | `container_status`, evidence docs, guard rule IDs; no execution-event ledger. | Execution event record per authorized call with human/Host/Agent/Worker, delegation, Container, task, target, policy revision, outcome, reason, usage; redact credentials/private payloads. |

## Implementation slices (proposed, pending plan review)

1. **Schema/contracts + migration:** role identifiers, access levels, policy modes, membership pairs, machine identities, delegation, execution event, Container worker attachments, Kernel/Shell Container types; migration of existing accounts/groups/containers; deny-all/blank semantics.
1a. **Super Container / repository children:** Container kind (including `super-container`), parent/member relation, repository child Containers, product-level resources and release/export; standalone Containers remain valid (D-SUPERCONTAINER-01..07).
2. **Profiles + org scopes:** explicit Super Admin bootstrap/recovery, org admin scopes, group presets/relationships, migration of legacy roles.
3. **Container service authorization:** six-role/access-level checks for create/attach/use/manage/owner/close/delete/transfer/policy/bind; positive scoped grants; paired membership matching; Kernel/Shell platform Containers owned by Super Admin.
4. **Host Container + reusable Workers:** machine identities, deployment in a Container, task delegations (targets/expiry/budget/revocation), dispatch, worker termination/cancellation on detach/revoke, execution events.
5. **Guard/catalog/approval:** enforcement order from proposal §4; role maximum + Container policy + connection upper bound + allowed targets; catalog filtering before approval; dispatch recheck; approval cannot override denial.
6. **UI:** policy editor mode preservation, Container access levels, Worker deployment/delegation view, Kernel/Shell Containers (Super Admin), preset groups, minimal diagnostics.
7. **Acceptance:** implement the proposal §6 matrix (installation/org, user ownership, Host authority, Agent delegation, Worker boundary, persistence, two agencies, two customers, paid/guest expiry, delegated Worker, parent loses access, account switch/malformed role, policy editor/migration, approval/automation, alternate entry points) with expected/observed/actual-side-effect records; run a two-account live check; trace a task from human → Host → Agent → Worker → output/cost.

## Status and next step

- **Owner direction:** provided; this record adopts it for design.
- **Implementation:** not started in this turn; T-866's existing review failures (SEC-001 fix pending review, REP plan/schema/workflow/diagram/spec/journey/task-gate integration, policy signoffs) remain. The six-role work is a new slice T-868; it should be planned/reviewed before code changes, and it needs the already-requested plan/schema integration.
- **Prior role-matrix options draft:** superseded, retained for history.
- **Open implementation choices (not owner policy):** exact organization/relationship schema, migration mapping of legacy admins/customers, Worker runtime implementation details (existing subagent/Agent Teams vs new worker service), and the first Kernel/Shell Container resource set. These should be settled in the plan/schema review, not invented in this record.
- **Super Container addition (owner, 2026-12-30):** recorded in [2026-12-30-super-container-product-bundle.md](2026-12-30-super-container-product-bundle.md); `lib/containers.js` has no `kind`, parent/member relation or product/release fields yet, so schema/migration/implementation remain open in the slices above.
