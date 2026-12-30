#!/usr/bin/env node
/**
 * Project update & decision artifact gate (aios.project-update/1).
 *
 * The artifact is the only accepted form for a project update or an owner decision
 * request. It is machine-checkable: every delivered claim carries logic, an existing
 * deliverable path and evidence; planned items are marked notImplemented and never
 * carry delivery evidence; every open decision names its options, logic, deliverables
 * and the gate that closes when the owner decides.
 *
 * Two modes share the `aios.project-update/1` schema:
 *   - decision artifact (default): each open decision carries a `recommended` default
 *     and the owner decides;
 *   - open-question register (`questionRegister: true`, status `open-questions`): the
 *     agent poses open questions only. No recommended default, no default-language in
 *     an option/label/logic, and no acceptance prompt (no D-ACCEPT/GATE-ACCEPT entry)
 *     are allowed. The owner answers; the lead records the answer.
 *
 * Prose (a numbered list, a chat message, a Markdown note) is NOT an artifact: `check`
 * fails it with `not_an_artifact`. A prior prose update is recorded as failed in the
 * artifact's communication gate (`failedExamples`).
 *
 * CLI:
 *   node scripts/update-artifact.mjs check [file ...]      (default: docs/updates/*.json)
 *   node scripts/update-artifact.mjs render <file> [--out <md>]
 *   node scripts/update-artifact.mjs decide <file> <decisionId> <optionId> [--by <who>] [--note <text>]
 *   node scripts/update-artifact.mjs list <file>           (open decisions only)
 *
 * Node built-ins only. Value-free: validation never executes the evidence commands.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const SCHEMA = 'aios.project-update/1'
export const ARTIFACT_DIR = 'docs/updates'
export const UPDATE_STATES = Object.freeze(['delivered', 'in-progress', 'blocked', 'planned', 'failed'])
export const GATE_STATUSES = Object.freeze(['pass', 'fail', 'open', 'waived'])
export const DECISION_STATUSES = Object.freeze(['open', 'decided'])
export const ARTIFACT_STATUSES = Object.freeze(['open-questions', 'open-decisions', 'in-progress', 'closed', 'blocked'])

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0
const isIso = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isDrivePath = (value) => /^[A-Za-z]:[\\/]/.test(String(value ?? ''))
const ABS_HOST_PATH_RE = /(?:^|[^A-Za-z0-9])[A-Za-z]:[\\/][^\s`"')\]}>,;]*/

function error(errors, code, where, message) {
  errors.push({ code, path: where, message })
}

function checkDeliverablePath(root, relPath, where, errors, warnings) {
  if (!nonEmpty(relPath)) { error(errors, 'deliverable_path_missing', where, 'deliverable path is required'); return }
  if (path.isAbsolute(relPath) || isDrivePath(relPath) || relPath.startsWith('~')) {
    error(errors, 'deliverable_path_not_relative', where, 'deliverable paths must be workspace-relative (no drive letter, absolute path or ~)')
    return
  }
  const normalized = path.normalize(relPath)
  if (normalized.startsWith('..' + path.sep + '..')) {
    warnings.push({ code: 'deliverable_path_outside_sibling', path: where, message: 'path leaves the workspace and its sibling folders' })
  }
  const abs = path.resolve(root, relPath)
  if (!fs.existsSync(abs)) error(errors, 'deliverable_missing', where, `deliverable does not exist: ${relPath}`)
}

function checkEvidence(evidence, where, errors) {
  if (!Array.isArray(evidence) || evidence.length === 0) {
    error(errors, 'evidence_required', where, 'delivered claims require at least one evidence entry {gate, command|source, result}')
    return
  }
  evidence.forEach((ev, index) => {
    const at = `${where}[${index}]`
    if (!isObject(ev)) { error(errors, 'evidence_invalid', at, 'evidence must be an object'); return }
    if (!nonEmpty(ev.gate)) error(errors, 'evidence_gate_required', at, 'evidence.gate is required')
    if (!nonEmpty(ev.command) && !nonEmpty(ev.source)) error(errors, 'evidence_source_required', at, 'evidence requires command or source')
    if (!nonEmpty(ev.result)) error(errors, 'evidence_result_required', at, 'evidence.result is required (what actually happened)')
  })
}

