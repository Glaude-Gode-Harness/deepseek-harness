# AI OS base, controlled bundle, plugin and marketplace inventory — 2026-12-30

**Status:** DRAFT for owner review (task **T-856**, P-22 / G-192). This is a **factual inventory only**. It does not answer any of the 11 deferred P-22-01 questions, does not accept or design a registry/marketplace model, and does not authorize publish, deploy, install or profile mutation.

**Owner direction recorded in [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json):** the DeepSeek Harness repository is the main source of the software; our desktop is added to it; the rest of the integration is plugins. The owner needs the map of the base/plugin split and the marketplace surfaces before making the deferred decisions.

## 0. Scope, sources and coverage limits

**Sources read (2026-12-30):**

- **Pinned planning set (`ai-os-merge-docs`, read in its pinned copy):** `FOCUS.md`, `BASE-HARNESS.md`, `PLAN-M3-BASE-HARNESS.md`, `PINNED-CAPABILITIES.md`, `APP-RUNBOOK.md`, `APP-UI-CONTRACT.md`, `APP-MODEL.md` (source copy), `REPO-MANAGEMENT-MCP.md`, `UI-CONVERSATION.md`, `docs/pins.json` (68 docs), `capabilities/pins.json` (16 pins); pinned upstream checkout `repos/deepseek-harness` at commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` (`0.4.0-rc.1`, MIT). See §0.1.
- Upstream repository `https://github.com/deepseek-ai/deepseek-harness`: GitHub repository metadata, `README.md` on `master`, `package.json` on `master`, `contents/` of the repo root, `apps/` and `packages/`; fetched through the public GitHub API/raw URLs.
- Installed desktop profile: its `package.json` (dependencies and `dsh.profile.bundles`) and `cordis.patch.yml` under the DSH home `profiles/desktop`; resolved package `package.json` files under the profile's `node_modules`.
- `plugin_manager list_bundles`: **47 bundle entries**, **27 enabled**, 20 disabled/available.
- `plugin_library status` and `pm_plugins tags`: the local Plugin Marketplace/library surfaces.
- This workspace: `package.json`, `README.md`, `docs/DEVELOPER_API.md`, `client.js` (the `APPS` registry) and the profile links that point at this workspace.

**Coverage limits (do not treat this draft as a complete dependency or licensing audit):**

- The pinned upstream checkout (`ai-os-merge-docs` → `repos/deepseek-harness`) is at `a27af8b2` / `0.4.0-rc.1`; it was read, not built. The installed base bundles report `0.4.0-rc.1`, and upstream `master` was `0.4.1-alpha.1` at fetch. The running install's exact build provenance beyond the version string was not verified.
- Package roles are taken from their manifests/descriptions; no third-party source, licence or authorship audit was performed for the local plugins beyond reading their `package.json`.
- `plugin_library status` counts are reported as returned; the source counts (`installed` 278 + `market` 3 + `npm` 246 + `github` 39 = 566) do not obviously sum to the reported `entries` 670, so the service may count multi-source entries differently. That reconciliation is not done here.
- The remote market index URL configured in the profile returned HTTP 404 on 2026-12-30. The local copy of that index was read and has 3 entries; it may be stale or differ from any remote state.
- No live install-from-market test, no publish/deploy test, and no per-bundle enable/disable experiment was performed.

### 0.1 Pinned planning set — `ai-os-merge-docs` (read 2026-12-30)

The owner's base/plugin/app planning lives in the pinned `ai-os-merge-docs` workspace (the `ai-os-bundle` pinned copy), **not** in this repository's `plans/`. It was read for this revision; the first draft of this inventory had not read it.

