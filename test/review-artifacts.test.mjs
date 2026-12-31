import test from 'node:test'
import assert from 'node:assert/strict'
import {
  REVIEW_ARTIFACTS_DOMAIN_NAME,
  REVIEW_ARTIFACT_KINDS,
  REVIEW_ARTIFACT_VERDICTS,
  createReviewArtifactRecord,
  createReviewArtifactStore,
  handleReviewArtifactAction,
  initialReviewArtifactsDocument,
  mergeReviewArtifact,
  normalizeReviewArtifact,
  validateReviewArtifactsDocument,
} from '../lib/review-artifacts.js'

const NOW = '2026-12-31T07:00:00.000Z'

function input(overrides = {}) {
  return {
    kind: 'completed_work',
    title: 'Completed-work review — example change',
    verdict: 'pass',
    reviewer: 'repository-reviewer',
    recordedBy: 'desktop-agent',
    summary: 'No blocking findings; review recorded in Watchdog.',
    findings: 'All checklist items reviewed; no blockers.',
    targetRevision: 'd18c765',
    baseRevision: '131bfe7',
    planId: 'aios-plugin-distribution',
    subject: 'Resource gate and restart verification',
    counts: { total: 45, pass: 45, fail: 0, blocking: 0 },
    blockingIds: [],
    evidenceRefs: ['.review/gate-result-aios-plugin-distribution-r5.json', 'docs/decisions/2026-12-30-load-resource-gate.md'],
    artifactPath: '.review/gate-result-aios-plugin-distribution-r5.json',
    artifactSha256: 'a'.repeat(64),
    source: 'review-gate',
    ...overrides,
  }
}

function fakeStorageDomain() {
  const state = { doc: initialReviewArtifactsDocument() }
  const domain = {
    global: {
      get: () => state.doc,
      set: async (next) => { state.doc = JSON.parse(JSON.stringify(next)) },
    },
    close: async () => {},
  }
  const service = {
    open: async (spec) => {
      if (spec && spec.global && spec.global.initial && state.doc.revision === 0 && state.doc.artifacts.length === 0) state.doc = JSON.parse(JSON.stringify(spec.global.initial))
      return domain
    },
    get: () => domain,
  }
  return { state, service, domain }
}

test('review artifact kinds, verdicts and defaults', () => {
  assert.deepEqual(Array.from(REVIEW_ARTIFACT_KINDS), ['completed_work', 'plan', 'security', 'research', 'verification', 'other'])
  assert.deepEqual(Array.from(REVIEW_ARTIFACT_VERDICTS), ['pass', 'fail', 'blocked', 'changes', 'info'])
  const record = createReviewArtifactRecord(input({ kind: 'completed-work', verdict: 'approved', recordedBy: 'owner' }), { now: new Date(NOW) })
  assert.equal(record.kind, 'completed_work')
  assert.equal(record.verdict, 'pass')
  assert.equal(record.recordedBy, 'owner')
  assert.ok(/^ra-[a-z0-9-]{6,80}$/.test(record.id))
  assert.equal(record.createdAt, NOW)
  assert.equal(record.updatedAt, NOW)
  assert.equal(record.findings, 'All checklist items reviewed; no blockers.')
  assert.deepEqual(record.counts, { total: 45, pass: 45, fail: 0, blocking: 0 })
  const minimal = createReviewArtifactRecord({ kind: 'verification', title: 'Check', verdict: 'info', findings: 'Observed.' }, { now: new Date(NOW) })
  assert.equal(minimal.reviewer, 'desktop-agent')
  assert.equal(minimal.recordedBy, 'desktop-agent')
  assert.equal(minimal.summary, null)
  assert.deepEqual(minimal.evidenceRefs, [])
  assert.equal(minimal.artifactPath, null)
  // Multi-line findings are allowed (CRLF normalized); other control characters are rejected.
  const multiline = createReviewArtifactRecord(input({ findings: 'Line one.\r\nLine two.\nLine three.' }), { now: new Date(NOW) })
  assert.equal(multiline.findings, 'Line one.\nLine two.\nLine three.')
  assert.throws(() => createReviewArtifactRecord(input({ findings: 'bad\u0007bell' })), /control characters/)
})

