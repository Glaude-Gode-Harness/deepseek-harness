// Unit tests for scripts/security-structure-check.mjs (node:test, dependency-free, offline).
//
// Each fixture is a throwaway workspace under os.tmpdir(): the scanner is copied into
// <fixture>/scripts/ because it resolves its workspace root from its own location, and a
// fake HOME keeps the host profile link-edge check deterministic. Fixture strings that
// the scanner must detect are assembled at runtime so this test file itself stays clean
// when the real security scan walks scripts/.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  OWNER_HOST_IDS,
  WORKSPACE_BLOCKING_IDS,
  buildReport,
  categoryOf,
  scanWorkspace,
  summarizeFindings,
} from './security-structure-check.mjs'

const SCANNER_SOURCE = fileURLToPath(new URL('./security-structure-check.mjs', import.meta.url))
// A drive-letter fixture root, kept out of this source file as one literal path.
const DRIVE = 'C' + ':'
// Forbidden names the scanner matches, likewise assembled at runtime.
const SECRET_ENV_NAME = '.sec' + 'rets.env'
const MCP_TOKEN_NAME = 'cloudflare-mcp' + '.token'
const TOK_WORD = 'to' + 'ken'
const CRED_WORD = 'cred' + 'entials'
const ENV_WORD = '.e' + 'nv'
const SECRET_FILE_RELATIVE = 'sidecar/' + 'bridge-' + 'token' + '.txt'
const SECRET_FILE_VALUE = 'fixture-only-value-not-a-real-secret'
// Token-bearing generated-config fixture pieces, likewise assembled at runtime so this
// test file stays clean when the real security scan walks scripts/. None is a real token.
const FIXTURE_TOKEN_HEX = '0123456789abcdef'.repeat(3)
const FIXTURE_TOKEN_B64 = 'AbCdEfGhIjKlMnOpQrStUvWxYz' + '0123456789+/'
const GENERATED_CONFIG_HEAD = 'globalThis.AIOS_COMPANION_' + 'CONFIG = '
const GENERATED_TOKEN_KEY = '"to' + 'ken":"'
const GENERATED_CONFIG_HEADER =
  '// Generated locally by sidecar/' + 'bridge.mjs. Local development only; contains the bridge token.'
const BRIDGE_TEMPLATE_LINE =
  "  'globalThis.AIOS_COMPANION_' + 'CONFIG = ' + JSON.stringify({ bridgeUrl: url, token }) + ';',"

// Exact generated-artifact shape written by sidecar/bridge.mjs (3 lines, token on line 2).
function generatedConfigFile() {
  return [
    GENERATED_CONFIG_HEADER,
    GENERATED_CONFIG_HEAD + '{"bridgeUrl":"http://127.0.0.1:47821",' + GENERATED_TOKEN_KEY + FIXTURE_TOKEN_HEX + '"};',
    '',
  ].join('\n') + '\n'
}

// A token-only generated config (no AIOS_COMPANION_CONFIG assignment), pretty-printed.
function quotedTokenConfig(token = FIXTURE_TOKEN_B64) {
  return [
    '{',
    '  "bridgeUrl": "http://127.0.0.1:47821",',
    '  ' + GENERATED_TOKEN_KEY + token + '"',
    '}',
    '',
  ].join('\n')
}

function makeFixture(t, { files = {}, vault = true, profileDependencies = null } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-security-scan-'))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  const root = path.join(base, 'workspace')
  const home = path.join(base, 'home')
  const script = path.join(root, 'scripts', 'security-structure-check.mjs')
  fs.mkdirSync(path.dirname(script), { recursive: true })
  fs.mkdirSync(home, { recursive: true })
  fs.copyFileSync(SCANNER_SOURCE, script)
  if (vault) {
    fs.mkdirSync(path.join(root, 'vault'), { recursive: true })
    fs.writeFileSync(path.join(root, 'vault', 'watchdog-schema.json'), '{}\n')
  }
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, relative)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  if (profileDependencies) {
    const profileDir = path.join(home, '.dsh', 'profiles', 'desktop')
    fs.mkdirSync(profileDir, { recursive: true })
    const dependencies = Object.fromEntries(profileDependencies.map(([name, spec]) => [name, spec]))
    fs.writeFileSync(
      path.join(profileDir, 'package.json'),
      JSON.stringify({ name: 'desktop-profile', private: true, dependencies }, null, 2) + '\n'
    )
  }
  return { root, home, script }
}

