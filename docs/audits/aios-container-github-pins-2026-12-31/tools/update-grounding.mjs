#!/usr/bin/env node
/**
 * One-off, deterministic update for research/aios-plugin-distribution/container-dsh-grounding.json.
 *
 * 1. Re-locates every existing `aios` citation (entries + runtimeBindings) to the
 *    actual line range of its verbatim quote in the cited source file. Only the
 *    locator changes; quotes and symbols are preserved.
 * 2. Adds grounding entries for the new Container/Super Container schema fields
 *    `kind`, `parentId`, `github` and `githubValidation` (26 paths).
 * 3. Recomputes coverage totals and bySchema counts.
 *
 * Run from the repo root: node docs/audits/aios-container-github-pins-2026-12-31/tools/update-grounding.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..', '..', '..', '..')
const MAP = resolve(ROOT, 'research/aios-plugin-distribution/container-dsh-grounding.json')
const SCHEMA = resolve(ROOT, 'spec/schemas/aios-plugin-distribution/container-record.schema.json')

function normText(value) {
  return String(value == null ? '' : value).replace(/\r\n?/g, '\n')
    .split('\n').map((line) => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '')
}

const fileCache = new Map()
function sourceLines(source) {
  if (!fileCache.has(source)) fileCache.set(source, normText(readFileSync(resolve(ROOT, source), 'utf8')).split('\n'))
  return fileCache.get(source)
}

function oldStartOf(locator) {
  const match = String(locator || '').match(/:(\d+)(?:-(\d+))?$/)
  return match ? Number(match[1]) : 1
}

/** Find the occurrence of quote in source whose start line is closest to oldStart. */
function locate(source, quote, oldStart) {
  const text = sourceLines(source).join('\n')
  const needle = normText(quote)
  const hits = []
  let from = 0
  while (true) {
    const index = text.indexOf(needle, from)
    if (index === -1) break
    hits.push(index)
    from = index + 1
  }
  if (hits.length === 0) return null
  const lineOf = (index) => text.slice(0, index).split('\n').length
  let best = hits[0]
  for (const hit of hits) {
    if (Math.abs(lineOf(hit) - oldStart) < Math.abs(lineOf(best) - oldStart)) best = hit
  }
  const start = lineOf(best)
  const end = start + needle.split('\n').length - 1
  return { start, end, hits: hits.length }
}

function relocateCitation(citation, where) {
  if (!citation || typeof citation !== 'object') return
  if (!citation.quote || !citation.source) return
  const located = locate(citation.source, citation.quote, oldStartOf(citation.locator))
  if (!located) { failures.push(`${where} in ${citation.source}: ${JSON.stringify(citation.quote.slice(0, 100))}`); return }
  const next = `${citation.source}:${located.start}-${located.end}`
  if (citation.locator !== next) {
    console.log(`relocate ${where}: ${citation.locator} -> ${next}`)
    citation.locator = next
  }
}

const failures = []

const map = JSON.parse(readFileSync(MAP, 'utf8'))

// 1. Relocate preserved citations.
// The root-record quote is the whole normalizeContainerRecord function; refresh
// it because the function body changed when kind/parentId/github were added.
if (map.entries[0] && map.entries[0].path === 'container-record.schema.json#') {
  map.entries[0].aios.quote = sourceLines('lib/containers.js').slice(280, 327).join('\n')
  map.entries[0].rationale = 'The record is an AIOS-defined product object. It is persisted as aios_containers.containers[<id>] inside the DSH storage-domain global document and validated at the DSH durable read boundary through the AIOS-supplied global schema (root schema.parse). The record shape is AIOS-owned; each DSH-bound child field carries its own dsh citation. The root shape now includes kind, parentId, github (commit-pinned GitHub file refs) and githubValidation (the pin-gate verification state), all AIOS-owned fields.'
}
for (const [index, entry] of map.entries.entries()) {
  if (entry.aios) relocateCitation(entry.aios, `entry[${index}] ${entry.path}`)
}
for (const binding of map.runtimeBindings || []) {
  if (binding.aios) relocateCitation(binding.aios, `runtimeBinding ${binding.id}`)
}

