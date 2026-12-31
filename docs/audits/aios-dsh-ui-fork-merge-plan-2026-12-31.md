# Plan — merge AI OS into the forked DeepSeek UI repo

> **OWNER CORRECTION 2026-12-31 (overrides any design reading of this plan):** "Those prototypes looked dark, they did not look familiar to people, they did not promote apps and super containers. My desktop UI is not the problem. I did not even ask for a design. I asked for you to tie the components into my UI." The existing AI OS Desktop UI is the product and is **not redesigned**; the prototypes (T-891) are rejected; design work (T-892) is parked and the mirror prototype (T-894) is superseded. The active work is **T-895 integration-only**: tie DSH UI components into the existing AI OS UI using AI OS tokens (see `aios-dsh-ui-fork-merge-2026-12-31/09-integration-not-design.md`, gates I0–I5). The fork/package/layout sections below remain the packaging plan subject to this correction; no new visual language or canvas redesign is approved.

**Record:** `aios-dsh-ui-fork-merge-plan-2026-12-31` · **Project:** P-22 · **Goal:** G-210 · **Task:** T-887 · **Date:** 2026-12-31
**Status:** Plan for owner decision. Research/evidence only; no production code, spec, plan or fork change has been made. Implementation is T-888; companion goals/tasks: G-211/T-890 (concept-to-publishing pipeline parity), T-889 (container as reusable shell: super/child containers, base + scaffold, domain templates), T-885 (structured Container artifact), T-886 (DSH component parity register + reuse/drift gate), T-884 (app-aware chat).
**Detail and citations:** [`aios-dsh-ui-fork-merge-2026-12-31/03-diff-and-merge-plan.md`](aios-dsh-ui-fork-merge-2026-12-31/03-diff-and-merge-plan.md). Extracted evidence: [`01-dsh-shell-components.md`](aios-dsh-ui-fork-merge-2026-12-31/01-dsh-shell-components.md), [`02-aios-current-ui.md`](aios-dsh-ui-fork-merge-2026-12-31/02-aios-current-ui.md), [`04-sample-apps-container-fit.md`](aios-dsh-ui-fork-merge-2026-12-31/04-sample-apps-container-fit.md), [`05-super-container-manager-existing-ui.md`](aios-dsh-ui-fork-merge-2026-12-31/05-super-container-manager-existing-ui.md), and the JSON inventories in that folder.

## 1. Owner direction this plan answers

1. **Merge directive (2026-12-31):** "Deepseek has a shell and UI components, we should extract the library and components and then modify the features to map to the capabilities of the current UI we have and then diff the components to determine a plan to merge the AI OS into the forked Deepseek UI repo."
2. **Strategic direction (2026-12-31):** "The number one issue in the industry is that the UI has to be connected to a pipeline that has parity from concept to publishing ... The container serves as a re-usable shell for the apps on the platform, so the desktop is a super container and the apps are a child container. Apps are built on a base with the scaffold, but the container artifact changes. The agents then can create the app canvas and behaviors without worrying about what to use and where to find it. We can build containers for games, spreadsheets, documents, calendars, email, etc. Cloudflare has their workers SDK which mapped out a lot of these, but DSH also has their plugin library. ... The containers are the key component and the UI is the scaffolding and building blocks., plugins are the templates."
3. **Structure already exists (2026-12-31):** the super-container manager is already in the UI (the Virtual desktops view plus the desktop/window manager); two sample apps can go into containers now — **Will Run** (installed desktop plugin, game + Lesson 1) and **Just Kidding v10** (two games in one + developer-edition learning guide). "We do not have to look very far for what we need, which saves us a lot of time and energy."

So this is **not a broad framework build**: extract the DSH shell/UI building blocks, reuse them through documented extension points, and put AI OS into the fork as the product shell over containers (desktop = super container, apps = child containers), templates and the concept→publish pipeline.

## 2. What is true today (extracted, verified)

