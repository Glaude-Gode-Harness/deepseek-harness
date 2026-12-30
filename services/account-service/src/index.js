/**
 * AI OS account service — Agency Foundation Phase 1.
 *
 * Implements the frozen contract in spec/account-service-api.json:
 *   - phone-only identity (US E.164; SMS OTP via the existing verified signup Worker route)
 *   - sessions (token hash stored)
 *   - Agency groups, memberships (co-owners allowed; at least one active owner), owner/admin/customer roles
 *   - phone-bound, email-delivered, single-use, hashed, 7-day invitations
 *   - hosted acceptance page
 *   - append-only group/invitation events
 *
 * The service never generates, returns or stores an OTP code. No secrets are kept here.
 */

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const OTP_WINDOW_MS = 15 * 60 * 1000
const OTP_MAX_STARTS = 3
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const MAX_BODY_BYTES = 8192
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const EMAIL_FROM_NAME = 'Glaude Gode'
const APPROVED_SENDER_EMAIL = 'jason@glaudegode.com'
const DEFAULT_VERIFY_BASE_URL = 'https://glaude-harness-signup.sparkling-sky-bb67.workers.dev'

export const ROUTE_MANIFEST = [
  { method: 'GET', path: '/api/health' },
  { method: 'POST', path: '/api/auth/otp/start' },
  { method: 'POST', path: '/api/auth/otp/verify' },
  { method: 'POST', path: '/api/auth/logout' },
  { method: 'GET', path: '/api/me' },
  { method: 'GET', path: '/api/groups' },
  { method: 'POST', path: '/api/groups' },
  { method: 'GET', path: '/api/groups/{groupId}' },
  { method: 'PATCH', path: '/api/groups/{groupId}/members/{userId}' },
  { method: 'DELETE', path: '/api/groups/{groupId}/members/{userId}' },
  { method: 'GET', path: '/api/groups/{groupId}/invitations' },
  { method: 'POST', path: '/api/groups/{groupId}/invitations' },
  { method: 'POST', path: '/api/groups/{groupId}/invitations/{invitationId}/resend' },
  { method: 'POST', path: '/api/groups/{groupId}/invitations/{invitationId}/revoke' },
  { method: 'GET', path: '/api/invite/{token}' },
  { method: 'POST', path: '/api/invite/{token}/otp/start' },
  { method: 'POST', path: '/api/invite/{token}/accept' },
  { method: 'POST', path: '/api/invite/{token}/decline' },
  { method: 'GET', path: '/invite/{token}' }
]

/* ------------------------------------------------------------------ */
/* Small helpers                                                      */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const fail = (status, message) => new HttpError(status, message)

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer'
}

const HTML_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

function randomBytes(length) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

function base64url(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function randomToken() {
  return base64url(randomBytes(32)) // 256 bits, 43 base64url chars
}

/** Per-attempt ISO-8601 stamp with random sub-millisecond digits; used to guard the accept batch. */
function uniqueAttemptStamp(now) {
  const extra = Array.from(randomBytes(6)).map((byte) => String(byte % 10)).join('')
  return now.toISOString().replace(/\.(\d{3})Z$/, '.$1' + extra + 'Z')
}

function newId(prefix) {
  return prefix + '_' + crypto.randomUUID()
}

async function sha256hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function normalizeUsPhone(value) {
  if (typeof value !== 'string') return null
  let digits = value.trim().replace(/[\s().-]/g, '')
  if (digits.startsWith('+1')) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  if (!/^\d{10}$/.test(digits)) return null
  if (!/^[2-9]/.test(digits)) return null
  return '+1' + digits
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  if (email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) return null
  return email
}

function parseDisplayName(value) {
  if (value === undefined) return null
  if (typeof value !== 'string') throw fail(400, 'Display name must be text.')
  const name = value.trim()
  if (name.length < 1 || name.length > 120 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw fail(400, 'Enter a name between 1 and 120 characters.')
  }
  return name
}

function parseGroupName(value) {
  if (typeof value !== 'string') throw fail(400, 'Enter an Agency name.')
  const name = value.trim()
  if (name.length < 1 || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw fail(400, 'Enter an Agency name between 1 and 80 characters.')
  }
  return name
}

function assertOnlyKeys(body, allowed) {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) throw fail(400, 'Unexpected field: ' + key)
  }
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  return '+1 *** *** ' + digits.slice(-4)
}

function maskEmail(email) {
  const value = String(email || '').trim().toLowerCase()
  if (!value) return ''
  const at = value.indexOf('@')
  if (at < 1) return '***'
  return value.slice(0, 1) + '***' + value.slice(at)
}

function plusMs(date, ms) {
  return new Date(date.getTime() + ms)
}

async function readJson(request) {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) throw fail(415, 'Expected JSON.')
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) throw fail(413, 'Request too large.')
  if (!text) throw fail(400, 'A JSON object body is required.')
  let parsed
  try { parsed = JSON.parse(text) } catch { throw fail(400, 'Invalid JSON body.') }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw fail(400, 'A JSON object body is required.')
  return parsed
}

