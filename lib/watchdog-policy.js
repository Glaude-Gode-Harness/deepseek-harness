/**
 * Watchdog per-agent tool permissions.
 *
 * A small, dependency-free policy document evaluated at DSH tool dispatch by
 * the Host's `ctx.tools.guard` hook. The document is stored in the DSH storage
 * domain opened by the Host half; this module has no I/O.
 *
 * Semantics:
 *  - No rule for an agent and no default rule means allow all (unchanged DSH).
 *  - An exact agent (session id) rule replaces the default rule.
 *  - `allowlist`: a tool is allowed only when its name matches a tool pattern
 *    or the tool belongs to an MCP server matched by a connection pattern.
 *  - `blocklist`: a tool is denied when its name matches a tool pattern or it
 *    belongs to a matched MCP server; everything else is allowed.
 */

export const WATCHDOG_POLICY_VERSION = 1
export const WATCHDOG_DEFAULT_AGENT = 'default'
export const POLICY_DOMAIN_NAME = 'aios_watchdog_policy'

const PATTERN_GRAMMAR = /^[A-Za-z0-9_.*:/-]{1,128}$/
const AGENT_KEY_GRAMMAR = /^[A-Za-z0-9_.:-]{1,128}$/
const MAX_RULE_ITEMS = 200

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function initialPolicyDocument() {
  return { version: WATCHDOG_POLICY_VERSION, revision: 0, defaults: null, agents: {} }
}

export function policyPatternIsValid(pattern) {
  return typeof pattern === 'string' && PATTERN_GRAMMAR.test(pattern)
}

export function policyAgentKeyIsValid(key) {
  return typeof key === 'string' && key !== WATCHDOG_DEFAULT_AGENT && AGENT_KEY_GRAMMAR.test(key)
}

function uniquePatterns(value, field) {
  if (!Array.isArray(value)) throw new Error(field + ' must be an array')
  const out = []
  for (const entry of value) {
    if (!policyPatternIsValid(entry)) throw new Error(field + ' contains an invalid pattern')
    if (!out.includes(entry)) out.push(entry)
    if (out.length > MAX_RULE_ITEMS) throw new Error(field + ' has too many patterns')
  }
  return out
}

/** Normalize one policy rule coming from the owner UI. */
export function normalizePolicyRule(input, now = new Date().toISOString()) {
  if (!isPlainObject(input)) throw new Error('rule must be an object')
  const mode = input.mode === 'blocklist' ? 'blocklist' : input.mode === 'allowlist' ? 'allowlist' : null
  if (!mode) throw new Error('mode must be allowlist or blocklist')
  return {
    mode,
    tools: uniquePatterns(input.tools ?? [], 'tools'),
    connections: uniquePatterns(input.connections ?? [], 'connections'),
    updatedAt: typeof input.updatedAt === 'string' && input.updatedAt ? input.updatedAt : now,
  }
}

function normalizeRuleForRead(value, field) {
  if (value === null || value === undefined) return null
  try {
    return normalizePolicyRule(value)
  } catch (error) {
    throw new Error(field + ': ' + (error instanceof Error ? error.message : String(error)))
  }
}

/** Validate and copy a stored policy document. Throws on anything unexpected. */
export function validatePolicyDocument(raw) {
  if (!isPlainObject(raw)) throw new Error('policy document must be an object')
  if (raw.version !== WATCHDOG_POLICY_VERSION) throw new Error('unsupported policy version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('revision must be a non-negative integer')
  const defaults = normalizeRuleForRead(raw.defaults, 'defaults')
  const agents = {}
  if (raw.agents !== undefined && raw.agents !== null) {
    if (!isPlainObject(raw.agents)) throw new Error('agents must be an object')
    for (const [id, rule] of Object.entries(raw.agents)) {
      if (!policyAgentKeyIsValid(id)) throw new Error('invalid agent key')
      const normalized = normalizeRuleForRead(rule, 'agents.' + id)
      if (normalized) agents[id] = normalized
    }
  }
  return { version: WATCHDOG_POLICY_VERSION, revision: raw.revision, defaults, agents }
}

/** Convert a `*` glob into an anchored regular expression. Other regex syntax is literal. */
export function policyPatternMatches(pattern, value) {
  if (typeof pattern !== 'string' || typeof value !== 'string') return false
  if (pattern === value) return true
  if (!pattern.includes('*')) return false
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp('^' + escaped + '$').test(value)
}

/** MCP tool names are `mcp__<server>__<tool>`; other tools return null. */
export function mcpServerOfTool(name) {
  if (typeof name !== 'string' || !name.startsWith('mcp__')) return null
  const rest = name.slice(5)
  const split = rest.indexOf('__')
  if (split < 1) return null
  return rest.slice(0, split)
}

export function policyRuleForAgent(doc, agentId) {
  if (!doc) return null
  if (typeof agentId === 'string' && agentId && doc.agents && doc.agents[agentId]) return doc.agents[agentId]
  return doc.defaults || null
}

/**
 * Evaluate one tool execution. Returns `undefined` when allowed, or a
 * `ToolGuardDenial` shape `{ reason, info }` when denied.
 */
export function evaluateToolAccess(doc, execution) {
  let normalized = doc
  try { normalized = validatePolicyDocument(doc) } catch (error) { return undefined }
  let agentId = null
  try { agentId = execution && execution.agent && (execution.agent.id || (execution.agent.session && execution.agent.session.id)) || null } catch (error) { agentId = null }
  const rule = policyRuleForAgent(normalized, agentId)
  if (!rule) return undefined
  const name = execution && typeof execution.name === 'string' ? execution.name : ''
  if (!name) return undefined
  const server = mcpServerOfTool(name)
  const toolMatches = rule.tools.some((pattern) => policyPatternMatches(pattern, name))
  const connectionMatches = !!server && rule.connections.some((pattern) => policyPatternMatches(pattern, server))
  const matched = toolMatches || connectionMatches
  if (rule.mode === 'allowlist') {
    if (matched) return undefined
    return {
      reason: 'Watchdog policy: tool "' + name + '" is not allowed for this agent.',
      info: { name: 'WatchdogPermission', code: 'not_permitted', reason: 'allowlist' },
    }
  }
  if (!matched) return undefined
  return {
    reason: 'Watchdog policy: tool "' + name + '" is blocked for this agent.',
    info: { name: 'WatchdogPermission', code: 'blocked', reason: 'blocklist' },
  }
}

/** Apply a set/delete operation to a validated document and bump its revision. */
export function applyPolicyRuleChange(doc, change, now = new Date().toISOString()) {
  const next = validatePolicyDocument(doc)
  const agentId = change && change.agentId === WATCHDOG_DEFAULT_AGENT ? WATCHDOG_DEFAULT_AGENT : change && change.agentId
  if (agentId !== WATCHDOG_DEFAULT_AGENT && !policyAgentKeyIsValid(agentId)) throw new Error('invalid agent id')
  if (change.action === 'delete') {
    if (agentId === WATCHDOG_DEFAULT_AGENT) next.defaults = null
    else delete next.agents[agentId]
  } else if (change.action === 'set') {
    const rule = normalizePolicyRule(change.rule, now)
    if (agentId === WATCHDOG_DEFAULT_AGENT) next.defaults = rule
    else next.agents[agentId] = rule
  } else {
    throw new Error('action must be set or delete')
  }
  next.revision += 1
  return next
}
