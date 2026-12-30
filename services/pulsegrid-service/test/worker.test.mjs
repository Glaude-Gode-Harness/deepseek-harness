import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createApp, ROUTE_MANIFEST, LIMITS } from '../src/index.js'
import { createD1 } from './d1.mjs'

const CONTRACT = JSON.parse(fs.readFileSync(new URL('../../../spec/pulsegrid-api.json', import.meta.url), 'utf8'))
const ORIGIN = 'http://127.0.0.1:64198'

function createHarness(options = {}) {
  let now = new Date('2026-12-29T10:00:00.000Z').getTime()
  const d1 = options.d1 === undefined ? createD1() : options.d1
  const app = createApp({ now: () => new Date(now) })
  const env = options.env === undefined
    ? { DB: d1, ALLOWED_ORIGINS: options.allowedOrigins === undefined ? ORIGIN : options.allowedOrigins }
    : options.env
  return {
    app,
    env,
    d1,
    advance(ms) { now += ms },
    async call(method, path, { body, rawBody, headers } = {}) {
      const init = { method, headers: { ...(headers || {}) } }
      if (body !== undefined) {
        init.headers['content-type'] = init.headers['content-type'] || 'application/json'
        init.body = JSON.stringify(body)
      } else if (rawBody !== undefined) {
        init.body = rawBody
      }
      const request = new Request('https://pulsegrid.example' + path, init)
      return app.fetch(request, env)
    },
  }
}

function runId(n) {
  return '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
}

function submission(overrides = {}) {
  return { callsign: 'SPARK-412', score: 300, collected: 2, durationMs: 12000, clientRunId: runId(1), ...overrides }
}

test('the frozen contract, route manifest and Worker limits agree', () => {
  const operations = []
  for (const [path, item] of Object.entries(CONTRACT.paths)) {
    for (const method of ['get', 'post']) {
      if (item[method]) operations.push(method.toUpperCase() + ' ' + path)
    }
  }
  const manifest = ROUTE_MANIFEST.map((route) => route.method + ' ' + route.path)
  assert.deepEqual([...operations].sort(), [...manifest].sort())
  assert.equal(CONTRACT.openapi, '3.1.0')
  assert.equal(CONTRACT.info.version, '0.1.0')
  assert.equal(Object.keys(CONTRACT.paths).length, 3)
  const schema = CONTRACT.components.schemas.ScoreSubmission
  assert.equal(schema.additionalProperties, false)
  assert.deepEqual(schema.required, ['callsign', 'score', 'collected', 'durationMs', 'clientRunId'])
  assert.equal(schema.properties.score.maximum, LIMITS.MAX_SCORE)
  assert.equal(schema.properties.collected.maximum, LIMITS.MAX_COLLECTED)
  assert.equal(schema.properties.callsign.maxLength, 16)
  assert.ok(CONTRACT.paths['/api/scores'].post.responses['429'])
  assert.ok(CONTRACT.paths['/api/scores'].post.responses['413'])
  assert.ok(CONTRACT.paths['/api/scores'].post.responses['415'])
})

test('health reports the Worker and its D1 binding', async () => {
  const h = createHarness()
  const res = await h.call('GET', '/api/health')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  const body = await res.json()
  assert.equal(body.ok, true)
  assert.equal(body.service, 'pulsegrid-service')
  assert.equal(body.database, 'ok')
  assert.equal(body.time, '2026-12-29T10:00:00.000Z')
  assert.equal(body.version, '0.1.0')
})

test('missing or broken D1 fails closed with 503', async () => {
  const missing = createHarness({ env: { ALLOWED_ORIGINS: ORIGIN } })
  const health = await missing.call('GET', '/api/health')
  assert.equal(health.status, 503)
  assert.equal((await health.json()).error, 'database_unavailable')
  assert.equal((await missing.call('GET', '/api/leaderboard')).status, 503)
  assert.equal((await missing.call('POST', '/api/scores', { body: submission() })).status, 503)

  const brokenDb = { prepare() { throw new Error('D1 unavailable') } }
  const broken = createHarness({ env: { DB: brokenDb, ALLOWED_ORIGINS: ORIGIN } })
  assert.equal((await broken.call('GET', '/api/health')).status, 503)
  assert.equal((await broken.call('GET', '/api/leaderboard')).status, 503)
  assert.equal((await broken.call('POST', '/api/scores', { body: submission() })).status, 503)
})

