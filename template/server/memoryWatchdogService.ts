import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  ALL_PROFILES,
  RULE_CLASS_METADATA,
  type CloudflareCapabilityRow,
  type CompiledArtifacts,
  type GlobalMemoryCore,
  type MemoryAmendment,
  type MemoryProfileId,
  type MemoryRule,
  type MemoryRuleClass,
  type MemoryWatchdogSnapshot,
  type ProfileMemoryConfig,
  type WatchdogApprovalRequest,
  type WatchdogAutomationRule,
  type WatchdogHistoryEntry,
  type WatchdogMode,
  type WatchdogSecretRecord,
  type WatchdogWorkerRecord,
} from "../shared/memoryWatchdogTypes.ts";

interface PersistedD1State {
  bootSequenceId: string;
  bootedAt: string;
  globalMemory: GlobalMemoryCore;
  profiles: ProfileMemoryConfig[];
  rules: MemoryRule[];
  amendments: MemoryAmendment[];
  watchdogMode: WatchdogMode;
  lastModeChangeAt: string;
  approvalRequests: WatchdogApprovalRequest[];
  workers: WatchdogWorkerRecord[];
  automations: WatchdogAutomationRule[];
  secrets: WatchdogSecretRecord[];
  history: WatchdogHistoryEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "aios-d1-memory.json");
const GENERATED_DIR = path.join(DATA_DIR, "generated");

const D1_SCHEMA_SQL = `-- AI-OS-Governance Centralized Memory & Watchdog D1 Schema
-- Separates Global Memory from Profile-Driven Memory (Web, Desktop, Project, Harness, Mobile)
-- Compiles Agents.md and design.md dynamically on boot and on approved Owner Amendments.

CREATE TABLE IF NOT EXISTS global_memory_kv (
  domain TEXT PRIMARY KEY,          -- time | space | users | llms | mcp | shell | harness
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  approved_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memory_profiles (
  id TEXT PRIMARY KEY,              -- web | desktop | project | harness | mobile
  name TEXT NOT NULL,
  runtime_target TEXT NOT NULL,
  default_entrypoint TEXT NOT NULL,
  inherits_from TEXT NOT NULL DEFAULT 'global',
  directives_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS governance_rules (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,        -- e.g. GLB-001, PRJ-001, WDG-001
  rule_class TEXT NOT NULL,         -- global|project|worker|agent|workspace|plugin|harness|app|watchdog|vendor|user
  profile_scope TEXT NOT NULL,      -- global|web|desktop|project|harness|mobile
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  justification TEXT NOT NULL,
  apply_when TEXT NOT NULL,
  precedence INTEGER NOT NULL,      -- Global = 100 (always prevails)
  origin TEXT NOT NULL,             -- boot_generated | owner_amendment
  status TEXT NOT NULL,             -- active | pending_amendment | deprecated
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  approved_by TEXT,
  approved_at TEXT
);

CREATE TABLE IF NOT EXISTS rule_amendments (
  id TEXT PRIMARY KEY,
  target_rule_id TEXT,
  rule_class TEXT NOT NULL,
  profile_scope TEXT NOT NULL,
  action_type TEXT NOT NULL,        -- create_rule | modify_rule | deprecate_rule | global_memory_update
  title TEXT NOT NULL,
  proposed_description TEXT NOT NULL,
  proposed_justification TEXT NOT NULL,
  proposed_apply_when TEXT NOT NULL,
  rationale TEXT NOT NULL,
  proposed_by TEXT NOT NULL,
  status TEXT NOT NULL,             -- pending | approved | rejected
  created_at TEXT NOT NULL,
  reviewed_by TEXT,
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS watchdog_audit_log (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  mode_at_event TEXT NOT NULL,      -- observe | enforce
  category TEXT NOT NULL,
  actor TEXT NOT NULL,
  summary TEXT NOT NULL,
  outcome TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS watchdog_vault_secrets (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  namespace TEXT NOT NULL,
  category TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  last_rotated_at TEXT NOT NULL,
  rotated_by TEXT NOT NULL,
  status TEXT NOT NULL              -- active | revoked
);`;

