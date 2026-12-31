import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  appendArtifactRevision, artifactDigest, artifactFingerprint, buildArtifactRevision, loadPipeline, readArtifacts, readContainerStore, readFlowgateState, verifyArtifacts,
} from '../lib/container-artifact.js'

function containerFixture(overrides = {}) {
  return {
    schema: 'aios.container/1', id: 'cnt_fixture', name: 'Fixture Container', revision: 3, owner: 'usr_fixture', status: 'active', mode: 'developer',
    resources: { repo: { cwd: '', root: '/fixture/repo', remote: '', branch: 'main', provider: 'Git' }, docs: null, artifacts: [], connections: ['board'] },
    policy: { allowedTools: null, deniedTools: [] }, access: { grants: [] },
    attachments: { sessions: [{ sessionId: 'session-fixture', principalId: 'usr_fixture', role: 'admin', kind: 'session' }], apps: [] },
    createdAt: '2026-12-30T23:30:50.977Z', updatedAt: '2026-12-30T23:31:47.394Z', ...overrides,
  }
}

function flowgateFixture(root, { stage = null } = {}) {
  const dir = path.join(root, '.flowgate')
  fs.mkdirSync(path.join(dir, 'state'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'config.yaml'), 'commands:\n  test: node --test\n')
  fs.writeFileSync(path.join(dir, 'project.md'), '# 项目上下文：fixture\n\n## 命令\n\n| 名称 | 命令 |\n|---|---|\n| test | node --test |\n')
  fs.writeFileSync(path.join(dir, 'state', 'ledger.jsonl'), JSON.stringify({ seq: 1, at: '2026-12-30T20:35:15-08:00', type: 'flow.init', data: { root: '/fixture/repo', stack: 'node', commands: { test: 'node --test' } }, prev: 'genesis', mac: 'a'.repeat(64) }) + '\n')
  if (stage) {
    fs.mkdirSync(path.join(dir, 'changes', 'chg-1'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'changes', 'chg-1', 'status.json'), JSON.stringify({ lifecycle: 'active', stage, title: 'Fixture change' }))
  }
  return dir
}

test('pipeline gates define the outcome requirements and validation per step', () => {
  const pipeline = loadPipeline()
  assert.equal(pipeline.schema, 'aios.container-artifact-pipeline/1')
  assert.equal(pipeline.steps.length, 9)
  for (const step of pipeline.steps) {
    assert.ok(step.outcome && step.outcome.length > 10, `outcome missing for ${step.stage}`)
    assert.ok(Array.isArray(step.required) && step.required.length > 0, `required missing for ${step.stage}`)
    assert.ok(Array.isArray(step.validation) && step.validation.length > 0, `validation missing for ${step.stage}`)
  }
  const s0 = pipeline.byStage.get('S0')
  assert.equal(s0.gate, 'G0')
  assert.ok(s0.required.some((r) => /Change created/.test(r)))
  assert.ok(s0.validation.some((v) => /G0 checks/.test(v)))
  const s4 = pipeline.byStage.get('S4')
  assert.deepEqual(s4.alsoGates, ['TG'])
  const s6 = pipeline.byStage.get('S6')
  assert.equal(s6.gate, 'G6')
  assert.ok(s6.required.some((r) => /member Containers at pinned revisions/.test(r)))
})