function run(fixture, args = []) {
  const child = spawnSync(process.execPath, [fixture.script, ...args], {
    cwd: fixture.root,
    encoding: 'utf8',
    env: { ...process.env, HOME: fixture.home, USERPROFILE: fixture.home },
  })
  return { status: child.status, stdout: child.stdout, stderr: child.stderr }
}

function jsonReport(fixture, args = []) {
  const result = run(fixture, [...args, '--json'])
  let report
  try {
    report = JSON.parse(result.stdout)
  } catch {
    assert.fail('scanner --json did not emit one JSON report: ' + result.stdout.slice(0, 400) + result.stderr)
  }
  return { ...result, report }
}

const byId = (a, b) => a[0].localeCompare(b[0])

test('classification: workspace rules block the gate, owner/host rules do not, unknown rules fail closed', () => {
  for (const id of WORKSPACE_BLOCKING_IDS) assert.equal(categoryOf(id), 'workspace-blocking', id)
  for (const id of OWNER_HOST_IDS) assert.equal(categoryOf(id), 'owner-host', id)
  assert.equal(categoryOf('SOME-NEW-RULE'), 'workspace-blocking', 'unclassified ids must fail closed')

  const highWorkspace = [{ severity: 'high', id: 'ABS-HOST-PATH', file: 'x', line: 1 }]
  const highOwner = [{ severity: 'high', id: 'OUT-OF-TREE-LINK', file: 'x', line: 1 }]
  const mediumWorkspace = [{ severity: 'medium', id: 'ABS-HOST-PATH', file: 'x', line: 1 }]
  const unknownRule = [{ severity: 'high', id: 'SOME-NEW-RULE', file: 'x', line: 1 }]

  assert.equal(summarizeFindings(highWorkspace, { gate: true }).exitCode, 1)
  assert.equal(summarizeFindings(highWorkspace, { gate: false }).exitCode, 1)
  assert.equal(summarizeFindings(highOwner, { gate: true }).exitCode, 0)
  assert.equal(summarizeFindings(highOwner, { gate: true }).ownerHostActionRequired, 1)
  assert.equal(summarizeFindings(highOwner, { gate: false }).exitCode, 1)
  assert.equal(summarizeFindings(mediumWorkspace, { gate: true }).exitCode, 0)
  assert.equal(summarizeFindings(unknownRule, { gate: true }).exitCode, 1)
  assert.equal(summarizeFindings([], { gate: true }).pass, true)
  assert.equal(summarizeFindings([], { gate: false }).pass, true)
})

test('scanWorkspace and buildReport exports classify findings directly', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'plans/direct.plan.md': `# Direct\n\nSource: ${DRIVE}/work/repo\n`,
      'docs/direct.md': `Read the host value from ${SECRET_ENV_NAME}.\n`,
    },
  })
  const scan = scanWorkspace({ root: fixture.root, includeProfile: false })
  assert.equal(scan.root, fixture.root)
  assert.equal(scan.artifactFiles >= 2, true)
  assert.deepEqual(
    scan.findings.map((f) => [f.id, f.category]),
    [
      ['SECRET-FILE-REF', 'workspace-blocking'],
      ['ABS-HOST-PATH', 'workspace-blocking'],
    ]
  )
  const gated = buildReport(scan, { gate: true })
  assert.equal(gated.mode, 'gate')
  assert.equal(gated.result, 'FAIL')
  assert.equal(gated.exitCode, 1)
  assert.equal(gated.summary.workspaceBlocking.critical, 1)
  assert.equal(gated.summary.workspaceBlocking.high, 1)
  assert.equal(gated.summary.ownerHost.total, 0)
  const strict = buildReport(scan)
  assert.equal(strict.mode, 'strict')
  assert.equal(strict.exitCode, 1)
})

