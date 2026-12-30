# AI OS base, plugin and app-shell plan — reconciliation with the pinned `ai-os-merge-docs` planning (DRAFT, 2026-12-30)

**Status:** DRAFT for owner review (task **T-857**, P-22 / G-192). It is **not** a formal plan under the repository plan standard, has no manifest or plan-gate approval, and authorizes no implementation, publish, deploy, install or profile mutation. It does **not** answer any of the 11 deferred P-22-01 questions and does **not** decide a registry or marketplace model.

**Supersedes** the earlier T-857 draft of the same day. That earlier draft treated this repository's `plans/` folder as the whole planning set and sketched a marketplace recommendation (a "curated app index over DSH plugin bundles" and four options). That was written without reading the pinned planning and is withdrawn; see §6.

**Owner direction (2026-12-30):** *"We are in the planning stage so we should have a clear plan of the Plugins and the base. Our software lets users create apps that are plugins with a UI shell."* The owner then pointed to `https://github.com/Glaude-Gode-Harness/ai-os-merge-docs`. Earlier direction recorded in [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json): the DeepSeek Harness repository is the main source of the software; our desktop is added to it; the rest of the integration is plugins; the 11 P-22-01 questions are deferred until a factual inventory of the controlled bundle and base/plugin split is produced and reviewed.

