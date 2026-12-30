/**
 * Watchdog MCP server (read/write tools over MCP Streamable HTTP).
 *
 * This is an authenticated, loopback-only bridge to the existing Watchdog
 * administrator tool definitions. It does not hold credentials, does not
 * implement an approval decision, and does not execute provider mutations.
 * Those remain in the Watchdog Admin Host plugin and its Host runner.
 */
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'

export const WATCHDOG_MCP_SERVER_NAME = 'watchdog'
export const WATCHDOG_MCP_TOOL_NAMES = Object.freeze([
  'admin_request_create',
  'admin_request_get',
  'admin_requests_list',
  'activation_status',
  'resource_copy_request',
  'resource_copy_receipt',
  'cloudflare_parity_inventory',
])

const SERVER_INFO = Object.freeze({ name: 'watchdog', version: '1.0.0' })
const MAX_BODY_BYTES = 1024 * 1024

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
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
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
      } catch (error) {
        reject(error)
      }
    })
    request.on('error', reject)
  })
}

function mcpExecution(name) {
  return {
    callId: 'mcp:' + name,
    agent: { id: 'mcp:watchdog', role: 'mcp-client' },
    agentId: 'mcp:watchdog',
  }
}

function toolText(value) {
  const text = JSON.stringify(value ?? null)
  return typeof text === 'string' ? text : 'null'
}

async function handleRequest(message, resolveTool) {
  const { id, method, params } = message

  // DSH's MCP client probes server/discover for the modern protocol. Returning
  // method-not-found makes it fall back to the standard 2024-11-05 initialize
  // handshake, which is the protocol this dependency-free server implements.
  if (method === 'server/discover') return rpcError(id, -32601, 'Method not found')
  if (method === 'ping') return rpcResult(id, {})
  if (method === 'initialize') {
    return rpcResult(id, {
      protocolVersion: typeof params?.protocolVersion === 'string' && params.protocolVersion
        ? params.protocolVersion
        : '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    })
  }
  if (method === 'tools/list') {
    const tools = []
    for (const name of WATCHDOG_MCP_TOOL_NAMES) {
      const tool = resolveTool(name)
      if (!tool || typeof tool.execute !== 'function') continue
      tools.push({
        name,
        description: typeof tool.description === 'string' && tool.description
          ? tool.description
          : 'Watchdog administration tool: ' + name,
        inputSchema: tool.parameters && typeof tool.parameters === 'object'
          ? tool.parameters
          : { type: 'object' },
      })
    }
    return rpcResult(id, { tools })
  }
  if (method === 'tools/call') {
    const name = typeof params?.name === 'string' ? params.name : ''
    if (!WATCHDOG_MCP_TOOL_NAMES.includes(name)) {
      return rpcError(id, -32602, 'Unknown tool: ' + name)
    }
    const tool = resolveTool(name)
    if (!tool || typeof tool.execute !== 'function') {
      return rpcError(id, -32602, 'Tool unavailable: ' + name)
    }
    const args = params?.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
      ? params.arguments
      : {}
    try {
      const value = await tool.execute(args, mcpExecution(name))
      return rpcResult(id, { content: [{ type: 'text', text: toolText(value) }] })
    } catch (error) {
      return rpcResult(id, {
        isError: true,
        content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }],
      })
    }
  }
  return rpcError(id, -32601, 'Method not found')
}

/**
 * Start a loopback MCP Streamable HTTP endpoint.
 *
 * @param {{ resolveTool: (name: string) => ({ description?: string, parameters?: object, execute: (args: object, exec: object) => unknown } | undefined) }} options
 * @returns {Promise<{ serverName: string, url: string, token: string, port: number, close: () => Promise<void> }>}
 */
export async function startWatchdogMcpServer({ resolveTool }) {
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
      try {
        payload = await readJson(request)
      } catch (error) {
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
          if (message && (message.id !== undefined && message.id !== null)) {
            responses.push(rpcError(message.id, -32600, 'Invalid Request'))
          }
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
    serverName: WATCHDOG_MCP_SERVER_NAME,
    url: `http://127.0.0.1:${port}/mcp`,
    token,
    port,
    close: () => new Promise((resolve) => {
      try { server.close(() => resolve()) } catch (error) { resolve() }
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections()
    }),
  }
}
