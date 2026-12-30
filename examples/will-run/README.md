# Will Run — Country Club Cash Run (AI OS game plugin)

**Status:** converted reference plugin; installed and enabled in the live DSH desktop profile as `@local/dsh-will-run`; runtime, build and presentation modes verified in headless Chrome; **not deployed**. The Worker leaderboard is not included in this slice. Originals (`Downloads/Will-Run.html`, `Will-Run.zip`) are untouched.

Will Run is a self-contained Three.js 3D wheelie/throw arcade. In AI OS Desktop **Player Mode** it opens as a **game-first App screen**: a slim top bar carries the game title, a **User** menu, **Play / Learn / Build**, **Chat**, **Share**, an overflow menu and Close; the active view fills the rest of the window edge-to-edge. The game and lesson each run in a sandboxed `allow-scripts` iframe. In Developer Mode it can still open as a normal window app beside the native Chat Assistant.

## Use it

1. Install this folder as a local DSH bundle into the profile that already has **AI OS Desktop (Native)** enabled (use `plugin_manager` `install_bundle` or **Plugins → Add plugin**; do not hand-edit profile files).
2. Open **AI OS Desktop (Native)**. The top bar has two work modes: **Developer Mode** (the full desktop with every tool and app) and **Player Mode** (the game-first App screen). The choice is remembered under `aios.workmode.v1`. Launch the **Will Run** tile in Developer Mode, or switch to Player Mode:
   - **Developer Mode:** the chat beside Will Run is pinned to the game-building conversation (`chat.sessionId` in `src/plugin-ui.js`), labelled **Will Run — game chat**, instead of an unrelated DSH session. This is the developer/auditor view.
   - **Player Mode (game-first):** the game opens **full-bleed** under a slim top bar. **Play / Learn / Build** switch the stage between the game, **Lesson 1 — Learn How To Create Your Own Game!** (the course cover), and the course opened at **Phase 6 · Build**. The **User** menu lists the current player and users/desktops, allows adding another user when the plan permits, and links to Profile & account. **Share** is a clear top-right menu with **Share game** and **Share high score** (copies via the clipboard, or opens the native share sheet when available). **Chat** is a one-click overlay: it is closed by default in **Play**; in **Learn** and **Build** the right-side chat opens automatically for the learning session and the course makes room for it, so the lesson and its Next button stay visible beside the chat (the **×** hides it, **Chat** brings it back). It is a solid side card over the right of the stage on wide screens, and fills the surface on mobile or narrow sidecar panes. The **⋯** menu holds Developer Mode and Close; the **×** closes the player game and returns to the desktop. There is no plugin toolbar, status pill or instructional paragraph in Player Mode.
   If the tile or icon is stale, reopen the AI OS Desktop panel from the sidebar or refresh the desktop once.
3. The game opens on the **start screen**: a live 3D hero shot with **Play game**, **Watch demo**, **Leaderboard**, a per-device local highscores card and **Courier name**. Press **Play game** to ride in place; it never takes over the computer or the browser full screen. For the full-screen game view, press **Full screen** in a Developer Mode window toolbar (or switch to **Player Mode**): the game fills the AI OS canvas while the AI OS top bar and footer stay visible. **×** / Close leaves the player view, and Phone mode is dropped automatically.
4. **Lesson 1** is built in as a kid-first course: **Learn** opens the "Learn How To Create Your Own Game!" cover with the primary **🚀 Start Learning** / **Next →** button; **Build** opens the course at **Phase 6 · Build**; the final step's **🎮 Play Will Run** button and the header's Play control switch back to **Play**. The course follows the six phases — Idea Time, Look Around, Design It, Share It, Plan It, Build It — across 20 short visual steps, each with a big picture sticker, three short bullets and a one-line "Try it" task. Step titles: Start with an Idea; Do Some Research; Get Ready To Direct The Team; Look Up Similar Games; Look at Popular Games; Research Game Rewards System; Find A Big Audience; Pick A Target Audience; Pick A Theme; Create A Challenge; Create A Rewards System; Explain The Competition; Create A Reason To Share; Create A Method To Share; Create A Simple Plan; Ask AI to Review Your Plan; Approve Your Plan; Build; Test; Publish. The technical "how Will Run was built" material is deliberately not part of Lesson 1. In **Player Mode**, Learn and Build open the right-side "Will Run — game chat" overlay automatically so a learner can ask the AI for help while the course stays visible beside it; Play closes the overlay again. Source: `src/lesson/will-run-lesson.html`. In a normal Developer Mode window, the compact plugin toolbar offers the same Play / Learn / Build tabs plus **Full screen** (asks the AI OS shell to switch to the in-app **Player Mode** full-stage view — the browser Fullscreen API is never used, so the whole computer and the AI OS launcher are never covered) and **Phone mode** (390 px phone frame with compact mobile layout; tap **Desktop mode** to return).
5. Click **Play music** or the board, then hold **Space** to throttle. Feather the throttle to hold the **60–70° sweet spot**; release to lower the front wheel and land. Avoid holding full throttle — it loop-outs at 102° in about 4 seconds.
6. **A / D** lean and swerve. **Enter / Numpad Enter / F** throws with the left hand at the highlighted target. Point at a target with the mouse to aim; touch users tap a target.
7. Tricks: stand with **↑**, sit with **↓**. Hold **↑ + ←** = Snap; hold **↑ + →** = Switch; hold **↑ + double-tap ←** = Knee Knocker; hold **↑ + double-tap →** = Hand Drag.
8. **R** restarts the ride and keeps the cash balance (including negative balances). **Menu** returns to the start screen. The local leaderboard records a run when it ends in a crash/loop-out; it stores the courier name, cash, signs and windows and keeps the top five on this device only.

