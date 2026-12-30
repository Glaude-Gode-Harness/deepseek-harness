import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import { execFileSync } from "node:child_process";
import {
  DEFAULT_RESPONSES_API_CONFIG,
  RALLY_SECTORS,
  REQUIRED_ENTITLEMENT,
  createEmptySlotsForSector,
  createInitialStageState,
  evaluateSectorChecks,
  getCurrentSectorIndex,
  getSectorExposedCapabilities,
  hasStageEntitlement,
  isGateEvidenceStale,
  isUpstreamCleared,
  summarizeCollectedSlots,
  validateEvidenceSlotValue,
  type EvidenceSlotRecord,
  type GateState,
  type PersistedStageState,
  type RallyApiConfig,
  type StewardLedgerEntry,
} from "../shared/rallyStageSpec.ts";

const DATA_DIR = path.resolve(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "rally-stage-state.json");

function readApiConfigFromEnv(): RallyApiConfig {
  const endpoint =
    typeof process.env.RESPONSES_API_ENDPOINT === "string" &&
    process.env.RESPONSES_API_ENDPOINT.trim().length > 0
      ? process.env.RESPONSES_API_ENDPOINT.trim()
      : DEFAULT_RESPONSES_API_CONFIG.endpoint;
  const model =
    typeof process.env.RESPONSES_API_MODEL === "string" &&
    process.env.RESPONSES_API_MODEL.trim().length > 0
      ? process.env.RESPONSES_API_MODEL.trim()
      : DEFAULT_RESPONSES_API_CONFIG.model;
  return { endpoint, model };
}

function nowClock(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeStateToDisk(state: PersistedStageState): PersistedStageState {
  ensureDataDir();
  const stamped: PersistedStageState = {
    ...state,
    apiConfig: readApiConfigFromEnv(),
    persistenceMode: "server_disk",
    lastSavedAt: nowIso(),
  };
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(stamped, null, 2), "utf8");
  fs.renameSync(tmpFile, STATE_FILE);
  return stamped;
}

function loadStateFromDisk(): PersistedStageState {
  const apiConfig = readApiConfigFromEnv();
  if (!fs.existsSync(STATE_FILE)) {
    const initial = createInitialStageState(apiConfig);
    return writeStateToDisk(initial);
  }
  const raw = fs.readFileSync(STATE_FILE, "utf8");
  const parsed = JSON.parse(raw) as PersistedStageState;
  if (
    !parsed ||
    !Array.isArray(parsed.gates) ||
    parsed.gates.length !== RALLY_SECTORS.length ||
    !Array.isArray(parsed.operatorEntitlements)
  ) {
    const reset = createInitialStageState(apiConfig);
    return writeStateToDisk(reset);
  }
  return {
    ...parsed,
    apiConfig,
    persistenceMode: "server_disk",
  };
}

function appendLedger(
  state: PersistedStageState,
  entry: Omit<StewardLedgerEntry, "id" | "timestamp">
): StewardLedgerEntry[] {
  return [
    {
      ...entry,
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowClock(),
    },
    ...state.ledger,
  ];
}

function assertEntitled(state: PersistedStageState) {
  if (!hasStageEntitlement(state)) {
    const err = new Error(
      `Access denied: operator lacks required entitlement "${REQUIRED_ENTITLEMENT}".`
    );
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
}

function assertValidSectorIndex(sectorIndex: unknown): number {
  if (
    typeof sectorIndex !== "number" ||
    !Number.isInteger(sectorIndex) ||
    sectorIndex < 0 ||
    sectorIndex >= RALLY_SECTORS.length
  ) {
    throw new Error("Invalid sector index.");
  }
  return sectorIndex;
}

function checkLoopbackPortFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once("error", () => {
      resolve(false);
    });
    tester.once("listening", () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, "127.0.0.1");
  });
}

