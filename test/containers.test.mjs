import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CONTAINER_RULE_IDS,
  CONTAINER_SCHEMA,
  applyContainerChange,
  canAccessContainer,
  containerByKey,
  containerForSession,
  describeContainerAccess,
  evaluateContainerToolAccess,
  initialContainersDocument,
  migrateLegacyContainerPins,
  normalizeContainerRecord,
  resolveContainerRef,
  upsertLegacyContainerPin,
  validateContainersDocument,
} from '../lib/containers.js'
import { createValidatedContainer } from './helpers/container-pins.mjs'

const NOW = '2026-12-30T16:00:00.000Z'
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
const user = { id: 'usr_user0001', role: 'user', groupRoles: [], groupIds: [] }
const ctx = (actor = admin) => ({ actor, now: NOW, createId })

function fresh() {
  counter = 0
  return initialContainersDocument()
}

function created(actor = admin, input = {}, doc = fresh()) {
  return createValidatedContainer(doc, Object.assign({ action: 'create', name: 'Main', connections: ['watchdog'], attachSessionId: 'sess-main' }, input), ctx(actor))
}

function docWith(actor = admin, input = {}, doc = fresh()) {
  return created(actor, input, doc).document
}

test('initial document and default role grants validate', () => {
  const doc = initialContainersDocument()
  assert.equal(doc.version, 1)
  assert.equal(doc.revision, 0)
  assert.deepEqual(doc.containers, {})
  const validated = validateContainersDocument(doc)
  assert.equal(validated.roleGrants.admin.tools, null)
  assert.equal(validated.roleGrants.user.connections, null)
  assert.equal(validated.defaultContainerId, null)
})

test('create persists an aios.container/1 record with identity, resources and attachment', () => {
  const doc = fresh()
  const result = applyContainerChange(doc, {
    action: 'create',
    name: 'AI OS repo',
    key: 'workspace:ws1',
    docsRepo: 'https://github.com/example/docs',
    repo: { cwd: 'C:/repo', root: 'C:/repo', remote: 'https://github.com/example/repo', branch: 'main', provider: 'GitHub' },
    connections: ['watchdog', 'cloudflare'],
    policy: { allowedTools: ['read', 'mcp__watchdog__*'], deniedTools: ['pwsh'] },
    attachSessionId: 'sess-main',
  }, ctx(admin))
  assert.equal(result.containerId, 'cnt_00000001')
  assert.equal(result.document.revision, 1)
  const record = result.document.containers[result.containerId]
  assert.equal(record.schema, CONTAINER_SCHEMA)
  assert.equal(record.revision, 1)
  assert.equal(record.owner, admin.id)
  assert.equal(record.status, 'active')
  assert.equal(record.key, 'workspace:ws1')
  assert.equal(record.resources.docs.repo, 'https://github.com/example/docs')
  assert.equal(record.resources.repo.remote, 'https://github.com/example/repo')
  assert.deepEqual(record.resources.connections, ['watchdog', 'cloudflare'])
  assert.deepEqual(record.policy.allowedTools, ['read', 'mcp__watchdog__*'])
  assert.deepEqual(record.policy.deniedTools, ['pwsh'])
  assert.equal(record.attachments.sessions.length, 1)
  assert.equal(record.attachments.sessions[0].sessionId, 'sess-main')
  assert.equal(record.attachments.sessions[0].principalId, admin.id)
  assert.equal(result.document.defaultContainerId, result.containerId)
  assert.equal(containerForSession(result.document, 'sess-main').id, result.containerId)
  assert.equal(containerByKey(result.document, 'workspace:ws1').id, result.containerId)
  assert.equal(resolveContainerRef(result.document, 'workspace:ws1').id, result.containerId)
  assert.equal(resolveContainerRef(result.document, result.containerId).id, result.containerId)
  assert.equal(containerForSession(result.document, 'sess-other'), null)
})

