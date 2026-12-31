import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  buildGovernanceGraph, graphCoverage, graphFind, graphGet, graphNeighbors, graphParity, graphReadOnlySql, graphStatus,
} from '../lib/governance-graph.js'
import { appendArtifactRevision, buildArtifactRevision } from '../lib/container-artifact.js'

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

function stableJson(value) {
  const sort = (v) => Array.isArray(v) ? v.map(sort) : (v && typeof v === 'object') ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v
  return JSON.stringify(sort(value))
}

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-governance-graph-test-'))
  const repoRoot = path.join(root, 'repo')
  const sourcesRoot = path.join(root, 'refs')
  const flowgateRoot = path.join(root, 'flowgate')
  const storagesRoot = path.join(root, 'storages')
  const governanceDir = path.join(sourcesRoot, 'governance')

  // pin manifest (fixture; real pin manifest is verified in the actual build)
  const pinsPath = path.join(repoRoot, 'pins.json')
  write(pinsPath, JSON.stringify({
    associations: [
      { id: 'ASSOC-AIOS-GOVERNING-DOCS', name: 'AIOS Governing Documents' },
      { id: 'ASSOC-AGF', name: 'AGF' },
      { id: 'ASSOC-TRACE', name: 'TRACE' },
      { id: 'ASSOC-AGAF', name: 'AGAF' },
      { id: 'ASSOC-AGILE-AI-FOUNDATION', name: 'Agile AI Foundation' },
    ],
    repos: [
      { id: 'GOV-AIOS-GOVERNING-DOCS', repo: 'https://example.invalid/gov', commit: 'a'.repeat(40), tree: 'b'.repeat(40), role: 'constitution' },
      { id: 'GOV-AGF-STANDARDS', repo: 'https://example.invalid/agf', commit: 'c'.repeat(40), tree: 'd'.repeat(40), role: 'standards' },
      { id: 'GOV-TRACE', repo: 'https://example.invalid/trace', commit: 'e'.repeat(40), tree: 'f'.repeat(40), role: 'reference' },
      { id: 'GOV-INTERNAL-AI-OS-GOVERNANCE', repo: 'https://example.invalid/internal', commit: '9'.repeat(40), role: 'internal' },
    ],
    docsPins: [{ id: 'AGAF-V2.2-SPEC', source: 'https://example.invalid/zenodo', path: 'AGAF_v2_2_Spec_Consolidated_Final.pdf', bytes: 1, sha256: '0'.repeat(64) }],
    relatedSourcePins: { flowgate: { repo: 'https://example.invalid/flowgate', commit: '1'.repeat(40) } },
  }, null, 2))

  // settings fixture with expected counts matching fixture sources
  const settingsPath = path.join(repoRoot, 'settings.json')
  write(settingsPath, JSON.stringify({
    schema: 'aios.governance-graph-settings/1',
    pins: 'pins.json',
    expectedCounts: {
      aiosGoverningDocs: { documents: 2, crossReferences: 2, typedCrossReferences: 1, untypedCrossReferences: 1, documentsWithOutgoingReferences: 1 },
      agf: { specs: 1, schemas: 2, kernelSchemas: 1, fixtures: 1 },
      trace: { schemas: 1 },
      flowgate: { stages: 9, gates: 9, gateChecks: 1, eventTypes: 2, artifacts: 22 },
    },
  }, null, 2))

  // AIOS governing docs fixture
  write(path.join(governanceDir, 'aios-governing-docs', 'DOCUMENT_REGISTRY.json'), JSON.stringify([
    { document_id: 'AIOS-CORE-001', title: 'Core', version: '1.0', status: 'ratified', category: 'core', _path: 'core/core.md', cross_references: [{ doc_id: 'AIOS-SPEC-001', relationship: 'implements' }, { doc_id: 'AIOS-SPEC-001' }] },
    { document_id: 'AIOS-SPEC-001', title: 'Spec', version: '1.0', status: 'draft', category: 'spec', _path: 'spec/spec.md', cross_references: [] },
  ], null, 2))

  // AGF fixture
  write(path.join(governanceDir, 'agf-standards', 'specs', '00-aap-core.md'), '# AAP Core\n\nFixture spec.\n')
  write(path.join(governanceDir, 'agf-standards', 'specs', 'README.md'), '# README\n')
  write(path.join(governanceDir, 'agf-standards', 'schemas', 'kernel', 'actor.schema.json'), JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Actor', type: 'object' }))
  write(path.join(governanceDir, 'agf-standards', 'schemas', 'other.schema.json'), JSON.stringify({ $ref: 'kernel/actor.schema.json' }))
  write(path.join(governanceDir, 'agf-standards', 'schemas', 'fixtures', 'actor.valid.json'), '{}')

  // TRACE fixture
  write(path.join(governanceDir, 'trace', 'src', 'trace_runtime', 'schemas', 'evidence_record.schema.json'), JSON.stringify({ title: 'evidence_record' }))

  // AGAF fixture (hash check skipped with verifyPins false)
  write(path.join(governanceDir, 'agaf', 'AGAF_v2_2_Spec_Consolidated_Final.pdf'), 'fixture')

  // FlowGate static-model fixture
  write(path.join(flowgateRoot, 'src', 'core', 'state', 'stages.ts'), [
    'export const STAGE_LABELS: Record<string, string> = {',
    "  roadmap: 'Roadmap',",
    "  S0: 'Kickoff',",
    "  S1: 'Requirements',",
    "  S2: 'Context',",
    "  S3: 'Design',",
    "  S4: 'Execution',",
    "  S5: 'Verification',",
    "  S6: 'Delivery',",
    "  archived: 'Archived',",
    '}',
    'export const STAGE_DESCRIPTIONS = {}',
  ].join('\n'))
  write(path.join(flowgateRoot, 'src', 'core', 'artifacts', 'checks.ts'), [
    'export const GATE_CHECKS = [',
    "{ id: 'g1.example', label: 'Example check', gates: ['G1'], priority: 'P0', check: checkExample },",
    ']',
  ].join('\n'))
  write(path.join(flowgateRoot, 'src', 'core', 'types.ts'), [
    'export type LedgerEventType =',
    "  | 'flow.init'",
    "  | 'change.created'",
    '',
    'export interface LedgerEvent {',
    '  seq: number',
    '}',
  ].join('\n'))

  // AIOS enforcement evidence fixtures
  write(path.join(repoRoot, '.review', 'review-ledger.jsonl'), JSON.stringify({ schema: 'aios.review-ledger/1', seq: 1, event: 'review', planId: 'fixture', reviewType: 'completed_work', targetRevision: 'abc1234', decision: 'fail', counts: { pass: 1, fail: 1 }, recordPath: '.review/gate-result-fixture.json', recordSha256: 'a'.repeat(64) }) + '\n')
  write(path.join(repoRoot, '.review', 'gate-result-fixture.json'), JSON.stringify({ schema_version: '1.0', review_type: 'completed_work', target: { revision: 'abc1234', base: 'base123', plan: 'plans/fixture.md' }, decision: 'fail', reviewer: 'security-reviewer', checks: [{ id: 'c1', status: 'fail' }] }, null, 2))
  write(path.join(repoRoot, 'research', 'aios-plugin-distribution', 'baseline-tree-manifest.json'), JSON.stringify({ schema: 1, kind: 'baseline-tree', fileCount: 2, files: [] }, null, 2))
  write(path.join(repoRoot, 'research', 'aios-plugin-distribution', 'reference-baseline-manifest.json'), JSON.stringify({ schema: 1, references: [] }, null, 2))
  write(path.join(repoRoot, 'research', 'aios-plugin-distribution', 'external-dependencies.json'), JSON.stringify({ dependencies: [{ registerId: 'EXT-FLOWGATE', title: 'FlowGate', status: 'VERIFIED' }], referencePins: [] }, null, 2))
  const containerRecord = {
    schema: 'aios.container/1', id: 'cnt_fixture', name: 'Fixture Container', revision: 1, owner: 'usr_fixture', status: 'active', mode: 'developer',
    resources: { repo: { root: 'fixture/repo', branch: 'main', remote: '', cwd: '', provider: 'Git' }, docs: null, artifacts: [], connections: ['board'] },
    policy: { allowedTools: null, deniedTools: [] }, access: { grants: [] },
    attachments: { sessions: [{ sessionId: 'session-fixture', principalId: 'usr_fixture', role: 'admin', kind: 'session' }], apps: [] },
    createdAt: '2026-12-30T23:30:50.977Z', updatedAt: '2026-12-30T23:31:47.394Z',
  }
  write(path.join(storagesRoot, 'aios_containers.json'), JSON.stringify({
    unit: { name: 'aios_containers', version: 1 },
    global: {
      revision: 1,
      containers: { cnt_fixture: containerRecord },
    },
  }, null, 2))
  const artifact = buildArtifactRevision({
    container: containerRecord,
    flowgate: { initialized: true, project: 'Fixture project', stage: 'S0', stageStatus: 'pending', changeId: null, ledgerEntries: 0, ledgerHeadSeq: null, ledgerHeadMac: null, projectHash: null, configHash: null, changes: [] },
    recordedAt: '2026-12-30T21:00:00.000Z',
    flowgateStateDir: '.flowgate',
  })
  appendArtifactRevision(path.join(root, 'aios', 'container-artifacts.jsonl'), artifact)

  return { root, repoRoot, sourcesRoot, flowgateRoot, storagesRoot, settingsPath, pinsPath, dbPath: path.join(root, 'graph.sqlite') }
}