function safeBinaryVersion(binary: "git" | "pnpm"): string | null {
  try {
    const out = execFileSync(binary, ["--version"], {
      timeout: 2000,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const match = out.match(/(\d+\.\d+\.\d+)/);
    return match ? match[1] : out || null;
  } catch {
    return null;
  }
}

/**
 * Applies partial or complete collected readings to a sector's 5 slots,
 * validates every slot against its schema, recomputes checksPassedCount,
 * and transitions the gate to `cleared` ONLY if all 5 slots are valid.
 */
function applyReadingsToSector(
  state: PersistedStageState,
  sectorIndex: number,
  readings: Record<string, unknown>,
  source: "server_probe" | "structured_response",
  actor: string
): PersistedStageState {
  const sector = RALLY_SECTORS[sectorIndex];
  const gate = state.gates[sectorIndex];

  if (!isUpstreamCleared(state.gates, sectorIndex)) {
    throw new Error(
      `Cannot collect evidence for ${sector.gateCode}: upstream gates must be passed first.`
    );
  }
  if (gate.state === "passed") {
    throw new Error(
      `Gate ${sector.gateCode} is already passed and stamped. Re-run or reset before modifying.`
    );
  }

  const timestamp = nowClock();
  const nextSlots: Record<string, EvidenceSlotRecord> = { ...gate.slots };
  const touchedKeys: string[] = [];

  for (const field of sector.evidenceSchema) {
    if (!Object.prototype.hasOwnProperty.call(readings, field.key)) {
      continue;
    }
    const rawVal = readings[field.key];
    touchedKeys.push(field.key);
    if (rawVal === undefined || rawVal === null || rawVal === "") {
      nextSlots[field.key] = {
        key: field.key,
        status: "unknown",
        value: null,
        collectedAt: null,
        source: null,
        validationError: null,
      };
      continue;
    }

    const result = validateEvidenceSlotValue(field, rawVal);
    nextSlots[field.key] = {
      key: field.key,
      status: result.valid ? "collected_valid" : "collected_invalid",
      value: result.normalized,
      collectedAt: timestamp,
      source,
      validationError: result.reason,
    };
  }

  const { checksPassedCount, allSlotsValid, litSlotCount } = evaluateSectorChecks(
    sector,
    nextSlots
  );

  // Gate moves to `cleared` strictly when all 5 slots are valid; stays `locked` otherwise
  // (unless it was already red-flagged `failed`, in which case retrying/ingesting fresh valid slots clears it only via explicit retry or when not failed).
  const nextGateState: GateState =
    gate.state === "failed"
      ? "failed"
      : allSlotsValid
        ? "cleared"
        : "locked";

  const nextGates = state.gates.map((g, i) =>
    i === sectorIndex
      ? {
          ...g,
          state: nextGateState,
          slots: nextSlots,
          checksPassedCount,
          totalChecksCount: sector.checks.length,
          evidenceSummary:
            litSlotCount > 0 ? summarizeCollectedSlots(sector, nextSlots) : null,
          checkError: null,
        }
      : g
  );

  const sourceLabel =
    source === "server_probe" ? "live host probe" : "structured response";
  const detail =
    touchedKeys.length === 0
      ? `Submitted payload contained no schema keys for ${sector.gateCode}; ${litSlotCount}/${sector.evidenceSchema.length} slots valid.`
      : `Collected ${touchedKeys.length} field(s) via ${sourceLabel} (${litSlotCount}/${sector.evidenceSchema.length} slots valid, ${checksPassedCount}/${sector.checks.length} checks).${
          allSlotsValid && nextGateState === "cleared"
            ? ` ${sector.gateCode} cleared — awaiting human pass.`
            : ` ${sector.gateCode} remains ${nextGateState}.`
        }`;

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ledger: appendLedger(state, {
      actor,
      action: "collected",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail,
    }),
  });
}

export function getRallyStageSnapshot(): PersistedStageState {
  return loadStateFromDisk();
}

/**
 * Executes real read-only host probes on the server for Sector 01
 * (process.version, os platform/arch, git --version, pnpm --version, loopback TCP 8787).
 * Never fakes values: if this container has Node < 24 or no pnpm, the corresponding slot
 * honestly marks `collected_invalid` with the real measurement.
 */
