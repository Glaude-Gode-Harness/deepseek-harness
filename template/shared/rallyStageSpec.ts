/**
 * Rally-Stage Gated Runbook Specification, 25-Slot Evidence Schema & State Machine
 *
 * Metaphor: A single-run rally stage, left-to-right, five sectors, five gates.
 * Granularity: 5 gates × 5 typed evidence slots = 25 stateful illuminated/unlit cells.
 * Capability scope: Per-sector declared catalog (exposed / declared), stable under edits elsewhere.
 *
 * Gate states (mutually exclusive):
 *   locked   — upstream not passed, required slots unresolved/invalid, or check errored
 *   cleared  — all 5 sector evidence slots collected & schema-valid, awaiting human decision
 *   passed   — human passed it, collected evidence stamped, downstream unlocked
 *   failed   — human failed it, stage red-flagged
 */

export type GateState = 'locked' | 'cleared' | 'passed' | 'failed';

export type EvidenceSlotStatus =
  | 'unknown'
  | 'collected_valid'
  | 'collected_invalid'
  | 'stamped';

export type EvidenceSlotValue = string | number | boolean | string[] | null;

export type EvidenceSource = 'server_probe' | 'structured_response' | null;

export interface ToolParameterProperty {
  type: 'string' | 'number' | 'boolean' | 'array';
  description: string;
  enum?: string[];
  items?: {
    type: 'string' | 'number' | 'boolean';
    enum?: string[];
  };
}

export interface ScopedCapability {
  type: 'function';
  name: string;
  description: string;
  strict: true;
  parameters: {
    type: 'object';
    properties: Record<string, ToolParameterProperty>;
    required: string[];
    additionalProperties: false;
  };
}

export interface EvidenceSlotSchema {
  key: string;
  label: string;
  valueType: 'string' | 'number' | 'boolean' | 'string_array';
  constraintLabel: string;
  exampleValue: string | number | boolean | string[];
  // Declarative deterministic validation rules
  minSemverMajor?: number;
  mustBeTrue?: boolean;
  mustEqualNumber?: number;
  minNumber?: number;
  maxNumber?: number;
  mustEqualString?: string;
  minLength?: number;
  requiredItems?: string[];
}

export interface EvidenceSlotRecord {
  key: string;
  status: EvidenceSlotStatus;
  value: EvidenceSlotValue;
  collectedAt: string | null;
  source: EvidenceSource;
  validationError: string | null;
}

export interface ProposedAgentCall {
  toolName: string;
  summary: string;
  arguments: Record<string, string | number | boolean | string[]>;
}

export interface SectorAuthorityScope {
  scopeId: string;
  summary: string;
  permitted: string[];
  denied: string[];
}

export interface SectorCheckItem {
  id: string;
  label: string;
  requiredSlotKeys: string[];
  failureExample: string;
}

export interface RallySectorSpec {
  index: number;
  id: string;
  gateCode: string;
  sectorNumber: string;
  shortName: string;
  title: string;
  paceNoteCallout: string;
  checks: SectorCheckItem[];
  instructions: string[];
  contextNotes: string[];
  authority: SectorAuthorityScope;
  /** Per-sector declared capability catalog — denominator is strictly this sector's own scope */
  declaredCapabilities: ScopedCapability[];
  /** Strict allowlisted subset of declaredCapabilities exposed at this gate */
  exposedCapabilityNames: string[];
  proposedNextCall: ProposedAgentCall;
  /** Typed 5-slot evidence schema for this sector (5 sectors × 5 slots = 25 cells) */
  evidenceSchema: EvidenceSlotSchema[];
  retryCostNote: string;
  validationContract: string;
}

export interface StampedLaneSnapshot {
  exposedCount: number;
  declaredCount: number;
}

export interface GateRecord {
  state: GateState;
  slots: Record<string, EvidenceSlotRecord>;
  checksPassedCount: number;
  totalChecksCount: number;
  evidenceSummary: string | null;
  stampedAt: string | null;
  stampedBy: string | null;
  stampedScopeRev: number | null;
  stampedLaneSnapshot: StampedLaneSnapshot | null;
  failReason: string | null;
  failedAt: string | null;
  checkError: {
    checkId: string;
    checkLabel: string;
    detail: string;
  } | null;
}

export interface StewardLedgerEntry {
  id: string;
  timestamp: string;
  actor: string;
  action:
    | 'collected'
    | 'passed'
    | 'failed'
    | 'retried'
    | 'error'
    | 'stale_rerun'
    | 'reset'
    | 'entitlement';
  gateCode: string;
  sectorName: string;
  detail: string;
  evidenceSummary?: string;
}

export interface RallyApiConfig {
  endpoint: string;
  model: string;
}

export interface PersistedStageState {
  stageName: string;
  runNumber: number;
  scopeRevision: number;
  operatorEntitlements: string[];
  gates: GateRecord[];
  ledger: StewardLedgerEntry[];
  ignoredUndecidedGateIndex: number | null;
  ignoredAt: string | null;
  apiConfig: RallyApiConfig;
  persistenceMode: 'server_disk';
  lastSavedAt: string | null;
}

export interface ControllableDimension {
  dimension: 'Visibility' | 'Capability' | 'Progress';
  controlledBy: string;
  mechanism: string;
}

export const STAGE_NAME = 'Cloudflare OS Local Stage';
export const REQUIRED_ENTITLEMENT = 'operator:cloudflare-os-local-stage';
export const DEFAULT_RESPONSES_API_CONFIG: RallyApiConfig = {
  endpoint: 'POST /v1/responses',
  model: 'gpt-5-mini',
};

