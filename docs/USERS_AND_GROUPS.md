# Users, Groups & Agency invitations

Current implementation status only. Approved scope: see users-groups-agency-plan.md (approved 2026-12-28, decisions 9.1–9.12). Agency groups are approved; this bundle currently does not implement them.

**Authority reference:** [plans/users-groups-agency-plan.md](../plans/users-groups-agency-plan.md) — approved by owner Jason on 2026-12-28, Option B staged, decisions 9.1–9.4, 9.5B, 9.6–9.12. The hosted `aios-account-service` implements phone-verified users, Agency groups, memberships, roles and invitations but is under the T-800 security hold and is **not accepted**.

**Claim rule:** [docs/STATUS_AND_SCOPE_RULE.md](STATUS_AND_SCOPE_RULE.md). Negative scope/status statements need an authority citation or a status-note label; no citation means no scope conclusion.

**Local-preview prototype (not the approved hosted Agency capability):** the AI OS Desktop User Manager adds admin/user roles and typed local group records (`agency`, `agents`) with owner/admin/customer memberships in `aios_profiles.json`. This does not implement the approved Agency authority: there is no hosted membership sync, cross-device invitation delivery, share-to-group, or agent tools. It is a local UI/data prototype only. Verification is recorded in `docs/audits/status-scope-parity-audit-2026-12-29.md`.

Board: P-27 goal **G-179**, tasks **T-791/T-793**, hosted build **T-792**.

## Intent

An agency owner should be able to create an **Agency** group, manage customers inside it, and invite customers to the platform. Customers join through an invitation and can belong to one or more agencies — the agency brings its customers, and the customer relationship becomes a network effect.

First intended customer: **Jeremy Lewis (AgentHouse AI)**. His contact details were supplied by the owner in chat and are deliberately not copied into this document; they belong in the invitation record when a real invitation exists.

## What exists today (the honest boundary)

- Accounts are **local profiles** in one DSH host (`aios_profiles.json`): name, email, verified phone, plan, local preview key, one desktop, one DSH workspace. **Phone verification is real** — Twilio Verify through the existing `glaude-harness-signup` Worker, called via the local Identity MCP server.
- The local desktop bundle now has **local-preview groups and memberships** in `aios_profiles.json` (typed `agency` and `agents`; roles `owner`, `admin`, `customer`; statuses `active`, `suspended`) managed from User Manager. It still has no cross-device invitation delivery in the desktop UI; a membership stored only on this host cannot reach Jeremy on his own device and is a local preview, not a platform invitation.
- The hosted [account service](../services/account-service/src/index.js) owns the cross-device authority: phone-verified users, Agency groups, memberships, roles and invitations. It is built and deployed under the T-800 security hold and is not accepted; see its release record.
- **T-790** (backlog) already scopes the missing server side: an account-service Worker + D1 with customers, API keys and the 50-free-request gate. Users and groups should live in **that** service, not in a second parallel directory.
- **T-787** (backlog) uses the Identity resource for owner approval and structured responses. The same stance applies here: the server decides; an agent or the desktop UI never decides permission locally, and no password, API key or OTP is collected through an invitation form.

## Reference: Cloudflare OS (inspected local copy)

Cloudflare OS (`cloudflare/cloudflare-os`) has users and a real sharing system built in. Two local checkouts were inspected: the AI OS repo-bundle copy (main at `f348329`) and the AI OS Cloudflare copy (main at `23385a1`). The two links the owner shared are `packages/ui/src/lists/nameGroups.ts` and `packages/ui/src/sharing/`.

