/**
 * deploy.test.mjs — offline tests for the repo-resident account-service deployment
 * tooling. No network: the CLI is driven in-process with an injected in-memory
 * Cloudflare/Worker transport, and the subprocess checks only run dry-run/--help
 * with cleared credential env vars. All fixtures live in the OS temp directory;
 * nothing under the repository is written or deleted.
 */
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  APPROVED_CREDENTIAL_REFS,
  DeployError,
  REPO_ROOT,
  buildOrderedPlan,
  buildUploadMetadata,
  evaluateLiveChecks,
  parseArgs,
  parseJsonc,
  prepareDeployment,
  runCli,
  servicePaths,
  splitMigrationStatements,
  validateConfig,
} from './deploy.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT_PATH = path.join(HERE, 'deploy.mjs')
const REPO_CONFIG_PATH = path.join(REPO_ROOT, 'settings', 'cloudflare.json')
const REPO_WRANGLER_PATH = path.join(REPO_ROOT, 'services', 'account-service', 'wrangler.jsonc')
const REPO_MIGRATION_PATH = path.join(REPO_ROOT, 'services', 'account-service', 'migrations', '0001_init.sql')

// Test-only sentinels: not real credentials. They prove that no env value other
// than the allowlisted refs is used, and that no value reaches logs or the record.
const TOKEN_SENTINEL = 'sentinel-value-not-a-real-credential-7f3a'
const ADMIN_SENTINEL = 'admin-sentinel-must-never-be-used-91c2'
const ACCOUNT_ID = '0123456789abcdef0123456789abcdef'
const D1_ID = '11111111-2222-4333-8444-555555555555'
const STORE_ID = 'abcdefabcdefabcdefabcdefabcdefab'
const WORKER_NAME = 'aios-account-service-test'
const SUBDOMAIN = 'test-subdomain'
const WORKER_URL = `https://${WORKER_NAME}.${SUBDOMAIN}.workers.dev`
const VERIFY_URL = 'https://verify.example.test'
const MIGRATION_SQL = [
  '-- fixture migration',
  'CREATE TABLE IF NOT EXISTS a (id TEXT);',
  'CREATE TABLE IF NOT EXISTS b (id TEXT);',
  'CREATE INDEX IF NOT EXISTS idx_a ON a (id);',
  '',
].join('\n')

const tempRoots = []
after(() => {
  for (const root of tempRoots) {
    try {
      fs.rmSync(root, { recursive: true, force: true })
    } catch {
      /* best-effort cleanup of temp fixtures */
    }
  }
})

function baseConfig(overrides = {}) {
  return {
    accountId: ACCOUNT_ID,
    workersDevSubdomain: SUBDOMAIN,
    workerName: WORKER_NAME,
    workerUrl: WORKER_URL,
    d1Name: 'aios-account-service-test',
    d1Id: D1_ID,
    secretsStoreId: STORE_ID,
    verifyBaseUrl: VERIFY_URL,
    publicOrigin: WORKER_URL,
    credentialRefs: {
      cloudflareApiToken: APPROVED_CREDENTIAL_REFS.cloudflareApiToken,
      cloudflareAccountId: APPROVED_CREDENTIAL_REFS.cloudflareAccountId,
    },
    vault: { schemaPath: 'vault/watchdog-schema.json' },
    observability: false,
    ...overrides,
  }
}

function baseWrangler(overrides = {}) {
  return {
    name: WORKER_NAME,
    main: 'src/index.js',
    compatibility_date: '2026-12-29',
    observability: { enabled: false },
    d1_databases: [{ binding: 'DB', database_name: 'aios-account-service-test', database_id: D1_ID }],
    secrets_store_secrets: [
      { binding: 'SENDGRID_API_KEY', store_id: STORE_ID, secret_name: 'SENDGRID_API_KEY' },
      { binding: 'SENDGRID_APPROVED_SENDER', store_id: STORE_ID, secret_name: 'SENDGRID_APPROVED_SENDER' },
    ],
    vars: { VERIFY_BASE_URL: VERIFY_URL },
    ...overrides,
  }
}

