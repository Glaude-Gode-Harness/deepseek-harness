# AI OS Desktop target architecture: core shell, base user administration, containers, registry, FlowGate and extracted apps

**Date:** 2026-12-30
**Status:** Owner-directed target architecture, recorded for review. It is not an approved implementation plan and authorizes no app extraction, profile edit, registry build, container build or FlowGate port.
**Task:** T-863, P-22 / G-192.
**Base target:** `deepseek-harness` pinned at `a27af8b2` / `0.4.0-rc.1`; `Glaude-Gode-Harness/deepseek-harness` is currently an identical fork mirror.
**Repository fact snapshot:** current workspace HEAD `1e86a6d`, verified 2026-12-30.

**Follow-up (2026-12-30):** the owner directed that containers be moved outside Open Chat into a first-class object usable anywhere in the AI OS, and that any agent with access to a container gets the tools of its user role and scope. Peer Review #1 confirmed the current dependency inversion (Open Chat owns the Container tab). See [dependency-inversion finding](aios-container-dependency-inversion-finding-2026-12-30.md) and [DRAFT Container service contract](aios-container-service-contract-2026-12-30.md). The container and registry questions below remain owner decisions; the finding and contract answer none of them and authorize no extraction. Board G-199/T-865.

## 1. Authority and scope

This record captures the owner's target boundary and ordering stated on 2026-12-30, with the owner's home and Container screenshots. Owner direction recorded verbatim:

> "The open chat should be its own plugin/app, so should watchdog, browser, canvas, etc. I feel like we wrapped everything into core services and that does not make sense. The core is the Harness and kernel and shell and the flowgate, containers, and app store/registery. Thats what we should isolate in the first deployment along with the recommended flowgate profiles and the base user administration."

This direction sets the order: isolate the core first, and make the app surfaces plugins. It separates:

- what exists today in the controlled bundle and adjacent repositories;
- what is target but not built;
- what is an external candidate and not adopted;
- what must be decided by the owner before extraction starts.

It does not record any answer to the 11 deferred P-22-01 questions. It does not decide registry hosting, container persistence, user-administration placement, FlowGate adoption or a base upgrade. It does not start extraction.

Sources: [controlled inventory](aios-controlled-bundle-and-plugin-inventory-2026-12-30.md), [base plugin inventory](aios-base-plugin-inventory-2026-12-30.md), [base plugin plan](aios-base-plugin-plan-2026-12-30.md), [package breakdown](aios-glaude-harness-package-breakdown-2026-12-30.json), [FlowGate candidate record](aios-flowgate-candidate-record-2026-12-30.json), and the live code/manifest reads recorded below.

## 2. Verified current reality

### 2.1 Controlled bundle

`@local/dsh-aios-desktop-native` v0.1.0 is currently one private root package. It contains:

- **12 inline apps** declared in the `APPS` array of `client.js`: `open-chat`, `chat-browser`, `chat-canvas`, `project-manager`, `video-reviewer`, `profile`, `platform-accounts`, `memory`, `watchdog`, `api`, `design`, `deliverables` ([client.js](../../client.js) lines 2060-2072).
- **10 Host routes** in `index.js` ([index.js](../../index.js) lines 54-66):
  - `GET /aios-watchdog/security`
  - `GET /aios-watchdog/credentials` (read-only metadata; non-GET returns 405)
  - `/api/aios-watchdog/connections` (GET and POST actions)
  - `/api/aios-watchdog/permissions` (GET and POST actions)
  - `/api/aios-chat/container` (GET and POST)
  - `/api/aios-chat/decisions` (GET and POST)
  - `/api/aios-profile` (GET and POST)
  - `GET /aios-browser/capture`
  - `/api/aios-video-reviewer`
  - `/aios-video-reviewer/media`
- **Two loopback MCP servers**: `watchdog` with 7 tools, and `identity` with 2 tools ([lib/watchdog-mcp.js](../../lib/watchdog-mcp.js) lines 12-21; [lib/identity-mcp.js](../../lib/identity-mcp.js) line 20; [index.js](../../index.js) lines 2813-2937).
- **One direct tool**: `video_reviewer` ([index.js](../../index.js) lines 2783-2790).
- **Only one separate enabled app plugin**: `@local/dsh-will-run` v1.0.0 in `examples/will-run`. The other two examples, `@local/dsh-hello-desktop-app` and `@local/dsh-pulsegrid`, are not enabled in the profile.

