# 04 — The first two child-container samples: Will Run and Just Kidding

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Task:** T-887 (`G-210`) · **Date:** 2026-12-31
**Owner direction:** "We already have 2 sample apps that can be put in a container. This example combined 2 games in one. The other is on our desk top. 'Will Run' and its incorporated into this. We built the game and added an educational learning experience to it." Archive: `<downloads>/Just-Kidding-v10-Source.zip` (19,504,132 bytes; untouched).
**Machine-readable companion:** [`sample-apps-inventory.json`](sample-apps-inventory.json).
**Status:** VERIFIED from source/archive and tests; not an owner decision, not an authorization to modify either app.

## 1. Why this makes the structure concrete

The owner's point: this is not a broad framework build. The structure now exists, and two real apps already fit it:

| Sample | What it is | What it proves for containers |
|---|---|---|
| **Will Run — Country Club Cash Run** | Installed DSH plugin `@local/dsh-will-run` in `<workspace>/examples/will-run`; 3D Three.js wheelie/throw arcade plus Lesson 1 "Learn How To Create Your Own Game!" with Player Mode Play / Learn / Build | A **plugin-template child container**: the package skeleton (`package.json`, `cordis.patch.yml`, `index.js` Host route, `client.js` bundle, `src/`, tests, lesson) is the template; the AI OS Desktop base + scaffold supplies the desktop, `aiosDesktopApps` registry, Player Mode, player chat, iframe sandbox and local-storage bridge |
| **Just Kidding v10** | Source archive: **two games in one** — Paperboy Las Vegas and Jump Zone — plus rider lobby, item shop, local leaderboard preview and the developer-edition learning guide `START-HERE.html` ("Keanu's first game mod"); static multi-page bundle served from `dist/` | A **static-bundle child container**: the existing `dist/` + `src/` + build scripts + tests + learning guide drop into a container template; no server, account or external connection is needed; 103 tests pass as delivered |

Both are **game + educational learning** apps: Will Run ships a structured Play/Learn/Build course and chat-assisted lesson; Just Kidding ships a guided code-modding worksheet with experiments (gravity 7.9 → 3.95, height/air-time comparison; colour; key binding; ramps; shop model) and local-server/build commands. They are the same family: Just Kidding's `src/game-adapter.js` is titled "Will Run Garage Ride adapter" and uses `will-run` storage keys, and its ride physics/controls match Will Run's brief.

That gives the first **domain container type**: `games + learning`, with two template variants (DSH plugin game, static multi-page game bundle). Other domains (spreadsheets, documents, calendars, email) follow the same shape: a template (source + build + tests + lesson/content + asset/licence manifest) plus the shared base + scaffold, with a different child-container artifact.

## 2. Sample 1 — Just Kidding v10 (static game bundle, two games + learning guide)

**Archive:** 77 entries, 22,678,174 bytes uncompressed (21.63 MiB). Groups: `dist/` 47 files / 21,361,075 B (served at site root); `src/` 11 files / 1,181,130 B; `scripts/` 5 files / 23,545 B (Python 3 builds + `pack-assets.cjs`); `tests/` 11 `.cjs` files / 99,483 B; root `README.md` 4,687 B, `START-HERE.html` 8,201 B, `.gitignore`.

- **Two games in one:** game picker `dist/index.html` ("Choose your game": Street ride 30 sec / Freestyle 30 sec / Item Shop). **Paperboy Las Vegas** (`dist/paperboy.html`, `dist/rider-lobby.html`): four riders (Keanu, Drew, David, Khaleesi), Pink Petal bike, 3D lobby, 30-second timed ride, 60-70° wheelie, paper throws, ramps at 78 m and 252 m, four air tricks (+10 coins, up to 20/run), banked cash, loop-out at 102°, crossing pets, item shop (12,450 demo credits; 54T sprocket +8% lift; 72V +15% acceleration / +25% speed cap), local City League preview. **Jump Zone** (`dist/jump-zone/`): three.js 3D backflip jump with charge meter (hold Space, release), tap B per backflip, landing rules, Keanu rig; `physics.js` gravity 7.9 gives about 5.50 m peak / 2.36 s full jump.
- **Educational layer:** `START-HERE.html` — "Keanu's first game mod", Developer edition, guided experiments and code reading: half gravity (3.95) → compare height and air time (about 3.34 s), change rider colour `0x23212d → 0x00cfff`, find `KeyB`, rider hat fit, cat price, ramps `[78,252]` and `j.coins+=10`, touch-to-action path, rebuild (`py -3 scripts/build-game.py`), serve locally (`python -m http.server 8742 --bind 127.0.0.1 --directory dist`). It is a static guide, not a tracked course (no learning ledger).
- **Runtime:** static HTML/CSS/vanilla JS, three.js, WebGL, audio, webfonts (licence txt files included), `localStorage` for shop/locker, local leaderboard preview. No accounts, no credentials, no network required, no online rankings/payments.
- **Tests:** `node --test tests/*.cjs` → **103 tests, 103 pass, 0 fail, 0 skip** (verified on the extracted scratch copy, Node v24.6.0, ~1.5 s). Commands: `python scripts/build-game.py`, `node scripts/pack-assets.cjs`, `python scripts/build-shop.py Will-Run-Item-Shop.html`, `python scripts/build-ride.py Will-Run-Khaleesi.html`, `node --test tests/*.cjs`.
- **Provenance to record:** body/display font licence files are included; `original-menu-music.mp3` provenance is stated only as original; three.js is bundled; art/character assets are family-created per README. Owner/licence register required before publishing as a platform template.