function sessionTokenFromRequest(request) {
  const auth = request.headers.get('authorization') || ''
  if (/^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim()
  const cookie = request.headers.get('cookie') || ''
  const match = cookie.match(/(?:^|;\s*)aios_session=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

function withSessionCookie(response, token) {
  response.headers.set('set-cookie', 'aios_session=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + Math.floor(SESSION_TTL_MS / 1000))
  return response
}

function withClearedCookie(response) {
  response.headers.set('set-cookie', 'aios_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0')
  return response
}

function db(env) {
  if (!env || !env.DB || typeof env.DB.prepare !== 'function') throw fail(503, 'The account service is not available yet.')
  return env.DB
}

async function resolveSecret(value) {
  if (typeof value === 'string') return value
  if (value !== null && typeof value === 'object' && typeof value.get === 'function') {
    try { return await value.get() } catch { return undefined }
  }
  return undefined
}

function createDefaultVerifier(env) {
  const base = String((env && env.VERIFY_BASE_URL) || DEFAULT_VERIFY_BASE_URL).replace(/\/+$/, '')
  async function post(path, payload) {
    let response
    try {
      response = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      })
    } catch {
      return { ok: false, status: 0, error: 'The verification service is unreachable. Check your connection and try again.' }
    }
    let body = {}
    try { body = await response.json() } catch { /* non-JSON */ }
    if (!response.ok || !body || body.ok !== true) {
      return {
        ok: false,
        status: response.status,
        error: body && typeof body.error === 'string' ? body.error : 'The verification service could not complete the request.'
      }
    }
    return { ok: true, payload: body }
  }
  return {
    async start(phone) {
      const result = await post('/api/verify/start', { channel: 'sms', destination: phone })
      if (!result.ok) return result
      const expiresIn = Number(result.payload.expiresIn)
      return { ok: true, expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 600 }
    },
    async check(phone, code) {
      const result = await post('/api/verify/check', { channel: 'sms', destination: phone, code })
      if (!result.ok) return result
      return { ok: true, verified: result.payload.verified === true }
    }
  }
}

async function defaultSendEmail(env, mail) {
  const key = await resolveSecret(env && env.SENDGRID_API_KEY)
  const from = await resolveSecret(env && env.SENDGRID_APPROVED_SENDER)
  if (!key || !from) return { ok: false, configured: false, error: 'Email delivery is not configured yet.' }
  // The owner-approved sender for Glaude Gode is jason@glaudegode.com. Fail closed if the
  // configured approved sender is not that address; never substitute another sender.
  if (String(from).trim().toLowerCase() !== APPROVED_SENDER_EMAIL) {
    return { ok: false, configured: false, error: 'The approved sender is not configured as expected.' }
  }
  try {
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: mail.to }] }],
        from: { email: APPROVED_SENDER_EMAIL, name: EMAIL_FROM_NAME },
        subject: mail.subject,
        content: [{ type: 'text/plain', value: mail.text }]
      })
    })
    return { ok: response.status === 202, configured: true, status: response.status }
  } catch {
    return { ok: false, configured: true, status: 0 }
  }
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

function userView(row) {
  return {
    id: row.id,
    phone: row.phone_e164,
    displayName: row.display_name || '',
    email: row.email === undefined ? null : row.email,
    plan: row.plan,
    createdAt: row.created_at
  }
}

function groupView(group, member) {
  return {
    id: group.id,
    type: 'agency',
    name: group.name,
    role: member.role,
    status: member.status,
    createdAt: group.created_at,
    joinedAt: member.joined_at
  }
}

function memberView(row) {
  return {
    userId: row.user_id,
    displayName: row.display_name || '',
    role: row.role,
    status: row.status,
    joinedAt: row.joined_at,
    maskedPhone: maskPhone(row.phone_e164),
    maskedEmail: maskEmail(row.email)
  }
}

function invitationView(row) {
  return {
    id: row.id,
    role: row.role,
    status: row.status,
    maskedPhone: maskPhone(row.target_phone_e164),
    maskedEmail: maskEmail(row.target_email),
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    lastSentAt: row.last_sent_at === undefined ? null : row.last_sent_at,
    sendCount: Number(row.send_count || 0),
    acceptedBy: row.accepted_by === undefined ? null : row.accepted_by,
    acceptedAt: row.accepted_at === undefined ? null : row.accepted_at
  }
}

function goneMessage(status) {
  if (status === 'accepted') return 'This invitation has already been accepted.'
  if (status === 'declined') return 'This invitation was declined.'
  if (status === 'revoked') return 'This invitation was revoked.'
  if (status === 'expired') return 'This invitation has expired.'
  return 'This invitation is no longer available.'
}

function throwProviderError(result, fallback) {
  const status = result && Number.isInteger(result.status) ? result.status : 0
  const message = result && typeof result.error === 'string' && result.error ? result.error : fallback
  if (status === 400) throw fail(400, message)
  if (status === 429) throw fail(429, message)
  if (status === 503) throw fail(503, message)
  throw fail(502, message)
}

function inviteEmailText({ inviterName, groupName, role, inviteUrl, expiresAt }) {
  return [
    'Hello,',
    '',
    inviterName + ' invited you to join the "' + groupName + '" agency on Glaude Gode as a ' + role + '.',
    '',
    'Accept the invitation:',
    inviteUrl,
    '',
    'This link works once and expires ' + expiresAt + '. When you accept, you will verify the phone number this invitation was sent to.',
    '',
    'You received this because ' + inviterName + ' invited you to join their agency on Glaude Gode. If you were not expecting it, you can ignore this email or decline the invitation.',
    ''
  ].join('\n')
}

/* ------------------------------------------------------------------ */
/* Hosted acceptance page (static; no untrusted value is interpolated) */
/* ------------------------------------------------------------------ */

