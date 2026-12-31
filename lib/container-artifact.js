/**
 * Container artifact evolution — immutable revisions of a Container through the pipeline.
 *
 * A Container is a first-class kernel object (aios.container/1). Its record is mutated in
 * place by the Host, so it does not by itself preserve how the artifact evolved. This module
 * records immutable snapshots of the observed container record at a pipeline point:
 *
 *   - schema: aios.container-artifact/1 (one JSON object per revision)
 *   - append-only local ledger: $DSH_HOME/aios/container-artifacts.jsonl
 *   - digest over the canonical record (excluding `digest`), chained by `previousDigest`
 *   - stage from the observed FlowGate state; role mapped to the DESIGN container loop shape
 *   - evidence refs only (observed stores + FlowGate ledger/project/config); no secrets
 *
 * Runtime evidence only: aios.container/1 now records kind/parentId and commit-pinned GitHub
 * validation, so the Super Container and repository child roles are classified from those
 * observed fields. Product membership lists, Worker/Delegation/ExecutionEvent records and
 * product release/export do not exist yet. This module never reads a FlowGate ledger key and
 * never fabricates execution evidence.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ARTIFACT_SCHEMA = 'aios.container-artifact/1'
export const PIPELINE_SCHEMA = 'aios.container-artifact-pipeline/1'
const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_PIPELINE_PATH = path.join(MODULE_ROOT, 'settings', 'container-artifact-pipeline.json')
const sha256 = (value) => createHash('sha256').update(value).digest('hex')

/** Load the pipeline step/gate definitions. Each step's gate is what is required to produce the outcome and validate it. */
export function loadPipeline(file = DEFAULT_PIPELINE_PATH) {
  const text = fs.readFileSync(file, 'utf8')
  const doc = JSON.parse(text)
  if (doc.schema !== PIPELINE_SCHEMA) throw new Error(`unsupported pipeline schema: ${doc.schema}`)
  if (!Array.isArray(doc.steps) || doc.steps.length === 0) throw new Error('pipeline has no steps')
  const byStage = new Map(doc.steps.map((s) => [s.stage, s]))
  return { schema: doc.schema, version: doc.version || null, digest: sha256(text), steps: doc.steps, byStage, file }
}

/** Gate block for a revision: the requirements for the outcome + validation, plus the observed satisfaction state. */
function gateForStep(step, fg) {
  if (!step) {
    return { id: null, label: null, approval: null, outcome: null, required: [], validation: [], checks: [], status: 'unknown', validated: false, validationEvidence: [] }
  }
  let status = 'pending'
  if (step.gate) {
    if (!fg.initialized) status = 'uninitialized'
    else if (fg.stage !== step.stage) status = 'not-reached'
    else if (fg.stageStatus === 'pending') status = 'pending'
    else if (fg.stageStatus === 'active') status = 'in-progress'
    else status = fg.stageStatus || 'pending'
  } else status = 'n/a'
  return {
    id: step.gate || null,
    label: step.gateLabel || null,
    approval: step.approval || null,
    alsoGates: step.alsoGates || [],
    outcome: step.outcome || null,
    required: step.required || [],
    validation: step.validation || [],
    checks: step.checks || [],
    status,
    validated: false,
    validationEvidence: [],
  }
}

/** Digest of a revision record, excluding the digest field itself. */
export function artifactDigest(record) {
  const copy = { ...record }
  delete copy.digest
  return sha256(JSON.stringify(copy))
}

/** The observed parts of an aios.container/1 record that belong in the artifact snapshot. */
export function observedContainer(container) {
  return {
    id: container.id,
    schema: container.schema || null,
    name: container.name || null,
    revision: container.revision ?? null,
    owner: container.owner || null,
    status: container.status || null,
    mode: container.mode || null,
    kind: container.kind || null,
    parentId: container.parentId || null,
    resources: container.resources || null,
    github: Array.isArray(container.github) ? container.github : [],
    githubValidation: container.githubValidation || null,
    policy: container.policy || null,
    access: container.access || null,
    attachments: container.attachments || null,
    createdAt: container.createdAt || null,
    updatedAt: container.updatedAt || null,
  }
}