test('clean fixture exits 0 in default and gate modes with no findings', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'README.md': '# Fixture\n\nRepository-relative paths only, e.g. `plans/clean.plan.md`.\n',
      'plans/clean.plan.md': '# Clean plan\n\nCredentials come from the owner vault by reference (docs/APPLICATION_STRUCTURE.md).\n',
      'docs/guides/example.md': 'Run `node scripts/security-structure-check.mjs` from the repository root.\n',
    },
  })
  const strict = run(fixture)
  assert.equal(strict.status, 0, strict.stdout + strict.stderr)
  assert.match(strict.stdout, /No findings\./)
  assert.match(strict.stdout, /RESULT: PASS/)

  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 0)
  assert.equal(gated.report.mode, 'gate')
  assert.equal(gated.report.result, 'PASS')
  assert.equal(gated.report.exitCode, 0)
  assert.deepEqual(gated.report.findings, [])
  assert.equal(gated.report.summary.workspaceBlocking.total, 0)
  assert.equal(gated.report.summary.ownerHost.total, 0)

  const gatedHuman = run(fixture, ['--gate'])
  assert.equal(gatedHuman.status, 0)
  assert.match(gatedHuman.stdout, /RESULT: PASS - no workspace-blocking critical\/high findings\./)
  assert.doesNotMatch(gatedHuman.stdout, /OWNER\/HOST ACTION REQUIRED:/)
})

test('ABS-HOST-PATH: a drive-letter path in a plan or doc fails both gate and strict', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'plans/leak.plan.md': `# Leak\n\nSource tree lives at ${DRIVE}/Users/example/project/docs on the old host.\n`,
      'docs/leak.md': `# Notes\n\nCopy from ${DRIVE}/work/input.txt before running.\n`,
    },
  })
  for (const args of [['--gate'], []]) {
    const result = jsonReport(fixture, args)
    assert.equal(result.status, 1, 'args: ' + args.join(' ') + '\n' + result.stdout + result.stderr)
    assert.equal(result.report.result, 'FAIL')
    const hits = result.report.findings.filter((f) => f.id === 'ABS-HOST-PATH')
    assert.equal(hits.length, 2)
    assert.deepEqual(hits.map((f) => f.file).sort(), ['docs/leak.md', 'plans/leak.plan.md'])
    for (const finding of hits) {
      assert.equal(finding.severity, 'high')
      assert.equal(finding.category, 'workspace-blocking')
      assert.match(finding.message, /absolute host path/)
      assert.equal(finding.line, 3)
    }
    assert.equal(result.report.summary.workspaceBlocking.high, 2)
    assert.equal(result.report.summary.ownerHost.total, 0)
  }
  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 1)
  assert.match(human.stdout, /\[HIGH\] ABS-HOST-PATH {2}plans\/leak\.plan\.md:3/)
  assert.match(human.stdout, /RESULT: FAIL - workspace-blocking critical\/high/)
})

test('SECRET-FILE-REF: referencing a secret/parameter file by name is critical and fails the gate', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'docs/secret-ref.md': [
        '# Deploy notes',
        '',
        `- read the host value from ${SECRET_ENV_NAME}`,
        `- legacy script listed ${MCP_TOKEN_NAME}`,
        '',
      ].join('\n'),
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1)
  assert.equal(gated.report.result, 'FAIL')
  const refs = gated.report.findings.filter((f) => f.id === 'SECRET-FILE-REF')
  assert.equal(refs.length, 2)
  assert.deepEqual(refs.map((f) => f.line).sort((a, b) => a - b), [3, 4])
  for (const finding of refs) {
    assert.equal(finding.severity, 'critical')
    assert.equal(finding.category, 'workspace-blocking')
    assert.equal(finding.file, 'docs/secret-ref.md')
  }
  assert.equal(gated.report.summary.workspaceBlocking.critical, 2)
  const strict = jsonReport(fixture)
  assert.equal(strict.status, 1)
  assert.equal(strict.report.mode, 'strict')
  assert.equal(strict.report.result, 'FAIL')
  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 1)
  assert.match(human.stdout, /\[CRITICAL\] SECRET-FILE-REF {2}docs\/secret-ref\.md:3/)
})

