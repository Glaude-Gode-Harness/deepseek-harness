# AI OS Desktop (Native) — UI flow direction (deferred work)

Status note only — not scope authority. **Status:** DOCUMENTED FOR LATER — per the owner, 2026-12-29 (America/Los_Angeles) / 2026-12-30 UTC. Not implemented in the current pass; owner direction is recorded for this deferred UI slice (G-183 / T-814), not as a rejection of any approved capability.
**Board:** P-27 / goal **G-183** / task **T-814** (`backlog`).
**Source:** owner message + screenshots of the DSH desktop with the right-sidebar Start panel and the AI OS Desktop view.
**Scope note:** this is a UX/product-flow change to the native plugin (`client.js`, docs/spec). It is separate from the plan-standard redefinition (G-182) and from the T-792 / T-800 security hold and vault work; neither is changed by this document.

---

## 1. Owner direction (as given)

1. **Right-sidebar target.** Opening the right-side window as **AI OS Desktop (Native)** opens **full screen** instead of in its **same target**. It should open in place in the right-sidebar target.
2. **Browser.** The Browser entry should open **our browser for AI OS with screen-recording capabilities** — not the generic DSH browser.
3. **Flow.** The flow is clunky. The **Desktop should be first-class**: it opens **in windows**, and "the opportunity to expand along the screen would be new windows with options to select the display to view", along the lines of:

```mermaid
flowchart LR
  D["Desktop (window)"] --> MD["MY DESK (W/APPS)"]
  D --> PR["PROJECTS"]
  D --> WD["WATCHDOG"]
  D --> TM["TELEMETRY"]
  D --> ST["SETTINGS"]
  D -. "Expand" .-> NW["New window / display picker"]
  PR --> PV["Project-grounded views<br/>(Watchdog, Telemetry, Settings, apps)"]
```

This places many of the views **inside Projects** (project-grounded), rather than as loose global views.

---

## 2. Current behaviour and where it lives

Inspected in [`client.js`](../client.js) (verify line numbers again before editing; the file is large and changes):

| What | Where | Current behaviour |
|---|---|---|
| Right-sidebar Start entry for AI OS Desktop (Native) | `sidebarRightTabs.register` with `DESKTOP_OPTION_ID` / `DESKTOP_OPTION_KIND`, `guide` entry id `desktop`, lines ~10264–10276 | Registers a **transient** right-sidebar tab type with a Start-guide option. |
| Its tab body | `DesktopOptionLauncher`, lines ~8808–8826 (registered lines ~10277–10285) | On mount it immediately calls `openDesktopPanel()` → `ctx.layout.selectPanel(PANEL_ID)` and closes its own tab. That switches the **main panel** to the full-canvas Desktop — the "opens full screen" behaviour. |
| Full-canvas Desktop | `main` slot registration keyed `PANEL_ID`, lines ~10296–10326 | The full desktop page (chat, browser, canvas, windows, watchdog, etc.) rendered in the native main column. |
| Left-sidebar entry | `sidebar.panellist`, lines ~10287–10294 | Icon/label that selects the main-panel Desktop. |
| Right-sidebar companion tabs | `sidebarRightTabs.register` with `COMPANION_ID` / `COMPANION_KIND`, lines ~10244–10260 | Working in-pane mechanism (`sidebar.right.pane.tab`, `sidebar.right.pane.tab.title`) used for chat/component companion apps and the Project Lab. This is the pattern the in-place desktop should reuse. |
| Sidebar-right helpers | `ctx.sidebarRight.mounted`, `ctx.sidebarRight.openTab(kind, options)`, `openBesideChat()` lines ~10175–10195 | Opens/keeps right-sidebar tabs; available for an in-place desktop target. |
| Native Browser / Chat-Browser / Canvas | desktop apps; `browser.title` ~line 7415, `canvas.title` ~7467; `app.chat-browser.title` = "Browser" | The AI OS browser surfaces already exist **inside the Desktop**. |
| Screen recording | Host: `video_reviewer` tool + ffmpeg `gdigrab` capture and review ledger (`index.js` ~1018, 1279); client Video Reviewer; `handleBrowserCaptureRequest` used by `scripts/verify.mjs` | Desktop-level video capture exists; it is not wired to the right-sidebar Browser entry. |
| Current navigation | Admin drawer / User drawer / footer buttons; `admin.*` and `footer.*` labels in `client.js` | Loose global views (e.g. Watchdog, Design Settings, Memory, Browser, Canvas, Developer Lab, Video Reviewer). |

**Root cause of item 1:** the right-sidebar Start guide option was intentionally built as a launcher that leaves the pane and selects the full-canvas main panel. It is not a rendering bug; the flow has to change.

**The DSH "Browser" button** in the right-sidebar Start list is DSH's own surface, not this plugin's. Opening the AI OS browser instead is a change to what the AI OS plugin offers from that list / its own launcher surface.

