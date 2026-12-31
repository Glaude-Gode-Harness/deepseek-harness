/**
 * Regression tests for scripts/review-ledger.mjs.
 *
 * Each test builds a disposable git fixture under os.tmpdir() and runs the real
 * gate script against it. The real repository is never modified.
 * Dependency-free (node:test + git on PATH).
 *
 * Run: node --test test/review-ledger.test.mjs
 */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { isEvidenceOnly, isGovernanceArtifact, isOwnerApprovedGovernanceArtifact } from '../scripts/review-ledger.mjs'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPT = path.join(REPO_ROOT, 'scripts', 'review-ledger.mjs')
const MANIFEST = 'plans/fixture.manifest.json'
const createdRoots = []

after(() => {
  for (const root of createdRoots) fs.rmSync(root, { recursive: true, force: true })
})

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex')
const NOW = '2026-12-30T09:00:00.000Z'

function git(cwd, args, { allowFail = false } = {}) {
  const result = spawnSync(
    'git',
    ['-c', 'core.fsmonitor=false', '-c', 'user.name=Review Ledger Fixture', '-c', 'user.email=fixture@example.invalid', ...args],
    { cwd, encoding: 'utf8', windowsHide: true },
  )
  if (!allowFail && result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`)
  return result
}

function write(repo, relativePath, content) {
  const absolute = path.join(repo, relativePath)
  fs.mkdirSync(path.dirname(absolute), { recursive: true })
  fs.writeFileSync(absolute, content, 'utf8')
}

function commit(repo, message) {
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', message])
  return git(repo, ['rev-parse', 'HEAD']).stdout.trim()
}

function runCheck(repo) {
  const result = spawnSync(process.execPath, [SCRIPT, 'check', '--root', repo, '--manifest', MANIFEST, '--json'], {
    encoding: 'utf8',
    windowsHide: true,
  })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { status: result.status, json, stdout: result.stdout, stderr: result.stderr }
}

function problemsOf(result) {
  return result.json?.problems || []
}

const passCheck = () => ({
  id: 'PLG-001',
  source: 'confirmed_plugin_mechanic',
  status: 'pass',
  severity: 'blocker',
  summary: 'fixture check passed',
  evidence: ['fixture evidence'],
  reviewer: 'fixture-reviewer',
})

const failCheck = () => ({
  id: 'PLG-003',
  source: 'confirmed_plugin_mechanic',
  status: 'fail',
  severity: 'blocker',
  summary: 'fixture blocker',
  evidence: ['fixture evidence'],
  reviewer: 'fixture-reviewer',
  fix: 'fixture fix',
})

function recordFor({ revision, base, decision, checks }) {
  return {
    schema_version: '1.0',
    review_type: 'completed_work',
    target: { revision, base, plan: 'plans/fixture.plan.md' },
    decision,
    reviewer: 'fixture-reviewer',
    checks,
  }
}

function ackEntry(relativePath, kind = 'review-evidence') {
  return {
    kind,
    path: relativePath,
    action: 'create',
    reason: 'Fixture evidence file acknowledged for the file-change audit.',
    acknowledgedIn: 'plans/fixture.manifest.json §9 and §17',
  }
}

function addAck(repo, relativePath, kind) {
  const ackPath = path.join(repo, '.review/evidence-acknowledgements.json')
  const ack = JSON.parse(fs.readFileSync(ackPath, 'utf8'))
  if (!ack.acknowledgements.some((entry) => entry.path === relativePath)) {
    ack.acknowledgements.push(ackEntry(relativePath, kind))
  }
  fs.writeFileSync(ackPath, `${JSON.stringify(ack, null, 2)}\n`, 'utf8')
}

function setupChain({ onlyFail = false, shortRecordHash = false, referenceSnapshots = undefined, openSourceRepos = undefined, beforePassFiles = null } = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'review-ledger-'))
  createdRoots.push(repo)
  git(repo, ['init', '-q', '-b', 'main'])
  write(repo, 'README.md', '# review-ledger fixture\n')
  const base = commit(repo, 'fixture base')

  const manifest = {
    planId: 'fixture-plan',
    design: {
      baseCommit: base,
      fileStructure: [
        { path: MANIFEST, action: 'create', responsibility: 'fixture manifest', requirements: ['EVIDENCE'] },
        { path: 'scripts/impl.mjs', action: 'create', responsibility: 'fixture implementation', requirements: ['REQ-001'] },
      ],
    },
  }
  if (referenceSnapshots !== undefined) manifest.design.referenceSnapshots = referenceSnapshots
  if (openSourceRepos !== undefined) manifest.openSourceRepos = openSourceRepos
  write(repo, MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
  write(repo, 'scripts/impl.mjs', 'export const version = 1\n')
  const failTarget = commit(repo, 'implementation with a blocker')

  const failPath = '.review/gate-result-fixture-completed-work-pre.json'
  write(
    repo,
    failPath,
    `${JSON.stringify(recordFor({ revision: shortRecordHash ? failTarget.slice(0, 7) : failTarget, base: shortRecordHash ? base.slice(0, 7) : base, decision: 'fail', checks: [passCheck(), failCheck()] }), null, 2)}\n`,
  )
  const failSha = sha256(fs.readFileSync(path.join(repo, failPath)))

  let passTarget = null
  let passPath = null
  let passSha = null
  if (!onlyFail) {
    write(repo, 'scripts/impl.mjs', 'export const version = 2\n')
    if (beforePassFiles) {
      for (const [relativePath, content] of Object.entries(beforePassFiles)) write(repo, relativePath, content)
    }
    passTarget = commit(repo, 'resolve the blocker')
    passPath = '.review/gate-result-fixture-completed.json'
    write(
      repo,
      passPath,
      `${JSON.stringify(recordFor({ revision: shortRecordHash ? passTarget.slice(0, 7) : passTarget, base: shortRecordHash ? base.slice(0, 7) : base, decision: 'pass', checks: [passCheck()] }), null, 2)}\n`,
    )
    passSha = sha256(fs.readFileSync(path.join(repo, passPath)))
  }

  const ledger = [
    {
      schema: 'aios.review-ledger/1',
      seq: 1,
      event: 'record',
      recordedAt: NOW,
      planId: 'fixture-plan',
      reviewType: 'completed_work',
      targetRevision: failTarget,
      baseRevision: base,
      decision: 'fail',
      counts: { checks: 2, pass: 1, fail: 1, needsPolicyLegalVerification: 0, blocking: 1 },
      blockingIds: ['PLG-003'],
      recordPath: failPath,
      recordSha256: failSha,
    },
  ]
  if (!onlyFail) {
    ledger.push({
      schema: 'aios.review-ledger/1',
      seq: 2,
      event: 'supersede',
      recordedAt: NOW,
      planId: 'fixture-plan',
      reviewType: 'completed_work',
      targetRevision: passTarget,
      baseRevision: base,
      decision: 'pass',
      counts: { checks: 1, pass: 1, fail: 0, needsPolicyLegalVerification: 0, blocking: 0 },
      blockingIds: [],
      supersedesSeq: 1,
      supersedesRevision: failTarget,
      resolvedBlocking: 1,
      recordPath: passPath,
      recordSha256: passSha,
    })
  }
  write(repo, '.review/review-ledger.jsonl', `${ledger.map((entry) => JSON.stringify(entry)).join('\n')}\n`)

  const acknowledged = [failPath, ...(passPath ? [passPath] : []), '.review/review-ledger.jsonl', '.review/evidence-acknowledgements.json']
  const ack = {
    schema: 'aios.evidence-acknowledgements/1',
    planId: 'fixture-plan',
    recordedAt: NOW,
    acknowledgements: acknowledged.map((relativePath) => ackEntry(relativePath)),
  }
  write(repo, '.review/evidence-acknowledgements.json', `${JSON.stringify(ack, null, 2)}\n`)

  const evidence = commit(repo, 'record review evidence')
  return { repo, base, failTarget, passTarget, evidence, failPath, passPath, failSha, passSha }
}

test('passes a reconciled fail-to-pass chain whose reviewed target is an ancestor with an evidence-only diff', () => {
  const fixture = setupChain()
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 0, JSON.stringify(result.json, null, 2))
  assert.equal(result.json.ok, true)
  assert.equal(result.json.ledgerEntries, 2)
  assert.ok(result.json.notes.some((note) => note.includes('evidence-only diff')))
  assert.ok(result.json.notes.some((note) => note.includes('file-change audit')))
})

test('accepts a review record whose target and base are unambiguous short hashes of the same commits as the ledger', () => {
  const fixture = setupChain({ shortRecordHash: true })
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 0, JSON.stringify(result.json, null, 2))
  assert.equal(result.json.ok, true)
  assert.equal(result.json.problems.length, 0)
})

test('rejects a review record whose target short hash names a different commit than the ledger', () => {
  const fixture = setupChain({ onlyFail: true })
  const recordPath = path.join(fixture.repo, fixture.failPath)
  const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'))
  record.target.revision = '0000000'
  write(fixture.repo, fixture.failPath, `${JSON.stringify(record, null, 2)}\n`)
  const updatedSha = sha256(fs.readFileSync(recordPath))
  const ledgerPath = path.join(fixture.repo, '.review/review-ledger.jsonl')
  const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8').trim())
  ledger.recordSha256 = updatedSha
  write(fixture.repo, '.review/review-ledger.jsonl', `${JSON.stringify(ledger)}\n`)
  commit(fixture.repo, 'forge the recorded target to a different commit')
  const result = runCheck(fixture.repo)
  assert.notEqual(result.status, 0)
  assert.ok(problemsOf(result).some((problem) => problem.includes('record target revision') && problem.includes('differs from ledger targetRevision')), JSON.stringify(result.json, null, 2))
})

test('fails STALE when a non-evidence file changes after the completed-work target', () => {
  const fixture = setupChain()
  write(fixture.repo, 'scripts/impl.mjs', 'export const version = 3\n')
  commit(fixture.repo, 'unreviewed implementation change')
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  assert.ok(problemsOf(result).some((problem) => problem.includes('STALE') && problem.includes('scripts/impl.mjs')), problemsOf(result).join('\n'))
})

test('fails when the latest completed-work review is a failing record', () => {
  const fixture = setupChain({ onlyFail: true })
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  assert.ok(problemsOf(result).some((problem) => problem.includes('latest completed_work review') && problem.includes('is fail')), problemsOf(result).join('\n'))
})

test('fails when the ledger is rewritten in the working tree (append-only prefix check)', () => {
  const fixture = setupChain()
  const ledgerPath = path.join(fixture.repo, '.review/review-ledger.jsonl')
  const lines = fs.readFileSync(ledgerPath, 'utf8').split('\n')
  lines[0] = `${lines[0]} `
  fs.writeFileSync(ledgerPath, lines.join('\n'), 'utf8')
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  assert.ok(problemsOf(result).some((problem) => problem.includes('append-only') && problem.includes('working')), problemsOf(result).join('\n'))
})

test('fails when a recorded review record is deleted from the worktree', () => {
  const fixture = setupChain()
  fs.rmSync(path.join(fixture.repo, fixture.failPath))
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  const problems = problemsOf(result).join('\n')
  assert.ok(problems.includes('review evidence deleted in working tree'), problems)
  assert.ok(problems.includes('recorded evidence') && problems.includes('is missing'), problems)
})

test('fails when a protected review record is deleted or rewritten in a commit after the ledger exists', () => {
  const fixture = setupChain()
  write(fixture.repo, '.review/gate-result-fixture-old.json', '{"fixture":"old"}\n')
  addAck(fixture.repo, '.review/gate-result-fixture-old.json')
  commit(fixture.repo, 'add immutable old review record')
  fs.writeFileSync(path.join(fixture.repo, '.review/gate-result-fixture-old.json'), '{"fixture":"rewritten"}\n', 'utf8')
  commit(fixture.repo, 'rewrite old review record')
  const modified = runCheck(fixture.repo)
  assert.equal(modified.status, 1)
  assert.ok(problemsOf(modified).some((problem) => problem.includes('review evidence rewritten in commit')), problemsOf(modified).join('\n'))

  git(fixture.repo, ['rm', '-q', '.review/gate-result-fixture-old.json'])
  git(fixture.repo, ['commit', '-q', '-m', 'delete old review record'])
  const deleted = runCheck(fixture.repo)
  assert.equal(deleted.status, 1)
  assert.ok(problemsOf(deleted).some((problem) => problem.includes('review evidence deleted in commit')), problemsOf(deleted).join('\n'))
})

test('fails the file-change audit for an undeclared code file and refuses to acknowledge code as evidence', () => {
  const fixture = setupChain()
  write(fixture.repo, 'scripts/orphan.mjs', 'export const orphan = true\n')
  commit(fixture.repo, 'add undeclared code file')
  const orphan = runCheck(fixture.repo)
  assert.equal(orphan.status, 1)
  assert.ok(problemsOf(orphan).some((problem) => problem.includes('ORPHAN') && problem.includes('scripts/orphan.mjs')), problemsOf(orphan).join('\n'))

  addAck(fixture.repo, 'scripts/orphan.mjs', 'fake-evidence')
  const disguised = runCheck(fixture.repo)
  assert.equal(disguised.status, 1)
  assert.ok(problemsOf(disguised).some((problem) => problem.includes('scripts/orphan.mjs') && problem.includes('not under an evidence root')), problemsOf(disguised).join('\n'))
})

test('accepts evidence under an evidence root and rejects an acknowledgement for a missing file', () => {
  const fixture = setupChain()
  write(fixture.repo, 'docs/audits/fixture-evidence.md', '# fixture evidence\n')
  addAck(fixture.repo, 'docs/audits/fixture-evidence.md', 'reconciliation-evidence')
  commit(fixture.repo, 'add acknowledged audit evidence')
  const accepted = runCheck(fixture.repo)
  assert.equal(accepted.status, 0, JSON.stringify(accepted.json, null, 2))

  addAck(fixture.repo, 'docs/audits/missing-evidence.md', 'reconciliation-evidence')
  const missing = runCheck(fixture.repo)
  assert.equal(missing.status, 1)
  assert.ok(problemsOf(missing).some((problem) => problem.includes('docs/audits/missing-evidence.md') && problem.includes('does not exist')), problemsOf(missing).join('\n'))
})

test('requires a recorded reason and content check for a head-moving reflog rewrite, and verifies recorded content', () => {
  const fixture = setupChain()
  const head1 = git(fixture.repo, ['rev-parse', 'HEAD']).stdout.trim()
  git(fixture.repo, ['commit', '-q', '--allow-empty', '-m', 'temporary head for reset fixture'])
  const head2 = git(fixture.repo, ['rev-parse', 'HEAD']).stdout.trim()
  git(fixture.repo, ['reset', '--hard', head1])

  const unrecorded = runCheck(fixture.repo)
  assert.equal(unrecorded.status, 1)
  assert.ok(problemsOf(unrecorded).some((problem) => problem.includes('HISTORY-REWRITE') && problem.includes('reset')), problemsOf(unrecorded).join('\n'))

  const historyPath = '.review/history-operations.jsonl'
  const operation = {
    schema: 'aios.history-operations/1',
    seq: 1,
    recordedAt: NOW,
    kind: 'head-reset',
    headChanged: true,
    beforeHead: head2,
    afterHead: head1,
    paths: ['.review/review-ledger.jsonl'],
    reason: 'Fixture reset: intentionally moved HEAD back to the evidence commit to exercise the recorded-reason and content-check control.',
    contentCheck: {
      paths: ['.review/review-ledger.jsonl'],
      result: 'pass: ledger and evidence files exist unchanged at the restored HEAD',
    },
  }
  write(fixture.repo, historyPath, `${JSON.stringify(operation)}\n`)
  addAck(fixture.repo, historyPath, 'history-operation-record')
  const recorded = runCheck(fixture.repo)
  assert.equal(recorded.status, 0, JSON.stringify(recorded.json, null, 2))

  operation.contentCheck.paths = ['.review/missing-after-reset.json']
  write(fixture.repo, historyPath, `${JSON.stringify(operation)}\n`)
  const missingContent = runCheck(fixture.repo)
  assert.equal(missingContent.status, 1)
  assert.ok(problemsOf(missingContent).some((problem) => problem.includes('contentCheck path') && problem.includes('missing-after-reset.json')), problemsOf(missingContent).join('\n'))
})

const openQuestionRegister = () => ({
  schema: 'aios.project-update/1',
  id: 'UPD-2026-12-30-P22-99',
  project: 'P-22',
  status: 'open-questions',
  questionRegister: true,
  decisions: [{ id: 'D-OQ-99', status: 'open', decision: null, decidedBy: null, decidedAt: null }],
})

const ownerDecidedArtifact = () => ({
  schema: 'aios.project-update/1',
  id: 'UPD-2026-12-30-P22-98',
  project: 'P-22',
  status: 'in-progress',
  decisions: [{ id: 'D-ACCEPT-99', status: 'decided', decision: 'A', decidedBy: 'owner', decidedAt: '2026-12-30T09:00:00.000Z' }],
})

test('classifies review evidence separately from governance artifacts, and an open question register is never owner-approved', () => {
  assert.equal(isEvidenceOnly('.review/gate-result-x.json'), true)
  assert.equal(isEvidenceOnly('docs/audits/audit.md'), true)
  assert.equal(isEvidenceOnly('docs/updates/2026-12-30-P-22-01.json'), false)
  assert.equal(isGovernanceArtifact('docs/updates/2026-12-30-P-22-01.json'), true)
  assert.equal(isGovernanceArtifact('docs/decisions/2026-12-30-scope.md'), true)
  assert.equal(isGovernanceArtifact('docs/audits/audit.md'), false)
  const fixture = setupChain()
  write(fixture.repo, 'docs/updates/open.json', `${JSON.stringify(openQuestionRegister(), null, 2)}\n`)
  write(fixture.repo, 'docs/updates/decided.json', `${JSON.stringify(ownerDecidedArtifact(), null, 2)}\n`)
  assert.equal(isOwnerApprovedGovernanceArtifact(fixture.repo, 'docs/updates/open.json'), false, 'open question registers are not owner-approved')
  assert.equal(isOwnerApprovedGovernanceArtifact(fixture.repo, 'docs/updates/decided.json'), true, 'an all-owner-decided artifact is owner-approved')
})

test('fails STALE when an unapproved governance artifact is added after the completed-work target, and never lets an evidence ack cover it', () => {
  const fixture = setupChain()
  write(fixture.repo, 'docs/updates/open.json', `${JSON.stringify(openQuestionRegister(), null, 2)}\n`)
  write(fixture.repo, 'docs/updates/open.md', '# open question register\n')
  addAck(fixture.repo, 'docs/updates/open.json', 'governance-artifact')
  addAck(fixture.repo, 'docs/updates/open.md', 'governance-artifact')
  commit(fixture.repo, 'add an agent-written open question register after the reviewed target')
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  const problems = problemsOf(result).join('\n')
  assert.ok(problems.includes('STALE') && problems.includes('governance change(s) requiring owner approval or a fresh review') && problems.includes('docs/updates/open.json'), problems)
  assert.ok(problems.includes('neither owner-approved nor covered by the latest completed-work pass'), problems)

  // Misclassifying a governance artifact as ordinary evidence is refused even before the stale check.
  const wrongKind = setupChain()
  write(wrongKind.repo, 'docs/updates/decided.json', `${JSON.stringify(ownerDecidedArtifact(), null, 2)}\n`)
  addAck(wrongKind.repo, 'docs/updates/decided.json', 'review-evidence')
  commit(wrongKind.repo, 'ack an owner decision as review evidence')
  const refused = runCheck(wrongKind.repo)
  assert.equal(refused.status, 1)
  assert.ok(problemsOf(refused).some((problem) => problem.includes('docs/updates/decided.json') && problem.includes('must be acknowledged with kind "governance-artifact"')), problemsOf(refused).join('\n'))
})

test('allows an owner-approved decision artifact to extend the pass when acknowledged as governance-artifact', () => {
  const fixture = setupChain()
  write(fixture.repo, 'docs/updates/decided.json', `${JSON.stringify(ownerDecidedArtifact(), null, 2)}\n`)
  write(fixture.repo, 'docs/updates/decided.md', '# owner-decided artifact\n')
  addAck(fixture.repo, 'docs/updates/decided.json', 'governance-artifact')
  addAck(fixture.repo, 'docs/updates/decided.md', 'governance-artifact')
  commit(fixture.repo, 'add an owner-approved decision artifact after the reviewed target')
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 0, JSON.stringify(result.json, null, 2))
  assert.ok(result.json.notes.some((note) => note.includes('owner-approved governance')), result.json.notes.join('\n'))
})

const SNAPSHOT_COMMIT = 'a'.repeat(40)

function snapshotDeclaration(root, overrides = {}) {
  return {
    root,
    repository: 'example/snapshot',
    commit: SNAPSHOT_COMMIT,
    ...overrides,
  }
}

function openSourceSnapshot(root, name = 'example/snapshot', overrides = {}) {
  return {
    name,
    url: `https://github.com/${name}`,
    localPath: root,
    commit: SNAPSHOT_COMMIT,
    license: 'MIT',
    usage: 'Pinned fixture reference snapshot for review-ledger tests.',
    ...overrides,
  }
}

