# 02 — Current AI OS UI capability inventory & feature map to DSH

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Task:** task-17 (`aios-ui-map`) · **Date:** 2026-12-31
**Owner direction (G-210 / T-887, as relayed by lead):** "Deepseek has a shell and UI components, we should extract the library and components and then modify the features to map to the capabilities of the current UI we have and then diff the components to determine a plan to merge the AI OS into the forked Deepseek UI repo."
**Machine-readable companion:** [`aios-current-ui-capabilities.json`](./aios-current-ui-capabilities.json) (26 surfaces, 15 subsystems, 13 DSH-native reuse rows, 33 feature-map rows, 15 duplicate candidates, 12 unique capabilities, 5 risks, 11 merge implications).
**Evidence labels:** **VERIFIED** = read in current source/spec/pinned README at the cited location; **INFERRED** = derived, not executed; **UNKNOWN** = not established.

**Sources inspected (static only; no browser/runtime session):**

| Root | What was read |
|---|---|
| `<workspace>` (this repo, `@local/dsh-aios-desktop-native`, `master` @ `e453a00`) | `client.js` (15,256 lines / 959,771 B), `index.js` (4,218 lines / 218,767 B), `spec/desktop-shell-api.json`, `package.json`, `docs/DEVELOPER_API.md`, `docs/ai-os-desktop-ui-flow.md`, `docs/WATCHDOG.md`, `locale/`, `examples/` |
| `<ai-os-shell>` (separate plugin `@local/dsh-aios-shell-studio`) | `docs/DETAIL.md`, `README.md`, `REVIEW.md`, `package.json`, `src/plugin/entry.tsx`, `src/App.tsx`, `src/index.css`, `src/components/*`, `client.js` (generated bundle) |
| `<ai-os-bundle>` | `APP-UI-CONTRACT.md`, `UI-CONVERSATION.md`, `DELIVERABLES.md`, `PINNED-CAPABILITIES.md`, `FOCUS.md`, `capabilities/pins.json` |
| `<ai-os-bundle>/repos/deepseek-harness/packages/client/*` | Pinned 0.4.0-rc.1 READMEs: ui-conversation, ui-chat, ui-trajectory, ui-session-panel, ui-layout, ui-theme, ui-slots, ui-react, ui-deliverables, ui-attachment, ui-reference, ui-subagent, ui-jobs, ui-agent-team, ui-sidebar, ui-sidebar-right, ui-sidebar-documentpreview, ui-sidebar-browser, ui-code-viewer, ui-primitives, ui-commands, ui-shortcuts, ui-approval, ui-user-questions, ui-secret-mask, ui-goal, ui-plan, ui-dockkit, ui-workspace, ui-plugin-manager |

---

## 1. Headline findings

1. **AI OS Desktop is one 960 KB client file** (`client.js`, 200 top-level definitions, 650 `.aiosn-*` selectors, 2,171 CSS lines) that registers exactly **two root slots** (`sidebar.panellist` + `main`, `client.js:15193-15209`) and **two right-Sidebar tab kinds** (`client.js:15141-15191`). Everything else is custom chrome drawn inside the `main` panel. **VERIFIED**
2. **The app list is 13 built-in `APPS` + 1 self-registered `starter-app` = 14** (`client.js:2182-2196`, `15126-15137`). Home tiles = 6; options-only = 7 built-ins; `starter-app` is Admin-drawer only. The spec's `builtInIdsReserved`/`builtInWindows` list only 12 and **omit `platform-accounts`** — a spec/code drift (DRIFT-01). **VERIFIED**
3. **The chat transport is native DSH; the chat UI is not.** `ChatSurface` uses `ctx.sessions.retain(...facets:{conversation:true})`, `binding.eventSource`, `binding.session.prompt/cancel`, `ctx.uiConversation.binding(...).target('trajectory'|'stats')` (`client.js:8255-8295, 8324-8354, 8426-8430, 8302-8303, 3864-3871`), yet renders its own `ChatThread` + `ChatComposer` + `FormattedChatText` (a 296-line markdown parser) and never renders a DSH conversation slot. **VERIFIED**
4. **Shipped DSH capabilities are therefore invisible inside AIOS chat:** `renderSlot` is absent from `client.js`; `conversation.view`, `uiConversation.views/events`, `conversation.composer` do not appear; the only `conversation.chat.turnTail` mentions are English dictionary strings (`client.js:1886, 1954, 2097`). `ui-deliverables`, `ui-attachment`, `ui-approval`, `ui-user-questions`, `ui-reference` are not mounted in AIOS chats. **VERIFIED**
5. **`AI-OS-SHELL` Studio is a second live "AI OS Desktop" shell**, not a module of this plugin: plugin `@local/dsh-aios-shell-studio`, panel `aios-shell-studio` order 34, own 677 KB generated bundle, shadow-root Tailwind/CSS, own `--aios-*` tokens, Clear Voice/Developer Lab/Marketplace/PM/governance. Only cross-link found: Desktop calls `POST /aios-shell/api/tts` (`client.js:13642`). **VERIFIED**
6. **One component is orphaned:** `NativeActionsApp` (`client.js:7767-7838`) renders only for window id `actions` (`14092`), which no app opens; it is the only caller of `native.openConversation/openPlugins/pickDirectory/startSession` (`7801, 7805, 7776, 7797`). **VERIFIED** (dead code INFERRED)
7. **No "watched-connect overlay" exists under that name** in any inspected tree (DRIFT-07). Treated as **UNKNOWN**.

