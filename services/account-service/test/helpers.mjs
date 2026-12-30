import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from '../src/index.js'

const here = path.dirname(fileURLToPath(import.meta.url))
export const MIGRATION_PATH = path.resolve(here, '../migrations/0001_init.sql')
export const CONTRACT_PATH = path.resolve(here, '../../../spec/account-service-api.json')
export const SETTINGS_PATH = path.resolve(here, '../../../settings/policy.json')
export const PLAN_PATH = path.resolve(here, '../../../plans/agency-foundation-phase1.plan.md')

/** A D1-shaped adapter over real node:sqlite (no network, real SQL). */
export function createD1() {
  const raw = new DatabaseSync(':memory:')
  const statement = (sql, params = []) => ({
    sql,
    params,
    bind(...values) { return statement(sql, values) },
    async first() {
      const row = raw.prepare(sql).get(...params)
      return row === undefined ? null : { ...row }
    },
    async all() {
      const rows = raw.prepare(sql).all(...params)
      return { success: true, results: rows.map((row) => ({ ...row })), meta: {} }
    },
    async run() {
      const info = raw.prepare(sql).run(...params)
      return { success: true, results: [], meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } }
    },
    runSync() { return raw.prepare(sql).run(...params) }
  })
  return {
    _raw: raw,
    prepare(sql) { return statement(sql) },
    async batch(statements) {
      raw.exec('BEGIN')
      try {
        const output = []
        for (const item of statements) {
          const info = item.runSync()
          output.push({ success: true, results: [], meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } })
        }
        raw.exec('COMMIT')
        return output
      } catch (error) {
        try { raw.exec('ROLLBACK') } catch { /* ignore */ }
        throw error
      }
    }
  }
}

export function createHarness() {
  const d1 = createD1()
  d1._raw.exec(fs.readFileSync(MIGRATION_PATH, 'utf8'))
  const clock = {
    now: new Date('2026-12-29T00:00:00.000Z'),
    advance(ms) { this.now = new Date(this.now.getTime() + ms) },
    advanceDays(days) { this.advance(days * 24 * 60 * 60 * 1000) }
  }
  const state = { emailOk: true, startFailures: 0, checkUnavailable: false }
  const mails = []
  const codes = new Map()
  const errors = []
  const otpCode = '246810'
  const verify = {
    async start(phone) {
      if (state.startFailures > 0) {
        state.startFailures -= 1
        return { ok: false, status: 502, error: 'We could not send that code. Please try again.' }
      }
      codes.set(phone, otpCode)
      return { ok: true, expiresIn: 600 }
    },
    async check(phone, code) {
      if (state.checkUnavailable) return { ok: false, status: 503, error: 'Text verification is not available yet.' }
      const expected = codes.get(phone)
      if (expected && code === expected) return { ok: true, verified: true }
      return { ok: false, status: 400, error: 'That code is not correct or has expired.' }
    }
  }
  const sendEmail = async (env, mail) => {
    if (!state.emailOk) return { ok: false, configured: true, status: 500 }
    mails.push(mail)
    return { ok: true, configured: true, status: 202 }
  }
  const app = createApp({ now: () => clock.now, verify, sendEmail, onError: (error) => errors.push(error) })
  const env = { DB: d1, PUBLIC_ORIGIN: 'https://accounts.test', VERIFY_BASE_URL: 'https://verify.test' }

  async function request(method, pathname, { token, body, raw, contentType, headers: extraHeaders } = {}) {
    const headers = { ...(extraHeaders || {}) }
    if (token) headers.authorization = 'Bearer ' + token
    let payload
    if (raw !== undefined) {
      payload = raw
      if (contentType) headers['content-type'] = contentType
    } else if (body !== undefined) {
      payload = JSON.stringify(body)
      headers['content-type'] = contentType || 'application/json'
    }
    const response = await app.fetch(new Request('https://accounts.test' + pathname, { method, headers, body: payload }), env)
    const text = await response.text()
    let data = null
    try { data = JSON.parse(text) } catch { /* non-JSON (page) */ }
    return { status: response.status, data, text, headers: response.headers, response }
  }

  return { d1, env, clock, mails, state, codes, errors, request, app, otpCode }
}

export function tokenFromInviteUrl(url) {
  const match = String(url).match(/\/invite\/([A-Za-z0-9_-]+)$/)
  if (!match) throw new Error('No invite token in ' + url)
  return match[1]
}

export async function signIn(h, phone, displayName) {
  const start = await h.request('POST', '/api/auth/otp/start', { body: { phone } })
  if (start.status !== 200) throw new Error('OTP start failed: ' + start.status + ' ' + start.text)
  const body = { phone, code: h.otpCode }
  if (displayName !== undefined) body.displayName = displayName
  const verified = await h.request('POST', '/api/auth/otp/verify', { body })
  if (verified.status !== 200) throw new Error('OTP verify failed: ' + verified.status + ' ' + verified.text)
  return { token: verified.data.sessionToken, user: verified.data.user, response: verified }
}

export async function createAgency(h, token, name = 'AgentHouse Agency') {
  const response = await h.request('POST', '/api/groups', { token, body: { type: 'agency', name } })
  if (response.status !== 201) throw new Error('Group create failed: ' + response.status + ' ' + response.text)
  return response.data.group
}

export async function inviteCustomer(h, ownerToken, groupId, invitee, { role, displayName = 'Invitee', accept = true, startOtp = true } = {}) {
  const body = { phone: invitee.phone, email: invitee.email }
  if (role) body.role = role
  const invite = await h.request('POST', `/api/groups/${groupId}/invitations`, { token: ownerToken, body })
  if (invite.status !== 201) throw new Error('Invite create failed: ' + invite.status + ' ' + invite.text)
  const token = tokenFromInviteUrl(invite.data.inviteUrl)
  if (!accept) return { invite, token }
  if (startOtp) {
    const otp = await h.request('POST', `/api/invite/${token}/otp/start`)
    if (otp.status !== 200) throw new Error('Invite OTP start failed: ' + otp.status + ' ' + otp.text)
  }
  const accepted = await h.request('POST', `/api/invite/${token}/accept`, { body: { code: h.otpCode, displayName } })
  if (accepted.status !== 200) throw new Error('Accept failed: ' + accepted.status + ' ' + accepted.text)
  return { invite, token, accepted }
}

export function rows(h, sql, ...params) {
  return h.d1._raw.prepare(sql).all(...params)
}

export function one(h, sql, ...params) {
  return h.d1._raw.prepare(sql).get(...params)
}
