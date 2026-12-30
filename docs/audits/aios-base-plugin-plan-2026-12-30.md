# AI OS base, plugin and app-shell plan — DRAFT for owner review (2026-12-30)

**Status:** DRAFT planning note for owner review (task **T-857**, P-22 / G-192). It is **not** a formal plan under the repository plan standard, has no manifest or plan-gate approval, and authorizes no implementation, publish, deploy, install or profile mutation. It does **not** answer any of the 11 deferred P-22-01 questions and does **not** decide a registry or marketplace model.

**Owner direction (2026-12-30):** *"We are in the planning stage so we should have a clear plan of the Plugins and the base. Our software lets users create apps that are plugins with a UI shell."* Earlier direction recorded in [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json): the DeepSeek Harness repository is the main source of the software; our desktop is added to it; the rest of the integration is plugins; the 11 P-22-01 questions are deferred until a factual inventory of the controlled bundle and base/plugin split is produced and reviewed.

**Basis:** [aios-base-plugin-inventory-2026-12-30.md](aios-base-plugin-inventory-2026-12-30.md) (T-856) and the sources cited there. Facts below are from that inventory; proposals are labelled as proposals.

## 1. One-sentence architecture (as observed in the running system)

**DeepSeek Harness is the base; the AI OS Desktop is one controlled DSH bundle that provides the UI shell and an app registry (`aiosDesktopApps`); users create apps as DSH plugin bundles whose Client registers a UI shell through that service.**

That sentence matches what the code does today, and it is the planning frame for the base/plugin split:

| Layer | What it is | What it owns | Current examples | Owned by |
|---|---|---|---|---|
| **0. Base** | Upstream DeepSeek Harness (`deepseek-ai/deepseek-harness`, MIT, "everything is a plugin", Cordis) and its base bundles | DSH runtime: session store, agent loop, LLM adapters, plugin loader/manager, permissions/approval, credentials seam, base UI primitives, plugin index/Discover mechanism | `@deepseek-ai/dsh-base`, `dsh-web-app`, `dsh-desktop-host`, official experiment bundles | DeepSeek AI / upstream; we consume, we do not fork |
| **1. Controlled shell** | `@local/dsh-aios-desktop-native` (this workspace) — one DSH bundle added to the base profile | The AI OS Desktop environment: desktop home/footer/virtual desktops, chat surfaces, built-in apps, Admin/Watchdog/Profile/Project Manager/Video Reviewer windows, **and the `aiosDesktopApps` Client service** | this workspace; enabled as AI OS Desktop (Native) | us (controlled bundle) |
| **2. Apps = plugins with a UI shell** | User-created (or our) **DSH plugin bundles** whose Client injects `aiosDesktopApps` and registers an app descriptor; optional Host half for routes | The app's own UI shell (`window`/`companion`/`panel`/`action` launch), its own Host routes/state if needed, and its tile metadata | `@local/dsh-will-run` (`examples/will-run`, window launch + Host shop route); starter `examples/hello-desktop-app/` | app creator (user or us) |
| **3. Capability / integration plugins** | Other DSH plugins that extend the base or the shell but are not necessarily desktop apps | Project board/runbooks/reasoning watchdog (`@local/dsh-project-office`), owner approvals + credential boundary (`@local/dsh-watchdog-admin`), review gate, dependency hygiene, token monitor, memory, Supabase/MCP, Microsoft Learn, REA, Copilot models, interactive learning, preview panel, older AI OS shells | the 16 local/third-party bundles listed in the inventory | mixed: us / third-party |
| **4. Distribution / marketplace** | Ways a bundle gets discovered, installed and updated | Today: DSH plugin index/Discover (upstream bundle + configured index) and the Coding Lab Plugin Marketplace/library page (a plugin); **no app catalog over `aiosDesktopApps` apps** | DSH Discover configured to a Platform-Economics `dsh-bundles` index (remote 404; local copy 3 entries); `@local/dsh-project-office` library page (670 entries; last ingest failed) | not decided; to be planned |

## 2. The app-plugin contract — what "users create apps that are plugins with a UI shell" means in code

