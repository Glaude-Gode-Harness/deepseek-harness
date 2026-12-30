/**
 * AI OS Companion bridge.
 *
 * A loopback-only, token-authenticated relay between the DSH coding agent and
 * the "AI OS Companion" Chrome side panel. The extension posts observations of
 * the visible Cloudflare Ask AI chat, polls for messages queued by the agent,
 * asks the user to confirm (or auto-sends when the user enables it), injects
 * the message into the existing tab, and reports delivery. The bridge embeds no
 * page and holds no upstream credentials; it only queues messages for the extension.
 * Its local bridge token comes from the AIOS_BRIDGE_TOKEN credential reference when
 * set, otherwise from a token file outside the repository (DSH storage by default).
 */
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createTwilioVerificationClient } from '../lib/verification.js'
import { normalizeUsPhone } from '../lib/profiles.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const WORKSPACE = resolve(HERE, '..')
const EXTENSION_DIR = join(WORKSPACE, 'extensions', 'aios-companion')
// Static unpacked-extension source files. config.js is never copied from the repository;
// it is generated only in the staging directory outside the workspace.
export const EXTENSION_SOURCE_FILES = Object.freeze([
  'background.js',
  'content.js',
  'manifest.json',
  'sidepanel.html',
  'sidepanel.js',
  'README.md',
])
// The unpacked extension (including its generated config.js with the local bridge token) is
// staged outside the repository: DSH storage by default. No token-bearing file is ever
// written into the workspace tree.
const DEFAULT_STAGING_DIR = join(homedir(), '.dsh', 'storages', 'aios_companion_extension')
// The bridge token file must live outside the repository: DSH storage by default.
const DEFAULT_TOKEN_PATH = join(homedir(), '.dsh', 'storages', 'aios_companion_bridge.token')
export const DEFAULT_BRIDGE_PORT = 47821
export const BRIDGE_HOST = '127.0.0.1'
const MAX_BODY_BYTES = 128 * 1024
const MAX_PANEL_TEXT = 12000
const MAX_MESSAGE_TEXT = 4000
const MAX_OUTBOX_ITEMS = 200
const DEFAULT_UNLOCK_TTL_MS = 15 * 60 * 1000
const DEFAULT_PRESENCE_TIMEOUT_MS = 60 * 1000
const UNLOCK_START_LIMIT = 3
const UNLOCK_START_WINDOW_MS = 15 * 60 * 1000
const UNLOCK_MAX_ATTEMPTS = 5

/** Resolve the owner phone the OTP gate uses. An env override wins; otherwise
 * the active local profile's verified phone is the owner for this sidecar. */
export function ownerPhoneFromEnvironmentOrProfile() {
  const override = String(process.env.AIOS_COMPANION_OWNER_PHONE || '').trim()
  if (override) {
    const parsed = normalizeUsPhone(override)
    return parsed.ok
      ? { ok: true, phone: parsed.e164, formatted: parsed.formatted, source: 'environment' }
      : { ok: false, error: 'AIOS_COMPANION_OWNER_PHONE is not a valid U.S. phone number.' }
  }
  const storePath = process.env.AIOS_PROFILES_PATH || join(homedir(), '.dsh', 'storages', 'aios_profiles.json')
  try {
    const raw = JSON.parse(readFileSync(storePath, 'utf8'))
    const doc = raw && raw.global ? raw.global : raw
    const account = (doc && Array.isArray(doc.accounts) ? doc.accounts : []).find((entry) => entry && entry.id === doc.activeAccountId)
    if (!account || !account.phone) return { ok: false, error: 'No active owner profile phone is available for the sidecar OTP.' }
    const parsed = normalizeUsPhone(account.phone)
    if (!parsed.ok) return { ok: false, error: 'The active owner profile phone is not a valid U.S. phone number.' }
    return {
      ok: true, phone: parsed.e164, formatted: parsed.formatted, source: 'profile',
      name: [account.firstName, account.lastName].filter(Boolean).join(' ') || account.email || '',
    }
  } catch (error) {
    return { ok: false, error: 'Could not read the active owner profile phone.' }
  }
}

/** True when `candidate` resolves to a path inside this repository workspace. */
function isInsideWorkspace(candidate) {
  const fromWorkspace = relative(WORKSPACE, resolve(candidate))
  return fromWorkspace === '' || (!fromWorkspace.startsWith('..') && !isAbsolute(fromWorkspace))
}

