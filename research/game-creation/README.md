# AI OS game creation — research index

**Project:** P-27 / G-187 (AI OS Desktop) · **Task:** T-825 · **Research date:** 2026-12-29 UTC

This bundle answers the research question behind the [AI OS game-creation runbook](../../docs/runbooks/aios-game-creation.md): *what can our agents use to create games, and how do games become AI OS Desktop plugins?*

It contains three primary-source research files:

| File | What it answers |
| --- | --- |
| [`raw/engines-and-roblox.md`](raw/engines-and-roblox.md) | Open-source engines/frameworks for browser or embedded games; Roblox's reality (proprietary runtime, OSS Rojo/Luau tooling); open-source Roblox-like platforms; recommendation matrix and 3D upgrade path. |
| [`raw/mcp-servers.md`](raw/mcp-servers.md) | Game-creation MCP servers: official Roblox Studio MCP (yes, it exists and is built into Studio), Open Cloud via `open_cloud_invoke`, Unity/Godot/Blender/Unreal/PlayCanvas servers, Playwright and Chrome DevTools MCP; fit and security analysis for DSH Watchdog Connections. |
| [`raw/aios-contract.md`](raw/aios-contract.md) | Code-verified AI OS Desktop plugin contract: minimum files, `aiosDesktopApps` window registration, the native Chat Assistant split and its limits, install/lifecycle, Worker/D1 conventions, security/deployment constraints. |

All external facts carry primary-source URLs and a 2026-12-29 UTC read date. Facts are tagged verified/inferred where it matters. This is documentary research, **not** a benchmark, licence audit or legal opinion; no engine, MCP server, account or credential was installed or connected, and nothing was deployed.

## Bottom line

1. **The in-desktop game stack is the web stack, not Roblox or Unity.** AI OS Desktop is a DSH Web Client bundle; an app is a DSH Client plugin that registers a `window` tile through `ctx.aiosDesktopApps.register` ([APP_DEVELOPER_GUIDE.md](../../docs/APP_DEVELOPER_GUIDE.md)). A `window` app receives the native DSH chat pane on the left and renders the game in the right content pane ([aios-contract.md](raw/aios-contract.md) §2).
2. **Default v1: native DOM/Canvas 2D in the plugin.** No engine, iframe, CDN or second server. Use `examples/pulsegrid/` as the reference slice. The pure game rules live in a dependency-free module and are deterministic under Node tests.
3. **Framework upgrade path:** Phaser (MIT) when a 2D game outgrows hand-written code; PixiJS/KAPLAY as alternatives; Babylon.js (Apache-2.0) or PlayCanvas (MIT engine/editor) for game-like 3D after a WebGL/bundle spike; three.js for scene-oriented 3D. Engine libraries must be bundled/vendored into the plugin; no runtime CDN. Versions and licences are pinned in [engines-and-roblox.md](raw/engines-and-roblox.md) §2.
4. **Godot web export, Bevy, GDevelop and Defold are not defaults.** Godot web export needs an editor, export templates, large wasm/pck and an iframe/hosting path; Bevy is early-stage with a Rust/wasm loop and no visual editor; GDevelop is editor-shaped; Defold uses a non-OSI licence that restricts commercialising it as a game engine. They are separate external projects, not drop-in plugin components.
5. **Roblox cannot be an AI OS Desktop plugin game.** Roblox Player/servers/Studio are proprietary and no embeddable runtime is available. **However, Roblox now ships an official, built-in Studio MCP server** (local stdio; official Creator Hub docs last updated 2026-12-18) and the Studio MCP server includes `open_cloud_invoke` for Open Cloud REST with per-game, user-approved permissions. That automates authoring/operations in Studio; it does not run a Roblox experience inside AI OS Desktop ([mcp-servers.md](raw/mcp-servers.md) §2, [engines-and-roblox.md](raw/engines-and-roblox.md) §3).
6. **No verified open-source Roblox-compatible runtime exists in this pass.** Luanti (LGPL-2.1-or-later engine, CC BY-SA media) and Veloren (GPL-3.0, per-asset art licences) are separate native games/worlds, not Roblox-compatible and not embeddable in the desktop plugin ([engines-and-roblox.md](raw/engines-and-roblox.md) §4). Rojo (MPL-2.0) makes Roblox authoring filesystem/Git-friendly, but output still runs on Roblox only.
7. **Other engine MCP servers are external authoring accelerators, not a plugin runtime.** Verified: official Unity CLI MCP mode (replacing the deprecated in-Editor MCP; transport unverified), community CoplayDev MCP for Unity (MIT), community Godot Editor MCP (hybridindie, MIT; older Coding-Solo server is stale), community MCP for Blender (GPL-3.0; arbitrary Blender Python, env-only safety switches), official experimental Unreal MCP (UE 5.8, local HTTP, no auth), official PlayCanvas Editor MCP (MIT, stdio).
8. **For optional QA of plugin games, browser MCP is the only relevant MCP category.** Microsoft Playwright MCP (Apache-2.0) or Chrome DevTools MCP (BSD-3-Clause), both official and stdio. Use isolated profiles, opt out of telemetry/CrUX, and put them behind owner-approved per-agent permission rules. Neither was installed or tested here; attaching them to the DSH Desktop webview is unverified.
9. **The Chat Assistant is real but not game-aware by magic.** Every legal `window` app gets the native DSH chat pane, scoped to the active profile workspace — not the repo — and the plugin receives no chat messages or send function. The chat agent knows only what the user types plus its own tools/permissions. The reference game adds **Copy run brief for chat**; it does not claim a live bridge. A deliberate game-state/tools bridge is a future approved slice ([aios-contract.md](raw/aios-contract.md) §2).
10. **The Worker is the backend boundary, not a game runtime.** AI OS Desktop has no server-side game loop or generic game hosting. The reference adds a separate Worker + D1 for a public leaderboard; solo play works without it. Scores are client-authoritative and **not anti-cheat**. No existing Worker can be reused: `aios-account-service` is a frozen identity/invitation contract under security hold; no game Worker is deployed; new Cloudflare resources require owner approval and a new reviewed plan ([aios-contract.md](raw/aios-contract.md) §4).

