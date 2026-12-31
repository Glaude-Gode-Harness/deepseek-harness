#!/usr/bin/env node
/**
 * check-spec.mjs — host-only DSH plugin contract checker for the AI OS pilot.
 *
 * Target contract: pinned DeepSeek Harness 0.2.1-rc.5, as recorded in
 * research/aios-plugin-pilot/spec-brief.md.
 *
 * Usage:
 *   node research/aios-plugin-pilot/check-spec.mjs <pluginDir>
 *
 * No external dependencies (Node >= 22 ESM). No network. Read-only: the only
 * side effect is importing the plugin's host entry (main target) to inspect its
 * exports. Exit codes: 0 = every required check passed; 1 = at least one check
 * failed; 2 = usage error.
 *
 * Printed lines are one of:
 *   PASS  <check-id> — <reason>
 *   FAIL  <check-id> — <reason>
 *   WARN  <check-id> — <reason>          (informational; does not fail the run)
 *   SKIP  <check-id> — <reason>          (not runnable because an earlier check failed)
 *
 * dsh.client is deliberately NOT required: a host-only plugin only needs the
 * host entry from main/exports["."]. If dsh.client is present it is validated
 * only informationally (the host-only contract is still satisfied).
 */
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PINNED_DSH_VERSION = '0.2.1-rc.5'
const IMPORT_TIMEOUT_MS = 30_000

// ---------------------------------------------------------------------------
// Result collection / output
// ---------------------------------------------------------------------------
const results = []
let failed = 0
let warned = 0

function pass(id, reason) {
  results.push({ status: 'PASS', id, reason })
}
function fail(id, reason) {
  failed += 1
  results.push({ status: 'FAIL', id, reason })
}
function warn(id, reason) {
  warned += 1
  results.push({ status: 'WARN', id, reason })
}
function skip(id, reason) {
  results.push({ status: 'SKIP', id, reason })
}

function printReport(pluginDir) {
  console.log(`DSH plugin contract check — target DSH ${PINNED_DSH_VERSION}`)
  console.log(`plugin dir: ${pluginDir}`)
  console.log('')
  for (const r of results) {
    console.log(`${r.status.padEnd(4)}  ${r.id} — ${r.reason}`)
  }
  console.log('')
  const passed = results.filter((r) => r.status === 'PASS').length
  if (failed === 0) {
    console.log(`RESULT: PASS — ${passed} passed, 0 failed, ${warned} warning(s)`)
  } else {
    console.log(`RESULT: FAIL — ${passed} passed, ${failed} failed, ${warned} warning(s)`)
  }
}

// ---------------------------------------------------------------------------
// Minimal SemVer (versions + ranges), offline and dependency-free.
//
// The pinned launcher evaluates `engines.dsh` with:
//   semver.satisfies(runtimeVersion, range, { includePrerelease: true })
// (see runtime/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js,
//  function satisfies). This module implements the subset of node-semver range
// syntax a plugin manifest realistically uses, with the same includePrerelease
// behaviour: a prerelease version satisfies when it satisfies the comparators.
//
// Supported range syntax: exact versions; comparators >= > <= < =; caret (^);
// tilde (~, ~>); X-ranges (0.2.x, 0.2.*, 0.2, 1); '*' / 'x'; hyphen ranges
// ("A - B"); OR via "||"; whitespace-AND. Unsupported/invalid syntax is
// reported as an error, never silently accepted.
// ---------------------------------------------------------------------------
const VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const PARTIAL_RE = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/

function parseVersion(text) {
  const m = VERSION_RE.exec(String(text).trim())
  if (!m) return null
  const prerelease = m[4] ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : []
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), prerelease }
}

function comparePre(a, b) {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1 // release > prerelease
  if (b.length === 0) return -1
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i += 1) {
    if (i >= a.length) return -1
    if (i >= b.length) return 1
    const x = a[i]
    const y = b[i]
    if (x === y) continue
    const xNum = typeof x === 'number'
    const yNum = typeof y === 'number'
    if (xNum && yNum) return x < y ? -1 : 1
    if (xNum) return -1 // numeric identifiers sort before alphanumeric
    if (yNum) return 1
    return x < y ? -1 : 1
  }
  return 0
}

function compareVersion(a, b) {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  return comparePre(a.prerelease, b.prerelease)
}

function mkVersion(major, minor, patch, prerelease = []) {
  return { major, minor, patch, prerelease }
}

/** Parse a comparator version that may be partial / an X-range. */
function parsePartial(text) {
  const m = PARTIAL_RE.exec(String(text).trim())
  if (!m) return null
  const isX = (part) => part === undefined || part === 'x' || part === 'X' || part === '*'
  const majorX = isX(m[1])
  const minorX = isX(m[2])
  const patchX = isX(m[3])
  if (majorX && !minorX) return null
  if (minorX && !patchX) return null
  const prerelease = m[4] ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : []
  if ((minorX || patchX) && prerelease.length > 0) return null // e.g. 0.2.x-rc is not meaningful
  return {
    major: majorX ? null : Number(m[1]),
    minor: minorX ? null : Number(m[2]),
    patch: patchX ? null : Number(m[3]),
    prerelease,
    xMajor: majorX,
    xMinor: minorX,
    xPatch: patchX,
  }
}

