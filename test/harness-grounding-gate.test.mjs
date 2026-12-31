// Tests for scripts/harness-grounding-gate.mjs.
// Node builtins only; no network. Run: node --test test/harness-grounding-gate.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  MAP_REL,
  SNAPSHOT_REL,
  PROVENANCE_REL,
  PINNED_DSH,
  enumerateSchemaPaths,
  parsePinnedSnapshot,
  normalizeText,
  isRepoRelativePath,
  containsHostPath,
  runGate,
} from '../scripts/harness-grounding-gate.mjs'

const TEST_DIR = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(TEST_DIR, '..')
const GATE_SCRIPT = join(REPO_ROOT, 'scripts', 'harness-grounding-gate.mjs')
const SCHEMA_DIR = 'spec/schemas/aios-plugin-distribution'
const MANIFEST_REL = 'plans/aios-plugin-distribution.manifest.json'

function runCli(args, options = {}) {
  const result = spawnSync(process.execPath, [GATE_SCRIPT, ...args], {
    cwd: options.cwd || REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...(options.env || {}) },
  })
  let json = null
  try { json = result.stdout && result.stdout.trim().startsWith('{') ? JSON.parse(result.stdout) : null } catch (error) { json = null }
  return { status: result.status, stdout: result.stdout || '', stderr: result.stderr || '', json }
}

/** Copy the real gate inputs + AIOS citation sources into a throwaway root. */
function makeRepoFixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'aios-grounding-repo-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync(join(REPO_ROOT, SCHEMA_DIR), join(dir, SCHEMA_DIR), { recursive: true })
  cpSync(join(REPO_ROOT, 'research', 'aios-plugin-distribution'), join(dir, 'research', 'aios-plugin-distribution'), { recursive: true })
  for (const rel of ['lib/containers.js', 'lib/github-pins.js', 'lib/watchdog-policy.js', 'index.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    cpSync(join(REPO_ROOT, rel), join(dir, rel))
  }
  if (existsSync(join(REPO_ROOT, MANIFEST_REL))) {
    mkdirSync(join(dir, 'plans'), { recursive: true })
    cpSync(join(REPO_ROOT, MANIFEST_REL), join(dir, MANIFEST_REL))
  }
  return dir
}

function readMap(dir) {
  return JSON.parse(readFileSync(join(dir, MAP_REL), 'utf8'))
}
function writeMap(dir, map) {
  writeFileSync(join(dir, MAP_REL), JSON.stringify(map, null, 2) + '\n', 'utf8')
}
function readJson(dir, rel) {
  return JSON.parse(readFileSync(join(dir, rel), 'utf8'))
}
function writeJson(dir, rel, value) {
  writeFileSync(join(dir, rel), JSON.stringify(value, null, 2) + '\n', 'utf8')
}

function expectFailure(result, pattern) {
  assert.equal(result.status, 1, `expected exit 1; stdout:\n${result.stdout}\nstderr:\n${result.stderr}`)
  assert.ok(result.json, 'expected JSON output')
  assert.equal(result.json.pass, false)
  const all = result.json.failures.join('\n')
  assert.match(all, pattern)
}

