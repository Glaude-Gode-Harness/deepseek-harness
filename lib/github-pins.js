/**
 * Commit-pinned GitHub file pins for AI OS Containers and Super Containers.
 *
 * A pin is a GitHub "blob" permalink at an exact 40-hex commit SHA:
 *   https://github.com/<owner>/<repo>/blob/<commit>/<path>
 * Branch/tag refs are rejected: a pin must not drift.
 *
 * The verification gate asks GitHub whether each pinned file exists (or, for
 * `mustExist: false`, whether it is absent). Results are stored on the Container
 * record as `githubValidation`; the Host's Container guard refuses work until the
 * record and its Super Container parent are validated and fresh.
 *
 * This module is pure except for `verifyGithubPins`, which performs read-only
 * HEAD requests to raw.githubusercontent.com (no auth, no repository content
 * downloaded, no secrets). Network access is injectable for tests.
 */
import { createHash } from 'node:crypto'

export const GITHUB_PIN_SCHEMA = 'aios.github-pin/1'
export const GITHUB_PIN_MAX = 200
export const GITHUB_PIN_HTTP_TIMEOUT_MS = 20000
export const GITHUB_PIN_STATUSES = ['unverified', 'exists', 'missing', 'error']
export const GITHUB_VALIDATION_STATUSES = ['unverified', 'valid', 'invalid', 'stale']

const GITHUB_BLOB_URL = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100})\/blob\/([0-9a-f]{40})\/(.+)$/

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

function pinPath(rawPath) {
  let path = String(rawPath || '').split('#')[0].split('?')[0].trim()
  try { path = decodeURIComponent(path) } catch { /* keep literal */ }
  path = path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  if (!path || path.length > 500) throw new Error('GitHub pin path is empty or too long')
  const segments = path.split('/')
  if (segments.some(segment => segment === '' || segment === '.' || segment === '..')) {
    throw new Error('GitHub pin path contains an invalid segment')
  }
  return segments.join('/')
}

/** Parse a commit-pinned GitHub blob permalink. Returns null when not a valid pin URL. */
export function parseGithubPinUrl(value) {
  const raw = String(value == null ? '' : value).trim()
  const match = GITHUB_BLOB_URL.exec(raw)
  if (!match) return null
  let path
  try { path = pinPath(match[4]) } catch { return null }
  if (match[2].startsWith('.') || match[2] === '..') return null
  return {
    url: `https://github.com/${match[1]}/${match[2]}/blob/${match[3]}/${path}`,
    repo: `${match[1]}/${match[2]}`,
    commit: match[3],
    path,
  }
}

/** Normalize the GitHub pin input array (strings or objects). */
export function normalizeGithubPins(value) {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error('github must be an array of commit-pinned GitHub file URLs')
  if (value.length > GITHUB_PIN_MAX) throw new Error('too many GitHub pins')
  const out = []
  const seen = new Set()
  for (const entry of value) {
    const source = typeof entry === 'string' ? { url: entry } : entry
    if (!isPlainObject(source)) throw new Error('each GitHub pin must be a commit-pinned URL string or object')
    const parsed = parseGithubPinUrl(source.url)
    if (!parsed) throw new Error('GitHub pin URL must be a commit-pinned blob permalink: https://github.com/<owner>/<repo>/blob/<40-hex commit>/<path>')
    if (source.mustExist !== undefined && typeof source.mustExist !== 'boolean') throw new Error('github pin mustExist must be a boolean')
    let priority = null
    if (source.priority !== undefined && source.priority !== null) {
      if (!Number.isInteger(source.priority) || source.priority < 1 || source.priority > 99) throw new Error('github pin priority must be an integer 1-99')
      priority = source.priority
    }
    let label = null
    if (source.label !== undefined && source.label !== null) {
      label = String(source.label).trim().slice(0, 160)
      if (!label) label = null
    }
    if (seen.has(parsed.url)) continue
    seen.add(parsed.url)
    out.push({ schema: GITHUB_PIN_SCHEMA, url: parsed.url, repo: parsed.repo, commit: parsed.commit, path: parsed.path, mustExist: source.mustExist !== false, priority, label })
  }
  return out
}

/** Stable digest of the pin inputs; validation is stale when pins change. */
export function computeGithubPinsDigest(pins) {
  const canonical = normalizeGithubPins(pins).map(pin => ({
    url: pin.url, mustExist: pin.mustExist, priority: pin.priority, label: pin.label,
  }))
  return sha256(JSON.stringify(canonical))
}

export function resetGithubValidation() {
  return { status: 'unverified', checkedAt: null, checkedBy: null, pinsDigest: null, results: [] }
}

function normalizeResult(value) {
  if (!isPlainObject(value)) return null
  const url = typeof value.url === 'string' ? value.url : ''
  if (!url) return null
  const status = GITHUB_PIN_STATUSES.includes(value.status) ? value.status : 'unverified'
  const exists = typeof value.exists === 'boolean' ? value.exists : (status === 'exists' ? true : status === 'missing' ? false : null)
  return {
    url,
    expected: value.expected === 'absent' ? 'absent' : 'exists',
    exists,
    status,
    httpStatus: Number.isInteger(value.httpStatus) ? value.httpStatus : null,
    checkedAt: typeof value.checkedAt === 'string' && value.checkedAt ? value.checkedAt : null,
    error: typeof value.error === 'string' && value.error ? value.error.slice(0, 500) : null,
  }
}

function resultMatchesExpected(result, pin) {
  if (!result || result.status === 'unverified' || result.status === 'error') return false
  return pin.mustExist ? result.exists === true : result.exists === false
}

