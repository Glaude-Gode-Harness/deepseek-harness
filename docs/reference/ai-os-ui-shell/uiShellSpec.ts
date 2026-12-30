import type { ProductTierId, ReadinessFactorKey } from "./governanceTypes";

export type UIActionClass = "App" | "Notifications" | "Menus";

export type UIViewportMode = "Desktop" | "Mobile";

export type UIAppSubClass =
  | "workspace_app"
  | "developer_tool"
  | "marketplace_plugin"
  | "live_preview";

export type UINotificationSubClass =
  | "alert"
  | "single_action"
  | "consent_gate"
  | "status_notice";

export type UIMenuSubClass =
  | "admin_left_drawer"
  | "user_right_drawer"
  | "context_menu"
  | "hover_inspector";

export type UIActionSubClass =
  | UIAppSubClass
  | UINotificationSubClass
  | UIMenuSubClass;

export type UITargetRegion = "Center" | "Right Side" | "Left Side" | "Hover";

export type UITriggerAction = "Left Click" | "Right Click";

export type UIStyleSheetId =
  | "aios-opaque-glass"
  | "aios-high-contrast"
  | "aios-compact-ops";

export interface UIStyleSheetControls {
  styleSheet: UIStyleSheetId;
  verbosity: number; // 0-10
  whiteSpace: number; // 0-10
  maxActionsPerScreen: number; // 0-100
}

export interface UIResourceSpec {
  storageScope: "workspace_local" | "governed_records" | "ephemeral_session";
  storageNamespace: string;
  publishingChannel: "private_draft" | "team_internal" | "marketplace_review" | "marketplace_public";
  requiresDeveloperEnrollment: boolean;
}

export type UIScreenHost = "Desktop" | "Browser Chat" | "Developer Chat";

export interface UIScreenSpec {
  hosts: UIScreenHost[];
  artifactType: "canvas_app" | "notification_card" | "slide_deck" | "live_html" | "drawer_menu";
  structuredDataSchema: string;
}

export interface UIDataContractSpec {
  sources: string[];
  structuredInputs: Record<string, string>;
  structuredOutputs: Record<string, string>;
}

export interface UIRunbookSpec {
  skills: string[];
  steps: string[];
  gates: ReadinessFactorKey[];
  actions: string[];
  rewards: string[];
}

export interface DeveloperUIActionManifest {
  id: string;
  version: string;
  title: string;
  summary: string;
  uiClass: UIActionClass;
  mode: UIViewportMode;
  subClass: UIActionSubClass;
  target: UITargetRegion;
  action: UITriggerAction;
  requiredTier: ProductTierId;
  styleSheetControls: UIStyleSheetControls;
  resources: UIResourceSpec;
  screens: UIScreenSpec;
  data: UIDataContractSpec;
  runbooks: UIRunbookSpec;
  /** Optional single-action button label when uiClass === "Notifications" */
  primaryActionLabel?: string;
  /** Optional severity when uiClass === "Notifications" */
  severity?: "info" | "emerald" | "warning";
  /** Optional live HTML payload for on-the-fly developer App canvas previews */
  inlineHtml?: string;
}

export const DEFAULT_STYLE_SHEET_CONTROLS: UIStyleSheetControls = {
  styleSheet: "aios-opaque-glass",
  verbosity: 6,
  whiteSpace: 6,
  maxActionsPerScreen: 12,
};

export const STYLE_CONTROLS_STORAGE_KEY = "aios_shell_style_controls_v1";

export const SUBCLASSES_BY_CLASS: Record<UIActionClass, UIActionSubClass[]> = {
  App: ["workspace_app", "developer_tool", "marketplace_plugin", "live_preview"],
  Notifications: ["single_action", "alert", "consent_gate", "status_notice"],
  Menus: ["admin_left_drawer", "user_right_drawer", "context_menu", "hover_inspector"],
};

export const DEFAULT_TARGET_BY_CLASS: Record<UIActionClass, UITargetRegion> = {
  App: "Center",
  Notifications: "Center",
  Menus: "Right Side",
};