test('CREDENTIAL-FILE-READ: readFileSync on a token/credential/secret path is critical and fails the gate', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'scripts/read-cred.mjs': [
        "import fs from 'node:fs'",
        `const first = fs.readFileSync(${TOK_WORD} + '.json', 'utf8')`,
        `const second = fs.readFileSync(${CRED_WORD} + '.yaml', 'utf8')`,
        `const third = fs.readFileSync(${ENV_WORD} + '.local', 'utf8')`,
        "const benign = fs.readFileSync('docs/guide.md', 'utf8')",
      ].join('\n') + '\n',
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1)
  assert.equal(gated.report.result, 'FAIL')
  const reads = gated.report.findings.filter((f) => f.id === 'CREDENTIAL-FILE-READ')
  assert.equal(reads.length, 3, JSON.stringify(gated.report.findings))
  assert.deepEqual(reads.map((f) => f.line).sort((a, b) => a - b), [2, 3, 4])
  for (const finding of reads) {
    assert.equal(finding.severity, 'critical')
    assert.equal(finding.category, 'workspace-blocking')
    assert.equal(finding.file, 'scripts/read-cred.mjs')
  }
  // The benign read on line 5 stays unflagged.
  assert.equal(reads.some((f) => f.line === 5), false)
  assert.equal(gated.report.findings.some((f) => f.id === 'ABS-HOST-PATH'), false)
  assert.equal(gated.report.summary.workspaceBlocking.critical, 3)
  const strict = jsonReport(fixture)
  assert.equal(strict.status, 1)
})

test('IN-REPO-SECRET-FILE: a secret-named file in the tree is high, fails the gate, and its value is never printed', (t) => {
  const fixture = makeFixture(t, {
    files: {
      [SECRET_FILE_RELATIVE]: SECRET_FILE_VALUE + '\n',
      'plans/clean.plan.md': '# Clean\n',
    },
  })
  for (const args of [['--gate'], []]) {
    const result = run(fixture, args)
    assert.equal(result.status, 1, 'args: ' + args.join(' ') + '\n' + result.stdout + result.stderr)
    assert.ok(result.stdout.includes('[HIGH] IN-REPO-SECRET-FILE  ' + SECRET_FILE_RELATIVE), result.stdout)
    assert.equal(result.stdout.includes(SECRET_FILE_VALUE), false, 'scanner must never print a secret value')
    assert.equal(result.stderr.includes(SECRET_FILE_VALUE), false, 'scanner must never print a secret value')
  }
  const gated = jsonReport(fixture, ['--gate'])
  const hits = gated.report.findings.filter((f) => f.id === 'IN-REPO-SECRET-FILE')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].severity, 'high')
  assert.equal(hits[0].category, 'workspace-blocking')
  assert.equal(hits[0].line, null)
  assert.equal(hits[0].file, SECRET_FILE_RELATIVE)
  assert.equal(gated.report.summary.workspaceBlocking.high, 1)
  const strict = jsonReport(fixture)
  assert.equal(strict.status, 1)
  assert.equal(strict.report.result, 'FAIL')
})

