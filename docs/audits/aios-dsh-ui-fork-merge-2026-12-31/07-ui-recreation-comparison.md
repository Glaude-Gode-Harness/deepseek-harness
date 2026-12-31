# 07 — UI recreation comparison: two independent desktop-first prototypes

> **WITHDRAWN — REJECTED BY THE OWNER (2026-12-31).** The owner declined both prototypes as a **failure in assignment, not output**: the assignment was to mirror the owner's AI OS Desktop design and merge DSH UI components into it using the owner's theme tokens — creative redesign was not requested. The brief under-specified the reference and lacked fidelity gates. This document and the two prototypes are kept **only as a record of the rejected attempt**; the "recommended blend" below is **not approved**, is not a direction and must not be used as spec input. The corrected assignment and delivery gates are in [`08-owner-rejection-and-fidelity-gates.md`](08-owner-rejection-and-fidelity-gates.md); corrected task: T-894. The target is the owner's current AI OS Desktop (4 screenshots) — see 08.

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Tasks:** T-891 (prototypes), T-892 (design direction) · **Goal:** G-210 · **Date:** 2026-12-31
**Owner request:** "The best thing is for the agents to take some of the UI screen shots and attempt to recreate the UI using the DSH UI and present the work. We could have 2 agents do it at once and see what they come up with. I dont think you need me to hold their hands while doing this task. They are better equipped than me and they can also use the desktop browser controls to compare their work."
**Design brief:** `06-desktop-centric-canvas-design-direction.md` — desktop-first; Canvas 1 docked menu, Canvas 2 Default - Desktop, Canvas 3 Default - Chat, Canvas 4 Default - Desktop; turn canvases off by number (1)(2)(3)(4); up to 4 desktops connected to containers as workspaces (personal, business, clients, job); DSH UI building blocks; synthetic data.
**Deliverables:** runnable prototypes, screenshots and recovered notes in [`../aios-ui-recreation-2026-12-31/agent-a/`](../aios-ui-recreation-2026-12-31/agent-a/) and [`../aios-ui-recreation-2026-12-31/agent-b/`](../aios-ui-recreation-2026-12-31/agent-b/).
**Run note:** both subagents (`ui-recreate-a`, `ui-recreate-b`) hit the provider quota after producing the prototypes, screenshots and (for A) the interaction verifier, before writing their own notes. The lead reviewed the code and every screenshot, wrote the two `NOTES.md` records from that review, and verified the A prototype with its own `verify.mjs`; B has a mobile-overflow probe only. The domain research subagent hit the same quota but had already written both research files. Nothing was fabricated: all claims below come from the files on disk.

## 1. Side by side

