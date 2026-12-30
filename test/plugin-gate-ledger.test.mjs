import test from 'node:test'
import assert from 'node:assert/strict'
import {
  openLedger,
  insertInventoryRecord,
  readInventory,
  insertGateRun,
  readGateRuns,
  applyRollback,
  rebuildLedger,
} from '../scripts/plugin-gate-ledger.mjs'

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
