// Verification ledger: separate, tamper-evident records for claims, flows, intents and owner decisions.
// The generated register never self-asserts verification. build-register.mjs merges valid records from
// this ledger, and verify-register.mjs validates every record, digest, anchor, staleness binding and
// owner-route authority itself.
import fs from 'node:fs'
import path from 'node:path'
import { AUDIT_REL, sha256, sourceHashes, worktreeFingerprint, subjectSha256, requiredArtifactRoles } from './common.mjs'

export const SCHEMA_VERIFICATION = 'aios.verification-record/1'
export const SCHEMA_OWNER = 'aios.owner-decision/1'
export const LEDGER_SUBDIR = 'verification'
export const ARTIFACTS_SUBDIR = 'verification/artifacts'
// Methods that must carry an actual produced artifact with a matched SHA-256 digest.
export const REQUIRED_ARTIFACT_METHODS = new Set(['test', 'runtime-probe', 'dom-snapshot', 'token-audit', 'screenshot-diff', 'code-inspection'])
// Owner-route authority: the Watchdog review-artifact storage document (durable owner decisions).
// The verifier does NOT authenticate a human; it validates that each OWNER-*.json record is bound to a
// real artifact in this store whose recorded decision was made by "owner" (accepted/approved), with
// the same choice and decidedAt, and whose title/subject references the claim/flow/intent.
export const OWNER_STORE_DEFAULT = 'C:/Users/jason/.dsh/storages/aios_review_artifacts.json'
export const OWNER_STORE_ENV = 'AIOS_REVIEW_ARTIFACT_STORE'

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/
const HEX64 = /^[0-9a-f]{64}$/
const GIT_HEAD = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/
const ARTIFACT_ID = /^ra-[A-Za-z0-9_-]+$/
const FORBIDDEN_EVIDENCE = new Set([
  'register.json', 'COMPONENT-REGISTER.md', 'dsh-component-index.json',
  'verify-register.mjs', 'build-register.mjs', 'build-dsh-index.mjs',
  'data-claims-shell.mjs', 'data-claims-chat.mjs', 'data-claims-apps.mjs', 'data-intents-flows.mjs',
  'common.mjs', 'ledger.mjs', 'selftest-verifier.mjs', 'subject-inputs.mjs',
  'README.md', 'FINDINGS-RESOLUTION.md',
  'verification/artifacts/README.md',
])

export function ledgerDir(auditDir) { return path.join(auditDir, LEDGER_SUBDIR) }

export function ownerStorePath(argv = [], env = process.env) {
  const i = argv.indexOf('--owner-store')
  if (i !== -1) {
    const v = argv[i + 1]
    if (!v || v.startsWith('--')) return { path: null, error: '--owner-store requires a path argument' }
    return { path: v, source: '--owner-store' }
  }
  if (env[OWNER_STORE_ENV]) return { path: env[OWNER_STORE_ENV], source: OWNER_STORE_ENV }
  return { path: OWNER_STORE_DEFAULT, source: 'default' }
}

export function loadOwnerStore(storePath) {
  if (!storePath) return { ok: false, error: 'no owner store path', artifacts: [], byId: new Map() }
  if (!fs.existsSync(storePath)) return { ok: false, error: `file not found: ${storePath}`, artifacts: [], byId: new Map() }
  let doc
  try { doc = JSON.parse(fs.readFileSync(storePath, 'utf8')) } catch (e) {
    return { ok: false, error: `cannot parse ${storePath}: ${e.message}`, artifacts: [], byId: new Map() }
  }
  const artifacts = Array.isArray(doc?.global?.artifacts) ? doc.global.artifacts : (Array.isArray(doc?.artifacts) ? doc.artifacts : null)
  if (!artifacts) return { ok: false, error: `${storePath} has no global.artifacts[] / artifacts[] (not a Watchdog review-artifact store document)`, artifacts: [], byId: new Map() }
  const byId = new Map()
  for (const art of artifacts) if (art && typeof art.id === 'string') byId.set(art.id, art)
  return { ok: true, error: null, artifacts, byId, revision: doc?.global?.revision ?? null }
}

