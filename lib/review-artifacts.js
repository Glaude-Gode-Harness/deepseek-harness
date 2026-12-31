/**
 * Watchdog Reviews — review artifacts.
 *
 * A review artifact is the durable Watchdog record for a review/verification
 * outcome (completed work, plan, security, research, verification or other).
 * It appears under Watchdog → Reviews alongside Video Reviewer reviews. It
 * supplements — never replaces — the independent review-gate checklist, the
 * review ledger and the evidence it cites.
 *
 * Storage: DSH storage domain aios_review_artifacts, single document
 * { version: 1, revision, artifacts: [] }. No external artifact files are read
 * or deleted by this store; artifactPath/digest are references only.
 *
 * A review artifact may explain a blocker, give the reviewer's reasoning, and
 * carry a decision: a recommended option plus at least two alternatives. The
 * owner accepts, declines, defers or comments on the artifact; those owner
 * decision actions are refused for agent-recorded calls.
 */
import { randomBytes } from 'node:crypto'

export const REVIEW_ARTIFACTS_DOMAIN_NAME = 'aios_review_artifacts'
export const REVIEW_ARTIFACT_KINDS = Object.freeze(['completed_work', 'plan', 'security', 'research', 'verification', 'other'])
export const REVIEW_ARTIFACT_VERDICTS = Object.freeze(['pass', 'fail', 'blocked', 'changes', 'info'])
export const REVIEW_ARTIFACT_RECORDERS = Object.freeze(['owner', 'desktop-agent'])
export const REVIEW_ARTIFACT_DECISION_ACTIONS = Object.freeze(['accept', 'decline', 'defer', 'comment'])
export const REVIEW_ARTIFACT_DECISION_STATUSES = Object.freeze(['pending', 'accepted', 'declined', 'deferred'])
export const REVIEW_ARTIFACT_MAX = 5000
const MAX_FINDINGS = 20_000
const MAX_SUMMARY = 4_000
const MAX_BLOCKER = 4_000
const MAX_REASONING = 8_000
const MAX_OPTION_TEXT = 2_000
const MAX_OPTIONS = 6
const MIN_OPTIONS = 3
const MAX_DECISION_COMMENT = 2_000
const MAX_DECISION_COMMENTS = 200
// Allow line breaks and tabs in multi-line review text; reject other controls.
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

export function initialReviewArtifactsDocument() {
  return { version: 1, revision: 0, artifacts: [] }
}

const KIND_ALIASES = {
  completed_work: 'completed_work', 'completed-work': 'completed_work', completed: 'completed_work', completion: 'completed_work',
  plan: 'plan', 'plan-review': 'plan', plan_review: 'plan', planning: 'plan',
  security: 'security', 'security-review': 'security', security_review: 'security',
  research: 'research', 'research-review': 'research', research_review: 'research',
  verification: 'verification', verify: 'verification', verified: 'verification',
  other: 'other', audit: 'other', general: 'other',
}
const VERDICT_ALIASES = {
  pass: 'pass', passed: 'pass', approve: 'pass', approved: 'pass', ok: 'pass',
  fail: 'fail', failed: 'fail', reject: 'fail', rejected: 'fail',
  blocked: 'blocked', block: 'blocked',
  changes: 'changes', change: 'changes', returned: 'changes', return: 'changes', 'needs-changes': 'changes',
  info: 'info', informational: 'info',
}