function checkGates(gates, errors, warnings) {
  if (!Array.isArray(gates) || gates.length === 0) {
    error(errors, 'gates_required', 'gates', 'at least one gate is required')
    return new Map()
  }
  const byId = new Map()
  gates.forEach((gate, index) => {
    const at = `gates[${index}]`
    if (!isObject(gate)) { error(errors, 'gate_invalid', at, 'gate must be an object'); return }
    if (!nonEmpty(gate.id)) error(errors, 'gate_id_required', at, 'gate.id is required')
    if (byId.has(gate.id)) error(errors, 'gate_duplicate', at, `duplicate gate id: ${gate.id}`)
    if (nonEmpty(gate.id)) byId.set(gate.id, gate)
    if (!nonEmpty(gate.title)) error(errors, 'gate_title_required', at, 'gate.title is required')
    if (!GATE_STATUSES.includes(gate.status)) error(errors, 'gate_status_invalid', at, `gate.status must be one of ${GATE_STATUSES.join(', ')}`)
    const checks = Array.isArray(gate.checks) ? gate.checks : []
    if (gate.status === 'pass') {
      if (checks.length === 0) error(errors, 'gate_pass_without_checks', at, 'a pass gate requires at least one check with evidence')
      checks.forEach((c, ci) => {
        if (!isObject(c) || !nonEmpty(c.id)) error(errors, 'gate_check_invalid', `${at}.checks[${ci}]`, 'check requires id')
        else if (!['pass', 'waived'].includes(c.status)) error(errors, 'gate_check_not_passing', `${at}.checks[${ci}]`, 'a pass gate may only contain pass/waived checks')
        else if (!nonEmpty(c.evidence)) error(errors, 'gate_check_evidence_required', `${at}.checks[${ci}]`, 'check evidence is required')
      })
    } else if (gate.status === 'fail') {
      if (!nonEmpty(gate.reason) && !(Array.isArray(gate.failedChecks) && gate.failedChecks.length > 0)) {
        error(errors, 'gate_fail_reason_required', at, 'a fail gate requires reason or failedChecks')
      }
    } else if (gate.status === 'open') {
      if (!nonEmpty(gate.closesWhen) && !nonEmpty(gate.ownerAction)) {
        error(errors, 'gate_open_closes_when_required', at, 'an open gate requires closesWhen or ownerAction')
      }
    } else if (gate.status === 'waived') {
      const w = gate.waiver
      if (!isObject(w) || !nonEmpty(w.reason) || !nonEmpty(w.owner) || !isIso(w.expiresAt)) {
        error(errors, 'gate_waiver_invalid', at, 'a waived gate requires waiver {reason, owner, expiresAt ISO}')
      }
    }
  })
  return byId
}

function checkUpdates(updates, gateById, root, errors, warnings) {
  if (!Array.isArray(updates) || updates.length === 0) {
    error(errors, 'updates_required', 'updates', 'at least one update item is required')
    return
  }
  const seen = new Set()
  updates.forEach((u, index) => {
    const at = `updates[${index}]`
    if (!isObject(u)) { error(errors, 'update_invalid', at, 'update must be an object'); return }
    if (!nonEmpty(u.id)) error(errors, 'update_id_required', at, 'update.id is required')
    if (seen.has(u.id)) error(errors, 'update_duplicate', at, `duplicate update id: ${u.id}`)
    if (nonEmpty(u.id)) seen.add(u.id)
    if (!nonEmpty(u.title)) error(errors, 'update_title_required', at, 'update.title is required')
    if (!UPDATE_STATES.includes(u.state)) error(errors, 'update_state_invalid', at, `update.state must be one of ${UPDATE_STATES.join(', ')}`)
    if (!nonEmpty(u.logic) || u.logic.trim().length < 20) error(errors, 'update_logic_required', at, 'update.logic must explain how it works / what is true (>= 20 chars)')
    if (!isObject(u.gate) || !nonEmpty(u.gate.id)) error(errors, 'update_gate_required', at, 'update.gate {id, status} is required')
    else {
      const g = gateById.get(u.gate.id)
      if (!g) error(errors, 'update_gate_unknown', at, `update.gate.id not declared in gates: ${u.gate.id}`)
      else if (u.state === 'delivered' && g.status === 'fail') error(errors, 'update_gate_failed', at, 'a delivered update cannot point at a failed gate')
    }
    const deliverables = Array.isArray(u.deliverables) ? u.deliverables : []
    if (u.state === 'delivered') {
      if (u.notImplemented === true) error(errors, 'delivered_marked_not_implemented', at, 'a delivered update cannot be marked notImplemented')
      if (deliverables.length === 0) error(errors, 'delivered_deliverables_required', at, 'a delivered update requires at least one deliverable {path, kind}')
      deliverables.forEach((d, di) => {
        const dat = `${at}.deliverables[${di}]`
        if (!isObject(d)) { error(errors, 'deliverable_invalid', dat, 'deliverable must be an object'); return }
        if (!nonEmpty(d.kind)) error(errors, 'deliverable_kind_required', dat, 'deliverable.kind is required')
        checkDeliverablePath(root, d.path, dat, errors, warnings)
      })
      checkEvidence(u.evidence, `${at}.evidence`, errors)
    } else if (u.state === 'planned') {
      if (u.notImplemented !== true) error(errors, 'planned_must_be_marked', at, 'a planned update must set notImplemented: true (it is not delivered)')
      if (!Array.isArray(u.acceptance) || u.acceptance.length === 0 || u.acceptance.some((a) => !nonEmpty(a))) {
        error(errors, 'planned_acceptance_required', at, 'a planned update requires acceptance[] (how it will be proven)')
      }
      if (Array.isArray(u.evidence) && u.evidence.length > 0) error(errors, 'planned_evidence_not_allowed', at, 'a planned update must not carry delivery evidence; leave evidence for delivered items')
      if (deliverables.length > 0) {
        deliverables.forEach((d, di) => {
          if (!isObject(d) || d.kind !== 'design') error(errors, 'planned_deliverable_kind', `${at}.deliverables[${di}]`, 'a planned update may only list design artifacts (deliverable.kind = "design")')
        })
      }
    } else if (u.state === 'in-progress' || u.state === 'blocked') {
      deliverables.forEach((d, di) => {
        const dat = `${at}.deliverables[${di}]`
        if (isObject(d) && nonEmpty(d.kind)) checkDeliverablePath(root, d.path, dat, errors, warnings)
        else error(errors, 'deliverable_invalid', dat, 'deliverable must be {path, kind}')
      })
      if (u.state === 'in-progress' && !nonEmpty(u.next)) error(errors, 'inprogress_next_required', at, 'an in-progress update requires next')
      if (u.state === 'blocked' && !(nonEmpty(u.blockedBy) || (Array.isArray(u.blockedBy) && u.blockedBy.length > 0))) error(errors, 'blocked_reason_required', at, 'a blocked update requires blockedBy')
    } else if (u.state === 'failed') {
      if (!nonEmpty(u.failure)) error(errors, 'failed_reason_required', at, 'a failed update requires failure (what failed and why)')
    }
  })
}

