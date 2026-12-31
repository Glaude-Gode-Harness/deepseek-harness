/**
 * Pure interpretation of observed FlowGate state for the containers artifact.
 *
 * The host reads the raw texts (`.flowgate/config.yaml`, `project.md`,
 * `state/ledger.jsonl`, `changes/<id>/status.json`, `archive/<id>/status.json`)
 * and passes them here; this module never touches the filesystem and never
 * reads a FlowGate ledger key. Gate satisfaction and task/evidence/review
 * counts are taken from the observed `status.json` records only — nothing is
 * inferred or fabricated.
 */
import { sha256Hex } from '../util/hash.js'

/** One observed gate check item (`gates[gate].items[]` in FlowGate `status.json`). */
export interface ObservedGateCheck {
  item: string
  passed: boolean
  priority?: string
  label?: string
  hint?: string
  details?: string[]
}

/** One observed gate record (`status.json` → `gates[gateId]`). */
export interface ObservedGate {
  state: string
  items: ObservedGateCheck[]
  submittedAt: string | null
  passedAt: string | null
  approvedAt: string | null
  approvedBy: string | null
  attempts: number | null
}

/** One observed task summary (`status.json` → `tasks[id]`). */
export interface ObservedTask {
  id: string
  status: string
  tdd: string
  evidenceIds: string[]
  reviewIds: string[]
  redObserved: boolean
}

/** Summary of a change as recorded in the artifact's `flowgate.changes[]`. */
export interface FlowgateObservedChange {
  id: string
  stage: string | null
  lifecycle: string | null
  title: string | null
  kind: string | null
  /** Observed gate states for the change (gate id → GateStateName). */
  gates: Record<string, string>
}

/** Observed FlowGate state at a pipeline point (keyless). */
export interface FlowgateObservedState {
  initialized: boolean
  project: string | null
  stage: string
  stageStatus: string
  changeId: string | null
  ledgerEntries: number
  ledgerHeadSeq: number | null
  ledgerHeadMac: string | null
  projectHash: string | null
  configHash: string | null
  changes: FlowgateObservedChange[]
  /** Full observed gate records for the selected change (gate id → record). */
  gates: Record<string, ObservedGate>
  tasks: ObservedTask[]
  evidenceCount: number
  reviewCount: number
  /** Path of the selected change's `status.json`, relative to `.flowgate/`. */
  statusRef: string | null
  /** SHA-256 of the selected change's raw `status.json` text. */
  statusHash: string | null
  /** True when the selected change is archived (stage is `archived`). */
  archived: boolean
}

/** Raw observed texts for one change directory. */
export interface FlowgateRawChange {
  /** Directory name (the change id is taken from `status.json` when present). */
  id: string
  statusText: string | null
  /** Path relative to `.flowgate/` (e.g. `changes/C-001/status.json`). */
  statusRef: string | null
}

/** Raw observed texts gathered by the host from `.flowgate/`. */
export interface FlowgateRawObservation {
  configText: string | null
  projectText: string | null
  ledgerText: string | null
  changes: FlowgateRawChange[]
  archived: FlowgateRawChange[]
}

