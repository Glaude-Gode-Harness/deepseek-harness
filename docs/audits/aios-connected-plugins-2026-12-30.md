# Plugins connected to the AI OS Desktop right now — connection map

**Status:** read-only analysis for owner review (task **T-858**, P-22 / G-192), 2026-12-30. No profile mutation, no bundle install/enable/disable, no implementation, no decision. Facts are from the installed desktop profile and the resolved plugin sources; anything not directly observed is labelled **unverified**.

**Method:** read `~/.dsh/profiles/desktop/package.json`, `cordis.patch.yml` and the resolved bundle sources for the 27 enabled bundles; scanned the controlled shell's `client.js` / `index.js` for routes, fetches, services and registrations; read each local plugin's client/Host registration; cross-checked against the tool list exposed in this session.

## 1. Three ways a plugin connects to the desktop

1. **DSH Client slots** (`ctx.slots.inject(...)` / `ctx.slots.register(...)`). A plugin adds a sidebar panel list entry, a `main` panel, a settings section or a brand mark to DSH's UI. The desktop shell (`@local/dsh-aios-desktop-native`) is itself one `main` panel; other panels sit beside it, not inside it.
2. **`aiosDesktopApps` Client service.** The controlled shell provides it (`client.js:14118`). A DSH Client plugin injects it and registers an app tile (`window` / `companion` / `panel` / `action`). The shell draws the tile and launches the app. Only `@local/dsh-will-run` does this today.
3. **Host HTTP routes and services.** The desktop's browser client `fetch`es other plugins' routes; the desktop Host reads the `watchdogAdminHost` service provided by `@local/dsh-watchdog-admin`; the desktop Host starts loopback MCP servers that expose tools to the chat; plugins register tools directly through `ctx.tools`.

## 2. Topology in one view

```
DSH base (10 enabled upstream bundles: runtime, web/desktop host, UI services, plugin manager, MCP manager)
  └─ controlled shell @local/dsh-aios-desktop-native (this workspace)
       ├─ 12 built-in apps inside its own client bundle
       ├─ provides aiosDesktopApps ← @local/dsh-will-run registers the "Will Run" tile
       ├─ fetches /project-office/*    → @local/dsh-project-office (Coding Lab PM)
       ├─ fetches /token-monitor/usage → @local/dsh-token-monitor
       ├─ fetches /api/watchdog-admin/* + reads watchdogAdminHost service → @local/dsh-watchdog-admin
       ├─ fetches /aios-shell/api/tts  → @local/dsh-aios-shell-studio (older shell plugin)
       ├─ starts loopback MCP servers "watchdog" and "identity" → mcp__watchdog__*, mcp__identity__*
       └─ injects optional DSH uiConversation, remote:speech, configForms, mcpManager, credentials
Other DSH UI panels (not inside the desktop shell):
  project-office (brand, Coding Lab, Coding Lab Dev, Plugin Marketplace, Runbooks),
  token-monitor panel, older @local/dsh-aios-desktop panel, older @local/dsh-aios-shell-studio panel,
  race-team-memory settings section, dsh-web-preview-panel, @deepseek-ai/dsh-client-ui-sidechat
Chat-tool-only plugins (no desktop UI):
  review-gate, dependency-hygiene, interactive-learning, dsh-supabase, mcp-supabase, microsoft-learn, dsh-rea,
  github-copilot models
```

## 3. What the desktop shell actually embeds and calls

### 3.1 Embedded in the controlled bundle's own `client.js` (not plugins)

Twelve built-in surfaces in the code-level `APPS` array (`client.js:2061-2072`): `open-chat`, `chat-browser`, `chat-canvas`, `project-manager`, `video-reviewer`, `profile`, `platform-accounts`, `memory`, `watchdog`, `api`, `design`, `deliverables`. Their UI, windowing and state live in the shell bundle. The Host half of the same bundle serves its own routes: security `GET /aios-watchdog/security`, vault metadata `/aios-watchdog/credentials`, browser capture `/aios-browser/capture`, video media `/aios-video-reviewer/media`, connections `/api/aios-watchdog/connections`, permissions `/api/aios-watchdog/permissions`, profile `/api/aios-profile`, chat decisions/container `/api/aios-chat/*`, video reviewer `/api/aios-video-reviewer` (route constants in `index.js:54-66`; registrations `index.js:2476-2740`).

The desktop also registers the `video_reviewer` tool (`index.js:1549`, `index.js:2737`).

### 3.2 Other plugins the desktop calls at runtime

