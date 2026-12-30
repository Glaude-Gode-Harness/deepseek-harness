import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import {
  syncReferenceCache,
  verifyReferenceCache,
  loadReferenceBaseline,
  referenceCacheDirName,
  DEFAULT_DEPENDENCIES_FILE,
} from '../scripts/reference-cache.mjs'

function tmpRoot(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-reference-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function git(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], {
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Reference Test',
      GIT_AUTHOR_EMAIL: 'reference-test@example.invalid',
      GIT_COMMITTER_NAME: 'Reference Test',
      GIT_COMMITTER_EMAIL: 'reference-test@example.invalid',
      GIT_TERMINAL_PROMPT: '0',
    },
  })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} exited ${r.status}`)
}

function writeFile(root, rel, text) {
  const abs = path.join(root, ...rel.split('/'))
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, text, 'utf8')
}

function createOrigin(root, sourceRepo, files = { 'README.md': '# fixture\n' }) {
  const work = path.join(root, 'origins-work', referenceCacheDirName(sourceRepo))
  const bare = path.join(root, 'remotes', ...sourceRepo.split('/')) + '.git'
  fs.mkdirSync(work, { recursive: true })
  fs.mkdirSync(path.dirname(bare), { recursive: true })
  git(work, ['init', '-q', '-b', 'main'])
  for (const [rel, text] of Object.entries(files)) writeFile(work, rel, text)
  git(work, ['add', '-A'])
  git(work, ['commit', '-q', '-m', 'fixture pin'])
  git(root, ['clone', '--bare', '--quiet', work, bare])
  const commit = gitOutput(work, ['rev-parse', 'HEAD'])
  const tree = gitOutput(work, ['rev-parse', 'HEAD^{tree}'])
  return { work, bare, commit, tree, originBase: pathToFileURL(path.join(root, 'remotes')).href }
}

function gitOutput(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} exited ${r.status}`)
  return r.stdout.trim()
}

function writeDeps(file, refs) {
  fs.writeFileSync(file, JSON.stringify({
    schemaVersion: '1.0',
    planId: 'aios-plugin-distribution',
    dependencies: [],
    referencePins: refs.map((ref, index) => ({
      registerId: `REF-TEST-${index + 1}`,
      sourceRepo: ref.sourceRepo,
      commitSha: ref.commitSha ?? ref.commit,
      artifactPath: DEFAULT_DEPENDENCIES_FILE,
      retrievedAt: '2026-12-30',
      status: 'VERIFIED',
    })),
  }, null, 2) + '\n', 'utf8')
}

function fixture(t, count = 1) {
  const dir = tmpRoot(t)
  const cacheRoot = path.join(dir, 'cache')
  const depsFile = path.join(dir, 'deps.json')
  const baselineFile = path.join(dir, 'reference-baseline-manifest.json')
  const refs = []
  for (let i = 0; i < count; i += 1) {
    const sourceRepo = `test/ref-${i + 1}`
    const origin = createOrigin(dir, sourceRepo, {
      'README.md': `# fixture ${i + 1}\n`,
      'package.json': JSON.stringify({ name: `fixture-${i + 1}`, version: '1.0.0' }),
    })
    refs.push({ sourceRepo, ...origin })
  }
  writeDeps(depsFile, refs)
  return { dir, cacheRoot, depsFile, baselineFile, refs, originBase: refs[0].originBase }
}

function cacheDir(cacheRoot, sourceRepo) {
  return path.join(cacheRoot, referenceCacheDirName(sourceRepo))
}