// Validate that an OWNER-<subject>.json record is authenticated by a matching owner-route decision in
// the Watchdog review-artifact store. Agent-authored OWNER files without such a decision fail.
export function validateOwnerBinding(record, store, subjectId) {
  const errs = []
  if (!store || !store.ok) return [`Watchdog owner-route store unavailable (fail closed): ${store && store.error}`]
  const art = store.byId.get(record.artifact_id)
  if (!art) {
    return [`artifact_id ${record.artifact_id} does not exist in the Watchdog review-artifact store — an agent-authored OWNER record without a matching owner-route decision is not owner authority`]
  }
  if (art.decisionRequested !== true) errs.push(`store artifact ${record.artifact_id} does not have decisionRequested=true (no owner decision was requested on it)`)
  const d = art.decision || {}
  if (!['accepted', 'approved'].includes(d.status)) errs.push(`store artifact ${record.artifact_id} decision.status is ${JSON.stringify(d.status)} (must be accepted/approved; pending/declined/deferred is not an owner approval)`)
  if (d.decidedBy !== 'owner') errs.push(`store artifact ${record.artifact_id} decision.decidedBy is ${JSON.stringify(d.decidedBy)} (must be "owner")`)
  if (d.choice !== record.decision) errs.push(`OWNER record decision ${JSON.stringify(record.decision)} does not match store decision.choice ${JSON.stringify(d.choice)} for artifact ${record.artifact_id}`)
  if (d.decidedAt !== record.at) errs.push(`OWNER record at ${JSON.stringify(record.at)} does not match store decision.decidedAt ${JSON.stringify(d.decidedAt)} for artifact ${record.artifact_id}`)
  const hay = [art.title, art.subject, art.summary].filter((v) => typeof v === 'string').join(' | ')
  const esc = String(subjectId).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const token = new RegExp('(^|[^A-Za-z0-9])' + esc + '($|[^A-Za-z0-9])')
  if (!token.test(hay)) errs.push(`store artifact ${record.artifact_id} title/subject/summary does not reference ${subjectId} — the owner decision does not correspond to this subject`)
  return errs
}

export function loadLedger(auditDir) {
  const dir = ledgerDir(auditDir)
  const records = []
  const errors = []
  if (!fs.existsSync(dir)) return { records, errors, exists: false }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue
    const rel = LEDGER_SUBDIR + '/' + entry.name
    let record
    try { record = JSON.parse(fs.readFileSync(path.join(dir, entry.name), 'utf8')) } catch (e) {
      errors.push(`${rel}: invalid JSON (${e.message})`)
      continue
    }
    records.push({ file: rel, record })
  }
  return { records, errors, exists: true }
}

