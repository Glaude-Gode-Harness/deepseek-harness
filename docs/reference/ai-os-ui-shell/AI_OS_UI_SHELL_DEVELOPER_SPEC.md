# AI OS Desktop Menu, Window & Developer UI Actions Specification

**Version:** 1.0  
**Status:** Active Shell Architecture Standard  
**Scope:** Desktop Shell, Admin & User Overlay Menus, Full-Screen App Canvas, Compact Notification Canvas, Plugin Manifests, and Governance Reconciliation

---

## 1. Overview

The AI OS Desktop uses a unified **Menu, Window & UI Action Shell** inspired by desktop operating systems and plugin architectures (such as ChatGPT plugin actions). Instead of hard-coding separate modal logic for every tool, every **App**, **Notification**, and **Menu** is declared through a **Developer UI Action Manifest** and loaded by the same Shell Window Manager across **Desktop**, **Browser Chat**, and **Developer Chat**.

This lets both platform engineers and enrolled developers create, preview, and launch governed applications on the fly using structured data contracts and runbook gates.

---

## 2. Resolved Desktop Shell Behavior & Governance Reconciliation

Checking against the existing AI OS Governance Service (`shared/governanceTypes.ts` and `server/governanceService.ts`), the desktop shell enforces the following resolved layout and control contract:

1. **Settings Gear Icon (Bottom-Left) → Left-Side Admin Overlay Menu**
   - `Class`: `Menus` | `Sub Class`: `admin_left_drawer` | `Target`: `Left Side` | `Action`: `Left Click`
   - Hosts administrative and platform controls: **Style Sheet Controls** (`Style Sheet`, `Verbosity 0–10`, `White Space 0–10`, `Max Actions Per Screen 0–100`), Viewport Mode (`Desktop` / `Mobile`), **UI Shell Spec & Docs**, **Developer Lab**, **Platform Owner Pricing & Approvals**, and **System Configuration**.

2. **Hamburger Icon (Bottom-Right) → Right-Side User Overlay Menu**
   - `Class`: `Menus` | `Sub Class`: `user_right_drawer` | `Target`: `Right Side` | `Action`: `Left Click`
   - Hosts operator and consumer controls: **Product Marketplace & Velocity**, **Visual Mode**, **Workspace Apps**, **Voice Personalization**, **DISC Profile**, and Account actions.

3. **Full-Screen App Canvas (`Class: App`, `Target: Center`)**
   - All applications (Developer Lab, Product Marketplace, Workspace Apps, and on-the-fly Developer Plugins) open **full-screen in the Canvas** above the persistent AI OS Voice/PTT footer.
   - Launch eligibility is verified against backend product entitlements (`/api/governance/*`), keeping voice, chat, and UI enforcement identical.

4. **Compact Notification Canvas (`Class: Notifications`, `Target: Center`)**
   - Alerts, system status notices, and **single-action component UI elements** (such as explicit 24-hour Boost consent or Runbook approval checkpoints) open in a **smaller focused notification canvas** rather than taking over the entire workspace.
   - Never triggers automatic billing; requires explicit user confirmation for Boost activation or paid subscription purchase.

5. **Contextual Desktop Actions (`Action: Right Click`, `Target: Hover`)**
   - Desktop icons and workspace items support `Left Click` for primary launch and `Right Click` for a floating opaque-glass context menu (`Inspect UI Action Manifest`, `Open Full-Screen App`, `Preview Notification Canvas`, `Open Shell Spec`).

---

## 3. Developer UI Actions Specification

### 3.1 Classes, Modes, Sub Classes, Targets & Actions

| Dimension | Allowed Values | Shell Runtime Behavior |
|---|---|---|
| **Classes** | `App`, `Notifications`, `Menus` | Selects the shell window container (Full-Screen Canvas, Compact Notification Canvas, or Side/Hover Menu). |
| **Mode** | `Desktop`, `Mobile` | Adapts container geometry: side drawers become full-width edge sheets on `Mobile`; hover menus become bottom sheets. |
| **Sub Classes** | **App:** `workspace_app`, `developer_tool`, `marketplace_plugin`, `live_preview`<br>**Notifications:** `alert`, `single_action`, `consent_gate`, `status_notice`<br>**Menus:** `admin_left_drawer`, `user_right_drawer`, `context_menu`, `hover_inspector` | Determines header chrome, sandbox flags, single-action footer layout, and governance hooks. |
| **Target** | `Center`, `Right Side`, `Left Side`, `Hover` | Anchors the rendered window surface in the OS shell. |
| **Action** | `Left Click`, `Right Click` | Binds primary invocation vs. secondary context/inspection behavior. |