function normalizeKind(value) {
  const key = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
  return KIND_ALIASES[key] || null
}
function normalizeVerdict(value) {
  const key = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
  return VERDICT_ALIASES[key] || null
}
function cleanText(value, max, field, options = {}) {
  const raw = value === undefined || value === null ? '' : String(value)
  const text = raw.replace(/\r\n?/g, '\n').trim()
  if (!text) {
    if (options.required) throw httpError(400, field + ' is required.')
    return options.defaultValue === undefined ? null : options.defaultValue
  }
  if (text.length > max) throw httpError(400, field + ' is too long (max ' + max + ' characters).')
  if (CONTROL_CHARS.test(text)) throw httpError(400, field + ' must not contain control characters.')
  return text
}
function cleanReviewer(value) {
  const reviewer = String(value === undefined || value === null ? '' : value).trim()
  if (!reviewer) return 'desktop-agent'
  if (reviewer.length > 80) throw httpError(400, 'reviewer is too long (max 80 characters).')
  if (CONTROL_CHARS.test(reviewer)) throw httpError(400, 'reviewer must not contain control characters.')
  return reviewer
}
function normalizeRecordedBy(value) {
  return String(value || '').trim().toLowerCase() === 'owner' ? 'owner' : 'desktop-agent'
}
function isSafeReference(value, field) {
  const ref = String(value || '').trim()
  if (!ref) return null
  if (ref.length > 400) throw httpError(400, field + ' is too long (max 400 characters).')
  if (CONTROL_CHARS.test(ref)) throw httpError(400, field + ' must not contain control characters.')
  if (/^https?:\/\//i.test(ref)) return ref
  if (/^[A-Za-z]:[\\/]/.test(ref) || /^\\\\/.test(ref) || /^file:/i.test(ref) || ref.startsWith('/')) {
    throw httpError(400, field + ' must be a repo-relative path or an http(s) URL, not an absolute/local path.')
  }
  if (ref.split(/[\\/]/).some((part) => part === '..')) throw httpError(400, field + ' must not contain parent-directory segments.')
  return ref
}
function cleanRefs(value, field, maxItems = 100) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw httpError(400, field + ' must be an array.')
  if (value.length > maxItems) throw httpError(400, field + ' is limited to ' + maxItems + ' entries.')
  return value.map((item) => isSafeReference(item, field)).filter(Boolean)
}
function cleanCounts(value) {
  if (value === undefined || value === null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) throw httpError(400, 'counts must be an object of numeric values.')
  const keys = Object.keys(value)
  if (keys.length > 20) throw httpError(400, 'counts is limited to 20 numeric entries.')
  const out = {}
  for (const key of keys) {
    if (!/^[A-Za-z][A-Za-z0-9_ -]{0,40}$/.test(key)) throw httpError(400, 'counts contains an invalid key: ' + key)
    const number = Number(value[key])
    if (!Number.isFinite(number)) throw httpError(400, 'counts.' + key + ' must be a finite number.')
    out[key] = number
  }
  return out
}
function cleanBlockingIds(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw httpError(400, 'blockingIds must be an array.')
  if (value.length > 100) throw httpError(400, 'blockingIds is limited to 100 entries.')
  return value.map((item) => {
    const text = String(item === undefined || item === null ? '' : item).trim()
    if (!text || text.length > 120 || CONTROL_CHARS.test(text)) throw httpError(400, 'blockingIds must contain non-empty ids of at most 120 characters.')
    return text
  })
}
function cleanSha256(value) {
  if (value === undefined || value === null || value === '') return null
  const hex = String(value).trim().toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(hex)) throw httpError(400, 'artifactSha256 must be a 64-character hex SHA-256 digest.')
  return hex
}
function normalizeTimestamp(value, field) {
  if (typeof value === 'string' && value && Number.isFinite(Date.parse(value))) return new Date(value).toISOString()
  throw httpError(400, field + ' must be an ISO timestamp.')
}

