# Plan — Open Chat is the main app (DSH component integration into the existing AI OS UI) + Office Suite UI from the Lumina template

**Status:** **DRAFT FOR OWNER REVIEW — NOT SUBMITTED, NOT STARTED.** No worker dispatched; no code changed. Owner approval is Gate 0.
**Recorded:** 2026-12-31 · **Project:** P-22 · **Goal to post:** G-212 (active focus) · **Tasks:** T-895 (Open Chat integration), T-896 (office suite UI), T-897 (follow-ons)
**Northstar:** G-170 — release the AI OS Desktop, packaged and downloadable, so users can make their visions real.
**Related evidence:** [`09-integration-not-design.md`](aios-dsh-ui-fork-merge-2026-12-31/09-integration-not-design.md) (integration-only; gates I0–I5), [`08-owner-rejection-and-fidelity-gates.md`](aios-dsh-ui-fork-merge-2026-12-31/08-owner-rejection-and-fidelity-gates.md) (preserved-look/token facts), [`../aios-domain-templates-2026-12-31/domain-templates-research.md`](aios-domain-templates-2026-12-31/domain-templates-research.md) (office-suite capabilities already built out), [`aios-dsh-ui-fork-merge-plan-2026-12-31.md`](aios-dsh-ui-fork-merge-plan-2026-12-31.md) (fork packaging; no design).

---

## 1. Why this plan exists — focus correction

The owner caught drift: Open Chat — the main app, the one that supports reasoning and the container, the most important app built — had been buried in lists and design/prototype work; there was **no goal posted for the work** and **no shared focus**. This plan fixes that before any execution:

- **One goal for the work (G-212):** "Open Chat is the main app — tie DSH UI components into the existing AI OS Desktop UI (no redesign); office-suite app pages from the Lumina UI template."
- **Open Chat first and central.** It stays the main app and the primary integration target. No prototype, no recreation, no restyle, no redesign of the desktop or Open Chat. The work is wiring DSH components into the existing UI, using the owner's AI OS theme tokens so they look native.
- **Office suite UI is a parallel worker track**, guided by the owner-supplied **Lumina UI** office-suite template (`<downloads>/lumina-ui.zip`) and the owner's forthcoming guide for the internal app pages. It does not touch the desktop shell/Open Chat design.
- **Drift rules:** no design work; no creative "takes"; any scope or visual change stops and goes to the owner; every worker brief starts with G-212, the pinned reference, the write scope and the gates.

No worker is dispatched and no code is changed until the owner reviews and approves this plan (Gate 0).

## 2. Inputs (what exists)

### 2.1 Existing AI OS Desktop UI — the product (not the problem; preserved)
- `client.js` / `index.js` — the running `@local/dsh-aios-desktop-native` plugin; owner screenshots: desktop home "Ready" with the DSH sidebar visible/absent, Open Chat overlay open, Welcome/loading card; earlier: Virtual desktops view.
- **Open Chat is the main app:** overlay with teal→blue header, "Open Chat", collapse/close; pill tabs **Chat · Trajectory · Statistics · Reasoning · Container**; transcript; rounded composer card ("Message the native DSH session…", attach, session chip, mic, send). It supports reasoning and the container; it must remain prominent and first-class.
- Desktop: dark-emerald atmosphere, orb + Ready, 2-column app grid (Open Chat, Browser, Canvas, Project Manager, Containers, Video Reviewer, Will Run), top strip (AI OS badge, sidebar toggle, `User 1` pill, `Developer Mode | Player Mode`, icon buttons), footer (center Chat pill, Light, Menu, user chip), Virtual desktops manager, Player Mode, drawers, Welcome/loading.
- AI OS tokens (`buildAiosTokenRecords`): canvas `#080e1a`, surface `#0b1322`, accent `#10b981`, glass `.88` / 24px, `jakarta-dm`, balanced radius, `aios-opaque-glass`; presets/modes retained. `--aios-*` is the theme.
- Current custom Open Chat internals: `ChatSurface`, `ChatThread`, `ChatComposer`, markdown parser, `TrajectoryPanel`/`StatisticsPanel`/`ReasoningPanel`, custom attachments/composer; the DSH slots for deliverables/attachments/references/approvals are not rendered in it.