### 3.2 Style Sheet Controls

Every manifest declares default presentation ergonomics, and the Admin Drawer can adjust global shell controls live:

| Control | Range / Values | Runtime Effect |
|---|---|---|
| **Style Sheet** | `aios-opaque-glass`, `aios-high-contrast`, `aios-compact-ops` | Switches surface opacity, border luminance, and typographic contrast tokens. |
| **Verbosity** | `0–10` | `0–3`: minimal titles & icons; `4–7`: balanced summaries; `8–10`: full schemas, gate details & trace metadata. |
| **White Space** | `0–10` | Dynamically adjusts container padding (`p-3` → `p-8`) and item gaps (`gap-2` → `gap-6`). |
| **Max Actions Per Screen** | `0–100` | Caps simultaneously visible action buttons on any screen; excess actions fold cleanly into an overflow menu. |

### 3.3 Resources
- **Storage**: Scoped persistence (`workspace_local`, `governed_records`, `ephemeral_session`) with guaranteed preservation of customer deliverables after any 24-hour Boost expires.
- **Publishing**: Lifecycle states `private_draft` → `team_internal` → `marketplace_review` → `marketplace_public` (consumer distribution requires Developer Intelligence enrollment + Platform Owner approval).

### 3.4 Screens (Artifacts + Structured Data)
- **Desktop**: Voice orb, Desktop Icons (`Developer`, `Apps`), Left Admin Drawer, Right User Drawer, Full-Screen App Canvas, and Compact Notification Canvas.
- **Browser Chat**: Split Developer Chat + Live Browser sandbox (`DeveloperLabBrowserView`).
- **Developer Chat**: Split Planner Chat + Interactive Canvas (`DeveloperLabPlannerView`) + Shell Spec & UI Action Builder (`DeveloperLabSpecView`).

### 3.5 Data
- **Sources**: Personal Advisor Knowledge Graph, Workspace Work Records, Governed Connectors.
- **Structured Inputs**: Typed JSON schema validated before action dispatch.
- **Structured Outputs**: Typed JSON/artifact payloads saved to workspace history.

### 3.6 Runbooks
Every plugin workflow declares a governed Runbook:
- **Skills**: Named capabilities invoked by the app or agent.
- **Steps**: Deterministic ordered execution steps emitted to the Trajectory log.
- **Gates**: Required Readiness Factors (`goal_clarity`, `dependency_readiness`, `resolved_concerns`, `validated_handoffs`, `available_resources`, `required_approvals`, `active_gates`). Planning gaps are always resolved without requiring purchase.
- **Actions**: Concrete shell window dispatches or governed backend tool calls.
- **Rewards**: Earned execution stage progression, unlocked parallel agent eligibility (up to tier ceiling), and preserved structured outputs.

---

## 4. Reference Developer Manifest (JSON)

```json
{
  "id": "aios.app.revenue-readiness",
  "version": "1.0.0",
  "title": "Revenue Readiness & Gate Console",
  "uiClass": "App",
  "mode": "Desktop",
  "subClass": "marketplace_plugin",
  "target": "Center",
  "action": "Left Click",
  "requiredTier": "small_business_advisor",
  "styleSheetControls": {
    "styleSheet": "aios-opaque-glass",
    "verbosity": 7,
    "whiteSpace": 6,
    "maxActionsPerScreen": 16
  },
  "resources": {
    "storageScope": "governed_records",
    "storageNamespace": "aios.plugins.revenue-readiness",
    "publishingChannel": "marketplace_review",
    "requiresDeveloperEnrollment": true
  },
  "screens": {
    "hosts": ["Desktop", "Browser Chat", "Developer Chat"],
    "artifactType": "canvas_app",
    "structuredDataSchema": "{ projectId: string, readinessPct: number, deliverables: string[] }"
  },
  "data": {
    "sources": ["knowledge_graph", "workspace_records"],
    "structuredInputs": { "goal": "string", "frictionPoints": "string[]" },
    "structuredOutputs": { "executionPlan": "string[]", "readinessDeltaPct": "number" }
  },
  "runbooks": {
    "skills": ["advisor.validate_concept", "advisor.create_plan"],
    "steps": ["Inspect open concerns", "Validate founder answers", "Emit structured plan"],
    "gates": ["goal_clarity", "dependency_readiness", "resolved_concerns", "validated_handoffs"],
    "actions": ["app.launch.fullscreen_canvas", "workflow.execute_contract"],
    "rewards": ["Earned execution stage unlock", "Preserved plan deliverable"]
  }
}
```