function build(fx, extra = {}) {
  return buildGovernanceGraph({
    repoRoot: fx.repoRoot, sourcesRoot: fx.sourcesRoot, flowgateRoot: fx.flowgateRoot, storagesRoot: fx.storagesRoot,
    settingsPath: fx.settingsPath, pinsPath: fx.pinsPath, dbPath: fx.dbPath, verifyPins: false, ...extra,
  })
}

test('builds an enforcement-evidence-inclusive derived graph with DESIGN and source-only labels', () => {
  const fx = makeFixture()
  try {
    const result = build(fx)
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.ok(result.nodeCount >= 50, `nodes=${result.nodeCount}`)
    assert.ok(result.edgeCount >= 50, `edges=${result.edgeCount}`)
    assert.equal(result.counts.aiosGoverningDocs.documents, 2)
    assert.equal(result.counts.aiosGoverningDocs.unresolvedCrossReferences, 0)
    assert.equal(result.counts.aiosEnforcement.containers, 1)
    assert.equal(result.counts.aiosEnforcement.reviewLedgerEntries, 1)
    assert.equal(result.counts.aiosEnforcement.gateResultFiles, 1)
    assert.equal(result.counts.flowgate.gateChecks, 1)
    assert.equal(result.counts.flowgate.eventTypes, 2)
    for (const gapId of ['aios.guard-denials-unpersisted', 'aios.execution-events-absent', 'aios.runtime-split', 'flowgate.live-state', 'flowgate.runtime-binding', 'aiosdocs.source-not-clean', 'standards.crosswalk']) {
      assert.ok(result.gaps.some((g) => g.id === gapId), `missing gap ${gapId}`)
    }
    const status = graphStatus(fx.dbPath)
    assert.equal(status.build.result, 'pass')
    assert.ok(status.statusCounts.some((s) => s.status === 'DESIGN' && s.c >= 7))
    assert.ok(status.statusCounts.some((s) => s.status === 'source-only' && s.c > 20))
    assert.equal(status.parity.result, 'pass')
    assert.ok(status.standards.some((s) => s.node_id === 'std:flowgate@' + '1'.repeat(12)))
    const container = graphGet(fx.dbPath, 'aios:container:cnt_fixture')
    assert.ok(container, 'container node exists')
    assert.equal(container.node.status, 'VERIFIED')
    assert.ok(container.node.attrs.note.includes('not a conformance claim'))
    assert.ok(container.outgoing.some((e) => e.kind === 'BINDS_CONNECTION' && e.dst_id === 'aios:connection:board'))
    assert.ok(container.incoming.some((e) => e.kind === 'ATTACHED_TO' && e.src_id === 'dsh:session:session-fixture'))
    const design = graphFind(fx.dbPath, { kind: 'ExecutionEvent' })
    assert.equal(design.length, 1)
    assert.equal(design[0].status, 'DESIGN')
    const flowGate = graphFind(fx.dbPath, { status: 'source-only', kind: 'Gate' })
    assert.ok(flowGate.length >= 9)
    const coverage = graphCoverage(fx.dbPath)
    assert.equal(coverage.crosswalkCount, 0)
    assert.equal(coverage.orphanCount, 0, JSON.stringify(coverage.orphans))
    assert.ok(coverage.designNodes.some((d) => d.kind === 'ExecutionEvent'))
    assert.ok(result.gaps.some((g) => g.id === 'container.loop.design-only'))
    assert.ok(result.checks.some((c) => c.id === 'containers.loop-shape' && c.status === 'pass'))
    assert.equal(result.counts.containerLoop.workflowStages, 9)
    assert.equal(result.counts.containerLoop.workflowGates, 9)
    for (const kind of ['RepoContainer', 'ProductRelease', 'EvidenceReceipt']) assert.equal(graphFind(fx.dbPath, { kind }).length, 1)
    const s4 = graphGet(fx.dbPath, 'flowgate:stage:S4')
    assert.ok(s4.outgoing.some((e) => e.kind === 'DESIGN_WORKFLOW_IN' && e.dst_id === 'aios:design:host-container' && e.confidence === 'design'))
    assert.ok(s4.outgoing.some((e) => e.kind === 'DESIGN_EXECUTED_BY' && e.dst_id === 'aios:design:worker'))
    const superNode = graphGet(fx.dbPath, 'aios:design:super-container')
    assert.ok(superNode.outgoing.some((e) => e.kind === 'DESIGN_HAS_MEMBER' && e.dst_id === 'aios:design:repo-container'))
    assert.ok(superNode.outgoing.some((e) => e.kind === 'DESIGN_RELEASES' && e.dst_id === 'aios:design:product-release'))
    const ex = graphGet(fx.dbPath, 'aios:design:execution-event')
    assert.ok(ex.outgoing.some((e) => e.kind === 'DESIGN_EMITS' && e.dst_id === 'aios:design:evidence-receipt'))
    assert.equal(result.counts.containerArtifacts.revisions, 1)
    assert.equal(result.counts.containerArtifacts.latestStage, 'S0')
    assert.equal(result.counts.containerArtifacts.latestGate, 'G0')
    assert.equal(result.counts.containerArtifacts.latestGateStatus, 'pending')
    assert.ok(result.checks.some((c) => c.id === 'containers.artifact-revisions' && c.status === 'pass'))
    const artifactRev = graphGet(fx.dbPath, 'aios:container-artifact:cnt_fixture:r1')
    assert.ok(artifactRev, 'container artifact revision node exists')
    assert.equal(artifactRev.node.kind, 'ContainerArtifactRevision')
    assert.equal(artifactRev.node.status, 'VERIFIED')
    assert.equal(artifactRev.node.attrs.gate.id, 'G0')
    assert.equal(artifactRev.node.attrs.gate.status, 'pending')
    assert.ok(artifactRev.node.attrs.gate.required.length >= 3)
    assert.match(artifactRev.node.attrs.gate.outcome, /Change record exists/)
    assert.equal(artifactRev.node.attrs.role.shape, 'repo-container')
    // T-922: aios.container/1 now carries kind/parentId, so the repo-container role is
    // classified from observed fields (was 'candidate' before kind existed).
    assert.equal(artifactRev.node.attrs.role.confidence, 'observed')
    assert.ok(artifactRev.incoming.some((e) => e.kind === 'HAS_ARTIFACT_REVISION' && e.src_id === 'aios:container:cnt_fixture'))
    assert.ok(artifactRev.outgoing.some((e) => e.kind === 'RECORDED_AT_STAGE' && e.dst_id === 'flowgate:stage:S0'))
    assert.ok(artifactRev.outgoing.some((e) => e.kind === 'DESIGN_EVALUATED_AT_GATE' && e.dst_id === 'flowgate:gate:G0'))
    assert.ok(artifactRev.outgoing.some((e) => e.kind === 'DESIGN_MAPS_TO_ROLE' && e.dst_id === 'aios:design:repo-container'))
    const neighbors = graphNeighbors(fx.dbPath, 'aios:workspace:ai-os-desktop-2027', { depth: 2 })
    assert.ok(neighbors.nodes.some((n) => n.node_id === 'aios:container:cnt_fixture'))
  } finally { fs.rmSync(fx.root, { recursive: true, force: true }) }
})

