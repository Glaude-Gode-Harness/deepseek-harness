# AI OS Desktop, plugin and reference inventory — reviewer verification

**Status:** read-only reviewer artifact, **facts only**; no recommendations, no scope decision, no owner decision. Prepared 2026-12-30 against repository HEAD `1e86a6d`, installed desktop profile snapshot, and the committed inventory audit run `inv-94e7d8fbbd7a723a`. No code, plan, profile, install, publish or registry change was made.

**Purpose.** The prior T-856 draft ([aios-base-plugin-inventory-2026-12-30.md](aios-base-plugin-inventory-2026-12-30.md)) covers the 27 enabled profile bundles and the base/plugin split. It does **not** contain (a) the controlled bundle's full contents and seam map (inline app vs separate bundle vs MCP/plugin) or (b) a base/plugin/example/reference classification for all 63 items in the inventory audit. This document supplies those facts. It does not answer any P-22-01 question and does not select a registry, marketplace or repository model.

## 1. Two different inventories — do not add 27 and 63 together

| Dimension | Live installed product | 63-item migration scan |
|---|---|---|
| Source | `~/.dsh/profiles/desktop/package.json` + `cordis.patch.yml`; resolved plugin packages; this workspace | [aios-plugin-inventory-2026-12-29.json](aios-plugin-inventory-2026-12-29.json), run `inv-94e7d8fbbd7a723a`, scope v1.3.0 |
| Universe | 47 available bundles / **27 enabled** | 22 scope repositories: **6 primary sources scanned**, 16 reference-only pinned; **63 items** |
| Controlled shell | `@local/dsh-aios-desktop-native` v0.1.0, profile link to this workspace | **Not scanned.** This workspace is a local alias of `Glaude-Gode-Harness/ai-os-merge-docs`; it is not one of the six primary scan roots |
| Reference-only repositories | 16 pinned repository records in the separate reference register/cache | **0 items** — reference-only repositories are pin-verified, not content-scanned (`GAP-REFERENCE-PIN-ONLY`) |
| Status | Live dev profile; all six primary source snapshots are dirty | `COMPLETE` / `ELIGIBLE_FOR_OWNER_REVIEW`, with four declared coverage gaps |
| Inventory types | Bundles (27 enabled + 20 disabled/available) | Records: 14 bundle packages, 47 skill assets, 2 harness/workspace records |

**Consequence.** The 27-bundle list is the current product/profile inventory. The 63-item list is a point-in-time migration-source scan from six other repositories. The 63 items include **no** instance of `@local/dsh-aios-desktop-native`, and no reference-only repository item. A complete answer to "what is installed" plus "what is in the migration scan" needs both populations, and the 16 reference pins as a third layer.

## 2. Live bundle inventory — 47 available, 27 enabled

`plugin_manager list_bundles` returned `total: 47`. The profile lists the same 27 enabled entries. Classes below are factual origin/role labels, not ship recommendations.

