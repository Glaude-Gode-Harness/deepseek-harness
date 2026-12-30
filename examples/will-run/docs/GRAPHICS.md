# Will Run graphics: how they are generated and how far they can go

**Decision record for this pass (2026-12-29 UTC):** all visuals in Will Run are generated from code at runtime; the only third-party asset is vendored Three.js r160 (MIT). This pass keeps that zero-external-asset property and improves lighting, atmosphere, materials, readability and rider contrast.

## 1. How the current graphics are generated

There are no downloaded models, texture files, HDRIs, fonts or images in the game. `examples/will-run/src/game/` builds everything at runtime:

| Layer | Where | How |
| --- | --- | --- |
| **World geometry** | `world.js` | Seeded procedural placement and instanced primitive meshes (boxes, cylinders, spheres, hip roofs, leaf planes). Three home styles, clubhouse, golf course, pond, palms, hedges, lamps, parked cars, driveways, mailboxes and an instanced campaign-sign/mailbox target system. A 464 m wrap repeats scenery while target IDs continue so scoring stays unique. |
| **Rider & bike** | `rider.js`, `renderer.js` | Articulated rider assembled from primitives and tubes: head/hair/ears, rib-knit PURL beanie built from a partial sphere with ribs and geometric wordmark, jacket, baggy jeans with folds and cuffs, shoes, backpack, limbs posed by a bend solver, with four trick poses and hand-drag contact. Bike frame, battery, bars, fork, wheels, dashboard canvas texture. |
| **Lighting & atmosphere** | `world.js` (`setupLighting`, `makeSky`) | One warm directional sun with shadow map, hemisphere, cool fill and warm bounce; exponential fog; a 1024×512 CanvasTexture sky with gradient, solar haze and layered procedural clouds; mountain ridge and sun sprite. |
| **Reflections** | `renderer.js` (`makeEnvironmentMap`) | A 512×256 procedural equirectangular sky/ground/sun canvas, used as `scene.environment` for PBR reflections on glass, car paint, chrome, the bike and gold/steel parts. No external HDRI. |
| **Surface textures** | `world.js` (`surfaceTexture` helpers) | Seeded CanvasTextures: 512px asphalt with wheel tracks, aggregate sparkle and tar cracks; grass with blade flecks; paver sidewalk with joints; subtle stucco grain/bump applied to instanced solid surfaces. |
| **HUD, controls & chrome** | `game.css`, `body.html`, `app.js` | DOM/CSS HUD and controls, piped through the original game's canvas-dashboard texture. CSS-only vignette, warm top haze, glass panels, gradient bars, focus rings, button states. |
| **Audio** | `audio.js` | Three embedded base64 MP3 clips (`motor`, `music`, `glass`) plus Web Audio nodes for motor pitch/load, reactive wind/air, and one-shot throw/hit/glass sounds. No audio files are fetched. |
| **Plugin chrome** | `src/plugin-ui.js` | AI OS-tokenized bar, status pill, `Copy run brief for chat`, and a sandboxed iframe; no graphics assets. |

**Provenance:** Three.js r160 carries its MIT licence header in `src/game/vendor/three-r160.js`. The uploaded README describes the music/effects as "original"; no author or licence file shipped beyond that. Treat audio/art rights as an owner action before public release.

## 2. What this pass changed

1. **Golden-hour look instead of flat midday.** Warmer directional sun, lower light angle, cool fill, warm bounce, cooler blue-to-amber sky gradient, solar haze, soft clouds, mountain haze and lower fog density.
2. **Crisper shadows.** Shadow map 1024 → 2048, larger orthographic bounds for long shadows, tuned bias/normal bias; PCF soft shadows remain enabled.
3. **PBR reflections with zero downloads.** Procedural equirect environment map drives glass/car/metal/bike highlights; materials got tuned roughness, metalness and env-map intensity.
4. **Richer surfaces.** New procedural asphalt (wheel tracks, aggregate, cracks), grass, paver sidewalk and stucco textures with bump where useful; higher texture anisotropy.
5. **Rider readability.** The PURL beanie is now a recognisable purple knit with brighter ribs and cream patch; jacket is a softer charcoal with purple backpack straps and a reflective cross-body band; denim folds/cuffs have contrast; skin has a gentle sheen. Additive accent materials make the rider pop against the road.
6. **Atmosphere and HUD polish.** CSS vignette, warm top-light bloom hint and filmic edge falloff; glassy cash/balance panels; hover/focus/active button states; stronger text shadows and contrast on HUD labels, including the previously faint trick note over bright sky.
7. **Quality and runtime.** Device-pixel-ratio cap raised from 1.6 to 2; renderer resize/setPixelRatio remains bounded; the game still uses a single WebGL renderer, instanced geometry and cached canvas textures. Pause/focus/resume messaging is consistent (including after a crash), and a fresh run no longer leaves stale crash text on screen.
8. **AI OS integration.** No visual shell from the uploader's Codex visualization page is kept; the game is a clean document inside a sandboxed iframe with a strict CSP (`default-src 'none'`, inline scripts/styles only, `connect-src 'none'`).

