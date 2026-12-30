import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import {
  openLedger,
  insertInventoryRecord,
  readInventory,
  insertGateRun,
  readGateRuns,
  applyRollback,
  rebuildLedger,
} from '../scripts/plugin-gate-ledger.mjs'
import { writeGateEvidence } from '../scripts/bundle-manifest-gate.mjs'
import { writeRegistryEvidence } from '../scripts/plugin-registry-check.mjs'

function inv(itemId, patch) {
  return {
    itemId,
    runId: 'run-001',
    repo: 'test/repo',
    path: 'bundle',
    name: 'test-bundle',
    version: '1.0.0',
    kind: 'bundle',
    dshBundlePatch: patch,
    enginesDsh: '>=0.4.0-rc.1 <0.5.0-0',
    ownerPlane: 'marketplace_apps',
    targetAction: 'adapt',
    sourceCommit: null,
    notes: 'fixture',
    classificationStatus: 'classified',
    createdAt: '2026-12-30T08:00:00.000Z',
  }
}

test('B-11 ledger migration, JSON/SQL round-trip, rebuild and rollback preserve string/array/bracket-prefixed dshBundlePatch', () => {
  const db = openLedger(':memory:')
  const records = [inv('inv-string', './cordis.patch.yml'), inv('inv-array', ['./a.yml', './b.yml']), inv('inv-bracket', '[literal-not-array.yml')]
  for (const r of records) insertInventoryRecord(db, r)
  const read = readInventory(db)
  assert.equal(read.length, 3)
  const byId = new Map(read.map((r) => [r.itemId, r]))
  assert.equal(byId.get('inv-string').dshBundlePatch, './cordis.patch.yml')
  assert.deepEqual(byId.get('inv-array').dshBundlePatch, ['./a.yml', './b.yml'])
  assert.equal(byId.get('inv-bracket').dshBundlePatch, '[literal-not-array.yml')
  assert.equal(byId.get('inv-bracket').createdAt, '2026-12-30T08:00:00.000Z')

  const gate = { runId: 'gate-001', bundlePath: 'bundle', manifestDigest: 'a'.repeat(64), registryDigest: null, result: 'pass', checks: [{ id: 'BUNDLE-PATCH', result: 'pass' }], createdAt: '2026-12-30T08:00:00.000Z' }
  insertGateRun(db, gate)
  assert.deepEqual(readGateRuns(db), [gate])

  const rebuilt = rebuildLedger(db, { inventory: records, gateRuns: [gate] })
  assert.deepEqual(rebuilt, { inventory_items: 3, gate_runs: 1 })
  assert.equal(readInventory(db).length, 3)
  assert.equal(readGateRuns(db).length, 1)

  applyRollback(db)
  const tables = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
  assert.equal(tables, 0)
  db.close()
})

test('B-11 ledger forward, round-trip, rollback and digest binding (gate and registry evidence)', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-ledger-evidence-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const ledgerPath = path.join(dir, 'gate-evidence.sqlite')
  const now = '2026-12-30T09:00:00.000Z'
  const gateResult = {
    results: [
      { bundle: 'fixtures/demo', manifestDigest: 'a'.repeat(64), ok: true, checks: [{ id: 'BUNDLE-NAME', result: 'pass', message: 'ok' }] },
      { bundle: 'fixtures/bad', manifestDigest: 'b'.repeat(64), ok: false, checks: [{ id: 'BUNDLE-PATCH', result: 'fail', message: 'missing patch' }] },
    ],
  }
  const first = writeGateEvidence(gateResult, { ledgerPath, publish: false, now })
  assert.equal(first.written, 2)
  // Same exact input digests rewrite the same derived run ids (idempotent evidence).
  assert.equal(writeGateEvidence(gateResult, { ledgerPath, publish: false, now }).written, 2)

  const indexText = JSON.stringify({ format: 1, title: { en: 'Fixture registry' }, plugins: [] })
  const indexFile = path.join(dir, 'index.json')
  fs.writeFileSync(indexFile, indexText, 'utf8')
  const failedRegistry = writeRegistryEvidence({
    index: JSON.parse(indexText),
    indexText,
    indexFile,
    result: { ok: false, errors: [{ ruleId: 'REGISTRY-UNKNOWN-FIELD', path: '$.extra', message: 'unknown field extra' }] },
    ledgerPath,
    now,
  })
  const passedRegistry = writeRegistryEvidence({
    index: JSON.parse(indexText),
    indexText,
    indexFile: path.join('registry', 'index.json'),
    result: { ok: true, errors: [] },
    ledgerPath,
    now,
  })
  assert.equal(failedRegistry.written, 1)
  assert.equal(passedRegistry.written, 1)

  const db = openLedger(ledgerPath)
  const rows = readGateRuns(db)
  db.close()
  assert.equal(rows.length, 4, '2 bundle runs + 2 registry runs')

  const passRow = rows.find((r) => r.runId === first.runId || (r.bundlePath === 'fixtures/demo' && r.result === 'pass'))
  assert.ok(passRow.runId.startsWith('gate-'))
  assert.equal(passRow.result, 'pass')
  assert.equal(passRow.manifestDigest, 'a'.repeat(64))
  assert.equal(passRow.registryDigest, null)
  assert.deepEqual(passRow.checks, [{ id: 'BUNDLE-NAME', result: 'pass', message: 'ok' }])
  assert.equal(passRow.createdAt, now)

  const failRow = rows.find((r) => r.bundlePath === 'fixtures/bad')
  assert.equal(failRow.result, 'fail')
  assert.equal(failRow.manifestDigest, 'b'.repeat(64))
  assert.equal(failRow.checks[0].id, 'BUNDLE-PATCH')
  assert.notEqual(failRow.runId, passRow.runId, 'different inputs/results bind to different run ids')

  const regFail = rows.find((r) => r.runId === failedRegistry.runId)
  assert.ok(regFail.runId.startsWith('registry-'))
  assert.equal(regFail.result, 'fail')
  assert.equal(regFail.registryDigest, crypto.createHash('sha256').update(indexText).digest('hex'))
  assert.equal(regFail.checks[0].id, 'REGISTRY-UNKNOWN-FIELD')
  assert.ok(/^[0-9a-f]{64}$/.test(regFail.manifestDigest))
  assert.equal(regFail.bundlePath, 'index.json', 'host temp path is never stored')
  assert.ok(!JSON.stringify(rows).includes(dir.replace(/\\/g, '\\\\')), 'ledger rows contain no host temp path')

  const regPass = rows.find((r) => r.runId === passedRegistry.runId)
  assert.equal(regPass.result, 'pass')
  assert.equal(regPass.bundlePath, 'registry/index.json')
  assert.equal(regPass.checks[0].id, 'REGISTRY-PARITY')
  assert.notEqual(regPass.runId, regFail.runId)
})
