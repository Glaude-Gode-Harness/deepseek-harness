// Build the research-stage component register (register.json + COMPONENT-REGISTER.md).
// Read-only against client.js, the DSH inventory and the DSH component index; writes only this audit folder.
// Run: node docs/audits/aios-component-claims-2026-12-31/build-register.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import shellClaims from './data-claims-shell.mjs'
import chatClaims from './data-claims-chat.mjs'
import appClaims from './data-claims-apps.mjs'
import { intents, flows } from './data-intents-flows.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..', '..')
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const clientLines = fs.readFileSync(path.join(REPO, 'client.js'), 'utf8').split(/\r?\n/)
const inventory = readJson(path.join(REPO, 'docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json'))
const dshIndex = readJson(path.join(HERE, 'dsh-component-index.json'))
const inventoryPackages = new Map((inventory.client_packages || []).map((p) => [p.dir, p]))
const slotKeys = new Set((inventory.slots && inventory.slots.all_slots || []).map((s) => s.key))
const decisions = new Set(['reuse-dsh', 'adapt-via-slot', 'retire-aios-duplicate', 'keep-aios-extension', 'owner-decision'])
const matches = new Set(['exact', 'closest', 'compose', 'none', 'already-native'])
const methods = new Set(['runtime-probe', 'dom-snapshot', 'screenshot-diff', 'token-audit', 'test', 'code-inspection', 'owner-signoff'])
const todayStates = new Set(['works', 'partial', 'custom-duplicate', 'missing'])
const intentStatuses = new Set(['current-works', 'partial', 'gap'])

const errors = []
const fail = (msg) => errors.push(msg)

