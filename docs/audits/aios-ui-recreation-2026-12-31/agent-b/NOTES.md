# Agent B — "AI OS — Desktop-first workspace" (NOTES, recovered by lead)

> The subagent (`ui-recreate-b`) hit the provider quota after finishing the prototype, screenshots and a mobile-overflow probe, before writing its notes. The lead reviewed the files and screenshots and wrote this record. Prototype author: `ui-recreate-b`. Files: `index.html`, `styles.css`, `app.js`, `assets/` (Montserrat OFL), `screenshots/` (8 PNG), `shot-frame.html`/`crop-frame.py` (390px capture helper), `probe.html`/`probe-out.txt` (mobile overflow probe); helpers/probe not copied into repo evidence.

## What was built

A single self-contained, no-network, no-build prototype of AI OS as a **desktop-first workspace**: the desktop is a **super container**; **child containers** are real application surfaces; canvas numbers (`1 Dock`, `2 Desktop`, `3 Chat`, `4 Desktop`) are first-class chrome; up to four container-bound desktops (Personal, Business, Clients, Job). Synthetic data only; DSH-style dark surfaces, 24px stroke icon sprite, Montserrat webfont.

- **Title:** AI OS — Desktop-first workspace.
- **Tokens/look:** DSH-like dark surface and accent tokens (deep slate/blue-green background, rounded 14–18px cards, teal active states, hairline borders), DSH-like iconography; brand warm gradient for the Just Kidding card and Will Run hero.
- **State:** `localStorage` (`STORE_KEY`) for active desktop, canvases, chat tab; URL hooks documented in the render script: `?canvas=chat`, `?canvas=chat&tab=session`, `?desktop=business|clients|job`, `?desktop=business&on=1,2` (only canvases 1+2 on); `?debug=1` support. Keyboard `1`–`4` toggle canvases; `[`/`]` switch desktop; `⌘K`/jump command chip in the top bar.

## Canvas model as implemented

| Canvas | Label in UI | Behaviour |
|---|---|---|
| 1 | **Dock** — "Canvas 1 · always within reach" | Left "Docked menu": active super-container card (Personal, "Games, experiments and personal builds.", Build stage, `sc-personal`, 8 child), menu list (Desktop HOME, Chat C3, Containers, Project Manager, Watchdog Reviews, Browser, Canvas, Settings), DESKTOPS list 4/4 container-bound (Personal `sc-personal` · 8 child, Business `sc-business`, Clients `sc-clients`, Job `sc-job`), Add desktop (4/4), Developer/Player toggle, User. |
| 2 | **Desktop** — "Default — Desktop" (active desktop) | The hero canvas: super-container header (Personal `sc-personal`, Build, 8 child containers), four-desktop switcher strip (01 Personal C2, 02 Business C4, 03 Clients, 04 Job), a large featured child-container card (Will Run in Personal; Just Kidding in Business), a 2×2/4-up grid of child containers (Will Run, Containers, Project Manager, Watchdog Reviews) with stages (Publish/Review/Build), a row of per-desktop tabs (Chat n sessions, Browser n tabs, Canvas n notes), and the **CONCEPT → PLAN → CONTAINER → BUILD → REVIEW → PUBLISH** rail with "Gate 3 of 5 · review pending". |
| 3 | **Chat** — "Default — Chat" (right column by default; centered when other canvases off) | Chat canvas scoped to the active desktop: `Chat | Session 3` tabs, live badge, message thread with a synthetic assistant step list (child container cloned from template Will Run, bound to super container, build 0.9.4, player mode wired) and a rich **Will Run child container card** with stage, files, review pending, Open container / Review gate actions, plus composer ("Message Personal…", DeepSeek V4 High, attach, send). With `?canvas=chat&tab=session` it shows a **DSH Session-panel-style view**: ENVIRONMENT (Workspace, Super container, Worktree), OUTPUTS (Will Run · build log, Player-mode preview, Gate checklist), SUBAGENTS (build-checker running, qa-runner idle), SOURCES (Courier concept board 12 items, Game template pack v2.1), SHARED TASKS (3), COMPUTER USE (Desktop capture · Will Run), with a footnote "Session panel follows DSH's Chat aside: Environment, Outputs, Subagents, Sources — scoped to sc-personal." |
| 4 | **Desktop** — "Default — Desktop" (paired) | The **paired second desktop canvas** for Business (`sc-business`): super-container card (Business, Publish, 8 child), featured Just Kidding child-container hero (party-pack card, Open game, How to play), 3 child-container rows, the CONCEPT→PUBLISH rail ("Published · rev 7"), and a CONTAINER BINDING block (Super container `sc-business`, Child containers 8 bound · `cc-just-kidding-02` featured, Gate line "Published · rev 7"). At wide, Canvas 2 (Personal main) and Canvas 4 (Business paired) are shown together, Canvas 3 chat at right, Dock at left. |