function cleanOptionText(value, field, options = {}) {
  const text = cleanText(value, MAX_OPTION_TEXT, field, options)
  return text === undefined ? null : text
}
function cleanOptions(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw httpError(400, 'options must be an array.')
  if (value.length === 0) return []
  if (value.length < MIN_OPTIONS) throw httpError(400, 'options must include the recommended option plus at least ' + (MIN_OPTIONS - 1) + ' alternatives (minimum ' + MIN_OPTIONS + ').')
  if (value.length > MAX_OPTIONS) throw httpError(400, 'options is limited to ' + MAX_OPTIONS + ' entries.')
  return value.map((item, index) => {
    const raw = typeof item === 'string' ? { label: item } : item
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw httpError(400, 'options[' + index + '] must be an object.')
    const label = cleanText(raw.label !== undefined ? raw.label : raw.title, 160, 'options[' + index + '].label', { required: true })
    const description = cleanOptionText(raw.description !== undefined ? raw.description : (raw.detail !== undefined ? raw.detail : raw.summary), 'options[' + index + '].description') || ''
    const tradeoffs = cleanOptionText(raw.tradeoffs, 'options[' + index + '].tradeoffs') || ''
    const id = raw.id === undefined || raw.id === null || String(raw.id).trim() === ''
      ? 'option-' + (index + 1)
      : String(raw.id).trim().toLowerCase()
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id)) throw httpError(400, 'options[' + index + '].id must be a short lowercase id.')
    return { id, label, description, tradeoffs, recommended: raw.recommended === true }
  })
}
function assertOptionsShape(options) {
  if (options.length === 0) return
  const ids = new Set()
  for (const option of options) {
    if (ids.has(option.id)) throw httpError(400, 'options ids must be unique.')
    ids.add(option.id)
  }
  const recommended = options.filter((option) => option.recommended)
  if (recommended.length !== 1) throw httpError(400, 'options must mark exactly one option as recommended.')
}
function cleanDecisionComments(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw httpError(400, 'decision.comments must be an array.')
  if (value.length > MAX_DECISION_COMMENTS) throw httpError(400, 'decision.comments is limited to ' + MAX_DECISION_COMMENTS + ' entries.')
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw httpError(400, 'decision.comments[' + index + '] must be an object.')
    const id = String(item.id || '').trim()
    if (!/^rc-[a-z0-9-]{4,80}$/.test(id)) throw httpError(400, 'decision.comments[' + index + '].id is invalid.')
    const body = cleanText(item.body, MAX_DECISION_COMMENT, 'decision.comments[' + index + '].body', { required: true })
    return { id, author: normalizeRecordedBy(item.author), body, createdAt: normalizeTimestamp(item.createdAt, 'decision.comments[' + index + '].createdAt') }
  })
}
function normalizeDecision(raw, options) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const status = REVIEW_ARTIFACT_DECISION_STATUSES.includes(value.status) ? value.status : 'pending'
  let choice = value.choice === undefined || value.choice === null || value.choice === '' ? null : String(value.choice).trim()
  if (choice && !options.some((option) => option.id === choice)) throw httpError(400, 'decision.choice must reference one of the artifact options.')
  const comment = cleanText(value.comment, MAX_DECISION_COMMENT, 'decision.comment')
  const comments = cleanDecisionComments(value.comments)
  if (status === 'pending') {
    if (choice !== null || value.decidedBy || value.decidedAt) throw httpError(400, 'A pending decision cannot have a choice or decision timestamp.')
    return { status, choice: null, decidedBy: null, decidedAt: null, comment, comments }
  }
  if (normalizeRecordedBy(value.decidedBy) !== 'owner') throw httpError(400, 'A recorded decision must be made by the owner.')
  const decidedAt = normalizeTimestamp(value.decidedAt, 'decision.decidedAt')
  if (status === 'accepted' && options.length > 0 && !choice) throw httpError(400, 'An accepted decision must reference the accepted option.')
  if (status !== 'accepted' && choice !== null) throw httpError(400, 'Only an accepted decision carries an option choice.')
  return { status, choice, decidedBy: 'owner', decidedAt, comment, comments }
}
function appendDecisionComment(decision, body, now, idFactory) {
  const comments = decision.comments.slice()
  if (comments.length >= MAX_DECISION_COMMENTS) throw httpError(400, 'This review artifact already has the maximum number of comments.')
  comments.push({ id: idFactory(), author: 'owner', body, createdAt: now.toISOString() })
  return comments
}