---

## 2. Capability inventory — apps (VERIFIED from `client.js` APPS + render dispatch)

| App id | Name (type) | Entry / window behaviour | Capabilities (condensed) | Data / route | DSH today |
|---|---|---|---|---|---|
| `open-chat` | Open Chat (**overlay**, not window) | home tile, footer Chat pill, Menu, voice, `openApp/openWindow` special-case `13355-13359, 13403-13406` | Chat transcript + one composer; 5 pills Chat/Trajectory/Statistics/Reasoning/Container (`2205-2211`); dock left/right persisted; decision cards; hold-to-speak mic | `/api/aios-chat/decisions`, `/api/aios-chat/container`, `/project-office/agents`, `/project-office/control`, `/aios-shell/api/tts`, `/api/aios-watchdog/connections` | DSH session/`uiConversation` services only; **no** ui-chat/ui-conversation/ ui-trajectory components |
| `chat-browser` | Browser (window, own split) | home tile; chat+content split (`10136-10277`) | Address bar, go/reload/home, native `<webview>` via `dshDesktop.browser` lease (iframe fallback), Screenshot→chat attachment | `/aios-browser/capture` | `dshDesktop.browser` bridge; **not** ui-sidebar-browser/browser-use |
| `chat-canvas` | Canvas (window, own split) | home tile (`10332-10356`) | Notes/code textareas + read-only preview; local React state only (not persisted) | none | none |
| `project-manager` | Project Manager (window, chat split) | home tile (`10709-10824`) | Intent menu Projects/Goals/Telemetry + Back; project readiness, goals, spend/sessions/tokens/daily bars 7d/30d/all | `/project-office/state`, `/token-monitor/usage?period=` | none |
| `container` | Containers (window, chat split) | home tile; also Open Chat Container tab (`10373-10708`, `3569-3852`) | Container CRUD, lifecycle active/paused/closed, attach/detach session (admin-gated) and apps, repo/docs/connections, tool policy, role-scope grants, effective access | `/api/aios-containers` (owner-only), `/api/aios-chat/container`, `/api/aios-watchdog/connections` | none (Host: `container_status` tool + ContainerPolicy guard) |
| `video-reviewer` | Video Reviewer (window, chat split) | home tile (`8978-9310`) | ffmpeg gdigrab record/stop, black warning, recordings/media/contact sheet/frames, review editor (surface/verdict/findings/timings), save/update/delete with revision | `/api/aios-video-reviewer`, `/aios-video-reviewer/media` | none (agent tool `video_reviewer`) |
| `profile` | Profile (options-only window) | right Menu, footer user chip, voice (`9949-10135`) | Contact edit, API key reveal/copy, plan, desktops, desktop↔web profile switch, sign out, reset onboarding | `/api/aios-profile` | none |
| `platform-accounts` | User Manager (options-only, admin) | Admin drawer only (`9593-9948`, `14739-14745`); **missing from spec reserved list** | Accounts ledger/search, new user, role change, disable/enable, create web profile, typed groups (agency/agents) CRUD/members | `/api/aios-profile` actions | none |
| `memory` | Memory (options-only window) | Admin drawer (`10825-10863`) | Knowledge entries list (title/tags/source/date/excerpt), refresh | `/project-office/state` | none |
| `watchdog` | Watchdog (options-only, **content-first** no chat split) | Admin drawer; `2376-2378`, `14107-14122` (`10884-12763`) | 8 sections: Protections, Activity, Identity, Vault (credential metadata + pending requests), Connections (staged MCP + providers + MCP status), Permissions (per-agent allow/block + tools), Agents (owner Approve/Hold/Deny, roster, governance), Reviews (review artifacts + video reviews + owner decisions); posture, Run checks, Auto-watch 30 s | `/aios-watchdog/security`, `/aios-watchdog/credentials`, `/api/watchdog-admin/credentials`, `/api/aios-watchdog/connections`, `/api/aios-watchdog/permissions`, `/api/watchdog-admin/approvals`, `/api/watchdog-admin/sweep`, `/api/aios-review-artifacts`, `/api/aios-video-reviewer`, `/project-office/agents`, `/project-office/state` | none; custom forms (not ui-approval/ui-user-questions/DSH credential prompt) |
| `api` | API Specs & Developer Guide (options-only window) | Admin drawer (`7374-7419`, tabs `7091-7373`) | Developer spec / Shell / Deliverables / Runtime tabs; manifest samples; download | static spec constants (`2077-2160`) | documents ui-deliverables; does not embed it |
| `design` | Design Settings (options-only window) | Admin drawer (`7469-7766`) | 6 presets, dark/light, accent/contrast, glass, radius, fonts, ambient, 3 style sheets, verbosity/white-space/max-actions, 43-token table, JSON/CSS export, reset | localStorage `aios_native_shell_design_v1` | none; intentionally separate from `--dsw-*` |
| `deliverables` | Deliverables (options-only window) | Admin drawer (`7420-7468`) | Explanatory only: contract, flow, does/doesn't, try | none | docs only; `conversation.chat.turnTail` not rendered in AIOS chat |
| `starter-app` | Starter App (registered window) | Admin drawer; registered via public `aiosDesktopApps.register` (`15126-15137`, `12764-12790`) | Live registry example; snippet / API specs / back | none | none |
| `native-actions` | Native actions (**orphan**) | case at `14092`; no entry point | New session / Open conversation / Open plugins / Pick folder cards | none | would call native `ctx.layout`/`ctx.uiWorkspace` |