test('review artifact input rejects invalid values and unsafe paths', () => {
  assert.throws(() => createReviewArtifactRecord(input({ title: '' })), /title is required/)
  assert.throws(() => createReviewArtifactRecord(input({ findings: '   ' })), /findings is required/)
  assert.throws(() => createReviewArtifactRecord(input({ kind: 'nonsense' })), /kind must be one of/)
  assert.throws(() => createReviewArtifactRecord(input({ verdict: 'maybe' })), /verdict must be one of/)
  assert.throws(() => createReviewArtifactRecord(input({ artifactPath: 'C:\\Users\\jason\\secret.json' })), /repo-relative path or an http/)
  assert.throws(() => createReviewArtifactRecord(input({ evidenceRefs: ['/etc/passwd'] })), /repo-relative path or an http/)
  assert.throws(() => createReviewArtifactRecord(input({ evidenceRefs: ['docs/../secret'] })), /parent-directory/)
  assert.throws(() => createReviewArtifactRecord(input({ artifactSha256: 'bad' })), /64-character hex/)
  assert.throws(() => createReviewArtifactRecord(input({ counts: { total: 'many' } })), /finite number/)
  assert.throws(() => createReviewArtifactRecord(input({ blockingIds: [''] })), /non-empty ids/)
  const urls = createReviewArtifactRecord(input({ evidenceRefs: ['https://example.test/review/1'], artifactPath: 'docs/reviews/example.md' }), { now: new Date(NOW) })
  assert.deepEqual(urls.evidenceRefs, ['https://example.test/review/1'])
  assert.equal(urls.artifactPath, 'docs/reviews/example.md')
})

test('update pins id, createdAt and recordedBy; validate document catches duplicates', () => {
  const record = createReviewArtifactRecord(input(), { now: new Date(NOW), id: 'ra-abc12345-12345678' })
  const updated = mergeReviewArtifact(record, { title: 'Updated title', verdict: 'changes', recordedBy: 'owner', createdAt: '2000-01-01T00:00:00.000Z', id: 'ra-other' }, { now: new Date('2026-12-31T08:00:00.000Z') })
  assert.equal(updated.id, record.id)
  assert.equal(updated.createdAt, NOW)
  assert.equal(updated.recordedBy, 'desktop-agent')
  assert.equal(updated.title, 'Updated title')
  assert.equal(updated.verdict, 'changes')
  assert.equal(updated.updatedAt, '2026-12-31T08:00:00.000Z')
  assert.throws(() => mergeReviewArtifact(record, { kind: 'bogus' }), /Invalid review artifact kind/)
  assert.throws(() => mergeReviewArtifact(record, { verdict: 'bogus' }), /Invalid review artifact verdict/)
  const doc = validateReviewArtifactsDocument({ version: 1, revision: 2, artifacts: [record] })
  assert.equal(doc.artifacts.length, 1)
  assert.throws(() => validateReviewArtifactsDocument({ version: 2, revision: 0, artifacts: [] }), /unsupported/)
  assert.throws(() => validateReviewArtifactsDocument({ version: 1, revision: 0, artifacts: [record, record] }), /duplicate/)
  assert.throws(() => normalizeReviewArtifact({ ...record, id: 'bad' }), /Invalid review artifact id/)
})

test('review artifact store records, lists, updates, deletes and enforces revision/404', async () => {
  const fake = fakeStorageDomain()
  const store = createReviewArtifactStore()
  await store.open(fake.service)
  assert.equal(store.error, '')
  assert.equal(store.list().length, 0)
  const recorded = await handleReviewArtifactAction(store, { action: 'record', ...input({ recordedBy: 'desktop-agent' }) })
  assert.equal(recorded.ok, true)
  assert.equal(recorded.action, 'record')
  assert.equal(recorded.revision, 1)
  assert.equal(recorded.artifacts.length, 1)
  assert.equal(recorded.artifact.title, 'Completed-work review — example change')
  assert.equal(recorded.artifact.recordedBy, 'desktop-agent')
  const id = recorded.artifact.id
  const listed = await handleReviewArtifactAction(store, { action: 'list' })
  assert.equal(listed.available, true)
  assert.equal(listed.artifacts.length, 1)
  assert.equal(listed.artifacts[0].id, id)
  const got = await handleReviewArtifactAction(store, { action: 'get', id })
  assert.equal(got.artifact.id, id)
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'get', id: 'ra-missing-0000' }), /not found/i)
  const second = await handleReviewArtifactAction(store, { action: 'record', ...input({ title: 'Second', kind: 'verification', verdict: 'info', reviewer: 'lead', findings: 'Verified.' }), expectedRevision: 1 })
  assert.equal(second.revision, 2)
  assert.equal(second.artifacts.length, 2)
  assert.equal(second.artifacts[0].title, 'Second')
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'record', ...input({ title: 'Stale' }), expectedRevision: 1 }), /changed since it was loaded|409/i)
  const updated = await handleReviewArtifactAction(store, { action: 'update', id, title: 'Updated title', verdict: 'changes', expectedRevision: 2 })
  assert.equal(updated.artifact.title, 'Updated title')
  assert.equal(updated.artifact.verdict, 'changes')
  assert.equal(updated.revision, 3)
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'update', id: 'ra-missing-0000', title: 'x' }), /not found/i)
  const deleted = await handleReviewArtifactAction(store, { action: 'delete', id: second.artifacts[0].id, expectedRevision: 3 })
  assert.equal(deleted.deleted, second.artifacts[0].id)
  assert.equal(deleted.revision, 4)
  assert.equal(deleted.artifacts.length, 1)
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'delete', id: 'ra-missing-0000' }), /not found/i)
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'bogus' }, {}), /Unknown review artifact action|id is required/)
  assert.equal(fake.state.doc.artifacts.length, 1)
  assert.equal(fake.state.doc.revision, 4)
  await store.close()
})