### Target and base
- **Fork (merge target):** `Glaude-Gode-Harness/deepseek-harness`, master `c66d0951286d8351e85186dc50d660ae2703ba4c`, version **0.4.1-alpha.1**, currently identical to upstream with 0 custom commits (T-861). The pinned/installed base **`a27af8b2` (0.4.0-rc.1)** exists in fork history.
- **Current AI OS UI:** `@local/dsh-aios-desktop-native` (`client.js` 15,256 lines / 959,771 B; `index.js` 4,218 lines / 218,767 B) plus the separate `@local/dsh-aios-shell-studio` plugin (Clear Voice/Developer Lab/Marketplace; 677 KB bundle).

### Extracted DSH shell/UI library (pin → fork)
- **84 client packages, 6 apps (`web`, `desktop`, `desktop-host`, `cli`, `desktop-publisher`, `plugin-market-generator`), 7 bundles, 6 extensions, 12 host UI packages.** All 115 package versions move `0.4.0-rc.1 → 0.4.1-alpha.1`; 0 package dirs added/removed.
- **163 slots** at fork (161 at pin; keyed 36, single 55, list 63, hoc 4, chain 5; root 77, session 81, session-maybe 5). Two added: `permission.confirmation.content`, `tool.call.annotation`; four changed; none removed.
- **Design system:** 470 `--dsw-*` token names in 8 `ui-theme` stylesheets; 127 `ui-primitives` runtime exports; 251 icon symbols; 8 locales × 82 packages; one custom element (`dsh-device-pairing`).
- **Composition:** `apps/web` = Vite entry over `@deepseek-ai/dsh-client-web` boot kernel; `packages/bundle/web-app/cordis.patch.yml` + `presets/*.patch.yml` = browser roster (123 → 124) and host rows; plugins contribute only through typed slots/registries/services and theme variables (dynamic plugins cannot import `ui-primitives`).
- **Key seams:** `ui-conversation` (occupies `main` key `conversation`; header, composer, view targets, chain takeovers); `ui-chat` (`conversation.chat.node` 19 occupants, `.turnTail` 4, `.aside` Session panel); `ui-layout` (`main` keyed, `sidebar`, `rightbar`, `shell.bottom`, `shell.leading`, `shell.overlay`); `ui-session-panel` + `ui-subagent` / `ui-jobs` / `ui-agent-team` (Session panel sections + `sessionPanelActivities`); `ui-deliverables` (`turnTail`, `changes-review`); `ui-attachment`, `ui-reference`; `ui-sidebar-right` tabs; `ui-permission-presets`, `ui-approval`, `ui-user-questions`.

### Fork delta (pin `a27af8b2` → fork `c66d095`)
- **6,486 → 6,932 files; 453 added / 7 removed / 946 changed; UI-surface code LOC 778,495 → 793,266.** Shape identical, content moved.
- **Highest-impact changes:** `cordis` preset removed (5 → 4 presets; default `standard → ptc`; patch order changed; `web-app` +`dsh-tool-cua` +`dsh-deepseek-account-notifications`); `ui-sidebar-documentpreview` refactor (58 files, `TextBody` removed, new `typert-protocol` dep); `ui-chat` (34 files) and `ui-conversation` (24 files) alpha churn; new `PermissionConfirmationHost` + `DisclosureAccessory` + chat failure-copy + installation-directory dialog; `ui-agent-preset` mode/preset changes; browser roster 123 → 124; host 41 files.
- **Stable:** `apps/web` source, `ui-layout` slot set, `ui-deliverables` registrations, `ui-slots`. **Consequence:** base choice is a real decision; the fork merge must not treat the 0.4.1-alpha.1 delta as noise.

