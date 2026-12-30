import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const MIGRATION = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8')
const ROLLBACK = fs.readFileSync(new URL('../migrations/0001_init.rollback.sql', import.meta.url), 'utf8')

/** Small D1-shaped adapter over real node:sqlite; no network, real SQL. */
export function createD1() {
  const raw = new DatabaseSync(':memory:')
  raw.exec(MIGRATION)
  return {
    _raw: raw,
    _migrate() { raw.exec(MIGRATION) },
    _rollback() { raw.exec(ROLLBACK) },
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async run() {
              const info = raw.prepare(sql).run(...params)
              return { success: true, meta: { changes: Number(info.changes || 0) } }
            },
            async all() {
              return { success: true, results: raw.prepare(sql).all(...params) }
            },
            async first() {
              return raw.prepare(sql).get(...params) ?? null
            },
          }
        },
      }
    },
  }
}