Clicking the chat pane moves focus out of the iframe: the game pauses and says so. Click the game and press **Resume** or **Space** to continue. This is deliberate for the split view — a run cannot keep taking input while you are typing to the assistant.

## Scores

| Target | Normal | Sweet-spot launch (60–70°) |
| --- | --- | --- |
| Campaign sign | +$100 | +$200 |
| Large campaign sign | +$500 | +$1,000 |
| Mailbox | +$25 | +$50 |
| Car window | −$250 | −$250 |
| House window | −$1,000 | −$1,000 |

Wheelies accrue ride cash at **$1/sec** ($2/sec in the sweet spot) and bank after the front wheel is grounded and the line is held steady for 1.2 s. Auto-selection only chooses positive targets; aiming at a window requires deliberate pointing. Crashes/loop-outs lose unbanked ride cash only.

## Build

From the repository root:

```powershell
node examples/will-run/scripts/build.mjs
```

This generates:

- `game/Will-Run.html` — standalone, self-contained 3D game (open in Chrome/Edge for QA).
- `client.js` — the DSH Client module that registers the AI OS tile and embeds the game and lesson in sandboxed iframes.

No dependencies or network are needed. After editing `src/game/*`, `src/lesson/will-run-lesson.html` or `src/plugin-ui.js`, rebuild; the committed outputs are checked by tests.

## Verify

```powershell
# from the repository root
node --test --test-isolation=none examples/will-run/test/game-core.test.mjs examples/will-run/test/plugin.test.mjs
npm run game:test
npm run check
```

`examples/will-run/test/game-core.test.mjs` loads the extracted physics, delivery and trick modules and checks the full-throttle loop-out, feathering, clean-landing bank, steering change, payout table, auto-selection, cooldown/already-hit rules and tricks. `plugin.test.mjs` (20 tests; `npm run game:test` runs 50 in total) checks reproducible builds, the CSP/self-containment boundary, host bridge markers, the start screen/leaderboard/presentation wiring, the custom tile icon, the full-screen/phone chrome, the Player Mode opt-in, the six-phase/20-step lesson content and Play/Build routing, the windowed-versus-Player-Mode Play/Learn/Build switching, share data emission, package/cordis/locale validity and DSH Client registration.

**Runtime evidence (2026-12-29 UTC, headless Chrome + SwiftShader, local file):**

- Initial render status `ready`; zero console errors during a full demo.
- Demo run: speed **14 m/s (31 mph)**, balance **65°**, camera **chase**, banked **$325**, signs **2**, no exceptions.
- Start screen at 1280×900: hero camera mode, live rider framed between the menu and the leaderboard, no overflow; click Play → first person, header and docked controls; Menu returns to the hero.
- Phone-mode frame (392×770 content): `presentation: 'phone'` sets `data-wr-mode="phone"`; start screen, leaderboard, Play and a real Space key hold (31 mph, 60–65° wheelie, chase camera) all fit with no page overflow and no console errors.
- Full-screen presentation (1378×789 content): root fills the frame, start hero and playing view have no overflow; throttle hold reached 31 mph, 60° chase.
- Normal auto-height frame at 1016 px root width: start height 601 px, playing height 677 px, no scrollbar, no console errors.
- The sandboxed-iframe host bridge receives `{type:'state', snapshot}`, `{type:'height', height}` and `{type:'leaderboard', leaderboard}` messages; the host sends `hello`/`presentation` with the persisted board.
- Desktop work modes: `scripts/verify.mjs` passes with Developer Mode / Player Mode, the player app registry option, the pinned game-chat helper (`boundChatForApp`), and `fill` passed to Player Mode apps. Will Run's custom icon fills the entire 54 px dock tile edge-to-edge with no outer tile frame (the SVG is full-bleed and clipped to its own rounded shape; 24 px in the window title); system apps keep their framed tile with a 26 px line glyph.

