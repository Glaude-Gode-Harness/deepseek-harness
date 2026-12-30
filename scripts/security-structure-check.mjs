#!/usr/bin/env node
/**
 * security-structure-check.mjs - deterministic security/structure findings for this
 * workspace. It catches the failure class recorded in
 * docs/audits/security-structure-audit-2026-12-29.md: hardcoded absolute host paths,
 * secret/parameter file references, direct credential-file reads, secret-like files
 * in the tree, token-bearing generated artifacts (the companion extension-config shape
 * or a token-keyed long literal), an uninitialized vault schema, and out-of-tree
 * profile link edges.
 *
 * Read-only. It never reads or prints a secret value - only file names, line numbers,
 * byte sizes and pattern labels. No dependencies.
 *
 * Usage: node scripts/security-structure-check.mjs [options]
 *
 * Options:
 *   --gate         Blocking project gate (`npm run security:gate`, wired into `check`).
 *                  Scans the same artifact set and rules, but the exit code counts ONLY
 *                  workspace-controllable findings (ABS-HOST-PATH, SECRET-FILE-REF,
 *                  CREDENTIAL-FILE-READ, IN-REPO-SECRET-FILE). Owner/host-blocked
 *                  findings (OUT-OF-TREE-LINK, VAULT-NOT-INITIALIZED) are still printed
 *                  prominently under "OWNER/HOST ACTION REQUIRED" but do not fail --gate.
 *   --json         Emit one machine-readable JSON report (combines with --gate).
 *   --no-profile   Skip the host profile link-edge check (owner/host item).
 *   --help, -h     Show usage.
 *
 * Modes and exit codes:
 *   default (strict, `npm run security:check`): exit 1 when ANY critical/high finding
 *     exists across workspace artifacts and owner/platform items (owner view).
 *   --gate: exit 1 only when a critical/high workspace-blocking finding exists; exit 0
 *     otherwise, while owner/host-blocked items still print under OWNER/HOST ACTION
 *     REQUIRED.
 *   exit 2 on invalid arguments.
 *
 * Categories:
 *   workspace-blocking - fixable in-repo by the project team:
 *     ABS-HOST-PATH, SECRET-FILE-REF, CREDENTIAL-FILE-READ, IN-REPO-SECRET-FILE
 *   owner-host - needs owner/host action outside the repository (vault setup, profile
 *     relocation), cannot be fixed in-repo:
 *     OUT-OF-TREE-LINK, VAULT-NOT-INITIALIZED
 *   An unclassified rule id fails closed (treated as workspace-blocking).
 *
 * Exclusions (as before): docs/audits (audit evidence intentionally cites absolute paths
 * and secret-file names), the critical-security-audit skill rule text, and this scanner.
 *
 * Exports for unit tests (the CLI runs only when this file is invoked directly):
 *   WORKSPACE_BLOCKING_IDS, OWNER_HOST_IDS, categoryOf, parseArgs, scanWorkspace,
 *   summarizeFindings, buildReport, formatHuman, formatJson, runCli
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Findings the project team can fix inside the repository. `--gate` counts only these.
export const WORKSPACE_BLOCKING_IDS = Object.freeze([
  'ABS-HOST-PATH',
  'SECRET-FILE-REF',
  'CREDENTIAL-FILE-READ',
  'IN-REPO-SECRET-FILE',
])
// Findings that require the owner / host outside the repository.
export const OWNER_HOST_IDS = Object.freeze([
  'OUT-OF-TREE-LINK',
  'VAULT-NOT-INITIALIZED',
])
const WORKSPACE_BLOCKING = new Set(WORKSPACE_BLOCKING_IDS)
const OWNER_HOST = new Set(OWNER_HOST_IDS)

export function categoryOf(id) {
  if (WORKSPACE_BLOCKING.has(id)) return 'workspace-blocking'
  if (OWNER_HOST.has(id)) return 'owner-host'
  // Fail closed: a new rule blocks the gate until it is classified explicitly.
  return 'workspace-blocking'
}

const SEV = { critical: 0, high: 1, medium: 2 }
// `extensions` and `sidecar` are scanned so the companion bridge's extension sources and
// generated-config location are covered by the same rules (SEC-008).
const TARGET_DIRS = [
  'plans', 'docs', 'spec', 'scripts', 'services', 'settings', '.dsh/skills', 'extensions', 'sidecar'
]
const TARGET_FILES = ['README.md']
const MAX_WALK_DEPTH = 12
const MAX_SCANNED_ENTRIES = 20000
const SKIP_DIR_NAMES = new Set([
  'node_modules', '.git', '.review', 'backups', 'artifacts', 'dist', 'build', 'out', '.wrangler'
])
const SKIP_PATHS = new Set([
  'docs/audits', // audit evidence intentionally cites absolute paths and secret-file names
  '.dsh/skills/critical-security-audit/SKILL.md', // the detector's own rule text cites forbidden names
  'scripts/security-structure-check.mjs' // this file's own patterns
])
const TEXT_EXT = new Set([
  '.md', '.mdx', '.json', '.jsonc', '.js', '.mjs', '.cjs', '.ts', '.tsx',
  '.yml', '.yaml', '.txt', '.ps1', '.sh', '.sql', '.toml', '.example'
])

// Secret-file NAMES only (not `.token` property access): the tightened rule from the
// previous revision stays in force.
const SECRET_FILE_RE =
  /\.secrets\.env\b|(?:cloudflare-mcp|findings-mcp|board-mcp|bridge-token|[a-z0-9-]+-token)\.(?:token|txt)\b|\.credentials\.yaml\b|AIOS_SECRETS_FILE\b/i
const ABS_PATH_RE = /(?:^|[^A-Za-z0-9])([A-Za-z]:[\\/][^\s`"')\]}>,;]*)/g
const CRED_READ_RE = /readFileSync\s*\([^)]*(?:token|credential|secret|\.env)/i
const SECRET_BASENAME_RE =
  /^\.env$|^\.secrets\.env$|\.token$|^[A-Za-z0-9_.-]+-token\.txt$|^\.credentials\.yaml$|\.pem$|\.key$/i
// Token-bearing generated artifacts (SEC-008). The companion bridge writes
// `globalThis.AIOS_COMPANION_CONFIG = {"bridgeUrl":...,"token":"<48 hex>"};` and must
// stage it outside the repository. A token-keyed literal of >=32 hex/base64 characters is
// treated as an in-repo token artifact: the generated-config shape, a generated config
// under extensions/ (header or config.* path), or a token-keyed literal anywhere in a
// scanned artifact. Only the shape/key and byte size are reported - never the value.
const GENERATED_CONFIG_ASSIGN_RE = /AIOS_COMPANION_CONFIG\s*=/
const GENERATED_CONFIG_HEADER_RE = /Generated locally by sidecar\/bridge\.mjs/i
const GENERATED_CONFIG_PATH_RE = /^extensions\/(?:.+\/)?config\.(?:js|mjs|cjs|json)$/i
const TOKEN_LITERAL_RE =
  /["']?(?:token|bridgeToken|bridge_token|access_token|auth_token|api_token)["']?\s*[:=]\s*["'`](?:[A-Za-z0-9+/=_-]{32,})["'`]/gi
const PROFILE_LINK_RE = /^\s*"([^"]+)"\s*:\s*"(link:|file:)([^"]+)"/

/**
 * Run the read-only scan against `root` (defaults to this workspace) and return every
 * finding annotated with its category, plus scan coverage metadata.
 */