### 2.2 DSH UI components (pinned DSH 0.4.0-rc.1; fork 0.4.1-alpha.1)
- `ui-conversation` / `ui-chat` (conversation/Chat rendering, markdown/streaming, default composer, queue, composer slots/chain), `ui-attachment`, `ui-reference`, `ui-commands`, `ui-trajectory`, `ui-deliverables` (turnTail, changes-review, inline links), `ui-session-panel` sections + `sessionPanelActivities`, `ui-subagent`, `ui-jobs`, `ui-agent-team`, `ui-approval`, `ui-user-questions`, `ui-secret-mask`, `ui-theme`, `ui-primitives`, `ui-sidebar-right`.
- **Technical constraint to resolve in the spike:** DSH's `/client` entry exports no components (`packages/client/AGENTS.md` export discipline); a dynamic client plugin gets only the platform module table (`react`, `react-dom`, `@deepseek-ai/cordis`, `zod`, `@tanstack/react-virtual`, `@deepseek-ai/dsh-client-store/ui-slots/ui-primitives/ui-dockkit`) — `ui-conversation`/`ui-chat` are **not** in it; AI OS's current plugin is dynamic and can only `require('react')`. Mounting DSH chat components inside the existing Open Chat frame therefore needs a supported route: likely a **fork-packaged AI OS shell** (`packages/aios/*` built with DSH, importing/mounting through the embedded Chat View / conversation path and `--dsw-*` bridge) or a small recorded fork-side change exposing an embeddable Conversation/Chat surface. The spike answers this; **no clone** of the chat components is allowed. If the supported mount cannot preserve the existing Open Chat frame + AI OS tokens, stop and report before building a workaround.

### 2.3 Office-suite template (owner-supplied): Lumina UI
- `<downloads>/lumina-ui.zip` (untouched; 463,455 bytes; 59 entries, 455,715 bytes uncompressed) — an AI Studio React/Vite app titled **AI OS** (metadata: "A clean, minimal component library and dashboard system for modern web applications."); `App.tsx` carries an Apache-2.0 SPDX header. Extracted for reading only.
- Stack: React 19, Vite 6, TypeScript 5.8, Tailwind CSS v4, lucide-react, recharts, d3, konva/react-konva, motion, date-fns, canvas-confetti, express/tsx; `server.ts`; `shared/registry.ts` (51 KB: design tokens, theme presets, component registry, OpenAPI generator).
- Design tokens: `--lum-*` semantic tokens (surfaces, borders, text, brand `#1D4ED8`, status, typography Plus Jakarta Sans + JetBrains Mono, spacing, radii, elevation, motion); light default + `.dark` override; presets `cobalt / emerald / graphite / amber / crimson`; radius `sharp/default/soft`; density `compact/comfortable`.
- Navigation / pages (`DashboardLayout`): **Workspace** — Dashboard, **Communications** (email), **Tasks**, **Drive**, **Docs**, **Calendar**, **Team**; **Developers** — Components, Design tokens, API explorer; **System** — Voice & settings. Screens: `Dashboard`, `EmailView` (~17.5 KB three-pane comms), `DriveView` (~11.7 KB file table/actions), `DocsView` (~6 KB document editor), `TeamView` (~5.6 KB members), `DeveloperView` (~53 KB design-system docs); libraries: `LibraryCalendar`, `LibraryTasks`, `LibrarySettings`; `OSShell` (Aether OS shell), `VoiceAgent`; primitives: Badge, Button, Card, Input, SidebarItem, StatusIndicator; widgets: ActivityList, CategoryChart, RevenueChart, StatCard, SystemStatusPanel.
- Owner note: "a better guide for the internal app pages as the pages when you get to the actual apps are not the best design" — Lumina is the guide for internal app pages; the owner will help the agents and supply further guidance.

