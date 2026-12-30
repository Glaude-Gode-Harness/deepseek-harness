import assert from 'node:assert/strict'
import test from 'node:test'
import { createProfilesRuntime } from '../index.js'
import { generateProfileApiKey, generateProfileId, validateProfilesDocument } from '../lib/profiles.js'

const now = '2026-12-29T23:00:00.000Z'

function account(firstName, phone, workspaceId, role = 'admin', extra = {}) {
  return Object.assign({
    id: generateProfileId(),
    role,
    plan: 'free',
    phone,
    phoneVerifiedAt: now,
    apiKey: generateProfileApiKey(),
    firstName,
    lastName: 'Trindade',
    email: firstName.toLowerCase() + '@example.test',
    profileComplete: true,
    desktops: [{ id: 'desktop-1', name: 'User 1' }],
    createdAt: now,
    updatedAt: now,
    activatedAt: now,
    onboardedAt: now,
    workspaceId,
    workspacePath: 'profiles/' + workspaceId,
  }, extra)
}

function runtimeFor(doc) {
  const runtime = createProfilesRuntime()
  runtime.domain = { global: { get: () => doc } }
  return runtime
}

function mutableRuntime(doc) {
  let current = doc
  const runtime = createProfilesRuntime()
  runtime.domain = { global: { get: () => current, set: async (next) => { current = next } } }
  return { runtime, current: () => current }
}

test('an active admin sees every local account with contact, platform ID and preview key', () => {
  const jason = account('Jason', '+12025550123', 'ws-jason')
  const david = account('David', '+12025550124', 'ws-david')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: jason.id, accounts: [jason, david] })
  const snapshot = runtimeFor(doc).snapshot()
  assert.equal(snapshot.canManageAccounts, true)
  assert.equal(snapshot.activeAccountId, jason.id)
  assert.equal(snapshot.accounts.length, 2)
  assert.deepEqual(snapshot.accounts.map((entry) => entry.firstName), ['Jason', 'David'])
  assert.equal(snapshot.accounts[0].id, jason.id)
  assert.equal(snapshot.accounts[0].phone, '+12025550123')
  assert.equal(snapshot.accounts[0].email, 'jason@example.test')
  assert.ok(snapshot.accounts[0].apiKey.startsWith('aios_preview_'))
  assert.equal(snapshot.accounts[1].workspaceId, 'ws-david')
})

test('the account directory is withheld when no local account is active', () => {
  const jason = account('Jason', '+12025550123', 'ws-jason')
  const david = account('David', '+12025550124', 'ws-david')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: null, accounts: [jason, david] })
  const snapshot = runtimeFor(doc).snapshot()
  assert.equal(snapshot.canManageAccounts, false)
  assert.deepEqual(snapshot.accounts, [])
  assert.equal(snapshot.hasAccounts, true)
})

test('the local ledger remains the source of truth for platform IDs and preview keys', () => {
  const jason = account('Jason', '+12025550123', 'ws-jason')
  const doc = validateProfilesDocument({ version: 1, revision: 1, activeAccountId: jason.id, accounts: [jason] })
  const snapshot = runtimeFor(doc).snapshot()
  assert.equal(snapshot.accounts[0].id, jason.id)
  assert.equal(snapshot.accounts[0].apiKey, jason.apiKey)
  assert.equal(snapshot.accounts[0].createdAt, now)
})

test('a non-admin active user cannot see the directory and cannot manage users', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 3, activeAccountId: member.id, accounts: [admin, member] })
  const { runtime } = mutableRuntime(doc)
  const snapshot = runtime.snapshot()
  assert.equal(snapshot.account.role, 'user')
  assert.equal(snapshot.canManageAccounts, false)
  assert.deepEqual(snapshot.accounts, [])
  await assert.rejects(() => runtime.createUser({ firstName: 'New', lastName: 'Person', email: 'new@example.test', phone: '+12025550125', role: 'user' }), (error) => error.status === 403)
  await assert.rejects(() => runtime.setUserRole({ accountId: admin.id, role: 'user' }), (error) => error.status === 403)
  await assert.rejects(() => runtime.setUserDisabled({ accountId: admin.id, disabled: true }), (error) => error.status === 403)
  await assert.rejects(() => runtime.createWebProfile({ accountId: member.id }), (error) => error.status === 403)
})