The contract is already shipped and documented; the planning task is to make it a **user-facing product**, not to invent it from scratch.

**An app plugin is a normal DSH Client plugin bundle.** Package and wiring (from `README.md`, `docs/APP_DEVELOPER_GUIDE.md`, `spec/desktop-shell-api.json`, `examples/will-run`, `examples/hello-desktop-app`):

1. **Bundle manifest** (`package.json`): `name`, `version`, `private`/licence, `icon`, `exports` (`.`, `./client`, `./cordis.patch.yml`, `./package.json`, `./locale/*.json`, `./icon`), `files`, `engines.dsh`, and `dsh: { bundle: { patch: './cordis.patch.yml' }, client: { platform: 'web', immediately: true, inject: [...] } }`.
2. **One additive profile row** in `cordis.patch.yml` (for example Will Run inserts one `will-run` row). The row makes the plugin loadable by the DSH plugin loader; the bundle is installed/enabled in the DSH profile like any other.
3. **Client module** (`./client`): returns `{ inject: ['slots', 'aiosDesktopApps'], apply(ctx) { ctx.effect(() => ctx.aiosDesktopApps.register({...}), '<id>.tile') } }`. The desktop subscribes live; dispose removes the tile. Built-in ids are reserved, duplicates throw, ids match `^[a-z0-9][a-z0-9._-]{1,63}$`.
4. **App descriptor** fields today: `id`, `title` (≤80 chars), `description`, `icon` (React component/element), `tone`, `glyph`, `player?` (Player Mode opt-in), `chat?` (`sessionId`/`label`/`title`, pins a DSH conversation beside the app), and `launch`.
5. **Launch kinds**: `window` — render a React component inside an AI OS desktop window (the in-desktop app kind; built-ins and `examples/hello-desktop-app` use it); `companion` — native right-Sidebar companion tab; `panel` — an existing plugin-owned DSH main panel; `action` — a plugin callback.
6. **Optional Host half** (`./index.js` / bundle row): a normal DSH Host plugin that can serve routes through DSH's `webServer` (Will Run serves `/aios-will-run/shop`) and use DSH services; a pure Client app can omit it.
7. **Supporting files**: `icon.svg`, `locale/`, docs, tests, build script.

**What exists today:** the service, the descriptor validation, four launch kinds, a starter (`examples/hello-desktop-app/`), the app developer guide (`docs/APP_DEVELOPER_GUIDE.md`), the shell API spec (`spec/desktop-shell-api.json`), and a real app plugin (`@local/dsh-will-run` in `examples/will-run/`, enabled in the profile).

**What does not exist yet (gaps, not failures):**

- No user-facing "create an app" project template/wizard beyond the repo examples; no user app workspace convention outside this repo.
- No app-level permission/sandbox/consent contract for third-party app plugins. A DSH Client plugin runs with the Client's context and, if it ships a Host half, DSH Host plugin capabilities; the `aiosDesktopApps` registration is UI only and is not a security boundary.
- No app version/update mechanism beyond the DSH plugin-bundle install/update path; no app-level rollback.
- No app catalog/marketplace over registered app descriptors; a user installs a plugin bundle and the tile appears.
- No declared dependency of an app plugin on the shell bundle version: `examples/will-run` says it requires `@local/dsh-aios-desktop-native` in its patch comment and `engines.dsh` pins DSH, but its package does not pin the shell service; a stronger app contract would state this.

## 3. Base / shell boundary — what "clear plan of the Plugins and the base" should settle