const CLOUDFLARE_MATRIX: CloudflareCapabilityRow[] = [
  {
    layer: "Stateful Agent Runtime",
    cloudflareProvides: "Durable Objects + Agents SDK (single-threaded actor state, WebSockets, alarms, crash recovery)",
    aiosBuildsOnTop: "Harness Shell Survival layer, Boot hydration sequence, and Worker lifecycle controls in Watchdog",
    foundationStatus: "active_runtime",
  },
  {
    layer: "Centralized Relational Memory",
    cloudflareProvides: "Cloudflare D1 (serverless SQLite with read replicas & global SQL schema)",
    aiosBuildsOnTop: "11-Class Rule Taxonomy + Global vs Profile (Web/Desktop/Project) classification + Boot-compiled Agents.md & design.md",
    foundationStatus: "needs_d1_binding",
  },
  {
    layer: "Governance & Gatekeeper",
    cloudflareProvides: "AI Gateway (LLM routing, rate limits, OTLP traces) + Cloudflare Access / Zero Trust",
    aiosBuildsOnTop: "Watchdog Observe/Enforce Engine, Owner Amendment Approval Queue, and Direct Watchdog Chat control plane",
    foundationStatus: "active_runtime",
  },
  {
    layer: "Isolated Execution & Shell",
    cloudflareProvides: "Cloudflare Sandboxes (isolated containers for shell commands, file I/O, browser automation)",
    aiosBuildsOnTop: "Global Space registry (install location, worktree, web port), Shell Capability allowlists, and Plugin Canvas runtime",
    foundationStatus: "ready_in_shell",
  },
  {
    layer: "Secrets & Edge Compute",
    cloudflareProvides: "Workers Secrets / Secrets Store + Workers AI + R2 artifact storage",
    aiosBuildsOnTop: "Watchdog Password/Credential Vault with rotation audit log and R2/local artifact publishing channels",
    foundationStatus: "ready_in_shell",
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

function maskSecret(raw: string): string {
  if (raw.length <= 6) return "••••••";
  return `${raw.slice(0, 3)}${"•".repeat(Math.min(12, raw.length - 5))}${raw.slice(-2)}`;
}

function createBootState(): PersistedD1State {
  const bootTime = nowIso();
  const bootSequenceId = `boot-${Date.now().toString(36)}`;

  const globalMemory: GlobalMemoryCore = {
    time: {
      timezone: "America/Los_Angeles (UTC-08:00)",
      clockSource: "Canonical Shell / NTP Sync",
      bootTimestamp: bootTime,
      heartbeatIntervalSec: 15,
      alarmSchedulerPolicy: "Durable Alarm + Watchdog Heartbeat",
    },
    space: {
      defaultInstallLocation: "/opt/aios-harness",
      defaultWorktree: "/workspace/aios-worktree",
      defaultWebPort: 3000,
      previewPortRange: "3001-3099",
      d1DatabaseName: "aios_governance_d1",
      artifactOutputDir: "data/generated",
    },
    users: [
      {
        id: "usr-owner-1",
        name: "Jason",
        email: "jason@proximitycapital.us",
        role: "owner",
        canApproveAmendments: true,
        status: "active",
      },
      {
        id: "usr-dev-1",
        name: "Harness Builder",
        email: "builder@aios.local",
        role: "developer",
        canApproveAmendments: false,
        status: "active",
      },
      {
        id: "usr-ops-1",
        name: "Watchdog Operator",
        email: "watchdog@aios.local",
        role: "operator",
        canApproveAmendments: false,
        status: "active",
      },
    ],
    llms: [
      {
        id: "llm-1",
        provider: "Google Gemini",
        modelId: "gemini-4-hydrogen",
        role: "primary_chat",
        gatewayRoute: "ai-gateway/gemini/interactions",
        enabled: true,
      },
      {
        id: "llm-2",
        provider: "Google Gemini Live",
        modelId: "gemini-4-live",
        role: "voice_live",
        gatewayRoute: "ai-gateway/gemini/live-ws",
        enabled: true,
      },
      {
        id: "llm-3",
        provider: "Google Gemini",
        modelId: "gemini-4-neon",
        role: "watchdog_control",
        gatewayRoute: "ai-gateway/gemini/governance",
        enabled: true,
      },
      {
        id: "llm-4",
        provider: "Cloudflare Workers AI",
        modelId: "@cf/meta/llama-3.3-70b-instruct",
        role: "fallback",
        gatewayRoute: "ai-gateway/workers-ai/fallback",
        enabled: true,
      },
    ],
    mcpIntegrations: [
      {
        id: "mcp-d1",
        name: "Cloudflare D1 Governance MCP",
        transport: "streamable_http",
        endpoint: "https://mcp.aios.local/d1-governance",
        scopes: ["d1:read", "d1:amend_proposal", "artifacts:compile"],
        enabled: true,
        requiresWatchdogApproval: true,
      },
      {
        id: "mcp-git",
        name: "GitHub Repo & Worktree MCP",
        transport: "stdio",
        endpoint: "npx @aios/mcp-worktree",
        scopes: ["repo:read", "worktree:branch", "pr:draft"],
        enabled: true,
        requiresWatchdogApproval: true,
      },
      {
        id: "mcp-workspace",
        name: "Google Workspace Tools MCP",
        transport: "sse",
        endpoint: "https://mcp.aios.local/workspace",
        scopes: ["docs:read", "calendar:read"],
        enabled: true,
        requiresWatchdogApproval: false,
      },
    ],
    shellCapabilities: [
      "Deterministic boot hydration from D1",
      "Isolated worktree execution (/workspace/aios-worktree)",
      "Port 3000 primary web harness binding",
      "Watchdog PreToolUse / PostToolUse hook interception",
      "Crash-safe state persistence across shell restarts",
    ],
    harnessCapabilities: [
      "Dynamic Agents.md compilation per profile on boot",
      "Dynamic design.md compilation per profile on boot",
      "11-Class Rule resolution with Global Rule supremacy",
      "Owner Amendment ledger (visibly separate from boot baseline)",
      "First-class Memory & Watchdog full-screen controls",
    ],
  };

  const profiles: ProfileMemoryConfig[] = [
    {
      id: "web",
      name: "Web Profile",
      description: "Browser SPA & edge web runtime rules, responsive shell boundaries, and port 3000 HTTP contracts.",
      runtimeTarget: "Browser / Vite + Express / Cloudflare Workers",
      defaultEntrypoint: "http://0.0.0.0:3000",
      inheritsFrom: "global",
      overridesNote: "Extends Global Rules for web routing, iframe sandboxing, and zero-secret browser bundles.",
      activeDirectives: [
        "Bind web runtime exclusively to Global Space defaultWebPort (3000)",
        "Keep all secrets and LLM calls server-side behind Express/Worker routes",
        "Render Apps full-screen in Canvas and Notifications in compact centered cards",
      ],
    },
    {
      id: "desktop",
      name: "Desktop Profile",
      description: "AI OS Desktop Harness ergonomics, left Admin / right User drawers, desktop icons, and voice PTT footer.",
      runtimeTarget: "AI OS Desktop Shell (1440px baseline)",
      defaultEntrypoint: "aios://desktop/harness",
      inheritsFrom: "global",
      overridesNote: "Extends Global Rules for persistent voice shell, opaque dark-glass drawers, and right-click hover menus.",
      activeDirectives: [
        "Expose Memory and Watchdog as 1st-class Harness buttons opening full-screen pages",
        "Preserve bottom-left Settings Gear (Admin) and bottom-right Hamburger (User) drawers",
        "Maintain opaque dark-glass navy-slate surfaces with tabular numerals and high legibility",
      ],
    },
    {
      id: "project",
      name: "Project Profile",
      description: "Project-scoped memory isolated from Global Harness memory—tracks project goals, readiness concerns, and worktrees.",
      runtimeTarget: "Isolated Project Worktree & Planner/Dev Lab",
      defaultEntrypoint: "/workspace/aios-worktree/<project-slug>",
      inheritsFrom: "global",
      overridesNote: "Never duplicates Global Harness memory; stores only project-specific rules, contracts, and milestones.",
      activeDirectives: [
        "Load Global Rules first, then layer active Project Rules strictly for the selected project slug",
        "Enforce planning readiness gates before scaling concurrent workers",
        "Persist project artifacts independently from Global Harness configuration",
      ],
    },
    {
      id: "harness",
      name: "Harness Profile",
      description: "Bootstrapping, shell survival, and D1-to-Markdown compilation rules for the core AI OS Harness itself.",
      runtimeTarget: "Shell Supervisor + D1 Compiler",
      defaultEntrypoint: "/opt/aios-harness/boot",
      inheritsFrom: "global",
      overridesNote: "Governs how Agents.md and design.md are synthesized on boot before any worker starts.",
      activeDirectives: [
        "Compile Agents.md and design.md from D1 on every boot before accepting agent tasks",
        "Keep boot-generated baseline rules visibly separated from Owner Amendments",
        "Verify Watchdog heartbeat before unlocking autonomous write capabilities",
      ],
    },
    {
      id: "mobile",
      name: "Mobile Profile",
      description: "Touch-first edge sheets, tightened Max Actions Per Screen ceiling, and thumb-reachable voice controls.",
      runtimeTarget: "Mobile Viewport / PWA Shell",
      defaultEntrypoint: "aios://mobile/shell",
      inheritsFrom: "global",
      overridesNote: "Adapts Desktop drawers into full-width edge sheets without mutating Global Rules.",
      activeDirectives: [
        "Enforce 44px minimum touch targets and <=15% sticky chrome height",
        "Promote Hover menus into bottom action sheets automatically",
      ],
    },
  ];

  const rules: MemoryRule[] = [
    {
      id: "rule-glb-001",
      code: "GLB-001",
      ruleClass: "global",
      profileScope: "global",
      title: "Global Rules Prevail Across All Scopes",
      description: "Global rules define system invariants (time, space, security, governance) and supersede conflicting profile, project, or agent directives.",
      justification: "Prevents lower-level project or plugin overrides from destabilizing the AI OS shell or bypassing governance.",
      applyWhen: "Always — evaluated first on boot and on every Watchdog policy check.",
      precedence: 100,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-glb-002",
      code: "GLB-002",
      ruleClass: "global",
      profileScope: "global",
      title: "Centralized D1 Source of Truth for Agents.md & design.md",
      description: "Agents.md and design.md must be compiled from classified D1 tables on boot rather than maintained as ad-hoc monolithic markdown files.",
      justification: "Eliminates drift between Harness (Global) memory and Project memory and guarantees auditable amendments.",
      applyWhen: "On every Harness boot and immediately after any Owner Amendment approval.",
      precedence: 100,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-hrn-001",
      code: "HRN-001",
      ruleClass: "harness",
      profileScope: "harness",
      title: "Shell Survival Before Feature Execution",
      description: "The Harness must guarantee persistent D1 state, port 3000 liveness, and Watchdog readiness before launching workspace agents.",
      justification: "If the shell loses state or crashes during tool execution, higher-level agent workflows become unrecoverable.",
      applyWhen: "During Harness boot, dev-server restart, or worker crash recovery.",
      precedence: 95,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-wdg-001",
      code: "WDG-001",
      ruleClass: "watchdog",
      profileScope: "global",
      title: "Observe vs Enforce Gatekeeper Protocol",
      description: "In Observe mode, Watchdog logs policy anomalies without blocking execution. In Enforce mode, unapproved privileged writes, rule mutations, or worker escalations are halted pending Owner approval.",
      justification: "Gives the owner safe visibility during iteration and hard enforcement during production execution.",
      applyWhen: "Before any PreToolUse mutation, secret access, or concurrency expansion.",
      precedence: 90,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-wks-001",
      code: "WKS-001",
      ruleClass: "workspace",
      profileScope: "desktop",
      title: "Canonical Worktree & Port Isolation",
      description: "All workspace edits occur inside the configured Global Space worktree and serve the primary web interface on defaultWebPort (3000).",
      justification: "Prevents rogue processes from polluting host directories or colliding on random ports.",
      applyWhen: "Whenever a developer workspace, preview server, or sandbox task initializes.",
      precedence: 80,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-prj-001",
      code: "PRJ-001",
      ruleClass: "project",
      profileScope: "project",
      title: "Strict Separation of Project Memory from Global Harness Memory",
      description: "Project profiles store only project-specific objectives, deliverables, and readiness concerns; they inherit Global Rules read-only.",
      justification: "Stops Project sessions from overwriting or duplicating global system capabilities and MCP settings.",
      applyWhen: "When opening or switching projects inside Developer Lab or Project Workspaces.",
      precedence: 75,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-wrk-001",
      code: "WRK-001",
      ruleClass: "worker",
      profileScope: "web",
      title: "Worker Concurrency & Heartbeat Ceiling",
      description: "Workers must report heartbeats every 15 seconds and never exceed the authorized agent concurrency limit or CPU budget.",
      justification: "Protects Cloudflare Workers / shell resources from runaway loops and enforces earned Velocity ceilings.",
      applyWhen: "On worker spawn, scheduled alarm execution, and parallel task dispatch.",
      precedence: 70,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-agt-001",
      code: "AGT-001",
      ruleClass: "agent",
      profileScope: "global",
      title: "Planning Readiness Before Upgrade or Execution",
      description: "Agents must resolve planning concerns and inspect authorized entitlements before pitching upgrades or executing privileged workflows.",
      justification: "Preserves trust by earning Velocity through planning readiness rather than selling upgrades to mask planning gaps.",
      applyWhen: "When an agent evaluates a user business goal or proposes a 24-hour Boost.",
      precedence: 70,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-plg-001",
      code: "PLG-001",
      ruleClass: "plugin",
      profileScope: "web",
      title: "Declarative UI Action Manifest Contract",
      description: "All plugins must declare UI Class (App, Notifications, Menus), Mode, Target, Style Sheet Controls, Data Contracts, and Runbook Gates.",
      justification: "Allows developers and users to safely compose and launch applications on the fly within governed shell boundaries.",
      applyWhen: "When registering, previewing, or dispatching a plugin in the Desktop or Web shell.",
      precedence: 65,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-app-001",
      code: "APP-001",
      ruleClass: "app",
      profileScope: "desktop",
      title: "Full-Screen Canvas for Apps, Compact Canvas for Notifications",
      description: "Class App surfaces open 100% width above the voice footer; Class Notifications open as compact single-action cards; Memory and Watchdog launch from 1st-class Harness buttons.",
      justification: "Keeps critical governance surfaces immediately accessible without digging through nested menus.",
      applyWhen: "Whenever any surface opens in the Desktop or Web UI Shell.",
      precedence: 60,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-vnd-001",
      code: "VND-001",
      ruleClass: "vendor",
      profileScope: "web",
      title: "Server-Side LLM & MCP Gateway Enforcement",
      description: "All LLM inference and external MCP calls must route through server-side gateways with zero API keys exposed in client bundles.",
      justification: "Prevents credential leakage and enables Watchdog observability across model providers.",
      applyWhen: "On every outbound LLM, TTS, Live Voice, or MCP tool invocation.",
      precedence: 60,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    {
      id: "rule-usr-001",
      code: "USR-001",
      ruleClass: "user",
      profileScope: "global",
      title: "Owner Approval Required for Memory Amendments",
      description: "No agent, worker, or operator may silently mutate boot-generated baseline rules; all changes must be recorded as Amendments approved by the Owner.",
      justification: "Maintains a visible, auditable separation between foundational boot rules and live governance changes.",
      applyWhen: "Whenever any rule or Global Memory setting is added, edited, or deprecated.",
      precedence: 50,
      origin: "boot_generated",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "System Boot (AI-OS-Governance)",
      approvedAt: bootTime,
    },
    // Example Owner-Approved Amendment visibly separated from boot baseline
    {
      id: "rule-amd-101",
      code: "DSK-101",
      ruleClass: "app",
      profileScope: "desktop",
      title: "Opaque Dark-Glass Desktop Visual Contract",
      description: "All Desktop Harness overlays, Memory screens, and Watchdog screens must render in opaque dark-glass navy-slate surfaces with emerald primary actions and zero pill-badge clutter.",
      justification: "Owner amendment enforcing cohesive ergonomics across voice, chat, memory, and watchdog views.",
      applyWhen: "On all Desktop profile full-screen overlays and drawers.",
      precedence: 62,
      origin: "owner_amendment",
      status: "active",
      createdAt: bootTime,
      updatedAt: bootTime,
      approvedBy: "Jason (Owner)",
      approvedAt: bootTime,
    },
  ];

  const amendments: MemoryAmendment[] = [
    {
      id: "amd-001",
      targetRuleId: "rule-amd-101",
      ruleClass: "app",
      profileScope: "desktop",
      actionType: "create_rule",
      title: "Opaque Dark-Glass Desktop Visual Contract",
      proposedDescription:
        "All Desktop Harness overlays, Memory screens, and Watchdog screens must render in opaque dark-glass navy-slate surfaces with emerald primary actions and zero pill-badge clutter.",
      proposedJustification:
        "Owner amendment enforcing cohesive ergonomics across voice, chat, memory, and watchdog views.",
      proposedApplyWhen: "On all Desktop profile full-screen overlays and drawers.",
      rationale: "Standardize Desktop profile design.md compilation from D1.",
      proposedBy: "Jason (Owner)",
      status: "approved",
      createdAt: bootTime,
      reviewedBy: "Jason (Owner)",
      reviewedAt: bootTime,
    },
    {
      id: "amd-002",
      targetRuleId: null,
      ruleClass: "worker",
      profileScope: "web",
      actionType: "create_rule",
      title: "Require D1 Schema Hash Check Before Worker Deployment",
      proposedDescription:
        "Edge workers must verify the active D1 governance_rules hash matches the latest compiled Agents.md before accepting production web traffic.",
      proposedJustification:
        "Prevents stale Cloudflare Workers from executing outdated policies after an Owner Amendment.",
      proposedApplyWhen: "On Cloudflare Worker startup and on every Watchdog enforce sweep.",
      rationale: "Proposed by Harness Builder to eliminate config drift between web workers and D1.",
      proposedBy: "Harness Builder",
      status: "pending",
      createdAt: bootTime,
      reviewedBy: null,
      reviewedAt: null,
    },
  ];

  const approvalRequests: WatchdogApprovalRequest[] = [
    {
      id: "req-001",
      category: "memory_amendment",
      title: "Approve Amendment AMD-002 (Worker D1 Hash Check)",
      summary:
        "Harness Builder proposed adding a Worker rule requiring D1 governance hash verification before serving web traffic.",
      requestedBy: "Harness Builder",
      targetResource: "D1 :: governance_rules [worker / web]",
      riskLevel: "medium",
      linkedAmendmentId: "amd-002",
      status: "pending",
      createdAt: bootTime,
      decidedAt: null,
      decidedBy: null,
    },
    {
      id: "req-002",
      category: "mcp_scope",
      title: "Grant write:branch scope to GitHub Worktree MCP",
      summary:
        "Developer Lab requested branch creation permission inside /workspace/aios-worktree for automated plugin scaffolding.",
      requestedBy: "DevLab Worker #2",
      targetResource: "MCP :: GitHub Repo & Worktree MCP",
      riskLevel: "high",
      status: "pending",
      createdAt: bootTime,
      decidedAt: null,
      decidedBy: null,
    },
  ];

  const workers: WatchdogWorkerRecord[] = [
    {
      id: "wkr-boot-01",
      name: "D1 Artifact Compiler Worker",
      role: "Compiles Agents.md & design.md from D1 tables",
      profile: "harness",
      status: "running",
      loadedRuleClasses: ["global", "harness", "watchdog"],
      currentTask: "Watching D1 amendment ledger for recompilation triggers",
      lastHeartbeat: bootTime,
      cpuMsBudget: 50,
    },
    {
      id: "wkr-voice-02",
      name: "Voice & Marketplace Agent Worker",
      role: "Handles Gemini Live voice + governed product entitlements",
      profile: "desktop",
      status: "running",
      loadedRuleClasses: ["global", "agent", "app", "user", "vendor"],
      currentTask: "Serving active AI OS Voice Interface on port 3000",
      lastHeartbeat: bootTime,
      cpuMsBudget: 120,
    },
    {
      id: "wkr-devlab-03",
      name: "Project & Plugin Sandbox Worker",
      role: "Runs isolated Project Lab planner and live browser previews",
      profile: "project",
      status: "running",
      loadedRuleClasses: ["global", "project", "workspace", "plugin", "worker"],
      currentTask: "Isolated worktree ready (/workspace/aios-worktree)",
      lastHeartbeat: bootTime,
      cpuMsBudget: 150,
    },
  ];

  const automations: WatchdogAutomationRule[] = [
    {
      id: "auto-001",
      name: "Auto-Compile Agents.md & design.md on Amendment",
      description: "Recompiles profile-classified markdown artifacts whenever the Owner approves a D1 amendment.",
      trigger: "rule_amendments.status == 'approved'",
      action: "compile_all_profiles_from_d1",
      enabled: true,
      lastTriggeredAt: bootTime,
    },
    {
      id: "auto-002",
      name: "Enforce Global Rule Precedence Guard",
      description: "Blocks any Project or Plugin rule attempting to lower a Global Rule precedence below 100.",
      trigger: "pre_commit_rule_validation",
      action: "reject_precedence_inversion",
      enabled: true,
      lastTriggeredAt: bootTime,
    },
    {
      id: "auto-003",
      name: "Auto-Halt Unresponsive Workers",
      description: "Pauses any worker missing 3 consecutive heartbeats (45s) and opens a Watchdog incident.",
      trigger: "worker.heartbeat_missed >= 3",
      action: "pause_worker_and_notify",
      enabled: true,
      lastTriggeredAt: null,
    },
    {
      id: "auto-004",
      name: "Nightly D1 Snapshot to Shell Storage",
      description: "Writes an immutable JSON/SQL snapshot of Global Memory, Rule Classes, and Amendments.",
      trigger: "cron(0 2 * * *)",
      action: "snapshot_d1_state",
      enabled: false,
      lastTriggeredAt: null,
    },
  ];

  const secrets: WatchdogSecretRecord[] = [
    {
      id: "sec-001",
      label: "Cloudflare D1 Governance Token",
      namespace: "cloudflare.d1",
      category: "worker_credential",
      secretValue: "cf_d1_live_9a82f1b4c7e04d21",
      maskedValue: maskSecret("cf_d1_live_9a82f1b4c7e04d21"),
      lastRotatedAt: bootTime,
      rotatedBy: "Jason (Owner)",
      status: "active",
    },
    {
      id: "sec-002",
      label: "GitHub Worktree MCP Password",
      namespace: "mcp.github-worktree",
      category: "mcp_token",
      secretValue: "ghp_aiosWorktree7391xKp2",
      maskedValue: maskSecret("ghp_aiosWorktree7391xKp2"),
      lastRotatedAt: bootTime,
      rotatedBy: "Jason (Owner)",
      status: "active",
    },
    {
      id: "sec-003",
      label: "Watchdog Webhook Signing Secret",
      namespace: "watchdog.hooks",
      category: "webhook_secret",
      secretValue: "whsec_aios_guard_551290ab",
      maskedValue: maskSecret("whsec_aios_guard_551290ab"),
      lastRotatedAt: bootTime,
      rotatedBy: "System Boot",
      status: "active",
    },
  ];

  const history: WatchdogHistoryEntry[] = [
    {
      id: "hist-001",
      timestamp: bootTime,
      modeAtEvent: "observe",
      category: "memory_boot",
      actor: "Harness Supervisor",
      summary: `Boot sequence ${bootSequenceId} hydrated 11 rule classes from D1 and compiled Agents.md & design.md across all profiles.`,
      outcome: "applied",
    },
    {
      id: "hist-002",
      timestamp: bootTime,
      modeAtEvent: "observe",
      category: "amendment",
      actor: "Jason (Owner)",
      summary: "Approved Owner Amendment AMD-001 (Opaque Dark-Glass Desktop Visual Contract) for Desktop profile.",
      outcome: "approved",
    },
    {
      id: "hist-003",
      timestamp: bootTime,
      modeAtEvent: "observe",
      category: "approval",
      actor: "Harness Builder",
      summary: "Submitted Amendment AMD-002 (Worker D1 Hash Check) to Watchdog approval queue.",
      outcome: "observed",
    },
  ];

  return {
    bootSequenceId,
    bootedAt: bootTime,
    globalMemory,
    profiles,
    rules,
    amendments,
    watchdogMode: "observe",
    lastModeChangeAt: bootTime,
    approvalRequests,
    workers,
    automations,
    secrets,
    history,
  };
}

let state: PersistedD1State = loadOrInitState();

function persistState() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to persist D1 memory state:", err);
  }
}

function compileProfileArtifacts(currentState: PersistedD1State, profile: MemoryProfileId): CompiledArtifacts {
  const activeRules = currentState.rules.filter((r) => r.status === "active");
  const applicableRules = activeRules
    .filter((r) => r.profileScope === "global" || (profile !== "global" && r.profileScope === profile))
    .sort((a, b) => b.precedence - a.precedence || a.code.localeCompare(b.code));

  const bootBaseline = applicableRules.filter((r) => r.origin === "boot_generated");
  const ownerAmendments = applicableRules.filter((r) => r.origin === "owner_amendment");
  const profileObj = currentState.profiles.find((p) => p.id === profile);
  const gm = currentState.globalMemory;

  const formatRuleSection = (list: MemoryRule[]) => {
    if (list.length === 0) return "_No rules recorded in this section yet._\n";
    return list
      .map(
        (r) =>
          `### [${r.code}] ${r.title} (${RULE_CLASS_METADATA[r.ruleClass].label} · Scope: ${r.profileScope} · Precedence: ${r.precedence})\n` +
          `- **Rule:** ${r.description}\n` +
          `- **Justification:** ${r.justification}\n` +
          `- **Apply When:** ${r.applyWhen}\n` +
          `- **Origin:** ${r.origin === "boot_generated" ? "Boot-Generated Baseline" : `Owner Amendment (Approved by ${r.approvedBy || "Owner"})`}\n`
      )
      .join("\n");
  };

  const agentsMd = `# Agents.md — Generated from D1 (${gm.space.d1DatabaseName})
> Profile: **${profile.toUpperCase()}** · Boot ID: \`${currentState.bootSequenceId}\` · Watchdog Mode: **${currentState.watchdogMode.toUpperCase()}**
> Generated At: ${nowIso()}

## 1. Global Memory (Prevails Over All Profiles)
- **Time:** ${gm.time.timezone} · Heartbeat: ${gm.time.heartbeatIntervalSec}s · Policy: ${gm.time.alarmSchedulerPolicy}
- **Space:** Install \`${gm.space.defaultInstallLocation}\` · Worktree \`${gm.space.defaultWorktree}\` · Web Port \`${gm.space.defaultWebPort}\` (Preview: ${gm.space.previewPortRange})
- **Active LLMs:** ${gm.llms.filter((l) => l.enabled).map((l) => `${l.modelId} (${l.role})`).join(", ")}
- **MCP Integrations:** ${gm.mcpIntegrations.filter((m) => m.enabled).map((m) => `${m.name} [${m.scopes.join(", ")}]`).join("; ")}
- **Shell Capabilities:** ${gm.shellCapabilities.join(" | ")}
- **Harness Capabilities:** ${gm.harnessCapabilities.join(" | ")}

${
  profileObj
    ? `## 2. Profile Memory — ${profileObj.name}\n- **Runtime Target:** ${profileObj.runtimeTarget}\n- **Entrypoint:** \`${profileObj.defaultEntrypoint}\`\n- **Inheritance:** Inherits \`global\` (Global Rules prevail)\n- **Directives:**\n${profileObj.activeDirectives.map((d) => `  - ${d}`).join("\n")}\n`
    : `## 2. Profile Scope — Global Root\nApplies across Web, Desktop, Project, Harness, and Mobile profiles.\n`
}
## 3. Boot-Generated Baseline Rules (${bootBaseline.length})
${formatRuleSection(bootBaseline)}
## 4. Owner-Approved Amendments (${ownerAmendments.length})
${formatRuleSection(ownerAmendments)}`;

  const designRules = applicableRules.filter((r) =>
    ["global", "app", "plugin", "workspace", "harness"].includes(r.ruleClass)
  );

  const designMd = `# design.md — Generated from D1 (${gm.space.d1DatabaseName})
> Profile: **${profile.toUpperCase()}** · Boot ID: \`${currentState.bootSequenceId}\`
> Generated At: ${nowIso()}

## 1. Shell & Surface Architecture
- **Primary Web Port:** \`${gm.space.defaultWebPort}\`
- **Desktop Harness Controls:** First-class **Memory** and **Watchdog** buttons open full-screen views; bottom-left Settings Gear opens Left Admin Overlay; bottom-right Hamburger opens Right User Menu.
- **Window Loading Policy:** \`Class: App\` opens full-screen in Canvas; \`Class: Notifications\` opens as a compact centered single-action card.
- **Visual Language:** Opaque dark-glass navy-slate (\`#080e1a\` canvas, \`#0b1322/90\` glass panels, emerald \`#10b981\` primary accents), zero static pill badges, tabular numerals.

## 2. Profile Directives (${profile.toUpperCase()})
${
  profileObj
    ? profileObj.activeDirectives.map((d) => `- ${d}`).join("\n")
    : "- Global design invariants apply uniformly across Web, Desktop, Project, Harness, and Mobile."
}

## 3. Active Design & Shell Governance Rules (${designRules.length})
${designRules
  .map(
    (r) =>
      `- **[${r.code}] ${r.title}** (*${r.origin === "owner_amendment" ? "Owner Amendment" : "Boot Baseline"}*): ${r.description} — _Apply when:_ ${r.applyWhen}`
  )
  .join("\n")}
`;

  return {
    profile,
    generatedAt: nowIso(),
    bootSequenceId: currentState.bootSequenceId,
    agentsMd,
    designMd,
    d1SchemaSql: D1_SCHEMA_SQL,
  };
}