function checkDecisions(decisions, gateById, errors, { questionRegister = false } = {}) {
  if (!Array.isArray(decisions)) { error(errors, 'decisions_array_required', 'decisions', 'decisions must be an array (may be empty)'); return }
  const seen = new Set()
  decisions.forEach((d, index) => {
    const at = `decisions[${index}]`
    if (!isObject(d)) { error(errors, 'decision_invalid', at, 'decision must be an object'); return }
    if (!nonEmpty(d.id)) error(errors, 'decision_id_required', at, 'decision.id is required')
    if (seen.has(d.id)) error(errors, 'decision_duplicate', at, `duplicate decision id: ${d.id}`)
    if (nonEmpty(d.id)) seen.add(d.id)
    if (!nonEmpty(d.title)) error(errors, 'decision_title_required', at, 'decision.title is required')
    if (!nonEmpty(d.question)) error(errors, 'decision_question_required', at, 'decision.question is required')
    if (!nonEmpty(d.logic) || d.logic.trim().length < 20) error(errors, 'decision_logic_required', at, 'decision.logic must state what each option means and why the question is open (>= 20 chars)')
    const options = Array.isArray(d.options) ? d.options : []
    if (options.length < 2) error(errors, 'decision_options_required', at, 'a decision requires at least two options')
    const optionIds = new Set()
    options.forEach((o, oi) => {
      const oat = `${at}.options[${oi}]`
      if (!isObject(o)) { error(errors, 'option_invalid', oat, 'option must be an object'); return }
      if (!nonEmpty(o.id)) error(errors, 'option_id_required', oat, 'option.id is required')
      if (optionIds.has(o.id)) error(errors, 'option_duplicate', oat, `duplicate option id: ${o.id}`)
      if (nonEmpty(o.id)) optionIds.add(o.id)
      if (!nonEmpty(o.label)) error(errors, 'option_label_required', oat, 'option.label is required')
      if (!nonEmpty(o.effect)) error(errors, 'option_effect_required', oat, 'option.effect is required (what changes and what is delivered)')
      if (!Array.isArray(o.deliverables) || o.deliverables.length === 0 || o.deliverables.some((x) => !nonEmpty(x))) {
        error(errors, 'option_deliverables_required', oat, 'option.deliverables[] (files/modules/outcomes produced) is required')
      }
      if (questionRegister && /recommend/i.test(`${o.label || ''} ${o.effect || ''}`)) {
        error(errors, 'question_register_default_language', oat, 'a question-register option must not label or describe an option as recommended; the owner decides without a default')
      }
    })
    if (questionRegister) {
      if (d.recommended !== undefined && d.recommended !== null) {
        error(errors, 'question_register_default_forbidden', at, 'an open-question register must not carry a recommended default (remove decision.recommended)')
      }
      if (/recommend/i.test(`${d.title || ''} ${d.question || ''} ${d.logic || ''}`)) {
        error(errors, 'question_register_default_language', at, 'a question-register question/logic must not state or imply a recommended default; the owner decides')
      }
      if (/^D-ACCEPT$|acceptance/i.test(String(d.id ?? '')) || /^GATE-ACCEPT$|acceptance/i.test(String(d.gate?.id ?? ''))) {
        error(errors, 'question_register_acceptance_prompt', at, 'an open-question register must not include an acceptance prompt (D-ACCEPT/GATE-ACCEPT); acceptance is requested separately by the owner, not by the agent')
      }
    } else {
      if (!nonEmpty(d.recommended)) error(errors, 'decision_default_required', at, 'decision.recommended (default option id) is required')
      else if (!optionIds.has(d.recommended)) error(errors, 'decision_default_invalid', at, `recommended is not an option id: ${d.recommended}`)
    }
    if (!isObject(d.gate) || !nonEmpty(d.gate.id)) error(errors, 'decision_gate_required', at, 'decision.gate {id, closesWhen, evidenceRequired} is required')
    else {
      if (!nonEmpty(d.gate.closesWhen)) error(errors, 'decision_gate_closes_when_required', at, 'decision.gate.closesWhen is required')
      if (!nonEmpty(d.gate.evidenceRequired)) error(errors, 'decision_gate_evidence_required', at, 'decision.gate.evidenceRequired is required')
      const g = gateById.get(d.gate.id)
      if (!g) error(errors, 'decision_gate_unknown', at, `decision.gate.id not declared in gates: ${d.gate.id}`)
    }
    if (!DECISION_STATUSES.includes(d.status)) error(errors, 'decision_status_invalid', at, `decision.status must be one of ${DECISION_STATUSES.join(', ')}`)
    const gate = isObject(d.gate) && nonEmpty(d.gate.id) ? gateById.get(d.gate.id) : null
    if (d.status === 'open') {
      if (d.decision !== null && d.decision !== undefined) error(errors, 'open_decision_has_choice', at, 'an open decision must have decision: null')
      if (d.decidedBy !== null && d.decidedBy !== undefined) error(errors, 'open_decision_has_decider', at, 'an open decision must have decidedBy: null')
      if (d.decidedAt !== null && d.decidedAt !== undefined) error(errors, 'open_decision_has_timestamp', at, 'an open decision must have decidedAt: null')
      if (gate && gate.status !== 'open') error(errors, 'open_decision_gate_status', at, 'an open decision requires its gate to be open')
    } else if (d.status === 'decided') {
      if (!optionIds.has(d.decision)) error(errors, 'decided_choice_invalid', at, 'a decided decision must name one of its option ids in decision')
      if (!nonEmpty(d.decidedBy)) error(errors, 'decided_by_required', at, 'a decided decision requires decidedBy')
      if (!isIso(d.decidedAt)) error(errors, 'decided_at_required', at, 'a decided decision requires decidedAt (ISO)')
      if (gate) {
        if (gate.status !== 'pass') error(errors, 'decided_decision_gate_not_closed', at, 'a decided decision requires its gate to be pass')
        const checks = Array.isArray(gate.checks) ? gate.checks : []
        const closed = checks.some((c) => isObject(c) && c.status === 'pass' && nonEmpty(c.evidence) && String(c.evidence).includes(d.id))
        if (!closed) error(errors, 'decided_decision_gate_evidence', at, `a decided decision requires a pass check on its gate whose evidence references ${d.id}`)
      }
    }
  })
}

