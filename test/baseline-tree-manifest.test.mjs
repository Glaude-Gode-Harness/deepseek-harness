import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  verifyBaselineManifest,
  BaselineManifestError,
  safeManifestPath,
  resolveContainedRepoFile,
  DEFAULT_BASELINE_MANIFEST,
  repoRoot,
} from '../scripts/verify-baseline-manifest.mjs'

function tmpDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-baseline-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('baseline-tree-manifest verifies 424/424 raw blobs at 4944dbf and preserves the historical 417 capture', () => {
  const result = verifyBaselineManifest()
  assert.equal(result.ok, true)
  assert.equal(result.gitHead, '4944dbf')
  assert.equal(result.commit, '4944dbf829faf2113fd9570e3894f1c0c7c29d97')
  assert.equal(result.fileCount, 424)
  assert.equal(result.matched, 424)
  assert.equal(result.mismatchCount, 0)
  assert.equal(result.historical.manifestPath, 'research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json')
  assert.equal(result.historical.fileCount, 417)
})

test('baseline-tree-manifest fails closed on a single wrong content hash', (t) => {
  const dir = tmpDir(t)
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, DEFAULT_BASELINE_MANIFEST), 'utf8'))
  manifest.files[0].sha256 = '0'.repeat(64)
  const bad = path.join(dir, 'bad-baseline.json')
  fs.writeFileSync(bad, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  assert.throws(
    () => verifyBaselineManifest({ manifestFile: bad }),
    (err) => err instanceof BaselineManifestError && err.ruleId === 'BASELINE-HASH-MISMATCH' && err.details.mismatchCount === 1 && err.details.sample[0].path === manifest.files[0].path,
  )
})

test('baseline-tree-manifest fails closed on path/count tampering and missing historical capture', (t) => {
  const dir = tmpDir(t)
  const original = JSON.parse(fs.readFileSync(path.join(repoRoot, DEFAULT_BASELINE_MANIFEST), 'utf8'))

  const count = structuredClone(original)
  count.fileCount = 423
  const countPath = path.join(dir, 'bad-count.json')
  fs.writeFileSync(countPath, JSON.stringify(count, null, 2) + '\n', 'utf8')
  assert.throws(() => verifyBaselineManifest({ manifestFile: countPath }), (err) => err instanceof BaselineManifestError && err.ruleId === 'BASELINE-MANIFEST-MALFORMED')

  const extra = structuredClone(original)
  extra.files.push({ path: 'not-in-commit.txt', sha256: 'a'.repeat(64) })
  extra.fileCount = extra.files.length
  const extraPath = path.join(dir, 'bad-path.json')
  fs.writeFileSync(extraPath, JSON.stringify(extra, null, 2) + '\n', 'utf8')
  assert.throws(
    () => verifyBaselineManifest({ manifestFile: extraPath }),
    (err) => err instanceof BaselineManifestError && err.ruleId === 'BASELINE-PATH-MISMATCH' && err.details.extraInManifest.includes('not-in-commit.txt'),
  )

  const historical = structuredClone(original)
  historical.historicalUnbornCapture.manifestPath = 'research/aios-plugin-distribution/does-not-exist.json'
  const historicalPath = path.join(dir, 'bad-historical.json')
  fs.writeFileSync(historicalPath, JSON.stringify(historical, null, 2) + '\n', 'utf8')
  assert.throws(() => verifyBaselineManifest({ manifestFile: historicalPath }), (err) => err instanceof BaselineManifestError && err.ruleId === 'BASELINE-HISTORICAL-MISSING')
})

test('baseline-tree-manifest rejects backslash traversal, symlink escape and unsafe manifest paths before reading outside the root', (t) => {
  assert.equal(safeManifestPath('research/aios-plugin-distribution/baseline.json'), true)
  for (const bad of ['..\\..\\outside.json', 'C:\\outside.json', '/etc/passwd', 'a/../b', '..', '', 'a//b', 'a\\b', '//server/share/x']) {
    assert.equal(safeManifestPath(bad), false, bad)
  }
  const dir = tmpDir(t)
  const original = JSON.parse(fs.readFileSync(path.join(repoRoot, DEFAULT_BASELINE_MANIFEST), 'utf8'))
  for (const traversal of ['..\\..\\outside.json', 'research\\..\\..\\outside.json', 'C:\\Windows\\win.ini']) {
    const manifest = structuredClone(original)
    manifest.historicalUnbornCapture.manifestPath = traversal
    const manifestPath = path.join(dir, 'bad-traversal.json')
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
    assert.throws(
      () => verifyBaselineManifest({ manifestFile: manifestPath }),
      (err) => err instanceof BaselineManifestError && err.ruleId === 'BASELINE-MANIFEST-MALFORMED',
      traversal,
    )
  }
  // A manifest path must not traverse through a symlink/junction to an out-of-root file.
  const repo = path.join(dir, 'repo')
  const outside = path.join(dir, 'outside')
  fs.mkdirSync(repo, { recursive: true })
  fs.mkdirSync(outside, { recursive: true })
  fs.writeFileSync(path.join(outside, 'capture.json'), '{"fileCount":1}', 'utf8')
  fs.symlinkSync(outside, path.join(repo, 'link'), 'junction')
  assert.equal(resolveContainedRepoFile(repo, 'link/capture.json'), null)
  assert.equal(resolveContainedRepoFile(repo, 'missing.json'), path.join(repo, 'missing.json'))
})
