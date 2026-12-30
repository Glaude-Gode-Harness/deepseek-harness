# AI OS Desktop core/app extraction plan (Phase 2 draft)

**Date:** 2026-12-30
**Status:** DRAFT Phase 2 extraction plan for review. Not a formal plan under the repository plan standard, no manifest or plan-gate approval, and no extraction, profile edit or code change is authorized.
**Task:** T-863, P-22 / G-192.
**Base target:** `deepseek-harness` pinned at `a27af8b2` / `0.4.0-rc.1`; the fork remains an identical mirror for now.
**Architecture target:** [core/app split target](aios-target-architecture-core-app-split-2026-12-30.md).
**Source facts:** [controlled inventory](aios-controlled-bundle-and-plugin-inventory-2026-12-30.md), [base plugin plan](aios-base-plugin-plan-2026-12-30.md), [package breakdown](aios-glaude-harness-package-breakdown-2026-12-30.json), [FlowGate candidate record](aios-flowgate-candidate-record-2026-12-30.json), current `index.js` / `client.js`.

**Owner direction (2026-12-30):** Open Chat, Watchdog, Browser, Canvas and the other inline surfaces are apps, not core. The first-deployment core is Harness + kernel/shell + FlowGate + containers + app store/registry + base user administration. The full owner statement is quoted in the [target architecture record](aios-target-architecture-core-app-split-2026-12-30.md).

**Follow-up (2026-12-30):** the owner further directed that containers be moved outside Open Chat into a first-class object usable anywhere in the AI OS, and that any agent with access to a container gets the tools of its user role and scope. Peer Review #1 confirmed the inversion in code. See [dependency-inversion finding](aios-container-dependency-inversion-finding-2026-12-30.md) and [DRAFT Container service contract](aios-container-service-contract-2026-12-30.md). The container/registry decisions below remain open; those records answer none of them and authorize no extraction. Board G-199/T-865.

## 1. Gate: no extraction before decisions and contract

Extraction is blocked until the owner records decisions on:

1. **Containers:** persisted `containerSnapshot` record versus derived state; required fields, docs pin, datasources, publishing and mode. Current state is `pins: {}` and a derived snapshot.
2. **App store / registry:** whether the registry lists app bundles only or base plugins too, who publishes, and what URL/hosting authority applies. These are the deferred P-22-01 questions.
3. **Base user administration:** whether `profile` and `platform-accounts` are core surfaces or apps. Identity MCP, `/api/aios-profile` and the account-service / harness-signup Workers remain core/hosted unless the owner decides otherwise.
4. **Shared app contract:** approve the `aiosDesktopApps` contract extension and freeze it before extracting anything.

The 11 P-22-01 questions remain deferred; this plan does not answer or work around them. FlowGate is part of the first-deployment target stack but remains on the separate candidate track (`FLOWGATE-CANDIDATE-001`); it must not be described as installed or adopted, and it is not a code dependency of the Open Chat pilot. The daily `desktop` profile is never a test target.

## 2. Non-negotiable extraction rules

- Open Chat extraction is **not a directory move**. It requires a frozen shared client/kernel contract.
- The shared contract is based on `aiosDesktopApps` registration. It must carry at least: `id`, `title`, `icon`, `launch`, `component`, owned routes, permissions and container resource declarations.
- Each extracted app is its **own DSH bundle package**. It must carry its own `package.json` with `dsh.bundle.patch`, `engines.dsh`, `meta.detail` plus `docs/DETAIL.md`, icon, `locale/en.json` and complete `files`, and must pass `bundle-manifest-gate`.
- An app owns its Host surface. Routes and tools move with the owning app, except surfaces explicitly retained by the core contract.
- Core retains `/api/aios-chat/container`, `/api/aios-chat/decisions`, `/api/aios-profile` and the `identity` MCP server (base user administration), unless the owner decides otherwise.
- No private imports. App code uses the shared contract and public routes/services; it does not reach into root `client.js` state or shell internals.
- Existing bundles stay external: project-office, watchdog-admin, token-monitor, review-gate, dependency-hygiene and the MCP integrations remain separate enabled bundles.
- App ids must be unique and slot ids must not collide with built-in apps or other plugins.
- Clean-profile test means install, launch and uninstall in a fresh isolated profile, then a fresh review. Never use the daily `desktop` profile.
- Every non-evidence change requires a fresh review. The old pass becomes `STALE`; commit the change, run a new completed-work review, and append the result to the review ledger.