/** Build a throwaway repository-shaped fixture root (config, vault, wrangler, source, migration). */
function makeFixtureRoot({ withVault = true, config: configOverrides = {}, wrangler: wranglerOverrides = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-account-deploy-test-'))
  tempRoots.push(root)
  const serviceDir = path.join(root, 'services', 'account-service')
  fs.mkdirSync(path.join(root, 'settings'), { recursive: true })
  fs.mkdirSync(path.join(root, 'vault'), { recursive: true })
  fs.mkdirSync(path.join(serviceDir, 'migrations'), { recursive: true })
  fs.mkdirSync(path.join(serviceDir, 'src'), { recursive: true })
  const config = baseConfig(configOverrides)
  fs.writeFileSync(path.join(root, 'settings', 'cloudflare.json'), JSON.stringify(config, null, 2) + '\n')
  if (withVault) {
    fs.writeFileSync(path.join(root, 'vault', 'watchdog-schema.json'), JSON.stringify({ schemaVersion: 1, roles: ['watchdog'] }, null, 2) + '\n')
  }
  const wrangler = baseWrangler(wranglerOverrides)
  fs.writeFileSync(path.join(serviceDir, 'wrangler.jsonc'), '// fixture wrangler config (JSONC)\n' + JSON.stringify(wrangler, null, 2) + '\n')
  fs.writeFileSync(path.join(serviceDir, 'src', 'index.js'), 'export default { fetch() { return new Response("fixture") } }\n')
  fs.writeFileSync(path.join(serviceDir, 'migrations', '0001_init.sql'), MIGRATION_SQL)
  // Decoy host-parameter fixture (test-only sentinel values). The tool must never read it.
  fs.writeFileSync(
    path.join(root, 'host-parameters-fixture.txt'),
    `CLOUDFLARE_API_TOKEN=${TOKEN_SENTINEL}\nCLOUDFLARE_ACCOUNT_ID=${ACCOUNT_ID}\nCLOUDFLARE_API_KEY=${ADMIN_SENTINEL}\n`
  )
  return { root, config, wrangler, serviceDir, resultPath: path.join(serviceDir, 'deployment-result.json') }
}

function readyEnv(extra = {}) {
  return { CLOUDFLARE_API_TOKEN: TOKEN_SENTINEL, CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID, ...extra }
}

function makeSink() {
  const lines = []
  return {
    lines,
    log: (...args) => {
      lines.push(args.map(String).join(' '))
    },
    errorLog: (...args) => {
      lines.push(args.map(String).join(' '))
    },
    text: () => lines.join('\n'),
  }
}

/** A transport that records calls and fails the test if a network call is attempted. */
function spyFetch() {
  const calls = []
  return {
    calls,
    fetchImpl: async (url) => {
      calls.push(String(url))
      throw new Error(`network call attempted in a no-network test: ${url}`)
    },
  }
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload
    },
    async text() {
      return JSON.stringify(payload)
    },
  }
}

/**
 * In-memory Cloudflare + deployed-Worker transport. Records every request, the
 * migration SQL, the upload metadata/module and whether the subdomain was enabled.
 */
function makeFakeCloudflare(config, options = {}) {
  const calls = []
  const state = {
    tokenSeen: null,
    migrationSql: [],
    uploadMetadata: null,
    uploadModule: null,
    subdomainEnabled: false,
  }
  const fetchImpl = async (url, init = {}) => {
    const target = String(url)
    const method = init.method || 'GET'
    const headers = init.headers || {}
    calls.push({ url: target, method, headers: { ...headers }, hasBody: init.body !== undefined })
    if (headers.authorization) state.tokenSeen = headers.authorization
    const parsed = new URL(target)
    const p = parsed.pathname

    if (method === 'GET' && p === `/client/v4/accounts/${config.accountId}/d1/database`) {
      if (options.d1ListStatus && options.d1ListStatus >= 400) {
        return jsonResponse(options.d1ListStatus, { success: false, errors: [{ message: 'Authentication error' }] })
      }
      return jsonResponse(200, { success: true, result: options.d1List ?? [{ uuid: config.d1Id, name: config.d1Name }] })
    }
    if (method === 'POST' && p === `/client/v4/accounts/${config.accountId}/d1/database/${config.d1Id}/query`) {
      state.migrationSql.push(JSON.parse(init.body).sql)
      return jsonResponse(200, { success: true, result: [{ success: true, results: [] }] })
    }
    if (method === 'PUT' && p === `/client/v4/accounts/${config.accountId}/workers/scripts/${config.workerName}`) {
      const form = init.body
      state.uploadMetadata = JSON.parse(await form.get('metadata').text())
      const modulePart = form.get('index.js')
      state.uploadModule = modulePart ? await modulePart.text() : null
      return jsonResponse(200, { success: true, result: { etag: 'fixture-etag' } })
    }
    if (method === 'POST' && p === `/client/v4/accounts/${config.accountId}/workers/scripts/${config.workerName}/subdomain`) {
      state.subdomainEnabled = true
      return jsonResponse(200, { success: true, result: { enabled: true } })
    }
    if (target === `${config.workerUrl}/api/health`) {
      return jsonResponse(options.healthStatus ?? 200, options.healthBody ?? { ok: true, db: 'ok' })
    }
    if (target === `${config.workerUrl}/api/me`) return jsonResponse(401, { ok: false, error: 'Sign in to continue.' })
    if (target === `${config.workerUrl}/api/invite/not-a-real-token`) return jsonResponse(404, { ok: false, error: 'This invitation link is not valid.' })
    if (target === `${config.workerUrl}/api/auth/otp/start`) return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' })
    throw new Error(`unexpected request in test: ${method} ${target}`)
  }
  return { fetchImpl, calls, state }
}