### Current AI OS UI capability
- **14 apps** = 13 built-in (`open-chat` overlay, `chat-browser`, `chat-canvas`, `project-manager`, `container`, `memory`, `watchdog`, `api`, `design`, `deliverables`, `video-reviewer`, `profile`, `platform-accounts`) + `starter-app`; plus examples `hello-desktop-app`, `pulsegrid`, `will-run`. Spec lists 12 and omits `platform-accounts`.
- **Custom chat stack** (`ChatThread`, `ChatComposer`, `ChatSurface`, 296-line markdown parser) over native DSH session transport; **no DSH slots rendered inside AI OS chat** (`renderSlot` absent) so `ui-deliverables`, `ui-attachment`, `ui-reference`, approvals never show.
- **Already native:** `sidebar.panellist` + `main`; `sidebarRightTabs` / `sidebar.right.pane.tab`; `ctx.locale`, `ctx.layout`, `ctx.uiWorkspace`, `ctx.sessions`, `ctx.sidebarRight`, `ctx.uiConversation.binding`, `ctx.workspaces`, `ctx.remote.speech`; `dshDesktop.browser`; Host `webServer`, `connection.fetch`, `tools.register`, `tools.guard`, `mcpManager`, `storageDomain`, `credentials.describe`, `workspaceRegistry`.
- **Two live AI OS shells:** `aios-desktop-native` (order 36) and `aios-shell-studio` (order 34) both register `main`; only cross-link is TTS `/aios-shell/api/tts`.
- **AI OS uniquely owns:** desktop shell + virtual desktops + window manager + Player Mode; `aiosDesktopApps` registry; Watchdog domain (device security, vault, connections, permissions, approvals); review artifacts ledger + Video Reviewer; first-class Containers; local profile/onboarding/roles/groups/FrontDoor; AI OS design tokens/presets/icons; voice layer (PTT, `VOICE_MODE`, TTS, commands); policy decision cards; Host data layer (8 connection routes + 4 web routes, 7 storage domains, 4 tools, 2 loopback MCP servers, 2 guards).
- **Feature map (33 rows):** retire-aios-duplicate 7 · reuse-dsh 8 · adapt-via-slot 5 · aios-extension 13 · gap 0. Top retirements: custom chat thread/composer/markdown, Trajectory/Statistics/Reasoning panels, duplicate capture stack, orphan `NativeActionsApp`, informational Deliverables app. Top reuses: `ui-chat`/`ui-conversation`, `ui-deliverables`, `ui-attachment`, `ui-reference`, `ui-session-panel` outputs/sources/subagents, Project Manager goals via `ui-goal`/Timeline, shortcuts, locale, sidecar tabs.

### The super-container manager already exists
- **Virtual desktops view** (`shellExperience.displayModes` includes `desktops`): cards per desktop, active state, open-window count, `Open {name}`, `+ Add desktop`, remove (refused while windows are open). `desktops` state starts `['desktop-1']`; each window carries `desktopId`; `maxDesktops` from plan (Free 1, Paid 4); labels from `account.desktops[i].name` ("User 1").
- **Developer Mode / Player Mode** (`aios.workmode.v1`) is the shell; full-canvas apps hide the desktop topbar/strip and use the app title bar; Player Mode opens the game-first stage with Play/Learn/Build/users/share/chat.
- **Gap:** the desktop is UI state, not a recorded super-container artifact; windows are untyped child containers; no template selection; no pipeline state on the manager; spec says add/switch is not persisted beyond the account default list in this slice. **Extend this manager; do not build another.**

### Two ready child-container samples
- **Will Run** — `<workspace>/examples/will-run`; installed `@local/dsh-will-run` 1.0.0 (MIT); 28 files / 25.44 MiB; DSH plugin (`cordis.patch.yml` row, Host `/aios-will-run/shop`, embedded game + Lesson 1, sandboxed iframes, Player Mode `player: true`, local leaderboard/shop); **20/20 tests pass**; not deployed; audience/brand + audio provenance open.
- **Just Kidding v10** — `<downloads>/Just-Kidding-v10-Source.zip`; 77 files / 21.63 MiB; static `dist/` site combining **Paperboy Las Vegas + Jump Zone** + lobby + item shop + local leaderboard + **START-HERE developer-edition learning guide** ("Keanu's first game mod"); 103 tests / **103 pass**; no server/account/network; fonts with licence files, audio/three.js provenance to register.
- **Common pattern:** game payload + build/test source + educational learning layer + asset/licence manifest + local persistence → a child container whose artifact differs only in the delta fields. **First domain type:** `games + learning`, two template variants: `learning-game-plugin` (Will Run) and `learning-game-static` (Just Kidding). See `04-sample-apps-container-fit.md`.

