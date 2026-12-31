// Build the research-stage component register (register.json + COMPONENT-REGISTER.md).
// Read-only against client.js, the DSH inventory/index and the verification ledger; writes only this audit folder.
// Deterministic: no wall-clock timestamps; two builds from the same inputs are byte-identical.
// Verification state is NEVER self-asserted: it is merged from the separate verification/ ledger
// (validated here too), so a rebuild preserves verified claims/flows/intents and owner decisions.
// Run: node docs/audits/aios-component-claims-2026-12-31/build-register.mjs
import fs from 'node:fs'
import path from 'node:path'
import shellClaims from './data-claims-shell.mjs'
import chatClaims from './data-claims-chat.mjs'
import appClaims from './data-claims-apps.mjs'
import { intents as rawIntents, flows as rawFlows } from './data-intents-flows.mjs'
import { HERE, REPO, INVENTORY_REL, readJson, deriveModel } from './common.mjs'
import { loadLedger, validateLedger, summarizeRecord, summarizeOwner } from './ledger.mjs'

const AUDIT_DIR = HERE
const OUT_JSON = path.join(HERE, 'register.json')
const OUT_MD = path.join(HERE, 'COMPONENT-REGISTER.md')
const clientLines = fs.readFileSync(path.join(REPO, 'client.js'), 'utf8').split(/\r?\n/)
let inventory
try { inventory = readJson(path.join(REPO, INVENTORY_REL)) } catch (e) {
  console.error('BUILD FAILED: cannot read ' + INVENTORY_REL + ': ' + e.message)
  process.exit(1)
}
let dshIndex
try { dshIndex = readJson(path.join(HERE, 'dsh-component-index.json')) } catch (e) {
  console.error('BUILD FAILED: cannot read dsh-component-index.json (run build-dsh-index.mjs first): ' + e.message)
  process.exit(1)
}

const model = deriveModel({ shellClaims, chatClaims, appClaims, intents: rawIntents, flows: rawFlows, clientLines, inventory, dshIndex })
const errors = [...model.errors]

// Validate the separate verification ledger before merging anything. Any malformed record fails the build.
const ledger = loadLedger(AUDIT_DIR)
const ledgerResult = validateLedger(ledger, model, { repoRoot: REPO, auditDir: AUDIT_DIR })
for (const e of ledgerResult.errors) errors.push('verification ledger: ' + e)

if (errors.length) {
  console.error('BUILD FAILED (' + errors.length + '): no file was written')
  for (const e of errors) console.error(' - ' + e)
  process.exit(1)
}

const { claims, intents, flows, summary } = model
const verified = { claims: 0, flows: 0, intents: 0, ownerDecisions: ledgerResult.ownerRecords.size }
for (const c of claims) {
  const entry = ledgerResult.claimRecords.get(c.id)
  c.implementation_status = entry ? 'verified' : 'not_started'
  c.verification = entry ? summarizeRecord(entry) : null
  c.owner_decision = ledgerResult.ownerRecords.has('claim:' + c.id) ? summarizeOwner(ledgerResult.ownerRecords.get('claim:' + c.id)) : null
  if (entry) verified.claims++
}
for (const f of flows) {
  const entry = ledgerResult.flowRecords.get(f.id)
  f.verification = entry ? summarizeRecord(entry) : null
  f.owner_decision = ledgerResult.ownerRecords.has('flow:' + f.id) ? summarizeOwner(ledgerResult.ownerRecords.get('flow:' + f.id)) : null
  if (entry) verified.flows++
}
for (const it of intents) {
  const entry = ledgerResult.intentRecords.get(it.id)
  it.verification = entry ? summarizeRecord(entry) : null
  it.owner_decision = ledgerResult.ownerRecords.has('intent:' + it.id) ? summarizeOwner(ledgerResult.ownerRecords.get('intent:' + it.id)) : null
  if (entry) verified.intents++
}
summary.verification = {
  claims_verified: verified.claims,
  flows_verified: verified.flows,
  intents_verified: verified.intents,
  owner_decisions: verified.ownerDecisions,
}

