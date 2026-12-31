# Front door: onboarding and user profiles

> Status notes in this document are current implementation status only and are not scope authority. For User Manager, groups, and web-profile approval scope see `plans/users-groups-agency-plan.md` (approved 2026-12-28, decisions 9.1–9.12) and the authority-reference sections below.

The AI OS Desktop front door is a centered overlay over the native desktop shell. It is shown when the local profile store has no active account or the active account has not finished onboarding. Its job is simple: welcome a person, verify a U.S. phone number, create a local account and free API key, set up the admin profile, name the first desktop, and hand over 50 free requests.

![No image shipped for this slice. The overlay is a single centered card over the desktop shell.]

## The flow

| # | Screen | What the user sees | Action |
| --- | --- | --- | --- |
| 1 | Introduction | **Welcome to AI OS Desktop** and **powered by Glaude Gode**, with a single accent mark and two buttons | **Create Your Free Account** → step 2; **Login** → login phone + OTP for an existing local account |
| 2 | Phone | **Enter a U.S. phone number** with one phone field | **Submit** → sends a real 6-digit SMS through Twilio Verify (via the existing signup Worker) and creates a local challenge |
| 3 | OTP | **Enter your verification code** with a 6-digit field; the app does not display the code | **Submit**; **Send a new code**; **Back** |
| 4 | Account created | **Congratulations, your account has been created.**, the free API key with **Copy**, and a local-preview key note | **Set Up Your Profile** → step 5 |
| 5 | Profile | **Set up your profile.** plus **First name**, **Last name**, **Email** | **Activate Profile And Login** → step 6 |
| 6 | First desktop | **Welcome to your desktop.** with the one-desktop **User 1** message and the paid-account 4-desktop statement | **CONTINUE** → step 7 |
| 7 | Free requests | **You have 50 free requests that you can submit to the AI OS.** | **TRY OPEN CHAT** completes onboarding and opens Open Chat; **AI GUIDED TOUR** and **CREATE YOUR FIRST PROJECT** show a pending-content note; **Continue to desktop** completes onboarding without opening an app |

Login reuses the phone and OTP screens with `mode: 'login'`. A verified login for a complete account resumes the desktop; an account with a complete profile but unfinished onboarding resumes at the desktop welcome step. New phone numbers cannot use Login, and an existing number cannot start a second signup. Signing in loads the profile into the AI OS Desktop with a clean desktop state and only that profile's own conversation workspace (see "Profile start state and conversation scope").

On step 7, **AI GUIDED TOUR** and **CREATE YOUR FIRST PROJECT** are intentionally not built in this slice. Clicking either shows: the content is next to be defined. The user can still reach the desktop through **TRY OPEN CHAT** or **Continue to desktop**. No tour, project wizard, or placeholder project is invented.

The first self-signup on an empty local ledger becomes the bootstrap `admin`; every later self-signup becomes a `user`. The onboarding screen no longer tells every account it is an admin. An admin can create additional users and assign roles from **User Manager**.

## What is durable

- **Profile ledger** — DSH storage domain `aios_profiles`, persisted at `storages/aios_profiles.json` under the DSH home directory on this host. Single document:
  - `version: 1`
  - `revision`: increments on each saved change
  - `activeAccountId`: `null` or the active account id
  - `accounts`: the local accounts
  - `groups`: typed groups (`type: "agency" | "agents"`), each with `id`, `type`, `name`, `description`, `ownerUserId`, `createdAt`, `updatedAt`, `createdBy`
