// Verifier/builder self-test: exercises the verification gate, owner-store binding, staleness
// binding, I0 roles, slice gate, completion and tamper cases on TEMPORARY copies outside the repo.
// It never writes a verification record into the repo and its synthetic artifacts/owner store are
// NOT real evidence or real owner approval.
// Run: node docs/audits/aios-component-claims-2026-12-31/selftest-verifier.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { sha256, readGitHead, subjectSha256, sourceHashes, worktreeFingerprint, AUDIT_REL, INVENTORY_REL } from './common.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SRC_AUDIT = path.join(REPO, AUDIT_REL)
const TMP = path.join(os.tmpdir(), 'aios-claims-r2-selftest-' + process.pid + '-' + Date.now())
const TEMP_REPO = path.join(TMP, 'repo')
const TEMP_AUDIT = path.join(TEMP_REPO, AUDIT_REL)
const TEMP_INV = path.join(TEMP_REPO, INVENTORY_REL)
const OWNER_STORE = path.join(TMP, 'owner-store.json')
const COPY_FILES = [
  'common.mjs', 'ledger.mjs', 'build-dsh-index.mjs', 'build-register.mjs', 'verify-register.mjs',
  'data-claims-shell.mjs', 'data-claims-chat.mjs', 'data-claims-apps.mjs', 'data-intents-flows.mjs',
  'dsh-component-index.json', 'register.json', 'COMPONENT-REGISTER.md', 'README.md', 'FINDINGS-RESOLUTION.md',
  'verification/README.md', 'subject-inputs.mjs',
]
const MUTABLE = ['register.json', 'COMPONENT-REGISTER.md', 'dsh-component-index.json', 'data-claims-shell.mjs', 'data-claims-chat.mjs', 'data-claims-apps.mjs', 'data-intents-flows.mjs']
const ROOT_MUTABLE = ['client.js', 'index.js']
const results = []
const snap = new Map()
const AT = '2026-12-31T00:00:00Z'
const lines = fs.readFileSync(path.join(REPO, 'client.js'), 'utf8').split(/\r?\n/)

function copyTree() {
  fs.mkdirSync(TEMP_AUDIT + '/verification/artifacts', { recursive: true })
  fs.mkdirSync(path.dirname(TEMP_INV), { recursive: true })
  fs.copyFileSync(path.join(REPO, 'client.js'), path.join(TEMP_REPO, 'client.js'))
  fs.copyFileSync(path.join(REPO, 'index.js'), path.join(TEMP_REPO, 'index.js'))
  fs.copyFileSync(path.join(REPO, INVENTORY_REL), TEMP_INV)
  fs.mkdirSync(path.join(TEMP_REPO, '.git'), { recursive: true })
  fs.writeFileSync(path.join(TEMP_REPO, '.git', 'HEAD'), readGitHead(REPO) + '\n')
  for (const rel of COPY_FILES) {
    const from = path.join(SRC_AUDIT, rel)
    if (!fs.existsSync(from)) continue
    const to = path.join(TEMP_AUDIT, rel)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(from, to)
  }
  for (const rel of MUTABLE) snap.set(rel, fs.readFileSync(path.join(TEMP_AUDIT, rel)))
  for (const rel of ROOT_MUTABLE) snap.set(rel, fs.readFileSync(path.join(TEMP_REPO, rel)))
}
function reset() {
  fs.rmSync(path.join(TEMP_AUDIT, 'verification'), { recursive: true, force: true })
  fs.mkdirSync(path.join(TEMP_AUDIT, 'verification/artifacts'), { recursive: true })
  fs.copyFileSync(path.join(SRC_AUDIT, 'verification/README.md'), path.join(TEMP_AUDIT, 'verification/README.md'))
  for (const rel of MUTABLE) fs.writeFileSync(path.join(TEMP_AUDIT, rel), snap.get(rel))
  for (const rel of ROOT_MUTABLE) fs.writeFileSync(path.join(TEMP_REPO, rel), snap.get(rel))
  fs.rmSync(path.join(TEMP_AUDIT, 'slices.json'), { force: true })
  fs.rmSync(OWNER_STORE, { force: true })
}
function run(script, args = [], env = {}) {
  const log = path.join(TMP, 'run.log')
  const fd = fs.openSync(log, 'w')
  let res
  try {
    res = spawnSync(process.execPath, [path.join(TEMP_AUDIT, script), ...args], {
      cwd: TEMP_REPO, env: { ...process.env, AIOS_REVIEW_ARTIFACT_STORE: OWNER_STORE, ...env }, stdio: ['ignore', fd, fd],
    })
  } finally { fs.closeSync(fd) }
  let out = ''
  try { out = fs.readFileSync(log, 'utf8') } catch { out = '' }
  return { status: res.status === null ? -1 : res.status, out }
}
function pass(name) { results.push({ ok: true, name }); console.log('PASS  ' + name) }
function failCase(name, detail) { results.push({ ok: false, name, detail }); console.log('FAIL  ' + name + ' — ' + detail) }
function expect(name, script, args, opts = {}) {
  const { code = 1, includes = [], env = {} } = opts
  const r = run(script, args, env)
  const miss = includes.filter((s) => !r.out.includes(s))
  if (r.status === code && !miss.length) { pass(name + ` (exit ${r.status})`); return r }
  const first = r.out.split(/\r?\n/).filter(Boolean).slice(0, 7).join(' | ')
  failCase(name, `expected exit ${code}${includes.length ? ' containing ' + JSON.stringify(includes) : ''}; got exit ${r.status}${miss.length ? '; missing ' + JSON.stringify(miss) : ''}; output: ${first.slice(0, 800)}`)
  return r
}
function expectBuilder(name, script, args, env = {}) {
  const r = run(script, args, env)
  if (r.status === 0) { pass(name + ' (exit 0)'); return r }
  failCase(name, `expected exit 0; got ${r.status}: ${r.out.split(/\r?\n/).slice(0, 5).join(' | ').slice(0, 600)}`)
  return r
}
function readJsonT(rel) { return JSON.parse(fs.readFileSync(path.join(TEMP_AUDIT, rel), 'utf8')) }
function writeJsonT(rel, obj) { fs.writeFileSync(path.join(TEMP_AUDIT, rel), JSON.stringify(obj, null, 2) + '\n') }
function patchRegister(fn) { const r = readJsonT('register.json'); fn(r); writeJsonT('register.json', r) }
function claim(r, id) { return r.claims.find((c) => c.id === id) }
function patchRecord(checkId, fn) {
  const p = path.join(TEMP_AUDIT, 'verification', checkId + '.json')
  const rec = JSON.parse(fs.readFileSync(p, 'utf8')); fn(rec)
  fs.writeFileSync(p, JSON.stringify(rec, null, 2) + '\n')
}
function patchData(rel, fn) {
  const p = path.join(TEMP_AUDIT, rel); const before = fs.readFileSync(p, 'utf8'); const after = fn(before)
  if (after === before) throw new Error('selftest mutation did not change ' + rel)
  fs.writeFileSync(p, after)
}
function replaceInClaim(text, id, search, replacement) {
  const start = text.indexOf(`id: '${id}'`)
  if (start < 0) throw new Error('claim segment not found: ' + id)
  const next = text.indexOf("\n  { id: '", start + 1)
  const end = next < 0 ? text.length : next
  const seg = text.slice(start, end)
  if (!seg.includes(search)) throw new Error(`mutation target not found in ${id}: ${search.slice(0, 80)}`)
  return text.slice(0, start) + seg.replace(search, replacement) + text.slice(end)
}
function replaceInFlow(text, id, search, replacement) {
  const start = text.indexOf(`    id: '${id}'`)
  if (start < 0) throw new Error('flow segment not found: ' + id)
  const next = text.indexOf("\n  {\n    id: 'FLOW-", start + 10)
  const end = next < 0 ? text.indexOf('\n]', start) : next
  const seg = text.slice(start, end)
  if (!seg.includes(search)) throw new Error(`mutation target not found in ${id}: ${search.slice(0, 80)}`)
  return text.slice(0, start) + seg.replace(search, replacement) + text.slice(end)
}
function ownerArtifactId(subjectId) { return 'ra-selftest-' + subjectId.toLowerCase().replace(/[^a-z0-9]/g, '') }
function patchOwnerStore(fn) {
  const s = JSON.parse(fs.readFileSync(OWNER_STORE, 'utf8')); fn(s); fs.writeFileSync(OWNER_STORE, JSON.stringify(s, null, 2) + '\n')
}
function ownerArtifact(s, subjectId) { return (s.global.artifacts || []).find((a) => a.id === ownerArtifactId(subjectId)) }
function ownerSubjects(reg) {
  const out = []
  for (const c of reg.claims) if (c.owner_decision_required || c.acceptance.method === 'owner-signoff') out.push({ type: 'claim', id: c.id, method: c.acceptance.method, check: c.acceptance.check_id, subject: c })
  for (const it of reg.intents) if (it.check.method === 'owner-signoff') out.push({ type: 'intent', id: it.id, method: it.check.method, check: it.check.id, subject: it })
  for (const f of reg.flows) if (f.owner_gate === true || !['target', 'current-works'].includes(f.target_status)) out.push({ type: 'flow', id: f.id, method: f.check.method, check: f.check.id, subject: f })
  return out
}