/** Validate and normalize one persisted review artifact. */
export function normalizeReviewArtifact(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw httpError(400, 'Invalid review artifact.')
  const id = String(entry.id || '').trim()
  if (!/^ra-[a-z0-9-]{6,80}$/.test(id)) throw httpError(400, 'Invalid review artifact id.')
  const kind = normalizeKind(entry.kind)
  if (!kind) throw httpError(400, 'Invalid review artifact kind.')
  const verdict = normalizeVerdict(entry.verdict)
  if (!verdict) throw httpError(400, 'Invalid review artifact verdict.')
  const title = cleanText(entry.title, 200, 'title', { required: true })
  const findings = cleanText(entry.findings, MAX_FINDINGS, 'findings', { required: true })
  const summary = cleanText(entry.summary, MAX_SUMMARY, 'summary')
  const blocker = cleanText(entry.blocker, MAX_BLOCKER, 'blocker')
  const reasoning = cleanText(entry.reasoning, MAX_REASONING, 'reasoning')
  const options = cleanOptions(entry.options)
  assertOptionsShape(options)
  const blockingIds = cleanBlockingIds(entry.blockingIds)
  const evidenceRefs = cleanRefs(entry.evidenceRefs, 'evidenceRefs')
  const artifactPath = isSafeReference(entry.artifactPath, 'artifactPath')
  // A blocker must cite its source, and options ask the owner to decide — so
  // options require a blocker and a blocker requires a source. No fabricated
  // blockers and no owner prompt without evidence.
  const hasSource = evidenceRefs.length > 0 || Boolean(artifactPath) || blockingIds.length > 0
  if (blocker && !hasSource) throw httpError(400, 'blocker requires a source: cite evidenceRefs, artifactPath or blockingIds. A blocker without a source cannot ask the owner to decide.')
  if (options.length > 0 && !blocker) throw httpError(400, 'options require a blocker with a source; do not ask the owner to decide without one.')
  if (options.length > 0 && !hasSource) throw httpError(400, 'options require a blocker with a source; do not ask the owner to decide without one.')
  const decisionRequested = options.length > 0
  const decision = normalizeDecision(entry.decision, options)
  const reviewer = cleanReviewer(entry.reviewer)
  const recordedBy = normalizeRecordedBy(entry.recordedBy)
  const createdAt = normalizeTimestamp(entry.createdAt, 'createdAt')
  const updatedAt = normalizeTimestamp(entry.updatedAt || entry.createdAt, 'updatedAt')
  return {
    id, kind, title, verdict, reviewer, recordedBy,
    summary, findings,
    blocker, reasoning, options, decisionRequested, decision,
    targetRevision: cleanText(entry.targetRevision, 160, 'targetRevision'),
    baseRevision: cleanText(entry.baseRevision, 160, 'baseRevision'),
    planId: cleanText(entry.planId, 120, 'planId'),
    subject: cleanText(entry.subject, 200, 'subject'),
    counts: cleanCounts(entry.counts),
    blockingIds,
    evidenceRefs,
    artifactPath,
    artifactSha256: cleanSha256(entry.artifactSha256),
    source: cleanText(entry.source, 80, 'source'),
    createdAt, updatedAt,
  }
}

/** Validate the single-document review-artifacts store. */
export function validateReviewArtifactsDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('review artifacts document must be an object')
  if (raw.version !== 1) throw new Error('unsupported review artifacts document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('review artifacts revision must be a non-negative integer')
  if (!Array.isArray(raw.artifacts)) throw new Error('review artifacts must be an array')
  if (raw.artifacts.length > REVIEW_ARTIFACT_MAX) throw new Error('too many review artifacts')
  const artifacts = raw.artifacts.map(normalizeReviewArtifact)
  const ids = new Set()
  for (const artifact of artifacts) {
    if (ids.has(artifact.id)) throw new Error('duplicate review artifact id')
    ids.add(artifact.id)
  }
  return { version: 1, revision: raw.revision, artifacts }
}