/** Resolve `candidate` and refuse it when it lands inside the repository workspace. */
function assertOutsideWorkspace(candidate, label) {
  const target = resolve(candidate)
  if (isInsideWorkspace(target)) {
    throw new Error(label + ' must live outside the repository; refusing to write a token-bearing file inside the workspace tree.')
  }
  return target
}

/**
 * Resolve the directory where the unpacked extension copy is staged. Defaults to DSH
 * storage outside the repository; AIOS_COMPANION_STAGING_DIR may override it, but a path
 * inside the repository is refused.
 */
export function resolveStagingDir() {
  const override = String(process.env.AIOS_COMPANION_STAGING_DIR || '').trim()
  return assertOutsideWorkspace(override || DEFAULT_STAGING_DIR, 'The companion extension staging directory')
}

/**
 * Resolve the token file used when AIOS_BRIDGE_TOKEN is not supplied: DSH storage
 * outside the repository by default, or AIOS_COMPANION_TOKEN_PATH. A path inside the
 * repository is refused so a token file cannot be reintroduced into the workspace tree.
 */
export function resolveTokenPath() {
  const override = String(process.env.AIOS_COMPANION_TOKEN_PATH || '').trim()
  const tokenPath = override ? resolve(override) : DEFAULT_TOKEN_PATH
  if (isInsideWorkspace(tokenPath)) {
    throw new Error('The companion bridge token file must live outside the repository; set AIOS_BRIDGE_TOKEN or point AIOS_COMPANION_TOKEN_PATH at a DSH storage path.')
  }
  return tokenPath
}

/**
 * Load the persistent local token, creating one on first run outside the repository.
 * AIOS_BRIDGE_TOKEN (owner vault / host wrapper credential ref) wins when set: it is
 * returned without creating or writing any token file. An explicit tokenPath still
 * works for callers/tests; it may never point inside the workspace tree.
 */
export function loadOrCreateToken(tokenPath) {
  const fromEnv = String(process.env.AIOS_BRIDGE_TOKEN || '').trim()
  if (fromEnv) return fromEnv
  const targetPath = resolve(tokenPath === undefined ? resolveTokenPath() : tokenPath)
  if (isInsideWorkspace(targetPath)) {
    throw new Error('The companion bridge token file must live outside the repository; refusing to read or write a token inside the workspace tree.')
  }
  try {
    if (existsSync(targetPath)) {
      const existing = readFileSync(targetPath, 'utf8').trim()
      if (existing.length >= 32) return existing
    }
  } catch (error) { /* fall through to creating a token */ }
  const token = randomBytes(24).toString('hex')
  try {
    mkdirSync(dirname(targetPath), { recursive: true })
    writeFileSync(targetPath, token + '\n', { encoding: 'utf8' })
  } catch (error) { /* still usable in memory for this run */ }
  return token
}

/**
 * Write the generated extension config (bridge URL + local token). The target must resolve
 * outside the repository; a path inside the workspace is refused so config.js can never be
 * reintroduced into the repository tree.
 */
function writeExtensionConfig(configPath, url, token) {
  const targetPath = assertOutsideWorkspace(configPath, 'The generated extension config')
  mkdirSync(dirname(targetPath), { recursive: true })
  const body = [
    '// Generated locally by sidecar/bridge.mjs. Local development only; contains the bridge token.',
    'globalThis.AIOS_COMPANION_CONFIG = ' + JSON.stringify({ bridgeUrl: url, token }) + ';',
    '',
  ].join('\n')
  writeFileSync(targetPath, body, { encoding: 'utf8' })
  return targetPath
}

/**
 * Stage an unpacked copy of the extension outside the repository: copy the static extension
 * source files, then write config.js (bridge URL + token) into the staging directory. The
 * repository extension folder is never written to, and any in-tree config.js is never copied.
 */
export function stageExtension(stagingDir, url, token, options = {}) {
  const targetDir = assertOutsideWorkspace(stagingDir, 'The companion extension staging directory')
  const sourceDir = resolve(options.sourceDir || EXTENSION_DIR)
  mkdirSync(targetDir, { recursive: true })
  for (const name of EXTENSION_SOURCE_FILES) {
    copyFileSync(join(sourceDir, name), join(targetDir, name))
  }
  const configPath = writeExtensionConfig(join(targetDir, 'config.js'), url, token)
  return { stagingDir: targetDir, configPath }
}

