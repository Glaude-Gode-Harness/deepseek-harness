/**
 * dsh-aios-artifact-inspector - host-only, read-only DeepSeek Harness plugin.
 *
 * Contract baseline: DeepSeek Harness 0.2.1-rc.5 (pinned). The shape follows the
 * pinned host-plugin contract (FlowGate cheatsheet sections 0, 2, 3, 4, 5):
 *
 *   - package.json: `main` / `exports["."]` point at this file; `dsh.manifestVersion` 1;
 *     `dsh.bundle.patch` points at ./cordis.patch.yml; `engines.dsh` includes 0.2.1-rc.5.
 *   - cordis.patch.yml: top-level array with one `insert` row (id `aios-artifact-inspector`).
 *   - this module: `export const name`, `export const inject = []`, `export function apply`.
 *   - optional capability: `ctx.inject(['commands'], scoped => ...)` registers the human
 *     command `/aios-artifacts` only when the `commands` service is available; the host
 *     stays healthy (apply never throws) when it is not.
 *   - cleanup: `ctx.effect(() => disposer, label)` when the scope exposes `effect`;
 *     otherwise the `commands.register` disposer is returned from the inject callback,
 *     which Cordis accepts as the effect body of a plugin startup.
 *
 * Behaviour: `/aios-artifacts` returns { kind: 'success', text } and summarizes the
 * local AIOS container artifact ledger (`aios.container-artifact/1` JSONL). It never
 * writes, never uses the network, and never throws out of the command handler.
 *
 * Node builtins only; no build step; no external runtime dependencies.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Cordis plugin name; must equal package.json `name`. */
export const name = 'dsh-aios-artifact-inspector'
/** No hard service dependencies: every capability is mounted optionally via ctx.inject. */
export const inject = []

/** Human command name (lowercase, no leading slash). */
export const COMMAND_NAME = 'aios-artifacts'
/** Ledger record schema written by this repo's lib/container-artifact.js (not a DSH contract). */
export const ARTIFACT_SCHEMA = 'aios.container-artifact/1'
/** Number of leading digest hex characters shown in the summary. */
export const DIGEST_PREFIX_LENGTH = 8
/** Compactness caps. */
export const MAX_LISTED_CONTAINERS = 20
export const MAX_MALFORMED_DETAILS = 3

const COMMAND_DESCRIPTION = 'Summarize the local AIOS container artifact ledger (read-only)'

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : ''
}

function describeError(error) {
  if (error && typeof error === 'object') {
    const code = nonEmptyString(error.code)
    const message = nonEmptyString(error.message)
    if (code !== '' && message !== '') return `${code}: ${message}`
    if (message !== '') return message
  }
  return String(error)
}

/**
 * Resolve the ledger path. Resolution order (documented in README):
 *   1. non-empty `config.artifactFile`
 *   2. non-empty `AIOS_CONTAINER_ARTIFACTS`
 *   3. `path.join(DSH_HOME || path.join(os.homedir(), '.dsh'), 'aios', 'container-artifacts.jsonl')`
 * The result is resolved to an absolute path against the current working directory.
 *
 * @param {Record<string, unknown>} [config]
 * @param {Record<string, string | undefined>} [env]
 * @param {string} [homedir]
 * @returns {string}
 */
export function resolveArtifactFile(config = {}, env = process.env, homedir = os.homedir()) {
  const configured = nonEmptyString(config && typeof config === 'object' ? config.artifactFile : undefined)
  if (configured !== '') return path.resolve(configured)
  const fromEnv = nonEmptyString(env && typeof env === 'object' ? env.AIOS_CONTAINER_ARTIFACTS : undefined)
  if (fromEnv !== '') return path.resolve(fromEnv)
  const dshHome = nonEmptyString(env && typeof env === 'object' ? env.DSH_HOME : undefined)
  const home = typeof homedir === 'string' && homedir.trim() !== '' ? homedir : os.homedir()
  const base = dshHome !== '' ? dshHome : path.join(home, '.dsh')
  return path.resolve(path.join(base, 'aios', 'container-artifacts.jsonl'))
}

/**
 * Parse JSONL ledger text. A line is malformed when it is not valid JSON, is not a JSON
 * object, or lacks a non-empty string `containerId` / a finite positive `revision`.
 * Malformed lines are reported (line number + reason) and skipped; valid lines are kept.
 *
 * @param {string} text
 * @returns {{ records: Array<Record<string, any>>, malformed: Array<{ line: number, reason: string }> }}
 */