test('excludes changed paths under declared design.referenceSnapshots roots and reports the excluded count', () => {
  const fixture = setupChain({
    referenceSnapshots: [snapshotDeclaration('references/snap-a')],
    beforePassFiles: {
      'references/snap-a/docs/note.txt': 'note\n',
      'references/snap-a/docs/说明.txt': 'unicode note\n',
    },
  })
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 0, JSON.stringify(result.json, null, 2))
  assert.equal(problemsOf(result).length, 0)
  assert.ok(
    result.json.notes.includes('reference snapshots: 1 pinned root, 2 changed paths excluded'),
    result.json.notes.join('\n'),
  )
  assert.ok(result.json.notes.some((note) => note.startsWith('file-change audit: ')), result.json.notes.join('\n'))
})

test('excludes changed paths under openSourceRepos[].localPath snapshot roots and ignores remote-only entries', () => {
  const fixture = setupChain({
    openSourceRepos: [
      openSourceSnapshot('references/snap-a'),
      {
        name: 'Platform-Economics/dsh-bundles',
        url: 'https://github.com/Platform-Economics/dsh-bundles',
        commit: 'acac3e77d723a812a0654bac5dc36ae05e5c003d',
        license: 'Apache-2.0',
        usage: 'Remote-only pattern reference without a local snapshot declaration.',
      },
      openSourceSnapshot('references/snap-b'),
    ],
    beforePassFiles: {
      'references/snap-a/a.txt': 'a\n',
      'references/snap-b/b.txt': 'b\n',
      'references/snap-b/sub/c.txt': 'c\n',
    },
  })
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 0, JSON.stringify(result.json, null, 2))
  assert.equal(problemsOf(result).length, 0)
  assert.ok(
    result.json.notes.includes('reference snapshots: 2 pinned roots, 3 changed paths excluded'),
    result.json.notes.join('\n'),
  )
})

