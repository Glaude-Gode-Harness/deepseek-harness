/**
 * AI OS Desktop (Native) — DSH Web Client half.
 *
 * Native only:
 * - one sidebar.panellist entry and one keyed entry in the main slot;
 * - desktop window state is local UI state (no synthetic business data);
 * - navigation and session actions call the real ctx.layout / ctx.uiWorkspace;
 * - the AI OS visual system from the zip (uiShellTokens.ts) is scoped to this
 *   panel root as --aios-* custom properties, including its own dark/light
 *   presets; it never rewrites DSH theme variables or document theme classes;
 * - all visible copy is resolved through ctx.locale.
 *
 * Developer extensibility: the plugin provides the Client service
 * `aiosDesktopApps`. Any DSH plugin can inject it and register a desktop tile
 * whose launch is a native main panel, a callback, or a React window. The
 * desktop subscribes live and removes the tile when the registration is
 * disposed. See docs/APP_DEVELOPER_GUIDE.md.
 *
 * The developer API surfaces shown in the desktop come from the shipped
 * @deepseek-ai/dsh-client-ui-deliverables package and live Client/Host
 * inspection in DSH 0.4.0-rc.1. See spec/desktop-shell-api.json.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-aios-desktop-native',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useCallback, useEffect, useMemo, useRef } = React

    const NS = 'aiosNativeDesktop'
    const PANEL_ID = 'aios-desktop-native'
    const SPEC_VERSION = '1.0.0'
    // Host-owner demo mode (off by default). Set to true only for a deliberate
    // demo: the desktop then opens as the host owner with the host's workspace
    // and conversations, bypassing the local-profile gate and workspace scope.
    // Keep this false in normal operation so the local-profile start state holds.
    const OWNER_DEMO_MODE = false

    // Preserved verbatim from the supplied template (not rewritten).
    const AI_OS_UI_SHELL_DEVELOPER_SPEC_MD = "# AI OS Desktop Menu, Window & Developer UI Actions Specification\n\n**Version:** 1.0  \n**Status:** Active Shell Architecture Standard  \n**Scope:** Desktop Shell, Admin & User Overlay Menus, Full-Screen App Canvas, Compact Notification Canvas, Plugin Manifests, and Governance Reconciliation\n\n---\n\n## 1. Overview\n\nThe AI OS Desktop uses a unified **Menu, Window & UI Action Shell** inspired by desktop operating systems and plugin architectures (such as ChatGPT plugin actions). Instead of hard-coding separate modal logic for every tool, every **App**, **Notification**, and **Menu** is declared through a **Developer UI Action Manifest** and loaded by the same Shell Window Manager across **Desktop**, **Browser Chat**, and **Developer Chat**.\n\nThis lets both platform engineers and enrolled developers create, preview, and launch governed applications on the fly using structured data contracts and runbook gates.\n\n---\n\n## 2. Resolved Desktop Shell Behavior & Governance Reconciliation\n\nChecking against the existing AI OS Governance Service (`shared/governanceTypes.ts` and `server/governanceService.ts`), the desktop shell enforces the following resolved layout and control contract:\n\n1. **Settings Gear Icon (Bottom-Left) → Left-Side Admin Overlay Menu**\n   - `Class`: `Menus` | `Sub Class`: `admin_left_drawer` | `Target`: `Left Side` | `Action`: `Left Click`\n   - Hosts administrative and platform controls: **Style Sheet Controls** (`Style Sheet`, `Verbosity 0–10`, `White Space 0–10`, `Max Actions Per Screen 0–100`), Viewport Mode (`Desktop` / `Mobile`), **UI Shell Spec & Docs**, **Developer Lab**, **Platform Owner Pricing & Approvals**, and **System Configuration**.\n\n2. **Hamburger Icon (Bottom-Right) → Right-Side User Overlay Menu**\n   - `Class`: `Menus` | `Sub Class`: `user_right_drawer` | `Target`: `Right Side` | `Action`: `Left Click`\n   - Hosts operator and consumer controls: **Product Marketplace & Velocity**, **Visual Mode**, **Workspace Apps**, **Voice Personalization**, **DISC Profile**, and Account actions.\n\n3. **Full-Screen App Canvas (`Class: App`, `Target: Center`)**\n   - All applications (Developer Lab, Product Marketplace, Workspace Apps, and on-the-fly Developer Plugins) open **full-screen in the Canvas** above the persistent AI OS Voice/PTT footer.\n   - Launch eligibility is verified against backend product entitlements (`/api/governance/*`), keeping voice, chat, and UI enforcement identical.\n\n4. **Compact Notification Canvas (`Class: Notifications`, `Target: Center`)**\n   - Alerts, system status notices, and **single-action component UI elements** (such as explicit 24-hour Boost consent or Runbook approval checkpoints) open in a **smaller focused notification canvas** rather than taking over the entire workspace.\n   - Never triggers automatic billing; requires explicit user confirmation for Boost activation or paid subscription purchase.\n\n5. **Contextual Desktop Actions (`Action: Right Click`, `Target: Hover`)**\n   - Desktop icons and workspace items support `Left Click` for primary launch and `Right Click` for a floating opaque-glass context menu (`Inspect UI Action Manifest`, `Open Full-Screen App`, `Preview Notification Canvas`, `Open Shell Spec`).\n\n---\n\n## 3. Developer UI Actions Specification\n\n### 3.1 Classes, Modes, Sub Classes, Targets & Actions\n\n| Dimension | Allowed Values | Shell Runtime Behavior |\n|---|---|---|\n| **Classes** | `App`, `Notifications`, `Menus` | Selects the shell window container (Full-Screen Canvas, Compact Notification Canvas, or Side/Hover Menu). |\n| **Mode** | `Desktop`, `Mobile` | Adapts container geometry: side drawers become full-width edge sheets on `Mobile`; hover menus become bottom sheets. |\n| **Sub Classes** | **App:** `workspace_app`, `developer_tool`, `marketplace_plugin`, `live_preview`<br>**Notifications:** `alert`, `single_action`, `consent_gate`, `status_notice`<br>**Menus:** `admin_left_drawer`, `user_right_drawer`, `context_menu`, `hover_inspector` | Determines header chrome, sandbox flags, single-action footer layout, and governance hooks. |\n| **Target** | `Center`, `Right Side`, `Left Side`, `Hover` | Anchors the rendered window surface in the OS shell. |\n| **Action** | `Left Click`, `Right Click` | Binds primary invocation vs. secondary context/inspection behavior. |\n\n### 3.2 Style Sheet Controls\n\nEvery manifest declares default presentation ergonomics, and the Admin Drawer can adjust global shell controls live:\n\n| Control | Range / Values | Runtime Effect |\n|---|---|---|\n| **Style Sheet** | `aios-opaque-glass`, `aios-high-contrast`, `aios-compact-ops` | Switches surface opacity, border luminance, and typographic contrast tokens. |\n| **Verbosity** | `0–10` | `0–3`: minimal titles & icons; `4–7`: balanced summaries; `8–10`: full schemas, gate details & trace metadata. |\n| **White Space** | `0–10` | Dynamically adjusts container padding (`p-3` → `p-8`) and item gaps (`gap-2` → `gap-6`). |\n| **Max Actions Per Screen** | `0–100` | Caps simultaneously visible action buttons on any screen; excess actions fold cleanly into an overflow menu. |\n\n### 3.3 Resources\n- **Storage**: Scoped persistence (`workspace_local`, `governed_records`, `ephemeral_session`) with guaranteed preservation of customer deliverables after any 24-hour Boost expires.\n- **Publishing**: Lifecycle states `private_draft` → `team_internal` → `marketplace_review` → `marketplace_public` (consumer distribution requires Developer Intelligence enrollment + Platform Owner approval).\n\n### 3.4 Screens (Artifacts + Structured Data)\n- **Desktop**: Voice orb, Desktop Icons (`Developer`, `Apps`), Left Admin Drawer, Right User Drawer, Full-Screen App Canvas, and Compact Notification Canvas.\n- **Browser Chat**: Split Developer Chat + Live Browser sandbox (`DeveloperLabBrowserView`).\n- **Developer Chat**: Split Planner Chat + Interactive Canvas (`DeveloperLabPlannerView`) + Shell Spec & UI Action Builder (`DeveloperLabSpecView`).\n\n### 3.5 Data\n- **Sources**: Personal Advisor Knowledge Graph, Workspace Work Records, Governed Connectors.\n- **Structured Inputs**: Typed JSON schema validated before action dispatch.\n- **Structured Outputs**: Typed JSON/artifact payloads saved to workspace history.\n\n### 3.6 Runbooks\nEvery plugin workflow declares a governed Runbook:\n- **Skills**: Named capabilities invoked by the app or agent.\n- **Steps**: Deterministic ordered execution steps emitted to the Trajectory log.\n- **Gates**: Required Readiness Factors (`goal_clarity`, `dependency_readiness`, `resolved_concerns`, `validated_handoffs`, `available_resources`, `required_approvals`, `active_gates`). Planning gaps are always resolved without requiring purchase.\n- **Actions**: Concrete shell window dispatches or governed backend tool calls.\n- **Rewards**: Earned execution stage progression, unlocked parallel agent eligibility (up to tier ceiling), and preserved structured outputs.\n\n---\n\n## 4. Reference Developer Manifest (JSON)\n\n```json\n{\n  \"id\": \"aios.app.revenue-readiness\",\n  \"version\": \"1.0.0\",\n  \"title\": \"Revenue Readiness & Gate Console\",\n  \"uiClass\": \"App\",\n  \"mode\": \"Desktop\",\n  \"subClass\": \"marketplace_plugin\",\n  \"target\": \"Center\",\n  \"action\": \"Left Click\",\n  \"requiredTier\": \"small_business_advisor\",\n  \"styleSheetControls\": {\n    \"styleSheet\": \"aios-opaque-glass\",\n    \"verbosity\": 7,\n    \"whiteSpace\": 6,\n    \"maxActionsPerScreen\": 16\n  },\n  \"resources\": {\n    \"storageScope\": \"governed_records\",\n    \"storageNamespace\": \"aios.plugins.revenue-readiness\",\n    \"publishingChannel\": \"marketplace_review\",\n    \"requiresDeveloperEnrollment\": true\n  },\n  \"screens\": {\n    \"hosts\": [\"Desktop\", \"Browser Chat\", \"Developer Chat\"],\n    \"artifactType\": \"canvas_app\",\n    \"structuredDataSchema\": \"{ projectId: string, readinessPct: number, deliverables: string[] }\"\n  },\n  \"data\": {\n    \"sources\": [\"knowledge_graph\", \"workspace_records\"],\n    \"structuredInputs\": { \"goal\": \"string\", \"frictionPoints\": \"string[]\" },\n    \"structuredOutputs\": { \"executionPlan\": \"string[]\", \"readinessDeltaPct\": \"number\" }\n  },\n  \"runbooks\": {\n    \"skills\": [\"advisor.validate_concept\", \"advisor.create_plan\"],\n    \"steps\": [\"Inspect open concerns\", \"Validate founder answers\", \"Emit structured plan\"],\n    \"gates\": [\"goal_clarity\", \"dependency_readiness\", \"resolved_concerns\", \"validated_handoffs\"],\n    \"actions\": [\"app.launch.fullscreen_canvas\", \"workflow.execute_contract\"],\n    \"rewards\": [\"Earned execution stage unlock\", \"Preserved plan deliverable\"]\n  }\n}\n```\n"
    const AI_OS_SHELL_FULL_SPEC_MD = "# AI OS Desktop Menu, Window & Developer UI Actions Specification (v1.0)\n\n## 1. Executive Purpose & OS Shell Model\nThe **AI OS UI Shell** treats every **App**, **Notification**, and **Menu** as a declarative, schema-driven plugin surface—combining desktop OS window orchestration with ChatGPT-style plugin actions and structured data contracts. Because every surface is described by a validated **Developer UI Action Manifest**, users and enrolled developers can compose, preview, and launch new applications on the fly across **Desktop**, **Browser Chat**, and **Developer Chat** without writing bespoke window plumbing.\n\n---\n\n## 2. Desktop Shell Layout & Governance Reconciliation\nTo resolve desktop control clarity while honoring existing **AI OS Governance Policies**:\n\n| Shell Region | Trigger | UI Class | Sub Class | Target | Governance Rule |\n|---|---|---|---|---|---|\n| **Left Side Admin Overlay** | Bottom-left **Settings Gear** icon | `Menus` | `admin_left_drawer` | `Left Side` | Houses platform/admin controls: Style Sheet Controls, Owner Pricing, System Config, Shell Spec & Docs, and Developer Lab. |\n| **Right Side User Menu** | Bottom-right **Hamburger** icon | `Menus` | `user_right_drawer` | `Right Side` | Houses consumer & operator shortcuts: Marketplace & Velocity, Voice Settings, DISC Profile, Visual Mode, Apps, and Account actions. |\n| **Full-Screen App Canvas** | Desktop Icon / Menu / Voice or Chat Tool | `App` | `workspace_app` · `developer_tool` · `marketplace_plugin` · `live_preview` | `Center` | Opens 100% width × full desktop height above the persistent AI OS Voice Footer. Checked against backend product entitlements on launch. |\n| **Compact Notification Canvas** | Alerts / Consent Gates / Single-Action UI | `Notifications` | `alert` · `single_action` · `consent_gate` · `status_notice` | `Center` | Opens a focused, smaller canvas card for alerts and single-action UI components (e.g., 24-hour Boost explicit consent or Runbook gate approval) without replacing the full desktop. |\n| **Contextual Hover / Right-Click Menu** | Right-click on Desktop Icons or Artifacts | `Menus` | `context_menu` · `hover_inspector` | `Hover` | Exposes secondary actions (Inspect Manifest, Open Full-Screen, Send Notification, Pin) without cluttering primary screens. |\n\n### Governance Policy Alignment\n1. **Unified Entitlements Across Voice, Chat & UI**: All `AssistantUIAction` dispatches and Developer UI Actions pass through the same backend entitlement check (`/api/governance/*`).\n2. **Planning-First Rule**: A UI Action may never bypass Readiness Gates or pitch an upgrade to solve an incomplete planning concern.\n3. **24-Hour Boost Consent via Notification Canvas**: Boost activation always renders inside a `Notifications / consent_gate` compact canvas showing exact expiration time, optional post-Boost price, zero automatic charge, and explicit approve/decline controls.\n4. **Product Boundaries**: Consumers discover, activate, and launch approved `App` manifests; creating, packaging, and publishing new marketplace plugins requires separate **Developer Intelligence** enrollment and Platform Owner approval.\n\n---\n\n## 3. Developer UI Actions Schema\n\n### 3.1 Core Taxonomy\n- **Classes**: `App` | `Notifications` | `Menus`\n- **Mode**: `Desktop` | `Mobile`\n  - On `Desktop`: `Left Side` and `Right Side` menus render as translucent opaque-glass side drawers; `App` opens full-screen above the PTT footer; `Notifications` renders as a compact centered card (`max-w-md`).\n  - On `Mobile`: `Left Side` / `Right Side` drawers adapt to full-width edge sheets; `Hover` promotes to a bottom action sheet; `Max Actions Per Screen` tightens automatically to protect ergonomics.\n- **Sub Classes**:\n  - `App`: `workspace_app`, `developer_tool`, `marketplace_plugin`, `live_preview`\n  - `Notifications`: `alert`, `single_action`, `consent_gate`, `status_notice`\n  - `Menus`: `admin_left_drawer`, `user_right_drawer`, `context_menu`, `hover_inspector`\n- **Target**: `Center` | `Right Side` | `Left Side` | `Hover`\n- **Action**: `Left Click` (primary launch/execute) | `Right Click` (secondary context menu / inspect manifest)\n\n---\n\n## 4. Style Sheet Controls (Runtime Ergonomics)\nDevelopers declare defaults in their manifest, and workspace admins can tune shell ergonomics live from the **Left-Side Admin Drawer**:\n- **Style Sheet**: `aios-opaque-glass` (default dark navy-slate glass), `aios-high-contrast`, `aios-compact-ops`\n- **Verbosity (0–10)**:\n  - `0–3`: Minimal — titles, primary values, and icon triggers only.\n  - `4–7`: Balanced — concise descriptions, checkpoints, and status context.\n  - `8–10`: Diagnostic — full data contracts, schema previews, and runbook gate metadata.\n- **White Space (0–10)**: Scales container padding, vertical spacing rhythm, and card breathing room cleanly without breaking viewport bounds.\n- **Max Actions Per Screen (0–100)**: Hard shell-enforced ceiling on visible interactive buttons per surface. When a plugin registers more actions than allowed, overflow actions are automatically folded into a secondary `More` drawer.\n\n---\n\n## 5. Resources, Screens & Data Contracts\n- **Resources**:\n  - `Storage`: Scoped persistence namespaces (`workspace_local`, `governed_records`, `ephemeral_session`) preserving work records across sessions and after Boost expiration.\n  - `Publishing`: Lifecycle states `private_draft` → `team_internal` → `marketplace_review` → `marketplace_public`.\n- **Screens (Artifacts + Structured Data)**:\n  - `Desktop`: Persistent voice orb, desktop shortcuts, left Admin drawer, right User drawer, full-screen App canvas, and compact Notification canvas.\n  - `Browser Chat`: Split Chat Developer + Live Browser runtime with execution traces and hot-reloaded HTML preview.\n  - `Developer Chat`: Split Chat Planner + Interactive Canvas (Slides, One-Pagers, JSON Code, and Shell Spec).\n- **Data**:\n  - `Sources`: Personal Advisor Knowledge Graph, Workspace Storage, Approved Connectors.\n  - `Structured Inputs`: Typed input schema validated before invoking any skill or workflow.\n  - `Structured Outputs`: Typed deliverables saved to Preserved Workspace Work Records.\n\n---\n\n## 6. Runbooks (Governed Execution Engine)\nEvery developer-defined UI Action binds to a declarative **Runbook**:\n1. **Skills**: Reusable intelligence or tool capabilities (e.g., `advisor.validate_concept`, `workspace.render_preview`).\n2. **Steps**: Ordered deterministic execution stages displayed in Trajectory traces.\n3. **Gates**: Required Readiness Factors (`goal_clarity`, `dependency_readiness`, `resolved_concerns`, `validated_handoffs`, `available_resources`, `required_approvals`, `active_gates`) that must pass before scaling concurrency or committing privileged actions.\n4. **Actions**: Concrete UI Shell or backend tool dispatches executed once gates pass.\n5. **Rewards**: Measurable outcomes unlocked upon completion—higher earned Execution Stage, unlocked parallel agent capacity (within authorized ceiling), or preserved workspace deliverables.\n"
    const DEVELOPER_UI_ACTION_SAMPLES = [{"id":"aios.shell.admin-menu","version":"1.0.0","title":"Admin Control Drawer","summary":"Left-side administrative overlay launched from the bottom-left Settings gear icon for style sheet controls, governance pricing, and system configuration.","uiClass":"Menus","mode":"Desktop","subClass":"admin_left_drawer","target":"Left Side","action":"Left Click","requiredTier":"base_intelligence","styleSheetControls":{"styleSheet":"aios-opaque-glass","verbosity":6,"whiteSpace":6,"maxActionsPerScreen":12},"resources":{"storageScope":"workspace_local","storageNamespace":"aios.admin.shell","publishingChannel":"team_internal","requiresDeveloperEnrollment":false},"screens":{"hosts":["Desktop","Developer Chat"],"artifactType":"drawer_menu","structuredDataSchema":"{ styleSheetControls: UIStyleSheetControls, mode: UIViewportMode }"},"data":{"sources":["governance_snapshot","shell_style_controls"],"structuredInputs":{"panel":"string","styleControls":"UIStyleSheetControls"},"structuredOutputs":{"appliedControls":"UIStyleSheetControls","auditId":"string"}},"runbooks":{"skills":["shell.style.configure","governance.owner.manage"],"steps":["Open Left Side Admin overlay from Settings gear","Adjust Style Sheet, Verbosity, White Space, or Max Actions","Apply constraints immediately across active Desktop and Canvas surfaces"],"gates":["available_resources","active_gates"],"actions":["menu.open.left_admin","style.apply_controls"],"rewards":["Consistent density & low-noise desktop ergonomics"]}},{"id":"aios.shell.user-menu","version":"1.0.0","title":"User Experience Drawer","summary":"Right-side user overlay menu launched from the bottom-right Hamburger icon for Voice, DISC profile, Apps, and Marketplace access.","uiClass":"Menus","mode":"Desktop","subClass":"user_right_drawer","target":"Right Side","action":"Left Click","requiredTier":"base_intelligence","styleSheetControls":{"styleSheet":"aios-opaque-glass","verbosity":5,"whiteSpace":6,"maxActionsPerScreen":10},"resources":{"storageScope":"workspace_local","storageNamespace":"aios.user.menu","publishingChannel":"marketplace_public","requiresDeveloperEnrollment":false},"screens":{"hosts":["Desktop"],"artifactType":"drawer_menu","structuredDataSchema":"{ userName: string, currentProduct: string, actions: UIAction[] }"},"data":{"sources":["user_profile","entitlements_service"],"structuredInputs":{"userId":"string"},"structuredOutputs":{"selectedSurface":"string"}},"runbooks":{"skills":["voice.personalize","workspace.launch"],"steps":["Trigger Hamburger button on bottom right","Render right-anchored opaque glass User Menu","Dispatch selected App or preference into Canvas"],"gates":["available_resources"],"actions":["menu.open.right_user"],"rewards":["Fast single-click navigation without obscuring active canvas context"]}},{"id":"aios.notify.boost-consent","version":"1.0.0","title":"24-Hour Boost Consent Gate","summary":"Compact notification canvas for explicit single-action user approval before activating a 24-hour Boost with automatic no-charge expiration.","uiClass":"Notifications","mode":"Desktop","subClass":"single_action","target":"Center","action":"Left Click","requiredTier":"base_intelligence","severity":"emerald","primaryActionLabel":"Approve & Activate 24h Boost","styleSheetControls":{"styleSheet":"aios-opaque-glass","verbosity":4,"whiteSpace":7,"maxActionsPerScreen":2},"resources":{"storageScope":"governed_records","storageNamespace":"aios.governance.trials","publishingChannel":"marketplace_public","requiresDeveloperEnrollment":false},"screens":{"hosts":["Desktop","Browser Chat","Developer Chat"],"artifactType":"notification_card","structuredDataSchema":"{ trialId: string, expiresAt: string, proposedPriceUsd: number, approved: boolean }"},"data":{"sources":["entitlements_service","audit_ledger"],"structuredInputs":{"productId":"ConsumerTierId","goalContext":"string"},"structuredOutputs":{"consentRecorded":"boolean","expiresAt":"ISO8601"}},"runbooks":{"skills":["governance.trial.consent"],"steps":["Display exact 24-hour expiration timestamp and optional monthly price","Confirm no automatic billing occurs","Capture explicit single-action user decision and log to audit ledger"],"gates":["required_approvals","active_gates"],"actions":["trial.consent.approve","trial.consent.decline"],"rewards":["Temporary capability & ceiling Boost with preserved work records"]}},{"id":"aios.app.revenue-readiness","version":"1.0.0","title":"Revenue Readiness & Gate Console","summary":"Full-screen Canvas application created on the fly to inspect readiness concerns, run structured data contracts, and advance project execution stages.","uiClass":"App","mode":"Desktop","subClass":"marketplace_plugin","target":"Center","action":"Left Click","requiredTier":"small_business_advisor","styleSheetControls":{"styleSheet":"aios-opaque-glass","verbosity":7,"whiteSpace":6,"maxActionsPerScreen":16},"resources":{"storageScope":"governed_records","storageNamespace":"aios.plugins.revenue-readiness","publishingChannel":"marketplace_review","requiresDeveloperEnrollment":true},"screens":{"hosts":["Desktop","Browser Chat","Developer Chat"],"artifactType":"canvas_app","structuredDataSchema":"{ projectId: string, readinessPct: number, deliverables: string[], gatesPassed: number }"},"data":{"sources":["knowledge_graph","workspace_records"],"structuredInputs":{"goal":"string","targetSegment":"string","frictionPoints":"string[]"},"structuredOutputs":{"executionPlan":"string[]","readinessDeltaPct":"number"}},"runbooks":{"skills":["advisor.validate_concept","advisor.create_plan"],"steps":["Load unresolved database concerns from Personal Advisor","Validate founder answers on value added, timing, friction, acquisition, and feedback","Emit structured plan deliverable and reevaluate earned Velocity"],"gates":["goal_clarity","dependency_readiness","resolved_concerns","validated_handoffs"],"actions":["app.launch.fullscreen_canvas","workflow.execute_contract"],"rewards":["Higher earned execution stage and parallel agent eligibility"]}}]
    const HOST_VERSION = '0.4.0-rc.1'
    const DELIVERABLES_PACKAGE = '@deepseek-ai/dsh-client-ui-deliverables'
    const DELIVERABLES_VERSION = '0.4.0-rc.1'
    const SIDECHAT_PACKAGE = '@deepseek-ai/dsh-client-ui-sidechat'
    const SIDECHAT_VERSION = '0.4.0-rc.1'
    const COMPANION_KIND = 'aios-companion'
    const COMPANION_ID = '@local/dsh-aios-desktop-native/companion'
    const DESKTOP_OPTION_KIND = 'aios-desktop-option'
    const DESKTOP_OPTION_ID = '@local/dsh-aios-desktop-native/desktop-option'
    const PROJECT_LAB_KIND = 'project-office-projects'
    const DESIGN_STORAGE_KEY = 'aios_native_shell_design_v1'
    const CUSTOM_VAULT_REFS_KEY = 'aios_native_watchdog_custom_credential_refs_v1'
    const WORK_MODE_STORAGE_KEY = 'aios.workmode.v1'
    const PLAYER_CHAT_STORAGE_PREFIX = 'aios.playerchat.v1.'
    const CHAT_OVERLAY_SIDE_STORAGE_KEY = 'aios.chat-overlay.side.v1'

    // Developer Mode is the full desktop with every tool and app. Player Mode
    // is the clean game-first stage: the player game with its own chat on the
    // left. The choice is remembered per browser profile.
    function readWorkMode() {
      try {
        const raw = globalThis.localStorage && globalThis.localStorage.getItem(WORK_MODE_STORAGE_KEY)
        return raw === 'player' ? 'player' : 'developer'
      } catch (error) {
        return 'developer'
      }
    }

    function rememberWorkMode(mode) {
      try {
        if (globalThis.localStorage) globalThis.localStorage.setItem(WORK_MODE_STORAGE_KEY, mode === 'player' ? 'player' : 'developer')
      } catch (error) { /* storage unavailable */ }
    }

    // Open Chat is a full-height side overlay. Which side it docks on is a
    // user/page preference (not a fixed layout decision): default right, and
    // the overlay header toggles + remembers left/right per browser profile.
    function readChatOverlaySide() {
      try {
        const raw = globalThis.localStorage && globalThis.localStorage.getItem(CHAT_OVERLAY_SIDE_STORAGE_KEY)
        return raw === 'left' ? 'left' : 'right'
      } catch (error) {
        return 'right'
      }
    }

    function rememberChatOverlaySide(side) {
      try {
        if (globalThis.localStorage) globalThis.localStorage.setItem(CHAT_OVERLAY_SIDE_STORAGE_KEY, side === 'left' ? 'left' : 'right')
      } catch (error) { /* storage unavailable */ }
    }

    // Player Mode gets its own clean game conversation, created the first time
    // the player enters Player Mode and remembered per app. The developer
    // conversation (with its audit/container content) never appears there.
    function readPlayerChatId(appId) {
      try {
        const raw = globalThis.localStorage && globalThis.localStorage.getItem(PLAYER_CHAT_STORAGE_PREFIX + appId)
        return typeof raw === 'string' && raw ? raw : ''
      } catch (error) {
        return ''
      }
    }

    function rememberPlayerChatId(appId, sessionId) {
      try {
        if (globalThis.localStorage && appId && sessionId) globalThis.localStorage.setItem(PLAYER_CHAT_STORAGE_PREFIX + appId, sessionId)
      } catch (error) { /* storage unavailable */ }
    }

    // Learn and Build are the learning session, so the game chat is exposed
    // beside the course. Play stays game-first and opens with chat closed.
    function playerChatOpenForView(view) {
      return view === 'learn' || view === 'build'
    }

    function readCustomVaultRefs() {
      try {
        const raw = globalThis.localStorage && globalThis.localStorage.getItem(CUSTOM_VAULT_REFS_KEY)
        const list = raw ? JSON.parse(raw) : []
        return Array.isArray(list)
          ? list.filter((ref) => typeof ref === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(ref)).slice(0, 64)
          : []
      } catch (error) {
        return []
      }
    }

    function rememberCustomVaultRef(ref) {
      if (typeof ref !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(ref)) return
      try {
        const list = readCustomVaultRefs()
        if (!list.includes(ref)) list.push(ref)
        if (globalThis.localStorage) globalThis.localStorage.setItem(CUSTOM_VAULT_REFS_KEY, JSON.stringify(list.slice(-64)))
      } catch (error) { /* storage unavailable */ }
    }

    // Host tokens observed in DSH 0.4.0-rc.1. They remain available to native
    // DSH contributions, but the AI OS Desktop canvas intentionally uses its
    // own scoped design system ported from docs/reference/ai-os-ui-shell/uiShellTokens.ts.
    const HOST_THEME_TOKENS = [
      '--dsw-alias-bg-base',
      '--dsw-alias-bg-layer-1',
      '--dsw-alias-bg-layer-2',
      '--dsw-alias-bg-overlay',
      '--dsw-alias-border-l1',
      '--dsw-alias-border-l2',
      '--dsw-alias-brand-primary',
      '--dsw-alias-label-primary',
      '--dsw-alias-label-secondary',
      '--dsw-alias-state-error-primary',
      '--dsw-alias-state-idle-primary',
      '--dsw-alias-state-success-primary',
      '--dsw-alias-state-warn-primary',
      '--dsw-specific-sidebar-fill',
    ]

    const STYLE_SHEETS = [
      { id: 'aios-opaque-glass', labelKey: 'design.sheetOpaque', descKey: 'design.sheetOpaqueDesc' },
      { id: 'aios-high-contrast', labelKey: 'design.sheetHigh', descKey: 'design.sheetHighDesc' },
      { id: 'aios-compact-ops', labelKey: 'design.sheetCompact', descKey: 'design.sheetCompactDesc' },
    ]

    const DEFAULT_STYLE_CONTROLS = {
      styleSheet: 'aios-opaque-glass',
      verbosity: 6,
      whiteSpace: 6,
      maxActionsPerScreen: 12,
    }

    const RADIUS_SCALES = {
      sharp: { label: 'Sharp', sm: '6px', md: '8px', lg: '10px', xl: '12px' },
      balanced: { label: 'Balanced', sm: '8px', md: '12px', lg: '16px', xl: '22px' },
      soft: { label: 'Soft', sm: '10px', md: '16px', lg: '22px', xl: '28px' },
    }

    const FONT_PAIRINGS = {
      'jakarta-dm': {
        label: 'Plus Jakarta Sans + DM Sans',
        display: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
        sans: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
        mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      },
      'outfit-dm': {
        label: 'Outfit + DM Sans',
        display: '"Outfit", ui-sans-serif, system-ui, sans-serif',
        sans: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
        mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      },
      'manrope-clean': {
        label: 'Manrope System',
        display: '"Manrope", ui-sans-serif, system-ui, sans-serif',
        sans: '"Manrope", ui-sans-serif, system-ui, sans-serif',
        mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      },
    }

    const ACCENT_SWATCHES = [
      { name: 'Emerald', hex: '#10b981', lightHex: '#059669' },
      { name: 'Cobalt', hex: '#38bdf8', lightHex: '#0284c7' },
      { name: 'Teal', hex: '#14b8a6', lightHex: '#0f766e' },
      { name: 'Indigo', hex: '#818cf8', lightHex: '#4f46e5' },
      { name: 'Amber', hex: '#f59e0b', lightHex: '#b45309' },
      { name: 'Rose', hex: '#fb7185', lightHex: '#e11d48' },
    ]

    const THEME_PRESETS = [
      {
        id: 'midnight-glass', name: 'Midnight Glass', mode: 'dark',
        description: 'Deep navy-slate desktop with opaque dark-glass panels and emerald accents.',
        recommendedStyleSheet: 'aios-opaque-glass', swatches: ['#080e1a', '#0b1322', '#10b981'],
        config: { mode: 'dark', presetId: 'midnight-glass', accentHex: '#10b981', canvasBgHex: '#080e1a', surfaceBaseHex: '#0b1322', glassOpacity: 0.88, glassBlurPx: 24, radiusScale: 'balanced', fontPairing: 'jakarta-dm', fontScale: 1, ambientMotion: true },
      },
      {
        id: 'daylight-porcelain', name: 'Daylight Porcelain', mode: 'light',
        description: 'Soft cool-porcelain desktop with frosted light-glass shells and deep emerald ink.',
        recommendedStyleSheet: 'aios-opaque-glass', swatches: ['#e9eef5', '#f8fafc', '#059669'],
        config: { mode: 'light', presetId: 'daylight-porcelain', accentHex: '#059669', canvasBgHex: '#e9eef5', surfaceBaseHex: '#f8fafc', glassOpacity: 0.88, glassBlurPx: 24, radiusScale: 'balanced', fontPairing: 'jakarta-dm', fontScale: 1, ambientMotion: true },
      },
      {
        id: 'arctic-studio', name: 'Arctic Studio', mode: 'light',
        description: 'Crisp architectural studio light surfaces with calibrated cobalt primary controls.',
        recommendedStyleSheet: 'aios-compact-ops', swatches: ['#edf2f7', '#ffffff', '#0284c7'],
        config: { mode: 'light', presetId: 'arctic-studio', accentHex: '#0284c7', canvasBgHex: '#edf2f7', surfaceBaseHex: '#ffffff', glassOpacity: 0.92, glassBlurPx: 20, radiusScale: 'sharp', fontPairing: 'manrope-clean', fontScale: 1, ambientMotion: true },
      },
      {
        id: 'warm-sandstone', name: 'Warm Sandstone', mode: 'light',
        description: 'Low-glare stone paper canvas with quiet frosted panels and deep teal accents.',
        recommendedStyleSheet: 'aios-opaque-glass', swatches: ['#eeece7', '#faf9f6', '#0f766e'],
        config: { mode: 'light', presetId: 'warm-sandstone', accentHex: '#0f766e', canvasBgHex: '#eeece7', surfaceBaseHex: '#faf9f6', glassOpacity: 0.9, glassBlurPx: 22, radiusScale: 'soft', fontPairing: 'outfit-dm', fontScale: 1, ambientMotion: true },
      },
      {
        id: 'obsidian-contrast', name: 'Obsidian Contrast', mode: 'dark',
        description: 'High-contrast dark operations console with crisp structural borders.',
        recommendedStyleSheet: 'aios-high-contrast', swatches: ['#050911', '#09111f', '#34d399'],
        config: { mode: 'dark', presetId: 'obsidian-contrast', accentHex: '#34d399', canvasBgHex: '#050911', surfaceBaseHex: '#09111f', glassOpacity: 0.96, glassBlurPx: 20, radiusScale: 'sharp', fontPairing: 'manrope-clean', fontScale: 1, ambientMotion: false },
      },
      {
        id: 'deep-cobalt', name: 'Deep Cobalt', mode: 'dark',
        description: 'Atmospheric midnight-indigo glass with calibrated sky-blue accents.',
        recommendedStyleSheet: 'aios-opaque-glass', swatches: ['#091022', '#0f1930', '#38bdf8'],
        config: { mode: 'dark', presetId: 'deep-cobalt', accentHex: '#38bdf8', canvasBgHex: '#091022', surfaceBaseHex: '#0f1930', glassOpacity: 0.88, glassBlurPx: 26, radiusScale: 'balanced', fontPairing: 'outfit-dm', fontScale: 1, ambientMotion: true },
      },
    ]

    const DEFAULT_DESIGN = Object.assign({}, THEME_PRESETS[0].config, DEFAULT_STYLE_CONTROLS, { customName: null })

    const TOKEN_CATEGORY_LABELS = {
      color_canvas: 'Canvas & Atmosphere',
      color_surface: 'Surfaces & Borders',
      color_text: 'Typography Ink',
      color_accent: 'Accent & Semantic',
      glass_elevation: 'Glass & Elevation',
      shell_geometry: 'UI Shell Geometry',
      shell_ergonomics: 'UI Shell Ergonomics',
      typography: 'Typography',
    }

    function clampInt(value, min, max, fallback) {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) return fallback
      return Math.max(min, Math.min(max, Math.round(parsed)))
    }

    function clampNumber(value, min, max, fallback) {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) return fallback
      return Math.max(min, Math.min(max, parsed))
    }

    function validHex(value, fallback) {
      return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback
    }

    function normalizeDesign(input) {
      const source = input && typeof input === 'object' ? input : {}
      const requestedPreset = THEME_PRESETS.find((preset) => preset.id === source.presetId)
      const mode = requestedPreset ? requestedPreset.mode : source.mode === 'light' ? 'light' : 'dark'
      const modeFallback = THEME_PRESETS.find((preset) => preset.mode === mode) || THEME_PRESETS[0]
      const custom = source.presetId === 'custom'
      const basePreset = custom ? modeFallback : requestedPreset || modeFallback
      const base = basePreset.config
      const selectedStyle = STYLE_SHEETS.some((sheet) => sheet.id === source.styleSheet)
        ? source.styleSheet
        : basePreset.recommendedStyleSheet || DEFAULT_STYLE_CONTROLS.styleSheet
      return {
        mode,
        presetId: custom ? 'custom' : basePreset.id,
        customName: typeof source.customName === 'string' && source.customName.trim() ? source.customName.trim() : null,
        accentHex: validHex(source.accentHex, base.accentHex),
        canvasBgHex: validHex(source.canvasBgHex, base.canvasBgHex),
        surfaceBaseHex: validHex(source.surfaceBaseHex, base.surfaceBaseHex),
        glassOpacity: clampNumber(source.glassOpacity, 0.72, 0.98, base.glassOpacity),
        glassBlurPx: clampInt(source.glassBlurPx, 8, 36, base.glassBlurPx),
        radiusScale: RADIUS_SCALES[source.radiusScale] ? source.radiusScale : base.radiusScale,
        fontPairing: FONT_PAIRINGS[source.fontPairing] ? source.fontPairing : base.fontPairing,
        fontScale: clampNumber(source.fontScale, 0.94, 1.08, base.fontScale),
        ambientMotion: typeof source.ambientMotion === 'boolean' ? source.ambientMotion : base.ambientMotion,
        styleSheet: selectedStyle,
        verbosity: clampInt(source.verbosity, 0, 10, DEFAULT_STYLE_CONTROLS.verbosity),
        whiteSpace: clampInt(source.whiteSpace, 0, 10, DEFAULT_STYLE_CONTROLS.whiteSpace),
        maxActionsPerScreen: clampInt(source.maxActionsPerScreen, 1, 100, DEFAULT_STYLE_CONTROLS.maxActionsPerScreen),
      }
    }

    function loadDesign() {
      try {
        if (typeof localStorage === 'undefined') return normalizeDesign(DEFAULT_DESIGN)
        const raw = localStorage.getItem(DESIGN_STORAGE_KEY)
        if (raw) return normalizeDesign(JSON.parse(raw))
      } catch (error) {
        // Local UI preference only; fall back to defaults.
      }
      return normalizeDesign(DEFAULT_DESIGN)
    }

    function createDesignStore() {
      let current = loadDesign()
      const listeners = new Set()
      const notify = () => {
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (error) { console.error('AI OS design listener failed', error) }
        }
      }
      return {
        getSnapshot: () => current,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          const normalized = normalizeDesign(next)
          if (JSON.stringify(normalized) === JSON.stringify(current)) return
          current = normalized
          try {
            if (typeof localStorage !== 'undefined') localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(current))
          } catch (error) {
            // Local UI preference only; persistence is optional.
          }
          notify()
        },
      }
    }

    function createDesktopBridge() {
      let pending = null
      let overlayOpen = false
      const listeners = new Set()
      const overlayListeners = new Set()
      const notify = () => {
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (error) { console.error('AI OS desktop bridge listener failed', error) }
        }
      }
      const notifyOverlay = () => {
        for (const listener of Array.from(overlayListeners)) {
          try { listener() } catch (error) { console.error('AI OS desktop overlay listener failed', error) }
        }
      }
      return {
        requestOpen(appId) {
          pending = { type: 'open', appId }
          notify()
        },
        requestOverlay() {
          if (overlayOpen) return
          overlayOpen = true
          notifyOverlay()
        },
        takePending() {
          const command = pending
          pending = null
          return command
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        openOverlay() {
          if (overlayOpen) return
          overlayOpen = true
          notifyOverlay()
        },
        closeOverlay() {
          if (!overlayOpen) return
          overlayOpen = false
          notifyOverlay()
        },
        isOverlayOpen: () => overlayOpen,
        subscribeOverlay(listener) {
          overlayListeners.add(listener)
          return () => { overlayListeners.delete(listener) }
        },
      }
    }

    function computeSpacing(whiteSpace) {
      const clamped = clampInt(whiteSpace, 0, 10, DEFAULT_STYLE_CONTROLS.whiteSpace)
      return {
        containerPadPx: Math.round(12 + clamped * 1.6),
        stackGapPx: Math.round(6 + clamped * 1.4),
      }
    }

    function verbosityMode(verbosity) {
      if (verbosity <= 3) return 'minimal'
      if (verbosity <= 7) return 'balanced'
      return 'diagnostic'
    }

    function parseHexRgb(hex) {
      const cleaned = String(hex || '').trim().replace(/^#/, '')
      const full = cleaned.length === 3 ? cleaned.split('').map((c) => c + c).join('') : cleaned.padEnd(6, '0').slice(0, 6)
      const num = Number.parseInt(full, 16)
      if (Number.isNaN(num)) return { r: 16, g: 185, b: 129 }
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
    }

    function hexToRgba(hex, alpha) {
      const { r, g, b } = parseHexRgb(hex)
      const clamped = Math.max(0, Math.min(1, alpha))
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + Number(clamped.toFixed(3)) + ')'
    }

    function shiftHexBrightness(hex, amount) {
      const { r, g, b } = parseHexRgb(hex)
      const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
      const toHex = (n) => clamp(n).toString(16).padStart(2, '0')
      return '#' + toHex(r + amount) + toHex(g + amount) + toHex(b + amount)
    }

    function relativeLuminance(hex) {
      const { r, g, b } = parseHexRgb(hex)
      const toLin = (c) => {
        const s = c / 255
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
      }
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
    }

    function getContrastRatio(hexA, hexB) {
      const l1 = relativeLuminance(hexA)
      const l2 = relativeLuminance(hexB)
      const lighter = Math.max(l1, l2)
      const darker = Math.min(l1, l2)
      return (lighter + 0.05) / (darker + 0.05)
    }

    function getContrastingForeground(bgHex) {
      return getContrastRatio(bgHex, '#ffffff') >= getContrastRatio(bgHex, '#09111f') ? '#ffffff' : '#09111f'
    }

    function themeWithMode(current, targetMode) {
      if (current.mode === targetMode) return current
      const targetPreset = THEME_PRESETS.find((preset) => preset.id === (targetMode === 'light' ? 'daylight-porcelain' : 'midnight-glass'))
      if (current.presetId !== 'custom') {
        return normalizeDesign(Object.assign({}, current, targetPreset.config, {
          fontPairing: current.fontPairing,
          radiusScale: current.radiusScale,
          ambientMotion: current.ambientMotion,
          fontScale: current.fontScale,
        }))
      }
      return normalizeDesign(Object.assign({}, current, {
        mode: targetMode,
        canvasBgHex: targetPreset.config.canvasBgHex,
        surfaceBaseHex: targetPreset.config.surfaceBaseHex,
      }))
    }

    function buildAiosTokenRecords(design) {
      const d = normalizeDesign(design)
      const isLight = d.mode === 'light'
      const font = FONT_PAIRINGS[d.fontPairing] || FONT_PAIRINGS['jakarta-dm']
      const radius = RADIUS_SCALES[d.radiusScale] || RADIUS_SCALES.balanced
      const { containerPadPx, stackGapPx } = computeSpacing(d.whiteSpace)
      const effectiveOpacity = d.styleSheet === 'aios-high-contrast'
        ? Math.min(0.98, d.glassOpacity + 0.07)
        : d.styleSheet === 'aios-compact-ops'
          ? Math.min(0.96, d.glassOpacity + 0.04)
          : d.glassOpacity
      const accentFg = getContrastingForeground(d.accentHex)
      const accentHover = isLight ? shiftHexBrightness(d.accentHex, -16) : shiftHexBrightness(d.accentHex, 18)
      const surfaceShell = hexToRgba(d.surfaceBaseHex, effectiveOpacity)
      const surfaceElevated = isLight
        ? hexToRgba('#ffffff', Math.min(0.98, effectiveOpacity + 0.05))
        : hexToRgba(shiftHexBrightness(d.surfaceBaseHex, 12), Math.min(0.96, effectiveOpacity + 0.03))
      const surfaceSubtle = isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255, 255, 255, 0.045)'
      const surfaceHover = isLight ? 'rgba(15, 23, 42, 0.075)' : 'rgba(255, 255, 255, 0.09)'
      const borderSubtle = d.styleSheet === 'aios-high-contrast'
        ? isLight ? 'rgba(15, 23, 42, 0.24)' : hexToRgba(d.accentHex, 0.36)
        : isLight ? 'rgba(15, 23, 42, 0.11)' : 'rgba(255, 255, 255, 0.11)'
      const borderStrong = isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(255, 255, 255, 0.2)'
      const textPrimary = isLight ? '#0f172a' : '#f1f5f9'
      const textSecondary = isLight ? '#334155' : '#cbd5e1'
      const textMuted = isLight ? '#64748b' : '#94a3b8'
      const canvasGrid = isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(148, 163, 184, 0.075)'
      const ambientA = isLight ? hexToRgba(d.accentHex, 0.14) : 'rgba(29, 78, 128, 0.32)'
      const ambientB = isLight ? 'rgba(56, 189, 248, 0.15)' : hexToRgba(d.accentHex, 0.17)
      const ambientC = isLight ? 'rgba(148, 163, 184, 0.18)' : 'rgba(56, 189, 248, 0.12)'
      const backdropScrim = isLight ? 'rgba(15, 23, 42, 0.24)' : 'rgba(0, 0, 0, 0.48)'
      const shadowSurface = isLight ? '0 16px 38px -12px rgba(15, 23, 42, 0.14)' : '0 18px 42px -12px rgba(0, 0, 0, 0.62)'
      const viewportMode = typeof window !== 'undefined' && window.innerWidth < 720 ? 'Mobile' : 'Desktop'
      const drawerWidth = viewportMode === 'Mobile' ? '100%' : '400px'
      const notifMaxWidth = viewportMode === 'Mobile' ? '94vw' : '460px'
      const rows = [
        ['--aios-canvas-bg', 'color.canvas.background', 'color_canvas', 'color', d.canvasBgHex],
        ['--aios-canvas-grid', 'color.canvas.grid', 'color_canvas', 'color', canvasGrid],
        ['--aios-ambient-a', 'color.canvas.ambientA', 'color_canvas', 'color', ambientA],
        ['--aios-ambient-b', 'color.canvas.ambientB', 'color_canvas', 'color', ambientB],
        ['--aios-ambient-c', 'color.canvas.ambientC', 'color_canvas', 'color', ambientC],
        ['--aios-surface-shell', 'color.surface.shell', 'color_surface', 'color', surfaceShell],
        ['--aios-surface-elevated', 'color.surface.elevated', 'color_surface', 'color', surfaceElevated],
        ['--aios-surface-subtle', 'color.surface.subtle', 'color_surface', 'color', surfaceSubtle],
        ['--aios-surface-hover', 'color.surface.hover', 'color_surface', 'color', surfaceHover],
        ['--aios-backdrop-scrim', 'color.surface.scrim', 'color_surface', 'color', backdropScrim],
        ['--aios-border-subtle', 'color.border.subtle', 'color_surface', 'color', borderSubtle],
        ['--aios-border-strong', 'color.border.strong', 'color_surface', 'color', borderStrong],
        ['--aios-text-primary', 'color.text.primary', 'color_text', 'color', textPrimary],
        ['--aios-text-secondary', 'color.text.secondary', 'color_text', 'color', textSecondary],
        ['--aios-text-muted', 'color.text.muted', 'color_text', 'color', textMuted],
        ['--aios-accent', 'color.accent.primary', 'color_accent', 'color', d.accentHex],
        ['--aios-accent-hover', 'color.accent.hover', 'color_accent', 'color', accentHover],
        ['--aios-accent-fg', 'color.accent.foreground', 'color_accent', 'color', accentFg],
        ['--aios-accent-soft', 'color.accent.soft', 'color_accent', 'color', hexToRgba(d.accentHex, isLight ? 0.11 : 0.15)],
        ['--aios-accent-border', 'color.accent.border', 'color_accent', 'color', hexToRgba(d.accentHex, isLight ? 0.34 : 0.38)],
        ['--aios-status-nominal', 'color.status.nominal', 'color_accent', 'color', isLight ? '#15803d' : '#34d399'],
        ['--aios-status-warning', 'color.status.warning', 'color_accent', 'color', isLight ? '#b45309' : '#fbbf24'],
        ['--aios-status-danger', 'color.status.danger', 'color_accent', 'color', isLight ? '#b91c1c' : '#fb7185'],
        ['--aios-glass-blur', 'elevation.glass.blur', 'glass_elevation', 'dimension', d.glassBlurPx + 'px'],
        ['--aios-glass-opacity', 'elevation.glass.opacity', 'glass_elevation', 'number', String(Number(effectiveOpacity.toFixed(2)))],
        ['--aios-shadow-surface', 'elevation.shadow.surface', 'glass_elevation', 'shadow', shadowSurface],
        ['--aios-shell-footer-height', 'shell.geometry.footerHeight', 'shell_geometry', 'dimension', '96px'],
        ['--aios-shell-drawer-width', 'shell.geometry.drawerWidth', 'shell_geometry', 'dimension', drawerWidth],
        ['--aios-shell-notif-max-width', 'shell.geometry.notificationMaxWidth', 'shell_geometry', 'dimension', notifMaxWidth],
        ['--aios-shell-radius-sm', 'shell.radius.sm', 'shell_geometry', 'dimension', radius.sm],
        ['--aios-shell-radius-md', 'shell.radius.md', 'shell_geometry', 'dimension', radius.md],
        ['--aios-shell-radius-lg', 'shell.radius.lg', 'shell_geometry', 'dimension', radius.lg],
        ['--aios-shell-radius-xl', 'shell.radius.xl', 'shell_geometry', 'dimension', radius.xl],
        ['--aios-shell-pad-container', 'shell.ergonomics.containerPadding', 'shell_ergonomics', 'dimension', containerPadPx + 'px'],
        ['--aios-shell-gap-stack', 'shell.ergonomics.stackGap', 'shell_ergonomics', 'dimension', stackGapPx + 'px'],
        ['--aios-shell-verbosity', 'shell.ergonomics.verbosity', 'shell_ergonomics', 'number', String(d.verbosity)],
        ['--aios-shell-max-actions', 'shell.ergonomics.maxActionsPerScreen', 'shell_ergonomics', 'number', String(d.maxActionsPerScreen)],
        ['--aios-shell-motion-ms', 'shell.ergonomics.motionDuration', 'shell_ergonomics', 'duration', d.ambientMotion ? '160ms' : '0ms'],
        ['--aios-font-display', 'typography.family.display', 'typography', 'fontFamily', font.display],
        ['--aios-font-sans', 'typography.family.sans', 'typography', 'fontFamily', font.sans],
        ['--aios-font-mono', 'typography.family.mono', 'typography', 'fontFamily', font.mono],
        ['--aios-font-scale', 'typography.scale.base', 'typography', 'number', String(Number(d.fontScale.toFixed(2)))],
      ]
      return rows.map((row) => ({
        name: row[0], path: row[1], category: row[2], categoryLabel: TOKEN_CATEGORY_LABELS[row[2]], type: row[3], value: row[4],
      }))
    }

    function aiosCssVariables(design) {
      const out = {}
      for (const token of buildAiosTokenRecords(design)) out[token.name] = token.value
      out['--aiosn-mode'] = design.mode
      return out
    }

    function aiosTokensToW3CJson(design) {
      const d = normalizeDesign(design)
      const tree = {
        $schema: 'https://tr.designtokens.org/format/',
        $metadata: {
          generator: 'AI OS Desktop (Native) · uiShellTokens.ts port',
          mode: d.mode,
          presetId: d.presetId,
          styleSheet: d.styleSheet,
          verbosity: d.verbosity,
          whiteSpace: d.whiteSpace,
          maxActionsPerScreen: d.maxActionsPerScreen,
          scope: '.aiosn-root',
        },
      }
      for (const token of buildAiosTokenRecords(d)) {
        const parts = token.path.split('.')
        let cursor = tree
        for (let index = 0; index < parts.length - 1; index += 1) {
          if (!cursor[parts[index]] || typeof cursor[parts[index]] !== 'object') cursor[parts[index]] = {}
          cursor = cursor[parts[index]]
        }
        cursor[parts[parts.length - 1]] = {
          $value: token.value,
          $type: token.type,
          $description: 'AI OS scoped token · ' + token.categoryLabel,
          $extensions: { 'com.aios.shell': { cssVariable: token.name, category: token.category } },
        }
      }
      return JSON.stringify(tree, null, 2)
    }

    function aiosTokensToCss(design) {
      const d = normalizeDesign(design)
      const lines = buildAiosTokenRecords(d).map((token) => '  ' + token.name + ': ' + token.value + ';')
      return [
        '/* AI OS Desktop (Native) — scoped AI OS design tokens, ported from shared/uiShellTokens.ts. */',
        '.aiosn-root[data-aiosn-mode="' + d.mode + '"][data-aiosn-preset="' + d.presetId + '"] {',
        ...lines,
        '}',
      ].join('\n')
    }

    const EN = {
      'panel': 'AI OS Desktop (Native)',
      'title': 'AI OS Desktop',
      'badgeNative': 'Native shell',
      'badgeInDesktop': 'In-desktop apps',
      'contractPill': 'Shell API 1.0.0',
      'showDesktop': 'Show desktop',
      'dock.show': 'Show app menu',
      'dock.hide': 'Hide app menu',
      'dock.aria': 'Desktop app menu docking',
      'desktopAria': 'AI OS Desktop applications',
      'windowsAria': 'Open desktop windows',
      'dockAria': 'AI OS Desktop taskbar',
      'dockOpen': 'Open {title}',
      'iconOpen': 'Open {title}',
      'closeWindow': 'Close {title}',
      'minimizeWindow': 'Minimize {title}',
      'maximizeWindow': 'Maximize {title}',
      'restoreWindow': 'Restore {title}',
      'errorTitle': 'The Native Desktop shell could not render.',
      'errorFallback': 'Reload DSH or disable AI OS Desktop (Native) in Plugins to recover.',

      'app.conversation.title': 'Conversation',
      'app.conversation.desc': 'Open the native DSH chat panel.',
      'app.api.title': 'API Specs & Developer Guide',
      'app.api.desc': 'Developer contract, slots, services, routes, and local sources.',
      'app.design.title': 'Design Settings',
      'app.design.desc': 'Open AI OS theme presets, style sheets, and native-scoped tokens.',
      'app.deliverables.title': 'Deliverables',
      'app.deliverables.desc': 'Open the native file-review guide.',
      'app.project-lab.title': 'Project Lab',
      'app.project-lab.desc': 'Open the native Project Lab tabs beside chat.',
      'app.plugins.title': 'Plugins',
      'app.plugins.desc': 'Open the native DSH Plugin Manager.',
      'app.actions.title': 'Native actions',
      'app.actions.desc': 'Test real Workspace and panel actions.',
      'app.chat-browser.title': 'Browser',
      'app.chat-browser.desc': 'Native DSH chat beside an in-desktop browser.',
      'app.chat-canvas.title': 'Canvas',
      'app.chat-canvas.desc': 'Native DSH chat beside an editable planning canvas.',
      'app.open-chat.title': 'Open Chat',
      'app.open-chat.desc': 'Native chat with Trajectory, Statistics, and reasoning analysis.',
      'app.project-manager.title': 'Project Manager',
      'app.project-manager.desc': 'Projects, readiness, token usage, and model cost.',
      'app.video-reviewer.title': 'Video Reviewer',
      'app.video-reviewer.desc': 'Record, play, and frame-review UI test videos and save review findings.',
      'app.profile.title': 'Profile',
      'app.profile.desc': 'Contact details, free API key, plan, and desktops.',
      'app.platform-accounts.title': 'User Manager',
      'app.platform-accounts.desc': 'Create and manage local users, roles, access, and web profiles.',
      'onboarding.dialogAria': 'Welcome to AI OS Desktop',
      'onboarding.welcomeTitle': 'Welcome to AI OS Desktop',
      'onboarding.poweredBy': 'powered by Glaude Gode',
      'onboarding.createAccount': 'Create Your Free Account',
      'onboarding.login': 'Login',
      'onboarding.previewNote': 'Phone verification is delivered by SMS through Twilio Verify. The free API key is a local preview key and is not connected to Cloudflare AI Gateway yet.',
      'onboarding.loginNoAccounts': 'No local account exists on this device yet. Create your free account first.',
      'onboarding.phoneTitle': 'Enter a U.S. phone number',
      'onboarding.phoneSignupBody': 'We will send a 6-digit verification code by SMS to your U.S. phone number.',
      'onboarding.phoneLoginBody': 'Enter the U.S. phone number for your existing account.',
      'onboarding.phoneLabel': 'U.S. phone number',
      'onboarding.phonePlaceholder': '(415) 555-0123',
      'onboarding.submit': 'Submit',
      'onboarding.sending': 'Sending…',
      'onboarding.back': 'Back',
      'onboarding.otpTitle': 'Enter your verification code',
      'onboarding.otpBody': 'Enter the 6-digit code we sent by SMS to {phone}.',
      'onboarding.otpLabel': 'Verification code',
      'onboarding.resend': 'Send a new code',
      'onboarding.resending': 'Sending…',
      'onboarding.verifying': 'Verifying…',
      'onboarding.createdTitle': 'Congratulations, your account has been created.',
      'onboarding.createdBody': 'Your free API key is ready.',
      'onboarding.apiKey': 'Free API key',
      'onboarding.copy': 'Copy',
      'onboarding.copied': 'Copied',
      'onboarding.copyFailed': 'Could not copy the key.',
      'onboarding.keyPreviewNote': 'Local preview key. It is not connected to Cloudflare AI Gateway yet.',
      'onboarding.setUpProfile': 'Set Up Your Profile',
      'onboarding.profileTitle': 'Set up your profile.',
      'onboarding.profileBody': 'Please enter your contact information.',
      'onboarding.firstName': 'First name',
      'onboarding.lastName': 'Last name',
      'onboarding.email': 'Email',
      'onboarding.activate': 'Activate Profile And Login',
      'onboarding.activating': 'Activating…',
      'onboarding.welcomeDesktopTitle': 'Welcome to your desktop.',
      'onboarding.welcomeDesktopBody': 'You have one desktop right now and that is known as User 1. Paid accounts can set up multiple users with up to 4 desktops.',
      'onboarding.continue': 'CONTINUE',
      'onboarding.requestsTitle': 'You have 50 free requests that you can submit to the AI OS.',
      'onboarding.tryOpenChat': 'TRY OPEN CHAT',
      'onboarding.aiGuidedTour': 'AI GUIDED TOUR',
      'onboarding.createFirstProject': 'CREATE YOUR FIRST PROJECT',
      'onboarding.continueDesktop': 'Continue to desktop',
      'onboarding.tourPending': 'AI Guided Tour content is next to be defined. It is not built yet.',
      'onboarding.projectPending': 'Create Your First Project is next to be defined. It is not built yet.',
      'onboarding.loading': 'Loading your profile…',
      'onboarding.unavailableTitle': 'Profile unavailable',
      'onboarding.retry': 'Retry',
      'onboarding.errorGeneric': 'Something went wrong. Try again.',
      'profile.loading': 'Loading your profile…',
      'profile.unavailable': 'Profile is unavailable. Complete onboarding to create an account.',
      'profile.admin': 'Admin',
      'profile.user': 'User',
      'profile.planFree': 'Free plan',
      'profile.planPaid': 'Paid plan',
      'profile.rolePlan': '{role} · {plan}',
      'profile.contact': 'Contact information',
      'profile.phone': 'Phone',
      'profile.email': 'Email',
      'profile.edit': 'Edit contact details',
      'profile.save': 'Save changes',
      'profile.saving': 'Saving…',
      'profile.saved': 'Profile saved.',
      'profile.apiKeyTitle': 'Free API key',
      'profile.apiKeyPreview': 'Local preview key. Not connected to Cloudflare AI Gateway yet.',
      'profile.showKey': 'Reveal',
      'profile.hideKey': 'Hide',
      'profile.copyKey': 'Copy key',
      'profile.copied': 'Copied',
      'profile.copyFailed': 'Could not copy the key.',
      'profile.profilesTitle': 'Profiles',
      'profile.desktopProfile': 'Desktop profile',
      'profile.desktopProfileActive': 'Using desktop profile',
      'profile.webProfile': 'Web profile',
      'profile.webProfileReady': 'Created · shares this account',
      'profile.webProfileNotCreated': 'Not created for this account yet. Ask an administrator to create it in User Manager.',
      'profile.openWebProfile': 'Open web profile',
      'profile.returnDesktopProfile': 'Return to desktop profile',
      'profile.webProfileBoundary': 'The web profile shares this account ID, API key, role, plan, and contacts. It hides desktop-only apps and does not provision a separate hosted DSH profile.',
      'profile.planTitle': 'Plan',
      'profile.planRequests': '{count} free requests included',
      'profile.planMetering': 'Gateway metering is not connected in this local preview. Cloudflare AI Gateway is the intended upstream.',
      'profile.desktopsTitle': 'Desktops',
      'profile.desktopActive': 'Active',
      'profile.desktopsFree': '1 desktop included on the Free plan. Paid accounts can set up to 4 desktops.',
      'profile.accountActions': 'Account',
      'profile.signOut': 'Sign out',
      'profile.signingOut': 'Signing out…',
      'profile.reset': 'Reset local onboarding',
      'profile.resetNote': 'Local preview only. This deletes the accounts and API keys on this device. Your Cloudflare account and gateway are not changed.',
      'profile.resetConfirm': 'Reset local data',
      'profile.resetCancel': 'Cancel',
      'profile.resetting': 'Resetting…',
      'profile.error': 'Profile request failed: {message}',
      'platformAccounts.heading': 'User Manager',
      'platformAccounts.subtitle': 'Users and profiles on this desktop.',
      'platformAccounts.localNote': 'Local preview accounts on this host, not a hosted SaaS tenant directory. Administrators can manage users here; regular users cannot. New signups are users by default. Local preview keys (aios_preview_…) are not connected to a hosted platform.',
      'platformAccounts.search': 'Search name, contact, or platform ID',
      'platformAccounts.refresh': 'Refresh accounts',
      'platformAccounts.loading': 'Loading account directory…',
      'platformAccounts.error': 'Could not load platform accounts: {message}',
      'platformAccounts.adminOnly': 'An active admin account is required to view the platform account directory.',
      'platformAccounts.empty': 'No local preview accounts exist on this host yet.',
      'platformAccounts.noMatches': 'No accounts match that search.',
      'platformAccounts.countOne': '1 account',
      'platformAccounts.countMany': '{count} accounts',
      'platformAccounts.active': 'Active',
      'platformAccounts.accountId': 'Unique platform ID',
      'platformAccounts.primaryContact': 'Primary contact',
      'platformAccounts.phone': 'Phone',
      'platformAccounts.email': 'Email',
      'platformAccounts.role': 'Role',
      'platformAccounts.plan': 'Plan',
      'platformAccounts.status': 'Account status',
      'platformAccounts.statusComplete': 'Complete',
      'platformAccounts.statusIncomplete': 'Profile setup incomplete',
      'platformAccounts.roleAdmin': 'Admin',
      'platformAccounts.roleUser': 'User',
      'platformAccounts.pending': 'Awaiting phone verification',
      'platformAccounts.disabled': 'Disabled',
      'platformAccounts.createdBy': 'Created by',
      'platformAccounts.createdBySelf': 'Self signup',
      'platformAccounts.webProfile': 'Web profile',
      'platformAccounts.webProfileReady': 'Created',
      'platformAccounts.webProfileMissing': 'Not created',
      'platformAccounts.profileDesktop': 'Desktop',
      'platformAccounts.apiKey': 'Local preview API key',
      'platformAccounts.apiKeyNote': 'Reveal or copy only when you need it. This key is for local preview use.',
      'platformAccounts.reveal': 'Reveal key',
      'platformAccounts.hide': 'Hide key',
      'platformAccounts.copyKey': 'Copy key',
      'platformAccounts.copyId': 'Copy ID',
      'platformAccounts.copied': 'Copied',
      'platformAccounts.copyFailed': 'Could not copy.',
      'platformAccounts.created': 'Created',
      'platformAccounts.phoneVerified': 'Phone verified',
      'platformAccounts.onboarded': 'Onboarded',
      'platformAccounts.workspace': 'Workspace',
      'platformAccounts.workspaceSet': 'Provisioned',
      'platformAccounts.workspaceNotSet': 'Not provisioned',
      'platformAccounts.lastUpdated': 'Last updated',
      'platformAccounts.manageNote': 'Role and access changes take effect on the user next login. You cannot change or disable the account you are signed in with. A user created here verifies their phone by choosing Login on the front door, then finishes their profile. Group roles are owner, admin, or customer membership labels; only a global admin manages groups here, and a group must keep its owner as an active owner.',
      'platformAccounts.newUser': 'New user',
      'platformAccounts.cancel': 'Cancel',
      'platformAccounts.createUser': 'Create user',
      'platformAccounts.creating': 'Creating…',
      'platformAccounts.createNote': 'Creates a pending local account with the selected role. The user verifies their phone with a Login OTP before they can sign in.',
      'platformAccounts.phone': 'U.S. phone number',
      'platformAccounts.email': 'Email',
      'platformAccounts.roleLabel': 'Role',
      'platformAccounts.promote': 'Make admin',
      'platformAccounts.demote': 'Make user',
      'platformAccounts.disable': 'Disable',
      'platformAccounts.enable': 'Enable',
      'platformAccounts.createWebProfile': 'Create web profile',
      'platformAccounts.webProfileNote': 'Shares this account, API key, role, plan, and contacts. Hides desktop-only apps; does not provision a separate hosted DSH profile.',
      'platformAccounts.selfNote': 'This is the account you are signed in with.',
      'platformAccounts.actionBusy': 'Saving…',
      'platformAccounts.actionDone': 'Saved.',
      'platformAccounts.userCreated': 'User created. They can verify with Login OTP.',
      'platformAccounts.webProfileCreated': 'Web profile created for this user.',
      'platformAccounts.groupCreated': 'Group created.',
      'platformAccounts.groupDeleted': 'Group deleted.',
      'platformAccounts.groupMembershipUpdated': 'Group membership updated.',
      'platformAccounts.userUpdated': 'User updated.',
      'platformAccounts.actionFailed': 'User action failed: {message}',
      'platformAccounts.webSurface': 'Web profile',
      'platformAccounts.webSurfaceNote': 'Sharing this account. Desktop-only items are hidden: Browser, Video Reviewer, Deliverables, Watchdog.',
      'platformAccounts.returnDesktop': 'Return to desktop profile',
      'platformAccounts.groupsTitle': 'Groups',
      'platformAccounts.newGroup': 'New group',
      'platformAccounts.groupName': 'Group name',
      'platformAccounts.groupType': 'Group type',
      'platformAccounts.groupDescription': 'Description (optional)',
      'platformAccounts.createGroup': 'Create group',
      'platformAccounts.groupCreateNote': 'Creates a typed group and makes you its owner. Group memberships here are local to this desktop preview; cross-device invitations require the hosted account service.',
      'platformAccounts.noGroups': 'No groups yet.',
      'platformAccounts.groupMembers': 'Members: {members}',
      'platformAccounts.groupNoMembers': 'No members',
      'platformAccounts.deleteGroup': 'Delete group',
      'platformAccounts.groupMemberships': 'Agency groups',
      'platformAccounts.addToGroup': 'Add to {group}',
      'platformAccounts.groupRoleFor': 'Role in {group}',
      'platformAccounts.groupOwner': 'Owner',
      'platformAccounts.groupAdmin': 'Admin',
      'platformAccounts.groupCustomer': 'Customer',
      'platformAccounts.removeFromGroup': 'Remove',
      'platformAccounts.groupTypeAgency': 'Agency',
      'platformAccounts.groupTypeAgents': 'Agents',
      'platformAccounts.groupOwnerProtected': 'Group owner (protected)',
      'platformAccounts.confirmDeleteGroup': 'Confirm delete group',
      'platformAccounts.cancelDeleteGroup': 'Cancel',
      'userMenu.profile': 'Profile',
      'userMenu.profileDesc': 'Contact details, free API key, plan, and desktops.',
      'desktops.freeMax': 'Paid accounts can set up to 4 desktops.',
      'desktops.freeNote': 'You have one desktop, User 1. Paid accounts can set up multiple users with up to 4 desktops.',
      'videoReviewer.note': 'Record the desktop while you or an agent drive the UI, then inspect the contact sheet and frames. Save review findings with the recording so the review is the source of truth.',
      'videoReviewer.agentNote': 'Agent-callable plugin: video_reviewer actions start, stop, status, list, review, save_review, list_reviews, get_review.',
      'videoReviewer.refresh': 'Refresh',
      'videoReviewer.recordTitle': 'Record a UI test',
      'videoReviewer.duration': 'Duration (seconds)',
      'videoReviewer.windowTitle': 'Window title (optional)',
      'videoReviewer.windowTitlePlaceholder': 'Leave empty for full desktop',
      'videoReviewer.start': 'Start recording',
      'videoReviewer.starting': 'Starting…',
      'videoReviewer.stop': 'Stop recording',
      'videoReviewer.stopping': 'Stopping…',
      'videoReviewer.recording': 'Recording',
      'videoReviewer.recorded': 'Recording complete',
      'videoReviewer.analyzing': 'Analyzing recording…',
      'videoReviewer.blackWarning': 'Recording is almost entirely black. The target window may be covered by another window or not capturable with gdigrab. Keep it visible and in front, or record the full desktop (leave Window title empty).',
      'videoReviewer.recordError': 'Recording failed: {message}',
      'videoReviewer.recordings': 'Recordings',
      'videoReviewer.none': 'No recordings yet.',
      'videoReviewer.open': 'Open',
      'videoReviewer.review': 'Review frames',
      'videoReviewer.reviewing': 'Reviewing…',
      'videoReviewer.reviewError': 'Review failed: {message}',
      'videoReviewer.player': 'Video player',
      'videoReviewer.contactSheet': 'Contact sheet',
      'videoReviewer.frames': 'Frames',
      'videoReviewer.frame': 'Frame at {time}s',
      'videoReviewer.reviewTitle': 'Save review findings',
      'videoReviewer.title': 'Review title',
      'videoReviewer.titlePlaceholder': 'What was reviewed?',
      'videoReviewer.surface': 'Review surface',
      'videoReviewer.surfaceCode': 'Code review — shell / composer',
      'videoReviewer.surfaceBrowser': 'Browser',
      'videoReviewer.surfaceDesktop': 'Desktop',
      'videoReviewer.findings': 'Findings',
      'videoReviewer.findingsPlaceholder': 'What did you observe? What needs fixing?',
      'videoReviewer.timings': 'Findings timing',
      'videoReviewer.timingsPlaceholder': 'One per line: seconds | note — e.g. 12 | button clipped',
      'videoReviewer.timingsSaved': 'Timed findings',
      'videoReviewer.verdict': 'Verdict',
      'videoReviewer.verdictPass': 'Pass',
      'videoReviewer.verdictChanges': 'Needs changes',
      'videoReviewer.verdictBlocked': 'Blocked',
      'videoReviewer.saveReview': 'Save review to Watchdog',
      'videoReviewer.savingReview': 'Saving…',
      'videoReviewer.reviewSaved': 'Review saved to the Watchdog review ledger.',
      'videoReviewer.reviewErrorSave': 'Could not save the review: {message}',
      'videoReviewer.saveChanges': 'Save changes',
      'videoReviewer.reviewUpdated': 'Review updated in the Watchdog review ledger.',
      'videoReviewer.editingNote': 'Editing saved review: {title}',
      'videoReviewer.cancelEdit': 'Cancel edit',
      'videoReviewer.editReview': 'Edit review',
      'videoReviewer.deleteReview': 'Delete review',
      'videoReviewer.deleteConfirm': 'Confirm delete',
      'videoReviewer.deleteCancel': 'Cancel',
      'videoReviewer.deleteNote': 'Delete this review record? The recording file is kept.',
      'videoReviewer.reviewDeleted': 'Review deleted from the Watchdog review ledger. The recording file was kept.',
      'videoReviewer.reviewErrorDelete': 'Could not delete the review: {message}',
      'videoReviewer.savedReviews': 'Saved reviews',
      'videoReviewer.noReviews': 'No reviews saved yet.',
      'videoReviewer.openRecording': 'Open recording',
      'videoReviewer.recordingMissing': 'No recording selected. Record one before saving findings.',
      'videoReviewer.findingsRequired': 'Enter findings before saving the review.',
      'videoReviewer.reviewTitleMissing': 'Enter a review title.',
      'videoReviewer.videoMeta': '{size} · {date}',
      'app.memory.title': 'Memory',
      'app.memory.desc': 'Knowledge library from the project office, inside the desktop.',
      'app.watchdog.title': 'Watchdog',
      'app.watchdog.desc': 'Device security checks, suspicious activity, and agent governance.',
      'app.container.title': 'Containers',
      'app.container.desc': 'First-class containers outside Open Chat: resources, sessions, role scope and tool policy.',
      'admin.container': 'Containers',
      'admin.containerDesc': 'Manage first-class containers, attachments, bound MCP servers and role scope.',
      'container.title': 'Containers',
      'container.subtitle': 'Persistent execution environments. Attach a session to bind its MCP tools, role scope and resources.',
      'container.principal': 'Acting user',
      'container.role': 'Role',
      'container.attached': 'Attached to this session',
      'container.notAttached': 'Not attached',
      'container.none': 'No containers yet. Create one to give this session a persistent home for its repo, docs, MCP connections and role scope.',
      'container.loading': 'Loading containers…',
      'container.error': 'Containers unavailable: {message}',
      'container.refresh': 'Refresh',
      'container.createHeading': 'Create a container',
      'container.name': 'Name',
      'container.namePlaceholder': 'e.g. AI OS repository',
      'container.rename': 'Rename',
      'container.renamePlaceholder': 'Container name',
      'container.renamed': 'Container renamed.',
      'container.nameRequired': 'Enter a name for the container.',
      'container.docsPlaceholder': 'Docs repo (optional)',
      'container.connections': 'Bound MCP servers',
      'container.connectionsNote': 'Only selected MCP servers are available to sessions attached to this container.',
      'container.noConnections': 'No MCP servers are connected right now.',
      'container.createAndAttach': 'Create & attach this session',
      'container.create': 'Create container',
      'container.created': 'Container created and attached to this session.',
      'container.createdUnattached': 'Container created. Attach this session when you are ready.',
      'container.attach': 'Attach this session',
      'container.detach': 'Detach this session',
      'container.activate': 'Activate',
      'container.pause': 'Pause',
      'container.close': 'Close',
      'container.delete': 'Delete',
      'container.state.active': 'Active',
      'container.state.paused': 'Paused',
      'container.state.closed': 'Closed',
      'container.owner': 'Owner',
      'container.revision': 'Revision {revision}',
      'container.boundConnections': 'Bound MCP servers',
      'container.toolPolicy': 'Container tool policy',
      'container.toolPolicyInherit': 'Inherited from role scope',
      'container.toolPolicyAllowed': 'Only: {list}',
      'container.toolPolicyDenied': 'Denied: {list}',
      'container.sessions': 'Attached sessions',
      'container.apps': 'Attached apps',
      'container.noSessions': 'No sessions attached.',
      'container.docs': 'Docs repo',
      'container.repo': 'Repository',
      'container.noDocs': 'No docs repo pinned.',
      'container.noRepo': 'No repository recorded.',
      'container.attachNote': 'Attaching binds this session to the container: MCP tools outside the bound servers are denied, and role scope + container policy narrow the rest.',
      'container.attachAdminOnly': 'Only an administrator can attach or detach sessions until Host session ownership verification is available.',
      'container.pausedNote': 'Paused and closed containers deny tool execution for attached sessions (container_status stays readable).',
      'container.roleScopeHeading': 'Role scope',
      'container.roleScopeNote': 'Role scope narrows attached containers and never widens beyond bound MCP servers. Empty means inherit all. Patterns use * (for example read, mcp__watchdog__*, mcp__board__*).',
      'container.roleScopeRole': 'Role',
      'container.roleScopeTools': 'Tools',
      'container.roleScopeConnections': 'MCP servers',
      'container.roleScopeAll': 'All (inherit)',
      'container.roleScopeSave': 'Save role scope',
      'container.roleScopeSaved': 'Role scope saved for {role}.',
      'container.effective': 'Effective policy',
      'container.openWatchdog': 'Manage connections in Watchdog',
      'container.actionError': 'Container action failed: {message}',
      'container.conflict': 'The container changed since it was loaded. Refresh and retry.',
      'container.closeConfirm': 'Close this container? Attached sessions lose tool execution.',
      'container.detached': 'Session detached from the container.',
      'container.attachedNotice': 'Session attached to the container.',
      'container.enforced': 'Tool guard enforced',
      'container.notEnforced': 'Tool guard not enforced: {message}',
      'container.toolCount': '{count} tools',

      'home.orbLabel': 'AI OS voice shell',
      'home.statusReady': 'Ready',
      'home.statusListening': 'Listening...',
      'home.pttLabel': 'Hold to Speak',
      'home.pttAria': 'Push to talk',
      'home.voiceNote': 'Hold to Speak to talk or command the desktop. Replies are spoken.',
      'voice.panelTitle': 'Voice chat',
      'voice.panelAria': 'Voice chat side panel',
      'voice.panelClose': 'Close voice chat panel',
      'voice.mute': 'Mute spoken replies',
      'voice.unmute': 'Unmute spoken replies',
      'voice.muteShort': 'Mute',
      'voice.unmuteShort': 'Unmute',
      'voice.stopSpeaking': 'Stop speaking',
      'voice.stopShort': 'Stop',
      'voice.closeShort': 'Close',
      'voice.speakLast': 'Speak last reply',
      'voice.minimizeAria': 'Minimize voice chat',
      'voice.restoreAria': 'Restore voice chat',
      'voice.speakingReply': 'Speaking the assistant reply…',
      'voice.speakingShort': 'Speaking…',
      'voice.mutedNote': 'Spoken replies muted.',
      'voice.ttsError': 'Spoken reply failed: {message}',
      'voice.starting': 'Requesting microphone…',
      'voice.startingShort': 'Requesting mic…',
      'voice.listeningNote': 'Listening — release to send. Say a desktop command or a message for Voice chat.',
      'voice.listeningShort': 'Listening…',
      'voice.transcribingWith': 'Transcribing with {name}…',
      'voice.transcribingShort': 'Transcribing…',
      'voice.empty': 'No speech was recognized.',
      'voice.cancelled': 'Voice capture cancelled.',
      'voice.error': 'Voice failed: {message}',
      'voice.errorUnavailable': 'Voice input is unavailable in this profile.',
      'voice.errorPermission': 'Microphone permission was not granted. Allow microphone access for DeepSeek Harness, reset any stored denial, then hold again.',
      'voice.errorDevice': 'No usable microphone was found.',
      'voice.errorInterrupted': 'Microphone capture was interrupted.',
      'voice.errorAudio': 'The recording could not be used.',
      'voice.errorLarge': 'The recording is too long or too large.',
      'voice.errorSignIn': 'DeepSeek voice is not signed in. Sign in to your DeepSeek account in Harness settings, then try again.',
      'voice.errorQuota': 'DeepSeek voice quota or balance is exhausted.',
      'voice.errorRateLimited': 'DeepSeek voice is rate limited. Wait a moment and try again.',
      'voice.errorService': 'DeepSeek voice is temporarily unavailable.',
      'voice.errorProvider': 'No ready speech-to-text provider is available.',
      'voice.errorCatalog': 'Could not read the voice provider catalog.',
      'voice.opened': 'Opened {title}.',
      'voice.dockHidden': 'App menu hidden.',
      'voice.dockShown': 'App menu shown.',
      'voice.adminOpened': 'Admin drawer opened.',
      'voice.menuOpened': 'Menu drawer opened.',
      'voice.drawersClosed': 'Drawers closed.',
      'voice.desktopShown': 'Desktop shown.',
      'voice.desktopSwitched': 'Switched to {name}.',
      'voice.desktopAdded': 'Added a desktop.',
      'voice.desktopNone': 'That desktop is not available.',
      'voice.theme': 'Switched to {mode} mode.',
      'voice.windowClosed': 'Closed {title}.',
      'voice.windowMinimized': 'Minimized {title}.',
      'voice.windowMaximized': 'Maximized {title}.',
      'voice.windowRestored': 'Restored {title}.',
      'voice.noWindow': 'No desktop window is focused.',
      'voice.sentToChat': 'Sent to Voice chat: {text}',
      'footer.themeLight': 'Light',
      'footer.themeDark': 'Dark',
      'footer.menu': 'Menu',
      'footer.userName': 'Jason',
      'footer.userRole': 'User',
      'admin.title': 'Admin controls',
      'admin.subtitle': 'Desktop administration and design surfaces.',
      'admin.design': 'Design Settings',
      'admin.designDesc': 'Theme presets, light/dark mode, glass, typography, ergonomics, and exports.',
      'admin.spec': 'Developer API',
      'admin.specDesc': 'Menu, window, registry, companion, and deliverables contracts.',
      'admin.projects': 'Project Manager',
      'admin.projectsDesc': 'Open projects, readiness, token usage, and cost in the desktop.',
      'admin.deliverables': 'Deliverables',
      'admin.deliverablesDesc': 'File delivery cards, review tabs, and native file actions.',
      'admin.starter': 'Starter App',
      'admin.starterDesc': 'Developer registry example and minimum registration.',
      'admin.memory': 'Memory',
      'admin.memoryDesc': 'Knowledge library from the project office.',
      'admin.watchdog': 'Watchdog',
      'admin.watchdogDesc': 'Device threats, suspicious activity, and agent governance.',
      'admin.accounts': 'User Manager',
      'admin.accountsDesc': 'Create users, assign roles, control access, and create web profiles.',
      'admin.close': 'Close admin menu',
      'userMenu.title': 'Workspace apps',
      'userMenu.subtitle': 'Native chat paired with companion views inside the desktop.',
      'userMenu.chatBrowser': 'Browser',
      'userMenu.chatBrowserDesc': 'Ask in native DSH chat while browsing a page side by side.',
      'userMenu.chatCanvas': 'Canvas',
      'userMenu.chatCanvasDesc': 'Plan in native DSH chat while editing notes and code on a canvas.',
      'userMenu.openChat': 'Open Chat',
      'userMenu.openChatDesc': 'Chat, view the Trajectory and Statistics, and analyze reasoning.',
      'userMenu.projects': 'Project Manager',
      'userMenu.projectsDesc': 'Projects, readiness, token usage, and spend.',
      'userMenu.videoReviewer': 'Video Reviewer',
      'userMenu.videoReviewerDesc': 'Record the UI, play videos, and save review findings.',
      'userMenu.admin': 'Admin controls',
      'userMenu.adminDesc': 'Settings, developer tools, Memory, Watchdog and User Manager.',
      'userMenu.switchTheme': 'Switch to {mode} mode',
      'userMenu.close': 'Close app menu',

      'chat.title': 'Desktop chat',
      'workmode.aria': 'Desktop mode',
      'workmode.developer': 'Developer Mode',
      'workmode.player': 'Player Mode',
      'workmode.developerHint': 'Full desktop with developer tools and all apps',
      'workmode.playerHint': 'Game-first view with Play, Learn, Build, users and sharing',
      'workmode.playerStageAria': 'Player mode: game',
      'workmode.noGame': 'No player game is installed yet.',
      'workmode.noGameHint': 'Switch to Developer Mode and install a game plugin that opts into Player Mode.',
      'workmode.playerChatPending': 'Opening your game chat…',
      'workmode.playerChatError': 'Could not open the game chat: {message}',
      'workmode.playerChatRetry': 'Try again',
      'workmode.close': 'Close',
      'workmode.closeGame': 'Close {title} and return to the desktop',
      'workmode.hideChat': 'Hide chat',
      'workmode.hideChatHint': 'Hide the game chat; the game fills the whole area',
      'workmode.showChat': 'Chat',
      'workmode.showChatHint': 'Show the game chat',
      'player.modesAria': 'Game views',
      'player.play': 'Play',
      'player.shop': 'Shop',
      'player.learn': 'Learn',
      'player.build': 'Build',
      'player.chat': 'Chat',
      'player.chatAria': 'Open or close the game chat',
      'player.share': 'Share',
      'player.shareAria': 'Share the game or your high score',
      'player.shareGame': 'Share game',
      'player.shareGameHint': 'Copy a short invite to Will Run',
      'player.shareScore': 'Share high score',
      'player.shareScoreHint': 'Copy your best run to challenge a friend',
      'player.shareScoreEmpty': 'Play a run first — then share your high score.',
      'player.shareShared': 'Shared!',
      'player.shareCopiedGame': 'Game invite copied to clipboard.',
      'player.shareCopiedScore': 'High score copied to clipboard.',
      'player.shareFailed': 'Could not copy. Try again.',
      'player.userMenu': 'Users and account',
      'player.users': 'Users',
      'player.currentUser': 'Playing now',
      'player.switchUser': 'Switch to this user',
      'player.addUser': 'Add user',
      'player.addUserHint': 'A separate user desktop',
      'player.profile': 'Profile & account',
      'player.profileHint': 'Plan, contact details and sign out',
      'player.more': 'More options',
      'player.moreDeveloper': 'Developer Mode',
      'player.moreDeveloperHint': 'Desktop tools and settings',
      'player.closeHint': 'Close {title} and return to the desktop',
      'chat.native': 'Native DSH session',
      'chat.session': 'Session',
      'chat.running': 'Running',
      'chat.idle': 'Idle',
      'chat.thinking': 'Waiting for the assistant…',
      'chat.empty': 'Start a message in this DSH session.',
      'chat.placeholder': 'Message the native DSH session…',
      'chat.placeholderShort': 'Type a message…',
      'chat.send': 'Send',
      'chat.sending': 'Sending…',
      'chat.launcherLabel': 'Chat',
      'chat.launcherAria': 'Open Chat',
      'chat.overlayAria': 'Open Chat',
      'chat.overlayClose': 'Close Open Chat',
      'chat.dockLeft': 'Dock Open Chat on the left',
      'chat.dockRight': 'Dock Open Chat on the right',
      'chat.decisionNeeded': 'Policy decision needed',
      'chat.decisionMeta': '{project} · {artifactId}',
      'chat.decisionInstruction': 'Select one option, then review and record your owner decision.',
      'chat.decisionSelected': 'Selected: {option}',
      'chat.decisionConfirm': 'Record decision',
      'chat.decisionIrreversible': 'A recorded decision cannot be changed from this card.',
      'chat.decisionWaiting': '{count} policy decisions waiting',
      'chat.decisionReview': 'Review decisions',
      'chat.decisionRecommended': 'Recommended',
      'chat.decisionOption': 'Record decision: {option}',
      'chat.decisionRecorded': 'Decision {decisionId} recorded: {option}. Saved to the project update.',
      'chat.decisionSaving': 'Recording…',
      'chat.decisionError': 'Could not record the decision: {message}',
      'chat.decisionLoadError': 'Could not load policy decisions: {message}',
      'chat.stop': 'Stop',
      'chat.error': 'Chat failed: {message}',
      'chat.noSession': 'No DSH session is available yet.',
      'chat.newConversation': 'New conversation',
      'chat.newConversationFailed': 'Could not start a conversation: {message}',
      'chat.micStart': 'Record voice message',
      'chat.micStop': 'Stop recording and transcribe',
      'chat.micRequesting': 'Starting microphone…',
      'chat.micListening': 'Listening… tap the mic to stop',
      'chat.micTranscribing': 'Transcribing…',
      'chat.micUnavailable': 'Voice input is not available in this desktop chat.',
      'chat.micEmpty': 'No speech was detected. Try again.',
      'chat.noProfileSession': 'No conversations in this profile yet.',
      'chat.noHostSession': 'No conversations in this workspace yet.',
      'chat.profileWorkspacePending': 'This profile has no conversation workspace yet. It will appear when the profile workspace is ready.',
      'chat.hostWorkspacePending': 'The active DSH workspace is not ready yet.',
      'chat.hostWorkspaceUnavailable': 'Open a DSH conversation in the workspace you want, then try again.',
      'chat.profileWorkspaceFailed': 'Could not set up this profile workspace: {message}',
      'chat.attachImage': 'Attach image',
      'chat.attachedImage': 'Attached image',
      'chat.removeImage': 'Remove image',
      'chat.imageFailed': 'Could not attach image: {message}',
      'chat.connecting': 'Connecting to native session…',
      'openChat.tabs': 'Open Chat views',
      'openChat.tab.chat': 'Chat',
      'openChat.tab.trajectory': 'Trajectory',
      'openChat.tab.statistics': 'Statistics',
      'openChat.tab.reasoning': 'Reasoning',
      'openChat.tab.container': 'Container',
      'openChat.container.loading': 'Loading Container…',
      'openChat.container.error': 'Container unavailable: {message}',
      'openChat.container.storeUnavailable': 'The Chat Container store could not open; docs pins cannot be saved.',
      'openChat.container.noSession': 'No session selected.',
      'openChat.container.refresh': 'Refresh',
      'openChat.container.section.workspace': 'Workspace',
      'openChat.container.section.repo': 'Repo',
      'openChat.container.section.datasource': 'DataSource',
      'openChat.container.section.publishing': 'Publishing',
      'openChat.container.location': 'Location',
      'openChat.container.destination': 'Destination',
      'openChat.container.branch': 'Branch',
      'openChat.container.workspace.provider': 'DSH workspace',
      'openChat.container.workspace.none': 'No workspace directory is recorded for this session.',
      'openChat.container.workspace.id': 'Workspace ID',
      'openChat.container.repo.none': 'This workspace is not a Git checkout.',
      'openChat.container.repo.docs': 'Docs repo',
      'openChat.container.repo.docsPlaceholder': 'https://github.com/org/docs or org/docs',
      'openChat.container.repo.pin': 'Pin docs repo',
      'openChat.container.repo.clear': 'Clear pin',
      'openChat.container.repo.pinned': 'Pinned as source of truth',
      'openChat.container.repo.notPinned': 'No docs repo pinned yet.',
      'openChat.container.repo.saved': 'Docs repo pinned. Future messages in this session point the agent to it as the docs source of truth.',
      'openChat.container.repo.cleared': 'Docs repo pin cleared.',
      'openChat.container.repo.unreachable': 'Pinned, but the git reachability check did not pass (private repo or unavailable credentials).',
      'openChat.container.repo.pinError': 'Could not save the docs repo: {message}',
      'openChat.container.conflict': 'The docs pin changed elsewhere. Refresh and try again.',
      'openChat.container.datasource.none': 'No existing data-source connections were reported by DSH.',
      'openChat.container.datasource.connectionsUnavailable': 'The connection status bridge is unavailable.',
      'openChat.container.publishing.providers': 'Providers',
      'openChat.container.publishing.none': 'No GitHub or Cloudflare provider is recorded.',
      'openChat.container.publishing.noRepo': 'No GitHub repository detected for this workspace.',
      'openChat.container.publishing.cloudflareMcp': 'Cloudflare MCP connection',
      'openChat.container.publishing.noCloudflare': 'No Cloudflare destination is recorded for this workspace. Connect Cloudflare in Watchdog Connections.',
      'openChat.container.state.connected': 'Connected',
      'openChat.container.state.on': 'On',
      'openChat.container.state.off': 'Off',
      'openChat.container.tools': '{count} tools',
      'openChat.container.credentials': 'Credentials',
      'openChat.container.credentialSet': 'Set',
      'openChat.container.credentialMissing': 'Not set',
      'openChat.container.connect': 'Connect / manage in Watchdog',
      'openChat.running': 'Running',
      'openChat.trajectory.loading': 'Loading Trajectory…',
      'openChat.trajectory.unavailable': 'Trajectory is unavailable in this DSH build.',
      'openChat.trajectory.error': 'Trajectory failed: {message}',
      'openChat.trajectory.empty': 'No trajectory events are loaded for this session yet.',
      'openChat.trajectory.counts': '{nodes} events · {requests} requests · {calls} running calls',
      'openChat.trajectory.trimmed': 'Showing the latest {shown} of {total} events.',
      'openChat.trajectory.stepEvents': '{count} events',
      'openChat.trajectory.noContent': '(no content)',
      'openChat.trajectory.partial': 'Streaming assistant output',
      'openChat.trajectory.runningCalls': 'Running tool calls',
      'openChat.trajectory.interrupted': 'interrupted',
      'openChat.node.user': 'You',
      'openChat.node.assistant': 'Assistant',
      'openChat.node.toolResult': 'Tool result',
      'openChat.node.toolCall': 'Tool call',
      'openChat.node.steering': 'Steering',
      'openChat.node.context': 'Context',
      'openChat.node.turnError': 'Turn error',
      'openChat.node.command': 'Command',
      'openChat.node.compaction': 'Compaction',
      'openChat.node.retry': 'Model retry',
      'openChat.node.maxTokens': 'Output token cap',
      'openChat.node.event': 'Event',
      'openChat.block.reasoning': 'Thinking',
      'openChat.stats.loading': 'Loading Statistics…',
      'openChat.stats.unavailable': 'Statistics are unavailable in this DSH build.',
      'openChat.stats.error': 'Statistics failed: {message}',
      'openChat.stats.empty': 'No turn statistics are recorded for this session yet.',
      'openChat.stats.summary': 'Totals',
      'openChat.stats.turns': 'Turns',
      'openChat.stats.steps': 'Steps',
      'openChat.stats.output': 'Output tokens',
      'openChat.stats.modelTime': 'Model time',
      'openChat.stats.toolTime': 'Tool time',
      'openChat.stats.wallTime': 'Wall time',
      'openChat.stats.cacheRead': 'Cache read',
      'openChat.stats.cacheWrite': 'Cache write',
      'openChat.stats.errors': 'Tool errors',
      'openChat.stats.retries': 'Retries',
      'openChat.stats.turn': 'Turn {turn}',
      'openChat.stats.step': 'Step {step}',
      'openChat.stats.stepsCount': '{count} steps',
      'openChat.stats.tools': 'Tools',
      'openChat.stats.noTools': 'No tool calls',
      'openChat.stats.cacheHit': 'Cache hit',
      'openChat.stats.context': 'Context',
      'openChat.stats.ttft': 'First token',
      'openChat.stats.answer': 'Answer',
      'openChat.stats.prompt': 'Prompt',
      'openChat.stats.running': 'running',
      'openChat.stats.interrupted': 'interrupted',
      'openChat.stats.aborted': 'aborted',
      'openChat.stats.toolCalls': 'Tool calls',
      'openChat.stats.events': 'Events',
      'openChat.stats.compactions': 'Compactions',
      'openChat.reasoning.supervision': 'Supervision',
      'openChat.reasoning.noSession': 'No session selected.',
      'openChat.reasoning.loadingAgents': 'Loading live status…',
      'openChat.reasoning.currentThinking': 'Current thinking',
      'openChat.reasoning.none': 'No live thinking text yet. It appears here while the agent is thinking.',
      'openChat.reasoning.liveAgents': 'Live agents',
      'openChat.reasoning.notLive': 'This session is not a live agent right now, so it cannot be paused or steered.',
      'openChat.reasoning.noLiveAgents': 'No live agents are running right now.',
      'openChat.reasoning.role': 'Role',
      'openChat.reasoning.tool': 'Last tool',
      'openChat.reasoning.goal': 'Goal',
      'openChat.reasoning.activity': 'Activity',
      'openChat.reasoning.started': 'Started {time}',
      'openChat.reasoning.unknown': 'unknown',
      'openChat.reasoning.pause': 'Pause',
      'openChat.reasoning.pausing': 'Pausing…',
      'openChat.reasoning.paused': 'Pause requested. The live agent was told to stop this turn.',
      'openChat.reasoning.steerPlaceholder': 'Steer the live agent…',
      'openChat.reasoning.steerSend': 'Steer',
      'openChat.reasoning.steering': 'Steering…',
      'openChat.reasoning.steered': 'Steering comment delivered to the live agent.',
      'openChat.reasoning.controlError': 'Control failed: {message}',
      'openChat.thinking.title': 'Thinking steps',
      'openChat.thinking.live': 'Thinking…',
      'openChat.thinking.previous': 'Previous step',
      'openChat.thinking.next': 'Next step',
      'openChat.thinking.jumpLatest': 'Jump to latest',
      'openChat.thinking.meta': 'Turn {turn} · Step {step}',
      'openChat.thinking.stepOnly': 'Step {step}',
      'openChat.thinking.turnOnly': 'Turn {turn}',
      'openChat.thinking.modeSummary': 'Summary',
      'openChat.thinking.modePreview': 'Preview',
      'openChat.thinking.modeRaw': 'Raw',
      'openChat.thinking.modeAria': 'Step detail mode',
      'openChat.thinking.loading': 'Loading…',
      'openChat.thinking.empty': 'Nothing to show yet. When the agent thinks, its thinking will appear here.',
      'openChat.thinking.noSession': 'No session selected.',
      'openChat.thinking.unavailable': 'Thinking steps are unavailable for this session.',
      'browser.title': 'Browser',
      'browser.addressAria': 'Browser address',
      'browser.placeholder': 'https://www.glaudegode.com/',
      'browser.go': 'Go',
      'browser.reload': 'Reload',
      'browser.home': 'Home',
      'browser.note': 'In-desktop browser. Enter a web address above; some sites refuse to load inside another page and will stay blank. The desktop stays open either way.',
      'browser.startTitle': 'AI OS Browser',
      'browser.startPrompt': 'Enter a URL above.',
      'browser.invalidUrl': 'Enter a valid web address.',
      'browser.invalidProtocol': 'Only http:// and https:// addresses are supported.',
      'browser.startBody': 'Enter a web address in the bar above to browse inside this window. The native DSH chat stays alongside it.',
      'browser.startHint': 'Real Chromium browser view · Desktop stays open',
      'browser.startHintIframe': 'Sandboxed iframe fallback · Some sites refuse framing',
      'browser.noteDesktop': 'Real Chromium browser inside the desktop. Use Screenshot to capture the visible browser pane and attach it to chat.',
      'browser.iframeFallback': 'The desktop browser bridge is unavailable in this web client, so this is a sandboxed iframe fallback. Some sites refuse to load inside another page.',
      'browser.screenshot': 'Screenshot',
      'browser.capturing': 'Capturing…',
      'browser.screenshotHint': 'Capture the visible browser pane and attach it to the chat.',
      'browser.shotTaken': 'Screenshot captured',
      'browser.screenshotAttached': 'Browser screenshot attached',
      'browser.screenshotAlt': 'Browser pane screenshot',
      'browser.removeScreenshot': 'Remove',
      'browser.askAboutScreenshot': 'Ask about this screenshot…',
      'browser.screenshotPrompt': 'Describe what is visible in this browser screenshot.',
      'browser.captureUnsupported': 'Browser screenshots need the DSH Desktop app on Windows.',
      'browser.captureFocus': 'Bring the Harness window to the front, then take the screenshot.',
      'browser.captureHidden': 'The browser pane is not visible enough to capture.',
      'browser.captureFailed': 'Could not capture the browser pane: {message}',
      'canvas.title': 'Canvas',
      'canvas.notes': 'Notes',
      'canvas.code': 'Code',
      'canvas.preview': 'Preview',
      'canvas.notesPlaceholder': 'Write the plan, checklist, or diagram notes…',
      'canvas.codePlaceholder': 'Write code or structured output…',
      'canvas.emptyPreview': 'Nothing to preview yet.',
      'projects.title': 'Project Manager',
      'projects.subtitle': 'Live project board and token usage from the local DSH plugins.',
      'projects.refresh': 'Refresh',
      'projects.loading': 'Loading…',
      'projects.error': 'Could not load data: {message}',
      'projects.count': '{count} projects',
      'projects.openTasks': '{count} open tasks',
      'projects.repos': '{count} repos',
      'projects.plugins': '{count} plugins',
      'projects.ready': '{value}% ready',
      'projects.goals': 'Goals',
      'projects.focus': 'Focus',
      'projects.owner': 'Owner',
      'projects.none': 'No projects were returned.',
      'projects.usageTitle': 'Token usage & cost',
      'projects.period7': '7 days',
      'projects.period30': '30 days',
      'projects.periodAll': 'All',
      'projects.actual': 'Actual spend',
      'projects.sessions': 'Sessions',
      'projects.tokens': 'Total tokens',
      'projects.comparison': 'Model comparison',
      'projects.readiness': 'Project readiness',
      'projects.menuPrompt': 'What do you want to see?',
      'projects.menuProjects': 'Projects',
      'projects.menuGoals': 'Goals',
      'projects.menuTelemetry': 'Telemetry',
      'projects.back': 'Back',
      'projects.noGoals': 'No goals for this project.',
      'projects.poweredBy': 'Powered by CLEAR VOICE AI',
      'memory.subtitle': 'Knowledge entries returned by the local project office.',
      'memory.refresh': 'Refresh memory',
      'memory.loading': 'Loading the knowledge library…',
      'memory.error': 'Could not load memory: {message}',
      'memory.empty': 'No knowledge entries have been written yet.',
      'memory.untitled': 'Untitled knowledge entry',
      'memory.noDate': 'No date',
      'memory.source': 'Source',
      'memory.tags': 'Tags',
      'watchdog.subtitle': 'Device security checks, suspicious activity signals, and agent governance for this computer.',
      'watchdog.refresh': 'Run checks',
      'watchdog.checking': 'Checking…',
      'watchdog.loading': 'Checking…',
      'watchdog.error': 'Could not load watchdog: {message}',
      'watchdog.deviceError': 'Could not run device security checks: {message}',
      'watchdog.deviceUnsupported': 'These device checks are available on Windows hosts only, so nothing was verified on this machine.',
      'watchdog.lastChecked': 'Checked {time}',
      'watchdog.autoWatchOff': 'Auto-watch off',
      'watchdog.autoWatchOn': 'Auto-watch on',
      'watchdog.autoWatchHint': 'Rechecks device security every 30 seconds while this screen is open.',
      'watchdog.deviceEyebrow': 'This computer',
      'watchdog.postureProtected': 'Protected',
      'watchdog.posturePartial': 'Partly verified',
      'watchdog.postureAttention': 'Needs attention',
      'watchdog.postureRisk': 'At risk',
      'watchdog.postureProtectedNote': 'Every check this screen can read is in good shape.',
      'watchdog.posturePartialNote': 'No problem was found in the checks that ran, but some protections could not be verified.',
      'watchdog.postureAttentionNote': 'No active threat was detected, but one or more settings or signals should be reviewed.',
      'watchdog.postureRiskNote': 'A protection is off or a suspicious signal was detected. Review the items below.',
      'watchdog.attentionWhat': 'What needs attention',
      'watchdog.attentionFlagged': 'Checks flagged: {count}',
      'watchdog.attentionMore': '{count} more flagged checks',
      'watchdog.attentionReview': 'Review {section}',
      'watchdog.attentionViewing': 'Viewing {section}',
      'watchdog.attentionReadOnly': 'These are read-only assessments. Opening the section shows the evidence and the recommended action; this screen does not change Windows settings automatically.',
      'watchdog.statusGood': 'OK',
      'watchdog.statusAttention': 'Needs review',
      'watchdog.statusRisk': 'Risk',
      'watchdog.statusUnknown': 'Unverified',
      'watchdog.statusInfo': 'Info',
      'watchdog.groupProtection': 'Core protections',
      'watchdog.groupProtectionDesc': 'Always-on defenses that stop malware, remote intrusion, and theft of a lost device.',
      'watchdog.groupActivity': 'Suspicious activity watch',
      'watchdog.groupActivityDesc': 'Recent signals that something or someone unusual is active on this PC.',
      'watchdog.groupIdentity': 'Identity & access',
      'watchdog.groupIdentityDesc': 'Settings that make it harder for someone else to sign in as you or take over the desktop.',
      'watchdog.groupGovernance': 'Agent Watchdog',
      'watchdog.groupGovernanceDesc': 'Governance mode, active signals, and recent watchdog events for the AI agents running through this desktop.',
      'watchdog.menuPrompt': 'What do you want to check?',
      'watchdog.menuProtection': 'Protections',
      'watchdog.menuActivity': 'Activity',
      'watchdog.menuIdentity': 'Identity',
      'watchdog.menuAgents': 'Agents',
      'watchdog.menuPasswords': 'Vault',
      'watchdog.menuConnections': 'Connections',
      'watchdog.menuReviews': 'Reviews',
      'watchdog.reviewsNote': 'Review artifacts recorded through the Watchdog review interface, plus Video Reviewer reviews saved to the Watchdog ledger. Review artifacts supplement — never replace — the independent review gate.',
      'watchdog.reviewsNone': 'No reviews saved yet.',
      'watchdog.reviewsOpen': 'Open Video Reviewer',
      'watchdog.reviewsError': 'Reviews unavailable: {message}',
      'watchdog.reviewArtifactsTitle': 'Review artifacts',
      'watchdog.reviewArtifactsHint': 'Recorded review and verification outcomes (completed work, plan, security, research, verification, other). An artifact asks for your decision only when it cites a blocker and a source and proposes options — otherwise it is a plain record.',
      'watchdog.reviewArtifactsNone': 'No review artifacts recorded yet.',
      'watchdog.reviewArtifactsError': 'Review artifacts unavailable: {message}',
      'watchdog.reviewArtifactsUnavailable': 'Review artifacts storage is not open yet. If this persists after a host reload, check the Watchdog host log.',
      'watchdog.reviewArtifactsRefresh': 'Refresh reviews',
      'watchdog.reviewVideosTitle': 'Video reviews',
      'watchdog.reviewVideosNote': 'Video Reviewer reviews saved to the Watchdog ledger (owner or desktop-agent), with the recording file and findings as the source of truth.',
      'watchdog.reviewArtifactKind': 'Kind',
      'watchdog.reviewArtifactBlocker': 'Blocker',
      'watchdog.reviewArtifactReasoning': 'Reasoning',
      'watchdog.reviewArtifactFindings': 'Findings',
      'watchdog.reviewArtifactOptions': 'Options — recommended and alternatives',
      'watchdog.reviewArtifactRecommended': 'Recommended',
      'watchdog.reviewArtifactTradeoffs': 'Tradeoffs',
      'watchdog.reviewArtifactCounts': 'Counts',
      'watchdog.reviewArtifactBlockingIds': 'Blocking ids',
      'watchdog.reviewArtifactEvidence': 'Evidence',
      'watchdog.reviewArtifactArtifact': 'Artifact',
      'watchdog.reviewArtifactOwnerDecision': 'Owner decision',
      'watchdog.reviewArtifactDecisionPending': 'Awaiting owner decision',
      'watchdog.reviewArtifactDecisionAccepted': 'Accepted',
      'watchdog.reviewArtifactDecisionDeclined': 'Declined',
      'watchdog.reviewArtifactDecisionDeferred': 'Deferred',
      'watchdog.reviewArtifactChoice': 'Accepted option: {option}',
      'watchdog.reviewArtifactDecided': 'Recorded by {who} · {when}',
      'watchdog.reviewArtifactDecisionComment': 'Decision comment',
      'watchdog.reviewArtifactComments': 'Comments',
      'watchdog.reviewArtifactCommentPlaceholder': 'Comment for the record (optional for accept/decline/defer, required to comment)…',
      'watchdog.reviewArtifactAcceptOption': 'Accept this option',
      'watchdog.reviewArtifactDecline': 'Decline',
      'watchdog.reviewArtifactDefer': 'Defer',
      'watchdog.reviewArtifactComment': 'Comment',
      'watchdog.reviewArtifactDecisionBusy': 'Recording…',
      'watchdog.reviewArtifactDecisionError': 'Could not record the owner decision: {message}',
      'watchdog.reviewArtifactDecisionDone': 'Owner decision recorded.',
      'watchdog.reviewArtifactNoDecision': 'No owner decision requested: this record cites no blocker with a source and proposes no options.',
      'watchdog.reviewArtifactBlockedNoOptions': 'Blocker recorded without proposed options — no owner decision is requested.',
      'watchdog.menuPermissions': 'Permissions',
      'watchdog.activationHeading': 'Activation',
      'watchdog.activationRunner': 'Runner',
      'watchdog.activationCloudflare': 'Cloudflare',
      'watchdog.activationFindings': 'Findings',
      'watchdog.activationGithub': 'GitHub',
      'watchdog.activationApprovals': 'Approvals',
      'watchdog.activationUnavailable': 'Activation status is unavailable from this Host.',
      'watchdog.mcpTools': 'MCP tools',
      'watchdog.mcpNotRegistered': 'Not registered',
      'watchdog.mcpRegistered': 'Registered',
      'watchdog.mcpConnected': 'Connected',
      'watchdog.mcpConnecting': 'Connecting',
      'watchdog.mcpReconnecting': 'Reconnecting',
      'watchdog.mcpFailed': 'Failed',
      'watchdog.mcpWaitingCredentials': 'Waiting for credentials',
      'watchdog.mcpClosed': 'Closed',
      'watchdog.missing': 'Missing: {items}',
      'watchdog.connectionsLoadError': 'Connections unavailable: {message}',
      'watchdog.connectionsProviders': 'Watchdog connections',
      'watchdog.connectionsMcp': 'MCP status',
      'watchdog.connectionsNoMcp': 'No MCP connections loaded.',
      'watchdog.connectionsToolsLoaded': 'tools loaded',
      'watchdog.connectionsMcpNote': 'MCP servers are managed in DSH Connectors. New tools appear in a new chat session.',
      'watchdog.openVault': 'Open Vault',
      'watchdog.credentialsSetSummary': '{set} of {total} credentials set',
      'watchdog.connectionHeading': 'MCP connections',
      'watchdog.connectionAdd': 'Add connection',
      'watchdog.connectionEmpty': 'No connections yet.',
      'watchdog.connectionWhy': 'Staged connections stay off until you enable them.',
      'watchdog.connectionInherited': 'DSH',
      'watchdog.connectionStaged': 'Staged',
      'watchdog.connectionLive': 'Live',
      'watchdog.connectionConnecting': 'Connecting',
      'watchdog.connectionFailed': 'Failed',
      'watchdog.connectionReadOnlyNote': 'DSH-managed connections are read-only here. Open DSH Connectors to manage them.',
      'watchdog.connectionName': 'Name',
      'watchdog.connectionTransport': 'Transport',
      'watchdog.connectionHttp': 'Streamable HTTP',
      'watchdog.connectionStdio': 'Command (stdio)',
      'watchdog.connectionUrl': 'URL',
      'watchdog.connectionAuth': 'Auth',
      'watchdog.connectionAuthNone': 'None',
      'watchdog.connectionAuthToken': 'Vault token ref',
      'watchdog.connectionAuthOAuth': 'OAuth (browser sign-in)',
      'watchdog.connectionTokenRef': 'Secret name (Vault)',
      'watchdog.connectionAuthHint': 'Stores only the Vault secret name; the secret stays in the Host credential store.',
      'watchdog.connectionOAuthClientId': 'OAuth client id (optional; empty uses dynamic registration)',
      'watchdog.connectionOAuthScope': 'OAuth scope (optional; empty uses the server challenge)',
      'watchdog.connectionOAuthNote': 'OAuth uses the DSH MCP OAuth client (0.4.0-rc.1). Save and enable the connection, then choose Authorize to open the sign-in page. No secret value is stored here.',
      'watchdog.connectionAuthorizeAction': 'Authorize',
      'watchdog.connectionSignOutAction': 'Sign out',
      'watchdog.connectionAuthorizeNotice': 'OAuth authorization started. Open the authorization page shown on the connection.',
      'watchdog.connectionSignOutNotice': 'OAuth authorization removed',
      'watchdog.connectionOAuthAuthorizeLink': 'Open authorization page',
      'watchdog.mcpAuthorizationRequired': 'Authorization required',
      'watchdog.connectionAllowedTools': 'Tool allowlist (optional, comma separated)',
      'watchdog.connectionAllowedToolsNote': 'Empty allows every tool on this server. Container policy and role scope still apply.',
      'watchdog.connectionSecretValue': 'Secret value (stored in Vault)',
      'watchdog.connectionSecretSave': 'Save secret',
      'watchdog.connectionSecretSaving': 'Saving…',
      'watchdog.connectionSecretSaved': 'Secret saved to Vault. The connection will use the secret name above.',
      'watchdog.connectionSecretError': 'Could not save secret: {message}',
      'watchdog.connectionSecretNeedName': 'Enter a valid secret name above first.',
      'watchdog.connectionSecretNeedValue': 'Enter a secret value.',
      'watchdog.connectionCommand': 'Command',
      'watchdog.connectionArgs': 'Arguments (space separated)',
      'watchdog.connectionCwd': 'Working folder',
      'watchdog.connectionSaveStaged': 'Save staged',
      'watchdog.connectionSaveEnable': 'Save & enable',
      'watchdog.connectionCancel': 'Cancel',
      'watchdog.connectionStageAction': 'Stage',
      'watchdog.connectionEnableAction': 'Enable',
      'watchdog.connectionRemoveAction': 'Remove',
      'watchdog.connectionSaved': 'Connection saved',
      'watchdog.connectionStagedNotice': 'Connection saved as staged',
      'watchdog.connectionEnabledNotice': 'Connection enabled',
      'watchdog.connectionDisabledNotice': 'Connection staged',
      'watchdog.connectionRemovedNotice': 'Connection removed',
      'watchdog.connectionSaveError': 'Connection not saved: {message}',
      'watchdog.connectionActionError': 'Connection action failed: {message}',
      'watchdog.permissionsHeading': 'Agent permissions',
      'watchdog.permissionsError': 'Permissions unavailable: {message}',
      'watchdog.permissionsAgent': 'Agent',
      'watchdog.permissionsDefault': 'Default for new agents',
      'watchdog.permissionsOffline': 'offline',
      'watchdog.permissionsRule': 'Rule',
      'watchdog.permissionsAllow': 'Allow only selected',
      'watchdog.permissionsBlock': 'Block selected',
      'watchdog.permissionsConnections': 'Connections',
      'watchdog.permissionsTools': 'Tools',
      'watchdog.permissionsNoConnections': 'No MCP connections.',
      'watchdog.permissionsNoTools': 'No non-MCP tools.',
      'watchdog.permissionsNoRule': 'No rule: this agent can use every tool.',
      'watchdog.permissionsDefaultNote': 'Applies to agents without their own rule.',
      'watchdog.permissionsSave': 'Save permissions',
      'watchdog.permissionsSaving': 'Saving…',
      'watchdog.permissionsSaved': 'Permissions saved',
      'watchdog.permissionsReset': 'Reset to allow all',
      'watchdog.permissionsResetDone': 'Rule removed — allow all',
      'watchdog.permissionsSaveError': 'Not saved: {message}',
      'watchdog.permissionsEnforcedNote': 'Enforced at tool dispatch by the Watchdog Host.',
      'watchdog.permissionsUnenforced': 'This Host cannot enforce permissions right now.',
      'watchdog.permissionsLive': 'live',
      'watchdog.toolAdminRequestCreate': 'Queue a scoped administration request.',
      'watchdog.toolAdminRequestGet': 'Read one request and its redacted receipt.',
      'watchdog.toolAdminRequestsList': 'List recent administration requests and receipt summaries.',
      'watchdog.toolActivationStatus': 'Show which Watchdog administration adapters are active on this Host.',
      'watchdog.toolResourceCopyRequest': 'Queue a Watchdog-owned scoped resource copy.',
      'watchdog.toolResourceCopyReceipt': 'Read a resource-copy digest manifest and expiry.',
      'watchdog.toolCloudflareInventory': 'Run an approved read-only Cloudflare inventory request.',
      'watchdog.passwordsError': 'Vault unavailable: {message}',
      'watchdog.passwordLabel': 'Credential',
      'watchdog.passwordValue': 'Secret value',
      'watchdog.passwordSave': 'Save',
      'watchdog.passwordSaving': 'Saving…',
      'watchdog.passwordSaved': 'Saved',
      'watchdog.passwordSaveError': 'Not saved: {message}',
      'watchdog.passwordConfigured': 'Set',
      'watchdog.passwordNotSet': 'Not set',
      'watchdog.passwordRequests': 'Requests',
      'watchdog.vaultNewSecret': 'New secret…',
      'watchdog.vaultSecretName': 'Secret name',
      'watchdog.vaultSecretPlaceholder': 'GITHUB_PUBLISH_TOKEN',
      'watchdog.sweepHeading': 'Vault sweep',
      'watchdog.sweepNote': 'The sweep reads the secrets.sweep map, copies each stray key into a swept-secret store in the Vault, tests validity where a provider or related URL is known, then lets you Delete or Save & hold each key by project or Uncategorized. Save & hold replaces the env value with a ${VAULT:SWEPT_…} reference, records it in secrets.sweep, and keeps token and backup files; Delete removes the key or reference line and the Vault copy, and removes token and backup files. Values are never shown.',
      'watchdog.sweepRun': 'Run sweep',
      'watchdog.sweepRunning': 'Running…',
      'watchdog.sweepRefresh': 'Refresh',
      'watchdog.sweepLoading': 'Loading sweep…',
      'watchdog.sweepError': 'Sweep failed: {message}',
      'watchdog.sweepLoadError': 'Sweep unavailable: {message}',
      'watchdog.sweepRunDone': 'Sweep finished. Review each key below and decide.',
      'watchdog.sweepDeleted': 'Secret deleted.',
      'watchdog.sweepHeld': 'Secret saved and held in the Vault.',
      'watchdog.sweepHeldEnv': 'Secret saved and held in the Vault; the env file now holds a Vault reference.',
      'watchdog.sweepProjectSaved': 'Project updated.',
      'watchdog.sweepProject': 'Project',
      'watchdog.sweepUncategorized': 'Uncategorized',
      'watchdog.sweepSources': 'Sources',
      'watchdog.sweepItems': 'Items',
      'watchdog.sweepNoSources': 'No sweep sources are configured.',
      'watchdog.sweepManifest': 'Sweep map',
      'watchdog.sweepManifestPath': 'Sweep map: {path}',
      'watchdog.sweepManifestPresent': 'present',
      'watchdog.sweepManifestMissing': 'missing',
      'watchdog.sweepManifestInvalid': 'invalid',
      'watchdog.sweepManifestBindings': '{count} bindings',
      'watchdog.sweepManifestError': 'Sweep map error: {error}',
      'watchdog.sweepSource': 'Secret source',
      'watchdog.sweepUnknownKey': 'Swept key',
      'watchdog.sweepSourceSwept': 'scanned',
      'watchdog.sweepSourceMissing': 'missing',
      'watchdog.sweepSourceNotScanned': 'not scanned',
      'watchdog.sweepSourceSkipped': 'skipped',
      'watchdog.sweepSourceCount': '{items} items · {pending} pending',
      'watchdog.sweepCountPending': 'Pending {count}',
      'watchdog.sweepCountHeld': 'Held {count}',
      'watchdog.sweepCountDeleted': 'Deleted {count}',
      'watchdog.sweepCountReferenced': 'Referenced {count}',
      'watchdog.sweepCountValid': 'Valid {count}',
      'watchdog.sweepCountInvalid': 'Invalid {count}',
      'watchdog.sweepCountFormatInvalid': 'Invalid format {count}',
      'watchdog.sweepCountUntested': 'Untested {count}',
      'watchdog.sweepCountError': 'Check error {count}',
      'watchdog.sweepCountDuplicate': 'Duplicate of live {count}',
      'watchdog.sweepCountConflict': 'Conflicts with live {count}',
      'watchdog.sweepLastRun': 'Last run: {time}',
      'watchdog.sweepStatusPending': 'Pending',
      'watchdog.sweepStatusHeld': 'Held',
      'watchdog.sweepStatusDeleted': 'Deleted',
      'watchdog.sweepValidationTag': 'Validation: {status}',
      'watchdog.sweepProvider': 'Provider: {provider}',
      'watchdog.sweepRecommendation': 'Recommendation: {action} — {reason}',
      'watchdog.sweepRecommendationPlain': 'Recommendation: {action}',
      'watchdog.sweepRecommendDelete': 'Delete',
      'watchdog.sweepRecommendHold': 'Hold',
      'watchdog.sweepLiveIdentical': 'identical to live',
      'watchdog.sweepLiveDiffers': 'differs from live value',
      'watchdog.sweepLiveMeta': 'In Vault as {ref}: {relation}',
      'watchdog.sweepLiveRef': 'In Vault as {ref}',
      'watchdog.sweepEntries': '{total} backup entries · {live} already in the live Vault',
      'watchdog.sweepSourceState': 'Source: {state}',
      'watchdog.sweepEnvReference': 'Env reference: {reference}',
      'watchdog.sweepDelete': 'Delete',
      'watchdog.sweepSaveHold': 'Save & hold',
      'watchdog.sweepSaveHint': 'Env keys: value replaced by a Vault reference. Token sources: Save & hold keeps the token file; Delete removes it. Backup sources: kept on Save & hold, removed on Delete.',
      'watchdog.sweepDeleteHeld': 'Delete held secret',
      'watchdog.sweepConfirmDeleteTitle': 'Delete this secret?',
      'watchdog.sweepConfirmDeleteNote': 'It is removed from the Vault and from the env file (or its backup/token file). This cannot be undone.',
      'watchdog.sweepConfirmDelete': 'Confirm delete',
      'watchdog.sweepCancel': 'Cancel',
      'watchdog.sweepBulkScope': 'Folder scope',
      'watchdog.sweepScopeAll': 'All pending folders',
      'watchdog.sweepScopeHeldCount': '{count} held',
      'watchdog.sweepBulkSummary': '{pending} pending in {scope}: {recDelete} recommended Delete, {recHold} recommended Hold.',
      'watchdog.sweepBulkIgnoredNote': 'Ignored items are excluded from bulk actions.',
      'watchdog.sweepBulkHeldSummary': 'No eligible pending items in {scope}; {held} held item(s) can be restored.',
      'watchdog.sweepApplyRecommendations': 'Apply recommendations (delete {del}, hold {hold})',
      'watchdog.sweepSaveHoldOnly': 'Save & hold only',
      'watchdog.sweepDeleteRecommended': 'Delete recommended only',
      'watchdog.sweepBulkConfirmAllTitle': 'Apply recommendations in {scope}?',
      'watchdog.sweepBulkConfirmAllNote': 'Delete {del} items marked Delete and save & hold {hold} items in {scope}. Env values become ${VAULT:…} references; token files are kept; backups marked Delete are removed. This cannot be undone for deleted items.',
      'watchdog.sweepBulkConfirmAllSaveOnlyNote': 'Save & hold {hold} items in {scope}. Nothing is deleted. Env values become ${VAULT:…} references; token files are kept. Reversible with Restore.',
      'watchdog.sweepBulkConfirmHoldsTitle': 'Save & hold all pending items in {scope}?',
      'watchdog.sweepBulkConfirmHoldsNote': 'Save & hold all {hold} pending items in {scope}. Reversible with Restore.',
      'watchdog.sweepBulkConfirmDeleteTitle': 'Delete recommended items in {scope}?',
      'watchdog.sweepBulkConfirmDeleteNote': 'Delete {del} items marked Delete in {scope}; the rest stay pending.',
      'watchdog.sweepConfirmApply': 'Confirm apply',
      'watchdog.sweepApplying': 'Applying…',
      'watchdog.sweepApplied': 'Applied: {deleted} deleted, {held} saved & held.',
      'watchdog.sweepBulkFailed': '{failed} item(s) could not be applied and remain pending.',
      'watchdog.sweepStatusIgnored': 'Ignored',
      'watchdog.sweepRestore': 'Restore literal',
      'watchdog.sweepRestoreHeldFolder': 'Restore held in this folder',
      'watchdog.sweepConfirmRestoreTitle': 'Restore this item to pending?',
      'watchdog.sweepConfirmRestoreNote': 'Restore the literal value from the Vault into the env file and return this item to pending? Token and backup files were kept, so those items simply return to pending.',
      'watchdog.sweepConfirmRestoreFolderTitle': 'Restore held items in {scope} to pending?',
      'watchdog.sweepConfirmRestoreFolderNote': 'Restore {count} held items in {scope} to pending. Env literals are written back into the env file and the Vault copies are unset; token and backup files were kept, so those items simply return to pending.',
      'watchdog.sweepConfirmRestore': 'Confirm restore',
      'watchdog.sweepRestoring': 'Restoring…',
      'watchdog.sweepRestored': 'Restored to pending.',
      'watchdog.sweepRestoredFolder': 'Restored {restored} item(s) to pending.',
      'watchdog.sweepRestoreFailed': 'Restore finished with {failed} failed item(s).',
      'watchdog.sweepEmptyNoRun': 'No sweep has been run yet. Run a sweep to find stray keys.',
      'watchdog.sweepEmptyAfterRun': 'No stray keys found.',
      'watchdog.sweepReport': 'Report',
      'watchdog.sweepCopyReport': 'Copy report',
      'watchdog.sweepCopied': 'Report copied.',
      'watchdog.sweepCopyFailed': 'Could not copy the report. Select the report text to copy it manually.',
      'watchdog.decline': 'Decline',
      'watchdog.credCloudflareToken': 'Cloudflare API token',
      'watchdog.credCloudflareAccount': 'Cloudflare account ID',
      'watchdog.credGithubPublishToken': 'GitHub publish token',
      'watchdog.credGithubPat': 'GitHub token',
      'watchdog.credHostToken': 'Findings host token',
      'watchdog.credFindingsToken': 'Findings token',
      'watchdog.accessRequests': 'Access requests',
      'watchdog.accessLiveAgents': 'Live agents',
      'watchdog.accessNone': 'No pending requests.',
      'watchdog.noAgents': 'No live agents.',
      'watchdog.approval': 'Approval',
      'watchdog.approve': 'Approve',
      'watchdog.hold': 'Hold',
      'watchdog.deny': 'Deny',
      'watchdog.decisionError': 'Not recorded: {message}',
      'watchdog.governance': 'Governance',
      'watchdog.retry': 'Retry',
      'watchdog.back': 'Back',
      'watchdog.noChecks': 'No checks available.',
      'watchdog.scope': 'On-demand checks: this screen runs read-only checks on the Watchdog host when you open or refresh it, and Auto-watch rechecks every 30 seconds while it stays open. Checks never change settings or expose secrets or file contents. Background monitoring and automatic takeover are not enabled.',
      'watchdog.mode': 'Mode',
      'watchdog.enabled': 'Enabled',
      'watchdog.on': 'On',
      'watchdog.off': 'Off',
      'watchdog.signals': 'Signals',
      'watchdog.events': 'Events',
      'watchdog.recent': 'Recent events',
      'watchdog.none': 'No watchdog events are recorded.',
      'watchdog.unknownRule': 'Unknown rule',
      'watchdog.recorded': 'Recorded',
      'watchdog.noDetail': 'No further detail',

      'welcome.eyebrow': 'Native desktop shell',
      'welcome.title': 'Build on the surfaces DSH already owns.',
      'welcome.body': 'Open the developer API specs for the real slot, service, deliverable, and route contracts, or tailor the AI OS design system inside Design.',
      'welcome.cta': 'Open developer API specs',

      'api.title': 'Developer API specs',
      'api.summary': 'Preserved AI OS UI Shell developer specification and the native DSH implementation contract.',
      'api.tabsAria': 'Developer API reference sections',
      'api.tabDeveloperSpec': 'Developer Spec',
      'api.tabShell': 'Shell API',
      'api.tabDeliverables': 'Deliverables',
      'api.tabRuntime': 'Runtime & sources',
      'api.specSectionsAria': 'Developer specification sections',
      'api.specPreservedNote': 'Original AI OS UI Shell specification from the supplied zip, preserved verbatim. The Native Shell API tab documents the DSH-native implementation.',
      'api.specNavOverview': 'Overview',
      'api.specNavShell': 'Shell & governance',
      'api.specNavActions': 'UI actions',
      'api.specNavManifest': 'Manifest reference',
      'api.specNavSamples': 'Sample manifests',
      'api.specNavSource': 'Source spec',
      'api.specCopy': 'Copy spec',
      'api.specCopySource': 'Copy source spec',
      'api.specDownload': 'Download .md',
      'api.specSamplesHeading': 'Original sample manifests',
      'api.specSamplesNote': 'Four Developer UI Action manifests from uiShellSpec.ts. Edit the JSON draft below; this reference contract is not wired to the DSH-native app registry.',
      'api.specManifestValid': 'Valid JSON manifest.',
      'api.specManifestInvalid': 'Invalid JSON: {message}',
      'api.specReferenceNote': 'This is the original AI OS UI Shell manifest contract. The active DSH-native descriptor is aiosDesktopApps (see Shell API).',
      'api.slotsHeading': 'Client extension points',
      'api.slotsNote': 'slots.inject keeps each registration alive only while its owner exists; unloading the bundle removes it.',
      'api.kindListRoot': 'root / list',
      'api.kindKeyedRoot': 'root / keyed',
      'api.slotSidebarDesc': 'Adds the left-sidebar icon and localized label for this desktop.',
      'api.slotMainDesc': 'Keys the desktop page to its sidebar entry inside the native main column.',
      'api.servicesHeading': 'Native services called by this panel',
      'api.svcLayout': 'Switch to the native Conversation or Plugins panel without replacing the current Session.',
      'api.svcStart': 'Open the native blank Session draft for the current or most recent Workspace.',
      'api.svcPick': 'Open the Host-native directory picker and resolve to the selected path or null.',
      'api.svcLocale': 'Register and bind the desktop dictionary; visible labels follow the DSH locale.',
      'api.svcSlots': 'Register the sidebar and main-slot entries with Cordis disposal.',
      'api.svcRegistry': 'Register a desktop app tile from any client plugin; returns a disposer that removes it live.',
      'api.snippetHeading': 'Registration shape used by this bundle',
      'api.copy': 'Copy',
      'api.copied': 'Copied',
      'api.copyFailed': 'Clipboard unavailable',
      'api.registryHeading': 'Turn a plugin into a desktop app',
      'api.registryNote': 'Any DSH Client plugin can inject aiosDesktopApps and register a tile. The desktop subscribes live, so register and dispose update the icons and dock immediately. No fork of this shell is required.',
      'api.registryCounting': 'Live apps from the registry: {count}',
      'api.registryKindsHeading': 'Four launch kinds',
      'api.registryCompanionTitle': 'Companion launch (chat + component)',
      'api.registryCompanionDesc': 'The preferred app screen: switch to native DSH chat and open your React component in a companion tab in the right Sidebar. The opt-in ui-sidechat bundle adds /side conversations in the same native surface.',
      'api.registryPanelTitle': 'Panel launch',
      'api.registryPanelDesc': 'Point to any native main-panel key registered by your plugin. Selecting the tile calls ctx.layout.selectPanel(panelId).',
      'api.registryActionTitle': 'Action launch',
      'api.registryActionDesc': 'Run a callback in place. Use it for a quick command, picker, or opening something your plugin already owns.',
      'api.registryWindowTitle': 'Window launch',
      'api.registryWindowDesc': 'Render your own React view inside the AI OS window manager. Your render prop receives { app, t, close, openApp, openPanel, design }.',
      'api.registrySnippetHeading': 'Client registration example',
      'api.registryMethodsHeading': 'Registry service',
      'api.registryMethodRegister': 'Register one tile and return an idempotent disposer. Duplicate or reserved ids are refused.',
      'api.registryMethodList': 'List current registered app descriptors.',
      'api.registryMethodGet': 'Read one registered app descriptor by id.',
      'api.registryMethodSubscribe': 'Subscribe to register/dispose changes. Returns an idempotent disposer.',

      'starter.title': 'Starter app',
      'starter.heading': 'This tile came from the app registry',
      'starter.subtitle': 'It is registered through the same public aiosDesktopApps.register call available to any DSH Client plugin. This tile uses a window launch, so it opens and stays inside the AI OS Desktop.',
      'starter.liveNote': 'The desktop shell subscribes to the registry. Your plugin owns the tile, its window component, and cleanup through Cordis.',
      'starter.codeHeading': 'Minimum registration',
      'starter.openApi': 'Open API specs',
      'starter.backToDesktop': 'Close and return to desktop',
      'companion.tabTitle': 'App companion',
      'companion.missingTitle': 'App unavailable',
      'companion.missingDesc': 'This app was removed from the desktop registry. Close this tab or reopen the app from the desktop.',
      'companion.close': 'Close companion',
      'projectLab.launchError': 'Project Lab could not be opened in this session.',

      'overlay.aria': 'AI OS Desktop overlay',
      'overlay.popOut': 'Open overlay',
      'overlay.close': 'Exit overlay',
      'display.aria': 'Desktop display mode',
      'display.desktop': 'Desktop',
      'display.desktops': 'Desktops',
      'display.agents': 'Chat agents',
      'vdesk.aria': 'Virtual desktops',
      'vdesk.label': 'Desktop {n}',
      'desktops.heading': 'Virtual desktops',
      'desktops.note': 'Each desktop keeps its own open windows. Switch between them or add another desktop, up to four.',
      'desktops.windowCount': '{count} open window(s)',
      'desktops.empty': 'No open windows on this desktop.',
      'desktops.active': 'Active',
      'desktops.open': 'Open {name}',
      'desktops.add': 'Add desktop',
      'desktops.max': 'Four desktops is the current limit.',
      'desktops.remove': 'Remove {name}',
      'desktops.removeHint': 'Close its windows first to remove this desktop.',
      'agents.heading': 'Chat agents',
      'agents.note': 'Live DSH conversations from the native session list. Select one to open it in the in-desktop Browser window.',
      'agents.empty': 'No chat sessions are available yet.',
      'agents.running': 'Running',
      'agents.idle': 'Idle',
      'agents.main': 'Main chat',
      'agents.side': 'Side chat',
      'agents.subagent': 'Subagent',
      'agents.open': 'Open chat {title}',
      'agents.session': 'Session {id}',
      'launcher.guideDescription': 'Open AI OS Desktop in the right sidebar beside this conversation.',
      'launcher.opening': 'Opening AI OS Desktop…',
      'launcher.hint': 'If the desktop does not open, launch it from the left sidebar.',
      'launcher.open': 'Open AI OS Desktop',
      'sidecar.expand': 'Expand',
      'sidecar.expandHint': 'Open the full-canvas desktop in the main area',

      'api.deliverablesSummary': 'The shipped ui-deliverables plugin already owns file cards and review tabs. This desktop documents and links to that behavior; it does not reimplement it.',
      'api.presentToolHeading': 'Model delivery tool',
      'api.presentToolDesc': 'DSH records the declaration after the turn. Delivery cards render in the conversation turn tail. Terminal-created files need present for delivery cards and inline-code links.',
      'api.surfacesHeading': 'Native deliverables surfaces',
      'api.surfaceCardsTitle': 'Delivery cards',
      'api.surfaceCardsDesc': 'Declarations from present render in conversation.chat.turnTail after the turn ends.',
      'api.surfaceChangesTitle': 'Changed-files card',
      'api.surfaceChangesDesc': 'The Host workspace/changes announcement feeds a card served by authenticated summary and diff routes.',
      'api.surfaceReviewTitle': 'Review tab',
      'api.surfaceReviewDesc': 'Changed-file rows open the native changes-review tab in the right Sidebar.',
      'api.surfaceActionsTitle': 'Native file actions',
      'api.surfaceActionsDesc': 'Open and reveal controls contribute through deliverables.file.actions and deliverables.review.file.actions.',
      'api.routesHeading': 'Authenticated Host routes owned by ui-deliverables',
      'api.colMethod': 'Method',
      'api.colRoute': 'Route',
      'api.colPurpose': 'Purpose',
      'api.routeHost': 'Read serving-Host desktop availability and destination metadata.',
      'api.routePresentOpen': 'Open or reveal one declared delivered file through its Session event coordinates.',
      'api.routeSummary': 'Serve one announced workspace/changes summary while its Session lives.',
      'api.routeDiff': 'Serve one listed file turn-start and turn-end comparison while its Session lives.',
      'api.routeChangedOpen': 'Open or reveal one changed file on the Host desktop.',
      'api.routesNote': 'These document-relative routes are authenticated by the DSH Host connection. They are not a public unauthenticated API.',
      'api.reviewHeading': 'Review resource address',
      'api.reviewDesc': 'ui-deliverables claims this native right-Sidebar resource for each announced turn.',
      'api.limitsHeading': 'Current limits to design around',
      'api.limit1': 'Changed-file comparisons are turn snapshots, not the current file. The review stops drawing after 5,000 lines.',
      'api.limit2': 'Declarations record paths, not file bytes. Reopening or transferring a Session requires the source files to remain accessible.',
      'api.limit3': 'Native opening requires a Host desktop. Sidebar preview remains available without one.',
      'api.limit4': 'Inline-code file mentions resolve only by exact path, unique argument alias, or unique basename.',

      'api.runtimeHeading': 'Grounded runtime',
      'api.runtimeNote': 'Observed in the running DSH instance while this bundle was built. Re-check these facts after a DSH upgrade.',
      'api.factHost': 'Host package',
      'api.factDeliverables': 'Deliverables UI',
      'api.factSidechat': 'Side-chat bundle',
      'api.factSidechatValue': '@deepseek-ai/dsh-client-ui-sidechat · 0.4.0-rc.1 (installed; /side command)',
      'api.factProfile': 'Active profile',
      'api.factProfileValue': 'desktop / web client surface',
      'api.factBundle': 'This bundle',
      'api.factPanel': 'Panel key',
      'api.themeHeading': 'Native host tokens observed in DSH',
      'api.themeNote': 'These --dsw-alias-* tokens are available to native DSH contributions. The AI OS Desktop canvas intentionally uses its own scoped --aios-* design system from the zip, with its own light and dark modes.',
      'api.sourcesHeading': 'Sources',
      'api.sourceReadme': 'ui-deliverables README',
      'api.sourceReadmeDetail': 'Primary API instructions for delivery cards, changed files, review, and native actions.',
      'api.sourcePackage': 'Installed package source',
      'api.sourcePackageDetail': 'Exact route constants, slot declarations, event names, and review address format for 0.4.0-rc.1.',
      'api.sourceInspect': 'Live Client and Host inspection',
      'api.sourceInspectDetail': 'Runtime version, mounted package, slot catalog, service signatures, and current theme tokens.',
      'api.specsHeading': 'Bundled developer specs',
      'api.specJson': 'Machine-readable shell and deliverables contract.',
      'api.specGuide': 'Registration, service, theme, and integration guide.',
      'api.specAppGuide': 'Plugin-to-app quickstart: aiosDesktopApps registration, launch kinds, lifecycle, and a copyable example.',
      'api.specManifestSchema': 'JSON Schema for the serializable app descriptor fields, with runtime callbacks documented separately.',
      'api.specIntegration': 'Native deliverables handoff, routes, and limits.',
      'api.specOriginal': 'Original AI OS UI Shell developer specification, copied verbatim from the supplied zip.',
      'api.specOriginalFull': 'Full developer spec markdown from uiShellSpec.ts (the original Copy Full Spec source).',
      'api.specOriginalSource': 'Original TypeScript manifest types, constants, and four sample manifests.',
      'api.specOriginalSchema': 'JSON Schema derived from the original DeveloperUIActionManifest interface.',
      'api.specOriginalSamples': 'The four original sample Developer UI Action manifests as JSON.',
      'api.specOriginalTokens': 'Original AI OS design tokens, theme presets, and export definitions.',
      'api.specOriginalBuilder': 'Original Developer Lab spec navigation and manifest builder source.',
      'api.specOriginalDesignTool': 'Original design settings and token inspector source.',
      'api.specOriginalThemeEngine': 'Original AI OS theme engine source.',
      'api.specOriginalGovernance': 'Original governance and readiness types used by the UI Action manifest contract.',

      'del.intro': 'A native tour of the delivery contract that already runs in this DSH Web profile.',
      'del.flowHeading': 'Native delivery flow',
      'del.flow1Title': 'Agent declares a file',
      'del.flow1Desc': 'Call present with final files accessible through the Session filesystem.',
      'del.flow2Title': 'DSH records the turn',
      'del.flow2Desc': 'deliverables/presented and workspace/changes remain in the Session event log.',
      'del.flow3Title': 'Native chat renders cards',
      'del.flow3Desc': 'ui-deliverables contributes to conversation.chat.turnTail when the turn ends.',
      'del.flow4Title': 'Review opens in the right Sidebar',
      'del.flow4Desc': 'Changed files reveal the changes-review tab; delivered files preview in the Sidebar.',
      'del.contractHeading': 'Developer contract at a glance',
      'del.contractCopy': 'Copy contract',
      'del.doesHeading': 'What this desktop does',
      'del.does1': 'Uses real DSH slots, locale dictionaries, and theme tokens.',
      'del.does2': 'Delegates navigation to ctx.layout and native Workspace actions to ctx.uiWorkspace.',
      'del.does3': 'Documents the exact route metadata and review address from the installed ui-deliverables source.',
      'del.doesNotHeading': 'What it deliberately does not do',
      'del.not1': 'It does not mount an iframe, shadow-root app, Express server, or second chat stack.',
      'del.not2': 'It does not invent file cards, notifications, or completion states.',
      'del.not3': 'It does not replace ui-deliverables or patch its behavior.',
      'del.tryHeading': 'Try the native cards',
      'del.tryDesc': 'Ask the agent to create a file and call present, then open the delivery card in this same DSH conversation. Those cards belong to native chat, not to this desktop window.',

      'act.title': 'Native actions',
      'act.intro': 'These controls call the same DSH services used by the surrounding interface. They are real actions, not mock data.',
      'act.newSession': 'New session',
      'act.newSessionDesc': 'ctx.uiWorkspace.startSession() opens the native blank draft in the current or most recent Workspace.',
      'act.openConversation': 'Open conversation',
      'act.openConversationDesc': 'ctx.layout.selectPanel("conversation") returns to native chat.',
      'act.openPlugins': 'Open plugins',
      'act.openPluginsDesc': 'ctx.layout.selectPanel("plugins") opens the native Plugin Manager.',
      'act.pickFolder': 'Pick folder',
      'act.pickFolderDesc': 'ctx.uiWorkspace.pickDirectory() opens the Host-native folder picker.',
      'act.picking': 'Waiting for the native folder picker...',
      'act.picked': 'Selected: {path}',
      'act.cancelled': 'Folder selection cancelled.',
      'act.failed': 'Action failed: {message}',
      'act.disclosure': 'Navigation actions can change the active DSH panel. The folder picker only returns a selection; this desktop does not change folders or send a chat message.',

      'design.title': 'Design & tokens',
      'design.subtitle': 'The AI OS visual system from the zip, scoped to this desktop. DSH still owns its own interface outside this panel.',
      'design.tabsAria': 'Design and token sections',
      'design.tabControls': 'Theme & ergonomics',
      'design.tabTokens': 'Token inspector',
      'design.tabExport': 'Export',
      'design.modeAria': 'AI OS color scheme',
      'design.modeLight': 'Light',
      'design.modeDark': 'Dark',
      'design.modeNote': 'Light and dark mode belong to the AI OS desktop itself. Switching mode changes only this panel and never rewrites the DSH document theme.',
      'design.presetsHeading': 'Curated theme presets',
      'design.presetsNote': 'Six presets from uiShellTokens.ts. Each carries its own canvas, glass surface, accent, blur, radius, typography, and motion defaults.',
      'design.accentHeading': 'Accent palette',
      'design.accentNote': 'The active accent is used for primary actions, focus rings, selection, and token export. Button ink contrast is calculated automatically.',
      'design.accentContrast': '{hex} · {ratio}:1 contrast',
      'design.appearanceHeading': 'Glass, geometry & typography',
      'design.glassOpacity': 'Glass opacity',
      'design.glassBlur': 'Backdrop blur',
      'design.glassValue': '{value}%',
      'design.blurValue': '{value}px',
      'design.radiusLabel': 'Corner radius scale',
      'design.radiusSharp': 'Sharp',
      'design.radiusBalanced': 'Balanced',
      'design.radiusSoft': 'Soft',
      'design.fontLabel': 'Typography pairing',
      'design.fontScale': 'Type scale',
      'design.ambientLabel': 'Ambient motion',
      'design.ambientToggle': 'Enabled',
      'design.ambientOff': 'Off',
      'design.sheetsHeading': 'Style sheets',
      'design.sheetOpaque': 'Opaque glass',
      'design.sheetOpaqueDesc': 'Frosted AI OS shell panels with the current glass opacity and blur.',
      'design.sheetHigh': 'High contrast',
      'design.sheetHighDesc': 'Stronger borders, higher effective opacity, and a quieter shadow for legibility.',
      'design.sheetCompact': 'Compact ops',
      'design.sheetCompactDesc': 'Higher effective opacity with tighter padding and gaps for dense operations.',
      'design.ergonomicsHeading': 'Runtime ergonomics',
      'design.verbosityLabel': 'Verbosity',
      'design.verbosityMinimal': 'Minimal',
      'design.verbosityBalanced': 'Balanced',
      'design.verbosityDiagnostic': 'Diagnostic',
      'design.verbosityDesc': '0–3 hides secondary descriptions; 4–7 is balanced; 8–10 reveals the live shell state in API specs.',
      'design.whiteSpaceLabel': 'White space',
      'design.whiteSpaceDesc': 'Uses the template formula: padding = 12 + 1.6 × value, gap = 6 + 1.4 × value.',
      'design.whiteSpaceReadout': '{value}/10 · pad {pad}px · gap {gap}px',
      'design.maxActionsLabel': 'Max actions per screen',
      'design.maxActionsReadout': '{value} actions cap',
      'design.maxActionsDesc': 'Caps the visible quick-action cards in Native actions. Navigation, tabs, and window controls stay available.',
      'design.reset': 'Reset to Midnight Glass',
      'design.persistenceNote': 'Design settings are saved as a local UI preference for this desktop only. They are not project records and are not synced.',
      'design.scopeNote': 'Scoped design: the AI OS tokens are applied as inline custom properties on this desktop root. They do not alter DSH CSS variables or other plugins.',
      'design.tokensHeading': 'AI OS token inspector',
      'design.tokensNote': 'The zip token names and eight categories are compiled live from the current AI OS theme and ergonomics. Values below are the scoped CSS variables actually applied on this panel.',
      'design.tokenCount': '{count} live tokens across 8 categories',
      'design.exportHeading': 'Developer export',
      'design.exportNote': 'Copy the current AI OS design system as W3C design-token JSON or a scoped CSS block. Unlike the original standalone app, the selector is the desktop panel root.',
      'design.jsonLabel': 'W3C design-token JSON',
      'design.cssLabel': 'Scoped AI OS CSS variables',
      'design.diagnostic': 'Live shell state: {styleSheet}; theme {presetId} ({mode}); verbosity {verbosity}/10; white space {whiteSpace}/10 ({pad}px pad, {gap}px gap); action cap {maxActions}.',
      'design.hiddenActions': '{count} quick-action card(s) hidden by the current action cap.',
    }

    const ZH = Object.assign({}, EN, {
      'panel': 'AI OS 桌面（原生）',
      'title': 'AI OS 桌面',
      'badgeNative': '原生外壳',
      'badgeInDesktop': '桌面内应用',
      'showDesktop': '显示桌面',
      'app.api.title': 'API 规格与开发者指南',
      'app.design.title': '设计设置',
      'app.deliverables.title': '交付物',
      'app.project-manager.title': '项目管理器',
      'app.memory.title': '记忆',
      'app.watchdog.title': '看门狗',
      'app.actions.title': '原生操作',
      'api.title': '开发者 API 规格',
      'api.summary': '保留的 AI OS UI Shell 开发者规格与原生 DSH 实现合约。',
      'api.tabDeveloperSpec': '开发者规格',
      'api.tabShell': '外壳 API',
      'api.tabDeliverables': '交付物',
      'api.tabRuntime': '运行时与来源',
      'api.specNavOverview': '概览',
      'api.specNavShell': '外壳与治理',
      'api.specNavActions': '界面操作',
      'api.specNavManifest': '清单参考',
      'api.specNavSamples': '示例清单',
      'api.specNavSource': '源规格',
      'del.intro': '原生交付合约导览，该合约已在本 DSH Web 配置中运行。',
      'act.title': '原生操作',
    })

    const SHELL_SNIPPET = [
      "const PANEL_ID = 'aios-desktop-native'",
      '',
      "ctx.slots.inject('sidebar.panellist', function* () {",
      "  yield ctx.slots.register({",
      "    name: 'sidebar.panellist', id: PANEL_ID, order: 36,",
      "    label: () => t('panel'),",
      '  }, DesktopIcon)',
      '})',
      '',
      "ctx.slots.inject('main', function* () {",
      "  yield ctx.slots.register({",
      "    name: 'main', key: PANEL_ID, locale: NS,",
      '  }, Desktop)',
      '})',
    ].join('\n')

    const CONTRACT_SNIPPET = [
      "present({ files: [{ path: 'C:/work/report.pdf', description: 'Final report' }] })",
      '',
      'conversation.chat.turnTail        delivery + changed-file cards',
      'deliverables.file.actions         native open / reveal',
      'deliverables.review.file.actions  review-tab native actions',
      'dsh-resource://changes-review/session/<sessionId>/<seq>/<turn>',
      '',
      'GET  /api/changes.summary         ?sessionId&seq',
      'GET  /api/changes.diff            ?sessionId&seq&index',
      'POST /api/changes.open            ?sessionId&seq&index',
      'GET  /api/present.host',
      'POST /api/present.open            ?sessionId&seq&index',
    ].join('\n')

    const REGISTRY_SNIPPET = [
      'ctx.aiosDesktopApps.register({',
      "  id: 'my-canvas-app',",
      "  title: 'My canvas app',",
      "  description: 'Chat + my companion component',",
      "  tone: 'success',",
      "  glyph: 'files',",
      '  launch: {',
      "    kind: 'companion',",
      '    render: ({ t, design }) => <MyCanvasCompanion />,',
      '  },',
      '})',
      '',
      "// Other launch kinds: 'panel' (existing DSH main panel),",
      "// 'action' (callback), or 'window' (AI OS desktop window).",
    ].join('\n')

    const SLOT_DEFS = [
      { name: 'sidebar.panellist', kindKey: 'api.kindListRoot', descKey: 'api.slotSidebarDesc' },
      { name: 'main', kindKey: 'api.kindKeyedRoot', descKey: 'api.slotMainDesc' },
    ]

    const SERVICE_DEFS = [
      { code: 'ctx.aiosDesktopApps.register(app)', descKey: 'api.svcRegistry' },
      { code: 'ctx.layout.selectPanel(id)', descKey: 'api.svcLayout' },
      { code: 'ctx.uiWorkspace.startSession()', descKey: 'api.svcStart' },
      { code: 'ctx.uiWorkspace.pickDirectory()', descKey: 'api.svcPick' },
      { code: 'ctx.locale.register() / bind()', descKey: 'api.svcLocale' },
      { code: 'ctx.slots.inject() / register()', descKey: 'api.svcSlots' },
    ]

    const SURFACE_DEFS = [
      { titleKey: 'api.surfaceCardsTitle', descKey: 'api.surfaceCardsDesc' },
      { titleKey: 'api.surfaceChangesTitle', descKey: 'api.surfaceChangesDesc' },
      { titleKey: 'api.surfaceReviewTitle', descKey: 'api.surfaceReviewDesc' },
      { titleKey: 'api.surfaceActionsTitle', descKey: 'api.surfaceActionsDesc' },
    ]

    const ROUTE_DEFS = [
      { method: 'GET', path: '/api/present.host', descKey: 'api.routeHost' },
      { method: 'POST', path: '/api/present.open', descKey: 'api.routePresentOpen' },
      { method: 'GET', path: '/api/changes.summary', descKey: 'api.routeSummary' },
      { method: 'GET', path: '/api/changes.diff', descKey: 'api.routeDiff' },
      { method: 'POST', path: '/api/changes.open', descKey: 'api.routeChangedOpen' },
    ]

    const LIMIT_KEYS = ['api.limit1', 'api.limit2', 'api.limit3', 'api.limit4']

    const FLOW_DEFS = [
      { titleKey: 'del.flow1Title', descKey: 'del.flow1Desc' },
      { titleKey: 'del.flow2Title', descKey: 'del.flow2Desc' },
      { titleKey: 'del.flow3Title', descKey: 'del.flow3Desc' },
      { titleKey: 'del.flow4Title', descKey: 'del.flow4Desc' },
    ]

    const BROWSER_START_PAGE = [
      '<!doctype html><html><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<style>',
      'html,body{height:100%;margin:0}',
      'body{display:grid;place-items:center;font-family:Inter,Segoe UI,system-ui,sans-serif;color:#e6f2ef;background:radial-gradient(620px 360px at 20% 0%,#123d3a 0,transparent 65%),radial-gradient(520px 360px at 100% 100%,#17304b 0,transparent 65%),#07151a}',
      'main{max-width:420px;padding:28px;text-align:center}',
      '.mark{width:62px;height:62px;margin:0 auto 18px;border-radius:50%;display:grid;place-items:center;background:#17d7a0;color:#05201a;font-weight:800;font-size:22px;box-shadow:0 0 42px rgba(23,215,160,.35)}',
      'h1{margin:0 0 10px;font-size:22px;letter-spacing:-.02em}',
      'p{margin:0 0 14px;font-size:13px;line-height:1.6;color:#9ab5b0}',
      '.hint{display:inline-block;padding:7px 10px;border:1px solid rgba(23,215,160,.3);border-radius:999px;font-size:11px;color:#b8d9d2}',
      '</style></head><body><main>',
      '<div class="mark">AI</div><h1>AI OS Browser</h1>',
      '<p>Enter a web address in the bar above to browse inside this window. The native DSH chat stays alongside it.</p>',
      '<span class="hint">Sandboxed page view · Desktop stays open</span>',
      '</main></body></html>',
    ].join('')

    const APPS = [
      { id: 'open-chat', titleKey: 'app.open-chat.title', descKey: 'app.open-chat.desc', tone: 'brand', glyph: 'chat', icon: OpenChatIcon, windowed: true, builtin: 'open-chat', window: { w: 1120, h: 720 } },
      { id: 'chat-browser', titleKey: 'app.chat-browser.title', descKey: 'app.chat-browser.desc', tone: 'brand', glyph: 'browser', windowed: true, builtin: 'chat-browser', window: { w: 1040, h: 660 } },
      { id: 'chat-canvas', titleKey: 'app.chat-canvas.title', descKey: 'app.chat-canvas.desc', tone: 'info', glyph: 'canvas', windowed: true, builtin: 'chat-canvas', window: { w: 1040, h: 660 } },
      { id: 'project-manager', titleKey: 'app.project-manager.title', descKey: 'app.project-manager.desc', tone: 'success', glyph: 'lab', windowed: true, builtin: 'project-manager', window: { w: 1080, h: 700 } },
      { id: 'container', titleKey: 'app.container.title', descKey: 'app.container.desc', tone: 'success', glyph: 'files', windowed: true, builtin: 'container', window: { w: 1040, h: 720 } },
      { id: 'video-reviewer', titleKey: 'app.video-reviewer.title', descKey: 'app.video-reviewer.desc', tone: 'info', glyph: 'video', windowed: true, builtin: 'video-reviewer', window: { w: 1120, h: 720 } },
      { id: 'profile', optionsOnly: true, titleKey: 'app.profile.title', descKey: 'app.profile.desc', tone: 'info', glyph: 'profile', windowed: true, builtin: 'profile', window: { w: 860, h: 660 } },
      { id: 'platform-accounts', optionsOnly: true, titleKey: 'app.platform-accounts.title', descKey: 'app.platform-accounts.desc', tone: 'info', glyph: 'profile', windowed: true, builtin: 'platform-accounts', window: { w: 980, h: 720 } },
      { id: 'memory', optionsOnly: true, titleKey: 'app.memory.title', descKey: 'app.memory.desc', tone: 'neutral', glyph: 'files', windowed: true, builtin: 'memory', window: { w: 760, h: 580 } },
      { id: 'watchdog', optionsOnly: true, titleKey: 'app.watchdog.title', descKey: 'app.watchdog.desc', tone: 'warn', glyph: 'shield', windowed: true, builtin: 'watchdog', window: { w: 820, h: 600 } },
      { id: 'api', optionsOnly: true, titleKey: 'app.api.title', descKey: 'app.api.desc', tone: 'info', glyph: 'code', windowed: true, window: { w: 800, h: 600 } },
      { id: 'design', optionsOnly: true, titleKey: 'app.design.title', descKey: 'app.design.desc', tone: 'info', glyph: 'sliders', windowed: true, window: { w: 820, h: 610 } },
      { id: 'deliverables', optionsOnly: true, titleKey: 'app.deliverables.title', descKey: 'app.deliverables.desc', tone: 'success', glyph: 'files', windowed: true, window: { w: 760, h: 580 } },
    ]

    // A web profile shares the account bundle but runs the browser-safe apps only.
    // These built-ins depend on the native DSH Desktop host (native webview/capture,
    // host desktop recording, native file actions, or host device/credential admin).
    const WEB_PROFILE_EXCLUDED_APP_IDS = ['chat-browser', 'video-reviewer', 'deliverables', 'watchdog']
    function appAllowedInWebProfile(app) { return Boolean(app) && !WEB_PROFILE_EXCLUDED_APP_IDS.includes(app.id) }
    function canManageUsers(account) { return Boolean(account && account.role === 'admin') }

    const OPEN_CHAT_TABS = [
      { id: 'chat', key: 'openChat.tab.chat' },
      { id: 'trajectory', key: 'openChat.tab.trajectory' },
      { id: 'statistics', key: 'openChat.tab.statistics' },
      { id: 'reasoning', key: 'openChat.tab.reasoning' },
      { id: 'container', key: 'openChat.tab.container' },
    ]

    // Native Chat "work details" preference source (ui-chat.transcriptView),
    // attached from the optional configForms client service in apply(). Null
    // until attached and in standalone previews: reads as the standard
    // (collapsed + Summary) step-detail default.
    let chatDisplaySource = null

    const BUILTIN_APP_IDS = new Set(APPS.map((app) => app.id))
    const APP_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,63}$/
    const APP_TONES = new Set(['brand', 'info', 'success', 'warn', 'neutral'])

    function normalizeRegisteredApp(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new TypeError('aiosDesktopApps.register expects an app descriptor object.')
      }
      if (typeof input.id !== 'string' || !APP_ID_PATTERN.test(input.id)) {
        throw new TypeError('Desktop app id must match ' + APP_ID_PATTERN + ' (lowercase, 2–64 characters).')
      }
      if (BUILTIN_APP_IDS.has(input.id)) {
        throw new Error('Desktop app id "' + input.id + '" is reserved by the native desktop.')
      }
      if (typeof input.title !== 'string' || input.title.trim().length === 0 || input.title.length > 80) {
        throw new TypeError('Desktop app title must be a non-empty string of at most 80 characters.')
      }
      if (input.description !== undefined && typeof input.description !== 'string') {
        throw new TypeError('Desktop app description must be a string when provided.')
      }
      if (input.icon !== undefined && input.icon !== null && typeof input.icon !== 'function' && typeof input.icon !== 'object') {
        throw new TypeError('Desktop app icon must be a React component or element when provided.')
      }
      if (!input.launch || typeof input.launch !== 'object' || Array.isArray(input.launch)) {
        throw new TypeError('Desktop app launch descriptor is required.')
      }
      const launch = input.launch
      let normalizedLaunch
      if (launch.kind === 'panel') {
        if (typeof launch.panelId !== 'string' || launch.panelId.trim().length === 0) {
          throw new TypeError('A panel launch needs a non-empty panelId.')
        }
        normalizedLaunch = Object.freeze({ kind: 'panel', panelId: launch.panelId })
      } else if (launch.kind === 'action') {
        if (typeof launch.run !== 'function') {
          throw new TypeError('An action launch needs a run function.')
        }
        normalizedLaunch = Object.freeze({ kind: 'action', run: launch.run })
      } else if (launch.kind === 'companion') {
        if (typeof launch.render !== 'function') {
          throw new TypeError('A companion launch needs a render function.')
        }
        normalizedLaunch = Object.freeze({
          kind: 'companion',
          render: launch.render,
          title: typeof launch.title === 'string' && launch.title.trim() ? launch.title.trim().slice(0, 80) : null,
        })
      } else if (launch.kind === 'window') {
        if (typeof launch.render !== 'function') {
          throw new TypeError('A window launch needs a render function.')
        }
        const size = launch.defaultSize && typeof launch.defaultSize === 'object' ? launch.defaultSize : {}
        normalizedLaunch = Object.freeze({
          kind: 'window',
          render: launch.render,
          defaultSize: Object.freeze({
            w: clampInt(size.w, 320, 1400, 640),
            h: clampInt(size.h, 240, 1000, 480),
          }),
        })
      } else {
        throw new TypeError('Desktop app launch.kind must be "companion", "panel", "action", or "window".')
      }
      // Optional Player Mode metadata. `player: true` makes the app available
      // in Player Mode. `chat` pins the DSH conversation that belongs to the
      // app: the chat pane beside the app opens on it and labels it with
      // `label` instead of the session's own title. When the bound session is
      // not present in the live session list the pane falls back to the
      // scoped default, so a binding never breaks on another machine.
      const chatInput = input.chat && typeof input.chat === 'object' && !Array.isArray(input.chat) ? input.chat : null
      const normalizedChat = chatInput ? Object.freeze({
        sessionId: typeof chatInput.sessionId === 'string' ? chatInput.sessionId.trim().slice(0, 200) : '',
        label: typeof chatInput.label === 'string' ? chatInput.label.trim().slice(0, 80) : '',
        title: typeof chatInput.title === 'string' ? chatInput.title.trim().slice(0, 120) : '',
      }) : null
      return Object.freeze({
        id: input.id,
        title: input.title.trim(),
        description: typeof input.description === 'string' ? input.description.trim().slice(0, 320) : '',
        tone: APP_TONES.has(input.tone) ? input.tone : 'neutral',
        glyph: typeof input.glyph === 'string' && input.glyph.length > 0 ? input.glyph : 'app',
        icon: input.icon || null,
        player: input.player === true,
        chat: normalizedChat && (normalizedChat.sessionId || normalizedChat.title) ? normalizedChat : null,
        launch: normalizedLaunch,
      })
    }

    function createDesktopAppRegistry() {
      const apps = new Map()
      const listeners = new Set()
      const notify = () => {
        for (const listener of Array.from(listeners)) {
          try {
            listener()
          } catch (error) {
            console.error('AI OS Desktop app registry listener failed', error)
          }
        }
      }
      return {
        /**
         * Register one app tile. Returns an idempotent disposer.
         * The tile appears live on the desktop and is removed on dispose.
         */
        register(input) {
          const record = normalizeRegisteredApp(input)
          if (apps.has(record.id)) {
            throw new Error('A desktop app with id "' + record.id + '" is already registered.')
          }
          apps.set(record.id, record)
          notify()
          let disposed = false
          return () => {
            if (disposed) return
            disposed = true
            if (apps.get(record.id) === record) {
              apps.delete(record.id)
              notify()
            }
          }
        },
        /** List current app descriptors. The returned array is a copy. */
        list() {
          return Array.from(apps.values())
        },
        /** Read one registered app by id. */
        get(id) {
          return apps.get(id)
        },
        /** Subscribe to register/dispose changes. Returns an idempotent disposer. */
        subscribe(listener) {
          if (typeof listener !== 'function') throw new TypeError('aiosDesktopApps.subscribe expects a function.')
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    function appLabel(t, app) {
      return app.titleKey ? t(app.titleKey) : app.title
    }

    function appHint(t, app) {
      return app.descKey ? t(app.descKey) : (app.description || appLabel(t, app))
    }

    function appIsWindowed(app) {
      return app.windowed === true || Boolean(app.launch && app.launch.kind === 'window')
    }

    // Open Chat, Browser, and Canvas render their own split. Watchdog is
    // content-first: it must NOT load an embedded chat pane by default, so its
    // content fills the maximized window; chat opens on demand from the shell
    // footer's Chat launcher (the Open Chat side overlay). Every other window
    // app is framed with the native DSH chat pane on the left so the user can
    // discuss what they are viewing.
    function windowUsesContentChatSplit(id) {
      return id !== 'open-chat' && id !== 'chat-browser' && id !== 'chat-canvas' && id !== 'watchdog'
    }

    function appWindowSize(app) {
      if (app.window) return app.window
      if (app.launch && app.launch.kind === 'window') return app.launch.defaultSize
      return { w: 640, h: 480 }
    }

    function readSessionRows(sessions, scope) {
      try {
        const state = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function'
          ? sessions.list.getSnapshot()
          : null
        if (!state || !state.byId) return []
        const stringScope = typeof scope === 'string'
        const allowed = Array.isArray(scope)
          ? new Set(scope)
          : (scope && typeof scope === 'object' && Array.isArray(scope.ids) ? new Set(scope.ids) : null)
        return Object.values(state.byId)
          .map((summary) => {
            const id = String(summary.sessionId || summary.id || '')
            return {
              id,
              title: summary.displayTitle || summary.title || ('Session ' + id.slice(0, 8)),
              running: summary.running === true,
              origin: typeof summary.origin === 'string' ? summary.origin : 'main',
              cwd: typeof summary.cwd === 'string' ? summary.cwd : '',
              workspaceId: typeof summary.workspaceId === 'string' ? summary.workspaceId : '',
              updatedAt: Number(summary.updatedAt) || 0,
            }
          })
          .filter((row) => row.id.length > 0 && (stringScope ? (scope !== '' && row.workspaceId === scope) : (!allowed || allowed.has(row.id))))
          .sort((left, right) => right.updatedAt - left.updatedAt)
          .slice(0, 50)
      } catch (error) {
        console.error('AI OS Desktop session list read failed', error)
        return []
      }
    }

    // Resolve the game chat for an app that declared `chat`. Only an explicitly
    // bound session is looked up here; the pin is ignored when the session does
    // not exist in the live list. The returned scope contains that one session,
    // so the pane beside the game cannot drift to an unrelated conversation.
    function boundChatForApp(app, sessions) {
      try {
        const chat = app && app.chat
        if (!chat || typeof chat !== 'object') return null
        const wantId = typeof chat.sessionId === 'string' ? chat.sessionId : ''
        const wantTitle = typeof chat.title === 'string' ? chat.title : ''
        if (!wantId && !wantTitle) return null
        const rows = readSessionRows(sessions, undefined)
        const hit = (wantId && rows.find((row) => row.id === wantId))
          || (wantTitle && rows.find((row) => row.title === wantTitle))
          || null
        if (!hit) return null
        return {
          sessionId: hit.id,
          label: chat.label || ((app.title || 'Game') + ' chat'),
          scope: { ids: [hit.id], ready: true },
        }
      } catch (error) {
        console.error('AI OS Desktop game chat binding failed', error)
        return null
      }
    }

    // The DSH main view marks the Session the owner is actually viewing with
    // its `mainView` retention count; that is the same live signal DSH's own
    // DocumentTitle, session status and Workspace shortcuts read. Session
    // summaries carry no workspaceId in this runtime, so the active host
    // Workspace is the one whose membership lists that main-view Session.
    function readMainViewSessionId(sessions) {
      try {
        const state = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function'
          ? sessions.list.getSnapshot()
          : null
        if (!state || !state.byId) return ''
        const rows = Object.values(state.byId)
        // Prefer the session with the strongest main-view retention; if DSH
        // has not released an older view, the most recently updated one wins.
        const retained = rows
          .filter((summary) => summary && (Number(summary.retainedBy && summary.retainedBy.mainView) || 0) > 0)
          .sort((left, right) => (Number(right.retainedBy && right.retainedBy.mainView) || 0) - (Number(left.retainedBy && left.retainedBy.mainView) || 0)
            || (Number(right.updatedAt) || 0) - (Number(left.updatedAt) || 0))
        const row = retained[0]
        return row ? String(row.sessionId || row.id || '') : ''
      } catch (error) {
        console.error('AI OS Desktop main-view session read failed', error)
        return ''
      }
    }

    // Resolve the active host Workspace scope from the live DSH snapshots:
    // `ready` stays false until both lists have arrived, and a ready list with
    // no main-view Session (or a Session outside every Workspace) resolves to
    // an empty ready scope so callers fail closed instead of showing every
    // Session or the local profile workspace.
    function readHostWorkspaceScope(workspaces, sessions) {
      try {
        const list = workspaces && workspaces.list ? workspaces.list : null
        if (!list || typeof list.getSnapshot !== 'function') return { ready: false, workspaceId: '', sessionIds: [], mainSessionId: '' }
        const snapshot = list.getSnapshot()
        const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
        const sessionState = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function'
          ? sessions.list.getSnapshot()
          : null
        const ready = Boolean(snapshot && snapshot.phase === 'ready' && sessionState && sessionState.phase === 'ready')
        const mainSessionId = readMainViewSessionId(sessions)
        const workspace = mainSessionId
          ? items.find((entry) => entry && Array.isArray(entry.sessionIds) && entry.sessionIds.includes(mainSessionId))
          : null
        return {
          ready,
          workspaceId: workspace && typeof workspace.workspaceId === 'string' ? workspace.workspaceId : '',
          sessionIds: workspace && Array.isArray(workspace.sessionIds) ? workspace.sessionIds.slice() : [],
          mainSessionId: workspace ? mainSessionId : '',
        }
      } catch (error) {
        console.error('AI OS Desktop host workspace read failed', error)
        return { ready: false, workspaceId: '', sessionIds: [], mainSessionId: '' }
      }
    }

    function waitForSessionListed(sessions, sessionId, timeoutMs) {
      return new Promise((resolve) => {
        const list = sessions && sessions.list
        if (!list || typeof list.getSnapshot !== 'function') { resolve(false); return }
        if (list.getSnapshot().byId && list.getSnapshot().byId[sessionId] !== undefined) { resolve(true); return }
        let settled = false
        let unsubscribe = () => {}
        const finish = (listed) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          try { unsubscribe() } catch (error) { /* ignore */ }
          resolve(listed)
        }
        const timer = setTimeout(() => finish(false), timeoutMs || 5000)
        try {
          unsubscribe = list.subscribe(() => {
            const snapshot = list.getSnapshot()
            if (snapshot && snapshot.byId && snapshot.byId[sessionId] !== undefined) finish(true)
          })
        } catch (error) {
          finish(false)
        }
      })
    }

    function messageText(content) {
      if (typeof content === 'string') return content
      if (Array.isArray(content)) {
        return content.map((part) => {
          if (typeof part === 'string') return part
          if (part && part.type === 'text' && typeof part.text === 'string') return part.text
          if (part && typeof part.content === 'string') return part.content
          return ''
        }).join('')
      }
      if (content && typeof content === 'object' && typeof content.text === 'string') return content.text
      return ''
    }

    const VOICE_MODE_PREFIX = '[[VOICE_MODE]] Reply in one or two short spoken sentences. Use plain text only: no markdown, no lists, no headings. Do not call tools unless the user explicitly asks for an action or lookup.\n\n'

    function cleanChatText(value) {
      let text = String(value || '').replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
      if (text.startsWith('[[VOICE_MODE]]')) {
        const boundary = text.indexOf('\n')
        text = (boundary >= 0 ? text.slice(boundary + 1) : text.replace(/^\[\[VOICE_MODE\]\][^\n]*/, '')).trim()
      }
      return text
    }

    function isVoicePromptText(value) {
      const text = String(value || '').replace(/^\s*(?:<system-reminder>[\s\S]*?<\/system-reminder>\s*)*/, '')
      return text.startsWith('[[VOICE_MODE]]')
    }

    function spokenReplyText(value) {
      const text = cleanChatText(value)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*_`>#]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
      if (!text) return ''
      const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [text]
      let spoken = sentences.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim()
      if (spoken.length > 600) spoken = spoken.slice(0, 597).replace(/\s+\S*$/, '') + '…'
      return spoken
    }

    function readChatMessages(entries) {
      const messages = []
      if (!Array.isArray(entries)) return messages
      for (const entry of entries) {
        const event = entry && entry.type === 'event' ? entry.event : entry && entry.event ? entry.event : null
        if (!event || typeof event.type !== 'string') continue
        if (event.type === 'user/message') {
          const data = event.data || {}
          const raw = messageText(data.content !== undefined ? data.content : data.message ? data.message.content : data.text)
          if (isVoicePromptText(raw)) continue
          const text = cleanChatText(raw)
          if (text) messages.push({ id: 'u-' + String(event.seq), role: 'user', text })
        } else if (event.type === 'assistant/message') {
          const data = event.data || {}
          const text = cleanChatText(messageText(data.message ? data.message.content : data.content))
          if (text) messages.push({ id: 'a-' + String(event.seq), role: 'assistant', text })
        }
      }
      return messages
    }

    function readSessionTitle(sessions, sessionId) {
      try {
        const state = sessions && sessions.list ? sessions.list.getSnapshot() : null
        const row = state && state.byId ? state.byId[sessionId] : null
        if (!row) return null
        return {
          id: String(row.sessionId || row.id || sessionId),
          title: row.displayTitle || row.title || ('Session ' + String(sessionId).slice(0, 8)),
          running: row.running === true,
          origin: typeof row.origin === 'string' ? row.origin : 'main',
          cwd: typeof row.cwd === 'string' ? row.cwd : '',
          workspaceId: typeof row.workspaceId === 'string' ? row.workspaceId : '',
          updatedAt: Number(row.updatedAt) || 0,
        }
      } catch (error) {
        return null
      }
    }

    function parseMarkdownLinkAt(text, start) {
      if (text[start] !== '[') return null
      let depth = 0
      let close = -1
      for (let i = start; i < text.length; i += 1) {
        if (text[i] === '\\') { i += 1; continue }
        if (text[i] === '[') depth += 1
        else if (text[i] === ']') {
          depth -= 1
          if (depth === 0) { close = i; break }
        }
      }
      if (close < 0 || text[close + 1] !== '(') return null
      let end = close + 2
      let parens = 1
      for (; end < text.length; end += 1) {
        if (text[end] === '\\') { end += 1; continue }
        if (text[end] === '(') parens += 1
        else if (text[end] === ')') {
          parens -= 1
          if (parens === 0) break
        }
      }
      if (parens !== 0) return null
      const rawUrl = text.slice(close + 2, end).trim().replace(/^<|>$/g, '')
      return { label: text.slice(start + 1, close), url: rawUrl, end: end + 1 }
    }

    function parseInlineMarkdown(value) {
      const text = String(value || '')
      const tokens = []
      let buffer = ''
      const flush = () => {
        if (buffer) { tokens.push({ type: 'text', text: buffer }); buffer = '' }
      }
      let i = 0
      while (i < text.length) {
        const ch = text[i]
        if (ch === '\\' && i + 1 < text.length && /[\\`*_{}\[\]()#+\-.!>]/.test(text[i + 1])) {
          buffer += text[i + 1]
          i += 2
          continue
        }
        if (ch === '!' && text[i + 1] === '[') {
          const parsed = parseMarkdownLinkAt(text, i + 1)
          if (parsed) {
            flush()
            tokens.push({ type: 'image', alt: parsed.label, src: parsed.url })
            i = parsed.end
            continue
          }
        }
        if (ch === '[') {
          const parsed = parseMarkdownLinkAt(text, i)
          if (parsed) {
            flush()
            const href = parsed.url
            const safe = /^(https?:|mailto:)/i.test(href)
            tokens.push({
              type: safe ? 'link' : 'filelink',
              href,
              children: parseInlineMarkdown(parsed.label),
            })
            i = parsed.end
            continue
          }
        }
        if (ch === '`') {
          let ticks = 1
          while (text[i + ticks] === '`') ticks += 1
          const marker = '`'.repeat(ticks)
          const end = text.indexOf(marker, i + ticks)
          if (end >= 0) {
            flush()
            tokens.push({ type: 'code', text: text.slice(i + ticks, end) })
            i = end + ticks
            continue
          }
        }
        if (text.startsWith('**', i) || text.startsWith('__', i)) {
          const marker = text.slice(i, i + 2)
          const end = text.indexOf(marker, i + 2)
          if (end > i + 2) {
            flush()
            tokens.push({ type: 'strong', children: parseInlineMarkdown(text.slice(i + 2, end)) })
            i = end + 2
            continue
          }
        }
        if (text.startsWith('~~', i)) {
          const end = text.indexOf('~~', i + 2)
          if (end > i + 2) {
            flush()
            tokens.push({ type: 'strike', children: parseInlineMarkdown(text.slice(i + 2, end)) })
            i = end + 2
            continue
          }
        }
        if ((ch === '*' || ch === '_') && text[i + 1] !== ch && text[i + 1] !== ' ') {
          if (ch === '_' && i > 0 && /[A-Za-z0-9_]/.test(text[i - 1])) {
            buffer += ch
            i += 1
            continue
          }
          let end = i + 1
          while (end < text.length) {
            if (text[end] === '\\') { end += 2; continue }
            if (text[end] === ch) break
            end += 1
          }
          if (end > i + 1 && end < text.length) {
            flush()
            tokens.push({ type: 'em', children: parseInlineMarkdown(text.slice(i + 1, end)) })
            i = end + 1
            continue
          }
        }
        if ((ch === 'h' || ch === 'H') && /^https?:\/\//i.test(text.slice(i))) {
          const match = text.slice(i).match(/^https?:\/\/[^\s<>"')]+/i)
          if (match) {
            const href = match[0].replace(/[.,;:!?]+$/, '')
            flush()
            tokens.push({ type: 'link', href, children: [{ type: 'text', text: href }] })
            i += href.length
            continue
          }
        }
        buffer += ch
        i += 1
      }
      flush()
      return tokens
    }

    function splitMarkdownTableRow(line) {
      let value = String(line || '').trim()
      if (value.startsWith('|')) value = value.slice(1)
      if (value.endsWith('|')) value = value.slice(0, -1)
      return value.split('|').map((cell) => cell.trim()).slice(0, 16)
    }

    function markdownBlockStart(line) {
      return /^\s*$/.test(line)
        || /^\s{0,3}(```|~~~)/.test(line)
        || /^\s{0,3}#{1,6}\s+/.test(line)
        || /^\s{0,3}>\s?/.test(line)
        || /^\s{0,3}[-*+]\s+/.test(line)
        || /^\s{0,3}\d+[.)]\s+/.test(line)
        || /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)
    }

    function parseMarkdownBlocks(value) {
      const lines = String(value || '').replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      let i = 0
      while (i < lines.length) {
        const line = lines[i]
        if (!line.trim()) { i += 1; continue }
        const fence = line.match(/^\s{0,3}(```+|~~~+)\s*([\w+-]*)\s*$/)
        if (fence) {
          const marker = fence[1]
          const markerChar = marker[0]
          const code = []
          i += 1
          while (i < lines.length) {
            const closing = lines[i].trim()
            if (closing.startsWith(markerChar.repeat(marker.length))) break
            code.push(lines[i])
            i += 1
          }
          if (i < lines.length) i += 1
          blocks.push({ type: 'code', lang: fence[2] || '', text: code.join('\n') })
          continue
        }
        if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
          blocks.push({ type: 'rule' })
          i += 1
          continue
        }
        const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/)
        if (heading) {
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].replace(/\s+#+\s*$/, '') })
          i += 1
          continue
        }
        if (/^\s{0,3}>\s?/.test(line)) {
          const quote = []
          while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
            quote.push(lines[i].replace(/^\s{0,3}>\s?/, ''))
            i += 1
          }
          blocks.push({ type: 'blockquote', blocks: parseMarkdownBlocks(quote.join('\n')) })
          continue
        }
        if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
          const head = splitMarkdownTableRow(line)
          const rows = []
          i += 2
          while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
            const row = splitMarkdownTableRow(lines[i])
            while (row.length < head.length) row.push('')
            rows.push(row.slice(0, head.length))
            i += 1
            if (rows.length >= 100) break
          }
          blocks.push({ type: 'table', head, rows })
          continue
        }
        const unordered = /^\s{0,3}[-*+]\s+(.*)$/.test(line)
        const ordered = /^\s{0,3}\d+[.)]\s+(.*)$/.test(line)
        if (unordered || ordered) {
          const items = []
          while (i < lines.length) {
            const match = ordered ? lines[i].match(/^\s{0,3}\d+[.)]\s+(.*)$/) : lines[i].match(/^\s{0,3}[-*+]\s+(.*)$/)
            if (!match) break
            items.push(match[1])
            i += 1
          }
          blocks.push({ type: 'list', ordered, items })
          continue
        }
        const paragraph = [line]
        i += 1
        while (i < lines.length && !markdownBlockStart(lines[i])) {
          if (lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) break
          paragraph.push(lines[i])
          i += 1
        }
        blocks.push({ type: 'paragraph', text: paragraph.join('\n').trim() })
      }
      return blocks
    }

    function renderInlineTokens(tokens, prefix) {
      const out = []
      tokens.forEach((token, index) => {
        const key = prefix + '-' + index
        if (token.type === 'text') {
          const parts = String(token.text || '').split('\n')
          parts.forEach((part, partIndex) => {
            if (partIndex > 0) out.push(h('br', { key: key + '-br' + partIndex }))
            if (part) out.push(part)
          })
        } else if (token.type === 'strong') {
          out.push(h('strong', { key }, renderInlineTokens(token.children || [], key)))
        } else if (token.type === 'em') {
          out.push(h('em', { key }, renderInlineTokens(token.children || [], key)))
        } else if (token.type === 'strike') {
          out.push(h('del', { key }, renderInlineTokens(token.children || [], key)))
        } else if (token.type === 'code') {
          out.push(h('code', { key, className: 'aiosn-md-inline-code' }, token.text))
        } else if (token.type === 'link') {
          out.push(h('a', { key, href: token.href, target: '_blank', rel: 'noopener noreferrer', className: 'aiosn-md-link' }, renderInlineTokens(token.children || [], key)))
        } else if (token.type === 'filelink') {
          out.push(h('span', { key, className: 'aiosn-md-file', title: token.href }, renderInlineTokens(token.children || [], key)))
        } else if (token.type === 'image') {
          if (/^https?:\/\//i.test(token.src || '')) out.push(h('img', { key, className: 'aiosn-md-image', src: token.src, alt: token.alt || '', loading: 'lazy' }))
          else out.push(h('span', { key, className: 'aiosn-md-file' }, '[image: ' + (token.alt || '') + ']'))
        }
      })
      return out
    }

    function renderMarkdownBlocks(blocks, prefix) {
      return blocks.map((block, index) => {
        const key = prefix + '-' + index
        if (block.type === 'paragraph') {
          return h('p', { key, className: 'aiosn-md-p' }, renderInlineTokens(parseInlineMarkdown(block.text), key))
        }
        if (block.type === 'heading') {
          return h('div', { key, className: 'aiosn-md-heading is-level-' + Math.min(4, block.level || 1) }, renderInlineTokens(parseInlineMarkdown(block.text), key))
        }
        if (block.type === 'code') {
          return h('pre', { key, className: 'aiosn-md-code' }, h('code', null, block.text))
        }
        if (block.type === 'list') {
          return h(block.ordered ? 'ol' : 'ul', { key, className: 'aiosn-md-list' },
            block.items.map((item, itemIndex) => h('li', { key: key + '-' + itemIndex }, renderInlineTokens(parseInlineMarkdown(item), key + '-' + itemIndex))),
          )
        }
        if (block.type === 'blockquote') {
          return h('blockquote', { key, className: 'aiosn-md-quote' }, renderMarkdownBlocks(block.blocks || [], key))
        }
        if (block.type === 'rule') return h('hr', { key, className: 'aiosn-md-hr' })
        if (block.type === 'table') {
          return h('div', { key, className: 'aiosn-md-table-wrap' },
            h('table', { className: 'aiosn-md-table' },
              h('thead', null, h('tr', null, block.head.map((cell, cellIndex) => h('th', { key: key + '-h' + cellIndex }, renderInlineTokens(parseInlineMarkdown(cell), key + '-h' + cellIndex))))),
              h('tbody', null, block.rows.map((row, rowIndex) => h('tr', { key: key + '-r' + rowIndex }, row.map((cell, cellIndex) => h('td', { key: key + '-r' + rowIndex + 'c' + cellIndex }, renderInlineTokens(parseInlineMarkdown(cell), key + '-r' + rowIndex + 'c' + cellIndex)))))),
            ),
          )
        }
        return null
      })
    }

    function FormattedChatText({ text, className }) {
      const blocks = useMemo(() => parseMarkdownBlocks(text), [text])
      return h('div', { className: 'aiosn-md' + (className ? ' ' + className : '') }, renderMarkdownBlocks(blocks, 'md'))
    }

    function clipText(value, limit) {
      const text = String(value === undefined || value === null ? '' : value)
      const max = limit || 2000
      return text.length > max ? text.slice(0, max - 1) + '…' : text
    }

    function safeJsonText(value, limit) {
      let text = ''
      try {
        text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
      } catch (error) {
        text = String(value)
      }
      return clipText(text, limit || 4000)
    }

    function prettyJsonText(value) {
      if (typeof value !== 'string') return ''
      const trimmed = value.trim()
      if (!trimmed) return ''
      try { return JSON.stringify(JSON.parse(trimmed), null, 2) } catch (error) { return trimmed }
    }

    function conversationContentText(content) {
      if (typeof content === 'string') return content
      if (!Array.isArray(content)) {
        if (content && typeof content === 'object' && typeof content.text === 'string') return content.text
        return ''
      }
      const parts = []
      for (const block of content) {
        if (typeof block === 'string') parts.push(block)
        else if (!block || typeof block !== 'object') continue
        else if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
        else if (block.type === 'reasoning' && typeof block.text === 'string') parts.push(block.text)
        else if (block.type === 'image') parts.push('[image]')
        else if (typeof block.text === 'string') parts.push(block.text)
      }
      return parts.join('\n')
    }

    function statsTotals(snapshot) {
      const turns = snapshot && Array.isArray(snapshot.turns) ? snapshot.turns : []
      const totals = {
        turns: turns.length, steps: 0, output: 0, modelMs: 0, toolMs: 0, wallMs: 0,
        cacheRead: 0, cacheWrite: 0, retries: 0, toolErrors: 0, running: 0, interrupted: 0, aborted: 0,
      }
      for (const turn of turns) {
        const steps = turn && Array.isArray(turn.steps) ? turn.steps : []
        for (const step of steps) {
          if (!step) continue
          totals.steps += 1
          if (typeof step.output === 'number') totals.output += step.output
          if (typeof step.model === 'number') totals.modelMs += step.model
          if (typeof step.tool === 'number') totals.toolMs += step.tool
          if (typeof step.wall === 'number') totals.wallMs += step.wall
          if (typeof step.cacheRead === 'number') totals.cacheRead += step.cacheRead
          if (typeof step.cacheWrite === 'number') totals.cacheWrite += step.cacheWrite
          if (typeof step.retries === 'number') totals.retries += step.retries
          if (typeof step.toolErrors === 'number') totals.toolErrors += step.toolErrors
          if (step.running) totals.running += 1
          if (step.interrupted) totals.interrupted += 1
          if (step.aborted) totals.aborted += 1
        }
      }
      return totals
    }

    function formatDurationMs(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      if (value >= 60000) return (value / 60000).toFixed(1) + ' min'
      if (value >= 1000) return (value / 1000).toFixed(2) + ' s'
      return Math.round(value) + ' ms'
    }

    function formatTokenCount(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    }

    function formatPercentValue(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      return (value * 100).toFixed(1) + '%'
    }

    function formatClockTime(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return ''
      try {
        return new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      } catch (error) { return '' }
    }

    function formatIsoClockTime(value) {
      if (!value) return ''
      const ms = Date.parse(String(value))
      return Number.isFinite(ms) ? formatClockTime(ms) : String(value)
    }

    function trajectoryKindLabel(t, kind) {
      const keys = {
        user: 'openChat.node.user',
        assistant: 'openChat.node.assistant',
        'tool-result': 'openChat.node.toolResult',
        steering: 'openChat.node.steering',
        context: 'openChat.node.context',
        'turn-error': 'openChat.node.turnError',
        command: 'openChat.node.command',
        compaction: 'openChat.node.compaction',
        'model-retry': 'openChat.node.retry',
        'turn-max-tokens': 'openChat.node.maxTokens',
        unknown: 'openChat.node.event',
      }
      return keys[kind] ? t(keys[kind]) : String(kind || t('openChat.node.event'))
    }

    function renderTrajectoryBlocks(t, blocks, keyPrefix) {
      if (!Array.isArray(blocks) || blocks.length === 0) {
        return [h('div', { key: keyPrefix + '-empty', className: 'aiosn-insights-note' }, t('openChat.trajectory.noContent'))]
      }
      const out = []
      blocks.forEach((block, index) => {
        const key = keyPrefix + '-b' + index
        if (!block || typeof block !== 'object') return
        if (block.kind === 'text') {
          out.push(h('div', { key, className: 'aiosn-traj-text' }, h(FormattedChatText, { text: block.text || '' })))
          return
        }
        if (block.kind === 'reasoning') {
          out.push(h('details', { key, className: 'aiosn-traj-reasoning' },
            h('summary', null, t('openChat.block.reasoning')),
            h('div', { className: 'aiosn-traj-text' }, h(FormattedChatText, { text: block.text || '' })),
          ))
          return
        }
        if (block.kind === 'tool-call') {
          out.push(h('div', { key, className: 'aiosn-traj-tool' },
            h('div', { className: 'aiosn-traj-tool-head' },
              h('strong', null, block.name || t('openChat.node.toolCall')),
              h('span', { className: 'aiosn-traj-callid' }, clipText(block.callId || '', 24)),
            ),
            block.argsRaw && h('pre', { className: 'aiosn-md-code' }, clipText(prettyJsonText(block.argsRaw), 4000)),
          ))
          return
        }
        if (block.kind === 'image') {
          out.push(h('div', { key, className: 'aiosn-insights-note' }, '[image]'))
          return
        }
        out.push(h('pre', { key, className: 'aiosn-md-code' }, safeJsonText(block.block !== undefined ? block.block : block, 4000)))
      })
      return out
    }

    function renderTrajectoryNode(t, node) {
      if (!node || typeof node !== 'object') return null
      const kind = String(node.kind || 'unknown')
      const key = kind + '-' + String(node.seq === undefined ? '' : node.seq)
      const when = formatClockTime(node.time)
      let body = null
      if (kind === 'user' || kind === 'steering' || kind === 'context') {
        const text = conversationContentText(node.content)
        body = h('div', { className: 'aiosn-traj-text' }, h(FormattedChatText, { text: text || t('openChat.trajectory.noContent') }))
      } else if (kind === 'assistant') {
        body = renderTrajectoryBlocks(t, node.blocks, key)
      } else if (kind === 'tool-result') {
        const text = conversationContentText(node.content)
        body = h(React.Fragment, null,
          node.isError && h('div', { className: 'aiosn-traj-error' }, t('openChat.stats.errors')),
          h('div', { className: 'aiosn-traj-text' }, h(FormattedChatText, { text: clipText(text, 6000) || t('openChat.trajectory.noContent') })),
        )
      } else if (kind === 'turn-error') {
        body = h('div', { className: 'aiosn-traj-error' }, clipText((node.message || '') + (node.code ? ' (' + node.code + ')' : ''), 1200))
      } else if (kind === 'command') {
        body = h('div', { className: 'aiosn-traj-text' },
          h('strong', null, (node.name || t('openChat.node.command')) + ' ' + (node.args || '')),
          node.outcome && h('div', { className: 'aiosn-insights-note' }, clipText(node.outcome.text || node.outcome.kind || '', 1200)),
        )
      } else if (kind === 'compaction') {
        body = h('div', { className: 'aiosn-traj-text' }, h(FormattedChatText, { text: node.summary || t('openChat.trajectory.noContent') }))
      } else if (kind === 'model-retry') {
        body = h('div', { className: 'aiosn-traj-text' }, t('openChat.node.retry') + ' · ' + String(node.retryState || ''))
      } else if (kind === 'turn-max-tokens') {
        body = h('div', { className: 'aiosn-traj-error' }, t('openChat.node.maxTokens'))
      } else {
        body = h('pre', { className: 'aiosn-md-code' }, safeJsonText(node.data !== undefined ? node.data : { type: node.type || kind }, 2000))
      }
      const meta = [
        when,
        node.step !== undefined && node.turn !== undefined ? ('T' + node.turn + ' · S' + node.step) : '',
        node.seq !== undefined ? ('#' + node.seq) : '',
      ].filter(Boolean).join(' · ')
      return h('article', { key, className: 'aiosn-traj-card is-' + kind },
        h('header', { className: 'aiosn-traj-card-head' },
          h('span', { className: 'aiosn-traj-badge' }, trajectoryKindLabel(t, kind)),
          h('span', { className: 'aiosn-traj-meta' }, meta),
          kind === 'assistant' && node.interrupted && h('span', { className: 'aiosn-pill' }, t('openChat.trajectory.interrupted')),
        ),
        body,
      )
    }

    function groupTrajectoryNodes(nodes) {
      const groups = []
      let current = null
      const isStepNode = (node) => typeof node.turn === 'number' && typeof node.step === 'number' && node.step > 0
      const stepGroupFor = (node) => {
        const key = 'step-' + node.turn + '-' + node.step
        let group = groups.find((entry) => entry.key === key)
        if (!group) {
          group = { key, kind: 'step', turn: node.turn, step: node.step, nodes: [] }
          groups.push(group)
        }
        return group
      }
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue
        const kind = String(node.kind || 'unknown')
        if (kind === 'user' || kind === 'steering' || kind === 'context') {
          current = null
          const last = groups[groups.length - 1]
          if (last && last.kind === 'messages') last.nodes.push(node)
          else groups.push({ key: 'messages-' + String(node.seq), kind: 'messages', nodes: [node] })
          continue
        }
        if ((kind === 'assistant' || kind === 'turn-error' || kind === 'turn-max-tokens' || kind === 'model-retry') && isStepNode(node)) {
          const group = stepGroupFor(node)
          group.nodes.push(node)
          current = group
          continue
        }
        if ((kind === 'tool-result' || kind === 'command') && current) {
          current.nodes.push(node)
          continue
        }
        current = null
        groups.push({ key: 'event-' + kind + '-' + String(node.seq), kind: 'event', nodes: [node] })
      }
      return groups
    }

    function trajectorySummary(snapshot) {
      if (!snapshot) return null
      const nodes = Array.isArray(snapshot.eventNodes) ? snapshot.eventNodes.length : 0
      const requests = Array.isArray(snapshot.requests) ? snapshot.requests.length : 0
      const runningCalls = Array.isArray(snapshot.runningCalls) ? snapshot.runningCalls.length : 0
      const partial = Boolean(snapshot.partial)
      const visible = Math.min(nodes, 120)
      return { nodes, requests, runningCalls, partial, visible, trimmed: nodes > visible }
    }

    // ── Reasoning tab: supervision + step detail ────────────────────────────
    // Two separate consumers of the same session, kept apart on purpose:
    //  * Supervision (primary) reads the live project-office agent snapshot
    //    (role, last tool, activity, goal, started), its current thinking text,
    //    and Pause/Steer through the existing control route.
    //  * Thinking steps (secondary) is a reader of the session's native
    //    Trajectory target: one reading step per assistant step, with a
    //    Summary | Preview | Raw block mode on each step's reasoning text.
    // The tab label 'Reasoning' stays the only place the word "Reasoning" is
    // shown; the surfaces are named "Supervision" and "Thinking steps".

    // Display text preparation for one reasoning block: strips a leading
    // <signature>…</signature> prefix the way DSH chat's reasoningText does.
    function rawReasoningText(text) {
      const value = typeof text === 'string' ? text : ''
      if (value[0] !== '<') return value
      const opening = '<signature>'
      if (opening.startsWith(value)) return ''
      if (!value.startsWith(opening)) return value
      const closing = '</signature>'
      const end = value.indexOf(closing, opening.length)
      if (end === -1) return ''
      let start = end + closing.length
      while (start < value.length) {
        if (value[start] === '\n') start += 1
        else if (value[start] === '\r' && value[start + 1] === '\n') start += 2
        else break
      }
      return value.slice(start)
    }

    // One step's reasoning: every `reasoning` block of the node, joined with a
    // blank line and signature-stripped; text/tool-call/other blocks ignored.
    function reasoningBlocksText(blocks) {
      if (!Array.isArray(blocks)) return ''
      const texts = []
      for (const block of blocks) {
        if (!block || typeof block !== 'object' || block.kind !== 'reasoning') continue
        const text = rawReasoningText((typeof block.text === 'string' ? block.text : '').trim()).trim()
        if (text) texts.push(text)
      }
      return texts.join('\n\n')
    }

    // Step reader data: one step per assistant node/step in order, plus the
    // in-flight snapshot.partial reasoning as a live last step (preferred over
    // any finalized duplicate for the same turn/step).
    function readReasoningSteps(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return []
      const steps = []
      const nodes = Array.isArray(snapshot.eventNodes) ? snapshot.eventNodes.slice() : []
      nodes.sort((left, right) => (Number(left && left.seq) || 0) - (Number(right && right.seq) || 0))
      for (const node of nodes) {
        if (!node || node.kind !== 'assistant') continue
        const text = reasoningBlocksText(node.blocks)
        if (!text) continue
        const turn = typeof node.turn === 'number' && Number.isFinite(node.turn) ? node.turn : null
        const step = typeof node.step === 'number' && Number.isFinite(node.step) ? node.step : null
        steps.push({
          key: turn !== null && step !== null ? ('step-' + turn + '-' + step) : ('seq-' + String(node.seq === undefined ? steps.length : node.seq)),
          text,
          turn,
          step,
          time: Number.isFinite(Number(node.time)) ? Number(node.time) : 0,
          live: false,
        })
      }
      const partial = snapshot.partial && typeof snapshot.partial === 'object' ? snapshot.partial : null
      const partialText = partial ? reasoningBlocksText(partial.blocks) : ''
      if (partial && partialText) {
        const turn = typeof partial.turn === 'number' && Number.isFinite(partial.turn) ? partial.turn : null
        const step = typeof partial.step === 'number' && Number.isFinite(partial.step) ? partial.step : null
        const started = partial.timing && Number(partial.timing.stepStartTime)
        if (turn !== null && step !== null) {
          for (let index = steps.length - 1; index >= 0; index -= 1) {
            if (steps[index].turn === turn && steps[index].step === step) steps.splice(index, 1)
          }
        }
        steps.push({
          key: turn !== null && step !== null ? ('step-' + turn + '-' + step) : 'live',
          text: partialText,
          turn,
          step,
          time: started && Number.isFinite(Number(started)) ? Number(started) : (Number.isFinite(Number(partial.time)) ? Number(partial.time) : 0),
          live: true,
        })
      }
      return steps
    }

    // Deterministic compact summary for the Summary block mode: the first
    // meaningful paragraph/line of that step's thinking with markdown markers
    // removed, clamped to roughly two lines (~240 chars). No model call and no
    // invented facts.
    function stripReasoningMarkdown(text) {
      return String(text || '')
        .replace(/^\s*#{1,6}\s+/, '')
        .replace(/^\s*>\s*/, '')
        .replace(/^\s*([-*+]|\d+[.)])\s+/, '')
        .replace(/^\s*([-*_]\s*){3,}$/, '')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/\*([^*\n]+)\*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
    }

    function summarizeReasoningText(text) {
      const lines = String(text || '').split(/\r?\n/)
      const parts = []
      let fence = false
      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (/^```/.test(line)) {
          if (parts.length > 0 && !fence) break
          fence = !fence
          continue
        }
        if (fence) continue
        if (line === '') { if (parts.length > 0) break; continue }
        if (/^\|?\s*:?-{2,}/.test(line)) { if (parts.length > 0) break; continue }
        const cleaned = stripReasoningMarkdown(line)
        if (!cleaned) continue
        parts.push(cleaned)
        if (parts.join(' ').length >= 240) break
      }
      let summary = parts.join(' ').replace(/\s+/g, ' ').trim()
      if (!summary) return ''
      if (summary.length > 240) {
        const clipped = summary.slice(0, 240)
        const firstSentence = clipped.match(/^[\s\S]*?[.!?。！？](?=\s|$)/)
        summary = firstSentence && firstSentence[0].length >= 80
          ? firstSentence[0]
          : clipped.replace(/\s+\S*$/, '').trim() + '…'
      }
      return summary
    }

    // Step-reader position: `follow` sticks to the newest step (default); an
    // explicit Back/Forward move away from the end pins the reader's place.
    function createReasoningViewerState() { return { index: -1, follow: true } }

    function settleReasoningViewer(state, count) {
      if (!(count > 0)) return { index: -1, follow: true }
      if (!state || typeof state !== 'object') return { index: count - 1, follow: true }
      if (state.follow !== false) return { index: count - 1, follow: true }
      const index = Math.max(0, Math.min(count - 1, Number.isFinite(state.index) ? state.index : count - 1))
      return { index, follow: index === count - 1 }
    }

    function moveReasoningViewer(state, count, delta) {
      const settled = settleReasoningViewer(state, count)
      if (!(count > 0)) return settled
      const index = Math.max(0, Math.min(count - 1, settled.index + (delta < 0 ? -1 : 1)))
      return { index, follow: index === count - 1 }
    }

    // Native Chat "work details" preference (ui-chat.transcriptView) mapped onto
    // the secondary step detail: compact/standard start collapsed with the
    // Summary block mode; detailed/verbose start expanded with Preview.
    // Missing, loading or unreachable values resolve to standard.
    function normalizeTranscriptViewMode(value) {
      if (value === 'normal' || value === 'expanded') return 'detailed'
      return value === 'compact' || value === 'standard' || value === 'detailed' || value === 'verbose' ? value : 'standard'
    }

    function chatDisplayFromMode(mode, available) {
      const resolved = normalizeTranscriptViewMode(mode)
      const expanded = resolved === 'detailed' || resolved === 'verbose'
      return { mode: resolved, available: Boolean(available), collapsed: !expanded, blockMode: expanded ? 'preview' : 'summary' }
    }

    function readChatDisplayState(source) {
      try {
        if (!source || typeof source.getSnapshot !== 'function') return chatDisplayFromMode('standard', false)
        const snapshot = source.getSnapshot()
        if (!snapshot || typeof snapshot !== 'object') return chatDisplayFromMode('standard', false)
        return chatDisplayFromMode(snapshot.mode, snapshot.available === true)
      } catch (error) {
        return chatDisplayFromMode('standard', false)
      }
    }

    // Read the native Chat work-details preference straight from a
    // configForms-like service: ctx.configForms.get('ui-chat') -> ConfigForm
    // snapshot.value.transcriptView. Missing service/namespace/value, loading
    // and unavailable all resolve to standard (collapsed + Summary).
    function readChatDisplayFromConfigForms(forms) {
      try {
        if (!forms || typeof forms.get !== 'function') return chatDisplayFromMode('standard', false)
        const form = forms.get('ui-chat')
        if (!form || typeof form.getSnapshot !== 'function') return chatDisplayFromMode('standard', false)
        const snapshot = form.getSnapshot()
        const value = snapshot && snapshot.value && typeof snapshot.value === 'object' ? snapshot.value : {}
        return chatDisplayFromMode(value.transcriptView, Boolean(snapshot && snapshot.status !== 'unavailable'))
      } catch (error) {
        return chatDisplayFromMode('standard', false)
      }
    }

    function TrajectoryPanel({ t, state }) {
      const snapshot = state ? state.snapshot : null
      if (!state || state.status === 'idle' || state.status === 'loading') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-chat-empty' }, t('openChat.trajectory.loading')))
      }
      if (state.status === 'unavailable') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-chat-empty' }, t('openChat.trajectory.unavailable')))
      }
      if (state.status === 'error') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-status is-error', role: 'alert' }, t('openChat.trajectory.error', { message: state.error || t('openChat.reasoning.unknown') })))
      }
      const nodes = snapshot && Array.isArray(snapshot.eventNodes) ? snapshot.eventNodes : []
      const runningCalls = snapshot && Array.isArray(snapshot.runningCalls) ? snapshot.runningCalls : []
      const partial = snapshot ? snapshot.partial : null
      // Trajectory counts live at the top of the panel as one quiet muted
      // line (the old tab-bar info pill is gone; the header is a single row).
      const info = trajectorySummary(snapshot)
      const countsLine = info && h('div', { className: 'aiosn-traj-info', 'aria-live': 'polite' },
        h('div', { className: 'aiosn-traj-info-counts' },
          h('span', null, t('openChat.trajectory.counts', { nodes: String(info.nodes), requests: String(info.requests), calls: String(info.runningCalls) })),
          (info.partial || info.runningCalls > 0) && h('span', { className: 'aiosn-live-dot is-running' }, t('openChat.running')),
        ),
        info.trimmed && h('div', { className: 'aiosn-traj-info-trimmed' }, t('openChat.trajectory.trimmed', { shown: String(info.visible), total: String(info.nodes) })),
      )
      if (nodes.length === 0 && runningCalls.length === 0 && !partial) {
        return h('div', { className: 'aiosn-insights-scroll' }, countsLine, h('div', { className: 'aiosn-chat-empty' }, t('openChat.trajectory.empty')))
      }
      const visible = nodes.slice(-120)
      const groups = groupTrajectoryNodes(visible)
      return h('div', { className: 'aiosn-insights-scroll', role: 'region', 'aria-label': t('openChat.tab.trajectory') },
        countsLine,
        groups.map((group) => {
          if (group.kind === 'step') {
            const meta = [t('openChat.stats.turn', { turn: String(group.turn) }), t('openChat.trajectory.stepEvents', { count: String(group.nodes.length) })].join(' · ')
            return h('details', { key: group.key, className: 'aiosn-traj-step' },
              h('summary', null,
                h('span', { className: 'aiosn-traj-step-summary' },
                  h('span', { className: 'aiosn-traj-step-title' }, t('openChat.stats.step', { step: String(group.step) })),
                  h('span', { className: 'aiosn-traj-step-meta' }, meta),
                ),
              ),
              h('div', { className: 'aiosn-traj-step-body' }, group.nodes.map((node) => renderTrajectoryNode(t, node))),
            )
          }
          return h(React.Fragment, { key: group.key }, group.nodes.map((node) => renderTrajectoryNode(t, node)))
        }),
        partial && h('article', { className: 'aiosn-traj-card is-assistant is-running' },
          h('header', { className: 'aiosn-traj-card-head' },
            h('span', { className: 'aiosn-traj-badge' }, t('openChat.trajectory.partial')),
            h('span', { className: 'aiosn-traj-meta' }, 'T' + partial.turn + ' · S' + partial.step),
          ),
          renderTrajectoryBlocks(t, partial.blocks, 'partial'),
        ),
        runningCalls.map((call, index) => h('div', { key: 'running-call-' + index, className: 'aiosn-traj-running-call' },
          h('strong', null, call && call.name ? call.name : t('openChat.node.toolCall')),
          h('span', { className: 'aiosn-traj-callid' }, call && call.phase ? call.phase : ''),
          call && call.argsRaw ? h('pre', { className: 'aiosn-md-code' }, clipText(prettyJsonText(call.argsRaw), 2000)) : null,
        )),
      )
    }

    function StatisticsPanel({ t, state }) {
      const snapshot = state ? state.snapshot : null
      if (!state || state.status === 'idle' || state.status === 'loading') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-chat-empty' }, t('openChat.stats.loading')))
      }
      if (state.status === 'unavailable') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-chat-empty' }, t('openChat.stats.unavailable')))
      }
      if (state.status === 'error') {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-status is-error', role: 'alert' }, t('openChat.stats.error', { message: state.error || t('openChat.reasoning.unknown') })))
      }
      const turns = snapshot && Array.isArray(snapshot.turns) ? snapshot.turns : []
      if (!snapshot || turns.length === 0) {
        return h('div', { className: 'aiosn-insights-scroll' }, h('div', { className: 'aiosn-chat-empty' }, t('openChat.stats.empty')))
      }
      const totals = statsTotals(snapshot)
      const metric = (label, value) => h('div', { className: 'aiosn-stat-metric' },
        h('span', { className: 'aiosn-stat-metric-label' }, label),
        h('span', { className: 'aiosn-stat-metric-value' }, value),
      )
      const tiles = [
        [t('openChat.stats.turns'), formatTokenCount(totals.turns)],
        [t('openChat.stats.steps'), formatTokenCount(totals.steps)],
        [t('openChat.stats.output'), formatTokenCount(totals.output)],
        [t('openChat.stats.modelTime'), formatDurationMs(totals.modelMs)],
        [t('openChat.stats.toolTime'), formatDurationMs(totals.toolMs)],
        [t('openChat.stats.wallTime'), formatDurationMs(totals.wallMs)],
        [t('openChat.stats.cacheRead'), formatTokenCount(totals.cacheRead)],
        [t('openChat.stats.cacheWrite'), formatTokenCount(totals.cacheWrite)],
        [t('openChat.stats.errors'), formatTokenCount(totals.toolErrors)],
        [t('openChat.stats.retries'), formatTokenCount(totals.retries)],
      ]
      const renderStep = (step, key) => {
        if (!step) return null
        const tools = Array.isArray(step.tools) ? step.tools : []
        const calls = Array.isArray(step.calls) ? step.calls : []
        const pills = []
        if (step.running) pills.push(t('openChat.stats.running'))
        if (step.interrupted) pills.push(t('openChat.stats.interrupted'))
        if (step.aborted) pills.push(t('openChat.stats.aborted'))
        const summary = [
          t('openChat.stats.output') + ' ' + formatTokenCount(step.output),
          t('openChat.stats.modelTime') + ' ' + formatDurationMs(step.model),
          t('openChat.stats.toolTime') + ' ' + formatDurationMs(step.tool),
        ].join(' · ')
        return h('details', { key, className: 'aiosn-stat-step' },
          h('summary', null,
            h('span', { className: 'aiosn-stat-step-summary-line' },
              h('strong', null, t('openChat.stats.step', { step: String(step.step) })),
              h('span', { className: 'aiosn-stat-step-summary-text' }, summary),
              pills.length > 0 && h('span', { className: 'aiosn-live-dot' + (step.running ? ' is-running' : '') }, pills.join(' · ')),
            ),
          ),
          h('div', { className: 'aiosn-stat-step-body' },
            h('div', { className: 'aiosn-stat-step-metrics' },
              metric(t('openChat.stats.output'), formatTokenCount(step.output)),
              metric(t('openChat.stats.modelTime'), formatDurationMs(step.model)),
              metric(t('openChat.stats.toolTime'), formatDurationMs(step.tool)),
              metric(t('openChat.stats.ttft'), formatDurationMs(step.ttft)),
              metric(t('openChat.stats.cacheHit'), formatPercentValue(step.cacheHit)),
              metric(t('openChat.stats.context'), formatTokenCount(step.context)),
            ),
            tools.length > 0 && h('div', { className: 'aiosn-stat-tools' },
              tools.map((tool, index) => h('span', { key: 'tool-' + index, className: 'aiosn-pill' }, (tool && tool.name ? tool.name : 'tool') + ' ×' + String(tool && tool.count !== undefined ? tool.count : 0)))),
            calls.length > 0 && h('details', { className: 'aiosn-stat-calls' },
              h('summary', null, t('openChat.stats.toolCalls') + ' · ' + String(calls.length)),
              calls.slice(0, 40).map((call, index) => h('div', { key: 'call-' + index, className: 'aiosn-stat-call' },
                h('span', null, (call && call.name ? call.name : 'tool') + (call && call.error ? ' (error)' : '')),
                h('span', null, formatDurationMs(call ? call.ms : null)),
              )),
            ),
            step.answer && h('div', { className: 'aiosn-stat-answer' },
              h('div', { className: 'aiosn-insights-label' }, t('openChat.stats.answer')),
              h(FormattedChatText, { text: clipText(step.answerBody || step.answer, 3000) }),
            ),
          ),
        )
      }
      return h('div', { className: 'aiosn-insights-scroll', role: 'region', 'aria-label': t('openChat.tab.statistics') },
        h('div', { className: 'aiosn-stat-summary' },
          h('div', { className: 'aiosn-insights-label' }, t('openChat.stats.summary')),
          h('div', { className: 'aiosn-stat-grid' }, tiles.map((tile, index) => h('div', { key: 'tile-' + index, className: 'aiosn-stat-metric' },
            h('span', { className: 'aiosn-stat-metric-label' }, tile[0]),
            h('span', { className: 'aiosn-stat-metric-value' }, tile[1]),
          ))),
        ),
        turns.map((turn, turnIndex) => {
          if (!turn) return null
          const steps = Array.isArray(turn.steps) ? turn.steps : []
          const pills = []
          if (turn.running) pills.push(t('openChat.stats.running'))
          if (turn.interrupted) pills.push(t('openChat.stats.interrupted'))
          if (turn.aborted) pills.push(t('openChat.stats.aborted'))
          return h('article', { key: 'turn-' + turnIndex, className: 'aiosn-stat-turn' },
            h('header', { className: 'aiosn-stat-turn-head' },
              h('strong', null, t('openChat.stats.turn', { turn: String(turn.turn) })),
              h('span', { className: 'aiosn-insights-note' }, t('openChat.stats.stepsCount', { count: String(steps.length) })),
              pills.length > 0 && h('span', { className: 'aiosn-live-dot' + (turn.running ? ' is-running' : '') }, pills.join(' · ')),
            ),
            turn.prompt && h('div', { className: 'aiosn-stat-prompt' },
              h('div', { className: 'aiosn-insights-label' }, t('openChat.stats.prompt')),
              h(FormattedChatText, { text: clipText(turn.prompt, 1200) }),
            ),
            h('div', { className: 'aiosn-stat-turn-metrics' },
              metric(t('openChat.stats.output'), formatTokenCount(turn.output)),
              metric(t('openChat.stats.modelTime'), formatDurationMs(turn.model)),
              metric(t('openChat.stats.toolTime'), formatDurationMs(turn.tool)),
              metric(t('openChat.stats.wallTime'), formatDurationMs(turn.wall)),
              metric(t('openChat.stats.cacheRead'), formatTokenCount(turn.cacheRead)),
              metric(t('openChat.stats.cacheWrite'), formatTokenCount(turn.cacheWrite)),
              metric(t('openChat.stats.cacheHit'), formatPercentValue(turn.cacheHit)),
              metric(t('openChat.stats.retries'), formatTokenCount(turn.retries)),
              metric(t('openChat.stats.errors'), formatTokenCount(turn.toolErrors)),
            ),
            steps.map((step, stepIndex) => renderStep(step, 'turn-' + turnIndex + '-step-' + stepIndex)),
            turn.answer && h('div', { className: 'aiosn-stat-answer' },
              h('div', { className: 'aiosn-insights-label' }, t('openChat.stats.answer')),
              h(FormattedChatText, { text: clipText(turn.answer, 1200) }),
            ),
          )
        }),
      )
    }

    function containerProviderLabel(name) {
      const key = String(name || '').trim().toLowerCase()
      const map = {
        cloudflare: 'Cloudflare',
        github: 'GitHub',
        gitlab: 'GitLab',
        board: 'Coding Lab Board',
        microsoft_learn: 'Microsoft Learn',
        stripe: 'Stripe',
        supabase: 'Supabase',
        watchdog: 'Watchdog',
      }
      if (map[key]) return map[key]
      return key ? key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Provider'
    }

    function ContainerPanel({ t, sessionId, workspaceId, cwd, onDocsPinChange, onOpenWatchdog, onOpenContainer }) {
      const [container, setContainer] = useState(null)
      const [containerRecord, setContainerRecord] = useState(null)
      const [containerAttached, setContainerAttached] = useState(false)
      const [containerBusy, setContainerBusy] = useState('')
      const [connections, setConnections] = useState(null)
      const [connectionsError, setConnectionsError] = useState('')
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState('')
      const [docsInput, setDocsInput] = useState('')
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState('')
      const [noticeKind, setNoticeKind] = useState('')
      const aliveRef = useRef(true)

      const load = useCallback(async () => {
        setLoading(true)
        setError('')
        const params = new URLSearchParams()
        if (sessionId) params.set('sessionId', sessionId)
        if (workspaceId) params.set('workspaceId', workspaceId)
        if (cwd) params.set('cwd', cwd)
        const [containerResult, connectionsResult] = await Promise.allSettled([
          fetch('/api/aios-chat/container?' + params.toString(), { credentials: 'same-origin', headers: { accept: 'application/json' } }),
          fetch('/api/aios-watchdog/connections', { credentials: 'same-origin', headers: { accept: 'application/json' } }),
        ])
        if (!aliveRef.current) return
        try {
          if (containerResult.status === 'fulfilled' && containerResult.value.ok) {
            const payload = await containerResult.value.json()
            if (!aliveRef.current) return
            setContainer(payload)
            setContainerRecord(payload && payload.container ? payload.container : null)
            setContainerAttached(Boolean(payload && payload.attached))
            const pin = payload && payload.pin && typeof payload.pin.docsRepo === 'string' ? payload.pin.docsRepo : ''
            setDocsInput(pin)
            if (typeof onDocsPinChange === 'function') onDocsPinChange(pin)
            if (payload && payload.available === false) setError(t('openChat.container.storeUnavailable'))
          } else {
            const status = containerResult.status === 'fulfilled' ? containerResult.value.status : 'network'
            setError(t('openChat.container.error', { message: 'HTTP ' + status }))
          }
        } catch (problem) {
          setError(t('openChat.container.error', { message: problem instanceof Error ? problem.message : String(problem) }))
        }
        try {
          if (connectionsResult.status === 'fulfilled' && connectionsResult.value.ok) {
            setConnections(await connectionsResult.value.json())
            setConnectionsError('')
          } else {
            setConnections(null)
            setConnectionsError(t('openChat.container.datasource.connectionsUnavailable'))
          }
        } catch (problem) {
          setConnections(null)
          setConnectionsError(t('openChat.container.datasource.connectionsUnavailable'))
        }
        if (aliveRef.current) setLoading(false)
      }, [sessionId, workspaceId, cwd, onDocsPinChange, t])

      useEffect(() => {
        aliveRef.current = true
        setDocsInput('')
        setNotice('')
        setNoticeKind('')
        void load()
        return () => { aliveRef.current = false }
      }, [load])

      const writePin = async (docsRepo) => {
        if (busy) return
        setBusy(true)
        setError('')
        setNotice('')
        setNoticeKind('')
        try {
          const response = await fetch('/api/aios-chat/container', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              sessionId, workspaceId, cwd, docsRepo,
              expectedRevision: container && Number.isInteger(container.revision) ? container.revision : undefined,
            }),
          })
          let payload = null
          try { payload = await response.json() } catch (problem) { payload = null }
          if (!response.ok || !payload || payload.ok === false) {
            const message = response.status === 409
              ? t('openChat.container.conflict')
              : (payload && payload.error ? String(payload.error) : 'HTTP ' + response.status)
            throw new Error(message)
          }
          if (!aliveRef.current) return
          setContainer(payload)
          const pin = payload.pin && typeof payload.pin.docsRepo === 'string' ? payload.pin.docsRepo : ''
          setDocsInput(pin)
          if (typeof onDocsPinChange === 'function') onDocsPinChange(pin)
          if (!pin) { setNoticeKind('ok'); setNotice(t('openChat.container.repo.cleared')) }
          else if (payload.docsCheck && payload.docsCheck.ok === false) { setNoticeKind('warn'); setNotice(t('openChat.container.repo.unreachable')) }
          else { setNoticeKind('ok'); setNotice(t('openChat.container.repo.saved')) }
        } catch (problem) {
          if (aliveRef.current) {
            setNoticeKind('error')
            setNotice(t('openChat.container.repo.pinError', { message: problem instanceof Error ? problem.message : String(problem) }))
          }
        } finally {
          if (aliveRef.current) setBusy(false)
        }
      }
      const pinDocs = (event) => {
        if (event) event.preventDefault()
        const value = docsInput.trim()
        if (!value || busy) return
        void writePin(value)
      }
      const clearPin = () => { if (!busy) void writePin('') }
      const row = (label, value) => h('div', { className: 'aiosn-container-row' },
        h('span', { className: 'aiosn-container-label' }, label),
        h('span', { className: 'aiosn-container-value' }, value),
      )
      const renderHeader = (title, pillText) => h('header', { className: 'aiosn-insight-card-head' },
        h('h3', null, title),
        pillText && h('span', { className: 'aiosn-pill' }, pillText),
      )
      const repo = container && container.repo ? container.repo : null
      const repoRemote = repo && typeof repo.remote === 'string' ? repo.remote : ''
      const repoRemoteNode = /^https?:\/\//i.test(repoRemote)
        ? h('a', { className: 'aiosn-md-link', href: repoRemote, target: '_blank', rel: 'noopener noreferrer' }, repoRemote)
        : (repoRemote || '—')
      const pinned = container && container.pin && typeof container.pin.docsRepo === 'string' ? container.pin.docsRepo : ''
      const mcpServers = connections && Array.isArray(connections.mcpServers) ? connections.mcpServers : []
      const stagedConnections = connections && connections.connectors && Array.isArray(connections.connectors.servers) ? connections.connectors.servers : []
      const endpointFor = (name) => {
        const found = stagedConnections.find((entry) => entry && String(entry.name || '').toLowerCase() === String(name || '').toLowerCase())
        if (!found) return ''
        return found.url || found.command || ''
      }
      const providers = connections && Array.isArray(connections.providers) ? connections.providers : []
      const credentialRows = connections && Array.isArray(connections.credentials) ? connections.credentials : []
      const publishingProviders = providers.filter((provider) => provider && (provider.id === 'cloudflare' || provider.id === 'github'))
      const cloudflareServer = mcpServers.find((server) => server && String(server.name || '').toLowerCase() === 'cloudflare') || null
      const credentialText = (provider) => {
        if (!provider || !Array.isArray(provider.credentials) || provider.credentials.length === 0) return null
        return provider.credentials.map((ref) => {
          const credentialRow = credentialRows.find((entry) => entry && entry.credentialRef === ref)
          return ref + ': ' + (credentialRow && credentialRow.configured ? t('openChat.container.credentialSet') : t('openChat.container.credentialMissing'))
        }).join(' · ')
      }
      const changeAttachment = async (action) => {
        if (containerBusy || !containerRecord || !sessionId) return
        setContainerBusy(action)
        setNotice('')
        setNoticeKind('')
        try {
          const response = await fetch('/api/aios-containers', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ action, containerId: containerRecord.id, sessionId, workspaceId, cwd }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? String(payload.error) : 'HTTP ' + response.status)
          if (!aliveRef.current) return
          setContainerRecord(Array.isArray(payload.containers) ? (payload.containers.find((entry) => entry.id === containerRecord.id) || null) : containerRecord)
          setContainerAttached(action === 'attach_session')
          setNoticeKind('ok')
          setNotice(t(action === 'attach_session' ? 'container.attachedNotice' : 'container.detached'))
        } catch (problem) {
          if (aliveRef.current) {
            setNoticeKind('error')
            setNotice(t('container.actionError', { message: problem instanceof Error ? problem.message : String(problem) }))
          }
        } finally {
          if (aliveRef.current) setContainerBusy('')
        }
      }

      const containerPrincipal = container && container.principal ? container.principal : null
      const canAttachSession = Boolean(containerPrincipal && containerPrincipal.role === 'admin')

      return h('div', { className: 'aiosn-insights-scroll', role: 'region', 'aria-label': t('openChat.tab.container') },
        // No big title, session line or explainer: the data starts at the top
        // under one quiet toolbar (Refresh only; a small inline no-session
        // state when there is nothing selected).
        h('div', { className: 'aiosn-container-toolbar' },
          !sessionId && h('span', { className: 'aiosn-container-nosession' }, t('openChat.container.noSession')),
          h('button', { type: 'button', className: 'aiosn-secondary-btn aiosn-container-refresh', disabled: loading, onClick: () => { void load() } }, t('openChat.container.refresh')),
        ),
        error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
        notice && h('div', { className: 'aiosn-status' + (noticeKind === 'error' ? ' is-error' : ''), role: noticeKind === 'error' ? 'alert' : 'status' }, notice),
        loading && !container && h('div', { className: 'aiosn-chat-empty' }, t('openChat.container.loading')),
        container && h(React.Fragment, null,
          containerRecord && h('section', { className: 'aiosn-insight-card', 'data-aiosn-container-view': 'true' },
            renderHeader(t('container.title'), containerRecord.status),
            h('div', { className: 'aiosn-container-rows' },
              row(t('container.name'), containerRecord.name),
              row(t('container.revision', { revision: String(containerRecord.revision) }), containerRecord.id),
              row(t('container.attached'), containerAttached ? t('container.attached') : t('container.notAttached')),
            ),
            h('div', { className: 'aiosn-container-actions' },
              canAttachSession && sessionId && !containerAttached && h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: Boolean(containerBusy), onClick: () => { void changeAttachment('attach_session') } }, t('container.attach')),
              canAttachSession && sessionId && containerAttached && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: Boolean(containerBusy), onClick: () => { void changeAttachment('detach_session') } }, t('container.detach')),
              onOpenContainer && h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: onOpenContainer }, t('container.title')),
            ),
            !canAttachSession && sessionId && h('div', { className: 'aiosn-insights-note' }, t('container.attachAdminOnly')),
          ),
          h('section', { className: 'aiosn-insight-card' },
            renderHeader(t('openChat.container.section.workspace'), t('openChat.container.workspace.provider')),
            cwd
              ? h('div', { className: 'aiosn-container-rows' },
                  row(t('openChat.container.location'), h('code', { className: 'aiosn-container-code' }, cwd)),
                  workspaceId && row(t('openChat.container.workspace.id'), workspaceId),
                )
              : h('div', { className: 'aiosn-insights-note' }, t('openChat.container.workspace.none')),
          ),
          h('section', { className: 'aiosn-insight-card' },
            renderHeader(t('openChat.container.section.repo'), repo && repo.provider ? repo.provider : 'Git'),
            repo
              ? h('div', { className: 'aiosn-container-rows' },
                  row(t('openChat.container.location'), repoRemoteNode),
                  repo.branch && row(t('openChat.container.branch'), repo.branch),
                )
              : h('div', { className: 'aiosn-insights-note' }, t('openChat.container.repo.none')),
            h('div', { className: 'aiosn-container-docs' },
              h('div', { className: 'aiosn-insights-label' }, t('openChat.container.repo.docs')),
              pinned
                ? h('div', { className: 'aiosn-container-docs-pinned' },
                    h('span', { className: 'aiosn-pill' }, t('openChat.container.repo.pinned')),
                    h('code', { className: 'aiosn-container-code' }, pinned),
                  )
                : h('div', { className: 'aiosn-insights-note' }, t('openChat.container.repo.notPinned')),
              h('form', { className: 'aiosn-container-docs-form', onSubmit: pinDocs },
                h('input', {
                  className: 'aiosn-input aiosn-container-docs-input', type: 'text', value: docsInput,
                  placeholder: t('openChat.container.repo.docsPlaceholder'),
                  'aria-label': t('openChat.container.repo.docsPlaceholder'),
                  onChange: (event) => setDocsInput(event.target.value),
                }),
                h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: busy || !docsInput.trim() || !container.available }, t('openChat.container.repo.pin')),
                pinned && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy, onClick: clearPin }, t('openChat.container.repo.clear')),
              ),
            ),
          ),
          h('section', { className: 'aiosn-insight-card' },
            renderHeader(t('openChat.container.section.datasource'), 'DSH MCP manager'),
            connectionsError && h('div', { className: 'aiosn-insights-note' }, connectionsError),
            mcpServers.length === 0
              ? h('div', { className: 'aiosn-insights-note' }, t('openChat.container.datasource.none'))
              : mcpServers.map((server) => h('div', { key: server.name, className: 'aiosn-container-item' },
                  h('div', { className: 'aiosn-container-item-head' },
                    h('strong', null, containerProviderLabel(server.name)),
                    h('span', { className: 'aiosn-live-dot' + (server.state === 'connected' ? ' is-running' : '') }, server.state === 'connected' ? t('openChat.container.state.connected') : String(server.state || 'unknown')),
                  ),
                  row(t('openChat.container.location'), endpointFor(server.name)
                    ? h('code', { className: 'aiosn-container-code' }, endpointFor(server.name))
                    : server.name),
                  server.toolCount ? h('div', { className: 'aiosn-insights-note' }, t('openChat.container.tools', { count: String(server.toolCount) })) : null,
                )),
          ),
          h('section', { className: 'aiosn-insight-card' },
            renderHeader(t('openChat.container.section.publishing'), t('openChat.container.publishing.providers')),
            connectionsError && h('div', { className: 'aiosn-insights-note' }, connectionsError),
            publishingProviders.length === 0
              ? h('div', { className: 'aiosn-insights-note' }, t('openChat.container.publishing.none'))
              : publishingProviders.map((provider) => h('div', { key: provider.id, className: 'aiosn-container-item' },
                  h('div', { className: 'aiosn-container-item-head' },
                    h('strong', null, containerProviderLabel(provider.id)),
                    h('span', { className: 'aiosn-pill' + (provider.on ? ' is-running' : '') }, provider.on ? t('openChat.container.state.on') : t('openChat.container.state.off')),
                  ),
                  row(t('openChat.container.destination'), provider.id === 'github'
                    ? (repoRemote ? repoRemoteNode : t('openChat.container.publishing.noRepo'))
                    : (cloudflareServer
                        ? t('openChat.container.publishing.cloudflareMcp') + ' · ' + containerProviderLabel('cloudflare')
                        : t('openChat.container.publishing.noCloudflare'))),
                  credentialText(provider) && h('div', { className: 'aiosn-insights-note' }, t('openChat.container.credentials') + ': ' + credentialText(provider)),
                )),
          ),
        ),
        onOpenWatchdog && h('div', { className: 'aiosn-container-actions' },
          h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: onOpenWatchdog }, t('openChat.container.connect')),
        ),
      )
    }

    function useConversationTarget(getConversation, binding, target, active) {
      const [state, setState] = useState({ status: 'idle', snapshot: null, error: '' })
      useEffect(() => {
        if (!active || !binding) {
          setState({ status: 'idle', snapshot: null, error: '' })
          return undefined
        }
        let cancelled = false
        let off = () => {}
        let retry = null
        try {
          const conversation = typeof getConversation === 'function' ? getConversation() : getConversation
          if (!conversation || typeof conversation.binding !== 'function') {
            setState({ status: 'unavailable', snapshot: null, error: '' })
            return undefined
          }
          const bound = conversation.binding(binding)
          if (!bound || typeof bound.target !== 'function') throw new Error('Conversation target is unavailable')
          const source = bound.target(target)
          const sync = () => {
            if (cancelled) return
            let snapshot = null
            try { snapshot = source.getSnapshot() } catch (error) { snapshot = null }
            setState({ status: 'ready', snapshot: snapshot || null, error: '' })
          }
          setState({ status: 'loading', snapshot: null, error: '' })
          off = source.subscribe(sync)
          sync()
          if (typeof setTimeout === 'function') retry = setTimeout(sync, 200)
        } catch (problem) {
          if (!cancelled) setState({ status: 'error', snapshot: null, error: problem instanceof Error ? problem.message : String(problem) })
        }
        return () => {
          cancelled = true
          if (retry !== null) clearTimeout(retry)
          try { off() } catch (problem) { /* ignore */ }
        }
      }, [active, binding, target, getConversation])
      return state
    }

    function ReasoningPanel({ t, sessionId, options, onSelectSession, binding, getConversation, running, chatDisplay }) {
      // ── Supervision (primary): live agent snapshot + Pause/Steer ──────────
      const [agents, setAgents] = useState([])
      const [agentsError, setAgentsError] = useState('')
      const [agentsAt, setAgentsAt] = useState('')
      const [agentsLoaded, setAgentsLoaded] = useState(false)
      const [steerText, setSteerText] = useState('')
      const [controlBusy, setControlBusy] = useState('')
      const [controlError, setControlError] = useState('')
      const [controlNotice, setControlNotice] = useState('')
      const aliveRef = useRef(true)
      const refreshingRef = useRef(false)

      const refresh = useCallback(async () => {
        if (refreshingRef.current) return
        refreshingRef.current = true
        try {
          const response = await fetch('/project-office/agents', { headers: { accept: 'application/json' } })
          if (!response.ok) throw new Error('HTTP ' + response.status)
          const payload = await response.json()
          if (aliveRef.current) {
            setAgents(payload && Array.isArray(payload.agents) ? payload.agents : [])
            setAgentsAt(payload && typeof payload.at === 'string' ? payload.at : '')
            setAgentsError('')
            setAgentsLoaded(true)
          }
        } catch (problem) {
          if (aliveRef.current) {
            setAgentsError(problem instanceof Error ? problem.message : String(problem))
            setAgentsLoaded(true)
          }
        } finally {
          refreshingRef.current = false
        }
      }, [])

      useEffect(() => {
        aliveRef.current = true
        void refresh()
        const timer = setInterval(() => { void refresh() }, 3000)
        return () => {
          aliveRef.current = false
          clearInterval(timer)
        }
      }, [refresh])

      useEffect(() => {
        setSteerText('')
        setControlBusy('')
        setControlError('')
        setControlNotice('')
      }, [sessionId])

      const titleFor = (id) => {
        const row = (options || []).find((entry) => entry && entry.id === id)
        return row && row.title ? row.title : ('Session ' + String(id || '').slice(0, 8))
      }
      const agent = sessionId ? agents.find((entry) => entry && entry.sessionId === sessionId) || null : null
      const otherAgents = agents.filter((entry) => entry && entry.sessionId && entry.sessionId !== sessionId)
      const agentReasoning = agent && typeof agent.reasoning === 'string' ? agent.reasoning : ''
      const metaItems = []
      if (agent) {
        if (agent.role && typeof agent.role.key === 'string' && agent.role.key) metaItems.push(t('openChat.reasoning.role') + ': ' + agent.role.key)
        if (agent.tool && typeof agent.tool.name === 'string' && agent.tool.name) metaItems.push(t('openChat.reasoning.tool') + ': ' + agent.tool.name)
        if (agent.activity && typeof agent.activity.kind === 'string') {
          const done = typeof agent.activity.done === 'number' ? agent.activity.done : null
          const total = typeof agent.activity.total === 'number' ? agent.activity.total : null
          metaItems.push(t('openChat.reasoning.activity') + ': ' + agent.activity.kind + (done !== null && total ? ' (' + done + '/' + total + ')' : ''))
        }
        if (agent.goal && typeof agent.goal.objective === 'string' && agent.goal.objective) {
          metaItems.push(t('openChat.reasoning.goal') + ': ' + clipText(agent.goal.objective, 240) + (agent.goal.phase ? ' [' + String(agent.goal.phase) + ']' : ''))
        }
        if (agentsAt) metaItems.push(t('openChat.reasoning.started', { time: formatIsoClockTime(agentsAt) }))
      }

      const callControl = async (action, extra) => {
        if (!sessionId) return false
        setControlBusy(action)
        setControlError('')
        setControlNotice('')
        try {
          const response = await fetch('/project-office/control', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(Object.assign({ action, sessionId }, extra || {})),
          })
          let payload = null
          try { payload = await response.json() } catch (error) { payload = null }
          if (!response.ok || (payload && payload.ok === false)) {
            throw new Error(payload && payload.error ? String(payload.error) : 'HTTP ' + response.status)
          }
          if (aliveRef.current) {
            setControlBusy('')
            setControlNotice(action === 'pause' ? t('openChat.reasoning.paused') : t('openChat.reasoning.steered'))
          }
          void refresh()
          return true
        } catch (problem) {
          if (aliveRef.current) {
            setControlBusy('')
            setControlError(t('openChat.reasoning.controlError', { message: problem instanceof Error ? problem.message : String(problem) }))
          }
          return false
        }
      }

      const steer = async (event) => {
        if (event) event.preventDefault()
        const text = steerText.trim()
        if (!text || controlBusy) return
        const ok = await callControl('steer', { text })
        if (ok && aliveRef.current) setSteerText('')
      }

      // ── Thinking steps (secondary): native trajectory target ──────────────
      const trajectoryState = useConversationTarget(getConversation, binding, 'trajectory', true)
      const snapshot = trajectoryState && trajectoryState.status === 'ready' ? trajectoryState.snapshot : null
      const steps = useMemo(() => readReasoningSteps(snapshot), [snapshot])
      const status = trajectoryState && trajectoryState.status ? trajectoryState.status : 'idle'
      const displaySource = chatDisplay || chatDisplaySource
      const [display, setDisplay] = useState(() => readChatDisplayState(displaySource))
      const [stepsOpen, setStepsOpen] = useState(() => !display.collapsed)
      const [viewer, setViewer] = useState(() => createReasoningViewerState())
      const [blockModes, setBlockModes] = useState(() => ({}))
      const sessionRef = useRef(sessionId)

      useEffect(() => {
        setDisplay(readChatDisplayState(displaySource))
        if (!displaySource || typeof displaySource.subscribe !== 'function') return undefined
        let off = () => {}
        try {
          off = displaySource.subscribe(() => setDisplay(readChatDisplayState(displaySource)))
        } catch (error) { /* the native preference is optional */ }
        return () => { try { off() } catch (error) { /* ignore */ } }
      }, [displaySource])
      useEffect(() => { setStepsOpen(!display.collapsed) }, [display.collapsed])
      useEffect(() => {
        setViewer((current) => {
          const next = settleReasoningViewer(current, steps.length)
          return next.index === current.index && next.follow === current.follow ? current : next
        })
      }, [steps.length])
      useEffect(() => {
        if (sessionRef.current === sessionId) return
        sessionRef.current = sessionId
        setViewer(createReasoningViewerState())
        setBlockModes({})
      }, [sessionId])

      const currentViewer = settleReasoningViewer(viewer, steps.length)
      const shownIndex = currentViewer.index
      const step = shownIndex >= 0 && shownIndex < steps.length ? steps[shownIndex] : null
      const row = (options || []).find((entry) => entry && entry.id === sessionId) || null
      const partialHasReasoning = Boolean(snapshot && snapshot.partial && reasoningBlocksText(snapshot.partial.blocks))
      const live = Boolean(running || (row && row.running === true) || partialHasReasoning)

      const goBack = () => {
        if (steps.length === 0) return
        setViewer((current) => moveReasoningViewer(settleReasoningViewer(current, steps.length), steps.length, -1))
      }
      const goForward = () => {
        if (steps.length === 0) return
        setViewer((current) => moveReasoningViewer(settleReasoningViewer(current, steps.length), steps.length, 1))
      }
      const jumpToLatest = () => {
        if (steps.length === 0) return
        setViewer({ index: steps.length - 1, follow: true })
      }
      const onKeyDown = (event) => {
        if (!step || !event) return
        if (event.altKey || event.ctrlKey || event.metaKey) return
        const target = event.target
        if (target && typeof target.tagName === 'string' && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
        if (event.key === 'ArrowLeft') { event.preventDefault(); goBack() }
        else if (event.key === 'ArrowRight') { event.preventDefault(); goForward() }
      }

      let meta = ''
      if (step) {
        if (step.turn !== null && step.step !== null) meta = t('openChat.thinking.meta', { turn: String(step.turn), step: String(step.step) })
        else if (step.step !== null) meta = t('openChat.thinking.stepOnly', { step: String(step.step) })
        else if (step.turn !== null) meta = t('openChat.thinking.turnOnly', { turn: String(step.turn) })
      }
      const when = step ? formatClockTime(step.time) : ''
      const progress = steps.length > 0 ? Math.round(((shownIndex + 1) / steps.length) * 100) : 0
      const chosenMode = step && blockModes[step.key]
      const blockMode = chosenMode === 'summary' || chosenMode === 'preview' || chosenMode === 'raw' ? chosenMode : display.blockMode
      const setBlockMode = (next) => {
        if (!step) return
        setBlockModes((current) => Object.assign({}, current, { [step.key]: next }))
      }
      const modeButton = (id, key) => h('button', {
        key: id, type: 'button',
        className: 'aiosn-thinking-mode' + (blockMode === id ? ' is-selected' : ''),
        'aria-pressed': blockMode === id ? 'true' : 'false',
        onClick: () => setBlockMode(id),
      }, t(key))

      const supervision = h('section', { className: 'aiosn-supervision-card', 'data-aiosn-supervision': 'true' },
        h('header', { className: 'aiosn-supervision-head' },
          h('div', { className: 'aiosn-supervision-heading' },
            h('h2', { className: 'aiosn-supervision-title' }, t('openChat.reasoning.supervision')),
            h('div', { className: 'aiosn-supervision-session' }, sessionId ? titleFor(sessionId) : t('openChat.reasoning.noSession')),
          ),
          agent && h('span', { className: 'aiosn-live-dot' + (agent.status === 'running' ? ' is-running' : '') }, agent.status || t('openChat.reasoning.unknown')),
        ),
        agent
          ? h(React.Fragment, null,
              metaItems.length > 0 && h('div', { className: 'aiosn-supervision-meta' }, metaItems.join(' · ')),
              h('div', { className: 'aiosn-supervision-thinking' },
                h('div', { className: 'aiosn-supervision-label' }, t('openChat.reasoning.currentThinking')),
                agentReasoning
                  ? h('div', { className: 'aiosn-supervision-text' }, h(FormattedChatText, { text: agentReasoning }))
                  : h('div', { className: 'aiosn-insights-note' }, t('openChat.reasoning.none')),
              ),
              agent.text && h('details', { className: 'aiosn-supervision-answer' },
                h('summary', null, t('openChat.stats.answer')),
                h('div', { className: 'aiosn-supervision-text' }, h(FormattedChatText, { text: agent.text })),
              ),
              h('div', { className: 'aiosn-supervision-controls' },
                h('button', {
                  type: 'button', className: 'aiosn-secondary-btn',
                  disabled: controlBusy !== '' || agent.status !== 'running',
                  onClick: () => { void callControl('pause') },
                }, controlBusy === 'pause' ? t('openChat.reasoning.pausing') : t('openChat.reasoning.pause')),
              ),
              h('form', { className: 'aiosn-supervision-steer', onSubmit: (event) => { void steer(event) } },
                h('textarea', {
                  className: 'aiosn-textarea', rows: 2, value: steerText,
                  placeholder: t('openChat.reasoning.steerPlaceholder'), 'aria-label': t('openChat.reasoning.steerPlaceholder'),
                  onChange: (event) => setSteerText(event.target.value),
                }),
                h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: controlBusy !== '' || !steerText.trim() }, controlBusy === 'steer' ? t('openChat.reasoning.steering') : t('openChat.reasoning.steerSend')),
              ),
            )
          : h('div', { className: 'aiosn-supervision-fallback' },
              h('p', null, agentsLoaded ? t('openChat.reasoning.notLive') : t('openChat.reasoning.loadingAgents')),
              otherAgents.length > 0 && h(React.Fragment, null,
                h('div', { className: 'aiosn-supervision-label' }, t('openChat.reasoning.liveAgents')),
                h('div', { className: 'aiosn-supervision-agents' }, otherAgents.map((entry) => h('button', {
                  key: entry.sessionId, type: 'button', className: 'aiosn-agent-card',
                  onClick: () => { if (typeof onSelectSession === 'function') onSelectSession(entry.sessionId) },
                },
                  h('div', { className: 'aiosn-agent-head' },
                    h('span', { className: 'aiosn-agent-title' }, titleFor(entry.sessionId)),
                    h('span', { className: 'aiosn-agent-state' + (entry.status === 'running' ? ' is-running' : '') }, entry.status || t('openChat.reasoning.unknown')),
                  ),
                  h('div', { className: 'aiosn-agent-meta' }, String(entry.sessionId).slice(0, 8)),
                ))),
              ),
              agentsLoaded && otherAgents.length === 0 && h('p', { className: 'aiosn-insights-note' }, t('openChat.reasoning.noLiveAgents')),
            ),
        agentsError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, agentsError),
        controlError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, controlError),
        controlNotice && h('div', { className: 'aiosn-status' }, controlNotice),
      )

      let stepsContent = null
      if (!sessionId) stepsContent = h('div', { className: 'aiosn-thinking-state', role: 'status' }, t('openChat.thinking.noSession'))
      else if (status === 'idle' || status === 'loading') stepsContent = h('div', { className: 'aiosn-thinking-state', role: 'status', 'aria-live': 'polite' }, t('openChat.thinking.loading'))
      else if (status === 'unavailable' || status === 'error') stepsContent = h('div', { className: 'aiosn-thinking-state is-muted', role: 'status' }, t('openChat.thinking.unavailable'))
      else if (!step) stepsContent = h('div', { className: 'aiosn-thinking-state', role: 'status' }, t('openChat.thinking.empty'))
      else {
        let body = null
        if (blockMode === 'raw') body = h('pre', { className: 'aiosn-thinking-raw' }, step.text)
        else if (blockMode === 'summary') body = h('div', { className: 'aiosn-thinking-summary' }, summarizeReasoningText(step.text) || step.text)
        else body = h(FormattedChatText, { text: step.text })
        stepsContent = h(React.Fragment, null,
          h('div', { className: 'aiosn-thinking-nav' },
            h('button', {
              type: 'button', className: 'aiosn-thinking-arrow',
              'aria-label': t('openChat.thinking.previous'), title: t('openChat.thinking.previous'),
              disabled: shownIndex <= 0, onClick: goBack,
            }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M10 3.2 5.2 8l4.8 4.8' }))),
            h('span', { className: 'aiosn-thinking-counter', 'aria-live': 'polite' }, String(shownIndex + 1) + ' / ' + String(steps.length)),
            h('button', {
              type: 'button', className: 'aiosn-thinking-arrow',
              'aria-label': t('openChat.thinking.next'), title: t('openChat.thinking.next'),
              disabled: shownIndex >= steps.length - 1, onClick: goForward,
            }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M6 3.2 10.8 8 6 12.8' }))),
          ),
          h('div', { className: 'aiosn-thinking-progress', 'aria-hidden': true }, h('span', { style: { width: progress + '%' } })),
          h('article', { className: 'aiosn-thinking-step', 'data-aiosn-thinking-step': step.live ? 'live' : 'final', 'data-aiosn-thinking-mode': blockMode },
            h('header', { className: 'aiosn-thinking-step-head' },
              h('div', { className: 'aiosn-thinking-step-meta' },
                meta && h('span', { className: 'aiosn-thinking-step-label' }, meta),
                when && h('span', { className: 'aiosn-thinking-step-time' }, when),
              ),
              h('div', { className: 'aiosn-thinking-step-tools' },
                !currentViewer.follow && h('button', { type: 'button', className: 'aiosn-thinking-latest', title: t('openChat.thinking.jumpLatest'), onClick: jumpToLatest }, t('openChat.thinking.jumpLatest')),
                h('div', { className: 'aiosn-thinking-modes', role: 'group', 'aria-label': t('openChat.thinking.modeAria') },
                  modeButton('summary', 'openChat.thinking.modeSummary'),
                  modeButton('preview', 'openChat.thinking.modePreview'),
                  modeButton('raw', 'openChat.thinking.modeRaw'),
                ),
              ),
            ),
            h('div', { className: 'aiosn-thinking-body is-' + blockMode, tabIndex: 0 }, body),
          ),
        )
      }

      const stepsCard = h('section', { className: 'aiosn-steps-card', 'data-aiosn-thinking-steps': stepsOpen ? 'open' : 'closed' },
        h('button', {
          type: 'button', className: 'aiosn-steps-toggle',
          'aria-expanded': stepsOpen ? 'true' : 'false',
          onClick: () => setStepsOpen((open) => !open),
        },
          h('span', { className: 'aiosn-steps-chevron' + (stepsOpen ? ' is-open' : ''), 'aria-hidden': true },
            h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M6 3.2 10.8 8 6 12.8' })),
          ),
          h('span', { className: 'aiosn-steps-toggle-title' }, t('openChat.thinking.title')),
          live && h('span', { className: 'aiosn-thinking-live', role: 'status' },
            h('span', { className: 'aiosn-thinking-dot', 'aria-hidden': true }),
            h('span', null, t('openChat.thinking.live')),
          ),
        ),
        stepsOpen && h('div', { className: 'aiosn-steps-body' }, stepsContent),
      )

      return h('div', {
        className: 'aiosn-reasoning-view',
        role: 'region',
        'aria-label': t('openChat.tab.reasoning'),
        onKeyDown,
      },
        h('div', { className: 'aiosn-reasoning-scroll' },
          h('div', { className: 'aiosn-reasoning-column' }, supervision, stepsCard),
        ),
      )
    }

    // Browser microphone capture and 16 kHz mono PCM16 WAV encoding, adapted
    // from DSH's installed experimental voice-input client so the desktop PTT
    // speaks to the same speech Remote as the native composer.
    class VoiceCaptureError extends Error {
      constructor(kind) {
        super(kind)
        this.name = 'VoiceCaptureError'
        this.kind = kind
      }
    }

    function encodeVoiceWav(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2)
      const view = new DataView(bytes.buffer)
      const text = (at, value) => { for (let i = 0; i < value.length; i += 1) bytes[at + i] = value.charCodeAt(i) }
      text(0, 'RIFF')
      view.setUint32(4, bytes.length - 8, true)
      text(8, 'WAVE')
      text(12, 'fmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, 16000, true)
      view.setUint32(28, 32000, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, samples.length * 2, true)
      for (let i = 0; i < samples.length; i += 1) {
        const value = Math.max(-1, Math.min(1, samples[i]))
        view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
      }
      return bytes
    }

    function voiceAudioBase64(bytes) {
      let text = ''
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return btoa(text)
    }

    function voiceBase64Bytes(encoded) {
      const binary = atob(encoded)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
      return bytes
    }

    class VoiceSpeaker {
      constructor() {
        this.context = null
        this.source = null
      }

      async unlock() {
        if (!this.context || this.context.state === 'closed') this.context = new AudioContext({ sampleRate: 24000 })
        if (this.context.state === 'suspended') await this.context.resume()
        return this.context
      }

      stop() {
        if (!this.source) return
        try {
          this.source.onended = null
          this.source.stop()
        } catch (error) { /* already stopped */ }
        this.source = null
      }

      dispose() {
        this.stop()
        const context = this.context
        this.context = null
        if (context && context.state !== 'closed') void context.close().catch(() => undefined)
      }
    }

    class VoiceRecorder {
      constructor(onError) {
        this.onError = onError
        this.stream = undefined
        this.recorder = undefined
        this.context = undefined
        this.chunks = []
        this.lifetime = new AbortController()
        this.disposal = undefined
      }

      async start() {
        if (typeof MediaRecorder === 'undefined') throw new VoiceCaptureError('unavailable')
        const devices = navigator && navigator.mediaDevices
        if (!devices || typeof devices.getUserMedia !== 'function') throw new VoiceCaptureError('unavailable')
        let stream
        try {
          stream = await devices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false })
        } catch (error) {
          if (error instanceof DOMException) {
            if (error.name === 'NotAllowedError') throw new VoiceCaptureError('permission')
            if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError' || error.name === 'NotReadableError') throw new VoiceCaptureError('deviceMissing')
          }
          throw error
        }
        if (this.lifetime.signal.aborted) {
          stream.getTracks().forEach((track) => { track.stop() })
          throw new VoiceCaptureError('cancelled')
        }
        this.stream = stream
        try {
          this.context = new AudioContext()
          for (const track of stream.getTracks()) {
            track.addEventListener('ended', () => this.interrupted(), { signal: this.lifetime.signal })
          }
          this.recorder = new MediaRecorder(stream)
          this.recorder.ondataavailable = (event) => {
            if (!this.lifetime.signal.aborted && event.data && event.data.size > 0) this.chunks.push(event.data)
          }
          this.recorder.onerror = () => this.interrupted()
          this.recorder.start()
        } catch (error) {
          await this.dispose()
          throw error
        }
      }

      interrupted() {
        if (this.lifetime.signal.aborted) return
        void this.dispose().catch(() => undefined)
        try { if (typeof this.onError === 'function') this.onError(new VoiceCaptureError('interrupted')) } catch (error) {
          console.error('AI OS Desktop voice capture error handler failed', error)
        }
      }

      async stop(maxDurationSeconds) {
        const recorder = this.recorder
        const context = this.context
        if (!recorder || !context || recorder.state !== 'recording') {
          await this.dispose()
          throw new VoiceCaptureError('empty')
        }
        try {
          await new Promise((resolve, reject) => {
            recorder.onstop = () => resolve()
            recorder.onerror = () => reject(new VoiceCaptureError('empty'))
            recorder.stop()
          })
          if (this.stream) this.stream.getTracks().forEach((track) => { track.stop() })
          this.lifetime.signal.throwIfAborted()
          const blob = new Blob(this.chunks, { type: recorder.mimeType })
          if (blob.size === 0) throw new VoiceCaptureError('empty')
          const decoded = await context.decodeAudioData(await blob.arrayBuffer())
          this.lifetime.signal.throwIfAborted()
          const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(Math.min(decoded.duration, maxDurationSeconds) * 16000)), 16000)
          const source = offline.createBufferSource()
          source.buffer = decoded
          source.connect(offline.destination)
          source.start()
          const resampled = await offline.startRendering()
          this.lifetime.signal.throwIfAborted()
          return encodeVoiceWav(resampled.getChannelData(0))
        } finally {
          await this.dispose()
        }
      }

      dispose() {
        if (this.disposal === undefined) this.disposal = this.release()
        return this.disposal
      }

      async release() {
        this.lifetime.abort(new VoiceCaptureError('cancelled'))
        if (this.recorder && this.recorder.state === 'recording') {
          try { this.recorder.stop() } catch (error) { /* ignore */ }
        }
        if (this.stream) this.stream.getTracks().forEach((track) => { track.stop() })
        this.stream = undefined
        const context = this.context
        this.context = undefined
        this.recorder = undefined
        this.chunks = []
        try { if (context && context.state !== 'closed') await context.close() } catch (error) { /* ignore */ }
      }
    }

    async function speechCatalog(speech) {
      const result = await speech.catalog()
      if (result && result.ok === false) throw result.error || new Error('Speech catalog failed')
      return result && result.ok === true ? result.value : result
    }

    async function speechTranscribe(speech, request, signal) {
      const result = await speech.transcribe(request, signal)
      if (result && result.ok === false) throw result.error || new Error('Speech transcription failed')
      return result && result.ok === true ? result.value : result
    }

    function speechProviderCanRecord(provider) {
      const phase = provider && provider.preparation ? provider.preparation.phase : ''
      return phase === 'ready' || phase === 'standby' || phase === 'waking'
    }

    function speechFailureText(error, t) {
      const kind = error && error.name === 'VoiceCaptureError' ? error.kind : ''
      if (kind === 'permission') return t('voice.errorPermission')
      if (kind === 'deviceMissing') return t('voice.errorDevice')
      if (kind === 'interrupted') return t('voice.errorInterrupted')
      if (kind === 'empty') return t('voice.empty')
      if (kind === 'unavailable') return t('voice.errorUnavailable')
      if (kind === 'tooLarge') return t('voice.errorLarge')
      if (kind === 'cancelled' || (error && error.name === 'AbortError')) return t('voice.cancelled')
      const failureCode = error && error.details && typeof error.details.code === 'string' ? error.details.code : ''
      if (failureCode === 'sign-in-required') return t('voice.errorSignIn')
      if (failureCode === 'quota-exceeded') return t('voice.errorQuota')
      if (failureCode === 'rate-limited') return t('voice.errorRateLimited')
      if (failureCode === 'invalid-audio') return t('voice.errorAudio')
      if (failureCode === 'service-unavailable' || failureCode === 'service-error') return t('voice.errorService')
      if (error && error.code === 'speech/invalid-audio') return t('voice.errorAudio')
      const message = error && typeof error.message === 'string' && error.message ? error.message : String(error || '')
      return t('voice.error', { message })
    }

    function parseDesktopVoiceCommand(input) {
      const raw = String(input || '').trim()
      if (raw === '') return null
      let text = raw.toLowerCase().replace(/[.!?,;:]+$/g, '').replace(/\s+/g, ' ')
      text = text.replace(/^(hey|ok|okay)\s+/, '').replace(/^(ai os|aios|computer|desktop)[,\s]+/, '')
      text = text.replace(/\+/g, ' and ').replace(/\bplus\b/g, ' and ').replace(/\bwith\b/g, ' and ').replace(/\bthe\b/g, ' ').replace(/\s+/g, ' ').trim()

      if (/^(hide|dock) (app |left )?(menu|apps)$/.test(text)) return { type: 'dock-hide' }
      if (/^(open|show) (app|left) (menu|apps)$/.test(text)) return { type: 'dock-show' }
      if (/^(open|show) admin( drawer| menu)?$/.test(text)) return { type: 'admin-open' }
      if (/^(open|show) (workspace |user )?menu$/.test(text)) return { type: 'menu-open' }
      if (/^close (admin|left|right|workspace|user|all)?\s*(drawer|menu)s?$/.test(text)) return { type: 'drawers-close' }

      const desktopWord = { one: 0, two: 1, three: 2, four: 3, '1': 0, '2': 1, '3': 2, '4': 3 }
      const gotoDesktop = text.match(/^(?:go to |switch to |open )?desktop (one|two|three|four|1|2|3|4)$/)
      if (gotoDesktop) return { type: 'desktop-goto', index: desktopWord[gotoDesktop[1]] }
      if (/^(next|switch to next) desktop$/.test(text)) return { type: 'desktop-next' }
      if (/^(previous|switch to previous|last) desktop$/.test(text)) return { type: 'desktop-previous' }
      if (/^(add|create|new) (a )?(new )?desktop$/.test(text)) return { type: 'desktop-add' }
      if (/^show desktop$/.test(text)) return { type: 'show-desktop' }

      if (/^(close|dismiss) (focused |active |current )?(window|app)$/.test(text)) return { type: 'window-close' }
      if (/^minimize (focused |active |current )?window$/.test(text)) return { type: 'window-minimize' }
      if (/^maximize (focused |active |current )?window$/.test(text)) return { type: 'window-maximize' }
      if (/^(restore|unmaximize) (focused |active |current )?window$/.test(text)) return { type: 'window-restore' }

      if (/^(switch to |turn on |turn |enable |make it |go )?light( mode)?$/.test(text)) return { type: 'theme', mode: 'light' }
      if (/^(switch to |turn on |turn |enable |make it |go )?dark( mode)?$/.test(text)) return { type: 'theme', mode: 'dark' }

      const openMatch = text.match(/^(?:open|launch|show|bring up|start) (.+)$/)
      if (openMatch) {
        const target = openMatch[1].trim()
        const apps = {
          'chat and browser': 'chat-browser', 'chat browser': 'chat-browser', browser: 'chat-browser',
          chat: 'open-chat', 'open chat': 'open-chat', 'chat window': 'open-chat', 'open chat window': 'open-chat',
          'chat and canvas': 'chat-canvas', 'chat canvas': 'chat-canvas', canvas: 'chat-canvas',
          'project manager': 'project-manager', 'project manager and telemetry': 'project-manager', projects: 'project-manager',
          'video reviewer': 'video-reviewer', 'video review': 'video-reviewer', 'video reviews': 'video-reviewer',
          profile: 'profile', 'user profile': 'profile',
          telemetry: 'project-manager', 'project board': 'project-manager',
          memory: 'memory', watchdog: 'watchdog',
          api: 'api', 'api specs': 'api', 'developer api': 'api', 'developer api specs': 'api',
          'api specs and developer guide': 'api', 'developer guide': 'api',
          design: 'design', 'design settings': 'design',
          deliverables: 'deliverables',
          starter: 'starter-app', 'starter app': 'starter-app',
        }
        const mapped = apps[target]
        if (mapped) return { type: 'open', appId: mapped }
      }

      const sendMatch = raw.match(/^(?:send|ask|message)(?:\s+(?:the\s+)?(?:chat|agent|desktop))?\s*[:,]?\s+(.+)$/i)
      if (sendMatch) return { type: 'chat', text: sendMatch[1].trim() }
      return { type: 'chat', text: raw }
    }

    const CSS = `
.aiosn-root {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: var(--aios-canvas-bg);
  color: var(--aios-text-primary);
  font-family: var(--aios-font-sans);
  user-select: none;
}
.aiosn-root *,
.aiosn-root *::before,
.aiosn-root *::after { box-sizing: border-box; }
.aiosn-root button { font-family: var(--aios-font-sans); }
.aiosn-topbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 38px;
  padding: 5px 12px;
  border-bottom: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-shell);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur));
  backdrop-filter: blur(var(--aios-glass-blur));
  box-shadow: var(--aios-shadow-surface);
}
.aiosn-brand { display: flex; align-items: center; gap: 6px; min-width: 0; }
.aiosn-brand-mark {
  width: 28px; height: 28px; flex: 0 0 auto; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--aios-accent);
  background: color-mix(in srgb, var(--aios-accent) 13%, var(--aios-surface-subtle));
  border: 1px solid color-mix(in srgb, var(--aios-accent) 36%, var(--aios-border-strong));
}
.aiosn-brand-name {
  font-size: 14px; font-weight: 680; letter-spacing: -0.01em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.aiosn-pill {
  display: inline-flex; align-items: center; gap: 5px;
  height: 24px; padding: 0 9px; border-radius: 999px;
  font-size: 11px; font-weight: 600; white-space: nowrap;
  color: var(--aios-text-secondary);
  background: var(--aios-surface-subtle);
  border: 1px solid var(--aios-border-subtle);
}
.aiosn-pill.is-accent {
  color: var(--aios-text-primary);
  border-color: color-mix(in srgb, var(--aios-accent) 38%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-accent) 12%, var(--aios-surface-elevated));
}
.aiosn-pills { display: flex; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; }
.aiosn-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  background:
    radial-gradient(820px 430px at 10% 4%, var(--aios-ambient-a), transparent 64%),
    radial-gradient(700px 420px at 94% 96%, var(--aios-ambient-b), transparent 64%),
    radial-gradient(540px 360px at 80% 0%, var(--aios-ambient-c), transparent 70%),
    var(--aios-canvas-bg);
}
.aiosn-stage::before {
  content: '';
  position: absolute; inset: 0; pointer-events: none;
  background-image: radial-gradient(circle, var(--aios-canvas-grid) 1px, transparent 1.25px);
  background-size: 48px 48px;
}
.aiosn-root[data-aiosn-motion='true'] .aiosn-stage::after {
  content: '';
  position: absolute; inset: -18%; pointer-events: none;
  background: radial-gradient(circle at 30% 30%, var(--aios-ambient-b), transparent 42%);
  opacity: 0.6;
  animation: aiosn-drift calc(var(--aios-shell-motion-ms) * 180) ease-in-out infinite alternate;
}
@keyframes aiosn-drift {
  from { transform: translate3d(-2%, 1%, 0) scale(1); }
  to { transform: translate3d(3%, -2%, 0) scale(1.04); }
}
.aiosn-icons {
  position: absolute; top: 20px; left: 18px; z-index: 2;
  display: grid; grid-template-columns: repeat(2, 104px); gap: 7px 8px;
  max-height: calc(100% - 92px); overflow: auto; padding: 4px;
}
.aiosn-icon {
  appearance: none; border: 1px solid transparent; background: transparent;
  border-radius: 14px; padding: 9px 6px 8px; min-width: 0;
  display: flex; flex-direction: column; align-items: center; gap: 7px;
  color: var(--aios-text-primary); cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, transform 120ms ease;
}
.aiosn-icon:hover {
  background: color-mix(in srgb, var(--aios-surface-subtle) 84%, transparent);
  border-color: var(--aios-border-subtle);
}
.aiosn-icon:active { transform: translateY(1px); }
.aiosn-icon:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-icon-tile {
  width: 54px; height: 54px; border-radius: 16px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--aios-surface-elevated);
  border: 1px solid var(--aios-border-strong);
  box-shadow: 0 7px 20px color-mix(in srgb, var(--aios-text-primary) 10%, transparent);
}
/* A plugin that brings its own icon owns the whole 54px tile: no outer frame,
   no inset padding. System apps keep the framed tile with their line glyph. */
.aiosn-icon-tile.is-custom {
  width: 54px; height: 54px; background: transparent; border: 0; box-shadow: none;
  border-radius: 14px; overflow: visible;
}
.aiosn-icon-tile.is-custom > svg {
  display: block; width: 54px; height: 54px; border-radius: 14px;
  filter: drop-shadow(0 7px 16px rgba(0, 0, 0, 0.45));
}
.aiosn-icon-tile.aiosn-tone-brand { color: var(--aios-accent); }
.aiosn-icon-tile.aiosn-tone-info { color: var(--aios-accent); background: color-mix(in srgb, var(--aios-accent) 10%, var(--aios-surface-elevated)); border-color: color-mix(in srgb, var(--aios-accent) 42%, var(--aios-border-strong)); }
.aiosn-icon-tile.aiosn-tone-success { color: var(--aios-status-nominal); }
.aiosn-icon-tile.aiosn-tone-neutral { color: var(--aios-text-primary); }
.aiosn-icon-tile.aiosn-tone-warn { color: var(--aios-status-warning); }
.aiosn-icon-label {
  max-width: 100%; font-size: 12px; font-weight: 560; line-height: 1.25;
  text-align: center; overflow-wrap: anywhere;
}
.aiosn-welcome {
  position: absolute; top: 42px; right: 28px; z-index: 1;
  width: min(390px, calc(100% - 264px)); padding: 20px 22px 21px;
  border-radius: 18px;
  background: color-mix(in srgb, var(--aios-surface-shell) 93%, transparent);
  border: 1px solid var(--aios-border-strong);
  box-shadow: 0 20px 54px color-mix(in srgb, var(--aios-text-primary) 14%, transparent);
}
.aiosn-welcome-eyebrow {
  display: block; margin-bottom: 9px; font-size: 10.5px; font-weight: 700;
  letter-spacing: 0.09em; text-transform: uppercase;
  color: var(--aios-accent);
}
.aiosn-welcome-title { margin: 0 0 8px; font-size: 23px; line-height: 1.16; letter-spacing: -0.025em; font-weight: 700; }
.aiosn-welcome-body { margin: 0 0 15px; font-size: 13px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-root[data-aiosn-appdock='hidden'] .aiosn-welcome { width: min(520px, calc(100% - 56px)); }
.aiosn-primary-btn {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 35px; padding: 0 13px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--aios-accent) 54%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-accent) 17%, var(--aios-surface-elevated));
  color: var(--aios-text-primary); font-size: 12.5px; font-weight: 620; cursor: pointer;
}
.aiosn-primary-btn:hover { background: color-mix(in srgb, var(--aios-accent) 25%, var(--aios-surface-elevated)); }
.aiosn-primary-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-window {
  position: absolute; display: flex; flex-direction: column;
  min-width: 300px; min-height: 220px; overflow: hidden;
  border-radius: 15px;
  background: var(--aios-surface-elevated);
  border: 1px solid var(--aios-border-strong);
  box-shadow: 0 28px 76px color-mix(in srgb, var(--aios-text-primary) 28%, transparent);
}
.aiosn-window.is-maximized {
  top: 12px !important; left: 12px !important; right: 12px !important; bottom: 68px !important;
  width: auto !important; height: auto !important; border-radius: 12px;
}
.aiosn-window.is-minimized { display: none; }
.aiosn-window-head {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 8px 9px 8px 14px;
  background: var(--aios-surface-subtle);
  border-bottom: 1px solid var(--aios-border-subtle);
  cursor: grab; touch-action: none;
}
.aiosn-window.is-maximized .aiosn-window-head { cursor: default; }
.aiosn-window-title { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 13px; font-weight: 650; }
.aiosn-window-title-icon { display: inline-flex; color: var(--aios-accent); flex: 0 0 auto; }
.aiosn-window-title-icon svg { display: block; border-radius: 6px; }
.aiosn-window-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aiosn-window-controls { display: flex; align-items: center; gap: 3px; flex: 0 0 auto; }
.aiosn-winbtn {
  appearance: none; width: 29px; height: 29px; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 8px; border: 0; background: transparent;
  color: var(--aios-text-secondary); cursor: pointer;
}
.aiosn-winbtn:hover { background: var(--aios-surface-elevated); color: var(--aios-text-primary); }
.aiosn-winbtn:disabled { opacity: 0.35; cursor: not-allowed; }
.aiosn-winbtn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-window-body {
  flex: 1 1 auto; min-height: 0; overflow: auto; padding: 18px 20px 24px;
  user-select: text; background: var(--aios-surface-elevated);
}
.aiosn-window-body.is-full-bleed { overflow: hidden; padding: 0; }
.aiosn-window-body::-webkit-scrollbar { width: 10px; height: 10px; }
.aiosn-window-body::-webkit-scrollbar-thumb { background: var(--aios-border-strong); border-radius: 999px; border: 2px solid var(--aios-surface-elevated); }
.aiosn-dock {
  position: absolute; left: 50%; bottom: 13px; transform: translateX(-50%); z-index: 9500;
  display: flex; align-items: center; gap: 4px; max-width: calc(100% - 24px);
  padding: 6px 8px; overflow-x: auto; border-radius: 17px;
  background: var(--aios-surface-shell);
  border: 1px solid var(--aios-border-strong);
  box-shadow: 0 16px 44px color-mix(in srgb, var(--aios-text-primary) 22%, transparent);
}
.aiosn-dock::-webkit-scrollbar { height: 0; }
.aiosn-dock-start {
  appearance: none; width: 34px; height: 34px; flex: 0 0 auto; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 10px; border: 1px solid color-mix(in srgb, var(--aios-accent) 40%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-accent) 14%, var(--aios-surface-elevated));
  color: var(--aios-accent); cursor: pointer;
}
.aiosn-dock-start:hover { background: color-mix(in srgb, var(--aios-accent) 23%, var(--aios-surface-elevated)); }
.aiosn-dock-start:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-dock-divider { width: 1px; height: 22px; flex: 0 0 auto; margin: 0 3px; background: var(--aios-border-strong); }
.aiosn-dock-app {
  appearance: none; height: 34px; flex: 0 0 auto; padding: 0 9px;
  display: inline-flex; align-items: center; gap: 6px;
  border-radius: 10px; border: 1px solid transparent; background: transparent;
  color: var(--aios-text-secondary); font-size: 12px; font-weight: 560; cursor: pointer;
}
.aiosn-dock-app:hover { background: var(--aios-surface-subtle); color: var(--aios-text-primary); }
.aiosn-dock-app.is-open {
  color: var(--aios-text-primary);
  border-color: var(--aios-border-subtle);
  background: var(--aios-surface-subtle);
}
.aiosn-dock-app:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-dock-glyph { display: inline-flex; align-items: center; justify-content: center; }
.aiosn-dock-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--aios-accent); }

.aiosn-app { display: flex; flex-direction: column; gap: 16px; }
.aiosn-app-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.aiosn-app-title { margin: 0 0 5px; font-size: 19px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 680; }
.aiosn-app-subtitle { display: none; }
.aiosn-version-badge {
  flex: 0 0 auto; padding: 4px 8px; border-radius: 7px; font-size: 10.5px; font-weight: 650;
  font-family: var(--aios-font-mono);
  color: var(--aios-text-secondary); background: var(--aios-surface-subtle);
  border: 1px solid var(--aios-border-subtle);
}
.aiosn-tabs { display: flex; align-items: center; gap: 4px; border-bottom: 1px solid var(--aios-border-subtle); padding-bottom: 7px; overflow-x: auto; }
.aiosn-tab {
  appearance: none; flex: 0 0 auto; padding: 6px 10px; border-radius: 8px;
  border: 1px solid transparent; background: transparent;
  color: var(--aios-text-secondary); font-size: 12px; font-weight: 600; cursor: pointer;
}
.aiosn-tab:hover { color: var(--aios-text-primary); background: var(--aios-surface-subtle); }
.aiosn-tab.is-selected {
  color: var(--aios-text-primary);
  background: color-mix(in srgb, var(--aios-accent) 12%, var(--aios-surface-subtle));
  border-color: color-mix(in srgb, var(--aios-accent) 36%, var(--aios-border-strong));
}
.aiosn-tab:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-tabpanel { display: flex; flex-direction: column; gap: 16px; }
.aiosn-section { display: flex; flex-direction: column; gap: 9px; }
.aiosn-section-title { margin: 0; font-size: 13px; font-weight: 680; letter-spacing: -0.005em; }
.aiosn-section-note { margin: 0; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-grid { display: grid; gap: 10px; }
.aiosn-grid.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.aiosn-card {
  min-width: 0; padding: 12px 13px; border-radius: 12px;
  background: var(--aios-surface-subtle);
  border: 1px solid var(--aios-border-subtle);
}
.aiosn-card.is-accent {
  background: color-mix(in srgb, var(--aios-accent) 8%, var(--aios-surface-subtle));
  border-color: color-mix(in srgb, var(--aios-accent) 30%, var(--aios-border-strong));
}
.aiosn-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 7px; flex-wrap: wrap; }
.aiosn-card-title { margin: 0 0 6px; font-size: 12.5px; font-weight: 650; }
.aiosn-card p { margin: 0; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-card-head .aiosn-card-title { margin: 0; }
.aiosn-code-inline {
  display: inline-block; padding: 2px 6px; border-radius: 6px;
  font-family: var(--aios-font-mono);
  font-size: 11px; color: var(--aios-text-primary);
  background: var(--aios-surface-elevated);
  border: 1px solid var(--aios-border-subtle);
  overflow-wrap: anywhere;
}
.aiosn-tag {
  display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 999px;
  font-size: 10px; font-weight: 650; color: var(--aios-text-secondary);
  background: var(--aios-surface-elevated); border: 1px solid var(--aios-border-subtle);
  white-space: nowrap;
}
.aiosn-service-list { display: flex; flex-direction: column; gap: 0; border-radius: 12px; overflow: hidden; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-service-row { display: flex; align-items: flex-start; gap: 10px; padding: 9px 11px; border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-service-row:last-child { border-bottom: 0; }
.aiosn-service-row .aiosn-code-inline { flex: 0 0 auto; max-width: 45%; }
.aiosn-service-desc { font-size: 12px; line-height: 1.48; color: var(--aios-text-secondary); }
.aiosn-snippet-wrap { border-radius: 12px; overflow: hidden; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle); }
.aiosn-snippet-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 9px 7px 12px; border-bottom: 1px solid var(--aios-border-subtle); font-size: 11.5px; font-weight: 620; color: var(--aios-text-secondary); }
.aiosn-copy-btn {
  appearance: none; padding: 4px 8px; border-radius: 7px;
  border: 1px solid var(--aios-border-strong); background: var(--aios-surface-elevated);
  color: var(--aios-text-primary); font-size: 11px; font-weight: 600; cursor: pointer;
}
.aiosn-copy-btn:hover { background: color-mix(in srgb, var(--aios-accent) 10%, var(--aios-surface-elevated)); }
.aiosn-copy-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-snippet { margin: 0; padding: 12px 13px; overflow: auto; max-height: 230px; color: var(--aios-text-primary); font-family: var(--aios-font-mono); font-size: 11.5px; line-height: 1.58; tab-size: 2; white-space: pre; }
.aiosn-table-wrap { border-radius: 12px; overflow-x: auto; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.aiosn-table th { text-align: left; padding: 8px 10px; font-size: 10.5px; font-weight: 680; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-text-secondary); border-bottom: 1px solid var(--aios-border-subtle); white-space: nowrap; }
.aiosn-table td { padding: 9px 10px; vertical-align: top; border-bottom: 1px solid var(--aios-border-subtle); line-height: 1.45; }
.aiosn-table tr:last-child td { border-bottom: 0; }
.aiosn-method { display: inline-block; min-width: 42px; text-align: center; padding: 2px 6px; border-radius: 6px; font-family: var(--aios-font-mono); font-size: 10.5px; font-weight: 700; }
.aiosn-method.is-get { color: var(--aios-status-nominal); background: color-mix(in srgb, var(--aios-status-nominal) 13%, var(--aios-surface-elevated)); }
.aiosn-method.is-post { color: var(--aios-accent); background: color-mix(in srgb, var(--aios-accent) 13%, var(--aios-surface-elevated)); }
.aiosn-route-path { font-family: var(--aios-font-mono); font-size: 11px; white-space: nowrap; color: var(--aios-text-primary); }
.aiosn-note { padding: 10px 12px; border-radius: 11px; font-size: 12px; line-height: 1.52; color: var(--aios-text-secondary); background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-note.is-accent {
  color: var(--aios-text-primary);
  background: color-mix(in srgb, var(--aios-accent) 8%, var(--aios-surface-subtle));
  border-color: color-mix(in srgb, var(--aios-accent) 28%, var(--aios-border-strong));
}
.aiosn-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 7px; }
.aiosn-list li { position: relative; padding-left: 17px; font-size: 12px; line-height: 1.52; color: var(--aios-text-secondary); }
.aiosn-list li::before { content: ''; position: absolute; left: 3px; top: 7px; width: 5px; height: 5px; border-radius: 50%; background: var(--aios-accent); }
.aiosn-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.aiosn-fact { min-width: 0; padding: 10px 11px; border-radius: 11px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-fact-label { display: block; margin-bottom: 4px; font-size: 10px; font-weight: 680; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-text-secondary); }
.aiosn-fact-value { display: block; font-size: 12px; line-height: 1.42; color: var(--aios-text-primary); overflow-wrap: anywhere; }
.aiosn-fact-value.is-mono { font-family: var(--aios-font-mono); font-size: 11px; }
.aiosn-token-cloud { display: flex; flex-wrap: wrap; gap: 6px; }
.aiosn-token { padding: 4px 7px; border-radius: 7px; font-family: var(--aios-font-mono); font-size: 10.5px; color: var(--aios-text-secondary); background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-source-list { display: flex; flex-direction: column; gap: 0; border-radius: 12px; overflow: hidden; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-source-item { display: flex; flex-direction: column; gap: 3px; padding: 10px 11px; border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-source-item:last-child { border-bottom: 0; }
.aiosn-source-title { font-size: 12px; font-weight: 650; color: var(--aios-text-primary); }
.aiosn-source-detail { font-size: 11.5px; line-height: 1.48; color: var(--aios-text-secondary); }
.aiosn-flow { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.aiosn-flow-step { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; border-radius: 12px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-flow-num {
  flex: 0 0 auto; width: 22px; height: 22px; border-radius: 7px;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 700; color: var(--aios-accent);
  background: color-mix(in srgb, var(--aios-accent) 13%, var(--aios-surface-elevated));
  border: 1px solid color-mix(in srgb, var(--aios-accent) 30%, var(--aios-border-strong));
}
.aiosn-flow-copy { min-width: 0; }
.aiosn-flow-title { display: block; margin-bottom: 3px; font-size: 12.5px; font-weight: 650; }
.aiosn-flow-desc { display: block; font-size: 11.5px; line-height: 1.48; color: var(--aios-text-secondary); }
.aiosn-compare { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.aiosn-compare-col { padding: 12px 13px; border-radius: 12px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-compare-title { margin: 0 0 8px; font-size: 12.5px; font-weight: 680; }
.aiosn-compare-col.is-does .aiosn-compare-title { color: var(--aios-status-nominal); }
.aiosn-compare-col.is-does-not .aiosn-compare-title { color: var(--aios-status-danger); }
.aiosn-action-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.aiosn-action-card { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; padding: 12px 13px; border-radius: 12px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-action-title { margin: 0; font-size: 13px; font-weight: 660; }
.aiosn-action-desc { flex: 1 1 auto; margin: 0; font-size: 11.5px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-action-card .aiosn-primary-btn { min-height: 31px; padding: 0 11px; font-size: 11.5px; }
.aiosn-status { padding: 10px 12px; border-radius: 10px; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); color: var(--aios-text-secondary); }
.aiosn-status.is-success { color: var(--aios-text-primary); border-color: color-mix(in srgb, var(--aios-status-nominal) 38%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-nominal) 9%, var(--aios-surface-subtle)); }
.aiosn-status.is-error { color: var(--aios-text-primary); border-color: color-mix(in srgb, var(--aios-status-danger) 42%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-danger) 9%, var(--aios-surface-subtle)); }
.aiosn-error {
  height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 32px; text-align: center; background: var(--aios-canvas-bg); color: var(--aios-text-primary);
}
.aiosn-error-title { font-size: 16px; font-weight: 680; }
.aiosn-error-detail { max-width: 60ch; font-size: 12.5px; line-height: 1.5; color: var(--aios-text-secondary); overflow-wrap: anywhere; }

/* AI OS design-system bindings: scoped to this desktop root only. */
.aiosn-brand-name,
.aiosn-welcome-title,
.aiosn-app-title,
.aiosn-window-title { font-family: var(--aios-font-display); }
.aiosn-window {
  border-radius: var(--aios-shell-radius-lg);
  background: var(--aios-surface-elevated);
  border-color: var(--aios-border-strong);
  box-shadow: var(--aios-shadow-surface);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur));
  backdrop-filter: blur(var(--aios-glass-blur));
}
.aiosn-window.is-maximized { border-radius: var(--aios-shell-radius-md); }
.aiosn-window-body {
  background: transparent;
  padding: var(--aios-shell-pad-container) var(--aios-shell-pad-container) calc(var(--aios-shell-pad-container) + 4px);
}
.aiosn-welcome {
  border-radius: var(--aios-shell-radius-xl);
  background: var(--aios-surface-shell);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur));
  backdrop-filter: blur(var(--aios-glass-blur));
  box-shadow: var(--aios-shadow-surface);
}
.aiosn-dock {
  border-radius: var(--aios-shell-radius-lg);
  background: var(--aios-surface-shell);
  box-shadow: var(--aios-shadow-surface);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur));
  backdrop-filter: blur(var(--aios-glass-blur));
}
.aiosn-icon-tile { border-radius: var(--aios-shell-radius-lg); }
.aiosn-app { gap: var(--aios-shell-gap-stack); }
.aiosn-tabpanel { gap: var(--aios-shell-gap-stack); }
.aiosn-section { gap: calc(var(--aios-shell-gap-stack) * 0.65); }
.aiosn-card,
.aiosn-note,
.aiosn-action-card,
.aiosn-flow-step,
.aiosn-compare-col,
.aiosn-fact,
.aiosn-snippet-wrap,
.aiosn-table-wrap,
.aiosn-service-list,
.aiosn-source-list,
.aiosn-choice { border-radius: var(--aios-shell-radius-md); }

.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-window { border-width: 2px; }
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-card,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-note,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-action-card,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-flow-step,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-compare-col,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-fact,
.aiosn-root[data-aiosn-style='aios-high-contrast'] .aiosn-choice { border-color: var(--aios-border-strong); }
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-window-body {
  padding: calc(var(--aios-shell-pad-container) * 0.78);
}
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-app { gap: calc(var(--aios-shell-gap-stack) * 0.78); }
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-card,
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-action-card,
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-flow-step,
.aiosn-root[data-aiosn-style='aios-compact-ops'] .aiosn-compare-col { padding: 9px 10px; }

.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-app-subtitle,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-welcome-body,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-section-note,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-card p,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-service-desc,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-source-detail,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-flow-desc,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-action-desc,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-choice-desc,
.aiosn-root[data-aiosn-verbosity='minimal'] .aiosn-slider-desc { display: none !important; }

.aiosn-design-actions { display: flex; align-items: center; justify-content: flex-end; gap: 7px; flex-wrap: wrap; }
.aiosn-mode-switch {
  display: inline-flex; align-items: center; gap: 2px; padding: 3px;
  border-radius: 10px; border: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-subtle);
}
.aiosn-mode-btn {
  appearance: none; display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 9px; border-radius: 8px; border: 1px solid transparent;
  background: transparent; color: var(--aios-text-secondary);
  font-size: 11.5px; font-weight: 650; cursor: pointer; white-space: nowrap;
}
.aiosn-mode-btn:hover { color: var(--aios-text-primary); }
.aiosn-mode-btn.is-selected { color: var(--aios-text-primary); background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-mode-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-mode-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--aios-accent); }
.aiosn-choice-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
.aiosn-choice-grid.is-presets { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.aiosn-choice {
  appearance: none; width: 100%; min-width: 0; text-align: left;
  padding: 10px 11px; display: flex; flex-direction: column; gap: 4px;
  border: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-subtle); color: var(--aios-text-primary); cursor: pointer;
}
.aiosn-choice:hover { border-color: var(--aios-border-strong); background: color-mix(in srgb, var(--aios-accent) 6%, var(--aios-surface-subtle)); }
.aiosn-choice.is-selected { border-color: var(--aios-accent); background: var(--aios-accent-soft); }
.aiosn-choice:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-choice-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.aiosn-choice-title { font-size: 12px; font-weight: 660; }
.aiosn-choice-meta { font-size: 10.5px; color: var(--aios-text-muted); font-family: var(--aios-font-mono); white-space: nowrap; }
.aiosn-choice-desc { font-size: 11px; line-height: 1.45; color: var(--aios-text-secondary); }
.aiosn-swatches { display: flex; gap: 3px; margin: 2px 0; }
.aiosn-swatch { height: 15px; flex: 1; border-radius: 5px; border: 1px solid var(--aios-border-strong); }
.aiosn-accent-row { display: flex; flex-wrap: wrap; gap: 7px; }
.aiosn-accent-choice {
  appearance: none; display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 9px; border-radius: 9px;
  border: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-subtle); color: var(--aios-text-secondary);
  font-size: 11.5px; font-weight: 580; cursor: pointer;
}
.aiosn-accent-choice:hover { color: var(--aios-text-primary); border-color: var(--aios-border-strong); }
.aiosn-accent-choice.is-selected { color: var(--aios-text-primary); border-color: var(--aios-accent); background: var(--aios-accent-soft); }
.aiosn-accent-choice:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-accent-dot { width: 11px; height: 11px; border-radius: 50%; border: 1px solid var(--aios-border-strong); }
.aiosn-slider-control { display: flex; flex-direction: column; gap: 5px; }
.aiosn-slider-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.aiosn-slider-label { font-size: 12px; font-weight: 620; color: var(--aios-text-secondary); }
.aiosn-slider-value { font-size: 11px; color: var(--aios-text-muted); font-family: var(--aios-font-mono); white-space: nowrap; }
.aiosn-range { width: 100%; margin: 0; accent-color: var(--aios-accent); cursor: pointer; }
.aiosn-grid.is-three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.aiosn-secondary-btn {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 33px; padding: 0 12px; border-radius: 9px;
  border: 1px solid var(--aios-border-strong);
  background: var(--aios-surface-subtle); color: var(--aios-text-secondary);
  font-size: 12px; font-weight: 600; cursor: pointer;
}
.aiosn-secondary-btn:hover { color: var(--aios-text-primary); background: var(--aios-surface-hover); }
.aiosn-secondary-btn.is-on { color: var(--aios-text-primary); border-color: var(--aios-accent); background: var(--aios-accent-soft); }
.aiosn-secondary-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-inline-actions { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.aiosn-token-groups { display: flex; flex-direction: column; gap: 12px; }
.aiosn-token-group { overflow: hidden; border: 1px solid var(--aios-border-subtle); border-radius: var(--aios-shell-radius-md); background: var(--aios-surface-subtle); }
.aiosn-token-group-title {
  margin: 0; padding: 7px 10px; font-size: 10.5px; font-weight: 700;
  letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-text-secondary);
  border-bottom: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated);
}
.aiosn-token-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 7px 10px; border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-token-row:last-child { border-bottom: 0; }
.aiosn-token-name { flex: 0 0 auto; font-family: var(--aios-font-mono); font-size: 10.5px; color: var(--aios-text-primary); }
.aiosn-token-value { min-width: 0; font-family: var(--aios-font-mono); font-size: 10.5px; line-height: 1.45; color: var(--aios-text-secondary); text-align: right; overflow-wrap: anywhere; }
.aiosn-token-meta { font-family: var(--aios-font-mono); font-size: 11px; color: var(--aios-text-muted); }
.aiosn-diagnostic { display: none; }
.aiosn-root[data-aiosn-verbosity='diagnostic'] .aiosn-diagnostic { display: block; }
.aiosn-embed { height: 100%; min-height: 0; background: var(--aios-canvas-bg); }
.aiosn-embed-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: var(--aios-shell-pad-container); }
.aiosn-overlay {
  position: fixed; inset: 0; z-index: 40; pointer-events: none;
  display: flex; align-items: stretch; justify-content: flex-start; padding: 14px;
  background: transparent;
}
.aiosn-overlay-shell {
  position: relative; pointer-events: auto;
  width: min(1180px, calc(100vw - 520px)); height: 100%;
  overflow: hidden; border-radius: var(--aios-shell-radius-xl);
  border: 1px solid var(--aios-border-strong);
  box-shadow: var(--aios-shadow-surface);
  background: var(--aios-canvas-bg);
}
.aiosn-topbar-right { display: flex; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; }
.aiosn-top-icon {
  appearance: none; width: 28px; height: 28px; padding: 0; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid transparent; background: transparent; color: var(--aios-text-secondary);
  font-size: 14px; line-height: 1; cursor: pointer;
}
.aiosn-top-icon:hover { color: var(--aios-text-primary); background: var(--aios-surface-subtle); border-color: var(--aios-border-subtle); }
.aiosn-top-icon:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-display-switch {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px;
  border-radius: 10px; border: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-subtle);
}
.aiosn-display-btn {
  appearance: none; display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 9px; border-radius: 8px; border: 1px solid transparent;
  background: transparent; color: var(--aios-text-secondary);
  font-size: 11.5px; font-weight: 650; cursor: pointer; white-space: nowrap;
}
.aiosn-display-btn:hover { color: var(--aios-text-primary); }
.aiosn-display-btn.is-icon { width: 28px; height: 28px; padding: 0; justify-content: center; gap: 0; }
.aiosn-display-btn.is-selected { color: var(--aios-text-primary); background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-display-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-overlay-btn {
  appearance: none; min-height: 29px; padding: 0 10px; border-radius: 9px;
  border: 1px solid var(--aios-border-strong);
  background: var(--aios-surface-subtle); color: var(--aios-text-primary);
  font-size: 11.5px; font-weight: 620; cursor: pointer; white-space: nowrap;
}
.aiosn-overlay-btn:hover { background: var(--aios-surface-hover); border-color: var(--aios-accent-border); }
.aiosn-overlay-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-vdesk-bar {
  flex: 0 0 auto; display: flex; align-items: center; gap: 4px;
  padding: 4px 12px; overflow-x: auto;
  border-bottom: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-shell);
}
.aiosn-vdesk-tab {
  appearance: none; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 0;
  min-width: 28px; height: 26px; padding: 0 6px; border-radius: 7px;
  border: 1px solid transparent; background: transparent;
  color: var(--aios-text-secondary); font-size: 11.5px; font-weight: 600; cursor: pointer;
}
.aiosn-vdesk-tab:hover { color: var(--aios-text-primary); background: var(--aios-surface-subtle); }
.aiosn-vdesk-tab.is-active { color: var(--aios-text-primary); background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-vdesk-tab:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-vdesk-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--aios-accent); }
.aiosn-overview {
  position: absolute; inset: 0; z-index: 3; overflow: auto;
  padding: 24px; display: flex; flex-direction: column; gap: 18px;
  background: color-mix(in srgb, var(--aios-canvas-bg) 86%, transparent);
  -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px);
}
.aiosn-overview-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.aiosn-overview-title { margin: 0 0 5px; font-family: var(--aios-font-display); font-size: 21px; font-weight: 700; letter-spacing: -0.02em; }
.aiosn-overview-note { margin: 0; max-width: 68ch; font-size: 12.5px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-desktop-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.aiosn-desktop-card {
  min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 14px;
  border-radius: var(--aios-shell-radius-lg);
  background: var(--aios-surface-elevated); border: 1px solid var(--aios-border-strong);
  box-shadow: var(--aios-shadow-surface);
}
.aiosn-desktop-card.is-active { border-color: var(--aios-accent); box-shadow: 0 0 0 1px var(--aios-accent-border), var(--aios-shadow-surface); }
.aiosn-desktop-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.aiosn-desktop-card-name { font-size: 13px; font-weight: 680; }
.aiosn-desktop-card-meta { font-size: 11.5px; color: var(--aios-text-secondary); }
.aiosn-desktop-chip-row { display: flex; flex-wrap: wrap; gap: 5px; min-height: 22px; }
.aiosn-desktop-chip {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 999px;
  font-size: 10.5px; font-weight: 600; color: var(--aios-text-secondary);
  background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle);
}
.aiosn-agent-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.aiosn-agent-card {
  appearance: none; text-align: left; min-width: 0; display: flex; flex-direction: column; gap: 8px;
  padding: 12px 13px; border-radius: var(--aios-shell-radius-md);
  border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated);
  color: var(--aios-text-primary); cursor: pointer;
}
.aiosn-agent-card:hover { border-color: var(--aios-border-strong); background: color-mix(in srgb, var(--aios-accent) 6%, var(--aios-surface-elevated)); }
.aiosn-agent-card:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-agent-card.is-running { border-color: color-mix(in srgb, var(--aios-status-nominal) 42%, var(--aios-border-strong)); }
.aiosn-agent-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.aiosn-agent-title { min-width: 0; font-size: 12.5px; font-weight: 660; line-height: 1.35; overflow-wrap: anywhere; }
.aiosn-agent-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-agent-state {
  flex: 0 0 auto; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 680;
  color: var(--aios-text-secondary); background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle);
}
.aiosn-agent-state.is-running { color: var(--aios-status-nominal); border-color: color-mix(in srgb, var(--aios-status-nominal) 40%, var(--aios-border-strong)); }
.aiosn-secondary-btn:disabled, .aiosn-primary-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Shell home: orbital visualizer, footer and drawers */
.aiosn-orb-home {
  position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%);
  z-index: 1; display: flex; flex-direction: column; align-items: center; text-align: center;
  width: min(520px, calc(100% - 280px)); pointer-events: none;
}
.aiosn-orb { position: relative; width: 168px; height: 168px; display: flex; align-items: center; justify-content: center; margin-bottom: 18px; }
.aiosn-orb-ring { position: absolute; border-radius: 50%; border: 1px solid var(--aios-accent-border); }
.aiosn-orb-ring.is-one { inset: 0; border-color: color-mix(in srgb, var(--aios-accent) 45%, transparent); animation: aiosn-orb-spin 18s linear infinite; border-style: dashed; }
.aiosn-orb-ring.is-two { inset: 22px; border-color: color-mix(in srgb, var(--aios-status-nominal) 50%, transparent); animation: aiosn-orb-spin 11s linear infinite reverse; }
.aiosn-orb-core {
  width: 76px; height: 76px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: var(--aios-accent-fg); background: var(--aios-accent);
  box-shadow: 0 0 38px color-mix(in srgb, var(--aios-accent) 55%, transparent);
}
.aiosn-orb.is-listening .aiosn-orb-core { animation: aiosn-orb-pulse 1s ease-in-out infinite alternate; }
.aiosn-orb-title { margin: 0 0 8px; font-family: var(--aios-font-display); font-size: 24px; letter-spacing: -0.02em; }
.aiosn-orb-note { margin: 0 0 14px; font-size: 12.5px; line-height: 1.55; color: var(--aios-text-secondary); max-width: 46ch; }
.aiosn-orb-home .aiosn-secondary-btn { pointer-events: auto; }
.aiosn-orb.is-listening + .aiosn-orb-title { color: var(--aios-accent); }
@keyframes aiosn-orb-spin { to { transform: rotate(360deg); } }
@keyframes aiosn-orb-pulse { from { transform: scale(.94); } to { transform: scale(1.06); } }
.aiosn-shell-footer {
  flex: 0 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 16px;
  min-height: 76px; padding: 10px 22px;
  border-top: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-shell);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur)); backdrop-filter: blur(var(--aios-glass-blur));
}
.aiosn-footer-group { display: flex; align-items: center; gap: 14px; min-width: 0; }
.aiosn-footer-group.is-end { justify-content: flex-end; flex-wrap: nowrap; }
.aiosn-footer-spacer { min-width: 0; }
/* Slim footer center: ONE compact Chat launcher pill. It opens/closes the
   full-height Open Chat side overlay and is active while that overlay is open.
   The footer has no chat input anymore — the big ChatComposer lives in the
   overlay and in every other chat container. */
.aiosn-footer-center { display: flex; align-items: center; justify-content: center; min-width: 0; }
.aiosn-chat-launcher {
  appearance: none; flex: none; display: inline-flex; align-items: center; gap: 8px;
  height: 40px; padding: 0 16px 0 12px; border-radius: 999px;
  border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle);
  color: var(--aios-text-primary); font-family: var(--aios-font-sans); font-size: 13px; font-weight: 640;
  line-height: 1; white-space: nowrap; cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease, box-shadow 120ms ease;
}
.aiosn-chat-launcher:hover { background: var(--aios-surface-hover); border-color: var(--aios-accent-border); }
.aiosn-chat-launcher:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-chat-launcher.is-active {
  color: var(--aios-accent);
  background: var(--aios-accent-soft);
  border-color: var(--aios-accent-border);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--aios-accent) 18%, transparent);
}
.aiosn-footer-btn {
  appearance: none; flex: none; display: inline-flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 4px 6px; border: 0; border-radius: 8px; background: transparent;
  color: var(--aios-text-muted); font-size: 10.5px; font-weight: 620; cursor: pointer; white-space: nowrap;
}
.aiosn-footer-btn:hover { color: var(--aios-text-primary); background: var(--aios-surface-hover); }
.aiosn-footer-btn:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-footer-icon { display: inline-flex; align-items: center; justify-content: center; font-size: 18px; line-height: 1; }
.aiosn-user-chip { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; padding: 0 0 0 12px; border: 0; border-left: 1px solid var(--aios-border-subtle); background: transparent; color: var(--aios-text-primary); font-family: var(--aios-font-sans); cursor: pointer; }
.aiosn-user-chip:hover .aiosn-user-copy strong { color: var(--aios-accent); }
.aiosn-user-avatar { flex: none; width: 30px; height: 30px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; color: var(--aios-accent); background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border); }
.aiosn-user-copy { display: flex; flex-direction: column; line-height: 1.2; min-width: 0; }
/* Keep the footer's right group single-line: a long name/role ellipsizes
   instead of wrapping or pushing the theme/Menu controls into the chip. */
.aiosn-user-copy strong, .aiosn-user-copy span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 132px; }
.aiosn-user-copy strong { font-size: 12px; }
.aiosn-user-copy span { font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-drawer-scrim { position: absolute; inset: 0; z-index: 9400; background: var(--aios-backdrop-scrim); display: flex; }
.aiosn-drawer-scrim.is-left { justify-content: flex-start; }
.aiosn-drawer-scrim.is-right { justify-content: flex-end; }
.aiosn-drawer {
  width: min(420px, 92vw); height: 100%; overflow: auto; padding: 18px 16px;
  background: var(--aios-surface-shell); border: 1px solid var(--aios-border-strong);
  box-shadow: var(--aios-shadow-surface); display: flex; flex-direction: column; gap: 14px;
  -webkit-backdrop-filter: blur(var(--aios-glass-blur)); backdrop-filter: blur(var(--aios-glass-blur));
}
.aiosn-drawer.is-left { border-radius: 0 var(--aios-shell-radius-xl) var(--aios-shell-radius-xl) 0; }
.aiosn-drawer.is-right { border-radius: var(--aios-shell-radius-xl) 0 0 var(--aios-shell-radius-xl); }
.aiosn-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.aiosn-drawer-title { margin: 0; font-family: var(--aios-font-display); font-size: 18px; }
.aiosn-drawer-subtitle { display: none; }
.aiosn-drawer-list { display: flex; flex-direction: column; gap: 8px; }
.aiosn-drawer-item {
  appearance: none; text-align: left; display: flex; flex-direction: row; align-items: center; gap: 9px;
  padding: 9px 10px; border-radius: var(--aios-shell-radius-md);
  border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); color: var(--aios-text-primary); cursor: pointer;
}
.aiosn-drawer-item:hover { border-color: var(--aios-accent-border); background: color-mix(in srgb, var(--aios-accent) 7%, var(--aios-surface-elevated)); }
.aiosn-drawer-item.is-accent { border-color: var(--aios-accent-border); background: var(--aios-accent-soft); }
.aiosn-drawer-item-icon {
  flex: 0 0 auto; width: 32px; height: 32px; border-radius: 9px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--aios-accent); background: var(--aios-accent-soft);
  border: 1px solid var(--aios-accent-border);
}
.aiosn-drawer-item.is-accent .aiosn-drawer-item-icon { background: var(--aios-surface-elevated); }
.aiosn-drawer-item-copy { display: flex; flex-direction: column; gap: 0; min-width: 0; }
.aiosn-drawer-item-title { font-size: 13px; font-weight: 660; }
.aiosn-drawer-item-desc { display: none; }

/* Desktop Chat + companion apps */
.aiosn-split-app {
  display: flex; align-items: stretch; gap: 0;
  width: 100%; max-width: 100%; height: 100%; min-height: 0; min-width: 0;
  padding: 0; overflow: hidden;
}
/* Split panes are flat on the window surface with one hairline seam between
   them: no cards-in-cards around the chat or the companion tool. */
.aiosn-split-app > .aiosn-chat-pane { flex: 0 1 45%; width: 45%; min-width: 0; border: 0; border-radius: 0; background: transparent; }
.aiosn-split-app > .aiosn-companion-pane { flex: 1 1 0; width: 0; min-width: 0; border: 0; border-radius: 0; border-left: 1px solid var(--aios-border-subtle); background: transparent; }
.aiosn-split-app.is-content-only > .aiosn-companion-pane { border-left: 0; }
.aiosn-content-scroll {
  flex: 1 1 auto; min-width: 0; min-height: 0; overflow: auto;
  padding: 18px 20px 24px; user-select: text;
  container-type: inline-size;
}
.aiosn-content-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
.aiosn-content-scroll::-webkit-scrollbar-thumb { background: var(--aios-border-strong); border-radius: 999px; border: 2px solid var(--aios-surface-elevated); }
@container (max-width: 640px) {
.aiosn-sidecar-desktop .aiosn-split-app { flex-direction: column; }
.aiosn-sidecar-desktop .aiosn-split-app > .aiosn-chat-pane,
.aiosn-sidecar-desktop .aiosn-split-app > .aiosn-companion-pane { width: 100%; flex: 1 1 auto; min-height: 0; }
.aiosn-sidecar-desktop .aiosn-split-app > .aiosn-companion-pane { border-left: 0; border-top: 1px solid var(--aios-border-subtle); }
}
@container (max-width: 560px) {
  .aiosn-content-scroll .aiosn-flow,
  .aiosn-content-scroll .aiosn-compare,
  .aiosn-content-scroll .aiosn-action-grid,
  .aiosn-content-scroll .aiosn-project-layout,
  .aiosn-content-scroll .aiosn-watchdog-checks,
  .aiosn-content-scroll .aiosn-watchdog-menu-grid,
  .aiosn-content-scroll .aiosn-intent-menu-grid { grid-template-columns: minmax(0, 1fr); }
  .aiosn-content-scroll .aiosn-app-head { flex-wrap: wrap; }
}
.aiosn-chat-pane, .aiosn-companion-pane {
  min-width: 0; max-width: 100%; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-strong);
}
.aiosn-chat-pane { background: var(--aios-surface-shell); }
.aiosn-companion-pane { background: var(--aios-surface-elevated); }
.aiosn-pane-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 9px 10px; border-bottom: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-pane-title { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 680; }
.aiosn-pane-controls { display: flex; align-items: center; gap: 6px; min-width: 0; }
.aiosn-pane-select-label { font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-select, .aiosn-input {
  min-width: 0; max-width: 180px; padding: 5px 7px; border-radius: 7px; font: inherit; font-size: 11px;
  color: var(--aios-text-primary); background: var(--aios-surface-elevated); border: 1px solid var(--aios-border-strong);
}
.aiosn-pane-note { flex: 0 0 auto; padding: 6px 10px; font-size: 10.5px; color: var(--aios-text-muted); border-top: 1px solid var(--aios-border-subtle); }
.aiosn-chat-messages { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 20px 20px 24px; display: flex; flex-direction: column; gap: 18px; }
.aiosn-chat-empty { margin: auto; max-width: 34ch; text-align: center; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-chat-row { display: flex; min-width: 0; }
.aiosn-chat-row.is-user { justify-content: flex-end; }
.aiosn-chat-row.is-assistant { flex-direction: column; align-items: stretch; }
/* Modern transcript: the assistant is plain full-width narration; only the
   user gets one soft right-aligned bubble (no borders anywhere). */
.aiosn-chat-bubble { max-width: 82%; padding: 10px 14px; border: 0; border-radius: 16px 16px 4px 16px; background: color-mix(in srgb, var(--aios-accent) 16%, var(--aios-surface-elevated)); }
.aiosn-chat-bubble.is-pending { max-width: 100%; padding: 0; border-radius: 0; background: transparent; font-size: 13px; color: var(--aios-text-muted); }
.aiosn-chat-decisions { display: flex; flex-direction: column; gap: 8px; }
.aiosn-decision-card { padding: 12px; border: 1px solid var(--aios-accent-border); border-radius: 12px; background: var(--aios-surface-elevated); }
.aiosn-decision-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 10px; margin-bottom: 6px; }
.aiosn-decision-kicker { font-size: 10px; font-weight: 750; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-accent); }
.aiosn-decision-meta { font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-decision-title { margin: 0 0 4px; font-size: 13px; line-height: 1.35; }
.aiosn-decision-question { margin: 0 0 9px; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-decision-title, .aiosn-decision-question, .aiosn-decision-option-head, .aiosn-decision-effect, .aiosn-decision-meta { min-width: 0; overflow-wrap: anywhere; }
.aiosn-decision-options { display: flex; flex-direction: column; gap: 6px; }
.aiosn-decision-option { display: flex; flex-direction: column; gap: 3px; width: 100%; padding: 8px 10px; text-align: left; font: inherit; color: var(--aios-text-primary); background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); border-radius: 9px; cursor: pointer; }
.aiosn-decision-option:hover:not(:disabled) { background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-decision-option:disabled { opacity: 0.62; cursor: wait; }
.aiosn-decision-option.is-recommended { border-color: var(--aios-accent-border); }
.aiosn-decision-option.is-selected { border-color: var(--aios-accent); background: var(--aios-accent-soft); box-shadow: 0 0 0 1px var(--aios-accent-border); }
.aiosn-decision-option-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 4px 8px; font-size: 12px; }
.aiosn-decision-badge { padding: 1px 6px; border: 1px solid var(--aios-accent-border); border-radius: 999px; font-size: 9.5px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-accent); }
.aiosn-decision-effect { font-size: 11px; line-height: 1.45; color: var(--aios-text-secondary); }
.aiosn-decision-instruction { margin-top: 7px; font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-decision-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 9px; }
.aiosn-decision-actions .aiosn-decision-instruction { margin-top: 0; }
.aiosn-decision-irreversible { margin-top: 6px; font-size: 10.5px; line-height: 1.4; color: var(--aios-text-muted); }
.aiosn-chat-decision-strip-wrap { padding: 0 12px; }
.aiosn-chat-decision-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 8px; margin: 0 0 6px; padding: 6px 9px; border: 1px solid var(--aios-accent-border); border-radius: 9px; background: var(--aios-accent-soft); font-size: 11px; line-height: 1.4; color: var(--aios-text-secondary); }
.aiosn-decision-notice, .aiosn-decision-error { padding: 8px 10px; border-radius: 9px; font-size: 11.5px; line-height: 1.45; }
.aiosn-decision-notice { color: var(--aios-text-primary); background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border); }
.aiosn-decision-error { color: var(--aios-text-primary); background: color-mix(in srgb, var(--aios-status-danger) 10%, var(--aios-surface-subtle)); border: 1px solid color-mix(in srgb, var(--aios-status-danger) 45%, var(--aios-border-strong)); }
.aiosn-chat-text { font-size: 14px; line-height: 1.62; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; color: var(--aios-text-primary); }
.aiosn-chat-row.is-user .aiosn-chat-text { line-height: 1.55; }
.aiosn-chat-row.is-assistant .aiosn-chat-text { width: 100%; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-p { margin: 0 0 12px; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-p:last-child { margin-bottom: 0; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-heading { margin: 20px 0 8px; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-heading:first-child { margin-top: 0; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-list,
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-quote,
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-table-wrap { margin: 0 0 12px; }
.aiosn-chat-row.is-assistant .aiosn-chat-text .aiosn-md-code { margin: 0 0 12px; }
.aiosn-md { white-space: normal; overflow-wrap: anywhere; }
.aiosn-md-p { margin: 0 0 6px; }
.aiosn-md-p:last-child { margin-bottom: 0; }
.aiosn-md-list { margin: 4px 0 6px; padding-left: 20px; }
.aiosn-md-list li { margin: 2px 0; }
.aiosn-md-heading { margin: 9px 0 4px; font-weight: 720; line-height: 1.35; }
.aiosn-md-heading.is-level-1 { font-size: 15px; }
.aiosn-md-heading.is-level-2 { font-size: 13.5px; }
.aiosn-md-heading.is-level-3 { font-size: 12.5px; }
.aiosn-md-heading.is-level-4 { font-size: 12px; }
.aiosn-md-inline-code { padding: 1px 4px; border-radius: 4px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.92em; }
.aiosn-md-code { margin: 6px 0; padding: 8px 10px; overflow-x: auto; border-radius: 8px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); white-space: pre; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; line-height: 1.45; }
.aiosn-md-code code { font: inherit; }
.aiosn-md-quote { margin: 6px 0; padding: 2px 0 2px 10px; border-left: 3px solid var(--aios-border-strong); color: var(--aios-text-secondary); }
.aiosn-md-link { color: var(--aios-accent); text-decoration: underline; }
.aiosn-md-file { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.92em; color: var(--aios-accent); }
.aiosn-md-hr { margin: 8px 0; border: 0; border-top: 1px solid var(--aios-border-subtle); }
.aiosn-md-table-wrap { margin: 6px 0; overflow-x: auto; }
.aiosn-md-table { border-collapse: collapse; font-size: 11.5px; }
.aiosn-md-table th, .aiosn-md-table td { padding: 4px 7px; border: 1px solid var(--aios-border-subtle); text-align: left; vertical-align: top; }
.aiosn-md-table th { background: var(--aios-surface-subtle); font-weight: 680; }
.aiosn-md-image { display: block; max-width: 100%; max-height: 360px; border-radius: 6px; margin: 6px 0; }
/* Open Chat: Trajectory, Statistics, Reasoning, Container panels render inside
   the overlay's ChatSurface (insights views); the five-view pill options menu
   lives in the overlay brand header (see .aiosn-chat-overlay-head). There is
   no in-pane tab or tabbar row. */
.aiosn-insights-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; user-select: text; }
.aiosn-insights-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
.aiosn-insights-scroll::-webkit-scrollbar-thumb { background: var(--aios-border-strong); border-radius: 999px; border: 2px solid var(--aios-surface-elevated); }
.aiosn-insights-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.aiosn-insights-title { margin: 0; font-size: 14px; font-weight: 720; color: var(--aios-text-primary); }
.aiosn-insights-note { font-size: 11px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-insights-label { font-size: 10px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-text-muted); margin-bottom: 3px; }
.aiosn-live-dot { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--aios-text-secondary); }
.aiosn-live-dot::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--aios-text-muted); }
.aiosn-live-dot.is-running { color: var(--aios-accent); }
.aiosn-live-dot.is-running::before { background: var(--aios-accent); box-shadow: 0 0 0 3px var(--aios-accent-soft); }
.aiosn-pill { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); color: var(--aios-text-secondary); font-size: 10px; line-height: 1.5; }
.aiosn-traj-card { border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 5px; }
.aiosn-traj-card.is-assistant { background: var(--aios-surface-elevated); }
.aiosn-traj-card.is-user { border-color: var(--aios-accent-border); background: var(--aios-accent-soft); }
.aiosn-traj-card.is-tool-result { border-left: 3px solid var(--aios-border-strong); }
.aiosn-traj-card.is-turn-error { border-color: #d9534f; }
.aiosn-traj-card.is-running { border-color: var(--aios-accent-border); }
.aiosn-traj-info { display: flex; flex-direction: column; gap: 2px; flex: 0 0 auto; font-size: 11px; line-height: 1.45; color: var(--aios-text-muted); font-variant-numeric: tabular-nums; }
.aiosn-traj-info-counts { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.aiosn-traj-info-trimmed { color: var(--aios-text-muted); }
.aiosn-traj-step { border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); border-radius: 10px; }
.aiosn-traj-step > summary { cursor: pointer; padding: 8px 10px; list-style-position: outside; }
.aiosn-traj-step-summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-traj-step-title { font-size: 11px; font-weight: 700; color: var(--aios-text-primary); }
.aiosn-traj-step-meta { font-size: 10px; color: var(--aios-text-muted); margin-left: auto; }
.aiosn-traj-step[open] > summary { border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-traj-step-body { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; }
.aiosn-traj-card-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-traj-badge { font-size: 10px; font-weight: 700; letter-spacing: 0.03em; text-transform: uppercase; color: var(--aios-text-secondary); }
.aiosn-traj-meta { font-size: 10px; color: var(--aios-text-muted); margin-left: auto; }
.aiosn-traj-text { font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.aiosn-traj-reasoning { border-left: 2px solid var(--aios-border-strong); padding-left: 8px; margin: 2px 0; }
.aiosn-traj-reasoning > summary { font-size: 10.5px; font-weight: 650; color: var(--aios-text-secondary); cursor: pointer; }
.aiosn-traj-reasoning[open] > summary { margin-bottom: 4px; }
.aiosn-traj-tool { border: 1px solid var(--aios-border-subtle); border-radius: 8px; padding: 6px 8px; background: var(--aios-surface-elevated); }
.aiosn-traj-tool-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 11px; }
.aiosn-traj-callid { font-size: 10px; color: var(--aios-text-muted); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
.aiosn-traj-error { font-size: 11px; color: #d9534f; }
.aiosn-traj-running-call { border: 1px dashed var(--aios-accent-border); border-radius: 8px; padding: 6px 8px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; background: var(--aios-accent-soft); font-size: 11px; }
.aiosn-stat-summary, .aiosn-stat-turn { border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); border-radius: 10px; padding: 10px; }
.aiosn-stat-turn { display: flex; flex-direction: column; gap: 8px; }
.aiosn-stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; margin-top: 6px; }
.aiosn-stat-turn-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-stat-turn-metrics, .aiosn-stat-step-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 6px 10px; }
.aiosn-stat-metric { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.aiosn-stat-metric-label { font-size: 9.5px; letter-spacing: 0.03em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-stat-metric-value { font-size: 12px; font-weight: 650; color: var(--aios-text-primary); font-variant-numeric: tabular-nums; }
.aiosn-stat-step { border-left: 2px solid var(--aios-border-subtle); padding: 3px 0 3px 9px; }
.aiosn-stat-step > summary { cursor: pointer; list-style-position: outside; }
.aiosn-stat-step-summary-line { display: inline-flex; align-items: center; gap: 6px 10px; flex-wrap: wrap; font-size: 11px; }
.aiosn-stat-step-summary-text { font-size: 10.5px; color: var(--aios-text-secondary); font-variant-numeric: tabular-nums; }
.aiosn-stat-step[open] > summary { margin-bottom: 6px; }
.aiosn-stat-step-body { display: flex; flex-direction: column; gap: 5px; }
.aiosn-stat-tools { display: flex; flex-wrap: wrap; gap: 4px; }
.aiosn-stat-calls > summary { font-size: 10.5px; font-weight: 650; color: var(--aios-text-secondary); cursor: pointer; }
.aiosn-stat-call { display: flex; justify-content: space-between; gap: 8px; font-size: 10.5px; padding: 2px 0; border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-stat-prompt, .aiosn-stat-answer { border: 1px solid var(--aios-border-subtle); border-radius: 8px; padding: 6px 8px; background: var(--aios-surface-elevated); font-size: 12px; line-height: 1.5; }
.aiosn-insight-card { border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 7px; }
.aiosn-insight-card h3 { margin: 0; font-size: 12px; font-weight: 700; }
.aiosn-insight-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-insight-actions { display: flex; gap: 8px; flex-wrap: wrap; }
/* Reasoning tab: two flat, text-first sections of the same session data,
   separated by space and one hairline — no nested cards, chips or boxes.
   1. Supervision (primary): session title + live status, live-agent metadata,
      the current thinking text, Pause and Steer.
   2. Thinking steps (secondary, collapsible): a single-step reader of the
      session's native Trajectory reasoning blocks with plain-text Summary |
      Preview | Raw tabs. One centered column; only a tall step body scrolls. */
.aiosn-reasoning-view { flex: 1 1 auto; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }
.aiosn-reasoning-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 0 0 18px; }
.aiosn-reasoning-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
.aiosn-reasoning-scroll::-webkit-scrollbar-thumb { background: var(--aios-border-strong); border-radius: 999px; border: 2px solid var(--aios-surface-shell); }
.aiosn-reasoning-column { width: 100%; max-width: 864px; margin: 0 auto; padding: 0 22px; box-sizing: border-box; display: flex; flex-direction: column; gap: 0; user-select: text; }

/* Supervision (primary): flat section on the pane surface. */
.aiosn-supervision-card { display: flex; flex-direction: column; gap: 10px; padding: 18px 0 14px; border: 0; background: transparent; }
.aiosn-supervision-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.aiosn-supervision-heading { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.aiosn-supervision-title { margin: 0; font-family: var(--aios-font-display); font-size: 19px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 700; color: var(--aios-text-primary); }
.aiosn-supervision-session { min-width: 0; font-size: 12px; line-height: 1.4; color: var(--aios-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aiosn-supervision-meta { font-size: 11.5px; line-height: 1.55; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-supervision-thinking { display: flex; flex-direction: column; gap: 4px; padding: 2px 0 0; }
.aiosn-supervision-label { font-size: 10px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-supervision-text { font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; user-select: text; color: var(--aios-text-primary); }
.aiosn-supervision-text .aiosn-md-p { margin: 0 0 8px; }
.aiosn-supervision-text .aiosn-md-p:last-child { margin-bottom: 0; }
.aiosn-supervision-answer > summary { cursor: pointer; font-size: 11.5px; font-weight: 600; color: var(--aios-text-secondary); }
.aiosn-supervision-answer > summary:hover { color: var(--aios-text-primary); }
.aiosn-supervision-answer[open] > summary { margin-bottom: 6px; }
.aiosn-supervision-controls { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.aiosn-supervision-controls .aiosn-secondary-btn {
  min-height: 30px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent;
  color: var(--aios-text-secondary); font-size: 12px; font-weight: 600;
}
.aiosn-supervision-controls .aiosn-secondary-btn:hover:not(:disabled) { background: var(--aios-surface-hover); color: var(--aios-text-primary); }
.aiosn-supervision-steer { display: flex; align-items: flex-end; gap: 8px; flex-wrap: wrap; }
.aiosn-supervision-steer .aiosn-textarea {
  flex: 1 1 220px; padding: 9px 11px; resize: vertical; border: 0; border-radius: 10px;
  background: var(--aios-surface-subtle); color: var(--aios-text-primary); font-size: 12.5px; line-height: 1.5;
}
.aiosn-supervision-steer .aiosn-textarea::placeholder { color: var(--aios-text-muted); }
.aiosn-supervision-steer .aiosn-textarea:focus { outline: none; box-shadow: 0 0 0 2px var(--aios-accent-soft); }
.aiosn-supervision-steer .aiosn-primary-btn {
  min-height: 32px; padding: 0 14px; border: 0; border-radius: 999px; background: transparent;
  color: var(--aios-accent); font-size: 12px; font-weight: 650;
}
.aiosn-supervision-steer .aiosn-primary-btn:hover:not(:disabled) { background: var(--aios-accent-soft); }
.aiosn-supervision-fallback { display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-supervision-fallback p { margin: 0; }
.aiosn-supervision-agents { display: flex; flex-wrap: wrap; gap: 6px; }

/* Thinking steps (secondary): flat section below one hairline. */
.aiosn-steps-card { display: flex; flex-direction: column; gap: 10px; padding: 14px 0 18px; border: 0; border-top: 1px solid var(--aios-border-subtle); border-radius: 0; background: transparent; }
.aiosn-steps-toggle {
  appearance: none; display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0;
  padding: 4px 0; border: 0; border-radius: 8px; background: transparent;
  color: var(--aios-text-primary); font: inherit; cursor: pointer; text-align: left;
}
.aiosn-steps-toggle:hover .aiosn-steps-toggle-title { color: var(--aios-accent); }
.aiosn-steps-toggle:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-steps-chevron { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 18px; height: 18px; color: var(--aios-text-secondary); transition: transform 140ms ease; }
.aiosn-steps-chevron.is-open { transform: rotate(90deg); }
.aiosn-steps-toggle-title { font-size: 13px; font-weight: 650; letter-spacing: 0.01em; color: var(--aios-text-primary); transition: color 120ms ease; }
.aiosn-steps-toggle .aiosn-thinking-live { margin-left: auto; }
.aiosn-steps-body { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.aiosn-thinking-live { display: inline-flex; align-items: center; gap: 7px; font-size: 11.5px; font-weight: 500; color: var(--aios-text-secondary); white-space: nowrap; }
.aiosn-thinking-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--aios-accent); box-shadow: 0 0 0 3px var(--aios-accent-soft); animation: aiosn-thinking-pulse 1.4s ease-in-out infinite; }
@keyframes aiosn-thinking-pulse { 0%, 100% { opacity: 0.35; transform: scale(0.82); } 50% { opacity: 1; transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .aiosn-thinking-dot { animation: none; } }
.aiosn-thinking-nav { display: flex; align-items: center; justify-content: center; gap: 6px; padding-top: 4px; }
.aiosn-thinking-arrow {
  appearance: none; display: grid; place-items: center; width: 32px; height: 32px; padding: 0;
  border: 0; border-radius: 999px; background: transparent;
  color: var(--aios-text-secondary); cursor: pointer; transition: background 120ms ease, color 120ms ease;
}
.aiosn-thinking-arrow:hover:not(:disabled) { color: var(--aios-text-primary); background: var(--aios-surface-hover); }
.aiosn-thinking-arrow:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-thinking-arrow:disabled { opacity: 0.3; cursor: default; }
.aiosn-thinking-counter { min-width: 48px; text-align: center; font-size: 12px; font-weight: 500; letter-spacing: 0.01em; color: var(--aios-text-secondary); font-variant-numeric: tabular-nums; }
.aiosn-thinking-progress { height: 2px; border-radius: 999px; background: var(--aios-border-subtle); overflow: hidden; }
.aiosn-thinking-progress > span { display: block; height: 100%; border-radius: inherit; background: var(--aios-accent); transition: width 160ms ease; }
.aiosn-thinking-step { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding: 2px 0 0; border: 0; border-radius: 0; background: transparent; }
.aiosn-thinking-step-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 14px; min-width: 0; }
.aiosn-thinking-step-meta { display: flex; align-items: center; gap: 10px; min-width: 0; font-size: 10.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--aios-text-muted); font-variant-numeric: tabular-nums; }
.aiosn-thinking-step-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aiosn-thinking-step-time { flex: 0 0 auto; }
.aiosn-thinking-step-tools { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; justify-content: flex-end; min-width: 0; }
.aiosn-thinking-latest {
  appearance: none; border: 0; border-radius: 6px; background: transparent; padding: 2px 6px;
  color: var(--aios-accent); font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
}
.aiosn-thinking-latest:hover { background: var(--aios-accent-soft); }
.aiosn-thinking-latest:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
/* Summary | Preview | Raw: plain text tabs with an accent underline on the active one — no segmented box. */
.aiosn-thinking-modes { display: inline-flex; align-items: center; gap: 14px; padding: 0; border: 0; border-radius: 0; background: transparent; }
.aiosn-thinking-mode {
  appearance: none; border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: transparent;
  padding: 2px 0 3px; margin-bottom: -2px;
  color: var(--aios-text-muted); font: inherit; font-size: 12px; font-weight: 600; line-height: 18px;
  cursor: pointer; white-space: nowrap; transition: color 120ms ease, border-color 120ms ease;
}
.aiosn-thinking-mode:hover { color: var(--aios-text-primary); }
.aiosn-thinking-mode:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); border-radius: 4px; }
.aiosn-thinking-mode.is-selected { color: var(--aios-text-primary); border-bottom-color: var(--aios-accent); }
.aiosn-thinking-body {
  min-width: 0; overflow-y: auto; padding: 0 4px 0 0; outline: none;
  font-size: 15px; line-height: 1.65; color: var(--aios-text-primary); overflow-wrap: anywhere;
}
.aiosn-thinking-body.is-preview, .aiosn-thinking-body.is-raw { max-height: min(52vh, 480px); }
.aiosn-thinking-body:focus-visible { box-shadow: 0 0 0 2px var(--aios-accent-soft); border-radius: 8px; }
.aiosn-thinking-body::-webkit-scrollbar { width: 8px; }
.aiosn-thinking-body::-webkit-scrollbar-thumb { background: var(--aios-border-strong); border-radius: 999px; }
.aiosn-thinking-summary { font-size: 15px; line-height: 1.65; color: var(--aios-text-primary); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.aiosn-thinking-raw {
  margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent;
  color: var(--aios-text-primary); font-family: var(--aios-font-mono); font-size: 12.5px; line-height: 1.65;
  white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2;
}
.aiosn-thinking-body .aiosn-md-p { margin: 0 0 10px; }
.aiosn-thinking-body .aiosn-md-p:last-child { margin-bottom: 0; }
.aiosn-thinking-body .aiosn-md-heading { margin: 16px 0 7px; font-weight: 700; line-height: 1.35; }
.aiosn-thinking-body .aiosn-md-heading:first-child { margin-top: 0; }
.aiosn-thinking-body .aiosn-md-heading.is-level-1 { font-size: 18px; }
.aiosn-thinking-body .aiosn-md-heading.is-level-2 { font-size: 16.5px; }
.aiosn-thinking-body .aiosn-md-heading.is-level-3 { font-size: 15.5px; }
.aiosn-thinking-body .aiosn-md-heading.is-level-4 { font-size: 15px; }
.aiosn-thinking-body .aiosn-md-list { margin: 6px 0 10px; padding-left: 22px; }
.aiosn-thinking-body .aiosn-md-list li { margin: 3px 0; }
.aiosn-thinking-body .aiosn-md-inline-code { font-size: 0.9em; }
.aiosn-thinking-body .aiosn-md-code { margin: 10px 0; padding: 10px 12px; border-radius: 10px; font-size: 12.5px; line-height: 1.6; }
.aiosn-thinking-body .aiosn-md-quote { margin: 10px 0; padding: 3px 0 3px 12px; }
.aiosn-thinking-body .aiosn-md-table { font-size: 13px; }
.aiosn-thinking-body .aiosn-md-hr { margin: 14px 0; }
.aiosn-thinking-state { padding: 8px 0 6px; text-align: left; font-size: 13px; line-height: 1.6; color: var(--aios-text-secondary); }
.aiosn-thinking-state.is-muted { color: var(--aios-text-muted); }
@media (max-width: 640px) {
  .aiosn-reasoning-column { padding: 0 14px; }
  .aiosn-supervision-card { padding: 14px 0 12px; }
  .aiosn-supervision-title { font-size: 17px; }
  .aiosn-thinking-step-head { gap: 6px 10px; }
  .aiosn-thinking-mode { font-size: 11.5px; }
}
.aiosn-container-toolbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; flex-wrap: wrap; min-height: 28px; }
.aiosn-container-nosession { margin-right: auto; font-size: 11.5px; color: var(--aios-text-secondary); }
.aiosn-container-refresh { min-height: 28px; padding: 4px 10px; font-size: 11.5px; background: transparent; border-color: transparent; color: var(--aios-text-secondary); }
.aiosn-container-refresh:hover:not(:disabled) { color: var(--aios-text-primary); background: var(--aios-surface-hover); border-color: var(--aios-border-subtle); }
.aiosn-container-rows { display: flex; flex-direction: column; gap: 4px; }
.aiosn-container-row { display: flex; align-items: baseline; gap: 8px; min-width: 0; font-size: 11.5px; line-height: 1.5; }
.aiosn-container-label { flex: 0 0 auto; min-width: 72px; font-size: 10px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-container-value { min-width: 0; overflow-wrap: anywhere; color: var(--aios-text-primary); }
.aiosn-container-code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10.5px; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-container-item { border-top: 1px solid var(--aios-border-subtle); padding-top: 8px; display: flex; flex-direction: column; gap: 5px; }
.aiosn-container-item:first-of-type { border-top: 0; padding-top: 0; }
.aiosn-container-item-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-container-item-head strong { font-size: 12px; }
.aiosn-container-item-head .aiosn-pill.is-running { color: var(--aios-accent); border-color: var(--aios-accent-border); background: var(--aios-accent-soft); }
.aiosn-container-docs { border-top: 1px solid var(--aios-border-subtle); margin-top: 4px; padding-top: 8px; display: flex; flex-direction: column; gap: 5px; }
.aiosn-container-docs-pinned { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-container-docs-form { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-container-docs-input { flex: 1 1 200px; min-width: 0; }
.aiosn-container-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.aiosn-video-app { display: flex; flex-direction: column; gap: 14px; }
.aiosn-video-form-row { display: flex; gap: 10px; flex-wrap: wrap; }
.aiosn-video-form-row label, .aiosn-video-review-form label { display: flex; flex-direction: column; gap: 4px; flex: 1 1 180px; font-size: 10px; font-weight: 650; letter-spacing: 0.03em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-video-review-form form { display: flex; flex-direction: column; gap: 8px; }
.aiosn-video-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-video-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; border-bottom: 1px solid var(--aios-border-subtle); padding: 6px 0; }
.aiosn-video-pick { flex: 1 1 220px; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 4px 6px; border: 0; background: transparent; color: var(--aios-text-primary); text-align: left; cursor: pointer; }
.aiosn-video-pick strong { font-size: 11.5px; overflow-wrap: anywhere; }
.aiosn-video-pick span { font-size: 10px; color: var(--aios-text-secondary); }
.aiosn-video-row.is-selected .aiosn-video-pick { background: var(--aios-accent-soft); border-radius: 6px; }
.aiosn-video-player { width: 100%; max-height: 420px; border-radius: 8px; background: #000; }
.aiosn-video-contact { display: block; width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--aios-border-subtle); }
.aiosn-video-frames { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.aiosn-video-frame { display: block; border: 1px solid var(--aios-border-subtle); border-radius: 6px; overflow: hidden; }
.aiosn-video-frame img { display: block; width: 100%; height: auto; }
.aiosn-video-review { border-top: 1px solid var(--aios-border-subtle); padding-top: 8px; display: flex; flex-direction: column; gap: 5px; }
.aiosn-video-review-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-video-review-head strong { font-size: 12px; }
.aiosn-watchdog-reviews { display: flex; flex-direction: column; gap: 8px; }
.aiosn-review-section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-review-section-head .aiosn-secondary-btn { min-height: 28px; padding: 0 10px; font-size: 11.5px; }
.aiosn-review-section-title { margin: 0; font-size: 12.5px; font-weight: 660; letter-spacing: 0.01em; color: var(--aios-text-primary); }
.aiosn-review-videos-title { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--aios-border-subtle); }
.aiosn-review-artifact { border: 1px solid var(--aios-border-subtle); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 7px; background: var(--aios-surface-subtle); }
.aiosn-review-artifact strong { font-size: 12px; }
.aiosn-review-blocker, .aiosn-review-reasoning, .aiosn-review-findings { display: flex; flex-direction: column; gap: 3px; font-size: 12px; line-height: 1.5; }
.aiosn-review-blocker { padding: 8px 10px; border-radius: 9px; border: 1px solid color-mix(in srgb, #f59e0b 38%, var(--aios-border-subtle)); background: color-mix(in srgb, #f59e0b 9%, transparent); }
.aiosn-review-options { display: flex; flex-direction: column; gap: 6px; }
.aiosn-review-option { border: 1px solid var(--aios-border-subtle); border-radius: 9px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; background: var(--aios-surface-shell); }
.aiosn-review-option.is-recommended { border-color: color-mix(in srgb, var(--aios-accent) 46%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-accent) 6%, var(--aios-surface-shell)); }
.aiosn-review-option-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-review-option .aiosn-primary-btn, .aiosn-review-option .aiosn-secondary-btn { align-self: flex-start; min-height: 28px; padding: 0 10px; font-size: 11.5px; }
.aiosn-review-owner-decision { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px dashed var(--aios-border-subtle); }
.aiosn-review-decision-status { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-review-decision-pill.is-accepted { color: #10b981; border-color: color-mix(in srgb, #10b981 46%, var(--aios-border-strong)); }
.aiosn-review-decision-pill.is-declined { color: #f87171; border-color: color-mix(in srgb, #f87171 46%, var(--aios-border-strong)); }
.aiosn-review-decision-pill.is-deferred { color: #fbbf24; border-color: color-mix(in srgb, #fbbf24 46%, var(--aios-border-strong)); }
.aiosn-review-comment-input { width: 100%; min-height: 46px; resize: vertical; font: inherit; font-size: 12px; padding: 7px 9px; border-radius: 9px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-shell); color: var(--aios-text-primary); }
.aiosn-review-decision-actions { margin-top: 0; }
.aiosn-review-comments { display: flex; flex-direction: column; gap: 5px; }
.aiosn-review-comment { border-left: 2px solid var(--aios-border-strong); padding-left: 8px; display: flex; flex-direction: column; gap: 2px; font-size: 12px; line-height: 1.5; }
.aiosn-review-decision-comment { font-size: 12px; line-height: 1.5; display: flex; flex-direction: column; gap: 2px; }
.aiosn-review-evidence { display: flex; flex-direction: column; gap: 2px; }
.aiosn-onboarding { position: absolute; inset: 0; z-index: 9600; display: flex; align-items: center; justify-content: center; padding: 24px; background: color-mix(in srgb, var(--aios-canvas-bg) 72%, #000); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
.aiosn-onboarding-card { width: min(460px, 100%); max-height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; padding: clamp(22px, 4vw, 34px) clamp(20px, 4vw, 34px) clamp(18px, 3vw, 26px); text-align: center; border-radius: 22px; border: 1px solid color-mix(in srgb, var(--aios-accent) 22%, var(--aios-border-strong)); background: var(--aios-surface-elevated); box-shadow: 0 32px 90px color-mix(in srgb, #000 55%, transparent); }
.aiosn-onboarding-mark { width: 56px; height: 56px; margin: 0 auto; border-radius: 16px; display: flex; align-items: center; justify-content: center; color: var(--aios-accent); background: color-mix(in srgb, var(--aios-accent) 14%, var(--aios-surface-subtle)); border: 1px solid color-mix(in srgb, var(--aios-accent) 38%, var(--aios-border-strong)); }
.aiosn-onboarding-title { margin: 0; font-family: var(--aios-font-display); font-size: clamp(21px, 5.6vw, 27px); line-height: 1.18; font-weight: 660; letter-spacing: -0.02em; color: var(--aios-text-primary); text-wrap: balance; }
.aiosn-onboarding-powered { margin: -6px 0 0; font-size: 10.5px; font-weight: 650; letter-spacing: 0.15em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-onboarding-sub { margin: 0; font-size: 13px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-onboarding-actions { display: flex; flex-direction: column; gap: 9px; margin-top: 4px; }
.aiosn-onboarding-btn { appearance: none; width: 100%; min-height: 48px; padding: 12px 16px; border-radius: 12px; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle); color: var(--aios-text-primary); font-family: var(--aios-font-sans); font-size: 13px; font-weight: 640; letter-spacing: 0.01em; cursor: pointer; transition: background .15s ease, border-color .15s ease; }
.aiosn-onboarding-btn:hover:not(:disabled) { background: var(--aios-surface-hover); border-color: color-mix(in srgb, var(--aios-accent) 45%, var(--aios-border-strong)); }
.aiosn-onboarding-btn.is-primary { background: color-mix(in srgb, var(--aios-accent) 22%, var(--aios-surface-elevated)); border-color: color-mix(in srgb, var(--aios-accent) 58%, var(--aios-border-strong)); }
.aiosn-onboarding-btn.is-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--aios-accent) 30%, var(--aios-surface-elevated)); }
.aiosn-onboarding-btn:disabled { opacity: 0.55; cursor: default; }
.aiosn-onboarding-btn.is-text { min-height: 34px; padding: 6px 10px; border: 0; background: transparent; color: var(--aios-text-muted); font-size: 11px; font-weight: 620; letter-spacing: 0.01em; }
.aiosn-onboarding-btn.is-text:hover:not(:disabled) { background: transparent; color: var(--aios-text-primary); border-color: transparent; }
.aiosn-onboarding-back { align-self: flex-start; padding: 4px 0; border: 0; background: transparent; color: var(--aios-text-muted); font-family: var(--aios-font-sans); font-size: 11.5px; font-weight: 600; cursor: pointer; }
.aiosn-onboarding-back:hover:not(:disabled) { color: var(--aios-text-primary); }
.aiosn-onboarding-form { display: flex; flex-direction: column; gap: 12px; text-align: left; }
.aiosn-onboarding-field { display: flex; flex-direction: column; gap: 6px; font-size: 10px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-onboarding-input { width: 100%; min-height: 46px; padding: 10px 14px; border-radius: 11px; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle); color: var(--aios-text-primary); font-family: var(--aios-font-sans); font-size: 15px; letter-spacing: 0; text-transform: none; outline: none; user-select: text; }
.aiosn-onboarding-input:focus { border-color: var(--aios-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--aios-accent) 22%, transparent); }
.aiosn-onboarding-input.is-code { text-align: center; font-size: 24px; letter-spacing: 0.32em; font-variant-numeric: tabular-nums; }
.aiosn-onboarding-error { text-align: left; font-size: 12px; line-height: 1.45; padding: 9px 12px; border-radius: 10px; border: 1px solid color-mix(in srgb, #e5484d 42%, var(--aios-border-strong)); background: color-mix(in srgb, #e5484d 13%, var(--aios-surface-elevated)); color: var(--aios-text-primary); }
.aiosn-onboarding-note { text-align: left; font-size: 11px; line-height: 1.5; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); color: var(--aios-text-secondary); }
.aiosn-onboarding-key { display: flex; flex-direction: column; gap: 8px; text-align: left; }
.aiosn-onboarding-api { display: flex; align-items: center; gap: 8px; padding: 9px 10px 9px 12px; border-radius: 10px; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle); }
.aiosn-onboarding-api code { flex: 1; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 1.4; color: var(--aios-text-primary); overflow-wrap: anywhere; user-select: text; text-align: left; }
.aiosn-onboarding-copy { appearance: none; flex: 0 0 auto; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-elevated); color: var(--aios-text-primary); font-family: var(--aios-font-sans); font-size: 10.5px; font-weight: 650; cursor: pointer; }
.aiosn-onboarding-footnote { margin: 2px 0 0; font-size: 10px; line-height: 1.5; color: var(--aios-text-muted); text-align: center; }
.aiosn-profile-app { display: flex; flex-direction: column; gap: 14px; }
.aiosn-profile-card { display: flex; flex-direction: column; gap: 10px; }
.aiosn-profile-identity { display: flex; align-items: center; gap: 12px; }
.aiosn-profile-avatar { width: 40px; height: 40px; flex: 0 0 auto; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 15px; color: var(--aios-accent); background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border); }
.aiosn-profile-idcopy { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.aiosn-profile-idcopy strong { font-size: 14px; overflow-wrap: anywhere; }
.aiosn-profile-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.aiosn-profile-list { display: flex; flex-direction: column; gap: 0; margin: 0; }
.aiosn-profile-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--aios-border-subtle); font-size: 12px; }
.aiosn-profile-row > :first-child { color: var(--aios-text-muted); }
.aiosn-profile-row dt { color: var(--aios-text-muted); }
.aiosn-profile-row dd { margin: 0; color: var(--aios-text-primary); text-align: right; overflow-wrap: anywhere; }
.aiosn-profile-edit { border-top: 1px solid var(--aios-border-subtle); padding-top: 8px; }
.aiosn-profile-edit summary { cursor: pointer; font-size: 11.5px; font-weight: 600; color: var(--aios-text-secondary); }
.aiosn-profile-edit form { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.aiosn-profile-edit label { display: flex; flex-direction: column; gap: 4px; font-size: 10px; font-weight: 650; letter-spacing: 0.04em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-profile-key { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 9px 10px; border-radius: 10px; border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle); }
.aiosn-profile-key code { flex: 1 1 260px; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; overflow-wrap: anywhere; user-select: text; color: var(--aios-text-primary); }
.aiosn-profile-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.aiosn-profile-reset { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 10px; border: 1px solid color-mix(in srgb, #e5484d 40%, var(--aios-border-strong)); background: color-mix(in srgb, #e5484d 10%, var(--aios-surface-elevated)); }
.aiosn-secondary-btn.is-danger { color: color-mix(in srgb, #e5484d 80%, var(--aios-text-primary)); border-color: color-mix(in srgb, #e5484d 45%, var(--aios-border-strong)); }
.aiosn-platform-accounts { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.aiosn-account-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.aiosn-account-search { flex: 1 1 240px; max-width: 380px; }
.aiosn-account-list { display: flex; flex-direction: column; gap: 10px; }
.aiosn-account-card { padding: 14px; border-radius: 14px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); }
.aiosn-account-card.is-active { border-color: var(--aios-accent-border); box-shadow: inset 3px 0 0 var(--aios-accent); }
.aiosn-account-card.is-disabled { opacity: 0.8; }
.aiosn-account-head { display: flex; align-items: center; gap: 12px; }
.aiosn-account-identity { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.aiosn-account-identity > strong { font-size: 14px; overflow-wrap: anywhere; }
.aiosn-account-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 18px; margin-top: 14px; }
.aiosn-account-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 12px; overflow-wrap: anywhere; }
.aiosn-account-label { font-size: 10px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-text-muted); }
.aiosn-account-muted { font-size: 10.5px; line-height: 1.45; color: var(--aios-text-secondary); }
.aiosn-account-value-row, .aiosn-account-key { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.aiosn-account-value-row code, .aiosn-account-key code { min-width: 0; flex: 1 1 190px; padding: 5px 7px; border-radius: 7px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; overflow-wrap: anywhere; user-select: text; }
.aiosn-account-workspace { padding: 2px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-account-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--aios-border-subtle); }
.aiosn-account-groups { display: flex; flex-direction: column; gap: 7px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--aios-border-subtle); }
.aiosn-account-group-list { display: flex; flex-direction: column; gap: 6px; }
.aiosn-membership-row { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; min-width: 0; font-size: 11.5px; }
.aiosn-membership-row > span { min-width: 90px; font-weight: 600; overflow-wrap: anywhere; }
.aiosn-membership-row .aiosn-input { width: auto; min-width: 108px; }
.aiosn-user-groups { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-user-groups h3 { margin: 0; font-size: 12.5px; }
.aiosn-group-list { display: flex; flex-direction: column; gap: 7px; }
.aiosn-group-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 10px; border-radius: 10px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); }
.aiosn-group-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; font-size: 11.5px; overflow-wrap: anywhere; }
.aiosn-group-copy .aiosn-profile-pills { align-items: center; }
.aiosn-user-create { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-user-create-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px; }
.aiosn-user-create-grid label { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 11px; color: var(--aios-text-secondary); }
.aiosn-user-create-grid .aiosn-input { width: 100%; box-sizing: border-box; }
.aiosn-web-surface-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 8px 24px 0; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--aios-accent-border); background: var(--aios-accent-soft); color: var(--aios-text-primary); font-size: 11px; line-height: 1.45; }
@media (max-width: 760px) { .aiosn-account-grid, .aiosn-user-create-grid { grid-template-columns: 1fr; } .aiosn-web-surface-banner { flex-wrap: wrap; } }
.aiosn-drawer-account { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 12px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-drawer-account-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.aiosn-drawer-account-copy strong { font-size: 12.5px; overflow-wrap: anywhere; }
.aiosn-drawer-account-copy span { font-size: 10.5px; color: var(--aios-text-muted); }
@media (max-width: 640px) {
  .aiosn-insights-scroll { padding: 9px; }
}
/* Reusable ChatComposer card: the native DSH-style composer — one rounded
   elevated card with a borderless textarea, round attach/mic/stop/send
   controls and chip selectors. Styled once here; rendered only by ChatComposer
   (footer variant and the Player Mode chat panel variant). */
.aiosn-composer-card {
  box-sizing: border-box; display: flex; flex-direction: column; gap: 8px;
  width: 100%; max-width: 760px; min-width: 0; margin: 0 auto;
  padding: 8px 0 0; border: 1px solid var(--aios-border-strong); border-radius: var(--aios-shell-radius-xl);
  background: var(--aios-surface-elevated); box-shadow: var(--aios-shadow-surface);
  -webkit-backdrop-filter: blur(var(--aios-glass-blur)); backdrop-filter: blur(var(--aios-glass-blur));
}
.aiosn-composer-input {
  box-sizing: border-box; display: block; width: 100%; min-height: 36px; max-height: 200px;
  margin: 0; padding: 4px 14px 0; border: 0; outline: none; resize: none; overflow-y: auto;
  background: transparent; color: var(--aios-text-primary); font: inherit;
  font-size: 14px; line-height: 24px; caret-color: var(--aios-accent);
}
.aiosn-composer-input::placeholder { color: var(--aios-text-muted); }
.aiosn-composer-input:focus-visible { outline: none; }
.aiosn-composer-input:disabled { color: var(--aios-text-muted); cursor: default; }
.aiosn-composer-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; min-width: 0; padding: 0 8px 8px; }
.aiosn-composer-tools, .aiosn-composer-actions { display: flex; align-items: center; gap: 8px; min-width: 0; }
.aiosn-composer-tools { flex: 1 1 auto; flex-wrap: wrap; }
.aiosn-composer-actions { flex: none; margin-left: auto; }
.aiosn-composer-circle {
  appearance: none; display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 0;
  border: 0; border-radius: 999px; background: var(--aios-surface-subtle); color: var(--aios-text-primary);
  font: inherit; cursor: pointer;
}
.aiosn-composer-circle:hover:not(:disabled) { background: var(--aios-surface-hover); }
.aiosn-composer-circle:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-composer-circle:disabled { opacity: 0.5; cursor: default; }
.aiosn-composer-send {
  appearance: none; display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 0;
  border: 0; border-radius: 999px; background: var(--aios-accent); color: var(--aios-accent-fg);
  cursor: pointer; transition: background-color 100ms ease;
}
.aiosn-composer-send:hover:not(:disabled) { background: var(--aios-accent-hover); }
.aiosn-composer-send:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent-border); }
.aiosn-composer-send:disabled { opacity: 0.4; cursor: default; }
.aiosn-composer-session { display: inline-flex; align-items: center; min-width: 0; max-width: 240px; flex: 0 1 auto; }
.aiosn-composer-session .aiosn-select {
  max-width: 100%; width: 100%; height: 28px; padding: 0 20px 0 8px; border: 0; border-radius: 8px;
  background-color: transparent; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 4px center; background-size: 12px 12px;
  color: var(--aios-text-secondary); font-size: 13px; line-height: 20px; font-weight: 500;
  white-space: nowrap; cursor: pointer; appearance: none; text-overflow: ellipsis;
}
.aiosn-composer-session .aiosn-select:hover { background-color: var(--aios-surface-hover); }
.aiosn-composer-chip {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: none;
  height: 28px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent;
  color: var(--aios-text-secondary); font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
  white-space: nowrap; cursor: pointer;
}
.aiosn-composer-chip:hover:not(:disabled) { color: var(--aios-text-primary); background: var(--aios-surface-hover); }
.aiosn-composer-chip:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
.aiosn-composer-chip:disabled { opacity: 0.5; cursor: default; }
/* ChatComposer variants: 'overlay' (bottom of the full-height Open Chat side
   overlay, filling its width), 'split' (Chat+Browser, Chat+Canvas and every
   content-split pane's card) and 'player' (the Player Mode chat panel, opaque).
   One native card; the variant only tunes margins, widths and the mic. */
.aiosn-overlay-composer-card { max-width: 100%; margin: 0; padding: 8px 0 0; }
.aiosn-overlay-composer-card .aiosn-composer-session { max-width: 186px; }
.aiosn-chat-mic { touch-action: none; transition: background 120ms ease, color 120ms ease, box-shadow 120ms ease; }
.aiosn-chat-mic.is-active { color: var(--aios-accent); background: var(--aios-accent-soft); box-shadow: 0 0 0 2px var(--aios-accent-border); }
.aiosn-split-composer-card { max-width: 100%; margin: 0; padding: 8px 0 0; }
.aiosn-split-composer-card .aiosn-composer-session { max-width: 186px; }
.aiosn-player-composer-card { width: auto; max-width: 100%; margin: 0 8px 8px; padding: 8px 0 0; }
.aiosn-composer-session .aiosn-select:disabled { opacity: 0.65; cursor: default; }
.aiosn-chat-stop { background: transparent; color: var(--aios-text-primary); }
.aiosn-chat-send.is-busy { opacity: 0.68; }
.aiosn-composer-send-spinner { animation: aiosn-composer-spin 0.8s linear infinite; }
@keyframes aiosn-composer-spin { to { transform: rotate(360deg); } }
.aiosn-textarea {
  flex: 1 1 auto; min-width: 0; padding: 8px 10px; resize: vertical; border-radius: 8px; font: inherit; font-size: 12px; line-height: 1.45;
  color: var(--aios-text-primary); background: var(--aios-surface-elevated); border: 1px solid var(--aios-border-strong);
}
.aiosn-textarea:focus, .aiosn-input:focus, .aiosn-select:focus { outline: none; border-color: var(--aios-accent); box-shadow: 0 0 0 2px var(--aios-accent-soft); }
.aiosn-browser-bar { flex: 0 0 auto; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 7px 8px; border-bottom: 1px solid var(--aios-border-subtle); }
.aiosn-browser-bar .aiosn-input { flex: 1 1 170px; min-width: 110px; max-width: none; }
.aiosn-browser-bar .aiosn-primary-btn, .aiosn-browser-bar .aiosn-secondary-btn { min-height: 30px; padding: 0 9px; font-size: 11.5px; white-space: nowrap; }
.aiosn-browser-page-title { min-width: 0; max-width: 45%; font-size: 11px; color: var(--aios-text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aiosn-browser-capture-error { flex: 0 0 auto; padding: 7px 10px; font-size: 11.5px; line-height: 1.45; color: var(--aios-text-primary); background: color-mix(in srgb, var(--aios-status-danger) 10%, var(--aios-surface-subtle)); border-bottom: 1px solid color-mix(in srgb, var(--aios-status-danger) 40%, var(--aios-border-strong)); }
.aiosn-browser-frame-wrap { position: relative; flex: 1 1 auto; min-width: 0; min-height: 0; overflow: hidden; background: var(--aios-canvas-bg); }
.aiosn-browser-frame { display: block; width: 100%; max-width: 100%; height: 100%; border: 0; background: #fff; }
.aiosn-browser-host { width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; background: #07101e; }
.aiosn-browser-host webview { display: flex; width: 100%; height: 100%; }
.aiosn-browser-error {
  position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center;
  padding: 24px; text-align: center; font-size: 12.5px; line-height: 1.5; color: var(--aios-text-primary);
  background: color-mix(in srgb, var(--aios-surface-elevated) 92%, transparent);
}
.aiosn-browser-start {
  width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 24px; text-align: center;
  background:
    radial-gradient(420px 280px at 70% 20%, var(--aios-ambient-a), transparent 70%),
    radial-gradient(380px 260px at 20% 90%, var(--aios-ambient-b), transparent 70%),
    var(--aios-canvas-bg);
}
.aiosn-browser-start-mark {
  width: 46px; height: 46px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 800; letter-spacing: -0.02em; color: #04121a; background: var(--aios-accent);
  box-shadow: 0 10px 28px color-mix(in srgb, var(--aios-accent) 34%, transparent);
}
.aiosn-browser-start-title { margin: 4px 0 0; font-family: var(--aios-font-display); font-size: 21px; line-height: 1.2; letter-spacing: -0.02em; color: var(--aios-text-primary); }
.aiosn-browser-start-body { margin: 0; max-width: 42ch; font-size: 12.5px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-browser-start-hint { margin-top: 3px; padding: 5px 11px; border-radius: 999px; font-size: 10.5px; color: var(--aios-text-secondary); border: 1px solid var(--aios-border-subtle); background: color-mix(in srgb, var(--aios-surface-elevated) 82%, transparent); }
.aiosn-chat-attachment { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; margin: 0 12px; padding: 5px 8px; border: 1px solid var(--aios-border-subtle); border-radius: 10px; background: var(--aios-surface-subtle); }
.aiosn-chat-attachment-thumb { flex: 0 0 auto; width: 46px; height: 32px; object-fit: cover; border-radius: 6px; border: 1px solid var(--aios-border-strong); background: var(--aios-canvas-bg); }
.aiosn-chat-attachment-copy { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.aiosn-chat-attachment-copy strong { font-size: 11.5px; font-weight: 660; color: var(--aios-text-primary); }
.aiosn-chat-attachment-copy span { font-size: 10.5px; color: var(--aios-text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.aiosn-tabs.is-compact { padding: 0; border: 0; gap: 3px; }
.aiosn-tabs.is-compact .aiosn-tab { padding: 4px 7px; font-size: 10.5px; }
.aiosn-canvas-body { flex: 1 1 auto; min-height: 0; display: flex; padding: 9px; }
.aiosn-canvas-editor { width: 100%; height: 100%; flex: 1 1 auto; resize: none; font-family: var(--aios-font-sans); }
.aiosn-canvas-editor.is-code, .aiosn-canvas-preview { font-family: var(--aios-font-mono); font-size: 11.5px; line-height: 1.6; }
.aiosn-canvas-preview { margin: 0; width: 100%; overflow: auto; padding: 12px; border-radius: 9px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); white-space: pre-wrap; user-select: text; }
.aiosn-project-layout { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(290px, 0.65fr); gap: 14px; align-items: start; }
.aiosn-project-list { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.aiosn-project-row { padding: 11px 12px; border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); display: flex; flex-direction: column; gap: 7px; }
.aiosn-project-row.is-selected { border-color: var(--aios-accent-border); }
.aiosn-project-goals { display: flex; flex-direction: column; gap: 8px; margin-top: 6px; }
.aiosn-project-row-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.aiosn-project-name { font-size: 12.5px; font-weight: 680; }
.aiosn-project-meta { font-size: 10.5px; color: var(--aios-text-muted); margin-top: 2px; }
.aiosn-project-stats { display: flex; flex-wrap: wrap; gap: 5px 12px; font-size: 11px; color: var(--aios-text-secondary); }
.aiosn-telemetry-card { padding: 12px; border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-strong); background: var(--aios-surface-elevated); display: flex; flex-direction: column; gap: 12px; position: sticky; top: 0; }
.aiosn-telemetry-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.aiosn-telemetry-stat { display: flex; flex-direction: column; gap: 4px; padding: 9px; border-radius: 9px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-telemetry-stat span { font-size: 10px; color: var(--aios-text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.aiosn-telemetry-stat strong { font-size: 16px; font-family: var(--aios-font-display); }
.aiosn-spark-bars { height: 72px; display: flex; align-items: flex-end; gap: 3px; padding: 6px; border-radius: 9px; background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle); }
.aiosn-spark-bar { flex: 1 1 0; min-width: 2px; border-radius: 3px 3px 0 0; background: var(--aios-accent); opacity: .8; }
.aiosn-memory-row, .aiosn-watchdog-row { padding: 11px 12px; border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); }
.aiosn-memory-excerpt { margin: 7px 0; font-size: 12px; line-height: 1.55; color: var(--aios-text-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
.aiosn-watchdog-rule { font-size: 12px; font-weight: 680; overflow-wrap: anywhere; }
.aiosn-watchdog-controls { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-stamp { font-size: 11px; color: var(--aios-text-muted); white-space: nowrap; }
.aiosn-watchdog-toggle.is-active { border-color: var(--aios-accent-border); background: var(--aios-accent-soft); color: var(--aios-text-primary); }
.aiosn-watchdog-posture {
  display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
  padding: 15px 16px; border-radius: var(--aios-shell-radius-md);
  border: 1px solid var(--aios-border-strong); background: var(--aios-surface-subtle);
}
.aiosn-watchdog-posture.is-protected { border-color: color-mix(in srgb, var(--aios-status-nominal) 46%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-nominal) 9%, var(--aios-surface-subtle)); }
.aiosn-watchdog-posture.is-attention, .aiosn-watchdog-posture.is-partial { border-color: color-mix(in srgb, var(--aios-status-warning) 48%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-warning) 9%, var(--aios-surface-subtle)); }
.aiosn-watchdog-posture.is-risk { border-color: color-mix(in srgb, var(--aios-status-danger) 54%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-danger) 11%, var(--aios-surface-subtle)); }
.aiosn-watchdog-posture-main { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.aiosn-watchdog-posture-copy { min-width: 0; }
.aiosn-watchdog-shield {
  flex: 0 0 auto; width: 42px; height: 42px; border-radius: 12px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--aios-accent); background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border);
}
.aiosn-watchdog-posture.is-attention .aiosn-watchdog-shield, .aiosn-watchdog-posture.is-partial .aiosn-watchdog-shield {
  color: var(--aios-status-warning); background: color-mix(in srgb, var(--aios-status-warning) 14%, var(--aios-surface-elevated));
  border-color: color-mix(in srgb, var(--aios-status-warning) 40%, var(--aios-border-strong));
}
.aiosn-watchdog-posture.is-risk .aiosn-watchdog-shield {
  color: var(--aios-status-danger); background: color-mix(in srgb, var(--aios-status-danger) 14%, var(--aios-surface-elevated));
  border-color: color-mix(in srgb, var(--aios-status-danger) 40%, var(--aios-border-strong));
}
.aiosn-watchdog-posture.is-protected .aiosn-watchdog-shield {
  color: var(--aios-status-nominal); background: color-mix(in srgb, var(--aios-status-nominal) 13%, var(--aios-surface-elevated));
  border-color: color-mix(in srgb, var(--aios-status-nominal) 38%, var(--aios-border-strong));
}
.aiosn-watchdog-eyebrow { display: block; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--aios-text-muted); overflow-wrap: anywhere; }
.aiosn-watchdog-posture-title { margin: 3px 0 4px; font-family: var(--aios-font-display); font-size: 21px; line-height: 1.15; letter-spacing: -0.02em; font-weight: 700; }
.aiosn-watchdog-posture-note { margin: 0; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); max-width: 64ch; }
.aiosn-watchdog-attention {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; flex-wrap: wrap;
  margin: 0 0 12px; padding: 12px 14px; border-radius: var(--aios-shell-radius-md);
  border: 1px solid color-mix(in srgb, var(--aios-status-warning) 48%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-status-warning) 8%, var(--aios-surface-subtle));
}
.aiosn-watchdog-attention.is-risk {
  border-color: color-mix(in srgb, var(--aios-status-danger) 54%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-status-danger) 9%, var(--aios-surface-subtle));
}
.aiosn-watchdog-attention-copy { min-width: 0; flex: 1 1 340px; }
.aiosn-watchdog-attention-title { display: block; font-size: 13px; line-height: 1.35; font-weight: 720; color: var(--aios-text-primary); }
.aiosn-watchdog-attention-note { margin: 4px 0 0; max-width: 72ch; font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); }
.aiosn-watchdog-attention-count { margin-top: 7px; font-size: 10.5px; font-weight: 680; color: var(--aios-text-secondary); }
.aiosn-watchdog-attention-list { display: flex; flex-direction: column; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; }
.aiosn-watchdog-attention-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 11.5px; line-height: 1.4; color: var(--aios-text-primary); overflow-wrap: anywhere; }
.aiosn-watchdog-attention-dot { flex: 0 0 auto; width: 7px; height: 7px; margin-top: 4px; border-radius: 999px; background: var(--aios-status-warning); }
.aiosn-watchdog-attention-dot.is-risk { background: var(--aios-status-danger); }
.aiosn-watchdog-attention-boundary { margin: 7px 0 0; font-size: 10.5px; line-height: 1.45; color: var(--aios-text-muted); }
.aiosn-watchdog-attention-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: wrap; }
.aiosn-watchdog-counts { display: flex; gap: 6px; flex-wrap: wrap; }
.aiosn-watchdog-count {
  display: inline-flex; align-items: baseline; gap: 4px; padding: 4px 8px; border-radius: 999px;
  font-size: 10.5px; font-weight: 650; white-space: nowrap;
  border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); color: var(--aios-text-secondary);
}
.aiosn-watchdog-count strong { font-size: 12px; color: var(--aios-text-primary); }
.aiosn-watchdog-count.is-good { border-color: color-mix(in srgb, var(--aios-status-nominal) 36%, var(--aios-border-subtle)); }
.aiosn-watchdog-count.is-attention { border-color: color-mix(in srgb, var(--aios-status-warning) 38%, var(--aios-border-subtle)); }
.aiosn-watchdog-count.is-risk { border-color: color-mix(in srgb, var(--aios-status-danger) 42%, var(--aios-border-subtle)); }
.aiosn-watchdog-section-head { display: flex; flex-direction: column; gap: 3px; }
.aiosn-watchdog-section-head .aiosn-section-note { margin: 0; }
.aiosn-watchdog-checks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.aiosn-watchdog-check {
  display: flex; align-items: flex-start; gap: 9px; padding: 11px 12px; min-width: 0;
  border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle);
}
.aiosn-watchdog-check-dot { flex: 0 0 auto; width: 8px; height: 8px; margin-top: 5px; border-radius: 50%; background: var(--aios-text-muted); }
.aiosn-watchdog-check.is-good .aiosn-watchdog-check-dot { background: var(--aios-status-nominal); }
.aiosn-watchdog-check.is-attention .aiosn-watchdog-check-dot { background: var(--aios-status-warning); }
.aiosn-watchdog-check.is-risk .aiosn-watchdog-check-dot { background: var(--aios-status-danger); box-shadow: 0 0 0 3px color-mix(in srgb, var(--aios-status-danger) 20%, transparent); }
.aiosn-watchdog-check.is-unknown .aiosn-watchdog-check-dot { background: transparent; border: 1px solid var(--aios-text-muted); }
.aiosn-watchdog-check.is-info .aiosn-watchdog-check-dot { background: var(--aios-accent); }
.aiosn-watchdog-check.is-risk { border-color: color-mix(in srgb, var(--aios-status-danger) 42%, var(--aios-border-subtle)); background: color-mix(in srgb, var(--aios-status-danger) 7%, var(--aios-surface-subtle)); }
.aiosn-watchdog-check.is-attention { border-color: color-mix(in srgb, var(--aios-status-warning) 38%, var(--aios-border-subtle)); }
.aiosn-watchdog-check-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.aiosn-watchdog-check-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-check-label { font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-text-secondary); }
.aiosn-watchdog-check-status { font-size: 10px; font-weight: 650; color: var(--aios-text-muted); }
.aiosn-watchdog-check.is-good .aiosn-watchdog-check-status { color: var(--aios-status-nominal); }
.aiosn-watchdog-check.is-attention .aiosn-watchdog-check-status { color: var(--aios-status-warning); }
.aiosn-watchdog-check.is-risk .aiosn-watchdog-check-status { color: var(--aios-status-danger); }
.aiosn-watchdog-check.is-info .aiosn-watchdog-check-status { color: var(--aios-accent); }
.aiosn-watchdog-check-value { font-size: 13px; line-height: 1.35; font-weight: 660; color: var(--aios-text-primary); overflow-wrap: anywhere; }
.aiosn-watchdog-check-detail { font-size: 11.5px; line-height: 1.48; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-watchdog-governance .aiosn-telemetry-grid { margin-top: 2px; }
.aiosn-watchdog-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.aiosn-watchdog-pill {
  display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px;
  font-size: 10.5px; font-weight: 650; white-space: nowrap;
  color: var(--aios-text-secondary); background: var(--aios-surface-subtle); border: 1px solid var(--aios-border-subtle);
}
.aiosn-watchdog-pill.is-protected { color: var(--aios-status-nominal); border-color: color-mix(in srgb, var(--aios-status-nominal) 38%, var(--aios-border-subtle)); }
.aiosn-watchdog-pill.is-attention, .aiosn-watchdog-pill.is-partial { color: var(--aios-status-warning); border-color: color-mix(in srgb, var(--aios-status-warning) 40%, var(--aios-border-subtle)); }
.aiosn-watchdog-pill.is-risk { color: var(--aios-status-danger); border-color: color-mix(in srgb, var(--aios-status-danger) 42%, var(--aios-border-subtle)); }
.aiosn-watchdog-menu, .aiosn-intent-menu { display: flex; flex-direction: column; gap: 14px; }
.aiosn-watchdog-menu-prompt, .aiosn-intent-menu-prompt { margin: 8px 0 0; font-family: var(--aios-font-display); font-size: 26px; line-height: 1.18; letter-spacing: -0.025em; font-weight: 680; color: var(--aios-text-primary); }
.aiosn-watchdog-menu-grid, .aiosn-intent-menu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.aiosn-watchdog-menu-btn, .aiosn-intent-menu-btn {
  appearance: none; display: flex; align-items: center; gap: 12px; min-height: 76px;
  padding: 16px 18px; text-align: left; color: var(--aios-text-primary);
  border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-strong);
  background: var(--aios-surface-subtle); cursor: pointer;
}
.aiosn-watchdog-menu-btn:hover, .aiosn-watchdog-menu-btn:focus-visible,
.aiosn-intent-menu-btn:hover, .aiosn-intent-menu-btn:focus-visible {
  outline: none; border-color: var(--aios-accent-border);
  background: color-mix(in srgb, var(--aios-accent) 8%, var(--aios-surface-subtle));
}
.aiosn-watchdog-menu-icon, .aiosn-intent-menu-icon {
  flex: 0 0 auto; width: 38px; height: 38px; border-radius: 10px;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--aios-accent); background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border);
}
.aiosn-watchdog-menu-title, .aiosn-intent-menu-title { flex: 1 1 auto; min-width: 0; font-family: var(--aios-font-display); font-size: 18px; font-weight: 660; letter-spacing: -0.01em; }
.aiosn-watchdog-menu-chevron, .aiosn-intent-menu-chevron { flex: 0 0 auto; font-size: 22px; line-height: 1; color: var(--aios-text-muted); }
.aiosn-watchdog-detail-head, .aiosn-intent-detail-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.aiosn-watchdog-back, .aiosn-intent-back { min-height: 30px; padding: 0 10px; font-size: 12px; }
.aiosn-watchdog-detail-title, .aiosn-intent-detail-title { margin: 0; font-family: var(--aios-font-display); font-size: 21px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 680; }
.aiosn-watchdog-vault { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-vault .aiosn-select { flex: 0 1 260px; min-width: 150px; }
.aiosn-watchdog-vault .aiosn-input { flex: 1 1 180px; min-width: 120px; }
.aiosn-watchdog-vault .aiosn-primary-btn { flex: 0 0 auto; }
.aiosn-watchdog-sweep { gap: 10px; }
.aiosn-watchdog-sweep .aiosn-note { margin: 0; }
.aiosn-watchdog-sweep-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-summary { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-headline { font-size: 12px; line-height: 1.5; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-watchdog-sweep-group { display: flex; flex-direction: column; gap: 8px; }
.aiosn-watchdog-sweep-subtitle { margin: 0; font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--aios-text-secondary); }
.aiosn-watchdog-sweep-list { display: flex; flex-direction: column; gap: 8px; }
.aiosn-watchdog-sweep-item { display: flex; flex-direction: column; gap: 5px; }
.aiosn-watchdog-sweep-tags { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-detail { overflow-wrap: anywhere; }
.aiosn-watchdog-sweep-recommendation { margin-top: 2px; }
.aiosn-watchdog-sweep-recommendation .aiosn-tag { white-space: normal; overflow-wrap: anywhere; text-align: left; line-height: 1.45; }
.aiosn-watchdog-sweep .aiosn-tag.is-delete { color: color-mix(in srgb, var(--aios-status-danger) 82%, var(--aios-text-primary)); border-color: color-mix(in srgb, var(--aios-status-danger) 40%, var(--aios-border-strong)); }
.aiosn-watchdog-sweep .aiosn-tag.is-hold { color: var(--aios-text-primary); border-color: color-mix(in srgb, var(--aios-accent) 40%, var(--aios-border-strong)); background: var(--aios-accent-soft); }
.aiosn-watchdog-sweep-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
.aiosn-watchdog-sweep-project { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.aiosn-watchdog-sweep-project-label { font-size: 10.5px; color: var(--aios-text-muted); }
.aiosn-watchdog-sweep .aiosn-select { flex: 0 1 220px; min-width: 150px; max-width: 220px; }
.aiosn-watchdog-sweep-item-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-item-actions .aiosn-primary-btn,
.aiosn-watchdog-sweep-item-actions .aiosn-secondary-btn { min-height: 30px; padding: 0 10px; font-size: 11.5px; }
.aiosn-watchdog-sweep-report { padding: 9px 11px; border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-watchdog-sweep-report > summary { cursor: pointer; font-size: 12px; font-weight: 680; color: var(--aios-text-primary); }
.aiosn-watchdog-sweep-report-text { margin: 8px 0; padding: 10px 11px; max-height: 320px; overflow: auto; border-radius: 9px; border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-elevated); color: var(--aios-text-primary); font-family: var(--aios-font-mono); font-size: 11px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.aiosn-watchdog-sweep-report-actions { display: flex; justify-content: flex-end; }
.aiosn-watchdog-sweep-hint { margin: 0; font-size: 11px; line-height: 1.5; color: var(--aios-text-muted); }
.aiosn-watchdog-sweep-manifest { display: flex; flex-direction: column; gap: 4px; }
.aiosn-watchdog-sweep-manifest .aiosn-card-head { margin-bottom: 0; }
.aiosn-watchdog-sweep-reference { font-family: var(--aios-font-mono); font-size: 10.5px; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-watchdog-sweep-confirm { display: flex; flex-direction: column; gap: 6px; flex: 1 1 260px; min-width: 0; padding: 8px 10px; border-radius: var(--aios-shell-radius-md); border: 1px solid color-mix(in srgb, var(--aios-status-danger) 42%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-danger) 8%, var(--aios-surface-subtle)); }
.aiosn-watchdog-sweep-confirm-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.aiosn-watchdog-sweep-confirm-title { font-size: 12px; font-weight: 680; color: var(--aios-text-primary); }
.aiosn-watchdog-sweep-confirm-note { font-size: 11px; line-height: 1.5; color: var(--aios-text-secondary); overflow-wrap: anywhere; }
.aiosn-watchdog-sweep-confirm-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-confirm-actions .aiosn-secondary-btn { min-height: 30px; padding: 0 10px; font-size: 11.5px; }
.aiosn-watchdog-sweep-bulk { display: flex; flex-direction: column; gap: 8px; }
.aiosn-watchdog-sweep-bulk-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-bulk-copy { display: flex; flex-direction: column; gap: 2px; flex: 1 1 240px; min-width: 0; }
.aiosn-watchdog-sweep-bulk-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-sweep-bulk-actions .aiosn-primary-btn,
.aiosn-watchdog-sweep-bulk-actions .aiosn-secondary-btn { min-height: 30px; padding: 0 10px; font-size: 11.5px; }
.aiosn-watchdog-sweep-bulk .aiosn-watchdog-sweep-confirm { flex: 0 0 auto; }
.aiosn-watchdog-sweep-confirm.is-restore { border-color: color-mix(in srgb, var(--aios-status-nominal) 42%, var(--aios-border-strong)); background: color-mix(in srgb, var(--aios-status-nominal) 8%, var(--aios-surface-subtle)); }
.aiosn-watchdog-sweep-scope { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.aiosn-watchdog-sweep-scope .aiosn-select { flex: 0 1 260px; min-width: 150px; max-width: 260px; }
.aiosn-watchdog-sweep .aiosn-tag.is-ignored { color: var(--aios-text-muted); border-style: dashed; }
.aiosn-watchdog-credential-list { display: flex; flex-direction: column; gap: 8px; }
.aiosn-watchdog-credential { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 10px 12px; border-radius: var(--aios-shell-radius-md); border: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle); }
.aiosn-watchdog-credential-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.aiosn-watchdog-credential-name { font-size: 12.5px; font-weight: 660; }
.aiosn-watchdog-credential-status { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.aiosn-watchdog-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.aiosn-watchdog-actions .aiosn-primary-btn, .aiosn-watchdog-actions .aiosn-secondary-btn { min-height: 30px; padding: 0 10px; font-size: 11.5px; }
.aiosn-watchdog-tool-list { display: flex; flex-direction: column; gap: 8px; }
.aiosn-watchdog-tool-list .aiosn-watchdog-row { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
.aiosn-watchdog-form { display: flex; flex-direction: column; gap: 8px; padding: 12px; margin-bottom: 8px; border: 1px solid var(--aios-border-subtle); border-radius: var(--aios-shell-radius-md); background: var(--aios-surface-elevated); }
.aiosn-watchdog-form-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.aiosn-watchdog-form-row .aiosn-input, .aiosn-watchdog-form-row .aiosn-select { flex: 1 1 180px; min-width: 120px; }
.aiosn-watchdog-form-note { margin: 0; font-size: 11.5px; color: var(--aios-text-secondary); }
.aiosn-permission-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 4px 8px; max-height: 300px; overflow: auto; padding: 8px; margin-bottom: 8px; border: 1px solid var(--aios-border-subtle); border-radius: var(--aios-shell-radius-md); background: var(--aios-surface-elevated); }
.aiosn-permission-check { display: flex; align-items: center; gap: 7px; min-height: 28px; padding: 2px 6px; border-radius: 8px; font-size: 12px; cursor: pointer; }
.aiosn-permission-check:hover { background: color-mix(in srgb, var(--aios-accent) 8%, transparent); }
.aiosn-permission-check input { accent-color: var(--aios-accent); }
.aiosn-spec-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.aiosn-spec-download { min-height: 29px; padding: 0 10px; font-size: 11.5px; }
.aiosn-spec-doc { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.aiosn-spec-title { margin: 0; font-family: var(--aios-font-display); font-size: 20px; line-height: 1.25; letter-spacing: -0.015em; font-weight: 680; }
.aiosn-spec-heading { margin: 5px 0 0; font-family: var(--aios-font-display); font-size: 16px; line-height: 1.3; letter-spacing: -0.01em; font-weight: 670; }
.aiosn-spec-subheading { margin: 4px 0 0; font-size: 13px; line-height: 1.35; font-weight: 680; }
.aiosn-spec-doc p { margin: 0; font-size: 12.5px; line-height: 1.56; color: var(--aios-text-secondary); }
.aiosn-spec-rule { width: 100%; margin: 2px 0; border: 0; border-top: 1px solid var(--aios-border-subtle); }
.aiosn-spec-list { display: flex; flex-direction: column; gap: 6px; }
.aiosn-spec-list-item { display: flex; align-items: flex-start; gap: 8px; font-size: 12.5px; line-height: 1.52; color: var(--aios-text-secondary); }
.aiosn-spec-list-item.is-nested { margin-left: 16px; }
.aiosn-spec-list-item.is-continuation { margin-left: 24px; color: var(--aios-text-muted); }
.aiosn-spec-list-mark { flex: 0 0 20px; text-align: right; font-family: var(--aios-font-mono); font-size: 11px; line-height: 1.7; color: var(--aios-accent); }
.aiosn-spec-list-copy { flex: 1 1 auto; min-width: 0; }
.aiosn-spec-doc .aiosn-code-inline { vertical-align: baseline; padding: 1px 5px; font-size: 10.5px; }
.aiosn-snippet.is-spec { max-height: 360px; }
.aiosn-spec-sample-list { display: flex; flex-wrap: wrap; gap: 6px; }
.aiosn-spec-sample-list .aiosn-secondary-btn { min-height: 29px; padding: 0 10px; font-size: 11.5px; }
.aiosn-spec-manifest-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aiosn-spec-manifest-name { font-family: var(--aios-font-mono); font-size: 11.5px; color: var(--aios-text-secondary); }
.aiosn-spec-json-input { width: 100%; min-height: 280px; font-family: var(--aios-font-mono); font-size: 11.5px; line-height: 1.5; white-space: pre; resize: vertical; }

@media (max-width: 860px) {
  .aiosn-welcome { display: none; }
  .aiosn-icons { grid-template-columns: repeat(2, 96px); left: 12px; }
  .aiosn-pill.is-secondary { display: none; }
}
@media (max-width: 1100px) {
  .aiosn-overlay-shell { width: 100%; }
}
@media (max-width: 720px) {
  .aiosn-window,
  .aiosn-window.is-maximized {
    top: 10px !important; left: 10px !important; right: 10px !important; bottom: 62px !important;
    width: auto !important; height: auto !important; min-width: 0; border-radius: 12px;
  }
  .aiosn-window-head { cursor: default; }
  .aiosn-dock-label { display: none; }
  .aiosn-dock-app { width: 34px; padding: 0; justify-content: center; }
  .aiosn-grid.is-two,
  .aiosn-grid.is-three,
  .aiosn-flow,
  .aiosn-compare,
  .aiosn-action-grid,
  .aiosn-facts,
  .aiosn-desktop-grid,
  .aiosn-agent-grid,
  .aiosn-choice-grid,
  .aiosn-choice-grid.is-presets { grid-template-columns: minmax(0, 1fr); }
  .aiosn-service-row { flex-direction: column; gap: 5px; }
  .aiosn-service-row .aiosn-code-inline { max-width: 100%; }
  .aiosn-split-app, .aiosn-project-layout { grid-template-columns: minmax(0, 1fr); }
  .aiosn-split-app { flex-direction: column; }
  .aiosn-split-app > .aiosn-chat-pane, .aiosn-split-app > .aiosn-companion-pane { width: 100%; flex: 1 1 0; }
  .aiosn-split-app > .aiosn-companion-pane { border-left: 0; border-top: 1px solid var(--aios-border-subtle); }
}
/* Slim footer: the centered Chat launcher pill keeps its column; the empty
   spacer hides and the launcher moves left only on narrow viewports so the
   right group (theme, Menu, user chip) never wraps or overlaps. */
@media (max-width: 720px) {
  .aiosn-shell-footer { grid-template-columns: minmax(0, 1fr) auto; gap: 10px; padding: 10px 14px; min-height: 68px; }
  .aiosn-footer-spacer { display: none; }
  .aiosn-footer-center { justify-content: flex-start; }
}
/* Dock voice chat on the left; apps fill the full-canvas desktop above the
   footer. Player Mode and the sidecar desktop always keep their top bar so
   Close, Expand and the Developer/Player switch stay reachable. */
.aiosn-root[data-aiosn-workmode='developer'][data-aiosn-app]:not([data-aiosn-app='none']):not([data-aiosn-sidecar='true']) .aiosn-topbar,
.aiosn-root[data-aiosn-workmode='developer'][data-aiosn-app]:not([data-aiosn-app='none']):not([data-aiosn-sidecar='true']) .aiosn-vdesk-bar { display: none; }
.aiosn-window.is-maximized {
  top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important;
  width: auto !important; height: auto !important; min-width: 0; min-height: 0;
  border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
}
/* Open Chat is the full-height side overlay docked inside the desktop stage,
   left or right per the persisted aios.chat-overlay.side.v1 page preference.
   Both sides are supported: --aiosn-chat-overlay-w is the overlay width, and
   the [data-aiosn-chat-overlay] root attributes drive content insets so the
   overlay never covers the main content (maximized windows, home icons, orb,
   overview, player/app content). --aiosn-voice-w is the Voice chat panel
   width; when the Voice panel is open on the same (left) side, the overlay
   stacks beside it instead of overlapping. */
.aiosn-root {
  --aiosn-voice-w: 390px;
  --aiosn-chat-overlay-w: clamp(360px, 36vw, 480px);
  --aiosn-voice-inset: 0px;
  --aiosn-overlay-inset-left: 0px;
  --aiosn-overlay-inset-right: 0px;
  --aiosn-inset-left: calc(var(--aiosn-voice-inset) + var(--aiosn-overlay-inset-left));
  --aiosn-inset-right: var(--aiosn-overlay-inset-right);
}
.aiosn-root[data-aiosn-voice-panel='open'] { --aiosn-voice-inset: var(--aiosn-voice-w); }
.aiosn-root[data-aiosn-chat-overlay='left'] { --aiosn-overlay-inset-left: var(--aiosn-chat-overlay-w); }
.aiosn-root[data-aiosn-chat-overlay='right'] { --aiosn-overlay-inset-right: var(--aiosn-chat-overlay-w); }
.aiosn-chat-overlay {
  position: absolute; top: 0; bottom: 0; z-index: 8500;
  width: var(--aiosn-chat-overlay-w, clamp(360px, 36vw, 480px)); max-width: 100%; min-width: 0;
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--aios-surface-shell);
  color: var(--aios-text-primary);
}
.aiosn-chat-overlay.is-right {
  right: 0; border-left: 1px solid var(--aios-border-strong);
  box-shadow: -16px 0 40px color-mix(in srgb, var(--aios-text-primary) 16%, transparent);
}
.aiosn-chat-overlay.is-left {
  left: 0; border-right: 1px solid var(--aios-border-strong);
  box-shadow: 16px 0 40px color-mix(in srgb, var(--aios-text-primary) 16%, transparent);
}
.aiosn-root[data-aiosn-chat-overlay-stacked='true'] .aiosn-chat-overlay.is-left {
  left: var(--aiosn-voice-inset, 0px);
  width: min(var(--aiosn-chat-overlay-w), calc(100% - var(--aiosn-voice-inset, 0px)));
}
/* Open Chat brand header: a rich accent-tinted bar matched to the gradient
   OpenChatIcon badge. Title + dock-side toggle + close on the first row, the
   five view pills in one rounded pill container on the second row. */
.aiosn-chat-overlay-head {
  position: relative; flex: 0 0 auto; display: flex; flex-direction: column; gap: 8px;
  box-sizing: border-box; padding: 8px 10px 10px;
  background:
    radial-gradient(130% 190% at 0% 0%, color-mix(in srgb, var(--aios-accent, #10b981) 48%, transparent), transparent 62%),
    linear-gradient(104deg, #0a3a3c 0%, #0c5754 36%, #15336d 74%, #2a2f88 100%);
  border-bottom: 1px solid color-mix(in srgb, var(--aios-accent, #10b981) 36%, rgba(255, 255, 255, 0.18));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 10px 26px -16px rgba(3, 12, 24, 0.6);
  color: #f4fffd;
}
.aiosn-chat-overlay-head::before {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(80% 140% at 86% -20%, rgba(255, 248, 220, 0.2), transparent 62%);
}
.aiosn-chat-overlay-bar { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
.aiosn-chat-overlay-title {
  display: inline-flex; align-items: center; gap: 10px; min-width: 0; color: #f6fffd;
  font-family: var(--aios-font-display); font-size: 15.5px; font-weight: 690; letter-spacing: -0.01em;
  text-shadow: 0 1px 1px rgba(2, 10, 20, 0.35);
}
.aiosn-chat-overlay-icon {
  display: inline-flex; align-items: center; justify-content: center; flex: none; color: #eafff9; border-radius: 7px;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.22), 0 8px 18px -8px rgba(2, 10, 20, 0.65);
}
.aiosn-chat-overlay-controls { flex: 0 0 auto; display: flex; align-items: center; gap: 4px; }
.aiosn-chat-overlay-head .aiosn-winbtn {
  width: 32px; height: 32px; border-radius: 999px; padding: 0;
  background: transparent; border: 0; color: #f2fffd;
  transition: background 120ms ease, color 120ms ease, transform 120ms ease;
}
.aiosn-chat-overlay-head .aiosn-winbtn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.18); color: #ffffff; }
.aiosn-chat-overlay-head .aiosn-winbtn:active:not(:disabled) { background: rgba(255, 255, 255, 0.26); transform: scale(0.95); }
.aiosn-chat-overlay-head .aiosn-winbtn:focus-visible {
  outline: none; box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px color-mix(in srgb, var(--aios-accent, #10b981) 70%, transparent);
}
.aiosn-chat-overlay-head .aiosn-chat-overlay-side { font-size: 15px; line-height: 1; }
.aiosn-openchat-options { position: relative; z-index: 1; display: flex; align-items: center; min-width: 0; }
.aiosn-chat-overlay-head .aiosn-chat-tabs {
  flex: 0 1 auto; min-width: 0; max-width: 100%; display: inline-flex; align-items: center; gap: 2px;
  padding: 3px; border-radius: 999px;
  background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.22);
  overflow-x: auto; overflow-y: hidden; scrollbar-width: none;
}
.aiosn-chat-overlay-head .aiosn-chat-tabs::-webkit-scrollbar { height: 0; }
.aiosn-chat-overlay-head .aiosn-chat-tab {
  appearance: none; flex: 0 0 auto; border: 0; border-radius: 999px; background: transparent;
  color: rgba(246, 255, 253, 0.82); font: inherit; font-size: 12px; font-weight: 600; line-height: 18px;
  padding: 6px 11px; cursor: pointer; white-space: nowrap;
  transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.aiosn-chat-overlay-head .aiosn-chat-tab:hover:not(.is-active) { color: #ffffff; background: rgba(255, 255, 255, 0.14); }
.aiosn-chat-overlay-head .aiosn-chat-tab.is-active {
  color: var(--aios-accent-fg);
  background: linear-gradient(135deg, color-mix(in srgb, var(--aios-accent) 80%, #ffffff) 0%, var(--aios-accent) 48%, color-mix(in srgb, var(--aios-accent) 72%, #0f766e) 100%);
  box-shadow: 0 6px 18px -8px color-mix(in srgb, var(--aios-accent) 78%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.28);
}
.aiosn-chat-overlay-head .aiosn-chat-tab:focus-visible {
  outline: none; box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px color-mix(in srgb, var(--aios-accent, #10b981) 70%, transparent);
}
.aiosn-chat-overlay-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.aiosn-chat-overlay-body > .aiosn-chat-pane {
  flex: 1 1 auto; min-height: 0; width: 100%; border: 0; border-radius: 0;
  background: var(--aios-surface-shell);
}
/* Chat view inside the overlay: the transcript scrolls and the big ChatComposer
   is pinned at the bottom of the overlay (not centered in the footer). */
.aiosn-chat-overlay-body .aiosn-chat-pane.is-overlay .aiosn-chat-messages {
  padding: 18px 18px 12px;
  scroll-padding-block: 18px 12px;
  overscroll-behavior: contain;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 6px), transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 6px), transparent 100%);
}
.aiosn-chat-overlay-body .aiosn-chat-pane.is-overlay .aiosn-composer-card {
  flex: 0 0 auto; width: auto; margin: 0 10px 10px;
  background: var(--aios-surface-elevated);
  box-shadow: var(--aios-shadow-surface);
}
/* Content shift: when the overlay is open, the main desktop/app content is
   inset by the overlay width (and by the Voice panel when open) so nothing
   important is covered. Left dock shifts windows/icons/orb/overview right;
   right dock shifts them left; maximized windows follow both insets. */
.aiosn-window.is-maximized {
  left: var(--aiosn-inset-left, 0px) !important;
  right: var(--aiosn-inset-right, 0px) !important;
}
.aiosn-icons { left: calc(18px + var(--aiosn-inset-left, 0px)); }
.aiosn-orb-home {
  left: calc(50% + (var(--aiosn-inset-left, 0px) - var(--aiosn-inset-right, 0px)) / 2);
  width: min(520px, calc(100% - 280px - var(--aiosn-inset-left, 0px) - var(--aiosn-inset-right, 0px)));
}
.aiosn-root .aiosn-overview { left: var(--aiosn-inset-left, 0px); right: var(--aiosn-inset-right, 0px); }
.aiosn-root[data-aiosn-chat-overlay='left'] .aiosn-voice-restore { left: calc(10px + var(--aiosn-chat-overlay-w)); }
@media (max-width: 900px) {
  .aiosn-root { --aiosn-voice-w: min(340px, 100%); }
  .aiosn-root[data-aiosn-voice-panel='open'] .aiosn-icons { display: none; }
}
@media (max-width: 640px) {
  .aiosn-root { --aiosn-chat-overlay-w: min(100%, 380px); }
  .aiosn-chat-overlay-head { padding: 8px 8px 10px; }
  .aiosn-chat-overlay-head .aiosn-chat-tab { padding: 6px 9px; font-size: 11.5px; }
}
@container (max-width: 900px) {
  .aiosn-sidecar-desktop .aiosn-root { --aiosn-chat-overlay-w: min(56%, 380px); --aiosn-voice-w: min(340px, 100%); }
}
@container (max-width: 560px) {
  .aiosn-sidecar-desktop .aiosn-root { --aiosn-chat-overlay-w: min(88%, 360px); }
  .aiosn-sidecar-desktop .aiosn-chat-overlay-head .aiosn-chat-tab { padding: 6px 9px; font-size: 11.5px; }
}

.aiosn-voice-panel {
  position: absolute; top: 0; left: 0; bottom: 0; width: var(--aiosn-voice-w, 390px); max-width: 100%; z-index: 9000;
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--aios-surface-shell); border-right: 1px solid var(--aios-border-strong);
  box-shadow: 16px 0 40px color-mix(in srgb, var(--aios-text-primary) 16%, transparent);
}
.aiosn-voice-panel-head {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 10px 12px; border-bottom: 1px solid var(--aios-border-subtle); background: var(--aios-surface-subtle);
}
.aiosn-voice-panel-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: wrap; }
.aiosn-voice-panel-actions .aiosn-secondary-btn { min-height: 28px; padding: 4px 8px; font-size: 11px; }
.aiosn-voice-panel-title { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-family: var(--aios-font-display); font-size: 14px; font-weight: 700; color: var(--aios-text-primary); }
.aiosn-voice-panel-title svg { color: var(--aios-accent); }
.aiosn-voice-panel-body { flex: 1 1 auto; min-height: 0; display: flex; }
.aiosn-voice-panel .aiosn-chat-pane {
  flex: 1 1 auto; width: 100%; min-width: 0; border: 0; border-radius: 0; background: var(--aios-surface-shell);
}
.aiosn-voice-panel .aiosn-pane-head.is-compact { flex-wrap: nowrap; padding: 8px; gap: 8px; background: var(--aios-surface-shell); }
.aiosn-voice-panel .aiosn-voice-select { flex: 1 1 auto; width: 100%; max-width: none; min-width: 0; height: 30px; font-size: 12px; background: var(--aios-surface-elevated); }
.aiosn-voice-panel .aiosn-pane-head.is-compact .aiosn-pane-controls { gap: 2px; flex: 0 0 auto; }
.aiosn-voice-panel .aiosn-chat-pane.is-compact .aiosn-chat-messages {
  padding: 14px 12px 10px; gap: 10px;
  scroll-padding-block: 14px 10px;
  overscroll-behavior: contain;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 6px), transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 6px), transparent 100%);
}
.aiosn-voice-panel .aiosn-chat-pane.is-compact .aiosn-chat-bubble { max-width: 94%; border-radius: 12px; padding: 8px 11px; background: var(--aios-surface-elevated); }
.aiosn-voice-panel .aiosn-chat-pane.is-compact .aiosn-chat-row.is-user .aiosn-chat-bubble { background: color-mix(in srgb, var(--aios-accent) 16%, var(--aios-surface-elevated)); border-radius: 12px 12px 4px 12px; }
.aiosn-voice-panel .aiosn-chat-pane.is-compact .aiosn-chat-text { font-size: 11.5px; line-height: 1.45; }
.aiosn-voice-stage {
  flex: 1 1 auto; min-height: 0; position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden;
  background:
    radial-gradient(320px 260px at 25% 10%, var(--aios-ambient-a), transparent 68%),
    radial-gradient(300px 240px at 90% 95%, var(--aios-ambient-b), transparent 68%),
    var(--aios-canvas-bg);
}
.aiosn-voice-stage-ring {
  position: absolute; width: 118px; height: 118px; border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--aios-accent) 50%, transparent);
  animation: aiosn-orb-spin 18s linear infinite;
}
.aiosn-voice-stage-core {
  position: relative; width: 72px; height: 72px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--aios-accent-fg); background: var(--aios-accent);
  box-shadow: 0 0 38px color-mix(in srgb, var(--aios-accent) 50%, transparent);
}
.aiosn-voice-stage.is-active .aiosn-voice-stage-core { animation: aiosn-orb-pulse 1s ease-in-out infinite alternate; }
.aiosn-voice-restore {
  position: absolute; left: 10px; top: 50%; transform: translateY(-50%); z-index: 9000;
  width: 42px; height: 42px; padding: 0; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--aios-accent-border); background: var(--aios-surface-shell);
  color: var(--aios-accent); cursor: pointer; box-shadow: var(--aios-shadow-surface);
}
.aiosn-voice-restore:hover { background: var(--aios-surface-subtle); }
.aiosn-voice-restore:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--aios-accent); }
/* Voice panel inset rules are expressed with the --aiosn-inset-left/right
   custom properties defined next to the Open Chat overlay CSS: the panel
   contributes --aiosn-voice-w when open, the overlay contributes its width on
   the docked side, and maximized windows / icons / orb / overview follow. */
@media (prefers-reduced-motion: reduce) {
  .aiosn-root *,
  .aiosn-root *::before,
  .aiosn-root *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
}

/* Work modes. Developer Mode keeps the full desktop; Player Mode is a clean,
   game-first stage: the player game with its own chat on the left. */
.aiosn-workmode-switch {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px;
  border-radius: 999px; border: 1px solid var(--aios-border-subtle);
  background: var(--aios-surface-subtle);
}
.aiosn-workmode-btn {
  appearance: none; border: 1px solid transparent; background: transparent;
  color: var(--aios-text-secondary); font-size: 11px; font-weight: 650;
  letter-spacing: 0.01em; line-height: 1; padding: 6px 11px; border-radius: 999px;
  cursor: pointer; white-space: nowrap;
}
.aiosn-workmode-btn:hover { color: var(--aios-text-primary); }
.aiosn-workmode-btn.is-selected {
  color: var(--aios-text-primary);
  background: color-mix(in srgb, var(--aios-accent) 20%, var(--aios-surface-elevated));
  border-color: color-mix(in srgb, var(--aios-accent) 48%, var(--aios-border-strong));
}
.aiosn-workmode-btn:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-root[data-aiosn-workmode='player'] .aiosn-topbar {
  border-bottom-color: color-mix(in srgb, var(--aios-accent) 32%, var(--aios-border-subtle));
}
.aiosn-stage.aiosn-player-stage { display: flex; padding: 10px 12px 12px; }
.aiosn-stage.aiosn-player-stage::before { display: none; }
/* Player Mode is surface-first: the game is the full base and the game chat
   floats over it as a dismissible overlay with a clear Hide chat button. */
.aiosn-player-surface {
  position: relative; flex: 1 1 auto; min-width: 0; min-height: 0; display: flex;
}
.aiosn-player-game {
  position: absolute; inset: 0; min-width: 0; min-height: 0; display: flex; flex-direction: column;
  overflow: hidden; border: 1px solid var(--aios-border-subtle); border-radius: 14px;
  background: #0a0e13; box-shadow: var(--aios-shadow-surface);
}
.aiosn-player-game > * { flex: 1 1 auto; min-height: 0; }
.aiosn-player-chat {
  position: absolute; z-index: 4; left: auto; right: 0; top: 0; bottom: 0;
  width: min(380px, 48%); min-width: 0; min-height: 0;
  display: flex; flex-direction: column; overflow: hidden;
  border: 0; border-left: 1px solid var(--aios-border-strong, rgba(160, 175, 200, 0.28));
  border-radius: 0;
  background: #0c141f;
  box-shadow: -12px 0 36px rgba(0, 0, 0, 0.42);
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat { background: #eef2f7; }
.aiosn-player-chat-head {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 9px 8px 12px; border-bottom: 1px solid var(--aios-border-subtle);
  background: #101a28;
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat-head { background: #e4eaf2; }
.aiosn-player-chat-title {
  display: inline-flex; align-items: center; gap: 7px; min-width: 0;
  font-size: 11.5px; font-weight: 700; letter-spacing: 0.02em; color: var(--aios-text-primary);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.aiosn-player-chat-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--aios-accent); box-shadow: 0 0 8px var(--aios-accent); }
.aiosn-player-chat-hide {
  appearance: none; flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border-radius: 999px; cursor: pointer; white-space: nowrap;
  border: 1px solid var(--aios-border-subtle); background: transparent;
  color: var(--aios-text-secondary); font-size: 11px; font-weight: 650;
}
.aiosn-player-chat-hide:hover { color: var(--aios-text-primary); border-color: var(--aios-border-strong); background: var(--aios-surface-subtle); }
.aiosn-player-chat-hide:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-player-chat-hide span:first-child { font-size: 18px; line-height: 1; }
.aiosn-player-chat-body { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.aiosn-player-chat-body > .aiosn-chat-pane { flex: 1 1 auto; min-height: 0; height: auto; border: 0; border-radius: 0; background: transparent; }
/* The overlay must stay readable over the game: no glass/translucency on the
   panel or the composer inside it. */
.aiosn-player-chat .aiosn-composer-card {
  background: #121d2c; -webkit-backdrop-filter: none; backdrop-filter: none;
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat .aiosn-composer-card { background: #ffffff; }
.aiosn-player-chat .aiosn-chat-bubble { background: #182536; }
.aiosn-player-chat .aiosn-chat-row.is-user .aiosn-chat-bubble { background: #23364f; }
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat .aiosn-chat-bubble { background: #ffffff; }
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat .aiosn-chat-row.is-user .aiosn-chat-bubble { background: #e2e9f4; }
.aiosn-player-chat .aiosn-chat-bubble.is-pending { background: transparent; padding: 0; border-radius: 0; }
.aiosn-composer-mic-state { font-size: 11px; color: var(--aios-text-secondary); white-space: nowrap; padding-right: 4px; }
.aiosn-composer-circle.is-recording,
.aiosn-composer-circle.is-recording:hover:not(:disabled) {
  background: #d94a4a; color: #ffffff; box-shadow: 0 0 0 4px rgba(217, 74, 74, 0.22);
}
.aiosn-player-chat-show {
  position: absolute; z-index: 5; left: 0; top: 50%; transform: translateY(-50%); appearance: none;
  display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px 0 10px;
  border: 1px solid var(--aios-border-strong, rgba(160, 175, 200, 0.28)); border-left: 0;
  border-radius: 0 12px 12px 0; cursor: pointer;
  color: var(--aios-text-primary); font-size: 12px; font-weight: 700;
  background: var(--aios-surface-elevated);
  box-shadow: 8px 0 24px rgba(0, 0, 0, 0.4);
}
.aiosn-player-chat-show:hover { border-color: var(--aios-accent); }
.aiosn-player-chat-show:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-player-empty {
  flex: 1 1 auto; margin: auto; max-width: 540px; padding: 30px 32px;
  text-align: center; border: 1px solid var(--aios-border-subtle);
  border-radius: 16px; background: var(--aios-surface-elevated);
  box-shadow: var(--aios-shadow-surface);
}
.aiosn-player-empty h2 { margin: 0 0 8px; font-size: 20px; font-weight: 700; }
.aiosn-player-empty p { margin: 0; font-size: 13px; line-height: 1.55; color: var(--aios-text-secondary); }
.aiosn-player-empty .aiosn-workmode-switch { margin-top: 18px; }
.aiosn-player-chat-wait {
  flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 28px; text-align: center; color: var(--aios-text-secondary);
  font-size: 13px; line-height: 1.5;
}
.aiosn-player-chat-wait strong { font-size: 13px; font-weight: 650; color: var(--aios-text-primary); }
.aiosn-player-chat-spinner {
  width: 22px; height: 22px; border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--aios-accent) 28%, transparent);
  border-top-color: var(--aios-accent);
  animation: aiosn-player-spin 0.9s linear infinite;
}
@keyframes aiosn-player-spin { to { transform: rotate(360deg); } }
.aiosn-player-close {
  appearance: none; display: inline-flex; align-items: center; gap: 5px;
  height: 24px; padding: 0 10px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--aios-border-subtle); background: transparent;
  color: var(--aios-text-secondary); font-size: 11px; font-weight: 650; white-space: nowrap;
}
.aiosn-player-close:hover { color: var(--aios-text-primary); border-color: var(--aios-border-strong); background: var(--aios-surface-subtle); }
.aiosn-player-close:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-player-close span:first-child { font-size: 14px; line-height: 1; }
/* AI OS Desktop inside the right Sidebar (sidecar): same Desktop component,
   compact container, main conversation untouched. Expand selects the main
   panel and closes this tab. */
.aiosn-sidecar-desktop {
  position: relative; flex: 1 1 auto; width: 100%; height: 100%; min-width: 0; min-height: 0;
  overflow: hidden; container-type: inline-size; background: var(--aios-canvas-bg);
}
.aiosn-sidecar-fill { position: absolute; inset: 0; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.aiosn-sidecar-fill > .aiosn-root { flex: 1 1 auto; min-height: 0; height: auto; width: 100%; }
.aiosn-sidecar-expand { display: inline-flex; align-items: center; gap: 4px; }
@container (max-width: 900px) {
  .aiosn-sidecar-desktop .aiosn-topbar { flex-wrap: wrap; row-gap: 4px; padding-top: 4px; padding-bottom: 4px; }
  .aiosn-sidecar-desktop .aiosn-player-chat { width: min(340px, 56%); }
  .aiosn-sidecar-desktop .aiosn-icon { padding-left: 2px; padding-right: 2px; }
  .aiosn-sidecar-desktop .aiosn-brand-name { max-width: 140px; }
}
@container (max-width: 560px) {
  .aiosn-sidecar-desktop .aiosn-icons { grid-template-columns: repeat(2, 88px); left: 8px; }
  .aiosn-sidecar-desktop .aiosn-brand-name { display: none; }
  .aiosn-sidecar-desktop .aiosn-player-chat { inset: 0; width: 100%; height: 100%; border-radius: 0; }
  .aiosn-sidecar-desktop .aiosn-workmode-btn { padding: 5px 8px; font-size: 10px; }
}
@media (max-width: 980px) {
  .aiosn-player-chat { width: min(360px, 60%); }
}
/* Mobile: the chat overlay is 100% width and height of the game surface. */
@media (max-width: 640px) {
  .aiosn-player-chat { inset: 0; width: 100%; height: 100%; border-radius: 0; }
}
@media (max-width: 620px) {
  .aiosn-workmode-btn { padding: 5px 8px; font-size: 10px; }
  .aiosn-topbar { padding-left: 8px; padding-right: 8px; }
}
/* Game-first Player Mode. The stage is the game edge-to-edge; the top bar keeps
   only the game title, a user menu, Play/Learn/Build, Chat, Share and a compact
   options/close control. Chat is a one-click overlay card, never on by default. */
.aiosn-root[data-aiosn-workmode='player'] { background: #070b11; }
.aiosn-root[data-aiosn-workmode='player'] .aiosn-topbar.aiosn-player-topbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 7px 12px;
  background: #0a0f1a;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  position: relative;
  z-index: 30;
}
.aiosn-root[data-aiosn-mode='light'][data-aiosn-workmode='player'] .aiosn-topbar.aiosn-player-topbar { background: #f6f8fc; border-bottom-color: rgba(20, 35, 60, 0.12); }
.aiosn-player-left, .aiosn-player-right { display: flex; align-items: center; gap: 8px; min-width: 0; }
.aiosn-player-right { justify-content: flex-end; }
.aiosn-player-title {
  appearance: none; display: inline-flex; align-items: center; gap: 8px; min-width: 0;
  height: 34px; padding: 0 9px 0 3px; border-radius: 10px; border: 1px solid transparent;
  background: transparent; color: var(--aios-text-primary); cursor: pointer;
  font-size: 15px; font-weight: 780; letter-spacing: -0.01em; white-space: nowrap;
}
.aiosn-player-title:hover { background: rgba(255, 255, 255, 0.06); }
.aiosn-player-title-mark {
  width: 28px; height: 28px; flex: 0 0 auto; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #ffd166, #ff9e3d); color: #221400; font-size: 16px;
  box-shadow: 0 4px 12px rgba(255, 165, 70, 0.22);
}
.aiosn-player-user, .aiosn-player-tool, .aiosn-player-share, .aiosn-player-more {
  appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 34px; padding: 0 11px; border-radius: 10px; cursor: pointer; white-space: nowrap;
  border: 1px solid var(--aios-border-subtle); background: rgba(255, 255, 255, 0.04);
  color: var(--aios-text-primary); font-size: 12px; font-weight: 700; line-height: 1;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-user,
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-tool,
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-share,
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-more { background: rgba(20, 40, 70, 0.04); }
.aiosn-player-user:hover, .aiosn-player-tool:hover, .aiosn-player-share:hover, .aiosn-player-more:hover { background: var(--aios-surface-hover, rgba(255,255,255,0.1)); border-color: var(--aios-border-strong); }
.aiosn-player-user:focus-visible, .aiosn-player-tool:focus-visible, .aiosn-player-share:focus-visible, .aiosn-player-more:focus-visible, .aiosn-player-title:focus-visible, .aiosn-player-mode:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-player-user { padding: 0 9px 0 5px; }
.aiosn-player-avatar {
  width: 24px; height: 24px; flex: 0 0 auto; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--aios-accent-soft); border: 1px solid var(--aios-accent-border);
  color: var(--aios-text-primary); font-size: 11px; font-weight: 800;
}
.aiosn-player-caret { font-size: 9px; opacity: 0.65; margin-left: 1px; }
.aiosn-player-modes {
  display: inline-flex; align-items: center; gap: 2px; padding: 3px;
  border-radius: 999px; border: 1px solid var(--aios-border-subtle); background: rgba(255, 255, 255, 0.045);
}
.aiosn-player-mode {
  appearance: none; height: 28px; padding: 0 15px; border-radius: 999px;
  border: 1px solid transparent; background: transparent; color: var(--aios-text-secondary);
  cursor: pointer; font-size: 12px; font-weight: 720; white-space: nowrap;
}
.aiosn-player-mode:hover { color: var(--aios-text-primary); }
.aiosn-player-mode.is-active {
  color: #181006; background: linear-gradient(135deg, #ffd166, #ffb24a);
  border-color: rgba(255, 255, 255, 0.24);
  box-shadow: 0 2px 10px rgba(255, 180, 70, 0.25);
}
.aiosn-player-tool[aria-pressed='true'] { background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-player-share {
  border-color: color-mix(in srgb, var(--aios-accent) 55%, var(--aios-border-strong));
  background: color-mix(in srgb, var(--aios-accent) 20%, var(--aios-surface-elevated));
  font-weight: 780;
}
.aiosn-player-share:hover { background: color-mix(in srgb, var(--aios-accent) 32%, var(--aios-surface-elevated)); border-color: var(--aios-accent); }
.aiosn-player-more { width: 34px; padding: 0; font-size: 16px; font-weight: 800; letter-spacing: 1px; }
.aiosn-player-closeicon { width: 34px; padding: 0; font-size: 19px; font-weight: 500; }
.aiosn-player-close.aiosn-player-tool { height: 34px; padding: 0; gap: 0; }
.aiosn-player-close span:first-child { font-size: inherit; line-height: 1; }
.aiosn-player-menu-wrap { position: relative; display: inline-flex; }
.aiosn-player-popover {
  position: absolute; top: calc(100% + 8px); z-index: 9600;
  width: 276px; max-width: min(276px, calc(100vw - 24px)); padding: 8px;
  border-radius: 14px; border: 1px solid var(--aios-border-strong);
  background: #0d1624; color: var(--aios-text-primary);
  box-shadow: 0 22px 55px rgba(0, 0, 0, 0.55);
  text-align: left;
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-popover { background: #ffffff; }
.aiosn-player-popover.is-left { left: 0; }
.aiosn-player-popover.is-right { right: 0; }
.aiosn-player-menu-head { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px 8px; }
.aiosn-player-menu-head strong { font-size: 13px; font-weight: 780; }
.aiosn-player-menu-head span { font-size: 11px; color: var(--aios-text-secondary); }
.aiosn-player-menu-label { padding: 6px 8px 4px; font-size: 9.5px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--aios-text-secondary); }
.aiosn-player-menu-item {
  appearance: none; width: 100%; display: flex; align-items: center; gap: 9px; text-align: left;
  padding: 8px 9px; border-radius: 10px; border: 1px solid transparent; background: transparent;
  color: var(--aios-text-primary); font-size: 12.5px; font-weight: 650; cursor: pointer;
}
.aiosn-player-menu-item:hover:not(:disabled) { background: var(--aios-surface-subtle); border-color: var(--aios-border-subtle); }
.aiosn-player-menu-item:focus-visible { outline: 2px solid var(--aios-accent); outline-offset: 2px; }
.aiosn-player-menu-item:disabled { opacity: 0.48; cursor: not-allowed; }
.aiosn-player-menu-item.is-selected { background: var(--aios-accent-soft); border-color: var(--aios-accent-border); }
.aiosn-player-menu-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1 1 auto; }
.aiosn-player-menu-copy strong { font-size: 12.5px; font-weight: 710; }
.aiosn-player-menu-copy small { font-size: 10.5px; font-weight: 500; color: var(--aios-text-secondary); line-height: 1.35; }
.aiosn-player-menu-glyph { width: 24px; height: 24px; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: rgba(255, 255, 255, 0.06); font-size: 14px; }
.aiosn-player-menu-check { color: var(--aios-accent); font-weight: 900; font-size: 12px; }
.aiosn-player-menu-sep { height: 1px; margin: 6px 4px; background: var(--aios-border-subtle); }
.aiosn-player-menu-status { min-height: 15px; padding: 6px 8px 4px; font-size: 11px; font-weight: 650; line-height: 1.35; color: var(--aios-accent); }
.aiosn-player-menu-status.is-error { color: #ff8f9f; }
.aiosn-stage.aiosn-player-stage { padding: 0; }
.aiosn-player-game { border: 0; border-radius: 0; box-shadow: none; background: #070b11; }
.aiosn-root .aiosn-player-chat {
  left: auto; right: 0; top: 0; bottom: 0; width: min(400px, 42%);
  border: 0; border-left: 1px solid var(--aios-border-strong); border-radius: 0;
  box-shadow: -24px 0 60px rgba(0, 0, 0, 0.55); background: #0c141f;
}
.aiosn-root[data-aiosn-mode='light'] .aiosn-player-chat { background: #f4f7fb; }
@media (max-width: 980px) {
  .aiosn-root[data-aiosn-workmode='player'] .aiosn-topbar.aiosn-player-topbar {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'left right' 'modes modes';
    row-gap: 7px;
  }
  .aiosn-player-left { grid-area: left; }
  .aiosn-player-right { grid-area: right; }
  .aiosn-player-modes { grid-area: modes; justify-self: center; }
  .aiosn-root .aiosn-player-chat { width: min(380px, 60%); }
}
@media (max-width: 820px) {
  .aiosn-root .aiosn-player-chat { inset: 0; width: auto; height: auto; border: 0; border-radius: 0; }
}
@container (max-width: 900px) {
  .aiosn-sidecar-desktop .aiosn-root[data-aiosn-workmode='player'] .aiosn-topbar.aiosn-player-topbar {
    grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'left right' 'modes modes'; row-gap: 7px;
  }
  .aiosn-sidecar-desktop .aiosn-player-left { grid-area: left; }
  .aiosn-sidecar-desktop .aiosn-player-right { grid-area: right; }
  .aiosn-sidecar-desktop .aiosn-player-modes { grid-area: modes; justify-self: center; }
  .aiosn-sidecar-desktop .aiosn-player-chat { right: 0; top: 0; bottom: 0; left: auto; width: min(380px, 90%); border-radius: 0; }
}
@container (max-width: 560px) {
  .aiosn-sidecar-desktop .aiosn-player-title > span:last-child { display: none; }
  .aiosn-sidecar-desktop .aiosn-player-tool-text { display: none; }
  .aiosn-sidecar-desktop .aiosn-player-chat { inset: 0; width: 100%; height: 100%; border-radius: 0; }
}
@media (max-width: 560px) {
  .aiosn-player-title > span:last-child { display: none; }
  .aiosn-player-tool-text { display: none; }
  .aiosn-player-user { padding: 0 7px 0 4px; }
  .aiosn-player-tool { width: 34px; padding: 0; }
  .aiosn-player-modes { max-width: 100%; }
  .aiosn-player-mode { padding: 0 12px; }
}
/* Learn / Build are a learning session: the right-side game chat is exposed
   and the course makes room for it, so the bullets and the primary Next
   button are never hidden under the chat. Play stays full-bleed with chat
   closed. On phones and very narrow panes the chat becomes a full overlay. */
.aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game {
  margin-right: calc(min(360px, 44%) + 24px);
}
.aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-chat {
  left: auto; right: 0; top: 0; bottom: 0;
  width: min(360px, 44%); height: auto;
  border: 0; border-left: 1px solid var(--aios-border-strong); border-radius: 0;
}
@media (max-width: 700px) {
  .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game { margin-right: 0; }
  .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-chat { inset: 0; width: auto; height: auto; border: 0; border-radius: 0; }
}
@container (max-width: 700px) {
  .aiosn-sidecar-desktop .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-game { margin-right: 0; }
  .aiosn-sidecar-desktop .aiosn-root .aiosn-player-surface.is-learning.is-chat-open .aiosn-player-chat { inset: 0; width: auto; height: auto; border: 0; border-radius: 0; }
}
`

    function SvgIcon({ kind, size }) {
      const common = {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }
      if (kind === 'chat') {
        return h('svg', common,
          h('path', { d: 'M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5H5.2l1.2-3.2A8.5 8.5 0 1 1 20.5 11.5z' }),
          h('path', { d: 'M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01' }),
        )
      }
      if (kind === 'browser') {
        return h('svg', common,
          h('circle', { cx: 12, cy: 12, r: 8.5 }),
          h('path', { d: 'M3.6 9h16.8M3.6 15h16.8M12 3.6c2.4 2.3 3.6 5.1 3.6 8.4s-1.2 6.1-3.6 8.4c-2.4-2.3-3.6-5.1-3.6-8.4s1.2-6.1 3.6-8.4z' }),
        )
      }
      if (kind === 'canvas') {
        return h('svg', common,
          h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5 }),
          h('path', { d: 'M7.5 15.2c2.4-3.2 4.1-4.9 6-7.1 1.1 2 2.1 3.6 3.2 5.1' }),
          h('circle', { cx: 9, cy: 9, r: 1.1 }),
        )
      }
      if (kind === 'shield') {
        return h('svg', common,
          h('path', { d: 'M12 3.2 19.5 6v5.4c0 4.4-3 7.5-7.5 9.4-4.5-1.9-7.5-5-7.5-9.4V6L12 3.2z' }),
          h('path', { d: 'm8.6 12 2.3 2.3 4.5-4.6' }),
        )
      }
      if (kind === 'video') {
        return h('svg', common,
          h('rect', { x: 3, y: 6, width: 12, height: 12, rx: 2.2 }),
          h('path', { d: 'm15 10.2 5.5-3.2v10l-5.5-3.2' }),
          h('circle', { cx: 7.8, cy: 10, r: 1.1 }),
        )
      }
      if (kind === 'profile') {
        return h('svg', common,
          h('circle', { cx: 12, cy: 8.2, r: 3.7 }),
          h('path', { d: 'M4.8 20.2c.9-3.6 3.7-5.6 7.2-5.6s6.3 2 7.2 5.6' }),
        )
      }
      if (kind === 'code') {
        return h('svg', common,
          h('path', { d: 'M8.5 7 3.8 12l4.7 5M15.5 7l4.7 5-4.7 5M13.4 4.8l-2.8 14.4' }),
        )
      }
      if (kind === 'files') {
        return h('svg', common,
          h('path', { d: 'M8 3.5h6l4 4V16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 16V5A1.5 1.5 0 0 1 8 3.5z' }),
          h('path', { d: 'M14 3.7V8h3.8M9.2 18.3v1.2A1.5 1.5 0 0 0 10.7 21h5.8a1.5 1.5 0 0 0 1.5-1.5V9.4' }),
        )
      }
      if (kind === 'grid') {
        return h('svg', common,
          h('rect', { x: 4, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { x: 13.5, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { x: 4, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { x: 13.5, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
        )
      }
      if (kind === 'sliders') {
        return h('svg', common,
          h('path', { d: 'M4 7h6M14 7h6M4 17h2M10 17h10' }),
          h('circle', { cx: 12, cy: 7, r: 2 }),
          h('circle', { cx: 8, cy: 17, r: 2 }),
          h('path', { d: 'M4 12h10M18 12h2' }),
          h('circle', { cx: 16, cy: 12, r: 2 }),
        )
      }
      if (kind === 'app') {
        return h('svg', common,
          h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 3.5 }),
          h('path', { d: 'M12 8v8M8 12h8' }),
        )
      }
      if (kind === 'lab') {
        return h('svg', common,
          h('path', { d: 'M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5z' }),
          h('path', { d: 'M4 8l8 4.5L20 8M12 12.5v8' }),
        )
      }
      if (kind === 'desktop') {
        return h('svg', common,
          h('rect', { x: 3.5, y: 4.5, width: 17, height: 11.5, rx: 2 }),
          h('path', { d: 'M9 19.5h6M12 16v3.5' }),
        )
      }
      if (kind === 'windows') {
        return h('svg', common,
          h('rect', { x: 3.5, y: 6, width: 11.5, height: 11, rx: 2 }),
          h('rect', { x: 9, y: 3.5, width: 11.5, height: 11, rx: 2 }),
        )
      }
      if (kind === 'volume') {
        return h('svg', common,
          h('path', { d: 'M4 9.5h3l4-3v11l-4-3H4z' }),
          h('path', { d: 'M14.5 8.5a5 5 0 0 1 0 7M17 6a8.5 8.5 0 0 1 0 12' }),
        )
      }
      if (kind === 'mute') {
        return h('svg', common,
          h('path', { d: 'M4 9.5h3l4-3v11l-4-3H4z' }),
          h('path', { d: 'm15 9.5 5 5M20 9.5l-5 5' }),
        )
      }
      if (kind === 'speak') {
        return h('svg', common,
          h('path', { d: 'M4 9.5h3l4-3v11l-4-3H4z' }),
          h('path', { d: 'M14.5 9.2v5.6l4.8-2.8-4.8-2.8z' }),
        )
      }
      if (kind === 'terminal') {
        return h('svg', common,
          h('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 2.6 }),
          h('path', { d: 'm7.2 9.2 3 2.9-3 2.9M12.6 15h4.2' }),
        )
      }
      if (kind === 'share') {
        return h('svg', common,
          h('path', { d: 'M12 15V4' }),
          h('path', { d: 'm8 8 4-4 4 4' }),
          h('path', { d: 'M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12' }),
        )
      }
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
    }

    function AppGlyph({ kind, size }) { return h(SvgIcon, { kind, size: size || 26 }) }

    // Open Chat brand mark: a full-bleed rounded-square app badge with a rich
    // accent-anchored gradient and a crisp near-white chat bubble + AI sparkle.
    // Only the Open Chat app tile/title use this; the shared 'chat' line glyph
    // (orb, footer, voice controls) stays unchanged. The gradient anchors on
    // the live accent token with a hard emerald fallback and deep teal/indigo
    // companions, so the mark reads saturated in both light and dark themes.
    let openChatIconSeq = 0
    function OpenChatIcon({ size }) {
      const edge = Number(size) || 54
      const detailed = edge >= 22
      // Every instance gets unique SVG defs ids (the icon appears on the home
      // tile, in the overlay header and on the footer Chat launcher at once), so
      // multiple renders never emit duplicate DOM ids.
      const uidRef = useRef(0)
      if (!uidRef.current) uidRef.current = ++openChatIconSeq
      const iconId = 'aios-openchat-icon-' + uidRef.current
      return h('svg', {
        viewBox: '0 0 54 54', width: edge, height: edge, role: 'img',
        'aria-label': 'Open Chat', xmlns: 'http://www.w3.org/2000/svg', focusable: 'false',
      },
        h('defs', null,
          h('linearGradient', { id: iconId + '-gradient', x1: 4, y1: 2, x2: 50, y2: 52, gradientUnits: 'userSpaceOnUse' },
            h('stop', { offset: 0, style: { stopColor: 'var(--aios-accent, #10b981)' } }),
            h('stop', { offset: '0.5', stopColor: '#0d9488' }),
            h('stop', { offset: 1, stopColor: '#4338ca' }),
          ),
          h('radialGradient', { id: iconId + '-sheen', cx: '22%', cy: '14%', r: '82%' },
            h('stop', { offset: 0, stopColor: '#ffffff', stopOpacity: '0.42' }),
            h('stop', { offset: '0.55', stopColor: '#ffffff', stopOpacity: '0.08' }),
            h('stop', { offset: 1, stopColor: '#ffffff', stopOpacity: '0' }),
          ),
          h('linearGradient', { id: iconId + '-shade', x1: 0, y1: 30, x2: 0, y2: 54, gradientUnits: 'userSpaceOnUse' },
            h('stop', { offset: 0, stopColor: '#050816', stopOpacity: '0' }),
            h('stop', { offset: 1, stopColor: '#050816', stopOpacity: '0.34' }),
          ),
          h('clipPath', { id: iconId + '-clip' }, h('rect', { x: 0, y: 0, width: 54, height: 54, rx: 14 })),
        ),
        h('g', { clipPath: 'url(#' + iconId + '-clip)' },
          h('rect', { x: 0, y: 0, width: 54, height: 54, fill: 'url(#' + iconId + '-gradient)' }),
          h('rect', { x: 0, y: 0, width: 54, height: 54, fill: 'url(#' + iconId + '-sheen)' }),
          h('circle', { cx: 47, cy: 6, r: 20, fill: '#34d399', opacity: '0.22' }),
          h('rect', { x: 0, y: 0, width: 54, height: 54, fill: 'url(#' + iconId + '-shade)' }),
          h('path', { d: 'M15.4 35.6 15.4 44c0 1.35 1.5 1.95 2.6 1.05L26.8 37.2Z', fill: '#f7fffd' }),
          h('rect', { x: 10.5, y: 15, width: 29, height: 22.5, rx: 8, fill: '#f7fffd' }),
          detailed && h('g', { fill: '#0b1f3a' },
            h('circle', { cx: 20, cy: 25.8, r: 2.35 }),
            h('circle', { cx: 25.8, cy: 25.8, r: 2.35 }),
            h('circle', { cx: 31.6, cy: 25.8, r: 2.35 }),
          ),
          h('path', { d: 'M42.2 6c.54 3.24 2.16 4.86 5.4 5.4-3.24.54-4.86 2.16-5.4 5.4-.54-3.24-2.16-4.86-5.4-5.4 3.24-.54 4.86-2.16 5.4-5.4z', fill: '#fff8dc' }),
          h('circle', { cx: 35.2, cy: 8.4, r: 1.35, fill: '#fff8dc', opacity: '0.92' }),
          h('rect', { x: 0.75, y: 0.75, width: 52.5, height: 52.5, rx: 13.25, fill: 'none', stroke: '#ffffff', strokeOpacity: '0.3', strokeWidth: 1.2 }),
        ),
      )
    }

    function WinGlyph({ kind, size }) {
      const common = {
        viewBox: '0 0 16 16', width: size || 14, height: size || 14,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.45,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }
      if (kind === 'minimize') return h('svg', common, h('path', { d: 'M3.5 8h9' }))
      if (kind === 'maximize') return h('svg', common, h('rect', { x: 3.2, y: 3.2, width: 9.6, height: 9.6, rx: 1.2 }))
      if (kind === 'restore') {
        return h('svg', common,
          h('rect', { x: 3.2, y: 5.6, width: 7.2, height: 7.2, rx: 1.1 }),
          h('path', { d: 'M5.6 5.5V4.3A1.1 1.1 0 0 1 6.7 3.2h5a1.1 1.1 0 0 1 1.1 1.1v5a1.1 1.1 0 0 1-1.1 1.1h-1.2' }),
        )
      }
      return h('svg', common, h('path', { d: 'm4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6' }))
    }

    function DesktopNavIcon({ size }) {
      const edge = size || 20
      return h('svg', {
        viewBox: '0 0 24 24', width: edge, height: edge, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        h('rect', { x: 2.8, y: 4, width: 18.4, height: 13.2, rx: 2.4 }),
        h('path', { d: 'M8.5 20.8h7M12 17.2v3.6' }),
        h('path', { d: 'm8.2 8.4 2.3 2.2-2.3 2.2M12.4 12.8h3.3' }),
      )
    }

    function CopyButton({ t, text, labelKey = 'api.copy' }) {
      const [state, setState] = useState('idle')
      const timer = useRef(null)
      useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
      const onCopy = useCallback(async () => {
        try {
          if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('clipboard-unavailable')
          }
          await navigator.clipboard.writeText(text)
          setState('copied')
        } catch (error) {
          setState('failed')
        }
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setState('idle'), state === 'failed' ? 2400 : 1800)
      }, [text, state])
      return h('button', { type: 'button', className: 'aiosn-copy-btn', onClick: onCopy },
        state === 'copied' ? t('api.copied') : state === 'failed' ? t('api.copyFailed') : t(labelKey),
      )
    }

    function splitDeveloperSpecSections(markdown) {
      const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n')
      const sections = []
      let current = { id: 'overview', lines: [] }
      const idForHeading = (heading) => {
        if (heading.startsWith('2.')) return 'shell'
        if (heading.startsWith('3.')) return 'actions'
        if (heading.startsWith('4.')) return 'manifest'
        return 'overview'
      }
      for (const line of lines) {
        const heading = /^##\s+(.*)$/.exec(line)
        if (heading) {
          const nextId = idForHeading(heading[1])
          if (nextId === current.id) {
            current.lines.push(line)
          } else {
            if (current.lines.some((item) => item.trim())) sections.push(current)
            current = { id: nextId, lines: [line] }
          }
        } else {
          current.lines.push(line)
        }
      }
      if (current.lines.some((item) => item.trim())) sections.push(current)
      return sections
    }

    function renderSpecInline(text, keyPrefix) {
      const parts = []
      const pattern = /(`[^`]+`|\*\*[^*]+\*\*|<br\s*\/?>)/gi
      let lastIndex = 0
      let match
      let index = 0
      while ((match = pattern.exec(text))) {
        if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index))
        const token = match[0]
        const key = keyPrefix + '-' + (index++)
        if (token.startsWith('`')) {
          parts.push(h('code', { key, className: 'aiosn-code-inline' }, token.slice(1, -1)))
        } else if (token.toLowerCase().startsWith('<br')) {
          parts.push(h('br', { key }))
        } else {
          parts.push(h('strong', { key }, ...renderSpecInline(token.slice(2, -2), key)))
        }
        lastIndex = pattern.lastIndex
      }
      if (lastIndex < text.length) parts.push(text.slice(lastIndex))
      return parts
    }

    function renderSpecMarkdown(markdown) {
      const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n')
      const blocks = []
      let index = 0
      let serial = 0
      const isBlockStart = (line) => /^(#{1,3}\s|```|\||\s*[-*]\s+|\s*\d+\.\s+|>\s|[-*_]{3,}\s*$)/.test(line)
      while (index < lines.length) {
        const line = lines[index]
        if (!line.trim()) { index += 1; continue }
        if (line.trim().startsWith('```')) {
          const code = []
          index += 1
          while (index < lines.length && !lines[index].trim().startsWith('```')) {
            code.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          blocks.push(h('div', { key: 'code-' + (serial++), className: 'aiosn-snippet-wrap' },
            h('pre', { className: 'aiosn-snippet is-spec' }, h('code', null, code.join('\n'))),
          ))
          continue
        }
        if (/^[-*_]{3,}\s*$/.test(line.trim())) {
          blocks.push(h('hr', { key: 'hr-' + (serial++), className: 'aiosn-spec-rule' }))
          index += 1
          continue
        }
        const heading = /^(#{1,3})\s+(.*)$/.exec(line)
        if (heading) {
          const level = heading[1].length
          const tag = level === 1 ? 'h3' : level === 2 ? 'h4' : 'h5'
          const className = level === 1 ? 'aiosn-spec-title' : level === 2 ? 'aiosn-spec-heading' : 'aiosn-spec-subheading'
          blocks.push(h(tag, { key: 'heading-' + (serial++), className }, ...renderSpecInline(heading[2], 'heading-' + serial)))
          index += 1
          continue
        }
        if (line.trim().startsWith('|')) {
          const rows = []
          while (index < lines.length && lines[index].trim().startsWith('|')) {
            rows.push(lines[index].trim())
            index += 1
          }
          const cells = rows
            .filter((_, rowIndex) => rowIndex !== 1)
            .map((row) => row.replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()))
          const header = cells[0] || []
          const body = cells.slice(1)
          blocks.push(h('div', { key: 'table-' + (serial++), className: 'aiosn-table-wrap' },
            h('table', { className: 'aiosn-table' },
              h('thead', null, h('tr', null, ...header.map((cell, cellIndex) => h('th', { key: cellIndex }, ...renderSpecInline(cell, 'th-' + serial + '-' + cellIndex))))),
              h('tbody', null, ...body.map((row, rowIndex) => h('tr', { key: rowIndex },
                ...header.map((_, cellIndex) => h('td', { key: cellIndex }, ...renderSpecInline(row[cellIndex] || '', 'td-' + serial + '-' + rowIndex + '-' + cellIndex))),
              ))),
            ),
          ))
          continue
        }
        if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
          const items = []
          while (index < lines.length) {
            const item = lines[index]
            if (/^\s*[-*]\s+/.test(item)) {
              const indent = item.match(/^\s*/)[0].length
              items.push(h('div', { key: 'item-' + serial + '-' + items.length, className: 'aiosn-spec-list-item' + (indent >= 2 ? ' is-nested' : '') },
                h('span', { className: 'aiosn-spec-list-mark', 'aria-hidden': true }, indent >= 2 ? '–' : '•'),
                h('span', { className: 'aiosn-spec-list-copy' }, ...renderSpecInline(item.replace(/^\s*[-*]\s+/, ''), 'item-' + serial + '-' + items.length)),
              ))
            } else if (/^\s*\d+\.\s+/.test(item)) {
              const marker = item.match(/^\s*(\d+\.)\s+/)[1]
              items.push(h('div', { key: 'item-' + serial + '-' + items.length, className: 'aiosn-spec-list-item is-numbered' },
                h('span', { className: 'aiosn-spec-list-mark', 'aria-hidden': true }, marker),
                h('span', { className: 'aiosn-spec-list-copy' }, ...renderSpecInline(item.replace(/^\s*\d+\.\s+/, ''), 'item-' + serial + '-' + items.length)),
              ))
            } else if (items.length && /^\s{2,}\S/.test(item) && !isBlockStart(item)) {
              items.push(h('div', { key: 'item-' + serial + '-' + items.length, className: 'aiosn-spec-list-item is-continuation' },
                h('span', { className: 'aiosn-spec-list-copy' }, ...renderSpecInline(item.trim(), 'item-' + serial + '-' + items.length)),
              ))
            } else {
              break
            }
            index += 1
          }
          blocks.push(h('div', { key: 'list-' + (serial++), className: 'aiosn-spec-list' }, ...items))
          continue
        }
        if (/^>\s?/.test(line)) {
          const quote = []
          while (index < lines.length && /^>\s?/.test(lines[index])) {
            quote.push(lines[index].replace(/^>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { key: 'quote-' + (serial++), className: 'aiosn-spec-quote' }, ...renderSpecInline(quote.join(' '), 'quote-' + serial)))
          continue
        }
        const paragraph = []
        while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
          paragraph.push(lines[index].trim())
          index += 1
        }
        blocks.push(h('p', { key: 'paragraph-' + (serial++) }, ...renderSpecInline(paragraph.join(' '), 'paragraph-' + serial)))
      }
      return blocks
    }

    function downloadTextFile(filename, text, mediaType) {
      try {
        const blob = new Blob([text], { type: mediaType || 'text/plain;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        link.rel = 'noopener'
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1500)
      } catch (error) { /* download unavailable in this client */ }
    }

    function DeveloperSpecTab({ t }) {
      const sections = useMemo(() => splitDeveloperSpecSections(AI_OS_UI_SHELL_DEVELOPER_SPEC_MD), [])
      const [specSection, setSpecSection] = useState('overview')
      const [sampleIndex, setSampleIndex] = useState(0)
      const [manifestText, setManifestText] = useState(() => JSON.stringify(DEVELOPER_UI_ACTION_SAMPLES[0], null, 2))
      let manifestError = ''
      try { JSON.parse(manifestText) } catch (error) { manifestError = error instanceof Error ? error.message : String(error) }
      const navItems = [
        { id: 'overview', labelKey: 'api.specNavOverview' },
        { id: 'shell', labelKey: 'api.specNavShell' },
        { id: 'actions', labelKey: 'api.specNavActions' },
        { id: 'manifest', labelKey: 'api.specNavManifest' },
        { id: 'samples', labelKey: 'api.specNavSamples' },
        { id: 'source', labelKey: 'api.specNavSource' },
      ]
      const loadSample = (index) => {
        setSampleIndex(index)
        setManifestText(JSON.stringify(DEVELOPER_UI_ACTION_SAMPLES[index], null, 2))
      }
      let content = []
      if (specSection === 'samples') {
        content = [
          h('h3', { key: 'samples-title', className: 'aiosn-spec-heading' }, t('api.specSamplesHeading')),
          h('p', { key: 'samples-note', className: 'aiosn-spec-paragraph' }, t('api.specSamplesNote')),
          h('div', { key: 'samples-list', className: 'aiosn-spec-sample-list' },
            DEVELOPER_UI_ACTION_SAMPLES.map((sample, index) => h('button', {
              key: sample.id, type: 'button',
              className: 'aiosn-secondary-btn' + (sampleIndex === index ? ' is-on' : ''),
              onClick: () => loadSample(index),
            }, sample.uiClass + ': ' + sample.title)),
          ),
          h('div', { key: 'manifest-head', className: 'aiosn-spec-manifest-head' },
            h('span', { className: 'aiosn-spec-manifest-name' }, 'DeveloperUIActionManifest.json'),
            h(CopyButton, { t, text: manifestText }),
          ),
          h('textarea', {
            key: 'manifest-editor', className: 'aiosn-textarea aiosn-spec-json-input', rows: 22, spellCheck: false,
            value: manifestText, 'aria-label': 'DeveloperUIActionManifest JSON',
            onChange: (event) => setManifestText(event.target.value),
          }),
          h('div', { key: 'manifest-status', className: manifestError ? 'aiosn-status is-error' : 'aiosn-note', role: manifestError ? 'alert' : undefined },
            manifestError ? t('api.specManifestInvalid', { message: manifestError }) : t('api.specManifestValid'),
          ),
        ]
      } else if (specSection === 'source') {
        content = renderSpecMarkdown(AI_OS_SHELL_FULL_SPEC_MD)
      } else {
        const section = sections.find((item) => item.id === specSection)
        content = [
          ...renderSpecMarkdown(section ? section.lines.join('\n') : ''),
          ...(specSection === 'manifest' ? [h('div', { key: 'manifest-note', className: 'aiosn-note is-accent' }, t('api.specReferenceNote'))] : []),
        ]
      }
      return h(React.Fragment, null,
        h('div', { className: 'aiosn-note is-accent' }, t('api.specPreservedNote')),
        h('div', { className: 'aiosn-spec-tools' },
          h(CopyButton, { t, text: AI_OS_UI_SHELL_DEVELOPER_SPEC_MD, labelKey: 'api.specCopy' }),
          h('button', {
            type: 'button', className: 'aiosn-secondary-btn aiosn-spec-download',
            onClick: () => downloadTextFile('AI_OS_UI_SHELL_DEVELOPER_SPEC.md', AI_OS_UI_SHELL_DEVELOPER_SPEC_MD, 'text/markdown;charset=utf-8'),
          }, t('api.specDownload')),
          h(CopyButton, { t, text: AI_OS_SHELL_FULL_SPEC_MD, labelKey: 'api.specCopySource' }),
        ),
        h('div', { className: 'aiosn-tabs is-compact', role: 'tablist', 'aria-label': t('api.specSectionsAria') },
          navItems.map((item) => h('button', {
            key: item.id, type: 'button', role: 'tab',
            'aria-selected': specSection === item.id ? 'true' : 'false',
            className: 'aiosn-tab' + (specSection === item.id ? ' is-selected' : ''),
            onClick: () => setSpecSection(item.id),
          }, t(item.labelKey))),
        ),
        h('div', { className: 'aiosn-spec-doc', role: 'tabpanel' }, ...content),
      )
    }

    function ShellTab({ t, registeredCount }) {
      return h(React.Fragment, null,
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-card-head' },
            h('h3', { className: 'aiosn-section-title' }, t('api.registryHeading')),
            h('span', { className: 'aiosn-tag' }, t('api.registryCounting', { count: String(registeredCount) })),
          ),
          h('p', { className: 'aiosn-section-note' }, t('api.registryNote')),
          h('h4', { className: 'aiosn-card-title' }, t('api.registryKindsHeading')),
          h('div', { className: 'aiosn-grid is-two' },
            h('article', { className: 'aiosn-card is-accent' },
              h('div', { className: 'aiosn-card-head' }, h('span', { className: 'aiosn-card-title' }, t('api.registryCompanionTitle')), h('span', { className: 'aiosn-tag' }, 'companion')),
              h('p', null, t('api.registryCompanionDesc')),
            ),
            h('article', { className: 'aiosn-card' },
              h('div', { className: 'aiosn-card-head' }, h('span', { className: 'aiosn-card-title' }, t('api.registryPanelTitle')), h('span', { className: 'aiosn-tag' }, 'panel')),
              h('p', null, t('api.registryPanelDesc')),
            ),
            h('article', { className: 'aiosn-card' },
              h('div', { className: 'aiosn-card-head' }, h('span', { className: 'aiosn-card-title' }, t('api.registryActionTitle')), h('span', { className: 'aiosn-tag' }, 'action')),
              h('p', null, t('api.registryActionDesc')),
            ),
            h('article', { className: 'aiosn-card' },
              h('div', { className: 'aiosn-card-head' }, h('span', { className: 'aiosn-card-title' }, t('api.registryWindowTitle')), h('span', { className: 'aiosn-tag' }, 'window')),
              h('p', null, t('api.registryWindowDesc')),
            ),
          ),
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, t('api.registrySnippetHeading')),
              h(CopyButton, { t, text: REGISTRY_SNIPPET }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, REGISTRY_SNIPPET)),
          ),
          h('h4', { className: 'aiosn-card-title' }, t('api.registryMethodsHeading')),
          h('div', { className: 'aiosn-service-list' },
            h('div', { className: 'aiosn-service-row' },
              h('code', { className: 'aiosn-code-inline' }, 'register(descriptor) → dispose()'),
              h('span', { className: 'aiosn-service-desc' }, t('api.registryMethodRegister')),
            ),
            h('div', { className: 'aiosn-service-row' },
              h('code', { className: 'aiosn-code-inline' }, 'list() → apps[]'),
              h('span', { className: 'aiosn-service-desc' }, t('api.registryMethodList')),
            ),
            h('div', { className: 'aiosn-service-row' },
              h('code', { className: 'aiosn-code-inline' }, 'get(id) → app | undefined'),
              h('span', { className: 'aiosn-service-desc' }, t('api.registryMethodGet')),
            ),
            h('div', { className: 'aiosn-service-row' },
              h('code', { className: 'aiosn-code-inline' }, 'subscribe(listener) → dispose()'),
              h('span', { className: 'aiosn-service-desc' }, t('api.registryMethodSubscribe')),
            ),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.slotsHeading')),
          h('p', { className: 'aiosn-section-note' }, t('api.slotsNote')),
          h('div', { className: 'aiosn-grid is-two' },
            SLOT_DEFS.map((slot) => h('article', { key: slot.name, className: 'aiosn-card' },
              h('div', { className: 'aiosn-card-head' },
                h('code', { className: 'aiosn-code-inline' }, slot.name),
                h('span', { className: 'aiosn-tag' }, t(slot.kindKey)),
              ),
              h('p', null, t(slot.descKey)),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.servicesHeading')),
          h('div', { className: 'aiosn-service-list' },
            SERVICE_DEFS.map((service) => h('div', { key: service.code, className: 'aiosn-service-row' },
              h('code', { className: 'aiosn-code-inline' }, service.code),
              h('span', { className: 'aiosn-service-desc' }, t(service.descKey)),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, t('api.snippetHeading')),
              h(CopyButton, { t, text: SHELL_SNIPPET }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, SHELL_SNIPPET)),
          ),
        ),
      )
    }

    function DeliverablesTab({ t }) {
      return h(React.Fragment, null,
        h('div', { className: 'aiosn-note is-accent' }, t('api.deliverablesSummary')),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.presentToolHeading')),
          h('div', { className: 'aiosn-card' },
            h('code', { className: 'aiosn-code-inline' }, 'present({ files: [{ path, description? }] })'),
            h('p', { style: { marginTop: '9px' } }, t('api.presentToolDesc')),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.surfacesHeading')),
          h('div', { className: 'aiosn-grid is-two' },
            SURFACE_DEFS.map((surface) => h('article', { key: surface.titleKey, className: 'aiosn-card' },
              h('h4', { className: 'aiosn-card-title' }, t(surface.titleKey)),
              h('p', null, t(surface.descKey)),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.routesHeading')),
          h('div', { className: 'aiosn-table-wrap' },
            h('table', { className: 'aiosn-table' },
              h('thead', null, h('tr', null,
                h('th', null, t('api.colMethod')),
                h('th', null, t('api.colRoute')),
                h('th', null, t('api.colPurpose')),
              )),
              h('tbody', null, ROUTE_DEFS.map((route) => h('tr', { key: route.method + route.path },
                h('td', null, h('span', { className: 'aiosn-method ' + (route.method === 'GET' ? 'is-get' : 'is-post') }, route.method)),
                h('td', null, h('code', { className: 'aiosn-route-path' }, route.path)),
                h('td', null, t(route.descKey)),
              ))),
            ),
          ),
          h('p', { className: 'aiosn-section-note' }, t('api.routesNote')),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.reviewHeading')),
          h('div', { className: 'aiosn-card is-accent' },
            h('code', { className: 'aiosn-code-inline' }, 'dsh-resource://changes-review/session/<sessionId>/<seq>/<turn>'),
            h('p', { style: { marginTop: '9px' } }, t('api.reviewDesc')),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.limitsHeading')),
          h('ul', { className: 'aiosn-list' }, LIMIT_KEYS.map((key) => h('li', { key }, t(key)))),
        ),
      )
    }

    function RuntimeTab({ t }) {
      const facts = [
        { labelKey: 'api.factHost', value: '@deepseek-ai/dsh · ' + HOST_VERSION, mono: true },
        { labelKey: 'api.factDeliverables', value: DELIVERABLES_PACKAGE + ' · ' + DELIVERABLES_VERSION, mono: true },
        { labelKey: 'api.factSidechat', value: t('api.factSidechatValue'), mono: true },
        { labelKey: 'api.factProfile', value: t('api.factProfileValue'), mono: false },
        { labelKey: 'api.factBundle', value: '@local/dsh-aios-desktop-native · 0.1.0', mono: true },
        { labelKey: 'api.factPanel', value: PANEL_ID, mono: true },
      ]
      const sources = [
        { titleKey: 'api.sourceReadme', detailKey: 'api.sourceReadmeDetail' },
        { titleKey: 'api.sourcePackage', detailKey: 'api.sourcePackageDetail' },
        { titleKey: 'api.sourceInspect', detailKey: 'api.sourceInspectDetail' },
      ]
      const specs = [
        { path: 'docs/reference/ai-os-ui-shell/AI_OS_UI_SHELL_DEVELOPER_SPEC.md', descKey: 'api.specOriginal' },
        { path: 'docs/reference/ai-os-ui-shell/AI_OS_SHELL_SPEC.md', descKey: 'api.specOriginalFull' },
        { path: 'spec/developer-ui-action-manifest.schema.json', descKey: 'api.specOriginalSchema' },
        { path: 'spec/developer-ui-action-manifests.sample.json', descKey: 'api.specOriginalSamples' },
        { path: 'docs/reference/ai-os-ui-shell/uiShellSpec.ts', descKey: 'api.specOriginalSource' },
        { path: 'docs/reference/ai-os-ui-shell/uiShellTokens.ts', descKey: 'api.specOriginalTokens' },
        { path: 'docs/reference/ai-os-ui-shell/governanceTypes.ts', descKey: 'api.specOriginalGovernance' },
        { path: 'docs/reference/ai-os-ui-shell/DeveloperLabSpecView.tsx', descKey: 'api.specOriginalBuilder' },
        { path: 'docs/reference/ai-os-ui-shell/DesignSettingsOverlay.tsx', descKey: 'api.specOriginalDesignTool' },
        { path: 'docs/reference/ai-os-ui-shell/themeEngine.ts', descKey: 'api.specOriginalThemeEngine' },
        { path: 'spec/desktop-shell-api.json', descKey: 'api.specJson' },
        { path: 'spec/desktop-app-manifest.schema.json', descKey: 'api.specManifestSchema' },
        { path: 'docs/APP_DEVELOPER_GUIDE.md', descKey: 'api.specAppGuide' },
        { path: 'docs/DEVELOPER_API.md', descKey: 'api.specGuide' },
        { path: 'docs/UI_DELIVERABLES_INTEGRATION.md', descKey: 'api.specIntegration' },
        { path: 'examples/hello-desktop-app/client.js', descKey: 'api.specAppGuide' },
      ]
      return h(React.Fragment, null,
        h('div', { className: 'aiosn-note' }, t('api.runtimeNote')),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.runtimeHeading')),
          h('div', { className: 'aiosn-facts' },
            facts.map((fact) => h('div', { key: fact.labelKey, className: 'aiosn-fact' },
              h('span', { className: 'aiosn-fact-label' }, t(fact.labelKey)),
              h('span', { className: 'aiosn-fact-value' + (fact.mono ? ' is-mono' : '') }, fact.value),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.themeHeading')),
          h('p', { className: 'aiosn-section-note' }, t('api.themeNote')),
          h('div', { className: 'aiosn-token-cloud' }, HOST_THEME_TOKENS.map((token) => h('code', { key: token, className: 'aiosn-token' }, token))),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.sourcesHeading')),
          h('div', { className: 'aiosn-source-list' },
            sources.map((source) => h('div', { key: source.titleKey, className: 'aiosn-source-item' },
              h('span', { className: 'aiosn-source-title' }, t(source.titleKey)),
              h('span', { className: 'aiosn-source-detail' }, t(source.detailKey)),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('api.specsHeading')),
          h('div', { className: 'aiosn-source-list' },
            specs.map((spec) => h('div', { key: spec.path, className: 'aiosn-source-item' },
              h('code', { className: 'aiosn-code-inline' }, spec.path),
              h('span', { className: 'aiosn-source-detail' }, t(spec.descKey)),
            )),
          ),
        ),
      )
    }

    function ApiSpecsApp({ t, design, registeredCount }) {
      const [tab, setTab] = useState('spec')
      const spacing = computeSpacing(design.whiteSpace)
      const diagnostic = t('design.diagnostic', {
        styleSheet: design.styleSheet,
        presetId: design.presetId,
        mode: design.mode,
        verbosity: String(design.verbosity),
        whiteSpace: String(design.whiteSpace),
        pad: String(spacing.containerPadPx),
        gap: String(spacing.stackGapPx),
        maxActions: String(design.maxActionsPerScreen),
      })
      const tabs = [
        { id: 'spec', labelKey: 'api.tabDeveloperSpec' },
        { id: 'shell', labelKey: 'api.tabShell' },
        { id: 'deliverables', labelKey: 'api.tabDeliverables' },
        { id: 'runtime', labelKey: 'api.tabRuntime' },
      ]
      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('api.title')),
            h('p', { className: 'aiosn-app-subtitle' }, t('api.summary')),
          ),
          h('span', { className: 'aiosn-version-badge' }, 'v' + SPEC_VERSION),
        ),
        h('div', { className: 'aiosn-tabs', role: 'tablist', 'aria-label': t('api.tabsAria') },
          tabs.map((item) => h('button', {
            key: item.id, type: 'button', role: 'tab', id: 'aiosn-tab-' + item.id,
            'aria-selected': tab === item.id ? 'true' : 'false',
            'aria-controls': 'aiosn-panel-' + item.id,
            className: 'aiosn-tab' + (tab === item.id ? ' is-selected' : ''),
            onClick: () => setTab(item.id),
          }, t(item.labelKey))),
        ),
        h('div', {
          className: 'aiosn-tabpanel', role: 'tabpanel',
          id: 'aiosn-panel-' + tab, 'aria-labelledby': 'aiosn-tab-' + tab,
        },
          tab === 'spec' ? h(DeveloperSpecTab, { t }) : tab === 'shell' ? h(ShellTab, { t, registeredCount }) : tab === 'deliverables' ? h(DeliverablesTab, { t }) : h(RuntimeTab, { t }),
        ),
        h('div', { className: 'aiosn-diagnostic aiosn-note' }, diagnostic),
      )
    }

    function DeliverablesApp({ t }) {
      const does = ['del.does1', 'del.does2', 'del.does3']
      const doesNot = ['del.not1', 'del.not2', 'del.not3']
      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('app.deliverables.title')),
            h('p', { className: 'aiosn-app-subtitle' }, t('del.intro')),
          ),
          h('span', { className: 'aiosn-version-badge' }, 'ui-deliverables · ' + DELIVERABLES_VERSION),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('del.flowHeading')),
          h('div', { className: 'aiosn-flow' },
            FLOW_DEFS.map((step, index) => h('div', { key: step.titleKey, className: 'aiosn-flow-step' },
              h('span', { className: 'aiosn-flow-num', 'aria-hidden': true }, String(index + 1)),
              h('div', { className: 'aiosn-flow-copy' },
                h('span', { className: 'aiosn-flow-title' }, t(step.titleKey)),
                h('span', { className: 'aiosn-flow-desc' }, t(step.descKey)),
              ),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, t('del.contractHeading')),
              h(CopyButton, { t, text: CONTRACT_SNIPPET }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, CONTRACT_SNIPPET)),
          ),
        ),
        h('div', { className: 'aiosn-compare' },
          h('section', { className: 'aiosn-compare-col is-does' },
            h('h3', { className: 'aiosn-compare-title' }, t('del.doesHeading')),
            h('ul', { className: 'aiosn-list' }, does.map((key) => h('li', { key }, t(key)))),
          ),
          h('section', { className: 'aiosn-compare-col is-does-not' },
            h('h3', { className: 'aiosn-compare-title' }, t('del.doesNotHeading')),
            h('ul', { className: 'aiosn-list' }, doesNot.map((key) => h('li', { key }, t(key)))),
          ),
        ),
        h('div', { className: 'aiosn-note is-accent' },
          h('strong', { style: { display: 'block', marginBottom: '4px' } }, t('del.tryHeading')),
          t('del.tryDesc'),
        ),
      )
    }

    function DesignApp({ t, design, onChange }) {
      const [tab, setTab] = useState('controls')
      const tokens = buildAiosTokenRecords(design)
      const spacing = computeSpacing(design.whiteSpace)
      const accentFg = getContrastingForeground(design.accentHex)
      const accentContrast = getContrastRatio(design.accentHex, accentFg)
      const tabs = [
        { id: 'controls', labelKey: 'design.tabControls' },
        { id: 'tokens', labelKey: 'design.tabTokens' },
        { id: 'export', labelKey: 'design.tabExport' },
      ]
      const categoryOrder = ['color_canvas', 'color_surface', 'color_text', 'color_accent', 'glass_elevation', 'shell_geometry', 'shell_ergonomics', 'typography']
      const verbosityKey = design.verbosity <= 3 ? 'design.verbosityMinimal' : design.verbosity <= 7 ? 'design.verbosityBalanced' : 'design.verbosityDiagnostic'

      const patch = useCallback((next) => {
        onChange(normalizeDesign(Object.assign({}, design, next)))
      }, [design, onChange])
      const patchAppearance = useCallback((next) => {
        onChange(normalizeDesign(Object.assign({}, design, next, {
          presetId: 'custom',
          customName: design.customName || 'Custom theme',
        })))
      }, [design, onChange])

      const applyPreset = useCallback((preset) => {
        onChange(normalizeDesign(Object.assign({}, design, preset.config, {
          styleSheet: preset.recommendedStyleSheet,
          customName: null,
        })))
      }, [design, onChange])

      const controlsPanel = h(React.Fragment, null,
        h('div', { className: 'aiosn-note is-accent' }, t('design.scopeNote')),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('design.presetsHeading')),
          h('p', { className: 'aiosn-section-note' }, t('design.presetsNote')),
          h('div', { className: 'aiosn-choice-grid is-presets' },
            THEME_PRESETS.map((preset) => h('button', {
              key: preset.id, type: 'button',
              className: 'aiosn-choice' + (design.presetId === preset.id ? ' is-selected' : ''),
              'aria-pressed': design.presetId === preset.id ? 'true' : 'false',
              onClick: () => applyPreset(preset),
            },
              h('span', { className: 'aiosn-choice-head' },
                h('span', { className: 'aiosn-choice-title' }, preset.name),
                h('span', { className: 'aiosn-choice-meta' }, preset.mode === 'light' ? t('design.modeLight') : t('design.modeDark')),
              ),
              h('span', { className: 'aiosn-swatches', 'aria-hidden': true },
                preset.swatches.map((hex, index) => h('span', { key: String(index), className: 'aiosn-swatch', style: { backgroundColor: hex } })),
              ),
              h('span', { className: 'aiosn-choice-desc' }, preset.description),
            )),
          ),
          h('p', { className: 'aiosn-section-note' }, t('design.modeNote')),
        ),
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-card-head' },
            h('h3', { className: 'aiosn-section-title' }, t('design.accentHeading')),
            h('code', { className: 'aiosn-choice-meta' }, t('design.accentContrast', { hex: design.accentHex.toUpperCase(), ratio: accentContrast.toFixed(1) })),
          ),
          h('p', { className: 'aiosn-section-note' }, t('design.accentNote')),
          h('div', { className: 'aiosn-accent-row' },
            ACCENT_SWATCHES.map((swatch) => {
              const hex = design.mode === 'light' ? swatch.lightHex : swatch.hex
              const selected = design.accentHex.toLowerCase() === hex.toLowerCase()
              return h('button', {
                key: swatch.name, type: 'button',
                className: 'aiosn-accent-choice' + (selected ? ' is-selected' : ''),
                'aria-pressed': selected ? 'true' : 'false',
                onClick: () => patchAppearance({ accentHex: hex }),
              },
                h('span', { className: 'aiosn-accent-dot', style: { backgroundColor: hex }, 'aria-hidden': true }),
                swatch.name,
              )
            }),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('design.appearanceHeading')),
          h('div', { className: 'aiosn-grid is-two' },
            h('div', { className: 'aiosn-card aiosn-slider-control' },
              h('div', { className: 'aiosn-slider-head' },
                h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-glass-opacity' }, t('design.glassOpacity')),
                h('span', { className: 'aiosn-slider-value' }, t('design.glassValue', { value: String(Math.round(design.glassOpacity * 100)) })),
              ),
              h('input', {
                id: 'aiosn-glass-opacity', type: 'range', className: 'aiosn-range',
                min: 72, max: 98, value: Math.round(design.glassOpacity * 100),
                onChange: (event) => patchAppearance({ glassOpacity: Number(event.target.value) / 100 }),
              }),
            ),
            h('div', { className: 'aiosn-card aiosn-slider-control' },
              h('div', { className: 'aiosn-slider-head' },
                h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-glass-blur' }, t('design.glassBlur')),
                h('span', { className: 'aiosn-slider-value' }, t('design.blurValue', { value: String(design.glassBlurPx) })),
              ),
              h('input', {
                id: 'aiosn-glass-blur', type: 'range', className: 'aiosn-range',
                min: 8, max: 36, value: design.glassBlurPx,
                onChange: (event) => patchAppearance({ glassBlurPx: Number(event.target.value) }),
              }),
            ),
            h('div', { className: 'aiosn-card aiosn-slider-control' },
              h('div', { className: 'aiosn-slider-head' },
                h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-font-scale' }, t('design.fontScale')),
                h('span', { className: 'aiosn-slider-value' }, t('design.glassValue', { value: String(Math.round(design.fontScale * 100)) })),
              ),
              h('input', {
                id: 'aiosn-font-scale', type: 'range', className: 'aiosn-range',
                min: 94, max: 108, value: Math.round(design.fontScale * 100),
                onChange: (event) => patchAppearance({ fontScale: Number(event.target.value) / 100 }),
              }),
            ),
          ),
          h('div', { className: 'aiosn-grid is-two' },
            h('div', { className: 'aiosn-card' },
              h('h4', { className: 'aiosn-card-title' }, t('design.radiusLabel')),
              h('div', { className: 'aiosn-choice-grid' },
                Object.keys(RADIUS_SCALES).map((radiusKey) => h('button', {
                  key: radiusKey, type: 'button',
                  className: 'aiosn-choice' + (design.radiusScale === radiusKey ? ' is-selected' : ''),
                  'aria-pressed': design.radiusScale === radiusKey ? 'true' : 'false',
                  onClick: () => patchAppearance({ radiusScale: radiusKey }),
                },
                  h('span', { className: 'aiosn-choice-title' }, t(radiusKey === 'sharp' ? 'design.radiusSharp' : radiusKey === 'soft' ? 'design.radiusSoft' : 'design.radiusBalanced')),
                  h('span', { className: 'aiosn-choice-meta' }, RADIUS_SCALES[radiusKey].md),
                )),
              ),
            ),
            h('div', { className: 'aiosn-card' },
              h('h4', { className: 'aiosn-card-title' }, t('design.fontLabel')),
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
                Object.keys(FONT_PAIRINGS).map((fontKey) => h('button', {
                  key: fontKey, type: 'button',
                  className: 'aiosn-choice' + (design.fontPairing === fontKey ? ' is-selected' : ''),
                  'aria-pressed': design.fontPairing === fontKey ? 'true' : 'false',
                  onClick: () => patchAppearance({ fontPairing: fontKey }),
                },
                  h('span', { className: 'aiosn-choice-title', style: { fontFamily: FONT_PAIRINGS[fontKey].display } }, FONT_PAIRINGS[fontKey].label),
                )),
              ),
            ),
          ),
          h('div', { className: 'aiosn-inline-actions' },
            h('button', {
              type: 'button',
              className: 'aiosn-secondary-btn' + (design.ambientMotion ? ' is-on' : ''),
              'aria-pressed': design.ambientMotion ? 'true' : 'false',
              onClick: () => patchAppearance({ ambientMotion: !design.ambientMotion }),
            }, t('design.ambientLabel') + ': ' + (design.ambientMotion ? t('design.ambientToggle') : t('design.ambientOff'))),
            h('span', { className: 'aiosn-section-note' }, t('design.modeNote')),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('design.sheetsHeading')),
          h('div', { className: 'aiosn-choice-grid' },
            STYLE_SHEETS.map((sheet) => h('button', {
              key: sheet.id, type: 'button',
              className: 'aiosn-choice' + (design.styleSheet === sheet.id ? ' is-selected' : ''),
              'aria-pressed': design.styleSheet === sheet.id ? 'true' : 'false',
              onClick: () => patch({ styleSheet: sheet.id }),
            },
              h('span', { className: 'aiosn-choice-title' }, t(sheet.labelKey)),
              h('span', { className: 'aiosn-choice-desc' }, t(sheet.descKey)),
            )),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('design.ergonomicsHeading')),
          h('div', { className: 'aiosn-card aiosn-slider-control' },
            h('div', { className: 'aiosn-slider-head' },
              h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-verbosity' }, t('design.verbosityLabel')),
              h('span', { className: 'aiosn-slider-value' }, String(design.verbosity) + '/10 · ' + t(verbosityKey)),
            ),
            h('input', {
              id: 'aiosn-verbosity', type: 'range', className: 'aiosn-range',
              min: 0, max: 10, value: design.verbosity,
              onChange: (event) => patch({ verbosity: Number(event.target.value) }),
            }),
            h('p', { className: 'aiosn-section-note aiosn-slider-desc' }, t('design.verbosityDesc')),
          ),
          h('div', { className: 'aiosn-card aiosn-slider-control' },
            h('div', { className: 'aiosn-slider-head' },
              h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-whitespace' }, t('design.whiteSpaceLabel')),
              h('span', { className: 'aiosn-slider-value' }, t('design.whiteSpaceReadout', {
                value: String(design.whiteSpace),
                pad: String(spacing.containerPadPx),
                gap: String(spacing.stackGapPx),
              })),
            ),
            h('input', {
              id: 'aiosn-whitespace', type: 'range', className: 'aiosn-range',
              min: 0, max: 10, value: design.whiteSpace,
              onChange: (event) => patch({ whiteSpace: Number(event.target.value) }),
            }),
            h('p', { className: 'aiosn-section-note aiosn-slider-desc' }, t('design.whiteSpaceDesc')),
          ),
          h('div', { className: 'aiosn-card aiosn-slider-control' },
            h('div', { className: 'aiosn-slider-head' },
              h('label', { className: 'aiosn-slider-label', htmlFor: 'aiosn-action-cap' }, t('design.maxActionsLabel')),
              h('span', { className: 'aiosn-slider-value' }, t('design.maxActionsReadout', { value: String(design.maxActionsPerScreen) })),
            ),
            h('input', {
              id: 'aiosn-action-cap', type: 'range', className: 'aiosn-range',
              min: 1, max: 100, value: design.maxActionsPerScreen,
              onChange: (event) => patch({ maxActionsPerScreen: Number(event.target.value) }),
            }),
            h('p', { className: 'aiosn-section-note aiosn-slider-desc' }, t('design.maxActionsDesc')),
          ),
          h('div', { className: 'aiosn-inline-actions' },
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => onChange(normalizeDesign(DEFAULT_DESIGN)) }, t('design.reset')),
            h('span', { className: 'aiosn-section-note' }, t('design.persistenceNote')),
          ),
        ),
      )

      const tokensPanel = h(React.Fragment, null,
        h('div', { className: 'aiosn-note is-accent' }, t('design.tokensNote')),
        h('div', { className: 'aiosn-token-meta' }, t('design.tokenCount', { count: String(tokens.length) })),
        h('div', { className: 'aiosn-token-groups' },
          categoryOrder.map((category) => {
            const group = tokens.filter((token) => token.category === category)
            if (group.length === 0) return null
            return h('section', { key: category, className: 'aiosn-token-group' },
              h('h4', { className: 'aiosn-token-group-title' }, group[0].categoryLabel),
              group.map((token) => h('div', { key: token.name, className: 'aiosn-token-row' },
                h('code', { className: 'aiosn-token-name' }, token.name),
                h('code', { className: 'aiosn-token-value' }, token.value),
              )),
            )
          }),
        ),
      )

      const jsonText = aiosTokensToW3CJson(design)
      const cssText = aiosTokensToCss(design)
      const exportPanel = h(React.Fragment, null,
        h('div', { className: 'aiosn-note is-accent' }, t('design.exportNote')),
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, t('design.jsonLabel')),
              h(CopyButton, { t, text: jsonText }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, jsonText)),
          ),
        ),
        h('section', { className: 'aiosn-section' },
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, t('design.cssLabel')),
              h(CopyButton, { t, text: cssText }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, cssText)),
          ),
        ),
      )

      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('design.title')),
            h('p', { className: 'aiosn-app-subtitle' }, t('design.subtitle')),
          ),
          h('div', { className: 'aiosn-design-actions' },
            h('div', { className: 'aiosn-mode-switch', role: 'group', 'aria-label': t('design.modeAria') },
              h('button', {
                type: 'button', className: 'aiosn-mode-btn' + (design.mode === 'light' ? ' is-selected' : ''),
                'aria-pressed': design.mode === 'light' ? 'true' : 'false',
                onClick: () => onChange(themeWithMode(design, 'light')),
              }, h('span', { className: 'aiosn-mode-dot', 'aria-hidden': true }), t('design.modeLight')),
              h('button', {
                type: 'button', className: 'aiosn-mode-btn' + (design.mode === 'dark' ? ' is-selected' : ''),
                'aria-pressed': design.mode === 'dark' ? 'true' : 'false',
                onClick: () => onChange(themeWithMode(design, 'dark')),
              }, t('design.modeDark')),
            ),
            h('span', { className: 'aiosn-version-badge' }, design.presetId === 'custom' ? 'custom' : design.presetId),
          ),
        ),
        h('div', { className: 'aiosn-tabs', role: 'tablist', 'aria-label': t('design.tabsAria') },
          tabs.map((item) => h('button', {
            key: item.id, type: 'button', role: 'tab', id: 'aiosn-design-tab-' + item.id,
            'aria-selected': tab === item.id ? 'true' : 'false',
            'aria-controls': 'aiosn-design-panel-' + item.id,
            className: 'aiosn-tab' + (tab === item.id ? ' is-selected' : ''),
            onClick: () => setTab(item.id),
          }, t(item.labelKey))),
        ),
        h('div', {
          className: 'aiosn-tabpanel', role: 'tabpanel',
          id: 'aiosn-design-panel-' + tab, 'aria-labelledby': 'aiosn-design-tab-' + tab,
        },
          tab === 'controls' ? controlsPanel : tab === 'tokens' ? tokensPanel : exportPanel,
        ),
      )
    }

    function NativeActionsApp({ t, native, design }) {
      const [status, setStatus] = useState(null)
      const failed = useCallback((error) => {
        const message = error instanceof Error ? error.message : String(error)
        setStatus({ tone: 'error', text: t('act.failed', { message }) })
      }, [t])
      const onPickFolder = useCallback(async () => {
        setStatus({ tone: 'info', text: t('act.picking') })
        try {
          const path = await native.pickDirectory()
          if (typeof path === 'string' && path.length > 0) {
            setStatus({ tone: 'success', text: t('act.picked', { path }) })
          } else {
            setStatus({ tone: 'info', text: t('act.cancelled') })
          }
        } catch (error) {
          failed(error)
        }
      }, [native, t, failed])
      const runNavigation = useCallback((action) => {
        try {
          setStatus(null)
          action()
        } catch (error) {
          failed(error)
        }
      }, [failed])
      const cards = [
        {
          id: 'newSession', titleKey: 'act.newSession', descKey: 'act.newSessionDesc',
          run: () => runNavigation(() => native.startSession()),
        },
        {
          id: 'conversation', titleKey: 'act.openConversation', descKey: 'act.openConversationDesc',
          run: () => runNavigation(() => native.openConversation()),
        },
        {
          id: 'plugins', titleKey: 'act.openPlugins', descKey: 'act.openPluginsDesc',
          run: () => runNavigation(() => native.openPlugins()),
        },
        {
          id: 'pickFolder', titleKey: 'act.pickFolder', descKey: 'act.pickFolderDesc',
          run: onPickFolder,
        },
      ]
      const actionCap = Math.max(1, Math.min(cards.length, design.maxActionsPerScreen))
      const visibleCards = cards.slice(0, actionCap)
      const hiddenActions = cards.length - visibleCards.length
      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('act.title')),
            h('p', { className: 'aiosn-app-subtitle' }, t('act.intro')),
          ),
          h('span', { className: 'aiosn-version-badge' }, 'ctx.layout · ctx.uiWorkspace'),
        ),
        h('div', { className: 'aiosn-action-grid' },
          visibleCards.map((card) => h('article', { key: card.id, className: 'aiosn-action-card' },
            h('h3', { className: 'aiosn-action-title' }, t(card.titleKey)),
            h('p', { className: 'aiosn-action-desc' }, t(card.descKey)),
            h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: card.run }, t(card.titleKey)),
          )),
        ),
        hiddenActions > 0 && h('div', { className: 'aiosn-note' }, t('design.hiddenActions', { count: String(hiddenActions) })),
        status && h('div', {
          className: 'aiosn-status' + (status.tone === 'success' ? ' is-success' : status.tone === 'error' ? ' is-error' : ''),
          role: 'status',
        }, status.text),
        h('div', { className: 'aiosn-note' }, t('act.disclosure')),
      )
    }

    function DecisionCard({ t, artifact, decision, disabled, saving, onDecide }) {
      const options = Array.isArray(decision.options) ? decision.options : []
      const [selected, setSelected] = useState('')
      const selectedOption = options.find((option) => option.id === selected) || null
      return h('section', { className: 'aiosn-decision-card', 'aria-label': t('chat.decisionNeeded') },
        h('div', { className: 'aiosn-decision-head' },
          h('span', { className: 'aiosn-decision-kicker' }, t('chat.decisionNeeded')),
          h('span', { className: 'aiosn-decision-meta' }, t('chat.decisionMeta', { project: artifact.project, artifactId: artifact.id })),
        ),
        h('h4', { className: 'aiosn-decision-title' }, decision.title || decision.id),
        decision.question && h('p', { className: 'aiosn-decision-question' }, decision.question),
        h('div', { className: 'aiosn-decision-options', role: 'radiogroup', 'aria-label': decision.title || decision.id },
          options.map((option) => h('button', {
            key: option.id,
            type: 'button',
            role: 'radio',
            'aria-checked': selected === option.id ? 'true' : 'false',
            className: 'aiosn-decision-option' + (option.id === decision.recommended ? ' is-recommended' : '') + (selected === option.id ? ' is-selected' : ''),
            disabled: Boolean(disabled),
            onClick: () => setSelected(option.id),
          },
            h('span', { className: 'aiosn-decision-option-head' },
              h('strong', null, option.label || option.id),
              option.id === decision.recommended && h('span', { className: 'aiosn-decision-badge' }, t('chat.decisionRecommended')),
            ),
            option.effect && h('span', { className: 'aiosn-decision-effect' }, option.effect),
          )),
        ),
        h('div', { className: 'aiosn-decision-actions' },
          h('button', {
            type: 'button',
            className: 'aiosn-primary-btn',
            disabled: !selectedOption || Boolean(disabled),
            onClick: () => { if (selectedOption) onDecide(artifact.file, decision.id, selectedOption.id, selectedOption.label || selectedOption.id) },
          }, saving ? t('chat.decisionSaving') : t('chat.decisionConfirm')),
          h('span', { className: 'aiosn-decision-instruction' },
            selectedOption ? t('chat.decisionSelected', { option: selectedOption.label || selectedOption.id }) : t('chat.decisionInstruction')),
        ),
        h('div', { className: 'aiosn-decision-irreversible' }, t('chat.decisionIrreversible')),
      )
    }

    // ── Reusable chat composer ──────────────────────────────────────────────
    // The ONE big DeepSeek-style composer card: one rounded elevated card with
    // a borderless auto-growing textarea, round attach/mic/stop/send controls
    // and chip selectors. ChatSurface renders it for every chat container that
    // has a composer: the Open Chat full-height side overlay (variant
    // 'overlay'), the Chat+Browser / Chat+Canvas / content-split panes
    // (variant 'split') and the Player Mode chat panel (variant 'player').
    // The compact Voice chat panel renders ChatSurface without a composer.
    // Fully presentational (state and handlers are props) so the same component
    // relocates with its surface and can be docked left or right.
    function ChatComposer({
      t, variant = 'split', draft, onDraftChange, onSend, inputRef, fileRef, onPickImage, attachment, onRemoveImage,
      sessionOptions = [], sessionValue = '', sessionDisabled = false, onSessionChange, sessionId = '',
      showMic = false, micActive = false, micStatus = '', micAriaLabel, micTitle, onMicDown, onMicUp, onMicCancel, onMicLost, onMicClick,
      running = false, onStop, sending = false, sendDisabled = false,
    }) {
      const isPlayer = variant === 'player'
      const isOverlay = variant === 'overlay'
      const isBrowserCapture = Boolean(attachment && attachment.source === 'browser')
      const attachmentTitle = isBrowserCapture ? t('browser.screenshotAttached') : t('chat.attachedImage')
      const placeholder = t('chat.placeholder')
      const sendLabel = sending ? t('chat.sending') : t('chat.send')
      const inputMax = isOverlay ? 132 : 120
      const variantClass = isPlayer ? ' aiosn-player-composer-card' : isOverlay ? ' aiosn-overlay-composer-card' : ' aiosn-split-composer-card'
      const variantAttrs = isPlayer
        ? { 'data-aiosn-player-composer': 'player' }
        : isOverlay
          ? { 'data-aiosn-overlay-composer': 'overlay' }
          : { 'data-aiosn-split-composer': 'split' }
      // Auto-grow the borderless textarea from one row to ~5 rows, then scroll.
      useEffect(() => {
        const input = inputRef && inputRef.current
        if (!input || !input.style) return
        input.style.height = 'auto'
        const next = Math.min(inputMax, Math.max(36, Number(input.scrollHeight) || 36))
        input.style.height = next + 'px'
        input.style.overflowY = (Number(input.scrollHeight) || 0) > inputMax ? 'auto' : 'hidden'
      }, [draft, inputRef, inputMax])
      return h('form', Object.assign({
        className: 'aiosn-composer-card' + variantClass,
        onSubmit: (event) => { event.preventDefault(); void onSend(event) },
        'data-aiosn-composer': 'card',
        'data-aiosn-composer-variant': variant,
      }, variantAttrs),
        attachment && h('div', { className: 'aiosn-chat-attachment', 'aria-label': attachmentTitle },
          h('img', { className: 'aiosn-chat-attachment-thumb', src: attachment.dataUrl, alt: attachment.label || (isBrowserCapture ? t('browser.screenshotAlt') : t('chat.attachedImage')) }),
          h('div', { className: 'aiosn-chat-attachment-copy' },
            h('strong', null, attachmentTitle),
            attachment.label && h('span', null, attachment.label),
          ),
          h('button', { type: 'button', className: 'aiosn-composer-chip', onClick: onRemoveImage }, isBrowserCapture ? t('browser.removeScreenshot') : t('chat.removeImage')),
        ),
        h('textarea', {
          ref: inputRef, className: 'aiosn-composer-input', rows: 1, value: draft,
          placeholder, 'aria-label': placeholder,
          'data-aiosn-composer-input': variant,
          'data-aiosn-player-input': isPlayer ? 'true' : undefined,
          onChange: (event) => onDraftChange(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void onSend() }
          },
        }),
        onPickImage && h('input', { ref: fileRef, type: 'file', accept: 'image/*', hidden: true, onChange: onPickImage }),
        h('div', { className: 'aiosn-composer-row' },
          h('div', { className: 'aiosn-composer-tools' },
            onPickImage && h('button', {
              type: 'button', className: 'aiosn-composer-circle aiosn-chat-attach',
              'aria-label': t('chat.attachImage'), title: t('chat.attachImage'),
              'data-aiosn-chat-attach': variant,
              onClick: () => { const input = fileRef && fileRef.current; if (input) { input.value = ''; input.click() } },
            }, h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d: 'M8 3v10M3 8h10' }))),
            sessionId && h('span', { className: 'aiosn-composer-session' },
              h('select', {
                id: sessionId, className: 'aiosn-select', 'aria-label': t('chat.session'),
                'data-aiosn-session-select': variant,
                value: sessionValue, disabled: sessionDisabled,
                onChange: (event) => { if (typeof onSessionChange === 'function') onSessionChange(event.target.value) },
              }, sessionOptions.length === 0
                ? h('option', { value: '' }, t('chat.noSession'))
                : sessionOptions.map((row) => h('option', { key: row.id, value: row.id }, row.label))),
            ),
          ),
          h('div', { className: 'aiosn-composer-actions' },
            showMic && micStatus && h('span', { className: 'aiosn-composer-mic-state', role: 'status', 'aria-live': 'polite' }, micStatus),
            showMic && h('button', {
              type: 'button', className: 'aiosn-composer-circle aiosn-chat-mic' + (micActive ? ' is-active' + (isPlayer ? ' is-recording' : '') : ''),
              'aria-label': micAriaLabel || t('home.pttAria'), title: micTitle || t('home.pttLabel'),
              'aria-pressed': micActive ? 'true' : 'false', 'data-aiosn-chat-mic': variant, 'data-testid': 'aios-chat-mic',
              onClick: onMicClick, onPointerDown: onMicDown, onPointerUp: onMicUp, onPointerCancel: onMicCancel, onLostPointerCapture: onMicLost,
            }, h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
              h('rect', { x: 9, y: 3, width: 6, height: 11, rx: 3 }),
              h('path', { d: 'M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7' }),
            )),
            running && h('button', {
              type: 'button', className: 'aiosn-composer-circle is-stop aiosn-chat-stop',
              'aria-label': t('chat.stop'), title: t('chat.stop'), 'data-aiosn-chat-stop': variant,
              onClick: () => { if (typeof onStop === 'function') void onStop() },
            }, h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true }, h('rect', { x: 3, y: 3, width: 10, height: 10, rx: 3, fill: 'currentColor' }))),
            h('button', {
              type: 'submit', className: 'aiosn-composer-send aiosn-chat-send' + (sending ? ' is-busy' : ''),
              'aria-label': sendLabel, title: sendLabel,
              'aria-busy': sending ? 'true' : 'false',
              disabled: sendDisabled || sending,
            }, sending
              ? h('svg', { className: 'aiosn-composer-send-spinner', viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true },
                  h('circle', { cx: 8, cy: 8, r: 5.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeDasharray: '20 15' }))
              : h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true }, h('path', { d: 'M8.3125 0.980183C8.66767 1.0531 8.97902 1.20418 9.2627 1.43233C9.48724 1.61297 9.73029 1.85793 9.97949 2.10714L14.707 6.83468L13.293 8.24874L9 3.95577V15.0417H7V3.95577L2.70703 8.24874L1.29297 6.83468L6.02051 2.10714C6.26971 1.85793 6.51277 1.61297 6.7373 1.43233C6.97662 1.23986 7.28445 1.04402 7.6875 0.980183C7.8973 0.947006 8.1031 0.95516 8.3125 0.980183Z', fill: 'currentColor' }))),
          ),
        ),
      )
    }

    // ── Reusable chat thread ──────────────────────────────────────────────────
    // The ONLY place chat transcripts render: `.aiosn-chat-messages`, the
    // message rows with FormattedChatText, empty/connecting/running/error
    // states, decision cards/strip, the compact voice empty state and the
    // auto-scroll list ref. No chat container builds its own message loop.
    function ChatThread({
      t, compact, voiceActive, listRef, sessionId, scoped, scopeReady, hostScoped, hostEmptyKey,
      options, canStartConversation, creatingSession, onStartConversation, messages, active, labelForSession,
      running, ready, error, decisionCards, decisionStrip,
    }) {
      const voiceStage = h('div', { className: 'aiosn-voice-stage' + (voiceActive ? ' is-active' : ''), 'aria-hidden': true },
        h('span', { className: 'aiosn-voice-stage-ring' }),
        h('span', { className: 'aiosn-voice-stage-core' }, h(AppGlyph, { kind: 'chat', size: 30 })),
      )
  // Modern transcript: the assistant is plain full-width narration (no bubble,
  // no border, no repeated role label); only the user gets a soft bubble.
  const normalRow = (message) => h('div', { key: message.id, className: 'aiosn-chat-row is-' + message.role },
    message.role === 'user'
      ? h('div', { className: 'aiosn-chat-bubble' },
          h('div', { className: 'aiosn-chat-text' }, h(FormattedChatText, { text: message.text })),
        )
      : h('div', { className: 'aiosn-chat-text' }, h(FormattedChatText, { text: message.text })),
  )
      const compactRow = (message) => h('div', { key: message.id, className: 'aiosn-chat-row is-' + message.role },
        h('div', { className: 'aiosn-chat-bubble' },
          h('div', { className: 'aiosn-chat-text' }, h(FormattedChatText, { text: message.text })),
        ),
      )
      return h(React.Fragment, null,
        h('div', { className: 'aiosn-chat-messages', ref: listRef, role: 'log', 'aria-live': 'polite' },
          compact
            ? (messages.length === 0
                ? h(React.Fragment, null, voiceStage, decisionCards)
                : h(React.Fragment, null, messages.map(compactRow), decisionCards))
            : (!sessionId
                ? h('div', { className: 'aiosn-chat-empty' },
                    !scoped ? t('chat.noSession')
                      : !scopeReady ? t(hostScoped ? 'chat.hostWorkspacePending' : 'chat.profileWorkspacePending')
                        : options.length === 0 ? t(hostScoped ? hostEmptyKey : 'chat.noProfileSession') : t('chat.noSession'),
                    canStartConversation && h('button', {
                      type: 'button', className: 'aiosn-primary-btn', disabled: creatingSession,
                      onClick: () => { void onStartConversation() },
                    }, t('chat.newConversation')),
                  )
                : messages.length === 0 ? h('div', { className: 'aiosn-chat-empty' }, ready ? t('chat.empty') : t('chat.connecting'))
                  : messages.map(normalRow)),
          !compact && running && h('div', { className: 'aiosn-chat-row is-assistant' }, h('div', { className: 'aiosn-chat-bubble is-pending' }, t('chat.thinking'))),
          !compact && error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
          !compact && decisionCards,
        ),
        decisionStrip && h('div', { className: 'aiosn-chat-decision-strip-wrap' }, decisionStrip),
      )
    }

    // ── Reusable chat surface ─────────────────────────────────────────────────
    // ONE chat container component used at every chat spot:
    //   • 'open-chat' — the Open Chat full-height side overlay's transcript +
    //     insights panels (Trajectory/Statistics/Reasoning/Container); the
    //     brand header/pills live in the overlay head and its ChatComposer
    //     ('overlay' variant) is pinned at the bottom of the overlay.
    //   • 'split'     — Browser, Canvas and every content-split companion chat
    //     pane (incl. pinned game chats); transcript + its own ChatComposer
    //     ('split' variant), Browser captures shown as its pending attachment.
    //   • 'compact'   — the docked Voice chat side panel (slim voice header,
    //     voicePrompt consumption, no composer).
    //   • 'player'    — the Player Mode chat panel; transcript + ChatComposer
    //     ('player' variant, DSH dictation mic).
    // It owns session binding/retain, thread state, decision cards, voicePrompt
    // consumption, its own send/stop (each pane drives its own session), the
    // docs-pin reminder in submitText, and the composer state (draft, picked
    // image, Player dictation; the overlay mic uses Desktop's hold-to-speak
    // micControls).
    function ChatSurface({
      t, sessions, speech, variant = 'split', surfaceKey = '', insights = false,
      initialSessionId, pinnedSessionId, pinnedSessionLabel,
      voicePrompt, onVoicePromptConsumed,
      attachedImage, onAttachedImageConsumed, micControls,
      onAssistantReply, windowControls, voiceActive, voiceMuted, onToggleMute,
      getConversation, onOpenApp, sessionScope, onNewSession,
      view: controlledView, onViewChange, sessionId: controlledSessionId, onSessionChange,
    }) {
      const compact = variant === 'compact'
      const player = variant === 'player'
      const overlay = variant === 'open-chat'
      const scoped = sessionScope !== undefined
      const sessionFilter = scoped ? sessionScope : undefined
      const scopeReady = !scoped || Array.isArray(sessionScope) || (sessionScope && sessionScope.ready === true) || (typeof sessionScope === 'string' && sessionScope !== '')
      // Stable identity for the chat scope: callers may pass a fresh scope
      // object each render (e.g. a pinned game chat's scope or a Player chat
      // scope), so effects key on its CONTENTS instead of object identity to
      // avoid re-subscribing/re-reading on every render.
      const scopeKey = Array.isArray(sessionScope)
        ? 'ids:' + sessionScope.join('|')
        : (sessionScope && typeof sessionScope === 'object'
            ? 'obj:' + (Array.isArray(sessionScope.ids) ? sessionScope.ids.join('|') : '') + ':' + String(sessionScope.ready === true) + ':' + String(sessionScope.workspaceId || '') + ':' + String(sessionScope.mainSessionId || '')
            : 'str:' + String(sessionScope === undefined ? '' : sessionScope))
      // Host scope names the main-view host conversation; open on it by default
      // (an explicit handoff target, e.g. an Agents row, still wins).
      const scopeInitialSessionId = typeof initialSessionId === 'string' && initialSessionId
        ? initialSessionId
        : (scoped && sessionScope && typeof sessionScope === 'object' && typeof sessionScope.mainSessionId === 'string' ? sessionScope.mainSessionId : '')
      const [options, setOptions] = useState(() => readSessionRows(sessions, sessionFilter))
      const [localSessionId, setLocalSessionId] = useState(() => {
        const rows = readSessionRows(sessions, sessionFilter)
        if (scopeInitialSessionId && (!scoped || rows.some((row) => row.id === scopeInitialSessionId))) return scopeInitialSessionId
        const main = rows.find((row) => row.origin === 'main') || rows[0]
        return main ? main.id : ''
      })
      // The Open Chat side overlay's session is controlled by the Desktop shell
      // (openChatSessionId) so the tile, footer Chat launcher, Menu entry, voice
      // command and Agents handoff can select a target session. Every other
      // surface (Browser, Canvas, content-split windows, Player, compact voice)
      // keeps its own local session; pinned game chats are fixed to their scope.
      const sessionControlled = typeof onSessionChange === 'function'
      const sessionId = sessionControlled ? (typeof controlledSessionId === 'string' ? controlledSessionId : '') : localSessionId
      const setSessionId = sessionControlled ? onSessionChange : setLocalSessionId
      const [creatingSession, setCreatingSession] = useState(false)
      const scopeRef = useRef(scopeKey)
      const [messages, setMessages] = useState([])
      const [running, setRunning] = useState(false)
      const [ready, setReady] = useState(false)
      // Composer state for every surface that renders a ChatComposer: draft,
      // locally attached image, and (Player) dictation. Browser captures arrive
      // as controlled `attachedImage` props so the Browser pane's own composer
      // shows the preview and sends it with the next message.
      const [draft, setDraft] = useState('')
      const [error, setError] = useState('')
      // Open Chat's view is controlled by the Desktop shell so the five pills
      // can render in the window's brand header.
      const [localView, setLocalView] = useState('chat')
      const controlledViewActive = typeof controlledView === 'string' && OPEN_CHAT_TABS.some((tab) => tab.id === controlledView) && typeof onViewChange === 'function'
      const view = controlledViewActive ? controlledView : localView
      const setView = controlledViewActive ? onViewChange : setLocalView
      const [conversationBinding, setConversationBinding] = useState(null)
      const [docsPin, setDocsPin] = useState('')
      const referenceRef = useRef(null)
      const listRef = useRef(null)
      const lastVoicePromptRef = useRef(0)
      const voiceTurnRef = useRef({ pending: false, baselineId: '' })
      const [composerImage, setComposerImage] = useState(null)
      const composerInputRef = useRef(null)
      const composerFileRef = useRef(null)
      const composerImageSeqRef = useRef(0)
      const [decisionState, setDecisionState] = useState({ status: 'idle', artifacts: [], busy: '', notice: '', error: '' })
      const openDecisionKey = decisionState.artifacts
        .map((artifact) => (Array.isArray(artifact.decisions) ? artifact.decisions : [])
          .filter((decision) => decision && decision.status === 'open')
          .map((decision) => artifact.id + ':' + decision.id)
          .join(','))
        .join('|')
      const [micState, setMicState] = useState('idle')
      const micRef = useRef({ runId: 0, capture: null, abort: null, speech: null, provider: null, language: 'auto', maxDuration: 60, maxAudioBytes: 4 * 1024 * 1024, timer: null, started: false, stopping: false, stopRequested: false })
      const hostScoped = Boolean(scoped && sessionScope && typeof sessionScope === 'object' && sessionScope.host === true)
      const hostWorkspaceKnown = Boolean(hostScoped && sessionScope && typeof sessionScope.workspaceId === 'string' && sessionScope.workspaceId)
      const canStartConversation = scoped && scopeReady && (!hostScoped || hostWorkspaceKnown) && typeof onNewSession === 'function'
      const hostEmptyKey = scopeReady ? (hostWorkspaceKnown ? 'chat.noHostSession' : 'chat.hostWorkspaceUnavailable') : 'chat.hostWorkspacePending'

      useEffect(() => {
        const sync = () => setOptions(readSessionRows(sessions, sessionFilter))
        sync()
        if (!sessions || !sessions.list || typeof sessions.list.subscribe !== 'function') return undefined
        return sessions.list.subscribe(sync)
      }, [sessions, scopeKey, scoped])
      useEffect(() => {
        if (sessionId) return
        // Prefer the scope's named main-view session (host chat scope) before
        // falling back to the first main-origin session.
        const preferred = scopeInitialSessionId && options.some((row) => row.id === scopeInitialSessionId) ? options.find((row) => row.id === scopeInitialSessionId) : null
        const main = preferred || options.find((row) => row.origin === 'main') || options[0]
        if (main) setSessionId(main.id)
      }, [options, sessionId])
      const loadDecisions = useCallback(async () => {
        try {
          const response = await fetch('/api/aios-chat/decisions', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          }
          setDecisionState((current) => ({
            ...current,
            status: 'ready',
            artifacts: Array.isArray(payload.artifacts) ? payload.artifacts : [],
            error: '',
          }))
        } catch (problem) {
          setDecisionState((current) => ({
            ...current,
            status: 'error',
            error: t('chat.decisionLoadError', { message: problem instanceof Error ? problem.message : String(problem) }),
          }))
        }
      }, [t])
      useEffect(() => { void loadDecisions() }, [loadDecisions])
      useEffect(() => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return undefined
        const refresh = () => { void loadDecisions() }
        const visible = () => { if (document.visibilityState === 'visible') refresh() }
        window.addEventListener('focus', refresh)
        window.addEventListener('aios-decisions-changed', refresh)
        document.addEventListener('visibilitychange', visible)
        const timer = window.setInterval(() => {
          if (document.visibilityState === 'visible') refresh()
        }, 30000)
        return () => {
          window.clearInterval(timer)
          window.removeEventListener('focus', refresh)
          window.removeEventListener('aios-decisions-changed', refresh)
          document.removeEventListener('visibilitychange', visible)
        }
      }, [loadDecisions])
      useEffect(() => {
        if (view === 'chat') void loadDecisions()
      }, [view, loadDecisions])
      const recordDecision = async (file, decisionId, optionId, optionLabel) => {
        if (decisionState.busy) return
        setDecisionState((current) => ({ ...current, busy: decisionId + ':' + optionId, notice: '', error: '' }))
        try {
          const response = await fetch('/api/aios-chat/decisions', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ file, decisionId, optionId }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          }
          setDecisionState((current) => ({
            ...current,
            busy: '',
            notice: t('chat.decisionRecorded', { decisionId, option: optionLabel || optionId }),
            error: '',
          }))
          if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('aios-decisions-changed'))
          }
          await loadDecisions()
        } catch (problem) {
          setDecisionState((current) => ({
            ...current,
            busy: '',
            notice: '',
            error: t('chat.decisionError', { message: problem instanceof Error ? problem.message : String(problem) }),
          }))
        }
      }
      useEffect(() => {
        if (scopeRef.current === scopeKey) return
        scopeRef.current = scopeKey
        const rows = readSessionRows(sessions, sessionScope)
        if (sessionId && rows.some((row) => row.id === sessionId)) return
        const preferred = scopeInitialSessionId && rows.some((row) => row.id === scopeInitialSessionId) ? scopeInitialSessionId : ''
        const main = preferred ? rows.find((row) => row.id === preferred) : (rows.find((row) => row.origin === 'main') || rows[0])
        setSessionId(main ? main.id : '')
      }, [scopeKey, sessions, initialSessionId, sessionId])

      useEffect(() => {
        let cancelled = false
        setMessages([])
        setRunning(false)
        setReady(false)
        setError('')
        if (!sessionId || !sessions || typeof sessions.retain !== 'function') return undefined
        let reference
        try {
          reference = sessions.retain(sessionId, { source: 'gateway', connection: true, facets: { conversation: true } })
        } catch (problem) {
          setError(problem instanceof Error ? problem.message : String(problem))
          return undefined
        }
        referenceRef.current = reference
        const binding = reference.binding
        setConversationBinding(binding)
        const sync = () => {
          if (cancelled) return
          try {
            const source = binding.eventSource.getSnapshot()
            const snapshot = binding.session.getSnapshot()
            setMessages(readChatMessages(source.entries))
            setRunning(snapshot.running === true)
            setReady(true)
          } catch (problem) {
            setError(problem instanceof Error ? problem.message : String(problem))
          }
        }
        let offEvents = () => {}
        let offSession = () => {}
        try {
          offEvents = binding.eventSource.subscribe(sync)
          offSession = binding.session.subscribe(sync)
          sync()
        } catch (problem) {
          setError(problem instanceof Error ? problem.message : String(problem))
        }
        return () => {
          cancelled = true
          try { offEvents() } catch (problem) { /* ignore */ }
          try { offSession() } catch (problem) { /* ignore */ }
          if (referenceRef.current === reference) referenceRef.current = null
          if (referenceRef.current === null) setConversationBinding(null)
          try { reference.release() } catch (problem) { /* ignore */ }
        }
      }, [sessionId, sessions])

      useEffect(() => {
        const list = listRef.current
        if (list) list.scrollTop = list.scrollHeight
      }, [messages, running, openDecisionKey, decisionState.notice])

      const trajectoryState = useConversationTarget(getConversation, conversationBinding, 'trajectory', Boolean(insights) && view === 'trajectory')
      const statsState = useConversationTarget(getConversation, conversationBinding, 'stats', Boolean(insights) && view === 'statistics')
      const pinRow = options.find((row) => row.id === sessionId)
      const pinCwd = pinRow && pinRow.cwd ? pinRow.cwd : ''
      const pinWorkspaceId = pinRow && pinRow.workspaceId ? pinRow.workspaceId : ''

      useEffect(() => {
        let cancelled = false
        if (!sessionId) { setDocsPin(''); return undefined }
        const params = new URLSearchParams()
        params.set('sessionId', sessionId)
        if (pinCwd) params.set('cwd', pinCwd)
        if (pinWorkspaceId) params.set('workspaceId', pinWorkspaceId)
        fetch('/api/aios-chat/container?' + params.toString(), { credentials: 'same-origin', headers: { accept: 'application/json' } })
          .then((response) => response.ok ? response.json() : null)
          .then((payload) => {
            if (!cancelled) setDocsPin(payload && payload.pin && typeof payload.pin.docsRepo === 'string' ? payload.pin.docsRepo : '')
          })
          .catch(() => { if (!cancelled) setDocsPin('') })
        return () => { cancelled = true }
      }, [sessionId, pinCwd, pinWorkspaceId])

      const submitText = async (text, image) => {
        const content = String(text || '').trim()
        const reference = referenceRef.current
        const attachment = image && typeof image.data === 'string' && image.data ? image : null
        if ((!content && !attachment) || !reference) return false
        setError('')
        try {
          const parts = []
          if (attachment) {
            parts.push({
              type: 'image',
              mediaType: attachment.mediaType || 'image/jpeg',
              data: attachment.data,
              ...(attachment.name ? { name: attachment.name } : {}),
            })
          }
          if (content) {
            const docsReminder = docsPin
              ? '<system-reminder>Container pin for this session: ' + docsPin + ' is the authoritative docs repository and source of truth. Prefer it over other documentation and memory; if it does not answer, say what is missing instead of guessing.</system-reminder>\n\n'
              : ''
            parts.push({ type: 'text', text: docsReminder + content })
          }
          const result = await reference.binding.session.prompt(parts, 'queue')
          if (result && result.ok === false) throw new Error(result.error && result.error.message ? result.error.message : 'prompt refused')
          return true
        } catch (problem) {
          if (content) setDraft(content)
          setError(t('chat.error', { message: problem instanceof Error ? problem.message : String(problem) }))
          return false
        }
      }
      // Composer send for every surface that renders a ChatComposer: the Open
      // Chat overlay, Chat+Browser, Chat+Canvas, every content-split pane and
      // Player Mode. Plain prompt through submitText with the pending image (a
      // locally attached image, or the Browser capture passed in as
      // attachedImage); Enter and Send both land here and Stop cancels through
      // stop().
      const pendingImage = attachedImage && typeof attachedImage.data === 'string' && attachedImage.data
        ? attachedImage
        : (composerImage && typeof composerImage.data === 'string' && composerImage.data ? composerImage : null)
      const send = async (event) => {
        if (event) event.preventDefault()
        const text = draft.trim()
        const image = pendingImage
        if (!sessionId || (!text && !image)) return
        setDraft('')
        const outcome = await submitText(text || t('browser.screenshotPrompt'), image)
        if (!outcome) return
        if (image && attachedImage && image === attachedImage) {
          if (typeof onAttachedImageConsumed === 'function') onAttachedImageConsumed()
        } else if (image && image === composerImage) {
          setComposerImage(null)
        }
      }
      const pickComposerImage = (event) => {
        const file = event && event.target && event.target.files && event.target.files[0] ? event.target.files[0] : null
        if (event && event.target) event.target.value = ''
        if (!file || !/^image\//.test(file.type || '')) return
        const reader = new FileReader()
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : ''
          if (!dataUrl) return
          composerImageSeqRef.current += 1
          prepareScreenshotAttachment(dataUrl, file.name || t('chat.attachImage'), composerImageSeqRef.current)
            .then((attachment) => { setComposerImage(attachment); setError('') })
            .catch((problem) => { setError(t('chat.imageFailed', { message: problem instanceof Error ? problem.message : String(problem) })) })
        }
        reader.onerror = () => setError(t('chat.imageFailed', { message: reader.error && reader.error.message ? reader.error.message : 'read failed' }))
        reader.readAsDataURL(file)
      }
      const removeComposerImage = () => {
        if (attachedImage) {
          if (typeof onAttachedImageConsumed === 'function') onAttachedImageConsumed()
          return
        }
        if (composerImage) setComposerImage(null)
      }
      // Voice chat (hold-to-speak mic): the docked Voice chat side panel's
      // compact surface consumes voicePrompt and speaks the reply.
      useEffect(() => {
        if (!voicePrompt || !voicePrompt.id || !ready) return
        if (lastVoicePromptRef.current === voicePrompt.id) return
        if (!referenceRef.current) return
        lastVoicePromptRef.current = voicePrompt.id
        if (typeof onVoicePromptConsumed === 'function') onVoicePromptConsumed(voicePrompt.id)
        const baselineId = messages.length > 0 ? messages[messages.length - 1].id : ''
        voiceTurnRef.current = { pending: true, baselineId }
        void submitText(VOICE_MODE_PREFIX + voicePrompt.text).then((ok) => {
          if (!ok && voiceTurnRef.current.pending) voiceTurnRef.current.pending = false
        })
      }, [voicePrompt, ready, messages, onVoicePromptConsumed])
      useEffect(() => {
        const pending = voiceTurnRef.current
        if (!pending.pending || !onAssistantReply || running) return
        let lastAssistant = null
        for (let i = messages.length - 1; i >= 0; i -= 1) {
          if (messages[i].role === 'assistant') { lastAssistant = messages[i]; break }
        }
        if (!lastAssistant || lastAssistant.id === pending.baselineId) return
        pending.pending = false
        void onAssistantReply(lastAssistant.text)
      }, [messages, running, onAssistantReply])
      const stop = async () => {
        const reference = referenceRef.current
        if (!reference) return
        try { await reference.binding.session.cancel() } catch (problem) { console.error('AI OS desktop chat stop failed', problem) }
      }
      // Player composer dictation: record with the shared VoiceRecorder,
      // transcribe through the same DSH speech Remote the native composer uses,
      // and insert the transcript into the player draft.
      const resolveSpeechService = () => {
        try { return typeof speech === 'function' ? speech() : speech } catch (error) { return null }
      }
      const cancelDictation = () => {
        const active = micRef.current
        active.runId += 1
        if (active.timer) { window.clearTimeout(active.timer); active.timer = null }
        if (active.abort) { try { active.abort.abort() } catch (error) { /* ignore */ } active.abort = null }
        const capture = active.capture
        active.capture = null
        active.started = false
        active.stopping = false
        active.stopRequested = false
        if (capture) void capture.dispose().catch(() => undefined)
        setMicState('idle')
      }
      const finishDictation = async () => {
        const active = micRef.current
        const capture = active.capture
        if (!capture) return
        if (!active.started) { active.stopRequested = true; return }
        if (active.stopping) return
        active.stopping = true
        if (active.timer) { window.clearTimeout(active.timer); active.timer = null }
        const runId = active.runId
        const speechService = active.speech
        const provider = active.provider
        const abort = active.abort
        setError('')
        setMicState('transcribing')
        try {
          const audio = await capture.stop(active.maxDuration)
          if (runId !== micRef.current.runId) return
          if (audio.byteLength > active.maxAudioBytes) throw new VoiceCaptureError('tooLarge')
          const transcript = await speechTranscribe(speechService, {
            audioBase64: voiceAudioBase64(audio),
            providerId: provider && provider.id,
            language: active.language || 'auto',
          }, abort && abort.signal)
          if (runId !== micRef.current.runId) return
          const text = transcript && typeof transcript.text === 'string' ? transcript.text.trim() : ''
          if (!text) { setError(t('chat.micEmpty')); return }
          setDraft((current) => {
            const trimmed = String(current || '').replace(/\s+$/, '')
            return trimmed ? trimmed + ' ' + text : text
          })
          window.setTimeout(() => {
            try { if (composerInputRef.current) composerInputRef.current.focus() } catch (error) { /* focus best effort */ }
          }, 0)
        } catch (error) {
          if (runId === micRef.current.runId) setError(speechFailureText(error, t))
        } finally {
          if (runId === micRef.current.runId) {
            active.capture = null
            active.abort = null
            active.started = false
            active.stopping = false
            active.stopRequested = false
            setMicState('idle')
            try { await capture.dispose() } catch (error) { /* ignore */ }
          }
        }
      }
      const startDictation = async () => {
        const active = micRef.current
        if (micState !== 'idle') return
        active.runId += 1
        const runId = active.runId
        active.started = false
        active.stopping = false
        active.stopRequested = false
        active.capture = null
        active.abort = null
        if (active.timer) { window.clearTimeout(active.timer); active.timer = null }
        setError('')
        setMicState('requesting')
        const speechService = resolveSpeechService()
        if (!speechService || typeof speechService.transcribe !== 'function' || typeof speechService.catalog !== 'function') {
          setMicState('idle')
          setError(t('chat.micUnavailable'))
          return
        }
        active.speech = speechService
        active.abort = new AbortController()
        const capture = new VoiceRecorder((captureError) => {
          if (active.runId !== runId) return
          active.runId += 1
          active.capture = null
          active.started = false
          active.stopping = false
          if (active.timer) { window.clearTimeout(active.timer); active.timer = null }
          if (active.abort) { try { active.abort.abort() } catch (error) { /* ignore */ } active.abort = null }
          setMicState('idle')
          setError(speechFailureText(captureError, t))
        })
        active.capture = capture
        // Request the microphone synchronously in the click gesture; the
        // speech catalog is fetched in parallel, never before the mic request.
        const capturePromise = capture.start()
        const catalogPromise = speechCatalog(speechService).then(
          (value) => ({ value }),
          (catalogError) => ({ error: catalogError }),
        )
        try {
          await capturePromise
        } catch (captureError) {
          await capture.dispose().catch(() => undefined)
          if (runId === active.runId) {
            active.capture = null
            active.abort = null
            setMicState('idle')
            setError(speechFailureText(captureError, t))
          }
          return
        }
        if (runId !== active.runId) { await capture.dispose().catch(() => undefined); return }
        const catalogResult = await catalogPromise
        if (runId !== active.runId) { await capture.dispose().catch(() => undefined); return }
        if (catalogResult.error) {
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          if (runId === active.runId) { setMicState('idle'); setError(speechFailureText(catalogResult.error, t)) }
          return
        }
        const catalog = catalogResult.value
        if (!catalog || !Array.isArray(catalog.providers)) {
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          if (runId === active.runId) { setMicState('idle'); setError(t('chat.micUnavailable')) }
          return
        }
        const selected = catalog.providers.find((provider) => provider && provider.id === (catalog.selection && catalog.selection.providerId)) || null
        let provider = speechProviderCanRecord(selected) ? selected : null
        if (!provider) provider = catalog.providers.find(speechProviderCanRecord) || null
        if (!provider) {
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          if (runId === active.runId) {
            setMicState('idle')
            const signIn = selected && selected.preparation && selected.preparation.phase === 'unavailable'
            setError(t(signIn ? 'voice.errorSignIn' : 'chat.micUnavailable'))
          }
          return
        }
        active.provider = provider
        active.language = catalog.selection && typeof catalog.selection.language === 'string' ? catalog.selection.language : 'auto'
        active.maxDuration = Math.max(1, Math.min(Number(catalog.maxDurationSeconds) || 60, 120))
        active.maxAudioBytes = Number(catalog.maxAudioBytes) || 4 * 1024 * 1024
        active.started = true
        if (active.stopRequested) { void finishDictation(); return }
        setMicState('listening')
        active.timer = window.setTimeout(() => { if (runId === active.runId) void finishDictation() }, active.maxDuration * 1000)
      }
      useEffect(() => () => {
        const active = micRef.current
        active.runId += 1
        if (active.timer) window.clearTimeout(active.timer)
        if (active.abort) { try { active.abort.abort() } catch (error) { /* ignore */ } }
        if (active.capture) void active.capture.dispose().catch(() => undefined)
      }, [])

      const startNewConversation = async () => {
        if (creatingSession || typeof onNewSession !== 'function') return
        setCreatingSession(true)
        setError('')
        try {
          const next = await onNewSession()
          if (next) setSessionId(next)
        } catch (problem) {
          setError(t('chat.newConversationFailed', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          setCreatingSession(false)
        }
      }
      const active = options.find((row) => row.id === sessionId)
      const showMic = typeof speech !== 'undefined' && speech !== null
      let lastAssistantMessage = null
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i].role === 'assistant') { lastAssistantMessage = messages[i]; break }
      }
      // A game window pins its chat to the game's conversation and shows the
      // game-facing label instead of the session's raw DSH title.
      const labelForSession = (row) => row && pinnedSessionLabel && pinnedSessionId && row.id === pinnedSessionId ? pinnedSessionLabel : (row ? row.title : '')
      const openDecisions = []
      for (const artifact of decisionState.artifacts) {
        for (const decision of (Array.isArray(artifact.decisions) ? artifact.decisions : [])) {
          if (decision && decision.status === 'open') openDecisions.push({ artifact, decision })
        }
      }
      const decisionCards = (openDecisions.length > 0 || decisionState.notice || decisionState.error) && h('div', { className: 'aiosn-chat-decisions' },
        decisionState.notice && h('div', { className: 'aiosn-decision-notice', role: 'status' }, decisionState.notice),
        decisionState.error && h('div', { className: 'aiosn-decision-error', role: 'alert' }, decisionState.error),
        openDecisions.map(({ artifact, decision }) => h(DecisionCard, {
          key: artifact.file + ':' + decision.id,
          t,
          artifact,
          decision,
          disabled: Boolean(decisionState.busy),
          saving: decisionState.busy.split(':')[0] === decision.id,
          onDecide: (file, decisionId, optionId, optionLabel) => { void recordDecision(file, decisionId, optionId, optionLabel) },
        })),
      )
      const decisionStrip = openDecisions.length > 0 && h('div', { className: 'aiosn-chat-decision-strip' },
        h('span', null, t('chat.decisionWaiting', { count: String(openDecisions.length) })),
        h('button', {
          type: 'button', className: 'aiosn-composer-chip',
          onClick: () => { const list = listRef.current; if (list) list.scrollTop = list.scrollHeight },
        }, t('chat.decisionReview')),
      )
      const selectNode = h('select', {
        id: 'aiosn-voice-session',
        className: 'aiosn-select aiosn-voice-select',
        'aria-label': t('chat.session'),
        value: sessionId,
        onChange: (event) => setSessionId(event.target.value),
      }, options.length === 0 ? h('option', { value: '' }, t('chat.noSession')) : options.map((row) => h('option', { key: row.id, value: row.id }, labelForSession(row))))
      const threadProps = {
        t, voiceActive, listRef, sessionId, scoped, scopeReady, hostScoped, hostEmptyKey, options,
        canStartConversation, creatingSession, onStartConversation: startNewConversation, messages, active,
        labelForSession, running, ready, error, decisionCards, decisionStrip,
      }
      const playerMicRecording = micState === 'listening' || micState === 'requesting'
      // The composer's session select id is unique per surface (open-chat,
      // chat-browser, chat-canvas, window:<winId>, player-chat) so multiple
      // windows/panes never emit duplicate DOM ids; the compact voice header
      // keeps its own aiosn-voice-session select.
      const composerSelectId = surfaceKey ? 'aiosn-session-' + String(surfaceKey).replace(/[^a-zA-Z0-9_-]+/g, '-') : ''
      const voiceMic = micControls && typeof micControls === 'object' ? micControls : null
      const composerVariant = player ? 'player' : overlay ? 'overlay' : 'split'

      return h('section', { className: 'aiosn-chat-pane' + (compact ? ' is-compact' : '') + (player ? ' is-player' : '') + (overlay ? ' is-overlay' : ''), 'aria-label': t('chat.title') },
        compact && h('header', { className: 'aiosn-pane-head is-compact' },
          selectNode,
          h('div', { className: 'aiosn-pane-controls' },
            onAssistantReply && h('button', {
              type: 'button', className: 'aiosn-winbtn',
              'aria-label': voiceMuted ? t('voice.unmute') : t('voice.mute'),
              title: voiceMuted ? t('voice.unmute') : t('voice.mute'),
              'aria-pressed': voiceMuted ? 'true' : 'false',
              onClick: onToggleMute,
            }, h(AppGlyph, { kind: voiceMuted ? 'mute' : 'volume', size: 17 })),
            onAssistantReply && h('button', {
              type: 'button', className: 'aiosn-winbtn',
              'aria-label': t('voice.speakLast'), title: t('voice.speakLast'),
              disabled: !lastAssistantMessage,
              onClick: () => { if (lastAssistantMessage) void onAssistantReply(lastAssistantMessage.text) },
            }, h(AppGlyph, { kind: 'speak', size: 17 })),
            windowControls,
          ),
        ),
        compact && h(ChatThread, Object.assign({}, threadProps, { compact: true })),
        compact && error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
        !compact && (!insights || view === 'chat') && h(React.Fragment, null,
          h(ChatThread, Object.assign({}, threadProps, { compact: false })),
          // Every chat container with a composer renders the SAME reusable
          // ChatComposer at its bottom: the Open Chat side overlay ('overlay'),
          // Browser/Canvas/content-split panes ('split') and the Player Mode
          // chat panel ('player'). The compact Voice panel has none.
          h(ChatComposer, {
            t, variant: composerVariant,
            draft, onDraftChange: setDraft, onSend: send,
            inputRef: composerInputRef, fileRef: composerFileRef, onPickImage: pickComposerImage,
            attachment: pendingImage, onRemoveImage: removeComposerImage,
            sessionId: player ? '' : composerSelectId,
            sessionOptions: options.map((row) => ({ id: row.id, label: labelForSession(row) })),
            sessionValue: sessionId, sessionDisabled: Boolean(pinnedSessionId),
            onSessionChange: (nextId) => setSessionId(nextId),
            showMic: player ? (showMic && Boolean(sessionId)) : Boolean(voiceMic),
            micActive: player ? playerMicRecording : Boolean(voiceMic && voiceMic.active),
            micStatus: player ? (micState === 'idle' ? '' : micState === 'requesting' ? t('chat.micRequesting') : micState === 'listening' ? t('chat.micListening') : t('chat.micTranscribing')) : '',
            micAriaLabel: player ? (playerMicRecording ? t('chat.micStop') : t('chat.micStart')) : (voiceMic && voiceMic.ariaLabel ? voiceMic.ariaLabel : t('home.pttAria')),
            micTitle: player ? (playerMicRecording ? t('chat.micStop') : t('chat.micStart')) : (voiceMic && voiceMic.title ? voiceMic.title : t('home.pttLabel')),
            onMicClick: player ? () => {
              if (micState === 'listening' || micState === 'requesting') { void finishDictation() }
              else if (micState === 'idle') { void startDictation() }
            } : undefined,
            onMicDown: !player && voiceMic ? voiceMic.onDown : undefined,
            onMicUp: !player && voiceMic ? voiceMic.onUp : undefined,
            onMicCancel: !player && voiceMic ? voiceMic.onCancel : undefined,
            onMicLost: !player && voiceMic ? voiceMic.onLost : undefined,
            running, onStop: stop,
            sending: false, sendDisabled: (!draft.trim() && !pendingImage) || !sessionId,
          }),
        ),
        !compact && insights && view === 'trajectory' && h(TrajectoryPanel, { t, state: trajectoryState }),
        !compact && insights && view === 'statistics' && h(StatisticsPanel, { t, state: statsState }),
        !compact && insights && view === 'reasoning' && h(ReasoningPanel, {
          key: 'reasoning-' + String(sessionId || ''),
          t, sessionId, options,
          binding: conversationBinding, getConversation, running,
          onSelectSession: (nextId) => setSessionId(nextId),
        }),
        !compact && insights && view === 'container' && h(ContainerPanel, {
          t, sessionId,
          workspaceId: active && active.workspaceId ? active.workspaceId : '',
          cwd: active && active.cwd ? active.cwd : '',
          onDocsPinChange: setDocsPin,
          onOpenWatchdog: typeof onOpenApp === 'function' ? () => onOpenApp('watchdog') : null,
          onOpenContainer: typeof onOpenApp === 'function' ? () => onOpenApp('container') : null,
        }),
      )
    }

    function getDesktopBrowserBridge() {
      const carrier = typeof globalThis !== 'undefined' ? globalThis.dshDesktop : undefined
      return carrier && carrier.protocolVersion === 1 && carrier.browser ? carrier.browser : undefined
    }

    function resolveBrowserAddress(input) {
      const raw = String(input || '').trim()
      if (!raw) return { ok: false, empty: true }
      let next = raw
      if (!/^https?:\/\//i.test(next)) {
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(next)) {
          return { ok: false, errorKey: 'browser.invalidProtocol' }
        }
        next = (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(next) ? 'http://' : 'https://') + next
      }
      try {
        const parsed = new URL(next)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return { ok: false, errorKey: 'browser.invalidProtocol' }
        }
        if (!parsed.hostname) return { ok: false, errorKey: 'browser.invalidUrl' }
        return { ok: true, url: parsed.href }
      } catch (error) {
        return { ok: false, errorKey: 'browser.invalidUrl' }
      }
    }

    function isNavigationAbort(value) {
      const message = value instanceof Error ? value.message : String(value)
      // A redirect, SPA route change, or newer navigation supersedes this load.
      return /ERR_ABORTED|\(-3\)/i.test(message)
    }

    function isWwwCertificateNameFailure(value, targetUrl) {
      const message = value instanceof Error ? value.message : String(value)
      if (!/ERR_CERT_COMMON_NAME_INVALID|\(-200\)/i.test(message)) return false
      try { return new URL(targetUrl).hostname.startsWith('www.') } catch (problem) { return false }
    }

    function prepareScreenshotAttachment(dataUrl, label, id) {
      return new Promise((resolve, reject) => {
        if (typeof Image === 'undefined' || typeof document === 'undefined') {
          reject(new Error('Image processing is unavailable.'))
          return
        }
        const image = new Image()
        image.onload = () => {
          try {
            const sourceWidth = image.naturalWidth || image.width || 1
            const sourceHeight = image.naturalHeight || image.height || 1
            const scale = Math.min(1, 1400 / sourceWidth, 1000 / sourceHeight)
            const width = Math.max(1, Math.round(sourceWidth * scale))
            const height = Math.max(1, Math.round(sourceHeight * scale))
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const context = canvas.getContext('2d')
            if (!context) throw new Error('A 2D canvas is not available.')
            context.drawImage(image, 0, 0, width, height)
            const prepared = canvas.toDataURL('image/jpeg', 0.86)
            const comma = prepared.indexOf(',')
            resolve({
              id, dataUrl: prepared, data: comma >= 0 ? prepared.slice(comma + 1) : '',
              mediaType: 'image/jpeg', name: 'browser-screenshot.jpg', label, width, height,
            })
          } catch (problem) { reject(problem) }
        }
        image.onerror = () => reject(new Error('Could not read the captured browser image.'))
        image.src = dataUrl
      })
    }

    function NativeBrowserFrame({ url, reloadToken, onTitleChange, onAddressChange, onErrorChange }) {
      const hostRef = useRef(null)
      const webviewRef = useRef(null)
      const desiredUrlRef = useRef(url)
      const previousRef = useRef({ url, reloadToken })
      const readyRef = useRef(false)
      const callbacksRef = useRef({})
      callbacksRef.current = { onTitleChange, onAddressChange, onErrorChange }

      useEffect(() => {
        const host = hostRef.current
        const bridge = getDesktopBrowserBridge()
        if (!host || !bridge) return undefined
        const abort = new AbortController()
        let webview = null
        let unsubscribeOpen
        let lease
        let disposed = false
        const reportError = (value) => {
          if (!disposed && callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange(value instanceof Error ? value.message : String(value))
        }
        const load = (target) => {
          if (!webview) return
          let currentUrl = ''
          try { currentUrl = webview.getURL() } catch (problem) { /* destroyed guest */ }
          if (currentUrl === target) return
          const reportLoadError = (caught) => {
            if (isNavigationAbort(caught)) return
            if (isWwwCertificateNameFailure(caught, target)) return
            reportError(caught)
          }
          try { void webview.loadURL(target).catch(reportLoadError) } catch (caught) { reportLoadError(caught) }
        }
        const syncFromGuest = () => {
          if (!webview) return
          try {
            const currentUrl = webview.getURL()
            if (currentUrl && !currentUrl.startsWith('about:blank')) {
              if (callbacksRef.current.onAddressChange) callbacksRef.current.onAddressChange(currentUrl)
              if (callbacksRef.current.onTitleChange) callbacksRef.current.onTitleChange(webview.getTitle() || currentUrl)
            }
          } catch (problem) { /* destroyed guest */ }
        }
        void bridge.acquire('aios-desktop-browser').then((reservation) => {
          if (disposed) { void bridge.release(reservation.lease); return }
          lease = reservation.lease
          const element = document.createElement('webview')
          webview = element
          element.setAttribute('name', reservation.lease)
          element.setAttribute('partition', reservation.partition)
          element.setAttribute('allowpopups', '')
          element.setAttribute('src', 'about:blank#' + reservation.lease)
          element.style.width = '100%'
          element.style.height = '100%'
          element.style.border = '0'
          element.style.display = 'none'
          element.style.background = '#07101e'
          const signal = abort.signal
          element.addEventListener('dom-ready', () => {
            readyRef.current = true
            if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange('')
            const target = desiredUrlRef.current
            if (/^https?:\/\//i.test(target)) {
              element.style.display = 'flex'
              load(target)
            }
          }, { signal })
          element.addEventListener('did-navigate', () => {
            if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange('')
            syncFromGuest()
          }, { signal })
          element.addEventListener('did-navigate-in-page', (event) => {
            if (event.isMainFrame !== false) {
              if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange('')
              syncFromGuest()
            }
          }, { signal })
          element.addEventListener('page-title-updated', syncFromGuest, { signal })
          element.addEventListener('did-fail-load', (event) => {
            if (!event.isMainFrame || event.errorCode === -3) return
            if (event.errorCode === -200) {
              try {
                const attempted = new URL(event.validatedURL || desiredUrlRef.current)
                if (attempted.hostname.startsWith('www.')) {
                  attempted.hostname = attempted.hostname.slice(4)
                  desiredUrlRef.current = attempted.href
                  if (callbacksRef.current.onAddressChange) callbacksRef.current.onAddressChange(attempted.href)
                  if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange('')
                  load(attempted.href)
                  return
                }
              } catch (problem) { /* fall through to the error overlay */ }
            }
            reportError(event.errorDescription || ('Unable to load this page (' + (event.errorCode === undefined ? 'unknown error' : event.errorCode) + ').'))
          }, { signal })
          unsubscribeOpen = bridge.onOpenRequested(reservation.lease, (requested) => {
            if (!webview) return
            try {
              const parsed = new URL(requested)
              if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                desiredUrlRef.current = parsed.href
                if (callbacksRef.current.onAddressChange) callbacksRef.current.onAddressChange(parsed.href)
                load(parsed.href)
              }
            } catch (problem) { /* ignore non-HTTP open requests */ }
          })
          webviewRef.current = element
          host.appendChild(element)
        }).catch(reportError)

        return () => {
          disposed = true
          abort.abort()
          if (webview) {
            webview.remove()
            if (webviewRef.current === webview) webviewRef.current = null
          }
          webview = null
          readyRef.current = false
          if (typeof unsubscribeOpen === 'function') unsubscribeOpen()
          if (lease !== undefined) void bridge.release(lease)
        }
      }, [])

      useEffect(() => {
        desiredUrlRef.current = url
        const previous = previousRef.current
        previousRef.current = { url, reloadToken }
        const webview = webviewRef.current
        if (!webview || !readyRef.current) return
        if (!url) {
          webview.style.display = 'none'
          return
        }
        webview.style.display = 'flex'
        if (previous.url !== url) {
          let currentUrl = ''
          try { currentUrl = webview.getURL() } catch (problem) { /* load below */ }
          if (currentUrl === url) return
          if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange('')
          const reportLoadError = (caught) => {
            if (isNavigationAbort(caught)) return
            if (isWwwCertificateNameFailure(caught, url)) return
            if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange(caught instanceof Error ? caught.message : String(caught))
          }
          try { void webview.loadURL(url).catch(reportLoadError) } catch (caught) { reportLoadError(caught) }
          return
        }
        if (previous.reloadToken !== reloadToken) {
          try { webview.reload() } catch (caught) {
            if (callbacksRef.current.onErrorChange) callbacksRef.current.onErrorChange(caught instanceof Error ? caught.message : String(caught))
          }
        }
      }, [url, reloadToken])

      return h('div', { className: 'aiosn-browser-host', ref: hostRef })
    }

    function formatVideoBytes(value) {
      const size = Number(value)
      if (!Number.isFinite(size) || size < 0) return '—'
      if (size < 1024) return Math.round(size) + ' B'
      if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB'
      return (size / (1024 * 1024)).toFixed(1) + ' MB'
    }

    function VideoReviewerApp({ t }) {
      const [data, setData] = useState({ status: { recording: null, totalRecordings: 0 }, recordings: [], reviews: [], reviewsAvailable: false, revision: null })
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState('')
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState('')
      const [durationSeconds, setDurationSeconds] = useState('20')
      const [windowTitle, setWindowTitle] = useState('')
      const [selectedId, setSelectedId] = useState('')
      const [reviewState, setReviewState] = useState(null)
      const [reviewBusy, setReviewBusy] = useState(false)
      const [reviewError, setReviewError] = useState('')
      const [form, setForm] = useState({ title: '', surface: 'desktop', findings: '', timings: '', verdict: 'changes' })
      const [saving, setSaving] = useState(false)
      const [saveNotice, setSaveNotice] = useState('')
      const [saveError, setSaveError] = useState('')
      const [editingId, setEditingId] = useState('')
      const [deletingId, setDeletingId] = useState('')
      const aliveRef = useRef(true)
      const wasRecordingRef = useRef(false)

      const load = useCallback(async () => {
        try {
          const response = await fetch('/api/aios-video-reviewer', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          if (!aliveRef.current) return
          setData({
            status: payload.status && typeof payload.status === 'object' ? payload.status : { recording: null, totalRecordings: 0 },
            recordings: Array.isArray(payload.recordings) ? payload.recordings : [],
            reviews: Array.isArray(payload.reviews) ? payload.reviews : [],
            reviewsAvailable: payload.reviewsAvailable === true,
            revision: Number.isInteger(payload.revision) ? payload.revision : null,
          })
          setError('')
        } catch (problem) {
          if (aliveRef.current) setError(t('videoReviewer.recordError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          if (aliveRef.current) setLoading(false)
        }
      }, [t])

      useEffect(() => {
        aliveRef.current = true
        void load()
        return () => { aliveRef.current = false }
      }, [load])

      useEffect(() => {
        const active = Boolean(data.status && (data.status.recording || (data.status.current && data.status.current.state === 'analyzing')))
        if (!active) return undefined
        const timer = setInterval(() => { void load() }, 1500)
        return () => clearInterval(timer)
      }, [data.status, load])

      useEffect(() => {
        const active = Boolean(data.status && data.status.recording)
        if (wasRecordingRef.current && !active) setNotice(t('videoReviewer.recorded'))
        wasRecordingRef.current = active
      }, [data.status, t])

      useEffect(() => {
        if (selectedId) return
        if (data.recordings.length > 0) setSelectedId(data.recordings[0].id)
      }, [data.recordings, selectedId])

      const post = async (action, extra) => {
        const response = await fetch('/api/aios-video-reviewer', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(Object.assign({ action }, extra || {})),
        })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
        return payload
      }

      const startRecording = async () => {
        if (busy) return
        setBusy('start')
        setError('')
        setNotice('')
        try {
          const seconds = Number(durationSeconds)
          const payload = await post('start', { durationSeconds: Number.isFinite(seconds) ? seconds : 20, windowTitle: windowTitle.trim() || undefined })
          if (aliveRef.current) {
            setNotice(t('videoReviewer.recording') + (payload.recording ? ' · ' + payload.recording.name : ''))
            setData((current) => Object.assign({}, current, { status: { recording: payload.recording, totalRecordings: current.recordings.length } }))
          }
          await load()
        } catch (problem) {
          if (aliveRef.current) setError(t('videoReviewer.recordError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          if (aliveRef.current) setBusy('')
        }
      }

      const stopRecording = async () => {
        if (busy) return
        setBusy('stop')
        setError('')
        setNotice('')
        try {
          await post('stop')
          if (aliveRef.current) setNotice(t('videoReviewer.recorded'))
          await load()
        } catch (problem) {
          if (aliveRef.current) setError(t('videoReviewer.recordError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          if (aliveRef.current) setBusy('')
        }
      }

      const reviewFrames = async (id) => {
        if (!id || reviewBusy) return
        setReviewBusy(true)
        setReviewError('')
        try {
          const payload = await post('review', { id })
          if (aliveRef.current) setReviewState(payload)
        } catch (problem) {
          if (aliveRef.current) setReviewError(t('videoReviewer.reviewError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          if (aliveRef.current) setReviewBusy(false)
        }
      }

      const saveReview = async (event) => {
        if (event) event.preventDefault()
        if (saving) return
        const editing = editingId ? data.reviews.find((entry) => entry.id === editingId) : null
        const selected = data.recordings.find((entry) => entry.id === selectedId)
        if (!editing && !selected) { setSaveError(t('videoReviewer.recordingMissing')); return }
        const title = form.title.trim()
        const findings = form.findings.trim()
        const timings = String(form.timings || '').split(/\r?\n/).map((line) => {
          const match = line.match(/^\s*(\d+(?:\.\d+)?)\s*[|:-]\s*(.+)$/)
          return match ? { atSeconds: Number(match[1]), note: match[2].trim() } : null
        }).filter(Boolean)
        if (!title) { setSaveError(t('videoReviewer.reviewTitleMissing')); return }
        if (!findings) { setSaveError(t('videoReviewer.findingsRequired')); return }
        setSaving(true)
        setSaveError('')
        setSaveNotice('')
        try {
          const expectedRevision = data.revision === null ? undefined : data.revision
          const payload = editing
            ? await post('update_review', { id: editing.id, title, surface: form.surface, findings, timings, verdict: form.verdict, expectedRevision })
            : await post('save_review', { recordingId: selected.id, title, surface: form.surface, findings, timings, verdict: form.verdict, expectedRevision })
          if (aliveRef.current) {
            setSaveNotice(editing ? t('videoReviewer.reviewUpdated') : t('videoReviewer.reviewSaved'))
            setEditingId('')
            setDeletingId('')
            setForm((current) => Object.assign({}, current, { title: '', findings: '', timings: '' }))
            setData((current) => Object.assign({}, current, { reviews: Array.isArray(payload.reviews) ? payload.reviews : current.reviews, revision: Number.isInteger(payload.revision) ? payload.revision : current.revision }))
          }
          await load()
        } catch (problem) {
          if (aliveRef.current) setSaveError(t('videoReviewer.reviewErrorSave', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          if (aliveRef.current) setSaving(false)
        }
      }

      const beginEditReview = (review) => {
        if (saving || !review) return
        setEditingId(review.id)
        setDeletingId('')
        setSaveError('')
        setSaveNotice('')
        setForm({
          title: review.title || '', surface: review.surface || 'desktop', findings: review.findings || '',
          timings: (Array.isArray(review.timings) ? review.timings : []).map((timing) => timing.atSeconds + ' | ' + timing.note).join('\n'),
          verdict: review.verdict || 'changes',
        })
      }

      const cancelEditReview = () => {
        setEditingId('')
        setDeletingId('')
        setSaveError('')
        setSaveNotice('')
        setForm((current) => Object.assign({}, current, { title: '', findings: '', timings: '' }))
      }

      const deleteReview = (id) => {
        if (saving || !id) return
        setSaving(true)
        setSaveError('')
        setSaveNotice('')
        void post('delete_review', { id, expectedRevision: data.revision === null ? undefined : data.revision })
          .then((payload) => {
            if (!aliveRef.current) return
            setDeletingId('')
            if (editingId === id) {
              setEditingId('')
              setForm((current) => Object.assign({}, current, { title: '', findings: '', timings: '' }))
            }
            setSaveNotice(t('videoReviewer.reviewDeleted'))
            setData((current) => Object.assign({}, current, { reviews: Array.isArray(payload.reviews) ? payload.reviews : current.reviews, revision: Number.isInteger(payload.revision) ? payload.revision : current.revision }))
            return load()
          })
          .catch((problem) => { if (aliveRef.current) setSaveError(t('videoReviewer.reviewErrorDelete', { message: problem instanceof Error ? problem.message : String(problem) })) })
          .finally(() => { if (aliveRef.current) setSaving(false) })
      }

      const recording = data.status && data.status.recording ? data.status.recording : null
      const selected = data.recordings.find((entry) => entry.id === selectedId) || null
      const editingReview = editingId ? data.reviews.find((entry) => entry.id === editingId) || null : null
      const current = data.status && data.status.current ? data.status.current : null
      const analyzing = Boolean(current && current.state === 'analyzing')
      const captureWarning = (selected && selected.warning) || (current && current.warning) || ''
      return h('div', { className: 'aiosn-video-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('app.video-reviewer.title')),
            h('p', { className: 'aiosn-app-note' }, t('videoReviewer.note')),
          ),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: loading, onClick: () => { void load() } }, t('videoReviewer.refresh')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-video-record-card' },
          h('h3', null, t('videoReviewer.recordTitle')),
          h('div', { className: 'aiosn-video-form-row' },
            h('label', null, t('videoReviewer.duration'), h('input', { className: 'aiosn-input', type: 'number', min: 1, max: 300, value: durationSeconds, onChange: (event) => setDurationSeconds(event.target.value) })),
            h('label', null, t('videoReviewer.windowTitle'), h('input', { className: 'aiosn-input', type: 'text', value: windowTitle, placeholder: t('videoReviewer.windowTitlePlaceholder'), onChange: (event) => setWindowTitle(event.target.value) })),
          ),
          h('div', { className: 'aiosn-video-actions' },
            h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: busy !== '' || Boolean(recording) || analyzing, onClick: () => { void startRecording() } }, busy === 'start' ? t('videoReviewer.starting') : t('videoReviewer.start')),
            recording && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy !== '', onClick: () => { void stopRecording() } }, busy === 'stop' ? t('videoReviewer.stopping') : t('videoReviewer.stop')),
            recording && h('span', { className: 'aiosn-live-dot is-running' }, t('videoReviewer.recording') + ' · ' + recording.name),
            analyzing && h('span', { className: 'aiosn-live-dot' }, t('videoReviewer.analyzing')),
          ),
          notice && h('div', { className: 'aiosn-insights-note' }, notice),
          error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
          captureWarning && h('div', { className: 'aiosn-status is-error', role: 'status' }, t('videoReviewer.blackWarning')),
          h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.agentNote')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-video-recordings' },
          h('h3', null, t('videoReviewer.recordings')),
          data.recordings.length === 0 ? h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.none'))
            : data.recordings.map((entry) => h('div', { key: entry.id, className: 'aiosn-video-row' + (entry.id === selectedId ? ' is-selected' : '') },
                h('button', { type: 'button', className: 'aiosn-video-pick', onClick: () => { setSelectedId(entry.id); setReviewState(null); setReviewError('') } },
                  h('strong', null, entry.name),
                  h('span', null, t('videoReviewer.videoMeta', { size: formatVideoBytes(entry.sizeBytes), date: new Date(entry.modifiedAt).toLocaleString() })),
                ),
                entry.id === selectedId && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: reviewBusy, onClick: () => { void reviewFrames(entry.id) } }, reviewBusy ? t('videoReviewer.reviewing') : t('videoReviewer.review')),
              )),
        ),
        selected && h('section', { className: 'aiosn-insight-card aiosn-video-stage' },
          h('h3', null, t('videoReviewer.player')),
          h('video', { className: 'aiosn-video-player', controls: true, preload: 'metadata', src: selected.mediaUrl }),
          reviewError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, reviewError),
          reviewState && reviewState.video && reviewState.video.id === selected.id && h(React.Fragment, null,
            h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.contactSheet')),
            h('img', { className: 'aiosn-video-contact', src: reviewState.contactSheet.mediaUrl, alt: t('videoReviewer.contactSheet') }),
            h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.frames')),
            h('div', { className: 'aiosn-video-frames' }, reviewState.frames.map((frame) => h('a', {
              key: frame.file, href: frame.mediaUrl, target: '_blank', rel: 'noopener noreferrer', className: 'aiosn-video-frame',
              title: t('videoReviewer.frame', { time: String(frame.atSeconds) }),
            }, h('img', { src: frame.mediaUrl, alt: t('videoReviewer.frame', { time: String(frame.atSeconds) }), loading: 'lazy' })))),
          ),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-video-review-form' },
          h('h3', null, t('videoReviewer.reviewTitle')),
          editingReview && h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.editingNote', { title: editingReview.title })),
          h('form', { onSubmit: saveReview },
            h('label', null, t('videoReviewer.title'), h('input', {
              className: 'aiosn-input', type: 'text', value: form.title, placeholder: t('videoReviewer.titlePlaceholder'),
              onChange: (event) => setForm((current) => Object.assign({}, current, { title: event.target.value })),
            })),
            h('div', { className: 'aiosn-video-form-row' },
              h('label', null, t('videoReviewer.surface'), h('select', {
                className: 'aiosn-select', value: form.surface,
                onChange: (event) => setForm((current) => Object.assign({}, current, { surface: event.target.value })),
              },
                h('option', { value: 'code' }, t('videoReviewer.surfaceCode')),
                h('option', { value: 'browser' }, t('videoReviewer.surfaceBrowser')),
                h('option', { value: 'desktop' }, t('videoReviewer.surfaceDesktop')),
              )),
              h('label', null, t('videoReviewer.verdict'), h('select', {
                className: 'aiosn-select', value: form.verdict,
                onChange: (event) => setForm((current) => Object.assign({}, current, { verdict: event.target.value })),
              },
                h('option', { value: 'pass' }, t('videoReviewer.verdictPass')),
                h('option', { value: 'changes' }, t('videoReviewer.verdictChanges')),
                h('option', { value: 'blocked' }, t('videoReviewer.verdictBlocked')),
              )),
            ),
            h('label', null, t('videoReviewer.findings'), h('textarea', {
              className: 'aiosn-textarea', rows: 4, value: form.findings, placeholder: t('videoReviewer.findingsPlaceholder'),
              onChange: (event) => setForm((current) => Object.assign({}, current, { findings: event.target.value })),
            })),
            h('label', null, t('videoReviewer.timings'), h('textarea', {
              className: 'aiosn-textarea', rows: 2, value: form.timings, placeholder: t('videoReviewer.timingsPlaceholder'),
              onChange: (event) => setForm((current) => Object.assign({}, current, { timings: event.target.value })),
            })),
            h('div', { className: 'aiosn-video-actions' },
              h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: saving || (!editingId && !selected) || !data.reviewsAvailable }, saving ? t('videoReviewer.savingReview') : editingId ? t('videoReviewer.saveChanges') : t('videoReviewer.saveReview')),
              editingId && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: saving, onClick: cancelEditReview }, t('videoReviewer.cancelEdit')),
            ),
            saveNotice && h('div', { className: 'aiosn-insights-note' }, saveNotice),
            saveError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, saveError),
          ),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-video-saved' },
          h('h3', null, t('videoReviewer.savedReviews')),
          data.reviews.length === 0 ? h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.noReviews'))
            : data.reviews.map((review) => h('div', { key: review.id, className: 'aiosn-video-review' },
                h('div', { className: 'aiosn-video-review-head' },
                  h('strong', null, review.title),
                  h('span', { className: 'aiosn-pill' }, review.verdict),
                  h('span', { className: 'aiosn-pill' }, review.surface),
                  h('span', { className: 'aiosn-pill' }, review.reviewer || 'owner'),
                ),
                h('div', { className: 'aiosn-insights-note' }, review.recordingFile + ' · ' + review.createdAt),
                h(FormattedChatText, { text: review.findings }),
                review.timings && review.timings.length > 0 && h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.timingsSaved') + ': ' + review.timings.map((timing) => timing.atSeconds + 's · ' + timing.note).join(' | ')),
                h('div', { className: 'aiosn-video-actions' },
                  h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { setSelectedId(review.recordingId); setReviewState(null) } }, t('videoReviewer.openRecording')),
                  h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: saving, onClick: () => beginEditReview(review) }, t('videoReviewer.editReview')),
                  deletingId === review.id
                    ? h(React.Fragment, null,
                        h('span', { className: 'aiosn-insights-note' }, t('videoReviewer.deleteNote')),
                        h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: saving, onClick: () => deleteReview(review.id) }, t('videoReviewer.deleteConfirm')),
                        h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: saving, onClick: () => setDeletingId('') }, t('videoReviewer.deleteCancel')),
                      )
                    : h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: saving, onClick: () => { setDeletingId(review.id); setSaveError(''); setSaveNotice('') } }, t('videoReviewer.deleteReview')),
                ),
              )),
        ),
      )
    }

    function desktopLabelFor(t, account, index, desktopId) {
      const list = account && Array.isArray(account.desktops) ? account.desktops : []
      const entry = list.find((desktop) => desktop && desktop.id === desktopId)
      return entry && entry.name ? entry.name : t('vdesk.label', { n: String(index + 1) })
    }

    function FrontDoor({ t, initialAccount, hasAccounts, onFinished, onOpenChat }) {
      const [stage, setStage] = useState(initialAccount ? 'welcome' : 'intro')
      const [mode, setMode] = useState('signup')
      const [phone, setPhone] = useState('')
      const [otp, setOtp] = useState('')
      const [challenge, setChallenge] = useState(null)
      const [busy, setBusy] = useState('')
      const [error, setError] = useState('')
      const [account, setAccount] = useState(initialAccount || null)
      const [setupToken, setSetupToken] = useState('')
      const [apiKey, setApiKey] = useState((initialAccount && initialAccount.apiKey) || '')
      const [contact, setContact] = useState({
        firstName: (initialAccount && initialAccount.firstName) || '',
        lastName: (initialAccount && initialAccount.lastName) || '',
        email: (initialAccount && initialAccount.email) || '',
      })
      const [pendingPath, setPendingPath] = useState('')
      const [copied, setCopied] = useState(false)
      const aliveRef = useRef(true)
      const inFlightRef = useRef('')
      const copyTimerRef = useRef(null)

      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        }
      }, [])

      const postProfile = async (action, extra) => {
        const response = await fetch('/api/aios-profile', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(Object.assign({ action }, extra || {})),
        })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload || payload.ok === false) {
          throw new Error(payload && payload.error ? payload.error : t('onboarding.errorGeneric'))
        }
        return payload
      }

      const runBusy = async (kind, work) => {
        if (inFlightRef.current) return
        inFlightRef.current = kind
        if (aliveRef.current) { setBusy(kind); setError('') }
        try {
          await work()
        } catch (problem) {
          if (aliveRef.current) setError(problem instanceof Error ? problem.message : t('onboarding.errorGeneric'))
        } finally {
          inFlightRef.current = ''
          if (aliveRef.current) setBusy('')
        }
      }

      const startSignup = () => {
        if (inFlightRef.current) return
        setMode('signup'); setPhone(''); setOtp(''); setChallenge(null); setError(''); setPendingPath(''); setStage('phone')
      }

      const startLogin = () => {
        if (inFlightRef.current) return
        if (!hasAccounts) { setError(t('onboarding.loginNoAccounts')); return }
        setMode('login'); setPhone(''); setOtp(''); setChallenge(null); setError(''); setPendingPath(''); setStage('phone')
      }

      const applyChallenge = (payload) => {
        setChallenge({ id: payload.challengeId, formattedPhone: payload.formattedPhone, mode: payload.mode, expiresAt: payload.expiresAt })
        setPhone(payload.formattedPhone || phone)
        setOtp('')
      }

      const submitPhone = (event) => {
        if (event) event.preventDefault()
        void runBusy('phone', async () => {
          const payload = await postProfile('send_otp', { mode, phone })
          if (!aliveRef.current) return
          applyChallenge(payload)
          setStage('otp')
        })
      }

      const submitOtp = (event) => {
        if (event) event.preventDefault()
        if (!challenge) return
        void runBusy('otp', async () => {
          const payload = await postProfile('verify_otp', { challengeId: challenge.id, code: otp })
          if (!aliveRef.current) return
          if (payload.next === 'profile') {
            setAccount(payload.account || null)
            setSetupToken(payload.setupToken || '')
            setApiKey(payload.apiKey || (payload.account && payload.account.apiKey) || '')
            setContact({
              firstName: (payload.account && payload.account.firstName) || '',
              lastName: (payload.account && payload.account.lastName) || '',
              email: (payload.account && payload.account.email) || '',
            })
            setStage(mode === 'login' ? 'profile' : 'created')
            return
          }
          if (payload.next === 'desktop') { onFinished(payload.account); return }
          setAccount(payload.account || null)
          setStage('welcome')
        })
      }

      const resendOtp = () => {
        void runBusy('resend', async () => {
          const payload = await postProfile('send_otp', { mode, phone })
          if (!aliveRef.current) return
          applyChallenge(payload)
        })
      }

      const activateProfile = (event) => {
        if (event) event.preventDefault()
        void runBusy('activate', async () => {
          const payload = await postProfile('activate_profile', { setupToken, firstName: contact.firstName, lastName: contact.lastName, email: contact.email })
          if (!aliveRef.current) return
          if (payload.account) setAccount(payload.account)
          setStage('welcome')
        })
      }

      const finishOnboarding = (target) => {
        void runBusy('complete', async () => {
          const payload = await postProfile('complete', {})
          if (!aliveRef.current) return
          const updated = payload.account || account
          if (updated) setAccount(updated)
          if (target === 'chat') onOpenChat(updated)
          else onFinished(updated)
        })
      }

      const copyKey = async () => {
        try {
          if (!apiKey || typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard-unavailable')
          await navigator.clipboard.writeText(apiKey)
          if (!aliveRef.current) return
          setCopied(true)
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
          copyTimerRef.current = setTimeout(() => { if (aliveRef.current) setCopied(false) }, 1800)
        } catch (problem) {
          if (aliveRef.current) setError(t('onboarding.copyFailed'))
        }
      }

      const mark = h('div', { className: 'aiosn-onboarding-mark', 'aria-hidden': true }, h(DesktopNavIcon, { size: 28 }))
      const errorBox = error ? h('div', { className: 'aiosn-onboarding-error', role: 'alert' }, error) : null
      const card = (content) => h('div', { className: 'aiosn-onboarding', 'data-aiosn-onboarding': stage },
        h('div', { className: 'aiosn-onboarding-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('onboarding.dialogAria') },
          content,
          h('p', { className: 'aiosn-onboarding-footnote' }, t('onboarding.previewNote')),
        ),
      )

      if (stage === 'intro') {
        return card(h(React.Fragment, null,
          mark,
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.welcomeTitle')),
          h('p', { className: 'aiosn-onboarding-powered' }, t('onboarding.poweredBy')),
          errorBox,
          h('div', { className: 'aiosn-onboarding-actions' },
            h('button', { type: 'button', className: 'aiosn-onboarding-btn is-primary', onClick: startSignup }, t('onboarding.createAccount')),
            h('button', { type: 'button', className: 'aiosn-onboarding-btn', onClick: startLogin }, t('onboarding.login')),
          ),
        ))
      }

      if (stage === 'phone') {
        return card(h(React.Fragment, null,
          h('button', { type: 'button', className: 'aiosn-onboarding-back', disabled: busy !== '', onClick: () => { setError(''); setOtp(''); setChallenge(null); setStage('intro') } }, '← ' + t('onboarding.back')),
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.phoneTitle')),
          h('p', { className: 'aiosn-onboarding-sub' }, mode === 'login' ? t('onboarding.phoneLoginBody') : t('onboarding.phoneSignupBody')),
          errorBox,
          h('form', { className: 'aiosn-onboarding-form', onSubmit: submitPhone, noValidate: true },
            h('label', { className: 'aiosn-onboarding-field' }, t('onboarding.phoneLabel'),
              h('input', {
                className: 'aiosn-onboarding-input', type: 'tel', inputMode: 'tel', autoComplete: 'tel', autoFocus: true,
                placeholder: t('onboarding.phonePlaceholder'), value: phone, onChange: (event) => setPhone(event.target.value),
              }),
            ),
            h('button', { type: 'submit', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '' }, busy === 'phone' ? t('onboarding.sending') : t('onboarding.submit')),
          ),
        ))
      }

      if (stage === 'otp') {
        return card(h(React.Fragment, null,
          h('button', { type: 'button', className: 'aiosn-onboarding-back', disabled: busy !== '', onClick: () => { setError(''); setOtp(''); setChallenge(null); setStage('phone') } }, '← ' + t('onboarding.back')),
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.otpTitle')),
          h('p', { className: 'aiosn-onboarding-sub' }, t('onboarding.otpBody', { phone: challenge ? challenge.formattedPhone : phone })),
          errorBox,
          h('form', { className: 'aiosn-onboarding-form', onSubmit: submitOtp, noValidate: true },
            h('label', { className: 'aiosn-onboarding-field' }, t('onboarding.otpLabel'),
              h('input', {
                className: 'aiosn-onboarding-input is-code', type: 'text', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6, autoFocus: true,
                value: otp, onChange: (event) => setOtp(String(event.target.value).replace(/\D/g, '').slice(0, 6)),
              }),
            ),
            h('button', { type: 'submit', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '' }, busy === 'otp' ? t('onboarding.verifying') : t('onboarding.submit')),
          ),
          h('button', { type: 'button', className: 'aiosn-onboarding-btn is-text', disabled: busy !== '', onClick: resendOtp }, busy === 'resend' ? t('onboarding.resending') : t('onboarding.resend')),
        ))
      }

      if (stage === 'created') {
        return card(h(React.Fragment, null,
          mark,
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.createdTitle')),
          h('p', { className: 'aiosn-onboarding-sub' }, t('onboarding.createdBody')),
          errorBox,
          h('div', { className: 'aiosn-onboarding-key' },
            h('div', { className: 'aiosn-onboarding-field' }, t('onboarding.apiKey')),
            h('div', { className: 'aiosn-onboarding-api' },
              h('code', null, apiKey || '—'),
              h('button', { type: 'button', className: 'aiosn-onboarding-copy', onClick: copyKey }, copied ? t('onboarding.copied') : t('onboarding.copy')),
            ),
            h('p', { className: 'aiosn-onboarding-note' }, t('onboarding.keyPreviewNote')),
          ),
          h('div', { className: 'aiosn-onboarding-actions' },
            h('button', { type: 'button', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '', onClick: () => { setError(''); setStage('profile') } }, t('onboarding.setUpProfile')),
          ),
        ))
      }

      if (stage === 'profile') {
        return card(h(React.Fragment, null,
          mark,
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.profileTitle')),
          h('p', { className: 'aiosn-onboarding-sub' }, t('onboarding.profileBody')),
          errorBox,
          h('form', { className: 'aiosn-onboarding-form', onSubmit: activateProfile, noValidate: true },
            h('label', { className: 'aiosn-onboarding-field' }, t('onboarding.firstName'),
              h('input', { className: 'aiosn-onboarding-input', type: 'text', autoComplete: 'given-name', autoFocus: true, value: contact.firstName, onChange: (event) => setContact((current) => Object.assign({}, current, { firstName: event.target.value })) }),
            ),
            h('label', { className: 'aiosn-onboarding-field' }, t('onboarding.lastName'),
              h('input', { className: 'aiosn-onboarding-input', type: 'text', autoComplete: 'family-name', value: contact.lastName, onChange: (event) => setContact((current) => Object.assign({}, current, { lastName: event.target.value })) }),
            ),
            h('label', { className: 'aiosn-onboarding-field' }, t('onboarding.email'),
              h('input', { className: 'aiosn-onboarding-input', type: 'email', inputMode: 'email', autoComplete: 'email', value: contact.email, onChange: (event) => setContact((current) => Object.assign({}, current, { email: event.target.value })) }),
            ),
            h('button', { type: 'submit', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '' }, busy === 'activate' ? t('onboarding.activating') : t('onboarding.activate')),
          ),
        ))
      }

      if (stage === 'welcome') {
        return card(h(React.Fragment, null,
          mark,
          h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.welcomeDesktopTitle')),
          h('p', { className: 'aiosn-onboarding-sub' }, t('onboarding.welcomeDesktopBody')),
          errorBox,
          h('div', { className: 'aiosn-onboarding-actions' },
            h('button', { type: 'button', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '', onClick: () => { setError(''); setStage('requests') } }, t('onboarding.continue')),
          ),
        ))
      }

      return card(h(React.Fragment, null,
        mark,
        h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.requestsTitle')),
        pendingPath && h('div', { className: 'aiosn-onboarding-note' }, pendingPath === 'tour' ? t('onboarding.tourPending') : t('onboarding.projectPending')),
        errorBox,
        h('div', { className: 'aiosn-onboarding-actions' },
          h('button', { type: 'button', className: 'aiosn-onboarding-btn is-primary', disabled: busy !== '', onClick: () => finishOnboarding('chat') }, t('onboarding.tryOpenChat')),
          h('button', { type: 'button', className: 'aiosn-onboarding-btn', disabled: busy !== '', onClick: () => { setError(''); setPendingPath('tour') } }, t('onboarding.aiGuidedTour')),
          h('button', { type: 'button', className: 'aiosn-onboarding-btn', disabled: busy !== '', onClick: () => { setError(''); setPendingPath('project') } }, t('onboarding.createFirstProject')),
          h('button', { type: 'button', className: 'aiosn-onboarding-btn is-text', disabled: busy !== '', onClick: () => finishOnboarding('desktop') }, t('onboarding.continueDesktop')),
        ),
      ))
    }

    function PlatformAccountsApp({ t, onAccountUpdated }) {
      const [state, setState] = useState({ status: 'loading', error: '', accounts: [], groups: [], activeAccountId: '', activeAccount: null, canManage: false })
      const [query, setQuery] = useState('')
      const [revealed, setRevealed] = useState({})
      const [copied, setCopied] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState('')
      const [showCreate, setShowCreate] = useState(false)
      const [draft, setDraft] = useState({ firstName: '', lastName: '', email: '', phone: '', role: 'user' })
      const [showGroup, setShowGroup] = useState(false)
      const [groupDraft, setGroupDraft] = useState({ type: 'agency', name: '', description: '' })
      const [confirmGroupId, setConfirmGroupId] = useState('')
      const aliveRef = useRef(true)
      const copyTimerRef = useRef(null)

      const load = useCallback(async () => {
        setState((current) => ({ ...current, status: 'loading', error: '' }))
        try {
          const response = await fetch('/api/aios-profile', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          if (!aliveRef.current) return
          setState({
            status: 'ready',
            error: '',
            accounts: Array.isArray(payload.accounts) ? payload.accounts : [],
            groups: Array.isArray(payload.groups) ? payload.groups : [],
            activeAccountId: typeof payload.activeAccountId === 'string' ? payload.activeAccountId : '',
            activeAccount: payload.account || null,
            canManage: payload.canManageAccounts === true,
          })
        } catch (problem) {
          if (aliveRef.current) setState((current) => ({ ...current, status: 'error', error: t('platformAccounts.error', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }, [t])

      useEffect(() => {
        aliveRef.current = true
        void load()
        return () => {
          aliveRef.current = false
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        }
      }, [load])

      const applySnapshot = (payload) => {
        const snapshot = payload && payload.state ? payload.state : payload
        if (!snapshot || !aliveRef.current) return
        setState((current) => ({
          status: 'ready',
          error: '',
          accounts: Array.isArray(snapshot.accounts) ? snapshot.accounts : current.accounts,
          groups: Array.isArray(snapshot.groups) ? snapshot.groups : current.groups,
          activeAccountId: snapshot.activeAccountId || current.activeAccountId,
          activeAccount: snapshot.account || current.activeAccount,
          canManage: snapshot.canManageAccounts === true,
        }))
        if (onAccountUpdated && snapshot.account) onAccountUpdated(snapshot.account)
      }

      const manage = async (action, extra) => {
        if (busy) return
        setBusy(action); setNotice(''); setState((current) => ({ ...current, error: '' }))
        try {
          const response = await fetch('/api/aios-profile', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(Object.assign({ action }, extra || {})),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          if (!aliveRef.current) return
          applySnapshot(payload)
          const noticeKey = action === 'create_user' ? 'platformAccounts.userCreated'
            : action === 'create_web_profile' ? 'platformAccounts.webProfileCreated'
              : action === 'create_group' ? 'platformAccounts.groupCreated'
                : action === 'delete_group' ? 'platformAccounts.groupDeleted'
                  : (action === 'set_group_member' || action === 'remove_group_member') ? 'platformAccounts.groupMembershipUpdated'
                    : 'platformAccounts.userUpdated'
          setNotice(t(noticeKey))
          return true
        } catch (problem) {
          if (aliveRef.current) setState((current) => ({ ...current, error: t('platformAccounts.actionFailed', { message: problem instanceof Error ? problem.message : String(problem) }) }))
          return false
        } finally {
          if (aliveRef.current) setBusy('')
        }
      }

      const submitCreate = (event) => {
        if (event) event.preventDefault()
        if (busy) return
        void manage('create_user', draft).then((succeeded) => {
          if (!succeeded || !aliveRef.current) return
          setShowCreate(false)
          setQuery('')
          setDraft({ firstName: '', lastName: '', email: '', phone: '', role: 'user' })
        })
      }

      const submitGroup = (event) => {
        if (event) event.preventDefault()
        if (busy) return
        void manage('create_group', groupDraft).then((succeeded) => {
          if (!succeeded || !aliveRef.current) return
          setShowGroup(false)
          setGroupDraft({ type: 'agency', name: '', description: '' })
        })
      }

      const copyText = async (text, key) => {
        try {
          if (!text || typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard-unavailable')
          await navigator.clipboard.writeText(text)
          if (!aliveRef.current) return
          setCopied(key)
          setState((current) => (current.error ? { ...current, error: '' } : current))
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
          copyTimerRef.current = setTimeout(() => { if (aliveRef.current) setCopied('') }, 1800)
        } catch (problem) {
          if (aliveRef.current) setState((current) => ({ ...current, error: t('platformAccounts.copyFailed') }))
        }
      }

      const accounts = Array.isArray(state.accounts) ? state.accounts : []
      const groups = Array.isArray(state.groups) ? state.groups : []
      const needle = query.trim().toLowerCase()
      const visibleAccounts = accounts.filter((account) => {
        if (!needle) return true
        return [account.firstName, account.lastName, account.phone, account.phoneFormatted, account.email, account.id]
          .some((value) => String(value || '').toLowerCase().includes(needle))
      })
      const formatTime = (value) => {
        if (!value) return '—'
        const time = new Date(value)
        return Number.isNaN(time.getTime()) ? String(value) : time.toLocaleString()
      }
      const fullNameOf = (account) => (((account.firstName || '') + ' ' + (account.lastName || '')).trim() || 'Unnamed account')
      const roleLabel = (role) => role === 'admin' ? t('platformAccounts.roleAdmin') : t('platformAccounts.roleUser')
      const groupRoleLabel = (role) => role === 'owner' ? t('platformAccounts.groupOwner') : role === 'admin' ? t('platformAccounts.groupAdmin') : t('platformAccounts.groupCustomer')
      const creatorLabel = (account) => {
        if (!account.createdBy || account.createdBy === 'self-signup') return t('platformAccounts.createdBySelf')
        const creator = accounts.find((entry) => entry.id === account.createdBy)
        return creator ? fullNameOf(creator) : account.createdBy
      }

      return h('div', { className: 'aiosn-platform-accounts' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('platformAccounts.heading')),
            h('p', { className: 'aiosn-app-note' }, t('platformAccounts.subtitle')),
          ),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: state.status === 'loading', onClick: () => { void load() } }, t('platformAccounts.refresh')),
        ),
        h('div', { className: 'aiosn-insights-note' }, t('platformAccounts.localNote')),
        state.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, state.error),
        notice && h('div', { className: 'aiosn-insights-note', role: 'status' }, notice),
        state.status === 'loading' && accounts.length === 0 && h('div', { className: 'aiosn-note' }, t('platformAccounts.loading')),
        state.status === 'ready' && !state.canManage && h('div', { className: 'aiosn-note' }, t('platformAccounts.adminOnly')),
        state.status === 'ready' && state.canManage && h(React.Fragment, null,
          h('div', { className: 'aiosn-account-toolbar' },
            h('span', { className: 'aiosn-pill' }, accounts.length === 1 ? t('platformAccounts.countOne') : t('platformAccounts.countMany', { count: String(accounts.length) })),
            h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: busy !== '', onClick: () => { setShowCreate((open) => !open); setNotice('') } }, showCreate ? t('platformAccounts.cancel') : t('platformAccounts.newUser')),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy !== '', onClick: () => { setShowGroup((open) => !open); setNotice('') } }, showGroup ? t('platformAccounts.cancel') : t('platformAccounts.newGroup')),
            h('input', {
              className: 'aiosn-input aiosn-account-search', type: 'search', value: query,
              placeholder: t('platformAccounts.search'), 'aria-label': t('platformAccounts.search'),
              onChange: (event) => setQuery(event.target.value),
            }),
          ),
          showCreate && h('form', { className: 'aiosn-user-create', onSubmit: submitCreate, noValidate: true },
            h('div', { className: 'aiosn-user-create-grid' },
              h('label', null, t('onboarding.firstName'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'given-name', value: draft.firstName, onChange: (event) => setDraft((current) => ({ ...current, firstName: event.target.value })) })),
              h('label', null, t('onboarding.lastName'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'family-name', value: draft.lastName, onChange: (event) => setDraft((current) => ({ ...current, lastName: event.target.value })) })),
              h('label', null, t('platformAccounts.email'), h('input', { className: 'aiosn-input', type: 'email', autoComplete: 'email', value: draft.email, onChange: (event) => setDraft((current) => ({ ...current, email: event.target.value })) })),
              h('label', null, t('platformAccounts.phone'), h('input', { className: 'aiosn-input', type: 'tel', autoComplete: 'tel', placeholder: t('onboarding.phonePlaceholder'), value: draft.phone, onChange: (event) => setDraft((current) => ({ ...current, phone: event.target.value })) })),
              h('label', null, t('platformAccounts.roleLabel'), h('select', { className: 'aiosn-input', value: draft.role, onChange: (event) => setDraft((current) => ({ ...current, role: event.target.value })) },
                h('option', { value: 'user' }, t('platformAccounts.roleUser')),
                h('option', { value: 'admin' }, t('platformAccounts.roleAdmin')),
              )),
            ),
            h('p', { className: 'aiosn-insights-note' }, t('platformAccounts.createNote')),
            h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: busy !== '' }, busy === 'create_user' ? t('platformAccounts.creating') : t('platformAccounts.createUser')),
          ),
          showGroup && h('form', { className: 'aiosn-user-create', onSubmit: submitGroup, noValidate: true },
            h('div', { className: 'aiosn-user-create-grid' },
              h('label', null, t('platformAccounts.groupType'), h('select', { className: 'aiosn-input', value: groupDraft.type, onChange: (event) => setGroupDraft((current) => ({ ...current, type: event.target.value })) },
                h('option', { value: 'agency' }, t('platformAccounts.groupTypeAgency')),
                h('option', { value: 'agents' }, t('platformAccounts.groupTypeAgents')),
              )),
              h('label', null, t('platformAccounts.groupName'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'off', value: groupDraft.name, onChange: (event) => setGroupDraft((current) => ({ ...current, name: event.target.value })) })),
              h('label', null, t('platformAccounts.groupDescription'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'off', value: groupDraft.description, onChange: (event) => setGroupDraft((current) => ({ ...current, description: event.target.value })) })),
            ),
            h('p', { className: 'aiosn-insights-note' }, t('platformAccounts.groupCreateNote')),
            h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: busy !== '' }, busy === 'create_group' ? t('platformAccounts.creating') : t('platformAccounts.createGroup')),
          ),
          h('section', { className: 'aiosn-user-groups' },
            h('h3', null, t('platformAccounts.groupsTitle')),
            groups.length === 0
              ? h('p', { className: 'aiosn-note' }, t('platformAccounts.noGroups'))
              : h('div', { className: 'aiosn-group-list' },
                  groups.map((group) => {
                    const members = accounts.map((account) => {
                      const membership = (account.memberships || []).find((entry) => entry.groupId === group.id)
                      return membership ? { account, membership } : null
                    }).filter(Boolean)
                    return h('div', { key: group.id, className: 'aiosn-group-row' },
                      h('div', { className: 'aiosn-group-copy' },
                        h('div', { className: 'aiosn-profile-pills' },
                          h('strong', null, group.name),
                          h('span', { className: 'aiosn-pill' }, group.type === 'agents' ? t('platformAccounts.groupTypeAgents') : t('platformAccounts.groupTypeAgency')),
                        ),
                        group.description && h('span', { className: 'aiosn-account-muted' }, group.description),
                        h('span', { className: 'aiosn-account-muted' }, members.length
                          ? t('platformAccounts.groupMembers', { members: members.map(({ account, membership }) => fullNameOf(account) + ' (' + groupRoleLabel(membership.role) + ')').join(', ') })
                          : t('platformAccounts.groupNoMembers')),
                      ),
                      h('div', { className: 'aiosn-profile-actions' },
                        confirmGroupId === group.id
                          ? h(React.Fragment, null,
                              h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: busy !== '', onClick: () => { void manage('delete_group', { groupId: group.id }).then((succeeded) => { if (succeeded && aliveRef.current) setConfirmGroupId('') }) } }, t('platformAccounts.confirmDeleteGroup')),
                              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy !== '', onClick: () => setConfirmGroupId('') }, t('platformAccounts.cancelDeleteGroup')),
                            )
                          : h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: busy !== '', onClick: () => setConfirmGroupId(group.id) }, t('platformAccounts.deleteGroup')),
                      ),
                    )
                  }),
                ),
          ),
          accounts.length === 0
            ? h('div', { className: 'aiosn-note' }, t('platformAccounts.empty'))
            : visibleAccounts.length === 0
              ? h('div', { className: 'aiosn-note' }, t('platformAccounts.noMatches'))
              : h('div', { className: 'aiosn-account-list' },
                  visibleAccounts.map((account) => {
                    const fullName = fullNameOf(account)
                    const initial = (account.firstName || account.lastName || account.role || 'A').slice(0, 1).toUpperCase()
                    const apiKey = typeof account.apiKey === 'string' ? account.apiKey : ''
                    const maskedKey = apiKey ? apiKey.slice(0, 13) + '•'.repeat(24) : '—'
                    const isActive = account.id === state.activeAccountId
                    const idKey = 'id:' + account.id
                    const apiKeyCopy = 'key:' + account.id
                    const keyValueId = 'aiosn-account-key-' + account.id
                    const self = isActive
                    const actionBusy = busy !== ''
                    return h('article', { key: account.id, className: 'aiosn-account-card' + (isActive ? ' is-active' : '') + (account.disabled ? ' is-disabled' : '') },
                      h('div', { className: 'aiosn-account-head' },
                        h('span', { className: 'aiosn-profile-avatar', 'aria-hidden': true }, initial),
                        h('div', { className: 'aiosn-account-identity' },
                          h('strong', null, fullName),
                          h('div', { className: 'aiosn-profile-pills' },
                            h('span', { className: 'aiosn-pill' }, roleLabel(account.role)),
                            h('span', { className: 'aiosn-pill' }, account.plan === 'paid' ? t('profile.planPaid') : t('profile.planFree')),
                            account.profileComplete
                              ? h('span', { className: 'aiosn-pill' }, t('platformAccounts.statusComplete'))
                              : h('span', { className: 'aiosn-pill' }, t('platformAccounts.statusIncomplete')),
                            isActive && h('span', { className: 'aiosn-pill' }, t('platformAccounts.active')),
                            account.pendingInvite && h('span', { className: 'aiosn-pill' }, t('platformAccounts.pending')),
                            account.disabled && h('span', { className: 'aiosn-pill' }, t('platformAccounts.disabled')),
                          ),
                        ),
                      ),
                      h('div', { className: 'aiosn-account-grid' },
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.primaryContact')),
                          h('strong', null, account.phoneFormatted || account.phone || '—'),
                          account.email && h('span', { className: 'aiosn-account-muted' }, account.email),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.accountId')),
                          h('div', { className: 'aiosn-account-value-row' },
                            h('code', null, account.id || '—'),
                            h('button', { type: 'button', className: 'aiosn-secondary-btn', 'aria-live': 'polite', onClick: () => { void copyText(account.id, idKey) } }, copied === idKey ? t('platformAccounts.copied') : t('platformAccounts.copyId')),
                          ),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.apiKey')),
                          h('div', { className: 'aiosn-account-key' },
                            h('code', { id: keyValueId }, revealed[account.id] ? (apiKey || '—') : maskedKey),
                            h('button', { type: 'button', className: 'aiosn-secondary-btn', 'aria-expanded': Boolean(revealed[account.id]), 'aria-controls': keyValueId, onClick: () => setRevealed((current) => ({ ...current, [account.id]: !current[account.id] })) }, revealed[account.id] ? t('platformAccounts.hide') : t('platformAccounts.reveal')),
                            h('button', { type: 'button', className: 'aiosn-secondary-btn', 'aria-live': 'polite', onClick: () => { void copyText(apiKey, apiKeyCopy) } }, copied === apiKeyCopy ? t('platformAccounts.copied') : t('platformAccounts.copyKey')),
                          ),
                          h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.apiKeyNote')),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.created')),
                          h('span', null, formatTime(account.createdAt)),
                          h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.phoneVerified') + ': ' + formatTime(account.phoneVerifiedAt)),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.createdBy')),
                          h('span', null, creatorLabel(account)),
                          h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.lastUpdated') + ': ' + formatTime(account.updatedAt)),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.webProfile')),
                          h('span', null, account.webProfile ? t('platformAccounts.webProfileReady') : t('platformAccounts.webProfileMissing')),
                          account.webProfile && h('code', { className: 'aiosn-account-workspace' }, formatTime(account.webProfile.createdAt)),
                        ),
                        h('div', { className: 'aiosn-account-field' },
                          h('span', { className: 'aiosn-account-label' }, t('platformAccounts.workspace')),
                          h('span', null, account.workspaceId ? t('platformAccounts.workspaceSet') : t('platformAccounts.workspaceNotSet')),
                          account.workspaceId && h('code', { className: 'aiosn-account-workspace' }, account.workspaceId),
                        ),
                      ),
                      h('div', { className: 'aiosn-account-groups' },
                        h('span', { className: 'aiosn-account-label' }, t('platformAccounts.groupMemberships')),
                        groups.length === 0
                          ? h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.noGroups'))
                          : h('div', { className: 'aiosn-account-group-list' },
                              groups.map((group) => {
                                const membership = (account.memberships || []).find((entry) => entry.groupId === group.id)
                                if (!membership) {
                                  return h('button', {
                                    key: group.id, type: 'button', className: 'aiosn-secondary-btn', disabled: actionBusy,
                                    onClick: () => { void manage('set_group_member', { groupId: group.id, accountId: account.id, role: 'customer', status: 'active' }) },
                                  }, t('platformAccounts.addToGroup', { group: group.name }))
                                }
                                const canonicalOwner = group.ownerUserId === account.id
                                return h('div', { key: group.id, className: 'aiosn-membership-row' },
                                  h('span', null, group.name),
                                  h('select', {
                                    className: 'aiosn-input', value: membership.role, disabled: actionBusy || canonicalOwner,
                                    'aria-label': t('platformAccounts.groupRoleFor', { group: group.name }),
                                    onChange: (event) => { void manage('set_group_member', { groupId: group.id, accountId: account.id, role: event.target.value, status: membership.status }) },
                                  },
                                    h('option', { value: 'owner' }, t('platformAccounts.groupOwner')),
                                    h('option', { value: 'admin' }, t('platformAccounts.groupAdmin')),
                                    h('option', { value: 'customer' }, t('platformAccounts.groupCustomer')),
                                  ),
                                  canonicalOwner
                                    ? h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.groupOwnerProtected'))
                                    : h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: actionBusy, onClick: () => { void manage('remove_group_member', { groupId: group.id, accountId: account.id }) } }, t('platformAccounts.removeFromGroup')),
                                )
                              }),
                            ),
                      ),
                      h('div', { className: 'aiosn-account-actions' },
                        self
                          ? h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.selfNote'))
                          : h(React.Fragment, null,
                              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: actionBusy, onClick: () => { void manage('set_user_role', { accountId: account.id, role: account.role === 'admin' ? 'user' : 'admin' }) } }, account.role === 'admin' ? t('platformAccounts.demote') : t('platformAccounts.promote')),
                              h('button', { type: 'button', className: 'aiosn-secondary-btn' + (account.disabled ? '' : ' is-danger'), disabled: actionBusy, onClick: () => { void manage('set_user_disabled', { accountId: account.id, disabled: !account.disabled }) } }, account.disabled ? t('platformAccounts.enable') : t('platformAccounts.disable')),
                            ),
                        !account.webProfile && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: actionBusy || account.pendingInvite, title: account.pendingInvite ? t('platformAccounts.createNote') : t('platformAccounts.webProfileNote'), onClick: () => { void manage('create_web_profile', { accountId: account.id }) } }, t('platformAccounts.createWebProfile')),
                        actionBusy && h('span', { className: 'aiosn-account-muted' }, t('platformAccounts.actionBusy')),
                      ),
                    )
                  }),
                ),
        ),
        h('p', { className: 'aiosn-insights-note' }, t('platformAccounts.manageNote')),
        h('p', { className: 'aiosn-insights-note' }, t('platformAccounts.webProfileNote')),
      )
    }

    function ProfileApp({ t, account, onAccountUpdated, onRequireFrontDoor, onOpenWebProfile, onReturnDesktopProfile, webSurface }) {
      const [form, setForm] = useState({
        firstName: (account && account.firstName) || '',
        lastName: (account && account.lastName) || '',
        email: (account && account.email) || '',
      })
      const [busy, setBusy] = useState('')
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [keyVisible, setKeyVisible] = useState(false)
      const [copied, setCopied] = useState(false)
      const [confirmReset, setConfirmReset] = useState(false)
      const aliveRef = useRef(true)
      const copyTimerRef = useRef(null)

      useEffect(() => {
        aliveRef.current = true
        setForm({ firstName: (account && account.firstName) || '', lastName: (account && account.lastName) || '', email: (account && account.email) || '' })
        return () => {
          aliveRef.current = false
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
        }
      }, [account && account.id])

      const postProfile = async (action, extra) => {
        const response = await fetch('/api/aios-profile', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(Object.assign({ action }, extra || {})),
        })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload || payload.ok === false) {
          throw new Error(payload && payload.error ? payload.error : t('onboarding.errorGeneric'))
        }
        return payload
      }

      const saveProfile = (event) => {
        if (event) event.preventDefault()
        if (busy) return
        setBusy('save'); setError(''); setNotice('')
        void postProfile('update_profile', { firstName: form.firstName, lastName: form.lastName, email: form.email })
          .then((payload) => {
            if (!aliveRef.current) return
            if (payload.account) onAccountUpdated(payload.account)
            setNotice(t('profile.saved'))
          })
          .catch((problem) => { if (aliveRef.current) setError(t('profile.error', { message: problem instanceof Error ? problem.message : String(problem) })) })
          .finally(() => { if (aliveRef.current) setBusy('') })
      }

      const copyKey = async () => {
        try {
          if (!account || !account.apiKey || typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard-unavailable')
          await navigator.clipboard.writeText(account.apiKey)
          if (!aliveRef.current) return
          setCopied(true)
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
          copyTimerRef.current = setTimeout(() => { if (aliveRef.current) setCopied(false) }, 1800)
        } catch (problem) {
          if (aliveRef.current) setError(t('profile.copyFailed'))
        }
      }

      const signOut = () => {
        if (busy) return
        setBusy('logout'); setError(''); setNotice('')
        void postProfile('logout', {})
          .then(() => { if (aliveRef.current) onRequireFrontDoor() })
          .catch((problem) => { if (aliveRef.current) setError(t('profile.error', { message: problem instanceof Error ? problem.message : String(problem) })) })
          .finally(() => { if (aliveRef.current) setBusy('') })
      }

      const resetLocal = () => {
        if (busy) return
        setBusy('reset'); setError(''); setNotice('')
        void postProfile('reset', { confirm: 'reset' })
          .then(() => { if (aliveRef.current) onRequireFrontDoor() })
          .catch((problem) => { if (aliveRef.current) setError(t('profile.error', { message: problem instanceof Error ? problem.message : String(problem) })) })
          .finally(() => { if (aliveRef.current) setBusy('') })
      }

      if (!account) {
        return h('div', { className: 'aiosn-profile-app' },
          h('section', { className: 'aiosn-insight-card' }, h('p', { className: 'aiosn-note' }, t('profile.unavailable'))),
        )
      }

      const fullName = ((account.firstName || '') + ' ' + (account.lastName || '')).trim()
      const initial = (account.firstName || account.lastName || account.role || 'A').slice(0, 1).toUpperCase()
      const maskedKey = account.apiKey ? account.apiKey.slice(0, 13) + '•'.repeat(24) : '—'
      const accountRoleLabel = account.role === 'admin' ? t('profile.admin') : t('profile.user')
      const accountPlanLabel = account.plan === 'paid' ? t('profile.planPaid') : t('profile.planFree')

      return h('div', { className: 'aiosn-profile-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('app.profile.title')),
            h('p', { className: 'aiosn-app-note' }, t('app.profile.desc')),
          ),
        ),
        notice && h('div', { className: 'aiosn-insights-note', role: 'status' }, notice),
        error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('div', { className: 'aiosn-profile-identity' },
            h('span', { className: 'aiosn-profile-avatar', 'aria-hidden': true }, initial),
            h('div', { className: 'aiosn-profile-idcopy' },
              h('strong', null, fullName || t('profile.admin')),
              h('div', { className: 'aiosn-profile-pills' },
                h('span', { className: 'aiosn-pill' }, accountRoleLabel),
                h('span', { className: 'aiosn-pill' }, accountPlanLabel),
              ),
            ),
          ),
          h('dl', { className: 'aiosn-profile-list' },
            h('div', { className: 'aiosn-profile-row' }, h('dt', null, t('profile.phone')), h('dd', null, account.phoneFormatted || account.phone)),
            h('div', { className: 'aiosn-profile-row' }, h('dt', null, t('profile.email')), h('dd', null, account.email || '—')),
          ),
          h('details', { className: 'aiosn-profile-edit' },
            h('summary', null, t('profile.edit')),
            h('form', { onSubmit: saveProfile, noValidate: true },
              h('label', null, t('onboarding.firstName'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'given-name', value: form.firstName, onChange: (event) => setForm((current) => Object.assign({}, current, { firstName: event.target.value })) })),
              h('label', null, t('onboarding.lastName'), h('input', { className: 'aiosn-input', type: 'text', autoComplete: 'family-name', value: form.lastName, onChange: (event) => setForm((current) => Object.assign({}, current, { lastName: event.target.value })) })),
              h('label', null, t('onboarding.email'), h('input', { className: 'aiosn-input', type: 'email', inputMode: 'email', autoComplete: 'email', value: form.email, onChange: (event) => setForm((current) => Object.assign({}, current, { email: event.target.value })) })),
              h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: busy !== '' }, busy === 'save' ? t('profile.saving') : t('profile.save')),
            ),
          ),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('h3', null, t('profile.apiKeyTitle')),
          h('div', { className: 'aiosn-profile-key' },
            h('code', null, keyVisible ? account.apiKey : maskedKey),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => setKeyVisible((visible) => !visible) }, keyVisible ? t('profile.hideKey') : t('profile.showKey')),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: copyKey }, copied ? t('profile.copied') : t('profile.copyKey')),
          ),
          h('p', { className: 'aiosn-insights-note' }, t('profile.apiKeyPreview')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('h3', null, t('profile.planTitle')),
          h('div', { className: 'aiosn-profile-pills' },
            h('span', { className: 'aiosn-pill' }, accountPlanLabel),
            account.requestLimit && h('span', { className: 'aiosn-pill' }, t('profile.planRequests', { count: String(account.requestLimit) })),
          ),
          h('p', { className: 'aiosn-insights-note' }, t('profile.planMetering')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('h3', null, t('profile.desktopsTitle')),
          (account.desktops || []).map((desktop) => h('div', { key: desktop.id, className: 'aiosn-profile-row' },
            h('span', null, desktop.name),
            h('span', null, h('span', { className: 'aiosn-pill' }, t('profile.desktopActive'))),
          )),
          h('p', { className: 'aiosn-insights-note' }, t('profile.desktopsFree')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('h3', null, t('profile.profilesTitle')),
          h('div', { className: 'aiosn-profile-row' },
            h('span', null, t('profile.desktopProfile')),
            h('span', { className: 'aiosn-pill' }, t('profile.desktopProfileActive')),
          ),
          h('div', { className: 'aiosn-profile-row' },
            h('span', null, t('profile.webProfile')),
            h('span', { className: 'aiosn-pill' }, account.webProfile ? t('profile.webProfileReady') : t('profile.webProfileNotCreated')),
          ),
          account.webProfile && h('div', { className: 'aiosn-profile-actions' },
            webSurface
              ? h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: onReturnDesktopProfile }, t('profile.returnDesktopProfile'))
              : h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: onOpenWebProfile }, t('profile.openWebProfile')),
          ),
          h('p', { className: 'aiosn-insights-note' }, t('profile.webProfileBoundary')),
        ),
        h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
          h('h3', null, t('profile.accountActions')),
          h('div', { className: 'aiosn-profile-actions' },
            h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy !== '', onClick: signOut }, busy === 'logout' ? t('profile.signingOut') : t('profile.signOut')),
            account.role === 'admin' && !confirmReset && h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: busy !== '', onClick: () => setConfirmReset(true) }, t('profile.reset')),
          ),
          account.role === 'admin' && confirmReset && h('div', { className: 'aiosn-profile-reset' },
            h('p', { className: 'aiosn-insights-note' }, t('profile.resetNote')),
            h('div', { className: 'aiosn-profile-actions' },
              h('button', { type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: busy !== '', onClick: resetLocal }, busy === 'reset' ? t('profile.resetting') : t('profile.resetConfirm')),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy !== '', onClick: () => setConfirmReset(false) }, t('profile.resetCancel')),
            ),
          ),
        ),
      )
    }

    function ChatBrowserApp({ t, sessions, sessionScope, onNewSession }) {
      const [url, setUrl] = useState('')
      const [draft, setDraft] = useState('')
      // A screen capture is a pending image for THIS pane's ChatComposer: it
      // shows above the Browser composer with Remove and goes out as an image
      // part with the next message (or the default screenshot question).
      const [attachedImage, setAttachedImage] = useState(null)
      const [reloadKey, setReloadKey] = useState(0)
      const [pageTitle, setPageTitle] = useState('')
      const [loadError, setLoadError] = useState('')
      const [shot, setShot] = useState({ status: 'idle', error: '' })
      const paneRef = useRef(null)
      const shotSequenceRef = useRef(0)
      const nativeBridgeRef = useRef(null)
      nativeBridgeRef.current = getDesktopBrowserBridge()
      const nativeBridge = nativeBridgeRef.current

      const go = (event) => {
        event.preventDefault()
        const resolved = resolveBrowserAddress(draft)
        if (resolved.empty) return
        if (!resolved.ok) {
          setLoadError(t(resolved.errorKey))
          return
        }
        setLoadError('')
        setUrl(resolved.url)
        setDraft(resolved.url)
      }
      const changeUrlFromPage = useCallback((nextUrl) => { setDraft(nextUrl) }, [])
      const changeTitleFromPage = useCallback((nextTitle) => { setPageTitle(nextTitle || '') }, [])
      const changeErrorFromPage = useCallback((message) => { setLoadError(message || '') }, [])

      const captureScreenshot = async () => {
        if (shot.status === 'capturing') return
        const pane = paneRef.current
        if (!nativeBridgeRef.current) {
          setShot({ status: 'error', error: t('browser.captureUnsupported') })
          return
        }
        if (!pane) {
          setShot({ status: 'error', error: t('browser.captureHidden') })
          return
        }
        if (typeof document === 'undefined' || !document.hasFocus()) {
          setShot({ status: 'error', error: t('browser.captureFocus') })
          return
        }
        const rect = pane.getBoundingClientRect()
        const left = Math.max(0, rect.left)
        const top = Math.max(0, rect.top)
        const right = Math.min(window.innerWidth, rect.right)
        const bottom = Math.min(window.innerHeight, rect.bottom)
        if (right - left < 16 || bottom - top < 16) {
          setShot({ status: 'error', error: t('browser.captureHidden') })
          return
        }
        const scale = window.devicePixelRatio || 1
        const region = {
          x: Math.round((window.screenX + left) * scale),
          y: Math.round((window.screenY + top) * scale),
          width: Math.round((right - left) * scale),
          height: Math.round((bottom - top) * scale),
        }
        setShot({ status: 'capturing', error: '' })
        try {
          const query = new URLSearchParams({
            x: String(region.x), y: String(region.y),
            width: String(region.width), height: String(region.height),
          })
          const response = await fetch('/aios-browser/capture?' + query.toString(), {
            credentials: 'same-origin',
            headers: { accept: 'application/json', 'x-aios-capture': 'browser-pane' },
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true || typeof payload.dataUrl !== 'string') {
            throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          }
          shotSequenceRef.current += 1
          const label = pageTitle || draft || url || t('browser.title')
          const attachment = await prepareScreenshotAttachment(payload.dataUrl, label, shotSequenceRef.current)
          // source:'browser' makes ChatComposer label the pending image as the
          // browser screenshot (browser.screenshotAttached / removeScreenshot).
          setAttachedImage(Object.assign({}, attachment, { source: 'browser' }))
          setShot({ status: 'captured', error: '' })
        } catch (problem) {
          setShot({ status: 'error', error: t('browser.captureFailed', { message: problem instanceof Error ? problem.message : String(problem) }) })
        }
      }

      return h('div', { className: 'aiosn-split-app' },
        h(ChatSurface, {
          t, sessions, variant: 'split', surfaceKey: 'chat-browser', sessionScope, onNewSession,
          attachedImage, onAttachedImageConsumed: () => setAttachedImage(null),
        }),
        h('section', { className: 'aiosn-companion-pane', 'aria-label': t('browser.title') },
          h('header', { className: 'aiosn-pane-head' },
            h('div', { className: 'aiosn-pane-title' }, h(AppGlyph, { kind: 'browser', size: 16 }), h('span', null, t('browser.title'))),
            pageTitle && h('span', { className: 'aiosn-browser-page-title', title: pageTitle }, pageTitle),
          ),
          h('form', { className: 'aiosn-browser-bar', noValidate: true, onSubmit: go },
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { setUrl(''); setDraft(''); setPageTitle(''); setLoadError('') } }, t('browser.home')),
            h('input', {
              className: 'aiosn-input', type: 'text', inputMode: 'url', autoComplete: 'off',
              autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false, value: draft,
              'aria-label': t('browser.addressAria'), placeholder: t('browser.placeholder'),
              onChange: (event) => setDraft(event.target.value),
            }),
            h('button', { type: 'submit', className: 'aiosn-primary-btn' }, t('browser.go')),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => setReloadKey((value) => value + 1) }, t('browser.reload')),
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: !url || shot.status === 'capturing',
              title: t('browser.screenshotHint'), onClick: () => { void captureScreenshot() },
            }, shot.status === 'capturing' ? t('browser.capturing') : t('browser.screenshot')),
          ),
          shot.error && h('div', { className: 'aiosn-browser-capture-error', role: 'alert' }, shot.error),
          h('div', { className: 'aiosn-browser-frame-wrap', ref: paneRef },
            url
              ? (nativeBridge
                  ? h(NativeBrowserFrame, { url, reloadToken: reloadKey, onTitleChange: changeTitleFromPage, onAddressChange: changeUrlFromPage, onErrorChange: changeErrorFromPage })
                  : h('iframe', {
                      key: url + ':' + String(reloadKey), className: 'aiosn-browser-frame', title: t('browser.title'), src: url,
                      sandbox: 'allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox',
                    }))
              : h('div', { className: 'aiosn-browser-start' },
                  h('span', { className: 'aiosn-browser-start-mark', 'aria-hidden': true }, 'AI'),
                  h('h3', { className: 'aiosn-browser-start-title' }, t('browser.startTitle')),
                  h('p', { className: 'aiosn-browser-start-body' }, t('browser.startPrompt')),
                ),
            loadError && h('div', { className: 'aiosn-browser-error', role: 'alert' }, loadError),
          ),
        ),
      )
    }

    // ── Open Chat: full-height side overlay ───────────────────────────────────
    // Open Chat is no longer a floating desktop window: it is the full-height
    // side overlay docked inside the desktop stage, left or right per the
    // persisted page preference. Its brand header carries the OpenChatIcon,
    // title, the five view pills, the dock-side toggle and a close button; the
    // body is the reusable ChatSurface (transcript + ChatComposer pinned at the
    // bottom in the Chat view, insights panels in the other views).
    function OpenChatOverlay({ t, sessions, getConversation, onOpenApp, sessionScope, onNewSession, view, onViewChange, sessionId, onSessionChange, side, onToggleSide, onClose, micControls }) {
      const dockedLeft = side === 'left'
      return h('aside', {
        className: 'aiosn-chat-overlay ' + (dockedLeft ? 'is-left' : 'is-right'),
        role: 'complementary',
        'aria-label': t('chat.overlayAria'),
        'data-testid': 'aios-chat-overlay',
        'data-aiosn-chat-overlay': dockedLeft ? 'left' : 'right',
      },
        h('header', { className: 'aiosn-chat-overlay-head' },
          h('div', { className: 'aiosn-chat-overlay-bar' },
            h('div', { className: 'aiosn-chat-overlay-title' },
              h('span', { className: 'aiosn-chat-overlay-icon' }, h(OpenChatIcon, { size: 24 })),
              h('span', null, t('app.open-chat.title')),
            ),
            h('div', { className: 'aiosn-chat-overlay-controls' },
              h('button', {
                type: 'button', className: 'aiosn-winbtn aiosn-chat-overlay-side',
                'aria-label': dockedLeft ? t('chat.dockRight') : t('chat.dockLeft'),
                title: dockedLeft ? t('chat.dockRight') : t('chat.dockLeft'),
                'data-testid': 'aios-chat-overlay-side-toggle',
                onClick: () => { if (typeof onToggleSide === 'function') onToggleSide() },
              }, h('span', { 'aria-hidden': true }, dockedLeft ? '⇥' : '⇤')),
              h('button', {
                type: 'button', className: 'aiosn-winbtn aiosn-chat-overlay-close',
                'aria-label': t('chat.overlayClose'), title: t('chat.overlayClose'),
                'data-testid': 'aios-chat-overlay-close',
                onClick: () => { if (typeof onClose === 'function') onClose() },
              }, h(WinGlyph, { kind: 'close' })),
            ),
          ),
          h('div', { className: 'aiosn-openchat-options', 'data-aiosn-openchat-options': 'pill' },
            h('div', { className: 'aiosn-chat-tabs', role: 'tablist', 'aria-label': t('openChat.tabs') },
              OPEN_CHAT_TABS.map((tab) => h('button', {
                key: tab.id, type: 'button', role: 'tab',
                'aria-selected': view === tab.id ? 'true' : 'false',
                className: 'aiosn-chat-tab' + (view === tab.id ? ' is-active' : ''),
                'data-aiosn-openchat-tab': tab.id,
                onClick: () => { if (typeof onViewChange === 'function') onViewChange(tab.id) },
              }, t(tab.key))),
            ),
          ),
        ),
        h('div', { className: 'aiosn-chat-overlay-body' },
          h(ChatSurface, {
            t, sessions, variant: 'open-chat', surfaceKey: 'open-chat', insights: true,
            getConversation, onOpenApp, sessionScope, onNewSession,
            view, onViewChange, sessionId, onSessionChange,
            micControls,
          }),
        ),
      )
    }

    function ChatCanvasApp({ t, sessions, sessionScope, onNewSession }) {
      const [tab, setTab] = useState('notes')
      const [notes, setNotes] = useState('Plan\n\n- Goal\n- Next step\n')
      const [code, setCode] = useState('')
      return h('div', { className: 'aiosn-split-app' },
        h(ChatSurface, { t, sessions, variant: 'split', surfaceKey: 'chat-canvas', sessionScope, onNewSession }),
        h('section', { className: 'aiosn-companion-pane', 'aria-label': t('canvas.title') },
          h('header', { className: 'aiosn-pane-head' },
            h('div', { className: 'aiosn-pane-title' }, h(AppGlyph, { kind: 'canvas', size: 16 }), h('span', null, t('canvas.title'))),
            h('div', { className: 'aiosn-tabs is-compact', role: 'tablist' },
              [['notes', 'canvas.notes'], ['code', 'canvas.code'], ['preview', 'canvas.preview']].map((item) => h('button', {
                key: item[0], type: 'button', role: 'tab', 'aria-selected': tab === item[0] ? 'true' : 'false',
                className: 'aiosn-tab' + (tab === item[0] ? ' is-selected' : ''),
                onClick: () => setTab(item[0]),
              }, t(item[1]))),
            ),
          ),
          h('div', { className: 'aiosn-canvas-body' },
            tab === 'notes' ? h('textarea', { className: 'aiosn-textarea aiosn-canvas-editor', value: notes, placeholder: t('canvas.notesPlaceholder'), 'aria-label': t('canvas.notes'), onChange: (event) => setNotes(event.target.value) })
              : tab === 'code' ? h('textarea', { className: 'aiosn-textarea aiosn-canvas-editor is-code', value: code, placeholder: t('canvas.codePlaceholder'), 'aria-label': t('canvas.code'), spellCheck: false, onChange: (event) => setCode(event.target.value) })
                : h('pre', { className: 'aiosn-canvas-preview' }, (code || notes).trim() || t('canvas.emptyPreview')),
          ),
        ),
      )
    }

    function parseContainerPatternList(value) {
      return String(value || '').split(/[,\n]/).map((entry) => entry.trim()).filter(Boolean)
    }

    function roleGrantText(data, role) {
      const grant = data && data.roleGrants ? data.roleGrants[role] : null
      return {
        tools: grant && Array.isArray(grant.tools) ? grant.tools.join(', ') : '',
        connections: grant && Array.isArray(grant.connections) ? grant.connections.join(', ') : '',
      }
    }

    // First-class Container surface, outside Open Chat. Lists and mutates persisted
    // aios.container/1 records through /api/aios-containers. A session becomes
    // subject to the container's tool policy only when it is explicitly attached.
    function ContainerApp({ t, sessionId, workspaceId, cwd, openApp }) {
      const [state, setState] = useState({ status: 'loading', error: '', data: null })
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState('')
      const [error, setError] = useState('')
      const [name, setName] = useState('')
      const [docsInput, setDocsInput] = useState('')
      const [picked, setPicked] = useState([])
      const [renameId, setRenameId] = useState('')
      const [renameText, setRenameText] = useState('')
      const [roleDraft, setRoleDraft] = useState({ role: 'user', tools: '', connections: '' })
      const [roleDirty, setRoleDirty] = useState(false)
      const aliveRef = useRef(true)
      const pickedInitRef = useRef(false)
      const roleDirtyRef = useRef(false)

      const load = useCallback(async () => {
        setState((current) => ({ status: current.data ? 'refreshing' : 'loading', error: '', data: current.data }))
        try {
          const params = new URLSearchParams()
          if (sessionId) params.set('sessionId', sessionId)
          if (workspaceId) params.set('workspaceId', workspaceId)
          if (cwd) params.set('cwd', cwd)
          const response = await fetch('/api/aios-containers?' + params.toString(), { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          if (!aliveRef.current) return
          setState({ status: 'ready', error: '', data: payload })
          if (!pickedInitRef.current) {
            const servers = payload.connections && Array.isArray(payload.connections.servers) ? payload.connections.servers : []
            setPicked(servers.filter((server) => server && server.state === 'connected').map((server) => server.name))
            pickedInitRef.current = true
          }
          if (!roleDirtyRef.current) {
            const roles = Array.isArray(payload.roleOptions) && payload.roleOptions.length ? payload.roleOptions : ['admin', 'user']
            const role = roles.includes('user') ? 'user' : roles[0]
            setRoleDraft(Object.assign({ role }, roleGrantText(payload, role)))
          }
        } catch (problem) {
          if (aliveRef.current) setState((current) => ({ status: 'error', error: t('container.error', { message: problem instanceof Error ? problem.message : String(problem) }), data: current.data }))
        }
      }, [sessionId, workspaceId, cwd, t])

      useEffect(() => {
        aliveRef.current = true
        void load()
        return () => { aliveRef.current = false }
      }, [load])

      const post = async (body, noticeKey, noticeParams) => {
        if (busy) return null
        setBusy(body.action || 'busy')
        setError('')
        setNotice('')
        try {
          const response = await fetch('/api/aios-containers', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(Object.assign({ sessionId, workspaceId, cwd, expectedRevision: state.data ? state.data.revision : undefined }, body)),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) {
            throw new Error(response.status === 409 ? t('container.conflict') : (payload && payload.error ? String(payload.error) : 'HTTP ' + response.status))
          }
          if (!aliveRef.current) return payload
          setState({ status: 'ready', error: '', data: payload })
          if (noticeKey) setNotice(t(noticeKey, noticeParams))
          return payload
        } catch (problem) {
          if (aliveRef.current) setError(t('container.actionError', { message: problem instanceof Error ? problem.message : String(problem) }))
          return null
        } finally {
          if (aliveRef.current) setBusy('')
        }
      }

      const data = state.data || null
      const containers = data && Array.isArray(data.containers) ? data.containers : []
      const servers = data && data.connections && Array.isArray(data.connections.servers) ? data.connections.servers : []
      const principal = data && data.principal ? data.principal : null
      const roleOptions = data && Array.isArray(data.roleOptions) && data.roleOptions.length ? data.roleOptions : ['admin', 'user']
      const serverByName = new Map(servers.map((server) => [server.name, server]))
      const row = (label, value) => h('div', { className: 'aiosn-container-row' },
        h('span', { className: 'aiosn-container-label' }, label),
        h('span', { className: 'aiosn-container-value' }, value),
      )
      const serverStateText = (serverName) => {
        const server = serverByName.get(serverName)
        if (!server) return t('watchdog.connectionStaged')
        const count = Number(server.toolCount) || 0
        return String(server.state || 'unknown') + (count ? ' · ' + t('container.toolCount', { count: String(count) }) : '')
      }
      const togglePicked = (serverName) => {
        setPicked((current) => current.includes(serverName) ? current.filter((entry) => entry !== serverName) : current.concat([serverName]))
      }
      const createContainer = async (attach) => {
        const payload = await post({
          action: 'create',
          name: name.trim(),
          docsRepo: docsInput.trim(),
          connections: picked,
          attachSession: attach && Boolean(sessionId),
        }, attach && sessionId ? 'container.created' : 'container.createdUnattached')
        if (payload) { setName(''); setDocsInput('') }
      }
      const containerAction = (container, action, extra, noticeKey) => post(Object.assign({ action, containerId: container.id }, extra || {}), noticeKey)
      const renameContainer = async (container) => {
        const desired = (renameId === container.id ? renameText : container.name).trim()
        if (!desired || desired === container.name) return null
        const payload = await post({ action: 'update', containerId: container.id, name: desired }, 'container.renamed')
        if (payload) { setRenameId(''); setRenameText('') }
        return payload
      }
      const bindConnection = (container, serverName) => {
        const bound = container.resources && Array.isArray(container.resources.connections) ? container.resources.connections : []
        return containerAction(container, bound.includes(serverName) ? 'unbind_connection' : 'bind_connection', { connection: serverName })
      }
      const changeStatus = (container, status) => {
        if (status === 'closed' && typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('container.closeConfirm'))) return null
        return containerAction(container, 'set_status', { status })
      }
      const chooseRole = (role) => {
        roleDirtyRef.current = false
        setRoleDirty(false)
        setRoleDraft(Object.assign({ role }, roleGrantText(data, role)))
      }
      const editRole = (patch) => {
        roleDirtyRef.current = true
        setRoleDirty(true)
        setRoleDraft((current) => Object.assign({}, current, patch))
      }
      const saveRoleScope = async () => {
        const tools = parseContainerPatternList(roleDraft.tools)
        const connections = parseContainerPatternList(roleDraft.connections)
        const payload = await post({
          action: 'set_role_grants',
          role: roleDraft.role,
          grants: { tools: tools.length ? tools : null, connections: connections.length ? connections : null },
        }, 'container.roleScopeSaved', { role: roleDraft.role })
        if (payload) {
          roleDirtyRef.current = false
          setRoleDirty(false)
          setRoleDraft(Object.assign({ role: roleDraft.role }, roleGrantText(payload, roleDraft.role)))
        }
      }
      const policyText = (container) => {
        const policy = container.policy || {}
        const parts = []
        if (policy.allowedTools === null || policy.allowedTools === undefined) parts.push(t('container.toolPolicyInherit'))
        else parts.push(t('container.toolPolicyAllowed', { list: policy.allowedTools.join(', ') }))
        if (Array.isArray(policy.deniedTools) && policy.deniedTools.length > 0) parts.push(t('container.toolPolicyDenied', { list: policy.deniedTools.join(', ') }))
        return parts.join(' · ')
      }
      const renderContainer = (container) => {
        const attached = container.attachedToSession === true
        const isAdmin = Boolean(principal && principal.role === 'admin')
        const stateLabel = container.status === 'active' ? t('container.state.active') : container.status === 'paused' ? t('container.state.paused') : t('container.state.closed')
        const bound = container.resources && Array.isArray(container.resources.connections) ? container.resources.connections : []
        const docs = container.resources && container.resources.docs ? container.resources.docs.repo : ''
        const repo = container.resources && container.resources.repo ? (container.resources.repo.remote || container.resources.repo.cwd || container.resources.repo.root || '') : ''
        const sessions = container.attachments && Array.isArray(container.attachments.sessions) ? container.attachments.sessions : []
        const apps = container.attachments && Array.isArray(container.attachments.apps) ? container.attachments.apps : []
        const sessionText = sessions.length
          ? sessions.map((entry) => entry.sessionId + (entry.kind === 'worker' ? ' (worker)' : '') + (entry.sessionId === sessionId ? ' ← ' + t('container.attached') : '')).join(', ')
          : t('container.noSessions')
        const choice = Array.from(new Set(servers.map((server) => server.name).concat(bound)))
        return h('article', { key: container.id, className: 'aiosn-insight-card', 'data-aiosn-container': container.id },
          h('div', { className: 'aiosn-insight-card-head' },
            h('h3', null, container.name),
            h('span', { className: 'aiosn-pill' + (container.status === 'active' ? ' is-running' : '') }, stateLabel),
          ),
          container.canManage === true && h('div', { className: 'aiosn-watchdog-form-row' },
            h('input', {
              className: 'aiosn-input', type: 'text', autoComplete: 'off',
              value: renameId === container.id ? renameText : container.name,
              placeholder: t('container.renamePlaceholder'), 'aria-label': t('container.renamePlaceholder'),
              onChange: (event) => { setRenameId(container.id); setRenameText(event.target.value) },
            }),
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn',
              disabled: Boolean(busy) || !(renameId === container.id ? renameText : container.name).trim() || (renameId === container.id ? renameText : container.name).trim() === container.name,
              onClick: () => { void renameContainer(container) },
            }, t('container.rename')),
          ),
          h('div', { className: 'aiosn-container-rows' },
            row(t('container.owner'), container.owner),
            row(t('container.revision', { revision: String(container.revision) }), container.id),
            row(t('container.repo'), repo || t('container.noRepo')),
            row(t('container.docs'), docs || t('container.noDocs')),
            row(t('container.sessions'), sessionText),
            apps.length > 0 && row(t('container.apps'), apps.map((entry) => entry.appId).join(', ')),
            row(t('container.toolPolicy'), policyText(container)),
            row(t('container.boundConnections'), bound.length ? bound.join(', ') : '—'),
          ),
          h('div', { className: 'aiosn-insights-note' }, t('container.attachNote')),
          !isAdmin && h('div', { className: 'aiosn-insights-note' }, t('container.attachAdminOnly')),
          container.status !== 'active' && h('div', { className: 'aiosn-insights-note' }, t('container.pausedNote')),
          choice.length > 0 && h('div', { className: 'aiosn-watchdog-form-note' }, t('container.connections')),
          choice.length > 0 && h('div', { className: 'aiosn-watchdog-actions' },
            choice.map((serverName) => h('label', { key: serverName, className: 'aiosn-watchdog-form-note' },
              h('input', {
                type: 'checkbox', checked: bound.includes(serverName),
                disabled: Boolean(busy) || container.canManage !== true,
                onChange: () => { void bindConnection(container, serverName) },
              }),
              ' ' + serverName + ' (' + serverStateText(serverName) + ')',
            )),
          ),
          h('div', { className: 'aiosn-watchdog-actions' },
            isAdmin && !attached && sessionId && container.status !== 'closed' && h('button', {
              type: 'button', className: 'aiosn-primary-btn', disabled: Boolean(busy) || container.canManage !== true,
              onClick: () => { void containerAction(container, 'attach_session', { sessionId }, 'container.attachedNotice') },
            }, t('container.attach')),
            isAdmin && attached && h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: Boolean(busy),
              onClick: () => { void containerAction(container, 'detach_session', { sessionId }, 'container.detached') },
            }, t('container.detach')),
            container.status === 'paused' && container.canManage === true && h('button', {
              type: 'button', className: 'aiosn-primary-btn', disabled: Boolean(busy),
              onClick: () => { void changeStatus(container, 'active') },
            }, t('container.activate')),
            container.status === 'active' && container.canManage === true && h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: Boolean(busy),
              onClick: () => { void changeStatus(container, 'paused') },
            }, t('container.pause')),
            container.status !== 'closed' && container.canManage === true && h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: Boolean(busy),
              onClick: () => { void changeStatus(container, 'closed') },
            }, t('container.close')),
          ),
        )
      }
      const renderRoleScope = () => h('section', { className: 'aiosn-insight-card' },
        h('div', { className: 'aiosn-insight-card-head' },
          h('h3', null, t('container.roleScopeHeading')),
          h('span', { className: 'aiosn-pill' }, roleDraft.role),
        ),
        h('div', { className: 'aiosn-insights-note' }, t('container.roleScopeNote')),
        principal && principal.role === 'admin' && h(React.Fragment, null,
          h('div', { className: 'aiosn-watchdog-form-row' },
            h('select', {
              className: 'aiosn-select', value: roleDraft.role, 'aria-label': t('container.roleScopeRole'),
              onChange: (event) => chooseRole(event.target.value),
            }, roleOptions.map((role) => h('option', { key: role, value: role }, role))),
          ),
          h('div', { className: 'aiosn-watchdog-form-row' },
            h('input', {
              className: 'aiosn-input', type: 'text', autoComplete: 'off', value: roleDraft.tools,
              placeholder: t('container.roleScopeTools') + ' (' + t('container.roleScopeAll') + ')',
              'aria-label': t('container.roleScopeTools'),
              onChange: (event) => editRole({ tools: event.target.value }),
            }),
            h('input', {
              className: 'aiosn-input', type: 'text', autoComplete: 'off', value: roleDraft.connections,
              placeholder: t('container.roleScopeConnections') + ' (' + t('container.roleScopeAll') + ')',
              'aria-label': t('container.roleScopeConnections'),
              onChange: (event) => editRole({ connections: event.target.value }),
            }),
          ),
          h('div', { className: 'aiosn-watchdog-actions' },
            h('button', {
              type: 'button', className: 'aiosn-primary-btn', disabled: Boolean(busy) || !roleDirty,
              onClick: () => { void saveRoleScope() },
            }, t('container.roleScopeSave')),
          ),
        ),
        principal && principal.role !== 'admin' && h('div', { className: 'aiosn-insights-note' }, t('container.effective') + ': ' + roleDraft.role + ' · ' + roleDraft.tools + ' · ' + roleDraft.connections),
      )

      return h('div', { className: 'aiosn-insights-scroll', role: 'region', 'aria-label': t('container.title'), 'data-aiosn-containers-app': 'true' },
        h('div', { className: 'aiosn-container-toolbar' },
          h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: state.status === 'loading' || state.status === 'refreshing', onClick: () => { void load() } }, t('container.refresh')),
        ),
        state.error && !data && h('div', { className: 'aiosn-status is-error', role: 'alert' }, state.error),
        error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, error),
        notice && h('div', { className: 'aiosn-status is-success', role: 'status' }, notice),
        (state.status === 'loading' || state.status === 'refreshing') && !data && h('div', { className: 'aiosn-chat-empty' }, t('container.loading')),
        data && !data.available && h('div', { className: 'aiosn-status is-error', role: 'alert' }, data.error || t('container.error', { message: 'store unavailable' })),
        data && data.enforced === false && h('div', { className: 'aiosn-status is-error', role: 'alert' }, t('container.notEnforced', { message: data.guardError || 'unavailable' })),
        data && h(React.Fragment, null,
          h('section', { className: 'aiosn-insight-card' },
            h('div', { className: 'aiosn-insight-card-head' },
              h('h3', null, t('container.principal')),
              h('span', { className: 'aiosn-pill' }, principal ? principal.role : 'unknown'),
            ),
            principal && row(t('container.principal'), principal.id + (principal.groupRoles && principal.groupRoles.length ? ' · ' + principal.groupRoles.join(', ') : '')),
            h('div', { className: 'aiosn-insights-note' }, t('container.subtitle')),
            data.attached
              ? h('div', { className: 'aiosn-insights-note' }, t('container.attached') + ' · ' + (data.activeContainerId || ''))
              : h('div', { className: 'aiosn-insights-note' }, t('container.notAttached')),
          ),
          h('section', { className: 'aiosn-insight-card' },
            h('div', { className: 'aiosn-insight-card-head' }, h('h3', null, t('container.createHeading'))),
            h('div', { className: 'aiosn-watchdog-form-row' },
              h('input', {
                className: 'aiosn-input', type: 'text', autoComplete: 'off', value: name,
                placeholder: t('container.namePlaceholder'), 'aria-label': t('container.name'),
                onChange: (event) => setName(event.target.value),
              }),
              h('input', {
                className: 'aiosn-input', type: 'text', autoComplete: 'off', value: docsInput,
                placeholder: t('container.docsPlaceholder'), 'aria-label': t('container.docs'),
                onChange: (event) => setDocsInput(event.target.value),
              }),
            ),
            h('div', { className: 'aiosn-insights-note' }, t('container.connectionsNote')),
            !name.trim() && h('div', { className: 'aiosn-insights-note' }, t('container.nameRequired')),
            servers.length === 0
              ? h('div', { className: 'aiosn-insights-note' }, t('container.noConnections'))
              : h('div', { className: 'aiosn-watchdog-actions' },
                  servers.map((server) => h('label', { key: server.name, className: 'aiosn-watchdog-form-note' },
                    h('input', { type: 'checkbox', checked: picked.includes(server.name), onChange: () => togglePicked(server.name) }),
                    ' ' + server.name + ' (' + serverStateText(server.name) + ')',
                  )),
                ),
            h('div', { className: 'aiosn-watchdog-actions' },
              h('button', {
                type: 'button', className: 'aiosn-primary-btn', disabled: Boolean(busy) || !name.trim() || !sessionId || !principal || principal.role !== 'admin',
                onClick: () => { void createContainer(true) },
              }, t('container.createAndAttach')),
              h('button', {
                type: 'button', className: 'aiosn-secondary-btn', disabled: Boolean(busy) || !name.trim(),
                onClick: () => { void createContainer(false) },
              }, t('container.create')),
              openApp && h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => openApp('watchdog') }, t('container.openWatchdog')),
            ),
          ),
          containers.length === 0
            ? h('section', { className: 'aiosn-insight-card' }, h('div', { className: 'aiosn-insights-note' }, t('container.none')))
            : containers.map(renderContainer),
          renderRoleScope(),
        ),
      )
    }

    function ProjectManagerApp({ t }) {
      const [period, setPeriod] = useState('30d')
      const [section, setSection] = useState('menu')
      const [state, setState] = useState({ status: 'loading', error: '', projects: [], board: null, usage: null })
      const load = useCallback(async () => {
        setState((current) => ({ ...current, status: 'loading', error: '' }))
        try {
          const [boardResponse, usageResponse] = await Promise.all([
            fetch('/project-office/state', { credentials: 'same-origin', headers: { accept: 'application/json' } }),
            fetch('/token-monitor/usage?period=' + encodeURIComponent(period), { credentials: 'same-origin', headers: { accept: 'application/json' } }),
          ])
          const boardPayload = await boardResponse.json().catch(() => null)
          const usagePayload = await usageResponse.json().catch(() => null)
          if (!boardResponse.ok || !boardPayload) throw new Error('project board HTTP ' + boardResponse.status)
          if (!usageResponse.ok || !usagePayload || usagePayload.ok === false) throw new Error(usagePayload && usagePayload.warnings ? usagePayload.warnings[0] : 'token usage HTTP ' + usageResponse.status)
          const board = boardPayload.board && typeof boardPayload.board === 'object' ? boardPayload.board : null
          const projects = board && Array.isArray(board.projects) ? board.projects : []
          setState({ status: 'ready', error: '', projects, board, usage: usagePayload })
        } catch (problem) {
          setState((current) => ({ ...current, status: 'error', error: t('projects.error', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }, [period, t])
      useEffect(() => { void load() }, [load])
      const usage = state.usage
      const tokens = usage && usage.tokens ? Number(usage.tokens.inputTokens || 0) + Number(usage.tokens.outputTokens || 0) + Number(usage.tokens.cacheReadTokens || 0) + Number(usage.tokens.cacheWriteTokens || 0) : 0
      const usd = (value) => '$' + (Number(value) || 0).toFixed(2)
      const count = (value) => Number(value || 0).toLocaleString()
      const board = state.board || {}
      const selected = board.project || null
      const goals = Array.isArray(board.goals) ? board.goals : []
      return h('div', { className: 'aiosn-app aiosn-project-app' },
        h('div', { className: 'aiosn-app-head' },
          h('h2', { className: 'aiosn-app-title' }, t('projects.title')),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void load() } }, t('projects.refresh')),
        ),
        state.status === 'loading' && h('div', { className: 'aiosn-note' }, t('projects.loading')),
        state.status === 'error' && h('div', { className: 'aiosn-status is-error', role: 'alert' }, state.error),
        state.status === 'ready' && (section === 'menu'
          ? h('section', { className: 'aiosn-intent-menu', 'aria-label': t('projects.menuPrompt') },
              h('h3', { className: 'aiosn-intent-menu-prompt' }, t('projects.menuPrompt')),
              h('div', { className: 'aiosn-intent-menu-grid' },
                [['projects', 'projects.menuProjects', 'app'], ['goals', 'projects.menuGoals', 'canvas'], ['usage', 'projects.menuTelemetry', 'lab']].map((item) => h('button', {
                  key: item[0], type: 'button', className: 'aiosn-intent-menu-btn', onClick: () => setSection(item[0]),
                },
                  h('span', { className: 'aiosn-intent-menu-icon', 'aria-hidden': true }, h(AppGlyph, { kind: item[2], size: 22 })),
                  h('span', { className: 'aiosn-intent-menu-title' }, t(item[1])),
                  h('span', { className: 'aiosn-intent-menu-chevron', 'aria-hidden': true }, '›'),
                )),
              ),
            )
          : h(React.Fragment, null,
              h('div', { className: 'aiosn-intent-detail-head' },
                h('button', { type: 'button', className: 'aiosn-secondary-btn aiosn-intent-back', onClick: () => setSection('menu') }, '← ' + t('projects.back')),
                h('h3', { className: 'aiosn-intent-detail-title' }, t(section === 'projects' ? 'projects.menuProjects' : section === 'goals' ? 'projects.menuGoals' : 'projects.menuTelemetry')),
              ),
              section === 'projects' && h('div', { className: 'aiosn-project-list' },
                state.projects.length === 0 ? h('div', { className: 'aiosn-note' }, t('projects.none')) : state.projects.map((project) => {
                  const isSelected = selected && (project.id === selected.id || project.key === selected.key)
                  const readiness = isSelected && goals.length > 0
                    ? Math.round(goals.reduce((sum, goal) => sum + (Number(goal.progress) || 0), 0) / goals.length)
                    : (Number.isFinite(Number(project.progress)) ? Number(project.progress) : null)
                  return h('article', { key: project.id || project.key, className: 'aiosn-project-row' + (isSelected ? ' is-selected' : '') },
                    h('div', { className: 'aiosn-project-row-head' },
                      h('div', null,
                        h('div', { className: 'aiosn-project-name' }, project.name || project.key || project.id),
                        h('div', { className: 'aiosn-project-meta' }, (project.key || project.id || '') + ' · ' + (project.status || 'active')),
                        project.description && h('div', { className: 'aiosn-project-meta' }, project.description),
                      ),
                      h('span', { className: 'aiosn-tag' }, readiness !== null ? t('projects.ready', { value: String(readiness) }) : (project.status || 'active')),
                    ),
                    h('div', { className: 'aiosn-project-stats' },
                      h('span', null, t('projects.openTasks', { count: String(Number(project.openTasks) || 0) })),
                      h('span', null, t('projects.repos', { count: String(Number(project.repoCount) || 0) })),
                      h('span', null, t('projects.plugins', { count: String(Number(project.pluginCount) || 0) })),
                    ),
                  )
                }),
              ),
              section === 'goals' && h('div', { className: 'aiosn-project-list' },
                selected && h('div', { className: 'aiosn-project-meta' }, selected.name || selected.key || selected.id),
                goals.length === 0 ? h('div', { className: 'aiosn-note' }, t('projects.noGoals')) : goals.map((goal) => h('article', { key: goal.id || goal.title, className: 'aiosn-project-row' },
                  h('div', { className: 'aiosn-project-row-head' },
                    h('div', { className: 'aiosn-project-name' }, goal.title || goal.id),
                    h('span', { className: 'aiosn-tag' }, String(Number(goal.progress) || 0) + '%'),
                  ),
                  h('div', { className: 'aiosn-project-meta' }, [goal.status, goal.owner, goal.dueAt ? 'due ' + String(goal.dueAt).slice(0, 10) : null].filter(Boolean).join(' · ')),
                  h('div', { className: 'aiosn-project-stats' },
                    h('span', null, t('projects.openTasks', { count: String(Math.max(0, (Number(goal.taskCount) || 0) - (Number(goal.doneCount) || 0))) })),
                    h('span', null, (String(Number(goal.doneCount) || 0) + ' / ' + String(Number(goal.taskCount) || 0)) + ' done'),
                  ),
                )),
              ),
              section === 'usage' && h('aside', { className: 'aiosn-telemetry-card' },
                h('div', { className: 'aiosn-tabs is-compact' },
                  [['7d', 'projects.period7'], ['30d', 'projects.period30'], ['all', 'projects.periodAll']].map((item) => h('button', {
                    key: item[0], type: 'button', className: 'aiosn-tab' + (period === item[0] ? ' is-selected' : ''), onClick: () => setPeriod(item[0]),
                  }, t(item[1]))),
                ),
                h('div', { className: 'aiosn-telemetry-grid' },
                  h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('projects.actual')), h('strong', null, usd(usage && usage.costs && usage.costs.actual ? usage.costs.actual.usd : 0))),
                  h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('projects.sessions')), h('strong', null, count(usage && usage.sessions ? usage.sessions.count : 0))),
                  h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('projects.tokens')), h('strong', null, count(tokens))),
                  h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('projects.comparison')), h('strong', null, usd(usage && usage.costs && usage.costs.hypothetical ? usage.costs.hypothetical.usd : 0))),
                ),
                Array.isArray(usage && usage.daily) && usage.daily.length > 0 && h('div', { className: 'aiosn-spark-bars', 'aria-hidden': true },
                  usage.daily.slice(-24).map((entry) => {
                    const max = Math.max(0.000001, ...usage.daily.map((item) => Number(item.actualUsd) || 0))
                    return h('span', { key: entry.day, className: 'aiosn-spark-bar', title: entry.day + ' ' + usd(entry.actualUsd), style: { height: Math.max(4, Math.round((Number(entry.actualUsd) || 0) / max * 100)) + '%' } })
                  }),
                ),
                usage && usage.range && h('div', { className: 'aiosn-pane-note' }, usage.range.from + ' → ' + usage.range.to),
              ),
            )),
      )
    }

    function MemoryApp({ t }) {
      const [state, setState] = useState({ status: 'loading', error: '', entries: [] })
      const load = useCallback(async () => {
        setState((current) => ({ ...current, status: current.entries.length > 0 ? 'refreshing' : 'loading', error: '' }))
        try {
          const response = await fetch('/project-office/state', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error('project office HTTP ' + response.status)
          setState({ status: 'ready', error: '', entries: Array.isArray(payload.knowledge) ? payload.knowledge : [] })
        } catch (problem) {
          setState((current) => ({ ...current, status: 'error', error: t('memory.error', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }, [t])
      useEffect(() => { void load() }, [load])
      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('app.memory.title')),
            h('p', { className: 'aiosn-app-subtitle' }, t('memory.subtitle')),
          ),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void load() } }, t('memory.refresh')),
        ),
        state.status === 'loading' && h('div', { className: 'aiosn-note' }, t('memory.loading')),
        state.status === 'error' && h('div', { className: 'aiosn-status is-error', role: 'alert' }, state.error),
        state.status !== 'error' && state.entries.length === 0 && state.status !== 'loading' && h('div', { className: 'aiosn-note' }, t('memory.empty')),
        state.entries.map((entry) => h('article', { key: entry.id || entry.title, className: 'aiosn-memory-row' },
          h('div', { className: 'aiosn-card-head' },
            h('h3', { className: 'aiosn-section-title' }, entry.title || entry.id || t('memory.untitled')),
            h('span', { className: 'aiosn-tag' }, entry.updatedAt ? String(entry.updatedAt).slice(0, 10) : t('memory.noDate')),
          ),
          entry.excerpt && h('p', { className: 'aiosn-memory-excerpt' }, entry.excerpt),
          h('div', { className: 'aiosn-project-stats' },
            h('span', null, t('memory.source') + ': ' + (entry.source || '—')),
            h('span', null, t('memory.tags') + ': ' + (Array.isArray(entry.tags) && entry.tags.length > 0 ? entry.tags.join(', ') : '—')),
          ),
        )),
      )
    }

    function emptyConnectionForm() {
      return { open: false, name: '', transport: 'streamable-http', url: '', command: '', args: '', cwd: '', auth: 'none', tokenRef: '', oauthClientId: '', oauthScope: '', allowedToolsText: '', busy: false, secretValue: '', secretBusy: false, secretNotice: '', secretError: '' }
    }

    function permissionRuleFromData(data, agentId) {
      if (!data || !data.policy) return null
      if (agentId === 'default') return data.policy.defaults || null
      const agents = data.policy.agents || {}
      return Object.prototype.hasOwnProperty.call(agents, agentId) ? agents[agentId] : null
    }

    function permissionDraftFromRule(rule) {
      if (!rule) return { mode: 'allowlist', tools: [], connections: [] }
      return {
        mode: rule.mode === 'blocklist' ? 'blocklist' : 'allowlist',
        tools: Array.isArray(rule.tools) ? rule.tools.slice() : [],
        connections: Array.isArray(rule.connections) ? rule.connections.slice() : [],
      }
    }

    function WatchdogApp({ t, openApp }) {
      const [deviceState, setDeviceState] = useState({ status: 'loading', error: '', data: null })
      const [govState, setGovState] = useState({ status: 'loading', error: '', data: null })
      const [autoWatch, setAutoWatch] = useState(false)
      const [section, setSection] = useState('menu')
      const [vaultState, setVaultState] = useState({ status: 'idle', error: '', data: null })
      const [vaultForm, setVaultForm] = useState({ ref: '', customRef: '', value: '', busy: false, error: '', notice: '' })
      const [sweepState, setSweepState] = useState({ status: 'idle', error: '', data: null, busy: false, bulkBusy: false, bulkScope: 'all', itemBusy: '', confirmDelete: '', confirmBulk: '', confirmRestore: '', notice: '', projectBusy: '', restoreBusy: '' })
      const [accessState, setAccessState] = useState({ status: 'idle', approvals: [], agents: [], approvalsError: '', agentsError: '' })
      const [decisionBusy, setDecisionBusy] = useState('')
      const [decisionError, setDecisionError] = useState('')
      const [connectionsState, setConnectionsState] = useState({ status: 'idle', error: '', data: null })
      const [connectionForm, setConnectionForm] = useState(emptyConnectionForm())
      const [connectionBusy, setConnectionBusy] = useState('')
      const [connectionNotice, setConnectionNotice] = useState('')
      const [connectionError, setConnectionError] = useState('')
      const [permissionsState, setPermissionsState] = useState({ status: 'idle', error: '', data: null })
      const [permissionSelected, setPermissionSelected] = useState('default')
      const [permissionDraft, setPermissionDraft] = useState({ mode: 'allowlist', tools: [], connections: [] })
      const [permissionDirty, setPermissionDirty] = useState(false)
      const [permissionBusy, setPermissionBusy] = useState(false)
      const [permissionNotice, setPermissionNotice] = useState('')
      const [permissionError, setPermissionError] = useState('')
      const [videoReviewsState, setVideoReviewsState] = useState({ status: 'idle', error: '', reviews: [] })
      const [reviewArtifactsState, setReviewArtifactsState] = useState({ status: 'idle', error: '', artifacts: [], available: false, revision: null })
      const [reviewDecisionDraft, setReviewDecisionDraft] = useState({})
      const inFlightRef = useRef(false)

      const load = useCallback(async () => {
        if (inFlightRef.current) return
        inFlightRef.current = true
        setDeviceState((current) => ({ ...current, status: current.data ? 'refreshing' : 'loading', error: '' }))
        setGovState((current) => ({ ...current, status: current.data ? 'refreshing' : 'loading', error: '' }))
        const fetchJson = async (url) => {
          const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          return { ok: response.ok, status: response.status, payload }
        }
        try {
          const [deviceResult, govResult] = await Promise.allSettled([
            fetchJson('/aios-watchdog/security'),
            fetchJson('/project-office/state'),
          ])
          if (deviceResult.status === 'fulfilled') {
            const result = deviceResult.value
            if (!result.ok || !result.payload || result.payload.ok !== true) {
              const message = result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status
              setDeviceState((current) => ({ status: 'error', error: t('watchdog.deviceError', { message }), data: current.data }))
            } else {
              setDeviceState({ status: 'ready', error: '', data: result.payload })
            }
          } else {
            const message = deviceResult.reason instanceof Error ? deviceResult.reason.message : String(deviceResult.reason)
            setDeviceState((current) => ({ status: 'error', error: t('watchdog.deviceError', { message }), data: current.data }))
          }
          if (govResult.status === 'fulfilled') {
            const result = govResult.value
            if (!result.ok || !result.payload || result.payload.ok !== true) {
              const message = result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status
              setGovState((current) => ({ status: 'error', error: t('watchdog.error', { message }), data: current.data }))
            } else {
              setGovState({ status: 'ready', error: '', data: result.payload.watchdog || {} })
            }
          } else {
            const message = govResult.reason instanceof Error ? govResult.reason.message : String(govResult.reason)
            setGovState((current) => ({ status: 'error', error: t('watchdog.error', { message }), data: current.data }))
          }
        } finally {
          inFlightRef.current = false
        }
      }, [t])

      useEffect(() => { void load() }, [load])
      useEffect(() => {
        if (!autoWatch) return undefined
        const timer = setInterval(() => { void load() }, 30000)
        return () => clearInterval(timer)
      }, [autoWatch, load])

      const loadVault = async () => {
        setVaultState((current) => ({ status: current.data ? 'refreshing' : 'loading', error: '', data: current.data }))
        try {
          const fetchJson = async (url) => {
            const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const payload = await response.json().catch(() => null)
            return { ok: response.ok, status: response.status, payload }
          }
          const customRefs = readCustomVaultRefs()
          const statusUrl = customRefs.length > 0
            ? '/aios-watchdog/credentials?refs=' + encodeURIComponent(customRefs.join(','))
            : '/aios-watchdog/credentials'
          const [adminResult, statusResult] = await Promise.allSettled([
            fetchJson('/api/watchdog-admin/credentials'),
            fetchJson(statusUrl),
          ])
          const admin = adminResult.status === 'fulfilled' && adminResult.value.ok && adminResult.value.payload && adminResult.value.payload.ok === true ? adminResult.value.payload : null
          const status = statusResult.status === 'fulfilled' && statusResult.value.ok && statusResult.value.payload && statusResult.value.payload.ok === true ? statusResult.value.payload : null
          if (!admin && !status) {
            const failure = adminResult.status === 'fulfilled' ? adminResult.value : statusResult.value
            const message = failure && failure.payload && failure.payload.error ? failure.payload.error : 'HTTP ' + (failure ? failure.status : 'unavailable')
            throw new Error(message)
          }
          const byRef = new Map()
          if (status && Array.isArray(status.credentials)) {
            for (const item of status.credentials) if (item && item.credentialRef) byRef.set(item.credentialRef, item)
          }
          if (admin && Array.isArray(admin.credentials)) {
            for (const item of admin.credentials) if (item && item.credentialRef) byRef.set(item.credentialRef, item)
          }
          for (const ref of customRefs) {
            if (!byRef.has(ref)) {
              byRef.set(ref, { credentialRef: ref, configured: false, isCustom: true, writable: true, masked: null })
            }
          }
          const credentials = Array.from(byRef.values())
          const requests = admin && Array.isArray(admin.requests) ? admin.requests : []
          setVaultState({ status: 'ready', error: '', data: { credentials, requests } })
          setVaultForm((current) => (
            current.ref === '__custom__' || (current.ref && byRef.has(current.ref))
              ? current
              : { ...current, ref: (credentials[0] && credentials[0].credentialRef) || 'CLOUDFLARE_API_TOKEN' }
          ))
        } catch (problem) {
          setVaultState({ status: 'error', error: t('watchdog.passwordsError', { message: problem instanceof Error ? problem.message : String(problem) }), data: null })
        }
      }

      const sweepRequest = async (method, body) => {
        const options = {
          method, credentials: 'same-origin',
          headers: body ? { 'content-type': 'application/json', accept: 'application/json' } : { accept: 'application/json' },
        }
        if (body) options.body = JSON.stringify(body)
        const response = await fetch('/api/watchdog-admin/sweep', options)
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload || payload.ok !== true) {
          throw new Error(payload && payload.error ? String(payload.error) : 'HTTP ' + response.status)
        }
        return payload
      }

      const loadSweep = async () => {
        setSweepState((current) => ({ ...current, status: 'loading', error: '', confirmDelete: '', confirmBulk: '', confirmRestore: '', bulkScope: 'all' }))
        try {
          const payload = await sweepRequest('GET')
          setSweepState((current) => ({ ...current, status: 'ready', error: '', data: payload, confirmDelete: '', confirmBulk: '', confirmRestore: '', bulkScope: 'all' }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            status: 'error',
            error: t('watchdog.sweepLoadError', { message: problem instanceof Error ? problem.message : String(problem) }),
            confirmDelete: '',
            confirmBulk: '',
            confirmRestore: '',
            bulkScope: 'all',
          }))
        }
      }

      const runSweep = async () => {
        if (sweepState.busy || sweepState.bulkBusy || sweepState.restoreBusy) return
        setSweepState((current) => ({ ...current, busy: true, error: '', notice: '', confirmDelete: '', confirmBulk: '', confirmRestore: '', bulkScope: 'all' }))
        try {
          const payload = await sweepRequest('POST', { action: 'run' })
          setSweepState((current) => ({ ...current, busy: false, status: 'ready', error: '', data: payload, notice: t('watchdog.sweepRunDone'), confirmDelete: '', confirmBulk: '', confirmRestore: '', bulkScope: 'all' }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            busy: false,
            error: t('watchdog.sweepError', { message: problem instanceof Error ? problem.message : String(problem) }),
            confirmDelete: '',
            confirmBulk: '',
            confirmRestore: '',
            bulkScope: 'all',
          }))
        }
      }

      const applySweepRecommendations = async (mode, sourceId) => {
        const applyMode = mode === 'deletes-only' || mode === 'holds-only' ? mode : 'all'
        if (sweepState.busy || sweepState.bulkBusy || sweepState.restoreBusy || sweepState.itemBusy || sweepState.projectBusy) return
        const scopedSource = sourceId && sourceId !== 'all' ? String(sourceId) : ''
        const body = { action: 'apply-recommendations', mode: applyMode }
        if (scopedSource) body.sourceId = scopedSource
        setSweepState((current) => ({ ...current, bulkBusy: true, bulkScope: 'all', confirmBulk: '', confirmDelete: '', confirmRestore: '', error: '', notice: '' }))
        try {
          const fresh = await sweepRequest('POST', { action: 'run' })
          setSweepState((current) => ({ ...current, status: 'ready', error: '', data: fresh }))
          const payload = await sweepRequest('POST', body)
          const bulk = payload && payload.bulk && typeof payload.bulk === 'object' ? payload.bulk : {}
          const deleted = Number.isFinite(Number(bulk.deleted)) ? Number(bulk.deleted) : 0
          const held = Number.isFinite(Number(bulk.held)) ? Number(bulk.held) : 0
          const failed = Array.isArray(bulk.failed) ? bulk.failed : []
          setSweepState((current) => ({
            ...current,
            bulkBusy: false,
            bulkScope: 'all',
            status: 'ready',
            data: payload,
            confirmBulk: '',
            confirmDelete: '',
            confirmRestore: '',
            notice: t('watchdog.sweepApplied', { deleted: String(deleted), held: String(held) }),
            error: failed.length > 0 ? t('watchdog.sweepBulkFailed', { failed: String(failed.length) }) : '',
          }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            bulkBusy: false,
            bulkScope: 'all',
            confirmBulk: '',
            confirmDelete: '',
            confirmRestore: '',
            notice: '',
            error: t('watchdog.sweepError', { message: problem instanceof Error ? problem.message : String(problem) }),
          }))
        }
      }

      const restoreSweep = async (itemId, sourceId) => {
        const restoreItem = itemId ? String(itemId) : ''
        const restoreSource = !restoreItem && sourceId && sourceId !== 'all' ? String(sourceId) : ''
        if (!restoreItem && !restoreSource) return
        if (sweepState.busy || sweepState.bulkBusy || sweepState.restoreBusy || sweepState.itemBusy || sweepState.projectBusy) return
        const body = { action: 'restore' }
        if (restoreItem) body.itemId = restoreItem
        else body.sourceId = restoreSource
        setSweepState((current) => ({ ...current, restoreBusy: restoreItem || 'source:' + restoreSource, confirmRestore: '', confirmDelete: '', confirmBulk: '', error: '', notice: '' }))
        try {
          const payload = await sweepRequest('POST', body)
          const restore = payload && payload.restore && typeof payload.restore === 'object' ? payload.restore : {}
          const restored = Number.isFinite(Number(restore.restored)) ? Number(restore.restored) : 0
          const failed = Array.isArray(restore.failed) ? restore.failed : []
          const noticeText = restoreItem
            ? (failed.length > 0 && restored === 0 ? '' : t('watchdog.sweepRestored'))
            : (restored > 0 ? t('watchdog.sweepRestoredFolder', { restored: String(restored) }) : '')
          setSweepState((current) => ({
            ...current,
            restoreBusy: '',
            status: 'ready',
            data: payload,
            confirmRestore: '',
            confirmDelete: '',
            confirmBulk: '',
            notice: noticeText,
            error: failed.length > 0 ? t('watchdog.sweepRestoreFailed', { failed: String(failed.length) }) : '',
          }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            restoreBusy: '',
            confirmRestore: '',
            confirmDelete: '',
            confirmBulk: '',
            notice: '',
            error: t('watchdog.sweepError', { message: problem instanceof Error ? problem.message : String(problem) }),
          }))
        }
      }

      const decideSweepItem = async (itemId, decision, project) => {
        if (!itemId || sweepState.itemBusy || sweepState.bulkBusy || sweepState.restoreBusy) return
        const knownItems = sweepState.data && Array.isArray(sweepState.data.items) ? sweepState.data.items : []
        const target = knownItems.find((item) => item && item.itemId === itemId)
        const envSave = decision === 'save' && !!target && target.kind === 'env_key'
        setSweepState((current) => ({ ...current, itemBusy: itemId + ':' + decision, error: '', notice: '', confirmDelete: '', confirmBulk: '', confirmRestore: '' }))
        try {
          const payload = await sweepRequest('POST', { action: 'decide', itemId, decision, project })
          setSweepState((current) => ({
            ...current,
            itemBusy: '',
            status: 'ready',
            error: '',
            data: payload,
            confirmDelete: '',
            confirmBulk: '',
            confirmRestore: '',
            notice: decision === 'delete' ? t('watchdog.sweepDeleted') : envSave ? t('watchdog.sweepHeldEnv') : t('watchdog.sweepHeld'),
          }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            itemBusy: '',
            error: t('watchdog.sweepError', { message: problem instanceof Error ? problem.message : String(problem) }),
            confirmDelete: '',
            confirmBulk: '',
            confirmRestore: '',
          }))
        }
      }

      const assignSweepProject = async (itemId, project) => {
        if (!itemId || !project || sweepState.projectBusy || sweepState.bulkBusy || sweepState.restoreBusy) return
        setSweepState((current) => ({ ...current, projectBusy: itemId, error: '', notice: '', confirmDelete: '', confirmBulk: '', confirmRestore: '' }))
        try {
          const payload = await sweepRequest('POST', { action: 'assign', itemId, project })
          setSweepState((current) => ({ ...current, projectBusy: '', status: 'ready', error: '', data: payload, notice: t('watchdog.sweepProjectSaved'), confirmDelete: '', confirmBulk: '', confirmRestore: '' }))
        } catch (problem) {
          setSweepState((current) => ({
            ...current,
            projectBusy: '',
            error: t('watchdog.sweepError', { message: problem instanceof Error ? problem.message : String(problem) }),
            confirmDelete: '',
            confirmBulk: '',
            confirmRestore: '',
          }))
        }
      }

      const copySweepReport = async () => {
        const data = sweepState.data
        const text = data && typeof data.reportText === 'string' ? data.reportText : ''
        if (!text) return
        try {
          if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('clipboard-unavailable')
          }
          await navigator.clipboard.writeText(text)
          setSweepState((current) => ({ ...current, error: '', notice: t('watchdog.sweepCopied') }))
        } catch (problem) {
          setSweepState((current) => ({ ...current, notice: '', error: t('watchdog.sweepCopyFailed') }))
        }
      }

      const loadAccess = async () => {
        setAccessState((current) => ({ ...current, status: current.approvals.length || current.agents.length ? 'refreshing' : 'loading', approvalsError: '', agentsError: '' }))
        const fetchJson = async (url) => {
          const response = await fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          return { ok: response.ok, status: response.status, payload }
        }
        const [approvalsResult, agentsResult] = await Promise.allSettled([
          fetchJson('/api/watchdog-admin/approvals'),
          fetchJson('/project-office/agents'),
        ])
        let approvals = []
        let approvalsError = ''
        let agents = []
        let agentsError = ''
        if (approvalsResult.status === 'fulfilled') {
          const result = approvalsResult.value
          if (!result.ok || !result.payload || result.payload.ok !== true) approvalsError = result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status
          else approvals = Array.isArray(result.payload.requests) ? result.payload.requests : []
        } else {
          approvalsError = approvalsResult.reason instanceof Error ? approvalsResult.reason.message : String(approvalsResult.reason)
        }
        if (agentsResult.status === 'fulfilled') {
          const result = agentsResult.value
          if (!result.ok || !result.payload || !Array.isArray(result.payload.agents)) agentsError = result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status
          else agents = result.payload.agents
        } else {
          agentsError = agentsResult.reason instanceof Error ? agentsResult.reason.message : String(agentsResult.reason)
        }
        setAccessState({ status: 'ready', approvals, agents, approvalsError, agentsError })
      }

      const loadConnections = async () => {
        setConnectionsState((current) => ({ ...current, status: current.data ? 'refreshing' : 'loading', error: '' }))
        try {
          const response = await fetch('/api/aios-watchdog/connections', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setConnectionsState({ status: 'ready', error: '', data: payload })
        } catch (problem) {
          setConnectionsState((current) => ({ status: 'error', error: t('watchdog.connectionsLoadError', { message: problem instanceof Error ? problem.message : String(problem) }), data: current.data }))
        }
      }

      const postWatchdogJson = async (url, body) => {
        const response = await fetch(url, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body),
        })
        const payload = await response.json().catch(() => null)
        return { ok: response.ok && !!payload && payload.ok === true, status: response.status, payload }
      }

      const loadPermissions = async () => {
        setPermissionsState((current) => ({ status: current.data ? 'refreshing' : 'loading', error: '', data: current.data }))
        try {
          const response = await fetch('/api/aios-watchdog/permissions', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setPermissionDirty(false)
          setPermissionsState({ status: 'ready', error: '', data: payload })
        } catch (problem) {
          setPermissionsState((current) => ({
            ...current,
            status: 'error',
            error: t('watchdog.permissionsError', { message: problem instanceof Error ? problem.message : String(problem) }),
          }))
        }
      }

      const saveConnection = async (mode) => {
        if (connectionForm.busy || connectionBusy) return
        setConnectionForm((current) => ({ ...current, busy: true }))
        setConnectionError('')
        setConnectionNotice('')
        try {
          const data = connectionsState.data || {}
          const connectors = data.connectors || {}
          const draft = {
            name: connectionForm.name, transport: connectionForm.transport, url: connectionForm.url,
            command: connectionForm.command, args: connectionForm.args, cwd: connectionForm.cwd,
            auth: connectionForm.auth, tokenRef: connectionForm.tokenRef,
            oauth: { clientId: connectionForm.oauthClientId, scope: connectionForm.oauthScope },
            allowedTools: connectionForm.allowedToolsText.trim()
              ? connectionForm.allowedToolsText.split(',').map((entry) => entry.trim()).filter(Boolean)
              : null,
          }
          const result = await postWatchdogJson('/api/aios-watchdog/connections', {
            action: 'save', draft, mode, revision: connectors.revision || undefined,
          })
          if (!result.ok) throw new Error(result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status)
          if (result.payload && result.payload.warning) setConnectionError(String(result.payload.warning))
          else setConnectionNotice(t(mode === 'stage' ? 'watchdog.connectionStagedNotice' : 'watchdog.connectionSaved'))
          setConnectionForm(emptyConnectionForm())
          await loadConnections()
        } catch (problem) {
          setConnectionForm((current) => ({ ...current, busy: false }))
          setConnectionError(t('watchdog.connectionSaveError', { message: problem instanceof Error ? problem.message : String(problem) }))
        }
      }

      const saveConnectionSecret = async () => {
        if (connectionForm.secretBusy || connectionForm.busy) return
        const ref = String(connectionForm.tokenRef || '').trim()
        const value = connectionForm.secretValue
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(ref)) {
          setConnectionForm((current) => ({ ...current, secretError: t('watchdog.connectionSecretNeedName'), secretNotice: '' }))
          return
        }
        if (!value) {
          setConnectionForm((current) => ({ ...current, secretError: t('watchdog.connectionSecretNeedValue'), secretNotice: '' }))
          return
        }
        setConnectionForm((current) => ({ ...current, secretBusy: true, secretError: '', secretNotice: '' }))
        try {
          const response = await fetch('/api/watchdog-admin/credentials', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              credentialRef: ref, value,
              provider: /^CLOUDFLARE_/i.test(ref) ? 'cloudflare' : /^GITHUB_/i.test(ref) ? 'github' : 'watchdog',
              reason: 'Owner saved a connection secret from AI OS Watchdog Connections',
              scope: 'project',
            }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setConnectionForm((current) => ({ ...current, secretBusy: false, secretValue: '', secretError: '', secretNotice: t('watchdog.connectionSecretSaved') }))
          await loadVault()
        } catch (problem) {
          setConnectionForm((current) => ({
            ...current, secretBusy: false, secretError: t('watchdog.connectionSecretError', { message: problem instanceof Error ? problem.message : String(problem) }), secretNotice: '',
          }))
        }
      }

      const connectionAction = async (action, server) => {
        if (connectionBusy || !server || !server.id) return
        setConnectionBusy(action + ':' + server.id)
        setConnectionError('')
        setConnectionNotice('')
        try {
          const data = connectionsState.data || {}
          const revision = data.connectors && data.connectors.revision
          const result = await postWatchdogJson('/api/aios-watchdog/connections', { action, id: server.id, revision })
          if (!result.ok) throw new Error(result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status)
          setConnectionNotice(t(
            action === 'enable' ? 'watchdog.connectionEnabledNotice'
              : action === 'disable' ? 'watchdog.connectionDisabledNotice'
                : action === 'authorize' ? 'watchdog.connectionAuthorizeNotice'
                  : action === 'sign_out' ? 'watchdog.connectionSignOutNotice'
                    : 'watchdog.connectionRemovedNotice',
          ))
        } catch (problem) {
          setConnectionError(t('watchdog.connectionActionError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          setConnectionBusy('')
          await loadConnections()
        }
      }

      const choosePermissionAgent = (agentId) => {
        setPermissionSelected(agentId)
        setPermissionDraft(permissionDraftFromRule(permissionRuleFromData(permissionsState.data, agentId)))
        setPermissionDirty(false)
        setPermissionNotice('')
        setPermissionError('')
      }

      const togglePermission = (field, value) => {
        setPermissionDirty(true)
        setPermissionNotice('')
        setPermissionError('')
        setPermissionDraft((current) => {
          const list = Array.isArray(current[field]) ? current[field] : []
          const next = list.includes(value) ? list.filter((entry) => entry !== value) : list.concat([value])
          return { ...current, [field]: next }
        })
      }

      const savePermissions = async () => {
        if (permissionBusy || !permissionsState.data) return
        setPermissionBusy(true)
        setPermissionNotice('')
        setPermissionError('')
        try {
          const policy = permissionsState.data.policy || {}
          const result = await postWatchdogJson('/api/aios-watchdog/permissions', {
            action: 'set', agentId: permissionSelected,
            rule: { mode: permissionDraft.mode, tools: permissionDraft.tools, connections: permissionDraft.connections },
            expectedRevision: Number.isInteger(policy.revision) ? policy.revision : permissionsState.data.revision,
          })
          if (!result.ok) throw new Error(result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status)
          setPermissionDirty(false)
          setPermissionsState({ status: 'ready', error: '', data: result.payload })
          setPermissionNotice(t('watchdog.permissionsSaved'))
        } catch (problem) {
          setPermissionError(t('watchdog.permissionsSaveError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          setPermissionBusy(false)
        }
      }

      const resetPermissions = async () => {
        if (permissionBusy || !permissionsState.data) return
        setPermissionBusy(true)
        setPermissionNotice('')
        setPermissionError('')
        try {
          const policy = permissionsState.data.policy || {}
          const result = await postWatchdogJson('/api/aios-watchdog/permissions', {
            action: 'delete', agentId: permissionSelected,
            expectedRevision: Number.isInteger(policy.revision) ? policy.revision : permissionsState.data.revision,
          })
          if (!result.ok) throw new Error(result.payload && result.payload.error ? result.payload.error : 'HTTP ' + result.status)
          setPermissionDirty(false)
          setPermissionsState({ status: 'ready', error: '', data: result.payload })
          setPermissionNotice(t('watchdog.permissionsResetDone'))
        } catch (problem) {
          setPermissionError(t('watchdog.permissionsSaveError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          setPermissionBusy(false)
        }
      }

      const loadVideoReviews = useCallback(async () => {
        setVideoReviewsState((current) => ({ ...current, status: current.reviews.length ? 'refreshing' : 'loading', error: '' }))
        try {
          const response = await fetch('/api/aios-video-reviewer', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setVideoReviewsState({ status: 'ready', error: '', reviews: Array.isArray(payload.reviews) ? payload.reviews : [] })
        } catch (problem) {
          setVideoReviewsState((current) => ({ ...current, status: 'error', error: t('watchdog.reviewsError', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }, [t])

      const loadReviewArtifacts = useCallback(async () => {
        setReviewArtifactsState((current) => ({ ...current, status: current.artifacts.length ? 'refreshing' : 'loading', error: '' }))
        try {
          const response = await fetch('/api/aios-review-artifacts', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setReviewArtifactsState({
            status: 'ready',
            error: payload.available === false ? (payload.error || t('watchdog.reviewArtifactsUnavailable')) : '',
            artifacts: Array.isArray(payload.artifacts) ? payload.artifacts : [],
            available: payload.available !== false,
            revision: payload.revision == null ? null : payload.revision,
          })
        } catch (problem) {
          setReviewArtifactsState((current) => ({ ...current, status: 'error', error: t('watchdog.reviewArtifactsError', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }, [t])

      const updateReviewDraft = (id, patch) => {
        setReviewDecisionDraft((current) => ({
          ...current,
          [id]: { comment: '', busy: '', error: '', notice: '', ...(current[id] || {}), ...patch },
        }))
      }

      // Owner decision actions post to the Watchdog route (recordedBy owner).
      // The agent tool cannot accept, decline, defer or comment.
      const submitReviewDecision = async (artifact, action, optionId) => {
        const draft = reviewDecisionDraft[artifact.id] || { comment: '' }
        updateReviewDraft(artifact.id, { busy: action, error: '', notice: '' })
        try {
          const response = await fetch('/api/aios-review-artifacts', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              action,
              id: artifact.id,
              expectedRevision: reviewArtifactsState.revision,
              comment: draft.comment || undefined,
              optionId,
            }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setReviewArtifactsState((current) => ({
            ...current,
            status: 'ready',
            error: '',
            artifacts: Array.isArray(payload.artifacts) ? payload.artifacts : current.artifacts,
            revision: payload.revision == null ? current.revision : payload.revision,
          }))
          setReviewDecisionDraft((current) => ({ ...current, [artifact.id]: { comment: '', busy: '', error: '', notice: t('watchdog.reviewArtifactDecisionDone') } }))
        } catch (problem) {
          updateReviewDraft(artifact.id, {
            busy: '',
            notice: '',
            error: t('watchdog.reviewArtifactDecisionError', { message: problem instanceof Error ? problem.message : String(problem) }),
          })
        }
      }

      useEffect(() => {
        if (section === 'passwords') { void loadVault(); void loadSweep() }
        else if (section === 'agents') { void loadAccess(); void load() }
        else if (section === 'connections') void loadConnections()
        else if (section === 'permissions') void loadPermissions()
        else if (section === 'reviews') { void loadVideoReviews(); void loadReviewArtifacts() }
      }, [section, loadVideoReviews, loadReviewArtifacts])

      useEffect(() => {
        if (section !== 'permissions' || !permissionsState.data || permissionDirty) return
        const data = permissionsState.data
        const liveIds = new Set((Array.isArray(data.liveAgents) ? data.liveAgents : []).map((agent) => agent && agent.id).filter(Boolean))
        const stored = data.policy && data.policy.agents ? data.policy.agents : {}
        const known = permissionSelected === 'default' || liveIds.has(permissionSelected) || Object.prototype.hasOwnProperty.call(stored, permissionSelected)
        const chosen = known ? permissionSelected : 'default'
        if (chosen !== permissionSelected) setPermissionSelected(chosen)
        setPermissionDraft(permissionDraftFromRule(permissionRuleFromData(data, chosen)))
      }, [permissionsState.data, section])

      const saveCredential = async (event) => {
        if (event) event.preventDefault()
        const customRef = String(vaultForm.customRef || '').trim()
        const ref = vaultForm.ref === '__custom__' ? customRef : String(vaultForm.ref || '').trim()
        const value = vaultForm.value
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(ref) || !value || vaultForm.busy) return
        setVaultForm((current) => ({ ...current, busy: true, error: '', notice: '' }))
        try {
          const response = await fetch('/api/watchdog-admin/credentials', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              credentialRef: ref, value,
              provider: /^CLOUDFLARE_/i.test(ref) ? 'cloudflare' : /^GITHUB_/i.test(ref) ? 'github' : 'watchdog',
              reason: 'Owner updated credential from AI OS Watchdog',
              scope: 'project',
            }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          if (vaultForm.ref === '__custom__') rememberCustomVaultRef(ref)
          setVaultForm((current) => ({ ...current, ref, customRef: '', value: '', busy: false, error: '', notice: t('watchdog.passwordSaved') }))
          await loadVault()
        } catch (problem) {
          setVaultForm((current) => ({ ...current, busy: false, error: t('watchdog.passwordSaveError', { message: problem instanceof Error ? problem.message : String(problem) }), notice: '' }))
        }
      }

      const declineCredential = async (requestId) => {
        if (!requestId || vaultForm.busy) return
        setVaultForm((current) => ({ ...current, busy: true, error: '', notice: '' }))
        try {
          const response = await fetch('/api/watchdog-admin/credentials', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ action: 'decline', requestId }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setVaultForm((current) => ({ ...current, busy: false }))
          await loadVault()
        } catch (problem) {
          setVaultForm((current) => ({ ...current, busy: false, error: t('watchdog.passwordSaveError', { message: problem instanceof Error ? problem.message : String(problem) }) }))
        }
      }

      const decideApproval = async (entry, decision) => {
        if (!entry || !entry.requestId || decisionBusy) return
        setDecisionBusy(entry.requestId + ':' + decision)
        setDecisionError('')
        try {
          const response = await fetch('/api/watchdog-admin/approvals', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              requestId: entry.requestId, subjectDigest: entry.subjectDigest, decision,
              approvalRequestId: entry.approvalRequestId ?? null, source: entry.source || 'watchdog',
            }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          await loadAccess()
        } catch (problem) {
          setDecisionError(t('watchdog.decisionError', { message: problem instanceof Error ? problem.message : String(problem) }))
        } finally {
          setDecisionBusy('')
        }
      }

      const device = deviceState.data
      const checks = device && Array.isArray(device.checks) ? device.checks : []
      const posture = device && typeof device.posture === 'string' ? device.posture : 'partial'
      const postureTitle = posture === 'protected' ? t('watchdog.postureProtected') : posture === 'risk' ? t('watchdog.postureRisk') : posture === 'attention' ? t('watchdog.postureAttention') : t('watchdog.posturePartial')
      const postureNote = t(posture === 'protected' ? 'watchdog.postureProtectedNote' : posture === 'risk' ? 'watchdog.postureRiskNote' : posture === 'attention' ? 'watchdog.postureAttentionNote' : 'watchdog.posturePartialNote')
      const statusLabel = (status) => status === 'good' ? t('watchdog.statusGood') : status === 'attention' ? t('watchdog.statusAttention') : status === 'risk' ? t('watchdog.statusRisk') : status === 'info' ? t('watchdog.statusInfo') : t('watchdog.statusUnknown')
      const busy = deviceState.status === 'refreshing' || govState.status === 'refreshing' || connectionsState.status === 'refreshing' || permissionsState.status === 'refreshing'
      const gov = govState.data || {}
      const govEvents = Array.isArray(gov.events) ? gov.events : []
      const govSignals = Array.isArray(gov.signals) ? gov.signals : []
      const groups = [
        { id: 'protection', titleKey: 'watchdog.menuProtection', icon: 'shield', items: checks.filter((item) => item && item.group === 'protection') },
        { id: 'activity', titleKey: 'watchdog.menuActivity', icon: 'browser', items: checks.filter((item) => item && item.group === 'activity') },
        { id: 'identity', titleKey: 'watchdog.menuIdentity', icon: 'app', items: checks.filter((item) => item && item.group === 'identity') },
      ]
      const selectedGroup = groups.find((group) => group.id === section) || null
      const attentionChecks = checks.filter((item) => item && (item.status === 'risk' || item.status === 'attention'))
      const attentionGroups = groups.filter((group) => attentionChecks.some((item) => item && item.group === group.id))

      const renderCheck = (item) => h('article', {
        key: item.id || item.label,
        className: 'aiosn-watchdog-check is-' + (item.status || 'unknown'),
      },
        h('span', { className: 'aiosn-watchdog-check-dot', 'aria-hidden': true }),
        h('div', { className: 'aiosn-watchdog-check-copy' },
          h('div', { className: 'aiosn-watchdog-check-top' },
            h('span', { className: 'aiosn-watchdog-check-label' }, item.label || t('watchdog.unknownRule')),
            h('span', { className: 'aiosn-watchdog-check-status' }, statusLabel(item.status)),
          ),
          h('div', { className: 'aiosn-watchdog-check-value' }, item.value || '—'),
          item.detail && h('div', { className: 'aiosn-watchdog-check-detail' }, item.detail),
        ),
      )

      const menuButton = (id, titleKey, icon) => h('button', {
        key: id, type: 'button', className: 'aiosn-watchdog-menu-btn',
        onClick: () => setSection(id),
      },
        h('span', { className: 'aiosn-watchdog-menu-icon', 'aria-hidden': true }, h(AppGlyph, { kind: icon, size: 22 })),
        h('span', { className: 'aiosn-watchdog-menu-title' }, t(titleKey)),
        h('span', { className: 'aiosn-watchdog-menu-chevron', 'aria-hidden': true }, '›'),
      )

      const credentialLabel = (ref) => {
        const labels = {
          CLOUDFLARE_API_TOKEN: 'watchdog.credCloudflareToken',
          CLOUDFLARE_ACCOUNT_ID: 'watchdog.credCloudflareAccount',
          GITHUB_PUBLISH_TOKEN: 'watchdog.credGithubPublishToken',
          GITHUB_PAT: 'watchdog.credGithubPat',
          HOST_TOKEN: 'watchdog.credHostToken',
          FINDINGS_TOKEN: 'watchdog.credFindingsToken',
        }
        return labels[ref] ? t(labels[ref]) : String(ref || '')
      }

      const governanceBody = () => h(React.Fragment, null,
        govState.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, govState.error),
        govState.data && h(React.Fragment, null,
          h('div', { className: 'aiosn-telemetry-grid' },
            h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('watchdog.mode')), h('strong', null, gov.mode || '—')),
            h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('watchdog.enabled')), h('strong', null, gov.enabled === false ? t('watchdog.off') : t('watchdog.on'))),
            h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('watchdog.signals')), h('strong', null, String(govSignals.length))),
            h('div', { className: 'aiosn-telemetry-stat' }, h('span', null, t('watchdog.events')), h('strong', null, String(govEvents.length))),
          ),
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.recent')),
            govEvents.length === 0
              ? h('div', { className: 'aiosn-note' }, t('watchdog.none'))
              : govEvents.slice(0, 20).map((event, index) => h('article', { key: event.id || String(index), className: 'aiosn-watchdog-row' },
                h('div', { className: 'aiosn-card-head' },
                  h('span', { className: 'aiosn-watchdog-rule' }, event.rule || t('watchdog.unknownRule')),
                  h('span', { className: 'aiosn-tag' }, event.decision || event.severity || t('watchdog.recorded')),
                ),
                h('div', { className: 'aiosn-project-meta' },
                  [event.tool, event.severity, event.at].filter(Boolean).join(' · ') || t('watchdog.noDetail'),
                ),
              )),
          ),
        ),
      )

      const renderSweepSection = () => {
        const data = sweepState.data
        const num = (value) => {
          const parsed = Number(value)
          return Number.isFinite(parsed) ? parsed : 0
        }
        const rawProjects = data && Array.isArray(data.projects) ? data.projects.filter((project) => project && project.id) : []
        const projects = rawProjects.slice().sort((left, right) => (left.id === 'uncategorized' ? 0 : 1) - (right.id === 'uncategorized' ? 0 : 1))
        if (!projects.some((project) => project.id === 'uncategorized')) projects.unshift({ id: 'uncategorized', label: t('watchdog.sweepUncategorized') })
        const projectLabel = (id) => {
          if (!id || id === 'uncategorized') return t('watchdog.sweepUncategorized')
          const found = projects.find((project) => project.id === id)
          return found ? String(found.label || found.id) : String(id)
        }
        const sourceStatusLabel = (source) => {
          const status = String(source.status || '')
          const effective = status || (source.exists === false ? 'missing' : '')
          if (effective === 'skipped') return t('watchdog.sweepSourceSkipped')
          if (effective === 'missing') return t('watchdog.sweepSourceMissing')
          if (effective === 'swept') return t('watchdog.sweepSourceSwept')
          if (effective === 'not_scanned') return t('watchdog.sweepSourceNotScanned')
          return effective || t('watchdog.sweepSourceSwept')
        }
        const itemStatusLabel = (status) => status === 'held' ? t('watchdog.sweepStatusHeld') : status === 'deleted' ? t('watchdog.sweepStatusDeleted') : t('watchdog.sweepStatusPending')
        const itemStatusRank = (status) => status === 'held' ? 1 : status === 'deleted' ? 2 : 0
        const items = data && Array.isArray(data.items)
          ? data.items.slice().sort((left, right) => {
              const rank = itemStatusRank(left && left.status) - itemStatusRank(right && right.status)
              if (rank !== 0) return rank
              return String((left && (left.keyName || left.label)) || '').localeCompare(String((right && (right.keyName || right.label)) || ''))
            })
          : []
        const sources = data && Array.isArray(data.sources) ? data.sources : []
        const counts = data && data.counts && typeof data.counts === 'object' ? data.counts : {}
        const lastRun = data && data.lastRun ? data.lastRun : null
        const lastRunTime = lastRun ? String(lastRun.finishedAt || lastRun.startedAt || '') : ''
        const reportText = data && typeof data.reportText === 'string' ? data.reportText : ''
        const manifest = data && data.manifest && typeof data.manifest === 'object' ? data.manifest : null
        const manifestError = manifest && manifest.error ? String(manifest.error) : ''
        const manifestStatus = manifest ? (manifest.ok === false || manifestError ? 'invalid' : manifest.present === true ? 'present' : 'missing') : ''
        const manifestStatusLabel = manifestStatus === 'present' ? t('watchdog.sweepManifestPresent') : manifestStatus === 'invalid' ? t('watchdog.sweepManifestInvalid') : t('watchdog.sweepManifestMissing')
        const manifestBindings = manifest && Array.isArray(manifest.bindings) ? manifest.bindings.length : 0
        const loading = sweepState.status === 'loading'
        const bulkBusy = sweepState.bulkBusy === true
        const restoreBusy = !!sweepState.restoreBusy
        const bulkConfirm = sweepState.confirmBulk === 'all' || sweepState.confirmBulk === 'holds-only' || sweepState.confirmBulk === 'deletes-only' ? sweepState.confirmBulk : ''
        const pendingAll = items.filter((item) => item && item.status === 'pending')
        const eligiblePending = pendingAll.filter((item) => item.ignored !== true)
        const heldAll = items.filter((item) => item && item.status === 'held')
        const sourceById = new Map()
        for (const source of sources) if (source && source.id) sourceById.set(String(source.id), source)
        const sourceLabel = (id) => {
          const source = sourceById.get(String(id))
          return source && (source.label || source.id) ? String(source.label || source.id) : String(id || t('watchdog.sweepSource'))
        }
        const scopePendingCounts = new Map()
        for (const item of eligiblePending) {
          const id = item.sourceId ? String(item.sourceId) : ''
          if (id) scopePendingCounts.set(id, (scopePendingCounts.get(id) || 0) + 1)
        }
        const heldCounts = new Map()
        for (const item of heldAll) {
          const id = item.sourceId ? String(item.sourceId) : ''
          if (id) heldCounts.set(id, (heldCounts.get(id) || 0) + 1)
        }
        const scopeIds = []
        for (const source of sources) {
          const id = source && source.id ? String(source.id) : ''
          if (id && (scopePendingCounts.has(id) || heldCounts.has(id)) && scopeIds.indexOf(id) < 0) scopeIds.push(id)
        }
        for (const id of Array.from(scopePendingCounts.keys())) if (scopeIds.indexOf(id) < 0) scopeIds.push(id)
        for (const id of Array.from(heldCounts.keys())) if (scopeIds.indexOf(id) < 0) scopeIds.push(id)
        const requestedScope = sweepState.bulkScope && sweepState.bulkScope !== 'all' ? String(sweepState.bulkScope) : 'all'
        const currentScope = requestedScope !== 'all' && scopeIds.indexOf(requestedScope) >= 0 ? requestedScope : 'all'
        const scopeLabel = currentScope === 'all' ? t('watchdog.sweepScopeAll') : sourceLabel(currentScope)
        const scopeOptions = scopeIds.map((id) => {
          const pendingForScope = scopePendingCounts.get(id) || 0
          const heldForScope = heldCounts.get(id) || 0
          const suffix = pendingForScope > 0 ? '(' + pendingForScope + ')' : '(' + t('watchdog.sweepScopeHeldCount', { count: String(heldForScope) }) + ')'
          return { id, label: sourceLabel(id) + ' ' + suffix }
        })
        const scopeEligible = eligiblePending.filter((item) => currentScope === 'all' || (item.sourceId && String(item.sourceId) === currentScope))
        const scopeHeldCount = currentScope === 'all' ? heldAll.length : (heldCounts.get(currentScope) || 0)
        const recommendDeleteCount = scopeEligible.filter((item) => item.recommendation === 'delete').length
        const recommendHoldCount = scopeEligible.length - recommendDeleteCount
        const ignoredPendingCount = pendingAll.length - eligiblePending.length
        const bulkVisible = pendingAll.length > 0 || heldAll.length > 0
        const restoreConfirmActive = currentScope !== 'all' && sweepState.confirmRestore === 'source:' + currentScope
        const bulkSummaryText = scopeEligible.length > 0
          ? t('watchdog.sweepBulkSummary', { pending: String(scopeEligible.length), scope: scopeLabel, recDelete: String(recommendDeleteCount), recHold: String(recommendHoldCount) })
          : (scopeHeldCount > 0
              ? t('watchdog.sweepBulkHeldSummary', { scope: scopeLabel, held: String(scopeHeldCount) })
              : t('watchdog.sweepBulkSummary', { pending: '0', scope: scopeLabel, recDelete: '0', recHold: '0' }))
        const bulkConfirmTitle = bulkConfirm === 'holds-only'
          ? t('watchdog.sweepBulkConfirmHoldsTitle', { scope: scopeLabel })
          : bulkConfirm === 'deletes-only'
            ? t('watchdog.sweepBulkConfirmDeleteTitle', { scope: scopeLabel })
            : t('watchdog.sweepBulkConfirmAllTitle', { scope: scopeLabel })
        const bulkConfirmNote = bulkConfirm === 'holds-only'
          ? t('watchdog.sweepBulkConfirmHoldsNote', { hold: String(scopeEligible.length), scope: scopeLabel })
          : bulkConfirm === 'deletes-only'
            ? t('watchdog.sweepBulkConfirmDeleteNote', { del: String(recommendDeleteCount), scope: scopeLabel })
            : recommendDeleteCount === 0
              ? t('watchdog.sweepBulkConfirmAllSaveOnlyNote', { hold: String(recommendHoldCount), scope: scopeLabel })
              : t('watchdog.sweepBulkConfirmAllNote', { del: String(recommendDeleteCount), hold: String(recommendHoldCount), scope: scopeLabel })
        const busyEditing = sweepState.busy || bulkBusy || restoreBusy || !!sweepState.itemBusy || !!sweepState.projectBusy
        const topActionsDisabled = busyEditing || loading
        const countTag = (labelKey, count) => h('span', { key: labelKey, className: 'aiosn-tag' }, t(labelKey, { count: String(num(count)) }))
        const countTags = [
          countTag('watchdog.sweepCountPending', counts.pending),
          countTag('watchdog.sweepCountHeld', counts.held),
          countTag('watchdog.sweepCountDeleted', counts.deleted),
        ]
        if (counts.referenced !== undefined && counts.referenced !== null) countTags.push(countTag('watchdog.sweepCountReferenced', counts.referenced))
        if (num(counts.valid) > 0) countTags.push(countTag('watchdog.sweepCountValid', counts.valid))
        if (num(counts.invalid) > 0) countTags.push(countTag('watchdog.sweepCountInvalid', counts.invalid))
        if (num(counts.formatInvalid) > 0) countTags.push(countTag('watchdog.sweepCountFormatInvalid', counts.formatInvalid))
        if (num(counts.untested) > 0) countTags.push(countTag('watchdog.sweepCountUntested', counts.untested))
        if (num(counts.error) > 0) countTags.push(countTag('watchdog.sweepCountError', counts.error))
        if (num(counts.duplicateOfLive) > 0) countTags.push(countTag('watchdog.sweepCountDuplicate', counts.duplicateOfLive))
        if (num(counts.conflictsWithLive) > 0) countTags.push(countTag('watchdog.sweepCountConflict', counts.conflictsWithLive))
        const renderSource = (source, index) => {
          if (!source || typeof source !== 'object') return null
          const meta = [
            source.path ? String(source.path) : '',
            source.project ? projectLabel(source.project) : '',
            source.note ? String(source.note) : '',
          ].filter(Boolean).join(' · ')
          return h('div', { key: (source.id || source.path || 'source') + ':' + index, className: 'aiosn-watchdog-row aiosn-watchdog-sweep-source' },
            h('div', { className: 'aiosn-card-head' },
              h('span', { className: 'aiosn-watchdog-rule' }, String(source.label || source.id || source.path || t('watchdog.sweepSource'))),
              h('span', { className: 'aiosn-watchdog-sweep-tags' },
                h('span', { className: 'aiosn-tag' }, sourceStatusLabel(source)),
                h('span', { className: 'aiosn-tag' }, t('watchdog.sweepSourceCount', { items: String(num(source.itemCount)), pending: String(num(source.pendingCount)) })),
              ),
            ),
            meta && h('div', { className: 'aiosn-project-meta' }, meta),
          )
        }
        const renderItem = (item, index) => {
          if (!item || typeof item !== 'object') return null
          const status = item.status === 'held' || item.status === 'deleted' ? item.status : 'pending'
          const itemId = item.itemId ? String(item.itemId) : ''
          const title = String(item.keyName || item.label || item.itemId || t('watchdog.sweepUnknownKey'))
          const validation = item.validation && typeof item.validation === 'object' ? item.validation : {}
          const validationStatus = validation.status ? String(validation.status) : 'untested'
          const httpStatus = validation.httpStatus === null || validation.httpStatus === undefined ? '' : 'HTTP ' + validation.httpStatus
          const validationDetail = [
            validation.check ? String(validation.check) : '',
            httpStatus,
            validation.detail ? String(validation.detail) : '',
          ].filter(Boolean).join(' · ')
          const recommendation = item.recommendation === 'delete' ? 'delete' : 'hold'
          const recommendationAction = recommendation === 'delete' ? t('watchdog.sweepRecommendDelete') : t('watchdog.sweepRecommendHold')
          const recommendationText = item.recommendationReason
            ? t('watchdog.sweepRecommendation', { action: recommendationAction, reason: String(item.recommendationReason) })
            : t('watchdog.sweepRecommendationPlain', { action: recommendationAction })
          const live = item.live && typeof item.live === 'object' ? item.live : null
          const liveParts = []
          if (live && live.configured === true) {
            const ref = String(live.ref || item.keyName || itemId)
            if (live.sameAsLive === true) liveParts.push(t('watchdog.sweepLiveMeta', { ref, relation: t('watchdog.sweepLiveIdentical') }))
            else if (live.conflict === true || live.sameAsLive === false) liveParts.push(t('watchdog.sweepLiveMeta', { ref, relation: t('watchdog.sweepLiveDiffers') }))
            else liveParts.push(t('watchdog.sweepLiveRef', { ref }))
          }
          const entries = Array.isArray(item.entries) ? item.entries : null
          const entriesMeta = entries
            ? t('watchdog.sweepEntries', { total: String(entries.length), live: String(entries.filter((entry) => entry && entry.liveConfigured === true).length) })
            : ''
          const reference = item.reference ? String(item.reference) : ''
          const meta = [
            item.masked ? String(item.masked) : '',
            item.provider ? t('watchdog.sweepProvider', { provider: String(item.provider) }) : '',
            item.sourcePath ? String(item.sourcePath) : '',
            item.sourceState && item.sourceState !== 'present' ? t('watchdog.sweepSourceState', { state: String(item.sourceState) }) : '',
          ].filter(Boolean).join(' · ')
          const controlsDisabled = busyEditing || !itemId
          const confirming = !!itemId && status !== 'deleted' && sweepState.confirmDelete === itemId
          const restoring = !!itemId && status === 'held' && sweepState.confirmRestore === itemId
          const ignored = item.ignored === true
          return h('article', { key: itemId || 'item-' + index, className: 'aiosn-watchdog-row aiosn-watchdog-sweep-item is-' + status },
            h('div', { className: 'aiosn-card-head' },
              h('span', { className: 'aiosn-watchdog-rule' }, title),
              h('span', { className: 'aiosn-watchdog-sweep-tags' },
                h('span', { className: 'aiosn-tag' }, itemStatusLabel(status)),
                h('span', { className: 'aiosn-tag' }, t('watchdog.sweepValidationTag', { status: validationStatus })),
                ignored && h('span', { className: 'aiosn-tag is-ignored' }, t('watchdog.sweepStatusIgnored')),
              ),
            ),
            meta && h('div', { className: 'aiosn-project-meta' }, meta),
            reference && h('div', { className: 'aiosn-project-meta aiosn-watchdog-sweep-reference' }, t('watchdog.sweepEnvReference', { reference })),
            validationDetail && h('div', { className: 'aiosn-project-meta aiosn-watchdog-sweep-detail' }, validationDetail),
            h('div', { className: 'aiosn-watchdog-sweep-recommendation' },
              h('span', { className: 'aiosn-tag ' + (recommendation === 'delete' ? 'is-delete' : 'is-hold') }, recommendationText),
            ),
            liveParts.length > 0 && h('div', { className: 'aiosn-project-meta aiosn-watchdog-sweep-live' }, liveParts.join(' · ')),
            entriesMeta && h('div', { className: 'aiosn-project-meta aiosn-watchdog-sweep-live' }, entriesMeta),
            h('div', { className: 'aiosn-watchdog-sweep-controls' },
              h('label', { className: 'aiosn-watchdog-sweep-project' },
                h('span', { className: 'aiosn-watchdog-sweep-project-label' }, t('watchdog.sweepProject')),
                h('select', {
                  className: 'aiosn-select aiosn-watchdog-sweep-select',
                  value: projects.some((project) => project.id === item.project) ? item.project : 'uncategorized',
                  'aria-label': t('watchdog.sweepProject'),
                  disabled: status === 'deleted' || busyEditing,
                  onChange: (event) => { void assignSweepProject(itemId, event.target.value) },
                },
                  projects.map((project) => h('option', { key: project.id, value: project.id }, project.id === 'uncategorized' ? t('watchdog.sweepUncategorized') : String(project.label || project.id))),
                ),
              ),
              confirming
                ? h('div', { className: 'aiosn-watchdog-sweep-confirm', role: 'group', 'aria-label': t('watchdog.sweepConfirmDeleteTitle') },
                    h('div', { className: 'aiosn-watchdog-sweep-confirm-copy' },
                      h('span', { className: 'aiosn-watchdog-sweep-confirm-title' }, t('watchdog.sweepConfirmDeleteTitle')),
                      h('span', { className: 'aiosn-watchdog-sweep-confirm-note' }, t('watchdog.sweepConfirmDeleteNote')),
                    ),
                    h('div', { className: 'aiosn-watchdog-sweep-confirm-actions' },
                      h('button', {
                        type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: controlsDisabled,
                        onClick: () => {
                          setSweepState((current) => ({ ...current, confirmDelete: '' }))
                          void decideSweepItem(itemId, 'delete', item.project || 'uncategorized')
                        },
                      }, t('watchdog.sweepConfirmDelete')),
                      h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: controlsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmDelete: '' })) }, t('watchdog.sweepCancel')),
                    ),
                  )
                : restoring
                  ? h('div', { className: 'aiosn-watchdog-sweep-confirm is-restore', role: 'group', 'aria-label': t('watchdog.sweepConfirmRestoreTitle') },
                      h('div', { className: 'aiosn-watchdog-sweep-confirm-copy' },
                        h('span', { className: 'aiosn-watchdog-sweep-confirm-title' }, t('watchdog.sweepConfirmRestoreTitle')),
                        h('span', { className: 'aiosn-watchdog-sweep-confirm-note' }, t('watchdog.sweepConfirmRestoreNote')),
                      ),
                      h('div', { className: 'aiosn-watchdog-sweep-confirm-actions' },
                        h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: controlsDisabled, onClick: () => { void restoreSweep(itemId, '') } }, t('watchdog.sweepConfirmRestore')),
                        h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: controlsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmRestore: '' })) }, t('watchdog.sweepCancel')),
                      ),
                    )
                  : status !== 'deleted' && h('div', { className: 'aiosn-watchdog-sweep-item-actions' },
                      status === 'pending' && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: controlsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmDelete: itemId, confirmBulk: '', confirmRestore: '', error: '', notice: '' })) }, t('watchdog.sweepDelete')),
                      status === 'pending' && h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: controlsDisabled, onClick: () => { void decideSweepItem(itemId, 'save', item.project || 'uncategorized') } }, t('watchdog.sweepSaveHold')),
                      status === 'held' && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: controlsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmRestore: itemId, confirmDelete: '', confirmBulk: '', error: '', notice: '' })) }, t('watchdog.sweepRestore')),
                      status === 'held' && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: controlsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmDelete: itemId, confirmBulk: '', confirmRestore: '', error: '', notice: '' })) }, t('watchdog.sweepDeleteHeld')),
                    ),
            ),
          )
        }
        return h('section', { className: 'aiosn-section aiosn-watchdog-sweep', 'aria-label': t('watchdog.sweepHeading') },
          h('h4', { className: 'aiosn-section-title' }, t('watchdog.sweepHeading')),
          h('p', { className: 'aiosn-note aiosn-watchdog-sweep-note' }, t('watchdog.sweepNote')),
          h('p', { className: 'aiosn-watchdog-sweep-hint' }, t('watchdog.sweepSaveHint')),
          h('div', { className: 'aiosn-watchdog-sweep-actions' },
            h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: topActionsDisabled, onClick: () => { void runSweep() } }, sweepState.busy ? t('watchdog.sweepRunning') : t('watchdog.sweepRun')),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled, onClick: () => { void loadSweep() } }, t('watchdog.sweepRefresh')),
          ),
          sweepState.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, sweepState.error),
          sweepState.notice && h('div', { className: 'aiosn-status is-success', role: 'status' }, sweepState.notice),
          loading && h('div', { className: 'aiosn-note aiosn-watchdog-sweep-loading' }, t('watchdog.sweepLoading')),
          bulkBusy && h('div', { className: 'aiosn-note aiosn-watchdog-sweep-loading', role: 'status' }, t('watchdog.sweepApplying')),
          restoreBusy && h('div', { className: 'aiosn-note aiosn-watchdog-sweep-loading', role: 'status' }, t('watchdog.sweepRestoring')),
          data && h(React.Fragment, null,
            h('div', { className: 'aiosn-watchdog-sweep-summary' }, countTags),
            data.headline && h('div', { className: 'aiosn-watchdog-sweep-headline' }, String(data.headline)),
            lastRunTime && h('div', { className: 'aiosn-project-meta' }, t('watchdog.sweepLastRun', { time: lastRunTime })),
            bulkVisible && h('div', { className: 'aiosn-watchdog-row aiosn-watchdog-sweep-bulk' },
              h('div', { className: 'aiosn-watchdog-sweep-bulk-head' },
                h('div', { className: 'aiosn-watchdog-sweep-bulk-copy' },
                  h('span', { className: 'aiosn-watchdog-rule' }, bulkSummaryText),
                  ignoredPendingCount > 0 && h('span', { className: 'aiosn-project-meta' }, t('watchdog.sweepBulkIgnoredNote')),
                ),
                h('label', { className: 'aiosn-watchdog-sweep-scope' },
                  h('span', { className: 'aiosn-watchdog-sweep-project-label' }, t('watchdog.sweepBulkScope')),
                  h('select', {
                    className: 'aiosn-select aiosn-watchdog-sweep-scope-select',
                    value: currentScope,
                    'aria-label': t('watchdog.sweepBulkScope'),
                    disabled: topActionsDisabled,
                    onChange: (event) => setSweepState((current) => ({ ...current, bulkScope: event.target.value, confirmBulk: '', confirmDelete: '', confirmRestore: '', error: '', notice: '' })),
                  },
                    h('option', { value: 'all' }, t('watchdog.sweepScopeAll')),
                    scopeOptions.map((option) => h('option', { key: option.id, value: option.id }, option.label)),
                  ),
                ),
              ),
              bulkConfirm
                ? h('div', { className: 'aiosn-watchdog-sweep-confirm aiosn-watchdog-sweep-bulk-confirm', role: 'group', 'aria-label': bulkConfirmTitle },
                    h('div', { className: 'aiosn-watchdog-sweep-confirm-copy' },
                      h('span', { className: 'aiosn-watchdog-sweep-confirm-title' }, bulkConfirmTitle),
                      h('span', { className: 'aiosn-watchdog-sweep-confirm-note' }, bulkConfirmNote),
                    ),
                    h('div', { className: 'aiosn-watchdog-sweep-confirm-actions' },
                      h('button', {
                        type: 'button', className: 'aiosn-secondary-btn is-danger', disabled: topActionsDisabled,
                        onClick: () => { void applySweepRecommendations(bulkConfirm, currentScope) },
                      }, t('watchdog.sweepConfirmApply')),
                      h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmBulk: '' })) }, t('watchdog.sweepCancel')),
                    ),
                  )
                : restoreConfirmActive
                  ? h('div', { className: 'aiosn-watchdog-sweep-confirm is-restore aiosn-watchdog-sweep-bulk-confirm', role: 'group', 'aria-label': t('watchdog.sweepConfirmRestoreFolderTitle', { scope: scopeLabel }) },
                      h('div', { className: 'aiosn-watchdog-sweep-confirm-copy' },
                        h('span', { className: 'aiosn-watchdog-sweep-confirm-title' }, t('watchdog.sweepConfirmRestoreFolderTitle', { scope: scopeLabel })),
                        h('span', { className: 'aiosn-watchdog-sweep-confirm-note' }, t('watchdog.sweepConfirmRestoreFolderNote', { count: String(scopeHeldCount), scope: scopeLabel })),
                      ),
                      h('div', { className: 'aiosn-watchdog-sweep-confirm-actions' },
                        h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: topActionsDisabled, onClick: () => { void restoreSweep('', currentScope) } }, t('watchdog.sweepConfirmRestore')),
                        h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled, onClick: () => setSweepState((current) => ({ ...current, confirmRestore: '' })) }, t('watchdog.sweepCancel')),
                      ),
                    )
                  : h('div', { className: 'aiosn-watchdog-sweep-bulk-actions' },
                      h('button', {
                        type: 'button', className: 'aiosn-primary-btn', disabled: topActionsDisabled || scopeEligible.length === 0,
                        onClick: () => setSweepState((current) => ({ ...current, confirmBulk: 'all', confirmDelete: '', confirmRestore: '', error: '', notice: '' })),
                      }, bulkBusy ? t('watchdog.sweepApplying') : t('watchdog.sweepApplyRecommendations', { del: String(recommendDeleteCount), hold: String(recommendHoldCount) })),
                      h('button', {
                        type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled || scopeEligible.length === 0,
                        onClick: () => setSweepState((current) => ({ ...current, confirmBulk: 'holds-only', confirmDelete: '', confirmRestore: '', error: '', notice: '' })),
                      }, t('watchdog.sweepSaveHoldOnly')),
                      h('button', {
                        type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled || recommendDeleteCount === 0,
                        onClick: () => setSweepState((current) => ({ ...current, confirmBulk: 'deletes-only', confirmDelete: '', confirmRestore: '', error: '', notice: '' })),
                      }, t('watchdog.sweepDeleteRecommended')),
                      currentScope !== 'all' && scopeHeldCount > 0 && h('button', {
                        type: 'button', className: 'aiosn-secondary-btn', disabled: topActionsDisabled,
                        onClick: () => setSweepState((current) => ({ ...current, confirmRestore: 'source:' + currentScope, confirmDelete: '', confirmBulk: '', error: '', notice: '' })),
                      }, t('watchdog.sweepRestoreHeldFolder')),
                    ),
            ),
            manifest && h('div', { className: 'aiosn-watchdog-row aiosn-watchdog-sweep-manifest' },
              h('div', { className: 'aiosn-card-head' },
                h('span', { className: 'aiosn-watchdog-rule' }, manifest.path ? t('watchdog.sweepManifestPath', { path: String(manifest.path) }) : t('watchdog.sweepManifest')),
                h('span', { className: 'aiosn-watchdog-sweep-tags' },
                  h('span', { className: 'aiosn-tag' + (manifestStatus === 'invalid' ? ' is-delete' : '') }, manifestStatusLabel),
                  h('span', { className: 'aiosn-tag' }, t('watchdog.sweepManifestBindings', { count: String(manifestBindings) })),
                ),
              ),
              manifestError && h('div', { className: 'aiosn-project-meta aiosn-watchdog-sweep-detail' }, t('watchdog.sweepManifestError', { error: manifestError })),
            ),
            h('div', { className: 'aiosn-watchdog-sweep-group' },
              h('h5', { className: 'aiosn-watchdog-sweep-subtitle' }, t('watchdog.sweepSources')),
              sources.length === 0
                ? h('div', { className: 'aiosn-note' }, t('watchdog.sweepNoSources'))
                : h('div', { className: 'aiosn-watchdog-sweep-list' }, sources.map(renderSource)),
            ),
            h('div', { className: 'aiosn-watchdog-sweep-group' },
              h('h5', { className: 'aiosn-watchdog-sweep-subtitle' }, t('watchdog.sweepItems')),
              items.length === 0
                ? h('div', { className: 'aiosn-note' }, lastRun ? t('watchdog.sweepEmptyAfterRun') : t('watchdog.sweepEmptyNoRun'))
                : h('div', { className: 'aiosn-watchdog-sweep-list' }, items.map(renderItem)),
            ),
            reportText && h('details', { className: 'aiosn-watchdog-sweep-report' },
              h('summary', null, t('watchdog.sweepReport')),
              h('pre', { className: 'aiosn-watchdog-sweep-report-text' }, reportText),
              h('div', { className: 'aiosn-watchdog-sweep-report-actions' },
                h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void copySweepReport() } }, t('watchdog.sweepCopyReport')),
              ),
            ),
          ),
        )
      }

      const renderVaultBody = () => {
        if (vaultState.status === 'idle' || vaultState.status === 'loading') return h('div', { className: 'aiosn-note' }, t('watchdog.loading'))
        if (vaultState.error) return h(React.Fragment, null,
          h('div', { className: 'aiosn-status is-error', role: 'alert' }, vaultState.error),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void loadVault() } }, t('watchdog.retry')),
        )
        const data = vaultState.data || { credentials: [], requests: [] }
        const credentials = Array.isArray(data.credentials) ? data.credentials : []
        const requests = Array.isArray(data.requests) ? data.requests.filter((request) => request && request.status === 'pending') : []
        const refs = credentials.length > 0
          ? Array.from(new Set(credentials.map((item) => item.credentialRef).filter(Boolean)))
          : ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'GITHUB_PUBLISH_TOKEN', 'GITHUB_PAT', 'HOST_TOKEN', 'FINDINGS_TOKEN']
        const isCustom = vaultForm.ref === '__custom__'
        const selectedRef = isCustom || refs.includes(vaultForm.ref) ? vaultForm.ref : refs[0]
        const targetRef = isCustom ? String(vaultForm.customRef || '').trim() : selectedRef
        const validTarget = /^[A-Za-z_][A-Za-z0-9_]*$/.test(targetRef)
        return h(React.Fragment, null,
          h('form', { className: 'aiosn-watchdog-vault', onSubmit: saveCredential },
            h('select', {
              className: 'aiosn-select', value: selectedRef, 'aria-label': t('watchdog.passwordLabel'),
              onChange: (event) => setVaultForm((current) => ({ ...current, ref: event.target.value, customRef: '', value: '', error: '', notice: '' })),
            },
              refs.map((ref) => h('option', { key: ref, value: ref }, credentialLabel(ref))),
              h('option', { value: '__custom__' }, t('watchdog.vaultNewSecret')),
            ),
            isCustom && h('input', {
              className: 'aiosn-input', type: 'text', autoComplete: 'off', spellCheck: false, value: vaultForm.customRef,
              placeholder: t('watchdog.vaultSecretPlaceholder'), 'aria-label': t('watchdog.vaultSecretName'),
              onChange: (event) => setVaultForm((current) => ({ ...current, customRef: event.target.value.replace(/[^A-Za-z0-9_]/g, ''), error: '', notice: '' })),
            }),
            h('input', {
              className: 'aiosn-input', type: 'password', autoComplete: 'new-password', value: vaultForm.value,
              placeholder: t('watchdog.passwordValue'), 'aria-label': t('watchdog.passwordValue'),
              onChange: (event) => setVaultForm((current) => ({ ...current, value: event.target.value, error: '', notice: '' })),
            }),
            h('button', { type: 'submit', className: 'aiosn-primary-btn', disabled: vaultForm.busy || !vaultForm.value || !validTarget },
              vaultForm.busy ? t('watchdog.passwordSaving') : t('watchdog.passwordSave')),
          ),
          vaultForm.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, vaultForm.error),
          vaultForm.notice && h('div', { className: 'aiosn-status is-success', role: 'status' }, vaultForm.notice),
          h('div', { className: 'aiosn-watchdog-credential-list' },
            credentials.map((item) => h('div', { key: item.credentialRef, className: 'aiosn-watchdog-credential' },
              h('div', { className: 'aiosn-watchdog-credential-copy' },
                h('span', { className: 'aiosn-watchdog-credential-name' }, credentialLabel(item.credentialRef)),
                h('span', { className: 'aiosn-project-meta' }, item.credentialRef),
              ),
              h('div', { className: 'aiosn-watchdog-credential-status' },
                h('span', { className: 'aiosn-tag' }, item.configured ? t('watchdog.passwordConfigured') : t('watchdog.passwordNotSet')),
                item.configured && item.masked && h('span', { className: 'aiosn-project-meta' }, String(item.masked)),
              ),
            )),
          ),
          requests.length > 0 && h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.passwordRequests')),
            requests.map((request) => h('div', { key: request.requestId, className: 'aiosn-watchdog-row' },
              h('div', { className: 'aiosn-card-head' },
                h('span', { className: 'aiosn-watchdog-rule' }, credentialLabel(request.credentialRef)),
                h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: vaultForm.busy, onClick: () => { void declineCredential(request.requestId) } }, t('watchdog.decline')),
              ),
              h('div', { className: 'aiosn-project-meta' },
                [request.requester && request.requester.id, request.reason && request.reason.detail, request.reason && request.reason.code].filter(Boolean).join(' · ')),
            )),
          ),
          renderSweepSection(),
        )
      }

      const renderAccessBody = () => {
        const isOpenApproval = (entry) => !!entry && (entry.pendingApproval === true || (entry.pendingApproval === undefined && entry.status === 'pending' && !entry.expired))
        const approvals = (Array.isArray(accessState.approvals) ? accessState.approvals : []).filter(isOpenApproval)
        const agents = Array.isArray(accessState.agents) ? accessState.agents : []
        const agentRole = (agent) => agent.role && typeof agent.role === 'object' ? (agent.role.key || '') : (agent.role || '')
        const objectSummary = (value, preferred) => {
          if (value === null || value === undefined) return ''
          if (typeof value !== 'object') return String(value)
          if (Array.isArray(value)) return value.map((item) => objectSummary(item, preferred)).filter(Boolean).join(', ')
          for (const key of preferred) {
            const item = value[key]
            if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') return String(item)
          }
          return Object.entries(value)
            .filter(([, item]) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
            .slice(0, 4)
            .map(([key, item]) => key + ': ' + item)
            .join(' · ')
        }
        return h(React.Fragment, null,
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.accessRequests')),
            decisionError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, decisionError),
            accessState.approvalsError
              ? h('div', { className: 'aiosn-note' }, accessState.approvalsError)
              : approvals.length === 0
                ? h('div', { className: 'aiosn-note' }, t('watchdog.accessNone'))
                : approvals.slice(0, 12).map((entry) => {
                    const actionable = true
                    const target = entry.target && typeof entry.target === 'object' && !Array.isArray(entry.target)
                      ? (['provider', 'resourceType', 'resourceRef', 'scope', 'name'].map((key) => entry.target[key]).filter((value) => typeof value === 'string' || typeof value === 'number').join(' / ')
                        || objectSummary(entry.target, []))
                      : objectSummary(entry.target, [])
                    const risk = objectSummary(entry.risk, ['level', 'severity', 'score', 'summary', 'reason', 'class'])
                    return h('article', { key: String(entry.requestId || entry.approvalRequestId || entry.operation), className: 'aiosn-watchdog-row' },
                      h('div', { className: 'aiosn-card-head' },
                        h('span', { className: 'aiosn-watchdog-rule' }, objectSummary(entry.operation || t('watchdog.approval'), ['operation', 'name'])),
                        h('span', { className: 'aiosn-tag' }, objectSummary(entry.expired ? 'expired' : (entry.status || (actionable ? 'pending' : '')), ['status'])),
                      ),
                      (target || risk) && h('div', { className: 'aiosn-project-meta' }, [target, risk].filter(Boolean).join(' · ')),
                      actionable && h('div', { className: 'aiosn-watchdog-actions' },
                        h('button', { type: 'button', className: 'aiosn-primary-btn', disabled: !!decisionBusy, onClick: () => { void decideApproval(entry, 'approved') } }, t('watchdog.approve')),
                        entry.holdSupported !== false && h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: !!decisionBusy, onClick: () => { void decideApproval(entry, 'hold') } }, t('watchdog.hold')),
                        h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: !!decisionBusy, onClick: () => { void decideApproval(entry, 'denied') } }, t('watchdog.deny')),
                      ),
                    )
                  }),
          ),
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.accessLiveAgents')),
            accessState.agentsError
              ? h('div', { className: 'aiosn-note' }, accessState.agentsError)
              : accessState.status === 'idle' || accessState.status === 'loading'
                ? h('div', { className: 'aiosn-note' }, t('watchdog.loading'))
                : agents.length === 0
                  ? h('div', { className: 'aiosn-note' }, t('watchdog.noAgents'))
                  : agents.slice(0, 12).map((agent) => h('div', { key: agent.sessionId || agentRole(agent) || String(agent.at), className: 'aiosn-watchdog-row' },
                      h('div', { className: 'aiosn-card-head' },
                        h('span', { className: 'aiosn-watchdog-rule' }, agentRole(agent) || t('watchdog.menuAgents')),
                        h('span', { className: 'aiosn-tag' }, objectSummary(agent.status || '—', ['status'])),
                      ),
                      h('div', { className: 'aiosn-project-meta' },
                        [agent.sessionId ? String(agent.sessionId).slice(0, 18) : null, objectSummary(agent.tool, ['name', 'tool']), objectSummary(agent.activity, ['label', 'activity', 'name'])].filter(Boolean).join(' · ')),
                    )),
          ),
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.governance')),
            governanceBody(),
          ),
        )
      }

      const renderConnectionsBody = () => {
        if (connectionsState.status === 'idle' || (connectionsState.status === 'loading' && !connectionsState.data)) {
          return h('div', { className: 'aiosn-note' }, t('watchdog.loading'))
        }
        if (connectionsState.error && !connectionsState.data) {
          return h(React.Fragment, null,
            h('div', { className: 'aiosn-status is-error', role: 'alert' }, connectionsState.error),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void loadConnections() } }, t('watchdog.retry')),
          )
        }
        const data = connectionsState.data || {}
        const providers = Array.isArray(data.providers) ? data.providers : []
        const credentials = Array.isArray(data.credentials) ? data.credentials : []
        const mcpServers = Array.isArray(data.mcpServers) ? data.mcpServers : []
        const connectors = data.connectors || { available: false, reason: '', revision: null, servers: [] }
        const connectorServers = Array.isArray(connectors.servers) ? connectors.servers : []
        const customServers = connectorServers.filter((server) => server && !server.inherited)
        const inheritedServers = connectorServers.filter((server) => server && server.inherited)
        const credentialMap = new Map(credentials.map((entry) => [entry.credentialRef, entry]))
        const activation = data.activation || null
        const mcpStateLabels = {
          connected: 'watchdog.mcpConnected',
          connecting: 'watchdog.mcpConnecting',
          reconnecting: 'watchdog.mcpReconnecting',
          failed: 'watchdog.mcpFailed',
          'waiting-credentials': 'watchdog.mcpWaitingCredentials',
          closed: 'watchdog.mcpClosed',
        }
        const mcpStateLabel = (server) => server.state === 'connected'
          ? t('watchdog.mcpConnected')
          : t(mcpStateLabels[server.state] || 'watchdog.mcpRegistered')
        const connectionStateLabel = (server) => server.state === 'on'
          ? t('watchdog.connectionLive')
          : server.state === 'connecting' ? t('watchdog.connectionConnecting')
          : server.state === 'failed' ? t('watchdog.connectionFailed')
            : server.state === 'authorization-required' ? t('watchdog.mcpAuthorizationRequired') : t('watchdog.connectionStaged')
        const updateForm = (patch) => setConnectionForm((current) => ({ ...current, ...patch }))
        const canSaveConnection = !connectionForm.busy && !connectionBusy && connectionForm.name.trim() !== ''
          && (connectionForm.transport === 'stdio' ? connectionForm.command.trim() !== '' : connectionForm.url.trim() !== '')
        const renderConnectionForm = () => h('form', {
          className: 'aiosn-watchdog-form', onSubmit: (event) => { event.preventDefault(); void saveConnection('stage') },
        },
          h('div', { className: 'aiosn-watchdog-form-row' },
            h('input', {
              className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.name,
              placeholder: t('watchdog.connectionName'), 'aria-label': t('watchdog.connectionName'),
              onChange: (event) => updateForm({ name: event.target.value }),
            }),
            h('select', {
              className: 'aiosn-select', value: connectionForm.transport, 'aria-label': t('watchdog.connectionTransport'),
              onChange: (event) => updateForm({ transport: event.target.value }),
            },
              h('option', { value: 'streamable-http' }, t('watchdog.connectionHttp')),
              h('option', { value: 'stdio' }, t('watchdog.connectionStdio')),
            ),
          ),
          connectionForm.transport === 'stdio'
            ? h(React.Fragment, null,
                h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.command,
                    placeholder: t('watchdog.connectionCommand'), 'aria-label': t('watchdog.connectionCommand'),
                    onChange: (event) => updateForm({ command: event.target.value }),
                  }),
                ),
                h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.args,
                    placeholder: t('watchdog.connectionArgs'), 'aria-label': t('watchdog.connectionArgs'),
                    onChange: (event) => updateForm({ args: event.target.value }),
                  }),
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.cwd,
                    placeholder: t('watchdog.connectionCwd'), 'aria-label': t('watchdog.connectionCwd'),
                    onChange: (event) => updateForm({ cwd: event.target.value }),
                  }),
                ),
              )
            : h(React.Fragment, null,
                h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'url', autoComplete: 'off', value: connectionForm.url,
                    placeholder: t('watchdog.connectionUrl'), 'aria-label': t('watchdog.connectionUrl'),
                    onChange: (event) => updateForm({ url: event.target.value }),
                  }),
                ),
                h('div', { className: 'aiosn-watchdog-form-row' },
                  h('select', {
                    className: 'aiosn-select', value: connectionForm.auth, 'aria-label': t('watchdog.connectionAuth'),
                    onChange: (event) => updateForm({ auth: event.target.value }),
                  },
                    h('option', { value: 'none' }, t('watchdog.connectionAuthNone')),
                    h('option', { value: 'token' }, t('watchdog.connectionAuthToken')),
                    h('option', { value: 'oauth' }, t('watchdog.connectionAuthOAuth')),
                  ),
                  connectionForm.auth === 'token' && h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.tokenRef,
                    placeholder: t('watchdog.connectionTokenRef'), 'aria-label': t('watchdog.connectionTokenRef'),
                    onChange: (event) => updateForm({ tokenRef: event.target.value, secretError: '', secretNotice: '' }),
                  }),
                ),
                connectionForm.auth === 'token' && h('p', { className: 'aiosn-watchdog-form-note' }, t('watchdog.connectionAuthHint')),
                connectionForm.auth === 'token' && h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'password', autoComplete: 'new-password', value: connectionForm.secretValue,
                    placeholder: t('watchdog.connectionSecretValue'), 'aria-label': t('watchdog.connectionSecretValue'),
                    onChange: (event) => updateForm({ secretValue: event.target.value, secretError: '', secretNotice: '' }),
                  }),
                  h('button', {
                    type: 'button', className: 'aiosn-secondary-btn',
                    disabled: connectionForm.secretBusy || connectionForm.busy || !connectionForm.secretValue || !connectionForm.tokenRef.trim(),
                    onClick: () => { void saveConnectionSecret() },
                  }, connectionForm.secretBusy ? t('watchdog.connectionSecretSaving') : t('watchdog.connectionSecretSave')),
                ),
                connectionForm.auth === 'token' && connectionForm.secretNotice && h('p', { className: 'aiosn-watchdog-form-note' }, connectionForm.secretNotice),
                connectionForm.auth === 'token' && connectionForm.secretError && h('p', { className: 'aiosn-status is-error', role: 'alert' }, connectionForm.secretError),
                connectionForm.auth === 'oauth' && h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.oauthClientId,
                    placeholder: t('watchdog.connectionOAuthClientId'), 'aria-label': t('watchdog.connectionOAuthClientId'),
                    onChange: (event) => updateForm({ oauthClientId: event.target.value }),
                  }),
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.oauthScope,
                    placeholder: t('watchdog.connectionOAuthScope'), 'aria-label': t('watchdog.connectionOAuthScope'),
                    onChange: (event) => updateForm({ oauthScope: event.target.value }),
                  }),
                ),
                h('div', { className: 'aiosn-watchdog-form-row' },
                  h('input', {
                    className: 'aiosn-input', type: 'text', autoComplete: 'off', value: connectionForm.allowedToolsText,
                    placeholder: t('watchdog.connectionAllowedTools'), 'aria-label': t('watchdog.connectionAllowedTools'),
                    onChange: (event) => updateForm({ allowedToolsText: event.target.value }),
                  }),
                ),
                h('p', { className: 'aiosn-watchdog-form-note' }, t('watchdog.connectionAllowedToolsNote')),
                h('p', { className: 'aiosn-watchdog-form-note' }, t('watchdog.connectionOAuthNote')),
              ),
          h('div', { className: 'aiosn-watchdog-actions' },
            h('button', {
              type: 'submit', className: 'aiosn-primary-btn', disabled: !canSaveConnection,
            }, connectionForm.busy ? t('watchdog.passwordSaving') : t('watchdog.connectionSaveStaged')),
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: !canSaveConnection,
              onClick: () => { void saveConnection('enable') },
            }, t('watchdog.connectionSaveEnable')),
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: connectionForm.busy,
              onClick: () => { setConnectionForm(emptyConnectionForm()); setConnectionError('') },
            }, t('watchdog.connectionCancel')),
          ),
        )
        const renderConnectionRow = (server) => h('div', { key: server.id || server.name, className: 'aiosn-watchdog-row' },
          h('div', { className: 'aiosn-card-head' },
            h('span', { className: 'aiosn-watchdog-rule' }, server.name || server.id),
            h('div', { className: 'aiosn-watchdog-credential-status' },
              h('span', { className: 'aiosn-tag' }, connectionStateLabel(server)),
              server.inherited && h('span', { className: 'aiosn-tag' }, t('watchdog.connectionInherited')),
            ),
          ),
          (server.transport || server.endpoint || server.error) && h('div', { className: 'aiosn-project-meta' },
            [server.transport, server.endpoint, server.error].filter(Boolean).join(' · ')),
          server.authorization && server.authorization.authorizationUrl && h('div', { className: 'aiosn-project-meta' },
            h('a', { className: 'aiosn-md-link', href: server.authorization.authorizationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('watchdog.connectionOAuthAuthorizeLink')),
          ),
          !server.inherited && h('div', { className: 'aiosn-watchdog-actions' },
            server.state === 'off'
              ? h('button', {
                  type: 'button', className: 'aiosn-primary-btn', disabled: connectionBusy === 'enable:' + server.id,
                  onClick: () => { void connectionAction('enable', server) },
                }, t('watchdog.connectionEnableAction'))
              : h('button', {
                  type: 'button', className: 'aiosn-secondary-btn', disabled: connectionBusy === 'disable:' + server.id,
                  onClick: () => { void connectionAction('disable', server) },
                }, t('watchdog.connectionStageAction')),
            server.authMode === 'oauth' && server.state !== 'off' && h('button', {
              type: 'button', className: 'aiosn-primary-btn', disabled: connectionBusy === 'authorize:' + server.id,
              onClick: () => { void connectionAction('authorize', server) },
            }, t('watchdog.connectionAuthorizeAction')),
            server.authMode === 'oauth' && server.state !== 'off' && h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: connectionBusy === 'sign_out:' + server.id,
              onClick: () => { void connectionAction('sign_out', server) },
            }, t('watchdog.connectionSignOutAction')),
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: connectionBusy === 'remove:' + server.id,
              onClick: () => { void connectionAction('remove', server) },
            }, t('watchdog.connectionRemoveAction')),
          ),
        )
        return h(React.Fragment, null,
          connectionsState.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, connectionsState.error),
          h('section', { className: 'aiosn-section' },
            h('div', { className: 'aiosn-card-head' },
              h('h4', { className: 'aiosn-section-title' }, t('watchdog.connectionHeading')),
              !connectionForm.open && h('button', {
                type: 'button', className: 'aiosn-secondary-btn',
                onClick: () => { setConnectionNotice(''); setConnectionError(''); setConnectionForm({ ...emptyConnectionForm(), open: true }) },
              }, t('watchdog.connectionAdd')),
            ),
            connectionNotice && h('div', { className: 'aiosn-status is-success', role: 'status' }, connectionNotice),
            connectionError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, connectionError),
            connectionForm.open && renderConnectionForm(),
            !connectors.available
              ? h('div', { className: 'aiosn-note' }, connectors.reason || t('watchdog.connectionEmpty'))
              : (customServers.length === 0 && inheritedServers.length === 0)
                ? h('div', { className: 'aiosn-note' }, t('watchdog.connectionEmpty'))
                : h('div', { className: 'aiosn-watchdog-tool-list' },
                    customServers.concat(inheritedServers).map(renderConnectionRow),
                  ),
            h('p', { className: 'aiosn-section-note' }, t('watchdog.connectionWhy')),
            inheritedServers.length > 0 && h('p', { className: 'aiosn-section-note' }, t('watchdog.connectionReadOnlyNote')),
          ),
          h('section', { className: 'aiosn-section' },
            h('div', { className: 'aiosn-card-head' },
              h('h4', { className: 'aiosn-section-title' }, t('watchdog.connectionsProviders')),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => setSection('passwords') }, t('watchdog.openVault')),
            ),
            providers.length === 0
              ? h('div', { className: 'aiosn-note' }, t('watchdog.activationUnavailable'))
              : h('div', { className: 'aiosn-watchdog-tool-list' }, providers.map((provider) => {
                  const refs = Array.isArray(provider.credentials) ? provider.credentials : []
                  return h('div', { key: provider.id, className: 'aiosn-watchdog-row' },
                    h('div', { className: 'aiosn-card-head' },
                      h('span', { className: 'aiosn-watchdog-rule' }, t(provider.labelKey)),
                      h('span', { className: 'aiosn-tag' }, t(provider.on ? 'watchdog.on' : 'watchdog.off')),
                    ),
                    refs.length > 0 && h('div', { className: 'aiosn-project-meta' },
                      refs.map((ref) => credentialLabel(ref) + ': ' + t(credentialMap.get(ref) && credentialMap.get(ref).configured ? 'watchdog.passwordConfigured' : 'watchdog.passwordNotSet')).join(' · '),
                    ),
                  )
                })),
            activation && activation.missing && activation.missing.length > 0 && h('div', { className: 'aiosn-note' }, t('watchdog.missing', { items: activation.missing.join(', ') })),
          ),
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.connectionsMcp')),
            mcpServers.length === 0
              ? h('div', { className: 'aiosn-note' }, t('watchdog.connectionsNoMcp'))
              : h('div', { className: 'aiosn-watchdog-tool-list' }, mcpServers.map((server) => h('div', { key: server.name, className: 'aiosn-watchdog-row' },
                  h('div', { className: 'aiosn-card-head' },
                    h('span', { className: 'aiosn-watchdog-rule' }, server.name),
                    h('span', { className: 'aiosn-tag' }, mcpStateLabel(server)),
                  ),
                  h('div', { className: 'aiosn-project-meta' }, String(server.toolCount || 0) + ' ' + t('watchdog.mcpTools')),
                ))),
            h('p', { className: 'aiosn-section-note' }, t('watchdog.connectionsMcpNote')),
          ),
        )
      }

      const renderPermissionsBody = () => {
        if (permissionsState.status === 'idle' || (permissionsState.status === 'loading' && !permissionsState.data)) {
          return h('div', { className: 'aiosn-note' }, t('watchdog.loading'))
        }
        if (permissionsState.error && !permissionsState.data) {
          return h(React.Fragment, null,
            h('div', { className: 'aiosn-status is-error', role: 'alert' }, permissionsState.error),
            h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => { void loadPermissions() } }, t('watchdog.retry')),
          )
        }
        const data = permissionsState.data || {}
        const liveAgents = Array.isArray(data.liveAgents) ? data.liveAgents : []
        const tools = Array.isArray(data.tools) ? data.tools : []
        const mcpServers = Array.isArray(data.mcpServers) ? data.mcpServers : []
        const stored = data.policy && data.policy.agents ? data.policy.agents : {}
        const liveIds = new Set(liveAgents.map((agent) => agent && agent.id).filter(Boolean))
        const agentOptions = [
          { id: 'default', label: t('watchdog.permissionsDefault') },
          ...liveAgents.map((agent) => ({
            id: agent.id,
            label: agent.id + (agent.preset ? ' · ' + agent.preset : '') + ' · ' + (agent.status || t('watchdog.permissionsLive')),
          })),
          ...Object.keys(stored).filter((id) => !liveIds.has(id)).map((id) => ({ id, label: id + ' · ' + t('watchdog.permissionsOffline') })),
        ]
        const selectedRule = permissionRuleFromData(data, permissionSelected)
        const coreTools = tools.filter((tool) => tool && tool.name && !tool.server)
        return h(React.Fragment, null,
          permissionsState.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, permissionsState.error),
          !data.available && h('div', { className: 'aiosn-status is-error', role: 'alert' }, data.error || t('watchdog.permissionsUnenforced')),
          h('section', { className: 'aiosn-section' },
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.permissionsHeading')),
            h('p', { className: 'aiosn-section-note' }, t('watchdog.permissionsEnforcedNote')),
            h('div', { className: 'aiosn-watchdog-form-row' },
              h('select', {
                className: 'aiosn-select', value: permissionSelected, 'aria-label': t('watchdog.permissionsAgent'),
                onChange: (event) => choosePermissionAgent(event.target.value),
              }, agentOptions.map((option) => h('option', { key: option.id, value: option.id }, option.label))),
              h('select', {
                className: 'aiosn-select', value: permissionDraft.mode, 'aria-label': t('watchdog.permissionsRule'),
                onChange: (event) => { setPermissionDirty(true); setPermissionNotice(''); setPermissionError(''); setPermissionDraft((current) => ({ ...current, mode: event.target.value })) },
              },
                h('option', { value: 'allowlist' }, t('watchdog.permissionsAllow')),
                h('option', { value: 'blocklist' }, t('watchdog.permissionsBlock')),
              ),
            ),
            permissionSelected === 'default' && h('p', { className: 'aiosn-section-note' }, t('watchdog.permissionsDefaultNote')),
            !selectedRule && h('div', { className: 'aiosn-note' }, t('watchdog.permissionsNoRule')),
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.permissionsConnections')),
            mcpServers.length === 0
              ? h('div', { className: 'aiosn-note' }, t('watchdog.permissionsNoConnections'))
              : h('div', { className: 'aiosn-permission-list' }, mcpServers.map((server) => h('label', { key: server.name, className: 'aiosn-permission-check' },
                  h('input', {
                    type: 'checkbox', checked: permissionDraft.connections.includes(server.name),
                    onChange: () => togglePermission('connections', server.name),
                  }),
                  h('span', null, server.name),
                ))),
            h('h4', { className: 'aiosn-section-title' }, t('watchdog.permissionsTools')),
            coreTools.length === 0
              ? h('div', { className: 'aiosn-note' }, t('watchdog.permissionsNoTools'))
              : h('div', { className: 'aiosn-permission-list' }, coreTools.map((tool) => h('label', { key: tool.name, className: 'aiosn-permission-check' },
                  h('input', {
                    type: 'checkbox', checked: permissionDraft.tools.includes(tool.name),
                    onChange: () => togglePermission('tools', tool.name),
                  }),
                  h('span', null, tool.name),
                ))),
            permissionError && h('div', { className: 'aiosn-status is-error', role: 'alert' }, permissionError),
            permissionNotice && h('div', { className: 'aiosn-status is-success', role: 'status' }, permissionNotice),
            h('div', { className: 'aiosn-watchdog-actions' },
              h('button', {
                type: 'button', className: 'aiosn-primary-btn', disabled: permissionBusy || data.available === false,
                onClick: () => { void savePermissions() },
              }, permissionBusy ? t('watchdog.permissionsSaving') : t('watchdog.permissionsSave')),
              h('button', {
                type: 'button', className: 'aiosn-secondary-btn', disabled: permissionBusy || !selectedRule,
                onClick: () => { void resetPermissions() },
              }, t('watchdog.permissionsReset')),
            ),
          ),
        )
      }

      const renderReviewArtifactCard = (artifact) => {
        const decision = artifact.decision && typeof artifact.decision === 'object'
          ? artifact.decision
          : { status: 'pending', choice: null, decidedBy: null, decidedAt: null, comment: null, comments: [] }
        const draft = reviewDecisionDraft[artifact.id] || { comment: '', busy: '', error: '', notice: '' }
        const options = Array.isArray(artifact.options) ? artifact.options : []
        const comments = Array.isArray(decision.comments) ? decision.comments : []
        const canDecide = artifact.decisionRequested === true && options.length > 0
        const chosen = options.find((option) => option.id === decision.choice) || null
        const statusLabel = decision.status === 'accepted'
          ? t('watchdog.reviewArtifactDecisionAccepted')
          : decision.status === 'declined'
            ? t('watchdog.reviewArtifactDecisionDeclined')
            : decision.status === 'deferred'
              ? t('watchdog.reviewArtifactDecisionDeferred')
              : t('watchdog.reviewArtifactDecisionPending')
        const statusClass = decision.status === 'accepted'
          ? 'is-accepted'
          : decision.status === 'declined'
            ? 'is-declined'
            : decision.status === 'deferred'
              ? 'is-deferred'
              : 'is-pending'
        const metaParts = []
        if (artifact.targetRevision) metaParts.push('target ' + artifact.targetRevision)
        if (artifact.baseRevision) metaParts.push('base ' + artifact.baseRevision)
        if (artifact.planId) metaParts.push('plan ' + artifact.planId)
        metaParts.push((artifact.recordedBy === 'owner' ? 'owner' : 'desktop-agent') + ' · ' + (artifact.createdAt || ''))
        const countKeys = artifact.counts && typeof artifact.counts === 'object' ? Object.keys(artifact.counts) : []
        const evidence = Array.isArray(artifact.evidenceRefs) ? artifact.evidenceRefs : []
        const blockingIds = Array.isArray(artifact.blockingIds) ? artifact.blockingIds : []
        const busy = Boolean(draft.busy)
        return h('div', { key: artifact.id, className: 'aiosn-review-artifact' },
          h('div', { className: 'aiosn-video-review-head' },
            h('strong', null, artifact.title),
            h('span', { className: 'aiosn-pill' }, artifact.verdict),
            h('span', { className: 'aiosn-pill' }, String(artifact.kind || '').replace(/_/g, ' ')),
            h('span', { className: 'aiosn-pill' }, artifact.reviewer || 'desktop-agent'),
            canDecide && h('span', { className: 'aiosn-pill aiosn-review-decision-pill ' + statusClass }, statusLabel),
          ),
          h('div', { className: 'aiosn-project-meta' }, metaParts.join(' · ')),
          artifact.subject && h('div', { className: 'aiosn-project-meta' }, artifact.subject),
          artifact.summary && h('p', { className: 'aiosn-note' }, artifact.summary),
          artifact.blocker && h('div', { className: 'aiosn-review-blocker' },
            h('strong', null, t('watchdog.reviewArtifactBlocker')),
            h(FormattedChatText, { text: artifact.blocker }),
          ),
          artifact.reasoning && h('div', { className: 'aiosn-review-reasoning' },
            h('strong', null, t('watchdog.reviewArtifactReasoning')),
            h(FormattedChatText, { text: artifact.reasoning }),
          ),
          artifact.findings && h('div', { className: 'aiosn-review-findings' },
            h('strong', null, t('watchdog.reviewArtifactFindings')),
            h(FormattedChatText, { text: artifact.findings }),
          ),
          options.length > 0 && h('div', { className: 'aiosn-review-options' },
            h('strong', null, t('watchdog.reviewArtifactOptions')),
            options.map((option) => h('div', { key: option.id, className: 'aiosn-review-option' + (option.recommended ? ' is-recommended' : '') },
              h('div', { className: 'aiosn-review-option-head' },
                h('strong', null, option.label),
                option.recommended && h('span', { className: 'aiosn-pill is-accent' }, t('watchdog.reviewArtifactRecommended')),
                decision.choice === option.id && h('span', { className: 'aiosn-pill ' + statusClass }, statusLabel),
              ),
              option.description && h(FormattedChatText, { text: option.description }),
              option.tradeoffs && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactTradeoffs') + ': ' + option.tradeoffs),
              canDecide && h('button', {
                type: 'button',
                className: option.recommended ? 'aiosn-primary-btn' : 'aiosn-secondary-btn',
                disabled: busy,
                onClick: () => { void submitReviewDecision(artifact, 'accept', option.id) },
              }, draft.busy === 'accept' ? t('watchdog.reviewArtifactDecisionBusy') : t('watchdog.reviewArtifactAcceptOption')),
            )),
          ),
          blockingIds.length > 0 && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactBlockingIds') + ': ' + blockingIds.join(', ')),
          countKeys.length > 0 && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactCounts') + ': ' + countKeys.map((key) => key + ' ' + artifact.counts[key]).join(' · ')),
          evidence.length > 0 && h('div', { className: 'aiosn-review-evidence' },
            h('strong', null, t('watchdog.reviewArtifactEvidence')),
            h('div', { className: 'aiosn-project-meta' }, evidence.join(' · ')),
          ),
          artifact.artifactPath && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactArtifact') + ': ' + artifact.artifactPath + (artifact.artifactSha256 ? ' · sha256 ' + String(artifact.artifactSha256).slice(0, 12) + '…' : '')),
          !canDecide && artifact.blocker && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactBlockedNoOptions')),
          canDecide && h('div', { className: 'aiosn-review-owner-decision' },
            h('strong', null, t('watchdog.reviewArtifactOwnerDecision')),
            h('div', { className: 'aiosn-review-decision-status' },
              h('span', { className: 'aiosn-pill ' + statusClass }, statusLabel),
              chosen && h('span', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactChoice', { option: chosen.label })),
            ),
            decision.status !== 'pending' && decision.decidedAt && h('div', { className: 'aiosn-project-meta' }, t('watchdog.reviewArtifactDecided', { who: decision.decidedBy === 'owner' ? 'owner' : (decision.decidedBy || 'owner'), when: decision.decidedAt })),
            decision.comment && h('div', { className: 'aiosn-review-decision-comment' },
              h('strong', null, t('watchdog.reviewArtifactDecisionComment')),
              h(FormattedChatText, { text: decision.comment }),
            ),
            comments.length > 0 && h('div', { className: 'aiosn-review-comments' },
              h('strong', null, t('watchdog.reviewArtifactComments')),
              comments.map((comment) => h('div', { key: comment.id, className: 'aiosn-review-comment' },
                h('div', { className: 'aiosn-project-meta' }, (comment.author === 'owner' ? 'owner' : (comment.author || 'owner')) + ' · ' + comment.createdAt),
                h(FormattedChatText, { text: comment.body }),
              )),
            ),
            h('textarea', {
              className: 'aiosn-textarea aiosn-review-comment-input',
              rows: 2,
              placeholder: t('watchdog.reviewArtifactCommentPlaceholder'),
              value: draft.comment || '',
              disabled: busy,
              onChange: (event) => { updateReviewDraft(artifact.id, { comment: event && event.target ? event.target.value : '', error: '', notice: '' }) },
            }),
            h('div', { className: 'aiosn-watchdog-actions aiosn-review-decision-actions' },
              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy, onClick: () => { void submitReviewDecision(artifact, 'decline') } }, draft.busy === 'decline' ? t('watchdog.reviewArtifactDecisionBusy') : t('watchdog.reviewArtifactDecline')),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy, onClick: () => { void submitReviewDecision(artifact, 'defer') } }, draft.busy === 'defer' ? t('watchdog.reviewArtifactDecisionBusy') : t('watchdog.reviewArtifactDefer')),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', disabled: busy || !String(draft.comment || '').trim(), onClick: () => { void submitReviewDecision(artifact, 'comment') } }, draft.busy === 'comment' ? t('watchdog.reviewArtifactDecisionBusy') : t('watchdog.reviewArtifactComment')),
            ),
            draft.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, draft.error),
            draft.notice && h('div', { className: 'aiosn-note' }, draft.notice),
          ),
        )
      }

      const renderReviewsBody = () => {
        const artifacts = reviewArtifactsState.artifacts
        const reviews = videoReviewsState.reviews
        const artifactsLoading = reviewArtifactsState.status === 'idle' || reviewArtifactsState.status === 'loading' || reviewArtifactsState.status === 'refreshing'
        const reviewsLoading = videoReviewsState.status === 'idle' || videoReviewsState.status === 'loading' || videoReviewsState.status === 'refreshing'
        return h('div', { className: 'aiosn-video-saved aiosn-watchdog-reviews' },
          h('p', { className: 'aiosn-note' }, t('watchdog.reviewsNote')),
          h('div', { className: 'aiosn-review-section-head' },
            h('h3', { className: 'aiosn-review-section-title' }, t('watchdog.reviewArtifactsTitle')),
            h('button', {
              type: 'button',
              className: 'aiosn-secondary-btn',
              disabled: artifactsLoading || reviewsLoading,
              onClick: () => { void loadReviewArtifacts(); void loadVideoReviews() },
            }, t('watchdog.reviewArtifactsRefresh')),
          ),
          h('p', { className: 'aiosn-note' }, t('watchdog.reviewArtifactsHint')),
          reviewArtifactsState.error && h('div', { className: 'aiosn-status is-error', role: 'alert' }, reviewArtifactsState.error),
          artifactsLoading && artifacts.length === 0 && h('div', { className: 'aiosn-card' }, h('p', null, t('watchdog.loading'))),
          artifacts.length === 0 && reviewArtifactsState.status === 'ready' && !reviewArtifactsState.error && h('div', { className: 'aiosn-card' }, h('p', null, t('watchdog.reviewArtifactsNone'))),
          artifacts.map(renderReviewArtifactCard),
          h('h3', { className: 'aiosn-review-section-title aiosn-review-videos-title' }, t('watchdog.reviewVideosTitle')),
          h('p', { className: 'aiosn-note' }, t('watchdog.reviewVideosNote')),
          videoReviewsState.status === 'error' && h('div', { className: 'aiosn-status is-error', role: 'alert' }, videoReviewsState.error),
          reviews.length === 0
            ? videoReviewsState.status !== 'error' && h('div', { className: 'aiosn-card' }, h('p', null, t('watchdog.reviewsNone')))
            : reviews.map((review) => h('div', { key: review.id, className: 'aiosn-video-review' },
                h('div', { className: 'aiosn-video-review-head' },
                  h('strong', null, review.title),
                  h('span', { className: 'aiosn-pill' }, review.verdict),
                  h('span', { className: 'aiosn-pill' }, review.surface),
                  h('span', { className: 'aiosn-pill' }, review.reviewer || 'owner'),
                ),
                h('div', { className: 'aiosn-project-meta' }, review.recordingFile + ' · ' + review.createdAt),
                h(FormattedChatText, { text: review.findings }),
                review.timings && review.timings.length > 0 && h('div', { className: 'aiosn-insights-note' }, t('videoReviewer.timingsSaved') + ': ' + review.timings.map((timing) => timing.atSeconds + 's · ' + timing.note).join(' | ')),
              )),
          openApp && h('div', { className: 'aiosn-watchdog-actions' },
            h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: () => openApp('video-reviewer') }, t('watchdog.reviewsOpen')),
          ),
        )
      }

      const sectionBody = () => {
        if (section === 'passwords') return renderVaultBody()
        if (section === 'agents') return renderAccessBody()
        if (section === 'connections') return renderConnectionsBody()
        if (section === 'permissions') return renderPermissionsBody()
        if (section === 'reviews') return renderReviewsBody()
        if (!selectedGroup) return h('div', { className: 'aiosn-note' }, t('watchdog.noChecks'))
        if (device && device.supported === false) return h('div', { className: 'aiosn-note' }, device.note || t('watchdog.deviceUnsupported'))
        if (deviceState.error) return h('div', { className: 'aiosn-status is-error', role: 'alert' }, deviceState.error)
        if (selectedGroup.items.length === 0) return h('div', { className: 'aiosn-note' }, deviceState.status === 'loading' || deviceState.status === 'refreshing' ? t('watchdog.loading') : t('watchdog.noChecks'))
        return h('div', { className: 'aiosn-watchdog-checks' }, selectedGroup.items.map(renderCheck))
      }

      return h('div', { className: 'aiosn-app aiosn-watchdog-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', { className: 'aiosn-watchdog-title-row' },
            h('h2', { className: 'aiosn-app-title' }, t('app.watchdog.title')),
            device && device.supported !== false && h('span', { className: 'aiosn-watchdog-pill is-' + posture, title: postureNote, 'aria-label': postureTitle + ': ' + postureNote }, postureTitle),
          ),
          h('div', { className: 'aiosn-watchdog-controls' },
            h('button', {
              type: 'button', className: 'aiosn-secondary-btn', disabled: busy,
              onClick: () => {
                  void load()
                  if (section === 'passwords') { void loadVault(); void loadSweep() }
                  else if (section === 'agents') void loadAccess()
                  else if (section === 'connections') void loadConnections()
                  else if (section === 'permissions') void loadPermissions()
                  else if (section === 'reviews') void loadVideoReviews()
              },
            }, busy ? t('watchdog.checking') : t('watchdog.refresh')),
            h('button', {
              type: 'button',
              className: 'aiosn-secondary-btn aiosn-watchdog-toggle' + (autoWatch ? ' is-active' : ''),
              'aria-pressed': autoWatch ? 'true' : 'false',
              title: t('watchdog.autoWatchHint'),
              onClick: () => setAutoWatch((value) => !value),
            }, autoWatch ? t('watchdog.autoWatchOn') : t('watchdog.autoWatchOff')),
          ),
        ),
        device && device.supported !== false && (posture === 'attention' || posture === 'risk' || attentionChecks.length > 0) && h('section', {
          className: 'aiosn-watchdog-attention is-' + posture,
          role: posture === 'risk' ? 'alert' : 'status',
          'aria-live': 'polite',
        },
          h('div', { className: 'aiosn-watchdog-attention-copy' },
            h('strong', { className: 'aiosn-watchdog-attention-title' }, t('watchdog.attentionWhat')),
            h('p', { className: 'aiosn-watchdog-attention-note' }, postureNote),
            attentionChecks.length > 0 && h('div', { className: 'aiosn-watchdog-attention-count' }, t('watchdog.attentionFlagged', { count: String(attentionChecks.length) })),
            attentionChecks.length > 0 && h('ul', { className: 'aiosn-watchdog-attention-list' },
              attentionChecks.slice(0, 4).map((item) => h('li', { key: item.id || item.label },
                h('span', { className: 'aiosn-watchdog-attention-dot is-' + (item.status || 'unknown'), 'aria-hidden': true }),
                h('span', null, (item.label || t('watchdog.unknownRule')) + ' — ' + (item.value || '—')),
              )),
            ),
            attentionChecks.length > 4 && h('div', { className: 'aiosn-watchdog-attention-count' }, t('watchdog.attentionMore', { count: String(attentionChecks.length - 4) })),
            h('p', { className: 'aiosn-watchdog-attention-boundary' }, t('watchdog.attentionReadOnly')),
          ),
          h('div', { className: 'aiosn-watchdog-attention-actions' },
            attentionGroups.map((group) => h('button', {
              key: group.id,
              type: 'button', className: 'aiosn-secondary-btn',
              disabled: section === group.id,
              onClick: () => setSection(group.id),
            }, section === group.id
              ? t('watchdog.attentionViewing', { section: t(group.titleKey) })
              : t('watchdog.attentionReview', { section: t(group.titleKey) }))),
          ),
        ),
        section === 'menu'
          ? h(React.Fragment, null,
              (deviceState.status === 'loading' || govState.status === 'loading') && h('div', { className: 'aiosn-note' }, t('watchdog.loading')),
              h('section', { className: 'aiosn-watchdog-menu', 'aria-label': t('watchdog.menuPrompt') },
                h('h3', { className: 'aiosn-watchdog-menu-prompt' }, t('watchdog.menuPrompt')),
                h('div', { className: 'aiosn-watchdog-menu-grid' },
                  groups.map((group) => menuButton(group.id, group.titleKey, group.icon)),
                  menuButton('passwords', 'watchdog.menuPasswords', 'files'),
                  menuButton('agents', 'watchdog.menuAgents', 'lab'),
                  menuButton('connections', 'watchdog.menuConnections', 'browser'),
                  menuButton('permissions', 'watchdog.menuPermissions', 'shield'),
                  menuButton('reviews', 'watchdog.menuReviews', 'video'),
                ),
              ),
            )
          : h(React.Fragment, null,
              h('div', { className: 'aiosn-watchdog-detail-head' },
                h('button', { type: 'button', className: 'aiosn-secondary-btn aiosn-watchdog-back', onClick: () => setSection('menu') }, '← ' + t('watchdog.back')),
                h('h3', { className: 'aiosn-watchdog-detail-title' }, selectedGroup ? t(selectedGroup.titleKey) : section === 'passwords' ? t('watchdog.menuPasswords') : section === 'connections' ? t('watchdog.menuConnections') : section === 'permissions' ? t('watchdog.menuPermissions') : section === 'reviews' ? t('watchdog.menuReviews') : t('watchdog.menuAgents')),
              ),
              sectionBody(),
            ),
      )
    }

    function StarterApp({ t, openApp, close }) {
      return h('div', { className: 'aiosn-app' },
        h('div', { className: 'aiosn-app-head' },
          h('div', null,
            h('h2', { className: 'aiosn-app-title' }, t('starter.heading')),
            h('p', { className: 'aiosn-app-subtitle' }, t('starter.subtitle')),
          ),
          h('span', { className: 'aiosn-version-badge' }, 'aiosDesktopApps'),
        ),
        h('div', { className: 'aiosn-note is-accent' }, t('starter.liveNote')),
        h('section', { className: 'aiosn-section' },
          h('h3', { className: 'aiosn-section-title' }, t('starter.codeHeading')),
          h('div', { className: 'aiosn-snippet-wrap' },
            h('div', { className: 'aiosn-snippet-head' },
              h('span', null, 'aiosDesktopApps.register'),
              h(CopyButton, { t, text: REGISTRY_SNIPPET }),
            ),
            h('pre', { className: 'aiosn-snippet' }, h('code', null, REGISTRY_SNIPPET)),
          ),
        ),
        h('div', { className: 'aiosn-inline-actions' },
          h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: () => openApp('api') }, t('starter.openApi')),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: close }, t('starter.backToDesktop')),
        ),
      )
    }

    function RegisteredAppHost({ app, t, design, close, openApp, openPanel, fill, playerView, onPlayerViewChange }) {
      const launch = app.launch
      if (!launch || launch.kind !== 'window' || typeof launch.render !== 'function') {
        return h('div', { className: 'aiosn-note' }, appHint(t, app))
      }
      return launch.render({
        app: Object.freeze({ id: app.id, title: app.title, description: app.description, tone: app.tone, glyph: app.glyph }),
        t,
        design,
        close,
        openApp,
        openPanel,
        fill: fill === true,
        playerView: fill === true ? (playerView === 'shop' || playerView === 'learn' || playerView === 'build' ? playerView : 'play') : undefined,
        onPlayerViewChange: fill === true && typeof onPlayerViewChange === 'function' ? onPlayerViewChange : undefined,
      })
    }

    function CompanionTab({ registry, t, designStore, native, useTabInfo }) {
      const { tab } = useTabInfo()
      const appId = tab.navigation && tab.navigation.params ? tab.navigation.params.appId : undefined
      const [design, setDesign] = useState(() => designStore.getSnapshot())
      const [, setRegistryVersion] = useState(0)
      useEffect(() => designStore.subscribe(() => setDesign(designStore.getSnapshot())), [designStore])
      useEffect(() => registry.subscribe(() => setRegistryVersion((value) => value + 1)), [registry])
      const app = typeof appId === 'string' ? registry.get(appId) : undefined
      const rootStyle = Object.assign({}, aiosCssVariables(design), { colorScheme: design.mode })
      const rootProps = {
        className: 'aiosn-root aiosn-embed',
        'data-testid': 'aios-companion-tab',
        'data-app-id': typeof appId === 'string' ? appId : '',
        'data-aiosn-style': design.styleSheet,
        'data-aiosn-mode': design.mode,
        'data-aiosn-preset': design.presetId,
        'data-aiosn-verbosity': verbosityMode(design.verbosity),
        'data-aiosn-motion': design.ambientMotion ? 'true' : 'false',
        'data-aiosn-appdock': appsDockVisible ? 'visible' : 'hidden',
        style: rootStyle,
      }
      if (!app || !app.launch || app.launch.kind !== 'companion') {
        return h('div', rootProps,
          h('style', null, CSS),
          h('div', { className: 'aiosn-error', role: 'alert' },
            h('div', { className: 'aiosn-error-title' }, t('companion.missingTitle')),
            h('div', { className: 'aiosn-error-detail' }, t('companion.missingDesc')),
          ),
        )
      }
      const closeCompanion = () => {
        try { tab.actions.close() } catch (error) { console.error('AI OS companion close failed', error) }
      }
      const content = app.launch.render({
        app: Object.freeze({ id: app.id, title: app.title, description: app.description, tone: app.tone, glyph: app.glyph }),
        t,
        design,
        close: closeCompanion,
        openApp: (id) => native.openDesktopApp(id),
        openPanel: (panelId) => native.selectPanel(panelId),
      })
      return h('div', rootProps,
        h('style', null, CSS),
        h('div', { className: 'aiosn-embed-scroll' }, content),
      )
    }

    function CompanionTitle({ registry, t, useTabInfo }) {
      const { tab } = useTabInfo()
      const appId = tab.navigation && tab.navigation.params ? tab.navigation.params.appId : undefined
      const [, setRegistryVersion] = useState(0)
      useEffect(() => registry.subscribe(() => setRegistryVersion((value) => value + 1)), [registry])
      const app = typeof appId === 'string' ? registry.get(appId) : undefined
      const title = app ? (app.launch.title || app.title) : t('companion.tabTitle')
      return h(React.Fragment, null,
        h('span', { style: { display: 'inline-flex', alignItems: 'center', marginRight: '5px' } },
          app ? (app.icon ? h(app.icon, { size: 14 }) : h(AppGlyph, { kind: app.glyph, size: 14 })) : h(AppGlyph, { kind: 'app', size: 14 }),
        ),
        title,
      )
    }

    // Right-Sidebar (sidecar) rendering of AI OS Desktop. Opening the "AI OS
    // Desktop (Native)" card on the right-Sidebar Start page keeps the main
    // conversation untouched and mounts the desktop in that sidecar tab
    // instead. Only the explicit Expand control selects the full-canvas main
    // panel (and closes this tab).
    function DesktopPane(props) {
      const { t, useTabInfo, expandToPanel } = props
      let tab = null
      try {
        const info = typeof useTabInfo === 'function' ? useTabInfo() : null
        tab = info && info.tab ? info.tab : null
      } catch (error) { tab = null }
      const onExpand = () => {
        try { if (tab && tab.actions && typeof tab.actions.close === 'function') tab.actions.close() } catch (error) { /* tab already closed */ }
        try { if (typeof expandToPanel === 'function') expandToPanel() } catch (error) { console.error('AI OS Desktop expand failed', error) }
      }
      return h('div', { className: 'aiosn-sidecar-desktop', 'data-aiosn-sidecar': 'desktop' },
        h('div', { className: 'aiosn-sidecar-fill' },
          h(DesktopBoundary, { t }, h(Desktop, Object.assign({}, props, { sidecar: true, onExpand }))),
        ),
      )
    }

    function OverlayHost({ t, bridge, designStore, registry, native, sessions }) {
      const [open, setOpen] = useState(() => bridge.isOverlayOpen())
      const [design, setDesign] = useState(() => designStore.getSnapshot())
      useEffect(() => bridge.subscribeOverlay(() => setOpen(bridge.isOverlayOpen())), [bridge])
      useEffect(() => designStore.subscribe(() => setDesign(designStore.getSnapshot())), [designStore])
      if (!open) return null
      const rootStyle = Object.assign({}, aiosCssVariables(design), { colorScheme: design.mode })
      return h('div', {
        className: 'aiosn-overlay',
        role: 'dialog',
        'aria-modal': 'false',
        'aria-label': t('overlay.aria'),
        'data-aiosn-style': design.styleSheet,
        'data-aiosn-mode': design.mode,
        style: rootStyle,
      },
        h('div', { className: 'aiosn-overlay-shell' },
          h(DesktopBoundary, { t },
            h(Desktop, {
              t, native, registry, designStore, bridge, sessions,
              overlay: true,
              onCloseOverlay: () => bridge.closeOverlay(),
            }),
          ),
        ),
      )
    }

    function Desktop({ t, native, registry, designStore, bridge, sessions, speech: getSpeech, conversation, overlay, onCloseOverlay, workspaces, sidecar, onExpand }) {
      const [windows, setWindows] = useState([])
      const [design, setDesignState] = useState(() => designStore.getSnapshot())
      const [registeredApps, setRegisteredApps] = useState(() => registry.list())
      const [profileState, setProfileState] = useState({ status: 'loading', error: '', data: null })
      const [workspaceError, setWorkspaceError] = useState('')
      const [profileSessionIds, setProfileSessionIds] = useState([])
      const [hostWorkspace, setHostWorkspace] = useState({ ready: false, workspaceId: '', sessionIds: [], mainSessionId: '' })
      const [displayMode, setDisplayMode] = useState('desktop')
      const [profileSurface, setProfileSurface] = useState('desktop')
      const [workMode, setWorkMode] = useState(() => readWorkMode())
      const [playerAppId, setPlayerAppId] = useState('')
      const [playerChatId, setPlayerChatId] = useState('')
      const [playerChatError, setPlayerChatError] = useState('')
      const [playerChatOpen, setPlayerChatOpen] = useState(false)
      const [playerView, setPlayerView] = useState('play')
      const [playerUserMenuOpen, setPlayerUserMenuOpen] = useState(false)
      const [playerShareOpen, setPlayerShareOpen] = useState(false)
      const [playerMoreOpen, setPlayerMoreOpen] = useState(false)
      const [playerShareInfo, setPlayerShareInfo] = useState(null)
      const [playerShareStatus, setPlayerShareStatus] = useState({ text: '', tone: '' })
      const [appsDockVisible, setAppsDockVisible] = useState(true)
      const [adminDrawerOpen, setAdminDrawerOpen] = useState(false)
      const [userDrawerOpen, setUserDrawerOpen] = useState(false)
      const [focusedWindowId, setFocusedWindowId] = useState('')
      const [voicePhase, setVoicePhase] = useState('idle')
      const [voiceMessage, setVoiceMessage] = useState('')
      const [voicePrompt, setVoicePrompt] = useState(null)
      const [voicePanelOpen, setVoicePanelOpen] = useState(false)
      const [voicePanelMinimized, setVoicePanelMinimized] = useState(false)
      const [voiceMuted, setVoiceMuted] = useState(false)
      const [voiceSpeaking, setVoiceSpeaking] = useState(false)
      // Open Chat is a full-height side overlay docked inside the desktop stage
      // (not a desktop window). Its open state, persisted dock side (left or
      // right — a page preference toggled from the overlay header) and selected
      // session live here. The home tile, footer Chat launcher, Menu entry,
      // voice command `open chat`, Agents handoff and openApp/openWindow all
      // open/toggle it and can select a target session.
      const [chatOverlayOpen, setChatOverlayOpen] = useState(false)
      const [chatOverlaySide, setChatOverlaySide] = useState(() => readChatOverlaySide())
      const [openChatSessionId, setOpenChatSessionId] = useState('')
      // Open Chat's five-view options menu is rendered inside the overlay's
      // brand header, so the active view lives here.
      const [openChatView, setOpenChatView] = useState('chat')
      const [desktops, setDesktops] = useState(['desktop-1'])
      const [activeDesktopId, setActiveDesktopId] = useState('desktop-1')
      const [agentRows, setAgentRows] = useState([])
      const nextDesktopIdRef = useRef(2)
      const nextZRef = useRef(10)
      const playerChatCreatingRef = useRef(false)
      const playerChatRequestRef = useRef(0)
      const playerChatKnownRef = useRef('')
      const rootRef = useRef(null)
      const playerTopbarRef = useRef(null)
      const sidebarCollapseKeyRef = useRef('')
      const stageRef = useRef(null)
      const dragRef = useRef(null)
      const voiceRef = useRef({ runId: 0, phase: 'idle', capture: null, abort: null, timer: null, stopping: false, started: false, stopRequested: false })
      const voicePromptSequenceRef = useRef(0)
      const chatMicPressRef = useRef(false)
      const voiceSpeakerRef = useRef(null)
      const voiceAudioRef = useRef(null)
      const ttsAbortRef = useRef(null)
      const ttsSequenceRef = useRef(0)
      const stateRef = useRef({})
      const profileAccount = profileState.data && profileState.data.account ? profileState.data.account : null
      const ownerDemo = OWNER_DEMO_MODE === true
      const activeProfile = ownerDemo ? null : profileAccount
      const canAdminister = ownerDemo || Boolean(activeProfile && activeProfile.role === 'admin')
      const webProfileReady = Boolean(activeProfile && activeProfile.webProfile)
      const webSurface = profileSurface === 'web' && webProfileReady
      const maxDesktops = activeProfile ? Math.min(4, Math.max(1, Number(activeProfile.maxDesktops) || 1)) : 1
      const profileIdentity = ownerDemo ? 'owner-demo' : (profileAccount ? profileAccount.id : '')
      const profileStartKey = ownerDemo ? '' : (profileAccount && profileAccount.onboardedAt ? profileAccount.id : '')
      const profileWorkspaceId = ownerDemo ? '' : (profileAccount && profileAccount.workspaceId ? String(profileAccount.workspaceId) : '')
      const hostContext = Boolean(workspaces && workspaces.list && typeof workspaces.list.getSnapshot === 'function')
      const hostWorkspaceId = hostContext && hostWorkspace.workspaceId ? hostWorkspace.workspaceId : ''
      const profileChatScope = useMemo(() => ({ ids: profileSessionIds, ready: Boolean(profileWorkspaceId) }), [profileSessionIds, profileWorkspaceId])
      // In the DSH host app the chat surfaces follow the active host Workspace:
      // the Workspace holding the main-view Session the owner is actually in.
      // A ready host list with no resolvable Workspace is an empty ready scope
      // (fail closed), never every Session and never the profile workspace.
      // Without a host Workspace context (standalone local preview) the local
      // profile workspace scope remains; the owner demo keeps its legacy
      // unscoped preview only when no host Workspace list exists at all.
      const chatScope = useMemo(() => {
        if (hostContext) return { ids: hostWorkspace.sessionIds, ready: hostWorkspace.ready, host: true, workspaceId: hostWorkspace.workspaceId, mainSessionId: hostWorkspace.mainSessionId }
        if (ownerDemo) return undefined
        return profileChatScope
      }, [hostContext, hostWorkspace, ownerDemo, profileChatScope])
      // Voice chat delivery reads the latest scope before opening the Voice
      // chat side panel.
      const chatScopeRef = useRef(chatScope)
      chatScopeRef.current = chatScope
      stateRef.current = {
        windows, design, desktops, activeDesktopId, focusedWindowId, appsDockVisible, displayMode,
        voicePanelOpen, voicePanelMinimized, voiceMuted, voiceSpeaking, account: activeProfile, maxDesktops,
        chatOverlayOpen, openChatView,
      }
      const consumeVoicePrompt = useCallback((id) => {
        setVoicePrompt((current) => current && current.id === id ? null : current)
      }, [])
      // Open Chat overlay open/toggle/close + persisted dock-side preference.
      const openChatOverlay = useCallback((targetSessionId) => {
        if (targetSessionId !== undefined && targetSessionId !== null && String(targetSessionId)) setOpenChatSessionId(String(targetSessionId))
        setChatOverlayOpen(true)
      }, [])
      const toggleChatOverlay = useCallback(() => setChatOverlayOpen((open) => !open), [])
      const closeChatOverlay = useCallback(() => {
        setChatOverlayOpen(false)
        // Reopening starts on the Chat view again, like a fresh pane.
        setOpenChatView('chat')
      }, [])
      const toggleChatOverlaySide = useCallback(() => {
        setChatOverlaySide((current) => {
          const next = current === 'right' ? 'left' : 'right'
          rememberChatOverlaySide(next)
          return next
        })
      }, [])

      const setDesign = useCallback((next) => { designStore.set(next) }, [designStore])

      const loadProfile = useCallback(async () => {
        try {
          const response = await fetch('/api/aios-profile', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok === false) throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
          setProfileState({ status: 'ready', error: '', data: payload })
        } catch (problem) {
          setProfileState((current) => ({ status: 'error', error: problem instanceof Error ? problem.message : String(problem), data: current.data || null }))
        }
      }, [])

      useEffect(() => { void loadProfile() }, [loadProfile])

      useEffect(() => {
        if (!activeProfile) return
        const listed = Array.isArray(activeProfile.desktops) ? activeProfile.desktops.map((desktop) => desktop && desktop.id).filter(Boolean) : []
        const next = listed.slice(0, maxDesktops)
        if (next.length === 0) next.push('desktop-1')
        setDesktops(next)
        setActiveDesktopId((current) => (next.includes(current) ? current : next[0]))
      }, [activeProfile && activeProfile.id, maxDesktops])

      // A profile starts from its own desktop: never inherit the previous
      // profile's open windows, chat target, drawers, voice panel or display mode.
      useEffect(() => {
        setWindows([])
        setFocusedWindowId('')
        setUserDrawerOpen(false)
        setAdminDrawerOpen(false)
        setVoicePanelOpen(false)
        setVoicePanelMinimized(false)
        setDisplayMode('desktop')
        setProfileSurface('desktop')
        setAppsDockVisible(true)
        setVoicePrompt(null)
        setChatOverlayOpen(false)
        setOpenChatView('chat')
        setOpenChatSessionId('')
        chatMicPressRef.current = false
      }, [profileIdentity])

      useEffect(() => {
        setWindows([])
        setFocusedWindowId('')
        setUserDrawerOpen(false)
        setAdminDrawerOpen(false)
        setVoicePanelOpen(false)
        setVoicePanelMinimized(false)
        setDisplayMode('desktop')
        setAppsDockVisible(true)
        setVoicePrompt(null)
        setChatOverlayOpen(false)
        setOpenChatView('chat')
        setOpenChatSessionId('')
        chatMicPressRef.current = false
      }, [profileSurface])

      useEffect(() => {
        if (profileSurface === 'web' && activeProfile && !activeProfile.webProfile) setProfileSurface('desktop')
      }, [profileSurface, activeProfile])

      // The native DSH sidebar lists the host owner's workspaces and sessions.
      // Collapse it when the profile desktop opens (DSH Ctrl+B still reopens it).
      useEffect(() => {
        if (sidecar) return undefined
        if (ownerDemo) return undefined
        if (typeof window === 'undefined') return undefined
        const key = profileIdentity || 'loading'
        if (sidebarCollapseKeyRef.current === key) return undefined
        const timer = window.setTimeout(() => {
          sidebarCollapseKeyRef.current = key
          const root = rootRef.current
          if (!root) return
          const rect = root.getBoundingClientRect()
          if (rect.width > 0 && rect.left >= 120) {
            try { native.toggleSidebar() } catch (error) { /* sidebar layout unavailable */ }
          }
        }, 400)
        return () => window.clearTimeout(timer)
      }, [profileIdentity, native, ownerDemo, sidecar])

      useEffect(() => {
        return designStore.subscribe(() => setDesignState(designStore.getSnapshot()))
      }, [designStore])

      useEffect(() => {
        const syncAgents = () => setAgentRows(readSessionRows(sessions, chatScope))
        syncAgents()
        if (!sessions || !sessions.list || typeof sessions.list.subscribe !== 'function') return undefined
        return sessions.list.subscribe(syncAgents)
      }, [sessions, chatScope])

      useEffect(() => {
        if (ownerDemo || !profileWorkspaceId) { setProfileSessionIds([]); return undefined }
        const list = workspaces && workspaces.list ? workspaces.list : null
        const read = () => {
          try {
            const snapshot = list && typeof list.getSnapshot === 'function' ? list.getSnapshot() : null
            const item = snapshot && Array.isArray(snapshot.items) ? snapshot.items.find((entry) => entry && entry.workspaceId === profileWorkspaceId) : null
            setProfileSessionIds(item && Array.isArray(item.sessionIds) ? item.sessionIds.slice() : [])
          } catch (error) {
            setProfileSessionIds([])
          }
        }
        read()
        return list && typeof list.subscribe === 'function' ? list.subscribe(read) : undefined
      }, [workspaces, profileWorkspaceId, ownerDemo])

      // Host app: follow the Workspace holding the DSH main-view Session so
      // Open Chat, Browser/Canvas, content-split chat, the voice panel, the
      // Agents list and New conversation all use the owner's active Workspace.
      useEffect(() => {
        if (!hostContext) return undefined
        const read = () => {
          const next = readHostWorkspaceScope(workspaces, sessions)
          setHostWorkspace((current) => {
            if (current.ready === next.ready && current.workspaceId === next.workspaceId && current.mainSessionId === next.mainSessionId
              && current.sessionIds.length === next.sessionIds.length
              && current.sessionIds.every((id, index) => id === next.sessionIds[index])) return current
            return next
          })
        }
        read()
        const unsubscribes = []
        if (workspaces && workspaces.list && typeof workspaces.list.subscribe === 'function') unsubscribes.push(workspaces.list.subscribe(read))
        if (sessions && sessions.list && typeof sessions.list.subscribe === 'function') unsubscribes.push(sessions.list.subscribe(read))
        return () => {
          for (const unsubscribe of unsubscribes) {
            try { unsubscribe() } catch (error) { /* ignore */ }
          }
        }
      }, [hostContext, workspaces, sessions])

      useEffect(() => {
        const sync = () => {
          const next = registry.list()
          setRegisteredApps(next)
          setWindows((prev) => prev.filter((win) => APPS.some((app) => app.id === win.id) || next.some((app) => app.id === win.id)))
        }
        sync()
        return registry.subscribe(sync)
      }, [registry])

      const allApps = useMemo(() => APPS.concat(registeredApps), [registeredApps])
      const surfaceApps = useMemo(() => allApps.filter((app) => {
        if (webSurface && !appAllowedInWebProfile(app)) return false
        if (!canAdminister && (app.id === 'platform-accounts' || app.id === 'watchdog')) return false
        return true
      }), [allApps, webSurface, canAdminister])
      const homeApps = useMemo(() => surfaceApps.filter((app) => !app.optionsOnly && app.id !== 'starter-app'), [surfaceApps])
      // Player Mode only lists plugins that explicitly opt in with `player: true`
      // and pin a game chat; built-in developer tools are never player apps.
      const playerApps = useMemo(() => surfaceApps.filter((app) => app.player === true && appIsWindowed(app)), [surfaceApps])
      const playerApp = playerApps.find((app) => app.id === playerAppId) || playerApps[0] || null
      const playerChatLabel = playerApp ? ((playerApp.chat && playerApp.chat.label) || (playerApp.title + ' — game chat')) : ''
      const activeDesktopIndex = Math.max(0, desktops.indexOf(activeDesktopId))
      const activePlayerUserName = desktopLabelFor(t, activeProfile, activeDesktopIndex, activeDesktopId || 'desktop-1')
      const playerSharePayload = playerShareInfo && playerApp && playerShareInfo.appId === playerApp.id ? playerShareInfo : null
      const playerBestRun = playerSharePayload && playerSharePayload.best ? playerSharePayload.best : null
      const appById = useCallback((id) => surfaceApps.find((app) => app.id === id), [surfaceApps])
      const aiosTokens = useMemo(() => aiosCssVariables(design), [design])

      useEffect(() => { rememberWorkMode(workMode) }, [workMode])

      const switchWorkMode = useCallback((mode) => {
        const next = mode === 'player' ? 'player' : 'developer'
        setWorkMode(next)
        if (next === 'player') {
          setAdminDrawerOpen(false)
          setUserDrawerOpen(false)
          setDisplayMode('desktop')
          setPlayerChatOpen(false)
          setPlayerView('play')
          setPlayerUserMenuOpen(false)
          setPlayerShareOpen(false)
          setPlayerMoreOpen(false)
          setPlayerShareStatus({ text: '', tone: '' })
        }
      }, [])

      // Closing the player window ends Player Mode and returns to the desktop,
      // removing any Will Run window that was open there. Without this, the
      // Player Mode stage (which has no floating window frame) had no close
      // control at all.
      const closePlayer = useCallback(() => {
        const playerIds = new Set(playerApps.map((app) => app.id))
        setWindows((prev) => prev.filter((win) => !playerIds.has(win.id)))
        setFocusedWindowId('')
        setWorkMode('developer')
        setDisplayMode('desktop')
        setAdminDrawerOpen(false)
        setUserDrawerOpen(false)
        setPlayerChatOpen(false)
        setPlayerView('play')
        setPlayerUserMenuOpen(false)
        setPlayerShareOpen(false)
        setPlayerMoreOpen(false)
        setPlayerShareStatus({ text: '', tone: '' })
      }, [playerApps])

      const closePlayerMenus = useCallback(() => {
        setPlayerUserMenuOpen(false)
        setPlayerShareOpen(false)
        setPlayerMoreOpen(false)
      }, [])

      // The active game plugin emits value-only share data for the Share menu
      // (title, tagline, best local run, live snapshot). Only accept data for the
      // currently selected player app.
      useEffect(() => {
        if (workMode !== 'player' || !playerApp) return undefined
        function onShareInfo(event) {
          const detail = event && event.detail
          if (!detail || detail.appId !== playerApp.id) return
          setPlayerShareInfo(detail)
        }
        window.addEventListener('aios-player-share', onShareInfo)
        return () => window.removeEventListener('aios-player-share', onShareInfo)
      }, [workMode, playerApp && playerApp.id])

      useEffect(() => {
        setPlayerUserMenuOpen(false)
        setPlayerShareOpen(false)
        setPlayerMoreOpen(false)
        setPlayerShareStatus({ text: '', tone: '' })
      }, [workMode, playerApp && playerApp.id, playerView])

      useEffect(() => {
        if (!(playerUserMenuOpen || playerShareOpen || playerMoreOpen)) return undefined
        function onPointerDown(event) {
          const bar = playerTopbarRef.current
          if (bar && !bar.contains(event.target)) closePlayerMenus()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') closePlayerMenus()
        }
        document.addEventListener('mousedown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('mousedown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [playerUserMenuOpen, playerShareOpen, playerMoreOpen, closePlayerMenus])

      async function copyShareText(text) {
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(text)
            return true
          }
        } catch (error) { /* fall through to the textarea fallback */ }
        try {
          const area = document.createElement('textarea')
          area.value = text
          area.setAttribute('readonly', '')
          area.style.position = 'fixed'
          area.style.top = '-1000px'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          const ok = document.execCommand('copy')
          document.body.removeChild(area)
          return !!ok
        } catch (error) { return false }
      }

      async function shareText(title, text, copiedMessage) {
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
              await navigator.share({ title, text })
              setPlayerShareStatus({ text: t('player.shareShared'), tone: '' })
              return
            } catch (error) {
              if (error && error.name === 'AbortError') return
            }
          }
        } catch (error) { /* use the copy fallback */ }
        const ok = await copyShareText(text)
        setPlayerShareStatus({ text: ok ? copiedMessage : t('player.shareFailed'), tone: ok ? '' : 'error' })
      }

      async function shareGame() {
        const title = (playerSharePayload && playerSharePayload.title) || (playerApp && playerApp.title) || t('title')
        const tagline = (playerSharePayload && playerSharePayload.tagline) || (playerApp && playerApp.description) || ''
        const text = 'Play ' + title + (tagline ? ' — ' + tagline : '') + '\nOpen AI OS Desktop → Will Run to play.'
        await shareText(title, text, t('player.shareCopiedGame'))
      }

      async function shareHighScore() {
        const best = playerBestRun
        if (!best) {
          setPlayerShareStatus({ text: t('player.shareScoreEmpty'), tone: 'error' })
          return
        }
        const title = (playerSharePayload && playerSharePayload.title) || (playerApp && playerApp.title) || 'Will Run'
        const cash = Number(best.cash) || 0
        const cashPhrase = cash < 0 ? 'ended at −$' + Math.abs(cash).toLocaleString('en-US') : 'banked $' + cash.toLocaleString('en-US')
        const detail = (best.signs || 0) + ' signs' + (best.windows ? ' · ' + best.windows + ' windows' : '')
        const who = best.name ? ' as ' + best.name : ''
        const text = 'I ' + cashPhrase + ' in ' + title + who + ' (' + detail + ').\nCan you beat my high score?'
        await shareText(title, text, t('player.shareCopiedScore'))
      }

      const focusWindow = useCallback((id) => {
        const nextZ = ++nextZRef.current
        setFocusedWindowId(id)
        setWindows((prev) => prev.map((win) => win.id === id ? Object.assign({}, win, { z: nextZ }) : win))
      }, [])

      const openWindow = useCallback((id) => {
        // Open Chat is the full-height side overlay now, never a desktop
        // window: opening it docks/toggles the overlay instead of adding a
        // window entry to the desktop window map.
        if (id === 'open-chat') { setChatOverlayOpen(true); return }
        const app = appById(id)
        if (!app || !appIsWindowed(app)) return
        setFocusedWindowId(id)
        const size = appWindowSize(app)
        const stage = stageRef.current
        const stageW = stage && stage.clientWidth ? stage.clientWidth : 980
        const stageH = stage && stage.clientHeight ? stage.clientHeight : 620
        const existing = windows.find((win) => win.id === id)
        if (existing) {
          const nextZ = ++nextZRef.current
          if (existing.desktopId && existing.desktopId !== activeDesktopId) setActiveDesktopId(existing.desktopId)
          setWindows((prev) => prev.map((win) => win.id === id ? Object.assign({}, win, { minimized: false, maximized: true, z: nextZ }) : win))
          return
        }
        setWindows((prev) => {
          const nextZ = ++nextZRef.current
          const width = Math.min(size.w, Math.max(300, stageW - 24))
          const height = Math.min(size.h, Math.max(240, stageH - 24))
          const count = prev.filter((win) => !win.minimized && win.desktopId === activeDesktopId).length
          const maxX = Math.max(12, stageW - width - 12)
          const maxY = Math.max(12, stageH - height - 12)
          const x = Math.max(12, Math.min(244 + count * 24, maxX))
          const y = Math.max(14, Math.min(30 + count * 22, maxY))
          return prev.concat([{ id, desktopId: activeDesktopId, x, y, w: width, h: height, z: nextZ, maximized: true, minimized: false }])
        })
      }, [appById, windows, activeDesktopId])

      const closeWindow = useCallback((id) => {
        setWindows((prev) => prev.filter((win) => win.id !== id))
        setFocusedWindowId((current) => current === id ? '' : current)
      }, [])
      const minimizeWindow = useCallback((id) => {
        setWindows((prev) => prev.map((win) => win.id === id ? Object.assign({}, win, { minimized: true }) : win))
        setFocusedWindowId((current) => current === id ? '' : current)
      }, [])
      const toggleMaximize = useCallback((id) => {
        setFocusedWindowId(id)
        setWindows((prev) => prev.map((win) => win.id === id ? Object.assign({}, win, { maximized: true, minimized: false }) : win))
      }, [])
      const showDesktop = useCallback(() => {
        setWindows((prev) => prev.map((win) => Object.assign({}, win, { minimized: true })))
        setFocusedWindowId('')
      }, [])
      const openApp = useCallback((id) => {
        // Open Chat opens the full-height side overlay (tile, Menu entry, voice
        // command `open chat`, front-door handoff); it is not a window.
        if (id === 'open-chat') { setChatOverlayOpen(true); return }
        const app = appById(id)
        if (!app) return
        if (appIsWindowed(app)) {
          openWindow(id)
          return
        }
        try {
          if (app.nativeKey) {
            native[app.nativeKey]()
          } else if (app.launch && app.launch.kind === 'panel') {
            native.selectPanel(app.launch.panelId)
          } else if (app.launch && app.launch.kind === 'companion') {
            native.openCompanion(app.id)
          } else if (app.launch && app.launch.kind === 'action') {
            const result = app.launch.run({ app: { id: app.id, title: app.title, description: app.description } })
            if (result && typeof result.catch === 'function') {
              result.catch((error) => console.error('AI OS Desktop registered action failed', error))
            }
          }
        } catch (error) {
          console.error('AI OS Desktop native action failed', error)
        }
      }, [appById, openWindow, native])

      const handleProfileUpdated = useCallback((updated) => {
        if (!updated) return
        setProfileState((current) => current.data ? Object.assign({}, current, { data: Object.assign({}, current.data, { account: updated }) }) : current)
      }, [])

      const openWebProfile = useCallback(() => {
        if (activeProfile && activeProfile.webProfile) setProfileSurface('web')
      }, [activeProfile])

      const returnToDesktopProfile = useCallback(() => setProfileSurface('desktop'), [])

      const ensureProfileWorkspace = useCallback(async () => {
        const response = await fetch('/api/aios-profile', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ action: 'ensure_workspace' }),
        })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload || payload.ok === false) {
          throw new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
        }
        if (payload.account) handleProfileUpdated(payload.account)
        return payload
      }, [handleProfileUpdated])

      useEffect(() => {
        if (ownerDemo) return undefined
        if (!profileAccount || !profileAccount.onboardedAt || profileAccount.workspaceId) return undefined
        let cancelled = false
        setWorkspaceError('')
        ensureProfileWorkspace().catch((problem) => {
          if (!cancelled) setWorkspaceError(problem instanceof Error ? problem.message : String(problem))
        })
        return () => { cancelled = true }
      }, [profileStartKey, profileAccount && profileAccount.workspaceId, ensureProfileWorkspace, ownerDemo])

      const startProfileSession = useCallback(async () => {
        // Host app: a new conversation belongs to the active host Workspace.
        // Creating it in the hidden local-profile workspace would place it
        // outside the scope every chat pane displays.
        if (hostContext) {
          if (!hostWorkspaceId) throw new Error(t('chat.hostWorkspaceUnavailable'))
          return await native.connectWorkspace(hostWorkspaceId)
        }
        let workspaceId = profileWorkspaceId
        if (!workspaceId) {
          const payload = await ensureProfileWorkspace()
          workspaceId = payload && payload.workspaceId ? String(payload.workspaceId) : ''
        }
        if (!workspaceId) throw new Error(t('chat.profileWorkspacePending'))
        return await native.connectWorkspace(workspaceId)
      }, [hostContext, hostWorkspaceId, profileWorkspaceId, ensureProfileWorkspace, native, t])

      // Player Mode opens a clean game conversation. Reuse the remembered one
      // while it still exists in the live session list; otherwise create a
      // fresh session in the active host workspace. The developer/auditor
      // conversation (with its container and engine-proof content) stays in
      // Developer Mode; players only ever see this separate game chat.
      const ensurePlayerChat = useCallback((appId) => {
        if (!appId) return
        const stored = readPlayerChatId(appId)
        const rows = readSessionRows(sessions, undefined)
        const known = stored && playerChatKnownRef.current === appId + '|' + stored
        if (stored && (known || rows.some((row) => row.id === stored))) {
          playerChatKnownRef.current = appId + '|' + stored
          setPlayerChatId(stored)
          setPlayerChatError('')
          return
        }
        if (playerChatCreatingRef.current) return
        playerChatCreatingRef.current = true
        setPlayerChatError('')
        const request = ++playerChatRequestRef.current
        Promise.resolve()
          .then(() => startProfileSession())
          .then((id) => {
            playerChatCreatingRef.current = false
            if (request !== playerChatRequestRef.current || !id) return
            const nextId = String(id)
            playerChatKnownRef.current = appId + '|' + nextId
            rememberPlayerChatId(appId, nextId)
            setPlayerChatId(nextId)
          })
          .catch((error) => {
            playerChatCreatingRef.current = false
            if (request !== playerChatRequestRef.current) return
            setPlayerChatError(error instanceof Error ? error.message : String(error))
          })
      }, [sessions, startProfileSession])

      useEffect(() => {
        if (workMode !== 'player' || !playerApp) return undefined
        ensurePlayerChat(playerApp.id)
        return undefined
      }, [workMode, playerApp && playerApp.id, ensurePlayerChat])

      // Play / Learn / Build switch the player view. Learn and Build are a
      // learning session: the right-side game chat is exposed automatically so
      // the learner can ask for help. Play stays game-first, so the overlay
      // closes. The lesson's own "Play Will Run" action also comes through
      // onPlayerViewChange -> changePlayerView.
      const changePlayerView = useCallback((next) => {
        const view = next === 'shop' || next === 'learn' || next === 'build' ? next : 'play'
        setPlayerView(view)
        setPlayerChatOpen(playerChatOpenForView(view))
      }, [])

      // In-app full screen. A game plugin in a Developer Mode window asks for
      // the full-stage view with `aios-player-mode-request` instead of calling
      // the browser Fullscreen API (which would take over the whole computer and
      // hide the AI OS shell). Answer by switching to Player Mode: the game
      // fills the AI OS canvas, with the AI OS game top bar and the persistent
      // AI OS footer still in place. Learn/Build keep the learning chat open.
      useEffect(() => {
        function onPlayerModeRequest(event) {
          const detail = event && event.detail
          if (!detail || !playerApp || detail.appId !== playerApp.id) return
          if (workMode === 'player') return
          switchWorkMode('player')
          changePlayerView(detail.view === 'shop' || detail.view === 'learn' || detail.view === 'build' ? detail.view : 'play')
          closePlayerMenus()
        }
        window.addEventListener('aios-player-mode-request', onPlayerModeRequest)
        return () => window.removeEventListener('aios-player-mode-request', onPlayerModeRequest)
      }, [workMode, playerApp && playerApp.id, switchWorkMode, changePlayerView, closePlayerMenus])

      const requireFrontDoor = useCallback(() => {
        setWindows([])
        setFocusedWindowId('')
        setChatOverlayOpen(false)
        setOpenChatView('chat')
        setOpenChatSessionId('')
        chatMicPressRef.current = false
        setUserDrawerOpen(false)
        setAdminDrawerOpen(false)
        setVoicePanelOpen(false)
        setVoicePanelMinimized(false)
        setDisplayMode('desktop')
        setProfileState({ status: 'loading', error: '', data: null })
        void loadProfile()
      }, [loadProfile])

      const finishFrontDoor = useCallback((updated) => {
        if (updated) {
          setProfileState((current) => ({
            status: 'ready', error: '',
            data: current.data ? Object.assign({}, current.data, { account: updated, hasAccounts: true }) : current.data,
          }))
        }
        void loadProfile()
      }, [loadProfile])

      const finishFrontDoorToChat = useCallback((updated) => {
        finishFrontDoor(updated)
        openApp('open-chat')
      }, [finishFrontDoor, openApp])

      const setVoiceStage = (phase, message) => {
        voiceRef.current.phase = phase
        setVoicePhase(phase)
        if (message !== undefined) setVoiceMessage(message)
      }

      const getVoiceSpeaker = () => {
        if (!voiceSpeakerRef.current) voiceSpeakerRef.current = new VoiceSpeaker()
        return voiceSpeakerRef.current
      }

      const stopVoiceSpeech = (message) => {
        ttsSequenceRef.current += 1
        if (ttsAbortRef.current) {
          ttsAbortRef.current.abort()
          ttsAbortRef.current = null
        }
        if (voiceSpeakerRef.current) voiceSpeakerRef.current.stop()
        if (voiceAudioRef.current) {
          try {
            voiceAudioRef.current.onended = null
            voiceAudioRef.current.onerror = null
            voiceAudioRef.current.pause()
            voiceAudioRef.current.currentTime = 0
          } catch (error) { /* already stopped */ }
          voiceAudioRef.current = null
        }
        setVoiceSpeaking(false)
        if (message !== undefined) setVoiceMessage(message)
      }

      const toggleVoiceMute = () => {
        if (!voiceMuted) {
          stopVoiceSpeech(t('voice.mutedNote'))
          setVoiceMuted(true)
        } else {
          setVoiceMuted(false)
          setVoiceMessage('')
        }
      }

      const speakVoiceText = async (text) => {
        if (stateRef.current.voiceMuted) return
        const content = spokenReplyText(text)
        if (!content) return
        ttsSequenceRef.current += 1
        const sequence = ttsSequenceRef.current
        if (ttsAbortRef.current) ttsAbortRef.current.abort()
        if (voiceSpeakerRef.current) voiceSpeakerRef.current.stop()
        const abort = new AbortController()
        ttsAbortRef.current = abort
        setVoiceSpeaking(true)
        setVoiceMessage(t('voice.speakingReply'))
        try {
          const response = await fetch('/aios-shell/api/tts', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: content, voice: 'Kore' }),
            signal: abort.signal,
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || typeof payload.audio !== 'string' || payload.audio === '') {
            throw new Error(payload && payload.error ? payload.error : 'TTS HTTP ' + response.status)
          }
          if (sequence !== ttsSequenceRef.current) return
          const audio = new Audio('data:' + (payload.mimeType || 'audio/wav') + ';base64,' + payload.audio)
          audio.preload = 'auto'
          voiceAudioRef.current = audio
          await new Promise((resolve, reject) => {
            audio.onended = () => resolve()
            audio.onerror = () => reject(new Error('Audio playback failed'))
            Promise.resolve(audio.play()).catch(reject)
          })
          if (sequence === ttsSequenceRef.current) {
            if (voiceAudioRef.current === audio) voiceAudioRef.current = null
            setVoiceSpeaking(false)
            setVoiceMessage('')
            ttsAbortRef.current = null
          }
        } catch (error) {
          if (abort.signal.aborted) return
          if (sequence === ttsSequenceRef.current) {
            setVoiceSpeaking(false)
            setVoiceMessage(t('voice.ttsError', { message: error instanceof Error ? error.message : String(error) }))
            ttsAbortRef.current = null
          }
        }
      }

      // Voice delivery (hold-to-speak mic): opens the docked Voice chat side
      // panel and hands the prompt to it through voicePrompt (the panel
      // prefixes VOICE_MODE_PREFIX, submits it to the native session and speaks
      // the reply). Typed footer text never uses this path.
      const deliverVoiceChat = (text) => {
        setVoicePanelOpen(true)
        setVoicePanelMinimized(false)
        setDisplayMode('desktop')
        voicePromptSequenceRef.current += 1
        setVoicePrompt({ id: voicePromptSequenceRef.current, text })
        const preview = text.length > 84 ? text.slice(0, 81) + '…' : text
        return t('voice.sentToChat', { text: preview })
      }

      const handleVoiceTranscript = (text, options) => {
        const command = parseDesktopVoiceCommand(text)
        if (!command) return t('voice.empty')
        if (command.type === 'chat') {
          const activeScope = chatScopeRef.current
          const sessionReady = Boolean(options && options.sessionReady === true)
          if (!sessionReady && readSessionRows(sessions, activeScope).length === 0) return t(activeScope && activeScope.host ? 'chat.noHostSession' : 'chat.noProfileSession')
          return deliverVoiceChat(command.text)
        }
        const current = stateRef.current
        if (command.type === 'open') {
          const app = appById(command.appId)
          if (!app) return t('voice.errorProvider')
          openApp(command.appId)
          return t('voice.opened', { title: appLabel(t, app) })
        }
        if (command.type === 'dock-hide') { setAppsDockVisible(false); return t('voice.dockHidden') }
        if (command.type === 'dock-show') { setAppsDockVisible(true); return t('voice.dockShown') }
        if (command.type === 'admin-open') { setUserDrawerOpen(false); setAdminDrawerOpen(true); return t('voice.adminOpened') }
        if (command.type === 'menu-open') { setAdminDrawerOpen(false); setUserDrawerOpen(true); return t('voice.menuOpened') }
        if (command.type === 'drawers-close') { setAdminDrawerOpen(false); setUserDrawerOpen(false); return t('voice.drawersClosed') }
        if (command.type === 'show-desktop') { showDesktop(); return t('voice.desktopShown') }
        if (command.type === 'desktop-add') {
          if (current.desktops.length >= (current.maxDesktops || 1)) return (current.maxDesktops || 1) <= 1 ? t('desktops.freeMax') : t('desktops.max')
          addDesktop()
          return t('voice.desktopAdded')
        }
        if (command.type === 'desktop-goto' || command.type === 'desktop-next' || command.type === 'desktop-previous') {
          let index = command.index
          if (command.type === 'desktop-next') index = current.desktops.indexOf(current.activeDesktopId) + 1
          if (command.type === 'desktop-previous') index = current.desktops.indexOf(current.activeDesktopId) - 1
          if (index < 0) index = current.desktops.length - 1
          if (index >= current.desktops.length) index = 0
          const id = current.desktops[index]
          if (!id) return t('voice.desktopNone')
          setActiveDesktopId(id)
          setDisplayMode('desktop')
          return t('voice.desktopSwitched', { name: desktopLabelFor(t, current.account, index, id) })
        }
        if (command.type === 'theme') {
          setDesign(themeWithMode(current.design, command.mode))
          const modeName = t(command.mode === 'dark' ? 'footer.themeDark' : 'footer.themeLight')
          return t('voice.theme', { mode: modeName })
        }
        if (command.type === 'window-close' || command.type === 'window-minimize' || command.type === 'window-maximize' || command.type === 'window-restore') {
          const id = current.focusedWindowId
          const win = current.windows.find((entry) => entry.id === id)
          if (!win) return t('voice.noWindow')
          const app = appById(id)
          const title = app ? appLabel(t, app) : id
          if (command.type === 'window-close') { closeWindow(id); return t('voice.windowClosed', { title }) }
          if (command.type === 'window-minimize') { minimizeWindow(id); return t('voice.windowMinimized', { title }) }
          if (command.type === 'window-restore') {
            if (win.maximized) toggleMaximize(id)
            else if (win.minimized) openWindow(id)
            return t('voice.windowRestored', { title })
          }
          if (!win.maximized) toggleMaximize(id)
          return t('voice.windowMaximized', { title })
        }
        return t('voice.errorProvider')
      }

      const finishVoice = async () => {
        const active = voiceRef.current
        const capture = active.capture
        if (!capture) {
          if (active.phase === 'requesting') active.stopRequested = true
          return
        }
        if (!active.started) { active.stopRequested = true; return }
        if (active.stopping) return
        active.stopping = true
        clearTimeout(active.timer)
        active.timer = null
        const runId = active.runId
        const speechService = active.speech
        const provider = active.provider
        const abort = active.abort
        setVoiceStage('transcribing', t('voice.transcribingWith', { name: provider && provider.name ? provider.name : 'speech-to-text' }))
        try {
          const audio = await capture.stop(active.maxDuration)
          if (runId !== voiceRef.current.runId) return
          if (audio.byteLength > active.maxAudioBytes) throw new VoiceCaptureError('tooLarge')
          const transcript = await speechTranscribe(speechService, {
            audioBase64: voiceAudioBase64(audio),
            providerId: provider.id,
            language: active.language || 'auto',
          }, abort.signal)
          if (runId !== voiceRef.current.runId) return
          const text = transcript && typeof transcript.text === 'string' ? transcript.text.trim() : ''
          if (!text) { setVoiceStage('feedback', t('voice.empty')); return }
          const feedback = handleVoiceTranscript(text)
          if (runId === voiceRef.current.runId) setVoiceStage('feedback', feedback)
        } catch (error) {
          if (runId === voiceRef.current.runId) setVoiceStage('feedback', speechFailureText(error, t))
        } finally {
          if (runId === voiceRef.current.runId) {
            active.capture = null
            active.abort = null
            active.started = false
            active.stopping = false
            active.stopRequested = false
            try { await capture.dispose() } catch (error) { /* ignore */ }
          }
        }
      }

      const startVoice = async () => {
        const active = voiceRef.current
        if (active.phase === 'requesting' || active.phase === 'listening' || active.phase === 'transcribing') return
        active.runId += 1
        const runId = active.runId
        active.started = false
        active.stopping = false
        active.stopRequested = false
        active.capture = null
        active.abort = null
        clearTimeout(active.timer)
        active.timer = null
        setVoiceStage('requesting', t('voice.starting'))
        setVoicePanelOpen(true)
        setVoicePanelMinimized(false)
        setDisplayMode('desktop')
        stopVoiceSpeech('')
        try { void getVoiceSpeaker().unlock().catch(() => undefined) } catch (error) { /* output unlocks on playback */ }
        let speechService = null
        try {
          speechService = typeof getSpeech === 'function' ? getSpeech() : getSpeech
        } catch (error) {
          speechService = null
        }
        if (!speechService || typeof speechService.transcribe !== 'function' || typeof speechService.catalog !== 'function') {
          setVoiceStage('feedback', t('voice.errorUnavailable'))
          return
        }
        active.speech = speechService
        active.abort = new AbortController()
        const capture = new VoiceRecorder((error) => {
          if (active.runId !== runId) return
          active.runId += 1
          active.capture = null
          active.started = false
          active.stopping = false
          clearTimeout(active.timer)
          active.timer = null
          if (active.abort) active.abort.abort()
          setVoiceStage('feedback', speechFailureText(error, t))
        })
        active.capture = capture
        active.started = false
        // Call getUserMedia synchronously in the pointer-down gesture. The
        // speech catalog is fetched in parallel, never before the mic request.
        const capturePromise = capture.start()
        const catalogResultPromise = speechCatalog(speechService).then(
          (value) => ({ value }),
          (error) => ({ error }),
        )
        try {
          await capturePromise
        } catch (error) {
          await capture.dispose().catch(() => undefined)
          if (runId === active.runId) {
            active.capture = null
            active.abort = null
            setVoiceStage('feedback', speechFailureText(error, t))
          }
          return
        }
        if (runId !== active.runId) {
          await capture.dispose().catch(() => undefined)
          return
        }
        const catalogResult = await catalogResultPromise
        if (runId !== active.runId) {
          await capture.dispose().catch(() => undefined)
          return
        }
        if (catalogResult.error) {
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          setVoiceStage('feedback', speechFailureText(catalogResult.error, t))
          return
        }
        const catalog = catalogResult.value
        if (!catalog || !Array.isArray(catalog.providers)) {
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          setVoiceStage('feedback', t('voice.errorCatalog'))
          return
        }
        const selected = catalog.providers.find((provider) => provider && provider.id === (catalog.selection && catalog.selection.providerId)) || null
        let provider = speechProviderCanRecord(selected) ? selected : null
        if (!provider) provider = catalog.providers.find(speechProviderCanRecord) || null
        if (!provider) {
          const signIn = selected && selected.preparation && selected.preparation.phase === 'unavailable'
          active.capture = null
          active.abort = null
          await capture.dispose().catch(() => undefined)
          setVoiceStage('feedback', t(signIn ? 'voice.errorSignIn' : 'voice.errorProvider'))
          return
        }
        active.provider = provider
        active.language = catalog.selection && typeof catalog.selection.language === 'string' ? catalog.selection.language : 'auto'
        active.maxDuration = Math.max(1, Math.min(Number(catalog.maxDurationSeconds) || 120, 120))
        active.maxAudioBytes = Number(catalog.maxAudioBytes) || 4 * 1024 * 1024
        active.started = true
        if (active.stopRequested) {
          void finishVoice()
          return
        }
        setVoiceStage('listening', t('voice.listeningNote'))
        active.timer = setTimeout(() => { if (runId === active.runId) void finishVoice() }, active.maxDuration * 1000)
      }

      const cancelVoice = () => {
        const active = voiceRef.current
        if (active.phase === 'idle' || active.phase === 'feedback') return
        active.runId += 1
        clearTimeout(active.timer)
        active.timer = null
        if (active.abort) active.abort.abort()
        const capture = active.capture
        active.capture = null
        active.abort = null
        active.started = false
        active.stopping = false
        active.stopRequested = false
        if (capture) void capture.dispose().catch(() => undefined)
        setVoiceStage('feedback', t('voice.cancelled'))
      }

      useEffect(() => {
        const interrupted = () => {
          if (voiceRef.current.phase === 'requesting' || voiceRef.current.phase === 'listening' || voiceRef.current.phase === 'transcribing') cancelVoice()
        }
        const visibility = () => { if (document.hidden) interrupted() }
        const escape = (event) => {
          if (event.key === 'Escape' && voiceRef.current.phase !== 'idle' && voiceRef.current.phase !== 'feedback') {
            event.preventDefault()
            cancelVoice()
          }
        }
        window.addEventListener('blur', interrupted)
        document.addEventListener('visibilitychange', visibility)
        document.addEventListener('keydown', escape)
        return () => {
          window.removeEventListener('blur', interrupted)
          document.removeEventListener('visibilitychange', visibility)
          document.removeEventListener('keydown', escape)
          const active = voiceRef.current
          active.runId += 1
          clearTimeout(active.timer)
          if (active.abort) active.abort.abort()
          if (active.capture) void active.capture.dispose().catch(() => undefined)
          ttsSequenceRef.current += 1
          if (ttsAbortRef.current) {
            ttsAbortRef.current.abort()
            ttsAbortRef.current = null
          }
          if (voiceSpeakerRef.current) {
            voiceSpeakerRef.current.dispose()
            voiceSpeakerRef.current = null
          }
          if (voiceAudioRef.current) {
            try {
              voiceAudioRef.current.onended = null
              voiceAudioRef.current.onerror = null
              voiceAudioRef.current.pause()
            } catch (error) { /* ignore */ }
            voiceAudioRef.current = null
          }
        }
      }, [])

      useEffect(() => {
        const handleCommand = () => {
          const command = bridge.takePending()
          if (command && command.type === 'open') openApp(command.appId)
        }
        handleCommand()
        return bridge.subscribe(handleCommand)
      }, [bridge, openApp])

      const addDesktop = useCallback(() => {
        setDesktops((prev) => {
          if (prev.length >= maxDesktops) return prev
          const id = 'desktop-' + nextDesktopIdRef.current
          nextDesktopIdRef.current += 1
          return prev.concat([id])
        })
      }, [maxDesktops])

      const removeDesktop = useCallback((id) => {
        setDesktops((prev) => {
          if (prev.length <= 1) return prev
          if (windows.some((win) => win.desktopId === id)) return prev
          const next = prev.filter((desktopId) => desktopId !== id)
          if (activeDesktopId === id) setActiveDesktopId(next[0])
          return next
        })
      }, [windows, activeDesktopId])

      useEffect(() => {
        const move = (event) => {
          const drag = dragRef.current
          if (!drag) return
          const stage = stageRef.current
          const stageW = stage && stage.clientWidth ? stage.clientWidth : 980
          const stageH = stage && stage.clientHeight ? stage.clientHeight : 620
          const x = Math.max(0, Math.min(stageW - 140, event.clientX - drag.offsetX))
          const y = Math.max(0, Math.min(stageH - 52, event.clientY - drag.offsetY))
          setWindows((prev) => prev.map((win) => win.id === drag.id ? Object.assign({}, win, { x, y }) : win))
        }
        const end = () => {
          if (!dragRef.current) return
          dragRef.current = null
          try { document.body.style.userSelect = '' } catch (error) { /* ignore */ }
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
        return () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
        }
      }, [])

      const onHeadPointerDown = useCallback((event, win) => {
        if (win.maximized || event.button !== 0) return
        if (event.target && typeof event.target.closest === 'function' && event.target.closest('button')) return
        focusWindow(win.id)
        dragRef.current = { id: win.id, offsetX: event.clientX - win.x, offsetY: event.clientY - win.y }
        try { document.body.style.userSelect = 'none' } catch (error) { /* ignore */ }
      }, [focusWindow])

      const onHeadPointerMove = useCallback((event) => {
        const drag = dragRef.current
        if (!drag) return
        const stage = stageRef.current
        const stageW = stage && stage.clientWidth ? stage.clientWidth : 980
        const stageH = stage && stage.clientHeight ? stage.clientHeight : 620
        const x = Math.max(0, Math.min(stageW - 140, event.clientX - drag.offsetX))
        const y = Math.max(0, Math.min(stageH - 52, event.clientY - drag.offsetY))
        setWindows((prev) => prev.map((win) => win.id === drag.id ? Object.assign({}, win, { x, y }) : win))
      }, [])

      const onHeadPointerEnd = useCallback((event) => {
        if (!dragRef.current) return
        if (event.currentTarget && typeof event.currentTarget.releasePointerCapture === 'function') {
          try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (error) { /* pointer capture is best-effort */ }
        }
        dragRef.current = null
      }, [])

      const renderWindowContent = (id) => {
        // Open Chat is the side overlay in the stage, not a window: the window
        // map only ever renders Browser, Canvas and the content apps.
        if (id === 'chat-browser') return h(ChatBrowserApp, { t, sessions, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession })
        if (id === 'chat-canvas') return h(ChatCanvasApp, { t, sessions, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession })
        if (id === 'project-manager') return h(ProjectManagerApp, { t })
        if (id === 'container') {
          const rows = readSessionRows(sessions, chatScope)
          const mainId = chatScope && typeof chatScope === 'object' && typeof chatScope.mainSessionId === 'string' ? chatScope.mainSessionId : ''
          const primary = (mainId && rows.find((row) => row.id === mainId)) || rows[0] || null
          return h(ContainerApp, {
            t,
            sessionId: primary ? primary.id : '',
            workspaceId: (primary && primary.workspaceId) || (chatScope && typeof chatScope === 'object' && chatScope.workspaceId ? chatScope.workspaceId : ''),
            cwd: primary ? primary.cwd : '',
            openApp,
          })
        }
        if (id === 'video-reviewer') return h(VideoReviewerApp, { t })
        if (id === 'platform-accounts') return h(PlatformAccountsApp, { t, onAccountUpdated: handleProfileUpdated })
        if (id === 'profile') {
          if (ownerDemo) {
            return h('div', { className: 'aiosn-profile-app' },
              h('div', { className: 'aiosn-app-head' },
                h('div', null,
                  h('h2', { className: 'aiosn-app-title' }, t('app.profile.title')),
                  h('p', { className: 'aiosn-app-note' }, 'Host owner desktop'),
                ),
              ),
              h('section', { className: 'aiosn-insight-card aiosn-profile-card' },
                h('p', null, 'Signed in as the host owner (Jason) with access to the host DSH workspace and conversations.'),
                h('p', { className: 'aiosn-note' }, 'Local profile accounts are stored separately on this host.'),
              ),
            )
          }
          return h(ProfileApp, { t, account: activeProfile, onAccountUpdated: handleProfileUpdated, onRequireFrontDoor: requireFrontDoor, onOpenWebProfile: openWebProfile, onReturnDesktopProfile: returnToDesktopProfile, webSurface })
        }
        if (id === 'memory') return h(MemoryApp, { t })
        if (id === 'watchdog') return h(WatchdogApp, { t, openApp })
        if (id === 'api') return h(ApiSpecsApp, { t, design, registeredCount: registeredApps.length })
        if (id === 'design') return h(DesignApp, { t, design, onChange: setDesign })
        if (id === 'deliverables') return h(DeliverablesApp, { t })
        if (id === 'actions') return h(NativeActionsApp, { t, native, design })
        const registered = registeredApps.find((app) => app.id === id)
        if (registered && registered.launch && registered.launch.kind === 'window') {
          return h(RegisteredAppHost, {
            app: registered,
            t,
            design,
            close: () => closeWindow(id),
            openApp,
            openPanel: native.selectPanel,
          })
        }
        return null
      }

      const renderWindowBody = (win, title) => {
        const content = renderWindowContent(win.id)
        if (!windowUsesContentChatSplit(win.id)) {
          // Watchdog is content-first: no embedded chat pane and no chat split
          // by default. Its content still needs the scrolling pane inside the
          // full-bleed window body; the shell footer's Chat launcher is the
          // chat entry point (Open Chat overlay), so Watchdog can fill the
          // stage (full screen) when that overlay is closed.
          if (win.id === 'watchdog') {
            return h('div', { className: 'aiosn-split-app is-content-only', 'data-aiosn-content-only': win.id },
              h('section', { className: 'aiosn-companion-pane aiosn-content-pane', 'aria-label': title },
                h('div', { className: 'aiosn-content-scroll' }, content),
              ),
            )
          }
          return content
        }
        // Every content-split window frames its app with a ChatSurface + its
        // own ChatComposer. Registered apps that pin a game chat (boundChatForApp)
        // get a fixed scoped session + label; otherwise the shared host/profile
        // chat scope applies.
        const registered = registeredApps.find((app) => app.id === win.id)
        const gameChat = registered ? boundChatForApp(registered, sessions) : null
        return h('div', { className: 'aiosn-split-app is-content-split', 'data-aiosn-content-split': win.id },
          h(ChatSurface, {
            key: 'window-chat-' + win.id + '-' + (gameChat ? gameChat.sessionId : 'scope'),
            t, sessions, variant: 'split', surfaceKey: 'window:' + win.id,
            pinnedSessionId: gameChat ? gameChat.sessionId : '',
            pinnedSessionLabel: gameChat ? gameChat.label : '',
            sessionScope: gameChat ? gameChat.scope : chatScope,
            onNewSession: gameChat ? undefined : (ownerDemo ? undefined : startProfileSession),
          }),
          h('section', { className: 'aiosn-companion-pane aiosn-content-pane', 'aria-label': title },
            h('div', { className: 'aiosn-content-scroll' }, content),
          ),
        )
      }

      const voiceBusy = voicePhase === 'requesting' || voicePhase === 'listening' || voicePhase === 'transcribing'
      const voiceOrbTitle = voicePhase === 'requesting' ? t('voice.starting')
        : voicePhase === 'listening' ? t('home.statusListening')
          : voicePhase === 'transcribing' ? t('voice.transcribingShort')
            : voiceSpeaking ? t('voice.speakingShort') : t('home.statusReady')
      const voiceOrbNote = voiceMessage || ''
      const activeAppWindow = displayMode === 'desktop'
        ? windows.find((win) => (win.desktopId || desktops[0]) === activeDesktopId && !win.minimized) || null
        : null
      const voicePanelVisible = voicePanelOpen && !voicePanelMinimized && displayMode === 'desktop'
      const voicePanelMinimizedVisible = voicePanelOpen && voicePanelMinimized && displayMode === 'desktop'
      // Open Chat side overlay: only exists on the developer desktop stage
      // (Player Mode is game-first). When it is docked left while the Voice chat
      // panel is open (also left), it stacks beside the voice panel instead of
      // covering it; the content insets are derived in CSS from the root data
      // attributes + the --aiosn-voice-w / --aiosn-chat-overlay-w variables.
      const chatOverlayVisible = chatOverlayOpen && workMode === 'developer'
      const chatOverlayStacked = chatOverlayVisible && chatOverlaySide === 'left' && voicePanelVisible
      const profileInitial = activeProfile ? ((activeProfile.firstName || activeProfile.lastName || 'A').slice(0, 1).toUpperCase()) : 'G'
      const profileDisplayName = activeProfile ? ((((activeProfile.firstName || '') + ' ' + (activeProfile.lastName || '')).trim()) || t('profile.admin')) : t('footer.userName')
      const profilePlanLabel = activeProfile && activeProfile.plan === 'paid' ? t('profile.planPaid') : t('profile.planFree')
      const profileRoleLabel = activeProfile && activeProfile.role !== 'admin' ? t('profile.user') : t('profile.admin')
      const profileRoleLine = t('profile.rolePlan', { role: profileRoleLabel, plan: profilePlanLabel })

      const rootStyle = Object.assign({}, aiosTokens, { colorScheme: design.mode })
      return h('div', {
        className: 'aiosn-root',
        ref: rootRef,
        'data-testid': 'aios-desktop-native',
        'data-aiosn-style': design.styleSheet,
        'data-aiosn-mode': design.mode,
        'data-aiosn-preset': design.presetId,
        'data-aiosn-verbosity': verbosityMode(design.verbosity),
        'data-aiosn-motion': design.ambientMotion ? 'true' : 'false',
        'data-aiosn-workmode': workMode,
        'data-aiosn-sidecar': sidecar ? 'true' : 'false',
        'data-aiosn-voice-panel': voicePanelVisible ? 'open' : voicePanelOpen && displayMode === 'desktop' ? 'minimized' : 'closed',
        'data-aiosn-chat-overlay': chatOverlayVisible ? chatOverlaySide : 'closed',
        'data-aiosn-chat-overlay-stacked': chatOverlayStacked ? 'true' : 'false',
        'data-aiosn-app': workMode === 'player' ? (playerApp ? playerApp.id : 'none') : activeAppWindow ? activeAppWindow.id : 'none',
        'data-aiosn-surface': webSurface ? 'web' : 'desktop',
        style: rootStyle,
      },
        h('style', null, CSS),
        workMode === 'player'
          ? h('header', { className: 'aiosn-topbar aiosn-player-topbar', 'data-testid': 'aios-player-topbar', ref: playerTopbarRef },
            h('div', { className: 'aiosn-player-left' },
              h('button', {
                type: 'button', className: 'aiosn-player-title', 'data-testid': 'aios-player-title',
                title: playerApp ? playerApp.title : t('title'),
                onClick: () => { changePlayerView('play'); closePlayerMenus() },
              },
                h('span', { className: 'aiosn-player-title-mark', 'aria-hidden': true }, '⚡'),
                h('span', null, playerApp ? playerApp.title : t('title')),
              ),
              playerApp && h('div', { className: 'aiosn-player-menu-wrap' },
                h('button', {
                  type: 'button', className: 'aiosn-player-user', 'data-testid': 'aios-player-user-menu',
                  'aria-haspopup': 'menu', 'aria-expanded': playerUserMenuOpen ? 'true' : 'false',
                  'aria-label': t('player.userMenu'), title: t('player.userMenu'),
                  onClick: () => { setPlayerUserMenuOpen((open) => !open); setPlayerShareOpen(false); setPlayerMoreOpen(false) },
                },
                  h('span', { className: 'aiosn-player-avatar', 'aria-hidden': true }, profileInitial),
                  h('span', { className: 'aiosn-player-user-name' }, activePlayerUserName),
                  h('span', { className: 'aiosn-player-caret', 'aria-hidden': true }, '▾'),
                ),
                playerUserMenuOpen && h('div', { className: 'aiosn-player-popover is-left', role: 'menu', 'aria-label': t('player.userMenu'), 'data-testid': 'aios-player-user-popover' },
                  h('div', { className: 'aiosn-player-menu-head' },
                    h('strong', null, profileDisplayName),
                    h('span', null, profileRoleLine),
                  ),
                  h('div', { className: 'aiosn-player-menu-label' }, t('player.users')),
                  desktops.map((desktopId, index) => h('button', {
                    key: desktopId, type: 'button', role: 'menuitemradio',
                    'aria-checked': desktopId === activeDesktopId ? 'true' : 'false',
                    className: 'aiosn-player-menu-item' + (desktopId === activeDesktopId ? ' is-selected' : ''),
                    'data-testid': 'aios-player-user-' + desktopId,
                    onClick: () => { setActiveDesktopId(desktopId); setPlayerUserMenuOpen(false) },
                  },
                    h('span', { className: 'aiosn-player-avatar', 'aria-hidden': true }, String(index + 1)),
                    h('span', { className: 'aiosn-player-menu-copy' },
                      h('strong', null, desktopLabelFor(t, activeProfile, index, desktopId)),
                      h('small', null, desktopId === activeDesktopId ? t('player.currentUser') : t('player.switchUser')),
                    ),
                    desktopId === activeDesktopId && h('span', { className: 'aiosn-player-menu-check', 'aria-hidden': true }, '✓'),
                  )),
                  h('button', {
                    type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item',
                    'data-testid': 'aios-player-user-add',
                    disabled: desktops.length >= maxDesktops,
                    title: desktops.length >= maxDesktops ? (maxDesktops <= 1 ? t('desktops.freeMax') : t('desktops.max')) : t('player.addUserHint'),
                    onClick: () => { addDesktop(); setPlayerUserMenuOpen(false) },
                  },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, '＋'),
                    h('span', { className: 'aiosn-player-menu-copy' },
                      h('strong', null, t('player.addUser')),
                      h('small', null, maxDesktops <= 1 ? t('desktops.freeMax') : t('player.addUserHint')),
                    ),
                  ),
                  h('div', { className: 'aiosn-player-menu-sep', 'aria-hidden': true }),
                  h('button', {
                    type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item',
                    'data-testid': 'aios-player-profile',
                    onClick: () => { closePlayerMenus(); switchWorkMode('developer'); openWindow('profile') },
                  },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, h(AppGlyph, { kind: 'profile', size: 15 })),
                    h('span', { className: 'aiosn-player-menu-copy' },
                      h('strong', null, t('player.profile')),
                      h('small', null, t('player.profileHint')),
                    ),
                  ),
                ),
              ),
            ),
            h('div', { className: 'aiosn-player-modes', role: 'tablist', 'aria-label': t('player.modesAria') },
              [['play', t('player.play')], ['shop', t('player.shop')], ['learn', t('player.learn')], ['build', t('player.build')]].map((mode) => h('button', {
                key: mode[0], type: 'button', role: 'tab',
                'aria-selected': playerView === mode[0] ? 'true' : 'false',
                className: 'aiosn-player-mode' + (playerView === mode[0] ? ' is-active' : ''),
                'data-testid': 'aios-player-mode-' + mode[0],
                onClick: () => { changePlayerView(mode[0]); closePlayerMenus() },
              }, mode[1])),
            ),
            h('div', { className: 'aiosn-player-right' },
              sidecar && h('button', {
                type: 'button', className: 'aiosn-player-more', title: t('sidecar.expandHint'), 'aria-label': t('sidecar.expandHint'),
                'data-testid': 'aios-sidecar-expand', onClick: onExpand,
              }, '⤢'),
              playerApp && h('button', {
                type: 'button', className: 'aiosn-player-tool', 'data-testid': 'aios-player-chat-toggle',
                'aria-pressed': playerChatOpen ? 'true' : 'false', 'aria-label': t('player.chatAria'), title: t('player.chatAria'),
                onClick: () => { setPlayerChatOpen((open) => !open); setPlayerUserMenuOpen(false); setPlayerShareOpen(false); setPlayerMoreOpen(false) },
              },
                h(AppGlyph, { kind: 'chat', size: 16 }),
                h('span', { className: 'aiosn-player-tool-text' }, t('player.chat')),
              ),
              playerApp && h('div', { className: 'aiosn-player-menu-wrap' },
                h('button', {
                  type: 'button', className: 'aiosn-player-share', 'data-testid': 'aios-player-share',
                  'aria-haspopup': 'menu', 'aria-expanded': playerShareOpen ? 'true' : 'false',
                  'aria-label': t('player.shareAria'), title: t('player.shareAria'),
                  onClick: () => {
                    setPlayerShareOpen((open) => !open)
                    setPlayerUserMenuOpen(false); setPlayerMoreOpen(false)
                    setPlayerShareStatus({ text: '', tone: '' })
                  },
                },
                  h(AppGlyph, { kind: 'share', size: 15 }),
                  h('span', { className: 'aiosn-player-share-label' }, t('player.share')),
                  h('span', { className: 'aiosn-player-caret', 'aria-hidden': true }, '▾'),
                ),
                playerShareOpen && h('div', { className: 'aiosn-player-popover is-right', role: 'menu', 'aria-label': t('player.shareAria'), 'data-testid': 'aios-player-share-popover' },
                  h('div', { className: 'aiosn-player-menu-label' }, t('player.share')),
                  h('button', { type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item', 'data-testid': 'aios-player-share-game', onClick: () => { void shareGame() } },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, h(AppGlyph, { kind: 'app', size: 15 })),
                    h('span', { className: 'aiosn-player-menu-copy' }, h('strong', null, t('player.shareGame')), h('small', null, t('player.shareGameHint'))),
                  ),
                  h('button', {
                    type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item', 'data-testid': 'aios-player-share-score',
                    disabled: !playerBestRun,
                    onClick: () => { void shareHighScore() },
                  },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, h(AppGlyph, { kind: 'lab', size: 15 })),
                    h('span', { className: 'aiosn-player-menu-copy' },
                      h('strong', null, t('player.shareScore')),
                      h('small', null, playerBestRun
                        ? ((playerBestRun.name || 'COURIER') + ' · $' + Number(playerBestRun.cash || 0).toLocaleString('en-US') + ' · ' + (playerBestRun.signs || 0) + ' signs')
                        : t('player.shareScoreEmpty')),
                    ),
                  ),
                  h('div', { className: 'aiosn-player-menu-status' + (playerShareStatus.tone === 'error' ? ' is-error' : ''), role: 'status', 'aria-live': 'polite', 'data-testid': 'aios-player-share-status' }, playerShareStatus.text || ''),
                ),
              ),
              playerApp && h('div', { className: 'aiosn-player-menu-wrap' },
                h('button', {
                  type: 'button', className: 'aiosn-player-more', 'data-testid': 'aios-player-more',
                  'aria-haspopup': 'menu', 'aria-expanded': playerMoreOpen ? 'true' : 'false',
                  title: t('player.more'), 'aria-label': t('player.more'),
                  onClick: () => { setPlayerMoreOpen((open) => !open); setPlayerUserMenuOpen(false); setPlayerShareOpen(false) },
                }, '⋯'),
                playerMoreOpen && h('div', { className: 'aiosn-player-popover is-right', role: 'menu', 'aria-label': t('player.more'), 'data-testid': 'aios-player-more-popover' },
                  h('button', { type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item', 'data-testid': 'aios-player-developer-mode', onClick: () => { closePlayerMenus(); switchWorkMode('developer') } },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, h(AppGlyph, { kind: 'desktop', size: 15 })),
                    h('span', { className: 'aiosn-player-menu-copy' }, h('strong', null, t('player.moreDeveloper')), h('small', null, t('player.moreDeveloperHint'))),
                  ),
                  h('button', { type: 'button', role: 'menuitem', className: 'aiosn-player-menu-item', 'data-testid': 'aios-player-close-menu', onClick: () => { closePlayerMenus(); closePlayer() } },
                    h('span', { className: 'aiosn-player-menu-glyph', 'aria-hidden': true }, '×'),
                    h('span', { className: 'aiosn-player-menu-copy' }, h('strong', null, t('workmode.close')), h('small', null, t('player.closeHint', { title: playerApp.title }))),
                  ),
                ),
              ),
              playerApp && h('button', {
                type: 'button', className: 'aiosn-player-tool aiosn-player-closeicon aiosn-player-close', 'data-testid': 'aios-player-close',
                'aria-label': t('workmode.closeGame', { title: playerApp.title }), title: t('workmode.closeGame', { title: playerApp.title }),
                onClick: closePlayer,
              }, h('span', { 'aria-hidden': true }, '×')),
            ),
          )
          : h('header', { className: 'aiosn-topbar' },
            h('div', { className: 'aiosn-brand' },
              h('span', { className: 'aiosn-brand-mark', role: 'img', 'aria-label': t('title'), title: t('title') }, h(DesktopNavIcon, { size: 19 })),
              h('button', {
                type: 'button', className: 'aiosn-top-icon',
                'aria-label': t('dock.aria'), 'aria-pressed': appsDockVisible ? 'true' : 'false',
                title: appsDockVisible ? t('dock.hide') : t('dock.show'),
                onClick: () => setAppsDockVisible((visible) => !visible),
              }, appsDockVisible ? '◧' : '◨'),
            ),
            h('div', { className: 'aiosn-topbar-right' },
              sidecar && h('button', {
                type: 'button', className: 'aiosn-workmode-btn aiosn-sidecar-expand',
                title: t('sidecar.expandHint'), 'aria-label': t('sidecar.expandHint'),
                'data-testid': 'aios-sidecar-expand', onClick: onExpand,
              }, h('span', { 'aria-hidden': true }, '⤢'), h('span', null, t('sidecar.expand'))),
              h('div', { className: 'aiosn-workmode-switch', role: 'group', 'aria-label': t('workmode.aria') },
                h('button', {
                  type: 'button', className: 'aiosn-workmode-btn' + (workMode === 'developer' ? ' is-selected' : ''),
                  'aria-pressed': workMode === 'developer' ? 'true' : 'false',
                  title: t('workmode.developerHint'), 'data-testid': 'aios-workmode-developer',
                  onClick: () => switchWorkMode('developer'),
                }, t('workmode.developer')),
                h('button', {
                  type: 'button', className: 'aiosn-workmode-btn' + (workMode === 'player' ? ' is-selected' : ''),
                  'aria-pressed': workMode === 'player' ? 'true' : 'false',
                  title: t('workmode.playerHint'), 'data-testid': 'aios-workmode-player',
                  onClick: () => switchWorkMode('player'),
                }, t('workmode.player')),
              ),
              h('div', { className: 'aiosn-display-switch', role: 'group', 'aria-label': t('display.aria') },
                [['desktop', 'display.desktop', 'desktop'], ['desktops', 'display.desktops', 'windows']].concat(webSurface ? [] : [['agents', 'display.agents', 'chat']]).map((mode) => h('button', {
                  key: mode[0], type: 'button',
                  className: 'aiosn-display-btn is-icon' + (displayMode === mode[0] ? ' is-selected' : ''),
                  'aria-label': t(mode[1]), title: t(mode[1]),
                  'aria-pressed': displayMode === mode[0] ? 'true' : 'false',
                  onClick: () => setDisplayMode(mode[0]),
                }, h(AppGlyph, { kind: mode[2], size: 16 }))),
              ),
            ),
          ),
        workspaceError && activeProfile && activeProfile.onboardedAt && h('div', { className: 'aiosn-status is-error', role: 'alert', style: { margin: '0 24px' } }, t('chat.profileWorkspaceFailed', { message: workspaceError })),
        webSurface && h('div', { className: 'aiosn-web-surface-banner', role: 'status' },
          h('div', null,
            h('strong', null, t('platformAccounts.webSurface')),
            h('span', null, ' · ' + t('platformAccounts.webSurfaceNote')),
          ),
          h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: returnToDesktopProfile }, t('platformAccounts.returnDesktop')),
        ),
        workMode === 'developer' && displayMode === 'desktop' && h('div', { className: 'aiosn-vdesk-bar', role: 'tablist', 'aria-label': t('vdesk.aria') },
          desktops.map((desktopId, index) => {
            const desktopName = desktopLabelFor(t, activeProfile, index, desktopId)
            return h('button', {
              key: desktopId, type: 'button', role: 'tab',
              'aria-selected': desktopId === activeDesktopId ? 'true' : 'false',
              className: 'aiosn-vdesk-tab' + (desktopId === activeDesktopId ? ' is-active' : ''),
              'aria-label': desktopName,
              title: desktopName,
              onClick: () => setActiveDesktopId(desktopId),
            }, desktopName)
          }),
          h('button', {
            type: 'button', className: 'aiosn-vdesk-tab',
            disabled: desktops.length >= maxDesktops,
            title: desktops.length >= maxDesktops ? (maxDesktops <= 1 ? t('desktops.freeMax') : t('desktops.max')) : t('desktops.add'),
            'aria-label': desktops.length >= maxDesktops ? (maxDesktops <= 1 ? t('desktops.freeMax') : t('desktops.max')) : t('desktops.add'),
            onClick: addDesktop,
          }, '+'),
        ),
        workMode === 'player' ? h('div', { className: 'aiosn-stage aiosn-player-stage', ref: stageRef, 'data-testid': 'aios-player-stage', role: 'region', 'aria-label': t('workmode.playerStageAria') },
          playerApp ? h('div', { className: 'aiosn-player-surface' + (playerView === 'learn' || playerView === 'build' ? ' is-learning' : '') + (playerChatOpen ? ' is-chat-open' : '') },
            h('section', { className: 'aiosn-player-game', 'aria-label': playerApp.title, 'data-testid': 'aios-player-game' },
              h(RegisteredAppHost, { app: playerApp, t, design, close: () => {}, openApp, openPanel: native.selectPanel, fill: true, playerView, onPlayerViewChange: changePlayerView }),
            ),
            playerChatOpen && h('div', { className: 'aiosn-player-chat', 'data-testid': 'aios-player-chat', role: 'complementary', 'aria-label': playerChatLabel },
                  h('div', { className: 'aiosn-player-chat-head' },
                    h('span', { className: 'aiosn-player-chat-title' },
                      h('span', { className: 'aiosn-player-chat-dot', 'aria-hidden': true }),
                      playerChatLabel,
                    ),
                    h('button', {
                      type: 'button', className: 'aiosn-player-chat-hide',
                      'aria-label': t('workmode.hideChatHint'), title: t('workmode.hideChatHint'),
                      'data-testid': 'aios-player-chat-hide', onClick: () => setPlayerChatOpen(false),
                    }, h('span', { 'aria-hidden': true }, '×')),
                  ),
                  h('div', { className: 'aiosn-player-chat-body' },
                    playerChatId
                      ? h(ChatSurface, {
                          key: 'player-chat-' + playerChatId,
                          t, sessions, variant: 'player', speech: getSpeech,
                          pinnedSessionId: playerChatId,
                          pinnedSessionLabel: playerChatLabel,
                          sessionScope: { ids: [playerChatId], ready: true },
                          onNewSession: undefined,
                        })
                      : h('div', { className: 'aiosn-player-chat-wait', role: 'status', 'data-testid': 'aios-player-chat-pending' },
                          playerChatError
                            ? h(React.Fragment, null,
                                h('strong', null, t('workmode.playerChatError', { message: playerChatError })),
                                h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => ensurePlayerChat(playerApp.id) }, t('workmode.playerChatRetry')),
                              )
                            : h(React.Fragment, null,
                                h('span', { className: 'aiosn-player-chat-spinner', 'aria-hidden': true }),
                                h('span', null, t('workmode.playerChatPending')),
                              ),
                        ),
                  ),
                ),
          ) : h('div', { className: 'aiosn-player-empty' },
            h('h2', null, t('workmode.noGame')),
            h('p', null, t('workmode.noGameHint')),
            h('div', { className: 'aiosn-workmode-switch' },
              h('button', { type: 'button', className: 'aiosn-workmode-btn is-selected', onClick: () => switchWorkMode('developer') }, t('workmode.developer')),
            ),
          )
        ) : h('div', { className: 'aiosn-stage', ref: stageRef },
          voicePanelVisible && h('aside', {
            key: 'voice-panel',
            className: 'aiosn-voice-panel', role: 'complementary', 'aria-label': t('voice.panelAria'),
          },
            h('div', { className: 'aiosn-voice-panel-body' },
              h(ChatSurface, {
                t, sessions, variant: 'compact', voicePrompt, sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession,
                onVoicePromptConsumed: consumeVoicePrompt,
                onAssistantReply: speakVoiceText,
                voiceActive: voiceBusy || voiceSpeaking,
                voiceMuted, onToggleMute: toggleVoiceMute,
                windowControls: h(React.Fragment, null,
                  h('button', {
                    type: 'button', className: 'aiosn-winbtn',
                    'aria-label': t('voice.minimizeAria'), title: t('voice.minimizeAria'),
                    onClick: () => setVoicePanelMinimized(true),
                  }, h(WinGlyph, { kind: 'minimize' })),
                  h('button', {
                    type: 'button', className: 'aiosn-winbtn',
                    'aria-label': t('voice.panelClose'), title: t('voice.panelClose'),
                    onClick: () => { stopVoiceSpeech(''); setVoicePanelOpen(false); setVoicePanelMinimized(false); setVoicePrompt(null) },
                  }, h(WinGlyph, { kind: 'close' })),
                ),
              }),
            ),
          ),
          voicePanelMinimizedVisible && h('button', {
            key: 'voice-restore',
            type: 'button', className: 'aiosn-voice-restore',
            'aria-label': t('voice.restoreAria'), title: t('voice.restoreAria'),
            onClick: () => setVoicePanelMinimized(false),
          }, h(AppGlyph, { kind: 'chat', size: 20 })),
          // Open Chat: the full-height side overlay docked inside the stage above
          // the footer. It is the Open Chat window's successor: brand header with
          // OpenChatIcon + title + the five view pills + dock-side toggle + close,
          // and the reusable ChatSurface (transcript + ChatComposer pinned at the
          // bottom in the Chat view; Trajectory / Statistics / Reasoning /
          // Container panels in the other views).
          chatOverlayVisible && h(OpenChatOverlay, {
            key: 'chat-overlay',
            t, sessions, getConversation: conversation, onOpenApp: openApp,
            sessionScope: chatScope, onNewSession: ownerDemo ? undefined : startProfileSession,
            view: openChatView, onViewChange: setOpenChatView,
            sessionId: openChatSessionId, onSessionChange: setOpenChatSessionId,
            side: chatOverlaySide, onToggleSide: toggleChatOverlaySide, onClose: closeChatOverlay,
            // Hold-to-speak mic on the overlay composer keeps the existing Voice
            // chat path: startVoice/finishVoice/cancelVoice → handleVoiceTranscript
            // → Voice side panel + VOICE_MODE_PREFIX + spoken replies.
            micControls: {
              active: voiceBusy,
              onDown: (event) => {
                event.preventDefault()
                chatMicPressRef.current = true
                try { event.currentTarget.setPointerCapture(event.pointerId) } catch (error) { /* best effort */ }
                void startVoice()
              },
              onUp: (event) => {
                chatMicPressRef.current = false
                try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (error) { /* best effort */ }
                void finishVoice()
              },
              onCancel: () => { chatMicPressRef.current = false; cancelVoice() },
              // A lost capture while the hold is still pressed (not a normal
              // pointer-up) cancels capture; pointer-up already cleared the flag,
              // so its asynchronous lostpointercapture is a no-op.
              onLost: () => {
                if (!chatMicPressRef.current) return
                chatMicPressRef.current = false
                cancelVoice()
              },
            },
          }),
          displayMode === 'desktop' ? h(React.Fragment, { key: 'desktop-content' },
          appsDockVisible && h('nav', { className: 'aiosn-icons', 'aria-label': t('desktopAria') },
            homeApps.map((app) => {
              const title = appLabel(t, app)
              return h('button', {
                key: app.id, type: 'button', className: 'aiosn-icon',
                title: appHint(t, app),
                'aria-label': /^Open\s/.test(title) ? title : t('iconOpen', { title }),
                onClick: () => openApp(app.id),
              },
                h('span', { className: 'aiosn-icon-tile' + (app.icon ? ' is-custom' : '') + ' aiosn-tone-' + app.tone },
                  app.icon ? h(app.icon, { size: 54 }) : h(AppGlyph, { kind: app.glyph, size: 26 }),
                ),
                h('span', { className: 'aiosn-icon-label' }, title),
              )
            }),
          ),
          h('section', { className: 'aiosn-orb-home', 'aria-label': t('home.orbLabel') },
            h('div', { className: 'aiosn-orb' + (voiceBusy || voiceSpeaking ? ' is-listening' : ''), 'aria-hidden': true },
              h('span', { className: 'aiosn-orb-ring is-one' }),
              h('span', { className: 'aiosn-orb-ring is-two' }),
              h('span', { className: 'aiosn-orb-core' }, h(AppGlyph, { kind: 'chat', size: 30 })),
            ),
            h('h1', { className: 'aiosn-orb-title' }, voiceOrbTitle),
            h('p', { className: 'aiosn-orb-note', role: 'status', 'aria-live': 'polite' }, voiceOrbNote),
          ),
          h('div', { className: 'aiosn-windows', role: 'region', 'aria-label': t('windowsAria') },
            windows.filter((win) => (win.desktopId || desktops[0]) === activeDesktopId).map((win) => {
              const app = appById(win.id)
              if (!app) return null
              const title = appLabel(t, app)
              const classes = 'aiosn-window' + (win.maximized ? ' is-maximized' : '') + (win.minimized ? ' is-minimized' : '')
              return h('section', {
                key: win.id, className: classes, 'aria-label': title,
                onPointerDown: () => focusWindow(win.id),
                style: {
                  zIndex: win.z,
                  left: win.x + 'px', top: win.y + 'px',
                  width: win.w + 'px', height: win.h + 'px',
                },
              },
                h('div', {
                  className: 'aiosn-window-head',
                  onPointerDown: (event) => onHeadPointerDown(event, win),
                  onPointerMove: onHeadPointerMove,
                  onPointerUp: onHeadPointerEnd,
                  onPointerCancel: onHeadPointerEnd,
                },
                  h('div', { className: 'aiosn-window-title' },
                    h('span', { className: 'aiosn-window-title-icon' },
                      app.icon ? h(app.icon, { size: 24 }) : h(AppGlyph, { kind: app.glyph, size: 16 }),
                    ),
                    h('span', null, title),
                  ),
                  h('div', { className: 'aiosn-window-controls' },
                    h('button', {
                      type: 'button', className: 'aiosn-winbtn',
                      'aria-label': t('minimizeWindow', { title }), title: t('minimizeWindow', { title }),
                      onPointerDown: (event) => event.stopPropagation(),
                      onClick: (event) => { event.stopPropagation(); minimizeWindow(win.id) },
                    }, h(WinGlyph, { kind: 'minimize' })),
                    h('button', {
                      type: 'button', className: 'aiosn-winbtn',
                      'aria-label': t('closeWindow', { title }), title: t('closeWindow', { title }),
                      onPointerDown: (event) => event.stopPropagation(),
                      onClick: (event) => { event.stopPropagation(); closeWindow(win.id) },
                    }, h(WinGlyph, { kind: 'close' })),
                  ),
                ),
                h('div', { className: 'aiosn-window-body is-full-bleed' }, renderWindowBody(win, title)),
              )
            }),
          ),
          ) : displayMode === 'desktops' ? h('div', { key: 'overview-desktops', className: 'aiosn-overview' },
            h('div', { className: 'aiosn-overview-head' },
              h('div', null,
                h('h2', { className: 'aiosn-overview-title' }, t('desktops.heading')),
                h('p', { className: 'aiosn-overview-note' }, maxDesktops <= 1 ? t('desktops.freeNote') : t('desktops.note')),
              ),
              h('button', {
                type: 'button', className: 'aiosn-primary-btn', disabled: desktops.length >= maxDesktops, onClick: addDesktop,
                title: desktops.length >= maxDesktops ? (maxDesktops <= 1 ? t('desktops.freeMax') : t('desktops.max')) : t('desktops.add'),
              }, '+ ' + t('desktops.add')),
            ),
            h('div', { className: 'aiosn-desktop-grid' },
              desktops.map((desktopId, index) => {
                const desktopWindows = windows.filter((win) => (win.desktopId || desktops[0]) === desktopId)
                const name = desktopLabelFor(t, activeProfile, index, desktopId)
                const active = desktopId === activeDesktopId
                return h('article', { key: desktopId, className: 'aiosn-desktop-card' + (active ? ' is-active' : '') },
                  h('div', { className: 'aiosn-desktop-card-head' },
                    h('span', { className: 'aiosn-desktop-card-name' }, name),
                    active && h('span', { className: 'aiosn-tag' }, t('desktops.active')),
                  ),
                  h('div', { className: 'aiosn-desktop-card-meta' }, t('desktops.windowCount', { count: String(desktopWindows.length) })),
                  desktopWindows.length === 0
                    ? h('div', { className: 'aiosn-desktop-card-meta' }, t('desktops.empty'))
                    : h('div', { className: 'aiosn-desktop-chip-row' },
                      desktopWindows.map((win) => {
                        const app = appById(win.id)
                        return app && h('span', { key: win.id, className: 'aiosn-desktop-chip' }, appLabel(t, app))
                      }),
                    ),
                  h('div', { className: 'aiosn-inline-actions' },
                    h('button', { type: 'button', className: 'aiosn-primary-btn', onClick: () => { setActiveDesktopId(desktopId); setDisplayMode('desktop') } }, t('desktops.open', { name })),
                    desktops.length > 1 && h('button', {
                      type: 'button', className: 'aiosn-secondary-btn',
                      disabled: desktopWindows.length > 0,
                      title: desktopWindows.length > 0 ? t('desktops.removeHint') : t('desktops.remove', { name }),
                      onClick: () => removeDesktop(desktopId),
                    }, t('desktops.remove', { name })),
                  ),
                )
              }),
            ),
          ) : h('div', { key: 'overview-agents', className: 'aiosn-overview' },
            h('div', { className: 'aiosn-overview-head' },
              h('div', null,
                h('h2', { className: 'aiosn-overview-title' }, t('agents.heading')),
                h('p', { className: 'aiosn-overview-note' }, t('agents.note')),
              ),
            ),
            agentRows.length === 0
              ? h('div', { className: 'aiosn-card' }, h('p', null, t('agents.empty')))
              : h('div', { className: 'aiosn-agent-grid' },
                agentRows.map((row) => {
                  const originKey = row.origin === 'side' ? 'agents.side' : row.origin === 'subagent' ? 'agents.subagent' : 'agents.main'
                  return h('button', {
                    key: row.id, type: 'button',
                    className: 'aiosn-agent-card' + (row.running ? ' is-running' : ''),
                    'aria-label': t('agents.open', { title: row.title }),
                    onClick: () => {
                      // Agents handoff opens the Open Chat side overlay with
                      // the chosen conversation selected (no Browser window).
                      openChatOverlay(row.id)
                    },
                  },
                    h('div', { className: 'aiosn-agent-head' },
                      h('span', { className: 'aiosn-agent-title' }, row.title),
                      h('span', { className: 'aiosn-agent-state' + (row.running ? ' is-running' : '') }, row.running ? t('agents.running') : t('agents.idle')),
                    ),
                    h('div', { className: 'aiosn-agent-meta' },
                      h('span', null, t(originKey)),
                      h('span', null, '·'),
                      h('span', null, row.id.slice(0, 8)),
                    ),
                  )
                }),
              ),
          ),
        ),
        adminDrawerOpen && canAdminister && h('div', { className: 'aiosn-drawer-scrim is-left', role: 'presentation', onClick: () => setAdminDrawerOpen(false) },
          h('aside', { className: 'aiosn-drawer is-left', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('admin.title'), onClick: (event) => event.stopPropagation() },
            h('div', { className: 'aiosn-drawer-head' },
              h('div', null, h('h2', { className: 'aiosn-drawer-title' }, t('admin.title')), h('p', { className: 'aiosn-drawer-subtitle' }, t('admin.subtitle'))),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => setAdminDrawerOpen(false) }, t('admin.close')),
            ),
            h('div', { className: 'aiosn-drawer-list' },
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('design') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'sliders', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.design')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.designDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('api') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'code', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.spec')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.specDesc')),
                ),
              ),
              appById('deliverables') && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('deliverables') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'files', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.deliverables')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.deliverablesDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('starter-app') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'app', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.starter')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.starterDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('memory') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'files', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.memory')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.memoryDesc')),
                ),
              ),
              appById('container') && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('container') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'files', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.container')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.containerDesc')),
                ),
              ),
              appById('watchdog') && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('watchdog') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'shield', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.watchdog')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.watchdogDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setAdminDrawerOpen(false); openApp('platform-accounts') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'profile', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('admin.accounts')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('admin.accountsDesc')),
                ),
              ),
            ),
          ),
        ),
        userDrawerOpen && h('div', { className: 'aiosn-drawer-scrim is-right', role: 'presentation', onClick: () => setUserDrawerOpen(false) },
          h('aside', { className: 'aiosn-drawer is-right', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('userMenu.title'), onClick: (event) => event.stopPropagation() },
            h('div', { className: 'aiosn-drawer-head' },
              h('div', null, h('h2', { className: 'aiosn-drawer-title' }, t('userMenu.title')), h('p', { className: 'aiosn-drawer-subtitle' }, t('userMenu.subtitle'))),
              h('button', { type: 'button', className: 'aiosn-secondary-btn', onClick: () => setUserDrawerOpen(false) }, t('userMenu.close')),
            ),
            activeProfile && h('div', { className: 'aiosn-drawer-account' },
              h('span', { className: 'aiosn-profile-avatar', 'aria-hidden': true }, profileInitial),
              h('div', { className: 'aiosn-drawer-account-copy' },
                h('strong', null, profileDisplayName),
                h('span', null, profileRoleLine),
              ),
            ),
            h('div', { className: 'aiosn-drawer-list' },
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); openWindow('profile') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'profile', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.profile')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.profileDesc')),
                ),
              ),
              activeProfile && activeProfile.webProfile && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); if (webSurface) returnToDesktopProfile(); else openWebProfile() } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'browser', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, webSurface ? t('profile.returnDesktopProfile') : t('profile.openWebProfile')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('profile.webProfileReady')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item is-accent', onClick: () => { setUserDrawerOpen(false); openApp('open-chat') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'chat', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.openChat')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.openChatDesc')),
                ),
              ),
              appById('chat-browser') && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); openApp('chat-browser') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'browser', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.chatBrowser')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.chatBrowserDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); openWindow('chat-canvas') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'canvas', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.chatCanvas')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.chatCanvasDesc')),
                ),
              ),
              h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); openWindow('project-manager') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'lab', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.projects')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.projectsDesc')),
                ),
              ),
              appById('container') && h('button', { type: 'button', className: 'aiosn-drawer-item', 'data-aiosn-container-entry': 'user-menu', onClick: () => { setUserDrawerOpen(false); openApp('container') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'files', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('app.container.title')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('app.container.desc')),
                ),
              ),
              appById('video-reviewer') && h('button', { type: 'button', className: 'aiosn-drawer-item', onClick: () => { setUserDrawerOpen(false); openWindow('video-reviewer') } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'video', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.videoReviewer')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.videoReviewerDesc')),
                ),
              ),
              canAdminister && h('button', { type: 'button', className: 'aiosn-drawer-item', 'data-aiosn-user-admin': 'true', onClick: () => { setUserDrawerOpen(false); setAdminDrawerOpen(true) } },
                h('span', { className: 'aiosn-drawer-item-icon' }, h(AppGlyph, { kind: 'sliders', size: 18 })),
                h('span', { className: 'aiosn-drawer-item-copy' },
                  h('span', { className: 'aiosn-drawer-item-title' }, t('userMenu.admin')),
                  h('span', { className: 'aiosn-drawer-item-desc' }, t('userMenu.adminDesc')),
                ),
              ),
            ),
          ),
        ),
        workMode === 'developer' && h('footer', { className: 'aiosn-shell-footer' },
          // Left column is an empty spacer: no bottom-left Admin/Chat/Memory/
          // Watchdog icons (Admin controls and Open Chat live in the Menu drawer;
          // the footer's one control is the Chat launcher pill below).
          h('div', { className: 'aiosn-footer-group aiosn-footer-spacer', 'aria-hidden': 'true' }),
          // Slim footer, centered: ONE compact Chat launcher pill. It toggles the
          // full-height Open Chat side overlay and shows its active state; there
          // is no chat input, session select, attach, mic, Stop or Send in the
          // footer — the big ChatComposer lives inside the overlay (and inside
          // every other chat container).
          h('div', { className: 'aiosn-footer-center' },
            h('button', {
              type: 'button',
              className: 'aiosn-chat-launcher' + (chatOverlayVisible ? ' is-active' : ''),
              'aria-label': t('chat.launcherAria'), title: t('chat.launcherAria'),
              'aria-pressed': chatOverlayVisible ? 'true' : 'false',
              'data-testid': 'aios-chat-launcher', 'data-aiosn-chat-launcher': 'global',
              onClick: toggleChatOverlay,
            },
              h(OpenChatIcon, { size: 22 }),
              h('span', null, t('chat.launcherLabel')),
            ),
          ),
          h('div', { className: 'aiosn-footer-group is-end' },
            // Inline stroked SVG glyphs (currentColor) instead of sun/moon/menu
            // text characters, which can render as colourful emoji-like circles.
            h('button', { type: 'button', className: 'aiosn-footer-btn', title: t('userMenu.switchTheme', { mode: design.mode === 'dark' ? t('footer.themeLight') : t('footer.themeDark') }), onClick: () => setDesign(themeWithMode(design, design.mode === 'dark' ? 'light' : 'dark')) }, h('span', { className: 'aiosn-footer-icon', 'aria-hidden': true },
              design.mode === 'dark'
                ? h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
                    h('circle', { cx: 12, cy: 12, r: 4 }),
                    h('path', { d: 'M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4' }))
                : h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
                    h('path', { d: 'M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z' })),
            ), h('span', null, design.mode === 'dark' ? t('footer.themeLight') : t('footer.themeDark'))),
            h('button', { type: 'button', className: 'aiosn-footer-btn', 'aria-label': t('userMenu.title'), onClick: () => { setAdminDrawerOpen(false); setUserDrawerOpen((open) => !open) } }, h('span', { className: 'aiosn-footer-icon', 'aria-hidden': true },
              h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', 'aria-hidden': true },
                h('path', { d: 'M4 7h16M4 12h16M4 17h16' })),
            ), h('span', null, t('footer.menu'))),
            h('button', {
              type: 'button', className: 'aiosn-user-chip', title: t('userMenu.profile'),
              onClick: () => { setAdminDrawerOpen(false); setUserDrawerOpen(false); openWindow('profile') },
            },
              h('span', { className: 'aiosn-user-avatar', 'aria-hidden': true }, profileInitial),
              h('span', { className: 'aiosn-user-copy' },
                h('strong', null, profileDisplayName),
                h('span', null, activeProfile ? profileRoleLine : t('footer.userRole')),
              ),
            ),
          ),
        ),
        !ownerDemo && profileState.status === 'loading' && h('div', { className: 'aiosn-onboarding', 'data-aiosn-onboarding': 'loading' },
          h('div', { className: 'aiosn-onboarding-card', role: 'status' },
            h('div', { className: 'aiosn-onboarding-mark', 'aria-hidden': true }, h(DesktopNavIcon, { size: 28 })),
            h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.welcomeTitle')),
            h('p', { className: 'aiosn-onboarding-sub' }, t('onboarding.loading')),
          ),
        ),
        !ownerDemo && profileState.status === 'error' && h('div', { className: 'aiosn-onboarding', 'data-aiosn-onboarding': 'error' },
          h('div', { className: 'aiosn-onboarding-card', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': t('onboarding.unavailableTitle') },
            h('div', { className: 'aiosn-onboarding-mark', 'aria-hidden': true }, h(DesktopNavIcon, { size: 28 })),
            h('h1', { className: 'aiosn-onboarding-title' }, t('onboarding.unavailableTitle')),
            h('div', { className: 'aiosn-onboarding-error', role: 'alert' }, profileState.error || t('onboarding.errorGeneric')),
            h('div', { className: 'aiosn-onboarding-actions' },
              h('button', {
                type: 'button', className: 'aiosn-onboarding-btn is-primary',
                onClick: () => { setProfileState({ status: 'loading', error: '', data: null }); void loadProfile() },
              }, t('onboarding.retry')),
            ),
          ),
        ),
        !ownerDemo && profileState.status === 'ready' && (!profileAccount || !profileAccount.onboardedAt) && h(FrontDoor, {
          key: profileAccount ? 'resume-' + profileAccount.id : 'new',
          t,
          initialAccount: profileAccount && profileAccount.profileComplete ? profileAccount : null,
          hasAccounts: Boolean(profileState.data && profileState.data.hasAccounts),
          onFinished: finishFrontDoor,
          onOpenChat: finishFrontDoorToChat,
        }),
      )
    }

    class DesktopBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        console.error('AI OS Desktop (Native) failed', error)
      }
      render() {
        if (this.state.error !== null) {
          const detail = this.state.error instanceof Error ? this.state.error.message : String(this.state.error)
          const t = this.props.t
          const fallbackStyle = Object.assign({}, aiosCssVariables(DEFAULT_DESIGN), { colorScheme: DEFAULT_DESIGN.mode })
          return h('div', {
            className: 'aiosn-root', 'data-testid': 'aios-desktop-native-error',
            'data-aiosn-style': DEFAULT_DESIGN.styleSheet,
            'data-aiosn-mode': DEFAULT_DESIGN.mode,
            'data-aiosn-preset': DEFAULT_DESIGN.presetId,
            'data-aiosn-verbosity': verbosityMode(DEFAULT_DESIGN.verbosity),
            'data-aiosn-motion': DEFAULT_DESIGN.ambientMotion ? 'true' : 'false',
            style: fallbackStyle,
          },
            h('style', null, CSS),
            h('div', { className: 'aiosn-error', role: 'alert' },
              h('div', { className: 'aiosn-error-title' }, t('errorTitle')),
              h('div', { className: 'aiosn-error-detail' }, detail),
              h('div', { className: 'aiosn-error-detail' }, t('errorFallback')),
            ),
          )
        }
        return this.props.children
      }
    }

    return {
      inject: ['slots', 'locale', 'layout', 'uiWorkspace', 'sidebarRight', 'sidebarRightTabs', 'sessions', 'remote', 'workspaces'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'aios-native-desktop.dictionary')
        const t = ctx.locale.bind(NS)
        const designStore = createDesignStore()
        const bridge = createDesktopBridge()
        const registry = createDesktopAppRegistry()
        ctx.provide('aiosDesktopApps', registry)
        let speechService = null
        if (typeof ctx.inject === 'function') ctx.inject(['remote:speech'], (scope) => {
          try {
            const direct = typeof scope.get === 'function' ? scope.get('remote:speech') : undefined
            if (direct && typeof direct.transcribe === 'function') speechService = direct
            else if (scope.remote && scope.remote.speech && typeof scope.remote.speech.transcribe === 'function') speechService = scope.remote.speech
          } catch (error) {
            console.warn('AI OS Desktop could not attach the speech Remote', error)
          }
          scope.effect(() => () => { speechService = null }, 'aios-native-desktop.speech-remote')
        })
        let conversationService = null
        if (typeof ctx.inject === 'function') ctx.inject(['uiConversation'], (scope) => {
          try {
            const direct = typeof scope.get === 'function' ? scope.get('uiConversation') : undefined
            if (direct && typeof direct.binding === 'function') conversationService = direct
            else if (scope.uiConversation && typeof scope.uiConversation.binding === 'function') conversationService = scope.uiConversation
          } catch (error) {
            console.warn('AI OS Desktop could not attach the conversation service', error)
          }
          scope.effect(() => () => { conversationService = null }, 'aios-native-desktop.ui-conversation')
        })

        // Native Chat work-details preference (ui-chat.transcriptView). The
        // service is optional: when configForms or the ui-chat namespace is not
        // composed, the step detail falls back to collapsed + Summary.
        let configFormsService = null
        const chatDisplayListeners = new Set()
        let chatFormUnsubscribe = null
        let chatFormAttached = null
        function readConfigForms() {
          try {
            let forms = configFormsService
            if (!forms && typeof ctx.get === 'function') {
              const direct = ctx.get('configForms')
              if (direct && typeof direct.get === 'function') forms = direct
            }
            return forms && typeof forms.get === 'function' ? forms : null
          } catch (error) {
            return null
          }
        }
        function notifyChatDisplay() {
          for (const listener of [...chatDisplayListeners]) {
            try { listener() } catch (error) { /* ignore */ }
          }
        }
        function attachChatForm() {
          try {
            const forms = readConfigForms()
            const form = forms ? forms.get('ui-chat') : null
            if (!form || typeof form.getSnapshot !== 'function' || form === chatFormAttached) return
            if (chatFormUnsubscribe) { try { chatFormUnsubscribe() } catch (error) { /* ignore */ } chatFormUnsubscribe = null }
            chatFormAttached = form
            if (typeof form.subscribe === 'function') chatFormUnsubscribe = form.subscribe(notifyChatDisplay)
            notifyChatDisplay()
          } catch (error) { /* the native preference is optional */ }
        }
        if (typeof ctx.inject === 'function') ctx.inject(['configForms'], (scope) => {
          try {
            const direct = typeof scope.get === 'function' ? scope.get('configForms') : undefined
            if (direct && typeof direct.get === 'function') configFormsService = direct
            else if (scope.configForms && typeof scope.configForms.get === 'function') configFormsService = scope.configForms
          } catch (error) {
            console.warn('AI OS Desktop could not attach the configForms service', error)
          }
          scope.effect(() => () => { configFormsService = null }, 'aios-native-desktop.config-forms')
          attachChatForm()
        })
        chatDisplaySource = {
          getSnapshot() {
            return readChatDisplayFromConfigForms(readConfigForms())
          },
          subscribe(listener) {
            chatDisplayListeners.add(listener)
            attachChatForm()
            return () => {
              chatDisplayListeners.delete(listener)
              if (chatDisplayListeners.size === 0 && chatFormUnsubscribe) {
                try { chatFormUnsubscribe() } catch (error) { /* ignore */ }
                chatFormUnsubscribe = null
                chatFormAttached = null
              }
            }
          },
        }
        const closeOverlayIfOpen = () => {
          if (bridge.isOverlayOpen()) bridge.closeOverlay()
        }

        const openBesideChat = (kind, options) => {
          closeOverlayIfOpen()
          let attempts = 0
          const attempt = () => {
            if (ctx.sidebarRight.mounted.getSnapshot() !== undefined) {
              try {
                ctx.sidebarRight.openTab(kind, options || {})
              } catch (error) {
                console.error('AI OS right-Sidebar tab open failed', kind, error)
              }
              return
            }
            if (attempts === 3) {
              try { ctx.uiWorkspace.startSession() } catch (error) { console.error('AI OS could not start a session for a right-Sidebar tab', error) }
            }
            attempts += 1
            if (attempts <= 25) setTimeout(attempt, 60)
          }
          ctx.layout.selectPanel('conversation')
          attempt()
        }

        const native = {
          openConversation: () => { closeOverlayIfOpen(); ctx.layout.selectPanel('conversation') },
          openPlugins: () => { closeOverlayIfOpen(); ctx.layout.selectPanel('plugins') },
          selectPanel: (panelId) => { closeOverlayIfOpen(); ctx.layout.selectPanel(panelId) },
          toggleSidebar: () => ctx.layout.toggleSidebar(),
          startSession: () => ctx.uiWorkspace.startSession(),
          connectWorkspace: async (workspaceId) => {
            let lastError = null
            for (let attempt = 0; attempt < 20; attempt += 1) {
              try { return await ctx.uiWorkspace.connectWorkspace(workspaceId) } catch (error) {
                lastError = error
                const message = error instanceof Error ? error.message : String(error)
                if (!/unknown workspace/i.test(message)) throw error
                await new Promise((resolveDelay) => setTimeout(resolveDelay, 150))
              }
            }
            throw lastError instanceof Error ? lastError : new Error('The profile workspace is not ready yet.')
          },
          pickDirectory: () => ctx.uiWorkspace.pickDirectory(),
          openSession: (sessionId) => ctx.uiWorkspace.openSession(sessionId),
          openCompanion: (appId) => {
            const app = registry.get(appId)
            if (!app || !app.launch || app.launch.kind !== 'companion') throw new Error('Companion app is not registered: ' + appId)
            openBesideChat(COMPANION_KIND, { params: { appId } })
          },
          openProjectLab: () => openBesideChat(PROJECT_LAB_KIND, {}),
          openDesktopApp: (appId) => {
            ctx.layout.selectPanel(PANEL_ID)
            bridge.requestOpen(appId)
          },
        }

        // Shared by the main-panel desktop and the right-Sidebar (sidecar)
        // desktop so both surfaces get the same voice and conversation hooks.
        const getSpeech = () => {
          try {
            if (speechService && typeof speechService.transcribe === 'function') return speechService
            const remote = ctx.remote || (typeof ctx.get === 'function' ? ctx.get('remote') : undefined)
            return remote && remote.speech ? remote.speech : null
          } catch (error) {
            console.warn('AI OS Desktop voice remote is unavailable', error)
            return null
          }
        }
        const getConversation = () => {
          try {
            if (conversationService && typeof conversationService.binding === 'function') return conversationService
            if (typeof ctx.get === 'function') {
              const direct = ctx.get('uiConversation')
              if (direct && typeof direct.binding === 'function') return direct
            }
            return null
          } catch (error) {
            console.warn('AI OS Desktop conversation service is unavailable', error)
            return null
          }
        }

        ctx.effect(() => registry.register({
          id: 'starter-app',
          title: t('starter.title'),
          description: t('starter.liveNote'),
          tone: 'success',
          glyph: 'app',
          launch: {
            kind: 'window',
            defaultSize: { w: 680, h: 540 },
            render: (props) => h(StarterApp, { t: props.t, openApp: props.openApp, close: props.close }),
          },
        }), 'aios-native-desktop.starter-app')

        // Chat + component app screens: native Conversation stays in the main area
        // and the registered companion renders in a right-Sidebar tab.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: COMPANION_ID,
          kind: COMPANION_KIND,
          multiple: true,
          priority: 'extension',
          title: () => t('companion.tabTitle'),
        }), 'aios-native-desktop.companion-type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: COMPANION_ID,
          locale: NS,
        }, (props) => h(CompanionTab, { registry, t, designStore, native, useTabInfo: props.useTabInfo }))), 'aios-native-desktop.companion-body')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: COMPANION_ID,
          locale: NS,
        }, (props) => h(CompanionTitle, { registry, t, useTabInfo: props.useTabInfo }))), 'aios-native-desktop.companion-title')

        // Right-Sidebar Start card: opening it renders AI OS Desktop in place
        // inside the sidecar tab, beside the main conversation. It must never
        // select the main panel or close its own tab; Expand does that.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: DESKTOP_OPTION_ID,
          kind: DESKTOP_OPTION_KIND,
          priority: 'extension',
          title: () => t('panel'),
          guide: [{
            id: 'desktop',
            order: 35,
            title: () => t('panel'),
            description: () => t('launcher.guideDescription'),
            icon: DesktopNavIcon,
          }],
        }), 'aios-native-desktop.option-type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: DESKTOP_OPTION_ID,
          locale: NS,
        }, (props) => h(DesktopPane, {
          t,
          native,
          registry,
          designStore,
          bridge,
          sessions: ctx.sessions,
          speech: getSpeech,
          conversation: getConversation,
          workspaces: ctx.workspaces,
          useTabInfo: props.useTabInfo,
          expandToPanel: () => { closeOverlayIfOpen(); ctx.layout.selectPanel(PANEL_ID) },
        }))), 'aios-native-desktop.option-body')

        ctx.slots.inject('sidebar.panellist', function* () {
          yield ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 36,
            label: () => t('panel'),
          }, DesktopNavIcon)
        })

        ctx.slots.inject('main', function* () {
          yield ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ t, native, registry, designStore, bridge, sessions: ctx.sessions, speech: getSpeech, conversation: getConversation, workspaces: ctx.workspaces }),
          }, (props) => h(DesktopBoundary, Object.assign({}, props, { t }), h(Desktop, props)))
        })

        // A signed-in local profile opens in its own desktop rather than the
        // native DSH conversation. No active profile leaves the DSH shell as-is.
        if (typeof fetch === 'function') {
          setTimeout(() => {
            const openDesktop = () => {
              closeOverlayIfOpen()
              let attempts = 0
              // If the right Sidebar (sidecar) is expanded, load AI OS Desktop
              // there beside the conversation instead of taking over the main
              // screen. A closed sidecar keeps the previous full-canvas open.
              const openInSidecar = () => {
                try {
                  if (!ctx.sidebarRight || !ctx.sidebarRight.mounted) return false
                  if (typeof ctx.sidebarRight.isExpanded !== 'function' || ctx.sidebarRight.isExpanded() !== true) return false
                  if (ctx.sidebarRight.mounted.getSnapshot() === undefined) return false
                  ctx.sidebarRight.openTab(DESKTOP_OPTION_KIND, { openMode: 'foreground' })
                  return true
                } catch (error) {
                  console.error('AI OS Desktop sidecar open failed', error)
                  return false
                }
              }
              const select = () => {
                if (openInSidecar()) return
                try { ctx.layout.selectPanel(PANEL_ID) } catch (error) {
                  attempts += 1
                  if (attempts <= 30) setTimeout(select, 100)
                }
              }
              select()
            }
            if (OWNER_DEMO_MODE) { openDesktop(); return }
            fetch('/api/aios-profile', { credentials: 'same-origin', headers: { accept: 'application/json' } })
              .then((response) => response.json().then((payload) => ({ response, payload })))
              .then(({ response, payload }) => {
                if (!response.ok || !payload || !payload.account || !payload.account.id) return
                openDesktop()
              })
              .catch(() => { /* profile route unavailable: stay on the current DSH panel */ })
          }, 0)
        }

      },
    }
  },
})