**Deliberately unchanged:** gameplay physics, payout table, scoring, wheelie sweet spot, loop-out and trick behaviour were not retuned. See "Open design decisions" below.

## 3. Realistic quality ceiling

The current visuals are a **polished stylised low-poly** look: coherent, readable, fast, and cheap to ship. "Best quality" depends on how much asset and production cost the owner will authorise.

| Tier | Approach | Realistic visual level | Cost / effort | Notes |
| --- | --- | --- | --- | --- |
| **T0 — this pass** | Procedural geometry + procedural PBR-ish textures + env map + improved lighting/CSS | **~7/10** stylised indie | Already done; $0; no asset register beyond Three.js | Best ROI per hour; no external downloads; good on mid-range GPUs. |
| **T1 — curated open assets** | CC0/attribution-clean low-poly GLB kit for houses/rider/props (e.g. Poly Haven/Kenney/Quaternius catalogs), CC0 HDRI or improved env, authored normal/roughness maps, an OFL display font | **~8–8.5/10** stylised | 1–3 days integration; zero or small cost if CC0; needs asset/licence register and bundle size review | Biggest visual jump for the rider close-ups and house variety; colours/day-night consistency must be art-directed. No AI spend. |
| **T2 — post-processing + T1** | Bloom (targets/lights/windows), SSAO/GTAO for contact grounding, FXAA/SMAA, subtle depth-of-field, colour grading, LUT/tonemap tuning, animated clouds/leaves, particles | **~8.5–9/10** high-end stylised | 2–5 days; extra GPU cost; needs quality toggle and profiling on target hardware | Three.js post-processing modules are not in the vendored build; adding them grows the bundle. Bloom/SSAO must be tuned to avoid washing the HUD or hurting frame rate. |
| **T3 — bespoke art** | Hand-modelled/textured hero rider, unique houses/landmarks, custom shaders, scanned or painted PBR textures, mastered audio, animation polish | **~9.5/10** premium indie | Days–weeks of artist time; budget; explicit owner approval; rights/asset register | This is the only path to "AAA-looking". AI-generated assets could accelerate but require **explicit spend approval** (Magnific credits remain frozen; P-28 was killed for off-brand generated art and unapproved spend), cleanup and provenance. |
| **T4 — engine change** | Babylon.js/PlayCanvas/Unreal/Unity with authored content | Ceiling 10/10 | Weeks+; new toolchain, hosting and testing | Not justified for a short arcade run. Three.js can already reach the T2/T3 ceiling for this art direction. |

**Best quality realistically achievable here:** **T2 (+ selective T1 assets)** — high-end stylised at ~8.5–9/10, without AI spend or a new engine. Photorealism is a different production and is not the right target for this arcade loop. The bottleneck is **asset detail and art direction**, not renderer capability: lighting, sky, reflections and atmosphere are now in place.

## 4. Next graphics steps, ranked by ROI

1. **Measure on real hardware first.** The current evidence is headless SwiftShader at 1280×900 with zero console errors; there is no physical-GPU fps/1%-low number. Add a 60 fps/quality test and a High/Balanced toggle (pixel ratio, shadow map 2048→1024, reflections on/off) before increasing costs.
2. **Replace the rider and two hero props with authored low-poly GLBs** (T1). The rider appears in every chase shot and is the clearest place where detail reads.
3. **Add subtle post-processing** (T2): bloom on signs/lights/glass, SSAO/contact shadows under houses and the bike, anti-alias pass. Keep it under a High/Balanced toggle.
4. **More environmental storytelling** (T1/T2): unique landmarks, clubhouse detail, flags, sprinklers, parked-car variety, mailbox artwork, wind in palms/clouds, birds, paper-particle bursts. Low cost, high perceived depth.
5. **Audio polish** (T3): confirm authorship/licence of the embedded MP3s, master loop levels, add spatial engine/throw sounds and a mute/volume control. Gameplay audio exists; it was muted in headless QA.
6. **Accessibility/UX review**: text contrast over bright sky (improved here), reduced-motion, remappable keys, colour-independent target labels, and HUD legibility at the narrow chat-split width.

## 5. Open design decisions (not changed here)

- **Wheelie ↔ aim tension.** The original WheelieCity runbook's signature was "the wheelie must keep degrading your aim." In Will Run, pointing/auto-assist is unaffected by pitch and steering authority falls only ~6% at 60° and ~12% at 102°. Wheelie cash is **$1/sec** ($2/sec in the sweet spot) versus $100–$1,000 for signs; banking takes a ~7 s coast plus 1.2 s of steady line. The sweet spot therefore mainly functions as a ×2 throw-bonus timing window.
- **Options if the owner wants the tension restored:** make sweet-spot throws less assisted (wider spread / smaller aim cone as pitch rises), increase wheelie risk (faster loop-out or larger steering loss), raise ride-cash accrual, and/or shorten the landing delay. Each change needs a small rules spec and updated tests; none was made unilaterally in a graphics-focused conversion.
- **Brand/audience:** PURL beanie, hip-hop soundtrack, fictional political campaign signs and window-breaking penalties are in the upload. Confirm audience and approve the asset register before any public/showcase use.

