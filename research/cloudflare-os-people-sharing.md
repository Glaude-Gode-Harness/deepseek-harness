# Cloudflare OS: users, groups, sharing and invitations — what is actually built in

**Scope and method.** Read-only source investigation for P-27 (AI OS Desktop). No packages installed, no builds or tests run, no existing repository modified. Primary revision: `cloudflare/cloudflare-os` at `https://github.com/cloudflare/cloudflare-os`, git `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24, "Dispose the stored hook callback after each firing (#1530)"). Secondary revision: the same repository at git `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15). Local checkout paths are not recorded (REP-016 sanitisation); the source is identified by repository URL + commit. All citations below are relative to the Cloudflare OS repository root unless marked **(ours)**, in which case they refer to this project's `docs/USERS_AND_GROUPS.md`.

**Drift between the two copies:** the people/sharing model is the same. Byte-identical at both commits: `nameGroups.ts`, the three `packages/ui/src/sharing/*` components, `user-directory.ts`, `admin-access.ts`, `admin-user-view.ts`, `auth/login-flow.ts`, `auth/device-session-handoff.ts`, `auth/device-session-callback.ts`, `WorkspaceMemberList.tsx`, `InviteField.tsx`, `AdminAccessSettings.tsx`. Changed: `sharing.ts` (904 → 902 lines, same API), `packages/workshop-shared/src/api.ts` (+235 lines), experimental `ShareWorkspaceDialog.tsx` (657 → 873 lines), production `ShareModal.tsx` (1992 → 2139 lines). This note describes the primary copy; the older copy supports the same conclusions about users, groups, roles, links, revocation and invitations.

**[Inference]** and **[Unknown]** mark things the code does not establish directly. "Cloudflare OS" below means this open-source repository, not Cloudflare's hosted internal deployment.

---

## Executive summary

- **Users are real and server-side.** Each account is a Durable Object keyed by a canonical id — the verified **email** for Cloudflare Access / OAuth sign-in accounts, the lowercased **username** for password accounts (`packages/workshop-shared/src/api.ts:1047-1056`, `packages/workshop-backend/src/user.ts:3835-3843`). Sign-in is password, allowlisted OAuth gatekeepers, or Cloudflare Access (`packages/workshop-backend/src/auth/config.ts:18-27`, `packages/workshop-backend/src/server.ts:1007-1085`).
- **A deployment-wide user directory exists, but it is a lazily-filled search/index, not an account registry.** Users search each other by name or id when the admin allows it; deployment admins can list users and workspaces and open audited, read-only, time-limited views of an account or workspace (`packages/workshop-backend/src/user-directory.ts:91-112`, `packages/workshop-backend/src/admin-access.ts:216-233`, `packages/workshop-backend/src/admin-user-view.ts:1-6`).
- **No named user groups exist.** There is no stored group, team, organisation, membership record, group admin, or group-as-share-principal anywhere in the two packages that implement identity and sharing. `packages/ui/src/lists/nameGroups.ts` is purely A–Z **display** grouping. The "Everyone in {workspace}" row with a group icon in the share dialog is a read-only aggregate of that workspace's editors, not a principal; "Anyone with your link" is the share-link row (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:522-529, 590-599`). Gatekeeper `{kind: "group", email}` is a **provider-reported audience** (e.g. a Google Group on a Drive/Gmail ACL), not a Cloudflare OS group (`packages/workshop-shared/src/gatekeeper.ts:350-359`).
- **Sharing is workspace + gadget sharing between an owner and individual collaborators.** Roles are `build` (full access to the workspace, including inviting people and managing one's own share links) and `use` (only render/interact with/export named gadgets' deployed UIs), with a `use` grant optionally limited to a static snapshot (`mode: "view"`). The owner is the implicit root (`packages/workshop-shared/src/api.ts:10360-10390`, `packages/workshop-backend/src/sharing.ts:9-13, 44-97`).
- **Access is a permission graph evaluated live.** A collaborator's access is the union of grants on edges reachable from the owner; an edge confers only while its sharer (or the creator of the link it came through) still holds `build`. Revocation is "lazy": removing a person or revoking a link severs only what grants them access, cascades nothing, keeps records, and anyone who becomes unreachable simply gets no access at the next open. Live sessions are then force-restarted and listings refreshed (`packages/workshop-backend/src/sharing.ts:15-23`, `packages/workshop-backend/src/overseer.ts:18040-18065`).
- **Share links, not invitations.** A share link is a capability URL (`#share=<key>`) redeemable by **any signed-in account** on the deployment: 128-bit random key, only its HMAC-SHA-256 hash stored, one or more keys per link, revocable (soft flag, no expiry), replayable, and not tied to any email or phone (`packages/workshop-backend/src/sharing.ts:291-367, 669-676, 714-749`, `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1218-1264`).
- **There is no invitation flow as this project defines one.** `addCollaborator` adds an **existing** account by exact username/email and returns `null` if none exists; the resulting grant is the whole "invitation". There is no invitation record, status, token, expiry, accept page, decline, resend, email or SMS delivery, and no "added to a workspace" notification. The platform's push notification service delivers only `task_completed` and `permission_requested` templates (`packages/workshop-shared/src/api.ts:7382-7392`, `packages/workshop-backend/src/overseer.ts:18015-18032`, `packages/workshop-backend/src/notification-service.ts:133-158`).
- **Two one-way policy latches exist on a workspace.** `ownerInvitesOnly` restricts access to people the owner added directly (share links stop working; only the owner may add people); `containsRestrictedData` puts the workspace in a locked-down mode and requires each collaborator to be verified by the relevant Gatekeeper. Both are set by a Gatekeeper observation, latched true, and never cleared (`packages/workshop-shared/src/gatekeeper.ts:2015-2049`, `packages/workshop-backend/src/overseer.ts:8559-8629`).
- **Admin settings exist for the deployment, not for groups.** Three toggles — Allow new sign-ups, Allow user search, Allow view-only gadget sharing — plus deployment-admin allowlists and audited read-only inspection of users/workspaces, with bounds fixed by environment variables (`packages/workshop-frontend-experimental/src/settings/admin/AdminAccessSettings.tsx:11-54`, `packages/workshop-backend/src/admin-access.ts:52-75, 159-184`).
- **No multi-tenant, agency, customer or cross-deployment structure.** One deployment has one user namespace and one directory. The README describes an internal Cloudflare OS meant to be copied as "Your Company OS", not a hosted multi-org product (`README.md:1-3, 18`). **Named groups, memberships, expiring invitations, hosted acceptance, and tenancy are additions this project must build; Cloudflare OS does not imply them.** (License: Apache-2.0, `LICENSE:1-3`; see section 8.)

---

## 1. Users and auth

### 1.1 What a user is

- A user is a **User Durable Object** created per account. Its profile is an `AiChatAuthorInfo`: `type: "user" | "agent" | "gadget"`, `id` (the canonical user identifier, e.g. `"kenton@cloudflare.com"`), and `name` (display name) (`packages/workshop-shared/src/api.ts:8024-8038`). An account additionally stores `created`/`createdAt` flags, a password verifier, sessions, connected gatekeeper accounts, etc. (`packages/workshop-backend/src/user.ts:528-550, 674-692`).
- **Profile id is the identity key:**
  - Cloudflare Access and OAuth-gatekeeper accounts: the verified **email** (`profile.put({ type: "user", name: email.split("@")[0], id: email })`), and the User DO is addressed with `idFromName(email)` (`packages/workshop-backend/src/user.ts:539-546, 694-717`; `packages/workshop-backend/src/auth/login-flow.ts:206-222`).
  - Password accounts: a **username**, normalised to lowercase and restricted to `^[a-z][a-z0-9_]*$`, stored as the DO name (`packages/workshop-backend/src/user.ts:3835-3843`; `packages/workshop-backend/src/server.ts:1042-1045, 1070-1075`).
- The initial display name is the email's local part for email accounts, or the display name supplied at sign-up for password accounts; the user can later change it with `setOwnDisplayName` (`packages/workshop-backend/src/user.ts:542-546, 682-686`; `packages/workshop-shared/src/api.ts:1084-1085`; `packages/workshop-backend/src/server.ts:183-185`). A separate optional commit email is not identity (`packages/workshop-shared/src/api.ts:1087-1091`).
- No phone identity, phone OTP, email-verification code or password-reset RPC was found in these packages (searched for reset/verify-email identifiers). "Phone" appears only as a push-notification device subscription (`packages/workshop-backend/src/user.ts:747-754`). Email is verified only insofar as Access/OAuth asserts it. **[Inference]** password accounts have no verified email at all.

### 1.2 How accounts are created / connected

| Path | Entry point | Gates | Profile id |
|---|---|---|---|
| Password sign-up | `PublicApi.createAccount(username, displayName, passwordHash)` | refuses behind Cloudflare Access; password auth must be enabled; admin `signupsEnabled`; `normalizeUsername` | username (`packages/workshop-backend/src/server.ts:1057-1085`; `packages/workshop-backend/src/user.ts:674-692`) |
| OAuth gatekeeper sign-in | `PublicApi.startGatekeeperLogin(vendorId)` → popup → `/connect/handoff` → `confirmLogin(ticket, nonce)` | vendor allowlisted via `AUTH_GATEKEEPERS` and advertising `providesAuth`; verified email required; admin `signupsEnabled` for first-time creation | email (`packages/workshop-backend/src/auth/config.ts:18-27`; `packages/workshop-backend/src/auth/login-flow.ts:1-35, 191-243`; `packages/workshop-backend/src/user.ts:694-730`) |
| Cloudflare Access | `PublicApi.authenticateFromCfAccess()` | `CF_ACCESS_AUD`/`CF_ACCESS_ISS` set; server verifies the Access JWT (`access.ts`, not read here); existing accounts can sign in even when signups are closed | email (`packages/workshop-backend/src/server.ts:1007-1032`; `packages/workshop-backend/src/user.ts:528-550`) |

- **Signups off means no new accounts, existing users still sign in** on all three paths (`packages/workshop-backend/src/server.ts:1066-1068`; `packages/workshop-backend/src/user.ts:529-538, 705-706`; `packages/workshop-backend/src/auth/login-flow.ts:219-229`).
- Password auth can be disabled to force OAuth (`DISABLE_PASSWORD_AUTH=true`, ignored if no auth gatekeeper is configured) (`packages/workshop-backend/src/auth/config.ts:90-98`).
- OAuth sign-in grants are minimal/transient, except Cloudflare, where signing in also links the account for AI Gateway billing (`packages/workshop-backend/src/auth/login-flow.ts:26-35, 230-237`). "Connected accounts" in the rest of the product (Gmail, GitHub, …) are separate gatekeeper connections, not user identities.

### 1.3 Sessions

- Session token format is **`<canonical user id>:<secret>`**. `PublicApi.authenticate(token)` splits it, addresses `UserDurableObject.idFromName(userId)`, and the User DO looks up the session by `tokenId`, the SHA-256 hash of the secret (`packages/workshop-backend/src/server.ts:990-1005`; `packages/workshop-backend/src/user.ts:501-526`; `packages/workshop-backend/src/storage-schema/user-storage.ts:78-85`).
- `LoginSessionRecord` has `created`, optional `expiresAt`, optional `pendingUntil`. Its comment says: "Device sessions expire server-side; legacy browser sessions have no expiry." Browser sessions created by password or gatekeeper sign-in pass no expiry (`packages/workshop-backend/src/storage-schema/user-storage.ts:78-85`; `packages/workshop-backend/src/user.ts:552-556, 659-672, 691, 729`). Native device sessions last **30 days** (`packages/workshop-backend/src/user.ts:71-72`).
- **Passwords:** the client derives an argon2id hash (fixed service salt + username), sends only that; the server stores SHA-256 of it and compares it to the stored verifier in constant time (`bytesEqual` accumulates XORs) (`packages/workshop-shared/src/api.ts:118-144`; `packages/workshop-backend/src/user.ts:293-302, 659-692`).
- **OAuth sign-in** bridges the gatekeeper callback to the browser through a `PendingLogin` Durable Object: the nonce lives only in the popup's `sessionStorage`; the callback delivers the session token under a fresh ticket hash; the popup confirms with ticket + nonce; the waiting tab polls `receive()` and gets the token once, single-use; nothing is released if the ticket/attempt is missing, expired or failed (`packages/workshop-backend/src/auth/login-flow.ts:1-35, 87-175`; `packages/workshop-shared/src/api.ts:56-105`).
- **Device sign-in handoff** lets an already signed-in browser hand its session to the native desktop app (`beginDeviceSessionHandoff(publicKey, state)`): a 2-minute, single-use transfer encrypted to the app's per-attempt P-256 key (ECDH → HKDF-SHA-256 → AES-GCM, `state` as associated data), delivered only by a same-origin POST navigation carrying a one-use ticket to the fixed `https://os.cloudflare.app/oauthredirect` or to a desktop app's `127.0.0.1:<port>/oauthredirect` loopback listener. Access deployments hand an Access JWT instead of a Workshop session (`packages/workshop-backend/src/auth/device-session-handoff.ts:1-39, 63-100`; `packages/workshop-backend/src/auth/device-session-callback.ts:12-79`; `packages/workshop-backend/src/user.ts:558-657`; `packages/workshop-shared/src/api.ts:1074-1082`). This is **session transfer for an existing user, not an invitation**.
- Deployment admins can see a user's session count/list (created, expiresAt, pendingUntil) in the read-only admin user view (`packages/workshop-backend/src/admin-user-view.ts:216-229`). No "sign out all devices" RPC was found in the parts read. **[Unknown]** whether one exists elsewhere.