| Dimension | **Agent A — "AI OS Desktop — desktop-first concept"** | **Agent B — "AI OS — Desktop-first workspace"** |
|---|---|---|
| Files | `index.html` 14 KB, `styles.css` 58 KB, `app.js` 59 KB, 11 screenshots, `verify.mjs`, fonts | `index.html` 17.5 KB, `styles.css` 72 KB, `app.js` 57 KB, 8 screenshots, `probe-out.txt`, fonts |
| Wide layout (1600×1000) | 4 canvases in a row: **Docked menu (1)** · **Personal desktop Screen 1 – Main (2)** · **Default – Chat (3)** · **Business desktop Screen 2 – Companion (4)**. Each desktop is a workspace screen; Chat is a peer canvas between them. | 4 canvases: **Dock (1)** at left · **Default — Desktop (2)** (Personal) · **Default — Desktop (4)** (Business, paired) · **Default — Chat (3)** at right; a top `CANVASES 1 Dock 2 Desktop 3 Chat 4 Desktop` pill group with number badges on every canvas header. |
| Canvas 1 (docked menu) | Dark left navigation with New session, work apps, Desktops · Containers (Personal/Business/Clients/Job with super-container ids), Sessions, user; icon rail at 1100; horizontal dock at 390. | "Docked menu · Canvas 1 · always within reach": active super-container card, menu (Desktop/Chat/Containers/PM/Watchdog/Browser/Canvas/Settings), DESKTOPS 4/4 container-bound, Add desktop, Developer/Player toggle, User. |
| Canvas 2 (Default – Desktop) | **Screen 1 – Main** for Personal: workspace strip, super-container chip, featured **Will Run** (Publish, LIVE) and **Just Kidding** (Compose) cards, 6 child-container cards marked "child of Personal", stage chips. | **Default — Desktop** for Personal: super-container header, 4-desktop switcher (01–04), large **Will Run** child-container hero, 4 child-container cards (Will Run, Containers, Project Manager, Watchdog Reviews), per-desktop tabs (Chat 2 sessions · Browser 3 tabs · Canvas 1 note), pipeline rail. |
| Canvas 3 (Default – Chat) | Scoped thread with synthetic turns, a child-container card, quick actions (Summarize, Review status, Compose status), composer with session + workspace chips. Composes to a centred full canvas at `?canvas=chat`. | Right-side chat canvas with `Chat / Session 3` tabs, synthetic assistant steps, a rich Will Run child-container card with Open container / Review gate, composer (DeepSeek V4 High). `?canvas=chat&tab=session` shows a **DSH Session-panel-style** view: Environment, Outputs, Subagents, Sources, Shared tasks, Computer use. |
| Canvas 4 (Default – Desktop) | **Screen 2 – Companion** for Business: Business workspace strip, super-container `cnt_business_9d2e`, Just Kidding + Will Run cards, 6 child containers "child of Business". Shown beside Screen 1; turning canvases 1+3 off gives the clean two-desktop view. | **Default — Desktop (paired)** for Business: super-container card (Business, Publish), Just Kidding hero card (party pack), child-container rows, CONCEPT→PUBLISH rail "Published · rev 7", CONTAINER BINDING block (super container `sc-business`, 8 child containers bound). |
| Numbered toggles | Top-right `CANVASES` chip row (1–4) + keyboard `1`–`4`; footer shows "4 canvases on · 2 desktop screens · all containers active"; each canvas hides/reflows; state persisted. | Top-centre `CANVASES` pill group (`1 Dock`, `2 Desktop`, `3 Chat`, `4 Desktop`) + close `×` on each frame + keyboard `1`–`4`; turning off 3+4 (`?desktop=business&on=1,2`) yields Dock + Desktop focus; state persisted. |
| Desktops ↔ containers | 4 workspaces Personal / Business / Clients / Job; each desktop is a super container (`cnt_personal_4c1a`, `cnt_business_9d2e`, …); apps are child containers ("child of Personal/Business"). Two desktops visible at once (main + companion). | 4 desktops = 4 super containers (`sc-personal`, `sc-business`, `sc-clients`, `sc-job`), 4/4 container-bound; child containers have ids (`cc-will-run-01`, `cc-just-kidding-02`, …), stages and a binding block; the desktop switcher changes the active Canvas 2 and the chat scope. |
| Pipeline visibility | Stage chips on app cards (Publish/Compose/LIVE) + a Concept→Compose→Review→Publish strip on featured cards. Light. | Full `CONCEPT → PLAN → CONTAINER → BUILD → REVIEW → PUBLISH` rail on both desktops, top-bar "Build · gate 3/5" / "Publish · published · rev 7", stage pills on every child container, "Published · rev 7" in the container binding. |
| DSH look | Dark DSH-like tokens with AI OS brand gradients (amber Will Run, violet Just Kidding); bespoke game cards; hero-first. | Closest to DSH's own dark surface/density/typography and iconography; DSH Session-panel vocabulary in chat; more literal "canvas" chrome. |
| Responsive | 1600, 1100 (icon rail; Screen 1/2 swap into centre before chat), 390 (single column; horizontal dock; canvases stack as cards; no overflow) — verified by `verify.mjs`. | 1600, 1100, 390; at 390 the canvases stack vertically (~3082 px frames; `probe-out.txt`: no overflowing elements); toggles can reduce to one canvas; 390 shots rendered in an iframe and cropped because headless Chrome clamps window width. |
| Verification | `node verify.mjs`: **54 passed, 1 failed** — the failure is reload restoring an open window + chosen review option on Business (Screen 2), a prototype persistence ordering bug. Passes: toggles 1–4, workspace switch, app window open, chat send, review choice, 1600/1100/390 layout, no horizontal overflow, narrow single column + horizontal dock, mid icon rail. | No interaction verifier; mobile overflow probe only. Screenshots and URL state hooks exercised through the render script. |
| Best screenshots | `wide-default.png`, `wide-two-desktops.png`, `wide-chat-canvas.png`, `wide-will-run-window.png`, `mobile-390.png` | `01-wide-desktop-default-1600x1000.png`, `02-wide-chat-canvas-session-1600x1000.png`, `03-wide-focus-business-dock-desktop-1600x1000.png`, `07-narrow-mobile-390x844.png` |

## 2. What each got right