- **Pinned DeepSeek Harness:** upstream checkout at commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` (`0.4.0-rc.1`, MIT), matching the installed base version; `docs/pins.json` pins **68** primary docs at that commit; `capabilities/pins.json` holds **16** capability pins (per `FOCUS.md`).
- **Planning documents:** `FOCUS.md` (northstar, immediate goal, milestones), `BASE-HARNESS.md` (M3.0 design recommendation: one DSH bundle `@local/dsh-aios-base-harness` with fixed intelligence, Coding Lab PM and request-pricing middleware), `PLAN-M3-BASE-HARNESS.md` (plan + runbook + price; **AWAITING OWNER ACCEPTANCE; no build, no bundle installed, no profile changed**), `PINNED-CAPABILITIES.md` (use, do not rebuild), `APP-RUNBOOK.md` and `APP-UI-CONTRACT.md` (M2.5 app model: one app = one project = one repo = one `app.json` = one `runbook.json` = one `ui.json` = one registry entry = one listing; one shell; Create App → … → Share state machine), `APP-MODEL.md` (source copy under `sources/ai-os-apps/.../strategy/`), `REPO-MANAGEMENT-MCP.md` (`aios-repo` intermediary + app registry; **M2.5 design, no MCP deployed**), `UI-CONVERSATION.md`, `DELIVERABLES.md`, `PROTECTION.md`, `EVIDENCE.md`.
- **Status of that planning:** M2.5 ("repo intermediary MCP + app packaging/UI contract") and M3.0 ("base harness bundle + request pricing middleware") are **design/recommendation; delivered for review, not built**; no app has been created, no app registry entry and no marketplace listing exist (`APP-RUNBOOK.md` status; `REPO-MANAGEMENT-MCP.md` status; `PLAN-M3-BASE-HARNESS.md` status).
- **Not in that planning set (found in code only):** the pinned planning read does **not** name `@local/dsh-aios-desktop-native` as the shell bundle and does **not** mention the live `aiosDesktopApps` Client service; its app seam is DSH `ui-conversation` + `ui.json`. That difference is carried into [aios-base-plugin-plan-2026-12-30.md](aios-base-plugin-plan-2026-12-30.md) §4.

The rest of this inventory records what is **live in the installed profile and this workspace** today; the plan draft reconciles it with the pinned planning.

## 1. The base: upstream DeepSeek Harness

| Fact | Value (source) |
|---|---|
| Repository | `https://github.com/deepseek-ai/deepseek-harness` — public, MIT, TypeScript (GitHub API, 2026-12-30) |
| Description | "DeepSeek Harness: Everything is a Plugin." (GitHub API; README) |
| Architecture | "built on an **everything-is-a-plugin** architecture and powered by [Cordis]" (README) |
| Release posture | "**developer preview** and iterating rapidly. **THERE WILL BE COMPATIBILITY-BREAKING CHANGES.**" (README) |
| Default branch | `master`; pushed 2026-12-29 (GitHub API) |
| Upstream `master` version | `0.4.1-alpha.1` (`package.json` on `master`, 2026-12-30) |
| Pinned upstream commit (`ai-os-merge-docs` `docs/pins.json`) | `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` = `0.4.0-rc.1` (2026-12-26) |
| Installed base version | `0.4.0-rc.1` for the `@deepseek-ai/*` base/official bundles in the profile (`plugin_manager list_bundles`) |
| Install / run | `npx @deepseek-ai/dsh web` or from source `pnpm install && pnpm run build && pnpm dsh web` (README); desktop packaging scripts exist for macOS/Linux/Windows (upstream `package.json`) |

**Upstream repository layout (root contents, 2026-12-30):** `apps/`, `packages/`, `native/`, `python/`, `vendor/`, `scripts/`, `website/`, `docs/`, `patches/`, `snapshots/`, plus build/test/config files.

- `apps/` (6 directories): `cli`, `desktop`, `desktop-host`, `desktop-publisher`, `plugin-market-generator`, `web`.
- `packages/` (56 package directories): for example `account`, `acp`, `api`, `attachment`, `boot`, `browser-use`, `bundle`, `client`, `compaction`, `computer-use`, `connector`, `context`, `core`, `credentials`, `deliverables`, `document`, `experimental`, `extensions`, `feedback`, `fs`, `goal`, `guard`, `host`, `identity`, `interaction`, `jobs`, `llm`, `lsp`, `mcp`, `plan`, `preset`, `ptc-runtime`, `sandbox`, `schedule`, `sdk`, `session`, `session-query`, `session-search`, `settings`, `shared-texture`, `shell`, `skill`, `spill`, `ssh`, `storage`, `subagent`, `subprocess`, `team`, `telemetry`, `terminal`, `test-support`, `todo`, `typert`, `util`, `web`, `workspace`.
- The base therefore already includes first-party packages for sessions, agents/LLM, permissions/approval, credentials, skills, MCP, plugin management, web/desktop hosts, and the plugin-market generator; "everything is a plugin" is the base's own design.