export function parseLedgerText(text) {
  const records = []
  const malformed = []
  const clean = typeof text === 'string' && text.charCodeAt(0) === 0xfeff ? text.slice(1) : String(text ?? '')
  const lines = clean.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim() === '') continue
    let parsed
    try {
      parsed = JSON.parse(line)
    } catch {
      malformed.push({ line: index + 1, reason: 'invalid JSON' })
      continue
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      malformed.push({ line: index + 1, reason: 'not a JSON object' })
      continue
    }
    const containerId = nonEmptyString(parsed.containerId)
    if (containerId === '') {
      malformed.push({ line: index + 1, reason: 'missing containerId' })
      continue
    }
    const revision = parsed.revision === null || parsed.revision === undefined || parsed.revision === ''
      ? Number.NaN
      : Number(parsed.revision)
    if (!Number.isFinite(revision) || revision <= 0) {
      malformed.push({ line: index + 1, reason: 'missing or invalid revision' })
      continue
    }
    records.push({ ...parsed, containerId, revision })
  }
  return { records, malformed }
}

/**
 * Read the ledger file. Read-only: never creates, repairs, or rewrites the file.
 * Returns state 'ok' | 'missing' | 'unreadable' instead of throwing.
 *
 * @param {string} file
 */
export function readLedgerFile(file) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return { file, state: 'missing', error: null, records: [], malformed: [] }
    }
    return { file, state: 'unreadable', error: describeError(error), records: [], malformed: [] }
  }
  const { records, malformed } = parseLedgerText(text)
  return { file, state: 'ok', error: null, records, malformed }
}

/**
 * Latest revision per container: highest numeric `revision`; for equal revisions the
 * later line wins. Sorted by containerId for a stable, compact summary.
 *
 * @param {Array<Record<string, any>>} records
 */
export function latestRevisions(records) {
  const byContainer = new Map()
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== 'object') continue
    const current = byContainer.get(record.containerId)
    if (!current || record.revision >= current.revision) byContainer.set(record.containerId, record)
  }
  return [...byContainer.values()].sort((left, right) => String(left.containerId).localeCompare(String(right.containerId)))
}

/**
 * Project one revision record onto the fields shown in the summary. Missing fields
 * degrade to explicit placeholders instead of throwing.
 *
 * @param {Record<string, any>} record
 */
export function describeRevision(record) {
  const gate = record && record.gate && typeof record.gate === 'object' && !Array.isArray(record.gate) ? record.gate : {}
  const role = record && record.role && typeof record.role === 'object' && !Array.isArray(record.role) ? record.role : null
  const roleShape = (role && nonEmptyString(role.shape)) || (record && nonEmptyString(record.role)) || 'unknown'
  const roleConfidence = role ? nonEmptyString(role.confidence) : ''
  const digest = nonEmptyString(record && record.digest).toLowerCase()
  const digestPrefix = digest === '' ? 'n/a' : digest.slice(0, DIGEST_PREFIX_LENGTH)
  return {
    containerId: nonEmptyString(record && record.containerId) || 'unknown',
    revision: record && Number.isFinite(record.revision) ? record.revision : 0,
    stage: nonEmptyString(record && record.stage) || 'unknown',
    stageStatus: nonEmptyString(record && record.stageStatus) || 'unknown',
    gateId: nonEmptyString(gate.id) || 'none',
    gateStatus: nonEmptyString(gate.status) || 'unknown',
    roleShape,
    roleConfidence,
    digestPrefix,
  }
}

/**
 * Build the structured summary from a read-ledger result.
 *
 * @param {{ file: string, state?: string, error?: string | null, records?: Array<Record<string, any>>, malformed?: Array<{ line: number, reason: string }> }} ledger
 */
export function summarizeLedger(ledger) {
  const records = Array.isArray(ledger && ledger.records) ? ledger.records : []
  const malformed = Array.isArray(ledger && ledger.malformed) ? ledger.malformed : []
  const latest = latestRevisions(records)
  return {
    file: nonEmptyString(ledger && ledger.file) || '',
    state: nonEmptyString(ledger && ledger.state) || 'ok',
    error: nonEmptyString(ledger && ledger.error) || null,
    revisions: records.length,
    containers: latest.length,
    latest: latest.map(describeRevision),
    malformedCount: malformed.length,
    malformed: malformed.slice(0, MAX_MALFORMED_DETAILS),
  }
}

/**
 * Render the compact, human-readable summary text. ASCII only.
 *
 * @param {{ file: string, state?: string, error?: string | null, records?: Array<Record<string, any>>, malformed?: Array<{ line: number, reason: string }> }} ledger
 * @returns {string}
 */