**External apps registered through `aiosDesktopApps` (examples, VERIFIED):** `hello-desktop-app` (launch.kind `panel`, `examples/hello-desktop-app/client.js:33-45`); `pulsegrid` (`window`, `examples/pulsegrid/src/client-ui.js:781-790`); `will-run` (`window`, `player:true`, `examples/will-run/src/plugin-ui.js:472-490`). Web-profile surface filters out `chat-browser`, `video-reviewer`, `deliverables`, `watchdog` (`client.js:2201-2202`).

## 3. Capability inventory — shell regions, overlays, separate plugin

| Surface | Type / source | Capabilities | DSH today |
|---|---|---|---|
| Desktop shell / home / stage / topbar / virtual desktops / app dock / orb / overviews | main panel `client.js:12922-14908`, `14343-14383`, `14392-14411`, `14533-14557`, `14605-14682` | Brand + dock toggle; Developer/Player switch; display desktop/desktops/agents; desktops 1-4 (Free 1, Paid model 4); 6 home tiles; orb + status; overview cards; agents list from `ctx.sessions.list` opening a session in Browser | DSH `main`/`sidebar.panellist`; no DSH desktop/launcher/orb/WM components |
| Window manager | state `12923`; `13349-13402`, `14023-14045`, `14558-14602` | z-order focus, open/restore-maximize, minimize, close, drag head, show desktop, full-canvas windows, content split vs content-only | none |
| Footer | `14829-14878` | ONE Chat launcher pill (`data-testid aios-chat-launcher`), Light/Dark, Menu, user chip (avatar/name/role); no input/mic/session select | none |
| User menu (right drawer) | `14749-14828` | Profile, web/desktop profile state, Open Chat, Browser, Canvas, Project Manager, Containers, Video Reviewer, Admin controls (admin) | none |
| Admin/Options drawer (left) | `14683-14748` | Design, API Specs, Deliverables, Starter App, Memory, Containers, Watchdog, User Manager | none |
| Voice panel (docked compact) + PTT | `14460-14491`, `13588-13915`, `4237-4502` | Hold-to-speak capture→16 kHz WAV; DSH remote speech transcribe; `VOICE_MODE` wrapper; compact transcript no composer; TTS spoken replies; mute/speak-last/minimize/close; voice command router | DSH speech Remote (STT); TTS via separate AI-OS-SHELL route; no DSH voice UI |
| Player Mode stage | `14189-14458`, `13209-13348`, `13484-13555` | Game-first stage; Play/Learn/Build; per-app pinned chat (`aios.playerchat.v1.*`); topbar user/modes/share/close; in-app fullscreen event | custom ChatSurface player variant; no DSH player equivalent |
| FrontDoor onboarding overlay | `9317-9592`, `14879-14906` | loading/error/ready gate; intro→phone→OTP→created(API key)→profile→welcome→requests; SMS via Identity MCP→Twilio Verify | none (custom modal) |
| Sidecar desktop tab | `12876-12893`, `15162-15191`, `15221-15232` | right-Sidebar tab kind `aios-desktop-option` renders DesktopPane; Expand to main panel; container-query narrow | **native**: `sidebarRightTabs.register` + `sidebar.right.pane.tab[.title]` + `ctx.sidebarRight.*` |
| Companion app tab / Project Lab | `15141-15157`, `15088-15093` | right-Sidebar tab kind `aios-companion`; Project Lab kind `project-office-projects` | **native**: same right-Sidebar extension points |
| `@local/dsh-aios-shell-studio` (separate plugin) | `<ai-os-shell>/src/plugin/entry.tsx:45-77,132-175`; `src/App.tsx:80,970-2109`; `src/index.css:22-52`; `docs/DETAIL.md` | Clear Voice shell (motion bg, PTT orb, footer Chat/PTT/Menu/User, profile modal); Workspace apps/detail, Voice/DISC/Intent settings, Crystal, Menu overlays; Developer Lab (Planner+Canvas, Developer+Browser, webview, screenshot chat); Marketplace hub + preview + consent; Project Manager overlay + `pm/*` panels; WatchdogCommandView; governance state; Gemini chat/TTS/Live; Harness default model for Developer Lab | registers its own `sidebar.panellist` + `main`; otherwise custom React/Tailwind in shadow root |

