# 08 — Owner rejection of the T-891 prototypes and the corrected mirror-first delivery gates

> **SUPERSEDED IN PART (owner correction 2026-12-31):** the owner clarified: "Those prototypes looked dark, they did not look familiar to people, they did not promote apps and super containers. My desktop UI is not the problem. I did not even ask for a design. I asked for you to tie the components into my UI." The existing AI OS Desktop UI is the starting point; **no mirror prototype is needed** (T-894 superseded by T-895). This document remains the record of the rejection, the preserved-look/token facts and the DSH component mapping; the active scope is integration-only in [`09-integration-not-design.md`](09-integration-not-design.md) (gates I0–I5).

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Goal:** G-210 · **Tasks:** T-891 (rejected), T-892 (layout direction, corrected), T-894 (corrected assignment) · **Date:** 2026-12-31
**Status:** Owner decision recorded. The T-891 prototypes are withdrawn. This is the corrected visual contract and gate set for the recreation/merge; no code or fork change has been made.

## 1. The owner's decision (verbatim)

> "while I like creativity at times, the problem here is I did not ask for it. I asked for my AI OS desktop which should mirror my design. We wanted to take the Deepseek UI components and utilize my theme tokens to merge them together. So I respectfully decline these designs as a failure in assignment, not output. They obviously did not get the right delivery gates so I am showing you again what I expect my desktop to look like."

Attached reference screenshots (owner-provided, session attachments only; not copied into the repo): (1) AI OS Desktop home "Ready" inside DSH with the left sidebar visible; (2) the same desktop home without the DSH sidebar; (3) Open Chat overlay open over the desktop; (4) the "Welcome to AI OS Desktop / Loading your profile..." state. Earlier owner screenshots: Virtual desktops view (User 1, Add desktop, Open User 1).

**Verdict:** the assignment was **mirror my AI OS Desktop design, merging DSH UI components with my AI OS theme tokens** — not designing a new product. A creative redesign is an assignment failure even when the output is polished.

## 2. What went wrong (owned)

| | |
|---|---|
| **What the owner asked** | Recreate **my AI OS desktop** using DSH UI components + my AI OS theme tokens, merged together. Show what my desktop looks like. |
| **What the brief said** | "fresh, high-quality take", "design proposal the owner will compare", "use your design judgment", "strongest design ideas", "distinct, high-quality design take of your own"; no reference lock, no token requirement, no fidelity gate, no owner check before presentation. |
| **What was delivered** | Two new-concept prototypes: new layouts (four-canvas desktop-first concept / numbered canvas workspace), warm amber/violet brand cards for Will Run and Just Kidding, new palette/typography/icon treatment, new chrome/labels/copy, Personal/Business paired desktops. Neither mirrored the owner's desktop. |
| **Missing gates** | (a) no frozen reference screenshots + live UI; (b) no screenshot-parity check against the existing desktop; (c) no AI OS token enforcement (`--aios-*`); (d) no DSH-component usage map; (e) no owner/fidelity sign-off before presenting; (f) creative freedom was rewarded instead of prohibited. |

**Accountability:** the lead wrote the brief and set the gates (or failed to); the agents executed the brief they were given. T-891 is rejected and withdrawn; its evidence is retained only as the rejected record (banner in `07-ui-recreation-comparison.md`), not as direction, not as spec input. T-891 is moved back to backlog (cancelled status is not available on the board API) with the rejection recorded. Subagent quota failure (HTTP 402) cut the agents off before their own notes; that does not change the verdict.

## 3. The target: the owner's AI OS Desktop (reference lock — Gate F0)

The visual contract is the **current AI OS Desktop** as shown in the owner's screenshots and implemented in `client.js` / `spec/desktop-shell-api.json` / the AI OS theme tokens. Do not redesign it. The target is:

- **Environment:** DSH host with its left sidebar (brand header, New Session, Plugins, Automation tasks, Coding Lab, Plugin Marketplace, Token Monitor, Runbooks, the AI OS Desktop entries, Workspaces, sessions, user footer) **unchanged** when present; the AI OS Desktop renders inside the DSH main area.
- **Desktop canvas:** dark near-black teal/emerald atmosphere with soft ambient glows; AI OS theme tokens: `canvasBgHex #080e1a`, `surfaceBaseHex #0b1322`, `accentHex #10b981`, `glassOpacity .88`, `glassBlurPx 24`, font pairing `jakarta-dm`, `radiusScale balanced`, style sheet `aios-opaque-glass` (plus the other presets/modes and the ambient `--aios-ambient-*`, text, border, status and geometry tokens from `buildAiosTokenRecords`). Light/dark presets remain available.
- **Top strip inside the desktop:** left — small AI OS app badge button + a sidebar/split icon button; right — a `Developer Mode | Player Mode` segmented pill (selected mode teal-outlined) followed by two small square icon buttons (chat/panel, info). Row beneath: `User 1` pill with chevron and a `+` button at the left.
- **App grid (left, two columns):** `Open Chat` (selected: teal-tinted rounded-square chat icon with highlight ring), `Browser`; `Canvas`, `Project Manager`; `Containers`, `Video Reviewer`; `Will Run` (colourful bike icon). Labels centered under each icon; icons are the existing AI OS artwork.
- **Center:** glowing emerald rounded-square orb with a dark chat glyph, concentric dotted rings and soft glow; bold white `Ready` beneath it.
- **Footer:** centered `Chat` pill (chat icon + label; highlighted teal outline; opens Open Chat overlay); right cluster — `Light` (sun icon), `Menu` (hamburger), user chip (avatar, account name, plan line). No new footer items or renamed labels.
- **Open Chat overlay (inside desktop, right side):** gradient teal→blue header with the chat icon, `Open Chat` title, collapse and close buttons; pill tabs `Chat` · `Trajectory` · `Statistics` · `Reasoning` · `Container`; rounded dark glass panel; transcript area; bottom rounded composer card with placeholder `Message the native DSH session...`, `+` attach, session select chip, mic button, green accent send button.
- **Virtual desktops view (existing manager):** `Virtual desktops` heading; note "Each desktop keeps its own open windows..." / plan copy; `+ Add desktop`; card `User 1` with `Active`, `0 open window(s)`, `No open windows on this desktop.`, `Open User 1`; duplicate/remove controls as currently designed.
- **Welcome/loading state:** dark desktop background + centered glass card with app icon, `Welcome to AI OS Desktop`, `Loading your profile...`.
- **Other existing states:** Player Mode (game-first stage, Play/Learn/Build, chat overlay), Developer Mode, app windows for every existing in-app app (Browser, Canvas, Project Manager, Containers, Video Reviewer, Watchdog Reviews, Profile, Memory, API Specs, Design, Deliverables, etc.), drawers and Voice/PTT as currently designed.

**Sanitization for repo evidence:** the owner's screenshots contain the owner's account/workspace/chat content. They stay as session attachments; any screenshots committed to the repo must be of a synthetic-data prototype (no personal names, no real workspace/chat content) and must be visually equivalent in layout/tokens.

## 4. Delivery gates (all required; missing any = assignment failure)

