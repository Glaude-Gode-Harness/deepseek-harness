/**
 * AI OS Identity MCP server.
 *
 * A small authenticated loopback MCP Streamable HTTP server exposing the
 * structured SMS verification operations. The onboarding Host calls these
 * tools through the MCP protocol; DSH agents can use the same server through
 * ctx.mcpManager. The server delegates to the existing Glaude Gode signup
 * Worker, which holds Twilio Verify credentials in Cloudflare Secrets Store.
 *
 * No OTP code is generated, returned, or stored here. Only the Worker/Twilio
 * checks a code. The server's only state is a per-phone start throttle that
 * resets when the Host restarts.
 */
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { normalizeUsPhone } from './profiles.js'
import { createTwilioVerificationClient } from './verification.js'

export const IDENTITY_MCP_SERVER_NAME = 'identity'
export const IDENTITY_MCP_TOOL_NAMES = Object.freeze(['identity_verify_start', 'identity_verify_check'])
export const IDENTITY_START_LIMIT = 3
export const IDENTITY_START_WINDOW_MS = 15 * 60 * 1000

const SERVER_INFO = Object.freeze({ name: IDENTITY_MCP_SERVER_NAME, version: '1.0.0' })
const MAX_BODY_BYTES = 64 * 1024

/**
 * The tool implementations shared by the MCP server and the Host's MCP client.
 * Inject `worker` and `now` to test without sending SMS.
 */
export function createIdentityTools(options = {}) {
  const worker = options.worker || createTwilioVerificationClient()
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const starts = new Map()

  function retryAfterSeconds(phone) {
    const times = starts.get(phone) || []
    const oldest = times.length > 0 ? times[0] : now()
    return Math.max(1, Math.ceil((IDENTITY_START_WINDOW_MS - (now() - oldest)) / 1000))
  }

  return {
    identity_verify_start: {
      description: 'Start Twilio Verify SMS verification for a U.S. phone number through the existing Glaude Gode signup Worker. Returns provider/expiry state only; no code is generated, returned, or stored. This sends a real SMS and consumes Twilio quota: only verify a number the user owns or explicitly asked you to verify. Rate limit: 3 successful starts per phone per 15 minutes on this Identity MCP server.',
      parameters: {
        type: 'object',
        properties: { phone: { type: 'string', description: 'U.S. phone number; accepts +1 E.164 or common formatting such as (415) 555-0123 or 4155550123.' } },
        required: ['phone'],
        additionalProperties: false,
      },
      async execute(args) {
        const phone = normalizeUsPhone(args && args.phone)
        if (!phone.ok) return { ok: false, status: 400, error: phone.error }
        const at = now()
        const recent = (starts.get(phone.e164) || []).filter((stamp) => at - stamp < IDENTITY_START_WINDOW_MS)
        starts.set(phone.e164, recent)
        if (recent.length >= IDENTITY_START_LIMIT) {
          return { ok: false, status: 429, error: 'Too many codes requested. Please wait a few minutes.', retryAfterSeconds: retryAfterSeconds(phone.e164) }
        }
        let result
        try { result = await worker.start(phone.e164) } catch (error) { result = { ok: false, status: 502, error: 'The verification service could not send a code. Please try again.' } }
        if (!result || result.ok !== true) {
          const status = result && Number.isInteger(result.status) && result.status >= 400 && result.status < 600 ? result.status : 502
          return { ok: false, status, error: result && typeof result.error === 'string' && result.error ? result.error : 'The verification service could not send a code. Please try again.' }
        }
        recent.push(at)
        starts.set(phone.e164, recent)
        const seconds = Number(result.expiresInSeconds)
        return {
          ok: true, status: 200, phone: phone.e164, formattedPhone: phone.formatted,
          provider: 'twilio-verify', transport: 'identity-mcp', smsSent: true,
          expiresInSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 600,
        }
      },
    },
    identity_verify_check: {
      description: 'Check a 6-digit SMS verification code for a U.S. phone number through the existing Glaude Gode signup Worker (Twilio Verify). Returns verified state only; never returns credentials. The code is sent only to the server-side Worker, never logged.',
      parameters: {
        type: 'object',
        properties: {
          phone: { type: 'string', description: 'The same U.S. phone number used with identity_verify_start.' },
          code: { type: 'string', description: 'The 6-digit verification code received by SMS.' },
        },
        required: ['phone', 'code'],
        additionalProperties: false,
      },
      async execute(args) {
        const phone = normalizeUsPhone(args && args.phone)
        if (!phone.ok) return { ok: false, status: 400, error: phone.error }
        const code = String(args && args.code !== undefined && args.code !== null ? args.code : '').trim()
        if (!/^\d{6}$/.test(code)) return { ok: false, status: 400, error: 'Enter the 6-digit verification code.' }
        let result
        try { result = await worker.check(phone.e164, code) } catch (error) { result = { ok: false, status: 502, error: 'The verification service is unreachable. Check your connection and try again.' } }
        if (!result || result.ok !== true) {
          return {
            ok: false,
            status: result && Number.isInteger(result.status) && result.status >= 400 && result.status < 600 ? result.status : 400,
            error: result && typeof result.error === 'string' && result.error ? result.error : 'That verification code is not correct.',
          }
        }
        return { ok: true, status: 200, phone: phone.e164, formattedPhone: phone.formatted, provider: 'twilio-verify', transport: 'identity-mcp', verified: true }
      },
    },
  }
}