**Subsystem sizes (VERIFIED, line counts in `client.js` unless noted):** Desktop component 1,987; hand-written CSS 2,171 (bytes 171,697); icons 224; chat trio 825 (Composer 101, Thread 48, Surface 676) + markdown/FormattedChatText 296; insight panels 869 (Trajectory 61, Statistics 124, Container 284, Reasoning 343, hook 40); voice ~600; Watchdog 1,880; Video Reviewer 333; FrontDoor 276; PlatformAccounts 356; Profile 187; ContainerApp 336; ApiSpecs family 677; DesignApp 298; Browser 142 + NativeBrowserFrame 158; Canvas 25; Memory 39; ProjectManager 116; EN dictionary 1,441 lines / 1,426 keys, ZH 26 overrides. `client.js` itself: 15,256 lines / 959,771 B. `<ai-os-shell>/client.js`: 676,839 B generated bundle from 30 `src/` files (`src/pmApi.ts` 98 KB, `MarketplaceHubOverlay.tsx` 92 KB, `App.tsx` 94 KB).

---

## 4. DSH-native surfaces already reused today (VERIFIED)

- **Slots:** `sidebar.panellist` (`client.js:15193-15200`), `main` key `aios-desktop-native` (`15202-15209`), `sidebar.right.pane.tab` / `.title` for companion + sidecar (`15148-15157`, `15175-15191`).
- **Services:** `ctx.locale.register/bind` (`14950-14951`); `ctx.layout.selectPanel/toggleSidebar` (`15069-15072`, `13120`); `ctx.uiWorkspace.startSession/connectWorkspace/pickDirectory/openSession` (`15073-15087`); `ctx.sessions.list/retain` (`8255-8295`, `2386-2421`); `ctx.sidebarRight.mounted/openTab/isExpanded` + `ctx.sidebarRightTabs.register` (`15050-15058`, `15141-15191`); `ctx.uiConversation.binding(target)` (`14968-14977`, `3864-3871`, `8302-8303`); optional `configForms` `ui-chat.transcriptView` (`14979-15041`); `ctx.workspaces.list`; `ctx.remote.speech.transcribe` (`8468-8472`); `ctx.provide('aiosDesktopApps')` (`14955`).
- **Native desktop bridge:** `dshDesktop.browser` lease + `<webview>` (`client.js:8740-8969`).
- **Host extension points:** `webServer.register` (4 exact routes, `index.js:3095-3203`), `connection.fetch.register` (8 owner-only routes, `3204-3460`), `ctx.tools.register` (`video_reviewer`, `review_artifact`, `container_status`, `resource_status`; `3462-3610`), two `ctx.tools.guard` installations (`3058-3085`), `ctx.mcpManager.register` (loopback `watchdog` 7 tools + `identity` 2 tools; `3621-3800`), `ctx.storageDomain.open` (7 domains: `aios_watchdog_connections`, `aios_watchdog_policy`, `aios_chat_container`, `aios_containers`, `aios_video_reviews`, `aios_review_artifacts`, `aios_profiles`), `ctx.credentials.describe`, `ctx.workspaceRegistry` (see `docs/DEVELOPER_API.md:35`).
- **Shipped DSH plugin referenced:** `@deepseek-ai/dsh-client-ui-deliverables` 0.4.0-rc.1 + `@deepseek-ai/dsh-client-ui-sidechat` (`client.js:44-47`, `spec:uiDeliverables`); AIOS does not mount their slots in its custom chat.

---

## 5. Feature → DSH component/slot map (owner-facing capability)

Full 33-row map with sources and reasons is in the JSON (`featureMap`). Condensed view (decision candidates: `reuse-dsh`, `adapt-via-slot`, `retire-aios-duplicate`, `aios-extension`, `gap`; **no `gap` was needed**):

