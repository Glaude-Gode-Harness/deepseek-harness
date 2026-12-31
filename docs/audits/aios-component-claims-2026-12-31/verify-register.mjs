// Deterministic verifier for the AI OS component register (research stage + completion gate).
// Default: validates the register against re-derived data, client.js anchors/census, the pinned DSH
// index (re-derived from the pin), the pinned 161-slot catalog + attribution, absence assertions and
// any verification-ledger records (including staleness binding and owner-store binding).
// --completion additionally requires: valid slices.json covering every claim; every claim/flow/intent
// to have a valid passing record bound to current definition/code/HEAD/worktree; all required
// store-bound owner records (8 flagged/sign-off claims + INT-14 + FLOW-05); I0 role artifacts for
// screenshot-diff and FLOW-05 owner evidence_refs; target states valid (flows gap/partial only with an
// explicit owner waiver). It fails closed if the Watchdog review-artifact store or git HEAD is unreadable.
// --slices: validates a draft/partial slices.json (plan stage).
// --owner-store <path> (or AIOS_REVIEW_ARTIFACT_STORE): Watchdog review-artifact store override.
// Run: node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs [--completion] [--slices] [--owner-store <path>]
import fs from 'node:fs'
import path from 'node:path'
import shellClaims from './data-claims-shell.mjs'
import chatClaims from './data-claims-chat.mjs'
import appClaims from './data-claims-apps.mjs'
import { intents as rawIntents, flows as rawFlows } from './data-intents-flows.mjs'
import {
  HERE, REPO, INVENTORY_REL, readJson, readGitHead, deriveModel, checkEvidenceEntry,
  derivePinIndex, packageSpecs, pinRoot, EXPECTED_ABSENCE_CLAIMS, EXPECTED_CENSUS, EXPERIMENTAL_PACKAGES,
} from './common.mjs'
import {
  loadLedger, validateLedger, summarizeRecord, summarizeOwner, ownerStorePath, loadOwnerStore,
  validateOwnerBinding, checkFreshness, checkOwnerGateEvidence, OWNER_STORE_DEFAULT,
} from './ledger.mjs'

const AUDIT_DIR = HERE
const completionMode = process.argv.includes('--completion')
const slicesMode = process.argv.includes('--slices')
const failures = []
const fail = (m) => failures.push(m)
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function firstDiff(a, b, p = '') {
  if (eq(a, b)) return null
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of keys) {
      const d = firstDiff(a[k], b[k], p ? p + '.' + k : k)
      if (d) return d
    }
  }
  return p || '(value)'
}

let register, inventory, dshIndex
try { register = readJson(path.join(HERE, 'register.json')) } catch (e) { console.error('FAIL: cannot read register.json: ' + e.message); process.exit(1) }
try { inventory = readJson(path.join(REPO, INVENTORY_REL)) } catch (e) { console.error('FAIL: cannot read DSH inventory: ' + e.message); process.exit(1) }
try { dshIndex = readJson(path.join(HERE, 'dsh-component-index.json')) } catch (e) { console.error('FAIL: cannot read dsh-component-index.json: ' + e.message); process.exit(1) }
const clientPath = path.join(REPO, 'client.js')
const clientText = fs.readFileSync(clientPath, 'utf8')
const clientLines = clientText.split(/\r?\n/)

// ---- 1. Re-derive the model independently from the authoring data + client.js + inventory + index.
const model = deriveModel({ shellClaims, chatClaims, appClaims, intents: rawIntents, flows: rawFlows, clientLines, inventory, dshIndex })
for (const e of model.errors) fail('derive: ' + e)