function gitAvailable() {
  try {
    execFileSync('git', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return true
  } catch (error) {
    return false
  }
}

function initGitRepo(dir) {
  execFileSync('git', ['init', '-q'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
  execFileSync('git', ['-c', 'user.email=fixture@example.invalid', '-c', 'user.name=Grounding Fixture', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'fixture'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

const FIXTURE_SCHEMAS = {
  'container-record.schema.json': {
    $id: 'https://local.aios/schemas/aios-plugin-distribution/container-record.schema.json',
    type: 'object',
    properties: { sessionId: { type: 'string' } },
    additionalProperties: false,
  },
  'containers-document.schema.json': {
    $id: 'https://local.aios/schemas/aios-plugin-distribution/containers-document.schema.json',
    type: 'object',
    properties: { version: { const: 1 } },
    additionalProperties: false,
  },
  'connection-oauth.schema.json': {
    $id: 'https://local.aios/schemas/aios-plugin-distribution/connection-oauth.schema.json',
    type: 'object',
    properties: { name: { type: 'string' } },
    additionalProperties: false,
  },
}

const FIXTURE_DSH_FILE = 'packages/fixture/src/identity.ts'
const FIXTURE_DSH_LINES = [
  '// fixture identity for the grounding gate self-test',
  'export interface FixtureIdentity {',
  '  readonly id: SessionId',
  '}',
]
const FIXTURE_AIOS_SOURCE = 'lib/fixture.js'
const FIXTURE_AIOS_LINES = [
  "export const FIXTURE = 'aios.fixture/1'",
  'export function fixtureDoc() { return { version: 1 } }',
]

/**
 * Build a tiny self-contained repo + git checkout whose schema paths, snapshot,
 * provenance and source lines are consistent. Returns { root, source, head }.
 */
function makeSyntheticFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'aios-grounding-synth-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'pinned-dsh')
  mkdirSync(join(root, SCHEMA_DIR), { recursive: true })
  mkdirSync(join(root, 'research', 'aios-plugin-distribution', 'pinned'), { recursive: true })
  mkdirSync(join(root, 'lib'), { recursive: true })
  mkdirSync(join(source, dirname(FIXTURE_DSH_FILE)), { recursive: true })
  for (const [file, schema] of Object.entries(FIXTURE_SCHEMAS)) writeJson(join(root, SCHEMA_DIR), file, schema)
  writeFileSync(join(root, FIXTURE_AIOS_SOURCE), FIXTURE_AIOS_LINES.join('\n') + '\n', 'utf8')
  writeFileSync(join(source, FIXTURE_DSH_FILE), FIXTURE_DSH_LINES.join('\n') + '\n', 'utf8')
  const head = initGitRepo(source)

  const aiosCite = (symbol) => ({ source: FIXTURE_AIOS_SOURCE, locator: `${FIXTURE_AIOS_SOURCE}:1-2`, symbol, quote: FIXTURE_AIOS_LINES[0] })
  const entries = [
    {
      path: 'container-record.schema.json#',
      schema: 'container-record',
      parameter: '<document root>',
      kind: 'object',
      classification: 'aios-extension',
      component: 'Fixture container record',
      aios: aiosCite('FIXTURE'),
      rationale: 'Fixture AIOS object for the strict-source self-test.',
    },
    {
      path: 'container-record.schema.json#/properties/sessionId',
      schema: 'container-record',
      parameter: 'sessionId',
      kind: 'field',
      classification: 'dsh-contract',
      component: 'Fixture identity',
      dsh: {
        component: 'Fixture identity',
        package: '@fixture/dsh',
        path: FIXTURE_DSH_FILE,
        lines: [3, 3],
        symbol: 'FixtureIdentity.id',
        quote: 'readonly id: SessionId',
        pin: head,
      },
      aios: aiosCite('FIXTURE'),
      rationale: 'Fixture DSH-contract field for the strict-source self-test.',
    },
    {
      path: 'containers-document.schema.json#',
      schema: 'containers-document',
      parameter: '<document root>',
      kind: 'object',
      classification: 'aios-extension',
      component: 'Fixture containers document',
      aios: aiosCite('FIXTURE'),
      rationale: 'Fixture AIOS object for the strict-source self-test.',
    },
    {
      path: 'containers-document.schema.json#/properties/version',
      schema: 'containers-document',
      parameter: 'version',
      kind: 'enum',
      classification: 'aios-extension',
      component: 'Fixture document version',
      aios: aiosCite('fixtureDoc'),
      rationale: 'Fixture AIOS enum for the strict-source self-test.',
    },
    {
      path: 'connection-oauth.schema.json#',
      schema: 'connection-oauth',
      parameter: '<document root>',
      kind: 'object',
      classification: 'aios-extension',
      component: 'Fixture connection record',
      aios: aiosCite('FIXTURE'),
      rationale: 'Fixture AIOS object for the strict-source self-test.',
    },
    {
      path: 'connection-oauth.schema.json#/properties/name',
      schema: 'connection-oauth',
      parameter: 'name',
      kind: 'field',
      classification: 'aios-extension',
      component: 'Fixture connection name',
      aios: aiosCite('FIXTURE'),
      rationale: 'Fixture AIOS field for the strict-source self-test.',
    },
  ]
  mkdirSync(join(root, 'research', 'aios-plugin-distribution', 'pinned'), { recursive: true })
  writeJson(root, MAP_REL, {
    schemaVersion: '1.0',
    planId: 'aios-plugin-distribution',
    pinnedDsh: {
      repo: PINNED_DSH.repo,
      tag: PINNED_DSH.tag,
      version: PINNED_DSH.version,
      commit: head,
      sourceSnapshot: SNAPSHOT_REL,
    },
    schemas: [
      { schema: 'container-record', file: 'container-record.schema.json' },
      { schema: 'containers-document', file: 'containers-document.schema.json' },
      { schema: 'connection-oauth', file: 'connection-oauth.schema.json' },
    ],
    classificationRules: { dshContract: 'fixture', aiosExtension: 'fixture', enumeration: 'fixture' },
    coverage: { total: 6, dshContract: 1, aiosExtension: 5 },
    entries,
  })
  const snapshot = [
    '# Pinned DSH evidence snapshot — fixture',
    '',
    `- Repo: \`${PINNED_DSH.repo}\``,
    `- Tag: \`${PINNED_DSH.tag}\``,
    `- Version: \`${PINNED_DSH.version}\``,
    `- Commit: \`${head}\``,
    `- Snapshot: \`${SNAPSHOT_REL}\``,
    '',
    '## Excerpts',
    '',
    `### E01 \`${FIXTURE_DSH_FILE}:1-4\``,
    '- package: `@fixture/dsh`',
    '- symbol: `FixtureIdentity`',
    '- note: fixture identity',
    '',
    '```ts',
    ...FIXTURE_DSH_LINES,
    '```',
    '',
  ].join('\n')
  writeFileSync(join(root, SNAPSHOT_REL), snapshot, 'utf8')
  writeJson(root, PROVENANCE_REL, {
    schemaVersion: '1.0',
    planId: 'aios-plugin-distribution',
    sources: [{
      id: 'SRC-DSH-040',
      type: 'source-repo',
      title: 'Fixture pinned source',
      path: SNAPSHOT_REL,
      repo: PINNED_DSH.repo,
      version: PINNED_DSH.version,
      tag: PINNED_DSH.tag,
      commit: head,
      readAt: '2026-12-31',
    }],
    entries: [{
      id: 'CON-CONTAINER-DSH-GROUNDING',
      kind: 'constraint',
      claim: 'fixture grounding entry',
      status: 'VERIFIED',
      sourceRef: 'SRC-DSH-040',
      locator: 'research/aios-plugin-distribution/container-dsh-grounding.json',
      evidenceRef: MAP_REL,
    }],
  })
  return { root, source, head }
}

// ---------------------------------------------------------------------------
// 1. Real repository + portable behaviour
// ---------------------------------------------------------------------------

test('real repository passes the gate in portable mode with full coverage', () => {
  const result = runCli(['--json'])
  assert.equal(result.status, 0, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`)
  assert.ok(result.json, 'JSON report parses')
  const report = result.json
  assert.equal(report.pass, true)
  assert.deepEqual(report.failures, [])
  assert.equal(report.mode.portable, true)
  assert.equal(report.mode.strictSource, false)
  assert.equal(report.mode.source, null)
  assert.equal(report.counts.schemaPaths, 119)
  assert.equal(report.counts.entries, 119)
  assert.equal(report.counts.dshContract, 18)
  assert.equal(report.counts.aiosExtension, 101)
  assert.equal(report.counts.snapshotExcerpts, 31)
  assert.equal(report.counts.components, 8)
  assert.equal(report.counts.runtimeBindings, 6)
  assert.equal(report.pinnedDsh.commit, 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc')
  assert.equal(report.pinnedDsh.version, '0.4.0-rc.1')
  assert.ok(report.checks.every((check) => check.ok))
  // No absolute host path leaks from the report.
  assert.equal(containsHostPath(result.stdout), false)
  assert.equal(report.mode.root, '<workspace-root>')
})

test('exported enumerator yields the expected per-schema path counts and kinds', () => {
  const expected = {
    'container-record.schema.json': 82,
    'containers-document.schema.json': 14,
    'connection-oauth.schema.json': 23,
  }
  for (const [file, count] of Object.entries(expected)) {
    const schema = JSON.parse(readFileSync(join(REPO_ROOT, SCHEMA_DIR, file), 'utf8'))
    const paths = enumerateSchemaPaths(schema, file)
    assert.equal(paths.length, count, file)
    assert.equal(paths[0].path, file + '#')
    assert.equal(paths[0].kind, 'object')
  }
  const snapshot = parsePinnedSnapshot(readFileSync(join(REPO_ROOT, SNAPSHOT_REL), 'utf8'))
  assert.equal(snapshot.excerpts.length, 31)
  assert.equal(snapshot.pin.commit, 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc')
  assert.equal(snapshot.pin.version, '0.4.0-rc.1')
  assert.equal(normalizeText('a  \r\nb\t\r\n'), 'a\nb')
  assert.equal(isRepoRelativePath('packages/core/tools/src/index.ts'), true)
  assert.equal(isRepoRelativePath('/abs/path.ts'), false)
  assert.equal(isRepoRelativePath('packages/../escape.ts'), false)
  assert.equal(containsHostPath('no host path here'), false)
  assert.equal(containsHostPath(['C:', 'host', 'file.ts'].join('/')), true)
})

test('a copied workspace root passes portable mode without any DSH checkout', (t) => {
  const dir = makeRepoFixture(t)
  const result = runCli(['--root', dir, '--json'])
  assert.equal(result.status, 0, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`)
  assert.equal(result.json.pass, true)
  assert.equal(result.json.counts.entries, 119)
})

// ---------------------------------------------------------------------------
// 2. Fail-closed coverage, classification and sourcing
// ---------------------------------------------------------------------------

test('missing schema field coverage fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const removed = map.entries.splice(0, 1)[0]
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, new RegExp('uncovered schema path: ' + removed.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  const coverageCheck = result.json.checks.find((check) => check.id === 'coverage.complete')
  assert.ok(coverageCheck && coverageCheck.ok === false, 'coverage.complete check must fail')
})

test('duplicate and non-existent schema paths fail', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const duplicate = JSON.parse(JSON.stringify(map.entries[0]))
  map.entries.push(duplicate)
  const ghost = JSON.parse(JSON.stringify(map.entries[1]))
  ghost.path = 'container-record.schema.json#/properties/ghost'
  ghost.parameter = 'ghost'
  map.entries.push(ghost)
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /duplicate map entry for path/)
  assert.ok(result.json.failures.some((line) => line.includes('non-existent schema path')))
})

test('unknown classification fails closed', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  map.entries[0].classification = 'probably-dsh'
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /classification must be one of dsh-contract\|aios-extension/)
})

test('dsh-contract with no DSH citation fails and aios-extension with no AIOS citation fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const dshEntry = map.entries.find((entry) => entry.classification === 'dsh-contract')
  delete dshEntry.dsh
  const aiosEntry = map.entries.find((entry) => entry.classification === 'aios-extension')
  delete aiosEntry.aios
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /dsh-contract entry requires a pinned dsh citation/)
  assert.ok(result.json.failures.some((line) => line.includes('aios-extension entry requires an aios source citation')))
})

