# 09 — Owner correction: no design was requested; tie DSH components into the existing AI OS Desktop UI

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Goal:** G-210 · **Tasks:** T-891 (rejected), T-892 (parked), T-894 (superseded), **T-895 (integration, active)** · **Date:** 2026-12-31
**Status:** Owner direction recorded. Integration-only assignment. No design, no prototype, no recreation, no redesign. No code written yet.

## 1. Owner's correction (verbatim)

> "Those prototypes looked dark, they did not look familiar to people, they did not promote apps and super containers. My desktop UI is not the problem. I did not even ask for a design. I asked for you to tie the components into my UI"

**What this means:**
- The **existing AI OS Desktop UI is accepted as-is** — its layout, dark/emerald atmosphere, orb + Ready, app icon grid, top strip, footer, Open Chat overlay, Virtual desktops, Player Mode, drawers and tokens are the product. It is familiar to its users and it promotes apps. It is **not** a design problem and must not be restyled, re-imagined, or replaced with unfamiliar chrome.
- The assignment was **integration**: take the DSH UI components (chat/conversation/composer/markdown/attachments/references/deliverables/session panel/approvals/etc.) and **tie them into the existing AI OS Desktop surfaces**, styled with the owner's AI OS theme tokens so they look native. Nothing else.
- The prototypes (T-891) were rejected for exactly this; they were dark, unfamiliar, and did not promote apps or super containers. The follow-on mirror-prototype (T-894) is also not the ask — the desktop UI already exists; it does not need to be recreated as a prototype. **No design work is active.**

## 2. Records corrected

| Record | State |
|---|---|
| T-891 (creative prototypes) | **REJECTED / withdrawn** — failure in assignment, not output. Evidence kept only as rejected record. |
| T-892 (desktop canvas design direction) | **PARKED** — owner clarified no design was requested and the desktop UI is not the problem. The canvas/layout notes are historical only; not active scope; only revive on explicit owner request. |
| T-894 (faithful mirror prototype) | **SUPERSEDED** — the existing UI is the starting point; no mirror prototype. Its gates F0–F5 remain useful only as "do not change the existing look" checks; the delivery is integration (T-895). |
| **T-895 (new, urgent)** | **Tie DSH UI components into the existing AI OS Desktop UI — integration only, no redesign.** |
| T-888 (fork implementation) | Scope corrected: integration into the existing AI OS UI; the fork work exists to host/mount DSH components inside the existing AI OS look and to package AI OS for the fork — not to introduce a new shell design or canvas redesign. |
| T-885 / T-889 / T-890 | Unchanged scope: structured container artifact, super/child containers + templates, pipeline parity — realized inside the existing UI, promoting apps and super containers. |

## 3. What "tie the components into my UI" means (integration map)

The desktop, its app grid, orb, top strip, footer, Open Chat frame, Virtual desktops manager, Player Mode and tokens stay. Inside them, DSH's components replace/back the custom internals:

| Existing AI OS surface (keep the look) | DSH components to tie in | Keep |
|---|---|---|
| **Open Chat** overlay: transcript, markdown, streaming/running states | `ui-conversation` + `ui-chat` conversation/Chat rendering, `ui-primitives` MarkdownText/TeX/Shiki; `ui-trajectory` for Trajectory/Statistics/Reasoning content | Existing Open Chat frame: teal→blue header, title, collapse/close, pill tabs (Chat / Trajectory / Statistics / Reasoning / Container), dark glass surface, AI OS tokens |
| Open Chat composer: send/stop, attachments, references, session chip, mic, send button | `ui-conversation` default composer + composer slots/chain; `ui-attachment`; `ui-reference`; `ui-commands` | Rounded composer card look; placeholder `Message the native DSH session...`; session chip, mic, green send; tokens |
| Open Chat turn-end cards / deliverables / files | `ui-deliverables` (`conversation.chat.turnTail`, changes-review, inline links) where they fit the Open Chat stream | The Open Chat frame and AI OS look |
| Approvals, user questions, secret entry (Watchdog/agent flows) | `ui-approval`, `ui-user-questions`, DSH credential prompt, `ui-secret-mask` display | AIOS owner routes/vault semantics; look bridged to AI OS tokens |
| Session / work details where shown | `ui-session-panel` sections + `sessionPanelActivities`, `ui-subagent`, `ui-jobs`, `ui-agent-team` | Placement inside the existing UI; no visual clash |
| **Containers app / Virtual desktops**: apps & super containers | DSH session data tied into the container artifact (outputs/deliverables, sources/attachments+references, workers/subagents); keep T-885/T-889 schema/UI | Existing app icon grid (promotes apps: Open Chat, Browser, Canvas, Project Manager, Containers, Video Reviewer, Will Run); Virtual desktops manager (desktop = super container; apps = child containers); no restyle |
| Feature-map reuse/adapt items (02) | Project Manager goals ↔ `ui-goal`/Timeline; Browser ↔ `ui-sidebar-browser`/browser-use where applicable; Deliverables ↔ `ui-deliverables`; shortcuts ↔ `shortcuts`/`ui-shortcuts`; locale stays `ctx.locale`; theme bridge `ui-theme` | Existing apps, order, names, icons and layout |
| Host sidebar, desktop frame, orb + Ready, top strip, User row, footer (Chat / Light / Menu / user chip), drawers, Player Mode, Welcome/loading | No DSH equivalent — they stay AI OS Desktop | All of it, unchanged; **no new chrome, no new palette/typography, no renamed apps, no brand cards** |