test('empty leaderboard and limit validation', async () => {
  const h = createHarness()
  const res = await h.call('GET', '/api/leaderboard')
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true, scores: [] })
  for (const bad of ['0', '21', 'abc', '1.5', '-1', '']) {
    const badRes = await h.call('GET', '/api/leaderboard?limit=' + encodeURIComponent(bad))
    assert.equal(badRes.status, 400, 'limit=' + bad)
    assert.equal((await badRes.json()).error, 'invalid_limit')
  }
  const maxRes = await h.call('GET', '/api/leaderboard?limit=20')
  assert.equal(maxRes.status, 200)
})

test('a valid run is stored once, ranked, and returned by the leaderboard', async () => {
  const h = createHarness()
  const res = await h.call('POST', '/api/scores', { body: submission(), headers: { origin: ORIGIN } })
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.ok, true)
  assert.equal(body.duplicate, false)
  assert.equal(body.rank, 1)
  assert.match(body.entry.id, /^sc_[a-f0-9]{32}$/)
  assert.equal(body.entry.callsign, 'SPARK-412')
  assert.equal(body.entry.score, 300)
  assert.equal(body.entry.collected, 2)
  assert.equal(body.entry.durationMs, 12000)
  assert.equal(body.entry.createdAt, '2026-12-29T10:00:00.000Z')
  assert.equal('clientRunId' in body.entry, false)
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN)

  const board = await (await h.call('GET', '/api/leaderboard?limit=5')).json()
  assert.equal(board.scores.length, 1)
  assert.deepEqual(board.scores[0], body.entry)
  const rows = h.d1._raw.prepare('SELECT * FROM scores').all()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].client_run_id, runId(1))
  assert.deepEqual({ ...rows[0] }, {
    id: body.entry.id,
    client_run_id: runId(1),
    callsign: 'SPARK-412',
    score: 300,
    collected: 2,
    duration_ms: 12000,
    created_at: '2026-12-29T10:00:00.000Z',
  })
})

test('a retried run is idempotent; reusing a run id for another payload is a 409', async () => {
  const h = createHarness()
  assert.equal((await h.call('POST', '/api/scores', { body: submission() })).status, 201)
  const retry = await h.call('POST', '/api/scores', { body: submission() })
  assert.equal(retry.status, 200)
  const retryBody = await retry.json()
  assert.equal(retryBody.duplicate, true)
  assert.equal(retryBody.rank, 1)
  assert.equal(h.d1._raw.prepare('SELECT COUNT(*) AS n FROM scores').get().n, 1)

  const conflict = await h.call('POST', '/api/scores', { body: submission({ score: 400 }) })
  assert.equal(conflict.status, 409)
  assert.equal((await conflict.json()).error, 'idempotency_conflict')
  assert.equal(h.d1._raw.prepare('SELECT COUNT(*) AS n FROM scores').get().n, 1)
})

test('leaderboard orders by score desc then earlier submission, and honours limit', async () => {
  const h = createHarness()
  const posts = [
    { body: submission({ callsign: 'ALPHA', score: 100, collected: 1, durationMs: 8000, clientRunId: runId(11) }) },
    { body: submission({ callsign: 'BRAVO', score: 500, collected: 1, durationMs: 9000, clientRunId: runId(12) }) },
    { body: submission({ callsign: 'CHARLIE', score: 300, collected: 2, durationMs: 10000, clientRunId: runId(13) }) },
    { body: submission({ callsign: 'DELTA', score: 500, collected: 2, durationMs: 11000, clientRunId: runId(14) }) },
  ]
  for (const [index, post] of posts.entries()) {
    h.advance(1000)
    const res = await h.call('POST', '/api/scores', { body: post.body })
    assert.equal(res.status, 201, 'post ' + index)
  }
  const board = await (await h.call('GET', '/api/leaderboard')).json()
  assert.deepEqual(board.scores.map((s) => s.callsign), ['BRAVO', 'DELTA', 'CHARLIE', 'ALPHA'])
  assert.deepEqual(board.scores.map((s) => s.score), [500, 500, 300, 100])
  const limited = await (await h.call('GET', '/api/leaderboard?limit=2')).json()
  assert.deepEqual(limited.scores.map((s) => s.callsign), ['BRAVO', 'DELTA'])
})