test('an admin creates a pending user and the user verifies their phone through Login OTP', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const doc = validateProfilesDocument({ version: 1, revision: 1, activeAccountId: admin.id, accounts: [admin] })
  const { runtime, current } = mutableRuntime(doc)
  const created = await runtime.createUser({ firstName: 'New', lastName: 'Person', email: 'new@example.test', phone: '+12025550125', role: 'user' })
  assert.equal(created.account.role, 'user')
  assert.equal(created.account.pendingInvite, true)
  assert.equal(created.account.createdBy, admin.id)
  assert.equal(created.account.phoneVerifiedAt, '')
  assert.equal(created.state.accounts.length, 2)
  const pending = current().accounts.find((entry) => entry.id === created.account.id)
  runtime.challenges.set('otp_test', { phone: pending.phone, purpose: 'login', accountId: pending.id, attempts: 0, expiresAt: Date.now() + 60000 })
  runtime.verifier = { check: async () => ({ ok: true }) }
  const verified = await runtime.verifyOtp({ challengeId: 'otp_test', code: '123456' })
  assert.equal(verified.next, 'profile')
  assert.equal(verified.account.pendingInvite, false)
  assert.ok(verified.account.phoneVerifiedAt)
})

test('only the first signup bootstraps as admin; later signups default to user', async () => {
  const { runtime, current } = mutableRuntime(validateProfilesDocument({ version: 1, revision: 0, activeAccountId: null, accounts: [] }))
  runtime.verifier = { check: async () => ({ ok: true }) }
  runtime.challenges.set('otp_first', { phone: '+12025550123', purpose: 'signup', accountId: null, attempts: 0, expiresAt: Date.now() + 60000 })
  const first = await runtime.verifyOtp({ challengeId: 'otp_first', code: '123456' })
  assert.equal(first.account.role, 'admin')
  runtime.challenges.set('otp_second', { phone: '+12025550124', purpose: 'signup', accountId: null, attempts: 0, expiresAt: Date.now() + 60000 })
  const second = await runtime.verifyOtp({ challengeId: 'otp_second', code: '123456' })
  assert.equal(second.account.role, 'user')
  assert.equal(second.account.createdBy, 'self-signup')
  assert.deepEqual(current().accounts.map((entry) => entry.role), ['admin', 'user'])
})

test('admin role and disable controls protect the signed-in admin and current admin roles persist', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: admin.id, accounts: [admin, member] })
  const { runtime, current } = mutableRuntime(doc)
  await assert.rejects(() => runtime.setUserRole({ accountId: admin.id, role: 'user' }), (error) => error.status === 400)
  await assert.rejects(() => runtime.setUserDisabled({ accountId: admin.id, disabled: true }), (error) => error.status === 400)
  const promoted = await runtime.setUserRole({ accountId: member.id, role: 'admin' })
  assert.equal(promoted.account.role, 'admin')
  const demoted = await runtime.setUserRole({ accountId: member.id, role: 'user' })
  assert.equal(demoted.account.role, 'user')
  const disabled = await runtime.setUserDisabled({ accountId: member.id, disabled: true })
  assert.equal(disabled.account.disabled, true)
  const enabled = await runtime.setUserDisabled({ accountId: member.id, disabled: false })
  assert.equal(enabled.account.disabled, false)
  assert.equal(current().accounts.find((entry) => entry.id === admin.id).role, 'admin')
  assert.throws(() => validateProfilesDocument({ version: 1, revision: 1, activeAccountId: null, accounts: [member] }), /at least one admin/)
})

test('a web profile is created for the same account, key, role and plan', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: admin.id, accounts: [admin, member] })
  const { runtime } = mutableRuntime(doc)
  const before = member.apiKey
  const created = await runtime.createWebProfile({ accountId: member.id })
  assert.equal(created.account.id, member.id)
  assert.equal(created.account.apiKey, before)
  assert.equal(created.account.role, 'user')
  assert.equal(created.account.plan, 'free')
  assert.ok(created.account.webProfile.createdAt)
  assert.equal(created.account.webProfile.createdBy, admin.id)
  const again = await runtime.createWebProfile({ accountId: member.id })
  assert.deepEqual(again.account.webProfile, created.account.webProfile)
})

