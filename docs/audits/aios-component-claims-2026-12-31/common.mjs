// Shared, pure helpers for the AI OS component claims register (research stage).
// Used by build-register.mjs and verify-register.mjs so authoring, anchors, census,
// DSH index scanning and slot attribution follow one definition.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))
export const REPO = path.resolve(HERE, '..', '..', '..')
export const AUDIT_REL = 'docs/audits/aios-component-claims-2026-12-31'
export const INVENTORY_REL = 'docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json'
export const PIN_ROOT_ENV = 'DSH_PINNED_SOURCE'
// Local checkout default only; never written into generated artifacts (they use the logical pin ref).
export const PIN_DEFAULT = 'C:/Apps/ai-os-bundle/repos/deepseek-harness'

export const MIN_NEEDLE = 12
export const DECISIONS = new Set(['reuse-dsh', 'adapt-via-slot', 'retire-aios-duplicate', 'keep-aios-extension', 'owner-decision'])
export const MATCHES = new Set(['exact', 'closest', 'compose', 'none', 'already-native'])
export const METHODS = new Set(['runtime-probe', 'dom-snapshot', 'screenshot-diff', 'token-audit', 'test', 'code-inspection', 'owner-signoff'])
export const TODAY_STATES = new Set(['works', 'partial', 'custom-duplicate', 'missing'])
export const CURRENT_STATUSES = new Set(['current-works', 'partial', 'gap'])
export const INTENT_TARGET_STATUSES = new Set(['target', 'current-works'])
// Flows may declare gap/partial target_status ONLY as an explicit owner waiver (OWNER-<flow>.json at completion).
export const FLOW_TARGET_STATUSES = new Set(['target', 'current-works', 'gap', 'partial'])
export const LABELS = new Set(['SOURCE-ANCHORED', 'INFERRED', 'UNKNOWN'])
export const EVIDENCE_LABEL_LEGACY = 'VERIFIED'

// Verification-record staleness binding: the working-tree evidence inputs whose hashes/fingerprint a
// verification record must match. (Verification records/artifacts themselves are not part of the fingerprint.)
export const EVIDENCE_INPUTS = [
  'client.js', 'index.js',
  'docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json',
  'docs/audits/aios-component-claims-2026-12-31/data-claims-shell.mjs',
  'docs/audits/aios-component-claims-2026-12-31/data-claims-chat.mjs',
  'docs/audits/aios-component-claims-2026-12-31/data-claims-apps.mjs',
  'docs/audits/aios-component-claims-2026-12-31/data-intents-flows.mjs',
  'docs/audits/aios-component-claims-2026-12-31/dsh-component-index.json',
]
export const SOURCE_FILES = ['client.js', 'index.js']

// The true top-level React component census of client.js at the audited commit:
// 42 4-space `function`/`async function` declarations + 1 React class component (DesktopBoundary).
// Any arrow/memo/forwardRef/context/exported component form is counted separately and fails the
// asserted census until the register is updated deliberately.
export const EXPECTED_CENSUS = { functions: 42, classes: 1, total: 43 }

// ALL pinned DSH 0.4.0-rc.1 experimental packages with client sources (13 client-ui-* packages plus
// inspector, liveshare, session-auto-resume, session-inspector, timeline, webworker-runtime = 19).
// derivePinIndex scans the pin for any further experimental package with src/client or a client-ui
// name and FAILS CLOSED if one is not listed here.
export const EXPERIMENTAL_PACKAGES = [
  { dir: 'client-ui-claude-code-mods', key: 'experimental/client-ui-claude-code-mods', name: '@deepseek-ai/dsh-experimental-client-ui-claude-code-mods' },
  { dir: 'client-ui-connectors', key: 'experimental/client-ui-connectors', name: '@deepseek-ai/dsh-client-ui-connectors' },
  { dir: 'client-ui-cot-translation', key: 'experimental/client-ui-cot-translation', name: '@deepseek-ai/dsh-experimental-client-ui-cot-translation' },
  { dir: 'client-ui-exec-host', key: 'experimental/client-ui-exec-host', name: '@deepseek-ai/dsh-client-ui-exec-host' },
  { dir: 'client-ui-forge', key: 'experimental/client-ui-forge', name: '@deepseek-ai/dsh-experimental-client-ui-forge' },
  { dir: 'client-ui-im-connector', key: 'experimental/client-ui-im-connector', name: '@deepseek-ai/dsh-client-ui-im-connector' },
  { dir: 'client-ui-office-frame-forwarding', key: 'experimental/client-ui-office-frame-forwarding', name: '@deepseek-ai/dsh-client-ui-office-frame-forwarding' },
  { dir: 'client-ui-read-aloud', key: 'experimental/client-ui-read-aloud', name: '@deepseek-ai/dsh-client-ui-read-aloud' },
  { dir: 'client-ui-sidechat', key: 'experimental/client-ui-sidechat', name: '@deepseek-ai/dsh-client-ui-sidechat' },
  { dir: 'client-ui-slot-inspector', key: 'experimental/client-ui-slot-inspector', name: '@deepseek-ai/dsh-client-ui-slot-inspector' },
  { dir: 'client-ui-stats', key: 'experimental/client-ui-stats', name: '@deepseek-ai/dsh-experimental-client-ui-stats' },
  { dir: 'client-ui-voice-input', key: 'experimental/client-ui-voice-input', name: '@deepseek-ai/dsh-experimental-client-ui-voice-input' },
  { dir: 'client-ui-worktree', key: 'experimental/client-ui-worktree', name: '@deepseek-ai/dsh-client-ui-worktree' },
  { dir: 'inspector', key: 'experimental/inspector', name: '@deepseek-ai/dsh-experimental-inspector' },
  { dir: 'liveshare', key: 'experimental/liveshare', name: '@deepseek-ai/dsh-experimental-liveshare' },
  { dir: 'session-auto-resume', key: 'experimental/session-auto-resume', name: '@deepseek-ai/dsh-session-auto-resume' },
  { dir: 'session-inspector', key: 'experimental/session-inspector', name: '@deepseek-ai/dsh-experimental-session-inspector' },
  { dir: 'timeline', key: 'experimental/timeline', name: '@deepseek-ai/dsh-timeline' },
  { dir: 'webworker-runtime', key: 'experimental/webworker-runtime', name: '@deepseek-ai/dsh-experimental-webworker-runtime' },
]