/** Expand one token (no whitespace) into an array of { op, version } comparators. */
function expandComparator(token) {
  const m = /^(>=|<=|>|<|=|\^|~>|~)?(.*)$/.exec(token)
  if (!m) return { error: `cannot parse comparator ${JSON.stringify(token)}` }
  const op = m[1] ?? '='
  const raw = m[2]
  const p = parsePartial(raw)
  if (!p) return { error: `invalid version in comparator ${JSON.stringify(token)}` }
  const { major, minor, patch, prerelease, xMajor, xMinor, xPatch } = p

  if (xMajor) {
    // '*' / 'x' matches everything (pre-releases included under includePrerelease).
    if (op === '=' || op === '>=' || op === '<=' || op === '^' || op === '~' || op === '~>') return { list: [] }
    if (op === '>') return { error: `unsupported comparator ${JSON.stringify(token)}` }
    if (op === '<') return { list: [{ op: '<', version: mkVersion(0, 0, 0, [0]) }] }
    return { error: `unsupported comparator ${JSON.stringify(token)}` }
  }

  if (op === '^') {
    let lower
    let upper
    if (major > 0) {
      lower = mkVersion(major, minor ?? 0, patch ?? 0, prerelease)
      upper = mkVersion(major + 1, 0, 0)
    } else if ((minor ?? 0) > 0 || xMinor) {
      lower = mkVersion(0, minor ?? 0, patch ?? 0, prerelease)
      upper = mkVersion(0, (minor ?? 0) + 1, 0)
    } else if ((patch ?? 0) > 0 || xPatch) {
      lower = mkVersion(0, 0, patch ?? 0, prerelease)
      upper = mkVersion(0, 0, (patch ?? 0) + 1)
    } else {
      lower = mkVersion(0, 0, 0, prerelease)
      upper = mkVersion(0, 0, 1)
    }
    return { list: [{ op: '>=', version: lower }, { op: '<', version: upper }] }
  }

  if (op === '~' || op === '~>') {
    // ~1.2.3 -> >=1.2.3 <1.3.0 ; ~1.2 -> >=1.2.0 <1.3.0 ; ~1 -> >=1.0.0 <2.0.0
    let lower
    let upper
    if (xMajor) return { list: [] }
    if (xMinor) {
      lower = mkVersion(major, 0, 0)
      upper = mkVersion(major + 1, 0, 0)
    } else {
      lower = mkVersion(major, minor, patch ?? 0, prerelease)
      upper = mkVersion(major, minor + 1, 0)
    }
    return { list: [{ op: '>=', version: lower }, { op: '<', version: upper }] }
  }

  // X-range or partial with a plain comparator: expand bounds for missing parts.
  if (xMinor || xPatch) {
    const lo = mkVersion(major, minor ?? 0, 0)
    const hi = xMinor ? mkVersion(major + 1, 0, 0) : mkVersion(major, (minor ?? 0) + 1, 0)
    if (op === '=') return { list: [{ op: '>=', version: lo }, { op: '<', version: hi }] }
    if (op === '>=') return { list: [{ op: '>=', version: lo }] }
    if (op === '>') return { list: [{ op: '>=', version: hi }] }
    if (op === '<') return { list: [{ op: '<', version: mkVersion(lo.major, lo.minor, lo.patch, [0]) }] }
    if (op === '<=') return { list: [{ op: '<', version: hi }] }
    return { error: `unsupported comparator ${JSON.stringify(token)}` }
  }

  const version = mkVersion(major, minor, patch, prerelease)
  if (op === '=') return { list: [{ op: '=', version }] }
  return { list: [{ op, version }] }
}

/** Parse a range string into OR-clauses of comparator lists. Returns { clauses } or { error }. */
function parseRange(range) {
  if (typeof range !== 'string' || range.trim() === '') return { error: 'range is empty' }
  // engines.dsh must be a real SemVer range, never a workspace protocol.
  if (/^workspace:/.test(range.trim())) return { error: 'workspace: protocol is not a valid engines.dsh range' }
  const clauses = []
  for (const rawClause of range.split('||')) {
    let clause = rawClause.trim()
    if (clause === '') return { error: `empty alternative in range ${JSON.stringify(range)}` }
    const comparators = []
    // Hyphen range: "A - B" (full versions only).
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(clause)
    if (hyphen) {
      const lo = parseVersion(hyphen[1])
      const hi = parseVersion(hyphen[2])
      if (!lo || !hi) return { error: `invalid hyphen range ${JSON.stringify(clause)}` }
      comparators.push({ op: '>=', version: lo }, { op: '<=', version: hi })
      clauses.push(comparators)
      continue
    }
    // Allow ">= 0.2.1" style by joining a bare operator with its version.
    clause = clause.replace(/(>=|<=|>|<|=|\^|~>|~)\s+/g, '$1')
    for (const token of clause.split(/\s+/).filter(Boolean)) {
      const expanded = expandComparator(token)
      if (expanded.error) return { error: expanded.error }
      comparators.push(...expanded.list)
    }
    clauses.push(comparators)
  }
  return { clauses }
}

function testComparator(version, comparator) {
  const cmp = compareVersion(version, comparator.version)
  switch (comparator.op) {
    case '>=': return cmp >= 0
    case '>': return cmp > 0
    case '<=': return cmp <= 0
    case '<': return cmp < 0
    case '=': return cmp === 0
    default: return false
  }
}