test('IN-REPO-SECRET-FILE: token-bearing generated config under extensions/ is high, blocks the gate, and its value is never printed', (t) => {
  const configRel = 'extensions/aios-companion/config.js'
  const fixture = makeFixture(t, {
    files: {
      [configRel]: generatedConfigFile(),
      'plans/clean.plan.md': '# Clean\n',
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1, gated.stdout + gated.stderr)
  assert.equal(gated.report.result, 'FAIL')
  const hits = gated.report.findings.filter((f) => f.id === 'IN-REPO-SECRET-FILE')
  assert.equal(hits.length, 1, JSON.stringify(gated.report.findings))
  const hit = hits[0]
  assert.equal(hit.severity, 'high')
  assert.equal(hit.category, 'workspace-blocking')
  assert.equal(hit.file, configRel)
  assert.equal(hit.line, 2)
  assert.match(hit.message, /token-bearing generated artifact in the workspace tree/)
  assert.match(hit.message, /pattern: AIOS_COMPANION_CONFIG assignment with embedded token literal/)
  assert.match(hit.message, /token value not printed/)
  assert.match(hit.message, /\d+ bytes/)
  assert.equal(hit.message.includes(FIXTURE_TOKEN_HEX), false, 'finding must not carry the token value')
  assert.equal(JSON.stringify(gated.report).includes(FIXTURE_TOKEN_HEX), false, 'report must not carry the token value')
  assert.equal(gated.stdout.includes(FIXTURE_TOKEN_HEX), false, '--json output must not carry the token value')
  assert.equal(gated.stderr.includes(FIXTURE_TOKEN_HEX), false)
  assert.equal(gated.report.findings.some((f) => f.id === 'ABS-HOST-PATH' || f.id === 'SECRET-FILE-REF'), false)
  assert.equal(gated.report.summary.workspaceBlocking.high, 1)
  assert.equal(gated.report.summary.ownerHost.total, 0)
  assert.match(hit.fix, /outside the workspace/)
  assert.match(hit.fix, /owner vault \/ DSH credential seam/)

  const strict = jsonReport(fixture)
  assert.equal(strict.status, 1)
  assert.equal(strict.report.mode, 'strict')
  assert.equal(strict.report.result, 'FAIL')
  assert.equal(JSON.stringify(strict.report).includes(FIXTURE_TOKEN_HEX), false)

  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 1)
  assert.match(human.stdout, /\[HIGH\] IN-REPO-SECRET-FILE {2}extensions\/aios-companion\/config\.js:2/)
  assert.match(human.stdout, /RESULT: FAIL - workspace-blocking critical\/high/)
  assert.equal(human.stdout.includes(FIXTURE_TOKEN_HEX), false, 'human output must not carry the token value')
  assert.equal(human.stderr.includes(FIXTURE_TOKEN_HEX), false)
})

test('IN-REPO-SECRET-FILE: a quoted token literal in an extensions/ config artifact is caught without the AIOS assignment', (t) => {
  const configRel = 'extensions/other-extension/config.json'
  const fixture = makeFixture(t, { files: { [configRel]: quotedTokenConfig() } })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1, gated.stdout + gated.stderr)
  const hits = gated.report.findings.filter((f) => f.id === 'IN-REPO-SECRET-FILE')
  assert.equal(hits.length, 1, JSON.stringify(gated.report.findings))
  assert.equal(hits[0].file, configRel)
  assert.equal(hits[0].line, 3)
  assert.equal(hits[0].severity, 'high')
  assert.equal(hits[0].category, 'workspace-blocking')
  assert.match(hits[0].message, /pattern: quoted token literal in generated\/config artifact/)
  assert.equal(JSON.stringify(gated.report).includes(FIXTURE_TOKEN_B64), false)
  assert.equal(gated.stdout.includes(FIXTURE_TOKEN_B64), false)

  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 1)
  assert.match(human.stdout, /\[HIGH\] IN-REPO-SECRET-FILE {2}extensions\/other-extension\/config\.json:3/)
  assert.equal(human.stdout.includes(FIXTURE_TOKEN_B64), false)
})

