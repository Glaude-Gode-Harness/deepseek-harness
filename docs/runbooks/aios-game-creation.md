# AI OS game creation runbook

**Runbook id:** `RB-AIOS-GAME-1.0` · **Version:** 1.0.0 (proposed for owner review) · **Date:** 2026-12-29 UTC
**Project / goal / task:** P-27 (AI OS Desktop) / G-187 / T-825
**Audience:** agents building a game for AI OS Desktop, and the owner who approves install, deployment and release.

> **Status: validated offline; live install and deployment are NOT done.**
> The rules, registration contract and Worker have passing offline tests (30/30). The plugin has **not** been installed in a running DSH profile, rendered in the GUI, or deployed to Cloudflare. A test count is not a game that a person has played. Step 8 is the gate that proves the real UI; Step 9 is the gate for any live backend.

---

## 0. How to use this runbook

Read sections 1–5 before writing code. Follow sections 6–7 in order. Do not skip to installation/deployment. Every gate names the evidence that proves it.

**Evidence labels used here:**

- **VERIFIED** — read from the repository or executed on the date above, with the path or command shown.
- **DOCUMENTED** — stated by an official external source or the repository's own docs; link given; not re-tested here.
- **UNVERIFIED** — known gap; must be tested at the named gate before anyone relies on it.

**Companion artefacts:**

- Reference plugin: [`examples/pulsegrid/`](../../examples/pulsegrid/README.md) — **Pulsegrid**, a native Canvas arcade beside the Chat Assistant.
- 3D example: [`examples/will-run/`](../../examples/will-run/README.md) — **Will Run**, a self-contained Three.js game in a sandboxed iframe with a value-only run-brief bridge; graphics pipeline and quality tiers in [`docs/GRAPHICS.md`](../../examples/will-run/docs/GRAPHICS.md).
- Reference Worker: [`services/pulsegrid-service/`](../../services/pulsegrid-service/README.md) — public leaderboard API + D1 schema, not deployed.
- Contract: [`spec/pulsegrid-api.json`](../../spec/pulsegrid-api.json) — OpenAPI 3.1.0.
- Research index: [`research/game-creation/README.md`](../../research/game-creation/README.md) — engines, Roblox reality, MCP servers, code-verified plugin contract.
- Independent review of the Unity 6 "WheelieCity" runbook: [`docs/reviews/unity-wheeliecity-runbook-review.md`](../reviews/unity-wheeliecity-runbook-review.md).

**Terminology:** "Chat Assistant" in this runbook means the native DSH chat pane that AI OS Desktop renders beside a `window` app (`DesktopChatPane` in `client.js`). It is not a separate chatbot service, not an in-game model, and not an API exposed to the plugin.

---

## 1. Outcome and boundaries

**Outcome:** a person opens AI OS Desktop, launches a tile for a game, and plays it in-pane with the native **Chat Assistant** beside it. The game can optionally submit/fetch a leaderboard through a Cloudflare Worker + D1. The plugin installs, uninstalls and cleans up without editing the desktop shell.

**"Done" at the end of this runbook means:**

1. A small game loop with explicit rules is implemented and its pure rules pass deterministic tests.
2. A DSH Client plugin registers one `window` tile via `ctx.aiosDesktopApps.register`; its generated browser module loads; its manifest/locale/icon resolve.
3. If a leaderboard is in scope, a separate Worker passes its contract and API tests and the plugin can run either local-demo or Worker-backed.
4. The bundle is installed in a profile with AI OS Desktop enabled, and a human or agent with UI access has verified: tile appears, opens as **Chat Assistant + game**, playable by keyboard/pointer, no typing-capture bug, clean uninstall/disable. **This is Step 8; it has not happened yet for the reference slice.**
5. Any live Worker deployment has an owner approval, a recorded plan/security review and observed live checks. **No deployment is authorised today** (see §9).
6. An independent completed-work review is recorded and the owner accepts. Only the owner moves the board task to `done`.

**Non-goals for v1:**

- No Unity/Godot/Roblox/desktop executable packaged as the in-desktop app. Those are external projects/channels; the plugin is a web-native view.
- No Roblox experience inside AI OS Desktop. Roblox has no embeddable runtime; its official Studio MCP automates Studio/Open Cloud, not gameplay inside AI OS.
- No in-game LLM calls, NPC chat, matchmaking, rooms, real-time multiplayer, accounts, payments or anti-cheat service.
- No external asset spend, generated character art, capsule/trailer or public launch. P-28 remains killed by the owner; do not resume it or reuse its assets. A new owner decision is required for any revival.
- No public leaderboard exposure without moderation/abuse/age decisions (§8).

**This runbook is a procedure, not a plan.** Under P-27's [plan standard](../PLAN_STANDARD.md), a production game slice still needs its own research, schema, logic, file map, behaviour specs, independent plan review and board cards. The reference slice here is a validated example and test fixture; it is not a shipped product.

---

## 2. Hard truths before writing code