export function scanWorkspace({ root = ROOT, includeProfile = true, homeDir = os.homedir() } = {}) {
  const workspaceRoot = path.resolve(root)
  const findings = []
  const skipped = []
  const add = (severity, id, file, line, message, fix) =>
    findings.push({ severity, id, category: categoryOf(id), file, line, message, fix })
  const rel = (abs) => path.relative(workspaceRoot, abs).replace(/\\/g, '/')

  function* walk(dir, depth = 0) {
    if (depth > MAX_WALK_DEPTH) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name)
      const r = rel(abs)
      if (entry.isDirectory()) {
        if (SKIP_DIR_NAMES.has(entry.name) || SKIP_PATHS.has(r)) {
          skipped.push(r + '/')
          continue
        }
        yield* walk(abs, depth + 1)
      } else if (entry.isFile()) {
        if (SKIP_PATHS.has(r)) {
          skipped.push(r)
          continue
        }
        yield abs
      }
    }
  }

  function targetFiles() {
    const out = []
    for (const dir of TARGET_DIRS) {
      const abs = path.join(workspaceRoot, dir)
      if (!fs.existsSync(abs)) continue
      for (const file of walk(abs)) out.push(file)
    }
    for (const name of TARGET_FILES) {
      const abs = path.join(workspaceRoot, name)
      if (fs.existsSync(abs)) out.push(abs)
    }
    return out
  }

  // 1) text artifacts: forbidden secret-file references, absolute host paths, credential-file reads
  const artifactPaths = targetFiles()
  for (const abs of artifactPaths) {
    const r = rel(abs)
    const ext = path.extname(abs).toLowerCase()
    if (ext && !TEXT_EXT.has(ext)) continue
    let text
    try {
      text = fs.readFileSync(abs, 'utf8')
    } catch {
      continue
    }
    if (text.includes('\u0000')) continue
    const textBytes = Buffer.byteLength(text, 'utf8')
    const generatedShape = GENERATED_CONFIG_ASSIGN_RE.test(text)
    const generatedHeader = GENERATED_CONFIG_HEADER_RE.test(text)
    const generatedConfigPath = GENERATED_CONFIG_PATH_RE.test(r)
    const lines = text.split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      ABS_PATH_RE.lastIndex = 0
      let match
      while ((match = ABS_PATH_RE.exec(line)) !== null) {
        add(
          'high',
          'ABS-HOST-PATH',
          r,
          i + 1,
          `absolute host path ${match[1].slice(0, 120)}`,
          'Replace with a repository-relative path or a value resolved from the approved config/parameter source (REP-016).'
        )
      }
      if (SECRET_FILE_RE.test(line)) {
        add(
          'critical',
          'SECRET-FILE-REF',
          r,
          i + 1,
          `references a secret/parameter file by name: ${line.trim().slice(0, 120)}`,
          'Remove the secret-file reference; credentials must come from the vault / DSH credential seam by reference (SEC-007/SEC-008).'
        )
      }
      if (CRED_READ_RE.test(line)) {
        add(
          'critical',
          'CREDENTIAL-FILE-READ',
          r,
          i + 1,
          'reads a credential/secret/token file directly (readFileSync)',
          'Use the owner-only vault / DSH credential seam; do not read credential files (SEC-007).'
        )
      }
    }
    // Token-bearing generated artifacts: scan the whole text so a pretty-printed token
    // value is still found; report only file:line, byte size and the matched pattern.
    TOKEN_LITERAL_RE.lastIndex = 0
    let tokenMatch
    while ((tokenMatch = TOKEN_LITERAL_RE.exec(text)) !== null) {
      const line = text.slice(0, tokenMatch.index).split(/\r?\n/).length
      const pattern = generatedShape
        ? 'AIOS_COMPANION_CONFIG assignment with embedded token literal'
        : generatedHeader || generatedConfigPath
          ? 'quoted token literal in generated/config artifact'
          : 'hardcoded token-keyed literal'
      add(
        'high',
        'IN-REPO-SECRET-FILE',
        r,
        line,
        `token-bearing generated artifact in the workspace tree (${textBytes} bytes; pattern: ${pattern}; token value not printed)`,
        'Delete the token-bearing file from the repository tree; stage the generated config outside the workspace (~/.dsh/storages/aios_companion_extension/) and supply the token from the owner vault / DSH credential seam by reference (AIOS_BRIDGE_TOKEN); retire the exposed value (SEC-007/SEC-008).'
      )
    }
  }

  // 2) secret/parameter-like files inside the workspace tree
  let scannedEntries = 0
  for (const abs of walk(workspaceRoot)) {
    if (scannedEntries >= MAX_SCANNED_ENTRIES) break
    scannedEntries += 1
    const base = path.basename(abs)
    if (!SECRET_BASENAME_RE.test(base)) continue
    const r = rel(abs)
    let size = 0
    try {
      size = fs.statSync(abs).size
    } catch {}
    add(
      'high',
      'IN-REPO-SECRET-FILE',
      r,
      null,
      `secret/parameter-like file in the workspace tree (${size} bytes)`,
      'Sweep the value into the vault/credential seam (owner entry) and remove the file; add a .gitignore baseline (SEC-008).'
    )
  }

  // 3) vault schema absence (owner/host action: owner must initialize the vault)
  if (!fs.existsSync(path.join(workspaceRoot, 'vault', 'watchdog-schema.json'))) {
    add(
      'high',
      'VAULT-NOT-INITIALIZED',
      'vault/watchdog-schema.json',
      null,
      'vault/watchdog-schema.json is absent: the dependency-hygiene vault is not initialized for this workspace (vault_status reports NOT_RUN / no_repository)',
      'Owner/host: configure dependency-hygiene roots and run vault_init with human approval; credentials live in the Host DSH credential seam (SEC-007/SEC-008, audit R-3).'
    )
  }

  // 4) profile out-of-tree link:/file: dependencies (host profile structure; owner/host action)
  if (includeProfile) {
    const profilePkg = path.join(homeDir, '.dsh', 'profiles', 'desktop', 'package.json')
    let profileText = ''
    try {
      if (fs.existsSync(profilePkg)) profileText = fs.readFileSync(profilePkg, 'utf8')
    } catch {
      profileText = ''
    }
    if (profileText) {
      const lines = profileText.split(/\r?\n/)
      for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(PROFILE_LINK_RE)
        if (!match) continue
        add(
          'high',
          'OUT-OF-TREE-LINK',
          '~/.dsh/profiles/desktop/package.json',
          i + 1,
          `profile dependency ${match[1]} uses ${match[2]}${match[3]} (symlink/file dependency outside the approved workspace)`,
          'Relocate the package into the approved structure and replace the link with a real path; no symlink/junction substitute (REP-017).'
        )
      }
    }
  }

  findings.sort(
    (a, b) =>
      SEV[a.severity] - SEV[b.severity] ||
      a.id.localeCompare(b.id) ||
      String(a.file).localeCompare(String(b.file)) ||
      (a.line || 0) - (b.line || 0)
  )

  return {
    root: workspaceRoot,
    findings,
    excluded: [...new Set(skipped)],
    artifactFiles: artifactPaths.length,
    workspaceEntries: scannedEntries,
  }
}