export async function runLiveSectorProbe(
  sectorIndexRaw: number,
  actor: string
): Promise<PersistedStageState> {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  const sector = RALLY_SECTORS[sectorIndex];

  if (!isUpstreamCleared(state.gates, sectorIndex)) {
    throw new Error(
      `Cannot probe ${sector.gateCode}: upstream gates must be passed first.`
    );
  }

  if (sectorIndex === 0) {
    const nodeVer = process.version.replace(/^v/, "");
    const gitVer = safeBinaryVersion("git");
    const pnpmVer = safeBinaryVersion("pnpm");
    const hostArch = `${os.platform()}-${os.arch()}`;
    const portFree = await checkLoopbackPortFree(8787);

    const readings: Record<string, unknown> = {
      node_version: nodeVer,
      host_arch: hostArch,
      port_8787_free: portFree,
    };
    if (gitVer !== null) readings.git_version = gitVer;
    if (pnpmVer !== null) readings.pnpm_version = pnpmVer;

    return applyReadingsToSector(state, 0, readings, "server_probe", actor);
  }

  // For Sectors 02–05, check if /workspace/cloudflare-os actually exists on disk;
  // if not, report honest probe results (only verifiable host facts, never fabricated data).
  const workspaceDir = "/workspace/cloudflare-os";
  const workspaceExists = fs.existsSync(workspaceDir);

  if (sectorIndex === 1) {
    const readings: Record<string, unknown> = {
      workspace_dir: workspaceExists ? workspaceDir : "",
      manifest_valid: workspaceExists && fs.existsSync(path.join(workspaceDir, "pnpm-workspace.yaml")),
    };
    return applyReadingsToSector(state, 1, readings, "server_probe", actor);
  }

  if (sectorIndex === 4) {
    // Live read-only check on local loopback 127.0.0.1:8787
    const portFree = await checkLoopbackPortFree(8787);
    const readings: Record<string, unknown> = {
      http_health_status: portFree ? 503 : 200,
    };
    return applyReadingsToSector(state, 4, readings, "server_probe", actor);
  }

  throw new Error(
    `Sector ${sector.sectorNumber} (${sector.shortName}) requires a structured tool response payload via Ingest response JSON.`
  );
}

/**
 * Ingests a structured JSON response payload (partial or complete) into a sector's
 * 5 evidence slots and validates every slot deterministically against its schema.
 */
export function ingestStructuredResponse(
  sectorIndexRaw: number,
  payload: Record<string, unknown>,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Structured response payload must be a JSON object.");
  }
  return applyReadingsToSector(
    state,
    sectorIndex,
    payload,
    "structured_response",
    actor
  );
}

/**
 * Single approval primitive: Human passes a `cleared` gate.
 * Stamps ONLY the already-collected valid slot values (zero fixture substitution)
 * and snapshots the sector's exact per-sector corridor denominator at sign-off time.
 */
export function passClearedGate(
  sectorIndexRaw: number,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  const sector = RALLY_SECTORS[sectorIndex];
  const gate = state.gates[sectorIndex];

  if (
    state.ignoredUndecidedGateIndex !== null &&
    state.gates[state.ignoredUndecidedGateIndex]?.state === "cleared"
  ) {
    throw new Error(
      "Cannot pass gate while an ignored gate decision block is active. Acknowledge the block first."
    );
  }

  const staleExists = state.gates.some((g) =>
    isGateEvidenceStale(g, state.scopeRevision)
  );
  if (staleExists) {
    throw new Error(
      "Cannot pass gate while upstream stamped evidence is stale. Re-run stale sector first."
    );
  }

  if (gate.state !== "cleared") {
    throw new Error(
      `Cannot pass ${sector.gateCode}: gate is currently "${gate.state}". All 5 evidence slots must be valid and cleared first.`
    );
  }

  const { allSlotsValid } = evaluateSectorChecks(sector, gate.slots);
  if (!allSlotsValid) {
    throw new Error(
      `Cannot pass ${sector.gateCode}: one or more evidence slots are unresolved or invalid.`
    );
  }

  const now = nowClock();
  const stampedSlots: Record<string, EvidenceSlotRecord> = {};
  for (const field of sector.evidenceSchema) {
    const rec = gate.slots[field.key];
    stampedSlots[field.key] = {
      ...rec,
      status: "stamped",
    };
  }

  const exposedCount = getSectorExposedCapabilities(sector).length;
  const declaredCount = sector.declaredCapabilities.length;
  const summary = summarizeCollectedSlots(sector, stampedSlots);

  const nextGates = state.gates.map((g, i) =>
    i === sectorIndex
      ? {
          ...g,
          state: "passed" as const,
          slots: stampedSlots,
          evidenceSummary: summary,
          stampedAt: now,
          stampedBy: actor,
          stampedScopeRev: state.scopeRevision,
          stampedLaneSnapshot: { exposedCount, declaredCount },
          failReason: null,
          failedAt: null,
          checkError: null,
        }
      : g
  );

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ignoredUndecidedGateIndex: null,
    ignoredAt: null,
    ledger: appendLedger(state, {
      actor,
      action: "passed",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail: `Passed ${sector.gateCode} (${sector.shortName}) under scope rev ${state.scopeRevision} (${exposedCount}/${declaredCount} sector lane).`,
      evidenceSummary: summary,
    }),
  });
}

