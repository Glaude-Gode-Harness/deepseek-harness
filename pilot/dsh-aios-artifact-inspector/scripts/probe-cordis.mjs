/**
 * Optional in-process probe against the PINNED Cordis runtime (no DSH profile, no
 * install, no network, no daily home). It verifies the plugin's real pinned-framework
 * lifecycle:
 *
 *   A. `commands` service exists first: inject callback registers /aios-artifacts,
 *      config reaches apply(), the handler summarizes a temp fixture, and disposing the
 *      plugin fiber removes the command (ctx.effect cleanup).
 *   B. Plugin loads before the `commands` service: nothing registers; when the service
 *      appears later the inject callback runs and registers; disposing removes it.
 *   C. `commands` never appears: plugin loads and disposes without error.
 *   Plus: a duplicate load in one scope stays healthy (the duplicate registration error
 *   is caught) and leaves the first registration intact.
 *
 * Usage (from the plugin directory):
 *   node scripts/probe-cordis.mjs
 *   DSH_PIN_ROOT=<pin-root> node scripts/probe-cordis.mjs
 *   DSH_CORDIS_ENTRY=<pin-root>/runtime/node_modules/@deepseek-ai/cordis/lib/index.js node scripts/probe-cordis.mjs
 *
 * This script is a development aid only; it is not listed in package.json `files` and
 * ships with nothing. All temp files live under os.tmpdir() and are removed at the end.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_ENTRY = path.resolve(HERE, '..', 'lib', 'index.js')
const PIN_ROOT = process.env.DSH_PIN_ROOT || path.join(os.homedir(), '.dsh-pin-0.2.1')
const CORDIS_ENTRY = process.env.DSH_CORDIS_ENTRY || path.join(PIN_ROOT, 'runtime', 'node_modules', '@deepseek-ai', 'cordis', 'lib', 'index.js')

const cordis = await import(pathToFileURL(path.resolve(CORDIS_ENTRY)).href)
const { Context, Service } = cordis
const plugin = await import(pathToFileURL(PLUGIN_ENTRY).href)

const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-cordis-probe-'))
const fixtureFile = path.join(fixtureDir, 'container-artifacts.jsonl')
const fixtureRecord = {
  schema: 'aios.container-artifact/1',
  containerId: 'cnt_probe',
  revision: 1,
  stage: 'S0',
  stageStatus: 'pending',
  gate: { id: 'G0', status: 'pending' },
  role: { shape: 'repo-container', confidence: 'candidate' },
  digest: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
}
fs.writeFileSync(fixtureFile, `${JSON.stringify(fixtureRecord)}\n`, 'utf8')

const registrations = new Map()
class FakeCommands extends Service {
  constructor(ctx) {
    super(ctx, 'commands')
  }

  register(definition) {
    if (registrations.has(definition.name)) throw new Error(`command "${definition.name}" is already registered`)
    registrations.set(definition.name, definition)
    return () => {
      registrations.delete(definition.name)
    }
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 40))
const names = () => [...registrations.keys()]

try {
  // A. commands service first, config passed through Cordis, cleanup on dispose.
  const root = new Context()
  await root.plugin(FakeCommands)
  const fiber = root.plugin(plugin, { artifactFile: fixtureFile })
  await fiber
  await settle()
  assert.deepEqual(names(), ['aios-artifacts'], 'A: command registered')
  const definition = registrations.get('aios-artifacts')
  const result = await definition.handler({ rawInput: '', attachments: [], signal: new AbortController().signal })
  assert.equal(result.kind, 'success', 'A: handler kind')
  assert.ok(result.text.includes('- cnt_probe r1 | stage S0:pending | gate G0:pending | role repo-container (candidate) | digest abcdef01'), 'A: summary line')
  console.log('A registered + handler ok:', result.text.split('\n').slice(1).join(' | '))

  // Duplicate load in one scope: host stays healthy; first registration survives.
  const duplicate = root.plugin(plugin, { artifactFile: fixtureFile })
  await duplicate
  await settle()
  assert.deepEqual(names(), ['aios-artifacts'], 'A: duplicate load keeps one command')
  await duplicate.dispose()
  await settle()
  assert.deepEqual(names(), ['aios-artifacts'], 'A: disposing the duplicate fiber keeps the first command')

  await fiber.dispose()
  await settle()
  assert.deepEqual(names(), [], 'A: effect disposer unregisters the command')
  await root.fiber.dispose()
  console.log('A cleanup ok: disposed duplicate keeps first; first dispose unregisters')

  // B. commands appears after the plugin loads (optional inject).
  const root2 = new Context()
  const fiberB = root2.plugin(plugin, { artifactFile: fixtureFile })
  await fiberB
  await settle()
  assert.deepEqual(names(), [], 'B: nothing registered before the service exists')
  await root2.plugin(FakeCommands)
  await settle()
  assert.deepEqual(names(), ['aios-artifacts'], 'B: inject callback runs when commands appears')
  await fiberB.dispose()
  await settle()
  assert.deepEqual(names(), [], 'B: dispose removes the late registration')
  await root2.fiber.dispose()
  console.log('B optional inject ok: registered when commands appeared; removed on dispose')

  // C. commands never appears.
  const root3 = new Context()
  await root3.plugin(plugin, { artifactFile: fixtureFile })
  await settle()
  assert.deepEqual(names(), [], 'C: no command without the service')
  await root3.fiber.dispose()
  console.log('C no-service ok: plugin loaded and disposed without commands')

  console.log(`PASS: pinned Cordis in-process probe (cordis entry: ${path.resolve(CORDIS_ENTRY)})`)
} finally {
  fs.rmSync(fixtureDir, { recursive: true, force: true })
}