| Question | Current fact | Planning implication (proposal, not decision) |
|---|---|---|
| Is the base a fork or upstream? | Upstream `deepseek-ai/deepseek-harness` (MIT); installed base bundles `0.4.0-rc.1`; upstream `master` `0.4.1-alpha.1` at fetch | Consume upstream; do not fork. Pin the base version we support and record the upstream commit for each release; the installed profile is not pinned to a commit today. |
| What is ours? | `@local/dsh-aios-desktop-native` is the controlled shell bundle; `examples/will-run` is a separate app plugin in the same workspace; `@local/dsh-project-office`, `@local/dsh-watchdog-admin`, `@local/dsh-review-gate`, etc. are other local plugins | Define an owned-package register: which bundles we author/maintain, which are third-party, which are vendored/repackaged, which older shells remain. Owner decides; the inventory lists the candidates. |
| What is an "app" vs a "plugin"? | An app is a DSH plugin bundle's Client registering a UI shell through `aiosDesktopApps`; every app is a plugin, not every plugin is an app (capability/integration plugins may have no desktop UI shell) | Keep the naming precise: **app plugin** = DSH plugin bundle with a UI shell registered through `aiosDesktopApps`; **capability plugin** = plugin without a desktop app tile; **base** = upstream DSH. Use these terms in the app catalog and docs. |
| What does "app marketplace" list? | No app marketplace exists. The two marketplace-named surfaces are a DSH plugin index/Discover (upstream bundle, index configured to a 3-entry local feed with a 404 remote) and a Coding Lab plugin library page (670 entries, last ingest failed) | Do not build a new store until the owner decides what is being distributed. The smallest consistent unit is the DSH plugin bundle; an app catalog can be a curated index over app plugin bundles (metadata + pin + install/enable) rather than a second runtime. Recommendation below. |
| Where do users get the shell? | Profile bundle installed in the DSH profile; published nowhere; no publish authority or registry URL decided | Shell distribution is its own decision; a user cannot install an app plugin that injects `aiosDesktopApps` unless the shell bundle is present/active. Decide distribution of shell + apps together. |

## 4. Distribution and marketplace — facts, options and a recommendation

**Facts (see inventory §4):** no AI OS app marketplace exists. DSH's built-in plugin index/Discover is an upstream mechanism configured to `Platform-Economics/dsh-bundles` `market/index.json`; that remote URL returned 404 on 2026-12-30; a local clone's index has 3 plugin entries. The Coding Lab Plugin Marketplace sidebar page belongs to `@local/dsh-project-office` and reads a library API with 670 entries; its last ingest failed on a `dsh-rea` tool-count limit. Neither surface knows about `aiosDesktopApps` apps as a category.

**Options (for owner decision; no option is selected here):**

1. **Curated app index over DSH plugin bundles (recommended starting point).** Keep one distribution unit — the DSH plugin bundle (a git repo/commit/path or a package) — and add an owner-curated index that lists app plugins with their descriptor metadata (id, title, icon, description, launch kind, permissions, source pin, compatible shell/base versions). Install remains DSH plugin install/enable; the shell's `aiosDesktopApps` draws the tile. This reuses the existing plugin model and avoids a second runtime and registry. Requires: index owner/URL, metadata schema, source pinning, review/approval before listing, owner-approved publish route (Watchdog + phone OTP is **not implemented**; G-176/T-787 planned).
2. **Extend the existing Coding Lab Plugin Marketplace/library** with an app-plugin category. Reuses its library service and UI; currently 670 entries with a failed last ingest, the page belongs to `@local/dsh-project-office`, and it is a plugin-library model, not an app catalog. Ownership/boundary between the Coding Lab and the AI OS Desktop would need defining.
3. **Separate app catalog/store** with its own registry, accounts, install/update and publisher model. Largest design and security surface; only justified if apps must be independent of DSH plugin distribution; would need a new design, threat model and owner-approved plan.
4. **No catalog yet:** users create/install app plugins through the DSH plugin flow; the shell shows registered apps. Smallest step; gives no discovery/distribution experience.

**Recommendation (draft, for the owner to accept/reject/change):** start with **option 1** — make the app plugin the unit and add a curated index over plugin bundles; do not fork the base and do not build a separate runtime. Before any index or marketplace URL is chosen, the owner should decide (a) where the shell bundle and app plugins are hosted/published, (b) who may publish (owner-only vs approved publishers), (c) what metadata/permissions an app declares. The existing 404/ingest problems on the two marketplace-named surfaces should be treated as facts to resolve when that layer is planned, not as a working base for app distribution.

## 5. Lifecycle a user-facing app platform needs (proposed, not built)

