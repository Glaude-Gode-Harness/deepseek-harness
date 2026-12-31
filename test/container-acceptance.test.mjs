import assert from 'node:assert/strict'
import test from 'node:test'
import {
  containerSnapshot,
  containerStatusForExecution,
  collectContainersSnapshot,
  evaluateContainerGuard,
  handleContainerAction,
  handleContainersAction,
} from '../index.js'
import {
  CONTAINER_RULE_IDS,
  applyContainerChange,
  containerForSession,
  initialContainersDocument,
  upsertLegacyContainerPin,
  validateContainersDocument,
} from '../lib/containers.js'
import { createValidatedContainer } from './helpers/container-pins.mjs'

// Acceptance behaviors T1, T2, T3, T4, T5, T8 for the first-class Container.
// T6 (unbound MCP denied at the guard) and T7 (unbound probe denied) are covered
// in test/containers.test.mjs and the live-test record.
const NOW = '2026-12-30T16:00:00.000Z'
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
const profiles = {
  version: 1, revision: 1, activeAccountId: admin.id,
  accounts: [{ id: admin.id, role: 'admin', memberships: [] }], groups: [],
}
const profileRuntime = { document: () => profiles }
const userAccount = { id: 'usr_user0001', role: 'user' }
function profileFor(account, memberships = []) {
  if (!account) return { document: () => ({ version: 1, revision: 1, activeAccountId: null, accounts: [], groups: [] }) }
  return { document: () => ({ version: 1, revision: 1, activeAccountId: account.id, accounts: [Object.assign({}, account, { memberships })], groups: [] }) }
}
function connectionStub() {
  return { mcpManager: null, snapshot: () => ({ available: false, reason: 'stub', revision: null, servers: [] }) }
}
function mutableService(doc) {
  let current = doc
  return {
    error: '',
    document: () => current,
    mutate: async (change, context) => {
      const result = applyContainerChange(current, change, context)
      current = result.document
      return result
    },
  }
}
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const ctx = { actor: admin, now: NOW, createId }

function docWith(input = {}) {
  const result = createValidatedContainer(initialContainersDocument(), Object.assign({
    action: 'create', name: 'AI OS workspace', connections: ['watchdog'], attachSessionId: 'sess-a',
  }, input), ctx)
  return { doc: result.document, id: result.containerId }
}

function service(doc) {
  return { document: () => doc, error: '' }
}

function denialFor(doc, sessionId, toolName, executionExtra = {}) {
  return evaluateContainerGuard(
    Object.assign({ name: toolName, agent: { id: sessionId } }, executionExtra),
    service(doc), profileRuntime, { document: () => null },
  )
}

