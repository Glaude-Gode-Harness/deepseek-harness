# Will Run — game brief

**Outcome:** ride a country-club street on an electric bike, feather a 60–70° wheelie for a cash multiplier, throw newspapers at campaign signs and mailboxes, land clean, and avoid costly car/house window hits.

**Audience / brand:** owner decision required. Current content references the PURL beanie, hip-hop soundtrack, fictional political yard signs (AVERY REED, MORGAN PINE, JORDAN VALE, CASEY BROOK), and window-breaking penalties. It is not automatically a children's/family title. P-28's kill order and the frozen Magnific balance remain in force; no new art, audio, credits or character direction has been generated for this conversion.

**Core loop:** hold Space for throttle → feather it to hold 60–70° → throw (Enter/F or aim and click) at signs/mailboxes → clean landing banks ride cash → late wheelie loop-outs at 102° lose unbanked cash → restart keeps the wallet (including negative balances).

**Run length / replay reason:** continuous arcade run; score is cash balance plus signs/mailboxes; the street wraps every 464 m visually while targets continue with unique economic IDs.

**Scope in (this slice):**

- Native DSH Client `window` plugin (`id: will-run`) beside the native Chat Assistant.
- Self-contained Three.js r160 game in a sandboxed `allow-scripts` iframe; no CDN/network/assets at runtime.
- Value-only state bridge to the plugin and shell (live HUD + Share menu high score); the old `Copy run brief for chat` chrome was removed.
- Graphics pass: procedural sky/clouds/haze, PBR environment reflections, higher-resolution shadows, asphalt/grass/sidewalk/stucco textures, rider contrast, HUD polish, vignette.
- Start screen: live 3D hero camera shot of the real rider, WILL RUN logo, Play game, Watch demo, Leaderboard toggle, controls hint and a per-device local leaderboard card (top five runs, best balance, best signs, run count, courier name). `Menu` returns to it.
- Presentation modes (windowed Developer Mode only): `Full screen` in the compact plugin toolbar asks the AI OS shell to open the in-app **Player Mode** full-stage view (the game fills the AI OS canvas; the AI OS top bar and footer stay; the browser Fullscreen API is never used); `Play game` starts the run in place and never requests OS full screen; `Phone mode` in the toolbar (390 px phone frame + compact mobile layout: short header, tall 3D view, docked controls, single-column start screen). Standalone narrow viewports use the same responsive start layout.
- AI OS Desktop work modes: **Developer Mode** (full desktop with tools) and **Player Mode** (game-first App screen: fills the stage edge-to-edge under a slim shell top bar with game title, User menu, Play / Learn / Build, Chat, Share, overflow menu and Close). **Chat is closed by default in Play** and opens with one click as a solid card over the right of the stage on wide screens (full overlay on mobile/narrow sidecar); in **Learn** and **Build** the right-side chat opens automatically for the learning session and the course makes room for it, so the lesson and its Next button stay visible beside the chat (the **×** hides it, **Chat** reopens it). The composer keeps its **mic** button for voice input. **User** lists users/desktops and can add another user when the plan allows. **Share** offers **Share game** and **Share high score** (clipboard, or native share sheet when available). **Learn** embeds **Lesson 1 — Learn How To Create Your Own Game!**, a kid-first course of 6 phases and 20 short visual steps with a large primary Next button; **Build** opens the course at **Phase 6 · Build**; Play controls inside the lesson return to the game. The technical "how it was built" material is left for a later lesson. Will Run opts in with `player: true`; its custom icon owns the whole 54 px dock tile edge-to-edge; the player pane passes `fill` so the view fills the stage. The **×** closes the player game and returns to the desktop.
- Game chat: `chat: { sessionId: 'session-1cd028bb-2e05-4254-98cd-72a515781ba4', label: 'Will Run — game chat' }` in the plugin descriptor. In **Developer Mode** the left chat pane beside the Will Run window is pinned to this game-building conversation. In **Player Mode** the chat is a right-side overlay: closed by default in Play and exposed automatically in Learn and Build; it is remembered under `aios.playerchat.v1.will-run` and can be hidden with the **×** or reopened with **Chat**.
- Custom game tile icon (sunset, sun, lightning bolt, rider and bike) passed as the plugin `icon`; the generic glyph remains only as a fallback.
- Source extraction, reproducible build, offline tests and graphics notes.

**Scope out (for now):**

- Cloudflare Worker/leaderboard deployment (P-27 deployment hold; account-service is not reused).
- Accounts, payments, multiplayer, moderation, public leaderboard, in-game LLM calls.
- Any change to the wheelie↔aim design unless the owner explicitly chooses one. Note: the uploaded build's aim is not degraded by wheelieing and steering authority drops only ~6–12%; sweet-spot wheelie cash is $1/sec base and $2/sec sweet (wheelie cash is deliberately small in the current code). See `docs/GRAPHICS.md` and the review history before retuning.
- Reusing P-28 assets or resuming WheelieCity. This is a separate Will Run conversion.

**Assets:** Three.js r160 (MIT licence bundled); world geometry/textures and rider geometry are generated procedurally in code; audio is embedded base64 MP3 (`motor`, `music`, `glass`) and a Web Audio synthesis/mixing graph. The uploaded README calls the audio "original"; no author/licence record shipped. **Owner action:** record audio/art provenance and rights before public release. No new external assets were added in this conversion.

**Spend ceiling:** $0. No generation, purchases, credits or MCP/engine installs.

**Data:** no analytics, cookies or network calls. The only persistence is the local leaderboard under `will-run.leaderboard.v1` (courier name, top-five cash/signs/windows entries, run count, timestamps). In the sandboxed plugin frame localStorage is unavailable, so the host plugin stores the same key and validates/relays it in `hello`; standalone builds use localStorage directly. The iframe posts a small value-only snapshot (speed, pitch, cash, counts, phase), measured height and leaderboard to its parent via `postMessage`; the plugin re-emits value-only share data for the shell Share menu. Share actions copy text or open the OS share sheet only when the player clicks them. No PII beyond an optional chosen courier name. No online leaderboard or anti-cheat.

**Chat Assistant role:** optional one-click side-card chat in Player Mode (and the native pane beside the window in Developer Mode); no automatic live state access. When the assistant can access this repository, it can read/edit `examples/will-run/` and run the tests/build. Clicking the chat blurs the game iframe and pauses the ride by design; click the game and press Resume or Space to continue.

**Backend:** local-only. A Worker leaderboard is a later slice; deployment is blocked by the P-27 security hold and would need a new reviewed plan and `settings/cloudflare.json` shape.

**Verification:** see `README.md` §Verify and the root `game:test`/`check` scripts. Headless render + live demo, start screen, leaderboard, phone-mode and full-screen layouts were verified 2026-12-29 UTC with zero console errors; the plugin is installed and enabled in the live DSH desktop profile. `scripts/verify.mjs` covers the work-mode registry option and chat-binding helper; the new mode stage was reloaded into the live profile. Physical phone/GPU performance and audio remain unverified.