1. **Create:** a user starts an app plugin from a template (the existing `examples/hello-desktop-app/` is the seed) — a DSH bundle with a Client module that injects `aiosDesktopApps`, a tile descriptor, icon/locale/docs, tests, and `engines.dsh`.
2. **Develop/test:** local DSH profile install/enable (today's plugin flow); `aiosDesktopApps.register` live registration; an app test checklist (the guide has one); optional Host half route tests.
3. **Preview/verify:** load the plugin in the shell; verify tile, launch kind, window/companion/panel behaviour, chat binding, Player Mode opt-in, icon/locale. No app-level permission prompt exists today.
4. **Share/publish:** bundle packaging, version, source pin, ownership/licence, and (if a catalog is chosen) owner-approved listing/publish. Watchdog owner approval + phone OTP step-up is **not implemented**; phone OTP exists only for signup/login and 2FA-bound approval is G-176/T-787 (planned). Any publish gate that relies on it must build it first.
5. **Install/enable/update/disable:** via DSH plugin management/profile bundles for now; app catalog install/enable/update/rollback is future. Disabling the shell removes the host of `aiosDesktopApps`; app plugins that require it should wait/fail clearly (the guide says a plugin that declares it as a hard dependency waits until the service exists).
6. **Remove:** dispose/uninstall the plugin; registered tile disappears on dispose.

## 6. Phased next steps (planning-stage recommendation)

1. **Owner reviews the facts** — [inventory T-856](aios-base-plugin-inventory-2026-12-30.md) and this draft (T-857); corrections go into the inventory. No decisions recorded yet.
2. **Owner answers the open-ended questions in §7** (free-form; not multiple choice). The lead records them as owner direction/decisions only when the owner states them.
3. **Write the formal plan** under the repo plan standard + manifest + independent plan review for the chosen scope (base pin, shell ownership, app template, distribution/index, permissions, publish gates). Nothing here is a substitute for that plan.
4. **Pilot** one app plugin (e.g., Will Run or a fresh starter) end-to-end through the chosen create → install → verify → (if chosen) publish path, with an honest list of what is local-only.
5. Only after that: reconsider the deferred P-22-01 questions (registry URL/hosting/publish authority, ship/hold/licence, etc.) with the facts and plan in hand.

## 7. Open questions for the owner (open-ended — reply in any form)

- Which bundles are **ours/controlled** besides `@local/dsh-aios-desktop-native`? Is `examples/will-run` (`@local/dsh-will-run`) part of the controlled product, and do the older `@local/dsh-aios-desktop` / `@local/dsh-aios-shell-studio` remain?
- What exactly should a user be able to create and share: a DSH plugin bundle containing a Client UI shell, one app per bundle or several apps per bundle, with or without a Host half? Should the shell provide an in-product "create app" flow, or is creating a plugin bundle a developer task?
- What does "app marketplace" mean in the product: a curated index of app plugin bundles (option 1), an extension of the Coding Lab library (option 2), a separate store (option 3), or no catalog yet (option 4)?
- Where will the shell bundle and app plugins be hosted/published, and who may publish? (No registry URL or publish authority is chosen or assumed here.)
- Which base version do we support/pin (installed 0.4.0-rc.1 vs upstream 0.4.1-alpha.1), and how do we track upstream "everything is a plugin" changes?
- What permission/consent model should an app plugin declare (UI only vs Host routes vs credentials/services), and what is the owner-approval route for publishing (Watchdog approval with phone OTP would first need G-176/T-787)?
- Which local/third-party plugins need ownership/licence verification before they are distributed or listed?

## 8. What this draft deliberately does not do

- It does not record any answer to the 11 P-22-01 questions; they remain deferred by [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json).
- It does not select a registry/marketplace/repository model; §4's recommendation is a proposal for owner decision.
- It does not authorize implementation, publish, deploy, install or profile mutation, and it is not a gated plan. A formal plan and owner approval are required before building any of it.

---

**Related records:** [inventory T-856](aios-base-plugin-inventory-2026-12-30.md); board tasks T-856 / T-857; owner deferral [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json); deferred register [2026-12-30-P-22-01.json](../../docs/updates/2026-12-30-P-22-01.json); reconciliation audit §9.4.