test('parseJsonc strips comments and trailing commas while preserving string content', () => {
  const parsed = parseJsonc('{\n  // line comment\n  "a": "https://example.test/x", /* block */\n  "b": [1, 2,],\n  "c": "text // not a comment",\n}\n')
  assert.deepEqual(parsed, { a: 'https://example.test/x', b: [1, 2], c: 'text // not a comment' })

  const wranglerText = fs.readFileSync(REPO_WRANGLER_PATH, 'utf8')
  const wrangler = parseJsonc(wranglerText)
  assert.equal(typeof wrangler, 'object')
  assert.equal(typeof wrangler.name, 'string')
  assert.equal(wrangler.main, 'src/index.js')
  assert.ok(Array.isArray(wrangler.d1_databases))
})

test('validateConfig accepts the approved parameter contract and rejects unsafe variants', () => {
  assert.equal(validateConfig(baseConfig()).workerName, WORKER_NAME)

  assert.throws(() => validateConfig({ ...baseConfig(), workerName: '' }), /workerName must be a non-empty string/)

  // Only the two allowlisted credential refs may be named; an admin-key env name is refused.
  const adminRef = baseConfig({ credentialRefs: { cloudflareApiToken: 'CLOUDFLARE_API_KEY', cloudflareAccountId: 'CLOUDFLARE_ACCOUNT_ID' } })
  assert.throws(() => validateConfig(adminRef), /approved ref CLOUDFLARE_API_TOKEN/)

  // Invocation logging must stay off while invitation tokens travel in URL paths.
  assert.throws(() => validateConfig({ ...baseConfig(), observability: true }), /observability must be false/)

  // Config paths must be repository-relative; absolute and escaping paths are refused.
  assert.throws(() => validateConfig({ ...baseConfig(), vault: { schemaPath: '/absolute/vault.json' } }), /repository-relative/)
  assert.throws(() => validateConfig({ ...baseConfig(), vault: { schemaPath: '../outside.json' } }), /parent-directory/)
  assert.throws(() => validateConfig({ ...baseConfig(), workerUrl: 'not-a-url' }), /workerUrl must be an http\(s\) URL/)
  assert.throws(() => validateConfig({ ...baseConfig(), workerUrl: 'https://other.workers.dev' }), /workerUrl host must match/)
})

test('the repository migration splits into the 16 legacy statements with comments stripped', () => {
  const sql = fs.readFileSync(REPO_MIGRATION_PATH, 'utf8')
  const statements = splitMigrationStatements(sql)
  assert.equal(statements.length, 16)
  assert.equal(statements.filter((statement) => /^CREATE TABLE IF NOT EXISTS /i.test(statement)).length, 8)
  assert.equal(statements.filter((statement) => /^CREATE (?:UNIQUE )?INDEX IF NOT EXISTS /i.test(statement)).length, 8)
  for (const statement of statements) assert.ok(!statement.startsWith('--'))
})

test('real settings/cloudflare.json and wrangler.jsonc agree and build the dry-run plan', (t) => {
  if (!fs.existsSync(REPO_CONFIG_PATH)) {
    t.skip('settings/cloudflare.json is not present; fixture tests cover the contract')
    return
  }
  const prepared = prepareDeployment({ rootDir: REPO_ROOT })
  assert.equal(prepared.configLabel, 'settings/cloudflare.json')
  assert.equal(prepared.migration.statements.length, 16)
  assert.equal(prepared.upload.metadata.main_module, 'index.js')
  assert.ok(prepared.upload.metadata.compatibility_date)
  assert.ok(!('observability' in prepared.upload.metadata))
  assert.equal(prepared.wrangler.name, prepared.config.workerName)
  for (const binding of prepared.upload.bindings.filter((entry) => entry.type === 'd1')) {
    assert.equal(binding.id, prepared.config.d1Id)
  }
  for (const binding of prepared.upload.bindings.filter((entry) => entry.type === 'secrets_store_secret')) {
    assert.equal(binding.store_id, prepared.config.secretsStoreId)
  }
  assert.equal(prepared.upload.bindings.find((entry) => entry.name === 'VERIFY_BASE_URL').text, prepared.config.verifyBaseUrl)
  assert.equal(prepared.upload.bindings.find((entry) => entry.name === 'PUBLIC_ORIGIN').text, prepared.config.publicOrigin)
  const plan = buildOrderedPlan(prepared)
  assert.equal(plan.length, 8)
  assert.match(plan.map((step) => step.title).join(' | '), /Credential teardown \(finally\)/)
  const resolved = servicePaths(REPO_ROOT)
  assert.ok(resolved.configPath.startsWith(REPO_ROOT))
  assert.ok(resolved.resultPath.startsWith(REPO_ROOT))
})