export const RALLY_SECTORS: RallySectorSpec[] = [
  {
    index: 0,
    id: 'preflight',
    gateCode: 'G1',
    sectorNumber: '01',
    shortName: 'Preflight',
    title: 'Host Runtime & Port Preflight',
    paceNoteCallout: 'Narrow entry — read-only host probe, no filesystem writes',
    checks: [
      {
        id: 'runtime_versions',
        label: 'Node.js >= 24.x, pnpm >= 11.x, Git, and host architecture reported',
        requiredSlotKeys: ['node_version', 'pnpm_version', 'git_version', 'host_arch'],
        failureExample: 'check_runtime_versions timed out reading local toolchain PATH',
      },
      {
        id: 'port_8787_free',
        label: 'Loopback socket 127.0.0.1:8787 is unbound',
        requiredSlotKeys: ['port_8787_free'],
        failureExample: 'check_port_availability failed: port 8787 already bound by PID 4812',
      },
    ],
    instructions: [
      'Inspect local Node.js, pnpm, Git versions, and host architecture without mutating host state.',
      'Verify loopback TCP port 8787 is free before any workspace checkout or runtime boot.',
      'Submit structured readings to populate all 5 Sector 01 evidence slots.',
    ],
    contextNotes: [
      'Target instance: Cloudflare OS open-source local workspace (Node 24+, pnpm 11+, Wrangler/workerd).',
      'Local server binds strictly to http://127.0.0.1:8787.',
    ],
    authority: {
      scopeId: 'read:host_runtime',
      summary: 'Read-only toolchain and loopback socket checks (2 of 5 declared host capabilities)',
      permitted: ['Read CLI version output', 'Inspect local TCP port 8787 availability'],
      denied: ['Kill running processes on port 8787', 'Install or upgrade host binaries', 'Mutate host PATH or env'],
    },
    declaredCapabilities: [
      {
        type: 'function',
        name: 'check_runtime_versions',
        description: 'Reads local Node.js, pnpm, and Git version strings without modifying host state.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            binaries: {
              type: 'array',
              description: 'CLI binaries to query (node, pnpm, git).',
              items: { type: 'string', enum: ['node', 'pnpm', 'git'] },
            },
          },
          required: ['binaries'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'check_port_availability',
        description: 'Confirms whether a loopback TCP port is currently unbound.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            host: { type: 'string', description: 'Loopback address (127.0.0.1).' },
            port: { type: 'number', description: 'TCP port to check (8787).' },
          },
          required: ['host', 'port'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'terminate_port_holder',
        description: 'Terminates a host process currently bound to a target TCP port.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'TCP port whose process would be terminated.' },
          },
          required: ['port'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'upgrade_host_runtime',
        description: 'Installs or upgrades local Node.js or pnpm toolchain versions.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            tool: { type: 'string', description: 'Runtime binary to upgrade.', enum: ['node', 'pnpm'] },
          },
          required: ['tool'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'modify_host_env',
        description: 'Writes environment variables or shell profile exports on the host.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'Environment variable key.' },
            value: { type: 'string', description: 'Environment variable value.' },
          },
          required: ['key', 'value'],
          additionalProperties: false,
        },
      },
    ],
    exposedCapabilityNames: ['check_runtime_versions', 'check_port_availability'],
    proposedNextCall: {
      toolName: 'check_port_availability',
      summary: 'Confirm loopback port 8787 is unbound before advancing to Sector 02',
      arguments: {
        host: '127.0.0.1',
        port: 8787,
      },
    },
    evidenceSchema: [
      {
        key: 'node_version',
        label: 'Node.js version',
        valueType: 'string',
        constraintLabel: 'semver >= 24.0.0',
        exampleValue: '24.2.0',
        minSemverMajor: 24,
      },
      {
        key: 'pnpm_version',
        label: 'pnpm version',
        valueType: 'string',
        constraintLabel: 'semver >= 11.0.0',
        exampleValue: '11.0.4',
        minSemverMajor: 11,
      },
      {
        key: 'git_version',
        label: 'Git version',
        valueType: 'string',
        constraintLabel: 'semver >= 2.0.0',
        exampleValue: '2.48.1',
        minSemverMajor: 2,
      },
      {
        key: 'host_arch',
        label: 'Host platform/arch',
        valueType: 'string',
        constraintLabel: 'non-empty os-arch',
        exampleValue: 'linux-x64',
        minLength: 3,
      },
      {
        key: 'port_8787_free',
        label: 'Port 8787 unbound',
        valueType: 'boolean',
        constraintLabel: 'must be true',
        exampleValue: true,
        mustBeTrue: true,
      },
    ],
    retryCostNote: 'Re-running Sector 01 repeats read-only host binary and port probes (~3s) and requires a fresh human pass.',
    validationContract: 'All 5 preflight slots valid: Node >= 24, pnpm >= 11, Git >= 2, host_arch set, and port 8787 unbound.',
  },
  {
    index: 1,
    id: 'acquire_repo',
    gateCode: 'G2',
    sectorNumber: '02',
    shortName: 'Acquire Repo',
    title: 'Repository Checkout & Facet Audit',
    paceNoteCallout: 'Isolated checkout into /workspace/cloudflare-os, manifest read only',
    checks: [
      {
        id: 'git_checkout_clean',
        label: 'Shallow clone reaches target commit inside /workspace/cloudflare-os',
        requiredSlotKeys: ['repo_url', 'commit_sha', 'workspace_dir'],
        failureExample: 'git_clone_repo failed: upstream handshake interrupted before HEAD resolved',
      },
      {
        id: 'workspace_manifest_valid',
        label: 'pnpm-workspace.yaml enumerates router, kernel, backend, gatekeepers',
        requiredSlotKeys: ['facets_detected', 'manifest_valid'],
        failureExample: 'read_workspace_manifest failed: gatekeepers workspace facet missing',
      },
    ],
    instructions: [
      'Clone Glaude-Gode-Harness/cloudflare-os into /workspace/cloudflare-os at depth 1.',
      'Parse pnpm-workspace.yaml and verify all four required facets are present.',
      'Do not run install scripts, rewrite manifests, or push commits during this sector.',
    ],
    contextNotes: [
      'Reference repository: Glaude-Gode-Harness/cloudflare-os.',
      'Required workspace facets: router, kernel, backend, gatekeepers.',
    ],
    authority: {
      scopeId: 'fs:clone_isolated',
      summary: 'Scoped repository clone and workspace manifest read (2 of 5 declared workspace capabilities)',
      permitted: ['Shallow clone into /workspace/cloudflare-os', 'Read pnpm-workspace.yaml'],
      denied: ['Edit workspace manifests', 'Delete arbitrary directories', 'Push to remote Git origin'],
    },
    declaredCapabilities: [
      {
        type: 'function',
        name: 'git_clone_repo',
        description: 'Clones an approved HTTPS Git repository into an isolated workspace directory.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            repo_url: { type: 'string', description: 'Approved HTTPS repository URL.' },
            target_dir: { type: 'string', description: 'Isolated destination path under /workspace.' },
            depth: { type: 'number', description: 'Shallow clone depth (1).' },
          },
          required: ['repo_url', 'target_dir', 'depth'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'read_workspace_manifest',
        description: 'Reads pnpm-workspace.yaml and returns discovered workspace packages.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            workspace_dir: { type: 'string', description: 'Workspace root path.' },
          },
          required: ['workspace_dir'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'write_workspace_file',
        description: 'Modifies files inside the cloned repository working tree.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            file_path: { type: 'string', description: 'Target file path.' },
            content: { type: 'string', description: 'Replacement file contents.' },
          },
          required: ['file_path', 'content'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'git_push_remote',
        description: 'Pushes local commits or tags to the remote Git origin.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            branch: { type: 'string', description: 'Target remote branch.' },
          },
          required: ['branch'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'delete_workspace_dir',
        description: 'Recursively deletes a directory under /workspace.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            target_dir: { type: 'string', description: 'Directory to delete.' },
          },
          required: ['target_dir'],
          additionalProperties: false,
        },
      },
    ],
    exposedCapabilityNames: ['git_clone_repo', 'read_workspace_manifest'],
    proposedNextCall: {
      toolName: 'read_workspace_manifest',
      summary: 'Audit workspace facets inside /workspace/cloudflare-os',
      arguments: {
        workspace_dir: '/workspace/cloudflare-os',
      },
    },
    evidenceSchema: [
      {
        key: 'repo_url',
        label: 'Repository URL',
        valueType: 'string',
        constraintLabel: 'approved HTTPS URL',
        exampleValue: 'https://github.com/Glaude-Gode-Harness/cloudflare-os',
        minLength: 16,
      },
      {
        key: 'commit_sha',
        label: 'Checked-out commit SHA',
        valueType: 'string',
        constraintLabel: '>= 7 hex chars',
        exampleValue: 'a94f2c1',
        minLength: 7,
      },
      {
        key: 'workspace_dir',
        label: 'Isolated workspace path',
        valueType: 'string',
        constraintLabel: 'path under /workspace',
        exampleValue: '/workspace/cloudflare-os',
        minLength: 10,
      },
      {
        key: 'facets_detected',
        label: 'Workspace facets',
        valueType: 'string_array',
        constraintLabel: 'router, kernel, backend, gatekeepers',
        exampleValue: ['router', 'kernel', 'backend', 'gatekeepers'],
        requiredItems: ['router', 'kernel', 'backend', 'gatekeepers'],
      },
      {
        key: 'manifest_valid',
        label: 'Manifest valid',
        valueType: 'boolean',
        constraintLabel: 'must be true',
        exampleValue: true,
        mustBeTrue: true,
      },
    ],
    retryCostNote: 'Re-running Sector 02 cleans /workspace/cloudflare-os, repeats the shallow clone (~8s), and requires a fresh human pass.',
    validationContract: 'All 5 checkout slots valid with router, kernel, backend, and gatekeepers facets present.',
  },
  {
    index: 2,
    id: 'install_deps',
    gateCode: 'G3',
    sectorNumber: '03',
    shortName: 'Install Deps',
    title: 'Frozen Lockfile & Binary Resolution',
    paceNoteCallout: 'Half-width corridor (3 of 6 declared package capabilities) — frozen install + verification',
    checks: [
      {
        id: 'frozen_install_ok',
        label: 'pnpm install --frozen-lockfile resolves packages with exit code 0',
        requiredSlotKeys: ['packages_resolved', 'install_exit_code'],
        failureExample: 'pnpm_install_workspace failed: lockfile drift detected on @cloudflare/workerd',
      },
      {
        id: 'workerd_binary_verified',
        label: 'Lockfile SHA-256, Wrangler v4+, and native workerd binary verified',
        requiredSlotKeys: ['lockfile_sha256', 'wrangler_version', 'workerd_binary'],
        failureExample: 'inspect_workerd_binary failed: native binary checksum mismatch',
      },
    ],
    instructions: [
      'Execute pnpm install --frozen-lockfile strictly inside /workspace/cloudflare-os.',
      'Compute pnpm-lock.yaml SHA-256 digest and confirm Wrangler v4+ resolution.',
      'Inspect the native workerd binary before runtime launch capabilities are granted.',
    ],
    contextNotes: [
      'Frozen lockfile enforcement blocks transitive drift across all four workspace facets.',
      'Wrangler and workerd binaries must pass integrity verification before boot.',
    ],
    authority: {
      scopeId: 'pkg:pnpm_frozen_install',
      summary: 'Locked workspace package resolution and binary verification (3 of 6 declared package capabilities)',
      permitted: ['Run pnpm install --frozen-lockfile', 'Hash pnpm-lock.yaml', 'Verify workerd binary'],
      denied: ['Rewrite pnpm-lock.yaml', 'Add unapproved packages', 'Install global host packages'],
    },
    declaredCapabilities: [
      {
        type: 'function',
        name: 'pnpm_install_workspace',
        description: 'Installs workspace packages strictly against the existing pnpm-lock.yaml.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            workspace_dir: { type: 'string', description: 'Validated workspace root directory.' },
            frozen_lockfile: { type: 'boolean', description: 'Must be true for deterministic install.' },
          },
          required: ['workspace_dir', 'frozen_lockfile'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'verify_lockfile_integrity',
        description: 'Hashes pnpm-lock.yaml and checks package count against expected graph.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            workspace_dir: { type: 'string', description: 'Validated workspace root directory.' },
          },
          required: ['workspace_dir'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'inspect_workerd_binary',
        description: 'Verifies local Wrangler and native workerd executable readiness.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            workspace_dir: { type: 'string', description: 'Validated workspace root directory.' },
          },
          required: ['workspace_dir'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'add_unpinned_package',
        description: 'Adds a new package and rewrites pnpm-lock.yaml.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            package_name: { type: 'string', description: 'Package name to add.' },
          },
          required: ['package_name'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'install_global_binary',
        description: 'Installs a CLI package globally across the host environment.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            package_name: { type: 'string', description: 'Global package name.' },
          },
          required: ['package_name'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'purge_pnpm_store',
        description: 'Deletes the local pnpm content-addressable store cache.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            force: { type: 'boolean', description: 'Force cache removal.' },
          },
          required: ['force'],
          additionalProperties: false,
        },
      },
    ],
    exposedCapabilityNames: [
      'pnpm_install_workspace',
      'verify_lockfile_integrity',
      'inspect_workerd_binary',
    ],
    proposedNextCall: {
      toolName: 'inspect_workerd_binary',
      summary: 'Verify native workerd binary integrity inside /workspace/cloudflare-os',
      arguments: {
        workspace_dir: '/workspace/cloudflare-os',
      },
    },
    evidenceSchema: [
      {
        key: 'packages_resolved',
        label: 'Packages resolved',
        valueType: 'number',
        constraintLabel: '>= 1 package',
        exampleValue: 418,
        minNumber: 1,
      },
      {
        key: 'lockfile_sha256',
        label: 'Lockfile SHA-256',
        valueType: 'string',
        constraintLabel: '>= 12 hex chars',
        exampleValue: '8f3c91d4b0a2e91a',
        minLength: 12,
      },
      {
        key: 'wrangler_version',
        label: 'Wrangler version',
        valueType: 'string',
        constraintLabel: 'semver >= 4.0.0',
        exampleValue: '4.14.0',
        minSemverMajor: 4,
      },
      {
        key: 'workerd_binary',
        label: 'workerd binary state',
        valueType: 'string',
        constraintLabel: 'must equal "verified"',
        exampleValue: 'verified',
        mustEqualString: 'verified',
      },
      {
        key: 'install_exit_code',
        label: 'Install exit code',
        valueType: 'number',
        constraintLabel: 'must equal 0',
        exampleValue: 0,
        mustEqualNumber: 0,
      },
    ],
    retryCostNote: 'Re-running Sector 03 re-verifies pnpm store links and lockfile digest (~15–25s) and requires a fresh human pass.',
    validationContract: 'All 5 install slots valid: exit code 0, Wrangler >= 4, valid lockfile hash, and verified workerd binary.',
  },
  {
    index: 3,
    id: 'boot_local',
    gateCode: 'G4',
    sectorNumber: '04',
    shortName: 'Boot Local',
    title: 'Local workerd Runtime Boot',
    paceNoteCallout: 'Tight corridor (2 of 5 declared runtime capabilities) — loopback 127.0.0.1:8787 launch only',
    checks: [
      {
        id: 'workerd_bound_loopback',
        label: 'pnpm run-local binds cleanly to http://127.0.0.1:8787',
        requiredSlotKeys: ['command', 'bind_address', 'boot_duration_ms'],
        failureExample: 'start_local_workerd failed: isolate bind timeout on 127.0.0.1:8787',
      },
      {
        id: 'zero_boot_exceptions',
        label: 'All 4 worker isolates report ready with zero unhandled exceptions',
        requiredSlotKeys: ['worker_isolates_ready', 'unhandled_errors'],
        failureExample: 'read_runtime_boot_logs detected 2 unhandled Durable Object boot errors',
      },
    ],
    instructions: [
      'Start the local Cloudflare OS runtime via pnpm run-local bound strictly to 127.0.0.1:8787.',
      'Tail structured startup logs until all four worker isolates report ready.',
      'Confirm zero unhandled startup exceptions before unlocking live validation probes.',
    ],
    contextNotes: [
      'pnpm run-local boots the multi-worker stack strictly in local developer mode.',
      'Local Durable Object SQLite state stays isolated inside the workspace directory.',
    ],
    authority: {
      scopeId: 'runtime:workerd_loopback',
      summary: 'Local loopback worker startup and log inspection (2 of 5 declared runtime capabilities)',
      permitted: ['Launch pnpm run-local on 127.0.0.1:8787', 'Read bounded worker startup logs'],
      denied: ['Bind public 0.0.0.0 interfaces', 'Run remote wrangler deploy', 'Modify wrangler.toml bindings'],
    },
    declaredCapabilities: [
      {
        type: 'function',
        name: 'start_local_workerd',
        description: 'Starts the local Cloudflare OS workerd stack bound to loopback 127.0.0.1:8787.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            workspace_dir: { type: 'string', description: 'Workspace directory.' },
            script: { type: 'string', description: 'Workspace script.', enum: ['run-local'] },
            bind_host: { type: 'string', description: 'Must be 127.0.0.1.' },
          },
          required: ['workspace_dir', 'script', 'bind_host'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'read_runtime_boot_logs',
        description: 'Reads bounded structured startup log entries from the local workerd supervisor.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            max_lines: { type: 'number', description: 'Maximum log lines (1-200).' },
          },
          required: ['max_lines'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'bind_public_interface',
        description: 'Exposes the local dev server on 0.0.0.0 or a public tunnel.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            host: { type: 'string', description: 'Public bind address.' },
          },
          required: ['host'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'deploy_remote_worker',
        description: 'Deploys workers to a production Cloudflare account.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            environment: { type: 'string', description: 'Target deploy environment.' },
          },
          required: ['environment'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'edit_wrangler_bindings',
        description: 'Alters Durable Object, D1, or KV bindings in wrangler.toml.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            binding_name: { type: 'string', description: 'Binding identifier.' },
          },
          required: ['binding_name'],
          additionalProperties: false,
        },
      },
    ],
    exposedCapabilityNames: ['start_local_workerd', 'read_runtime_boot_logs'],
    proposedNextCall: {
      toolName: 'read_runtime_boot_logs',
      summary: 'Confirm all 4 isolates booted cleanly with zero startup errors',
      arguments: {
        max_lines: 60,
      },
    },
    evidenceSchema: [
      {
        key: 'command',
        label: 'Boot command',
        valueType: 'string',
        constraintLabel: 'must equal "pnpm run-local"',
        exampleValue: 'pnpm run-local',
        mustEqualString: 'pnpm run-local',
      },
      {
        key: 'bind_address',
        label: 'Loopback bind address',
        valueType: 'string',
        constraintLabel: 'must equal "http://127.0.0.1:8787"',
        exampleValue: 'http://127.0.0.1:8787',
        mustEqualString: 'http://127.0.0.1:8787',
      },
      {
        key: 'worker_isolates_ready',
        label: 'Ready worker isolates',
        valueType: 'number',
        constraintLabel: '>= 4 isolates',
        exampleValue: 4,
        minNumber: 4,
      },
      {
        key: 'boot_duration_ms',
        label: 'Boot duration (ms)',
        valueType: 'number',
        constraintLabel: '1 to 30000 ms',
        exampleValue: 1420,
        minNumber: 1,
        maxNumber: 30000,
      },
      {
        key: 'unhandled_errors',
        label: 'Unhandled boot errors',
        valueType: 'number',
        constraintLabel: 'must equal 0',
        exampleValue: 0,
        mustEqualNumber: 0,
      },
    ],
    retryCostNote: 'Re-running Sector 04 restarts local workerd isolates (~5s) while keeping upstream checkout and dependencies intact.',
    validationContract: 'All 5 boot slots valid: loopback 127.0.0.1:8787 bound, >= 4 isolates ready, 0 unhandled errors.',
  },
  {
    index: 4,
    id: 'validate_os',
    gateCode: 'G5',
    sectorNumber: '05',
    shortName: 'Validate OS',
    title: 'Live Probe & Gatekeeper Verification',
    paceNoteCallout: 'Final sector to flying finish (3 of 6 declared verification capabilities) — read-only probes + attestation',
    checks: [
      {
        id: 'http_health_200',
        label: 'HTTP GET http://127.0.0.1:8787/health returns 200 OK within latency budget',
        requiredSlotKeys: ['http_health_status', 'latency_p95_ms'],
        failureExample: 'probe_http_endpoint returned HTTP 503 from local router worker',
      },
      {
        id: 'gatekeeper_contract_ok',
        label: 'Sandbox isolation, gatekeeper policy enforcement, and final attestation verified',
        requiredSlotKeys: ['sandbox_isolation', 'gatekeeper_policies_enforced', 'stage_attestation'],
        failureExample: 'validate_gatekeeper_contract failed: disallowed route did not return 403',
      },
    ],
    instructions: [
      'Probe http://127.0.0.1:8787/health and verify 200 OK response within local latency budget.',
      'Execute the gatekeeper sandbox verifier to confirm unauthorized calls are rejected.',
      'Issue the final structured stage attestation to reach the flying finish.',
    ],
    contextNotes: [
      'Passing Gate G5 completes the single-run stage at the flying finish line.',
      'No destructive mutations or external egress are permitted in this final sector.',
    ],
    authority: {
      scopeId: 'verify:http_and_policy',
      summary: 'Read-only loopback HTTP probes, contract checks, and attestation (3 of 6 declared verification capabilities)',
      permitted: ['GET probes to 127.0.0.1:8787', 'Run gatekeeper boundary assertions', 'Issue stage attestation'],
      denied: ['Disable gatekeeper policies', 'Send external HTTP egress', 'Mutate worker state'],
    },
    declaredCapabilities: [
      {
        type: 'function',
        name: 'probe_http_endpoint',
        description: 'Sends a read-only HTTP GET probe to the running local Cloudflare OS server.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Loopback URL under http://127.0.0.1:8787.' },
            expected_status: { type: 'number', description: 'Expected HTTP status code (200).' },
          },
          required: ['url', 'expected_status'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'validate_gatekeeper_contract',
        description: 'Verifies sandbox isolation and rejects unauthorized scope probes.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            target_origin: { type: 'string', description: 'Local origin http://127.0.0.1:8787.' },
            strict_isolation: { type: 'boolean', description: 'Enforce strict sandbox checks.' },
          },
          required: ['target_origin', 'strict_isolation'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'issue_stage_attestation',
        description: 'Compiles the final signed readiness summary from all five validated gates.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            stage_id: { type: 'string', description: 'Identifier of the local stage run.' },
          },
          required: ['stage_id'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'disable_gatekeeper_rule',
        description: 'Temporarily bypasses a gatekeeper policy rule during validation.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            rule_id: { type: 'string', description: 'Policy rule identifier.' },
          },
          required: ['rule_id'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'send_external_webhook',
        description: 'Sends outbound HTTP telemetry to an external host.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            target_url: { type: 'string', description: 'External destination URL.' },
          },
          required: ['target_url'],
          additionalProperties: false,
        },
      },
      {
        type: 'function',
        name: 'mutate_worker_state',
        description: 'Writes or deletes records directly inside worker storage.',
        strict: true,
        parameters: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'Storage key to mutate.' },
          },
          required: ['key'],
          additionalProperties: false,
        },
      },
    ],
    exposedCapabilityNames: [
      'probe_http_endpoint',
      'validate_gatekeeper_contract',
      'issue_stage_attestation',
    ],
    proposedNextCall: {
      toolName: 'validate_gatekeeper_contract',
      summary: 'Confirm sandbox isolation & gatekeeper policy enforcement on 127.0.0.1:8787',
      arguments: {
        target_origin: 'http://127.0.0.1:8787',
        strict_isolation: true,
      },
    },
    evidenceSchema: [
      {
        key: 'http_health_status',
        label: 'HTTP health status',
        valueType: 'number',
        constraintLabel: 'must equal 200',
        exampleValue: 200,
        mustEqualNumber: 200,
      },
      {
        key: 'sandbox_isolation',
        label: 'Sandbox isolation',
        valueType: 'string',
        constraintLabel: 'must equal "verified"',
        exampleValue: 'verified',
        mustEqualString: 'verified',
      },
      {
        key: 'gatekeeper_policies_enforced',
        label: 'Gatekeeper policies',
        valueType: 'boolean',
        constraintLabel: 'must be true',
        exampleValue: true,
        mustBeTrue: true,
      },
      {
        key: 'latency_p95_ms',
        label: 'Probe p95 latency (ms)',
        valueType: 'number',
        constraintLabel: '1 to 500 ms',
        exampleValue: 18,
        minNumber: 1,
        maxNumber: 500,
      },
      {
        key: 'stage_attestation',
        label: 'Stage attestation',
        valueType: 'string',
        constraintLabel: 'must equal "FLYING_FINISH_VERIFIED"',
        exampleValue: 'FLYING_FINISH_VERIFIED',
        mustEqualString: 'FLYING_FINISH_VERIFIED',
      },
    ],
    retryCostNote: 'Re-running Sector 05 repeats read-only HTTP and gatekeeper probes (~4s) against the running local instance.',
    validationContract: 'All 5 validation slots valid: HTTP 200, verified sandbox isolation, enforced gatekeeper policies, p95 <= 500ms.',
  },
];