const register = {
  schema: 'aios.component-register/1',
  title: 'AI OS Desktop component claims, DSH match map, component flows and intent-driven shell map',
  generated_by: 'docs/audits/aios-component-claims-2026-12-31/build-register.mjs',
  deterministic: true,
  status: 'RESEARCH STAGE result for owner review (Gate R1), repaired against independent reviews T-899/T-900/T-901 (T-904) and their round-2 re-reviews T-909/T-910/T-911 (T-912). Not a plan approval; no implementation started. Supersedes the prose-led plan as the basis for the next plan.',
  goal: 'G-212', northstar: 'G-170', task: 'T-898 research stage; T-904/T-912 repair',
  method: {
    unit: 'One claim per AI OS component: current state -> actual pinned DSH component(s) or closest match -> decision -> concrete action -> acceptance check. Intents map the user-facing shell; flows map component sequences with honest current-state step status and a target state.',
    aios_source: 'client.js (' + clientLines.length + ' lines, computed at build time). Top-level React component census is asserted: ' + model.census.counts.functions + ' 4-space function/async-function components + ' + model.census.counts.classes + ' React class component (' + model.census.counts.total + ' total; class = DesktopBoundary). Every evidence anchor records the literal needle, the 1-based occurrence index, the resolved line and a SHA-256 context hash of that line.',
    dsh_source: 'Pinned DSH ' + (inventory.revisions?.pin?.root_package_version || '') + ' checkout (commit ' + (inventory.revisions?.pin?.git_commit || '') + '): dsh-component-index.json covers all ' + summary.dshIndex.client_packages_indexed + ' inventory client packages plus ALL ' + summary.dshIndex.experimental_packages_indexed + ' pinned experimental packages with client sources (13 client-ui-* packages including client-ui-forge, plus inspector, liveshare, session-auto-resume, session-inspector, timeline/@deepseek-ai/dsh-timeline and webworker-runtime). Slots and package roster come from ../aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json. The pin is re-derived and compared by verify-register.mjs; any further pinned experimental package with src/client fails closed until indexed; the local checkout path is never recorded (logical pin ref only).',
    shell_contract: 'APP-UI-CONTRACT.md and UI-CONVERSATION.md in the owner ai-os-bundle (outside this repo; logical reference, not hashed): chat + one view + one footer + intent-driven user menu; six verbs + three capabilities (Steer chat, Create container, App settings); sections 1-4, 5.2, 7.1. No-redesign constraint: docs/audits/aios-dsh-ui-fork-merge-2026-12-31/09-integration-not-design.md gates I0-I5 (the existing AI OS UI is accepted as-is; any visible difference is declared and owner-approved with before/after screenshots, region diff and owner visual sign-off).',
    match_classes: {
      exact: 'DSH provides the same component/behaviour in the pinned source (experimental/off-by-default status is stated in the claim); replace the AI OS duplicate where enabled and approved.',
      closest: 'Nearest real DSH component/slot; AI OS behaviour differs in part.',
      compose: 'No single DSH component; compose from DSH components/slots.',
      none: 'No DSH equivalent found in the INDEXED pinned packages (84 inventory client + 19 pinned experimental client packages) by the source-level uppercase export scan; AI OS extension stays.',
      'already-native': 'AI OS already registers/uses the native DSH surface.',
    },
    decisions: {
      'reuse-dsh': 'Adopt the DSH component as the implementation (absent AI OS surface or direct swap).',
      'adapt-via-slot': 'Keep the AI OS surface/capability; wire the DSH component/slot inside it.',
      'retire-aios-duplicate': 'Remove the AI OS duplicate where DSH owns the behaviour.',
      'keep-aios-extension': 'No (or only a documentation) DSH equivalent; AI OS keeps ownership (may reuse primitives/services).',
      'owner-decision': 'Owner must choose before this component is changed; the action states the recommendation and "Owner to confirm". Every owner_decision_required claim has decision owner-decision and vice versa.',
    },
    evidence_labels: {
      'SOURCE-ANCHORED': 'The cited AI OS source line(s) and/or pinned export(s) were read at the recorded occurrence/context hash. NOT a passed acceptance check and NOT implementation verification. (Renamed from the old VERIFIED label to avoid colliding with implementation_status=verified.)',
      INFERRED: 'Lead analysis against source/inventory, not proven at runtime and not a source-anchor claim.',
      UNKNOWN: 'Not established.',
    },
    verification_ledger: 'Verification records live in the separate verification/ folder (one JSON file per claim/flow/intent check + OWNER-<id>.json per owner decision; schema in verification/README.md). Each record is bound to its subject definition (subject_sha256), the source files (source_sha256 for client.js and index.js) and the repository revision (code_revision.git_head = repository HEAD; worktree_diff_sha256 = recomputed worktree evidence fingerprint); the verifier recomputes these and reports STALE when code/definition/inputs changed. Owner decisions are authenticated ONLY by the Watchdog review-artifact store (default C:/Users/jason/.dsh/storages/aios_review_artifacts.json; override --owner-store <path> or AIOS_REVIEW_ARTIFACT_STORE): each OWNER-<id>.json.artifact_id must exist there with decisionRequested=true, decision.status accepted/approved, decision.decidedBy=owner, decision.choice = the OWNER decision, decision.decidedAt = the OWNER at, and an artifact title/subject/summary naming the subject id. The verifier cannot authenticate a human; it validates that binding and fails closed if the store cannot be read during --completion. screenshot-diff records must carry role-tagged before-screenshot/after-screenshot/region-diff artifacts; owner-gated FLOW-05 OWNER evidence_refs must point at those artifacts. build-register.mjs validates and merges the ledger; --completion exits 0 only when every claim, flow and intent has a valid passing record, the required owner records are bound to the store, and valid slices.json covers every claim.',
    completion_rule: 'Complete only when all structural checks pass, slices.json is present, valid and maps every claim (claim->slice gate), every in-scope claim has a valid passing verification record in verification/AC-<claim>.json, every flow has AC-FLOW-<id>.json (check_id matching flow.check.id) with target_status target/current-works (a gap/partial flow target requires an explicit OWNER-<flow>.json waiver), every intent has AC-INT-<id>.json with target_status target/current-works, every owner_decision_required claim and owner-signoff claim (7 owner-signoff + 1 owner-decision = 8 claims) has a store-bound OWNER-<claim>.json, the owner-signoff intent INT-14 has OWNER-INT-14.json, and owner-gated FLOW-05 has OWNER-FLOW-05.json whose evidence_refs point at the role-tagged I0 artifacts. That is 10 store-bound owner records. The verifier cannot authenticate a human; owner authority is the Watchdog review-artifact store binding. Run: node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --completion (exits non-zero until then).',
    absence_checks: 'Claims OC-14, OC-15, OC-16 and AP-16 carry explicit `absence` assertions (literal-absent patterns); verify-register.mjs re-checks them against client.js on every run and fails if a pattern appears. Absence claims are labelled SOURCE-ANCHORED, never VERIFIED.',
    slice_gate: 'verify-register.mjs validates slices.json (aios.slice-plan/1: slice id -> claim IDs + acceptance checks): unknown/unclaimed claim, a claim in two slices, a slice with no claim/check, and non-claim check ids are rejected. The research stage has NO slices.json (research output does not embed an implementation plan); --completion REQUIRES slices.json present, valid and covering every claim, so completion therefore fails until the plan slices exist. --slices validates a draft/partial slices.json.',
    honest_limits: [
      'Static source/inventory analysis only: no runtime mount, screenshot, DOM probe or browser test was executed for the claims. Acceptance methods name the check to run; no verification records exist yet.',
      'Match classes are lead analysis against the pinned source; the actual mount path (embedded Chat View vs fork shell change) is still a technical spike and must satisfy 09-integration-not-design I0-I5; visible shell changes (FLOW-05 Menu/drawers/footer) are owner-gated and not a hidden redesign.',
      'DSH index lists SOURCE-LEVEL uppercase exports (declarations + named re-exports) per package; it includes 367 in ui-primitives and many constant-like uppercase names. It is not runtime visibility or a mount proof.',
      'All 19 pinned experimental packages with client sources are indexed (13 client-ui-* incl. client-ui-forge, plus inspector, liveshare, session-auto-resume, session-inspector, timeline, webworker-runtime) and cited where relevant; they are experimental/off by default in the pin (stats: inspector profile/test overlay only; connectors: disabled under Experimental plugins; sidechat: not installed by default; forge: experimental/off by default code-host change-request review, not the AIOS governance review ledger). Their enablement is an owner/plan decision.',
      'Owner decisions flagged in the register are proposals, not approvals. TEN store-bound owner records are required at completion: the 8 flagged claims, the owner-signoff intent INT-14, and the owner-gated FLOW-05 (Menu rework / I0 visual sign-off). The verifier cannot authenticate a human; it validates that each OWNER-<id>.json is bound to a real accepted owner-route decision in the Watchdog review-artifact store (it never writes to that store).',
      'Absence assertions are literal pattern checks; they prove the named symbols/slots are absent from client.js today, not that no indirect path exists.',
      'The 2026-12-31 Gate 0 observation (approval items invisible until hand-recorded as review artifacts) is a session note only, not scope authority; the review-artifact blocker+source+options rule is the cited mechanism.',
      'The research stage has no slices.json; --completion requires it (present, valid, every claim mapped) and therefore fails until the plan slices exist. --slices validates a draft/partial slices.json.',
      'No secrets found in the audit folder; no product code, spec, plan, board or review artifact was changed by this research repair.',
    ],
  },
  summary,
  claims,
  intents,
  flows,
  open_decisions: claims.filter((c) => c.owner_decision_required).map((c) => ({
    claim: c.id, component: c.name, decision: c.decision, recommended_action: c.action, question: c.dsh.note,
  })),
  next_step: 'Owner review of this repaired register + flows + intent map (Gate R1); answer the 8 flagged decisions and approve/reject the FLOW-05 Menu rework and the FLOW-03 read-only Approvals projection; then build the plan as claim-ID slices (with the slice gate) and write verification records only from real checks.',
}
fs.writeFileSync(OUT_JSON, JSON.stringify(register, null, 2) + '\n', 'utf8')

