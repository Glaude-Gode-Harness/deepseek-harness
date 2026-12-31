import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_DIR = path.resolve(TEST_DIR, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'))
const patchText = fs.readFileSync(path.join(PLUGIN_DIR, 'cordis.patch.yml'), 'utf8')
const entrySource = fs.readFileSync(path.join(PLUGIN_DIR, 'lib', 'index.js'), 'utf8')
const plugin = await import(pathToFileURL(path.join(PLUGIN_DIR, 'lib', 'index.js')).href)

// ---------------------------------------------------------------------------
// Minimal semver comparator set support for the manifest's `engines.dsh` range
// (>=a <b) without adding a test dependency. Mirrors node-semver's ordering,
// including prerelease identifiers, so 0.2.1-rc.5 can be checked directly.
// ---------------------------------------------------------------------------
function parseSemver(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(text)
  if (!match) throw new Error(`invalid semver: ${text}`)
  return { nums: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ? match[4].split('.') : [] }
}

function compareSemver(left, right) {
  const a = typeof left === 'string' ? parseSemver(left) : left
  const b = typeof right === 'string' ? parseSemver(right) : right
  for (let index = 0; index < 3; index += 1) {
    if (a.nums[index] !== b.nums[index]) return a.nums[index] < b.nums[index] ? -1 : 1
  }
  if (a.pre.length === 0 && b.pre.length === 0) return 0
  if (a.pre.length === 0) return 1
  if (b.pre.length === 0) return -1
  const length = Math.max(a.pre.length, b.pre.length)
  for (let index = 0; index < length; index += 1) {
    if (a.pre[index] === undefined) return -1
    if (b.pre[index] === undefined) return 1
    const aNumeric = /^\d+$/.test(a.pre[index])
    const bNumeric = /^\d+$/.test(b.pre[index])
    if (aNumeric && bNumeric) {
      const x = Number(a.pre[index])
      const y = Number(b.pre[index])
      if (x !== y) return x < y ? -1 : 1
      continue
    }
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1
    if (a.pre[index] !== b.pre[index]) return a.pre[index] < b.pre[index] ? -1 : 1
  }
  return 0
}

function satisfiesRange(range, version) {
  const versionParts = parseSemver(version)
  for (const comparator of range.trim().split(/\s+/)) {
    const match = /^(>=|<=|>|<|=)?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(comparator)
    assert.ok(match, `unsupported comparator in range: ${comparator}`)
    const order = compareSemver(versionParts, parseSemver(match[2]))
    const op = match[1] ?? '='
    const ok = op === '>=' ? order >= 0 : op === '<=' ? order <= 0 : op === '>' ? order > 0 : op === '<' ? order < 0 : order === 0
    if (!ok) return false
  }
  return true
}

// ---------------------------------------------------------------------------
// Fixtures and fake Cordis context
// ---------------------------------------------------------------------------
function makeRecord(overrides = {}) {
  const base = {
    schema: 'aios.container-artifact/1',
    artifactId: 'ctrart_cnt_fixture01',
    containerId: 'cnt_fixture01',
    revision: 1,
    recordedAt: '2026-12-30T21:00:00.000Z',
    stage: 'S0',
    stageLabel: 'Scoping',
    stageStatus: 'pending',
    gate: { id: 'G0', label: 'Kickoff', status: 'pending', validated: false },
    role: { shape: 'repo-container', shapeNode: 'aios:design:repo-container', confidence: 'candidate' },
    digest: '9155d8b900937b3a3eb92b614e40e67d4835e021c3e476b40cceb102ae2e386e',
    previousDigest: null,
  }
  return {
    ...base,
    ...overrides,
    gate: { ...base.gate, ...(overrides.gate ?? {}) },
    role: { ...base.role, ...(overrides.role ?? {}) },
  }
}

const REVISION_1 = makeRecord()
const REVISION_2 = makeRecord({
  revision: 2,
  recordedAt: '2026-12-30T22:00:00.000Z',
  stage: 'S1',
  stageStatus: 'active',
  gate: { id: 'G1', status: 'in-progress' },
  digest: 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
  previousDigest: REVISION_1.digest,
})

function makeTempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-artifact-inspector-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function writeLedger(dir, records, { name = 'container-artifacts.jsonl', extraLines = [] } = {}) {
  const file = path.join(dir, name)
  const lines = [...records.map((record) => JSON.stringify(record)), ...extraLines]
  fs.writeFileSync(file, `${lines.join('\n')}\n`, 'utf8')
  return file
}

/** Fake ctx implementing the documented ctx.inject / ctx.effect / commands.register contract. */
function makeFakeCtx({ commandsAvailable = true, registerThrows = false, withEffect = true } = {}) {
  const registered = new Map()
  const effects = []
  const injectCalls = []
  let pendingReturn = undefined

  const commands = commandsAvailable
    ? {
        register(definition) {
          if (registerThrows) throw new Error('simulated registration failure')
          if (registered.has(definition.name)) throw new Error(`command "${definition.name}" is already registered`)
          registered.set(definition.name, definition)
          return () => {
            registered.delete(definition.name)
          }
        },
      }
    : undefined

  const scoped = {
    commands,
    get(service) {
      return service === 'commands' ? commands : undefined
    },
  }
  if (withEffect) {
    scoped.effect = (execute, label) => {
      const dispose = execute()
      effects.push({ dispose, label })
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    }
  }

  const ctx = {
    inject(deps, callback) {
      injectCalls.push(deps)
      pendingReturn = callback(scoped)
      return pendingReturn
    },
    get: scoped.get,
  }
  if (withEffect) ctx.effect = scoped.effect

  return {
    ctx,
    scoped,
    commands,
    registered,
    effects,
    injectCalls,
    returnedFromInject: () => pendingReturn,
    runEffects() {
      for (const { dispose } of effects) {
        if (typeof dispose === 'function') dispose()
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Manifest and bundle patch contract
// ---------------------------------------------------------------------------
test('manifest declares the pinned DSH 0.2.1-rc.5 host-plugin contract', () => {
  assert.equal(pkg.name, 'dsh-aios-artifact-inspector')
  assert.equal(pkg.version, '0.1.0')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.main, './lib/index.js')
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./package.json'], './package.json')
  assert.deepEqual(pkg.files, ['lib', 'cordis.patch.yml', 'README.md'])
  assert.equal(pkg.engines.node, '^22.19.0 || >=24.0.0')
  assert.equal(pkg.engines.dsh, '>=0.2.1-rc.5 <0.3.0')
  assert.equal(pkg.dsh.manifestVersion, 1)
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client, undefined, 'host-only: no dsh.client declaration')
  assert.equal(pkg.dependencies, undefined, 'no external runtime dependencies')
  assert.equal(pkg.peerDependencies, undefined, 'no peer dependencies needed; the host provides ctx')
  assert.deepEqual(pkg.scripts, { test: 'node --test test/plugin.test.mjs' })
  assert.equal(path.resolve(PLUGIN_DIR, pkg.main), path.join(PLUGIN_DIR, 'lib', 'index.js'))
  assert.equal(path.resolve(PLUGIN_DIR, pkg.dsh.bundle.patch), path.join(PLUGIN_DIR, 'cordis.patch.yml'))
  for (const entry of pkg.files) {
    assert.ok(fs.existsSync(path.join(PLUGIN_DIR, entry)), `files entry exists: ${entry}`)
  }
})

test('engines.dsh range includes 0.2.1-rc.5 and excludes older prereleases and 0.3.0', () => {
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.1-rc.5'), true)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.1-rc.6'), true)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.1'), true)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.99'), true)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.1-rc.4'), false)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.2.0'), false)
  assert.equal(satisfiesRange(pkg.engines.dsh, '0.3.0'), false)
})