**Agent A**
- Strongest **"screen 1 = main desktop, screen 2 = companion desktop"** composition: at 1600px the Personal and Business desktops sit side by side with the chat as a peer canvas between them — the image of "the main canvas is a desktop" is immediate.
- Bespoke **brand cards for the two sample child containers** (Will Run, Just Kidding) with Publish/Compose/LIVE stamps and a child-container grid. The sample apps look like products, not rows.
- The two-desktop focus state (`wide-two-desktops.png`, canvases 1+3 off) is the cleanest expression of "dedicated workspaces".
- Most thoroughly tested: a 55-check interaction verifier across wide/mid/narrow, keyboard, persistence, app windows and chat.

**Agent B**
- Strongest **canvas-number chrome**: `1 Dock · 2 Desktop · 3 Chat · 4 Desktop` chips in the top bar, number badges on every frame, close buttons, keyboard 1–4, and a focus state with only 1+2 on.
- Strongest **super-container / child-container semantics and pipeline**: every desktop is a labelled super container with an id; child containers carry ids and stage pills; the pipeline rail (Concept→Plan→Container→Build→Review→Publish), gate state and container-binding block make the concept→publish parity visible without a separate screen.
- Most **DSH-native** in chat: the `Session` view recreates the DSH Session panel (Environment, Outputs, Subagents, Sources, Shared tasks, Computer use) — the right vocabulary for Canvas 3 when the real `ui-session-panel`/`ui-chat` components are mounted; the dark surfaces and icon set are closest to DSH.
- Closest literal reading of the owner's four labels, including Canvas 4 as a paired Default – Desktop.

## 3. What both got right (and what neither should be copied as)

- **Desktop is the hero; chat is a canvas.** Neither prototype centres chat; both give the desktop the dominant area at wide widths and both show all four canvases with numbers and toggles, up to four workspaces (Personal/Business/Clients/Job), and explicit super/child container language. Both use synthetic data only and no network.
- **Both interpret Canvas 4 as a second/paired desktop** (A: companion Screen 2 for Business; B: paired Business desktop next to Canvas 2). That is a defensible reading of "Canvas 4 (Default - Desktop)", but **owner confirmation is required** before it becomes spec.
- **Both are prototypes, not the implementation.** They re-draw chrome (top bar, cards, chat, Session panel, icon sprite) and bundle Montserrat; the fork implementation must mount DSH `ui-conversation`/`ui-chat`/`ui-session-panel`/`ui-deliverables`/`ui-attachment`/`ui-reference`/`ui-theme`/`ui-primitives` components through slots (T-886 parity gate). The prototypes prove the layout and interaction model; they are not the product code.
- **Both are dense at 1600px.** A calm default (which canvases start on; whether the paired desktop is dimmed/collapsed; how much pipeline detail is visible until asked) is the main design tuning item.
- **Narrow behaviour differs:** A uses a single column with a horizontal dock and stacked canvas cards (verifier confirms no overflow and keyboard canvas switching); B stacks all canvases in one long vertical scroll with a sticky canvas bar. The target should be a deliberate narrow mode (one primary canvas at a time + numbered switcher), not a long stack.

## 4. Recommendation to the owner

**Blend, with B's chrome and container semantics as the base and A's desktop hero/branding as the visual layer:**

1. **Frame & chrome:** B's numbered `CANVASES` chips, number badges/close controls on each canvas, `1`–`4` keys, and the `Dock`/`Desktop`/`Chat`/`Desktop` naming — plus B's top-bar context (`User / Desktop / sc-…`, current stage/gate, Jump to).
2. **Desktop canvases (2 and 4):** A's "main + companion" composition at wide (Canvas 2 = active desktop, Canvas 4 = paired/companion desktop) with B's super-container header, 4-desktop switcher, child-container cards and pipeline rail/binding block. Start with Personal in Canvas 2 and Business in Canvas 4; switching a desktop swaps its canvas into Canvas 2 (and the companion into Canvas 4) — this is the clearest way to satisfy "Canvas 2 and Canvas 4 are both Default - Desktop" while keeping up to 4 workspaces.
3. **Chat canvas (3):** B's chat + DSH Session panel view (`Environment / Outputs / Subagents / Sources / Shared tasks / Computer use`) — and in the fork, replace it with the real embedded DSH `ui-conversation`/`ui-chat` + `ui-session-panel` + `ui-deliverables`/`ui-attachment`/`ui-reference`, not a clone.
4. **Docked menu (1):** B's super-container card + menu + DESKTOPS list + Developer/Player toggle (closest to the existing AI OS dock and Virtual desktops manager), collapsible to an icon rail as in A at mid widths; it must be turn-off-able by number 1.
5. **Visual layer:** A's warm brand cards for the two sample child containers and its calmer card hierarchy, within B's DSH-like dark tokens/typography. Do not keep two separate brand token systems: `ui-theme` owns light/dark/fonts; AI OS presets bridge on top (D-UI-05).
6. **Calm defaults:** Canvas 1 docked menu on, Canvas 2 active desktop on, Canvas 3 chat on, Canvas 4 paired desktop on only at wide (or dimmed/collapsed until selected); one primary action per canvas; pipeline rail and binding details condensed until hovered/expanded.
7. **Responsive:** wide = 4-canvas grid; mid = menu rail + active desktop + chat (companion swaps into the desktop slot, as A's verifier exercises); narrow = one primary canvas at a time with a persistent numbered canvas switcher (not B's tall stack).