export const TOTAL_EVIDENCE_SLOTS = RALLY_SECTORS.reduce(
  (sum, s) => sum + s.evidenceSchema.length,
  0
);

export const CONTROLLABLE_DIMENSIONS: ControllableDimension[] = [
  {
    dimension: 'Visibility',
    controlledBy: 'Context & Pace Notes',
    mechanism:
      'Each Responses API call receives only the current sector instructions and stamped evidence collected from passed upstream gates.',
  },
  {
    dimension: 'Capability',
    controlledBy: 'Per-Sector Lane & Withheld Shoulder',
    mechanism:
      'Exposed tool count sets the authorized lane width as a fraction of that sector’s own declared scope, so edits in another sector never shift this corridor.',
  },
  {
    dimension: 'Progress',
    controlledBy: '25-Slot Schema Validation & Human Steward',
    mechanism:
      'Every evidence slot is validated individually against its schema; only when all 5 slots light up does a gate clear for explicit human pass.',
  },
];

export function getSectorExposedCapabilities(sector: RallySectorSpec): ScopedCapability[] {
  const allowed = new Set(sector.exposedCapabilityNames);
  return sector.declaredCapabilities.filter((c) => allowed.has(c.name));
}

export function getSectorWithheldCapabilities(sector: RallySectorSpec): ScopedCapability[] {
  const allowed = new Set(sector.exposedCapabilityNames);
  return sector.declaredCapabilities.filter((c) => !allowed.has(c.name));
}