## 3. Phase 1: freeze the shared contract (no app extraction)

This phase produces a versioned contract and tests, not extracted apps.

### 3.1 Shared app contract

Extend and freeze the `aiosDesktopApps` contract to cover:

- app identity: id, title, icon, description, version;
- launch: window, companion, panel or action, with default size and isolation;
- component rendering and lifecycle: mount, unmount, dispose, error boundary;
- owned routes: route prefixes and HTTP methods owned by the app, with collision detection;
- owned tools and MCP rows, if any;
- permissions and capability declarations: what the app may read or write, which connections it may request;
- container resource declarations: what resource references it wants pinned, with secret values never included;
- slot, sidebar and dock reservations, with collision detection;
- theme integration through core design tokens, not app-owned global CSS;
- clean uninstall: remove id, routes, slots, tools and subscriptions.

The contract needs contract tests for duplicate ids, route collisions, slot collisions, missing required fields, uninstall cleanup and legacy inline apps coexisting during migration.

### 3.2 Core service boundaries

Freeze the core-owned services that extracted apps call:

| Core service | Current surface | Decision needed |
|---|---|---|
| Container state | `/api/aios-chat/container`; `aios_chat_container` store with `pins: {}` | Persisted `containerSnapshot` schema or derived-only model; owner decision blocks |
| Decisions | `/api/aios-chat/decisions` | Remains core; define client contract |
| Base user administration | `/api/aios-profile`, `identity` MCP, account-service / harness-signup Workers | Core placement of profile/platform-accounts; owner decision |
| Connections | `/api/aios-watchdog/connections` currently called by both Watchdog and ContainerPanel | Keep as core service or define cross-bundle contract before Watchdog extraction |
| Video review ledger | `aios_video_reviews`; written by Video Reviewer and read by Watchdog Reviews | Shared service or cross-bundle contract; decide before extracting either app |
| Watchdog MCP | 7-tool loopback server started by shell; depends on `watchdogAdminHost` | Move to Watchdog app or leave with watchdog-admin; do not duplicate |
| App registration | `aiosDesktopApps` in the shell Client | Keep in core shell; distinguish from install/publish registry, which is not built |

### 3.3 Contract freeze gate

The contract is frozen only when:

- the versioned descriptor and service interfaces are written;
- collision and cleanup tests pass;
- the core-owned and shared boundaries above are recorded;
- the owner decisions in section 1 are recorded or the affected app is explicitly held;
- an independent review records pass against the target base `a27af8b2`.

## 4. Phase 2: Open Chat pilot

Open Chat is the first extracted app. It is the reference for every later extraction.

### 4.1 Scope

- Move the `open-chat` app component and its tabs (Chat, Trajectory, Statistics, Reasoning, Container) into a separate bundle package.
- Keep `/api/aios-chat/container` and `/api/aios-chat/decisions` in the core shell; Open Chat calls them through the frozen contract.
- Decide in the shared contract whether the Container tab extracts with Open Chat or remains a core container surface. The state service and route remain core either way.
- Do not move profile, platform-accounts or identity services into Open Chat.
- Keep DSH sessions UI as the chat data source; do not build a second chat surface.

### 4.2 Acceptance criteria

- The bundle package passes `bundle-manifest-gate` in local mode.
- The app registers through `aiosDesktopApps` with id `open-chat`, no duplicate id and no slot collision.
- All five tabs render and behave as before; Container docs pin works through the core route; decision cards work through the core route.
- No private imports from root `client.js`; no reach into shell state.
- The old inline `open-chat` registration is removed or redirected only after the separate bundle reproduces the behavior and tests pass.
- Clean-profile install, launch and uninstall pass.
- The change is committed and receives a fresh completed-work review; the prior pass is recorded as stale.

## 5. Phase 3: remaining app order

Owner-directed order after Open Chat:

1. Watchdog
2. Browser
3. Canvas
4. Video Reviewer
5. Memory
6. Project Manager
7. Developer surfaces: API, Design, Deliverables
8. Profile and Platform Accounts only after the base user-administration decision is recorded

### 5.1 Per-app extraction notes