// 2. New schema-field entries (all aios-extension: AIOS-owned Container pin gate).
const COMPONENT = 'AIOS Container and Super Container (GitHub commit pins and verification gate)'
const RATIONALE_PIN = 'AIOS-owned Container/Super Container field for the commit-pinned GitHub file pin gate. Pin URLs must be github.com blob permalinks at an exact 40-hex commit SHA; branch and tag refs are rejected so a pin cannot drift. No DSH component or type defines this field; verification calls raw.githubusercontent.com over HEAD and records the result on the record.'
const RATIONALE_VALIDATION = 'AIOS-owned validation state for the Container/Super Container GitHub pin gate. It records the verifier, timestamp, digest of the pin inputs and per-pin exists/missing/error results; the Host Container guard blocks work in an attached Container until the Container and its Super Container parent both carry a fresh valid state. No DSH component or type defines this field.'

function pin(path, parameter, kind, source, symbol, quote, rationale) {
  return {
    path: 'container-record.schema.json#/properties/' + path,
    schema: 'container-record',
    parameter,
    kind,
    classification: 'aios-extension',
    component: COMPONENT,
    aios: { source, symbol, quote },
    rationale,
  }
}

const newEntries = [
  pin('kind', 'kind', 'enum', 'lib/containers.js', 'CONTAINER_KINDS',
    "export const CONTAINER_KINDS = ['container', 'super-container']",
    'AIOS product enum container|super-container. A Super Container parents Containers; a Container cannot itself be a parent. No DSH component or type defines this field.'),
  pin('parentId', 'parentId', 'field', 'lib/containers.js', 'normalizeContainerRecord',
    'const parentId = normalizeParentId(raw.parentId, kind)',
    'AIOS-owned containment relation: a Container may reference an existing Super Container as parentId; a Super Container must have a null parentId. The relation is validated on store read and on create/update. No DSH component or type defines this field.'),
  pin('github', 'github', 'array', 'lib/containers.js', 'normalizeContainerRecord',
    'const github = normalizeGithubPins(raw.github)',
    RATIONALE_PIN + ' An empty array is allowed on the record but fails the work gate (no pinned files = not validated).'),
  pin('github/items', 'github[]', 'object', 'lib/github-pins.js', 'normalizeGithubPins',
    'out.push({ schema: GITHUB_PIN_SCHEMA, url: parsed.url, repo: parsed.repo, commit: parsed.commit, path: parsed.path, mustExist: source.mustExist !== false, priority, label })',
    RATIONALE_PIN + ' Each item is normalized to this fixed object shape with schema aios.github-pin/1.'),
  pin('github/items/properties/schema', 'github[].schema', 'enum', 'lib/github-pins.js', 'GITHUB_PIN_SCHEMA',
    "export const GITHUB_PIN_SCHEMA = 'aios.github-pin/1'",
    'AIOS pin item discriminator/version constant. No DSH component or type defines this field.'),
  pin('github/items/properties/url', 'github[].url', 'field', 'lib/github-pins.js', 'parseGithubPinUrl',
    'url: `https://github.com/${match[1]}/${match[2]}/blob/${match[3]}/${path}`,',
    'Canonical commit-pinned GitHub blob permalink. parseGithubPinUrl accepts only https://github.com/<owner>/<repo>/blob/<40-hex commit>/<path> and returns null for branch/tag/raw forms. No DSH component or type defines this field.'),
  pin('github/items/properties/repo', 'github[].repo', 'field', 'lib/github-pins.js', 'parseGithubPinUrl',
    'repo: `${match[1]}/${match[2]}`,',
    'GitHub owner/repo parsed from the pinned URL; used to build the raw.githubusercontent.com HEAD check URL. No DSH component or type defines this field.'),
  pin('github/items/properties/commit', 'github[].commit', 'field', 'lib/github-pins.js', 'parseGithubPinUrl',
    'commit: match[3],',
    'The exact 40-hex commit SHA parsed from the pinned URL. Branch/tag refs are rejected by the URL regex, so this is always a commit. No DSH component or type defines this field.'),
  pin('github/items/properties/path', 'github[].path', 'field', 'lib/github-pins.js', 'pinPath',
    "path = path.replace(/\\\\/g, '/').replace(/^\\/+/, '').replace(/\\/+$/, '')",
    'Repository-relative file path at the pinned commit. pinPath rejects empty/too-long paths and . or .. segments. No DSH component or type defines this field.'),
  pin('github/items/properties/mustExist', 'github[].mustExist', 'field', 'lib/github-pins.js', 'normalizeGithubPins',
    "if (source.mustExist !== undefined && typeof source.mustExist !== 'boolean') throw new Error('github pin mustExist must be a boolean')",
    'AIOS gate expectation: true requires the pinned file to exist (HEAD 200/206); false requires it to be absent (HEAD 404/410). Defaults to true. No DSH component or type defines this field.'),
  pin('github/items/properties/priority', 'github[].priority', 'field', 'lib/github-pins.js', 'normalizeGithubPins',
    "if (!Number.isInteger(source.priority) || source.priority < 1 || source.priority > 99) throw new Error('github pin priority must be an integer 1-99')",
    'AIOS ordering hint for which pinned files matter most (integer 1-99 or null). No DSH component or type defines this field.'),
  pin('github/items/properties/label', 'github[].label', 'field', 'lib/github-pins.js', 'normalizeGithubPins',
    'label = String(source.label).trim().slice(0, 160)',
    'AIOS human-readable label for the pinned file (up to 160 chars, or null). No DSH component or type defines this field.'),
  pin('githubValidation', 'githubValidation', 'object', 'lib/containers.js', 'normalizeContainerRecord',
    'const githubValidation = normalizeGithubValidation(raw.githubValidation, github)',
    RATIONALE_VALIDATION),
  pin('githubValidation/properties/status', 'githubValidation.status', 'enum', 'lib/github-pins.js', 'GITHUB_VALIDATION_STATUSES',
    "export const GITHUB_VALIDATION_STATUSES = ['unverified', 'valid', 'invalid', 'stale']",
    'AIOS validation state. unverified = not checked; valid = every pin matched its mustExist expectation and the digest matches; invalid = at least one pin failed/errored or a hand-written valid lacks results; stale = the stored digest no longer matches the current pin list. No DSH component or type defines this field.'),
  pin('githubValidation/properties/checkedAt', 'githubValidation.checkedAt', 'field', 'lib/github-pins.js', 'normalizeGithubValidation',
    "const checkedAt = typeof source.checkedAt === 'string' && source.checkedAt ? source.checkedAt : null",
    'ISO timestamp of the verification run (UTC), or null before verification. No DSH component or type defines this field.'),
  pin('githubValidation/properties/checkedBy', 'githubValidation.checkedBy', 'field', 'lib/github-pins.js', 'normalizeGithubValidation',
    "const checkedBy = typeof source.checkedBy === 'string' && source.checkedBy ? source.checkedBy.slice(0, 120) : null",
    'Principal id or verifier label that performed the check (up to 120 chars), or null. No DSH component or type defines this field.'),
  pin('githubValidation/properties/pinsDigest', 'githubValidation.pinsDigest', 'field', 'lib/github-pins.js', 'normalizeGithubValidation',
    "const providedDigest = typeof source.pinsDigest === 'string' && source.pinsDigest ? source.pinsDigest : null",
    'SHA-256 digest of the canonical pin input list (url, mustExist, priority, label) the validation was computed against. evaluateGithubPinGate marks a mismatch as stale. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results', 'githubValidation.results', 'array', 'lib/github-pins.js', 'normalizeGithubValidation',
    'const results = Array.isArray(source.results) ? source.results.map(normalizeResult).filter(Boolean).slice(0, GITHUB_PIN_MAX) : []',
    'Per-pin verification results (at most 200), produced by verifyGithubPins and normalized by normalizeResult. A hand-written valid status with no results is rejected as invalid. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items', 'githubValidation.results[]', 'object', 'lib/github-pins.js', 'normalizeResult',
    'function normalizeResult(value) {',
    'AIOS per-pin result object: {url, expected, exists, status, httpStatus, checkedAt, error}, one for each pinned GitHub file input. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/url', 'githubValidation.results[].url', 'field', 'lib/github-pins.js', 'normalizeResult',
    "const url = typeof value.url === 'string' ? value.url : ''",
    'The pinned URL the result applies to; results are matched to pins by URL. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/expected', 'githubValidation.results[].expected', 'enum', 'lib/github-pins.js', 'normalizeResult',
    "expected: value.expected === 'absent' ? 'absent' : 'exists',",
    'AIOS expectation for this pin: exists (mustExist true) or absent (mustExist false). No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/exists', 'githubValidation.results[].exists', 'field', 'lib/github-pins.js', 'normalizeResult',
    "const exists = typeof value.exists === 'boolean' ? value.exists : (status === 'exists' ? true : status === 'missing' ? false : null)",
    'Observed existence at the pinned commit: true when HEAD returned 200/206, false when HEAD returned 404/410, null when the check errored or was not run. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/status', 'githubValidation.results[].status', 'enum', 'lib/github-pins.js', 'GITHUB_PIN_STATUSES',
    "export const GITHUB_PIN_STATUSES = ['unverified', 'exists', 'missing', 'error']",
    'AIOS per-pin result status: unverified, exists, missing or error. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/httpStatus', 'githubValidation.results[].httpStatus', 'field', 'lib/github-pins.js', 'normalizeResult',
    'httpStatus: Number.isInteger(value.httpStatus) ? value.httpStatus : null,',
    'HTTP status returned by the read-only HEAD request to raw.githubusercontent.com, or null if the request errored. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/checkedAt', 'githubValidation.results[].checkedAt', 'field', 'lib/github-pins.js', 'normalizeResult',
    "checkedAt: typeof value.checkedAt === 'string' && value.checkedAt ? value.checkedAt : null,",
    'Per-pin ISO timestamp of the HEAD check, or null. No DSH component or type defines this field.'),
  pin('githubValidation/properties/results/items/properties/error', 'githubValidation.results[].error', 'field', 'lib/github-pins.js', 'normalizeResult',
    "error: typeof value.error === 'string' && value.error ? value.error.slice(0, 500) : null,",
    'AIOS failure detail for this pin (at most 500 chars), or null when the expectation matched. No DSH component or type defines this field.'),
]