| # | Bundle | Version | Class | Location / resolved source | Role and desktop connection |
|---:|---|---|---|---|---|
| 1 | `@deepseek-ai/dsh-base` | 0.4.0-rc.1 | upstream base | DSH installation | Core runtime, sessions, tools, plugin/MCP managers |
| 2 | `@deepseek-ai/dsh-web-app` | 0.4.0-rc.1 | upstream base | DSH installation | Web surface, UI host, webserver, MCP manager |
| 3 | `@deepseek-ai/dsh-desktop-host` | 0.4.0-rc.1 | upstream base | DSH installation | Desktop host process |
| 4 | `@deepseek-ai/dsh-experimental-voice-input-bundle` | 0.4.0-rc.1 | upstream official experiment | DSH installation | Voice input; the native shell's reply TTS calls the older shell host, not this bundle |
| 5 | `@deepseek-ai/dsh-experimental-auto-review` | 0.4.0-rc.1 | upstream official experiment | DSH installation | Per-tool model authorization review |
| 6 | `@deepseek-ai/dsh-experimental-inspector-profile` | 0.4.0-rc.1 | upstream official experiment | DSH installation | Session log / Chat node / Slot inspection |
| 7 | `@deepseek-ai/dsh-experimental-plugin-market-bundle` | 0.4.0-rc.1 | upstream official experiment | DSH installation | DSH Plugins → Discover (plugin index); profile config points at `Platform-Economics/dsh-bundles` `market/index.json` |
| 8 | `@deepseek-ai/dsh-experimental-tool-worktree` | 0.4.0-rc.1 | upstream official experiment | DSH installation | Worktree model tool |
| 9 | `@deepseek-ai/dsh-subagent-codex` | 0.2.1-rc.5 | upstream profile dependency | pnpm profile package | Codex subagent provider |
| 10 | `@deepseek-ai/dsh-client-ui-sidechat` | 0.4.0-rc.1 | upstream profile dependency | pnpm profile package | Right-sidebar side conversation |
| 11 | **`@local/dsh-aios-desktop-native`** | **0.1.0** | **controlled shell (this workspace)** | profile link → this repository | **AI OS Desktop**: 12 inline apps, Host routes, two loopback MCP servers, 3 packaged examples |
| 12 | `@local/dsh-project-office` | 0.29.0 | local plugin | link → `<source-root>/Harness/plugin` | Coding Lab PM, board/knowledge/runbooks/repos/skills, Plugin Marketplace library page; supplies project-office routes and `pm_*` + `plugin_library` tools |
| 13 | `@local/dsh-watchdog-admin` | 0.1.0 | local plugin | link → `<source-root>/WatchDogAdmin/.dsh-plugins/dsh-watchdog-admin` | Host-owned Watchdog admin boundary; provides `watchdogAdminHost`; serves `/api/watchdog-admin/*`; direct tools and 7 tools mirrored through the shell |
| 14 | `@local/dsh-review-gate` | 1.3.0 | local plugin | link → `<user-home>/OneDrive/Desktop/Hetibank/Coding Agent/.dsh-plugins/dsh-review-gate` | Plan/completed-work review tools and skills; no desktop UI |
| 15 | `@local/dsh-dependency-hygiene` | 0.1.0 | local plugin | link → `<source-root>/Harness/dep-hygiene` | `hyg_*` / `vault_*` tools; no desktop UI |
| 16 | `@local/dsh-will-run` | 1.0.0 | **separate app plugin (workspace example)** | link → this workspace `examples/will-run` | Registers **Will Run** tile through `aiosDesktopApps`; own Host route `/aios-will-run/shop` |
| 17 | `@local/dsh-aios-desktop` | 0.1.0 | local plugin (older shell) | link → `<source-root>/glaude-gode-v2/plugins/aios-desktop` | Older virtual desktop sidebar/main panel; still enabled; not called by the native shell |
| 18 | `@local/dsh-aios-shell-studio` | 0.1.0 | local plugin (older shell) | link → `<source-root>/AI-OS-SHELL` | Older shell sidebar/main panel; its Host `/aios-shell/api/tts` is called by the native shell for voice replies |
| 19 | `@local/dsh-token-monitor` | 0.1.0 | local plugin | link → `<source-root>/Harness/token-monitor` | `pm_token_usage`, `/token-monitor/usage`, sidebar panel; Project Manager app calls its usage route |
| 20 | `@local/dsh-supabase` | 0.2.1 | local plugin (repackaged third-party) | profile `file:` package → `<user-home>/OneDrive/Desktop/Hetibank/Coding Agent/.dsh-plugins/dsh-supabase` (pnpm store) | `supabase_*` direct tools; no MCP row |
| 21 | `@local/mcp-supabase` | 1.0.0 | local plugin | link → `<source-root>/Harness/mcp-supabase` | MCP client row for Supabase; enabled, `mcp__supabase__*` not present in this session |
| 22 | `@local/race-team-memory` | 0.1.0 | local plugin | link → `<source-root>/Harness/race-team-memory` | Race Team memory; adds DSH settings section, not the desktop Memory app |
| 23 | `@local/dsh-interactive-learning` | 0.2.0 | local plugin | link → `<source-root>/learning-games-plugin` | `learning_game` tool; no desktop UI |
| 24 | `@local/dsh-microsoft-learn-mcp` | 1.0.0 | local plugin | link → `<wsl-share>\Ubuntu-24.04\<wsl-home>\src\AI-OS-Harness\packages\microsoft-learn-mcp` | Microsoft Learn MCP; `mcp__microsoft_learn__*` visible |
| 25 | `dsh-rea` | 1.2.0 | third-party adapter | pnpm profile store | REA MCP adapter; enabled, `mcp__rea__*` not present in this session |
| 26 | `dsh-github-copilot-models` | 0.1.0 | third-party model plugin | pnpm profile store | GitHub Copilot model provider and settings |
| 27 | `dsh-web-preview-panel` | 0.2.4 | local vendored fork | profile `vendor/dsh-web-preview-panel` | Side preview panel; not a desktop app |

**Enabled class counts:** 10 upstream `@deepseek-ai/*` + 1 controlled shell + 1 separate app plugin (`will-run`) + 12 other local plugins + 3 third-party/vendored = **27**.

**The 20 disabled/available entries in the same 47-entry catalog:**
- 5 alternate profile bundles: `dsh-acp-app`, `dsh-headless`, `dsh-sdk-app`, `dsh-sdk-minimal`, `dsh-sdk-preset`.
- 14 optional/experimental bundles: `dsh-read-aloud-bundle`, `dsh-experimental-cot-translation-bundle`, `dsh-experimental-badge-skill-bundle`, `dsh-experimental-session-titles-bundle`, `dsh-experimental-terminal-bundle`, `dsh-experimental-liveshare`, `dsh-experimental-session-search`, `dsh-cua-mcp`, `dsh-timeline`, `dsh-experimental-forge-bundle`, `dsh-client-ui-connectors`, `dsh-office-frame-forwarding-bundle`, `dsh-session-auto-resume`, `dsh-client-ui-exec-host`.
- 1 missing: `dsh-subagent-claude-code` (availability `missing`).

