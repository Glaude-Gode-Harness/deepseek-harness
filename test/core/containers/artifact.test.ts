/**
 * Containers artifact core tests — pipeline ↔ FlowGate gates, observed gate
 * satisfaction, digest chain and role classification.
 */
import { describe, expect, it } from 'vitest'
import { GATE_CHECKS } from '../../../src/core/artifacts/checks.js'
import {
  CONTAINER_ARTIFACT_SCHEMA,
  CONTAINER_PIPELINE_SCHEMA,
  CONTAINER_PIPELINE_VERSION,
  artifactDigest,
  artifactFingerprint,
  buildArtifactRevision,
  gateForStep,
  loadContainerPipeline,
  normalizeFlowgateObservedState,
  parseArtifactLedger,
  parseContainerStore,
  roleForContainer,
  verifyArtifacts,
  type ContainerArtifactRecord,
} from '../../../src/core/containers/artifact.js'
import {
  emptyFlowgateObservedState,
  interpretFlowgateState,
  type FlowgateRawObservation,
  type ObservedGate,
  type ObservedGateCheck,
} from '../../../src/core/containers/observe.js'
import { CONTAINER_PIPELINE_DEFINITION } from '../../../src/core/containers/pipeline.js'

function containerFixture(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema: 'aios.container/1',
    id: 'cnt_fixture',
    name: 'Fixture Container',
    revision: 3,
    owner: 'usr_fixture',
    status: 'active',
    mode: 'developer',
    resources: {
      repo: { cwd: '', root: '/fixture/repo', remote: '', branch: 'main', provider: 'Git' },
      docs: null,
      artifacts: [],
      connections: ['board'],
    },
    policy: { allowedTools: null, deniedTools: [] },
    access: { grants: [] },
    attachments: {
      sessions: [{ sessionId: 'session-fixture', principalId: 'usr_fixture', role: 'admin', kind: 'session' }],
      apps: [],
    },
    createdAt: '2026-12-30T23:30:50.977Z',
    updatedAt: '2026-12-31T00:31:47.394Z',
    ...overrides,
  }
}

function gateItem(item: string, passed: boolean, extra: Partial<ObservedGateCheck> = {}): ObservedGateCheck {
  return { item, passed, ...extra }
}

function gateRecord(state: string, items: ObservedGateCheck[] = [], extra: Partial<ObservedGate> = {}): ObservedGate {
  return {
    state,
    items,
    submittedAt: '2026-12-31T01:00:00.000Z',
    passedAt: state === 'passed' ? '2026-12-31T01:00:00.000Z' : null,
    approvedAt: null,
    approvedBy: null,
    attempts: 1,
    ...extra,
  }
}

interface RawFixture {
  stage?: string
  lifecycle?: string
  gates?: Record<string, ObservedGate>
  tasks?: Record<string, unknown>
  reviews?: unknown[]
  topEvidenceIds?: string[]
  archived?: boolean
  inChangesArchived?: boolean
  withChange?: boolean
}

function rawFlowgate(fixture: RawFixture = {}): FlowgateRawObservation {
  const stage = fixture.stage ?? 'S3'
  const lifecycle = fixture.lifecycle ?? 'active'
  const withChange = fixture.withChange !== false
  const status = {
    id: 'chg-1',
    kind: 'change',
    title: 'Fixture change',
    stage,
    lifecycle,
    gates: fixture.gates ?? {},
    tasks: fixture.tasks ?? {},
    evidenceIds: fixture.topEvidenceIds ?? [],
    reviews: fixture.reviews ?? [],
  }
  const archivedDir = '2026-10-31-chg-1'
  const inArchive = fixture.archived === true
  const statusRef = inArchive ? `archive/${archivedDir}/status.json` : 'changes/chg-1/status.json'
  const rawChange = { id: inArchive ? archivedDir : 'chg-1', statusText: JSON.stringify(status), statusRef }
  return {
    configText: 'commands:\n  test: node --test\n',
    projectText: '# 项目上下文：fixture\n\n## 命令\n\n| 名称 | 命令 |\n|---|---|\n| test | node --test |\n',
    ledgerText: `${JSON.stringify({ seq: 1, at: '2026-12-30T20:35:15-08:00', type: 'flow.init', data: {}, prev: 'genesis', mac: 'a'.repeat(64) })}\n${JSON.stringify({ seq: 2, at: '2026-12-31T01:00:00.000Z', type: 'change.updated', data: {}, prev: 'x', mac: 'b'.repeat(64) })}\n`,
    changes: withChange && !inArchive && fixture.inChangesArchived !== true ? [rawChange] : fixture.inChangesArchived === true ? [rawChange] : [],
    archived: inArchive ? [rawChange] : [],
  }
}