test('unavailable store fails closed', async () => {
  const store = createReviewArtifactStore()
  const listed = await handleReviewArtifactAction(store, { action: 'list' })
  assert.equal(listed.available, false)
  assert.deepEqual(listed.artifacts, [])
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'record', ...input() }), /unavailable/i)
  await assert.rejects(() => handleReviewArtifactAction(store, { action: 'get', id: 'ra-anything' }), /unavailable/i)
  await assert.rejects(() => handleReviewArtifactAction(null, { action: 'list' }), /unavailable/i)
})

const DECISION_OPTIONS = [
  { id: 'remediate', label: 'Remediate and re-review', description: 'Fix the ledger findings, then record a fresh completed-work review.', tradeoffs: 'Takes longer; produces a clean ledger.', recommended: true },
  { id: 'waive', label: 'Owner-approved waiver', description: 'Re-baseline the ledger with an explicit owner waiver.', tradeoffs: 'Fast; leaves the finding history open.' },
  { id: 'defer', label: 'Defer', description: 'Keep the gate failing and revisit after other work lands.', tradeoffs: 'No risk accepted; blocks clean reviews.' },
]

test('blocker, reasoning and decision options validate (recommended plus two alternatives)', () => {
  const record = createReviewArtifactRecord(input({
    kind: 'completed_work', verdict: 'blocked',
    blocker: 'The review-ledger gate fails with four findings, so a clean completed-work review cannot be recorded yet.',
    reasoning: 'The findings are pre-existing and block the gate; remediation is the smallest path to a passing ledger.',
    options: DECISION_OPTIONS,
  }), { now: new Date(NOW) })
  assert.equal(record.blocker.length > 20, true)
  assert.equal(record.reasoning.length > 20, true)
  assert.equal(record.options.length, 3)
  assert.deepEqual(record.options.map((option) => option.id), ['remediate', 'waive', 'defer'])
  assert.equal(record.options.filter((option) => option.recommended).length, 1)
  assert.equal(record.options[0].recommended, true)
  assert.equal(record.decisionRequested, true)
  assert.deepEqual(record.decision, { status: 'pending', choice: null, decidedBy: null, decidedAt: null, comment: null, comments: [] })
  const recordNoOptions = createReviewArtifactRecord(input(), { now: new Date(NOW) })
  assert.equal(recordNoOptions.decisionRequested, false)
  assert.equal(recordNoOptions.blocker, null)
  assert.equal(recordNoOptions.options.length, 0)
  // Agent-supplied decision state is ignored on record: only owner actions decide.
  const sneaky = createReviewArtifactRecord(input({ decision: { status: 'accepted', choice: 'waive', decidedBy: 'owner', decidedAt: NOW } }), { now: new Date(NOW) })
  assert.equal(sneaky.decision.status, 'pending')
  // Shorthand ids and string options are normalized.
  const shorthand = createReviewArtifactRecord(input({ blocker: 'Gate fails.', options: [{ label: 'Best', recommended: true }, { label: 'Second' }, { label: 'Third' }] }), { now: new Date(NOW) })
  assert.deepEqual(shorthand.options.map((option) => option.id), ['option-1', 'option-2', 'option-3'])
  assert.throws(() => createReviewArtifactRecord(input({ options: DECISION_OPTIONS.slice(0, 2) })), /minimum 3/)
  assert.throws(() => createReviewArtifactRecord(input({ options: DECISION_OPTIONS.map((option) => ({ ...option, recommended: false })) })), /exactly one option as recommended/)
  assert.throws(() => createReviewArtifactRecord(input({ options: DECISION_OPTIONS.map((option) => ({ ...option, recommended: true })) })), /exactly one option as recommended/)
  assert.throws(() => createReviewArtifactRecord(input({ options: [DECISION_OPTIONS[0], { ...DECISION_OPTIONS[1], id: 'remediate' }, DECISION_OPTIONS[2]] })), /unique/)
  assert.throws(() => createReviewArtifactRecord(input({ options: [{ label: '' }, DECISION_OPTIONS[1], DECISION_OPTIONS[2]] })), /label is required/)
  // No fabricated blockers and no owner prompt without a cited source.
  assert.throws(() => createReviewArtifactRecord(input({ blocker: 'Something feels wrong.', evidenceRefs: [], artifactPath: null, blockingIds: [] })), /blocker requires a source/)
  assert.throws(() => createReviewArtifactRecord(input({ blocker: 'Gate fails.', evidenceRefs: [], artifactPath: null, blockingIds: [] })), /blocker requires a source/)
  assert.throws(() => createReviewArtifactRecord(input({ options: DECISION_OPTIONS })), /options require a blocker/)
  assert.throws(() => createReviewArtifactRecord(input({ blocker: 'Gate fails.', options: DECISION_OPTIONS, evidenceRefs: [], artifactPath: null, blockingIds: [] })), /blocker requires a source|options require a blocker with a source/)
  const withFindingId = createReviewArtifactRecord(input({ blocker: 'Gate finding T-866-1.', options: DECISION_OPTIONS, evidenceRefs: [], artifactPath: null, blockingIds: ['T-866-1'] }), { now: new Date(NOW) })
  assert.equal(withFindingId.decisionRequested, true)
  assert.equal(withFindingId.blocker, 'Gate finding T-866-1.')
  assert.throws(() => normalizeReviewArtifact({ ...record, decision: { status: 'accepted', choice: 'not-an-option', decidedBy: 'owner', decidedAt: NOW } }), /decision\.choice must reference/)
  assert.throws(() => normalizeReviewArtifact({ ...record, decision: { status: 'accepted', choice: 'remediate', decidedBy: 'desktop-agent', decidedAt: NOW } }), /made by the owner/)
  assert.throws(() => normalizeReviewArtifact({ ...record, decision: { status: 'accepted', decidedBy: 'owner', decidedAt: NOW } }), /must reference the accepted option/)
  assert.throws(() => normalizeReviewArtifact({ ...record, decision: { status: 'deferred', choice: 'remediate', decidedBy: 'owner', decidedAt: NOW } }), /Only an accepted decision/)
  assert.throws(() => normalizeReviewArtifact({ ...record, decision: { status: 'accepted', choice: 'remediate', decidedBy: 'owner', decidedAt: 'not-a-date' } }), /ISO timestamp/)
})