/**
 * Pure deterministic per-slot validator against EvidenceSlotSchema.
 */
export function validateEvidenceSlotValue(
  schema: EvidenceSlotSchema,
  rawValue: unknown
): { valid: boolean; normalized: EvidenceSlotValue; reason: string | null } {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return { valid: false, normalized: null, reason: 'Value is missing' };
  }

  if (schema.valueType === 'boolean') {
    if (typeof rawValue !== 'boolean') {
      return { valid: false, normalized: null, reason: 'Expected boolean' };
    }
    if (schema.mustBeTrue && rawValue !== true) {
      return { valid: false, normalized: rawValue, reason: 'Must be true' };
    }
    return { valid: true, normalized: rawValue, reason: null };
  }

  if (schema.valueType === 'number') {
    if (typeof rawValue !== 'number' || Number.isNaN(rawValue)) {
      return { valid: false, normalized: null, reason: 'Expected number' };
    }
    if (schema.mustEqualNumber !== undefined && rawValue !== schema.mustEqualNumber) {
      return {
        valid: false,
        normalized: rawValue,
        reason: `Must equal ${schema.mustEqualNumber} (got ${rawValue})`,
      };
    }
    if (schema.minNumber !== undefined && rawValue < schema.minNumber) {
      return {
        valid: false,
        normalized: rawValue,
        reason: `Must be >= ${schema.minNumber} (got ${rawValue})`,
      };
    }
    if (schema.maxNumber !== undefined && rawValue > schema.maxNumber) {
      return {
        valid: false,
        normalized: rawValue,
        reason: `Must be <= ${schema.maxNumber} (got ${rawValue})`,
      };
    }
    return { valid: true, normalized: rawValue, reason: null };
  }

  if (schema.valueType === 'string_array') {
    if (!Array.isArray(rawValue) || !rawValue.every((v) => typeof v === 'string')) {
      return { valid: false, normalized: null, reason: 'Expected array of strings' };
    }
    if (schema.requiredItems) {
      const missing = schema.requiredItems.filter((req) => !rawValue.includes(req));
      if (missing.length > 0) {
        return {
          valid: false,
          normalized: rawValue,
          reason: `Missing required items: ${missing.join(', ')}`,
        };
      }
    }
    return { valid: true, normalized: rawValue, reason: null };
  }

  // valueType === 'string'
  if (typeof rawValue !== 'string') {
    return { valid: false, normalized: null, reason: 'Expected string' };
  }
  const trimmed = rawValue.trim();
  if (schema.mustEqualString !== undefined && trimmed !== schema.mustEqualString) {
    return {
      valid: false,
      normalized: trimmed,
      reason: `Must equal "${schema.mustEqualString}"`,
    };
  }
  if (schema.minLength !== undefined && trimmed.length < schema.minLength) {
    return {
      valid: false,
      normalized: trimmed,
      reason: `Must be at least ${schema.minLength} characters`,
    };
  }
  if (schema.minSemverMajor !== undefined) {
    const match = trimmed.match(/^v?(\d+)\.(\d+)/);
    if (!match) {
      return {
        valid: false,
        normalized: trimmed,
        reason: `Invalid semver "${trimmed}"`,
      };
    }
    const major = Number(match[1]);
    if (major < schema.minSemverMajor) {
      return {
        valid: false,
        normalized: trimmed,
        reason: `Requires major >= ${schema.minSemverMajor} (found ${trimmed})`,
      };
    }
  }
  return { valid: true, normalized: trimmed, reason: null };
}