function validateRef(ref, ctx, label) {
  if (!ref || typeof ref !== 'object' || Array.isArray(ref)) return [`${label}: must be an object {path, sha256}`]
  const p = ref.path
  if (typeof p !== 'string' || !p.trim()) return [`${label}: path missing`]
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) return [`${label}: URLs are not accepted evidence (must be a repo-relative file with a digest): ${p}`]
  if (/^[A-Za-z]:/.test(p) || p.startsWith('/') || p.startsWith('\\')) return [`${label}: absolute/host paths are rejected: ${p}`]
  if (p.includes('\\')) return [`${label}: use forward slashes in repo-relative paths: ${p}`]
  const parts = p.split('/')
  if (parts.some((s) => s === '' || s === '.' || s === '..')) return [`${label}: path must not contain empty, . or .. segments: ${p}`]
  if (parts.length < 4 || parts[0] !== 'docs' || parts[1] !== 'audits' || parts[2] !== 'aios-component-claims-2026-12-31') {
    return [`${label}: evidence must be strictly inside the audit folder (${AUDIT_REL}/...): ${p}`]
  }
  const rel = parts.slice(3).join('/')
  if (rel.startsWith('reviews/')) return [`${label}: a review return is not verification evidence: ${p}`]
  if (FORBIDDEN_EVIDENCE.has(rel)) return [`${label}: the register/verifier/authoring artifact cannot be its own evidence: ${p}`]
  if (rel.startsWith('verification/') && !rel.startsWith('verification/artifacts/')) {
    return [`${label}: evidence under verification/ must live in verification/artifacts/: ${p}`]
  }
  const resolved = path.resolve(ctx.repoRoot, p)
  const relToAudit = path.relative(ctx.auditDir, resolved)
  if (relToAudit.startsWith('..') || path.isAbsolute(relToAudit)) return [`${label}: path resolves outside the audit folder: ${p}`]
  let st
  try { st = fs.statSync(resolved) } catch { return [`${label}: file does not exist: ${p}`] }
  if (!st.isFile()) return [`${label}: not a regular file: ${p}`]
  if (typeof ref.sha256 !== 'string' || !HEX64.test(ref.sha256)) return [`${label}: sha256 missing or not 64 lowercase hex for ${p}`]
  const actual = sha256(fs.readFileSync(resolved))
  if (actual !== ref.sha256) return [`${label}: SHA-256 mismatch for ${p} (recorded ${ref.sha256}, actual ${actual})`]
  return []
}

function checkRefs(value, field, required, ctx, errs) {
  if (!Array.isArray(value)) {
    if (required) errs.push(`${field}: must be an array`)
    return
  }
  if (required && !value.length) errs.push(`${field}: must contain at least one entry`)
  value.forEach((ref, i) => errs.push(...validateRef(ref, ctx, `${field}[${i}]`)))
}

// R-02: screenshot-diff verification artifacts must declare I0 roles: before-screenshot,
// after-screenshot, region-diff (region diff/report). Generalized via requiredArtifactRoles(method).
export function checkRequiredRoles(record, method) {
  const roles = requiredArtifactRoles(method)
  if (!roles.length) return []
  const errs = []
  const arts = Array.isArray(record.artifacts) ? record.artifacts : []
  for (const a of arts) {
    if (a && a.role !== undefined && (typeof a.role !== 'string' || !a.role.trim())) errs.push('artifact role must be a non-empty string when present')
  }
  for (const role of roles) {
    if (!arts.some((a) => a && a.role === role)) {
      errs.push(`method ${method} requires an artifact declaring role "${role}" (I0: before-screenshot, after-screenshot, region-diff/region report)`)
    }
  }
  if (new Set(arts.map((a) => a && a.role).filter(Boolean)).size < roles.length && arts.some((a) => a && a.role)) {
    // duplicate roles are fine, but each required role must be present (reported above)
  }
  return errs
}