function checkCommunicationGate(comm, gateById, errors) {
  if (!isObject(comm)) { error(errors, 'comms_required', 'communicationGate', 'communicationGate is required'); return }
  if (!nonEmpty(comm.rule) || comm.rule.trim().length < 20) error(errors, 'comms_rule_required', 'communicationGate.rule', 'communicationGate.rule is required (how updates/decisions must be communicated)')
  const checks = Array.isArray(comm.checks) ? comm.checks : []
  if (checks.length === 0) error(errors, 'comms_checks_required', 'communicationGate.checks', 'communicationGate.checks is required')
  checks.forEach((c, i) => {
    const at = `communicationGate.checks[${i}]`
    if (!isObject(c) || !nonEmpty(c.id)) { error(errors, 'comms_check_invalid', at, 'check requires id'); return }
    if (!['pass', 'fail'].includes(c.status)) error(errors, 'comms_check_status_invalid', at, 'comms check status must be pass or fail')
    if (!nonEmpty(c.evidence)) error(errors, 'comms_check_evidence_required', at, 'comms check evidence is required')
    if (c.status === 'fail') error(errors, 'comms_gate_failed', at, `communication gate check failed: ${c.id}`)
  })
  const ids = checks.map((c) => (isObject(c) ? c.id : ''))
  if (!ids.includes('artifact')) error(errors, 'comms_artifact_check_required', 'communicationGate.checks', 'the communication gate must include an "artifact" check (this update is a validated artifact, not prose)')
  if (!Array.isArray(comm.failedExamples)) error(errors, 'comms_failed_examples_required', 'communicationGate.failedExamples', 'failedExamples must be an array (may be empty); a prose-only update that was rejected is recorded here')
  else comm.failedExamples.forEach((ex, i) => {
    const at = `communicationGate.failedExamples[${i}]`
    if (!isObject(ex)) { error(errors, 'comms_failed_example_invalid', at, 'failed example must be an object'); return }
    if (!nonEmpty(ex.ref)) error(errors, 'comms_failed_example_ref', at, 'failed example requires ref')
    if (ex.result !== 'fail') error(errors, 'comms_failed_example_result', at, 'failed example must have result: "fail"')
    if (!Array.isArray(ex.failedChecks) || ex.failedChecks.length === 0) error(errors, 'comms_failed_example_checks', at, 'failed example requires failedChecks[] (which gate requirements were violated)')
    if (!nonEmpty(ex.why)) error(errors, 'comms_failed_example_why', at, 'failed example requires why')
  })
  if (nonEmpty(comm.id)) {
    const g = gateById.get(comm.id)
    if (!g) error(errors, 'comms_gate_undeclared', 'communicationGate.id', `communicationGate.id must be declared in gates: ${comm.id}`)
    else if (g.status !== 'pass') error(errors, 'comms_gate_not_pass', 'communicationGate.id', 'the declared communication gate must be pass for an accepted artifact')
  } else error(errors, 'comms_gate_id_required', 'communicationGate.id', 'communicationGate.id is required')
}

