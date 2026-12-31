# AI OS | Container role matrix

**T-866 · Revised 30 December 2026 · Proposed owner decision · Open**

The six roles describe who authorizes work and who carries it out. Each Container separately records access to its resources. Administrative titles alone confer no access to private content.

## 1. Six roles

| Role | Scope | Responsibility | Boundary |
|---|---|---|---|
| **Super Admin** | Installation | Set system policy, appoint administrators, approve integration types and maintain recovery. | Requires a separate grant to use private resources. |
| **Admin** | Named organization | Manage users, groups, applications and budgets within that organization. | Cannot change installation policy or administer another organization. |
| **User** | Account | Create personal Containers, work with shared resources and delegate permitted tasks. | Cannot manage an organization through a Container grant. |
| **Host** | Trusted runtime | Verify identities, enforce policy, attach sessions, dispatch authorized calls and record outcomes. | Cannot originate business decisions, grant itself access or approve a request. |
| **Agent** | Delegated objective | Plan work, invoke permitted tools and coordinate Workers within the assigned budget. | Cannot extend its mandate or approve its own plan. |
| **Worker** | Specific task | Execute assigned operations against named targets and return results. | No standing access, administration, approval or further delegation. |

**Human roles** are Super Admin, Admin and User. **Machine roles** are Host, Agent and Worker. Store their identifiers as `super-admin`, `admin`, `user`, `host`, `agent` and `worker`. Only the trusted runtime can establish a machine identity. A human may hold several assignments in different scopes.

### Authority matrix

| Action | Super Admin | Admin | User | Host | Agent | Worker |
|---|---|---|---|---|---|---|
| Set installation policy | Yes | No | No | No | No | No |
| Appoint organization admins | Yes | No | No | No | No | No |
| Manage users and groups | Yes | Own org | No | No | No | No |
| Create a Container | Scoped | Scoped | Scoped | Dispatch | Scoped | No |
| Grant Container access or bind a connection | Owner | Owner | Owner | Dispatch | No | No |
| Use tools on private resources | Scoped | Scoped | Scoped | Dispatch | Scoped | Task only |
| Delegate work to Workers | Scoped | Scoped | Scoped | Dispatch | Scoped | No |
| Approve restricted actions | Scoped | Scoped | Scoped | No | No | No |
| Enforce policy at dispatch | No | No | No | Yes | No | No |
| Expand own authority | No | No | No | No | No | No |

**Yes** applies within the role's assigned scope. **Scoped** requires a separate permission for the specific action and target. **Owner** requires a separate Container ownership assignment. **Dispatch** means the Host executes a validated request on another identity's behalf. It acquires no independent business authority.

When an Agent creates a Container under explicit delegation, the Host assigns ownership to the authorized human custodian. The Agent receives only the access specified by that delegation. A human approver must have approval authority for the exact action. Final acceptance of T-866 remains with the designated human owner.

### Example in a shared desktop

A paid user administers Agency A and works on a transaction for Agency B. They also have a temporary invitation to view a report in Agency C. In B, the user asks an Agent to summarize the transaction. The Host checks the assignment and allows a Worker to read the named documents. The Worker can return the summary. It cannot open the next customer's file, send the report or change permissions. The user's Admin assignment in A and paid plan add no authority in B.

## 2. Groups, relationships and subscriptions

A group is a collection of accounts that can receive scoped grants. It has no login, tool execution or approval authority. Offer these five presets in the interface and allow custom groups.

| Preset | Stored as | Suggested default | Limits |
|---|---|---|---|
| Agency | Organization with a group ID | Named owner, admins and members | Only explicitly shared containers. Organization administration alone gives no access to individual files. |
| Employee | Active relationship to that agency | Use assigned containers and edit assigned work through approved tools | No access to other cases, membership changes, billing or publication by default. |
| Customer | Relationship to a named case or account | View own shared results, upload requested documents and submit designated forms | Exclude internal notes, staff tasks, other customers and general file browsing. |
| Subscriber | Plan entitlement | Enable purchased applications, usage limits and worker concurrency | No grant to any private container, tool credential or other account's data. |
| Guest | Expiring invitation | View one explicitly shared artifact | No container listing, session attachment, tool execution, resharing or worker dispatch. |

