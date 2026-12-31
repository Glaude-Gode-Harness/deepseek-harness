import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  CONTAINER_RULE_IDS, DEFAULT_CONTAINER_ARTIFACT_PATH, applyContainerChange, canAccessContainer, canManageContainer,
  evaluateRepoForkGate, initialContainersDocument, validateContainersDocument,
} from '../lib/containers.js'
import {
  applyContainerDeployment, buildDeploymentArtifact, inspectSharedDshData, loadDeploymentManifest, planContainerDeployment,
  verifyDeploymentArtifact,
} from '../lib/container-deployment.js'
import { GOOD_GITHUB_PINS, recordValidGithubValidation } from './helpers/container-pins.mjs'

const NOW = '2026-12-31T14:00:00.000Z'
const ARTIFACT = DEFAULT_CONTAINER_ARTIFACT_PATH
const SHARED = ['cloudflare', 'identity', 'microsoft_learn', 'watchdog', 'board']
const admin = { id: 'usr_admin0001', role: 'admin', groupRoles: [], groupIds: [] }
const user = { id: 'usr_user0001', role: 'user', groupRoles: [], groupIds: [] }
let counter = 0
const createId = () => 'cnt_' + (++counter).toString(16).padStart(8, '0')
const ctx = (actor = admin) => ({ actor, now: NOW, createId })

function buildFixture() {
  let doc = initialContainersDocument()
  const superCreated = applyContainerChange(doc, {
    action: 'create', name: 'DSH Bundle for AI OS Desktop', kind: 'super-container', key: 'product:ai-os-desktop',
    github: GOOD_GITHUB_PINS, connections: SHARED, artifacts: [{ path: ARTIFACT, label: 'DSH Bundle container artifact' }],
  }, ctx())
  doc = recordValidGithubValidation(superCreated.document, superCreated.containerId, ctx()).document
  const childCreated = applyContainerChange(doc, {
    action: 'create', name: 'deepseek-harness (fork repository)', kind: 'container',
    parentId: superCreated.containerId, key: 'repo:deepseek-harness',
    repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'master', provider: 'Git' },
    github: GOOD_GITHUB_PINS, connections: SHARED, artifacts: [{ path: ARTIFACT, label: 'DSH Bundle container artifact' }],
  }, ctx())
  doc = recordValidGithubValidation(childCreated.document, childCreated.containerId, ctx()).document
  return { doc, superId: superCreated.containerId, childId: childCreated.containerId }
}

const forkInput = (extra = {}) => Object.assign({
  principal: admin,
  repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios', provider: 'Git' },
}, extra)

test('repo fork gate allows only a validated child Container under the validated product Super Container', () => {
  const { doc, superId, childId } = buildFixture()
  const verdict = evaluateRepoForkGate(doc, forkInput())
  assert.equal(verdict.allowed, true, JSON.stringify(verdict))
  assert.equal(verdict.containerId, childId)
  assert.equal(verdict.superContainerId, superId)
  assert.equal(verdict.artifactPath, ARTIFACT)
  assert.deepEqual(verdict.sharedConnections, SHARED)
})

test('repo fork gate refuses an unregistered forked repository and a non-manager', () => {
  const { doc } = buildFixture()
  const missing = evaluateRepoForkGate(doc, forkInput({ repo: { remote: 'https://github.com/example/unknown-fork.git', branch: 'main' } }))
  assert.equal(missing.allowed, false)
  assert.equal(missing.ruleId, CONTAINER_RULE_IDS.REPO_FORK_UNREGISTERED)
  assert.match(missing.unlock, /Create a child Container/)

  const noPermission = evaluateRepoForkGate(doc, forkInput({ principal: user }))
  assert.equal(noPermission.allowed, false)
  assert.equal(noPermission.ruleId, CONTAINER_RULE_IDS.ACCESS_DENIED)
})

