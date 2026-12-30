import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildStoredConnection,
  connectionToMcpEntry,
  normalizeStoredConnection,
  validateConnectionDocument,
} from '../index.js'

test('legacy stored connections infer Vault-token auth from tokenRef', () => {
  const connection = normalizeStoredConnection('legacy', {
    transport: 'streamable-http', url: 'https://example.test/mcp', tokenRef: 'CLOUDFLARE_API_TOKEN', enabled: true,
  })
  assert.equal(connection.auth, 'token')
  assert.equal(connection.tokenRef, 'CLOUDFLARE_API_TOKEN')
  assert.equal(connection.oauth, null)
  assert.equal(connection.allowedTools, null)
  const entry = connectionToMcpEntry(connection)
  assert.equal(entry.headers.Authorization, 'Bearer ${credential:CLOUDFLARE_API_TOKEN}')
  assert.equal(entry.oauth, undefined)
})

test('OAuth connections register with the DSH 0.4 OAuth config and no Authorization header', () => {
  const connection = normalizeStoredConnection('cf-oauth', {
    name: 'cf-oauth', transport: 'streamable-http', url: 'https://mcp.cloudflare.com/mcp',
    auth: 'oauth', oauth: { clientId: 'owner-client', scope: 'user:read account:read' }, enabled: true,
  })
  assert.equal(connection.auth, 'oauth')
  assert.equal(connection.tokenRef, null)
  assert.equal(connection.oauth.credentialKey, 'mcp-client/aios-watchdog-cf-oauth')
  assert.equal(connection.oauth.clientId, 'owner-client')
  assert.equal(connection.oauth.scope, 'user:read account:read')
  const entry = connectionToMcpEntry(connection)
  assert.deepEqual(entry.oauth, { credentialKey: 'mcp-client/aios-watchdog-cf-oauth', clientId: 'owner-client', scope: 'user:read account:read' })
  assert.equal(entry.headers, undefined, 'OAuth and a static Authorization header are mutually exclusive')
  assert.equal(entry.url, 'https://mcp.cloudflare.com/mcp')
})

test('OAuth with dynamic client registration omits clientId and scope', () => {
  const connection = normalizeStoredConnection('dynamic', {
    transport: 'streamable-http', url: 'https://example.test/mcp', auth: 'oauth', oauth: {},
  })
  assert.equal(connection.oauth.credentialKey, 'mcp-client/aios-watchdog-dynamic')
  assert.equal(connection.oauth.clientId, null)
  assert.equal(connection.oauth.scope, null)
  const entry = connectionToMcpEntry(connection)
  assert.deepEqual(entry.oauth, { credentialKey: 'mcp-client/aios-watchdog-dynamic' })
})

test('buildStoredConnection keeps OAuth input and ignores it for stdio', () => {
  const built = buildStoredConnection({
    name: 'oauth-build', transport: 'streamable-http', url: 'https://example.test/mcp',
    auth: 'oauth', oauth: { clientId: 'cid', scope: 'read', credentialKey: 'mcp-client/custom-key' },
  })
  assert.equal(built.auth, 'oauth')
  assert.equal(built.oauth.credentialKey, 'mcp-client/custom-key')
  assert.equal(built.oauth.clientId, 'cid')
  assert.equal(built.enabled, false, 'saving never enables by itself')
  const stdio = buildStoredConnection({ name: 'stdio-build', transport: 'stdio', command: 'node', args: ['server.js'], auth: 'oauth', tokenRef: 'IGNORED' })
  assert.equal(stdio.auth, 'none')
  assert.equal(stdio.tokenRef, null)
  assert.equal(stdio.oauth, null)
  assert.deepEqual(stdio.args, ['server.js'])
})

test('connection tool scope is validated and preserved for the container guard', () => {
  const connection = normalizeStoredConnection('scoped', {
    transport: 'streamable-http', url: 'https://example.test/mcp', allowedTools: ['mcp__scoped__read_*', 'mcp__scoped__list'],
  })
  assert.equal(connection.auth, 'none')
  assert.deepEqual(connection.allowedTools, ['mcp__scoped__read_*', 'mcp__scoped__list'])
  assert.equal(connectionToMcpEntry(connection).allowedTools, undefined, 'tool scope is enforced by the container guard, not passed to DSH')
  assert.throws(() => normalizeStoredConnection('bad', { transport: 'streamable-http', url: 'https://example.test/mcp', allowedTools: ['bad scope!'] }), /invalid tool pattern/)
  assert.throws(() => normalizeStoredConnection('bad', { transport: 'streamable-http', url: 'https://example.test/mcp', allowedTools: 'read' }), /array or null/)
})

test('OAuth and stored connection validation fails closed on bad shapes', () => {
  assert.throws(() => normalizeStoredConnection('bad', { transport: 'streamable-http', url: 'https://example.test/mcp', auth: 'oauth', oauth: { credentialKey: 'not-prefixed' } }), /mcp-client\//)
  assert.throws(() => normalizeStoredConnection('bad', { transport: 'stdio', command: 'node', auth: 'oauth' }), /only supported for streamable-http/)
  assert.throws(() => normalizeStoredConnection('bad', { transport: 'streamable-http', url: 'https://user:pass@example.test/mcp' }), /credentials in a Vault secret ref|username|password/i)
  assert.throws(() => validateConnectionDocument({ version: 2, revision: 0, connections: {} }), /unsupported connection document version/)
  const document = validateConnectionDocument({
    version: 1, revision: 2,
    connections: {
      cf: { name: 'cf', transport: 'streamable-http', url: 'https://mcp.cloudflare.com/mcp', auth: 'oauth', oauth: { credentialKey: 'mcp-client/aios-watchdog-cf' }, enabled: true, updatedAt: '2026-12-30T00:00:00.000Z' },
    },
  })
  assert.equal(document.connections.cf.auth, 'oauth')
  assert.equal(document.connections.cf.oauth.credentialKey, 'mcp-client/aios-watchdog-cf')
  assert.equal(document.revision, 2)
})
