# 03 — Component diff and merge plan: AI OS into the forked DeepSeek UI repo

**Audit:** `aios-dsh-ui-fork-merge-2026-12-31` · **Task:** T-887 (`G-210`) · **Date:** 2026-12-31
**Status:** Research/planning evidence. Not an owner decision, not a plan approval, not an authorization to modify the fork. Companion to [`01-dsh-shell-components.md`](01-dsh-shell-components.md), [`02-aios-current-ui.md`](02-aios-current-ui.md), [`dsh-ui-inventory.json`](dsh-ui-inventory.json), [`dsh-fork-diff.json`](dsh-fork-diff.json), [`aios-current-ui-capabilities.json`](aios-current-ui-capabilities.json).
**Owner-facing plan:** [`../aios-dsh-ui-fork-merge-plan-2026-12-31.md`](../aios-dsh-ui-fork-merge-plan-2026-12-31.md)

**Owner directions recorded in this plan**
- 2026-12-31 (merge): "Deepseek has a shell and UI components, we should extract the library and components and then modify the features to map to the capabilities of the current UI we have and then diff the components to determine a plan to merge the AI OS into the forked Deepseek UI repo."
- 2026-12-31 (direction): "The number one issue in the industry is that the UI has to be connected to a pipeline that has parity from concept to publishing and if you do that, people will produce outcomes and software will become very cheap. I want that, ChatGPT does not. The container serves as a re-usable shell for the apps on the platform, so the desktop is a super container and the apps are a child container. Apps are built on a base with the scaffold, but the container artifact changes. The agents then can create the app canvas and behaviors without worrying about what to use and where to find it. We can build containers for games, spreadsheets, documents, calendars, email, etc. Cloudflare has their workers SDK which mapped out a lot of these, but DSH also has their plugin library. So if you wanted to know the direction, that's it. The containers are the key component and the UI is the scaffolding and building blocks., plugins are the templates."

**Sources (placeholders; no absolute host paths):** `<pin>` = pinned DSH 0.4.0-rc.1 at `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`; `<fork>` = `Glaude-Gode-Harness/deepseek-harness` at `c66d0951286d8351e85186dc50d660ae2703ba4c` (root 0.4.1-alpha.1, identical to upstream, 0 custom commits per T-861); `<workspace>` = current AI OS Desktop plugin (`@local/dsh-aios-desktop-native`, `master` @ `e453a00`); `<ai-os-shell>` = separate `@local/dsh-aios-shell-studio` plugin; `<ai-os-bundle>` = platform planning bundle (APP-UI-CONTRACT, UI-CONVERSATION, DELIVERABLES, PINNED-CAPABILITIES, capabilities/pins.json, repos/workers-sdk, repos/containers-demos).

---

## 1. What was extracted

### 1.1 DSH shell and UI component library (pin and fork)

| Scope | Packages | Files pin → fork | Code LOC | Added / removed / changed |
|---|---|---|---|---|
| `packages/client` | 84 → 84 | 3,963 → 3,975 | 513,807 → 519,334 | 15 / 3 / 586 |
| `apps` | 6 → 6 | 1,931 → 2,366 | 193,996 → 202,507 | 437 / 2 / 208 |
| `packages/bundle` | 7 → 7 | 137 → 136 | 6,027 → 6,527 | 1 / 2 / 46 |
| `packages/extensions` | 6 → 6 | 184 → 184 | 43,495 → 43,728 | 0 / 0 / 65 |
| `packages/host` | 12 → 12 | 271 → 271 | 21,170 → 21,170 | 0 / 0 / 41 |
| **Total** | **115 → 115** | **6,486 → 6,932** | **778,495 → 793,266** | **453 / 7 / 946** |

- **It is a plugin-composed browser shell, not one UI package.** `apps/web` is the Vite entry over the `@deepseek-ai/dsh-client-web` boot kernel (`PLATFORM_MODULES` shared module table). `packages/bundle/web-app/cordis.patch.yml` is the web patch layer; its `dsh.client` rows are the browser roster (123 at pin → 124 at fork) scanned into `window.__DSH_BOOT__`. Presets live in `packages/bundle/web-app/presets/*.patch.yml`. [01 §1-2]
- **Shell layers:** `ui-renderer` owns the `root` slot; `ui-layout` registers `root` and declares `main` (keyed; `conversation` reserved), `sidebar`, `rightbar`, `shell.bottom`, `shell.leading`, `shell.overlay`; `ui-conversation` occupies `main` key `conversation`; `ui-chat` is the default Conversation target and owns `conversation.chat.node` / `.turnTail` / `.aside`; `ui-session-panel` occupies `conversation.chat.aside` and declares `conversation.session.panel.section` + `sessionPanelActivities`; `ui-sidebar-right` occupies `rightbar` and hosts right-pane tabs and document tabs. [01 §1, §5]
- **Shared-by-contract, not by import.** `packages/client/AGENTS.md` forbids cross-plugin component exports. Reuse happens only through `ui-primitives` (127 runtime exports), typed slots (`ui-slots` / `ui-renderer`), `--dsw-*` tokens from `ui-theme` (470 token names in 8 stylesheets; 481 referenced), and `ui-react`. Dynamic packages cannot import `ui-primitives`; they build markup with `React.createElement` and use theme CSS variables. [01 §1, §4]
- **Design system:** 251 icon symbols (246 `Icon*`), 8 locales × 82 packages (`de,en,es,fr,ja,pt,ru,zh`), one custom element (`dsh-device-pairing`). [01 §1]
- **Slot catalog (generated contract):** 163 entries at fork (161 at pin): keyed 36, single 55, list 63, hoc 4, chain 5; root 77, session 81, session-maybe 5; 410 occupant strings; replace risk: shadows-shipped-ui 74, none 85, wraps-owner-content 4; 0 removed. 118 registered keys / 197 package-slot edges across 58 packages found by source scan. [01 §4; `dsh-ui-inventory.json` slots]
- **Component families that matter:** `ui-conversation` (shell, composer, view tabs, chain takeovers, 33 slots); `ui-chat` (chat target, 19 node occupants, 4 turnTail occupants); `ui-layout` (AppFrame); `ui-session-panel` + `ui-subagent`/`ui-jobs`/`ui-agent-team`; `ui-primitives` + `ui-theme`; `ui-slots`/`ui-react`/`ui-renderer`; `ui-deliverables` (turnTail card, changes-review tab, inline links); `ui-attachment`, `ui-reference`; `ui-sidebar-right`, `ui-sidebar-files`, `ui-sidebar-browser`, `ui-sidebar-documentpreview`, `ui-code-viewer`; `ui-permission-presets`, `ui-approval`, `ui-user-questions`, `ui-secret-mask`. [01 §3]