test('dry-run is the default: complete fixture prints the ordered plan and credential refs, writes nothing, makes no network call', async () => {
  const fx = makeFixtureRoot()
  const sink = makeSink()
  const spy = spyFetch()
  const code = await runCli([], { rootDir: fx.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sink.log, errorLog: sink.errorLog })
  assert.equal(code, 0, sink.text())
  const out = sink.text()
  assert.match(out, /DRY RUN/)
  assert.match(out, /Ordered plan:/)
  for (const expected of [
    'Readiness preflight',
    'Resolve the D1 database',
    'Apply the D1 migration',
    'Upload the Worker',
    'Enable the workers.dev subdomain',
    'Run live non-messaging checks',
    'Write the deployment record',
    'Credential teardown (finally)',
  ]) {
    assert.ok(out.includes(expected), `plan step missing: ${expected}`)
  }
  assert.ok(out.includes('CLOUDFLARE_API_TOKEN: SET'))
  assert.ok(out.includes('CLOUDFLARE_ACCOUNT_ID: SET and matches the configured accountId'))
  assert.match(out, /Overall readiness: READY/)
  assert.ok(out.includes(WORKER_NAME))
  assert.ok(out.includes(D1_ID))
  assert.ok(out.includes('3 statements'))
  assert.match(out, /DRY RUN complete: no network calls/)
  assert.equal(spy.calls.length, 0)
  assert.equal(fs.existsSync(fx.resultPath), false)
  assert.ok(!out.includes(TOKEN_SENTINEL))
  assert.ok(!out.includes(ADMIN_SENTINEL))
})

test('dry-run refuses (exit 2) when credential refs or vault are absent, still prints the plan, and ignores an admin-key env var', async () => {
  const fx = makeFixtureRoot()
  const sink = makeSink()
  const spy = spyFetch()
  const code = await runCli(['--dry-run'], { rootDir: fx.root, env: { CLOUDFLARE_API_KEY: ADMIN_SENTINEL }, fetchImpl: spy.fetchImpl, log: sink.log, errorLog: sink.errorLog })
  assert.equal(code, 2)
  const out = sink.text()
  assert.match(out, /Ordered plan:/)
  assert.match(out, /NOT SET/)
  assert.match(out, /Stop and route credential readiness through the owner-only vault \/ host seam/)
  assert.equal(spy.calls.length, 0)
  assert.ok(!out.includes(ADMIN_SENTINEL))
  assert.ok(!out.includes(TOKEN_SENTINEL))

  // Vault schema missing, credentials present.
  const fxNoVault = makeFixtureRoot({ withVault: false })
  const sinkNoVault = makeSink()
  const spyNoVault = spyFetch()
  const codeNoVault = await runCli(['--dry-run'], { rootDir: fxNoVault.root, env: readyEnv(), fetchImpl: spyNoVault.fetchImpl, log: sinkNoVault.log, errorLog: sinkNoVault.errorLog })
  assert.equal(codeNoVault, 2)
  assert.match(sinkNoVault.text(), /vault readiness absent/)
  assert.equal(spyNoVault.calls.length, 0)

  // Account ref present but for a different account: refuse to target another account.
  const fxMismatch = makeFixtureRoot()
  const sinkMismatch = makeSink()
  const spyMismatch = spyFetch()
  const codeMismatch = await runCli(['--dry-run'], {
    rootDir: fxMismatch.root,
    env: { CLOUDFLARE_API_TOKEN: TOKEN_SENTINEL, CLOUDFLARE_ACCOUNT_ID: 'f'.repeat(32) },
    fetchImpl: spyMismatch.fetchImpl,
    log: sinkMismatch.log,
    errorLog: sinkMismatch.errorLog,
  })
  assert.equal(codeMismatch, 2)
  assert.match(sinkMismatch.text(), /does not match the configured accountId/)
  assert.equal(spyMismatch.calls.length, 0)
})

test('--apply refuses before any network call when readiness is absent', async () => {
  const fx = makeFixtureRoot()
  const spy = spyFetch()

  const sink1 = makeSink()
  let code = await runCli(['--apply'], { rootDir: fx.root, env: { CLOUDFLARE_API_KEY: ADMIN_SENTINEL }, fetchImpl: spy.fetchImpl, log: sink1.log, errorLog: sink1.errorLog })
  assert.equal(code, 2, sink1.text())
  assert.match(sink1.text(), /Stop and route credential readiness through the owner-only vault \/ host seam/)
  assert.equal(spy.calls.length, 0)
  assert.equal(fs.existsSync(fx.resultPath), false)

  // Token without the account ref is still not ready.
  const sink2 = makeSink()
  code = await runCli(['--apply'], { rootDir: fx.root, env: { CLOUDFLARE_API_TOKEN: TOKEN_SENTINEL }, fetchImpl: spy.fetchImpl, log: sink2.log, errorLog: sink2.errorLog })
  assert.equal(code, 2, sink2.text())
  assert.match(sink2.text(), /CLOUDFLARE_ACCOUNT_ID is not set/)
  assert.equal(spy.calls.length, 0)

  // Credentials present but the vault schema is missing.
  const fxNoVault = makeFixtureRoot({ withVault: false })
  const sink3 = makeSink()
  code = await runCli(['--apply'], { rootDir: fxNoVault.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sink3.log, errorLog: sink3.errorLog })
  assert.equal(code, 2, sink3.text())
  assert.match(sink3.text(), /vault readiness absent/)
  assert.equal(spy.calls.length, 0)
  assert.equal(fs.existsSync(fxNoVault.resultPath), false)
  assert.ok(!sink1.text().includes(ADMIN_SENTINEL))
})