export function readContainerStore(file) {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'))
  return doc?.global?.containers && typeof doc.global.containers === 'object' ? Object.values(doc.global.containers) : []
}

/** Observed FlowGate state (keyless; reads config/project/ledger/changes only). */
export function readFlowgateState(dir) {
  const state = {
    initialized: false, project: null, stage: 'S0', stageStatus: 'uninitialized', changeId: null,
    ledgerEntries: 0, ledgerHeadSeq: null, ledgerHeadMac: null, projectHash: null, configHash: null, changes: [],
  }
  if (!dir || !fs.existsSync(path.join(dir, 'config.yaml'))) return state
  state.initialized = true
  const projectFile = path.join(dir, 'project.md')
  const configFile = path.join(dir, 'config.yaml')
  const projectText = fs.existsSync(projectFile) ? fs.readFileSync(projectFile, 'utf8') : ''
  state.project = (projectText.split(/\r?\n/).find((l) => l.startsWith('# ')) || '# FlowGate project').replace(/^#\s*/, '').trim()
  state.projectHash = projectText ? sha256(projectText) : null
  state.configHash = fs.existsSync(configFile) ? sha256(fs.readFileSync(configFile)) : null
  const ledgerFile = path.join(dir, 'state', 'ledger.jsonl')
  if (fs.existsSync(ledgerFile)) {
    for (const line of fs.readFileSync(ledgerFile, 'utf8').split(/\r?\n/).filter((l) => l.trim())) {
      try {
        const ev = JSON.parse(line)
        state.ledgerEntries++
        if (ev.seq !== undefined && ev.seq !== null) state.ledgerHeadSeq = ev.seq
        if (typeof ev.mac === 'string') state.ledgerHeadMac = ev.mac
      } catch { /* malformed lines are reported by the graph builder, not here */ }
    }
  }
  const changesDir = path.join(dir, 'changes')
  if (fs.existsSync(changesDir)) {
    for (const entry of fs.readdirSync(changesDir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name))) {
      let status = {}
      const statusFile = path.join(changesDir, entry.name, 'status.json')
      if (fs.existsSync(statusFile)) { try { status = JSON.parse(fs.readFileSync(statusFile, 'utf8')) } catch { status = {} } }
      state.changes.push({ id: entry.name, stage: status.stage || null, lifecycle: status.lifecycle || null, title: status.title || null })
    }
  }
  const active = state.changes.find((c) => c.lifecycle === 'active') || state.changes[0] || null
  if (active) {
    state.stage = active.stage || 'S0'
    state.stageStatus = active.lifecycle || 'active'
    state.changeId = active.id
  } else {
    state.stage = 'S0'
    state.stageStatus = 'pending'
    state.changeId = null
  }
  return state
}

