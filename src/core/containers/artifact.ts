/**
 * Container artifact evolution — immutable revisions of a Container through the
 * FlowGate pipeline.
 *
 * A Container is a first-class kernel object (aios.container/1). Its record is
 * mutated in place by the Host, so it does not by itself preserve how the
 * artifact evolved. This module builds immutable snapshots of the observed
 * container record at a FlowGate pipeline point:
 *
 *   - schema: aios.container-artifact/1 (one JSON object per revision)
 *   - append-only local ledger: $DSH_HOME/aios/container-artifacts.jsonl
 *   - digest over the canonical record (excluding `digest`), chained by `previousDigest`
 *   - stage / gate / gate satisfaction / task summaries from observed FlowGate
 *     state (status.json + ledger head + project/config hashes); nothing inferred
 *   - role mapped to the approved container loop shape from observed fields
 *   - evidence refs only (observed stores + FlowGate state); no secrets
 *
 * Moved into FlowGate core from the AI OS desktop repository
 * (`lib/container-artifact.js`) so the process, the parity artifact and the
 * containers bundle share one versioned, pinned home. The pure core never
 * touches the filesystem; the host module (`src/host/containers`) reads the
 * observed stores/state and appends revisions at FlowGate state transitions.
 */
import { sha256Hex } from '../util/hash.js'
import {
  CONTAINER_PIPELINE_DEFINITION,
  CONTAINER_PIPELINE_SCHEMA,
  CONTAINER_PIPELINE_VERSION,
  type ContainerPipelineDefinition,
  type ContainerPipelineStep,
} from './pipeline.js'
import {
  emptyFlowgateObservedState,
  type FlowgateObservedChange,
  type FlowgateObservedState,
  type ObservedGateCheck,
  type ObservedTask,
} from './observe.js'

export const CONTAINER_ARTIFACT_SCHEMA = 'aios.container-artifact/1'
export { CONTAINER_PIPELINE_SCHEMA, CONTAINER_PIPELINE_VERSION }

/** Pipeline loaded for artifact construction (definition + digest + stage index). */
export interface ContainerPipeline {
  schema: string
  version: string | null
  digest: string
  steps: ContainerPipelineStep[]
  byStage: Map<string, ContainerPipelineStep>
}

/** Validate a pipeline definition and compute its canonical digest. */
export function loadContainerPipeline(definition: ContainerPipelineDefinition = CONTAINER_PIPELINE_DEFINITION): ContainerPipeline {
  if (definition.schema !== CONTAINER_PIPELINE_SCHEMA) throw new Error(`unsupported pipeline schema: ${String(definition.schema)}`)
  if (!Array.isArray(definition.steps) || definition.steps.length === 0) throw new Error('pipeline has no steps')
  const steps = definition.steps.map((step) => ({
    ...step,
    required: [...(step.required ?? [])],
    validation: [...(step.validation ?? [])],
    checks: [...(step.checks ?? [])],
    ...(step.alsoGates ? { alsoGates: [...step.alsoGates] } : {}),
  }))
  const byStage = new Map(steps.map((step) => [step.stage, step]))
  return {
    schema: definition.schema,
    version: definition.version ?? null,
    digest: sha256Hex(JSON.stringify(definition)),
    steps,
    byStage,
  }
}

/** The observed parts of an aios.container/1 record that belong in the artifact snapshot. */
export interface ObservedContainer {
  id: string
  schema: string | null
  name: string | null
  revision: number | null
  owner: string | null
  status: string | null
  mode: string | null
  kind: string | null
  parentId: string | null
  resources: Record<string, unknown> | null
  github: unknown[]
  githubValidation: unknown
  policy: Record<string, unknown> | null
  access: Record<string, unknown> | null
  attachments: Record<string, unknown> | null
  createdAt: string | null
  updatedAt: string | null
}

export interface ContainerRole {
  shape: 'super-container' | 'repo-container' | 'container'
  shapeNode: string | null
  confidence: 'observed' | 'unclassified'
  note: string
}

