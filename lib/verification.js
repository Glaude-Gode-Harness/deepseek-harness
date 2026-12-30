/**
 * Client for the existing Glaude Gode signup verification Worker.
 *
 * The Worker holds the Twilio Verify service credentials in Cloudflare Secrets
 * Store and exposes two public JSON routes:
 *   POST /api/verify/start { channel: "sms", destination: "+1..." }
 *   POST /api/verify/check { channel: "sms", destination, code }
 *
 * This module only calls those routes. It holds no Twilio credentials and
 * never sees or stores a code created by Twilio.
 */

export const DEFAULT_VERIFY_BASE_URL = 'https://glaude-harness-signup.sparkling-sky-bb67.workers.dev'
export const VERIFY_TIMEOUT_MS = 15000

/** Accept only an https base URL with no credentials, query, or fragment. */
export function normalizeVerifyBaseUrl(value) {
  const raw = String(value === undefined || value === null ? '' : value).trim()
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return ''
    if (url.username || url.password) return ''
    url.hash = ''
    url.search = ''
    return url.toString().replace(/\/+$/, '')
  } catch (error) {
    return ''
  }
}

function messageOf(payload, fallback) {
  return payload && typeof payload.error === 'string' && payload.error.trim() && payload.error.length <= 300
    ? payload.error.trim()
    : fallback
}

/**
 * Build a verifier object. Inject `fetchImpl` to test without network access.
 * An invalid base URL makes the verifier explicitly unconfigured rather than
 * falling back to a local code.
 */
export function createTwilioVerificationClient(options = {}) {
  const configuredBase = options.baseUrl !== undefined
    ? options.baseUrl
    : (typeof process !== 'undefined' && process.env && process.env.AIOS_VERIFY_BASE_URL) || DEFAULT_VERIFY_BASE_URL
  const baseUrl = normalizeVerifyBaseUrl(configuredBase)
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null)
  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : VERIFY_TIMEOUT_MS

  async function post(path, body, fallback) {
    if (!baseUrl || typeof fetchImpl !== 'function') {
      return { ok: false, status: 503, configured: false, error: 'SMS verification is not configured.' }
    }
    let response
    try {
      response = await fetchImpl(baseUrl + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined,
      })
    } catch (error) {
      const name = error && error.name ? String(error.name) : ''
      const timedOut = name === 'TimeoutError' || name === 'AbortError'
      return { ok: false, status: 0, configured: true, error: timedOut ? 'The verification service timed out. Please try again.' : 'The verification service is unreachable. Check your connection and try again.' }
    }
    let payload = null
    try { payload = await response.json() } catch (error) { payload = null }
    if (!response.ok || !payload || payload.ok !== true) {
      return { ok: false, status: response.status || 0, configured: true, error: messageOf(payload, fallback), upstreamStatus: response.status || 0 }
    }
    return { ok: true, status: response.status, configured: true, payload }
  }

  return {
    configured: Boolean(baseUrl && fetchImpl),
    provider: 'twilio-verify',
    baseUrl,
    async start(phone) {
      const result = await post('/api/verify/start', { channel: 'sms', destination: phone }, 'The verification service could not send a code. Please try again.')
      if (!result.ok) return result
      const seconds = Number(result.payload && result.payload.expiresIn)
      return { ok: true, status: result.status, configured: true, provider: 'twilio-verify', expiresInSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 600 }
    },
    async check(phone, code) {
      const result = await post('/api/verify/check', { channel: 'sms', destination: phone, code }, 'That verification code is not correct.')
      if (!result.ok) return result
      if (result.payload && result.payload.verified === false) {
        return { ok: false, status: 400, configured: true, error: 'That verification code is not correct.' }
      }
      return { ok: true, status: result.status, configured: true, provider: 'twilio-verify' }
    },
  }
}