test('config naming a non-allowlisted credential ref is rejected before any env use or network call', async () => {
  const fx = makeFixtureRoot({ config: { credentialRefs: { cloudflareApiToken: 'CLOUDFLARE_API_KEY', cloudflareAccountId: 'CLOUDFLARE_ACCOUNT_ID' } } })
  const sink = makeSink()
  const spy = spyFetch()
  const code = await runCli(['--apply'], {
    rootDir: fx.root,
    env: { CLOUDFLARE_API_KEY: ADMIN_SENTINEL, CLOUDFLARE_API_TOKEN: TOKEN_SENTINEL, CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID },
    fetchImpl: spy.fetchImpl,
    log: sink.log,
    errorLog: sink.errorLog,
  })
  assert.equal(code, 1)
  assert.match(sink.text(), /approved ref CLOUDFLARE_API_TOKEN/)
  assert.equal(spy.calls.length, 0)
  assert.ok(!sink.text().includes(ADMIN_SENTINEL))
  assert.equal(fs.existsSync(fx.resultPath), false)
})

test('--apply runs the relocated legacy flow through an injected transport, writes the record, and never leaks the credential', async () => {
  const fx = makeFixtureRoot()
  const env = readyEnv({ CLOUDFLARE_API_KEY: ADMIN_SENTINEL })
  const fake = makeFakeCloudflare(fx.config)
  const sink = makeSink()

  // Track every readFileSync the tool performs; it must read only the five local,
  // non-secret inputs and never the decoy host-parameter fixture.
  const originalReadFileSync = fs.readFileSync
  const reads = []
  fs.readFileSync = function trackedRead(file, ...rest) {
    reads.push(path.resolve(String(file)))
    return originalReadFileSync.call(this, file, ...rest)
  }
  let code
  try {
    code = await runCli(['--apply'], {
      rootDir: fx.root,
      env,
      fetchImpl: fake.fetchImpl,
      log: sink.log,
      errorLog: sink.errorLog,
      now: () => new Date('2026-12-29T02:00:00.000Z'),
      sleep: async () => {},
    })
  } finally {
    fs.readFileSync = originalReadFileSync
  }

  assert.equal(code, 0, sink.text())
  const out = sink.text()
  assert.ok(!out.includes(TOKEN_SENTINEL), 'raw token value must never appear in output')
  assert.ok(!out.includes(ADMIN_SENTINEL), 'admin sentinel must never appear in output')
  assert.match(out, /APPLY complete/)
  assert.match(out, /credential teardown \(finally\)/)
  assert.match(out, /Worker uploaded: aios-account-service-test etag=fixture-etag/)

  // No file-based credential or parameter read: the tool reads only the five reviewed
  // local inputs (the vault schema is checked in the runCli preflight and again by
  // executeDeployment, hence the duplicate).
  const relReads = reads.map((entry) => path.relative(fx.root, entry).split(path.sep).join('/'))
  assert.deepEqual([...new Set(relReads)].sort(), [
    'services/account-service/migrations/0001_init.sql',
    'services/account-service/src/index.js',
    'services/account-service/wrangler.jsonc',
    'settings/cloudflare.json',
    'vault/watchdog-schema.json',
  ])
  assert.ok(reads.length >= 5, 'read tracking must observe the tool reads')
  assert.ok(reads.every((entry) => entry.startsWith(fx.root)), 'no read outside the fixture root')
  assert.ok(!relReads.some((entry) => entry.includes('host-parameters-fixture')))

  // Only the allowlisted token ref reached the Cloudflare API, never the admin-key env var.
  assert.equal(fake.state.tokenSeen, `Bearer ${TOKEN_SENTINEL}`)
  assert.ok(fake.calls.every((call) => !JSON.stringify(call.headers).includes(ADMIN_SENTINEL)))
  assert.equal(fake.state.migrationSql.length, 3)
  assert.match(fake.state.migrationSql[0], /^CREATE TABLE IF NOT EXISTS a /)
  assert.match(fake.state.migrationSql[2], /^CREATE INDEX IF NOT EXISTS idx_a /)

  // Worker upload metadata: derived from wrangler.jsonc, cross-checked against the config.
  const metadata = fake.state.uploadMetadata
  assert.ok(metadata, 'upload metadata captured')
  assert.equal(metadata.main_module, 'index.js')
  assert.equal(metadata.compatibility_date, '2026-12-29')
  assert.ok(!('observability' in metadata), 'observability/logging must not be enabled by the upload')
  assert.deepEqual(metadata.bindings.find((binding) => binding.type === 'd1'), { type: 'd1', name: 'DB', id: D1_ID })
  const secretBindings = metadata.bindings.filter((binding) => binding.type === 'secrets_store_secret')
  assert.deepEqual(secretBindings.map((binding) => binding.name), ['SENDGRID_API_KEY', 'SENDGRID_APPROVED_SENDER'])
  assert.ok(secretBindings.every((binding) => binding.store_id === STORE_ID))
  assert.deepEqual(metadata.bindings.find((binding) => binding.name === 'VERIFY_BASE_URL'), { type: 'plain_text', name: 'VERIFY_BASE_URL', text: VERIFY_URL })
  assert.deepEqual(metadata.bindings.find((binding) => binding.name === 'PUBLIC_ORIGIN'), { type: 'plain_text', name: 'PUBLIC_ORIGIN', text: WORKER_URL })
  assert.ok(!JSON.stringify(metadata).includes(TOKEN_SENTINEL))
  assert.ok(!JSON.stringify(metadata).includes(ADMIN_SENTINEL))
  assert.match(fake.state.uploadModule, /export default/)
  assert.equal(fake.state.subdomainEnabled, true)

  // The deployment record preserves the legacy shape and records only ref names.
  const raw = fs.readFileSync(fx.resultPath, 'utf8')
  assert.ok(!raw.includes(TOKEN_SENTINEL))
  assert.ok(!raw.includes(ADMIN_SENTINEL))
  const result = JSON.parse(raw)
  assert.equal(result.accountId, ACCOUNT_ID)
  assert.equal(result.workerName, WORKER_NAME)
  assert.equal(result.workerUrl, WORKER_URL)
  assert.deepEqual(result.d1, { id: D1_ID, name: fx.config.d1Name, created: false })
  assert.equal(result.migrationStatements, 3)
  assert.equal(result.subdomainEnabled, true)
  assert.deepEqual(
    result.live.map((check) => [check.label, check.status]),
    [
      ['health', 200],
      ['me-unauth', 401],
      ['invalid-invite', 404],
      ['malformed-json', 400],
    ]
  )
  assert.deepEqual(result.credentialRefs, [APPROVED_CREDENTIAL_REFS.cloudflareApiToken, APPROVED_CREDENTIAL_REFS.cloudflareAccountId])
  assert.equal(result.credentialTeardown, 'host-wrapper')
  assert.equal(result.at, '2026-12-29T02:00:00.000Z')
})