### 1.4 Cloudflare Access

- Access is optional. If `CF_ACCESS_AUD` is set, `ServerConfig.authMode` is `"cfAccess"` and the client uses `authenticateFromCfAccess()`; password login and sign-up throw, and Access signs the user out (`packages/workshop-shared/src/api.ts:4962-4969`; `packages/workshop-backend/src/server.ts:102-104, 1034-1040, 1057-1067`). Otherwise `authMode` is `"token"` and the client keeps the session token it was given.
- Access identity is the email; the User DO is created on first use when signups are open (`packages/workshop-backend/src/server.ts:1007-1032`; `packages/workshop-backend/src/user.ts:528-550`). JWT verification internals were not read. Native device handoff can carry the Access JWT rather than a Workshop session (`packages/workshop-backend/src/server.ts:174-182`; `packages/workshop-backend/src/auth/device-session-callback.ts:1-15`).

### 1.5 User directory and admin listings

- `UserDirectoryDurableObject` is a deployment-wide singleton (`getByName("")`) with three lazy tables: `users` (id, name, search_text, rev), `user_activity` (created, last_login), `workspaces` (id, title, owner_id, search_text, created, last_active, rev) (`packages/workshop-backend/src/user-directory.ts:113-139`).
- It **fills as the product is used**: each User DO mirrors its profile and login activity here (at most hourly), each workspace reports its title/owner when opened; Durable Objects cannot be enumerated, so "an account is listed once it has started a session since the directory began recording accounts for user search". It calls itself "a finding aid, not a record" (`packages/workshop-backend/src/user-directory.ts:91-112`; `packages/workshop-backend/src/user.ts:464-499`).
- **Collaborator search:** `AuthenticatedApi.searchUsers(query, excludeIds)` does case-insensitive substring matching over display name and id, returns at most **10** records, rejects queries over 1000 characters/newlines and more than 1000 excluded ids. It always excludes the caller. It returns `[]` while the admin has user search turned off (`ServerConfig.userSearchEnabled`), but exact username/email invites still work (`packages/workshop-backend/src/user-directory.ts:7-13, 222-237`; `packages/workshop-backend/src/server.ts:139-150, 189-193`; `packages/workshop-shared/src/api.ts:1043-1056, 1094-1106`).
- **Admin listings:** `AdminApi.listUsers()` and `listWorkspaces()` read the same directory regardless of the user-search toggle; paged, 50 by default / 200 max, with name/title clamped to 1000 characters; records carry `created`, `lastLogin`, `isAdmin` (users) or `owner` (workspaces). Because the directory is lazy, an account/workspace never used again is never listed (`packages/workshop-shared/src/api.ts:1035-1041, 2330-2371, 3820-3841`; `packages/workshop-backend/src/user-directory.ts:246-323`).
- **No UI for `listUsers`/`listWorkspaces`/`inspectUser` was found** in `packages/workshop-frontend` or `packages/workshop-frontend-experimental` (searched for those calls; the experimental admin settings pages contain no user list). **[Unknown]** whether a separate internal admin app exists. The directory/search UI that does exist in the production frontend is `packages/workshop-frontend/src/features/user-directory/` (files present; not read for this note).
- `UserDirectoryRecord.id` is documented as "email for Access / sign-in accounts, username for password accounts" (`packages/workshop-shared/src/api.ts:1047-1056`).

### 1.6 Admin settings, admin views and access bounds

- **AdminAccessSettings** ("People" and "Sharing" groups) exposes exactly three switches (`packages/workshop-frontend-experimental/src/settings/admin/AdminAccessSettings.tsx:11-54`):
  - **Allow new sign-ups** — "When off, people who have an account can still sign in, but no new accounts can be made."
  - **Allow user search** — "Let people find others by name or email when they share a workspace. When off, someone is only invited by their exact username or email. Applies to each person the next time they connect."
  - **Allow view-only gadget sharing** — "Let people share a read-only snapshot of a gadget, which shows its saved data without checking whether whoever opens it may use its connections. When off, a gadget is only shared for full use, and view-only shares stop opening until this is turned back on."
- Defaults: signups **true**, user search **false** (and when user search is not explicitly configured it defaults to the opposite of signups), snapshot sharing **true** (`packages/workshop-backend/src/storage-schema/admin-settings-storage.ts:198-200`; `packages/workshop-backend/src/admin-config.ts:401-411`). The same values reach the client as `ServerConfig.signupsEnabled`, `userSearchEnabled`, `snapshotSharingEnabled` (`packages/workshop-shared/src/api.ts:4948-4994, 2083-2090`).
- **Deployment admins are static allowlists, not groups:** `ADMINS` names admins (case-insensitive for ASCII), `SUPER_ADMINS` names the subset allowed to approve reading a workspace's content without the owner (`packages/workshop-backend/src/auth/config.ts:29-64`). `AuthenticatedApi.getAdminApi()` returns null to non-admins (`packages/workshop-shared/src/api.ts:1886-1895`).
- **Admin inspection is read-only by construction and audited:** `inspectUser`/`inspectWorkspace` require a non-blank reason, mint a time-limited view, record the open and every call in the deployment-wide admin audit log, and expose only read operations (`packages/workshop-shared/src/api.ts:3843-3884`; `packages/workshop-backend/src/admin-user-view.ts:1-6, 35-55, 67-144`). The admin user view returns profile, created, lastLogin, isAdmin, counts, workspaces, connected accounts (without credentials), models, sessions, blueprints and diagnostics — no group or role data (`packages/workshop-backend/src/admin-user-view.ts:146-284`).
- **Admin access is bounded by environment, not by the admin's own setting:** `ADMIN_WORKSPACE_ACCESS_MAX` defaults to `"metadata"`, allows `"content"` only when set, and fails closed to `"off"` on anything invalid; an admin's chosen level is held to the lower of chosen and max. `ADMIN_WORKSPACE_WRITES` (only the exact string `on`) gates workspace writes separately (`packages/workshop-backend/src/admin-access.ts:52-75, 135-142, 159-184`). View calls re-check expiry and current admin status (`packages/workshop-backend/src/admin-access.ts:296-308`).

---

## 2. Groups: what exists

### 2.1 `nameGroups.ts` is display grouping only — confirmed

- The file's own doc comment: "items by name, A to Z, under the letters they start with, as fine as there are enough of them for: a letter with `enough` names is a group of its own ('B'), and one with fewer is gathered up with the letters after it ('C – F')… Names that start with no letter come first." The helper `initialOf` extracts the first letter (or `#`) and the implementation only sorts and buckets (`packages/ui/src/lists/nameGroups.ts:3-47`).
- It is imported only as a list-arrangement function:
  - `packages/workshop-frontend-experimental/src/workspaces/workspaceList.ts:42` (workspaces, "Name" order)
  - `packages/workshop-frontend-experimental/src/workspaces/libraryItemList.ts:17`
  - `packages/workshop-frontend-experimental/src/library/templateList.ts:45`
  - `packages/workshop-frontend-experimental/src/library/libraryList.ts:154`
  - `packages/workshop-frontend-experimental/src/automations/automationList.ts:65`
  - re-exported from `packages/ui/src/index.ts:26`; tested in `packages/ui/src/lists/nameGroups.test.ts`;
  - described as list ordering in `packages/workshop-frontend-experimental/AGENTS.md:2079`.
- **It has nothing to do with access control, permissions, membership or identity.**

### 2.2 "Group-looking" rows that are only display

- `MemberListItem` has an optional `icon` prop: "For a group in place of a person, drawn by this rather than by initials", plus `name`, `role`, `you`, `detail`, `access` (`packages/ui/src/sharing/MemberListItem.tsx:5-20, 34-41`). That is the component the owner likely saw.
- **"Everyone in {workspace title}"** — shown by `ShareWorkspaceDialog` only when sharing a **gadget** and the workspace has editors (`gadget && editors.length > 0`). It uses `icon={UserGroupIcon}`, `role="Can edit"`, and `detail` = the one editor's name or "`N` people". `editors` are collaborators whose effective `access.role === 'build'`. It has no `access` prop, no menu, no click handler: it is an informational roll-up meaning "the workspace's editors can edit this gadget too, because build covers every gadget" (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:118-122, 522-529`; `packages/workshop-frontend-experimental/src/gallery/SharingPreview.tsx:253, 267`). It is **not selectable when inviting** and is not stored anywhere.
- **"Anyone with your link"** — the share-link row, drawn with `icon={Building06Icon}`, detail "Signed in to {siteName}", role computed from the link state (`Can use`/`Can view`/`Can join`/`Requires invite`), and the only interactive part is that row's access menu (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:590-599`). It represents a capability URL, not a group of accounts.
- Workspace **members** are simply the owner plus `build` collaborators; people with `use` access to individual gadgets are deliberately not listed as members (`packages/workshop-frontend-experimental/src/workspaces/workspaceMembers.ts:9-27`; `packages/workshop-frontend-experimental/src/workspaces/WorkspaceMemberList.tsx:11-16, 39`).
- The gallery example `MemberListItem icon={UserGroupIcon} name="Everyone in Engineering Notes" detail="2 people" role="Can edit"` is the same display pattern in the component gallery (`packages/workshop-frontend-experimental/src/gallery/SharingPreview.tsx:253-270`).

### 2.3 Gatekeeper provider "group" kinds are external audiences, not OS groups

- `AccessPrincipal` (in the Gatekeeper protocol) describes **provider-reported** read grants; its comment says explicitly "These identities are not Workshop accounts." Kinds: `everyone`, `email`, `group` ("Members of this email-addressed group, without expanding its membership"), `domain` (`packages/workshop-shared/src/gatekeeper.ts:350-359`). `ResourceAccess` is the union of those principals, possibly incomplete (`packages/workshop-shared/src/gatekeeper.ts:361-374`).
- These come from integrations. Example: the Gmail gatekeeper reports a Google Group address as the audience of a mailbox (`packages/gatekeeper-google/src/gmail.ts:6298`); Google Chat space members can be of kind "group" (`packages/gatekeeper-google/src/chat-api.ts:556`); Google Drive configurator "Shared drives"/"Shared with me"/"Recent" rows use `kind: "group"` as a tree bucket (`packages/gatekeeper-google/src/google-configurators.ts:958-960`) — unrelated meanings of the same word.
- The share **preflight** consumes provider audiences: `everyone` ⇒ allowed; only `email` and `domain` are matched; any `group` principal makes an otherwise-unmatched recipient **"unknown"**, never "denied", because the group is unexpanded (`packages/workshop-backend/src/share-preflight.ts:4-19`). At open time, the authoritative check is the Gatekeeper's own `addObserver()` verification (`packages/workshop-shared/src/gatekeeper.ts:2016-2021`). So a provider group can indirectly let someone pass a provider access check; **Cloudflare OS never stores, lists, creates, administers or grants to such a group.**

### 2.4 What does not exist (plainly)