test('submission validation rejects malformed and implausible runs without storing them', async () => {
  const h = createHarness()
  const cases = [
    [{ callsign: 'AB' }, 'invalid_callsign'],
    [{ callsign: 'A'.repeat(17) }, 'invalid_callsign'],
    [{ callsign: '<script>' }, 'invalid_callsign'],
    [{ callsign: 'A\nB' }, 'invalid_callsign'],
    [{ callsign: '  A  ' }, 'invalid_callsign'],
    [{ callsign: 42 }, 'invalid_callsign'],
    [{ score: -1 }, 'invalid_score'],
    [{ score: 1.5 }, 'invalid_score'],
    [{ score: 100001 }, 'invalid_score'],
    [{ score: '300' }, 'invalid_score'],
    [{ score: 1001, collected: 2 }, 'implausible_score'],
    [{ score: 300, collected: 0 }, 'implausible_score'],
    [{ collected: -1 }, 'invalid_collected'],
    [{ collected: 301 }, 'invalid_collected'],
    [{ durationMs: 999 }, 'invalid_duration'],
    [{ durationMs: 65001 }, 'invalid_duration'],
    [{ durationMs: 12000.5 }, 'invalid_duration'],
    [{ clientRunId: 'short' }, 'invalid_run_id'],
    [{ clientRunId: '../../etc/passwd' }, 'invalid_run_id'],
  ]
  for (const [patch, code] of cases) {
    const res = await h.call('POST', '/api/scores', { body: submission(patch) })
    assert.equal(res.status, 400, JSON.stringify(patch))
    assert.equal((await res.json()).error, code, JSON.stringify(patch))
  }
  assert.equal(h.d1._raw.prepare('SELECT COUNT(*) AS n FROM scores').get().n, 0)

  const arrayBody = await h.call('POST', '/api/scores', { body: [submission()] })
  assert.equal(arrayBody.status, 400)
  assert.equal((await arrayBody.json()).error, 'invalid_body')
})

test('body size, content type and JSON errors fail closed', async () => {
  const h = createHarness()
  const tooBig = await h.call('POST', '/api/scores', {
    rawBody: JSON.stringify(submission({ callsign: 'A'.repeat(3000) })),
    headers: { 'content-type': 'application/json' },
  })
  assert.equal(tooBig.status, 413)
  assert.equal((await tooBig.json()).error, 'payload_too_large')

  const wrongType = await h.call('POST', '/api/scores', {
    rawBody: JSON.stringify(submission()),
    headers: { 'content-type': 'text/plain' },
  })
  assert.equal(wrongType.status, 415)
  assert.equal((await wrongType.json()).error, 'unsupported_media_type')

  const badJson = await h.call('POST', '/api/scores', { rawBody: '{"callsign":', headers: { 'content-type': 'application/json' } })
  assert.equal(badJson.status, 400)
  assert.equal((await badJson.json()).error, 'invalid_json')
  assert.equal(h.d1._raw.prepare('SELECT COUNT(*) AS n FROM scores').get().n, 0)
})