export interface ContainerGateValidationItem {
  item: string
  observed: boolean
  passed: boolean | null
  priority?: string
  label?: string
  details?: string[]
  hint?: string
}

export interface ContainerArtifactGate {
  id: string | null
  label: string | null
  approval: string | null
  alsoGates: string[]
  outcome: string | null
  required: string[]
  validation: string[]
  checks: string[]
  /** Observed gate state (or derived pipeline-point status before observation). */
  status: string
  /** True only when the observed gate passed, every declared check passed, and human approval was observed. */
  validated: boolean
  validationEvidence: ContainerGateValidationItem[]
  observed: {
    state: string
    passedAt: string | null
    approvedAt: string | null
    approvedBy: string | null
    approvalSatisfied: boolean
    items: ObservedGateCheck[]
    extraChecks: string[]
    missingChecks: string[]
  } | null
}

export interface ContainerPipelineRef {
  schema: string
  version: string | null
  digest: string
}

export interface ContainerArtifactFlowgate {
  project: string | null
  changeId: string | null
  ledgerEntries: number
  ledgerHeadSeq: number | null
  ledgerHeadMac: string | null
  changes: FlowgateObservedChange[]
  /** Observed gate states for the selected change (gate id → state). */
  gates: Record<string, string>
  tasks: ObservedTask[]
  evidenceCount: number
  reviewCount: number
  statusRef: string | null
  statusHash: string | null
  archived: boolean
}

export interface ContainerArtifactEvidence {
  ref: string
  sha256: string | null
}

export interface ContainerArtifactRecord {
  schema: string
  artifactId: string
  containerId: string
  revision: number
  recordedAt: string
  stage: string
  stageLabel: string | null
  stageStatus: string
  pipeline: ContainerPipelineRef
  gate: ContainerArtifactGate
  flowgate: ContainerArtifactFlowgate
  role: ContainerRole
  container: ObservedContainer
  recordGaps: string[]
  evidence: ContainerArtifactEvidence[]
  previousDigest: string | null
  digest: string
}

const RECORD_GAPS = [
  'aios.container/1 has kind and parentId, and github[]/githubValidation; product membership list, release/export and the six-role/Kernel/Shell model do not exist yet.',
  'Worker, Delegation and ExecutionEvent runtime records do not exist yet.',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null
}

/** Digest of a revision record, excluding the digest field itself. */
export function artifactDigest(record: { digest?: unknown }): string {
  const copy: Record<string, unknown> = { ...(record as Record<string, unknown>) }
  delete copy.digest
  return sha256Hex(JSON.stringify(copy))
}

/** The observed parts of an aios.container/1 record that belong in the artifact snapshot. */
export function observedContainer(container: Record<string, unknown>): ObservedContainer {
  return {
    id: String(container.id ?? ''),
    schema: asString(container.schema),
    name: asString(container.name),
    revision: typeof container.revision === 'number' ? container.revision : null,
    owner: asString(container.owner),
    status: asString(container.status),
    mode: asString(container.mode),
    kind: asString(container.kind),
    parentId: asString(container.parentId),
    resources: asRecord(container.resources),
    github: Array.isArray(container.github) ? [...container.github] : [],
    githubValidation: container.githubValidation ?? null,
    policy: asRecord(container.policy),
    access: asRecord(container.access),
    attachments: asRecord(container.attachments),
    createdAt: asString(container.createdAt),
    updatedAt: asString(container.updatedAt),
  }
}

/** Map an observed container to a role in the approved loop shape from its declared kind and resources. */
export function roleForContainer(container: ObservedContainer): ContainerRole {
  const kind = container.kind ?? 'container'
  if (kind === 'super-container') {
    return {
      shape: 'super-container',
      shapeNode: 'aios:design:super-container',
      confidence: 'observed',
      note: 'Mapped from the observed aios.container/1 kind=super-container; the Super Container is the product boundary. Product membership lists and release/export remain unimplemented.',
    }
  }
  const repo = isRecord(container.resources?.repo) ? container.resources.repo : null
  const hasRepo = Boolean(repo && (repo.root || repo.remote || repo.branch || repo.cwd))
  if (hasRepo) {
    return {
      shape: 'repo-container',
      shapeNode: 'aios:design:repo-container',
      confidence: 'observed',
      note: 'Mapped to the repo-container loop role from the observed kind=container and resources.repo; parentId records the product Super Container. Workers/delegations/execution events remain unimplemented.',
    }
  }
  return {
    shape: 'container',
    shapeNode: null,
    confidence: 'unclassified',
    note: 'No repo resource on this kind=container record; the loop role is not classified yet.',
  }
}