// ---- 2. Register schema + structural checks (things a data-only derivation cannot see: tampered register).
if (register.schema !== 'aios.component-register/1') fail('register.schema mismatch')
if (!Array.isArray(register.claims) || !register.claims.length) fail('register.claims missing')
if (register.deterministic !== true) fail('register.deterministic must be true (no wall-clock generated_at_utc)')
if ('generated_at_utc' in register) fail('register.generated_at_utc present — generated artifacts must be deterministic')
const regClaims = Array.isArray(register.claims) ? register.claims : []
const regIntents = Array.isArray(register.intents) ? register.intents : []
const regFlows = Array.isArray(register.flows) ? register.flows : []
const seenClaimIds = new Set()
for (const c of regClaims) {
  if (!/^(SH|OC|AP|WD)-\d{2}$/.test(c.id || '')) { fail('bad claim id ' + c.id); continue }
  if (seenClaimIds.has(c.id)) fail('duplicate claim id ' + c.id)
  seenClaimIds.add(c.id)
  if (c.area !== c.id.split('-')[0]) fail(c.id + ': area mismatch')
}
const modelClaimById = new Map(model.claims.map((c) => [c.id, c]))
if (regClaims.length !== model.claims.length) fail(`register claims count ${regClaims.length} differs from re-derived ${model.claims.length}`)
for (const c of regClaims) {
  const exp = modelClaimById.get(c.id)
  if (!exp) { fail(c.id + ': claim is not produced by the authoring data'); continue }
  const reg = {
    id: c.id, area: c.area, name: c.name, aios_symbols: c.aios_symbols, aios_evidence: c.aios_evidence, claim: c.claim,
    dsh: c.dsh, decision: c.decision, action: c.action, acceptance: c.acceptance, evidence_label: c.evidence_label,
    owner_decision_required: c.owner_decision_required, structural_gap: c.structural_gap, absence: c.absence,
  }
  const ex = {
    id: exp.id, area: exp.area, name: exp.name, aios_symbols: exp.aios_symbols, aios_evidence: exp.aios_evidence, claim: exp.claim,
    dsh: exp.dsh, decision: exp.decision, action: exp.action, acceptance: exp.acceptance, evidence_label: exp.evidence_label,
    owner_decision_required: exp.owner_decision_required, structural_gap: exp.structural_gap, absence: exp.absence,
  }
  const d = firstDiff(reg, ex)
  if (d) fail(`${c.id}: register differs from re-derived data at ${d}`)
  if (!Array.isArray(c.aios_evidence) || !c.aios_evidence.length) fail(c.id + ': missing AIOS evidence')
  for (const e of c.aios_evidence || []) for (const m of checkEvidenceEntry(c.id, e, clientLines)) fail(m)
  if ((c.owner_decision_required === true) !== (c.decision === 'owner-decision')) fail(`${c.id}: owner_decision_required must equal (decision === 'owner-decision')`)
  const dd = c.dsh || {}
  if (dd.match === 'none') {
    if ((dd.packages || []).length) fail(c.id + ': match none cannot list DSH packages')
    if ((dd.components || []).length) fail(c.id + ': match none cannot list DSH components')
    if ((dd.slots || []).length) fail(c.id + ': match none cannot list DSH slots (candidate attachment points belong in the note)')
  }
  if (c.evidence_label === 'VERIFIED') fail(c.id + ': evidence_label VERIFIED is retired; use SOURCE-ANCHORED')
  if ((c.absence || []).length && c.evidence_label !== 'SOURCE-ANCHORED') fail(c.id + ': absence claims must be labelled SOURCE-ANCHORED')
}
// Census re-check against the expected 42 functions + 1 class = 43.
const censusRecheck = (() => {
  const entries = []
  clientLines.forEach((line, i) => {
    if (/^ {4}(?:async\s+)?function\s+([A-Z][A-Za-z0-9_$]*)\s*\(/.test(line)) entries.push({ kind: 'function', line: i + 1 })
    else if (/^ {4}class\s+([A-Z][A-Za-z0-9_$]*)\s+extends\s+(?:React\.)?(?:Pure)?Component\b/.test(line)) entries.push({ kind: 'class', line: i + 1 })
  })
  return { functions: entries.filter((e) => e.kind === 'function').length, classes: entries.filter((e) => e.kind === 'class').length }
})()
if (censusRecheck.functions !== EXPECTED_CENSUS.functions) fail(`census re-check: expected ${EXPECTED_CENSUS.functions} functions, got ${censusRecheck.functions}`)
if (censusRecheck.classes !== EXPECTED_CENSUS.classes) fail(`census re-check: expected ${EXPECTED_CENSUS.classes} React class component, got ${censusRecheck.classes}`)
const claimedSymbols = new Map()
for (const c of regClaims) for (const sym of c.aios_symbols || []) {
  if (claimedSymbols.has(sym)) fail(`top-level component ${sym} claimed twice: ${claimedSymbols.get(sym)}, ${c.id}`)
  claimedSymbols.set(sym, c.id)
}
for (const t of model.census.entries) if (!claimedSymbols.has(t.symbol)) fail(`top-level component not claimed: ${t.symbol} (client.js:${t.line}, ${t.kind})`)
if (register.summary?.aiosTopLevelComponentsInClientJs !== EXPECTED_CENSUS.total) fail(`summary top-level count must be ${EXPECTED_CENSUS.total}`)
if (register.summary?.aiosTopLevelComponentsClaimed !== claimedSymbols.size) fail('summary claimed count mismatch')
if (!eq(register.summary?.census, model.census.counts)) fail('summary.census mismatch')
if (register.summary?.census?.total !== EXPECTED_CENSUS.total) fail(`summary.census.total must be ${EXPECTED_CENSUS.total}`)

// ---- 3. Intents / flows: register must match re-derived data; ids/checks/target states enforced.
const INTENT_TARGETS = ['target', 'current-works']
const FLOW_TARGETS = ['target', 'current-works', 'gap', 'partial']
const modelIntentById = new Map(model.intents.map((i) => [i.id, i]))
if (regIntents.length !== model.intents.length) fail(`register intents count ${regIntents.length} differs from re-derived ${model.intents.length}`)
const seenIntentIds = new Set()
for (const it of regIntents) {
  if (!/^INT-\d{2}$/.test(it.id || '')) fail('bad intent id ' + it.id)
  if (seenIntentIds.has(it.id)) fail('duplicate intent id ' + it.id)
  seenIntentIds.add(it.id)
  const exp = modelIntentById.get(it.id)
  if (!exp) { fail(it.id + ': intent is not produced by the authoring data'); continue }
  const strip = (x) => ({ id: x.id, intent: x.intent, trigger: x.trigger, surface: x.surface, status: x.status, target_status: x.target_status, components: x.components, slots: x.slots, dsh: x.dsh, current: x.current, target: x.target, check: x.check })
  const d = firstDiff(strip(it), strip(exp))
  if (d) fail(`${it.id}: register differs from re-derived data at ${d}`)
  if (it.check.id !== `AC-${it.id}`) fail(`${it.id}: check id must be AC-${it.id}`)
  if (!INTENT_TARGETS.includes(it.target_status)) fail(`${it.id}: intent target_status must be target or current-works (got ${it.target_status})`)
  for (const cid of it.components || []) if (!seenClaimIds.has(cid)) fail(`${it.id}: unknown claim ${cid}`)
}
const modelFlowById = new Map(model.flows.map((f) => [f.id, f]))
if (regFlows.length !== model.flows.length) fail(`register flows count ${regFlows.length} differs from re-derived ${model.flows.length}`)
const seenFlowIds = new Set()
for (const f of regFlows) {
  if (!/^FLOW-\d{2}$/.test(f.id || '')) fail('bad flow id ' + f.id)
  if (seenFlowIds.has(f.id)) fail('duplicate flow id ' + f.id)
  seenFlowIds.add(f.id)
  const exp = modelFlowById.get(f.id)
  if (!exp) { fail(f.id + ': flow is not produced by the authoring data'); continue }
  const strip = (x) => ({ id: x.id, name: x.name, status: x.status, target_status: x.target_status, owner_gate: x.owner_gate, purpose: x.purpose, nodes: x.nodes, steps: x.steps, gaps: x.gaps, check: x.check })
  const d = firstDiff(strip(f), strip(exp))
  if (d) fail(`${f.id}: register differs from re-derived data at ${d}`)
  if (f.check.id !== `AC-${f.id}`) fail(`${f.id}: check id must be AC-${f.id}`)
  if (!FLOW_TARGETS.includes(f.target_status)) fail(`${f.id}: flow target_status must be target, current-works, gap or partial (got ${f.target_status})`)
  const nodeIds = new Set((f.nodes || []).map((n) => n.id))
  for (const step of f.steps || []) {
    if (!nodeIds.has(step.from) || !nodeIds.has(step.to)) fail(`${f.id}: step ${step.n} missing endpoint`)
    if (!['works', 'partial', 'custom-duplicate', 'missing'].includes(step.today)) fail(`${f.id}: step ${step.n} bad today status`)
    for (const cid of step.claims || []) if (!seenClaimIds.has(cid)) fail(`${f.id}: step ${step.n} unknown claim ${cid}`)
  }
  for (const n of f.nodes || []) for (const cid of n.claims || []) if (!seenClaimIds.has(cid)) fail(`${f.id}: node ${n.id} unknown claim ${cid}`)
}

// ---- 4. Summary consistency.
const claimsForSummary = regClaims
const countBy = (arr, fn) => arr.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + 1; return acc }, {})
const expectSummary = {
  claims: claimsForSummary.length,
  claimsByArea: countBy(claimsForSummary, (c) => c.area),
  claimsByMatch: countBy(claimsForSummary, (c) => c.dsh?.match),
  claimsByDecision: countBy(claimsForSummary, (c) => c.decision),
  ownerDecisions: claimsForSummary.filter((c) => c.owner_decision_required).map((c) => c.id),
  structuralGaps: claimsForSummary.filter((c) => c.structural_gap).map((c) => c.id),
  intents: regIntents.length,
  intentsByStatus: countBy(regIntents, (i) => i.status),
  intentsByTargetStatus: countBy(regIntents, (i) => i.target_status),
  flows: regFlows.length,
  flowsByStatus: countBy(regFlows, (f) => f.status),
  flowsByTargetStatus: countBy(regFlows, (f) => f.target_status),
}
for (const k of Object.keys(expectSummary)) {
  const d = firstDiff(register.summary?.[k], expectSummary[k], 'summary.' + k)
  if (d) fail(`summary mismatch: ${d}`)
}
if (!eq(expectSummary.ownerDecisions, claimsForSummary.filter((c) => c.decision === 'owner-decision').map((c) => c.id))) fail('summary.ownerDecisions must equal claims with decision=owner-decision')
const expectedOpen = claimsForSummary.filter((c) => c.owner_decision_required).map((c) => c.id)
const openIds = (register.open_decisions || []).map((o) => o.claim)
if (!eq(openIds.slice().sort(), expectedOpen.slice().sort())) fail('open_decisions must list exactly the owner_decision_required claims')
for (const o of register.open_decisions || []) {
  if (o.decision !== 'owner-decision') fail(`open_decisions ${o.claim}: decision must be owner-decision (got ${o.decision})`)
  if (!o.recommended_action || !/Owner to confirm/i.test(o.recommended_action)) fail(`open_decisions ${o.claim}: recommended_action must state the recommendation and "Owner to confirm"`)
}
for (const c of claimsForSummary.filter((x) => x.owner_decision_required)) {
  if (!/Owner to confirm/i.test(c.action || '')) fail(`${c.id}: owner-decision action must state the recommendation and "Owner to confirm"`)
}