test('CORS reflects only exact allowlisted origins and never uses a wildcard', async () => {
  const h = createHarness()
  const preflight = await h.call('OPTIONS', '/api/scores', { headers: { origin: ORIGIN, 'access-control-request-method': 'POST' } })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), ORIGIN)
  assert.match(preflight.headers.get('access-control-allow-methods'), /POST/)
  assert.equal(preflight.headers.get('access-control-allow-credentials'), null)

  const allowed = await h.call('GET', '/api/leaderboard', { headers: { origin: ORIGIN } })
  assert.equal(allowed.headers.get('access-control-allow-origin'), ORIGIN)
  assert.equal(allowed.headers.get('vary'), 'Origin')

  const evil = await h.call('GET', '/api/leaderboard', { headers: { origin: 'https://evil.example' } })
  assert.equal(evil.headers.get('access-control-allow-origin'), null)
  assert.equal(evil.headers.get('vary'), 'Origin')

  const suffix = await h.call('GET', '/api/leaderboard', { headers: { origin: ORIGIN + '.evil.example' } })
  assert.equal(suffix.headers.get('access-control-allow-origin'), null)

  const noOrigin = await h.call('GET', '/api/leaderboard')
  assert.equal(noOrigin.headers.get('access-control-allow-origin'), null)

  const noAllowlist = createHarness({ allowedOrigins: '' })
  const blocked = await noAllowlist.call('OPTIONS', '/api/scores', { headers: { origin: ORIGIN } })
  assert.equal(blocked.status, 204)
  assert.equal(blocked.headers.get('access-control-allow-origin'), null)
})

test('per-callsign rate limit permits 5 stored runs per minute and recovers after the window', async () => {
  const h = createHarness()
  for (let i = 0; i < LIMITS.RATE_MAX_PER_CALLSIGN; i += 1) {
    const res = await h.call('POST', '/api/scores', { body: submission({ clientRunId: runId(100 + i) }) })
    assert.equal(res.status, 201, 'run ' + i)
  }
  const blocked = await h.call('POST', '/api/scores', { body: submission({ clientRunId: runId(200) }) })
  assert.equal(blocked.status, 429)
  assert.equal(blocked.headers.get('retry-after'), '60')
  assert.equal((await blocked.json()).error, 'rate_limited')
  assert.equal(h.d1._raw.prepare('SELECT COUNT(*) AS n FROM scores').get().n, 5)

  /* Idempotent retry still succeeds even while the callsign is limited. */
  const retry = await h.call('POST', '/api/scores', { body: submission({ clientRunId: runId(100) }) })
  assert.equal(retry.status, 200)
  assert.equal((await retry.json()).duplicate, true)

  h.advance(60001)
  const later = await h.call('POST', '/api/scores', { body: submission({ clientRunId: runId(201) }) })
  assert.equal(later.status, 201)
})

test('unknown paths and wrong methods are rejected with the right codes', async () => {
  const h = createHarness()
  const missing = await h.call('GET', '/api/nope')
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).error, 'not_found')

  const wrongMethod = await h.call('GET', '/api/scores')
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.get('allow'), 'POST')
  assert.equal((await wrongMethod.json()).error, 'method_not_allowed')

  const wrongLeaderboard = await h.call('POST', '/api/leaderboard', { body: {} })
  assert.equal(wrongLeaderboard.status, 405)
  assert.equal(wrongLeaderboard.headers.get('allow'), 'GET')
})

test('migration applies and rolls back cleanly; only non-identifying score columns exist', async () => {
  const d1 = createD1()
  const columns = d1._raw.prepare('PRAGMA table_info(scores)').all().map((row) => row.name)
  assert.deepEqual(columns, ['id', 'client_run_id', 'callsign', 'score', 'collected', 'duration_ms', 'created_at'])
  for (const forbidden of ['ip', 'ip_hash', 'account_id', 'email', 'device_id', 'user_agent']) {
    assert.equal(columns.includes(forbidden), false)
  }
  d1._rollback()
  const tableAfterRollback = d1._raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'scores'").get()
  assert.equal(tableAfterRollback, undefined)
  const indexAfterRollback = d1._raw.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_scores_%'").all()
  assert.equal(indexAfterRollback.length, 0)
  d1._migrate()
  const tableAfterMigration = d1._raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'scores'").get()
  assert.equal(tableAfterMigration.name, 'scores')
})