### 2.4 Office-suite capabilities already built out (T-893 research)
- Spreadsheets/Documents/Slides → `dsh-univer-office` (Apache-2.0, editing/review/approve, xlsx/docx/pptx export) + DSH built-in `office-kit` preview/convert/recalc.
- Email → `dsh-email` (MIT; IMAP/POP3/SMTP, OAuth, send gate; POL-006 consent open); Calendar → `dsh-calendar` (MIT; CalDAV/ICS); Tasks → DSH built-in todo/goal/agent-team + Coding Lab + `dsh-task-tracker`/`DSH-taskboard`; Notes → `dsh-notion` connector / `dsh-obsidian`; Drive → weakest (no DSH-native drive plugin; connector MCP Google Workspace/M365/Dropbox or local workspace files). The UI must map to real capabilities; gaps are marked, not faked.

## 3. Scope

### Track A — Open Chat is the main app (T-895; owner lead; first priority)
1. **Technical spike (read-only/prototype evidence):** determine the supported way to mount DSH's Conversation/Chat View + default composer + markdown/attachments/references/deliverables inside the existing AI OS Open Chat overlay while preserving its frame and AI OS tokens. Output: mount comparison, chosen route, exact DSH packages/slots/props, prototype harness or code sketch, fork-only edits list (`fork-only-edits.json`), risks. No production edits during the spike.
2. **Slice 1 — Open Chat integration:** wire DSH components into the existing Open Chat surfaces:
   - Chat tab: DSH `ui-conversation`/`ui-chat` rendering, markdown/streaming/running states; keep the existing Open Chat frame (teal→blue header, title, collapse/close, 5 pill tabs, dark glass, composer card) and AI OS tokens.
   - Composer: DSH default composer/queue/composer slots, `ui-attachment`, `ui-reference`, `ui-commands`; keep the rounded card look/placeholder/session chip/mic/green send.
   - Trajectory / Statistics / Reasoning: `ui-trajectory` and `ui-chat` reasoning content (or the supported equivalent) inside the existing tabs; keep pill labels/order.
   - Container tab: keep the existing container view; tie DSH session/container data where available; container is part of Open Chat's reason to exist.
   - Turn-end deliverables/files: `ui-deliverables` (turnTail/changes-review/inline links) where they fit the Open Chat stream.
   - Session/approval elements where shown: `ui-session-panel` sections/activities, `ui-approval`, `ui-user-questions`, DSH credential prompt.
   - Theme: `--dsw-*` bridged from `--aios-*` inside the desktop root so DSH components inherit AI OS tokens; DSH default theme must never replace the AI OS look.
3. **Deliverable for Track A:** the integration wired into the existing UI (or, if production packaging requires it, the fork-packaged slice), before/after screenshots showing only DSH internals changed, component map, token audit, interaction tests, declared differences, independent review + owner sign-off. Open Chat remains the main app.

### Track B — Office Suite UI from the Lumina template (T-896; worker `office-ui-worker`; parallel, after Gate 0)
1. **Use Lumina as the guide for internal app pages:** reproduce its office-suite structure/patterns for AI OS internal app pages — **Communications (Email), Calendar, Tasks, Docs, Drive, Team**, plus Settings/Voice if useful (Sheets/Slides/Notes scope per owner guide; DSH univer-office covers sheets/slides, so add them as tabs/pages where the capability exists).
2. **Fit inside the existing AI OS Desktop:** the desktop shell/Open Chat look does not change; the office pages are the content of the existing app windows (or DSH-provided app surfaces) and must feel native — map Lumina's `--lum-*` tokens/presets onto the AI OS `--aios-*` theme (light/dark presets, dark-emerald default) and use the existing app chrome/launchers; no desktop redesign; no new palette/typography systems invented outside the mapping; owner guide can refine.
3. **Map to real capabilities (T-893):** each page's controls/actions correspond to the existing office capabilities (univer-office for docs/sheets/slides; dsh-email with send gate; dsh-calendar; task-tracker/board; drive connector/local files; notes); no invented features; gaps (e.g., drive) explicitly marked with planned handling.
4. **Deliverable for Track B:** a high-fidelity, runnable office-suite UI package/template under `docs/audits/aios-office-suite-2026-12-31/` (self-contained, no dependency install required for preview; screenshots via headless Chrome at wide/mid/narrow + key states); a component map (Lumina → AI OS/DSH), token mapping (`--lum-*` → `--aios-*` bridge), capability map, and integration handoff notes. **No production code edits, no commit**; worker writes only in its evidence folder. Production wiring into AI OS app windows/fork is a later step under the same gates.
5. **Owner's better guide:** the worker will incorporate the owner's guide for internal app pages when supplied; if it changes page list/visual direction, plan update + re-approval.