**Owner home screenshot (2026-12-30):** the desktop shows six primary tiles: Open Chat, Browser, Canvas, Project Manager, Video Reviewer and Will Run, with Developer Mode / Player Mode. That agrees with the code: the 12 inline apps supply the five built-in home tiles, and the separate enabled Will Run plugin supplies the sixth. The remaining inline apps are not home tiles.

### 2.2 Container state

The persisted store at `~/.dsh/storages/aios_chat_container.json` was observed as:

```json
{
  "unit": { "name": "aios_chat_container", "version": 1 },
  "global": { "version": 1, "revision": 2, "pins": {} },
  "tables": {}
}
```

`containerSnapshot()` persists only the per-session pin and derives workspace and repository live ([index.js](../../index.js) lines 1037-1055). The normalizer accepts only a `docsRepo` pin ([index.js](../../index.js) lines 862-873). The Container tab renders those live values; it is not a persisted resource manifest or snapshot. The ContainerPanel also fetches `/api/aios-watchdog/connections` directly ([client.js](../../client.js) lines 3462-3464). There is no `SessionResourceManifest` or general resource-pin schema today.

**Owner Container screenshot (2026-12-30):** Open Chat shows the tabs Chat, Trajectory, Statistics, Reasoning and Container. The Container tab shows Workspace, Repo, Docs repo with "No docs repo pinned yet", and DataSource under DSH MCP manager: Coding Lab Board connected with 91 tools, Cloudflare connected with 8, Identity connected with 2, Microsoft Learn connected with 3, and Stripe failed. This is consistent with `pins: {}` and the live-derived snapshot; the screenshot is observation, not proof of a persisted resource model.

### 2.3 App registration and registry

`aiosDesktopApps` is a live Client UI registration service ([client.js](../../client.js) line 14118). It registers app descriptors and drives desktop tiles, but it is not an install source, package catalog or publish path. No app registry, store, install/publish flow or catalog exists in the controlled bundle. The upstream Discover surface currently points at `dsh-bundles` `market/index.json`; the T-856 inventory records a 404 remote URL and 3 local entries, not an AI OS app registry.

### 2.4 Base user administration fragments

User identity is split across:

- the shell's loopback `identity` MCP server (2 tools) and `lib/identity-mcp.js`;
- `/api/aios-profile` in the shell Host half;
- the inline `profile` and `platform-accounts` apps in `client.js`;
- `services/account-service` in this workspace, a Cloudflare Worker + D1 service for phone-verified identity, groups, memberships and invitations;
- `services/harness-signup` in the umbrella repository, a Cloudflare Worker used for verification/invitation delivery.

This is existing capability in fragments, not a settled core boundary.

### 2.5 FlowGate

FlowGate is an external candidate only, `FLOWGATE-CANDIDATE-001`. It is not installed, not in the 47/27 live bundles and not in the 63-item scan. The target base for any port is `a27af8b2` / `0.4.0-rc.1`. The published npm `0.1.0` package and repository `main` are different pins; npm `0.1.0` fails the local bundle gate on engines, locale, detail and icon. `flowgate-dev` and `flowgate-dogfood` are test profiles, not core packages. FlowGate is not core until adopted after evidence.

### 2.6 Base and adjacent bundles

- **Base:** the fork `Glaude-Gode-Harness/deepseek-harness` is currently identical to upstream `master` at `c66d095` / `0.4.1-alpha.1`; the target base is the older pinned `a27af8b2` / `0.4.0-rc.1`, which exists in the fork history. The installed base is `0.4.0-rc.1`.
- **Separate bundles already enabled:** project-office, watchdog-admin, review-gate, dependency-hygiene, token-monitor and the MCP/integration plugins listed in the package breakdown.
- **Base harness bundle:** `@local/dsh-aios-base-harness` is planned M3.0 design and is not built. No separate "kernel" package exists today; the shared client/kernel contract is target work.

## 3. Target boundary