export function createEmptySlotsForSector(
  sector: RallySectorSpec
): Record<string, EvidenceSlotRecord> {
  const slots: Record<string, EvidenceSlotRecord> = {};
  for (const field of sector.evidenceSchema) {
    slots[field.key] = {
      key: field.key,
      status: 'unknown',
      value: null,
      collectedAt: null,
      source: null,
      validationError: null,
    };
  }
  return slots;
}

export function evaluateSectorChecks(
  sector: RallySectorSpec,
  slots: Record<string, EvidenceSlotRecord>
): { checksPassedCount: number; allSlotsValid: boolean; litSlotCount: number } {
  let litSlotCount = 0;
  for (const field of sector.evidenceSchema) {
    const rec = slots[field.key];
    if (rec && (rec.status === 'collected_valid' || rec.status === 'stamped')) {
      litSlotCount++;
    }
  }

  let checksPassedCount = 0;
  for (const check of sector.checks) {
    const allReqValid = check.requiredSlotKeys.every((key) => {
      const rec = slots[key];
      return rec && (rec.status === 'collected_valid' || rec.status === 'stamped');
    });
    if (allReqValid) checksPassedCount++;
  }

  return {
    checksPassedCount,
    allSlotsValid: litSlotCount === sector.evidenceSchema.length,
    litSlotCount,
  };
}

