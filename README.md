# AI OS Desktop (Native)

A native DeepSeek Harness Web Client bundle that adds an AI OS desktop environment, a developer app registry, the AI OS design system from the supplied template, the preserved original developer specification, and the native DSH developer API specifications.

The installed profile already had two earlier AI OS Desktop plugins. This bundle is distinct (`@local/dsh-aios-desktop-native`, sidebar id `aios-desktop-native`) and does not disable or edit them.

## Use it

1. Install this folder as a local DSH bundle.
2. Open **AI OS Desktop (Native)** in the left sidebar, or open the right-Sidebar Start options and choose **AI OS Desktop**. It opens full-canvas in the main column; there is no overlay.
3. Use the labelled app menu on the desktop, or the topbar **Hide app menu / Show app menu** control to dock it away and restore it.
4. The home desktop shows only the primary work apps. All apps open **full-canvas above the persistent footer**, not as partial floating windows; the desktop topbar and virtual-desktop strip hide while an app is open, and the app title bar's close or minimize control returns to the home shell:
   - **Open Chat** — native DSH chat with tabs for **Chat**, **Trajectory**, **Statistics**, **Reasoning**, and **Container**. Trajectory and Statistics read the installed DSH `uiConversation` targets for the selected session; Trajectory groups events into collapsible per-step rows, and Statistics shows each step as a collapsed summary row that expands to its full metrics, tools, and answer. **Reasoning** is a supervision surface with per-step detail. The top card keeps the live-agent session state (role, activity, last tool, goal, current thinking) with **Pause** / **Steer** controls; beneath it a **Thinking steps** panel reads the same native `trajectory` target as Trajectory and shows the selected session's own reasoning one step at a time (`Turn T · Step S`) with **Back** / **Forward** buttons and a step counter, live while the agent thinks. Each step's reasoning offers **Summary** / **Preview** / **Raw** rendering modes, and the step panel's default openness and mode follow DSH's own work-details setting (`ui-chat` `transcriptView`: compact/standard → collapsed + Summary; detailed/verbose → expanded + Preview). The stored-summary and historian Analyze-reasoning cards were removed. **Open Chat is a full-height side overlay** (not a floating window): docked on the left or right of the desktop (`aios.chat-overlay.side.v1` page preference with a dock-side toggle in the overlay header), 100 % height above the footer, with the desktop/app content shifting so the overlay never covers the main content. Its brand header holds the Open Chat icon + title, the five views as a standalone pill options menu (Chat / Trajectory / Statistics / Reasoning / Container), the dock-side toggle and close; the Chat view is the chat thread with the large native-DeepSeek-style composer at the bottom of the overlay, and the other views are the Trajectory, Statistics, Reasoning and Container panels. Every chat container — Open Chat overlay, Chat + Browser, Chat + Canvas, every content-split window, Player chat, the compact Voice chat panel and the sidecar desktop — is rendered by one reusable chat component (`ChatSurface` + `ChatComposer` + one transcript renderer), so no spot is hand-built. The transcript is modern and flat: assistant replies are plain full-width markdown (14px/1.62 rhythm, 18px between messages), only user messages get one soft right-aligned borderless bubble, there are no per-message role labels or boxes, and split windows are flat panes separated by a single hairline instead of nested cards. The reasoning view is flat and text-first (hairline separators and spacing like the native DSH chat, no nested bounding boxes). Decisions: [docs/decisions/2026-12-29-open-chat-overlay-placement.md](docs/decisions/2026-12-29-open-chat-overlay-placement.md), [docs/decisions/2026-12-29-open-chat-reasoning-surface.md](docs/decisions/2026-12-29-open-chat-reasoning-surface.md). **Container** starts directly with data — a quiet **Refresh** only, no title, session line or explainer copy — in four sections **Workspace / Repo / DataSource / Publishing**: Workspace is the session's DSH workspace and directory; Repo is the workspace's Git remote/branch with an option to pin a **docs repo** beside it; DataSource lists the existing DSH MCP connections; Publishing shows GitHub and Cloudflare provider status, credentials (Set/Not set, never values), and the recorded destination or Cloudflare MCP connection. Pinning a docs repo stores it in the DSH `aios_chat_container` storage domain and attaches it to future session prompts as the authoritative docs source of truth. Chat replies render formatted markdown (bold, lists, inline and fenced code, links, headings, quotes, tables) instead of raw markup.
   - **Browser** — native DSH chat beside a real Chromium browser view inside DSH Desktop (a sandboxed iframe fallback is used in the plain web client). The address bar accepts bare domains and adds `https://` (`http://` for localhost); invalid or non-http(s) addresses show an inline error.
   - **Canvas** — native DSH chat beside editable notes, code, and preview tabs.
   - **Project Manager** — opens on **“What do you want to see?”** with three large buttons: **Projects**, **Goals**, **Telemetry**. Each shows only its data with a **Back** control.
   - **Video Reviewer** — records a UI/code review with ffmpeg, plays the recording, extracts a contact sheet and frames, and saves findings with `seconds | note` timings to the Watchdog review ledger. See [docs/VIDEO_REVIEWER.md](docs/VIDEO_REVIEWER.md).