// ---- 5. Slot catalog: pinned 161 (not fork 163), cited-slot count, attribution (tightened).
const allSlots = inventory.slots?.all_slots || []
const pinSlotKeys = new Set(allSlots.filter((s) => !new Set(inventory.slots?.delta_pin_to_fork?.added_keys || []).has(s.key)).map((s) => s.key))
const pinCount = inventory.slots?.counts?.pin?.total
const forkCount = inventory.slots?.counts?.fork?.total
if (pinCount !== 161) fail(`inventory pin slot count must be 161 (got ${pinCount})`)
if (forkCount !== 163) fail(`inventory fork slot count must be 163 (got ${forkCount})`)
if (pinSlotKeys.size !== 161) fail(`pinned slot catalog re-derived ${pinSlotKeys.size} keys, expected 161`)
const citedSlots = new Set()
for (const c of regClaims) for (const s of c.dsh?.slots || []) citedSlots.add(s)
for (const it of regIntents) for (const s of it.slots || []) citedSlots.add(s)
for (const s of citedSlots) if (!pinSlotKeys.has(s)) fail(`cited slot ${s} is not in the pinned 161-slot catalog`)
if (register.summary?.citedSlots !== citedSlots.size) fail(`summary.citedSlots mismatch (register ${register.summary?.citedSlots}, actual ${citedSlots.size})`)
if (register.summary?.pinnedSlotCatalog !== 161) fail('summary.pinnedSlotCatalog must be 161')
if (register.summary?.forkSlotCatalog !== 163) fail('summary.forkSlotCatalog must be 163')