test('repo fork gate requires unverified pins, shared DSH connections, artifact reference and active Super Container', () => {
  let { doc, childId, superId } = buildFixture()
  const noConnections = applyContainerChange(doc, { action: 'update', containerId: childId, connections: ['board'] }, ctx()).document
  const unbound = evaluateRepoForkGate(noConnections, forkInput())
  assert.equal(unbound.allowed, false)
  assert.equal(unbound.ruleId, CONTAINER_RULE_IDS.REPO_FORK_DSH_DATA_UNBOUND)
  assert.deepEqual(unbound.missingConnections.sort(), ['cloudflare', 'identity', 'microsoft_learn', 'watchdog'])

  const noArtifact = applyContainerChange(doc, { action: 'update', containerId: childId, resources: { artifacts: [] } }, ctx()).document
  const missingArtifact = evaluateRepoForkGate(noArtifact, forkInput())
  assert.equal(missingArtifact.allowed, false)
  assert.equal(missingArtifact.ruleId, CONTAINER_RULE_IDS.REPO_FORK_ARTIFACT_MISSING)

  const unverified = applyContainerChange(doc, { action: 'set_github_pins', containerId: childId, github: [...GOOD_GITHUB_PINS, 'https://github.com/example/repo/blob/' + 'b'.repeat(40) + '/LICENSE'] }, ctx()).document
  const noPins = evaluateRepoForkGate(unverified, forkInput())
  assert.equal(noPins.allowed, false)
  assert.equal(noPins.ruleId, CONTAINER_RULE_IDS.GITHUB_PINS_UNVERIFIED)

  const pausedSuper = applyContainerChange(doc, { action: 'set_status', containerId: superId, status: 'paused' }, ctx()).document
  const inactive = evaluateRepoForkGate(pausedSuper, forkInput())
  assert.equal(inactive.allowed, false)
  assert.equal(inactive.ruleId, CONTAINER_RULE_IDS.SUPER_CONTAINER_INACTIVE)
})

test('fork_repo action records an allowed fork target and refuses an unregistered one', () => {
  const { doc, childId } = buildFixture()
  const admitted = applyContainerChange(doc, {
    action: 'fork_repo', repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/aios-fork', provider: 'Git' },
  }, ctx())
  assert.equal(admitted.fork.allowed, true)
  assert.equal(admitted.fork.containerId, childId)
  assert.equal(admitted.container.resources.repo.branch, 'feature/aios-fork')
  assert.equal(admitted.document.revision, doc.revision + 1)
  assert.throws(
    () => applyContainerChange(doc, { action: 'fork_repo', repo: { remote: 'https://github.com/example/not-registered.git', branch: 'main' } }, ctx()),
    (error) => error.ruleId === CONTAINER_RULE_IDS.REPO_FORK_UNREGISTERED && /Unlock/.test(error.message),
  )
})

test('fork gate ignores caller overrides and refuses a fork with no repository target', () => {
  const { doc, childId } = buildFixture()
  const reduced = applyContainerChange(doc, { action: 'update', containerId: childId, connections: ['board'] }, ctx()).document
  const override = evaluateRepoForkGate(reduced, forkInput({ requiredConnections: [], artifactPath: 'any/path.json' }))
  assert.equal(override.allowed, false)
  assert.equal(override.ruleId, CONTAINER_RULE_IDS.REPO_FORK_DSH_DATA_UNBOUND)
  assert.throws(
    () => applyContainerChange(reduced, {
      action: 'fork_repo', containerId: childId,
      repo: { root: '/fixtures/deepseek-harness', remote: 'https://github.com/Glaude-Gode-Harness/deepseek-harness.git', branch: 'feature/evil', provider: 'Git' },
      requiredConnections: [], artifactPath: 'any/path.json',
    }, ctx()),
    (error) => error.ruleId === CONTAINER_RULE_IDS.REPO_FORK_DSH_DATA_UNBOUND,
  )
  const noTarget = evaluateRepoForkGate(doc, { principal: admin, containerId: childId })
  assert.equal(noTarget.allowed, false)
  assert.equal(noTarget.ruleId, CONTAINER_RULE_IDS.REPO_FORK_DENIED)
  assert.throws(
    () => applyContainerChange(doc, { action: 'fork_repo', containerId: childId }, ctx()),
    (error) => error.ruleId === CONTAINER_RULE_IDS.REPO_FORK_DENIED,
  )
})