/** includePrerelease: true, matching the pinned launcher's satisfies() call. */
function satisfies(versionText, rangeText) {
  const version = parseVersion(versionText)
  if (!version) return { ok: false, error: `invalid version ${JSON.stringify(versionText)}` }
  const parsed = parseRange(rangeText)
  if (parsed.error) return { ok: false, error: parsed.error }
  const matched = parsed.clauses.some((clause) => clause.every((c) => testComparator(version, c)))
  return { ok: true, value: matched }
}

// ---------------------------------------------------------------------------
// Minimal YAML reader for cordis.patch.yml.
// We only need: top-level is a sequence; find `insert:` entries; collect the
// id/name scalars of each inserted row. Supports block sequences/mappings and
// flow sequences/mappings (single- or multi-line), comments, quoted scalars.
// Full YAML (anchors, tags, block scalars) is out of scope and reported if it
// prevents finding the insert rows.
// ---------------------------------------------------------------------------
function stripYamlComment(line) {
  let quote = null
  let out = ''
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i]
    if (quote) {
      out += c
      if (quote === '"' && c === '\\') {
        out += line[i + 1] ?? ''
        i += 1
      } else if (c === quote) {
        if (quote === "'" && line[i + 1] === "'") {
          out += "'"
          i += 1
        } else {
          quote = null
        }
      }
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      out += c
      continue
    }
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) break
    out += c
  }
  return out
}

function parseScalar(raw) {
  const s = String(raw).trim()
  if (s === '') return ''
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) return s.slice(1, -1).replace(/''/g, "'")
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try {
      return JSON.parse(s)
    } catch {
      return s.slice(1, -1)
    }
  }
  return s
}

/** Parse a YAML flow collection/value. Text must be a single flow value. */
function parseFlow(text) {
  let i = 0
  const n = text.length
  const skipWs = () => {
    while (i < n && /\s/.test(text[i])) i += 1
  }
  function parseQuoted() {
    const q = text[i]
    let out = ''
    i += 1
    while (i < n) {
      const c = text[i]
      if (q === '"' && c === '\\') {
        out += c + (text[i + 1] ?? '')
        i += 2
        continue
      }
      if (c === q) {
        if (q === "'" && text[i + 1] === "'") {
          out += "'"
          i += 2
          continue
        }
        i += 1
        return q === '"' ? JSON.parse(`"${out}"`) : out
      }
      out += c
      i += 1
    }
    throw new Error('unterminated quoted scalar in flow collection')
  }
  function parseScalarFlow() {
    const start = i
    while (i < n && !',]}'.includes(text[i])) i += 1
    return parseScalar(text.slice(start, i))
  }
  function parseKey() {
    skipWs()
    if (text[i] === '"' || text[i] === "'") return parseQuoted()
    const start = i
    while (i < n && text[i] !== ':' && text[i] !== ',' && text[i] !== '}') i += 1
    return parseScalar(text.slice(start, i))
  }
  function parseValue() {
    skipWs()
    const c = text[i]
    if (c === '[') return parseArray()
    if (c === '{') return parseObject()
    if (c === '"' || c === "'") return parseQuoted()
    return parseScalarFlow()
  }
  function parseArray() {
    i += 1 // [
    const arr = []
    skipWs()
    if (text[i] === ']') {
      i += 1
      return arr
    }
    while (i < n) {
      arr.push(parseValue())
      skipWs()
      if (text[i] === ',') {
        i += 1
        skipWs()
        if (text[i] === ']') {
          i += 1
          return arr
        }
        continue
      }
      if (text[i] === ']') {
        i += 1
        return arr
      }
      throw new Error('expected "," or "]" in flow sequence')
    }
    throw new Error('unterminated flow sequence')
  }
  function parseObject() {
    i += 1 // {
    const obj = {}
    skipWs()
    if (text[i] === '}') {
      i += 1
      return obj
    }
    while (i < n) {
      skipWs()
      const key = parseKey()
      skipWs()
      if (text[i] !== ':') throw new Error('expected ":" in flow mapping')
      i += 1
      obj[key] = parseValue()
      skipWs()
      if (text[i] === ',') {
        i += 1
        skipWs()
        if (text[i] === '}') {
          i += 1
          return obj
        }
        continue
      }
      if (text[i] === '}') {
        i += 1
        return obj
      }
      throw new Error('expected "," or "}" in flow mapping')
    }
    throw new Error('unterminated flow mapping')
  }
  const value = parseValue()
  skipWs()
  if (i < n) throw new Error('trailing content after flow value')
  return value
}

/** Collect one balanced flow value starting at rawLines[lineIdx][colIdx]. */
function collectFlow(rawLines, lineIdx, colIdx) {
  let text = ''
  let depth = 0
  let quote = null
  for (let li = lineIdx; li < rawLines.length; li += 1) {
    const line = rawLines[li]
    for (let ci = li === lineIdx ? colIdx : 0; ci < line.length; ci += 1) {
      const c = line[ci]
      if (quote) {
        text += c
        if (quote === '"' && c === '\\') {
          text += line[ci + 1] ?? ''
          ci += 1
        } else if (c === quote) {
          if (quote === "'" && line[ci + 1] === "'") {
            text += "'"
            ci += 1
          } else {
            quote = null
          }
        }
        continue
      }
      if (c === '"' || c === "'") {
        quote = c
        text += c
        continue
      }
      if (c === '[' || c === '{') depth += 1
      if (c === ']' || c === '}') depth -= 1
      text += c
      if (depth === 0) return { text, endLine: li, endCol: ci }
    }
    text += '\n'
  }
  throw new Error('unterminated flow collection')
}

