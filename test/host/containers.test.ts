/**
 * Containers host module tests — automatic immutable artifact revisions at
 * observed FlowGate state transitions, dedupe, fail-closed ledger handling,
 * targeting config and cross-process locking.
 */
import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import * as fsp from 'node:fs/promises'
import os from 'node:os'
import nodePath from 'node:path'
import { setupPlugin, type PluginHarness } from './helpers.js'
import { loadContainerPipeline, parseArtifactLedger, verifyArtifacts } from '../../src/core/containers/artifact.js'
import { readFlowgateRaw } from '../../src/host/containers/index.js'

interface Fixture {
  root: string
  storeFile: string
  ledgerFile: string
}

const cleanups: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

function settle(ms = 30): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function containerRecord(id: string, kind: string, repo: Record<string, unknown> | null, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schema: 'aios.container/1',
    id,
    name: id === 'cnt_repo' ? 'Fixture repository' : 'Fixture product',
    revision: 1,
    owner: 'usr_fixture',
    status: 'active',
    mode: 'developer',
    kind,
    ...(kind === 'container' ? { parentId: 'cnt_super' } : {}),
    resources: { repo, docs: null, artifacts: [], connections: ['board'] },
    policy: { allowedTools: null, deniedTools: [] },
    access: { grants: [] },
    attachments: { sessions: [], apps: [] },
    createdAt: '2026-12-30T23:30:50.977Z',
    updatedAt: '2026-12-31T00:31:47.394Z',
    ...extra,
  }
}

async function makeFixture(options: { initialized?: boolean; withChange?: boolean } = {}): Promise<Fixture> {
  const root = await fsp.mkdtemp(nodePath.join(os.tmpdir(), 'flowgate-containers-'))
  cleanups.push(async () => {
    await fsp.rm(root, { recursive: true, force: true })
  })
  const storeFile = nodePath.join(root, 'dsh-home', 'storages', 'aios_containers.json')
  const ledgerFile = nodePath.join(root, 'dsh-home', 'aios', 'container-artifacts.jsonl')
  await fsp.mkdir(nodePath.dirname(storeFile), { recursive: true })
  const store = {
    schema: 'aios_containers',
    global: {
      containers: {
        cnt_super: containerRecord('cnt_super', 'super-container', null),
        cnt_repo: containerRecord('cnt_repo', 'container', { cwd: root, root, remote: 'https://example.invalid/repo.git', branch: 'main', provider: 'Git' }),
      },
    },
  }
  await fsp.writeFile(storeFile, JSON.stringify(store))
  if (options.initialized !== false) {
    const flowgateDir = nodePath.join(root, '.flowgate')
    await fsp.mkdir(nodePath.join(flowgateDir, 'state'), { recursive: true })
    await fsp.writeFile(nodePath.join(flowgateDir, 'config.yaml'), 'commands:\n  test: node --test\n')
    await fsp.writeFile(nodePath.join(flowgateDir, 'project.md'), '# 项目上下文：fixture\n')
    await fsp.writeFile(
      nodePath.join(flowgateDir, 'state', 'ledger.jsonl'),
      `${JSON.stringify({ seq: 1, at: '2026-12-30T20:35:15-08:00', type: 'flow.init', data: {}, prev: 'genesis', mac: 'a'.repeat(64) })}\n`,
    )
    if (options.withChange !== false) writeChange(root, { stage: 'S1', lifecycle: 'active', gates: { G1: { state: 'awaiting', attempts: 1, items: [] } } })
  }
  return { root, storeFile, ledgerFile }
}

function writeChange(
  root: string,
  options: { id?: string; stage: string; lifecycle: string; gates?: Record<string, unknown>; tasks?: Record<string, unknown>; reviews?: unknown[]; archivedDir?: string },
): void {
  const id = options.id ?? 'chg-1'
  const status = {
    id,
    kind: 'change',
    title: 'Fixture change',
    stage: options.stage,
    lifecycle: options.lifecycle,
    gates: options.gates ?? {},
    tasks: options.tasks ?? {},
    evidenceIds: [],
    reviews: options.reviews ?? [],
  }
  const dir = options.archivedDir ? nodePath.join(root, '.flowgate', 'archive', options.archivedDir) : nodePath.join(root, '.flowgate', 'changes', 'chg-1')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(nodePath.join(dir, 'status.json'), JSON.stringify(status))
}

function readLedger(file: string): ReturnType<typeof parseArtifactLedger> {
  if (!fs.existsSync(file)) return { records: [], problems: [] }
  return parseArtifactLedger(fs.readFileSync(file, 'utf8'))
}

