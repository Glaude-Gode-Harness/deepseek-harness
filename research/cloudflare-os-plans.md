# Cloudflare OS `plans/` — discovery for Users, Groups & Agency, and for "workshops"

**Type:** Research note (read-only source investigation), for the lead and the owner's options plan.
**Date:** 2026-12-28.
**Scope:** the 36 markdown files in `plans/`, plus our `docs/USERS_AND_GROUPS.md`. I did not deep-dive any `packages/` implementation. Two Cloudflare OS docs files (`docs/sharing.md`, `docs/admin-access.md`) were read only for orientation and are marked **adjacent, not plans** wherever used; `docs/observers.md` is referenced only through the plans' citations.

**Sources and revisions (verified with `git log -1`):**
- Newer revision `cloudflare/cloudflare-os` at `https://github.com/cloudflare/cloudflare-os` — main `f348329` (2026-12-24; full hash `f348329877d85e98087aa80f5ff984f1d20b2b67`). All citations below are relative to this repo root (`plans/...`, `docs/...`) unless prefixed `[ours]`.
- Older revision of the same repository — `23385a1` (2026-12-15; full hash `23385a19a025e05826f20e38e958a1ccd71633bb`). It was **not** used for the findings; no line-by-line comparison was made.
- `[ours]` = `docs/USERS_AND_GROUPS.md` (this repository, repository-relative).
- Local checkout paths are not recorded (REP-016 sanitisation); revisions are identified by repository URL + commit.

**Marking:** **[inference]** = my implication for our project; **[unknown]** = the plans do not decide it.

---

## 1. Executive summary

The plans are design records at mixed maturity — landed design records, historical plans, branch notes, and implementation plans with "Settled while implementing" decisions — not a product spec. Status is stated per plan below.

**Which plans matter, and why**

1. **`plans/gmail-group-sharing.md`** is the only plan that makes **membership in an identity-provider group** an authorization source: direct Google Workspace/Cloud Identity group members (verified live with the observer's own token) may open a gadget that reads that group's mail from the owner's mailbox (`gmail-group-sharing.md:1-11, 41-53, 169-190`). Its transferable content is the invariant set: pin a stable provider ID, verify the member with their own credential, direct members only, fail closed, a stated revocation window, no copy/backfill. Its mail-reading mechanics are Cloudflare-specific.
2. **`plans/context-collection-sharing.md`** is the most complete reusable **access model**: one authoritative server-side ACL, roles viewer/editor/owner with a permission matrix, ownership invariants, authorization separate from discovery, live revocation despite stale indexes/sessions, server-verified identity through a user picker, derived-credential revocation, and explicit acceptance criteria (`context-collection-sharing.md:3-71, 81-84, 134-165, 225-242, 306-349`).
3. **`plans/restricted-data-sharing.md`** records the **admission and security invariant** work: per-collaborator checks at every open, role-scoped coverage that is a liveness tradeoff not a security guarantee, fail-closed behavior, and an explicit accepted-risk ledger — now marked a **historical plan** (`restricted-data-sharing.md:3-22, 29-72, 216-273`). It also shows two patterns we should **not** copy: one-step share-key redemption that creates access before verification, and minutes-long lazy revocation.
4. **`plans/workshop-app-port.md`** is the status ledger of the Workshop port. It is the best single list of what is **done vs cut vs still missing** in sharing/access user experience: roster visibility only for owner/builders (`:55`), share-link redemption result without opening a session (`:75`), revocation keeping people whose access narrows (`:77`), access-confirmation error codes (`:81`), default share link (`:86`), `authMode` (`:87`), and the "Cut or left for later — Sharing and access" table (`:127-134`).
5. **`plans/gadget-approvals.md`** defines approval UX and exposes the **use-only blind spot**: someone who can only use a gadget gets an empty action log and is not told what their use is waiting on (`:10-24, 60-69`); in a restricted workspace "Always allow" is withheld and details open by default (`:33-36`); asks must be visible where the gadget is (`:26-58`).
6. **`plans/agents.md`** is the design record for **agents as first-class managed entities** with their own page, runs, and "Needs you" state (`:6-12, 35-57, 78-90`). Relevant if "workshops" include agents the owner manages.
7. **`plans/skill-collections.md`** records whole-collection (not per-skill) sharing, roles, the share dialog, Leave semantics except for the last owner (`:18-38, 59-87`), and — directly relevant to our named-group delta — that "share with this workspace's members" by calling the share API once per member **"wouldn't follow membership changes"** (`:112-115`).
8. **`plans/decision-models.md`** is not about users or groups. It matters as a **pattern**: catalog kind as a property, server re-check of an admin switch on every call so a disabled capability's existing bindings stop working (`:62-65, 169-179`), explicit not-in-scope, rollout and compatibility sections (`:352-362, 470-478`). Useful exemplar for admin controls and for converting a plan into instructions.

**Supporting (cited in detail below):** `forking-reality.md` (approval modes; restricted data forbids Auto; use-collaborator actions held for review), `multi-gadget.md` (workspace contains workpieces/gadgets/gatekeepers; sharing stays workspace-level in v1), `gatekeeper-uis.md` (approval is the user's authority, not a capability a session holds), `kernel-observer-tracking.md` (kernel decides who is checked and when; the connection decides access), `git-blueprints.md` (role-scoped visibility of an upstream blueprint id), `microsoft-calendar.md` / `microsoft-365-gatekeeper.md` (provider ACLs, immutable identity IDs, admin consent).

**The central finding for our design:** **no plan proposes a stored named group as a share principal.** Groups in Cloudflare OS appear only as (a) an identity-provider group checked live for observer admission (`gmail-group-sharing.md:169-190`), (b) an ACL entry the provider often cannot expand (`microsoft-calendar.md:152-163`), and (c) a display icon / list grouping in the UI, which our own reference section already records as not access-control groups (`[ours] docs/USERS_AND_GROUPS.md:21-27`). Cloudflare OS's built-in sharing is per-user and per-link (`[ours] docs/USERS_AND_GROUPS.md:24-25`). **Agency-as-membership-container *and* share principal is our addition**, so the plans give us invariants, edge cases and acceptance criteria to adopt — not a group design to copy.

**What the plans do not settle:** no plan defines invitations by email/SMS, an Agency/org tenant, or cross-device account sign-in for our product. Those remain our open decisions (`[ours] docs/USERS_AND_GROUPS.md:196-205`).

---

## 2. Relevant plans

### 2.1 `plans/gmail-group-sharing.md` — identity-provider group membership as authorization

**Status/intent.** Design record for the Google Group resource in `gatekeeper-google` (built behavior described; "a first version was dropped" statements). Why it is safe to show a group's members mail read from the owner's mailbox: collaborators who are **direct members of that group** can open a gadget that uses it; nobody else can (`:1-11`). Everything lives in the gatekeeper; `workshop-backend` and `workshop-shared` did not change (`:9-11`).

**Behavior and decisions**
- **Live read, no copy/backfill/ingestion.** A member's read runs a Gmail query on the owner's mailbox; every message is checked by the admission rule before anything is returned (`:15-18`).
- **One chokepoint; re-check every call.** Every read naming a message/thread/attachment re-fetches headers/labels and passes `admitted()`/`admits()`; capability handed out earlier is re-checked on every call, attachment before each byte fetch (`:19-23`).
- **Outside mail default-deny, opt-in widening.** Mail that merely names the group from outside its domain is hidden unless the conversation already holds a group-delivered/owner/colleague message; an explicit `?senders=anyone` binding admits it (`:24-38`).
- **View only.** The group binding has no action methods and `applyAction` refuses every action (`:39-40`).
- **Workspace/Cloud Identity groups only**, not consumer `@googlegroups.com` (`:41-43`).
- **Membership is checked with the observer's own token**, as every B binding checks access: verifier reads the observer's address from userinfo (`email`, `email_verified`) and looks it up among direct members with that same token (`groups/<id>/memberships:lookup`). The observer asserts nothing; the owner's token only resolves and pins the group (`:44-47`). A first version asked the owner's token about the observer's address and was dropped because every member would then have been granted Gmail read-write to open a team gadget (`:48-51`).
- **Fail closed.** Any error in identity, group lookup or membership denies the open (`:52-53`; see also `restricted-data-sharing.md:71-72`).
- **Own resource type and one scope**: `cloud-identity.groups.readonly` only, so an admin can switch it off alone (`:54-57`).
- **Any current direct member sees everything the binding reads**, including mail from before they joined. A join-date rule was tried and dropped because a workspace may keep what it was shown, which froze team gadgets to their first day's membership; Google's history setting is admin-only (`:58-65`).
- **Stable provider identity.** The group's Cloud Identity name (`groups/<id>`) is resolved on first use and persisted in the facet, so a recreated group at the same address is not silently trusted; a mismatch refuses reads until the owner reconnects. A session re-asks at most every five seconds and before each cursor page, stopping if the group no longer answers at the opened addresses. Aliases are refused in the dialog (a binding is pinned and matched by the main address); a rename between dialog check and first read is pinned to whatever answered; once deleted, hook screening stops and queued deliveries end; a new binding to a recreated group shows nothing before its `createTime` (`:67-78`).

**Admission rule (mail-specific, skip for us).** `groupStanding()` gives `own` / `reply` / `none`; drafts/spam/trash/pre-creation are `none`; only topmost Gmail-prepended headers are trusted; adversarial tests for each rule are listed (`:80-133`).

**Reads (privacy mechanics).** Search uses only content operators; `label:`, `is:`, `in:`, `category:`, `deliveredto:`, `bcc:` are refused because they test the owner's own state; no thread snippets/counts/history id pass through; an ID the agent supplies gets one indistinguishable answer; reads bounded per call; `containsRestrictedData` deliberately not set because it would suspend auto-approval for the whole workspace for good (`:135-167`).

**Observers.**
- Every read, hooks included, reports one subresource `gmail/group/<groupId>`; `verifyObserverAccess(observers, subresources)` refuses any non-group ID, asks each observer's `UserAccount.checkSubresourceAccess`, which uses the observer's token and requires `email_verified`, then looks the address up among the group's direct members with that token so a reconnect cannot make one account answer for another (`:169-185`).
- A member is allowed; a non-member (404) or an account the group won't show members to (403) is not; a missing scope throws naming the grant; any other failure fails the whole check; refusals don't name group or observer (`:179-185`).
- Reuses an allowed answer **up to 15 minutes**, a denial up to 15 seconds (`:186-187`).
- **Direct memberships only**; nested group members are refused (`:189-190`). `addObserver` is a no-op for group bindings; whole-mailbox/label/search bindings still refuse every observer (`:192-193`).

**Known risks and facts (the most useful part for us).**
- Mail addressed to the group that the group never delivered can still reach members through the owner's mailbox when a colleague sent it or it enters an existing conversation; the group's posting rules don't bind those. Agent caution about untrusted mail applies (`:197-204`).
- Untrusted mail reaches an agent that can act — prompt injection; the workspace keeps web fetch and auto-approval rules (`:215-218`).
- Nested groups are not followed (`:219-220`); newer members read older mail (`:221-225`); the rest of the workspace can leak data via gadget state, so team gadgets should carry no personal bindings (`:229-231`).
- Hooks: group hooks are registered `screened`; otherwise every message the owner receives would wake the workspace and reveal counts; cache is at most one read stale (`:233-254`).
- Checked against a real Workspace org: a member **removed from the group kept an already-open workspace, new group mail included, until they reopened it**; an owner who leaves the group keeps sharing copies they already have because membership is checked for the opener, not the owner (`:256-273`). Still to check: nested external member removal, Reply-To behavior, Message-ID threading, List-ID behavior, `createTime` availability (`:275-287`).

**Phases / open questions.** No rollout phases; a design record. Open items are the "Still to check" list (`:275-287`).

**Bearing on us.**
- Convert: stable-ID pinning and ID-vs-address checks (`:67-78`), verify the member with the member's own credential (`:44-47`), direct members only (`:189-190`), fail closed (`:52-53`), explicit revocation window (`:186-187, :271-273`), each read reports what it depended on (`:169-190`).
- Do not convert: reading mail, header admission rule, Google API names/scopes, resource-type/observer kit, 15-minute cache for an authority **we** own in D1, and the "team gadgets carry no personal bindings" workaround (our answer should be a policy/invariant, not a hope).

### 2.2 `plans/context-collection-sharing.md` — authoritative collection ACL, roles, ownership invariants

**Status/intent.** "This document is a plan, not an implementation" (`:5-7`), written for the PR #744 branch; final decisions were "Settled while implementing; revisit if product direction differs" (`:338-340`). Sharing applies to an **entire private collection**: all documents, files, skills inherit its access; **no per-file or per-skill grants** (`:9-10`). Deployment-public (admin-managed) collections are not sharable (`:12`).

**Access model (`:14-71`)**
- **Keep authorization separate from discovery.** A shared-list entry makes a collection discoverable; it must not itself grant access (`:16-17`).
- Authoritative access stored in the collection DO: grants keyed by Context account with role `viewer` / `editor` / `owner`, plus an independent `everyoneCanView` flag (`:19-23`).
- **Ownership is a grant role**; owners can delegate it and a collection can have several. The old single `ownerAccountId` becomes the first `owner` grant and afterwards only names the creator (conferring nothing) (`:24-27`).
- Permission matrix (`:29-37`): viewers read all; editors edit content, configure git mirroring, share as viewer/editor and change/remove viewers/editors, toggle everyone-viewable; only owners grant `owner`, demote/remove owners, delete the collection.
- **Ownership invariants (`:42-49`)**: owners are peers (any owner can demote/remove any other); no management operation may leave a collection without an owner; the last owner cannot demote/remove themselves and transfers ownership by granting `owner` first; a single user-selection ticket naming several accounts must be rejected as a batch if it would demote every owner; editors cannot change any owner's grant.
- **Account deletion / offboarding (`:51-67`)**: disconnecting an account removes its grant from every collection (owned and shared). If another owner remains, nothing else changes. If no grant remains, delete the collection (including its repo) even if everyone-viewable is on. If no owner remains but other grants do, keep them, record "no active owner", show it in the Share dialog and labels; grantees keep roles, editors still cannot delete or grant ownership; removing the last grant deletes the collection; a disconnected account cannot reclaim anything (new random account ID). `revoke()` marks the account disconnected and reads its index in the same step so a racing share is in the index or refused, then wipes the library (`:69-71`).

**Authorization seams (`:73-84`).** Replace duplicated owner/public checks with **one authoritative collection access policy** used by management reads, mutations, agent reads, catalogs and observer verification. **Enforce role checks server-side; hidden UI controls are not authorization** (`:81-84`).

**Individual sharing (`:86-117`).**
- Share dialog: role selection (viewer/editor, plus owner when actor is an owner), trusted host user picker, existing recipients/role changes/removal, independent everyone-viewable toggle (`:88-95`).
- Delivery flow with the **host user picker**: capture selected role per invocation; each selected person delivered immediately; backend verifies the actor's authority for the requested role **before** redeeming the ticket; recipient identity resolved through the verifier returned by redemption — **browser-supplied names or account IDs must not establish identity** (`:104-109`); two idempotent writes (recipient index entry, then grant); resolve only after both are acknowledged (`:110-112`); cancelling the picker cannot undo delivered shares (`:117`).
- Edge cases (`:119-132`): zero eligible accounts → actionable error; multiple accounts for one person → share with all; same vendor does not imply same sharing domain → reject incompatible; single-use tickets and non-transactional writes are safe because every read checks grants live; display-name snapshots are presentation only.

**Discovery and live authorization (`:134-165`).**
- Shared index stores **collection IDs only**; metadata read live from the collection; owned index keeps only collections the account created; role shown comes from the live role, not the index (`:136-143`).
- Filter revoked/deleted before exposing metadata; dedupe by ID; **keep list membership distinct from ownership, role and everyone-viewability** (`:147-150`).
- Direct sharing updates the recipient library synchronously; open UIs pick it up on next load/refresh (`:152-154`).
- **`LibraryReadSession` checks private membership live on every call**; existing sessions honor revocation and see new shares; whole-library listing/search does an extra access-check per indexed collection; **do not replace these checks with a membership cache** — collection data calls do not independently authorize the account (`:156-165`). A failed check never authorizes access; scoped reads check live membership before public discovery (`:162-165`).
- Drop collection-title uniqueness (title is not identity; ID is) (`:167-177`).

**Everyone-viewable (`:179-192`).** Exists so sharing a workspace that read a collection is not blocked. Read permission only: do not enumerate it into any account's library/index or public registry; never grants editor; "everyone" = every account in the collection's sharing domain; disabling removes read only if no ownership/explicit grant remains; an explicit grant must survive flag changes, and removing an explicit grant must not erase another valid access path (`:181-192`).

**Observer verification (`:194-223`).** Every read reports the collection IDs it revealed as `subresources`; the Workshop checks each observer against them. Oracle accepts ownership, explicit viewer/editor grants, everyone-viewable, deployment-public; **side-effect free**; same authoritative policy as management and agent reads; **a stale shared-list reference must not satisfy verification; revocation must affect subsequent checks even when a session/discovery entry already exists**; denial does not name the collection (`:194-215`).

**Derived credentials and ordering (`:225-270`).**
- Grant editors the existing git-management operations; keep viewers out (`:231-232`).
- Existing git tokens permit direct writes independently of the UI and last up to a year. **Track the issuing account; when an account is demoted to viewer or loses its grant, revoke every token it minted**, so revocation does not merely hide token controls. Legacy tokens with no recorded issuer are treated as the creator's; on first loss of write access, record issuers durably and mark the sweep complete before revoking (`:234-242`).
- The collection runs grant changes, token minting and deletion one at a time; a share indexes the collection in every library first, then writes all grants together; cleanup alarms are persisted before external calls; failed revocation backs off and is reported to whoever removed/demoted the issuer; deletion re-checks the actor's permission inside the queue and denies access immediately, including open sessions (`:244-270`).

**UI (`:272-290`).** Feature-owned Share dialog; role-sensitive controls; labels show owned/shared membership, effective role and everyone-viewability separately; **no file or skill sharing controls** (`:274-290`).

**Phases (`:292-304`)** (one PR): 1) roles/grant/access types, authoritative ACL storage + shared index with safe defaults; 2) ticket redemption, verifier account-ID method, immediate durable delivery, role changes/removal, partial-failure semantics; 3) observer verification, live authorization, remove title uniqueness; 4) Share dialog, role-sensitive controls, collection opening, shared-list presentation, git surfaces; 5) credential-lifetime behavior, docs, end-to-end verification.

