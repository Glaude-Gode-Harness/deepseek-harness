#!/usr/bin/env node
/**
 * Harness grounding gate (AI OS plugin distribution).
 *
 * Enforces sourced truth for the container / MCP-connection schemas against the
 * pinned DeepSeek Harness source (deepseek-ai/deepseek-harness, tag
 * dsh-v0.4.0-rc.1, commit a27af8b2726eccfcbdbffc1c79b5100248bb81bc). Every
 * field/object/array-items/map-items/$defs/conditional path of the three target
 * schemas must appear exactly once in
 * research/aios-plugin-distribution/container-dsh-grounding.json, classified as
 * `dsh-contract` (with a pinned DSH citation whose quote is present verbatim in
 * the pinned snapshot) or `aios-extension` (with a real AIOS source citation).
 *
 * Node builtins only; no network. Default mode is portable: the pinned snapshot
 * is the source of truth and no host DSH checkout is required. Optional strict
 * mode (`--source <dsh-source-root>`) re-checks git HEAD and every cited quote
 * against the checkout.
 *
 * Exit codes: 0 = pass, 1 = gate failure, 2 = CLI usage error.
 */
import { readFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, resolve, isAbsolute, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..')

export const GATE_ID = 'harness-grounding-gate'
export const GATE_SCHEMA_VERSION = '1.0'
export const PLAN_ID = 'aios-plugin-distribution'

export const PINNED_DSH = Object.freeze({
  repo: 'deepseek-ai/deepseek-harness',
  tag: 'dsh-v0.4.0-rc.1',
  version: '0.4.0-rc.1',
  commit: 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc',
})

export const SCHEMA_FILES = Object.freeze([
  Object.freeze({ schema: 'container-record', file: 'container-record.schema.json', path: 'spec/schemas/aios-plugin-distribution/container-record.schema.json' }),
  Object.freeze({ schema: 'containers-document', file: 'containers-document.schema.json', path: 'spec/schemas/aios-plugin-distribution/containers-document.schema.json' }),
  Object.freeze({ schema: 'connection-oauth', file: 'connection-oauth.schema.json', path: 'spec/schemas/aios-plugin-distribution/connection-oauth.schema.json' }),
])

export const MAP_REL = 'research/aios-plugin-distribution/container-dsh-grounding.json'
export const SNAPSHOT_REL = 'research/aios-plugin-distribution/pinned/dsh-0.4.0-rc.1-container-grounding.md'
export const PROVENANCE_REL = 'research/aios-plugin-distribution/provenance.json'
export const MANIFEST_REL = 'plans/aios-plugin-distribution.manifest.json'
export const PROVENANCE_SOURCE_ID = 'SRC-DSH-040'
export const GROUNDING_PROVENANCE_ID = 'CON-CONTAINER-DSH-GROUNDING'

export const CLASSIFICATIONS = Object.freeze(['dsh-contract', 'aios-extension'])
export const ALLOWED_KINDS = Object.freeze(['root', 'object', 'map', 'array', 'items', 'field', 'enum', 'reference', 'conditional'])

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

/** Normalize line endings and trailing whitespace so quotes compare across CRLF/LF checkouts. */
export function normalizeText(value) {
  const text = String(value == null ? '' : value).replace(/\r\n?/g, '\n')
  return text.split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '')
}

/** Split normalized text into lines (no trailing empty line). */
export function textLines(value) {
  return normalizeText(value).split('\n')
}

/** Return lines [start, end] (1-based, inclusive) from text. */
export function sliceLines(value, start, end) {
  return textLines(value).slice(start - 1, end).join('\n')
}

/** Repo-relative POSIX path with no absolute prefix, drive letter, backslash or `..` segment. */
export function isRepoRelativePath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 400) return false
  if (value.includes('\\') || value.includes('\0')) return false
  if (isAbsolute(value) || /^[A-Za-z]:/.test(value) || value.startsWith('/') || value.startsWith('~')) return false
  if (value.includes('://')) return false
  const segments = value.split('/')
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) return false
  return /^[A-Za-z0-9._/@+-]+$/.test(value)
}

/** Resolve a repo-relative path under root; null when it escapes root. */
function underRoot(root, relPath) {
  const full = resolve(root, relPath)
  const rel = relative(root, full)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
  return full
}

function readTextIfFile(fullPath) {
  try {
    if (!fullPath || !existsSync(fullPath) || !statSync(fullPath).isFile()) return null
    return readFileSync(fullPath, 'utf8')
  } catch (error) {
    return null
  }
}