function normRow(value, line) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { row: null, error: `insert row is not a mapping (line ${line})` }
  }
  const idVal = value.id
  const nameVal = value.name
  const id = typeof idVal === 'string' ? idVal : idVal === undefined || idVal === null ? '' : String(idVal)
  const name = typeof nameVal === 'string' ? nameVal : nameVal === undefined || nameVal === null ? '' : String(nameVal)
  return { row: { id, name, line } }
}

/**
 * Parse a cordis patch file.
 * @returns {{ topLevelArray: boolean, inserts: Array<{id:string,name:string,line:number}>,
 *             rowErrors: string[], error?: string }}
 */
function parsePatchFile(text) {
  const rawLines = String(text).replace(/\r\n?/g, '\n').split('\n')
  const lines = []
  const stripped = rawLines.map(stripYamlComment)
  for (let idx = 0; idx < stripped.length; idx += 1) {
    const raw = stripped[idx]
    if (raw.trim() === '') continue
    const trimmed = raw.trim()
    if (trimmed === '---' || trimmed === '...' || trimmed.startsWith('%YAML') || trimmed.startsWith('%TAG')) continue
    const indent = raw.length - raw.trimStart().length
    lines.push({ idx, raw, indent, text: raw.trimStart(), trimmed })
  }
  const out = { topLevelArray: false, inserts: [], rowErrors: [] }
  if (lines.length === 0) {
    out.error = 'patch file is empty or comments-only (the pinned launcher fails boot on an empty layer)'
    return out
  }
  const first = lines[0]
  if (first.text.startsWith('[')) {
    // Top-level flow sequence.
    try {
      const flow = collectFlow(rawLines, first.idx, first.indent)
      const parsed = parseFlow(flow.text)
      if (!Array.isArray(parsed)) {
        out.error = 'top-level flow value is not a sequence'
        return out
      }
      out.topLevelArray = true
      for (const item of parsed) {
        if (item && typeof item === 'object' && !Array.isArray(item) && Object.hasOwn(item, 'insert')) {
          const ins = item.insert
          if (!Array.isArray(ins)) {
            out.error = 'insert entry is not a sequence of rows'
            continue
          }
          for (const r of ins) {
            const { row, error } = normRow(r, first.idx + 1)
            if (error) out.rowErrors.push(error)
            else out.inserts.push(row)
          }
        }
      }
      return out
    } catch (err) {
      out.error = `cannot parse top-level flow sequence: ${err.message}`
      return out
    }
  }
  if (!(first.text === '-' || first.text.startsWith('- '))) {
    out.error = 'top-level YAML value is not a sequence (a patch file must be a list of patch entries, e.g. "- insert:")'
    return out
  }
  out.topLevelArray = true
  const baseIndent = first.indent

  const handleRows = (rows) => {
    for (const r of rows) {
      const { row, error } = normRow(r.value, r.line)
      if (error) out.rowErrors.push(error)
      else out.inserts.push(row)
    }
  }

  for (let li = 0; li < lines.length; li += 1) {
    const line = lines[li]
    if (line.indent !== baseIndent) continue
    if (!(line.text === '-' || line.text.startsWith('- '))) continue
    // Content after the "- " marker, with its column in the raw line.
    let content = line.text.slice(1)
    let contentCol = line.indent + 1
    while (content.startsWith(' ')) {
      content = content.slice(1)
      contentCol += 1
    }
    if (content === '') continue // "-" alone followed by mapping keys: not supported for insert detection
    if (content.startsWith('{')) {
      // Flow mapping as a top-level item: "- { insert: [...] }"
      try {
        const flow = collectFlow(rawLines, line.idx, contentCol)
        const parsed = parseFlow(flow.text)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.hasOwn(parsed, 'insert')) {
          if (!Array.isArray(parsed.insert)) {
            out.error = `insert entry is not a sequence (line ${line.idx + 1})`
          } else {
            handleRows(parsed.insert.map((value) => ({ value, line: line.idx + 1 })))
          }
        }
      } catch (err) {
        out.error = `cannot parse flow mapping at line ${line.idx + 1}: ${err.message}`
      }
      continue
    }
    const keyMatch = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(content)
    if (!keyMatch) continue
    const key = keyMatch[1]
    const restRaw = keyMatch[2]
    if (key !== 'insert') continue
    const rest = restRaw.trim()
    if (rest.startsWith('[')) {
      // Inline flow sequence after "insert:".
      const bracketCol = line.raw.indexOf('[', contentCol)
      if (bracketCol < 0) {
        out.error = `cannot locate "[" for insert at line ${line.idx + 1}`
        continue
      }
      try {
        const flow = collectFlow(rawLines, line.idx, bracketCol)
        const parsed = parseFlow(flow.text)
        if (!Array.isArray(parsed)) {
          out.error = `insert value is not a sequence at line ${line.idx + 1}`
          continue
        }
        handleRows(parsed.map((value) => ({ value, line: line.idx + 1 })))
      } catch (err) {
        out.error = `cannot parse flow sequence for insert at line ${line.idx + 1}: ${err.message}`
      }
      continue
    }
    if (rest !== '') {
      // Block mapping under insert: not a valid sequence of rows.
      out.error = `insert at line ${line.idx + 1} is not a block sequence of rows`
      continue
    }
    // Block sequence of rows nested under "insert:".
    // Find the first row line at indent > baseIndent.
    let ri = li + 1
    while (ri < lines.length && lines[ri].indent <= baseIndent) ri += 1 // next top-level item or EOF: no rows
    if (ri >= lines.length || !(lines[ri].text === '-' || lines[ri].text.startsWith('- '))) {
      out.error = `insert at line ${line.idx + 1} has no nested sequence rows`
      continue
    }
    const rowIndent = lines[ri].indent
    if (rowIndent <= baseIndent) {
      out.error = `insert at line ${line.idx + 1} has no indented sequence rows`
      continue
    }
    while (ri < lines.length) {
      const rowLine = lines[ri]
      if (rowLine.indent < rowIndent) break
      if (rowLine.indent !== rowIndent || !(rowLine.text === '-' || rowLine.text.startsWith('- '))) break
      let rowContent = rowLine.text.slice(1)
      let rowKeyCol = rowIndent + 1
      while (rowContent.startsWith(' ')) {
        rowContent = rowContent.slice(1)
        rowKeyCol += 1
      }
      if (rowContent.startsWith('{')) {
        try {
          const flow = collectFlow(rawLines, rowLine.idx, rowKeyCol)
          const parsed = parseFlow(flow.text)
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            out.inserts.push({
              id: parsed.id === undefined || parsed.id === null ? '' : String(parsed.id),
              name: parsed.name === undefined || parsed.name === null ? '' : String(parsed.name),
              line: rowLine.idx + 1,
            })
          } else {
            out.rowErrors.push(`insert row at line ${rowLine.idx + 1} is not a mapping`)
          }
        } catch (err) {
          out.rowErrors.push(`cannot parse flow insert row at line ${rowLine.idx + 1}: ${err.message}`)
        }
        ri += 1
        continue
      }
      const row = { id: '', name: '', line: rowLine.idx + 1 }
      const takeField = (contentText) => {
        const km = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(contentText)
        if (!km) return
        if (km[1] === 'id') row.id = parseScalar(km[2])
        else if (km[1] === 'name') row.name = parseScalar(km[2])
      }
      if (rowContent !== '') takeField(rowContent)
      ri += 1
      while (ri < lines.length) {
        const cont = lines[ri]
        if (cont.indent <= rowIndent) break
        if (cont.indent === rowKeyCol) takeField(cont.text)
        ri += 1
      }
      out.inserts.push(row)
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function isFile(p) {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}

function realOrResolved(p) {
  try {
    return realpathSync(p)
  } catch {
    return resolve(p)
  }
}

function safeResolveFile(baseDir, target) {
  if (typeof target !== 'string' || target.trim() === '') return { error: 'not a non-empty string path' }
  const abs = isAbsolute(target) ? target : resolve(baseDir, target)
  return { abs }
}

/** Resolve the "." entry of package.json exports under Node ESM conditions. */
function pickExport(value, conditions = ['node', 'import', 'default']) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    for (const item of value) {
      const t = pickExport(item, conditions)
      if (t) return t
    }
    return undefined
  }
  if (typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (conditions.includes(key)) {
        const t = pickExport(value[key], conditions)
        if (t) return t
      }
    }
  }
  return undefined
}

