# Game creation for AI OS Desktop — project summary

**Owner-facing · Last updated 2026-12-29 UTC**

**Where we are, in one sentence:** the research, the agent playbook and two working code examples are built and tested, and **Will Run is installed and enabled in your AI OS Desktop** — your game is now the live example, with a start screen, full-screen play, a phone mode, a full-tile custom icon, **Developer Mode / Player Mode** (Developer Mode pins the game-building conversation beside the game; Player Mode opens a clean, separate game chat), and **AI OS Desktop can now open in the right sidecar beside your main conversation instead of taking over the screen**.

---

## What are we doing here?

We are proving a repeatable way for our agents to build **games that live inside AI OS Desktop as plugins**:

- the game appears as an app tile on the desktop;
- when opened, it sits beside the built-in **Chat Assistant**;
- a **Cloudflare Worker** can provide optional backend services such as a leaderboard;
- another agent can follow one **runbook** to make the next game.

The work has three deliverables: **(1) an agent runbook, (2) research on engines and game MCP tools, and (3) a real working example built from your Will Run game.** Everything else supports those.

**What success looks like**

- A person opens AI OS Desktop, launches a game tile, plays it with the Chat Assistant beside it, and can copy a run brief into chat to get help.
- An agent can follow the runbook to create another game without starting from scratch.
- Backend features are optional and only after approval.

**Not part of this phase:** public launch, Roblox upload, new art or audio spend, a Steam/store page, or reviving WheelieCity (P-28 remains killed).

---

## What we found (and why it matters)

1. **An AI OS Desktop app is a plugin, not a desktop executable.** The game must be a DSH Client plugin registered as a `window` app. A Unity/Steam build cannot be the in-desktop game. *(This is why the Unity WheelieCity runbook was not usable as-is.)*
2. **The Chat Assistant is the native DSH chat pane.** A plugin gets no automatic access to chat messages or live game state. The honest integration is a **"Copy run brief for chat"** button plus a prompt; Will Run now does this.
3. **Cloudflare Workers are the backend, not the game runtime.** A new Worker/D1 is required. The existing account-service cannot be reused, and deployment is currently blocked by the P-27 security hold.
4. **Roblox is an external authoring track, not an in-desktop runtime.** Roblox now has an official built-in Studio MCP server (for editing/playtesting in Studio and calling Open Cloud), but there is no embeddable Roblox runtime for AI OS Desktop and no verified open-source Roblox-compatible replacement. If you want Roblox content, it runs on Roblox, not inside our desktop.
5. **The practical stack for in-desktop games is the web stack.** Start with native Canvas/React or a self-contained web engine. Will Run uses Three.js; Phaser (2D) or Babylon.js/PlayCanvas (3D) are the upgrade paths. Engine MCP servers help author external projects; optional QA MCP is Playwright/Chrome DevTools.

---

## What exists today

| Item | What it is | Status |
| --- | --- | --- |
| **[Game creation runbook](runbooks/aios-game-creation.md)** | Step-by-step playbook for agents: choose stack, build a plugin, add Chat Assistant integration, optional Worker, verification gates, rollout. | **v1.0 written and offline-validated**; proposed for owner review. Not independently reviewed. |
| **[Research bundle](../research/game-creation/README.md)** | Open-source engines, Roblox reality, game MCP servers, and a code-verified AI OS plugin contract. Sources read 2026-12-29 UTC. | **Complete.** No MCP server installed or connected; no engine/account purchased. |
| **[Unity WheelieCity review](reviews/unity-wheeliecity-runbook-review.md)** | Independent technical and governance peer review of the runbook you pasted. | **Complete:** not safe/ready as-is (9 blockers); keep the wheelie ↔ aim idea only as design input. |
| **Pulsegrid** — [plugin](../examples/pulsegrid/README.md) + [Worker](../services/pulsegrid-service/README.md) | A small synthetic 2D game built first to prove the runbook and the Worker/leaderboard path. | **Built; 30 offline tests pass.** Plugin not installed; Worker not deployed. |
| **Will Run** — [plugin](../examples/will-run/README.md) | **Your uploaded 3D game**, now an installed AI OS plugin: graphics pass, start screen with local leaderboard, full screen, phone mode, custom tile icon, Developer Mode / Player Mode, pinned game chat and brief bridge. Standalone build: [Will-Run.html](../examples/will-run/game/Will-Run.html). | **Installed and enabled in the live desktop as `@local/dsh-will-run`; 18 offline tests; headless-verified on desktop, phone-mode and full-screen layouts with zero console errors; no Worker.** |
| **[Graphics notes](../examples/will-run/docs/GRAPHICS.md)** | How the art is generated, what this pass changed, and realistic quality tiers. | Complete. Current look is improved procedural stylised (~7/10); no paid or AI-generated assets used. |
| **Repository gates** | `npm run game:test` and `npm run check`. | **48/48 tests pass; `npm run check` exits 0.** |