function manifestFixture(artifactPath = ARTIFACT) {
  return {
    schema: 'aios.container-deployment/1', id: 'dsh-bundle-aios-desktop',
    product: { name: 'DSH Bundle for AI OS Desktop', key: 'product:test', existingId: 'cnt_super0001' },
    artifactPath,
    sharedDshData: { connections: SHARED, overlayProfile: 'desktop', bundleProfile: 'aios-base' },
    superContainer: { pinsFile: 'pins/dsh.json' },
    repositoryContainers: [
      {
        id: 'repo-a', existingId: 'cnt_child0001', name: 'repo-a (repository)', key: 'workspace:a',
        repo: { root: '$WORKSPACE', remote: '', branch: 'feature/test', provider: 'Git' }, pinsFile: 'pins/flowgate.json',
      },
      {
        id: 'repo-b', name: 'repo-b (fork repository)', key: 'repo:b',
        repo: { root: '$AIOS_DSH_FORK_ROOT', remote: 'https://github.com/example/repo-b.git', branch: 'master', provider: 'Git' }, pinsFile: 'pins/dsh.json',
      },
    ],
    sources: ['docs/decision.md'],
  }
}

test('deployment manifest rejects an artifact path outside docs/containers', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-manifest-'))
  try {
    for (const bad of ['../escape.json', 'C:/tmp/escape.json', 'docs/containers/../escape.json', '/tmp/escape.json', 'docs/containers\\escape.json', 'docs/elsewhere/artifact.json']) {
      const file = path.join(root, 'manifest.json')
      fs.writeFileSync(file, JSON.stringify(Object.assign(manifestFixture(bad), { schema: 'aios.container-deployment/1', product: { name: 'Test' } })))
      assert.throws(() => loadDeploymentManifest(file), /artifactPath must be a relative JSON path directly under docs\/containers/, bad)
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('deployment reconciles the product Super Container and repository child Containers from the manifest', () => {
  const manifest = manifestFixture()
  const repoRoot = '/fixtures/workspace'
  const forkRoot = '/fixtures/fork'
  const env = { WORKSPACE: repoRoot, AIOS_DSH_FORK_ROOT: forkRoot }
  const pins = { 'pins/dsh.json': GOOD_GITHUB_PINS, 'pins/flowgate.json': GOOD_GITHUB_PINS }
  const pinsFor = (file) => pins[file]
  const first = applyContainerDeployment({
    doc: initialContainersDocument(), manifest, repoRoot, env, pinsFor, now: NOW, createId,
  })
  const firstDoc = validateContainersDocument(first.document)
  assert.equal(Object.keys(firstDoc.containers).length, 3)
  const superRecord = firstDoc.containers[first.superContainerId]
  assert.equal(superRecord.kind, 'super-container')
  assert.equal(superRecord.name, 'DSH Bundle for AI OS Desktop')
  assert.deepEqual(superRecord.resources.connections, SHARED)
  assert.deepEqual(superRecord.resources.artifacts.map((entry) => entry.path), [ARTIFACT])
  const children = Object.values(firstDoc.containers).filter((record) => record.kind === 'container')
  assert.equal(children.length, 2)
  for (const child of children) {
    assert.equal(child.parentId, first.superContainerId)
    assert.deepEqual(child.resources.connections, SHARED)
    assert.equal(child.resources.artifacts[0].path, ARTIFACT)
    assert.deepEqual(child.github.map((pin) => pin.url), GOOD_GITHUB_PINS.map((pin) => pin.url))
  }
  const forkChild = children.find((record) => record.key === 'repo:b')
  assert.equal(forkChild.resources.repo.root, forkRoot)
  assert.equal(forkChild.resources.repo.remote, 'https://github.com/example/repo-b.git')

  const second = applyContainerDeployment({
    doc: firstDoc, manifest, repoRoot, env, pinsFor, now: NOW, createId,
  })
  assert.equal(Object.keys(second.document.containers).length, 3, 'second deployment is idempotent')
  assert.ok(second.actions.every((action) => action.action === 'noop'), JSON.stringify(second.actions))
  const plan = planContainerDeployment({ doc: firstDoc, manifest, repoRoot, env, now: NOW })
  assert.ok(plan.actions.every((action) => ['update', 'noop'].includes(action.action)))
  assert.ok(plan.actions.some((action) => action.changes && action.changes.includes('githubPins')), 'unverified pins are reported in the plan')
})

test('deployment artifact records pins, shared DSH data and membership and verifies its digest', () => {
  const manifest = manifestFixture()
  const env = { WORKSPACE: '/fixtures/workspace', AIOS_DSH_FORK_ROOT: '/fixtures/fork' }
  const pins = { 'pins/dsh.json': GOOD_GITHUB_PINS, 'pins/flowgate.json': GOOD_GITHUB_PINS }
  const applied = applyContainerDeployment({
    doc: initialContainersDocument(), manifest, repoRoot: env.WORKSPACE, env, pinsFor: (file) => pins[file], now: NOW, createId,
  })
  let doc = applied.document
  for (const id of Object.keys(doc.containers)) doc = recordValidGithubValidation(doc, id, ctx()).document
  const dshHome = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-dsh-data-'))
  try {
    fs.mkdirSync(path.join(dshHome, 'storages'), { recursive: true })
    fs.writeFileSync(path.join(dshHome, 'storages', 'workspace.json'), JSON.stringify({ global: { workspaceIds: ['w1'] }, tables: { workspaces: { w1: {} } } }))
    fs.writeFileSync(path.join(dshHome, 'storages', 'aios_profiles.json'), JSON.stringify({ global: { revision: 13, accounts: [{ id: 'a1', apiKey: 'SHOULD_NOT_LEAK' }], activeAccountId: 'a1' } }))
    const dshData = inspectSharedDshData({ dshHome })
    const artifact = buildDeploymentArtifact({ doc, manifest, env, dshData, generatedAt: NOW })
    assert.equal(artifact.schema, 'aios.container-deployment-artifact/1')
    assert.equal(artifact.product.name, 'DSH Bundle for AI OS Desktop')
    assert.equal(artifact.repositoryContainers.length, 2)
    assert.deepEqual(artifact.superContainer.members.sort(), artifact.repositoryContainers.map((entry) => entry.id).sort())
    assert.equal(artifact.repositoryContainers[0].repo.root, '$WORKSPACE')
    assert.equal(artifact.repositoryContainers[1].repo.root, '$AIOS_DSH_FORK_ROOT')
    assert.equal(artifact.repositoryContainers[1].githubPins.count, 1)
    assert.equal(artifact.repositoryContainers[1].githubPins.validation.status, 'valid')
    assert.equal(artifact.sharedDshData.observed.sources.workspace.workspaceCount, 1)
    assert.equal(artifact.sharedDshData.observed.sources.profiles, undefined)
    assert.equal(JSON.stringify(artifact).includes('SHOULD_NOT_LEAK'), false)
    assert.equal(JSON.stringify(artifact).includes('"sha256"'), false, 'shared DSH summary records no raw-store hashes')
    assert.ok(Array.isArray(artifact.sharedDshData.observed.notRead) && artifact.sharedDshData.observed.notRead.includes('aios_profiles.json'))
    assert.equal(artifact.desktopDsh.artifactLedger, '$DSH_HOME/aios/container-artifacts.jsonl')
    assert.equal(artifact.forkGate.schema, 'aios.repo-fork-gate/1')
    assert.equal(verifyDeploymentArtifact(artifact).ok, true)
    const tampered = JSON.parse(JSON.stringify(artifact))
    tampered.superContainer.name = 'Tampered'
    assert.equal(verifyDeploymentArtifact(tampered).ok, false)
    assert.equal(JSON.stringify(artifact).includes('C:\\\\'), false, 'artifact contains no drive-letter host path')
    assert.deepEqual(artifact.managerContainers, [], 'a manifest without managerContainers stays repository-only')
    assert.deepEqual(artifact.superContainer.managerMembers, [])
    assert.deepEqual(artifact.superContainer.members.slice().sort(), artifact.repositoryContainers.map((entry) => entry.id).sort())
  } finally { fs.rmSync(dshHome, { recursive: true, force: true }) }
})

const MANAGER_ARTIFACT = 'docs/containers/PROJECT_MANAGER_CONTAINER.md'
const MANAGER_POLICY = {
  allowedTools: ['pm_*', 'flow_*', 'mcp__watchdog__*', 'read', 'glob', 'grep', 'todo_write'],
  deniedTools: ['mcp__board__*'],
}
const MANAGER_GRANTS = [
  { role: 'owner', level: 'manage' },
  { role: 'admin', level: 'manage' },
  { role: 'user', level: 'use' },
]

function managerManifestFixture(managerOverrides = {}) {
  const manifest = manifestFixture()
  manifest.managerContainers = [Object.assign({
    id: 'project-manager',
    name: 'Project Manager',
    key: 'role:project-manager',
    pinsFile: 'pins/flowgate.json',
    connections: ['watchdog'],
    policy: MANAGER_POLICY,
    grants: MANAGER_GRANTS,
    repo: null,
    docs: null,
    artifacts: [{ path: MANAGER_ARTIFACT, label: 'Project Manager Container record' }],
  }, managerOverrides)]
  return manifest
}

function managerPins() {
  return { 'pins/dsh.json': GOOD_GITHUB_PINS, 'pins/flowgate.json': GOOD_GITHUB_PINS }
}

test('Project Manager role Container is created with FlowGate pins, watchdog-only connection, allowlist policy and role grants', () => {
  const manifest = managerManifestFixture()
  const repoRoot = '/fixtures/workspace'
  const env = { WORKSPACE: repoRoot, AIOS_DSH_FORK_ROOT: '/fixtures/fork' }
  const pins = managerPins()
  const pinsFor = (file) => pins[file]
  const first = applyContainerDeployment({
    doc: initialContainersDocument(), manifest, repoRoot, env, pinsFor, now: NOW, createId,
  })
  const doc = validateContainersDocument(first.document)
  assert.equal(Object.keys(doc.containers).length, 4)
  const manager = Object.values(doc.containers).find((record) => record.key === 'role:project-manager')
  assert.ok(manager, 'manager Container was created')
  assert.equal(manager.name, 'Project Manager')
  assert.equal(manager.kind, 'container')
  assert.equal(manager.parentId, first.superContainerId)
  assert.equal(manager.status, 'active')
  assert.equal(manager.owner, 'local-owner', 'the deployment default actor owns the created record')
  assert.equal(manager.resources.repo, null)
  assert.equal(manager.resources.docs, null)
  assert.deepEqual(manager.resources.connections, ['watchdog'])
  assert.equal(manager.resources.connections.includes('board'), false, 'the stale remote board mirror is never bound')
  assert.equal(manager.resources.connections.includes('cloudflare'), false, 'no ambient cloudflare connection')
  assert.deepEqual(manager.resources.artifacts.map((entry) => entry.path), [ARTIFACT, MANAGER_ARTIFACT])
  assert.deepEqual(manager.github.map((pin) => pin.url), GOOD_GITHUB_PINS.map((pin) => pin.url))
  assert.deepEqual(manager.policy, MANAGER_POLICY)
  assert.deepEqual(manager.access.grants, MANAGER_GRANTS)
  assert.deepEqual(manager.attachments.sessions, [], 'no session is attached automatically')
  assert.deepEqual(manager.attachments.apps, [])
  const created = first.actions.find((action) => action.target === 'manager-container')
  assert.equal(created.action, 'create')
  assert.equal(created.pins, 1)
  assert.equal(created.key, 'role:project-manager')
  assert.deepEqual(created.connections, ['watchdog'])

  // Grant semantics from lib/containers.js: admin manages, owner grant=manage, user grant=use,
  // other roles are not granted access; grants do not attach sessions.
  assert.equal(canManageContainer(manager, admin), true)
  const owner = { id: 'usr_owner0001', role: 'owner', groupRoles: [], groupIds: [] }
  assert.equal(canAccessContainer(manager, owner), true)
  assert.equal(canManageContainer(manager, owner), true)
  assert.equal(canAccessContainer(manager, user), true)
  assert.equal(canManageContainer(manager, user), false)
  const outsider = { id: 'usr_outsider01', role: 'customer', groupRoles: [], groupIds: [] }
  assert.equal(canAccessContainer(manager, outsider), false)
  assert.deepEqual(manager.attachments.sessions, [])

  // Second deployment is a noop for every Container, including the manager record.
  const second = applyContainerDeployment({ doc, manifest, repoRoot, env, pinsFor, now: NOW, createId })
  assert.equal(Object.keys(second.document.containers).length, 4)
  assert.ok(second.actions.every((action) => action.action === 'noop'), JSON.stringify(second.actions))
  assert.equal(second.document.revision, doc.revision)
  assert.equal(second.document.containers[manager.id].revision, manager.revision)

  // Once pins are validated the read-only plan is a pure noop as well.
  const validated = recordValidGithubValidation(doc, manager.id, ctx()).document
  const plan = planContainerDeployment({ doc: validated, manifest, repoRoot, env, now: NOW })
  const managerPlan = plan.actions.find((action) => action.target === 'manager-container')
  assert.equal(managerPlan.action, 'noop', JSON.stringify(managerPlan))
  assert.equal(plan.actions.length, 4)
})

test('Project Manager Container update reconciles name, policy, connections, pins, grants and artifacts idempotently', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-manager-plan-'))
  try {
    fs.mkdirSync(path.join(root, 'pins'), { recursive: true })
    fs.writeFileSync(path.join(root, 'pins', 'dsh.json'), JSON.stringify({ github: GOOD_GITHUB_PINS }))
    fs.writeFileSync(path.join(root, 'pins', 'flowgate.json'), JSON.stringify({ github: GOOD_GITHUB_PINS }))
    const manifest = managerManifestFixture()
    const env = { WORKSPACE: root, AIOS_DSH_FORK_ROOT: '/fixtures/fork' }
    const pins = managerPins()
    const pinsFor = (file) => pins[file]
    const first = applyContainerDeployment({ doc: initialContainersDocument(), manifest, repoRoot: root, env, pinsFor, now: NOW, createId })
    const managerId = Object.values(first.document.containers).find((record) => record.key === 'role:project-manager').id
    let doc = recordValidGithubValidation(first.document, managerId, ctx()).document

    // Drift the record: widened connections + policy, changed pins, dropped grants, renamed.
    doc = applyContainerChange(doc, {
      action: 'update', containerId: managerId,
      connections: ['watchdog', 'board'], policy: { allowedTools: null, deniedTools: [] },
    }, ctx()).document
    doc = applyContainerChange(doc, {
      action: 'set_github_pins', containerId: managerId,
      github: [...GOOD_GITHUB_PINS, 'https://github.com/example/repo/blob/' + 'b'.repeat(40) + '/LICENSE'],
    }, ctx()).document
    const driftedRaw = JSON.parse(JSON.stringify(doc))
    driftedRaw.containers[managerId].access.grants = []
    driftedRaw.containers[managerId].name = 'Drifted Manager'
    driftedRaw.containers[managerId].revision += 1
    const drifted = validateContainersDocument(driftedRaw)

    const plan = planContainerDeployment({ doc: drifted, manifest, repoRoot: root, env, now: NOW })
    const managerPlan = plan.actions.find((action) => action.target === 'manager-container')
    assert.equal(managerPlan.action, 'update')
    for (const key of ['name', 'connections', 'policy', 'grants', 'pins', 'githubPins']) {
      assert.ok(managerPlan.changes.includes(key), `plan reports ${key}: ${JSON.stringify(managerPlan.changes)}`)
    }

    const applied = applyContainerDeployment({ doc: drifted, manifest, repoRoot: root, env, pinsFor, now: NOW, createId })
    const record = applied.document.containers[managerId]
    assert.equal(record.name, 'Project Manager')
    assert.deepEqual(record.resources.connections, ['watchdog'])
    assert.deepEqual(record.policy, MANAGER_POLICY)
    assert.deepEqual(record.access.grants, MANAGER_GRANTS)
    assert.deepEqual(record.github.map((pin) => pin.url), GOOD_GITHUB_PINS.map((pin) => pin.url))
    assert.equal(record.githubValidation.status, 'unverified', 'a pin change resets validation for re-verification')
    const updateLog = applied.actions.find((action) => action.target === 'manager-container')
    assert.equal(updateLog.action, 'update')
    // apply logs the change groups it passes to applyContainerChange (connections/artifacts sit under resources; pins under github)
    for (const key of ['name', 'resources', 'policy', 'grants', 'github']) {
      assert.ok(updateLog.changes.includes(key), `apply log includes ${key}: ${JSON.stringify(updateLog.changes)}`)
    }

    // Re-validate pins, then re-apply: noop with no revision churn.
    const validated = recordValidGithubValidation(applied.document, managerId, ctx()).document
    const again = applyContainerDeployment({ doc: validated, manifest, repoRoot: root, env, pinsFor, now: NOW, createId })
    assert.equal(again.actions.find((action) => action.target === 'manager-container').action, 'noop')
    assert.equal(again.document.containers[managerId].revision, validated.containers[managerId].revision)
    assert.equal(again.document.containers[managerId].name, 'Project Manager')

    // A manifest that declares an additional artifact appends it without disturbing existing ones.
    const wider = managerManifestFixture({
      artifacts: [
        { path: MANAGER_ARTIFACT, label: 'Project Manager Container record' },
        { path: 'docs/containers/PM_RUNBOOK.md', label: 'Project Manager runbook' },
      ],
    })
    const added = applyContainerDeployment({ doc: validated, manifest: wider, repoRoot: root, env, pinsFor, now: NOW, createId })
    assert.deepEqual(added.document.containers[managerId].resources.artifacts.map((entry) => entry.path), [ARTIFACT, MANAGER_ARTIFACT, 'docs/containers/PM_RUNBOOK.md'])
    const addedTwice = applyContainerDeployment({ doc: added.document, manifest: wider, repoRoot: root, env, pinsFor, now: NOW, createId })
    assert.equal(addedTwice.actions.find((action) => action.target === 'manager-container').action, 'noop')
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('deployment manifest validates managerContainers policy patterns, grants and artifact paths', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-manager-manifest-'))
  try {
    const file = path.join(root, 'manifest.json')
    const write = (manifest) => fs.writeFileSync(file, JSON.stringify(manifest))
    write(Object.assign(manifestFixture(), { managerContainers: 'project-manager' }))
    assert.throws(() => loadDeploymentManifest(file), /managerContainers must be an array/)
    write(managerManifestFixture({ policy: { allowedTools: ['pm_*', 'not a pattern'], deniedTools: [] } }))
    assert.throws(() => loadDeploymentManifest(file), /policy\.allowedTools contains an invalid tool pattern/)
    write(managerManifestFixture({ policy: { allowedTools: ['pm_*'], deniedTools: ['mcp__board__*('] } }))
    assert.throws(() => loadDeploymentManifest(file), /policy\.deniedTools contains an invalid tool pattern/)
    write(managerManifestFixture({ grants: [{ role: 'user', level: 'superuser' }] }))
    assert.throws(() => loadDeploymentManifest(file), /grants level must be manage or use/)
    write(managerManifestFixture({ grants: [{ level: 'use' }] }))
    assert.throws(() => loadDeploymentManifest(file), /grants entries need a role, principalId or groupId/)
    write(managerManifestFixture({ artifacts: [{ path: 'docs/containers/../escape.md' }] }))
    assert.throws(() => loadDeploymentManifest(file), /artifacts must be relative paths directly under docs\/containers/)
    write(managerManifestFixture({ artifacts: ['C:/tmp/escape.md'] }))
    assert.throws(() => loadDeploymentManifest(file), /artifacts must be relative paths directly under docs\/containers/)
    write(managerManifestFixture({ connections: ['watchdog', 'bad name'] }))
    assert.throws(() => loadDeploymentManifest(file), /connections must be an array of MCP server names/)
    write(managerManifestFixture())
    assert.equal(loadDeploymentManifest(file).managerContainers.length, 1)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('deployment artifact records the Project Manager Container, membership, policy and grants and verifies its digest', () => {
  const manifest = managerManifestFixture()
  const env = { WORKSPACE: '/fixtures/workspace', AIOS_DSH_FORK_ROOT: '/fixtures/fork' }
  const pins = managerPins()
  const applied = applyContainerDeployment({
    doc: initialContainersDocument(), manifest, repoRoot: env.WORKSPACE, env, pinsFor: (file) => pins[file], now: NOW, createId,
  })
  let doc = applied.document
  for (const id of Object.keys(doc.containers)) doc = recordValidGithubValidation(doc, id, ctx()).document
  const artifact = buildDeploymentArtifact({ doc, manifest, env, generatedAt: NOW })
  assert.equal(artifact.managerContainers.length, 1)
  const manager = artifact.managerContainers[0]
  assert.equal(manager.role, 'project-manager')
  assert.equal(manager.name, 'Project Manager')
  assert.equal(manager.kind, 'container')
  assert.equal(manager.key, 'role:project-manager')
  assert.equal(manager.parentId, artifact.product.superContainerId)
  assert.equal(manager.repo, null)
  assert.equal(manager.docs, null)
  assert.deepEqual(manager.connections, ['watchdog'])
  assert.equal(manager.connections.includes('board'), false)
  assert.deepEqual(manager.artifacts.map((entry) => entry.path), [ARTIFACT, MANAGER_ARTIFACT])
  assert.deepEqual(manager.policy, MANAGER_POLICY)
  assert.deepEqual(manager.access.grants, MANAGER_GRANTS)
  assert.equal(manager.githubPins.count, 1)
  assert.equal(manager.githubPins.validation.status, 'valid')
  assert.equal(artifact.superContainer.members.length, 3)
  assert.ok(artifact.superContainer.members.includes(manager.id))
  assert.deepEqual(artifact.superContainer.repositoryMembers.slice().sort(), artifact.repositoryContainers.map((entry) => entry.id).sort())
  assert.deepEqual(artifact.superContainer.managerMembers, [manager.id])
  assert.equal(verifyDeploymentArtifact(artifact).ok, true)
  const tampered = JSON.parse(JSON.stringify(artifact))
  tampered.managerContainers[0].policy.deniedTools = []
  assert.equal(verifyDeploymentArtifact(tampered).ok, false)
  const retargeted = JSON.parse(JSON.stringify(artifact))
  retargeted.managerContainers[0].connections.push('board')
  assert.equal(verifyDeploymentArtifact(retargeted).ok, false)
  assert.equal(JSON.stringify(artifact).includes('C:\\\\'), false, 'artifact contains no drive-letter host path')
})