| AI OS capability today | DSH component / slot / extension point | Decision | Why (short) |
|---|---|---|---|
| Chat transcript `ChatThread` + markdown parser (`7998-8045`, `2613-2908`) | `ui-chat` Chat target/nodes; `ui-primitives` MarkdownText | **retire-aios-duplicate** | ui-chat renders recorded conversations, folding, streaming, attachments; AIOS clone blocks conversation slots |
| Composer `ChatComposer` (`7891-7991`) | `ui-conversation` default composer + `conversation.composer` entry + `conversation.input.activity`; `ui-attachment`; `ui-reference`; `ui-commands` | **retire-aios-duplicate** | APP-UI-CONTRACT: use default composer; no second composer/select |
| Session transport `sessions.retain`/`prompt`/`cancel` (`8255-8295`, `8346`, `8429`) | `ctx.sessions` + `ui-conversation` binding | **reuse-dsh** | Already the native path; keep |
| Trajectory tab `TrajectoryPanel` (`3368-3428`) | `ui-trajectory` tab via `conversation.view` | **retire-aios-duplicate** | DSH target reads same snapshot with ledger/timing/inspector |
| Statistics tab `StatisticsPanel` (`3429-3552`) | `ui-trajectory` timing/inspector + `ui-chat` composer dock `activity`/`usage` + pinned Inspector Statistics | **retire-aios-duplicate** | Pins: "No second Statistics tab" |
| Reasoning/thinking reader `ReasoningPanel` (`3894-4236`) | `ui-chat` reasoning previews/work-details (`conversation.chat.reasoning.*`); `ui-trajectory` | **retire-aios-duplicate** | AIOS already reads DSH's work-details preference; duplicate of ui-chat |
| Live-agent Pause/Steer (`/project-office/agents`, `/project-office/control`) | No DSH client UI found; attach via `conversation.input.activity`/header action or request extension | **aios-extension** | AIOS-unique control; needs a standard attachment point |
| Policy decision cards (`7839-7890`, `8164-8238`) | `ConversationNodeDefinition` + `conversation.chat.node` (or `ui-user-questions` card) | **aios-extension** | AIOS artifact/applyDecision is unique; render as a Chat node |
| Open Chat 5-pill overlay (`10278-10330`) | `conversation.view` targets (ui-chat/ui-trajectory + AIOS views); `ui-sidebar-right`; `conversation.session.header.views.actions` | **adapt-via-slot** | Second view-tab system → standard View selection; Container/Reasoning as registered views |
| Image attachments (`7943-7951`, `8378-8400`) | `ui-attachment` draft rail/message images/lightbox; `conversation.images.content` | **reuse-dsh** | DSH owns full attachment experience; AIOS has a chip subset |
| Browser screenshot `GET /aios-browser/capture` (`10196-10230`, `index.js:4140-4197`) | browser-use providers + `stagehand_screenshot` / CDP / Playwright MCP via shell `screen.capture` | **retire-aios-duplicate** | Pins forbid a second capture stack; one `screen.capture` action |
| Deliverables cards / changes-review | `ui-deliverables`: `conversation.chat.turnTail`, `changes-review` right-Sidebar tab, inline links; `ui-sidebar-documentpreview`, `ui-open-in-app` | **reuse-dsh** | Shipped and pinned as the only delivery UI; AIOS custom chat doesn't surface it |
| Session panel outputs/sources/subagents/jobs/tasks | `ui-session-panel` + `ui-subagent`/`ui-jobs`/`ui-agent-team`/sidechat; `conversation.session.panel.section` | **reuse-dsh** | DSH-native home; AIOS currently has none |
| Containers UI (`10373-10708`, `3569-3852`) | No DSH component; `conversation.session.panel.section` + Conversation View target | **aios-extension** | Unique kernel object; attach via Session panel section/View |
| Watchdog device-security/vault/connections/permissions/agents | No DSH domain UI; align connections with Connectors where composed | **aios-extension** | Largest unique app; keep routes/guards |
| Owner approvals + secret entry (`11290-11620`) | `ui-approval` composer takeover, `ui-user-questions`, DSH credentials authorization secret prompt, `ui-secret-mask` (display only) | **adapt-via-slot** | Pins §12/APP-UI-CONTRACT §5.2; no second secret form/store |
| Review artifacts + Video Reviewer (`8978-9310`, `11080-11490`) | No DSH equivalent (Inspector observes behaviour; deliverables is file handoff) | **aios-extension** | Unique owner decision/evidence ledger + tools |
| Project Manager Projects/Goals (`10709-10824`) | `ui-goal`, DSH Timeline pin, `ui-workspace` | **reuse-dsh** | Pins: do not rebuild a second project manager |
| Telemetry cross-session spend | `ui-chat` dock usage + `ui-trajectory` + Inspector Statistics; rollup remains AIOS | **adapt-via-slot** | Per-session usage native; cross-session rollup unique |
| Memory browser (`10825-10863`) | No DSH knowledge browser in pinned packages | **aios-extension** | Small read view over `/project-office/state` |
| FrontDoor/Profile/User Manager (`9317-9592`, `9949-10135`, `9593-9948`) | No DSH tenant-onboarding UI; use `ui-primitives` Modal/Input/Button | **aios-extension** | AIOS product/identity layer; unique |
| Desktop shell/window manager/virtual desktops/Player Mode | DSH `ui-layout` AppFrame + `main`; no WM/vdesk/orb/player components | **aios-extension** | Unique outer-shell layer; stop collapsing native chrome |
| Footer + user menu + admin drawer (`14683-14878`) | Outer shell (not ui-conversation); admin items → DSH Settings/`ui-plugin-manager`; intent-driven menu per APP-UI-CONTRACT | **aios-extension** | Outer shell stays AIOS; drawers rework to design contract |
| App registry `aiosDesktopApps` (`2223-2356`, `14955`) | No DSH tile registry; map launch kinds to `ctx.layout.selectPanel` / `sidebarRightTabs` / `ctx.commands` / Conversation View | **aios-extension** | Public contract + examples; keep, remap launch kinds |
| Browser app (`10136-10277`) | `ui-sidebar-browser`, browser-use providers, Conversation View target | **adapt-via-slot** | Forbidden to add a second browser/capture stack |
| Canvas app (`10332-10356`) | Conversation View target; `ui-code-viewer` `code.viewer`; documentpreview | **aios-extension** | Unique but thin; reuse code viewer |
| Design tokens/presets/ergonomics + footer Light/Dark (`160-606`, `7469-7766`, `4503-6673`) | `ui-theme` (light/dark/system, fonts, `--dsw-*`, `ctx.theme` alias overrides); `ui-primitives` | **adapt-via-slot** | Bridge `--aios-*` from `--dsw-*`; ui-theme owns appearance; keep presets/ergonomics as theme layer |
| PTT / VOICE_MODE / TTS / voice command router / voice panel (`4237-4502`, `13588-13915`) | DSH speech Remote (STT, reused); `ui-commands` for deterministic commands; no DSH TTS/PTT | **aios-extension** | Unique voice layer; panel chat → ui-chat |
| Keyboard shortcuts / slash commands (ad-hoc `13278-13286`, `13931-13943`) | `shortcuts` + `ui-shortcuts`; `ui-commands` | **reuse-dsh** | Register AIOS actions in DSH command/shortcut reference |
| Player Mode game chat (`14189-14458`) | No DSH player; chat → `ui-chat` on pinned Session | **aios-extension** | Shell unique; replace custom player chat surface |
| Localization (EN 1,426 keys, ZH 26) | `ctx.locale` (already native) | **reuse-dsh** | Migrating to DSH components replaces most copy; fix ZH coverage |
| Native nav actions hidden in orphan `NativeActionsApp` | DSH `selectPanel('conversation')` / `selectPanel('plugins')`, `uiWorkspace.pickDirectory`, `ui-commands` | **retire-aios-duplicate** | Orphan; wire as commands or drop |
| Sidecar + companion tabs (`15141-15191`) | `ui-sidebar-right` tabs + `ui-dockkit` | **reuse-dsh** | Already native; keep companions, prefer views over second desktop |

