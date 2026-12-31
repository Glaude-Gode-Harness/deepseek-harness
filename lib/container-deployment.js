/**
 * DSH Bundle for AI OS Desktop — container deployment, artifact and shared DSH data.
 *
 * Reads the committed deployment manifest, reconciles the live aios_containers
 * document into one product Super Container plus its repository child Containers
 * and role/manager child Containers (e.g. the Project Manager),
 * and builds the portable container deployment artifact that is shipped in the
 * bundle and copied into the current desktop DSH home.
 *
 * The manifest is the deployment input; the live aios_containers record remains
 * the mutable authority. This module never reads credentials and never writes
 * files itself (the CLI in scripts/container-deploy.mjs handles file IO/backups).
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  applyContainerChange, DEFAULT_CONTAINER_ARTIFACT_PATH, generateContainerId, normalizeForkTarget, validateContainersDocument,
} from './containers.js'
import { computeGithubPinsDigest, evaluateGithubPinGate, normalizeGithubPins } from './github-pins.js'
import { policyPatternIsValid } from './watchdog-policy.js'

export const DEPLOYMENT_MANIFEST_SCHEMA = 'aios.container-deployment/1'
export const DEPLOYMENT_ARTIFACT_SCHEMA = 'aios.container-deployment-artifact/1'
export const DEPLOYMENT_ARTIFACT_ID = 'dsh-bundle-aios-desktop'

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

export function loadDeploymentManifest(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const manifest = JSON.parse(text)
  if (manifest.schema !== DEPLOYMENT_MANIFEST_SCHEMA) throw new Error(`unsupported deployment manifest schema: ${manifest.schema}`)
  if (!isPlainObject(manifest.product) || !manifest.product.name) throw new Error('deployment manifest requires product.name')
  if (!manifest.artifactPath) throw new Error('deployment manifest requires artifactPath')
  if (typeof manifest.artifactPath !== 'string'
    || manifest.artifactPath.includes('\\')
    || path.isAbsolute(manifest.artifactPath)
    || /^[A-Za-z]:/.test(manifest.artifactPath)
    || manifest.artifactPath.split('/').includes('..')
    || !/^docs\/containers\/[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(manifest.artifactPath)) {
    throw new Error('deployment manifest artifactPath must be a relative JSON path directly under docs/containers/ (no absolute path, drive letter or ..)')
  }
  validateManagerContainers(manifest.managerContainers)
  return manifest
}

const MANAGER_ARTIFACT_PATH_PATTERN = /^docs\/containers\/[A-Za-z0-9][A-Za-z0-9._-]*\.(json|md)$/
const CONNECTION_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

function validateManagerArtifacts(spec, label) {
  if (spec.artifacts === undefined) return
  if (!Array.isArray(spec.artifacts)) throw new Error(label + '.artifacts must be an array')
  for (const entry of spec.artifacts) {
    const entryPath = typeof entry === 'string' ? entry : (isPlainObject(entry) ? entry.path : '')
    if (typeof entryPath !== 'string' || entryPath.includes('\\') || path.isAbsolute(entryPath)
      || /^[A-Za-z]:/.test(entryPath) || entryPath.split('/').includes('..')
      || !MANAGER_ARTIFACT_PATH_PATTERN.test(entryPath)) {
      throw new Error(label + '.artifacts must be relative paths directly under docs/containers/ (no absolute path, drive letter or ..)')
    }
  }
}

/** Validate the optional managerContainers (non-repository role child Containers) section. */
function validateManagerContainers(value) {
  if (value === undefined) return
  if (!Array.isArray(value)) throw new Error('deployment manifest managerContainers must be an array')
  for (const spec of value) {
    if (!isPlainObject(spec)) throw new Error('deployment manifest managerContainers entries must be objects')
    const label = 'managerContainers[' + (spec.key || spec.name || '?') + ']'
    if (typeof spec.name !== 'string' || !spec.name.trim()) throw new Error(label + ' requires a name')
    if (typeof spec.key !== 'string' || !spec.key.trim()) throw new Error(label + ' requires a key')
    if (spec.connections !== undefined
      && (!Array.isArray(spec.connections) || spec.connections.some((name) => typeof name !== 'string' || !CONNECTION_NAME_PATTERN.test(name.trim())))) {
      throw new Error(label + '.connections must be an array of MCP server names')
    }
    if (spec.policy !== undefined) {
      if (!isPlainObject(spec.policy)) throw new Error(label + '.policy must be an object')
      for (const field of ['allowedTools', 'deniedTools']) {
        const list = spec.policy[field]
        if (list === undefined || list === null) continue
        if (!Array.isArray(list)) throw new Error(label + '.policy.' + field + ' must be an array or null')
        for (const pattern of list) {
          if (!policyPatternIsValid(pattern)) throw new Error(label + '.policy.' + field + ' contains an invalid tool pattern: ' + String(pattern))
        }
      }
    }
    if (spec.grants !== undefined) {
      if (!Array.isArray(spec.grants)) throw new Error(label + '.grants must be an array')
      for (const grant of spec.grants) {
        if (!isPlainObject(grant)) throw new Error(label + '.grants entries must be objects')
        if (!grant.role && !grant.principalId && !grant.groupId) throw new Error(label + '.grants entries need a role, principalId or groupId')
        if (grant.level !== undefined && grant.level !== 'manage' && grant.level !== 'use') throw new Error(label + '.grants level must be manage or use')
      }
    }
    validateManagerArtifacts(spec, label)
  }
}

