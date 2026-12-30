import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { buildClient } from '../scripts/build-client.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8')
const json = (relative) => JSON.parse(read(relative))
const pkg = json('package.json')

test('the committed client.js is reproducible from source and has no build placeholder', () => {
  const committed = read('client.js')
  assert.equal(committed, buildClient(''))
  assert.ok(!committed.includes('__PULSEGRID_API_BASE__'))
  assert.ok(committed.includes('const API_BASE = ""'))
  assert.ok(committed.includes('@local/dsh-pulsegrid'))
  assert.ok(!/\bimport\s+[^(]/.test(committed), 'generated client must not use ESM imports')
  const withApi = buildClient('https://pulsegrid-service.example.workers.dev/')
  assert.ok(withApi.includes('const API_BASE = "https://pulsegrid-service.example.workers.dev"'))
  assert.throws(() => buildClient('not-a-url'), /PULSEGRID_API_BASE/)
  assert.throws(() => buildClient('javascript:alert(1)'), /PULSEGRID_API_BASE/)
})

test('package.json carries the DSH bundle and Client fields', () => {
  assert.equal(pkg.name, '@local/dsh-pulsegrid')
  assert.equal(pkg.private, true)
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  assert.ok(Array.isArray(pkg.dsh.client.inject) && pkg.dsh.client.inject.length > 0)
  for (const key of ['.', './client', './cordis.patch.yml', './package.json', './locale/*.json', './icon']) {
    assert.ok(key in pkg.exports, 'missing export ' + key)
  }
  for (const file of ['client.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md']) {
    assert.ok(pkg.files.includes(file), 'missing files entry ' + file)
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'client.js')))
  assert.ok(fs.existsSync(path.join(ROOT, 'icon.svg')))
  assert.ok(fs.statSync(path.join(ROOT, 'icon.svg')).size < 256 * 1024)
  assert.match(read('icon.svg'), /<svg[^>]+viewBox="0 0 36 36"/)
})

test('cordis row, host half and locale metadata resolve correctly', async () => {
  assert.match(read('cordis.patch.yml'), /- insert:/)
  assert.match(read('cordis.patch.yml'), /id: pulsegrid/)
  assert.ok(read('cordis.patch.yml').includes("name: '@local/dsh-pulsegrid'"))
  const host = await import('../index.js')
  assert.equal(typeof host.apply, 'function')
  assert.equal(host.apply.length >= 0, true)
  const locale = json('locale/en.json')
  assert.ok(locale.meta.title && locale.meta.title.length <= 80)
  assert.ok(locale.meta.description && locale.meta.description.length > 20)
  assert.ok(locale.meta.description.length <= 320)
})

test('client.js loads as a DSH Client module and registers one window app with the desktop registry', () => {
  let loaded = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(spec) { loaded = spec },
      },
    },
    console,
  }
  vm.runInNewContext(read('client.js'), sandbox, { filename: 'client.js' })
  assert.ok(loaded, 'window.__ModuleLoader__.load was not called')
  assert.equal(loaded.id, pkg.name)
  assert.equal(typeof loaded.factory, 'function')

  let requiredName = null
  const fakeReact = {
    createElement: (...args) => args,
    useRef: () => ({ current: null }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {},
  }
  const plugin = loaded.factory((name) => {
    requiredName = name
    return fakeReact
  })
  assert.equal(requiredName, 'react')
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'aiosDesktopApps'])
  assert.equal(typeof plugin.apply, 'function')

  const registered = []
  const effectLabels = []
  const ctx = {
    effect(fn, label) {
      effectLabels.push(label)
      return fn()
    },
    aiosDesktopApps: {
      register(descriptor) {
        registered.push(descriptor)
        return () => {}
      },
    },
  }
  plugin.apply(ctx)
  assert.deepEqual(effectLabels, ['pulsegrid.tile'])
  assert.equal(registered.length, 1)
  const app = registered[0]
  assert.match(app.id, /^[a-z0-9][a-z0-9._-]{1,63}$/)
  assert.equal(app.id, 'pulsegrid')
  assert.equal(app.title, 'Pulsegrid')
  assert.ok(app.description.length <= 320)
  assert.equal(app.launch.kind, 'window')
  assert.equal(typeof app.launch.render, 'function')
  assert.ok(app.launch.defaultSize.w >= 320 && app.launch.defaultSize.w <= 1400)
  assert.ok(app.launch.defaultSize.h >= 240 && app.launch.defaultSize.h <= 1000)
  assert.equal('optionsOnly' in app, false)
})

test('the client bundle avoids remote scripts and raw HTML injection', () => {
  const client = read('client.js')
  assert.ok(!/<script\b/i.test(client))
  assert.ok(!/https?:\/\/(?!pulsegrid-service\.example)/i.test(client.replace(/https?:\/\/pulsegrid-service\.example/g, '')), 'only the injected API base may be a URL')
  assert.ok(!/dangerouslySetInnerHTML|innerHTML|eval\s*\(|new Function/.test(client))
})