### Track C — Follow-ons (T-897; backlog; after Open Chat slice 1, unless owner directs)
- Apps + super containers promotion inside the existing UI: app grid stays the launcher; each app = child container; each desktop = super container; Virtual desktops manager + Containers app show identity/artifact/revision; wire DSH session outputs/sources/workers into the child-container artifact (T-885/T-889/T-890); no redesign.
- Remaining DSH feature-map reuse/adapt items: Project Manager goals ↔ `ui-goal`/Timeline; Deliverables ↔ `ui-deliverables`; Browser ↔ DSH browser surface where applicable; approvals/user questions/credentials; shortcuts/commands; locale; theme bridge.
- Fork packaging (T-888) as needed for supported mounts.

### Explicitly out of scope / prohibited
- No design, no prototypes, no mirror recreation, no canvas/layout redesign (T-892 parked), no creative takes (T-891 rejected), no restyling/renaming/replacing the existing desktop or Open Chat look, no new visual language.
- No production edits by workers; no commits by workers; no personal data in evidence; owner screenshots remain session references.

## 4. Owners and parallel work (after Gate 0 approval)

| Work | Owner | Writes | Starts |
|---|---|---|---|
| G-212 goal, focus, plan, governance, approval | lead | board, evidence plan | now (this doc) |
| Track A Open Chat spike + slice 1 (T-895) | **lead** (+ optional `open-chat-integrator` worker for the spike evidence only) | `docs/audits/aios-open-chat-integration-2026-12-31/` for spike; production code only after spike approval, under repo gates | after Gate 0 |
| Track B office suite UI (T-896) | **`office-ui-worker`** | `docs/audits/aios-office-suite-2026-12-31/` only | after Gate 0, in parallel with Track A |
| Track C follow-ons (T-897) | lead | board + code under gates | after Track A slice 1 / owner direction |
| Owner input | owner | further guide for internal app pages; Gate 0, checkpoint and final sign-off | ongoing |

- **Two workers at once only if approved:** `office-ui-worker` (office pages) and optionally `open-chat-integrator` (read-only spike evidence). Neither edits production code or the desktop design. Workers share goal G-212 and the same gates; no separate designs.
- **Shared focus:** every worker brief begins with G-212 and this plan; daily/finish report must list (1) what was produced for Open Chat or office pages, (2) gate check results, (3) anything not done/blocking, (4) any drift candidate → stop and report.

## 5. The gates (what the owner is being asked to review)

### Gate 0 — Owner plan review (this document) — **REQUIRED BEFORE ANYTHING STARTS**
- Owner reads this plan + gates; approves, or returns edits. No goal tasks move to in_progress, no worker is dispatched, no code is changed until approved.
- Owner's guide for internal app pages is an input; if it changes scope/visual direction, revise plan + re-approve.

