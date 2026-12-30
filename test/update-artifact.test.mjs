import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SCHEMA, validateArtifact, checkFile, renderMarkdown, applyDecision, main,
} from '../scripts/update-artifact.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function tempRoot(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-artifact-test-'))
  t.after(() => { try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* ignore */ } })
  fs.writeFileSync(path.join(dir, 'deliverable.txt'), 'delivered\n')
  return dir
}

function goodArtifact() {
  return {
    schema: SCHEMA,
    id: 'UPD-2026-12-29-P27-99',
    project: 'P-27',
    generatedAt: '2026-12-29T11:00:00Z',
    author: 'tester',
    status: 'open-decisions',
    summary: 'A synthetic good artifact for tests.',
    definitionOfDone: {
      scope: 'Synthetic test scope',
      acceptedBy: 'owner',
      doneWhen: [{ id: 'DOD-1', condition: 'The delivered thing exists with evidence and passes its test.', gate: 'GATE-WORK', evidence: 'deliverable.txt + test run' }],
      notDoneUntil: ['owner acceptance'],
    },
    gates: [
      {
        id: 'GATE-COMMS', title: 'Communication gate', status: 'pass', closesWhen: 'artifact valid',
        checks: [{ id: 'artifact', status: 'pass', evidence: 'this is an artifact' }],
      },
      { id: 'GATE-WORK', title: 'Work gate', status: 'pass', checks: [{ id: 'work', status: 'pass', evidence: 'deliverable exists' }] },
      { id: 'GATE-D1', title: 'D1 gate', status: 'open', closesWhen: 'owner records D1' },
    ],
    updates: [
      {
        id: 'U-01', title: 'Delivered thing', state: 'delivered',
        logic: 'This thing exists and works in the following concrete way.',
        deliverables: [{ path: 'deliverable.txt', kind: 'file' }],
        evidence: [{ gate: 'work', command: 'node --test', result: 'pass' }],
        gate: { id: 'GATE-WORK', status: 'pass' },
      },
      {
        id: 'U-02', title: 'Planned thing', state: 'planned', notImplemented: true,
        logic: 'Design only; nothing exists yet for this planned item.',
        deliverables: [{ path: 'deliverable.txt', kind: 'design' }],
        acceptance: ['the planned thing proves itself with a test'],
        gate: { id: 'GATE-WORK', status: 'open' },
      },
    ],
    decisions: [
      {
        id: 'D1', title: 'Choice', question: 'Which option?',
        options: [
          { id: 'A', label: 'Alpha', effect: 'Does alpha.', deliverables: ['alpha.js'] },
          { id: 'B', label: 'Beta', effect: 'Does beta.', deliverables: ['beta.js'] },
        ],
        recommended: 'A', logic: 'Alpha is simpler and covers the same requirement.',
        gate: { id: 'GATE-D1', closesWhen: 'owner records D1', evidenceRequired: 'decision record + tests' },
        status: 'open', decision: null, decidedBy: null, decidedAt: null,
      },
    ],
    communicationGate: {
      id: 'GATE-COMMS',
      rule: 'Every update and decision request is a validated aios.project-update/1 artifact; prose fails.',
      checks: [{ id: 'artifact', status: 'pass', evidence: 'validated JSON artifact' }],
      failedExamples: [{ ref: 'prior prose message', result: 'fail', failedChecks: ['artifact'], why: 'It was prose, not an artifact.' }],
    },
  }
}

const codes = (result) => result.errors.map((e) => e.code)