---

## 2a. Implemented status (2026-12-29, T-834)

The in-place sidecar path in §3.A is now implemented:

- The Start card **AI OS Desktop (Native)** opens a right-Sidebar tab whose body is `DesktopPane` (`data-aiosn-sidecar="desktop"`), rendering the same `Desktop` component inside the sidecar. It never calls `ctx.layout.selectPanel(PANEL_ID)` and never closes its own tab.
- When the plugin loads (profile active), `openDesktop()` checks `ctx.sidebarRight.isExpanded()` and the mounted conversation target (`mounted.getSnapshot()`). If the right Sidebar is expanded, it opens `DESKTOP_OPTION_KIND` there via `ctx.sidebarRight.openTab`; otherwise it keeps the previous full-canvas `selectPanel(PANEL_ID)` fallback. The sidecar desktop does not collapse the native left sidebar.
- The in-pane top bar has an **Expand** control (`data-testid="aios-sidecar-expand"`): it closes the sidecar tab and selects the full-canvas main panel.
- The left-sidebar **AI OS Desktop (Native)** entry and `native.openDesktopApp` still select the full-canvas main panel.
- The sidecar desktop fills its tab body through an absolute-fill layer (`.aiosn-sidecar-fill`), so the desktop top bar stays visible and the pane never scrolls the chrome away. Container-aware CSS (`@container` on `.aiosn-sidecar-desktop`) wraps the top bar and narrows controls when the sidecar is narrow.
- Full screen is in-app: a Developer Mode game plugin's **Full screen** emits `aios-player-mode-request` and the shell switches to Player Mode in the requested view (`play` / `learn` / `build`); the game's **Play game** starts in place. The browser Fullscreen API is never used, so the whole computer and the AI OS launcher are never covered; the AI OS game top bar and persistent footer stay in place.
- Player Mode is surface-first: the game fills the stage as the base. The game chat is an opaque (solid `#0c141f` / light `#eef2f7`) card overlaid on the right (`right: 12px`, width `min(400px, 42%)`) with a **×** hide control (`data-testid="aios-player-chat-hide"`) and the **Chat** top-bar control to toggle it. It is closed by default in **Play**; in **Learn** and **Build** it opens automatically as a learning-session chat and the course makes room for it (`.aiosn-player-surface.is-learning.is-chat-open`: the game reserves `calc(min(360px, 44%) + 24px)` and the chat takes `min(360px, 44%)`), so the lesson and its Next button stay visible beside the chat. On phones (`max-width: 700px`) and narrow sidecar containers (`@container (max-width: 700px)`) the learning chat opens full-size over the lesson instead of squeezing it; the × hides it. The composer inside the overlay has a mic button (`data-testid="aios-chat-mic"`) backed by the shared VoiceRecorder + DSH speech Remote; it inserts the transcript into the draft. The active-app topbar hide rule applies only to the full-canvas Developer Mode desktop, so Player Mode and the sidecar desktop keep Close, Expand and the Developer/Player switch.
- The old `DesktopOptionLauncher` (which redirected to the main panel) is removed.

Remaining from §3: the display picker for Expand (full Desktop vs specific views), Desktop-first navigation (MY DESK / PROJECTS / WATCHDOG / TELEMETRY / SETTINGS), a browser entry with recording, and remembered in-pane/expanded preference per profile.

## 3. Desired behaviour (working proposal)

### A. In-place Desktop in the right sidebar
- Selecting **AI OS Desktop (Native)** from the right-sidebar Start list renders the Desktop **inside that right-sidebar tab** (same target). It must not call `selectPanel(PANEL_ID)`, must not close its tab, and must not disturb the main conversation panel.
- Provide an explicit **Expand** affordance in the in-pane title bar.
- Keep the existing **left-sidebar** entry selecting the full-canvas Desktop (that remains the "open large" path), plus the desktop-level window management for its internal apps.

### B. Expand → new window + display selector
- **Expand** opens the Desktop in a new window/target and offers a **display picker**: full Desktop, or a specific view (MY DESK (W/APPS), PROJECTS, WATCHDOG, TELEMETRY, SETTINGS). The origin tab remains open.
- Possible targets to evaluate with the DSH client APIs: a new right-sidebar tab of the same type, a separate DSH pop-out window (if the client API exposes one), or the main panel — chosen explicitly by the user, never implicitly.
- A display picker should list the available targets/displays and remember the last choice per user/profile.

### C. Nav flow — Desktop first-class
- Top-level flow: **Desktop → MY DESK (W/APPS) / PROJECTS / WATCHDOG / TELEMETRY / SETTINGS**.
- **Projects** becomes the container for project-grounded views: per-project Watchdog, Telemetry, Settings, apps and chat/browser/canvas pinned to that project.
- Reorganise the current loose admin/user drawers and footer buttons to match, or keep them as shortcuts during a transition.