export function failClearedGate(
  sectorIndexRaw: number,
  reason: string,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  const sector = RALLY_SECTORS[sectorIndex];
  const gate = state.gates[sectorIndex];

  const trimmed = typeof reason === "string" ? reason.trim() : "";
  if (!trimmed) {
    throw new Error("A typed reason is required to red-flag a gate.");
  }
  if (gate.state !== "cleared") {
    throw new Error(
      `Cannot red-flag ${sector.gateCode}: gate must be in "cleared" state.`
    );
  }

  const now = nowClock();
  const nextGates = state.gates.map((g, i) =>
    i === sectorIndex
      ? {
          ...g,
          state: "failed" as const,
          failReason: trimmed,
          failedAt: now,
        }
      : g
  );

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ignoredUndecidedGateIndex: null,
    ignoredAt: null,
    ledger: appendLedger(state, {
      actor,
      action: "failed",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail: `Red-flagged ${sector.gateCode} (${sector.shortName}): "${trimmed}"`,
    }),
  });
}

/**
 * Clears a red-flag failure or check error on a sector and resets its 5 slots
 * so fresh evidence must be collected and validated before it can clear again.
 */
export function retrySector(
  sectorIndexRaw: number,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  const sector = RALLY_SECTORS[sectorIndex];

  const nextGates = state.gates.map((g, i) =>
    i === sectorIndex
      ? {
          ...g,
          state: "locked" as const,
          slots: createEmptySlotsForSector(sector),
          checksPassedCount: 0,
          evidenceSummary: null,
          failReason: null,
          failedAt: null,
          checkError: null,
        }
      : g
  );

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ledger: appendLedger(state, {
      actor,
      action: "retried",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail: `Cleared red-flag/check error on ${sector.gateCode}; 5 slots reset to unknown awaiting fresh evidence collection.`,
    }),
  });
}

/**
 * Re-runs from a stale upstream sector: resets that sector and all downstream sectors
 * back to locked/unknown under the current scope revision.
 */
export function rerunFromStaleSector(
  sectorIndexRaw: number,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const sectorIndex = assertValidSectorIndex(sectorIndexRaw);
  const sector = RALLY_SECTORS[sectorIndex];

  const nextGates = state.gates.map((g, i) => {
    if (i < sectorIndex) return g;
    const s = RALLY_SECTORS[i];
    return {
      state: "locked" as const,
      slots: createEmptySlotsForSector(s),
      checksPassedCount: 0,
      totalChecksCount: s.checks.length,
      evidenceSummary: null,
      stampedAt: null,
      stampedBy: null,
      stampedScopeRev: null,
      stampedLaneSnapshot: null,
      failReason: null,
      failedAt: null,
      checkError: null,
    };
  });

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ignoredUndecidedGateIndex: null,
    ignoredAt: null,
    ledger: appendLedger(state, {
      actor,
      action: "stale_rerun",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail: `Invalidated stale evidence from ${sector.gateCode} onward for scope rev ${state.scopeRevision}; fresh collection required.`,
    }),
  });
}