function rootExportTarget(exportsField) {
  if (exportsField === undefined || exportsField === null) return { present: false }
  if (typeof exportsField === 'string') return { present: true, target: exportsField }
  if (Array.isArray(exportsField)) {
    const target = pickExport(exportsField)
    return target ? { present: true, target } : { present: false, reason: 'exports array has no resolvable target' }
  }
  if (typeof exportsField === 'object') {
    const keys = Object.keys(exportsField)
    const hasSubpathKeys = keys.some((k) => k.startsWith('.'))
    if (hasSubpathKeys) {
      if (!Object.hasOwn(exportsField, '.')) return { present: false, reason: 'exports has no "." entry (host entry is exports["."])' }
      const target = pickExport(exportsField['.'])
      return target
        ? { present: true, target }
        : { present: false, reason: 'exports["."] has no string target for conditions node/import/default' }
    }
    // Conditional root export: { types, import, default } without subpath keys.
    const target = pickExport(exportsField)
    return target ? { present: true, target, implicitRoot: true } : { present: false, reason: 'exports has no resolvable root target' }
  }
  return { present: false, reason: `exports has unsupported type ${typeof exportsField}` }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2)
  if (args.length !== 1 || args[0] === '-h' || args[0] === '--help') {
    console.error('usage: node research/aios-plugin-pilot/check-spec.mjs <pluginDir>')
    process.exit(2)
  }
  const pluginDirArg = args[0]
  const pluginDir = resolve(process.cwd(), pluginDirArg)
  const isDir = (() => {
    try {
      return statSync(pluginDir).isDirectory()
    } catch {
      return false
    }
  })()
  if (!isDir) {
    fail('plugin.dir', `not a directory: ${pluginDir}`)
    printReport(pluginDir)
    process.exit(1)
  }
  const pkgPath = resolve(pluginDir, 'package.json')

  // --- package.json ------------------------------------------------------
  let pkg = null
  if (!isFile(pkgPath)) {
    fail('package.json', `missing: ${pkgPath}`)
    printReport(pluginDir)
    process.exit(1)
  }
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    if (pkg === null || typeof pkg !== 'object' || Array.isArray(pkg)) throw new Error('top-level JSON value is not an object')
    pass('package.json', `valid JSON object (${pkgPath})`)
  } catch (err) {
    fail('package.json', `cannot parse ${pkgPath}: ${err.message}`)
    printReport(pluginDir)
    process.exit(1)
  }

  // --- identity / basic fields ------------------------------------------
  if (typeof pkg.name === 'string' && pkg.name.trim() !== '') pass('package.name', JSON.stringify(pkg.name))
  else fail('package.name', 'must be a non-empty string (npm package name used by the bundle row / loader)')

  const pkgVersion = typeof pkg.version === 'string' ? parseVersion(pkg.version) : null
  if (pkgVersion) pass('package.version', JSON.stringify(pkg.version))
  else fail('package.version', `must be a SemVer string, got ${JSON.stringify(pkg.version)}`)

  if (pkg.type === 'module') pass('package.type', 'type: "module" (ESM host entry)')
  else fail('package.type', `must be "module", got ${JSON.stringify(pkg.type)}`)

  // --- engines.dsh -------------------------------------------------------
  const engines = pkg.engines
  if (engines === null || typeof engines !== 'object' || Array.isArray(engines)) {
    fail('engines.dsh', 'package.json engines object is missing or not an object')
  } else if (typeof engines.dsh !== 'string' || engines.dsh.trim() === '') {
    fail('engines.dsh', 'must be a non-empty SemVer range string, e.g. ">=0.2.1-rc.5 <0.3.0"')
  } else {
    const sat = satisfies(PINNED_DSH_VERSION, engines.dsh)
    if (!sat.ok) {
      fail('engines.dsh', `invalid range ${JSON.stringify(engines.dsh)}: ${sat.error}`)
    } else if (!sat.value) {
      fail('engines.dsh', `range ${JSON.stringify(engines.dsh)} does NOT include pinned DSH ${PINNED_DSH_VERSION} (the pinned launcher denies/skips incompatible plugins)`)
    } else {
      pass('engines.dsh', `range ${JSON.stringify(engines.dsh)} includes ${PINNED_DSH_VERSION} (includePrerelease: true)`)
      const broad = satisfies('0.4.0-rc.1', engines.dsh)
      if (broad.ok && broad.value) {
        warn('engines.dsh.bounded', `range ${JSON.stringify(engines.dsh)} also matches DSH 0.4.0-rc.1; the pilot contract targets 0.2.1-rc.5 only — an upper bound like <0.3.0 is recommended`)
      }
      if (typeof engines.node !== 'string' || engines.node.trim() === '') {
        warn('engines.node', 'not declared (optional for the pilot contract; FlowGate pins "^22.19.0 || >=24.0.0")')
      } else {
        pass('engines.node', `declared ${JSON.stringify(engines.node)}`)
      }
    }
  }

  // --- dsh manifest ------------------------------------------------------
  const dsh = pkg.dsh
  if (dsh === null || typeof dsh !== 'object' || Array.isArray(dsh)) {
    fail('dsh', 'package.json dsh object is missing or not an object')
  }
  const dshObj = dsh !== null && typeof dsh === 'object' && !Array.isArray(dsh) ? dsh : {}

  if (dshObj.manifestVersion === 1) pass('dsh.manifestVersion', '=== 1')
  else fail('dsh.manifestVersion', `must be the number 1, got ${JSON.stringify(dshObj.manifestVersion)}`)

  // dsh.client is optional for a host-only plugin. Validate only if present.
  if (dshObj.client === undefined) {
    pass('dsh.client', 'absent — OK: dsh.client is not required for a host-only plugin')
  } else if (dshObj.client === null || typeof dshObj.client !== 'object' || Array.isArray(dshObj.client)) {
    warn('dsh.client', 'present but not an object; host-only contract still satisfied (ignored by the host check)')
  } else {
    const bad = []
    if (typeof dshObj.client.platform !== 'string' || dshObj.client.platform === '') bad.push('platform must be a non-empty string')
    for (const k of ['inject', 'external']) {
      if (dshObj.client[k] !== undefined && (!Array.isArray(dshObj.client[k]) || dshObj.client[k].some((v) => typeof v !== 'string'))) bad.push(`${k} must be a string array`)
    }
    if (dshObj.client.immediately !== undefined && typeof dshObj.client.immediately !== 'boolean') bad.push('immediately must be a boolean')
    if (bad.length === 0) {
      pass('dsh.client', `present and well-formed (platform=${JSON.stringify(dshObj.client.platform)}); not required by host-only contract, and exports["./client"] is not checked`)
    } else {
      warn('dsh.client', `present but malformed: ${bad.join('; ')} (host-only contract still satisfied)`)
    }
  }

  // --- dsh.bundle.patch --------------------------------------------------
  const bundle = dshObj.bundle
  let patchSpecs = []
  if (bundle === null || typeof bundle !== 'object' || Array.isArray(bundle)) {
    fail('dsh.bundle.patch', 'dsh.bundle object with "patch" is missing')
  } else if (typeof bundle.patch === 'string') {
    patchSpecs = [bundle.patch]
  } else if (Array.isArray(bundle.patch) && bundle.patch.length > 0 && bundle.patch.every((p) => typeof p === 'string')) {
    patchSpecs = bundle.patch
  } else {
    fail('dsh.bundle.patch', `must be a non-empty string or array of strings, got ${JSON.stringify(bundle.patch)}`)
  }
  const patchFiles = [] // { spec, abs, rows... }
  if (patchSpecs.length > 0) {
    const problems = []
    for (const spec of patchSpecs) {
      if (spec.trim() === '') {
        problems.push('empty patch path')
        continue
      }
      if (isAbsolute(spec)) {
        problems.push(`${JSON.stringify(spec)} is absolute; the contract requires paths relative to the package root`)
        continue
      }
      const abs = resolve(pluginDir, spec)
      const relCheck = relative(realOrResolved(pluginDir), realOrResolved(abs))
      if (relCheck.startsWith('..') || isAbsolute(relCheck)) {
        problems.push(`${JSON.stringify(spec)} escapes the package root`)
        continue
      }
      if (!isFile(abs)) {
        problems.push(`${JSON.stringify(spec)} → missing file ${abs}`)
        continue
      }
      patchFiles.push({ spec, abs })
    }
    if (problems.length === 0) {
      pass('dsh.bundle.patch', `${patchSpecs.length} bundle patch file(s) exist relative to package root: ${patchSpecs.map((p) => JSON.stringify(p)).join(', ')}`)
    } else {
      fail('dsh.bundle.patch', problems.join('; '))
    }
  }

  // --- main && exports["."] ---------------------------------------------
  let mainAbs = null
  if (typeof pkg.main !== 'string' || pkg.main.trim() === '') {
    fail('main', `must be a non-empty string host entry path, got ${JSON.stringify(pkg.main)}`)
  } else {
    const resolved = safeResolveFile(pluginDir, pkg.main)
    const abs = resolved.abs
    const relCheck = relative(realOrResolved(pluginDir), realOrResolved(abs))
    if (relCheck.startsWith('..') || isAbsolute(relCheck)) {
      fail('main', `${JSON.stringify(pkg.main)} escapes the package root`)
    } else if (!isFile(abs)) {
      fail('main', `${JSON.stringify(pkg.main)} → host entry file does not exist (${abs})`)
    } else {
      mainAbs = abs
      pass('main', `${JSON.stringify(pkg.main)} → ${abs}`)
    }
  }

  let exportAbs = null
  const rootTarget = rootExportTarget(pkg.exports)
  if (!rootTarget.present) {
    fail('exports["."]', rootTarget.reason ?? 'missing exports["."] (host entry must be declared via main and exports["."])')
  } else {
    const resolved = safeResolveFile(pluginDir, rootTarget.target)
    const abs = resolved.abs
    const relCheck = relative(realOrResolved(pluginDir), realOrResolved(abs))
    if (relCheck.startsWith('..') || isAbsolute(relCheck)) {
      fail('exports["."]', `${JSON.stringify(rootTarget.target)} escapes the package root`)
    } else if (!isFile(abs)) {
      fail('exports["."]', `${JSON.stringify(rootTarget.target)} → target file does not exist (${abs})`)
    } else {
      exportAbs = abs
      const note = rootTarget.implicitRoot ? ' (conditional root export)' : ''
      pass('exports["."]', `${JSON.stringify(rootTarget.target)}${note} → ${abs}`)
      if (mainAbs && realOrResolved(mainAbs) !== realOrResolved(abs)) {
        warn('main.exports.match', `main resolves to ${mainAbs} but exports["."] resolves to ${abs}; both are host-entry declarations and should agree`)
      }
    }
  }

  // --- cordis.patch.yml / bundle patch content --------------------------
  let insertRows = []
  if (patchFiles.length > 0) {
    const arrayErrors = []
    const rowErrors = []
    const seenPatch = []
    for (const pf of patchFiles) {
      let text
      try {
        text = readFileSync(pf.abs, 'utf8')
      } catch (err) {
        arrayErrors.push(`${pf.spec}: cannot read (${err.message})`)
        continue
      }
      const parsed = parsePatchFile(text)
      seenPatch.push(`${pf.spec}: ${parsed.inserts.length} insert row(s)`)
      if (parsed.error) arrayErrors.push(`${pf.spec}: ${parsed.error}`)
      if (!parsed.topLevelArray) {
        arrayErrors.push(`${pf.spec}: top level is not a YAML array of patch entries`)
      }
      for (const e of parsed.rowErrors) rowErrors.push(`${pf.spec}: ${e}`)
      for (const r of parsed.inserts) insertRows.push({ ...r, patchAbs: pf.abs, patchSpec: pf.spec })
    }
    if (arrayErrors.length === 0) {
      pass('bundle.patch.array', `top-level YAML array(s) parsed: ${seenPatch.join('; ')}`)
    } else {
      fail('bundle.patch.array', arrayErrors.join('; '))
    }
    if (rowErrors.length > 0) {
      fail('bundle.patch.insert', rowErrors.join('; '))
    } else if (insertRows.length === 0) {
      fail('bundle.patch.insert', `no insert row with id/name found in bundle patch file(s) ${patchSpecs.map((p) => JSON.stringify(p)).join(', ')}`)
    } else {
      const badRows = insertRows.filter((r) => r.id.trim() === '' || r.name.trim() === '')
      if (badRows.length > 0) {
        fail('bundle.patch.insert', `insert row(s) missing id/name: ${badRows.map((r) => `line ${r.line} (id=${JSON.stringify(r.id)}, name=${JSON.stringify(r.name)})`).join('; ')}`)
      } else {
        pass('bundle.patch.insert', `insert row(s) with id/name: ${insertRows.map((r) => `{ id: ${JSON.stringify(r.id)}, name: ${JSON.stringify(r.name)} }`).join(', ')}`)
        // Informational: does any inserted row mount this package's host entry?
        const matches = insertRows.some((r) => {
          if (typeof pkg.name === 'string' && r.name === pkg.name) return true
          let candidate = null
          if (r.name.startsWith('file://')) {
            try {
              candidate = fileURLToPath(r.name)
            } catch {
              candidate = null
            }
          } else if (r.name.startsWith('.') || isAbsolute(r.name)) {
            candidate = isAbsolute(r.name) ? r.name : resolve(dirname(r.patchAbs), r.name)
          }
          if (candidate === null) return false
          const rc = realOrResolved(candidate)
          if (mainAbs && rc === realOrResolved(mainAbs)) return true
          if (exportAbs && rc === realOrResolved(exportAbs)) return true
          return false
        })
        if (!matches) {
          warn('bundle.patch.self', `no insert row names this package (${JSON.stringify(pkg.name)}) or resolves to its host entry; the bundle layer may not mount this plugin by itself (allowed only if a profile patch inserts it)`)
        } else {
          pass('bundle.patch.self', 'an insert row names this package or resolves to its host entry')
        }
      }
    }
  }

  // --- host entry: dynamic import + exports ------------------------------
  if (mainAbs === null) {
    skip('host.import', 'host entry file is missing (see main check)')
    skip('host.exports.name', 'not runnable without a host entry')
    skip('host.exports.apply', 'not runnable without a host entry')
    skip('host.exports.inject', 'not runnable without a host entry')
  } else {
    let ns = null
    try {
      const url = pathToFileURL(mainAbs).href
      let timer
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`dynamic import timed out after ${IMPORT_TIMEOUT_MS} ms`)), IMPORT_TIMEOUT_MS)
        if (typeof timer.unref === 'function') timer.unref()
      })
      try {
        ns = await Promise.race([import(url), timeout])
      } finally {
        clearTimeout(timer)
      }
      pass('host.import', `dynamically imported ${mainAbs}`)
    } catch (err) {
      const detail = err && err.message ? err.message : String(err)
      fail('host.import', `dynamic import of ${mainAbs} failed: ${detail}`)
    }
    if (ns === null) {
      skip('host.exports.name', 'host entry did not import')
      skip('host.exports.apply', 'host entry did not import')
      skip('host.exports.inject', 'host entry did not import')
    } else {
      // Accept the named-export Cordis shape (name/inject/apply) and the
      // default-export object shape ({ name, inject, apply }).
      let def = ns.default
      if (def && typeof def === 'object' && !Array.isArray(def)) {
        // CommonJS interop can nest the object under default.default.
        if (def.name === undefined && def.apply === undefined && def.default && typeof def.default === 'object') def = def.default
      }
      const defObj = def && typeof def === 'object' && !Array.isArray(def) ? def : null
      const exportName = ns.name !== undefined ? ns.name : defObj?.name
      const exportApply = ns.apply !== undefined ? ns.apply : defObj?.apply
      const exportInject = ns.inject !== undefined ? ns.inject : defObj?.inject
      const source = ns.name !== undefined || ns.apply !== undefined ? 'named' : 'default-object'

      if (typeof exportName === 'string' && exportName.trim() !== '') {
        pass('host.exports.name', `name = ${JSON.stringify(exportName)} (${source} export)`)
        if (typeof pkg.name === 'string' && exportName !== pkg.name) {
          warn('host.exports.name.match', `export name ${JSON.stringify(exportName)} differs from package name ${JSON.stringify(pkg.name)} (Cordis name is display metadata; FlowGate uses the package name)`)
        }
      } else {
        fail('host.exports.name', `host entry must export a non-empty string "name" (named export or default object), got ${JSON.stringify(exportName)}`)
      }

      if (typeof exportApply === 'function') {
        pass('host.exports.apply', `apply is a function (${source} export)`)
      } else {
        fail('host.exports.apply', `host entry must export an "apply" function (named export or default object), got ${typeof exportApply}`)
      }

      if (exportInject === undefined) {
        pass('host.exports.inject', 'inject is absent (allowed: no hard service dependency)')
      } else if (Array.isArray(exportInject) && exportInject.every((s) => typeof s === 'string')) {
        pass('host.exports.inject', `inject = ${JSON.stringify(exportInject)}`)
      } else {
        fail('host.exports.inject', `inject must be absent or an array of service-name strings, got ${JSON.stringify(exportInject)}`)
      }
    }
  }

  printReport(pluginDir)
  process.exitCode = failed === 0 ? 0 : 1
}

main().catch((err) => {
  console.error(`check-spec: internal error: ${err && err.stack ? err.stack : err}`)
  process.exitCode = 1
})
