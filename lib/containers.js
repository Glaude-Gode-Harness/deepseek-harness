/**
 * First-class AI OS Container service model.
 *
 * A container is a persisted kernel object: identity, owner, lifecycle, declared
 * resources (repo, docs, artifacts, bound MCP connections), a tool policy, access
 * grants and attached sessions/workers/apps. It is not a tab inside an app.
 *
 * This module is pure and dependency-free (Node builtins only). The Host opens
 * the `aios_containers` storage domain, calls these functions inside its write
 * queue, and enforces `evaluateContainerToolAccess` from `ctx.tools.guard`.
 *
 * Effective tool policy for an attached session:
 *   role/scope grants (profile role + group membership roles)
 *   INTERSECT container policy (allowedTools/deniedTools)
 *   INTERSECT bound MCP connections (and an optional connection tool scope).
 * A grant or policy never widens access: every non-null allowlist must permit
 * the tool. Unattached sessions are outside container enforcement.
 */

import { randomBytes } from 'node:crypto'
import { mcpServerOfTool, policyPatternIsValid, policyPatternMatches } from './watchdog-policy.js'
import { computeGithubPinsDigest, evaluateGithubPinGate, normalizeGithubPins, normalizeGithubValidation, resetGithubValidation } from './github-pins.js'

export const CONTAINER_SCHEMA = 'aios.container/1'
export const CONTAINERS_DOCUMENT_VERSION = 1
export const CONTAINERS_DOMAIN_NAME = 'aios_containers'
export const CONTAINERS_ROUTE = '/api/aios-containers'
export const LEGACY_CONTAINER_DOMAIN_NAME = 'aios_chat_container'
export const CONTAINER_STATUSES = ['active', 'paused', 'closed']
export const CONTAINER_MODES = ['developer', 'player']
export const CONTAINER_KINDS = ['container', 'super-container']
export const CONTAINER_ROLE_GRANT_KEYS = ['admin', 'user', 'owner', 'customer']
export const CONTAINER_DIAGNOSTIC_TOOLS = ['container_status', 'resource_status', 'container_verify_pins']
export const DEFAULT_CONTAINER_ARTIFACT_PATH = 'docs/containers/dsh-bundle-aios-desktop.container-artifact.json'
export const DEFAULT_ROLE_GRANTS = {
  admin: { tools: null, connections: null },
  user: { tools: null, connections: null },
}
export const CONTAINER_RULE_IDS = {
  ACCESS_DENIED: 'CONTAINER-ACCESS-DENIED',
  PRINCIPAL_UNRESOLVED: 'CONTAINER-PRINCIPAL-UNRESOLVED',
  PAUSED: 'CONTAINER-PAUSED',
  CLOSED: 'CONTAINER-CLOSED',
  MCP_UNBOUND: 'CONTAINER-MCP-UNBOUND',
  MCP_TOOL_DENIED: 'CONTAINER-MCP-TOOL-DENIED',
  TOOL_DENIED: 'CONTAINER-TOOL-DENIED',
  TOOL_NOT_ALLOWED: 'CONTAINER-TOOL-NOT-ALLOWED',
  SCOPE_DENIED: 'CONTAINER-SCOPE-DENIED',
  GITHUB_PINS_MISSING: 'CONTAINER-GITHUB-PINS-MISSING',
  GITHUB_PINS_UNVERIFIED: 'CONTAINER-GITHUB-PINS-UNVERIFIED',
  GITHUB_PINS_INVALID: 'CONTAINER-GITHUB-PINS-INVALID',
  GITHUB_PINS_STALE: 'CONTAINER-GITHUB-PINS-STALE',
  SUPER_CONTAINER_MISSING: 'CONTAINER-SUPER-CONTAINER-MISSING',
  SUPER_CONTAINER_INACTIVE: 'CONTAINER-SUPER-CONTAINER-INACTIVE',
  SUPER_CONTAINER_PINS_INVALID: 'CONTAINER-SUPER-CONTAINER-GITHUB-PINS-INVALID',
  REPO_FORK_UNREGISTERED: 'CONTAINER-REPO-FORK-UNREGISTERED',
  REPO_FORK_DENIED: 'CONTAINER-REPO-FORK-DENIED',
  REPO_FORK_DSH_DATA_UNBOUND: 'CONTAINER-REPO-FORK-DSH-DATA-UNBOUND',
  REPO_FORK_ARTIFACT_MISSING: 'CONTAINER-REPO-FORK-ARTIFACT-MISSING',
}

const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/
const CONTAINER_ID_PATTERN = /^cnt_[a-f0-9]{8,32}$/
const CONNECTION_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/
const APP_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,63}$/
const ROLE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/
const MAX_ITEMS = 200

