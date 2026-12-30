#!/usr/bin/env node
/**
 * deploy.mjs — repo-resident deployment tooling for the AI OS account service.
 *
 * Security/structure contract (owner-approved T-800 remediation):
 *   - Parameters come ONLY from settings/cloudflare.json (or an explicit --config
 *     override for tests/diagnostics) and are cross-checked against
 *     services/account-service/wrangler.jsonc.
 *   - Credentials come ONLY from process.env[config.credentialRefs.*] — the approved
 *     host wrapper / credential seam injects the allowlisted refs
 *     CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. No host secrets/parameter file
 *     is read, no admin key is consulted, and no token is minted here.
 *   - Dry-run is the default; nothing is changed without --apply.
 *   - Readiness (vault schema present + both credential refs set and matching the
 *     configured account) is required for both modes; otherwise the tool refuses
 *     (exit 2) and tells the operator to route credential readiness through the
 *     owner-only vault / host seam.
 *   - Paths are resolved from import.meta.url; no absolute host paths are embedded.
 *   - Secret values are never printed or written; a leak guard refuses to log or
 *     persist a credential value.
 *
 * The legacy admin-key token mint/revoke and the host secrets-file read are
 * intentionally absent. D1 REST access with a scoped credential can hit the known
 * Cloudflare API-token quirk (HTTP 401 on /d1/database); the tool probes D1 first
 * and fails closed before any mutation, routing the operator to the approved host
 * route / Watchdog admin runner when active.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const SERVICE_DIR = path.resolve(HERE, '..')
export const REPO_ROOT = path.resolve(SERVICE_DIR, '..', '..')

export const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4'
export const RESULT_REL_PATH = 'services/account-service/deployment-result.json'
const WRANGLER_REL_PATH = 'services/account-service/wrangler.jsonc'
const MIGRATION_REL_PATH = 'services/account-service/migrations/0001_init.sql'
const DEFAULT_CONFIG_REL_PATH = 'settings/cloudflare.json'
const MAX_LIVE_ATTEMPTS = 8
const LIVE_RETRY_DELAY_MS = 2500
const REQUEST_TIMEOUT_MS = 30000

/** The only credential refs this tool may read from the process environment. */
export const APPROVED_CREDENTIAL_REFS = Object.freeze({
  cloudflareApiToken: 'CLOUDFLARE_API_TOKEN',
  cloudflareAccountId: 'CLOUDFLARE_ACCOUNT_ID',
})

const USAGE = [
  'Usage: node services/account-service/deploy/deploy.mjs [--dry-run | --apply] [--config <path>] [--help]',
  '',
  '  --dry-run (default)  Validate the parameter config and local inputs, print the ordered',
  '                       deployment plan, required credential refs and vault/credential',
  '                       readiness. Makes no network calls and changes nothing.',
  '  --apply              Execute the deployment. Requires the vault schema to exist and BOTH',
  '                       credential refs to be supplied in the process environment by the',
  '                       approved host wrapper / credential seam. Fails closed before any',
  '                       mutation when readiness or D1 access is absent.',
  '  --config <path>      Parameter file override for tests/diagnostics (default:',
  '                       settings/cloudflare.json). The approved parameter source is',
  '                       settings/cloudflare.json.',
  '  --help, -h           Show this help.',
  '',
  'Exit codes: 0 success/ready, 1 error (config, drift, apply or live-check failure),',
  '            2 refused: credential/vault readiness is absent (no action taken).',
].join('\n')

export class DeployError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'DeployError'
    this.code = code
  }
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

function isHttpUrl(value) {
  if (!isNonEmptyString(value)) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/** Validate a repository-relative path string without touching the filesystem. */
function validateRelativePath(value, label, code = 'CONFIG') {
  if (!isNonEmptyString(value)) throw new DeployError(code, `${label} must be a non-empty relative path`)
  const raw = value.trim()
  if (raw.startsWith('/') || raw.startsWith('\\') || /^[A-Za-z]:/.test(raw) || path.isAbsolute(raw)) {
    throw new DeployError(code, `${label} must be repository-relative, not an absolute or host path`)
  }
  const normalized = raw.split('\\').join('/')
  if (normalized.split('/').some((part) => part === '..')) {
    throw new DeployError(code, `${label} must not contain parent-directory segments`)
  }
  return normalized
}

/** Resolve a repository-relative path against rootDir and refuse escapes. */
function resolveInside(rootDir, value, label, code = 'CONFIG') {
  const rel = validateRelativePath(value, label, code)
  const abs = path.resolve(rootDir, rel)
  const inside = path.relative(rootDir, abs)
  if (inside === '' || inside.startsWith('..') || path.isAbsolute(inside)) {
    throw new DeployError(code, `${label} resolves outside the approved root; refusing`)
  }
  return { abs, rel: inside.split(path.sep).join('/') }
}

export function servicePaths(rootDir = REPO_ROOT) {
  const serviceDir = path.join(rootDir, 'services', 'account-service')
  return {
    rootDir,
    serviceDir,
    configPath: path.join(rootDir, 'settings', 'cloudflare.json'),
    wranglerPath: path.join(serviceDir, 'wrangler.jsonc'),
    migrationPath: path.join(serviceDir, 'migrations', '0001_init.sql'),
    resultPath: path.join(serviceDir, 'deployment-result.json'),
  }
}

/** Strip // and /* *\/ comments and trailing commas from JSONC (wrangler.jsonc). */
export function parseJsonc(text) {
  const source = String(text)
  let out = ''
  let inString = false
  let escaped = false
  let lineComment = false
  let blockComment = false
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    const next = source[i + 1]
    if (lineComment) {
      if (ch === '\n') {
        lineComment = false
        out += ch
      }
      continue
    }
    if (blockComment) {
      if (ch === '*' && next === '/') {
        blockComment = false
        i += 1
      } else if (ch === '\n') {
        out += ch
      }
      continue
    }
    if (inString) {
      out += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      continue
    }
    if (ch === '/' && next === '/') {
      lineComment = true
      i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      blockComment = true
      i += 1
      continue
    }
    out += ch
  }
  return JSON.parse(out.replace(/,\s*([}\]])/g, '$1'))
}