/** Validate one parsed artifact object. Returns { ok, errors, warnings }. */
export function validateArtifact(artifact, { root = ROOT } = {}) {
  const errors = []
  const warnings = []
  if (!isObject(artifact)) {
    error(errors, 'not_an_artifact', '$', 'the file is not a project-update artifact (expected a JSON object with schema aios.project-update/1); prose cannot be an update')
    return { ok: false, errors, warnings }
  }
  if (artifact.schema !== SCHEMA) {
    error(errors, 'not_an_artifact', 'schema', `schema must be ${SCHEMA}; prose, notes or other JSON are not accepted updates`)
    return { ok: false, errors, warnings }
  }
  if (!/^UPD-[0-9]{4}-[0-9]{2}-[0-9]{2}-[A-Z0-9]+-[0-9]{2}$/.test(String(artifact.id ?? ''))) error(errors, 'id_invalid', 'id', 'id must look like UPD-YYYY-MM-DD-P27-01')
  if (!/^P-[0-9]+$/.test(String(artifact.project ?? ''))) error(errors, 'project_invalid', 'project', 'project must be a board project id such as P-27')
  if (!isIso(artifact.generatedAt)) error(errors, 'generated_at_invalid', 'generatedAt', 'generatedAt must be an ISO timestamp')
  if (!nonEmpty(artifact.author)) error(errors, 'author_required', 'author', 'author is required')
  if (!ARTIFACT_STATUSES.includes(artifact.status)) error(errors, 'status_invalid', 'status', `status must be one of ${ARTIFACT_STATUSES.join(', ')}`)
  if (!nonEmpty(artifact.summary)) error(errors, 'summary_required', 'summary', 'summary is required')
  const questionRegister = artifact.questionRegister === true
  if (artifact.questionRegister !== undefined && typeof artifact.questionRegister !== 'boolean') {
    error(errors, 'question_register_invalid', 'questionRegister', 'questionRegister must be a boolean when present')
  }
  if (questionRegister && !['open-questions', 'in-progress'].includes(artifact.status)) {
    error(errors, 'question_register_status', 'status', 'a question register must use status "open-questions" (or "in-progress" after the owner answers some questions); it cannot be open-decisions, blocked or closed')
  }
  const gateById = checkGates(artifact.gates, errors, warnings)
  if (questionRegister) {
    for (const gate of artifact.gates || []) {
      if (isObject(gate) && (/^GATE-ACCEPT$|acceptance/i.test(String(gate.id ?? '')) || /\baccept(?:ance)?\b/i.test(String(gate.title ?? '')))) {
        error(errors, 'question_register_acceptance_prompt', 'gates', `a question register must not declare an acceptance prompt gate: ${gate.id}`)
      }
    }
  }
  checkUpdates(artifact.updates, gateById, root, errors, warnings)
  checkDecisions(artifact.decisions, gateById, errors, { questionRegister })
  checkCommunicationGate(artifact.communicationGate, gateById, errors)
  checkDefinitionOfDone(artifact.definitionOfDone, gateById, artifact, errors)
  // An artifact awaiting decisions must say so; a closed artifact may not still have open decisions.
  if (artifact.status === 'closed' && Array.isArray(artifact.decisions) && artifact.decisions.some((d) => isObject(d) && d.status === 'open')) {
    error(errors, 'closed_artifact_has_open_decisions', 'status', 'a closed artifact cannot have open decisions')
  }
  // Artifact text itself must not carry host secret-file names or drive-letter host paths in its structured values.
  scanArtifactText(artifact, errors)
  return { ok: errors.length === 0, errors, warnings }
}

function checkDefinitionOfDone(dod, gateById, artifact, errors) {
  if (!isObject(dod)) {
    error(errors, 'dod_required', 'definitionOfDone', 'definitionOfDone {scope, doneWhen[], notDoneUntil[], acceptedBy} is required: a project update must say what done means and where it is proven')
    return
  }
  if (!nonEmpty(dod.scope)) error(errors, 'dod_scope_required', 'definitionOfDone.scope', 'definitionOfDone.scope is required (which goal/deliverable this DoD covers)')
  if (!nonEmpty(dod.acceptedBy)) error(errors, 'dod_accepted_by_required', 'definitionOfDone.acceptedBy', 'definitionOfDone.acceptedBy is required (only the owner accepts done)')
  const list = Array.isArray(dod.doneWhen) ? dod.doneWhen : []
  if (list.length === 0) error(errors, 'dod_done_when_required', 'definitionOfDone.doneWhen', 'doneWhen[] must contain at least one completion condition')
  const seen = new Set()
  list.forEach((d, i) => {
    const at = `definitionOfDone.doneWhen[${i}]`
    if (!isObject(d)) { error(errors, 'dod_item_invalid', at, 'doneWhen item must be an object'); return }
    if (!nonEmpty(d.id)) error(errors, 'dod_item_id_required', at, 'doneWhen item id is required')
    if (seen.has(d.id)) error(errors, 'dod_item_duplicate', at, `duplicate doneWhen id: ${d.id}`)
    if (nonEmpty(d.id)) seen.add(d.id)
    if (!nonEmpty(d.condition) || d.condition.trim().length < 15) error(errors, 'dod_condition_required', at, 'condition must state what must be true to be done (>= 15 chars)')
    if (!nonEmpty(d.gate)) error(errors, 'dod_gate_required', at, 'gate id is required for each doneWhen item')
    else if (!gateById.has(d.gate)) error(errors, 'dod_gate_unknown', at, `doneWhen gate not declared in gates: ${d.gate}`)
    if (!nonEmpty(d.evidence)) error(errors, 'dod_evidence_required', at, 'evidence (how completion is proven: command/record/artifact) is required')
  })
  if (!Array.isArray(dod.notDoneUntil)) error(errors, 'dod_not_done_until_required', 'definitionOfDone.notDoneUntil', 'notDoneUntil[] is required (may be empty); list what must remain true or explicitly out of scope')
  else dod.notDoneUntil.forEach((s, i) => { if (!nonEmpty(s)) error(errors, 'dod_not_done_until_invalid', `definitionOfDone.notDoneUntil[${i}]`, 'notDoneUntil entries must be non-empty strings') })
  if (artifact && artifact.status === 'closed') {
    for (const d of list) {
      if (!isObject(d) || !nonEmpty(d.gate)) continue
      const g = gateById.get(d.gate)
      if (g && g.status !== 'pass') error(errors, 'closed_artifact_dod_not_met', `definitionOfDone.doneWhen[${d.id || '?'}]`, `a closed artifact requires every doneWhen gate to be pass; ${d.gate} is ${g.status}`)
    }
  }
}