// Negative/absence claims that must carry explicit, re-checked `absence` assertions.
export const EXPECTED_ABSENCE_CLAIMS = ['OC-14', 'OC-15', 'OC-16', 'AP-16']

export const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex')
export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
export const pinRoot = () => process.env[PIN_ROOT_ENV] || PIN_DEFAULT

// Read the checked-out commit straight from the checkout's git metadata (equivalent to
// `git -C <pin> rev-parse HEAD`, but without spawning a process). Throws when unreadable.
export function readGitHead(workDir) {
  let gitDir = path.join(workDir, '.git')
  if (!fs.existsSync(gitDir)) throw new Error('.git not found')
  if (fs.statSync(gitDir).isFile()) {
    const m = fs.readFileSync(gitDir, 'utf8').match(/^gitdir:\s*(.+)$/m)
    if (!m) throw new Error('.git file has no gitdir')
    gitDir = path.resolve(workDir, m[1].trim())
  }
  const headFile = path.join(gitDir, 'HEAD')
  let head = fs.readFileSync(headFile, 'utf8').trim()
  if (head.startsWith('ref:')) {
    const ref = head.slice(4).trim()
    const refFile = path.join(gitDir, ref)
    if (fs.existsSync(refFile)) {
      head = fs.readFileSync(refFile, 'utf8').trim()
    } else {
      const packed = path.join(gitDir, 'packed-refs')
      if (!fs.existsSync(packed)) throw new Error('ref ' + ref + ' not found (no loose ref or packed-refs)')
      const hit = fs.readFileSync(packed, 'utf8').split(/\r?\n/).map((l) => l.trim()).find((l) => l.endsWith(' ' + ref))
      if (!hit) throw new Error('ref ' + ref + ' not found in packed-refs')
      head = hit.split(/\s+/)[0]
    }
  }
  if (!/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(head)) throw new Error('HEAD is not a commit sha: ' + JSON.stringify(head))
  return head
}

// ---------------------------------------------------------------------------
// Verification-record staleness binding (R-03).
// - subject_sha256: canonical definition of the claim/flow/intent being verified.
// - source_sha256: current client.js and index.js contents (both are cited as evidence).
// - code_revision.git_head: must equal the repository HEAD (readGitHead(REPO)); a fake sha fails.
// - code_revision.worktree_diff_sha256: a REAL recomputable worktree fingerprint over EVIDENCE_INPUTS
//   (not a literal `git diff`; no fake format-only value is accepted).
// ---------------------------------------------------------------------------
export function sourceHashes(repoRoot = REPO) {
  const out = {}
  for (const rel of SOURCE_FILES) out[rel] = sha256(fs.readFileSync(path.join(repoRoot, rel), 'utf8'))
  return out
}

export function worktreeFingerprint(repoRoot = REPO) {
  const rows = []
  for (const rel of EVIDENCE_INPUTS) {
    let h = 'MISSING'
    try { h = sha256(fs.readFileSync(path.resolve(repoRoot, rel))) } catch (e) { h = 'MISSING' }
    rows.push(rel + '\t' + h)
  }
  return sha256(rows.join('\n'))
}

export function subjectDefinition(kind, subject) {
  if (kind === 'claim') {
    return {
      id: subject.id, area: subject.area, name: subject.name, aios_symbols: subject.aios_symbols,
      aios_evidence: subject.aios_evidence, claim: subject.claim, dsh: subject.dsh, decision: subject.decision,
      action: subject.action, acceptance: subject.acceptance, evidence_label: subject.evidence_label,
      owner_decision_required: subject.owner_decision_required, structural_gap: subject.structural_gap,
      absence: subject.absence,
    }
  }
  if (kind === 'flow') {
    return {
      id: subject.id, name: subject.name, status: subject.status, target_status: subject.target_status,
      owner_gate: subject.owner_gate === true, purpose: subject.purpose, nodes: subject.nodes, steps: subject.steps,
      gaps: subject.gaps, check: subject.check,
    }
  }
  if (kind === 'intent') {
    return {
      id: subject.id, intent: subject.intent, trigger: subject.trigger, surface: subject.surface,
      status: subject.status, target_status: subject.target_status, components: subject.components, slots: subject.slots,
      dsh: subject.dsh, current: subject.current, target: subject.target, check: subject.check,
    }
  }
  throw new Error('unknown subject kind ' + kind)
}

export function subjectSha256(kind, subject) {
  return sha256(JSON.stringify(subjectDefinition(kind, subject)))
}

// Generalized I0 / screenshot-diff artifact roles. Every screenshot-diff verification record must
// carry role-tagged artifacts: a before screenshot, an after screenshot and a region diff/report.
// Owner-gated subjects additionally require the OWNER record's evidence_refs to point at them.
export const SCREENSHOT_ROLES = ['before-screenshot', 'after-screenshot', 'region-diff']
export function requiredArtifactRoles(method) {
  return method === 'screenshot-diff' ? SCREENSHOT_ROLES : []
}