**Acceptance and verification (`:306-336`).** A concrete test list: viewers read but cannot mutate/reshare/manage git; editors edit/reshare/manage mirroring but cannot grant owner, change an owner's grant or delete; owners grant/demote/remove and delete; last owner cannot leave; existing collections load with creator as sole owner; no per-file/per-skill grants; direct sharing updates discovery before reporting success; receiver captures selected role and propagates backend errors; everyone-viewable adds to no one's library; explicit grants and flag changes stay independent; revocation works despite stale indexes and existing sessions; deleted collections reveal no metadata; cross-domain/missing/multiple accounts/expired tickets/partial writes fail safely; same-title collections coexist; disconnect/ownerless cases; mirror-token revocation; existing owned and public collections behave as before. Use authorization/persistence tests, app permission suites, and real browser smoke — **do not treat mocked forwarding tests alone as proof of delivery** (`:333-336`).

**Open questions.** None listed as open; decisions were settled while implementing (`:338-349`).

**Bearing on us.** Direct template for Sections "Security invariants" and "Acceptance" of an Agency instruction doc. Adapt: roles (viewer/editor/owner → our owner/admin/customer), who owns a group (single vs several), offboarding policy, group as principal. Do not copy DO storage, Artifacts/git mirroring, host user picker or title-handling mechanics.

### 2.3 `plans/restricted-data-sharing.md` — admission invariants, fail-closed, accepted risks

**Status/intent.** Explicitly a **historical plan** recording the original restricted-data-sharing rollout, not current behavior (`:3-6`). Goal: replace an all-or-nothing sharing lockdown with a per-collaborator check — a workspace that read restricted data stays shareable, and each collaborator is admitted only while verified as an observer of the gatekeeper that produced the data (`:8-14`). Known security limitation stated up front: coverage is scoped by collaborator role; a `use` collaborator is verified only against gatekeepers in their scope, and the workspace agent can still read an unbound gatekeeper through a chat binding, persist restricted data into gadget storage/UI state, and expose it to an unverified `use` collaborator; accepted for that implementation with future remedies (`:15-22`).

**Locked decisions (`:29-72`)**
- The flag names a fact about the data; policy does not belong in the name; durable storage key keeps its old name to avoid silently clearing the flag (`:31-43`).
- **Admission is per-collaborator, checked continuously** — at every `open()`, not at grant time, so revocation of underlying resource access is caught promptly; anything widening the required checks restarts live sessions (`:44-48`).
- Coverage is held to each collaborator's role scope — **a liveness tradeoff, not a security guarantee** (`:49-53`).
- **Share-key redemption stays one-step**: redeeming a key writes a real edge immediately; the redeeming open then verifies the recipient. Two accepted consequences: an unverified redeemer and a refused recipient both persist in `listCollaborators` until removed; two-phase redemption is the planned fix (`:54-59`).
- **One authorization gate for every non-owner entry point** (`open()` and `receiveExternalMessage()`), with role denial before verification (`:60-63, 111-120`).
- Removing the producing connection drops its observer check while the restricted-data flag stays set; any build member may delete a connection, behind a confirmation warning that recipients will no longer be verified against it and which chats are deleted (`:64-70`).
- **Fail closed everywhere**: provider outage or expired credential is treated exactly like refusal (`:71-72`).

**Design details worth knowing (`:91-149`).** Scope-widening restarts only when a collaborator session of the widened role is live; the share-key redemption writes first; the unified gate denies below the required role before verification; failed live checks do not scrub stored account choices; the frontend strips the `#share=` fragment and sends it once — client-side share-key retention was built and dropped to avoid reopening replay-after-removal paths (`:138-149`).

