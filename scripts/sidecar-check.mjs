import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createBridgeServer, ownerPhoneFromEnvironmentOrProfile, resolveStagingDir, stageExtension } from '../sidecar/bridge.mjs'

const token = 'test-token-0123456789abcdef'
const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const inRepoConfigPath = path.join(workspaceRoot, 'extensions', 'aios-companion', 'config.js')
const stagingDir = path.join(os.tmpdir(), 'aios-sidecar-test-staging-' + process.pid)
const configPath = path.join(os.tmpdir(), 'aios-sidecar-test-config-' + process.pid + '.js')
const profilePath = path.join(os.tmpdir(), 'aios-sidecar-test-profiles-' + process.pid + '.json')
let starts = 0
let expectedCode = ''
const fakeVerifier = {
  configured: true,
  provider: 'twilio-verify',
  async start(phone) {
    assert.equal(phone, '+14155550123')
    starts += 1
    expectedCode = '123456'
    return { ok: true, expiresInSeconds: 600 }
  },
  async check(phone, code) {
    return phone === '+14155550123' && code === expectedCode
      ? { ok: true }
      : { ok: false, status: 400, error: 'That verification code is not correct.' }
  },
}
const resolveOwner = () => ({ ok: true, phone: '+14155550123', formatted: '(415) 555-0123', name: 'Test Owner', source: 'test' })

function isInsideWorkspace(candidate) {
  const fromWorkspace = path.relative(workspaceRoot, path.resolve(candidate))
  return fromWorkspace === '' || (!fromWorkspace.startsWith('..') && !path.isAbsolute(fromWorkspace))
}