export function formatSummary(ledger) {
  const summary = summarizeLedger(ledger)
  const header = `AIOS container artifacts (read-only): ${summary.file}`
  if (summary.state === 'missing') {
    return [
      header,
      'No container artifact ledger found at this path. Nothing to summarize; this command is read-only.',
      'Set config.artifactFile or AIOS_CONTAINER_ARTIFACTS to point at a JSONL ledger.',
    ].join('\n')
  }
  if (summary.state === 'unreadable') {
    return [header, `Could not read the container artifact ledger: ${summary.error || 'unknown read error'}.`].join('\n')
  }
  const lines = [header]
  if (summary.revisions === 0) {
    lines.push(`No container artifact revisions recorded (0 revision(s), 0 container(s)).`)
  } else {
    lines.push(`${summary.revisions} revision(s), ${summary.containers} container(s); latest revision per container:`)
    for (const revision of summary.latest.slice(0, MAX_LISTED_CONTAINERS)) {
      const role = revision.roleConfidence !== '' ? `${revision.roleShape} (${revision.roleConfidence})` : revision.roleShape
      lines.push(
        `- ${revision.containerId} r${revision.revision} | stage ${revision.stage}:${revision.stageStatus} | gate ${revision.gateId}:${revision.gateStatus} | role ${role} | digest ${revision.digestPrefix}`,
      )
    }
    if (summary.latest.length > MAX_LISTED_CONTAINERS) {
      lines.push(`- ... ${summary.latest.length - MAX_LISTED_CONTAINERS} more container(s) not listed`)
    }
  }
  if (summary.malformedCount > 0) {
    const details = summary.malformed.map((problem) => `line ${problem.line}: ${problem.reason}`).join('; ')
    const omitted = summary.malformedCount - summary.malformed.length
    lines.push(
      `Warning: skipped ${summary.malformedCount} malformed line(s) (${details}${omitted > 0 ? `; +${omitted} more` : ''}).`,
    )
  }
  return lines.join('\n')
}

/**
 * Summarize the local container artifact ledger. Always returns a success result and
 * never throws, even when the ledger is missing, unreadable, or malformed.
 *
 * @param {{ config?: Record<string, any>, env?: Record<string, string | undefined>, homedir?: string }} [options]
 * @returns {{ kind: 'success', text: string }}
 */
export function runArtifactSummary(options = {}) {
  try {
    const config = options.config && typeof options.config === 'object' && !Array.isArray(options.config) ? options.config : {}
    const env = options.env && typeof options.env === 'object' ? options.env : process.env || {}
    const homedir = typeof options.homedir === 'string' && options.homedir !== '' ? options.homedir : os.homedir()
    const file = resolveArtifactFile(config, env, homedir)
    return { kind: 'success', text: formatSummary(readLedgerFile(file)) }
  } catch (error) {
    return {
      kind: 'success',
      text: `AIOS container artifacts (read-only)\nCould not summarize the container artifact ledger: ${describeError(error)}.`,
    }
  }
}

/**
 * Command handler factory. Reads the ledger at invocation time; config is captured at
 * registration time.
 *
 * @param {Record<string, any>} [config]
 */
export function createCommandHandler(config = {}) {
  const safeConfig = config && typeof config === 'object' && !Array.isArray(config) ? config : {}
  return function aiosArtifactsCommand() {
    return runArtifactSummary({ config: safeConfig })
  }
}

function resolveCommands(host) {
  if (!host) return undefined
  try {
    const direct = host.commands
    if (direct && typeof direct.register === 'function') return direct
    if (typeof host.get === 'function') {
      const viaGet = host.get('commands')
      if (viaGet && typeof viaGet.register === 'function') return viaGet
    }
  } catch {
    /* service access may throw while the service is unavailable; treat as absent */
  }
  return undefined
}

/**
 * Register `/aios-artifacts` through the optional `commands` service.
 *
 * @param {any} ctx
 * @param {Record<string, any>} [config]
 */
export function apply(ctx, config = {}) {
  const safeConfig = config && typeof config === 'object' && !Array.isArray(config) ? config : {}

  const mount = (scoped) => {
    const host = scoped || ctx
    try {
      const commands = resolveCommands(host)
      if (!commands || typeof commands.register !== 'function') return undefined
      const dispose = commands.register({
        name: COMMAND_NAME,
        description: COMMAND_DESCRIPTION,
        handler: createCommandHandler(safeConfig),
      })
      if (typeof dispose !== 'function') return undefined
      if (typeof host.effect === 'function') {
        // Same cleanup shape as the pinned dsh-session-log-export plugin:
        // ctx.effect(() => ctx.commands.register(...), label).
        host.effect(() => dispose, `${name}: /${COMMAND_NAME}`)
        return undefined
      }
      // Cordis effect-body contract: a disposer returned from the inject callback is
      // collected and run when the callback's fiber unloads.
      return dispose
    } catch {
      // Optional capability only: registration failure degrades to "no command"
      // and must never make the host unhealthy.
      return undefined
    }
  }

  try {
    if (typeof ctx?.inject === 'function') {
      // `commands` is optional: the callback runs only when the service exists.
      ctx.inject(['commands'], mount)
    } else if (typeof resolveCommands(ctx)?.register === 'function') {
      // Defensive fallback for a minimal context without `inject`.
      mount(ctx)
    }
  } catch {
    /* never let optional command registration break host startup */
  }
}