## 3. Sample 2 — Will Run (AI OS Desktop plugin, installed; Play / Learn / Build)

**Location:** `<workspace>/examples/will-run` (28 files, 26,673,632 B / 25.44 MiB). **Status:** installed and enabled in the live desktop profile as `@local/dsh-will-run` (T-861); README reports runtime/build/presentation verified in headless Chrome; **not deployed**; leaderboard Worker not included.

- **Plugin shape (the template):** `@local/dsh-will-run` 1.0.0 (MIT, private). `package.json` declares `dsh.bundle.patch: ./cordis.patch.yml` (inserts row `id: will-run`, `name: @local/dsh-will-run`) and `dsh.client` `platform: web`, `immediately: true`, inject `@deepseek-ai/dsh-client-ui-layout`. `index.js` (2,381 B) registers exact `webServer` route `GET/HEAD /aios-will-run/shop`, returning the bundled 23.4 MB self-contained `shop/index.html` with no-store; no network, credentials or user data leave the machine. `client.js` (1,079,391 B) is generated by `scripts/build.mjs` and embeds `GAME_HTML` (`game/Will-Run.html`, 999,391 B) and `LESSON_HTML` (`src/lesson/will-run-lesson.html`, 38,995 B); game and lesson each run in a sandboxed `allow-scripts` iframe. `src/plugin-ui.js` (24,037 B) registers the app through `aiosDesktopApps.register({ id:'will-run', title:'Will Run', description, icon, tone:'brand', glyph:'app', player:true, chat:{sessionId,label:'Will Run — game chat'}, launch:{kind:'window', defaultSize:{w:1120,h:820}, render} })`.
- **Game:** Three.js r160 wheelie/throw arcade; hold throttle for 60-70° wheelie, throw papers at signs/mailboxes, clean landings bank cash, loop-out at 102°; continuous run, street wraps every 464 m; local top-five leaderboard `will-run.leaderboard.v1` (host persists because the sandboxed frame cannot use localStorage directly); shop wallet/locker `will-run-shop-v1`; no online persistence/anti-cheat.
- **Educational layer:** Lesson 1 — Learn How To Create Your Own Game! (`src/lesson/will-run-lesson.html`, course cover + Phase 6 Build) via Player Mode **Play / Learn / Build**. In Learn and Build the right-side chat opens automatically for the learning session; the lesson iframe posts value-only `{source:'will-run-lesson', type:'play'}` on "Play Will Run" links. Player chat is created/reused under `aios.playerchat.v1.will-run`; Developer Mode pins the game-building conversation.
- **Tests:** `node --test test/game-core.test.mjs test/plugin.test.mjs` → **20 tests, 20 pass, 0 fail** (verified in the plugin directory, Node v24.6.0).
- **Known limits to carry into the artifact:** audience/brand and audio provenance are open owner decisions; local-only leaderboard; phone mode is a responsive layout, not a native app; Developer Mode chat pin falls back on another profile; P-28 WheelieCity kill order remains and is separate.

## 4. The child-container artifact delta (both samples vs the base + scaffold)

**Shared base + scaffold (AI OS super container supplies):** desktop shell + virtual desktop, `aiosDesktopApps` registry, app launch/window/Player Mode stages, Open Chat / player chat binding, theme tokens/presets, policy cards, app sandbox/static route hosting, local storage bridge, tests/evidence/gates plumbing.

**What changes per child container (the artifact):**