5. **Content windows are split with chat.** **Open Chat**, **Browser**, and **Canvas** render their own chat pane; **API Specs & Developer Guide**, **Design Settings**, **Deliverables**, **Starter App**, **Memory**, **Watchdog**, **User Manager**, **Project Manager**, **Video Reviewer**, and **Profile** open as a chat + content split: the native DSH chat pane (session dropdown, transcript, composer) sits on the left and the app content scrolls in its own pane on the right, so you can discuss what you are looking at. The split uses the same shrink-safe flex containment as Browser, so it stays inside the canvas with or without the Voice chat panel open.
6. **All settings and developer tools live under one Admin/Options drawer** (**Menu** → **Admin controls**, admins only): **Design Settings**, **API Specs & Developer Guide**, **Deliverables**, **Starter App**, **Memory**, **Watchdog**, and **User Manager** (admin only). Each drawer item has its own icon; they are no longer individual home icons. The right-side **Menu** drawer lists **Profile**, **Open Chat**, **Browser**, **Canvas**, **Project Manager**, and **Video Reviewer**, each with an icon, plus **Admin controls** for admins. **Light/Dark** appears once, as the footer toggle next to **Menu**; the Menu drawer does not repeat it.
7. The home shell includes the AI OS orb and a **slim footer**: an empty left spacer (no bottom-left icons), a compact **Chat** launcher pill in the centre (the Open Chat icon + label; opens/toggles the full-height Open Chat overlay and is active while it is open — it replaces the old Hold-to-Speak centre button), and **Light/Dark**, **Menu** and the active profile chip (avatar initial, name, Admin/Free plan; opens **Profile**) on the right. There is no chat input in the footer. The old bottom-left **Admin / Chat / Memory / Watchdog** icons are gone: **Open Chat** and the work apps live in the **Menu** drawer, and **Admin controls** in that drawer opens the Admin drawer with Design Settings, API Specs, Deliverables, Starter App, Memory, Watchdog and User Manager. All open inside the desktop.
8. Use the topbar switcher for **Desktop**, **Desktops** (virtual desktops), and **Chat agents**. Selecting an agent opens its session in the **Browser** app.
9. **Chat composer, voice and commands.** Every chat container has one large native-DeepSeek-style composer at the bottom of its conversation (auto-growing message box "Message the native DSH session…", `+` image attach with preview, session selector, **New conversation**, **Stop** while the session runs, round accent **Send**; **Enter** sends, **Shift+Enter** adds a line). The Open Chat overlay's composer also carries the hold-to-speak mic: holding it records from the microphone and transcribes through the installed DSH speech Remote (the DeepSeek recognizer when it is the ready selected provider); release to send. Voice prompts open a **docked Voice chat side panel on the left** (not a floating overlay); the desktop/app canvas shifts to the right beside it, and the transcript queues into that panel's native DSH session with spoken replies. Spoken and typed desktop commands are handled locally:
   - `open chat`, `open memory`, `open watchdog`, `open design`, `open chat and browser`, `open chat and canvas`, `open project manager and telemetry`, `open video reviewer`, `open profile`, `open deliverables`, `open starter app`
   - `hide app menu`, `show app menu`, `open admin`, `open menu`, `close drawer`
   - `go to desktop 2`, `next desktop`, `previous desktop`, `add desktop`, `show desktop`
   - `close window`, `minimize window`, `maximize window`, `restore window`
   - `light mode`, `dark mode`, `make it dark`
   - `send …`, `ask …`, or any ordinary sentence goes to the Voice chat side panel
10. **Fast voice mode:** voice prompts to the selected DSH chat are wrapped with an internal instruction to reply in one or two short spoken sentences, plain text only, without markdown/lists/tools unless explicitly needed. The wrapper is stripped from the visible transcript. Before TTS, the reply is normalized and limited to its first two sentences (max 600 characters), so DeepSeek TTS and playback start much sooner. The full DSH agent session remains available for complex work.
11. **Spoken replies:** when an assistant reply finishes for a voice prompt, the desktop sends the fast-voice speech text to the existing AI OS Shell TTS endpoint (`POST /aios-shell/api/tts`, which uses DeepSeek TTS when configured) and plays the returned audio through a standard HTML audio element. Typed chat replies, existing history, and voice command acknowledgements are not auto-spoken. Pressing PTT interrupts current playback. The Voice chat panel stays compact: its header has the chat dropdown plus icon-only **Mute/Unmute**, **Speak last reply** (next to Mute), **minimize**, and **close** controls; its body shows the native DSH chat transcript in compact bubbles without role labels or extra status chrome, auto-scrolled to the newest message with a soft fade at the top and bottom scroll edges so older bubbles ease out instead of hard-clipping under the header. The animated voice visual appears only when the selected chat has no messages yet. Internal `<system-reminder>` blocks are filtered out of chat text in all panes, and the compact voice panel keeps the typed composer hidden.
12. **Compact top chrome:** the home topbar shows only the brand mark, an icon-only app-menu toggle, and icon-only **Desktop / Desktops / Chat agents** controls. The virtual-desktop strip uses compact tabs labelled from the active profile (on Free, a single **User 1** tab) plus `+`; on Free the `+` is disabled with the paid 4-desktop note.
13. **Quiet chat headers:** the chat pane headers in **Browser**, **Canvas**, and the content-window splits show only the chat dropdown; the `Native DSH session` title, `Session` label, and Running/Idle status text are removed.
14. **Chat keeps working while an agent is running + browser screenshots:** the desktop chat composer shows **Stop** and **Send** together; **Send** queues the message through `session.prompt(parts, 'queue')` instead of being replaced by Stop. Chat bubbles render formatted markdown (bold, lists, inline and fenced code, links, headings, quotes, tables) instead of showing raw markup. The Browser pane uses the DSH Desktop native browser bridge (`dshDesktop.browser` lease + guarded `<webview>`), so sites that block iframes (for example GitHub) load normally. **Screenshot** captures the visible browser pane and attaches a preview above the chat composer; the next message sends it as an image attachment. Screen capture needs DSH Desktop on Windows with the Harness window in front.