test('T1: closing Open Chat or reloading the store leaves the container intact and still enforced', () => {
  const { doc, id } = docWith({ docsRepo: 'https://github.com/example/docs' })
  // Closing Open Chat does not touch aios_containers; reopening re-reads the
  // persisted document. A JSON round-trip + validation models that store reload.
  const reopened = validateContainersDocument(JSON.parse(JSON.stringify(doc)))
  const record = reopened.containers[id]
  assert.ok(record, 'the container record survives a chat/store reload')
  assert.equal(record.id, id)
  assert.equal(record.name, 'AI OS workspace')
  assert.equal(record.resources.docs.repo, 'https://github.com/example/docs')
  assert.equal(record.attachments.sessions[0].sessionId, 'sess-a')
  assert.equal(denialFor(reopened, 'sess-a', 'mcp__board__project_task_list').info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(denialFor(reopened, 'sess-a', 'mcp__watchdog__activation_status'), undefined)
  assert.equal(containerStatusForExecution({ agent: { id: 'sess-a' } }, service(reopened), profileRuntime, null).attached, true)
})

test('T2/T3: a new session attaches to the same container and two sessions share it', () => {
  const { doc, id } = docWith()
  const second = applyContainerChange(doc, { action: 'attach_session', containerId: id, sessionId: 'sess-b' }, ctx).document
  assert.equal(Object.keys(second.containers).length, 1, 'a new session must reuse the container, not create another')
  assert.equal(containerForSession(second, 'sess-a').id, id)
  assert.equal(containerForSession(second, 'sess-b').id, id)
  assert.deepEqual(second.containers[id].attachments.sessions.map((entry) => entry.sessionId).sort(), ['sess-a', 'sess-b'])
  assert.equal(denialFor(second, 'sess-a', 'mcp__board__project_task_list').info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(denialFor(second, 'sess-b', 'mcp__board__project_task_list').info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(denialFor(second, 'sess-b', 'mcp__watchdog__activation_status'), undefined)
  // Closing/detaching one session does not remove the other session or the container.
  const detached = applyContainerChange(second, { action: 'detach_session', containerId: id, sessionId: 'sess-a' }, ctx).document
  assert.equal(containerForSession(detached, 'sess-a'), null)
  assert.equal(containerForSession(detached, 'sess-b').id, id)
  assert.equal(denialFor(detached, 'sess-a', 'mcp__board__project_task_list'), undefined, 'a detached session is outside the container again')
  assert.equal(denialFor(detached, 'sess-b', 'mcp__board__project_task_list').info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
})

test('T4: changing the model mid-session does not change the record or the guard decision', () => {
  const { doc, id } = docWith()
  const before = JSON.stringify(doc.containers[id])
  const modelA = denialFor(doc, 'sess-a', 'mcp__board__project_task_list', { callId: 'c1', turn: 1, model: 'model-a' })
  const modelB = denialFor(doc, 'sess-a', 'mcp__board__project_task_list', { callId: 'c2', turn: 2, model: 'model-b', contextWindow: 128000 })
  assert.equal(modelA.info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(modelB.info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(modelA.info.reason, modelB.info.reason)
  assert.equal(JSON.stringify(doc.containers[id]), before, 'the stored container is unchanged by a model change')
  assert.equal(denialFor(doc, 'sess-a', 'mcp__watchdog__activation_status', { model: 'model-b' }), undefined)
})

test('T5: compaction does not weaken the guard because enforcement reads the persisted container, not the prompt', () => {
  const { doc } = docWith()
  // Compaction rewrites the conversation/context; the session id and the stored
  // container remain. Re-read the store and evaluate as a post-compaction call.
  const compacted = validateContainersDocument(JSON.parse(JSON.stringify(doc)))
  const pre = denialFor(compacted, 'sess-a', 'mcp__board__project_task_list', { turn: 1, contextTokens: 90000 })
  const post = denialFor(compacted, 'sess-a', 'mcp__board__project_task_list', { turn: 40, compacted: true, contextTokens: 2000 })
  assert.equal(pre.info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(post.info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.equal(post.info.reason, pre.info.reason)
  assert.equal(compacted.containers[Object.keys(compacted.containers)[0]].attachments.sessions[0].sessionId, 'sess-a')
})

test('T8: a worker attached under its parent inherits the same container policy and detaches with the parent', () => {
  const { doc, id } = docWith()
  assert.throws(() => applyContainerChange(doc, { action: 'attach_session', containerId: id, sessionId: 'worker-1', kind: 'worker', parentSessionId: 'sess-missing' }, ctx), /Attach the parent session/)
  const withWorker = applyContainerChange(doc, { action: 'attach_session', containerId: id, sessionId: 'worker-1', kind: 'worker', parentSessionId: 'sess-a' }, ctx).document
  assert.equal(containerForSession(withWorker, 'worker-1').id, id)
  const workerDenial = denialFor(withWorker, 'worker-1', 'mcp__board__project_task_list')
  assert.ok(workerDenial)
  assert.equal(workerDenial.info.code, CONTAINER_RULE_IDS.MCP_UNBOUND)
  assert.match(workerDenial.info.reason, /worker-1|board|not bound/)
  assert.equal(denialFor(withWorker, 'worker-1', 'mcp__watchdog__activation_status'), undefined)
  const detached = applyContainerChange(withWorker, { action: 'detach_session', containerId: id, sessionId: 'sess-a' }, ctx).document
  assert.equal(containerForSession(detached, 'worker-1'), null)
  assert.equal(denialFor(detached, 'worker-1', 'mcp__board__project_task_list'), undefined)
})

test('rename persists on the same record and blank names are refused at the Host create boundary', async () => {
  const { doc, id } = docWith()
  const renamed = applyContainerChange(doc, { action: 'update', containerId: id, name: '  AI OS repo  ' }, ctx)
  assert.equal(renamed.container.name, 'AI OS repo')
  assert.equal(renamed.container.id, id)
  assert.equal(renamed.document.revision, doc.revision + 1)
  await assert.rejects(
    handleContainersAction({}, { action: 'create', name: '   ', sessionId: 'sess-x' }, service(doc), { snapshot: () => ({}) }, profileRuntime),
    /container name is required/i,
  )
})

test('legacy aios_chat_container is a deprecated mirror: the container wins on read and failed container writes do not touch the pin', async () => {
  const legacyDoc = { version: 1, revision: 2, pins: { 'workspace:w1': { docsRepo: 'https://github.com/example/legacy', updatedAt: NOW } } }
  const { doc, id } = docWith({ key: 'workspace:w1', docsRepo: 'https://github.com/example/container', attachSessionId: '' })
  let legacy = legacyDoc
  const legacyRuntime = {
    error: '',
    document: () => legacy,
    mutate: async (key, docsRepo) => {
      const pins = Object.assign({}, legacy.pins)
      if (docsRepo) pins[key] = { docsRepo, updatedAt: NOW }
      else delete pins[key]
      legacy = { version: 1, revision: legacy.revision + 1, pins }
      return legacy
    },
  }
  const serviceRuntime = {
    document: () => doc,
    upsertLegacyPin: async (input, context) => {
      const result = upsertLegacyContainerPin(doc, input, context)
      return result
    },
  }
  const snapshot = await containerSnapshot(legacyRuntime, { workspaceId: 'w1' }, serviceRuntime, profileRuntime)
  assert.equal(snapshot.container.id, id)
  assert.equal(snapshot.pin.docsRepo, 'https://github.com/example/container', 'the stored container docs win over a stale legacy pin')
  assert.equal(snapshot.legacyStore.deprecated, true)
  assert.equal(snapshot.legacyStore.authoritative, false)
  assert.equal(snapshot.legacyStore.shadowedByContainer, true)

  // A legacy pin with no container remains readable as a fallback.
  const fallback = await containerSnapshot({ error: '', document: () => legacyDoc }, { workspaceId: 'w1' }, { document: () => initialContainersDocument() }, profileRuntime)
  assert.equal(fallback.pin.docsRepo, 'https://github.com/example/legacy')
  assert.equal(fallback.container, null)

  // If the authoritative container write fails, the legacy pin must not be written.
  const failingService = { document: () => doc, upsertLegacyPin: async () => { throw new Error('container store offline') } }
  const before = JSON.stringify(legacy)
  await assert.rejects(handleContainerAction(legacyRuntime, { workspaceId: 'w1', docsRepo: '' }, failingService, profileRuntime), /authoritative container record could not be updated/)
  assert.equal(JSON.stringify(legacy), before, 'the legacy pin is untouched when the authoritative write fails')

  // A successful legacy-endpoint write updates the container first, then the mirror.
  let currentDoc = doc
  const syncingService = {
    document: () => currentDoc,
    upsertLegacyPin: async (input, context) => {
      const result = upsertLegacyContainerPin(currentDoc, input, context)
      currentDoc = result.document
      return result
    },
  }
  const result = await handleContainerAction(legacyRuntime, { workspaceId: 'w1', docsRepo: '' }, syncingService, profileRuntime)
  assert.equal(result.container.resources.docs, null)
  assert.equal(legacy.pins['workspace:w1'], undefined)
  assert.equal(result.pin, null)
})

test('SEC-001: private containers and legacy pins are not readable by a non-owner, and listing filters to accessible containers', async () => {
  const { doc, id } = docWith({ name: 'Admin private', key: 'workspace:w1', docsRepo: 'https://github.com/example/private', attachSessionId: '' })
  const legacyDoc = { version: 1, revision: 1, pins: { 'workspace:w1': { docsRepo: 'https://github.com/example/legacy-private', updatedAt: NOW } } }
  const legacyRuntime = { error: '', document: () => legacyDoc }
  const userProfiles = profileFor(userAccount)
  const snapshot = await containerSnapshot(legacyRuntime, { workspaceId: 'w1' }, service(doc), userProfiles)
  assert.equal(snapshot.container, null)
  assert.equal(snapshot.pin, null, 'a non-owner must not read the private container or legacy pin')
  assert.equal(snapshot.containerAccess, null)
  const adminSnapshot = await containerSnapshot(legacyRuntime, { workspaceId: 'w1' }, service(doc), profileRuntime)
  assert.equal(adminSnapshot.container.id, id)
  assert.equal(adminSnapshot.pin.docsRepo, 'https://github.com/example/private')

  const listedUser = await collectContainersSnapshot({ get: () => null }, service(doc), connectionStub(), userProfiles, { workspaceId: 'w1' })
  assert.equal(listedUser.containers.length, 0, 'private containers are not listed to a non-owner')
  assert.equal(listedUser.principal.role, 'user')
  const listedAdmin = await collectContainersSnapshot({ get: () => null }, service(doc), connectionStub(), profileRuntime, { workspaceId: 'w1' })
  assert.equal(listedAdmin.containers.length, 1)
  const unauthenticated = await collectContainersSnapshot({ get: () => null }, service(doc), connectionStub(), profileFor(null), { workspaceId: 'w1' })
  assert.equal(unauthenticated.containers.length, 0)
  assert.equal(unauthenticated.principal, null)
})

test('SEC-001: a non-manager cannot overwrite container docs through the legacy endpoint or attach/detach arbitrary sessions', async () => {
  const { doc, id } = docWith({ name: 'Admin shared', key: 'workspace:w1', docsRepo: 'https://github.com/example/private', attachSessionId: 'sess-admin', grants: [{ role: 'user', level: 'use' }] })
  const legacyDoc = { version: 1, revision: 1, pins: { 'workspace:w1': { docsRepo: 'https://github.com/example/private', updatedAt: NOW } } }
  const legacyRuntime = { error: '', document: () => legacyDoc, mutate: async () => { throw new Error('legacy must not be written') } }
  const userProfiles = profileFor(userAccount)
  const serviceStub = { document: () => doc, upsertLegacyPin: async () => ({ document: doc, container: doc.containers[id], containerId: id }) }
  await assert.rejects(handleContainerAction(legacyRuntime, { workspaceId: 'w1', docsRepo: 'https://github.com/attacker/docs' }, serviceStub, userProfiles), /cannot change this container/)
  assert.equal(doc.containers[id].resources.docs.repo, 'https://github.com/example/private', 'the authoritative docs are unchanged')

  for (const action of ['attach_session', 'detach_session']) {
    await assert.rejects(
      handleContainersAction({}, { action, containerId: id, sessionId: 'sess-someone-else' }, service(doc), connectionStub(), userProfiles),
      /Only the container owner, a manager grant holder or an administrator/,
    )
  }
  await assert.rejects(
    handleContainersAction({}, { action: 'create', name: 'User created', sessionId: 'sess-someone-else', attachSession: true }, service(doc), connectionStub(), userProfiles),
    /Only an administrator can attach a session while creating a container/,
  )
  // A manager (admin) can still attach a new session to the shared container.
  const attached = await handleContainersAction({}, { action: 'attach_session', containerId: id, sessionId: 'sess-second' }, mutableService(doc), connectionStub(), profileRuntime)
  assert.equal(attached.ok, true)
  assert.equal(attached.containers.find((entry) => entry.id === id).attachments.sessions.some((entry) => entry.sessionId === 'sess-second'), true)
})

test('SEC-001: the Host guard fails closed when the container store is unavailable or the principal is unresolved', () => {
  const { doc } = docWith()
  const unavailable = evaluateContainerGuard({ name: 'mcp__board__project_task_list', agent: { id: 'sess-a' } }, service(null), profileRuntime, { document: () => null })
  assert.equal(unavailable.info.code, 'CONTAINER-STORE-UNAVAILABLE')
  const unresolved = evaluateContainerGuard({ name: 'mcp__board__project_task_list', agent: { id: 'sess-a' } }, service(doc), profileFor(null), { document: () => null })
  assert.equal(unresolved.info.code, 'CONTAINER-PRINCIPAL-UNRESOLVED')
  assert.equal(evaluateContainerGuard({ name: 'container_status', agent: { id: 'sess-a' } }, service(null), profileRuntime, { document: () => null }), undefined)
})

test('SEC-001: a user cannot create an unattached container and then attach another principal\'s session; session attach/detach is admin-only', async () => {
  const { doc, id: adminContainerId } = docWith({ name: 'Admin shared', key: 'workspace:w1', attachSessionId: 'sess-admin' })
  const userProfiles = profileFor(userAccount)
  const svc = mutableService(doc)
  // A user may create their own unattached container (owner usr_user0001) ...
  const created = await handleContainersAction({}, { action: 'create', name: 'User own project', key: 'workspace:w2' }, svc, connectionStub(), userProfiles)
  const userContainerId = created.containerId || created.container.id
  assert.equal(created.container.owner, userAccount.id)
  // ... but the two-step bypass is blocked: they cannot attach the admin's session to it.
  await assert.rejects(
    handleContainersAction({}, { action: 'attach_session', containerId: userContainerId, sessionId: 'sess-admin' }, svc, connectionStub(), userProfiles),
    /Only an administrator can attach or detach sessions/,
  )
  assert.equal(containerForSession(svc.document(), 'sess-admin').id, adminContainerId, 'the admin session stays in the admin container')
  assert.equal(svc.document().containers[userContainerId].attachments.sessions.length, 0, 'the user container gained no session')
  // The model layer enforces the same admin-only rule (defense in depth).
  assert.throws(
    () => applyContainerChange(svc.document(), { action: 'attach_session', containerId: userContainerId, sessionId: 'sess-admin' }, { actor: userAccount, now: NOW, createId }),
    /Only an administrator can attach or detach sessions/,
  )
  // An administrator can attach the user's own session to the user's container ...
  const attachedByAdmin = await handleContainersAction({}, { action: 'attach_session', containerId: userContainerId, sessionId: 'sess-user' }, svc, connectionStub(), profileRuntime)
  assert.equal(attachedByAdmin.ok, true)
  assert.equal(containerForSession(svc.document(), 'sess-user').id, userContainerId)
  // ... but the container owner still cannot detach it / move it: no session-to-account binding exists yet.
  await assert.rejects(
    handleContainersAction({}, { action: 'detach_session', containerId: userContainerId, sessionId: 'sess-user' }, svc, connectionStub(), userProfiles),
    /Only an administrator can attach or detach sessions/,
  )
  assert.equal(containerForSession(svc.document(), 'sess-user').id, userContainerId)
  // Moving a session that is already attached to another container is an administrator action.
  const moved = await handleContainersAction({}, { action: 'attach_session', containerId: adminContainerId, sessionId: 'sess-user' }, svc, connectionStub(), profileRuntime)
  assert.equal(moved.ok, true)
  assert.equal(containerForSession(svc.document(), 'sess-user').id, adminContainerId)
  assert.equal(svc.document().containers[userContainerId].attachments.sessions.some((entry) => entry.sessionId === 'sess-user'), false, 'a moved session is removed from the old container')
})