/**
 * Validate settings/cloudflare.json against the approved parameter contract.
 * Returns the validated config (non-secret identifiers and URLs only).
 */
export function validateConfig(raw) {
  if (!isPlainObject(raw)) throw new DeployError('CONFIG', 'The parameter config must be a JSON object.')
  const errors = []
  const stringKeys = [
    'accountId',
    'workersDevSubdomain',
    'workerName',
    'workerUrl',
    'd1Name',
    'd1Id',
    'secretsStoreId',
    'verifyBaseUrl',
    'publicOrigin',
  ]
  for (const key of stringKeys) {
    if (!isNonEmptyString(raw[key])) errors.push(`${key} must be a non-empty string`)
  }
  if (isNonEmptyString(raw.accountId) && !/^[a-f0-9]{32}$/i.test(raw.accountId)) {
    errors.push('accountId must be a 32-character hexadecimal Cloudflare account id')
  }
  if (isNonEmptyString(raw.d1Id) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw.d1Id)) {
    errors.push('d1Id must be a UUID')
  }
  if (isNonEmptyString(raw.secretsStoreId) && !/^[a-f0-9]{32}$/i.test(raw.secretsStoreId)) {
    errors.push('secretsStoreId must be a 32-character hexadecimal id')
  }
  if (isNonEmptyString(raw.workersDevSubdomain) && !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(raw.workersDevSubdomain)) {
    errors.push('workersDevSubdomain must be a hostname label')
  }
  if (isNonEmptyString(raw.workerName) && !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(raw.workerName)) {
    errors.push('workerName must be a Worker name (lowercase letters, digits and hyphens)')
  }
  if (isNonEmptyString(raw.workerUrl) && !isHttpUrl(raw.workerUrl)) errors.push('workerUrl must be an http(s) URL')
  if (isNonEmptyString(raw.verifyBaseUrl) && !isHttpUrl(raw.verifyBaseUrl)) errors.push('verifyBaseUrl must be an http(s) URL')
  if (isNonEmptyString(raw.publicOrigin) && !isHttpUrl(raw.publicOrigin)) errors.push('publicOrigin must be an http(s) URL')
  if (isNonEmptyString(raw.accountId) && isNonEmptyString(raw.workersDevSubdomain) && isNonEmptyString(raw.workerName) && isHttpUrl(raw.workerUrl)) {
    try {
      const host = new URL(raw.workerUrl).hostname.toLowerCase()
      if (host !== `${raw.workerName}.${raw.workersDevSubdomain}.workers.dev`.toLowerCase()) {
        errors.push('workerUrl host must match workerName.workersDevSubdomain.workers.dev')
      }
    } catch {
      /* URL validity already reported above */
    }
  }

  if (!isPlainObject(raw.credentialRefs)) {
    errors.push('credentialRefs must be an object')
  } else {
    if (raw.credentialRefs.cloudflareApiToken !== APPROVED_CREDENTIAL_REFS.cloudflareApiToken) {
      errors.push(`credentialRefs.cloudflareApiToken must be the approved ref ${APPROVED_CREDENTIAL_REFS.cloudflareApiToken} (arbitrary environment reads are refused)`)
    }
    if (raw.credentialRefs.cloudflareAccountId !== APPROVED_CREDENTIAL_REFS.cloudflareAccountId) {
      errors.push(`credentialRefs.cloudflareAccountId must be the approved ref ${APPROVED_CREDENTIAL_REFS.cloudflareAccountId} (arbitrary environment reads are refused)`)
    }
  }
  if (!isPlainObject(raw.vault) || !isNonEmptyString(raw.vault.schemaPath)) {
    errors.push('vault.schemaPath must be a non-empty repository-relative path')
  } else {
    try {
      validateRelativePath(raw.vault.schemaPath, 'vault.schemaPath')
    } catch (error) {
      errors.push(error.message)
    }
  }
  if (raw.observability !== false) {
    errors.push('observability must be false (invitation tokens travel in request URL paths; invocation logging must stay off)')
  }
  if (errors.length > 0) {
    throw new DeployError('CONFIG', `Invalid parameter config:\n  - ${errors.join('\n  - ')}`)
  }
  return raw
}

/**
 * Build the Worker upload metadata from wrangler.jsonc, cross-checked against the
 * parameter config. Returns { mainRel, moduleName, compatibilityDate, bindings, metadata }.
 */