Project Lab's old Start-page card was removed from the project-office guide registration; the native Project Lab tab type and its features remain intact. A pre-edit backup lives at `backups/project-office-client.pre-aios-guide-edit.js` in this workspace.

The official side-chat package adds native right-Sidebar side conversations:

```sh
dsh plugin --profile desktop add @deepseek-ai/dsh-client-ui-sidechat@0.4.0-rc.1
```

It is installed in this profile and contributes `/side`, the **Side conversation** card, and `Ctrl+Alt+S`.

## Video Reviewer

**Video Reviewer** is a built-in desktop app and callable plugin for recording a UI or code review, keeping the recording, and saving its findings with the moments that prove them. It works for code review in the shell/composer view, browser review, and desktop/UI review. Saved reviews can be edited or deleted from the app; the reviewer is recorded as `owner` (app/API) or `desktop-agent` (tool), and deleting a review keeps the recording file.

The design rationale is documented in [docs/VIDEO_REVIEWER.md](docs/VIDEO_REVIEWER.md): an owner review should not depend on explaining a problem in prose after the fact. The owner or an agent can record the real surface, save findings (optionally timed as `seconds | note`), and store the review in the Watchdog review ledger (`aios_video_reviews`). An agent can later verify each finding against the recording and frames, so the review is the continuing source of truth and there is no human-to-agent explanation gap.

Agents call the `video_reviewer` tool; the app and owner API expose the same actions. See [VIDEO_REVIEWER.md](docs/VIDEO_REVIEWER.md) for the actions, record shape, storage, Watchdog **Reviews** section, and limits.

## Onboarding and profiles

The front door is a centered overlay on the AI OS Desktop shell. It walks a new person through: **Welcome to AI OS Desktop — powered by Glaude Gode** with **Create Your Free Account** / **Login**; a U.S. phone number; a 6-digit OTP; **Congratulations, your account has been created.** with a free API key and **Set Up Your Profile**; admin **First name / Last name / Email** with **Activate Profile And Login**; **Welcome to your desktop** naming the single **User 1** desktop with **CONTINUE**; and the **50 free requests** landing with **TRY OPEN CHAT**, **AI GUIDED TOUR**, and **CREATE YOUR FIRST PROJECT**.

**AI GUIDED TOUR** and **CREATE YOUR FIRST PROJECT** content is intentionally not designed or built in this slice. Clicking either shows a pending-content note; **TRY OPEN CHAT** opens Open Chat, and **Continue to desktop** completes onboarding.

Profiles are durable in DSH storage domain `aios_profiles` behind the owner-only `/api/aios-profile` route (validation in `lib/profiles.js`). A Free profile has one desktop, named from `account.desktops` as **User 1**; the add-desktop controls and voice command enforce the plan maximum (Free 1, Paid up to 4, Paid not yet available). The **Profile** manager opens from the right Menu, the footer user chip, or `open profile`; it shows contact details (editable), the free key (Reveal/Hide/Copy), plan, desktops, **Sign out**, and a confirmed **Reset local onboarding** (local preview data only; Cloudflare is unchanged). Full step, API, data-shape, and boundary documentation is in [docs/ONBOARDING.md](docs/ONBOARDING.md).

**User Manager** replaces the earlier read-only directory. Only an active `admin` can open it from the Admin drawer or call its management actions; regular `user` accounts do not receive the Admin drawer or Watchdog footer control. Each card shows name, primary contact phone/email, unique `usr_…` platform ID, role, plan, profile completeness, pending-verification and disabled states, local preview key (masked to the fixed prefix plus bullets until Reveal key), creation/phone-verified/last-updated times, creator (`createdBy`), web-profile status, and workspace status. Admins can create a pending local user (role `user` by default, or `admin`) with first/last name, email, and U.S. phone; the user verifies by Login OTP and finishes their profile. Admins can promote/demote other users and disable/enable them, but cannot change or disable the account they are signed in with; the ledger requires at least one admin. The first self-signup is `admin`; every later self-signup is `user`. This is local preview role enforcement in the profile route and UI, not OS/process isolation or hosted tenant auth.