**Why not pick one outright:** B is the better DSH/container/pipeline skeleton and closest to the four-canvas label model; A is the better product/brand composition and has the stronger interaction verification and companion-desktop view. The blend is small: both share the same four canvases, four workspaces and super/child container semantics.

**Structural reminder (06 §8):** DSH's layout reserves the `main` slot for Conversation and `ui-chat` is the constant fallback; desktop-first is therefore a **shell-frame** change owned by `packages/aios/shell` in the fork (Canvas 2/4 desktop, Canvas 1 dock, Canvas 3 embedded DSH Chat View), not another plugin row. T-888 Phase 1 must verify the embedded Chat View path; D-UI-11 records the shell-frame/embedded-chat decision; D-UI-03/04 cover fork posture and default `aios` profile.

## 5. Verification performed by the lead

- Read both prototypes' `index.html`, `styles.css`, `app.js` headers/state hooks and render scripts; inspected every screenshot category (wide default, chat, focus/toggled, mid, narrow; 11 + 8 images).
- Ran Agent A's `verify.mjs` in its folder: **54 passed, 1 failed** (reload persistence edge case on Business/Screen 2 as above). No other failures.
- Confirmed Agent B's `probe-out.txt` at 390px: no overflowing elements; `frames` ~3082 px tall (stacked canvases); all canvases fit 380px content width.
- Did not run Agent B's full interaction suite (none exists); its screenshots cover default, chat/session, focus (on=1,2), business/clients/job desktops, mid and two narrow states.
- Subagent QUOTA (HTTP 402) ended all three agents after artifacts were on disk; lead recovered notes and finished evidence. No additional subagent work was attempted.

## 6. Screenshot index (repo evidence)

**Agent A** (`../aios-ui-recreation-2026-12-31/agent-a/screenshots/`): `wide-default.png` · `wide-two-desktops.png` · `wide-desktop-chat.png` · `wide-chat-canvas.png` · `wide-business-focus.png` · `wide-will-run-window.png` · `wide-watchdog-window.png` · `mid-1100.png` · `mid-1100-screen2.png` · `mobile-390.png` · `mobile-chat-390.png`

**Agent B** (`../aios-ui-recreation-2026-12-31/agent-b/screenshots/`): `01-wide-desktop-default-1600x1000.png` · `02-wide-chat-canvas-session-1600x1000.png` · `03-wide-focus-business-dock-desktop-1600x1000.png` · `04-wide-business-clients-1600x1000.png` · `05-wide-clients-job-1600x1000.png` · `06-mid-1100x800.png` · `07-narrow-mobile-390x844.png` · `08-narrow-mobile-chat-focus-390x844.png`

Open either prototype: `../aios-ui-recreation-2026-12-31/agent-a/index.html` or `../aios-ui-recreation-2026-12-31/agent-b/index.html` (self-contained; fonts local; no network). Keys: `1`–`4` toggle canvases, `[` `]` switch desktop; each folder's `NOTES.md` lists URL state hooks and the design rationale.

## 7. Open questions for the owner

1. **Which direction / blend?** Recommended: B chrome + container/pipeline skeleton, A's companion-desktop composition and brand cards (see §4).
2. **Canvas 4 semantics:** confirm "paired companion desktop" (Business beside Personal) vs another interpretation.
3. **Default canvases at launch:** all four at wide, or 1+2+3 with Canvas 4 on demand?
4. **Docked menu (Canvas 1):** B's full super-container + menu vs A's slimmer navigation; always dockable/collapsible; must still turn off by `1`.
5. **How much pipeline is visible by default:** the full rail/binding block (B) vs stage chips on cards (A)?
6. **Narrow primary canvas:** desktop-first or chat-first on mobile; how the numbered switcher behaves.
7. **D-UI decisions:** shell frame ownership + embedded chat (D-UI-11), fork posture/base (D-UI-01/03/04), theming (D-UI-05), feature map (D-UI-06).

After the owner picks: update T-892 with the chosen spec, fold into T-888 Phase 1/Phase 2, and build the real fork shell reusing DSH components (no clones). Any repo code change goes through the normal plan/review gates and a fresh independent completed-work review.