/** Fill defaults so callers may pass an older/partial observed-state shape. */
export function normalizeFlowgateObservedState(input: Partial<FlowgateObservedState> | null | undefined): FlowgateObservedState {
  const base = emptyFlowgateObservedState()
  if (!input || typeof input !== 'object') return base
  return {
    ...base,
    ...input,
    changes: Array.isArray(input.changes) ? input.changes : [],
    gates: input.gates ?? {},
    tasks: Array.isArray(input.tasks) ? input.tasks : [],
    evidenceCount: typeof input.evidenceCount === 'number' ? input.evidenceCount : 0,
    reviewCount: typeof input.reviewCount === 'number' ? input.reviewCount : 0,
    statusRef: input.statusRef ?? null,
    statusHash: input.statusHash ?? null,
    archived: input.archived === true,
  }
}

/**
 * Gate block for a revision: outcome/validation requirements for the pipeline
 * step plus the observed satisfaction state from FlowGate's `status.json`.
 *
 * `status` keeps the pipeline-point meaning before any gate record is observed
 * (uninitialized / not-reached / pending / in-progress), and reports the
 * observed FlowGate gate state (passed / failed / rejected / awaiting /
 * skipped) once a record exists for the current step.
 */
export function gateForStep(step: ContainerPipelineStep | null, flowgate: FlowgateObservedState): ContainerArtifactGate {
  if (!step) {
    return {
      id: null,
      label: null,
      approval: null,
      alsoGates: [],
      outcome: null,
      required: [],
      validation: [],
      checks: [],
      status: 'unknown',
      validated: false,
      validationEvidence: [],
      observed: null,
    }
  }

  const observed = step.gate ? (flowgate.gates?.[step.gate] ?? null) : null
  let status: string
  if (step.gate) {
    if (!flowgate.initialized) status = 'uninitialized'
    else if (flowgate.stage !== step.stage) status = 'not-reached'
    else if (observed && observed.state !== 'pending') status = observed.state
    else if (flowgate.stageStatus === 'pending') status = 'pending'
    else if (flowgate.stageStatus === 'active') status = 'in-progress'
    else status = flowgate.stageStatus || 'pending'
  } else {
    status = 'n/a'
  }

  const declared = [...(step.checks ?? [])]
  const validationEvidence: ContainerGateValidationItem[] = declared.map((checkId) => {
    const item = observed?.items.find((candidate) => candidate.item === checkId)
    if (!item) return { item: checkId, observed: false, passed: null }
    return {
      item: checkId,
      observed: true,
      passed: item.passed,
      ...(item.priority !== undefined ? { priority: item.priority } : {}),
      ...(item.label !== undefined ? { label: item.label } : {}),
      ...(item.details !== undefined ? { details: [...item.details] } : {}),
      ...(item.hint !== undefined ? { hint: item.hint } : {}),
    }
  })
  const observedIds = new Set((observed?.items ?? []).map((item) => item.item))
  const declaredSet = new Set(declared)
  const missingChecks = declared.filter((checkId) => !observedIds.has(checkId))
  const extraChecks = (observed?.items ?? []).map((item) => item.item).filter((checkId) => !declaredSet.has(checkId))
  const declaredPassed = declared.length === 0 ? true : validationEvidence.every((item) => item.observed && item.passed === true)
  const approvalSatisfied =
    step.approval !== 'human' ||
    Boolean(observed && (observed.approvedAt !== null || observed.approvedBy === 'owner' || observed.approvedBy === 'auto'))
  const validated = Boolean(observed && observed.state === 'passed' && declaredPassed && approvalSatisfied)

  return {
    id: step.gate ?? null,
    label: step.gateLabel ?? null,
    approval: step.approval ?? null,
    alsoGates: [...(step.alsoGates ?? [])],
    outcome: step.outcome ?? null,
    required: [...(step.required ?? [])],
    validation: [...(step.validation ?? [])],
    checks: declared,
    status,
    validated,
    validationEvidence,
    observed: observed
      ? {
          state: observed.state,
          passedAt: observed.passedAt,
          approvedAt: observed.approvedAt,
          approvedBy: observed.approvedBy,
          approvalSatisfied,
          items: observed.items.map((item) => ({ ...item, ...(item.details !== undefined ? { details: [...item.details] } : {}) })),
          extraChecks,
          missingChecks,
        }
      : null,
  }
}