- **`nameGroups.ts` is not access-control groups.** `groupByName` sorts list items by name under letter headings ("B", "C – F"); it is used for list presentation (workspaces, library, automations).
- **What is built in — sharing.** `packages/workshop-backend/src/sharing.ts` implements workspace/gadget collaborators and the permission graph. Roles are `build` (edit the workspace and invite) and `use` (use named gadgets, live or view-only). People are added one at a time by name/email; share links grant access to anyone with the link; the owner can set owner-invites-only; access is recomputed at open time (lazy revocation, no cascade); restricted data triggers a preflight caution. The types are in `packages/workshop-shared/src/api.ts` (`CollaboratorRole`, `CollaboratorGrant`, `CollaboratorAccess`, `PermissionEdge`, `CollaboratorInfo`; `addCollaborator(username, grant)`, `preflightShare`).
- **UI.** `packages/ui/src/sharing/MemberListItem.tsx` (a person row: avatar or group icon, name, role or access control), `AccessMenu.tsx` (change access / remove), `ShareNote.tsx` (info/success/caution note). `ShareWorkspaceDialog.tsx` invites people one at a time by name or email, lists members, manages roles and shows link access. `WorkspaceMemberList.tsx` hides the member list from a "use"-only viewer. `MemberListItem` accepts a group icon for display, but the backend grants are per user or per share link: **there is no stored named-group object** in the built-in sharing model. Admin access settings cover sign-ups, user search and view-only gadget sharing.
- **What we take.** A per-resource grant to a principal with a role; only owners/managers change access; role-scoped visibility (a customer does not see the roster); truthful share notes; invite by name or email; revocation effective at the next access check.
- **What we add beyond it.** Named groups (Agency) as a membership container **and a share principal**, cross-device invitations, and a hosted account service (Worker + D1) with owner/admin/customer roles. This is not Cloudflare OS and no Cloudflare OS code was copied; its LICENSE is in that repo.

## Product model

| Object | Meaning | Key fields |
|---|---|---|
| **User** | One person's platform identity. | `id`, name, email, verified phone, plan, timestamps. |
| **Group** | A named typed container; local preview supports `agency` and `agents`, hosted account-service currently has `agency`. | `id`, `type`, `name`, `description`, `ownerUserId`, `createdAt`. |
| **Membership** | A user's place in a group, with a role and status. | `groupId`, `userId`, `role`, `status` (`active` / `suspended`), `joinedAt`, `invitedBy`. One row per (group, user). |
| **Invitation** | A single-use, expiring offer to join a group. | `id`, `groupId`, `inviterUserId`, `channel`, `target` (email/phone), `role`, `tokenHash`, `expiresAt`, `status`, `acceptedBy`, `acceptedAt`, `createdAt`. |
| **Invitation event** | Append-only history. | `created`, `sent`, `resent`, `accepted`, `declined`, `revoked`, `expired`, `member_removed`, `role_changed`. |

### Roles in an Agency group

| Role | Can do | Cannot do |
|---|---|---|
| **Owner** | Manage the group, invite and remove admins/customers, transfer ownership, delete the group (future: billing). | — |
| **Admin** | Invite and remove customers; view the customer roster. | Delete the group, transfer ownership, change the owner. |
| **Customer** | Accept an invitation, see the agency name and own role, use their own AI OS. | See other customers or the agency roster. |
| **Invitee** (not yet a member) | Accept or decline the invitation they were sent; sees inviter, group name and role. | See members, groups, or anything else. |

**Multiple memberships are the point.** One user can be a customer of several agencies and an owner/admin of another. The platform must not assume one group per user.

## Invitation lifecycle (target)

`created → sent → pending → accepted | declined | expired | revoked`

1. Owner opens **Groups** → selects the Agency group → **Invite customer** → enters email and/or phone and role **Customer**.
2. The desktop calls the account service: `POST /groups/:id/invitations`. The service checks the caller is an owner/admin of that group, creates an invitation with a random token (at least 128 bits, stored only as a hash), an expiry (for example 7 days), the target, role and inviter, and records the `created` event.
3. Delivery is by **email link** or **SMS short link**. If email delivery is not connected yet, the owner can copy the link and send it personally; that is still a real invitation link, just hand-delivered.
4. The invitee opens `https://<account-host>/invite/<token>`. The page shows the agency name, inviter and role. The link is **not** the only factor: acceptance requires proving the invited contact — an SMS OTP to the invited phone (existing Twilio Verify route) or a verified email link. The invitee accepts or declines.
5. On acceptance the service matches or creates the user, re-checks invitation status, expiry and target, adds the membership exactly once, marks the invitation accepted and returns a user session. The same token cannot be used by a different user.
6. The invitee's desktop signs in to the account service (phone OTP) and syncing memberships lists the agency. The owner's **Groups** view changes the invitation to **Active** customer.
7. **Decline / revoke / expire** invalidates the token immediately. **Resend** rotates the token so the old link stops working. An expired invitation is shown as Expired and can be resent.