function writeCompiledArtifactsToDisk(currentState: PersistedD1State) {
  try {
    fs.mkdirSync(GENERATED_DIR, { recursive: true });
    for (const profile of ALL_PROFILES) {
      const compiled = compileProfileArtifacts(currentState, profile);
      fs.writeFileSync(path.join(GENERATED_DIR, `Agents.${profile}.md`), compiled.agentsMd, "utf-8");
      fs.writeFileSync(path.join(GENERATED_DIR, `design.${profile}.md`), compiled.designMd, "utf-8");
    }
    fs.writeFileSync(path.join(GENERATED_DIR, "schema.d1.sql"), D1_SCHEMA_SQL, "utf-8");
  } catch (err) {
    console.error("Failed to write compiled D1 markdown artifacts:", err);
  }
}

function loadOrInitState(): PersistedD1State {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as PersistedD1State;
      if (parsed && parsed.globalMemory && Array.isArray(parsed.rules)) {
        // Re-compile artifacts on boot so Agents.md & design.md are always fresh on boot
        parsed.bootSequenceId = `boot-${Date.now().toString(36)}`;
        parsed.bootedAt = nowIso();
        parsed.globalMemory.time.bootTimestamp = parsed.bootedAt;
        writeCompiledArtifactsToDisk(parsed);
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Re-initializing D1 memory state on boot:", err);
  }
  const fresh = createBootState();
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(fresh, null, 2), "utf-8");
  } catch {
    // Ignore write failure in read-only env
  }
  writeCompiledArtifactsToDisk(fresh);
  return fresh;
}

