import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { ROUTE_MANIFEST } from '../src/index.js'
import {
  createHarness, signIn, createAgency, inviteCustomer, tokenFromInviteUrl,
  rows, one, CONTRACT_PATH, SETTINGS_PATH, PLAN_PATH
} from './helpers.mjs'

const CONTRACT = JSON.parse(fs.readFileSync(CONTRACT_PATH, 'utf8'))
const SETTINGS = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'))

const A_PHONE = '+17025550101'
const B_PHONE = '+17025550102'
const C_PHONE = '+17025550103'
const D_PHONE = '+17025550104'
const E_PHONE = '+17025550105'
const A_EMAIL = 'alice@example.com'
const B_EMAIL = 'bob@example.com'
const C_EMAIL = 'carol@example.com'
const D_EMAIL = 'dave@example.com'
const E_EMAIL = 'erin@example.com'
const sha256 = (value) => createHash('sha256').update(value).digest('hex')

const inviteBody = (phone, email, role) => ({ phone, email, ...(role ? { role } : {}) })

test('contract coverage, manifest and policy settings are aligned', () => {
  const operations = []
  for (const [path, item] of Object.entries(CONTRACT.paths)) {
    for (const method of ['get', 'post', 'patch', 'delete', 'put']) {
      if (item[method]) {
        operations.push(method.toUpperCase() + ' ' + path)
        assert.ok(Object.keys(item[method].responses || {}).length > 0, method + ' ' + path + ' must define responses')
      }
    }
  }
  const manifest = ROUTE_MANIFEST.map((route) => route.method + ' ' + route.path)
  assert.deepEqual([...operations].sort(), [...manifest].sort())
  assert.equal(CONTRACT.openapi, '3.1.0')
  assert.equal(CONTRACT.info.version, '0.1.0')
  assert.equal(Object.keys(CONTRACT.paths).length, 16)
  assert.equal(operations.length, 19)
  assert.equal(new Set(manifest).size, manifest.length)
  assert.equal(SETTINGS.approvedSender.email, 'jason@glaudegode.com')
  assert.equal(SETTINGS.approvedSender.fromName, 'Glaude Gode')
  assert.equal(SETTINGS.approvedSender.approvedByOwner, true)
  assert.equal(SETTINGS.jeremyInvitation.goAheadGiven, false)
  assert.ok(CONTRACT.info.description.includes('jason@glaudegode.com'))
  const plan = fs.readFileSync(PLAN_PATH, 'utf8')
  assert.ok(plan.includes('jason@glaudegode.com'))
  assert.ok(plan.includes('Glaude Gode'))
  assert.ok(plan.includes('DEPLOYED AND LIVE-VERIFIED'))
  assert.ok(plan.includes('Plan review passed'))
})

test('health, routing, method guards and request hygiene', async () => {
  const h = createHarness()
  let r = await h.request('GET', '/api/health')
  assert.equal(r.status, 200)
  assert.deepEqual(r.data, { ok: true, db: 'ok' })

  assert.equal((await h.request('POST', '/api/health')).status, 405)
  assert.equal((await h.request('GET', '/api/auth/otp/start')).status, 405)
  assert.equal((await h.request('GET', '/api/nope')).status, 404)
  assert.equal((await h.request('GET', '/api/me')).status, 401)
  assert.equal((await h.request('GET', '/api/groups')).status, 401)
  assert.equal((await h.request('GET', '/api/groups/grp_missing')).status, 401)

  r = await h.request('POST', '/api/auth/otp/start', { raw: '{"phone":', contentType: 'application/json' })
  assert.equal(r.status, 400)
  r = await h.request('POST', '/api/auth/otp/start', { raw: '{"phone":"7025550101"}', contentType: 'text/plain' })
  assert.equal(r.status, 415)
  r = await h.request('POST', '/api/auth/otp/start', { raw: '["x"]', contentType: 'application/json' })
  assert.equal(r.status, 400)
  r = await h.request('POST', '/api/auth/otp/start', { body: { phone: '7025550101', extra: true } })
  assert.equal(r.status, 400)
  r = await h.request('POST', '/api/auth/otp/start', { raw: JSON.stringify({ phone: '7025550101', pad: 'x'.repeat(9000) }), contentType: 'application/json' })
  assert.equal(r.status, 413)
})