/** Normalize stored validation and recompute its status against the current pins. */
export function normalizeGithubValidation(value, pins) {
  const normalizedPins = normalizeGithubPins(pins)
  const source = isPlainObject(value) ? value : {}
  const expectedDigest = computeGithubPinsDigest(normalizedPins)
  const providedDigest = typeof source.pinsDigest === 'string' && source.pinsDigest ? source.pinsDigest : null
  const results = Array.isArray(source.results) ? source.results.map(normalizeResult).filter(Boolean).slice(0, GITHUB_PIN_MAX) : []
  const checkedAt = typeof source.checkedAt === 'string' && source.checkedAt ? source.checkedAt : null
  const checkedBy = typeof source.checkedBy === 'string' && source.checkedBy ? source.checkedBy.slice(0, 120) : null
  let status = 'unverified'
  if (providedDigest && providedDigest !== expectedDigest) status = 'stale'
  else if (results.length > 0) {
    const byUrl = new Map(results.map(result => [result.url, result]))
    const allMatched = normalizedPins.length > 0 && normalizedPins.every(pin => {
      const result = byUrl.get(pin.url)
      if (!result) return false
      if (result.expected !== (pin.mustExist ? 'exists' : 'absent')) return false
      return resultMatchesExpected(result, pin)
    })
    status = allMatched ? 'valid' : 'invalid'
  } else if (source.status === 'stale') status = 'stale'
  else if (source.status === 'valid' || source.status === 'invalid') status = 'invalid'
  return { status: GITHUB_VALIDATION_STATUSES.includes(status) ? status : 'invalid', checkedAt, checkedBy, pinsDigest: providedDigest, results }
}

/** Whether the container's own GitHub pin gate passes. */
export function evaluateGithubPinGate(container) {
  const pins = Array.isArray(container && container.github) ? container.github : []
  const validation = container && container.githubValidation
  if (pins.length === 0) return { ok: false, status: 'missing', pins: 0, reason: 'Container "' + (container && container.name || '') + '" has no commit-pinned GitHub files.' }
  const expectedDigest = computeGithubPinsDigest(pins)
  if (!validation || validation.status === 'unverified') {
    return { ok: false, status: 'unverified', pins: pins.length, reason: 'Container "' + (container && container.name || '') + '" GitHub pins have not been verified.' }
  }
  if (validation.pinsDigest !== expectedDigest || validation.status === 'stale') {
    return { ok: false, status: 'stale', pins: pins.length, reason: 'Container "' + (container && container.name || '') + '" GitHub pin validation is stale; the pin list changed after verification.' }
  }
  if (validation.status !== 'valid') {
    return { ok: false, status: validation.status || 'unverified', pins: pins.length, reason: 'Container "' + (container && container.name || '') + '" GitHub pins are ' + (validation.status || 'unverified') + '; every pinned file must be verified first.' }
  }
  return { ok: true, status: 'valid', pins: pins.length }
}

function rawUrlForPin(pin) {
  const encoded = pin.path.split('/').map(encodeURIComponent).join('/')
  return `https://raw.githubusercontent.com/${pin.repo}/${pin.commit}/${encoded}`
}

/**
 * Verify every pin with read-only HEAD requests to raw.githubusercontent.com.
 * `mustExist: true` passes on 200/206; `mustExist: false` passes on 404/410.
 * Network/other HTTP failures produce status 'error' and an invalid validation.
 */
export async function verifyGithubPins(pins, options = {}) {
  const normalized = normalizeGithubPins(pins)
  const fetcher = options.fetcher || globalThis.fetch
  const checkedAt = options.now || new Date().toISOString()
  const checkedBy = typeof options.checkedBy === 'string' && options.checkedBy ? options.checkedBy.slice(0, 120) : null
  if (typeof fetcher !== 'function') throw new Error('GitHub pin verification requires fetch')
  if (normalized.length === 0) {
    return { status: 'invalid', checkedAt, checkedBy, pinsDigest: computeGithubPinsDigest(normalized), results: [] }
  }
  const results = await Promise.all(normalized.map(async (pin) => {
    const expected = pin.mustExist ? 'exists' : 'absent'
    try {
      const response = await fetcher(rawUrlForPin(pin), {
        method: 'HEAD',
        redirect: 'follow',
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(options.timeoutMs || GITHUB_PIN_HTTP_TIMEOUT_MS) : undefined,
      })
      const status = Number(response && response.status) || 0
      const exists = status === 200 || status === 206
      const missing = status === 404 || status === 410
      if (exists || missing) {
        const pass = pin.mustExist ? exists : missing
        return {
          url: pin.url, expected, exists, status: exists ? 'exists' : (missing ? 'missing' : 'error'),
          httpStatus: status, checkedAt, error: pass ? null : (pin.mustExist ? 'Pinned file was not found at the pinned commit.' : 'Pin expected the path to be absent, but it exists at the pinned commit.'),
        }
      }
      return { url: pin.url, expected, exists: null, status: 'error', httpStatus: status, checkedAt, error: 'Unexpected HTTP ' + (status || 'error') + ' from raw.githubusercontent.com' }
    } catch (error) {
      return { url: pin.url, expected, exists: null, status: 'error', httpStatus: null, checkedAt, error: (error instanceof Error ? error.message : String(error)).slice(0, 500) }
    }
  }))
  const validation = normalizeGithubValidation({ checkedAt, checkedBy, pinsDigest: computeGithubPinsDigest(normalized), results }, normalized)
  return validation
}