// Synthetic owner-route store fixture: one accepted owner decision per required subject.
// (This is a FIXTURE for gate mechanics, never real owner approval.)
function writeOwnerStore() {
  const reg = readJsonT('register.json')
  const artifacts = []
  for (const o of ownerSubjects(reg)) {
    artifacts.push({
      id: ownerArtifactId(o.id), kind: 'plan', title: `SELFTEST synthetic owner decision for ${o.id} — owner-route fixture`,
      subject: `${o.id} selftest owner-route fixture`, verdict: 'pass', reviewer: 'selftest-fixture',
      recordedBy: 'selftest-fixture', summary: 'Synthetic fixture for the owner-store binding test only; NOT owner approval.',
      blocker: 'selftest fixture', reasoning: 'selftest fixture', options: [{ id: 'confirm', label: 'Confirm (fixture)', description: 'fixture', tradeoffs: 'none', recommended: true }],
      decisionRequested: true,
      decision: { status: 'accepted', choice: 'confirm', decidedBy: 'owner', decidedAt: AT, comment: null, comments: [] },
      createdAt: AT, updatedAt: AT,
    })
  }
  const doc = { unit: { name: 'aios_review_artifacts', version: 1 }, global: { version: 1, revision: 1, artifacts } }
  fs.writeFileSync(OWNER_STORE, JSON.stringify(doc, null, 2) + '\n')
}

// Synthetic selection of claim IDs for slices (default: all claims grouped by area).
function writeSlices({ omit = [], badCheck = false, raw } = {}) {
  if (raw !== undefined) { fs.writeFileSync(path.join(TEMP_AUDIT, 'slices.json'), JSON.stringify(raw, null, 2)); return }
  const reg = readJsonT('register.json')
  const slices = []
  for (const area of ['SH', 'OC', 'AP', 'WD']) {
    const ids = reg.claims.filter((c) => c.area === area && !omit.includes(c.id)).map((c) => c.id)
    if (!ids.length) continue
    slices.push({ id: 'SLICE-0' + (slices.length + 1), claims: ids, checks: ids.map((id) => 'AC-' + id) })
  }
  if (badCheck) slices[0].checks[0] = 'AC-FLOW-01'
  fs.writeFileSync(path.join(TEMP_AUDIT, 'slices.json'), JSON.stringify({ schema: 'aios.slice-plan/1', slices }, null, 2) + '\n')
}