function scanArtifactText(node, errors, where = '$') {
  const seen = new Set()
  const visit = (value, at) => {
    if (typeof value === 'string') {
      if (ABS_HOST_PATH_RE.test(value)) error(errors, 'artifact_host_path', at, 'artifact contains an absolute host path (drive letter); use workspace-relative paths')
      return
    }
    if (Array.isArray(value)) { value.forEach((v, i) => visit(v, `${at}[${i}]`)); return }
    if (isObject(value)) {
      if (seen.has(value)) return
      seen.add(value)
      for (const [k, v] of Object.entries(value)) visit(v, `${at}.${k}`)
    }
  }
  visit(node, where)
}

/** Check one file; non-JSON or non-artifact content fails with not_an_artifact. */
export function checkFile(file, { root = ROOT } = {}) {
  let text
  try { text = fs.readFileSync(file, 'utf8') } catch {
    return { ok: false, file, errors: [{ code: 'file_unreadable', path: '$', message: 'file could not be read' }], warnings: [] }
  }
  let parsed
  try { parsed = JSON.parse(text.replace(/^\uFEFF/, '')) } catch {
    return {
      ok: false,
      file,
      errors: [{
        code: 'not_an_artifact', path: '$',
        message: 'prose or non-JSON content is not a project-update artifact; write a docs/updates/<date>-<project>.json artifact (schema aios.project-update/1). Prose-only updates fail the communication gate.',
      }],
      warnings: [],
    }
  }
  const result = validateArtifact(parsed, { root })
  return { ...result, file }
}