// ---------------------------------------------------------------------------
// Census: top-level React component forms in client.js.
// ---------------------------------------------------------------------------
const CENSUS_PATTERNS = [
  { kind: 'function', re: /^ {4}(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*\(/ },
  { kind: 'function', re: /^ {4}export\s+(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*\(/ },
  { kind: 'class', re: /^ {4}class\s+([A-Z][A-Za-z0-9_$]*)\s+extends\s+(?:React\.)?(?:Pure)?Component\b/ },
  { kind: 'class', re: /^ {4}export\s+class\s+([A-Z][A-Za-z0-9_$]*)\s+extends\s+(?:React\.)?(?:Pure)?Component\b/ },
  { kind: 'memo', re: /^ {4}(?:const|let|var)\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*(?:React\.)?(?:memo|forwardRef)\s*\(/ },
  { kind: 'forwardRef', re: /^ {4}(?:const|let|var)\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*(?:React\.)?forwardRef\s*\(/ },
  { kind: 'context', re: /^ {4}(?:const|let|var)\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*(?:React\.)?createContext\s*\(/ },
  { kind: 'arrow', re: /^ {4}(?:const|let|var)\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*\([^)]*\)\s*=>/ },
  { kind: 'arrow', re: /^ {4}(?:const|let|var)\s+([A-Z][A-Za-z0-9_$]*)\s*=\s*[A-Za-z_$][\w$]*\s*=>/ },
]

export function census(clientLines) {
  const entries = []
  const seen = new Set()
  clientLines.forEach((line, i) => {
    for (const { kind, re } of CENSUS_PATTERNS) {
      const m = line.match(re)
      if (!m) continue
      const key = kind + ':' + m[1] + ':' + (i + 1)
      if (seen.has(key)) continue
      seen.add(key)
      entries.push({ symbol: m[1], kind, line: i + 1, declaration: line.trim() })
    }
  })
  entries.sort((a, b) => a.line - b.line)
  const counts = {
    functions: entries.filter((e) => e.kind === 'function').length,
    classes: entries.filter((e) => e.kind === 'class').length,
    others: entries.filter((e) => !['function', 'class'].includes(e.kind)).length,
    total: entries.length,
  }
  return { entries, counts }
}

export function assertExpectedCensus(counts) {
  const errs = []
  if (counts.functions !== EXPECTED_CENSUS.functions) errs.push(`census: expected ${EXPECTED_CENSUS.functions} top-level React function components, found ${counts.functions}`)
  if (counts.classes !== EXPECTED_CENSUS.classes) errs.push(`census: expected ${EXPECTED_CENSUS.classes} top-level React class component, found ${counts.classes}`)
  if (counts.others !== 0) errs.push(`census: found ${counts.others} other top-level component-like form(s) (arrow/memo/forwardRef/context/exported); claim or record an explicit exception`)
  if (counts.total !== EXPECTED_CENSUS.total) errs.push(`census: expected ${EXPECTED_CENSUS.total} top-level React components, found ${counts.total}`)
  return errs
}

// ---------------------------------------------------------------------------
// DSH index scanning: all 84 inventory client packages + the pinned
// experimental/timeline packages. Deterministic export extraction.
// ---------------------------------------------------------------------------
function walkSourceFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walkSourceFiles(p, acc)
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) acc.push(p)
  }
  return acc
}

// Uppercase exported declarations plus named `export { ... }` re-exports (skip inline type-only names).
export function scanExports(srcDir) {
  const names = new Set()
  for (const file of walkSourceFiles(srcDir)) {
    const text = fs.readFileSync(file, 'utf8')
    for (const m of text.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const)\s+([A-Z][A-Za-z0-9_$]*)/g)) names.add(m[1])
    for (const m of text.matchAll(/export\s+\{([^}]*)\}(?:\s*from\s*['"][^'"]+['"])?/g)) {
      for (const part of m[1].split(',')) {
        const raw = part.trim()
        if (!raw || /^type\s/.test(raw)) continue
        const toks = raw.split(/\s+as\s+/)
        const name = (toks[1] || toks[0] || '').trim()
        if (/^[A-Z][A-Za-z0-9_$]*$/.test(name)) names.add(name)
      }
    }
  }
  return [...names].sort()
}

export function packageSpecs(inventory) {
  const client = (inventory.client_packages || []).map((p) => ({
    key: p.dir, kind: 'client', dir: p.dir, path: 'packages/client/' + p.dir, name: p.name, version_pin: p.version_pin,
  }))
  const experimental = EXPERIMENTAL_PACKAGES.map((e) => ({
    key: e.key, kind: 'experimental', dir: e.dir, path: 'packages/experimental/' + e.dir, name: e.name, version_pin: inventory.revisions?.pin?.root_package_version || null,
  }))
  return [...client, ...experimental].sort((a, b) => a.key.localeCompare(b.key))
}