test('invalid resources, policy and lifecycle values are rejected', () => {
  assert.throws(() => created(admin, { connections: ['bad server!'] }), /invalid MCP server name/)
  assert.throws(() => created(admin, { policy: { allowedTools: ['bad pattern!'] } }), /invalid tool pattern/)
  assert.throws(() => created(admin, { policy: { allowedTools: 'read' } }), /must be an array or null/)
  assert.throws(() => normalizeContainerRecord('cnt_00000001', {
    schema: CONTAINER_SCHEMA, id: 'cnt_00000001', revision: 1, owner: admin.id, status: 'running',
  }), /unsupported container status/)
  const doc = docWith()
  const id = Object.keys(doc.containers)[0]
  assert.throws(() => applyContainerChange(doc, { action: 'set_status', containerId: id, status: 'running' }, ctx()), /status must be active, paused or closed/)
  assert.throws(() => applyContainerChange(doc, { action: 'set_role_grants', role: 'user', grants: { tools: ['bad!'] } }, ctx(admin)), /invalid tool pattern/)
  assert.throws(() => applyContainerChange(doc, { action: 'set_role_grants', role: 'user', grants: { tools: ['read'] } }, ctx(user)), /Only an administrator/)
  assert.throws(() => applyContainerChange(doc, { action: 'attach_session', containerId: id, sessionId: 'bad session!' }, ctx()), /valid sessionId/)
})

test('attach moves a session to one container; worker attaches under its parent and detaches with it', () => {
  const first = created(admin, { name: 'First', attachSessionId: 'sess-main' })
  const idFirst = first.containerId
  const second = applyContainerChange(first.document, { action: 'create', name: 'Second' }, ctx(admin))
  const idSecond = second.containerId
  assert.equal(containerForSession(second.document, 'sess-main').id, idFirst)

  // Attaching a worker requires the parent to be attached to that container.
  assert.throws(() => applyContainerChange(second.document, { action: 'attach_session', containerId: idSecond, sessionId: 'worker-1', kind: 'worker', parentSessionId: 'sess-main' }, ctx(admin)), /Attach the parent session/)
  const attached = applyContainerChange(second.document, { action: 'attach_session', containerId: idSecond, sessionId: 'sess-main' }, ctx(admin))
  assert.equal(containerForSession(attached.document, 'sess-main').id, idSecond)
  assert.equal(containerForSession(attached.document, 'sess-main').attachments.sessions.length, 1)
  assert.equal(attached.document.containers[idFirst].attachments.sessions.length, 0)
  const worker = applyContainerChange(attached.document, { action: 'attach_session', containerId: idSecond, sessionId: 'worker-1', kind: 'worker', parentSessionId: 'sess-main' }, ctx(admin))
  assert.equal(containerForSession(worker.document, 'worker-1').id, idSecond)
  assert.equal(containerForSession(worker.document, 'worker-1').attachments.sessions.find((entry) => entry.sessionId === 'worker-1').kind, 'worker')

  const detached = applyContainerChange(worker.document, { action: 'detach_session', containerId: idSecond, sessionId: 'sess-main' }, ctx(admin))
  assert.equal(containerForSession(detached.document, 'sess-main'), null)
  assert.equal(containerForSession(detached.document, 'worker-1'), null, 'detaching a parent detaches its workers by default')
  const detachedAgain = applyContainerChange(detached.document, { action: 'detach_session', containerId: idSecond, sessionId: 'sess-main' }, ctx(admin))
  assert.equal(containerForSession(detachedAgain.document, 'sess-main'), null, 'detaching an already detached session is a safe no-op')
})

test('connection binding and docs edits update the same record in place', () => {
  const first = created(admin, { name: 'Docs', docsRepo: 'https://github.com/example/docs', attachSessionId: 'sess-main' })
  const id = first.containerId
  const bound = applyContainerChange(first.document, { action: 'bind_connection', containerId: id, connection: 'cloudflare' }, ctx(admin))
  assert.deepEqual(bound.container.resources.connections, ['watchdog', 'cloudflare'])
  const rebound = applyContainerChange(bound.document, { action: 'bind_connection', containerId: id, connection: 'cloudflare' }, ctx(admin))
  assert.deepEqual(rebound.container.resources.connections, ['watchdog', 'cloudflare'], 'binding twice must not duplicate')
  const unbound = applyContainerChange(rebound.document, { action: 'unbind_connection', containerId: id, connection: 'watchdog' }, ctx(admin))
  assert.deepEqual(unbound.container.resources.connections, ['cloudflare'])
  const docs = applyContainerChange(unbound.document, { action: 'set_docs', containerId: id, docsRepo: 'https://github.com/example/other' }, ctx(admin))
  assert.equal(docs.container.resources.docs.repo, 'https://github.com/example/other')
  const cleared = applyContainerChange(docs.document, { action: 'set_docs', containerId: id, docsRepo: '' }, ctx(admin))
  assert.equal(cleared.container.resources.docs, null)
  assert.equal(cleared.container.resources.repo, null)
  assert.equal(cleared.container.attachments.sessions[0].sessionId, 'sess-main', 'editing resources must not drop attachments')
})