**Why two games?** Pulsegrid is the small "laboratory" example that proved the runbook and the optional Worker path. **Will Run is the real candidate for the first AI OS game example.** Pulsegrid stays as the Worker/2D reference.

---

## What is not done yet

- **Live verification is in your hands now.** The tile and the Chat Assistant split have been seen in your desktop; the start screen, full screen, phone mode and tile icon have been verified in headless Chrome and in your own screenshots. Owner review found issues that this revision fixes: the tile icon was too small and then sat inside the desktop's tile frame (now a custom icon owns the whole 54 px tile edge-to-edge with no outer frame; 24 px in the window title) and full screen stacked on top of Phone mode so the game stayed in a phone frame (now the two modes are mutually exclusive). Developer Mode / Player Mode, the pinned build chat and the separate clean Player Mode chat are verified by the desktop's `scripts/verify.mjs` runtime checks and a live plugin reload, but have not yet been confirmed in a signed-in live screenshot. If the desktop looks stale, reopen **AI OS Desktop (Native)** from the DSH sidebar or refresh once. Real-browser full screen inside the DSH window, audio and physical-phone behavior are not yet confirmed.
- **No Worker deployed, no online leaderboard.** Local-only for now; deployment is under a security hold.
- **No independent completed-work review or owner acceptance yet.**
- **Audio playback and real-GPU frame rate are not yet checked** (the headless QA run was muted and used software rendering).
- **Graphics are improved but stylised low-poly**, not premium art. The next tier requires a decision on effort/assets.
- **Gameplay is unchanged from your upload:** wheelieing does not degrade aim, and wheelie cash is small compared with sign payouts. Whether to restore the original WheelieCity tension is still your decision.
- **Brand/audio rights need owner sign-off:** PURL beanie, hip-hop soundtrack, fictional political yard signs and window-breaking penalties are all in the game; the audio provenance record is incomplete.

---

## The plan — where we are

| Phase | What it means | Status |
| --- | --- | --- |
| **0. Clarity** | One plain project summary and a clear next step. | **This document.** |
| **1. Understand the platform and options** | Plugin model, Chat Assistant limits, Workers, Roblox/engine/MCP research. | **Done.** |
| **2. Write the agent runbook** | A repeatable procedure another agent can follow. | **Done (offline-validated).** |
| **3. Prove it with working code** | Pulsegrid + Worker as a reference; Will Run converted with a graphics pass, start screen, full screen, phone mode and custom icon. | **Done; installed and headless-verified across all three display modes.** |
| **4. Live validation in AI OS Desktop** | Installed; owner confirms the tile, Chat Assistant split, start screen, full screen, phone mode and the new Developer/Player modes in the running desktop. | **In progress — owner review.** |
| **5. Polish decisions** | After you have tried it live: graphics investment, wheelie ↔ aim tension, brand/audio approval, whether to keep the new start-screen branding. | Waiting on Phase 4. |
| **6. Optional backend/leaderboard** | A separate Worker for a Will Run board, only if wanted and after the deployment hold is cleared. | Deferred. |
| **7. Review and acceptance** | Independent completed-work review; you accept and mark done. | Pending. |

**Current position: Phase 4, owner review.**

---

## Recommended next step

**Reopen AI OS Desktop (Native) from the DSH sidebar (or refresh the window), then try:**