// ---- 6. Absence assertions re-checked against client.js (and index for export-absent).
let absencePatterns = 0
let absencePassed = 0
for (const c of regClaims) {
  for (const a of c.absence || []) {
    if (a.scope === 'client.js') {
      if (a.kind !== 'literal-absent') { fail(`${c.id}: absence on client.js must be kind literal-absent`); continue }
      for (const p of a.patterns || []) {
        absencePatterns++
        let idx = 0, count = 0
        while ((idx = clientText.indexOf(p, idx)) !== -1) { count++; idx += p.length || 1 }
        if (count > 0) {
          const lines = []
          clientLines.forEach((l, i) => { if (l.includes(p)) lines.push(i + 1) })
          fail(`${c.id}: ABSENCE ASSERTION FAILED — pattern ${JSON.stringify(p)} now occurs ${count} time(s) at client.js lines ${lines.slice(0, 10).join(', ')}; update the claim (the world changed)`)
        } else absencePassed++
      }
    } else if (a.scope === 'dsh-index' || a.scope === 'all-client-packages') {
      if (a.kind !== 'export-absent') { fail(`${c.id}: absence on ${a.scope} must be kind export-absent`); continue }
      for (const p of a.patterns || []) {
        absencePatterns++
        const hits = Object.values(dshIndex.packages || {}).filter((pkg) => (pkg.exports || []).includes(p)).map((pkg) => pkg.key)
        if (hits.length) fail(`${c.id}: ABSENCE ASSERTION FAILED — export ${p} is present in indexed package(s) ${hits.join(', ')}`)
        else absencePassed++
      }
    } else fail(`${c.id}: absence scope ${JSON.stringify(a.scope)} is not checked`)
  }
}
for (const id of EXPECTED_ABSENCE_CLAIMS) {
  const c = regClaims.find((x) => x.id === id)
  if (!c) { fail(`absence claim ${id} missing`); continue }
  if (!(c.absence || []).length) fail(`${id}: required explicit absence assertion is missing (negative claim must be re-checked)`)
}
if (absencePatterns !== (register.summary?.absenceAssertions ?? -1)) fail(`summary.absenceAssertions mismatch (register ${register.summary?.absenceAssertions}, actual ${absencePatterns})`)