**Promotion of apps and super containers:** the existing desktop's app grid stays the primary launcher and is the promotion surface for apps; each app tile is a child container; each desktop is a super container (Virtual desktops manager + Containers app show the container identity/artifact/revisions). Integration must make these real (T-885/T-889) **without changing the UI design**. If a visible addition is genuinely needed (e.g. container status on a tile or super-container identity in the existing Virtual desktops card), it is minimal, uses the existing tokens/components, and needs owner visual sign-off before it is kept.

## 4. Integration gates (required; missing any = not done)

| Gate | Requirement | Evidence |
|---|---|---|
| **I0 No design changes** | The existing AI OS Desktop UI/tokens/layout/copy/icons/app grid/orb/footer/Open Chat frame/Virtual desktops/Player Mode are preserved. Before/after comparison may differ only where DSH component internals replace custom chat/file/approval internals; any visible difference is declared and owner-approved. No new visual language, no prototypes, no redesign. | Before/after screenshots at the same viewport; region diff; list of declared differences with owner sign-off. |
| **I1 Real DSH component wiring** | DSH components are actually mounted/used in the existing surfaces via supported mechanisms (slots/extension points, embedded Chat View path, imports available to the packaged shell) — not screenshots, not mocks, not parallel clones. Component map: surface → DSH component/slot/prop → mount path → fallback; parity register entries (T-886). | Component map; code diff; runtime evidence that DSH components render inside the AI OS frame; no custom clone kept where a DSH component is wired in. |
| **I2 AI OS token continuity** | DSH components inherit the AI OS theme: bridge `--dsw-*` from `--aios-*` inside the desktop root; existing `--aios-*` defaults/presets unchanged (`#080e1a`, `#0b1322`, `#10b981`, glass `.88`/24px, `jakarta-dm`, balanced radius, `aios-opaque-glass`). DSH defaults must not replace the AI OS look. | Token audit/bridge diff; light/dark presets; screenshots. |
| **I3 Behaviour and regression** | DSH behavior works inside the surfaces: send/stop, markdown/streaming, attachments, references, deliverables, tabs, approvals/user questions, session panel where wired. Existing desktop behavior is untouched: app grid opens apps, orb Ready, footer Chat/Light/Menu/user chip, Open Chat open/close, Virtual desktops add/open/switch, Developer/Player modes, existing app windows. | Interaction tests + screenshots of each state; existing tests green. |
| **I4 Apps & super containers promoted** | The existing app grid remains the app promotion surface; apps are child containers; desktops are super containers; the Containters app/Virtual desktops show container identity/artifact/revision and the app/container link (T-885/T-889) in the existing design. | Before/after screenshots (unchanged promotion), container artifact/record evidence, tests. |
| **I5 Delivery & review** | Fresh independent completed-work review + owner visual acceptance before "done"; evidence screenshots sanitized/synthetic only (no personal names/chat content; owner's current screenshots remain session references); board/tasks honest. | Review record; owner sign-off; evidence committed. |

## 5. First slice and technical path

1. **First integration slice — Open Chat internals.** Determine and prove the supported way to mount DSH's Conversation/Chat View + default composer + markdown/attachments/references/deliverables inside the existing AI OS Open Chat overlay, keeping its frame and AI OS tokens. The running AI OS plugin is a dynamic client plugin: it can mount DSH UI only through the extension surfaces the fork/packages expose (it cannot import `ui-primitives` or internal chat components directly). The likely route is the fork: `packages/aios/*` (packaged with DSH) mounts DSH components in the Open Chat frame through the embedded Chat View / conversation path (06 §8) with `--dsw-*` bridged from `--aios-*`; a technical spike confirms the exact components/slots. If a small fork-side change is required to make a DSH component embeddable inside the AI OS frame, record it in `fork-only-edits.json` (T-886) — never clone the component.
2. **Second slice — super containers + apps promotion.** Wire the container artifact (desktop = super container; apps = child containers; DSH session outputs/sources/workers) into the existing Virtual desktops manager and app tiles **without redesign**; keep the app grid's prominence; T-885/T-889/T-890 schema/UI.
3. **Third slice — remaining feature-map reuse/adapt items** (02): approvals/user questions/credentials to DSH components, Project Manager goals ↔ `ui-goal`/Timeline, Deliverables ↔ `ui-deliverables`, Browser ↔ DSH browser surface where applicable, shortcuts/commands, theme bridge.
4. Each slice: I0–I5 checks, before/after screenshots, tests, fresh review. Carry the integrated result into the fork/T-888; no separate design phase.

## 6. What is NOT being done

- No new prototypes, no recreation of the desktop, no mirror prototype (T-894 superseded), no canvas/layout redesign (T-892 parked), no new brand cards, no new palette/typography, no "fresh takes", no unfamiliar dark UI.
- No changes to the desktop's app grid, orb, top strip, footer, Open Chat frame, Virtual desktops, Player Mode, drawers or AI OS tokens beyond wiring DSH components inside them and minimal owner-approved container/app-status additions.
- Owner screenshots remain session references (contain personal account/workspace content); repo evidence uses synthetic/sanitized captures only.

## 7. Sources

- Owner messages 2026-12-31 (rejection of prototypes + "My desktop UI is not the problem. I did not even ask for a design. I asked for you to tie the components into my UI"; earlier: "I asked for my AI OS desktop which should mirror my design. We wanted to take the Deepseek UI components and utilize my theme tokens to merge them together.").
- `08-owner-rejection-and-fidelity-gates.md` (target description, token values, DSH component map; made on the mirror-prototype framing — now superseded by the integration-only scope here); `06 §8` (DSH chat-first structure and embedded Chat View), `02-aios-current-ui.md` (current UI inventory + feature map), `03-diff-and-merge-plan.md` (fork plan; integration is the implementation route).
- `<workspace>/client.js` (`buildAiosTokenRecords`, desktop/Open Chat/Virtual desktops components), `spec/desktop-shell-api.json`.