export const SAMPLE_DEVELOPER_MANIFESTS: DeveloperUIActionManifest[] = [
  {
    id: "aios.shell.admin-menu",
    version: "1.0.0",
    title: "Admin Control Drawer",
    summary:
      "Left-side administrative overlay launched from the bottom-left Settings gear icon for style sheet controls, governance pricing, and system configuration.",
    uiClass: "Menus",
    mode: "Desktop",
    subClass: "admin_left_drawer",
    target: "Left Side",
    action: "Left Click",
    requiredTier: "base_intelligence",
    styleSheetControls: {
      styleSheet: "aios-opaque-glass",
      verbosity: 6,
      whiteSpace: 6,
      maxActionsPerScreen: 12,
    },
    resources: {
      storageScope: "workspace_local",
      storageNamespace: "aios.admin.shell",
      publishingChannel: "team_internal",
      requiresDeveloperEnrollment: false,
    },
    screens: {
      hosts: ["Desktop", "Developer Chat"],
      artifactType: "drawer_menu",
      structuredDataSchema: "{ styleSheetControls: UIStyleSheetControls, mode: UIViewportMode }",
    },
    data: {
      sources: ["governance_snapshot", "shell_style_controls"],
      structuredInputs: { panel: "string", styleControls: "UIStyleSheetControls" },
      structuredOutputs: { appliedControls: "UIStyleSheetControls", auditId: "string" },
    },
    runbooks: {
      skills: ["shell.style.configure", "governance.owner.manage"],
      steps: [
        "Open Left Side Admin overlay from Settings gear",
        "Adjust Style Sheet, Verbosity, White Space, or Max Actions",
        "Apply constraints immediately across active Desktop and Canvas surfaces",
      ],
      gates: ["available_resources", "active_gates"],
      actions: ["menu.open.left_admin", "style.apply_controls"],
      rewards: ["Consistent density & low-noise desktop ergonomics"],
    },
  },
  {
    id: "aios.shell.user-menu",
    version: "1.0.0",
    title: "User Experience Drawer",
    summary:
      "Right-side user overlay menu launched from the bottom-right Hamburger icon for Voice, DISC profile, Apps, and Marketplace access.",
    uiClass: "Menus",
    mode: "Desktop",
    subClass: "user_right_drawer",
    target: "Right Side",
    action: "Left Click",
    requiredTier: "base_intelligence",
    styleSheetControls: {
      styleSheet: "aios-opaque-glass",
      verbosity: 5,
      whiteSpace: 6,
      maxActionsPerScreen: 10,
    },
    resources: {
      storageScope: "workspace_local",
      storageNamespace: "aios.user.menu",
      publishingChannel: "marketplace_public",
      requiresDeveloperEnrollment: false,
    },
    screens: {
      hosts: ["Desktop"],
      artifactType: "drawer_menu",
      structuredDataSchema: "{ userName: string, currentProduct: string, actions: UIAction[] }",
    },
    data: {
      sources: ["user_profile", "entitlements_service"],
      structuredInputs: { userId: "string" },
      structuredOutputs: { selectedSurface: "string" },
    },
    runbooks: {
      skills: ["voice.personalize", "workspace.launch"],
      steps: [
        "Trigger Hamburger button on bottom right",
        "Render right-anchored opaque glass User Menu",
        "Dispatch selected App or preference into Canvas",
      ],
      gates: ["available_resources"],
      actions: ["menu.open.right_user"],
      rewards: ["Fast single-click navigation without obscuring active canvas context"],
    },
  },
  {
    id: "aios.notify.boost-consent",
    version: "1.0.0",
    title: "24-Hour Boost Consent Gate",
    summary:
      "Compact notification canvas for explicit single-action user approval before activating a 24-hour Boost with automatic no-charge expiration.",
    uiClass: "Notifications",
    mode: "Desktop",
    subClass: "single_action",
    target: "Center",
    action: "Left Click",
    requiredTier: "base_intelligence",
    severity: "emerald",
    primaryActionLabel: "Approve & Activate 24h Boost",
    styleSheetControls: {
      styleSheet: "aios-opaque-glass",
      verbosity: 4,
      whiteSpace: 7,
      maxActionsPerScreen: 2,
    },
    resources: {
      storageScope: "governed_records",
      storageNamespace: "aios.governance.trials",
      publishingChannel: "marketplace_public",
      requiresDeveloperEnrollment: false,
    },
    screens: {
      hosts: ["Desktop", "Browser Chat", "Developer Chat"],
      artifactType: "notification_card",
      structuredDataSchema:
        "{ trialId: string, expiresAt: string, proposedPriceUsd: number, approved: boolean }",
    },
    data: {
      sources: ["entitlements_service", "audit_ledger"],
      structuredInputs: { productId: "ConsumerTierId", goalContext: "string" },
      structuredOutputs: { consentRecorded: "boolean", expiresAt: "ISO8601" },
    },
    runbooks: {
      skills: ["governance.trial.consent"],
      steps: [
        "Display exact 24-hour expiration timestamp and optional monthly price",
        "Confirm no automatic billing occurs",
        "Capture explicit single-action user decision and log to audit ledger",
      ],
      gates: ["required_approvals", "active_gates"],
      actions: ["trial.consent.approve", "trial.consent.decline"],
      rewards: ["Temporary capability & ceiling Boost with preserved work records"],
    },
  },
  {
    id: "aios.app.revenue-readiness",
    version: "1.0.0",
    title: "Revenue Readiness & Gate Console",
    summary:
      "Full-screen Canvas application created on the fly to inspect readiness concerns, run structured data contracts, and advance project execution stages.",
    uiClass: "App",
    mode: "Desktop",
    subClass: "marketplace_plugin",
    target: "Center",
    action: "Left Click",
    requiredTier: "small_business_advisor",
    styleSheetControls: {
      styleSheet: "aios-opaque-glass",
      verbosity: 7,
      whiteSpace: 6,
      maxActionsPerScreen: 16,
    },
    resources: {
      storageScope: "governed_records",
      storageNamespace: "aios.plugins.revenue-readiness",
      publishingChannel: "marketplace_review",
      requiresDeveloperEnrollment: true,
    },
    screens: {
      hosts: ["Desktop", "Browser Chat", "Developer Chat"],
      artifactType: "canvas_app",
      structuredDataSchema:
        "{ projectId: string, readinessPct: number, deliverables: string[], gatesPassed: number }",
    },
    data: {
      sources: ["knowledge_graph", "workspace_records"],
      structuredInputs: { goal: "string", targetSegment: "string", frictionPoints: "string[]" },
      structuredOutputs: { executionPlan: "string[]", readinessDeltaPct: "number" },
    },
    runbooks: {
      skills: ["advisor.validate_concept", "advisor.create_plan"],
      steps: [
        "Load unresolved database concerns from Personal Advisor",
        "Validate founder answers on value added, timing, friction, acquisition, and feedback",
        "Emit structured plan deliverable and reevaluate earned Velocity",
      ],
      gates: ["goal_clarity", "dependency_readiness", "resolved_concerns", "validated_handoffs"],
      actions: ["app.launch.fullscreen_canvas", "workflow.execute_contract"],
      rewards: ["Higher earned execution stage and parallel agent eligibility"],
    },
  },
];