function writeJson(response, status, value) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  response.end(body)
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } }
}

function rpcResult(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function isAuthorized(request, token) {
  const supplied = request.headers.authorization
  if (typeof supplied !== 'string') return false
  const expected = 'Bearer ' + token
  const a = Buffer.from(supplied)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        const error = new Error('MCP request body is too large')
        error.code = 'BODY_TOO_LARGE'
        request.destroy()
        reject(error)
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      try {
        if (chunks.length === 0) throw new SyntaxError('empty JSON body')
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) { reject(error) }
    })
    request.on('error', reject)
  })
}

function mcpExecution(name) {
  return { callId: 'mcp:' + name, agent: { id: 'mcp:identity', role: 'mcp-client' }, agentId: 'mcp:identity' }
}

async function handleRequest(message, resolveTool) {
  const { id, method, params } = message
  if (method === 'server/discover') return rpcError(id, -32601, 'Method not found')
  if (method === 'ping') return rpcResult(id, {})
  if (method === 'initialize') {
    return rpcResult(id, {
      protocolVersion: typeof params?.protocolVersion === 'string' && params.protocolVersion ? params.protocolVersion : '2024-11-05',
      capabilities: { tools: {} }, serverInfo: SERVER_INFO,
    })
  }
  if (method === 'tools/list') {
    const tools = []
    for (const name of IDENTITY_MCP_TOOL_NAMES) {
      const tool = resolveTool(name)
      if (!tool || typeof tool.execute !== 'function') continue
      tools.push({
        name,
        description: typeof tool.description === 'string' && tool.description ? tool.description : 'AI OS Identity tool: ' + name,
        inputSchema: tool.parameters && typeof tool.parameters === 'object' ? tool.parameters : { type: 'object' },
      })
    }
    return rpcResult(id, { tools })
  }
  if (method === 'tools/call') {
    const name = typeof params?.name === 'string' ? params.name : ''
    if (!IDENTITY_MCP_TOOL_NAMES.includes(name)) return rpcError(id, -32602, 'Unknown tool: ' + name)
    const tool = resolveTool(name)
    if (!tool || typeof tool.execute !== 'function') return rpcError(id, -32602, 'Tool unavailable: ' + name)
    const args = params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? params.arguments : {}
    try {
      const value = await tool.execute(args, mcpExecution(name))
      const text = JSON.stringify(value ?? null)
      return rpcResult(id, { content: [{ type: 'text', text: typeof text === 'string' ? text : 'null' }] })
    } catch (error) {
      return rpcResult(id, { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }] })
    }
  }
  return rpcError(id, -32601, 'Method not found')
}

/**
 * Start the authenticated loopback Identity MCP endpoint.
 * @param {{ resolveTool: (name: string) => ({ description?: string, parameters?: object, execute: (args: object, exec: object) => unknown } | undefined) }} options
 */