test('--apply fails closed before any mutation when D1 access is refused (known API-token quirk)', async () => {
  const fx = makeFixtureRoot()
  const fake = makeFakeCloudflare(fx.config, { d1ListStatus: 401 })
  const sink = makeSink()
  const code = await runCli(['--apply'], { rootDir: fx.root, env: readyEnv(), fetchImpl: fake.fetchImpl, log: sink.log, errorLog: sink.errorLog })
  assert.equal(code, 1)
  const out = sink.text()
  assert.match(out, /D1 REST access was refused/)
  assert.match(out, /approved host route/)
  assert.match(out, /admin key/)
  assert.match(out, /credential teardown \(finally\)/)
  assert.equal(fake.calls.length, 1, 'only the D1 list probe is attempted; nothing is mutated')
  assert.ok(fake.calls[0].url.includes('/d1/database'))
  assert.equal(fake.state.migrationSql.length, 0)
  assert.equal(fake.state.uploadMetadata, null)
  assert.equal(fake.state.subdomainEnabled, false)
  assert.equal(fs.existsSync(fx.resultPath), false)
  assert.ok(!out.includes(TOKEN_SENTINEL))
})

test('--apply fails closed on D1 drift or a missing configured database without mutating', async () => {
  // A database with the configured name but a different id.
  const fxDrift = makeFixtureRoot()
  const fakeDrift = makeFakeCloudflare(fxDrift.config, { d1List: [{ uuid: '99999999-2222-4333-8444-555555555555', name: fxDrift.config.d1Name }] })
  const sinkDrift = makeSink()
  const codeDrift = await runCli(['--apply'], { rootDir: fxDrift.root, env: readyEnv(), fetchImpl: fakeDrift.fetchImpl, log: sinkDrift.log, errorLog: sinkDrift.errorLog })
  assert.equal(codeDrift, 1)
  assert.match(sinkDrift.text(), /differs from the configured d1Id/)
  assert.equal(fakeDrift.state.migrationSql.length, 0)
  assert.equal(fakeDrift.state.uploadMetadata, null)
  assert.equal(fs.existsSync(fxDrift.resultPath), false)

  // No database at all: the tool does not auto-create or auto-adopt.
  const fxMissing = makeFixtureRoot()
  const fakeMissing = makeFakeCloudflare(fxMissing.config, { d1List: [] })
  const sinkMissing = makeSink()
  const codeMissing = await runCli(['--apply'], { rootDir: fxMissing.root, env: readyEnv(), fetchImpl: fakeMissing.fetchImpl, log: sinkMissing.log, errorLog: sinkMissing.errorLog })
  assert.equal(codeMissing, 1)
  assert.match(sinkMissing.text(), /does not auto-create/)
  assert.equal(fakeMissing.state.migrationSql.length, 0)
  assert.equal(fakeMissing.state.uploadMetadata, null)
  assert.equal(fs.existsSync(fxMissing.resultPath), false)
})