## Recommendation matrix (summary)

| Need | Recommended path | Why / next step |
| --- | --- | --- |
| First playable game plugin | Native React + Canvas 2D (`examples/pulsegrid/`) | Smallest trusted surface; no build/runtime dependency; deterministic core is testable. |
| Richer 2D (scenes, physics, tilemaps) | Phaser 4.x (MIT), bundled into the plugin | Code-first, mature; pin version/licence; add a bundler step; still a DSH Client plugin. |
| Custom rendering / tiny prototype | PixiJS 8.x or KAPLAY (both MIT) | Alternative libraries; same bundling/test discipline. |
| 3D inside the desktop | Babylon.js (Apache-2.0) or PlayCanvas (MIT engine/editor); three.js for scenes | Prove WebGL/WebGPU, audio, bundle size and performance inside the DSH pane first (S0 spike). |
| Full 3D engine authored separately | Godot 4 (MIT) web export or native build | External project; if web export is ever embedded it needs iframe/Worker hosting and CSP/COOP/COEP validation; not the v1 plugin default. |
| Roblox authoring/operations | Official Roblox Studio MCP + Rojo + Open Cloud via `open_cloud_invoke` | Only on an explicit owner-approved Roblox track; Balanced permissions; no publish/monetise/bans/secrets for v1; external channel, not an AI OS plugin game. |
| Open-source self-hosted voxel/RPG world | Luanti or Veloren, as separate external services | Not Roblox-compatible, not embeddable in AI OS Desktop; separate product decision and licence review. |
| Browser QA (optional) | Playwright MCP or Chrome DevTools MCP (stdio, isolated, telemetry off) | Only after owner approval and a staged connection; use against a locally served build; not tested against the DSH webview. |
| Game backend | New Cloudflare Worker + D1, or local-only | Separate from account-service; owner-approved deployment only; currently blocked by security hold. |

## Source highlights

These are the primary sources most relevant to the decisions above; full source lists are in the raw files.

- AI OS Desktop developer contract (local): [`docs/APP_DEVELOPER_GUIDE.md`](../../docs/APP_DEVELOPER_GUIDE.md), [`docs/DEVELOPER_API.md`](../../docs/DEVELOPER_API.md), [`client.js`](../../client.js), [`spec/desktop-app-manifest.schema.json`](../../spec/desktop-app-manifest.schema.json), [`examples/hello-desktop-app/`](../../examples/hello-desktop-app/).
- Roblox Studio MCP: <https://create.roblox.com/docs/en-us/studio/mcp> and <https://create.roblox.com/docs/en-us/studio/mcp-open-cloud> (read 2026-12-29 UTC).
- Roblox Open Cloud: <https://create.roblox.com/docs/cloud>.
- Phaser: <https://phaser.io/oss/docs/phaser/getting-started/what-is-phaser> · <https://github.com/phaserjs/phaser>.
- PixiJS: <https://pixijs.com/8.x/guides/getting-started/intro> · <https://github.com/pixijs/pixijs>.
- KAPLAY: <https://github.com/kaplayjs/kaplay>.
- Babylon.js: <https://github.com/BabylonJS/Babylon.js> · PlayCanvas: <https://developer.playcanvas.com/user-manual/getting-started/open-source/>.
- three.js: <https://github.com/mrdoob/three.js>.
- Godot web export: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html>.
- Bevy: <https://github.com/bevyengine/bevy> · <https://bevy.org/learn/book/is-bevy-right-for-your-project/>.
- Luanti: <https://www.luanti.org/en/> · Veloren: <https://github.com/veloren/veloren> · Rojo: <https://rojo.space/docs/v7/>.
- Playwright MCP: <https://github.com/microsoft/playwright-mcp> (as cited in `raw/mcp-servers.md`) · Chrome DevTools MCP: <https://github.com/ChromeDevTools/chrome-devtools-mcp> (as cited in `raw/mcp-servers.md`).

## What this research does not prove

- No benchmark, bundle-size measurement, or rendering test inside the DSH pane (Canvas 2D is used by the reference; WebGL/WebGPU/audio/CSP remain unverified in that pane).
- No installation or live connection of any MCP server; no test of DSH Watchdog Connections against these servers.
- No legal review of engine licences, Roblox terms, asset licences, store terms or privacy obligations. Licence readings in the raw files are pointers for owner review, not legal advice.
- No anti-cheat, moderation, age-gate or public-launch readiness for a leaderboard.
- Star counts, versions and dates are a 2026-12-29 snapshot and will drift; re-verify before adoption.