An invitation cannot change its group, inviter, target or role after creation, and accepting grants nothing beyond the invited role. The owner cannot be removed through member removal; ownership transfer is its own explicit action.

## Sharing: the agent's path (why groups matter)

The practical test is the user telling the agent "share this with the Agency group", or "add Jeremy to the Agency group so he can see it". The agent acts for the signed-in user against the account service; it never has authority of its own.

- **Resource** — anything with an owner and a stable id that can be shared: a DSH workspace, an app/gadget, a document, later a profile. `ownerUserId`.
- **Grant** — `resourceId`, principal (`user` or `group`), `role` (`view` / `use` / `edit`, or the resource's equivalent), `createdBy`, `createdAt`, `revokedAt`. A group grant applies to every active member of that group; when someone leaves or is removed, they lose it on the next access check (grants are not copied onto users).
- **Permission check** — the resource owner may share. Other users only if their own grant allows sharing (not by default). A group owner/admin may change membership, but a role in a group does not let a member re-share someone else's resource. The server checks every grant.
- **Agent tools (target)** — `groups.list`, `groups.members`, `groups.invite`, `share.grant`, `share.list`, `share.revoke`. The agent gets a result only after the server accepts or refuses; it never decides access. High-impact shares may require owner approval (T-787) or an explicit confirmation before the call.
- **User experience** — the user says "share this with my Agency group"; the agent shows the resource, the group, the role and who will gain access, then calls the grant API. The server returns granted / pending-invite / refused, and the UI states what happened.

**Rollout:** the account service first serves users, groups, memberships and invitations (this design's initial build). Resource grants are the next slice on that same membership foundation; they are not part of the first backend milestone.

## Security invariants

- The server checks owner/admin membership on every group mutation. The desktop UI is presentation only.
- Invitation tokens: at least 128 bits of randomness, stored hashed, single-use, expiring, bound to group + target + role. Never written to logs.
- Acceptance proves the invited contact: phone OTP to the invited number, or verified email. A different phone/email is refused.
- No passwords, API keys or OTP codes are collected by invitation forms or returned by the API. OTP entry stays in the client; secrets remain in the credential seam/Vault.
- Privacy: customers see only their own membership and the group name/role — not the customer roster. Owners/admins see the roster. No browsing across groups the caller does not belong to.
- Removal revokes the membership; later member-scoped calls are refused even if an old session token exists.
- Invite endpoints are rate-limited per caller, group and target; a preview reveals only minimal information for a valid token, and the API does not answer "does this email have an account?".
- Invitation and membership events are retained with the inviter/actor identity.

## Indicative data model (D1 / SQLite)

Sketch only — the real migration belongs with the T-790 account-service schema. Whether a "user" is the existing `customers` row or a separate table is a design choice; plan should live on the user, and the account-service still owns API keys and the 50-request counter.

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  phone_e164 TEXT UNIQUE,
  display_name TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  created_at TEXT NOT NULL
);

CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'agency',
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  owner_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE group_members (
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'customer')),
  status TEXT NOT NULL DEFAULT 'active',
  invited_by TEXT,
  joined_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE group_invitations (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  inviter_user_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'link')),
  target TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  accepted_by TEXT,
  accepted_at TEXT,
  created_at TEXT NOT NULL,
  last_sent_at TEXT,
  send_count INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX group_invitations_one_pending
  ON group_invitations (group_id, channel, target)
  WHERE status = 'pending';