test('AIOS-extension with a missing source file fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const entry = map.entries.find((item) => item.classification === 'aios-extension' && item.aios)
  entry.aios.source = 'lib/does-not-exist-grounding.js'
  entry.aios.locator = 'lib/does-not-exist-grounding.js:1-1'
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /aios\.source file does not exist: lib\/does-not-exist-grounding\.js/)
})

test('AIOS-extension with a quote absent from its cited AIOS lines fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const entry = map.entries.find((item) => item.classification === 'aios-extension' && item.aios && item.aios.source === 'lib/containers.js')
  entry.aios.quote = 'this sentence is not present in the cited AIOS source lines'
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /aios\.quote is not present verbatim in lib\/containers\.js/)
})

// ---------------------------------------------------------------------------
// 3. Pin, provenance and snapshot tampering
// ---------------------------------------------------------------------------

test('wrong pinned commit fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  map.pinnedDsh.commit = 'b'.repeat(40)
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /pinnedDsh\.commit must equal a27af8b2726eccfcbdbffc1c79b5100248bb81bc/)
})

test('wrong pinned version fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  map.pinnedDsh.version = '0.4.0'
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /pinnedDsh\.version must equal 0\.4\.0-rc\.1/)
})

test('provenance SRC-DSH-040 pin mismatch fails', (t) => {
  const dir = makeRepoFixture(t)
  const provenance = readJson(dir, PROVENANCE_REL)
  const source = provenance.sources.find((item) => item.id === 'SRC-DSH-040')
  source.commit = 'c'.repeat(40)
  writeJson(dir, PROVENANCE_REL, provenance)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /provenance SRC-DSH-040\.commit must equal a27af8b2726eccfcbdbffc1c79b5100248bb81bc/)
})