/** Render an artifact as a Markdown view (what the owner reads). Value-free. */
export function renderMarkdown(artifact) {
  const lines = []
  const questionRegister = artifact.questionRegister === true
  const gates = Array.isArray(artifact.gates) ? artifact.gates : []
  const updates = Array.isArray(artifact.updates) ? artifact.updates : []
  const decisions = Array.isArray(artifact.decisions) ? artifact.decisions : []
  const comm = isObject(artifact.communicationGate) ? artifact.communicationGate : {}
  lines.push(`# ${artifact.id} — ${artifact.project} ${questionRegister ? 'open-question register' : 'project update & decisions'}`)
  lines.push('')
  lines.push(`**Schema:** \`${artifact.schema}\` · **Generated:** ${artifact.generatedAt} · **Author:** ${artifact.author} · **Status:** \`${artifact.status}\``)
  lines.push('')
  lines.push(`> ${artifact.summary}`)
  lines.push('')
  lines.push('## Gates')
  lines.push('')
  lines.push('| Gate | Status | What closes it / check | Evidence |')
  lines.push('| --- | --- | --- | --- |')
  for (const g of gates) {
    const checks = Array.isArray(g.checks) ? g.checks : []
    const ev = checks.map((c) => `${c.id}: ${c.status} — ${c.evidence}`).join('; ')
    const closes = g.closesWhen || g.ownerAction || g.reason || ''
    lines.push(`| \`${g.id}\` ${g.title || ''} | **${String(g.status).toUpperCase()}** | ${closes} | ${ev || '—'} |`)
  }
  lines.push('')
  lines.push('## Updates — what is actually true now')
  lines.push('')
  for (const u of updates) {
    lines.push(`### ${u.id} — ${u.title}`)
    lines.push('')
    lines.push(`- **State:** \`${u.state}\`${u.state === 'planned' ? ' — NOT IMPLEMENTED (design/acceptance only)' : ''}`)
    lines.push(`- **Logic:** ${u.logic}`)
    if (Array.isArray(u.deliverables) && u.deliverables.length > 0) {
      lines.push(`- **Deliverables:** ${u.deliverables.map((d) => `\`${d.path}\` (${d.kind})`).join(', ')}`)
    }
    if (Array.isArray(u.evidence) && u.evidence.length > 0) {
      lines.push(`- **Evidence:** ${u.evidence.map((e) => `${e.gate}: ${e.command || e.source} → ${e.result}`).join(' · ')}`)
    }
    if (u.gate) lines.push(`- **Gate:** \`${u.gate.id}\` (${u.gate.status || '—'})`)
    if (u.next) lines.push(`- **Next:** ${u.next}`)
    if (u.blockedBy) lines.push(`- **Blocked by:** ${Array.isArray(u.blockedBy) ? u.blockedBy.join(', ') : u.blockedBy}`)
    if (u.failure) lines.push(`- **Failure:** ${u.failure}`)
    if (Array.isArray(u.acceptance) && u.acceptance.length > 0) lines.push(`- **Acceptance:** ${u.acceptance.join(' · ')}`)
    lines.push('')
  }
  lines.push(questionRegister ? '## Open questions for the owner — no recommended defaults; the owner decides' : '## Decisions for the owner')
  lines.push('')
  if (decisions.length === 0) lines.push(questionRegister ? '_No open questions in this register._' : '_No decisions requested in this artifact._')
  for (const d of decisions) {
    const state = d.status === 'decided'
      ? `**DECIDED: ${d.decision}** by ${d.decidedBy} at ${d.decidedAt}`
      : questionRegister ? '**OPEN** (owner decides; no default)' : '**OPEN** (default: ' + d.recommended + ')'
    lines.push(`### ${d.id} — ${d.title} — ${state}`)
    lines.push('')
    lines.push(`- **Question:** ${d.question}`)
    lines.push('- **Options:**')
    for (const o of d.options || []) {
      const recommended = !questionRegister && o.id === d.recommended ? ' (recommended default)' : ''
      lines.push(`  - **${o.id}**${recommended} — **${o.label}**: ${o.effect} Deliverables: ${(o.deliverables || []).join(', ')}`)
    }
    lines.push(`- **Logic:** ${d.logic}`)
    lines.push(`- **Gate:** \`${d.gate?.id}\` — closes when: ${d.gate?.closesWhen}; evidence required: ${d.gate?.evidenceRequired}`)
    if (d.status === 'decided') lines.push(`- **Recorded decision:** ${d.decision}${d.decisionNote ? ' — ' + d.decisionNote : ''}`)
    lines.push('')
  }
  lines.push('## Communication gate')
  lines.push('')
  lines.push(`**Rule:** ${comm.rule}`)
  lines.push('')
  lines.push('| Check | Status | Evidence |')
  lines.push('| --- | --- | --- |')
  for (const c of comm.checks || []) lines.push(`| ${c.id} | ${String(c.status).toUpperCase()} | ${c.evidence} |`)
  lines.push('')
  if (Array.isArray(comm.failedExamples) && comm.failedExamples.length > 0) {
    lines.push('### Failed communication examples (rejected by this gate)')
    lines.push('')
    for (const ex of comm.failedExamples) {
      lines.push(`- **${ex.ref}** — \`${ex.result}\` — failed checks: ${(ex.failedChecks || []).join(', ')}. ${ex.why}`)
    }
    lines.push('')
  }
  const dod = isObject(artifact.definitionOfDone) ? artifact.definitionOfDone : null
  if (dod) {
    lines.push('## Definition of Done')
    lines.push('')
    lines.push(`**Scope:** ${dod.scope} · **Accepted by:** ${dod.acceptedBy}`)
    lines.push('')
    lines.push('| ID | Done when | Gate | Evidence (how proven) |')
    lines.push('| --- | --- | --- | --- |')
    for (const d of dod.doneWhen || []) lines.push(`| ${d.id} | ${d.condition} | \`${d.gate}\` | ${d.evidence} |`)
    lines.push('')
    if (Array.isArray(dod.notDoneUntil) && dod.notDoneUntil.length > 0) {
      lines.push('**Not done until / explicitly not part of done:**')
      lines.push('')
      for (const s of dod.notDoneUntil) lines.push(`- ${s}`)
      lines.push('')
    }
  }
  lines.push('---')
  lines.push('')
  lines.push('Source of truth: the JSON artifact next to this rendered view. Validate with `npm run update:check`. Decide with `npm run update:decide -- <artifact> <decisionId> <optionId> --by owner` (or have the lead record the owner decision). A prose-only update fails `not_an_artifact`.')
  lines.push('')
  return lines.join('\n')
}

/** Record an owner decision in the artifact (closes that decision's gate) and re-render. */
export function applyDecision(artifact, { decisionId, optionId, by, note = '', at = new Date().toISOString() } = {}) {
  if (!isObject(artifact) || artifact.schema !== SCHEMA) throw new Error('not_an_artifact')
  const decision = (artifact.decisions || []).find((d) => d && d.id === decisionId)
  if (!decision) throw new Error(`unknown_decision: ${decisionId}`)
  if (!(decision.options || []).some((o) => o && o.id === optionId)) throw new Error(`unknown_option: ${optionId} for ${decisionId}`)
  if (!nonEmpty(by)) throw new Error('decidedBy required (--by owner)')
  if (decision.status === 'decided' && decision.decision !== optionId) throw new Error(`decision_already_recorded: ${decisionId}=${decision.decision}`)
  decision.status = 'decided'
  decision.decision = optionId
  decision.decidedBy = by
  decision.decidedAt = at
  if (nonEmpty(note)) decision.decisionNote = note
  const gate = (artifact.gates || []).find((g) => g && g.id === decision.gate?.id)
  if (gate) {
    gate.status = 'pass'
    gate.closesWhen = undefined
    gate.ownerAction = undefined
    const checks = Array.isArray(gate.checks) ? gate.checks.filter((c) => c && c.id !== 'owner-decision') : []
    checks.push({ id: 'owner-decision', status: 'pass', evidence: `decision: ${decision.id}=${optionId} recorded by ${by} at ${at}${nonEmpty(note) ? ' — ' + note : ''}` })
    gate.checks = checks
  }
  const open = (artifact.decisions || []).some((d) => d && d.status === 'open')
  if (artifact.questionRegister === true) {
    artifact.status = open ? 'open-questions' : 'in-progress'
  } else {
    artifact.status = open ? 'open-decisions' : (artifact.status === 'open-decisions' ? 'in-progress' : artifact.status)
  }
  artifact.updatedAt = at
  return artifact
}

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) { flags[key] = next; i += 1 } else { flags[key] = true }
    } else positional.push(a)
  }
  return { positional, flags }
}

