import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { inspectBundle, gateBundles, isEngineRangeValid, EXPECTED_ENGINE_RANGE, repoRoot } from '../scripts/bundle-manifest-gate.mjs'

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-bundle-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
function write(root, rel, text) {
  const abs = path.join(root, ...rel.split('/'))
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, text)
}
function pkg(overrides = {}) {
  return {
    name: '@fixture/dsh-demo',
    version: '1.0.0',
    private: true,
    license: 'MIT',
    icon: './icon.svg',
    exports: {
      '.': './index.js',
      './cordis.patch.yml': './cordis.patch.yml',
      './locale/*.json': './locale/*.json',
      './icon': './icon.svg',
    },
    files: ['index.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg', 'README.md'],
    engines: { dsh: EXPECTED_ENGINE_RANGE },
    dsh: { bundle: { patch: './cordis.patch.yml' } },
    ...overrides,
  }
}
function fixture(t, { packageOverride = pkg(), localeOverride = null, detail = '# Fixture detail\n\nSafe local detail.\n', icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>' } = {}) {
  const root = path.join(temp(t), 'bundle')
  write(root, 'package.json', JSON.stringify(packageOverride, null, 2))
  write(root, 'index.js', 'export default {}\n')
  write(root, 'cordis.patch.yml', 'plugins: {}\n')
  write(root, 'README.md', '# Fixture\n\nLocal fixture readme without a version restatement.\n')
  write(root, 'icon.svg', icon)
  write(root, 'locale/en.json', JSON.stringify(localeOverride ?? { meta: { title: 'Fixture', description: 'Fixture bundle', detail: 'docs/DETAIL.md' } }, null, 2))
  write(root, 'docs/DETAIL.md', detail)
  return root
}
function clone(t, from) {
  const to = path.join(temp(t), 'copy')
  fs.cpSync(from, to, { recursive: true })
  return to
}
function fails(result, ruleId) {
  return result.checks.some((c) => c.result === 'fail' && c.id === ruleId)
}

test('B-03 engine range boundary accepts compatible 0.4.x and rejects 0.5.0 prereleases', () => {
  assert.equal(isEngineRangeValid(EXPECTED_ENGINE_RANGE), true)
  for (const bad of ['', 'workspace:^', '>=0.4.0-rc.1 <0.5.0', '^0.4.0-rc.1', '>=0.4.0-rc.1', 'garbage']) assert.equal(isEngineRangeValid(bad), false, bad)
  assert.equal(isEngineRangeValid(EXPECTED_ENGINE_RANGE.replace('<0.5.0-0', '<0.5.0-0')), true)
})

test('B-03 bundle patch, locale export and engine boundary', (t) => {
  const base = fixture(t)
  assert.equal(inspectBundle(base).ok, true)
  const noPatch = clone(t, base)
  const p1 = JSON.parse(fs.readFileSync(path.join(noPatch, 'package.json'), 'utf8'))
  delete p1.dsh
  fs.writeFileSync(path.join(noPatch, 'package.json'), JSON.stringify(p1, null, 2))
  assert.ok(fails(inspectBundle(noPatch), 'BUNDLE-PATCH'))
  const noExport = clone(t, base)
  const p2 = JSON.parse(fs.readFileSync(path.join(noExport, 'package.json'), 'utf8'))
  delete p2.exports['./locale/*.json']
  fs.writeFileSync(path.join(noExport, 'package.json'), JSON.stringify(p2, null, 2))
  assert.ok(fails(inspectBundle(noExport), 'BUNDLE-LOCALE'))
  const workspaceEngine = clone(t, base)
  const p3 = JSON.parse(fs.readFileSync(path.join(workspaceEngine, 'package.json'), 'utf8'))
  p3.engines.dsh = 'workspace:^'
  fs.writeFileSync(path.join(workspaceEngine, 'package.json'), JSON.stringify(p3, null, 2))
  assert.ok(fails(inspectBundle(workspaceEngine), 'BUNDLE-ENGINES'))
})

test('B-04 locale export and detail rules fail closed', (t) => {
  const base = fixture(t)
  for (const [name, detail] of [
    ['external link', '# Detail\n\n[bad](https://example.test/x)\n'],
    ['external image', '# Detail\n\n![bad](https://example.test/x.png)\n'],
    ['two images', '# Detail\n\n![one](./one.png)\n![two](./two.png)\n'],
    ['path traversal', '# Detail\n\n[bad](../outside.md)\n'],
  ]) {
    const dir = clone(t, base)
    write(dir, 'docs/DETAIL.md', detail)
    if (name === 'two images') {
      write(dir, 'docs/one.png', 'png')
      write(dir, 'docs/two.png', 'png')
    }
    const res = inspectBundle(dir)
    assert.equal(res.ok, false, name)
    assert.ok(fails(res, 'BUNDLE-DETAIL'), name)
  }
  const missingDetail = clone(t, base)
  fs.rmSync(path.join(missingDetail, 'docs/DETAIL.md'))
  assert.ok(fails(inspectBundle(missingDetail), 'BUNDLE-DETAIL'))
})

test('B-05 icon path, format, size and icon export boundary', (t) => {
  const base = fixture(t)
  const badExt = clone(t, base)
  write(badExt, 'icon.gif', 'GIF89a')
  const pe = JSON.parse(fs.readFileSync(path.join(badExt, 'package.json'), 'utf8'))
  pe.icon = './icon.gif'
  fs.writeFileSync(path.join(badExt, 'package.json'), JSON.stringify(pe, null, 2))
  assert.ok(fails(inspectBundle(badExt), 'BUNDLE-ICON'))

  const huge = fixture(t, { icon: 'x'.repeat(262145) })
  assert.ok(fails(inspectBundle(huge), 'BUNDLE-ICON'))

  const escape = clone(t, base)
  const px = JSON.parse(fs.readFileSync(path.join(escape, 'package.json'), 'utf8'))
  px.icon = '../outside.svg'
  fs.writeFileSync(path.join(escape, 'package.json'), JSON.stringify(px, null, 2))
  assert.ok(fails(inspectBundle(escape), 'BUNDLE-ICON'))
})

test('B-06 dry-run pack requires all runtime and docs files', (t) => {
  const base = fixture(t)
  const packed = clone(t, base)
  const p = JSON.parse(fs.readFileSync(path.join(packed, 'package.json'), 'utf8'))
  p.files = ['index.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md']
  fs.writeFileSync(path.join(packed, 'package.json'), JSON.stringify(p, null, 2))
  const res = inspectBundle(packed)
  assert.equal(res.ok, false)
  assert.ok(fails(res, 'BUNDLE-PACK'))
})

test('B-07 local versus publish identity and dependency delivery', (t) => {
  const base = fixture(t)
  assert.equal(inspectBundle(base, { publish: false }).ok, true)
  const pub = inspectBundle(base, { publish: true })
  assert.equal(pub.ok, false)
  assert.ok(fails(pub, 'BUNDLE-PUBLISH'))
  assert.ok(inspectBundle(base, { publish: false }).checks.some((c) => c.id === 'BUNDLE-LOCAL-IDENTITY' && c.result === 'warn'))

  const reserved = fixture(t, { packageOverride: pkg({ name: '@deepseek-ai/bad-bundle' }) })
  assert.ok(fails(inspectBundle(reserved), 'BUNDLE-RESERVED-SCOPE'))

  const dep = fixture(t, { packageOverride: pkg({ dependencies: { leftpad: '1.0.0' } }) })
  assert.ok(fails(inspectBundle(dep), 'BUNDLE-DEPENDENCY'))

  const bundled = fixture(t, { packageOverride: pkg({ dependencies: { leftpad: '1.0.0' }, bundleDependencies: ['leftpad'] }) })
  assert.equal(inspectBundle(bundled).ok, true)
})

test('B-10 root and examples pass local gate, remain publish-blocked, and verify.mjs positively asserts engines/detail/docs with the old negative assertion removed', () => {
  const dirs = [repoRoot, path.join(repoRoot, 'examples/will-run'), path.join(repoRoot, 'examples/pulsegrid'), path.join(repoRoot, 'examples/hello-desktop-app')]
  const local = gateBundles(dirs, { publish: false })
  assert.equal(local.ok, true)
  assert.equal(local.results.length, 4)
  for (const r of local.results) {
    assert.ok(r.checks.some((c) => c.id === 'BUNDLE-LOCAL-IDENTITY' && c.result === 'warn'))
    assert.ok(!r.checks.some((c) => c.id === 'BUNDLE-ENGINES' && c.result === 'fail'))
  }
  const pub = gateBundles(dirs, { publish: true })
  assert.equal(pub.ok, false)
  assert.ok(pub.results.every((r) => r.checks.some((c) => c.id === 'BUNDLE-PUBLISH' && c.result === 'fail')))
  const verify = fs.readFileSync(path.join(repoRoot, 'scripts/verify.mjs'), 'utf8')
  assert.ok(!verify.includes('!enMeta.detail'))
  assert.ok(verify.includes("assert.equal(enMeta.detail, 'docs/DETAIL.md')"))
  assert.ok(verify.includes("assert.equal(pkg.engines?.dsh, '>=0.4.0-rc.1 <0.5.0-0')"))
})