## 3. Recommendation

1. **Base:** create fork branch **`aios/ui-merge` from `a27af8b2` (0.4.0-rc.1)** — matches the installed/running base and the T-862 owner-directed target pin — and run the §2 fork delta as a separate gated **base-upgrade spike to fork master `c66d095` (0.4.1-alpha.1)**. If the owner decides the fork ships only on fork master, start from `c66d095` instead (then AI OS must be ported to the alpha deltas and the runtime moved to 0.4.1-alpha.1). The clean-mirror overlay (T-861) is superseded by the owner's merge direction.
2. **Repo structure:** fork-only additive packages — `packages/aios/{core,shell,apps,ui-kit,scaffold,parity,pipeline}` + `packages/bundle/aios` (or `aios-web-app`) bundle patch/profile. Keep `packages/client/*`, `packages/host/*`, `apps/web`, `apps/desktop`, `packages/bundle/web-app`, `packages/bundle/base` untouched; any unavoidable base edit goes in a recorded `fork-only-edits.json` and upstream request. No copies of DSH components into AI OS.
3. **Canonical shell:** `@local/dsh-aios-desktop-native` becomes the fork's AI OS shell in `packages/aios/shell` + `apps/*`; `@local/dsh-aios-shell-studio` is legacy/external (or later ported as apps); resolve the TTS cross-link.
4. **UI is scaffolding and building blocks:** adopt DSH `ui-conversation`/`ui-chat`/`ui-deliverables`/`ui-attachment`/`ui-reference`/`ui-session-panel`/`ui-subagent`/`ui-jobs`/`ui-agent-team`/`ui-theme`/`ui-primitives`/`ui-sidebar-right` through slots/registries; retire AI OS duplicates; bridge `--aios-*` tokens from `--dsw-*` with `ui-theme` owning appearance; keep AI OS's unique outer shell (desktop, virtual desktops, WM, Player Mode, Watchdog, reviews, Containers, profile/accounts, voice, policy cards).
5. **Containers are the key component:** desktop = **super container** (one virtual desktop; the Virtual desktops view is its manager); apps = **child containers** built on base + scaffold; **plugins = templates**. Start with the two ready samples (`will-run`, `just-kidding`) as the first child containers/templates, then generalise to games, spreadsheets, documents, calendars, email using the DSH plugin library + Cloudflare Workers SDK (`repos/workers-sdk`, `repos/containers-demos`) as template sources.
6. **Pipeline parity (G-211/T-890):** wire the desktop super-container card, child-container canvas, chat intake, Watchdog Reviews, Containers artifact, governance graph and publish receipts to one concept → plan → container/app → build → review → publish contract; add parity checks; prove it with one real E2E run (recommend **Will Run** first, Just Kidding second).
7. **Sequence:** T-886 parity register/gate → this plan accepted + decisions → Phase 1 fork baseline → Phase 2 port Host/shell → Phase 3 adopt DSH chat/session/deliverables/attachments → Phase 4 theme/primitives/frame → Phase 5 containers/templates (starting with the two samples) → Phase 6 pipeline parity → Phase 7 base upgrade/release/retirement. Every phase: gates + fresh independent completed-work review.

## 4. Target layout (fork branch `aios/ui-merge`)

```
<fork>
  packages/aios/
    core/        Host half split from index.js (routes, storage domains, tools, guards, MCP, resource gate,
                 reviews, containers, profiles/accounts, watchdog, video reviewer)
    shell/       desktop shell, Virtual desktops = super-container manager, window manager, app dock, orb,
                 Player Mode, footer, user menu, admin drawer, aiosDesktopApps registry
    apps/        child-container app packages (watchdog, containers, project-manager, memory, video-reviewer,
                 profile, platform-accounts, api-specs, starter-app, will-run, just-kidding, ...)
    ui-kit/      scaffold UI: --aios-* bridged from --dsw-*, presets/ergonomics, icons/orb, AI OS components
    scaffold/    base container + scaffold (T-889): app manifest, template catalogue, registration recipes,
                 capability catalogue, base/scaffold digest, template variants (learning-game-plugin,
                 learning-game-static, spreadsheet, document, calendar, email ...)
    parity/      T-886 parity register + reuse/drift gate
    pipeline/    T-890 pipeline contract + stage/gate/evidence projections
  packages/bundle/aios/   fork-only bundle patch + profile (AI OS rows after web-app rows; default aios profile)
  packages/client/*, packages/host/*, apps/*, packages/bundle/web-app: UNTOUCHED upstream
```