function containersConfig(fixture: Fixture, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { storeFile: fixture.storeFile, artifactLedger: fixture.ledgerFile, debounceMs: 0, ...overrides }
}

async function boot(projectRoot: string, containers: Record<string, unknown>): Promise<PluginHarness> {
  const harness = await setupPlugin({ config: { projectRoot, containers } })
  cleanups.push(async () => {
    await harness.cleanup()
  })
  await settle()
  return harness
}

let pulseTick = 0
/**
 * Simulate a FlowGate state change: the runtime only notifies state listeners
 * when the engine snapshot/panel content hash changes, so change a harmless
 * snapshot field before emitting.
 */
function pulse(harness: PluginHarness): void {
  const state = (harness.engine as unknown as { state: { snapshotOverrides: Record<string, unknown> } }).state
  pulseTick += 1
  state.snapshotOverrides.statusLine = `fixture-${pulseTick}`
  harness.runtime.emit()
}

describe('containers host module — automatic artifact revisions', () => {
  it('records both containers when the engine is ready and .flowgate is initialized', async () => {
    const fixture = await makeFixture()
    const harness = await boot(fixture.root, containersConfig(fixture))
    expect(harness.runtime.moduleInfo().find((module) => module.name === 'containers')).toMatchObject({ name: 'containers', status: 'ok' })
    const ledger = readLedger(fixture.ledgerFile)
    expect(ledger.problems).toEqual([])
    expect(ledger.records).toHaveLength(2)
    expect(ledger.records.map((record) => record.containerId)).toEqual(['cnt_super', 'cnt_repo'])
    expect(ledger.records.every((record) => record.revision === 1)).toBe(true)
    expect(ledger.records[0]).toMatchObject({ stage: 'S1', stageStatus: 'active', stageLabel: 'Clarify' })
    expect(ledger.records[0]?.role.shape).toBe('super-container')
    expect(ledger.records[1]?.role.shape).toBe('repo-container')
    expect(ledger.records[0]?.gate).toMatchObject({ id: 'G1', status: 'awaiting', validated: false })
    expect(ledger.records[0]?.flowgate.changeId).toBe('chg-1')
    expect(ledger.records[0]?.evidence.some((entry) => entry.ref === '.flowgate/changes/chg-1/status.json')).toBe(true)
    expect(verifyArtifacts(ledger.records)).toMatchObject({ ok: true, revisions: 2, containers: 2 })
    expect(harness.runtime.featureNotes.containers?.some((message) => /自动记录已生效/.test(message))).toBe(true)
  })

  it('does not append duplicates when the observed material is unchanged, and appends a new revision when a gate passes', async () => {
    const fixture = await makeFixture()
    const harness = await boot(fixture.root, containersConfig(fixture))
    expect(readLedger(fixture.ledgerFile).records).toHaveLength(2)

    pulse(harness)
    await settle()
    pulse(harness)
    await settle()
    expect(readLedger(fixture.ledgerFile).records).toHaveLength(2)

    const g1Checks = [
      'g1.clarifyRounds',
      'g1.sixElements',
      'g1.scenarioCoverage',
      'g1.vagueTerms',
      'g1.openQuestions',
      'g1.outOfScope',
      'g1.factsCitations',
      'g1.qaChanged',
      'g1.specFormat',
      'g1.coreSkills',
    ]
    writeChange(fixture.root, {
      stage: 'S1',
      lifecycle: 'active',
      gates: {
        G1: {
          state: 'passed',
          attempts: 2,
          approvedAt: '2026-12-31T02:10:00.000Z',
          approvedBy: 'owner',
          items: g1Checks.map((item) => ({ item, passed: true, priority: 'P0', label: item })),
        },
      },
    })
    pulse(harness)
    await settle()
    const ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records).toHaveLength(4)
    expect(verifyArtifacts(ledger.records).ok).toBe(true)
    for (const record of ledger.records.filter((entry) => entry.revision === 2)) {
      expect(record.gate.id).toBe('G1')
      expect(record.gate.status).toBe('passed')
      expect(record.gate.validated).toBe(true)
      expect(record.gate.validationEvidence).toHaveLength(10)
      expect(record.gate.observed?.approvalSatisfied).toBe(true)
      expect(record.previousDigest).toMatch(/^[0-9a-f]{64}$/)
    }
    // The observed gate state is summarized for the selected change too.
    expect(ledger.records[3]?.flowgate.gates).toEqual({ G1: 'passed' })
    expect(ledger.records[3]?.revision).toBe(2)
  })

  it('records task/evidence/review progress during S4 as a new revision', async () => {
    const fixture = await makeFixture()
    writeChange(fixture.root, {
      stage: 'S4',
      lifecycle: 'active',
      gates: { G4: { state: 'pending', attempts: 0, items: [] } },
      tasks: { T1: { id: 'T1', status: 'running', tdd: 'red', evidenceIds: ['E-0001'], reviewIds: [] } },
    })
    const harness = await boot(fixture.root, containersConfig(fixture, { containerIds: ['cnt_repo'] }))
    let ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records).toHaveLength(1)
    expect(ledger.records[0]?.flowgate.evidenceCount).toBe(1)
    expect(ledger.records[0]?.flowgate.tasks[0]).toMatchObject({ id: 'T1', status: 'running', tdd: 'red' })

    writeChange(fixture.root, {
      stage: 'S4',
      lifecycle: 'active',
      gates: { G4: { state: 'pending', attempts: 0, items: [] } },
      tasks: { T1: { id: 'T1', status: 'done', tdd: 'green', evidenceIds: ['E-0001', 'E-0002'], reviewIds: ['RV-1'], redObserved: true } },
      reviews: [{ id: 'RV-1', verdict: 'pass' }],
    })
    pulse(harness)
    await settle()
    ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records).toHaveLength(2)
    expect(ledger.records[1]).toMatchObject({ revision: 2 })
    expect(ledger.records[1]?.flowgate.evidenceCount).toBe(2)
    expect(ledger.records[1]?.flowgate.reviewCount).toBe(1)
    expect(ledger.records[1]?.flowgate.tasks[0]).toMatchObject({ status: 'done', tdd: 'green', redObserved: true })
  })

  it('records archived changes with the archived pipeline step', async () => {
    const fixture = await makeFixture()
    writeChange(fixture.root, {
      id: 'chg-9',
      stage: 'S6',
      lifecycle: 'archived',
      gates: { G6: { state: 'passed', attempts: 1, approvedAt: '2026-12-31T02:00:00.000Z', approvedBy: 'owner', items: [] } },
      archivedDir: '2026-12-31-chg-9',
    })
    fs.rmSync(nodePath.join(fixture.root, '.flowgate', 'changes'), { recursive: true, force: true })
    await boot(fixture.root, containersConfig(fixture, { containerIds: ['cnt_repo'] }))
    const ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records).toHaveLength(1)
    expect(ledger.records[0]).toMatchObject({ stage: 'archived', stageStatus: 'archived', stageLabel: 'Archived' })
    expect(ledger.records[0]?.gate.id).toBeNull()
    expect(ledger.records[0]?.flowgate.archived).toBe(true)
    expect(ledger.records[0]?.evidence.some((entry) => entry.ref === '.flowgate/archive/2026-12-31-chg-9/status.json')).toBe(true)
  })
})