export function readPinsFile(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  if (Array.isArray(raw)) return raw
  if (raw && Array.isArray(raw.github)) return raw.github
  if (raw && Array.isArray(raw.pins)) return raw.pins
  throw new Error('pins file must be a JSON array or an object with a github array')
}

/** Resolve a manifest repo reference using environment tokens (never a hard-coded host path in the manifest). */
export function resolveManifestRepo(spec, env = {}) {
  const repo = isPlainObject(spec) ? spec : {}
  const resolveToken = (value) => {
    if (typeof value !== 'string' || !value) return ''
    if (value.startsWith('$')) {
      const key = value.slice(1)
      if (!env[key]) throw new Error(`repo reference ${value} is not set (pass ${key} in the environment)`)
      return env[key]
    }
    return value
  }
  return normalizeForkTarget({
    repo: {
      cwd: resolveToken(repo.cwd),
      root: resolveToken(repo.root),
      remote: repo.remote || '',
      branch: repo.branch || '',
      provider: repo.provider || 'Git',
    },
  })
}

function sameRemote(a, b) {
  return String(a || '').trim().replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase() === String(b || '').trim().replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase()
}

function sameRoot(a, b) {
  return String(a || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() === String(b || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

function repoMatches(containerRepo, desired) {
  if (!containerRepo || !desired) return false
  const remoteMatch = Boolean(desired.remote && containerRepo.remote && sameRemote(containerRepo.remote, desired.remote))
  const rootMatch = Boolean(desired.root && containerRepo.root && sameRoot(containerRepo.root, desired.root))
  if (desired.remote && containerRepo.remote && !remoteMatch) return false
  if (desired.root && containerRepo.root && !rootMatch) return false
  return remoteMatch || rootMatch
}

function findSuper(doc, manifest) {
  const product = manifest.product || {}
  if (product.existingId && doc.containers[product.existingId]) return doc.containers[product.existingId]
  if (product.key) {
    const byKey = Object.values(doc.containers).find((record) => record.key === product.key)
    if (byKey) return byKey
  }
  return Object.values(doc.containers).find((record) => record.kind === 'super-container' && record.name === product.name) || null
}

function findChild(doc, spec, desiredRepo) {
  if (spec.existingId && doc.containers[spec.existingId]) return doc.containers[spec.existingId]
  if (spec.key) {
    const byKey = Object.values(doc.containers).find((record) => record.key === spec.key)
    if (byKey) return byKey
  }
  return Object.values(doc.containers).find((record) => record.kind === 'container'
    && repoMatches(record.resources && record.resources.repo, desiredRepo)) || null
}

function artifactEntries(container, artifactPath, now) {
  const current = container && container.resources && Array.isArray(container.resources.artifacts) ? container.resources.artifacts : []
  if (current.some((entry) => entry && entry.path === artifactPath)) return current
  return current.concat([{ path: artifactPath, label: 'DSH Bundle container artifact', addedAt: now }])
}

function connectionsFor(manifest) {
  const list = manifest.sharedDshData && Array.isArray(manifest.sharedDshData.connections) ? manifest.sharedDshData.connections : []
  return Array.from(new Set(list.map((name) => String(name || '').trim()).filter(Boolean)))
}

function managerSpecs(manifest) {
  return Array.isArray(manifest.managerContainers) ? manifest.managerContainers : []
}

/** A manager Container binds only the connections its spec declares; it never inherits ambient shared connections. */
function managerConnections(spec, sharedConnections) {
  const list = Array.isArray(spec.connections) ? spec.connections : sharedConnections
  return Array.from(new Set(list.map((name) => String(name || '').trim()).filter(Boolean)))
}

function uniquePatterns(list, fallback) {
  if (!Array.isArray(list)) return fallback
  return Array.from(new Set(list.map((pattern) => String(pattern))))
}

function managerPolicy(spec) {
  const source = isPlainObject(spec.policy) ? spec.policy : {}
  return {
    allowedTools: uniquePatterns(source.allowedTools, null),
    deniedTools: uniquePatterns(source.deniedTools, []),
  }
}

/** Desired grants in the same normalized shape lib/containers.js normalizeGrants produces. */
function normalizeManagerGrants(value) {
  if (!Array.isArray(value)) return []
  return value.map((entry) => {
    const grant = {}
    if (entry.principalId) grant.principalId = String(entry.principalId).trim()
    if (entry.role) grant.role = String(entry.role).trim().toLowerCase()
    if (entry.groupId) grant.groupId = String(entry.groupId).trim()
    grant.level = entry.level === 'manage' ? 'manage' : 'use'
    return grant
  })
}

function managerArtifactEntries(spec) {
  return (Array.isArray(spec.artifacts) ? spec.artifacts : []).map((entry) => {
    if (typeof entry === 'string') return { path: entry, label: null }
    return { path: entry.path, label: entry.label || null }
  })
}

function createdManagerArtifacts(artifactPath, spec, now) {
  const list = [{ path: artifactPath, label: 'DSH Bundle container artifact', addedAt: now }]
  for (const artifact of managerArtifactEntries(spec)) {
    const entry = { path: artifact.path }
    if (artifact.label) entry.label = artifact.label
    entry.addedAt = now
    list.push(entry)
  }
  return list
}

function desiredManagerArtifacts(container, artifactPath, spec, now) {
  const current = container && container.resources && Array.isArray(container.resources.artifacts) ? container.resources.artifacts : []
  const desired = current.map((entry) => Object.assign({}, entry))
  const ensure = (artifact) => {
    if (desired.some((entry) => entry.path === artifact.path)) return
    const added = { path: artifact.path }
    if (artifact.label) added.label = artifact.label
    added.addedAt = now
    desired.push(added)
  }
  ensure({ path: artifactPath, label: 'DSH Bundle container artifact' })
  for (const artifact of managerArtifactEntries(spec)) ensure(artifact)
  return desired
}

function sameArtifactPaths(a, b) {
  const left = Array.isArray(a) ? a.map((entry) => entry && entry.path) : []
  const right = Array.isArray(b) ? b.map((entry) => entry && entry.path) : []
  return JSON.stringify(left) === JSON.stringify(right)
}

function findManagerChild(doc, spec) {
  if (spec.existingId && doc.containers[spec.existingId]) return doc.containers[spec.existingId]
  if (spec.key) {
    const byKey = Object.values(doc.containers).find((record) => record.key === spec.key)
    if (byKey) return byKey
  }
  return null
}

function desiredManagerRepo(spec, repoRoot, env) {
  return spec.repo ? resolveManifestRepo(spec.repo, { WORKSPACE: repoRoot, ...env }) : null
}

function desiredManagerDocs(spec) {
  const raw = spec.docs
  if (raw === null || raw === undefined || raw === '') return null
  const source = typeof raw === 'string' ? { repo: raw } : raw
  if (!isPlainObject(source)) return null
  const repo = String(source.repo || '').trim().slice(0, 500)
  if (!repo) return null
  return { repo, required: source.required === true }
}

function managerDocsMatch(current, desired) {
  if (!current && !desired) return true
  if (!current || !desired) return false
  return current.repo === desired.repo && Boolean(current.required) === Boolean(desired.required)
}

function sameManagerRepo(current, desired) {
  if (!current && !desired) return true
  if (!current || !desired) return false
  return sameRoot(current.root, desired.root) && sameRemote(current.remote, desired.remote)
    && (current.branch || '') === (desired.branch || '') && (current.provider || 'Git') === (desired.provider || 'Git')
}

function pinsDiffer(container, desiredPins) {
  if (!Array.isArray(desiredPins)) return false
  try {
    return computeGithubPinsDigest(Array.isArray(container.github) ? container.github : []) !== computeGithubPinsDigest(desiredPins)
  } catch { return true }
}

/** Read a pins file during a read-only plan; a missing file is reported as unknown, not fatal. */
function pinsForPlan(repoRoot, pinsFile) {
  if (!pinsFile) return null
  try {
    const file = path.resolve(repoRoot, pinsFile)
    if (!fs.existsSync(file)) return null
    return normalizeGithubPins(readPinsFile(file))
  } catch { return null }
}

function desiredManagerPins(spec, pinsFor) {
  if (!spec || !spec.pinsFile || typeof pinsFor !== 'function') return null
  const raw = pinsFor(spec.pinsFile)
  if (raw === null || raw === undefined) return null
  return normalizeGithubPins(raw)
}

/**
 * Plan the deployment without mutating. Actions list create/update/noop per
 * container. `pins` are read from the manifest's files relative to repoRoot.
 */
export function planContainerDeployment({ doc, manifest, repoRoot, env = {}, now = new Date().toISOString() }) {
  const artifactPath = manifest.artifactPath || DEFAULT_CONTAINER_ARTIFACT_PATH
  const sharedConnections = connectionsFor(manifest)
  const actions = []
  const superRecord = findSuper(doc, manifest)
  if (!superRecord) {
    actions.push({
      target: 'super-container', action: 'create', name: manifest.product.name,
      kind: 'super-container', pinsFile: manifest.superContainer && manifest.superContainer.pinsFile || null,
      artifacts: [artifactPath], connections: sharedConnections,
    })
  } else {
    const desiredArtifacts = artifactEntries(superRecord, artifactPath, now)
    const changes = []
    if (superRecord.name !== manifest.product.name) changes.push('name')
    if (superRecord.kind !== 'super-container') changes.push('kind')
    if (superRecord.status !== 'active') changes.push('status')
    if (JSON.stringify(superRecord.resources.connections) !== JSON.stringify(sharedConnections)) changes.push('connections')
    if (superRecord.resources.artifacts.length !== desiredArtifacts.length) changes.push('artifacts')
    if (!evaluateGithubPinGate(superRecord).ok) changes.push('githubPins')
    actions.push({ target: 'super-container', action: changes.length ? 'update' : 'noop', containerId: superRecord.id, changes, name: manifest.product.name })
  }
  for (const spec of manifest.repositoryContainers || []) {
    const desiredRepo = resolveManifestRepo(spec.repo, { WORKSPACE: repoRoot, ...env })
    const existing = findChild(doc, spec, desiredRepo)
    if (!existing) {
      actions.push({
        target: 'repository-container', action: 'create', name: spec.name, kind: 'container',
        parent: manifest.product.name, repo: desiredRepo, pinsFile: spec.pinsFile || null,
        artifacts: [artifactPath], connections: sharedConnections,
      })
      continue
    }
    const desiredArtifacts = artifactEntries(existing, artifactPath, now)
    const changes = []
    if (existing.name !== spec.name) changes.push('name')
    if (existing.parentId !== (superRecord && superRecord.id)) changes.push('parentId')
    if (existing.kind !== 'container') changes.push('kind')
    if (existing.status !== 'active') changes.push('status')
    if (!sameRoot(existing.resources.repo && existing.resources.repo.root, desiredRepo.root)
      || !sameRemote(existing.resources.repo && existing.resources.repo.remote, desiredRepo.remote)
      || (existing.resources.repo && existing.resources.repo.branch) !== desiredRepo.branch) changes.push('repo')
    if (JSON.stringify(existing.resources.connections) !== JSON.stringify(sharedConnections)) changes.push('connections')
    if (existing.resources.artifacts.length !== desiredArtifacts.length) changes.push('artifacts')
    if (!evaluateGithubPinGate(existing).ok) changes.push('githubPins')
    actions.push({ target: 'repository-container', action: changes.length ? 'update' : 'noop', containerId: existing.id, name: spec.name, changes })
  }
  for (const spec of managerSpecs(manifest)) {
    const existing = findManagerChild(doc, spec)
    const desiredConnections = managerConnections(spec, sharedConnections)
    const desiredPolicyValue = managerPolicy(spec)
    const desiredGrants = normalizeManagerGrants(spec.grants)
    if (!existing) {
      actions.push({
        target: 'manager-container', action: 'create', name: spec.name, kind: 'container',
        parent: manifest.product.name, key: spec.key, pinsFile: spec.pinsFile || null,
        artifacts: createdManagerArtifacts(artifactPath, spec, now).map((entry) => entry.path),
        connections: desiredConnections, policy: desiredPolicyValue, grants: desiredGrants,
      })
      continue
    }
    const desiredArtifacts = desiredManagerArtifacts(existing, artifactPath, spec, now)
    const desiredRepo = desiredManagerRepo(spec, repoRoot, env)
    const desiredPins = pinsForPlan(repoRoot, spec.pinsFile)
    const changes = []
    if (existing.name !== spec.name) changes.push('name')
    if (existing.parentId !== (superRecord && superRecord.id)) changes.push('parentId')
    if (existing.kind !== 'container') changes.push('kind')
    if (existing.status !== 'active') changes.push('status')
    if (!sameManagerRepo(existing.resources.repo, desiredRepo)) changes.push('repo')
    if (!managerDocsMatch(existing.resources.docs, desiredManagerDocs(spec))) changes.push('docs')
    if (JSON.stringify(existing.resources.connections) !== JSON.stringify(desiredConnections)) changes.push('connections')
    if (JSON.stringify(existing.policy) !== JSON.stringify(desiredPolicyValue)) changes.push('policy')
    if (JSON.stringify(existing.access.grants) !== JSON.stringify(desiredGrants)) changes.push('grants')
    if (!sameArtifactPaths(existing.resources.artifacts, desiredArtifacts)) changes.push('artifacts')
    if (pinsDiffer(existing, desiredPins)) changes.push('pins')
    if (!evaluateGithubPinGate(existing).ok) changes.push('githubPins')
    actions.push({ target: 'manager-container', action: changes.length ? 'update' : 'noop', containerId: existing.id, name: spec.name, changes })
  }
  return { ok: true, product: manifest.product.name, artifactPath, sharedConnections, actions }
}

/**
 * Reconcile the container document to the manifest. Pure with respect to the
 * caller's document (applyContainerChange clones/validates); returns the new
 * document + action log with ids. Does not perform network pin verification.
 */
export function applyContainerDeployment({ doc, manifest, repoRoot, env = {}, actor = { id: 'local-owner', role: 'admin' }, pinsFor = null, now = new Date().toISOString(), createId = generateContainerId }) {
  const artifactPath = manifest.artifactPath || DEFAULT_CONTAINER_ARTIFACT_PATH
  const sharedConnections = connectionsFor(manifest)
  const context = { actor, now, createId }
  let current = doc
  const log = []
  let superRecord = findSuper(current, manifest)
  const superSpec = manifest.superContainer || {}
  if (!superRecord) {
    const pins = pinsFor && superSpec.pinsFile ? pinsFor(superSpec.pinsFile) : []
    const created = applyContainerChange(current, {
      action: 'create', name: manifest.product.name, kind: 'super-container',
      key: manifest.product.key || '', github: pins, connections: sharedConnections,
      artifacts: [{ path: artifactPath, label: 'DSH Bundle container artifact' }],
    }, context)
    current = created.document
    superRecord = created.container
    log.push({ action: 'create', target: 'super-container', containerId: superRecord.id, name: superRecord.name, pins: superRecord.github.length })
  } else {
    const desiredArtifacts = artifactEntries(superRecord, artifactPath, now)
    const changes = {}
    if (superRecord.name !== manifest.product.name) changes.name = manifest.product.name
    if (superRecord.status !== 'active') changes.status = 'active'
    if (JSON.stringify(superRecord.resources.connections) !== JSON.stringify(sharedConnections)) changes.connections = sharedConnections
    const artifactsChanged = superRecord.resources.artifacts.length !== desiredArtifacts.length
    if (artifactsChanged || changes.connections) changes.resources = {}
    if (artifactsChanged) changes.resources.artifacts = desiredArtifacts
    if (changes.connections) changes.resources.connections = sharedConnections
    const patch = Object.assign({ action: 'update', containerId: superRecord.id }, changes)
    if (Object.keys(changes).length > 0) {
      const updated = applyContainerChange(current, patch, context)
      current = updated.document
      superRecord = updated.container
      log.push({ action: 'update', target: 'super-container', containerId: superRecord.id, changes: Object.keys(changes) })
    } else {
      log.push({ action: 'noop', target: 'super-container', containerId: superRecord.id })
    }
  }
  for (const spec of manifest.repositoryContainers || []) {
    const desiredRepo = resolveManifestRepo(spec.repo, { WORKSPACE: repoRoot, ...env })
    let record = findChild(current, spec, desiredRepo)
    if (!record) {
      const pins = spec.pinsFile && pinsFor ? pinsFor(spec.pinsFile) : []
      const created = applyContainerChange(current, {
        action: 'create', name: spec.name, kind: 'container', key: spec.key || '',
        parentId: superRecord.id, repo: desiredRepo, github: pins,
        connections: sharedConnections, artifacts: [{ path: artifactPath, label: 'DSH Bundle container artifact' }],
      }, context)
      current = created.document
      record = created.container
      log.push({ action: 'create', target: 'repository-container', containerId: record.id, name: record.name, parentId: record.parentId, pins: record.github.length })
      continue
    }
    const desiredArtifacts = artifactEntries(record, artifactPath, now)
    const changes = {}
    if (record.name !== spec.name) changes.name = spec.name
    if (record.parentId !== superRecord.id) changes.parentId = superRecord.id
    if (record.status !== 'active') changes.status = 'active'
    const currentRepo = record.resources.repo || { cwd: '', root: '', remote: '', branch: '', provider: 'Git' }
    if (!sameRoot(currentRepo.root, desiredRepo.root) || !sameRemote(currentRepo.remote, desiredRepo.remote)
      || currentRepo.branch !== desiredRepo.branch || (desiredRepo.provider && currentRepo.provider !== desiredRepo.provider)) {
      changes.resources = Object.assign({}, changes.resources, { repo: {
        cwd: desiredRepo.cwd || currentRepo.cwd || '', root: desiredRepo.root || currentRepo.root || '',
        remote: desiredRepo.remote || currentRepo.remote || '', branch: desiredRepo.branch || currentRepo.branch || '',
        provider: desiredRepo.provider || currentRepo.provider || 'Git',
      } })
    }
    if (JSON.stringify(record.resources.connections) !== JSON.stringify(sharedConnections)) {
      changes.resources = Object.assign({}, changes.resources, { connections: sharedConnections })
    }
    if (record.resources.artifacts.length !== desiredArtifacts.length) {
      changes.resources = Object.assign({}, changes.resources, { artifacts: desiredArtifacts })
    }
    if (Object.keys(changes).length > 0) {
      const updated = applyContainerChange(current, Object.assign({ action: 'update', containerId: record.id }, changes), context)
      current = updated.document
      record = updated.container
      log.push({ action: 'update', target: 'repository-container', containerId: record.id, changes: Object.keys(changes) })
    } else {
      log.push({ action: 'noop', target: 'repository-container', containerId: record.id })
    }
  }
  for (const spec of managerSpecs(manifest)) {
    const desiredConnections = managerConnections(spec, sharedConnections)
    const desiredPolicyValue = managerPolicy(spec)
    const desiredGrantsValue = normalizeManagerGrants(spec.grants)
    const desiredRepo = desiredManagerRepo(spec, repoRoot, env)
    const desiredDocsValue = desiredManagerDocs(spec)
    const desiredPins = desiredManagerPins(spec, pinsFor)
    let record = findManagerChild(current, spec)
    if (!record) {
      const created = applyContainerChange(current, {
        action: 'create', name: spec.name, kind: 'container', key: spec.key || '',
        parentId: superRecord.id, repo: desiredRepo, docs: desiredDocsValue,
        github: desiredPins || [], connections: desiredConnections, policy: desiredPolicyValue,
        grants: desiredGrantsValue, artifacts: createdManagerArtifacts(artifactPath, spec, now),
      }, context)
      current = created.document
      record = created.container
      log.push({
        action: 'create', target: 'manager-container', containerId: record.id, name: record.name,
        parentId: record.parentId, key: record.key, pins: record.github.length,
        connections: record.resources.connections.slice(),
      })
      continue
    }
    const desiredArtifacts = desiredManagerArtifacts(record, artifactPath, spec, now)
    const changes = {}
    if (record.name !== spec.name) changes.name = spec.name
    if (record.parentId !== superRecord.id) changes.parentId = superRecord.id
    if (record.status !== 'active') changes.status = 'active'
    if (!sameManagerRepo(record.resources.repo, desiredRepo)) {
      changes.resources = Object.assign({}, changes.resources, { repo: desiredRepo })
    }
    if (!managerDocsMatch(record.resources.docs, desiredDocsValue)) {
      changes.resources = Object.assign({}, changes.resources, {
        docs: desiredDocsValue ? { repo: desiredDocsValue.repo, required: desiredDocsValue.required } : null,
      })
    }
    if (JSON.stringify(record.resources.connections) !== JSON.stringify(desiredConnections)) {
      changes.resources = Object.assign({}, changes.resources, { connections: desiredConnections })
    }
    if (!sameArtifactPaths(record.resources.artifacts, desiredArtifacts)) {
      changes.resources = Object.assign({}, changes.resources, { artifacts: desiredArtifacts })
    }
    if (JSON.stringify(record.policy) !== JSON.stringify(desiredPolicyValue)) {
      changes.policy = desiredPolicyValue
    }
    if (desiredPins && pinsDiffer(record, desiredPins)) changes.github = desiredPins
    const grantsChanged = JSON.stringify(record.access.grants) !== JSON.stringify(desiredGrantsValue)
    const changeKeys = Object.keys(changes)
    if (grantsChanged) changeKeys.push('grants')
    if (changeKeys.length > 0) {
      const updated = applyContainerChange(current, Object.assign({ action: 'update', containerId: record.id }, changes), context)
      current = updated.document
      record = updated.container
      if (grantsChanged) {
        // applyContainerChange has no update action for access.grants yet; patch the
        // validated record through the public document validator so the grants stay
        // schema-validated and the revision bump from the update above is kept.
        const patched = JSON.parse(JSON.stringify(current))
        patched.containers[record.id].access = { grants: desiredGrantsValue }
        current = validateContainersDocument(patched)
        record = current.containers[record.id]
      }
      log.push({ action: 'update', target: 'manager-container', containerId: record.id, changes: changeKeys })
    } else {
      log.push({ action: 'noop', target: 'manager-container', containerId: record.id })
    }
  }
  return { document: current, actions: log, superContainerId: superRecord.id }
}

function portableRepo(repo, env = {}) {
  if (!repo) return null
  let root = repo.root || ''
  if (env.WORKSPACE && root && sameRoot(root, env.WORKSPACE)) root = '$WORKSPACE'
  else if (env.AIOS_DSH_FORK_ROOT && root && sameRoot(root, env.AIOS_DSH_FORK_ROOT)) root = '$AIOS_DSH_FORK_ROOT'
  return { cwd: '', root, remote: repo.remote || '', branch: repo.branch || '', provider: repo.provider || 'Git' }
}

function publicArtifacts(container) {
  return (container && container.resources && Array.isArray(container.resources.artifacts) ? container.resources.artifacts : [])
    .map((entry) => ({ path: entry.path, label: entry.label || null }))
}

function publicPinSummary(container) {
  const pins = Array.isArray(container.github) ? container.github : []
  return {
    count: pins.length,
    repos: Array.from(new Set(pins.map((pin) => pin.repo))),
    commits: Array.from(new Set(pins.map((pin) => pin.commit))),
    pinsDigest: computeGithubPinsDigest(pins),
    validation: container.githubValidation ? {
      status: container.githubValidation.status,
      checkedAt: container.githubValidation.checkedAt,
      checkedBy: container.githubValidation.checkedBy,
      results: Array.isArray(container.githubValidation.results) ? container.githubValidation.results.length : 0,
    } : null,
  }
}

/** Build the portable container deployment artifact from the live document. */
export function buildDeploymentArtifact({ doc, manifest, env = {}, dshData = null, generatedAt = new Date().toISOString() }) {
  const product = manifest.product || {}
  const superRecord = findSuper(doc, manifest)
  if (!superRecord) throw new Error(`Super Container "${product.name}" is not deployed`)
  const artifactPath = manifest.artifactPath || DEFAULT_CONTAINER_ARTIFACT_PATH
  const children = (manifest.repositoryContainers || []).map((spec) => {
    const desiredRepo = resolveManifestRepo(spec.repo, { WORKSPACE: env.WORKSPACE, ...env })
    const record = findChild(doc, spec, desiredRepo)
    if (!record) throw new Error(`repository Container "${spec.name}" is not deployed`)
    return {
      id: record.id,
      name: record.name,
      kind: record.kind,
      parentId: record.parentId,
      revision: record.revision,
      status: record.status,
      repo: portableRepo(record.resources.repo, env),
      connections: record.resources.connections.slice(),
      artifacts: publicArtifacts(record),
      githubPins: publicPinSummary(record),
      forkGate: {
        required: true,
        ruleIds: ['CONTAINER-REPO-FORK-UNREGISTERED', 'CONTAINER-REPO-FORK-DENIED', 'CONTAINER-REPO-FORK-DSH-DATA-UNBOUND', 'CONTAINER-REPO-FORK-ARTIFACT-MISSING'],
      },
    }
  })
  const managers = managerSpecs(manifest).map((spec) => {
    const record = findManagerChild(doc, spec)
    if (!record) throw new Error(`manager Container "${spec.name}" is not deployed`)
    return {
      id: record.id,
      role: spec.id || null,
      name: record.name,
      kind: record.kind,
      key: record.key,
      parentId: record.parentId,
      revision: record.revision,
      status: record.status,
      repo: portableRepo(record.resources.repo, env),
      docs: record.resources.docs ? { repo: record.resources.docs.repo, required: record.resources.docs.required === true } : null,
      connections: record.resources.connections.slice(),
      artifacts: publicArtifacts(record),
      policy: {
        allowedTools: record.policy.allowedTools === null ? null : record.policy.allowedTools.slice(),
        deniedTools: record.policy.deniedTools.slice(),
      },
      access: { grants: record.access.grants.map((grant) => Object.assign({}, grant)) },
      githubPins: publicPinSummary(record),
    }
  })
  const body = {
    schema: DEPLOYMENT_ARTIFACT_SCHEMA,
    id: manifest.id || DEPLOYMENT_ARTIFACT_ID,
    generatedAt,
    product: {
      name: superRecord.name,
      key: superRecord.key,
      kind: superRecord.kind,
      superContainerId: superRecord.id,
      revision: superRecord.revision,
      status: superRecord.status,
      owner: superRecord.owner,
    },
    artifactPath,
    bundle: {
      package: '@local/dsh-aios-desktop-native',
      version: (manifest.bundle && manifest.bundle.version) || '0.1.0',
      profile: (manifest.bundle && manifest.bundle.profile) || 'aios-base',
      includedBy: ['package.json files[] -> docs'],
    },
    desktopDsh: {
      home: '$DSH_HOME',
      overlayProfile: (manifest.sharedDshData && manifest.sharedDshData.overlayProfile) || 'desktop',
      bundleProfile: (manifest.sharedDshData && manifest.sharedDshData.bundleProfile) || 'aios-base',
      artifactCopy: `$DSH_HOME/aios/containers/${artifactPath.split('/').pop()}`,
      artifactLedger: '$DSH_HOME/aios/container-artifacts.jsonl',
      shared: true,
    },
    sharedDshData: Object.assign({}, manifest.sharedDshData || {}, dshData ? { observed: dshData } : {}),
    superContainer: {
      id: superRecord.id,
      name: superRecord.name,
      revision: superRecord.revision,
      status: superRecord.status,
      connections: superRecord.resources.connections.slice(),
      artifacts: publicArtifacts(superRecord),
      githubPins: publicPinSummary(superRecord),
      members: children.map((child) => child.id).concat(managers.map((manager) => manager.id)),
      repositoryMembers: children.map((child) => child.id),
      managerMembers: managers.map((manager) => manager.id),
    },
    repositoryContainers: children,
    managerContainers: managers,
    forkGate: {
      schema: 'aios.repo-fork-gate/1',
      enforcedBy: 'applyContainerChange action fork_repo; CLI scripts/container-deploy.mjs fork-check|fork-admit',
      requirements: [
        'an active child Container under the active product Super Container',
        'both Container and Super Container commit-pinned GitHub files validated',
        'the Container repo root/remote matches the fork target and the actor can manage it',
        'the Container binds the same shared DSH connections as the Super Container',
        'both records reference this container artifact',
      ],
    },
    sources: manifest.sources || [],
  }
  const digest = sha256(JSON.stringify(body))
  return Object.assign({ digest }, body)
}

export function verifyDeploymentArtifact(artifact) {
  if (!artifact || artifact.schema !== DEPLOYMENT_ARTIFACT_SCHEMA) return { ok: false, reason: 'unsupported schema' }
  const copy = { ...artifact }
  delete copy.digest
  const actual = sha256(JSON.stringify(copy))
  if (actual !== artifact.digest) return { ok: false, reason: 'digest mismatch', expected: artifact.digest, actual }
  return { ok: true, digest: actual }
}

/**
 * Read-only summary of the shared desktop DSH data referenced by the artifact.
 * It opens only the non-secret container and workspace registries and records
 * counts/revisions. It never opens aios_profiles.json, credentials, aios_watchdog_connections.json,
 * review payloads or raw session bodies, and it records no whole-file hash derived from them.
 */
export function inspectSharedDshData({ dshHome, sessionsDir = null, projectOfficeDir = null }) {
  const storages = path.join(dshHome, 'storages')
  const readJson = (name) => {
    const file = path.join(storages, name)
    if (!fs.existsSync(file)) return null
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch { return null }
  }
  const containersDoc = readJson('aios_containers.json')
  const containersGlobal = containersDoc && containersDoc.global ? containersDoc.global : containersDoc
  const containers = containersGlobal
    ? { present: true, revision: containersGlobal.revision ?? null, containerCount: Object.keys(containersGlobal.containers || {}).length }
    : { present: false }
  const workspaceDoc = readJson('workspace.json')
  const workspaceGlobal = workspaceDoc && workspaceDoc.global ? workspaceDoc.global : workspaceDoc
  const workspace = workspaceGlobal
    ? {
      present: true,
      workspaceCount: Object.keys(workspaceDoc.tables && workspaceDoc.tables.workspaces ? workspaceDoc.tables.workspaces : {}).length,
      defaultWorkspaceId: workspaceGlobal.defaultWorkspaceId || null,
    }
    : { present: false }
  const sessionsPath = sessionsDir || path.join(dshHome, 'sessions')
  let sessionCount = null
  try {
    if (fs.existsSync(sessionsPath)) {
      sessionCount = fs.readdirSync(sessionsPath, { withFileTypes: true }).filter((entry) => entry.isDirectory())
        .reduce((total, workspaceDir) => total + fs.readdirSync(path.join(sessionsPath, workspaceDir.name), { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && entry.name.startsWith('session-')).length, 0)
    }
  } catch { sessionCount = null }
  const projectOffice = projectOfficeDir || path.join(dshHome, 'project-office')
  return {
    home: '$DSH_HOME',
    sources: {
      containers,
      workspace,
    },
    notRead: ['aios_profiles.json', 'aios_watchdog_connections.json', 'aios_review_artifacts.json', 'aios_watchdog_policy.json', 'session bodies', 'credentials'],
    sessions: { path: '$DSH_HOME/sessions', count: sessionCount },
    projectOffice: {
      path: '$DSH_HOME/project-office',
      present: fs.existsSync(projectOffice),
      sqlite: fs.existsSync(path.join(projectOffice, 'project-office.sqlite')) ? 'project-office.sqlite' : null,
    },
  }
}