function appendHistory(entry: Omit<WatchdogHistoryEntry, "id" | "timestamp" | "modeAtEvent">) {
  state.history.unshift({
    id: `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso(),
    modeAtEvent: state.watchdogMode,
    ...entry,
  });
  if (state.history.length > 100) {
    state.history = state.history.slice(0, 100);
  }
}

export function getMemoryWatchdogSnapshot(): MemoryWatchdogSnapshot {
  const compiledByProfile = {} as Record<MemoryProfileId, CompiledArtifacts>;
  for (const profile of ALL_PROFILES) {
    compiledByProfile[profile] = compileProfileArtifacts(state, profile);
  }

  return {
    bootSequenceId: state.bootSequenceId,
    bootedAt: state.bootedAt,
    d1StoragePath: "data/aios-d1-memory.json (D1-compatible SQL schema)",
    globalMemory: state.globalMemory,
    profiles: state.profiles,
    rules: state.rules,
    amendments: state.amendments,
    watchdog: {
      mode: state.watchdogMode,
      lastModeChangeAt: state.lastModeChangeAt,
      approvalRequests: state.approvalRequests,
      workers: state.workers,
      automations: state.automations,
      secrets: state.secrets,
      history: state.history,
    },
    compiledByProfile,
    cloudflareMatrix: CLOUDFLARE_MATRIX,
  };
}

export function recompileBootArtifacts(actor = "Jason (Owner)"): MemoryWatchdogSnapshot {
  state.bootSequenceId = `boot-${Date.now().toString(36)}`;
  state.bootedAt = nowIso();
  state.globalMemory.time.bootTimestamp = state.bootedAt;
  writeCompiledArtifactsToDisk(state);
  appendHistory({
    category: "memory_boot",
    actor,
    summary: `Recompiled Agents.md and design.md from D1 across all ${ALL_PROFILES.length} profiles (${state.bootSequenceId}).`,
    outcome: "applied",
  });
  persistState();
  return getMemoryWatchdogSnapshot();
}

export function proposeMemoryAmendment(input: {
  ruleClass: MemoryRuleClass;
  profileScope: MemoryProfileId;
  actionType?: MemoryAmendment["actionType"];
  targetRuleId?: string | null;
  title: string;
  description: string;
  justification: string;
  applyWhen: string;
  rationale: string;
  proposedBy?: string;
  autoApproveAsOwner?: boolean;
}): { amendment: MemoryAmendment; snapshot: MemoryWatchdogSnapshot } {
  const now = nowIso();
  const amdId = `amd-${String(state.amendments.length + 1).padStart(3, "0")}`;
  const amendment: MemoryAmendment = {
    id: amdId,
    targetRuleId: input.targetRuleId || null,
    ruleClass: input.ruleClass,
    profileScope: input.profileScope,
    actionType: input.actionType || "create_rule",
    title: input.title.trim(),
    proposedDescription: input.description.trim(),
    proposedJustification: input.justification.trim(),
    proposedApplyWhen: input.applyWhen.trim(),
    rationale: input.rationale.trim() || "Recorded via Centralized Memory Governance.",
    proposedBy: input.proposedBy || "Jason (Owner)",
    status: "pending",
    createdAt: now,
    reviewedBy: null,
    reviewedAt: null,
  };

  state.amendments.unshift(amendment);

  const reqId = `req-${String(state.approvalRequests.length + 1).padStart(3, "0")}`;
  state.approvalRequests.unshift({
    id: reqId,
    category: "memory_amendment",
    title: `Approve Amendment ${amdId.toUpperCase()} (${amendment.title})`,
    summary: `${amendment.proposedBy} proposed a ${amendment.ruleClass} rule for profile "${amendment.profileScope}". Rationale: ${amendment.rationale}`,
    requestedBy: amendment.proposedBy,
    targetResource: `D1 :: governance_rules [${amendment.ruleClass} / ${amendment.profileScope}]`,
    riskLevel: amendment.ruleClass === "global" || amendment.ruleClass === "watchdog" ? "high" : "medium",
    linkedAmendmentId: amdId,
    status: "pending",
    createdAt: now,
    decidedAt: null,
    decidedBy: null,
  });

  appendHistory({
    category: "amendment",
    actor: amendment.proposedBy,
    summary: `Proposed amendment ${amdId.toUpperCase()} (${amendment.title}) in ${amendment.ruleClass} / ${amendment.profileScope}.`,
    outcome: "observed",
  });

  if (input.autoApproveAsOwner) {
    reviewMemoryAmendment(amdId, true, "Jason (Owner)");
  } else {
    persistState();
  }

  return { amendment, snapshot: getMemoryWatchdogSnapshot() };
}

export function reviewMemoryAmendment(
  amendmentId: string,
  approve: boolean,
  reviewer = "Jason (Owner)"
): MemoryWatchdogSnapshot {
  const amd = state.amendments.find((a) => a.id === amendmentId);
  if (!amd) throw new Error(`Amendment ${amendmentId} not found.`);
  if (amd.status !== "pending") {
    return getMemoryWatchdogSnapshot();
  }

  const now = nowIso();
  amd.status = approve ? "approved" : "rejected";
  amd.reviewedBy = reviewer;
  amd.reviewedAt = now;

  // Sync any linked Watchdog approval request
  for (const req of state.approvalRequests) {
    if (req.linkedAmendmentId === amendmentId && req.status === "pending") {
      req.status = approve ? "approved" : "denied";
      req.decidedAt = now;
      req.decidedBy = reviewer;
    }
  }

  if (approve) {
    const classMeta = RULE_CLASS_METADATA[amd.ruleClass];
    if (amd.targetRuleId) {
      const existing = state.rules.find((r) => r.id === amd.targetRuleId);
      if (existing) {
        if (amd.actionType === "deprecate_rule") {
          existing.status = "deprecated";
        } else {
          existing.title = amd.title;
          existing.description = amd.proposedDescription;
          existing.justification = amd.proposedJustification;
          existing.applyWhen = amd.proposedApplyWhen;
          existing.origin = "owner_amendment";
        }
        existing.updatedAt = now;
        existing.approvedBy = reviewer;
        existing.approvedAt = now;
      }
    } else {
      const classCount = state.rules.filter((r) => r.ruleClass === amd.ruleClass).length + 101;
      const newRule: MemoryRule = {
        id: `rule-amd-${Date.now().toString(36)}`,
        code: `${classMeta.shortCode}-${classCount}`,
        ruleClass: amd.ruleClass,
        profileScope: amd.profileScope,
        title: amd.title,
        description: amd.proposedDescription,
        justification: amd.proposedJustification,
        applyWhen: amd.proposedApplyWhen,
        precedence: classMeta.precedence,
        origin: "owner_amendment",
        status: "active",
        createdAt: now,
        updatedAt: now,
        approvedBy: reviewer,
        approvedAt: now,
      };
      state.rules.push(newRule);
    }

    const autoCompile = state.automations.find((a) => a.id === "auto-001");
    if (autoCompile?.enabled) {
      autoCompile.lastTriggeredAt = now;
      writeCompiledArtifactsToDisk(state);
    }
  }

  appendHistory({
    category: "amendment",
    actor: reviewer,
    summary: `${approve ? "Approved" : "Rejected"} amendment ${amd.id.toUpperCase()} (${amd.title}).`,
    outcome: approve ? "approved" : "denied",
  });

  persistState();
  return getMemoryWatchdogSnapshot();
}

export function updateGlobalMemoryCore(
  updates: {
    space?: Partial<GlobalMemoryCore["space"]>;
    time?: Partial<GlobalMemoryCore["time"]>;
    toggleMcpId?: string;
    toggleLlmId?: string;
    addShellCapability?: string;
    addHarnessCapability?: string;
  },
  actor = "Jason (Owner)"
): MemoryWatchdogSnapshot {
  const changes: string[] = [];

  if (updates.space) {
    state.globalMemory.space = { ...state.globalMemory.space, ...updates.space };
    changes.push("Space configuration");
  }
  if (updates.time) {
    state.globalMemory.time = { ...state.globalMemory.time, ...updates.time };
    changes.push("Time configuration");
  }
  if (updates.toggleMcpId) {
    const mcp = state.globalMemory.mcpIntegrations.find((m) => m.id === updates.toggleMcpId);
    if (mcp) {
      mcp.enabled = !mcp.enabled;
      changes.push(`MCP ${mcp.name} -> ${mcp.enabled ? "enabled" : "disabled"}`);
    }
  }
  if (updates.toggleLlmId) {
    const llm = state.globalMemory.llms.find((l) => l.id === updates.toggleLlmId);
    if (llm) {
      llm.enabled = !llm.enabled;
      changes.push(`LLM ${llm.modelId} -> ${llm.enabled ? "enabled" : "disabled"}`);
    }
  }
  if (updates.addShellCapability && updates.addShellCapability.trim()) {
    state.globalMemory.shellCapabilities.push(updates.addShellCapability.trim());
    changes.push("Added shell capability");
  }
  if (updates.addHarnessCapability && updates.addHarnessCapability.trim()) {
    state.globalMemory.harnessCapabilities.push(updates.addHarnessCapability.trim());
    changes.push("Added harness capability");
  }

  if (changes.length > 0) {
    const now = nowIso();
    state.amendments.unshift({
      id: `amd-${String(state.amendments.length + 1).padStart(3, "0")}`,
      targetRuleId: null,
      ruleClass: "global",
      profileScope: "global",
      actionType: "global_memory_update",
      title: `Global Memory Update: ${changes.join(", ")}`,
      proposedDescription: `Owner updated Global Memory (${changes.join("; ")}).`,
      proposedJustification: "Direct Owner amendment to canonical Global Memory registry.",
      proposedApplyWhen: "Immediately across all profiles on next compilation.",
      rationale: "Owner Global Memory configuration change.",
      proposedBy: actor,
      status: "approved",
      createdAt: now,
      reviewedBy: actor,
      reviewedAt: now,
    });
    writeCompiledArtifactsToDisk(state);
    appendHistory({
      category: "amendment",
      actor,
      summary: `Updated Global Memory: ${changes.join("; ")}.`,
      outcome: "applied",
    });
    persistState();
  }

  return getMemoryWatchdogSnapshot();
}

export function setWatchdogMode(mode: WatchdogMode, actor = "Jason (Owner)"): MemoryWatchdogSnapshot {
  if (state.watchdogMode !== mode) {
    state.watchdogMode = mode;
    state.lastModeChangeAt = nowIso();
    appendHistory({
      category: "mode_change",
      actor,
      summary: `Watchdog mode switched to ${mode.toUpperCase()}.`,
      outcome: "applied",
    });
    persistState();
  }
  return getMemoryWatchdogSnapshot();
}

export function decideApprovalRequest(
  requestId: string,
  decision: "approved" | "denied",
  actor = "Jason (Owner)"
): MemoryWatchdogSnapshot {
  const req = state.approvalRequests.find((r) => r.id === requestId);
  if (!req) throw new Error(`Approval request ${requestId} not found.`);
  if (req.status !== "pending") return getMemoryWatchdogSnapshot();

  if (req.linkedAmendmentId) {
    return reviewMemoryAmendment(req.linkedAmendmentId, decision === "approved", actor);
  }

  req.status = decision;
  req.decidedAt = nowIso();
  req.decidedBy = actor;

  appendHistory({
    category: "approval",
    actor,
    summary: `${decision === "approved" ? "Approved" : "Denied"} request ${req.id.toUpperCase()}: ${req.title}.`,
    outcome: decision,
  });
  persistState();
  return getMemoryWatchdogSnapshot();
}

export function updateWorkerStatus(
  workerId: string,
  status: WatchdogWorkerRecord["status"],
  actor = "Jason (Owner)"
): MemoryWatchdogSnapshot {
  const worker = state.workers.find((w) => w.id === workerId);
  if (!worker) throw new Error(`Worker ${workerId} not found.`);

  worker.status = status;
  worker.lastHeartbeat = nowIso();
  appendHistory({
    category: "worker",
    actor,
    summary: `Set worker "${worker.name}" (${worker.id}) status to ${status.toUpperCase()}.`,
    outcome: "applied",
  });
  persistState();
  return getMemoryWatchdogSnapshot();
}

export function toggleAutomationRule(
  automationId: string,
  enabled?: boolean,
  actor = "Jason (Owner)"
): MemoryWatchdogSnapshot {
  const rule = state.automations.find((a) => a.id === automationId);
  if (!rule) throw new Error(`Automation ${automationId} not found.`);

  rule.enabled = typeof enabled === "boolean" ? enabled : !rule.enabled;
  if (rule.enabled) {
    rule.lastTriggeredAt = nowIso();
  }
  appendHistory({
    category: "automation",
    actor,
    summary: `${rule.enabled ? "Enabled" : "Disabled"} automation "${rule.name}".`,
    outcome: "applied",
  });
  persistState();
  return getMemoryWatchdogSnapshot();
}

export function manageVaultSecret(input: {
  action: "create" | "rotate" | "revoke";
  secretId?: string;
  label?: string;
  namespace?: string;
  category?: WatchdogSecretRecord["category"];
  secretValue?: string;
  actor?: string;
}): MemoryWatchdogSnapshot {
  const actor = input.actor || "Jason (Owner)";
  const now = nowIso();

  if (input.action === "create") {
    if (!input.label?.trim() || !input.secretValue?.trim()) {
      throw new Error("Label and password/secret value are required.");
    }
    const val = input.secretValue.trim();
    const record: WatchdogSecretRecord = {
      id: `sec-${String(state.secrets.length + 1).padStart(3, "0")}`,
      label: input.label.trim(),
      namespace: input.namespace?.trim() || "workspace.custom",
      category: input.category || "service_password",
      secretValue: val,
      maskedValue: maskSecret(val),
      lastRotatedAt: now,
      rotatedBy: actor,
      status: "active",
    };
    state.secrets.unshift(record);
    appendHistory({
      category: "vault",
      actor,
      summary: `Stored new vault credential "${record.label}" in ${record.namespace}.`,
      outcome: "applied",
    });
  } else if (input.action === "rotate") {
    const target = state.secrets.find(
      (s) => s.id === input.secretId || (input.label && s.label.toLowerCase().includes(input.label.toLowerCase()))
    );
    if (!target) throw new Error("Target vault credential not found.");
    const nextSecret =
      input.secretValue?.trim() ||
      `aios_${crypto.randomBytes(10).toString("hex")}`;
    target.secretValue = nextSecret;
    target.maskedValue = maskSecret(nextSecret);
    target.lastRotatedAt = now;
    target.rotatedBy = actor;
    target.status = "active";
    appendHistory({
      category: "vault",
      actor,
      summary: `Rotated credential "${target.label}" (${target.id}).`,
      outcome: "applied",
    });
  } else if (input.action === "revoke") {
    const target = state.secrets.find((s) => s.id === input.secretId);
    if (!target) throw new Error("Target vault credential not found.");
    target.status = "revoked";
    target.lastRotatedAt = now;
    target.rotatedBy = actor;
    appendHistory({
      category: "vault",
      actor,
      summary: `Revoked credential "${target.label}" (${target.id}).`,
      outcome: "applied",
    });
  }

  persistState();
  return getMemoryWatchdogSnapshot();
}

// ============================================================================
// Watchdog Direct Chat Tools for Gemini Interactions API
// ============================================================================

export const WATCHDOG_CHAT_TOOLS = [
  {
    type: "function" as const,
    name: "set_watchdog_mode",
    description: "Switch the Watchdog governance engine between 'observe' mode and 'enforce' mode.",
    parameters: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["observe", "enforce"] },
      },
      required: ["mode"],
    },
  },
  {
    type: "function" as const,
    name: "approve_or_deny_request",
    description: "Approve or deny a pending Watchdog approval request or memory amendment by ID (or 'all' to approve all pending requests).",
    parameters: {
      type: "object",
      properties: {
        requestId: { type: "string", description: "Request ID (e.g. req-001), amendment ID (e.g. amd-002), or 'all'." },
        decision: { type: "string", enum: ["approved", "denied"] },
      },
      required: ["requestId", "decision"],
    },
  },
  {
    type: "function" as const,
    name: "propose_memory_rule",
    description: "Create a new classified governance rule amendment in Centralized D1 Memory and optionally approve it immediately as Owner.",
    parameters: {
      type: "object",
      properties: {
        ruleClass: {
          type: "string",
          enum: ["global", "project", "worker", "agent", "workspace", "plugin", "harness", "app", "watchdog", "vendor", "user"],
        },
        profileScope: {
          type: "string",
          enum: ["global", "web", "desktop", "project", "harness", "mobile"],
        },
        title: { type: "string" },
        description: { type: "string" },
        justification: { type: "string" },
        applyWhen: { type: "string" },
        autoApproveAsOwner: { type: "boolean" },
      },
      required: ["ruleClass", "profileScope", "title", "description", "justification", "applyWhen"],
    },
  },
  {
    type: "function" as const,
    name: "update_global_space_or_time",
    description: "Update Global Memory Space (install location, worktree, default web port) or Time (timezone, heartbeat interval).",
    parameters: {
      type: "object",
      properties: {
        defaultInstallLocation: { type: "string" },
        defaultWorktree: { type: "string" },
        defaultWebPort: { type: "number" },
        timezone: { type: "string" },
      },
    },
  },
  {
    type: "function" as const,
    name: "control_worker",
    description: "Pause, resume (running), or halt a Watchdog-monitored worker.",
    parameters: {
      type: "object",
      properties: {
        workerId: { type: "string", description: "Worker ID (e.g. wkr-boot-01, wkr-voice-02, wkr-devlab-03)." },
        status: { type: "string", enum: ["running", "paused", "halted"] },
      },
      required: ["workerId", "status"],
    },
  },
  {
    type: "function" as const,
    name: "toggle_automation",
    description: "Enable or disable a Watchdog governance automation rule by ID.",
    parameters: {
      type: "object",
      properties: {
        automationId: { type: "string", description: "Automation ID (e.g. auto-001, auto-002, auto-003, auto-004)." },
        enabled: { type: "boolean" },
      },
      required: ["automationId", "enabled"],
    },
  },
  {
    type: "function" as const,
    name: "manage_vault_password",
    description: "Create, rotate, or revoke a password or credential in the Watchdog Password Vault.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["create", "rotate", "revoke"] },
        secretId: { type: "string" },
        label: { type: "string" },
        namespace: { type: "string" },
        secretValue: { type: "string" },
      },
      required: ["action"],
    },
  },
  {
    type: "function" as const,
    name: "recompile_boot_artifacts",
    description: "Trigger D1 boot compilation to regenerate Agents.md and design.md across all profiles immediately.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
];

export function executeWatchdogChatTool(
  name: string,
  args: Record<string, unknown>
): { summary: string; result: Record<string, unknown>; snapshot: MemoryWatchdogSnapshot } {
  if (name === "set_watchdog_mode") {
    const mode = args.mode === "enforce" ? "enforce" : "observe";
    const snapshot = setWatchdogMode(mode, "Jason (Watchdog Chat)");
    return {
      summary: `Switched Watchdog to ${mode.toUpperCase()} mode`,
      result: { ok: true, mode },
      snapshot,
    };
  }

  if (name === "approve_or_deny_request") {
    const targetId = String(args.requestId || "").trim().toLowerCase();
    const decision = args.decision === "denied" ? "denied" : "approved";
    if (targetId === "all") {
      const pending = state.approvalRequests.filter((r) => r.status === "pending");
      for (const req of pending) {
        decideApprovalRequest(req.id, decision, "Jason (Watchdog Chat)");
      }
      const snapshot = getMemoryWatchdogSnapshot();
      return {
        summary: `${decision === "approved" ? "Approved" : "Denied"} ${pending.length} pending request(s)`,
        result: { ok: true, count: pending.length, decision },
        snapshot,
      };
    }
    const matchedReq = state.approvalRequests.find(
      (r) => r.id.toLowerCase() === targetId || r.linkedAmendmentId?.toLowerCase() === targetId
    );
    if (matchedReq) {
      const snapshot = decideApprovalRequest(matchedReq.id, decision, "Jason (Watchdog Chat)");
      return {
        summary: `${decision === "approved" ? "Approved" : "Denied"} ${matchedReq.id.toUpperCase()}`,
        result: { ok: true, requestId: matchedReq.id, decision },
        snapshot,
      };
    }
    const matchedAmd = state.amendments.find((a) => a.id.toLowerCase() === targetId);
    if (matchedAmd) {
      const snapshot = reviewMemoryAmendment(matchedAmd.id, decision === "approved", "Jason (Watchdog Chat)");
      return {
        summary: `${decision === "approved" ? "Approved" : "Denied"} amendment ${matchedAmd.id.toUpperCase()}`,
        result: { ok: true, amendmentId: matchedAmd.id, decision },
        snapshot,
      };
    }
    return {
      summary: `No pending request matched "${targetId}"`,
      result: { ok: false, error: `Request or amendment "${targetId}" not found.` },
      snapshot: getMemoryWatchdogSnapshot(),
    };
  }

  if (name === "propose_memory_rule") {
    const ruleClass = String(args.ruleClass || "project") as MemoryRuleClass;
    const profileScope = String(args.profileScope || "global") as MemoryProfileId;
    const { amendment, snapshot } = proposeMemoryAmendment({
      ruleClass: RULE_CLASS_METADATA[ruleClass] ? ruleClass : "project",
      profileScope: ALL_PROFILES.includes(profileScope) ? profileScope : "global",
      title: String(args.title || "Untitled Governance Rule"),
      description: String(args.description || ""),
      justification: String(args.justification || "Recorded via Watchdog Direct Chat"),
      applyWhen: String(args.applyWhen || "When matching class and profile execute"),
      rationale: "Created via Watchdog Direct Chat",
      proposedBy: "Jason (Watchdog Chat)",
      autoApproveAsOwner: Boolean(args.autoApproveAsOwner ?? true),
    });
    return {
      summary: `Recorded ${amendment.status} rule "${amendment.title}" (${amendment.ruleClass}/${amendment.profileScope})`,
      result: { ok: true, amendmentId: amendment.id, status: amendment.status },
      snapshot,
    };
  }

  if (name === "update_global_space_or_time") {
    const spacePatch: Partial<GlobalMemoryCore["space"]> = {};
    const timePatch: Partial<GlobalMemoryCore["time"]> = {};
    if (typeof args.defaultInstallLocation === "string") spacePatch.defaultInstallLocation = args.defaultInstallLocation;
    if (typeof args.defaultWorktree === "string") spacePatch.defaultWorktree = args.defaultWorktree;
    if (typeof args.defaultWebPort === "number") spacePatch.defaultWebPort = args.defaultWebPort;
    if (typeof args.timezone === "string") timePatch.timezone = args.timezone;
    const snapshot = updateGlobalMemoryCore(
      {
        space: Object.keys(spacePatch).length ? spacePatch : undefined,
        time: Object.keys(timePatch).length ? timePatch : undefined,
      },
      "Jason (Watchdog Chat)"
    );
    return {
      summary: "Updated Global Memory Space/Time registry & recompiled artifacts",
      result: { ok: true, space: snapshot.globalMemory.space, time: snapshot.globalMemory.time },
      snapshot,
    };
  }

  if (name === "control_worker") {
    const workerId = String(args.workerId || "");
    const status = (args.status === "paused" || args.status === "halted" ? args.status : "running") as WatchdogWorkerRecord["status"];
    try {
      const snapshot = updateWorkerStatus(workerId, status, "Jason (Watchdog Chat)");
      return {
        summary: `Set worker ${workerId} -> ${status}`,
        result: { ok: true, workerId, status },
        snapshot,
      };
    } catch (err) {
      return {
        summary: `Worker update failed: ${err instanceof Error ? err.message : "unknown"}`,
        result: { ok: false, error: err instanceof Error ? err.message : "Worker not found" },
        snapshot: getMemoryWatchdogSnapshot(),
      };
    }
  }

  if (name === "toggle_automation") {
    const automationId = String(args.automationId || "");
    const enabled = Boolean(args.enabled);
    try {
      const snapshot = toggleAutomationRule(automationId, enabled, "Jason (Watchdog Chat)");
      return {
        summary: `${enabled ? "Enabled" : "Disabled"} automation ${automationId}`,
        result: { ok: true, automationId, enabled },
        snapshot,
      };
    } catch (err) {
      return {
        summary: `Automation toggle failed`,
        result: { ok: false, error: err instanceof Error ? err.message : "Automation not found" },
        snapshot: getMemoryWatchdogSnapshot(),
      };
    }
  }

  if (name === "manage_vault_password") {
    const action = (args.action === "create" || args.action === "revoke" ? args.action : "rotate") as "create" | "rotate" | "revoke";
    try {
      const snapshot = manageVaultSecret({
        action,
        secretId: typeof args.secretId === "string" ? args.secretId : undefined,
        label: typeof args.label === "string" ? args.label : undefined,
        namespace: typeof args.namespace === "string" ? args.namespace : undefined,
        secretValue: typeof args.secretValue === "string" ? args.secretValue : undefined,
        actor: "Jason (Watchdog Chat)",
      });
      return {
        summary: `Vault password action "${action}" completed`,
        result: { ok: true, action },
        snapshot,
      };
    } catch (err) {
      return {
        summary: `Vault action failed`,
        result: { ok: false, error: err instanceof Error ? err.message : "Vault error" },
        snapshot: getMemoryWatchdogSnapshot(),
      };
    }
  }

  if (name === "recompile_boot_artifacts") {
    const snapshot = recompileBootArtifacts("Jason (Watchdog Chat)");
    return {
      summary: `Recompiled Agents.md & design.md (${snapshot.bootSequenceId})`,
      result: { ok: true, bootSequenceId: snapshot.bootSequenceId },
      snapshot,
    };
  }

  return {
    summary: `Unknown tool ${name}`,
    result: { ok: false, error: `Unknown tool ${name}` },
    snapshot: getMemoryWatchdogSnapshot(),
  };
}

export function buildWatchdogSystemInstruction(snapshot: MemoryWatchdogSnapshot): string {
  const pendingReqs = snapshot.watchdog.approvalRequests.filter((r) => r.status === "pending");
  return `You are the AI OS Watchdog — the direct governance, centralized memory, and shell-survival control plane for Owner Jason.
You have real tool access to modify Watchdog mode (observe/enforce), approve/deny requests and amendments, propose or record classified D1 memory rules across all 11 classes (global, harness, watchdog, workspace, project, worker, agent, plugin, app, vendor, user), update Global Memory Space/Time, pause/resume/halt workers, toggle automation policies, manage passwords in the Watchdog Vault, and recompile Agents.md and design.md from D1.

CURRENT LIVE SYSTEM STATE:
- Watchdog Mode: ${snapshot.watchdog.mode.toUpperCase()}
- Boot Sequence: ${snapshot.bootSequenceId} (Port ${snapshot.globalMemory.space.defaultWebPort}, Worktree ${snapshot.globalMemory.space.defaultWorktree})
- Active Rules: ${snapshot.rules.filter((r) => r.status === "active").length} (${snapshot.rules.filter((r) => r.origin === "owner_amendment").length} Owner Amendments)
- Pending Approvals (${pendingReqs.length}): ${pendingReqs.map((r) => `${r.id}: ${r.title}`).join(" | ") || "None"}
- Workers: ${snapshot.watchdog.workers.map((w) => `${w.id} (${w.name}: ${w.status})`).join(" | ")}
- Automations: ${snapshot.watchdog.automations.map((a) => `${a.id} (${a.name}: ${a.enabled ? "ON" : "OFF"})`).join(" | ")}
- Vault Secrets: ${snapshot.watchdog.secrets.map((s) => `${s.id} (${s.label}: ${s.status})`).join(" | ")}

OPERATING RULES:
- Execute the requested action directly with tools whenever the Owner asks to change mode, approve requests, add rules, control workers/automations, rotate/add passwords, or recompile Agents.md/design.md.
- Never leak full raw secret values in chat prose; confirm vault mutations by ID and label.
- Keep responses sharp, operational, and concise (2-5 sentences).`;
}