| Layer | What belongs there | Current reality |
|---|---|---|
| Base (upstream) | `deepseek-harness` pinned at `a27af8b2` / `0.4.0-rc.1`; fork remains an identical mirror | Exists, pinned; fork master is newer at `c66d095` / `0.4.1-alpha.1` |
| Core shell (controlled bundle) | Window manager, dock, slots, `aiosDesktopApps` registration service, theme/design tokens, container state service, base `/api/aios-chat/container` and `/api/aios-chat/decisions` routes, UI app registration service | Partly exists; the shell is currently mixed with 12 inline apps and their routes/tools |
| Base user administration | Identity MCP (OTP), `/api/aios-profile`, profile/platform-accounts surfaces, account-service and harness-signup Workers | Exists in fragments: core routes, inline apps and Workers; placement of profile/platform-accounts is undecided |
| Containers | `SessionResourceManifest` / persisted container snapshot | Not built; store has `pins: {}` and the Container tab is derived at render time |
| App store / registry | Format-1 index, install/publish flow, catalog | Not built; `aiosDesktopApps` is UI registration only; Discover points at `dsh-bundles` |
| FlowGate | S0-S6 stage gating; clean test profiles `flowgate-dev` / `flowgate-dogfood` | Candidate only; not installed; engines mismatch; needs a port and clean-profile proof |
| Apps to extract | Open Chat, Browser, Canvas, Project Manager, Video Reviewer, Memory, Watchdog, API, Design, Deliverables | Currently inline in `client.js` |
| Separate app plugins | Will Run | Already separate and enabled; Hello and Pulsegrid are example bundles not enabled |
| Services/plugins | project-office, watchdog-admin, review-gate, dependency-hygiene, token-monitor and MCP integrations | Separate bundles already, except where the shell currently duplicates a route or tool |

**First-deployment target:** Harness + shell kernel/contract + FlowGate + containers + app store/registry + base user administration. Only Harness and the monolithic shell exist today. FlowGate is a candidate, containers and the registry are unbuilt, and the shell contract is not frozen.

## 4. Route, tool, MCP and app ownership map

| Surface | Current location | Current consumers | Target owner | Contract / coupling note |
|---|---|---|---|---|
| `/aios-watchdog/security` | Shell | Watchdog app | Watchdog app | Device checks move with the app unless a core security service is chosen. |
| `/aios-watchdog/credentials` | Shell | Watchdog app | Watchdog app | Metadata-only Vault view; credentials remain by reference and the owner boundary remains in watchdog-admin. |
| `/api/aios-watchdog/connections` | Shell | Watchdog app **and** ContainerPanel | Shared core connection service, or explicit cross-bundle contract | The Container tab calls this route directly ([client.js](../../client.js) line 3464). Moving it into Watchdog without a shared contract would break the Container. |
| `/api/aios-watchdog/permissions` | Shell | Watchdog app | Watchdog app | Per-agent Host-enforced permission policy. |
| `/api/aios-chat/container` | Shell | Open Chat Container tab and chat reminder handling | Core container state service | Remains core. Whether the Container tab extracts with Open Chat or stays a core surface must be decided in the shared contract. |
| `/api/aios-chat/decisions` | Shell | Chat decision cards | Core decisions service | Remains core. |
| `/api/aios-profile` | Shell | Profile, Platform Accounts, chat/user menu and onboarding paths | Base user administration core | Remains core unless the owner decides otherwise; several callers exist outside the two inline apps. |
| `/aios-browser/capture` | Shell | Browser app | Browser app | Moves with Browser. Browser is excluded in the web profile. |
| `/api/aios-video-reviewer`, `/aios-video-reviewer/media` | Shell | Video Reviewer app | Video Reviewer app | Video Reviewer writes the `aios_video_reviews` ledger; Watchdog Reviews reads the same ledger ([VIDEO_REVIEWER.md](../VIDEO_REVIEWER.md) lines 20-28). A shared ledger contract is required if both extract. |
| `video_reviewer` direct tool | Shell | Agent sessions | Video Reviewer app, or a core-exposed tool contract | Same shared ledger issue as the routes. |
| `watchdog` loopback MCP server, 7 tools | Shell starts it; bridges `watchdogAdminHost` from watchdog-admin | Agent sessions and Watchdog administration | Decide: Watchdog app or watchdog-admin | Either way the loopback/admin boundary stays; do not duplicate tool registration. |
| `identity` loopback MCP server, 2 tools | Shell | Profile/onboarding and signup paths | Base user administration core | Remains core with `/api/aios-profile` unless the owner decides otherwise. |
| Project Manager app | Inline | project-office routes and token-monitor usage route | Project Manager app plugin | Dependency bundles remain separate and enabled; no ownership change. |
| Memory app | Inline | project-office state | Memory app plugin | Dependency remains external. |
| Canvas app | Inline | DSH sessions UI | Canvas app plugin | No shell-owned route. |
| API, Design, Deliverables apps | Inline | Inline spec/theme/config; Deliverables excluded in web profile | App plugins | API and Design depend on core contract tokens/specs; extraction must not duplicate core theme or routing. |
| Profile, Platform Accounts | Inline | `/api/aios-profile`, Identity MCP | Open: base user admin core or apps | Decide before the extraction sequence reaches them. |
| Will Run | Separate bundle | Its own Host route and `aiosDesktopApps` registration | Separate app plugin | Already separate; no extraction needed. |