function fail(status, message, extra = null) {
  const error = new Error(message)
  error.status = status
  if (isPlainObject(extra)) Object.assign(error, extra)
  return error
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function nowIso(context) {
  return context && typeof context.now === 'string' && context.now ? context.now : new Date().toISOString()
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

function normalizeName(value, fallback = 'Container') {
  const name = String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, 120)
  return name || fallback
}

function normalizeOwner(value) {
  const owner = String(value == null ? '' : value).trim()
  if (!owner) return 'local-owner'
  if (!ID_PATTERN.test(owner)) throw new Error('container owner must be an account id')
  return owner
}

function normalizeKey(value) {
  if (value === null || value === undefined || value === '') return ''
  const key = String(value).trim()
  if (key.length > 500) throw new Error('container key is too long')
  return key
}

function normalizeParentId(value, kind) {
  if (value === null || value === undefined || value === '') return null
  const parentId = String(value).trim()
  if (!CONTAINER_ID_PATTERN.test(parentId)) throw new Error('container parentId must be a container id')
  if (kind === 'super-container') throw new Error('a super-container cannot have a parentId')
  return parentId
}

export function generateContainerId() {
  return 'cnt_' + randomBytes(6).toString('hex')
}

function normalizeToolPatterns(value, field, allowNull) {
  if (value === null || value === undefined) {
    if (allowNull) return null
    return []
  }
  if (!Array.isArray(value)) throw new Error(field + ' must be an array or null')
  const out = []
  for (const entry of value) {
    if (!policyPatternIsValid(entry)) throw new Error(field + ' contains an invalid tool pattern')
    if (!out.includes(entry)) out.push(entry)
    if (out.length > MAX_ITEMS) throw new Error(field + ' has too many patterns')
  }
  return out
}

function normalizeConnectionList(value, field = 'connections') {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error(field + ' must be an array')
  const out = []
  for (const entry of value) {
    const name = String(entry == null ? '' : entry).trim()
    if (!CONNECTION_NAME_PATTERN.test(name)) throw new Error(field + ' contains an invalid MCP server name')
    if (!out.includes(name)) out.push(name)
    if (out.length > MAX_ITEMS) throw new Error(field + ' has too many entries')
  }
  return out
}

function normalizeServerPatterns(value, field, allowNull) {
  if (value === null || value === undefined) {
    if (allowNull) return null
    return []
  }
  return normalizeToolPatterns(value, field, false)
}

function normalizeRepo(value) {
  if (!isPlainObject(value)) return null
  const repo = {
    cwd: text(value.cwd).trim().slice(0, 1000),
    root: text(value.root).trim().slice(0, 1000),
    remote: text(value.remote).trim().slice(0, 500),
    branch: text(value.branch).trim().slice(0, 200),
    provider: text(value.provider).trim().slice(0, 80),
  }
  if (!repo.cwd && !repo.root && !repo.remote) return null
  return repo
}

function normalizeDocs(value) {
  if (value === null || value === undefined || value === '') return null
  const source = typeof value === 'string' ? { repo: value } : value
  if (!isPlainObject(source)) throw new Error('container docs must be a repo string or object')
  const repo = text(source.repo).trim().slice(0, 500)
  if (!repo) return null
  return {
    repo,
    required: source.required === true,
    pinnedAt: typeof source.pinnedAt === 'string' && source.pinnedAt ? source.pinnedAt : null,
  }
}

function normalizeArtifacts(value) {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error('resources.artifacts must be an array')
  const out = []
  for (const entry of value) {
    if (!isPlainObject(entry)) throw new Error('invalid container artifact')
    const path = text(entry.path).trim().slice(0, 500)
    if (!path) throw new Error('container artifact needs a path')
    const item = { path }
    if (entry.label !== undefined && entry.label !== null) item.label = text(entry.label).trim().slice(0, 120)
    if (typeof entry.addedAt === 'string' && entry.addedAt) item.addedAt = entry.addedAt
    out.push(item)
    if (out.length > 50) throw new Error('too many container artifacts')
  }
  return out
}

function normalizePolicy(value) {
  const source = isPlainObject(value) ? value : {}
  return {
    allowedTools: normalizeToolPatterns(source.allowedTools, 'policy.allowedTools', true),
    deniedTools: normalizeToolPatterns(source.deniedTools, 'policy.deniedTools', false),
  }
}

function normalizeGrants(value) {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error('access.grants must be an array')
  const out = []
  for (const entry of value) {
    if (!isPlainObject(entry)) throw new Error('invalid container access grant')
    const grant = {}
    if (entry.principalId !== undefined && entry.principalId !== null && entry.principalId !== '') {
      const principalId = String(entry.principalId).trim()
      if (!ID_PATTERN.test(principalId)) throw new Error('invalid principalId in access grant')
      grant.principalId = principalId
    }
    if (entry.role !== undefined && entry.role !== null && entry.role !== '') {
      const role = String(entry.role).trim().toLowerCase()
      if (!ROLE_KEY_PATTERN.test(role)) throw new Error('invalid role in access grant')
      grant.role = role
    }
    if (entry.groupId !== undefined && entry.groupId !== null && entry.groupId !== '') {
      const groupId = String(entry.groupId).trim()
      if (!/^grp_[a-z0-9]{8,64}$/.test(groupId)) throw new Error('invalid groupId in access grant')
      grant.groupId = groupId
    }
    if (!grant.principalId && !grant.role && !grant.groupId) throw new Error('an access grant needs a principalId, role or groupId')
    grant.level = entry.level === 'manage' ? 'manage' : 'use'
    out.push(grant)
    if (out.length > 100) throw new Error('too many container access grants')
  }
  return out
}

function normalizeAttachment(entry) {
  if (!isPlainObject(entry)) throw new Error('invalid container session attachment')
  const sessionId = text(entry.sessionId).trim()
  if (!ID_PATTERN.test(sessionId)) throw new Error('invalid sessionId in container attachment')
  const kind = entry.kind === 'worker' ? 'worker' : 'session'
  const attachment = {
    sessionId,
    principalId: entry.principalId && ID_PATTERN.test(String(entry.principalId)) ? String(entry.principalId) : 'local-owner',
    role: entry.role && ROLE_KEY_PATTERN.test(String(entry.role)) ? String(entry.role) : 'user',
    kind,
    attachedAt: typeof entry.attachedAt === 'string' && entry.attachedAt ? entry.attachedAt : new Date().toISOString(),
  }
  if (kind === 'worker') {
    const parentSessionId = text(entry.parentSessionId).trim()
    if (!ID_PATTERN.test(parentSessionId)) throw new Error('a worker attachment needs a parentSessionId')
    attachment.parentSessionId = parentSessionId
  }
  return attachment
}

function normalizeApps(value) {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error('attachments.apps must be an array')
  const out = []
  for (const entry of value) {
    if (!isPlainObject(entry)) throw new Error('invalid container app attachment')
    const appId = text(entry.appId).trim()
    if (!APP_ID_PATTERN.test(appId)) throw new Error('invalid appId in container attachment')
    if (out.some((item) => item.appId === appId)) continue
    out.push({ appId, attachedAt: typeof entry.attachedAt === 'string' && entry.attachedAt ? entry.attachedAt : new Date().toISOString() })
    if (out.length > 50) throw new Error('too many container app attachments')
  }
  return out
}

function normalizeSessionList(value) {
  if (value === null || value === undefined) return []
  if (!Array.isArray(value)) throw new Error('attachments.sessions must be an array')
  const out = []
  for (const entry of value) {
    const attachment = normalizeAttachment(entry)
    if (out.some((item) => item.sessionId === attachment.sessionId)) throw new Error('a session can attach only once to a container')
    out.push(attachment)
    if (out.length > MAX_ITEMS) throw new Error('too many attached sessions')
  }
  return out
}

export function normalizeContainerRecord(id, raw, now = new Date().toISOString()) {
  if (!CONTAINER_ID_PATTERN.test(String(id || ''))) throw new Error('invalid container id')
  if (!isPlainObject(raw)) throw new Error('container record must be an object')
  if (raw.schema !== CONTAINER_SCHEMA) throw new Error('unsupported container record schema')
  if (raw.id !== id) throw new Error('container record id mismatch')
  if (!Number.isInteger(raw.revision) || raw.revision < 1) throw new Error('container revision must be a positive integer')
  const status = CONTAINER_STATUSES.includes(raw.status) ? raw.status : null
  if (!status) throw new Error('unsupported container status')
  const mode = CONTAINER_MODES.includes(raw.mode) ? raw.mode : 'developer'
  const kind = CONTAINER_KINDS.includes(raw.kind) ? raw.kind : 'container'
  const parentId = normalizeParentId(raw.parentId, kind)
  const github = normalizeGithubPins(raw.github)
  const githubValidation = normalizeGithubValidation(raw.githubValidation, github)
  const resources = isPlainObject(raw.resources) ? raw.resources : {}
  const attachments = isPlainObject(raw.attachments) ? raw.attachments : {}
  const access = isPlainObject(raw.access) ? raw.access : {}
  const createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : now
  const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : createdAt
  return {
    schema: CONTAINER_SCHEMA,
    id,
    name: normalizeName(raw.name, 'Container'),
    revision: raw.revision,
    owner: normalizeOwner(raw.owner),
    status,
    mode,
    kind,
    parentId,
    key: normalizeKey(raw.key),
    createdAt,
    updatedAt,
    resources: {
      repo: normalizeRepo(resources.repo),
      docs: normalizeDocs(resources.docs),
      artifacts: normalizeArtifacts(resources.artifacts),
      connections: normalizeConnectionList(resources.connections),
    },
    github,
    githubValidation,
    policy: normalizePolicy(raw.policy),
    access: { grants: normalizeGrants(access.grants) },
    attachments: {
      sessions: normalizeSessionList(attachments.sessions),
      apps: normalizeApps(attachments.apps),
    },
  }
}

function normalizeRoleGrants(value) {
  const out = {}
  const source = isPlainObject(value) ? value : {}
  const keys = Object.keys(source)
  for (const key of keys) {
    if (!ROLE_KEY_PATTERN.test(key)) throw new Error('invalid role grant key')
    const grant = isPlainObject(source[key]) ? source[key] : {}
    out[key] = {
      tools: normalizeToolPatterns(grant.tools, 'roleGrants.' + key + '.tools', true),
      connections: normalizeServerPatterns(grant.connections, 'roleGrants.' + key + '.connections', true),
    }
  }
  for (const [role, grant] of Object.entries(DEFAULT_ROLE_GRANTS)) {
    if (!out[role]) out[role] = clone(grant)
  }
  return out
}

export function initialContainersDocument() {
  return {
    version: CONTAINERS_DOCUMENT_VERSION,
    revision: 0,
    containers: {},
    defaultContainerId: null,
    roleGrants: clone(DEFAULT_ROLE_GRANTS),
  }
}

export function validateContainersDocument(raw) {
  if (!isPlainObject(raw)) throw new Error('containers document must be an object')
  if (raw.version !== CONTAINERS_DOCUMENT_VERSION) throw new Error('unsupported containers document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('revision must be a non-negative integer')
  const containers = {}
  if (raw.containers !== undefined && raw.containers !== null) {
    if (!isPlainObject(raw.containers)) throw new Error('containers must be an object')
    for (const [id, record] of Object.entries(raw.containers)) {
      containers[id] = normalizeContainerRecord(id, record)
      if (Object.keys(containers).length > MAX_ITEMS) throw new Error('too many containers')
    }
  }
  for (const record of Object.values(containers)) {
    if (!record.parentId) continue
    if (record.parentId === record.id) throw new Error('a container cannot be its own parent')
    const parent = containers[record.parentId]
    if (!parent) throw new Error('container parentId must reference a stored super-container')
    if (parent.kind !== 'super-container') throw new Error('container parentId must reference a super-container')
  }
  const defaultContainerId = raw.defaultContainerId === null || raw.defaultContainerId === undefined || raw.defaultContainerId === ''
    ? null
    : String(raw.defaultContainerId)
  if (defaultContainerId && !containers[defaultContainerId]) throw new Error('defaultContainerId must reference a stored container')
  return {
    version: CONTAINERS_DOCUMENT_VERSION,
    revision: raw.revision,
    containers,
    defaultContainerId,
    roleGrants: normalizeRoleGrants(raw.roleGrants),
  }
}

function actorOf(context) {
  const actor = isPlainObject(context && context.actor) ? context.actor : {}
  return {
    id: typeof actor.id === 'string' && ID_PATTERN.test(actor.id) ? actor.id : 'local-owner',
    role: typeof actor.role === 'string' && actor.role ? actor.role.toLowerCase() : 'admin',
  }
}

function createIdOf(context) {
  return context && typeof context.createId === 'function' ? context.createId : generateContainerId
}

function touch(record, now) {
  record.revision += 1
  record.updatedAt = now
  return record
}

function buildRecord(id, input, actor, now) {
  const source = isPlainObject(input) ? input : {}
  const kind = CONTAINER_KINDS.includes(source.kind) ? source.kind : 'container'
  const record = {
    schema: CONTAINER_SCHEMA,
    id,
    name: normalizeName(source.name, 'Container'),
    revision: 1,
    owner: actor.id,
    status: 'active',
    mode: CONTAINER_MODES.includes(source.mode) ? source.mode : 'developer',
    kind,
    parentId: normalizeParentId(source.parentId, kind),
    key: normalizeKey(source.key),
    createdAt: now,
    updatedAt: now,
    resources: {
      repo: normalizeRepo(source.repo),
      docs: normalizeDocs(source.docsRepo !== undefined ? source.docsRepo : source.docs),
      artifacts: normalizeArtifacts(source.artifacts),
      connections: normalizeConnectionList(source.connections),
    },
    github: normalizeGithubPins(source.github),
    githubValidation: resetGithubValidation(),
    policy: normalizePolicy(source.policy),
    access: { grants: normalizeGrants(source.grants) },
    attachments: {
      sessions: [],
      apps: [],
    },
  }
  return normalizeContainerRecord(id, record, now)
}

function resolveRecord(doc, change) {
  const id = typeof change.containerId === 'string' ? change.containerId : (typeof change.id === 'string' ? change.id : '')
  if (!id) throw fail(400, 'A container id is required.')
  const record = doc.containers[id]
  if (!record) throw fail(404, 'The container was not found.')
  return record
}

function removeSessionFromRecord(record, sessionId, includeWorkers) {
  let changed = false
  const removed = new Set([sessionId])
  if (includeWorkers !== false) {
    let grew = true
    while (grew) {
      grew = false
      for (const entry of record.attachments.sessions) {
        if (entry.kind === 'worker' && entry.parentSessionId && removed.has(entry.parentSessionId) && !removed.has(entry.sessionId)) {
          removed.add(entry.sessionId)
          grew = true
        }
      }
    }
  }
  record.attachments.sessions = record.attachments.sessions.filter((entry) => {
    if (removed.has(entry.sessionId)) { changed = true; return false }
    return true
  })
  return changed
}

/**
 * Apply one container change to a validated document and return the new document.
 * `context` carries `{ actor, now, createId }`; `createId` is injectable for tests.
 */
export function applyContainerChange(rawDoc, change, context = {}) {
  const doc = validateContainersDocument(rawDoc)
  const input = isPlainObject(change) ? change : {}
  const action = typeof input.action === 'string' ? input.action : ''
  if (!action) throw fail(400, 'A container action is required.')
  const actor = actorOf(context)
  const now = nowIso(context)

  if (action === 'create') {
    const id = typeof input.id === 'string' && CONTAINER_ID_PATTERN.test(input.id) ? input.id : createIdOf(context)()
    if (doc.containers[id]) throw fail(409, 'A container with that id already exists.')
    const kind = CONTAINER_KINDS.includes(input.kind) ? input.kind : 'container'
    const parentId = normalizeParentId(input.parentId, kind)
    if (parentId) {
      if (parentId === id) throw fail(400, 'A container cannot be its own parent.')
      const parent = doc.containers[parentId]
      if (!parent) throw fail(400, 'parentId must reference an existing super-container.')
      if (parent.kind !== 'super-container') throw fail(400, 'parentId must reference a super-container.')
    }
    let record = buildRecord(id, input, actor, now)
    if (input.attachSessionId !== undefined && input.attachSessionId !== null && input.attachSessionId !== '') {
      // Session ownership cannot be verified from the local profile store yet, so
      // only an administrator may attach a session (matching the Host rule and the
      // adopted role-matrix note that self-attachment stays disabled until the
      // Host verifies session ownership).
      if (actor.role !== 'admin') throw fail(403, 'Only an administrator can attach a session while creating a container.')
      const sessionId = String(input.attachSessionId).trim()
      if (!ID_PATTERN.test(sessionId)) throw fail(400, 'Invalid sessionId.')
      // An administrator creating a container around an already-attached session
      // moves it here instead of leaving a duplicate attachment behind.
      for (const other of Object.values(doc.containers)) {
        const moved = removeSessionFromRecord(other, sessionId, true)
        if (moved) touch(other, now)
      }
      record.attachments.sessions.push({
        sessionId,
        principalId: actor.id,
        role: actor.role,
        kind: 'session',
        attachedAt: now,
      })
      record = normalizeContainerRecord(id, record, now)
    }
    doc.containers[id] = record
    if (!doc.defaultContainerId) doc.defaultContainerId = id
    doc.revision += 1
    return { document: doc, containerId: id, container: record }
  }

  if (action === 'delete') {
    const record = resolveRecord(doc, input)
    if (record.status !== 'closed') throw fail(409, 'Close the container before deleting it.')
    const children = Object.values(doc.containers).filter((other) => other && other.parentId === record.id)
    if (children.length > 0) {
      throw fail(409, 'A Super Container with child containers cannot be deleted; reparent or delete its child containers first.')
    }
    delete doc.containers[record.id]
    if (doc.defaultContainerId === record.id) doc.defaultContainerId = null
    doc.revision += 1
    return { document: doc, containerId: record.id, container: null }
  }

  if (action === 'set_role_grants') {
    const role = String(input.role || '').trim().toLowerCase()
    if (!ROLE_KEY_PATTERN.test(role)) throw fail(400, 'A valid role is required.')
    if (actor.role !== 'admin') throw fail(403, 'Only an administrator can change role scope.')
    const grant = normalizeRoleGrants({ [role]: isPlainObject(input.grants) ? input.grants : {} })[role]
    doc.roleGrants[role] = grant
    doc.revision += 1
    return { document: doc, containerId: null, container: null, role, grants: grant }
  }

  let forkGate = null
  let record
  if (action === 'fork_repo') {
    forkGate = evaluateRepoForkGate(doc, Object.assign({}, input, {
      principal: { id: actor.id, role: actor.role },
    }))
    if (!forkGate.allowed) {
      throw fail(403, forkGate.ruleId + ': ' + forkGate.reason + ' Unlock: ' + forkGate.unlock, {
        ruleId: forkGate.ruleId, unlock: forkGate.unlock,
      })
    }
    record = doc.containers[forkGate.containerId]
  } else {
    record = resolveRecord(doc, input)
  }

  if (action === 'update') {
    if (input.name !== undefined) record.name = normalizeName(input.name, record.name)
    if (input.kind !== undefined && input.kind !== record.kind) throw fail(400, 'kind is immutable after creation.')
    if (input.parentId !== undefined) {
      const parentId = normalizeParentId(input.parentId, record.kind)
      if (parentId) {
        if (parentId === record.id) throw fail(400, 'A container cannot be its own parent.')
        const parent = doc.containers[parentId]
        if (!parent) throw fail(400, 'parentId must reference an existing super-container.')
        if (parent.kind !== 'super-container') throw fail(400, 'parentId must reference a super-container.')
      }
      record.parentId = parentId
    }
    if (input.mode !== undefined) {
      if (!CONTAINER_MODES.includes(input.mode)) throw fail(400, 'mode must be developer or player.')
      record.mode = input.mode
    }
    if (input.github !== undefined) {
      record.github = normalizeGithubPins(input.github)
      record.githubValidation = resetGithubValidation()
    }
    if (input.policy !== undefined) record.policy = normalizePolicy(input.policy)
    if (input.resources !== undefined) {
      if (!isPlainObject(input.resources)) throw fail(400, 'resources must be an object.')
      if (input.resources.repo !== undefined) record.resources.repo = normalizeRepo(input.resources.repo)
      if (input.resources.docs !== undefined) record.resources.docs = normalizeDocs(input.resources.docs)
      if (input.resources.artifacts !== undefined) record.resources.artifacts = normalizeArtifacts(input.resources.artifacts)
      if (input.resources.connections !== undefined) record.resources.connections = normalizeConnectionList(input.resources.connections)
    }
    if (input.connections !== undefined) record.resources.connections = normalizeConnectionList(input.connections)
  } else if (action === 'set_status') {
    const status = CONTAINER_STATUSES.includes(input.status) ? input.status : null
    if (!status) throw fail(400, 'status must be active, paused or closed.')
    if (record.status === 'closed' && status !== 'closed') throw fail(409, 'A closed container cannot be reactivated.')
    record.status = status
  } else if (action === 'attach_session') {
    // Until the Host can verify that a session belongs to the acting principal,
    // session attach/detach is administrator-only. This closes the two-step
    // bypass where a user creates an unattached container and then attaches
    // another principal's session to it.
    if (actor.role !== 'admin') throw fail(403, 'Only an administrator can attach or detach sessions until Host session ownership verification is available.')
    if (record.status === 'closed') throw fail(409, 'A closed container cannot accept sessions.')
    const sessionId = String(input.sessionId || '').trim()
    if (!ID_PATTERN.test(sessionId)) throw fail(400, 'A valid sessionId is required.')
    const kind = input.kind === 'worker' ? 'worker' : 'session'
    let parentSessionId
    if (kind === 'worker') {
      parentSessionId = String(input.parentSessionId || '').trim()
      if (!ID_PATTERN.test(parentSessionId)) throw fail(400, 'A worker attachment needs a parentSessionId.')
      if (!record.attachments.sessions.some((entry) => entry.sessionId === parentSessionId)) {
        throw fail(409, 'Attach the parent session to this container before attaching a worker.')
      }
    }
    for (const other of Object.values(doc.containers)) {
      if (other.id === record.id) continue
      let changed = removeSessionFromRecord(other, sessionId, true)
      if (changed) touch(other, now)
    }
    const attachment = normalizeAttachment({
      sessionId,
      kind,
      parentSessionId,
      principalId: typeof input.principalId === 'string' && input.principalId ? input.principalId : actor.id,
      role: typeof input.role === 'string' && input.role ? input.role : actor.role,
      attachedAt: now,
    })
    const index = record.attachments.sessions.findIndex((entry) => entry.sessionId === sessionId)
    if (index >= 0) record.attachments.sessions[index] = attachment
    else record.attachments.sessions.push(attachment)
  } else if (action === 'detach_session') {
    if (actor.role !== 'admin') throw fail(403, 'Only an administrator can attach or detach sessions until Host session ownership verification is available.')
    const sessionId = String(input.sessionId || '').trim()
    if (!ID_PATTERN.test(sessionId)) throw fail(400, 'A valid sessionId is required.')
    removeSessionFromRecord(record, sessionId, input.includeWorkers !== false)
  } else if (action === 'attach_app') {
    const appId = String(input.appId || '').trim()
    if (!APP_ID_PATTERN.test(appId)) throw fail(400, 'A valid appId is required.')
    if (!record.attachments.apps.some((entry) => entry.appId === appId)) {
      record.attachments.apps.push({ appId, attachedAt: now })
    }
  } else if (action === 'detach_app') {
    const appId = String(input.appId || '').trim()
    if (!APP_ID_PATTERN.test(appId)) throw fail(400, 'A valid appId is required.')
    record.attachments.apps = record.attachments.apps.filter((entry) => entry.appId !== appId)
  } else if (action === 'bind_connection') {
    const name = String(input.connection || '').trim()
    if (!CONNECTION_NAME_PATTERN.test(name)) throw fail(400, 'A valid MCP connection name is required.')
    if (!record.resources.connections.includes(name)) record.resources.connections.push(name)
  } else if (action === 'unbind_connection') {
    const name = String(input.connection || '').trim()
    if (!CONNECTION_NAME_PATTERN.test(name)) throw fail(400, 'A valid MCP connection name is required.')
    record.resources.connections = record.resources.connections.filter((entry) => entry !== name)
  } else if (action === 'set_docs') {
    const repo = text(input.docsRepo !== undefined ? input.docsRepo : input.repo).trim()
    if (repo.length > 500) throw fail(400, 'Docs repo is too long.')
    record.resources.docs = repo ? { repo, required: input.required === true, pinnedAt: now } : null
  } else if (action === 'set_repo') {
    record.resources.repo = normalizeRepo(input.repo)
  } else if (action === 'set_github_pins') {
    if (input.github === undefined) throw fail(400, 'github pin array is required.')
    record.github = normalizeGithubPins(input.github)
    record.githubValidation = resetGithubValidation()
  } else if (action === 'record_github_validation') {
    if (!isPlainObject(input.validation)) throw fail(400, 'GitHub pin validation result is required.')
    const digest = computeGithubPinsDigest(record.github)
    if (input.validation.pinsDigest !== digest) throw fail(409, 'GitHub pin validation does not match the current pin list.')
    const validation = normalizeGithubValidation(input.validation, record.github)
    if (validation.status === 'stale') throw fail(409, 'GitHub pin validation is stale.')
    record.githubValidation = validation
  } else if (action === 'fork_repo') {
    const target = normalizeForkTarget(input)
    const currentRepo = record.resources.repo || { cwd: '', root: '', remote: '', branch: '', provider: 'Git' }
    const nextRepo = normalizeRepo({
      cwd: target && target.cwd ? target.cwd : currentRepo.cwd,
      root: target && target.root ? target.root : currentRepo.root,
      remote: target && target.remote ? target.remote : currentRepo.remote,
      branch: target && target.branch ? target.branch : currentRepo.branch,
      provider: (target && target.provider) || currentRepo.provider || 'Git',
    })
    if (!nextRepo) throw fail(400, 'A repository target is required to record a fork.')
    record.resources.repo = nextRepo
    const artifactPath = forkGate.artifactPath || DEFAULT_CONTAINER_ARTIFACT_PATH
    if (!artifactReferencePresent(record, artifactPath)) {
      record.resources.artifacts = (record.resources.artifacts || []).concat([{
        path: artifactPath,
        label: 'DSH Bundle container artifact',
        addedAt: now,
      }])
    }
  } else {
    throw fail(400, 'Unknown container action.')
  }

  touch(record, now)
  doc.containers[record.id] = normalizeContainerRecord(record.id, record, now)
  doc.revision += 1
  return {
    document: doc,
    containerId: record.id,
    container: doc.containers[record.id],
    ...(forkGate ? { fork: forkGate } : {}),
  }
}

/** Resolve the container a session (or worker) is attached to, or null. */
export function containerForSession(doc, sessionId) {
  const id = String(sessionId || '').trim()
  if (!id || !doc || !isPlainObject(doc.containers)) return null
  for (const record of Object.values(doc.containers)) {
    if (record && isPlainObject(record.attachments) && Array.isArray(record.attachments.sessions)
      && record.attachments.sessions.some((entry) => entry && entry.sessionId === id)) return record
  }
  return null
}

export function containerByKey(doc, key) {
  const wanted = String(key || '').trim()
  if (!wanted || !doc || !isPlainObject(doc.containers)) return null
  for (const record of Object.values(doc.containers)) {
    if (record && record.key === wanted) return record
  }
  return null
}

/** Resolve a container reference: id first, then legacy key. */
export function resolveContainerRef(doc, ref) {
  const wanted = String(ref || '').trim()
  if (!wanted || !doc || !isPlainObject(doc.containers)) return null
  if (doc.containers[wanted]) return doc.containers[wanted]
  return containerByKey(doc, wanted)
}

/** Create or update the container behind a legacy chat docs pin (Open Chat view). */
export function upsertLegacyContainerPin(doc, input, context = {}) {
  const key = normalizeKey(input && input.key)
  if (!key) throw fail(400, 'A container key is required.')
  const actor = actorOf(context)
  const now = nowIso(context)
  const docsRepo = text(input && input.docsRepo).trim()
  const existing = containerByKey(doc, key)
  if (existing) {
    return applyContainerChange(doc, {
      action: 'set_docs', containerId: existing.id, docsRepo,
    }, context)
  }
  if (!docsRepo) return { document: validateContainersDocument(doc), containerId: null, container: null }
  const label = key.replace(/^(workspace|directory|session):/, '')
  // A legacy docs pin creates or updates the container record but never attaches
  // a session: binding MCP tools requires an explicit user action.
  const changed = applyContainerChange(doc, {
    action: 'create',
    name: normalizeName('Container ' + label, 'Container'),
    key,
    docsRepo,
    repo: input && input.repo ? input.repo : null,
  }, context)
  if (actor.id && changed.container && changed.container.owner !== actor.id) {
    changed.container.owner = actor.id
  }
  return changed
}

/** Convert legacy `aios_chat_container` pins (a map of key -> { docsRepo }). */
export function migrateLegacyContainerPins(doc, legacyDoc, context = {}) {
  let next = validateContainersDocument(doc)
  const pins = legacyDoc && isPlainObject(legacyDoc.pins) ? legacyDoc.pins : {}
  for (const [key, pin] of Object.entries(pins)) {
    if (!pin || typeof pin.docsRepo !== 'string' || !pin.docsRepo.trim()) continue
    if (containerByKey(next, key)) continue
    next = upsertLegacyContainerPin(next, { key, docsRepo: pin.docsRepo.trim() }, context).document
  }
  return next
}

function matchesAny(patterns, value) {
  if (!Array.isArray(patterns)) return false
  return patterns.some((pattern) => policyPatternMatches(pattern, value))
}

/** Role grants that apply to the current acting principal (profile role + group roles). */
export function applicableRoleGrants(doc, principal) {
  const grants = []
  const seen = new Set()
  const add = (role, source) => {
    const key = String(role || '').trim().toLowerCase()
    if (!key || seen.has(key)) return
    const grant = doc && doc.roleGrants ? doc.roleGrants[key] : null
    if (!grant) return
    seen.add(key)
    grants.push({ role: key, source, tools: grant.tools, connections: grant.connections })
  }
  if (principal && principal.role) add(principal.role, 'profile')
  const groupRoles = principal && Array.isArray(principal.groupRoles) ? principal.groupRoles : []
  for (const role of groupRoles) add(role, 'group')
  return grants
}

/** Whether an acting principal may access a container at all. */
export function canAccessContainer(container, principal) {
  if (!container || !principal) return false
  if (principal.role === 'admin') return true
  if (container.owner && container.owner === principal.id) return true
  const grants = container.access && Array.isArray(container.access.grants) ? container.access.grants : []
  if (grants.length === 0) return false
  const groupRoles = Array.isArray(principal.groupRoles) ? principal.groupRoles : []
  const groupIds = Array.isArray(principal.groupIds) ? principal.groupIds : []
  return grants.some((grant) => grantAppliesToPrincipal(grant, principal, groupRoles, groupIds))
}

function grantAppliesToPrincipal(grant, principal, groupRoles, groupIds) {
  if (grant.principalId && grant.principalId === principal.id) return true
  if (grant.role && (grant.role === principal.role || groupRoles.includes(grant.role))) return true
  if (grant.groupId && groupIds.includes(grant.groupId)) return true
  return false
}

/** Whether an acting principal may change or administer a container. */
export function canManageContainer(container, principal) {
  if (!container || !principal) return false
  if (principal.role === 'admin') return true
  if (container.owner && container.owner === principal.id) return true
  const grants = container.access && Array.isArray(container.access.grants) ? container.access.grants : []
  if (grants.length === 0) return false
  const groupRoles = Array.isArray(principal.groupRoles) ? principal.groupRoles : []
  const groupIds = Array.isArray(principal.groupIds) ? principal.groupIds : []
  return grants.some((grant) => grant.level === 'manage' && grantAppliesToPrincipal(grant, principal, groupRoles, groupIds))
}

function githubPinRuleId(status) {
  if (status === 'missing') return CONTAINER_RULE_IDS.GITHUB_PINS_MISSING
  if (status === 'stale') return CONTAINER_RULE_IDS.GITHUB_PINS_STALE
  if (status === 'unverified') return CONTAINER_RULE_IDS.GITHUB_PINS_UNVERIFIED
  return CONTAINER_RULE_IDS.GITHUB_PINS_INVALID
}

function canonicalRemote(value) {
  return String(value || '').trim().replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase()
}

function canonicalRepoRoot(value) {
  return String(value || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

/** Extract a repo target from a fork request (`repo` object or flat fields). */
export function normalizeForkTarget(input) {
  const source = isPlainObject(input) ? input : {}
  const raw = isPlainObject(source.repo) ? source.repo : {
    cwd: source.cwd,
    root: source.root,
    remote: source.remote,
    branch: source.branch,
    provider: source.provider,
  }
  const repo = {
    cwd: text(raw.cwd).trim().slice(0, 1000),
    root: text(raw.root).trim().slice(0, 1000),
    remote: text(raw.remote).trim().slice(0, 500),
    branch: text(raw.branch).trim().slice(0, 200),
    provider: text(raw.provider).trim().slice(0, 80) || 'Git',
  }
  if (!repo.cwd && !repo.root && !repo.remote) return null
  return repo
}

function repoMatchesForkTarget(containerRepo, target) {
  if (!containerRepo || !target) return false
  const hasRemoteMatch = Boolean(target.remote && containerRepo.remote && canonicalRemote(target.remote) === canonicalRemote(containerRepo.remote))
  const hasRootMatch = Boolean(target.root && containerRepo.root && canonicalRepoRoot(target.root) === canonicalRepoRoot(containerRepo.root))
  if (target.remote && containerRepo.remote && !hasRemoteMatch) return false
  if (target.root && containerRepo.root && !hasRootMatch) return false
  return hasRemoteMatch || hasRootMatch
}

function artifactReferencePresent(container, artifactPath) {
  const artifacts = container && container.resources && Array.isArray(container.resources.artifacts)
    ? container.resources.artifacts : []
  return artifacts.some((entry) => entry && entry.path === artifactPath)
}

/**
 * Repo-fork admission gate. Any repository we fork must be represented by an
 * active child Container under an active, pin-validated product Super Container;
 * that Container must carry verified commit-pinned repo files, the same shared
 * DSH connections as the product Super Container, the product container artifact
 * reference, and a repository target matching the fork. The acting principal must
 * be able to manage the Container. Read-only: returns allow/deny; `applyContainerChange`
 * action `fork_repo` enforces it before recording a fork.
 */
export function evaluateRepoForkGate(doc, input = {}) {
  const options = isPlainObject(input) ? input : {}
  const target = normalizeForkTarget(options)
  const principal = isPlainObject(options.principal) ? options.principal : null
  const explicitId = typeof options.containerId === 'string' && options.containerId.trim() ? options.containerId.trim() : ''
  // The artifact path and required connections are server-side policy, never
  // caller-supplied. A request body may not weaken the fork gate.
  const artifactPath = DEFAULT_CONTAINER_ARTIFACT_PATH
  if (!target) {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_DENIED,
      'A repository fork needs an explicit repository target (remote URL or root path).',
      'Pass the fork repository remote or root so the gate can match it to a validated repository Container.', {})
  }
  let record = explicitId && doc && doc.containers ? doc.containers[explicitId] || null : null
  if (!record && target && doc && doc.containers) {
    const matches = Object.values(doc.containers).filter((entry) => entry
      && entry.kind === 'container' && repoMatchesForkTarget(entry.resources && entry.resources.repo, target))
    if (matches.length === 1) record = matches[0]
    else if (matches.length > 1) {
      return decision(false, CONTAINER_RULE_IDS.REPO_FORK_DENIED,
        'More than one repository Container matches the fork target; pass containerId explicitly.',
        'Choose the repository Container for this fork in Containers and retry with its containerId.', { repo: target })
    }
  }
  if (!record) {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_UNREGISTERED,
      'No repository Container is registered for this fork' + (target && (target.remote || target.root) ? ' (' + (target.remote || target.root) + ')' : '') + '.',
      'Create a child Container under the product Super Container for "DSH Bundle for AI OS Desktop", pin its repository files at a commit, verify the pins, bind the shared DSH connections and reference the container artifact before forking.',
      { repo: target })
  }
  const base = { containerId: record.id, containerName: record.name, repo: target || (record.resources && record.resources.repo) || null }
  if (record.kind !== 'container') {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_DENIED,
      'Repository forks must target a child repository Container, not a ' + (record.kind || 'container') + '.',
      'Select the repository Container that represents this fork, not the product Super Container.', base)
  }
  if (!principal || !principal.id) {
    return decision(false, CONTAINER_RULE_IDS.PRINCIPAL_UNRESOLVED,
      'The acting user for this fork is not resolved.',
      'Sign in to a local profile that can manage the repository Container, then retry.', base)
  }
  if (!canAccessContainer(record, principal) || !canManageContainer(record, principal)) {
    return decision(false, CONTAINER_RULE_IDS.ACCESS_DENIED,
      'Container "' + record.name + '" does not grant ' + principal.role + ' account ' + principal.id + ' management permission for a repository fork.',
      'Ask the Container owner or an administrator for a manage grant on the repository Container in Containers.', base)
  }
  if (record.status === 'paused') {
    return decision(false, CONTAINER_RULE_IDS.PAUSED,
      'Container "' + record.name + '" is paused; repository forks are suspended.',
      'Activate the repository Container in Containers, then retry.', base)
  }
  if (record.status === 'closed') {
    return decision(false, CONTAINER_RULE_IDS.CLOSED,
      'Container "' + record.name + '" is closed; repository forks are stopped.',
      'Create or attach an active repository Container for this fork.', base)
  }
  if (!record.parentId) {
    return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_MISSING,
      'Repository Container "' + record.name + '" has no product Super Container parent.',
      'Set parentId to the active "DSH Bundle for AI OS Desktop" Super Container after its pins are verified.', base)
  }
  const parent = doc && doc.containers ? doc.containers[record.parentId] : null
  if (!parent || parent.kind !== 'super-container') {
    return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_MISSING,
      'Repository Container "' + record.name + '" requires its product Super Container parent to exist.',
      'Restore the Super Container referenced by parentId, then retry.', Object.assign(base, { parentId: record.parentId }))
  }
  if (parent.status !== 'active') {
    return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_INACTIVE,
      'Super Container "' + parent.name + '" is ' + parent.status + '; its child repositories cannot be forked.',
      'Activate the product Super Container in Containers, then retry.', Object.assign(base, { parentId: parent.id }))
  }
  const parentGate = evaluateGithubPinGate(parent)
  if (!parentGate.ok) {
    return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_PINS_INVALID,
      'Super Container "' + parent.name + '" GitHub pins are not validated: ' + parentGate.reason,
      'Verify the Super Container GitHub pins with container_verify_pins (containerId "' + parent.id + '") or repair them.', Object.assign(base, { parentId: parent.id }))
  }
  const pinGate = evaluateGithubPinGate(record)
  if (!pinGate.ok) {
    return decision(false, githubPinRuleId(pinGate.status),
      'Container "' + record.name + '" is not validated for a repository fork: ' + pinGate.reason,
      'Add or repair this repository Container\'s commit-pinned GitHub files, run container_verify_pins, then retry the fork.', base)
  }
  if (target && !repoMatchesForkTarget(record.resources && record.resources.repo, target)) {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_DENIED,
      'The fork target does not match the repository Container "' + record.name + '".',
      'Use the repository Container that owns this repository (matching root or remote), or update its repo resource before forking.', base)
  }
  const requiredConnections = parent.resources && Array.isArray(parent.resources.connections) ? parent.resources.connections : []
  const childConnections = record.resources && Array.isArray(record.resources.connections) ? record.resources.connections : []
  const missingConnections = requiredConnections.filter((name) => !childConnections.includes(name))
  if (missingConnections.length > 0) {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_DSH_DATA_UNBOUND,
      'Repository Container "' + record.name + '" does not bind the shared desktop DSH data connections: ' + missingConnections.join(', ') + '.',
      'Bind the same shared DSH connections as the product Super Container (' + requiredConnections.join(', ') + ') to this repository Container before forking.', Object.assign(base, { missingConnections }))
  }
  if (!artifactReferencePresent(record, artifactPath) || !artifactReferencePresent(parent, artifactPath)) {
    return decision(false, CONTAINER_RULE_IDS.REPO_FORK_ARTIFACT_MISSING,
      'The product container artifact "' + artifactPath + '" is not referenced by both the repository Container and its Super Container.',
      'Add "' + artifactPath + '" to resources.artifacts on the product Super Container and this repository Container before forking.', base)
  }
  return decision(true, null, '', '', Object.assign(base, {
    superContainerId: parent.id,
    superContainerName: parent.name,
    pinsDigest: pinGate.pinsDigest || (record.githubValidation && record.githubValidation.pinsDigest) || null,
    sharedConnections: requiredConnections.slice(),
    artifactPath,
  }))
}

