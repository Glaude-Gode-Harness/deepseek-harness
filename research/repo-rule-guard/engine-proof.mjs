import fs from 'node:fs'
import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const migration = fs.readFileSync('spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.sql', 'utf8')
const rollback = fs.readFileSync('spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.rollback.sql', 'utf8')
const schemaBytes = fs.readFileSync('spec/schemas/repo-rule-guard/repo-rules.schema.json')
const digest = crypto.createHash('sha256').update(schemaBytes).digest('hex')

const db = new DatabaseSync(':memory:')
db.exec(migration)
db.prepare('INSERT INTO repo_rule_policy (id, policy_version, sha256, validated_at) VALUES (?,?,?,?)')
  .run(1, 1, digest, '2026-12-29T17:30:00.000Z')
const rows = db.prepare('SELECT id, policy_version, length(sha256) AS sha_len FROM repo_rule_policy').all()
db.exec(rollback)
const tablesAfterRollback = db.prepare(
  "SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='repo_rule_policy'",
).get().n

console.log(JSON.stringify({ forward: true, rows, tablesAfterRollback, exitCode: 0 }))