| Gate | Requirement | Evidence / pass condition | Failure condition |
|---|---|---|---|
| **F0 Reference lock** | Freeze the reference: 4 owner screenshots + a live capture of the current AI OS Desktop (home, Open Chat open, Virtual desktops, Welcome/loading) + `client.js`/spec token values. State the target viewport(s). No new visual decisions. | Signed reference sheet in the task (dimensions, tokens, regions, states); every later screenshot compared against it. | Any invented layout element, palette, typography, icon, copy or renamed app. |
| **F1 Mirror parity** | Build a **mirror**: region-by-region parity at the reference viewport(s): desktop atmosphere/tokens, top strip, User row, app grid order/labels/icons, orb + `Ready`, footer cluster, Open Chat frame/tabs/transcript/composer, Virtual desktops view, Welcome/loading, and the existing Open Chat open/closed states. Keep DSH sidebar hosting as-is. | Side-by-side screenshots (reference vs built) at the same viewport; region checklist scored (present/same position/same tokens/same copy/same icon/same state); difference list limited to declared DSH-component internals or owner-approved layout; **independent fidelity reviewer + owner visual sign-off**. | Any visible difference outside the declared/approved list; any creative "improvement"; any missing state. |
| **F2 DSH component map** | Use DSH UI components for the merged internals: `ui-conversation`/`ui-chat` (thread, markdown output, composer, queue, composer slots), `ui-attachment`, `ui-reference`, `ui-deliverables` (turnTail/changes-review where applicable), `ui-approval`/`ui-user-questions` where approval/secret entry applies, `ui-session-panel` sections/activities where shown, `ui-theme` bridge. Mount through slots/registries; record every AIOS-owned kept piece. | Component table: visible feature → DSH component/slot/prop used or KEPT-AIOS + reason; T-886 parity register entries; no custom chat/composer/transcript/attachment/deliverables clones where DSH provides them; tests showing DSH behavior inside the frame. | Custom clone kept where DSH component exists without an owner-approved exception; or DSH components dropped into the frame with DSH default look. |
| **F3 AI OS token gate** | Use the owner's AI OS `--aios-*` token system/defaults/presets (`#080e1a`, `#0b1322`, `#10b981`, glass `.88`/24px, `jakarta-dm`, balanced radius, `aios-opaque-glass`, ambient/text/border/status/geometry tokens); bridge `--dsw-*` to AI OS values inside the desktop root so DSH components inherit the AI OS look. | Token audit: list of `--aios-*` values consumed and `--dsw-*` bridges; no new/renamed palette, type, radius or spacing systems; light/dark presets render; visual diff confirms no theme replacement. | DSH default theme replacing AI OS; new invented tokens; changed brand/accent. |
| **F4 Behaviour/state gate** | All reference states work: home `Ready`, Open Chat open/close, 5 tabs (`Chat`, `Trajectory`, `Statistics`, `Reasoning`, `Container`), send/stop, attachments, deliverables/turnTail, session panel, Virtual desktops manager (add/open/switch), Welcome/loading, Developer/Player Mode, existing apps open/close; approved layout additions (4 canvases / 4 container desktops) only inside the mirrored design and only with explicit owner approval. | Interaction tests (keys, clicks, states, persistence); screenshots of every state; no regression to the current desktop behavior. | Missing/broken existing state; unapproved layout change. |
| **F5 Delivery gate** | Independent fidelity review against F0–F4 + owner visual sign-off before anything is presented as done; evidence screenshots sanitized/synthetic only; fresh independent completed-work review per the repo gate; board/Tasks updated with honest status. | Fidelity review record + owner sign-off; gate evidence committed; no personal data in repo evidence. | Presenting an unapproved redesign again; claiming parity without the F1 evidence. |
| **F6 Stop rule** | Default is **mirror**. Any creative deviation requires the owner's written approval before it is built or shown. | N/A | Unapproved creativity = assignment failure. |

## 5. DSH component merge target (what changes inside the mirrored look)

| Visible AI OS surface (keep the look) | Merge target (DSH components) | Kept AIOS-owned |
|---|---|---|
| Open Chat transcript, markdown output, streaming/running states, turn structure | `ui-chat` Chat target / `ui-conversation` conversation rendering, `ui-primitives` MarkdownText/TeX/Shiki | Open Chat overlay frame (gradient header, title, collapse/close, pill tabs), positioning and glass tokens |
| Composer card, send/stop, attachments, references, slash/commands | `ui-conversation` default composer + composer chain/input slots; `ui-attachment`; `ui-reference`; `ui-commands` | The rounded card shell tuned to `--aios-*` tokens; session chip, mic, placeholder copy |
| Trajectory / Statistics / Reasoning / Container tabs | `ui-trajectory` tab; `ui-chat` reasoning previews/work-details; AIOS Container view as a view target | Pill tab row look and order; Container view contents |
| Deliverables / changed files / file handoff | `ui-deliverables` turnTail cards, changes-review tab, inline links | Open Chat / desktop placement |
| Session panel (environment/outputs/subagents/sources/shared tasks/computer use) where shown | `ui-session-panel` sections + `sessionPanelActivities`, `ui-subagent`, `ui-jobs`, `ui-agent-team` | Where it sits in the AI OS frame; no visual clash with AI OS tokens |
| Approvals / secret entry / user questions | `ui-approval`, `ui-user-questions`, DSH credential prompt, `ui-secret-mask` | AIOS owner routes/vault semantics; look bridged to AI OS tokens |
| Theme / tokens | `ui-theme` bridge (`--dsw-*` derived from `--aios-*` inside the desktop root); `ui-primitives` controls | The AI OS `--aios-*` design system, presets, orb, icons, background, footer, app grid |
| Sidebar (host) | DSH `ui-sidebar` as-is | — (host sidebar unchanged) |
| Desktop frame, orb, app grid, top strip, footer, drawers, Virtual desktops manager, Welcome/loading | No DSH equivalent in the pinned UI — AI OS outer shell | All of it, as currently designed; canvas/layout additions only with owner approval |