function gateStates(gates: FlowgateObservedState['gates']): Record<string, string> {
  const out: Record<string, string> = {}
  for (const gateId of Object.keys(gates).sort()) {
    const gate = gates[gateId]
    if (gate) out[gateId] = gate.state
  }
  return out
}

export interface BuildArtifactRevisionInput {
  container: Record<string, unknown>
  flowgate?: Partial<FlowgateObservedState> | null
  recordedAt?: string
  previous?: ContainerArtifactRecord | null
  flowgateStateDir?: string
  pipeline?: ContainerPipeline | null
}

/** Build the next immutable artifact revision from an observed container + observed FlowGate state. */
export function buildArtifactRevision(input: BuildArtifactRevisionInput): ContainerArtifactRecord {
  const container = input.container
  if (!isRecord(container) || typeof container.id !== 'string' || container.id === '') throw new Error('container record is required')
  const recordedAt = input.recordedAt ?? new Date().toISOString()
  const previous = input.previous ?? null
  const flowgateStateDir = (input.flowgateStateDir ?? '.flowgate').replace(/\/+$/, '')
  const steps = input.pipeline && typeof input.pipeline.byStage?.get === 'function' ? input.pipeline : loadContainerPipeline()
  const observedContainerRecord = observedContainer(container)
  const role = roleForContainer(observedContainerRecord)
  const fg = normalizeFlowgateObservedState(input.flowgate)
  const step = steps.byStage.get(fg.stage) ?? null
  const gate = gateForStep(step, fg)

  const evidence: ContainerArtifactEvidence[] = [
    { ref: `aios_containers.json#containers/${observedContainerRecord.id}`, sha256: sha256Hex(JSON.stringify(observedContainerRecord)) },
  ]
  if (fg.ledgerHeadSeq !== null && fg.ledgerHeadSeq !== undefined) {
    evidence.push({ ref: `${flowgateStateDir}/state/ledger.jsonl#seq=${fg.ledgerHeadSeq}`, sha256: fg.ledgerHeadMac ?? null })
  }
  if (fg.projectHash) evidence.push({ ref: `${flowgateStateDir}/project.md`, sha256: fg.projectHash })
  if (fg.configHash) evidence.push({ ref: `${flowgateStateDir}/config.yaml`, sha256: fg.configHash })
  if (fg.statusRef && fg.statusHash) evidence.push({ ref: `${flowgateStateDir}/${fg.statusRef.replace(/^\/+/, '')}`, sha256: fg.statusHash })

  const record: ContainerArtifactRecord = {
    schema: CONTAINER_ARTIFACT_SCHEMA,
    artifactId: `ctrart_${observedContainerRecord.id}`,
    containerId: observedContainerRecord.id,
    revision: previous ? Number(previous.revision) + 1 : 1,
    recordedAt,
    stage: fg.stage || 'S0',
    stageLabel: step?.stageLabel ?? null,
    stageStatus: fg.stageStatus || 'pending',
    pipeline: { schema: steps.schema, version: steps.version, digest: steps.digest },
    gate,
    flowgate: {
      project: fg.project || null,
      changeId: fg.changeId || null,
      ledgerEntries: fg.ledgerEntries ?? 0,
      ledgerHeadSeq: fg.ledgerHeadSeq ?? null,
      ledgerHeadMac: fg.ledgerHeadMac ?? null,
      changes: fg.changes ?? [],
      gates: gateStates(fg.gates ?? {}),
      tasks: fg.tasks ?? [],
      evidenceCount: fg.evidenceCount ?? 0,
      reviewCount: fg.reviewCount ?? 0,
      statusRef: fg.statusRef ?? null,
      statusHash: fg.statusHash ?? null,
      archived: fg.archived === true,
    },
    role,
    container: observedContainerRecord,
    recordGaps: [...RECORD_GAPS],
    evidence,
    previousDigest: previous ? (previous.digest ?? null) : null,
    digest: '',
  }
  record.digest = artifactDigest(record)
  return record
}