export function buildUploadMetadata(config, wrangler) {
  if (!isPlainObject(wrangler)) throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} must be a JSON object.`)
  const drift = (label, actual, expected) =>
    new DeployError(
      'CONFIG_DRIFT',
      `Parameter drift: ${WRANGLER_REL_PATH} ${label} is ${JSON.stringify(actual)} but settings/cloudflare.json says ${JSON.stringify(expected)}. Refusing to deploy; reconcile the two through owner review, then re-run.`
    )

  if (wrangler.name !== config.workerName) throw drift('name', wrangler.name, config.workerName)
  if (wrangler.observability && wrangler.observability.enabled === true) {
    throw new DeployError(
      'CONFIG_DRIFT',
      `${WRANGLER_REL_PATH} enables observability/invocation logging, but settings/cloudflare.json requires observability=false while invitation tokens travel in request URL paths. Refusing to deploy.`
    )
  }
  const mainRel = validateRelativePath(wrangler.main, `${WRANGLER_REL_PATH} main`, 'WRANGLER')
  const moduleName = path.posix.basename(mainRel)
  if (!/^[A-Za-z0-9._-]+$/.test(moduleName)) throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} main must name a single module file.`)
  if (!isNonEmptyString(wrangler.compatibility_date) || !/^\d{4}-\d{2}-\d{2}$/.test(wrangler.compatibility_date)) {
    throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} compatibility_date must be a YYYY-MM-DD date.`)
  }

  const bindings = []

  const d1Databases = Array.isArray(wrangler.d1_databases) ? wrangler.d1_databases : []
  if (d1Databases.length === 0) throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} must declare at least one d1_databases binding.`)
  for (const entry of d1Databases) {
    if (!isPlainObject(entry) || !isNonEmptyString(entry.binding) || !isNonEmptyString(entry.database_id) || !isNonEmptyString(entry.database_name)) {
      throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} d1_databases entries need binding, database_name and database_id.`)
    }
    if (entry.database_id !== config.d1Id) throw drift(`d1_databases[${entry.binding}].database_id`, entry.database_id, config.d1Id)
    if (entry.database_name !== config.d1Name) throw drift(`d1_databases[${entry.binding}].database_name`, entry.database_name, config.d1Name)
    bindings.push({ type: 'd1', name: entry.binding, id: config.d1Id })
  }

  const secretsStore = Array.isArray(wrangler.secrets_store_secrets) ? wrangler.secrets_store_secrets : []
  for (const entry of secretsStore) {
    if (!isPlainObject(entry) || !isNonEmptyString(entry.binding) || !isNonEmptyString(entry.store_id) || !isNonEmptyString(entry.secret_name)) {
      throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} secrets_store_secrets entries need binding, store_id and secret_name (bindings by reference only; no values).`)
    }
    if (entry.store_id !== config.secretsStoreId) throw drift(`secrets_store_secrets[${entry.binding}].store_id`, entry.store_id, config.secretsStoreId)
    bindings.push({ type: 'secrets_store_secret', name: entry.binding, store_id: config.secretsStoreId, secret_name: entry.secret_name })
  }

  // Plain vars: wrangler.jsonc may declare additional vars; the parameter config is the
  // source of truth for VERIFY_BASE_URL and PUBLIC_ORIGIN and a conflicting literal fails closed.
  const declaredVars = isPlainObject(wrangler.vars) ? wrangler.vars : {}
  for (const [name, value] of Object.entries(declaredVars)) {
    if (typeof value !== 'string') throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} vars.${name} must be a plain string.`)
  }
  if (declaredVars.VERIFY_BASE_URL !== undefined && declaredVars.VERIFY_BASE_URL !== config.verifyBaseUrl) {
    throw drift('vars.VERIFY_BASE_URL', declaredVars.VERIFY_BASE_URL, config.verifyBaseUrl)
  }
  if (declaredVars.PUBLIC_ORIGIN !== undefined && declaredVars.PUBLIC_ORIGIN !== config.publicOrigin) {
    throw drift('vars.PUBLIC_ORIGIN', declaredVars.PUBLIC_ORIGIN, config.publicOrigin)
  }
  const vars = { ...declaredVars, VERIFY_BASE_URL: config.verifyBaseUrl }
  if (isNonEmptyString(config.publicOrigin)) vars.PUBLIC_ORIGIN = config.publicOrigin
  for (const [name, text] of Object.entries(vars)) bindings.push({ type: 'plain_text', name, text })

  const metadata = {
    main_module: moduleName,
    compatibility_date: wrangler.compatibility_date,
    bindings,
  }
  return { mainRel, moduleName, compatibilityDate: wrangler.compatibility_date, bindings, metadata }
}

/** Strip full-line SQL comments and split the migration into statements (legacy behaviour). */
export function splitMigrationStatements(sqlText) {
  return String(sqlText)
    .replace(/^\s*--.*$/gm, '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
}

function loadConfig(paths, { cwd, configOverride }) {
  let configAbs
  let configLabel
  if (isNonEmptyString(configOverride)) {
    configLabel = configOverride
    configAbs = path.resolve(cwd, configOverride)
  } else {
    configLabel = DEFAULT_CONFIG_REL_PATH
    configAbs = paths.configPath
  }
  let text
  try {
    text = fs.readFileSync(configAbs, 'utf8')
  } catch {
    throw new DeployError('CONFIG', `Parameter config ${configLabel} is missing or unreadable. The approved parameter source is ${DEFAULT_CONFIG_REL_PATH} (see docs/APPLICATION_STRUCTURE.md).`)
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new DeployError('CONFIG', `Parameter config ${configLabel} is not valid JSON.`)
  }
  const config = validateConfig(parsed)
  return { config, configLabel }
}

/**
 * Load and validate every local input needed to plan/execute a deployment.
 * Reads only local, non-secret inputs: the parameter config, the vault schema,
 * wrangler.jsonc, the migration SQL and the Worker module source.
 */
export function prepareDeployment({ rootDir = REPO_ROOT, cwd = process.cwd(), configOverride = null } = {}) {
  const paths = servicePaths(rootDir)
  const { config, configLabel } = loadConfig(paths, { cwd, configOverride })

  const vault = resolveInside(rootDir, config.vault.schemaPath, 'vault.schemaPath')

  let wranglerText
  try {
    wranglerText = fs.readFileSync(paths.wranglerPath, 'utf8')
  } catch {
    throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} is missing or unreadable.`)
  }
  let wrangler
  try {
    wrangler = parseJsonc(wranglerText)
  } catch {
    throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} is not valid JSONC.`)
  }
  const upload = buildUploadMetadata(config, wrangler)

  const migration = resolveInside(paths.serviceDir, 'migrations/0001_init.sql', 'migration path', 'WRANGLER')
  let migrationSql
  try {
    migrationSql = fs.readFileSync(migration.abs, 'utf8')
  } catch {
    throw new DeployError('MIGRATION', `${MIGRATION_REL_PATH} is missing or unreadable.`)
  }
  const statements = splitMigrationStatements(migrationSql)
  if (statements.length === 0) throw new DeployError('MIGRATION', `${MIGRATION_REL_PATH} contains no SQL statements.`)

  const main = resolveInside(paths.serviceDir, upload.mainRel, `${WRANGLER_REL_PATH} main`, 'WRANGLER')
  let source
  try {
    source = fs.readFileSync(main.abs, 'utf8')
  } catch {
    throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} main (${upload.mainRel}) is missing or unreadable.`)
  }
  if (!isNonEmptyString(source)) throw new DeployError('WRANGLER', `${WRANGLER_REL_PATH} main (${upload.mainRel}) is empty.`)

  return {
    rootDir,
    paths,
    config,
    configLabel,
    wrangler,
    upload,
    vault,
    migration: { abs: migration.abs, rel: MIGRATION_REL_PATH, statements },
    source,
    sourceBytes: Buffer.byteLength(source, 'utf8'),
    wranglerRel: WRANGLER_REL_PATH,
  }
}