---

## 6. Candidate duplicates of DSH components (top 15, VERIFIED unless marked)

1. `ChatThread` + markdown parser ↔ `ui-chat` + `ui-primitives` MarkdownText.
2. `ChatComposer` ↔ `ui-conversation` default composer (+ compositor slots), `ui-attachment`, `ui-reference`, `ui-commands`.
3. `TrajectoryPanel` ↔ `ui-trajectory` tab.
4. `StatisticsPanel` ↔ `ui-trajectory` inspector / `ui-chat` composer dock / DSH Inspector Statistics.
5. `ReasoningPanel` thinking reader ↔ `ui-chat` reasoning previews/work-details.
6. Open Chat 5-pill view tabs ↔ `ui-conversation` view tabs (`conversation.view`, `conversation.session.header.views.actions`).
7. Absent Session panel + custom "Chat agents"/Container tab ↔ `ui-session-panel` + subagent/jobs/agent-team activities.
8. Image attachment chip ↔ `ui-attachment` (draft rail, message images, lightbox, drop overlay).
9. `/aios-browser/capture` + screenshot stack ↔ browser-use providers + `screen.capture` (pins §10).
10. Deliverables info app vs missing turn-tail ↔ `ui-deliverables` (turnTail, changes-review, inline links).
11. `--aios-*` token system + DesignApp + footer theme toggle ↔ `ui-theme` + `ui-primitives`.
12. Watchdog approvals/credential/vault forms ↔ `ui-approval`, `ui-user-questions`, DSH credentials secret prompt (pins §12).
13. Project Manager Projects/Goals/Telemetry ↔ `ui-goal` / Timeline / `ui-chat` dock (INFERRED).
14. Browser stage pane ↔ `ui-sidebar-browser` + browser-use providers (RIGHT-SIDEBAR vs stage nuance).
15. Ad-hoc keydown handlers ↔ `shortcuts`/`ui-shortcuts` + `ui-commands`.

---

## 7. What AI OS uniquely owns (no DSH equivalent in pinned packages)

- **Desktop shell**: virtual desktops (1-4, plan-capped), full-canvas windows with focus/drag/minimize/close, app dock, orb, desktop/agents overviews, Developer vs Player work mode, **Player Mode** (Play/Learn/Build, pinned game chat, share, in-app fullscreen).
- **`aiosDesktopApps` app registry**: 4 launch kinds, live subscribe/dispose, reserved ids, `player`/`chat` metadata; shipped examples (`hello-desktop-app`, `pulsegrid`, `will-run`).
- **Watchdog domain**: read-only Windows device-security probe (Protections/Activity/Identity), owner credential vault with custom refs + pending agent credential requests, staged MCP connection manager + provider status, per-agent tool/MCP permission policy editor, owner access approvals, governance events, sweep.
- **Review artifacts ledger + Video Reviewer**: blocker→options→owner accept/decline/defer/comment; ffmpeg recording, contact sheets/frames, timed findings, verdicts, black-capture warning; agent tools `review_artifact`, `video_reviewer`.
- **First-class Containers**: record CRUD, lifecycle, session/app attach, repo/docs/connections, tool policy, role-scope grants, `container_status` tool + ContainerPolicy guard.
- **Local profile/product layer**: Twilio Verify SMS OTP via Identity MCP, local preview API key, admin/user roles, typed groups, multi-desktop account model, web-profile app filter, FrontDoor, Profile, User Manager.
- **AI OS design system**: 43 tokens, 6 presets, 3 style sheets, ergonomics (verbosity/white-space/max-actions), token JSON/CSS export, Design Settings, gradient OpenChatIcon/orb/brand icons.
- **Voice layer**: hold-to-speak PTT, `VOICE_MODE` prompt wrapper, spoken replies (TTS via `POST /aios-shell/api/tts`), deterministic voice command router, docked compact voice panel.
- **Policy decision cards** backed by `docs/updates/*.json` + `applyDecision`.
- **`@local/dsh-aios-shell-studio`** (separate): Clear Voice shell, Developer Lab, Marketplace, governance state, Project Manager overlays, DISC/intent/voice settings, Gemini Live voice bridge.
- **Host data layer**: 8 connection.fetch routes + 4 exact webServer routes, 7 storage domains, 4 agent tools, 2 loopback MCP servers, 2 tool guards.