**Toggles & keys:** top centre `CANVASES` pill group with numbered chips `1 Dock`, `2 Desktop`, `3 Chat`, `4 Desktop`; each chip shows its canvas name and turns it off/on (removed state dims the chip); the canvas frame header repeats the number badge + label ("2 · Default — Desktop · Personal · sc-personal") with a close `×`; keyboard `1`–`4`; `[`/`]` switch desktop; the top bar also shows the active context (`User / Personal sc-personal`), current stage (`Build · gate 3/5`), `Jump to ⌘K`, and a User avatar. Footer inside the dock shows "1–4 toggle · [ ] switch desktop".

**Desktop/container semantics:** every desktop is explicitly a **Super container** with an id (`sc-personal`, `sc-business`, `sc-clients`, `sc-job`); its apps are **child containers** (`cc-will-run-01`, `cc-just-kidding-02`, `cc-containers-02`, …) with container ids, stages and tabs; child containers are tied to the desktop's super container ("Child containers 8 bound · cc-just-kidding-02 featured"), and the pipeline rail and binding block make the concept→publish state visible per desktop.

## Strengths

1. **The canvas model is unmistakable:** numbered chips in the top bar, repeated number badges on every canvas header, close buttons, keyboard `1`–`4`; turning off 3 and 4 (`?desktop=business&on=1,2`) yields a clean "Dock + Desktop" focus view.
2. **Super-container / child-container semantics are explicit:** "SUPER CONTAINER Personal sc-personal · 8 child containers", per-desktop desktop switcher, "CONTAINER BINDING" block, child container ids and stage pills — the closest to the T-889/T-885 container model.
3. **DSH-native feel where it counts:** the Chat canvas has a DSH-style Session panel view (`Environment`, `Outputs`, `Subagents`, `Sources`, `Shared tasks`, `Computer use`) and composer/thread patterns, and the surfaces use DSH-like dark tokens, density and iconography — a credible "desktop shell hosting DSH chat" rather than a bespoke chat.
4. **Pipeline parity is visible:** a full `CONCEPT → PLAN → CONTAINER → BUILD → REVIEW → PUBLISH` rail on each desktop, gate state in the top bar (`Build · gate 3/5`), stage pills on child containers and a published revision in the binding block.

## Weaknesses / what to improve

- **Narrow layout is a stacked scroll:** at 390px the canvases stack vertically (Dock below Desktop/Chat; probe measured ~3082px of frames; no horizontal overflow). It is responsive and usable, but the owner asked for a responsive desktop-first experience where you can turn canvases off; mobile should present one primary canvas at a time with a persistent canvas switcher (the toggles can do this, but the default shows all canvases stacked). Check `07-narrow-mobile-390x844.png` and `08-narrow-mobile-chat-focus-390x844.png`.
- **Dense at wide:** four full canvases at 1600px are information-rich; the eye has to choose between the two desktop canvases; a calmer default (e.g. dim/paired canvas or collapsible detail) would help.
- **Custom chrome:** the prototype re-creates the Session panel, chat thread, top bar and dock; in the fork those must be DSH `ui-conversation`/`ui-chat`/`ui-session-panel` components (T-886 parity), not clones.
- **No automated interaction verifier:** only a mobile-overflow probe exists (`probe-out.txt`); the screenshots and keyboard/URL state hooks were exercised through the render script. No persisted-state regression test like Agent A's `verify.mjs`.
- **Canvas 4 semantics:** implemented as the paired second desktop (Business) next to Canvas 2 (Personal) — same ambiguity as Agent A; owner confirmation needed.

## Comparison against the owner's screenshots

The owner's screenshots show the current AI OS Desktop as a full-canvas panel inside DSH's chat-first three-pane UI, with the Virtual desktops view as a near-empty manager ("User 1 · 0 open windows"). Agent B turns that into a populated four-canvas workspace: Dock (Canvas 1) + active desktop super container (Canvas 2) + DSH-like chat/Session panel (Canvas 3) + paired desktop super container (Canvas 4), with desktop switcher (Personal/Business/Clients/Job), child containers and a concept→publish rail. It is the more literal rendering of "Canvas 1 docked menu, Canvas 2 Default Desktop, Canvas 3 Default Chat, Canvas 4 Default Desktop", while keeping DSH's Session-panel vocabulary.

## Screenshots (in `screenshots/`)

`01-wide-desktop-default-1600x1000.png`, `02-wide-chat-canvas-session-1600x1000.png`, `03-wide-focus-business-dock-desktop-1600x1000.png`, `04-wide-business-clients-1600x1000.png`, `05-wide-clients-job-1600x1000.png`, `06-mid-1100x800.png`, `07-narrow-mobile-390x844.png`, `08-narrow-mobile-chat-focus-390x844.png`. Narrow shots were rendered in a 390×844 iframe and cropped (`shot-frame.html`/`crop-frame.py`), because headless Chrome on Windows clamps its window to ~500px minimum width.