/**
 * Material fingerprint (container snapshot + observed FlowGate point + gate
 * observation + role + evidence refs); used to avoid duplicate revisions.
 * `recordedAt` and `revision`/`previousDigest`/`digest` are intentionally excluded.
 */
export function artifactFingerprint(record: ContainerArtifactRecord): string {
  return sha256Hex(
    JSON.stringify({
      container: record.container,
      flowgate: record.flowgate,
      stage: record.stage,
      stageStatus: record.stageStatus,
      gate: record.gate,
      pipeline: record.pipeline,
      role: record.role,
      evidence: record.evidence,
    }),
  )
}

/** Parse the container store (`$DSH_HOME/storages/aios_containers.json`) into container records. */
export function parseContainerStore(text: string): Record<string, unknown>[] {
  const doc = JSON.parse(text) as unknown
  if (!isRecord(doc) || !isRecord(doc.global) || !isRecord(doc.global.containers)) return []
  return Object.values(doc.global.containers).filter(isRecord)
}

export interface ParsedArtifactLedger {
  records: ContainerArtifactRecord[]
  problems: string[]
}

/** Parse the append-only artifact ledger text; malformed lines are reported, never silently dropped. */
export function parseArtifactLedger(text: string): ParsedArtifactLedger {
  const records: ContainerArtifactRecord[] = []
  const problems: string[] = []
  const lines = text.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    if (line.trim() === '') continue
    try {
      const parsed = JSON.parse(line) as unknown
      if (!isRecord(parsed)) {
        problems.push(`artifact line ${index + 1}: not an object`)
        continue
      }
      records.push(parsed as unknown as ContainerArtifactRecord)
    } catch {
      problems.push(`artifact line ${index + 1}: malformed JSON`)
    }
  }
  return { records, problems }
}

/** Verify schema, per-record digest, monotonically chained revisions and previousDigest linkage. */
export function verifyArtifacts(records: ContainerArtifactRecord[]): { ok: boolean; problems: string[]; revisions: number; containers: number } {
  const problems: string[] = []
  const byContainer = new Map<string, ContainerArtifactRecord[]>()
  records.forEach((rec, index) => {
    const label = `artifact line ${index + 1}`
    if (!rec || typeof rec !== 'object') {
      problems.push(`${label}: not an object`)
      return
    }
    if (rec.schema !== CONTAINER_ARTIFACT_SCHEMA) problems.push(`${label}: schema ${JSON.stringify(rec.schema)} != ${CONTAINER_ARTIFACT_SCHEMA}`)
    if (artifactDigest(rec) !== rec.digest) problems.push(`${label}: digest mismatch for ${rec.containerId} r${rec.revision}`)
    const list = byContainer.get(rec.containerId) ?? []
    const prev = list[list.length - 1]
    if (!prev) {
      if (rec.revision !== 1) problems.push(`${label}: first revision for ${rec.containerId} must be 1 (found ${rec.revision})`)
    } else {
      if (rec.revision !== prev.revision + 1) problems.push(`${label}: revision ${rec.revision} does not follow ${prev.revision} for ${rec.containerId}`)
      if (rec.previousDigest !== prev.digest) problems.push(`${label}: previousDigest does not match the previous revision for ${rec.containerId}`)
    }
    list.push(rec)
    byContainer.set(rec.containerId, list)
  })
  return { ok: problems.length === 0, problems, revisions: records.length, containers: byContainer.size }
}