function build(overrides: { container?: Record<string, unknown>; raw?: RawFixture; recordedAt?: string; previous?: ContainerArtifactRecord | null } = {}): ContainerArtifactRecord {
  const flowgate = interpretFlowgateState(rawFlowgate(overrides.raw ?? {}))
  return buildArtifactRevision({
    container: overrides.container ?? containerFixture(),
    flowgate,
    recordedAt: overrides.recordedAt ?? '2026-12-31T02:00:00.000Z',
    ...(overrides.previous ? { previous: overrides.previous } : {}),
  })
}

describe('container artifact pipeline', () => {
  it('defines outcome, required evidence and validation for every FlowGate pipeline point', () => {
    const pipeline = loadContainerPipeline()
    expect(pipeline.schema).toBe(CONTAINER_PIPELINE_SCHEMA)
    expect(pipeline.version).toBe(CONTAINER_PIPELINE_VERSION)
    expect(pipeline.steps).toHaveLength(9)
    for (const step of pipeline.steps) {
      expect(step.outcome.length, `outcome missing for ${step.stage}`).toBeGreaterThan(10)
      expect(Array.isArray(step.required) && step.required.length > 0, `required missing for ${step.stage}`).toBe(true)
      expect(Array.isArray(step.validation) && step.validation.length > 0, `validation missing for ${step.stage}`).toBe(true)
    }
    expect(pipeline.byStage.get('roadmap')?.gate).toBe('GR')
    expect(pipeline.byStage.get('S0')?.gate).toBe('G0')
    expect(pipeline.byStage.get('S1')?.gate).toBe('G1')
    expect(pipeline.byStage.get('S2')?.gate).toBe('G2')
    expect(pipeline.byStage.get('S3')?.gate).toBe('G3')
    expect(pipeline.byStage.get('S4')?.gate).toBe('G4')
    expect(pipeline.byStage.get('S4')?.alsoGates).toEqual(['TG'])
    expect(pipeline.byStage.get('S5')?.gate).toBe('G5')
    expect(pipeline.byStage.get('S6')?.gate).toBe('G6')
    expect(pipeline.byStage.get('archived')?.gate).toBeNull()
    expect(pipeline.byStage.get('S6')?.required.some((entry) => /member Containers at pinned revisions/.test(entry))).toBe(true)
    expect(pipeline.digest).toMatch(/^[0-9a-f]{64}$/)
  })

  it('maps only to static FlowGate check ids that exist in the FlowGate registry (52 checks)', () => {
    const registered = new Set(GATE_CHECKS.map((check) => check.id))
    expect(registered.size).toBe(52)
    const declared = CONTAINER_PIPELINE_DEFINITION.steps.flatMap((step) => step.checks.map((id) => ({ stage: step.stage, id })))
    expect(declared.length).toBeGreaterThan(40)
    for (const { stage, id } of declared) expect(registered.has(id), `${stage}: ${id} is not a FlowGate check id`).toBe(true)
    const gr = CONTAINER_PIPELINE_DEFINITION.steps.find((step) => step.stage === 'roadmap')
    expect(gr?.checks).toContain('gr.roadmapScale')
  })

  it('rejects a pipeline with a wrong schema or no steps', () => {
    expect(() => loadContainerPipeline({ ...CONTAINER_PIPELINE_DEFINITION, schema: 'other/1' })).toThrow(/unsupported pipeline schema/)
    expect(() => loadContainerPipeline({ ...CONTAINER_PIPELINE_DEFINITION, steps: [] })).toThrow(/pipeline has no steps/)
  })
})