| Field | Just Kidding v10 | Will Run 1.0.0 |
|---|---|---|
| `appId` / title | `just-kidding` / Just Kidding | `will-run` / Will Run — Country Club Cash Run |
| `containerType` / parent | child / active desktop super container | child / active desktop super container |
| `domain` | games + learning | games + learning |
| `templateId` + version | `learning-game-static` @ v10 | `learning-game-plugin` @ 1.0.0 (`@local/dsh-will-run`) |
| `roots` | `dist/` (public root), `src/`, `scripts/`, `tests/`, `START-HERE.html` | plugin root: `index.js`, `client.js` (built), `src/`, `game/`, `shop/`, `test/`, `scripts/build.mjs` |
| `routes` | static game routes under app prefix (`/`, `/rider-lobby.html`, `/paperboy.html`, `/jump-zone/`, shop) | exact route `/aios-will-run/shop` (GET/HEAD) |
| `registry` | tile/launch: window or panel (static shell route) | `player: true`; launch kind `window` default 1120×820; chat pin + player chat key |
| `capabilities` | static-http-serving, browser-local-storage, audio, webgl-3d, learning-guide | dsh-plugin-client-window, aiosDesktopApps, player-mode-stage, sandboxed-iframe, exact-route, local-storage, audio, webgl-3d, learning-lesson, player-chat |
| `connections` / credentials | none | none |
| `persistence` | local shop/locker/leaderboard keys; no accounts | `will-run.leaderboard.v1`, `will-run-shop-v1`; local only |
| `tests` | 103/103 pass | 20/20 pass |
| `lessons` | `START-HERE.html` — Keanu's first game mod (guided experiments) | Lesson 1 — Learn How To Create Your Own Game! (cover + Phase 6 Build; Play/Learn/Build) |
| `gates` | tests; asset size (21.36 MB dist); licence/attribution (fonts, audio, three.js, art); family content review; publish | tests; iframe sandbox/no CDN; licence (Three.js MIT; audio provenance open); audience/brand review; publish (not deployed) |
| `publish` | not published | not deployed |
| `open owner decisions` | art/audio/font/three.js licence register; lesson tracking if governed | audience/brand; audio provenance; P-28 boundary |

This table is the first concrete schema test for T-885: `containerType`, `parentContainerId`, `templateId/version`, `domain`, `roots`, `routes`, `capabilities`, `connections` (empty), `persistenceKeys`, `lessons`, `tests`, `gates`, `publishState`, `ownerDecisions`.

## 5. What to do with them (no new framework needed)

1. **Treat Will Run as the reference plugin-template child container.** Its package skeleton + Player Mode + registry/chat metadata + sandboxed game/lesson iframes + route + tests is the template shape for plugin games. In the fork: `packages/aios/apps/will-run` (or a template under `packages/aios/scaffold/templates/learning-game-plugin`) over `packages/aios/shell` (Player Mode + registry).
2. **Treat Just Kidding as the reference static-bundle child container.** Unzip once into a template payload (or mount from an owner-provided archive path), serve `dist/` under an app prefix through a same-origin Host route, keep `tests/` runnable (103 pass), expose `START-HERE.html` as the lesson view. In the fork: `packages/aios/scaffold/templates/learning-game-static` with a manifest; instance artifact = the delta table above.
3. **Add both to the container template catalogue and create them as child containers under the active desktop** when the structured artifact/UI exists (T-885/T-889). `+ Add desktop` remains creating a super container; adding an app is choosing a template/project (Will Run, Just Kidding, then spreadsheets/documents/calendars/email) and instantiating a child container with its artifact preview (base + scaffold + capabilities/connections + gates).
4. **Use Will Run as the first concept→publish pipeline proof (T-890):** it is already installed and testable; walk concept → plan → child container (template `learning-game-plugin`) → build/test → independent review → publish receipt. Just Kidding is the second proof (static template).
5. **Answer the two-clipboard question with these two:** the base + scaffold is what the desktop already does (Virtual desktops/window manager/Player Mode/registry/theme/chat); plugins are the templates (Will Run plugin pattern; DSH plugin library; Cloudflare Workers SDK templates for later domains); the container artifact changes per app (the delta table). No new "container framework" is needed before these two are running in containers.

## 6. Sources and verification

- Just Kidding: archive listing via `System.IO.Compression.ZipFile`; extracted scratch copy at `<scratch>/Just-Kidding`; `README.md`, `START-HERE.html`, `dist/index.html`, `dist/jump-zone/*`, `src/game-adapter.js`, `tests/*.cjs`; `node --test tests/*.cjs` → 103/103 pass. Archive itself untouched.
- Will Run: `<workspace>/examples/will-run/{package.json,cordis.patch.yml,index.js,README.md,GAME.md,src/plugin-ui.js,src/lesson/will-run-lesson.html,test/*}`; `node --test test/game-core.test.mjs test/plugin.test.mjs` → 20/20 pass; installed/enabled state from T-861 audit `docs/audits/aios-glaude-harness-package-breakdown-2026-12-30.json`.
- Companion: [`sample-apps-inventory.json`](sample-apps-inventory.json). Related: [`02-aios-current-ui.md`](02-aios-current-ui.md) (games/Player Mode/window manager), [`05-super-container-manager-existing-ui.md`](05-super-container-manager-existing-ui.md) (Virtual desktops as the super-container manager).
