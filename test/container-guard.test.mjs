import assert from 'node:assert/strict'
import test from 'node:test'
import {
  containerStatusForExecution,
  evaluateContainerGuard,
  resolveActingPrincipal,
} from '../index.js'
import { applyContainerChange, initialContainersDocument } from '../lib/containers.js'
import { createValidatedContainer } from './helpers/container-pins.mjs'

const NOW = '2026-12-30T16:00:00.000Z'
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
const user = { id: 'usr_user0001', role: 'user', groupRoles: [], groupIds: [] }
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const context = (actor) => ({ actor, now: NOW, createId })

function serviceRuntime(doc) {
  return { document: () => doc, error: '' }
}

function profileRuntime(account, memberships = []) {
  if (!account) return { document: () => null }
  const doc = {
    version: 1, revision: 1, activeAccountId: account.id,
    accounts: [Object.assign({}, account, { memberships })],
    groups: [],
  }
  return { document: () => doc }
}

function buildDoc(input = {}, actor = admin, base = initialContainersDocument()) {
  return createValidatedContainer(base, Object.assign({
    action: 'create', name: 'Guarded', connections: ['watchdog'], attachSessionId: 'sess-guard',
  }, input), context(actor)).document
}

test('resolveActingPrincipal maps the active profile role and group memberships; no active profile resolves to null', () => {
  assert.equal(resolveActingPrincipal(profileRuntime(null)), null)
  assert.deepEqual(resolveActingPrincipal(profileRuntime(admin)), { id: admin.id, role: 'admin', groupRoles: [], groupIds: [] })
  const memberships = [
    { groupId: 'grp_abcdef12', role: 'customer', status: 'active' },
    { groupId: 'grp_abcdef34', role: 'owner', status: 'suspended' },
  ]
  assert.deepEqual(resolveActingPrincipal(profileRuntime(user, memberships)), {
    id: user.id, role: 'user', groupRoles: ['customer'], groupIds: ['grp_abcdef12'],
  })
})

test('the Host guard denies an unbound MCP tool with a structured ruleId and unlock hint', () => {
  const doc = buildDoc()
  const denial = evaluateContainerGuard(
    { name: 'mcp__board__project_task_list', agent: { id: 'sess-guard' } },
    serviceRuntime(doc), profileRuntime(admin), { document: () => null },
  )
  assert.ok(denial, 'unbound MCP tool must be denied for an attached session')
  assert.equal(denial.info.name, 'ContainerPolicy')
  assert.equal(denial.info.code, 'CONTAINER-MCP-UNBOUND')
  assert.match(denial.info.reason, /Bind "board"/)
  assert.match(denial.reason, /CONTAINER-MCP-UNBOUND/)
  assert.match(denial.reason, /Unlock: /)
})

test('the Host guard allows bound tools, leaves unattached sessions unchanged, and fails closed when the store is unavailable', () => {
  const doc = buildDoc()
  assert.equal(evaluateContainerGuard(
    { name: 'mcp__watchdog__activation_status', agent: { id: 'sess-guard' } },
    serviceRuntime(doc), profileRuntime(admin), { document: () => null },
  ), undefined)
  assert.equal(evaluateContainerGuard(
    { name: 'mcp__board__project_task_list', agent: { id: 'sess-other' } },
    serviceRuntime(doc), profileRuntime(admin), { document: () => null },
  ), undefined, 'an unattached session is outside container enforcement')
  const unavailable = evaluateContainerGuard(
    { name: 'mcp__board__project_task_list', agent: { id: 'sess-guard' } },
    serviceRuntime(null), profileRuntime(admin), { document: () => null },
  )
  assert.ok(unavailable, 'an unavailable container store must fail closed for normal tools')
  assert.equal(unavailable.info.code, 'CONTAINER-STORE-UNAVAILABLE')
  assert.equal(evaluateContainerGuard(
    { name: 'container_status', agent: { id: 'sess-guard' } },
    serviceRuntime(null), profileRuntime(admin), { document: () => null },
  ), undefined, 'container_status stays readable so the failure can be diagnosed')
  const unresolved = evaluateContainerGuard(
    { name: 'mcp__board__project_task_list', agent: { id: 'sess-guard' } },
    serviceRuntime(doc), profileRuntime(null), { document: () => null },
  )
  assert.ok(unresolved, 'an attached session with no resolvable principal must fail closed')
  assert.equal(unresolved.info.code, 'CONTAINER-PRINCIPAL-UNRESOLVED')
})

test('the Host guard enforces role scope and lifecycle for the acting user', () => {
  const base = buildDoc({ grants: [{ role: 'user', level: 'use' }] }, admin)
  const id = Object.keys(base.containers)[0]
  const withScope = applyContainerChange(base, { action: 'set_role_grants', role: 'user', grants: { tools: ['read', 'glob'], connections: ['watchdog'] } }, context(admin)).document
  const service = serviceRuntime(withScope)
  const profiles = profileRuntime(user)
  const deniedTool = evaluateContainerGuard({ name: 'write', agent: { id: 'sess-guard' } }, service, profiles, { document: () => null })
  assert.ok(deniedTool)
  assert.equal(deniedTool.info.code, 'CONTAINER-SCOPE-DENIED')
  assert.match(deniedTool.info.reason, /role "user"/)
  assert.equal(evaluateContainerGuard({ name: 'read', agent: { id: 'sess-guard' } }, service, profiles, { document: () => null }), undefined)
  assert.equal(evaluateContainerGuard({ name: 'container_status', agent: { id: 'sess-guard' } }, service, profiles, { document: () => null }), undefined)

  const paused = applyContainerChange(withScope, { action: 'set_status', containerId: id, status: 'paused' }, context(admin)).document
  const pausedDenial = evaluateContainerGuard({ name: 'read', agent: { id: 'sess-guard' } }, serviceRuntime(paused), profiles, { document: () => null })
  assert.ok(pausedDenial)
  assert.equal(pausedDenial.info.code, 'CONTAINER-PAUSED')
  assert.equal(evaluateContainerGuard({ name: 'container_status', agent: { id: 'sess-guard' } }, serviceRuntime(paused), profiles, { document: () => null }), undefined, 'diagnostic introspection stays available while paused')
})

test('container_status reports the attached record and probes a tool without mutating the container', () => {
  const doc = buildDoc({ name: 'Agent home' })
  const service = serviceRuntime(doc)
  const profiles = profileRuntime(admin)
  const status = containerStatusForExecution({ name: 'container_status', agent: { id: 'sess-guard' } }, service, profiles, { document: () => null }, 'mcp__board__project_task_list')
  assert.equal(status.ok, true)
  assert.equal(status.attached, true)
  assert.equal(status.container.name, 'Agent home')
  assert.deepEqual(status.container.resources.connections, ['watchdog'])
  assert.equal(status.principal.role, 'admin')
  assert.equal(status.probe.ruleId, 'CONTAINER-MCP-UNBOUND')
  assert.match(status.probe.unlock, /Bind "board"/)

  const unattached = containerStatusForExecution({ name: 'container_status', agent: { id: 'sess-nobody' } }, service, profiles, { document: () => null })
  assert.equal(unattached.attached, false)
  assert.equal(unattached.containers.length, 1)
  assert.equal(containerStatusForExecution({ name: 'container_status', agent: { id: 'sess-guard' } }, serviceRuntime(null), profiles, null).available, false)
})