export const AI_OS_SHELL_SPEC_MARKDOWN = `# AI OS Desktop Menu, Window & Developer UI Actions Specification (v1.0)

## 1. Executive Purpose & OS Shell Model
The **AI OS UI Shell** treats every **App**, **Notification**, and **Menu** as a declarative, schema-driven plugin surface—combining desktop OS window orchestration with ChatGPT-style plugin actions and structured data contracts. Because every surface is described by a validated **Developer UI Action Manifest**, users and enrolled developers can compose, preview, and launch new applications on the fly across **Desktop**, **Browser Chat**, and **Developer Chat** without writing bespoke window plumbing.

---

## 2. Desktop Shell Layout & Governance Reconciliation
To resolve desktop control clarity while honoring existing **AI OS Governance Policies**:

| Shell Region | Trigger | UI Class | Sub Class | Target | Governance Rule |
|---|---|---|---|---|---|
| **Left Side Admin Overlay** | Bottom-left **Settings Gear** icon | \`Menus\` | \`admin_left_drawer\` | \`Left Side\` | Houses platform/admin controls: Style Sheet Controls, Owner Pricing, System Config, Shell Spec & Docs, and Developer Lab. |
| **Right Side User Menu** | Bottom-right **Hamburger** icon | \`Menus\` | \`user_right_drawer\` | \`Right Side\` | Houses consumer & operator shortcuts: Marketplace & Velocity, Voice Settings, DISC Profile, Visual Mode, Apps, and Account actions. |
| **Full-Screen App Canvas** | Desktop Icon / Menu / Voice or Chat Tool | \`App\` | \`workspace_app\` · \`developer_tool\` · \`marketplace_plugin\` · \`live_preview\` | \`Center\` | Opens 100% width × full desktop height above the persistent AI OS Voice Footer. Checked against backend product entitlements on launch. |
| **Compact Notification Canvas** | Alerts / Consent Gates / Single-Action UI | \`Notifications\` | \`alert\` · \`single_action\` · \`consent_gate\` · \`status_notice\` | \`Center\` | Opens a focused, smaller canvas card for alerts and single-action UI components (e.g., 24-hour Boost explicit consent or Runbook gate approval) without replacing the full desktop. |
| **Contextual Hover / Right-Click Menu** | Right-click on Desktop Icons or Artifacts | \`Menus\` | \`context_menu\` · \`hover_inspector\` | \`Hover\` | Exposes secondary actions (Inspect Manifest, Open Full-Screen, Send Notification, Pin) without cluttering primary screens. |

### Governance Policy Alignment
1. **Unified Entitlements Across Voice, Chat & UI**: All \`AssistantUIAction\` dispatches and Developer UI Actions pass through the same backend entitlement check (\`/api/governance/*\`).
2. **Planning-First Rule**: A UI Action may never bypass Readiness Gates or pitch an upgrade to solve an incomplete planning concern.
3. **24-Hour Boost Consent via Notification Canvas**: Boost activation always renders inside a \`Notifications / consent_gate\` compact canvas showing exact expiration time, optional post-Boost price, zero automatic charge, and explicit approve/decline controls.
4. **Product Boundaries**: Consumers discover, activate, and launch approved \`App\` manifests; creating, packaging, and publishing new marketplace plugins requires separate **Developer Intelligence** enrollment and Platform Owner approval.

---

## 3. Developer UI Actions Schema

### 3.1 Core Taxonomy
- **Classes**: \`App\` | \`Notifications\` | \`Menus\`
- **Mode**: \`Desktop\` | \`Mobile\`
  - On \`Desktop\`: \`Left Side\` and \`Right Side\` menus render as translucent opaque-glass side drawers; \`App\` opens full-screen above the PTT footer; \`Notifications\` renders as a compact centered card (\`max-w-md\`).
  - On \`Mobile\`: \`Left Side\` / \`Right Side\` drawers adapt to full-width edge sheets; \`Hover\` promotes to a bottom action sheet; \`Max Actions Per Screen\` tightens automatically to protect ergonomics.
- **Sub Classes**:
  - \`App\`: \`workspace_app\`, \`developer_tool\`, \`marketplace_plugin\`, \`live_preview\`
  - \`Notifications\`: \`alert\`, \`single_action\`, \`consent_gate\`, \`status_notice\`
  - \`Menus\`: \`admin_left_drawer\`, \`user_right_drawer\`, \`context_menu\`, \`hover_inspector\`
- **Target**: \`Center\` | \`Right Side\` | \`Left Side\` | \`Hover\`
- **Action**: \`Left Click\` (primary launch/execute) | \`Right Click\` (secondary context menu / inspect manifest)

---

## 4. Style Sheet Controls (Runtime Ergonomics)
Developers declare defaults in their manifest, and workspace admins can tune shell ergonomics live from the **Left-Side Admin Drawer**:
- **Style Sheet**: \`aios-opaque-glass\` (default dark navy-slate glass), \`aios-high-contrast\`, \`aios-compact-ops\`
- **Verbosity (0–10)**:
  - \`0–3\`: Minimal — titles, primary values, and icon triggers only.
  - \`4–7\`: Balanced — concise descriptions, checkpoints, and status context.
  - \`8–10\`: Diagnostic — full data contracts, schema previews, and runbook gate metadata.
- **White Space (0–10)**: Scales container padding, vertical spacing rhythm, and card breathing room cleanly without breaking viewport bounds.
- **Max Actions Per Screen (0–100)**: Hard shell-enforced ceiling on visible interactive buttons per surface. When a plugin registers more actions than allowed, overflow actions are automatically folded into a secondary \`More\` drawer.

---

## 5. Resources, Screens & Data Contracts
- **Resources**:
  - \`Storage\`: Scoped persistence namespaces (\`workspace_local\`, \`governed_records\`, \`ephemeral_session\`) preserving work records across sessions and after Boost expiration.
  - \`Publishing\`: Lifecycle states \`private_draft\` → \`team_internal\` → \`marketplace_review\` → \`marketplace_public\`.
- **Screens (Artifacts + Structured Data)**:
  - \`Desktop\`: Persistent voice orb, desktop shortcuts, left Admin drawer, right User drawer, full-screen App canvas, and compact Notification canvas.
  - \`Browser Chat\`: Split Chat Developer + Live Browser runtime with execution traces and hot-reloaded HTML preview.
  - \`Developer Chat\`: Split Chat Planner + Interactive Canvas (Slides, One-Pagers, JSON Code, and Shell Spec).
- **Data**:
  - \`Sources\`: Personal Advisor Knowledge Graph, Workspace Storage, Approved Connectors.
  - \`Structured Inputs\`: Typed input schema validated before invoking any skill or workflow.
  - \`Structured Outputs\`: Typed deliverables saved to Preserved Workspace Work Records.

---

## 6. Runbooks (Governed Execution Engine)
Every developer-defined UI Action binds to a declarative **Runbook**:
1. **Skills**: Reusable intelligence or tool capabilities (e.g., \`advisor.validate_concept\`, \`workspace.render_preview\`).
2. **Steps**: Ordered deterministic execution stages displayed in Trajectory traces.
3. **Gates**: Required Readiness Factors (\`goal_clarity\`, \`dependency_readiness\`, \`resolved_concerns\`, \`validated_handoffs\`, \`available_resources\`, \`required_approvals\`, \`active_gates\`) that must pass before scaling concurrency or committing privileged actions.
4. **Actions**: Concrete UI Shell or backend tool dispatches executed once gates pass.
5. **Rewards**: Measurable outcomes unlocked upon completion—higher earned Execution Stage, unlocked parallel agent capacity (within authorized ceiling), or preserved workspace deliverables.
`;