function normalizePanelRect(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const keys = ['left', 'top', 'right', 'bottom', 'width', 'height']
  const out = {}
  for (const key of keys) {
    const number = Number(value[key])
    out[key] = Number.isFinite(number) ? Math.round(number) : 0
  }
  return out
}

function normalizeViewport(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const w = Number(value.w)
  const h = Number(value.h)
  if (!Number.isFinite(w) || !Number.isFinite(h)) return null
  return { w: Math.round(w), h: Math.round(h) }
}

function normalizeButton(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return {
    label: String(value.label === undefined || value.label === null ? '' : value.label).slice(0, 120),
    title: String(value.title === undefined || value.title === null ? '' : value.title).slice(0, 120),
    text: String(value.text === undefined || value.text === null ? '' : value.text).slice(0, 80),
    disabled: value.disabled === true,
    left: Number.isFinite(Number(value.left)) ? Math.round(Number(value.left)) : 0,
    top: Number.isFinite(Number(value.top)) ? Math.round(Number(value.top)) : 0,
    width: Number.isFinite(Number(value.width)) ? Math.round(Number(value.width)) : 0,
    height: Number.isFinite(Number(value.height)) ? Math.round(Number(value.height)) : 0,
  }
}

function authorized(request, token) {
  const supplied = request.headers['x-aios-companion-token'] || request.headers.authorization || ''
  let value = ''
  if (typeof supplied === 'string') {
    value = supplied.startsWith('Bearer ') ? supplied.slice(7).trim() : supplied.trim()
  }
  if (!value) return false
  const a = Buffer.from(value)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-aios-companion-token, authorization',
  })
  response.end(body)
}

function readBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let size = 0
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        rejectBody(Object.assign(new Error('Body is too large.'), { status: 413 }))
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      if (chunks.length === 0) { resolveBody({}); return }
      try { resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch (error) {
        rejectBody(Object.assign(new Error('Invalid JSON body.'), { status: 400 }))
      }
    })
    request.on('error', (error) => rejectBody(error))
  })
}

/**
 * Start the bridge server.
 * @param {{ port?: number, token: string, configPath?: string|null, stagingDir?: string|null, log?: (line: string) => void }} options
 *   `stagingDir` stages an unpacked extension copy (static files + config.js) outside the
 *   repository. `configPath` writes only config.js at an explicit outside-repo path for
 *   callers/tests. Both refuse any path inside the repository workspace.
 */