function makeRequest(baseUrl) {
  return async (pathname, options = {}) => {
    const headers = { accept: 'application/json' }
    if (options.auth !== false) headers['x-aios-companion-token'] = token
    if (options.sidepanel) headers['x-aios-companion-client'] = 'sidepanel'
    if (options.body !== undefined) headers['content-type'] = 'application/json'
    const response = await fetch(baseUrl + pathname, {
      method: options.method || 'GET', headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
    const payload = await response.json().catch(() => null)
    return { status: response.status, payload }
  }
}

// Owner phone resolution from the active local profile (no env override).
const previousProfilePath = process.env.AIOS_PROFILES_PATH
const previousOwnerPhone = process.env.AIOS_COMPANION_OWNER_PHONE
delete process.env.AIOS_COMPANION_OWNER_PHONE
fs.writeFileSync(profilePath, JSON.stringify({
  global: {
    activeAccountId: 'usr_test1234',
    accounts: [{ id: 'usr_test1234', phone: '+14155550123', firstName: 'Test', lastName: 'Owner' }],
  },
}))
process.env.AIOS_PROFILES_PATH = profilePath
const resolvedOwner = ownerPhoneFromEnvironmentOrProfile()
assert.equal(resolvedOwner.ok, true)
assert.equal(resolvedOwner.phone, '+14155550123')
assert.equal(resolvedOwner.formatted, '(415) 555-0123')
assert.equal(resolvedOwner.name, 'Test Owner')
if (previousProfilePath === undefined) delete process.env.AIOS_PROFILES_PATH
else process.env.AIOS_PROFILES_PATH = previousProfilePath
if (previousOwnerPhone !== undefined) process.env.AIOS_COMPANION_OWNER_PHONE = previousOwnerPhone
fs.rmSync(profilePath, { force: true })

// The unpacked-extension staging directory defaults outside the repository and may never be
// pointed inside it.
const previousStagingDir = process.env.AIOS_COMPANION_STAGING_DIR
delete process.env.AIOS_COMPANION_STAGING_DIR
const defaultStagingDir = resolveStagingDir()
assert.equal(isInsideWorkspace(defaultStagingDir), false, 'default staging directory must be outside the repository')
assert.equal(defaultStagingDir, path.join(os.homedir(), '.dsh', 'storages', 'aios_companion_extension'))
process.env.AIOS_COMPANION_STAGING_DIR = path.join(workspaceRoot, 'extensions', 'aios-companion', 'staging')
assert.throws(() => resolveStagingDir(), /outside the repository/, 'a staging directory inside the repository must be refused')
if (previousStagingDir === undefined) delete process.env.AIOS_COMPANION_STAGING_DIR
else process.env.AIOS_COMPANION_STAGING_DIR = previousStagingDir

// An in-repository configPath or staging directory is refused before the bridge listens and
// no token-bearing file is created in the workspace.
await assert.rejects(
  () => createBridgeServer({ port: 0, token, configPath: inRepoConfigPath, verifier: fakeVerifier, resolveOwner, presenceTimeoutMs: 0, log: () => {} }),
  /outside the repository/,
  'an in-repository configPath must be refused',
)
await assert.rejects(
  () => createBridgeServer({ port: 0, token, stagingDir: path.join(workspaceRoot, 'extensions', 'aios-companion'), verifier: fakeVerifier, resolveOwner, presenceTimeoutMs: 0, log: () => {} }),
  /outside the repository/,
  'an in-repository staging directory must be refused',
)
assert.throws(
  () => stageExtension(path.join(workspaceRoot, 'extensions', 'aios-companion'), 'http://127.0.0.1:47821', token),
  /outside the repository/,
  'stageExtension must refuse a target inside the repository',
)
assert.equal(fs.existsSync(inRepoConfigPath), false, 'the bridge must not write config.js inside the repository')

const bridge = await createBridgeServer({
  port: 0, token, stagingDir, verifier: fakeVerifier, resolveOwner, presenceTimeoutMs: 0, log: () => {},
})
const request = makeRequest(bridge.url)
assert.equal((await request('/api/health', { auth: false })).status, 200)
assert.equal((await request('/api/state', { auth: false })).status, 401)
for (const name of ['background.js', 'content.js', 'manifest.json', 'sidepanel.html', 'sidepanel.js', 'README.md', 'config.js']) {
  assert.ok(fs.existsSync(path.join(stagingDir, name)), 'the staged extension must include ' + name)
}
assert.equal(bridge.stagingDir, stagingDir)
assert.equal(bridge.configPath, path.join(stagingDir, 'config.js'))
const configText = fs.readFileSync(bridge.configPath, 'utf8')
assert.ok(configText.includes(token), 'bridge must write the local extension config outside the repository')
assert.ok(configText.includes(bridge.url), 'bridge must write its own loopback URL')
assert.equal(fs.existsSync(inRepoConfigPath), false, 'staging must leave the repository extension folder free of config.js')

let state = await request('/api/state')
assert.equal(state.status, 200)
assert.equal(state.payload.locked, true, 'the sidecar must start locked')
assert.equal(state.payload.panel, null, 'locked state must not expose the Cloudflare panel')
assert.equal(state.payload.outbox.length, 0, 'locked state must not expose queued messages')
assert.equal(state.payload.owner.formatted, '(415) 555-0123')
const observeBody = {
  url: 'https://dash.cloudflare.com/account/ai/ai-gateway/gateways/default/settings',
  title: 'AI Gateway | GlaudeGode (Governance) | Cloudflare',
  hasInput: true, inputTag: 'TEXTAREA', inputPh: 'Type @ to tag a resource or ? for shortcuts',
  panelText: 'how do I set up a gateway?',
  panelRect: { left: 1500, top: 100, right: 1900, bottom: 800, width: 400, height: 700 },
  viewport: { w: 1920, h: 900 }, buttons: [{ label: 'Send', disabled: false }], error: '',
}
assert.equal((await request('/api/observe', { method: 'POST', sidepanel: true, body: observeBody })).status, 423, 'observations need owner OTP')
assert.equal((await request('/api/send', { method: 'POST', body: { text: 'blocked' } })).status, 423, 'sending needs owner OTP')

const started = await request('/api/unlock/start', { method: 'POST', sidepanel: true, body: {} })
assert.equal(started.status, 200)
assert.equal(started.payload.phoneFormatted, '(415) 555-0123')
assert.equal('code' in started.payload, false, 'the bridge must not return the OTP')
assert.equal(starts, 1)
assert.equal((await request('/api/unlock/verify', { method: 'POST', sidepanel: true, body: { code: '000000' } })).status, 400)
const verified = await request('/api/unlock/verify', { method: 'POST', sidepanel: true, body: { code: '123456' } })
assert.equal(verified.status, 200)
assert.ok(verified.payload.unlockedUntil > Date.now())
state = await request('/api/state', { sidepanel: true })
assert.equal(state.payload.locked, false)
assert.equal(state.payload.owner.formatted, '(415) 555-0123')

assert.equal((await request('/api/observe', { method: 'POST', sidepanel: true, body: observeBody })).status, 200)
assert.equal((await request('/api/observe', { method: 'POST', sidepanel: true, body: { url: 'https://example.com/', panelText: 'x' } })).status, 400, 'only Cloudflare dashboard observations are accepted')

const sent = await request('/api/send', { method: 'POST', sidepanel: true, body: { text: 'Hello Cloudflare assistant. Let us coordinate on the backend.' } })
assert.equal(sent.status, 200)
const id = sent.payload.item.id
state = await request('/api/state', { sidepanel: true })
assert.equal(state.payload.panel.text, 'how do I set up a gateway?')
assert.equal(state.payload.panel.hasInput, true)
assert.equal(state.payload.pending, 1)
assert.equal(state.payload.outbox[0].text, 'Hello Cloudflare assistant. Let us coordinate on the backend.')
const delivered = await request('/api/delivered', { method: 'POST', sidepanel: true, body: { id, ok: true, via: 'button' } })
assert.equal(delivered.status, 200)
assert.equal(delivered.payload.item.status, 'delivered')
state = await request('/api/state', { sidepanel: true })
assert.equal(state.payload.pending, 0)
assert.equal(state.payload.outbox[0].status, 'delivered')

assert.equal((await request('/api/lock', { method: 'POST', sidepanel: true, body: {} })).status, 200)
state = await request('/api/state')
assert.equal(state.payload.locked, true)
assert.equal(state.payload.panel, null, 'locking must hide the panel again')
assert.equal(state.payload.outbox.length, 0)
assert.equal((await request('/api/send', { method: 'POST', body: { text: 'after lock' } })).status, 423)
await bridge.close()

// Explicit configPath stays supported for callers/tests, only outside the repository.
const configBridge = await createBridgeServer({
  port: 0, token, configPath, verifier: fakeVerifier, resolveOwner, presenceTimeoutMs: 0, log: () => {},
})
const configOnlyText = fs.readFileSync(configPath, 'utf8')
assert.ok(configOnlyText.includes(token), 'configPath must still receive the generated config outside the repository')
assert.ok(configOnlyText.includes(configBridge.url))
assert.equal(configBridge.configPath, configPath)
await configBridge.close()

const bridge2 = await createBridgeServer({
  port: 0, token, configPath: null, verifier: fakeVerifier, resolveOwner, presenceTimeoutMs: 0, log: () => {},
})
const request2 = makeRequest(bridge2.url)
for (let attempt = 0; attempt < 3; attempt += 1) {
  assert.equal((await request2('/api/unlock/start', { method: 'POST', sidepanel: true, body: {} })).status, 200)
}
assert.equal((await request2('/api/unlock/start', { method: 'POST', sidepanel: true, body: {} })).status, 429, 'owner OTP starts must be throttled')
await bridge2.close()
fs.rmSync(configPath, { force: true })
fs.rmSync(stagingDir, { recursive: true, force: true })
console.log('PASS: sidecar bridge auth, owner OTP lock, observe/send/deliver, lock hides panel, start throttle, external extension staging and in-repo write guard (fake verifier, no SMS)')
