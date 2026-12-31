# 06 — Desktop-centric responsive canvas design direction (owner, 2026-12-31)

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Tasks:** T-891 (two independent recreation prototypes), T-892 (design direction) · **Goal:** G-210 · **Date:** 2026-12-31
**Status:** Owner direction recorded; to be validated by the T-891 prototypes and owner selection, then specified/implemented in T-888 / T-885 / T-889 / T-890. Not an implementation claim.
**Owner words:**
> "The best thing is for the agents to take some of the UI screen shots and attempt to recreate the UI using the DSH UI and present the work. We could have 2 agents do it at once and see what they come up with. I dont think you need me to hold their hands while doing this task. They are better equipped than me and they can also use the desktop browser controls to compare their work."
> "The biggest thing I noticed was that Deep Seek missed the market with the design. I think people need a responsive design that focuses on the main canvas being a desktop. Canvas 1 is docked menu, Canvas 2 is (Default - Desktop), Canvas 3 (Default - Chat), Canvas 4 (Default - Desktop). Ideally you should be able to turn the windows off number (1)(2)(3)(4) . And then you can have up to 4 desktops which can connect to containers giving you dedicated workspaces for different types of use, personal, business, clients, job, etc."

## 1. Why this direction

- DSH's web UI is chat-first: the main column is a Conversation (`ui-conversation` occupies `main` key `conversation`; `ui-chat` is the default target); side panes and overlays hang off it. The owner's view: DSH "missed the market with the design"; people need a **responsive design whose main canvas is a desktop**, with the conversation as one canvas among several.
- The AI OS Desktop already has a desktop shell, a Virtual desktops manager (desktop cards, open-window counts, plan maxDesktops Free 1 / Paid 4, `desktopId` on windows, Developer/Player modes), and an app registry. The canvas model extends that structure: **main canvas = desktop**; chat is a first-class canvas you can show or turn off; each desktop is a **super container** bound to a container/workspace (personal, business, clients, job, ...); apps are **child containers** on that desktop.
- The prototypes (T-891) are meant to test this visually and interaction-wise before any fork/spec change: two independent agents recreate the UI from the screenshots using DSH UI building blocks, compare with the live app, and the owner picks or blends the result.

## 2. The canvas model (requirements from the owner direction)

| Canvas / window | Default label | Role |
|---|---|---|
| **Canvas 1** | Docked menu | Docked (collapsible) menu: navigation, workspaces/desktops, sessions/conversations, app launcher/dock, account/menu. Persistent when other canvases are toggled off. |
| **Canvas 2** | Default - Desktop | Main surface for the active desktop/super container: app tiles/child containers, open windows, workspace/container context, pipeline state. The desktop is the hero of the page. |
| **Canvas 3** | Default - Chat | Conversation as a first-class canvas: transcript/composer for the active desktop/container context; can be shown beside the desktop or turned off. |
| **Canvas 4** | Default - Desktop | The owner's fourth canvas, default Desktop. Prototypes explore the useful interpretation (e.g., a second/pinned desktop surface or expanded stage for the active desktop or a second workspace); owner confirms the final semantics. |

**Numbered toggles.** Each canvas/window can be turned off and on **by its number (1)(2)(3)(4)** — visible number controls and keyboard keys 1-4; the layout reflows; state is remembered (for example `aios.canvases.v1` in local storage). Turning a canvas off must not lose its content; turning it back on restores it. A narrow window/model behaves as a single visible canvas at a time with the dock/toggles as the switcher.

**Up to 4 desktops, each connected to a container.** A desktop is a **super container**; its bound workspace/container gives the desktop purpose: **personal, business, clients, job**, and so on. Up to 4 desktops (plan-capped as today: Free 1, Paid 4); existing desktop labels come from `account.desktops`; the desktop switcher shows the workspace and its container binding; each desktop keeps its own open child containers/apps. **Apps are child containers** (Will Run, Just Kidding, Containers, Project Manager, Watchdog Reviews, Chat/Browser/Canvas, ...) with template provenance and their own artifact; they open on the active desktop and disappear when that desktop is switched, not from the whole account.

## 3. Required qualities

1. **Desktop-first, responsive.** Wide (>=1440 px): multi-canvas desktop layout. Mid (~1000-1200 px): desktop + one side canvas or compact grid. Narrow/mobile (~390 px): one canvas at a time with dock/toggle controls. No horizontal overflow; touch targets; readable type.
2. **DSH building blocks.** Use DSH design tokens (`--dsw-*` from `ui-theme`), DSH component patterns (AppFrame/sidebar/main/rightbar, header, cards, buttons, menus, composer/transcript, Session panel outputs/sources/subagents, deliverables/attachments visual language, DSH icons/typography). In the real implementation the DSH components are reused via slots/registries (T-886), not cloned; the prototypes approximate that visual language with extracted tokens and DSH-style components.
3. **Container/workspace context, not clutter.** The active desktop shows its workspace/container binding and the child containers/apps; the concept → plan → container/app → build → review → publish pipeline (G-211/T-890) appears as light stage/gate context (e.g., a container panel or stage rail), not as a wall of chrome.
4. **Calm hierarchy.** The desktop is the main canvas; chat is one canvas; menus/docks are secondary; no chat-first center column forced on the user; one primary action per surface.
5. **No personal data.** Prototypes use synthetic/sanitized labels and content (Personal, Business, Clients, Job, User; generic conversations); no real names, workspace names or chat text from the owner's screenshots; no embedded personal screenshots.