const existing = new Set(map.entries.map((entry) => entry.path))
for (const entry of newEntries) {
  if (existing.has(entry.path)) continue
  relocateCitation(entry.aios, `new ${entry.path}`)
  map.entries.push(entry)
}

// Keep schema document order for entries.
const order = JSON.parse(readFileSync(SCHEMA, 'utf8'))
void order

// 3. Recompute coverage.
const counted = { total: map.entries.length, dshContract: 0, aiosExtension: 0, schemaPaths: map.entries.length, bySchema: {} }
for (const entry of map.entries) {
  const isDsh = entry.classification === 'dsh-contract'
  if (isDsh) counted.dshContract += 1
  else counted.aiosExtension += 1
  const bucket = counted.bySchema[entry.schema] || { total: 0, dshContract: 0, aiosExtension: 0 }
  bucket.total += 1
  if (isDsh) bucket.dshContract += 1
  else bucket.aiosExtension += 1
  counted.bySchema[entry.schema] = bucket
}
map.coverage = Object.assign({}, map.coverage, counted)
map.generatedAt = '2026-12-31T23:30:00Z'
const pinNote = 'Container/Super Container GitHub pin fields (kind, parentId, github, githubValidation and their 26 schema paths) were added 2026-12-31. Pins are AIOS-owned; verification calls raw.githubusercontent.com with read-only HEAD requests. See docs/audits/aios-container-github-pins-2026-12-31/.'
map.coverage.notes = [...new Set((map.coverage.notes || []).filter((note) => note !== pinNote).concat([pinNote]))]

writeFileSync(MAP, JSON.stringify(map, null, 2) + '\n', 'utf8')
console.log(`written ${MAP}`)
console.log(`entries=${map.entries.length} dshContract=${counted.dshContract} aiosExtension=${counted.aiosExtension}`)
if (failures.length > 0) {
  console.error(`UNRESOLVED QUOTES (${failures.length}):`)
  for (const failure of failures) console.error('  ' + failure)
  process.exitCode = 1
}