**Web profile** is a shared-account surface created from User Manager for a phone-verified user. It shares the same account ID, local preview API key, role, plan, contacts, desktops, and workspace. It runs only the browser-safe apps: Open Chat, Canvas, Project Manager, Profile, User Manager (admin), Memory, Developer API, Design Settings, Starter App, registered web-safe apps such as Will Run, and Hold to Speak. Desktop-only items hidden in this surface are **Browser** (native DSH Desktop webview/capture), **Video Reviewer** (host desktop recording), **Deliverables** (native file actions), and **Watchdog** (host device/credential/connection administration). A banner lists the exclusions and offers **Return to desktop profile**. This is a local-preview app-surface filter, not a separately hosted DSH web profile/process, and does not enforce the earlier Paid direction.

**Groups** in User Manager are typed, not flat labels. **New group** creates an Agency or Agents group and makes the active admin its owner. Users can belong to multiple groups; each membership carries role `owner`, `admin`, or `customer` and status `active` or `suspended`. The group creator remains an active owner, can be co-owned, and the last active owner cannot be demoted, suspended, or removed. The group row lists members and roles. Local-preview group deletion removes the group and its memberships; the hosted account-service does not expose group delete. Group memberships here are local to this desktop preview and are not a substitute for the hosted Agency authority or cross-device invitations.

**Profile start state.** Signing in loads the profile into the AI OS Desktop with a fresh desktop state (no inherited windows or chat session). In the DSH host app, Open Chat, Browser/Canvas chat, the voice panel and the Agents list follow the **active DSH workspace** — the workspace holding the main-view session — so the desktop opens on the workspace the owner is actually in, never another profile's or another workspace's sessions; **New conversation** creates or reuses a session in that active workspace. Each profile still gets its own DSH workspace via `ensure_workspace` (`workspaceId` / `workspacePath` stored on the account), used as the scope fallback only when no host workspace list exists (standalone local preview). Chat panes render one centered native-style composer card (round attach control, session chip, New conversation chip, round Send/Stop); DSH's native access/model selectors and mic are session-scoped native slot controls that cannot be mounted from the AI OS panel and are not faked. The native DSH sidebar is collapsed when the desktop opens (Ctrl+B reopens it). This is a conversation-scope guard inside one host DSH process, not OS-level isolation: local profiles still share the host's tools, files, credentials and native DSH panels. A local-preview **web profile** now shares the same account and filters out desktop-only apps; it is not a separate DSH host. Status note only — not scope authority. A fully isolated web profile (separate DSH web profile/host with its own sessions) remains the documented paid direction and is not implemented in this bundle.

**Live SMS; local account/key preview.** Phone verification now sends a real SMS through Twilio Verify via the existing Glaude Gode `glaude-harness-signup` Worker (`https://glaude-harness-signup.sparkling-sky-bb67.workers.dev`). The Worker holds `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` in Cloudflare Secrets Store, so the person signing up does not need a Cloudflare account. The onboarding Host does **not** call the Worker directly: this bundle runs a local authenticated loopback **Identity MCP server** (`identity`) exposing `identity_verify_start` and `identity_verify_check`; the Host calls those MCP tools and agents can use the same server as `mcp__identity__identity_verify_start` / `mcp__identity__identity_verify_check`. No OTP code is generated, returned, or stored by the Host or MCP server; the Identity MCP server throttles 3 successful starts per phone per 15 minutes. The free key is still a local `aios_preview_` key and is not a Cloudflare AI Gateway token. The 50-request entitlement is displayed but not metered or enforced, no paid upgrade path is connected, and onboarding accounts remain local to this device. A live product still needs an account/key service (for example a Cloudflare Worker + D1) that owns customer keys, the exact 50-request counter, the 429/upgrade gate, paid billing, and server-side verification/abuse binding. Cloudflare AI Gateway provides authentication, usage attribution and policy enforcement, not customer keys or customer invoices.

### Cloudflare AI Gateway (what the onboarding will connect to)

Owner-supplied gateway update recorded 2026-12-28 (plus a read-only config snapshot taken by this bundle; it did not change any gateway, token, policy, or alias):

- **default** is live for Workers AI, overwhelmingly DeepSeek V4.1 Flash (`@cf/deepseek-ai/deepseek-v4.1-flash-1017` and `-1214`), with 35 recent calls to `llama-3.3-70b-instruct-fp8-fast`; Qwen is unused.
- **No model aliases or dynamic routes:** model choice is hardcoded in the harness, so there is no gateway-side fallback or expert/worker tier routing yet.
- **No policies, no provider keys, Unified Billing (wholesale) is on:** Workers AI bills to the Cloudflare account; there is no per-customer budget/model gate yet.
- **No custom domains / Access**, so there is no verified caller identity at an Access-protected gateway endpoint.
- **No customer identifier in metadata:** current metadata is internal (`user: jason@hetibank.com`, `source: chat`, `gadgetId`, `chatId`, `cf.session_id`); usage attributes to one identity, so per-customer splits are not possible until the harness sends `customer_id` in `cf-aig-metadata`.
- **No custom costs:** the recorded ~$16.90 is Workers AI list cost, not a sell price and not margin. `cf-aig-custom-cost` (per-token input/output/cache rates) is how a sell rate would be recorded; cache hits record zero cost.
- **Billing model:** policies can cap per `customer_id` (metadata actor bucket); Cloudflare does not invoice end customers. Bill from exported metered data (GraphQL rollups or Logpush → R2/warehouse). A cap breach is 429; the first policy turns on enforcement so a broad allow/cap must cover expected traffic; budgets can be slightly overshot; policy changes can take up to 15 minutes; cached responses skip caps.
- **Still required for the 50-free-request gate:** an app-owned account service that issues per-customer keys, counts requests exactly, stops at 50 and offers paid; the harness must send `customer_id` metadata; and a paid webhook must flip the plan/desktop limit. The local preview key and 50-request display do not do any of that.