/** Map an observed container to a role in the approved loop shape from its declared kind and resources. */
export function roleForContainer(container) {
  const kind = container?.kind || 'container'
  if (kind === 'super-container') {
    return {
      shape: 'super-container',
      shapeNode: 'aios:design:super-container',
      confidence: 'observed',
      note: 'Mapped from the observed aios.container/1 kind=super-container; the Super Container is the product boundary. Product membership lists and release/export remain unimplemented.',
    }
  }
  const repo = container?.resources?.repo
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

/** Build the next immutable artifact revision from observed container + FlowGate state. */
export function buildArtifactRevision({ container, flowgate, recordedAt = new Date().toISOString(), previous = null, flowgateStateDir = '.flowgate', pipeline = null }) {
  if (!container || !container.id) throw new Error('container record is required')
  const observed = observedContainer(container)
  const role = roleForContainer(observed)
  const fg = flowgate && typeof flowgate === 'object' ? flowgate : {
    project: null, stage: 'S0', stageStatus: 'uninitialized', changeId: null, ledgerEntries: 0, ledgerHeadSeq: null, ledgerHeadMac: null, projectHash: null, configHash: null, changes: [],
  }
  const steps = pipeline && typeof pipeline.byStage?.get === 'function' ? pipeline : loadPipeline()
  const step = steps.byStage.get(fg.stage) || null
  const gate = gateForStep(step, fg)
  const evidence = [
    { ref: `aios_containers.json#containers/${observed.id}`, sha256: sha256(JSON.stringify(observed)) },
  ]
  if (fg.ledgerHeadSeq !== null && fg.ledgerHeadSeq !== undefined) evidence.push({ ref: `${flowgateStateDir}/state/ledger.jsonl#seq=${fg.ledgerHeadSeq}`, sha256: fg.ledgerHeadMac || null })
  if (fg.projectHash) evidence.push({ ref: `${flowgateStateDir}/project.md`, sha256: fg.projectHash })
  if (fg.configHash) evidence.push({ ref: `${flowgateStateDir}/config.yaml`, sha256: fg.configHash })
  const record = {
    schema: ARTIFACT_SCHEMA,
    artifactId: `ctrart_${observed.id}`,
    containerId: observed.id,
    revision: previous ? Number(previous.revision) + 1 : 1,
    recordedAt,
    stage: fg.stage || 'S0',
    stageLabel: step?.stageLabel || null,
    stageStatus: fg.stageStatus || 'pending',
    pipeline: { schema: steps.schema, version: steps.version, digest: steps.digest },
    gate,
    flowgate: {
      project: fg.project || null,
      changeId: fg.changeId || null,
      ledgerEntries: fg.ledgerEntries ?? 0,
      ledgerHeadSeq: fg.ledgerHeadSeq ?? null,
      ledgerHeadMac: fg.ledgerHeadMac ?? null,
      changes: fg.changes || [],
    },
    role,
    container: observed,
    recordGaps: [
      'aios.container/1 has kind and parentId, and github[]/githubValidation; product membership list, release/export and the six-role/Kernel/Shell model do not exist yet.',
      'Worker, Delegation and ExecutionEvent runtime records do not exist yet.',
    ],
    evidence,
    previousDigest: previous ? previous.digest || null : null,
    digest: null,
  }
  record.digest = artifactDigest(record)
  return record
}

/** Material fingerprint (container snapshot + pipeline point + role + evidence refs); used to avoid duplicate revisions. */
export function artifactFingerprint(record) {
  return sha256(JSON.stringify({ container: record.container, flowgate: record.flowgate, stage: record.stage, stageStatus: record.stageStatus, gate: record.gate, pipeline: record.pipeline, role: record.role, evidence: record.evidence }))
}

export function readArtifacts(file) {
  if (!file || !fs.existsSync(file)) return []
  const records = []
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim())) {
    records.push(JSON.parse(line))
  }
  return records
}

export function appendArtifactRevision(file, record) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.appendFileSync(file, `${JSON.stringify(record)}\n`)
}

/** Verify schema, per-record digest, monotonically chained revisions and previousDigest linkage. */
export function verifyArtifacts(records) {
  const problems = []
  const byContainer = new Map()
  records.forEach((rec, i) => {
    const label = `artifact line ${i + 1}`
    if (!rec || typeof rec !== 'object') { problems.push(`${label}: not an object`); return }
    if (rec.schema !== ARTIFACT_SCHEMA) problems.push(`${label}: schema ${JSON.stringify(rec.schema)} != ${ARTIFACT_SCHEMA}`)
    if (artifactDigest(rec) !== rec.digest) problems.push(`${label}: digest mismatch for ${rec.containerId} r${rec.revision}`)
    const list = byContainer.get(rec.containerId) || []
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