export async function createBridgeServer(options = {}) {
  const token = String(options.token || '')
  if (token.length < 16) throw new Error('A local bridge token of at least 16 characters is required.')
  if (options.configPath && options.stagingDir) {
    throw new Error('Pass either configPath or stagingDir, not both.')
  }
  const configTarget = options.configPath
    ? assertOutsideWorkspace(String(options.configPath), 'The generated extension config')
    : null
  const stagingTarget = options.stagingDir
    ? assertOutsideWorkspace(String(options.stagingDir), 'The companion extension staging directory')
    : null
  const log = typeof options.log === 'function' ? options.log : () => {}
  const verifier = options.verifier || createTwilioVerificationClient()
  const resolveOwner = typeof options.resolveOwner === 'function' ? options.resolveOwner : ownerPhoneFromEnvironmentOrProfile
  const unlockTtlMs = Number.isFinite(Number(options.unlockTtlMs)) && Number(options.unlockTtlMs) > 0
    ? Number(options.unlockTtlMs) : DEFAULT_UNLOCK_TTL_MS
  const presenceTimeoutMs = options.presenceTimeoutMs === undefined ? DEFAULT_PRESENCE_TIMEOUT_MS : Number(options.presenceTimeoutMs)
  const security = { unlockedUntil: 0, lastSidePanelAt: 0, challenge: null, starts: [], lockedReason: '' }
  let ownerCache = { at: 0, value: null }
  const currentOwner = () => {
    if (!ownerCache.value || Date.now() - ownerCache.at > 5000) ownerCache = { at: Date.now(), value: resolveOwner() }
    return ownerCache.value
  }
  const unlocked = () => security.unlockedUntil > Date.now()
  const lockNow = (reason) => {
    security.unlockedUntil = 0
    security.challenge = null
    security.lockedReason = reason || ''
  }
  const state = {
    panel: { text: '', url: '', title: '', at: 0, hasInput: false, inputTag: '', inputPh: '', panelRect: null, viewport: null, error: '', buttons: [] },
    lastObservationAt: 0,
    outbox: [],
    seq: 0,
  }

  const server = http.createServer(async (request, response) => {
    try {
      const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
      if (method === 'OPTIONS') {
        response.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type, x-aios-companion-token, authorization',
          'access-control-max-age': '600',
        })
        response.end()
        return
      }
      const url = new URL(request.url || '/', 'http://127.0.0.1')
      const pathname = url.pathname
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(response, 200, { ok: true, name: 'aios-companion-bridge' })
        return
      }
      if (!pathname.startsWith('/api/')) {
        sendJson(response, 404, { ok: false, error: 'Not found.' })
        return
      }
      if (!authorized(request, token)) {
        sendJson(response, 401, { ok: false, error: 'Unauthorized.' })
        return
      }
      if (request.headers['x-aios-companion-client'] === 'sidepanel') security.lastSidePanelAt = Date.now()
      if (method === 'GET' && pathname === '/api/state') {
        const now = Date.now()
        const owner = currentOwner()
        if (!unlocked()) {
          sendJson(response, 200, {
            ok: true, bridge: 'aios-companion', now, locked: true, unlockRequired: true,
            owner: owner && owner.ok ? { formatted: owner.formatted, name: owner.name || '', source: owner.source || '' } : null,
            ownerError: owner && !owner.ok ? owner.error : '',
            lockedReason: security.lockedReason, unlockedUntil: 0,
            attached: false, lastObservationAt: state.lastObservationAt,
            panel: null, pending: 0, outbox: [],
          })
          return
        }
        sendJson(response, 200, {
          ok: true,
          locked: false,
          bridge: 'aios-companion',
          now,
          unlockedUntil: security.unlockedUntil,
          owner: owner && owner.ok ? { formatted: owner.formatted, name: owner.name || '', source: owner.source || '' } : null,
          attached: state.lastObservationAt > 0 && now - state.lastObservationAt < 15000,
          lastObservationAt: state.lastObservationAt,
          panel: state.panel,
          pending: state.outbox.filter((item) => item.status === 'pending').length,
          outbox: state.outbox.slice(-50),
        })
        return
      }
      if (method === 'POST' && pathname === '/api/unlock/start') {
        if (unlocked()) {
          sendJson(response, 200, { ok: true, alreadyUnlocked: true, unlockedUntil: security.unlockedUntil })
          return
        }
        const owner = currentOwner()
        if (!owner || owner.ok !== true) {
          sendJson(response, 400, { ok: false, error: owner && owner.error ? owner.error : 'No active owner profile phone is available for the sidecar OTP.' })
          return
        }
        const now = Date.now()
        security.starts = security.starts.filter((at) => now - at < UNLOCK_START_WINDOW_MS)
        if (security.starts.length >= UNLOCK_START_LIMIT) {
          sendJson(response, 429, { ok: false, error: 'Too many codes requested. Please wait a few minutes.' })
          return
        }
        let started
        try { started = await verifier.start(owner.phone) } catch (error) {
          started = { ok: false, status: 0, error: 'The verification service is unreachable. Check your connection and try again.' }
        }
        if (!started || started.ok !== true) {
          const upstream = started && Number.isInteger(started.status) ? started.status : 0
          const status = upstream === 429 ? 429 : upstream === 503 ? 503 : upstream === 400 ? 400 : 502
          sendJson(response, status, { ok: false, error: started && started.error ? started.error : 'The verification service could not send a code. Please try again.' })
          return
        }
        const expiresInSeconds = Number.isFinite(Number(started.expiresInSeconds)) && Number(started.expiresInSeconds) > 0
          ? Math.min(Number(started.expiresInSeconds), 3600) : 600
        security.starts.push(now)
        security.challenge = { phone: owner.phone, expiresAt: now + expiresInSeconds * 1000, attempts: 0 }
        security.lockedReason = ''
        log('[aios-companion] owner OTP requested for sidecar unlock')
        sendJson(response, 200, { ok: true, phoneFormatted: owner.formatted, name: owner.name || '', expiresInSeconds })
        return
      }
      if (method === 'POST' && pathname === '/api/unlock/verify') {
        const body = await readBody(request)
        const code = String(body && body.code !== undefined && body.code !== null ? body.code : '').trim()
        const challenge = security.challenge
        if (!challenge || challenge.expiresAt <= Date.now()) {
          security.challenge = null
          sendJson(response, 400, { ok: false, error: 'That verification code has expired. Send a new code.' })
          return
        }
        if (challenge.attempts >= UNLOCK_MAX_ATTEMPTS) {
          security.challenge = null
          sendJson(response, 429, { ok: false, error: 'Too many attempts. Send a new code.' })
          return
        }
        if (!/^\d{6}$/.test(code)) {
          challenge.attempts += 1
          if (challenge.attempts >= UNLOCK_MAX_ATTEMPTS) security.challenge = null
          sendJson(response, 400, { ok: false, error: 'Enter the 6-digit verification code.' })
          return
        }
        let checked
        try { checked = await verifier.check(challenge.phone, code) } catch (error) {
          checked = { ok: false, status: 0, error: 'The verification service is unreachable. Check your connection and try again.' }
        }
        if (!checked || checked.ok !== true) {
          challenge.attempts += 1
          if (challenge.attempts >= UNLOCK_MAX_ATTEMPTS) security.challenge = null
          sendJson(response, checked && checked.status === 429 ? 429 : 400, {
            ok: false, error: checked && checked.error ? checked.error : 'That verification code is not correct.',
          })
          return
        }
        const owner = currentOwner()
        security.unlockedUntil = Date.now() + unlockTtlMs
        security.lastSidePanelAt = Date.now()
        security.challenge = null
        security.lockedReason = ''
        log('[aios-companion] owner OTP verified; sidecar unlocked')
        sendJson(response, 200, {
          ok: true, unlockedUntil: security.unlockedUntil, unlockTtlMs,
          ownerPhoneFormatted: owner && owner.ok ? owner.formatted : '',
        })
        return
      }
      if (method === 'POST' && pathname === '/api/lock') {
        lockNow('Locked by owner.')
        log('[aios-companion] locked by owner')
        sendJson(response, 200, { ok: true, locked: true })
        return
      }
      if (!unlocked()) {
        sendJson(response, 423, { ok: false, locked: true, error: 'Owner OTP is required to use the sidecar.' })
        return
      }
      if (method === 'POST' && pathname === '/api/observe') {
        const body = await readBody(request)
        if (!body || typeof body !== 'object' || Array.isArray(body)) { sendJson(response, 400, { ok: false, error: 'A JSON object body is required.' }); return }
        let host = ''
        try { host = new URL(String(body.url || '')).hostname.toLowerCase() } catch (error) { host = '' }
        if (host !== 'dash.cloudflare.com') {
          sendJson(response, 400, { ok: false, error: 'Only dash.cloudflare.com observations are accepted.' })
          return
        }
        let panelText = String(body.panelText === undefined || body.panelText === null ? '' : body.panelText)
        if (panelText.length > MAX_PANEL_TEXT) panelText = panelText.slice(-MAX_PANEL_TEXT)
        state.panel = {
          text: panelText,
          url: String(body.url || '').slice(0, 2000),
          title: String(body.title || '').slice(0, 300),
          at: Date.now(),
          hasInput: body.hasInput === true,
          inputTag: String(body.inputTag || '').slice(0, 40),
          inputPh: String(body.inputPh || '').slice(0, 160),
          panelRect: normalizePanelRect(body.panelRect),
          viewport: normalizeViewport(body.viewport),
          error: String(body.error || '').slice(0, 500),
          buttons: Array.isArray(body.buttons) ? body.buttons.map(normalizeButton).filter(Boolean).slice(0, 25) : [],
        }
        state.lastObservationAt = Date.now()
        sendJson(response, 200, { ok: true, at: state.lastObservationAt })
        return
      }
      if (method === 'POST' && pathname === '/api/send') {
        const body = await readBody(request)
        const text = String(body && body.text !== undefined && body.text !== null ? body.text : '').trim()
        if (!text) { sendJson(response, 400, { ok: false, error: 'Message text is required.' }); return }
        if (text.length > MAX_MESSAGE_TEXT) { sendJson(response, 400, { ok: false, error: 'Message text is too long.' }); return }
        state.seq += 1
        const item = {
          id: 'm' + state.seq + '-' + Date.now().toString(36),
          text,
          at: Date.now(),
          status: 'pending',
          result: null,
        }
        state.outbox.push(item)
        while (state.outbox.length > MAX_OUTBOX_ITEMS) {
          const dropIndex = state.outbox.findIndex((entry) => entry.status !== 'pending')
          if (dropIndex < 0) break
          state.outbox.splice(dropIndex, 1)
        }
        log('[aios-companion] queued ' + item.id + ' (' + text.length + ' chars)')
        sendJson(response, 200, { ok: true, item })
        return
      }
      if (method === 'POST' && pathname === '/api/delivered') {
        const body = await readBody(request)
        const id = String(body && body.id !== undefined && body.id !== null ? body.id : '').trim()
        const item = state.outbox.find((entry) => entry.id === id)
        if (!item) { sendJson(response, 404, { ok: false, error: 'Queued message not found.' }); return }
        const ok = body.ok === true
        item.status = ok ? 'delivered' : 'failed'
        item.result = {
          at: Date.now(),
          ok,
          error: String(body.error === undefined || body.error === null ? '' : body.error).slice(0, 500),
          via: String(body.via === undefined || body.via === null ? '' : body.via).slice(0, 40),
        }
        log('[aios-companion] delivered ' + id + ' ' + (ok ? 'ok' : 'FAILED'))
        sendJson(response, 200, { ok: true, item })
        return
      }
      sendJson(response, 404, { ok: false, error: 'Not found.' })
    } catch (error) {
      sendJson(response, error && error.status ? error.status : 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  })

  const requestedPort = options.port === undefined ? DEFAULT_BRIDGE_PORT : Number(options.port)
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen)
    server.listen(requestedPort, BRIDGE_HOST, resolveListen)
  })
  const address = server.address()
  const port = address && typeof address === 'object' ? address.port : requestedPort
  const url = 'http://' + BRIDGE_HOST + ':' + port
  let staged = null
  if (stagingTarget) {
    staged = stageExtension(stagingTarget, url, token)
  } else if (configTarget) {
    writeExtensionConfig(configTarget, url, token)
  }
  const lockTimer = setInterval(() => {
    if (!security.unlockedUntil) return
    const expired = Date.now() >= security.unlockedUntil
    const absent = presenceTimeoutMs > 0 && security.lastSidePanelAt > 0 && Date.now() - security.lastSidePanelAt > presenceTimeoutMs
    if (!expired && !absent) return
    const reason = expired ? 'The owner OTP session expired.' : 'The side panel closed; owner OTP is required to unlock again.'
    lockNow(reason)
    log('[aios-companion] locked (' + reason + ')')
  }, 2000)
  if (typeof lockTimer.unref === 'function') lockTimer.unref()
  return {
    server, port, url, token, state, security,
    stagingDir: staged ? staged.stagingDir : null,
    configPath: staged ? staged.configPath : configTarget,
    close: () => new Promise((resolveClose) => {
      clearInterval(lockTimer)
      try { server.close(() => resolveClose()) } catch (error) { resolveClose() }
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections()
    }),
  }
}

async function main() {
  const port = process.env.AIOS_COMPANION_PORT ? Number(process.env.AIOS_COMPANION_PORT) : DEFAULT_BRIDGE_PORT
  const token = loadOrCreateToken()
  const stagingDir = resolveStagingDir()
  const bridge = await createBridgeServer({
    port, token, stagingDir,
    log: (line) => console.log(line),
  })
  console.log('[aios-companion] bridge listening on ' + bridge.url)
  console.log('[aios-companion] unpacked extension staged outside the repository at ' + bridge.stagingDir)
  console.log('[aios-companion] load the extension in Chrome from that staging folder; its generated config.js holds the bridge token there, never inside the repo (token not printed)')
  console.log('[aios-companion] sidecar requires an owner OTP in the side panel before use')
  const stop = () => { void bridge.close().then(() => process.exit(0)) }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error('[aios-companion] bridge failed: ' + (error instanceof Error ? error.message : String(error))); process.exitCode = 1 })
}