- **Super container:** one virtual desktop instance; manager = existing Virtual desktops view + window manager (extended with artifact/state/pipeline cards, template-first "add app"; `Add desktop` = provision super container from base + scaffold; remove blocked while children open).
- **Child container:** one window/app on a desktop; artifact records `appId`, `containerType: "child"`, `parentContainerId` (desktop), `domain`, `templateId/version`, `roots`, `routes`, `capabilities`, `connections`, `persistenceKeys`, `lessons`, `tests`, `gates`, `publishState`, `ownerDecisions`, `revision/digest`.
- **Templates:** `learning-game-plugin` (Will Run), `learning-game-static` (Just Kidding), then spreadsheet/document/calendar/email templates from Cloudflare Workers SDK fixtures/templates and DSH plugin/bundle patterns.

## 5. Phases and exit criteria

| Phase | Work | Exit criteria |
|---|---|---|
| **0 Decisions** | Owner accepts this plan + D-UI-01..10; T-886 parity register/gate built; decision docs; fork branch created at accepted base | Signed decisions; T-886 register exists; branch created |
| **1 Fork baseline** | Build stock fork at base; add empty `packages/aios/*` + bundle patch/profile; minimal AI OS panel boots; compatibility spike of 15 native seams; base-upgrade spike to `c66d095` | Stock fork builds; AI OS skeleton boots; delta conflicts listed; parity register bound; gates/tests pass |
| **2 Port Host + shell** | Split `index.js` and `client.js` into `core`/`shell`/`apps`/`ui-kit`; keep behavior, routes, guards, storage, tools, MCP; keep Default/Player modes | 14 apps/windows work in fork build; AI OS tests ported green; behavior screenshots; parity register complete |
| **3 Adopt DSH conversation** | Replace custom chat with `ui-conversation`/`ui-chat`; register views (browser, canvas, container, trajectory); mount `ui-deliverables`, `ui-attachment`, `ui-reference`, Session panel sections/activities, approvals/questions; policy cards as chat nodes; retire duplicates | No custom chat/composer/transcript; DSH deliverables/attachments/references/subagents render in AI OS; screenshots + tests |
| **4 Theme + frame** | `ui-theme` owns light/dark/fonts; bridge `--aios-*`; adopt `ui-primitives`; one appearance control; stop collapsing native sidebar; reconcile footer/user menu/admin drawer; fix spec/DEVELOPER_API drift | Consistent theme; drift fixed; visual evidence light/dark; no duplicate appearance controls |
| **5 Containers + templates** | Extend Virtual desktops as super-container manager; typed child containers; base + scaffold; **containerise Will Run + Just Kidding first**; then domain templates (spreadsheets, documents, calendars, email); project/app/template-first creation; overlay controls | Super/child artifact schema + revisions; both samples instantiated as child containers; template catalogue; per-type capabilities/connections/gates; tests + screenshots |
| **6 Pipeline parity** | Stage-gate-evidence matrix; pipeline rail on super card + child canvas; chat as structured intake; review artifacts, container artifact, governance graph links; publish receipts; parity gate | T-890 acceptance; one real concept→publish E2E (Will Run first); parity checks in `npm run check`; evidence |
| **7 Base upgrade + release** | If approved: merge/rebase onto fork master `c66d095`, resolve preset/documentpreview/chat/permission deltas; cut release; move installed profile to fork build; retire/wrap standalone plugin; decide AI-OS-SHELL legacy | Fork build runs AI OS as product surface; parity/drift green; release evidence; fresh independent review; owner acceptance |

