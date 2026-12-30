export type MemoryRuleClass =
  | "global"
  | "project"
  | "worker"
  | "agent"
  | "workspace"
  | "plugin"
  | "harness"
  | "app"
  | "watchdog"
  | "vendor"
  | "user";

export type MemoryProfileId =
  | "global"
  | "web"
  | "desktop"
  | "project"
  | "harness"
  | "mobile";

export type RuleOrigin = "boot_generated" | "owner_amendment";
export type RuleStatus = "active" | "pending_amendment" | "deprecated";

export interface MemoryRule {
  id: string;
  code: string;
  ruleClass: MemoryRuleClass;
  profileScope: MemoryProfileId;
  title: string;
  description: string;
  justification: string;
  applyWhen: string;
  precedence: number; // Global rules = 100 (always prevail)
  origin: RuleOrigin;
  status: RuleStatus;
  createdAt: string;
  updatedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface MemoryAmendment {
  id: string;
  targetRuleId: string | null; // null if proposing a brand-new rule
  ruleClass: MemoryRuleClass;
  profileScope: MemoryProfileId;
  actionType: "create_rule" | "modify_rule" | "deprecate_rule" | "global_memory_update";
  title: string;
  proposedDescription: string;
  proposedJustification: string;
  proposedApplyWhen: string;
  rationale: string;
  proposedBy: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface GlobalMemoryTimeConfig {
  timezone: string;
  clockSource: string;
  bootTimestamp: string;
  heartbeatIntervalSec: number;
  alarmSchedulerPolicy: string;
}

export interface GlobalMemorySpaceConfig {
  defaultInstallLocation: string;
  defaultWorktree: string;
  defaultWebPort: number;
  previewPortRange: string;
  d1DatabaseName: string;
  artifactOutputDir: string;
}

export interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "developer" | "operator";
  canApproveAmendments: boolean;
  status: "active" | "suspended";
}

export interface ManagedLLMRecord {
  id: string;
  provider: string;
  modelId: string;
  role: "primary_chat" | "watchdog_control" | "voice_live" | "fallback";
  gatewayRoute: string;
  enabled: boolean;
}

export interface ManagedMCPIntegration {
  id: string;
  name: string;
  transport: "stdio" | "sse" | "streamable_http";
  endpoint: string;
  scopes: string[];
  enabled: boolean;
  requiresWatchdogApproval: boolean;
}

export interface GlobalMemoryCore {
  time: GlobalMemoryTimeConfig;
  space: GlobalMemorySpaceConfig;
  users: ManagedUserRecord[];
  llms: ManagedLLMRecord[];
  mcpIntegrations: ManagedMCPIntegration[];
  shellCapabilities: string[];
  harnessCapabilities: string[];
}

export interface ProfileMemoryConfig {
  id: Exclude<MemoryProfileId, "global">;
  name: string;
  description: string;
  runtimeTarget: string;
  defaultEntrypoint: string;
  inheritsFrom: "global";
  overridesNote: string;
  activeDirectives: string[];
}

export interface CompiledArtifacts {
  profile: MemoryProfileId;
  generatedAt: string;
  bootSequenceId: string;
  agentsMd: string;
  designMd: string;
  d1SchemaSql: string;
}

export type WatchdogMode = "observe" | "enforce";

export interface WatchdogApprovalRequest {
  id: string;
  category: "memory_amendment" | "worker_escalation" | "mcp_scope" | "shell_command" | "secret_rotation";
  title: string;
  summary: string;
  requestedBy: string;
  targetResource: string;
  riskLevel: "low" | "medium" | "high";
  linkedAmendmentId?: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
}

export interface WatchdogWorkerRecord {
  id: string;
  name: string;
  role: string;
  profile: MemoryProfileId;
  status: "running" | "paused" | "halted";
  loadedRuleClasses: MemoryRuleClass[];
  currentTask: string;
  lastHeartbeat: string;
  cpuMsBudget: number;
}

export interface WatchdogAutomationRule {
  id: string;
  name: string;
  description: string;
  trigger: string;
  action: string;
  enabled: boolean;
  lastTriggeredAt: string | null;
}

export interface WatchdogSecretRecord {
  id: string;
  label: string;
  namespace: string;
  category: "mcp_token" | "worker_credential" | "service_password" | "webhook_secret";
  maskedValue: string;
  secretValue: string;
  lastRotatedAt: string;
  rotatedBy: string;
  status: "active" | "revoked";
}

export interface WatchdogHistoryEntry {
  id: string;
  timestamp: string;
  modeAtEvent: WatchdogMode;
  category: "mode_change" | "memory_boot" | "amendment" | "approval" | "worker" | "automation" | "vault" | "watchdog_chat";
  actor: string;
  summary: string;
  outcome: "applied" | "blocked" | "observed" | "approved" | "denied";
}

export interface CloudflareCapabilityRow {
  layer: string;
  cloudflareProvides: string;
  aiosBuildsOnTop: string;
  foundationStatus: "ready_in_shell" | "needs_d1_binding" | "active_runtime";
}

export interface MemoryWatchdogSnapshot {
  bootSequenceId: string;
  bootedAt: string;
  d1StoragePath: string;
  globalMemory: GlobalMemoryCore;
  profiles: ProfileMemoryConfig[];
  rules: MemoryRule[];
  amendments: MemoryAmendment[];
  watchdog: {
    mode: WatchdogMode;
    lastModeChangeAt: string;
    approvalRequests: WatchdogApprovalRequest[];
    workers: WatchdogWorkerRecord[];
    automations: WatchdogAutomationRule[];
    secrets: WatchdogSecretRecord[];
    history: WatchdogHistoryEntry[];
  };
  compiledByProfile: Record<MemoryProfileId, CompiledArtifacts>;
  cloudflareMatrix: CloudflareCapabilityRow[];
}

export interface WatchdogChatTurnResponse {
  reply: string;
  executedTools: Array<{ name: string; summary: string }>;
  snapshot: MemoryWatchdogSnapshot;
}

export const RULE_CLASS_METADATA: Record<
  MemoryRuleClass,
  { label: string; shortCode: string; scopeDescription: string; precedence: number }
> = {
  global: {
    label: "Global Rules",
    shortCode: "GLB",
    scopeDescription: "System-wide constitution; prevails over every profile and class.",
    precedence: 100,
  },
  harness: {
    label: "Harness Rules",
    shortCode: "HRN",
    scopeDescription: "Governs shell survival, boot hydration, and artifact compilation.",
    precedence: 95,
  },
  watchdog: {
    label: "Watchdog Rules",
    shortCode: "WDG",
    scopeDescription: "Governs Observe/Enforce enforcement, intercepts, and owner approvals.",
    precedence: 90,
  },
  workspace: {
    label: "Workspace Rules",
    shortCode: "WKS",
    scopeDescription: "Governs worktrees, filesystem boundaries, and persistent storage.",
    precedence: 80,
  },
  project: {
    label: "Project Rules",
    shortCode: "PRJ",
    scopeDescription: "Governs project readiness, deliverables, and isolated project memory.",
    precedence: 75,
  },
  worker: {
    label: "Worker Rules",
    shortCode: "WRK",
    scopeDescription: "Governs worker runtimes, concurrency budgets, and crash recovery.",
    precedence: 70,
  },
  agent: {
    label: "Agent Rules",
    shortCode: "AGT",
    scopeDescription: "Governs autonomous agent planning, tool calls, and escalation gates.",
    precedence: 70,
  },
  plugin: {
    label: "Plugin Rules",
    shortCode: "PLG",
    scopeDescription: "Governs UI Action manifests, sandboxing, and publishing channels.",
    precedence: 65,
  },
  app: {
    label: "App Rules",
    shortCode: "APP",
    scopeDescription: "Governs full-screen Canvas apps, compact notifications, and entitlements.",
    precedence: 60,
  },
  vendor: {
    label: "Vendor Rules",
    shortCode: "VND",
    scopeDescription: "Governs LLM providers, AI Gateway routing, MCP servers, and API limits.",
    precedence: 60,
  },
  user: {
    label: "User Rules",
    shortCode: "USR",
    scopeDescription: "Governs user roles, explicit consent, and personal profile preferences.",
    precedence: 50,
  },
};

export const ALL_RULE_CLASSES: MemoryRuleClass[] = [
  "global",
  "harness",
  "watchdog",
  "workspace",
  "project",
  "worker",
  "agent",
  "plugin",
  "app",
  "vendor",
  "user",
];

export const ALL_PROFILES: MemoryProfileId[] = [
  "global",
  "web",
  "desktop",
  "project",
  "harness",
  "mobile",
];
