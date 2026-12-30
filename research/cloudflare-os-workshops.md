# Cloudflare OS: what "workshop" actually means, and how workspaces / gadgets / apps are managed

**Research for:** P-27, AI OS Desktop — Users, Groups & Agency design (input to `docs/USERS_AND_GROUPS.md`)
**Status:** research note, read-only source investigation. No packages installed, no build run, no repository modified.
**Primary revision:** `cloudflare/cloudflare-os` at `https://github.com/cloudflare/cloudflare-os`, git `main` at `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24). All line numbers below are for this revision and are relative to the cloudflare-os root. Local checkout paths are not recorded (REP-016 sanitisation).
**Second revision checked:** the same repository, git `main` at `23385a19a025e05826f20e38e958a1ccd71633bb` (2026-12-15). It has the same five `workshop-*` packages; the findings below were taken from the newer revision.
**Convention:** a claim without a "guess/inference" label is read directly from the cited lines. Anything I could not confirm from source is marked **[INFERENCE]** or **[NOT DETERMINED]**.

---

## Executive summary

- **There is no "workshop" object in the data model.** "Workshop" is the name of the *whole application* — "the Gadgets Workshop UI", "the Gadgets Workshop server", the `@gadgets/workshop-*` packages (`AGENTS.md:35-38`) — later branded Cloudflare OS (`packages/workshop-shared/src/api.ts:2027-2034`). The five packages the owner highlighted are the layers of this one app (kernel, evals, two UI shells, shared RPC schema), not five kinds of workshop or an app-management framework (`AGENTS.md:35-46`).
- **The real app-management hierarchy is: User → Workspace → Gadget, with Blueprint as template.** A Workspace is "one Overseer DO and everything in it" (`packages/workshop-shared/src/api.ts:5616-5619`); a Gadget is the private app instance (`README.md:52-62`); a Blueprint is shared gadget code that others instantiate (`README.md:89-91, 150-156`; `docs/blueprints.md:3-7`). If the owner's phrase "creating different workshops which is like apps" means "create/list/own many isolated app containers", that capability exists — but the object is a **Workspace**, the app inside it is a **Gadget**, and "Workshop" is neither.
- **One deployment has many users; one user has many workspaces; one workspace has many gadgets.** Every workspace is its own Durable Object and every gadget runs in a Dynamic Worker Facet (`README.md:116`); the workspace supports multiple gadgets with `defaultGadgetId` kept only for legacy records (`packages/workshop-shared/src/api.ts:5700-5708`; `packages/workshop-backend/src/storage-schema/overseer-storage.ts:1585-1604`).
- **Creation is workspace-centric but invisible.** Classic UI: the home page *is* the "new workspace" launcher (`packages/workshop-frontend/src/routes/index.tsx:49-52`); `/workspaces` has a "Create workspace" button that only routes to `/` (`packages/workshop-frontend/src/routes/workspaces.tsx:25-32`). Experimental UI: "Each chat you start makes one" — the first message creates the workspace (`packages/workshop-frontend-experimental/src/routes/_app/workspaces.tsx:16-17`; `.../routes/_app/index.tsx:104-119, 320-321`). Creating from a blueprint uses `AuthenticatedApi.newWorkspaceFromBlueprint()` (`api.ts:1703-1718`; `server.ts:623-737`).
- **Ownership is single-user, stored as the workspace's `ownerId` (the owner's User-DO id), set on first open after the owner's account confirms the workspace record** (`overseer.ts:15096-15132`; `overseer-storage.ts:1515-1521`). The owner is the implicit root of sharing and is never stored as a collaborator (`docs/sharing.md:141-143`). I found no ownership-transfer RPC **[INFERENCE: absence of transfer/owner-change code]**.
- **Sharing is user + workspace + share-link only.** Roles are `"build"` (edit the whole workspace) and `"use"` (use named gadgets, live or view-only snapshot) (`api.ts:10360-10379`). People are added one at a time by username/email; nobody is notified in-product; share links grant `"workspace"`, one gadget live, or one gadget view-only (`docs/sharing.md:79-91`). Access is a fixed-point computation over `{user | shareKey}` permission edges rooted at the owner, recomputed on every open, with lazy (non-cascading) revocation, preview/confirm, `keepUsers`, and `ownerInvitesOnly` (`docs/sharing.md:107-235`; `sharing.ts:774-838`).
- **There is no group, team, organization, or tenant entity in the core.** Searches of the backend and shared API for organization/tenant/group membership terms return only comments or the Context gatekeeper's own collection sharing (`plans/context-collection-sharing.md:14-37`) and Google-Group membership verification inside one connector (`plans/gmail-group-sharing.md:1-8, 41-54`). "Groups" in the UI are list headings (`packages/ui/src/lists/nameGroups.ts:1-19`). Deployment admins are an env-var allowlist, not an org role (`packages/workshop-backend/src/auth/config.ts:29-64`).
- **Management is per-user listing plus per-workspace capability.** Owned and shared workspaces appear in one list; shared ones carry the owner profile and cached role (`docs/sharing.md:99-105`; `api.ts:5660-5672`); per-user pin/mute live in the user's own account (`user.ts:1999-2006`; `api.ts:5654-5658`). Gadgets are listed through workspace subscriptions (`api.ts:6481-6492, 9362-9427`) and flattened into a user-level Outputs/Library index (`api.ts:1407-1418, 5875-5938`; `user-storage.ts:233-248, 321-330`).
- **Admin is deployment-scoped, not workspace/org-scoped.** Admins come from `ADMINS`/`SUPER_ADMINS` (`auth/config.ts:36-64`); admin settings are deployment-wide knobs (site, signups, gatekeepers, formats, models, access, audits) in an `AdminSettings` DO mirrored to KV (`backend/AGENTS.md:83-118`; `admin-settings-storage.ts:22-172`); admin workspace actions are only `stopAgent` and `restartWorkspace` (`api.ts:2928-2946`). There is no admin "enable/disable this workspace/app" switch.
- **Reusable for our Agency feature:** the *shape* of the model (user-private state separated from resource state; a resource grant keyed by principal + role; owner as root; access computed at request time rather than copied to users), the token discipline for share links (random ≥128-bit key, only HMAC hash stored, rotating keys per link, revoke-all-keys), the preview-then-remove "who loses access" idea, and the two-level UI (list + detail tabs + people-and-link share dialog). These align with `docs/USERS_AND_GROUPS.md` (role-scoped visibility, hashed invitation tokens, revocation at next access check, Group as share principal).
- **Do not copy:** Durable-Object-per-user/workspace, Dynamic Worker facets, Cap'n Web RPC/stub capabilities, gatekeeper "observer" verification and restart-on-revocation, the git-backed blueprint release/merge engine, or the UI kit. More importantly, do not copy their *sharing semantics* wholesale: there, "sharing" means collaborators editing one shared container; their only non-user principal is a share link; they have no pending invitation (direct add needs an existing account, share-link redemption grants immediately), no group, no target-bound/expiring single-use token, and no ownership transfer. Our Agency design needs all of those and is genuinely additive.

---

## What a workshop is

### Semantics (verified)

| Term | What the source says | Evidence |
|---|---|---|
| **Workshop** | The product/application name: "Gadgets Workshop UI", "Gadgets Workshop server", "the application's RPC interface". Later the same thing is branded Cloudflare OS (`DEFAULT_SITE_NAME = "Cloudflare OS"`, `siteName` configurable per deployment). | `AGENTS.md:35-38`; `packages/workshop-shared/src/api.ts:1, 2027-2034`; `README.md:1-18` |
| **Deployment / instance** | One installation of Cloudflare OS (router + backend + optional gatekeepers + UI). "make it *Your Company* OS". No per-app deployment in the code. | `README.md:18, 30, 176-182`; `AGENTS.md:46` |
| **Workspace** | The tenant/container unit: "one Overseer DO and everything in it"; "an isolated environment with its own conversations, gatekeepers, and outputs". Owned by one user. Holds multiple gadgets, chats, gatekeepers, actions/hooks, worktrees, blueprints. | `api.ts:5616-5619`; `packages/workshop-frontend/src/routes/workspaces.tsx:20-23`; `README.md:116`; `overseer-storage.ts:227-399` |
| **Gadget** | The actual app: "a private instance of the slide deck software just for you … runs in a separate sandbox", built by AI or by hand; "each file — or 'Gadget' — is potentially its own custom application". This is what the Library's **Apps** tab lists. | `README.md:52-62, 81-83`; `api.ts:9371-9427`; `packages/workshop-frontend-experimental/src/library/LibraryView.tsx:103-109` |
| **Blueprint** | "template": shared source code of a gadget that others instantiate into their own copy; carries code + binding requirements + metadata, not storage/chat/credentials. UI calls these "Blueprints" (experimental route files call them templates). | `README.md:89-91, 150-156`; `docs/blueprints.md:3-7, 20-32`; `packages/workshop-frontend-experimental/src/library/TemplatePageView.tsx:176-177` |
| **Output** | A Library projection: one gadget (or formatted output) as seen across all workspaces, identified by `(workspaceId, workpieceId)`. Library tabs are "Apps" (custom gadgets), "Outputs" (formatted docs/sheets/slides) and "Automations". | `api.ts:5875-5938`; `LibraryView.tsx:103-109`; `packages/workshop-frontend/src/routes/outputs.tsx:31-37` |
| **Workpiece** | Umbrella for the registry entries in a workspace: gadget and worktree (gatekeeper/connection workpieces are not listed). `WorkpieceId` is a number allocated per workspace. | `api.ts:596, 9362-9369`; `overseer-storage.ts:227-399` |
| **Gatekeeper** | Connector/capability adapter to an external service (not an "app" in the workshop sense, though a gatekeeper may optionally ship a management UI called a "gatekeeper app"). | `README.md:64-79`; `api.ts:1741-1748`; `packages/workshop-backend/AGENTS.md:53-81` |

### Entity map

```
One deployment (one "Cloudflare OS" / "Workshop" installation: router + workshop-backend + gatekeepers + a frontend)
│  deployment-wide: UserDirectory DO (lazy dir of users/workspaces), AdminSettings DO + KV, AdminAudit DO
│
└── User (1 UserDurableObject per account; identity = username/email; profile = AiChatAuthorInfo)
    ├── owned Workspaces (1 OverseerDurableObject per workspace)
    │   ├── id (DO id) + urlId (22-char link id), title, look, ownerId, flags
    │   ├── Gadget (app instance)  ← multiple per workspace
    │   │      id (number), urlId, title, output format, look, commitId (head), bindings, upstream blueprint, pending?
    │   ├── Worktree (chat-private file tree, same `gadgets` registry, type:"worktree")
    │   ├── Gatekeepers/connections, chats, hooks/automations, actions, observers
    │   ├── Blueprints published from its gadgets (source of truth here; releases are git commits)
    │   └── Collaborators + share links (grants → effective access computed at open)
    ├── shared Workspaces (a listing mirror in this User DO, carrying owner profile + cached role;
    │      added the first time the user opens the shared workspace; "Dismiss" removes only the listing)
    ├── Output index (every gadget across workspaces, flattened for Library/Outputs/search)
    ├── Own blueprints + Blueprint library (saved-by-reference or uploaded .gadget archives)
    ├── AI models, connected accounts, notification/unread state, pinned/muted workspaces, preferences
    └── account-wide admin grant (optional)