test('does not exclude sibling paths whose names merely share a declared snapshot root prefix', () => {
  const fixture = setupChain({
    referenceSnapshots: [snapshotDeclaration('references/snap-a')],
    beforePassFiles: {
      'references/snap-a/inside.txt': 'inside\n',
      'references/snap-a-other/outside.txt': 'outside\n',
    },
  })
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  const orphan = problemsOf(result).find((problem) => problem.startsWith('ORPHAN:'))
  assert.ok(orphan, problemsOf(result).join('\n'))
  assert.ok(orphan.includes('references/snap-a-other/outside.txt'), orphan)
  assert.ok(!orphan.includes('references/snap-a/inside.txt'), orphan)
})

test('keeps the old ORPHAN behavior when no snapshot roots are declared', () => {
  const fixture = setupChain()
  write(fixture.repo, 'references/snap-a/file.txt', 'orphan\n')
  commit(fixture.repo, 'add an undeclared reference path')
  const result = runCheck(fixture.repo)
  assert.equal(result.status, 1)
  const orphan = problemsOf(result).find((problem) => problem.startsWith('ORPHAN:'))
  assert.ok(orphan && orphan.includes('references/snap-a/file.txt'), problemsOf(result).join('\n'))
  assert.equal(
    result.json.notes.some((note) => note.startsWith('reference snapshots:')),
    false,
    result.json.notes.join('\n'),
  )
})