| Desktop call (client or Host) | Served / provided by | Where it is used in the desktop | Evidence |
|---|---|---|---|
| `fetch('/project-office/state')` | `@local/dsh-project-office` route `${routePrefix}/state`, prefix `/project-office` | **Memory** app (knowledge entries), **Project Manager** app, **Watchdog** app | `client.js:10164,10277,10370`; project-office `index.js:2889` |
| `fetch('/project-office/agents')` | project-office (agents route / routePrefix) | Supervision / agent list (`ReasoningPanel`) | `client.js:3736`; project-office routes |
| `fetch('/project-office/control')` | project-office `${routePrefix}/control` | project control action | `client.js:3800`; project-office `index.js:3054` |
| `fetch('/token-monitor/usage?period=…')` | `@local/dsh-token-monitor` `GET /token-monitor/usage` | **Project Manager** app (token/cost card) | `client.js:10165`; token-monitor `index.js:4,43` |
| `fetch('/aios-shell/api/tts')` | `@local/dsh-aios-shell-studio` Host (`server/host.js` prefix `/aios-shell/api`, `POST /api/tts`) | voice reply TTS in the shell | `client.js:12845`; AI-OS-SHELL `server/host.js:4808,5413,5466` |
| `fetch('/api/watchdog-admin/approvals')` | `@local/dsh-watchdog-admin` connection route `/api/watchdog-admin/approvals` | Watchdog approvals | `client.js:10661,10951`; watchdog-admin `index.js:250,455` |
| `fetch('/api/watchdog-admin/credentials')` | watchdog-admin `/api/watchdog-admin/credentials` | Watchdog credential entry / overlay | `client.js:10421,10765,10908,10932`; watchdog-admin `index.js:363` |
| `fetch('/api/watchdog-admin/sweep')` | watchdog-admin `/api/watchdog-admin/sweep` | Watchdog vault sweep | `client.js:10462`; watchdog-admin `index.js:420` |
| Host service `ctx.get('watchdogAdminHost')` | `@local/dsh-watchdog-admin` (`index.js:525`) | `activation_status` and the other `mcp__watchdog__*` tool handlers | desktop `index.js:1750,2836,2853`; watchdog-admin `index.js:493-525` |
| `ctx.aiosDesktopApps.register({...})` | provided by desktop shell; called by `@local/dsh-will-run` Client | adds the **Will Run** tile (`window` launch, pinned chat session, Host `/aios-will-run/shop`) | `examples/will-run/src/plugin-ui.js:472-500`; desktop `client.js:14118` |
| `/aios-browser/capture` | desktop's own Host route | Browser app capture; browser capture feeds chat | `client.js:10004`; `index.js:2508` |
| `/api/aios-profile`, `/api/aios-chat/decisions`, `/api/aios-chat/container`, `/api/aios-video-reviewer` | desktop's own Host routes | Profile/Platform Accounts, Watchdog/decision cards, container tab, Video Reviewer | `client.js:3463,7965,8114,9146,8799`; `index.js` route constants |

**DSH base services the shell consumes:** `client.js` injects `['slots','locale','layout','uiWorkspace','sidebarRight','sidebarRightTabs','sessions','remote','workspaces']` (`client.js:14111`), and optionally injects `remote:speech`, `uiConversation` (uses `binding`, `client.js:14130-14139,14277`) and `configForms`; the Host uses `mcpManager` and `credentials`.

### 3.3 Tools and MCP servers live in this session (right now)