function generateArtifactId(now) {
  return 'ra-' + now.toString(36) + '-' + randomBytes(4).toString('hex')
}
function generateCommentId(now) {
  return 'rc-' + now.getTime().toString(36) + '-' + randomBytes(3).toString('hex')
}

/** Build a new artifact record from input. */
export function createReviewArtifactRecord(input, options = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw httpError(400, 'A review artifact object is required.')
  const now = options.now instanceof Date ? options.now : new Date(options.now || Date.now())
  const iso = now.toISOString()
  const kind = normalizeKind(input.kind)
  if (!kind) throw httpError(400, 'kind must be one of: ' + REVIEW_ARTIFACT_KINDS.join(', ') + '.')
  const verdict = normalizeVerdict(input.verdict)
  if (!verdict) throw httpError(400, 'verdict must be one of: ' + REVIEW_ARTIFACT_VERDICTS.join(', ') + '.')
  const title = cleanText(input.title, 200, 'title', { required: true })
  const findings = cleanText(input.findings, MAX_FINDINGS, 'findings', { required: true })
  const cleanedOptions = cleanOptions(input.options)
  assertOptionsShape(cleanedOptions)
  const record = {
    id: options.id || generateArtifactId(now.getTime()),
    kind, title, verdict,
    reviewer: cleanReviewer(input.reviewer),
    recordedBy: normalizeRecordedBy(input.recordedBy),
    summary: cleanText(input.summary, MAX_SUMMARY, 'summary'),
    findings,
    blocker: cleanText(input.blocker, MAX_BLOCKER, 'blocker'),
    reasoning: cleanText(input.reasoning, MAX_REASONING, 'reasoning'),
    options: cleanedOptions,
    decision: { status: 'pending', choice: null, decidedBy: null, decidedAt: null, comment: null, comments: [] },
    targetRevision: cleanText(input.targetRevision, 160, 'targetRevision'),
    baseRevision: cleanText(input.baseRevision, 160, 'baseRevision'),
    planId: cleanText(input.planId, 120, 'planId'),
    subject: cleanText(input.subject, 200, 'subject'),
    counts: cleanCounts(input.counts),
    blockingIds: cleanBlockingIds(input.blockingIds),
    evidenceRefs: cleanRefs(input.evidenceRefs, 'evidenceRefs'),
    artifactPath: isSafeReference(input.artifactPath, 'artifactPath'),
    artifactSha256: cleanSha256(input.artifactSha256),
    source: cleanText(input.source, 80, 'source'),
    createdAt: iso, updatedAt: iso,
  }
  return normalizeReviewArtifact(record)
}

/** Merge an update patch into an existing artifact; identity/timestamps are pinned. */
export function mergeReviewArtifact(existing, patch, options = {}) {
  if (!existing || typeof existing !== 'object') throw httpError(404, 'Review artifact not found.')
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw httpError(400, 'A review artifact update object is required.')
  const now = options.now instanceof Date ? options.now : new Date(options.now || Date.now())
  const merged = Object.assign({}, existing)
  const fields = ['kind', 'title', 'verdict', 'reviewer', 'summary', 'findings', 'blocker', 'reasoning', 'options', 'targetRevision', 'baseRevision', 'planId', 'subject', 'counts', 'blockingIds', 'evidenceRefs', 'artifactPath', 'artifactSha256', 'source']
  for (const field of fields) if (Object.prototype.hasOwnProperty.call(patch, field)) merged[field] = patch[field]
  merged.id = existing.id
  merged.recordedBy = existing.recordedBy
  merged.createdAt = existing.createdAt
  merged.decision = existing.decision
  merged.updatedAt = now.toISOString()
  if (merged.kind !== undefined) merged.kind = normalizeKind(merged.kind) || (() => { throw httpError(400, 'Invalid review artifact kind.') })()
  if (merged.verdict !== undefined) merged.verdict = normalizeVerdict(merged.verdict) || (() => { throw httpError(400, 'Invalid review artifact verdict.') })()
  if (Object.prototype.hasOwnProperty.call(patch, 'options')) merged.options = cleanOptions(patch.options)
  const chosen = existing.decision && existing.decision.choice ? existing.decision.choice : null
  if (chosen && Array.isArray(merged.options) && !merged.options.some((option) => option.id === chosen)) {
    throw httpError(409, 'Cannot change options: the owner-selected option ' + chosen + ' would be removed.')
  }
  return normalizeReviewArtifact(merged)
}