**Marketplace/library surfaces observed live:**
- Coding Lab "Plugin Marketplace" library (`plugin_library status`): **670 entries**; sources installed 278 / market 3 / npm 246 / github 39 (sums to 566; the service does not reconcile these counts). `lastIngest.ok = false`: batch 3 rejected with `entries[107] (dsh-rea): tools may contain at most 100 items`. `pm_plugins tags`: **278 total, 252 enabled**.
- DSH Plugins → Discover index is configured in the profile to the `Platform-Economics/dsh-bundles` market index. T-856 reported the remote raw URL returned 404 and the local index held 3 `@glaudegode/*` entries; this review did not re-fetch the remote URL.

## 3. Controlled bundle — `@local/dsh-aios-desktop-native`

### 3.1 Identity and package boundary

| Fact | Value |
|---|---|
| Package | `@local/dsh-aios-desktop-native` v0.1.0, `private: true`, MIT |
| Installed link | desktop profile `node_modules/@local/dsh-aios-desktop-native` → this workspace `<workspace>`; enabled as **AI OS Desktop (Native)** |
| DSH manifest | `dsh.bundle.patch: ./cordis.patch.yml`; `dsh.client.platform: web`, `immediately: true`, six UI injections |
| Root patch | `cordis.patch.yml` inserts one row: `id: aios-desktop-native`, module `@local/dsh-aios-desktop-native` |
| Exports | `.` → `index.js`; `./client` → `client.js`; `./cordis.patch.yml`; `./package.json`; `./locale/*.json`; `./icon` → `icon.svg` |
| `files` | `index.js`, `client.js`, `lib`, `cordis.patch.yml`, `locale/*.json`, `docs`, `spec`, `examples`, `icon.svg`, `README.md` |
| Bundle gate | PASS (`bundle-manifest-gate --all`), warning `BUNDLE-LOCAL-IDENTITY`: local/private identity, local mode only, not publish-ready |

### 3.2 Files — workspace vs dry-run pack

Workspace has **407** files outside `.git`, `.review` and `node_modules`. The bundle gate's computed dry-run pack has **174** files:

| Area | Packed files | Contents |
|---|---:|---|
| Root | 6 | `package.json`, `README.md`, `icon.svg`, `cordis.patch.yml`, `index.js`, `client.js` |
| `lib/` | 5 | `identity-mcp.js`, `profiles.js`, `verification.js`, `watchdog-mcp.js`, `watchdog-policy.js` |
| `locale/` | 2 | `en.json`, `zh.json` |
| `docs/` | 68 | README/developer/onboarding/UI docs and **29 internal governance/audit files** under `docs/audits` (14), `docs/decisions` (3), `docs/updates` (12), plus other docs |
| `spec/` | 44 | desktop shell/API schemas, plugin-distribution schemas/migrations, prior slice specs |
| `examples/` | 49 | the three complete example bundle directories: `hello-desktop-app` 8, `pulsegrid` 13, `will-run` 28 (includes their tests/game assets and nested `package.json` files) |

**Packaging fact:** because `files` includes `examples`, `docs` and `spec`, the root tarball contains **three nested example packages** (all three `package.json` files) and the internal audit/decision/update docs. Not packed: `plans/`, `research/`, `scripts/`, `test/`, `services/`, `agents/`, `.dsh/`, `vault/`, `settings/`, `template/`, `research/`, `artifacts/`, `backups/`, `integrations/`, `extensions/`, `sidecar/`.

### 3.3 Host half — routes and loopback MCP servers

Route path constants in `index.js` (10):
- `GET /aios-watchdog/security` (device/security checks)
- `/aios-watchdog/credentials` (vault metadata; route answers 405 to non-read methods)
- `/api/aios-watchdog/connections`
- `/api/aios-watchdog/permissions`
- `/api/aios-chat/container`
- `/api/aios-chat/decisions`
- `/api/aios-profile` (GET and POST)
- `/aios-browser/capture`
- `/api/aios-video-reviewer`
- `/aios-video-reviewer/media`

The Host also registers the direct tool `video_reviewer`.

**Loopback MCP servers started by this bundle** (both authenticated loopback HTTP servers registered with `ctx.mcpManager`):