const emptyCounts = () => ({ total: 0, critical: 0, high: 0, medium: 0 })

/**
 * Count findings overall, per category, and per severity. In gate mode only
 * workspace-blocking critical/high findings set exitCode=1; in strict mode any
 * critical/high finding does.
 */
export function summarizeFindings(findings, { gate = false } = {}) {
  const summary = {
    total: findings.length,
    critical: 0,
    high: 0,
    medium: 0,
    workspaceBlocking: emptyCounts(),
    ownerHost: emptyCounts(),
  }
  for (const finding of findings) {
    const category = finding.category || categoryOf(finding.id)
    summary[finding.severity] = (summary[finding.severity] || 0) + 1
    const bucket = category === 'owner-host' ? summary.ownerHost : summary.workspaceBlocking
    bucket.total += 1
    bucket[finding.severity] = (bucket[finding.severity] || 0) + 1
  }
  const blocking = gate ? summary.workspaceBlocking : summary
  const exitCode = (blocking.critical || 0) + (blocking.high || 0) > 0 ? 1 : 0
  return {
    ...summary,
    gate: Boolean(gate),
    ownerHostActionRequired: summary.ownerHost.total,
    pass: exitCode === 0,
    exitCode,
  }
}

export function buildReport(scan, { gate = false } = {}) {
  const summary = summarizeFindings(scan.findings, { gate })
  return {
    tool: 'security-structure-check',
    mode: gate ? 'gate' : 'strict',
    gate: Boolean(gate),
    root: scan.root,
    scanned: {
      artifactFiles: scan.artifactFiles,
      workspaceEntries: scan.workspaceEntries,
    },
    excluded: scan.excluded,
    findings: scan.findings,
    summary,
    result: summary.exitCode === 0 ? 'PASS' : 'FAIL',
    exitCode: summary.exitCode,
  }
}