// ---- 7. DSH index provenance: baseline vs inventory pin, ALL 84 + ALL experimental client packages, re-derive from pin.
const EXPECTED_EXP = EXPERIMENTAL_PACKAGES.length
const pin = inventory.revisions?.pin || {}
if (dshIndex.schema !== 'aios.dsh-component-index/2') fail('dsh-component-index.schema must be aios.dsh-component-index/2')
if (dshIndex.dsh_version !== pin.root_package_version) fail(`dsh-index dsh_version ${dshIndex.dsh_version} does not match inventory pin ${pin.root_package_version}`)
if (!dshIndex.baseline || dshIndex.baseline.git_commit !== pin.git_commit) fail(`dsh-index baseline.git_commit ${dshIndex.baseline?.git_commit} does not match inventory pin ${pin.git_commit}`)
if (dshIndex.baseline?.dsh_version !== pin.root_package_version) fail('dsh-index baseline.dsh_version does not match inventory pin version')
if (dshIndex.baseline?.slot_entries !== 161) fail('dsh-index baseline.slot_entries must be 161')
if (dshIndex.baseline?.slot_entries_fork !== 163) fail('dsh-index baseline.slot_entries_fork must be 163')
if (dshIndex.baseline?.inventory_client_packages !== 84) fail('dsh-index baseline.inventory_client_packages must be 84')
if (dshIndex.baseline?.experimental_packages !== EXPECTED_EXP) fail(`dsh-index baseline.experimental_packages must be ${EXPECTED_EXP} (all pinned experimental client packages)`)
if (dshIndex.pin?.logical_ref !== 'deepseek-harness@' + pin.git_commit) fail('dsh-index pin.logical_ref mismatch')
const idxPkgs = dshIndex.packages || {}
const idxKeys = Object.keys(idxPkgs).sort()
const invDirs = (inventory.client_packages || []).map((p) => p.dir).sort()
for (const dir of invDirs) if (!idxPkgs[dir] || idxPkgs[dir].kind !== 'client') fail(`dsh-index missing inventory client package ${dir}`)
const expectedExpKeys = EXPERIMENTAL_PACKAGES.map((e) => e.key).sort()
for (const k of expectedExpKeys) if (!idxPkgs[k] || idxPkgs[k].kind !== 'experimental') fail(`dsh-index missing experimental package ${k} (all pinned experimental client packages must be indexed)`)
for (const k of idxKeys) if (k.startsWith('experimental/') && idxPkgs[k].kind !== 'experimental') fail(`dsh-index ${k} has wrong kind`)
const idxCounts = dshIndex.counts || {}
const actualCounts = {
  client_packages_inventory: (inventory.client_packages || []).length,
  client_packages_indexed: idxKeys.filter((k) => idxPkgs[k].kind === 'client').length,
  experimental_packages_indexed: idxKeys.filter((k) => idxPkgs[k].kind === 'experimental').length,
  total_packages: idxKeys.length,
  uppercase_exports: idxKeys.reduce((n, k) => n + (idxPkgs[k].exports || []).length, 0),
}
for (const k of Object.keys(actualCounts)) if (idxCounts[k] !== actualCounts[k]) fail(`dsh-index counts.${k} mismatch (${idxCounts[k]} vs ${actualCounts[k]})`)
if (actualCounts.client_packages_indexed !== 84) fail(`dsh-index covers ${actualCounts.client_packages_indexed} client packages; expected all 84`)
if (actualCounts.experimental_packages_indexed !== EXPECTED_EXP) fail(`dsh-index covers ${actualCounts.experimental_packages_indexed} experimental packages; expected all ${EXPECTED_EXP} pinned experimental client packages`)
if (!eq(register.summary?.dshIndex, actualCounts)) fail('summary.dshIndex mismatch')
if ((dshIndex.missing || []).length) fail('dsh-index.missing must be empty')
if (/[A-Za-z]:[\\/]/.test(fs.readFileSync(path.join(HERE, 'dsh-component-index.json'), 'utf8'))) fail('dsh-component-index.json contains a host-absolute path')
const derivedIdx = derivePinIndex({ pin: pinRoot(), inventory, specs: packageSpecs(inventory) })
if (derivedIdx.errors.length || !derivedIdx.packages) {
  for (const e of derivedIdx.errors) fail('DSH PIN CHECK FAILED (fail closed): ' + e)
} else {
  const derKeys = Object.keys(derivedIdx.packages).sort()
  if (!eq(derKeys, idxKeys)) fail('dsh-index package set differs from the pinned checkout re-derivation')
  for (const k of derKeys) {
    const a = idxPkgs[k], b = derivedIdx.packages[k]
    if (!a) { fail(`dsh-index missing ${k} (present in pin re-derivation)`); continue }
    if (a.name !== b.name) fail(`dsh-index ${k}: name mismatch (${a.name} vs pin ${b.name})`)
    if (a.version_pin !== b.version_pin) fail(`dsh-index ${k}: version mismatch (${a.version_pin} vs pin ${b.version_pin})`)
    if (a.kind !== b.kind) fail(`dsh-index ${k}: kind mismatch`)
    if (!eq(a.exports, b.exports)) fail(`dsh-index ${k}: exports differ from the pinned checkout re-derivation (index tampered or stale)`)
  }
  if (!eq(derivedIdx.baseline, dshIndex.baseline)) fail('dsh-index baseline differs from the inventory pin baseline')
  if (!eq(derivedIdx.counts, dshIndex.counts)) fail('dsh-index counts differ from pin re-derivation')
}

// ---- 8. Verification ledger: validate every record (structural); compare register state.
const ledger = loadLedger(AUDIT_DIR)
const ledgerResult = validateLedger(ledger, model, { repoRoot: REPO, auditDir: AUDIT_DIR })
for (const e of ledgerResult.errors) fail('verification ledger: ' + e)
const regClaimById = new Map(regClaims.map((c) => [c.id, c]))
const regFlowById = new Map(regFlows.map((f) => [f.id, f]))
const regIntentById = new Map(regIntents.map((i) => [i.id, i]))
function checkVerificationState(kind, regObj, entry, ownerEntry) {
  const expStatus = kind === 'claim' ? (entry ? 'verified' : 'not_started') : undefined
  if (kind === 'claim' && regObj.implementation_status !== expStatus) {
    fail(`${regObj.id}: implementation_status=${regObj.implementation_status} but the ledger says ${expStatus} (verification is never self-asserted; rebuild with build-register.mjs)`)
  }
  const expVer = entry ? summarizeRecord(entry) : null
  if (!eq(regObj.verification ?? null, expVer)) fail(`${regObj.id}: register verification summary does not match the verification ledger${entry ? ' (rebuild with build-register.mjs)' : ' (self-asserted verification without a ledger record)'}`)
  const expOwner = ownerEntry ? summarizeOwner(ownerEntry) : null
  if (!eq(regObj.owner_decision ?? null, expOwner)) fail(`${regObj.id}: register owner_decision does not match the verification ledger`)
}
for (const c of regClaims) checkVerificationState('claim', c, ledgerResult.claimRecords.get(c.id), ledgerResult.ownerRecords.get('claim:' + c.id))
for (const f of regFlows) checkVerificationState('flow', f, ledgerResult.flowRecords.get(f.id), ledgerResult.ownerRecords.get('flow:' + f.id))
for (const it of regIntents) checkVerificationState('intent', it, ledgerResult.intentRecords.get(it.id), ledgerResult.ownerRecords.get('intent:' + it.id))
const expectedVerSummary = {
  claims_verified: regClaims.filter((c) => ledgerResult.claimRecords.has(c.id)).length,
  flows_verified: regFlows.filter((f) => ledgerResult.flowRecords.has(f.id)).length,
  intents_verified: regIntents.filter((i) => ledgerResult.intentRecords.has(i.id)).length,
  owner_decisions: ledgerResult.ownerRecords.size,
}
if (!eq(register.summary?.verification, expectedVerSummary)) fail('summary.verification mismatch against the ledger')