// Synthesize a FULL valid verification ledger in the temp copy (synthetic artifacts only).
function writeLedger() {
  const dir = path.join(TEMP_AUDIT, 'verification')
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(path.join(dir, 'artifacts'), { recursive: true })
  fs.copyFileSync(path.join(SRC_AUDIT, 'verification/README.md'), path.join(dir, 'README.md'))
  const reg = readJsonT('register.json')
  const gitHead = readGitHead(TEMP_REPO)
  const rev = { git_head: gitHead, worktree_diff_sha256: worktreeFingerprint(TEMP_REPO) }
  const src = sourceHashes(TEMP_REPO)
  function artifact(name, content, role) {
    const rel = `${AUDIT_REL}/verification/artifacts/${name}`
    fs.writeFileSync(path.join(TEMP_AUDIT, 'verification/artifacts', name), content)
    const ref = { path: rel, sha256: sha256(content) }
    if (role) ref.role = role
    return ref
  }
  function record(kind, subjectId, checkId, method, subject) {
    let refs
    if (method === 'screenshot-diff') {
      refs = [
        artifact(checkId + '.before-screenshot.png', `SYNTHETIC SELFTEST I0 before-screenshot for ${checkId}\n`, 'before-screenshot'),
        artifact(checkId + '.after-screenshot.png', `SYNTHETIC SELFTEST I0 after-screenshot for ${checkId}\n`, 'after-screenshot'),
        artifact(checkId + '.region-diff.txt', `SYNTHETIC SELFTEST I0 region diff/report for ${checkId}\n`, 'region-diff'),
      ]
    } else {
      refs = [artifact(checkId + '.txt', `SYNTHETIC SELFTEST ARTIFACT (not real evidence)\ncheck: ${checkId}\nmethod: ${method}\n`)]
    }
    const rec = {
      schema: 'aios.verification-record/1', kind, subject_id: subjectId, check_id: checkId, method, result: 'pass', at: AT,
      executor: { identity: 'selftest-verifier', role: 'verifier-mechanics-test' },
      code_revision: rev, subject_sha256: subjectSha256(kind, subject), source_sha256: src,
      command: `node selftest --check ${checkId}`, exit_code: 0,
      output: `selftest synthetic pass for ${checkId} (${method})`, artifacts: refs, evidence_refs: refs,
    }
    fs.writeFileSync(path.join(dir, checkId + '.json'), JSON.stringify(rec, null, 2) + '\n')
    return refs
  }
  function owner(o) {
    const artifactId = ownerArtifactId(o.id)
    let evidenceRefs
    if (o.type === 'flow' && o.subject.owner_gate === true) {
      const flowRec = JSON.parse(fs.readFileSync(path.join(dir, o.check + '.json'), 'utf8'))
      evidenceRefs = flowRec.artifacts.map((a) => ({ path: a.path, sha256: a.sha256 }))
    }
    const rec = {
      schema: 'aios.owner-decision/1', kind: 'owner-decision', subject_type: o.type, subject_id: o.id,
      decided_by: 'owner', decision: 'confirm', artifact_id: artifactId, at: AT,
    }
    if (evidenceRefs) rec.evidence_refs = evidenceRefs
    fs.writeFileSync(path.join(dir, `OWNER-${o.id}.json`), JSON.stringify(rec, null, 2) + '\n')
  }
  for (const c of reg.claims) record('claim', c.id, c.acceptance.check_id, c.acceptance.method, c)
  for (const f of reg.flows) record('flow', f.id, f.check.id, f.check.method, f)
  for (const it of reg.intents) record('intent', it.id, it.check.id, it.check.method, it)
  for (const o of ownerSubjects(reg)) owner(o)
}

// Baseline for completion/tamper cases: full valid ledger + owner-store fixture + complete slices.json merged by the builder.
function prepareValid() {
  reset()
  writeOwnerStore()
  writeSlices()
  writeLedger()
  const r = run('build-register.mjs', [])
  if (r.status !== 0) throw new Error('prepareValid: build-register failed: ' + r.out.slice(0, 600))
}