test('--apply does not overwrite the deployment record when a live check fails', async () => {
  const fx = makeFixtureRoot()
  fs.writeFileSync(fx.resultPath, '{"previous":"verified record"}\n')
  const fake = makeFakeCloudflare(fx.config, { healthStatus: 503, healthBody: { ok: false, db: 'down' } })
  const sink = makeSink()
  const code = await runCli(['--apply'], {
    rootDir: fx.root,
    env: readyEnv(),
    fetchImpl: fake.fetchImpl,
    log: sink.log,
    errorLog: sink.errorLog,
    sleep: async () => {},
    liveAttempts: 2,
  })
  assert.equal(code, 1)
  assert.match(sink.text(), /Live non-messaging checks did not pass/)
  assert.match(sink.text(), /previous verified record remains/)
  assert.equal(fs.readFileSync(fx.resultPath, 'utf8'), '{"previous":"verified record"}\n')
  const liveCalls = fake.calls.filter((call) => call.url.startsWith(WORKER_URL))
  assert.equal(liveCalls.length, 8, 'health is retried; four probes per attempt')
  assert.ok(!sink.text().includes(TOKEN_SENTINEL))
})

test('drift between settings/cloudflare.json and wrangler.jsonc fails closed without network', async () => {
  const spy = spyFetch()

  const fxD1 = makeFixtureRoot({
    wrangler: { d1_databases: [{ binding: 'DB', database_name: 'aios-account-service-test', database_id: '99999999-2222-4333-8444-555555555555' }] },
  })
  const sinkD1 = makeSink()
  const codeD1 = await runCli(['--dry-run'], { rootDir: fxD1.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sinkD1.log, errorLog: sinkD1.errorLog })
  assert.equal(codeD1, 1)
  assert.match(sinkD1.text(), /Parameter drift/)
  assert.match(sinkD1.text(), /d1_databases/)

  const fxObs = makeFixtureRoot({ wrangler: { observability: { enabled: true } } })
  const sinkObs = makeSink()
  const codeObs = await runCli(['--dry-run'], { rootDir: fxObs.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sinkObs.log, errorLog: sinkObs.errorLog })
  assert.equal(codeObs, 1)
  assert.match(sinkObs.text(), /observability\/invocation logging/)

  const fxStore = makeFixtureRoot({ config: { secretsStoreId: 'ffffffffffffffffffffffffffffffff' } })
  const sinkStore = makeSink()
  const codeStore = await runCli(['--dry-run'], { rootDir: fxStore.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sinkStore.log, errorLog: sinkStore.errorLog })
  assert.equal(codeStore, 1)
  assert.match(sinkStore.text(), /secrets_store_secrets/)

  const fxVar = makeFixtureRoot({ wrangler: { vars: { VERIFY_BASE_URL: 'https://different.example.test' } } })
  const sinkVar = makeSink()
  const codeVar = await runCli(['--dry-run'], { rootDir: fxVar.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sinkVar.log, errorLog: sinkVar.errorLog })
  assert.equal(codeVar, 1)
  assert.match(sinkVar.text(), /vars\.VERIFY_BASE_URL/)

  assert.equal(spy.calls.length, 0)
})

test('--config override is honored for tests/diagnostics (default remains settings/cloudflare.json)', async () => {
  const fx = makeFixtureRoot()
  const overridePath = path.join(fx.root, 'settings', 'alternate.json')
  fs.writeFileSync(overridePath, JSON.stringify({ ...fx.config, publicOrigin: 'https://public.example.test' }, null, 2) + '\n')
  const sink = makeSink()
  const spy = spyFetch()
  const code = await runCli(['--dry-run', '--config', 'settings/alternate.json'], { rootDir: fx.root, cwd: fx.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sink.log, errorLog: sink.errorLog })
  assert.equal(code, 0, sink.text())
  assert.match(sink.text(), /Parameter source: settings\/alternate\.json/)
  assert.match(sink.text(), /publicOrigin=https:\/\/public\.example\.test/)
  assert.match(sink.text(), /plain PUBLIC_ORIGIN=https:\/\/public\.example\.test/)
  assert.equal(spy.calls.length, 0)
})

test('missing parameter config fails clearly with no network', async () => {
  const fx = makeFixtureRoot()
  fs.rmSync(path.join(fx.root, 'settings', 'cloudflare.json'))
  const sink = makeSink()
  const spy = spyFetch()
  const code = await runCli(['--dry-run'], { rootDir: fx.root, env: readyEnv(), fetchImpl: spy.fetchImpl, log: sink.log, errorLog: sink.errorLog })
  assert.equal(code, 1)
  assert.match(sink.text(), /Parameter config settings\/cloudflare\.json is missing or unreadable/)
  assert.equal(spy.calls.length, 0)
})