- **Controlled shell:** `video_reviewer`; loopback MCP servers **`watchdog`** (7 tools: `admin_request_create/get`, `admin_requests_list`, `activation_status`, `resource_copy_request/receipt`, `cloudflare_parity_inventory`; `lib/watchdog-mcp.js:12-21`, started `index.js:2813-2823`) and **`identity`** (`identity_verify_start/check`; `lib/identity-mcp.js:19-20`, started `index.js:2928-2940`). Both are registered with `mcpManager`, which is why the session sees `mcp__watchdog__*` and `mcp__identity__*`.
- **`@local/dsh-project-office`:** 18 tools — `pm_board`, `pm_goal`, `pm_task`, `pm_project`, `pm_knowledge`, `pm_runbooks`, `pm_skills`, `pm_steps`, `pm_agent_choice`, `pm_plugins`, `pm_repo`, `pm_preview`, `pm_cloudflare`, `pm_token_ledger`, `pm_leaderboard`, `pm_session_historian`, `pm_watchdog`, plus `plugin_library` (tool names in project-office `index.js`).
- **`@local/dsh-token-monitor`:** `pm_token_usage` (its only tool; `index.js:176`). Not a project-office tool in code.
- **`@local/dsh-watchdog-admin`:** direct tools including `admin_request_create/get`, `watchdog_credential_request_create/get/ack`, `resource_copy_request/receipt`, `approval_routing_get`, `approval_policy_propose`, `approval_plan_get/submit`, `artifact_decision`, `gate_result_record` (`index.js:529-612`).
- **`@local/dsh-review-gate`:** `review_gate_*` / `review_team_*` tools (10 `ctx.tools.register` calls, `index.js:275-774`) — no routes or slots found.
- **`@local/dsh-dependency-hygiene`:** `hyg_scan`, `hyg_env`, `hyg_report`, `vault_init`, `vault_issue`, `vault_revoke`, `vault_status` (`index.js:499-855`) — no routes or slots found.
- **`@local/dsh-interactive-learning`:** `learning_game` (`index.js:52`).
- **`@local/dsh-supabase`:** the `supabase_*` tools (e.g. `supabase_select/sql/rpc/insert/update/delete/storage_*`), registered through `ctx.tools` (visible in this session).
- **`@local/dsh-microsoft-learn-mcp`:** `mcp__microsoft_learn__*` (visible in this session).
- **Profile `mcp-manager` remote servers** (`cordis.patch.yml` lines 127-159): `cloudflare` → `mcp__cloudflare__*` (visible); `board` → `mcp__board__*` (visible; production `race-team-findings` Worker per profile comments); `stripe` → no `mcp__stripe__*` in this session.
- **Enabled but not visible in this session's tool list:** `dsh-rea`'s `mcp__rea__*` and `@local/mcp-supabase`'s `mcp__supabase__*`. Why they are absent was not diagnosed (**unverified**; `mcp-supabase` reads `SUPABASE_PROJECT_REF` / `SUPABASE_ACCESS_TOKEN` from the host environment per its patch).

## 4. All 27 enabled bundles — role and connection to this desktop