## 5. Shared contract issues that must be settled before extraction

These are cross-app couplings discovered in the current code. They are not optional details; they determine whether extraction can be clean.

1. **`aiosDesktopApps` contract.** Freeze the registration API and descriptor fields first: `id`, `title`, `icon`, `launch`, `component`, `owned routes`, `permissions`, `container resource declarations`. The current service accepts descriptors for launch kinds `window`, `companion`, `panel` and `action`, but it has no app-owned route, permission or container-resource declaration contract.
2. **Connections route.** `/api/aios-watchdog/connections` is currently shared by Watchdog and the Container tab. It must remain a core service or move behind a frozen cross-bundle contract before Watchdog extracts.
3. **Video review ledger.** Video Reviewer writes `aios_video_reviews`; Watchdog Reviews reads it. Either keep the ledger as a shared service or define a contract between the two extracted apps.
4. **Container tab surface.** The state service and `/api/aios-chat/container` remain core. The tab itself currently lives inside Open Chat. Decide whether it extracts with Open Chat or remains a core/container surface.
5. **Loader and slot collisions.** Extracted apps must not collide with built-in app ids or with project-office, watchdog-admin, token-monitor, preview-panel or the shell's six home tiles.
6. **Kernel package boundary.** No separate kernel package exists today. The shared contract can live in a package or versioned spec, but it must be frozen and tested before any app moves.

## 6. Open owner decisions that block core work and extraction

1. **Containers.** Decide whether container state becomes a persisted `containerSnapshot` record with required fields, docs pin, datasources, publishing and mode, versus remaining derived with only the docs pin persisted. Current observed state is `pins: {}` and a derived snapshot. The existing `SessionResourceManifest` is not built.
2. **App store / registry.** Decide what the registry contains (app bundles only or base plugins too), who may publish and what URL/hosting authority applies. These remain the deferred P-22-01 questions; the cards are not answered here.
3. **Base user administration.** Decide whether `profile` and `platform-accounts` are core services or separate apps. Identity MCP, `/api/aios-profile` and the account-service / harness-signup Workers remain core/hosted unless the owner decides otherwise.
4. **FlowGate.** Keep as candidate. Record the base pin as `a27af8b2` / `0.4.0-rc.1`, do the provenance review before any port, then port, fix metadata, test in `flowgate-dev` or `flowgate-dogfood`, and decide adoption. Do not call it core.
5. **Shared contract and pilot scope.** Approve freezing the `aiosDesktopApps` contract and the Open Chat pilot before any extraction. This is the first implementation gate, not an owner card to answer now.

## 7. What exists, what does not

| Item | Exists today? | Evidence |
|---|---|---|
| Base DSH at `a27af8b2` / `0.4.0-rc.1` | Yes | Installed profile; pinned planning; fork history contains the commit |
| Controlled shell | Yes, monolithic | 12 inline apps, 10 routes, 2 MCP servers, 1 tool |
| Will Run separate app plugin | Yes, enabled | `examples/will-run`; profile dependency |
| Base user administration | Fragments | Identity MCP, profile route, inline apps, account-service and harness-signup Workers |
| Local user-profile store and account Worker | Yes, as fragments | `aios_profiles`; `services/account-service`; `services/harness-signup` |
| General container resource manifest / snapshot | No | Store `pins: {}`; only docsRepo pin persisted; snapshot derived |
| App store / registry with install and publish | No | `aiosDesktopApps` is UI registration only; Discover points at `dsh-bundles` |
| Frozen shared app contract / kernel package | No | No separate kernel package; contract work not started |
| FlowGate installed or adopted | No | Candidate record `FLOWGATE-CANDIDATE-001`; not installed; engines mismatch |
| FlowGate test profiles | Not created for this work | Planned names `flowgate-dev` and `flowgate-dogfood`; daily `desktop` profile untouched |
| Separate service bundles | Yes | project-office, watchdog-admin, review-gate, dependency-hygiene, token-monitor, MCP integrations |

## 8. Decision requested

Proceed to the [core/app extraction plan](aios-core-app-extraction-plan-2026-12-30.md) as a gated Phase 2 planning change. Freeze the shared contract first, use Open Chat as the pilot, and do not start extraction until the owner decisions on containers, registry and base user administration are recorded. The first-deployment core is Harness + kernel/shell + FlowGate + containers + app store/registry + base user administration; FlowGate remains on its own candidate track because it is not adopted or installed yet.