| Server | Tools | Visible in this session | Dependency / note |
|---|---|---|---|
| `watchdog` | 7: `admin_request_create`, `admin_request_get`, `admin_requests_list`, `activation_status`, `resource_copy_request`, `resource_copy_receipt`, `cloudflare_parity_inventory` | `mcp__watchdog__*` | Bridge to admin tool definitions; requires `watchdogAdminHost` from `@local/dsh-watchdog-admin`; returns 503 without it |
| `identity` | 2: `identity_verify_start`, `identity_verify_check` | `mcp__identity__*` | Twilio Verify SMS via the existing signup Worker; no OTP generated/stored locally; 3 starts per phone per 15 minutes |

### 3.4 The 12 built-in apps — all inline in `client.js`

The `APPS` array in `client.js` has 12 entries. All are rendered from code in the same bundle; none is a separate bundle package. "Dependency" below means a route/service call to another plugin, not app packaging.

| App id | Inline component | What it is | External route/service dependency | Excluded in web profile? |
|---|---|---|---|---|
| `open-chat` | Open Chat overlay | Native chat; tabs Chat, Trajectory, Statistics, Reasoning, Container | DSH sessions UI | no |
| `chat-browser` | `ChatBrowserApp` | Browser app | own Host `/aios-browser/capture` | **yes** |
| `chat-canvas` | `ChatCanvasApp` | Canvas app | DSH sessions UI | no |
| `project-manager` | `ProjectManagerApp` | Project Manager | `@local/dsh-project-office`: `/project-office/state`, `/agents`, `/control`; `@local/dsh-token-monitor`: `/token-monitor/usage` | no |
| `video-reviewer` | `VideoReviewerApp` | Video review | own Host `/api/aios-video-reviewer`, `/aios-video-reviewer/media`; `video_reviewer` tool | **yes** |
| `profile` | `ProfileApp` | Profile / onboarding | own Host `/api/aios-profile`; Identity MCP | no |
| `platform-accounts` | `PlatformAccountsApp` | Account switching | own Host `/api/aios-profile` | no |
| `memory` | `MemoryApp` | Memory entries | `@local/dsh-project-office`: `/project-office/state` (`knowledge`) | no |
| `watchdog` | `WatchdogApp` | Watchdog / admin controls | own security/vault/connections/permissions/decisions/container routes; `@local/dsh-watchdog-admin` `/api/watchdog-admin/approvals`, `/credentials`, `/sweep`, `watchdogAdminHost`; project-office state | **yes** |
| `api` | `ApiSpecsApp` | API specs / developer guide | inline bundle spec and client code | no |
| `design` | `DesignApp` | Design settings | inline shell theme | no |
| `deliverables` | `DeliverablesApp` | Deliverables surface | inline; excluded web profile | **yes** |

`WEB_PROFILE_EXCLUDED_APP_IDS = ['chat-browser', 'video-reviewer', 'deliverables', 'watchdog']`.
The user's screenshot shows the current desktop home with six tiles: **Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Will Run**, and the top bar with Developer Mode / Player Mode. Open Chat is the first inline tile; Will Run is the one external app tile.

There is no `admin` app id. Admin functions are spread across `profile`, `platform-accounts`, `memory`, `watchdog`, `api`, `design`, `deliverables` (and the user/workspace Menu).

### 3.5 Separate app plugins and examples

| Package | State | Location | Registration / Host |
|---|---|---|---|
| `@local/dsh-will-run` v1.0.0 | **enabled** | this workspace `examples/will-run` | Client calls `ctx.aiosDesktopApps.register({ id: 'will-run', launch: { kind: 'window', ... } })`; Host serves `/aios-will-run/shop`; packs 28 files |
| `@local/dsh-hello-desktop-app` v1.0.0 | not enabled | this workspace `examples/hello-desktop-app` | Client registers `id: 'hello-demo'`, `launch.kind: 'panel'`; packs 8 files |
| `@local/dsh-pulsegrid` v0.1.0 | not enabled | this workspace `examples/pulsegrid` | Client registers `id: 'pulsegrid'`, window launch; packs 13 files |

Only `@local/dsh-will-run` among the 27 enabled bundles registers a desktop app through `aiosDesktopApps`. The shell provides the `aiosDesktopApps` Client service; it is a live UI registration registry, not a package install source or app catalog. No app index/feed/install/publish path for desktop apps was found.

### 3.6 Enabled non-shell plugins that the desktop calls