/** DSH storage-domain store for review artifacts. */
export function createReviewArtifactStore() {
  const runtime = { domain: null, owned: false, opening: false, error: '', writeQueue: Promise.resolve() }
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateReviewArtifactsDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.list = () => {
    const doc = runtime.document()
    return doc ? doc.artifacts.slice() : []
  }
  runtime.open = async (service) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = service && typeof service.open === 'function'
        ? service
        : service && typeof service.get === 'function' ? service.get('storageDomain') : null
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateReviewArtifactsDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateReviewArtifactsDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      try {
        runtime.domain = await storageDomain.open({
          name: REVIEW_ARTIFACTS_DOMAIN_NAME, version: 1, layout: 'single',
          global: { initial: initialReviewArtifactsDocument(), schema }, tables: {},
        })
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(REVIEW_ARTIFACTS_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the Watchdog review artifacts ledger: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
    } finally {
      runtime.opening = false
    }
  }
  runtime.write = (build, expectedRevision) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) {
        const unavailable = httpError(503, runtime.error || 'The Watchdog review artifacts ledger is unavailable.')
        throw unavailable
      }
      if (Number.isInteger(expectedRevision) && expectedRevision !== doc.revision) {
        throw httpError(409, 'The review artifacts ledger changed since it was loaded; refresh and retry.')
      }
      let next
      try {
        next = validateReviewArtifactsDocument({ version: 1, revision: doc.revision + 1, artifacts: build(doc.artifacts) })
      } catch (error) {
        if (error && error.status) throw error
        throw httpError(400, error instanceof Error ? error.message : String(error))
      }
      await runtime.domain.global.set(next)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.mutate = (artifact, expectedRevision) => runtime.write((artifacts) => artifacts.concat([artifact]), expectedRevision)
  runtime.update = (id, patch, expectedRevision) => runtime.write((artifacts) => {
    const existing = artifacts.find((entry) => entry.id === id)
    if (!existing) throw httpError(404, 'Review artifact not found: ' + id)
    return artifacts.map((entry) => entry.id === id ? mergeReviewArtifact(entry, patch) : entry)
  }, expectedRevision)
  runtime.decide = (id, patch, expectedRevision) => runtime.write((artifacts) => {
    const existing = artifacts.find((entry) => entry.id === id)
    if (!existing) throw httpError(404, 'Review artifact not found: ' + id)
    return artifacts.map((entry) => entry.id === id ? normalizeReviewArtifact(Object.assign({}, entry, patch)) : entry)
  }, expectedRevision)
  runtime.remove = (id, expectedRevision) => runtime.write((artifacts) => {
    if (!artifacts.some((entry) => entry.id === id)) throw httpError(404, 'Review artifact not found: ' + id)
    return artifacts.filter((entry) => entry.id !== id)
  }, expectedRevision)
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

function requireStore(store) {
  if (!store || typeof store !== 'object' || typeof store.mutate !== 'function') throw httpError(503, 'The Watchdog review artifacts ledger is unavailable.')
  return store
}