test('IN-REPO-SECRET-FILE: the generated companion config shape is caught anywhere in the scanned tree', (t) => {
  const rel = 'plans/generated-config.js'
  const fixture = makeFixture(t, { files: { [rel]: generatedConfigFile() } })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1, gated.stdout + gated.stderr)
  const hits = gated.report.findings.filter((f) => f.id === 'IN-REPO-SECRET-FILE')
  assert.equal(hits.length, 1, JSON.stringify(gated.report.findings))
  assert.equal(hits[0].file, rel)
  assert.equal(hits[0].line, 2)
  assert.equal(hits[0].severity, 'high')
  assert.equal(hits[0].category, 'workspace-blocking')
  assert.match(hits[0].message, /AIOS_COMPANION_CONFIG assignment with embedded token literal/)
  assert.equal(gated.stdout.includes(FIXTURE_TOKEN_HEX), false)
})

test('scan scope: extensions/ and sidecar/ text artifacts are scanned for absolute paths, secret-file refs and credential reads', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'extensions/aios-companion/notes.md': [
        '# Fixture notes',
        `Host source tree: ${DRIVE}/work/repo`,
        `Reads the host value from ${SECRET_ENV_NAME}.`,
        '',
      ].join('\n'),
      'sidecar/leak.mjs': [
        `const hostRoot = ${JSON.stringify(DRIVE + '/work/repo')}`,
        `const tokenFile = '${MCP_TOKEN_NAME}'`,
        `const raw = fs.readFileSync(${JSON.stringify(TOK_WORD + '.json')}, 'utf8')`,
        '',
      ].join('\n'),
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1, gated.stdout + gated.stderr)
  assert.equal(gated.report.result, 'FAIL')
  assert.ok(gated.report.scanned.artifactFiles >= 2)

  const abs = gated.report.findings.filter((f) => f.id === 'ABS-HOST-PATH')
  assert.deepEqual(abs.map((f) => f.file).sort(), ['extensions/aios-companion/notes.md', 'sidecar/leak.mjs'])
  for (const finding of abs) {
    assert.equal(finding.category, 'workspace-blocking')
    assert.equal(finding.severity, 'high')
  }
  assert.deepEqual(abs.map((f) => [f.file, f.line]).sort(), [
    ['extensions/aios-companion/notes.md', 2],
    ['sidecar/leak.mjs', 1],
  ])

  const refs = gated.report.findings.filter((f) => f.id === 'SECRET-FILE-REF')
  assert.deepEqual(refs.map((f) => [f.file, f.line]).sort(), [
    ['extensions/aios-companion/notes.md', 3],
    ['sidecar/leak.mjs', 2],
  ])
  for (const finding of refs) {
    assert.equal(finding.category, 'workspace-blocking')
    assert.equal(finding.severity, 'critical')
  }

  const reads = gated.report.findings.filter((f) => f.id === 'CREDENTIAL-FILE-READ')
  assert.deepEqual(reads.map((f) => [f.file, f.line, f.severity]), [['sidecar/leak.mjs', 3, 'critical']])
  assert.equal(gated.report.findings.some((f) => f.id === 'IN-REPO-SECRET-FILE'), false)
  assert.equal(gated.report.summary.workspaceBlocking.total, 5)
  assert.equal(gated.report.summary.workspaceBlocking.high, 2)
  assert.equal(gated.report.summary.workspaceBlocking.critical, 3)
  assert.equal(gated.report.summary.ownerHost.total, 0)
})