test('buildUploadMetadata derives bindings and refuses drift or unsafe main paths', () => {
  const config = baseConfig()
  const wrangler = baseWrangler()
  const built = buildUploadMetadata(config, wrangler)
  assert.equal(built.mainRel, 'src/index.js')
  assert.equal(built.moduleName, 'index.js')
  assert.equal(built.compatibilityDate, '2026-12-29')
  assert.ok(built.bindings.some((binding) => binding.type === 'd1' && binding.id === D1_ID))
  assert.ok(built.bindings.some((binding) => binding.type === 'plain_text' && binding.name === 'PUBLIC_ORIGIN' && binding.text === WORKER_URL))

  assert.throws(() => buildUploadMetadata(config, { ...wrangler, name: 'other-worker' }), /Parameter drift/)
  assert.throws(() => buildUploadMetadata(config, { ...wrangler, main: '../outside.js' }), /parent-directory/)
  assert.throws(() => buildUploadMetadata(config, { ...wrangler, vars: { ...wrangler.vars, VERIFY_BASE_URL: 'https://different.example.test' } }), /Parameter drift/)
  assert.throws(() => buildUploadMetadata(config, { ...wrangler, observability: { enabled: true } }), /observability\/invocation logging/)
  assert.throws(() => buildUploadMetadata(config, { ...wrangler, compatibility_date: 'tomorrow' }), /compatibility_date/)
})

test('evaluateLiveChecks requires the four expected non-messaging outcomes', () => {
  const good = [
    { label: 'health', status: 200, body: { ok: true, db: 'ok' } },
    { label: 'me-unauth', status: 401, body: { ok: false } },
    { label: 'invalid-invite', status: 404, body: { ok: false } },
    { label: 'malformed-json', status: 400, body: { ok: false } },
  ]
  assert.deepEqual(evaluateLiveChecks(good), { ok: true, failures: [] })
  const bad = good.map((check) => (check.label === 'invalid-invite' ? { ...check, status: 200 } : check))
  const verdict = evaluateLiveChecks(bad)
  assert.equal(verdict.ok, false)
  assert.match(verdict.failures.join(' '), /invalid-invite expected 404/)
  assert.equal(evaluateLiveChecks([]).ok, false)
})

test('argument handling: --help, conflicting modes, unknown args and missing --config value', async () => {
  const sinkHelp = makeSink()
  assert.equal(await runCli(['--help'], { log: sinkHelp.log, errorLog: sinkHelp.errorLog }), 0)
  assert.match(sinkHelp.text(), /Usage:/)

  const sinkConflict = makeSink()
  assert.equal(await runCli(['--apply', '--dry-run'], { log: sinkConflict.log, errorLog: sinkConflict.errorLog }), 1)
  assert.match(sinkConflict.text(), /cannot be combined/)

  const sinkUnknown = makeSink()
  assert.equal(await runCli(['--bogus'], { log: sinkUnknown.log, errorLog: sinkUnknown.errorLog }), 1)
  assert.match(sinkUnknown.text(), /Unknown argument/)

  assert.throws(() => parseArgs(['--config']), (error) => error instanceof DeployError && /--config requires a path/.test(error.message))
  assert.equal(parseArgs([]).mode, 'dry-run')
  assert.equal(parseArgs(['--apply']).mode, 'apply')
  assert.equal(parseArgs(['--config=some/file.json']).config, 'some/file.json')
})

test('CLI entry runs as a subprocess: --help exits 0 and a cleared-env dry-run refuses with exit 2, no network', (t) => {
  const clearedEnv = { ...process.env, CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '', CLOUDFLARE_API_KEY: ADMIN_SENTINEL }
  const help = spawnSync(process.execPath, [SCRIPT_PATH, '--help'], { encoding: 'utf8', env: clearedEnv, timeout: 30000 })
  assert.equal(help.status, 0, help.stderr)
  assert.match(help.stdout, /Usage:/)

  if (!fs.existsSync(REPO_CONFIG_PATH)) {
    t.skip('settings/cloudflare.json is not present; subprocess dry-run needs the repo parameter config')
    return
  }
  const run = spawnSync(process.execPath, [SCRIPT_PATH, '--dry-run'], { encoding: 'utf8', env: clearedEnv, cwd: REPO_ROOT, timeout: 30000 })
  assert.equal(run.status, 2, `stdout:\n${run.stdout}\nstderr:\n${run.stderr}`)
  assert.match(run.stdout, /Ordered plan:/)
  assert.match(run.stdout, /Stop and route credential readiness through the owner-only vault \/ host seam/)
  assert.ok(!run.stdout.includes(ADMIN_SENTINEL))
  assert.ok(!run.stdout.includes(TOKEN_SENTINEL))
})
