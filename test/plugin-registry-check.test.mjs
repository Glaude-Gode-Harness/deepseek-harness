import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { EXPECTED_ENGINE_RANGE } from '../scripts/bundle-manifest-gate.mjs'
import { validateMarketIndex, checkRegistryParity, selfTest } from '../scripts/plugin-registry-check.mjs'

function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-registry-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
function write(root, rel, text) {
  const abs = path.join(root, ...rel.split('/'))
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, text)
}
function git(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { stdio: 'ignore', windowsHide: true, env: { ...process.env, GIT_AUTHOR_NAME: 'Registry Test', GIT_AUTHOR_EMAIL: 'registry-test@example.invalid', GIT_COMMITTER_NAME: 'Registry Test', GIT_COMMITTER_EMAIL: 'registry-test@example.invalid' } })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed ${r.status}`)
}
function gitOut(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed ${r.status}`)
  return r.stdout.trim()
}
function baseIndex(version = '1.0.0', source = { type: 'npm' }) {
  return {
    format: 1,
    title: { en: 'Fixture registry' },
    plugins: [{
      name: '@fixture/dsh-demo',
      title: { en: 'Fixture Bundle' },
      description: { en: 'Fixture description' },
      versions: [{ version, publishTimestamp: 1767000000, source, engines: { dsh: EXPECTED_ENGINE_RANGE } }],
    }],
  }
}
function makeNpmBundle(root) {
  write(root, 'package.json', JSON.stringify({ name: '@fixture/dsh-demo', version: '1.0.0', private: true, license: 'MIT', icon: './icon.svg', exports: { '.': './index.js', './cordis.patch.yml': './cordis.patch.yml', './locale/*.json': './locale/*.json', './icon': './icon.svg' }, files: ['index.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg', 'README.md'], engines: { dsh: EXPECTED_ENGINE_RANGE }, dsh: { bundle: { patch: './cordis.patch.yml' } } }, null, 2))
  write(root, 'index.js', 'export default {}\n')
  write(root, 'cordis.patch.yml', 'plugins: {}\n')
  write(root, 'icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')
  write(root, 'locale/en.json', JSON.stringify({ meta: { title: 'Fixture Bundle', description: 'Fixture description', detail: 'docs/DETAIL.md' } }, null, 2))
  write(root, 'docs/DETAIL.md', '# Detail\n')
  write(root, 'README.md', '# Fixture Bundle\n\nLocal usage notes.\n')
}

test('B-08 format-1 registry validator self-test and strict shapes', () => {
  const s = selfTest()
  assert.equal(s.ok, true)
  assert.equal(s.valid, 1)
  assert.equal(s.invalid, 14)
  const valid = baseIndex()
  assert.equal(validateMarketIndex(valid).ok, true)
  const distTags = structuredClone(valid)
  distTags['dist-tags'] = { latest: '1.0.0' }
  assert.equal(validateMarketIndex(distTags).ok, false)
  const extra = structuredClone(valid)
  extra.plugins[0].versions[0].source.name = 'not-allowed-in-npm-source'
  assert.ok(validateMarketIndex(extra).errors.some((e) => e.ruleId === 'REGISTRY-UNKNOWN-FIELD'))
  const gitValid = baseIndex('1.0.0', { type: 'git', url: 'https://github.com/org/repo', commit: 'a'.repeat(40), path: 'bundles/demo' })
  assert.equal(validateMarketIndex(gitValid).ok, true)
  const gitBad = structuredClone(gitValid)
  gitBad.plugins[0].versions[0].source.commit = 'A'.repeat(40)
  assert.equal(validateMarketIndex(gitBad).ok, false)
})

test('B-09 npm parity compares name/version/engines/metadata/source and rejects README version restatement', (t) => {
  const dir = tmp(t)
  const bundles = path.join(dir, 'bundles')
  makeNpmBundle(path.join(bundles, 'demo'))
  const index = baseIndex()
  assert.equal(checkRegistryParity(index, bundles).ok, true)

  const versionDrift = structuredClone(index)
  versionDrift.plugins[0].versions[0].version = '1.0.1'
  assert.ok(checkRegistryParity(versionDrift, bundles).errors.some((e) => e.ruleId === 'REGISTRY-VERSION-DRIFT'))

  const engineDrift = structuredClone(index)
  engineDrift.plugins[0].versions[0].engines.dsh = '>=0.4.0-rc.1 <0.5.0'
  assert.ok(validateMarketIndex(engineDrift).ok === true)
  assert.ok(checkRegistryParity(engineDrift, bundles).errors.some((e) => e.ruleId === 'REGISTRY-ENGINE-DRIFT'))

  const metaDrift = structuredClone(index)
  metaDrift.plugins[0].title = { en: 'Wrong title' }
  assert.ok(checkRegistryParity(metaDrift, bundles).errors.some((e) => e.ruleId === 'REGISTRY-METADATA-DRIFT'))

  write(path.join(bundles, 'demo'), 'README.md', '# Fixture\n\nVersion 1.0.0 is published.\n')
  assert.ok(checkRegistryParity(index, bundles).errors.some((e) => e.ruleId === 'REGISTRY-README-VERSION'))
})

test('B-09 git source commit must be the last commit changing the bundle path', (t) => {
  const dir = tmp(t)
  const repo = path.join(dir, 'repo')
  fs.mkdirSync(repo, { recursive: true })
  git(repo, ['init', '-q', '-b', 'main'])
  makeNpmBundle(path.join(repo, 'bundles', 'demo'))
  git(repo, ['add', '-A'])
  git(repo, ['commit', '-q', '-m', 'bundle pin'])
  const commit = gitOut(repo, ['rev-parse', 'HEAD'])
  const index = baseIndex('1.0.0', { type: 'git', url: 'https://github.com/org/repo', commit, path: 'bundles/demo' })
  assert.equal(checkRegistryParity(index, repo).ok, true)
  const wrong = structuredClone(index)
  wrong.plugins[0].versions[0].source.commit = 'b'.repeat(40)
  assert.ok(checkRegistryParity(wrong, repo).errors.some((e) => e.ruleId === 'REGISTRY-GIT-PIN'))
})