---

## 8. Five biggest divergence risks

1. **Two chat stacks / slot blindness (VERIFIED).** AIOS renders its own chat over DSH session services and mounts no conversation slots; shipped `ui-deliverables`, `ui-attachment`, `ui-approval`, `ui-user-questions`, `ui-reference` never appear inside it (`client.js:7998-8045`, `8065-8740`; `renderSlot`/`conversation.view` absent). Moving AIOS apps under ui-conversation without re-homing chat loses or hides those features.
2. **Competing shells / frame ownership (VERIFIED).** AIOS is a full-canvas shell with its own topbar/footer/overlays/window manager inside DSH's `main` column, auto-collapses the native sidebar (`client.js:13120`), and also renders a desktop inside a right-Sidebar tab (`15175-15191`). Two plugins register a `main` panel (`aios-shell-studio` order 34; `aios-desktop-native` order 36). The merge must declare which frame owns the screen.
3. **Design-system duplication (VERIFIED).** `--aios-*` (43 tokens, 6 presets, 3 style sheets, ergonomics, 650 selectors, 2,171 CSS lines) is intentionally separate from `--dsw-*` and never mutates the document theme (`spec:nativeSurfaces.designSystem.scope`; `client.js:143-158`, `14855-14862`), while `ui-theme` owns light/dark/fonts. DSH components will look foreign inside AIOS surfaces and users get two appearance controls.
4. **Duplicate concept models / sources of truth (VERIFIED).** Containers vs Session/workspace/Environment; Project Manager vs Timeline/goals; Watchdog Vault vs DSH credentials; Watchdog approvals vs `ui-approval`/`ui-user-questions`; staged Watchdog MCP connections vs DSH Connectors; AIOS capture vs browser-use; Memory knowledge vs board/DSH knowledge. Pins explicitly forbid rebuilding several (`PINNED-CAPABILITIES.md` §10 "No second capture stack, browser pane or attachment store", §12 "no second store/form/minter", §14 "Do not rebuild: second project manager/…").
5. **Two AI OS shells (VERIFIED).** `@local/dsh-aios-shell-studio` (Clear Voice, shadow root, own `--aios-*` tokens, Developer Lab/Marketplace/PM/governance, 677 KB generated bundle) is a separate plugin with its own panel and only the TTS route shared (`<ai-os-shell>/src/plugin/entry.tsx:15-18,45-77`; `client.js:13642`). "Merge AI OS into the forked DeepSeek UI repo" is ambiguous until one shell is canonical or their coexistence is designed.

---

## 9. Merge implications (what moves, what is shimmed, what is not touched)

**Must move (retire the AIOS duplicate, adopt the DSH component):** chat presentation (ChatThread/ChatComposer/FormattedChatText/ChatSurface), Trajectory/Statistics/Reasoning panels, Open Chat 5-pill view-tab system, attachment chip, `/aios-browser/capture` capture stack, orphan NativeActionsApp, informational Deliverables app, custom Chat agents overview (once ui-workspace/session slots are wired).

**Must be shimmed through DSH extension points:**
- Policy decision cards → `ConversationNodeDefinition` + `conversation.chat.node`; docs-pin reminder stays in the prompt path.
- Container view → `conversation.session.panel.section` + registered Conversation View target; keep `/api/aios-containers` and ContainerPolicy guard.
- Live-agent Pause/Steer → `conversation.input.activity` or header action (verify DSH agent-loop control first; FM-07 INFERRED).
- Voice PTT/VOICE_MODE/TTS/voice commands → keep AIOS voice layer; voice panel transcript on ui-chat; commands via `ui-commands`/`shortcuts`; TTS dependency on AI-OS-SHELL resolved in the two-shell decision.
- Player chat → `ui-chat` on the pinned per-app Session; Player stage/registry metadata stay AIOS.
- Browser stage app → Conversation View target over `dshDesktop.browser`; right-side browsing via `ui-sidebar-browser`; capture via browser-use.
- Canvas → Conversation View target + `ui-code-viewer`.
- Theme → register AIOS presets/ergonomics via `ctx.theme`/`--dsw-*` alias, let `ui-theme` own light/dark/fonts, bridge `--aios-*` from `--dsw-*`, retire the duplicate footer Light/Dark or bind it to ui-theme.
- Watchdog approvals/secret entry → `ui-approval` / `ui-user-questions` / DSH credentials secret prompt; keep owner routes and vault semantics; connection list aligns with DSH Connectors where composed.
- App registry → keep `aiosDesktopApps`; remap `panel`→`ctx.layout.selectPanel`, `companion`→`sidebarRightTabs` (already), `action`→`ctx.commands`, `window`→Conversation View target (compat shim during transition). Update the three example apps and `spec/desktop-app-manifest.schema.json`/`docs/DEVELOPER_API.md`.
- Outer shell → keep Desktop/home/stage/WM/virtual desktops/Player Mode as the AIOS outer-shell layer under the DSH AppFrame; stop silently collapsing the native sidebar; reconcile footer/user menu/admin drawer with APP-UI-CONTRACT (intent-driven user menu; admin/dev tools to DSH Settings/Plugin Manager; PTT location drift DRIFT-05).