// ---- 9. R-03 staleness binding: recompute definition/source/HEAD/worktree for every present record.
let actualHead = null
try { actualHead = readGitHead(REPO) } catch (e) { actualHead = null }
const freshnessCtx = { repoRoot: REPO, auditDir: AUDIT_DIR, gitHead: actualHead }
function freshness(kind, entry, subject) {
  if (!entry) return
  const errs = checkFreshness(entry.record, kind, subject, freshnessCtx)
  for (const m of errs) fail(`${entry.file}: ${m}`)
}
for (const [id, entry] of ledgerResult.claimRecords) freshness('claim', entry, regClaimById.get(id) || modelClaimById.get(id))
for (const [id, entry] of ledgerResult.flowRecords) freshness('flow', entry, regFlowById.get(id) || modelFlowById.get(id))
for (const [id, entry] of ledgerResult.intentRecords) freshness('intent', entry, regIntentById.get(id) || modelIntentById.get(id))
if ((ledgerResult.claimRecords.size || ledgerResult.flowRecords.size || ledgerResult.intentRecords.size) && !actualHead) {
  fail('STALE: cannot read the repository git HEAD (fail closed) — verification records cannot be bound to this checkout')
}

// ---- 10. R-01/R-02 owner-route store binding + I0 role evidence.
const ownerEntries = [...ledgerResult.ownerRecords.entries()]
const storeArg = ownerStorePath(process.argv.slice(2), process.env)
if (storeArg.error) fail('owner store argument: ' + storeArg.error)
const storePath = storeArg.path
const ownerStoreNeeded = completionMode || ownerEntries.length > 0
let ownerStore = null
let ownerStoreStatus = ''
if (ownerStoreNeeded) {
  if (!storeArg.error) {
    ownerStore = loadOwnerStore(storePath)
    if (!ownerStore.ok) {
      ownerStoreStatus = 'UNREADABLE'
      fail(`owner-route Watchdog review-artifact store unreadable (fail closed): ${ownerStore.error}`)
    } else {
      ownerStoreStatus = `OK (revision ${ownerStore.revision}, ${ownerStore.artifacts.length} artifacts)`
      for (const [key, entry] of ownerEntries) {
        for (const m of validateOwnerBinding(entry.record, ownerStore, entry.record.subject_id)) fail(`${entry.file}: ${m}`)
      }
      for (const f of regFlows) {
        if (f.owner_gate !== true) continue
        const ownerEntry = ledgerResult.ownerRecords.get('flow:' + f.id)
        if (ownerEntry) for (const m of checkOwnerGateEvidence(f, ownerEntry, ledgerResult.flowRecords.get(f.id))) fail(`${ownerEntry.file}: ${m}`)
      }
    }
  } else ownerStoreStatus = 'UNREADABLE (bad argument)'
} else ownerStoreStatus = 'not read (0 owner records; --completion requires it)'

// ---- 11. Slice gate. Research stage: no slices.json (plan stage). --completion REQUIRES a valid slices.json covering every claim.
const slicesPath = path.join(HERE, 'slices.json')
function validateSlices(sp, { requireAllClaims }) {
  const errs = []
  if (!sp || typeof sp !== 'object' || Array.isArray(sp)) return { errs: ['slices.json must be a JSON object'], sliceCount: 0, mapped: 0 }
  if (sp.schema !== 'aios.slice-plan/1') errs.push('slices.json: schema must be aios.slice-plan/1')
  const slices = Array.isArray(sp.slices) ? sp.slices : []
  if (!slices.length) errs.push('slices.json: slices must be a non-empty array')
  const sliceIds = new Set()
  const claimInSlice = new Map()
  for (const s of slices) {
    if (!/^SLICE-\d{2}$/.test(s.id || '')) errs.push('slices.json: bad slice id ' + s.id)
    if (sliceIds.has(s.id)) errs.push('slices.json: duplicate slice id ' + s.id)
    sliceIds.add(s.id)
    const claims = Array.isArray(s.claims) ? s.claims : []
    const checks = Array.isArray(s.checks) ? s.checks : []
    if (!claims.length) errs.push(`slices.json ${s.id}: slice has no claims — rejected`)
    if (!checks.length) errs.push(`slices.json ${s.id}: slice has no checks — rejected`)
    for (const cid of claims) {
      if (!seenClaimIds.has(cid)) { errs.push(`slices.json ${s.id}: unknown/unclaimed claim ${cid}`); continue }
      if (claimInSlice.has(cid)) errs.push(`slices.json: claim ${cid} appears in two slices (${claimInSlice.get(cid)}, ${s.id})`)
      claimInSlice.set(cid, s.id)
      if (!checks.includes('AC-' + cid)) errs.push(`slices.json ${s.id}: claim ${cid} has no matching check AC-${cid}`)
    }
    for (const ck of checks) {
      if (!/^AC-(SH|OC|AP|WD)-\d{2}$/.test(ck)) errs.push(`slices.json ${s.id}: bad check id ${ck} (slice checks must be claim acceptance checks AC-<claim>; flow/intent checks are not slice claims)`)
    }
  }
  if (requireAllClaims) {
    for (const cid of seenClaimIds) if (!claimInSlice.has(cid)) errs.push(`slices.json: claim ${cid} is not mapped to any slice — completion requires every claim mapped to a slice`)
  }
  return { errs, sliceCount: slices.length, mapped: claimInSlice.size }
}
let sliceStatus = 'plan-stage (slices.json not authored; --completion REQUIRES slices.json covering every claim)'
const slicesPresent = fs.existsSync(slicesPath)
let slicesForCompletion = null
if (slicesMode && !completionMode) {
  if (!slicesPresent) { fail('--slices: slices.json is missing'); sliceStatus = 'FAILED (missing slices.json)' } else {
    let sp = null; try { sp = readJson(slicesPath) } catch (e) { fail('slices.json: invalid JSON: ' + e.message) }
    if (sp) { const r = validateSlices(sp, { requireAllClaims: false }); for (const e of r.errs) fail(e); sliceStatus = r.errs.length ? 'FAILED' : `PASS (${r.sliceCount} slices, ${r.mapped} claims mapped)` }
  }
} else if (!completionMode && slicesPresent) {
  let sp = null; try { sp = readJson(slicesPath) } catch (e) { fail('slices.json: invalid JSON: ' + e.message) }
  if (sp) { const r = validateSlices(sp, { requireAllClaims: false }); for (const e of r.errs) fail(e); sliceStatus = r.errs.length ? 'FAILED' : `PASS (${r.sliceCount} slices, ${r.mapped} claims mapped)` }
} else if (completionMode) {
  if (!slicesPresent) {
    slicesForCompletion = ['plan slices missing: slices.json is required at completion (author the plan slices; research stage has none)']
    sliceStatus = 'FAILED (missing slices.json)'
  } else {
    let sp = null; try { sp = readJson(slicesPath) } catch (e) { slicesForCompletion = ['slices.json: invalid JSON: ' + e.message] }
    if (!slicesForCompletion && sp) {
      const r = validateSlices(sp, { requireAllClaims: true })
      slicesForCompletion = r.errs
      sliceStatus = r.errs.length ? `FAILED (${r.errs.length} slice problem(s))` : `PASS (${r.sliceCount} slices, ${r.mapped}/${seenClaimIds.size} claims mapped)`
    } else if (!sliceStatus.startsWith('FAILED')) sliceStatus = 'FAILED (invalid slices.json)'
  }
}