test('phone-only OTP auth, sessions, hashing, logout and expiry', async () => {
  const h = createHarness()
  let r = await h.request('POST', '/api/auth/otp/start', { body: { phone: A_EMAIL } })
  assert.equal(r.status, 400)
  r = await h.request('POST', '/api/auth/otp/start', { body: { phone: '(702) 555-0101' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.ok, true)
  assert.equal(r.data.expiresIn, 600)

  r = await h.request('POST', '/api/auth/otp/verify', { body: { phone: A_PHONE, code: '000000' } })
  assert.equal(r.status, 400)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users').n, 0)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM sessions').n, 0)

  r = await h.request('POST', '/api/auth/otp/verify', { body: { phone: '(702) 555-0101', code: h.otpCode, displayName: 'Alice' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.ok, true)
  assert.equal(r.data.user.phone, A_PHONE)
  assert.equal(r.data.user.displayName, 'Alice')
  assert.equal(r.data.user.plan, 'free')
  assert.ok(r.data.sessionToken.length >= 43)
  const cookie = r.headers.get('set-cookie') || ''
  assert.match(cookie, /^aios_session=/)
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /Secure/)
  assert.match(cookie, /SameSite=Lax/)
  const sessionRow = one(h, 'SELECT * FROM sessions')
  assert.equal(sessionRow.token_hash, sha256(r.data.sessionToken))
  assert.notEqual(sessionRow.token_hash, r.data.sessionToken)
  const sessionToken = r.data.sessionToken

  r = await h.request('GET', '/api/me', { token: sessionToken })
  assert.equal(r.status, 200)
  assert.equal(r.data.user.id, sessionRow.user_id)
  assert.deepEqual(r.data.groups, [])
  r = await h.request('GET', '/api/me', { headers: { cookie: 'aios_session=' + sessionToken } })
  assert.equal(r.status, 200)
  assert.equal(r.data.user.phone, A_PHONE)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users').n, 1)

  r = await h.request('POST', '/api/auth/logout', { token: sessionToken })
  assert.equal(r.status, 200)
  assert.match(r.headers.get('set-cookie') || '', /Max-Age=0/)
  assert.notEqual(one(h, 'SELECT revoked_at FROM sessions WHERE token_hash = ?', sha256(sessionToken)).revoked_at, null)
  assert.equal((await h.request('GET', '/api/me', { token: sessionToken })).status, 401)

  const second = await signIn(h, A_PHONE, 'Alice')
  assert.equal((await h.request('GET', '/api/me', { token: second.token })).status, 200)
  h.clock.advanceDays(31)
  assert.equal((await h.request('GET', '/api/me', { token: second.token })).status, 401)
})

test('OTP throttle is 3 per phone per 15 minutes and failed sends release the slot', async () => {
  const h = createHarness()
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await h.request('POST', '/api/auth/otp/start', { body: { phone: A_PHONE } })).status, 200)
  }
  assert.equal((await h.request('POST', '/api/auth/otp/start', { body: { phone: A_PHONE } })).status, 429)
  h.clock.advance(15 * 60 * 1000 + 1000)
  assert.equal((await h.request('POST', '/api/auth/otp/start', { body: { phone: A_PHONE } })).status, 200)

  h.state.startFailures = 1
  let r = await h.request('POST', '/api/auth/otp/start', { body: { phone: B_PHONE } })
  assert.equal(r.status, 502)
  for (let i = 0; i < 3; i += 1) {
    r = await h.request('POST', '/api/auth/otp/start', { body: { phone: B_PHONE } })
    assert.equal(r.status, 200)
  }
  assert.equal((await h.request('POST', '/api/auth/otp/start', { body: { phone: B_PHONE } })).status, 429)
})