See [docs/ONBOARDING.md](docs/ONBOARDING.md) for the full gateway logic and next-step checklist.

## Users, Groups and Agency

Current implementation status only. Approved scope: see users-groups-agency-plan.md (approved 2026-12-28, decisions 9.1–9.12). Agency groups are approved; this bundle currently does not implement them.

**Authority reference:** [plans/users-groups-agency-plan.md](plans/users-groups-agency-plan.md) is the owner-approved decision record — **approved by Jason on 2026-12-28**, Option B staged, decisions 9.1–9.4, 9.5B, 9.6–9.12. Agency is a membership container and share principal; the roadmap is hosted account service → desktop Groups → share-to-group. The hosted `aios-account-service` carries Agency groups, memberships, roles and invitations, and is under the T-800 security hold / not accepted per its release record.

**Claim rule:** [docs/STATUS_AND_SCOPE_RULE.md](docs/STATUS_AND_SCOPE_RULE.md). A negative scope/status claim is valid only with a citation to the owner-approved decision record, or it is labeled a status note and cannot be used to infer scope.

**Local-preview prototype (not the approved hosted Agency capability):** the desktop User Manager manages typed local group records **Agency** (`type: "agency"`) and **Agents** (`type: "agents"`) with owner/admin/customer membership roles and owner preservation. These records live in `aios_profiles.json` on this host. They do not implement the approved Agency authority: there is no hosted membership sync, cross-device invitation delivery, share-to-group, or agent tools. See [docs/USERS_AND_GROUPS.md](docs/USERS_AND_GROUPS.md) and [docs/ONBOARDING.md](docs/ONBOARDING.md).

## Turn a plugin into an app

Any DSH Client plugin can inject `aiosDesktopApps` and register a tile:

```js
ctx.effect(() => ctx.aiosDesktopApps.register({
  id: 'my-canvas-app',
  title: 'My canvas app',
  description: 'Chat + my canvas component',
  tone: 'success',
  glyph: 'files',
  launch: {
    kind: 'window',
    defaultSize: { w: 820, h: 560 },
    render: ({ t, design, close, openApp, openPanel }) => <MyCanvasApp />,
  },
}), 'my-canvas-app.tile')
```

Four launch kinds are supported:

- **window** — render your React component inside an AI OS desktop window. This is the in-desktop launch kind used by the built-ins and the bundled starter app.
- **companion** — open your React component in a native right-Sidebar companion tab beside the desktop.
- **panel** — open an existing plugin-owned DSH main panel.
- **action** — run a plugin callback.

See [`docs/APP_DEVELOPER_GUIDE.md`](docs/APP_DEVELOPER_GUIDE.md), [`spec/desktop-shell-api.json`](spec/desktop-shell-api.json), and the copyable [`examples/hello-desktop-app/`](examples/hello-desktop-app/).

## Build a game plugin

**Start here:** [Game creation for AI OS Desktop — project summary](docs/GAME_PROJECT_SUMMARY.md) — what we are doing, what exists, what is verified, and the next step.

The first AI OS game slice is a native DSH Client plugin using the `window` launch kind, so the desktop provides the native Chat Assistant beside the game. Follow [docs/runbooks/aios-game-creation.md](docs/runbooks/aios-game-creation.md). The validated offline reference is [examples/pulsegrid/](examples/pulsegrid/README.md) with its optional, **not deployed**, Worker in [services/pulsegrid-service/](services/pulsegrid-service/README.md); the research index (engines, Roblox reality, MCP servers, plugin contract) is [research/game-creation/README.md](research/game-creation/README.md), and the independent review of the pasted Unity 6 WheelieCity runbook is [docs/reviews/unity-wheeliecity-runbook-review.md](docs/reviews/unity-wheeliecity-runbook-review.md).

**Will Run** is the 3D example: [examples/will-run/](examples/will-run/README.md) wraps the self-contained Three.js country-club cash run in a sandboxed iframe app. Its source was extracted from the owner's uploaded HTML, gameplay is tested, and the graphics/UI work is documented in [examples/will-run/docs/GRAPHICS.md](examples/will-run/docs/GRAPHICS.md) — procedural sky, reflections, textures, shadows, rider contrast, HUD polish, a live 3D start screen with a local leaderboard, full-screen play, phone mode, a larger custom tile icon, and an AI OS Desktop **Player Mode** game-first App screen with Play / Learn / Build, a User menu, a top-right Share menu (share game or high score), a one-click Chat side card (closed by default) and the interactive Will Run lesson built in. It is **installed and enabled in the live DSH desktop profile as `@local/dsh-will-run`**, local-only (no Worker), and the uploads remain untouched.