const INVITE_PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI OS invitation</title>
<style>
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px; background:#0f172a; color:#e2e8f0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
.card { width:100%; max-width:460px; background:#111c33; border:1px solid #263754; border-radius:16px; padding:28px; }
.brand { margin:0 0 18px; font-size:12px; letter-spacing:.12em; text-transform:uppercase; color:#7dd3fc; }
h1 { margin:0 0 8px; font-size:24px; line-height:1.2; }
p { line-height:1.5; }
.muted { color:#94a3b8; font-size:14px; }
.lead { font-size:16px; }
label { display:block; margin:16px 0 6px; font-size:13px; color:#cbd5e1; }
input { width:100%; padding:12px 14px; border-radius:10px; border:1px solid #334155; background:#0b1426; color:#f8fafc; font:inherit; font-size:16px; }
button { width:100%; margin-top:14px; padding:12px 16px; border-radius:10px; border:0; background:#38bdf8; color:#082f49; font:inherit; font-weight:700; font-size:15px; cursor:pointer; }
button:disabled { opacity:.55; cursor:wait; }
button.secondary { background:transparent; color:#94a3b8; border:1px solid #334155; margin-top:18px; font-weight:500; }
dl { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; margin:16px 0; font-size:14px; }
dt { color:#94a3b8; } dd { margin:0; color:#e2e8f0; }
.small { font-size:12px; color:#64748b; margin-top:18px; }
[hidden] { display:none !important; }
</style>
</head>
<body>
<main class="card">
<p class="brand">Glaude Gode · AI OS</p>
<h1 id="title">Loading invitation…</h1>
<p id="status" class="muted">Checking this invitation…</p>
<div id="preview" hidden>
<p id="who" class="lead"></p>
<dl>
<dt>Agency</dt><dd id="agency"></dd>
<dt>Invited as</dt><dd id="role"></dd>
<dt>Phone</dt><dd id="phone"></dd>
<dt>Expires</dt><dd id="expires"></dd>
</dl>
<label for="name">Your name (optional)</label>
<input id="name" name="name" autocomplete="name" maxlength="120" placeholder="Your name">
<button id="sendCode" type="button">Send verification code</button>
<div id="codeWrap" hidden>
<label for="code">6-digit verification code</label>
<input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000">
<button id="accept" type="button">Accept invitation</button>
</div>
<button id="decline" type="button" class="secondary">Decline invitation</button>
</div>
<p id="foot" class="small">We use your phone number only to verify this invitation. Email is delivery only. Processors: Cloudflare, Twilio, SendGrid. No marketing. You received this because an agency owner invited you.</p>
</main>
<script>
(function () {
  "use strict";
  var token = decodeURIComponent((location.pathname.split("/").pop() || ""));
  function el(id) { return document.getElementById(id); }
  function setText(id, text) { el(id).textContent = text; }
  function show(id, visible) { el(id).hidden = !visible; }
  function api(path, options) {
    return fetch(path, options || {}).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (data) {
        if (!response.ok || !data || data.ok !== true) {
          var error = new Error((data && data.error) || "Something went wrong. Please try again.");
          throw error;
        }
        return data;
      });
    });
  }
  var busy = false;
  function loadPreview() {
    api("/api/invite/" + encodeURIComponent(token)).then(function (data) {
      setText("title", "Join " + data.group.name);
      setText("who", data.inviter.displayName + " invited you to join their agency.");
      setText("agency", data.group.name);
      setText("role", data.role);
      setText("phone", data.maskedPhone);
      setText("expires", new Date(data.expiresAt).toLocaleString());
      setText("status", "");
      show("preview", true);
    }).catch(function (error) {
      setText("title", "Invitation unavailable");
      setText("status", error.message);
    });
  }
  el("sendCode").addEventListener("click", function () {
    if (busy) return;
    busy = true; el("sendCode").disabled = true;
    setText("status", "Sending a verification code…");
    api("/api/invite/" + encodeURIComponent(token) + "/otp/start", { method: "POST" }).then(function () {
      show("codeWrap", true);
      el("code").focus();
      setText("status", "Code sent. Enter the 6-digit code below.");
    }).catch(function (error) { setText("status", error.message); }).then(function () {
      busy = false; el("sendCode").disabled = false;
    });
  });
  el("accept").addEventListener("click", function () {
    if (busy) return;
    var code = (el("code").value || "").trim();
    if (!/^[0-9]{6}$/.test(code)) { setText("status", "Enter the 6-digit code."); return; }
    var name = (el("name").value || "").trim();
    var body = { code: code };
    if (name) body.displayName = name;
    busy = true; el("accept").disabled = true;
    setText("status", "Verifying your code…");
    api("/api/invite/" + encodeURIComponent(token) + "/accept", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (data) {
      setText("title", "You are in");
      setText("status", "You joined " + data.group.name + ".");
      show("preview", false);
    }).catch(function (error) { setText("status", error.message); }).then(function () {
      busy = false; el("accept").disabled = false;
    });
  });
  el("decline").addEventListener("click", function () {
    if (busy) return;
    busy = true; el("decline").disabled = true;
    setText("status", "Declining the invitation…");
    api("/api/invite/" + encodeURIComponent(token) + "/decline", { method: "POST" }).then(function () {
      setText("title", "Invitation declined");
      setText("status", "This invitation was declined. You can close this page.");
      show("preview", false);
    }).catch(function (error) { setText("status", error.message); }).then(function () {
      busy = false; el("decline").disabled = false;
    });
  });
  loadPreview();
})();
</script>
</body>
</html>`

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export function createApp(deps = {}) {
  const clock = typeof deps.now === 'function' ? deps.now : () => new Date()
  const sendEmail = typeof deps.sendEmail === 'function' ? deps.sendEmail : defaultSendEmail
  const verifyOverride = deps.verify || null
  const onError = typeof deps.onError === 'function' ? deps.onError : null

  const nowDate = () => {
    const value = clock()
    return value instanceof Date ? value : new Date(value)
  }

  async function verifierFor(env) {
    if (typeof verifyOverride === 'function') return verifyOverride(env)
    if (verifyOverride) return verifyOverride
    return createDefaultVerifier(env)
  }

  async function authenticate(env, request, now) {
    const token = sessionTokenFromRequest(request)
    if (!token) return null
    const tokenHash = await sha256hex(token)
    const row = await db(env).prepare(
      'SELECT s.token_hash, s.expires_at AS session_expires_at, s.revoked_at, u.id, u.phone_e164, u.email, u.display_name, u.plan, u.created_at, u.updated_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
    ).bind(tokenHash).first()
    if (!row || row.revoked_at || Date.parse(row.session_expires_at) <= now.getTime()) return null
    return { tokenHash, user: userView(row) }
  }

  async function requireAuth(env, request, now) {
    const auth = await authenticate(env, request, now)
    if (!auth) throw fail(401, 'Sign in to continue.')
    return auth
  }

  async function createSession(env, userId, now) {
    const token = randomToken()
    const tokenHash = await sha256hex(token)
    const nowIso = now.toISOString()
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()
    await db(env).prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, NULL)')
      .bind(tokenHash, userId, nowIso, expiresAt).run()
    return { token, expiresAt }
  }

  async function reserveOtp(env, phone, purpose, now) {
    const nowIso = now.toISOString()
    const cutoff = new Date(now.getTime() - OTP_WINDOW_MS).toISOString()
    const otpId = newId('otp')
    const result = await db(env).prepare(
      'INSERT INTO otp_starts (id, phone_e164, purpose, created_at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM otp_starts WHERE phone_e164 = ? AND created_at > ?) < ?'
    ).bind(otpId, phone, purpose, nowIso, phone, cutoff, OTP_MAX_STARTS).run()
    if (!result || !result.meta || result.meta.changes !== 1) {
      throw fail(429, 'Too many codes requested. Please wait a few minutes and try again.')
    }
    return otpId
  }

  async function releaseOtp(env, otpId) {
    if (!otpId) return
    try { await db(env).prepare('DELETE FROM otp_starts WHERE id = ?').bind(otpId).run() } catch { /* best-effort release */ }
  }

  async function requestOtp(env, phone, purpose, now) {
    const otpId = await reserveOtp(env, phone, purpose, now)
    let verifier
    try { verifier = await verifierFor(env) } catch { verifier = null }
    if (!verifier) {
      await releaseOtp(env, otpId)
      throw fail(503, 'SMS verification is not available yet.')
    }
    let started
    try { started = await verifier.start(phone) } catch { started = { ok: false, status: 0 } }
    if (!started || started.ok !== true) {
      await releaseOtp(env, otpId)
      throwProviderError(started, 'We could not send that verification code. Please try again.')
    }
    const numeric = Number(started.expiresIn)
    const expiresIn = Number.isFinite(numeric) && numeric > 0 ? Math.min(Math.max(Math.trunc(numeric), 1), 3600) : 600
    return { ok: true, expiresIn }
  }

  async function checkOtp(env, phone, code) {
    let verifier
    try { verifier = await verifierFor(env) } catch { verifier = null }
    if (!verifier) throw fail(503, 'SMS verification is not available yet.')
    let checked
    try { checked = await verifier.check(phone, code) } catch { checked = { ok: false, status: 0 } }
    if (!checked || checked.ok !== true) {
      throwProviderError(checked, 'The verification service could not verify that code. Please try again.')
    }
    if (checked.verified !== true) throw fail(400, 'That code is not correct or has expired.')
  }

  async function getGroup(env, groupId) {
    return db(env).prepare('SELECT id, type, name, created_by, created_at, updated_at FROM groups WHERE id = ?').bind(groupId).first()
  }

  async function getMember(env, groupId, userId) {
    return db(env).prepare('SELECT group_id, user_id, role, status, invited_by, joined_at, updated_at FROM group_members WHERE group_id = ? AND user_id = ?').bind(groupId, userId).first()
  }

  async function getMemberView(env, groupId, userId) {
    const row = await db(env).prepare(
      'SELECT m.user_id, m.role, m.status, m.joined_at, u.display_name, u.phone_e164, u.email FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND m.user_id = ?'
    ).bind(groupId, userId).first()
    return row ? memberView(row) : null
  }

  async function requireGroupAccess(env, groupId, auth, allowedRoles) {
    const group = await getGroup(env, groupId)
    if (!group) throw fail(404, 'Group not found.')
    const member = await getMember(env, groupId, auth.user.id)
    if (!member || member.status !== 'active') throw fail(404, 'Group not found.')
    if (allowedRoles && !allowedRoles.includes(member.role)) throw fail(403, 'Your group role does not allow that.')
    return { group, member }
  }

  async function expireInvitations(env, nowIso) {
    const rows = await db(env).prepare("SELECT id, group_id FROM group_invitations WHERE status = 'pending' AND expires_at <= ?").bind(nowIso).all()
    for (const row of (rows && rows.results) || []) {
      const result = await db(env).prepare("UPDATE group_invitations SET status = 'expired' WHERE id = ? AND status = 'pending'").bind(row.id).run()
      if (result && result.meta && result.meta.changes === 1) {
        await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, NULL, ?, ?)')
          .bind(newId('evt'), row.id, row.group_id, 'expired', nowIso).run()
      }
    }
  }

  async function createInvitationBatch(env, groupId, inviterId, targetPhone, targetEmail, role, now, nowIso) {
    const token = randomToken()
    const tokenHash = await sha256hex(token)
    const invitationId = newId('inv')
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS).toISOString()
    try {
      await db(env).prepare(
        "INSERT INTO group_invitations (id, group_id, inviter_user_id, channel, target_phone_e164, target_email, role, token_hash, expires_at, status, accepted_by, accepted_at, created_at, last_sent_at, send_count) VALUES (?, ?, ?, 'email', ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?, NULL, 0)"
      ).bind(invitationId, groupId, inviterId, targetPhone, targetEmail, role, tokenHash, expiresAt, nowIso).run()
    } catch (error) {
      if (error && /UNIQUE/i.test(String(error.message || ''))) throw fail(409, 'An invitation is already pending for that phone number.')
      throw error
    }
    await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(newId('evt'), invitationId, groupId, inviterId, 'created', nowIso).run()
    return { invitationId, token, expiresAt }
  }

  async function invitationMail(env, request, group, inviterUser, role, email, token, expiresAt) {
    const base = String((env && env.PUBLIC_ORIGIN) || new URL(request.url).origin).replace(/\/+$/, '')
    const inviteUrl = base + '/invite/' + token
    const inviterName = inviterUser.displayName || maskPhone(inviterUser.phone)
    const mail = {
      to: email,
      subject: "You're invited to join " + group.name + ' on Glaude Gode',
      text: inviteEmailText({ inviterName, groupName: group.name, role, inviteUrl, expiresAt })
    }
    let sent
    try { sent = await sendEmail(env, mail) } catch { sent = { ok: false } }
    return { inviteUrl, delivery: sent && sent.ok === true ? 'sent' : 'failed' }
  }

  async function findInvitationByToken(env, token, nowIso) {
    await expireInvitations(env, nowIso)
    const tokenHash = await sha256hex(token)
    const row = await db(env).prepare(
      'SELECT i.*, g.name AS group_name, g.type AS group_type, u.display_name AS inviter_name, u.phone_e164 AS inviter_phone, u.email AS inviter_email FROM group_invitations i JOIN groups g ON g.id = i.group_id JOIN users u ON u.id = i.inviter_user_id WHERE i.token_hash = ?'
    ).bind(tokenHash).first()
    if (!row) throw fail(404, 'This invitation link is not valid.')
    if (row.status !== 'pending') throw fail(410, goneMessage(row.status))
    if (row.expires_at <= nowIso) throw fail(410, 'This invitation has expired.')
    return row
  }

  async function ensureUserForAccept(env, phone, invitationEmail, displayName, nowIso) {
    let row = await db(env).prepare('SELECT * FROM users WHERE phone_e164 = ?').bind(phone).first()
    if (!row) {
      await db(env).prepare('INSERT INTO users (id, phone_e164, email, display_name, plan, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(phone_e164) DO NOTHING')
        .bind(newId('usr'), phone, invitationEmail, displayName === null ? '' : displayName, 'free', nowIso, nowIso).run()
      row = await db(env).prepare('SELECT * FROM users WHERE phone_e164 = ?').bind(phone).first()
    } else {
      const nextName = displayName === null ? row.display_name : displayName
      const nextEmail = row.email || invitationEmail || null
      if (nextName !== row.display_name || nextEmail !== row.email) {
        await db(env).prepare('UPDATE users SET display_name = ?, email = ?, updated_at = ? WHERE id = ?')
          .bind(nextName, nextEmail, nowIso, row.id).run()
        row = await db(env).prepare('SELECT * FROM users WHERE id = ?').bind(row.id).first()
      }
    }
    if (!row) throw fail(500, 'Could not create the account.')
    return row
  }

  async function fetchInvitationRow(env, groupId, invitationId) {
    return db(env).prepare('SELECT * FROM group_invitations WHERE id = ? AND group_id = ?').bind(invitationId, groupId).first()
  }

  /* ------------------------------- handlers ------------------------------- */

  async function handleHealth(env) {
    await db(env).prepare('SELECT 1 AS ok').first()
    return json({ ok: true, db: 'ok' })
  }

  async function handleAuthOtpStart(request, env, now) {
    const body = await readJson(request)
    assertOnlyKeys(body, ['phone'])
    const phone = normalizeUsPhone(body.phone)
    if (!phone) throw fail(400, 'Enter a 10-digit U.S. phone number.')
    return json(await requestOtp(env, phone, 'signin', now))
  }

  async function handleAuthOtpVerify(request, env, now) {
    const body = await readJson(request)
    assertOnlyKeys(body, ['phone', 'code', 'displayName'])
    const phone = normalizeUsPhone(body.phone)
    if (!phone) throw fail(400, 'Enter a 10-digit U.S. phone number.')
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!/^\d{6}$/.test(code)) throw fail(400, 'Enter the 6-digit verification code.')
    const displayName = parseDisplayName(body.displayName)
    await checkOtp(env, phone, code)
    const nowIso = now.toISOString()
    let userRow = await db(env).prepare('SELECT * FROM users WHERE phone_e164 = ?').bind(phone).first()
    if (!userRow) {
      await db(env).prepare('INSERT INTO users (id, phone_e164, email, display_name, plan, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, ?, ?) ON CONFLICT(phone_e164) DO NOTHING')
        .bind(newId('usr'), phone, displayName === null ? '' : displayName, 'free', nowIso, nowIso).run()
      userRow = await db(env).prepare('SELECT * FROM users WHERE phone_e164 = ?').bind(phone).first()
    } else if (displayName !== null && displayName !== userRow.display_name) {
      await db(env).prepare('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?').bind(displayName, nowIso, userRow.id).run()
      userRow = await db(env).prepare('SELECT * FROM users WHERE id = ?').bind(userRow.id).first()
    }
    if (!userRow) throw fail(500, 'Could not create the account.')
    const session = await createSession(env, userRow.id, now)
    return withSessionCookie(json({ ok: true, sessionToken: session.token, expiresAt: session.expiresAt, user: userView(userRow) }), session.token)
  }

  async function handleLogout(request, env, now) {
    const auth = await requireAuth(env, request, now)
    await db(env).prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL').bind(now.toISOString(), auth.tokenHash).run()
    return withClearedCookie(json({ ok: true }))
  }

  async function handleMe(request, env, now) {
    const auth = await requireAuth(env, request, now)
    const rows = await db(env).prepare(
      'SELECT g.id, g.type, g.name, g.created_at, g.updated_at, m.role, m.status, m.joined_at FROM group_members m JOIN groups g ON g.id = m.group_id WHERE m.user_id = ? AND m.status = \'active\' ORDER BY m.joined_at ASC'
    ).bind(auth.user.id).all()
    const groups = ((rows && rows.results) || []).map((row) => groupView(row, row))
    return json({ ok: true, user: auth.user, groups })
  }

  async function handleCreateGroup(request, env, now) {
    const auth = await requireAuth(env, request, now)
    const body = await readJson(request)
    assertOnlyKeys(body, ['type', 'name'])
    if (body.type !== 'agency') throw fail(400, 'Only Agency groups are supported.')
    const name = parseGroupName(body.name)
    const nowIso = now.toISOString()
    const groupId = newId('grp')
    await db(env).batch([
      db(env).prepare('INSERT INTO groups (id, type, name, created_by, created_at, updated_at) VALUES (?, \'agency\', ?, ?, ?, ?)').bind(groupId, name, auth.user.id, nowIso, nowIso),
      db(env).prepare('INSERT INTO group_members (group_id, user_id, role, status, invited_by, joined_at, updated_at) VALUES (?, ?, \'owner\', \'active\', NULL, ?, ?)').bind(groupId, auth.user.id, nowIso, nowIso),
      db(env).prepare('INSERT INTO group_events (id, group_id, actor_user_id, event, target_user_id, detail, at) VALUES (?, ?, ?, ?, NULL, ?, ?)').bind(newId('evt'), groupId, auth.user.id, 'group_created', name, nowIso)
    ])
    return json({ ok: true, group: { id: groupId, type: 'agency', name, role: 'owner', status: 'active', createdAt: nowIso, joinedAt: nowIso } }, 201)
  }

  async function handleListGroups(request, env, now) {
    const auth = await requireAuth(env, request, now)
    const rows = await db(env).prepare(
      'SELECT g.id, g.type, g.name, g.created_at, g.updated_at, m.role, m.status, m.joined_at FROM group_members m JOIN groups g ON g.id = m.group_id WHERE m.user_id = ? AND m.status = \'active\' ORDER BY m.joined_at ASC'
    ).bind(auth.user.id).all()
    return json({ ok: true, groups: ((rows && rows.results) || []).map((row) => groupView(row, row)) })
  }

  async function handleGetGroup(groupId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    const { group, member } = await requireGroupAccess(env, groupId, auth, null)
    const base = groupView(group, member)
    const manager = member.role === 'owner' || member.role === 'admin'
    if (!manager) return json({ ok: true, group: base, canManage: false })
    const rows = await db(env).prepare(
      "SELECT m.user_id, m.role, m.status, m.joined_at, u.display_name, u.phone_e164, u.email FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.joined_at, m.user_id"
    ).bind(group.id).all()
    return json({ ok: true, group: base, canManage: true, members: ((rows && rows.results) || []).map(memberView) })
  }

  async function handleUpdateMemberRole(groupId, userId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    const { member: actorMember } = await requireGroupAccess(env, groupId, auth, ['owner'])
    const body = await readJson(request)
    assertOnlyKeys(body, ['role'])
    if (!['owner', 'admin', 'customer'].includes(body.role)) throw fail(400, 'Choose owner, admin or customer.')
    const target = await getMember(env, groupId, userId)
    if (!target || target.status !== 'active') throw fail(404, 'Member not found.')
    if (target.role === body.role) return json({ ok: true, member: await getMemberView(env, groupId, userId) })
    const nowIso = now.toISOString()
    // Conditional owner-preservation guard: a demotion of an owner only applies while another
    // active owner exists. The event insert is guarded by the row's new role and timestamp.
    const results = await db(env).batch([
      db(env).prepare(
        "UPDATE group_members SET role = ?, updated_at = ? WHERE group_id = ? AND user_id = ? AND status = 'active' AND (role <> 'owner' OR ? = 'owner' OR (SELECT COUNT(*) FROM group_members WHERE group_id = ? AND role = 'owner' AND status = 'active') > 1)"
      ).bind(body.role, nowIso, groupId, userId, body.role, groupId),
      db(env).prepare(
        "INSERT INTO group_events (id, group_id, actor_user_id, event, target_user_id, detail, at) SELECT ?, ?, ?, 'role_changed', ?, ?, ? WHERE EXISTS (SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ? AND role = ? AND updated_at = ?)"
      ).bind(newId('evt'), groupId, actorMember.user_id, userId, target.role + ' -> ' + body.role, nowIso, groupId, userId, body.role, nowIso)
    ])
    if (!results || !results[0] || !results[0].meta || results[0].meta.changes !== 1) {
      throw fail(409, 'An Agency must keep at least one active owner.')
    }
    const view = await getMemberView(env, groupId, userId)
    if (!view) throw fail(500, 'Could not load the updated member.')
    return json({ ok: true, member: view })
  }

  async function handleRemoveMember(groupId, userId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    const { member: actorMember } = await requireGroupAccess(env, groupId, auth, ['owner', 'admin'])
    const target = await getMember(env, groupId, userId)
    if (!target || target.status !== 'active') throw fail(404, 'Member not found.')
    if (target.role === 'owner' && actorMember.role !== 'owner') throw fail(403, 'Only an owner can remove another owner.')
    if (target.role === 'admin' && actorMember.role !== 'owner') throw fail(403, 'Only an owner can remove an admin.')
    const nowIso = now.toISOString()
    const result = await db(env).prepare(
      "DELETE FROM group_members WHERE group_id = ? AND user_id = ? AND status = 'active' AND (role <> 'owner' OR (SELECT COUNT(*) FROM group_members WHERE group_id = ? AND role = 'owner' AND status = 'active') > 1)"
    ).bind(groupId, userId, groupId).run()
    if (!result || !result.meta || result.meta.changes !== 1) {
      throw fail(409, 'An Agency must keep at least one active owner.')
    }
    await db(env).prepare('INSERT INTO group_events (id, group_id, actor_user_id, event, target_user_id, detail, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(newId('evt'), groupId, actorMember.user_id, 'member_removed', userId, target.role, nowIso).run()
    return json({ ok: true, removedUserId: userId })
  }

  async function handleCreateInvitation(groupId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    const { group, member } = await requireGroupAccess(env, groupId, auth, ['owner', 'admin'])
    const body = await readJson(request)
    assertOnlyKeys(body, ['phone', 'email', 'role'])
    const phone = normalizeUsPhone(body.phone)
    if (!phone) throw fail(400, 'Enter a 10-digit U.S. phone number.')
    const email = normalizeEmail(body.email)
    if (!email) throw fail(400, 'Enter a valid email address.')
    const role = body.role === undefined ? 'customer' : body.role
    if (!['customer', 'admin'].includes(role)) throw fail(400, 'Choose customer or admin.')
    if (role === 'admin' && member.role !== 'owner') throw fail(403, 'Only the group owner can invite an admin.')
    const nowIso = now.toISOString()
    await expireInvitations(env, nowIso)
    const active = await db(env).prepare(
      "SELECT m.user_id FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? AND u.phone_e164 = ? AND m.status = 'active'"
    ).bind(groupId, phone).first()
    if (active) throw fail(409, 'That person is already in the group.')
    const pending = await db(env).prepare("SELECT id FROM group_invitations WHERE group_id = ? AND target_phone_e164 = ? AND status = 'pending'").bind(groupId, phone).first()
    if (pending) throw fail(409, 'An invitation is already pending for that phone number.')
    const created = await createInvitationBatch(env, groupId, auth.user.id, phone, email, role, now, nowIso)
    const mailResult = await invitationMail(env, request, group, auth.user, role, email, created.token, created.expiresAt)
    const nowAfter = nowIso
    if (mailResult.delivery === 'sent') {
      await db(env).prepare('UPDATE group_invitations SET last_sent_at = ?, send_count = send_count + 1 WHERE id = ?').bind(nowAfter, created.invitationId).run()
      await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), created.invitationId, groupId, auth.user.id, 'sent', nowAfter).run()
    } else {
      await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), created.invitationId, groupId, auth.user.id, 'send_failed', nowAfter).run()
    }
    const row = await fetchInvitationRow(env, groupId, created.invitationId)
    return json({ ok: true, invitation: invitationView(row), inviteUrl: mailResult.inviteUrl, delivery: mailResult.delivery }, 201)
  }

  async function handleListInvitations(groupId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    await requireGroupAccess(env, groupId, auth, ['owner', 'admin'])
    const nowIso = now.toISOString()
    await expireInvitations(env, nowIso)
    const rows = await db(env).prepare('SELECT * FROM group_invitations WHERE group_id = ? ORDER BY created_at DESC').bind(groupId).all()
    return json({ ok: true, invitations: ((rows && rows.results) || []).map(invitationView) })
  }

  async function handleResend(groupId, invitationId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    const { group } = await requireGroupAccess(env, groupId, auth, ['owner', 'admin'])
    const nowIso = now.toISOString()
    await expireInvitations(env, nowIso)
    const row = await fetchInvitationRow(env, groupId, invitationId)
    if (!row) throw fail(404, 'Invitation not found.')
    if (!['pending', 'expired'].includes(row.status)) throw fail(409, 'Only a pending or expired invitation can be resent.')
    const token = randomToken()
    const tokenHash = await sha256hex(token)
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS).toISOString()
    try {
      await db(env).prepare("UPDATE group_invitations SET token_hash = ?, expires_at = ?, status = 'pending', accepted_by = NULL, accepted_at = NULL WHERE id = ? AND group_id = ?").bind(tokenHash, expiresAt, invitationId, groupId).run()
    } catch (error) {
      if (error && /UNIQUE/i.test(String(error.message || ''))) throw fail(409, 'An invitation is already pending for that phone number.')
      throw error
    }
    await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), invitationId, groupId, auth.user.id, 'resent', nowIso).run()
    const mailResult = await invitationMail(env, request, group, auth.user, row.role, row.target_email, token, expiresAt)
    const nowAfter = nowIso
    if (mailResult.delivery === 'sent') {
      await db(env).prepare('UPDATE group_invitations SET last_sent_at = ?, send_count = send_count + 1 WHERE id = ?').bind(nowAfter, invitationId).run()
      await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), invitationId, groupId, auth.user.id, 'sent', nowAfter).run()
    } else {
      await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), invitationId, groupId, auth.user.id, 'send_failed', nowAfter).run()
    }
    const updated = await fetchInvitationRow(env, groupId, invitationId)
    return json({ ok: true, invitation: invitationView(updated), inviteUrl: mailResult.inviteUrl, delivery: mailResult.delivery })
  }

  async function handleRevoke(groupId, invitationId, request, env, now) {
    const auth = await requireAuth(env, request, now)
    await requireGroupAccess(env, groupId, auth, ['owner', 'admin'])
    const nowIso = now.toISOString()
    await expireInvitations(env, nowIso)
    const row = await fetchInvitationRow(env, groupId, invitationId)
    if (!row) throw fail(404, 'Invitation not found.')
    if (!['pending', 'expired'].includes(row.status)) throw fail(409, 'Only a pending or expired invitation can be revoked.')
    await db(env).prepare("UPDATE group_invitations SET status = 'revoked' WHERE id = ? AND group_id = ?").bind(invitationId, groupId).run()
    await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId('evt'), invitationId, groupId, auth.user.id, 'revoked', nowIso).run()
    const updated = await fetchInvitationRow(env, groupId, invitationId)
    return json({ ok: true, invitation: invitationView(updated) })
  }

  async function handleInvitePreview(token, env, now) {
    const row = await findInvitationByToken(env, token, now.toISOString())
    return json({
      ok: true,
      status: 'pending',
      group: { name: row.group_name },
      inviter: { displayName: row.inviter_name || maskPhone(row.inviter_phone) },
      role: row.role,
      maskedPhone: maskPhone(row.target_phone_e164),
      maskedEmail: maskEmail(row.target_email),
      expiresAt: row.expires_at
    })
  }

  async function handleInviteOtpStart(token, env, now) {
    const row = await findInvitationByToken(env, token, now.toISOString())
    return json(await requestOtp(env, row.target_phone_e164, 'invite', now))
  }

  async function handleInviteAccept(token, request, env, now) {
    const body = await readJson(request)
    assertOnlyKeys(body, ['code', 'displayName'])
    const code = typeof body.code === 'string' ? body.code.trim() : ''
    if (!/^\d{6}$/.test(code)) throw fail(400, 'Enter the 6-digit verification code.')
    const displayName = parseDisplayName(body.displayName)
    const nowIso = now.toISOString()
    const row = await findInvitationByToken(env, token, nowIso)
    await checkOtp(env, row.target_phone_e164, code)
    const user = await ensureUserForAccept(env, row.target_phone_e164, row.target_email, displayName, nowIso)
    const existing = await getMember(env, row.group_id, user.id)
    if (existing && existing.status !== 'active') throw fail(409, 'Your membership in this group is suspended.')
    const sessionToken = randomToken()
    const tokenHash = await sha256hex(sessionToken)
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()
    const acceptStamp = uniqueAttemptStamp(now)
    const statementArgs = [row.id, user.id, acceptStamp]
    const results = await db(env).batch([
      db(env).prepare("UPDATE group_invitations SET status = 'accepted', accepted_by = ?, accepted_at = ? WHERE id = ? AND status = 'pending' AND expires_at > ?").bind(user.id, acceptStamp, row.id, nowIso),
      db(env).prepare("INSERT OR IGNORE INTO group_members (group_id, user_id, role, status, invited_by, joined_at, updated_at) SELECT ?, ?, ?, 'active', ?, ?, ? WHERE EXISTS (SELECT 1 FROM group_invitations WHERE id = ? AND status = 'accepted' AND accepted_by = ? AND accepted_at = ?)").bind(row.group_id, user.id, row.role, row.inviter_user_id, nowIso, nowIso, ...statementArgs),
      db(env).prepare("INSERT INTO group_events (id, group_id, actor_user_id, event, target_user_id, detail, at) SELECT ?, ?, ?, 'member_joined', ?, ?, ? WHERE EXISTS (SELECT 1 FROM group_invitations WHERE id = ? AND status = 'accepted' AND accepted_by = ? AND accepted_at = ?)").bind(newId('evt'), row.group_id, user.id, user.id, row.role, nowIso, ...statementArgs),
      db(env).prepare("INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) SELECT ?, ?, ?, ?, 'accepted', ? WHERE EXISTS (SELECT 1 FROM group_invitations WHERE id = ? AND status = 'accepted' AND accepted_by = ? AND accepted_at = ?)").bind(newId('evt'), row.id, row.group_id, user.id, nowIso, ...statementArgs),
      db(env).prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at, revoked_at) SELECT ?, ?, ?, ?, NULL WHERE EXISTS (SELECT 1 FROM group_invitations WHERE id = ? AND status = 'accepted' AND accepted_by = ? AND accepted_at = ?)").bind(tokenHash, user.id, nowIso, expiresAt, ...statementArgs)
    ])
    if (!results || !results[0] || !results[0].meta || results[0].meta.changes !== 1) {
      throw fail(410, 'This invitation has already been accepted or is no longer available.')
    }
    const membership = await getMember(env, row.group_id, user.id)
    const group = await getGroup(env, row.group_id)
    if (!membership || !group) throw fail(500, 'Could not complete the invitation.')
    return withSessionCookie(json({
      ok: true,
      sessionToken,
      expiresAt,
      user: userView(user),
      membership: { groupId: row.group_id, role: membership.role, status: membership.status, joinedAt: membership.joined_at },
      group: { id: group.id, name: group.name }
    }), sessionToken)
  }

  async function handleInviteDecline(token, env, now) {
    const row = await findInvitationByToken(env, token, now.toISOString())
    const result = await db(env).prepare("UPDATE group_invitations SET status = 'declined' WHERE id = ? AND status = 'pending'").bind(row.id).run()
    if (!result || !result.meta || result.meta.changes !== 1) throw fail(410, 'This invitation is no longer available.')
    await db(env).prepare('INSERT INTO invitation_events (id, invitation_id, group_id, actor_user_id, event, at) VALUES (?, ?, ?, NULL, ?, ?)').bind(newId('evt'), row.id, row.group_id, 'declined', now.toISOString()).run()
    return json({ ok: true, status: 'declined' })
  }

  /* ------------------------------- router ------------------------------- */

  async function fetch(request, env) {
    const now = nowDate()
    try {
      const url = new URL(request.url)
      const method = request.method.toUpperCase()
      const path = url.pathname

      if (path === '/api/health') {
        if (method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleHealth(env)
      }
      if (path === '/api/auth/otp/start') {
        if (method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleAuthOtpStart(request, env, now)
      }
      if (path === '/api/auth/otp/verify') {
        if (method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleAuthOtpVerify(request, env, now)
      }
      if (path === '/api/auth/logout') {
        if (method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleLogout(request, env, now)
      }
      if (path === '/api/me') {
        if (method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleMe(request, env, now)
      }
      if (path === '/api/groups') {
        if (method === 'GET') return await handleListGroups(request, env, now)
        if (method === 'POST') return await handleCreateGroup(request, env, now)
        return json({ ok: false, error: 'Method not allowed.' }, 405)
      }

      let match = path.match(/^\/api\/groups\/([^/]+)\/invitations\/([^/]+)\/(resend|revoke)$/)
      if (match) {
        if (method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
        const groupId = decodeURIComponent(match[1])
        const invitationId = decodeURIComponent(match[2])
        if (match[3] === 'resend') return await handleResend(groupId, invitationId, request, env, now)
        return await handleRevoke(groupId, invitationId, request, env, now)
      }
      match = path.match(/^\/api\/groups\/([^/]+)\/invitations$/)
      if (match) {
        const groupId = decodeURIComponent(match[1])
        if (method === 'GET') return await handleListInvitations(groupId, request, env, now)
        if (method === 'POST') return await handleCreateInvitation(groupId, request, env, now)
        return json({ ok: false, error: 'Method not allowed.' }, 405)
      }
      match = path.match(/^\/api\/groups\/([^/]+)\/members\/([^/]+)$/)
      if (match) {
        const groupId = decodeURIComponent(match[1])
        const userId = decodeURIComponent(match[2])
        if (method === 'PATCH') return await handleUpdateMemberRole(groupId, userId, request, env, now)
        if (method === 'DELETE') return await handleRemoveMember(groupId, userId, request, env, now)
        return json({ ok: false, error: 'Method not allowed.' }, 405)
      }
      match = path.match(/^\/api\/groups\/([^/]+)$/)
      if (match) {
        const groupId = decodeURIComponent(match[1])
        if (method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleGetGroup(groupId, request, env, now)
      }

      match = path.match(/^\/api\/invite\/([^/]+)\/(otp\/start|accept|decline)$/)
      if (match) {
        if (method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
        const token = decodeURIComponent(match[1])
        if (match[2] === 'otp/start') return await handleInviteOtpStart(token, env, now)
        if (match[2] === 'accept') return await handleInviteAccept(token, request, env, now)
        return await handleInviteDecline(token, env, now)
      }
      match = path.match(/^\/api\/invite\/([^/]+)$/)
      if (match) {
        const token = decodeURIComponent(match[1])
        if (method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return await handleInvitePreview(token, env, now)
      }
      match = path.match(/^\/invite\/([^/]+)$/)
      if (match) {
        if (method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405)
        return new Response(INVITE_PAGE_HTML, { status: 200, headers: HTML_HEADERS })
      }

      return json({ ok: false, error: 'Not found.' }, 404)
    } catch (error) {
      if (error instanceof HttpError) return json({ ok: false, error: error.message }, error.status)
      if (onError) onError(error)
      return json({ ok: false, error: 'Something went wrong on the account service.' }, 500)
    }
  }

  return { fetch }
}

const defaultApp = createApp()

export default {
  fetch(request, env) {
    return defaultApp.fetch(request, env)
  }
}