/** Handle one review_artifact / route action. */
export async function handleReviewArtifactAction(store, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'A JSON object body is required.')
  const action = String(body.action || 'record').trim().toLowerCase()
  const ledger = requireStore(store)
  if (action === 'list') {
    const doc = ledger.document ? ledger.document() : null
    return { ok: true, action: 'list', artifacts: ledger.list().slice().reverse(), available: Boolean(doc), revision: doc ? doc.revision : null }
  }
  if (!ledger.document()) throw httpError(503, ledger.error || 'The Watchdog review artifacts ledger is unavailable.')
  const ownerDecision = REVIEW_ARTIFACT_DECISION_ACTIONS.includes(action)
  if (ownerDecision && normalizeRecordedBy(body.recordedBy) !== 'owner') {
    throw httpError(403, 'Owner decision actions (accept, decline, defer, comment) are owner-only. An agent may record and read review artifacts but cannot decide or comment on them.')
  }
  if (action === 'record') {
    const artifact = createReviewArtifactRecord(body, { recordedBy: body.recordedBy })
    const next = await ledger.mutate(artifact, body.expectedRevision)
    return { ok: true, action: 'record', artifact: next.artifacts.find((entry) => entry.id === artifact.id), revision: next.revision, artifacts: next.artifacts.slice().reverse() }
  }
  const id = String(body.id || '').trim()
  if (!id) throw httpError(400, 'id is required for ' + action + '.')
  if (action === 'get') {
    const artifact = ledger.list().find((entry) => entry.id === id)
    if (!artifact) throw httpError(404, 'Review artifact not found: ' + id)
    return { ok: true, action: 'get', artifact }
  }
  if (action === 'update') {
    const next = await ledger.update(id, body, body.expectedRevision)
    return { ok: true, action: 'update', artifact: next.artifacts.find((entry) => entry.id === id), revision: next.revision, artifacts: next.artifacts.slice().reverse() }
  }
  if (action === 'delete') {
    const next = await ledger.remove(id, body.expectedRevision)
    return { ok: true, action: 'delete', deleted: id, revision: next.revision, artifacts: next.artifacts.slice().reverse() }
  }
  if (ownerDecision) {
    const existing = ledger.list().find((entry) => entry.id === id)
    if (!existing) throw httpError(404, 'Review artifact not found: ' + id)
    if (!existing.decisionRequested || !existing.blocker) {
      throw httpError(409, 'This review artifact makes no owner decision request: it states no blocker with a source and options. Accept, decline, defer and comment are available only when a blocker is cited and options are proposed.')
    }
    if (typeof ledger.decide !== 'function') throw httpError(503, 'The Watchdog review artifacts ledger cannot record decisions.')
    const now = new Date()
    const iso = now.toISOString()
    const current = existing.decision || { status: 'pending', choice: null, decidedBy: null, decidedAt: null, comment: null, comments: [] }
    let nextDecision
    if (action === 'comment') {
      const commentBody = cleanText(body.comment, MAX_DECISION_COMMENT, 'comment', { required: true })
      nextDecision = Object.assign({}, current, {
        comment: commentBody,
        comments: appendDecisionComment(current, commentBody, now, () => generateCommentId(now)),
      })
    } else {
      const status = action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'deferred'
      let choice = null
      if (action === 'accept') {
        const requested = body.optionId === undefined || body.optionId === null ? '' : String(body.optionId).trim()
        if (requested) {
          if (!existing.options.some((option) => option.id === requested)) throw httpError(400, 'optionId must reference one of the artifact options.')
          choice = requested
        } else {
          const recommended = existing.options.find((option) => option.recommended)
          choice = recommended ? recommended.id : null
        }
        if (existing.options.length > 0 && !choice) throw httpError(400, 'Specify optionId to accept; this artifact has options but no recommended option.')
      }
      const decisionComment = cleanText(body.comment, MAX_DECISION_COMMENT, 'comment')
      nextDecision = {
        status, choice, decidedBy: 'owner', decidedAt: iso, comment: decisionComment,
        comments: decisionComment ? appendDecisionComment(current, decisionComment, now, () => generateCommentId(now)) : current.comments.slice(),
      }
    }
    const next = await ledger.decide(id, { decision: nextDecision, updatedAt: iso }, body.expectedRevision)
    return { ok: true, action, artifact: next.artifacts.find((entry) => entry.id === id), revision: next.revision, artifacts: next.artifacts.slice().reverse() }
  }
  throw httpError(400, 'Unknown review artifact action. Use record, update, delete, list, get, accept, decline, defer or comment.')
}