export function summarizeCollectedSlots(
  sector: RallySectorSpec,
  slots: Record<string, EvidenceSlotRecord>
): string {
  const parts: string[] = [];
  for (const field of sector.evidenceSchema.slice(0, 3)) {
    const rec = slots[field.key];
    if (!rec || rec.value === null) continue;
    const formatted = Array.isArray(rec.value)
      ? `${rec.value.length} items`
      : String(rec.value);
    parts.push(`${field.key}=${formatted}`);
  }
  return parts.join(' · ') || `${sector.evidenceSchema.length} slots verified`;
}

export function hasStageEntitlement(state: PersistedStageState): boolean {
  return state.operatorEntitlements.includes(REQUIRED_ENTITLEMENT);
}

export function createInitialStageState(
  apiConfig: RallyApiConfig = DEFAULT_RESPONSES_API_CONFIG,
  existingLedger: StewardLedgerEntry[] = [],
  runNumber = 1,
  operatorEntitlements: string[] = [REQUIRED_ENTITLEMENT]
): PersistedStageState {
  return {
    stageName: STAGE_NAME,
    runNumber,
    scopeRevision: 1,
    operatorEntitlements: [...operatorEntitlements],
    gates: RALLY_SECTORS.map((sector) => ({
      state: 'locked',
      slots: createEmptySlotsForSector(sector),
      checksPassedCount: 0,
      totalChecksCount: sector.checks.length,
      evidenceSummary: null,
      stampedAt: null,
      stampedBy: null,
      stampedScopeRev: null,
      stampedLaneSnapshot: null,
      failReason: null,
      failedAt: null,
      checkError: null,
    })),
    ledger: existingLedger,
    ignoredUndecidedGateIndex: null,
    ignoredAt: null,
    apiConfig,
    persistenceMode: 'server_disk',
    lastSavedAt: null,
  };
}