export async function startIdentityMcpServer({ resolveTool }) {
  if (typeof resolveTool !== 'function') throw new Error('resolveTool is required')
  const token = randomBytes(32).toString('hex')
  const server = http.createServer(async (request, response) => {
    try {
      if (!isAuthorized(request, token)) {
        response.writeHead(401, { 'www-authenticate': 'Bearer', 'cache-control': 'no-store' })
        response.end()
        return
      }
      if (request.method === 'OPTIONS') {
        response.writeHead(204, { allow: 'POST, OPTIONS' })
        response.end()
        return
      }
      if (request.method !== 'POST') {
        response.writeHead(405, { allow: 'POST, OPTIONS', 'cache-control': 'no-store' })
        response.end()
        return
      }
      let payload
      try { payload = await readJson(request) } catch (error) {
        if (error && error.code === 'BODY_TOO_LARGE') {
          response.writeHead(413, { 'cache-control': 'no-store' })
          response.end()
          return
        }
        writeJson(response, 400, rpcError(null, -32700, 'Parse error'))
        return
      }
      const batch = Array.isArray(payload)
      const messages = batch ? payload : [payload]
      const responses = []
      for (const message of messages) {
        if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
          if (message && message.id !== undefined && message.id !== null) responses.push(rpcError(message.id, -32600, 'Invalid Request'))
          continue
        }
        if (message.id === undefined || message.id === null) continue
        responses.push(await handleRequest(message, resolveTool))
      }
      if (responses.length === 0) {
        response.writeHead(202, { 'cache-control': 'no-store' })
        response.end()
        return
      }
      writeJson(response, 200, batch ? responses : responses[0])
    } catch (error) {
      if (!response.headersSent) writeJson(response, 500, rpcError(null, -32603, 'Internal error'))
      else response.end()
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  const address = server.address()
  const port = address && typeof address === 'object' ? address.port : 0
  return {
    serverName: IDENTITY_MCP_SERVER_NAME,
    url: `http://127.0.0.1:${port}/mcp`,
    token, port,
    close: () => new Promise((resolve) => {
      try { server.close(() => resolve()) } catch (error) { resolve() }
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections()
    }),
  }
}

/**
 * A verifier object for createProfilesRuntime that calls the Identity MCP
 * server's tools over JSON-RPC. No direct Worker call is made by the Host.
 * Inject `fetchImpl` to test the MCP client without a socket.
 */
export function createIdentityMcpVerifier(handle, options = {}) {
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null)
  let nextId = 0
  const unavailable = () => ({ ok: false, status: 503, configured: false, error: 'The Identity MCP server is not available.' })

  async function callTool(name, args) {
    if (!handle || !handle.url || !handle.token || typeof fetchImpl !== 'function') return unavailable()
    let response
    try {
      response = await fetchImpl(handle.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + handle.token },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++nextId, method: 'tools/call', params: { name, arguments: args } }),
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20000) : undefined,
      })
    } catch (error) {
      return { ok: false, status: 0, configured: true, error: 'The Identity MCP server is unreachable. Please try again.' }
    }
    let payload = null
    try { payload = await response.json() } catch (error) { payload = null }
    if (!response.ok) return { ok: false, status: response.status, configured: true, error: 'The Identity MCP server returned HTTP ' + response.status + '.' }
    if (!payload || payload.error) return { ok: false, status: 502, configured: true, error: payload && payload.error && payload.error.message ? payload.error.message : 'The Identity MCP server returned an error.' }
    const result = payload.result || {}
    const content = Array.isArray(result.content) ? result.content.find((item) => item && item.type === 'text') : null
    let value = null
    try { value = content && typeof content.text === 'string' ? JSON.parse(content.text) : null } catch (error) { value = null }
    if (result.isError || !value || typeof value !== 'object') {
      return { ok: false, status: value && Number.isInteger(value.status) ? value.status : 502, configured: true, error: value && typeof value.error === 'string' ? value.error : (content && content.text) || 'The Identity MCP tool failed.' }
    }
    return value
  }

  return {
    configured: Boolean(handle && handle.url && handle.token),
    provider: 'twilio-verify',
    transport: 'identity-mcp',
    baseUrl: handle && handle.url ? handle.url : null,
    serverName: IDENTITY_MCP_SERVER_NAME,
    async start(phone) {
      const value = await callTool('identity_verify_start', { phone })
      if (!value || value.ok !== true) return { ok: false, status: value && Number.isInteger(value.status) ? value.status : 502, configured: Boolean(handle), error: value && typeof value.error === 'string' ? value.error : 'The verification service could not send a code. Please try again.' }
      return { ok: true, status: value.status || 200, configured: true, provider: 'twilio-verify', expiresInSeconds: value.expiresInSeconds || 600 }
    },
    async check(phone, code) {
      const value = await callTool('identity_verify_check', { phone, code })
      if (!value || value.ok !== true) return { ok: false, status: value && Number.isInteger(value.status) ? value.status : 400, configured: Boolean(handle), error: value && typeof value.error === 'string' ? value.error : 'That verification code is not correct.' }
      return { ok: true, status: value.status || 200, configured: true, provider: 'twilio-verify', verified: true }
    },
  }
}