export function validateVerificationRecord(record, expected, ctx) {
  const errs = []
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['record must be a JSON object']
  if (record.schema !== SCHEMA_VERIFICATION) errs.push(`schema must be ${SCHEMA_VERIFICATION} (got ${JSON.stringify(record.schema)})`)
  if (record.kind !== expected.kind) errs.push(`kind must be ${expected.kind} (got ${JSON.stringify(record.kind)})`)
  if (record.subject_id !== expected.subject_id) errs.push(`subject_id must be ${expected.subject_id} (got ${JSON.stringify(record.subject_id)})`)
  if (record.check_id !== expected.check_id) errs.push(`check_id must equal the acceptance check ${expected.check_id} (got ${JSON.stringify(record.check_id)})`)
  if (record.method !== expected.method) errs.push(`method must equal the acceptance method ${expected.method} (got ${JSON.stringify(record.method)})`)
  if (record.result !== 'pass') errs.push(`result must be "pass" (got ${JSON.stringify(record.result)})`)
  if (typeof record.at !== 'string' || !ISO_UTC.test(record.at) || Number.isNaN(Date.parse(record.at))) errs.push(`at must be an ISO-8601 UTC instant ending in Z (got ${JSON.stringify(record.at)})`)
  const ex = record.executor
  if (!ex || typeof ex !== 'object' || typeof ex.identity !== 'string' || !ex.identity.trim() || typeof ex.role !== 'string' || !ex.role.trim()) errs.push('executor must be {identity, role} with non-empty strings')
  const rev = record.code_revision
  if (!rev || typeof rev !== 'object' || typeof rev.git_head !== 'string' || !GIT_HEAD.test(rev.git_head)) errs.push('code_revision.git_head must be a 40- or 64-hex git commit (git rev-parse HEAD)')
  if (!rev || typeof rev.worktree_diff_sha256 !== 'string' || !HEX64.test(rev.worktree_diff_sha256)) errs.push('code_revision.worktree_diff_sha256 must be 64 lowercase hex')
  // R-03 staleness binding fields (format check here; freshness is recomputed by the verifier).
  if (typeof record.subject_sha256 !== 'string' || !HEX64.test(record.subject_sha256)) errs.push('subject_sha256 (SHA-256 of the canonical claim/flow/intent definition) must be 64 lowercase hex')
  const src = record.source_sha256
  if (!src || typeof src !== 'object' || Array.isArray(src)) errs.push('source_sha256 must be an object with client.js and index.js SHA-256 digests')
  else for (const f of ['client.js', 'index.js']) if (typeof src[f] !== 'string' || !HEX64.test(src[f])) errs.push(`source_sha256["${f}"] must be 64 lowercase hex`)
  if (typeof record.command !== 'string' || !record.command.trim()) errs.push('command must be a non-empty string')
  if (record.exit_code !== 0) errs.push(`exit_code must be 0 (got ${JSON.stringify(record.exit_code)})`)
  if (typeof record.output !== 'string' || !record.output.trim()) errs.push('output must be a non-empty string')
  checkRefs(record.evidence_refs, 'evidence_refs', true, ctx, errs)
  checkRefs(record.artifacts, 'artifacts', REQUIRED_ARTIFACT_METHODS.has(expected.method), ctx, errs)
  if (REQUIRED_ARTIFACT_METHODS.has(expected.method) && Array.isArray(record.artifacts) && !record.artifacts.length) {
    errs.push(`method ${expected.method} requires at least one actual artifact with a matched SHA-256 digest`)
  }
  errs.push(...checkRequiredRoles(record, expected.method))
  return errs
}

export function validateOwnerDecisionRecord(record, expected, ctx) {
  const errs = []
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['record must be a JSON object']
  if (record.schema !== SCHEMA_OWNER) errs.push(`schema must be ${SCHEMA_OWNER} (got ${JSON.stringify(record.schema)})`)
  if (record.kind !== 'owner-decision') errs.push(`kind must be owner-decision (got ${JSON.stringify(record.kind)})`)
  if (record.subject_type !== expected.subject_type) errs.push(`subject_type must be ${expected.subject_type} (got ${JSON.stringify(record.subject_type)})`)
  if (record.subject_id !== expected.subject_id) errs.push(`subject_id must be ${expected.subject_id} (got ${JSON.stringify(record.subject_id)})`)
  if (record.decided_by !== 'owner') errs.push(`decided_by must be "owner" (got ${JSON.stringify(record.decided_by)})`)
  if (typeof record.decision !== 'string' || !record.decision.trim()) errs.push('decision must be a non-empty string stating the owner decision (the accepted option id / choice)')
  if (typeof record.artifact_id !== 'string' || !ARTIFACT_ID.test(record.artifact_id)) errs.push(`artifact_id must be a real Watchdog review-artifact id such as ra-… (got ${JSON.stringify(record.artifact_id)})`)
  if (typeof record.at !== 'string' || !ISO_UTC.test(record.at) || Number.isNaN(Date.parse(record.at))) errs.push(`at must be an ISO-8601 UTC instant ending in Z (got ${JSON.stringify(record.at)})`)
  if (record.evidence_refs !== undefined) checkRefs(record.evidence_refs, 'evidence_refs', false, ctx, errs)
  return errs
}