test('groups: validation, list shape, roster privacy and role enforcement', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  assert.equal((await h.request('POST', '/api/groups', { token: A.token, body: { type: 'agency', name: '' } })).status, 400)
  assert.equal((await h.request('POST', '/api/groups', { token: A.token, body: { type: 'company', name: 'X' } })).status, 400)
  assert.equal((await h.request('POST', '/api/groups', { token: A.token, body: { type: 'agency', name: 'Agency\nBad' } })).status, 400)
  const group = await createAgency(h, A.token, 'AgentHouse Agency')
  assert.equal(group.role, 'owner')
  assert.equal(group.type, 'agency')
  assert.equal(group.id.length > 4, true)

  let r = await h.request('GET', '/api/groups', { token: A.token })
  assert.equal(r.status, 200)
  assert.equal(r.data.ok, true)
  assert.equal(r.data.groups.length, 1)
  assert.equal(Object.hasOwn(r.data, 'user'), false)
  assert.equal(r.data.groups[0].name, 'AgentHouse Agency')

  r = await h.request('GET', '/api/groups/' + group.id, { token: A.token })
  assert.equal(r.status, 200)
  assert.equal(r.data.canManage, true)
  assert.equal(r.data.members.length, 1)
  assert.equal(r.data.members[0].role, 'owner')
  assert.equal(r.data.members[0].maskedPhone, '+1 *** *** 0101')
  assert.equal(r.data.members[0].maskedEmail, '')
  assert.equal(JSON.stringify(r.data).includes(A_PHONE), false)
  assert.equal(JSON.stringify(r.data).includes(A_EMAIL), false)

  const B = await signIn(h, B_PHONE, 'Bob')
  assert.equal((await h.request('GET', '/api/groups/' + group.id, { token: B.token })).status, 404)
  assert.deepEqual((await h.request('GET', '/api/groups', { token: B.token })).data.groups, [])

  const bAccept = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { displayName: 'Bob' })
  const bToken = bAccept.accepted.data.sessionToken
  assert.equal(bAccept.accepted.data.membership.role, 'customer')

  r = await h.request('GET', '/api/me', { token: bToken })
  assert.equal(r.data.groups.length, 1)
  assert.equal(r.data.groups[0].role, 'customer')
  r = await h.request('GET', '/api/groups/' + group.id, { token: bToken })
  assert.equal(r.status, 200)
  assert.equal(r.data.canManage, false)
  assert.equal(Object.hasOwn(r.data, 'members'), false)
  assert.equal((await h.request('GET', `/api/groups/${group.id}/invitations`, { token: bToken })).status, 403)
  assert.equal((await h.request('POST', `/api/groups/${group.id}/invitations`, { token: bToken, body: inviteBody(C_PHONE, C_EMAIL) })).status, 403)
  assert.equal((await h.request('PATCH', `/api/groups/${group.id}/members/${A.user.id}`, { token: bToken, body: { role: 'admin' } })).status, 403)
  assert.equal((await h.request('DELETE', `/api/groups/${group.id}/members/${A.user.id}`, { token: bToken })).status, 403)

  const cAccept = await inviteCustomer(h, A.token, group.id, { phone: C_PHONE, email: C_EMAIL }, { role: 'admin', displayName: 'Carol' })
  const cToken = cAccept.accepted.data.sessionToken
  assert.equal(cAccept.accepted.data.membership.role, 'admin')
  const dAccept = await inviteCustomer(h, cToken, group.id, { phone: D_PHONE, email: D_EMAIL }, { displayName: 'Dave' })
  const dToken = dAccept.accepted.data.sessionToken
  assert.equal((await h.request('POST', `/api/groups/${group.id}/invitations`, { token: cToken, body: inviteBody(E_PHONE, E_EMAIL, 'admin') })).status, 403)
  assert.equal((await h.request('PATCH', `/api/groups/${group.id}/members/${dAccept.accepted.data.user.id}`, { token: cToken, body: { role: 'admin' } })).status, 403)
  assert.equal((await h.request('DELETE', `/api/groups/${group.id}/members/${A.user.id}`, { token: cToken })).status, 403)
  r = await h.request('DELETE', `/api/groups/${group.id}/members/${dAccept.accepted.data.user.id}`, { token: cToken })
  assert.equal(r.status, 200)
  assert.equal(r.data.removedUserId, dAccept.accepted.data.user.id)
  assert.deepEqual((await h.request('GET', '/api/groups', { token: dToken })).data.groups, [])

  r = await h.request('GET', `/api/groups/${group.id}/invitations`, { token: A.token })
  assert.equal(r.status, 200)
  assert.ok(r.data.invitations.length >= 2)
  assert.equal(JSON.stringify(r.data).includes('token_hash'), false)
  assert.equal(JSON.stringify(r.data).includes('bob@example.com'), false)
})