### 1.2 Current AI OS UI (the audit found 13 built-in apps + starter-app, not 12)

- **One 960 KB client file** (`client.js`, 15,256 lines, 200 top-level definitions, 650 `.aiosn-*` selectors, 2,171 CSS lines) that registers exactly **two root slots** (`sidebar.panellist`, `main` key `aios-desktop-native`) and two right-sidebar tab kinds (`aios-companion`, `aios-desktop-option`). Everything else is custom chrome inside `main`. [02 §1, §4]
- **Apps (13 built-in + 1 self-registered = 14):** `open-chat` (overlay, not a window), `chat-browser`, `chat-canvas`, `project-manager`, `container`, `memory`, `watchdog`, `api`, `design`, `deliverables`, `video-reviewer`, `profile`, `platform-accounts`, plus `starter-app` registered through the public `aiosDesktopApps` API. Home tiles = 6; options/admin-only = 7; external examples = `hello-desktop-app`, `pulsegrid`, `will-run`. **Spec drift:** `builtInIdsReserved`/`builtInWindows` list 12 and omit `platform-accounts`. `native-actions` is an orphan window (`NativeActionsApp`) with no entry point. [02 §1-2; `aios-current-ui-capabilities.json` appList/surfaces]
- **Chat transport is native DSH; the chat UI is not.** `ChatSurface` uses `ctx.sessions.retain(...facets:{conversation:true})`, `binding.eventSource`, `binding.session.prompt/cancel`, `ctx.uiConversation.binding(...).target('trajectory'|'stats')` — but renders its own `ChatThread`, `ChatComposer`, `ChatSurface` and 296-line markdown parser. `renderSlot` is absent; `conversation.view`, `uiConversation.views/events`, `conversation.composer` do not appear. The only `conversation.chat.turnTail` mentions are dictionary strings. Shipped `ui-deliverables`, `ui-attachment`, `ui-approval`, `ui-user-questions`, `ui-reference` therefore never render inside AI OS chats. [02 §1, §4]
- **Native surfaces already reused:** `sidebar.panellist` + `main`; `sidebarRightTabs`/`sidebar.right.pane.tab[.title]`; `ctx.locale`, `ctx.layout.selectPanel/toggleSidebar`, `ctx.uiWorkspace.*`, `ctx.sessions.list/retain`, `ctx.sidebarRight.*`, `ctx.uiConversation.binding`, `ctx.workspaces.list`, `ctx.remote.speech.transcribe`; `dshDesktop.browser`; Host `webServer`, `connection.fetch`, `tools.register`, `tools.guard` (2), `mcpManager` (watchdog 7 + identity 2 tools), `storageDomain` (7 domains), `credentials.describe`, `workspaceRegistry`. [02 §4; `docs/DEVELOPER_API.md`]
- **AI OS design system is deliberately separate:** 42-43 `--aios-*` tokens, 6 presets, 3 style sheets, ergonomics, Design Settings window, own footer Light/Dark; it never mutates DSH `--dsw-*` or document theme. [02 §3, §8; `spec:nativeSurfaces.designSystem`]
- **Two live AI OS shells:** `@local/dsh-aios-desktop-native` (main order 36) and `@local/dsh-aios-shell-studio` (main order 34; Clear Voice, Developer Lab, Marketplace, Project Manager overlays, governance, own shadow-root Tailwind + tokens, 677 KB generated bundle). Only shared call found: AI OS voice TTS `POST /aios-shell/api/tts`. [02 §1, §3, §8]
- **AI OS uniquely owns:** desktop shell + virtual desktops + window manager + Player Mode; `aiosDesktopApps` registry; Watchdog domain (device security, vault, staged connections, per-agent permissions, approvals, governance, sweep); review artifacts ledger + Video Reviewer; first-class Containers (CRUD/lifecycle/attach/repo-docs-connections/tool policy/role grants/`container_status` + ContainerPolicy guard); local profile/onboarding/roles/groups/FrontDoor; AI OS design tokens/presets/icons; voice layer (PTT, `VOICE_MODE`, TTS, command router); policy decision cards; Host data layer (8 connection.fetch routes + 4 exact webServer routes, 7 storage domains, 4 agent tools, 2 loopback MCP servers, 2 tool guards). [02 §4, §7]

---

## 2. Component diff

### 2.1 Pin `a27af8b2` (0.4.0-rc.1) → fork master `c66d095` (0.4.1-alpha.1)

Shape is identical; content moved. **All 115 scoped package versions bump `0.4.0-rc.1 → 0.4.1-alpha.1`; 0 package directories added/removed; 0 renames detected; no slot removed.**