describe('observed FlowGate state interpretation', () => {
  it('reads initialization, project hash, ledger chain head and change summary', () => {
    const flowgate = interpretFlowgateState(rawFlowgate())
    expect(flowgate.initialized).toBe(true)
    expect(flowgate.project).toBe('项目上下文：fixture')
    expect(flowgate.stage).toBe('S3')
    expect(flowgate.stageStatus).toBe('active')
    expect(flowgate.changeId).toBe('chg-1')
    expect(flowgate.ledgerEntries).toBe(2)
    expect(flowgate.ledgerHeadSeq).toBe(2)
    expect(flowgate.ledgerHeadMac).toBe('b'.repeat(64))
    expect(flowgate.projectHash).toMatch(/^[0-9a-f]{64}$/)
    expect(flowgate.configHash).toMatch(/^[0-9a-f]{64}$/)
    expect(flowgate.changes).toHaveLength(1)
    expect(flowgate.changes[0]).toMatchObject({ id: 'chg-1', stage: 'S3', lifecycle: 'active', title: 'Fixture change', kind: 'change' })
    expect(flowgate.statusRef).toBe('changes/chg-1/status.json')
    expect(flowgate.statusHash).toMatch(/^[0-9a-f]{64}$/)
    expect(flowgate.archived).toBe(false)
  })

  it('returns uninitialized state when config.yaml is absent, even if other texts exist', () => {
    const raw = { ...rawFlowgate(), configText: null }
    const flowgate = interpretFlowgateState(raw)
    expect(flowgate).toEqual(emptyFlowgateObservedState())
    expect(flowgate.initialized).toBe(false)
    expect(flowgate.stage).toBe('S0')
    expect(flowgate.stageStatus).toBe('uninitialized')
  })

  it('reports an archived change (status lifecycle=archived or archive/ dir) as stage archived', () => {
    const inChanges = interpretFlowgateState(rawFlowgate({ stage: 'S6', lifecycle: 'archived', inChangesArchived: true }))
    expect(inChanges.stage).toBe('archived')
    expect(inChanges.stageStatus).toBe('archived')
    expect(inChanges.archived).toBe(true)
    expect(inChanges.statusRef).toBe('changes/chg-1/status.json')

    const inArchive = interpretFlowgateState(rawFlowgate({ stage: 'S6', lifecycle: 'archived', archived: true }))
    expect(inArchive.stage).toBe('archived')
    expect(inArchive.archived).toBe(true)
    expect(inArchive.changeId).toBe('chg-1')
    expect(inArchive.statusRef).toBe('archive/2026-10-31-chg-1/status.json')
  })

  it('collects task, evidence receipt and review counts from the observed change', () => {
    const flowgate = interpretFlowgateState(
      rawFlowgate({
        stage: 'S4',
        tasks: {
          T1: { id: 'T1', status: 'done', tdd: 'green', evidenceIds: ['E-0002', 'E-0003'], reviewIds: ['RV-1'], redObserved: true },
          T2: { id: 'T2', status: 'running', tdd: 'red', evidenceIds: ['E-0004'], reviewIds: [] },
        },
        reviews: [{ id: 'RV-1', verdict: 'pass' }],
        topEvidenceIds: ['E-0001'],
      }),
    )
    expect(flowgate.tasks.map((task) => task.id)).toEqual(['T1', 'T2'])
    expect(flowgate.tasks[0]).toMatchObject({ status: 'done', tdd: 'green', evidenceIds: ['E-0002', 'E-0003'], reviewIds: ['RV-1'], redObserved: true })
    expect(flowgate.evidenceCount).toBe(4)
    expect(flowgate.reviewCount).toBe(1)
  })

  it('parses the container store and reports malformed ledger lines instead of dropping them silently', () => {
    const store = parseContainerStore(
      JSON.stringify({ global: { containers: { cnt_fixture: containerFixture(), cnt_other: containerFixture({ id: 'cnt_other' }) } } }),
    )
    expect(store.map((container) => container.id)).toEqual(['cnt_fixture', 'cnt_other'])
    expect(parseContainerStore('{"global":{"containers":{}}}')).toEqual([])
    expect(() => parseContainerStore('not json')).toThrow()

    const rec = build()
    const text = `${JSON.stringify(rec)}\nnot-json\n${JSON.stringify({ ...rec, revision: 2 })}\n`
    const parsed = parseArtifactLedger(text)
    expect(parsed.records).toHaveLength(2)
    expect(parsed.problems).toEqual(['artifact line 2: malformed JSON'])
  })
})