```

Key implication of the nesting: **a Workspace is not an app and a Gadget is not a workspace.** A workspace can contain several apps; an app's identity (`workspaceId, workpieceId`) is only unique inside its workspace, while the user-level Library re-keys it as an output. A gadget can move from one workspace only by being republished as a blueprint and instantiated elsewhere; its code follows a blueprint with merge-based updates ("no automatic updates") (`docs/blueprints.md:297-304`).

### Package map (why "workshop-*" is not app management)

| Package | Role (from repo docs) |
|---|---|
| `packages/workshop-backend` | The Gadgets Workshop **server** / "kernel": Durable Objects, API implementation, agent, storage, admin, sharing (`AGENTS.md:37`; `workshop-backend/AGENTS.md:1-4`). |
| `packages/workshop-shared` | The application's RPC interface/types shared by client and server (`AGENTS.md:38`; `api.ts:1`). 523 KB `api.ts`. |
| `packages/workshop-frontend` | The classic "Gadgets Workshop UI", a pure client SPA (React, Kumo UI, Phosphor, Vite) over the WebSocket RPC (`AGENTS.md:35`). Production serves only this UI (`AGENTS.md:36`). |
| `packages/workshop-frontend-experimental` | In-progress rework with reduced scope ("chat, Library, Workspaces"); chosen per browser by the `cfos-ui` cookie where the backend serves pages itself; not the production router UI (`AGENTS.md:36`; `packages/workshop-shared/src/feature-flags.ts:7-27`; `packages/workshop-backend/src/ui-variant.ts:19-35`). |
| `packages/workshop-evals` | Agent **evaluation** suite (Vitest + vitest-evals; tasks run as model-by-trial cases on a Workshop), e.g. `evals/chess.eval.ts`; not app management (`packages/workshop-evals/package.json:6-11`; `packages/workshop-evals/src/eval.ts:36-45`). |

---

## Lifecycle and management flows

### Create

- **Blank workspace, classic UI.** `/` composer → `AuthenticatedApi.newWorkspace()` (`api.ts:1363-1380`) → server allocates a new DO id, records `{id, title:"Untitled Workspace"}` in the owner's User DO, then opens it (`server.ts:435-449`; `user.ts:2014-2017`). `Overseer.open()` performs a first-open handshake: it asks the owner's User DO for the record, refuses if missing or if the record is a shared listing (`meta.owner`), then sets `ownerId`, initializes schema/`urlId`/`createdAt` (`overseer.ts:15107-15132`).
- **Provisional first.** A new workspace has no `lastActive` until activity, so `listWorkspaces()` hides it (`api.ts:1366-1372`; `user.ts:282-291, 1975-1982`). The home composer may pre-create one on first interaction and reuse it for the first chat (`packages/workshop-frontend/src/routes/index.tsx:114-150`).
- **Experimental UI.** No create button: "A workspace is made by the first message of a chat started on the home page"; `onNewWorkspace` navigates to `/` (`packages/workshop-frontend-experimental/src/routes/_app/workspaces.tsx:16-17`); the empty state's "New workspace" button calls it (`.../workspaces/WorkspacesPane.tsx:246-253`). `ensureWorkspace` calls `api.newWorkspace()` (`.../routes/_app/index.tsx:104-119`), and sending calls `startConversation(() => startIn === undefined ? api.newWorkspace() : api.openWorkspace(startIn), ...)` (`.../routes/_app/index.tsx:320-321`).
- **From a blueprint/template.** `UseTemplate.make()` calls `api.newWorkspaceFromBlueprint(template.id, answers)` then `setTitle` (`packages/workshop-frontend-experimental/src/library/UseTemplate.tsx:44-50, 109-119`). Server: read blueprint KV → new DO id → record in owner's User DO → open → `initializeFromBlueprint` → create gatekeepers from the user's binding assignments and bind them into the new gadget → return the opened Overseer (`server.ts:623-737`; `docs/blueprints.md:261-278`). UI label: **"Use blueprint"** (`TemplatePageView.tsx:176-177`).
- **A gadget (app) inside an existing workspace.** `Overseer.createGadget(title, chatId?, bindingName?)`: with no `chatId` it is permanent and gets an empty initial commit; with `chatId` it is provisional to that chat and appears only while that chat is pending (`api.ts:6494-6515`; `overseer.ts:16525-16603, 16559-16598`; `GadgetSummary.chatId` `api.ts:9418-9427`). The agent creates gadgets the same way through its own tools; bindings are not auto-assigned on the agent's blueprint path (`docs/blueprints.md:286-295`). Creating from a blueprint in an existing workspace is `GadgetClient.applyBlueprint()` (a proposal chat, not an immediate change) (`api.ts:10302`; `docs/blueprints.md:297-309`).

### List / discover

- **Workspace list (owner + shared).** `AuthenticatedApi.listWorkspaces()` → `UserDurableObject.#listWorkspaces()` iterates the user storage collection **named `gadgets`** (legacy name) and filters provisional records (`api.ts:1382-1390`; `user.ts:1971-1982`; `user-storage.ts:127-139, 294-296`). A shared workspace is not listed until the collaborator first opens it; then `recordSharedWorkspaceOpen` stores title, owner profile, cached role, `lastActive` in their User DO (`docs/sharing.md:99-105`; `user.ts:1458-1490`). Revocation does not proactively delete the stale listing; the next open is denied and the client forgets it (`docs/sharing.md:103-105`; `server.ts:409-416`). Subscription is snapshot + incremental `updated()` (`api.ts:5760-5770`; `user.ts:1984-1997`). Sorting/pinning: pinned first then `lastActive` (classic `GadgetList.tsx:235-242`); pin stored per user (`user.ts:1999-2006`).
- **Outputs / Library index.** `listOutputs()` / `subscribeToOutputs()` serve from the user's own DO; each workspace pushes its outputs via `syncWorkspaceListing()` keyed by monotonic `listingRev` (`api.ts:1407-1443`; `user.ts:2063-2125`; `user-storage.ts:321-350`; `workspace-listing.ts:21-65`). Library tabs: Apps / Outputs / Automations, shared search, filters, "New" menu (`LibraryView.tsx:103-109`; `NewOutputMenu.tsx:17-43`).
- **Blueprints.** `listOwnBlueprints()`, `listLibraryBlueprints()` (saved-by-reference + uploaded), `listFeaturedBlueprints()` (admin-featured), `listOutputFormats()` (admin-promoted "New Doc/Slides" formats) (`api.ts:1494-1503, 1643-1701`; `docs/blueprints.md:166-181, 227-231`). The experimental **Templates** route lives at `/library/templates` (`.../routes/_app/library.templates.index.tsx:10-28`).
- **Admin.** `AdminApi.listUsers()` / `listWorkspaces()` read the deployment-wide directory (search by owner/query, paging) (`api.ts:2373-2413, 3836-3841`; `docs/admin-access.md:42-70`). The directory is a workspace DO singleton (`getByName("")`) fed lazily because "Durable Objects cannot be enumerated" (`user-directory.ts:91-113, 116-139`).