test('owner accept/decline/defer/comment are owner-only and comments append', async () => {
  const fake = fakeStorageDomain()
  const store = createReviewArtifactStore()
  await store.open(fake.service)
  const recorded = await handleReviewArtifactAction(store, { action: 'record', ...input({
    verdict: 'blocked', blocker: 'Gate fails.', reasoning: 'Remediate first.', options: DECISION_OPTIONS,
  }) })
  const id = recorded.artifact.id
  let revision = 1
  const base = () => ({ id, expectedRevision: revision })
  // An agent cannot decide or comment, even with a well-formed body.
  for (const action of ['accept', 'decline', 'defer', 'comment']) {
    await assert.rejects(() => handleReviewArtifactAction(store, { ...base(), action, comment: 'self-approval', recordedBy: 'desktop-agent' }), (error) => error.status === 403 && /owner-only/i.test(error.message))
  }
  assert.equal(store.list()[0].decision.status, 'pending')
  // Accept defaults to the recommended option.
  const accepted = await handleReviewArtifactAction(store, { ...base(), action: 'accept', comment: 'Proceed with remediation.', recordedBy: 'owner' })
  revision = accepted.revision
  assert.equal(accepted.action, 'accept')
  assert.equal(accepted.artifact.decision.status, 'accepted')
  assert.equal(accepted.artifact.decision.choice, 'remediate')
  assert.equal(accepted.artifact.decision.decidedBy, 'owner')
  assert.ok(Number.isFinite(Date.parse(accepted.artifact.decision.decidedAt)))
  assert.equal(accepted.artifact.decision.comment, 'Proceed with remediation.')
  assert.equal(accepted.artifact.decision.comments.length, 1)
  assert.equal(accepted.artifact.decision.comments[0].author, 'owner')
  assert.equal(accepted.artifact.decision.comments[0].body, 'Proceed with remediation.')
  // Accepting a specific alternative records that choice.
  const acceptedAlternative = await handleReviewArtifactAction(store, { ...base(), action: 'accept', optionId: 'waive', comment: 'Waive instead.', recordedBy: 'owner' })
  revision = acceptedAlternative.revision
  assert.equal(acceptedAlternative.artifact.decision.choice, 'waive')
  assert.equal(acceptedAlternative.artifact.decision.comments.length, 2)
  assert.equal(acceptedAlternative.revision, 3)
  // Comment adds to the thread without changing the decision.
  const commented = await handleReviewArtifactAction(store, { ...base(), action: 'comment', comment: 'Please attach the waiver text.', recordedBy: 'owner' })
  revision = commented.revision
  assert.equal(commented.artifact.decision.status, 'accepted')
  assert.equal(commented.artifact.decision.choice, 'waive')
  assert.equal(commented.artifact.decision.comments.length, 3)
  await assert.rejects(() => handleReviewArtifactAction(store, { ...base(), action: 'comment', comment: '   ', recordedBy: 'owner' }), /comment is required/)
  // Defer clears the accepted choice; an optional comment is appended.
  const deferred = await handleReviewArtifactAction(store, { ...base(), action: 'defer', comment: 'Revisit next week.', recordedBy: 'owner' })
  revision = deferred.revision
  assert.equal(deferred.artifact.decision.status, 'deferred')
  assert.equal(deferred.artifact.decision.choice, null)
  assert.equal(deferred.artifact.decision.comments.length, 4)
  // Decline records a reason as a comment.
  const declined = await handleReviewArtifactAction(store, { ...base(), action: 'decline', comment: 'Not acceptable as proposed.', recordedBy: 'owner' })
  revision = declined.revision
  assert.equal(declined.artifact.decision.status, 'declined')
  assert.equal(declined.artifact.decision.choice, null)
  assert.equal(declined.artifact.decision.comment, 'Not acceptable as proposed.')
  assert.equal(declined.artifact.decision.comments.length, 5)
  // Invalid option and stale revision are rejected.
  await assert.rejects(() => handleReviewArtifactAction(store, { ...base(), action: 'accept', optionId: 'nope', recordedBy: 'owner' }), /optionId must reference/)
  await assert.rejects(() => handleReviewArtifactAction(store, { id, action: 'accept', expectedRevision: 1, recordedBy: 'owner' }), /changed since it was loaded|409/i)
  // Content updates cannot alter the owner's decision or remove the chosen option.
  const stored = store.list()[0]
  assert.equal(stored.decision.status, 'declined')
  const attempted = mergeReviewArtifact(stored, { title: 'Agent edit', decision: { status: 'accepted', choice: 'waive', decidedBy: 'owner', decidedAt: NOW, comment: null, comments: [] } })
  assert.equal(attempted.decision.status, 'declined')
  assert.equal(attempted.title, 'Agent edit')
  const acceptedStored = createReviewArtifactRecord(input({ blocker: 'Gate fails.', options: DECISION_OPTIONS }), { now: new Date(NOW) })
  acceptedStored.decision = { status: 'accepted', choice: 'remediate', decidedBy: 'owner', decidedAt: NOW, comment: null, comments: [] }
  assert.throws(() => mergeReviewArtifact(acceptedStored, { options: [DECISION_OPTIONS[1], DECISION_OPTIONS[2], { id: 'other', label: 'Other', recommended: true }] }), /owner-selected option remediate would be removed/)
  await store.close()
})

test('an artifact without a blocker/source/options cannot ask the owner to decide', async () => {
  const fake = fakeStorageDomain()
  const store = createReviewArtifactStore()
  await store.open(fake.service)
  const recorded = await handleReviewArtifactAction(store, { action: 'record', ...input({ kind: 'verification', verdict: 'info' }) })
  assert.equal(recorded.artifact.blocker, null)
  assert.equal(recorded.artifact.options.length, 0)
  assert.equal(recorded.artifact.decisionRequested, false)
  for (const action of ['accept', 'decline', 'defer', 'comment']) {
    await assert.rejects(
      () => handleReviewArtifactAction(store, { action, id: recorded.artifact.id, comment: 'Noted.', recordedBy: 'owner' }),
      (error) => error.status === 409 && /no owner decision request/i.test(error.message),
    )
  }
  // The record stays a plain passing verification: no pending owner question.
  assert.equal(store.list()[0].decision.status, 'pending')
  assert.equal(store.list()[0].decision.comments.length, 0)
  await store.close()
})