test('lifecycle pause and close stop tool execution, diagnostics stay readable, close is terminal', () => {
  const first = created(admin, { connections: ['watchdog'], attachSessionId: 'sess-main' })
  const id = first.containerId
  const paused = applyContainerChange(first.document, { action: 'set_status', containerId: id, status: 'paused' }, ctx(admin))
  const pausedCall = evaluateContainerToolAccess({ doc: paused.document, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(pausedCall.allowed, false)
  assert.equal(pausedCall.ruleId, CONTAINER_RULE_IDS.PAUSED)
  assert.match(pausedCall.unlock, /activate this container/i)
  assert.equal(evaluateContainerToolAccess({ doc: paused.document, sessionId: 'sess-main', toolName: 'container_status', principal: admin }).allowed, true)
  const active = applyContainerChange(paused.document, { action: 'set_status', containerId: id, status: 'active' }, ctx(admin))
  assert.equal(evaluateContainerToolAccess({ doc: active.document, sessionId: 'sess-main', toolName: 'read', principal: admin }).allowed, true)
  const closed = applyContainerChange(active.document, { action: 'set_status', containerId: id, status: 'closed' }, ctx(admin))
  const closedCall = evaluateContainerToolAccess({ doc: closed.document, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(closedCall.allowed, false)
  assert.equal(closedCall.ruleId, CONTAINER_RULE_IDS.CLOSED)
  assert.throws(() => applyContainerChange(closed.document, { action: 'set_status', containerId: id, status: 'active' }, ctx(admin)), /cannot be reactivated/)
  assert.throws(() => applyContainerChange(closed.document, { action: 'attach_session', containerId: id, sessionId: 'sess-2' }, ctx(admin)), /cannot accept sessions/)
  const removed = applyContainerChange(closed.document, { action: 'delete', containerId: id }, ctx(admin))
  assert.equal(removed.document.containers[id], undefined)
  assert.equal(removed.document.defaultContainerId, null)
})

test('unattached sessions are outside container enforcement', () => {
  const doc = docWith(admin, { connections: [], attachSessionId: 'sess-main' })
  const call = evaluateContainerToolAccess({ doc, sessionId: 'sess-other', toolName: 'mcp__board__project_task_list', principal: admin })
  assert.equal(call.allowed, true)
  assert.equal(call.containerId, null)
  assert.equal(describeContainerAccess(doc, containerForSession(doc, 'sess-other'), admin), null)
})

test('attached sessions may use only MCP servers bound to their container, with ruleId and unlock', () => {
  const doc = docWith(admin, { name: 'WD', connections: ['watchdog'], attachSessionId: 'sess-main' })
  const allowed = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__watchdog__activation_status', principal: admin })
  assert.equal(allowed.allowed, true)
  assert.equal(allowed.containerName, 'WD')
  const denied = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__board__project_task_list', principal: admin })
  assert.equal(denied.allowed, false)
  assert.equal(denied.ruleId, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.match(denied.unlock, /Bind "board"/)
  assert.match(denied.reason, /not bound to container "WD"/)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'read', principal: admin }).allowed, true, 'non-MCP tools are inherited unless narrowed')
})

test('connection tool scope narrows an otherwise bound MCP server per tool', () => {
  const doc = docWith(admin, { connections: ['board'], attachSessionId: 'sess-main' })
  const connections = {
    version: 1, revision: 1,
    connections: {
      board: { name: 'board', transport: 'streamable-http', url: 'http://127.0.0.1:1/mcp', auth: 'token', tokenRef: 'HOST_TOKEN', oauth: null, allowedTools: ['mcp__board__project_task_list'], enabled: true, updatedAt: NOW },
    },
  }
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__board__project_task_list', principal: admin, connections }).allowed, true)
  const denied = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__board__project_task_get', principal: admin, connections })
  assert.equal(denied.allowed, false)
  assert.equal(denied.ruleId, CONTAINER_RULE_IDS.MCP_TOOL_DENIED)
  assert.match(denied.unlock, /project_task_list/)
})

test('container tool policy denies and allows by pattern', () => {
  const doc = docWith(admin, {
    connections: ['watchdog'], attachSessionId: 'sess-main',
    policy: { allowedTools: ['read', 'glob', 'mcp__watchdog__*'], deniedTools: ['mcp__watchdog__admin_request_create'] },
  })
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'read', principal: admin }).allowed, true)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'write', principal: admin }).ruleId, CONTAINER_RULE_IDS.TOOL_NOT_ALLOWED)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__watchdog__activation_status', principal: admin }).allowed, true)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__watchdog__admin_request_create', principal: admin }).ruleId, CONTAINER_RULE_IDS.TOOL_DENIED)
})