## 4. How this relates to what exists

- **Virtual desktops manager (05):** already the super-container manager (desktop cards, Active, open-window count, `Open {name}`, `+ Add desktop`, remove when empty, Free 1/Paid 4). The canvas model keeps this manager and adds: desktop-first layout, numbered canvases with toggles, each desktop bound to a container/workspace (personal/business/clients/job), and a visible container binding on the desktop card/workspace.
- **Existing apps/windows:** kept as child containers; `APPS` and `aiosDesktopApps` remain the app/template catalog; the current full-canvas window model and Developer/Player modes remain as underlying mechanics while the top-level layout becomes canvas-numbered.
- **DSH chat/session components (T-885/T-886/T-887):** the Chat canvas is where `ui-conversation`/`ui-chat`, `ui-deliverables`, `ui-attachment`, `ui-reference` and the Session panel (outputs/sources/subagents) are mounted; DSH components remain the building blocks, the AI OS outer shell is the desktop-canvas frame (`packages/aios/shell`).
- **Containers (T-885/T-889):** desktop = super container; apps = child containers on base + scaffold; up to 4 desktops ↔ containers/workspaces; the first child containers are Will Run and Just Kidding (04).
- **Pipeline parity (G-211/T-890):** the desktop/container canvas is the surface that shows concept → publish stage/gate/evidence; the canvases are the UI projection of the same pipeline records.

## 5. Validation plan

1. **T-891 — two independent prototypes** (agent-a, agent-b) in `sandbox/aios-ui-recreation-2026-12-31/`; each builds a responsive HTML/CSS/JS recreation from the owner's screenshots with the four numbered canvases, numbered toggles, up to 4 container-connected desktops, DSH UI visual language; renders wide/mid/narrow screenshots and notes; may observe the live app read-only with desktop browser controls.
2. Lead compares both against the owner's screenshots and the current UI (layout hierarchy, canvas model, desktop/container binding, responsive behaviour, DSH look, usability) and presents screenshots + a comparison.
3. Owner picks one or blends; the chosen direction becomes the spec/plan input for T-892 → T-888 (fork UI implementation, `packages/aios/shell`), T-885 (structured container artifact/UI), T-889 (super/child containers, templates), T-890 (pipeline projection), with tests/screenshots and a fresh independent review.
4. No broad framework: start with the two existing sample child containers and the existing Virtual desktops/apps; prototypes are synthetic evidence, not production code.

## 6. Open questions for the prototypes/owner

- **Canvas 4 semantics:** what is the second "Default - Desktop" canvas — a second pinned/pinned-expanded desktop, a dual-desktop view, or an alternate stage for the active desktop? (Prototypes should show a defensible interpretation and say so.)
- **Canvas 1 persistence:** always docked, collapsible rail, or toggleable off entirely? (Owner wants it turn-off-able by number 1.)
- **Desktop-container binding:** one container per desktop (super container = desktop; child containers = apps) vs a desktop showing multiple containers; what exactly is shown as the binding label?
- **Default state:** which canvases are on at first launch (suggested: 1 docked menu, 2 desktop, 3 chat; 4 optional)?
- **Narrow behaviour:** which canvas is primary on mobile (desktop or chat)? How do the numbered toggles present?
- **Pipeline presence:** stage rail vs container panel vs status chips; how much is visible without clutter.

## 7. Sources

- Owner messages 2026-12-31 with screenshots (wide DSH + AI OS Desktop + Will Run Player Mode; wide AI OS Desktop home with Session panel; narrow Virtual desktops view; wide DSH Start panels) — stored as session attachments, not copied here.
- `docs/audits/aios-dsh-ui-fork-merge-2026-12-31/02-aios-current-ui.md` (current app/shell inventory), `05-super-container-manager-existing-ui.md` (Virtual desktops manager), `04-sample-apps-container-fit.md` (Will Run, Just Kidding), `03-diff-and-merge-plan.md` (fork merge plan).
- `<workspace>/spec/desktop-shell-api.json` (`shellExperience.virtualDesktops`, `displayModes`, `homeShell`, `fullCanvasLayout`); `<workspace>/client.js` (`1850-1863`, `1099-1115`, `12966-12967`, `13978-13995`, `14217-14227`).
- Pinned/fork DSH: `packages/client/ui-theme/src/styles/*.css` (`--dsw-*` tokens), `ui-layout`, `ui-chat`, `ui-conversation`, `ui-sidebar`, `ui-session-panel`, `ui-primitives`.