test('a well-formed artifact validates and renders with gates, updates and decisions', (t) => {
  const root = tempRoot(t)
  const result = validateArtifact(goodArtifact(), { root })
  assert.equal(result.ok, true, JSON.stringify(result.errors))
  const md = renderMarkdown(goodArtifact())
  assert.match(md, /## Gates/)
  assert.match(md, /## Updates — what is actually true now/)
  assert.match(md, /Planned thing[\s\S]*NOT IMPLEMENTED/)
  assert.match(md, /## Decisions for the owner/)
  assert.match(md, /D1 — Choice — \*\*OPEN\*\* \(default: A\)/)
  assert.match(md, /## Communication gate/)
})

test('prose or non-artifact content FAILS the communication gate as not_an_artifact (prose-only update fails)', (t) => {
  const root = tempRoot(t)
  const prosePath = path.join(root, 'prose-update.md')
  fs.writeFileSync(prosePath, '# Update\n\n1. We will add a dedicated vault server.\n2. Agents will be allowed to run sweeps.\n3. Live checks will be opt-in.\n')
  const fromFile = checkFile(prosePath, { root })
  assert.equal(fromFile.ok, false)
  assert.ok(codes(fromFile).includes('not_an_artifact'), 'prose file must fail not_an_artifact')
  assert.match(fromFile.errors[0].message, /prose-only updates fail|prose or non-JSON/)
  assert.equal(main(['check', prosePath], { root }), 1)
  // JSON that is not this artifact schema also fails.
  const otherJson = path.join(root, 'notes.json')
  fs.writeFileSync(otherJson, JSON.stringify({ title: 'questions', items: ['a', 'b'] }))
  const parsed = checkFile(otherJson, { root })
  assert.equal(parsed.ok, false)
  assert.ok(codes(parsed).includes('not_an_artifact'))
})

test('a delivered claim requires logic, an existing deliverable and evidence', (t) => {
  const root = tempRoot(t)
  let a = goodArtifact(); a.updates[0].logic = 'short'; assert.ok(codes(validateArtifact(a, { root })).includes('update_logic_required'))
  a = goodArtifact(); a.updates[0].deliverables = []; assert.ok(codes(validateArtifact(a, { root })).includes('delivered_deliverables_required'))
  a = goodArtifact(); a.updates[0].deliverables = [{ path: 'missing-file.txt', kind: 'file' }]; assert.ok(codes(validateArtifact(a, { root })).includes('deliverable_missing'))
  a = goodArtifact(); a.updates[0].deliverables = [{ path: 'C:/abs/file.txt', kind: 'file' }]; assert.ok(codes(validateArtifact(a, { root })).includes('deliverable_path_not_relative'))
  a = goodArtifact(); a.updates[0].evidence = []; assert.ok(codes(validateArtifact(a, { root })).includes('evidence_required'))
  a = goodArtifact(); a.updates[0].evidence = [{ gate: 'work', result: 'pass' }]; assert.ok(codes(validateArtifact(a, { root })).includes('evidence_source_required'))
  a = goodArtifact(); a.updates[0].evidence = [{ gate: 'work', command: 'x' }]; assert.ok(codes(validateArtifact(a, { root })).includes('evidence_result_required'))
  a = goodArtifact(); a.updates[0].notImplemented = true; assert.ok(codes(validateArtifact(a, { root })).includes('delivered_marked_not_implemented'))
})

test('a planned item MUST be marked notImplemented, carry acceptance, and must not claim delivery', (t) => {
  const root = tempRoot(t)
  let a = goodArtifact(); delete a.updates[1].notImplemented; assert.ok(codes(validateArtifact(a, { root })).includes('planned_must_be_marked'))
  a = goodArtifact(); delete a.updates[1].acceptance; assert.ok(codes(validateArtifact(a, { root })).includes('planned_acceptance_required'))
  a = goodArtifact(); a.updates[1].evidence = [{ gate: 'work', command: 'x', result: 'PASS' }]; assert.ok(codes(validateArtifact(a, { root })).includes('planned_evidence_not_allowed'))
  a = goodArtifact(); a.updates[1].deliverables = [{ path: 'deliverable.txt', kind: 'code' }]; assert.ok(codes(validateArtifact(a, { root })).includes('planned_deliverable_kind'))
  a = goodArtifact(); a.updates[1].state = 'in-progress'; delete a.updates[1].notImplemented; delete a.updates[1].acceptance; assert.ok(codes(validateArtifact(a, { root })).includes('inprogress_next_required'))
  a = goodArtifact(); a.updates[1].state = 'blocked'; delete a.updates[1].notImplemented; delete a.updates[1].acceptance; assert.ok(codes(validateArtifact(a, { root })).includes('blocked_reason_required'))
})

test('a failed update must say what failed; the prior prose example is recorded as failed', (t) => {
  const root = tempRoot(t)
  const a = goodArtifact()
  a.updates.push({ id: 'U-00', title: 'Prior prose update', state: 'failed', logic: 'It was a prose list without logic, deliverables or gate status.', failure: 'Prose only; not an artifact.', gate: { id: 'GATE-COMMS', status: 'pass' } })
  assert.equal(validateArtifact(a, { root }).ok, true, JSON.stringify(validateArtifact(a, { root }).errors))
  const b = goodArtifact(); b.updates.push({ id: 'U-00', title: 'x', state: 'failed', logic: 'It was a prose list without logic, deliverables or gate status.', gate: { id: 'GATE-COMMS', status: 'pass' } })
  assert.ok(codes(validateArtifact(b, { root })).includes('failed_reason_required'))
})

test('gates pass only with evidenced checks; communication gate requires the artifact check and failed examples', (t) => {
  const root = tempRoot(t)
  let a = goodArtifact(); a.gates[1].checks = []; assert.ok(codes(validateArtifact(a, { root })).includes('gate_pass_without_checks'))
  a = goodArtifact(); a.gates[1].checks = [{ id: 'work', status: 'pass' }]; assert.ok(codes(validateArtifact(a, { root })).includes('gate_check_evidence_required'))
  a = goodArtifact(); a.gates[1].checks = [{ id: 'work', status: 'fail', evidence: 'x' }]; assert.ok(codes(validateArtifact(a, { root })).includes('gate_check_not_passing'))
  a = goodArtifact(); a.communicationGate.checks = [{ id: 'other', status: 'pass', evidence: 'x' }]; assert.ok(codes(validateArtifact(a, { root })).includes('comms_artifact_check_required'))
  a = goodArtifact(); a.communicationGate.checks = [{ id: 'artifact', status: 'fail', evidence: 'prose' }]; assert.ok(codes(validateArtifact(a, { root })).includes('comms_gate_failed'))
  a = goodArtifact(); a.communicationGate.failedExamples[0].result = 'pass'; assert.ok(codes(validateArtifact(a, { root })).includes('comms_failed_example_result'))
  a = goodArtifact(); a.gates[0].status = 'open'; a.gates[0].closesWhen = 'x'; assert.ok(codes(validateArtifact(a, { root })).includes('comms_gate_not_pass'))
})

test('decisions require options + default + logic + deliverables + gate; open and decided states stay consistent', (t) => {
  const root = tempRoot(t)
  let a = goodArtifact(); a.decisions[0].options = [a.decisions[0].options[0]]; assert.ok(codes(validateArtifact(a, { root })).includes('decision_options_required'))
  a = goodArtifact(); a.decisions[0].options[0].deliverables = []; assert.ok(codes(validateArtifact(a, { root })).includes('option_deliverables_required'))
  a = goodArtifact(); a.decisions[0].recommended = 'Z'; assert.ok(codes(validateArtifact(a, { root })).includes('decision_default_invalid'))
  a = goodArtifact(); a.decisions[0].logic = 'tiny'; assert.ok(codes(validateArtifact(a, { root })).includes('decision_logic_required'))
  a = goodArtifact(); delete a.decisions[0].gate; assert.ok(codes(validateArtifact(a, { root })).includes('decision_gate_required'))
  a = goodArtifact(); a.decisions[0].decision = 'A'; assert.ok(codes(validateArtifact(a, { root })).includes('open_decision_has_choice'))
  a = goodArtifact(); a.decisions[0].status = 'decided'; a.decisions[0].decision = 'A'; assert.ok(codes(validateArtifact(a, { root })).includes('decided_by_required'))
  a = goodArtifact(); a.decisions[0].status = 'decided'; a.decisions[0].decision = 'Z'; a.decisions[0].decidedBy = 'owner'; a.decisions[0].decidedAt = '2026-12-29T11:30:00Z'; assert.ok(codes(validateArtifact(a, { root })).includes('decided_choice_invalid'))
  a = goodArtifact(); a.decisions[0].status = 'decided'; a.decisions[0].decision = 'A'; a.decisions[0].decidedBy = 'owner'; a.decisions[0].decidedAt = '2026-12-29T11:30:00Z'; assert.ok(codes(validateArtifact(a, { root })).includes('decided_decision_gate_not_closed'))
})

test('decide records the owner choice, closes that gate with evidence, re-renders and validates; an artifact with open decisions cannot be closed', (t) => {
  const root = tempRoot(t)
  const artifact = goodArtifact()
  const decided = applyDecision(artifact, { decisionId: 'D1', optionId: 'B', by: 'owner', note: 'beta for the test', at: '2026-12-29T11:45:00Z' })
  assert.equal(decided.decisions[0].status, 'decided')
  assert.equal(decided.decisions[0].decision, 'B')
  assert.equal(decided.decisions[0].decidedBy, 'owner')
  const gate = decided.gates.find((g) => g.id === 'GATE-D1')
  assert.equal(gate.status, 'pass')
  assert.ok(gate.checks.some((c) => c.id === 'owner-decision' && c.evidence.includes('D1')))
  assert.equal(validateArtifact(decided, { root }).ok, true)
  assert.throws(() => applyDecision(decided, { decisionId: 'D1', optionId: 'A', by: 'owner' }), /decision_already_recorded/)
  assert.throws(() => applyDecision(goodArtifact(), { decisionId: 'D1', optionId: 'Z', by: 'owner' }), /unknown_option/)
  assert.throws(() => applyDecision(goodArtifact(), { decisionId: 'D1', optionId: 'A', by: '' }), /decidedBy required/)
  // A closed artifact may not keep open decisions.
  const closed = goodArtifact(); closed.status = 'closed'
  assert.ok(codes(validateArtifact(closed, { root })).includes('closed_artifact_has_open_decisions'))
  // CLI decide on a temp file writes JSON + Markdown and exits 0.
  const file = path.join(root, 'artifact.json')
  fs.writeFileSync(file, JSON.stringify(goodArtifact(), null, 2) + '\n')
  assert.equal(main(['decide', file, 'D1', 'A', '--by', 'owner', '--note', 'alpha'], { root }), 0)
  const written = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.equal(written.decisions[0].decision, 'A')
  assert.equal(fs.existsSync(path.join(root, 'artifact.md')), true)
  assert.equal(checkFile(file, { root }).ok, true)
})

test('artifact text must not carry absolute host paths', (t) => {
  const root = tempRoot(t)
  const a = goodArtifact()
  a.summary = 'See C:/Apps/secret/thing for details.'
  assert.ok(codes(validateArtifact(a, { root })).includes('artifact_host_path'))
})

test('definitionOfDone is required and must name conditions, declared gates, evidence and what is not done yet', (t) => {
  const root = tempRoot(t)
  let a = goodArtifact(); delete a.definitionOfDone; assert.ok(codes(validateArtifact(a, { root })).includes('dod_required'))
  a = goodArtifact(); a.definitionOfDone.doneWhen = []; assert.ok(codes(validateArtifact(a, { root })).includes('dod_done_when_required'))
  a = goodArtifact(); a.definitionOfDone.doneWhen[0].gate = 'GATE-NOPE'; assert.ok(codes(validateArtifact(a, { root })).includes('dod_gate_unknown'))
  a = goodArtifact(); delete a.definitionOfDone.doneWhen[0].evidence; assert.ok(codes(validateArtifact(a, { root })).includes('dod_evidence_required'))
  a = goodArtifact(); a.definitionOfDone.doneWhen[0].condition = 'done'; assert.ok(codes(validateArtifact(a, { root })).includes('dod_condition_required'))
  a = goodArtifact(); delete a.definitionOfDone.notDoneUntil; assert.ok(codes(validateArtifact(a, { root })).includes('dod_not_done_until_required'))
  a = goodArtifact(); delete a.definitionOfDone.acceptedBy; assert.ok(codes(validateArtifact(a, { root })).includes('dod_accepted_by_required'))
  // Closing an artifact requires every doneWhen gate to be pass (and no open decisions).
  a = goodArtifact(); a.status = 'closed'; a.decisions = []; a.gates.push({ id: 'GATE-OPEN', title: 'Open gate', status: 'open', closesWhen: 'x' })
  a.definitionOfDone.doneWhen.push({ id: 'DOD-2', condition: 'Another completion condition that is not yet met.', gate: 'GATE-OPEN', evidence: 'pending record' })
  assert.ok(codes(validateArtifact(a, { root })).includes('closed_artifact_dod_not_met'))
  // A valid closed artifact with all doneWhen gates pass validates.
  const closed = goodArtifact(); closed.status = 'closed'; closed.decisions = []; closed.gates = closed.gates.filter((g) => g.status !== 'open')
  assert.equal(validateArtifact(closed, { root }).ok, true, JSON.stringify(validateArtifact(closed, { root }).errors))
})

test('the live P-27 artifact validates, carries D1-D10 and records the rejected prose update as failed', () => {
  const file = path.join(ROOT, 'docs', 'updates', '2026-12-29-P-27.json')
  const result = checkFile(file)
  assert.equal(result.ok, true, JSON.stringify(result.errors, null, 2))
  const artifact = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.equal(artifact.schema, SCHEMA)
  assert.equal(artifact.decisions.length, 10)
  assert.deepEqual(artifact.decisions.map((d) => d.id), ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'])
  for (const d of artifact.decisions) {
    assert.ok(d.options.length >= 2, d.id + ' has options')
    assert.ok(d.logic.length >= 20, d.id + ' has logic')
    assert.ok(d.gate.closesWhen && d.gate.evidenceRequired, d.id + ' gate is closable')
  }
  const failed = artifact.communicationGate.failedExamples
  assert.ok(failed.length >= 1 && failed[0].result === 'fail')
  assert.ok(failed[0].failedChecks.includes('artifact'))
  const planned = artifact.updates.filter((u) => u.state === 'planned')
  assert.ok(planned.length >= 2 && planned.every((u) => u.notImplemented === true))
  const delivered = artifact.updates.filter((u) => u.state === 'delivered')
  assert.ok(delivered.length >= 3 && delivered.every((u) => Array.isArray(u.deliverables) && u.deliverables.length > 0 && Array.isArray(u.evidence) && u.evidence.length > 0))
  assert.ok(artifact.updates.some((u) => u.state === 'failed'))
  assert.ok(fs.existsSync(path.join(ROOT, 'docs', 'updates', '2026-12-29-P-27.md')), 'rendered view exists')
  // Definition of Done is explicit and machine-checkable in both artifacts.
  assert.ok(artifact.definitionOfDone && artifact.definitionOfDone.doneWhen.length >= 6, 'DOD items exist')
  for (const d of artifact.definitionOfDone.doneWhen) {
    assert.ok(d.condition.length >= 15 && d.gate && d.evidence, d.id + ' is complete')
  }
  assert.ok(artifact.definitionOfDone.doneWhen.some((d) => d.id === 'DOD-5' && /cancelled|NOT DONE YET/.test(d.condition)), 'DOD records the cancelled plan review honestly')
  const second = checkFile(path.join(ROOT, 'docs', 'updates', '2026-12-29-P-27-02.json'))
  assert.equal(second.ok, true, JSON.stringify(second.errors, null, 2))
})

function questionRegisterArtifact() {
  const a = goodArtifact()
  a.status = 'open-questions'
  a.questionRegister = true
  a.summary = 'Open questions only: no recommended defaults and no acceptance prompt.'
  a.decisions = [{
    id: 'D-POL-001',
    title: 'Retention rule',
    question: 'What retention and disposal rule should apply to the Phase 1 evidence?',
    options: [
      { id: 'A', label: 'Keep the evidence as versioned history', effect: 'Repository history is the record; no separate disposal period.', deliverables: ['retention record'] },
      { id: 'B', label: 'Set a 12-month retention period', effect: 'A disposal record is kept for derived evidence.', deliverables: ['disposal record'] },
    ],
    logic: 'Option A keeps repository history as the record; option B sets a 12-month period and a disposal record.',
    gate: { id: 'GATE-D1', closesWhen: 'owner answers D-POL-001', evidenceRequired: 'owner answer with option and timestamp' },
    status: 'open', decision: null, decidedBy: null, decidedAt: null,
  }]
  return a
}

test('an open-question register validates and renders with no recommended default and no acceptance prompt', (t) => {
  const root = tempRoot(t)
  const a = questionRegisterArtifact()
  const result = validateArtifact(a, { root })
  assert.equal(result.ok, true, JSON.stringify(result.errors, null, 2))
  const md = renderMarkdown(a)
  assert.match(md, /open-question register/)
  assert.match(md, /## Open questions for the owner — no recommended defaults; the owner decides/)
  assert.match(md, /D-POL-001 — Retention rule — \*\*OPEN\*\* \(owner decides; no default\)/)
  assert.doesNotMatch(md, /\(recommended default\)|default: [A-Z]/)

  let bad = questionRegisterArtifact(); bad.decisions[0].recommended = 'A'
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_default_forbidden'))
  bad = questionRegisterArtifact(); bad.decisions[0].options[0].label = 'Keep it (recommended)'
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_default_language'))
  bad = questionRegisterArtifact(); bad.decisions[0].logic = 'Option A is the recommended default for this question.'
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_default_language'))
  bad = questionRegisterArtifact(); bad.decisions[0].id = 'D-ACCEPT'
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_acceptance_prompt'))
  bad = questionRegisterArtifact(); bad.gates.push({ id: 'GATE-ACCEPT', title: 'Owner acceptance', status: 'open', closesWhen: 'owner accepts' })
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_acceptance_prompt'))
  bad = questionRegisterArtifact(); bad.status = 'open-decisions'
  assert.ok(codes(validateArtifact(bad, { root })).includes('question_register_status'))

  // The owner answers one question; the register remains valid and the answered gate closes.
  const answered = applyDecision(questionRegisterArtifact(), { decisionId: 'D-POL-001', optionId: 'A', by: 'owner', note: 'keep history', at: '2026-12-30T10:00:00Z' })
  assert.equal(answered.status, 'in-progress')
  assert.equal(validateArtifact(answered, { root }).ok, true, JSON.stringify(validateArtifact(answered, { root }).errors))
})

test('the live P-22-01 artifact is an open-question register: 11 OPEN questions, no defaults and no acceptance prompt', () => {
  const file = path.join(ROOT, 'docs', 'updates', '2026-12-30-P-22-01.json')
  const result = checkFile(file)
  assert.equal(result.ok, true, JSON.stringify(result.errors, null, 2))
  const raw = fs.readFileSync(file, 'utf8')
  const artifact = JSON.parse(raw)
  assert.equal(artifact.questionRegister, true)
  assert.equal(artifact.status, 'open-questions')
  assert.equal(artifact.decisions.length, 11)
  assert.deepEqual(artifact.decisions.map((d) => d.id), [
    'D-POL-001', 'D-POL-002', 'D-POL-006', 'D-POL-007',
    'D-OQ-01', 'D-OQ-02', 'D-OQ-03', 'D-OQ-06', 'D-OQ-07', 'D-OQ-08', 'D-OQ-09',
  ])
  for (const d of artifact.decisions) {
    assert.equal(d.status, 'open', d.id + ' is OPEN')
    assert.equal(Object.prototype.hasOwnProperty.call(d, 'recommended'), false, d.id + ' has no recommended default')
    assert.ok(d.options.length >= 2, d.id + ' has options')
    assert.ok(d.logic.length >= 20, d.id + ' has neutral logic')
    assert.doesNotMatch(JSON.stringify({ title: d.title, question: d.question, logic: d.logic, options: d.options }), /recommend/i, d.id + ' must not recommend an option')
  }
  assert.doesNotMatch(raw, /"recommended"\s*:/, 'the register must not carry a recommended field')
  assert.doesNotMatch(raw, /\(recommended\)/i, 'the register must not label an option recommended')
  assert.equal(artifact.decisions.some((d) => /ACCEPT/i.test(String(d.id)) || /ACCEPT/i.test(String(d.gate?.id || ''))), false, 'no decision is an acceptance prompt')
  assert.equal(artifact.gates.some((g) => /ACCEPT/i.test(String(g.id))), false, 'no gate is an acceptance prompt')
  assert.equal(artifact.gates.some((g) => /^GATE-COMMS$/.test(g.id)), true)
  assert.equal(artifact.updates.some((u) => u.gate && u.gate.id === 'GATE-ACCEPT'), false)
  const md = fs.readFileSync(path.join(ROOT, 'docs', 'updates', '2026-12-30-P-22-01.md'), 'utf8')
  assert.match(md, /open-question register/)
  assert.match(md, /no recommended defaults; the owner decides/)
  assert.doesNotMatch(md, /\(recommended default\)|default: [A-Z]/)
})