| Desktop consumer | Route/service | Provider plugin | Source in profile/workspace |
|---|---|---|---|
| Project Manager app | `/project-office/state`, `/project-office/agents`, `/project-office/control` | `@local/dsh-project-office` | link `<source-root>/Harness/plugin` |
| Project Manager app | `/token-monitor/usage` | `@local/dsh-token-monitor` | link `<source-root>/Harness/token-monitor` |
| Memory app | `/project-office/state` | `@local/dsh-project-office` | link `<source-root>/Harness/plugin` |
| Watchdog app | `/project-office/state` | `@local/dsh-project-office` | link `<source-root>/Harness/plugin` |
| Watchdog app | `/api/watchdog-admin/approvals`, `/credentials`, `/sweep`; `watchdogAdminHost` | `@local/dsh-watchdog-admin` | link `<source-root>/WatchDogAdmin/.dsh-plugins/dsh-watchdog-admin` |
| Voice reply TTS | `/aios-shell/api/tts` | `@local/dsh-aios-shell-studio` | link `<source-root>/AI-OS-SHELL` |
| Current desktop shell | `/api/aios-profile`; own routes above | itself | this workspace |
| Project Manager / Settings / other panels | DSH slots | project-office, token-monitor, two older shells, preview panel, sidechat | outside the shell, in DSH UI |

### 3.7 MCP and tool surface attached to the current chat

| Connection/server | Provider | Transport / kind | Observed in this session |
|---|---|---|---|
| `watchdog` | controlled bundle loopback | MCP Streamable HTTP, loopback | `mcp__watchdog__*` visible |
| `identity` | controlled bundle loopback | MCP Streamable HTTP, loopback | `mcp__identity__*` visible |
| `cloudflare` | profile `mcp-manager` remote | streamable HTTP | `mcp__cloudflare__*` visible |
| `board` | profile `mcp-manager` remote (production race-team-findings Worker per profile comment) | streamable HTTP | `mcp__board__*` visible |
| `stripe` | profile `mcp-manager` remote | OAuth streamable HTTP | not visible |
| Microsoft Learn | `@local/dsh-microsoft-learn-mcp` | plugin MCP client | `mcp__microsoft_learn__*` visible |
| Supabase MCP | `@local/mcp-supabase` | plugin MCP client | not visible |
| REA | `dsh-rea` | plugin MCP adapter | not visible |
| `pm_*`, `plugin_library` | `@local/dsh-project-office` | direct tools | visible |
| `pm_token_usage` | `@local/dsh-token-monitor` | direct tool | visible |
| Watchdog admin tools | `@local/dsh-watchdog-admin` | direct tools | visible; 7 are duplicated as `mcp__watchdog__*` |
| Review gate tools | `@local/dsh-review-gate` | direct tools | visible |
| `hyg_*` / `vault_*` | `@local/dsh-dependency-hygiene` | direct tools | visible |
| `learning_game` | `@local/dsh-interactive-learning` | direct tool | visible |
| `supabase_*` | `@local/dsh-supabase` | direct tools | visible |
| `video_reviewer` | controlled bundle | direct tool | visible |

The local `pm_*` board and the remote `mcp__board__*` board are different stores. Neither P-22 board readback in this review contained tasks T-856/T-857/T-858 or goal G-192 (see the review memo).

## 4. Classification of all 63 inventory items

### 4.1 Taxonomy used

The scanner's own fields are `kind` (bundle, skill, harness), `ownerPlane` (marketplace_apps / system_governance) and `targetAction` (adapt / hold / exclude). It has **no** base/plugin/example/reference field. The overlay below is a reviewer classification from the observed record and path:

- **base** — non-plugin harness/workspace record. Both such records are harness/workspace artifacts, **not** the upstream DeepSeek Harness base (the upstream base is reference-only `deepseek-ai/deepseek-harness`, 0 scanned items).
- **plugin** — a DSH bundle package (`kind: bundle`) or a skill asset (`kind: skill`). A skill asset is not itself a bundle package; the plan's target layout allows a standalone skill only when packaged with its own manifest/patch.
- **example** — template/example asset (`plugins/_template/skills/example-seat`).
- **reference** — an item from a reference-only repository. **There are 0 such items**; the 16 reference-only repos are pin-verified only.

| Layer | Asset type | Count |
|---|---|---:|
| base | harness/workspace record (not a DSH base bundle) | 2 |
| plugin | bundle package | 14 |
| plugin | skill asset (not a bundle package) | 46 |
| example | template skill | 1 |
| reference | — | **0** |
| **Total** | | **63** |

**By source repository:** AI-OS-Harness 8 (1 bundle, 1 harness, 6 skills); AI-OS-SHELL 1 bundle; dsh-bundles 11 (4 bundles, 7 skills); dsh-race-team 1 bundle; Glaude-Gode-Harness 5 bundles; glaude-gode-v2 37 (2 bundles, 1 harness, 34 skills).

**By audit targetAction:** bundle adapt 10, bundle hold 4, skill adapt 47, harness exclude 2.

**Duplicate identities in the 63:** 13 same-kind/same-name pairs — 2 bundles (`dsh-race-team` in AI-OS-Harness and dsh-race-team; `@local/dsh-project-office` in Glaude-Gode-Harness `plugin` and glaude-gode-v2 `plugins/coding-lab`) and 11 glaude-gode-v2 skills present under both `bundle/skills/<name>` and `plugins/<name>/skills/<name>` (gate-review, handoff-manager, lap-card, lead, project-interviewer, repo-publishing, repo-repair, repo-review, repo-supervisor, supervisor, two-loops). The audit lists both copies as separate items.