**Official/base bundles enabled in the desktop profile (10):** `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `@deepseek-ai/dsh-desktop-host`, `@deepseek-ai/dsh-experimental-voice-input-bundle`, `@deepseek-ai/dsh-experimental-auto-review`, `@deepseek-ai/dsh-experimental-inspector-profile`, `@deepseek-ai/dsh-experimental-plugin-market-bundle`, `@deepseek-ai/dsh-experimental-tool-worktree`, `@deepseek-ai/dsh-subagent-codex` (`0.2.1-rc.5`), `@deepseek-ai/dsh-client-ui-sidechat` (`0.4.0-rc.1`). All others are `0.4.0-rc.1`.

**Other available (disabled) upstream bundles in the profile (20):** alternate profiles (`dsh-acp-app`, `dsh-headless`, `dsh-sdk-app`, `dsh-sdk-minimal`, `dsh-sdk-preset`), official optional experimentals (read-aloud, CoT translation, badge skill, session titles, terminal, LiveShare, session search, timeline, forge/worktree, connectors, Office preview forwarding, session auto-resume, exec host), `dsh-cua-mcp`, and `dsh-subagent-claude-code` (availability `missing`). None of these is enabled.

## 2. The controlled bundle: `@local/dsh-aios-desktop-native`

| Fact | Value |
|---|---|
| Package | `@local/dsh-aios-desktop-native` v`0.1.0`, private |
| Source | this workspace; linked into the desktop profile's `node_modules/@local` and listed in `dsh.profile.bundles` |
| DSH integration | `dsh.bundle.patch: "./cordis.patch.yml"` and `dsh.client: { platform: "web", immediately: true, inject: [local, ui-session, ui-sidebar-right, ui-layout, ui-sidebar, ui-workspace] }` (`package.json`); it is a **plugin/bundle added to DSH**, not a fork of the base |
| Exports / files | `.`, `./client`, `./cordis.patch.yml`, `./package.json`, `./locale/*.json`, `./icon`; ships `index.js` (Host half), `client.js` (Client half), `lib/`, `cordis.patch.yml`, `locale/`, `docs/`, `spec/`, `examples/`, `icon.svg`, `README.md` |
| Profile link | enabled in the desktop profile; sidebar entry **AI OS Desktop (Native)** |
| Separate plugin in the same workspace | `examples/will-run` is a **separate** bundle/plugin `@local/dsh-will-run` v`1.0.0`, also enabled in the profile. It is part of this repository's examples but not the `@local/dsh-aios-desktop-native` bundle itself |

**What this bundle adds (from its README / developer API / client APPS registry):**

- The **AI OS Desktop shell**: desktop home, orb, slim footer with Chat launcher, virtual desktop strip, **Chat agents** switcher, right-side user/workspace Menu, Admin controls drawer, light/dark, profile chip, and the native DSH chat panes reused across surfaces.
- **Built-in apps** registered by the bundle's `APPS` array in `client.js` (12 entries): `open-chat`, `chat-browser`, `chat-canvas`, `project-manager`, `video-reviewer`, `profile`, `platform-accounts`, `memory`, `watchdog`, `api` (API Specs & Developer Guide), `design` (Design Settings), `deliverables`. The home desktop shows the primary work apps (Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Will Run); the others live under Admin controls/Menu. `examples/will-run` is the Will Run app, supplied by the separate `@local/dsh-will-run` plugin.
- **Content windows with chat**: the Watchdog app is rendered as a chat + content split inside the shell; its left chat pane is the native DSH chat and can render the owner decision cards. The "Watchdog chat" is therefore this bundle's chat pane inside the Watchdog window, not a separate upstream Watchdog chat product.
- **Host half features** (examples from docs/DEVELOPER_API.md and `index.js`): `GET /api/aios-watchdog/security` device checks, `/aios-watchdog/*` credential/connection/permission routes, local profile/onboarding and Identity MCP loopback (`lib/identity-mcp.js` with Twilio Verify SMS OTP for signup/login), chat decision artifacts (`/api/aios-chat/decisions`), Video Reviewer ledger, and developer API specification serving. These sit on top of DSH's Host/web server APIs.
- **Local preview boundaries**: the profiles/accounts store (`aios_profiles`) and local API keys are labelled local preview; the bundle does not provide hosted tenant auth or a separate DSH process per profile (ONBOARDING/DEVELOPER_API docs).

**What the bundle does not supply:** the base DSH runtime itself — session store/persistence, agent loop, LLM adapters, permissions/approval, base client UI primitives/sidebar/layout, MCP manager, etc. Those are the `@deepseek-ai/*` base bundles above. The bundle also does not implement the Watchdog administration backend (that is `@local/dsh-watchdog-admin`), the review gate (`@local/dsh-review-gate`), the project board/runbook service (`@local/dsh-project-office`), or the Plugin Marketplace service.

**Important for the "app marketplace" question:** the controlled bundle's built-in apps are a fixed code-level `APPS` array, and third-party apps register a descriptor at runtime through the `aiosDesktopApps` Client service (below). That service is a **UI registration registry**, not an install source or catalog: no app index file, marketplace feed, discovery listing or install/publish path for desktop apps was found. DSH's base models **plugins/bundles**, not AI OS "apps"; the desktop apps are UI surfaces registered on the Client, and each app currently arrives by installing its DSH plugin bundle. The pinned M2.5 planning (`APP-RUNBOOK.md` §7, `REPO-MANAGEMENT-MCP.md`) designs an app registry and `aios-repo` MCP for this layer, but that design is **not implemented**: no app registry, no `aios-repo` MCP and no listing exist in the installed profile.

### 2.1 How an app plugin attaches a UI shell — the product concept in code

The owner's product statement — **"our software lets users create apps that are plugins with a UI shell"** — matches the mechanism already shipped in this controlled bundle:

1. The controlled bundle (`@local/dsh-aios-desktop-native`) provides the **Client service `aiosDesktopApps`** (`client.js`: `const registry = createDesktopAppRegistry(); ctx.provide('aiosDesktopApps', registry)`; documented in `docs/DEVELOPER_API.md` §"Shell API" and `README.md` "Turn a plugin into an app"). The desktop subscribes to the registry live; registering adds the tile, disposing removes it. Built-in app ids are reserved; duplicate ids throw; ids must match `^[a-z0-9][a-z0-9._-]{1,63}$`.
2. Any **DSH Client plugin** — a normal DSH bundle with `dsh.bundle.patch` + `dsh.client` — injects `aiosDesktopApps` and calls `ctx.aiosDesktopApps.register({ id, title, description, icon, tone, glyph, player?, chat?, launch })`. The descriptor supports four launch kinds: **`window`** (render a React component inside an AI OS desktop window; the in-desktop app kind), **`companion`** (native right-Sidebar tab), **`panel`** (an existing plugin-owned DSH main panel), and **`action`** (a plugin callback). See `README.md`, `docs/APP_DEVELOPER_GUIDE.md`, `spec/desktop-shell-api.json` and the doc's copyable `examples/hello-desktop-app/`.
3. A real enabled example is **`@local/dsh-will-run`** (`examples/will-run/` in this workspace): its `package.json` is a DSH bundle (`dsh.bundle.patch: ./cordis.patch.yml`, `dsh.client.platform: web`, `inject: ['@deepseek-ai/dsh-client-ui-layout']`, `engines.dsh: >=0.4.0-rc.1 <0.5.0-0`); its `cordis.patch.yml` inserts one row `{ id: will-run, name: @local/dsh-will-run }`; its `src/plugin-ui.js` injects `['slots', 'aiosDesktopApps']` and registers `id: 'will-run'`, `player: true`, a pinned `chat` session, and `launch: { kind: 'window', defaultSize: {w:1120,h:820}, render: WillRunApp }`; its Host half `index.js` serves `/aios-will-run/shop` through DSH's `webServer`. It is a **separate plugin bundle** from the controlled shell, enabled in the same profile.
4. Therefore the working architecture is: **DeepSeek Harness base** (plugin loader/runtime/base UI) → **controlled AI OS Desktop shell bundle** (hosts the desktop, chat panes, Watchdog/admin windows and provides `aiosDesktopApps`) → **app plugins** (user-created or ours, each a DSH plugin bundle with a UI shell registered through `aiosDesktopApps`, optionally with a Host half). An app is a plugin bundle with a UI shell; the shell is itself a plugin/bundle on the base.

The current gap for "users create apps": there is no app-creation wizard, no app-project template packaged for users beyond the repo's `examples/hello-desktop-app/` and game runbook, no app permission/sandbox contract for third-party app plugins, and no app catalog. Today a user/developer creates a DSH plugin bundle and installs it in the DSH profile; the shell then shows its registered tile.

## 3. Enabled bundles in the installed desktop profile — full list (27)

Profile `package.json` lists 27 entries in `dsh.profile.bundles`; `plugin_manager list_bundles` reports the same 27 enabled (47 total including disabled). "Controlled" means our workspace; "local plugin" means a linked/custom bundle from another local source; "upstream" means `@deepseek-ai/*` from the DSH installation or profile dependency.

| # | Bundle | Version | Class / source | What it is (manifest description / observed role) |
|---|---|---|---|---|
| 1 | `@deepseek-ai/dsh-base` | 0.4.0-rc.1 | upstream base | Shared dsh core profile bundle: first patch layer of base-backed profiles |
| 2 | `@deepseek-ai/dsh-web-app` | 0.4.0-rc.1 | upstream base | Web/browser-surface bundle over dsh-base (frontend serving, UI glue) |
| 3 | `@deepseek-ai/dsh-desktop-host` | 0.4.0-rc.1 | upstream base | Private Node-mode host process for the Electron desktop application |
| 4 | `@deepseek-ai/dsh-experimental-voice-input-bundle` | 0.4.0-rc.1 | upstream official experiment | Voice input via DeepSeek cloud recognition or optional local SenseVoice |
| 5 | `@deepseek-ai/dsh-experimental-auto-review` | 0.4.0-rc.1 | upstream official experiment | Per-tool LLM authorization review for Auto permission preset |
| 6 | `@deepseek-ai/dsh-experimental-inspector-profile` | 0.4.0-rc.1 | upstream official experiment | Raw session logs and Chat node inspection |
| 7 | `@deepseek-ai/dsh-experimental-plugin-market-bundle` | 0.4.0-rc.1 | upstream official experiment | **Custom plugin indexes: a Discover tab that browses and installs bundles from plugin indexes** |
| 8 | `@deepseek-ai/dsh-experimental-tool-worktree` | 0.4.0-rc.1 | upstream official experiment | Model tool that creates and enters a new Git worktree |
| 9 | `@deepseek-ai/dsh-subagent-codex` | 0.2.1-rc.5 | upstream, profile dependency | Codex subagent provider |
| 10 | `@deepseek-ai/dsh-client-ui-sidechat` | 0.4.0-rc.1 | upstream, profile dependency | Branch a conversation into a side conversation in the right sidebar |
| 11 | `@local/dsh-aios-desktop-native` | 0.1.0 | **controlled bundle (this workspace)** | The AI OS Desktop shell, apps, Watchdog UI, profiles/Identity MCP, decision cards, Video Reviewer, etc. |
| 12 | `@local/dsh-project-office` | 0.29.0 | local plugin | Governed Coding Lab: visual board with goals, knowledge library, multi-repo registry, skills index, runbook library and reasoning watchdog; **provides the sidebar "Plugin Marketplace" catalog page** in its client |
| 13 | `@local/dsh-watchdog-admin` | 0.1.0 | local plugin | Host-owned Watchdog System Administration request/receipt and scoped-resource-copy boundary; owner approvals and credential entry backend |
| 14 | `@local/dsh-review-gate` | 1.3.0 | local plugin | Plan and completed-work review gate: 4-bucket checklist, JSON contract, 10 tools, 4 skills, local reviewer team, gate engine |
| 15 | `@local/dsh-dependency-hygiene` | 0.1.0 | local plugin | Dependency and secret hygiene orchestrator; fail-closed health report; role-scoped vault tokens via human-approved Watchdog |
| 16 | `@local/dsh-will-run` | 1.0.0 | local plugin (in this workspace `examples/will-run`) | Will Run game as an AI OS Desktop window plugin beside native Chat Assistant |
| 17 | `@local/dsh-aios-desktop` | 0.1.0 | local plugin (older) | AI OS Virtual Desktop environment as a DSH main-menu plugin (earlier shell; still enabled) |
| 18 | `@local/dsh-aios-shell-studio` | 0.1.0 | local plugin | AI OS Shell Studio: voice-first AI OS desktop shell, governance workspace, developer lab |
| 19 | `@local/dsh-token-monitor` | 0.1.0 | local plugin | Token Monitor: actual spend, model comparison and savings from session telemetry |
| 20 | `@local/dsh-supabase` | 0.2.1 | local plugin (repackaged third-party) | Supabase tools for DSH agents: PostgREST CRUD, SQL/DDL, RPC, Storage buckets/uploads (from `xiaolinlin360/dsh-supabase`) |
| 21 | `@local/mcp-supabase` | 1.0.0 | local plugin | MCP server for Supabase (no manifest description; packaged as a DSH MCP client row) |
| 22 | `@local/race-team-memory` | 0.1.0 | local plugin | Race Team constitution, current focus and Project Time from project memory; Memory & Health pane |
| 23 | `@local/dsh-interactive-learning` | 0.2.0 | local plugin | Why-first interactive learning games for DSH (e-bike battery/motor lab template) |
| 24 | `@local/dsh-microsoft-learn-mcp` | 1.0.0 | local plugin | Microsoft Learn documentation MCP server as `mcp__microsoft_learn__*` tools |
| 25 | `dsh-rea` | 1.2.0 | third-party adapter plugin | Registers the upstream REA (Reverse Engineer Anything) MCP server as `mcp__rea__*` tools; analysis is upstream's |
| 26 | `dsh-github-copilot-models` | 0.1.0 | third-party model plugin | GitHub Copilot sign-in (browser device code or PAT) and use of Copilot-account models as a model provider |
| 27 | `dsh-web-preview-panel` | 0.2.4 | local vendored fork | Side preview panel; vendored fork with local DSH 0.2.x compatibility patches |

Counts: **10 upstream + 1 controlled + 16 local/third-party = 27 enabled**. The 20 disabled entries are listed in §1. The profile also has a local **Identity MCP loopback** inside the controlled bundle and a **Coding Lab** project-office plugin; neither is a bundle from upstream.

## 4. What "Plugin Marketplace" means in this installation — two different surfaces

Two things currently carry the marketplace name; they are not the same product and neither is a designed registry for the AI OS Desktop.

| Surface | Provided by | What exists today | Evidence / status |
|---|---|---|---|
| **DSH plugin index / Discover tab** | Upstream bundle `@deepseek-ai/dsh-experimental-plugin-market-bundle` (enabled, 0.4.0-rc.1) plus the profile's `plugin-market` row (`@deepseek-ai/dsh-plugin-market`) | Experimental custom plugin indexes: a **Discover** tab that browses and installs **bundles** from plugin indexes. The profile config sets one index URL: `https://raw.githubusercontent.com/Platform-Economics/dsh-bundles/main/market/index.json`. That remote URL returned **HTTP 404** on 2026-12-30. A local clone of `dsh-bundles` has `market/index.json` with **3** plugin entries (`@glaudegode/dsh-director-research-kit`, `@glaudegode/dsh-plugin-factory`, `@glaudegode/dsh-plugin-monitor`). | `plugin_manager list_bundles` description; profile `cordis.patch.yml` `plugin-market.indexes`; web fetch 2026-12-30; local index read |
| **Coding Lab "Plugin Marketplace" sidebar page** | Local plugin `@local/dsh-project-office` v0.29.0 (client.js "Plugin Marketplace — the first-level catalog page", `libraryPanel`/`libraryTitle`) + a library API and market index in its config | A catalog/library page in DSH. Config: `libraryApi: https://glaude-gode-plugin-library.sparkling-sky-bb67.workers.dev` and `marketIndexPath` pointing to the local `dsh-bundles` market index. `plugin_library status`: configured, **670 entries**, sources installed 278 / market 3 / npm 246 / github 39, lastScanAt 2026-12-30T10:48:53Z; **last ingest failed** (`entries[107] (dsh-rea): tools may contain at most 100 items`), so lastIngest.ok = false. `pm_plugins tags`: 278 total, 252 enabled. | `@local/dsh-project-office` `client.js` lines 365–373; profile `cordis.patch.yml` project-office config; `plugin_library status`; `pm_plugins tags` |
| **AI OS Desktop "apps"** | Controlled bundle `@local/dsh-aios-desktop-native` (UI shell + `aiosDesktopApps` service) | 12 built-in surfaces in the `APPS` array (Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Profile, Platform Accounts, Memory, Watchdog, API, Design, Deliverables) plus separately installed app plugins that register through `aiosDesktopApps` (e.g. `@local/dsh-will-run`, `examples/hello-desktop-app` starter). **No app index, feed, install or publish path / app marketplace was found.** An app arrives by installing its DSH plugin bundle; the shell draws its registered tile. | `client.js` `APPS` array and `ctx.provide('aiosDesktopApps', registry)`; `examples/will-run/src/plugin-ui.js` registration; `docs/APP_DEVELOPER_GUIDE.md`; README |

**Factual conclusion for the owner's map:** in this installation, "marketplace" can mean (a) the upstream DSH **plugin index/Discover** mechanism, currently configured against a Platform-Economics `dsh-bundles` index whose remote URL is 404 and whose local copy has 3 entries, or (b) the Coding Lab **Plugin Marketplace/library** page from `@local/dsh-project-office`, backed by the 670-entry library service with an ingest error. Neither is an AI OS **app marketplace**; there is no base-level AI OS app registry. The controlled desktop's app model is: a user app is a DSH plugin bundle whose Client registers a UI shell through `aiosDesktopApps`; there is no catalog/install flow for those app plugins beyond installing the plugin bundle itself. The pinned M2.5 planning designs an app registry/listing sequence and `aios-repo` MCP, **none of it implemented**; the concrete registry hosting, URL and publish authority are not fixed there and remain with the deferred questions.

## 5. Facts relevant to the deferred P-22-01 questions (not answers)

- The base is **upstream DeepSeek Harness** (MIT, TypeScript, Cordis, "everything is a plugin"), and our desktop is one added bundle. The rest of the installed integration is plugins, as the owner stated.
- Base/plugin split is **not simply upstream vs ours**: the installed profile has **10 upstream bundles, 1 controlled bundle and 16 other local/third-party plugins**; the controlled workspace itself also contains a separate plugin (`@local/dsh-will-run`), and two older AI OS shell plugins (`@local/dsh-aios-desktop`, `@local/dsh-aios-shell-studio`) are still enabled.
- The installed base is `0.4.0-rc.1`; upstream `master` is `0.4.1-alpha.1` at fetch. The installed profile is a local link/dev profile, not a published bundle set.
- There is **no AI OS app marketplace** in the base or the controlled bundle. The two marketplace-named surfaces are a DSH **plugin index** (Discover) and a Coding Lab **plugin library** page; one has a 3-entry local index with a 404 remote URL, the other has 670 entries with a failed last ingest. The pinned M2.5 planning designs the app registry/listing sequence and `aios-repo` MCP, but none of it is implemented, and the registry hosting, URL and publish authority for shipping the controlled bundle are not fixed in the pinned planning read.
- No publish authority, registry URL, repository name/owner or source model is chosen or implied by this inventory.

## 6. Questions for owner review (open-ended, not multiple choice)

These are for discussion after the owner reads this draft; **none is a decision to record**.

1. Which of the 27 enabled bundles does the owner consider **ours/controlled** beyond `@local/dsh-aios-desktop-native` (e.g. is `@local/dsh-will-run` part of the controlled product; what about the older `@local/dsh-aios-desktop` and `@local/dsh-aios-shell-studio`)?
2. Which marketplace does the owner mean by "app marketplace": the DSH plugin index/Discover, the Coding Lab Plugin Marketplace/library page, or a new app catalog over DSH plugin bundles? What should it list (app plugins with UI shells?), and who may publish to it?
3. Should the controlled bundle be distributed as a DSH bundle/plugin, as an app inside DSH, or both? What is the target base version and update relationship to upstream (`0.4.0-rc.1` installed vs `0.4.1-alpha.1` upstream master)?
4. What is the user-facing app-creation contract: what does a user create (a DSH plugin bundle containing a Client module that registers through `aiosDesktopApps`), where does it live, how is it installed/enabled/updated, and what permissions/sandbox does an app get? (The existing repo guide `docs/APP_DEVELOPER_GUIDE.md` + `examples/hello-desktop-app` + `examples/will-run` are the starting evidence.)
5. Which local/third-party plugins need source/ownership/licence verification before any public distribution (the inventory above only reads manifests)?
6. What fact is missing from this draft that the owner needs before revisiting the deferred questions? (The lead can extend this inventory under T-856; no registry/marketplace design is started.)

---

**Related records:** board task **T-856** (this inventory); owner deferral **[2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json)**; deferred register **[2026-12-30-P-22-01.json](../../docs/updates/2026-12-30-P-22-01.json)** (unchanged, no answers recorded); reconciliation audit **[aios-plugin-distribution-review-reconciliation-2026-12-30.md](aios-plugin-distribution-review-reconciliation-2026-12-30.md)** §9.4.