test('cordis.patch.yml is a top-level insert row following the pinned shape', () => {
  const lines = patchText.split(/\r?\n/)
  const firstContentLine = lines.find((line) => line.trim() !== '' && !line.trim().startsWith('#'))
  assert.match(firstContentLine ?? '', /^-\s+insert:\s*$/, 'top-level YAML array item is an insert row')

  const contentLines = lines.filter((line) => line.trim() !== '' && !line.trim().startsWith('#'))
  assert.equal(contentLines.length, 4, 'insert header plus exactly id, name and config for the single row')
  const [, rowIdLine, nameLine, configLine] = contentLines
  assert.match(rowIdLine, /^\s+-\s+id:\s*aios-artifact-inspector\s*$/)
  assert.match(nameLine, /^\s+name:\s*['"]?dsh-aios-artifact-inspector['"]?\s*$/)
  assert.match(configLine, /^\s+config:\s*\{\s*\}\s*$/)
  assert.ok(!/^\s*disabled:\s*true\s*$/m.test(patchText), 'row is not disabled')
  assert.equal((contentLines[0].match(/insert/) ?? []).length, 1)
  assert.equal((patchText.match(/^\s+-\s+id:/gm) ?? []).length, 1, 'exactly one inserted row')

  // The inserted row's `name` is the package name, so the Loader resolves it from the
  // profile's node_modules (or the installation); the bundle patch is referenced by
  // package.json's dsh.bundle.patch.
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
})

test('lib/index.js is plain ESM using Node builtins only', () => {
  const specifiers = [...entrySource.matchAll(/^\s*import\s[^\n]*?from\s+['"]([^'"]+)['"]/gm)].map((match) => match[1])
  assert.deepEqual(specifiers.sort(), ['node:fs', 'node:os', 'node:path'])
  assert.ok(!/\brequire\s*\(/.test(entrySource), 'no CommonJS require')
  for (const banned of ['node:http', 'node:https', 'node:net', 'node:child_process', 'writeFile', 'appendFile', 'mkdir', 'rmSync', 'unlink', 'createWriteStream']) {
    assert.ok(!entrySource.includes(banned), `read-only plugin must not reference ${banned}`)
  }
})

// ---------------------------------------------------------------------------
// Export shape and registration / cleanup
// ---------------------------------------------------------------------------
test('host entry exports name, inject and apply as a Cordis host plugin', () => {
  assert.equal(plugin.name, 'dsh-aios-artifact-inspector')
  assert.equal(plugin.name, pkg.name)
  assert.ok(Array.isArray(plugin.inject))
  assert.deepEqual(plugin.inject, [])
  assert.equal(typeof plugin.apply, 'function')
  assert.equal(plugin.apply.length, 1, 'apply(ctx, config = {}) has one required parameter')
  assert.equal(plugin.COMMAND_NAME, 'aios-artifacts')
  assert.equal(plugin.ARTIFACT_SCHEMA, 'aios.container-artifact/1')
})

test('apply registers /aios-artifacts through optional inject and cleanup removes it', async (t) => {
  const dir = makeTempDir(t)
  const ledgerPath = writeLedger(dir, [REVISION_1, REVISION_2])
  const fake = makeFakeCtx()

  assert.doesNotThrow(() => plugin.apply(fake.ctx, { artifactFile: ledgerPath }))
  assert.deepEqual(fake.injectCalls, [['commands']], 'commands is injected optionally by name')
  assert.deepEqual([...fake.registered.keys()], ['aios-artifacts'])
  const definition = fake.registered.get('aios-artifacts')
  assert.equal(definition.name, 'aios-artifacts')
  assert.equal(typeof definition.description, 'string')
  assert.ok(definition.description.length > 0)
  assert.equal(typeof definition.handler, 'function')
  assert.equal(fake.effects.length, 1)
  assert.match(fake.effects[0].label, /dsh-aios-artifact-inspector: \/aios-artifacts/)

  const result = await definition.handler({ rawInput: '', attachments: [], signal: new AbortController().signal })
  assert.deepEqual(Object.keys(result).sort(), ['kind', 'text'])
  assert.equal(result.kind, 'success')
  assert.match(result.text, /2 revision\(s\), 1 container\(s\)/)
  assert.ok(result.text.includes('cnt_fixture01 r2 | stage S1:active | gate G1:in-progress'))

  fake.runEffects()
  assert.equal(fake.registered.size, 0, 'effect disposer unregisters the command')
})

test('apply falls back to the inject callback disposer when ctx.effect is unavailable', () => {
  const fake = makeFakeCtx({ withEffect: false })
  assert.doesNotThrow(() => plugin.apply(fake.ctx, {}))
  assert.deepEqual([...fake.registered.keys()], ['aios-artifacts'])
  assert.equal(fake.effects.length, 0)
  const returned = fake.returnedFromInject()
  assert.equal(typeof returned, 'function', 'inject callback returns the register disposer')
  returned()
  assert.equal(fake.registered.size, 0, 'returned disposer unregisters the command')
})

test('apply stays healthy when commands is unavailable or registration fails', () => {
  // (a) inject callback receives a scope without a commands service.
  const noService = makeFakeCtx({ commandsAvailable: false })
  assert.doesNotThrow(() => plugin.apply(noService.ctx, {}))
  assert.deepEqual(noService.injectCalls, [['commands']])
  assert.equal(noService.registered.size, 0)
  assert.equal(noService.effects.length, 0)

  // (b) commands.register throws (e.g. duplicate name in the same scope).
  const failing = makeFakeCtx({ registerThrows: true })
  assert.doesNotThrow(() => plugin.apply(failing.ctx, {}))
  assert.equal(failing.registered.size, 0)
  assert.equal(failing.effects.length, 0)

  // (c) a minimal context with no inject and no commands service.
  assert.doesNotThrow(() => plugin.apply({}, {}))
  assert.doesNotThrow(() => plugin.apply(undefined, {}))

  // (d) ctx.inject itself throws.
  const throwing = {
    inject() {
      throw new Error('simulated inject failure')
    },
  }
  assert.doesNotThrow(() => plugin.apply(throwing, {}))
})

// ---------------------------------------------------------------------------
// Command handler: summary, missing file, malformed lines, read-only
// ---------------------------------------------------------------------------
test('handler summarizes latest revision per container from a temp fixture ledger', async (t) => {
  const dir = makeTempDir(t)
  const ledgerPath = writeLedger(dir, [REVISION_1, REVISION_2])
  const beforeContent = fs.readFileSync(ledgerPath, 'utf8')
  const beforeEntries = fs.readdirSync(dir).sort()
  const fake = makeFakeCtx()
  plugin.apply(fake.ctx, { artifactFile: ledgerPath })
  const definition = fake.registered.get('aios-artifacts')

  assert.equal(typeof definition.handler, 'function')
  const result = await definition.handler({})
  assert.equal(result.kind, 'success')
  assert.equal(typeof result.text, 'string')
  const lines = result.text.split('\n')
  assert.deepEqual(lines, [
    `AIOS container artifacts (read-only): ${ledgerPath}`,
    '2 revision(s), 1 container(s); latest revision per container:',
    '- cnt_fixture01 r2 | stage S1:active | gate G1:in-progress | role repo-container (candidate) | digest a1b2c3d4',
  ])
  assert.ok(!result.text.includes('r1 |'), 'older revision is not listed')
  assert.ok(!result.text.includes('9155d8b9'), 'older revision digest is not listed')
  assert.ok(!result.text.includes('Warning'), 'no warning for a clean ledger')
  assert.ok(result.text.length < 500, 'summary stays compact')

  // Read-only: the ledger content and directory entries are untouched.
  assert.equal(fs.readFileSync(ledgerPath, 'utf8'), beforeContent)
  assert.deepEqual(fs.readdirSync(dir).sort(), beforeEntries)
  fake.runEffects()
})

test('latest revision per container picks the highest revision and sorts by container', () => {
  const a1 = makeRecord({ containerId: 'cnt_alpha', revision: 1, stage: 'S0', stageStatus: 'pending', gate: { id: 'G0', status: 'pending' } })
  const a2 = makeRecord({ containerId: 'cnt_alpha', revision: 2, stage: 'S2', stageStatus: 'active', gate: { id: 'G2', status: 'in-progress' }, digest: '2222aaaa' + '0'.repeat(56) })
  const b3 = makeRecord({ containerId: 'cnt_beta', revision: 3, stage: 'S3', stageStatus: 'active', gate: { id: 'G3', status: 'in-progress' }, role: { shape: 'container', confidence: 'unclassified' }, digest: '3333bbbb' + '0'.repeat(56) })
  const b1 = makeRecord({ containerId: 'cnt_beta', revision: 1, stage: 'S0', stageStatus: 'pending', gate: { id: 'G0', status: 'pending' } })

  // Out of order: r2 before r1 for alpha, and beta r3 before beta r1.
  const latest = plugin.latestRevisions([a2, a1, b3, b1])
  assert.deepEqual(latest.map((record) => `${record.containerId} r${record.revision}`), ['cnt_alpha r2', 'cnt_beta r3'])

  const ledger = {
    file: path.join('C:', 'tmp', 'container-artifacts.jsonl'),
    state: 'ok',
    records: [a2, a1, b3, b1],
    malformed: [],
  }
  const lines = plugin.formatSummary(ledger).split('\n')
  assert.equal(lines[1], '4 revision(s), 2 container(s); latest revision per container:')
  assert.equal(lines[2], '- cnt_alpha r2 | stage S2:active | gate G2:in-progress | role repo-container (candidate) | digest 2222aaaa')
  assert.equal(lines[3], '- cnt_beta r3 | stage S3:active | gate G3:in-progress | role container (unclassified) | digest 3333bbbb')
})

test('handler reports a missing ledger as success text and never creates it', async (t) => {
  const dir = makeTempDir(t)
  const missingDir = path.join(dir, 'not-created')
  const missingFile = path.join(missingDir, 'container-artifacts.jsonl')
  const fake = makeFakeCtx()
  plugin.apply(fake.ctx, { artifactFile: missingFile })
  const definition = fake.registered.get('aios-artifacts')

  let result
  assert.doesNotThrow(() => {
    result = definition.handler({})
  })
  assert.equal(result.kind, 'success')
  assert.deepEqual(Object.keys(result).sort(), ['kind', 'text'])
  assert.ok(result.text.includes(`No container artifact ledger found at this path`))
  assert.ok(result.text.includes(missingFile))
  assert.ok(result.text.includes('read-only'))
  assert.equal(fs.existsSync(missingFile), false, 'missing ledger file is not created')
  assert.equal(fs.existsSync(missingDir), false, 'missing ledger directory is not created')
  fake.runEffects()
})

test('handler reports malformed lines without throwing and still summarizes valid ones', async (t) => {
  const dir = makeTempDir(t)
  const ledgerPath = path.join(dir, 'container-artifacts.jsonl')
  const lines = [
    JSON.stringify(REVISION_1),
    '{"schema":"aios.container-artifact/1","containerId":"cnt_broken",', // line 2: invalid JSON
    '[]', // line 3: not a JSON object
    '{"containerId":"","revision":1}', // line 4: missing containerId
    '{"containerId":"cnt_missing_revision"}', // line 5: missing revision (4th malformed, omitted from details)
    JSON.stringify(REVISION_2),
  ]
  fs.writeFileSync(ledgerPath, `${lines.join('\n')}\n`, 'utf8')
  const fake = makeFakeCtx()
  plugin.apply(fake.ctx, { artifactFile: ledgerPath })
  const definition = fake.registered.get('aios-artifacts')

  let result
  assert.doesNotThrow(() => {
    result = definition.handler({})
  })
  assert.equal(result.kind, 'success')
  assert.equal(result.text.split('\n')[0], `AIOS container artifacts (read-only): ${ledgerPath}`)
  assert.equal(result.text.split('\n')[1], '2 revision(s), 1 container(s); latest revision per container:')
  assert.ok(result.text.includes('- cnt_fixture01 r2 | stage S1:active | gate G1:in-progress | role repo-container (candidate) | digest a1b2c3d4'))
  assert.ok(result.text.includes('Warning: skipped 4 malformed line(s)'))
  assert.ok(result.text.includes('line 2: invalid JSON'))
  assert.ok(result.text.includes('line 3: not a JSON object'))
  assert.ok(result.text.includes('line 4: missing containerId'))
  assert.ok(result.text.includes('+1 more'), 'malformed detail list is capped compactly')
  assert.ok(!result.text.includes('line 5:'), '4th malformed line is counted but not detailed')
  fake.runEffects()
})

test('handler returns success text for an empty ledger, an all-malformed ledger, and an unreadable path', async (t) => {
  const dir = makeTempDir(t)
  const fake = makeFakeCtx()

  const emptyPath = path.join(dir, 'empty.jsonl')
  fs.writeFileSync(emptyPath, '\n\n', 'utf8')
  plugin.apply(fake.ctx, { artifactFile: emptyPath })
  let result = fake.registered.get('aios-artifacts').handler({})
  assert.equal(result.kind, 'success')
  assert.ok(result.text.includes('No container artifact revisions recorded (0 revision(s), 0 container(s)).'))
  assert.ok(!result.text.includes('Warning'))
  fake.runEffects()

  const garbagePath = path.join(dir, 'garbage.jsonl')
  fs.writeFileSync(garbagePath, 'not json at all\n', 'utf8')
  const fake2 = makeFakeCtx()
  plugin.apply(fake2.ctx, { artifactFile: garbagePath })
  result = fake2.registered.get('aios-artifacts').handler({})
  assert.equal(result.kind, 'success')
  assert.ok(result.text.includes('No container artifact revisions recorded (0 revision(s), 0 container(s)).'))
  assert.ok(result.text.includes('Warning: skipped 1 malformed line(s) (line 1: invalid JSON).'))
  fake2.runEffects()

  const missingRevisionPath = path.join(dir, 'missing-revision.jsonl')
  fs.writeFileSync(missingRevisionPath, '{"containerId":"cnt_missing_revision"}\n', 'utf8')
  const fake2b = makeFakeCtx()
  plugin.apply(fake2b.ctx, { artifactFile: missingRevisionPath })
  result = fake2b.registered.get('aios-artifacts').handler({})
  assert.equal(result.kind, 'success')
  assert.ok(result.text.includes('Warning: skipped 1 malformed line(s) (line 1: missing or invalid revision).'))
  fake2b.runEffects()

  // A directory where a file is expected makes readFileSync throw; the handler still succeeds.
  const directoryAsLedger = path.join(dir, 'ledger-dir')
  fs.mkdirSync(directoryAsLedger)
  const fake3 = makeFakeCtx()
  plugin.apply(fake3.ctx, { artifactFile: directoryAsLedger })
  result = fake3.registered.get('aios-artifacts').handler({})
  assert.equal(result.kind, 'success')
  assert.ok(result.text.includes('Could not read the container artifact ledger:'))
  assert.ok(result.text.endsWith('.'))
  fake3.runEffects()
})

// ---------------------------------------------------------------------------
// Ledger path resolution order
// ---------------------------------------------------------------------------
test('ledger path resolution order: config.artifactFile, AIOS_CONTAINER_ARTIFACTS, DSH_HOME, homedir', () => {
  const dshHome = path.join(os.tmpdir(), 'dsh-home-resolution')
  const home = path.join(os.tmpdir(), 'fake-user-home')
  const defaultFromDshHome = path.resolve(path.join(dshHome, 'aios', 'container-artifacts.jsonl'))
  const defaultFromHomedir = path.resolve(path.join(home, '.dsh', 'aios', 'container-artifacts.jsonl'))

  // 1. non-empty config.artifactFile wins over everything.
  assert.equal(
    plugin.resolveArtifactFile({ artifactFile: 'custom/config-ledger.jsonl' }, { AIOS_CONTAINER_ARTIFACTS: 'env/ledger.jsonl', DSH_HOME: dshHome }, home),
    path.resolve('custom/config-ledger.jsonl'),
  )
  // 2. env override wins over DSH_HOME / homedir.
  assert.equal(
    plugin.resolveArtifactFile({}, { AIOS_CONTAINER_ARTIFACTS: 'env/ledger.jsonl', DSH_HOME: dshHome }, home),
    path.resolve('env/ledger.jsonl'),
  )
  // 3. DSH_HOME default.
  assert.equal(plugin.resolveArtifactFile({}, { DSH_HOME: dshHome }, home), defaultFromDshHome)
  // 4. homedir/.dsh default when DSH_HOME is absent.
  assert.equal(plugin.resolveArtifactFile({}, {}, home), defaultFromHomedir)

  // Empty / whitespace-only overrides are ignored, not treated as paths.
  assert.equal(plugin.resolveArtifactFile({ artifactFile: '   ' }, { AIOS_CONTAINER_ARTIFACTS: 'env/ledger.jsonl' }, home), path.resolve('env/ledger.jsonl'))
  assert.equal(plugin.resolveArtifactFile({ artifactFile: '' }, { AIOS_CONTAINER_ARTIFACTS: '  ', DSH_HOME: dshHome }, home), defaultFromDshHome)
  assert.equal(plugin.resolveArtifactFile({ artifactFile: 42 }, { DSH_HOME: dshHome }, home), defaultFromDshHome)
})

test('handler reads the DSH_HOME default and the environment override without config', async (t) => {
  const root = makeTempDir(t)
  const dshHome = path.join(root, 'isolated-dsh-home')
  const defaultLedger = path.join(dshHome, 'aios', 'container-artifacts.jsonl')
  fs.mkdirSync(path.dirname(defaultLedger), { recursive: true })
  fs.writeFileSync(defaultLedger, `${JSON.stringify(REVISION_1)}\n`, 'utf8')
  const envLedger = path.join(root, 'env-override.jsonl')
  fs.writeFileSync(envLedger, `${JSON.stringify(REVISION_2)}\n`, 'utf8')
  const homedir = path.join(root, 'unused-home')

  const fromDshHome = await plugin.runArtifactSummary({ config: {}, env: { DSH_HOME: dshHome }, homedir })
  assert.equal(fromDshHome.kind, 'success')
  assert.ok(fromDshHome.text.includes(`AIOS container artifacts (read-only): ${defaultLedger}`))
  assert.ok(fromDshHome.text.includes('1 revision(s), 1 container(s); latest revision per container:'))
  assert.ok(fromDshHome.text.includes('- cnt_fixture01 r1 | stage S0:pending | gate G0:pending | role repo-container (candidate) | digest 9155d8b9'))

  const fromEnv = await plugin.runArtifactSummary({
    config: {},
    env: { AIOS_CONTAINER_ARTIFACTS: envLedger, DSH_HOME: dshHome },
    homedir,
  })
  assert.equal(fromEnv.kind, 'success')
  assert.ok(fromEnv.text.includes(`AIOS container artifacts (read-only): ${envLedger}`))
  assert.ok(fromEnv.text.includes('- cnt_fixture01 r2 | stage S1:active | gate G1:in-progress'))

  // Handler invoked through apply without config: the env override and DSH_HOME are read
  // from the process environment at invocation time. Save/restore the process env so the
  // test never depends on (or leaves behind) the ambient DSH_HOME / AIOS_CONTAINER_ARTIFACTS.
  const savedDshHome = process.env.DSH_HOME
  const savedArtifacts = process.env.AIOS_CONTAINER_ARTIFACTS
  try {
    process.env.AIOS_CONTAINER_ARTIFACTS = envLedger
    delete process.env.DSH_HOME
    const fakeEnv = makeFakeCtx()
    plugin.apply(fakeEnv.ctx, {})
    const envResult = fakeEnv.registered.get('aios-artifacts').handler({})
    assert.equal(envResult.kind, 'success')
    assert.ok(envResult.text.includes(`AIOS container artifacts (read-only): ${envLedger}`))
    assert.ok(envResult.text.includes('- cnt_fixture01 r2 | stage S1:active | gate G1:in-progress'))
    fakeEnv.runEffects()

    delete process.env.AIOS_CONTAINER_ARTIFACTS
    process.env.DSH_HOME = dshHome
    const fakeDefault = makeFakeCtx()
    plugin.apply(fakeDefault.ctx, {})
    const defaultResult = fakeDefault.registered.get('aios-artifacts').handler({})
    assert.equal(defaultResult.kind, 'success')
    assert.ok(defaultResult.text.includes(`AIOS container artifacts (read-only): ${defaultLedger}`))
    assert.ok(defaultResult.text.includes('- cnt_fixture01 r1 | stage S0:pending | gate G0:pending'))
    fakeDefault.runEffects()
  } finally {
    if (savedDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = savedDshHome
    if (savedArtifacts === undefined) delete process.env.AIOS_CONTAINER_ARTIFACTS
    else process.env.AIOS_CONTAINER_ARTIFACTS = savedArtifacts
  }
})