**As of commit `f348329`, Cloudflare OS has no stored named user group.** Evidence from the model itself:

- Collaborators are stored per workspace/overseer as `CollaboratorRecord { profile, addedBy: PermissionEdge[] }` with no group field; share links as `ShareLinkRecord` with no group field (`packages/workshop-backend/src/storage-schema/overseer-storage.ts:1204-1279`).
- The only principals an edge can point at are a user (`sharer`/target profile id) or a share link (`keyId`) (`packages/workshop-shared/src/api.ts:10410-10442`; `packages/workshop-backend/src/sharing.ts:398-420, 774-838`).
- The user directory's tables are `users`, `user_activity`, `workspaces` only (`packages/workshop-backend/src/user-directory.ts:116-139`).
- No admin view, UI, RPC or setting in the examined packages creates or lists a group/team/organisation/membership (searched `workshop-backend/src`, `workshop-shared/src`, both frontends; only matches were display grouping, provider audiences, and the English word "membership" in comments).
- The only deployment-wide groupings are the static `ADMINS` / `SUPER_ADMINS` environment lists, which are role allowlists, not groups (`packages/workshop-backend/src/auth/config.ts:29-64`).
- No `requestAccess` / join-request flow was found in the shared API (`packages/workshop-shared/src/api.ts` search).

**Summary:** (a) access-control groups — **none**; (b) display grouping of lists/people — `nameGroups.ts`, "Everyone in {workspace}", share-link row, member list; (c) Gatekeeper resource audience kinds — provider-reported `everyone`/`email`/`group`/`domain`, used for preflight/observer verification only.

---

## 3. Sharing and permissions

All of this lives in the workspace's **Overseer** Durable Object and its `SharingManager` (`packages/workshop-backend/src/sharing.ts:1-29`). Sharing is per **workspace** or per **gadget inside a workspace**; there is no object-level ACL on arbitrary resources.

### 3.1 Objects and ownership

- A workspace (Overseer DO) has an `ownerId`. Sharing state lives on the workspace: a `collaborators` collection (keyed by profile id; profile snapshot + `addedBy` edges) and a `shareKeys` collection (ShareLinkRecord / ShareKeyAliasRecord) (`packages/workshop-backend/src/sharing.ts:159-165`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1204-1219`).
- The owner is **not** a collaborator: adding the owner as a collaborator throws "Cannot add the workspace owner as a collaborator."; `listCollaborators()` omits the owner (`packages/workshop-backend/src/sharing.ts:404-407, 377-390`; `packages/workshop-backend/src/overseer.ts:18001-18003`). The owner is the implicit root with `build` (`packages/workshop-backend/src/sharing.ts:283-289`).

### 3.2 Roles and what each means

| Name | Where it exists | What it lets you do | Evidence |
|---|---|---|---|
| **Owner** | Implicit, one per workspace | Same access as `build` "modulo the owner-only exceptions documented in sharing.md" (that file is not in this repository); can add/remove anyone; only owner may add people once `ownerInvitesOnly` is set; can manage any share link | `packages/workshop-shared/src/api.ts:10360-10370`; `packages/workshop-backend/src/sharing.ts:176-184, 452-459, 525-531`; `packages/workshop-backend/src/overseer.ts:17996-18032` |
| **`build`** (collaborator role) | Per collaborator on a workspace | **Full access to the whole workspace**: edit code, use and participate in chats, manage bindings, etc.; may invite others (only while not `ownerInvitesOnly`), create/copy/edit/revoke its own share links, remove people it added. A grant it gives confers only while it still holds `build` | `packages/workshop-shared/src/api.ts:10363-10370, 7382-7392`; `packages/workshop-backend/src/sharing.ts:250-268, 392-420, 525-531` |
| **`use`** (collaborator role) | Per collaborator; access names specific gadget ids | **Only** render, interact with and export the deployed UIs of the granted gadgets (`getUiBundle`, `connectToGadget`, `getExportFormats`, `export`), plus basic metadata. Cannot share or invite, and the static roster is denied — though active viewers' names/ids/roles are still shown through presence (section 3.8). Which gadgets, and whether each is live or only a static snapshot, is part of the grant | `packages/workshop-shared/src/api.ts:10365-10390`; `packages/workshop-backend/src/overseer.ts:18131-18146, 18532-18545` |
| **`use` + `mode: "view"`** | On a gadget grant | Opens only a **static snapshot** (a copy of the gadget's saved state, no bindings, no verification); reads/writes discarded on refresh; exports run against the snapshot. Cannot view live. Refused while the deployment has `snapshotSharingEnabled` false | `packages/workshop-shared/src/api.ts:10372-10379`; `packages/workshop-frontend-experimental/src/workspaces/sharingRules.ts:61-81`; `packages/workshop-backend/src/overseer.ts:18015-18017` |
| **Share link** (a grant channel, not a role) | Per workspace or gadget | Whoever redeems the key (any signed-in account) receives the link's grant (workspace = `build`; gadget = `use`, optionally `view`), via `shareKey` edges | `packages/workshop-shared/src/api.ts:7382-7392, 7429-7448`; `packages/workshop-backend/src/sharing.ts:291-367` |

**No other workspace role exists.** In particular there is no workspace "view-only" or "comment" role; "view" is only a gadget grant mode. The UI's workspace member labels are `Owner`, `Member` (i.e. `build`), and `Can use` (gadget-only users, not listed as workspace members) (`packages/workshop-frontend-experimental/src/workspaces/WorkspaceMemberList.tsx:11-16`). In the share dialog, gadget access is labelled **"Can use"** / **"Can view"** (`packages/workshop-frontend-experimental/src/workspaces/sharingRules.ts:47-59`).

**[Unknown]** the full list of "owner-only exceptions": the comment points at `docs/sharing.md`, which does not exist in the repo (`packages/workshop-shared/src/api.ts:10364`). What was verified here: only the owner may act after `ownerInvitesOnly`; owner can remove anyone; non-owners cannot add the owner; session/list behaviour is as described below.

### 3.3 Grants, edges and the permission graph

- **`CollaboratorGrant`** (what one shares): `"workspace"` ⇒ build on the whole workspace; `{gadgetId, mode?: "view"}` ⇒ use of that one gadget (live by default, snapshot when `mode: "view"`) (`packages/workshop-shared/src/api.ts:10372-10379`). A "use" grant naming no gadget confers nothing (`packages/workshop-backend/src/sharing.ts:107-114`).
- **`CollaboratorAccess`** (effective): `{role: "build"}` or `{role: "use", gadgetIds: number[], viewOnly?: number[]}`. Union of everything reachable; a live grant of a gadget covers a view of it; a viewOnly id is one for which none of the grants is live (`packages/workshop-shared/src/api.ts:10381-10390`; `packages/workshop-backend/src/sharing.ts:68-82`).
- **`PermissionEdge`** (how someone came to have access): `{created, role?, gadgetId?, mode?}` intersected with either `{type: "user", sharer, note?}` or `{type: "shareKey", keyId}`. `role` absent means `"build"` for pre-roles records. One "use" edge names one gadget; a link to several gadgets yields one edge per gadget. The edge is stored in the **recipient's** collaborator record (`addedBy`) (`packages/workshop-shared/src/api.ts:10410-10442, 10501-10508`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1204-1211`).
- **`computeEffectiveAccess()`** is a least fixed point: start from the owner as root with `build`; for each collaborator and each edge, the edge's source is its `sharer` (a user) or the link's `createdBy`; the grant confers **only if the source is the owner or currently has `build`**; a collaborator's access is the union of what their valid edges confer. Cycles unreachable from the owner support nothing. A gadget that no longer exists (or is provisional) confers nothing (`packages/workshop-backend/src/sharing.ts:754-838, 231-248`). `getEffectiveAccess(profileId)` returns `build` for the owner, otherwise the computed value or `undefined` (`packages/workshop-backend/src/sharing.ts:282-289`). The unit tests cover propagation, union, drop-through-removal, link-revocation cascade, unreachable cycles and "at most what the link does" (`packages/workshop-backend/__tests__/sharing.test.ts:401-500`).
- **Sharing never narrows anyone.** Adding a grant that one of the sharer's own edges already covers only updates that edge's note; a wider grant takes over and drops the narrower edges from that same sharer; a live grant is never narrowed to a view merely by adding a view. Downgrading is a separate explicit `removeCollaborator(..., gadgetId, keepView=true)` that severs the grant and re-grants a view in one synchronous step (`packages/workshop-backend/src/sharing.ts:68-74, 422-450`; `packages/workshop-shared/src/api.ts:7382-7392, 7394-7415`).
- **Who may share:** owner, or a collaborator whose effective role is `build` (`#requireCanShare`, `packages/workshop-backend/src/sharing.ts:250-257`). Once `ownerInvitesOnly` is set, only the owner (`sharedGrantFields`, lines 259-268). The same policy function is used for preflight and the actual grant.
- **Who may remove:** the owner severs every incoming edge to the target; a non-owner may sever only their own `user` edges to the target (and only people they added). If the target keeps other edges, they keep that access (`packages/workshop-backend/src/sharing.ts:452-520`; tests in the `removeCollaborator` suite, e.g. "forbids a non-owner from removing a user they didn't add", `packages/workshop-backend/__tests__/sharing.test.ts:530-739`). `keepUsers` re-roots dependents under the caller; `keepView` leaves the target a snapshot (`packages/workshop-backend/src/sharing.ts:481-519, 872-901`).
- **Who may manage a link:** the owner, or the collaborator who created it ("You can only {revoke|edit|copy|change} share links that you created.") (`packages/workshop-backend/src/sharing.ts:525-531, 696-702`). Copying a link requires the caller still to hold `build`, even if they created it (`packages/workshop-backend/src/sharing.ts:646-667`).
- **Adding a collaborator:** `Overseer.addCollaborator(username, grant, note?)` looks up the User DO addressed by that exact string (`users.idFromName(username)` → `whoamiIfExists()`); returns `null` when no account exists there; otherwise adds a `user` edge from the caller (or widens an existing one). It never searches the directory; the client search is a separate call (`packages/workshop-backend/src/overseer.ts:18015-18032`; `packages/workshop-shared/src/api.ts:7382-7392`). The API is one user per call; the UI sends one at a time.

### 3.4 Share links

- **Key and storage:** a link's first key is 128 random bits, hex; the server stores only `HMAC-SHA-256(key)` under a fixed, non-secret 256-bit domain-separation key; the raw key is never stored. The link id is that hash. Each additional copy is an alias record keyed by the hash of its own key (`packages/workshop-backend/src/sharing.ts:135-153, 669-676`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1213-1279`).
- **In the URL:** the key lives in the **fragment**, `#share=<key>`, which "a browser never sends to a server"; `ShareLinkGate` reads it, passes it to `openWorkspace(id, key)` or `openGadget(urlId, key)`, and strips it from history once the server has answered (`packages/workshop-frontend-experimental/src/workspaces/sharingRules.ts:128-142`; `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:36-97`; `packages/workshop-shared/src/api.ts:7444-7446`).
- **Redemption:** a signed-in user opening the workspace with `shareKey` gets the collaborator record created (fetching their profile via User DO only if new) and `shareKey` edges for the link's grant added. Unknown keys and revoked links add nothing. Edges "confer nothing while the link's creator lacks build" (checked by the graph). Redeeming the same link twice is a no-op. A link to only gadgets that can no longer be shared is "unshareable" (`packages/workshop-backend/src/sharing.ts:291-367`; tests in the `redeemShareKey` suite, `packages/workshop-backend/__tests__/sharing.test.ts:176-304`).
- **Revocation:** soft — sets `revoked: true` on the link; copies (aliases) are deleted; records and `shareKey` edges stay (no dangling references); keys stop redeeming; users who relied only on it become unreachable; users who also hold other grants keep those. `"everyone"` re-roots every affected user, otherwise only ids in `keepUsers` (`packages/workshop-backend/src/sharing.ts:714-749`).
- **No expiry, no single-use, no target binding.** `ShareLinkRecord` has `note`, `created`, `createdBy`, optional `role`, `gadgetId`/`gadgetIds`, `mode`, `default`, `revoked` — no `expiresAt`, no recipient, no use count (`packages/workshop-backend/src/storage-schema/overseer-storage.ts:1218-1264`). Any account that can sign in to the deployment and has the URL gets in. "Anyone with your link" means "Signed in to {site name}" (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:590-599`).
- **Defaults and copies:** `createShareLink(grant, note?, {default?})`; each sharer has at most one live **default** link per target; creating a second default mints another key for the same link or throws if the access differs; `changeDefaultShareLink` swaps it atomically and keeps whoever the caller asks to keep; `newShareLinkKey` mints another key for the same link; `updateShareLink` edits only the note (sliced to 500 characters); `previewRevokeShareLink` lists who would lose access (`packages/workshop-shared/src/api.ts:7424-7495`; `packages/workshop-backend/src/sharing.ts:542-667, 696-712`).
- A legacy "link to every gadget" is frozen to the gadgets the workspace had then (one edge per gadget); no new such link can be made (`packages/workshop-shared/src/api.ts:10548-10554`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1240-1245`).