test('fails closed on malformed, escaping, missing, invalid-pin or overlapping snapshot declarations', () => {
  const fixture = setupChain()
  for (const relativePath of [
    'references/snap-a/placeholder.txt',
    'references/snap-a/sub/placeholder.txt',
    'references/other/placeholder.txt',
  ]) {
    write(fixture.repo, relativePath, 'placeholder\n')
  }
  const manifestFile = path.join(fixture.repo, MANIFEST)
  const baseManifest = fs.readFileSync(manifestFile, 'utf8')
  const cases = [
    {
      name: 'non-array design.referenceSnapshots',
      mutate: (manifest) => { manifest.design.referenceSnapshots = {} },
      expect: 'design.referenceSnapshots must be an array when present',
    },
    {
      name: 'non-object entry',
      mutate: (manifest) => { manifest.design.referenceSnapshots = ['references/snap-a'] },
      expect: 'must be an object',
    },
    {
      name: 'root outside references',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('scripts')] },
      expect: 'must be under references/',
    },
    {
      name: 'root traverses out of references',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/../scripts')] },
      expect: 'safe repository-relative path under references/',
    },
    {
      name: 'root is bare references',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references')] },
      expect: 'must be under references/',
    },
    {
      name: 'missing root directory',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/missing')] },
      expect: 'does not exist on disk',
    },
    {
      name: 'root is a file',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/snap-a/placeholder.txt')] },
      expect: 'must be a directory',
    },
    {
      name: 'short commit',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/snap-a', { commit: 'a'.repeat(39) })] },
      expect: '40-character lowercase hex SHA',
    },
    {
      name: 'non-hex commit',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/snap-a', { commit: 'g'.repeat(40) })] },
      expect: '40-character lowercase hex SHA',
    },
    {
      name: 'invalid repository',
      mutate: (manifest) => { manifest.design.referenceSnapshots = [snapshotDeclaration('references/snap-a', { repository: 'not-a-repo' })] },
      expect: 'repository must be a non-empty owner/name',
    },
    {
      name: 'overlapping roots',
      mutate: (manifest) => {
        manifest.design.referenceSnapshots = [
          snapshotDeclaration('references/snap-a'),
          snapshotDeclaration('references/snap-a/sub'),
        ]
      },
      expect: 'overlaps or duplicates',
    },
    {
      name: 'duplicate roots',
      mutate: (manifest) => {
        manifest.design.referenceSnapshots = [
          snapshotDeclaration('references/snap-a'),
          snapshotDeclaration('references/snap-a'),
        ]
      },
      expect: 'overlaps or duplicates',
    },
    {
      name: 'openSourceRepos not an array',
      mutate: (manifest) => { manifest.openSourceRepos = {} },
      expect: 'openSourceRepos must be an array when present',
    },
    {
      name: 'openSourceRepos localPath outside references',
      mutate: (manifest) => { manifest.openSourceRepos = [openSourceSnapshot('scripts')] },
      expect: 'must be under references/',
    },
  ]
  for (const testCase of cases) {
    write(fixture.repo, MANIFEST, baseManifest)
    const manifest = JSON.parse(baseManifest)
    testCase.mutate(manifest)
    write(fixture.repo, MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
    const result = runCheck(fixture.repo)
    assert.equal(result.status, 1, testCase.name)
    assert.ok(
      problemsOf(result).some((problem) => problem.includes(testCase.expect)),
      `${testCase.name}: expected ${JSON.stringify(testCase.expect)} in:\n${problemsOf(result).join('\n')}`,
    )
  }
})
