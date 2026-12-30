import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const root = 'spec/schemas/aios-plugin-distribution/migrations'
const db = new DatabaseSync(':memory:')
db.exec(fs.readFileSync(`${root}/0001_plugin_gate_ledger.sql`, 'utf8'))
const now = '2026-12-29T20:00:00.000Z'
db.prepare('INSERT INTO inventory_items (item_id, run_id, repo, path, name, version, kind, dsh_bundle_patch, engines_dsh, owner_plane, target_action, source_commit, notes, classification_status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('inv-001', 'run-001', 'ai-os-desktop-2027', 'package.json', '@local/dsh-aios-desktop-native', '0.1.0', 'bundle', JSON.stringify('./cordis.patch.yml'), '>=0.4.0-rc.1 <0.5.0-0', 'marketplace_apps', 'ship', null, 'root bundle fixture', 'classified', now)
db.prepare('INSERT INTO gate_runs (run_id, bundle_path, manifest_digest, registry_digest, result, checks_json, created_at) VALUES (?,?,?,?,?,?,?)')
  .run('gate-001', 'package.json', 'a'.repeat(64), null, 'pass', '[{"id":"dsh.bundle.patch","result":"pass"}]', now)
const counts = Object.fromEntries(['inventory_items', 'gate_runs'].map((table) => [table, db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n]))
db.exec(fs.readFileSync(`${root}/0001_plugin_gate_ledger.rollback.sql`, 'utf8'))
const tablesAfterRollback = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
console.log(JSON.stringify({ forward: true, counts, tablesAfterRollback, exitCode: 0 }))