**Known limitations (`:216-233`).** Unverified redeemer persists; refused recipient persists; a failed re-verification denies only the open being attempted, so sessions already held keep access until next open (lazy revocation); revocations and role changes take effect within seconds and read-side races in that window are accepted by design.

**Accepted tradeoffs (`:244-273`).** Formerly-bound producers can leave a residual; **never-bound producers are a known security risk** — the agent can read restricted data and persist it into gadget state readable by a collaborator who never passed the producer's check; the required fix is workspace-wide observer verification or enforceable provenance; `calculate()`-style aggregates are out of scope (it governs who may see, not what an aggregate discloses); verification is interactive-only.

**Phases.** One PR split into reviewable commits (`:24-27`); commit sequence at `:151-182`.

**Bearing on us.**
- Adopt: admission re-checked at every access (`:44-48`), one gate for every non-owner entry point with role denial before verification (`:60-63, 111-120`), fail closed (`:71-72`), explicit accepted-risk ledger (`:216-273`), the warning that revoking a producing connection drops verification (`:64-70`).
- **Reject for invitations:** one-step redemption creating a real grant before verification (`:54-59, 100-109, 224-229`). Our design requires contact proof before membership is added (`[ours] docs/USERS_AND_GROUPS.md:57-58`); do not import their accepted residual.
- **Do not claim** that group membership guarantees no restricted-data disclosure through agent-mediated state: their own limitation (`:15-22, 256-268`) is our caution for "share with the Agency group": preflight must say what the resource contains/exposes.

### 2.4 `plans/workshop-app-port.md` — the Workshop port status ledger (what is decided vs missing)

**Status/intent.** Port of the prototype onto `workshop-app-scaffold`; a branch working record. It lists which kernel touches were done, then two lists — what the browser papers over (`:41-95`) and what was cut or left for later (`:106-149`).

**What is ported (`:28-35`).** Connection requests/creations, keeping changes, slash commands, inline views and file previews, **sharing a workspace or gadget and confirming access**, gadget settings/View code, templates, automations (switch on/off only), agents and runs, what waits on the user, unread/notifications, ⌘K search, Library Recent, and gatekeepers' management apps. Skills and collections moved into the Context Library's own app (`:34-35`).

**Sharing/access-relevant rows in "Papered over in the frontend" (`:41-87`)**
- Row 5 (`:55`): the Workspaces page no longer asks each workspace for members; `WorkspaceSummary.collaborators` (first ten) and `collaboratorCount` are pushed to **the owner and builders alone**. Names kept current would need a profile lookup by id scoped to co-members.
- Row 6 (`:56`): workspace list subscription from the User DO; owner renames mirrored to collaborators best-effort, corrected on next open.
- Row 23 (`:75`): share-link redemption now returns `unknown` / `revoked` / `granted` / `alreadyHadAccess` and opens no session; the first two and missing workspace reveal nothing.
- Row 26 (`:77`): revoking a link with "everyone" keeps everyone whose access narrows; the affected set is computed in the revocation's own synchronous step.
- Row 30 (`:81`): `ACCESS_CONFIRMATION_ERROR_CODES` (cancelled, not asked, disconnected), keyed by workspace.
- Row 35 (`:86`): default share link; key minted when Copy is chosen.
- Row 36 (`:87`): `ServerConfig.authMode` is `"cfAccess"` or `"token"`.

**"Cut or left for later — Sharing and access" (`:127-134`)** — a ready backlog of questions for any sharing UI:
- Sharing **view only, with a snapshot** of what people see: not on this branch; would need main's view grants and snapshot preview (`:128`).
- Moving someone from member to only using a gadget, short of removal: no call narrows access (`:129`).
- Someone who only uses a workspace seeing **who else has access**, or what their use waits on: `listCollaborators()` refuses them; use sessions get an empty action log (`:130`).
- Access confirmation **naming who shared it** and asking them for access: callback names no sharer; no request-access call (`:131`).
- Links other people made / extra links and notes: port shows only the user's own default link (`:132`).
- "Always allow" for one gadget rather than the whole workspace: rules are per gatekeeper (`:133`).
- **Skills shared with a workspace**: the Context Library shares with accounts and everyone, **not with workspaces**; would need a workspace grant checked when skills are found/used/observed and the workspace vouched for by the Workshop, not the browser (`:134`).

**Phases/open questions.** No phases; a status ledger. The cut table is the open backlog.

**Bearing on us.** Confirms the absence of a group principal and that the roster is already hidden from use-only viewers (`:55, :130`). The gaps map onto features our design must decide: customer visibility of own pending work (`:130`), request-access/sharer identity (`:131`), view-only sharing and snapshot disclosure (`:128`), per-resource rather than workspace-wide allow rules (`:133`), and org/workspace-scoped grants that follow membership changes (`:134`).

### 2.5 `plans/gadget-approvals.md` — where approvals live, and who is not told

**Status/intent.** Design/plan ("A gadget's asks, where the gadget is"). Problem: a gadget used outside a chat asks before changing anything outside its workspace; nothing showed the ask, so the gadget seemed broken (`:3-8`).

**What the backend does/doesn't do (`:10-24`).** An ask outside any chat has no `chatId`; `ActionLogEntry` names the gatekeeper, resource and chat but not the gadget or the person whose use raised it (it can only be inferred through bindings); **someone who can only use a gadget (`role === 'use'`) gets an empty action log and can't decide anything** — their use's asks wait for workspace members and they are not told; auto-approval is per gatekeeper for the whole workspace and stops applying once the workspace holds restricted data; actions a rule allows are pending for a moment; no notifications or waiting counts on `OutputSummary`.