### Update

- **Workspace rename / icon.** `Overseer.setTitle(title)` writes the title and awaits mirroring into the owner's listing; `setLook(look)` sets shape/color for everyone (`overseer.ts:16502-16519`; `api.ts:6425-6432`; `user.ts:2107-2113`). Only "build" sessions have these methods; a "use" shell denies them (`overseer.ts:18384-18385`).
- **Gadget rename / look.** `WorkpieceClient` (inherited by `GadgetClient`) `setTitle` / `setLook` (`api.ts:10065, 10160`; implemented at `overseer.ts:19179-19185`); look/rename are documented for anyone who may rename the gadget (`api.ts:9392-9398`).
- **Per-user list state.** Pin (`setWorkspacePinned`), notification mute, unread are per-user, stored in the user's account, not workspace metadata (`api.ts:1392-1393, 5654-5658`; `user.ts:1999-2006`).
- **Blueprints.** The gadget editor's Blueprints menu: "Publish as blueprint…" opens the modal; metadata edits, `updateCode` (new release/version), `updateBindings`, screenshot, delete, retry (`docs/blueprints.md:246-259`; `api.ts:7311-7347`). The experimental page exposes edit, delete, feature (admin) and version/screenshot (`TemplatePageView.tsx:158-177, 189-192`).
- **Admin writes to a workspace.** Only `"stopAgent"` (by `chatId`) and `"restartWorkspace"`, when `ADMIN_WORKSPACE_WRITES` is on, with a reason and an audit record (`api.ts:2928-2969, 3942-3955`; `docs/admin-access.md:69-70`). Admin settings (deployment-level) are audited diffs (`backend/AGENTS.md:113-118`).

### Delete / remove