function decision(allowed, ruleId, reason, unlock, extra = {}) {
  return Object.assign({ allowed, ruleId: ruleId || null, reason: reason || '', unlock: unlock || '' }, extra)
}

/**
 * Evaluate one tool call against the attached container, the acting principal's
 * role/scope, the container policy and bound MCP connections.
 *
 * `connections` is the validated staged-connections document (optional); its
 * per-connection `allowedTools` narrows that connection's tools further.
 */
export function evaluateContainerToolAccess(input) {
  const options = isPlainObject(input) ? input : {}
  const toolName = typeof options.toolName === 'string' ? options.toolName : ''
  const sessionId = typeof options.sessionId === 'string' ? options.sessionId : ''
  const principal = isPlainObject(options.principal) ? options.principal : null
  if (!toolName) return decision(true, null, '', '', { containerId: null })
  const explicitId = typeof options.containerId === 'string' && options.containerId ? options.containerId : ''
  const container = explicitId && options.doc && options.doc.containers ? options.doc.containers[explicitId] : containerForSession(options.doc, sessionId)
  if (!container) return decision(true, null, '', '', { containerId: null, containerName: null })
  const base = { containerId: container.id, containerName: container.name }

  // Read-only container introspection is always available so an agent can explain
  // a pause, closed state or policy denial without being locked out of diagnosis.
  if (CONTAINER_DIAGNOSTIC_TOOLS.includes(toolName)) {
    return decision(true, null, '', '', Object.assign(base, { diagnostic: true }))
  }

  if (!principal || !principal.id) {
    return decision(false, CONTAINER_RULE_IDS.PRINCIPAL_UNRESOLVED,
      'The acting user for this session could not be resolved.',
      'Sign in to a local profile account, then retry. An attached container never executes without a resolved user.', base)
  }
  if (!canAccessContainer(container, principal)) {
    return decision(false, CONTAINER_RULE_IDS.ACCESS_DENIED,
      'Container "' + container.name + '" is not shared with ' + principal.role + ' account ' + principal.id + '.',
      'Ask the container owner or an administrator to grant access in Containers.', base)
  }
  if (container.status === 'paused') {
    return decision(false, CONTAINER_RULE_IDS.PAUSED,
      'Container "' + container.name + '" is paused; tool execution is suspended.',
      'Open Containers and activate this container.', base)
  }
  if (container.status === 'closed') {
    return decision(false, CONTAINER_RULE_IDS.CLOSED,
      'Container "' + container.name + '" is closed; tool execution is stopped.',
      'Attach this session to an active container in Containers.', base)
  }

  // Pin gate: a Container (and its Super Container parent) must exist and have
  // every commit-pinned GitHub file verified before any work is allowed in it.
  // Only read-only diagnostics and the pin verification tool are exempt.
  if (container.parentId) {
    const parent = options.doc && options.doc.containers ? options.doc.containers[container.parentId] : null
    if (!parent || parent.kind !== 'super-container') {
      return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_MISSING,
        'Container "' + container.name + '" requires its Super Container parent to exist before work can be done.',
        'Restore the Super Container record referenced by parentId, or ask the owner to repair the containment relation.', base)
    }
    if (parent.status !== 'active') {
      return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_INACTIVE,
        'Super Container "' + parent.name + '" is ' + parent.status + '; its child containers cannot be used for work.',
        'Activate the Super Container "' + parent.name + '" in Containers, or reparent this container under an active Super Container.', Object.assign(base, { parentId: parent.id }))
    }
    const parentGate = evaluateGithubPinGate(parent)
    if (!parentGate.ok) {
      return decision(false, CONTAINER_RULE_IDS.SUPER_CONTAINER_PINS_INVALID,
        'Super Container "' + parent.name + '" GitHub pins are not validated: ' + parentGate.reason,
        'Verify the Super Container GitHub pins with container_verify_pins (containerId "' + parent.id + '") or ask the owner to repair them.', Object.assign(base, { parentId: parent.id }))
    }
  }
  const pinGate = evaluateGithubPinGate(container)
  if (!pinGate.ok) {
    const rule = pinGate.status === 'missing'
      ? CONTAINER_RULE_IDS.GITHUB_PINS_MISSING
      : pinGate.status === 'stale'
        ? CONTAINER_RULE_IDS.GITHUB_PINS_STALE
        : pinGate.status === 'unverified'
          ? CONTAINER_RULE_IDS.GITHUB_PINS_UNVERIFIED
          : CONTAINER_RULE_IDS.GITHUB_PINS_INVALID
    return decision(false, rule,
      'Container "' + container.name + '" is not validated for work: ' + pinGate.reason,
      'Run container_verify_pins to verify every commit-pinned GitHub file on this container, or ask the owner to add/repair the GitHub pin array; work is blocked until validation passes.', base)
  }

  const server = mcpServerOfTool(toolName)
  const bound = container.resources && Array.isArray(container.resources.connections) ? container.resources.connections : []
  if (server) {
    if (!bound.includes(server)) {
      return decision(false, CONTAINER_RULE_IDS.MCP_UNBOUND,
        'MCP server "' + server + '" is not bound to container "' + container.name + '".',
        'Bind "' + server + '" to this container in Containers, or attach a container that includes it.', Object.assign(base, { server }))
    }
    const record = options.connections && options.connections.connections ? options.connections.connections[server] : null
    if (record && Array.isArray(record.allowedTools) && record.allowedTools.length > 0 && !matchesAny(record.allowedTools, toolName)) {
      return decision(false, CONTAINER_RULE_IDS.MCP_TOOL_DENIED,
        'Connection "' + server + '" does not allow tool "' + toolName + '".',
        'Use an allowed tool for "' + server + '" (' + record.allowedTools.join(', ') + ') or update its tool scope in Watchdog Connections.', Object.assign(base, { server }))
    }
  }

  const policy = container.policy || { allowedTools: null, deniedTools: [] }
  if (matchesAny(policy.deniedTools, toolName)) {
    return decision(false, CONTAINER_RULE_IDS.TOOL_DENIED,
      'Container "' + container.name + '" explicitly denies tool "' + toolName + '".',
      'Ask the container owner to remove the deny rule for "' + toolName + '" in Containers.', Object.assign(base, { server }))
  }
  if (policy.allowedTools !== null && !matchesAny(policy.allowedTools, toolName)) {
    return decision(false, CONTAINER_RULE_IDS.TOOL_NOT_ALLOWED,
      'Container "' + container.name + '" allows only: ' + policy.allowedTools.join(', ') + '.',
      'Ask the container owner to add "' + toolName + '" to the container tool policy, or use an allowed tool.', Object.assign(base, { server }))
  }

  const grants = applicableRoleGrants(options.doc, principal)
  for (const grant of grants) {
    if (grant.tools !== null && !matchesAny(grant.tools, toolName)) {
      return decision(false, CONTAINER_RULE_IDS.SCOPE_DENIED,
        'Role "' + grant.role + '" does not grant tool "' + toolName + '".',
        'Ask an administrator to grant "' + toolName + '" to role "' + grant.role + '" in Containers.', Object.assign(base, { server, role: grant.role }))
    }
    if (server && grant.connections !== null && !matchesAny(grant.connections, server)) {
      return decision(false, CONTAINER_RULE_IDS.SCOPE_DENIED,
        'Role "' + grant.role + '" does not grant MCP server "' + server + '".',
        'Ask an administrator to grant "' + server + '" to role "' + grant.role + '" in Containers.', Object.assign(base, { server, role: grant.role }))
    }
  }

  return decision(true, null, '', '', Object.assign(base, { server }))
}

/** Human-readable summary of the attached container's policy for the UI/tool. */
export function describeContainerAccess(doc, container, principal) {
  if (!container) return null
  const grants = applicableRoleGrants(doc, principal)
  return {
    containerId: container.id,
    containerName: container.name,
    kind: container.kind || 'container',
    parentId: container.parentId || null,
    status: container.status,
    owner: container.owner,
    boundConnections: container.resources.connections.slice(),
    githubPins: Array.isArray(container.github) ? container.github.length : 0,
    githubValidationStatus: container.githubValidation ? container.githubValidation.status : 'unverified',
    policy: clone(container.policy),
    role: principal ? principal.role : null,
    roleGrants: grants,
    restrictTools: container.policy.allowedTools !== null || container.policy.deniedTools.length > 0 || grants.some((grant) => grant.tools !== null || grant.connections !== null),
    attachedSessions: container.attachments.sessions.map((entry) => ({ sessionId: entry.sessionId, kind: entry.kind, parentSessionId: entry.parentSessionId || null, principalId: entry.principalId, role: entry.role })),
    attachedApps: container.attachments.apps.map((entry) => entry.appId),
  }
}
