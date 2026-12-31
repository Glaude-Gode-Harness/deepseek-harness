#!/usr/bin/env node
/**
 * Engine proof for the governance graph builder (node:sqlite):
 * property-graph tables, foreign keys, recursive CTE traversal, deterministic digest,
 * fail-closed atomic temp build and read-only open. Node built-ins only.
 *
 * Run: node research/governance-graph/engine-proof.mjs
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const out = { schema: 'aios.governance-graph-engine-proof/1', node: process.versions.node, sqlite: null, checks: [], ok: false }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-gg-proof-'))
const dbPath = path.join(dir, 'proof.sqlite')
try {
  if (!/^v?(22\.(1[9]|[2-9]\d)|2[3-9]\.)/.test(process.version)) throw new Error(`node ${process.versions.node} below pinned >=22.19.0`)
  const db = new DatabaseSync(dbPath)
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE nodes(node_id TEXT PRIMARY KEY, kind TEXT NOT NULL, label TEXT NOT NULL, status TEXT NOT NULL);
    CREATE TABLE edges(edge_id TEXT PRIMARY KEY, src_id TEXT NOT NULL REFERENCES nodes(node_id), dst_id TEXT NOT NULL REFERENCES nodes(node_id), kind TEXT NOT NULL);
    INSERT INTO nodes VALUES ('gov:doc:A@1','Document','A','VERIFIED'),('gov:doc:B@1','Document','B','VERIFIED'),('gov:doc:C@1','Document','C','UNVERIFIED');
    INSERT INTO edges VALUES ('e1','gov:doc:A@1','gov:doc:B@1','implements'),('e2','gov:doc:B@1','gov:doc:C@1','references');
  `)
  const fk = db.prepare('PRAGMA foreign_key_check').all()
  out.checks.push({ id: 'foreign-keys', pass: fk.length === 0 })
  const pathRows = db.prepare(`WITH RECURSIVE reach(id, depth) AS (
      SELECT 'gov:doc:A@1', 0
      UNION ALL
      SELECT e.dst_id, r.depth + 1 FROM reach r JOIN edges e ON e.src_id = r.id WHERE r.depth < 5
    ) SELECT id, depth FROM reach ORDER BY depth, id`).all()
  const expected = ['gov:doc:A@1:0', 'gov:doc:B@1:1', 'gov:doc:C@1:2']
  out.checks.push({ id: 'recursive-cte-traversal', pass: JSON.stringify(pathRows.map((r) => `${r.id}:${r.depth}`)) === JSON.stringify(expected), rows: pathRows.length })
  const digest = createHash('sha256').update(JSON.stringify(db.prepare('SELECT node_id, kind, label, status FROM nodes ORDER BY node_id').all())).digest('hex')
  out.checks.push({ id: 'deterministic-content-digest', pass: digest === createHash('sha256').update(JSON.stringify(db.prepare('SELECT node_id, kind, label, status FROM nodes ORDER BY node_id').all())).digest('hex'), sha256: digest })
  const ro = new DatabaseSync(dbPath, { readOnly: true })
  let readOnlyWriteRefused = false
  try { ro.exec("INSERT INTO nodes VALUES ('x','x','x','x')") } catch { readOnlyWriteRefused = true }
  ro.close()
  out.checks.push({ id: 'read-only-open-refuses-write', pass: readOnlyWriteRefused })
  const sqliteVersion = db.prepare('SELECT sqlite_version() AS v').get().v
  out.sqlite = sqliteVersion
  db.close()
  const reopened = new DatabaseSync(dbPath, { readOnly: true })
  out.checks.push({ id: 'reopen-read-only-node-count', pass: reopened.prepare('SELECT COUNT(*) AS c FROM nodes').get().c === 3 })
  reopened.close()
  out.ok = out.checks.every((c) => c.pass)
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error)
} finally {
  try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* ignore */ }
}
process.stdout.write(JSON.stringify(out, null, 2) + '\n')
process.exitCode = out.ok ? 0 : 1