| Fact | What it means for the build | Evidence |
| --- | --- | --- |
| An AI OS app is a **DSH Client plugin** that registers a tile through `ctx.aiosDesktopApps.register(...)`. | The app ships as a separate bundle; the desktop shell is not edited. Do not add your game to the root `client.js`. | [APP_DEVELOPER_GUIDE.md](../APP_DEVELOPER_GUIDE.md); [aios-contract.md](../../research/game-creation/raw/aios-contract.md) §1 |
| Use `launch.kind: 'window'`. | Selecting the tile opens a full-canvas app that the desktop wraps in **native Chat Assistant (left) + your content (right)**. Only the reserved `open-chat`, `chat-browser`, `chat-canvas` ids skip the split. | `client.js` `windowUsesContentChatSplit`/`renderWindowBody`; contract §2 |
| The **Chat Assistant** is the native DSH chat, scoped to the active **profile workspace**, not automatically this repository. | The plugin receives `{ app, t, design, close, openApp, openPanel }` only — no messages, no send function. The assistant does not read live game state or your React variables. It knows what the player types and whatever its own tools/permissions allow. | contract §2; `client.js` `RegisteredAppHost` |
| The content pane is a **padded, scrollable ~55% pane** beside chat, not the full desktop. | Design for a narrow/nested canvas and a scrollable column; `defaultSize` is effectively metadata (windows open maximized); at ≤720px the split stacks vertically. | contract §5 |
| The plugin view is **not sandboxed**. | It runs as trusted page code with the desktop's origin and DOM. Bundle dependencies; load no remote scripts/CDNs; never inject untrusted strings as HTML; only install reviewed bundles. | [APP_DEVELOPER_GUIDE.md](../APP_DEVELOPER_GUIDE.md) (`window` launch); contract §5 |
| AI OS Desktop has **no server-side game runtime or generic game host**. | Rules run in the browser unless you add a backend. The Worker is an API boundary; it does not run the game. | contract §4–5 |
| The only existing Worker is `aios-account-service` — a frozen identity/invitation contract under a security hold. | A game Worker must be **new**; never reuse the account Worker, its D1 or its deploy script. Deployment is currently unauthorised. | [APPLICATION_STRUCTURE.md](../APPLICATION_STRUCTURE.md) §6; contract §4 |
| The Chat Assistant is typed chat scoped to the profile workspace; voice goes to the separate docked Voice panel. | Do not promise voice in the game window. Do not claim a live chat bridge; add a deliberate one only in a future reviewed slice. | contract §2, §5 |

---

## 3. Choose the game shape

### 3.1 Recommended sequence

| Stage | Stack | Use when | In-plugin? |
| --- | --- | --- | --- |
| **v1 default** | **Native React + DOM/Canvas 2D**, pure rules module, optional Worker | First game, small arcade/puzzle/board game, fastest path to a person actually playing | **Yes** — the reference slice |
| 2D upgrade | Phaser 4.x (MIT) bundled into the plugin; PixiJS 8.x / KAPLAY as alternatives | Scenes, physics, tilemaps, sprites, richer UI; asset pipeline worth a bundler | Yes, bundled/vendored, no CDN |
| 3D upgrade | Babylon.js (Apache-2.0) or PlayCanvas (MIT engine/editor); three.js (MIT) for scene-style 3D | A 3D game is genuinely required; run an S0 WebGL/WebGPU/audio/bundle spike in the DSH pane first | Yes, after spike; heavier payload |
| External engine | Godot 4 (MIT) web export or native build; Unity; Unreal | A full engine-authored title; separate project, export and embedding/hosting decision | **No** — external channel; an iframe/Worker path is a separate approved design |
| Roblox | Roblox Studio, Rojo (MPL-2.0), official Roblox Studio MCP, Open Cloud | Only on an explicit owner-approved Roblox authoring track | **No** — Roblox is proprietary; Studio MCP automates Studio/Open Cloud, it does not embed the experience |
| Roblox-like OSS | Luanti, Veloren | Self-hosted voxel/RPG world as a separate product/service | **No** — native clients, not Roblox-compatible, not embeddable |

Versions, licences and sources are pinned in [`raw/engines-and-roblox.md`](../../research/game-creation/raw/engines-and-roblox.md) (read 2026-12-29 UTC). No benchmark or in-pane WebGL test was run; matrix ratings are assessments, not measurements.

### 3.2 MCP: what to use, and what not to expect

Research: [`raw/mcp-servers.md`](../../research/game-creation/raw/mcp-servers.md).

- **Do not put any MCP server in the v1 plugin runtime.** MCP gives an agent tools; it does not put a game inside AI OS Desktop.
- **Roblox:** an official, built-in **Roblox Studio MCP** server exists (local stdio; Creator Hub docs updated 2026-12-18) and its `open_cloud_invoke` tool reaches Open Cloud with per-game, user-approved permissions. It can edit scripts, run Luau, playtest, screenshot, open/save places and more. It is an authoring/operations accelerator for an **external** Roblox track; no publish/monetise/ban/secrets scopes for v1. It requires a Roblox account, Studio installed/open/signed in, and explicit owner approval. Not tested in AI OS Desktop.
- **Unity/Godot/Blender/Unreal/PlayCanvas MCP:** authoring accelerators for external editors. Unity's official in-Editor MCP is deprecated in favour of Unity CLI MCP (transport unverified); CoplayDev MCP for Unity, Godot Editor MCP and MCP for Blender are community projects; Unreal's is official but experimental; PlayCanvas has an official editor MCP. Extra installs, local code/file access and prompt-injection risk; not for the plugin path.
- **Optional QA only:** Microsoft Playwright MCP (Apache-2.0, official) or Chrome DevTools MCP (BSD-3-Clause, official), stdio, isolated profile, telemetry/CrUX opt-out, behind owner-approved per-agent permission rules. Use against a locally served build; attaching to the DSH webview is unverified. No MCP server was installed or connected in this research.

---

## 4. Architecture

```text
┌──────────────────────────── AI OS Desktop (DSH Web Client, profile workspace) ───────────────────────────┐
│  App menu tile "Pulsegrid"                                                                              │
│      │  ctx.aiosDesktopApps.register({ id, title, launch: { kind: 'window', render } })                 │
│      ▼                                                                                                  │
│  ┌──────────────────────── window: native DSH Chat Assistant ────┬── game content pane ────────────────┐ │
│  │  native DSH chat (left, ~45%)                                  │  React component + <canvas>         │ │
│  │  - session scoped to active profile workspace                  │  pure rules (game-core) + rendering │ │
│  │  - user types prompt; agent uses own DSH tools/permissions     │  local state; keyboard/pointer       │ │
│  │  - receives NO automatic game state / DOM / React values       │  "Copy run brief" → clipboard       │ │
│  └────────────────────────────────────────────────────────────────┴──────────────────────────────────────┘ │
│                                                                                                          │
│  On game end (optional): fetch(API_BASE + '/api/scores', { clientRunId, callsign, score, ... })           │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
                                              │  HTTPS + exact Origin allowlist
                                              ▼
                         Cloudflare Worker  (new, separate service)
                         - validates schema, size, bounds, plausibility, idempotency, rate limit
                         - CORS: exact origin only; no credentials
                         - JSON errors, no bodies/PII in logs
                                              │
                                              ▼
                                   D1  (scores table only)
```