### 4.2 The 63 items

| # | Layer | Asset type | Repository | Path | Name @ version | Target action | Notes |
|---:|---|---|---|---|---|---|---|
| 1 | plugin | bundle package | `Glaude-Gode-Harness/AI-OS-Harness` | `.` | dsh-race-team @ 0.1.0 | hold | same name also at `Platform-Economics/dsh-race-team@.` |
| 2 | base | harness/workspace record (not a DSH base bundle) | `Glaude-Gode-Harness/AI-OS-Harness` | `seats/workspaces` | workspaces | exclude |  |
| 3 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/ai-first-research-library` | ai-first-research-library | adapt |  |
| 4 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/design-layout` | design-layout | adapt |  |
| 5 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/github-repo-delivery` | github-repo-delivery | adapt |  |
| 6 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/onboarding-research` | onboarding-research | adapt |  |
| 7 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/publishing` | publishing | adapt |  |
| 8 | plugin | skill asset (not a bundle package) | `Glaude-Gode-Harness/AI-OS-Harness` | `skills/race-team-guardrails` | race-team-guardrails | adapt |  |
| 9 | plugin | bundle package | `Glaude-Gode-Harness/AI-OS-SHELL` | `.` | @local/dsh-aios-shell-studio @ 0.1.0 | hold | older shell plugin, enabled |
| 10 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `design/dsh/design-gate/skills/design-gate` | design-gate | adapt |  |
| 11 | plugin | bundle package | `Platform-Economics/dsh-bundles` | `design/dsh/design-gate` | @glaudegode/dsh-design-gate @ 0.1.0 | adapt | existing @glaudegode publisher entry |
| 12 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `director/dsh/director-research-kit/skills/package-marketplace-plugin` | package-marketplace-plugin | adapt |  |
| 13 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `director/dsh/director-research-kit/skills/vertical-research` | vertical-research | adapt |  |
| 14 | plugin | bundle package | `Platform-Economics/dsh-bundles` | `director/dsh/director-research-kit` | @glaudegode/dsh-director-research-kit @ 1.0.5 | adapt | existing @glaudegode publisher entry |
| 15 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-factory/skills/audit-chatgpt-plugin` | audit-chatgpt-plugin | adapt |  |
| 16 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-factory/skills/create-chatgpt-plugin` | create-chatgpt-plugin | adapt |  |
| 17 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-factory/skills/publish-chatgpt-plugin` | publish-chatgpt-plugin | adapt |  |
| 18 | plugin | bundle package | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-factory` | @glaudegode/dsh-plugin-factory @ 0.2.1 | adapt | existing @glaudegode publisher entry |
| 19 | plugin | skill asset (not a bundle package) | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-monitor/skills/monitor-runbook` | monitor-runbook | adapt |  |
| 20 | plugin | bundle package | `Platform-Economics/dsh-bundles` | `factory/dsh/plugin-monitor` | @glaudegode/dsh-plugin-monitor @ 0.2.1 | adapt | existing @glaudegode publisher entry |
| 21 | plugin | bundle package | `Platform-Economics/dsh-race-team` | `.` | dsh-race-team @ 0.1.0 | hold | same name also at `Glaude-Gode-Harness/AI-OS-Harness@.` |
| 22 | plugin | bundle package | `Platform-Economics/Glaude-Gode-Harness` | `dep-hygiene` | @local/dsh-dependency-hygiene @ 0.1.0 | adapt |  |
| 23 | plugin | bundle package | `Platform-Economics/Glaude-Gode-Harness` | `mcp-supabase` | @local/mcp-supabase @ 1.0.0 | adapt |  |
| 24 | plugin | bundle package | `Platform-Economics/Glaude-Gode-Harness` | `plugin` | @local/dsh-project-office @ 0.29.0 | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/coding-lab`; enabled as @local/dsh-project-office |
| 25 | plugin | bundle package | `Platform-Economics/Glaude-Gode-Harness` | `race-team-memory` | @local/race-team-memory @ 0.1.0 | hold |  |
| 26 | plugin | bundle package | `Platform-Economics/Glaude-Gode-Harness` | `token-monitor` | @local/dsh-token-monitor @ 0.1.0 | adapt |  |
| 27 | base | harness/workspace record (not a DSH base bundle) | `Platform-Economics/glaude-gode-v2` | `.` | glaude-gode-v2 @ 0.0.0 | exclude |  |
| 28 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/gate-review` | gate-review | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/gate-review/skills/gate-review` |
| 29 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/handoff-manager` | handoff-manager | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/handoff-manager/skills/handoff-manager` |
| 30 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/lap-card` | lap-card | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/lap-card/skills/lap-card` |
| 31 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/lead` | lead | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/lead/skills/lead` |
| 32 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/project-interviewer` | project-interviewer | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/project-interviewer/skills/project-interviewer` |
| 33 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/repo-publishing` | repo-publishing | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/repo-publishing/skills/repo-publishing` |
| 34 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/repo-repair` | repo-repair | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/repo-repair/skills/repo-repair` |
| 35 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/repo-review` | repo-review | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/repo-review/skills/repo-review` |
| 36 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/repo-supervisor` | repo-supervisor | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/repo-supervisor/skills/repo-supervisor` |
| 37 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/supervisor` | supervisor | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/supervisor/skills/supervisor` |
| 38 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `bundle/skills/two-loops` | two-loops | adapt | same name also at `Platform-Economics/glaude-gode-v2@plugins/two-loops/skills/two-loops` |
| 39 | example | template skill | `Platform-Economics/glaude-gode-v2` | `plugins/_template/skills/example-seat` | example-seat | adapt |  |
| 40 | plugin | bundle package | `Platform-Economics/glaude-gode-v2` | `plugins/aios-desktop` | @local/dsh-aios-desktop @ 0.1.0 | adapt | older desktop plugin, enabled |
| 41 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/board-seat/skills/board-seat` | board-seat | adapt |  |
| 42 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/cf-host/skills/cf-host` | cf-host | adapt |  |
| 43 | plugin | bundle package | `Platform-Economics/glaude-gode-v2` | `plugins/coding-lab` | @local/dsh-project-office @ 0.29.0 | adapt | same name also at `Platform-Economics/Glaude-Gode-Harness@plugin` |
| 44 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/coding-runbook/skills/coding-runbook` | coding-runbook | adapt |  |
| 45 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/gate-review/skills/gate-review` | gate-review | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/gate-review` |
| 46 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/handoff-manager/skills/handoff-manager` | handoff-manager | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/handoff-manager` |
| 47 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/lap-card/skills/lap-card` | lap-card | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/lap-card` |
| 48 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/lead/skills/lead` | lead | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/lead` |
| 49 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/plan-review/skills/plan-review` | plan-review | adapt |  |
| 50 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/planning-runbook/skills/planning-runbook` | planning-runbook | adapt |  |
| 51 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/preflight-check/skills/preflight-check` | preflight-check | adapt |  |
| 52 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/project-interviewer/skills/project-interviewer` | project-interviewer | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/project-interviewer` |
| 53 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/repo-publishing/skills/repo-publishing` | repo-publishing | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/repo-publishing` |
| 54 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/repo-repair/skills/repo-repair` | repo-repair | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/repo-repair` |
| 55 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/repo-review/skills/repo-review` | repo-review | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/repo-review` |
| 56 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/repo-supervisor/skills/repo-supervisor` | repo-supervisor | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/repo-supervisor` |
| 57 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/review-a-lap/skills/review-a-lap` | review-a-lap | adapt |  |
| 58 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/runbook-preflight/skills/runbook-preflight` | runbook-preflight | adapt |  |
| 59 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/sign-off/skills/sign-off` | sign-off | adapt |  |
| 60 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/supervisor/skills/supervisor` | supervisor | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/supervisor` |
| 61 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/track-observer/skills/track-observer` | track-observer | adapt |  |
| 62 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/two-loops/skills/two-loops` | two-loops | adapt | same name also at `Platform-Economics/glaude-gode-v2@bundle/skills/two-loops` |
| 63 | plugin | skill asset (not a bundle package) | `Platform-Economics/glaude-gode-v2` | `plugins/verify-changes/skills/verify-changes` | verify-changes | adapt |  |