function readVaultState(vault) {
  try {
    const stat = fs.statSync(vault.abs)
    if (!stat.isFile()) return { ready: false, detail: `${vault.rel} is not a regular file` }
    const parsed = JSON.parse(fs.readFileSync(vault.abs, 'utf8'))
    if (!isPlainObject(parsed) || Object.keys(parsed).length === 0) {
      return { ready: false, detail: `${vault.rel} is empty or not a JSON object` }
    }
    return { ready: true, detail: `${vault.rel} present (host vault_status must also report operational)` }
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        ready: false,
        detail: `${vault.rel} is absent — owner must initialize the dependency-hygiene vault (vault_init under human approval); vaultReady is false until then`,
      }
    }
    return { ready: false, detail: `${vault.rel} could not be read as a vault schema` }
  }
}

/**
 * Readiness gate: vault schema present and parseable; both allowlisted credential
 * refs present in the process environment; the account ref agrees with the config.
 * Never returns or logs credential values. Presence is all that is inspected here.
 */
export function evaluateReadiness(prepared, env = process.env) {
  const { config, vault } = prepared
  const refs = config.credentialRefs
  const tokenRef = refs.cloudflareApiToken
  const accountRef = refs.cloudflareAccountId
  const tokenPresent = isNonEmptyString(env ? env[tokenRef] : undefined)
  const accountRaw = env ? env[accountRef] : undefined
  const accountPresent = isNonEmptyString(accountRaw)
  const accountMatches = accountPresent && String(accountRaw).trim() === config.accountId
  const vaultState = readVaultState(vault)
  const reasons = []
  if (!vaultState.ready) reasons.push(`vault readiness absent: ${vaultState.detail}`)
  if (!tokenPresent) {
    reasons.push(`required credential ref ${tokenRef} is not set in the process environment — the approved host wrapper / credential seam must supply it`)
  }
  if (!accountPresent) {
    reasons.push(`required credential ref ${accountRef} is not set in the process environment — the approved host wrapper / credential seam must supply it`)
  } else if (!accountMatches) {
    reasons.push(`required credential ref ${accountRef} does not match the configured accountId in ${DEFAULT_CONFIG_REL_PATH}; refusing to target a different account`)
  }
  return {
    ready: reasons.length === 0,
    vaultReady: vaultState.ready,
    vaultDetail: vaultState.detail,
    tokenPresent,
    accountPresent,
    accountMatches,
    refs: { cloudflareApiToken: tokenRef, cloudflareAccountId: accountRef },
    reasons,
  }
}

function notReadyMessage(readiness) {
  const lines = ['STOP: credential/vault readiness is absent:']
  for (const reason of readiness.reasons) lines.push(`  - ${reason}`)
  lines.push('')
  lines.push('Stop and route credential readiness through the owner-only vault / host seam:')
  lines.push(`  1. Owner enters/confirms ${APPROVED_CREDENTIAL_REFS.cloudflareApiToken} (deployment scopes) and ${APPROVED_CREDENTIAL_REFS.cloudflareAccountId} in the owner-only Vault secure Host window; agents see only set/not-set metadata.`)
  lines.push('  2. Owner initializes the dependency-hygiene vault so vault/watchdog-schema.json exists (vault_init under human approval); until then vaultReady is false.')
  lines.push('  3. The approved host wrapper injects the two credential refs into this process environment for one run and revokes the short-lived token in its own finally (token id only).')
  lines.push('  4. Do NOT read a host secrets/parameter file, do NOT use an admin key, and do NOT export credential values into a shell, a file, or chat.')
  lines.push('Re-run after the owner/host session reports readiness. The deployed service stays live-only (no messaging) while remediation is in progress.')
  return lines.join('\n')
}