test('reference cache sync materializes detached shallow pins, writes local index and baseline, and computes verified', (t) => {
  const f = fixture(t, 2)
  const result = syncReferenceCache({
    cacheRoot: f.cacheRoot,
    dependenciesFile: f.depsFile,
    baselineFile: f.baselineFile,
    pinBaseline: true,
    originBase: f.originBase,
    now: '2026-12-30T07:00:00.000Z',
  })
  assert.equal(result.ok, true)
  assert.equal(result.baselineWritten, true)
  assert.equal(result.entries, 2)
  assert.equal(result.verification.verified, true)
  assert.equal(result.verification.summary.verified, 2)
  assert.ok(result.verification.references.every((r) => r.verified === true && r.checks.exists && r.checks.headMatches && r.checks.detached && r.checks.clean && r.checks.treeMatches))

  const index = JSON.parse(fs.readFileSync(path.join(f.cacheRoot, 'cache-index.json'), 'utf8'))
  assert.equal(index.entries.length, 2)
  assert.ok(index.entries.every((e) => e.localDir === referenceCacheDirName(e.sourceRepo)))
  assert.ok(index.entries.every((e) => !path.isAbsolute(e.localDir) && !e.localDir.includes(':')))
  const indexText = JSON.stringify(index)
  assert.ok(!indexText.includes(f.cacheRoot))

  const baseline = loadReferenceBaseline(f.baselineFile)
  assert.equal(baseline.entries.size, 2)
  assert.deepEqual(baseline.manifest.pinHistory, [])
  for (const ref of f.refs) {
    const entry = baseline.entries.get(ref.sourceRepo)
    assert.equal(entry.commitSha, ref.commit)
    assert.equal(entry.treeHash, ref.tree)
    assert.equal(entry.cacheDir, referenceCacheDirName(ref.sourceRepo))
    const dir = cacheDir(f.cacheRoot, ref.sourceRepo)
    assert.equal(gitOutput(dir, ['rev-parse', 'HEAD']), ref.commit)
    assert.equal(gitOutput(dir, ['rev-parse', 'HEAD^{tree}']), ref.tree)
    assert.equal(gitOutput(dir, ['rev-parse', '--abbrev-ref', 'HEAD']), 'HEAD')
    assert.equal(gitOutput(dir, ['status', '--porcelain', '--untracked-files=all']), '')
    assert.ok(fs.existsSync(path.join(dir, '.git', 'shallow')), 'clone is shallow')
  }
  const baselineText = fs.readFileSync(f.baselineFile, 'utf8')
  assert.ok(!/[A-Za-z]:[\\/]/.test(baselineText), 'baseline contains no host absolute path')
  assert.ok(!baselineText.includes(f.cacheRoot))
})

test('reference cache verification fails closed on head mismatch, dirty tree, non-detached checkout, tree mismatch and missing cache', (t) => {
  const f = fixture(t)
  const ref = f.refs[0]
  syncReferenceCache({ cacheRoot: f.cacheRoot, dependenciesFile: f.depsFile, baselineFile: f.baselineFile, pinBaseline: true, originBase: f.originBase, now: '2026-12-30T07:00:00.000Z' })
  const dir = cacheDir(f.cacheRoot, ref.sourceRepo)
  const verify = () => verifyReferenceCache({
    cacheRoot: f.cacheRoot,
    dependenciesFile: f.depsFile,
    baselineFile: f.baselineFile,
    now: '2026-12-30T07:00:00.000Z',
  })

  // clean baseline passes
  assert.equal(verify().verified, true)

  // dirty tree fails clean
  writeFile(dir, 'untracked.txt', 'dirty\n')
  let check = verify()
  assert.equal(check.verified, false)
  assert.equal(check.references[0].checks.clean, false)
  fs.rmSync(path.join(dir, 'untracked.txt'))

  // branch checkout (not detached) fails
  git(dir, ['checkout', '-q', '-b', 'not-detached'])
  check = verify()
  assert.equal(check.verified, false)
  assert.equal(check.references[0].checks.detached, false)
  git(dir, ['checkout', '-q', '--detach', ref.commit])
  assert.equal(verify().verified, true)

  // HEAD mismatch: fetch the same commit under a different tree is impossible, so point HEAD at an orphan commit
  git(dir, ['checkout', '-q', '--orphan', 'other-root'])
  writeFile(dir, 'other.txt', 'other\n')
  git(dir, ['add', '-A'])
  git(dir, ['commit', '-q', '-m', 'other'])
  check = verify()
  assert.equal(check.verified, false)
  assert.equal(check.references[0].checks.headMatches, false)
  git(dir, ['checkout', '-q', '--detach', ref.commit])
  assert.equal(verify().verified, true)

  // tree hash mismatch in baseline fails closed; local index/baseline disagreement is also reported
  const baseline = JSON.parse(fs.readFileSync(f.baselineFile, 'utf8'))
  baseline.references[0].treeHash = 'f'.repeat(40)
  const changedBaseline = path.join(f.dir, 'wrong-baseline.json')
  fs.writeFileSync(changedBaseline, JSON.stringify(baseline, null, 2) + '\n', 'utf8')
  check = verifyReferenceCache({ cacheRoot: f.cacheRoot, dependenciesFile: f.depsFile, baselineFile: changedBaseline, now: '2026-12-30T07:00:00.000Z' })
  assert.equal(check.verified, false)
  assert.equal(check.references[0].checks.treeMatches, false)
  assert.ok(check.globalErrors.some((e) => /cache index tree .* does not match baseline tree/.test(e)))

  // missing cache directory fails exists
  fs.rmSync(dir, { recursive: true, force: true })
  check = verify()
  assert.equal(check.verified, false)
  assert.equal(check.references[0].checks.exists, false)
})