// 1. Extract the AI OS top-level component list from client.js (4-space module-level function components, uppercase).
const topComponents = []
clientLines.forEach((line, i) => {
  const m = line.match(/^ {4}(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*\(/)
  if (m) topComponents.push({ symbol: m[1], line: i + 1 })
})
const topSymbols = new Set(topComponents.map((c) => c.symbol))

// 2. Resolve evidence and DSH mapping per claim.
function findLine(needle, from = 1) {
  for (let i = Math.max(1, from); i <= clientLines.length; i++) {
    if (clientLines[i - 1].includes(needle)) return i
  }
  return 0
}
function pkgName(dir) {
  const meta = inventoryPackages.get(dir)
  if (!meta) { fail(`unknown DSH package dir ${dir}`); return dir }
  return meta.name
}
function buildClaim(raw) {
  const area = raw.id.split('-')[0]
  const evidence = []
  for (const sym of raw.symbols || []) {
    const hit = topComponents.find((c) => c.symbol === sym)
    if (!hit) { fail(`${raw.id}: symbol ${sym} is not a top-level component in client.js`); continue }
    evidence.push({ path: 'client.js', line: hit.line, contains: `function ${sym}(` })
  }
  for (const n of raw.needles || []) {
    const needle = typeof n === 'string' ? n : n.needle
    const line = findLine(needle, typeof n === 'string' ? 1 : (n.from || 1))
    if (!line) { fail(`${raw.id}: needle not found in client.js: ${needle}`); continue }
    evidence.push({ path: 'client.js', line, contains: needle })
  }
  if (!evidence.length) fail(`${raw.id}: no AIOS evidence resolved`)
  const pkgs = (raw.pkg || []).map((dir) => ({ dir, name: pkgName(dir) }))
  const comps = raw.comp || []
  if (raw.match === 'none') {
    if (comps.length) fail(`${raw.id}: match none must not list DSH components`)
  } else {
    if (!pkgs.length) fail(`${raw.id}: match ${raw.match} requires at least one DSH package`)
    if (!comps.length) fail(`${raw.id}: match ${raw.match} requires at least one DSH component`)
    for (const comp of comps) {
      const found = pkgs.some((p) => (dshIndex.packages[p.dir]?.exports || []).includes(comp))
      if (!found) fail(`${raw.id}: DSH component ${comp} not found in cited package exports [${pkgs.map((p) => p.dir).join(', ')}]`)
    }
  }
  for (const s of raw.slots || []) if (!slotKeys.has(s)) fail(`${raw.id}: unknown DSH slot ${s}`)
  if (!decisions.has(raw.decision)) fail(`${raw.id}: bad decision ${raw.decision}`)
  if (!matches.has(raw.match)) fail(`${raw.id}: bad match ${raw.match}`)
  if (!raw.check || raw.check.id !== `AC-${raw.id}`) fail(`${raw.id}: acceptance check id must be AC-${raw.id}`)
  if (raw.check && !methods.has(raw.check.method)) fail(`${raw.id}: bad check method ${raw.check.method}`)
  return {
    id: raw.id, area, name: raw.name, aios_symbols: raw.symbols || [], aios_evidence: evidence,
    claim: raw.claim,
    dsh: { match: raw.match, packages: pkgs, components: comps, slots: raw.slots || [], note: raw.note },
    decision: raw.decision, action: raw.action,
    acceptance: { check_id: raw.check.id, method: raw.check.method, expected: raw.check.expect },
    evidence_label: raw.confidence, owner_decision_required: raw.ownerDecision === true, structural_gap: raw.gap === true,
    implementation_status: 'not_started', verification: null,
  }
}

const rawClaims = [...shellClaims, ...chatClaims, ...appClaims]
const claims = rawClaims.map(buildClaim)

// 3. Coverage: every top-level component in client.js is claimed exactly once.
const owner = new Map()
for (const c of claims) for (const sym of c.aios_symbols) {
  if (owner.has(sym)) fail(`symbol ${sym} claimed by both ${owner.get(sym)} and ${c.id}`)
  owner.set(sym, c.id)
}
for (const t of topComponents) if (!owner.has(t.symbol)) fail(`top-level component not claimed: ${t.symbol} (client.js:${t.line})`)
const claimIds = new Set(claims.map((c) => c.id))
if (claimIds.size !== claims.length) fail('duplicate claim ids')

// 4. Intents and flows reference valid claim ids / slots / nodes.
for (const it of intents) {
  if (!intentStatuses.has(it.status)) fail(`${it.id}: bad intent status ${it.status}`)
  for (const c of it.components) if (!claimIds.has(c)) fail(`${it.id}: unknown claim ${c}`)
  for (const s of it.slots || []) if (!slotKeys.has(s)) fail(`${it.id}: unknown slot ${s}`)
  if (!it.check || !it.check.id || !methods.has(it.check.method)) fail(`${it.id}: bad acceptance check`)
}
for (const f of flows) {
  const nodeIds = new Set((f.nodes || []).map((n) => n.id))
  for (const n of f.nodes || []) for (const c of n.claims || []) if (!claimIds.has(c)) fail(`${f.id}: node ${n.id} unknown claim ${c}`)
  if (!f.check || !methods.has(f.check.method)) fail(`${f.id}: bad acceptance check`)
  for (const s of f.steps || []) {
    if (!nodeIds.has(s.from) || !nodeIds.has(s.to)) fail(`${f.id}: step ${s.n} endpoint missing`)
    if (!todayStates.has(s.today)) fail(`${f.id}: step ${s.n} bad today status ${s.today}`)
    for (const c of s.claims || []) if (!claimIds.has(c)) fail(`${f.id}: step ${s.n} unknown claim ${c}`)
  }
}

const countBy = (arr, keyFn) => arr.reduce((acc, x) => { const k = keyFn(x); acc[k] = (acc[k] || 0) + 1; return acc }, {})
const summary = {
  aiosTopLevelComponentsInClientJs: topComponents.length,
  aiosTopLevelComponentsClaimed: owner.size,
  claims: claims.length,
  claimsByArea: countBy(claims, (c) => c.area),
  claimsByMatch: countBy(claims, (c) => c.dsh.match),
  claimsByDecision: countBy(claims, (c) => c.decision),
  ownerDecisions: claims.filter((c) => c.owner_decision_required).map((c) => c.id),
  structuralGaps: claims.filter((c) => c.structural_gap).map((c) => c.id),
  intents: intents.length,
  intentsByStatus: countBy(intents, (i) => i.status),
  flows: flows.length,
  flowsByStatus: countBy(flows, (f) => f.status),
}

if (errors.length) {
  console.error('BUILD FAILED (' + errors.length + '):')
  for (const e of errors) console.error(' - ' + e)
  process.exit(1)
}

const register = {
  schema: 'aios.component-register/1',
  title: 'AI OS Desktop component claims, DSH match map, component flows and intent-driven shell map',
  generated_at_utc: new Date().toISOString(),
  generated_by: 'docs/audits/aios-component-claims-2026-12-31/build-register.mjs',
  status: 'RESEARCH STAGE result for owner review. Not a plan approval; no implementation started. Supersedes the prose-led plan as the basis for the next plan.',
  goal: 'G-212', northstar: 'G-170', task: 'T-898 (research stage)',
  method: {
    unit: 'One claim per AI OS component: current state -> actual pinned DSH component(s) or closest match -> decision -> concrete action -> acceptance check.',
    aios_source: 'client.js on master (15,257 lines); top-level components extracted by regex on 4-space module-level function components; shell regions anchored by exact source lines resolved at build time.',
    dsh_source: 'Pinned DSH 0.4.0-rc.1 checkout (commit a27af8b2726eccfcbdbffc1c79b5100248bb81bc): packages/client/*/src exports in dsh-component-index.json; slots and package roster in ../aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json.',
    shell_contract: 'C:/Apps/ai-os-bundle/APP-UI-CONTRACT.md (chat + one view + one footer + intent-driven user menu; six verbs + three capabilities; sections 1-4, 7.1) and UI-CONVERSATION.md.',
    match_classes: { exact: 'DSH provides the same component/behaviour; replace the AI OS duplicate.', closest: 'Nearest real DSH component/slot; AI OS behaviour differs in part.', compose: 'No single DSH component; compose from DSH components/slots.', none: 'No DSH equivalent in the pinned packages; AI OS extension stays.', 'already-native': 'AI OS already registers/uses the native DSH surface.' },
    decisions: { 'reuse-dsh': 'Adopt the DSH component as the implementation (absent AI OS surface or direct swap).', 'adapt-via-slot': 'Keep the AI OS surface/capability; wire the DSH component/slot inside it.', 'retire-aios-duplicate': 'Remove the AI OS duplicate where DSH owns the behaviour.', 'keep-aios-extension': 'No DSH equivalent; AI OS keeps ownership (may reuse primitives/services).', 'owner-decision': 'Owner must choose before this component is changed.' },
    completion_rule: 'The goal is complete only when every in-scope claim has implementation_status=verified with a passing acceptance check and attached evidence, all gates pass, and the owner signs off visually. Run: node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --completion (exits non-zero until then).',
    honest_limits: ['Static source/inventory analysis only: no runtime mount, screenshot, DOM probe or browser test was executed for the claims.', 'Match classes are lead analysis against the pinned source; the actual mount path (embedded Chat View vs fork shell) is still a technical spike.', 'Owner decisions flagged in the register are proposals, not approvals.', 'Watchdog approval findings are based on the live review-artifact store and this session (Gate 0 items had no approval surface until manually recorded as review artifacts).'],
  },
  summary, claims, intents, flows,
  open_decisions: claims.filter((c) => c.owner_decision_required).map((c) => ({ claim: c.id, component: c.name, decision: c.decision, question: c.dsh.note })),
  next_step: 'Owner review of this register + flows + intent map (Gate R1); then rebuild the plan as slices generated from claim IDs; no prose-only plan; technical spike stays first slice.',
}
fs.writeFileSync(path.join(HERE, 'register.json'), JSON.stringify(register, null, 2) + '\n', 'utf8')

// 5. Human-readable register (derived, not hand-written).
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
const md = []
md.push('# AI OS component register — claims, DSH match map, flows, intent-driven shell')
md.push('')
md.push('**Status:** RESEARCH STAGE output for owner review (Gate R1). Not a plan approval; no implementation started. Replaces the prose-led plan as the basis for the next plan.')
md.push('')
md.push('**Generated:** ' + register.generated_at_utc + ' · **Goal:** G-212 · **Northstar:** G-170 · **Task:** T-898')
md.push('**Machine-readable source of truth:** [`register.json`](register.json) (claims, intents, flows, evidence, acceptance checks). This file is generated from it by `build-register.mjs`; do not hand-edit. Determine completeness with `verify-register.mjs`.')
md.push('')
md.push('**Scope:** every one of the ' + summary.aiosTopLevelComponentsInClientJs + ' top-level React components defined in `client.js` (claimed: ' + summary.aiosTopLevelComponentsClaimed + '), plus named shell regions, Open Chat views, Watchdog subviews, the intent map and six component flows.')
md.push('')
md.push('## Counts')
md.push('')
md.push('| Measure | Value |')
md.push('|---|---|')
md.push('| Claims | ' + summary.claims + ' (' + Object.entries(summary.claimsByArea).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('| Match classes | ' + Object.entries(summary.claimsByMatch).map(([k, v]) => k + ' ' + v).join(', ') + ' |')
md.push('| Decisions | ' + Object.entries(summary.claimsByDecision).map(([k, v]) => k + ' ' + v).join(', ') + ' |')
md.push('| Owner decisions flagged | ' + summary.ownerDecisions.length + ' (' + summary.ownerDecisions.join(', ') + ') |')
md.push('| Structural gaps flagged | ' + summary.structuralGaps.length + ' (' + summary.structuralGaps.join(', ') + ') |')
md.push('| Intents | ' + summary.intents + ' (' + Object.entries(summary.intentsByStatus).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('| Flows | ' + summary.flows + ' (' + Object.entries(summary.flowsByStatus).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('')
md.push('## How to read and verify')
md.push('')
md.push('- **Match:** `exact` = DSH owns the same behaviour (replace AI OS duplicate); `closest` = nearest real DSH component/slot, behaviour differs in part; `compose` = build from DSH pieces; `none` = no DSH equivalent, AI OS extension stays; `already-native` = AI OS already uses the native surface.')
md.push('- **Decision:** `reuse-dsh`, `adapt-via-slot`, `retire-aios-duplicate`, `keep-aios-extension`, `owner-decision`.')
md.push('- **Evidence label:** `VERIFIED` = source line / pinned export read; `INFERRED` = lead analysis not proven at runtime.')
md.push('- **Acceptance:** every claim has a check id (`AC-<claim>`), method and expected result. A claim is not done until that check passes with attached evidence.')
md.push('- **Deterministic gate:** `node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs` validates completeness, evidence lines, DSH package/component/slot names, coverage and references; `--completion` additionally requires every claim verified (fails until done).')
md.push('- **Research status:** all claims are `implementation_status: not_started`; static analysis only; no runtime probe, mount or screenshot exists yet.')
md.push('')

const areaTitle = { SH: 'Shell / frame components', OC: 'Open Chat and chat-core components', AP: 'App windows', WD: 'Watchdog subviews' }
for (const area of ['SH', 'OC', 'AP', 'WD']) {
  const rows = claims.filter((c) => c.area === area)
  md.push('## ' + areaTitle[area] + ' (' + rows.length + ' claims)')
  md.push('')
  md.push('| ID | AI OS component (evidence) | Claim | DSH actual / closest match | Decision |')
  md.push('|---|---|---|---|---|')
  for (const c of rows) {
    const ev = c.aios_evidence.map((e) => 'client.js:' + e.line).join(', ')
    const match = c.dsh.match === 'none' ? '**none** — no DSH equivalent' : c.dsh.packages.map((p) => p.name.replace('@deepseek-ai/dsh-client-', '') + ': ' + c.dsh.components.join(', ')).join(' · ')
    const slots = c.dsh.slots.length ? ' [slots: ' + c.dsh.slots.join(', ') + ']' : ''
    const flags = (c.owner_decision_required ? ' **OWNER DECISION**' : '') + (c.structural_gap ? ' **GAP**' : '')
    md.push('| ' + c.id + ' | ' + esc(c.name) + ' (' + ev + ') | ' + esc(c.claim) + ' | ' + esc(match) + esc(slots) + ' | `' + c.decision + '`' + flags + ' |')
  }
  md.push('')
  md.push('| ID | Match / confidence | Action | Acceptance check |')
  md.push('|---|---|---|---|')
  for (const c of rows) {
    md.push('| ' + c.id + ' | ' + c.dsh.match + ' / ' + c.evidence_label + ' | ' + esc(c.action) + ' | **' + c.acceptance.check_id + '** (' + c.acceptance.method + '): ' + esc(c.acceptance.expected) + ' |')
  }
  md.push('')
}

md.push('## Owner decisions flagged in the register')
md.push('')
for (const o of register.open_decisions) md.push('- **' + o.claim + ' ' + o.component + '** — ' + o.question)
md.push('')
md.push('## Structural gaps flagged (ad hoc today)')
md.push('')
for (const c of claims.filter((x) => x.structural_gap)) md.push('- **' + c.id + ' ' + c.name + '** — ' + c.claim)
md.push('')
md.push('## Intents (intent-driven shell map)')
md.push('')
md.push('Grounding: `APP-UI-CONTRACT.md` sections 1-4 and 7.1 (chat + one view + one footer + intent-driven user menu; six verbs + three capabilities). Status is current state: `current-works`, `partial`, `gap`.')
md.push('')
md.push('| ID | Intent | Surface | Status | Current state | Target | Components | Acceptance |')
md.push('|---|---|---|---|---|---|---|---|')
for (const i of intents) {
  md.push('| ' + i.id + ' | ' + esc(i.intent) + ' | ' + i.surface + ' | `' + i.status + '` | ' + esc(i.current) + ' | ' + esc(i.target) + ' | ' + i.components.join(', ') + ' | **' + i.check.id + '**: ' + esc(i.check.expect) + ' |')
}
md.push('')
md.push('## Component flows')
md.push('')
for (const f of flows) {
  md.push('### ' + f.id + ' — ' + f.name + ' (`' + f.status + '`)')
  md.push('')
  md.push(f.purpose)
  md.push('')
  md.push('- **Nodes:** ' + f.nodes.map((n) => n.id + ' ' + n.label + ' (' + (n.claims || []).join(', ') + ')').join(' · '))
  md.push('')
  md.push('| # | From -> To | Event | Owner | Claims | Today |')
  md.push('|---|---|---|---|---|---|')
  for (const s of f.steps) md.push('| ' + s.n + ' | ' + s.from + ' -> ' + s.to + ' | ' + esc(s.event) + ' | ' + esc(s.owner) + ' | ' + (s.claims || []).join(', ') + ' | `' + s.today + '` |')
  md.push('')
  md.push('**Gaps:** ' + f.gaps.join(' '))
  md.push('')
  md.push('**Acceptance — ' + f.check.id + ' (' + f.check.method + '):** ' + f.check.expect)
  md.push('')
}
md.push('## Deterministic completion method')
md.push('')
md.push('1. **Research (this file).** Every AI OS component has one claim row with evidence, DSH match, decision, action and acceptance check. Gate: `verify-register.mjs` exits 0. Unknowns stay flagged; nothing is assumed.')
md.push('2. **Plan generated from claims.** Each implementation slice lists claim IDs and nothing else; a slice with no claim/check is rejected. Owner approves the register + slice plan at Gate R1/Gate 0.')
md.push('3. **Implementation.** A claim moves `not_started -> in_progress -> implemented -> verified`. `verified` requires its `AC-<claim>` check to pass and evidence to be attached (test output, runtime probe, DOM snapshot, token audit, screenshot hash or owner sign-off).')
md.push('4. **Changes to claims.** If implementation proves a mapping wrong, the claim is updated with new evidence and re-reviewed; no silent drift to prose.')
md.push('5. **Done.** `verify-register.mjs --completion` exits 0 only when every in-scope claim is verified, every flow acceptance passes, the review gates pass, and the owner has signed off. Until then the goal is not complete.')
md.push('')
md.push('*Generated from register.json. No production code, spec or fork change; research stage only.*')
md.push('')
fs.writeFileSync(path.join(HERE, 'COMPONENT-REGISTER.md'), md.join('\n'), 'utf8')

console.log('wrote register.json + COMPONENT-REGISTER.md')
console.log('claims:', summary.claims, '| top-level covered:', summary.aiosTopLevelComponentsClaimed + '/' + summary.aiosTopLevelComponentsInClientJs)
console.log('match:', JSON.stringify(summary.claimsByMatch))
console.log('decision:', JSON.stringify(summary.claimsByDecision))
console.log('owner decisions:', summary.ownerDecisions.join(', '))
console.log('gaps:', summary.structuralGaps.length, '| intents:', summary.intents, '| flows:', summary.flows)