/** Ordered deployment plan for dry-run output. No network access. */
export function buildOrderedPlan(prepared) {
  const { config, upload, migration, sourceBytes } = prepared
  const auth = `${config.credentialRefs.cloudflareApiToken}, ${config.credentialRefs.cloudflareAccountId}`
  const secretBindings = upload.bindings.filter((binding) => binding.type === 'secrets_store_secret')
  const d1Bindings = upload.bindings.filter((binding) => binding.type === 'd1')
  const plainBindings = upload.bindings.filter((binding) => binding.type === 'plain_text')
  const bindingSummary = [
    ...d1Bindings.map((binding) => `D1 ${binding.name} -> ${config.d1Id}`),
    ...secretBindings.map((binding) => `Secrets Store ${binding.name} -> store ${binding.store_id} / secret ${binding.secret_name} (by reference)`),
    ...plainBindings.map((binding) => `plain ${binding.name}=${binding.text}`),
  ].join('; ')
  return [
    {
      title: 'Readiness preflight (local only, no network)',
      detail: `require vault schema ${prepared.vault.rel} to exist and parse; require credential refs ${auth} to be set by the approved host wrapper / credential seam; require ${config.credentialRefs.cloudflareAccountId} to equal the configured accountId; validate wrangler.jsonc against settings/cloudflare.json (no drift); refuse otherwise with exit code 2.`,
    },
    {
      title: 'Resolve the D1 database (Cloudflare API)',
      detail: `GET /accounts/${config.accountId}/d1/database?per_page=100; require the configured database ${config.d1Name} (${config.d1Id}). Fail closed on drift, absence, or refused D1 access (known Cloudflare API-token quirk on /d1/database; route the D1 step through the approved host route / Watchdog admin runner when active). This tool does not auto-create or auto-adopt a database.`,
    },
    {
      title: 'Apply the D1 migration (Cloudflare API)',
      detail: `POST /accounts/${config.accountId}/d1/database/${config.d1Id}/query once per statement: ${migration.statements.length} statements from ${MIGRATION_REL_PATH} (full-line comments stripped, split on ';'; idempotent IF NOT EXISTS DDL).`,
    },
    {
      title: 'Upload the Worker (Cloudflare API)',
      detail: `PUT /accounts/${config.accountId}/workers/scripts/${config.workerName} as multipart/form-data from services/account-service/${upload.mainRel} (${sourceBytes} bytes; main_module ${upload.moduleName}; compatibility_date ${upload.compatibilityDate}); ${upload.bindings.length} bindings — ${bindingSummary}. Bindings are by reference; no secret values are placed in the upload; observability logging is not enabled.`,
    },
    {
      title: 'Enable the workers.dev subdomain (Cloudflare API)',
      detail: `POST /accounts/${config.accountId}/workers/scripts/${config.workerName}/subdomain {"enabled":true} for ${config.workerName}.${config.workersDevSubdomain}.workers.dev (logged; non-fatal if it is already enabled).`,
    },
    {
      title: 'Run live non-messaging checks',
      detail: `against ${config.workerUrl}: GET /api/health -> 200 {"ok":true,"db":"ok"}; GET /api/me unauthenticated -> 401; GET /api/invite/not-a-real-token -> 404; POST /api/auth/otp/start with malformed JSON -> 400. Health is retried up to ${MAX_LIVE_ATTEMPTS} times, ${LIVE_RETRY_DELAY_MS} ms apart. No real SMS, email, invitation, or signup Worker call is made.`,
    },
    {
      title: 'Write the deployment record',
      detail: `write ${RESULT_REL_PATH} only after migration, upload and all live checks pass; record account/worker/D1 ids, statement count, live checks, credential ref NAMES only, a host-wrapper teardown marker and a UTC timestamp. A leak guard refuses to write if the credential value would appear. The previous verified record is left untouched on failure.`,
    },
    {
      title: 'Credential teardown (finally)',
      detail: `in finally (success or failure), release the in-process credential reference and log that teardown happened — never a value. Token issuance and revocation (short-lived token revoked in finally, token id only) are owned by the approved host wrapper / credential seam; this tool never mints tokens and never revokes the owner-configured credential.`,
    },
  ]
}

function formatPlan(prepared, readiness, mode) {
  const { config, paths } = prepared
  const lines = []
  lines.push(
    mode === 'apply'
      ? 'AI OS account-service deployment — APPLY (approved host route only)'
      : 'AI OS account-service deployment — DRY RUN (default; no network calls, no changes)'
  )
  lines.push(`Parameter source: ${prepared.configLabel}`)
  lines.push(
    `Target: accountId=${config.accountId} workerName=${config.workerName} workerUrl=${config.workerUrl} d1=${config.d1Name} (${config.d1Id}) secretsStoreId=${config.secretsStoreId} verifyBaseUrl=${config.verifyBaseUrl} publicOrigin=${config.publicOrigin} observability=${String(config.observability)}`
  )
  lines.push(`Worker config: ${prepared.wranglerRel} (cross-checked against the parameter source)`)
  lines.push(`Migration: ${prepared.migration.rel} (${prepared.migration.statements.length} statements)`)
  lines.push('')
  lines.push('Ordered plan:')
  buildOrderedPlan(prepared).forEach((step, index) => {
    lines.push(`  ${index + 1}. ${step.title}`)
    lines.push(`     ${step.detail}`)
  })
  lines.push('')
  lines.push('Required credential refs (names only; values are never read from files or printed):')
  lines.push(`  - ${readiness.refs.cloudflareApiToken}: ${readiness.tokenPresent ? 'SET in the process environment' : 'NOT SET — the approved host wrapper must supply it'}`)
  lines.push(
    `  - ${readiness.refs.cloudflareAccountId}: ${
      readiness.accountPresent
        ? readiness.accountMatches
          ? 'SET and matches the configured accountId'
          : 'SET but does NOT match the configured accountId'
        : 'NOT SET — the approved host wrapper must supply it'
    }`
  )
  lines.push('')
  lines.push(`Vault readiness: ${readiness.vaultReady ? 'READY' : 'NOT READY'} — ${readiness.vaultDetail}`)
  lines.push(`Overall readiness: ${readiness.ready ? 'READY' : 'NOT READY'}`)
  if (paths.rootDir !== REPO_ROOT) lines.push('Note: running against a fixture/alternate root (tests or diagnostics only).')
  return lines.join('\n')
}

