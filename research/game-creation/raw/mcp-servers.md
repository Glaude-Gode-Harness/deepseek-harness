# Game-creation MCP servers — Roblox, Unity, Godot, Blender, Unreal, PlayCanvas, and browser QA

- **Project:** P-27 / G-187 — AI OS Desktop (owner request: research "MCP servers for games like Roblox"; build games as AI OS Desktop plugins)
- **Shared task:** `task-2` — research raw notes; owner `mcp-research`
- **Research window:** 2026-12-29 UTC. All sources were read on that date unless marked otherwise.
- **Scope of this file:** game-creation MCP servers and browser/game-testing MCP servers. Engine/platform landscape (non-MCP) is covered by another teammate.
- **What was not done:** no MCP server was installed or connected, no game was built, no credential was used, no money was spent. Statements about "fit for AI OS Desktop" are documentary analysis, not connection test results.

## 0. Bottom line

1. **Roblox is not community-only any more.** Roblox ships an **official, built-in Roblox Studio MCP server** with official Creator Hub docs (pages last updated 2026-12-18) and official announcements in December 2026. It runs as a local **stdio** process launched by the MCP client and talks to an open Roblox Studio session. Community Roblox servers also exist, but the official server is the primary answer.
2. **"Roblox Open Cloud MCP" is not a separate official server in this pass.** Roblox documents **`open_cloud_invoke`**, a tool added by the Studio MCP server that calls Open Cloud REST APIs on the user's behalf with per-game, user-approved permissions and no API key pasted into the client.
3. **The other engines have moved too.** Unity's in-Editor MCP server in the AI Assistant package is **deprecated**; the official replacement is the **Unity CLI MCP mode** (`unity mcp configure`). **Unreal Engine 5.8** ships an official **experimental** built-in Unreal MCP (local HTTP only, no auth). PlayCanvas maintains an org-owned editor MCP server. Unity's most popular option remains the community **CoplayDev/unity-mcp**; Godot and Blender are community projects (Blender's repo is now `ahujasid/mcp-for-blender`, GPL-3.0).
4. **None of these puts a game inside AI OS Desktop.** They give an agent tools to drive an external editor/browser. AI OS Desktop's Watchdog Connections register MCP servers as `mcp__<name>__*` tool groups; the game continues to live in Roblox Studio, Unity, Godot, Blender, Unreal, PlayCanvas, or a browser.
5. **For v1 plugin games, the only MCP category worth considering is optional browser QA** — Microsoft Playwright MCP and Google Chrome DevTools MCP. Roblox/Unity/Godot/Blender/Unreal/PlayCanvas MCP servers are authoring accelerators for external engines, not a plugin runtime.

## 1. Method and evidence standard

**Primary sources used:** official vendor documentation (Roblox Creator Hub, Roblox Developer Forum announcements, Unity Docs, Epic Developer Community, PlayCanvas repo, Chrome DevTools repo), GitHub repository metadata via the GitHub REST API, raw `README.md`/docs files, the npm registry (`registry.npmjs.org/<pkg>/latest`), PyPI JSON, and local project docs at `docs/WATCHDOG.md`.

**Labels used in this file:**

| Label | Meaning |
|---|---|
| **OFFICIAL** | Documented/published by the engine or browser vendor itself (Roblox, Unity, Epic, PlayCanvas org, Microsoft, Google/ChromeDevTools). |
| **COMMUNITY** | Third-party open-source project; not affiliated with the engine vendor unless stated. |
| **UNVERIFIED** | Could not be confirmed from a primary source in this pass; treat as unknown, not as fact. |

**Rules applied:** repository counts and versions are a **point-in-time snapshot on 2026-12-29 UTC** from GitHub/npm/PyPI; stars are not a quality or security measure. A capability is only stated when a primary doc/README states it. When something could not be confirmed, this file says **"not verified"** rather than guessing. No repository, star count, download count, version, or command was invented.

## 2. Roblox — the truth about Roblox MCP

### 2.1 Verdict: OFFICIAL, built into Roblox Studio

**Yes — Roblox has an official Studio MCP server and official MCP documentation.** The server is **built into Roblox Studio**; there is no separate npm/PyPI package or open-source repository from Roblox to install. Primary sources:

- [Connect to the Roblox Studio MCP server](https://create.roblox.com/docs/en-us/studio/mcp.md) — Creator Hub docs, page `last_updated: 2026-12-18T21:25:22Z`, fetched 2026-12-29.
- [Use Open Cloud with the Studio MCP server](https://create.roblox.com/docs/en-us/studio/mcp-open-cloud.md) — Creator Hub docs, same `last_updated`, fetched 2026-12-29.
- [Studio Updates: Better Studio Performance and New MCP Capabilities](https://devforum.roblox.com/t/studio-updates-better-studio-performance-and-new-mcp-capabilities/5035671) — Roblox Developer Forum Announcements, posted 2026-12-16, updated 2026-12-17 and 2026-12-25, by the Roblox Studio Team (staff accounts `crowsegg`, `DevOdysseus`).
- [AI on Roblox — accelerated workflows](https://create.roblox.com/docs/en-us/ai/accelerated-workflows.md) — Creator Hub AI landing page explicitly points MCP-aware clients at the Studio MCP server.
- [Roblox staff Q&A on Assistant and MCP](https://create.roblox.com/docs/en-us/videos/assistant-mcp-server-and-more-roblox-staff-q-a) (published 2026-03-31) and [How to start coding with AI on Roblox (MCP)](https://create.roblox.com/docs/en-us/videos/how-to-start-coding-with-ai-on-roblox-mcp) (published 2026-06-11) show the feature has been publicising since at least March 2026.

| Field | Verified value |
|---|---|
| Maintainer | Roblox Corporation / Roblox Studio team |
| Distribution | Built into the latest Roblox Studio; no standalone package |
| License | Proprietary/commercial Roblox Studio terms; no open-source repo or license file was found (not open source) |
| Transport | Local process, **stdio** transport; one server process manages one Studio session; multiple Studio instances addressed by `studio_id` |
| Launch / config (Windows) | `cmd.exe /c %LOCALAPPDATA%\Roblox\mcp.bat` |
| Launch / config (macOS) | `/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP` |
| Enable in Studio | Assistant → **…** → **Manage MCP Servers** → turn on **Enable Studio as MCP server**; green indicator shows connected clients |
| Quick connect clients named in docs | Antigravity, Codex CLI, Claude Code, Claude Desktop, Cursor, Gemini CLI, VS Code; any stdio-capable client can use the JSON/CLI config |
| Version | "Latest version of Roblox Studio" required; version number not captured (not verified) |

### 2.2 What the official Studio MCP server automates

From the official tool table ([docs](https://create.roblox.com/docs/en-us/studio/mcp.md)):

- **Scripts:** `script_read`, `multi_edit` (creates a script if the target path does not exist), `script_search`, `script_grep`.
- **Data model:** `search_game_tree`, `inspect_instance`, and an agent `subagent` type for exploration/playtesting.
- **Luau execution:** `execute_luau` in Edit, Client, or Server datamodels.
- **Playtesting and QA:** `get_studio_state`, `start_stop_play`, `get_console_output`, `screen_capture` (also video recording during playtests), `character_navigation`, `user_keyboard_input`, `user_mouse_input`.
- **Content generation / assets:** `generate_animation`, `generate_mesh`, `generate_material`, `generate_procedural_model`, `wait_job_finished`, `generate_avatar`, `search_asset`, `insert_asset`, `upload_image`, `store_image`.
- **Place management:** `list_place`, `open_place`, `save_place`, `close_place`; works from the Studio Start Page without a place already open. `save_place` saves but never publishes.
- **Sessions and docs:** `list_roblox_studios`, `skill`, `http_get` (allowlisted Roblox docs), `submit_feedback` (sends feedback without source code, personal info, or credentials, per docs).

The 2026-12-16 announcement and its updates add: editing during playtests, automatic agent permission requests (`get_permissions`, `request_permission_change`), agents opening/saving/publishing places (publish needs `universe:write` and `universe:publish` permissions and user confirmation), background playtests at full frame rate, and building/testing plugins in one session via MCP-only plugin APIs. Known limitations stated by Roblox: first save of a new place is manual; agents cannot save during a playtest; agents cannot publish a place in a Team Create session; Open Cloud calls and skills need an open place.

### 2.3 What Open Cloud covers, and how it relates to the Studio MCP server

There is **no separate official standalone "Open Cloud MCP" server verified in this pass**. The official design is an `open_cloud_invoke` tool **inside the Studio MCP server** ([Open Cloud with the Studio MCP docs](https://create.roblox.com/docs/en-us/studio/mcp-open-cloud.md)):

- Parameters: `method` (GET/POST/PUT/PATCH/DELETE), `endpoint` (path under `https://apis.roblox.com`, including query string), `body`, `scopes`, `files` (multipart uploads from approved folders). Studio injects the credentials; the MCP client "never sees or handles credentials".
- Permissions are saved to the user's Roblox account **per game** and enforced by Studio on every request. Only the user can change them; the client cannot enable them itself (it can request changes, which the user approves in Studio).
- Access levels: **Safe**, **Balanced** (every game starts here), **Full access**, **Custom**. Sections cover looking at the game (`universe:read`, analytics, place/instance read), editing/publishing (`universe:write`, `universe.place:write`, `universe-places:write`), players/social, save & load data (data stores/memory stores via `execute_luau`), internet access (`Network` capability + HTTP domain allowlist), assets (`asset:*`), money & monetization (developer products, game passes, ads), player consequences (bans), and security & credentials (secrets, cloud Luau execution).
- **Unavailable to MCP clients:** some scopes cannot be granted (docs name `universe-datastores.control:*`, `universe-datastores.objects:create`, analytics alerts) — use the Creator Dashboard or an API key. Some endpoints reject the Studio token even when the scope is enabled; the client reports and suggests another route.
- Data stores/memory stores are reached through `DataStoreService`/`MemoryStoreService` in `execute_luau`, not through Open Cloud, and additionally require the game setting **Enable Studio Access to API Services**. Roblox warns that these are **live** data stores and writes change real player data.
- Uploads from approved folders create permanent assets owned by the game owner; Open Cloud cannot archive/delete them — use the Creator Dashboard. The user approves upload folders and remains responsible for what is uploaded.

**Division of labour (summary):** Studio MCP tools automate the **Studio editor and playtest session** (scripts, instances, Luau, input, screenshots, places, plugins). `open_cloud_invoke` covers **live game/account management** through Open Cloud REST (game settings, analytics, assets, monetization, bans, secrets, etc.), subject to the per-game permissions and the exclusions above. The community server (below) is the only route seen here that uses a pasted Open Cloud API key directly for monetization/experience settings.

### 2.4 Auth and security model — read before connecting anything

- **Trust boundary:** Roblox warns: "MCP clients can read and modify content in any place you can open in Studio, not only the place you have open. Make sure to only connect clients you trust." The server has no OAuth flow; its protection is the local stdio channel plus Studio's per-game MCP permissions.
- **High-impact permissions:** Roblox explicitly warns that money & monetization, player consequences, security & credentials, `universe:write`, and `universe-places:write` can cost Robux, affect players, or publish to the live game. Enable only for a task and disable afterwards.
- **Publishing:** from the 2026-12-25 update, publishing an existing Team Create place via `execute_luau` (`AssetService:SavePlaceAsync({SaveWithoutPublish = false})`) is possible; the agent asks for confirmation and needs `universe:write` + `universe:publish`. Team Create places cannot be published by the agent (limitation).
- **Prompt-injection surface:** an agent reading game content, asset names/descriptions, or web docs fetched via `http_get` can be steered by that content; per-game permission ceilings and human approval of permission requests are the main mitigations.
- **Operational rough edges (as of read date):** a 2026-12-17 bug report on the forum (`Edit datamodel is not available in Play mode`, Studio 0.751.0.7511587) shows the new "edit during playtest" capability was not working for at least one user. Roblox's plugin APIs are described as "MCP only for now" and evolving.

### 2.5 Community Roblox servers (verified example; not required if the official server fits)

- **[Chrrxs/robloxstudio-mcp](https://github.com/Chrrxs/robloxstudio-mcp)** — **COMMUNITY**, MIT, created 2026-05-23, last push 2026-12-19, **472 stars / 63 forks** (GitHub API, read 2026-12-29). npm `@chrrxs/robloxstudio-mcp`; client config: `npx -y @chrrxs/robloxstudio-mcp@latest --auto-install-plugin` (stdio; auto-installs a Studio plugin). Its README advertises live server/client Luau eval, breakpoints, runtime logs, solo/multi-client playtests, memory/profiler capture, viewport screenshots/video, Creator Store asset search, and monetization/experience management that **requires an Open Cloud API key**. It also ships a read-only "Inspector edition". README says it is based on `boshyxd/robloxstudio-mcp` v2.7.0. Not affiliated with Roblox; less suitable than the official server for least-privilege Open Cloud because the API key grants whatever scopes it carries ("the agent can use every permission the key grants").
- Other npm packages using Roblox/MCP names were visible in index results (for example `@weppy/roblox-mcp`, `roblox-mcp-pro`, `@aaronalm19/roblox-mcp`); they were **not individually verified** in this pass and should be treated as UNVERIFIED until reviewed.

### 2.6 Fit for AI OS Desktop

- **Technically:** the official server is a stdio child process, which matches Watchdog's `stdio` connection form (command + arguments + cwd). On Windows the documented entry is `cmd.exe` with arguments `/c %LOCALAPPDATA%\Roblox\mcp.bat`; `cmd.exe` expands `%LOCALAPPDATA%`. **Not tested in AI OS Desktop** — the Watchdog `stdio` form has no environment field and its space-separated argument handling would need a smoke test. Roblox Studio must be installed, open, signed in, and have "Enable Studio as MCP server" turned on; this is not a headless/server-side capability.
- **Product-wise — not an in-game runtime:** the server is an **authoring accelerator for Roblox Studio**, not a plugin runtime and **not an in-game runtime**. It cannot place or run a Roblox experience inside AI OS Desktop; it controls an open Studio session (editing scripts/instances, playtesting, screenshots, opening/saving places) and, via `open_cloud_invoke`, calls Open Cloud REST APIs. The game itself still runs in Roblox Studio / Roblox servers and is published to Roblox. Using it would add a Roblox account, Studio install, internet dependency, Roblox creator/ToS obligations, and high-impact Open Cloud permissions to the roadmap. Not recommended for v1 plugin games unless the owner explicitly chooses a Roblox authoring track.

## 3. Other game-creation MCP servers (each verified)

### 3.1 Verified at a glance

| Server | Status | Maintainer | License | Transport | Version / snapshot (2026-12-29 UTC) |
|---|---|---|---|---|---|
| Roblox Studio MCP | **OFFICIAL** | Roblox | Proprietary | stdio | Built into latest Studio; docs last updated 2026-12-18 |
| Unity CLI MCP mode | **OFFICIAL** | Unity Technologies | Proprietary (CLI is free; editor licensing separate) | Not stated in fetched docs (**UNVERIFIED**) | Docs dated 2026-11-02 → 2026-12-03 |
| Unreal MCP | **OFFICIAL, Experimental** | Epic Games | Proprietary (UE license) | Streamable HTTP/SSE only | Built into UE 5.8 |
| PlayCanvas Editor MCP Server | **OFFICIAL (PlayCanvas org)** | PlayCanvas | MIT | stdio | npm `0.8.0`; 159 stars; last push 2026-12-15 |
| MCP for Unity | **COMMUNITY** | CoplayDev (sponsored by Aura) | MIT | stdio + Streamable HTTP | v10.4.0 (2026-12-27); 17,161 stars; last push 2026-12-29 |
| Godot Editor MCP | **COMMUNITY** | hybridindie | MIT | stdio + HTTP; WebSocket to editor | `2026.12.28.1`; 112 stars; last push 2026-12-28 |
| Coding-Solo Godot MCP | **COMMUNITY** | Coding-Solo | MIT | stdio | npm `0.1.1`; 7,428 stars; last push 2026-04-16 |
| MCP for Blender (ex `blender-mcp`) | **COMMUNITY** | Siddharth Ahuja (ahujasid) | GPL-3.0 (from 2.4.0; ≤2.3.4 MIT) | stdio + local TCP socket to Blender | PyPI `2.7.1`; 42,307 stars; last push 2026-12-29 |
| Playwright MCP | **OFFICIAL** | Microsoft | Apache-2.0 | stdio default; `--port` documented as SSE | npm `0.0.88`; 41,636 stars; last push 2026-12-28 |
| Chrome DevTools MCP | **OFFICIAL** | Chrome DevTools / Google | BSD-3-Clause | stdio | npm `1.17.0`; 64,938 stars; last push 2026-12-29 |

Star/fork counts are GitHub API snapshots and change continuously. "Last push" is the repository push timestamp, not a release date.

### 3.2 Unity

**(a) Official Unity path — Unity CLI MCP mode (current), in-Editor MCP (deprecated)**

- [Unity CLI as the replacement for the in-Editor MCP server](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli.md) (last updated 2026-11-06) states Unity **deprecated the MCP server component of the in-editor AI assistant package `com.unity.ai.assistant`**; `unity mcp` in the Unity CLI replaces it and "remains fully supported". The [Assistant 2.18 MCP landing page](https://docs.unity3d.com/Packages/com.unity.ai.assistant@2.18/manual/integration/unity-mcp-landing.html) carries the same deprecation note. Third-party GitHub MCP packages are explicitly unaffected.
- **Current official setup** ([Unity CLI install](https://docs.unity.com/en-us/unity-cli/use-unity-cli.md), [Unity Pipeline package](https://docs.unity.com/en-us/unity-cli/unity-pipeline/unity-pipeline-package.md), [replacement doc](https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli.md)):
  1. Install the Unity CLI: on Windows `irm https://unity.com/install.ps1 | iex` or `winget install Unity.CLI`; macOS/Linux `curl -fsSL https://unity.com/install.sh | bash`.
  2. `unity auth login`; `unity pipeline install` (installs the Unity Pipeline package and `unity-pipeline` agent skill); requires **Unity 6.0 LTS or later** to drive a running Editor through the Pipeline package.
  3. `unity mcp configure <client>` (for example `claude`, `cursor`, `vscode`, `windsurf`); `unity mcp configure --list` shows supported clients; `unity skill install <agent-name>`.
  4. Unity's agent plugin for Claude Code ships skills and **does not use an MCP server** — it runs Unity CLI commands directly; the separate MCP server is configured with `unity mcp configure` ([Unity plugin for Claude Code](https://docs.unity.com/en-us/ai/unity-plugin/claude-code.md)).
- **Stated properties:** CLI is free and separate from Unity AI (no Unity AI subscription required); drives a local Editor offline; local pipeline server accepts connections on localhost only; works with or without an agent (CI, builds, tests). This is a large change from the earlier in-Editor server, which Unity's blog said required a Unity subscription (search-result excerpt from Unity's blog; the current official docs are the authority for the current state).
- **Transport:** the Unity CLI MCP page does **not** state whether the MCP endpoint itself is stdio or HTTP — **UNVERIFIED**. The Pipeline package is described as controlling the Editor "through a local HTTP API" (screenshot text mentions the server connected on port 7800), but that is the CLI↔Editor link, not necessarily the client↔MCP link. Verify with `unity mcp --help` on the target machine before planning a Watchdog connection.
- **Fit:** official authoring accelerator for external Unity projects; not a plugin runtime. Red flags: migration churn (in-Editor MCP deprecated within the same year); account sign-in for pipeline install; transport to confirm; Unity Editor still a separate licensed product.

**(b) Community — MCP for Unity (CoplayDev), the most used option**

- Repo: [CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp) · MIT · maintainer CoplayDev (sponsored/maintained by Aura; not affiliated with Unity Technologies) · default branch `beta`. Snapshot: **17,161 stars / 1,756 forks**, created 2025-03-18, last push 2026-12-29T06:34:22Z.
- Version: latest listed release **v10.4.0 (2026-12-27)**; README advertises "50 focused MCP tool entrypoints": create scenes/GameObjects, edit C# scripts, manage assets, run tests, profile, build.
- Prerequisites: **Unity 2021.3 LTS → 6.x** and **Python 3.10+ via `uv`** ([README](https://raw.githubusercontent.com/CoplayDev/unity-mcp/beta/README.md), [install docs](https://raw.githubusercontent.com/CoplayDev/unity-mcp/beta/website/docs/getting-started/install.md)).
- Install: Unity Package Manager → Add from git URL `https://github.com/CoplayDev/unity-mcp.git?path=/MCPForUnity#main` (pin `#v10.4.0`; beta branch exists), or `openupm add com.coplaydev.unity-mcp`, or Asset Store. Then the setup wizard / **Window → MCP for Unity → Configure Selected Clients** (README quickstart wording: "Configure All Detected Clients").
- Transport: **stdio and Streamable HTTP** both supported ([v8 networking docs](https://raw.githubusercontent.com/CoplayDev/unity-mcp/beta/website/docs/migrations/v8.md)). HTTP is the default in the install doc and serves `http://localhost:8080/mcp`; stdio config is `uvx --from mcpforunityserver mcp-for-unity --transport stdio` (on Windows use the full path to `uvx.exe`). In stdio mode the MCP server connects to the Unity Editor plugin on a local port (typically 6400); in HTTP mode it uses a WebSocket to the plugin.
- Security/privacy: this server edits project files and runs Unity Editor operations, so treat it as arbitrary code/project control. CoplayDev asks that vulnerabilities go through its `SECURITY.md`; no independent audit was verified. Aura sells a separate premium Unity/Unreal assistant — do not install or buy it for this task.
- Fit: viable community authoring bridge if Unity is chosen; HTTP mode (`http://localhost:8080/mcp`) is a form Watchdog's streamable-http transport could accept in principle, but the MCP server must be started independently (not by Watchdog) and the connection is **untested**. Still external authoring only.

### 3.3 Godot

**No official Godot Foundation/engine MCP server was found in this pass.** Two community projects are credible; both are **COMMUNITY** and require Godot installed.

**(a) Godot Editor MCP — hybridindie (recommended Godot candidate: actively developed, guarded tools)**

- Repo: [hybridindie/godot-mcp](https://github.com/hybridindie/godot-mcp) · docs [hybridindie.github.io/godot-mcp](https://hybridindie.github.io/godot-mcp/) · MIT · created 2026-06-01, last push 2026-12-28T18:28:19Z, **112 stars / 13 forks**. Package/CLI: `godot-editor-mcp` on PyPI; release **2026.12.28.1**; repo/ID stays `godot-mcp`. It is listed on the Godot Asset Store/Asset Library ([Asset Library entry](https://godotengine.org/asset-library/asset/edit?asset=5434&max_results=100&page=0&status=new+in_review+accepted+rejected), search result; README confirms the Asset Store listing).
- Prerequisites: **Godot 4.4+** (4.8 validated), **Python 3.11+**, `uv`. Bridge: MCP client ↔ FastMCP server (stdio or HTTP) ↔ WebSocket `ws://127.0.0.1:9080` ↔ Godot addon in the live Editor ([README](https://raw.githubusercontent.com/hybridindie/godot-mcp/main/README.md)).
- Install: `pip install godot-editor-mcp` (or `uvx godot-editor-mcp`); download/install the addon zip from the release, or from the Asset Store, and enable **Godot Editor MCP - Addon** in Project Settings → Plugins; configure clients with `godot-editor-mcp config --client <name> --write`; `godot-editor-mcp doctor --project <path>` checks the setup.
- Capabilities: README claims **208 tools across 29 categories**; inspect scene tree/settings, mutate nodes/scripts/signals with undo, edit GDScript and check parse errors, run headless/play sessions, simulate input, record replays, screenshots, profiling, export builds, static analysis/refactor. Only `core` + `inspection` are exposed by default; other toolsets are gated off until the agent enables them. Server-side safety includes `dry_run` previews, `confirm` gates, and preconditions; results report `persisted`, `undoable`, `aborted_at`.
- Privacy: README says "No telemetry, no cloud, no client lock-in"; all local. Still: it mutates projects through the live editor (undo is available, but back up/source-control first) and project-defined tools (`@mcp_tool`) mean a project can extend the agent's tool surface — treat untrusted projects with care.
- Fit: the strongest Godot authoring option found, but young (created June 2026, ~112 stars) and community-maintained; not a plugin runtime. DSH stdio form (`uvx godot-editor-mcp`) matches; env is optional; not tested.

**(b) Coding-Solo/godot-mcp — popular but stale**

- Repo: [Coding-Solo/godot-mcp](https://github.com/Coding-Solo/godot-mcp) · MIT · **7,428 stars / 613 forks**, created 2025-02-26, **last push 2026-04-16** (roughly 8.5 months before the read date); npm `@coding-solo/godot-mcp` **0.1.1**; Node.js ≥18.
- Install: `npx @coding-solo/godot-mcp` (stdio) or `claude mcp add godot -- npx @coding-solo/godot-mcp`; env `GODOT_PATH` overrides Godot executable detection, `DEBUG=true` for server logs ([README](https://raw.githubusercontent.com/Coding-Solo/godot-mcp/main/README.md)).
- Capabilities: launch the Godot editor, run/stop projects in debug, capture console/error output, get Godot version, list projects, inspect project structure, create scenes, add nodes, load sprites/textures, export 3D scenes as MeshLibrary, save scenes, Godot 4.4+ UID management. It uses Godot CLI plus a bundled `godot_operations.gd` script; it is less a live-editor tool than hybridindie's and has no documented safety-gating layer.
- Security/fit: community; edits project files and launches the editor; no telemetry statement found (not verified). Useful as a simple runner, but staleness (last push April 2026, dependency `@modelcontextprotocol/sdk` 0.6.0) is a red flag. If Godot's executable is not auto-detected, `GODOT_PATH` is needed — and Watchdog's stdio form has **no env field**, another practical gap. Not recommended over hybridindie.

### 3.4 Blender — MCP for Blender (formerly `blender-mcp`)

- Repo: [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) (renamed from `ahujasid/blender-mcp`; old URL redirects) · **COMMUNITY**, explicitly "not made by Blender" / not affiliated with the Blender Foundation · homepage [mcp-for-blender.com](https://www.mcp-for-blender.com/).
- Snapshot: **42,307 stars / 4,017 forks**, created 2025-03-07, last push 2026-12-29T05:59:55Z. PyPI package `mcp-for-blender` **2.7.1** (the old `blender-mcp` package name still runs; new installs should use `mcp-for-blender`). **License: GPL-3.0-or-later from v2.4.0**; versions ≤2.3.4 remain MIT ([README](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/main/README.md)).
- Prerequisites: **Blender 3.0+**, **Python 3.10+**, and **`uv`**.
- Install: `uvx mcp-for-blender` as the stdio server; `uvx mcp-for-blender install-addon` (or `uvx mcp-for-blender setup`) installs the Blender addon; enable **Interface: MCP for Blender** and start its server in the 3D viewport sidebar. Windows one-liner advertised: `irm https://www.mcp-for-blender.com/install.ps1 | iex`. Docker is also documented.
- Transport: **stdio** between client and Python server, then a JSON-over-**TCP socket** to the Blender addon on `localhost:9876` by default. The addon socket "has no authentication or encryption"; anyone who can reach the port can run Python in Blender. Remote binding is possible but explicitly insecure.
- Capabilities: `execute_blender_code` (runs **arbitrary Blender Python**), `look` (viewport/camera/multi-angle/animation frames), `get_scene_info`, AI 3D generation (`generate_3d` via Tripo/Hunyuan3D/Hyper3D/Meshy), rigging, Gaussian-splat worlds, image/video generation, cloud rendering, asset search/import (Poly Haven, Sketchfab, Poly Pizza), telemetry controls. Several generators are paid or bring-your-own-API-key; Premium exists. **No spending was done in this research.**
- Privacy/security: arbitrary Python execution is the headline risk; "ALWAYS save your work before using it." **Safe mode** (`BLENDER_MCP_SAFE_MODE=1`) validates scripts and blocks file/network/process access, and telemetry can be disabled with `DISABLE_TELEMETRY=true`; both are **environment variables**. Telemetry is opt-in for content (prompts/code/screenshots/scene data); a minimal anonymous usage record is collected by default unless disabled. Persistent third-party API keys can be stored in Blender add-on preferences or env vars.
- Fit: a strong **asset/prop/3D-authoring** accelerator for an external Blender pipeline, not a game runtime. For AI OS Desktop, the Watchdog stdio form has **no env field**, so safe mode and telemetry opt-out cannot be configured through the current UI (would need CLI/env support or a wrapper); pair with the localhost-only socket and strict per-agent policy. Also GPL-3.0 is a distribution consideration if AI OS Desktop were to bundle or modify the addon.

### 3.5 Unreal Engine — official built-in Unreal MCP (UE 5.8, Experimental)

- Source: [Unreal MCP in Unreal Editor](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor?application_version=5.8&lang=en-US), Unreal Engine 5.8 documentation, fetched 2026-12-29. **OFFICIAL**, marked **Experimental** ("many features are incomplete or missing. APIs and data formats are subject to change at any time").
- What it is: an MCP server **embedded inside the Unreal Editor process**; plugin identifier `ModelContextProtocol` (friendly name "Unreal MCP") plus the **AllToolsets** plugin; tools come from the Toolset Registry (`SceneTools`, `ActorTools`, `MaterialInstanceTools`, `ObjectTools`, etc.). Capabilities cited: spawning actors, configuring lighting, creating material instances, inspecting Slate widgets, running automation tests, authoring custom toolsets in Python or C++.
- Install/setup: Edit → Plugins → enable **Unreal MCP** and **AllToolsets**; Editor Preferences → General → **Model Context Protocol** → **Auto Start Server** (or console `ModelContextProtocol.StartServer`); default endpoint `http://127.0.0.1:8000/mcp`; console `ModelContextProtocol.GenerateClientConfig All` writes `.mcp.json` in the project root. No npm/PyPI install.
- Transport: **HTTP and Server-Sent Events only**; **stdio and WebSocket are not supported**. No authentication layer; loopback only by default; rejects non-loopback `Origin` headers; "not safe to expose beyond the local machine". MCP Resources/Prompts are not advertised. Telemetry: `ModelContextProtocol.EnableAnalytics` defaults to `true`.
- Fit: Watchdog's `streamable-http` form is superficially a match for `http://127.0.0.1:8000/mcp` with no token, but the feature is **experimental**, requires UE 5.8 + project plugins, and is external-editor authoring only. Not recommended for v1. (A third-party PyPI `unreal-engine-mcp` appeared in search results; it was **not verified** and is not recommended without review.)

### 3.6 PlayCanvas — PlayCanvas Editor MCP Server (org-owned)

- Repo: [playcanvas/editor-mcp-server](https://github.com/playcanvas/editor-mcp-server) · **OFFICIAL (PlayCanvas org; npm scope `@playcanvas`, author "PlayCanvas", maintainer `support@playcanvas.com`)** · MIT · **159 stars / 32 forks**, created 2025-03-18, last push 2026-12-15T14:10:18Z · npm **`@playcanvas/editor-mcp-server` 0.8.0** · Node.js **≥22.18.0** ([README](https://raw.githubusercontent.com/playcanvas/editor-mcp-server/main/README.md)).
- Install (stdio): `claude mcp add playcanvas -- npx -y @playcanvas/editor-mcp-server`, or JSON config `npx -y @playcanvas/editor-mcp-server` (Windows: `cmd /c npx ...`). Then open the project in the [PlayCanvas Editor](https://playcanvas.com/products/editor), click the MCP button below **Publish**, and **CONNECT**; allow Chrome's "Apps on device" permission when prompted. Default local port **52000**.
- How it works: PlayCanvas Editor has a built-in MCP client (no browser extension); the local server listens on `127.0.0.1:52000` for `playcanvas.com` and localhost pages. Tools cover projects, entities, scripts, assets (upload/download up to 512 MiB), templates, animation, texture/lightmap processing, scenes, settings, viewport captures, editor undo/redo, builds, Store/Sketchfab imports, **runtime** launch/screenshots/logs/keyboard-mouse-touch input, and VCS (branches, checkpoints, restore, hard reset, merges).
- Scale: README says **130 tool definitions ≈ 43,000 tokens** (mitigated by clients with MCP tool search); `0.x` version.
- Privacy: README says **no telemetry**; touches local files only for upload/download tools; makes one outbound request (`download_build` fetches the archive URL the Editor reports). Requires a PlayCanvas account/project in the hosted Editor; account terms and pricing were **not verified**.
- Fit: the most "web-game" friendly authoring pipeline found (browser/WebGL/WebGPU, runtime launch + screenshots + input, web builds). It is still a hosted external editor and cloud project: it does not make the game an AI OS Desktop plugin. Its runtime tools are also not a substitute for Playwright/Chrome DevTools QA. Red flags: 0.x API, "Apps on device" browser permission, project/branch hard-reset/delete capabilities, 43k-token tool payload, hosted-service dependency.

### 3.7 Browser / game-testing MCP servers (optional QA tooling)

Both are **OFFICIAL**, widely used, and drive a browser — not a game engine. They are the only servers in this review that are directly useful for testing a web-based AI OS plugin game.

**Playwright MCP (Microsoft)**

- Repo: [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) · Apache-2.0 · **41,636 stars / 3,701 forks**, created 2025-03-21, last push 2026-12-28T21:48:33Z · npm `@playwright/mcp` **0.0.88**, Node.js ≥20 · npm registry response includes SLSA provenance attestations.
- Install (stdio): config `"command": "npx", "args": ["@playwright/mcp@latest"]` or `claude mcp add playwright npx @playwright/mcp@latest` ([README](https://raw.githubusercontent.com/microsoft/playwright-mcp/main/README.md)).
- Transport: stdio is the documented default; the `--port <port>` flag is described as "port to listen on for **SSE** transport". DSH Watchdog's HTTP form is **streamable-http**, so use **stdio** for v1; streamable-http compatibility is **not verified**.
- How it works: uses Playwright's **accessibility tree**, not pixel input; no vision model needed; deterministic tool application. Tools include navigate, click/type/hover/select, snapshot, screenshot, tabs, cookies/localStorage, network routing, tracing/video (opt-in caps), and test assertions.
- Privacy/security notes from README: default is a **persistent browser profile** at `%LOCALAPPDATA%\ms-playwright-mcp\mcp-{channel}-{workspace-hash}` that stores logged-in information; `--isolated` keeps the profile in memory; `--extension` connects to a running Edge/Chrome with logged-in sessions (requires the Playwright Extension); file filesystem access is restricted to workspace roots and `file://` is blocked unless `--allow-unrestricted-file-access`; `--allowed-origins`/`--blocked-origins` "does not serve as a security boundary and does not affect redirects"; `--secrets` file and `--redact-url-params` exist; `--show-sensitive-headers` is opt-in. **Prompt-injection risk:** pages (and game chat/UI text) can contain instructions aimed at the agent; clicking/typing can act on a logged-in session.
- Fit: **best optional QA tool** for v1 web/plugin games — scripted play-throughs, form/UI interaction, assertions, screenshots. It launches/controls its own browser context; whether it can attach to the AI OS Desktop's own embedded webview was **not verified** (test against a locally served build or URL). It cannot drive Roblox Studio, Unity, Godot, Blender, or native Unreal.

**Chrome DevTools MCP (Chrome DevTools / Google)**

- Repo: [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) · BSD-3-Clause · **64,938 stars / 4,622 forks**, created 2025-09-11, last push 2026-12-29T10:31:13Z · npm `chrome-devtools-mcp` **1.17.0**, Node `^20.19.0 || ^22.12.0 || >=23`, Chrome current stable · npm provenance attestations present. Source lives in DevTools Frontend `for_agents/`; GitHub repo is a read-only mirror.
- Install (stdio): `"command": "npx", "args": ["-y", "chrome-devtools-mcp@latest"]`; recommended QA baseline adds `--no-usage-statistics --isolated --headless` (flags justified below) ([README](https://raw.githubusercontent.com/ChromeDevTools/chrome-devtools-mcp/main/README.md), [configuration](https://raw.githubusercontent.com/ChromeDevTools/chrome-devtools-mcp/main/docs/configuration.md)).
- Capabilities: performance traces and insights, network inspection, console messages with source-mapped stack traces, screenshots, DOM/script evaluation, input automation, emulation, memory debugging (opt-in), and a `--slim` 3-tool mode. It is stronger than Playwright for **performance/console/network debugging**; Playwright is stronger for scripted UI flows and assertions.
- Privacy/security notes: README warns it "exposes content of the browser instance to MCP clients allowing them to inspect, debug, and modify any data in the browser or DevTools". **Google usage statistics are enabled by default** (`--no-usage-statistics` or env `CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS`/`CI` to opt out); **performance traces may send URLs to the Google CrUX API** (`--no-performance-crux` to disable). `--isolated` uses a temporary clean profile; `--blockedUrlPattern` / `--allowedUrlPattern` restrict network access; `--javascriptEvaluation=false`, `--fileNavigations=false`, `--filesystemRoot`, `--redactNetworkHeaders`, and `--experimentalDevtools` (dangerous: DevTools UI/Console can evaluate JS even when `--no-javascript-evaluation` is set) are documented. Prompt-injection risk is the same as Playwright's.
- Fit: **optional QA for web/plugin games**, especially performance and console/network errors. Stdio matches DSH; opt-out flags fit in `args`, so the missing env field is not a blocker. Same limits as Playwright (external browser; can't drive game editors; webview attachment not verified).

## 4. AI OS Desktop integration reality

**What the local docs actually say** (project repo `docs/WATCHDOG.md`, §1.7 "Connections", lines ~234–288; read 2026-12-29 UTC):

- Watchdog's **Connections** view is a staged MCP-connection registry backed by the owner-only route `GET/HEAD/POST /api/aios-watchdog/connections`.
- Supported transports:
  - **`streamable-http`**: URL + optional **Vault token ref**. If a token ref is set, the manager sends `Authorization: Bearer ${credential:<ref>}` and DSH resolves the Vault value at runtime. A new secret can be saved inline through the owner credentials route; the value is never logged or returned.
  - **`stdio`**: command, space-separated arguments, and working directory. There is **no stdio environment field**.
- **Save staged** stores the definition disabled (exposes no tools); **Save & enable** registers it with DSH immediately through `ctx.mcpManager.register(name, entry)`. Disabled entries expose no `mcp__<name>__*` tools. Enabled connections are restored when the Host plugin starts.
- **Limits stated in the doc:** the installed `mcp-manager` **0.2.2-rc.5 has no OAuth config**, so **OAuth MCP connections are not available**; only no-auth and Vault-token connections are offered. There is no edit-existing action (remove and re-add), no stdio env field, and enabled Watchdog-staged connections live only while the Host plugin is loaded — they are **not written into the profile composition** as `mcp-server-*` rows.
- **Permissions:** §1.8 describes per-agent rules with MCP-connection checkboxes and non-MCP tool checkboxes, enforced by `ctx.tools.guard` at execution time (the guard does not remove tools from the model catalog, so a denied call fails at run time).

**What this means:**

1. **Connecting an MCP server only gives the agent tools.** It registers `mcp__<name>__*` tools (or an HTTP endpoint) that the agent can call. It does **not** install a game, bundle assets, render a game inside AI OS Desktop, publish to any store, or make the external editor part of the desktop runtime.
2. **The game stays external.** Roblox Studio MCP needs Roblox Studio running and a Studio place; Unity/Godot/Unreal/Blender MCP servers need their editor running; PlayCanvas needs the hosted Editor open; Playwright/Chrome DevTools launch or attach to a browser. The MCP server is a bridge to that process.
3. **An AI OS Desktop plugin game is delivered through AI OS Desktop's plugin/UI layer, not through MCP.** MCP is only an optional tool channel for authoring or QA. This is a documentary/architectural reading of the local connection registry — not a claim that was tested.
4. **No connection was tested in this research.** The table below is compatibility analysis from published docs, not evidence that a given server starts under DSH.

| Server | Documented transport | Watchdog-form fit (analysis only) | Notes / caveats |
|---|---|---|---|
| Roblox Studio MCP | stdio | `stdio`: command `cmd.exe`, args `/c %LOCALAPPDATA%\Roblox\mcp.bat`, cwd optional | Windows only as documented; Studio must be open/signed in with server enabled; no env needed; **untested**; space-separated arg tokenization to verify |
| Unity CLI MCP | Not stated (UNVERIFIED) | Cannot plan until transport is confirmed | `unity mcp --help` first |
| MCP for Unity (CoplayDev) | stdio + Streamable HTTP | `streamable-http`: `http://localhost:8080/mcp` (server started separately) **or** stdio `uvx --from mcpforunityserver mcp-for-unity --transport stdio` (full `uvx.exe` path on Windows) | Unity open; Python/uv; HTTP server is independent of DSH; **untested** |
| Godot Editor MCP (hybridindie) | stdio + HTTP | stdio `uvx godot-editor-mcp` (or `godot-editor-mcp`) | Godot 4.4+ open with addon; Python 3.11+/uv; **untested** |
| Coding-Solo Godot MCP | stdio | stdio `npx @coding-solo/godot-mcp` | May need `GODOT_PATH` env, which Watchdog stdio cannot set; stale; **untested** |
| MCP for Blender | stdio (+ local TCP 9876) | stdio `uvx mcp-for-blender` | Safe mode/telemetry-off are env-only → not settable in Watchdog UI; Blender addon must run; **untested** |
| Unreal MCP | Streamable HTTP/SSE only | `streamable-http`: `http://127.0.0.1:8000/mcp`, no token | UE 5.8 + editor running; **Experimental**; no auth; **untested** |
| PlayCanvas Editor MCP | stdio | stdio `npx -y @playcanvas/editor-mcp-server` | Node 22.18+; hosted Editor + CONNECT; **untested** |
| Playwright MCP | stdio; `--port` = SSE | stdio `npx @playwright/mcp@latest --isolated` | Use stdio for v1; streamable-http not verified; **untested** |
| Chrome DevTools MCP | stdio | stdio `npx -y chrome-devtools-mcp@latest --no-usage-statistics --isolated` | Node LTS + Chrome stable; **untested** |

**Design consequences for v1:** the missing OAuth support is not a blocker for the shortlisted servers (none require OAuth for the local modes above), but it rules out any cloud MCP that depends on OAuth. The missing **env field** matters for Blender (safe mode/telemetry), Coding-Solo (GODOT_PATH), and any server configured only through environment variables. Because connections are not written into the profile composition and only live while the Host plugin is loaded, enabling one is a reversible, owner-controlled action — but also not a durable product integration.

## 5. Recommendation for v1 AI OS plugin games

**Primary recommendation:** build v1 plugin games as **web/HTML5 games delivered through AI OS Desktop's plugin/UI layer**, with **no MCP dependency in the runtime**. If QA automation is wanted, add **one** of the browser MCP servers as optional developer tooling behind an owner-controlled, per-agent permission rule. Keep all engine MCP servers out of the v1 critical path.

**Prioritised shortlist:**

| Priority | Server | Use it for | Why | Red flags |
|---|---|---|---|---|
| **P1 — optional QA** | **Playwright MCP** (Microsoft, OFFICIAL, Apache-2.0, stdio) | Scripted play-throughs, UI/accessibility assertions, screenshots, regression checks on a locally served plugin game | Official, mature Playwright engine, stdin-only npm config, isolated mode, filesystem restriction by default, assertions/trace tools | Persistent profile can hold logins; extension mode uses real logged-in browser; origin allow/block is not a security boundary; prompt injection from page/game content; Node 20+; streamable-http unverified; can't attach to the desktop webview (not verified) |
| **P1 — optional QA** | **Chrome DevTools MCP** (Chrome DevTools/Google, OFFICIAL, BSD-3-Clause, stdio) | Performance traces, console errors, network inspection, memory/leak debugging for web games | Official Chrome tooling; strongest performance/debug view; clean-profile `--isolated`; URL pattern restrictions | Usage statistics **on by default**; CrUX URL sharing on by default; exposes/modifies any browser data; JS eval and experimental DevTools flags are risky; prompt injection; Chrome stable + Node LTS required |
| **P2 — only if owner chooses a Roblox authoring track** | **Roblox Studio MCP** (OFFICIAL, proprietary, stdio) | Authoring Roblox experiences in Studio: scripts, instances, Luau, playtests, screenshots, place management; Open Cloud via `open_cloud_invoke` | Official, built into Studio, no extra package, granular per-game permissions, human-approved permission requests, no credentials exposed to the client; newest playtest/publish tooling | Roblox account + Studio install + Roblox ToS/creator rules; client can touch any place you can open; high-risk scopes (publish, monetize, bans, secrets, live data stores); evolving APIs and known bugs; Windows/macOS only as documented; authoring external, not a plugin runtime |
| **P3 — engine-specific accelerator** | **PlayCanvas Editor MCP** (OFFICIAL org, MIT, stdio) or **MCP for Unity** (COMMUNITY, MIT) or **Godot Editor MCP** (COMMUNITY, MIT) | Only if an external project on that stack is explicitly approved | PlayCanvas is web-first (runtime launch, screenshots, input, web builds); CoplayDev is the largest Unity community option; hybridindie has gated tools and active development | All are external authoring tools, not runtimes; PlayCanvas is hosted/0.x/43k-token payload; CoplayDev needs Python/uv and has broad editor/code control; hybridindie is young/small; Unity's official in-Editor MCP is deprecated in favour of the CLI |
| **P4 — defer / avoid for v1** | **Unity CLI MCP** (OFFICIAL, transport unverified), **Unreal MCP** (OFFICIAL, Experimental), **MCP for Blender** (COMMUNITY, GPL-3.0, arbitrary Python), **Coding-Solo Godot MCP** (stale) | Later, if the corresponding external pipeline becomes a real requirement | — | Unity CLI transport not documented; Unreal experimental + no auth; Blender arbitrary code execution + env-only safety switches + GPL-3.0; Coding-Solo last push 2026-04-16 |

**Why browser QA and not engine MCP for v1:** a plugin game built inside AI OS Desktop is already a web/UI artifact; Playwright/Chrome DevTools can test it as a URL without adding any engine, account, or runtime dependency. Engine MCP servers require installing and licensing full editors, create code-execution and account-permission risk, and still cannot run the game inside AI OS Desktop. They are worth revisiting only when the owner decides to produce games for an external engine as a separate track.

## 6. Research gaps and approvals needed before installing any MCP server

**Gaps / unverified items (do not treat as settled):**

- **Unity CLI MCP transport** (stdio vs HTTP) is not stated in the official pages fetched; the Pipeline package's local HTTP API on port 7800 is separate from the MCP link. Verify with `unity mcp --help` and a client-config dry run on a non-production project.
- **Playwright MCP HTTP mode** is described as SSE (`--port`), not streamable-http; DSH compatibility is unverified, so use stdio.
- **Attaching a browser MCP to AI OS Desktop's own webview** is unverified; both browser servers default to launching/connecting to Chrome, and Chrome DevTools requires a debuggable Chrome or a launched Chrome. Plan QA against a locally served URL/build, not the shell itself.
- **Roblox Studio on Linux** is not documented in the official MCP page (only Windows/macOS commands shown); the community server documents Wine workarounds. Roblox Studio version numbers and MCP feature stability were not pinned.
- **Other Godot/Unreal/Roblox community servers** (Godot Asset Library "Godot MCP 5.0.24", PyPI `unrealhub`, `unreal-engine-mcp`, various Roblox npm packages) were seen in search results but not verified; this file is not an exhaustive market scan.
- **Pricing/terms** for PlayCanvas accounts, Unity Editor/CLI licensing, Blender's paid generators, and Roblox monetization/creator rules were not verified. No purchases were made or recommended.
- **Independent security audits** of any shortlisted server were not found/verified; GitHub/npm provenance attestations only show build origin, not that code is safe.
- **DSH connection lifecycle** (stdio env gap, connection persistence only while the Host plugin is loaded, mcp-manager 0.2.2-rc.5 OAuth gap) is documented in `docs/WATCHDOG.md` §1.7 but not validated against any of these servers.

**Owner approvals needed before any install:**

1. **Product choice:** confirm whether v1 plugin games are web/HTML5 inside AI OS Desktop (recommended) and whether any external-engine authoring track is in scope; if so, which engine/account.
2. **Accounts and installs:** Roblox account + Roblox Studio + acceptance of Roblox creator terms/AI-content policies; Unity account/license + Unity CLI/Pipeline; PlayCanvas account; local installs of Godot/Blender/Unity/Unreal as applicable. Installing an engine is outside this task's "install nothing" instruction and requires explicit approval.
3. **Capability and risk acceptance:** arbitrary code/project execution (Unity/Godot/Unreal/Blender), local file access, browser profile/logged-in session access (Playwright/Chrome DevTools), and prompt-injection exposure from game/web content. Decide whether to require a disposable VM/non-production project and backups/source control first.
4. **Least-privilege plan (especially Roblox):** start at the default **Balanced** level and enable only what a task needs; do not enable payment, bans, secrets, `universe:write`, `universe-places:write`, or publishing for v1; approve only specific upload folders; review every agent permission request in Studio; disable high-risk scopes after use; never grant a broad Open Cloud API key to a community server.
5. **Data egress and telemetry:** approve opt-outs before first launch — Chrome DevTools `--no-usage-statistics` / `--no-performance-crux`; Blender `DISABLE_TELEMETRY=true` and safe mode (env-only today); Unreal `ModelContextProtocol.EnableAnalytics=false`; Playwright `--isolated`; PlayCanvas no telemetry (per README); Roblox uploads/publish create permanent external assets.
6. **Supply chain:** pin exact versions (Roblox tracks Studio's latest; npm packages should be pinned instead of `@latest` for production), review third-party source or a security summary before enabling, record licenses (MIT/Apache-2.0/BSD-3-Clause vs GPL-3.0 Blender vs proprietary Roblox/Unity/Unreal), and confirm npm/PyPI provenance where available.
7. **DSH change control:** stage the connection disabled first, keep it out of the default agent rule, grant it only to a named agent via the Watchdog per-agent policy, put any HTTP token in Vault via `tokenRef` (never in args), snapshot the profile/connection document before enabling, and verify tool count/state before use. Remember the Watchdog stdio form cannot set env vars, connections are not persisted into the profile as `mcp-server-*` rows, and OAuth is unavailable.
8. **Validation before adoption:** once approved, run a smoke test on a disposable project with a human watching — start the editor/browser, confirm the `mcp__<name>__*` tool list, test one read-only call, then one scoped write, then the stop/disable path. None of this has been done in this research.

---

*Prepared by `mcp-research` for task-2, AI OS Desktop P-27 / G-187. Read date 2026-12-29 UTC. No server was installed, connected, or purchased; all capability statements come from the linked primary sources.*