test('tampered pinned snapshot fails DSH quote verification', (t) => {
  const dir = makeRepoFixture(t)
  const snapshotPath = join(dir, SNAPSHOT_REL)
  const original = readFileSync(snapshotPath, 'utf8')
  const tampered = original.replace('Current domain format version; reads enforce it according to the selected layout.', 'Altered domain format version; the snapshot was edited.')
  assert.notEqual(tampered, original, 'tamper target exists in snapshot')
  writeFileSync(snapshotPath, tampered, 'utf8')
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /dsh\.quote is not present verbatim in the pinned snapshot excerpt/)
})

test('tampered DSH quote in the map fails', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const entry = map.entries.find((item) => item.classification === 'dsh-contract' && item.dsh && item.dsh.path.includes('mcp-client'))
  entry.dsh.quote = 'this exact sentence is not present in the pinned DSH source'
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /dsh\.quote is not present verbatim in the pinned snapshot excerpt/)
})

test('an absolute host path in dsh.path fails closed', (t) => {
  const dir = makeRepoFixture(t)
  const map = readMap(dir)
  const entry = map.entries.find((item) => item.classification === 'dsh-contract' && item.dsh)
  entry.dsh.path = ['C:', 'pinned', 'packages', 'fixture', 'src', 'identity.ts'].join('/')
  writeMap(dir, map)
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /grounding map must not contain absolute host paths/)
  assert.ok(result.json.failures.some((line) => line.includes('dsh.path must be a package-relative repo path')))
})