export function formatHuman(report) {
  const { findings, summary, gate } = report
  const lines = []
  lines.push('Security & structure check (read-only; no secret values read)')
  lines.push(
    gate
      ? 'Mode: gate - exit code counts ONLY workspace-controllable findings; owner/host-blocked items are reported under OWNER/HOST ACTION REQUIRED and do not fail --gate.'
      : 'Mode: strict - exit code counts every critical/high finding (workspace-blocking and owner/host-blocked).'
  )
  lines.push(`Workspace: ${report.root}`)
  lines.push(`Scanned: ${report.scanned.artifactFiles} artifact text files, ${report.scanned.workspaceEntries} workspace entries`)
  if (report.excluded.length) lines.push(`Excluded from scan: ${report.excluded.join(', ')}`)
  if (findings.length === 0) lines.push('No findings.')

  const workspaceFindings = findings.filter((f) => f.category !== 'owner-host')
  const ownerFindings = findings.filter((f) => f.category === 'owner-host')

  const detail = (f) => {
    lines.push(`[${f.severity.toUpperCase()}] ${f.id}  ${f.file}${f.line ? ':' + f.line : ''}`)
    lines.push(`  category: ${f.category}`)
    lines.push(`  ${f.message}`)
    lines.push(`  fix: ${f.fix}`)
  }

  lines.push('')
  lines.push(
    `WORKSPACE-BLOCKING FINDINGS (workspace-controllable; fixable in-repo; counted by --gate and strict): ${workspaceFindings.length}`
  )
  if (workspaceFindings.length === 0) lines.push('  None.')
  for (const f of workspaceFindings) {
    lines.push('')
    detail(f)
  }

  lines.push('')
  lines.push(
    `OWNER/HOST ACTION REQUIRED (owner/host-blocked; cannot be fixed in-repo; counted only by strict, not by --gate): ${ownerFindings.length}`
  )
  if (ownerFindings.length === 0) lines.push('  None.')
  for (const f of ownerFindings) {
    lines.push('')
    detail(f)
  }

  const counts = (bucket) => `critical ${bucket.critical}, high ${bucket.high}, medium ${bucket.medium}`
  lines.push('')
  lines.push(`Summary: ${summary.total} findings - critical ${summary.critical}, high ${summary.high}, medium ${summary.medium}`)
  lines.push(`  workspace-blocking: ${summary.workspaceBlocking.total} (${counts(summary.workspaceBlocking)})`)
  lines.push(`  owner/host-blocked: ${summary.ownerHost.total} (${counts(summary.ownerHost)})`)

  if (summary.exitCode === 1) {
    lines.push(
      gate
        ? 'RESULT: FAIL - workspace-blocking critical/high findings must be fixed in-repo before this gate passes (SEC-007, SEC-008, REP-016; skill critical-security-audit).'
        : 'RESULT: FAIL - critical/high findings are blockers (SEC-007, SEC-008, REP-016, REP-017; skill critical-security-audit).'
    )
  } else {
    lines.push(
      gate
        ? 'RESULT: PASS - no workspace-blocking critical/high findings.'
        : 'RESULT: PASS'
    )
  }
  if (ownerFindings.length > 0) {
    lines.push(
      `OWNER/HOST ACTION REQUIRED: ${ownerFindings.length} owner/host-blocked finding(s) still need owner/host action (see section above; vault setup and profile-link relocation cannot be fixed in-repo).${gate ? ' They do not fail --gate.' : ''}`
    )
  }
  return lines.join('\n')
}