CREATE TABLE group_invitation_events (
  id TEXT PRIMARY KEY,
  invitation_id TEXT,
  group_id TEXT NOT NULL,
  user_id TEXT,
  event TEXT NOT NULL,
  at TEXT NOT NULL
);
```

Notes: enforce one owner per group and "owner cannot be removed" in application code as well as schema; keep a single pending invitation per (group, channel, target); serialize acceptance in a transaction so two concurrent accepts cannot both add the membership.

## Indicative account-service API

Public, token in the path (no group data without a valid token):

- `GET /invite/:token` — preview: group name, inviter name, role, masked target hint, expiry.
- `POST /invite/:token/accept` — after OTP/email proof; returns user + membership + session. Idempotent for the same user; a second user is refused.
- `POST /invite/:token/decline` — marks declined.

Authenticated (session from phone/email sign-in):

- `GET /me` — user and memberships.
- `POST /groups` — `{ type: "agency", name }`; caller becomes owner.
- `GET /groups` — caller's groups with role/status.
- `GET /groups/:id` — group; roster only for owner/admin, otherwise name + own role.
- `POST /groups/:id/invitations` — `{ channel, target, role }`; owner/admin only.
- `GET /groups/:id/invitations` — pending/expired/revoked invitations without tokens (owner/admin).
- `POST /groups/:id/invitations/:invitationId/resend` — rotates token and re-sends.
- `POST /groups/:id/invitations/:invitationId/revoke` — owner/admin only.
- `DELETE /groups/:id/members/:userId` — remove a customer/admin; owner cannot be removed. Role changes follow the same permission rule.

Errors: `400` bad input, `401` not signed in, `403` not allowed, `404` unknown or not visible to the caller, `409` already a member or invitation already pending, `410` expired token, `429` rate limited.

## Desktop UI (target)

- **Groups** app (built-in, options-only, like Profile), under the right Menu: **My groups** (empty state "No groups yet."), **Create Agency group**, group detail with **Members**, **Invitations** and **Customers** sections.
- Owner/admin actions: **Invite customer** (email/phone, role), **Resend**, **Revoke**, **Copy link** when a delivery channel is not connected, **Remove customer**.
- Invitation status is shown truthfully: Pending, Sent (only when the service confirmed delivery), Accepted → Active, Declined, Expired, Revoked.
- **Invite acceptance** is a small hosted page on the account-service host (works on a phone): agency name, inviter, role, verify contact, **Accept** / **Decline**.
- **Profile** shows account-service sign-in state and memberships; signing out clears the local session token.

## Delivery stages

### Stage A — Hosted account service (the real capability)

Extend the T-790 Worker + D1 (or whichever account service the owner chooses) with users, groups, memberships and invitations alongside customers/API keys/request events. Add the public invitation routes and the desktop Groups app. **External prerequisites that need the owner's go-ahead before any change:** the target repo for the Worker (for example the existing `harness-signup` Worker repo or a new Worker), a D1 database, a public hostname/route for the accept page, and an email delivery choice (Cloudflare Email or another provider) — with copy-link as the always-available fallback. No Cloudflare resource, route or credential is touched by this design.

### Stage B — Local preview (implemented in User Manager)

The AI OS Desktop User Manager and profile Host route now manage local-preview accounts and typed groups backed by `aios_profiles.json`: admin/user roles, `agency` and `agents` groups, owner/admin/customer memberships, and owner preservation. This is still local to one host: it has no cross-device invitation link, email/SMS invite delivery, or hosted session, and must be labeled as a local preview. It does not replace the hosted account service's authority. The hosted Stage A Worker/API exists under its own security hold; the desktop Groups/invitation UI and linking the local profile to the hosted account remain separate work. Do not invite Jeremy to a local preview as though he had joined the platform.

## Open decisions for the owner

1. **Build order:** hosted account service now (real invites; grows T-790) vs local-preview Groups UI first.
2. **Where the account service lives:** extend the existing signup Worker repo or create a new Worker repo; which Cloudflare D1/hostname serves the public accept page.
3. **First invitation channel:** email link (needs an email sender/domain) vs SMS vs copy-link fallback first.
4. **Roles:** owner/admin/customer enough for the first slice? Can a customer belong to several agencies (recommended yes)?
5. **What a group shares beyond membership:** roster/identity only now, or shared workspaces/agents/templates later? What isolation rules apply between customers?
6. **Plan/billing link:** invited customers Free with the 50-request gate, or the agency pays? (Plan is a model only today; no billing exists.)
7. **Jeremy's invite:** confirm which contact(s) to use and that an invitation may be sent once the service exists.
8. **First sharable resource:** which resource should the agent be able to share with an Agency group first (a DSH workspace, an app/gadget, a document)?

## Out of scope for now

SSO/OAuth/social login, passwords, SCIM, nested groups, roles beyond the table above, billing, an email inbox, and treating a local `aios_profiles` account as a platform user or syncing local profile data across devices.