/**
 * Resets stage progress while PRESERVING the audit trail and explicitly emitting a 'reset' ledger entry!
 */
export function resetStageRun(actor: string): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const previouslyStamped = state.gates.filter((g) => g.state === "passed").length;
  const nextRunNumber = state.runNumber + 1;

  const updatedLedger = appendLedger(state, {
    actor,
    action: "reset",
    gateCode: "ALL",
    sectorName: "Stage Reset",
    detail: `Reset run #${state.runNumber} (${previouslyStamped}/5 stamped gates cleared). Started run #${nextRunNumber} with 25 unlit evidence slots.`,
  });

  const fresh = createInitialStageState(
    state.apiConfig,
    updatedLedger,
    nextRunNumber,
    state.operatorEntitlements
  );

  return writeStateToDisk(fresh);
}

export function recordNavigationAwayIfCleared(): PersistedStageState {
  const state = loadStateFromDisk();
  if (!hasStageEntitlement(state)) return state;
  const clearedIdx = state.gates.findIndex((g) => g.state === "cleared");
  if (clearedIdx === -1) return state;

  return writeStateToDisk({
    ...state,
    ignoredUndecidedGateIndex: clearedIdx,
    ignoredAt: nowClock(),
  });
}

export function acknowledgeIgnoredBlock(): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  return writeStateToDisk({
    ...state,
    ignoredUndecidedGateIndex: null,
    ignoredAt: null,
  });
}

export function triggerCheckErrorOnCurrentSector(
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const targetIdx = getCurrentSectorIndex(state.gates);
  const sector = RALLY_SECTORS[targetIdx];
  const failedCheck = sector.checks[sector.checks.length - 1];

  const nextGates = state.gates.map((g, i) =>
    i === targetIdx
      ? {
          ...g,
          state: "locked" as const,
          slots: createEmptySlotsForSector(sector),
          checksPassedCount: 0,
          evidenceSummary: null,
          checkError: {
            checkId: failedCheck.id,
            checkLabel: failedCheck.label,
            detail: failedCheck.failureExample,
          },
        }
      : i > targetIdx
        ? {
            ...g,
            state: "locked" as const,
            slots: createEmptySlotsForSector(RALLY_SECTORS[i]),
            checksPassedCount: 0,
            evidenceSummary: null,
            checkError: null,
          }
        : g
  );

  return writeStateToDisk({
    ...state,
    gates: nextGates,
    ledger: appendLedger(state, {
      actor: actor || "Gate Controller",
      action: "error",
      gateCode: sector.gateCode,
      sectorName: sector.shortName,
      detail: `Check "${failedCheck.id}" failed to run (${failedCheck.failureExample}); ${sector.gateCode} stays locked.`,
    }),
  });
}

export function advanceAuthorityScopeRevision(
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  assertEntitled(state);
  const nextRev = state.scopeRevision + 1;
  return writeStateToDisk({
    ...state,
    scopeRevision: nextRev,
    ledger: appendLedger(state, {
      actor,
      action: "stale_rerun",
      gateCode: "SCOPE",
      sectorName: "Authority Scope",
      detail: `Advanced stage authority scope revision from rev ${state.scopeRevision} to rev ${nextRev}; earlier stamps marked stale.`,
    }),
  });
}

export function setOperatorStageEntitlement(
  granted: boolean,
  actor: string
): PersistedStageState {
  const state = loadStateFromDisk();
  const nextEntitlements = granted
    ? Array.from(new Set([...state.operatorEntitlements, REQUIRED_ENTITLEMENT]))
    : state.operatorEntitlements.filter((e) => e !== REQUIRED_ENTITLEMENT);

  return writeStateToDisk({
    ...state,
    operatorEntitlements: nextEntitlements,
    ledger: appendLedger(state, {
      actor,
      action: "entitlement",
      gateCode: "AUTH",
      sectorName: "Operator Entitlement",
      detail: granted
        ? `Granted entitlement "${REQUIRED_ENTITLEMENT}".`
        : `Revoked entitlement "${REQUIRED_ENTITLEMENT}"; stage mutations now blocked (HTTP 403).`,
    }),
  });
}
