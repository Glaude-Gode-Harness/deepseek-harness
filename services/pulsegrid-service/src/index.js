/*
 * Pulsegrid leaderboard Worker — reference backend for the AI OS game runbook.
 *
 * Design notes:
 *  - A Cloudflare Worker is the public boundary. It validates every field,
 *    caps body size, applies an exact-origin CORS allowlist and rejects
 *    implausible scores. It is NOT anti-cheat: a solo browser game is
 *    client-authoritative; this slice only stops casual junk and spam.
 *  - Only a public callsign, score, signals collected, duration and server
 *    timestamp are stored. No IP, account id, email, device id or raw request
 *    body is persisted or logged.
 *  - The D1 binding is injected by Cloudflare. Tests use an in-memory
 *    node:sqlite adapter (test/d1.mjs); no network or credentials are needed.
 */
export const ROUTE_MANIFEST = [
  { method: 'GET', path: '/api/health' },
  { method: 'GET', path: '/api/leaderboard' },
  { method: 'POST', path: '/api/scores' },
]

export const SERVICE_NAME = 'pulsegrid-service'
export const SERVICE_VERSION = '0.1.0'
export const LIMITS = Object.freeze({
  MAX_BODY_BYTES: 2048,
  MAX_LIMIT: 20,
  DEFAULT_LIMIT: 10,
  MAX_SCORE: 100000,
  MAX_COLLECTED: 300,
  MAX_DURATION_MS: 65000,
  MIN_DURATION_MS: 1000,
  MAX_COMBO: 5,
  POINT_VALUE: 100,
  RATE_WINDOW_MS: 60000,
  RATE_MAX_PER_CALLSIGN: 5,
})

const CALLSIGN_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{1,14}[A-Za-z0-9]$/
const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/
const MAX_BODY = LIMITS.MAX_BODY_BYTES

function corsHeadersFor(env, request) {
  const origin = request.headers.get('origin')
  if (!origin) return {}
  const allowed = String((env && env.ALLOWED_ORIGINS) || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  if (!allowed.includes(origin)) return { vary: 'Origin' }
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, accept',
    'access-control-max-age': '600',
    vary: 'Origin',
  }
}

function responseHeaders(cors, extra) {
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    ...cors,
    ...(extra || {}),
  }
}

function json(status, payload, cors, extra) {
  return new Response(JSON.stringify(payload), { status, headers: responseHeaders(cors, extra) })
}

function failure(status, code, message, cors, extra) {
  return json(status, { ok: false, error: code, message }, cors, extra)
}

function scoreView(row) {
  return {
    id: row.id,
    callsign: row.callsign,
    score: row.score,
    collected: row.collected,
    durationMs: row.duration_ms,
    createdAt: row.created_at,
  }
}

function normalizeCallsign(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

function validateSubmission(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'invalid_body', message: 'Send one JSON object.' }
  }
  if (typeof body.callsign !== 'string' || /[\u0000-\u001f\u007f]/.test(body.callsign)) {
    return { error: 'invalid_callsign', message: 'Callsign must be 3–16 letters, digits, spaces, “_” or “-”.' }
  }
  const callsign = normalizeCallsign(body.callsign)
  if (!CALLSIGN_RE.test(callsign)) {
    return { error: 'invalid_callsign', message: 'Callsign must be 3–16 letters, digits, spaces, “_” or “-”.' }
  }
  if (!Number.isInteger(body.score) || body.score < 0 || body.score > LIMITS.MAX_SCORE) {
    return { error: 'invalid_score', message: 'Score must be an integer from 0 to ' + LIMITS.MAX_SCORE + '.' }
  }
  if (!Number.isInteger(body.collected) || body.collected < 0 || body.collected > LIMITS.MAX_COLLECTED) {
    return { error: 'invalid_collected', message: 'Collected must be an integer from 0 to ' + LIMITS.MAX_COLLECTED + '.' }
  }
  if (!Number.isInteger(body.durationMs) || body.durationMs < LIMITS.MIN_DURATION_MS || body.durationMs > LIMITS.MAX_DURATION_MS) {
    return { error: 'invalid_duration', message: 'durationMs must be an integer from ' + LIMITS.MIN_DURATION_MS + ' to ' + LIMITS.MAX_DURATION_MS + '.' }
  }
  if (typeof body.clientRunId !== 'string' || !RUN_ID_RE.test(body.clientRunId)) {
    return { error: 'invalid_run_id', message: 'clientRunId must be 8–64 letters, digits, “_” or “-”.' }
  }
  if (body.score > body.collected * LIMITS.MAX_COMBO * LIMITS.POINT_VALUE) {
    return { error: 'implausible_score', message: 'Score cannot exceed collected × 500.' }
  }
  if (body.collected === 0 && body.score !== 0) {
    return { error: 'implausible_score', message: 'A run with no collected signals must score 0.' }
  }
  return {
    value: {
      callsign,
      score: body.score,
      collected: body.collected,
      durationMs: body.durationMs,
      clientRunId: body.clientRunId,
    },
  }
}