**Basis:** the pinned **`ai-os-merge-docs`** planning set (read in its pinned copy, the `ai-os-bundle` workspace) with its pinned DeepSeek Harness checkout at commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` (`0.4.0-rc.1`, MIT), `docs/pins.json` (68 pinned docs) and `capabilities/pins.json` (16 pins); and the live inventory [aios-base-plugin-inventory-2026-12-30.md](aios-base-plugin-inventory-2026-12-30.md) (T-856). Facts from code are labelled **live**; what the pinned documents define is labelled **design**; anything not checked is labelled **unverified**.

## 1. Correction to the record

My earlier answer — "there is no core plugin plan" — was wrong. It checked only `plans/` in `ai-os-desktop-2027` (distribution gate, agency foundation, repo rule guard, RuleGraph, users/groups). The core planning exists in the pinned `ai-os-merge-docs` workspace and covers:

- the **base harness** (M3.0: one installable DSH bundle with fixed intelligence, Coding Lab PM and request-pricing middleware) — designed, awaiting owner acceptance, not built;
- the **app model, app runbook and UI contract** (M2.5: one app = one project = one repo = `app.json` + `runbook.json` + `ui.json` = one registry entry = one listing; one shell; the Create App → Share state machine) — designed, no app built, no repo created, no marketplace listing;
- the **pinned capabilities** (16) — use, do not rebuild.

This document therefore does not propose a competing architecture. It reconciles the pinned planning with the **live** code in this workspace and lists the real gaps.

## 2. Where the planning already is (pinned `ai-os-merge-docs`)

| Document | What it defines | Status in the pinned set |
|---|---|---|
| `FOCUS.md` | Northstar: release the AI OS Desktop, packaged and downloadable, usable to make a vision real. Immediate goal: deploy the logic. M2.5 and M2 delivered for review; **M3.0 active: base harness bundle + request-pricing middleware** (T-737; budget scope G-169). | Projection; authoritative records in the MCP/governance DB |
| `BASE-HARNESS.md` | One DSH bundle `@local/dsh-aios-base-harness` v0.1.0, `engines.dsh: ^0.4.0-rc.1`, `dsh.bundle.patch`; DSH not forked. Ships **three things only**: (1) fixed intelligence — four agent presets `aios-lead` / `aios-planner` / `aios-worker` / `aios-reviewer` with fixed toolbelts, prompts, delegation, plan-mode and review policy and one fixed model route; (2) project management — reuse `@local/dsh-project-office` Coding Lab as a dependency; (3) request-pricing middleware — quote → plan approval → authorisation → ceiling → outcome acceptance; prices requests, not tokens; reuses the existing governance billing control plane. Does **not** ship a second chat/composer/view system/worktree/timeline/secret store/preset system; uses native DSH surfaces and pinned capabilities. | **M3.0 design recommendation; not built, not installed, not deployed** |
| `PLAN-M3-BASE-HARNESS.md` | Outcome, runbook, price and acceptance for building the base harness bundle. | **AWAITING OWNER ACCEPTANCE** — no work started, no bundle installed, no profile changed, no charge made |
| `PINNED-CAPABILITIES.md` + `capabilities/pins.json` | **16 pinned capabilities** to use, not rebuild: DSH Inspector/Developer tools, Worktree service + projection, Timeline, Forge, browser-use + Stagehand capture, `ui-conversation` (Conversation shell/app UI seam), credentials/user-questions/Watchdog vault, Deliverables (D0–D4), Plugin Manager/intake + subagent/readiness velocity, plan review + tool-execution gate, and others. | Pinned at `a27af8b2` / `0.4.0-rc.1` |
| `APP-RUNBOOK.md` | **One app = one project = one repo = one `app.json` = one `runbook.json` = one `ui.json` = one registry entry = one listing. One pattern.** Sequence: Create App → Import Plugin Template → Import Shell Template → Onboard/Research/Plan/Review/Build/Test → Present Deliverables (D0–D4) → Create Icon → Add To App Registry → Configure Marketplace Settings → Share. State machine: `intent → repo_created → plugin_imported → shell_imported → built → tested → delivered → icon_created → registered → listed → shared`; no skipping; no icon before it works; no registry before the gate; no listing before registry; no share before listing. Repo layout under `<appId>/`: `app.json`, `runbook.json`, `ui.json`, `AGENTS.md`, `plugin/`, `shell/`, `icon/`, `tests/`, `evidence/`, `generated/`. **The DSH plugin + shell template is the default app template**; the app is the plugin, plus metadata. No bespoke shells, no second repo layout. | **M2.5 design**; no app built, no repo created, no marketplace listing |
| `APP-UI-CONTRACT.md` | Every app gets **one shell: Chat + one view + one footer + one intent-driven user menu**. Chat is constant (never a second chat); one primary view (`canvas` or `browser`, optional `artifact`); header is app-specific; footer `Chat · PTT · Menu · User`; admin/dev chrome is not app chrome. Six verbs: register, render, report focus, request resource, open agent chat, declare readiness. Capabilities (`steerChat`, `createContainer`, `openBrowser`, `requestResource`, `captureScreen`) default off unless declared. `ui.json` validated by `app_ui@1` (`schemas/app_ui.schema.json`). Real DSH extension seam: `@deepseek-ai/dsh-client-ui-conversation` — app view as a Conversation View target, chat nodes via `conversation.chat.node`, etc. | M2.5 design; no UI code changed |
| `APP-MODEL.md` (source copy under `sources/ai-os-apps/.../strategy/`) | An app is one container with three faces: **Project** (build unit), **Plugin** (install unit), **Listing** (sell unit) — the same artefact in three contexts. Ten fields; reuse `bindings` for dependencies and derive `groups` from the namespace prefix. | Source strategy document |
| `REPO-MANAGEMENT-MCP.md` | One intermediary **`aios-repo`** MCP (namespaces `repo.*`, `auth.*`, `app.*`, `registry.*`, `marketplace.*`, `audit.*`) owning the worktree → commit → push → PR path, the app registry and marketplace records; build on pinned Worktree and Forge. | **M2.5 design; no MCP deployed, no repo created, no GitHub App installed** |
| `UI-CONVERSATION.md` | DSH Conversation registration seam for app chat and views (`ctx.uiConversation.events.register` / `.views.register` + `conversation.view` slot; `ui-chat` for chat). | Reference / pin |
| `docs/pins.json` | **68 pinned primary docs** from `deepseek-harness` at `a27af8b2` / `0.4.0-rc.1`, each with sha256. | Pinned 2026-12-28 |

## 3. The plan in one view — layers and what is live

**As designed by the pinned planning, mapped to what is live in the installed profile today:**

| Layer | Pinned planning says | Live today (inventory T-856) |
|---|---|---|
| **Base — DeepSeek Harness** | Upstream DSH, "everything is a plugin" (Cordis), MIT; pinned at `a27af8b2` / `0.4.0-rc.1`; **not forked**; pinned capabilities used natively. | Installed base `0.4.0-rc.1`; 10 `@deepseek-ai/*` bundles enabled; 20 more disabled/available. Upstream `master` was `0.4.1-alpha.1` on 2026-12-30. |
| **Base harness bundle (M3.0)** | One installable bundle `@local/dsh-aios-base-harness` with fixed intelligence (4 presets), Coding Lab PM, request-pricing middleware. | **Not built, not installed.** No `@local/dsh-aios-base-harness` in the profile, its `cordis.patch.yml` or the workspace; the project-office PM `@local/dsh-project-office` v0.29.0 is installed, but its packaging as a base-bundle dependency and the PM client half when inserted by another bundle are unverified (BASE-HARNESS §1). |
| **AI OS Desktop shell** | The pinned set assumes the AI OS Desktop as the user-facing shell (northstar: released, packaged, downloadable) and puts the app shell on DSH `ui-conversation` + `ui.json`. **It does not name a shell bundle, and does not mention `aiosDesktopApps`.** | Live controlled bundle **`@local/dsh-aios-desktop-native`** v0.1.0 (this workspace), enabled as **AI OS Desktop (Native)**; 12 built-in surfaces in a code-level `APPS` array; provides the Client service **`aiosDesktopApps`**; also the Watchdog chat window, Profile/Identity MCP, decision artifacts, Video Reviewer, etc. |
| **App plugins with a UI shell (M2.5)** | One app = one project = one repo = one `app.json`/`runbook.json`/`ui.json` + registry entry + listing; DSH plugin + shell template; one shell: chat + one view + footer + intent menu; six verbs; `aios-repo` MCP is the enforcement intermediary (not the prose). | **Partly live, different shape.** `aiosDesktopApps.register({...})` with launch kinds `window` / `companion` / `panel` / `action` is shipped and documented (`README.md`, `docs/APP_DEVELOPER_GUIDE.md`, `spec/desktop-shell-api.json`); working example **`examples/will-run`** (`@local/dsh-will-run`, enabled; Client registers a window app and pins a chat session; Host serves `/aios-will-run/shop`) and starter **`examples/hello-desktop-app`** (a DSH plugin: `package.json`, `index.js`, `client.js`, `cordis.patch.yml`, `icon.svg`, `locale/en.json`, docs). |
| **App creation / repo / registry / listing** | `aios-repo` MCP + app registry + marketplace namespaces; Create App → … → Share; `aios-repo` refuses writes without a change receipt; registry refuses invalid manifests; UI validator refuses a shell without chat/view/footer/user-menu. | **Not implemented.** No `aios-repo` MCP; no app registry; no app listing/marketplace; no app project template with `app.json` / `runbook.json` / `ui.json` (the starter lacks them); `examples/will-run` is a hand-built plugin bundle. The installed `pm_repo` is the Coding Lab multi-repo registry, not `aios-repo`. |
| **Capability / integration plugins** | Reuse native DSH capabilities and the Coding Lab; do not rebuild pinned capabilities. | 16 local/third-party bundles + Coding Lab (`@local/dsh-project-office` 0.29.0 = PM + "Plugin Marketplace" library page), Watchdog admin, review gate, dependency hygiene, token monitor, race-team memory, Supabase/MCP, Microsoft Learn, REA, Copilot models, interactive learning, preview panel, older AI OS shells. |
| **Marketplace-named surfaces** | APP-RUNBOOK §7–8 designs registry then listing, owner-approved, no auto-publish, version pinned. Registry hosting/URL/publish authority are **not fixed** in the pinned set read. | Two existing surfaces, neither an AI OS app marketplace: (a) upstream DSH **plugin index / Discover** — configured to `Platform-Economics/dsh-bundles` `market/index.json`, remote **404** on 2026-12-30, local copy has **3** entries; (b) Coding Lab **"Plugin Marketplace"** page in `@local/dsh-project-office` — library API with **670** entries, **last ingest failed** (`dsh-rea` tools > 100). |

## 4. Gaps between the pinned plan and the live code (the reconciliation)

These are the facts a formal plan has to resolve; they are observations, not decisions.

1. **Two app-registration seams.** The pinned M2.5 plan puts the app shell on DSH's `ui-conversation` seam (`ctx.uiConversation.events.register` / `.views.register`, `conversation.view` slot, chat `ui-chat`) plus `ui.json` validated by `app_ui@1`. The live controlled bundle instead provides its own `aiosDesktopApps` Client service, and both examples register through it. The pinned planning set does not mention `aiosDesktopApps`; the code does not mention `ui-conversation`. **Unverified:** whether the installed base exposes the `@deepseek-ai/dsh-client-ui-conversation` APIs the pinned plan names, and whether `aiosDesktopApps` should be kept as the app-shell API, adapted onto the conversation seam, or replaced. A code check is needed before any formal plan chooses.
2. **No app repo template in the pinned shape.** `APP-RUNBOOK.md` fixes one layout (`app.json`, `runbook.json`, `ui.json`, `AGENTS.md`, `plugin/`, `shell/`, `icon/`, `tests/`, `evidence/`, `generated/`) and one state machine. `examples/hello-desktop-app` is a DSH plugin starter without `app.json` / `runbook.json` / `ui.json`; `examples/will-run` predates that layout. No Create App template or app repo creation path exists.
3. **No app registry, no `aios-repo` MCP, no listing.** All three are M2.5 design (`REPO-MANAGEMENT-MCP.md`: no MCP deployed, no repo created, no GitHub App installed). The only live registry-like surfaces are the DSH plugin manager/profile bundles, the Coding Lab board/repo registry (`pm_repo`), and the two marketplace-named plugin-library surfaces.
4. **Base harness is planned, not built.** `@local/dsh-aios-base-harness` does not exist in the profile or workspace; `PLAN-M3-BASE-HARNESS.md` awaits owner acceptance. Its packaging assumptions (Coding Lab as a dependency of the base bundle; PM client half; install into an isolated profile) are unverified per `BASE-HARNESS.md` §1.
5. **The shell bundle's own distribution is not defined in the pinned set read.** `BASE-HARNESS.md` defines the base harness bundle; `APP-RUNBOOK.md` defines app registry/listing; `FOCUS.md`'s northstar is a packaged, downloadable AI OS Desktop. How `@local/dsh-aios-desktop-native` itself is packaged, published, installed and versioned for users is not defined in the documents read (the installed profile is a local dev link, and several older AI OS shells are still enabled alongside it). Flagged for verification against the rest of `ai-os-merge-docs` (`FOCUS.md`, `REPORT.md`, `G0-DECISIONS.md`) before it is treated as a planning gap.
6. **No app permission/sandbox boundary in either the pinned plan's runtime or the live service.** The pinned plan declares capability booleans in `ui.json` and routes container/steer/capture through host approval; the live `aiosDesktopApps` registration is UI only, and a DSH plugin's Host half gets normal Host plugin capabilities. Neither is an app-level sandbox today.
7. **Ownership of the installed bundle set is undefined.** The live profile has 27 enabled bundles: 10 upstream, 1 controlled shell, 16 local/third-party (including the older `@local/dsh-aios-desktop` and `@local/dsh-aios-shell-studio`, and third-party adapters). The pinned planning does not assign these to "base", "ours" or "third-party".
8. **Version pin vs running install.** The pin is `a27af8b2` / `0.4.0-rc.1` with 68 pinned docs; the installed base reports `0.4.0-rc.1`; upstream `master` moved to `0.4.1-alpha.1`. Build-provenance of the running install beyond the version string was not verified.

## 5. What the pinned plan already fixes vs what is still open

**Fixed in the pinned design (not open for re-litigation unless the owner changes it):**

- DSH is the base and is not forked; the base harness is one installable bundle with three things only (fixed intelligence, Coding Lab PM, request-pricing middleware); price requests, not tokens.
- Pinned capabilities are used, not rebuilt (16 pins at `a27af8b2`).
- One app = one project = one repo = `app.json` + `runbook.json` + `ui.json` + one registry entry + one listing; one pattern; DSH plugin + shell template is the default app template; the app is the plugin plus metadata.
- One app shell: Chat + one view + one footer + one intent-driven user menu; six verbs; declared capabilities default off; no second chat, no custom shell, no admin chrome in apps; `ui.json` validated by `app_ui@1`; app chat/view registered through DSH `ui-conversation`.
- The sequence and gates: no skipping; no icon before the app works; no registry entry before the gate; no listing before registry; no share before listing; `aios-repo` MCP is the enforcement point; no direct GitHub writes.

**Still open (must not be invented by an agent):**

- Registry hosting, URL and publish authority — including the deferred P-22-01 items (e.g. D-OQ-06) which stay deferred; the earlier option list is withdrawn (§6).
- How the AI OS Desktop shell bundle itself is packaged, published, installed and updated (§4.5).
- Whether `aiosDesktopApps` is kept, adapted or replaced relative to `ui-conversation` / `ui.json` (§4.1).
- `aios-repo` MCP implementation and policy (M2.5 design → formal plan), app template, registry schema and listing flow.
- Ownership/licence register for the 16 local/third-party bundles and whether the older AI OS shell plugins are retired.
- Which milestone/scope comes next: M3.0 base harness acceptance/implementation, M2.5→build, or shell distribution.

## 6. What the earlier T-857 draft got wrong (superseded)

- It treated `ai-os-desktop-2027/plans/` as the whole planning set and missed the pinned `ai-os-merge-docs` set.
- It described the layer architecture as if newly derived (base → controlled shell → app plugins → capability plugins) without naming the **base harness** (`@local/dsh-aios-base-harness`), which is M3.0's design.
- It recommended a "curated app index over DSH plugin bundles" and listed four marketplace options, as if no app model or registry existed. The pinned M2.5 plan already fixes the app model, the one-app-one-repo pattern, the `aios-repo` intermediary and the registry → listing sequence (design only). The open question is narrower and later: **how the designed registry is implemented, hosted, addressed and who may publish** — deferred with the owner's questions.
- Its open questions repeated questions the pinned plan already answers (e.g. what an app is, whether the shell or the app is distributed). The questions that remain are in §7.

## 7. Next planning steps (recommendation only — not approved, no work authorized)

1. **Owner review** of [inventory T-856](aios-base-plugin-inventory-2026-12-30.md) and this reconciliation against the pinned planning; corrections go into the inventory.
2. **Verify the seam and the missing pieces** (read-only): does the installed base expose `ui-conversation` as `APP-UI-CONTRACT.md` §7.1 names it; is `aiosDesktopApps` documented anywhere in `ai-os-merge-docs`; what is the current state of `FOCUS.md`/`REPORT.md` on shell distribution. Record the findings before planning on top of them.
3. **Formal plan under the repository plan standard** for the next chosen scope. Candidates, in pinned-plan order: (a) **M3.0** base-harness acceptance and build (already has `PLAN-M3-BASE-HARNESS.md`, awaiting owner acceptance on the pinned side); (b) **M2.5 → build** of `aios-repo` MCP, app template, registry and listing; (c) the shell distribution model. No scope is selected here.
4. **Pilot**: bring `examples/hello-desktop-app` to the pinned app shape (a repo with `app.json` / `runbook.json` / `ui.json` + plugin) as the first app under the one-app-one-repo rule, once the template and seam are settled.
5. Only then revisit the deferred P-22-01 questions with facts and a plan in hand.

## 8. Open questions for the owner (open-ended — reply in any form)

These are for discussion; **none is a decision to record**.

- Does this reconciliation describe the plan you have in mind? Is anything in the pinned set superseded, or is there another `ai-os-merge-docs` document that should be in §2?
- Given the live code registers apps through `aiosDesktopApps` and the pinned M2.5 design registers them through DSH `ui-conversation` + `ui.json`: which should the first formal plan treat as the app-shell seam — keep `aiosDesktopApps` as the app API (and adapt it to the pinned contract), or move onto `ui-conversation`? What should the first app template be?
- Should the next formal plan be the M3.0 base harness (already priced and awaiting acceptance on the pinned side), the M2.5 app template/`aios-repo`/registry build, or the shell distribution model?
- Registry hosting/URL/publish authority: deferred with the P-22-01 questions; no default is proposed here.
- Which of the installed bundles are "ours", and should the older AI OS shells (`@local/dsh-aios-desktop`, `@local/dsh-aios-shell-studio`) be retired?
- Which local/third-party plugins need ownership/licence verification before anything is distributed?

## 9. What this draft deliberately does not do

- It does not record any answer to the 11 P-22-01 questions; they remain deferred by [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json).
- It does not select a registry/marketplace/repository model or a hosting URL; the earlier recommendation is withdrawn and no replacement is proposed.
- It does not authorize implementation, publish, deploy, install or profile mutation, and it is not a gated plan. A formal plan and owner approval are required before building any of it.

---

**Related records:** [inventory T-856](aios-base-plugin-inventory-2026-12-30.md); board tasks T-856 / T-857; owner deferral [2026-12-30-P-22-02.json](../../docs/updates/2026-12-30-P-22-02.json); deferred register [2026-12-30-P-22-01.json](../../docs/updates/2026-12-30-P-22-01.json); reconciliation audit §9.4.