## 8. Structural chat-first lock in DSH (why a desktop needs a shell-level change)

**Owner observation (2026-12-31):** "do you see how Deepseek Harness assumes the primary spot with the chat window so its stuck there, even though someone may want a desktop there." **Verified in the pinned 0.4.0-rc.1 source:**

1. **`main` is reserved to Conversation.** `packages/client/ui-layout/README.md`: "Global panels occupy the root-scoped `main` keyed slot; `conversation` is the reserved key for the Conversation. `ctx.layout.selectPanel(id)` selects a registered panel, and `null` selects the Conversation without changing the current Session." `ui-layout/src/client/index.ts:69-72` declares `main` as `{ kind: 'keyed'; scope: 'root' }` with the reserved `conversation` note; the AppFrame root composes sidebar (264-420 px), main content and right column (`README.md:30`), with `shell.bottom` spanning below (`README.md:38`).
2. **Conversation always occupies it.** `ui-conversation/README.md:121`: "The package occupies the root-scoped `main` key `conversation`." `apply.ts:587-589` registers `{ name: 'main', key: 'conversation' }`. The installed AI OS spec lists `main` with `replaceRisk: "shadows-shipped-ui"` (`spec/desktop-shell-api.json` `nativeSurfaces.slots`), which is exactly why the plugin has to register a competing `main` key (`aios-desktop-native`, order 36, beside `aios-shell-studio` order 34) and then collapse the DSH sidebar (`client.js:13120`) and draw its own full-canvas shell: it is a guest in a chat-first frame.
3. **Chat is the fallback target inside Conversation.** `ui-conversation/README.md:129`: the shell "reads the persisted View preference before rendering when a Session first binds ... activates the registered preferred View or Chat fallback". View selection is persisted preference → registered `chat` → none; "The shell has no implicit fallback target beyond the registered `chat`"; a Chat View is the constant (`UI-CONVERSATION.md` §2: "Chat is `ui-chat` target (the default; Chat fallback) ... Never build a second chat; use Chat target"; view tabs hide when fewer than two Views are available). So even the Conversation shell is a chat surface with extra views, not a canvas host with an optional chat.
4. **Embedded Chat Views do exist.** `packages/client/ui-chat/README.md:173`: "The `conversation.chat.aside` slot holds one Session-level occupant beside the transcript ... Every Chat View occurrence, main or embedded, renders it ...". `ui-session-panel/README.md` describes an "embedded Chat View, such as a side conversation"; UI-CONVERSATION §6 acknowledges embedded Chat Views. The sidechat plugin already embeds a chat view in a tab. So a desktop shell can in principle host DSH's Chat as a canvas rather than reimplementing it — but that is a shell-frame/composition change, not a plugin row added beside the shipped Conversation.
5. **The fork is the place to change the primary surface.** The pure additive story ("AI OS as another `main` key or bundle on stock DSH") leaves chat as the product's center. The desktop-first model requires the AI OS shell to own the primary surface (root/`main` canvas frame) and run Conversation as Canvas 3, with `ui-conversation`/`ui-chat` embedded and all DSH slots (deliverables, attachments, references, Session panel, approvals) intact.

**Consequence for T-888 / T-892 (to add to the Phase 1 spike and the fork plan):**

- `packages/aios/shell` owns the desktop-first canvas frame: docked menu (Canvas 1), Desktop (Canvas 2), Chat (Canvas 3, hosting the DSH Conversation/Chat View), Desktop (Canvas 4), numbered toggles, desktop switcher, per-desktop container binding. It occupies the root/`main` primary surface in the fork composition and boots by default in the `aios` profile; stock web profile remains as upstream.
- **Verify the supported embedded Chat View path first** (how sidechat/ChatView instances are mounted outside the `main` conversation occupant: `conversation.chat.*` Component Factories, `uiConversation.binding(sessionId)` + Chat View registration, right-sidebar chat, etc.). If an embeddable surface is not exposed to another plugin's canvas, make a minimal, recorded **fork-only edit** (in `ui-conversation`/`ui-chat` to expose an embeddable Chat View; `fork-only-edits.json` + upstream request) — do not fall back to the custom ChatThread/ChatComposer stack (K-805 forbids the parallel clone).
- Do **not** patch `ui-layout`'s reserved `conversation` key or `ui-conversation`'s default view unless embedding proves impossible; the AI OS shell taking the primary surface is the smaller, upstream-friendly change. Record which approach is chosen as an owner decision (D-UI-03/D-UI-04/D-UI-11 "shell frame ownership and embeddable chat").
- The T-891 prototypes should show whether the canvas model reads as "desktop is the product, chat is a canvas" at wide, mid and narrow widths; the owner picks/blends before any fork edit.