- **Slot catalog 161 → 163.** Added: `permission.confirmation.content` (keyed/root; `ui-permission-presets/src/client/PermissionConfirmationHost.tsx:35`, occupant experimental auto-review) and `tool.call.annotation` (list/session; `ui-tool/src/client/contract/slots.ts:50`). Changed: `shell.overlay` +`PermissionConfirmationHost` (40→41); `plugins.bundle.config` +`ReviewSettings` (6→7); `sidebar.right.tab.document` −`TextBody` (8→7); `conversation.chat.flow` props +`UserMessage`. CLIENT_NOTES unchanged. [01 §6; `dsh-fork-diff.json` slot_catalog_delta]
- **Presets/default change (highest impact):** `cordis` preset removed from `packages/bundle/web-app` and `packages/bundle/sdk-preset` (shipped presets 5 → 4); patch order `standard, chat, ptc, minimal, cordis` → `ptc, chat, standard, minimal`; `agent-preset-registry` default `standard → ptc`; `web-app` adds dependencies `dsh-tool-cua`, `dsh-deepseek-account-notifications`; `deepseek-account-notifications` row added; browser roster 123 → 124. [01 §6]
- **Document-preview refactor (largest single-package churn):** `ui-sidebar-documentpreview` 58 changed files; removes `text/TextBody.tsx` + `text/index.ts` and its document-tab occupant; adds `@deepseek-ai/dsh-typert-protocol` devDependency. [01 §6-8]
- **Chat/Conversation alpha churn:** `ui-chat` 34 changed (adds `chat/failure-copy.ts`; removes `model/steering-history.ts`; changes `ChatView`, `ChatFlow`, `MessageItem`, `TurnTailNodeView`, contract slots, conversation-nodes); `ui-conversation` 24 changed (`apply.ts`, `InputBar.tsx`, `QueueDock.tsx`, `input/hub.ts`, `ConversationRoot.module.css`). [01 §6]
- **New components/exports:** `PermissionConfirmationHost` + `confirmation.ts` + `registry.ts`; `ui-primitives` `DisclosureAccessory*`; `ui-chat` `failure-copy.ts`; `ui-workspace` `InstallationDirectoryDialog`; `ui-agent-preset` `chat-use.ts` + preset picker/section/locale changes (`mode` → "Choose a mode for new tasks..."); `ui-account-notifications` roster addition. [01 §6]
- **Stable seams:** `apps/web` src unchanged (only package.json + tsconfig among its 143 changed); `ui-layout` slot set and AppFrame exports unchanged; `ui-deliverables` registrations unchanged (CSS only); `ui-slots` package.json only. `ui-sidebar-right`, `ui-sidebar-files`, `ui-sidebar-browser`, `ui-attachments`, `ui-reference`, `ui-subagent`, `ui-jobs`, `ui-agent-team`, `ui-session-panel` change by 2-9 files each. [01 §6]
- **Host/desktop/CLI:** `packages/host/*` 41 changed across all 12; `apps/desktop` +28 files (packaging/electron-focus-patch, installation-directory, tests); `apps/cli` +405 files (largely tests/fixtures); `apps/desktop-host/src/index.ts` changed. Fork `master` has 0 custom commits vs upstream at `c66d095`, so the fork is currently a clean upstream snapshot. [01 §6, §8]

**Consequence:** the fork is not "pin plus a few changes"; it is a full minor-alpha step (946 changed + 453 added files across the UI surface, plus preset, permission and document-preview changes). A fork merge must explicitly choose its base and treat 0.4.0-rc.1 → 0.4.1-alpha.1 as a gated base-upgrade path, not a side effect.

### 2.2 AI OS current UI vs DSH component library

Full 33-row `featureMap`, 15 duplicate candidates, 12 unique capabilities, 5 divergence risks and 11 merge implications are in [`aios-current-ui-capabilities.json`](aios-current-ui-capabilities.json) and [`02-aios-current-ui.md`](02-aios-current-ui.md). Decision distribution across the 33 owner-facing capability rows: **retire-aios-duplicate 7 · reuse-dsh 8 · adapt-via-slot 5 · aios-extension 13 · gap 0.**