test('owner invariants: co-owners, last owner, transfer and owner removal', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token)
  const bAccept = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { displayName: 'Bob' })
  const bToken = bAccept.accepted.data.sessionToken
  const bId = bAccept.accepted.data.user.id

  let r = await h.request('PATCH', `/api/groups/${group.id}/members/${bId}`, { token: A.token, body: { role: 'owner' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.member.role, 'owner')
  r = await h.request('PATCH', `/api/groups/${group.id}/members/${A.user.id}`, { token: A.token, body: { role: 'admin' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.member.role, 'admin')

  assert.equal((await h.request('PATCH', `/api/groups/${group.id}/members/${bId}`, { token: bToken, body: { role: 'admin' } })).status, 409)
  assert.equal((await h.request('DELETE', `/api/groups/${group.id}/members/${bId}`, { token: bToken })).status, 409)
  assert.equal((await h.request('PATCH', `/api/groups/${group.id}/members/${bId}`, { token: A.token, body: { role: 'customer' } })).status, 403)
  assert.equal((await h.request('DELETE', `/api/groups/${group.id}/members/${bId}`, { token: A.token })).status, 403)

  r = await h.request('PATCH', `/api/groups/${group.id}/members/${A.user.id}`, { token: bToken, body: { role: 'owner' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.member.role, 'owner')
  r = await h.request('DELETE', `/api/groups/${group.id}/members/${A.user.id}`, { token: A.token })
  assert.equal(r.status, 200)
  assert.deepEqual((await h.request('GET', '/api/groups', { token: A.token })).data.groups, [])
  r = await h.request('GET', `/api/groups/${group.id}`, { token: bToken })
  assert.equal(r.status, 200)
  assert.equal(r.data.members.length, 1)
  assert.equal(r.data.members[0].role, 'owner')
  assert.equal((await h.request('DELETE', `/api/groups/${group.id}/members/${bId}`, { token: bToken })).status, 409)
  const events = rows(h, "SELECT event FROM group_events WHERE group_id = ?", group.id).map((row) => row.event)
  assert.ok(events.includes('group_created'))
  assert.ok(events.includes('member_joined'))
  assert.ok(events.includes('role_changed'))
  assert.ok(events.includes('member_removed'))
})

test('invitation lifecycle: create, email, preview, resend rotation, revoke, expiry and decline', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token, 'Solar Agency')
  const created = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  const invite = created.invite.data
  const token = created.token
  assert.equal(created.invite.status, 201)
  assert.equal(invite.delivery, 'sent')
  assert.equal(invite.invitation.status, 'pending')
  assert.equal(invite.invitation.role, 'customer')
  assert.equal(invite.invitation.maskedPhone, '+1 *** *** 0102')
  assert.equal(invite.invitation.maskedEmail, 'b***@example.com')
  assert.ok(invite.inviteUrl.endsWith('/invite/' + token))
  assert.equal(h.mails.length, 1)
  assert.equal(h.mails[0].to, B_EMAIL)
  assert.match(h.mails[0].subject, /Glaude Gode/)
  assert.ok(h.mails[0].text.includes('Glaude Gode'))
  assert.ok(h.mails[0].text.includes(invite.inviteUrl))
  assert.ok(h.mails[0].text.includes('You received this because'))
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?', group.id).n, 1)
  const invRow = one(h, 'SELECT * FROM group_invitations WHERE id = ?', invite.invitation.id)
  assert.equal(invRow.token_hash, sha256(token))
  assert.notEqual(invRow.token_hash, token)
  assert.equal(JSON.stringify(invite).includes(token), true) // one-time URL to inviter only
  assert.ok(rows(h, 'SELECT event FROM invitation_events WHERE invitation_id = ?', invite.invitation.id).some((row) => row.event === 'sent'))

  assert.equal((await h.request('POST', `/api/groups/${group.id}/invitations`, { token: A.token, body: inviteBody(B_PHONE, 'other@example.com') })).status, 409)

  let r = await h.request('GET', '/api/invite/' + token)
  assert.equal(r.status, 200)
  assert.equal(r.data.status, 'pending')
  assert.equal(r.data.group.name, 'Solar Agency')
  assert.equal(r.data.inviter.displayName, 'Alice')
  assert.equal(r.data.role, 'customer')
  assert.equal(r.data.maskedPhone, '+1 *** *** 0102')
  assert.equal(r.data.maskedEmail, 'b***@example.com')
  assert.equal(JSON.stringify(r.data).includes(B_PHONE), false)
  assert.equal(JSON.stringify(r.data).includes(B_EMAIL), false)
  assert.equal((await h.request('GET', '/api/invite/not-a-real-token')).status, 404)

  r = await h.request('POST', `/api/groups/${group.id}/invitations/${invite.invitation.id}/resend`, { token: A.token })
  assert.equal(r.status, 200)
  assert.equal(r.data.delivery, 'sent')
  const token2 = tokenFromInviteUrl(r.data.inviteUrl)
  assert.notEqual(token2, token)
  assert.equal((await h.request('GET', '/api/invite/' + token)).status, 404)
  assert.equal((await h.request('GET', '/api/invite/' + token2)).status, 200)
  assert.equal(one(h, 'SELECT send_count FROM group_invitations WHERE id = ?', invite.invitation.id).send_count, 2)
  assert.ok(rows(h, 'SELECT event FROM invitation_events WHERE invitation_id = ?', invite.invitation.id).some((row) => row.event === 'resent'))

  r = await h.request('POST', `/api/groups/${group.id}/invitations/${invite.invitation.id}/revoke`, { token: A.token })
  assert.equal(r.status, 200)
  assert.equal(r.data.invitation.status, 'revoked')
  assert.equal((await h.request('GET', '/api/invite/' + token2)).status, 410)
  assert.equal((await h.request('POST', `/api/groups/${group.id}/invitations/${invite.invitation.id}/resend`, { token: A.token })).status, 409)

  const second = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  const token3 = second.token
  h.clock.advanceDays(8)
  assert.equal((await h.request('GET', '/api/invite/' + token3)).status, 410)
  assert.equal(one(h, 'SELECT status FROM group_invitations WHERE id = ?', second.invite.data.invitation.id).status, 'expired')
  assert.equal((await h.request('POST', `/api/invite/${token3}/otp/start`)).status, 410)

  const third = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  const token4 = third.token
  assert.equal((await h.request('GET', '/api/invite/' + token4)).status, 200)
  r = await h.request('POST', `/api/invite/${token4}/decline`)
  assert.equal(r.status, 200)
  assert.deepEqual(r.data, { ok: true, status: 'declined' })
  assert.equal((await h.request('GET', '/api/invite/' + token4)).status, 410)
  assert.equal((await h.request('POST', `/api/invite/${token4}/accept`, { body: { code: h.otpCode } })).status, 410)
})

test('accept: OTP to the bound phone, atomic create, replay and existing-user match', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token)
  const created = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  const token = created.token
  assert.equal((await h.request('POST', `/api/invite/${token}/otp/start`)).status, 200)

  let r = await h.request('POST', `/api/invite/${token}/accept`, { body: { code: '000000', displayName: 'Bob' } })
  assert.equal(r.status, 400)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?', group.id).n, 1)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', B_PHONE).n, 0)

  r = await h.request('POST', `/api/invite/${token}/accept`, { body: { code: h.otpCode, displayName: 'Bob' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.ok, true)
  assert.equal(r.data.user.phone, B_PHONE)
  assert.equal(r.data.user.displayName, 'Bob')
  assert.equal(r.data.user.email, B_EMAIL)
  assert.equal(r.data.membership.role, 'customer')
  assert.equal(r.data.membership.status, 'active')
  assert.equal(r.data.membership.groupId, group.id)
  assert.equal(r.data.group.id, group.id)
  assert.ok(r.data.sessionToken.length >= 43)
  assert.match(r.headers.get('set-cookie') || '', /HttpOnly/)
  assert.equal(one(h, 'SELECT status FROM group_invitations WHERE id = ?', created.invite.data.invitation.id).status, 'accepted')
  assert.equal(one(h, 'SELECT accepted_by FROM group_invitations WHERE id = ?', created.invite.data.invitation.id).accepted_by, r.data.user.id)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', r.data.user.id).n, 1)
  assert.equal(one(h, 'SELECT token_hash FROM sessions WHERE user_id = ?', r.data.user.id).token_hash, sha256(r.data.sessionToken))
  assert.ok(rows(h, 'SELECT event FROM group_events WHERE group_id = ?', group.id).some((row) => row.event === 'member_joined'))
  assert.ok(rows(h, 'SELECT event FROM invitation_events WHERE invitation_id = ?', created.invite.data.invitation.id).some((row) => row.event === 'accepted'))

  assert.equal((await h.request('POST', `/api/invite/${token}/accept`, { body: { code: h.otpCode, displayName: 'Bob' } })).status, 410)
  assert.equal((await h.request('POST', `/api/invite/${token}/otp/start`)).status, 410)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?', group.id).n, 2)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', B_PHONE).n, 1)

  // An existing phone user is matched (same id), keeps their display name when none is supplied, and gains the membership.
  const C = await signIn(h, C_PHONE, 'Carol')
  const cInvite = await inviteCustomer(h, A.token, group.id, { phone: C_PHONE, email: C_EMAIL }, { accept: false })
  assert.equal((await h.request('POST', `/api/invite/${cInvite.token}/otp/start`)).status, 200)
  r = await h.request('POST', `/api/invite/${cInvite.token}/accept`, { body: { code: h.otpCode } })
  assert.equal(r.status, 200)
  assert.equal(r.data.user.id, C.user.id)
  assert.equal(r.data.user.displayName, 'Carol')
  assert.equal(r.data.user.email, C_EMAIL)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', C_PHONE).n, 1)
  r = await h.request('GET', '/api/me', { token: C.token })
  assert.equal(r.data.groups.length, 1)
  assert.equal(r.data.groups[0].role, 'customer')

  // Two simultaneous accepts: exactly one succeeds and exactly one membership/session/accept event exists.
  const dInvite = await inviteCustomer(h, A.token, group.id, { phone: D_PHONE, email: D_EMAIL }, { accept: false })
  assert.equal((await h.request('POST', `/api/invite/${dInvite.token}/otp/start`)).status, 200)
  const [first, second] = await Promise.all([
    h.request('POST', `/api/invite/${dInvite.token}/accept`, { body: { code: h.otpCode, displayName: 'Dave' } }),
    h.request('POST', `/api/invite/${dInvite.token}/accept`, { body: { code: h.otpCode, displayName: 'Dave' } })
  ])
  assert.deepEqual([first.status, second.status].sort((a, b) => a - b), [200, 410])
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', D_PHONE).n, 1)
  const dUser = one(h, 'SELECT id FROM users WHERE phone_e164 = ?', D_PHONE)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM group_members WHERE group_id = ? AND user_id = ?', group.id, dUser.id).n, 1)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', dUser.id).n, 1)
  assert.equal(one(h, "SELECT COUNT(*) AS n FROM invitation_events WHERE invitation_id = ? AND event = 'accepted'", dInvite.invite.data.invitation.id).n, 1)
  assert.equal(one(h, "SELECT COUNT(*) AS n FROM group_events WHERE group_id = ? AND target_user_id = ? AND event = 'member_joined'", group.id, dUser.id).n, 1)
})