### D. AI OS browser with screen recording
- The Browser entry opens the **AI OS browser surface** (native Browser / Chat-Browser) with a **record** control using the existing capture path (ffmpeg `gdigrab` + video-reviewer ledger), indicating recording state clearly.
- Decide whether the browser opens inside the Desktop window, in its own right-sidebar tab, or as a dedicated AI OS browser window.

### E. Defaults and persistence
- Remember the user's preferences (in-pane vs expanded, last display, last view) per local profile where appropriate.
- No new secrets or credential reads; the UX must not change the vault rules.

---

## 4. Open questions for the owner (when work starts)

1. In the right sidebar, should **AI OS Desktop (Native)** embed the **full desktop UI** (compact) with an Expand button, or a compact desktop/launcher card in the pane?
2. "Our browser" = the **native AI OS Browser window with a screen-record control** (existing ffmpeg / video-reviewer capture), or a separate browser-use window with recording?
3. Should the new **Desktop → MY DESK / PROJECTS / WATCHDOG / TELEMETRY / SETTINGS** nav **replace** the current admin/user drawers and footer buttons now, or live alongside them during a transition?
4. Does "new window" mean a **DSH window/pop-out** or a **desktop window** inside the Desktop (or both, with the display picker choosing the surface)?
5. Which views are **project-grounded** (inside Projects) vs global (desktop-level)? Proposed: Watchdog, Telemetry, Settings, apps, chat/browser/canvas are project-scoped inside Projects; MY DESK shows the active project's apps/workspace; the Desktop's own shell settings stay desktop-level.

---

## 5. Acceptance criteria (for the later slice)

- Selecting AI OS Desktop (Native) in the right sidebar keeps the right-sidebar tab open and renders the desktop there; the main panel is unchanged; `ctx.layout.selectPanel(PANEL_ID)` is not called from that path.
- **Expand** opens the chosen new window/display target and offers a display selector including full Desktop and MY DESK (W/APPS), PROJECTS, WATCHDOG, TELEMETRY, SETTINGS; the origin tab remains.
- The left-sidebar full-canvas Desktop entry still works.
- Browser opens the AI OS browser surface with a working screen-record control (existing capture path; recording state visible).
- Navigation follows Desktop → MY DESK (W/APPS) / PROJECTS / WATCHDOG / TELEMETRY / SETTINGS; project views are reachable inside Projects.
- Existing desktop apps (chat, browser, canvas, project manager, memory, watchdog, developer specs, video reviewer), local profiles, onboarding and voice remain functional.
- `npm run check` passes; `scripts/verify.mjs` assertions and UI-shell spec/docs are updated where behaviour changed; no secret values, no absolute host paths, no drive-letter paths in artifacts; no credential-seam bypass.
- Verify the right-sidebar `sidebarRightTabs`/`sidebarRight` contract from the live DSH client version before implementing (it is a host API; `inject` in `client.js` already lists `sidebarRight`, `sidebarRightTabs`, `layout`, `slots`).

---

## 6. Test/verification notes for later

- Client changes may require a DSH Host restart or the dev web build (`client-hmr` reload is active only with the web dev watcher); check the running setup before testing.
- `scripts/verify.mjs` currently asserts client strings such as `'app.chat-browser.title': 'Browser'`, `'userMenu.chatBrowser': 'Browser'`, the `aiosn-browser-frame` iframe, `MediaRecorder`, the session handoff `if (id === 'chat-browser') setChatTargetSessionId('')`, the companion/sidebar registrations and the Host routes. Update these assertions only where behaviour legitimately changes; do not weaken them.
- Do not touch `.review/**` review results, the T-792/T-800 security hold, or the vault state as part of this UI slice.
- Reuse `COMPANION_KIND`/`sidebar.right.pane.tab` registration patterns for the in-place tab; avoid creating a second full-canvas main-slot registration.

---

## 7. Reference

- `client.js`: `DESKTOP_OPTION_KIND` / `DESKTOP_OPTION_ID` (~L50–51), `DesktopOptionLauncher` (~L8808–8826), right-sidebar registrations (~L10244–10285), `sidebar.panellist` (~L10287–10294), `main` slot (~L10296–10326).
- `locale/en.json`, `client.js` dictionaries: `panel`, `launcher.*`, `app.chat-browser.title`, `browser.title`, `canvas.title`, `footer.*`, `admin.*`.
- `index.js`: video reviewer capture/recording (`video_reviewer`, ffmpeg `gdigrab`), Host routes.
- `scripts/verify.mjs`: UI assertions.
- `docs/reference/ai-os-ui-shell/`: UI shell specification (App, Notification, Menu; full-screen canvas concepts) — reconcile with the new windowed flow.