// ---------------------------------------------------------------------------
// 4. Manifest declared pin (read defensively)
// ---------------------------------------------------------------------------

test('manifest declared pin mismatch fails when present', (t) => {
  const dir = makeRepoFixture(t)
  mkdirSync(join(dir, 'plans'), { recursive: true })
  writeJson(dir, MANIFEST_REL, { pinnedDsh: { commit: 'd'.repeat(40), version: '0.4.0-rc.1' } })
  const result = runCli(['--root', dir, '--json'])
  expectFailure(result, /manifest pinnedDsh\.commit must equal a27af8b2726eccfcbdbffc1c79b5100248bb81bc/)
})

test('manifest with matching declared pin passes and a manifest without one is noted, not failed', (t) => {
  const dir = makeRepoFixture(t)
  mkdirSync(join(dir, 'plans'), { recursive: true })
  writeJson(dir, MANIFEST_REL, { pinnedDsh: { commit: PINNED_DSH.commit, version: PINNED_DSH.version } })
  const ok = runCli(['--root', dir, '--json'])
  assert.equal(ok.status, 0, `stdout:\n${ok.stdout}\nstderr:\n${ok.stderr}`)
  assert.equal(ok.json.pass, true, JSON.stringify(ok.json.failures))
  // A syntactically broken manifest being edited concurrently must not crash the gate.
  writeFileSync(join(dir, MANIFEST_REL), '{ "unfinished": ', 'utf8')
  const broken = runCli(['--root', dir, '--json'])
  assert.equal(broken.status, 0, `stdout:\n${broken.stdout}\nstderr:\n${broken.stderr}`)
  assert.ok(broken.json.notes.some((line) => line.includes('manifest is not valid JSON right now')))
})

// ---------------------------------------------------------------------------
// 5. Strict --source mode
// ---------------------------------------------------------------------------