**AI OS Desktop surfaces:** the plugin opens in the **right sidecar beside your main conversation** when that sidebar is expanded (the right-sidebar "AI OS Desktop (Native)" Start card mounts it in place; startup prefers the expanded sidecar). The left-sidebar **AI OS Desktop (Native)** entry still opens the full-canvas desktop in the main panel, and the sidecar desktop has an explicit **Expand** control. See [docs/ai-os-desktop-ui-flow.md](docs/ai-os-desktop-ui-flow.md) and [docs/APP_DEVELOPER_GUIDE.md](docs/APP_DEVELOPER_GUIDE.md).

Run the reference tests offline with `npm run game:test` (also part of `npm run check`). Live visual verification and Cloudflare deployment are separate owner-gated steps; the Pulsegrid reference plugin has not been installed and the Worker has not been deployed. The P-28 WheelieCity project remains killed and is not revived by this runbook.

## Native features

- Sidebar entry and keyed main panel through `sidebar.panellist` and `main`.
- Full-canvas view in the main column, available from the left sidebar and the right-Sidebar Start options. No `shell.overlay` entry is registered or launched.
- Native navigation and session actions through `ctx.layout`, `ctx.uiWorkspace`, and `ctx.sessions`.
- **Native chat inside the desktop:** `Browser` and `Canvas` use `ctx.sessions.retain` and the session binding's event window, `prompt`, and `cancel`. They do not implement a second chat backend.
- **App menu docking:** the left desktop app menu can be hidden and restored from the topbar. The bottom home shell remains available.
- **In-desktop data apps:** Project Manager reads `/project-office/state` and `/token-monitor/usage`; Memory reads `/project-office/state`.
- **Watchdog — menu-first device security + governance:** Watchdog opens on **“What do you want to check?”** with eight large menu buttons: **Protections**, **Activity**, **Identity**, **Vault**, **Connections**, **Permissions**, **Agents**, and **Reviews**. Each button shows only an icon and its main title. Selecting one opens only that section with a **Back** control; the other sections stay off screen. Protections, Activity, and Identity contain real read-only checks from the Windows host via `GET /aios-watchdog/security` (antivirus, firewall, disk encryption, screen lock, updates, remote-control apps, detections, failed sign-ins, new services, system-process integrity, listening ports, UAC, Remote Desktop, Guest/Administrator, local accounts). **Vault** is the owner secret vault: Cloudflare, GitHub and Findings connection refs plus owner-added secret names, Set/Not-set status, masked previews for built-ins, and a password-masked entry form; values go straight to the Host credential store and are never returned (only secret names are remembered in the browser). **Connections** is the staging workspace for MCP connections: add a streamable-http URL (optional Vault token ref) or a stdio command, **Save staged** to keep it off and unregistered, **Save & enable** or later **Enable** to register it through DSH's MCP manager, **Stage** to withdraw it, or **Remove**. Staged definitions live in the DSH storage domain `aios_watchdog_connections` and enabled connections are restored when the Host starts; token values stay in Vault and are referenced only by name. The connection form can save a new Vault secret inline for the token ref (password-masked value, cleared after success) through the existing owner credential route. OAuth MCP connections are not available in the installed DSH runtime (`mcp-manager` 0.2.2-rc.5 has no OAuth config); the form states this and offers only no-auth or Vault token. The section also shows Watchdog provider connections (Cloudflare, GitHub, Findings, Runner, Approvals) with On/Off and credential Set/Not-set status, and MCP status with server state and tool count; the `watchdog` MCP server runs through the DSH MCP manager with 7 `mcp__watchdog__*` tools. **Permissions** is the per-agent policy editor: choose the Default for new agents or a live agent, Allow only selected or Block selected, tick MCP connections and non-MCP tools, then Save or Reset. The Host enforces the stored policy at tool dispatch with `ctx.tools.guard` (tool body does not run on denial) in the DSH storage domain `aios_watchdog_policy`. **Agents** shows pending access requests with Approve/Hold/Deny, the live agent roster, and the existing governance view (`watchdog.mode`, `enabled`, `signals`, recent `events`). A single posture pill sits beside the title; **Auto-watch** rechecks device status every 30 seconds while open. Administrator-only checks show as **Unverified**, never guessed. The device route is GET-only and read-only; connection and permission changes use owner-only connection-bridge routes (`/api/aios-watchdog/connections` and `/api/aios-watchdog/permissions`) that update only the staged connection registry and the tool policy. No background watcher, automatic remediation, or automatic takeover is enabled. App subtitles, drawer descriptions, browser helper copy, and Watchdog explanatory notes are removed; details are short and actionable only. Full capability inventory and roadmap: `docs/WATCHDOG.md`.
- Right-Sidebar app companion tabs remain available through `ctx.sidebarRightTabs` and `ctx.sidebarRight.openTab`.
- The desktop shell has no shadow-root application, model route, or parallel persistence store. The Host half adds three read-only routes on the existing DSH web server (Watchdog security checks, Watchdog credential metadata, and browser-pane screenshot capture) and two owner-only connection-bridge Fetch routes (`/api/aios-watchdog/connections` and `/api/aios-watchdog/permissions`) for staged connections and per-agent policy. It opens the DSH storage domains `aios_watchdog_connections` and `aios_watchdog_policy`, registers enabled staged connections with the DSH MCP manager, and installs a `ctx.tools.guard` for agent permissions. It also registers a loopback-only, bearer-protected `watchdog` MCP server through the running DSH MCP manager; the MCP endpoint is not exposed through the DSH web server. The Browser pane uses a guarded native `<webview>` through the DSH Desktop browser bridge, falling back to a sandboxed `<iframe>` only in web clients without that bridge.