test('clean fixture with ordinary extensions/ and sidecar/ sources passes (bridge template and unrelated long literals do not trigger token detection)', (t) => {
  const longSha = '0123456789abcdef'.repeat(4)
  const fixture = makeFixture(t, {
    files: {
      'README.md': '# Fixture\n\nRepository-relative paths only.\n',
      'plans/clean.plan.md': '# Clean plan\n',
      'extensions/aios-companion/manifest.json': JSON.stringify({ manifest_version: 3, name: 'fixture-extension' }) + '\n',
      'extensions/aios-companion/sidepanel.js': [
        'const config = globalThis.AIOS_COMPANION_' + 'CONFIG || {}',
        "const bridgeUrl = String(config.bridgeUrl || 'http://127.0.0.1:47821')",
        "const note = 'bridge token missing'",
        '',
      ].join('\n'),
      'sidecar/bridge.mjs': [
        '// Fixture bridge source: writes the generated config outside the repository.',
        BRIDGE_TEMPLATE_LINE,
        `const unrelatedSha = "${longSha}"`,
        '',
      ].join('\n'),
      'extensions/aios-companion/README.md':
        '# Fixture extension\n\nThe bridge stages config.js outside the repository; the token comes from the owner vault.\n',
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 0, gated.stdout + gated.stderr)
  assert.equal(gated.report.result, 'PASS')
  assert.deepEqual(gated.report.findings, [])
  assert.equal(gated.report.summary.workspaceBlocking.total, 0)
  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 0, human.stdout + human.stderr)
  assert.match(human.stdout, /RESULT: PASS - no workspace-blocking critical\/high findings\./)
  const strict = jsonReport(fixture)
  assert.equal(strict.status, 0, strict.stdout + strict.stderr)
  assert.deepEqual(strict.report.findings, [])
})

test('exclusions: docs/audits, the critical-security-audit skill rule text, and the scanner itself are not scanned', (t) => {
  const excludedEvidence = `Evidence: ${DRIVE}/Users/example/${SECRET_ENV_NAME} and readFileSync(${TOK_WORD})`
  const excludedSkill = `Rule text cites ${DRIVE}/Users/example/${SECRET_ENV_NAME}, ${SECRET_FILE_RELATIVE}, and readFileSync(${TOK_WORD})`
  const fixture = makeFixture(t, {
    files: {
      'docs/audits/evidence.md': excludedEvidence + '\n',
      '.dsh/skills/critical-security-audit/SKILL.md': excludedSkill + '\n',
      'plans/clean.plan.md': '# Clean\n',
    },
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 0, gated.stdout + gated.stderr)
  assert.equal(gated.report.result, 'PASS')
  assert.deepEqual(gated.report.findings, [])
  assert.ok(gated.report.excluded.includes('docs/audits/'), gated.report.excluded.join(', '))
  assert.ok(gated.report.excluded.includes('.dsh/skills/critical-security-audit/SKILL.md'), gated.report.excluded.join(', '))
  assert.ok(gated.report.excluded.includes('scripts/security-structure-check.mjs'), gated.report.excluded.join(', '))
  const strict = run(fixture)
  assert.equal(strict.status, 0, strict.stdout + strict.stderr)
})

test('owner/host-only items: pass --gate but fail strict default, and still print under OWNER/HOST ACTION REQUIRED', (t) => {
  const fixture = makeFixture(t, {
    files: { 'plans/clean.plan.md': '# Clean\n' },
    vault: false,
    profileDependencies: [
      ['@local/example-linked', 'link:../outside/pkg'],
      ['@local/example-filed', 'file:../other/pkg'],
    ],
  })

  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 0, gated.stdout + gated.stderr)
  assert.equal(gated.report.mode, 'gate')
  assert.equal(gated.report.result, 'PASS')
  assert.equal(gated.report.exitCode, 0)
  assert.equal(gated.report.summary.workspaceBlocking.total, 0)
  assert.equal(gated.report.summary.ownerHost.total, 3)
  assert.equal(gated.report.summary.ownerHostActionRequired, 3)
  assert.deepEqual(
    gated.report.findings.map((f) => f.id).sort(),
    ['OUT-OF-TREE-LINK', 'OUT-OF-TREE-LINK', 'VAULT-NOT-INITIALIZED']
  )
  for (const finding of gated.report.findings) {
    assert.equal(finding.category, 'owner-host')
    assert.equal(finding.severity, 'high')
  }

  const gateHuman = run(fixture, ['--gate'])
  assert.equal(gateHuman.status, 0, gateHuman.stdout + gateHuman.stderr)
  assert.match(gateHuman.stdout, /OWNER\/HOST ACTION REQUIRED/)
  assert.match(gateHuman.stdout, /\[HIGH\] OUT-OF-TREE-LINK {2}~\/\.dsh\/profiles\/desktop\/package\.json:/)
  assert.match(gateHuman.stdout, /\[HIGH\] VAULT-NOT-INITIALIZED {2}vault\/watchdog-schema\.json/)
  assert.ok(gateHuman.stdout.includes('RESULT: PASS - no workspace-blocking critical/high findings.'))
  assert.ok(gateHuman.stdout.includes('OWNER/HOST ACTION REQUIRED: 3 owner/host-blocked finding(s)'))
  assert.ok(gateHuman.stdout.includes('They do not fail --gate.'))

  const strict = jsonReport(fixture)
  assert.equal(strict.status, 1)
  assert.equal(strict.report.mode, 'strict')
  assert.equal(strict.report.result, 'FAIL')
  assert.equal(strict.report.exitCode, 1)
  assert.equal(strict.report.summary.ownerHost.total, 3)
  assert.equal(strict.report.summary.workspaceBlocking.total, 0)
  const strictHuman = run(fixture)
  assert.equal(strictHuman.status, 1)
  assert.ok(strictHuman.stdout.includes('OWNER/HOST ACTION REQUIRED'))
  assert.ok(strictHuman.stdout.includes('RESULT: FAIL - critical/high findings are blockers'))

  // --no-profile skips the host profile edges while still reporting the missing vault.
  const noProfile = jsonReport(fixture, ['--gate', '--no-profile'])
  assert.equal(noProfile.status, 0)
  assert.deepEqual(noProfile.report.findings.map((f) => f.id), ['VAULT-NOT-INITIALIZED'])
})

test('gate counts only workspace findings when both categories are present; strict counts both', (t) => {
  const fixture = makeFixture(t, {
    files: {
      'plans/mixed.plan.md': `# Mixed\n\nAbsolute source: ${DRIVE}/work/repo\n`,
    },
    vault: false,
    profileDependencies: [['@local/example-linked', 'link:../outside/pkg']],
  })
  const gated = jsonReport(fixture, ['--gate'])
  assert.equal(gated.status, 1)
  assert.equal(gated.report.result, 'FAIL')
  assert.equal(gated.report.exitCode, 1)
  assert.equal(gated.report.summary.workspaceBlocking.high, 1)
  assert.equal(gated.report.summary.ownerHost.total, 2)
  assert.deepEqual(
    gated.report.findings.map((f) => [f.id, f.category]).sort(byId),
    [
      ['ABS-HOST-PATH', 'workspace-blocking'],
      ['OUT-OF-TREE-LINK', 'owner-host'],
      ['VAULT-NOT-INITIALIZED', 'owner-host'],
    ]
  )
  const human = run(fixture, ['--gate'])
  assert.equal(human.status, 1)
  assert.ok(human.stdout.includes('WORKSPACE-BLOCKING FINDINGS'))
  assert.ok(human.stdout.includes('OWNER/HOST ACTION REQUIRED'))
  assert.ok(human.stdout.includes('RESULT: FAIL - workspace-blocking critical/high findings must be fixed in-repo'))
  assert.ok(human.stdout.includes('OWNER/HOST ACTION REQUIRED: 2 owner/host-blocked finding(s)'))
})

test('CLI contract: --help exits 0 and an unknown argument exits 2', (t) => {
  const fixture = makeFixture(t, { files: { 'plans/clean.plan.md': '# Clean\n' } })
  const help = run(fixture, ['--help'])
  assert.equal(help.status, 0)
  assert.match(help.stdout, /Usage: node scripts\/security-structure-check\.mjs \[--gate\]/)
  assert.match(help.stdout, /Exit codes: 0 pass, 1 critical\/high blocker under the selected mode, 2 invalid arguments\./)
  const bogus = run(fixture, ['--not-a-real-flag'])
  assert.equal(bogus.status, 2)
  assert.match(bogus.stderr, /Unknown argument\(s\): --not-a-real-flag/)
})