test('email failure is never a grant; the copy-link fallback works and resend rotates', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token)
  h.state.emailOk = false
  let r = await h.request('POST', `/api/groups/${group.id}/invitations`, { token: A.token, body: inviteBody(B_PHONE, B_EMAIL) })
  assert.equal(r.status, 201)
  assert.equal(r.data.delivery, 'failed')
  assert.equal(r.data.invitation.status, 'pending')
  assert.ok(r.data.inviteUrl)
  const firstToken = tokenFromInviteUrl(r.data.inviteUrl)
  assert.equal(h.mails.length, 0)
  assert.equal(one(h, 'SELECT send_count FROM group_invitations WHERE id = ?', r.data.invitation.id).send_count, 0)
  assert.ok(rows(h, 'SELECT event FROM invitation_events WHERE invitation_id = ?', r.data.invitation.id).some((row) => row.event === 'send_failed'))

  h.state.emailOk = true
  r = await h.request('POST', `/api/groups/${group.id}/invitations/${r.data.invitation.id}/resend`, { token: A.token })
  assert.equal(r.status, 200)
  assert.equal(r.data.delivery, 'sent')
  const secondToken = tokenFromInviteUrl(r.data.inviteUrl)
  assert.notEqual(secondToken, firstToken)
  assert.equal(h.mails.length, 1)
  assert.equal(h.mails[0].to, B_EMAIL)
  assert.equal((await h.request('GET', '/api/invite/' + firstToken)).status, 404)
  assert.equal((await h.request('GET', '/api/invite/' + secondToken)).status, 200)
  assert.equal((await h.request('POST', `/api/invite/${secondToken}/otp/start`)).status, 200)
  r = await h.request('POST', `/api/invite/${secondToken}/accept`, { body: { code: h.otpCode, displayName: 'Bob' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.membership.role, 'customer')
})