// ---- 12. Completion gate: ledger records + staleness + owner store authority + I0 roles + target state + slices.
const structuralFailures = failures.slice()
const completion = { claims: [], flows: [], intents: [], owners: [], targets: [], slices: slicesForCompletion || [] }
if (completionMode) {
  for (const c of regClaims) {
    const entry = ledgerResult.claimRecords.get(c.id)
    if (!entry) completion.claims.push(`${c.id}: no passing verification record verification/${c.acceptance.check_id}.json`)
    const needsOwner = c.owner_decision_required === true || c.acceptance.method === 'owner-signoff'
    if (needsOwner && !ledgerResult.ownerRecords.has('claim:' + c.id)) {
      completion.owners.push(`${c.id}: missing owner decision record verification/OWNER-${c.id}.json${c.owner_decision_required ? ' (owner_decision_required)' : ' (owner-signoff acceptance)'} — must be bound to an accepted owner-route decision in the Watchdog review-artifact store`)
    }
  }
  for (const f of regFlows) {
    const entry = ledgerResult.flowRecords.get(f.id)
    if (!entry) completion.flows.push(`${f.id}: no passing verification record verification/AC-${f.id}.json`)
    else if (entry.record.check_id !== f.check.id) completion.flows.push(`${f.id}: verification check_id ${entry.record.check_id} must equal ${f.check.id}`)
    if (!['target', 'current-works'].includes(f.target_status)) {
      if (!ledgerResult.ownerRecords.has('flow:' + f.id)) completion.targets.push(`${f.id}: target_status ${f.target_status} is gap/partial and needs an explicit owner waiver record verification/OWNER-${f.id}.json (store-bound owner decision)`)
    }
    if (f.owner_gate === true && !ledgerResult.ownerRecords.has('flow:' + f.id)) {
      completion.owners.push(`${f.id}: owner-gated flow is missing verification/OWNER-${f.id}.json owner decision record (store-bound)`)
    }
  }
  for (const it of regIntents) {
    const entry = ledgerResult.intentRecords.get(it.id)
    if (!entry) completion.intents.push(`${it.id}: no passing verification record verification/AC-${it.id}.json`)
    else if (entry.record.check_id !== it.check.id) completion.intents.push(`${it.id}: verification check_id ${entry.record.check_id} must equal ${it.check.id}`)
    if (!['target', 'current-works'].includes(it.target_status)) completion.targets.push(`${it.id}: intent target_status ${it.target_status} is gap/partial (must be target or current-works; intents are not waivable)`)
    if (it.check.method === 'owner-signoff' && !ledgerResult.ownerRecords.has('intent:' + it.id)) {
      completion.owners.push(`${it.id}: missing owner decision record verification/OWNER-${it.id}.json (owner-signoff acceptance) — must be bound to an accepted owner-route decision in the Watchdog review-artifact store`)
    }
  }
}
const completionCount = completion.claims.length + completion.flows.length + completion.intents.length + completion.owners.length + completion.targets.length + completion.slices.length