/** True when text carries a Windows drive path or UNC prefix (absolute host path). */
export function containsHostPath(text) {
  const value = String(text == null ? '' : text)
  if (/(^|[\s`"'([{=,:;])[A-Za-z]:[\\/]/m.test(value)) return true
  if (/(^|[\s`"'([{=,:;])\\\\[A-Za-z0-9._-]+\\/.test(value)) return true
  return false
}

// ---------------------------------------------------------------------------
// Schema path enumeration
// ---------------------------------------------------------------------------

function unionBranches(node) {
  const branches = []
  if (Array.isArray(node.anyOf)) branches.push(...node.anyOf)
  if (Array.isArray(node.oneOf)) branches.push(...node.oneOf)
  return branches.filter((branch) => branch && typeof branch === 'object' && branch.type !== 'null')
}

function effectiveNode(node) {
  const branches = unionBranches(node)
  if (Array.isArray(node.anyOf) && node.anyOf.some((branch) => branch && branch.type === 'null') && branches.length === 1) return branches[0]
  return node
}

function kindOf(node) {
  if (!node || typeof node !== 'object') return 'field'
  const eff = effectiveNode(node)
  if (eff.enum !== undefined || eff.const !== undefined) return 'enum'
  if (eff.type === 'array') return 'array'
  if (eff.properties && typeof eff.properties === 'object' && Object.keys(eff.properties).length > 0) return 'object'
  if (eff.type === 'object' && eff.additionalProperties && typeof eff.additionalProperties === 'object') return 'map'
  if (eff.$ref) return 'reference'
  if (eff.type === 'object') return 'object'
  if (unionBranches(eff).some((branch) => branch.$ref)) return 'reference'
  return 'field'
}

function walkSchema(node, path, out, options) {
  if (!node || typeof node !== 'object') return

  // `allOf` / `if`-`then`-`else` blocks are conditional constraints. They
  // constrain fields already declared on the parent path; they are enumerated
  // once as conditional paths and are not expanded into duplicate field paths.
  if (Array.isArray(node.allOf)) {
    node.allOf.forEach((member, index) => {
      const conditionalPath = path + '/allOf/' + index
      out.push({ path: conditionalPath, kind: 'conditional' })
      walkSchema(member, conditionalPath, out, { insideAllOf: true })
    })
  }
  if (node.if && !options.insideAllOf) {
    out.push({ path: path + '/if-then-else', kind: 'conditional' })
  }

  // Nullable unions (`anyOf: [null, T]`) are transparent: the logical path is
  // the field itself and its nested properties/items live on that path.
  const nodes = [node]
  if (Array.isArray(node.anyOf)) for (const branch of node.anyOf) if (branch && typeof branch === 'object' && branch.type !== 'null') nodes.push(branch)
  if (Array.isArray(node.oneOf)) for (const branch of node.oneOf) if (branch && typeof branch === 'object' && branch.type !== 'null') nodes.push(branch)

  const seen = new Set()
  const add = (childPath, kind) => {
    if (seen.has(childPath)) return false
    seen.add(childPath)
    out.push({ path: childPath, kind })
    return true
  }

  for (const current of nodes) {
    if (current.properties && typeof current.properties === 'object') {
      for (const [name, sub] of Object.entries(current.properties)) {
        const childPath = path + '/properties/' + name
        if (add(childPath, kindOf(sub))) walkSchema(sub, childPath, out, {})
      }
    }
    if (current.items && typeof current.items === 'object') {
      const childPath = path + '/items'
      if (add(childPath, kindOf(current.items))) walkSchema(current.items, childPath, out, {})
    }
    if (current.additionalProperties && typeof current.additionalProperties === 'object') {
      const childPath = path + '/additionalProperties'
      if (add(childPath, kindOf(current.additionalProperties))) walkSchema(current.additionalProperties, childPath, out, {})
    }
  }

  if (node.$defs && typeof node.$defs === 'object') {
    for (const [name, sub] of Object.entries(node.$defs)) {
      const childPath = path + '/$defs/' + name
      if (add(childPath, kindOf(sub))) walkSchema(sub, childPath, out, {})
    }
  }
}

/**
 * Enumerate every logical field/object/array-items/map-items/$defs/conditional
 * path of one schema file. Returns [{path, kind}] in document order.
 */
export function enumerateSchemaPaths(schema, file) {
  const out = [{ path: file + '#', kind: 'object' }]
  walkSchema(schema, file + '#', out, {})
  return out
}

// ---------------------------------------------------------------------------
// Pinned snapshot parser
// ---------------------------------------------------------------------------

/**
 * Parse the portable pinned evidence snapshot. Excerpt headings have the exact
 * shape `### E01 `packages/.../file.ts:14-20`` followed by metadata lines and one
 * fenced block holding the verbatim source excerpt.
 */
export function parsePinnedSnapshot(text) {
  const lines = normalizeText(text).split('\n')
  const pin = {}
  for (const line of lines) {
    const match = line.match(/^- (Repo|Tag|Version|Commit|Retrieved|Snapshot):\s*(.+)$/)
    if (match) pin[match[1].toLowerCase()] = match[2].trim().replace(/^`|`$/g, '')
  }
  const excerpts = []
  let index = 0
  while (index < lines.length) {
    const heading = lines[index].match(/^###\s+(E\d+)\s+`([^`]+):(\d+)-(\d+)`\s*$/)
    if (!heading) { index++; continue }
    const id = heading[1]
    const path = heading[2]
    const start = Number(heading[3])
    const end = Number(heading[4])
    let pkg = null
    let symbol = null
    let note = null
    index++
    while (index < lines.length && !/^(`{3,})/.test(lines[index])) {
      const meta = lines[index].match(/^- (package|symbol|note):\s*(.+)$/)
      if (meta) {
        const value = meta[2].trim().replace(/^`|`$/g, '')
        if (meta[1] === 'package') pkg = value
        else if (meta[1] === 'symbol') symbol = value
        else note = value
      }
      index++
    }
    if (index >= lines.length) break
    const fence = lines[index].match(/^(`{3,})/)[1]
    index++
    const body = []
    while (index < lines.length && lines[index].trimEnd() !== fence) {
      body.push(lines[index])
      index++
    }
    index++
    excerpts.push({ id, path, start, end, package: pkg, symbol, note, text: body.join('\n') })
  }
  return { pin, excerpts }
}

// ---------------------------------------------------------------------------
// Gate
// ---------------------------------------------------------------------------

function rangeOfLocator(locator) {
  const match = String(locator).match(/:(\d+)(?:-(\d+))?$/)
  if (!match) return null
  const start = Number(match[1])
  const end = match[2] === undefined ? start : Number(match[2])
  return { start, end }
}

function findDeclaredDshPins(node, out, seen) {
  if (!node || typeof node !== 'object') return
  if (seen.has(node)) return
  seen.add(node)
  if (Array.isArray(node)) {
    for (const item of node) findDeclaredDshPins(item, out, seen)
    return
  }
  for (const [key, value] of Object.entries(node)) {
    if (/^(pinnedDsh|dshPin|dshSourcePin)$/i.test(key) && value && typeof value === 'object' && !Array.isArray(value)
      && (typeof value.commit === 'string' || typeof value.version === 'string')) {
      out.push({ key, commit: typeof value.commit === 'string' ? value.commit : null, version: typeof value.version === 'string' ? value.version : null })
    } else {
      findDeclaredDshPins(value, out, seen)
    }
  }
}

function readJson(root, relPath) {
  const full = underRoot(root, relPath)
  const text = readTextIfFile(full)
  if (text === null) return { ok: false, error: 'file is missing or unreadable', value: null, text: null }
  try {
    return { ok: true, error: null, value: JSON.parse(text), text }
  } catch (error) {
    return { ok: false, error: 'invalid JSON: ' + (error instanceof Error ? error.message : String(error)), value: null, text }
  }
}

/**
 * Run the gate. Pure with respect to its inputs (reads files under `root` and,
 * in strict mode, under `source`; never writes).
 *
 * @param {object} [options]
 * @param {string} [options.root] workspace root (defaults to the repo containing this script)
 * @param {string} [options.source] pinned DSH checkout root; enables strict verification
 * @param {string} [options.expectedCommit] expected commit (tests only; CLI uses PINNED_DSH.commit)
 * @param {string} [options.expectedVersion] expected version (tests only)
 * @returns {object} report
 */
export function runGate(options = {}) {
  const root = resolve(String(options.root || DEFAULT_ROOT))
  const source = options.source ? resolve(String(options.source)) : null
  const expectedCommit = String(options.expectedCommit || PINNED_DSH.commit)
  const expectedVersion = String(options.expectedVersion || PINNED_DSH.version)

  const failures = []
  const notes = []
  const checks = []
  const fail = (message) => { failures.push(message) }
  const check = (id, ok, message) => {
    checks.push({ id, ok: Boolean(ok), message })
    if (!ok) fail(message)
  }

  const report = {
    gate: GATE_ID,
    schemaVersion: GATE_SCHEMA_VERSION,
    pass: false,
    planId: PLAN_ID,
    pinnedDsh: { ...PINNED_DSH },
    expected: { commit: expectedCommit, version: expectedVersion },
    mode: { portable: source === null, strictSource: source !== null, sourceVerified: false, root: '<workspace-root>', source: source ? '<dsh-source-root>' : null },
    counts: { schemaPaths: 0, entries: 0, dshContract: 0, aiosExtension: 0, components: 0, runtimeBindings: 0, snapshotExcerpts: 0 },
    checks,
    failures,
    notes,
  }

  // 1. Map -----------------------------------------------------------------
  const mapRead = readJson(root, MAP_REL)
  if (!mapRead.ok || !mapRead.value || typeof mapRead.value !== 'object' || Array.isArray(mapRead.value)) {
    fail(`${MAP_REL}: ${mapRead.error || 'grounding map must be a JSON object'}`)
    return { ...report, pass: false }
  }
  const map = mapRead.value
  const mapText = mapRead.text || ''

  // 2. Pinned DSH declaration ---------------------------------------------
  const pin = map.pinnedDsh && typeof map.pinnedDsh === 'object' && !Array.isArray(map.pinnedDsh) ? map.pinnedDsh : null
  if (!pin) {
    fail(`${MAP_REL}: pinnedDsh is missing`)
  } else {
    check('pin.commit', pin.commit === expectedCommit, `pinnedDsh.commit must equal ${expectedCommit}; got ${JSON.stringify(pin.commit)}`)
    check('pin.version', pin.version === expectedVersion, `pinnedDsh.version must equal ${expectedVersion}; got ${JSON.stringify(pin.version)}`)
    check('pin.tag', pin.tag === PINNED_DSH.tag, `pinnedDsh.tag must equal ${PINNED_DSH.tag}; got ${JSON.stringify(pin.tag)}`)
    check('pin.repo', pin.repo === PINNED_DSH.repo, `pinnedDsh.repo must equal ${PINNED_DSH.repo}; got ${JSON.stringify(pin.repo)}`)
    check('pin.snapshot', pin.sourceSnapshot === SNAPSHOT_REL, `pinnedDsh.sourceSnapshot must equal ${SNAPSHOT_REL}; got ${JSON.stringify(pin.sourceSnapshot)}`)
  }
  check('map.planId', map.planId === PLAN_ID, `map.planId must equal ${PLAN_ID}; got ${JSON.stringify(map.planId)}`)
  check('map.schemaVersion', typeof map.schemaVersion === 'string' && map.schemaVersion.length > 0, 'map.schemaVersion must be a non-empty string')
  check('map.hygiene', !containsHostPath(mapText), 'grounding map must not contain absolute host paths (use repo-relative paths and <dsh-source-root>)')

  // 3. Schemas + enumeration ----------------------------------------------
  const expectedPaths = []
  const expectedByPath = new Map()
  let schemasOk = true
  for (const spec of SCHEMA_FILES) {
    const read = readJson(root, spec.path)
    if (!read.ok || !read.value || typeof read.value !== 'object') {
      schemasOk = false
      fail(`${spec.path}: ${read.error || 'schema must be a JSON object'}`)
      continue
    }
    for (const item of enumerateSchemaPaths(read.value, spec.file)) {
      item.schema = spec.schema
      item.file = spec.file
      if (expectedByPath.has(item.path)) {
        fail(`internal: duplicate enumerated path ${item.path}`)
        continue
      }
      expectedByPath.set(item.path, item)
      expectedPaths.push(item)
    }
  }
  report.counts.schemaPaths = expectedPaths.length
  check('schemas.readable', schemasOk, 'the three target schemas must be readable JSON Schema documents')

  const declaredSchemas = Array.isArray(map.schemas) ? map.schemas : []
  for (const spec of SCHEMA_FILES) {
    const found = declaredSchemas.find((entry) => entry && entry.schema === spec.schema && entry.file === spec.file)
    check(`schemas.declared.${spec.schema}`, Boolean(found), `map.schemas must declare {schema:${JSON.stringify(spec.schema)}, file:${JSON.stringify(spec.file)}}`)
  }

  // 4. Pinned snapshot -----------------------------------------------------
  const snapshotText = readTextIfFile(underRoot(root, SNAPSHOT_REL))
  let snapshot = { pin: {}, excerpts: [] }
  if (snapshotText === null) {
    fail(`${SNAPSHOT_REL}: pinned snapshot is missing`)
  } else {
    snapshot = parsePinnedSnapshot(snapshotText)
    check('snapshot.pin.repo', snapshot.pin.repo === PINNED_DSH.repo, `snapshot Repo header must equal ${PINNED_DSH.repo}; got ${JSON.stringify(snapshot.pin.repo)}`)
    check('snapshot.pin.tag', snapshot.pin.tag === PINNED_DSH.tag, `snapshot Tag header must equal ${PINNED_DSH.tag}; got ${JSON.stringify(snapshot.pin.tag)}`)
    check('snapshot.pin.version', snapshot.pin.version === expectedVersion, `snapshot Version header must equal ${expectedVersion}; got ${JSON.stringify(snapshot.pin.version)}`)
    check('snapshot.pin.commit', snapshot.pin.commit === expectedCommit, `snapshot Commit header must equal ${expectedCommit}; got ${JSON.stringify(snapshot.pin.commit)}`)
    check('snapshot.hygiene', !containsHostPath(snapshotText), 'pinned snapshot must not contain absolute host paths (use <dsh-source-root> and package-relative paths)')
    const allowedRepoPath = new Set(SCHEMA_FILES.map((spec) => spec.path))
    void allowedRepoPath
  }
  const excerptsById = new Map()
  for (const excerpt of snapshot.excerpts) {
    if (excerptsById.has(excerpt.id)) fail(`snapshot: duplicate excerpt id ${excerpt.id}`)
    excerptsById.set(excerpt.id, excerpt)
    if (!isRepoRelativePath(excerpt.path)) fail(`snapshot ${excerpt.id}: path must be repo-relative; got ${JSON.stringify(excerpt.path)}`)
    if (!Number.isInteger(excerpt.start) || !Number.isInteger(excerpt.end) || excerpt.start < 1 || excerpt.end < excerpt.start) fail(`snapshot ${excerpt.id}: invalid line range ${excerpt.start}-${excerpt.end}`)
    if (!excerpt.package) fail(`snapshot ${excerpt.id}: missing package metadata`)
    if (!excerpt.symbol) fail(`snapshot ${excerpt.id}: missing symbol metadata`)
    if (!excerpt.text || excerpt.text.trim().length === 0) fail(`snapshot ${excerpt.id}: empty excerpt body`)
  }
  report.counts.snapshotExcerpts = snapshot.excerpts.length
  check('snapshot.excerpts', snapshot.excerpts.length > 0, 'pinned snapshot must contain excerpt blocks')
  check('snapshot.ids', excerptsById.size === snapshot.excerpts.length, 'pinned snapshot excerpt ids must be unique')

  // 5. Components -----------------------------------------------------------
  const components = Array.isArray(map.components) ? map.components : []
  const componentsByName = new Map()
  let componentsValid = true
  for (const component of components) {
    if (!component || typeof component !== 'object' || Array.isArray(component)) { componentsValid = false; fail('map.components entries must be objects'); continue }
    const id = typeof component.id === 'string' ? component.id : ''
    const name = typeof component.name === 'string' ? component.name : ''
    if (!id || !name) { componentsValid = false; fail('map.components entries need non-empty id and name'); continue }
    if (componentsByName.has(name)) { componentsValid = false; fail(`map.components: duplicate component name ${JSON.stringify(name)}`); continue }
    componentsByName.set(name, component)
    if (component.sourceRef !== PROVENANCE_SOURCE_ID) fail(`map.components ${id}: sourceRef must be ${PROVENANCE_SOURCE_ID}`)
    if (!Array.isArray(component.packages) || component.packages.length === 0 || component.packages.some((pkg) => typeof pkg !== 'string' || !pkg)) fail(`map.components ${id}: packages must be a non-empty string array`)
    if (!Array.isArray(component.excerpts) || component.excerpts.length === 0) fail(`map.components ${id}: excerpts must be a non-empty array`)
    else for (const excerptId of component.excerpts) if (!excerptsById.has(excerptId)) fail(`map.components ${id}: references unknown snapshot excerpt ${JSON.stringify(excerptId)}`)
  }
  report.counts.components = components.length
  check('components.valid', componentsValid, 'map.components must be structurally valid')

  // 6. Provenance -----------------------------------------------------------
  const provenanceRead = readJson(root, PROVENANCE_REL)
  const provenance = provenanceRead.ok && provenanceRead.value && typeof provenanceRead.value === 'object' ? provenanceRead.value : null
  const provenanceEntriesById = new Map()
  if (!provenance) {
    fail(`${PROVENANCE_REL}: ${provenanceRead.error || 'provenance must be a JSON object'}`)
  } else {
    const sources = Array.isArray(provenance.sources) ? provenance.sources : []
    const source = sources.find((entry) => entry && entry.id === PROVENANCE_SOURCE_ID)
    if (!source) {
      fail(`${PROVENANCE_REL}: provenance source ${PROVENANCE_SOURCE_ID} is missing`)
    } else {
      check('provenance.source.type', source.type === 'source-repo', `provenance ${PROVENANCE_SOURCE_ID}.type must be "source-repo" (plan-gate source type vocabulary; the pin is carried by repo/commit/tag/version); got ${JSON.stringify(source.type)}`)
      check('provenance.source.commit', source.commit === expectedCommit, `provenance ${PROVENANCE_SOURCE_ID}.commit must equal ${expectedCommit}; got ${JSON.stringify(source.commit)}`)
      check('provenance.source.version', source.version === expectedVersion, `provenance ${PROVENANCE_SOURCE_ID}.version must equal ${expectedVersion}; got ${JSON.stringify(source.version)}`)
      check('provenance.source.tag', source.tag === PINNED_DSH.tag, `provenance ${PROVENANCE_SOURCE_ID}.tag must equal ${PINNED_DSH.tag}; got ${JSON.stringify(source.tag)}`)
      check('provenance.source.repo', source.repo === PINNED_DSH.repo, `provenance ${PROVENANCE_SOURCE_ID}.repo must equal ${PINNED_DSH.repo}; got ${JSON.stringify(source.repo)}`)
      check('provenance.source.path', source.path === SNAPSHOT_REL, `provenance ${PROVENANCE_SOURCE_ID}.path must equal ${SNAPSHOT_REL}; got ${JSON.stringify(source.path)}`)
    }
    const entries = Array.isArray(provenance.entries) ? provenance.entries : []
    for (const entry of entries) if (entry && typeof entry.id === 'string') provenanceEntriesById.set(entry.id, entry)
    for (const component of components) {
      if (!component || typeof component.provenanceId !== 'string') continue
      const entry = provenanceEntriesById.get(component.provenanceId)
      if (!entry) { fail(`provenance entry ${JSON.stringify(component.provenanceId)} (component ${component.id}) is missing`); continue }
      check(`provenance.${component.provenanceId}.status`, entry.status === 'VERIFIED', `provenance ${component.provenanceId}.status must be VERIFIED`)
      check(`provenance.${component.provenanceId}.sourceRef`, entry.sourceRef === PROVENANCE_SOURCE_ID, `provenance ${component.provenanceId}.sourceRef must be ${PROVENANCE_SOURCE_ID}`)
    }
    const grounding = provenanceEntriesById.get(GROUNDING_PROVENANCE_ID)
    if (!grounding) {
      fail(`provenance entry ${GROUNDING_PROVENANCE_ID} is missing`)
    } else {
      check('provenance.grounding.status', grounding.status === 'VERIFIED', `provenance ${GROUNDING_PROVENANCE_ID}.status must be VERIFIED`)
      check('provenance.grounding.evidence', typeof grounding.evidenceRef === 'string' && readTextIfFile(underRoot(root, grounding.evidenceRef)) !== null, `provenance ${GROUNDING_PROVENANCE_ID}.evidenceRef must name an existing repo file`)
    }
  }

  // 7. DSH citation validation ---------------------------------------------
  const sourceExcerpts = new Map()
  const checkDshCitation = (citation, where) => {
    const local = []
    const bad = (message) => { local.push(message); fail(`${where}: ${message}`) }
    if (!citation || typeof citation !== 'object' || Array.isArray(citation)) { bad('dsh citation must be an object'); return }
    if (citation.pin !== expectedCommit) bad(`dsh.pin must equal ${expectedCommit}; got ${JSON.stringify(citation.pin)}`)
    if (!isRepoRelativePath(citation.path)) bad(`dsh.path must be a package-relative repo path with no host prefix or ".."; got ${JSON.stringify(citation.path)}`)
    else if (containsHostPath(citation.path)) bad('dsh.path must not be an absolute host path')
    if (!Array.isArray(citation.lines) || citation.lines.length !== 2 || !Number.isInteger(citation.lines[0]) || !Number.isInteger(citation.lines[1])
      || citation.lines[0] < 1 || citation.lines[1] < citation.lines[0]) bad(`dsh.lines must be [start, end] positive integers; got ${JSON.stringify(citation.lines)}`)
    if (typeof citation.quote !== 'string' || normalizeText(citation.quote).trim().length < 8) bad('dsh.quote must be a non-empty verbatim quote of at least 8 characters')
    if (typeof citation.symbol !== 'string' || citation.symbol.trim().length === 0) bad('dsh.symbol must be a non-empty string')
    if (typeof citation.component !== 'string' || citation.component.trim().length === 0) bad('dsh.component must be a non-empty string')
    if (typeof citation.package !== 'string' || citation.package.trim().length === 0) bad('dsh.package must be a non-empty string')
    if (local.length > 0) return
    const component = componentsByName.get(citation.component)
    if (componentsByName.size > 0) {
      if (!component) bad(`dsh.component ${JSON.stringify(citation.component)} is not declared in map.components`)
      else if (Array.isArray(component.packages) && !component.packages.includes(citation.package)) bad(`dsh.package ${JSON.stringify(citation.package)} is not declared for component ${JSON.stringify(citation.component)}`)
    }
    const [start, end] = citation.lines
    const quote = normalizeText(citation.quote)

    // Portable snapshot check: an excerpt for the same path must cover the cited
    // line range, and the quote must occur verbatim inside that cited slice.
    const candidates = snapshot.excerpts.filter((excerpt) => excerpt.path === citation.path && excerpt.start <= start && excerpt.end >= end)
    if (candidates.length === 0) {
      bad(`no pinned snapshot excerpt covers ${citation.path}:${start}-${end}`)
    } else {
      let found = false
      let packageMatched = false
      for (const excerpt of candidates) {
        if (excerpt.package !== citation.package) continue
        packageMatched = true
        const bodyLines = normalizeText(excerpt.text).split('\n')
        const slice = bodyLines.slice(start - excerpt.start, end - excerpt.start + 1).join('\n')
        if (slice.includes(quote)) { found = true; break }
      }
      if (!packageMatched) bad(`dsh.package ${JSON.stringify(citation.package)} does not match the snapshot excerpt package for ${citation.path}`)
      if (!found) bad(`dsh.quote is not present verbatim in the pinned snapshot excerpt for ${citation.path}:${start}-${end}`)
    }

    // Strict source check.
    if (source) {
      const full = underRoot(source, citation.path)
      if (!full) { bad(`dsh.path escapes the --source root: ${citation.path}`); return }
      if (!sourceExcerpts.has(citation.path)) {
        const text = readTextIfFile(full)
        sourceExcerpts.set(citation.path, text === null ? null : normalizeText(text))
      }
      const text = sourceExcerpts.get(citation.path)
      if (text === null) { bad(`source file is missing under --source: ${citation.path}`); return }
      const lines = text.split('\n')
      if (end > lines.length) { bad(`dsh.lines end ${end} is beyond source file length ${lines.length} for ${citation.path}`); return }
      const slice = lines.slice(start - 1, end).join('\n')
      if (!slice.includes(quote)) bad(`dsh.quote is not present verbatim in source ${citation.path}:${start}-${end}`)
    }
  }

  // 8. AIOS citation validation --------------------------------------------
  const aiosFileCache = new Map()
  const checkAiosCitation = (citation, where) => {
    const bad = (message) => fail(`${where}: ${message}`)
    if (!citation || typeof citation !== 'object' || Array.isArray(citation)) { bad('aios citation must be an object'); return }
    if (!isRepoRelativePath(citation.source)) { bad(`aios.source must be a repo-relative path; got ${JSON.stringify(citation.source)}`); return }
    if (typeof citation.symbol !== 'string' || citation.symbol.trim().length === 0) { bad('aios.symbol must be a non-empty string'); return }
    if (typeof citation.locator !== 'string' || citation.locator.trim().length === 0) { bad('aios.locator must be a non-empty string'); return }
    const locatorSource = citation.locator.split('#')[0].replace(/:\d+(?:-\d+)?$/, '')
    if (locatorSource !== citation.source) { bad(`aios.locator must reference aios.source ${JSON.stringify(citation.source)}; got ${JSON.stringify(citation.locator)}`); return }
    const full = underRoot(root, citation.source)
    if (!aiosFileCache.has(citation.source)) aiosFileCache.set(citation.source, readTextIfFile(full))
    const text = aiosFileCache.get(citation.source)
    if (text === null) { bad(`aios.source file does not exist: ${citation.source}`); return }
    const hasQuote = typeof citation.quote === 'string' && normalizeText(citation.quote).trim().length > 0
    if (!hasQuote) {
      // Quote may be omitted only when the locator is a heading reference that exists in the file.
      const heading = citation.locator.includes('#') ? citation.locator.split('#').slice(1).join('#').trim() : ''
      const normalizedFile = normalizeText(text)
      const headingFound = heading.length > 0 && normalizedFile.split('\n').some((line) => line.replace(/^#+\s*/, '').trim() === heading)
      if (!headingFound) bad('aios.quote is required unless aios.locator is a heading reference present in the file')
      return
    }
    if (normalizeText(citation.quote).trim().length < 4) { bad('aios.quote is too short to be evidence'); return }
    const normalizedText = normalizeText(text)
    const range = rangeOfLocator(citation.locator)
    if (range) {
      const lines = normalizedText.split('\n')
      if (range.start < 1 || range.end < range.start || range.end > lines.length) { bad(`aios.locator line range ${range.start}-${range.end} is outside ${citation.source} (${lines.length} lines)`); return }
      const slice = lines.slice(range.start - 1, range.end).join('\n')
      if (!slice.includes(normalizeText(citation.quote))) bad(`aios.quote is not present verbatim in ${citation.source}:${range.start}-${range.end}`)
    } else if (!normalizedText.includes(normalizeText(citation.quote))) {
      bad(`aios.quote is not present verbatim in ${citation.source}`)
    }
  }

  // 9. Entries --------------------------------------------------------------
  const entries = Array.isArray(map.entries) ? map.entries : null
  if (!entries) {
    fail(`${MAP_REL}: entries must be an array`)
    return { ...report, pass: false }
  }
  const seenPaths = new Map()
  let dshContractCount = 0
  let aiosExtensionCount = 0
  const validatedCitations = []
  for (const [index, entry] of entries.entries()) {
    const where = `entry[${index}]${entry && typeof entry.path === 'string' ? ' ' + entry.path : ''}`
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { fail(`${where}: entry must be an object`); continue }
    const path = entry.path
    if (typeof path !== 'string' || path.length === 0) { fail(`${where}: path must be a non-empty string`); continue }
    if (seenPaths.has(path)) fail(`duplicate map entry for path ${path} (first at entry[${seenPaths.get(path)}])`)
    else seenPaths.set(path, index)
    const expected = expectedByPath.get(path)
    if (!expected) { fail(`${where}: path does not exist in the three target schemas`); continue }
    if (entry.schema !== expected.schema) fail(`${where}: schema must be ${JSON.stringify(expected.schema)}; got ${JSON.stringify(entry.schema)}`)
    if (entry.kind !== expected.kind) fail(`${where}: kind must be ${JSON.stringify(expected.kind)} for this schema shape; got ${JSON.stringify(entry.kind)}`)
    if (typeof entry.parameter !== 'string' || entry.parameter.trim().length === 0) fail(`${where}: parameter must be a non-empty string`)
    if (typeof entry.component !== 'string' || entry.component.trim().length === 0) fail(`${where}: component must be a non-empty string`)
    if (typeof entry.rationale !== 'string' || entry.rationale.trim().length < 10) fail(`${where}: rationale must explain the grounding decision`)
    if (!CLASSIFICATIONS.includes(entry.classification)) {
      fail(`${where}: classification must be one of ${CLASSIFICATIONS.join('|')}; got ${JSON.stringify(entry.classification)}`)
      continue
    }
    const isDshContract = entry.classification === 'dsh-contract'
    if (isDshContract) {
      dshContractCount++
      if (!entry.dsh) fail(`${where}: dsh-contract entry requires a pinned dsh citation`)
      if (entry.aios !== undefined) checkAiosCitation(entry.aios, `${where} aios`)
    } else {
      aiosExtensionCount++
      if (!entry.aios) fail(`${where}: aios-extension entry requires an aios source citation`)
      else checkAiosCitation(entry.aios, `${where} aios`)
    }
    if (entry.dsh !== undefined) { checkDshCitation(entry.dsh, `${where} dsh`); validatedCitations.push(entry.dsh) }
    if (entry.dshContext !== undefined) {
      if (!Array.isArray(entry.dshContext)) fail(`${where}: dshContext must be an array of dsh citations`)
      else for (const [contextIndex, contextCitation] of entry.dshContext.entries()) {
        checkDshCitation(contextCitation, `${where} dshContext[${contextIndex}]`)
        validatedCitations.push(contextCitation)
      }
    }
  }

  const uncovered = expectedPaths.filter((item) => !seenPaths.has(item.path)).map((item) => item.path)
  for (const path of uncovered) fail(`uncovered schema path: ${path}`)
  const unknown = [...seenPaths.keys()].filter((path) => !expectedByPath.has(path))
  for (const path of unknown) fail(`map references a non-existent schema path: ${path}`)

  report.counts.entries = entries.length
  report.counts.dshContract = dshContractCount
  report.counts.aiosExtension = aiosExtensionCount
  check('coverage.complete', uncovered.length === 0, `all ${expectedPaths.length} enumerated schema paths must be covered exactly once`)
  check('coverage.no-unknown', unknown.length === 0, 'the map must not reference non-existent schema paths')
  check('coverage.unique', seenPaths.size === entries.length, 'each schema path must appear exactly once')
  check('classification.counts', dshContractCount + aiosExtensionCount === entries.length, 'every entry must be classified dsh-contract or aios-extension')
  if (map.coverage && typeof map.coverage === 'object') {
    check('coverage.declared.total', map.coverage.total === expectedPaths.length, `map.coverage.total must equal ${expectedPaths.length}; got ${JSON.stringify(map.coverage.total)}`)
    check('coverage.declared.dshContract', map.coverage.dshContract === dshContractCount, `map.coverage.dshContract must equal ${dshContractCount}; got ${JSON.stringify(map.coverage.dshContract)}`)
    check('coverage.declared.aiosExtension', map.coverage.aiosExtension === aiosExtensionCount, `map.coverage.aiosExtension must equal ${aiosExtensionCount}; got ${JSON.stringify(map.coverage.aiosExtension)}`)
  } else {
    fail(`${MAP_REL}: coverage counts object is missing`)
  }
  if (dshContractCount === 0) fail('at least one dsh-contract entry is required')

  // 10. Runtime bindings (non-schema bindings of DSH components) ------------
  const runtimeBindings = Array.isArray(map.runtimeBindings) ? map.runtimeBindings : []
  report.counts.runtimeBindings = runtimeBindings.length
  for (const [index, binding] of runtimeBindings.entries()) {
    const where = `runtimeBinding[${index}]${binding && typeof binding.id === 'string' ? ' ' + binding.id : ''}`
    if (!binding || typeof binding !== 'object') { fail(`${where}: must be an object`); continue }
    if (typeof binding.id !== 'string' || !binding.id) fail(`${where}: id is required`)
    if (typeof binding.component !== 'string' || !binding.component) fail(`${where}: component is required`)
    else if (componentsByName.size > 0 && !componentsByName.has(binding.component)) fail(`${where}: component ${JSON.stringify(binding.component)} is not declared in map.components`)
    if (typeof binding.note !== 'string' || binding.note.trim().length < 10) fail(`${where}: note must explain the binding`)
    if (!binding.aios) fail(`${where}: aios citation is required`)
    else checkAiosCitation(binding.aios, `${where} aios`)
    if (binding.dsh !== undefined) { checkDshCitation(binding.dsh, `${where} dsh`); validatedCitations.push(binding.dsh) }
    if (binding.dshContext !== undefined) {
      if (!Array.isArray(binding.dshContext)) fail(`${where}: dshContext must be an array`)
      else for (const [contextIndex, contextCitation] of binding.dshContext.entries()) {
        checkDshCitation(contextCitation, `${where} dshContext[${contextIndex}]`)
        validatedCitations.push(contextCitation)
      }
    }
  }

  // 11. Manifest declared pin (optional, read defensively) ------------------
  const manifestFull = underRoot(root, MANIFEST_REL)
  const manifestText = readTextIfFile(manifestFull)
  if (manifestText === null) {
    notes.push(`${MANIFEST_REL}: manifest not present; declared-pin cross-check skipped`)
  } else {
    try {
      const manifest = JSON.parse(manifestText)
      const declared = []
      findDeclaredDshPins(manifest, declared, new Set())
      if (declared.length === 0) {
        notes.push(`${MANIFEST_REL}: no pinnedDsh/dshPin declaration present; declared-pin cross-check skipped`)
      } else {
        for (const item of declared) {
          if (item.commit !== null) check(`manifest.declared.${item.key}.commit`, item.commit === expectedCommit, `manifest ${item.key}.commit must equal ${expectedCommit}; got ${JSON.stringify(item.commit)}`)
          else fail(`manifest ${item.key}: declared pin has no commit`)
          if (item.version !== null) check(`manifest.declared.${item.key}.version`, item.version === expectedVersion, `manifest ${item.key}.version must equal ${expectedVersion}; got ${JSON.stringify(item.version)}`)
        }
      }
    } catch (error) {
      notes.push(`${MANIFEST_REL}: manifest is not valid JSON right now (${error instanceof Error ? error.message : String(error)}); declared-pin cross-check skipped`)
    }
  }

  // 12. Strict --source mode ------------------------------------------------
  if (source) {
    let gitHead = null
    try {
      gitHead = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        notes.push('strict source mode: git executable not available; HEAD check skipped')
      } else {
        fail('strict source mode: --source is not a readable git checkout at the pinned commit')
      }
    }
    if (gitHead !== null) {
      check('source.gitHead', gitHead === expectedCommit, `strict source mode: git HEAD must equal ${expectedCommit}; got ${gitHead}`)
      // A quote read from a dirty working tree is not a quote from the pinned
      // commit. For the cited files only, require the working tree to match HEAD.
      const citedPaths = [...new Set([
        ...snapshot.excerpts.map((excerpt) => excerpt.path),
        ...validatedCitations.map((citation) => citation.path),
      ])].filter((item) => isRepoRelativePath(item))
      if (citedPaths.length > 0) {
        let dirty = false
        let compared = false
        try {
          execFileSync('git', ['-C', source, 'diff', '--quiet', 'HEAD', '--', ...citedPaths], { stdio: 'ignore' })
          compared = true
        } catch (error) {
          if (error && error.status === 1) { compared = true; dirty = true }
          else notes.push('strict source mode: could not compare cited files with git HEAD; clean-tree check skipped')
        }
        if (compared) check('source.cleanCitedFiles', !dirty, 'strict source mode: cited files must match git HEAD (no uncommitted changes in cited files)')
      }
    }
    // Every snapshot excerpt must match the cited source lines verbatim.
    for (const excerpt of snapshot.excerpts) {
      if (!isRepoRelativePath(excerpt.path)) continue
      const full = underRoot(source, excerpt.path)
      if (!full) { fail(`strict source mode: snapshot excerpt ${excerpt.id} escapes the --source root`); continue }
      const text = readTextIfFile(full)
      if (text === null) { fail(`strict source mode: source file for snapshot excerpt ${excerpt.id} is missing: ${excerpt.path}`); continue }
      const lines = normalizeText(text).split('\n')
      if (excerpt.end > lines.length) { fail(`strict source mode: snapshot excerpt ${excerpt.id} range ${excerpt.start}-${excerpt.end} exceeds ${excerpt.path} (${lines.length} lines)`); continue }
      const slice = lines.slice(excerpt.start - 1, excerpt.end).join('\n')
      if (normalizeText(slice) !== normalizeText(excerpt.text)) fail(`strict source mode: snapshot excerpt ${excerpt.id} does not match source ${excerpt.path}:${excerpt.start}-${excerpt.end}`)
    }
    report.mode.sourceVerified = failures.length === 0
  }

  report.pass = failures.length === 0
  return report
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function formatHuman(report) {
  const lines = []
  lines.push(`harness-grounding-gate: ${report.pass ? 'PASS' : 'FAIL'}`)
  lines.push(`pin: ${report.pinnedDsh.repo}@${report.pinnedDsh.commit} (${report.pinnedDsh.version}, tag ${report.pinnedDsh.tag})`)
  lines.push(`mode: ${report.mode.portable ? 'portable snapshot' : 'strict --source'}`)
  lines.push(`schema paths: ${report.counts.schemaPaths}; entries: ${report.counts.entries}; dsh-contract: ${report.counts.dshContract}; aios-extension: ${report.counts.aiosExtension}; snapshot excerpts: ${report.counts.snapshotExcerpts}; components: ${report.counts.components}; runtime bindings: ${report.counts.runtimeBindings}`)
  for (const check of report.checks) lines.push(`${check.ok ? 'ok  ' : 'FAIL'} ${check.id}: ${check.message}`)
  for (const note of report.notes) lines.push(`note ${note}`)
  for (const failure of report.failures) lines.push(`FAIL ${failure}`)
  return lines.join('\n')
}

function parseArgs(argv) {
  const options = { root: null, source: null, json: false, help: false }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--json') options.json = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--root') { options.root = argv[++index] || null }
    else if (arg.startsWith('--root=')) options.root = arg.slice('--root='.length)
    else if (arg === '--source') { options.source = argv[++index] || null }
    else if (arg.startsWith('--source=')) options.source = arg.slice('--source='.length)
    else return { error: `unknown argument: ${arg}` }
  }
  if (options.root === '') options.root = null
  if (options.source === '') options.source = null
  if (options.source === null && argv.some((arg) => arg === '--source' || arg.startsWith('--source='))) return { error: '--source requires a directory' }
  return options
}

function main() {
  const parsed = parseArgs(process.argv.slice(2))
  if (parsed.error) {
    process.stderr.write(`harness-grounding-gate: ${parsed.error}\n`)
    process.exit(2)
  }
  if (parsed.help) {
    process.stdout.write([
      'Usage: node scripts/harness-grounding-gate.mjs [--json] [--source <dsh-source-root>] [--root <workspace-root>]',
      '',
      'Portable mode validates the grounding map, the three schemas, the pinned snapshot, provenance and an optional manifest pin.',
      'Strict --source mode additionally verifies git HEAD == the pinned commit and every cited quote/snapshot excerpt against the checkout.',
      'Exit 0 = pass, 1 = fail, 2 = usage error.',
      '',
    ].join('\n'))
    process.exit(0)
  }
  const report = runGate({ root: parsed.root || undefined, source: parsed.source || undefined })
  if (parsed.json) process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  else process.stdout.write(formatHuman(report) + '\n')
  process.exit(report.pass ? 0 : 1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