### Track A — Integration gates I0–I5 (from 09)
| Gate | Pass condition | Evidence |
|---|---|---|
| **I0 No design changes** | Existing AI OS Desktop UI/tokens/layout/copy/icons/app grid/orb/footer/Open Chat frame/Virtual desktops/Player Mode preserved. Before/after diff only where DSH internals replace custom chat/file/approval internals; declared differences owner-approved. No new visual language, no redesign. | Before/after screenshots same viewport; region diff; declared-differences list with owner sign-off. |
| **I1 Real DSH component wiring** | DSH components actually mounted via supported mechanisms (spike-proven path: embedded Chat View/fork-packaged shell/slots); component map surface→DSH component/slot/prop→mount path→fallback; parity register entries (T-886); no mocks, no screenshots-as-product, no clones. | Component map; code diff; runtime evidence inside the AI OS Open Chat frame. |
| **I2 AI OS token continuity** | `--aios-*` defaults/presets unchanged (`#080e1a`, `#0b1322`, `#10b981`, glass `.88`/24px, `jakarta-dm`, balanced radius, `aios-opaque-glass`); `--dsw-*` bridged from `--aios-*`; light/dark presets render; DSH default theme never replaces AI OS. | Token bridge diff/audit; presets screenshots. |
| **I3 Behaviour/regression** | DSH behaviour works inside Open Chat: send/stop, markdown/streaming, attachments, references, deliverables, Trajectory/Statistics/Reasoning, Container tab, approvals/session panel where wired. Existing desktop behaviour untouched (Open Chat open/close/tabs, app grid opens apps, orb Ready, footer, Virtual desktops add/open/switch, Developer/Player modes, app windows). | Interaction tests + state screenshots; existing tests green. |
| **I4 Apps & super containers promoted** | Open Chat remains the main/prominent app; app grid remains the primary launcher; apps = child containers; desktops = super containers; identity/artifact/revision visible in the existing UI (follow-on T-897 where not yet wired). No regression in app promotion. | Before/after evidence; container artifact evidence; tests. |
| **I5 Delivery/review** | Independent completed-work review + owner visual acceptance before "done"; evidence screenshots sanitized/synthetic only (no personal names/chat content; owner screenshots remain session references); board honest. | Review record; owner sign-off; evidence committed. |

### Track B — Office suite UI gates O0–O5
| Gate | Pass condition | Evidence |
|---|---|---|
| **O0 Template/reference lock** | Lumina UI zip (owner-supplied) + current AI OS desktop/app references are the only visual sources for the office pages; owner's forthcoming internal-pages guide recorded; no invented style. | Reference inventory; guide registration; discrepancy list. |
| **O1 Page coverage & states** | Office suite pages present and usable: **Communications (Email), Calendar, Tasks, Docs, Drive, Team** (+ Settings/Voice if in scope; Sheets/Slides/Notes per owner guide). Each has realistic states (empty/loading/error/selected) and responsive wide/mid/narrow layouts. | Page matrix + screenshots per page/state. |
| **O2 Capability mapping** | Each page/action maps to a real existing office capability/DSH component (univer-office for docs/sheets/slides; dsh-email; dsh-calendar; task-tracker/DSH-taskboard; drive connector/local files; notes); no invented features; gaps (e.g., drive) explicitly marked with planned handling. | Capability matrix page/control → capability/component → status (available/partial/planned). |
| **O3 Theme & integration alignment** | Lumina `--lum-*` tokens/presets mapped onto AI OS `--aios-*` theme (dark-emerald default + light/dark presets) so pages feel native inside the existing AI OS app windows; desktop shell/Open Chat unchanged; no redesign of desktop; mapping table + token audit. | Token mapping table; theme audit; screenshots inside/alongside AI OS app frame. |
| **O4 Deliverable working & previewable** | Runnable self-contained pages/template under `docs/audits/aios-office-suite-2026-12-31/` (no dependency install required for preview), screenshots rendered, component map (Lumina → AI OS/DSH), capability map, handoff notes for production integration; no production edits/commits. | Files, screenshots, maps, handoff notes in the folder. |
| **O5 Owner + independent review** | Owner visually reviews office pages against Lumina + AI OS look and accepts or requests rework; independent review of the work; nothing called done without sign-off; synthetic evidence only. | Review record; owner sign-off. |

### Governance / repo review gates (any production change)
- Any code/spec/plan change in the AI OS repo or fork: `plan-gate` where a plan/manifest changes, `verify`, `harness-grounding-gate`, parity register/gate (T-886), `review-ledger` **PASS**, and a **fresh independent completed-work review** (target after the evidence-only HEAD; current pass d4bf299/e453a00 covers only evidence-only changes). Evidence-only additions are acked in `.review/evidence-acknowledgements.json`.
- Fork-only edits (if any are needed to embed DSH components): recorded in `fork-only-edits.json` + upstream note; never base-component clones.