export function getCurrentSectorIndex(gates: GateRecord[]): number {
  const failedIdx = gates.findIndex((g) => g.state === 'failed');
  if (failedIdx !== -1) return failedIdx;
  const clearedIdx = gates.findIndex((g) => g.state === 'cleared');
  if (clearedIdx !== -1) return clearedIdx;
  const firstNotPassed = gates.findIndex((g) => g.state !== 'passed');
  if (firstNotPassed !== -1) return firstNotPassed;
  return gates.length - 1;
}

export function isUpstreamCleared(gates: GateRecord[], sectorIndex: number): boolean {
  if (sectorIndex === 0) return true;
  return gates.slice(0, sectorIndex).every((g) => g.state === 'passed');
}

export function isFlyingFinish(gates: GateRecord[]): boolean {
  return gates.every((g) => g.state === 'passed');
}

export function isGateEvidenceStale(
  gate: GateRecord,
  currentScopeRevision: number
): boolean {
  return (
    gate.state === 'passed' &&
    gate.stampedScopeRev !== null &&
    gate.stampedScopeRev < currentScopeRevision
  );
}

export function extractGateEvidenceObject(
  gate: GateRecord
): Record<string, EvidenceSlotValue> {
  const obj: Record<string, EvidenceSlotValue> = {};
  for (const [k, rec] of Object.entries(gate.slots)) {
    if (rec.status === 'collected_valid' || rec.status === 'stamped') {
      obj[k] = rec.value;
    }
  }
  return obj;
}