test('strict --source passes against a fixture git checkout at the expected commit', (t) => {
  if (!gitAvailable()) { t.skip('git executable is not available'); return }
  const { root, source, head } = makeSyntheticFixture(t)
  // Portable run with the fixture's expected commit.
  const portable = runGate({ root, expectedCommit: head })
  assert.equal(portable.pass, true, JSON.stringify(portable.failures))
  assert.equal(portable.mode.portable, true)
  // Strict run: HEAD == expected commit and every excerpt/quote is in the checkout.
  const strict = runGate({ root, source, expectedCommit: head })
  assert.equal(strict.pass, true, JSON.stringify(strict.failures))
  assert.equal(strict.mode.strictSource, true)
  assert.equal(strict.mode.sourceVerified, true)
  assert.ok(strict.checks.some((check) => check.id === 'source.gitHead' && check.ok))
})

test('strict --source fails when a source quote no longer matches the pinned snapshot', (t) => {
  if (!gitAvailable()) { t.skip('git executable is not available'); return }
  const { root, source, head } = makeSyntheticFixture(t)
  // Alter the working tree: git HEAD still equals the expected commit, but the
  // cited source line (and the snapshot excerpt) no longer match.
  writeFileSync(join(source, FIXTURE_DSH_FILE), FIXTURE_DSH_LINES.map((line) => line.replace('SessionId', 'OtherId')).join('\n') + '\n', 'utf8')
  const strict = runGate({ root, source, expectedCommit: head })
  assert.equal(strict.pass, false)
  assert.ok(strict.failures.some((line) => line.includes('strict source mode: snapshot excerpt E01 does not match source')))
  assert.ok(strict.failures.some((line) => line.includes('dsh.quote is not present verbatim in source')))
})

test('strict --source fails when the checkout HEAD is not the expected commit', (t) => {
  if (!gitAvailable()) { t.skip('git executable is not available'); return }
  const { root, source, head } = makeSyntheticFixture(t)
  const other = 'e'.repeat(40)
  assert.notEqual(head, other)
  const strict = runGate({ root, source, expectedCommit: other })
  assert.equal(strict.pass, false)
  assert.ok(strict.failures.some((line) => line.includes('strict source mode: git HEAD must equal ' + other)))
})

test('strict --source fails when a cited source file is missing from the checkout', (t) => {
  if (!gitAvailable()) { t.skip('git executable is not available'); return }
  const { root, source, head } = makeSyntheticFixture(t)
  rmSync(join(source, FIXTURE_DSH_FILE))
  const strict = runGate({ root, source, expectedCommit: head })
  assert.equal(strict.pass, false)
  assert.ok(strict.failures.some((line) => line.includes('source file is missing under --source: ' + FIXTURE_DSH_FILE)))
})

test('CLI --source rejects a checkout whose HEAD is not the pinned commit', (t) => {
  if (!gitAvailable()) { t.skip('git executable is not available'); return }
  const { source } = makeSyntheticFixture(t)
  // Real repo root (pinned map) against the fixture checkout: HEAD differs from the pinned commit.
  const result = runCli(['--source', source, '--json'])
  expectFailure(result, /strict source mode: git HEAD must equal a27af8b2726eccfcbdbffc1c79b5100248bb81bc/)
})

test('CLI --source passes against the real pinned DSH checkout when DSH_PINNED_SOURCE is supplied', (t) => {
  const pinnedSource = process.env.DSH_PINNED_SOURCE || process.env.AIOS_PINNED_DSH_SOURCE || ''
  if (!pinnedSource || !existsSync(pinnedSource)) {
    t.skip('DSH_PINNED_SOURCE is not set to the pinned DSH checkout; strict checkout verification skipped')
    return
  }
  const result = runCli(['--source', pinnedSource, '--json'], { env: { DSH_PINNED_SOURCE: pinnedSource } })
  assert.equal(result.status, 0, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`)
  assert.equal(result.json.pass, true)
  assert.equal(result.json.mode.strictSource, true)
  assert.equal(result.json.mode.sourceVerified, true)
  assert.ok(result.json.checks.some((check) => check.id === 'source.gitHead' && check.ok))
  assert.equal(result.json.pinnedDsh.commit, 'a27af8b2726eccfcbdbffc1c79b5100248bb81bc')
})
