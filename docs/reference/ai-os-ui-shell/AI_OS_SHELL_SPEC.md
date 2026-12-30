# AI OS Desktop Menu, Window & Developer UI Actions Specification (v1.0)

## 1. Executive Purpose & OS Shell Model
The **AI OS UI Shell** treats every **App**, **Notification**, and **Menu** as a declarative, schema-driven plugin surface—combining desktop OS window orchestration with ChatGPT-style plugin actions and structured data contracts. Because every surface is described by a validated **Developer UI Action Manifest**, users and enrolled developers can compose, preview, and launch new applications on the fly across **Desktop**, **Browser Chat**, and **Developer Chat** without writing bespoke window plumbing.

---

## 2. Desktop Shell Layout & Governance Reconciliation
To resolve desktop control clarity while honoring existing **AI OS Governance Policies**:

| Shell Region | Trigger | UI Class | Sub Class | Target | Governance Rule |
|---|---|---|---|---|---|
| **Left Side Admin Overlay** | Bottom-left **Settings Gear** icon | `Menus` | `admin_left_drawer` | `Left Side` | Houses platform/admin controls: Style Sheet Controls, Owner Pricing, System Config, Shell Spec & Docs, and Developer Lab. |
| **Right Side User Menu** | Bottom-right **Hamburger** icon | `Menus` | `user_right_drawer` | `Right Side` | Houses consumer & operator shortcuts: Marketplace & Velocity, Voice Settings, DISC Profile, Visual Mode, Apps, and Account actions. |
| **Full-Screen App Canvas** | Desktop Icon / Menu / Voice or Chat Tool | `App` | `workspace_app` · `developer_tool` · `marketplace_plugin` · `live_preview` | `Center` | Opens 100% width × full desktop height above the persistent AI OS Voice Footer. Checked against backend product entitlements on launch. |
| **Compact Notification Canvas** | Alerts / Consent Gates / Single-Action UI | `Notifications` | `alert` · `single_action` · `consent_gate` · `status_notice` | `Center` | Opens a focused, smaller canvas card for alerts and single-action UI components (e.g., 24-hour Boost explicit consent or Runbook gate approval) without replacing the full desktop. |
| **Contextual Hover / Right-Click Menu** | Right-click on Desktop Icons or Artifacts | `Menus` | `context_menu` · `hover_inspector` | `Hover` | Exposes secondary actions (Inspect Manifest, Open Full-Screen, Send Notification, Pin) without cluttering primary screens. |

### Governance Policy Alignment
1. **Unified Entitlements Across Voice, Chat & UI**: All `AssistantUIAction` dispatches and Developer UI Actions pass through the same backend entitlement check (`/api/governance/*`).
2. **Planning-First Rule**: A UI Action may never bypass Readiness Gates or pitch an upgrade to solve an incomplete planning concern.
3. **24-Hour Boost Consent via Notification Canvas**: Boost activation always renders inside a `Notifications / consent_gate` compact canvas showing exact expiration time, optional post-Boost price, zero automatic charge, and explicit approve/decline controls.
4. **Product Boundaries**: Consumers discover, activate, and launch approved `App` manifests; creating, packaging, and publishing new marketplace plugins requires separate **Developer Intelligence** enrollment and Platform Owner approval.

---

## 3. Developer UI Actions Schema

### 3.1 Core Taxonomy
- **Classes**: `App` | `Notifications` | `Menus`
- **Mode**: `Desktop` | `Mobile`
  - On `Desktop`: `Left Side` and `Right Side` menus render as translucent opaque-glass side drawers; `App` opens full-screen above the PTT footer; `Notifications` renders as a compact centered card (`max-w-md`).
  - On `Mobile`: `Left Side` / `Right Side` drawers adapt to full-width edge sheets; `Hover` promotes to a bottom action sheet; `Max Actions Per Screen` tightens automatically to protect ergonomics.
- **Sub Classes**:
  - `App`: `workspace_app`, `developer_tool`, `marketplace_plugin`, `live_preview`
  - `Notifications`: `alert`, `single_action`, `consent_gate`, `status_notice`
  - `Menus`: `admin_left_drawer`, `user_right_drawer`, `context_menu`, `hover_inspector`
- **Target**: `Center` | `Right Side` | `Left Side` | `Hover`
- **Action**: `Left Click` (primary launch/execute) | `Right Click` (secondary context menu / inspect manifest)

---

## 4. Style Sheet Controls (Runtime Ergonomics)
Developers declare defaults in their manifest, and workspace admins can tune shell ergonomics live from the **Left-Side Admin Drawer**:
- **Style Sheet**: `aios-opaque-glass` (default dark navy-slate glass), `aios-high-contrast`, `aios-compact-ops`
- **Verbosity (0–10)**:
  - `0–3`: Minimal — titles, primary values, and icon triggers only.
  - `4–7`: Balanced — concise descriptions, checkpoints, and status context.
  - `8–10`: Diagnostic — full data contracts, schema previews, and runbook gate metadata.
- **White Space (0–10)**: Scales container padding, vertical spacing rhythm, and card breathing room cleanly without breaking viewport bounds.
- **Max Actions Per Screen (0–100)**: Hard shell-enforced ceiling on visible interactive buttons per surface. When a plugin registers more actions than allowed, overflow actions are automatically folded into a secondary `More` drawer.

---

## 5. Resources, Screens & Data Contracts
- **Resources**:
  - `Storage`: Scoped persistence namespaces (`workspace_local`, `governed_records`, `ephemeral_session`) preserving work records across sessions and after Boost expiration.
  - `Publishing`: Lifecycle states `private_draft` → `team_internal` → `marketplace_review` → `marketplace_public`.
- **Screens (Artifacts + Structured Data)**:
  - `Desktop`: Persistent voice orb, desktop shortcuts, left Admin drawer, right User drawer, full-screen App canvas, and compact Notification canvas.
  - `Browser Chat`: Split Chat Developer + Live Browser runtime with execution traces and hot-reloaded HTML preview.
  - `Developer Chat`: Split Chat Planner + Interactive Canvas (Slides, One-Pagers, JSON Code, and Shell Spec).
- **Data**:
  - `Sources`: Personal Advisor Knowledge Graph, Workspace Storage, Approved Connectors.
  - `Structured Inputs`: Typed input schema validated before invoking any skill or workflow.
  - `Structured Outputs`: Typed deliverables saved to Preserved Workspace Work Records.

---

## 6. Runbooks (Governed Execution Engine)
Every developer-defined UI Action binds to a declarative **Runbook**:
1. **Skills**: Reusable intelligence or tool capabilities (e.g., `advisor.validate_concept`, `workspace.render_preview`).
2. **Steps**: Ordered deterministic execution stages displayed in Trajectory traces.
3. **Gates**: Required Readiness Factors (`goal_clarity`, `dependency_readiness`, `resolved_concerns`, `validated_handoffs`, `available_resources`, `required_approvals`, `active_gates`) that must pass before scaling concurrency or committing privileged actions.
4. **Actions**: Concrete UI Shell or backend tool dispatches executed once gates pass.
5. **Rewards**: Measurable outcomes unlocked upon completion—higher earned Execution Stage, unlocked parallel agent capacity (within authorized ceiling), or preserved workspace deliverables.