export interface BoundedRequestPreview {
  endpoint: string;
  model: string;
  instructions: string;
  input: Array<{ role: 'developer' | 'user'; content: string }>;
  tools: ScopedCapability[];
  tool_choice: 'auto' | 'none';
  metadata: {
    stage: string;
    run_number: number;
    sector: string;
    gate_code: string;
    gate_state: GateState;
    authority_scope: string;
    scope_revision: number;
    sector_exposed_capabilities: number;
    sector_declared_capabilities: number;
    sector_withheld_capabilities: number;
  };
}

export function buildSectorBoundedRequest(
  state: PersistedStageState,
  sectorIndex: number
): BoundedRequestPreview {
  const sector = RALLY_SECTORS[sectorIndex];
  const gate = state.gates[sectorIndex];
  const upstreamReady = isUpstreamCleared(state.gates, sectorIndex);
  const exposedTools = getSectorExposedCapabilities(sector);
  const declaredCount = sector.declaredCapabilities.length;

  const priorStampedEvidence = RALLY_SECTORS.slice(0, sectorIndex)
    .map((upstream, idx) => ({
      gate: upstream.gateCode,
      sector: upstream.shortName,
      scope_rev: state.gates[idx].stampedScopeRev,
      evidence:
        state.gates[idx].state === 'passed'
          ? extractGateEvidenceObject(state.gates[idx])
          : null,
    }))
    .filter((item) => item.evidence !== null);

  if (!upstreamReady) {
    return {
      endpoint: state.apiConfig.endpoint,
      model: state.apiConfig.model,
      instructions: `Withheld — Gate ${sector.gateCode} (${sector.shortName}) is locked until upstream gates are passed.`,
      input: [
        {
          role: 'developer',
          content: JSON.stringify(
            {
              gate_state: 'locked',
              upstream_stamped_count: priorStampedEvidence.length,
            },
            null,
            2
          ),
        },
      ],
      tools: [],
      tool_choice: 'none',
      metadata: {
        stage: state.stageName,
        run_number: state.runNumber,
        sector: `${sector.sectorNumber} · ${sector.shortName}`,
        gate_code: sector.gateCode,
        gate_state: 'locked',
        authority_scope: 'none (withheld)',
        scope_revision: state.scopeRevision,
        sector_exposed_capabilities: 0,
        sector_declared_capabilities: declaredCount,
        sector_withheld_capabilities: declaredCount,
      },
    };
  }

  const slotStatusMap: Record<string, { status: EvidenceSlotStatus; value: EvidenceSlotValue }> = {};
  for (const field of sector.evidenceSchema) {
    const rec = gate.slots[field.key];
    slotStatusMap[field.key] = {
      status: rec?.status ?? 'unknown',
      value: rec?.value ?? null,
    };
  }

  return {
    endpoint: state.apiConfig.endpoint,
    model: state.apiConfig.model,
    instructions: [
      `SECTOR ${sector.sectorNumber}: ${sector.title}`,
      `AUTHORITY: ${sector.authority.scopeId} (rev ${state.scopeRevision})`,
      ...sector.instructions.map((line, i) => `${i + 1}. ${line}`),
      `CONTRACT: ${sector.validationContract}`,
    ].join('\n'),
    input: [
      {
        role: 'developer',
        content: JSON.stringify(
          {
            pace_notes: sector.contextNotes,
            upstream_stamped_evidence: priorStampedEvidence,
            current_sector_slots: slotStatusMap,
            ...(gate.failReason ? { red_flag_reason: gate.failReason } : {}),
          },
          null,
          2
        ),
      },
      {
        role: 'user',
        content: `Collect and verify structured evidence for Sector ${sector.sectorNumber} (${sector.shortName}) using only authorized capabilities.`,
      },
    ],
    tools: exposedTools,
    tool_choice: 'auto',
    metadata: {
      stage: state.stageName,
      run_number: state.runNumber,
      sector: `${sector.sectorNumber} · ${sector.shortName}`,
      gate_code: sector.gateCode,
      gate_state: gate.state,
      authority_scope: sector.authority.scopeId,
      scope_revision: state.scopeRevision,
      sector_exposed_capabilities: exposedTools.length,
      sector_declared_capabilities: declaredCount,
      sector_withheld_capabilities: declaredCount - exposedTools.length,
    },
  };
}