test('rebuild is deterministic and fail-closed on count drift (prior DB retained)', () => {
  const fx = makeFixture()
  try {
    const first = build(fx)
    assert.equal(first.ok, true)
    const second = build(fx)
    assert.equal(second.ok, true)
    assert.equal(second.contentDigest, first.contentDigest)
    assert.equal(second.buildId, first.buildId)
    assert.equal(second.nodeCount, first.nodeCount)
    assert.equal(second.edgeCount, first.edgeCount)

    const settings = JSON.parse(fs.readFileSync(fx.settingsPath, 'utf8'))
    settings.expectedCounts.aiosGoverningDocs.documents = 99
    fs.writeFileSync(fx.settingsPath, JSON.stringify(settings, null, 2))
    const failed = build(fx)
    assert.equal(failed.ok, false)
    assert.ok(failed.errors.some((e) => e.includes('parity count mismatch aiosGoverningDocs.documents')))
    assert.equal(fs.existsSync(fx.dbPath), true, 'prior DB must remain after fail-closed build')
    const status = graphStatus(fx.dbPath)
    assert.equal(status.build.build_id, first.buildId, 'prior build remains readable')
    assert.equal(status.build.result, 'pass')
  } finally { fs.rmSync(fx.root, { recursive: true, force: true }) }
})