// Human-readable register (derived; deterministic).
const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
const md = []
md.push('# AI OS component register — claims, DSH match map, flows, intent-driven shell')
md.push('')
md.push('**Status:** RESEARCH STAGE output for owner review (Gate R1), repaired against independent reviews T-899/T-900/T-901 (T-904) and their round-2 re-reviews T-909/T-910/T-911 (T-912). Not a plan approval; no implementation started.')
md.push('')
md.push('**Generated deterministically by `build-register.mjs`** (no wall-clock; two rebuilds from the same inputs are byte-identical) · **Goal:** G-212 · **Northstar:** G-170 · **Task:** T-898 research stage / T-904 + T-912 repair')
md.push('**Machine-readable source of truth:** [`register.json`](register.json) (claims, intents, flows, evidence, acceptance checks, merged verification state). This file is generated from it by `build-register.mjs`; do not hand-edit. Determine completeness with `verify-register.mjs`. Verification records live separately in [`verification/`](verification/README.md), not in the authoring data.')
md.push('')
md.push('**Scope:** all ' + summary.aiosTopLevelComponentsInClientJs + ' top-level React components defined in `client.js` (census: ' + summary.census.functions + ' functions + ' + summary.census.classes + ' React class `DesktopBoundary`; claimed: ' + summary.aiosTopLevelComponentsClaimed + '/43), plus named shell regions, Open Chat views, Watchdog subviews, the intent map and six component flows.')
md.push('')
md.push('## Counts')
md.push('')
md.push('| Measure | Value |')
md.push('|---|---|')
md.push('| Claims | ' + summary.claims + ' (' + Object.entries(summary.claimsByArea).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('| Top-level React component census | ' + summary.census.total + ' = ' + summary.census.functions + ' functions + ' + summary.census.classes + ' class (' + summary.census.others + ' other forms); claimed ' + summary.aiosTopLevelComponentsClaimed + '/' + summary.census.total + ' |')
md.push('| Match classes | ' + Object.entries(summary.claimsByMatch).map(([k, v]) => k + ' ' + v).join(', ') + ' |')
md.push('| Decisions | ' + Object.entries(summary.claimsByDecision).map(([k, v]) => k + ' ' + v).join(', ') + ' |')
md.push('| Owner decisions flagged | ' + summary.ownerDecisions.length + ' (' + summary.ownerDecisions.join(', ') + ') |')
md.push('| Structural gaps flagged | ' + summary.structuralGaps.length + ' (' + summary.structuralGaps.join(', ') + ') |')
md.push('| Intents | ' + summary.intents + ' (' + Object.entries(summary.intentsByStatus).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('| Flows | ' + summary.flows + ' (' + Object.entries(summary.flowsByStatus).map(([k, v]) => k + ' ' + v).join(', ') + ') |')
md.push('| Cited DSH slots (unique) | ' + summary.citedSlots + ' of ' + summary.pinnedSlotCatalog + ' pinned catalog keys (fork catalog has ' + summary.forkSlotCatalog + '; fork-only keys are rejected) |')
md.push('| Absence assertions | ' + summary.absenceAssertions + ' across ' + summary.absenceClaims.join(', ') + ' |')
md.push('| DSH index | ' + summary.dshIndex.total_packages + ' packages = ' + summary.dshIndex.client_packages_indexed + ' client + ' + summary.dshIndex.experimental_packages_indexed + ' pinned experimental (all with client sources); ' + summary.dshIndex.uppercase_exports + ' uppercase source exports |')
md.push('| Verification records merged | claims ' + summary.verification.claims_verified + '/' + summary.claims + '; flows ' + summary.verification.flows_verified + '/' + summary.flows + '; intents ' + summary.verification.intents_verified + '/' + summary.intents + '; owner decisions ' + summary.verification.owner_decisions + ' |')
md.push('')
md.push('## How to read and verify')
md.push('')
md.push('- **Match:** `exact` = DSH provides the same behaviour (replace AI OS duplicate); `closest` = nearest real DSH component/slot, behaviour differs in part; `compose` = build from DSH pieces; `none` = no DSH equivalent found in the **indexed** pinned packages (84 client + 19 pinned experimental client packages) by the source export scan, AIOS extension stays; `already-native` = AIOS already uses the native surface. Experimental/off-by-default status is stated in the claim note. The DSH index covers 13 client-ui-* packages (incl. experimental client-ui-forge) plus inspector, liveshare, session-auto-resume, session-inspector, timeline and webworker-runtime; any further pinned experimental package with src/client fails closed until indexed.')
md.push('- **Decision:** `reuse-dsh`, `adapt-via-slot`, `retire-aios-duplicate`, `keep-aios-extension`, `owner-decision`. `owner-decision` ⇔ `owner_decision_required`; the action states the recommendation and "Owner to confirm".')
md.push('- **Evidence label:** `SOURCE-ANCHORED` = the cited AI OS source line / pinned export was read at the recorded occurrence and line context hash — NOT a passed acceptance check and NOT implementation verification (the old `VERIFIED` label is retired); `INFERRED` = lead analysis not proven at runtime; `UNKNOWN` = not established. Every evidence entry records line, literal needle, 1-based occurrence, and the SHA-256 of the resolved line; the verifier re-resolves and rejects moved/alternative occurrences.')
md.push('- **Absence:** `OC-14`, `OC-15`, `OC-16`, `AP-16` carry explicit `absence` assertions re-checked against `client.js` each run; absence claims are never labelled VERIFIED.')
md.push('- **Acceptance:** every claim has a check id (`AC-<claim>`), method and expected result. A claim is not done until that check has a passing record in the separate [`verification/`](verification/README.md) ledger with artifacts/evidence digests and, where required, an `OWNER-<claim>.json` owner decision.')
md.push('- **Deterministic gate:** `node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs` validates the register, re-derives the census and anchors from `client.js`, re-derives the DSH index from the pin, validates the pinned 161-slot catalog and slot attribution (registration/declaration, or a cited component that actually occupies the slot), re-checks absence assertions, and validates any verification records (digests, artifacts, staleness binding, owner-store binding); `--completion` additionally requires every claim, flow, intent, required store-bound owner record and valid `slices.json` covering every claim; `--slices` validates a draft/partial `slices.json` at plan stage.')
md.push('- **Research status:** all claims are `implementation_status: not_started`; static analysis only; no runtime probe, mount or screenshot exists yet; `--completion` exits non-zero by design.')
md.push('')

const areaTitle = { SH: 'Shell / frame components', OC: 'Open Chat and chat-core components', AP: 'App windows', WD: 'Watchdog subviews' }
for (const area of ['SH', 'OC', 'AP', 'WD']) {
  const rows = claims.filter((c) => c.area === area)
  md.push('## ' + areaTitle[area] + ' (' + rows.length + ' claims)')
  md.push('')
  md.push('| ID | AI OS component (evidence) | Claim | DSH actual / closest match | Decision |')
  md.push('|---|---|---|---|---|')
  for (const c of rows) {
    const ev = c.aios_evidence.map((e) => 'client.js:' + e.line + (e.occurrence > 1 ? '#' + e.occurrence : '')).join(', ')
    const match = c.dsh.match === 'none' ? '**none** — no indexed pinned DSH equivalent' : c.dsh.packages.map((p) => p.name.replace('@deepseek-ai/dsh-client-', '') + ': ' + c.dsh.components.join(', ')).join(' · ')
    const slots = c.dsh.slots.length ? ' [slots: ' + c.dsh.slots.join(', ') + ']' : ''
    const flags = (c.owner_decision_required ? ' **OWNER DECISION**' : '') + (c.structural_gap ? ' **GAP**' : '') + ((c.absence || []).length ? ' **ABSENCE-CHECKED**' : '')
    md.push('| ' + c.id + ' | ' + esc(c.name) + ' (' + ev + ') | ' + esc(c.claim) + ' | ' + esc(match) + esc(slots) + ' | `' + c.decision + '`' + flags + ' |')
  }
  md.push('')
  md.push('| ID | Match / evidence label | Action | Acceptance check |')
  md.push('|---|---|---|---|')
  for (const c of rows) {
    md.push('| ' + c.id + ' | ' + c.dsh.match + ' / ' + c.evidence_label + ' | ' + esc(c.action) + ' | **' + c.acceptance.check_id + '** (' + c.acceptance.method + '): ' + esc(c.acceptance.expected) + ' |')
  }
  md.push('')
}

md.push('## Owner decisions flagged in the register (' + summary.ownerDecisions.length + ')')
md.push('')
md.push('All eight flagged claims have `decision: owner-decision` and `owner_decision_required: true`; each action states the recommendation and "Owner to confirm". Owner decisions are proposals, not approvals. TEN store-bound owner records are required at completion: `OWNER-<claim>.json` for the 8 flagged/sign-off claims, `OWNER-INT-14.json` (owner-signoff intent), and `OWNER-FLOW-05.json` (owner-gated Menu rework with I0 evidence_refs). Each OWNER record must reference a real Watchdog review-artifact id (`ra-…`); the verifier reads the Watchdog review-artifact store and validates decisionRequested, decision.status accepted/approved, decidedBy owner, choice = the OWNER decision, decidedAt = the OWNER at, and that the artifact title/subject names the subject id. The verifier cannot authenticate a human — owner authority is that store binding; it fails closed if the store cannot be read during `--completion`.')
md.push('')
for (const o of register.open_decisions) md.push('- **' + o.claim + ' ' + o.component + '** — ' + o.question)
md.push('')
md.push('## Absence assertions (re-checked by the verifier)')
md.push('')
for (const c of claims.filter((x) => (x.absence || []).length)) {
  for (const a of c.absence) md.push('- **' + c.id + '** `' + a.kind + '` on `' + a.scope + '` — ' + a.patterns.map((p) => '`' + p + '`').join(', ') + ' — ' + a.note)
}
md.push('')
md.push('## Structural gaps flagged (ad hoc today)')
md.push('')
for (const c of claims.filter((x) => x.structural_gap)) md.push('- **' + c.id + ' ' + c.name + '** — ' + c.claim)
md.push('')
md.push('## Intents (intent-driven shell map)')
md.push('')
md.push('Grounding: `APP-UI-CONTRACT.md` sections 1-4 and 7.1 (chat + one view + one footer + intent-driven user menu; six verbs + three capabilities: Steer chat, Create container, App settings). `Status` is current state (`current-works`, `partial`, `gap`); `target_status` is the state acceptance must reach (`target`/`current-works`).')
md.push('')
md.push('| ID | Intent | Surface | Status (current) | Target status | Current state | Target | Components | Acceptance |')
md.push('|---|---|---|---|---|---|---|---|---|')
for (const i of intents) {
  md.push('| ' + i.id + ' | ' + esc(i.intent) + ' | ' + i.surface + ' | `' + i.status + '` | `' + i.target_status + '` | ' + esc(i.current) + ' | ' + esc(i.target) + ' | ' + i.components.join(', ') + ' | **' + i.check.id + '**: ' + esc(i.check.expect) + ' |')
}
md.push('')
md.push('## Component flows')
md.push('')
for (const f of flows) {
  md.push('### ' + f.id + ' — ' + f.name + ' (current: `' + f.status + '`; target: `' + f.target_status + '`' + (f.owner_gate ? '; OWNER-GATED' : '') + ')')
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
md.push('1. **Research (this file).** Every AI OS component has one claim row with evidence, DSH match, decision, action and acceptance check. Gate: `verify-register.mjs` exits 0 (census 43 asserted; anchors re-resolved with occurrence + context hash; DSH index re-derived from the pin; pinned 161-slot catalog and attribution checked; absence assertions re-checked; any present verification record validated). Unknowns stay flagged; nothing is assumed.')
md.push('2. **Plan generated from claims (next stage).** Each implementation slice lists claim IDs and nothing else; a slice with no claim/check is rejected. `verify-register.mjs --slices` validates `slices.json` (unknown/unclaimed claim, claim in two slices, slice with no claim/check rejected). Owner approves the register + slice plan at Gate R1/Gate 0. Visible shell changes (FLOW-05) require 09-I0 before/after screenshots, region diff and owner visual sign-off.')
md.push('3. **Implementation + verification ledger.** `register.json` takes `implementation_status` from the separate `verification/` records: `not_started` until a valid `verification/AC-<claim>.json` exists, then `verified`. A record carries kind/subject/check_id/method (each matching the acceptance), result pass, ISO-8601 UTC `at`, executor identity/role, code revision (`git_head` = repository HEAD; `worktree_diff_sha256` = recomputed worktree evidence fingerprint), `subject_sha256` (canonical definition hash), `source_sha256` for client.js + index.js, non-empty command with exit_code 0 and output, and evidence/artifact refs strictly inside this audit folder with SHA-256 digests the verifier recomputes. The verifier recomputes the staleness binding and reports STALE when code/definition/inputs changed (a fake `git_head`/worktree hash is rejected). `test`/`runtime-probe`/`dom-snapshot`/`token-audit`/`screenshot-diff`/`code-inspection` require an actual artifact; `screenshot-diff` artifacts must declare roles `before-screenshot`, `after-screenshot`, `region-diff` (I0); `owner-signoff`/`owner_decision_required` require a store-bound `OWNER-<id>.json`.')
md.push('4. **Changes to claims.** If implementation proves a mapping wrong, the claim is updated with new evidence and re-reviewed; no silent drift to prose. Rebuilding the register preserves valid verification records from the ledger; an invalid ledger record fails the build before any write.')
md.push('5. **Done.** `verify-register.mjs --completion` exits 0 only when all structural checks pass; `slices.json` is present, valid and maps every claim to a slice; every claim, flow and intent has a valid passing record bound to the current definition/code/revision/worktree; every flow/intent target status is target/current-works (a gap/partial FLOW target needs a store-bound `OWNER-<flow>.json` waiver); the 8 flagged/owner-signoff claims, owner-signoff intent INT-14 and owner-gated FLOW-05 have store-bound `OWNER-<id>.json` records (10 owner records); and FLOW-05\'s OWNER evidence_refs point at the role-tagged before/after/region-diff artifacts. The owner authority is the Watchdog review-artifact store binding — the verifier cannot authenticate a human and never writes to that store. Until then it exits 1 with the honest list of missing items.')
md.push('')
md.push('*Generated from register.json. No production code, spec or fork change; research stage only.*')
md.push('')
fs.writeFileSync(OUT_MD, md.join('\n'), 'utf8')

console.log('wrote register.json + COMPONENT-REGISTER.md (deterministic; no wall-clock)')
console.log('claims:', summary.claims, '| census:', summary.census.total, '= ' + summary.census.functions + ' functions + ' + summary.census.classes + ' class | covered:', summary.aiosTopLevelComponentsClaimed + '/' + summary.census.total, '| cross-check:', summary.aiosTopLevelComponentsClaimed + '/' + summary.aiosTopLevelComponentsInClientJs)
console.log('match:', JSON.stringify(summary.claimsByMatch))
console.log('decision:', JSON.stringify(summary.claimsByDecision))
console.log('owner decisions (' + summary.ownerDecisions.length + '):', summary.ownerDecisions.join(', '))
console.log('gaps:', summary.structuralGaps.length, '| intents:', summary.intents, '| flows:', summary.flows, '| cited slots:', summary.citedSlots + '/' + summary.pinnedSlotCatalog, '| absence assertions:', summary.absenceAssertions)
console.log('dsh index:', summary.dshIndex.total_packages, 'packages (' + summary.dshIndex.client_packages_indexed + ' client + ' + summary.dshIndex.experimental_packages_indexed + ' experimental/timeline); ', summary.dshIndex.uppercase_exports, 'uppercase exports')
console.log('verification merged: claims', verified.claims + '/' + claims.length, '| flows', verified.flows + '/' + flows.length, '| intents', verified.intents + '/' + intents.length, '| owner decisions', verified.ownerDecisions)