**Trust boundaries:**

1. Game plugin code is trusted first-party code inside the desktop page. Treat it like the desktop itself; review it.
2. Chat Assistant ↔ game: no channel exists in the `aiosDesktopApps` contract. The user copies the run brief into chat; the assistant's answer depends on its own tools/permissions and workspace.
3. Plugin ↔ Worker: browser-origin boundary. CORS is an allowlist, not authentication. Anyone can call the public API; the Worker validates structure and plausibility only.
4. Worker ↔ D1: binding; no secret in the browser; no credentials in the repo.

---

## 5. Gates at a glance

| Gate | Question | Required evidence | Who | Current status (reference slice) |
| --- | --- | --- | --- | --- |
| **G0 Authority & scope** | Is this game allowed, scoped and funded? | P-27 goal/task, owner decision on scope/spend, `GAME.md`, audience/asset/licence notes | Agent + owner | G-187 / T-825 recorded; no spend; build scope is a reference slice |
| **G1 Contract & plan** | Is the data/API/interface contract written before handlers? | OpenAPI/JSON Schema, file map, selected stack/licence, plan where production slice | Agent + independent plan reviewer | `spec/pulsegrid-api.json`, schema, stack chosen; no production plan claimed |
| **G2 Offline build/tests** | Do rules, plugin registration and Worker pass? | `node --check`, test output, bundle reproducibility, root checks | Agent | **PASS: 30/30 tests, 2026-12-29 UTC** (§7) |
| **G3 Install & UX** | Does a person actually see and play it beside Chat Assistant? | Profile install, tile launch, play-through, keyboard isolation, disable removes tile; screenshot/video + notes | Agent with permission or owner | **NOT RUN — UNVERIFIED** (Step 8) |
| **G4 Deploy (conditional)** | Is the backend live and safe? | Owner approval, security hold cleared, vault refs ready, new resources, live health/CORS/submit checks, rollback | Owner + approved Watchdog/host route | **NOT AUTHORISED — BLOCKED** (Step 9) |
| **G5 Independent review** | Does the delivered work pass the review gate? | Completed-work review record, reproducible evidence, known gaps stated | Independent reviewer | Not yet recorded for this runbook/example |
| **G6 Acceptance** | Does the owner accept it? | Owner decision; board moved to `done` only by owner | Owner | Pending |

**Rule:** a later gate never repairs a missing earlier gate by assertion. If G3 has not run, write "not verified in the running desktop", not "works".

---

## 6. Procedure

### Step 0 — Intake and preflight

1. Create/confirm a P-27 goal and task with the outcome, scope and acceptance. Record the T-825 model or your own ids. Ask the owner (or read a recorded decision) about: audience, asset/spend ceiling, leaderboard/public exposure, install, and deployment. **No spend, no install, no deploy is implied by this runbook.**
2. Read, in order:
   - [`docs/APP_DEVELOPER_GUIDE.md`](../APP_DEVELOPER_GUIDE.md), [`docs/DEVELOPER_API.md`](../DEVELOPER_API.md), [`docs/APPLICATION_STRUCTURE.md`](../APPLICATION_STRUCTURE.md);
   - [`examples/hello-desktop-app/`](../../examples/hello-desktop-app/) and [`examples/pulsegrid/`](../../examples/pulsegrid/README.md);
   - [`research/game-creation/README.md`](../../research/game-creation/README.md) and its raw files.
3. Baseline the repo from the repository root (commands are PowerShell; adjust quoting for your shell):

   ```powershell
   git status --short
   node --version
   dsh --version
   node scripts/verify.mjs
   npm run check
   ```

   Expected baseline on 2026-12-29: Node v24.6.0, DSH 0.4.0-rc.1, existing checks green. If a baseline check fails, record it and stop; do not mask it with new work. In a confined DSH shell, `node --test` can fail with `spawn EPERM`; use `--test-isolation=none` for the suites in this runbook (a sandbox boundary, not a test failure).
4. Confirm the P-28 kill order and spend freeze. Do not touch WheelieCity assets, Magnific credits, generated character art or a Steam page.

### Step 1 — Write the game brief (`GAME.md`)

Put this beside the game package (for example in `examples/<game>/GAME.md`) and keep it current. It is the agent's anchor and the owner's review surface.

```markdown
# <Game name> — game brief
Outcome: <what the player does and feels in one sentence>
Audience / age rating: <who; what content is allowed>
Core loop: <input → action → feedback → reward → ending>
Run length / replay reason: <e.g. 45–60s arcade run + local high score>
Scope in: <3–6 bullets>
Scope out: <multiplayer, accounts, LLM, purchases, public leaderboard...>
Assets: <original/procedural only? list each asset, source, licence, cost>
Spend ceiling: <0 unless owner-approved; approval id>
Data: <what the Worker stores; callsign/score only; no PII>
Chat Assistant role: <co-pilot via typed chat + copied run brief; no live bridge>
Backend: <local demo only | new Worker + D1; deployment not authorised>
Verification: <commands and the live gate owner>
```

For a production slice, this brief feeds the P-27 plan; it does not replace it.

### Step 2 — Choose and pin the stack