// Validate all ledger files against the model and return per-subject maps.
export function validateLedger(ledger, model, ctx) {
  const errors = []
  const claimRecords = new Map()
  const flowRecords = new Map()
  const intentRecords = new Map()
  const ownerRecords = new Map()
  const claimById = new Map((model.claims || []).map((c) => [c.id, c]))
  const flowById = new Map((model.flows || []).map((f) => [f.id, f]))
  const intentById = new Map((model.intents || []).map((i) => [i.id, i]))
  for (const e of ledger.errors || []) errors.push(e)
  for (const { file, record } of ledger.records || []) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) { errors.push(`${file}: record must be an object`); continue }
    if (record.kind === 'owner-decision') {
      const st = record.subject_type
      const sid = record.subject_id
      if (st !== 'claim' && st !== 'flow' && st !== 'intent') { errors.push(`${file}: owner-decision subject_type must be claim, flow or intent`); continue }
      const expected = { subject_type: st, subject_id: sid }
      if (st === 'claim' && !claimById.has(sid)) { errors.push(`${file}: owner decision for unknown claim ${sid}`); continue }
      if (st === 'flow' && !flowById.has(sid)) { errors.push(`${file}: owner decision for unknown flow ${sid}`); continue }
      if (st === 'intent' && !intentById.has(sid)) { errors.push(`${file}: owner decision for unknown intent ${sid}`); continue }
      const wantFile = `${LEDGER_SUBDIR}/OWNER-${sid}.json`
      if (file !== wantFile) errors.push(`${file}: owner decision file must be named ${wantFile}`)
      const errs = validateOwnerDecisionRecord(record, expected, ctx)
      for (const m of errs) errors.push(`${file}: ${m}`)
      const key = st + ':' + sid
      if (ownerRecords.has(key)) errors.push(`${file}: duplicate owner decision for ${sid}`)
      else ownerRecords.set(key, { record, file })
      continue
    }
    if (record.kind !== 'claim' && record.kind !== 'flow' && record.kind !== 'intent') { errors.push(`${file}: unknown kind ${JSON.stringify(record.kind)}`); continue }
    let subject = null
    let expected = null
    if (record.kind === 'claim') {
      subject = claimById.get(record.subject_id)
      if (!subject) { errors.push(`${file}: verification record for unknown claim ${record.subject_id}`); continue }
      expected = { kind: 'claim', subject_id: subject.id, check_id: subject.acceptance.check_id, method: subject.acceptance.method }
    } else if (record.kind === 'flow') {
      subject = flowById.get(record.subject_id)
      if (!subject) { errors.push(`${file}: verification record for unknown flow ${record.subject_id}`); continue }
      expected = { kind: 'flow', subject_id: subject.id, check_id: subject.check.id, method: subject.check.method }
    } else {
      subject = intentById.get(record.subject_id)
      if (!subject) { errors.push(`${file}: verification record for unknown intent ${record.subject_id}`); continue }
      expected = { kind: 'intent', subject_id: subject.id, check_id: subject.check.id, method: subject.check.method }
    }
    const wantFile = `${LEDGER_SUBDIR}/${expected.check_id}.json`
    if (file !== wantFile) errors.push(`${file}: ${record.kind} verification file must be named ${wantFile}`)
    const errs = validateVerificationRecord(record, expected, ctx)
    for (const m of errs) errors.push(`${file}: ${m}`)
    if (record.kind === 'claim') {
      if (claimRecords.has(subject.id)) errors.push(`${file}: duplicate claim verification for ${subject.id}`)
      else claimRecords.set(subject.id, { record, file })
    } else if (record.kind === 'flow') {
      if (flowRecords.has(subject.id)) errors.push(`${file}: duplicate flow verification for ${subject.id}`)
      else flowRecords.set(subject.id, { record, file })
    } else {
      if (intentRecords.has(subject.id)) errors.push(`${file}: duplicate intent verification for ${subject.id}`)
      else intentRecords.set(subject.id, { record, file })
    }
  }
  return { errors, claimRecords, flowRecords, intentRecords, ownerRecords }
}