test('role scope narrows tools and MCP servers for the acting principal and group roles', () => {
  const base = docWith(admin, { name: 'Shared', connections: ['watchdog', 'cloudflare'], attachSessionId: 'sess-main' })
  const shared = applyContainerChange(base, { action: 'update', containerId: Object.keys(base.containers)[0], resources: { connections: ['watchdog', 'cloudflare'] } }, ctx(admin)).document
  const withGrants = applyContainerChange(shared, { action: 'set_role_grants', role: 'user', grants: { tools: ['read', 'glob', 'mcp__*'], connections: ['watchdog'] } }, ctx(admin)).document
  const userAllowed = evaluateContainerToolAccess({ doc: withGrants, sessionId: 'sess-main', toolName: 'read', principal: user })
  // The container is owned by admin and not shared with the user yet.
  assert.equal(userAllowed.ruleId, CONTAINER_RULE_IDS.ACCESS_DENIED)
  assert.match(userAllowed.unlock, /grant access/i)
  // Add a role access grant through a fresh document (grants are create-time input in this API).
  const openDoc = docWith(admin, { name: 'Shared', connections: ['watchdog', 'cloudflare'], attachSessionId: 'sess-main', grants: [{ role: 'user', level: 'use' }] })
  const openWithGrants = applyContainerChange(openDoc, { action: 'set_role_grants', role: 'user', grants: { tools: ['read', 'glob', 'mcp__*'], connections: ['watchdog'] } }, ctx(admin)).document
  assert.equal(evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'read', principal: user }).allowed, true)
  assert.equal(evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'write', principal: user }).ruleId, CONTAINER_RULE_IDS.SCOPE_DENIED)
  assert.match(evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'write', principal: user }).unlock, /role "user"/)
  assert.equal(evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'mcp__watchdog__activation_status', principal: user }).allowed, true)
  const serverDenied = evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'mcp__cloudflare__list_zones', principal: user })
  assert.equal(serverDenied.allowed, false)
  assert.equal(serverDenied.ruleId, CONTAINER_RULE_IDS.SCOPE_DENIED)
  assert.equal(serverDenied.server, 'cloudflare')
  assert.equal(evaluateContainerToolAccess({ doc: openWithGrants, sessionId: 'sess-main', toolName: 'mcp__cloudflare__list_zones', principal: admin }).allowed, true, 'admin role is unrestricted')

  // Group membership roles are cumulative restrictions: the customer grant narrows a writer.
  const groupDoc = docWith(admin, { grants: [{ role: 'customer', level: 'use' }], attachSessionId: 'sess-main' })
  const withGroupGrants = applyContainerChange(groupDoc, { action: 'set_role_grants', role: 'customer', grants: { tools: ['read'], connections: null } }, ctx(admin)).document
  const member = { id: 'usr_user0002', role: 'user', groupRoles: ['customer'], groupIds: [] }
  assert.equal(evaluateContainerToolAccess({ doc: withGroupGrants, sessionId: 'sess-main', toolName: 'read', principal: member }).allowed, true)
  assert.equal(evaluateContainerToolAccess({ doc: withGroupGrants, sessionId: 'sess-main', toolName: 'write', principal: member }).ruleId, CONTAINER_RULE_IDS.SCOPE_DENIED)
  assert.equal(canAccessContainer(containerForSession(withGroupGrants, 'sess-main'), member), true)
})

