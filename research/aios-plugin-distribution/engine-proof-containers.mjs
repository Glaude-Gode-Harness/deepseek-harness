#!/usr/bin/env node
/**
 * node:sqlite engine proof for the T-866 / REP-020 Container, containers-document
 * and connection OAuth/allowedTools contracts.
 *
 * Zero dependencies (Node builtins only; no Ajv, no network, no writes). It:
 *   1. builds representative records with the real runtime validators
 *      (lib/containers.js normalizeContainerRecord/validateContainersDocument and
 *      index.js normalizeStoredConnection/validateConnectionDocument);
 *   2. validates them against the three authoritative JSON Schemas under
 *      spec/schemas/aios-plugin-distribution/ with a small draft 2020-12 subset
 *      validator that fails closed on any keyword it does not implement;
 *   3. applies migrations 0001 and 0002 on the real node:sqlite engine, inserts the
 *      runtime-shaped rows, reads them back, rebuilds the documents and re-validates
 *      them, and confirms the SQL CHECK / FOREIGN KEY guards reject bad rows;
 *   4. rolls back 0002 then 0001 and asserts zero application tables remain.
 *
 * Output is a single deterministic JSON line with repository-relative names only
 * (no host paths). Exit code 0 only when every assertion holds.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

import {
  CONTAINER_SCHEMA,
  applyContainerChange,
  initialContainersDocument,
  validateContainersDocument,
} from '../../lib/containers.js'
import {
  buildStoredConnection,
  normalizeStoredConnection,
  validateConnectionDocument,
} from '../../index.js'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const SCHEMA_DIR = 'spec/schemas/aios-plugin-distribution'
const MIGRATION_DIR = `${SCHEMA_DIR}/migrations`
const NOW = '2026-12-30T23:30:00.000Z'

const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const readJson = (relative) => JSON.parse(read(relative))
const clone = (value) => JSON.parse(JSON.stringify(value))
const stable = (value) => JSON.stringify(value)

// ---------------------------------------------------------------------------
// Minimal draft 2020-12 subset validator (dependency-free, fails closed on
// unknown keywords). Supports the keywords the three schemas use.
// ---------------------------------------------------------------------------
const ANNOTATIONS = new Set(['$schema', '$id', 'title', 'description', '$comment', '$defs', 'format', 'default', 'examples'])
const KEYWORDS = new Set(['$ref', 'type', 'required', 'properties', 'additionalProperties', 'const', 'enum', 'pattern', 'minLength', 'maxLength', 'minimum', 'maximum', 'minItems', 'maxItems', 'uniqueItems', 'items', 'anyOf', 'allOf', 'if', 'then', 'else'])

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const joinPath = (base, key) => (base ? `${base}.${key}` : key)
const indexPath = (base, index) => (base ? `${base}[${index}]` : `[${index}]`)

function matchesType(value, type) {
  switch (type) {
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'object': return isObject(value)
    case 'array': return Array.isArray(value)
    case 'null': return value === null
    default: throw new Error(`unsupported schema type "${type}"`)
  }
}

function resolvePointer(document, ref) {
  let node = document
  for (const rawToken of ref.slice(2).split('/')) {
    const token = rawToken.replace(/~1/g, '/').replace(/~0/g, '~')
    if (node === null || typeof node !== 'object' || !(token in node)) throw new Error(`unresolved schema $ref: ${ref}`)
    node = node[token]
  }
  return node
}

function deref(ref, root, registry) {
  if (ref.startsWith('#/')) return { schema: resolvePointer(root, ref), root }
  const key = ref.split('/').pop()
  const document = registry[key] || registry[ref]
  if (document === undefined) throw new Error(`unresolved schema $ref: ${ref}`)
  return { schema: document, root: document }
}

function validateNode(value, schema, root, registry, at, out) {
  if (schema === true) return
  if (schema === false) { out.push({ path: at, message: 'is not allowed' }); return }
  if (!isObject(schema)) { out.push({ path: at, message: 'schema node must be an object or boolean' }); return }
  for (const key of Object.keys(schema)) {
    if (!ANNOTATIONS.has(key) && !KEYWORDS.has(key)) throw new Error(`unsupported schema keyword "${key}" at ${at || '(root)'}`)
  }
  if (typeof schema.$ref === 'string') {
    const target = deref(schema.$ref, root, registry)
    validateNode(value, target.schema, target.root, registry, at, out)
    return
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    if (!types.some((type) => matchesType(value, type))) {
      out.push({ path: at, message: `must be of type ${types.join(' or ')}` })
      return
    }
  }
  if ('const' in schema && value !== schema.const) out.push({ path: at, message: `must equal ${JSON.stringify(schema.const)}` })
  if (Array.isArray(schema.enum) && !schema.enum.some((entry) => entry === value)) {
    out.push({ path: at, message: `must be one of ${schema.enum.map((entry) => JSON.stringify(entry)).join(', ')}` })
  }
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) out.push({ path: at, message: `must be at least ${schema.minLength} character(s)` })
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) out.push({ path: at, message: `must be at most ${schema.maxLength} character(s)` })
    if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(value)) out.push({ path: at, message: `must match pattern ${schema.pattern}` })
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (typeof schema.minimum === 'number' && !(value >= schema.minimum)) out.push({ path: at, message: `must be at least ${schema.minimum}` })
    if (typeof schema.maximum === 'number' && !(value <= schema.maximum)) out.push({ path: at, message: `must be at most ${schema.maximum}` })
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) out.push({ path: at, message: `must contain at least ${schema.minItems} item(s)` })
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) out.push({ path: at, message: `must contain at most ${schema.maxItems} item(s)` })
    if (schema.uniqueItems === true) {
      const seen = new Set()
      for (const item of value) {
        const key = stable(item)
        if (seen.has(key)) { out.push({ path: at, message: 'must not contain duplicate items' }); break }
        seen.add(key)
      }
    }
    if (schema.items !== undefined) value.forEach((item, index) => validateNode(item, schema.items, root, registry, indexPath(at, index), out))
  }
  if (isObject(value)) {
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in value)) out.push({ path: joinPath(at, key), message: 'is required' })
      }
    }
    const properties = isObject(schema.properties) ? schema.properties : {}
    if (schema.additionalProperties !== undefined) {
      for (const key of Object.keys(value)) {
        if (key in properties) continue
        if (schema.additionalProperties === false) out.push({ path: joinPath(at, key), message: 'is not an allowed property' })
        else if (schema.additionalProperties === true) continue
        else validateNode(value[key], schema.additionalProperties, root, registry, joinPath(at, key), out)
      }
    }
    for (const [key, sub] of Object.entries(properties)) {
      if (key in value) validateNode(value[key], sub, root, registry, joinPath(at, key), out)
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const ok = schema.anyOf.some((branch) => {
      const branchErrors = []
      validateNode(value, branch, root, registry, at, branchErrors)
      return branchErrors.length === 0
    })
    if (!ok) out.push({ path: at, message: 'must match at least one allowed shape' })
  }
  if (Array.isArray(schema.allOf)) {
    for (const branch of schema.allOf) validateNode(value, branch, root, registry, at, out)
  }
  if (schema.if !== undefined) {
    const conditionErrors = []
    validateNode(value, schema.if, root, registry, at, conditionErrors)
    if (conditionErrors.length === 0) {
      if (schema.then !== undefined) validateNode(value, schema.then, root, registry, at, out)
    } else if (schema.else !== undefined) {
      validateNode(value, schema.else, root, registry, at, out)
    }
  }
}

const schemaFiles = {
  'container-record.schema.json': readJson(`${SCHEMA_DIR}/container-record.schema.json`),
  'containers-document.schema.json': readJson(`${SCHEMA_DIR}/containers-document.schema.json`),
  'connection-oauth.schema.json': readJson(`${SCHEMA_DIR}/connection-oauth.schema.json`),
}
const registry = {}
for (const [name, schema] of Object.entries(schemaFiles)) {
  registry[name] = schema
  if (typeof schema.$id === 'string') registry[schema.$id] = schema
}

function schemaErrors(schemaName, value) {
  const root = schemaFiles[schemaName]
  const out = []
  validateNode(value, root, root, registry, '', out)
  return out
}

// ---------------------------------------------------------------------------
// Build representative shapes with the real runtime validators.
// ---------------------------------------------------------------------------
const failures = []
const assert = (label, condition) => { if (!condition) failures.push(label) }

assert('runtime container schema constant is aios.container/1', CONTAINER_SCHEMA === 'aios.container/1')

const actor = { id: 'local-owner', role: 'admin' }
let doc = initialContainersDocument()
doc = applyContainerChange(doc, {
  action: 'create',
  id: 'cnt_0123456789ab',
  name: 'Evidence Container',
  key: 'workspace:evidence',
  repo: { cwd: 'workspace', root: 'workspace', remote: '', branch: 'main', provider: 'git' },
  docs: { repo: 'docs/evidence-container', required: true },
  artifacts: [{ path: 'docs/evidence.md', label: 'Evidence' }],
  connections: ['watchdog', 'board'],
  github: [{ url: 'https://github.com/example/repo/blob/' + 'a'.repeat(40) + '/README.md', label: 'evidence pin', priority: 1 }],
  policy: { allowedTools: ['mcp__watchdog__*', 'container_status'], deniedTools: ['mcp__stripe__delete_*'] },
  grants: [{ principalId: 'usr_evidence_01', level: 'use' }, { role: 'user', level: 'use' }],
}, { actor, now: NOW, createId: () => 'cnt_0123456789ab' }).document
doc = applyContainerChange(doc, { action: 'attach_session', containerId: 'cnt_0123456789ab', sessionId: 'session-evidence-01', principalId: 'local-owner', role: 'admin' }, { actor, now: NOW }).document
doc = applyContainerChange(doc, { action: 'attach_session', containerId: 'cnt_0123456789ab', sessionId: 'worker-evidence-01', kind: 'worker', parentSessionId: 'session-evidence-01', principalId: 'local-owner', role: 'worker' }, { actor, now: NOW }).document
doc = applyContainerChange(doc, { action: 'attach_app', containerId: 'cnt_0123456789ab', appId: 'open-chat' }, { actor, now: NOW }).document
doc = validateContainersDocument(doc)
const record = doc.containers['cnt_0123456789ab']
assert('runtime document has one container', doc.containers && Object.keys(doc.containers).length === 1)
assert('runtime defaultContainerId points at the created container', doc.defaultContainerId === 'cnt_0123456789ab')

const emptyDoc = validateContainersDocument(initialContainersDocument())

const oauthConnection = buildStoredConnection({
  name: 'watchdog-cloudflare',
  transport: 'streamable-http',
  url: 'https://mcp.example.test/mcp',
  auth: 'oauth',
  oauth: { clientId: 'client-evidence-01', scope: 'tools.read' },
  allowedTools: ['mcp__watchdog-cloudflare__*', 'container_status'],
})
const tokenConnection = normalizeStoredConnection('board-token', {
  transport: 'streamable-http',
  url: 'https://mcp.example.test/board',
  auth: 'token',
  tokenRef: 'BOARD_MCP_TOKEN',
  enabled: true,
  allowedTools: [],
})
const stdioConnection = normalizeStoredConnection('local-runner', {
  transport: 'stdio',
  command: 'node',
  args: ['runner.mjs', '--read-only'],
  cwd: 'tools/runner',
  auth: 'none',
  allowedTools: null,
})
const connectionsDoc = validateConnectionDocument({
  version: 1,
  revision: 2,
  connections: {
    [oauthConnection.name]: oauthConnection,
    [tokenConnection.name]: tokenConnection,
    [stdioConnection.name]: stdioConnection,
  },
})
assert('runtime oauth connection keeps the credential reference and allowedTools', connectionsDoc.connections['watchdog-cloudflare'].oauth.credentialKey === 'mcp-client/aios-watchdog-watchdog-cloudflare')
assert('runtime document keeps version 1 and revision 0', emptyDoc.version === 1 && emptyDoc.revision === 0)

// ---------------------------------------------------------------------------
// Runtime validator cross-checks (the runtime is the stricter policy layer).
// ---------------------------------------------------------------------------
const runtimeChecks = []
function runtimeCheck(label, fn) {
  try {
    const result = fn()
    const pass = result !== false
    runtimeChecks.push({ label, pass })
    if (!pass) failures.push(`runtime check failed: ${label}`)
  } catch (error) {
    runtimeChecks.push({ label, pass: false })
    failures.push(`runtime check threw: ${label}`)
  }
}
function runtimeReject(label, fn) {
  try {
    fn()
    runtimeChecks.push({ label, pass: false })
    failures.push(`runtime check did not reject: ${label}`)
  } catch (error) {
    runtimeChecks.push({ label, pass: true })
  }
}

runtimeCheck('validateContainersDocument round-trips the evidence document unchanged', () => stable(validateContainersDocument(doc)) === stable(doc))
runtimeCheck('validateConnectionDocument round-trips the evidence connections unchanged', () => stable(validateConnectionDocument(connectionsDoc)) === stable(connectionsDoc))
runtimeReject('container document defaultContainerId must reference a stored container', () => validateContainersDocument({ ...doc, defaultContainerId: 'cnt_ffffffffffff' }))
runtimeReject('container document version must be 1', () => validateContainersDocument({ ...doc, version: 2 }))
runtimeReject('container document rejects an unknown record status', () => validateContainersDocument({ ...doc, containers: { 'cnt_0123456789ab': { ...record, status: 'deleted' } } }))
runtimeReject('worker attachment requires a parentSessionId', () => validateContainersDocument({ ...doc, containers: { 'cnt_0123456789ab': { ...record, attachments: { ...record.attachments, sessions: record.attachments.sessions.map((entry) => (entry.kind === 'worker' ? { ...entry, parentSessionId: undefined } : entry)) } } } }))
runtimeReject('OAuth is only accepted for streamable-http connections', () => normalizeStoredConnection('bad-stdio', { transport: 'stdio', command: 'node', auth: 'oauth' }))
runtimeReject('URL userinfo is rejected', () => normalizeStoredConnection('bad-userinfo', { transport: 'streamable-http', url: 'https://user:pass@example.test/mcp' }))
runtimeReject('URL query strings are rejected', () => normalizeStoredConnection('bad-query', { transport: 'streamable-http', url: 'https://example.test/mcp?token=value' }))
runtimeReject('URL fragments are rejected', () => normalizeStoredConnection('bad-fragment', { transport: 'streamable-http', url: 'https://example.test/mcp#frag' }))
runtimeReject('allowedTools rejects an invalid tool pattern', () => normalizeStoredConnection('bad-pattern', { transport: 'streamable-http', url: 'https://example.test/mcp', allowedTools: ['bad pattern'] }))
runtimeReject('connection auth=oauth requires an mcp-client credentialKey', () => normalizeStoredConnection('bad-key', { transport: 'streamable-http', url: 'https://example.test/mcp', auth: 'oauth', oauth: { credentialKey: 'vault/not-mcp-client' } }))
runtimeReject('connection name must match the connection pattern', () => normalizeStoredConnection('bad name!', { transport: 'streamable-http', url: 'https://example.test/mcp' }))

// ---------------------------------------------------------------------------
// JSON Schema cases: runtime-built positives and targeted negatives.
// ---------------------------------------------------------------------------
const schemaCases = { positive: [], negative: [] }
function expectSchema(label, schemaName, value, shouldPass, mutate) {
  const target = mutate ? (() => { const copy = clone(value); mutate(copy); return copy })() : value
  const errors = schemaErrors(schemaName, target)
  const passed = shouldPass ? errors.length === 0 : errors.length > 0
  schemaCases[shouldPass ? 'positive' : 'negative'].push({ label, schema: schemaName, passed })
  if (!passed) failures.push(`schema case ${shouldPass ? 'positive' : 'negative'} failed: ${label} (${errors.map((entry) => `${entry.path}: ${entry.message}`).join('; ') || 'no errors'})`)
}

expectSchema('runtime aios.container/1 record', 'container-record.schema.json', record, true)
expectSchema('runtime containers document with one container', 'containers-document.schema.json', doc, true)
expectSchema('runtime initial empty containers document', 'containers-document.schema.json', emptyDoc, true)
expectSchema('runtime OAuth streamable-http connection with allowedTools', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], true)
expectSchema('runtime token streamable-http connection with empty allowedTools array', 'connection-oauth.schema.json', connectionsDoc.connections['board-token'], true)
expectSchema('runtime stdio connection with null allowedTools', 'connection-oauth.schema.json', connectionsDoc.connections['local-runner'], true)

expectSchema('record status must be active|paused|closed', 'container-record.schema.json', record, false, (copy) => { copy.status = 'deleted' })
expectSchema('record schema must be aios.container/1', 'container-record.schema.json', record, false, (copy) => { copy.schema = 'aios.container/2' })
expectSchema('record rejects an unknown top-level property', 'container-record.schema.json', record, false, (copy) => { copy.tabs = [] })
expectSchema('record id must be cnt_<8-32 hex>', 'container-record.schema.json', record, false, (copy) => { copy.id = 'cnt_short' })
expectSchema('record revision must be a positive integer', 'container-record.schema.json', record, false, (copy) => { copy.revision = 0 })
expectSchema('worker attachment requires parentSessionId', 'container-record.schema.json', record, false, (copy) => { delete copy.attachments.sessions[1].parentSessionId })
expectSchema('session attachment must not carry parentSessionId', 'container-record.schema.json', record, false, (copy) => { copy.attachments.sessions[0].parentSessionId = 'session-parent' })
expectSchema('policy.allowedTools rejects an invalid tool pattern', 'container-record.schema.json', record, false, (copy) => { copy.policy.allowedTools = ['bad pattern'] })
expectSchema('resources.connections rejects an invalid server name', 'container-record.schema.json', record, false, (copy) => { copy.resources.connections = ['bad server!'] })
expectSchema('access grant requires principalId, role or groupId', 'container-record.schema.json', record, false, (copy) => { copy.access.grants = [{ level: 'use' }] })
expectSchema('record created without a pinned docs repo keeps docs=null', 'container-record.schema.json', record, true, (copy) => { copy.resources.docs = null })
expectSchema('document version must be 1', 'containers-document.schema.json', doc, false, (copy) => { copy.version = 2 })
expectSchema('document containers values must be valid records', 'containers-document.schema.json', doc, false, (copy) => { copy.containers['cnt_0123456789ab'].status = 'deleted' })
expectSchema('document roleGrants requires the admin and user defaults', 'containers-document.schema.json', doc, false, (copy) => { delete copy.roleGrants.user })
expectSchema('document defaultContainerId must be null or a cnt_ id', 'containers-document.schema.json', doc, false, (copy) => { copy.defaultContainerId = 'default' })
expectSchema('connection transport must be streamable-http or stdio', 'connection-oauth.schema.json', connectionsDoc.connections['board-token'], false, (copy) => { copy.transport = 'sse' })
expectSchema('OAuth is not allowed on a stdio connection', 'connection-oauth.schema.json', connectionsDoc.connections['local-runner'], false, (copy) => { copy.auth = 'oauth'; copy.oauth = { credentialKey: 'mcp-client/aios-watchdog-local-runner', clientId: null, scope: null } })
expectSchema('oauth.credentialKey must be an mcp-client/ reference', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.oauth.credentialKey = 'vault/key' })
expectSchema('auth=token requires a tokenRef', 'connection-oauth.schema.json', connectionsDoc.connections['board-token'], false, (copy) => { copy.tokenRef = null })
expectSchema('auth=oauth requires the oauth object', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.oauth = null })
expectSchema('connection rejects a non-oauth tokenRef', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.tokenRef = 'SOME_VAULT_REF' })
expectSchema('allowedTools rejects an invalid tool pattern', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.allowedTools = ['bad pattern'] })
expectSchema('connection rejects an unknown property such as headers', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.headers = { Authorization: 'Bearer redacted' } })
expectSchema('streamable-http connection must not carry a stdio command', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.command = 'node' })
expectSchema('stdio connection url must be empty', 'connection-oauth.schema.json', connectionsDoc.connections['local-runner'], false, (copy) => { copy.url = 'https://example.test/mcp' })
expectSchema('oauth clientId must be null or a non-empty string', 'connection-oauth.schema.json', connectionsDoc.connections['watchdog-cloudflare'], false, (copy) => { copy.oauth.clientId = '' })

// ---------------------------------------------------------------------------
// node:sqlite: apply 0001 + 0002 on the real engine, insert, read back, guard, roll back.
// ---------------------------------------------------------------------------
const db = new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys = ON;')
const migration0001 = read(`${MIGRATION_DIR}/0001_plugin_gate_ledger.sql`)
const migration0002 = read(`${MIGRATION_DIR}/0002_container_store.sql`)
const rollback0002 = read(`${MIGRATION_DIR}/0002_container_store.rollback.sql`)
const rollback0001 = read(`${MIGRATION_DIR}/0001_plugin_gate_ledger.rollback.sql`)
db.exec(migration0001)
db.exec(migration0002)

db.prepare('INSERT INTO inventory_items (item_id, run_id, repo, path, name, version, kind, dsh_bundle_patch, engines_dsh, owner_plane, target_action, source_commit, notes, classification_status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('inv-proof-01', 'run-proof-01', 'ai-os-desktop-2027', 'package.json', '@local/dsh-aios-desktop-native', '0.1.0', 'bundle', JSON.stringify('./cordis.patch.yml'), '>=0.4.0-rc.1 <0.5.0-0', 'marketplace_apps', 'ship', null, 'container proof fixture', 'classified', NOW)
db.prepare('INSERT INTO gate_runs (run_id, bundle_path, manifest_digest, registry_digest, result, checks_json, created_at) VALUES (?,?,?,?,?,?,?)')
  .run('gate-proof-01', 'package.json', 'a'.repeat(64), null, 'pass', '[{"id":"dsh.bundle.patch","result":"pass"}]', NOW)

const insertContainer = db.prepare('INSERT INTO container_records (container_id, schema, name, revision, owner, status, mode, kind, parent_id, key, created_at, updated_at, resources_json, github_json, github_validation_json, policy_json, access_json, attachments_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
for (const id of Object.keys(doc.containers)) {
  const item = doc.containers[id]
  insertContainer.run(item.id, item.schema, item.name, item.revision, item.owner, item.status, item.mode, item.kind, item.parentId, item.key, item.createdAt, item.updatedAt, JSON.stringify(item.resources), JSON.stringify(item.github), JSON.stringify(item.githubValidation), JSON.stringify(item.policy), JSON.stringify(item.access), JSON.stringify(item.attachments))
}
db.prepare('INSERT INTO container_documents (domain, version, revision, default_container_id, role_grants_json) VALUES (?,?,?,?,?)')
  .run('aios_containers', doc.version, doc.revision, doc.defaultContainerId, JSON.stringify(doc.roleGrants))

const insertConnection = db.prepare('INSERT INTO connection_records (connection_name, transport, url, command, args_json, cwd, auth, token_ref, oauth_credential_key, oauth_client_id, oauth_scope, allowed_tools_json, enabled, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
for (const connection of Object.values(connectionsDoc.connections)) {
  insertConnection.run(
    connection.name,
    connection.transport,
    connection.url,
    connection.command,
    JSON.stringify(connection.args),
    connection.cwd,
    connection.auth,
    connection.tokenRef,
    connection.oauth ? connection.oauth.credentialKey : null,
    connection.oauth ? connection.oauth.clientId : null,
    connection.oauth ? connection.oauth.scope : null,
    connection.allowedTools === null ? null : JSON.stringify(connection.allowedTools),
    connection.enabled ? 1 : 0,
    connection.updatedAt,
  )
}

const countOf = (table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n
const counts = Object.fromEntries(['inventory_items', 'gate_runs', 'container_records', 'container_documents', 'connection_records'].map((table) => [table, countOf(table)]))
for (const [table, expected] of Object.entries({ inventory_items: 1, gate_runs: 1, container_records: 1, container_documents: 1, connection_records: 3 })) {
  assert(`count ${table} is ${expected}`, counts[table] === expected)
}

// Read back and rebuild the document/records; compare to the runtime shapes and re-validate the schemas.
const rebuiltContainers = {}
for (const row of db.prepare('SELECT * FROM container_records ORDER BY container_id').all()) {
  rebuiltContainers[row.container_id] = {
    schema: row.schema,
    id: row.container_id,
    name: row.name,
    revision: row.revision,
    owner: row.owner,
    status: row.status,
    mode: row.mode,
    kind: row.kind,
    parentId: row.parent_id,
    key: row.key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resources: JSON.parse(row.resources_json),
    github: JSON.parse(row.github_json),
    githubValidation: JSON.parse(row.github_validation_json),
    policy: JSON.parse(row.policy_json),
    access: JSON.parse(row.access_json),
    attachments: JSON.parse(row.attachments_json),
  }
}
const docRow = db.prepare('SELECT * FROM container_documents').get()
const rebuiltDoc = {
  version: docRow.version,
  revision: docRow.revision,
  containers: rebuiltContainers,
  defaultContainerId: docRow.default_container_id,
  roleGrants: JSON.parse(docRow.role_grants_json),
}
const containerRoundTrip = Object.keys(rebuiltContainers).length === 1 && stable(rebuiltDoc) === stable(doc) && schemaErrors('containers-document.schema.json', rebuiltDoc).length === 0 && schemaErrors('container-record.schema.json', rebuiltContainers['cnt_0123456789ab']).length === 0
assert('container record and document round-trip through SQLite unchanged and schema-valid', containerRoundTrip)

const rebuiltConnections = {}
for (const row of db.prepare('SELECT * FROM connection_records ORDER BY connection_name').all()) {
  rebuiltConnections[row.connection_name] = {
    name: row.connection_name,
    transport: row.transport,
    url: row.url,
    command: row.command,
    args: JSON.parse(row.args_json),
    cwd: row.cwd,
    auth: row.auth,
    tokenRef: row.token_ref,
    oauth: row.oauth_credential_key === null ? null : { credentialKey: row.oauth_credential_key, clientId: row.oauth_client_id, scope: row.oauth_scope },
    allowedTools: row.allowed_tools_json === null ? null : JSON.parse(row.allowed_tools_json),
    enabled: row.enabled === 1,
    updatedAt: row.updated_at,
  }
}
const normalizedRebuilt = validateConnectionDocument({ version: 1, revision: 2, connections: rebuiltConnections })
const connectionRoundTrip = Object.keys(rebuiltConnections).length === 3
  && Object.keys(connectionsDoc.connections).every((name) => stable(normalizedRebuilt.connections[name]) === stable(connectionsDoc.connections[name]))
  && Object.values(rebuiltConnections).every((connection) => schemaErrors('connection-oauth.schema.json', connection).length === 0)
assert('connection records round-trip through SQLite unchanged and schema-valid', connectionRoundTrip)

// SQL CHECK / PRIMARY KEY / FOREIGN KEY guards reject bad rows.
const sqlGuardChecks = []
function sqlRejects(label, fn) {
  try {
    fn()
    sqlGuardChecks.push({ label, rejected: false })
    failures.push(`SQL guard did not reject: ${label}`)
  } catch (error) {
    const rejected = /constraint failed/i.test(String(error && error.message))
    sqlGuardChecks.push({ label, rejected })
    if (!rejected) failures.push(`SQL guard rejected for an unexpected reason: ${label}`)
  }
}
const insertContainerRow = db.prepare('INSERT INTO container_records (container_id, schema, name, revision, owner, status, mode, kind, parent_id, key, created_at, updated_at, resources_json, github_json, github_validation_json, policy_json, access_json, attachments_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
const containerValues = (id, overrides = {}) => {
  const base = { id, schema: 'aios.container/1', name: 'Guard Probe', revision: 1, owner: 'local-owner', status: 'active', mode: 'developer', kind: 'container', parentId: null, key: '', createdAt: NOW, updatedAt: NOW }
  const merged = { ...base, ...overrides }
  return [merged.id, merged.schema, merged.name, merged.revision, merged.owner, merged.status, merged.mode, merged.kind, merged.parentId, merged.key, merged.createdAt, merged.updatedAt, '{}', '[]', '{}', '{}', '{}', '{}']
}
sqlRejects('container_records.status CHECK rejects deleted', () => insertContainerRow.run(...containerValues('cnt_deadbeef0001', { status: 'deleted' })))
sqlRejects('container_records.schema CHECK rejects aios.container/2', () => insertContainerRow.run(...containerValues('cnt_deadbeef0002', { schema: 'aios.container/2' })))
sqlRejects('container_records.revision CHECK rejects 0', () => insertContainerRow.run(...containerValues('cnt_deadbeef0003', { revision: 0 })))
sqlRejects('container_records PRIMARY KEY rejects a duplicate container id', () => insertContainerRow.run(...containerValues('cnt_0123456789ab')))
sqlRejects('connection_records.transport CHECK rejects sse', () => insertConnection.run('bad-transport', 'sse', 'https://example.test/mcp', '', '[]', '', 'none', null, null, null, null, null, 0, NOW))
sqlRejects('connection_records oauth CHECK requires oauth_credential_key for auth=oauth', () => insertConnection.run('bad-oauth', 'streamable-http', 'https://example.test/mcp', '', '[]', '', 'oauth', null, null, null, null, null, 0, NOW))
sqlRejects('connection_records token CHECK requires token_ref for auth=token', () => insertConnection.run('bad-token', 'streamable-http', 'https://example.test/mcp', '', '[]', '', 'token', null, null, null, null, null, 0, NOW))
sqlRejects('connection_records CHECK forbids auth=token on stdio', () => insertConnection.run('bad-stdio', 'stdio', '', 'node', '[]', '', 'token', 'STDIO_TOKEN', null, null, null, null, 0, NOW))
// Foreign-key guard probed inside a savepoint so the evidence rows stay intact.
db.exec('SAVEPOINT fk_probe')
db.exec('DELETE FROM container_documents')
sqlRejects('container_documents.default_container_id FOREIGN KEY requires a projected container', () => {
  db.prepare('INSERT INTO container_documents (domain, version, revision, default_container_id, role_grants_json) VALUES (?,?,?,?,?)')
    .run('aios_containers', 1, 0, 'cnt_ffffffffffff', '{}')
})
db.exec('ROLLBACK TO fk_probe')
db.exec('RELEASE fk_probe')
assert('savepoint rollback restores the evidence rows', countOf('container_documents') === 1 && countOf('container_records') === 1)
const foreignKeyViolations = db.prepare('PRAGMA foreign_key_check').all().length
assert('PRAGMA foreign_key_check reports no violations', foreignKeyViolations === 0)

db.exec(rollback0002)
const tablesAfterRollback0002 = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
db.exec(rollback0001)
const tablesAfterRollback = db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n
assert('0002 rollback leaves only the 0001 tables', tablesAfterRollback0002 === 2)
assert('rollback leaves zero application tables', tablesAfterRollback === 0)
db.close()

const positive = schemaCases.positive.length
const negative = schemaCases.negative.length
const positivePassed = schemaCases.positive.filter((entry) => entry.passed).length
const negativeRejected = schemaCases.negative.filter((entry) => entry.passed).length
const runtimePassed = runtimeChecks.filter((entry) => entry.pass).length
const sqlRejected = sqlGuardChecks.filter((entry) => entry.rejected).length

const ok = failures.length === 0
const result = {
  forward: ok,
  engine: 'node:sqlite',
  migrations: ['0001_plugin_gate_ledger.sql', '0002_container_store.sql'],
  counts,
  schemaValidation: { cases: positive + negative, positive, positivePassed, negative, negativeRejected },
  runtimeAlignment: { checks: runtimeChecks.length, passed: runtimePassed },
  roundTrip: { containerRecord: containerRoundTrip, containersDocument: containerRoundTrip, connectionRecords: connectionRoundTrip ? 3 : 0 },
  sqlGuardChecks: { attempted: sqlGuardChecks.length, rejected: sqlRejected },
  foreignKeyViolations,
  tablesAfterRollback0002,
  tablesAfterRollback,
  exitCode: ok ? 0 : 1,
}
if (!ok) result.failures = failures
console.log(JSON.stringify(result))
process.exitCode = ok ? 0 : 1