export function emptyFlowgateObservedState(): FlowgateObservedState {
  return {
    initialized: false,
    project: null,
    stage: 'S0',
    stageStatus: 'uninitialized',
    changeId: null,
    ledgerEntries: 0,
    ledgerHeadSeq: null,
    ledgerHeadMac: null,
    projectHash: null,
    configHash: null,
    changes: [],
    gates: {},
    tasks: [],
    evidenceCount: 0,
    reviewCount: 0,
    statusRef: null,
    statusHash: null,
    archived: false,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function parseObject(text: string | null): Record<string, unknown> | null {
  if (text === null || text.trim() === '') return null
  try {
    const value = JSON.parse(text) as unknown
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

function parseGates(raw: unknown): Record<string, ObservedGate> {
  const out: Record<string, ObservedGate> = {}
  if (!isRecord(raw)) return out
  for (const [gateId, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue
    const items: ObservedGateCheck[] = []
    if (Array.isArray(value.items)) {
      for (const item of value.items) {
        if (!isRecord(item)) continue
        const itemId = asString(item.item) ?? asString(item.id)
        if (itemId === null || itemId === '') continue
        const details = asStringArray(item.details)
        items.push({
          item: itemId,
          passed: item.passed === true,
          ...(typeof item.priority === 'string' ? { priority: item.priority } : {}),
          ...(typeof item.label === 'string' ? { label: item.label } : {}),
          ...(typeof item.hint === 'string' ? { hint: item.hint } : {}),
          ...(details.length > 0 ? { details } : {}),
        })
      }
    }
    out[gateId] = {
      state: asString(value.state) ?? 'pending',
      items,
      submittedAt: asString(value.submittedAt),
      passedAt: asString(value.passedAt),
      approvedAt: asString(value.approvedAt),
      approvedBy: asString(value.approvedBy),
      attempts: typeof value.attempts === 'number' ? value.attempts : null,
    }
  }
  return out
}

function parseTasks(raw: unknown): ObservedTask[] {
  if (!isRecord(raw)) return []
  const tasks: ObservedTask[] = []
  for (const [key, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue
    tasks.push({
      id: asString(value.id) ?? key,
      status: asString(value.status) ?? 'pending',
      tdd: asString(value.tdd) ?? 'none',
      evidenceIds: asStringArray(value.evidenceIds),
      reviewIds: asStringArray(value.reviewIds),
      redObserved: value.redObserved === true,
    })
  }
  return tasks.sort((left, right) => left.id.localeCompare(right.id))
}

interface ParsedChange {
  raw: FlowgateRawChange
  id: string
  stage: string | null
  lifecycle: string | null
  title: string | null
  kind: string | null
  gates: Record<string, ObservedGate>
  tasks: ObservedTask[]
  evidenceCount: number
  reviewCount: number
  statusHash: string | null
}

function parseChange(raw: FlowgateRawChange): ParsedChange {
  const status = parseObject(raw.statusText)
  const gates = parseGates(status?.gates)
  const tasks = parseTasks(status?.tasks)
  const evidenceIds = new Set<string>(asStringArray(status?.evidenceIds))
  for (const task of tasks) for (const evidenceId of task.evidenceIds) evidenceIds.add(evidenceId)
  return {
    raw,
    id: asString(status?.id) ?? raw.id,
    stage: asString(status?.stage),
    lifecycle: asString(status?.lifecycle),
    title: asString(status?.title),
    kind: asString(status?.kind),
    gates,
    tasks,
    evidenceCount: evidenceIds.size,
    reviewCount: Array.isArray(status?.reviews) ? status.reviews.length : 0,
    statusHash: raw.statusText !== null ? sha256Hex(raw.statusText) : null,
  }
}

function gateStates(gates: Record<string, ObservedGate>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const gateId of Object.keys(gates).sort()) {
    const gate = gates[gateId]
    if (gate) out[gateId] = gate.state
  }
  return out
}

function toSummary(change: ParsedChange): FlowgateObservedChange {
  return {
    id: change.id,
    stage: change.stage,
    lifecycle: change.lifecycle,
    title: change.title,
    kind: change.kind,
    gates: gateStates(change.gates),
  }
}

/**
 * Interpret raw `.flowgate/` texts into the observed state recorded on a
 * container artifact revision.
 *
 * Selection follows FlowGate's active change when there is one; otherwise the
 * first change, and when only archived changes exist the last archived one is
 * reported as stage `archived` (lifecycle `archived`). A change whose
 * `status.json` says `lifecycle: archived` is also reported as archived.
 */
export function interpretFlowgateState(raw: FlowgateRawObservation): FlowgateObservedState {
  const state = emptyFlowgateObservedState()
  if (raw.configText === null) return state
  state.initialized = true

  const projectText = raw.projectText ?? ''
  const heading = projectText.split(/\r?\n/).find((line) => line.startsWith('# '))
  state.project = heading ? heading.replace(/^#\s*/, '').trim() : null
  state.projectHash = raw.projectText !== null ? sha256Hex(projectText) : null
  state.configHash = sha256Hex(raw.configText)

  if (raw.ledgerText !== null) {
    for (const line of raw.ledgerText.split(/\r?\n/)) {
      if (line.trim() === '') continue
      try {
        const event = JSON.parse(line) as unknown
        if (!isRecord(event)) continue
        state.ledgerEntries += 1
        if (typeof event.seq === 'number') state.ledgerHeadSeq = event.seq
        if (typeof event.mac === 'string') state.ledgerHeadMac = event.mac
      } catch {
        // Malformed ledger lines are reported by FlowGate's own ledger engine; ignored here.
      }
    }
  }

  const opened = raw.changes.map(parseChange)
  const archived = raw.archived.map(parseChange)
  state.changes = opened.map(toSummary)

  let selected: ParsedChange | null =
    opened.find((change) => change.lifecycle === 'active') ?? opened.find((change) => change.lifecycle !== 'archived') ?? opened[0] ?? null
  let isArchived = selected?.lifecycle === 'archived'
  if (selected === null && archived.length > 0) {
    selected = archived[archived.length - 1] ?? null
    isArchived = true
  }

  if (selected === null) {
    state.stage = 'S0'
    state.stageStatus = 'pending'
    return state
  }

  if (isArchived) {
    state.stage = 'archived'
    state.stageStatus = 'archived'
    state.archived = true
  } else {
    state.stage = selected.stage ?? 'S0'
    state.stageStatus = selected.lifecycle ?? 'active'
  }
  state.changeId = selected.id
  state.gates = selected.gates
  state.tasks = selected.tasks
  state.evidenceCount = selected.evidenceCount
  state.reviewCount = selected.reviewCount
  state.statusRef = selected.raw.statusRef
  state.statusHash = selected.statusHash
  return state
}