try {
  copyTree()

  // ---------- Positive path: the gate can pass with a fully valid ledger, owner-store fixture and slices.
  prepareValid()
  expect('P1 completion passes with valid ledger + store-bound owner records + slices', 'verify-register.mjs', ['--completion'], { code: 0, includes: ['PASS: component register — COMPLETION gate', 'COMPLETION: verified claims 69/69', 'verified flows 6/6', 'verified intents 20/20', 'owner decisions 10', 'slices valid and complete', 'owner-route store: OK'] })
  reset()
  expect('P2 research stage: default verify passes', 'verify-register.mjs', [], { code: 0, includes: ['PASS: component register — research completeness', 'claims: 69', '43/43', 'DSH index: 103 packages (84 client + 19 pinned experimental client packages incl. client-ui-forge)', 'evidence anchors: 84 entries (82 unique)', 'absence assertions re-checked: 20/20', 'owner-route store: not read'] })
  expect('P2 research stage: --completion fails honestly (no records, no slices, no store)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE', 'owner decisions missing 10', 'claims 69/69', 'plan slices 1'] })

  // ---------- Slice gate.
  reset()
  writeJsonT('slices.json', { schema: 'aios.slice-plan/1', slices: [{ id: 'SLICE-01', claims: ['SH-01', 'SH-29'], checks: ['AC-SH-01', 'AC-SH-29'] }] })
  expect('SG1 --slices valid draft slices.json passes', 'verify-register.mjs', ['--slices'], { code: 0, includes: ['slice gate: PASS'] })
  writeJsonT('slices.json', { schema: 'aios.slice-plan/1', slices: [{ id: 'SLICE-01', claims: ['SH-01'], checks: ['AC-SH-01'] }, { id: 'SLICE-02', claims: ['SH-01'], checks: ['AC-SH-01'] }] })
  expect('SG2 claim in two slices rejected', 'verify-register.mjs', ['--slices'], { code: 1, includes: ['appears in two slices'] })
  writeJsonT('slices.json', { schema: 'aios.slice-plan/1', slices: [{ id: 'SLICE-01', claims: [], checks: [] }] })
  expect('SG3 slice with no claim/check rejected', 'verify-register.mjs', ['--slices'], { code: 1, includes: ['slice has no claims', 'slice has no checks'] })
  reset()
  expect('SG4 --completion without slices.json fails', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['plan slices missing: slices.json is required at completion'] })
  prepareValid()
  writeSlices({ omit: ['SH-29'] })
  expect('SG5 completion with a claim unmapped in slices rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['claim SH-29 is not mapped to any slice'] })
  writeSlices({ badCheck: true })
  expect('SG6 completion with invalid slices check rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['bad check id AC-FLOW-01'] })

  // ---------- R-03 staleness / fake revision.
  prepareValid()
  fs.appendFileSync(path.join(TEMP_REPO, 'client.js'), '\n// STALE-1 selftest: client.js changed after verification\n')
  expect('STALE-1 client.js changed after verification fails (default)', 'verify-register.mjs', [], { code: 1, includes: ['STALE: client.js changed since verification'] })
  expect('STALE-1 client.js changed after verification fails (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['STALE: client.js changed since verification'] })

  prepareValid()
  patchData('data-claims-chat.mjs', (t) => replaceInClaim(t, 'OC-04', "claim: 'Custom message list rendering DSH conversation entries with author avatars and grouped rows.'", "claim: 'STALE-2 selftest: rewritten after verification.'"))
  expectBuilder('STALE-2 prose change: builder merges (records kept, not silently re-verified)', 'build-register.mjs', [])
  expect('STALE-2 claim prose changed + rebuild fails (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['STALE: subject_sha256', 'STALE: code_revision.worktree_diff_sha256'] })
  expect('STALE-2 claim prose changed + rebuild fails (default)', 'verify-register.mjs', [], { code: 1, includes: ['STALE: subject_sha256'] })

  prepareValid()
  patchRecord('AC-SH-01', (rec) => { rec.code_revision.git_head = 'a'.repeat(40); rec.code_revision.worktree_diff_sha256 = 'b'.repeat(64) })
  expect('REV-1 fake git_head/worktree hash rejected (default)', 'verify-register.mjs', [], { code: 1, includes: ['STALE: code_revision.git_head', 'STALE: code_revision.worktree_diff_sha256'] })
  expect('REV-1 fake git_head/worktree hash rejected (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE'] })

  prepareValid()
  patchRecord('AC-SH-01', (rec) => { rec.source_sha256['index.js'] = 'c'.repeat(64) })
  expect('REV-2 fake source hash rejected', 'verify-register.mjs', [], { code: 1, includes: ['STALE: index.js changed since verification'] })

  // ---------- R-01 owner authenticity (owner-route store binding).
  reset()
  patchRegister((r) => { for (const c of r.claims) { c.implementation_status = 'verified'; c.verification = { check_id: c.acceptance.check_id, method: c.acceptance.method, result: 'pass', at: 'x', evidence: 'client.js' } } })
  expect('T1 self-asserted register verified without ledger fails --completion', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE'] })
  expect('T1 (default) self-asserted register status rejected', 'verify-register.mjs', [], { code: 1, includes: ['verification is never self-asserted'] })

  prepareValid()
  patchRecord('OWNER-SH-09', (rec) => { rec.artifact_id = 'ra-forged-00000000' })
  expect('R-01a forged OWNER without store decision rejected (default)', 'verify-register.mjs', [], { code: 1, includes: ['does not exist in the Watchdog review-artifact store'] })
  expect('R-01a forged OWNER without store decision rejected (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE', 'does not exist in the Watchdog review-artifact store'] })

  prepareValid()
  patchOwnerStore((s) => { const a = ownerArtifact(s, 'SH-09'); a.decision = { status: 'pending', choice: null, decidedBy: null, decidedAt: null, comment: null, comments: [] } })
  expect('R-01b pending store decision is not owner approval', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['decision.status is "pending"', 'must be accepted/approved'] })

  prepareValid()
  patchOwnerStore((s) => { const a = ownerArtifact(s, 'SH-11'); a.decision.decidedBy = 'agent' })
  expect('R-01c store decision decidedBy agent rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['decidedBy is "agent"', 'must be "owner"'] })

  prepareValid()
  patchOwnerStore((s) => { const a = ownerArtifact(s, 'SH-09'); a.title = 'Unrelated decision about something else'; a.subject = 'something else'; a.summary = 'not about the footer' })
  expect('R-01d store artifact not corresponding to subject rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['does not reference SH-09'] })

  prepareValid()
  patchRecord('OWNER-SH-09', (rec) => { rec.decision = 'other-choice' })
  expect('R-01e OWNER decision != store choice rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['does not match store decision.choice'] })

  prepareValid()
  patchRecord('OWNER-SH-09', (rec) => { rec.at = '2026-12-31T00:00:01Z' })
  expect('R-01f OWNER at != store decidedAt rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['does not match store decision.decidedAt'] })

  prepareValid()
  fs.rmSync(OWNER_STORE)
  expect('R-01g owner store unreadable: completion fails closed', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['owner-route Watchdog review-artifact store unreadable (fail closed)'] })
  expect('R-01g owner store unreadable: default verify with owner records fails closed', 'verify-register.mjs', [], { code: 1, includes: ['owner-route Watchdog review-artifact store unreadable (fail closed)'] })

  prepareValid()
  expect('R-01 synthetic owner store fixture passes (positive)', 'verify-register.mjs', ['--completion'], { code: 0, includes: ['PASS: component register — COMPLETION gate', 'owner decisions 10 (store-bound)'] })

  // ---------- R-02 FLOW-05 I0 role artifacts + owner evidence_refs.
  prepareValid()
  {
    const plain = path.join(TEMP_AUDIT, 'verification/artifacts/AC-FLOW-05-plain.txt')
    fs.writeFileSync(plain, 'plain text artifact without I0 roles\n')
    const ref = { path: `${AUDIT_REL}/verification/artifacts/AC-FLOW-05-plain.txt`, sha256: sha256(fs.readFileSync(plain)) }
    patchRecord('AC-FLOW-05', (rec) => { rec.artifacts = [ref]; rec.evidence_refs = [ref] })
  }
  expect('R-02a FLOW-05 plain-text artifact without before/after/region roles rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['requires an artifact declaring role "before-screenshot"', 'requires an artifact declaring role "after-screenshot"', 'requires an artifact declaring role "region-diff"'] })

  prepareValid()
  patchRecord('OWNER-FLOW-05', (rec) => { delete rec.evidence_refs })
  expect('R-02b FLOW-05 OWNER record without evidence_refs rejected', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['evidence_refs must point at the "before-screenshot" artifact', 'evidence_refs must point at the "after-screenshot" artifact', 'evidence_refs must point at the "region-diff" artifact'] })

  prepareValid()
  patchRecord('AC-OC-01', (rec) => { rec.artifacts = rec.artifacts.filter((a) => a.role !== 'region-diff'); rec.evidence_refs = rec.evidence_refs.filter((a) => a.role !== 'region-diff') })
  expect('R-02c screenshot-diff claim without region-diff role rejected (default)', 'verify-register.mjs', [], { code: 1, includes: ['requires an artifact declaring role "region-diff"'] })

  // ---------- R-04 INT-14 owner record.
  prepareValid()
  fs.rmSync(path.join(TEMP_AUDIT, 'verification/OWNER-INT-14.json'))
  expect('R-04 owner-signoff intent INT-14 without OWNER-INT-14.json fails', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['INT-14: missing owner decision record verification/OWNER-INT-14.json', 'owner decisions missing 1'] })

  // ---------- R-07 flow target_status waiver branch (real, owner-waiver gated).
  reset()
  patchData('data-intents-flows.mjs', (t) => replaceInFlow(t, 'FLOW-03', "status: 'gap', target_status: 'target',", "status: 'gap', target_status: 'gap',"))
  expectBuilder('TGT-1 flow target_status gap: builder accepts structurally', 'build-register.mjs', [])
  expect('TGT-1 flow target_status gap: default verify passes structurally', 'verify-register.mjs', [], { code: 0, includes: ['PASS: component register — research completeness'] })
  expect('TGT-1 flow target_status gap without owner waiver: completion rejects', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['FLOW-03: target_status gap is gap/partial and needs an explicit owner waiver record verification/OWNER-FLOW-03.json'] })

  reset()
  patchData('data-intents-flows.mjs', (t) => replaceInFlow(t, 'FLOW-03', "status: 'gap', target_status: 'target',", "status: 'gap', target_status: 'gap',"))
  expectBuilder('TGT-2 waiver: build gap variant', 'build-register.mjs', [])
  writeOwnerStore(); writeSlices(); writeLedger()
  expectBuilder('TGT-2 waiver: merge owner waiver + records', 'build-register.mjs', [])
  expect('TGT-2 flow target_status gap WITH store-bound OWNER-FLOW-03 waiver passes completion', 'verify-register.mjs', ['--completion'], { code: 0, includes: ['PASS: component register — COMPLETION gate', 'owner decisions 11', 'target states valid'] })

  // ---------- R-06 index all experimental client-UI packages (incl. client-ui-forge).
  reset()
  {
    const idx = readJsonT('dsh-component-index.json'); delete idx.packages['experimental/client-ui-forge']; idx.counts.experimental_packages_indexed -= 1; idx.counts.total_packages -= 1; writeJsonT('dsh-component-index.json', idx)
  }
  expect('R-06 curated-subset index missing client-ui-forge rejected', 'verify-register.mjs', [], { code: 1, includes: ['dsh-index missing experimental package experimental/client-ui-forge'] })

  // ---------- Tightened attribution: occupant-only slot needs a cited occupying component.
  reset()
  patchData('data-claims-apps.mjs', (t) => replaceInClaim(t, 'AP-08', "'ConnectorDetail', 'CustomServersSection',", "'CustomServersSection',"))
  expect('ATTR-1 occupant-only slot attribution without cited occupying component rejected', 'verify-register.mjs', [], { code: 1, includes: ['attributed only by occupant metadata', 'none of the cited components'] })
  expect('ATTR-1 builder also fails (shared deriveModel)', 'build-register.mjs', [], { code: 1, includes: ['attributed only by occupant metadata', 'none of the cited components'] })

  // ---------- Completion tamper cases T1b/T1c/T1-outside/T1d/N1..N14/S1..S9/C1..C13 (round-1 matrix kept).
  prepareValid()
  patchRecord('AC-SH-01', (rec) => { rec.evidence_refs[0] = { path: 'https://example.com/fake-SH-01', sha256: 'a'.repeat(64) } })
  expect('T1b unfetched URL evidence rejected (default)', 'verify-register.mjs', [], { code: 1, includes: ['URLs are not accepted evidence'] })
  expect('T1b unfetched URL evidence rejected (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE'] })

  prepareValid()
  patchRecord('AC-SH-01', (rec) => { rec.evidence_refs[0] = { path: `${AUDIT_REL}/register.json`, sha256: sha256(fs.readFileSync(path.join(TEMP_AUDIT, 'register.json'))) } })
  expect('T1c register-as-its-own-evidence rejected', 'verify-register.mjs', [], { code: 1, includes: ['cannot be its own evidence'] })

  prepareValid()
  patchRecord('AC-SH-01', (rec) => { rec.evidence_refs[0] = { path: 'C:/Windows/win.ini', sha256: 'b'.repeat(64) } })
  expect('T1-outside host file outside repo rejected', 'verify-register.mjs', [], { code: 1, includes: ['absolute/host paths are rejected'] })

  prepareValid()
  fs.rmSync(path.join(TEMP_AUDIT, 'verification/OWNER-SH-09.json'))
  expect('T1d owner-signoff claim verified without owner record fails', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['SH-09: missing owner decision record', 'owner decisions missing 1'] })

  prepareValid()
  patchRecord('OWNER-SH-11', (rec) => { rec.decided_by = 'agent' })
  expect('T1d2 owner record decided_by agent rejected (completion)', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['decided_by must be "owner"'] })

  prepareValid()
  patchRecord('AC-SH-02', (rec) => { rec.evidence_refs = [] })
  expect('N1 empty evidence_refs rejected', 'verify-register.mjs', [], { code: 1, includes: ['evidence_refs: must contain at least one entry'] })

  prepareValid()
  patchRecord('AC-SH-02', (rec) => { rec.evidence_refs[0] = { path: `${AUDIT_REL}/verification/artifacts/no-such-file.txt`, sha256: 'c'.repeat(64) } })
  expect('N2 nonexistent evidence path rejected', 'verify-register.mjs', [], { code: 1, includes: ['file does not exist'] })

  prepareValid()
  patchRecord('AC-SH-03', (rec) => { rec.result = 'fail' })
  expect('N3 result fail rejected', 'verify-register.mjs', [], { code: 1, includes: ['result must be "pass"'] })

  prepareValid()
  patchRecord('AC-SH-04', (rec) => { rec.check_id = 'AC-WRONG' })
  expect('N4 wrong check_id rejected', 'verify-register.mjs', [], { code: 1, includes: ['check_id must equal the acceptance check AC-SH-04'] })

  prepareValid()
  patchRecord('AC-SH-05', (rec) => { rec.at = 'x' })
  expect('N5 non-ISO at rejected', 'verify-register.mjs', [], { code: 1, includes: ['at must be an ISO-8601 UTC instant'] })

  prepareValid()
  patchRegister((r) => { claim(r, 'SH-01').implementation_status = 'implemented' })
  expect('N6 status implemented rejected (default)', 'verify-register.mjs', [], { code: 1, includes: ['ledger says verified'] })

  prepareValid()
  patchRecord('AC-FLOW-01', (rec) => { rec.evidence_refs = [] })
  expect('N7 flow record without evidence rejected', 'verify-register.mjs', [], { code: 1, includes: ['evidence_refs: must contain at least one entry'] })

  prepareValid()
  patchRegister((r) => { claim(r, 'SH-01').dsh.slots.push('no.such.slot') })
  expect('N8 full ledger + unknown slot rejected in completion', 'verify-register.mjs', ['--completion'], { code: 1, includes: ['COMPLETION GATE: NOT COMPLETE', 'Structure problems: 4', 'cited slot no.such.slot is not in the pinned 161-slot catalog', 'STALE: subject_sha256'] })

  prepareValid()
  fs.writeFileSync(path.join(TEMP_AUDIT, 'verification/artifacts/AC-SH-01.txt'), 'TAMPERED ARTIFACT CONTENT\n')
  expect('N9 artifact digest mismatch rejected', 'verify-register.mjs', [], { code: 1, includes: ['SHA-256 mismatch'] })

  prepareValid()
  patchRecord('AC-SH-06', (rec) => { rec.command = ''; rec.exit_code = 1; rec.output = '   ' })
  expect('N10 empty command / nonzero exit / empty output rejected', 'verify-register.mjs', [], { code: 1, includes: ['command must be a non-empty string', 'exit_code must be 0', 'output must be a non-empty string'] })

  prepareValid()
  patchRecord('AC-SH-07', (rec) => { rec.method = 'test' })
  expect('N11 method mismatch rejected', 'verify-register.mjs', [], { code: 1, includes: ['method must equal the acceptance method runtime-probe'] })

  prepareValid()
  patchRecord('AC-SH-08', (rec) => { rec.artifacts = [] })
  expect('N12 runtime-probe without actual artifact rejected', 'verify-register.mjs', [], { code: 1, includes: ['requires at least one actual artifact'] })

  prepareValid()
  patchRecord('AC-INT-01', (rec) => { rec.check_id = 'AC-INT-99' })
  expect('N13 intent record check mismatch rejected', 'verify-register.mjs', [], { code: 1, includes: ['check_id must equal the acceptance check AC-INT-01'] })

  prepareValid()
  patchRecord('AC-INT-01', (rec) => { rec.artifacts = [] })
  expect('N14 runtime-probe intent without artifact rejected', 'verify-register.mjs', [], { code: 1, includes: ['requires at least one actual artifact'] })

  reset()
  patchRegister((r) => { claim(r, 'OC-01').aios_evidence = [{ path: 'client.js', line: 1, contains: '', occurrence: 1, context_hash: 'x' }] })
  expect('S1 empty evidence contains rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  {
    const i = lines.findIndex((l) => l.includes('function readWorkMode('))
    patchRegister((r) => { claim(r, 'SH-03').aios_evidence = [{ path: 'client.js', line: i + 1, contains: 'function readWorkMode(', occurrence: 1, context_hash: sha256(lines[i]) }] })
  }
  expect('S2 unrelated utility line rejected', 'verify-register.mjs', [], { code: 1, includes: ['differs from re-derived data'] })

  reset()
  {
    const occ = []
    lines.forEach((l, i) => { if (l.includes('aiosn-workmode-switch')) occ.push(i + 1) })
    patchRegister((r) => { claim(r, 'SH-03').aios_evidence = [{ path: 'client.js', line: occ[0], contains: 'aiosn-workmode-switch', occurrence: 1, context_hash: sha256(lines[occ[0] - 1]) }] })
  }
  expect('S2b moved to an alternative occurrence rejected', 'verify-register.mjs', [], { code: 1, includes: ['differs from re-derived data'] })

  reset()
  patchRegister((r) => { claim(r, 'OC-04').claim = 'ChatThread renders no messages and has no composer.' })
  expect('S3 register claim prose tamper rejected (register differs from authoring data)', 'verify-register.mjs', [], { code: 1, includes: ['differs from re-derived data at claim'] })

  reset()
  patchRegister((r) => { r.summary.claims = 999; r.summary.intents = 99; r.summary.flows = 99 })
  expect('S4 summary headline counts tamper rejected', 'verify-register.mjs', [], { code: 1, includes: ['summary mismatch'] })

  reset()
  patchRegister((r) => { const c = claim(r, 'OC-14'); c.dsh.packages = [{ dir: 'ui-session-panel', name: '@deepseek-ai/dsh-client-ui-session-panel' }]; c.dsh.components = ['SessionPanel'] })
  expect('S5 match none with DSH packages/components rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  patchRegister((r) => { r.flows.find((f) => f.id === 'FLOW-01').check.id = 'X' })
  expect('S6 flow check id tamper rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-01', "slots: ['main', 'sidebar.panellist']", "slots: ['main', 'sidebar.panellist', 'permission.confirmation.content']"))
  expect('S7 fork-only slot rejected (pinned 161 catalog only)', 'verify-register.mjs', [], { code: 1, includes: ['fork-only'] })

  reset()
  patchRegister((r) => { claim(r, 'OC-11').dsh.slots.push('conversation.input.activity') })
  expect('S7b match none with a slot rejected', 'verify-register.mjs', [], { code: 1, includes: ['match none cannot list DSH slots'] })

  reset()
  {
    const idx = readJsonT('dsh-component-index.json'); idx.packages['ui-chat'].exports.push('FakeExport'); idx.packages['ui-chat'].exports.sort(); writeJsonT('dsh-component-index.json', idx)
  }
  expect('S8 fake export injected into index rejected by pin re-derivation', 'verify-register.mjs', [], { code: 1, includes: ['exports differ from the pinned checkout re-derivation'] })

  reset()
  {
    const idx = readJsonT('dsh-component-index.json'); idx.baseline.git_commit = 'deadbeef'; idx.dsh_version = '9.9.9'; writeJsonT('dsh-component-index.json', idx)
  }
  expect('S9 index baseline/dsh_version tamper rejected', 'verify-register.mjs', [], { code: 1, includes: ['does not match inventory pin'] })

  reset()
  patchRegister((r) => { r.claims.push(JSON.parse(JSON.stringify(r.claims[0]))) })
  expect('C1 duplicate claim id rejected', 'verify-register.mjs', [], { code: 1, includes: ['duplicate claim id'] })

  reset()
  patchRegister((r) => { r.intents.find((i) => i.id === 'INT-01').components.push('OC-99') })
  expect('C2 intent references unknown claim rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-01', "comp: ['AppFrame', 'LayoutController']", "comp: ['AppFrame', 'LayoutController', 'NoSuchComponent']"))
  expect('C3 unknown DSH component rejected', 'verify-register.mjs', [], { code: 1, includes: ['not found in cited package exports'] })

  reset()
  patchRegister((r) => { claim(r, 'SH-01').dsh.slots.push('no.such.slot') })
  expect('C4 unknown slot rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  patchRegister((r) => { claim(r, 'SH-03').aios_evidence[0].line = 999999 })
  expect('C5 evidence line out of range rejected', 'verify-register.mjs', [], { code: 1, includes: ['out of range'] })

  reset()
  patchRegister((r) => { claim(r, 'SH-04').aios_evidence[0].contains = 'zzzz-not-present-anywhere' })
  expect('C6 contains text absent from line rejected', 'verify-register.mjs', [], { code: 1 })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-01', "symbols: ['Desktop']", 'symbols: []'))
  expect('C7 uncovered top-level component rejected (Desktop removed)', 'verify-register.mjs', [], { code: 1, includes: ['top-level component not claimed: Desktop'] })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-04', "name: 'Virtual desktops bar',", "name: 'Virtual desktops bar', symbols: ['Desktop'],"))
  expect('C8 duplicate top-level symbol claim rejected', 'verify-register.mjs', [], { code: 1, includes: ['claimed twice'] })

  reset()
  patchRegister((r) => { r.summary.aiosTopLevelComponentsInClientJs = 42 })
  expect('C9 summary top-level count tamper rejected', 'verify-register.mjs', [], { code: 1, includes: ['summary top-level count must be 43'] })

  reset()
  patchRegister((r) => { claim(r, 'SH-01').id = 'XX-01' })
  expect('C10 bad claim id rejected', 'verify-register.mjs', [], { code: 1, includes: ['bad claim id'] })

  reset()
  patchRegister((r) => { claim(r, 'OC-04').evidence_label = 'VERIFIED' })
  expect('C11 legacy evidence_label VERIFIED rejected', 'verify-register.mjs', [], { code: 1, includes: ['VERIFIED is retired'] })

  reset()
  patchData('data-claims-chat.mjs', (t) => replaceInClaim(t, 'OC-14', "patterns: ['SessionPanel', 'ui-session-panel', 'conversation.chat.aside', 'SidechatTab', 'renderSlot']", "patterns: ['aiosn-root']"))
  expectBuilder('C12 absence assertion now-present: builder succeeds', 'build-register.mjs', [])
  expect('C12 absence assertion now-present: verifier rejects', 'verify-register.mjs', [], { code: 1, includes: ['ABSENCE ASSERTION FAILED'] })

  reset()
  patchData('data-claims-chat.mjs', (t) => replaceInClaim(t, 'OC-14', ", absence: [{ scope: 'client.js', kind: 'literal-absent', patterns: ['SessionPanel', 'ui-session-panel', 'conversation.chat.aside', 'SidechatTab', 'renderSlot'], note: 'AIOS client.js mounts no DSH session panel or sidechat component.' }]", ''))
  expectBuilder('C13 absence assertion removed: builder succeeds', 'build-register.mjs', [])
  expect('C13 required absence assertion missing: verifier rejects', 'verify-register.mjs', [], { code: 1, includes: ['required explicit absence assertion is missing'] })

  // ---------- Builder cases B1..B5.
  reset()
  expectBuilder('B1 build-register run 1', 'build-register.mjs', [])
  const reg1 = fs.readFileSync(path.join(TEMP_AUDIT, 'register.json')); const md1 = fs.readFileSync(path.join(TEMP_AUDIT, 'COMPONENT-REGISTER.md'))
  expectBuilder('B1 build-register run 2', 'build-register.mjs', [])
  const reg2 = fs.readFileSync(path.join(TEMP_AUDIT, 'register.json')); const md2 = fs.readFileSync(path.join(TEMP_AUDIT, 'COMPONENT-REGISTER.md'))
  if (reg1.equals(reg2) && md1.equals(md2)) pass('B1 register rebuild is byte-deterministic')
  else failCase('B1 register rebuild is byte-deterministic', 'two rebuilds differ')
  if (reg1.equals(snap.get('register.json')) && md1.equals(snap.get('COMPONENT-REGISTER.md'))) pass('B1 temp rebuild equals committed register/markdown (no wall-clock, no host path)')
  else failCase('B1 temp rebuild equals committed register/markdown', 'rebuilt bytes differ from the repo snapshot')

  prepareValid()
  expectBuilder('B2 build-register with valid ledger merges verification', 'build-register.mjs', [])
  {
    const r = readJsonT('register.json')
    const vc = r.claims.filter((c) => c.implementation_status === 'verified').length
    const vf = r.flows.filter((f) => f.verification && f.verification.result === 'pass').length
    const vi = r.intents.filter((i) => i.verification && i.verification.result === 'pass').length
    const vo = r.claims.filter((c) => c.owner_decision).length + r.flows.filter((f) => f.owner_decision).length + r.intents.filter((i) => i.owner_decision).length
    if (vc === 69 && vf === 6 && vi === 20 && vo === 10) pass('B2 rebuild preserves verification state: 69/69 claims, 6/6 flows, 20/20 intents, 10 owner decisions')
    else failCase('B2 rebuild preserves verification state', `got claims ${vc}, flows ${vf}, intents ${vi}, owners ${vo}`)
  }
  expect('B2 verify --completion after rebuild still passes', 'verify-register.mjs', ['--completion'], { code: 0, includes: ['COMPLETION gate', 'verified claims 69/69'] })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-01', "slots: ['main', 'sidebar.panellist']", "slots: ['main', 'no.such.slot']"))
  {
    const beforeReg = fs.readFileSync(path.join(TEMP_AUDIT, 'register.json')); const beforeMd = fs.readFileSync(path.join(TEMP_AUDIT, 'COMPONENT-REGISTER.md'))
    expect('B3 invalid data: builder fails before writing', 'build-register.mjs', [], { code: 1, includes: ['BUILD FAILED', 'slot no.such.slot is not in the pinned 161-slot catalog'] })
    const afterReg = fs.readFileSync(path.join(TEMP_AUDIT, 'register.json')); const afterMd = fs.readFileSync(path.join(TEMP_AUDIT, 'COMPONENT-REGISTER.md'))
    if (beforeReg.equals(afterReg) && beforeMd.equals(afterMd)) pass('B3 validation-before-write: outputs byte-identical after failed build')
    else failCase('B3 validation-before-write', 'register/markdown changed on a failed build')
  }

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-03', "{ needle: 'aiosn-workmode-switch', occurrence: 3, from: 12922 }", "{ needle: '' }"))
  expect('B4 empty needle: builder fails before writing', 'build-register.mjs', [], { code: 1, includes: ['BUILD FAILED', 'needle must be at least'] })

  reset()
  patchData('data-claims-shell.mjs', (t) => replaceInClaim(t, 'SH-03', "{ needle: 'aiosn-workmode-switch', occurrence: 3, from: 12922 }", "{ needle: 'aiosn-workmode-switch', from: 12922 }"))
  expect('B5 ambiguous needle without occurrence: builder fails', 'build-register.mjs', [], { code: 1, includes: ['ambiguous needle', 'occurrence'] })

  // ---------- DSH index cases D1..D4.
  reset()
  expectBuilder('D1 build-dsh-index run 1', 'build-dsh-index.mjs', [])
  const idx1 = fs.readFileSync(path.join(TEMP_AUDIT, 'dsh-component-index.json'))
  expectBuilder('D1 build-dsh-index run 2', 'build-dsh-index.mjs', [])
  const idx2 = fs.readFileSync(path.join(TEMP_AUDIT, 'dsh-component-index.json'))
  if (idx1.equals(idx2)) pass('D1 index rebuild is byte-deterministic')
  else failCase('D1 index rebuild is byte-deterministic', 'two rebuilds differ')
  if (idx1.equals(snap.get('dsh-component-index.json'))) pass('D1 temp index equals committed index (host-path-free, deterministic, 103 packages)')
  else failCase('D1 temp index equals committed index', 'rebuilt index differs from repo snapshot')

  reset()
  {
    const before = fs.readFileSync(path.join(TEMP_AUDIT, 'dsh-component-index.json'))
    expect('D2 missing pin: builder fails closed, no write', 'build-dsh-index.mjs', [], { code: 1, includes: ['BUILD FAILED', 'pinned DSH checkout not found'], env: { DSH_PINNED_SOURCE: path.join(TMP, 'no-such-pin') } })
    if (before.equals(fs.readFileSync(path.join(TEMP_AUDIT, 'dsh-component-index.json')))) pass('D2 missing pin: previous index untouched')
    else failCase('D2 missing pin: previous index untouched', 'index was overwritten')
  }

  reset()
  expect('D3 verifier fails closed when pin cannot be checked', 'verify-register.mjs', [], { code: 1, includes: ['DSH PIN CHECK FAILED (fail closed)', 'refusing to build or verify an index without the pin'], env: { DSH_PINNED_SOURCE: path.join(TMP, 'no-such-pin') } })

  reset()
  {
    const fake = path.join(TMP, 'partial-pin'); fs.mkdirSync(fake, { recursive: true }); fs.writeFileSync(path.join(fake, 'package.json'), JSON.stringify({ version: '0.4.0-rc.1' }))
    expect('D4 partial pin: builder fails closed, no write', 'build-dsh-index.mjs', [], { code: 1, includes: ['BUILD FAILED', 'git HEAD', 'pinned package missing'], env: { DSH_PINNED_SOURCE: fake } })
  }
} catch (e) {
  failCase('selftest harness', String(e && e.stack || e))
} finally {
  const failed = results.filter((r) => !r.ok)
  console.log('')
  console.log(`SELFTEST SUMMARY: ${results.length - failed.length}/${results.length} cases passed; ${failed.length} failed`)
  if (failed.length) { console.log('FAILED CASES:'); for (const f of failed) console.log(' - ' + f.name + ': ' + (f.detail || '')) }
  if (process.env.SELFTEST_KEEP === '1') console.log('temp copy kept at ' + TEMP_REPO)
  else fs.rmSync(TMP, { recursive: true, force: true })
  process.exit(failed.length ? 1 : 0)
}