test('reference cache refuses silent drift and re-pins only when explicitly told', (t) => {
  const f = fixture(t)
  const ref = f.refs[0]
  syncReferenceCache({ cacheRoot: f.cacheRoot, dependenciesFile: f.depsFile, baselineFile: f.baselineFile, pinBaseline: true, originBase: f.originBase, now: '2026-12-30T07:00:00.000Z' })

  // create and push a second commit to the same origin
  writeFile(ref.work, 'README.md', '# updated fixture\n')
  git(ref.work, ['add', '-A'])
  git(ref.work, ['commit', '-q', '-m', 'second pin'])
  const second = gitOutput(ref.work, ['rev-parse', 'HEAD'])
  const secondTree = gitOutput(ref.work, ['rev-parse', 'HEAD^{tree}'])
  git(ref.work, ['push', '--quiet', ref.bare, 'main'])

  // authority changes; without --re-pin sync must not fetch or move the frozen clone
  writeDeps(f.depsFile, [{ sourceRepo: ref.sourceRepo, commitSha: second }])
  assert.throws(
    () => syncReferenceCache({ cacheRoot: f.cacheRoot, dependenciesFile: f.depsFile, baselineFile: f.baselineFile, originBase: f.originBase, now: '2026-12-30T07:30:00.000Z' }),
    (e) => e?.ruleId === 'REFERENCE-CACHE-HEAD-MISMATCH',
  )
  assert.equal(gitOutput(cacheDir(f.cacheRoot, ref.sourceRepo), ['rev-parse', 'HEAD']), ref.commit)

  // deliberate re-pin updates the detached clone, index and baseline with a new tree hash
  const repinned = syncReferenceCache({
    cacheRoot: f.cacheRoot,
    dependenciesFile: f.depsFile,
    baselineFile: f.baselineFile,
    rePin: true,
    originBase: f.originBase,
    now: '2026-12-30T07:30:00.000Z',
  })
  assert.equal(repinned.ok, true)
  assert.equal(repinned.baselineWritten, true)
  const dir = cacheDir(f.cacheRoot, ref.sourceRepo)
  assert.equal(gitOutput(dir, ['rev-parse', 'HEAD']), second)
  assert.equal(gitOutput(dir, ['rev-parse', 'HEAD^{tree}']), secondTree)
  assert.equal(gitOutput(dir, ['rev-parse', '--abbrev-ref', 'HEAD']), 'HEAD')
  const baseline = loadReferenceBaseline(f.baselineFile)
  assert.equal(baseline.entries.get(ref.sourceRepo).commitSha, second)
  assert.equal(baseline.entries.get(ref.sourceRepo).treeHash, secondTree)
  assert.equal(baseline.manifest.pinHistory.length, 1)
  assert.deepEqual(
    {
      action: baseline.manifest.pinHistory[0].action,
      fromCommitSha: baseline.manifest.pinHistory[0].fromCommitSha,
      fromTreeHash: baseline.manifest.pinHistory[0].fromTreeHash,
      toCommitSha: baseline.manifest.pinHistory[0].toCommitSha,
      toTreeHash: baseline.manifest.pinHistory[0].toTreeHash,
    },
    { action: 'updated', fromCommitSha: ref.commit, fromTreeHash: ref.tree, toCommitSha: second, toTreeHash: secondTree },
  )
  assert.equal(repinned.verification.verified, true)
})

test('reference cache refuses a cache root inside the workspace repository', (t) => {
  const f = fixture(t)
  assert.throws(
    () => verifyReferenceCache({ cacheRoot: path.join(process.cwd(), '.tmp-reference-cache'), dependenciesFile: f.depsFile, baselineFile: f.baselineFile }),
    (e) => e?.ruleId === 'REFERENCE-CACHE-INSIDE-REPO',
  )
})
