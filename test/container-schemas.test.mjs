/**
 * T-922 container deployment / fork gate schema tests.
 *
 * Dependency-free (Node builtins only; no Ajv is installed in this repository):
 * a small JSON Schema draft 2020-12 subset validator that FAILS CLOSED on any
 * keyword it does not implement, and resolves local `#/...` pointers plus
 * relative `$ref` files in the same schema directory. It covers the keywords
 * used by these schemas: $ref, type, const, enum, required, properties,
 * additionalProperties, items, minItems, maxItems, uniqueItems, minLength,
 * maxLength, minProperties, pattern, minimum, maximum, anyOf, if/then/else.
 * `format` is an annotation only. This is a subset engine, not a full
 * draft 2020-12 implementation; an independent schemaGate review of the new
 * schemas is still pending (the plan manifest records schemaGate MISSING).
 *
 * What is proven here:
 *   1. the four new authoritative schemas under spec/schemas/aios-plugin-distribution/
 *      load, are draft 2020-12 with $id under https://local.aios/schemas/aios-plugin-distribution/,
 *      use only supported keywords, and cite real provenance entries;
 *   2. the REAL manifest docs/containers/dsh-bundle-aios-desktop.manifest.json and the
 *      REAL artifact docs/containers/dsh-bundle-aios-desktop.container-artifact.json
 *      conform, the artifact self-digest recomputes, and neither contains a drive-letter
 *      host path or raw-store hash;
 *   3. the real deployment builder (applyContainerDeployment/buildDeploymentArtifact)
 *      driven by the REAL manifest (including its managerContainers Project Manager
 *      entry) produces an artifact that conforms, with manager policy/grants/connections
 *      matching the manifest and manager membership represented in superContainer;
 *   4. the fork_repo request/response contract matches the real gate behaviour:
 *      an explicit target is required, request override fields are ignored by the gate,
 *      a valid request fixture validates, and the real denial message format matches
 *      $defs.forkDenialError;
 *   5. the derived SQLite projection migration 0003 applies, accepts rows derived from
 *      the real manifest/artifact/fork fixtures, enforces CHECK/foreign-key guards, and
 *      rolls back to zero application tables on the real node:sqlite engine;
 *   6. spec/desktop-shell-api.json documents the hardened fork_repo contract and the
 *      deployment schemas.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  CONTAINER_RULE_IDS, DEFAULT_CONTAINER_ARTIFACT_PATH, applyContainerChange, evaluateRepoForkGate,
  initialContainersDocument, normalizeForkTarget, validateContainersDocument,
} from '../lib/containers.js'
import {
  applyContainerDeployment, buildDeploymentArtifact, inspectSharedDshData, readPinsFile,
  verifyDeploymentArtifact,
} from '../lib/container-deployment.js'
import { GOOD_GITHUB_PINS, recordValidGithubValidation } from './helpers/container-pins.mjs'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const SCHEMA_DIR = path.join(ROOT, 'spec', 'schemas', 'aios-plugin-distribution')
const SCHEMA_BASE_ID = 'https://local.aios/schemas/aios-plugin-distribution/'
const MANIFEST_REL = 'docs/containers/dsh-bundle-aios-desktop.manifest.json'
const ARTIFACT_REL = 'docs/containers/dsh-bundle-aios-desktop.container-artifact.json'
const NOW = '2026-12-31T15:00:00.000Z'

const readText = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const readJson = (relative) => JSON.parse(readText(relative))

// ---------------------------------------------------------------------------
// Dependency-free JSON Schema draft 2020-12 subset validator (fails closed).
// ---------------------------------------------------------------------------
const ANNOTATIONS = new Set(['$schema', '$id', 'title', 'description', '$comment', '$defs', 'format', 'examples', 'default'])
const KEYWORDS = new Set([
  '$ref', 'type', 'required', 'properties', 'additionalProperties', 'const', 'enum',
  'pattern', 'minLength', 'maxLength', 'minItems', 'maxItems', 'uniqueItems', 'items',
  'minProperties', 'anyOf', 'if', 'then', 'else', 'minimum', 'maximum',
])

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function assertSupportedSchema(node, at = '$') {
  if (typeof node === 'boolean') return
  if (!isObject(node)) throw new Error(`schema node at ${at} must be an object or boolean`)
  for (const [key, value] of Object.entries(node)) {
    if (ANNOTATIONS.has(key)) {
      if (key === '$defs') for (const [name, sub] of Object.entries(value)) assertSupportedSchema(sub, `${at}.$defs.${name}`)
      continue
    }
    if (!KEYWORDS.has(key)) throw new Error(`schema uses keyword "${key}" at ${at} that the test validator does not implement`)
    if (key === 'properties') {
      for (const [name, sub] of Object.entries(value)) assertSupportedSchema(sub, `${at}.properties.${name}`)
    } else if (key === 'items' || key === 'if' || key === 'then' || key === 'else') {
      assertSupportedSchema(value, `${at}.${key}`)
    } else if (key === 'additionalProperties' && isObject(value)) {
      assertSupportedSchema(value, `${at}.additionalProperties`)
    } else if (key === 'anyOf') {
      if (!Array.isArray(value) || value.length === 0) throw new Error(`anyOf at ${at} must be a non-empty array`)
      value.forEach((sub, index) => assertSupportedSchema(sub, `${at}.anyOf[${index}]`))
    }
  }
}

const registry = new Map()
function loadSchema(relative) {
  const schema = JSON.parse(readText(relative))
  const id = schema.$id
  if (typeof id !== 'string' || !id.startsWith(SCHEMA_BASE_ID)) throw new Error(`${relative}: $id must be under ${SCHEMA_BASE_ID}`)
  if (registry.has(id)) throw new Error(`duplicate schema $id ${id}`)
  assertSupportedSchema(schema)
  registry.set(id, schema)
  return schema
}
const SCHEMA_FILES = {
  manifest: 'spec/schemas/aios-plugin-distribution/container-deployment-manifest.schema.json',
  artifact: 'spec/schemas/aios-plugin-distribution/container-deployment-artifact.schema.json',
  forkRequest: 'spec/schemas/aios-plugin-distribution/fork-repo-request.schema.json',
  forkResponse: 'spec/schemas/aios-plugin-distribution/fork-repo-response.schema.json',
  containerRecord: 'spec/schemas/aios-plugin-distribution/container-record.schema.json',
  containersDocument: 'spec/schemas/aios-plugin-distribution/containers-document.schema.json',
}
for (const relative of Object.values(SCHEMA_FILES)) loadSchema(relative)

function resolvePointer(schema, ref) {
  let node = schema
  for (const rawToken of ref.slice(2).split('/')) {
    const token = rawToken.replace(/~1/g, '/').replace(/~0/g, '~')
    if (!isObject(node) || !(token in node)) throw new Error(`unresolved $ref "${ref}"`)
    node = node[token]
  }
  return node
}

function resolveRef(ref, rootSchema, baseId) {
  if (ref.startsWith('#/')) return { schema: resolvePointer(rootSchema, ref), root: rootSchema, baseId }
  if (ref.startsWith('#')) throw new Error(`unsupported $ref "${ref}"`)
  const url = new URL(ref, baseId).href
  const target = registry.get(url)
  if (!target) throw new Error(`unresolved relative $ref "${ref}" (resolved ${url})`)
  return { schema: target, root: target, baseId: url }
}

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

const joinPath = (base, key) => (base ? `${base}.${key}` : key)
const indexPath = (base, index) => (base ? `${base}[${index}]` : `[${index}]`)

function validateNode(value, schema, rootSchema, baseId, at, out) {
  if (schema === true) return
  if (schema === false) { out.push({ path: at, message: 'is not allowed' }); return }
  if (!isObject(schema)) { out.push({ path: at, message: 'schema node must be an object or boolean' }); return }
  if (typeof schema.$ref === 'string') {
    const resolved = resolveRef(schema.$ref, rootSchema, baseId)
    validateNode(value, resolved.schema, resolved.root, resolved.baseId, at, out)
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
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && !(value >= schema.minimum)) out.push({ path: at, message: `must be at least ${schema.minimum}` })
    if (typeof schema.maximum === 'number' && !(value <= schema.maximum)) out.push({ path: at, message: `must be at most ${schema.maximum}` })
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) out.push({ path: at, message: `must contain at least ${schema.minItems} item(s)` })
    if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) out.push({ path: at, message: `must contain at most ${schema.maxItems} item(s)` })
    if (schema.uniqueItems === true) {
      const seen = new Set()
      value.forEach((item, index) => {
        const token = JSON.stringify(item)
        if (seen.has(token)) out.push({ path: indexPath(at, index), message: 'must be unique' })
        seen.add(token)
      })
    }
    if (schema.items !== undefined) value.forEach((item, index) => validateNode(item, schema.items, rootSchema, baseId, indexPath(at, index), out))
  }
  if (isObject(value)) {
    if (typeof schema.minProperties === 'number' && Object.keys(value).length < schema.minProperties) {
      out.push({ path: at, message: `must have at least ${schema.minProperties} properties` })
    }
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) if (!(key in value)) out.push({ path: joinPath(at, key), message: 'is required' })
    }
    const properties = isObject(schema.properties) ? schema.properties : {}
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) if (!(key in properties)) out.push({ path: joinPath(at, key), message: 'is not an allowed property' })
    } else if (isObject(schema.additionalProperties)) {
      for (const key of Object.keys(value)) if (!(key in properties)) validateNode(value[key], schema.additionalProperties, rootSchema, baseId, joinPath(at, key), out)
    }
    for (const [key, sub] of Object.entries(properties)) if (key in value) validateNode(value[key], sub, rootSchema, baseId, joinPath(at, key), out)
  }
  if (Array.isArray(schema.anyOf)) {
    const branches = schema.anyOf.map((branch) => {
      const branchErrors = []
      validateNode(value, branch, rootSchema, baseId, at, branchErrors)
      return branchErrors
    })
    if (!branches.some((branchErrors) => branchErrors.length === 0)) {
      const detail = branches.map((branchErrors) => branchErrors.map((entry) => `${entry.path || '$'}: ${entry.message}`).join('; ')).join(' | ')
      out.push({ path: at, message: `must match at least one allowed shape (${detail})` })
    }
  }
  if (schema.if !== undefined) {
    const conditionErrors = []
    validateNode(value, schema.if, rootSchema, baseId, at, conditionErrors)
    if (conditionErrors.length === 0) {
      if (schema.then !== undefined) validateNode(value, schema.then, rootSchema, baseId, at, out)
    } else if (schema.else !== undefined) {
      validateNode(value, schema.else, rootSchema, baseId, at, out)
    }
  }
}

function validationErrors(value, schema) {
  const out = []
  validateNode(value, schema, schema, schema.$id, '', out)
  return out
}
const schemaFor = (key) => registry.get(JSON.parse(readText(SCHEMA_FILES[key])).$id)
const assertValid = (label, value, schema) => {
  const errors = validationErrors(value, schema)
  assert.deepEqual(errors, [], `${label} must conform to ${schema.$id}: ${JSON.stringify(errors)}`)
}
const assertInvalidAt = (label, value, schema, expectedPath) => {
  const errors = validationErrors(value, schema)
  assert.ok(errors.length > 0, `${label} must be rejected by ${schema.$id}`)
  const matched = expectedPath === '$'
    ? errors.some((entry) => entry.path === '' || entry.path === '$')
    : errors.some((entry) => entry.path === expectedPath || entry.path.startsWith(expectedPath + '.') || entry.path.startsWith(expectedPath + '['))
  assert.ok(matched,
    `${label} must fail at ${expectedPath}; got ${JSON.stringify(errors.map((entry) => entry.path))}`)
}

// Drive-letter host path (not a URL scheme such as https:).
const hasDrivePath = (text) => /(?:^|[^A-Za-z0-9])[A-Za-z]:[\\/]/.test(text)

const manifest = readJson(MANIFEST_REL)
const artifact = readJson(ARTIFACT_REL)
const manifestSchema = schemaFor('manifest')
const artifactSchema = schemaFor('artifact')
const forkRequestSchema = schemaFor('forkRequest')
const forkResponseSchema = schemaFor('forkResponse')

// ---------------------------------------------------------------------------
// Fixtures: containers, fork request/response, manager expectations.
// ---------------------------------------------------------------------------
const SHARED = ['cloudflare', 'identity', 'microsoft_learn', 'watchdog', 'board']
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
const user = { id: 'usr_user0001', role: 'user', groupRoles: [], groupIds: [] }
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const ctx = (actor = admin) => ({ actor, now: NOW, createId })

function buildForkFixture() {
  let doc = initialContainersDocument()
  const superCreated = applyContainerChange(doc, {
    action: 'create', name: 'DSH Bundle for AI OS Desktop', kind: 'super-container', key: 'product:ai-os-desktop',
    github: GOOD_GITHUB_PINS, connections: SHARED, artifacts: [{ path: DEFAULT_CONTAINER_ARTIFACT_PATH, label: 'DSH Bundle container artifact' }],
  }, ctx())
  doc = recordValidGithubValidation(superCreated.document, superCreated.containerId, ctx()).document
  const childCreated = applyContainerChange(doc, {
    action: 'create', name: 'deepseek-harness (fork repository)', kind: 'container',
    parentId: superCreated.containerId, key: 'repo:deepseek-harness',
    repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'master', provider: 'Git' },
    github: GOOD_GITHUB_PINS, connections: SHARED, artifacts: [{ path: DEFAULT_CONTAINER_ARTIFACT_PATH, label: 'DSH Bundle container artifact' }],
  }, ctx())
  doc = recordValidGithubValidation(childCreated.document, childCreated.containerId, ctx()).document
  return { doc, superId: superCreated.containerId, childId: childCreated.containerId }
}

const forkInput = (extra = {}) => Object.assign({
  principal: admin,
  repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios', provider: 'Git' },
}, extra)

function validateProjectionSql(label, sql) {
  assert.ok(sql.trim().length > 0, `${label} must not be empty`)
}

// ---------------------------------------------------------------------------
// 1. Schema package.
// ---------------------------------------------------------------------------
test('the four T-922 schemas are draft 2020-12 under the AIOS $id namespace and cite real provenance entries', () => {
  const provenance = readJson('research/aios-plugin-distribution/provenance.json')
  const known = new Set(provenance.entries.map((entry) => entry.id))
  const keywords = ['manifest', 'artifact', 'forkRequest', 'forkResponse']
  for (const key of keywords) {
    const schema = schemaFor(key)
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema', `${key} must be draft 2020-12`)
    assert.ok(schema.$id.startsWith(SCHEMA_BASE_ID), `${key} $id must be under ${SCHEMA_BASE_ID}`)
    assert.ok(schema.title && schema.description, `${key} must document title and description`)
    const cited = (schema.$comment || '').match(/(?:CAP|CON|ENT|FLD|API|DEC|REJ)-[A-Z0-9-]+/g) || []
    assert.ok(cited.length > 0, `${key} must cite provenance entries`)
    for (const id of cited) assert.ok(known.has(id), `${key} cites unknown provenance entry ${id}`)
  }
  assert.match(schemaFor('manifest').description, /managerContainers/)
  assert.match(schemaFor('artifact').description, /managerContainers/)
  assert.match(schemaFor('forkRequest').description, /IGNORED|ignored/)
  const schemaFiles = fs.readdirSync(SCHEMA_DIR).filter((name) => name.endsWith('.schema.json'))
  for (const required of ['container-deployment-manifest.schema.json', 'container-deployment-artifact.schema.json', 'fork-repo-request.schema.json', 'fork-repo-response.schema.json']) {
    assert.ok(schemaFiles.includes(required), `spec/schemas/aios-plugin-distribution/${required} must exist`)
  }
})

// ---------------------------------------------------------------------------
// 2. Real manifest and real artifact.
// ---------------------------------------------------------------------------
test('the real deployment manifest conforms to aios.container-deployment/1 and rejects unsafe or malformed variants', () => {
  assertValid('real manifest', manifest, manifestSchema)
  assert.equal(manifest.schema, 'aios.container-deployment/1')
  assert.match(manifest.artifactPath, /^docs\/containers\/[A-Za-z0-9][A-Za-z0-9._-]*\.json$/)
  assert.equal(JSON.stringify(manifest).includes('\\'), false, 'manifest must not contain backslash host paths')
  assert.equal(hasDrivePath(JSON.stringify(manifest)), false, 'manifest must not contain drive-letter host paths')
  assert.ok(Array.isArray(manifest.managerContainers), 'the landed manifest declares managerContainers (Project Manager role Container)')
  assert.ok(manifest.managerContainers.length >= 1)
  assert.ok(manifest.managerContainers.some((spec) => spec.name === 'Project Manager'))

  const missingArtifact = JSON.parse(JSON.stringify(manifest)); delete missingArtifact.artifactPath
  assertInvalidAt('manifest without artifactPath', missingArtifact, manifestSchema, 'artifactPath')
  for (const badPath of ['../escape.json', 'C:/tmp/escape.json', 'docs/containers/../escape.json', 'docs/elsewhere/artifact.json', 'docs/containers/escape.txt']) {
    const bad = JSON.parse(JSON.stringify(manifest)); bad.artifactPath = badPath
    assertInvalidAt(`manifest artifactPath ${badPath}`, bad, manifestSchema, 'artifactPath')
  }
  const badSchema = JSON.parse(JSON.stringify(manifest)); badSchema.schema = 'aios.container-deployment/2'
  assertInvalidAt('manifest with wrong schema const', badSchema, manifestSchema, 'schema')
  const extraTop = JSON.parse(JSON.stringify(manifest)); extraTop.unexpected = true
  assertInvalidAt('manifest with unknown top-level field', extraTop, manifestSchema, 'unexpected')
  const badManager = JSON.parse(JSON.stringify(manifest)); badManager.managerContainers[0].name = ''
  assertInvalidAt('manager Container without a name', badManager, manifestSchema, 'managerContainers[0].name')
  const badManagerArtifact = JSON.parse(JSON.stringify(manifest)); badManagerArtifact.managerContainers[0].artifacts = [{ path: 'docs/elsewhere/record.md' }]
  assertInvalidAt('manager Container artifact outside docs/containers', badManagerArtifact, manifestSchema, 'managerContainers[0].artifacts[0]')
  const badManagerPolicy = JSON.parse(JSON.stringify(manifest)); badManagerPolicy.managerContainers[0].policy = { allowedTools: 'pm_*' }
  assertInvalidAt('manager Container policy with non-array allowedTools', badManagerPolicy, manifestSchema, 'managerContainers[0].policy.allowedTools')
  const badRepo = JSON.parse(JSON.stringify(manifest)); badRepo.repositoryContainers[0].repo = { cwd: '', root: '', remote: '', branch: 'main', provider: 'Git' }
  assertInvalidAt('repository Container without a repo target', badRepo, manifestSchema, 'repositoryContainers[0].repo')
})

test('the real deployment artifact conforms to aios.container-deployment-artifact/1, keeps its self-digest and is value-free', () => {
  assertValid('real artifact', artifact, artifactSchema)
  assert.equal(artifact.schema, 'aios.container-deployment-artifact/1')
  const body = { ...artifact }
  delete body.digest
  const recomputed = createHash('sha256').update(JSON.stringify(body)).digest('hex')
  assert.equal(artifact.digest, recomputed, 'artifact digest must equal sha256 of the body without digest')
  assert.equal(verifyDeploymentArtifact(artifact).ok, true)
  assert.equal(hasDrivePath(JSON.stringify(artifact)), false, 'artifact must not contain drive-letter host paths')
  assert.equal(JSON.stringify(artifact).includes('"sha256"'), false, 'artifact must not record a raw-store sha256 field')
  assert.ok(artifact.sharedDshData.observed.notRead.includes('aios_profiles.json'))
  assert.ok(artifact.sharedDshData.observed.notRead.includes('credentials'))
  assert.deepEqual(Object.keys(artifact.sharedDshData.observed.sources).sort(), ['containers', 'workspace'])
  assert.ok(!('profiles' in artifact.sharedDshData.observed.sources), 'profiles store must not be an observed source')
  assert.ok(artifact.repositoryContainers.every((child) => child.forkGate.required === true && child.forkGate.ruleIds.length === 4))
  assert.equal(artifact.forkGate.schema, 'aios.repo-fork-gate/1')
  // Membership: manager Controllers (when the artifact was built after managerContainers landed)
  // must be listed in superContainer.members and managerMembers.
  if (artifact.managerContainers !== undefined) {
    assert.ok(Array.isArray(artifact.managerContainers) && artifact.managerContainers.length >= 1)
    const managerIds = artifact.managerContainers.map((entry) => entry.id)
    assert.deepEqual(artifact.superContainer.managerMembers, managerIds)
    assert.deepEqual([...artifact.superContainer.repositoryMembers].sort(), artifact.repositoryContainers.map((entry) => entry.id).sort())
    assert.deepEqual([...artifact.superContainer.members].sort(), [...artifact.repositoryContainers.map((entry) => entry.id), ...managerIds].sort())
    const pm = artifact.managerContainers.find((entry) => entry.name === 'Project Manager')
    assert.ok(pm, 'the artifact managerContainers must include the Project Manager')
    assert.equal(pm.parentId, artifact.superContainer.id)
    assert.equal(pm.kind, 'container')
    assert.deepEqual(pm.connections, ['watchdog'], 'Project Manager binds only the watchdog connection')
    assert.ok(pm.policy.allowedTools.includes('pm_*') && pm.policy.allowedTools.includes('flow_*'))
    assert.ok(pm.policy.deniedTools.includes('mcp__board__*'), 'the stale remote board mirror must be denied')
  }
  // Negative probes: malformed artifact variants are rejected at the right place.
  const badDigest = JSON.parse(JSON.stringify(artifact)); badDigest.digest = 'not-a-digest'
  assertInvalidAt('artifact with malformed digest', badDigest, artifactSchema, 'digest')
  const extraTop = JSON.parse(JSON.stringify(artifact)); extraTop.unexpected = true
  assertInvalidAt('artifact with unknown top-level field', extraTop, artifactSchema, 'unexpected')
  const badMember = JSON.parse(JSON.stringify(artifact)); badMember.superContainer.members = ['not-a-container-id']
  assertInvalidAt('artifact with malformed member id', badMember, artifactSchema, 'superContainer.members[0]')
  const badForkGate = JSON.parse(JSON.stringify(artifact)); badForkGate.forkGate.schema = 'aios.repo-fork-gate/2'
  assertInvalidAt('artifact with wrong top-level forkGate schema', badForkGate, artifactSchema, 'forkGate.schema')
  const badRule = JSON.parse(JSON.stringify(artifact)); badRule.repositoryContainers[0].forkGate.ruleIds = ['CONTAINER-REPO-FORK-DENIED']
  assertInvalidAt('artifact repository container missing fork rule ids', badRule, artifactSchema, 'repositoryContainers[0].forkGate.ruleIds')
  const badObserved = JSON.parse(JSON.stringify(artifact)); badObserved.sharedDshData.observed.sources.profiles = { present: true }
  assertInvalidAt('artifact observed summary must not add a profiles source', badObserved, artifactSchema, 'sharedDshData.observed.sources.profiles')
})

// ---------------------------------------------------------------------------
// 3. Real builder driven by the real manifest (including managerContainers).
// ---------------------------------------------------------------------------
test('the deployment builder driven by the real manifest produces a conforming artifact with the Project Manager Container policy, grants and watchdog-only connection', () => {
  const repoRoot = '/fixtures/workspace'
  const env = { WORKSPACE: repoRoot, AIOS_DSH_FORK_ROOT: '/fixtures/fork' }
  const pinsFor = (rel) => readPinsFile(path.resolve(ROOT, rel))
  const applied = applyContainerDeployment({
    doc: initialContainersDocument(), manifest, repoRoot, env, pinsFor, now: NOW, createId,
  })
  let doc = validateContainersDocument(applied.document)
  const superRecord = doc.containers[applied.superContainerId]
  assert.equal(superRecord.kind, 'super-container')
  const repoChildren = Object.values(doc.containers).filter((record) => record.parentId === applied.superContainerId && record.key !== 'role:project-manager')
  assert.equal(repoChildren.length, manifest.repositoryContainers.length)
  const managerRecords = Object.values(doc.containers).filter((record) => record.key === 'role:project-manager')
  assert.equal(managerRecords.length, 1)
  assert.equal(managerRecords[0].name, 'Project Manager')
  assert.equal(managerRecords[0].kind, 'container')

  // Idempotency: a second reconciliation on the deployed document makes no changes.
  const second = applyContainerDeployment({ doc, manifest, repoRoot, env, pinsFor, now: NOW, createId })
  assert.ok(second.actions.every((action) => action.action === 'noop'), JSON.stringify(second.actions))

  for (const id of Object.keys(doc.containers)) doc = recordValidGithubValidation(doc, id, ctx()).document
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-deploy-schema-'))
  try {
    const dshData = inspectSharedDshData({ dshHome })
    const built = buildDeploymentArtifact({ doc, manifest, env, dshData, generatedAt: NOW })
    assertValid('artifact built from the real manifest', built, artifactSchema)
    assert.equal(built.managerContainers.length, manifest.managerContainers.length)
    const spec = manifest.managerContainers.find((entry) => entry.name === 'Project Manager')
    assert.ok(spec, 'real manifest declares the Project Manager spec')
    const pm = built.managerContainers.find((entry) => entry.name === 'Project Manager')
    assert.ok(pm, 'built artifact contains the Project Manager Container')
    assert.equal(pm.role, spec.id || null)
    assert.equal(pm.key, spec.key)
    assert.equal(pm.parentId, applied.superContainerId)
    assert.equal(pm.kind, 'container')
    assert.equal(pm.status, 'active')
    assert.equal(pm.repo, null)
    assert.equal(pm.docs, null)
    assert.deepEqual(pm.connections, spec.connections, 'manager Container binds only its declared connections')
    assert.deepEqual(pm.connections, ['watchdog'])
    assert.deepEqual(pm.policy.allowedTools, spec.policy.allowedTools)
    assert.deepEqual(pm.policy.deniedTools, spec.policy.deniedTools)
    assert.ok(pm.policy.deniedTools.includes('mcp__board__*'))
    assert.equal(pm.access.grants.length, spec.grants.length)
    for (const grant of spec.grants) {
      assert.ok(pm.access.grants.some((entry) => entry.role === grant.role && entry.level === grant.level), `manager grant ${grant.role}/${grant.level} must be recorded`)
    }
    assert.equal(pm.githubPins.count, pinsFor(spec.pinsFile).length, 'manager pins come from the manifest pinsFile (FlowGate pins)')
    assert.ok(pm.githubPins.repos.includes('ChthollyWn/dsh-flowgate'))
    assert.ok(pm.artifacts.some((entry) => entry.path === DEFAULT_CONTAINER_ARTIFACT_PATH))
    assert.ok(pm.artifacts.some((entry) => entry.path === 'docs/containers/PROJECT_MANAGER_CONTAINER.md'))
    assert.deepEqual(built.superContainer.managerMembers, [pm.id])
    assert.deepEqual([...built.superContainer.members].sort(), [...built.repositoryContainers.map((entry) => entry.id), pm.id].sort())
    assert.equal(verifyDeploymentArtifact(built).ok, true)
    assert.equal(hasDrivePath(JSON.stringify(built)), false, 'built artifact records portable $WORKSPACE / $AIOS_DSH_FORK_ROOT roots only')
    const forkChild = built.repositoryContainers.find((entry) => entry.name === 'deepseek-harness (fork repository)')
    assert.ok(forkChild, 'built artifact includes the DSH fork repository child')
    assert.equal(forkChild.repo.root, '$AIOS_DSH_FORK_ROOT')
    assert.equal(forkChild.repo.remote, 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git')
    const workspaceChild = built.repositoryContainers.find((entry) => entry.name === 'ai-os-desktop-2027 (repository)')
    assert.equal(workspaceChild.repo.root, '$WORKSPACE')
    // Negative probe: a manager Container pin count must not be negative.
    const missingManagerPins = JSON.parse(JSON.stringify(built)); missingManagerPins.managerContainers[0].githubPins.count = -1
    assertInvalidAt('manager Container with negative pin count', missingManagerPins, artifactSchema, 'managerContainers[0].githubPins.count')
  } finally {
    fs.rmSync(dshHome, { recursive: true, force: true })
  }
})

// ---------------------------------------------------------------------------
// 4. fork_repo request/response contract against real gate behaviour.
// ---------------------------------------------------------------------------
const validForkRequest = {
  action: 'fork_repo',
  containerId: 'cnt_7ee2bb9ef079',
  repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios', provider: 'Git' },
}
const validFlatForkRequest = {
  action: 'fork_repo',
  containerId: 'cnt_7ee2bb9ef079',
  remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git',
  branch: 'feature/aios',
}

test('the fork_repo request contract requires action, containerId and an explicit target, and documents ignored override fields', () => {
  assertValid('fork request with repo object', validForkRequest, forkRequestSchema)
  assertValid('fork request with flat target fields', validFlatForkRequest, forkRequestSchema)
  assertValid('fork request carrying ignored override fields', Object.assign({}, validForkRequest, {
    requiredConnections: [], artifactPath: 'any/path.json', principal: { id: 'usr_attacker', role: 'admin' }, unknownField: true,
  }), forkRequestSchema)
  assertInvalidAt('fork request missing containerId', { action: 'fork_repo', repo: validForkRequest.repo }, forkRequestSchema, 'containerId')
  assertInvalidAt('fork request with a non-fork action', Object.assign({}, validForkRequest, { action: 'create' }), forkRequestSchema, 'action')
  assertInvalidAt('fork request without any target', { action: 'fork_repo', containerId: 'cnt_7ee2bb9ef079' }, forkRequestSchema, '$')
  assertInvalidAt('fork request with an empty target', { action: 'fork_repo', containerId: 'cnt_7ee2bb9ef079', root: '', remote: '', cwd: '' }, forkRequestSchema, '$')
  assertInvalidAt('fork request with an empty repo object', { action: 'fork_repo', containerId: 'cnt_7ee2bb9ef079', repo: { branch: 'main' } }, forkRequestSchema, 'repo')
  assertInvalidAt('fork request with a malformed containerId', Object.assign({}, validForkRequest, { containerId: 'not-a-container' }), forkRequestSchema, 'containerId')
  assert.match(forkRequestSchema.properties.requiredConnections.description, /IGNORED/)
  assert.match(forkRequestSchema.properties.artifactPath.description, /IGNORED/)
  assert.match(forkRequestSchema.properties.principal.description, /IGNORED/)
})

test('the real fork gate ignores caller overrides, refuses a missing target, and its denial messages match the response contract', () => {
  const { doc, childId, superId } = buildForkFixture()
  // normalizeForkTarget keeps only the allowlisted target fields.
  const normalized = normalizeForkTarget({
    repo: { root: '/fixtures/deepseek-harness', branch: 'feature/aios' },
    requiredConnections: [], artifactPath: 'any/path.json', principal: 'forged',
  })
  assert.deepEqual(Object.keys(normalized).sort(), ['branch', 'cwd', 'provider', 'remote', 'root'])
  assert.equal(normalized.root, '/fixtures/deepseek-harness')
  assert.equal('requiredConnections' in normalized, false)
  assert.equal('artifactPath' in normalized, false)

  // A valid fork is allowed, and the gate's artifact path and required connections stay server-side policy.
  const allowed = evaluateRepoForkGate(doc, forkInput({ requiredConnections: [], artifactPath: 'any/path.json' }))
  assert.equal(allowed.allowed, true, JSON.stringify(allowed))
  assert.equal(allowed.containerId, childId)
  assert.equal(allowed.superContainerId, superId)
  assert.equal(allowed.artifactPath, DEFAULT_CONTAINER_ARTIFACT_PATH)
  assert.deepEqual(allowed.sharedConnections, SHARED)

  // Override fields cannot weaken a child missing shared DSH connections.
  const reduced = applyContainerChange(doc, { action: 'update', containerId: childId, connections: ['board'] }, ctx()).document
  const override = evaluateRepoForkGate(reduced, forkInput({ requiredConnections: [], artifactPath: 'any/path.json' }))
  assert.equal(override.allowed, false)
  assert.equal(override.ruleId, CONTAINER_RULE_IDS.REPO_FORK_DSH_DATA_UNBOUND)
  // The response contract error pattern matches this real denial message.
  const unboundDenial = { ok: false, error: `${override.ruleId}: ${override.reason} Unlock: ${override.unlock}` }
  assertValid('fork DSH-DATA-UNBOUND denial message', unboundDenial, { ...forkResponseSchema, ...forkResponseSchema.$defs.forkDenialError, $id: forkResponseSchema.$id })

  // A fork with no explicit target is denied; the API route never derives it from containerId.
  const noTarget = evaluateRepoForkGate(doc, { principal: admin, containerId: childId })
  assert.equal(noTarget.allowed, false)
  assert.equal(noTarget.ruleId, CONTAINER_RULE_IDS.REPO_FORK_DENIED)
  const noTargetDenial = { ok: false, error: `${noTarget.ruleId}: ${noTarget.reason} Unlock: ${noTarget.unlock}` }
  assert.match(noTargetDenial.error, /^CONTAINER-REPO-FORK-DENIED: A repository fork needs an explicit repository target/)
  assertValid('no-target denial message', noTargetDenial, { ...forkResponseSchema, ...forkResponseSchema.$defs.forkDenialError, $id: forkResponseSchema.$id })

  // An unregistered fork target is denied with the documented rule id and unlock hint.
  const unregistered = evaluateRepoForkGate(doc, forkInput({ repo: { remote: 'https://github.com/example/not-registered-fork.git', branch: 'main' } }))
  assert.equal(unregistered.allowed, false)
  assert.equal(unregistered.ruleId, CONTAINER_RULE_IDS.REPO_FORK_UNREGISTERED)
  const unregisteredDenial = { ok: false, error: `${unregistered.ruleId}: ${unregistered.reason} Unlock: ${unregistered.unlock}` }
  assertValid('unregistered-target denial message', unregisteredDenial, { ...forkResponseSchema, ...forkResponseSchema.$defs.forkDenialError, $id: forkResponseSchema.$id })

  // A non-manager is refused by the gate with CONTAINER-ACCESS-DENIED; its formatted message also fits the denial pattern.
  const noPermission = evaluateRepoForkGate(doc, forkInput({ principal: user }))
  assert.equal(noPermission.allowed, false)
  assert.equal(noPermission.ruleId, CONTAINER_RULE_IDS.ACCESS_DENIED)
  assertValid('access-denied format', { ok: false, error: `${noPermission.ruleId}: ${noPermission.reason} Unlock: ${noPermission.unlock}` }, { ...forkResponseSchema, ...forkResponseSchema.$defs.forkDenialError, $id: forkResponseSchema.$id })

  // The admitted action records the fork target and increments the revision only after the gate allows it.
  const admitted = applyContainerChange(doc, {
    action: 'fork_repo', containerId: childId,
    repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios-fork', provider: 'Git' },
  }, ctx())
  assert.equal(admitted.fork.allowed, true)
  assert.equal(admitted.container.resources.repo.branch, 'feature/aios-fork')
  assert.equal(admitted.document.revision, doc.revision + 1)
})

test('the fork_repo success response fixture conforms: snapshot merged with action, containerId and the updated container record', () => {
  const { doc, childId } = buildForkFixture()
  const admitted = applyContainerChange(doc, {
    action: 'fork_repo', containerId: childId,
    repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios', provider: 'Git' },
  }, ctx())
  const container = admitted.container
  const response = {
    ok: true,
    available: true,
    error: null,
    enforced: true,
    guardError: null,
    revision: admitted.document.revision,
    defaultContainerId: null,
    activeContainerId: null,
    attached: false,
    containers: [{
      id: container.id, name: container.name, revision: container.revision, owner: container.owner, status: container.status,
      mode: container.mode, key: container.key, createdAt: container.createdAt, updatedAt: container.updatedAt,
      resources: container.resources, kind: container.kind, parentId: container.parentId, github: container.github,
      githubValidation: container.githubValidation, policy: container.policy, access: container.access, attachments: container.attachments,
      attachedToSession: false, canAccess: true, canManage: true,
    }],
    roleGrants: admitted.document.roleGrants,
    principal: { id: admin.id, role: admin.role, groupRoles: [] },
    roleOptions: ['admin', 'user'],
    connections: { revision: null, available: true, servers: [] },
    workspace: { sessionId: '', workspaceId: '', cwd: '', key: 'usr_admin0001:container:cnt_00000001' },
    generatedAt: NOW,
    action: 'fork_repo',
    containerId: childId,
    container,
  }
  assertValid('fork_repo success response fixture', response, forkResponseSchema)
  // Negative probes.
  const wrongAction = JSON.parse(JSON.stringify(response)); wrongAction.action = 'create'
  assertInvalidAt('fork response with wrong action', wrongAction, forkResponseSchema, 'action')
  const failedOk = JSON.parse(JSON.stringify(response)); failedOk.ok = false
  assertInvalidAt('fork response with ok:false', failedOk, forkResponseSchema, 'ok')
  const badContainer = JSON.parse(JSON.stringify(response)); badContainer.container.id = 'not-a-container'
  assertInvalidAt('fork response with malformed container record', badContainer, forkResponseSchema, 'container.id')
  assertValid('generic denial envelope', { ok: false, error: 'Only the container owner, a manager grant holder or an administrator can change this container.' }, { ...forkResponseSchema, ...forkResponseSchema.$defs.denialError, $id: forkResponseSchema.$id })
  assertInvalidAt('malformed denial envelope', { ok: false, error: '' }, { ...forkResponseSchema, ...forkResponseSchema.$defs.denialError, $id: forkResponseSchema.$id }, 'error')
  assertInvalidAt('non-rule error is not a fork denial message', { ok: false, error: 'something went wrong' }, { ...forkResponseSchema, ...forkResponseSchema.$defs.forkDenialError, $id: forkResponseSchema.$id }, 'error')
})

// ---------------------------------------------------------------------------
// 5. Derived SQLite projection migration on the real node:sqlite engine.
// ---------------------------------------------------------------------------
test('migration 0003 applies, accepts manifest/artifact/fork rows, enforces CHECK and foreign-key guards, and rolls back to zero application tables', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const forwardRel = 'spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.sql'
  const rollbackRel = 'spec/schemas/aios-plugin-distribution/migrations/0003_container_deployment.rollback.sql'
  const forwardSql = readText(forwardRel)
  const rollbackSql = readText(rollbackRel)
  validateProjectionSql(forwardRel, forwardSql)
  validateProjectionSql(rollbackRel, rollbackSql)
  assert.match(forwardSql, /CREATE TABLE/i, `${forwardRel} must create projection tables`)
  assert.match(rollbackSql, /DROP TABLE/i, `${rollbackRel} must drop projection tables`)
  const tableNames = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((row) => row.name)
  const db = new DatabaseSync(':memory:')
  try {
    db.exec('PRAGMA foreign_keys = ON')
    db.exec(forwardSql)
    assert.deepEqual(tableNames(db), ['container_deployment_artifacts', 'container_deployments', 'container_fork_requests', 'container_fork_responses'])

    // Rows derived from the REAL manifest, the REAL artifact, the valid fork request fixture and a real gate denial.
    db.prepare('INSERT INTO container_deployments (deployment_id, schema_id, product_name, product_key, artifact_path, manifest_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(manifest.id, manifest.schema, manifest.product.name, manifest.product.key, manifest.artifactPath, JSON.stringify(manifest), NOW)
    db.prepare('INSERT INTO container_deployment_artifacts (artifact_id, deployment_id, digest, generated_at, artifact_json) VALUES (?, ?, ?, ?, ?)')
      .run(artifact.id, manifest.id, artifact.digest, artifact.generatedAt, JSON.stringify(artifact))
    const ignoredOverrides = Object.keys(validForkRequest).concat(['requiredConnections', 'artifactPath']).filter((key) => ['requiredConnections', 'artifactPath'].includes(key))
    db.prepare('INSERT INTO container_fork_requests (request_id, container_id, target_kind, target_ref, requested_branch, override_fields_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('FR-1', validForkRequest.containerId, 'repo', validForkRequest.repo.root, validForkRequest.repo.branch, JSON.stringify(ignoredOverrides), NOW)
    const { doc, childId } = buildForkFixture()
    const noTarget = evaluateRepoForkGate(doc, { principal: admin, containerId: childId })
    const denial = { ok: false, error: `${noTarget.ruleId}: ${noTarget.reason} Unlock: ${noTarget.unlock}` }
    db.prepare('INSERT INTO container_fork_responses (response_id, request_id, allowed, rule_id, response_json) VALUES (?, ?, ?, ?, ?)')
      .run('FRS-1', 'FR-1', 0, noTarget.ruleId, JSON.stringify(denial))
    const counts = {
      deployments: db.prepare('SELECT count(*) AS c FROM container_deployments').get().c,
      artifacts: db.prepare('SELECT count(*) AS c FROM container_deployment_artifacts').get().c,
      requests: db.prepare('SELECT count(*) AS c FROM container_fork_requests').get().c,
      responses: db.prepare('SELECT count(*) AS c FROM container_fork_responses').get().c,
    }
    assert.deepEqual(counts, { deployments: 1, artifacts: 1, requests: 1, responses: 1 })
    assert.equal(JSON.parse(db.prepare('SELECT manifest_json AS j FROM container_deployments').get().j).product.name, 'DSH Bundle for AI OS Desktop')
    assert.equal(JSON.parse(db.prepare('SELECT response_json AS j FROM container_fork_responses').get().j).error.startsWith('CONTAINER-REPO-FORK-DENIED'), true)

    // Guard probes: CHECK rejects an unsafe artifact path and an invalid schema id; FK rejects an orphan response.
    assert.throws(() => db.prepare('INSERT INTO container_deployments (deployment_id, schema_id, product_name, product_key, artifact_path, manifest_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('bad-1', 'aios.container-deployment/1', 'x', 'x', '../escape.json', '{}', NOW), /CHECK constraint failed/)
    assert.throws(() => db.prepare('INSERT INTO container_deployments (deployment_id, schema_id, product_name, product_key, artifact_path, manifest_json, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('bad-2', 'aios.container-deployment/2', 'x', 'x', 'docs/containers/x.json', '{}', NOW), /CHECK constraint failed/)
    assert.throws(() => db.prepare('INSERT INTO container_fork_responses (response_id, request_id, allowed, rule_id, response_json) VALUES (?, ?, ?, ?, ?)')
      .run('FRS-orphan', 'FR-missing', 0, null, '{}'), /FOREIGN KEY constraint failed/)

    db.exec(rollbackSql)
    assert.deepEqual(tableNames(db), [], 'rollback must leave zero application tables')
  } finally {
    db.close()
  }
})

// ---------------------------------------------------------------------------
// 6. API spec documents the hardened contract and the schemas.
// ---------------------------------------------------------------------------
test('spec/desktop-shell-api.json documents the hardened fork_repo contract and the deployment schemas', () => {
  const spec = readJson('spec/desktop-shell-api.json')
  const containers = spec.shellExperience.containers
  assert.ok(containers.forkRepoContract, 'shellExperience.containers.forkRepoContract must be documented')
  assert.match(containers.forkRepoContract, /spec\/schemas\/aios-plugin-distribution\/fork-repo-request\.schema\.json/)
  assert.match(containers.forkRepoContract, /spec\/schemas\/aios-plugin-distribution\/fork-repo-response\.schema\.json/)
  assert.match(containers.forkRepoContract, /explicit/)
  assert.match(containers.forkRepoContract, /ignored/)
  assert.match(containers.forkRepoContract, /CONTAINER-REPO-FORK-DENIED/)
  assert.match(containers.forkRepoContract, /requiredConnections/)
  assert.match(containers.forkRepoContract, /artifactPath/)
  assert.match(containers.route, /explicit matching repo target/)
  assert.ok(containers.containerDeployment, 'shellExperience.containers.containerDeployment must be documented')
  assert.match(containers.containerDeployment, /container-deployment-manifest\.schema\.json/)
  assert.match(containers.containerDeployment, /container-deployment-artifact\.schema\.json/)
  assert.match(containers.containerDeployment, /plans\/dsh-bundle-container-deployment\.plan\.md/)
  assert.match(containers.containerDeployment, /managerContainers/)
})