| # | AI OS capability today | DSH component / seam | Decision | Merge action |
|---|---|---|---|---|
| 1 | `ChatThread` + 296-line markdown parser | `ui-chat` Chat target/nodes; `ui-primitives` MarkdownText | retire-aios-duplicate | AI OS chats become `ui-conversation` targets; delete custom thread/parser |
| 2 | `ChatComposer` | `ui-conversation` default composer; `conversation.composer`, `.input.*`; `ui-attachment`, `ui-reference`, `ui-commands` | retire-aios-duplicate | Use default composer; app takeovers only via chain entry |
| 3 | Trajectory panel | `ui-trajectory` tab via `conversation.view` | retire-aios-duplicate | Register as a DSH View, keep no duplicate |
| 4 | Statistics panel | `ui-trajectory` inspector + `ui-chat` dock `activity`/`usage` + DSH Inspector | retire-aios-duplicate | Remove AIOS panel; keep cross-session rollup as an AIOS view if needed |
| 5 | Reasoning/thinking reader | `ui-chat` reasoning previews/work-details | retire-aios-duplicate | Remove; rely on DSH chat rows |
| 6 | Open Chat 5-pill view tabs | `conversation.view` targets + `conversation.session.header.views.actions` | adapt-via-slot | Views = chat, trajectory, browser, canvas, container; no second tab system |
| 7 | Session outputs/sources/subagents/jobs/tasks (absent today) | `ui-session-panel` + `ui-subagent`/`ui-jobs`/`ui-agent-team` + `conversation.session.panel.section` / activities | reuse-dsh | Mount Session panel; container outputs/sources/worker sections project from DSH session data |
| 8 | Image attachment chip | `ui-attachment` (draft rail, message images, lightbox, drop overlay) | reuse-dsh | Replace chip with DSH attachment UI |
| 9 | Deliverables info app vs missing turn-tail | `ui-deliverables`: `conversation.chat.turnTail`, `changes-review` tab, inline links | reuse-dsh | DSH delivery cards become the only delivery UI; retire informational `deliverables` window |
| 10 | `/aios-browser/capture` + screenshot stack | browser-use providers + `screen.capture` | retire-aios-duplicate | One capture path; keep browser stage as a View target over `dshDesktop.browser` or `ui-sidebar-browser` |
| 11 | `--aios-*` tokens + Design Settings + footer Light/Dark | `ui-theme` (`--dsw-*`, `ctx.theme`) + `ui-primitives` | adapt-via-slot | `ui-theme` owns light/dark/fonts; bridge AI OS presets via theme layer; retire duplicate toggle |
| 12 | `aic`-style policy decision cards | `ConversationNodeDefinition` + `conversation.chat.node` (or `ui-user-questions` card) | aios-extension | Register as a Chat node; keep AIOS records/applyDecision |
| 13 | Containers UI | no DSH component; Session panel section + Conversation View target | aios-extension | Keep `/api/aios-containers` + guard; present as structured child-container artifact (T-885/T-889) |
| 14 | Watchdog domain (security, vault, connections, permissions, approvals) | no DSH domain UI; approvals/secret entry align to `ui-approval`/`ui-user-questions`/DSH credential prompt | aios-extension + adapt | Keep routes/vault/guards; move approval + secret entry to DSH primitives/seams |
| 15 | Review artifacts + Video Reviewer | no DSH equivalent (Inspector observes, deliverables is file handoff) | aios-extension | Keep ledger/tools/Reviews UI; link to pipeline stages |
| 16 | Project Manager Projects/Goals/Telemetry | `ui-goal`, DSH Timeline pin, `ui-workspace`; per-session usage in `ui-chat`/`ui-trajectory` | reuse-dsh / adapt | Do not rebuild a second PM; cross-session spend rollup stays AIOS |
| 17 | Memory browser | no DSH knowledge browser in pinned packages | aios-extension | Keep small read view |
| 18 | FrontDoor/Profile/User Manager | no DSH tenant-onboarding UI; use `ui-primitives` | aios-extension | Keep product/identity layer; build on primitives |
| 19 | Desktop shell, window manager, virtual desktops, Player Mode | `ui-layout` AppFrame + `main`; no WM/vdesk/orb/player components | aios-extension | Keep as AI OS outer shell under DSH AppFrame; stop silently collapsing native sidebar |
| 20 | Footer + user menu + admin drawer | outer shell, not `ui-conversation` (`shell.bottom`, `shell.overlay`, `sidebar.footer.action`, `settings.launcher`) | aios-extension | Keep outer shell; reconcile with APP-UI-CONTRACT; admin items into DSH Settings/Plugin Manager |
| 21 | `aiosDesktopApps` app registry | no DSH tile registry | aios-extension | Keep public contract; remap launch kinds (`panel`→`selectPanel`, `companion`→sidebarRightTabs, `action`→`ctx.commands`, `window`→Conversation View target) |
| 22 | Browser app | `ui-sidebar-browser`, browser-use providers, View target | adapt-via-slot | Stage view target; no second browser/capture stack |
| 23 | Canvas app | Conversation View target; `ui-code-viewer` | aios-extension | Keep thin canvas; reuse code viewer |
| 24 | Voice PTT / VOICE_MODE / TTS / voice commands / panel | DSH speech Remote STT (already reused); `ui-commands`; no DSH TTS/PTT | aios-extension | Keep voice layer; voice transcript on `ui-chat`; commands via `ui-commands`; resolve TTS dependency on shell-studio |
| 25 | Localization EN 1,426 keys / ZH 26 | `ctx.locale` (already native) | reuse-dsh | Migrate copy with components; fix ZH coverage |
| 26 | Keyboard shortcuts / slash commands | `shortcuts`, `ui-shortcuts`, `ui-commands` | reuse-dsh | Register AIOS actions in DSH command/shortcut reference |
| 27 | Orphan `NativeActionsApp` | `ctx.layout.selectPanel('conversation'|'plugins')`, `uiWorkspace.pickDirectory`, `ui-commands` | retire-aios-duplicate | Wire as commands or drop |
| 28 | Sidecar + companion tabs | `ui-sidebar-right` tabs + `ui-dockkit` (already native) | reuse-dsh | Keep; prefer Conversation views over a second desktop-in-sidebar |

The `03` review found **no capability gap requiring a new upstream extension point**; if a phase later proves one, it is recorded in the T-886 parity register and upstreamed/requested rather than patched locally.

---

## 3. Merge target and structure

### 3.1 Target