function errorText(json) {
  if (Array.isArray(json && json.errors)) {
    return json.errors
      .map((entry) => (entry && entry.message) || JSON.stringify(entry))
      .filter(Boolean)
      .slice(0, 3)
      .join('; ')
  }
  return ''
}

function makeSafeLogger(log, tokenBox) {
  return (message) => {
    const text = String(message)
    if (tokenBox.value !== '' && text.includes(tokenBox.value)) {
      throw new DeployError('CREDENTIAL_LEAK_GUARD', 'Refusing to emit a log line that contains a credential value.')
    }
    log(text)
  }
}

async function cfRequest({ fetchImpl, token, pathname, method = 'GET', body, form }) {
  const headers = { authorization: 'Bearer ' + token }
  let payload
  if (form) payload = form
  else if (body !== undefined) {
    headers['content-type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let response
  try {
    response = await fetchImpl(CLOUDFLARE_API_BASE + pathname, { method, headers, body: payload, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  } catch (error) {
    throw new DeployError('NETWORK', `${method} ${pathname} failed before a response: ${error instanceof Error ? error.message : String(error)}`)
  }
  const json = await response.json().catch(() => ({}))
  if (!response.ok || json.success === false) {
    const detail = errorText(json)
    const error = new DeployError(
      response.status === 401 || response.status === 403 ? 'CF_AUTH' : 'CF_API',
      `${method} ${pathname} -> HTTP ${response.status}${detail ? ': ' + detail : ''}`
    )
    error.status = response.status
    throw error
  }
  return json.result
}

const D1_ROUTE_GUIDANCE =
  'Known Cloudflare API-token quirk: scoped/minted tokens can receive HTTP 401 on /d1/database even with D1 Read/Write. Failing closed before any mutation. Stop and route the D1 step through the approved host route (owner-only vault / credential seam, or the Watchdog admin runner when active), or supply a deployment route confirmed for D1 access. Do not reintroduce an admin key or read a host secrets/parameter file.'

async function resolveD1({ fetchImpl, token, config, log }) {
  let list
  try {
    list = await cfRequest({ fetchImpl, token, pathname: `/accounts/${config.accountId}/d1/database?per_page=100` })
  } catch (error) {
    if (error instanceof DeployError && error.code === 'CF_AUTH') {
      throw new DeployError('D1_ROUTE_UNAVAILABLE', `D1 REST access was refused (${error.message}). ${D1_ROUTE_GUIDANCE}`)
    }
    throw error
  }
  const rows = Array.isArray(list) ? list : []
  const byId = rows.find((db) => db && (db.uuid || db.id) === config.d1Id)
  if (byId) {
    if (byId.name !== config.d1Name) {
      throw new DeployError(
        'D1_DRIFT',
        `Configured D1 id ${config.d1Id} is named ${JSON.stringify(byId.name)} but settings/cloudflare.json says ${JSON.stringify(config.d1Name)}. Refusing to proceed; reconcile through owner review.`
      )
    }
    log(`[apply] D1 resolved: ${config.d1Name} (${config.d1Id}); no database was created`)
    return { id: config.d1Id, name: config.d1Name, created: false }
  }
  const byName = rows.find((db) => db && db.name === config.d1Name)
  if (byName) {
    throw new DeployError(
      'D1_DRIFT',
      `A D1 database named ${JSON.stringify(config.d1Name)} exists with id ${byName.uuid || byName.id}, which differs from the configured d1Id ${config.d1Id}. Refusing to proceed; record the intended id in settings/cloudflare.json and wrangler.jsonc through owner review.`
    )
  }
  throw new DeployError(
    'D1_NOT_FOUND',
    `Configured D1 database ${config.d1Name} (${config.d1Id}) was not found in account ${config.accountId}. This tool does not auto-create or auto-adopt databases; create the reviewed database through the approved host route, record its id in settings/cloudflare.json and wrangler.jsonc, and re-run.`
  )
}

async function applyMigration({ fetchImpl, token, config, statements, log }) {
  let applied = 0
  for (let index = 0; index < statements.length; index += 1) {
    let result
    try {
      result = await cfRequest({
        fetchImpl,
        token,
        pathname: `/accounts/${config.accountId}/d1/database/${config.d1Id}/query`,
        method: 'POST',
        body: { sql: statements[index] },
      })
    } catch (error) {
      if (error instanceof DeployError && error.code === 'CF_AUTH') {
        throw new DeployError(
          'D1_ROUTE_UNAVAILABLE',
          `D1 migration query ${index + 1}/${statements.length} was refused (${error.message}); ${applied}/${statements.length} statements had been applied. ${D1_ROUTE_GUIDANCE}`
        )
      }
      throw error
    }
    if (Array.isArray(result) && result.some((entry) => entry && entry.success === false)) {
      const detail = result
        .map((entry) => entry && entry.error)
        .filter(Boolean)
        .slice(0, 3)
        .join('; ')
      throw new DeployError(
        'MIGRATION_FAILED',
        `Migration statement ${index + 1}/${statements.length} failed${detail ? ': ' + detail : ' (unknown error)'}. Applied ${applied}/${statements.length} statements; fix the migration/D1 state before retrying.`
      )
    }
    applied += 1
    log(`[apply] migration statement ${applied}/${statements.length} applied`)
  }
  return applied
}

async function uploadWorker({ fetchImpl, token, config, prepared, log }) {
  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify(prepared.upload.metadata)], { type: 'application/json' }))
  form.append(prepared.upload.moduleName, new Blob([prepared.source], { type: 'application/javascript+module' }), prepared.upload.moduleName)
  const uploaded = await cfRequest({
    fetchImpl,
    token,
    pathname: `/accounts/${config.accountId}/workers/scripts/${encodeURIComponent(config.workerName)}`,
    method: 'PUT',
    form,
  })
  log(`[apply] Worker uploaded: ${config.workerName}${uploaded && uploaded.etag ? ' etag=' + uploaded.etag : ''}`)
  return uploaded || {}
}

async function enableWorkersDev({ fetchImpl, token, config, log }) {
  try {
    await cfRequest({
      fetchImpl,
      token,
      pathname: `/accounts/${config.accountId}/workers/scripts/${encodeURIComponent(config.workerName)}/subdomain`,
      method: 'POST',
      body: { enabled: true },
    })
    log(`[apply] workers.dev subdomain enable: ok (${config.workerName}.${config.workersDevSubdomain}.workers.dev)`)
    return true
  } catch (error) {
    log(`[apply] workers.dev subdomain enable: failed (${error instanceof Error ? error.message : String(error)}); continuing to live checks (the route may already be enabled)`)
    return false
  }
}

async function oneCheck(label, url, init, fetchImpl) {
  try {
    const response = await fetchImpl(url, { ...(init || {}), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    const text = await response.text()
    let body = text
    try {
      body = JSON.parse(text)
    } catch {
      /* keep the text form */
    }
    return { label, status: response.status, body: typeof body === 'string' ? body.slice(0, 200) : body }
  } catch (error) {
    return { label, error: error instanceof Error ? error.message : String(error) }
  }
}

/** Expected outcomes of the four non-messaging live probes (no SMS/email/invite). */
export function evaluateLiveChecks(checks) {
  const byLabel = new Map((Array.isArray(checks) ? checks : []).map((check) => [check && check.label, check]))
  const failures = []
  const describe = (check) => {
    if (!check) return 'missing'
    if (check.error) return `error ${check.error}`
    return JSON.stringify({ status: check.status, body: check.body })
  }
  const health = byLabel.get('health')
  if (!health || health.error || health.status !== 200 || !health.body || health.body.ok !== true || health.body.db !== 'ok') {
    failures.push(`health expected 200 {"ok":true,"db":"ok"}, got ${describe(health)}`)
  }
  const me = byLabel.get('me-unauth')
  if (!me || me.error || me.status !== 401) failures.push(`me-unauth expected 401, got ${describe(me)}`)
  const invite = byLabel.get('invalid-invite')
  if (!invite || invite.error || invite.status !== 404) failures.push(`invalid-invite expected 404, got ${describe(invite)}`)
  const malformed = byLabel.get('malformed-json')
  if (!malformed || malformed.error || malformed.status !== 400) failures.push(`malformed-json expected 400, got ${describe(malformed)}`)
  return { ok: failures.length === 0, failures }
}

async function runLiveChecks({ config, fetchImpl, log, sleep, liveAttempts, liveRetryDelayMs }) {
  const base = config.workerUrl.replace(/\/+$/, '')
  const attempts = Number.isInteger(liveAttempts) && liveAttempts > 0 ? liveAttempts : MAX_LIVE_ATTEMPTS
  let checks = []
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    checks = [
      await oneCheck('health', `${base}/api/health`, undefined, fetchImpl),
      await oneCheck('me-unauth', `${base}/api/me`, undefined, fetchImpl),
      await oneCheck('invalid-invite', `${base}/api/invite/not-a-real-token`, undefined, fetchImpl),
      await oneCheck('malformed-json', `${base}/api/auth/otp/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"phone":' }, fetchImpl),
    ]
    const health = checks[0]
    if (health && !health.error && health.status === 200 && health.body && health.body.ok === true && health.body.db === 'ok') break
    if (attempt < attempts) await sleep(liveRetryDelayMs)
  }
  const verdict = evaluateLiveChecks(checks)
  log(`[apply] live checks: ${verdict.ok ? 'pass' : 'FAIL'} (${checks.map((check) => `${check.label}=${check.error ? 'error' : check.status}`).join(', ')})`)
  if (!verdict.ok) {
    throw new DeployError(
      'LIVE_CHECKS_FAILED',
      `Live non-messaging checks did not pass: ${verdict.failures.join('; ')}. ${RESULT_REL_PATH} was not overwritten; the previous verified record remains.`
    )
  }
  return checks
}

function writeDeploymentResult({ paths, result, tokenBox, log }) {
  const text = JSON.stringify(result, null, 2) + '\n'
  if (tokenBox.value !== '' && text.includes(tokenBox.value)) {
    throw new DeployError('CREDENTIAL_LEAK_GUARD', `Refusing to write ${RESULT_REL_PATH}: a credential value was about to be persisted.`)
  }
  fs.writeFileSync(paths.resultPath, text)
  log(`[apply] wrote ${RESULT_REL_PATH} (no credential values)`)
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Execute the deployment with the supplied environment/transport. Used by runCli and
 * directly by tests with an injected in-memory transport; never called by dry-run.
 */
export async function executeDeployment(prepared, options = {}) {
  const {
    env = process.env,
    fetchImpl = globalThis.fetch,
    log = (...args) => console.log(...args),
    now = () => new Date(),
    sleep = defaultSleep,
    liveAttempts = MAX_LIVE_ATTEMPTS,
    liveRetryDelayMs = LIVE_RETRY_DELAY_MS,
  } = options
  const { config, paths } = prepared
  const readiness = evaluateReadiness(prepared, env)
  if (!readiness.ready) throw new DeployError('NOT_READY', notReadyMessage(readiness))
  const refs = config.credentialRefs
  const tokenBox = { value: String(env[refs.cloudflareApiToken]).trim() }
  const accountId = String(env[refs.cloudflareAccountId]).trim()
  const safeLog = makeSafeLogger(log, tokenBox)
  try {
    safeLog(`[apply] readiness: vault schema ${prepared.vault.rel} present; credential refs ${refs.cloudflareApiToken} and ${refs.cloudflareAccountId} supplied by the process environment (values not printed)`)
    if (accountId !== config.accountId) {
      throw new DeployError('ACCOUNT_MISMATCH', `The ${refs.cloudflareAccountId} credential ref does not match the configured accountId. Refusing to target a different account.`)
    }

    const d1 = await resolveD1({ fetchImpl, token: tokenBox.value, config, log: safeLog })
    const applied = await applyMigration({ fetchImpl, token: tokenBox.value, config, statements: prepared.migration.statements, log: safeLog })
    await uploadWorker({ fetchImpl, token: tokenBox.value, config, prepared, log: safeLog })
    const subdomainEnabled = await enableWorkersDev({ fetchImpl, token: tokenBox.value, config, log: safeLog })
    const checks = await runLiveChecks({ config, fetchImpl, log: safeLog, sleep, liveAttempts, liveRetryDelayMs })

    const result = {
      accountId: config.accountId,
      workerName: config.workerName,
      workerUrl: config.workerUrl,
      d1: { id: d1.id, name: d1.name, created: d1.created },
      migrationStatements: applied,
      subdomainEnabled,
      live: checks,
      credentialRefs: [refs.cloudflareApiToken, refs.cloudflareAccountId],
      credentialTeardown: 'host-wrapper',
      at: now().toISOString(),
    }
    writeDeploymentResult({ paths, result, tokenBox, log: safeLog })
    return result
  } finally {
    // Legacy parity: teardown runs in finally on success and failure. The legacy tool
    // minted a token from an admin key and revoked it here; that is deliberately gone.
    // The approved host wrapper owns issuance/revocation of the short-lived credential.
    tokenBox.value = ''
    try {
      log('[apply] credential teardown (finally): in-process credential reference released; token revocation is owned by the approved host wrapper / credential seam (the tool never mints tokens and never revokes the owner-configured credential).')
    } catch {
      /* never let logging mask a deployment error */
    }
  }
}

/** Parse CLI arguments. Throws DeployError('USAGE') on invalid combinations. */
export function parseArgs(argv = []) {
  const args = { mode: 'dry-run', explicitMode: null, config: null, help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') {
      args.help = true
    } else if (arg === '--dry-run' || arg === '--apply') {
      const mode = arg === '--apply' ? 'apply' : 'dry-run'
      if (args.explicitMode && args.explicitMode !== mode) throw new DeployError('USAGE', '--dry-run and --apply cannot be combined.')
      args.explicitMode = mode
      args.mode = mode
    } else if (arg === '--config' || arg.startsWith('--config=')) {
      let value
      if (arg.startsWith('--config=')) value = arg.slice('--config='.length)
      else {
        index += 1
        value = argv[index]
      }
      if (!isNonEmptyString(value)) throw new DeployError('USAGE', '--config requires a path.')
      args.config = value
    } else {
      throw new DeployError('USAGE', `Unknown argument: ${arg}`)
    }
  }
  return args
}

/**
 * CLI entry. Returns an exit code (0 success/ready, 1 error, 2 not ready/refused).
 * `options` is injectable for tests (env, fetchImpl, rootDir, cwd, log, sleep, ...).
 */
export async function runCli(argv = [], options = {}) {
  const {
    env = process.env,
    fetchImpl = globalThis.fetch,
    rootDir = REPO_ROOT,
    cwd = process.cwd(),
    log = (...args) => console.log(...args),
    errorLog = (...args) => console.error(...args),
    now = () => new Date(),
    sleep = defaultSleep,
    liveAttempts = MAX_LIVE_ATTEMPTS,
    liveRetryDelayMs = LIVE_RETRY_DELAY_MS,
  } = options

  let args
  try {
    args = parseArgs(argv)
  } catch (error) {
    errorLog(`error: ${error instanceof Error ? error.message : String(error)}`)
    errorLog('')
    errorLog(USAGE)
    return 1
  }
  if (args.help) {
    log(USAGE)
    return 0
  }

  try {
    const prepared = prepareDeployment({ rootDir, cwd, configOverride: args.config })
    const readiness = evaluateReadiness(prepared, env)
    log(formatPlan(prepared, readiness, args.mode))
    if (!readiness.ready) {
      log('')
      log(notReadyMessage(readiness))
      return 2
    }
    if (args.mode === 'dry-run') {
      log('')
      log('DRY RUN complete: no network calls were made and no changes were written. Apply only through the approved host wrapper / credential seam with --apply.')
      return 0
    }
    log('')
    await executeDeployment(prepared, { env, fetchImpl, log, now, sleep, liveAttempts, liveRetryDelayMs })
    log('')
    log(`APPLY complete: ${prepared.config.workerName} deployed and live-checked; record written to ${RESULT_REL_PATH}.`)
    return 0
  } catch (error) {
    if (error instanceof DeployError && error.code === 'NOT_READY') {
      log('')
      log(error.message)
      return 2
    }
    errorLog(`error: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }
}

function isMainModule() {
  if (!process.argv[1]) return false
  try {
    const invoked = fs.realpathSync(path.resolve(process.argv[1]))
    const self = fs.realpathSync(fileURLToPath(import.meta.url))
    return process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self
  } catch {
    return false
  }
}

if (isMainModule()) {
  process.exitCode = await runCli(process.argv.slice(2))
}