export function createApp(deps = {}) {
  const clock = typeof deps.now === 'function' ? deps.now : () => new Date()
  const nowDate = () => {
    const value = clock()
    return value instanceof Date ? value : new Date(value)
  }

  function dbOf(env) {
    return env && env.DB ? env.DB : null
  }

  async function rankOf(db, score) {
    const row = await db.prepare('SELECT COUNT(*) AS count FROM scores WHERE score > ?').bind(score).first()
    return Number(row && row.count ? row.count : 0) + 1
  }

  async function existingEntry(db, clientRunId) {
    const row = await db.prepare(
      'SELECT id, client_run_id, callsign, score, collected, duration_ms, created_at FROM scores WHERE client_run_id = ?'
    ).bind(clientRunId).first()
    return row || null
  }

  function sameSubmission(row, value) {
    return row.callsign === value.callsign
      && row.score === value.score
      && row.collected === value.collected
      && row.duration_ms === value.durationMs
  }

  async function handleHealth(env, request, cors) {
    const db = dbOf(env)
    if (!db) return failure(503, 'database_unavailable', 'The leaderboard database is not configured.', cors)
    try {
      await db.prepare('SELECT 1 AS ok').bind().first()
      return json(200, {
        ok: true,
        service: SERVICE_NAME,
        version: SERVICE_VERSION,
        database: 'ok',
        time: nowDate().toISOString(),
      }, cors)
    } catch (_error) {
      return failure(503, 'database_unavailable', 'The leaderboard database is not reachable.', cors)
    }
  }

  async function handleLeaderboard(env, request, url, cors) {
    const rawLimit = url.searchParams.get('limit')
    let limit = LIMITS.DEFAULT_LIMIT
    if (rawLimit !== null) {
      if (!/^[1-9][0-9]?$/.test(rawLimit)) {
        return failure(400, 'invalid_limit', 'limit must be an integer from 1 to ' + LIMITS.MAX_LIMIT + '.', cors)
      }
      limit = Number(rawLimit)
      if (limit < 1 || limit > LIMITS.MAX_LIMIT) {
        return failure(400, 'invalid_limit', 'limit must be an integer from 1 to ' + LIMITS.MAX_LIMIT + '.', cors)
      }
    }
    const db = dbOf(env)
    if (!db) return failure(503, 'database_unavailable', 'The leaderboard database is not configured.', cors)
    try {
      const result = await db.prepare(
        'SELECT id, callsign, score, collected, duration_ms, created_at FROM scores ORDER BY score DESC, created_at ASC LIMIT ?'
      ).bind(limit).all()
      const rows = Array.isArray(result && result.results) ? result.results : []
      return json(200, { ok: true, scores: rows.map(scoreView) }, cors)
    } catch (_error) {
      return failure(503, 'database_unavailable', 'The leaderboard database is not reachable.', cors)
    }
  }

  async function handleSubmit(env, request, cors) {
    const contentType = String(request.headers.get('content-type') || '').toLowerCase()
    if (!contentType.startsWith('application/json')) {
      return failure(415, 'unsupported_media_type', 'Send Content-Type: application/json.', cors)
    }
    const rawLength = Number(request.headers.get('content-length') || 0)
    if (Number.isFinite(rawLength) && rawLength > MAX_BODY) {
      return failure(413, 'payload_too_large', 'Request body must be at most ' + MAX_BODY + ' bytes.', cors)
    }
    let text
    try {
      text = await request.text()
    } catch (_error) {
      return failure(400, 'invalid_json', 'The request body could not be read.', cors)
    }
    if (new TextEncoder().encode(text).length > MAX_BODY) {
      return failure(413, 'payload_too_large', 'Request body must be at most ' + MAX_BODY + ' bytes.', cors)
    }
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch (_error) {
      return failure(400, 'invalid_json', 'The request body must be valid JSON.', cors)
    }
    const checked = validateSubmission(parsed)
    if (checked.error) return failure(400, checked.error, checked.message, cors)
    const value = checked.value
    const db = dbOf(env)
    if (!db) return failure(503, 'database_unavailable', 'The leaderboard database is not configured.', cors)

    try {
      /* Idempotent retries succeed even when the callsign is at its rate limit. */
      const existing = await existingEntry(db, value.clientRunId)
      if (existing) {
        if (!sameSubmission(existing, value)) {
          return failure(409, 'idempotency_conflict', 'clientRunId was already used for a different run.', cors)
        }
        return json(200, { ok: true, duplicate: true, entry: scoreView(existing), rank: await rankOf(db, existing.score) }, cors)
      }

      const now = nowDate()
      const cutoff = new Date(now.getTime() - LIMITS.RATE_WINDOW_MS).toISOString()
      const rateRow = await db.prepare(
        'SELECT COUNT(*) AS count FROM scores WHERE callsign = ? AND created_at > ?'
      ).bind(value.callsign, cutoff).first()
      if (Number(rateRow && rateRow.count ? rateRow.count : 0) >= LIMITS.RATE_MAX_PER_CALLSIGN) {
        return failure(429, 'rate_limited', 'This callsign has posted too many runs. Try again in a minute.', cors, { 'retry-after': '60' })
      }

      const id = 'sc_' + crypto.randomUUID().replace(/-/g, '')
      const createdAt = now.toISOString()
      const inserted = await db.prepare(
        'INSERT INTO scores (id, client_run_id, callsign, score, collected, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(client_run_id) DO NOTHING'
      ).bind(id, value.clientRunId, value.callsign, value.score, value.collected, value.durationMs, createdAt).run()
      const changes = Number(inserted && inserted.meta ? inserted.meta.changes : 0)

      if (changes !== 1) {
        /* A concurrent request inserted the same run id first. */
        const raced = await existingEntry(db, value.clientRunId)
        if (!raced) return failure(500, 'internal_error', 'The score could not be stored.', cors)
        if (!sameSubmission(raced, value)) {
          return failure(409, 'idempotency_conflict', 'clientRunId was already used for a different run.', cors)
        }
        return json(200, { ok: true, duplicate: true, entry: scoreView(raced), rank: await rankOf(db, raced.score) }, cors)
      }

      const entry = {
        id,
        callsign: value.callsign,
        score: value.score,
        collected: value.collected,
        duration_ms: value.durationMs,
        created_at: createdAt,
      }
      return json(201, { ok: true, duplicate: false, entry: scoreView(entry), rank: await rankOf(db, value.score) }, cors)
    } catch (_error) {
      return failure(503, 'database_unavailable', 'The leaderboard database is not reachable.', cors)
    }
  }

  async function handle(request, env) {
    const url = new URL(request.url)
    const cors = corsHeadersFor(env, request)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: responseHeaders(cors) })
    }
    const route = ROUTE_MANIFEST.find((entry) => entry.path === url.pathname)
    if (!route) return failure(404, 'not_found', 'No such route.', cors)
    if (route.method !== request.method) {
      return failure(405, 'method_not_allowed', 'Use ' + route.method + ' for ' + url.pathname + '.', cors, { allow: route.method })
    }
    try {
      if (url.pathname === '/api/health') return await handleHealth(env, request, cors)
      if (url.pathname === '/api/leaderboard') return await handleLeaderboard(env, request, url, cors)
      if (url.pathname === '/api/scores') return await handleSubmit(env, request, cors)
      return failure(404, 'not_found', 'No such route.', cors)
    } catch (_error) {
      return failure(500, 'internal_error', 'The request could not be completed.', cors)
    }
  }

  return { fetch: handle }
}

const defaultApp = createApp()

export default {
  async fetch(request, env, _ctx) {
    return defaultApp.fetch(request, env)
  },
}