## 6. Owner decisions required

| ID | Decision | Recommendation |
|---|---|---|
| D-UI-01 | Base commit for the fork branch: `a27af8b2` (0.4.0-rc.1) or `c66d095` (0.4.1-alpha.1) | `a27af8b2` first, base-upgrade spike as separate gate |
| D-UI-02 | Which AI OS shell is canonical? | `@local/dsh-aios-desktop-native`; AI-OS-SHELL legacy/external |
| D-UI-03 | Fork posture: clean mirror (T-861) vs maintained AI OS fork | Maintained fork under owner's merge direction; base packages untouched; fork-only `packages/aios/*`; record supersession |
| D-UI-04 | Does the fork ship AI OS as the default profile/surface, or as an added bundle/profile on stock fork? | Default `aios` profile, stock web profile retained |
| D-UI-05 | Themming: `ui-theme` owns appearance with AI OS presets as theme layer, or keep separate palettes? | `ui-theme` owns light/dark/fonts; bridge `--aios-*`; one Light/Dark control |
| D-UI-06 | Approve the 33-row feature map decisions (retire 7 / reuse 8 / adapt 5 / aios-extension 13) | Approve as merge contract |
| D-UI-07 | Licensing/ownership before fork push/publish (UNLICENSED AI-OS-SHELL, watchdog-admin, race-team-memory; mcp-supabase; `@local` scopes; game art/audio/fonts in Will Run & Just Kidding) | Resolve before publishing the fork; register per-template licences |
| D-UI-08 | Base upgrade to 0.4.1-alpha.1 and its new features (permission modal, tool annotation, preset default `ptc`, account notifications) | Approve after Phase 1 compatibility report |
| D-UI-09 | First E2E pipeline concept + first child containers | **Will Run** first (installed plugin), **Just Kidding** second (static bundle); then other domains |
| D-UI-10 | Policy items POL-001/002/006/007 (retention, personal data, outreach consent, icon/screenshot licensing) | Owner/counsel decision; existing four `.webp` screenshots remain open |

## 7. Risks (top)

- **Base mismatch** (alpha fork master vs installed pin; 946 changed/453 added UI files) → Option A + separate base-upgrade gate + parity gate on running vs pin.
- **Fork preset/default breakage** (`cordis` preset removed; default `standard→ptc`) → own registry row/preset in AIOS bundle; test on chosen base.
- **Document-preview refactor** (`TextBody` removed) and **chat/conversation alpha churn** → target fork registry/contracts; no base file forks; slot-catalog parity check.
- **Two chat stacks / slot blindness** → Phase 3 replaces custom chat; verify DSH deliverables/attachments/references/subagents render; no parallel chat.
- **Two shells + TTS cross-link** → canonical desktop-native; legacy shell decision; replace TTS.
- **Design-system duplication** (`--aios-*` vs `--dsw-*`) → theme bridge; one owner.
- **960 KB client + 219 KB host big-bang** → split into modules with behavior-preserving tests.
- **Host route/storage/tool/MCP parity** → port by domain, contract tests, guards intact.
- **Licensing/local bundles** (AI-OS-SHELL UNLICENSED etc.) → owner/legal before publish.
- **Policy/evidence debt** → do not ship new screenshots/personal data without decision; keep POL items open.
- **Review discipline** → any code change after `e453a00` makes the `d4bf299` pass stale; each phase gets a fresh independent review.

## 8. Acceptance for this plan

- Owner accepts the base, fork posture, canonical shell, target layout, feature map, first two child containers and the phase order (the D-UI decisions above).
- Evidence of record: `docs/audits/aios-dsh-ui-fork-merge-2026-12-31/` (01-05 + JSON inventories) and this plan; existing pass at `d4bf299` / `e453a00` remains valid because only `docs/audits/` evidence and review acknowledgements change.
- Next deliverables after acceptance: T-886 parity register + reuse/drift gate; T-888 Phase 1 fork baseline; T-890 pipeline contract; T-889 template catalogue with Will Run and Just Kidding as the first two entries; T-885 structured artifact using the sample delta fields.