### 3.5 Revocation: lazy in the graph, active on live sessions

- Storage and graph: removing a collaborator severs only the edges that grant **them** access and retains their record (so their own outgoing grants survive and the removal is reversible); revoking a link only flags it. Nothing cascades; dependents become unreachable and are denied at `open()` time. Re-adding a removed collaborator with `build` restores their downstream grants unless `ownerInvitesOnly` is set (`packages/workshop-backend/src/sharing.ts:15-23, 468-520`; tests `packages/workshop-backend/__tests__/sharing.test.ts:475-500, 634-650`).
- **Live side effects are not lazy:** after a removal or link revocation that changes anyone's access, the Overseer refreshes affected users' workspace listings, force-restarts the workspace after ~100 ms ("so the revoked collaborator's live sessions must not outlive the cleanup"), and tears down lost observers; the removal awaits only the durable sharing change, acknowledging before the restart severs the caller's socket (`packages/workshop-backend/src/overseer.ts:18040-18065, 18089-18102`). The same happens when `ownerInvitesOnly` narrows people at observation time (`packages/workshop-backend/src/overseer.ts:8610-8628`).
- **Previews:** `previewRemoveCollaborator(profileId, gadgetId?)` and `previewRevokeShareLink(linkId)` return `AffectedCollaborator[]` with `oldAccess`/`newAccess` for everyone whose access would narrow (not only those fully removed) (`packages/workshop-shared/src/api.ts:7417-7422, 7491-7495, 10510-10524`; `packages/workshop-backend/src/sharing.ts:461-466, 704-712, 849-871`).
- **[Inference]** Dropping access in the graph is immediate for subsequent RPCs; the restart is additional protection for already-open sessions. A removed user's old session token still authenticates as a person, but every workspace call re-evaluates access, so the workspace denies them. The UI's removal dialog exists precisely to show the transitive consequences before the caller commits.

### 3.6 `ownerInvitesOnly`: the "invitation policy" latch

- It is set only by a Gatekeeper observation carrying `ownerInvitesOnly: true` (typically paired with `containsRestrictedData`) and the flag is written `true` once; nothing sets it false (`packages/workshop-shared/src/gatekeeper.ts:2038-2049`; `packages/workshop-backend/src/overseer.ts:8559-8586`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1632-1635`).
- Once set: every `shareKey` edge is ignored (even for links the owner created); every `user` edge not from the owner is ignored; only direct owner grants count; a collaborator whose owner grants are narrower keeps only those; people who came via links or via another collaborator lose access and their live sessions are restarted (`packages/workshop-backend/src/sharing.ts:769-775, 813-825`; `packages/workshop-backend/src/overseer.ts:8599-8628`).
- Share links can no longer be created, copied or redeemed; the owner can no longer add through a link flow; only the owner may call `addCollaborator`; trying to redeem as a newcomer fails with a `shareLinksDisabled` error, while an existing owner-added collaborator reopening an old link is let through without gaining an edge (`packages/workshop-backend/src/sharing.ts:213-221, 259-268, 307-339`; `packages/workshop-shared/src/api.ts:5693-5698`; tests at `packages/workshop-backend/__tests__/sharing.test.ts:1245-1455`).
- Checks happen **after the last `await`, immediately before the write** so a concurrent observation that flips the flag cannot slip a grant through (`packages/workshop-backend/src/sharing.ts:199-203, 360-365, 554-565, 661-664`; tests: "persists nothing when the flag flips…" at `packages/workshop-backend/__tests__/sharing.test.ts:1269-1300`).
- UI: the link control disappears for non-owners and link panel shows "Requires invite"; the owner sees the caution note "Only you can invite people" with detail "It has read data that needs each person to be let in by you, so nobody else can invite anyone and links don't work." (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:311-321, 495-505`).

### 3.7 `containsRestrictedData`, observer verification and share preflight