1. Default to the reference pattern: hand-written DSH Client module + pure rules module + Canvas 2D. No `dependencies`, no bundler, no CDN, no external server for solo play.
2. If a framework is justified, record the exact package, version and licence in `GAME.md` and the plan; bundle/vendor it into the plugin; re-check no remote script loads. Do not use a runtime CDN.
3. If an MCP server is proposed, record why, which server, licence, transport, auth, local data access and risk acceptance; it is optional developer tooling, never a runtime dependency. No MCP install is authorised by this runbook.
4. If 3D is required, run the S0 spike from the research file first: WebGL/WebGPU availability in the DSH pane, audio, pointer lock, bundle size and resize; record results before building content.

### Step 3 — Contract first (only if you need a backend)

Solo play needs no server. If the game needs persistent or shared state:

1. Decide the minimum API and data. The reference needs: health, top scores, submit score. Nothing else.
2. Write the OpenAPI contract **before** the handler: [`spec/pulsegrid-api.json`](../../spec/pulsegrid-api.json) is the template. Include every error status, body limit, required field and rate limit.
3. Write the D1 migration and rollback before handler code. The reference schema is seven non-identifying columns.
4. State the trust boundary in the contract: **scores are client-authoritative, not anti-cheat**. If competitive integrity matters, plan deterministic replay verification (server re-runs seeded rules against an action log) as a separate slice with a shared core module; do not claim it now.
5. Never store accounts, emails, IPs, device ids, user agents or raw bodies. A public callsign, score, signals, duration and server timestamp are enough for this reference.

### Step 4 — Scaffold the plugin

Start from the reference package; keep its shape and change the names.

```powershell
Copy-Item -Recurse examples/pulsegrid examples/<your-game>
```

Then rename, at minimum: directory, `package.json` `name` (for example `@local/dsh-<your-game>`), `cordis.patch.yml` row `id`/`name`, `client.js` loader `id` (must equal the package name), `app id` (`pulsegrid` → your id), tile `title`/`description`, locale `meta.title`/`meta.description`, icon, build banner, API base env var, Worker name/routes/D1 table, tests. Update scripts/URLs in the README.

**Required files (VERIFIED against `examples/hello-desktop-app/` and the live desktop code; see [aios-contract.md](../../research/game-creation/raw/aios-contract.md) §1):**

| File | Requirement |
| --- | --- |
| `package.json` | `name` equals the `window.__ModuleLoader__.load({ id })`; `type: "module"`, `private: true`; `exports` for `.`, `./client`, `./cordis.patch.yml`, `./package.json`, `./locale/*.json`, `./icon`; `files` includes runtime + locale + icon + patch; `icon: "./icon.svg"`; `dsh.bundle.patch`; `dsh.client { platform: "web", immediately: true, inject: [...] }`. |
| `cordis.patch.yml` | `- insert:` one row with unique `id`, `name` = package name, `config: {}`. |
| `index.js` | Host half; `export function apply() {}` is enough for a Client-only game. |
| `client.js` | `window.__ModuleLoader__.load({ id, factory(require) { ... } })`; returns `{ inject, apply }`; `ctx.effect(() => ctx.aiosDesktopApps.register(descriptor), '<id>.tile')`. |
| `locale/en.json` | `meta.title` and `meta.description` for Plugins/Settings; plain text, ≤320-char description in the reference. Tile title is the descriptor's literal string. |
| `icon.svg` | Original or licensed; ≤256 KiB; `viewBox="0 0 36 36"`. No absolute paths/URLs. |

**Minimal registration shape:**

```js
return {
  inject: ['slots', 'aiosDesktopApps'], // copies the shipped example; window path itself needs aiosDesktopApps
  apply(ctx) {
    ctx.effect(() => ctx.aiosDesktopApps.register({
      id: 'pulsegrid',
      title: 'Pulsegrid',
      description: 'Reference AI OS game plugin…',
      tone: 'brand',
      glyph: 'app',
      launch: {
        kind: 'window',
        defaultSize: { w: 1040, h: 720 }, // metadata: windows open maximized
        render: (props) => h(PulsegridApp, props),
      },
    }), 'pulsegrid.tile')
  },
}
```

**Do not use reserved/built-in ids:** `open-chat`, `chat-browser`, `chat-canvas`, `project-manager`, `video-reviewer`, `profile`, `memory`, `watchdog`, `api`, `design`, `deliverables`; `starter-app` is already registered by the desktop. The guide lists fewer reserved ids than the live code; follow the code/contract list. Keep `id` matching `^[a-z0-9][a-z0-9._-]{1,63}$`; title ≤80 chars, non-empty; description ≤320 chars.

**Live unknowns to verify at G3:** a second-bundle install, `inject` and `dsh.client.inject` for a new Client bundle, HMR/activation without restart, and whether a closed-over window is removed when the plugin is disabled. No test in this repo exercises those; the reference test validates only load + registration descriptor + disposal label.

### Step 5 — Build the game: rules, UI, input and Chat Assistant

1. **Pure rules first.** Put the deterministic rules in a module with no DOM/timers/imports (`examples/pulsegrid/src/game-core.js`). Give it a seeded RNG, fixed-step input, explicit state machine, clamped frame delta and pure scoring. Test it before touching Canvas.
   - Reference invariants: run starts `ready`; movement clamped to the arena; diagonal input normalised; collect = `100 × combo` and `+1.5s`; combo resets after 5s; hit = −1 life, 1.2s invulnerability, combo reset; 3 lives; 60s hard cap; `resultOf` shape `{ score, collected, maxCombo, durationMs, status }`.
   - A `dt` clamp of 50ms prevents background-tab tunnelling; tests include it.