| App | Current inline dependencies | Target owned surface | Contract or dependency note |
|---|---|---|---|
| Watchdog | `/aios-watchdog/security`, `/aios-watchdog/credentials`, `/api/aios-watchdog/connections`, `/api/aios-watchdog/permissions`, watchdog MCP, watchdog-admin routes, project-office state, video review ledger reads | Its app UI, security and vault routes, permissions, and either the watchdog MCP server or an explicit dependency on watchdog-admin | Connections route is shared with the Container tab. Video review ledger is shared with Video Reviewer. Resolve both before extraction. |
| Browser | `/aios-browser/capture` | Browser UI and capture route | Browser is excluded in the web profile. Capture remains app-owned. |
| Canvas | DSH sessions UI | Canvas UI only | No shell-owned route. |
| Video Reviewer | `/api/aios-video-reviewer`, `/aios-video-reviewer/media`, `video_reviewer` tool, `aios_video_reviews` ledger, `artifacts/video-reviewer` media | Video Reviewer UI, both routes, the tool and its media storage | Watchdog Reviews reads the same ledger. Move media to a writable host data directory, not inside the installed package. Shared ledger ownership must be fixed. |
| Memory | project-office `/project-office/state` | Memory UI | project-office remains a separate dependency. |
| Project Manager | project-office routes and token-monitor usage route | Project Manager UI | Both service bundles remain separate and enabled. |
| API | Inline specs and developer guide code | API/developer UI and any public spec route it needs | Must consume the frozen shared contract; no private shell imports. |
| Design | Inline theme and settings | Design UI and preference controls | Core owns theme/design tokens; Design calls the core theme contract and must not override app CSS globally. |
| Deliverables | Inline deliverables surface; excluded in web profile | Deliverables UI | No shell-owned route; preserve web-profile exclusion. |
| Profile | `/api/aios-profile`, identity MCP | Core user administration or app plugin | Decide with Platform Accounts; do not extract before the owner decision. |
| Platform Accounts | `/api/aios-profile` | Core user administration or app plugin | Same decision; account-service and harness-signup remain hosted services. |

### 5.2 Per-app acceptance template

Every extracted app must satisfy:

- complete bundle manifest, locale meta, detail document, icon and packed files;
- `bundle-manifest-gate` pass in local mode;
- registration through the frozen `aiosDesktopApps` contract;
- owned routes/tools moved with the app, no duplicate registration;
- no private imports or cross-app state access;
- no collision with app ids, slots, routes or dock entries;
- clean-profile install, launch and uninstall pass;
- old inline path removed only after parity is proven;
- committed change with a fresh completed-work review and ledger entry.

## 6. Clean-profile verification

Each app extraction is tested in a fresh isolated profile, never the daily `desktop` profile. Test at least:

1. install the candidate app bundle into the isolated profile;
2. start the host and create a session;
3. launch the app from the desktop tile and through its expected entry points;
4. exercise every moved route/tool and confirm core routes still work;
5. confirm no duplicate app id, slot or route, and no console or host errors;
6. uninstall the app and confirm its registration, routes, slots and tools are removed while core and other bundles remain healthy;
7. record the exact profile, base commit, bundle pins and observed results.

For FlowGate testing, use `flowgate-dev` or `flowgate-dogfood`; for extraction, use a separate clean verification profile. The daily `desktop` profile is not part of any test unless the owner explicitly asks for a controlled install.

## 7. Review and change control

- The extraction plan and each extracted app are non-evidence changes. A prior completed-work pass does not carry forward.
- After a non-evidence change is committed, the review ledger reports `STALE` until a fresh completed-work review covers the new candidate.
- Record each review in `.review/review-ledger.jsonl`; do not rewrite prior review records.
- Planning must define a formal manifest and pass the repository plan gate before code. This draft has no manifest and is not plan-gate approved.
- P-22-01 questions remain deferred. No answer is implied by this plan.

## 8. Out of scope

- Building containers, the registry/store or a user-administration redesign.
- Porting or adopting FlowGate; that remains `FLOWGATE-CANDIDATE-001`.
- Moving project-office, watchdog-admin, review-gate, dependency-hygiene, token-monitor or MCP integration bundles.
- Creating the new overlay repository layout; see the [package breakdown](aios-glaude-harness-package-breakdown-2026-12-30.json) for the proposed grouping.
- Publishing apps, changing the daily profile or authorizing Phase 2 execution.

## 9. Next review step

Review and approve this target boundary and extraction approach, then record the owner decisions in section 1 and freeze the shared contract. Only after those gates should a formal Phase 2 plan be prepared, with Open Chat as the first pilot.