## 6. How to tune without breaking the build

- Lighting/sky/fog/shadow: `src/game/world.js` → `setupLighting`, `makeRoad`, `makeSky`.
- Reflections/materials/DPR: `src/game/renderer.js` → `makeEnvironmentMap`, `mat`, `resize`.
- Rider palette: `src/game/rider.js` → `materials`.
- Overlay/glass/button polish: `src/game/game.css` → final "AI OS graphics pass" block.
- Rebuild and test:

```powershell
node examples/will-run/scripts/build.mjs
node --test --test-isolation=none examples/will-run/test/game-core.test.mjs examples/will-run/test/plugin.test.mjs
```

Do not hand-edit `client.js` or `game/Will-Run.html`; they are generated and the plugin test compares committed bytes to a fresh build.

## 7. Start screen, tile icon and presentation modes (2026-12-29)

- **Hero shot:** `renderer.js` treats `state.hero` as its own camera mode (`cameraMode = 'hero'`): a three-quarter rear view of the real rider (`setCamera`), with throw targets hidden (`updateTargets`) and `updateCameraBlend` holding the rider shot. `app.js` sets `sim.state.hero = startVisible`, so Play and Menu transition between hero, first-person and chase views with the normal camera easing. The hero is the live scene — there is no baked start-screen image.
- **Start overlay:** `body.html` `.wr-start` (kicker, WILL RUN wordmark with inline SVG bolt, tagline, Play game / Watch demo / Leaderboard, hint) and `.wr-start-card` (local leaderboard). Start-mode CSS is the last block of `game.css`; when `[data-start="true"]` the header, HUD and riding controls are hidden and the overlay fills the `.wr-view`. Buttons and the leaderboard are real DOM with text labels, keyboard focus and `aria-expanded` on the toggle.
- **Local leaderboard:** `will-run.leaderboard.v1`; `app.js` `recordRun` adds the current name, banked cash, signs and windows when a run crashes/loop-outs, sorts the top five and increments the run count. The sandboxed frame has an opaque origin, so the plugin host persists the board and returns it in the `hello` message; the standalone build uses localStorage directly. Nothing leaves the device.
- **Full screen (in-app):** the game never calls the browser Fullscreen API. Pressing **Play game** starts the run in place; the bar's **Full screen** button dispatches `aios-player-mode-request` (`{ appId, view }`) and the AI OS shell switches to **Player Mode**, where the game fills the AI OS canvas with the AI OS game top bar and the persistent footer still in place (no OS-level fullscreen, no covering the AI OS launcher). The plugin keeps `.is-expanded` only as a fixed in-app fallback when no shell listener answers (Escape exits). In Player Mode / expanded mode the host posts `presentation: 'fullscreen'`; the game switches to `html[data-wr-mode="fullscreen"]`: a 100dvh flex column with the 3D view taking the remaining height and controls docked at the bottom. The game iframe is not granted `fullscreen`, and the old `html:fullscreen` styles are gone.
- **Phone mode:** the bar toggle adds `.wrp-phone` (392 px rounded frame with a 10 px bezel) and posts `presentation: 'phone'`. The game switches to `html[data-wr-mode="phone"]`: 100dvh flex column, compact header, tall view, docked controls, single-column start screen with the leaderboard inline and scrollable if needed. The standalone game gets a responsive start screen at narrow widths via media queries; there is no native wrapper.
- **Tile icon:** `icon.svg` and `WillRunIcon` in `src/plugin-ui.js` share one design — sunset gradient tile, orange sun, lightning bolt, and a cream rider on a bike over a dark road. The descriptor passes `icon: WillRunIcon` (receives `{ size }`); `glyph: 'app'` remains as the fallback. The icon is inline SVG and loads no remote asset.
- **Icon size and work modes (revisions after owner review):** a custom icon now owns the whole 54 px dock tile edge-to-edge — the desktop drops the outer tile frame for `is-custom` tiles and renders the icon at 54 px (24 px in the window title). The SVG is full-bleed within 36×36, clipped to its own rounded shape (`wrIconClip` / `wrTileClip`) with no transparent margin. System apps keep their framed tile and 26 px line glyph. The desktop top bar switches **Developer Mode** / **Player Mode** (`aios.workmode.v1`); Player Mode shows the game filling the right pane (`fill` prop → full-height game layout) with a clean, separate game chat on the left (created on first entry; the developer/auditor conversation is never shown there). Developer Mode pins the game-building conversation beside the Will Run window. Full screen and Phone mode are mutually exclusive: `enterFullscreen` clears the phone preview and Phone mode exits the expanded fallback, so the full-stage view always shows the full-size game instead of a phone frame in a black field.