test('legacy docs pins migrate idempotently into container records without attaching sessions', () => {
  const legacy = { version: 1, revision: 3, pins: { 'workspace:ws1': { docsRepo: 'https://github.com/example/docs', updatedAt: NOW } } }
  let doc = migrateLegacyContainerPins(fresh(), legacy, { actor: admin, now: NOW, createId })
  assert.equal(Object.keys(doc.containers).length, 1)
  const record = Object.values(doc.containers)[0]
  assert.equal(record.key, 'workspace:ws1')
  assert.equal(record.resources.docs.repo, 'https://github.com/example/docs')
  assert.equal(record.attachments.sessions.length, 0, 'a docs pin alone must not bind an agent to a container')
  const again = migrateLegacyContainerPins(doc, legacy, { actor: admin, now: NOW, createId })
  assert.equal(Object.keys(again.containers).length, 1)
  assert.equal(again.revision, doc.revision)

  const synced = upsertLegacyContainerPin(doc, { key: 'workspace:ws1', docsRepo: 'https://github.com/example/new' }, { actor: admin, now: NOW, createId }).document
  assert.equal(Object.values(synced.containers)[0].resources.docs.repo, 'https://github.com/example/new')
  const createdNew = upsertLegacyContainerPin(doc, { key: 'directory:c:/repo', docsRepo: 'https://github.com/example/other', repo: { cwd: 'c:/repo' } }, { actor: admin, now: NOW, createId })
  assert.equal(Object.keys(createdNew.document.containers).length, 2)
  assert.equal(createdNew.container.resources.repo.cwd, 'c:/repo')
  assert.equal(clearedLegacyPin(createdNew.document), null)
})

function clearedLegacyPin(doc) {
  const target = Object.values(doc.containers).find((entry) => entry.key === 'workspace:ws1')
  const after = applyContainerChange(doc, { action: 'set_docs', containerId: target.id, docsRepo: '' }, { actor: admin, now: NOW, createId })
  return after.container.resources.docs
}

test('actor access uses owner, admin, principal, role and group grants', () => {
  const doc = docWith(admin, { name: 'Private', grants: [{ principalId: 'usr_user0009', level: 'use' }] })
  const record = Object.values(doc.containers)[0]
  assert.equal(canAccessContainer(record, admin), true)
  assert.equal(canAccessContainer(record, { id: 'usr_user0009', role: 'user', groupRoles: [], groupIds: [] }), true)
  assert.equal(canAccessContainer(record, user), false)
  assert.equal(canAccessContainer(record, { id: 'usr_other0001', role: 'user', groupRoles: ['owner'], groupIds: ['grp_abcdef12'] }), false)
  const grouped = docWith(admin, { name: 'Group', grants: [{ groupId: 'grp_abcdef12', level: 'use' }] })
  const groupedRecord = Object.values(grouped.containers)[0]
  assert.equal(canAccessContainer(groupedRecord, { id: 'usr_user0009', role: 'user', groupRoles: [], groupIds: ['grp_abcdef12'] }), true)
})

test('description exposes bound connections, role grants and attachments for the UI', () => {
  const doc = docWith(admin, { connections: ['watchdog'], attachSessionId: 'sess-main', apps: undefined })
  const record = containerForSession(doc, 'sess-main')
  const info = describeContainerAccess(doc, record, admin)
  assert.equal(info.containerId, record.id)
  assert.deepEqual(info.boundConnections, ['watchdog'])
  assert.equal(info.role, 'admin')
  assert.equal(info.attachedSessions[0].sessionId, 'sess-main')
  assert.equal(info.restrictTools, false)
  const narrowed = docWith(admin, { policy: { allowedTools: ['read'] } })
  assert.equal(describeContainerAccess(narrowed, Object.values(narrowed.containers)[0], admin).restrictTools, true)
})
