# Agent A — "AI OS Desktop — desktop-first concept" (NOTES, recovered by lead)

> The subagent (`ui-recreate-a`) hit the provider quota after finishing the prototype, screenshots and verifier, before writing its notes. The lead reviewed the files and screenshots and wrote this record. Prototype author: `ui-recreate-a`. Files: `index.html`, `styles.css`, `app.js`, `assets/fonts/`, `screenshots/` (11 PNG), `verify.mjs` (headless CDP interaction checks; not copied into repo evidence).

## What was built

A single self-contained, no-network, no-build prototype of the desktop-first AI OS: four numbered canvases, four container-bound workspaces (Personal, Business, Clients, Job), synthetic data only, DSH-style 24px stroke icon sprite and `--dsw`-derived dark palette with AI OS accent gradients.

- **Title:** AI OS Desktop — desktop-first concept (`<title>` in `index.html`).
- **Tokens/look:** adapted from DSH `--dsw-*` dark tokens; AI OS brand accents (amber `Will Run`, violet `Just Kidding`, teal system accents); DSH-style icon set hand-drawn in the sprite; Montserrat webfont (OFL, bundled).
- **State:** `localStorage` key `aios.desktop.prototype.v1`; URL hooks for deterministic screenshots: `?still=1` (freeze entry animation), `off=1,3` (canvas numbers off), `desktop=2` (business desktop), `screen=side` (companion screen), `canvas=chat` (chat focus), `app=just-kidding|will-run|watchdog` (open a child-container window).

## Canvas model as implemented

| Canvas | Label in UI | Behaviour |
|---|---|---|
| 1 | Docked menu | Left navigation: New session, work apps (Desktop, Containers, Project Manager, Watchdog Reviews 1, Chat + Browser, Chat + Canvas, Video Reviewer, Deliverables, Memory), Desktops · Containers (Personal/Business/Clients/Job, each with a super-container id), Sessions, User. At mid width it becomes an icon rail; at narrow it becomes a horizontal dock. Toggleable off via `1`/top chip. |
| 2 | Default – Desktop (Screen 1 – Main) | The hero desktop: workspace strip (Personal/Business/Clients/Job), super-container chip `cnt_personal_4c1a`, featured child-container cards **Will Run** (Publish, LIVE) and **Just Kidding** (Compose), a 6-card child-container grid (Containers, Project Manager, Watchdog Reviews, Chat + Browser, Chat + Canvas, Video Reviewer) each marked "child of Personal", and the concept→compose→review→publish progress chips. Toggleable off via `2`. |
| 3 | Default – Chat | The conversation canvas: workspace-scoped thread (Personal · Session 01 · 2 subagents), pre-seeded synthetic turns about staging Will Run and holding Just Kidding in Compose, a child-container card, quick actions (Summarize, Review status, Compose status), composer with attachment, session chip, Personal chip, mic and send. In default wide view it sits just right of centre; in `canvas=chat` it expands to a centred full canvas. Toggleable off via `3`. |
| 4 | Default – Desktop (Screen 2 – Companion) | A second desktop canvas for the Business super container (`cnt_business_9d2e`): Business workspace strip, featured Just Kidding (Compose) + Will Run (Publish) cards, 6 child-container cards "child of Business". Toggleable off via `4`. |

**Toggles & keys:** top-right `CANVASES` chip row (1 Docked menu / 2 Default – Desktop / 3 Default – Chat / 4 Default – Desktop) toggles each canvas; keyboard `1`–`4` toggles canvases; `[` and `]` switch workspace/desktop; `Escape` returns to the desktop; status footer says "4 canvases on · 2 desktop screens · all containers active" and lists key hints. Clicking an app tile opens the child-container window (Will Run game window, Just Kidding, Watchdog Reviews) in place.

**Desktop/container semantics:** the desktop *is* the super container (`cnt_personal_*`, `cnt_business_*`); apps are child containers ("child of Personal") with per-card stage chips and an Open child container action; switching desktops swaps the workspace scope of the desktop, chat and child-container set. The fourth canvas is treated as the companion/second desktop screen (Screen 2 = Business) alongside Screen 1 (Personal) — a defensible reading of "Canvas 4 Default – Desktop".

## Strengths

1. **Product-grade desktop feel:** the two side-by-side desktop screens (Personal main + Business companion) with strong, distinct game cards show the desktop — not chat — as the product's centre. The chat sits as a peer canvas between them.
2. **Container identity is everywhere and legible:** "Super container cnt_…" chip, "child of Personal/Business" under every app, per-card Publish/Compose/LIVE badges, and the concept→compose→review→publish chips.
3. **Toggles are obvious and playful:** the `CANVASES` chips look like window controls; turning 1 and 3 off yields a clean two-desktop "focus" view; the footer explains the state; the layout reflows without overflow (verified at 1600, 1100 and 390).
4. **Branded game cards** for Will Run and Just Kidding make the sample child containers feel like real products, not list rows.

## Weaknesses / what to improve

- **Chat canvas is the thinnest surface at wide:** it is a conventional thread without the DSH Session panel (Environment/Outputs/Subagents/Sources/Shared tasks/Computer use). In the target implementation Canvas 3 must host DSH `ui-conversation`/`ui-chat` and the Session panel, not a custom thread.
- **Fourth canvas semantics:** it reads as "companion desktop of the same account" (Personal + Business) with no explicit label of whether Canvas 4 is a paired desktop, an expanded second workspace, or a general default desktop. Needs owner confirmation (T-892 open question).
- **Custom chrome:** the prototype re-draws the top bar, app cards and chat; in the real fork these must be mounted from DSH components/tokens (T-886 parity gate); the prototype is a visual proposal, not the implementation.
- **Persistence edge case:** `verify.mjs` reports **54 passed, 1 failed** — "reload restores open window + chosen review option on Business (Screen 2)". Everything else passes (wide, mid 1100, narrow 390, toggles 1–4, workspace switch, app window open, chat send, review choice, no horizontal overflow). The failure is a prototype reload-ordering bug, not a design flaw; it is honestly recorded here.

## Comparison against the owner's screenshots

The owner's wide screenshots show DSH's three-pane chat app (left the DSH desktop app chat, centre AI OS Desktop Native, right AI OS Desktop sidecar) with the Virtual desktops view as the current manager. Agent A keeps the dark DSH-like surfaces and desktop-as-app feel but removes the chat-first centre: the desktop owns the middle, chat becomes one numbered canvas, and the Business desktop is shown beside the Personal one. It also replaces the "User 1 / 0 open windows" empty Virtual desktops cards with populated super-container desktop canvases that carry the workspace purpose (Personal, Business, Clients, Job).

## Screenshots (in `screenshots/`)

`wide-default.png` (4 canvases on, 1600×1000), `wide-two-desktops.png` (canvases 1 & 3 off → two desktop screens), `wide-desktop-chat.png` (canvases 1 & 4 off), `wide-chat-canvas.png` (chat focus), `wide-business-focus.png`, `wide-will-run-window.png`, `wide-watchdog-window.png`, `mid-1100.png`, `mid-1100-screen2.png`, `mobile-390.png`, `mobile-chat-390.png`. All rendered with headless Chrome via CDP at exact viewport sizes (`render-screenshots.mjs`, not copied into evidence).