test('container artifact revision records stage, gate requirements, role and observed evidence', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-container-artifact-'))
  try {
    const flowgate = readFlowgateState(flowgateFixture(root))
    assert.equal(flowgate.initialized, true)
    assert.equal(flowgate.stage, 'S0')
    assert.equal(flowgate.stageStatus, 'pending')
    assert.equal(flowgate.ledgerHeadSeq, 1)
    const rec = buildArtifactRevision({ container: containerFixture(), flowgate, recordedAt: '2026-12-30T21:00:00.000Z', flowgateStateDir: '.flowgate' })
    assert.equal(rec.schema, 'aios.container-artifact/1')
    assert.equal(rec.revision, 1)
    assert.equal(rec.stage, 'S0')
    assert.equal(rec.stageLabel, 'Scoping')
    assert.equal(rec.gate.id, 'G0')
    assert.equal(rec.gate.status, 'pending')
    assert.equal(rec.gate.validated, false)
    assert.ok(rec.gate.required.length >= 3)
    assert.ok(rec.gate.validation.some((v) => /g0\.changeDir/.test(v)))
    assert.match(rec.gate.outcome, /Change record exists/)
    assert.equal(rec.role.shape, 'repo-container')
    assert.equal(rec.role.confidence, 'observed')
    assert.equal(rec.role.shapeNode, 'aios:design:repo-container')
    assert.ok(rec.evidence.some((e) => e.ref === 'aios_containers.json#containers/cnt_fixture'))
    assert.ok(rec.evidence.some((e) => e.ref === '.flowgate/state/ledger.jsonl#seq=1'))
    assert.ok(rec.evidence.some((e) => e.ref === '.flowgate/project.md'))
    assert.equal(artifactDigest(rec), rec.digest)
    const fingerprint = artifactFingerprint(rec)
    assert.equal(fingerprint, artifactFingerprint({ ...rec, recordedAt: 'different-time' }))
    const next = buildArtifactRevision({ container: containerFixture({ revision: 4, name: 'Renamed' }), flowgate, previous: rec, recordedAt: '2026-12-30T21:05:00.000Z' })
    assert.equal(next.revision, 2)
    assert.equal(next.previousDigest, rec.digest)
    assert.notEqual(artifactFingerprint(next), fingerprint)
    const file = path.join(root, 'artifacts.jsonl')
    appendArtifactRevision(file, rec)
    appendArtifactRevision(file, next)
    const read = readArtifacts(file)
    assert.equal(read.length, 2)
    const verified = verifyArtifacts(read)
    assert.equal(verified.ok, true, JSON.stringify(verified.problems))
    const tampered = JSON.parse(JSON.stringify(read))
    tampered[0].container.name = 'Tampered'
    assert.equal(verifyArtifacts(tampered).ok, false)
    const brokenChain = JSON.parse(JSON.stringify(read))
    brokenChain[1].previousDigest = '0'.repeat(64)
    assert.equal(verifyArtifacts(brokenChain).ok, false)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('an active change moves the artifact gate to the current stage requirements', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-container-artifact-'))
  try {
    const flowgate = readFlowgateState(flowgateFixture(root, { stage: 'S3' }))
    assert.equal(flowgate.stage, 'S3')
    assert.equal(flowgate.stageStatus, 'active')
    assert.equal(flowgate.changeId, 'chg-1')
    const rec = buildArtifactRevision({ container: containerFixture(), flowgate, recordedAt: '2026-12-30T21:10:00.000Z' })
    assert.equal(rec.stage, 'S3')
    assert.equal(rec.stageLabel, 'Design & Plan')
    assert.equal(rec.gate.id, 'G3')
    assert.equal(rec.gate.status, 'in-progress')
    assert.equal(rec.gate.validated, false)
    assert.ok(rec.gate.validation.some((v) => /g3\.design/.test(v)))
    assert.equal(rec.flowgate.changeId, 'chg-1')
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('container store reader returns observed containers', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-container-artifact-'))
  try {
    const file = path.join(root, 'aios_containers.json')
    fs.writeFileSync(file, JSON.stringify({ global: { containers: { cnt_fixture: containerFixture() } } }))
    const list = readContainerStore(file)
    assert.equal(list.length, 1)
    assert.equal(list[0].id, 'cnt_fixture')
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('container artifact observes a Project Manager role Container policy, grants and watchdog-only connection honestly', () => {
  const roleContainer = containerFixture({
    id: 'cnt_manager0001', name: 'Project Manager', key: 'role:project-manager', kind: 'container', parentId: 'cnt_super0001',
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
  assert.equal(rec.container.kind, 'container')
  assert.equal(rec.container.parentId, 'cnt_super0001')
  assert.equal(rec.container.resources.repo, null)
  assert.deepEqual(rec.container.resources.connections, ['watchdog'])
  assert.deepEqual(rec.container.resources.artifacts.map((entry) => entry.path), [
    'docs/containers/dsh-bundle-aios-desktop.container-artifact.json',
    'docs/containers/PROJECT_MANAGER_CONTAINER.md',
  ])
  assert.deepEqual(rec.container.policy, {
    allowedTools: ['pm_*', 'flow_*', 'mcp__watchdog__*', 'read', 'glob', 'grep', 'todo_write'],
    deniedTools: ['mcp__board__*'],
  })
  assert.deepEqual(rec.container.access.grants.map((grant) => grant.role + ':' + grant.level), ['owner:manage', 'admin:manage', 'user:use'])
  // The role-loop shape is not classified for a non-repository role Container yet; the artifact says so honestly.
  assert.equal(rec.role.shape, 'container')
  assert.equal(rec.role.confidence, 'unclassified')
  assert.match(rec.role.note, /No repo resource/)
  assert.equal(artifactDigest(rec), rec.digest)
  assert.equal(verifyArtifacts([rec]).ok, true)
})