// R-03: recompute the staleness binding of every verification record against the current working tree.
export function checkFreshness(record, kind, subject, ctx) {
  const errs = []
  let actualHead = null
  try { actualHead = ctx.gitHead } catch (e) { actualHead = null }
  if (!actualHead) return ['STALE: cannot read the repository git HEAD (fail closed) — verification cannot be bound to this checkout']
  if (record.code_revision?.git_head !== actualHead) {
    errs.push(`STALE: code_revision.git_head ${record.code_revision?.git_head} does not equal the repository HEAD ${actualHead} (a fake/foreign revision cannot be accepted; re-verify at the current HEAD)`)
  }
  const fp = worktreeFingerprint(ctx.repoRoot)
  if (record.code_revision?.worktree_diff_sha256 !== fp) {
    errs.push(`STALE: code_revision.worktree_diff_sha256 ${record.code_revision?.worktree_diff_sha256} does not equal the current recomputed worktree fingerprint ${fp} (client.js/index.js/register/data/index changed since verification)`)
  }
  const expSub = subjectSha256(kind, subject)
  if (record.subject_sha256 !== expSub) {
    errs.push(`STALE: subject_sha256 ${record.subject_sha256} does not equal the current canonical ${kind} definition hash ${expSub} (claim/flow/intent prose or acceptance changed since verification — re-verify)`)
  }
  const src = sourceHashes(ctx.repoRoot)
  for (const f of ['client.js', 'index.js']) {
    if (record.source_sha256?.[f] !== src[f]) {
      errs.push(`STALE: ${f} changed since verification (recorded ${record.source_sha256?.[f]}, current ${src[f]}) — re-run the acceptance check`)
    }
  }
  return errs
}

// R-02 generalization: an owner-gated flow's OWNER record must point its evidence_refs at the
// role-tagged artifacts (before/after screenshot, region diff) of the flow's verification record.
export function checkOwnerGateEvidence(flow, ownerEntry, flowEntry) {
  const errs = []
  if (!ownerEntry) return errs
  const roles = requiredArtifactRoles(flow.check.method)
  const ownerRefs = Array.isArray(ownerEntry.record.evidence_refs) ? ownerEntry.record.evidence_refs : []
  const arts = Array.isArray(flowEntry?.record?.artifacts) ? flowEntry.record.artifacts : []
  if (roles.length) {
    for (const role of roles) {
      const art = arts.find((a) => a && a.role === role)
      if (!art) continue // missing role already reported on the verification record
      const hit = ownerRefs.some((r) => r && r.path === art.path && r.sha256 === art.sha256)
      if (!hit) errs.push(`${flow.id}: owner decision record ${ownerEntry.file} evidence_refs must point at the "${role}" artifact (${art.path}) with matching digest — I0 owner visual sign-off must be bound to the before/after/region-diff evidence`)
    }
  } else if (flow.owner_gate) {
    if (!ownerRefs.length) errs.push(`${flow.id}: owner-gated flow owner record ${ownerEntry.file} must carry evidence_refs (I0 evidence)`)
    else if (arts.length && !ownerRefs.some((r) => arts.some((a) => a && a.path === r.path && a.sha256 === r.sha256))) {
      errs.push(`${flow.id}: owner decision record ${ownerEntry.file} evidence_refs must point at the flow's verification artifact(s) with matching digest`)
    }
  }
  return errs
}

export function summarizeRecord(entry) {
  return {
    check_id: entry.record.check_id, method: entry.record.method, result: entry.record.result, at: entry.record.at,
    executor: entry.record.executor, ledger_record: entry.file,
    artifacts: (entry.record.artifacts || []).map((a) => a.path),
  }
}

export function summarizeOwner(entry) {
  return {
    decided_by: entry.record.decided_by, decision: entry.record.decision, artifact_id: entry.record.artifact_id,
    at: entry.record.at, ledger_record: entry.file,
  }
}