**Design (`:26-58`).**
- A dock over the gadget's foot that appears once something is asked, covering beside-chat, gadget page and full screen; grouped by kind and resource; actions Don't allow / Only this time / Always allow; a kind the gatekeeper won't auto-approve gets only Allow and says "asks every time"; details opens each request in full; **in a restricted workspace Always allow is withheld and a note says why, details open by default** (`:28-36`).
- Which asks are the gadget's: pending and either from one of its agents or through one of its targets with no chat; beside a visible chat those are left to the chat feed; on phone/page the dock shows them too (`:38-41`).
- Live with a hold (new arrivals held 1s so auto-allowed ones don't flash), reopen on loss with backoff, approvals oldest first, denials newest first (`:43-47`).
- Always allow with 8-second Undo and a notice stating its meaning ("Append ... won't be asked about again in this workspace") (`:49-51`).
- While elsewhere: count per gadget, live for open gadgets, others found by sweeping the workspaces you **build in** (not those you only use), total shown on the sidebar's Library row and per row/card (`:53-58`).

**Gaps (`:60-69`).** Who raised an ask isn't known; use-only people are told nothing and the owner only via counts; two gadgets on the same resource both show a chat-less ask; the sweep wakes workspaces; a chat-less ask through an unbound gatekeeper shows nowhere; Always allow covers the whole workspace's use of the resource, not just this gadget.

**Kernel changes proposed (`:71-77`).** `gadgetId` + initiator on `ActionLogEntry`; waiting count or cross-workspace subscription; **a read-only view of their own pending asks for use-only sessions**; notifications; per-gadget auto-approval rules.

**Bearing on us.** For Agency customers ("use" equivalents): decide whether they can see **their own** pending requests (Cloudflare explicitly lists this as a gap and proposed change). For sensitive/agency-restricted data, withhold "Always allow" and show details by default. Approvals must be visible where the action is initiated, and attribution ("who asked") is a backend field, not a guess.

### 2.6 `plans/agents.md` — agents as managed entities with runs and "Needs you"

**Status/intent.** Design record for how the reworked Workshop shows backend "agent spawners"; branch `pjones/workshop-app-port`; no kernel changes (`:1-4`). Agents are things a gadget starts, each run in its own chat; runs cluttered the chat list and the one thing a person needs (a run waiting for approval/connection or one that failed) was buried; UI said "agent spawner" (`:6-12`).

**Backend offers/gaps (`:14-33`).** An agent is a gatekeeper workpiece but nothing lists agents (`subscribeToWorkpieces` delivers gadgets/worktrees only); a gadget's bindings name it; `getCreationSpec()` says `type: 'agentSpawner'` with display/model names; nothing says what it is for. A run is a chat with `spawnerId`/`spawnerName`; state fields: `activeAgent`, `awaitingDecision`, `proposedChangeWorkpieces`; actions not stopping the run wait in the action log naming `chatId`; nothing says a run failed (last message error, `stopped` = user stop); when an agent runs is its gadget's hooks; rename/remove exist, pause and model change do not.

**Design (`:35-57`).**
- **An agent is a thing with a page; its runs are under it.** Workspace gets an Agents tab beside Chats, Library, Automations and Members; chats leaves runs out; `/workspace/<id>/agent/<key>` shows robot + name, the gadget that starts it, model (or none, runs wait for a person), when it runs, count/recency, and runs by time with state (Running, Waiting on you, Failed, Changes to keep, Done); breadcrumb workspace → agent → run (`:37-45`).
- **What needs a person is said where they already are**: banner over workspace tabs, counted Agents tab starting with "Needs you", row-level state with colored dot, sidebar indicator; a failed run counts only while it is the agent's latest (`:47-54`).
- **Words**: "Agent" everywhere; "run" for one of its conversations; "Set up an agent" instead of "Connect Agent spawner" (`:56-57`).
- Why its own tab, not Automations: automations are triggers on a gadget; an agent is a worker a gadget calls and may exist without any trigger (`:59-66`).
- Read model and gaps (`:68-90`): per-workspace waiting counts, `ActionLogEntry.chatId` on every spawned action, `lastTurnFailed` on chat metadata, `Overseer.listAgentSpawners()`, description on `AgentSpawnerConfig`, which hook/caller starts a run, pause/resume + model setter, approvals answered in the run (lifting them to the agent page is a follow-up).

**Bearing on us.** If the owner wants "managing workshops like apps" and agents inside them, this is the clean model: **container → agents → runs**, with needs-you state and names that match what a person understands. The "Gaps" table is a requirements checklist for a management surface (attribution, waiting counts, failure state, description, pause/model). Team/DOM specifics are not transferable.

### 2.7 `plans/skill-collections.md` — whole-collection sharing, roles, and why membership-keyed grants matter

**Status/intent.** Design record; since then the design moved out of workshop-app into Context Library's own app (`:1-6`). Main's Workshop has no skills UI of its own (`:18-22`).

**What main has (`:18-38`).**
- Collections tree; each collection labelled Private, Shared, Shared with you (with role), or Organization. Create (title/description/icon/web-or-git source), edit, delete (owners/admins), leave (people it was shared with); skills can be added/moved only within one collection; **sharing is whole-collection** through the Workshop user picker; each person gets viewer/editor/owner; one "Anyone in organization can view" switch; roles changed, people removed; owners leave from the share dialog; admins manage public collections; collections can hold ordinary documents too (`:24-34`).
- **Nothing is enabled per workspace or chat.** Every collection in a user's library is ambient to all of that user's agents. The only workspace link is `everyoneCanView`, which exists so sharing a workspace that read a collection doesn't get blocked (`:36-38`).

**Proposal (`:59-87`).** Keep a flat list with tags; make the collection a page; collection Share dialog as the workspace share dialog's twin — roles Can use / Can edit / Owner for owners, invite field with user search, row per person with role menu and Remove access, **Leave collection on your own row except for the last owner**, and "Everyone at <site>" as one more row (`everyoneCanView`) (`:59-87`).

**Built (`:89-96`).** Four screens with no kernel changes; `SkillStore` gained collections/sharing operations; **sharing goes through `createGatekeeperUserSelection('context', userId)` then `shareContextCollection`, so the browser never names an account** (`:91-96`).

**Gaps / kernel or gatekeeper changes (`:98-120`).**
- **"Workspace skills"**: the Context Library shares with accounts, not workspaces. This would need **a grant keyed by workspace** (gatekeeper-context plus Workshop support to resolve a workspace's members), or a Workshop-side "share with this workspace's members" that calls `shareContextCollection` once per member — **which wouldn't follow membership changes** (`:112-115`).
- Atomic move between collections; auto-use per skill; display names for members added before sharing existed ("You" / "Someone") (`:116-120`).

**Bearing on us.** This is the clearest plan-level endorsement of our group-keyed grant: **a grant keyed by a principal (workspace/group) checked live, not a per-member fan-out**. Also supports whole-container sharing (collection-level access, no per-file grants) and Leave-except-last-owner.

### 2.8 `plans/decision-models.md` — not access; a pattern for admin-controlled capability and a model for instruction conversion

**Status/intent.** Implementation plan for a second AI model binding (`DecisionModelBinding.decide()`), one PR/three commits (`:1-18`). Not a users/groups source.

**Useful patterns**
- Principles (`:105-117`): reuse existing storage/connection/creation-spec/**sharing rules**; kind is a **catalog property**; **default-safe listing** — `listModels()` leaves the new kind out, only the three surfaces that can bind one ask for it; mirror the existing binding.
- **Admin switch re-checked on every call (`:62-65, 169-179`)**: in AI Gateway mode an admin sets each model's mode (enabled/hidden/disabled); `startSession()` **re-checks on every binding call**, so bindings of a disabled model stop working; the same check refuses a binding to a user-added model once the admin disables user-added models; the shared check was extracted (`refuseRevokedModel`) so both sessions call it.
- Explicit non-goals (`:352-362`), rollout/compatibility with no storage migration (`:470-478`), open questions with what was settled (`:480-495`), tests and commit-level steps (`:364-468`).

**Bearing on us.** For admin settings we add (e.g., invitations enabled, group sharing enabled, view-only sharing allowed): a disabled switch must be **re-checked server-side on every operation**, and existing sessions/capabilities must stop, not just hide UI. The plan's structure (Principles / Not in scope / Rollout / Open questions / Tests) is also a good conversion exemplar. Do not convert Workers AI, Clef, AI Gateway, pricing or model routing.

---

## 3. Supporting plans (relevant, but not core)

### 3.1 `plans/forking-reality.md` — approval modes and when a human must review
- **Part 2 "Chat modes" is marked implemented** (`:1394-1396`). Three modes: **Auto** (agent changes auto-accepted at turn end if every change is auto-approvable, else user), **Review** (default; user accepts), **Fork** (held at once and after every accept; user accepts) (`:1408-1413`).
- **Auto-approvable is now the gatekeeper author's verdict alone**; user per-kind rules are no longer consulted (`:1414-1415`); a resource the agent creates is **unsaved** until the user saves it to an account (`:1416-1419`).
- Decisions (`:1423-1468`): Review is the first default; **Auto trusts the agent** (an agent could get around `autoApprovable:false` by writing code that acts for it — accepted); **restricted-data mode does not permit Auto**; a chat started by an agent spawner runs in Auto; permissions for `setChatMode` are build users only (`:1503`).
- Restricted-data mode (`:1739-1752`): every action must be reviewed; Auto refused/greyed; an existing Auto chat reads as Review while the latch is set.
- Use collaborators: their gadget actions are held for a build user while the gadget is open or closed within the last minute, because applying them at once "would let anyone a gadget is shared with act as its owner"; **a known gap** is that the kernel cannot yet tell whose request a gadget is serving, so the owner's own use is also held in that window (`:762-766, :837-849`).

**Bearing on us.** A ready-made policy vocabulary for "agent-led approving/sharing": default Review; high-impact/restricted actions never auto; agent-created resources are not saved/shared until the user acts; customer-level users' actions that could act as the owner must be reviewed.

### 3.2 `plans/multi-gadget.md` — what a "workshop"/workspace is, and what sharing is scoped to
- Current state: "workspace = gadget = one Overseer DO"; chats, actions, hooks, **sharing/observers all keyed without a gadget dimension** (`:5`).
- Core decisions (`:9-37`): a workspace contains numbered **workpieces** (v1: gadgets and gatekeepers); one shared ID counter; separate tables; binding edges on gadgets; **chats are workspace-scoped**; zero gadgets is valid; `defaultGadgetId` for back-compat; explicit schema version with migration before any entrypoint.
- Auto-approval rules stay **workspace-wide per gatekeeper**; removing a connection merely unbinds (`:29, :136-140`).
- **Sharing stays workspace-scoped in v1**: roles, share keys and observers unchanged; "use" sees all gadgets; **per-gadget sharing is left for a later phase** (`:80-81, :91, :169`). Workspace-level "sharing-taint" because one tainted gadget locks down sharing of all gadgets is accepted for v1 (`:131`).

**Bearing on us.** If "workshop" means a container of apps/assets and agents, the Cloudflare trajectory is container-level sharing first, per-item later. Decide at what level Agency grants apply (workshop vs app vs agent) — see options in Section 6.

### 3.3 `plans/gatekeeper-uis.md` — approval is the user's authority; a UI holds only a session
- Locked decisions (`:43-101`): a gatekeeper UI is gadget-format code in the existing sandbox; it holds **the session and nothing more** — reads are authorized/logged as observations, submitted actions go through the approval queue; **"Applying and discarding stay in the Workshop ... Approval is the user's authority, not a capability a session holder has"** (`:75-88`); auto-approval applies to whoever submitted the action (`:83-85`); reads from a UI are recorded against the connection and checked against "build" collaborators, whereas a workspace session's reads are checked against every gadget's "use" collaborators too (`:69-74`).
- In a restricted workspace the preview's changes card points to the chat instead of offering Apply and Discard (`:308-309`); see also `:537-558` for watch-fors.

**Bearing on us.** Invariant: an agent tool, UI session or preview **never holds approval authority**; approval is a separate server-checked human decision. This matches `[ours] docs/USERS_AND_GROUPS.md:71` ("the agent gets a result only after the server accepts or refuses; it never decides access").

### 3.4 `plans/kernel-observer-tracking.md` — who is checked and when vs what access is
Design record; kernel-only; at the time of writing no shipping gatekeeper reported subresources (`:6-10`).
- Admission is additive; legacy admission checks keep covering old reads and binding-wide requirements (e.g. tenant membership) so a collaborator failing them is refused **at admission** before anything is recorded (`:23-27`).
- **The kernel decides who is checked and when; the connection decides access.** One bulk `verifyObserverAccess(observers, subresources)` covers a read's whole audience; returns an allow-list so an omitted observer is denied; IDs mean something only to the connection that reported them (`:31-36`).
- **The audit log is the requirement store** — written in the same synchronous block as the policy commit so a refused read records nothing and no admission can be published between check and write; audit retention is part of enforcement, so the action log stays append-only (`:37-42`).
- Accepted trade-off: a forgotten `subresources` field is legacy, not refused (`:28-30`).

**Bearing on us.** For any per-resource proof (e.g., "only agency members who can access resource X may use it"), separate "who must be checked and when" (our account service/DSH host) from "what access is" (the resource owner's policy), use allow-lists, and keep the audit trail durable in the same step as the decision.

### 3.5 `plans/git-blueprints.md` — role-scoped visibility
- `upstream` (which blueprint a gadget follows) is delivered **only to subscribers with the "build" role**, because a blueprint id is a bearer share link to the blueprint's code (`:92-94`).
- A release's author is the workspace owner; real history isn't shipped because commit messages and authors include collaborators (`:45`).
- A rights system for derivative blueprints, if one comes, would govern creating a derived blueprint at all (`:75`).

**Bearing on us.** Small but important: visibility is role-scoped on the server, not just hidden controls; and a bearer share link is a secret capability. Our invitations and share links need the same treatment (token secrecy, never log).

### 3.6 `plans/microsoft-calendar.md`, `plans/microsoft-365-gatekeeper.md` — provider ACLs, immutable identity, admin consent
- `microsoft-365-gatekeeper.md`: delegated auth only; agent never exceeds the user; binding narrows further; stable IDs in props at bind time so renames/moves cannot break or widen (`:11-17`); **pinning to `(tid, oid)` from the id_token, never email or UPN, which are mutable** (`:39-43`); admin consent explained when tenant policy requires it (`:54-60`).
- `microsoft-calendar.md` observers (`:136-166`): every read reports what it revealed as subresource IDs; an observer must be in the binding owner's tenant with a working connection, then admitted only if they could see every subresource themselves. For a calendar the owner owns, admission is decided from Exchange's ACL: the observer's role is their explicit entry matched on the primary SMTP address from their own verified connection, else the `My Organization` entry for verified org domains, else none; **groups in the ACL can't be expanded, so a group entry can only lower the default role, never raise it**; the owner always passes; **sharing lists cached two minutes**, so an Outlook removal stops counting within that long (`:152-163`).

**Bearing on us.** If we later sync groups from an identity provider: pin immutable IDs (never email), use the member's own verified connection for membership, and remember provider ACL groups may be opaque/unexpandable — don't assume group ACL entries grant what a default org role doesn't. Provider group expansion is not a solved generic primitive.

---

## 4. Plans worth noting but less relevant (brief)

| Plan | What it is | Why less relevant |
|---|---|---|
| `plans/agent-chat-overlay.md` | Showing a spawned agent's chat over the working chat; route state, tests, open questions (`:1-26, 166-204`) | UI/routing for agent runs; no access model |
| `plans/chunked-git.md` | Chunked storage for large git blobs; locked decisions + invariants (`:1-8, 72-165, 486-513`) | Storage infrastructure |
| `plans/code-editing.md` | Editing a gadget's code; decisions (`:1-27`) | Authoring UX |
| `plans/evals-and-e2e-tests.md` | Eval and E2E test harness; goals/phases (`:1-12, 86-121, 121-174`) | Test practice; no membership |
| `plans/focus-tracking.md` | Gadget focus (return to spot, tell the agent, future anchor comments); locked decisions (`:6-42`); presence only mentioned as future (`:545`) | Context/collaboration presence, not groups |
| `plans/gadget-to-chat.md` | Gadget page → its workspace and chat; role visibility table (`:61-68`): owner/build sees crumb+chat, `use` sees neither; Share icon where sharable (`:85-89`) | Tiny role-visibility evidence for use-only users |
| `plans/gmail-simulation.md` | Simulate pending Gmail actions; actions queue and `awaitDecision` (`:11-30`); restricted bindings narrower (`:39-44`); overlay only hides never adds (`:95-99`); approval order caveat (`:250-262`) | Approval mechanics only |
| `plans/gatekeeper-kit.md` | Gatekeeper kit (Layer 1 leaves landed, Layer 2 proposal) (`:3-36, 38-60`); security-critical plumbing and observer strategies | Cloudflare plumbing; not transferable |
| `plans/git-storage.md` | Git object storage migration (`:1-12`) | Storage infra |
| `plans/gitlab-gatekeeper.md` | GitLab gatekeeper mirroring GitHub's project/issue/MR resources, action queue, observer verification (`:1-12`) | Vendor gatekeeper |
| `plans/live-views.md` | Markdown `worktree://` file links/images/HTML views in chat (`:3-25`) | Chat rendering/security, not users |
| `plans/microsoft-outlook.md` | Outlook mail resource; access `read/draft/send` caps (`:58-69`); **observers: an observer sees a read only if their own Microsoft 365 account in the owner's tenant can open it; shared mailbox members pass (`:210-223`)** | Vendor gatekeeper; one useful identity/observer pattern |
| `plans/navigate-agents.md` | Gadget opens one of its spawned agents' chats via host; opaque token so a gadget can't open others' chats (`:1-12`) | Agent navigation security detail |
| `plans/pi-impl.md` | Migration to pi-ai/pi-agent-core implementation playbook (`:1-12`) | Agent runtime plumbing |
| `plans/spawner-with-persistence.md` | Agent spawner durable calls and persistent stubs; historical (`:1-5, 7-40`) | Agent runtime plumbing |
| `plans/step-transactionality.md` | Step-transactional agent effects; buffer code changes until one persistence barrier (`:3-27, 29-45`) | Storage/consistency infra; transferable *principle* (side effects durable iff recorded) only |
| `plans/tree-sync-replicas.md` | Sync worktree replicas as Git trees within a step (`:1-12`) | Worktree infra |
| `plans/unified-fetch.md` | One fetch policy for webFetch/sandboxes/gatekeepers (`:1-12`) | Network policy infra |
| `plans/worktrees-ui.md`, `plans/worktrees.md` | Worktree UI and git-backed file workpieces (`:1-12` each) | Worktree infra |
| `plans/x-gatekeeper.md` | X gatekeeper; pay-per-use costs and policy make the approval queue the mechanism for user-initiated engagement, ruling out auto-approval for most actions (`:26-37`); implemented (`:3-5`) | Vendor gatekeeper; approval policy example |

All 36 plans surveyed: the 8 detailed in Section 2, the 7 supporting files in Section 3 (forking-reality, multi-gadget, gatekeeper-uis, kernel-observer-tracking, git-blueprints, microsoft-calendar, microsoft-365-gatekeeper), and the 21 in this table. **[inference]** None of the 21 changes a conclusion about users, groups or agency access.

---

## 5. Converting plans into DeepSeek-ready instructions

### 5.1 What to extract, and what not to

These plans are written for Cloudflare OS engineers: they assume Durable Objects, Worker RPC, the Workshop frontend, Kumo UI, gatekeeper vendors, and a deployed network. **Reusable:** the problem framing, product requirements, entities and invariants, role/authority rules, acceptance criteria, phased slices, explicit non-goals, rejected alternatives, accepted risks, and owner-decision questions. **Not reusable:** the mechanism sections (`Design`, code paths, APIs, storage, UI components) unless re-derived for our Worker + D1 + local DSH stack.

Extraction rules I recommend for turning a plan into our instruction docs:

1. **Quote the decision, not the mechanism.** Take statements under "Decisions / Locked decisions / Principles / Acceptance" first; use "Design" only to explain a requirement.
2. **Convert prose to normative requirements.** "Fail closed everywhere" becomes `REQ-… MUST fail closed: an error/outage/expired credential MUST be treated as a denial` with the source cite.
3. **Separate fact from policy.** Mark each item `Decided in source` (plan says it was settled/implemented), `Proposed` (plan proposes it but open), or `For us to decide` (owner question). Do not let a Cloudflare accepted risk silently become our requirement.
4. **Restate in our nouns.** User/Group/Membership/Invitation/Resource/Grant/Workshop/Agent/Role/Account service, per `[ours] docs/USERS_AND_GROUPS.md:31-75`; do not carry gatekeeper/gadget/workpiece/collection vocabulary into a requirement.
5. **Every requirement gets a testable acceptance criterion and evidence.** Where the plan has a test list (e.g. `context-collection-sharing.md:306-336`), convert it; keep the "real browser smoke, not mocked forwarding alone" rule (`:333-336`).
6. **Pin the source.** Each instruction names the plan file, commit (`f348329`) and section/line; mark `[unknown]` where the plan doesn't say.
7. **Decisions the owner must make stay visible.** Put them in a dedicated "Owner decisions" block; do not resolve them inside the instruction.
8. **Keep Local-Preview honesty and Stage A/B language** (`[ours] docs/USERS_AND_GROUPS.md:184-194`): an instruction must not describe a local-only mock as a real invitation.

### 5.2 Instruction template (for a DeepSeek/DSH implementation agent)

```markdown
# <Feature> — implementation instruction for DeepSeek/DSH

status: draft | owner-approved | superseded
source: plans/<file>.md @ f348329, sections <...> (lines <...>)
for: <task id / phase>
owner: <who must approve>
date: <UTC>

## 1. Problem & intent
<2-4 sentences: whose job, what is broken today, what outcome.>

## 2. Current boundary (what exists / what does not)
<facts with repo paths; "not implemented" called out; link to our docs.>

## 3. Product requirements (numbered, testable)
- REQ-1 MUST <user-visible behaviour>. Evidence: <cite>.
- REQ-2 MUST NOT <thing we reject>. Evidence: <cite>.

## 4. Entities, invariants (server-enforced)
- Entity fields / relationships.
- INV-1 <invariant that must hold at all times, e.g. at least one owner>.
- INV-2 <fail-closed rule, race rule, revocation rule>.
[unknown] items listed separately.

## 5. Roles & authority matrix
| Operation | Owner | Admin | Customer | Agent |
|---|---|---|---|---|
| … | … | … | … | never decides access |

## 6. Interfaces (only what is decided; sketch marks TBD)
API / D1 schema / DSH tools / UI surfaces. Mark "sketch — see owner decisions".

## 7. Phases & gates
- Phase A <scope>; gate: <test/evidence>; rollback: <...>.
- Phase B ... (each phase independently verifiable.)

## 8. Acceptance criteria (evidence required)
- AC-1 Given …, when …, then …. Evidence: <test name / command / file>.
- AC-n ….

## 9. Non-goals, rejected alternatives, accepted risks
- NOT: … (reason).
- Rejected: … because ….
- Accepted risk (owner-approved only): ….

## 10. Owner decisions needed (do not implement until answered)
- Q-1 <question> Options: A/B. Recommendation: ….

## 11. Source map & unknowns
| Requirement | Source (path:line / heading) | Status in source (decided/proposed/historical) |
[unknown] …
```

**Where it lives in our repo.** `[inference]` Our repo has `docs/` but no root `AGENTS.md`, `.project-office/` or `.dsh/` skill folder (checked). Put the owner-facing decision document in `docs/` (next to `[ours] docs/USERS_AND_GROUPS.md`), and per-slice instructions in `docs/` too (e.g. `docs/AGENCY_SHARING_INSTRUCTIONS.md`); when work is dispatched, a task/runbook packet should link the instruction and its acceptance tests instead of pasting it.

### 5.3 Worked example 1 — `gmail-group-sharing.md` "Decisions" + "Observers" → **Agency membership from an identity provider (future option)**

Converted from `gmail-group-sharing.md:41-53, 67-78, 169-190, 256-273`; storage/API shapes are ours and marked proposal.

```markdown
# Agency membership synced from an identity-provider group — instruction (PROPOSED, LATER PHASE)

status: draft; owner decision required before any build
source: plans/gmail-group-sharing.md @ f348329, "Decisions", "Observers", "Checked against a real Workspace org"
for: post-first-slice option; see Q in Section 6 of the plans research note

## 1. Problem & intent
An agency owner already manages a team in an identity provider (e.g. Google Workspace or
Microsoft 365). They want that group's members to be Agency members without re-inviting each
person by hand, and want removal in the provider to remove agency access.

## 2. Current boundary
Our first slice has manual invitations only; memberships live in the account-service D1
(`[ours] docs/USERS_AND_GROUPS.md:50-62, 87-152`). No IdP sync exists.

## 3. Product requirements
- REQ-1 The membership source MUST be an explicit provider group id (not its display name or
  address); the id is pinned when the agency links it. A recreated/renamed group at the same
  address MUST NOT inherit access. Evidence: gmail-group-sharing.md:44-47, 67-78.
- REQ-2 Membership MUST be verified live from the provider when a member's access is checked
  (or bounded by a documented maximum staleness with fail-closed on error). A "no" or an error
  MUST deny. Evidence: :52-53, 169-190.
- REQ-3 The check MUST use the member's own verified provider identity/credential, never the
  agency owner's token to look up the member's address. Evidence: :44-51.
- REQ-4 Only direct memberships are honoured in this phase; nested provider groups are refused
  unless the owner explicitly asks for nesting. Evidence: :189-190, 219-220.
- REQ-5 An IdP-synced membership MUST be a principal for group-scoped grants in the same way
  a manual membership is: it applies to active members only, is not copied onto users, and is
  re-resolved on the next access check after removal. Evidence: [ours] :69; gmail-group-sharing:169-190, 271-273.
- REQ-6 The member's role in the Agency MUST be an explicit mapping decided by the owner
  (default: customer); provider membership MUST NOT confer owner/admin. [unknown in source: roles]
- REQ-7 Every resource read/check that depends on a provider group MUST report that dependency
  so the server can verify it (per-resource, not implicit). Evidence: :169-190; kernel-observer-tracking.md:31-36.
- REQ-8 No provider data (mail, files, directory profile) may be copied, backfilled or cached
  beyond identity/membership facts needed for authorization. Evidence: :15-18.

## 4. Invariants
- INV-1 Provider outage/credential expiry = denial (fail closed). :52-53, 71-72.
- INV-2 A removed provider member MUST lose group-scoped access at the next check; an
  already-open session MUST be denied at its next admission/check. :271-273.
- INV-3 A provider group entry NEVER raises a role above what the resource owner granted.
  (Provider ACL groups cannot be expanded / only lower defaults: microsoft-calendar.md:159-160.)

## 5. Non-goals / NOT converted
- NOT reading mail from the owner's mailbox; NOT Gmail admission headers; NOT Google
  Workspace-only consumer-group exclusions as our policy; NOT Cloudflare resource types,
  scopes or observer kit. Reason: provider-specific mechanism (gmail-group-sharing.md:15-23, 54-57, 80-133).
- NOT a 15-minute allow cache as authority for our own D1 (source used it for Google API
  checks: :186-187); if caching is added, the bound and failure behavior need owner sign-off.

## 6. Acceptance criteria
- AC-1 non-member is denied; AC-2 direct member is allowed; AC-3 nested member denied;
  AC-4 removed member denied within the documented bound, including an existing session's
  next check; AC-5 provider error/expired credential denies; AC-6 group renamed/recreated
  at the same address does not inherit old access; AC-7 owner token cannot be used to
  look up another person's membership; AC-8 group removal never leaves a role above granted.
  Evidence: tests named per AC + one manual provider-tenant check.

## 7. Owner decisions
- Q-1 Build IdP sync at all, or keep manual invitations as the only membership source?
- Q-2 Which provider(s) and which provider group semantics (Workspace/Cloud Identity /
  Microsoft 365 / none)? [unknown]
- Q-3 Does the IdP group map to the whole Agency (membership) or only to a role/subset?
- Q-4 Maximum acceptable staleness; is a live check acceptable in latency terms?
- Q-5 Are nested groups ever supported?
```

**What was deliberately not converted:** mail reading, the `own`/`reply`/`none` admission rule, Gmail header rules, Google API names, Cloudflare observer-kit/subresource implementation, and the 15-minute cache. Those are mechanism or provider-specific (or risks we choose differently).

### 5.4 Worked example 2 — `context-collection-sharing.md` "Access model" + "Decisions" → **Agency ownership and role invariants**

Converted from `context-collection-sharing.md:14-71, 81-84, 134-165, 234-242, 338-349`; group fields are our proposal.

```markdown
# Agency roles, ownership and authoritative access — instruction

status: draft; owner decisions below required
source: plans/context-collection-sharing.md @ f348329, "Access model", "Authorization seams", "Shared-list discovery and live authorization", "Git mirroring and credential lifetime", "Decisions"

## 1. Problem & intent
An agency owner creates an Agency, manages admins and customers, invites customers, and later
shares resources with the Agency. Access must be enforced by the account service, not by the
desktop UI. Source: [ours] docs/USERS_AND_GROUPS.md:5-9, 76-85.

## 2. Product requirements
- REQ-1 One authoritative server-side access policy MUST be used by management reads, group
  mutations, agent tools, invitation acceptance and resource checks. Hidden UI controls are
  not authorization. Evidence: context-collection-sharing.md:16-17, 81-84.
- REQ-2 Each membership/grant MUST carry one of owner/admin/customer; the operation×role
  matrix MUST be explicit and default-deny (adapt the source's viewer/editor/owner table).
  Evidence: :29-37; [ours] :41-46.
- REQ-3 Ownership MUST be a role on the membership, and at least one active owner MUST exist
  after every management operation (single owner per group: [ours] :152 — owner decides single
  vs several; source allows several peer owners). Last owner cannot demote/remove themselves;
  transfer is grant owner first, then leave. A batch that would remove every owner MUST be
  rejected as a batch. Evidence: :24-27, 42-49.
- REQ-4 An editor/admin MUST NOT change any owner's grant; only owners grant/remove owners
  and delete the Agency (owner decisions on admin limits: [ours] :43-44). Evidence: :36-49.
- REQ-5 Membership lists/discovery entries MUST NOT grant access; metadata MUST be filtered
  by live access and revocation MUST apply to subsequent checks even with a stale index or
  existing session. Evidence: :16-17, 147-165, 196-213.
- REQ-6 Direct grant/list updates MUST be idempotent and MUST NOT report success before both
  the discovery entry and the grant are durably acknowledged; a partial failure MUST be safe
  (no grant without list entry, no list entry without grant granting access). Evidence: :110-112, 127-131.
- REQ-7 A successful invitation acceptance MUST be one transaction in D1: add membership
  exactly once, mark invitation accepted, record event; a second user/token reuse is refused.
  Evidence: [ours] :57-58, 152; partial-failure principle :127-131.
- REQ-8 Losing write/authority access MUST revoke the derived credentials that account minted
  under that access (API keys/tokens we issue through group authority), not merely hide
  controls. Evidence: :234-242. [inference: our T-790 API keys are the analogue.]
- REQ-9 Fail closed: if the account service cannot verify, the answer is denial/refusal,
  never allow. Evidence: restricted-data-sharing.md:71-72; gmail-group-sharing.md:52-53.

## 3. Invariants
- INV-1 Authorization separate from discovery. INV-2 At least one owner. INV-3 Explicit grants
  survive an "everyone/agency-wide" visibility toggle, and removing one explicit grant never
  erases another valid access path. Source: :42-49, 16-17, 181-192.
- INV-4 Invitations: target-bound, single-use, hashed token, accepted only after contact proof
  ([ours] :76-85) — not a source requirement; source's one-step redemption is REJECTED.

## 4. Non-goals / NOT converted
- NOT Durable Objects, Artifacts repos, git mirroring tokens, host user picker, Kumo dialog,
  collection-title rules or snapshot sharing.
- NOT per-file/per-item grants in v1; NOT direct-add-without-acceptance; NOT ownerless
  continuation unless the owner decides it (source's policy: :51-67).

## 5. Acceptance criteria
- AC-1 viewer/customer cannot mutate or see roster; AC-2 admin can invite/remove customers but
  cannot delete/transfer/mutate owner; AC-3 owner can grant/remove admins and delete; AC-4 last
  owner cannot leave; AC-5 batch demotion of all owners rejected; AC-6 revocation of a removed
  member effective at next check even with old session; AC-7 acceptance is atomic and idempotent
  for the same user, second user refused; AC-8 refused/expired/revoked invitation never creates
  membership; AC-9 discovery list without live grant grants nothing; AC-10 owner deletion:
  remaining owners unchanged; no-owner outcome is whatever the owner decides (see Q).
  Evidence: per-AC backend tests (D1) + API tests + real desktop/remote invite walkthrough.

## 6. Owner decisions
- Q-1 Single owner or several peer owners? Source has several (context-collection-sharing.md:24-27);
  our sketch has ownerUserId plus "one owner per group" ([ours] :34, :152).
- Q-2 What happens when the last owner's account is deleted/suspended? Source options:
  keep ownerless with grants, label it, or delete when no grant remains (:51-67). Recommend:
  block owner deletion until transfer, or auto-promote an admin by explicit policy.
- Q-3 Can an agency admin share resources owned by the agency, or only an owner? (Source editors
  can share; our default is owner-only sharing: [ours] :70.)
- Q-4 On removal of an admin/customer, do credentials they minted through the agency get revoked?
  (Recommended yes for agency-derived credentials; personal keys unaffected.)
```

**What was deliberately not converted:** the DO/Artifacts/git-token implementation, the ticket-redemption RPC flow, Kumo dialog and indexes. **What must be re-decided for Worker+D1/local DSH:** single vs multiple owners, deletion policy, which roles may share; and `refresh`/notification semantics (source says an open UI sees a new share on next load/refresh, `:152-154`; our desktop may need explicit refresh).

### 5.5 Mini worked example 3 — `gadget-approvals.md` + `forking-reality.md` + `workshop-app-port.md` → **Agent-led sharing approvals**

```markdown
# Agent-led group and sharing actions — approval instruction
source: gadget-approvals.md:10-36, 60-77; forking-reality.md:1408-1451, 1739-1752; gatekeeper-uis.md:75-88; workshop-app-port.md:127-134

- REQ-1 An agent MUST NOT create an Agency, change roles, remove a member, or grant/revoke a
  share without the authenticated user's explicit confirmation. The agent's tool result MUST
  report the server's accepted/refused answer; it never decides access. ([ours] :71; gatekeeper-uis.md:75-88)
- REQ-2 Before a share is confirmed, show the user: resource, principal group, role and who
  gains access (including that membership may change what they see). ([ours] :72)
- REQ-3 When a resource holds restricted/sensitive data, "always allow" is unavailable and the
  request requires per-action review, with a note why. Evidence: gadget-approvals.md:33-36;
  forking-reality.md:1439-1451, 1739-1752.
- REQ-4 A customer/use-level user MUST be able to see the pending requests their own actions
  raised (not the roster), or the product must tell them who can decide. Evidence: gap at
  gadget-approvals.md:60-77; workshop-app-port.md:130.
- REQ-5 A customer's action that could act as the owner (e.g. a shared gadget writing to the
  agency's resources) MUST be held for an owner/admin review. Evidence: forking-reality.md:762-766, 837-849.
- REQ-6 An invitation or grant created by an agent MUST carry the acting user's identity and
  MUST never be attributed to the agent itself. Evidence: [ours] :85; kernel-observer-tracking.md:31-42.
- AC: auto path disabled for restricted data; approval records actor + target + role; revoked
  approval path fails closed; customer sees own pending request; no roster leak.
- NOT converted: chat mode UI (Auto/Review/Fork), Workspace restart mechanics, gatekeeper action
  queue internals.
```

---

## 6. Mapping to our Users & Groups / Agency design

Anchors in `[ours] docs/USERS_AND_GROUPS.md` (lines): intent `:5-9`; honest boundary `:11-17`; reference `:19-27`; product model `:29-37`; roles `:39-46`; invitation lifecycle `:50-62`; sharing agent path `:64-74`; security invariants `:76-85`; indicative D1 `:87-152`; API `:154-174`; UI `:176-182`; delivery stages `:184-194`; open decisions `:196-205`; out of scope `:207-209`.

### 6.1 Adopt

| # | What to adopt | Evidence (plan) | Our anchor / note |
|---|---|---|---|
| A1 | **Authoritative server-side ACL; hidden UI controls are not authorization** | `context-collection-sharing.md:81-84` | matches `[ours] :78-84`; make it a written invariant |
| A2 | **Live authorization at every check; discovery index never grants; revocation effective despite stale index/session** | `context-collection-sharing.md:16-17, 147-165, 196-213` | matches `[ours] :69, :83`; apply to any D1 membership cache (none as authority) |
| A3 | **Fail closed** on verification/outage/expired credential | `restricted-data-sharing.md:71-72`; `gmail-group-sharing.md:52-53` | not explicit in `[ours] :76-85`; add |
| A4 | **Server-verified identity; browser-supplied names/IDs never establish identity** | `context-collection-sharing.md:104-109, 127-132` | matches `[ours] :57-58, :80` |
| A5 | **Idempotent writes, report success only after durable acknowledgement, partial failure safe** | `context-collection-sharing.md:110-112, 127-131` | matches `[ours] :58, :152` |
| A6 | **Whole-resource/whole-container grants; no per-item grants in v1** | `context-collection-sharing.md:9-10, 316` | supports resource + grant model `[ours] :68-69` |
| A7 | **Grant keyed by principal, checked live — not copied per member** | `skill-collections.md:112-115` | matches `[ours] :69` ("grants are not copied onto users"); validates our group-as-principal delta |
| A8 | **Owners are peers; last owner can't leave; transfer = grant owner then leave; batch guard** | `context-collection-sharing.md:42-49` | refines `[ours] :43, :62`; our sketch says one owner per group `:152`, so decide multi-owner option |
| A9 | **Explicit operation×role capability matrix, default-deny** | `context-collection-sharing.md:29-37` | refine `[ours] :41-46` |
| A10 | **Derived-credential revocation when authority/write access is lost** | `context-collection-sharing.md:234-242` | new invariant for API keys/tokens issued via group authority (tie to T-790, `[ours] :16-17, :89`) |
| A11 | **Approval is the user's authority; agent/session never holds it; sensitive/restricted actions never "always allow"** | `gatekeeper-uis.md:75-88`; `gadget-approvals.md:33-36`; `forking-reality.md:1439-1451, 1739-1752` | matches `[ours] :71`; adopt review policy in Section 6.4 |
| A12 | **Truthful states/notifications and "what needs me" surfaced where the user already is** | `gadget-approvals.md:47-58`; `agents.md:47-55` | supports `[ours] :180` truthful invitation states |
| A13 | **Use-only/customer users should see their own pending asks (not roster)** | `gadget-approvals.md:60-77`; `workshop-app-port.md:130` | new requirement beyond `[ours] :45, :82` |
| A14 | **Audit/requirement record written atomically with decision; append-only** | `kernel-observer-tracking.md:37-42` | supports `[ours] :37, :85` invitation events; decide append-only now |

### 6.2 Adapt

| # | Cloudflare OS practice | Adaptation for us | Evidence |
|---|---|---|---|
| B1 | Roles `viewer`/`editor`/`owner` (collections) and `build`/`use` (workspace/gadget) | Map to `owner`/`admin`/`customer`; owners can all; admin can invite/remove customers but not touch owners or delete; customer limited to own membership + own AI OS. Keep default-deny. Decide "admin may share agency-owned resources?" (open #7). | `context-collection-sharing.md:29-37`; `docs/sharing.md:14-26` (adjacent) ; `[ours] :41-46` |
| B2 | Several peer owners, ownerless collections may continue with grants | Decide single vs multi-owner and owner deletion/offboarding policy before schema freeze. Multi-owner gives continuity; ownerless continuation is user-hostile for an Agency with customers. | `context-collection-sharing.md:24-27, 42-67`; `[ours] :34, :152` |
| B3 | `everyoneCanView` read-only flag for sharing a workspace that read the collection; never enumerate; explicit grant survives toggles | If we add "visible to all agency members"/public links: read/use only, never edit, not enumerated into rosters, explicit grants survive toggles. | `context-collection-sharing.md:179-192` |
| B4 | Direct add of existing users by email, no notification (built-in sharing; not the picker flow) | Our design uses invitations with contact proof and acceptance; keep that. If direct-add of existing platform users is wanted later, it still needs acceptance or an explicit "added without consent" decision. | `docs/sharing.md:79-83` (adjacent); `[ours] :50-62, :80` |
| B5 | Approval modes Auto/Review/Fork at chat level; auto-approvable verdict from author | Adopt as a sharing policy: every membership/role/share change is explicit user action; agent-initiated changes require confirmation; restricted resources force review. Do not import chat-mode UX or workspace restarts. | `forking-reality.md:1408-1451, 1739-1752` |
| B6 | Admin switch re-checked on every binding call (`startSession`); disabled means existing bindings stop | Any admin setting (invitations on/off, group sharing on/off, view-only sharing on/off) must be checked server-side on every call and invalidate existing sessions/capabilities, not merely hide UI. | `decision-models.md:62-65, 169-179` |
| B7 | Workspace/container-level sharing first; per-item later; sharing-taint at workspace level | If "workshops" are containers of apps/agents, decide container-level grant first; accept that a sensitive item affects container visibility, or scope grants per item from day one. | `multi-gadget.md:80-81, 91, 131, 169` |
| B8 | Observer/subresource model: every read reports what it revealed; one policy for management, agent reads, catalogs, verification | Adapt at a smaller scale: every resource grant check names the resource/principal; one server policy function used by all entry points (API, agent tools, UI). | `context-collection-sharing.md:81-84, 194-213`; `kernel-observer-tracking.md:31-36` |
| B9 | Workspace skills / agents pages / "share with workspace members" needs a keyed grant | For Agency: resource grants keyed by `groupId`, resolved to active members at check time; any UI "share with agency" must call one grant on the group, not N member grants. | `skill-collections.md:112-115`; `workshop-app-port.md:134` |

### 6.3 Reject (for Agency v1 unless the owner explicitly chooses otherwise)

| # | Practice | Why reject | Evidence |
|---|---|---|---|
| R1 | Mailbox-backed group membership (reads only mail sent to one group from the owner's mailbox) | Provider-specific, reads the owner's mail, and gives "any current member sees all history". Our membership source should be our D1 (manual) or a real directory check — never mail. | `gmail-group-sharing.md:7-18, 58-65` |
| R2 | One-step share-key redemption that writes a real grant before verification; unverified redeemer/refused recipient persist until removed | Our invitation is only a membership after contact proof; accepting this residual contradicts `[ours] :57-58, :80`. Use verify-then-write in one transaction (or two-phase pending state). | `restricted-data-sharing.md:54-59, 100-109, 216-233` |
| R3 | Minutes-long membership/share-list cache as the access authority | Fine for Google/Exchange API calls; our D1 can check live. Do not promise "removal effective at next check" while caching. | `gmail-group-sharing.md:186-187`; `microsoft-calendar.md:162-163`; `[ours] :69, :83` |
| R4 | Ownerless resource continuing indefinitely (editors stay, no one can grant/delete) | Risky for an Agency with customers; needs owner decision, default should be transfer/freeze/admin reclaim, not silent indefinite. | `context-collection-sharing.md:51-67` |
| R5 | Claiming group membership prevents leakage of restricted-derived data through agent/gadget state | Their own known gap: an agent can persist restricted data into state visible to unverified users. Add a preflight caution and limits; do not oversell. | `restricted-data-sharing.md:15-22, 256-268`; `gmail-group-sharing.md:229-231` |
| R6 | Snapshot "view" sharing without observer verification, if we adopt view-only links | Adjacent docs show snapshots deliberately disclose stored state unverified; `workshop-app-port.md:128` says view-only snapshots were cut. Decide explicitly before exposing "view". | `docs/sharing.md:55, 65-73` (adjacent, not a plan); `workshop-app-port.md:128` |
| R7 | Per-member fan-out of a workspace/agency share ("share with members" by N calls) | Explicitly rejected in source because it doesn't follow membership changes; we already want group grants. | `skill-collections.md:112-115` |
| R8 | Treating the Cloudflare plans' 15-minute / 2-minute caches, ownerless semantics, or hidden admin assumptions as our requirements | They are implementation tradeoffs under different infrastructure. | `restricted-data-sharing.md:216-233`; `gmail-group-sharing.md:186-187` |

### 6.4 New options / questions for the owner's plan review

These are beyond or sharper than the current `[ours] :196-205` Open decisions. Each has a recommendation; none is decided by this research note.

1. **Workshop scope:** what is a "workshop" in our product — a DSH workspace container, an app/gadget, or a group of agents? Cloudflare's trajectory is workspace container → workpieces/gadgets → agents/automations; sharing first at container level, per-item later (`multi-gadget.md:9-18, 80-81, 131, 169`; `agents.md:37-45`). **Recommendation:** define the noun and the ownership unit before schema design; start grants at the container (Agency/workshop) level, with app/agent-level grants a later slice.
2. **Group as share principal (our delta):** confirm `Group` is grantable principal with live member resolution, not per-member copies (`skill-collections.md:112-115`; `[ours] :68-69`). **Recommendation:** yes; and in API/UI always one grant keyed by groupId.
3. **Ownership model:** one owner per group (current sketch `[ours] :152`) vs several peer owners; transfer flow; batch guard (`context-collection-sharing.md:24-27, 42-49`). **Recommendation:** at least one owner, allow co-owners for continuity, last owner must transfer before leaving; reject a batch that removes all owners.
4. **Owner offboarding/deletion:** what happens when the owner's account is deleted/suspended, or when the last owner wants to leave while customers remain? Options: block until transfer; auto-promote an admin; keep ownerless and label it; platform-admin reclaim; delete when no grants remain (`context-collection-sharing.md:51-67`). **Recommendation:** block owner account deletion while owner of a non-empty Agency unless transfer completed, plus a platform-admin recovery path — do not silently leave an ownerless agency.
5. **IdP-synced membership:** whether to add Google Workspace / Microsoft 365 group sync at all, which provider, direct-only vs nested, max staleness, role mapping (default customer), and whether an IdP group maps to the whole Agency or a subset. Evidence for the pattern: `gmail-group-sharing.md:44-53, 67-78, 169-190`; pin immutable `(tid, oid)` not email `microsoft-365-gatekeeper.md:39-43`; provider ACL groups may not expand `microsoft-calendar.md:159-160`. **Recommendation:** defer to a later phase; keep manual verified invitations as the only membership source in the first slice.
6. **Direct add of existing users without acceptance:** Cloudflare's built-in sharing adds an existing account by email with no in-product notification (`docs/sharing.md:79-83`, adjacent). Do we allow agency owner/admin to add an existing platform user directly to an Agency, and if so does it skip acceptance? **Recommendation:** keep acceptance (or at least a visible pending/consent step) for all memberships; silent add is a privacy and consent risk.
7. **Who may share agency-owned resources:** owners only, or admins too; and who counts as owner of a resource created inside an agency/workshop? Cloudflare's `build` collaborators can share; viewers/customers cannot see the roster, and "editors can share, only owners grant ownership" (`docs/sharing.md:14-26`; `context-collection-sharing.md:29-37`). Our doc says only the resource owner may share, other users only if their own grant allows sharing, "not by default" (`[ours] :70`). **Recommendation:** resource owner or an explicit share permission only; an Agency admin's group role alone does not confer re-share authority over another owner's resource; decide separately for agency-owned resources.
8. **Agent authority boundaries:** may the agent create an Agency, invite customers, change roles, revoke memberships, or grant resources? Our scan tools are `groups.list`, `groups.members`, `groups.invite`, `share.grant`, `share.list`, `share.revoke`, and "high-impact shares may require owner approval (T-787)" (`[ours] :71`). **Recommendation:** v1 the agent may list/preview/propose; creating agencies, changing roles/removing members, and granting/revoking shares require explicit human confirmation; sensitive resources never auto-approve, and the customer/use-level user's action that could act as owner is held for review (`forking-reality.md:762-766, 837-849`; `gadget-approvals.md:33-36`).
9. **Derived-credential revocation on offboarding:** when an admin is demoted/removed or a customer leaves, do API keys/sessions/tokens they minted through the agency get revoked? (Analogous to git tokens in `context-collection-sharing.md:234-242`.) **Recommendation:** yes for agency-derived credentials; track issuer; personal keys untouched; define in T-790 account-service design.
10. **View-only / snapshot sharing for workshops and apps:** do we offer a "can view" grant distinct from "can use/edit"? Snapshot sharing has a deliberate, documented disclosure risk (`docs/sharing.md:55, 65-73`, adjacent) and was cut from the port (`workshop-app-port.md:128`). **Recommendation:** don't offer view-only links in the first share slice; if offered later, owner-approved policy and explicit caution.
11. **Platform-admin surface:** will there be a platform operator role that can inspect Agencies/rosters/users? No plan covers this; adjacent `docs/admin-access.md:1-40` shows Cloudflare's model (admins see metadata; content only under an owner- or super-admin-approved grant, recorded in an audit log). **Recommendation:** if added, use reason + time-boxed grant + audit; keep agency owner/admin separate from platform admin.
12. **Public/agency-wide visibility needing a domain concept:** "everyone at <site>" / "everyone in sharing domain" (`skill-collections.md:80`; `context-collection-sharing.md:190`) presumes an organization/domain; our model is user-owned Agencies with members from anywhere. Decide whether any "public within agency" or "public link" view exists before building a flag. **Recommendation:** none in v1; explicit group grants only.
13. **Approval modes vs our UI:** should we expose Auto/Review-style choices for agent actions on agency resources ("hands-off for low-risk, review for membership changes")? If yes, restricted resources must forbid Auto (`forking-reality.md:1439-1451, 1739-1752`). **Recommendation:** no user-facing mode switch in v1; fixed policy: membership/role/share changes always human-confirmed.
14. **Customer visibility of their own pending work:** should a customer see their own pending requests ("waiting on the agency owner") and who can decide? (`gadget-approvals.md:60-77`; `workshop-app-port.md:130`). **Recommendation:** yes, own requests only; never the roster.
15. **Naming and vocabulary:** "Agent"/"run" rather than spawner; `agents.md:56-57`; "workpieces/gadgets" vs our "apps/workshops". **Recommendation:** write a small glossary in the options plan before UI copy.

### 6.5 Fit with our delivery stages

- **Stage A (hosted account service) is the right first slice** — the plans confirm that real cross-device authorization must live server-side and that a UI-only/local check is not authorization (`context-collection-sharing.md:81-84`; `[ours] :184-188`). Adoption items A1–A14 are mostly Stage A requirements and acceptance tests; IdP sync, view-only snapshots, co-owner/ownerless policies and admin surfaces are decisions to settle before the schema is frozen (`[ours] :89` says the sketch is not final).
- **Stage B (local preview) remains optional** and cannot satisfy "server decides"; keep its honest label (`[ours] :190-194`). No plan in Cloudflare OS uses a local-only mock as a real invitation.
- **Resource sharing slice (B)** should reuse the same membership foundation and add: group-keyed grants checked live, derived credential revocation, preflight caution, approval policy, customer visibility of own pending asks. The plans' acceptance lists (`context-collection-sharing.md:306-336`) can be copied almost verbatim with entities renamed.

---

## 7. Recommended next step for the owner's options plan, and open questions

1. **Write the options plan as a decision document, not a spec** — three options:
   - **Option A (recommended first):** Stage A hosted account service with users, Agencies, memberships, invitations only; manual invited membership; ownership/role invariants from A1–A14; no resource sharing yet.
   - **Option B:** Option A + resource sharing slice with **group-keyed grants** (workshop/app first), live checks, preflight caution, derived-credential revocation, agent approval policy.
   - **Option C:** Option B + IdP-synced membership (identity-provider group as membership source; direct-only; stable provider ID; member-own-credential verification; fail closed) — defer, own decision.
   This follows our staged direction (`[ours] :184-194`) and the plans' strongest evidence (server-side authority, live checks, ownership invariants).
2. **Write the DeepSeek instruction doc(s) from this note before code:** one `docs/AGENCY_SHARING_INSTRUCTIONS.md` built with the Section 5.2 template; include the Section 5.3/5.4 examples as the first two instruction blocks (or as later-phase blocks, marked proposed); copy acceptance tests from `context-collection-sharing.md:306-336` with our nouns. Keep owner decisions marked; do not let an implementation task silently choose them.
3. **Freeze the invariants that are cheap now and expensive later:** at least one active owner; owners are peers and last owner cannot leave; batch guard; server-verified identity; invitation accepted atomically after contact proof; revoked token never grants; membership/role/discovery are distinct; discovery never authorizes; fail closed; audit/event append-only; derived credentials revoked on loss of authority.
4. **Explicitly record the rejected Cloudflare accepted risks** (so future agents don't "adopt" them from the plans): one-step redemption creating a real grant before verification; 15-minute/2-minute membership caches as authority; ownerless continuation by default; snapshot view-only disclosure without an explicit decision; per-member fan-out shares.
5. **Owner decisions to answer before schema freeze** — the shortlist (details in Section 6.4):
   - Q1 What is a "workshop" (container/app/agent group), and at what level do grants apply?
   - Q2 Single owner or co-owners; owner deletion/offboarding policy; batch guard wording.
   - Q3 May an admin (not owner) share agency-owned resources? Who is the owner of an agency-owned resource?
   - Q4 Agent authority: which group/share actions may an agent perform, and which require explicit human confirmation? Is any Auto mode allowed on non-sensitive actions?
   - Q5 Do we add IdP-synced groups now/later/never; which provider; mapping and freshness?
   - Q6 Do we offer view-only/snapshot sharing; public/agency-wide visibility?
   - Q7 Is there a platform-admin surface; what may it see and what audit applies?
   - Q8 When an admin/customer is removed, are credentials they minted via the agency revoked?
   - Q9 Do customers see their own pending requests / who can decide them?
6. **Validation for the plan:** before implementing Stage B, run a small threat model against the invariant list: invitation token theft/replay, target phone/email mismatch, cross-agency data access, customer roster leak, owner/admin offboarding, agent-mediated share of restricted data, revocation with stale cache/session, concurrent accept/remove. Each invariant in Sections 5–6 should have at least one negative test.

---

## 8. Evidence index

| Source (relative to cloudflare-os root unless marked) | Used for | Key lines / headings | Status in source |
|---|---|---|---|
| `plans/gmail-group-sharing.md` | IdP group membership as authorization; direct-member verification; fail-closed; risks | `:1-11, 13-65, 67-78, 169-193, 195-231, 256-273, 275-287` | Design record of built behavior (provider-specific) |
| `plans/context-collection-sharing.md` | Authoritative ACL, roles, ownership invariants, discovery vs auth, live revocation, derived credentials, acceptance | `:3-12, 14-71, 73-84, 86-132, 134-165, 179-192, 194-223, 225-270, 272-304, 306-336, 338-349` | Plan ("not an implementation"); decisions settled while implementing |
| `plans/restricted-data-sharing.md` | Admission at each check, fail-closed, accepted-risk ledger; one-step redemption risk | `:3-22, 29-72, 91-149, 151-182, 216-233, 244-273` | **Historical plan** (not current behavior) |
| `plans/workshop-app-port.md` | Status of Workshop sharing/access UX; cut/later backlog; roster visibility; authMode | `:1-35, 41-87, 106-149` | Branch port status record |
| `plans/gadget-approvals.md` | Approval UX; use-only blind spot; restricted workspace withholds Always allow; proposed kernel gaps | `:3-24, 26-58, 60-77` | Design/plan with gaps |
| `plans/agents.md` | Agent as entity with page/runs/Needs-you; gaps as requirements | `:1-12, 14-33, 35-66, 78-93` | Design record; no kernel changes |
| `plans/skill-collections.md` | Whole-collection sharing, roles, Leave; group-keyed grant vs per-member fan-out | `:1-6, 18-38, 59-87, 89-96, 98-120` | Design record; built on branch; moved into Context Library |
| `plans/decision-models.md` | Admin switch re-checked each call; catalog kind; rollout/non-goals structure | `:1-18, 62-65, 105-117, 169-179, 352-362, 470-478` | Implementation plan |
| `plans/forking-reality.md` | Auto/Review/Fork; restricted data forbids Auto; use-collaborator actions held; permissions | Part 2 `:1394-1468, 1503, 1739-1752`; Part 1 `:762-766, 837-849` | Part 2 implemented; parts 1/3 proposal/records |
| `plans/multi-gadget.md` | Workspace/workpieces model; workspace-scoped sharing in v1; per-item sharing later | `:5, 9-37, 80-81, 91, 131, 169` | Analysis & plan with resolved Q&A |
| `plans/gatekeeper-uis.md` | Approval is the user's authority; session holds no approval power; role-scoped read checks | `:43-101, 308, 537-558` | Plan (framework), previews separate PRs |
| `plans/kernel-observer-tracking.md` | Kernel decides who/when, connection decides access; audit log is requirement store; additive admission | `:6-10, 14-42` | Design record; kernel-only |
| `plans/git-blueprints.md` | `upstream` delivered only to build role; blueprint id is a bearer share link | `:45, 75, 92-94` | Plan |
| `plans/microsoft-365-gatekeeper.md` | Immutable identity pinning `(tid, oid)` not email; delegated auth; admin consent | `:11-28, 39-43, 54-60` | Design record |
| `plans/microsoft-calendar.md` | Observer check against provider ACL; ACL groups cannot be expanded; two-minute share-list cache | `:6-10, 136-166` | Design record |
| `plans/gmail-simulation.md` | Approval queue/`awaitDecision`; restricted bindings narrower; overlay only hides | `:11-30, 39-44, 95-99, 250-262` | Plan |
| `plans/x-gatekeeper.md` | Pay-per-use/policy drive approval-by-default | `:3-5, 26-37` | Implemented |
| `plans/gadget-to-chat.md` | Role-based visibility of workspace/chat chord: `use` sees neither | `:61-68, 85-89` | Design record |
| `plans/microsoft-outlook.md` | Observer sees only what their own account can open; shared-mailbox members pass | `:58-69, 210-223` | Design record |
| `plans/gatekeeper-kit.md`, `plans/step-transactionality.md`, etc. | Section 4 less-relevant table | See table in Section 4 | Various |
| `docs/sharing.md` (**adjacent, not a plan**) | Orientation: `build`/`use` semantics, direct add without notification, share links, snapshot disclosure risk | `:14-26, 55, 65-73, 79-89` | Product doc (not part of plans/) |
| `docs/admin-access.md` (**adjacent, not a plan**) | Orientation for platform-admin surface: metadata inspection, grants, audit | `:1-40, 42-70` | Product design record (not part of plans/) |
| `[ours] docs/USERS_AND_GROUPS.md` | Our current direction, open decisions, anchors | `:5-9, 11-17, 19-27, 29-85, 87-152, 154-205, 207-209` | Design direction — not implemented (`:3`) |

**Unknowns / limits of this note (explicit):**
- I read the 36 plan files' headings/openings and read the 15 relevant/supporting plans in the relevant sections; the less-relevant plans were read only at their openings (plus targeted greps), so a detail outside those openings is not covered.
- I did not inspect `packages/` code; statements about "built" behavior are the plans' own claims.
- The older copy `23385a1` was not diffed against `f348329`; if the owner relies on an older link, line numbers here are from `f348329`.
- `docs/observers.md` was not read directly (only cited by plans); it is Cloudflare's observer implementation doc, not part of `plans/`.
- My inferences are marked `[inference]`; all owner-facing recommendations in Section 6.4 are proposals, not settled by the plans or by `[ours] docs/USERS_AND_GROUPS.md`.
