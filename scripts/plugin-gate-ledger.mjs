import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
export const ledgerSqlPaths = {
  migration: 'spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql',
  rollback: 'spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.rollback.sql',
}

function sqlText(rel) {
  return fs.readFileSync(path.join(repoRoot, rel), 'utf8')
}

export function openLedger(dbPath = ':memory:') {
  const db = new DatabaseSync(dbPath)
  db.exec(sqlText(ledgerSqlPaths.migration))
  return db
}

export function applyRollback(db) {
  db.exec(sqlText(ledgerSqlPaths.rollback))
}

export function insertInventoryRecord(db, record) {
  db.prepare(`INSERT OR REPLACE INTO inventory_items
    (item_id, run_id, repo, path, name, version, kind, dsh_bundle_patch, engines_dsh,
     owner_plane, target_action, source_commit, notes, classification_status, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    record.itemId,
    record.runId,
    record.repo,
    record.path,
    record.name,
    record.version ?? null,
    record.kind,
    record.dshBundlePatch == null ? null : JSON.stringify(record.dshBundlePatch),
    record.enginesDsh ?? null,
    record.ownerPlane ?? null,
    record.targetAction,
    record.sourceCommit ?? null,
    record.notes ?? null,
    record.classificationStatus,
    record.createdAt,
  )
}

export function insertGateRun(db, run) {
  db.prepare(`INSERT OR REPLACE INTO gate_runs
    (run_id, bundle_path, manifest_digest, registry_digest, result, checks_json, created_at)
    VALUES (?,?,?,?,?,?,?)`).run(
    run.runId,
    run.bundlePath,
    run.manifestDigest,
    run.registryDigest ?? null,
    run.result,
    JSON.stringify(run.checks),
    run.createdAt,
  )
}

export function inventoryRecordFromRow(row) {
  return {
    itemId: row.item_id,
    runId: row.run_id,
    repo: row.repo,
    path: row.path,
    name: row.name,
    version: row.version,
    kind: row.kind,
    dshBundlePatch: row.dsh_bundle_patch == null ? null : JSON.parse(row.dsh_bundle_patch),
    enginesDsh: row.engines_dsh,
    ownerPlane: row.owner_plane,
    targetAction: row.target_action,
    sourceCommit: row.source_commit,
    notes: row.notes,
    classificationStatus: row.classification_status,
    createdAt: row.created_at,
  }
}

export function gateRunFromRow(row) {
  return {
    runId: row.run_id,
    bundlePath: row.bundle_path,
    manifestDigest: row.manifest_digest,
    registryDigest: row.registry_digest,
    result: row.result,
    checks: JSON.parse(row.checks_json),
    createdAt: row.created_at,
  }
}

export function readInventory(db) {
  return db.prepare('SELECT * FROM inventory_items ORDER BY item_id').all().map(inventoryRecordFromRow)
}

export function readGateRuns(db) {
  return db.prepare('SELECT * FROM gate_runs ORDER BY run_id').all().map(gateRunFromRow)
}

export function rebuildLedger(db, { inventory = [], gateRuns = [] } = {}) {
  db.exec(sqlText(ledgerSqlPaths.rollback))
  db.exec(sqlText(ledgerSqlPaths.migration))
  for (const record of inventory) insertInventoryRecord(db, record)
  for (const run of gateRuns) insertGateRun(db, run)
  return {
    inventory_items: readInventory(db).length,
    gate_runs: readGateRuns(db).length,
  }
}

export function exportLedger(db) {
  return { inventory: readInventory(db), gateRuns: readGateRuns(db) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = openLedger(':memory:')
  const before = {
    inventory_items: readInventory(db).length,
    gate_runs: readGateRuns(db).length,
  }
  applyRollback(db)
  const tablesAfterRollback = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
  db.close()
  console.log(JSON.stringify({ derived: true, authoritative: false, forward: true, counts: before, tablesAfterRollback, exitCode: 0 }))
}