**Must not be touched:** DSH core chat/shell packages (`ui-conversation`, `ui-chat`, `ui-trajectory`, `ui-session-panel`, `ui-deliverables`, `ui-sidebar-right`, `ui-layout`, `ui-theme`) — contribute only via documented slots/registries/services; no custom chat, second composer, second view-tab system, parallel history, or second approval/secret store (`UI-CONVERSATION.md` §5; `PINNED-CAPABILITIES.md` §11-§15). Keep DSH auth/approval/credential authority and existing AIOS owner-only Host routes + guards. Shell edits are gated Shell changes (`DELIVERABLES.md` §5.1).

**AI OS uniquely contributes (must survive the merge):** desktop/window-manager/virtual-desktop/Player-Mode shell; `aiosDesktopApps`; Watchdog device-security/vault/connections/permissions/approvals; review artifacts + video review ledger; Containers; local profile/onboarding/roles/groups; AI OS design tokens/presets/ergonomics/icons; PTT/VOICE_MODE/TTS voice layer; policy decision cards; and `@local/dsh-aios-shell-studio` (Clear Voice/Developer Lab/Marketplace/PM/governance).

**Candidate sequence (planning only):** (1) decide the two-shell question and outer-shell/AppFrame contract; (2) migrate chat onto `ui-conversation` + `ui-chat` with AIOS nodes/views, `ui-deliverables`, `ui-attachment`; (3) bridge theming via `ui-theme`/`ctx.theme` so DSH components render inside AIOS surfaces; (4) re-home AIOS domains as Conversation View targets / Session panel sections / main panels; (5) retire duplicates + orphan + duplicate capture/approval/credential paths with parity checks; (6) reconcile Project Manager/Memory/Telemetry with DSH Timeline/goals/inspector; (7) update spec drift, `DEVELOPER_API.md` stale names/lines, and add UI verification evidence.

---

## 10. Drift, gaps and unverified

**Drift (VERIFIED):** (DRIFT-01) spec reserved/window lists omit `platform-accounts` (12 vs 13 built-ins); (DRIFT-02) `docs/DEVELOPER_API.md:116-126` and `docs/ai-os-desktop-ui-flow.md:33-45` cite removed components/line numbers (`DesktopChatPane`, `OpenChatApp`, `DesktopOptionLauncher`, old line refs); (DRIFT-03) orphan `NativeActionsApp`; (DRIFT-04) ZH covers 26/1,426 keys; (DRIFT-05) footer has no PTT (design contract says Chat·PTT·Menu·User; PTT sits in the Open Chat composer); (DRIFT-06) spec says the Start options card selects the main panel, but current code renders the desktop in place in a sidecar tab with Expand.

**Unverified / limitations:**
- No browser, screenshot, DOM or playthrough evidence; every UI claim is static. No test command was run for this audit.
- Board context from the lead brief (T-715, T-882/883/884/885/886, K-804, K-805) could not be re-read in this session (T-885/884/886 `task_not_found`; T-715 resolved to an unrelated `proj-race-team` task; `pm_knowledge` search empty) — treated as lead-supplied framing only.
- `AI-OS-SHELL` installed/enabled state (T-861) not probed; source only.
- "watched-connect overlay": **UNKNOWN** — no such named component in `client.js`, `index.js`, spec, `<ai-os-shell>/src` or pinned READMEs. Possible intended referents: FrontDoor overlay (`client.js:9317-9592`), Watchdog Connections oauth "Authorization required" state, or a DSH connection overlay; none is named "watched".
- External data shapes of `/project-office/*` and `/token-monitor/usage` not inspected (route usage verified from `client.js` only).
- Whether DSH exposes a live pause/steer control (FM-07) was not established from pinned READMEs; no DSH client package for it was found.
- Token record count: spec says 43; the `--aios-*` pattern scan of `buildAiosTokenRecords` (`client.js:473-556`) finds 42 entries plus one computed/inline token — treat as 42-43 (INFERRED).

**Evidence index (primary):** `client.js` (APPS `2182-2196`; registry `2223-2356`; markdown `2613-2908`; panels `3368-4236`; CSS `4503-6673`; icons `6675-6898`; ChatComposer/Thread/Surface `7891-8740`; apps `8978-12790`; Desktop `12922-14908`; plugin apply `14947-15254`); `index.js:85-102, 3058-3085, 3095-3460, 3462-3800, 4140-4197`; `spec/desktop-shell-api.json` keys `bundle`, `nativeSurfaces`, `desktopAppRegistry`, `shellExperience.*`, `uiDeliverables`; `docs/DEVELOPER_API.md:24-210`; `docs/WATCHDOG.md:17-444`; `examples/{hello-desktop-app,pulsegrid,will-run}`; `<ai-os-shell>/{docs/DETAIL.md,src/plugin/entry.tsx,src/App.tsx,src/index.css,src/components/*}`; `<ai-os-bundle>/{APP-UI-CONTRACT.md,UI-CONVERSATION.md,DELIVERABLES.md,PINNED-CAPABILITIES.md,capabilities/pins.json}`; `<ai-os-bundle>/repos/deepseek-harness/packages/client/*/README.md`.