- **Repository:** `Glaude-Gode-Harness/deepseek-harness` (the fork). Fork master is currently `c66d095` = upstream `0.4.1-alpha.1`; the pinned/installed base `a27af8b2` (0.4.0-rc.1) exists in fork history (T-861). The fork carries **zero custom commits** today; this merge creates the first AI OS fork-only packages.
- **Not the target:** `AI-OS-Harness` (Glaude-Gode-Harness/AI-OS-Harness is `dsh-race-team`, not a DSH tree), `Platform-Economics/Glaude-Gode-Harness` (umbrella), `AI-OS-SHELL` (a plugin shell), and the clean-mirror overlay layout recommended by T-861 (superseded by the owner's merge-into-fork direction; needs the recorded owner decision D-UI-03).

### 3.2 Base commitment: two options, recommendation

| Option | Base | Pros | Cons |
|---|---|---|---|
| **A (recommended)** | Fork branch from **`a27af8b2` (0.4.0-rc.1)**; add AI OS; treat fork master `c66d095` (0.4.1-alpha.1) as a separate gated base-upgrade merge | Matches the installed/running base and T-862 owner-directed target base pin; no alpha-runtime risk while porting; smaller first merge; pin→fork delta stays a clean separate decision | Fork branch sits behind fork master; base-upgrade rebase/merge onto `c66d095` is later work (already enumerated in the diff) |
| B | Fork branch from **`c66d095` (0.4.1-alpha.1)** | One base; tracks fork master; no later base-upgrade rebase | Ports AI OS to an alpha with 946 changed/453 added UI files, `cordis` preset removed, default `standard→ptc`, document-preview refactor, chat/conversation churn, new permission host; runtime must also move to 0.4.1-alpha.1; c66d095 is not yet an accepted base upgrade (T-862) |
| C | Fork stays clean mirror + AI OS overlay repo | Upstream mirror property; T-861 recommendation | Not "merge AI OS into the forked UI repo"; two-repo releases; rejected unless owner reverses the merge direction |

**Recommendation: A.** Create fork branch `aios/ui-merge` at `a27af8b2`, land AI OS as fork-only packages, and immediately schedule the base-upgrade spike to `c66d095` (the diff in §2.1 is the checklist). If the owner decides the fork should ship only on fork master, switch to B before Phase 2 (the earlier the base decision, the cheaper the port).

### 3.3 Target layout (fork-only, additive)

```
<fork> (branch aios/ui-merge)
  packages/aios/
    core/                 # Host half split from index.js: storage domains (7), webServer routes (4),
                          # connection.fetch routes (8), tools (4), tools.guard (2), loopback MCP (watchdog+identity),
                          # resource gate, reviews, containers, profiles/accounts, watchdog, video reviewer
    shell/                # Client outer shell: desktop/home/stage, window manager, virtual desktops, app dock,
                          # orb, Player Mode, footer, user menu, admin drawer, aiosDesktopApps registry
    apps/                 # Child-container app packages (see §4.4): chat-browser-view, chat-canvas-view,
                          # project-manager, containers, watchdog, memory, video-reviewer, profile,
                          # platform-accounts, api-specs, starter-app; api/design/deliverables retire or fold
    ui-kit/               # Scaffold + building blocks: --aios-* tokens bridged from --dsw-*, AI OS presets,
                          # icons/orb, components not in ui-primitives, theme bridge, layout conventions
    scaffold/             # Base container + scaffold package (T-889): manifests, templates, capability catalogue,
                          # registration helpers, app artifact contract
    parity/               # T-886 parity register + reuse/drift gate (component/slot/projection pin map)
    pipeline/             # T-890 pipeline contract + UI projections (stage rail, stage-gate-evidence matrix)
    host-tools/           # optional: namespaced tools/MCP helpers if not kept in core
  packages/bundle/aios/   # fork-only bundle patch: inserts AI OS rows after the web-app patch rows;
                          # companion profile/preset (default profile = aios)
  apps/web, apps/desktop, packages/client/*, packages/host/*, packages/bundle/web-app, packages/bundle/base:
        UNTOUCHED upstream; build them as-is
```

- **Package registration:** AI OS client packages are workspace packages with `dsh.client` entries (the same mechanism the current `@local/dsh-aios-desktop-native` already uses via `window.__ModuleLoader__.load` and `require('react')`); the fork-only bundle patch registers them in the browser roster and host composition. The current external plugin stays the source of truth until each module is ported and verified in the fork build.
- **No base edits by default.** `apps/web` src, `packages/client/*`, `packages/host/*`, `packages/bundle/web-app` stay upstream. If an AI OS function needs a base edit, it goes into a small `fork-only-edits.json` (path, reason, upstream issue/PR reference) and the parity register; prefer an upstreamable extension request. The one likely fork-only composition change is an AI OS bundle/profile row (new files, not edits) so the forked app boots AI OS as its surface; that is a fork bundle, not a base package edit.
- **Why packages/aios and not a new apps/aios-web:** `apps/web` is a Vite build over the shared `@deepseek-ai/dsh-client-web` kernel and already serves the shell; adding AI OS as workspace packages + a bundle patch reuses that kernel and lets upstream `apps/web` changes flow in. Only if the product needs its own Vite entry/branding would a thin `apps/aios-web` wrapper be added, re-exporting the same entry.
- **AI OS bundle-patch scope:** after the web-app patch rows, insert AIOS rows (client + host), set the default agent preset where needed (fork default `ptc`; pin default `standard`), and provide a default profile. This file is the main composition edit; keep it small and documented.

### 3.4 Two shells and canonical ownership (owner decision D-UI-02)

- **Canonical for the fork: `@local/dsh-aios-desktop-native`** (the desktop shell being ported to `packages/aios/shell` + `apps/*`), because it owns the 14 apps, the container shell surface, Watchdog Reviews, Containers, profile/accounts and the Host routes.
- **`@local/dsh-aios-shell-studio` (AI-OS-SHELL, Clear Voice/Developer Lab/Marketplace/PM overlays/governance)** is a separate plugin with its own 677 KB bundle, shadow-root Tailwind and tokens. It is **not** merged into the fork as a second main panel; its unique surfaces are either (a) later ported as AI OS child-container apps, or (b) kept as an optional external plugin. The one cross-link, AI OS voice TTS (`POST /aios-shell/api/tts`), must be replaced (new TTS provider/host) or the optional plugin retained as a declared dependency.
- `spec.desktop-shell-api.json` and `builtInWindows` drift (12 vs 13 built-ins, missing `platform-accounts`; stale `DEVELOPER_API.md` references; orphan `NativeActionsApp`; ZH 26/1,426; footer PTT drift) is fixed during the port, not carried into the fork.

### 3.5 Container shell, scaffold, templates and pipeline in the fork (owner direction)

- **Super container = one virtual desktop instance of the AI OS Desktop shell** in `packages/aios/shell` + `packages/aios/core` + `packages/aios/ui-kit`: owns the desktop frame, home, app registry (`aiosDesktopApps`), base scaffold, shared policy/roles/gates, platform connections/tools, pipeline binding, and the child containers. It has a container artifact (`containerType: "super"`) recorded and revised with the fork build. **The super-container manager already exists in the UI:** the Virtual desktops view (cards per desktop, active state, open-window count, `Open {name}`, `+ Add desktop`, remove; plan-capped Free 1 / Paid 4; labels from `account.desktops`) plus the window manager and Developer/Player modes. Extend it with the super-container artifact/state/pipeline cards and template-first add-app; do not build a second manager. See [`05-super-container-manager-existing-ui.md`](05-super-container-manager-existing-ui.md).
- **Child containers = the apps** in `packages/aios/apps/*`: each app is a child container of the super container (a window on a virtual desktop, `win.desktopId`), inheriting the base + scaffold and declaring its own canvas/behaviors/resources/connections/gates/template provenance. App windows render as Conversation view targets, Session panel sections, or outer-shell windows per §4.4.
- **First two child-container samples are already built:** Will Run (installed `@local/dsh-will-run` plugin; game + Lesson 1 with Player Mode Play/Learn/Build; 20/20 tests) and Just Kidding v10 (static bundle combining Paperboy Las Vegas + Jump Zone + shop + `START-HERE.html` developer-edition learning guide; 103/103 tests). Both are `games + learning` child containers on the shared base + scaffold; their artifact delta is the first schema test for T-885/T-889. See [`04-sample-apps-container-fit.md`](04-sample-apps-container-fit.md) and [`sample-apps-inventory.json`](sample-apps-inventory.json).
- **Base + scaffold (`packages/aios/scaffold` + `packages/aios/ui-kit`)** is the answer to "what do agents use and where do they find it": the extracted DSH shell/UI building blocks (ui-conversation views, ui-chat nodes/turnTail, ui-session-panel sections, ui-primitives controls, ui-theme tokens, ui-deliverables/attachment/reference/subagent/jobs/agent-team) plus AI OS building blocks (desktop shell, app registry, policy cards, container artifact, reviews, theme bridge), with the registration recipes, component catalogue, data/route contracts and gate set. Agents building a child container get the scaffold, not a blank canvas.
- **Plugins = templates.** Template catalogue sources:
  * DSH plugin library at the chosen base/fork: `packages/bundle/*` composition patterns, `packages/client/ui-*` component contracts, plugin modes/presets, the DSH plugin manager/market, and the AI OS example apps (`examples/hello-desktop-app`, `pulsegrid`, `will-run`).
  * Cloudflare Workers SDK and templates in `<ai-os-bundle>/repos/workers-sdk` (`packages/create-cloudflare`, fixtures such as `email-worker`, `d1-worker-app`, `durable-objects-app`, `container-app`, `workflows`, D1/KV/R2 patterns) and `repos/containers-demos` (sandbox, sqlite, websockets, terminal, compute, ai) plus Cloudflare Agents/Workers templates.
  * First-party AI OS plugins (project-office, watchdog-admin, review-gate, dependency-hygiene, token-monitor, etc.) as product templates.
- **Domain container types** to scaffold from those templates (T-889): games (storage/leaderboard/Player Mode), spreadsheets (data grid + persistence), documents (office/document preview/write), calendars (date/time + sync + OAuth), email (send/receive + identity + consent/POL-006), etc. Each type defines base/scaffold version, UI building blocks (canvas/browser/artifact view), template source, required connections/capabilities, required gates concept→publish and artifact fields that differ from base.
- **Pipeline parity (G-211/T-890) is the reason the UI merge comes first:** the desktop super container renders the concept→publish pipeline rail (Concept → Plan → Container/App → Build → Review → Publish), each child container renders its own stage/gate/evidence state, the chat is the intake/leverage surface producing structured records, Watchdog Reviews holds review artifacts and owner decisions, Containers shows artifact revisions, and the governance graph links concept → container(s) → app → deliverables → reviews → publish receipt. The merge plan wires the UI to these records; T-890 owns the contract and parity checks; nothing is "published" from the UI without the pipeline evidence.

---

## 4. Merge plan: phases, exit criteria, gates

All phases are implementation work under T-888 (after owner accepts this plan and T-886 exists); each phase ends with verify/plan-gate/parity/grounding/review-ledger and a fresh independent completed-work review before it is reported done. Code/plan changes after `e453a00` make the `d4bf299` pass stale; the ledger gate enforces a new review.

### Phase 0 — Decisions and foundation (planning; no fork code)
- Owner accepts the plan and decisions D-UI-01..D-UI-10 (§6); T-886 parity register + reuse/drift gate is designed/built in this repo first; record decision docs (`docs/decisions/2026-12-31-dsh-ui-fork-merge.md`, `.../2026-12-31-container-shell.md`, `.../2026-12-31-pipeline-parity.md` later as governance artifacts); create fork branch `aios/ui-merge` at the accepted base.
- Exit: owner sign-off on base, two-shell, fork posture, theming, default product; T-886 register exists; branch created.

### Phase 1 — Fork baseline and build proof
- Confirm the fork checkout at the chosen base; build `apps/web` and serve a stock fork; add empty `packages/aios/*` workspace packages + `packages/bundle/aios` patch + `aios` profile; prove a minimal AI OS client plugin (one panel row) boots in the fork build and that AI OS's current native seams (list in 02 §4) behave the same. Run the base-upgrade spike against `c66d095` and record exact conflicts (`cordis` preset, default `ptc`, document-preview, chat/conversation, permission modal).
- Exit: stock fork build + AI OS skeleton boot; compatibility report; parity register bound to pin; base-upgrade deltas listed; tests/gates pass.

### Phase 2 — Port Host and outer shell into fork packages
- Split `index.js` (4,218 lines) into `packages/aios/core` modules (routes, storage domains, tools, guards, MCP servers, resource gate, reviews, containers, profiles/accounts, watchdog, video reviewer) and `client.js` (15,256 lines) into `packages/aios/shell`, `packages/aios/apps/*`, `packages/aios/ui-kit` modules, preserving current behavior and owner-only routes/guards. `aiosDesktopApps` stays a public service. Keep theme tokens scoped to the desktop root during migration.
- Exit: the 14 apps/windows function under the fork build; existing AIOS tests adapted and green; parity register maps every AI OS package/slot edge; screenshots of unchanged behavior.

### Phase 3 — Adopt DSH conversation, chat and session surfaces (retire duplicates)
- Replace `ChatThread`/`ChatComposer`/`ChatSurface`/markdown parser with `ui-conversation` + `ui-chat` targets. Register AI OS views (browser, canvas, container; trajectory via `ui-trajectory`; statistics/reasoning retire to DSH views) through `conversation.view` + `conversation.session.header.views.actions`. Mount `ui-deliverables` (`conversation.chat.turnTail`, `changes-review`), `ui-attachment`, `ui-reference`, `ui-approval`/`ui-user-questions` where applicable, and the Session panel (`ui-session-panel` + `ui-subagent`/`ui-jobs`/`ui-agent-team` + `sessionPanelActivities` for AI OS live work). Policy cards become `ConversationNodeDefinition` + `conversation.chat.node`. Retire duplicate chat panels, orphan `NativeActionsApp`, informational `deliverables` app, duplicate capture stack. Container overlay gets its structured artifact (T-885) sourced from DSH session projections (outputs/sources/workers).
- Exit: no custom chat/composer/transcript; DSH deliverables/attachments/reference/subagents/approvals render inside AI OS chats; 33-row feature map decisions implemented or explicitly deferred; regression tests + screenshots.

### Phase 4 — Theme, primitives and frame reconciliation
- `ui-theme` owns light/dark/fonts; AI OS presets/ergonomics/accent bridge onto `--dsw-*` / `ctx.theme`; `--aios-*` becomes aliases or a documented brand layer. Adopt `ui-primitives` controls where the shared control exists; keep AI OS orb/brand icons/icons not in the 251-symbol set as brand assets. Stop silently collapsing the native sidebar; decide frame ownership (AI OS outer shell under DSH AppFrame, or AI OS full-canvas inside `main` as an option); reconcile footer/user menu/admin drawer with APP-UI-CONTRACT (Chat/PTT/Menu/User; admin → DSH Settings/Plugin Manager); one appearance control.
- Exit: DSH components render consistently inside AI OS surfaces; theme/token tests; updated `spec/desktop-shell-api.json` + `docs/DEVELOPER_API.md` (fix drift items); screenshots light/dark.

### Phase 5 — Container shell, super/child containers, scaffold and templates
- **Extend the existing Virtual desktops + window manager as the super-container manager** (not a new manager screen): super-container artifact/state on each desktop card; child-container artifacts on windows/apps (T-885/T-889); project/app/template-first creation (`+ Add desktop` = provision super container from base + scaffold; add app = choose template/project and instantiate a child container with an artifact preview); base + scaffold package (`packages/aios/scaffold` + `ui-kit`); template catalogue, starting with the two ready samples (Will Run `learning-game-plugin`, Just Kidding `learning-game-static`), then games, spreadsheets, documents, calendars, email (sources DSH plugin library + Cloudflare Workers SDK/templates); required connections/capabilities/gates per type; structured Containers app + overlay controls; live governance links.
- Exit: schema + artifact revisions + creation flow + template catalogue + tests + screenshots; **Will Run and Just Kidding run as child containers** with their different artifacts; further child containers can be instantiated from templates inheriting base/scaffold; gates enforce per-type requirements.

### Phase 6 — Concept-to-publishing pipeline parity and UI wiring
- Implement the pipeline contract/state machine and stage-gate-evidence matrix (T-890): super-container pipeline rail, child-container concept→publish view, chat as structured intake, review artifacts/owner decisions, container artifact revisions, governance graph links, publish receipt. Add automated parity checks (UI projection vs owning records; no publish without prior gates; no orphan stage/UI). Run one real concept → published app/outcome with every gate recorded and visible.
- Exit: T-890 acceptance; E2E evidence; parity gate in `npm run check`; fresh independent review.

### Phase 7 — Base upgrade, release and retirement
- If the owner accepts 0.4.1-alpha.1: merge/rebase `aios/ui-merge` onto fork master `c66d095` (or later); resolve the §2.1 deltas (presets/default/roster, document-preview, chat/conversation, permission modal, agent-preset) in AI OS packages, not by editing base packages unless recorded; re-run parity, grounding, tests, screenshots. Cut the fork release; move the installed/running profile from the external `@local/dsh-aios-desktop-native` plugin to the fork build; retire the standalone plugin or keep as thin compatibility wrapper. Decide AI-OS-SHELL legacy disposition. Fresh independent review of the complete change.
- Exit: fork build runs AI OS as the product surface; installed base matches the fork commit or the declared pin; parity/drift gate green; release evidence; owner acceptance.

---

## 5. Risks and mitigations

| Risk | Evidence | Mitigation |
|---|---|---|
| Base mismatch: fork master 0.4.1-alpha.1 vs installed/pinned 0.4.0-rc.1; 946 changed + 453 added UI files | §2.1; T-861; T-862 | Option A base; separate base-upgrade spike; parity gate compares running vs pin; no mixing |
| Fork preset/default breakage: `cordis` preset removed, default `standard→ptc`, patch order changed | §2.1 | AI OS bundle patch sets its own registry row/preset where needed; test on chosen base; do not assume cordis preset |
| Document-preview refactor (58 files, `TextBody` removed, new protocol dep) | §2.1 | Target the fork document registry; do not port pin `TextBody`; add preview tests on both bases if upgrade pending |
| Chat/Conversation alpha churn (34 + 24 files) | §2.1 | Migrate after base decision; rely on documented slots/registries; no forks of base files; parity gate on slot catalog delta |
| Two chat stacks and slot blindness (shipped DSH components invisible in AI OS chat) | 02 §1, §8 | Phase 3 is the first functional migration after shell port; mount ui-conversation branches rather than re-styling custom chat; verify turnTail/deliverables/attachments/reference appear |
| Two shells (aios-desktop-native + aios-shell-studio) and TTS cross-link | 02 §1, §3, §8 | Owner decision D-UI-02; canonical = desktop-native; shell-studio legacy/external; replace TTS dependency |
| Design-system duplication (`--aios-*` vs `--dsw-*`, two appearance controls) | 02 §8 | Phase 4 theme bridge; one owner (ui-theme); visual regression |
| 960 KB `client.js` + 219 KB `index.js` big-bang risk | 02 §1 | Incremental module split in Phase 2, behavior preserved, tests after each module; no feature change while splitting |
| Host routes/storage/tools/MCP must move intact (8+4 routes, 7 domains, 4 tools, 2 guards, 2 MCP servers) | 02 §4 | Port by domain with contract tests; fail-closed guards preserved; review artifacts/ledger stay authoritative |
| T-861 clean-mirror recommendation conflict (`DSH is not forked`) and `@local`/UNLICENSED bundles (AI-OS-SHELL, watchdog-admin, race-team-memory; mcp-supabase) | T-861 audit; 02 §8 | Owner decision D-UI-03 and D-UI-07; record fork posture; resolve names/licences before pushing/publishing fork |
| Permission modal/annotation new at fork (experimental occupants out-of-sparse) | §2.1 | Reuse `ui-permission-presets` confirmation host; do not add a second `shell.overlay` confirmation; verify occupants when base upgraded |
| Static-only audit (no build/browser/DOM), sparse fork checkout excludes experimental/computer-use/session/account packages | 01 §9 | Phase 1 build + live UI tests; expand fork sparse checkout for the full verification; mark UNKNOWN items |
| Evidence/policy debt (POL-001/002/006/007 screenshots etc.) | T-866 review | Do not ship new screenshots/personal data without owner decision; continue policy items |
| Review discipline: any code change after `e453a00` makes the current pass stale | review-ledger | Each phase goes through plan-gate/review-ledger and a fresh independent completed-work review before "done" |

---

## 6. Owner decisions required

| ID | Decision | Recommendation / notes |
|---|---|---|
| D-UI-01 | Base commit for the fork branch: `a27af8b2` (0.4.0-rc.1) or `c66d095` (0.4.1-alpha.1) | **`a27af8b2` first** (matches installed base, T-862 pin), with a gated base-upgrade spike to fork master. Choose `c66d095` directly if the fork should ship only on 0.4.1-alpha.1. |
| D-UI-02 | Which AI OS shell is canonical? | **Desktop-native (`@local/dsh-aios-desktop-native`) becomes the fork's AI OS shell**; AI-OS-SHELL (Clear Voice/Developer Lab/Marketplace) is legacy/external or a later child-container app; replace the TTS cross-link. |
| D-UI-03 | Fork posture: clean upstream mirror (T-861 recommendation) vs maintained AI OS fork | **Owner's merge direction turns the fork into a maintained AI OS fork**; record this decision so T-861/T-862 statements are superseded honestly; base packages stay upstream, AI OS lives in fork-only `packages/aios/*` + fork bundle. |
| D-UI-04 | Does the fork ship AI OS as its default surface/profile, or is AI OS an additional bundle/profile on a stock fork? | Default `aios` profile/bundle for the AI OS product, leaving the stock web profile intact for upstream parity. |
| D-UI-05 | Theming: `ui-theme` owns appearance with AI OS brand/presets as a theme layer, or keep separate palettes? | **`ui-theme` owns light/dark/fonts; bridge `--aios-*` from `--dsw-*`; one Light/Dark control**; keep AI OS presets/ergonomics as a theme layer. |
| D-UI-06 | Approve the 33-row feature mapping/decisions (retire 7 / reuse 8 / adapt 5 / aios-extension 13) | Approve §2.2 and 02 §5 as the merge contract; changes only via updated audit. |
| D-UI-07 | Licensing and ownership before fork push/publish | Resolve UNLICENSED (AI-OS-SHELL, watchdog-admin, race-team-memory), `mcp-supabase` (no licence), `@local` scopes → publishable names; include only what the owner clears. |
| D-UI-08 | Base upgrade to 0.4.1-alpha.1 | Approve as a separate gated step after Phase 1 compatibility report; accept or reject new fork features (permission modal, tool annotation, preset default `ptc`, account notifications). |
| D-UI-09 | First end-to-end pipeline concept/domain for T-890 proof (and first container template) | Pick one from games / spreadsheets / documents / calendars / email; game (Player Mode is unique to AI OS) or email (tests OAuth/consent) are the strongest candidates. |
| D-UI-10 | Policy items POL-001/002/006/007 remain open | Owner/counsel must decide retention, personal-data handling, outreach consent, icon/screenshot licensing; the four existing `.webp` screenshots remain a live owner decision. |

---

## 7. What this plan does not do, and limits

- No production code, spec, plan or manifest edits in this deliverable; the fork is not modified. Only evidence files were added under `docs/audits/` and the review-ledger acknowledgements updated.
- Static analysis only: no build, test or browser run of either the fork or AI OS; behavior claims are from README/source. The fork checkout is sparse (`packages/experimental`, `computer-use`, `session`, `account` etc. not materialized): 11 of 163 slot declarations and 26 occupant tokens map there and are UNKNOWN. `apps/web/dist` is absent in both checkouts. Renames-with-edits appear as remove+add; `pnpm-lock.yaml` and `docs/` in the fork were not diffed.
- "watched-connect overlay" was not found by that name in any inspected tree; the owner's phrase is treated as UNKNOWN (candidates: FrontDoor onboarding, Watchdog Connections OAuth wait state) rather than invented.
- The plan establishes the merge sequence and contract; implementation (T-888), pipeline parity (T-890), container shell/templates (T-889), structured artifact (T-885) and parity gate (T-886) each need their own plan/owner-acceptance and fresh independent review.
- AI-OS-SHELL, Host routes, storage domains and local bundles are inventoried from source only; live installed profile state beyond T-861 was not re-probed.

---

## 8. Evidence index

- [`01-dsh-shell-components.md`](01-dsh-shell-components.md) — DSH shell/component library extraction and pin→fork delta (160 lines).
- [`02-aios-current-ui.md`](02-aios-current-ui.md) — current AI OS UI capabilities, feature→DSH map, duplicates, unique capabilities, risks (209 lines).
- [`dsh-ui-inventory.json`](dsh-ui-inventory.json) — 84 client packages, 6 apps, 7 bundles, 6 extensions, 12 host packages; 163 slots (slots `declares`/`occupies`/`registers_scanned`), web shell composition, design system, shell structure.
- [`dsh-fork-diff.json`](dsh-fork-diff.json) — 115 package rows; added/removed/changed files; package.json delta; slot/api catalog delta; 23 notable changes.
- [`aios-current-ui-capabilities.json`](aios-current-ui-capabilities.json) — 26 surfaces, 15 subsystems, 13 native-reuse rows, 33 feature rows, 15 duplicate candidates, 12 unique capabilities, 5 risks, 11 merge implications, 7 drift items, 9 unverified items.
- [`04-sample-apps-container-fit.md`](04-sample-apps-container-fit.md) + [`sample-apps-inventory.json`](sample-apps-inventory.json) — Will Run and Just Kidding v10 as the first two child-container samples/templates (stack, tests, learning layer, artifact delta, plan consequences).
- [`05-super-container-manager-existing-ui.md`](05-super-container-manager-existing-ui.md) — the existing Virtual desktops + window manager as the super-container manager; what is built, what is missing, how to extend it.
- Owner-facing plan: [`../aios-dsh-ui-fork-merge-plan-2026-12-31.md`](../aios-dsh-ui-fork-merge-plan-2026-12-31.md).