## AI OS design system

The desktop uses the template's own AI OS design system from [`uiShellTokens.ts`](docs/reference/ai-os-ui-shell/uiShellTokens.ts) with its own light and dark modes and six presets. It is **not** the DSH `--dsw-alias-*` theme system.

The variables are scoped to `.aiosn-root` and never rewrite the DSH document theme. The **Design Settings** window includes:

- Light/Dark switch, six theme presets, accent swatches, glass opacity/blur, radius, font pairing, type scale, ambient motion.
- Three style sheets: Opaque Glass, High Contrast, Compact Ops.
- Verbosity, white space, and action-cap ergonomics.
- A 43-token inspector across eight categories.
- W3C Design Tokens JSON and scoped CSS export.

Design preferences are saved locally under `aios_native_shell_design_v1`.

## Developer specs and deliverables

- [`docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md`](docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md) — the original AI OS UI Shell developer specification, copied verbatim from the supplied zip.
- [`docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md`](docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md) — the original **Copy Full Spec** markdown from `uiShellSpec.ts`.
- [`docs/reference/ai-os-ui-shell/`](docs/reference/ai-os-ui-shell/) — original `uiShellSpec.ts`, `uiShellTokens.ts`, governance types, spec view, design settings, and theme engine sources.
- [`spec/developer-ui-action-manifest.schema.json`](spec/developer-ui-action-manifest.schema.json) — JSON Schema derived from the original `DeveloperUIActionManifest` interface.
- [`spec/developer-ui-action-manifests.sample.json`](spec/developer-ui-action-manifests.sample.json) — the four original sample manifests.
- [`docs/DEVELOPER_API.md`](docs/DEVELOPER_API.md) — implementation and integration guide.
- [`docs/UI_DELIVERABLES_INTEGRATION.md`](docs/UI_DELIVERABLES_INTEGRATION.md) — native `ui-deliverables` contract.
- [`spec/desktop-shell-api.json`](spec/desktop-shell-api.json) — machine-readable contract for DSH `0.4.0-rc.1`.
- [`spec/desktop-app-manifest.schema.json`](spec/desktop-app-manifest.schema.json) — app descriptor schema.

The Developer API window's **Developer Spec** tab renders the preserved specification, sample manifests, and source markdown. The **Shell API** tab documents the active DSH-native `aiosDesktopApps` extension contract; the original UI Action manifest model is preserved as the reference UI Shell contract.

The shipped `@deepseek-ai/dsh-client-ui-deliverables` package owns delivery cards, changed-files cards, right-Sidebar review, native open/reveal routes, and clickable file mentions. This desktop explains and links to that behavior without reimplementing it.

## Security & structure

- **Approved structure and credentials:** [`docs/APPLICATION_STRUCTURE.md`](docs/APPLICATION_STRUCTURE.md) is the structure contract (approved root, layout, repository-relative path resolution, relocation and review-scope rules). Cloudflare deployment parameters come from [`settings/cloudflare.json`](settings/cloudflare.json). Credentials come **only** from the DSH Host credential service / owner-only Vault **by reference** (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) — never from a host secret/parameter file; the owner enters values in the secure Host window.
- **Audits and security hold:** [`docs/audits/security-structure-audit-2026-12-29.md`](docs/audits/security-structure-audit-2026-12-29.md) and [`docs/audits/watchdog-capability-audit-2026-12-29.md`](docs/audits/watchdog-capability-audit-2026-12-29.md). The Agency Foundation Phase 1 delivery (T-792) is under a security hold (T-800) pending remediation and independent verification; remediation is in progress and the owner still must configure the vault and enter the credential refs.
- **Review-gate items:** **SEC-007** (credential source is the vault/credential seam; no secret-file reads; owner entry; least privilege and revocation), **SEC-008** (stray secret/parameter files swept into the vault and retired; `.gitignore` baseline), **REP-016** (application path structure and parameter source defined; artifacts use relative/config references, not absolute host paths), **REP-017** (out-of-tree files relocated, not symlinked/junctioned; deployment tooling, skills and config are in review scope). The audit procedure is the `critical-security-audit` skill; the approved Cloudflare route is the `cloudflare-deploy-access` skill.
- **Checks:** `npm run security:check` (`node scripts/security-structure-check.mjs`) reports absolute host paths, secret-file references, credential-file reads and in-repo secret-like files; the blocking `--gate` mode is wired into `npm run check` (`npm run security:gate`), with owner/host-only items (vault initialization, profile link relocation) reported separately for owner action. `npm run plan:check` enforces the manifest schema including the structure, credential and deployment-access blocks. Secrets live in the vault/credential seam, never in the tree; the root `.gitignore` keeps environment/token/credential files out of version control.

## Check

```powershell
# from the repository root (resolved from platform config; no literal host path)
npm test
npm run check
```

### Reference cache prerequisite for `npm run check`

`npm run check` runs two byte-verified evidence checks that need local state outside the repository:

- `node scripts/verify-baseline-manifest.mjs` (`npm run baseline:verify`) verifies `research/aios-plugin-distribution/baseline-tree-manifest.json` — all 424 paths and SHA-256 hashes against raw git blobs at its declared `gitHead` (currently `4944dbf`), plus the distinct historical 417 capture. It fails closed on any hash, path, count, or historical-capture mismatch.
- `npm run reference:verify` (`node scripts/reference-cache.mjs --verify`) verifies the reference-only pins from the local reference cache. The cache lives outside the workspace and is not stored in this repository.

`npm run check` therefore requires `AIOS_REFERENCE_CACHE` to point at the local reference cache root (or run `node scripts/reference-cache.mjs --verify --cache-root <outside-workspace-dir>` directly). Without it, the check fails with `REFERENCE-CACHE-ROOT-REQUIRED`, which names `--cache-root` / `AIOS_REFERENCE_CACHE` and refers to `research/aios-plugin-distribution/pinned/reference-source-pins.md`. A fresh clone must either materialize the cache or expect that clear failure; the cache is the local materialization, while the tracked evidence of what was verified is:

- [`research/aios-plugin-distribution/reference-baseline-manifest.json`](research/aios-plugin-distribution/reference-baseline-manifest.json) — frozen repo → commit → tree hash → retrievedAt → cache-directory convention, plus append-only `pinHistory` (old and new commit/tree hashes for each deliberate `--re-pin`).
- [`research/aios-plugin-distribution/reference-cache-verification.json`](research/aios-plugin-distribution/reference-cache-verification.json) — computed `verified: true` report for every reference pin.
- [`research/aios-plugin-distribution/pinned/reference-source-pins.md`](research/aios-plugin-distribution/pinned/reference-source-pins.md) — cache roots are supplied at runtime; no host absolute path is committed.

Fresh-clone materialization: `node scripts/reference-cache.mjs --sync --cache-root <outside-workspace-dir>` adopts existing clean checkouts or fetches missing pins from the frozen baseline without auto-fetching existing ones; `--re-pin` is deliberate and records old/new hashes. The cache is large (cloudflare-docs alone is >1 GB even shallow), so a full working checkout is not embedded in git.

The AI OS plugin inventory additionally requires `--reference-cache <root>` (or `AIOS_REFERENCE_CACHE`); a static `status: VERIFIED` is not accepted. Without the cache root, reference pins become `reference-unverified` and `--require-complete` exits non-zero. The six primary bundle sources are **not** cache-pinned: the audit records their current HEAD, branch or detached state, and dirty state as an explicit point-in-time working-tree snapshot (`snapshot.kind = point-in-time-working-tree-scan`, `primarySourcesPinnedInReferenceCache = false`).

## Plugin packaging gate (local only)

The AI OS plugin-distribution Phase 1 gate is repository-local and never installs, publishes, deploys, or migrates bundles:

```sh
npm run plugins:gate
npm run plugins:inventory
npm run plugins:registry
npm run plugins:test
```

- `node scripts/bundle-manifest-gate.mjs --all` validates the root bundle and three examples. Local mode passes `@local`/private packages with a non-publishable warning. `--publish` remains blocked until owner identity, licence and source decisions are recorded.
- `node scripts/plugin-inventory.mjs --scan` writes deterministic inventory evidence. Primary sources are read-only point-in-time working-tree scans; reference-only pins require `AIOS_REFERENCE_CACHE` and computed cache verification.
- `node scripts/plugin-registry-check.mjs --self-test` validates built-in format-1 fixtures; `--index <file> --bundles <dir>` validates a real index and package parity.
- `npm run plugins:test` runs the plugin gate, inventory, registry, ledger and integration acceptance tests.

The gate boundary and new paths are recorded in [`docs/APPLICATION_STRUCTURE.md`](docs/APPLICATION_STRUCTURE.md).

## Limits

- Open apps, their minimize state, and virtual desktops are client UI state; reload resets them. Design preferences persist locally.
- The app registry lives in the current Web Client. It is not a cross-device service.
- Companion tabs receive the component and AI OS theme variables inside the right Sidebar; they are not sandboxed.
- **Voice requirements:** the first hold may show the browser's microphone permission prompt; that prompt can interrupt the hold, so press and hold again after allowing. Voice requires a ready speech provider. With the DeepSeek recognizer that means a DeepSeek account sign-in or API key; if no provider is ready, the orb shows the reason instead of recording. Browser capture is encoded to 16 kHz mono PCM16 WAV in memory and sent to the configured speech provider for transcription. This bundle does not persist audio; only the resulting transcript is used for the command or queued chat message.
- **Voice control scope:** desktop commands are the explicit local set listed above. Other speech is sent to the DSH chat session, where the agent's own tools and permissions apply; it does not grant the agent arbitrary control over desktop windows.
- **Spoken replies require** the active `@local/dsh-aios-shell-studio` plugin and its configured DeepSeek TTS credentials. If that endpoint is unavailable, the transcript and text reply still work and the orb reports the TTS error.
- Native side-chat forks require an existing DSH conversation with a started turn, as enforced by the official side-chat plugin.
- Project Lab remains owned by its existing plugin. This bundle does not modify Project Lab; the Project Manager app reads the existing project-office state instead.