test('an admin creates groups, assigns users, and deleting a group removes memberships', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: admin.id, accounts: [admin, member], groups: [] })
  const { runtime, current } = mutableRuntime(doc)
  const team = await runtime.createGroup({ name: 'Family', description: 'Household users' })
  assert.match(team.group.id, /^grp_/)
  assert.equal(team.group.type, 'agency')
  assert.equal(team.group.ownerUserId, admin.id)
  assert.equal(team.group.name, 'Family')
  assert.equal(team.group.createdBy, admin.id)
  assert.equal(team.state.groups.length, 1)
  assert.deepEqual(current().accounts.find((entry) => entry.id === admin.id).memberships.map((entry) => entry.role), ['owner'])
  const agents = await runtime.createGroup({ type: 'agents', name: 'Agents' })
  assert.equal(agents.group.type, 'agents')
  assert.equal(agents.state.groups.length, 2)
  assert.deepEqual(current().accounts.find((entry) => entry.id === admin.id).memberships.map((entry) => entry.role), ['owner', 'owner'])
  await assert.rejects(() => runtime.createGroup({ type: 'teams', name: 'Invalid' }), (error) => error.status === 400)
  await assert.rejects(() => runtime.createGroup({ name: 'Family' }), (error) => error.status === 409)
  const assigned = await runtime.setGroupMember({ groupId: team.group.id, accountId: member.id, role: 'customer', status: 'active' })
  assert.equal(assigned.account.memberships[0].role, 'customer')
  assert.equal(assigned.account.memberships[0].status, 'active')
  const promoted = await runtime.setGroupMember({ groupId: team.group.id, accountId: member.id, role: 'owner', status: 'active' })
  assert.equal(promoted.account.memberships[0].role, 'owner')
  await assert.rejects(() => runtime.setGroupMember({ groupId: team.group.id, accountId: admin.id, role: 'customer', status: 'active' }), (error) => error.status === 409)
  await assert.rejects(() => runtime.removeGroupMember({ groupId: team.group.id, accountId: admin.id }), (error) => error.status === 409)
  await assert.rejects(() => runtime.setGroupMember({ groupId: 'grp_missing1', accountId: member.id, role: 'customer', status: 'active' }), (error) => error.status === 404)
  const removedMember = await runtime.removeGroupMember({ groupId: team.group.id, accountId: member.id })
  assert.deepEqual(removedMember.account.memberships, [])
  assert.equal(current().accounts.find((entry) => entry.id === admin.id).memberships[0].role, 'owner')
  const removed = await runtime.deleteGroup({ groupId: team.group.id })
  assert.deepEqual(removed.state.groups.map((entry) => entry.name), ['Agents'])
  assert.deepEqual(removed.state.accounts.find((entry) => entry.id === admin.id).memberships.map((entry) => entry.role), ['owner'])
  assert.throws(() => validateProfilesDocument({ version: 1, revision: 1, accounts: [admin, Object.assign({}, member, { memberships: [{ groupId: 'grp_missing1', role: 'customer', status: 'active', joinedAt: now, invitedBy: null }] })], groups: [] }), /unknown group/)
})

test('a non-admin cannot create, assign, or delete groups', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: member.id, accounts: [admin, member], groups: [] })
  const { runtime } = mutableRuntime(doc)
  await assert.rejects(() => runtime.createGroup({ name: 'Family' }), (error) => error.status === 403)
  await assert.rejects(() => runtime.deleteGroup({ groupId: 'grp_missing1' }), (error) => error.status === 403)
  await assert.rejects(() => runtime.setGroupMember({ groupId: 'grp_missing1', accountId: admin.id, role: 'customer', status: 'active' }), (error) => error.status === 403)
  await assert.rejects(() => runtime.removeGroupMember({ groupId: 'grp_missing1', accountId: admin.id }), (error) => error.status === 403)
})

test('only an active admin can reset the ledger; a non-admin cannot bootstrap as admin', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const member = account('David', '+12025550124', 'ws-david', 'user')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: member.id, accounts: [admin, member], groups: [] })
  const { runtime, current } = mutableRuntime(doc)
  await assert.rejects(() => runtime.reset({ confirm: 'reset' }), (error) => error.status === 403)
  assert.equal(current().accounts.length, 2)
  assert.equal(current().activeAccountId, member.id)
})

test('a disabled group owner breaks the owner invariant and cannot be disabled', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const groupId = 'grp_aaaaaaaa'
  const owner = account('David', '+12025550124', 'ws-david', 'admin', {
    memberships: [{ groupId, role: 'owner', status: 'active', joinedAt: now, invitedBy: null }],
  })
  const group = { id: groupId, type: 'agents', name: 'Agents', description: '', ownerUserId: owner.id, createdAt: now, updatedAt: now, createdBy: owner.id }
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: admin.id, accounts: [admin, owner], groups: [group] })
  const { runtime } = mutableRuntime(doc)
  await assert.rejects(() => runtime.setUserDisabled({ accountId: owner.id, disabled: true }), (error) => error.status === 409)
  assert.throws(() => validateProfilesDocument({
    version: 1, revision: 2, activeAccountId: admin.id,
    accounts: [admin, Object.assign({}, owner, { disabled: true })], groups: [group],
  }), /active owner/)
})

test('parallel OTP guesses cannot exceed the five-attempt Host limit', async () => {
  const admin = account('Jason', '+12025550123', 'ws-jason', 'admin')
  const doc = validateProfilesDocument({ version: 1, revision: 2, activeAccountId: admin.id, accounts: [admin], groups: [] })
  const { runtime } = mutableRuntime(doc)
  let checks = 0
  runtime.verifier = { check: async () => { checks += 1; await new Promise((resolve) => setTimeout(resolve, 10)); return { ok: false, error: 'bad code' } } }
  runtime.challenges.set('otp_parallel', { phone: admin.phone, purpose: 'login', accountId: admin.id, attempts: 0, expiresAt: Date.now() + 60000 })
  await Promise.allSettled(Array.from({ length: 8 }, () => runtime.verifyOtp({ challengeId: 'otp_parallel', code: '000000' })))
  assert.equal(checks, 5)
})