- **Account** — `id`, `role: "admin" | "user"`, `plan: "free"`, E.164 U.S. phone, `phoneVerifiedAt`, local preview `apiKey`, first/last name, email, `profileComplete`, `desktops: [{ id: "desktop-1", name: "User 1" }]`, timestamps (`createdAt`, `updatedAt`, `activatedAt`, `onboardedAt`), `createdBy` (`"self-signup"` or the creating admin's account id), `disabled`, `pendingInvite`, optional `webProfile: { createdAt, createdBy }`, `memberships: [{ groupId, role: "owner" | "admin" | "customer", status: "active" | "suspended", joinedAt, invitedBy }]`, and the optional `workspaceId` + `workspacePath` of the account's own DSH workspace. A workspace id may not be shared by two accounts. Group membership group ids must exist; the created group owner must remain an active owner. The ledger must contain at least one `admin`; the active account must be complete and not disabled.
- **Derived limits** — `requestLimit` is 50 and `maxDesktops` is 1 for Free; Paid derives `maxDesktops` 4. The client cannot submit a plan, limit, or API key; role is set only at first signup or by an active admin through `create_user` / `set_user_role`. The validator enforces the plan rules, the at-least-one-admin invariant, and rejects duplicate ids, phones, or workspace ids. Paid is still only a plan model; the local-preview web profile does not enforce a Paid entitlement.
- **Active session** — `activeAccountId` is the local signed-in state for the owner-only DSH route. There is no cross-device session or cookie auth in this slice.
- **OTP challenge** — in memory only: challenge id, phone, purpose, attempt count, and expiry. The Host does not generate, return, or store a code; it calls the local Identity MCP server's verification tools, which delegate to the existing signup Worker and Twilio Verify. The Identity MCP server allows 3 successful SMS starts per phone per 15 minutes. The Host allows 5 local failed attempts on a challenge and uses the Worker `expiresIn` (600 s) for expiry. A Host reload invalidates outstanding challenges; use Login or **Send a new code** after a reload.
- **Setup token** — in memory only, issued after OTP verification and required for `activate_profile`. A Host reload mid-signup drops it; the user can use Login to resume a complete or incomplete local account.

## Host API

Owner-only route through `ctx.connection.fetch.register`:

`GET /api/aios-profile` (also `HEAD`) returns the profile snapshot:

- `preview: true`, `version`, `revision`
- `smsConfigured: true`
- `verification: { provider: "twilio-verify", configured, route: "https://glaude-harness-signup.sparkling-sky-bb67.workers.dev" }`
- `gateway: { provider: "cloudflare-ai-gateway", connected: false, note }`
- `account`: the active public account, including the local preview key and derived limits, or `null`
- `activeAccountId`: the active local account id, or `null`
- `canManageAccounts`: `true` only while an active account with role `admin` exists
- `accounts`: when `canManageAccounts` is true, every local ledger account mapped through `publicProfileAccount` (including each local preview key, role, `createdBy`, `disabled`, `pendingInvite`, `webProfile`, and `phoneVerifiedAt`); otherwise `[]`
- `roles`: `["admin", "user"]`
- `hasAccounts`: whether Login can find a local account
- `plans`: Free (50 requests, 1 desktop) and Paid (4 desktops, not available in this slice)

`POST /api/aios-profile` accepts:

| Action | Fields | Result |
| --- | --- | --- |
| `send_otp` | `mode` (`signup`/`login`), `phone` | Calls the Identity MCP tool `identity_verify_start` over loopback MCP; that tool calls the Worker `/api/verify/start` with `{ channel: "sms", destination: "+1..." }`. On success returns `challengeId`, `formattedPhone`, `expiresAt`, `expiresInSeconds`, `delivery: "sms"`, `smsSent: true`; **no code is returned**. |
| `verify_otp` | `challengeId`, `code` | Calls the Identity MCP tool `identity_verify_check`; that tool calls the Worker `/api/verify/check` with the phone and code, and Twilio Verify must approve. For signup: creates a phone-verified pending account, returns `setupToken`, `apiKey`, `next: "profile"`. For login: activates a complete account and returns `desktop` or `welcome`. |
| `activate_profile` | `setupToken`, `firstName`, `lastName`, `email` | Validates contact fields, sets `profileComplete`, activates the account, returns `next: "welcome"` |
| `update_profile` | `firstName`, `lastName`, `email` | Updates the active account's contact details |
| `complete` | — | Sets `onboardedAt` for the active account so the front door closes |
| `ensure_workspace` | — | For the active account, creates the workspace checkout at `<repo>/.agents/worktrees/<accountId>` in the self-ignoring DSH worktree pool, resolves or creates a DSH workspace through `ctx.workspaceRegistry`, and stores `workspaceId` + `workspacePath` on the account. Idempotent: returns the existing values when already set. 401 without an active account; 503 when the DSH workspace service is unavailable. |
| `logout` | — | Clears `activeAccountId`; the front door returns at the introduction/Login |
| `reset` | `confirm: "reset"` | **Active admin only** (non-admin is refused with 403 and no reset control is rendered for a regular user). Clears local preview accounts, active state, challenges and the setup token. This is a local test/owner action; it does not touch Cloudflare. |
| `create_user` | `firstName`, `lastName`, `email`, `phone`, `role` (`admin` or `user`) | Admin only. Creates a pending local account with that role and records `createdBy` as the active admin. Phone is not trusted as verified; the user verifies it with a Login OTP. |
| `set_user_role` | `accountId`, `role` (`admin` or `user`) | Admin only. Promotes or demotes another user. The signed-in admin cannot change their own role, and the ledger refuses a document with no admin. |
| `set_user_disabled` | `accountId`, `disabled` | Admin only. Disables or re-enables another user. The signed-in admin cannot disable the account they are using. Disabled users cannot start or complete Login OTP. |
| `create_web_profile` | `accountId` | Admin only. Creates the per-account web-profile marker for a phone-verified user. It shares the same account, key, role, plan, and contacts; it is idempotent and does not provision a separate DSH host. |
| `create_group` | `type` (`agency` or `agents`), `name`, optional `description` | Admin only. Creates a typed group and makes the active admin its owner (`ownerUserId`, active owner membership). Names are unique case-insensitively. |
| `set_group_member` | `groupId`, `accountId`, `role` (`owner`, `admin`, or `customer`), `status` (`active` or `suspended`) | Admin only. Adds or updates one group membership. The group owner must remain an active owner; the last active owner cannot be demoted or suspended. |
| `remove_group_member` | `groupId`, `accountId` | Admin only. Removes a membership. The group owner cannot be removed, and the last active owner is protected. |
| `delete_group` | `groupId` | Admin only, local preview. Deletes the group record and its memberships; this action is not in the hosted account-service contract. |

Bad phone numbers, names, emails, codes, expired or exhausted challenges, missing accounts, stale setup tokens, missing reset confirmation, and missing active accounts produce 400/401/404/429 errors with a message the UI displays. Each response is a JSON object; the desktop shows a "Profile unavailable" overlay with Retry if the route cannot be read.

## Profile manager

The **Profile** app opens from the right Menu (`Profile`), from the footer user chip, or by voice (`open profile`). It is a built-in, options-only window with the same chat + content split as other content windows. It shows:

- avatar initial, full name, Role (`Admin`), and plan (`Free plan`)
- phone and email
- **Edit contact details** (First name, Last name, Email → **Save changes**) using `update_profile`
- **Free API key** with **Reveal/Hide** and **Copy key**
- **Plan**: Free plan and `50 free requests included`, with the explicit note that gateway metering is not connected in this local preview and Cloudflare AI Gateway is the intended upstream
- **Desktops**: User 1 as Active, with the Free/Paid desktop note
- **Sign out** → `logout`; closes open desktop windows and returns to the front door
- **Reset local onboarding** → confirmation; clears local preview accounts and keys, returns to the front door; Cloudflare is unchanged

The footer user chip and the Menu header now use the active profile's first name/initial and Admin/Free line instead of the old static "Jason" chip. A toast or stale chip cannot grant any authority; the Host validates every mutation and keeps the ledger.

### User Manager (admin)

The **Admin** drawer includes **User Manager**, available only to an active `admin` account. Regular `user` accounts do not receive the Admin drawer or the Watchdog footer control, and the Host refuses every management action with 403. Each user card shows the display name, primary contact (phone and email), unique platform ID (`usr_…`), role, plan, profile completeness, pending-phone-verification and disabled states, local preview API key (masked to the fixed prefix plus bullets until **Reveal key**, with **Copy key**), creation and phone-verification times, creator (`createdBy`), web-profile status, last update, and whether the DSH workspace is provisioned. The active account is marked. Search filters by name, contact, phone, email, or ID.

Admins can:

- **New user** — create a pending local account with a first name, last name, email, U.S. phone, and role (`user` by default, or `admin`). The new account records the active admin as `createdBy` and remains pending until the user chooses **Login** on the front door, verifies the phone by OTP, and finishes their profile.
- **Make admin / Make user** — change another account's role. The signed-in admin cannot change their own role, and the ledger requires at least one admin.
- **Disable / Enable** — block or restore another account. Disabled accounts cannot start or complete Login OTP. The signed-in admin cannot disable their own account.
- **Create web profile** — create the per-account web-profile marker for a phone-verified user. It is idempotent.

The first self-signup on an empty ledger bootstraps as `admin`; every later self-signup becomes `user`. A local admin-created user is also `user` unless the admin explicitly chooses `admin`. Existing pre-change accounts keep their stored legacy `admin` role. There is no delete action in this slice.

#### Groups (typed: Agency and Agents)

User Manager also manages local **typed groups**. **New group** creates either an **Agency** (`type: "agency"`) or **Agents** (`type: "agents"`) group and makes the active admin its owner. Each group row shows its type, description, and members with their group role; an admin can delete a local group. On each user card, admins can add that user to a group (default role `customer`), change the membership role to **owner**, **admin**, or **customer**, or remove the membership. Group roles are membership labels (`owner`, `admin`, `customer`) with the owner-preservation rule enforced, but in this local preview **only a global account `admin` can manage groups**; group roles do not grant separate desktop permissions. The hosted account-service enforces group owner/admin authority separately. The group creator is the owner and must stay an active (not disabled) owner. These memberships are local to this desktop preview and do not replace the hosted `aios-account-service` authority or create cross-device invitations. The hosted account-service implementation of Agency groups (built/deployed under the T-800 security hold) remains the cross-device authority; linking the local desktop ledger to it is still separate work.

The view is labeled **local preview accounts**, not a hosted SaaS tenant directory. The API key is the local preview key (`aios_preview_…`); it is not a hosted platform credential and is not connected to a hosted billing or identity service. The Host returns no all-account list when no account is active and returns no directory to a non-admin user. Role separation here is enforced in the Host profile route and the client surfaces; it is not OS or process isolation, and all local profiles still share the host DSH process (see Isolation boundary below).

## One desktop on Free

The active profile's plan drives the desktop switcher. A Free account has exactly one desktop, named **User 1** from `account.desktops[0].name`. Its tab, aria-label and title show that name. The add-desktop (+) control is disabled and its title says paid accounts can set up to 4 desktops. The Desktops overview shows the one-desktop note. `addDesktop` and voice "add desktop" also respect `maxDesktops`, so the UI, the voice command, and the Host ledger agree. A Paid account model supports up to four named desktops, but Paid is not purchasable or activatable in this slice. Switching or adding desktops is not persisted beyond the account's default desktop list yet.

## Profile start state and conversation scope

Signing in is meant to feel like entering that person's own desktop, not the host owner's DSH session. What a profile starts with is now defined in code:

- **Opens in the AI OS Desktop.** On client load, if `GET /api/aios-profile` reports an active local account, the plugin selects the AI OS Desktop panel (`ctx.layout.selectPanel("aios-desktop-native")`). With no active account, the DSH shell is left as-is.
- **No inherited windows or chat target.** Whenever the active account id changes (sign-in, logout, profile switch), the desktop resets its windows, focused window, chat target, drawers, voice panel/minimize/prompt, app-dock visibility and display mode to the desktop home. A new sign-in cannot land in an Open Chat window that was showing another profile's session.
- **Each profile gets its own DSH workspace.** The first time an onboarded profile is active without a workspace, the desktop posts `ensure_workspace`. The Host creates the workspace checkout at `<repo>/.agents/worktrees/<accountId>` — the DSH worktree pool, which is self-ignoring (`<pool>/.gitignore` contains `*`, and the repository `.gitignore` also excludes `.agents/worktrees/`) — and resolves or creates a DSH workspace there, then stores `workspaceId` and `workspacePath` on the account. DSH profiles, sessions, storages and plugin caches remain under `$DSH_HOME` (`~/.dsh`); only the workspace checkout lives in the repository worktree pool. The action is idempotent and serialized.
- **In the DSH host app, conversations are scoped to the active host workspace.** Open Chat, the Browser/Canvas split chat, the voice panel, the Agents list and the voice "chat" check build their session list from the DSH workspace that holds the main-view session (`retainedBy.mainView > 0` in `sessions.list`; membership is the `sessionIds` list in that workspace's `ctx.workspaces.list` item). This runtime's session summary has no `workspaceId` field, so membership — not a summary property — is the scope. They never list another profile's or another workspace's sessions. If the host workspace cannot be resolved, the lists stay empty with fail-closed copy and there is no New conversation control. The local profile's own workspace (`ensure_workspace`) is used as the scope only when no host `workspaces.list` exists (standalone preview).
- **New conversation starts in the active workspace.** The composer's New conversation chip and the empty state call `ctx.uiWorkspace.connectWorkspace(activeWorkspaceId)` to reuse a blank session or create one in that workspace. With a workspace and no sessions the empty state is "No conversations in this workspace yet." A failure to set up the workspace is shown as an error, not hidden.
- **Chat composer matches the native window.** Chat panes render one centered rounded composer card (round attach control, session chip, New conversation chip, round Send/Stop) instead of a boxed textarea strip above the desktop footer. DSH's native access/permission selector, model selector and mic are session-scoped native `conversation.input.*` slot controls owned by other DSH plugins; they cannot be mounted from the AI OS panel and are not faked.
- **Native sidebar is collapsed on start.** When the desktop opens, the plugin measures the main column; if the native DSH sidebar is expanded (main left offset >= 120px) it calls `ctx.layout.toggleSidebar()`. DSH's own Ctrl+B shortcut still reopens it. This is a start-state convenience, not security.

### Isolation boundary (important)

Local profiles are records inside **one** DSH desktop process owned by the host OS user. The workspace/session scope and the collapsed sidebar keep the desktop from presenting the host's workspace conversations, but they are **not** a security boundary: the same DSH process still owns the host's files, tools, credentials, plugins, native DSH panels and the sidebar if reopened. Anyone using a local profile is using the host's Harness installation. Reset local onboarding clears local accounts/keys but does not delete DSH workspaces, sessions or files. Real separation between people needs separate DSH profiles/processes or separate OS accounts.

### Web profiles (local preview surface)

An account can be given a **web profile** from User Manager. This is a browser-oriented surface inside the same local preview, not a separate DSH host yet. It **shares the same account bundle**: account ID, local preview API key, role, plan, contacts, desktops, and workspace. Creating it does not create a second account or second key, and does not change the role or plan.

The account opens it from **Profile → Profiles → Open web profile** or from the right-side **Menu**. While the web profile is active:

- **Included:** Open Chat, Canvas, Project Manager, Profile, User Manager (admin only), Memory, Developer API, Design Settings, Starter App, Hold to Speak (browser microphone), and web-safe registered apps such as Will Run.
- **Excluded desktop-only items:** **Browser** (native DSH Desktop webview/capture), **Video Reviewer** (host desktop recording via ffmpeg), **Deliverables** (native file actions), and **Watchdog** (host device/credential/connection administration). Their tiles, menu entries, drawer entries, and footer controls are hidden, and a **Web profile** banner states the exclusions. **Return to desktop profile** or the Menu item switches back.

**Boundary:** this local-preview web profile is an app-surface filter and shared-account marker inside the existing DSH Web client. It does **not** provision a separate DSH web profile/process, separate sessions/workspaces/storage, hosted authentication, or a public URL. The earlier Paid entitlement direction for a separately hosted web profile is still not enforced or implemented: in this local preview any phone-verified account can be given the web surface. A production web profile still needs a separate host, real session auth, entitlement enforcement, and a per-profile plugin enable list.

## Live SMS verification and the local-preview boundary

Phone verification is now **live by SMS**. The existing **`glaude-harness-signup`** Worker (Cloudflare account Jason@hetibank.com, workers.dev URL below) already holds the Twilio Verify credentials in Cloudflare Secrets Store. The onboarding Host does not call the Worker directly: it calls a local authenticated loopback **Identity MCP server** (`identity`) through the MCP protocol, and that MCP server calls the Worker's public verification routes over HTTPS. The person creating an AI OS account does **not** need a Cloudflare account, and the desktop never receives the Twilio credentials.

### Identity MCP server (local structured layer)

- **Server name / transport:** `identity`; Streamable HTTP on `127.0.0.1` with a random per-start bearer token; registered with DSH through `ctx.mcpManager.register` so agents see it too. It is not a public endpoint.
- **Tools:** `identity_verify_start` `{ phone }` → normalizes the U.S. phone, throttles, calls the Worker start route, returns `{ ok, phone, formattedPhone, provider: "twilio-verify", transport: "identity-mcp", smsSent, expiresInSeconds }` — never a code. `identity_verify_check` `{ phone, code }` → checks the code through the Worker and returns `{ ok, verified }` or `{ ok: false, status, error }`. DSH agents address them as `mcp__identity__identity_verify_start` and `mcp__identity__identity_verify_check`.
- **Host client:** `createIdentityMcpVerifier` calls the server's `tools/call` JSON-RPC endpoint; `createProfilesRuntime` uses that verifier for `send_otp` / `verify_otp`. There is no direct Worker client in the Host/profile runtime; `lib/verification.js` is used only by the Identity MCP tools to reach the Worker.
- **Throttle and privacy:** the Identity MCP server allows 3 successful starts per phone per 15 minutes (in memory, reset on Host restart); failed sends do not consume a slot. Neither the MCP server nor the Host generates, returns, or stores the verification code. Agents should only verify numbers the user owns or explicitly asked to verify; the tools are visible to agents subject to Watchdog permission policy. The Worker's own SMS path has no D1 start-rate check, so production still needs server-side throttling/abuse protection on the public Worker; the local MCP throttle is not a public rate limit.

### SMS verification route (existing Worker)

- **Base URL:** `https://glaude-harness-signup.sparkling-sky-bb67.workers.dev` (override with `AIOS_VERIFY_BASE_URL`; only an `https:` URL without credentials is accepted).
- **Send:** `POST /api/verify/start` with JSON `{ "channel": "sms", "destination": "+1XXXXXXXXXX" }` → on success `{ "ok": true, "channel": "sms", "expiresIn": 600 }`.
- **Check:** `POST /api/verify/check` with JSON `{ "channel": "sms", "destination": "+1XXXXXXXXXX", "code": "123456" }` → on approval `{ "ok": true, "channel": "sms", "verified": true }`.
- **Credentials:** the Worker's Secrets Store bindings are `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID`; the code uses Twilio Verify `Verifications` and `VerificationCheck`. No secret value is read, returned, or stored by this bundle.
- **No local OTP:** the Host keeps only challenge metadata (id, phone, purpose, attempts, expiry). It never generates/returns a code, and the UI shows no code. Twilio Verify performs the real check through the Identity MCP server. The Worker's own SMS path has no D1 start-rate check; abuse protection relies on Twilio Verify's controls plus the local Identity MCP throttle, so the public Worker still needs server-side throttling/abuse protection before a public launch.
- **Route findings (2026-12-28):** `HEAD /` returned 200; `POST /api/verify/start` with an invalid destination returned 400 `{"ok":false,"error":"Use an international number, e.g. +15550100100."}` and with an invalid channel returned 400 `{"ok":false,"error":"Choose email or text."}`. No SMS was sent during probing. A real SMS delivery + code check requires a real phone number with owner consent; it has **not** been performed by this bundle yet.

### What remains local preview

- **Local preview key**: keys start with `aios_preview_` and never enter Cloudflare. They are clearly labelled as not connected to Cloudflare AI Gateway. Step 4 shows the key (required by "obtain a free API key"); the Profile app masks it until Reveal or Copy.
- **50 requests is an entitlement shown, not enforced**: no gateway call is intercepted, counted, capped, or billed in this slice. The session's native DSH chat still uses the DSH provider configured in the Harness profile. There is no local 429 at the 51st request and no paid upgrade flow.
- **Local accounts / session**: the verified-phone account still lives in the local `aios_profiles` ledger, and `activeAccountId` is a local DSH-owner convenience, not a signed public session. Phone verification proves control of the number through Twilio Verify, but it does not by itself make the account/key service public or durable across devices.
- **The key is not the verified-phone account's server-side credential**: a production account service must bind the verified phone to the issued customer key, enforce the 50-request count, and gate paid access.

### What Cloudflare AI Gateway actually provides

Checked against the official Cloudflare documentation and a read-only account inspection on 2026-12-28:

- **Authentication is Cloudflare API tokens.** New gateways require authentication. A gateway token is an account API token scoped to `AI Gateway Run` on one gateway (`Individual AI Gateway Run`) or account-wide; REST calls pass `Authorization`, provider-native calls pass `cf-aig-authorization`. It is a Cloudflare account/gateway credential, not a per-end-user API key and not something to hand to every customer.
- **Usage attribution is metadata.** Requests can carry `cf-aig-metadata` with up to 10 entries and 12 KB total (strings, numbers, booleans), for example `{"customer_id":"cust_8421"}`. The gateway logs, analytics and policies can split or filter by that metadata.
- **Caps are policies.** Cloudflare's docs state policies (replacing deprecated spend limits) evaluate identity/country/metadata/model/provider, can allow, block (`403`), or apply spend limits (`429` when exhausted), and the first policy turns on enforcement so unmatched requests are rejected. Policy changes can take up to 15 minutes to propagate; budgets can be exceeded slightly because cost is recorded after completion; cached responses skip spend caps and record zero cost; up to 100 policies per gateway. Cloudflare notes the "first policy" behavior and cap semantics in its docs; a per-customer `customer_id` bucket needs a broad allow/cap policy for all expected traffic.
- **No customer invoice generator.** AI Gateway meters usage; the business bills from exported cost data (GraphQL, Logpush/R2). It does not mint end-user keys or charge the customer's card.
- **Existing gateway inspection (read-only; may change).** The GlaudeGode (Governance) account has an authenticated `default` gateway with logging on, 120 requests per 60 seconds, cache TTL 300 s, and postpaid Workers AI billing. The Jason@hetibank.com account also has an authenticated `default` gateway. The owner reports the Governance default uses Unified Billing (wholesale); the gateway-side update below covers multi-provider routing, traffic, metadata and the missing policies/custom costs. This bundle did not change any gateway, token, policy, or alias.

Links:

- [AI Gateway authentication](https://developers.cloudflare.com/ai-gateway/configuration/authentication/)
- [REST API](https://developers.cloudflare.com/ai-gateway/usage/rest-api/)
- [Custom metadata](https://developers.cloudflare.com/ai-gateway/observability/custom-metadata/)
- [Policies](https://developers.cloudflare.com/ai-gateway/features/policies/)
- [Spend limits (deprecated) and migration](https://developers.cloudflare.com/ai-gateway/features/spend-limits/)

### Gateway state reported for `default` (owner-supplied snapshot, 2026-12-28)

The owner relayed this update from the gateway side. It is recorded here as the billing logic for the onboarding; this bundle did not independently re-query the traffic or change anything on the gateway.

| Area | Reported state | What it means for the front door |
| --- | --- | --- |
| Traffic | 5,003 requests to `@cf/deepseek-ai/deepseek-v4.1-flash-1017` and 366 to the `-1214` variant in the last 7 days, all Workers AI, about **$16.90** recorded. Latest request that day at 09:59 UTC returned 200. 35 calls to `llama-3.3-70b-instruct-fp8-fast`. Qwen had zero requests. | DeepSeek V4 Flash is the live model path; Qwen and a smaller-worker tier are not wired. The requests are still DSH-side; they are not yet made with a customer's app key. |
| Model aliases / dynamic routes | None | Model selection is hardcoded in the harness, not in the gateway. There is no gateway-side fallback if DeepSeek is unhealthy and no `custom/experts` or `custom/workers` pool yet. A future alias/dynamic route would let the harness call one stable name. |
| Policies | None | No per-customer budgets, no model allow/block. Nothing stops one customer from consuming the budget. |
| Provider keys | None; Unified Billing (wholesale) is on | Workers AI bills to the Cloudflare account. This is the resale shape; adding BYOK would instead use stored provider keys and could set `byok_only` to prevent Unified Billing fallback. |
| Custom domains / Access | None | No Access-protected endpoint and no verified caller identity (`cf.user_id` is absent). Per-customer identity must come from metadata for now. |
| Live metadata | `user: jason@hetibank.com`, `source: chat`, `gadgetId`, `chatId`, `cf.session_id` | The reported live traffic attributes to a single identity. There is no `customer_id` key, so usage cannot be split per onboarding customer until the harness sends one in `cf-aig-metadata`. |
| Custom costs | None | The recorded $16.90 is workers AI list cost, not a sell price; no margin is recorded. `cf-aig-custom-cost` overrides public model pricing per request (per input/output/cache-read/cache-write token) so recorded cost can equal the sell rate. Cache hits always record cost 0. |

The gateway's own logic, as documented above: it **meters and attributes** usage per request and enforces caps, but it does not issue end-customer API keys, create customer invoices, or charge a customer's card. The business bills from exported per-customer cost data (GraphQL, with 32-day ranges in the last 62 days, and/or Logpush into R2 or a warehouse to avoid aggregate sampling). A per-customer policy can cap spend using a `customer_id` metadata actor bucket, but the exact 50-free-request gate still needs an account service counter; a policy is a budget/rate control, not a free-trial counter.

Input tokens in the reported workload are around 120k–150k per request and rising within a session, while output is around 200–1,500 tokens, so input is the dominant cost. The reported Qwen tier (`@cf/qwen/qwen3.8-27b` for closed-loop, low-reasoning workers) is the proposed lever, not a current fact. Creating `custom/experts` (DeepSeek V4 Flash) and `custom/workers` (Qwen with DeepSeek as fallback), or creating the first per-customer policy, would be a separate owner-approved gateway change and is not done in this slice.

### What is still needed for the real 50-request gate

1. **Account/key service** — for example a Cloudflare Worker with D1 (and a rate-limit KV/DO) that owns customer records, hashed API keys, the 50-request counter, and returns a 402/403 or an upgrade prompt at request 51. It calls AI Gateway with the **server-side** Cloudflare gateway token (or a binding) and never exposes that token to the browser.
2. **Per-customer attribution** — attach `cf-aig-metadata: {"customer_id": ...}` on every upstream call and, if needed, a per-customer policy or `customer_id` actor bucket on the gateway. A request counter in the Worker/D1 is still needed for the exact 50 free requests; gateway spend/rate policies are budget/rate controls, not a free-trial counter.
3. **SMS is live; server-side binding and abuse controls remain** — the Identity MCP server -> existing signup Worker -> Twilio Verify path sends/checks the SMS OTP. For a public front door, bind the verified phone to the customer account/key server-side and add robust throttling, duplicate handling, enumeration protection, and audit in that service; the desktop's local MCP throttle is not a public rate limit.
4. **Billing/upgrade path** — a checkout and plan webhook that flips `plan` to paid, unlocks up to 4 desktops, and wires the customer key to gateway access.
5. **Session auth** — a real signed session/cookie or token for the public front door. The current active account is a local DSH-owner convenience only.

None of the account-service, metering, paid-upgrade, or public-session items are claimed as done in this slice.

## Limits and notes

- The front door is a browser/desktop UI over a local Host route; it does not create a DSH CLI profile. DSH's own `--profile` system selects a boot configuration (plugins/settings) at launch; the product-level user profile here is separate and stored in `aios_profiles`. That is why local profiles share the host DSH process and are not isolated from each other. The web profile implemented here is a shared-account app-surface filter inside the same process, not a separate DSH web profile/host; that separate-host path is still not implemented.
- Local OTP challenge metadata and setup tokens are in memory and vanish on plugin reload; SMS codes are checked by Twilio Verify. Use Login or **Send a new code** after a reload.
- The local reset is offered only as an onboarding-replay convenience and is explicitly confirmed; it erases preview accounts/keys on this host.
- The key is stored as plain local preview text in the profile store so the owner can copy it. A production key must be stored hashed in the account service and shown once.
- One desktop is active for Free; switching or adding desktops is not persisted beyond the account's default list.
- AI Guided Tour and Create Your First Project are intentionally pending.