Keep each group ID paired with its membership role and status. Use `owner`, `admin` and `member` for group administration. A group admin manages that group only. Organization Admin and Container Owner require separate assignments. Membership in one organization has no effect on another.

Retain the existing `agency` and `agents` group types during migration. Convert a legacy customer membership to a member with a customer relationship only when the intended case or account is known.

## 3. Container access levels

These levels apply to human accounts, directly or through an active group membership. An Agent or Worker receives only a limited delegation from an authorized human. Ownership and management rights never pass to a machine.

| Action | View | Use | Manage | Owner |
|---|---|---|---|---|
| Read shared content | Named items | Assigned scope | Assigned scope | Owned scope |
| Attach or detach a confirmed personal session | No | Yes | Yes | Yes |
| Run tools or edit assigned resources | No | Explicit grant | Explicit grant | Explicit grant |
| Request a Worker | No | If delegated | If delegated | If delegated |
| Rename, pause or resume | No | No | Yes | Yes |
| Revoke another session in this container | No | No | Yes | Yes |
| Share access, bind approved connections or change container policy | No | No | No | Yes, within installation limits |
| Permanently close, delete or transfer ownership | No | No | No | Confirmed human owner |

A grant can cover a single object. A guest's artifact share never grants container browsing. Keep self-attachment disabled until the Host verifies session ownership. A manager can revoke a session without being able to assume another person's identity. Assign an accountable human custodian to each organization-owned Container.

**Tool defaults.** Start with scoped reads, interaction and presentation. Permit edits through approved resource-specific tools. Treat shell access, computer control, identity administration, infrastructure changes and Worker dispatch as separate permissions. An explicitly configured developer container may authorize isolated coding tools, including shell where needed. A bound server sets an upper limit. Grant specific operations and check their targets, such as board read for one project. Avoid blanket server wildcards.

## 4. How the Host decides

1. **Verify identity.** Resolve the authenticated human, session owner, executing identity and target Container. Reject missing, disabled, unknown or mismatched identities. A profile change requires fresh authorization.
2. **Match access to the target.** Require a direct grant or a qualifying active membership. All selectors in a grant must match together. A group ID and a role must match the same membership. Independent grants are alternatives. Explicit denials take precedence.
3. **Apply limits.** Check installation rules, organization scope, Container policy, connection binding, allowed operation, target and Watchdog restrictions. Missing required policy or a missing grant means deny. Apply purchased feature and budget limits separately.
4. **Constrain delegation.** Limit the Agent to the human's current permissions and original mandate. Limit the Worker to the Agent's current permissions, its assigned task and Worker policy. A direct human delegation uses the human as parent. Only the Host attaches a Worker to a verified parent in the same Container. Reject expired, detached or revoked delegations, including queued calls.
5. **Decide before prompting.** Filter the tool catalog and check eligibility before requesting approval. Run authorized routine work automatically. Bind required human approval to the actor, operation, target and parameters. Recheck at dispatch. Approval cannot override a denial.
6. **Record the result.** Log the authorizing human, Host, Agent and Worker IDs as applicable, parent delegation, Container, task, target, policy revision, outcome, reason and resource consumption. Exclude credentials and private payloads. Return only a minimal diagnostic when access cannot be established.

### Persistence and accountability

| Record | Authority | Required information |
|---|---|---|
| Human account | Profiles | Account ID, explicit system role, scoped memberships, status and plan |
| Container | Container service | Owner, grants, resources, connections and policy revision |
| Machine identity | Trusted runtime | Stable identity ID, role, runtime instance, parent or issuing authority, state and validity period |
| Delegation | Container service | Issuing human, parent, executing identity, permitted operations and targets, expiry, budget and revocation state |
| Execution event | Host | Decision, approval reference when required, duration, usage, resulting artifact or failure |

Preserve the identity and execution history after a task ends. Expire the execution authority. Closing Open Chat or changing models leaves the Container record intact. Detaching a Worker ends its authority even if an ordinary unattached human chat has a separate baseline.

Keep installation limits outside agent-writable project files. In storage and the editor, distinguish explicit inheritance, deny all and an allowlist. Blank or malformed values must never expand authority.

