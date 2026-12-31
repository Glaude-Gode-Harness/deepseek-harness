import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CONTAINER_RULE_IDS,
  applyContainerChange,
  evaluateContainerToolAccess,
  initialContainersDocument,
  validateContainersDocument,
} from '../lib/containers.js'
import { computeGithubPinsDigest, parseGithubPinUrl, verifyGithubPins } from '../lib/github-pins.js'

const NOW = '2026-12-30T16:00:00.000Z'
const COMMIT = 'a'.repeat(40)
const PIN_A = `https://github.com/example/repo/blob/${COMMIT}/README.md`
const PIN_B = `https://github.com/example/repo/blob/${COMMIT}/docs/guide.md`
const PIN_ABSENT = `https://github.com/example/repo/blob/${COMMIT}/CHANGELOG.md`
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const ctx = (actor = admin) => ({ actor, now: NOW, createId })

function validationFor(pins, checkedAt = NOW, checkedBy = admin.id) {
  return {
    status: 'valid', checkedAt, checkedBy, pinsDigest: computeGithubPinsDigest(pins),
    results: pins.map(pin => ({ url: pin.url, expected: pin.mustExist ? 'exists' : 'absent', exists: pin.mustExist !== false, status: pin.mustExist !== false ? 'exists' : 'missing', httpStatus: pin.mustExist !== false ? 200 : 404, checkedAt, error: null })),
  }
}

function createContainer(doc, input = {}, actor = admin) {
  return applyContainerChange(doc, Object.assign({
    action: 'create', name: 'Pinned container', connections: ['watchdog'], attachSessionId: 'sess-main', github: [PIN_A],
  }, input), ctx(actor))
}

function validate(doc, containerId) {
  const record = doc.containers[containerId]
  return applyContainerChange(doc, { action: 'record_github_validation', containerId, validation: validationFor(record.github) }, ctx())
}

test('pin URLs require a commit-pinned GitHub blob permalink; branch refs are rejected', () => {
  assert.equal(parseGithubPinUrl(PIN_A).commit, COMMIT)
  assert.equal(parseGithubPinUrl(PIN_A).path, 'README.md')
  assert.equal(parseGithubPinUrl('https://github.com/example/repo/blob/main/README.md'), null)
  assert.equal(parseGithubPinUrl('https://github.com/example/repo/blob/v0.1.0/README.md'), null)
  assert.equal(parseGithubPinUrl('https://raw.githubusercontent.com/example/repo/' + COMMIT + '/README.md'), null)
  assert.equal(parseGithubPinUrl('https://github.com/example/repo/blob/' + COMMIT + '/../secret'), null)
  assert.throws(() => applyContainerChange(initialContainersDocument(), { action: 'create', name: 'Bad', github: ['https://github.com/example/repo/blob/main/README.md'] }, ctx()), /commit-pinned blob permalink/)
  assert.throws(() => applyContainerChange(initialContainersDocument(), { action: 'create', name: 'Bad', github: 'not-an-array' }, ctx()), /github must be an array/)
})

test('create normalizes GitHub pins and starts unverified; legacy records default to an empty pin list', () => {
  const result = createContainer(initialContainersDocument(), {
    github: [PIN_A, { url: PIN_B, label: 'guide', priority: 6 }, { url: PIN_A }],
  })
  const record = result.container
  assert.equal(record.github.length, 2, 'duplicate pin URLs collapse')
  assert.equal(record.github[0].repo, 'example/repo')
  assert.equal(record.github[0].commit, COMMIT)
  assert.equal(record.github[0].mustExist, true)
  assert.equal(record.github[1].label, 'guide')
  assert.equal(record.github[1].priority, 6)
  assert.equal(record.githubValidation.status, 'unverified')
  assert.equal(record.kind, 'container')
  assert.equal(record.parentId, null)

  const legacy = validateContainersDocument({
    version: 1, revision: 1, defaultContainerId: null,
    containers: {
      cnt_00000001: {
        schema: 'aios.container/1', id: 'cnt_00000001', name: 'Legacy', revision: 1,
        owner: admin.id, status: 'active', mode: 'developer', key: '',
        resources: { repo: null, docs: null, artifacts: [], connections: [] },
        policy: { allowedTools: null, deniedTools: [] }, access: { grants: [] },
        attachments: { sessions: [], apps: [] },
      },
    },
  })
  const legacyRecord = legacy.containers.cnt_00000001
  assert.deepEqual(legacyRecord.github, [])
  assert.equal(legacyRecord.githubValidation.status, 'unverified')
  assert.equal(legacyRecord.kind, 'container')
})