| # | Bundle | Origin / resolved source | Role | Connection to the desktop |
|---|---|---|---|---|
| 1 | `@deepseek-ai/dsh-base` | upstream, 0.4.0-rc.1 | DSH core profile bundle | **Base** — runtime, sessions, tools, plugin manager, MCP manager |
| 2 | `@deepseek-ai/dsh-web-app` | upstream, 0.4.0-rc.1 | Web surface + glue | **Base** — UI host/slots the shell mounts in |
| 3 | `@deepseek-ai/dsh-desktop-host` | upstream, 0.4.0-rc.1 | Node-mode desktop host | **Base** — the desktop process |
| 4 | `@deepseek-ai/dsh-experimental-voice-input-bundle` | upstream, 0.4.0-rc.1 | Upstream voice input | Base DSH UI/voice capability; the shell's own reply TTS does **not** use it (it calls `/aios-shell/api/tts`) |
| 5 | `@deepseek-ai/dsh-experimental-auto-review` | upstream, 0.4.0-rc.1 | Auto permission review | Base tool-approval policy |
| 6 | `@deepseek-ai/dsh-experimental-inspector-profile` | upstream, 0.4.0-rc.1 | Session/Chat inspection | Base developer surface |
| 7 | `@deepseek-ai/dsh-experimental-plugin-market-bundle` | upstream, 0.4.0-rc.1 | DSH **plugin index / Discover** | Enabled DSH surface; index configured in profile `plugin-market` (remote index 404 on 2026-12-30) |
| 8 | `@deepseek-ai/dsh-experimental-tool-worktree` | upstream, 0.4.0-rc.1 | Worktree model tool | Base tool, available to chat |
| 9 | `@deepseek-ai/dsh-subagent-codex` | upstream, 0.2.1-rc.5 | Codex subagent provider | Base subagent capability |
| 10 | `@deepseek-ai/dsh-client-ui-sidechat` | upstream, 0.4.0-rc.1 | Side conversation in right sidebar | DSH right-sidebar UI; usable from chat beside the desktop, not a desktop app |
| 11 | **`@local/dsh-aios-desktop-native`** | **controlled — this workspace** | **AI OS Desktop shell + 12 built-in apps + Host routes + MCP loopbacks** | **The desktop itself** |
| 12 | `@local/dsh-will-run` | local — `examples/will-run` in this repo | **App plugin** (`@local/dsh-will-run` 1.0.0) | Registers the **Will Run** tile through `aiosDesktopApps`; own Host route `/aios-will-run/shop` |
| 13 | `@local/dsh-project-office` | local — `<source-root>/Harness/plugin` (Coding Lab 0.29.0) | PM board, knowledge, runbooks, plugin library; sidebar panels; 20+ routes | **Heavily connected:** desktop fetches `/project-office/state`, `/agents`, `/control`; `pm_*` + `plugin_library` tools; own sidebar panels (Coding Lab, Coding Lab Dev, Plugin Marketplace, Runbooks) + brand mark |
| 14 | `@local/dsh-watchdog-admin` | local — `<source-root>/WatchDogAdmin/.dsh-plugins/dsh-watchdog-admin` | Host-owned Watchdog administration boundary | **Connected:** provides `watchdogAdminHost` service; serves `/api/watchdog-admin/approvals|credentials|sweep`; direct admin tools; 7 tools mirrored as `mcp__watchdog__*` via the desktop bundle |
| 15 | `@local/dsh-token-monitor` | local — `<source-root>/Harness/token-monitor` | Token/spend monitoring | **Connected:** desktop fetches `/token-monitor/usage` (Project Manager app); owns `pm_token_usage`; own sidebar panel + main panel |
| 16 | `@local/dsh-aios-shell-studio` | local — `<source-root>/AI-OS-SHELL` (older shell) | Older AI OS shell: sidebar panel + main panel; Host `/aios-shell/api` | **Connected twice:** its own sidebar/main panel is still enabled; the native desktop calls its `/aios-shell/api/tts` for voice replies |
| 17 | `@local/dsh-aios-desktop` | local — `<source-root>/glaude-gode-v2/plugins/aios-desktop` (older) | Older virtual desktop: sidebar panel (order 34) + main panel | Separate desktop UI panel still enabled; not called by the native shell |
| 18 | `@local/dsh-race-team-memory` | local — `<source-root>/Harness/race-team-memory` | Race Team constitution/focus/Project Time; Memory & Health settings pane | Connects to DSH **settings** (`settings.section`), not the desktop's Memory app; the desktop Memory app reads project-office knowledge instead |
| 19 | `@local/dsh-review-gate` | local — OneDrive `.dsh-plugins/dsh-review-gate` | Plan + completed-work review gate | Chat tools/skills only (plan/completed-work review); no desktop UI |
| 20 | `@local/dsh-dependency-hygiene` | local — `<source-root>/Harness/dep-hygiene` | Dependency/secret hygiene + vault | Chat tools `hyg_*` / `vault_*`; no desktop UI; profile pins it to this repo |
| 21 | `@local/dsh-interactive-learning` | local — `<source-root>/learning-games-plugin` | Interactive learning games | Chat tool `learning_game`; no desktop UI |
| 22 | `@local/dsh-supabase` | local repackaged — OneDrive `.dsh-plugins/dsh-supabase` | Supabase tools | Chat tools `supabase_*`; no desktop UI; no MCP row |
| 23 | `@local/mcp-supabase` | local — `<source-root>/Harness/mcp-supabase` | Supabase MCP client row (`@deepseek-ai/dsh-mcp-client`, serverName `supabase`) | Would expose `mcp__supabase__*`; not in this session's tool list (unverified cause; env refs) |
| 24 | `@local/dsh-microsoft-learn-mcp` | local — WSL link `<wsl-share>\...\microsoft-learn-mcp` | Microsoft Learn MCP | Exposes `mcp__microsoft_learn__*` (visible in session); link target not readable from this Windows process (`Access denied`) |
| 25 | `dsh-rea` | third-party — pnpm store | REA MCP adapter | Would expose `mcp__rea__*`; not in this session's tool list (unverified cause) |
| 26 | `dsh-github-copilot-models` | third-party — pnpm store | GitHub Copilot model provider + settings UI | DSH model provider/settings; no desktop app |
| 27 | `dsh-web-preview-panel` | local vendored fork — profile `vendor/` | Side preview panel | DSH sidebar panel; not a desktop app |

Counts: **10 upstream + 1 controlled shell + 16 local/third-party** (of which `@local/dsh-will-run` is the only app plugin registering through `aiosDesktopApps`).

## 5. Findings (facts; no decisions)