function defaultArtifactFiles(root) {
  const dir = path.resolve(root, ARTIFACT_DIR)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => path.join(dir, n))
}

function runCheck(files, root, jsonOut) {
  const targets = files.length > 0 ? files.map((f) => path.resolve(f)) : defaultArtifactFiles(root)
  if (targets.length === 0) {
    console.error('update-artifact: no artifacts found under docs/updates/*.json — a project update must be an artifact; prose is not accepted')
    return 1
  }
  const results = targets.map((f) => checkFile(f, { root }))
  if (jsonOut) {
    console.log(JSON.stringify({ schema: 'aios.update-artifact-check/1', ok: results.every((r) => r.ok), artifacts: results.map((r) => ({ file: r.file, ok: r.ok, errors: r.errors, warnings: r.warnings })) }, null, 2))
  } else {
    for (const r of results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'} ${path.relative(root, r.file) || r.file}`)
      for (const e of r.errors) console.log(`  - [${e.code}] ${e.path}: ${e.message}`)
      for (const w of r.warnings) console.log(`  ~ [${w.code}] ${w.path}: ${w.message}`)
    }
  }
  return results.every((r) => r.ok) ? 0 : 1
}

function runRender(file, out, root) {
  const abs = path.resolve(file)
  const result = checkFile(abs, { root })
  if (!result.ok) {
    console.error(`update-artifact: refusing to render an invalid artifact: ${path.relative(root, abs) || abs}`)
    for (const e of result.errors) console.error(`  - [${e.code}] ${e.path}: ${e.message}`)
    return 1
  }
  const artifact = JSON.parse(fs.readFileSync(abs, 'utf8'))
  const markdown = renderMarkdown(artifact)
  const outPath = out ? path.resolve(out) : abs.replace(/\.json$/i, '.md')
  fs.writeFileSync(outPath, markdown, 'utf8')
  console.log(`rendered ${path.relative(root, outPath) || outPath}`)
  return 0
}

function runDecide(file, decisionId, optionId, flags, root) {
  const abs = path.resolve(file)
  const result = checkFile(abs, { root })
  if (!result.ok) {
    console.error(`update-artifact: refusing to decide in an invalid artifact: ${path.relative(root, abs) || abs}`)
    for (const e of result.errors) console.error(`  - [${e.code}] ${e.path}: ${e.message}`)
    return 1
  }
  const artifact = JSON.parse(fs.readFileSync(abs, 'utf8'))
  try {
    applyDecision(artifact, { decisionId, optionId, by: typeof flags.by === 'string' ? flags.by : '', note: typeof flags.note === 'string' ? flags.note : '' })
  } catch (err) {
    console.error(`update-artifact: ${String(err?.message ?? err)}`)
    return 1
  }
  const post = validateArtifact(artifact, { root })
  if (!post.ok) {
    console.error('update-artifact: decision left the artifact invalid; nothing written')
    for (const e of post.errors) console.error(`  - [${e.code}] ${e.path}: ${e.message}`)
    return 1
  }
  fs.writeFileSync(abs, JSON.stringify(artifact, null, 2) + '\n', 'utf8')
  fs.writeFileSync(abs.replace(/\.json$/i, '.md'), renderMarkdown(artifact), 'utf8')
  console.log(`decided ${decisionId}=${optionId} by ${artifact.decisions.find((d) => d.id === decisionId).decidedBy}; gate closed; ${path.relative(root, abs)} + .md updated`)
  return 0
}

export function main(argv = process.argv.slice(2), { root = ROOT } = {}) {
  const { positional, flags } = parseArgs(argv)
  const command = positional.shift() || 'check'
  if (command === 'check') return runCheck(positional, root, flags.json === true)
  if (command === 'render') {
    if (positional.length === 0) { console.error('usage: update-artifact.mjs render <artifact.json> [--out <file.md>]'); return 2 }
    return runRender(positional[0], typeof flags.out === 'string' ? flags.out : null, root)
  }
  if (command === 'decide') {
    if (positional.length < 3) { console.error('usage: update-artifact.mjs decide <artifact.json> <decisionId> <optionId> --by <who> [--note <text>]'); return 2 }
    return runDecide(positional[0], positional[1], positional[2], flags, root)
  }
  if (command === 'list') {
    if (positional.length === 0) { console.error('usage: update-artifact.mjs list <artifact.json>'); return 2 }
    const result = checkFile(path.resolve(positional[0]), { root })
    if (!result.ok) { for (const e of result.errors) console.error(`[${e.code}] ${e.path}: ${e.message}`); return 1 }
    const artifact = JSON.parse(fs.readFileSync(path.resolve(positional[0]), 'utf8'))
    for (const d of artifact.decisions || []) {
      console.log(`${d.id} [${d.status}] default=${d.recommended} — ${d.title} (${(d.options || []).map((o) => o.id + ': ' + o.label).join(' | ')})`)
    }
    return 0
  }
  console.error(`unknown command: ${command} (expected check | render | decide | list)`)
  return 2
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) process.exit(main())
