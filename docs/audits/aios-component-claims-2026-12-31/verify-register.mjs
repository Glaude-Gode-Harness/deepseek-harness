// Deterministic verifier for the AI OS component register (research stage + completion gate).
// Default: validates structure, evidence lines, DSH names, coverage and references. Exit 0 = register is complete/consistent.
// --completion: additionally requires every claim and flow verified with attached evidence. Exit 0 only when the goal is complete.
// Run: node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs [--completion]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..', '..')
const completionMode = process.argv.includes('--completion')
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const failures = []
const fail = (m) => failures.push(m)
const inSet = (v, set, field) => { if (!set.has(v)) fail(field + ': invalid value ' + JSON.stringify(v)) }

const register = readJson(path.join(HERE, 'register.json'))
const clientLines = fs.readFileSync(path.join(REPO, 'client.js'), 'utf8').split(/\r?\n/)
const inventory = readJson(path.join(REPO, 'docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json'))
const dshIndex = readJson(path.join(HERE, 'dsh-component-index.json'))
const inventoryPkgs = new Map((inventory.client_packages || []).map((p) => [p.dir, p]))
const slotKeys = new Set((inventory.slots && inventory.slots.all_slots || []).map((s) => s.key))
const decisions = new Set(['reuse-dsh', 'adapt-via-slot', 'retire-aios-duplicate', 'keep-aios-extension', 'owner-decision'])
const matches = new Set(['exact', 'closest', 'compose', 'none', 'already-native'])
const methods = new Set(['runtime-probe', 'dom-snapshot', 'screenshot-diff', 'token-audit', 'test', 'code-inspection', 'owner-signoff'])
const labels = new Set(['VERIFIED', 'INFERRED', 'UNKNOWN'])
const implStates = new Set(['not_started', 'in_progress', 'implemented', 'verified'])
const flowsToday = new Set(['works', 'partial', 'custom-duplicate', 'missing'])
const flowStatuses = new Set(['current-works', 'partial', 'gap', 'target'])
const impStatuses = new Set(['current-works', 'partial', 'gap'])

const evidenceExists = (ref) => {
  if (typeof ref !== 'string' || !ref.trim()) return false
  if (/^https?:\/\//.test(ref)) return true
  const p = path.resolve(REPO, ref)
  return fs.existsSync(p) && fs.statSync(p).isFile()
}
const countBy = (arr, fn) => arr.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + 1; return acc }, {})
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)

if (register.schema !== 'aios.component-register/1') fail('register.schema mismatch')
if (!Array.isArray(register.claims) || !register.claims.length) fail('register.claims missing')

