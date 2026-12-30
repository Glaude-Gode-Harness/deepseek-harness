# Decision record — Open Chat is a full-height side overlay; one reusable chat component at every chat container

**Decision ID:** DEC-2026-12-29-02
**Recorded:** 2026-12-29 (America/Los_Angeles; 2026-12-30 UTC)
**Authority:** owner direction, 2026-12-29 18:28–18:43 PT:
> "you have to fix all of the chat containers. I thought you had them in a component. Are you really building every single chat container by hands? … Make a re-suable chat component and fix and test all the spots its located."
> "you dont need the chat in the center footer. You are the one that did that. An overlay that is 100% H on the left or right side is what I would have done."
> Overlay side: "it depends on the page. That's page preference not a decision. Dont cover the main words." Open Chat: "Open Chat opens the full-height overlay."
**Related work:** P-27 / G-174 / T-851; `docs/updates/2026-12-29-P-27-03.json` U-15 / `GATE-CHAT-CONTAINERS`.
**Kind:** display/architecture decision (where the chat lives and that every chat container is the same component), not a data decision.

## Decision

1. **Open Chat is a full-height side overlay, not a floating desktop window.**
   - Opened from the Open Chat home tile, the footer's Chat launcher, the user Menu → Open Chat, the voice command `open chat`, the Chat agents handoff, and `openApp('open-chat')` / `openWindow('open-chat')`.
   - Docked **left or right** of the desktop stage, **100 % height** (top to bottom above the footer), containing the brand header (icon + title, the **Chat / Trajectory / Statistics / Reasoning / Container** pills, a dock-side toggle and close), the content for the selected view (Chat = the chat thread + the composer at the bottom of the overlay), and the bottom composer.
   - It performs the same job the Open Chat window did (chat + Trajectory + Statistics + Reasoning + Container), in a full-height side overlay instead of a window.
2. **The overlay side is a page preference, not a fixed design decision.** It is persisted and switchable by the user (a dock-left/dock-right toggle in the overlay header); a different page may use a different side. The overlay **never covers the main words**: when open, the desktop/app content shifts/resizes to make room for it (the same principle as the docked Voice chat panel push), on both sides, including maximized windows and the sidecar desktop; the Voice chat panel and the chat overlay are offset so they do not overlap.
3. **No chat input in the shell footer.** The center-footer composer introduced earlier was our own over-build and is removed. The footer goes back to a slim bar: empty left spacer (no bottom-left Admin/Chat/Memory/Watchdog icons), a compact **Chat launcher** in the centre (the Open Chat icon + label; toggles the overlay; replaces the old Hold-to-Speak centre button), and Light/Dark, Menu and the user chip on the right. The big small-DeepSeek-style composer lives at the bottom of the chat container (the overlay for Open Chat, and each chat pane for its own conversation).
4. **One reusable chat component at every chat container.** The chat is built from one reusable `ChatSurface` (session binding/retain, messages, transcript rows, empty/loading/running/error states, decision cards, prompt/stop handling) plus one reusable `ChatComposer` (the large native-DeepSeek-style card: auto-growing textarea, image attach + preview, session select, New conversation, mic, Stop/Send) and one transcript renderer (`ChatThread`). Every spot renders those components — no hand-built chat containers, message loops or composers per spot:
   - Open Chat overlay;
   - Chat + Browser split pane;
   - Chat + Canvas split pane;
   - every content-split window (project-manager, video-reviewer, profile, platform-accounts, memory, watchdog, api, design, deliverables, starter-app, registered window apps and pinned game chats);
   - Player-mode chat panel;
   - Voice chat side panel (compact thread, no composer — voice uses speech);
   - the right-sidebar sidecar desktop (same `Desktop` component).
   Each developer chat container has exactly one composer (the reusable `ChatComposer`), so there is no duplicated input; the Voice compact panel keeps its slim voice header (session select + mute/speak/minimize/close).
5. **Browser screenshot → chat attachment** stays in the Browser chat container: the capture attaches to that container's `ChatComposer` preview and is sent with the prompt. The docs-repo pin reminder stays in `submitText` for every chat container. Player Mode (which has no footer) uses the same `ChatSurface` + `ChatComposer` inside its chat panel.

## Why

- **Why an overlay:** the owner's design sense for a chat surface is a 100 %-height side overlay (docked left or right), not a central footer box. It gives the conversation full vertical room, keeps the desktop/app visible beside it, and removes the "boxes around boxes" footer look.
- **Why a page preference:** which side is better depends on the page (what companion content is beside the chat, whether the Voice panel is open, the sidecar width). It is therefore a user page preference with a toggle, not a hardcoded layout decision.
- **Why shift, not cover:** "Don't cover the main words" — an overlay that sits on top of the content hides what the user is reading. The overlay pushes/insets the content so both remain readable; the Voice chat panel already worked this way.
- **Why one reusable component:** there were seven hand-built chat render sites and two composer implementations (pane composer + shell footer composer), which is how Canvas/Browser/content-split panes ended up with a second, divergent chat input. One `ChatSurface` + `ChatComposer` + one transcript renderer makes every spot consistent and testable; the DSH native conversation composer slot (`conversation.composer.bar`) is owned by DSH's own conversation panel and cannot be mounted from our panel, so the reusable component is ours while it reuses DSH's chat runtime (session binding, `session.prompt`/`cancel`, conversation targets).

## What was removed / superseded

- The taller footer dock, center composer card, footer draft/image/session/prompt/stop state, `footerPrompt`/`footerStop`/active-surface footer routing (the composer now lives in each chat container; no footer input exists to route).
- Open Chat as a floating desktop window, its window header `is-open-chat` styling, and the `open-chat` entry in the windows map/renderer.
- The per-pane hand-built chat rows/composer JSX and duplicate `aiosn-chat-session` DOM ids (one reusable component; unique ids per surface or labelled refs).

## Consequences and limits

- Every chat container now owns its own conversation composer; there is no shell-level chat input. The footer's Chat launcher only opens/closes the Open Chat overlay.
- Overlay width is bounded and the content shifts; on narrow surfaces (≤~1024px, sidecar) the shift is accounted for in CSS (overlay width min(100%, …); content inset adjusts) — tested at desktop widths and sidecar.
- No route, storage schema, project-office payload or session record changes; this is display/architecture only.
- This decision covers the chat container placement, the reusable chat component, the slim footer Chat launcher, and the Open Chat overlay. Reasoning-tab content (DEC-2026-12-29-01), Container cleanup, and the Open Chat icon remain as decided.