- **The latch and its effects:** a Gatekeeper observation marked `containsRestrictedData: true` latches `WorkspaceMetadata.containsRestrictedData` true. From then on every collaborator must pass that Gatekeeper's `addObserver()` to open what it protects; the workspace enters a restricted mode: web fetches reach only hosts the deployment admin trusts (none by default) or an admin-allowed user-approved URL; every action requires manual approval; auto-approval rules are suspended; git pushes are refused; actions with incomplete descriptions are flagged (`packages/workshop-shared/src/gatekeeper.ts:2015-2036`; `packages/workshop-backend/src/overseer.ts:8559-8585`; `packages/workshop-shared/src/api.ts:5674-5681`).
- **UI caution:** the owner/other collaborators see "This workspace has read restricted data" (detail: "Anyone you invite can read it, and ask its agent about it."; for a gadget, "Anyone you add can see what {gadget} shows of it.") (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:506-510`).
- **`preflightShare(recipientEmails, grant)`** is advisory only, and "Observer verification remains authoritative." It checks, for the connections in scope of the grant, whether each supplied address (as a provider identity, not any other account they may have connected) could open what the grant exposes:
  - `allowed` / `unknown` / `denied` (+ best-effort provider links to review access); up to **100 recipients**, each ≤254 characters, trimmed/lowercased/deduped; a `view` grant returns no checks; 5-second deadline; a per-recipient failure yields `unknown`, not error (`packages/workshop-backend/src/overseer.ts:14622-14687`; `packages/workshop-shared/src/api.ts:7365-7371, 10444-10466`; `packages/workshop-backend/src/share-preflight.ts:34-67`).
  - A resource type marked `ownerOnly` ⇒ `denied`. Non-email ids (password accounts) ⇒ `unknown`. A **build collaborator may invite people but cannot inspect someone else's provider grants**: a live check runs only when the caller is the creator of that connection; otherwise `unknown` (`packages/workshop-backend/src/overseer.ts:14651-14683`).
  - `group` provider principals make an unmatched recipient `unknown`, never `denied` (`packages/workshop-backend/src/share-preflight.ts:4-19`).
- **`preflightConnect(opts)`** is a separate advisory check made before connecting a new external resource to a (possibly shared) workspace: it returns whether the resource is statically `ownerOnly`, and which existing collaborators would be locked out (`blocked`), could not be determined (`unknown`), and a `shareUrl` to fix provider access. `use` collaborators are checked only for a gadget if they hold its live use and it is in the gadget's transitive reach (`packages/workshop-backend/src/overseer.ts:14692-14754`; `packages/workshop-shared/src/api.ts:10468-10499`).
- `listObserverRequirements(grant)` lists which connections someone receiving the grant must verify (none for view grants); live gadget grants also include path explanations (`packages/workshop-shared/src/api.ts:7351-7357`; `packages/workshop-backend/src/overseer.ts:17996-17999`).

### 3.8 Privacy: who sees the roster ("use" vs "build")

- The viewer's role decides the RPC surface at `open()`: the owner and `build` collaborators get the full **`OverseerClientInterface`**; a `use` collaborator (or anyone opening through a gadget link) gets the restricted **`UseOverseerInterface`** (`packages/workshop-backend/src/overseer.ts:15173-15218, 15319-15332`).
- `UseOverseerInterface` allows only metadata (id/title/owner), metadata/presence/workpiece subscriptions, opening its gadgets, view-only checks and snapshots; every other method denies. `listCollaborators()` **denies** there; `preflightShare`, `addCollaborator`, `removeCollaborator`, link management all deny; `implements Overseer` makes the default-deny compile-time enforced so a new RPC cannot be silently exposed (`packages/workshop-backend/src/overseer.ts:18131-18159, 18532-18559`).
- **Presence is still shown to `use` viewers**: "Presence includes active viewers' names, profile IDs, and roles." So "use hides the member list" means the static roster and the share dialog, not who is currently active in the gadget (`packages/workshop-backend/src/overseer.ts:18139-18140`).
- Client side matches: `SharingSession` sets `collaborators = []` and requests no link when `metadata.role === 'use'`; the dialog does not render the "Who has access" list at all for a `use` viewer; `WorkspaceMemberList` shows a `use` viewer only their own row ("Can use", "(you)") and the line "Only its members can see who else is here." (`packages/workshop-frontend-experimental/src/workspaces/SharingSession.ts:57-67, 164-192`; `packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:518-520, 601`; `packages/workshop-frontend-experimental/src/workspaces/WorkspaceMemberList.tsx:36-39, 79-82`).
- **`build` collaborators do see the roster** and can invite: `listCollaborators()` is documented as "Available to owner and all collaborators" and calls the manager directly in the full interface (`packages/workshop-shared/src/api.ts:7359-7363`; `packages/workshop-backend/src/overseer.ts:18001-18003`). "All collaborators" here means the `build` ones, since `use` sessions get the denying interface. So Cloudflare OS privacy is **owner+build vs use**, not owner/admin vs member/customer.
- Opening through a gadget link gives a `use` session even to the owner; the workspace `urlId` (its address) is told only to a `build` session, so "one that only uses the workspace's gadgets never learns it" (`packages/workshop-shared/src/api.ts:5627-5635, 5666-5672`; `packages/workshop-backend/src/overseer.ts:15138, 15218, 15319-15332`).

### 3.9 Server enforcement, sessions and limits

- **Every open re-computes access.** `Overseer.open()` redeems any supplied share key, computes `getEffectiveAccess(profileId)`, verifies observers on the `build` path, refuses with `workspaceAccessDenied` if there is no access (the error carries no workspace metadata), and hands out the restricted or full interface by role (`packages/workshop-backend/src/overseer.ts:15176-15218, 15319-15332`). The workspace only advertises collaborators who are currently reachable (`packages/workshop-backend/src/sharing.ts:372-390`).
- **Every mutation re-checks the caller:** `#requireCanShare` (effective `build` or owner), `sharedGrantFields` (`ownerInvitesOnly` + valid gadget + can share), link-manager checks, non-owner removal limited to own edges. A caller's `isOwner` flag comes from the session's user id, not from client input (`packages/workshop-backend/src/sharing.ts:176-184, 250-268, 525-531`; `packages/workshop-backend/src/overseer.ts:15140, 16323, 18026-18031`).
- **Role/indirect revocation is immediate in the graph and actively enforced:** every open re-authorizes; the restart and listing cleanup above; the User DO's listing is refreshed.
- **Numbers that bound things** (worth mirroring): share-key 128 bits (`sharing.ts:669-676`); default 1 live default link per creator per target (`sharing.ts:579-595`); link note 500 chars (`sharing.ts:700`); preflight ≤100 recipients, ≤254 chars each (`overseer.ts:14625-14626`); directory search ≤10 results, query ≤1000 chars without line breaks, ≤1000 excluded ids (`user-directory.ts:7-13, 222-237`); directory text fields clamp at 1000 chars (`api.ts:1035-1041`); admin listing 50 default / 200 max (`api.ts:2330-2335`); browser sessions no expiry, native device session 30 days (`user-storage.ts:78-85`; `user.ts:72`); device handoff live for 2 minutes (`device-session-handoff.ts:38-39`); sign-in attempt total 30 minutes (`connect-handoff.ts:21`; `login-flow.ts:60-67`).

---

## 4. Invitation flow that exists vs missing

### 4.1 What Cloudflare OS does instead of inviting

1. **Direct add of an existing account.** The caller types a username/email or picks a person found in the deployment directory. `addCollaborator` resolves that exact string to a User DO and, if an account exists, records a `user` PermissionEdge on the workspace (or gadget) right then. If no account exists it returns `null`; the UI says "There's no account with that username or email." There is no pending state, no token, no expiry, no accept step (`packages/workshop-backend/src/overseer.ts:18015-18032`; `packages/workshop-frontend-experimental/src/workspaces/useInvite.ts:41-53`; `packages/workshop-shared/src/api.ts:7382-7392`).
2. **Nothing is delivered.** There is no mailer in `workshop-backend` (search for mail/email sending found none), and the push notification service is called only with fixed templates `task_completed` / `permission_requested`; `UserNotification.kind` has no "added/invited" value (`packages/workshop-backend/src/notification-service.ts:1-2, 133-158`; `packages/workshop-shared/src/api.ts:190-195`).
3. **The added person finds the workspace only once they open it.** A shared workspace enters the invitee's own listing (`recordSharedWorkspaceOpen`) when the Overseer sees the collaborator open it; from then on its title/owner/last-active/role are kept in step for their home page. A direct add alone writes nothing to the invitee's listing, so the owner must send them the workspace URL/share link out of band first. **[Inference]** from the code: the listing is created on first open, then refreshed (`packages/workshop-backend/src/user.ts:1438-1526`; `packages/workshop-backend/src/overseer.ts:15220-15281`; `packages/workshop-backend/src/user.ts:1971-1987`).
4. **Share links are the closest "invite link".** The owner turns on their default link or creates a custom one, copies the URL, and sends it however they like. The recipient must already have (or create) an account, then opening the URL with the key redeems it. No email is sent by the product; no acceptance is asked; the link does not expire and keeps working until revoked (`packages/workshop-backend/src/sharing.ts:291-367, 542-577, 714-749`; `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:36-97`).
5. **Sign-in/transfer primitives adjacent to invitations but not invitations:** the OAuth sign-in popup handshake (nonce + one-time ticket) and the native **device-session handoff** (2-minute encrypted single-use transfer of an existing browser session to a desktop app; 30-day device session) (`packages/workshop-backend/src/auth/login-flow.ts:1-35`; `packages/workshop-backend/src/auth/device-session-handoff.ts:1-39, 63-100`; `packages/workshop-backend/src/auth/device-session-callback.ts:12-79`).
6. **Confirming access on first live open** (observer verification: choose which connected accounts the recipient lets the Gadget use) is a verification step for an existing grant, not an invitation acceptance (`packages/workshop-backend/src/overseer.ts:15197-15218`; `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:102-112`).

### 4.2 What we would still have to build for cross-device Agency invitations

| Capability (our design) | Cloudflare OS today | Evidence |
|---|---|---|
| Invitation record with status (`pending/sent/accepted/declined/expired/revoked`), group, inviter, role, channel, target, timestamps | None. The grant edge on the workspace is the only record; no pending status | `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1204-1211`; `packages/workshop-backend/src/sharing.ts:398-420` |
| Random token ≥128 bits, stored only as hash; single-use; expiring; bound to group + target + role | Share keys are random 128-bit and stored hashed, but **not** expiring, not single-use, not bound to a target, and grant workspace/gadget access, not membership | `packages/workshop-backend/src/sharing.ts:144-153, 669-676`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1218-1264` |
| Invite someone with **no account yet** | Impossible: `addCollaborator` returns `null` when no account; share links require being signed in | `packages/workshop-backend/src/overseer.ts:18018-18024`; `packages/workshop-shared/src/api.ts:7444-7446` |
| Email/SMS delivery, resend with rotated token | None (no mailer/SMS in backend; push notification service has two fixed templates) | `packages/workshop-backend/src/notification-service.ts:1-2, 133-158`; `packages/workshop-shared/src/api.ts:190-195` |
| Hosted accept page (group name, inviter, role; Accept / Decline) | None. The closest screen is the in-app ShareLinkGate ("Opening the shared link…", "This link doesn't work any more") for an already-signed-in user | `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:99-139` |
| Acceptance proves the invited contact (email/phone OTP), refuses a different user | None. Anyone signed in who has the link gets the grant (the link is the only factor); no email/phone proof | `packages/workshop-backend/src/sharing.ts:291-367` |
| Decline, revoke, expiry, audit events, "invited by" history | No invitation events. `invitedBy` in the removal dialog is derived live from `PermissionEdge.sharer`; link-sourced access prints "A link" | `packages/workshop-frontend-experimental/src/workspaces/sharingRules.ts:195-196`; `packages/workshop-shared/src/api.ts:10410-10442` |
| Notify the invitee (in-app, push, email) | No invite notification; listing appears when the invitee first opens the workspace | `packages/workshop-backend/src/user.ts:1438-1526`; `packages/workshop-backend/src/notification-service.ts:133-158` |
| Cross-device acceptance / session on invitee's own device | Device-session handoff exists only to copy an existing signed-in browser session to a native app; not an invitation | `packages/workshop-backend/src/auth/device-session-handoff.ts:1-39`; `packages/workshop-backend/src/user.ts:558-624` |

**Conclusion:** the owner's recollection that Cloudflare OS "had this built in in some form" is **half right**. It has real people, real per-resource sharing, a real user search, link-based access and strong revocation/privacy rules. It has **no groups and no invitations**. Its invitation-shaped things are (a) adding an existing account directly and (b) share-link capability URLs.

---

## 5. UI components, states and copy worth borrowing

**Two frontends exist.** `packages/workshop-frontend` is the production UI and has its own `ShareModal.tsx` (2,139 lines at this commit; e.g. `packages/workshop-frontend/src/ShareModal.tsx:1499, 1834-1839`). `packages/workshop-frontend-experimental` is the in-progress rework, and its `ShareWorkspaceDialog.tsx` (873 lines) is the flow described in the brief. The three primitives in `packages/ui/src/sharing/` are imported by the experimental dialog and its gallery; a search for these components in the production frontend finds no imports. `AGENTS.md:36` says both UIs are available on internal deployments/previews, while router-served production serves only `workshop-frontend`.

### 5.1 Primitives in `packages/ui/src/sharing/`

- **`MemberListItem`** — one person (or group-ish row) on a line: initials `Avatar` or an `icon` component, name, " (you)" suffix when it is the viewer, an optional quieter `detail` line ("how they came to have it"), and on the right either a plain `role` string or an `access` menu. A `landed` boolean briefly lights the row (`data-landed`) when someone was just given access, then fades (`packages/ui/src/sharing/MemberListItem.tsx:5-50`).
- **`AccessMenu`** — a quiet ghost dropdown trigger showing the current label, `aria-label="Access for {of}: {label}"`, anchored to the row, opening **in place**. Radio choices each have a `label` and a `hint` of what it lets them do, with the current one ticked; the removal item comes last after a separator, in red. Disabled while a change is under way (`packages/ui/src/sharing/AccessMenu.tsx:4-54`).
- **`ShareNote`** — inline tinted note with one of three tones: `info` ("It changed nothing, and why"), `success` ("It was done"), `caution` ("Something to know before sharing"), each with an icon and a colour; info/success get `role="status"` so outcomes are announced; caution has no `role` because "a caution is there from the start, to be read in order". Optional second, quieter `detail` line. Errors are explicitly **not** this component: "What went wrong is a Banner instead." (`packages/ui/src/sharing/ShareNote.tsx:5-41`).

### 5.2 The invite field and search

- **`InviteField`** adds people **one at a time**; Enter or the button sends what was typed. It is a combobox (`role="combobox"`, `aria-expanded`, `aria-activedescendant`), listbox of matches under the field (rendered fixed, so a scrolling dialog does not clip it), arrow keys move, Enter sends, Escape closes only the list, IME-composing Enter is ignored. `readOnly` while an invite is out. It deliberately opts out of password managers (`data-1p-ignore`, `data-lpignore`) because users mistake it for a sign-in field, and disables autocapitalise/autocorrect/spellcheck (`packages/workshop-frontend-experimental/src/blocks/InviteField.tsx:35-183`).
- **Placeholders/labels:** with search — aria-label **"Name, username or email"**, placeholder **"Name or email"**; without search — aria-label **"Username or email"**, placeholder **"Username or email"**. Default button text **"Invite"** / pending **"Inviting…"** (the component takes an `action` override for "adds rather than invites") (`packages/workshop-frontend-experimental/src/blocks/InviteField.tsx:40, 95-111`).
- **Suggestion rows:** avatar, display name on the first line, the **id (username/email)** under it in smaller muted text. Pending/empty states in the list: **"Searching…"** while out; **"Searching isn't available right now. Enter a username or email."** on failure (`packages/workshop-frontend-experimental/src/blocks/InviteField.tsx:150-173`).
- **Search behaviour:** 150 ms debounce after typing, excludes the owner and anyone whose current grant already covers the target, keeps last results while the next query is out, asks the server `searchUsers(query, exclude)` only when `userSearchEnabled` and connected; disabled ⇒ the field is a plain exact-username/email input (`packages/workshop-frontend-experimental/src/workspaces/useUserSearch.ts:7-39`; `packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:146-151`).
- **Invite outcome handling (`useInvite`):** a local "would change nothing" refusal is shown as an **info** note without calling the server; no account ⇒ **error** "There's no account with that username or email."; success ⇒ clear the field, a **success** note naming them, and the row lights up for 1,200 ms. Typing again clears non-success feedback; the "just let in" state is forgotten if they are removed (`packages/workshop-frontend-experimental/src/workspaces/useInvite.ts:7-75`).

### 5.3 Share dialog states and exact copy

Header (`ShareWorkspaceDialog.tsx`):
- Title: **Share "…"** for a gadget, **Invite to "…"** for a workspace (`:372`).
- Gadget description: "People you add can use or view this gadget without seeing anything else in the workspace." (or "…can use this gadget…" when views are forbidden) (`:373-375`).
- Workspace description: owner-only mode "People you add can create chats and edit gadgets."; otherwise "People you add can create chats, edit gadgets, and invite other users." (`:376-379`).

Access labels and hints (`sharingRules.ts:55`; `ShareWorkspaceDialog.tsx:70-73`):
- **"Can use"** — hint **"Opens it live, once they verify access to its connections"**.
- **"Can view"** — hint **"Opens a read-only snapshot, with nothing to verify"**.

Link menu (`:292-321`):
- Workspace: **"Can join"** — "Anyone with your link can join"; **"Requires invite"** — "Only people you add can join".
- Gadget: **"Can use"** — "Anyone with your link can use {gadget.title}"; **"Can view"** — "Anyone with your link can view a snapshot of it"; **"Requires invite"** — "Only people you add can open it".
- OwnerInvitesOnly or cannot-share: no menu; row reads "Requires invite".

States and notes:
- Loading: **"Loading who has access…"** (`:386-389`).
- Load failed: Banner **"Couldn't load who has access"** + error + **"Try again"** (`:390-392`).
- Link address failed: Banner **"Couldn't read this gadget's link"** + **"Try again"** (`:393-396`).
- Not allowed to share (non-`use`, not owner, owner-only): info note **"Only {owner.name} can invite people to this workspace."**; otherwise **"You can use what's shared with you here, but not share it."** (`:494-500`).
- Owner-only caution: **"Only you can invite people"** with detail **"It has read data that needs each person to be let in by you, so nobody else can invite anyone and links don't work."** (`:501-505`).
- Restricted-data caution: **"This workspace has read restricted data"** with detail as above (`:506-510`).
- View sharing turned off: Banner **"View-only sharing is turned off on this deployment. Choose Can use to give live access."** (`:429`), and the invite field is disabled while the chosen access is not offerable (`:128, 412`).
- Link change failed: Banner **"Couldn't change your link"** (`:511`).
- Success/info notes for access changes: "{name} {can use|can view} this gadget." / "{name} can still use this gadget through someone else's share." (`:200-203`).

Invite success/refusal copy (`:136-145, 138-144`; `sharingRules.ts:96-110`):
- Workspace: **"{name} is now a member of {title}."**
- Gadget: **"{name} can use this gadget."** / **"{name} can view this gadget."**
- "Sharing never narrows": **"{name} can still use this gadget through someone else's share."**
- Refusals shown as info notes: **"{owner.name} owns this workspace."**, **"{name} is already a member of this workspace."**, **"{name} can already use {title}."**, **"{name} can already view {title}."**

Access check (preflight) panel (`:430-484, 539-588`):
- While checking: **"Checking access to {N} protected resource(s)…"**; all clear: **"Can open all {N} protected resource(s)"**; blocking: **"Can't open it without access to this/these"**; unverified: **"Couldn't verify access to {N} protected resource(s)"**; then after the share an info note with a **"Review"** link (`:436-458, 488-492`).
- Buttons: **"Share view only"**, **"Share anyway"** / **"Invite anyway"**, **"Share"** / **"Invite"**, **"Check again"**, **"Review"**; upgrade dialog: **"Allow live use"**, **"Keep view only"**, **"Upgrade anyway"**, **"Cancel"** (`:462-481, 564-586`).
- Warnings list resources by service with status pills **"Private"**, **"Unverified"**, **"Share"** link (for the provider page), grouped and explainable; footer buttons plus **"Check again"** / **"Review"**; when a provider page was opened, a line says it opened in a new tab (`packages/workshop-frontend-experimental/src/workspaces/ShareWarning.tsx:14-90`).

"Who has access" list (`:518-600`):
- Owner row: role **"Owner"**, with **(you)** if the viewer is the owner.
- Gadget-only aggregate row: **"Everyone in {title}"**, detail single editor or **"{N} people"**, role **"Can edit"**.
- Member rows: editable roles/labels **"Can use"**, **"Can view"**, workspace **"Member"**, pending **"Changing…"**; **"Remove from workspace"** / **"Remove from {gadget.title}"** in the menu.
- Link row: **"Anyone with your link"**, detail **"Signed in to {siteName}"** or **"Couldn't check your link"**.
- Snapshot entry: **"Viewers can see a snapshot"** — "A read-only copy with no connections that does not require verification" (`:602-615`).
- Footer: **"Protected resources (N)"** pill and **"Copy link"** (`:620-637`).

### 5.4 Members page and removal

- **`WorkspaceMemberList`**: toolbar noun **"members"**; search, order and an **"Invite"** button (only when allowed); loading **"Loading members…"**; failure **"Couldn't load members: {message}"**; filtered empty **"No members match."** + **"Show all"**; role labels **Owner / Member / Can use**; removable rows get `AccessMenu` with **"Remove from workspace"**; a `use` viewer sees only their own **"Can use"** row and **"Only its members can see who else is here."** (`packages/workshop-frontend-experimental/src/workspaces/WorkspaceMemberList.tsx:11-84`).
- **`RemovalDialog`** asks the server what removal would do before enabling confirm. Title **"Remove {name}?"**; description depends on outcome: **"{name} will lose access to this workspace and everything in it."** / **"{name} will no longer be a member of this workspace, but can still use the gadgets someone else shared with them."** / **"Your own invitation goes. {name} still has access some other way."** / gadget variants; unknown **"Couldn't check who this affects: {unknown}"**, waiting **"Checking who this affects…"**. Dependents section: **"This/These people have access only because of them."** + **"Tick anyone to remove as well; the rest keep what they have."**, each with an avatar, **"Invited by {name}"**, checkbox **"Remove {name} too"**. Footer: **"Cancel"**, danger **"Remove"** / **"Remove {count} people"**, **"Removing…"** (`packages/workshop-frontend-experimental/src/blocks/RemovalDialog.tsx:38-43, 69-115`; orchestration in `packages/workshop-frontend-experimental/src/workspaces/useRemoval.ts:13-63`).

### 5.5 The link gate

- Before redeeming, the page shows **"Opening the shared link…"**; refusals show PaneNotices: **"This link doesn't work any more"** ("It may have been turned off. Ask whoever sent it to share it with you instead."), **"Couldn't open the shared link"** + **"Try again"**, **"You didn't confirm your access"** + **"Confirm access"**; a just-made address may show a "too new" message with **"Continue without it"** (`packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:14-26, 99-139`).
- The key is removed from the URL history after the server answers, so it is not kept, copied on, or retried on reload (`packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:28-32, 69-91`).

### 5.6 Patterns worth borrowing (patterns, not code)

1. Role-scoped UI **backed by a role-scoped server capability** (the dialog/board hides what the server would refuse; `use` sessions cannot even call the roster).
2. A row model that shows identity, "you", provenance/detail, and either a fixed role or an in-place access menu; removal last and red.
3. Explicit access labels with one-line hints of consequences ("Opens it live, once they verify…" vs "Opens a read-only snapshot, with nothing to verify").
4. Three-tone inline notes (info = nothing changed, success = done, caution = before you share) with errors as banners; read-outs announced, cautions present from the start.
5. An invite field that searches-or-accepts-exact-address, sends one at a time, debounces, explains when search is unavailable, and never looks like a sign-in field.
6. A local "would change nothing" check before the server call; success notes that name the person; a brief landed highlight on the row.
7. A preflight step that is advisory and can say **unknown**; shares proceed unless something would definitely lock the recipient out, and an unverified remainder is reported after the fact.
8. A removal dialog that **asks the server for consequences** and lets the caller keep depends by unticking them.
9. Copy that states the limit plainly ("Only its members can see who else is here.", "Only you can invite people", "Searching isn't available right now. Enter a username or email.").

---

## 6. Mapping to our Agency Users & Groups design

Our design (`docs/USERS_AND_GROUPS.md`, **(ours)**) proposes: platform Users; Agency Groups with owner/admin/customer roles and memberships (multiple memberships per user); single-use, expiring, contact-bound invitations with a hosted accept page; later per-resource grants to a user **or group** (`view`/`use`/`edit`), checked by a server the agent calls on the signed-in user's behalf; roster privacy (customers see only their own membership; owners/admins see the roster). Cloudflare OS's model is compared below.

### 6.1 Adopt

- **Resource → principal → role, with provenance.** Adopt the shape: who granted, when, what role/target, and a note; effective access computed from grants at access time, not a mutable "is shared" flag. Evidence for the model: `packages/workshop-shared/src/api.ts:10410-10442, 10501-10524`; `packages/workshop-backend/src/sharing.ts:377-450`. Reason: it makes "who can see this and why" answerable, supports group grants as one more principal without copying grants onto members (the same property Cloudflare gets by computing reachability from the owner), and gives an audit story. **(ours)** `docs/USERS_AND_GROUPS.md:68-70`.
- **Only the owner or an explicitly authorised sharer can change access; server enforces every call.** Cloudflare's `#requireCanShare`, `sharedGrantFields`, link-manager and removal-ownership rules are the pattern for our "server decides; desktop UI is presentation only", "group role does not let a member re-share someone else's resource", and "owner/admin membership checked on every group mutation". (`packages/workshop-backend/src/sharing.ts:250-268, 452-459, 525-531`; **(ours)** `docs/USERS_AND_GROUPS.md:70, 78`). Reason: matching UI gating is not security; the API must refuse.
- **Revocation takes effect at the next check and has no copied-grant cascade; keep records.** Our design says a group grant applies to active members and when someone leaves they lose it on the next access check, grants are not copied onto users (`docs/USERS_AND_GROUPS.md:69, 83`). That is exactly Cloudflare's live-recompute/no-cascade property. Adopt it. Also adopt the **extra** active steps Cloudflare takes on membership changes where they apply to us: refresh listings/notifications and refuse live sessions that were allowed by the removed grant. Reason: "lazy" must not mean "until the user happens to reconnect"; Cloudflare restarts live sessions on narrowing and still re-computes at every open (`packages/workshop-backend/src/overseer.ts:18040-18065`).
- **A one-way "restricted" latch for sharing policy.** Adopt `ownerInvitesOnly` as a model for an explicit, never-silently-loosened policy (e.g. an Agency whose owner-only-invite mode is on, or a resource marked sensitive): only direct owner grants count, links/invites by others stop working, and the check runs after every `await` immediately before the write (`packages/workshop-backend/src/sharing.ts:199-203, 259-268, 360-365`; `packages/workshop-shared/src/gatekeeper.ts:2038-2049`). Reason: precise, testable, and resistant to races; the UI can explain it truthfully.
- **Preflight cautions distinct from enforcement.** Adopt "advisory check before granting; definitive denial only when certain; `unknown` is a real answer; server re-checks at open". For us the first application is to Agency invitations and, later, resource grants: show what the invitee will gain and, for a resource, which of its data other people must themselves be able to open (Cloudflare's "Protected resources" preflight) (`packages/workshop-backend/src/overseer.ts:14622-14687`; `packages/workshop-shared/src/api.ts:10444-10466`; **(ours)** `docs/USERS_AND_GROUPS.md:24, 26, 69-72`). Reason: it prevents surprise exposure without blocking legitimate sharing when verification is impossible (non-email ids, view grants, other people's connections).
- **Role-scoped visibility enforced server-side.** Adopt the pattern (a capability that denies by default + UI that hides what would be denied) for our stronger rule that customers never see the roster. Cloudflare shows the pattern in `UseOverseerInterface`'s compile-time default-deny and its denying `listCollaborators` plus the UI's `role !== 'use'` gating (`packages/workshop-backend/src/overseer.ts:18131-18159, 18532-18545`; `packages/workshop-frontend-experimental/src/workspaces/SharingSession.ts:164-192`). Do **not** adopt Cloudflare's exact boundary (see Reject).
- **Admin safety patterns:** deployment-admin allowlist in environment, read-only inspection views minted with reason + expiry + audit, access levels bounded by environment and failing closed, separate write switch; global toggles for sign-ups and user search. Adopt the *shape* for our account service's operator tools if/when we have platform admins; at minimum adopt "admin can turn off new sign-ups and directory search" semantics and "audited, reason-required, time-limited, read-only views" (`packages/workshop-backend/src/admin-access.ts:52-75, 135-142, 216-233, 296-308`; `packages/workshop-backend/src/admin-user-view.ts:1-6, 67-144`; `packages/workshop-frontend-experimental/src/settings/admin/AdminAccessSettings.tsx:11-54`). Reason: our design's principle that a preview or admin action must be minimal and attributable (`docs/USERS_AND_GROUPS.md:17, 84`).
- **Secret-handling mechanics:** random 128-bit tokens minimum, store only a hash, never keep/log the raw value, bind a confirmation ticket to the originating browser where possible, strip capability keys from URL history after use, mark a not-yet-activated session pending until its one-use handoff is consumed (`packages/workshop-backend/src/sharing.ts:135-153, 669-676`; `packages/workshop-backend/src/user.ts:558-657`; `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx:28-32`). Our design already states ≥128 bits, hashed, single-use, expiring, never logged (`docs/USERS_AND_GROUPS.md:55, 79`). Add Cloudflare's "hash before the read so check-and-use is one step" for invitation validation (`packages/workshop-backend/src/auth/login-flow.ts:125-150`).
- **UI state/copy patterns** from section 5: status feedback with truthful success/info/caution, local no-op explanation, removal consequences preview, in-place access menu, row "landed" highlight, search-unavailable fallback, explicit roster privacy line. Reason: they are evidence-backed, accessible and keep the UI honest about what the server did.

### 6.2 Adapt

- **Keep organization roles and resource roles separate, and say so in the UI.** Cloudflare has only a **resource** hierarchy (owner → build collaborator → use collaborator) plus deployment-admin env lists. Its `build` is not our "Admin", and its `use` is not our "Customer". Map resource grants as: **`view`** = read-only (Cloudflare's snapshot/live distinction is a special case of this); **`use`** = operate/run the shared thing without changing it (Cloudflare "use" live); **`edit`** = change it and its configuration (Cloudflare "build" minus owner-only acts). For Agency group roles keep **owner / admin / customer** as organizational authority only. Reason: Cloudflare's vocabulary would mislead ("Admin" that only edits a gadget; "Customer" that means a resource role); ours must keep "the admin can invite customers to the group" separate from "the customer can use this resource" (`docs/USERS_AND_GROUPS.md:39-48, 69-70`).
- **Delegated sharing (build collaborators may invite) — do not enable by default; if ever allowed, copy the graph semantics.** Cloudflare lets any `build` collaborator invite others and see the roster, and lets their grants work only while they hold `build`; removing them reversibly cuts off their dependents, with previews (`packages/workshop-backend/src/sharing.ts:392-420, 754-838`; `packages/workshop-backend/src/overseer.ts:18040-18065`). Our design deliberately says a group role does not confer re-sharing of someone else's resource. **Adaptation option** (not first slice): allow a resource grant to carry explicit "can share" or make `edit` sharable **only by the owner's setting**, record `createdBy` on every grant (we already have it, `docs/USERS_AND_GROUPS.md:69`), and then adopt Cloudflare's "grant confers only while sharer holds it" + transitive preview. Reason: group admin is organizational, not ownership of the agency's customers' resources.
- **Directory search scope.** Cloudflare's `searchUsers` is deployment-wide for every signed-in user when enabled (10 results, name/id substring) and "no account" is revealed by `addCollaborator` returning null (`packages/workshop-shared/src/api.ts:1094-1106`; `packages/workshop-frontend-experimental/src/workspaces/useInvite.ts:49-50`). Our design says the API must not answer "does this email have an account?" and invitations are by email/phone (`docs/USERS_AND_GROUPS.md:84`). **Adapt:** invitations always by exact target (email/phone) with no existence oracle; any name/email picker is restricted to the caller's own Agency (owner/admin) and to already-known users (e.g. current members, prior invitees), and is off by default. If a deployment-wide directory is ever added, use Cloudflare's toggle semantics but scoped.
- **Owner-only policy:** Cloudflare's `ownerInvitesOnly` is triggered automatically by a Gatekeeper's observation of sensitive data and is global to the workspace (`packages/workshop-shared/src/gatekeeper.ts:2038-2049`). **Adapt:** make it an explicit per-Agency and/or per-resource switch we can set and explain ("Only the owner can invite people to this Agency"/"Only the owner can share this"), with the same one-way/latch character when triggered by a sensitive-data marker later. Do not invent automatic data classification in the first slice.
- **Removal consequences for groups.** Adapt the `AffectedCollaborator`/`RemovalDialog` idea to Agency membership: before removing a member or changing a role, and before revoking a group grant, show what access is lost and who else depends (for a group: "N customers gain access through this group"; for a member: grants that end). Cloudflare computes it and shows old→new access (`packages/workshop-shared/src/api.ts:10510-10524`; `packages/workshop-frontend-experimental/src/blocks/RemovalDialog.tsx:80-104`). Reason: in an agency product, removing a customer may cut off resources shared "with the Agency", which the owner should see before confirming.
- **"Everyone in {Agency}" becomes a real principal for us.** Cloudflare's "Everyone in {workspace}" row is a view over its `build` collaborators, not a grant target (`packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx:522-529`). Our group grant applies to active members and is not copied (`docs/USERS_AND_GROUPS.md:69`). We can reuse the visual pattern of a group row, but the meaning and storage are ours: a `group` principal on the grant, resolved at access time. State this clearly so the owner does not read Cloudflare's row as evidence of a backend group.
- **Invite-link security shape.** If we ever add "anyone with the link" invitations, adapt Cloudflare's good parts (hashed capability key, fragment not sent to the server as a referrer, revoke-all-keys-per-link) but keep our requirements: expiry, single-use or proof of the contacted target, and a group-role ceiling. Do not copy the no-expiry/replayable/any-account form for membership.

### 6.3 Reject / do not rely on

- **Reject the premise that Cloudflare OS has stored groups.** It has none; "Everyone in …", group icons, and `{kind:"group"}` in Gatekeeper types are three different non-group things (section 2). Building our group model by analogy to those would be building on a false model.
- **Reject share links as the Agency invitation mechanism.** They are not expiring, not single-use, not bound to an email/phone, need an existing signed-in account, and grant workspace/gadget access rather than group membership (`packages/workshop-backend/src/storage-schema/overseer-storage.ts:1218-1264`; **(ours)** `docs/USERS_AND_GROUPS.md:50-62, 84`). They may be a separate future resource-sharing feature.
- **Reject "existing account only" adds as sufficient for Agency invitations.** Our first invitee may have no account and need email/SMS + a hosted accept page (`docs/USERS_AND_GROUPS.md:7-9, 56-58`); Cloudflare cannot do this.
- **Reject the global directory privacy model.** Cloudflare exposes a deployment-wide search to every signed-in user (when enabled) and leaks account existence through "no account with that username or email". Our design deliberately does not answer existence, and customers must not browse a platform directory (`packages/workshop-shared/src/api.ts:1094-1106`; `packages/workshop-frontend-experimental/src/workspaces/useInvite.ts:49-50`; **(ours)** `docs/USERS_AND_GROUPS.md:82, 84`). Keep our rule; scope any picker to an Agency and known users.
- **Reject Cloudflare's exact roster privacy boundary as our model.** Its boundary is owner+build vs use, and even `use` viewers see active viewers' names, profile ids and roles through presence (`packages/workshop-backend/src/overseer.ts:18139-18140`). Our "customer never sees the roster; admin/owner does" is stricter and must be implemented server-side for every group/member endpoint; Cloudflare's code shows a pattern for that, not the policy.
- **Reject making "build collaborators can invite anyone" our admin rule.** In Cloudflare, any build collaborator can add people and see the roster, with no separate admin tier; only the automatic `ownerInvitesOnly` latch narrows that (`packages/workshop-backend/src/sharing.ts:392-420`). Our Agency admin is a deliberate middle tier (invite/remove customers, see roster, cannot delete the group); adopt its separate authority and test both "admin can" and "admin cannot".
- **Reject Cloudflare Access / OAuth / cloud e-mail identity as prerequisites.** Cloudflare OS has no phone identity or OTP; our design's verified phone + email path and local T-790 account service stand on their own (`docs/USERS_AND_GROUPS.md:13, 16-17`). SSO/OAuth is out of scope for now (`docs/USERS_AND_GROUPS.md:209`).
- **Do not copy code; do not assume tests here ran.** Apache-2.0 reuse is possible with obligations (below), but the README explicitly is not seeking outside contributions and this note is patterns-only.

### 6.4 Suggested role semantics for us (normalised against Cloudflare OS)

| Context | Role | Meaning | Closest Cloudflare concept | Difference |
|---|---|---|---|---|
| Agency group | **owner** | Owns the group; invites/removes admins and customers; transfers ownership; deletes the group | workspace owner (implicit root) | Group ownership is organizational, not ownership of each shared resource |
| Agency group | **admin** | Invites/removes customers, sees roster; cannot delete group/transfer ownership/change owner | none (Cloudflare has no org admin tier) | We add it; do not model it as "build" |
| Agency group | **customer** | Accepts invitation; sees own membership, group name, own role; uses own AI OS | none (`use` is a resource role) | Customer ≠ "use"; a customer may later hold view/use/edit on resources |
| Resource grant | **view** | Read-only | `use` + `mode:"view"` (snapshot) | Ours generalises beyond gadgets |
| Resource grant | **use** | Operate/run, not modify | `use` (live gadget UI) | Same idea |
| Resource grant | **edit** | Modify the resource; sharing rights only if the policy says so | `build` (workspace) | Ours keeps sharing authority explicit rather than baked into "can edit" |
| Resource grant principal | **user** or **group** | A user id or an Agency group id; group grants resolve via active membership at access time | user or share link | Group principal is our addition; link is Cloudflare's other principal, not a group |
| Resource sensitivity flag | **ownerOnlySharing** (future) | Only the owner may grant/share; links disabled if they exist later | `ownerInvitesOnly` | Ours is per resource/Agency and explicit; Cloudflare latches automatically from provider observations |

---

## 7. Multi-tenant, agency and network-effect structure in Cloudflare OS

- **None in the multi-tenant sense.** Cloudflare OS is a single deployment with a single user namespace; the README says it is an "operating system" originally developed for use inside Cloudflare, with a large portion of Cloudflare's workforce using it, and that others should copy and customise it as "Your Company OS" (`README.md:1-3, 18`). All accounts, the user directory, admin lists, and share links belong to that one deployment.
- **Permissions are pairwise/workspace-scoped, not org-scoped.** A collaborator is a person on one workspace; a share link belongs to one workspace/gadget; nothing spans workspaces except the same user's account. There is no org/agency/customer container, no group ownership, no "customers of an agency", no tenant isolation, no delegated administration between customers, no plans or billing (the only billing-adjacent pieces are Cloudflare AI Gateway billing and optional free-tier limits) (`README.md:1-3`; `packages/workshop-shared/src/api.ts:4971-4975`; `packages/workshop-backend/src/auth/login-flow.ts:32-35`).
- **The only network-ish effects:** within one deployment, a user search directory lets people discover each other when enabled; adding a collaborator or sharing a link brings another existing account into a workspace; and the admin allowlists are static environment lists, not a managed group (`packages/workshop-shared/src/api.ts:1094-1106`; `packages/workshop-backend/src/user-directory.ts:91-112`; `packages/workshop-backend/src/auth/config.ts:29-64`). There is no mechanism by which an owner of one deployment can invite a user of another deployment; **our cross-device, cross-organisation Agency model is genuinely new.**
- AdminApi has content-access approval flows (a super admin may approve reading a workspace's content without the owner) — an operator control, not a customer/agency relationship (`packages/workshop-shared/src/api.ts:938-1033, 3843-3884`).

---

## 8. License and reuse notes

- The repository is licensed under the **Apache License, Version 2.0** (`LICENSE:1-3`), with no `NOTICE` file and no `license` field in the root or the two package manifests inspected. The README: "We are making Cloudflare OS open source so that others can copy it and customize it for their own company" (`README.md:18`), while also saying it is not seeking outside contributions and would close large PRs (`README.md:232-242`).
- Apache-2.0 permits use, modification and distribution (including commercially), subject to the usual conditions: give a copy of the license, retain notices/attribution, mark changed files, include any NOTICE contents if present (none here), and the patent/trademark terms (it grants no trademark rights). This is a reading aid, not legal advice.
- **Reuse posture for this project:** adopt the **patterns and semantics** described here (they are ideas, not copyrightable expression); do not copy React components, `sharing.ts`, or backend code into our repo. If code is ever copied, it must arrive with the Apache-2.0 license text, attribution and a change marker. Third-party components imported by Cloudflare OS (Kumo UI, Phosphor icons, etc.) have their own licenses — not investigated here because no code is being reused.
- No Cloudflare OS code was copied while writing this note. **(ours)** `docs/USERS_AND_GROUPS.md:27` already says the same.

---

## 9. Open questions and limits of the evidence

- **No runtime verification.** Everything here is static reading of two local copies at the commits above; no sign-in, sharing, link redemption or invitation was exercised, and no test was run. Comments and test names are cited as corroboration but not as executed proof.
- **`docs/sharing.md` is referenced but absent** (`packages/workshop-shared/src/api.ts:10364`). The "owner-only exceptions" are therefore not fully enumerated; I verified the owner-specific rules named in this note but cannot rule out others in the ~20,000-line `overseer.ts`.
- **Selective reading of very large files:** `packages/workshop-backend/src/overseer.ts` (20,353 lines), `packages/workshop-shared/src/api.ts` (10,558 lines), `user.ts` (3,843 lines), `admin-settings.ts` (2,296 lines) were read in the relevant regions and searched by pattern, not line by line. A feature outside those regions could have been missed; the group/invitation claims are based on the type model and repo-wide searches as well as reading.
- **No admin users/workspaces UI found** in the two frontends inspected; the directory's users listing exists as RPCs. **[Unknown]** whether a separate operator app or internal page uses them. The production `features/user-directory` files exist but were not read.
- **"Added person finds the workspace only after opening it"** is inferred from the write path (`recordSharedWorkspaceOpen` is called on a collaborator's open; the listing is built from those records). No delivery/notification code exists in the backend; I did not inspect Cloudflare's closed-source deployment for anything extra.
- **Presence visibility to `use` viewers** follows from the `UseOverseerInterface` comment and the presence subscription it allows; I did not trace every field that reaches a `use` viewer's UI.
- **Rate limiting** on `searchUsers`, `addCollaborator` and preflight was not examined (limits in section 3.9 are size/result limits, not rate limits). Our design's rate limits (`docs/USERS_AND_GROUPS.md:84`) remain ours to implement.
- **Only the directories named in the brief** were searched for mailers; a platform mailer could in principle exist outside `workshop-backend`, but no invitation-related sender was found; the only "send" code found is in gatekeepers that act on a user's own Google/Microsoft account.
- **Not inspected:** Cloudflare OS's `access.ts` JWT verification, gatekeepers' observer/`addObserver` implementations, Kumo UI internals, the production `ShareModal` flow in detail (the experimental dialog is the one described).
- **Drift:** the second copy differs only in the files listed at the top for the areas examined; if anything depended on lines added since 2026-12-15 (the extra protected-resources UI in `ShareWorkspaceDialog`), it is described from the primary copy.

---

## 10. Evidence index

Paths relative to the Cloudflare OS repo root. Line ranges are as of `f348329`.

| File | Lines | Shows |
|---|---|---|
| `README.md` | 1-3, 18, 44-48, 232-242 | internal single-company origin; "copy and customise"; early access; contribution stance |
| `LICENSE` | 1-3 | Apache License 2.0 |
| `AGENTS.md` | 36, 50 | experimental vs production frontends; kernel/API discipline |
| `packages/ui/src/lists/nameGroups.ts` | 3-47 | pure A–Z/# display grouping |
| `packages/ui/src/lists/nameGroups.test.ts` | whole file | tests for the same |
| `packages/workshop-frontend-experimental/src/workspaces/workspaceList.ts` | 42 | `groupByName` for workspaces |
| `packages/workshop-frontend-experimental/src/workspaces/libraryItemList.ts` | 17 | `groupByName` for library items |
| `packages/workshop-frontend-experimental/src/library/templateList.ts` | 45 | `groupByName` for templates |
| `packages/workshop-frontend-experimental/src/library/libraryList.ts` | 154 | `groupByName` for library |
| `packages/workshop-frontend-experimental/src/automations/automationList.ts` | 65 | `groupByName` for automations |
| `packages/ui/src/index.ts` | 26 | re-export |
| `packages/ui/src/sharing/MemberListItem.tsx` | 5-50 | row model; icon prop; "(you)"; landed highlight |
| `packages/ui/src/sharing/AccessMenu.tsx` | 4-54 | access choices with hints; danger remove; aria-label |
| `packages/ui/src/sharing/ShareNote.tsx` | 5-41 | info/success/caution tones; errors are Banner |
| `packages/workshop-shared/src/api.ts` | 56-105 | LoginAttempt; confirmLogin/ticket/nonce |
| | 107-157 | authenticate, Access, password argon2id scheme, createAccount |
| | 190-195 | UserNotification kinds only taskCompleted / permissionRequested |
| | 1035-1056 | directory record id rules, text clamp |
| | 1070-1106 | whoami, device handoff start, searchUsers docs & toggle |
| | 2083-2090 | AdminSettingsView toggles |
| | 2330-2371 | admin listing limits; AdminUserRecord/Query/Page |
| | 3820-3884 | AdminApi.listUsers / inspectUser / inspectWorkspace docs |
| | 4264-4285 | admin workspace description (collaborators etc.) |
| | 4948-4994 | ServerConfig: authMode, signups, userSearch, snapshotSharing |
| | 5620-5724 | WorkspaceMetadata: urlId, role, containsRestrictedData, ownerInvitesOnly |
| | 7351-7392 | listCollaborators / preflightShare / addCollaborator contract |
| | 7394-7422 | remove/preview removal, keepUsers/keepView |
| | 7429-7495 | share link create/copy/list/update/revoke/default/preview |
| | 8024-8038 | AiChatAuthorInfo |
| | 10360-10442 | CollaboratorRole/Grant/Access/PreflightResult/PermissionEdge |
| | 10444-10466 | PreflightResult / PreflightShareResult |
| | 10501-10557 | CollaboratorInfo / AffectedCollaborator / ShareLinkInfo |
| `packages/workshop-shared/src/gatekeeper.ts` | 350-374 | provider AccessPrincipal kinds incl. group |
| | 377-392 | SubresourceAccess / AccessDescription |
| | 2015-2049 | containsRestrictedData / ownerInvitesOnly semantics |
| `packages/workshop-backend/src/sharing.ts` | 1-29 | module header: access, lazy revocation, hooks |
| | 44-133 | access algebra, GrantFields, ceilings |
| | 135-153, 669-676 | share-key HMAC and 128-bit mint |
| | 176-289 | SharingCaller, flags, shareLinks allowed, can-share, preflight/actual policy, effective access |
| | 291-367 | redeemShareKey |
| | 377-450 | list/add collaborators, no-narrowing edge logic |
| | 452-520 | preview/remove; owner vs own-edge severance; keepUsers/keepView |
| | 525-667 | link manager checks; create/copy/default links |
| | 696-749 | update/revoke links, soft revocation, re-root |
| | 754-838 | computeEffectiveAccess fixed point and ownerInvitesOnly filtering |
| | 849-901 | affected diff; kept-user re-rooting |
| `packages/workshop-backend/src/overseer.ts` | 8559-8629 | latch flags transaction; affected users; restart/disconnect |
| | 14622-14687 | preflightShare |
| | 14692-14754 | preflightConnect |
| | 15140-15218 | open(): role, share key, authorize, shell grant |
| | 15220-15281 | record shared workspace open on the User DO |
| | 15319-15332 | Use vs full interface selection |
| | 17996-18065 | collaborator RPCs incl. add (exact id only), remove, restart |
| | 18067-18102 | revoke link RPC + after-revocation cleanup |
| | 18131-18184 | UseOverseerInterface restrictions, presence, default-deny |
| | 18532-18559 | restricted interface denies roster/invite/link calls |
| `packages/workshop-backend/src/storage-schema/overseer-storage.ts` | 1204-1279 | CollaboratorRecord, ShareLinkRecord (no expiry), ShareKeyAliasRecord |
| | 1632-1635 | ownerInvitesOnly singleton default false |
| `packages/workshop-backend/src/share-preflight.ts` | 4-19, 21-67 | provider-principal matcher; email test; preflight matcher |
| `packages/workshop-backend/src/user.ts` | 71-72 | 30-day native device session |
| | 464-526 | directory sync; session authenticate |
| | 528-550 | Access account creation/login |
| | 552-657 | new session token; device-session handoff staging/consumption |
| | 659-730 | password login/create; gatekeeper login/create |
| | 1438-1546 | shared workspace listing created/updated on open |
| | 1971-1987 | listWorkspaces/subscribe over stored listings |
| | 3835-3843 | username normalization |
| `packages/workshop-backend/src/storage-schema/user-storage.ts` | 78-99 | LoginSessionRecord (browser no expiry); PendingDeviceHandoffRecord |
| `packages/workshop-backend/src/server.ts` | 102-104 | CF_ACCESS_AUD/ISS env |
| | 139-150, 189-193 | user-search policy; search excludes caller |
| | 451-460 | listWorkspaces delegation |
| | 946-988 | gatekeeper login start/confirm RPCs |
| | 990-1085 | authenticate, Access, login, createAccount |
| `packages/workshop-backend/src/auth/config.ts` | 18-27, 29-64, 90-98 | auth vendor allowlist; ADMINS/SUPER_ADMINS; password auth switch |
| `packages/workshop-backend/src/auth/login-flow.ts` | 1-35, 87-175, 191-253 | PendingLogin protocol; popup confirm; user keyed by email |
| `packages/workshop-backend/src/auth/device-session-handoff.ts` | 1-39, 63-100 | credential kinds; 2-min handoff; encryption |
| `packages/workshop-backend/src/auth/device-session-callback.ts` | 12-79 | one-use ticket, navigation checks, loopback/desktop callback |
| `packages/workshop-backend/src/auth/auth-vendors.ts` | 8-35 | gatekeeper binding discovery |
| `packages/workshop-backend/src/user-directory.ts` | 7-13, 91-139, 148-165, 222-237, 246-323 | limits; lazy directory; sync; search; admin lists |
| `packages/workshop-backend/src/admin-access.ts` | 52-75, 135-142, 159-184, 216-233, 296-308 | env bounds; access policy; view terms/expiry |
| `packages/workshop-backend/src/admin-user-view.ts` | 1-6, 35-55, 67-144, 146-284 | read-only admin user view; auditing; content |
| `packages/workshop-backend/src/admin-config.ts` | 401-411 | userSearch defaults opposite of signups |
| `packages/workshop-backend/src/storage-schema/admin-settings-storage.ts` | 198-200 | default flags |
| `packages/workshop-backend/src/notification-service.ts` | 1-2, 133-171 | fixed push templates; no invite kind |
| `packages/workshop-backend/__tests__/sharing.test.ts` | 325, 338, 475, 634, 1245-1455 | add-owner refusal; build required; revocation propagation; lazy non-pruning; ownerInvitesOnly suite |
| `packages/integration-tests/__tests__/sensitive-observations.test.ts` | 219-234, 291-330 | restricted-data and ownerInvitesOnly end-to-end expectations |
| `packages/workshop-frontend-experimental/src/workspaces/ShareWorkspaceDialog.tsx` | 70-73, 118-151 | access hints; collaborators/editors; invite copy; search excludes |
| | 181-265 | access change; preflight summary/copy |
| | 267-335 | invite submit/confirm; link choices; header/title |
| | 369-517 | dialogs states, InviteField wiring, panels, cautions |
| | 518-637 | "Who has access" list incl. Everyone-in row and link row; snapshot; footer |
| | 675-873 | snapshot page, protected resources page, wrapper |
| `packages/workshop-frontend-experimental/src/workspaces/sharingRules.ts` | 16-110 | ShareStanding, ShareTarget, ACCESS_LABELS, grantOf, covers/canChange/inviteRefusal |
| | 128-142, 175-283 | fragment key helpers; RemovalOutcome; protected resources |
| | 318-348 | resourceTree |
| `packages/workshop-frontend-experimental/src/workspaces/SharingSession.ts` | 45-83, 103-205 | link/snapshot types; use-session privacy; load |
| | 244-335 | linkToCopy; invite; changeAccess; preview/remove; preflightShare |
| | 393-426 | setLink off/on/change |
| `packages/workshop-frontend-experimental/src/blocks/InviteField.tsx` | 5-40, 95-183 | combobox, labels/placeholders, states, keyboard |
| `packages/workshop-frontend-experimental/src/workspaces/useInvite.ts` | 7-75 | feedback tones; no-account message; landed highlight |
| `packages/workshop-frontend-experimental/src/workspaces/useUserSearch.ts` | 7-39 | 150 ms debounce; enabled/exclude |
| `packages/workshop-frontend-experimental/src/workspaces/WorkspaceMemberList.tsx` | 11-84 | role labels; loading/error/empty; use privacy |
| `packages/workshop-frontend-experimental/src/workspaces/workspaceMembers.ts` | 9-27 | members = owner + collaborators; excludes `use` |
| `packages/workshop-frontend-experimental/src/blocks/RemovalDialog.tsx` | 38-115 | consequence copy; dependents; confirm gating |
| `packages/workshop-frontend-experimental/src/workspaces/useRemoval.ts` | 13-63 | preview call; keep set; confirm |
| `packages/workshop-frontend-experimental/src/workspaces/ShareWarning.tsx` | 14-90 | grouped warnings; Private/Unverified; recheck/review |
| `packages/workshop-frontend-experimental/src/workspaces/ShareLinkGate.tsx` | 28-139 | link redemption UI; key stripping; broken/confirm states |
| `packages/workshop-frontend-experimental/src/gallery/SharingPreview.tsx` | 253-270 | "Everyone in Engineering Notes" gallery row |
| `packages/workshop-frontend-experimental/src/settings/admin/AdminAccessSettings.tsx` | 11-54 | three admin toggles and copy |
| `packages/workshop-frontend/src/ShareModal.tsx` | 1-2139 (e.g. 1499, 1834-1839) | production modal has its own sharing implementation |
| `packages/gatekeeper-google/src/gmail.ts` | 6298 | provider group audience example |
| `packages/gatekeeper-google/src/chat-api.ts` | 556 | Google Chat "group" member kind |
| `packages/gatekeeper-google/src/google-configurators.ts` | 958-960 | Drive tree buckets named "group" (unrelated) |
| **(ours)** `docs/USERS_AND_GROUPS.md` | 3-17, 24-27, 39-48, 50-62, 68-72, 78-84, 196-209 | design direction, roles, invitation lifecycle, grant/agent model, invariants, open decisions |