2. **Keep the build honest.** `scripts/build-client.mjs` inlines the core into the single Client module; `client.js` is generated and committed. A test compares the committed bundle to `buildClient('')`; edit the source, rebuild, never hand-edit the generated file.
3. **Design for the real pane.** The game lives in a padded, scrollable ~55% column next to chat; use `--aios-*` tokens with fallbacks for chrome, own colours for the canvas art. Make it responsive at stacked widths; do not require edge-to-edge or remote fonts/images. Prefer a native React/canvas view; for a self-contained engine build, use the sandboxed iframe pattern below.
4. **Isolate keyboard focus.** Bind key handlers to the focusable canvas, not `window`. Clicking the board focuses it; typing in the Chat Assistant must never move the player. Clear held keys on blur; support pointer/touch drag and arrows/WASD; respect `prefers-reduced-motion` where practical. Verify this explicitly in G3.
5. **Own cleanup.** Cancel `requestAnimationFrame`, disconnect `ResizeObserver`, clear timers, release pointer capture and stop pending state updates on unmount. `ctx.effect` must dispose the tile on unload.
6. **No raw HTML injection.** No `innerHTML`, `dangerouslySetInnerHTML`, `eval` or remote scripts. Callsigns and Worker strings are rendered as text. Use a Content-Type `application/json`; no secrets in client code.
7. **Chat Assistant integration is the split, not a bridge.** The desktop renders the native chat beside your content. Add a **Copy run brief for chat** button that copies current score/status/lives/time plus prompts. The UI must say the assistant does not read the live run automatically. Do not call DSH session APIs from a third-party plugin unless a future plan explicitly approves and tests that; it is outside the `aiosDesktopApps` contract.
8. **Accessibility.** Canvas `role="application"` with an `aria-label` and visible instructions; focus ring; buttons; status regions for result/submit notes; an operable alternative to colour alone; readable contrast. These are design requirements; the live UX gate confirms them.

**Reference implementation:** [`examples/pulsegrid/src/game-core.js`](../../examples/pulsegrid/src/game-core.js), [`src/client-ui.js`](../../examples/pulsegrid/src/client-ui.js), [`scripts/build-client.mjs`](../../examples/pulsegrid/scripts/build-client.mjs).

**Sandboxed-engine variant (verified pattern in `examples/will-run/`):** when a game is already a complete engine document (Three.js/WebGL, Web Audio, its own `window` key handlers), keep it intact in an `<iframe sandbox="allow-scripts">` with `srcdoc` and no `allow-same-origin`. The native Chat Assistant remains the desktop's sibling pane. The plugin chrome adds only a header/copy button; the game posts a **value-only** snapshot and measured height to its parent via `postMessage`, and the parent verifies `event.source === iframe.contentWindow` and the message shape before using it. Set a specific CSP in the game document (`default-src 'none'`, inline scripts/styles only, `connect-src 'none'`) and keep remote hosts out. Clicking the Chat Assistant blurs the iframe and pauses the ride; show a clear Paused/resume message rather than letting the game keep running while the player types. Do not grant `allow-same-origin`, `allow-top-navigation`, popups or forms. This isolates a heavy game document from the desktop while still satisfying the `window` launch contract.

**Reference implementations:** the native Canvas path is [`examples/pulsegrid/src/game-core.js`](../../examples/pulsegrid/src/game-core.js) + [`src/client-ui.js`](../../examples/pulsegrid/src/client-ui.js); the sandboxed-engine path is [`examples/will-run/src/plugin-ui.js`](../../examples/will-run/src/plugin-ui.js) + [`src/game/app.js`](../../examples/will-run/src/game/app.js) and [`docs/GRAPHICS.md`](../../examples/will-run/docs/GRAPHICS.md).

### Step 6 — Worker + D1 (optional, conditional)

Skip entirely if solo play has no shared state. If needed, copy the reference service into a **new** `services/<your-game>-service/`; never add game routes to `account-service`.

1. Copy `services/pulsegrid-service/` and rename Worker/D1/binding/routes/spec/tests. Keep a separate D1 database.
2. Keep the validation table from the Worker README: body ≤2048 bytes; JSON content type; callsign 3–16 chars; score integer 0–100000 and `≤ collected × 500`; collected ≤300; duration 1000–65000ms; `clientRunId` unique; rate limit 5/callsign/60s; exact-origin CORS; no credentials; no wildcard; no PII.
3. Tests use `node:sqlite` + a D1-shaped adapter; keep them offline. The Worker test suite asserts contract/route agreement, health/D1 fail-closed, ordering, idempotency, 19 invalid submissions, size/content-type/JSON errors, CORS, rate limit, 404/405, and migration apply/rollback.
4. Build the plugin with the Worker base URL only when ready for local-demo vs cloud testing:

   ```powershell
   $env:PULSEGRID_API_BASE = 'https://<your-worker>.<your-subdomain>.workers.dev'
   node examples/<your-game>/scripts/build-client.mjs
   ```

   Leave it empty for local demo; the plugin falls back to browser `localStorage` and says so. Do not put a token, query string or secret in a client-visible API base.
5. `wrangler.jsonc` in the reference has a placeholder D1 id and a local origin allowlist; it is not deployable as-is. New Cloudflare resources require owner approval; current deployment is blocked (§9).

### Step 7 — Automated verification

Run from the repository root. For the reference slice on 2026-12-29 UTC:

```powershell
node examples/pulsegrid/scripts/build-client.mjs
node --check examples/pulsegrid/client.js
node --check examples/pulsegrid/index.js
node --check services/pulsegrid-service/src/index.js
node --test --test-isolation=none examples/pulsegrid/test/game-core.test.mjs examples/pulsegrid/test/plugin.test.mjs services/pulsegrid-service/test/worker.test.mjs
node scripts/verify.mjs
npm run check
npm run game:test
```

**Observed results (VERIFIED 2026-12-29 UTC):**