## 5. Migration and implementation review

**Existing installation.** Explicitly identify the verified installation owner for Super Admin. Map each remaining legacy admin to the organization they administer. Leave ambiguous assignments pending verification. Preserve a recovery path for the verified owner. On a personal installation, the same human can explicitly hold Super Admin and ownership of their personal Container.

These observations come from a static review of checkout `7868f52`. The six-role model above is the proposed change.

| Location | Observation and consequence |
|---|---|
| `lib/profiles.js` line 110 | A missing or empty account role becomes admin. Reserve Super Admin creation for verified setup or an authorized recovery process and migrate legacy records explicitly. |
| `index.js` lines 1133–1145 and `lib/containers.js` lines 653–698 | Group IDs and roles are flattened and grant selectors match independently. Keep paired memberships and separate profile and organization role names. |
| `lib/containers.js` lines 32–35, 305–320 and 752–792 | Null defaults leave admin and user unrestricted by role. Role grants only narrow. A read-only global role would also prevent employee edits. Define a maximum and require positive, scoped action grants beneath it. |
| `client.js` lines 10290–10295 and 10433–10440 | A deny-all list can display as blank and save as null. Preserve the policy mode on an unchanged save. |
| `index.js` lines 1426–1455 | Create, attachment, updates, delete and role administration need distinct authorization checks. Enforce identical limits on initial values and later changes. |
| `index.js` lines 1472–1495 and `test/container-acceptance.test.mjs` lines 131–144 | T8 expects no container-guard denial after detachment. Prove the dispatcher terminates the worker or rejects the next call. Ordinary unattached human chats can retain their own baseline. |

## 6. Acceptance tests for the next review

| Test | Required result |
|---|---|
| Installation and organization | Super Admin can appoint an Admin. Admin can manage users in the assigned organization only. Neither can open an unshared private Container. |
| User ownership | A User can share their own Container within policy. A manager can pause it but cannot grant access, bind connections or transfer ownership. |
| Host authority | The Host dispatches an authorized request, rejects a machine identity asserted by a caller and cannot supply human approval. |
| Agent delegation | The Agent creates a Container for its designated human owner when explicitly permitted. It cannot assign ownership to itself, increase its budget or delegate a broader scope. |
| Worker boundary | A Worker can return a result for the named task. Attempts to dispatch another Worker, change policy or approve work are denied. |
| Container persistence | Closing and reopening Open Chat preserves Container identity, resource grants and restrictions. Revoked grants stay revoked. |
| Same account, two agencies | Admin of A and customer in B can administer A only. A member of B cannot satisfy an admin-of-B grant using their title in A. |
| Two customers, one agency | Each may submit to their own case. Neither can list the other's records or read internal notes. |
| Paid plan and guest expiry | Upgrade changes purchased features or limits only. Expired share fails on the next access, even in an open session. |
| Worker delegated by Admin | A Worker can read the one assigned case. It cannot use the Admin's membership privileges or open an unassigned case. |
| Parent loses access | The next queued worker call is denied or canceled after revocation, detachment or expiry. No external action occurs. |
| Account switch and malformed role | The previous session gains no authority from a newly active Super Admin. Missing and unknown roles receive no operational permissions. |
| Policy editor and legacy migration | Deny-all survives save, restart and reload. No migration silently broadens access or locks out the verified owner. |
| Approval and automation | Routine authorized actions complete without prompts. A denied action never dispatches. A changed target invalidates any prior approval. |
| Alternate entry points | Create, update, legacy API, app and tool paths enforce the same resource and action restrictions. |

Record the expected decision, observed decision and actual side effect for each positive and negative case. Run a two-account live check in addition to service tests. Confirm that a completed task can be traced from the authorizing human through the Host, Agent and Worker to its output and cost. Keep the original failed review intact and review the new candidate separately.

## Reference points

- [NIST SP 800-162, attribute-based access control](https://csrc.nist.gov/pubs/sp/800/162/upd2/final)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP AI Agent Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/AI_Agent_Security_Cheat_Sheet.html)

This proposal leaves the repository, runtime permissions, owner signoffs and T-866 review ledger unchanged.