describe('containers host module — configuration and fail-closed behaviour', () => {
  it('skips recording before FlowGate is initialized unless recordUninitialized is true', async () => {
    const fixture = await makeFixture({ initialized: false })
    await boot(fixture.root, containersConfig(fixture))
    expect(fs.existsSync(fixture.ledgerFile)).toBe(false)

    const enabled = await makeFixture({ initialized: false })
    await boot(enabled.root, containersConfig(enabled, { recordUninitialized: true, containerIds: ['cnt_repo'] }))
    const ledger = readLedger(enabled.ledgerFile)
    expect(ledger.records).toHaveLength(1)
    expect(ledger.records[0]?.gate).toMatchObject({ id: 'G0', status: 'uninitialized', validated: false })
  })

  it('honours containerIds filtering and enabled=false', async () => {
    const fixture = await makeFixture()
    await boot(fixture.root, containersConfig(fixture, { containerIds: ['cnt_repo'] }))
    const ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records.map((record) => record.containerId)).toEqual(['cnt_repo'])

    const disabled = await makeFixture()
    const harness = await boot(disabled.root, containersConfig(disabled, { enabled: false }))
    expect(fs.existsSync(disabled.ledgerFile)).toBe(false)
    expect(harness.runtime.moduleInfo().find((module) => module.name === 'containers')).toMatchObject({
      name: 'containers',
      status: 'skipped',
      reason: '插件配置 containers.enabled=false',
    })
  })

  it('stops appending and records a doctor note when the ledger is corrupt or fails chain verification', async () => {
    const corrupt = await makeFixture()
    await fsp.mkdir(nodePath.dirname(corrupt.ledgerFile), { recursive: true })
    await fsp.writeFile(corrupt.ledgerFile, 'not-json\n')
    const harness = await boot(corrupt.root, containersConfig(corrupt))
    expect(fs.readFileSync(corrupt.ledgerFile, 'utf8')).toBe('not-json\n')
    expect(harness.runtime.featureNotes.containers?.some((message) => /账本校验失败/.test(message))).toBe(true)

    const broken = await makeFixture()
    const other = await makeFixture()
    const first = await boot(other.root, containersConfig(other, { containerIds: ['cnt_repo'] }))
    // Copy a valid ledger whose revision 1 record was tampered with (digest mismatch).
    const original = readLedger(other.ledgerFile).records[0]!
    void first
    const tampered = { ...original, container: { ...original.container, name: 'Tampered' } }
    await fsp.mkdir(nodePath.dirname(broken.ledgerFile), { recursive: true })
    await fsp.writeFile(broken.ledgerFile, `${JSON.stringify(tampered)}\n`)
    const harness2 = await boot(broken.root, containersConfig(broken))
    expect(readLedger(broken.ledgerFile).records).toHaveLength(1)
    expect(harness2.runtime.featureNotes.containers?.some((message) => /账本链校验失败/.test(message))).toBe(true)
  })

  it('degrades without failing the module when the container store is missing or unreadable', async () => {
    const missing = await makeFixture()
    await fsp.rm(missing.storeFile, { force: true })
    const harness = await boot(missing.root, containersConfig(missing))
    expect(fs.existsSync(missing.ledgerFile)).toBe(false)
    expect(harness.runtime.featureNotes.containers?.some((message) => /未找到容器存储/.test(message))).toBe(true)
    expect(harness.runtime.moduleInfo().find((module) => module.name === 'containers')?.status).toBe('ok')

    const bad = await makeFixture()
    await fsp.writeFile(bad.storeFile, '{ broken')
    const harness2 = await boot(bad.root, containersConfig(bad))
    expect(fs.existsSync(bad.ledgerFile)).toBe(false)
    expect(harness2.runtime.featureNotes.containers?.some((message) => /容器存储无法解析/.test(message))).toBe(true)
  })

  it('skips a state change while another host holds a fresh lock and recovers after a stale lock', async () => {
    const fixture = await makeFixture()
    await fsp.mkdir(nodePath.dirname(fixture.ledgerFile), { recursive: true })
    const lockFile = `${fixture.ledgerFile}.lock`
    await fsp.writeFile(lockFile, JSON.stringify({ pid: 999999, at: new Date().toISOString() }))
    const harness = await boot(fixture.root, containersConfig(fixture, { containerIds: ['cnt_repo'] }))
    expect(fs.existsSync(fixture.ledgerFile)).toBe(false)
    expect(harness.runtime.featureNotes.containers?.some((message) => /锁定/.test(message))).toBe(true)

    // Backdate the lock beyond the stale threshold; the next state change clears it and records.
    const stale = new Date(Date.now() - 120_000)
    fs.utimesSync(lockFile, stale, stale)
    pulse(harness)
    await settle()
    const ledger = readLedger(fixture.ledgerFile)
    expect(ledger.records).toHaveLength(1)
    expect(fs.existsSync(lockFile)).toBe(false)
  })
})

describe('readFlowgateRaw', () => {
  it('collects config, project, ledger and status references for changes and archive', async () => {
    const fixture = await makeFixture()
    writeChange(fixture.root, { id: 'chg-2', stage: 'S6', lifecycle: 'archived', archivedDir: '2026-12-31-chg-2' })
    const raw = readFlowgateRaw(fixture.root)
    expect(raw.configText).toContain('test: node --test')
    expect(raw.projectText).toContain('项目上下文：fixture')
    expect(raw.ledgerText).toContain('flow.init')
    expect(raw.changes).toHaveLength(1)
    expect(raw.changes[0]).toMatchObject({ id: 'chg-1', statusRef: 'changes/chg-1/status.json' })
    expect(raw.changes[0]?.statusText).toContain('"stage":"S1"')
    expect(raw.archived).toHaveLength(1)
    expect(raw.archived[0]?.statusRef).toBe('archive/2026-12-31-chg-2/status.json')
    expect(raw.archived[0]?.statusText).toContain('"lifecycle":"archived"')
    expect(loadContainerPipeline().steps).toHaveLength(9)
  })
})