// ---- 13. Output.
const evidenceEntries = regClaims.reduce((n, c) => n + (c.aios_evidence || []).length, 0)
const evidenceKeys = new Set()
for (const c of regClaims) for (const e of c.aios_evidence || []) evidenceKeys.add([e.path, e.line, e.contains, e.occurrence].join(':'))
const verifiedClaims = regClaims.filter((c) => c.implementation_status === 'verified').length
const flowPass = regFlows.filter((f) => f.verification && f.verification.result === 'pass').length
const intentPass = regIntents.filter((i) => i.verification && i.verification.result === 'pass').length

if (!completionMode && structuralFailures.length) {
  console.error('FAIL: component register — research completeness — ' + structuralFailures.length + ' problem(s)')
  for (const m of structuralFailures.slice(0, 140)) console.error(' - ' + m)
  if (structuralFailures.length > 140) console.error(' - ... ' + (structuralFailures.length - 140) + ' more')
  process.exit(1)
}
if (completionMode && (structuralFailures.length || completionCount)) {
  console.error('COMPLETION GATE: NOT COMPLETE')
  if (structuralFailures.length) {
    console.error('Structure problems: ' + structuralFailures.length)
    for (const m of structuralFailures.slice(0, 100)) console.error(' - ' + m)
  }
  const total = completion.claims.length + completion.flows.length + completion.intents.length + completion.owners.length + completion.targets.length + completion.slices.length
  console.error(`Unverified/incomplete items: ${total} (claims ${completion.claims.length}/${regClaims.length}; flows ${completion.flows.length}/${regFlows.length}; intents ${completion.intents.length}/${regIntents.length}; owner decisions missing ${completion.owners.length}; target-state problems ${completion.targets.length}; plan slices ${completion.slices.length})`)
  const lines = [...completion.claims, ...completion.flows, ...completion.intents, ...completion.owners, ...completion.targets, ...completion.slices]
  for (const m of lines.slice(0, 120)) console.error(' - ' + m)
  if (lines.length > 120) console.error(' - ... ' + (lines.length - 120) + ' more')
  process.exit(1)
}

const banner = completionMode ? 'PASS: component register — COMPLETION gate' : 'PASS: component register — research completeness'
console.log(banner)
console.log(' - schema: ' + register.schema + ' (deterministic; no wall-clock)')
console.log(' - claims: ' + regClaims.length + ' | AI OS top-level components: ' + claimedSymbols.size + '/' + EXPECTED_CENSUS.total + ' (' + model.census.counts.functions + ' functions + ' + model.census.counts.classes + ' React class; asserted census)')
console.log(' - match: ' + Object.entries(expectSummary.claimsByMatch).map(([k, v]) => k + '=' + v).join(', '))
console.log(' - decision: ' + Object.entries(expectSummary.claimsByDecision).map(([k, v]) => k + '=' + v).join(', '))
console.log(' - owner decisions flagged: ' + expectSummary.ownerDecisions.length + ' (all decision=owner-decision; ' + expectSummary.ownerDecisions.join(', ') + ') | structural gaps: ' + expectSummary.structuralGaps.length)
console.log(' - intents: ' + regIntents.length + ' | flows: ' + regFlows.length + ' (all target_status target/current-works; current statuses honest)')
console.log(' - evidence anchors: ' + evidenceEntries + ' entries (' + evidenceKeys.size + ' unique) re-resolved: occurrence index + SHA-256 line context matched')
console.log(' - absence assertions re-checked: ' + absencePassed + '/' + absencePatterns + ' passed across ' + regClaims.filter((c) => (c.absence || []).length).map((c) => c.id).join(', '))
console.log(' - DSH index: ' + actualCounts.total_packages + ' packages (' + actualCounts.client_packages_indexed + ' client + ' + actualCounts.experimental_packages_indexed + ' pinned experimental client packages incl. client-ui-forge), ' + actualCounts.uppercase_exports + ' uppercase exports; baseline ' + pin.git_commit + ' @ ' + pin.root_package_version + '; re-derived from pin and matched')
console.log(' - DSH slots: ' + citedSlots.size + ' cited unique, all in pinned ' + pinCount + '-slot catalog (fork ' + forkCount + ' catalog not used for validation); attribution checked (registration/declaration or a cited component that occupies the slot)')
console.log(' - verification ledger: claims ' + verifiedClaims + '/' + regClaims.length + ', flows ' + flowPass + '/' + regFlows.length + ', intents ' + intentPass + '/' + regIntents.length + ', owner decisions ' + ledgerResult.ownerRecords.size + ' (schema validated, digests recomputed, staleness binding checked; records present: ' + ledger.records.length + ')')
console.log(' - owner-route store: ' + ownerStoreStatus + ' — the verifier cannot authenticate a human; it validates the binding to accepted owner-route decisions')
console.log(' - slice gate: ' + sliceStatus)
if (completionMode) {
  console.log(' - COMPLETION: verified claims ' + verifiedClaims + '/' + regClaims.length + '; verified flows ' + flowPass + '/' + regFlows.length + '; verified intents ' + intentPass + '/' + regIntents.length + '; owner decisions ' + ledgerResult.ownerRecords.size + ' (store-bound); target states valid; slices valid and complete')
} else {
  console.log(' - Completion gate: run with --completion (currently verified ' + verifiedClaims + '/' + regClaims.length + ' claims, ' + flowPass + '/' + regFlows.length + ' flows, ' + intentPass + '/' + regIntents.length + ' intents; research stage has no slices.json and no verification records — expected)')
}