test('set/update pins resets a prior validation to unverified; recording a mismatched digest is refused', () => {
  let result = createContainer(initialContainersDocument())
  const id = result.containerId
  let doc = validate(result.document, id).document
  assert.equal(doc.containers[id].githubValidation.status, 'valid')
  doc = applyContainerChange(doc, { action: 'set_github_pins', containerId: id, github: [PIN_A, PIN_B] }, ctx()).document
  assert.equal(doc.containers[id].githubValidation.status, 'unverified')
  assert.equal(doc.containers[id].github.length, 2)
  const stale = validationFor([PIN_A])
  assert.throws(() => applyContainerChange(doc, { action: 'record_github_validation', containerId: id, validation: stale }, ctx()), /does not match the current pin list/)
  doc = applyContainerChange(doc, { action: 'update', containerId: id, github: [PIN_A] }, ctx()).document
  assert.equal(doc.containers[id].githubValidation.status, 'unverified')
  assert.equal(doc.containers[id].github.length, 1)
})

test('the gate blocks unverified, missing, invalid, stale and unparented containers; diagnostics and the verify tool stay open', () => {
  const base = createContainer(initialContainersDocument())
  const id = base.containerId
  let doc = base.document
  let call = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_UNVERIFIED)
  assert.match(call.unlock, /container_verify_pins/)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'container_status', principal: admin }).allowed, true)
  assert.equal(evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'container_verify_pins', principal: admin }).allowed, true)

  // No pins at all -> MISSING, even if validation says valid.
  const noPins = createContainer(initialContainersDocument(), { github: [] })
  call = evaluateContainerToolAccess({ doc: noPins.document, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_MISSING)

  // Valid container -> normal policy applies (bound watchdog allowed, unbound MCP denied by MCP rule).
  doc = validate(doc, id).document
  call = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, true)
  const mcpDenied = evaluateContainerToolAccess({ doc, sessionId: 'sess-main', toolName: 'mcp__board__project_task_list', principal: admin })
  assert.equal(mcpDenied.allowed, false)
  assert.equal(mcpDenied.ruleId, CONTAINER_RULE_IDS.MCP_UNBOUND)

  // Pins change through the API -> validation resets to UNVERIFIED.
  const changed = applyContainerChange(doc, { action: 'update', containerId: id, github: [PIN_A, PIN_B] }, ctx()).document
  call = evaluateContainerToolAccess({ doc: changed, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_UNVERIFIED)

  // A stored validation whose digest no longer matches the pin list (tamper/old record) -> STALE.
  const staleRaw = JSON.parse(JSON.stringify(doc))
  staleRaw.containers[id].github = [staleRaw.containers[id].github[0], { ...staleRaw.containers[id].github[0], url: PIN_B, path: 'docs/guide.md' }]
  const staleDoc = validateContainersDocument(staleRaw)
  assert.equal(staleDoc.containers[id].githubValidation.status, 'stale')
  call = evaluateContainerToolAccess({ doc: staleDoc, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_STALE)

  // An explicit failed result -> INVALID.
  const failed = applyContainerChange(doc, {
    action: 'record_github_validation', containerId: id,
    validation: { ...validationFor([{ url: PIN_A, mustExist: true }]), status: 'invalid', results: [{ url: PIN_A, expected: 'exists', exists: false, status: 'missing', httpStatus: 404, checkedAt: NOW, error: null }] },
  }, ctx()).document
  call = evaluateContainerToolAccess({ doc: failed, sessionId: 'sess-main', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_INVALID)
})

test('Super Container and child Container: both must exist and be validated; parent relation is enforced', () => {
  let doc = initialContainersDocument()
  const superResult = applyContainerChange(doc, { action: 'create', name: 'AI OS Desktop', kind: 'super-container', github: [PIN_A] }, ctx())
  const superId = superResult.containerId
  doc = superResult.document
  assert.equal(doc.containers[superId].kind, 'super-container')
  assert.throws(() => applyContainerChange(doc, { action: 'create', name: 'Bad parent', kind: 'super-container', parentId: superId }, ctx()), /a super-container cannot have a parentId/)

  const childResult = applyContainerChange(doc, { action: 'create', name: 'App Container', parentId: superId, attachSessionId: 'sess-child', github: [PIN_B] }, ctx())
  const childId = childResult.containerId
  doc = childResult.document
  assert.equal(doc.containers[childId].parentId, superId)

  // Child validated but Super Container unvalidated -> blocked by the parent gate.
  doc = validate(doc, childId).document
  let call = evaluateContainerToolAccess({ doc, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.SUPER_CONTAINER_PINS_INVALID)

  // Both validated -> allowed.
  doc = validate(doc, superId).document
  call = evaluateContainerToolAccess({ doc, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, true)

  // A paused or closed Super Container suspends work in its child Containers.
  const pausedSuper = applyContainerChange(doc, { action: 'set_status', containerId: superId, status: 'paused' }, ctx()).document
  call = evaluateContainerToolAccess({ doc: pausedSuper, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.SUPER_CONTAINER_INACTIVE)
  const resumedSuper = applyContainerChange(pausedSuper, { action: 'set_status', containerId: superId, status: 'active' }, ctx()).document
  call = evaluateContainerToolAccess({ doc: resumedSuper, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, true)
  const closedSuper = applyContainerChange(doc, { action: 'set_status', containerId: superId, status: 'closed' }, ctx()).document
  call = evaluateContainerToolAccess({ doc: closedSuper, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.SUPER_CONTAINER_INACTIVE)
  // A Super Container with children cannot be deleted (that would orphan the child relation).
  assert.throws(() => applyContainerChange(closedSuper, { action: 'delete', containerId: superId }, ctx()), /cannot be deleted/)
  validateContainersDocument(closedSuper)

  // Parent missing after validation -> denied.
  const withoutParent = JSON.parse(JSON.stringify(doc))
  delete withoutParent.containers[superId]
  call = evaluateContainerToolAccess({ doc: withoutParent, sessionId: 'sess-child', toolName: 'read', principal: admin })
  assert.equal(call.allowed, false)
  assert.equal(call.ruleId, CONTAINER_RULE_IDS.SUPER_CONTAINER_MISSING)

  // Invalid parent relations are rejected by schema validation.
  assert.throws(() => validateContainersDocument({
    ...doc,
    containers: { ...doc.containers, [childId]: { ...doc.containers[childId], parentId: 'cnt_deadbeef' } },
  }), /parentId must reference a stored super-container/)
  assert.throws(() => applyContainerChange(doc, { action: 'update', containerId: superId, parentId: childId }, ctx()), /super-container cannot have a parentId/)
  assert.throws(() => applyContainerChange(doc, { action: 'create', name: 'Plain', parentId: childId }, ctx()), /parentId must reference a super-container/)
})

test('verifyGithubPins checks each pinned input over HEAD: exists, missing, expected-absent, and HTTP errors', async () => {
  const seen = []
  const statuses = new Map([
    [`https://raw.githubusercontent.com/example/repo/${COMMIT}/README.md`, 200],
    [`https://raw.githubusercontent.com/example/repo/${COMMIT}/docs/guide.md`, 404],
    [`https://raw.githubusercontent.com/example/repo/${COMMIT}/CHANGELOG.md`, 404],
    [`https://raw.githubusercontent.com/example/repo/${COMMIT}/broken.md`, 500],
  ])
  const fetcher = async (url, init) => { seen.push({ url, method: init.method }); return { status: statuses.get(url) || 404 } }
  const validation = await verifyGithubPins([
    PIN_A,
    { url: PIN_B, mustExist: true },
    { url: PIN_ABSENT, mustExist: false },
    { url: `https://github.com/example/repo/blob/${COMMIT}/broken.md`, mustExist: true },
  ], { fetcher, checkedBy: 'tester', now: NOW })
  assert.equal(seen.length, 4)
  assert.ok(seen.every(row => row.method === 'HEAD'))
  assert.equal(validation.status, 'invalid')
  assert.equal(validation.checkedBy, 'tester')
  assert.equal(validation.results[0].status, 'exists')
  assert.equal(validation.results[1].status, 'missing')
  assert.equal(validation.results[2].status, 'missing', 'mustExist:false passes when absent')
  assert.equal(validation.results[3].status, 'error')
  assert.equal(validation.results[3].httpStatus, 500)
  assert.equal(validation.pinsDigest, computeGithubPinsDigest([PIN_A, { url: PIN_B, mustExist: true }, { url: PIN_ABSENT, mustExist: false }, { url: `https://github.com/example/repo/blob/${COMMIT}/broken.md`, mustExist: true }]))

  const allPass = await verifyGithubPins([PIN_A, { url: PIN_ABSENT, mustExist: false }], { fetcher, now: NOW })
  assert.equal(allPass.status, 'valid')
  assert.equal(allPass.results[1].status, 'missing')

  const network = await verifyGithubPins([PIN_A], { fetcher: async () => { throw new Error('offline') }, now: NOW })
  assert.equal(network.status, 'invalid')
  assert.equal(network.results[0].status, 'error')
  assert.match(network.results[0].error, /offline/)
})

test('a validated pin result can be recorded and replayed through the store; a hand-written valid status without results is rejected', async () => {
  let result = createContainer(initialContainersDocument())
  const id = result.containerId
  const fetcher = async (url) => ({ status: url.endsWith('/README.md') ? 200 : 404 })
  const validation = await verifyGithubPins(result.container.github, { fetcher, now: NOW, checkedBy: admin.id })
  assert.equal(validation.status, 'valid')
  result = applyContainerChange(result.document, { action: 'record_github_validation', containerId: id, validation }, ctx())
  assert.equal(result.container.githubValidation.status, 'valid')
  assert.equal(evaluateContainerToolAccess({ doc: result.document, sessionId: 'sess-main', toolName: 'read', principal: admin }).allowed, true)

  // A forged validation that claims valid without matching results is normalized to invalid.
  const forged = { status: 'valid', checkedAt: NOW, checkedBy: admin.id, pinsDigest: computeGithubPinsDigest(result.container.github), results: [] }
  const afterForged = applyContainerChange(result.document, { action: 'record_github_validation', containerId: id, validation: forged }, ctx())
  assert.equal(afterForged.container.githubValidation.status, 'invalid')
  assert.equal(evaluateContainerToolAccess({ doc: afterForged.document, sessionId: 'sess-main', toolName: 'read', principal: admin }).allowed, false)
})