Machine-readable copy: [aios-plugin-inventory-63-classification-2026-12-30.csv](aios-plugin-inventory-63-classification-2026-12-30.csv). Identifiers are the audit's `itemId`; repository paths are repo-relative. The audit has all six primary sources with `dirty: true`; these are point-in-time working-tree snapshots, not clean-checkout pins.

## 5. Reference-only pins — 16 repositories, 0 scanned items

All 16 verified in the frozen cache at `<reference-cache>` on this review: `reference-cache.mjs --check` returned checked 16, verified 16, unverified 0, global errors 0. Each repository has a clean detached checkout at the commit whose tree matches the recorded tree hash. They are reference-only; their contents are not item-scanned, and their pins never enter the registry.

| Repository | Pinned commit | Tree hash | Cache directory label |
|---|---|---|---|
| `cloudflare/api-schemas` | `e4aa4bb26d48b0433245e61b439c281206375992` | `9589b00c25c061c67a352a0e291a1be569db2fd8` | `cloudflare__api-schemas` |
| `cloudflare/chanfana` | `9d081bd4eb2ec59955f0842152a5d5ad3ea8404d` | `cf4b56f42e09200a85bec20ab32975fe1bf0f9c7` | `cloudflare__chanfana` |
| `cloudflare/cloudflare-docs` | `b344eabda5a7a57fab3d337807dd3d6de90670c8` | `5cc9a3a2203879a828390ed874bd361936b186dd` | `cloudflare__cloudflare-docs` |
| `cloudflare/cloudflare-os` | `f348329877d85e98087aa80f5ff984f1d20b2b67` | `7195924b3146f9d8e6bc19802669db7635e144c3` | `cloudflare__cloudflare-os` |
| `cloudflare/cloudflare-os-starter` | `5e0f4af6f3e5b6db8dcbfaf05598109267778e48` | `e02db8c7f26bab6ed4b8e6415a2cd2ccafd2bcab` | `cloudflare__cloudflare-os-starter` |
| `cloudflare/cloudflare-os-workshop` | `7478a241b84c054d1aadb39493a9944f8752c05f` | `638e38c134119203c77acacc0efd8365695306a3` | `cloudflare__cloudflare-os-workshop` |
| `cloudflare/gatelogic` | `aceb09df3accf6f8a31f7edc1aa7db0ecb6711a6` | `54664b506a6c84f04db2ae2a889d80636d1584e1` | `cloudflare__gatelogic` |
| `cloudflare/security-audit-skill` | `ff8913ca900023b4b50b7d0db54fb9c321d7d29f` | `5d52e76930018cd663e3b1cbc6c4d99415bf3915` | `cloudflare__security-audit-skill` |
| `cloudflare/templates` | `9674298a122ac464f8d4d8d2b38c3491d6b35d18` | `52f8dcb4e12fce581dcf0e28613c0e1d7128ff9e` | `cloudflare__templates` |
| `cloudflare/workers-graphql-gateway-example` | `0d7f6cd8ce84926801b67947a9990fa342d46104` | `d2ca4d81bfb9d3ad420d14026d45a854396ba717` | `cloudflare__workers-graphql-gateway-example` |
| `cloudflare/workers-sdk` | `d60b13aa4ecf7a240ec745423cbc956915d152ed` | `a5a5fa55ed40c3fb58ba978e3bc4b1c80889c5fa` | `cloudflare__workers-sdk` |
| `deepseek-ai/deepseek-harness` | `da0d9842537f4ce472691d53ad9467eaa5a0b0a8` | `7af730822488501dfada892ac749a314c2ee5547` | `deepseek-ai__deepseek-harness` |
| `Glaude-Gode-Harness/AI-OS-Governance` | `5bef95c22961d100ad7f972595095f89507a86ff` | `e675daf0509276bfea9eb1e27bba2b6358213595` | `Glaude-Gode-Harness__AI-OS-Governance` |
| `Glaude-Gode-Harness/ai-os-merge-docs` | `fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc` | `20526975829b2d4c041862fbec27f2ecb766ae08` | `Glaude-Gode-Harness__ai-os-merge-docs` |
| `Glaude-Gode-Harness/Design-Skills` | `209b204d31022ce7e669604e0bf6a1d8d99ec143` | `3a4bbbcd11c1c299e328919ced8344deeee43a4f` | `Glaude-Gode-Harness__Design-Skills` |
| `Platform-Economics/Assumable-Loan-Marketplace` | `eabff3d1444f0425a78fdda7eaf1bca4063b2427` | `f4b15d0248e13b7f9e9820c51349b3bab88f6983` | `Platform-Economics__Assumable-Loan-Marketplace` |

