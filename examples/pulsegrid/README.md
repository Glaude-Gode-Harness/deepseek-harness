# Pulsegrid — reference AI OS Desktop game plugin

**Status:** working reference slice for the [AI OS game-creation runbook](../../docs/runbooks/aios-game-creation.md). Automated tests pass; live installation and visual verification in a running DSH Desktop window are **not** performed by this slice. It has not been deployed, published or submitted anywhere.

Pulsegrid is a small neon arcade game that proves the intended shape:

- a **DSH Client plugin** registers an AI OS Desktop tile through `ctx.aiosDesktopApps.register`;
- the tile uses the **`window` launch kind**, so the desktop renders the native **Chat Assistant** pane on the left and the game content on the right (see `docs/APP_DEVELOPER_GUIDE.md`);
- the game is native React + Canvas 2D — no iframe, no second server, no engine runtime;
- a pure, deterministic core (`src/game-core.js`) carries the rules and is unit-tested;
- the generated `client.js` is one browser module; the optional **Cloudflare Worker + D1** backend is under `services/pulsegrid-service/`.

The game does not call a model and does not send game state to the Chat Assistant. The native chat beside a window app is scoped to the active **profile workspace**, not automatically to this repository, and the plugin receives no chat messages or send function. For code changes, use a session that can access the game files (or give the assistant the relevant files); the **Copy run brief for chat** button gives the player a paste-ready summary of the current run. This slice deliberately adds no custom chat bridge.

## Play (once installed)

1. Install this folder as a local DSH bundle in the profile that has **AI OS Desktop (Native)** enabled.
2. Open **AI OS Desktop (Native)**; the **Pulsegrid** tile appears in the app menu.
3. Launch it. The native Chat Assistant is on the left; the game is on the right.
4. Press **Start run**, then click the board. Move with arrow keys or `WASD`; drag inside the board for pointer/touch steering.
5. Collect the gold signal, avoid the red diamonds and orange sweepers. Each collect adds `100 × combo` and `1.5s`; the combo resets after 5s without a collect. A hit costs a life and resets the combo. Three lives; 45s start clock, pickups can extend it to 60s, and a run is hard-capped at 60s elapsed.
6. At the end the score is saved to the browser's local demo board, or posted to the Worker when the plugin was built with `PULSEGRID_API_BASE`.

Keyboard input is bound to the focused canvas, not `window`, so typing in the Chat Assistant does not move the player. Clicking the Chat Assistant input moves focus away from the game; click the board to steer again.

## Build

```powershell
# from the repository root
node examples/pulsegrid/scripts/build-client.mjs
```

Without `PULSEGRID_API_BASE` the plugin runs in **local demo mode**: the leaderboard is stored in this browser only (`localStorage` key `pulsegrid.local.scores.v1`). To compile in a Worker URL:

```powershell
$env:PULSEGRID_API_BASE = 'https://pulsegrid-service.<your-workers-subdomain>.workers.dev'
node examples/pulsegrid/scripts/build-client.mjs
```

The URL is public and baked into the browser bundle. Never put a token or secret in it. Re-run the build after editing `src/game-core.js` or `src/client-ui.js`; the generated `client.js` is committed.

## Test

```powershell
# from the repository root
node --test examples/pulsegrid/test/game-core.test.mjs examples/pulsegrid/test/plugin.test.mjs services/pulsegrid-service/test/worker.test.mjs
```

In a confined DSH shell where Node's test runner cannot spawn child workers (`spawn EPERM`), add `--test-isolation=none` (and optionally `--disable-warning=ExperimentalWarning`); `npm run game:test` at the repo root uses that form.

These are offline tests: deterministic rules, plugin registration contract, generated-bundle reproducibility, Worker validation and D1 behaviour against SQLite. They do not install the plugin or render the UI.

## Files

| File | Purpose |
| --- | --- |
| `package.json` | DSH bundle manifest: `dsh.bundle.patch`, `dsh.client`, exports for client, locale and icon. |
| `cordis.patch.yml` | Inserts the `pulsegrid` row pointing at `@local/dsh-pulsegrid`. |
| `index.js` | Empty Host half; the app is Client-only. |
| `src/game-core.js` | Deterministic rules: movement, combo, hazards, timers, scoring. Source of truth for tests. |
| `src/client-ui.js` | React + Canvas UI, keyboard/pointer handling, leaderboard client, Chat Assistant brief. |
| `scripts/build-client.mjs` | Inlines core + UI into the generated `client.js` and bakes in `PULSEGRID_API_BASE`. |
| `client.js` | Generated DSH Client module (`window.__ModuleLoader__.load`). Do not hand-edit. |
| `locale/en.json`, `icon.svg` | Plugin Manager metadata and original icon. |
| `test/` | Rule, plugin-contract and generated-bundle tests. |

The backend is documented in [`services/pulsegrid-service/README.md`](../../services/pulsegrid-service/README.md).

## Limits (intentional)

- Scores are **client-authoritative** in this slice. The Worker validates types, ranges, plausibility against `collected`, payload size, duplicate run ids and a per-callsign rate limit; it is not anti-cheat and cannot stop a modified client. A replay-verifiable server simulation is a future slice.
- The leaderboard is public and unauthenticated. Use a callsign, not a real name. There is no moderation queue, reports, blocking or age gate; do not expose it to the public internet without those.
- No multiplayer, matchmaking, rooms, chat backend, in-game LLM or payments.
- The plugin is trusted first-party code and runs unsandboxed inside the desktop content pane (as documented in `docs/APP_DEVELOPER_GUIDE.md`). Only install reviewed bundles; there are no CDN scripts or remote assets.
- The Worker template is not deployed. Its `wrangler.jsonc` contains a placeholder D1 id and an allowlist origin for local testing; create the database and set the real origin only through the approved deployment route.