0. **Sidecar vs main screen** — with the right sidebar open, click **AI OS Desktop (Native)** on the Start page: the desktop now loads there, beside your main chat, without replacing it. The in-pane **Expand** button opens the full-canvas desktop; the left-sidebar entry still opens it full-canvas.
1. **Game-first Player Mode** — the App screen opens on Will Run full-bleed. The slim top bar holds the game title, **User** menu (current user, users/desktops, Add user when the plan allows, Profile & account), **Play / Learn / Build**, **Chat**, **Share**, **⋯** (Developer Mode / Close) and **×**. **Chat** is closed by default in **Play** and opens with one click as a solid card over the right of the stage on wide screens (full overlay on mobile/narrow sidecar); in **Learn** and **Build** the right-side chat opens automatically for the learning session and the course makes room for it, so the lesson and its Next button stay visible beside the chat (the **×** hides it, **Chat** reopens it). **Share** offers **Share game** and **Share high score**. **Learn** opens **Lesson 1 — Learn How To Create Your Own Game!**, a kid-first course with 6 phases and 20 short visual steps (big picture stickers, a few short bullets, one "Try it" task, a large primary **Next →** button); **Build** opens the course at **Phase 6 · Build**. Developer Mode is still the full desktop with the game-building conversation pinned beside the Will Run window.
2. **Start screen** — press **Play game** to ride in place. It no longer takes over the whole computer or covers the AI OS app/launcher. For the full-screen view press **Full screen** in the Developer Mode window toolbar (or switch to **Player Mode**): the game fills the AI OS canvas above the persistent AI OS footer, with the AI OS game top bar (Play / Learn / Build, Chat, Share, ×) still in place. Phone mode is left automatically.
3. **Windowed Developer Mode** — the compact plugin toolbar offers Play / Learn / Build plus **Full screen** (opens the in-app AI OS Player Mode full-stage view; never OS full screen) and **Phone mode** (phone-frame preview).

The Will Run icon should now be larger on the dock. Tell me anything that looks wrong or is hard to use in the live window and I will fix it. Nothing was deployed, published or spent.

---

## Decisions for you

| # | Decision | Recommended default |
| --- | --- | --- |
| 1 | Is Will Run the first official AI OS game example? | **Yes**, as the live demo/reference; P-28 WheelieCity stays killed. |
| 2 | Did the live start screen, full screen and phone mode work in your window? | Installed already; report layout or focus issues and I will fix them. |
| 3 | How much graphics investment? | Keep the current improved look for the live demo. If approved afterwards: CC0 asset pack + post-processing (~8.5–9/10 stylised, no AI spend). |
| 4 | Restore the "wheelie degrades aim" tension? | Play it live first, then decide. Default: keep the uploaded gameplay; any change is a small tested rules spec. |
| 5 | Add a Worker/leaderboard? | Defer. Local-only for the demo; revisit when the deployment hold is cleared. |
| 6 | Brand, audience and audio rights | Owner sign-off before any public or showcase use. |

---

## Where to look

- **This summary:** `docs/GAME_PROJECT_SUMMARY.md`
- **Runbook:** [docs/runbooks/aios-game-creation.md](runbooks/aios-game-creation.md)
- **Research:** [research/game-creation/README.md](../research/game-creation/README.md)
- **Unity runbook review:** [docs/reviews/unity-wheeliecity-runbook-review.md](reviews/unity-wheeliecity-runbook-review.md)
- **Will Run — read me first:** [examples/will-run/README.md](../examples/will-run/README.md)
- **Will Run — play the improved standalone build right now:** [examples/will-run/game/Will-Run.html](../examples/will-run/game/Will-Run.html) (open in Chrome/Edge; no install or server needed)
- **Will Run — game brief:** [examples/will-run/GAME.md](../examples/will-run/GAME.md)
- **Will Run — graphics notes and quality tiers:** [examples/will-run/docs/GRAPHICS.md](../examples/will-run/docs/GRAPHICS.md)
- **Pulsegrid 2D + Worker reference:** [examples/pulsegrid/README.md](../examples/pulsegrid/README.md) and [services/pulsegrid-service/README.md](../services/pulsegrid-service/README.md)

The original uploads remain untouched in Downloads; decoded working copies and headless screenshots are in the session workspace under `uploads-review/`.