export function formatJson(report) {
  return JSON.stringify(report, null, 2)
}

export function parseArgs(argv) {
  const options = { gate: false, json: false, includeProfile: true, help: false, errors: [] }
  for (const arg of argv) {
    if (arg === '--gate') options.gate = true
    else if (arg === '--json') options.json = true
    else if (arg === '--no-profile') options.includeProfile = false
    else if (arg === '--help' || arg === '-h') options.help = true
    else options.errors.push(arg)
  }
  return options
}

const USAGE = [
  'Usage: node scripts/security-structure-check.mjs [--gate] [--json] [--no-profile] [--help]',
  '',
  '  --gate        Blocking project gate: fail only on workspace-blocking critical/high findings',
  '                (ABS-HOST-PATH, SECRET-FILE-REF, CREDENTIAL-FILE-READ, IN-REPO-SECRET-FILE).',
  '                Owner/host-blocked findings still print under OWNER/HOST ACTION REQUIRED.',
  '  --json        Emit one machine-readable JSON report (combine with --gate).',
  '  --no-profile  Skip the ~/.dsh profile link-edge check (owner/host item).',
  '  --help, -h    Show this usage.',
  '',
  'Default mode is strict (npm run security:check): exit 1 on any critical/high finding.',
  'Exit codes: 0 pass, 1 critical/high blocker under the selected mode, 2 invalid arguments.',
].join('\n')

export function runCli(argv = process.argv.slice(2), { stdout = console.log, stderr = console.error } = {}) {
  const options = parseArgs(argv)
  if (options.errors.length > 0) {
    stderr(`Unknown argument(s): ${options.errors.join(' ')}`)
    stderr(USAGE)
    return 2
  }
  if (options.help) {
    stdout(USAGE)
    return 0
  }
  const scan = scanWorkspace({ includeProfile: options.includeProfile })
  const report = buildReport(scan, { gate: options.gate })
  stdout(options.json ? formatJson(report) : formatHuman(report))
  return report.exitCode
}

const invokedDirectly =
  Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
if (invokedDirectly) {
  process.exitCode = runCli()
}