- **Owner deletes the workspace.** `Overseer.deleteSelf()` — owner only — refuses non-owners, disables hooks, calls `beginDeletion(readers)` (tombstone `deleting=true`, queues removal to owner + every collaborator), removes itself from the directory, delivers updates, notifies/restarts sessions; the DO's storage is wiped (`ctx.storage.deleteAll()`) only after every listed user has acknowledged removal (`overseer.ts:16628-16666, 1786-1806, 1993-2005`; `overseer-storage.ts:1518-1521`). Undelete is a TODO (`api.ts:6434-6440`).
- **Collaborator leaves.** "Dismiss"/"Remove from my list" → `dismissSharedWorkspace(workspaceId)` → `forgetSharedWorkspace` deletes only the shared listing (and its outputs/unread rows), not access (`api.ts:1637-1641`; `user.ts:1543-1555`; classic `GadgetList.tsx:268-292, 442-455`; experimental `WorkspaceOptionsTab.tsx:25-36`).
- **Gadget delete.** Only the workspace owner can delete a gadget; a "build" collaborator can edit but not delete (`docs/sharing.md:19-24`). (The RPC name/signature is on `GadgetClient`; details of its implementation were not traced here.) **[NOT DETERMINED: exact delete-gadget implementation lines]**
- **Blueprint delete.** `Overseer.deleteBlueprint` (source workspace) / `deleteOrphanedBlueprint` (owner's User DO + KV), or `removeBlueprintFromLibrary` (uploaded ones also delete backing content) (`api.ts:7340-7341, 1691-1695, 1720-1724`; `docs/blueprints.md:147-164, 178-181`).

### Clone / copy

- **No workspace or gadget clone/duplicate RPC exists** in the shared API: searches for `cloneWorkspace`, `duplicateWorkspace`, `copyWorkspace`, `forkWorkspace`, `cloneGadget`, `duplicateGadget` find nothing. **[INFERENCE: "clone" is only via blueprints/import.]**
- **Copy via blueprint.** Publish a gadget as a blueprint (`GadgetClient.createBlueprint(title?, description?, screenshot?)`, `api.ts:10277`) and instantiate (`newWorkspaceFromBlueprint`). Each instantiation is a new workspace with its own DO/storage/bindings/chat history; blueprint does not carry gadget storage, chat history, commit history, or credentials (`docs/blueprints.md:3-7, 20-32, 261-285`). Updates are not automatic: applying a later release is a proposal chat that merges like code (`docs/blueprints.md:297-304`, `api.ts:10302`).
- **Copy across deployments.** Export `.gadget` archive (`PublicApi.downloadBlueprint`, `api.ts:169-172`) / import via `AuthenticatedApi.importBlueprint()` (`api.ts:1726-1730`; `server.ts:584-621`). Import creates a new local blueprint owned by the importer (`docs/blueprints.md:18, 295`).

### Share

- **Direct add.** `Overseer.addCollaborator(username, grant, note?)` — owner or "build" collaborator only; looks up the user account by username/email; returns `null` if no account exists; no in-product notification (`api.ts:7382-7392`; `docs/sharing.md:79-83`). Grant is `"workspace"` (→ `build`) or `{gadgetId, mode?: "view"}` (→ `use`, live or snapshot) (`api.ts:10360-10390`). UI: workspace/gadget row menu "Invite to workspace"; share dialog "Members of this workspace", "Anyone with your link", access menu "Can join" / "Can use" / "Can view" / "Requires invite" (`GadgetList.tsx:175-181`; `ShareModal.tsx:1742-1830`).
- **Permission graph.** Each collaborator record holds `addedBy: PermissionEdge[]` — either `{type:"user", sharer, role, gadgetId?, mode?}` or `{type:"shareKey", keyId, ...}` (`overseer-storage.ts:1204-1211`; `api.ts:10410-10442`). Effective access is the least fixed point of "owner → edges from sharers (or link creators) who hold build"; `build` covers all gadgets; `use` narrows to named gadgets; grants of deleted/provisional gadgets confer nothing (`sharing.ts:774-838`; `docs/sharing.md:107-177`). Computed live at each `open()`/`getGadget()`; nothing is denormalized into users (`docs/sharing.md:160-177, 207-219`).
- **Remove.** `removeCollaborator(profileId, keepUsers, gadgetId?, keepView?)`: owner severs all incoming edges; a non-owner can only sever their own outgoing user edges; the record is retained, so re-adding restores downstream grants (lazy undo) (`api.ts:7394-7422`; `docs/sharing.md:145-158, 194-196`). UI previews the "affected" set and lets the sharer keep named dependents with fresh edges (`previewRemoveCollaborator`, `keepUsers`; `docs/sharing.md:183-192`). If access actually narrowed, the Overseer is aborted ~100 ms later so live sessions reconnect and re-authorize (`docs/sharing.md:239-243`).
- **Share links.** `createShareLink(grant, note?, {default?})` mints a 128-bit random key, stores only its HMAC-SHA-256 hash, returns the raw key once; a link may own multiple keys (aliases); revoking revokes all keys; no expiry found; redemption happens inside `openWorkspace(id, shareKey)` / `openGadget(urlId, shareKey)` and immediately writes the collaborator edge (`api.ts:7429-7475, 1337, 1361`; `docs/sharing.md:87-97`; `overseer-storage.ts:1213-1279`). Per sharer/target there is at most one "default" link shown as "Anyone with your link" (`docs/sharing.md:89`). `ownerInvitesOnly` (set when a gatekeeper observation is marked so) disables share links and non-owner direct adds, and only owner edges count (`docs/sharing.md:221-235`; `sharing.ts:216-221, 250-268, 774-776`).
- **Access controls beyond sharing.** Restricting a workspace that observed sensitive data (`containsRestrictedData`) tightens web fetch and approval policy (`api.ts:5674-5681`; `overseer-storage.ts:1624-1630`). Snapshots ("Can view") are server-side clones of gadget facet storage with no bindings/network; the docs explicitly accept that stored data is disclosed unverified (`docs/sharing.md:40-77`). Admin content inspection requires a grant and an audit (`docs/admin-access.md:1-13`; `api.ts:3836-3865`).

### Admin (deployment-level management)

- **Who is admin.** `ADMINS` env allowlist of usernames/emails (`isDeploymentAdmin`) and `SUPER_ADMINS` for content approvals; auth config (providers, password on/off) is env-driven and deliberately not in `AdminConfig` (`auth/config.ts:29-64, 90-98`; `backend/AGENTS.md:93-95`).
- **Settings.** `AdminConfig` covers signups, user search, snapshot sharing, site name/logo, instructions, banner/accent, disabled/ambient gatekeepers and resources, restricted fetch hosts, promoted formats, AI-gateway models, update checks, admin access level and audit/report retention (`admin-settings-storage.ts:22-172`). Authoritative in an `AdminSettings` DO, mirrored to one reserved KV key for hot-path reads; every setter records an audit diff before taking effect (`backend/AGENTS.md:83-118`). Feature flags are separate: UI flags (`workshop-frontend-experimental`, `feedback-reports`) resolved per user via Flagship (`feature-flags.ts:7-27`; `workshop-backend/src/feature-flags.ts:19-52`). **None of this enables/disables a workspace or an app.**
- **Admin UI.** Classic `/admin` tabs General | Gatekeepers | Formats | Models | Access | Audit | Reports | Updates (`packages/workshop-frontend/src/AdminPage.tsx:525-542`; route `src/routes/admin.tsx:11-18`). Experimental `/settings` has the same admin parts: admin-general, admin-services, admin-formats, admin-models, admin-access, admin-audit, admin-reports, admin-updates (`.../settings/SettingsPane.tsx:80-94`).
- **Admin inspection.** `inspectWorkspace(id, reason, {access, lifetimeSeconds})` returns a read-only `AdminWorkspaceView`; every call is audited; content needs a live grant from the owner or super-admin approval (`api.ts:3843-3865`; `docs/admin-access.md:1-13, 42-70`). This is the closest thing to "managing other people's workspaces", and it is read-only investigation, not management.

---

## Key data model and API surface

### Core entities, ids, ownership

| Entity | Identity | Owner / membership fields | Where stored | Evidence |
|---|---|---|---|---|
| User | User-DO id derived from `idFromName(username/email)`; profile id is the username/email (`AiChatAuthorInfo.id`) | none (self) | `UserDurableObject` (`user.ts:362`) | `server.ts:990-1055`; `api.ts:8024-8057, 1047-1056` |
| Workspace | Workspace `id` (DO id, url-safe random/base64) + `urlId` (22-char base62 for `/workspace/<urlId>`; optional in metadata) | `ownerId` = owner's User-DO id, set on first open, immutable in code; never in collaborators | Overseer DO singletons + collections | `api.ts:5620-5635`; `overseer-storage.ts:1513-1521, 1576-1583`; `overseer.ts:15096-15132` |
| Workspace listing (per user) | `id` | owner's record has no `owner`; a shared listing has `owner: AiChatAuthorInfo`, `role: "build"|"use"` (cached, presentation only) + `chatAccessRequired` | User DO collection `gadgets` (`GadgetRecord = WorkspaceMetadata & {created,lastActive}`) | `user-storage.ts:127-139, 294-296`; `api.ts:5660-5672`; `user.ts:1458-1490, 1528-1531` |
| Gadget (app) | `WorkpieceId` number, unique only within the workspace; plus `urlId` for `/gadget/<urlId>` | inherits workspace ownership; per-gadget `use` grants are in collaborator edges | Overseer DO collection `gadgets` (unified workpiece registry) | `api.ts:596, 9362-9427`; `overseer-storage.ts:227-315, 1778-1805` |
| Worktree | number | chat-private | same `gadgets` collection, `type:"worktree"` | `overseer-storage.ts:317-399` |
| Blueprint | 128-bit random hex id (bundled ones readable ids) | `author: AiChatAuthorInfo`; owned by the gadget's owner at publish time | 1) Overseer DO `blueprints` (authoritative) 2) User DO `blueprints` (listing copy) 3) Workers KV (public lookup) + R2 (release pack, screenshots) | `docs/blueprints.md:9-18, 147-164`; `api.ts:9868-9904` |
| Blueprint library entry | blueprint id | per user | User DO `libraryBlueprints` (`uploaded` flag) | `user-storage.ts:120-125, 315-320`; `api.ts:10017-10024` |
| Collaborator | profile.id | `profile`, `addedBy: PermissionEdge[]` (each edge names sharer or link) | Overseer DO `collaborators`; `ObserverRecord` per profile for gatekeeper verification | `overseer-storage.ts:1204-1211, 1281-1312, 2045-2047, 2075-2086`; `api.ts:10410-10442` |
| Share link / key | link id = HMAC-SHA-256 hex of first key; aliases keyed by their own hash | `createdBy`, `role`, `gadgetId`/`gadgetIds`, `mode`, `default`, `revoked` | Overseer DO `shareKeys` | `overseer-storage.ts:1213-1279, 2049-2058`; `docs/sharing.md:87-97` |
| Output (Library) | `(workspaceId, workpieceId)` | `owner` + `role` for shared | User DO `outputs` index (pushed from workspaces) | `user-storage.ts:233-248, 321-330`; `api.ts:5875-5938` |
| Gatekeeper (connection) | `WorkpieceId` in workspace | created via user's connected account; bindings per gadget | Overseer DO `gatekeepers` | `overseer-storage.ts:227-315, 1814-1825`; `api.ts:1505-1515` |
| Admin settings | singleton | deployment | `AdminSettings` DO + KV mirror | `admin-settings-storage.ts:1-8, 22-172`; `backend/AGENTS.md:96-99` |
| Directory | singleton `getByName("")` | deployment | `UserDirectoryDurableObject` SQL tables users / user_activity / workspaces | `user-directory.ts:91-139` |

**Notable flags on a workspace (Overseer singletons):** `ownerId`, `deleting`, storage schema version 13 (with migration history), `title`, `look`, `urlId`, `unpublishedUrlIds`, `defaultGadgetId` (legacy), `containsRestrictedData` (stored under legacy key `prohibitAllSharing`), `ownerInvitesOnly`, `ownerAdminGrant`, `listingRev`, `pendingUserUpdates` collection (`overseer-storage.ts:1515-1685, 1688-1699`).

**Notable user-DO state:** profile singleton (`type:"user"`, name, id=username/email), `preferences`, `pinnedBlueprints`, `nextAccountId`, `accountAdminGrant`, `passwordHashHash`, `dailyLlmCount`, plus collections `gadgets` (workspace listings), `blueprints`, `libraryBlueprints`, `outputs`, `workspaceAttention`, `workspaceHooks`, `listingRevs`, `aiModels`, `connectedAccounts`, `sessions` (`user-storage.ts:275-426`).

### API surface (the parts that matter for us)

All client/server calls are Cap'n Web RPC over a WebSocket; top-level `AuthenticatedApi` (`api.ts:1070`) returns capability stubs (`Overseer`, `GadgetClient`, `AdminApi`) (`api.ts:1, 1070-1072`; `docs/sharing.md:207-219`).

**Workspace lifecycle / listing**

- `openWorkspace(id, shareKey?, configureObservers?)` / `openGadget(gadgetUrlId, shareKey?)` — `api.ts:1316-1361`; server `server.ts:422-433` and `#openWorkspaceInternal` `server.ts:355-420`.
- `newWorkspace()` — `api.ts:1363-1380`; `server.ts:435-449`.
- `listWorkspaces()` — `api.ts:1382-1390`; `server.ts:451-453`; `user.ts:1971-1982`.
- `setWorkspacePinned()` / `subscribeToWorkspaces()` — `api.ts:1392-1405`.
- `dismissSharedWorkspace(workspaceId)` — `api.ts:1637-1641`; `server.ts:539-540`.
- `listOutputs()` / `subscribeToOutputs()` / `subscribeToWorkspaceSummaries()` / `subscribeToWorkspaceHooks()` — `api.ts:1407-1462`.
- `listOutputFormats()` — `api.ts:1494-1503`.
- `newWorkspaceFromBlueprint(blueprintId, bindings)` — `api.ts:1703-1718`; `server.ts:623-737`.
- Blueprints: `listOwnBlueprints`, `getOwnBlueprint`, `subscribeToOwnBlueprints`, `listLibraryBlueprints`, `setBlueprintPinned`, `isBlueprintPinned`, `listFeaturedBlueprints`, `addBlueprintToLibrary`, `removeBlueprintFromLibrary`, `isBlueprintInLibrary`, `deleteOrphanedBlueprint`, `importBlueprint` — `api.ts:1643-1730`.
- Gatekeeper management apps: `listGatekeeperApps()` — `api.ts:1741-1748` (`/gatekeepers/$appId`; `backend/AGENTS.md:77-81`).

**Inside a workspace (`Overseer`, `api.ts:6393-6402`)**

- `getMetadata()`, `subscribeToMetadata()` — `api.ts:6403-6416`.
- `setTitle(title)`, `setLook(look)` — `api.ts:6425-6432`; `deleteSelf()` — `api.ts:6434-6440`.
- `subscribeToWorkpieces(subscriber)` — `api.ts:6481-6492`; `createGadget(title, chatId?, bindingName?)` — `api.ts:6494-6515`; `getGadget(id, configureObservers?)` — `api.ts:6517-6529`; `getGadgetSnapshot(id)` — `api.ts:6531-6542`; `isViewOnly(id)` — `api.ts:6544-6550`.
- Blueprints from this workspace: `listBlueprints()`, `updateBlueprint()`, `deleteBlueprint()`, `retryBlueprintPublish()` — `api.ts:7311-7347`.
- Collaborators: `listObserverRequirements()`, `listCollaborators()`, `preflightShare()`, `preflightConnect()`, `addCollaborator()`, `removeCollaborator()`, `previewRemoveCollaborator()` — `api.ts:7349-7422`.
- Share links: `createShareLink()`, `newShareLinkKey()`, `listShareLinks()`, `updateShareLink()`, `revokeShareLink()`, `changeDefaultShareLink()`, `previewRevokeShareLink()` — `api.ts:7424-7495`.
- Per-gadget (blueprint): `GadgetClient.createBlueprint()` — `api.ts:10277`; `applyBlueprint()` — `api.ts:10302`; rename/look — `api.ts:10065, 10160`.
- Role-shaped capabilities: `OverseerClientInterface`/full `Overseer` for owner+build, `UseOverseerInterface` (implements all methods but denies non-allowlisted, default-deny at compile time) for "use", and a `GadgetSnapshotClient` for view-only (`docs/sharing.md:28-34, 40-59`; `overseer.ts:18349-18539`).

**Admin (`AdminApi`, obtained from `AuthenticatedApi.getAdminApi()`, not shown in the published interface excerpt I read; documented at `docs/admin-access.md:42-70`)**

- `listUsers()`, `listWorkspaces(options?)` — `api.ts:3836-3841`.
- `inspectWorkspace(workspaceId, reason, options?)` — `api.ts:3843-3865`; `inspectUser(...)` — `docs/admin-access.md:59-61`.
- `writeWorkspace(workspaceId, action, args, reason)`; actions `stopAgent` / `restartWorkspace` — `api.ts:2928-2946, 3942-3955`.
- `listAdminAudit()`, `getAdminAuditStats()` and settings setters — `docs/admin-access.md:51-70`.
- `AdminConfig` type and defaults — `packages/workshop-backend/src/storage-schema/admin-settings-storage.ts:22-230`.

**Sharing types (exact, reusable shapes)**

```ts
type CollaboratorRole = "build" | "use";                               // api.ts:10370
type CollaboratorGrant = "workspace" | {gadgetId: WorkpieceId, mode?: "view"}; // api.ts:10379
type CollaboratorAccess =
  | {role: "build"}
  | {role: "use", gadgetIds: WorkpieceId[], viewOnly?: WorkpieceId[]};   // api.ts:10388-10390
type PermissionEdge = {
  created: Date; role?: CollaboratorRole; gadgetId?: WorkpieceId; mode?: "view";
} & ({type:"user", sharer: string, note?: string}
   | {type:"shareKey", keyId: string});                                  // api.ts:10410-10442
type CollaboratorInfo = {profile: AiChatAuthorInfo; addedBy: PermissionEdge[]; access: CollaboratorAccess};
                                                                         // api.ts:10501-10508
```

### Storage: a note on names

The User DO collection holding workspace listings is called `gadgets` and its record type is `GadgetRecord` (`user-storage.ts:127-139, 294-296`), while the actual gadgets live in the Overseer's `gadgets` collection (`overseer-storage.ts:1778-1805`). These are legacy names from when a workspace had one gadget. Anyone adapting the model should **not** carry these names over.

Data is stored with `@gadgets/typed-storage` DO collections (primary keys + indexes; e.g. unique indexes `byBindingName`/`byUrlId` on gadgets, `byAlias` on share keys) (`overseer-storage.ts:1-14, 1786-1805, 2045-2058`); the user directory is the one SQLite-backed store (`user-directory.ts:116-139`).

---

## Management UI structure and notable copy

### Classic UI (`packages/workshop-frontend`), the production UI

- `/` — Home is "the 'new workspace' launcher": centered composer with hero **"What are we working on?"**, subcopy "Ask a question, create an output, or create an app that works with your tools and data." (`src/routes/index.tsx:49-52, 204-214`). No separate create form.
- `/workspaces` — full listing; header **"Workspaces"**, tagline **"Each workspace is an isolated environment with its own conversations, gatekeepers, and outputs."**, button **"Create workspace"** (routes to `/`) (`src/routes/workspaces.tsx:14-33`); list component `GadgetList` (`src/components/GadgetList.tsx`).
- Sidebar rail — Home, Workspaces, Favorites + a handful of Recent workspaces; `/workspaces` is the "see them all" destination (`src/routes/workspaces.tsx:6-9`; `src/components/AppShell/Sidebar.tsx:118-131, 197-205`). Command palette action "New workspace" and destination "Workspaces" (`src/components/AppShell/CommandPalette.tsx:227-249`).
- Workspace row/card — monogram, title, "Shared by {owner.name}", relative last-active, unread badge; **"Workspace actions"** menu: **Mark workspace read**, **Rename**, **Favorite/Unfavorite**, **Information**, **Invite to workspace** (hidden for `role === "use"`), notification mute submenu, Report feedback, then danger **Delete** (owned) or **Dismiss** (shared) (`GadgetList.tsx:131-142, 148-200`). Delete dialog: "Delete workspace"/"Remove workspace"; for shared: "Remove … from your list? You can still access it via its link."; owned: "Delete …? This cannot be undone." (`GadgetList.tsx:442-455`). Information modal shows Author, Total cost, Created, Last active (`GadgetList.tsx:458-501`).
- `/workspace/$id` — the workspace editor (`GadgetEditor`), address uses the workspace `urlId` once known; `?w=` selects a gadget (`src/routes/workspace.$id.tsx:1-52`). Sharing opens the `ShareModal` for the workspace (`GadgetList.tsx:503-514`).
- Share dialog (`src/ShareModal.tsx`) — people list (owner row "Created this workspace", role labels Owner / Member / Can edit; collaborators), **"Anyone with your link"** row with access dropdown ("Can join" for a workspace; "Can use"/"Can view" for a gadget; "Requires invite"), **Advanced** page for named links with **Name this link (optional)…**, **Revoke**; invite composer staged recipients, warnings and confirmation buttons **"Share view only"**, **"Share anyway"** / **"Invite anyway"**; "Share links are off" note when `ownerInvitesOnly`; snapshot card "Viewers can see a snapshot" (`ShareModal.tsx:1650-1740, 1742-1881, 1884-2000`).
- `/outputs` — "everything the user's workspaces have produced, in one place" (`src/routes/outputs.tsx:31-37`), with rename/delete/share-style actions (follows workspace roles) (`outputs.tsx:54-60`).
- `/blueprints` — **"Reusable starting points you've published or saved. Spin up a workspace from any of them."** (`src/routes/blueprints.tsx:14-29`). `/explore` — discover admin-featured blueprints (`src/routes/explore.tsx:5-12`; `docs/blueprints.md:166-170`). `/blueprint/$id` — Blueprint Landing Page (`docs/blueprints.md:261-278`), `/gadget/$id` — gadget link (`docs/sharing.md:36`).
- `/admin` — tabs General, Gatekeepers, Formats, Models, Access, Audit, Reports, Updates (`src/AdminPage.tsx:525-542`).

### Experimental UI (`packages/workshop-frontend-experimental`), the reduced-scope rework

- `/` — new chat pane; starts in `?workspace=` or in a new workspace made by the first message; shortcuts under the composer are starred workspaces and library outputs, plus frecency fill (`src/routes/_app/index.tsx:37-52, 146-295`).
- `/workspaces` — **Workspaces** list with search, grid/list toggle, order, tabs/filters, starred/unread, mark-all-read, more menu (new chat, rename, invite, mute, report feedback, remove); empty state: **"No workspaces yet"** — "A workspace keeps chats together with everything they make, for you and whoever you invite. Each chat you start makes one." with **"New workspace"** (`.../workspaces/WorkspacesPane.tsx:43-51, 68-69, 118-131, 232-301`).
- `/workspace/$workspaceId` — page with editable title, **Invite** button, tabs **Chats | Library | Agents | Automations | Members | Settings** (`.../workspaces/WorkspacePane.tsx:50-58, 230-234, 252-265`). A `role === "use"` viewer gets `SharedAppPane` instead of the workspace (`WorkspacePane.tsx:104-112`). Members tab renders the member list; Invite opens `ShareWorkspaceDialog` (`WorkspacePane.tsx:300-310, 338-347`; `.../workspaces/WorkspacesPane.tsx:290-299`). Settings tab (`WorkspaceOptionsTab`): "Mark all as read", "Report feedback", and either **Delete workspace** — "Its chats, everything made in it and anything set to run there are deleted for everyone it's shared with. This can't be undone." — or **Remove from my list** — "It stays as it is for everyone else, and you keep your access: open it again from its link and it's back in your list." (`WorkspaceOptionsTab.tsx:25-36, 57-80`).
- `/library` — **Library** with tabs **Apps / Outputs / Automations**, shared search, view toggle, filter/sort, and **New** menu: **App**, one per promoted format (e.g. Doc/Slides), **Automation**, and **From a blueprint…** (`.../library/LibraryView.tsx:103-109, 245-266`; `.../library/NewOutputMenu.tsx:17-43`; route `.../routes/_app/library.index.tsx:5-15, 41-45`). Within a workspace's Library tab the create menu is **"Make something"** (`.../workspaces/WorkspaceLibraryList.tsx:77-108`), which navigates to `/` with `?workspace=…&format=…` — i.e. creating an app is starting a chat with a format, not opening an app-creation form (`.../routes/_app/workspace.$workspaceId.index.tsx:71`).
- `/library/templates` — **Blueprints** store (route file named templates): search/tabs/shelves ("Recently added", per-kind shelves); promo **"Start from what your organization already uses"** — "Blueprints your team has made and shared, ready to set up in a workspace of your own."; empty state **"No blueprints yet"** — "Blueprints are gadgets shared to start from, by you or others in this deployment. Make one from a gadget of yours with Create blueprint, or upload one saved as a file." with **Upload blueprint** (`.../library/TemplateStoreView.tsx:154-229`; route `.../routes/_app/library.templates.index.tsx:5-28`). Template page: version, connections, screenshot, **"Use blueprint"**, owner actions edit/delete, admin "feature" (`.../library/TemplatePageView.tsx:80-245`).
- `/settings` — profile/usage/models/preferences/notifications plus admin-* parts (`.../settings/SettingsPane.tsx:80-94`); detail view routes for an item are `/library/$itemId`, settings `/app/$itemId/settings`, gadget `/gadget/$urlId` (`.../routes/_app/library.$itemId.tsx`, `.../routes/_app/app.$itemId_.settings.tsx`, `.../routes/_app/gadget.$urlId.tsx`).

**Copy conventions worth reusing:** creation is phrased as "each chat makes one" rather than a heavy "Create app" wizard; destructive copy distinguishes **delete for everyone** from **remove from my list**; sharing copy names who can do what and whether links are off; role labels are plain ("Owner", "Member", "Can edit", "Can use", "Can view"). No "workshop" appears in user-facing copy for an app or a list — "Workshop" appears only in product/help prose ("the Workshop") and internal names (`.../settings/NotificationSettings.tsx:16`, `.../library/CreateTemplate.tsx:43`).

---

## Reuse / adaptation assessment for our Agency / Users / Groups feature

Our design (`docs/USERS_AND_GROUPS.md`) has: platform Users; an Agency **group** with owner/admin/customer roles; memberships; email/SMS invitations with hashed expiring single-use tokens, target proof; later, resource grants to a group as a principal; a hosted account service (Worker + D1) separate from the desktop UI; "customers see only their own membership". Cloudflare OS has **no group entity**, so nothing here is a "group UI" to copy — what is transferable is the *resource access and listing architecture around* a single-owner resource. Mapping:

| Cloudflare OS concept | Closest in our design | Reuse verdict |
|---|---|---|
| User (profile id = username/email; per-user DO holds own state) | Platform User | **Adapt the separation**, not the storage: keep user-private state (memberships, own tokens, preferences) separate from group/resource state. |
| Workspace (owned container, `ownerId`) + Gadget (app in it) + Blueprint (template) | Group (Agency) vs shared **resources** (workspaces/apps/documents) | **Do not conflate.** An Agency group is not a Cloudflare-OS workspace: their workspace is a *shared editing container* whose members see the same chats/files/apps; our group is a *membership + sharing principal* whose customers keep their own AI OS. If we later add a shared space, model it as a resource with its own grants, separate from the group. |
| Gadget grant (`build` whole workspace, `use` named gadget live, `view` snapshot) | Resource grant roles `view` / `use` / `edit` | **Adapt roles conceptually**: `build` ≈ edit, `use` ≈ use (named resource), `view` ≈ view (read-only). Their grant is per-resource (workspace or one gadget); ours per-resource with principal = user or group. Their view snapshot is a server-side copy with accepted disclosure risk; do not assume our "view" can be implemented by copying data without deciding disclosure policy. |
| Permission edge `{type:"user"|"shareKey", sharer, role, gadgetId?, mode?}`; effective access = owner-rooted fixed point, recomputed per open | `grants(resourceId, principal(user|group), role)`; group grant evaluated against active memberships at check time | **Adapt the algorithm idea, simplify.** Their fixed point exists to support *re-sharing chains* (collaborator A invites C; removing A transitively revokes C). Our design says only owners/managers change access and customers cannot re-share, so a direct "grant or group membership → role" resolution is enough; keep "computed at request time, never copied to users" so removing a customer from the Agency removes access on the next check. A group grant is analogous to their **share link** principal ("supported only while its creator holds build") — carry the rule "a group grant confers only while the granting owner/admin/group remains valid" if we allow managers to grant. |
| Share link: 128-bit random key → HMAC-SHA-256 stored; one link = many keys (aliases); revoke all; copy mints new key; default link per sharer/target | Invitation token (hash-stored, expiring, single-use, bound to group+target+role); resend rotates token | **Adapt the crypto/token discipline**; do **not** copy semantics: their links are durable, multi-use, not target-bound, no expiry, and redemption grants immediately (and writes the edge before observer verification — a documented residual, `docs/sharing.md:97`; `sharing.ts:312-314`). Our invitations must stay single-use, expiring, target-bound, and accepted only after contact proof. Their "copy mints a new key; old keys remain" is a good model for resend rotation. Their raw-key-shown-once rule and "store only hash" should be mirrored. |
| Direct add by username/email, returns null if no account, no notification | Invite customer by email/phone before they have an account; pending invitation state | **Do not copy.** Their model assumes the invitee already has a platform account and out-of-band delivery; our design needs pending invitations, delivery/resend/revoke states and an accept page. Their `searchUsers()` directory (`api.ts:1106`; server impl `server.ts:189-193`; `user-directory.ts:91-113`) is a discovery aid, not an invitation system. |
| Preview removal: "who would lose access" + `keepUsers` re-rooting + restart sessions on narrowing | Removing a customer or revoking an invitation; possibly revoking a manager who granted resources | **Adapt the "affected set" preview** if group grants can affect other members (e.g., a customer invited by a manager whose access is later removed). **Skip `keepUsers`/live-session restart** for our first slice; it is complexity driven by re-sharing chains and long-lived workspace sessions. |
| `ownerInvitesOnly` (restricted observations disable links/non-owner adds) | Restricted resources / manager-only controls | **Adapt as a per-group policy switch** if needed (e.g., only owner may grant sensitive resources) — their demonstration that a policy flag must be enforced inside the single authorization computation, not in UI, is the reusable lesson (`docs/sharing.md:221-235`). |
| Per-user workspace listing + shared listing cached in User DO with owner profile; outputs index pushed by workspaces | `GET /me` with memberships; group roster visibility for owner/admin | **Adapt the list projection pattern lightly**: derive the user's list from authoritative records rather than storing copies, since D1 can query; do not copy the two-way User-DO mirror/listingRev machinery. Their directory's lazy backfill exists because DOs can't be enumerated (`user-directory.ts:91-101`) — irrelevant with D1. |
| Deployment admin allowlist, audit, reason/TTL inspection | Agency owner/admin roles + audit trail | **Adapt the audit concept** (who changed membership/invitation/role and why) at group scope; their deployment-wide admin/two-tier super-admin/grant inspection is heavier than we need. |
| Role-scoped capability objects (Overseer vs UseOverseerInterface, default-deny) | Server-side authorization on every group/resource call | **Adapt the principle** (capability/role-scoped API surface; customers must not even see roster routes), not the Cap'n Web stub mechanism. |
| "Start from what your organization already uses" blueprint store | Shared templates within an Agency (future) | The copy/pattern of a template gallery is reusable; note this is the only place "organization" appears and it is prose, not a modelled org (`TemplateStoreView.tsx:173-188`). |

**What is genuinely missing in Cloudflare OS that our design must add:** named groups as first-class principals; membership as the source of a grant's reach; group roles owner/admin/customer; invitations before an account exists (pending/expired/revoked, target proof); multiple group memberships per user; group-scoped roster visibility; ownership transfer; cross-device account service and sessions for the desktop; and the agent-tool path (`groups.list/members/invite`, `share.grant/list/revoke`) with server-side authority. Their code cannot be a template for these; only the patterns above.

**What should NOT be copied**

1. **Runtime/deployment stack:** Durable Objects per user/workspace, Dynamic Worker facets per gadget, Cap'n Web RPC and `RpcStub` capability plumbing, the git object store + blueprint release/merge graph, KV/R2/DO three-way blueprint replication, Flagship, the gatekeeper/observer verification subsystem, and the React/Kumo/Phosphor/TanStack UI kit. All of this exists to host millions of arbitrary AI-written apps inside Cloudflare's runtime; our Stage A is a Worker + D1 account service with a local desktop client.
2. **Sharing semantics:** re-sharing chains and transitive revocation with `keepUsers`; "anyone with the link" as the only non-user principal; immediate grant on link redemption; no expiry/target binding/single-use; no pending invitation; view-only snapshots that disclose stored data by policy.
3. **Admin model:** env-var deployment admins, content-inspection grants, super-admin approvals — heavier than the Agency owner/admin roles and the "server checks membership" rule in our design.
4. **Naming/structure:** "workshop" as anything other than the product name; the legacy `gadgets` collection that stores workspace listings; the "one workspace = one app" reading; the classic-vs-experimental two-frontend arrangement.

**Scale-mismatch notes:** their fixed-point access computation reads *all* collaborators for a workspace on each `open()`/`getGadget()`; fine for a workspace with a handful of humans, but it is not a directory-wide computation. Their user directory is one DO singleton that every search/admin listing hits; they bound query length and page text by hand (`user-directory.ts:7-13`). A D1-backed group model can index memberships/grants directly and does not need any of that. Conversely, their per-workspace isolation is excellent for security: a gadget cannot reach another workspace's storage except through explicit gatekeepers. Our local-first resources will need equivalent *logical* isolation between groups/customers — their architecture proves that isolation mostly comes from storage-per-resource plus capability checks, which is a design lesson, not code.

---

## Limitations, risks, open questions

**Limits of this research**

- Source-only, read-only, no runtime exercised. UI behavior described from components and tests' names/comments, not by running the app. I did not trace the exact gadget-deletion implementation, the `GadgetClient.createBlueprint` body, `initializeFromBlueprint`, or `admin-settings.ts` methods; those are marked where relevant.
- The experimental UI is under active rework and is not the production router UI (`AGENTS.md:36`); experimental copy may change.
- Line numbers are for `f348329`; the second copy at `23385a1` has the same package set but was not diffed line by line.
- License: Apache License 2.0 (`LICENSE:1-5`); the existing `docs/USERS_AND_GROUPS.md` already states no Cloudflare OS code was copied. Adapting ideas is fine; copying large code blocks would require license/attribution handling. **[NOT DETERMINED: whether a NOTICE file adds attribution terms — `LICENSE` is the only license file I checked.]**

**Risks if the owner's "workshops like apps" hypothesis is taken literally**

1. **Semantic mismatch.** If we build a "Workshop" entity as an app container, we will be modelling what they call a Workspace, and our "app" will be what they call a Gadget. Their model deliberately separates the two because one workspace hosts multiple apps, chats, automations, and connections (with separate ownership and permissions per level). Collapsing them would make future shared-group resources awkward.
2. **Group vs workspace mismatch.** Their sharing is *collaboration inside one shared container* (everyone with `build` edits the same gadgets/chats) or *use of a named gadget*. Our Agency shares a manager's resources with customers who keep their own AI OS. Do not implement groups as "shared workspaces" unless we accept that every customer then shares the same container and, with `build`, sees/edit each other's work; their `use` grants limit that per gadget but still expose the shared workspace's metadata (`docs/sharing.md:15-17, 28-34`).
3. **Invitation semantics gap.** Their only "invite" path needs an existing account and sends no notification; their link grants immediately and is reusable. If we copy the link flow for customer invites, we lose target proof, expiry, single-use, and pending state — all of which our design (and good security) requires.
4. **Authorization drift.** Their strongest lesson is that authorization is one function (`computeEffectiveAccess`) called at each open, with previews and enforcement using the same code (`docs/sharing.md:160-177, 183-188`; `sharing.ts:774-838`). Our server must have a single "effective role for (user, group, resource)" check used by every route and agent tool; the desktop must never be the decider (already in our doc).
5. **Membership removal latency.** Cloudflare OS handles revocation of live sessions by aborting the workspace DO and forcing clients to reconnect (`docs/sharing.md:239-243`). A local-first client with long-lived connections/caches must decide how removal cuts access: at minimum server-side denial on the next request (our doc says this); a local desktop that caches shared resources needs its own invalidation — this is an open design gap on our side, not solved by Cloudflare OS.
6. **Legacy naming trap.** "workspace listing" lives in `gadgets` and `GadgetRecord`; copying those names into a D1 schema would confuse workspace-level and app-level objects from day one (`user-storage.ts:127-139`).
7. **Over-importing complexity.** The share-link + permission-graph + observer-verification + keepUsers + restart stack is thousands of lines tuned for a specific threat model (gadgets reading data through a user's external accounts). Adopting more than the principles would delay Stage A and add bugs we cannot test at our scale.

**Open questions for the owner / lead (grounded in what Cloudflare OS does and does not do)**

1. Should an Agency group ever own a *shared container* (a workspace-like place where customers work together on the same resources), or is the Agency strictly a membership + sharing principal over resources each user/owner already owns? Cloudflare OS has the former model (workspace membership = build on all gadgets; per-gadget use grants) and no group; if we want the former, say so explicitly, because it changes isolation and visibility rules (their `use` collaborator sees workspace metadata and listed gadgets; `docs/sharing.md:15-17`).
2. Which grant roles do we need at first: `view` only, `view/use`, or `view/use/edit`? Their model has exactly two roles plus a snapshot mode; mapping our three to their two will be lossy if we copy their names/rules. Recommend our own names and server-side semantics, borrowing their "owner is implicit root / role-scoped capability" approach.
3. Can an Agency *admin* (not just owner) grant resources to the group? In Cloudflare OS, only the owner or a `build` collaborator can share, and a grant remains effective only while its sharer remains `build` (transitive rule; `docs/sharing.md:26, 124, 135-139`). If our admins can grant, we need the analogous rule for "what happens to those grants if the admin is removed".
4. Should removing a customer from a group show a preview of what they lose (resources granted via the group) before confirming? Cloudflare OS previews revocation of collaborators/share links and offers to keep dependents (`docs/sharing.md:183-192`); our design has no such preview yet. It is a candidate for Stage B+.
5. Do we want a group-scoped policy switch analogous to `ownerInvitesOnly` for sensitive resources (e.g., only the agency owner can grant a resource marked restricted)? Their single-chokepoint enforcement pattern is the reusable part (`docs/sharing.md:221-235`).
6. What is our visibility rule for a customer in a group? Our doc: customer sees only own membership + group name/role, not roster. Cloudflare OS's "use" collaborator can see other gadgets' presence and some metadata, and any workspace member can list collaborators (`listCollaborators()` "Available to owner and all collaborators", `api.ts:7359-7363`; `docs/sharing.md:15-17`). Ours is intentionally stricter; confirm.
7. Should the first shippable slice include any resource grants at all, or only Users/Groups/memberships/invitations (our doc puts grants in the next slice)? Cloudflare OS demonstrates that sharing is a large surface; our advantage is starting with the membership/invitation core and adding grants after the account service exists.
8. Naming: what do we call the "shared container" if one is ever built, so it neither collides with "Agency" nor borrows Cloudflare's "Workspace/Gadget/Workshop" terms? **[NOT DETERMINED — product decision.]**

---

## Evidence index (files read)

Paths relative to the `cloudflare/cloudflare-os` repository root at commit `f348329` (`https://github.com/cloudflare/cloudflare-os`), unless noted. "partial" = only the cited sections were read.

**Top-level docs**
- `README.md` — full.
- `AGENTS.md` — full (repo guidance; read-only).
- `LICENSE` — header (Apache 2.0).
- `docs/sharing.md` — full (lines 1-244; file continues past 244).
- `docs/blueprints.md` — lines 1-423 of 423+ (output capped at 423; read through §Merges are commits).
- `docs/admin-access.md` — lines 1-80 of 1767.
- `packages/workshop-backend/AGENTS.md` — full.
- `plans/context-collection-sharing.md` — lines 1-45 (plan only).
- `plans/gmail-group-sharing.md` — grep hits (design record, partial).

**Shared API (`packages/workshop-shared/src/`)**
- `api.ts` — targeted reads: 1015-1074, 1316-1462, 1494-1749, 2020-2040, 2360-2419, 2915-2984, 3836-3875, 3942-3959, 5600-5799, 5835-5974, 6380-6589, 7300-7529, 8018-8057, 9340-9469, 9840-10039, 10360-10509; grep maps for public interfaces/fields.
- `feature-flags.ts` — full.
- `package.json` — full.

**Backend (`packages/workshop-backend/src/`)**
- `server.ts` — 110-239, 360-469, 560-759, 980-1129; grep for DO ids/routing.
- `user.ts` — 270-329, 1450-1599, 1940-2129; grep for methods.
- `storage-schema/user-storage.ts` — full.
- `storage-schema/overseer-storage.ts` — 200-409, 1190-1319, 1500-1779, 1780-1879, 2040-2139.
- `storage-schema/admin-settings-storage.ts` — 1-200.
- `overseer.ts` — 1780-1859, 1975-2034, 15029-15288, 16495-16674, 18349-18396, 19179-19186; grep for owners/open/delete/blueprint.
- `sharing.ts` — 185-334, 768-857; grep for method index.
- `user-directory.ts` — 1-180.
- `auth/config.ts` — full.
- `feature-flags.ts` — full.
- `ui-variant.ts` — full.
- `workspace-listing.ts` — full.

**Classic frontend (`packages/workshop-frontend/src/`)**
- `routes/index.tsx` — full.
- `routes/workspaces.tsx` — full.
- `routes/workspace.$id.tsx` — full.
- `routes/outputs.tsx` — 1-60, 31-37 highlighted.
- `routes/blueprints.tsx` — full.
- `routes/explore.tsx` — full.
- `routes/admin.tsx` — full.
- `components/GadgetList.tsx` — 1-120, 120-279, 360-539; grep for rest.
- `ShareModal.tsx` — 1650-1909; grep for labels/headings.
- `AdminPage.tsx` — 524-545; grep for tabs.
- `components/AppShell/CommandPalette.tsx`, `components/AppShell/Sidebar.tsx` — grep hits.

**Experimental frontend (`packages/workshop-frontend-experimental/src/`)**
- `routes/_app/index.tsx` — full.
- `routes/_app/workspaces.tsx` — full.
- `routes/_app/workspace.$workspaceId.tsx` — full.
- `routes/_app/workspace.$workspaceId.index.tsx` — line 71 (grep).
- `routes/_app/library.index.tsx` — full.
- `routes/_app/library.templates.index.tsx` — full.
- `workspaces/WorkspacesPane.tsx` — 1-140, 232-301.
- `workspaces/WorkspacePane.tsx` — grep hits (tabs, Invite, SharedAppPane, ShareWorkspaceDialog).
- `workspaces/WorkspaceOptionsTab.tsx` — full.
- `workspaces/WorkspaceLibraryList.tsx` — grep hits ("Make something", NewOutputMenu).
- `library/LibraryView.tsx` — grep hits (tabs/search).
- `library/NewOutputMenu.tsx` — full.
- `library/UseTemplate.tsx` — 1-120.
- `library/TemplatePageView.tsx` — grep hits.
- `library/TemplateStoreView.tsx` — 150-229.
- `settings/SettingsPane.tsx` — 78-102.
- `docs/USERS_AND_GROUPS.md` (our working dir — read for alignment, not Cloudflare evidence).

**Other packages**
- `packages/workshop-evals/package.json` — full; `src/eval.ts` — 1-45; `vitest.eval.config.ts` — full.
- `packages/workshop-evals/evals/*.eval.ts` — file names only.
- `packages/ui/src/lists/nameGroups.ts` — 1-40 (list grouping, not access control).
- `packages/ui/src/sharing/` — file names only (`AccessMenu.tsx`, `MemberListItem.tsx`, `ShareNote.tsx`).

**Older revision**
- `cloudflare/cloudflare-os` at `23385a1` (`https://github.com/cloudflare/cloudflare-os`, 2026-12-15) — `git log -1`; package directory names (same five `workshop-*` packages); README grep for Workshop/workspace terms.