// --- AI OS component list (re-derived from client.js, not from the builder) ---
const topComponents = []
clientLines.forEach((line, i) => {
  const m = line.match(/^ {4}(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*\(/)
  if (m) topComponents.push({ symbol: m[1], line: i + 1 })
})
const topSymbols = new Set(topComponents.map((c) => c.symbol))
const claimedSymbols = new Map()
const claimIds = new Set()
const seenEvidence = new Map()

for (const c of register.claims || []) {
  const id = c.id
  if (!/^(SH|OC|AP|WD)-\d{2}$/.test(id)) { fail('bad claim id ' + id); continue }
  if (claimIds.has(id)) fail('duplicate claim id ' + id)
  claimIds.add(id)
  if (c.area !== id.split('-')[0]) fail(id + ': area mismatch')
  if (!c.name || !c.claim || !c.action) fail(id + ': missing name/claim/action')
  inSet(c.decision, decisions, id + '.decision')
  inSet(c.dsh?.match, matches, id + '.dsh.match')
  inSet(c.evidence_label, labels, id + '.evidence_label')
  inSet(c.implementation_status, implStates, id + '.implementation_status')
  if (typeof c.owner_decision_required !== 'boolean' || typeof c.structural_gap !== 'boolean') fail(id + ': boolean flags required')
  if (!c.acceptance || c.acceptance.check_id !== 'AC-' + id) fail(id + ': acceptance.check_id must be AC-' + id)
  if (c.acceptance && !methods.has(c.acceptance.method)) fail(id + ': bad acceptance method')
  if (c.acceptance && !c.acceptance.expected) fail(id + ': missing acceptance expected')
  if (!Array.isArray(c.aios_evidence) || !c.aios_evidence.length) fail(id + ': missing AIOS evidence')
  for (const e of c.aios_evidence || []) {
    if (e.path !== 'client.js') fail(id + ': AIOS evidence must be client.js (got ' + e.path + ')')
    const line = Number(e.line)
    if (!Number.isInteger(line) || line < 1 || line > clientLines.length) { fail(id + ': evidence line out of range ' + e.line); continue }
    if (!clientLines[line - 1].includes(e.contains)) fail(id + ': line ' + line + ' does not contain ' + JSON.stringify(e.contains))
    const key = e.path + ':' + line + ':' + e.contains
    seenEvidence.set(key, (seenEvidence.get(key) || 0) + 1)
  }
  for (const sym of c.aios_symbols || []) {
    if (!topSymbols.has(sym)) fail(id + ': unknown top-level symbol ' + sym)
    if (claimedSymbols.has(sym)) fail('top-level component ' + sym + ' claimed twice: ' + claimedSymbols.get(sym) + ', ' + id)
    claimedSymbols.set(sym, id)
  }
  // DSH mapping
  const d = c.dsh || {}
  for (const s of d.slots || []) if (!slotKeys.has(s)) fail(id + ': unknown DSH slot ' + s)
  if (d.match === 'none') {
    if ((d.components || []).length) fail(id + ': match none cannot list DSH components')
  } else {
    if (!(d.packages || []).length) fail(id + ': match ' + d.match + ' requires packages')
    if (!(d.components || []).length) fail(id + ': match ' + d.match + ' requires components')
    for (const p of d.packages || []) {
      const meta = inventoryPkgs.get(p.dir)
      if (!meta) fail(id + ': package ' + p.dir + ' not in DSH inventory')
      else if (meta.name !== p.name) fail(id + ': package name mismatch for ' + p.dir)
      if (!dshIndex.packages[p.dir]) fail(id + ': package ' + p.dir + ' not in dsh-component-index')
    }
    for (const comp of d.components || []) {
      const ok = (d.packages || []).some((p) => (dshIndex.packages[p.dir]?.exports || []).includes(comp))
      if (!ok) fail(id + ': DSH component ' + comp + ' not exported by cited packages')
    }
  }
}
for (const t of topComponents) if (!claimedSymbols.has(t.symbol)) fail('top-level component not claimed: ' + t.symbol + ' (client.js:' + t.line + ')')
if (register.summary?.aiosTopLevelComponentsInClientJs !== topComponents.length) fail('summary top-level count mismatch')
if (register.summary?.aiosTopLevelComponentsClaimed !== claimedSymbols.size) fail('summary claimed count mismatch')

// --- intents ---
const intentIds = new Set()
for (const it of register.intents || []) {
  if (!/^INT-\d{2}$/.test(it.id || '')) fail('bad intent id ' + it.id)
  if (intentIds.has(it.id)) fail('duplicate intent ' + it.id)
  intentIds.add(it.id)
  inSet(it.status, impStatuses, it.id + '.status')
  for (const c of it.components || []) if (!claimIds.has(c)) fail(it.id + ': unknown claim ' + c)
  for (const s of it.slots || []) if (!slotKeys.has(s)) fail(it.id + ': unknown slot ' + s)
  if (!it.check || !it.check.id || !methods.has(it.check.method) || !it.check.expect) fail(it.id + ': bad acceptance check')
}
// --- flows ---
const flowIds = new Set()
for (const f of register.flows || []) {
  if (!/^FLOW-\d{2}$/.test(f.id || '')) fail('bad flow id ' + f.id)
  if (flowIds.has(f.id)) fail('duplicate flow ' + f.id)
  flowIds.add(f.id)
  inSet(f.status, flowStatuses, f.id + '.status')
  const nodes = new Map((f.nodes || []).map((n) => [n.id, n]))
  for (const n of f.nodes || []) for (const c of n.claims || []) if (!claimIds.has(c)) fail(f.id + ': node ' + n.id + ' unknown claim ' + c)
  if (!f.check || !methods.has(f.check.method) || !f.check.expect) fail(f.id + ': bad acceptance check')
  for (const s of f.steps || []) {
    if (!nodes.has(s.from) || !nodes.has(s.to)) fail(f.id + ': step ' + s.n + ' missing endpoint')
    inSet(s.today, flowsToday, f.id + '.step ' + s.n + '.today')
    for (const c of s.claims || []) if (!claimIds.has(c)) fail(f.id + ': step ' + s.n + ' unknown claim ' + c)
  }
}

// --- summary consistency ---
const claims = register.claims || []
const expectSummary = {
  claimsByArea: countBy(claims, (c) => c.area),
  claimsByMatch: countBy(claims, (c) => c.dsh.match),
  claimsByDecision: countBy(claims, (c) => c.decision),
  ownerDecisions: claims.filter((c) => c.owner_decision_required).map((c) => c.id),
  structuralGaps: claims.filter((c) => c.structural_gap).map((c) => c.id),
  intentsByStatus: countBy(register.intents || [], (i) => i.status),
  flowsByStatus: countBy(register.flows || [], (f) => f.status),
}
if (!eq(register.summary?.claimsByArea, expectSummary.claimsByArea)) fail('summary.claimsByArea mismatch')
if (!eq(register.summary?.claimsByMatch, expectSummary.claimsByMatch)) fail('summary.claimsByMatch mismatch')
if (!eq(register.summary?.claimsByDecision, expectSummary.claimsByDecision)) fail('summary.claimsByDecision mismatch')
if (!eq(register.summary?.ownerDecisions, expectSummary.ownerDecisions)) fail('summary.ownerDecisions mismatch')
if (!eq(register.summary?.structuralGaps, expectSummary.structuralGaps)) fail('summary.structuralGaps mismatch')
if (!eq(register.summary?.intentsByStatus, expectSummary.intentsByStatus)) fail('summary.intentsByStatus mismatch')
if (!eq(register.summary?.flowsByStatus, expectSummary.flowsByStatus)) fail('summary.flowsByStatus mismatch')

const structuralFailures = failures.slice()
let completionFailures = []

// --- completion gate ---
if (completionMode) {
  for (const c of claims) {
    if (c.implementation_status !== 'verified') { completionFailures.push(c.id + ': implementation_status=' + c.implementation_status); continue }
    const v = c.verification
    if (!v || v.result !== 'pass') { completionFailures.push(c.id + ': no passing verification'); continue }
    if (!evidenceExists(v.evidence)) completionFailures.push(c.id + ': verification evidence missing (' + String(v.evidence) + ')')
 // check must have run; evidence must be attached; result must be pass
    if (!v.at || !v.check_id || v.check_id !== c.acceptance.check_id) completionFailures.push(c.id + ': verification must record check_id ' + c.acceptance.check_id + ' and at')
  }
  for (const f of register.flows || []) {
    const v = f.verification
    if (!v || v.result !== 'pass' || !evidenceExists(v.evidence) || !v.at) completionFailures.push(f.id + ': flow acceptance not verified with attached evidence')
  }
}

if (!completionMode && structuralFailures.length) {
  console.error('FAIL: component register — ' + structuralFailures.length + ' problem(s)')
  for (const m of structuralFailures) console.error(' - ' + m)
  process.exit(1)
}
if (completionMode && (structuralFailures.length || completionFailures.length)) {
  console.error('COMPLETION GATE: NOT COMPLETE')
  if (structuralFailures.length) { console.error('Structure problems: ' + structuralFailures.length); for (const m of structuralFailures) console.error(' - ' + m) }
  console.error('Unverified claims/flows: ' + completionFailures.length)
  for (const m of completionFailures.slice(0, 80)) console.error(' - ' + m)
  if (completionFailures.length > 80) console.error(' - ... ' + (completionFailures.length - 80) + ' more')
  process.exit(1)
}

const verified = claims.filter((c) => c.implementation_status === 'verified').length
const flowPass = (register.flows || []).filter((f) => f.verification && f.verification.result === 'pass').length
console.log('PASS: component register — research completeness')
console.log(' - schema: ' + register.schema)
console.log(' - claims: ' + claims.length + ' | AI OS top-level components covered: ' + claimedSymbols.size + '/' + topComponents.length)
console.log(' - match: ' + Object.entries(expectSummary.claimsByMatch).map(([k, v]) => k + '=' + v).join(', '))
console.log(' - decision: ' + Object.entries(expectSummary.claimsByDecision).map(([k, v]) => k + '=' + v).join(', '))
console.log(' - owner decisions flagged: ' + expectSummary.ownerDecisions.length + ' | structural gaps: ' + expectSummary.structuralGaps.length)
console.log(' - intents: ' + (register.intents || []).length + ' | flows: ' + (register.flows || []).length)
console.log(' - evidence lines checked: ' + seenEvidence.size + ' | DSH packages indexed: ' + Object.keys(dshIndex.packages).length + ' | DSH slots valid: ' + slotKeys.size)
if (completionMode) console.log(' - COMPLETION: verified claims ' + verified + '/' + claims.length + '; verified flows ' + flowPass + '/' + (register.flows || []).length)
else console.log(' - Completion gate: run with --completion (currently verified ' + verified + '/' + claims.length + ' claims; this is expected at research stage).')