1. **The desktop is an integration hub over plugin routes.** It does not stand alone: Memory, Project Manager and Watchdog UI fetch project-office (`/project-office/state`, `/agents`, `/control`), Project Manager also fetches token-monitor, Watchdog fetches watchdog-admin, voice TTS fetches the older shell-studio. Disabling any of those plugins breaks the corresponding desktop surface (not tested live; inferred from the fetch calls and route ownership).
2. **Voice TTS in the new native desktop depends on the old shell plugin.** `client.js:12845` calls `/aios-shell/api/tts`, served only by `@local/dsh-aios-shell-studio`'s Host (`server/host.js`). The older `@local/dsh-aios-desktop` and `@local/dsh-aios-shell-studio` are both still enabled alongside the native shell, so three desktop-like UIs are live; the native shell still needs one of the old ones for TTS.
3. **`@local/dsh-project-office` is the most connected non-base plugin.** It supplies brand mark, four sidebar panels, main panels, 20+ routes, 18 tools + `plugin_library`, and the data behind the desktop Memory and Project Manager apps. It is effectively part of the desktop's data plane whether or not that is intended.
4. **The desktop bundle hosts two MCP servers itself.** `watchdog` and `identity` loopback servers are started by the controlled bundle's Host and registered with `mcpManager`; `mcp__watchdog__*` only works while `watchdogAdminHost` from watchdog-admin is present (`index.js:2836-2840` returns 503 otherwise).
5. **Duplicate tool exposure.** Watchdog admin tools are visible both directly (`admin_request_create`, `admin_request_get`, `resource_copy_request`, `resource_copy_receipt`, `approval_*`, `watchdog_credential_request_*`, …) and, for seven of them, prefixed as `mcp__watchdog__*` via the desktop's loopback MCP server. Same capability, two tool names, two approval paths to reason about.
6. **Two board sources are connected to the same chat.** `pm_*` and `plugin_library` come from local project-office (the board this session's P-22 tasks live on); `mcp__board__*` comes from the profile `mcp-manager` remote server `board` → the production `race-team-findings` Worker per the profile comments. They are different stores (observed earlier: `mcp__board__` did not see the P-22 tasks).
7. **App-plugin registration is live but used once.** `aiosDesktopApps` is provided by the shell and `@local/dsh-will-run` registers through it (`window` launch, pinned chat session, Host shop route). No other enabled plugin registers a desktop app. The desktop also optionally injects DSH `uiConversation` and uses its `binding` (`client.js:14130-14139,14277`), while app plugins register through `aiosDesktopApps` — the app seam is not the pinned `ui-conversation`/`ui.json` seam yet.
8. **Memory is split.** The desktop's **Memory** app reads project-office `knowledge` (`/project-office/state`); `@local/dsh-race-team-memory` separately contributes a `settings.section` (Memory & Health) in DSH settings and its own Host store; the earlier `race-team-memory` note in the pinned planning (Race Team constitution/focus) is not what the desktop Memory app displays.
9. **Several plugins add panels outside the desktop shell.** DSH sidebar/main slots are used by project-office, token-monitor, the two older shells, preview-panel and sidechat; they render in DSH's own UI around the shell, not inside it. `@local/dsh-aios-desktop` and `@local/dsh-aios-shell-studio` both register a sidebar panel at order 34 and their own main panel.
10. **Enabled ≠ exposed.** `dsh-rea` and `@local/mcp-supabase` are enabled in the profile but their `mcp__rea__*` / `mcp__supabase__*` tools are not in this session's tool list; `mcp__supabase__*` needs `SUPABASE_PROJECT_REF` / `SUPABASE_ACCESS_TOKEN` in the host environment. `mcp__stripe__*` is also absent (OAuth not completed per profile comment). Cause not diagnosed.
11. **Fragile source topology.** The shell is a `link:` to this repo; the other local plugins resolve to `<source-root>/Harness/...`, `<source-root>/WatchDogAdmin/...`, `<source-root>/AI-OS-SHELL`, `<source-root>/glaude-gode-v2/...`, a OneDrive `.dsh-plugins` folder and a WSL share. This is a dev-profile arrangement, not a packaged install; the WSL-linked plugin cannot be read from this Windows process.

## 6. Limits of this analysis

- Static source scan plus this session's tool list; no route was called and no plugin was enabled/disabled or profiled at runtime. Breakage claims in finding 1 are inferred from fetch/route ownership, not tested.
- Upstream bundles were read from `plugin_manager` descriptions and the profile, not re-analysed internally.
- Project-office has more routes than listed (state, steps, runbooks, action, control, preview, cover, cloudflare, oauth, assets, fs, mcp, supabase, github, marketplace, tools, plugins, …); only those the desktop calls are mapped.
- The cause of the missing `mcp__rea__*` / `mcp__supabase__*` tools and the WSL link readability were not investigated.
- Ownership/licence of the local/third-party bundles is not audited here (see [inventory](aios-base-plugin-inventory-2026-12-30.md)).

---

**Related records:** [inventory T-856](aios-base-plugin-inventory-2026-12-30.md); [plan reconciliation T-857](aios-base-plugin-plan-2026-12-30.md); board task **T-858**; owner deferral [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json).