Aliases/notes (from scope v1.3.0): `Glaude-Gode-Harness/app-builders` → fork alias of `cloudflare/templates` (not a separate pin); `Glaude-Gode-Harness/cloudflare-os-starter-2` → import-snapshot alias under `cloudflare/cloudflare-os-starter` (removed from pins/cache); five local copy/worktree hints are mapped in `localAliases` and not scanned separately.

## 6. Limits of this inventory

- It is a **point-in-time snapshot** (profile, workspace and audit run `inv-94e7d8fbbd7a723a`), not a guarantee of the next minute. No bundle was enabled/disabled/installed to test behaviour; route-breakage claims are inferred from fetch/route ownership.
- The 63-item classification is a reviewer overlay on the scanner's snapshot; it does not change the audit, the scope, or any `targetAction`.
- No licence, authorship or source audit was performed for local/third-party packages beyond reading manifests and the audit's recorded notes. No secrets or credential values were read or written.
- The remote DSH Discover index was not re-fetched; the 404/3-entry statement is carried from T-856. Missing-tool causes for `mcp__rea__*`, `mcp__supabase__*` and `mcp__stripe__*` were not diagnosed.
- Nothing here answers a P-22-01 question, chooses a target repository, or authorizes Phase 2, publish, deploy, install or profile mutation.