test('projects live FlowGate state read-only and keyless as observed, unverified records', () => {
  const fx = makeFixture()
  try {
    write(path.join(fx.repoRoot, '.flowgate', 'config.yaml'), 'commands:\n  test: node --test\n')
    write(path.join(fx.repoRoot, '.flowgate', 'project.md'), [
      '# FlowGate project: fixture', '', '## 技术栈', '', '- Node.js project', '',
      '## 命令', '', '| 名称 | 命令 |', '|---|---|', '| test | node --test |',
    ].join('\n'))
    const e1 = { seq: 1, at: '2026-12-30T20:35:15-08:00', type: 'flow.init', data: { root: '/fixture/repo', stack: 'node', commands: { test: 'node --test' } }, prev: 'genesis', mac: 'a'.repeat(64) }
    const prev2 = `sha256:${createHash('sha256').update(stableJson(e1)).digest('hex')}`
    const e2 = { seq: 2, at: '2026-12-30T20:36:00-08:00', type: 'change.created', data: { changeId: 'A-001', kind: 'analysis' }, prev: prev2, mac: 'b'.repeat(64) }
    write(path.join(fx.repoRoot, '.flowgate', 'state', 'ledger.jsonl'), JSON.stringify(e1) + '\n' + JSON.stringify(e2) + '\n')
    const result = build(fx)
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.equal(result.counts.flowgateLive.initialized, true)
    assert.equal(result.counts.flowgateLive.ledgerEntries, 2)
    assert.equal(result.counts.flowgateLive.changes, 0)
    assert.ok(result.gaps.some((g) => g.id === 'flowgate.hmac-unverified'))
    assert.ok(!result.gaps.some((g) => g.id === 'flowgate.live-state'))
    assert.ok(result.gaps.some((g) => g.id === 'flowgate.runtime-binding'))
    assert.ok(result.checks.some((c) => c.id === 'flowgate.live-state' && c.status === 'pass'))
    const project = graphGet(fx.dbPath, 'flowgate:live:project')
    assert.ok(project)
    assert.equal(project.node.status, 'VERIFIED')
    assert.equal(project.node.attrs.commands.test, 'node --test')
    const ledger = graphGet(fx.dbPath, 'flowgate:live:ledger')
    assert.ok(ledger)
    assert.equal(ledger.node.status, 'UNVERIFIED')
    assert.equal(ledger.node.attrs.hmacVerified, false)
    assert.equal(ledger.node.attrs.chainPrevOk, true)
    assert.ok(!result.gaps.some((g) => g.id === 'flowgate.live-ledger-chain-break'))
    const entry = graphGet(fx.dbPath, 'flowgate:live:ledger:1')
    assert.ok(entry)
    assert.ok(entry.outgoing.some((e) => e.kind === 'USES_EVENT_TYPE' && e.dst_id === 'flowgate:eventtype:flow.init'))
    assert.equal(entry.node.attrs.rootProject, 'repo')
    const status = graphStatus(fx.dbPath)
    assert.equal(status.build.hmac_verified, 0)
    assert.equal(status.build.flowgate_head, 'seq:2:unverified')
    assert.ok(graphFind(fx.dbPath, { kind: 'FlowGateLedgerEntry' }).length === 2)
  } finally { fs.rmSync(fx.root, { recursive: true, force: true }) }
})

test('read-only SQL rejects writes and non-SELECT statements', () => {
  const fx = makeFixture()
  try {
    assert.equal(build(fx).ok, true)
    const rows = graphReadOnlySql(fx.dbPath, "SELECT kind, COUNT(*) AS c FROM nodes WHERE status = 'DESIGN' GROUP BY kind ORDER BY kind")
    assert.ok(rows.length >= 5)
    assert.throws(() => graphReadOnlySql(fx.dbPath, "DELETE FROM nodes"), /Only read-only/)
    assert.throws(() => graphReadOnlySql(fx.dbPath, 'SELECT 1; DROP TABLE nodes'), /no semicolons/)
  } finally { fs.rmSync(fx.root, { recursive: true, force: true }) }
})

test('node:sqlite engine proof passes for the pinned engine', () => {
  const out = execFileSync(process.execPath, [path.resolve('research/governance-graph/engine-proof.mjs')], { encoding: 'utf8' })
  const proof = JSON.parse(out)
  assert.equal(proof.ok, true, JSON.stringify(proof))
  assert.ok(proof.checks.every((c) => c.pass))
})