// Derive the index contents from the pinned checkout. Throws on any missing/unreadable package
// or baseline mismatch so callers fail closed and never write a partial index.
export function derivePinIndex({ pin, inventory, specs }) {
  const errors = []
  const base = inventory.revisions?.pin || {}
  const baseline = {
    git_commit: base.git_commit || null,
    dsh_version: base.root_package_version || null,
    slot_entries: inventory.slots?.counts?.pin?.total ?? null,
    slot_entries_fork: inventory.slots?.counts?.fork?.total ?? null,
    inventory_client_packages: (inventory.client_packages || []).length,
    experimental_packages: EXPERIMENTAL_PACKAGES.length,
  }
  if (!baseline.git_commit) errors.push('inventory.revisions.pin.git_commit missing')
  if (!baseline.dsh_version) errors.push('inventory.revisions.pin.root_package_version missing')
  if (baseline.slot_entries !== 161) errors.push('inventory slots.counts.pin.total expected 161, got ' + baseline.slot_entries)
  if (baseline.slot_entries_fork !== 163) errors.push('inventory slots.counts.fork.total expected 163, got ' + baseline.slot_entries_fork)
  if (baseline.inventory_client_packages !== 84) errors.push('inventory client_packages expected 84, got ' + baseline.inventory_client_packages)
  if (!fs.existsSync(pin) || !fs.statSync(pin).isDirectory()) {
    errors.push(`pinned DSH checkout not found at ${PIN_ROOT_ENV} (or default local pin); refusing to build or verify an index without the pin`)
    return { errors, baseline, packages: null, counts: null }
  }
  let rootPkg = null
  try { rootPkg = readJson(path.join(pin, 'package.json')) } catch (e) { errors.push('cannot read pinned root package.json: ' + e.message) }
  if (rootPkg && rootPkg.version !== baseline.dsh_version) errors.push(`pinned root package version ${rootPkg.version} does not match inventory baseline ${baseline.dsh_version}`)
  // Pin commit must match the inventory baseline; a pin without readable git metadata cannot be checked and fails closed.
  try {
    const head = readGitHead(pin)
    if (head !== baseline.git_commit) errors.push(`pinned checkout HEAD ${head} does not match inventory baseline ${baseline.git_commit}`)
  } catch (e) {
    errors.push('cannot read the pinned checkout git HEAD (' + String(e.message || e).split('\n')[0] + '); refusing to trust an unverified pin')
  }
  // R-06: ALL pinned experimental client-UI packages must be indexed. Any experimental package with
  // src/client (or a client-ui-* directory) that is not in EXPERIMENTAL_PACKAGES fails closed.
  {
    const known = new Set(specs.filter((s) => s.kind === 'experimental').map((s) => s.dir))
    const expRoot = path.join(pin, 'packages', 'experimental')
    if (fs.existsSync(expRoot)) {
      for (const entry of fs.readdirSync(expRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const dir = entry.name
        const hasClient = fs.existsSync(path.join(expRoot, dir, 'src', 'client'))
        if ((hasClient || dir.startsWith('client-ui-')) && !known.has(dir)) {
          errors.push(`unindexed pinned experimental client-UI package: packages/experimental/${dir} (add it to EXPERIMENTAL_PACKAGES)`)
        }
      }
    }
  }
  const packages = {}
  let totalExports = 0
  for (const spec of specs) {
    const pkgDir = path.join(pin, spec.path)
    const srcDir = path.join(pkgDir, 'src')
    if (!fs.existsSync(pkgDir) || !fs.existsSync(srcDir)) { errors.push(`pinned package missing: ${spec.path}/src`); continue }
    let pj = null
    try { pj = readJson(path.join(pkgDir, 'package.json')) } catch (e) { errors.push(`cannot read ${spec.path}/package.json: ${e.message}`); continue }
    if (pj.name !== spec.name) errors.push(`package name mismatch for ${spec.path}: pin has ${pj.name}, expected ${spec.name}`)
    if (spec.version_pin && pj.version !== spec.version_pin) errors.push(`package version mismatch for ${spec.path}: pin has ${pj.version}, expected ${spec.version_pin}`)
    const exports = scanExports(srcDir)
    totalExports += exports.length
    packages[spec.key] = {
      key: spec.key, kind: spec.kind, dir: spec.dir, path: spec.path, name: pj.name || spec.name,
      version_pin: pj.version || null, exports,
    }
  }
  const counts = {
    client_packages_inventory: (inventory.client_packages || []).length,
    client_packages_indexed: Object.values(packages).filter((p) => p.kind === 'client').length,
    experimental_packages_indexed: Object.values(packages).filter((p) => p.kind === 'experimental').length,
    total_packages: Object.keys(packages).length,
    uppercase_exports: totalExports,
  }
  if (counts.client_packages_indexed !== 84) errors.push(`expected 84 indexed client packages, got ${counts.client_packages_indexed}`)
  if (counts.experimental_packages_indexed !== EXPERIMENTAL_PACKAGES.length) errors.push(`expected ${EXPERIMENTAL_PACKAGES.length} indexed experimental/timeline packages, got ${counts.experimental_packages_indexed}`)
  return { errors, baseline, packages, counts }
}

export function pinSlotCatalog(inventory) {
  const all = inventory.slots?.all_slots || []
  const added = new Set(inventory.slots?.delta_pin_to_fork?.added_keys || [])
  const forkKeys = new Set(all.map((s) => s.key))
  const pinKeys = new Set(all.filter((s) => !added.has(s.key)).map((s) => s.key))
  return { pinKeys, forkKeys, added, pinCount: pinKeys.size, forkCount: forkKeys.size }
}

// Package/component -> slot attribution, from inventory registrations + slot metadata.
// Returns:
//  - bySlot: slot -> Set(pkgKey) attributed by registration/declaration/occupant_packages/occupant strings
//  - registered: slot -> Set(pkgKey) attributed by registrations or declared_by_package (package owns the slot)
//  - occupantComponents: slot -> Map(componentName -> Set(pkgKey)) parsed from occupant strings
//    ("<pkg-short> <Component> ..."). Used to tighten attribution: an attribution that exists only via
//    occupant_packages/occupants requires a CITED COMPONENT that actually occupies the slot.
export function buildSlotAttribution(inventory, indexPackages) {
  const bySlot = new Map()
  const registered = new Map()
  const occupantComponents = new Map()
  const add = (slot, pkgKey) => { if (!bySlot.has(slot)) bySlot.set(slot, new Set()); bySlot.get(slot).add(pkgKey) }
  const addReg = (slot, pkgKey) => { if (!registered.has(slot)) registered.set(slot, new Set()); registered.get(slot).add(pkgKey) }
  const addOcc = (slot, comp, pkgKey) => {
    if (!occupantComponents.has(slot)) occupantComponents.set(slot, new Map())
    const m = occupantComponents.get(slot)
    if (!m.has(comp)) m.set(comp, new Set())
    m.get(comp).add(pkgKey)
  }
  const norm = (p) => {
    if (typeof p !== 'string') return null
    if (p.startsWith('packages/client/')) return p.slice('packages/client/'.length)
    if (p.startsWith('packages/experimental/')) return 'experimental/' + p.slice('packages/experimental/'.length)
    return null
  }
  const shortToKey = new Map()
  for (const [key, pkg] of Object.entries(indexPackages || {})) {
    shortToKey.set(pkg.dir, key)
    if (pkg.kind === 'experimental') {
      shortToKey.set('experimental-' + pkg.dir, key)
      shortToKey.set(pkg.name.replace(/^@deepseek-ai\/dsh-(?:experimental-)?/, ''), key)
    }
  }
  const reg = inventory.slots?.registrations?.packages || {}
  for (const [p, slots] of Object.entries(reg)) {
    const k = norm(p)
    if (!k) continue
    for (const s of slots || []) { add(s, k); addReg(s, k) }
  }
  for (const slot of inventory.slots?.all_slots || []) {
    const d = norm(slot.declared_by_package)
    if (d) { add(slot.key, d); addReg(slot.key, d) }
    for (const p of slot.occupant_packages || []) { const k = norm(p); if (k) add(slot.key, k) }
    for (const occ of slot.occupants || []) {
      const tokens = String(occ).split(/\s+/)
      const first = tokens[0]
      const k = shortToKey.get(first)
      if (k) {
        add(slot.key, k)
        if (tokens[1] && /^[A-Z][A-Za-z0-9_$]*$/.test(tokens[1])) addOcc(slot.key, tokens[1], k)
      }
    }
  }
  return { bySlot, registered, occupantComponents }
}

// ---------------------------------------------------------------------------
// Evidence anchors: non-empty/min-length needles, unique or recorded occurrence,
// context hash of the resolved line.
// ---------------------------------------------------------------------------
export function needleError(id, needle) {
  if (typeof needle !== 'string') return `${id}: needle must be a string`
  if (needle.trim().length < MIN_NEEDLE) return `${id}: needle must be at least ${MIN_NEEDLE} non-whitespace characters (got ${JSON.stringify(needle)})`
  if (!/[A-Za-z0-9]/.test(needle)) return `${id}: needle must contain alphanumeric text (got ${JSON.stringify(needle)})`
  return null
}

export function makeNeedleEvidence(id, n, clientLines) {
  const needle = typeof n === 'string' ? n : n && n.needle
  const bad = needleError(id, needle)
  if (bad) throw new Error(bad)
  const occurrenceWanted = n && typeof n === 'object' && n.occurrence != null ? n.occurrence : null
  const from = n && typeof n === 'object' && n.from != null ? n.from : null
  const lines = []
  for (let i = 0; i < clientLines.length; i++) if (clientLines[i].includes(needle)) lines.push(i + 1)
  if (!lines.length) throw new Error(`${id}: needle not found in client.js: ${JSON.stringify(needle)}`)
  let occurrence
  if (occurrenceWanted != null) {
    if (!Number.isInteger(occurrenceWanted) || occurrenceWanted < 1 || occurrenceWanted > lines.length) {
      throw new Error(`${id}: occurrence ${occurrenceWanted} out of range 1..${lines.length} for needle ${JSON.stringify(needle)} (occurrences at lines ${lines.join(', ')})`)
    }
    occurrence = occurrenceWanted
  } else if (lines.length === 1) {
    occurrence = 1
  } else {
    throw new Error(`${id}: ambiguous needle ${JSON.stringify(needle)} occurs ${lines.length} times (lines ${lines.join(', ')}); record occurrence in the data file`)
  }
  const line = lines[occurrence - 1]
  if (from != null && line < from) throw new Error(`${id}: resolved line ${line} is before from=${from} for needle ${JSON.stringify(needle)}`)
  return { path: 'client.js', line, contains: needle, occurrence, context_hash: sha256(clientLines[line - 1]) }
}

export function symbolNeedle(entry) {
  if (entry.kind === 'function') return `function ${entry.symbol}(`
  if (entry.kind === 'class') return `class ${entry.symbol} extends`
  throw new Error(`symbol ${entry.symbol} is a ${entry.kind} component form; add explicit anchor handling before claiming it`)
}

export function resolveClaimEvidence(raw, censusEntries, clientLines) {
  const evidence = []
  for (const sym of raw.symbols || []) {
    const hit = censusEntries.find((e) => e.symbol === sym)
    if (!hit) throw new Error(`${raw.id}: symbol ${sym} is not a top-level React component in client.js (census)`)
    evidence.push(makeNeedleEvidence(raw.id, { needle: symbolNeedle(hit), from: 1 }, clientLines))
  }
  for (const n of raw.needles || []) evidence.push(makeNeedleEvidence(raw.id, n, clientLines))
  if (!evidence.length) throw new Error(`${raw.id}: no AIOS evidence resolved`)
  return evidence
}

// Validate one evidence entry against client.js: needle rules, occurrence index and context hash.
export function checkEvidenceEntry(id, e, clientLines) {
  const errs = []
  if (!e || e.path !== 'client.js') return [`${id}: AIOS evidence must be client.js (got ${e && e.path})`]
  const bad = needleError(id, e.contains)
  if (bad) errs.push(bad)
  const line = Number(e.line)
  if (!Number.isInteger(line) || line < 1 || line > clientLines.length) { errs.push(`${id}: evidence line out of range ${e.line}`); return errs }
  if (typeof e.contains === 'string' && !clientLines[line - 1].includes(e.contains)) errs.push(`${id}: line ${line} does not contain ${JSON.stringify(e.contains)}`)
  const occ = []
  if (typeof e.contains === 'string' && e.contains) for (let i = 0; i < clientLines.length; i++) if (clientLines[i].includes(e.contains)) occ.push(i + 1)
  if (!Number.isInteger(e.occurrence) || e.occurrence < 1 || e.occurrence > occ.length) {
    errs.push(`${id}: evidence occurrence ${JSON.stringify(e.occurrence)} is not a valid occurrence index (needle occurs ${occ.length} time(s) at lines ${occ.join(', ')})`)
  } else if (occ[e.occurrence - 1] !== line) {
    errs.push(`${id}: evidence occurrence mismatch — occurrence ${e.occurrence} of ${JSON.stringify(e.contains)} is line ${occ[e.occurrence - 1]}, not ${line}`)
  }
  if (e.context_hash !== sha256(clientLines[line - 1])) errs.push(`${id}: evidence context_hash mismatch at line ${line} (line moved or was edited)`)
  return errs
}

// ---------------------------------------------------------------------------
// Shared model derivation (claims, intents, flows, summary) from authoring data.
// ---------------------------------------------------------------------------
export function deriveModel({ shellClaims, chatClaims, appClaims, intents: rawIntents, flows: rawFlows, clientLines, inventory, dshIndex }) {
  const errors = []
  const fail = (m) => errors.push(m)
  const c = census(clientLines)
  for (const e of assertExpectedCensus(c.counts)) fail(e)
  const topComponents = c.entries
  const topSymbols = new Set(topComponents.map((x) => x.symbol))
  const clientPkgMap = new Map((inventory.client_packages || []).map((p) => [p.dir, p]))
  const experimentalPkgMap = new Map(EXPERIMENTAL_PACKAGES.map((p) => [p.key, p]))
  const { pinKeys, forkKeys, pinCount, forkCount } = pinSlotCatalog(inventory)
  if (pinCount !== 161) fail(`pinned slot catalog expected 161 keys, inventory gives ${pinCount}`)
  if (forkCount !== 163) fail(`fork slot catalog expected 163 keys, inventory gives ${forkCount}`)
  if (!dshIndex || dshIndex.schema !== 'aios.dsh-component-index/2') fail('dsh-component-index.json schema mismatch or missing; run build-dsh-index.mjs')
  const indexPackages = (dshIndex && dshIndex.packages) || {}
  const attribution = buildSlotAttribution(inventory, indexPackages)
  const pkgMeta = (dir) => {
    if (clientPkgMap.has(dir)) return { dir, name: clientPkgMap.get(dir).name, kind: 'client' }
    if (experimentalPkgMap.has(dir)) return { dir, name: experimentalPkgMap.get(dir).name, kind: 'experimental' }
    return null
  }
  if (dshIndex && dshIndex.baseline) {
    const base = inventory.revisions?.pin || {}
    if (dshIndex.baseline.git_commit !== base.git_commit) fail('dsh-component-index baseline.git_commit does not match the inventory pin baseline')
    if (dshIndex.dsh_version !== base.root_package_version) fail('dsh-component-index dsh_version does not match the inventory pin version')
  }

  const claims = []
  const rawById = new Map()
  const rawList = [...shellClaims, ...chatClaims, ...appClaims]
  for (const raw of rawList) {
    if (rawById.has(raw.id)) fail(`duplicate claim id ${raw.id}`)
    rawById.set(raw.id, raw)
  }
  for (const raw of rawList) {
    const id = raw.id
    if (!/^(SH|OC|AP|WD)-\d{2}$/.test(String(id || ''))) { fail('bad claim id ' + id); continue }
    const area = String(id).split('-')[0]
    let evidence = []
    try { evidence = resolveClaimEvidence(raw, topComponents, clientLines) } catch (e) { fail(e.message) }
    const pkgs = (raw.pkg || []).map((dir) => {
      const meta = pkgMeta(dir)
      if (!meta) { fail(`${id}: unknown DSH package ${dir}`); return { dir, name: dir } }
      if (!indexPackages[dir]) fail(`${id}: package ${dir} not in dsh-component-index`)
      else if (indexPackages[dir].name !== meta.name) fail(`${id}: package name mismatch for ${dir}: index has ${indexPackages[dir].name}`)
      return { dir, name: meta.name }
    })
    const comps = raw.comp || []
    const slots = raw.slots || []
    if (!DECISIONS.has(raw.decision)) fail(`${id}: bad decision ${raw.decision}`)
    if (!MATCHES.has(raw.match)) fail(`${id}: bad match ${raw.match}`)
    if (!LABELS.has(raw.confidence)) fail(`${id}: bad evidence_label ${JSON.stringify(raw.confidence)} (must be SOURCE-ANCHORED, INFERRED or UNKNOWN; VERIFIED is retired)`)
    if (raw.match === 'none') {
      if (pkgs.length) fail(`${id}: match none must not list DSH packages`)
      if (comps.length) fail(`${id}: match none must not list DSH components`)
      if (slots.length) fail(`${id}: match none must not list DSH slots (put candidate attachment points in the note, not in slots)`)
    } else {
      if (!pkgs.length) fail(`${id}: match ${raw.match} requires at least one DSH package`)
      if (!comps.length) fail(`${id}: match ${raw.match} requires at least one DSH component`)
      for (const comp of comps) {
        const found = pkgs.some((p) => (indexPackages[p.dir]?.exports || []).includes(comp))
        if (!found) fail(`${id}: DSH component ${comp} not found in cited package exports [${pkgs.map((p) => p.dir).join(', ')}]`)
      }
    }
    for (const s of slots) {
      if (!pinKeys.has(s)) {
        fail(`${id}: slot ${s} is not in the pinned 161-slot catalog${forkKeys.has(s) ? ' (it is a fork-only addition)' : ''}`)
        continue
      }
      if (pkgs.length) {
        const bySlot = attribution.bySlot.get(s)
        const reg = attribution.registered.get(s)
        const occMap = attribution.occupantComponents.get(s)
        const packageOwns = !!reg && pkgs.some((p) => reg.has(p.dir))
        // Tightened attribution: an occupant-only attribution needs a cited component that occupies the slot.
        const componentOccupies = !!occMap && comps.some((comp) => {
          const pkgSet = occMap.get(comp)
          return !!pkgSet && pkgs.some((p) => pkgSet.has(p.dir))
        })
        if (!bySlot || !pkgs.some((p) => bySlot.has(p.dir))) {
          fail(`${id}: slot ${s} is not attributed to any cited package [${pkgs.map((p) => p.dir).join(', ')}] by inventory registrations/occupants/declarations`)
        } else if (!packageOwns && !componentOccupies) {
          fail(`${id}: slot ${s} is attributed only by occupant metadata; none of the cited components [${comps.join(', ') || '(none)'}] occupies it (add the occupying component or drop the padding slot/package)`)
        }
      }
    }
    if (!raw.check || raw.check.id !== `AC-${id}`) fail(`${id}: acceptance check id must be AC-${id}`)
    if (raw.check && !METHODS.has(raw.check.method)) fail(`${id}: bad check method ${raw.check.method}`)
    if (raw.check && !raw.check.expect) fail(`${id}: missing acceptance expected`)
    if (!raw.name || !raw.claim || !raw.action) fail(`${id}: missing name/claim/action`)
    if (typeof raw.ownerDecision === 'boolean' && raw.ownerDecision !== (raw.decision === 'owner-decision')) {
      fail(`${id}: owner_decision_required must equal (decision === 'owner-decision') — got flag ${raw.ownerDecision} with decision ${raw.decision}`)
    }
    if (raw.decision === 'owner-decision' && raw.ownerDecision !== true) fail(`${id}: decision owner-decision requires owner_decision_required=true`)
    // Absence assertions: explicit negative checks re-run by the verifier.
    const absence = Array.isArray(raw.absence) ? raw.absence : []
    for (const a of absence) {
      if (!a || typeof a !== 'object') { fail(`${id}: absence assertion must be an object`); continue }
      if (typeof a.scope !== 'string' || !a.scope) fail(`${id}: absence assertion needs a scope`)
      if (a.kind !== 'literal-absent' && a.kind !== 'export-absent') fail(`${id}: absence kind must be literal-absent or export-absent`)
      if (!Array.isArray(a.patterns) || !a.patterns.length || a.patterns.some((p) => typeof p !== 'string' || !p.trim())) fail(`${id}: absence assertion needs non-empty string patterns`)
    }
    if (absence.length && raw.confidence !== 'SOURCE-ANCHORED') fail(`${id}: absence claims must be labelled SOURCE-ANCHORED (not VERIFIED)`)
    claims.push({
      id, area, name: raw.name, aios_symbols: raw.symbols || [], aios_evidence: evidence,
      claim: raw.claim,
      dsh: { match: raw.match, packages: pkgs, components: comps, slots, note: raw.note },
      decision: raw.decision, action: raw.action,
      acceptance: { check_id: raw.check.id, method: raw.check.method, expected: raw.check.expect },
      evidence_label: raw.confidence,
      owner_decision_required: raw.decision === 'owner-decision',
      structural_gap: raw.gap === true,
      absence,
      implementation_status: 'not_started',
      verification: null,
    })
  }
  // Coverage: every top-level component claimed exactly once.
  const owner = new Map()
  for (const cl of claims) {
    for (const sym of cl.aios_symbols || []) {
      if (!topSymbols.has(sym)) fail(`${cl.id}: unknown top-level symbol ${sym}`)
      if (owner.has(sym)) fail(`top-level component ${sym} claimed twice: ${owner.get(sym)}, ${cl.id}`)
      owner.set(sym, cl.id)
    }
  }
  for (const t of topComponents) if (!owner.has(t.symbol)) fail(`top-level component not claimed: ${t.symbol} (client.js:${t.line}, ${t.kind})`)
  const claimIds = new Set(claims.map((cl) => cl.id))
  if (claimIds.size !== claims.length) fail('duplicate claim ids')

  // Intents
  const intents = []
  for (const it of rawIntents) {
    if (!/^INT-\d{2}$/.test(it.id || '')) fail(`bad intent id ${it.id}`)
    if (!CURRENT_STATUSES.has(it.status)) fail(`${it.id}: bad intent status ${it.status}`)
    if (!INTENT_TARGET_STATUSES.has(it.target_status)) fail(`${it.id}: intent target_status must be target or current-works (got ${JSON.stringify(it.target_status)})`)
    for (const cl of it.components || []) if (!claimIds.has(cl)) fail(`${it.id}: unknown claim ${cl}`)
    for (const s of it.slots || []) if (!pinKeys.has(s)) fail(`${it.id}: slot ${s} is not in the pinned 161-slot catalog`)
    if (!it.check || it.check.id !== `AC-${it.id}`) fail(`${it.id}: acceptance check id must be AC-${it.id}`)
    if (!it.check || !METHODS.has(it.check.method) || !it.check.expect) fail(`${it.id}: bad acceptance check`)
    intents.push({
      id: it.id, intent: it.intent, trigger: it.trigger, surface: it.surface,
      status: it.status, target_status: it.target_status,
      components: it.components || [], slots: it.slots || [], dsh: it.dsh,
      current: it.current, target: it.target, check: it.check, verification: null,
    })
  }
  if (new Set(intents.map((x) => x.id)).size !== intents.length) fail('duplicate intent ids')

  // Flows
  const flows = []
  for (const f of rawFlows) {
    if (!/^FLOW-\d{2}$/.test(f.id || '')) fail(`bad flow id ${f.id}`)
    if (!CURRENT_STATUSES.has(f.status)) fail(`${f.id}: bad flow status ${f.status}`)
    if (!FLOW_TARGET_STATUSES.has(f.target_status)) fail(`${f.id}: flow target_status must be target, current-works, gap or partial (got ${JSON.stringify(f.target_status)})`)
    const nodes = new Map((f.nodes || []).map((n) => [n.id, n]))
    for (const n of f.nodes || []) for (const cl of n.claims || []) if (!claimIds.has(cl)) fail(`${f.id}: node ${n.id} unknown claim ${cl}`)
    if (!f.check || f.check.id !== `AC-${f.id}`) fail(`${f.id}: acceptance check id must be AC-${f.id}`)
    if (!f.check || !METHODS.has(f.check.method) || !f.check.expect) fail(`${f.id}: bad acceptance check`)
    for (const s of f.steps || []) {
      if (!nodes.has(s.from) || !nodes.has(s.to)) fail(`${f.id}: step ${s.n} missing endpoint`)
      if (!TODAY_STATES.has(s.today)) fail(`${f.id}: step ${s.n} bad today status ${s.today}`)
      for (const cl of s.claims || []) if (!claimIds.has(cl)) fail(`${f.id}: step ${s.n} unknown claim ${cl}`)
      if (!s.event || !s.owner) fail(`${f.id}: step ${s.n} missing event/owner`)
    }
    flows.push({
      id: f.id, name: f.name, status: f.status, target_status: f.target_status, owner_gate: f.owner_gate === true,
      purpose: f.purpose, nodes: f.nodes || [], steps: f.steps || [], gaps: f.gaps || [],
      check: f.check, verification: null,
    })
  }
  if (new Set(flows.map((x) => x.id)).size !== flows.length) fail('duplicate flow ids')

  // Cited slots across claims/intents/flows.
  const cited = new Set()
  for (const cl of claims) for (const s of cl.dsh.slots || []) cited.add(s)
  for (const it of intents) for (const s of it.slots || []) cited.add(s)
  for (const f of flows) for (const s of f.slots || []) cited.add(s)

  const countBy = (arr, fn) => arr.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + 1; return acc }, {})
  const summary = {
    aiosTopLevelComponentsInClientJs: c.counts.total,
    aiosTopLevelComponentsClaimed: owner.size,
    census: c.counts,
    claims: claims.length,
    claimsByArea: countBy(claims, (cl) => cl.area),
    claimsByMatch: countBy(claims, (cl) => cl.dsh.match),
    claimsByDecision: countBy(claims, (cl) => cl.decision),
    ownerDecisions: claims.filter((cl) => cl.owner_decision_required).map((cl) => cl.id),
    structuralGaps: claims.filter((cl) => cl.structural_gap).map((cl) => cl.id),
    intents: intents.length,
    intentsByStatus: countBy(intents, (i) => i.status),
    intentsByTargetStatus: countBy(intents, (i) => i.target_status),
    flows: flows.length,
    flowsByStatus: countBy(flows, (f) => f.status),
    flowsByTargetStatus: countBy(flows, (f) => f.target_status),
    citedSlots: cited.size,
    pinnedSlotCatalog: pinCount,
    forkSlotCatalog: forkCount,
    absenceAssertions: claims.reduce((n, cl) => n + (cl.absence || []).reduce((m, a) => m + (a.patterns || []).length, 0), 0),
    absenceClaims: claims.filter((cl) => (cl.absence || []).length).map((cl) => cl.id),
    dshIndex: {
      client_packages_inventory: (inventory.client_packages || []).length,
      client_packages_indexed: Object.values(indexPackages).filter((p) => p.kind === 'client').length,
      experimental_packages_indexed: Object.values(indexPackages).filter((p) => p.kind === 'experimental').length,
      total_packages: Object.keys(indexPackages).length,
      uppercase_exports: Object.values(indexPackages).reduce((n, p) => n + (p.exports || []).length, 0),
    },
    verification: { claims_verified: 0, flows_verified: 0, intents_verified: 0, owner_decisions: 0 },
  }
  return { errors, claims, intents, flows, rawById, census: c, summary, pinCatalog: { pinKeys, forkKeys, pinCount, forkCount }, attribution }
}