test('hosted accept page is self-contained, escapes via textContent and enforces CSP', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token, 'Agency <img src=x onerror=alert(1)>')
  const created = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  const token = created.token
  const r = await h.request('GET', '/invite/' + token)
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type') || '', /text\/html/)
  const csp = r.headers.get('content-security-policy') || ''
  assert.match(csp, /default-src 'none'/)
  assert.match(csp, /script-src 'unsafe-inline'/)
  assert.match(csp, /connect-src 'self'/)
  assert.match(csp, /frame-ancestors 'none'/)
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(r.headers.get('cache-control'), 'no-store')
  assert.ok(r.text.includes('textContent'))
  assert.equal(r.text.includes('innerHTML'), false)
  assert.equal(r.text.includes('onerror'), false)
  assert.equal(r.text.includes(token), false)
  assert.equal(/https?:\/\//.test(r.text), false)
  assert.equal(r.text.includes('Accept invitation'), true)
  assert.equal(r.text.includes('Send verification code'), true)
  assert.equal((await h.request('POST', '/invite/' + token)).status, 405)
  const preview = await h.request('GET', '/api/invite/' + token)
  assert.equal(preview.status, 200)
  assert.equal(preview.data.group.name, 'Agency <img src=x onerror=alert(1)>')
})

test('audit events contain actor/time/action and no tokens, OTP codes or full contact data', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token)
  const created = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  assert.equal((await h.request('POST', `/api/invite/${created.token}/otp/start`)).status, 200)
  assert.equal((await h.request('POST', `/api/invite/${created.token}/accept`, { body: { code: h.otpCode, displayName: 'Bob' } })).status, 200)

  const groupEvents = rows(h, 'SELECT * FROM group_events')
  const invitationEvents = rows(h, 'SELECT * FROM invitation_events')
  assert.ok(groupEvents.length >= 2)
  assert.ok(invitationEvents.length >= 3)
  for (const event of [...groupEvents, ...invitationEvents]) {
    assert.equal(typeof event.at, 'string')
    assert.ok(event.at.length >= 20)
    assert.equal(typeof event.event, 'string')
    const serialized = JSON.stringify(event)
    assert.equal(serialized.includes(created.token), false)
    assert.equal(serialized.includes(h.otpCode), false)
    assert.equal(serialized.includes(B_PHONE), false)
    assert.equal(serialized.includes(B_EMAIL), false)
  }
  assert.deepEqual(
    rows(h, 'SELECT event FROM invitation_events ORDER BY at, id').map((row) => row.event).sort(),
    ['accepted', 'created', 'sent']
  )
  const session = one(h, 'SELECT token_hash FROM sessions LIMIT 1')
  assert.match(session.token_hash, /^[0-9a-f]{64}$/)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', B_PHONE).n, 1)
})

test('verify provider outage fails closed for sign-in, accept OTP and invitation OTP start', async () => {
  const h = createHarness()
  const A = await signIn(h, A_PHONE, 'Alice')
  const group = await createAgency(h, A.token)
  const created = await inviteCustomer(h, A.token, group.id, { phone: B_PHONE, email: B_EMAIL }, { accept: false })
  h.state.checkUnavailable = true
  assert.equal((await h.request('POST', `/api/invite/${created.token}/accept`, { body: { code: h.otpCode } })).status, 503)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?', group.id).n, 1)
  assert.equal(one(h, 'SELECT COUNT(*) AS n FROM users WHERE phone_e164 = ?', B_PHONE).n, 0)
  h.state.checkUnavailable = false
  h.state.startFailures = 1
  let r = await h.request('POST', '/api/invite/' + created.token + '/otp/start')
  assert.equal(r.status, 502)
  r = await h.request('POST', '/api/invite/' + created.token + '/otp/start')
  assert.equal(r.status, 200)
  r = await h.request('POST', '/api/invite/' + created.token + '/accept', { body: { code: h.otpCode, displayName: 'Bob' } })
  assert.equal(r.status, 200)
  assert.equal(r.data.membership.role, 'customer')
})