describe('container artifact revision', () => {
  it('records stage, gate requirements, role and observed evidence at an initialized pipeline point', () => {
    const rec = build({ raw: { withChange: false } })
    expect(rec.schema).toBe(CONTAINER_ARTIFACT_SCHEMA)
    expect(rec.revision).toBe(1)
    expect(rec.stage).toBe('S0')
    expect(rec.stageLabel).toBe('Scoping')
    expect(rec.stageStatus).toBe('pending')
    expect(rec.gate.id).toBe('G0')
    expect(rec.gate.status).toBe('pending')
    expect(rec.gate.validated).toBe(false)
    expect(rec.gate.observed).toBeNull()
    expect(rec.gate.required.length).toBeGreaterThanOrEqual(3)
    expect(rec.gate.validation.some((entry) => /g0\.changeDir/.test(entry))).toBe(true)
    expect(rec.gate.outcome).toMatch(/Change record exists/)
    expect(rec.role.shape).toBe('repo-container')
    expect(rec.role.confidence).toBe('observed')
    expect(rec.role.shapeNode).toBe('aios:design:repo-container')
    expect(rec.evidence.some((entry) => entry.ref === 'aios_containers.json#containers/cnt_fixture')).toBe(true)
    expect(rec.evidence.some((entry) => entry.ref === '.flowgate/state/ledger.jsonl#seq=2')).toBe(true)
    expect(rec.evidence.some((entry) => entry.ref === '.flowgate/project.md')).toBe(true)
    expect(rec.evidence.some((entry) => entry.ref === '.flowgate/config.yaml')).toBe(true)
    expect(rec.pipeline).toMatchObject({ schema: CONTAINER_PIPELINE_SCHEMA, version: CONTAINER_PIPELINE_VERSION })
    expect(rec.digest).toBe(artifactDigest(rec))
    expect(verifyArtifacts([rec])).toMatchObject({ ok: true, revisions: 1, containers: 1 })
  })

  it('keeps the legacy pre-init shape when FlowGate is not initialized', () => {
    const rec = buildArtifactRevision({
      container: containerFixture(),
      flowgate: { initialized: false, stage: 'S0', stageStatus: 'uninitialized', changeId: null, ledgerEntries: 0, ledgerHeadSeq: null, changes: [] },
      recordedAt: '2026-12-31T02:00:00.000Z',
    })
    expect(rec.stage).toBe('S0')
    expect(rec.gate.id).toBe('G0')
    expect(rec.gate.status).toBe('uninitialized')
    expect(rec.gate.validated).toBe(false)
    expect(rec.flowgate.gates).toEqual({})
    expect(rec.evidence.some((entry) => entry.ref.includes('status.json'))).toBe(false)
  })

  it('an active change moves the gate block to the current stage requirements', () => {
    const rec = build({ raw: { stage: 'S3' } })
    expect(rec.stage).toBe('S3')
    expect(rec.stageLabel).toBe('Design & Plan')
    expect(rec.gate.id).toBe('G3')
    expect(rec.gate.status).toBe('in-progress')
    expect(rec.gate.validated).toBe(false)
    expect(rec.gate.validation.some((entry) => /g3\.design/.test(entry))).toBe(true)
    expect(rec.flowgate.changeId).toBe('chg-1')
    expect(rec.evidence.some((entry) => entry.ref === '.flowgate/changes/chg-1/status.json')).toBe(true)
    expect(rec.flowgate.statusRef).toBe('changes/chg-1/status.json')
    expect(rec.flowgate.statusHash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('records observed gate checks and validates a passed gate only when every declared check passed and approval was observed', () => {
    const g3Items: ObservedGateCheck[] = [
      gateItem('g3.design', true),
      gateItem('g3.risk', true),
      gateItem('g3.rollbackPlan', true),
      gateItem('g3.taskCards', true),
      gateItem('g3.taskCount', true),
      gateItem('g3.traceability', true),
      gateItem('g3.verifyCommands', true),
      gateItem('g3.executionPlan', true),
      gateItem('g3.newFiles', true),
      gateItem('g3.coreSkills', true),
      gateItem('g3.cleanWorktree', true),
      gateItem('g3.frozenArtifacts', true),
      gateItem('g3.testNoneRisk', true),
      gateItem('custom.extra', true),
    ]
    const approved = build({
      raw: { stage: 'S4', gates: { G3: gateRecord('passed', g3Items, { approvedAt: '2026-12-31T01:05:00.000Z', approvedBy: 'owner' }) } },
    })
    // Stage advanced to S4; the S4 gate block is current, while the observed gate states are retained.
    expect(approved.gate.id).toBe('G4')
    expect(approved.flowgate.gates).toMatchObject({ G3: 'passed' })
    // Build the S3 point itself to inspect G3 validation.
    const s3 = build({
      raw: { stage: 'S3', gates: { G3: gateRecord('passed', g3Items, { approvedAt: '2026-12-31T01:05:00.000Z', approvedBy: 'owner' }) } },
    })
    expect(s3.gate.id).toBe('G3')
    expect(s3.gate.status).toBe('passed')
    expect(s3.gate.validated).toBe(true)
    expect(s3.gate.validationEvidence).toHaveLength(13)
    expect(s3.gate.validationEvidence.every((item) => item.observed && item.passed === true)).toBe(true)
    expect(s3.gate.observed?.approvalSatisfied).toBe(true)
    expect(s3.gate.observed?.extraChecks).toEqual(['custom.extra'])
    expect(s3.gate.observed?.missingChecks).toEqual([])
    expect(s3.gate.observed?.items).toHaveLength(14)

    const unapproved = build({
      raw: { stage: 'S3', gates: { G3: gateRecord('passed', g3Items, { approvedAt: null, approvedBy: null }) } },
    })
    expect(unapproved.gate.status).toBe('passed')
    expect(unapproved.gate.observed?.approvalSatisfied).toBe(false)
    expect(unapproved.gate.validated).toBe(false)

    const failedCheck = g3Items.map((item) => (item.item === 'g3.risk' ? { ...item, passed: false } : item))
    const failed = build({
      raw: { stage: 'S3', gates: { G3: gateRecord('passed', failedCheck, { approvedAt: '2026-12-31T01:05:00.000Z', approvedBy: 'owner' }) } },
    })
    expect(failed.gate.status).toBe('passed')
    expect(failed.gate.validated).toBe(false)
    expect(failed.gate.validationEvidence.find((item) => item.item === 'g3.risk')).toMatchObject({ observed: true, passed: false })
    expect(failed.gate.observed?.missingChecks).toEqual([])

    const missing = build({
      raw: {
        stage: 'S3',
        gates: { G3: gateRecord('passed', g3Items.filter((item) => item.item !== 'g3.design'), { approvedAt: '2026-12-31T01:05:00.000Z', approvedBy: 'owner' }) },
      },
    })
    expect(missing.gate.validated).toBe(false)
    expect(missing.gate.observed?.missingChecks).toEqual(['g3.design'])
    expect(missing.gate.validationEvidence.find((item) => item.item === 'g3.design')).toMatchObject({ observed: false, passed: null })
  })

  it('reports observed awaiting/failed/rejected gate states instead of the legacy in-progress label', () => {
    for (const state of ['awaiting', 'failed', 'rejected'] as const) {
      const rec = build({ raw: { stage: 'S1', gates: { G1: gateRecord(state, [gateItem('g1.sixElements', state === 'failed')]) } } })
      expect(rec.gate.id).toBe('G1')
      expect(rec.gate.status).toBe(state)
      expect(rec.gate.validated).toBe(false)
    }
  })

  it('validates G4 (execution completion) from its observed gate state without declared checks', () => {
    const rec = build({ raw: { stage: 'S4', gates: { G4: gateRecord('passed') } } })
    expect(rec.gate.id).toBe('G4')
    expect(rec.gate.checks).toEqual([])
    expect(rec.gate.status).toBe('passed')
    expect(rec.gate.validated).toBe(true)
    expect(rec.flowgate.gates).toEqual({ G4: 'passed' })
  })

  it('does not claim a gate for a stage that has not been reached', () => {
    const rec = build({ raw: { stage: 'S1', gates: { G1: gateRecord('awaiting', [gateItem('g1.sixElements', true)]) } } })
    const future = gateForStep(loadContainerPipeline().byStage.get('S5') ?? null, interpretFlowgateState(rawFlowgate({ stage: 'S1' })))
    expect(future.id).toBe('G5')
    expect(future.status).toBe('not-reached')
    expect(future.validated).toBe(false)
    expect(rec.gate.status).toBe('awaiting')
  })

  it('records archived revisions with the archived pipeline step and no gate', () => {
    const rec = build({ raw: { stage: 'S6', lifecycle: 'archived', archived: true } })
    expect(rec.stage).toBe('archived')
    expect(rec.stageLabel).toBe('Archived')
    expect(rec.stageStatus).toBe('archived')
    expect(rec.gate.id).toBeNull()
    expect(rec.gate.status).toBe('n/a')
    expect(rec.gate.validated).toBe(false)
    expect(rec.flowgate.archived).toBe(true)
    expect(rec.flowgate.changeId).toBe('chg-1')
    expect(rec.evidence.some((entry) => entry.ref === '.flowgate/archive/2026-10-31-chg-1/status.json')).toBe(true)
  })

  it('chains revisions, excludes recordedAt from the fingerprint and detects tampering', () => {
    const rec = build({ raw: { stage: 'S1', gates: { G1: gateRecord('awaiting', [gateItem('g1.sixElements', true)]) } } })
    const fingerprint = artifactFingerprint(rec)
    expect(fingerprint).toBe(artifactFingerprint(build({ raw: { stage: 'S1', gates: { G1: gateRecord('awaiting', [gateItem('g1.sixElements', true)]) } }, recordedAt: 'different-time' })))
    // A gate observation change produces a new material fingerprint.
    const passed = build({ raw: { stage: 'S1', gates: { G1: gateRecord('passed', [gateItem('g1.sixElements', true)], { approvedAt: '2026-12-31T01:10:00.000Z', approvedBy: 'owner' }) } } })
    expect(artifactFingerprint(passed)).not.toBe(fingerprint)
    // A task/evidence change during S4 also changes the fingerprint.
    const s4a = build({ raw: { stage: 'S4', tasks: { T1: { id: 'T1', status: 'running', tdd: 'red', evidenceIds: ['E-1'], reviewIds: [] } } } })
    const s4b = build({ raw: { stage: 'S4', tasks: { T1: { id: 'T1', status: 'done', tdd: 'green', evidenceIds: ['E-1', 'E-2'], reviewIds: ['RV-1'] } } } })
    expect(artifactFingerprint(s4a)).not.toBe(artifactFingerprint(s4b))

    const next = build({
      container: containerFixture({ revision: 4, name: 'Renamed' }),
      raw: { stage: 'S1', gates: { G1: gateRecord('awaiting', [gateItem('g1.sixElements', true)]) } },
      previous: rec,
      recordedAt: '2026-12-31T03:00:00.000Z',
    })
    expect(next.revision).toBe(2)
    expect(next.previousDigest).toBe(rec.digest)
    expect(verifyArtifacts([rec, next])).toMatchObject({ ok: true, revisions: 2, containers: 1 })

    const tampered = JSON.parse(JSON.stringify([rec, next])) as ContainerArtifactRecord[]
    tampered[0]!.container.name = 'Tampered'
    expect(verifyArtifacts(tampered).ok).toBe(false)
    const brokenChain = JSON.parse(JSON.stringify([rec, next])) as ContainerArtifactRecord[]
    brokenChain[1]!.previousDigest = '0'.repeat(64)
    expect(verifyArtifacts(brokenChain).ok).toBe(false)
    const skipped = JSON.parse(JSON.stringify([rec])) as ContainerArtifactRecord[]
    skipped[0]!.revision = 2
    expect(verifyArtifacts(skipped).ok).toBe(false)
  })

  it('classifies a super-container and a non-repository role Container honestly', () => {
    const superContainer = roleForContainer({
      id: 'cnt_super',
      kind: 'super-container',
      resources: null,
      name: null,
      schema: null,
      revision: null,
      owner: null,
      status: null,
      mode: null,
      parentId: null,
      github: [],
      githubValidation: null,
      policy: null,
      access: null,
      attachments: null,
      createdAt: null,
      updatedAt: null,
    })
    expect(superContainer).toMatchObject({ shape: 'super-container', shapeNode: 'aios:design:super-container', confidence: 'observed' })

    const roleContainer = containerFixture({
      id: 'cnt_manager0001',
      name: 'Project Manager',
      key: 'role:project-manager',
      kind: 'container',
      parentId: 'cnt_super0001',
      resources: {
        repo: null,
        docs: null,
        artifacts: [
          { path: 'docs/containers/dsh-bundle-aios-desktop.container-artifact.json', label: 'DSH Bundle container artifact' },
          { path: 'docs/containers/PROJECT_MANAGER_CONTAINER.md', label: 'Project Manager Container record' },
        ],
        connections: ['watchdog'],
      },
      policy: { allowedTools: ['pm_*', 'flow_*', 'mcp__watchdog__*', 'read', 'glob', 'grep', 'todo_write'], deniedTools: ['mcp__board__*'] },
      access: { grants: [{ role: 'owner', level: 'manage' }, { role: 'admin', level: 'manage' }, { role: 'user', level: 'use' }] },
    })
    const rec = buildArtifactRevision({
      container: roleContainer,
      flowgate: { initialized: false, stage: 'S0', stageStatus: 'uninitialized', changeId: null, ledgerEntries: 0, ledgerHeadSeq: null, changes: [] },
      recordedAt: '2026-12-31T14:00:00.000Z',
    })
    expect(rec.container.kind).toBe('container')
    expect(rec.container.parentId).toBe('cnt_super0001')
    expect(rec.container.resources?.repo).toBeNull()
    expect(rec.container.resources?.connections).toEqual(['watchdog'])
    expect((rec.container.resources?.artifacts as { path: string }[]).map((entry) => entry.path)).toEqual([
      'docs/containers/dsh-bundle-aios-desktop.container-artifact.json',
      'docs/containers/PROJECT_MANAGER_CONTAINER.md',
    ])
    expect(rec.container.policy).toEqual({
      allowedTools: ['pm_*', 'flow_*', 'mcp__watchdog__*', 'read', 'glob', 'grep', 'todo_write'],
      deniedTools: ['mcp__board__*'],
    })
    expect((rec.container.access?.grants as { role: string; level: string }[]).map((grant) => `${grant.role}:${grant.level}`)).toEqual([
      'owner:manage',
      'admin:manage',
      'user:use',
    ])
    expect(rec.role.shape).toBe('container')
    expect(rec.role.confidence).toBe('unclassified')
    expect(rec.role.note).toMatch(/No repo resource/)
    expect(artifactDigest(rec)).toBe(rec.digest)
    expect(verifyArtifacts([rec]).ok).toBe(true)
  })

  it('normalizes a partial observed state without inventing observations', () => {
    const normalized = normalizeFlowgateObservedState({ initialized: true, stage: 'S2', stageStatus: 'active', changes: [] })
    expect(normalized.gates).toEqual({})
    expect(normalized.tasks).toEqual([])
    expect(normalized.evidenceCount).toBe(0)
    expect(normalized.statusHash).toBeNull()
    const rec = buildArtifactRevision({ container: containerFixture(), flowgate: { initialized: true, stage: 'S2', stageStatus: 'active' }, recordedAt: '2026-12-31T02:00:00.000Z' })
    expect(rec.gate.id).toBe('G2')
    expect(rec.gate.status).toBe('in-progress')
    expect(rec.gate.validated).toBe(false)
  })
})