### Focus / stop gates
- **F-stop 1 (creativity):** any proposed change to the existing desktop/Open Chat look, layout, tokens, app names/icons or copy → stop, owner approval only.
- **F-stop 2 (scope):** work outside T-895/T-896/T-897 or outside the approved slice → stop; post the task/ask the owner before proceeding.
- **F-stop 3 (technical):** if no supported DSH mount preserves the Open Chat frame + AI OS tokens without a clone or redesign → stop and report options to the owner; do not fall back to custom code.
- **F-stop 4 (worker):** worker may not edit production code, other workers' folders, or the desktop; if it finds itself designing a new look → stop, report drift.
- **F-stop 5 (evidence):** no personal data/owner screenshots in committed evidence; no fake state (anything shown must be wired or marked planned).

## 6. Sequence and checkpoints

0. **Owner review of this plan + gates** (now). No work starts before approval. **(Current state: awaiting owner.)**
1. On approval: post **G-212** (if not already) + link **T-895/T-896/T-897**; freeze references (existing UI + tokens; Lumina reference copy into `docs/audits/aios-office-suite-2026-12-31/lumina-ui-reference/`); record focus in K-813; dispatch `office-ui-worker` (Track B) and optionally `open-chat-integrator` (Track A spike evidence only); lead begins Track A spike.
2. **Checkpoint 1 (spike):** Owner reviews the Open Chat mount route + prototype evidence and approves the route before production edits. Office worker sends draft page inventory + screenshots.
3. **Slice 1 — Open Chat:** lead implements DSH components inside existing Open Chat; before/after screenshots, component map, token audit, tests; I0–I5; independent review + owner sign-off.
4. **Office suite UI:** worker completes pages + maps + screenshots; owner review against Lumina + AI OS; adjust to owner guide; O0–O5; then handoff for production integration (later, under gates).
5. **Follow-ons (T-897):** apps/super-container promotion + remaining DSH reuse/adapt; fork packaging (T-888); each under gates.
6. **Done** only after owner accepts; independent review; review-ledger PASS. No design drift; Open Chat stayed the main app throughout.

## 7. Open questions for the owner (to answer at Gate 0)

1. **Approve this plan and the gates** (Gate 0) — or what would you change? (No worker/code until you approve.)
2. **Office page list:** Lumina gives Communications (Email), Calendar, Tasks, Drive, Docs, Team, Settings/Voice. Include Sheets/Slides/Notes as extra pages/tabs (DSH univer-office covers sheets/slides; notes via obsidian/notion)? Any page you want cut?
3. **Office theming:** Lumina is light-first with `--lum-*` tokens; AI OS is dark-emerald `--aios-*`. Proposed: Lumina's layout/components/patterns guide the office pages, with tokens mapped onto AI OS so pages feel native inside the desktop (light/dark presets). Or should internal pages use Lumina's own light/dark look directly? Your guide can settle this.
4. **Office deliverable form:** accept runnable high-fidelity pages/template + screenshots + maps as this worker's deliverable (then production wiring under gates), or do you want direct production React components in the AI OS app windows now?
5. **Workers:** approve `office-ui-worker` (Track B) and optional `open-chat-integrator` (spike evidence only); both under G-212, evidence-only writes, no production edits.
6. **Your guide for internal app pages:** when/how will you supply it? The worker will incorporate it; if it changes scope/visual direction, we re-plan and re-approve.
7. **Priority/checkpoints:** confirm Open Chat integration is first (T-895) and apps/super-container promotion follows (T-897); office suite UI runs in parallel as Track B.

## 8. What the owner will see before acceptance

- This plan + gates (now).
- Open Chat spike route + evidence (checkpoint 1), then slice 1 before/after screenshots, component map, token audit, tests, declared differences.
- Office pages: runnable pages + screenshots per page/state + Lumina/AIOS component/token mapping + capability map + handoff notes.
- Any proposed visible difference, creative change, or scope change — before it is built.
- Final: independent review record + owner sign-off; board/evidence updated honestly.

---

*Nothing in this plan has been submitted or started. It is posted for owner review; Track A/Track B/Track C tasks are recorded on the board but held until Gate 0 approval.*