| Check | Result |
| --- | --- |
| Build | `client.js` generated from source; API base empty (local demo); 42,925 bytes after the final rebuild |
| Rule tests (`game-core.test.mjs`) | **12/12 pass** — determinism, normalisation, bounds, collect/score/combo, 60s cap, hazard hit/invulnerability, lives-out, timer-out, sweeper bounce, dt clamp |
| Plugin tests (`plugin.test.mjs`) | **5/5 pass** — generated bundle reproducible, manifest/exports/locale/icon, Cordis row/host, module load + one `window` registration + disposal label, no remote scripts/raw HTML injection |
| Worker tests (`worker.test.mjs`) | **13/13 pass** — contract/manifest agreement, health/D1 fail-closed, leaderboard ordering/limit, idempotency/conflict, 19 invalid payloads, body size/type/JSON, exact-origin CORS, rate limit/recovery, 404/405, migration apply/rollback and column audit |
| Total | **30/30 tests pass**; `node --check` clean |
| Root gates | `node scripts/verify.mjs` → PASS; **`npm run check` → exit 0** (bundle verify, plan gate, security gate, `game:test`); `npm run game:test` → 30/30 pass |

Record actual command output with the date and Node version; do not paste a stale count. `npm test`/`npm run check` output is the repo evidence; save it with the task handoff.

**What these tests do NOT prove:** live install/activation, actual rendering in the DSH pane, keyboard/focus behaviour in the real desktop, resize/stacking, real browser CORS/CSP, Worker deploy, D1 parity on Cloudflare, or accessibility/UX quality. Those belong to G3–G5.

### Step 8 — Install and verify in the running desktop (required G3; NOT DONE here)

The reference plugin is a separate bundle. Installing it changes the DSH profile for every session there; it is an owner-permitted action. **Do not hand-edit profile `package.json`/`cordis.patch.yml` or run package managers in the profile directory.**

1. Install the package directory with the supported route: `plugin_manager` `action: "install_bundle"` targeting the package directory (resolved to its absolute path by the tool call; never hardcode host paths in docs/evidence), or **Plugins → Add plugin** in the UI for a local directory. Do not pass `approvedBuilds` unless the owner explicitly approved those build scripts; this reference has none.
2. Read the installation result: `application` and `warnings` decide whether it is live. Do not infer from logs.
3. Run this checklist and record pass/fail with evidence (screenshots/recording via the Video Reviewer if available):
   - [ ] Tile **Pulsegrid** appears in the AI OS app menu with the right title/description/icon; locale metadata shows in Plugins.
   - [ ] Launch opens a full-canvas window with **native Chat Assistant on the left** and the game on the right. No blank pane, no slot error.
   - [ ] **Start run** works; canvas renders; score/time/lives/HUD readable; sound-free design works.
   - [ ] Clicking the board focuses it; WASD/arrows move; clicking Chat Assistant and typing does **not** move the player; returning to the board regains control.
   - [ ] Pointer/touch drag steers; releasing stops; focus loss clears input.
   - [ ] Run end (time or 0 lives) shows results; local leaderboard saves; reload keeps local scores (demo mode only).
   - [ ] "Copy run brief for chat" copies; pasted prompt in Chat Assistant produces sensible help; the assistant does **not** claim to see live state it cannot see.
   - [ ] Disable/remove the plugin: tile disappears, open game window closes; no console errors; desktop still works.
   - [ ] Light/dark, narrow/stacked widths, Voice panel open/closed (if used) do not break layout.
4. If any check fails, fix and re-run. Do not move to G5/G6 on unverified UI.

**Current status: NOT RUN.** The reference plugin was not installed because the task was documentation/reference authoring and no install permission was given; therefore "playable in AI OS Desktop" remains unverified. The runbook itself is complete only after a person or permitted agent performs this step.

### Step 9 — Worker deployment (conditional G4; currently NOT AUTHORISED)

**Do not deploy today.** The P-27 security hold (T-792/T-800) is active, the Watchdog admin runner/Cloudflare adapters are inactive, and the D1-capable host route is pending; [`APPLICATION_STRUCTURE.md`](../APPLICATION_STRUCTURE.md) §6 says no deployment or redeploy is authorised until resolved.

When the owner clears a future deployment:

1. Record a reviewed plan/manifest with `applicationStructure`, `secretsAndCredentials`, `deploymentAccess`; add new Worker/D1 parameters to `settings/cloudflare.json` (or an approved multi-worker convention) and reviewed tooling. Do not repurpose the account-service deploy script.
2. Create a separate D1 database; apply `0001_init.sql`; put the real non-secret id in `wrangler.jsonc`; set `ALLOWED_ORIGINS` to the exact DSH Web Client origin(s). Never wildcard.
3. Deploy only through the approved Watchdog/host credential route. Credentials are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` by Vault reference; agents never read/print/log/paste them. The host wrapper mints/revokes short-lived credentials in `finally`. A direct agent shell must not inject or export them.
4. Verify live: `/api/health` 200; `OPTIONS` and `GET` from the exact allowed origin return that single `Access-Control-Allow-Origin`; disallowed origin gets none; a valid submission appears on the leaderboard; invalid payloads fail closed; rate limit triggers; logs contain no bodies/PII. Record observed outputs.
5. Rollback: redeploy the previous Worker version; run `0001_init.rollback.sql` only on an owner-approved database with confirmed data retention. Never drop a shared DB.

Until this gate passes, keep `PULSEGRID_API_BASE` empty (local demo) and describe the Worker as un-deployed.

### Step 10 — Independent review and handoff

1. Freeze the change set, rebuild `client.js`, re-run tests and record commands/outputs/digests.
2. Run a completed-work review through the repository's review gate with an independent reviewer (not the author). Include the review surface: plugin source, generated bundle, tests, spec, Worker, migrations, docs, config, and evidence. Plan/manifest and policy items follow the P-27 standard; no self-review.
3. Update T-825 (or your task) to `review` with evidence: files, test results, G3 evidence or "not run", deployment "none", owner decisions needed. Do not mark `done`.
4. Handoff must state: what was built, what was verified, what is unverified (for this slice: live UI, real CORS, deployment), residual risks, and the next owner decision.

---

## 7. Chat Assistant co-pilot: how to use it honestly

The Chat Assistant is genuinely useful for design critique, rule explanations and code changes when the session can access the files. It is not an in-game NPC and has no automatic state feed.

**What works today (by contract):**

- Player clicks **Copy run brief for chat**, pastes into the native pane, asks for advice or a change.
- An agent in a session with repository access can read/edit `examples/<game>/src/*`, run tests, rebuild `client.js`, and hand back a diff. It does not deploy or spend.
- A developer can test "what should happen when…" against the rules and tests; ask the assistant to read `GAME.md` and the core first.

**What does not exist:**

- A plugin → chat send/read API, game state subscription, automatic context injection or voice routing from the game pane. The reference does not call DSH session APIs from the plugin.
- In-game LLM calls/NPC dialogue. Adding those needs a Worker endpoint, cost limits, prompt-injection review, latency/child-safety review and a plan.

**Future deliberate bridge (not built):** a Host-side tool or approved workspace file the agent can read, or a reviewed extension of the `aiosDesktopApps` contract; it needs its own plan and tests. Until then, never claim "the assistant can see your game".

---

## 8. Security, privacy, content and spend

- **Trusted code:** plugins are unsandboxed. Only install reviewed bundles; no remote scripts/CDNs; bundle third-party engines and record licences; no `eval`/raw HTML injection; CSP/permission behaviour of the DSH page is unverified.
- **Credentials:** never in client code, repo, docs or prompts. Only `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` by Vault reference; owner enters/rotates; approved host wrapper only. No secret-file reads.
- **Worker:** validate every field; 2048-byte body cap; exact-origin CORS; no wildcard; no credentials; no PII; no request-body logging; rate limit; JSON errors. CORS is not auth; public clients can call it.
- **Leaderboard:** public callsigns; do not use real names; no moderation/reporting/age gate/retention job yet. Do not expose publicly without owner policy and moderation plan. A callsign can be copied; there is no identity/ownership except optional future auth.
- **Anti-cheat:** not provided. Score bounds/rate limits are casual-junk controls. For competitive stakes, use deterministic replay verification server-side and do not ship trust in client scores.
- **Content/age:** the P-28 kill was caused by off-brand adult-coded character art and unapproved credit spend. Keep v1 original/procedural, audience-appropriate, with a written asset register and zero external spend unless specifically approved. No Magnific/credit-generated assets without explicit owner approval and a ceiling.
- **Assets:** every font/image/audio/engine/model must have source, licence and allowed-use recorded. No "found online" assets. No Steam page/trailer/capsule or public release in this runbook; that is a separate owner-gated project.
- **Privacy:** collect the minimum; the reference stores callsign/score/collected/duration/timestamp only. Do not add IP/device/account collection without a plan and notice.

---

## 9. Reference slice: what exists and what was proven

| Artefact | State |
| --- | --- |
| `examples/pulsegrid/` | Complete source, generated `client.js`, manifest, locale, original icon, README, tests. Local-demo build. |
| `services/pulsegrid-service/` | Complete Worker source, OpenAPI, migration + rollback, D1 test adapter, 13 tests, README, placeholder `wrangler.jsonc`. **Not deployed.** |
| `spec/pulsegrid-api.json` | Frozen 3-path OpenAPI 3.1.0 contract; route coverage tested. |
| Tests | **30/30 pass offline** on Node v24.6.0 (12 rules + 5 plugin + 13 Worker), 2026-12-29 UTC. |
| Live install / UI | **Not run.** No tile has been observed in the running desktop; no screenshot/video of Pulsegrid exists. |
| Worker deploy / D1 live | **Not run, not authorised.** |
| Independent review | Not yet recorded for this runbook/example; the Unity runbook review is separate. |

**Why the reference uses no bridge:** it proves the honest baseline: the game is a native plugin view; the Chat Assistant is the native pane beside it; the run brief is explicit. Features beyond that need separate plans.

---

## 10. Adapting this runbook to another game

1. Copy `examples/pulsegrid/`; update `GAME.md`; rename ids/paths per Step 4. Keep one game per package and one tile per app id.
2. Replace rules/tests first: define state machine, scoring, win/lose, timers, RNG seed, input; write deterministic tests; then UI.
3. Keep the same focus rule: key handlers on the focused canvas, never `window`; test with Chat Assistant typing.
4. Skip the Worker until a real shared-state need exists. If you add one, design the smallest contract; keep PII out; use local demo fallback.
5. If you add an engine, keep the plugin contract and the Chat Assistant split; bundle locally; run the S0 performance/CSP/WebGL spike; record licence/version. Do not concede to a CDN or iframe silently.
6. **Borrowing from the WheelieCity idea honestly:** keep its best insight — e.g. a high-risk wheelie that builds multiplier while degrading steering and effective aim, with a loop-out penalty — only if every number and state transition is specified and tested. The independent review found the original runbook's wheelie/aim coupling under-specified (reticle widening had no hit-window rule) and its multiplier math inconsistent. In a plugin game, define e.g. a target-aim cone and prove the risk/reward in rules tests. Keep its explicit non-goals (no suspension/tire model/ragdoll) and its "hold the line" discipline. Do not import its Unity instructions or launch plan.
7. If the owner wants a standalone Unity/Godot/Roblox title, treat it as a **new project** with its own intake, plan, budget, brand brief, assets and release gates — not this runbook, and not P-28 by default.

---

## 11. Failure modes and rollback

| Failure | Do this |
| --- | --- |
| Baseline check fails before edits | Record the command/output, stop, report blocker; do not attribute to new work. |
| Rule test fails | Fix the rule or the test expectation; do not weaken assertions to get green; re-run. |
| Build/test failure in a confined shell (`spawn EPERM`) | This is the sandbox's child-process boundary, not the code. Run tests with `--test-isolation=none`; report it. Do not treat as product failure. |
| Plugin manifest/registration fails | Check package name = loader id, exports/files, locale/icon, unique id; run `node --check` + plugin tests. Do not install until green. |
| Tile does not appear after install | Check installation result `application`/`warnings`, desktop bundle enabled, `aiosDesktopApps` injection, console errors. Do not edit profile files by hand. |
| Chat Assistant missing or typed keys move game | Verify `launch.kind === 'window'` and id not reserved; ensure key handlers are focus-local. Fix and re-run G3. |
| Worker CORS fails | Check exact Origin against `ALLOWED_ORIGINS`; no wildcard/trailing slash; OPTIONS returns 204 with header. If CSP blocks, record and report; do not bypass with proxy/CDN without review. |
| Deploy or live check fails | Keep `PULSEGRID_API_BASE` empty/local demo; report; redeploy prior version; no DB drops without owner approval. |
| Any request to bypass a gate, spend money, deploy or publish | Stop; ask the owner; record decision. |

**Rollback of the plugin:** disable/remove the bundle through the supported plugin route; it removes the tile and open window. Local demo data is browser `localStorage` under `pulsegrid.local.scores.v1`; clearing site data removes it. No repo/profile hand edits.

---

## 12. Open owner decisions

1. **Install permission:** may an agent install `@local/dsh-pulsegrid` into the `desktop` profile to complete G3 (and capture evidence), or will the owner do it?
2. **Backend/deployment:** is a public leaderboard wanted at all? If yes, when is the security hold cleared, which Worker/D1/config shape is approved, and who reviews the public abuse/moderation plan?
3. **Chat bridge:** is a deliberate game-state/tool bridge worth a future slice, or is copy-brief enough? (Default: copy-brief only.)
4. **Engines/MCP:** any external engine or Roblox track? Any MCP server install approval? (Default: none for v1; optional browser QA later.)
5. **WheelieCity/Unity:** keep as killed reference only, or charter a separate standalone project with a new budget/brand/release plan?

---

## Appendix A — Evidence register

**Executed 2026-12-29 UTC (reference slice):**

```text
node examples/pulsegrid/scripts/build-client.mjs                 → built client.js; API base empty
node --check examples/pulsegrid/client.js                         → exit 0
node --check examples/pulsegrid/index.js                          → exit 0
node --check services/pulsegrid-service/src/index.js              → exit 0
node --test --test-isolation=none examples/pulsegrid/test/game-core.test.mjs \
  examples/pulsegrid/test/plugin.test.mjs \
  services/pulsegrid-service/test/worker.test.mjs                → 30 pass, 0 fail
```

**Repository evidence:**

- [`docs/APP_DEVELOPER_GUIDE.md`](../APP_DEVELOPER_GUIDE.md) — plugin-to-app quickstart, `window` launch, lifecycle, test checklist.
- [`docs/DEVELOPER_API.md`](../DEVELOPER_API.md) — native surfaces, chat + content split, limits.
- [`docs/APPLICATION_STRUCTURE.md`](../APPLICATION_STRUCTURE.md) — structure, credentials, deployment hold.
- [`docs/PLAN_STANDARD.md`](../PLAN_STANDARD.md) — what counts as a plan.
- [`client.js`](../../client.js) — `aiosDesktopApps` registry, `RegisteredAppHost`, `windowUsesContentChatSplit`, `renderWindowBody`.
- [`examples/hello-desktop-app/`](../../examples/hello-desktop-app/), [`examples/pulsegrid/`](../../examples/pulsegrid/README.md), [`services/pulsegrid-service/`](../../services/pulsegrid-service/README.md), [`spec/pulsegrid-api.json`](../../spec/pulsegrid-api.json).
- [`research/aios-contract.md`](../../research/game-creation/raw/aios-contract.md), [`research/engines-and-roblox.md`](../../research/game-creation/raw/engines-and-roblox.md), [`research/mcp-servers.md`](../../research/game-creation/raw/mcp-servers.md).
- [`docs/reviews/unity-wheeliecity-runbook-review.md`](../reviews/unity-wheeliecity-runbook-review.md).

**External primary sources (read 2026-12-29 UTC; see raw files for full lists):**

- Roblox Studio MCP — <https://create.roblox.com/docs/en-us/studio/mcp>; Open Cloud with Studio MCP — <https://create.roblox.com/docs/en-us/studio/mcp-open-cloud>; Open Cloud — <https://create.roblox.com/docs/cloud>.
- Phaser — <https://phaser.io/oss/docs/phaser/getting-started/what-is-phaser>; PixiJS — <https://pixijs.com/8.x/guides/getting-started/intro>; KAPLAY — <https://github.com/kaplayjs/kaplay>; Babylon.js — <https://github.com/BabylonJS/Babylon.js>; PlayCanvas — <https://developer.playcanvas.com/user-manual/getting-started/open-source/>; three.js — <https://github.com/mrdoob/three.js>; Godot web export — <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html>; Bevy — <https://bevy.org/learn/book/is-bevy-right-for-your-project/>; Luanti — <https://www.luanti.org/en/>; Veloren — <https://github.com/veloren/veloren>.
- MCP servers: Playwright MCP — <https://github.com/microsoft/playwright-mcp>; Chrome DevTools MCP — <https://github.com/ChromeDevTools/chrome-devtools-mcp>; Unity docs, CoplayDev/unity-mcp, hybridindie/godot-mcp, ahujasid/mcp-for-blender, Epic UE 5.8, PlayCanvas editor-mcp-server — full URLs in [`raw/mcp-servers.md`](../../research/game-creation/raw/mcp-servers.md).

---

## Appendix B — Change control

- **Runbook version:** 1.0.0, proposed for owner review. Changes to the plugin/Worker contract, reserved ids, data fields, security rules or deployment route require a new version and a fresh review.
- **Not legal advice.** Licence/terms summaries are research pointers; the owner decides adoption.
- **Do not copy claims from this runbook into a status report without re-running or re-reading the evidence.** The environment changes; a past pass is not a current pass.