Not verified on a physical GPU or a physical phone yet; 60 fps on target hardware, audio playback, real-browser Fullscreen API behavior inside the DSH window and actual Chat Assistant help remain for the live check. The screenshot evidence is from the local headless harness and the standalone build; the installed tile was confirmed in the running desktop by the owner, who also reported the icon-size and full-screen/phone stacking issues that this revision fixes. The new Developer/Player mode stage and pinned game chat are verified by the desktop's `scripts/verify.mjs` runtime tests and a live plugin reload, not yet by an automated end-to-end UI screenshot inside the signed-in DSH window. See `docs/GRAPHICS.md` for the graphics pipeline, start screen and quality tiers.

## Files

| Path | Purpose |
| --- | --- |
| `package.json`, `cordis.patch.yml`, `index.js`, `locale/en.json`, `icon.svg` | DSH bundle manifest, row, empty Host half, metadata and the custom sunset/rider tile icon. |
| `src/plugin-ui.js` | React plugin: custom tile icon, Play / Learn / Build views, sandboxed game and lesson iframes, full screen and phone preview in windowed mode, leaderboard persistence, share-data events and validation of `postMessage` source and shape. It switches its own view locally in a window and follows the desktop shell's view in Player Mode; Player Mode has no plugin chrome because the desktop shell owns the top bar. |
| `src/lesson/will-run-lesson.html` | Kid-first **Lesson 1 — "Learn How To Create Your Own Game!"**: self-contained and offline, 6 phases and 20 short visual steps (big picture stickers, short bullets, one "Try it" task each), a clickable phase map on the cover, a phase strip, a large primary Next button, keyboard arrows and a Play Will Run action. Embedded as the Learn / Build views; the host goto `target:'build'` opens the Phase 6 Build step. It posts `{source:'will-run-lesson', type:'play'}` when an embedded Play control is used. |
| `src/game/world.js` | Procedural country-club world, targets, lighting, sky, textures and instanced geometry. |
| `src/game/physics.js`, `deliveries.js`, `tricks.js` | Deterministic rules: bicycle/pitch/score, swept target collisions/payouts, posture/trick state. |
| `src/game/rider.js`, `renderer.js`, `audio.js` | Articulated rider, Three.js scene/camera/targets/effects, embedded audio mix. |
| `src/game/app.js` | DOM/input/HUD/game loop, start screen state, local leaderboard, presentation modes and the host bridge. |
| `src/game/game.css`, `body.html` | Game styling (including the graphics-pass overrides) and markup. |
| `src/game/vendor/three-r160.js` | Vendored Three.js r160 with MIT licence header. |
| `scripts/build.mjs` | Deterministic build for the standalone game and plugin module. |
| `game/Will-Run.html` | Generated standalone game. |
| `client.js` | Generated plugin module. |
| `test/` | Offline checks. |
| `docs/GRAPHICS.md` | How the graphics are generated, what was improved, and the realistic quality ceiling. |
| `GAME.md` | Runbook-style brief, scope, data and asset provenance. |

## Limits

- The game is kept from the upload; two gameplay design points remain owner decisions: wheelieing does not degrade aim, and wheelie cash is small compared with sign payouts. This conversion intentionally did not silently retune them.
- Audio provenance (embedded MP3 clips) is not documented beyond the upload README's "original" claim; Three.js is the only asset with a bundled licence. Resolve before public release.
- The leaderboard is local to one browser profile/device (`will-run.leaderboard.v1`); no Worker, accounts, moderation, online persistence or anti-cheat. The sandboxed frame cannot use localStorage directly, so the plugin host persists the board. No public launch, store page or spend.
- Phone mode is a responsive mobile layout plus a desktop phone-frame preview, not a native app or app-store build. Full screen depends on the browser allowing the Fullscreen API; when the plugin bar's request is refused it falls back to a viewport overlay.
- The Developer Mode game chat pin is the local DSH conversation `session-1cd028bb-2e05-4254-98cd-72a515781ba4` (this game-building conversation). On another profile or machine that id is absent and the pane falls back to its normal scoped default; update `chat.sessionId` (or declare a title) in `src/plugin-ui.js` to pin a different conversation. Player Mode never uses that pin: it creates/reuses its own clean session stored under `aios.playerchat.v1.will-run`, in the active host workspace. Both are navigation/context choices, not access controls; DSH session permissions still apply.
- The P-28 WheelieCity kill order remains; this is a separate Will Run conversion.