Anything in this table that turns out not to fit the mirrored look is a declared, owner-reviewed difference in F1/F2 — not a silent redesign.

## 6. Corrected assignment and next step

- **T-894 (urgent, backlog → ready on owner nod):** faithful mirror of the AI OS Desktop using DSH UI components + AI OS theme tokens under gates F0–F6. Deliverable: F0 reference sheet (sanitized description + token values), a faithful prototype/mirror (or direct fork-shell port) with side-by-side screenshots at the reference viewport(s), region checklist, DSH component map, token audit, interaction tests, and the independent + owner sign-off. No broad redesign, no new brand cards, no renamed apps, no new visual language.
- **T-892** is corrected: its canvas/layout notes are owner layout direction to be applied inside the mirrored design only with explicit owner visual sign-off; they are not a license to redesign. T-888's fork work carries the same F0–F6 gates.
- **T-891** is rejected and withdrawn (evidence kept only as rejected record). The 07 "recommended blend" is **not approved** and must not be used as direction.
- **Two agents:** may be used only against the identical F0 reference and F0–F6 gates, with an independent fidelity reviewer and owner sign-off before presentation; creative briefs are prohibited. Subagent quota (HTTP 402) must be accounted for (recovery/notes incomplete last time).
- **Owner sees before acceptance:** side-by-side reference vs mirror at the same viewport; region-by-region pass/fail; the short difference list; the DSH component map; the token audit; and a clear statement of what still needs owner sign-off. If it does not mirror the owner's desktop, it is not presented as done.

## 7. Sources

- Owner message with 4 screenshots, 2026-12-31 (session attachments — not copied): desktop home with DSH sidebar; desktop home without DSH sidebar; Open Chat overlay open; Welcome/loading card. Earlier: Virtual desktops view screenshot.
- `<workspace>/client.js`: `buildAiosTokenRecords` (`473-556`), `THEME_PRESETS`/`DEFAULT_DESIGN`, `HOST_THEME_TOKENS` (`143-158`), desktop top strip/app grid/orb/footer/Open Chat (`8978-14908`), strings `desktop.*`/`home.*`/`openchat.*`.
- `<workspace>/spec/desktop-shell-api.json`: `nativeSurfaces` (`designSystem`, `hostThemeTokensObserved`, `slots` `main`/`sidebar.panellist`), `shellExperience` (`homeShell`, `homeApps`, `builtInWindows`, `chatPane`, `chatArchitecture`, `virtualDesktops`, `fullCanvasLayout`, `displayModes`, `optionsMenu`, `voiceControl`), `uiDeliverables`.
- Withdrawn attempt: `07-ui-recreation-comparison.md` (banner), `../aios-ui-recreation-2026-12-31/agent-a|agent-b/` (rejected record).
- DSH component references: pinned 0.4.0-rc.1 `packages/client/{ui-conversation,ui-chat,ui-attachment,ui-reference,ui-deliverables,ui-session-panel,ui-subagent,ui-jobs,ui-agent-team,ui-approval,ui-user-questions,ui-trajectory,ui-theme,ui-primitives}` READMEs; structural chat-first lock in `06 §8`.
