#!/usr/bin/env node
/**
 * Read-only DSH profile/home structure inspector and baseline checker.
 *
 * Why this exists: DSH 0.4.0-rc.1 ships no general file-tree validator for a
 * user profile/workspace. This repository tool records the observed profile
 * tree and compares it with a pinned baseline under docs/audits/. It is
 * keyless and read-only (except --write-baseline, which writes the baseline
 * path you pass/accept).
 *
 * Usage:
 *   node scripts/profile-structure-check.mjs [--home <dir>] [--profile <name>] [--json]
 *   node scripts/profile-structure-check.mjs --write-baseline [--baseline <file>] [--home <dir>] [--profile <name>]
 *   node scripts/profile-structure-check.mjs --check [--strict] [--baseline <file>] [--home <dir>] [--profile <name>]
 *
 * Defaults: home = $DSH_HOME or ~/.dsh; profile = aios-base; baseline =
 * docs/audits/aios-profile-structure-2026-12-31/file-tree-baseline.json.
 *
 * Symbolic paths keep machine paths out of committed evidence: the repository
 * root is "<workspace>", the harness home is "~", and other workspace paths are
 * reported by role relative to the workspace (for example
 * "<parent-of-workspace>" for the folder containing this repository) plus a
 * basename for external folders.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)

function has(flag) { return argv.includes(flag) }
function option(name, fallback) {
  const index = argv.indexOf(name)
  if (index < 0) return fallback
  const value = argv[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`)
  return value
}

const homeDir = path.resolve(option('--home', process.env.DSH_HOME || path.join(os.homedir(), '.dsh')))
const profileName = option('--profile', 'aios-base')
const baselinePath = path.resolve(ROOT, option('--baseline', 'docs/audits/aios-profile-structure-2026-12-31/file-tree-baseline.json'))
const profileDir = path.join(homeDir, 'profiles', profileName)
const mode = has('--write-baseline') ? 'write-baseline' : has('--check') ? 'check' : has('--json') ? 'json' : 'print'
const strict = has('--strict')

const POSIX = value => value.split(path.sep).join('/')
const sha256 = buffer => crypto.createHash('sha256').update(buffer).digest('hex')

function roleOfPath(input) {
  const resolved = path.resolve(input)
  if (resolved === ROOT) return '<workspace>'
  const fromRoot = path.relative(ROOT, resolved)
  if (fromRoot && !fromRoot.startsWith('..') && !path.isAbsolute(fromRoot)) return `<workspace>/${POSIX(fromRoot)}`
  if (resolved === homeDir) return '~'
  const fromHome = path.relative(homeDir, resolved)
  if (fromHome && !fromHome.startsWith('..') && !path.isAbsolute(fromHome)) return `~/${POSIX(fromHome)}`
  if (resolved === path.dirname(ROOT)) return '<parent-of-workspace>'
  return 'external:' + (path.basename(resolved) || 'root')
}

function homeLabel() {
  const home = os.homedir()
  const fromHome = path.relative(home, homeDir)
  if (fromHome === '') return '~'
  if (!fromHome.startsWith('..') && !path.isAbsolute(fromHome)) return '~/' + POSIX(fromHome)
  return roleOfPath(homeDir)
}

function readJson(file, label) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  } catch (error) {
    throw new Error(`${label} is not readable JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function entryKind(entry) {
  return entry.isDirectory() ? 'dir' : entry.isFile() ? 'file' : entry.isSymbolicLink() ? 'symlink' : 'other'
}

function inspectHome(workspaceDoc) {
  const homeEntries = fs.readdirSync(homeDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  const directories = homeEntries.filter(entry => entry.isDirectory()).map(entry => entry.name)
  const files = homeEntries.filter(entry => entry.isFile()).map(entry => entry.name)
  const looksSensitive = name => /token|secret|credential|oauth|^\.env/i.test(name)
  const redactedFiles = files.filter(looksSensitive)
  const otherFiles = files.filter(name => !looksSensitive(name) && name !== '.anonymous-user-id')
  const profileNames = fs.existsSync(path.join(homeDir, 'profiles'))
    ? fs.readdirSync(path.join(homeDir, 'profiles'), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
    : []
  const workspaceDocExists = fs.existsSync(path.join(homeDir, 'storages', 'workspace.json'))
  return {
    homeLabel: homeLabel(),
    topLevel: { directories, otherFiles: otherFiles.sort(), redactedFileCount: redactedFiles.length, anonymousUserIdPresent: files.includes('.anonymous-user-id') },
    profileNames,
    workspaceRegistry: {
      present: workspaceDocExists,
      defaultWorkspaceId: workspaceDoc ? workspaceDoc.defaultWorkspaceId ?? null : null,
      workspaceCount: workspaceDoc ? workspaceDoc.workspaces.length : 0,
      defaultWorkspaceFound: workspaceDoc ? workspaceDoc.workspaces.some(workspace => workspace.id === workspaceDoc.defaultWorkspaceId) : false,
    },
  }
}

function inspectWorkspaces(workspaceDoc) {
  return workspaceDoc ? workspaceDoc.workspaces : []
}

function inspectProfile() {
  if (!fs.existsSync(profileDir)) throw new Error(`profile directory does not exist: ${roleOfPath(profileDir)}`)
  const entries = []
  for (const entry of fs.readdirSync(profileDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(profileDir, entry.name)
    const isDir = entry.isDirectory()
    if (entry.name === 'node_modules') {
      entries.push({ path: 'node_modules', kind: 'dir', note: 'dependency links recorded separately' })
      continue
    }
    if (entry.name === '.plugin-manager') {
      const children = fs.existsSync(full) ? fs.readdirSync(full).sort() : []
      entries.push({ path: '.plugin-manager', kind: isDir ? 'dir' : entryKind(entry), children })
      continue
    }
    if (isDir) {
      entries.push({ path: entry.name, kind: 'dir' })
      continue
    }
    const stat = fs.statSync(full)
    const hashable = ['package.json', 'cordis.yml', 'cordis.patch.yml', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'].includes(entry.name)
    entries.push({ path: entry.name, kind: entryKind(entry), bytes: stat.size, ...(hashable ? { sha256: sha256(fs.readFileSync(full)) } : {}) })
  }

  const links = []
  const nodeModules = path.join(profileDir, 'node_modules')
  if (fs.existsSync(nodeModules)) {
    const collect = (dir, prefix = '') => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, entry.name)
        if (entry.isSymbolicLink()) {
          let resolved = null
          try { resolved = path.resolve(path.dirname(full), fs.readlinkSync(full)) } catch { /* broken link */ }
          links.push({ name: prefix + entry.name, target: resolved ? roleOfPath(resolved) : 'broken-link' })
        } else if (entry.isDirectory() && entry.name.startsWith('@')) {
          collect(full, prefix + entry.name + '/')
        }
      }
    }
    collect(nodeModules)
  }

  const manifestPath = path.join(profileDir, 'package.json')
  let manifest = null
  if (fs.existsSync(manifestPath)) {
    const pkg = readJson(manifestPath, 'profile package.json')
    const dependencies = Object.entries(pkg.dependencies || {}).map(([name, specifier]) => {
      let kind = 'range'
      let target = null
      if (specifier.startsWith('link:')) {
        kind = 'link'
        target = roleOfPath(path.resolve(profileDir, specifier.slice(5)))
      } else if (specifier.startsWith('file:')) {
        kind = 'file'
        target = roleOfPath(path.resolve(profileDir, specifier.slice(5)))
      }
      return { name, kind, target }
    })
    manifest = {
      name: pkg.name || null,
      private: pkg.private === true,
      bundles: Array.isArray(pkg.dsh?.profile?.bundles) ? pkg.dsh.profile.bundles : [],
      dependencies,
    }
  }
  return { root: roleOfPath(profileDir), entries, nodeModulesLinks: links, manifest }
}

function inspectBundle(profile) {
  const result = []
  for (const dependency of profile.manifest?.dependencies || []) {
    if (dependency.kind === 'range') continue
    const installed = path.join(profileDir, 'node_modules', dependency.name)
    if (!fs.existsSync(installed)) {
      result.push({ name: dependency.name, installed: false, reason: 'node_modules entry missing' })
      continue
    }
    let real = installed
    try { real = fs.realpathSync(installed) } catch { /* keep logical path */ }
    let pkg = null
    try { pkg = readJson(path.join(real, 'package.json'), `${dependency.name} package.json`) } catch (error) { result.push({ name: dependency.name, installed: true, error: error instanceof Error ? error.message : String(error) }); continue }
    const patch = pkg.dsh?.bundle?.patch
    const patchFiles = Array.isArray(patch) ? patch : patch ? [patch] : []
    result.push({
      name: dependency.name,
      installed: true,
      resolvedTo: roleOfPath(real),
      packageName: pkg.name || null,
      version: pkg.version || null,
      enginesDsh: pkg.engines?.dsh || null,
      bundlePatch: patchFiles,
      bundlePatchPresent: patchFiles.length > 0 && patchFiles.every(file => fs.existsSync(path.join(real, file))),
      entryFiles: ['index.js', 'client.js'].filter(file => fs.existsSync(path.join(real, file))),
    })
  }
  return result
}

function buildSnapshot() {
  const workspaceFile = path.join(homeDir, 'storages', 'workspace.json')
  let workspaces = []
  let workspaceDoc = null
  if (fs.existsSync(workspaceFile)) {
    const doc = readJson(workspaceFile, 'workspace.json')
    const table = doc.tables?.workspaces || {}
    const environments = doc.tables?.environments || {}
    workspaces = Object.entries(table).map(([id, workspace]) => {
      const environment = workspace.defaultEnvironmentId ? environments[workspace.defaultEnvironmentId] : null
      const resource = Array.isArray(environment?.resources) ? environment.resources.find(item => item && item.kind === 'dir') : null
      const rawPath = resource?.path ? path.resolve(resource.path) : null
      return {
        id,
        title: workspace.title || null,
        pathRole: rawPath ? roleOfPath(rawPath) : 'unresolved',
        pathBasename: rawPath ? path.basename(rawPath) : null,
        sessions: Array.isArray(workspace.sessionIds) ? workspace.sessionIds.length : 0,
        createdAt: workspace.createdAt || null,
      }
    }).sort((a, b) => `${a.pathRole}\u0000${a.title}`.localeCompare(`${b.pathRole}\u0000${b.title}`))
    workspaceDoc = { defaultWorkspaceId: doc.global?.defaultWorkspaceId ?? doc.defaultWorkspaceId ?? null, workspaces }
  }
  const profile = inspectProfile()
  return {
    schema: 'aios.profile-structure/1',
    generatedAt: new Date().toISOString(),
    homeLabel: homeLabel(),
    profileName,
    workspaceRoot: '<workspace>',
    policy: {
      expectIsolatedFromDailyHome: true,
      allowedWorkspacePaths: ['<workspace>'],
      note: 'A new profile launched for the bundle should not inherit the daily home workspaces/sessions/credentials. Only the repository workspace is expected to be owned by this profile.',
    },
    observed: {
      home: inspectHome(workspaceDoc),
      profile,
      bundles: inspectBundle(profile),
      workspaces,
    },
  }
}

function policyFindings(snapshot) {
  const { home, profile, bundles, workspaces } = snapshot.observed
  const findings = []
  const add = (id, severity, message) => findings.push({ id, severity, message })

  if (snapshot.homeLabel === '~/.dsh') {
    add('SHARED-DAILY-HOME', 'warning', 'Profile uses the default daily DSH home (~/.dsh); its workspaces, sessions, credentials and user memory are shared with the desktop profile. Use an isolated DSH_HOME for a new profile that should not inherit them.')
  }
  const unexpected = workspaces.filter(workspace => !snapshot.policy.allowedWorkspacePaths.includes(workspace.pathRole))
  for (const workspace of unexpected) {
    add('WORKSPACE-OUTSIDE-ROOT', 'warning', `Workspace "${workspace.title}" resolves to ${workspace.pathRole}${workspace.pathBasename && workspace.pathRole.startsWith('external:') ? ` (${workspace.pathBasename})` : ''}, not <workspace>`)
  }
  if (home.workspaceRegistry.present && !home.workspaceRegistry.defaultWorkspaceFound) {
    add('DEFAULT-WORKSPACE-MISSING', 'warning', `workspace.json defaultWorkspaceId ${home.workspaceRegistry.defaultWorkspaceId} does not match any workspace row.`)
  }
  const required = ['.plugin-manager', 'node_modules', 'cordis.patch.yml', 'cordis.yml', 'package.json', 'pnpm-workspace.yaml']
  const present = new Set(profile.entries.map(entry => entry.path))
  for (const file of required) {
    if (!present.has(file)) add('PROFILE-ENTRY-MISSING', 'error', `Required profile entry missing: ${file}`)
  }
  if (!profile.manifest) add('PROFILE-MANIFEST-MISSING', 'error', 'package.json is missing or unreadable.')
  for (const bundle of bundles) {
    if (!bundle.installed) add('BUNDLE-NOT-INSTALLED', 'error', `Bundle ${bundle.name} is not installed at node_modules/${bundle.name}.`)
    else if (bundle.error) add('BUNDLE-UNREADABLE', 'error', `Bundle ${bundle.name}: ${bundle.error}`)
    else if (!bundle.bundlePatchPresent) add('BUNDLE-PATCH-MISSING', 'error', `Bundle ${bundle.name} declares no readable dsh.bundle.patch file.`)
    else if (!bundle.packageName) add('BUNDLE-NAME-MISSING', 'error', `Bundle ${bundle.name} has no package name.`)
  }
  return findings
}

function comparableObserved(observed) {
  return {
    home: observed.home,
    profile: observed.profile,
    bundles: observed.bundles,
  }
}

function diffLists(label, before, after) {
  const key = item => typeof item === 'string' ? item : JSON.stringify(item)
  const beforeMap = new Map(before.map(item => [key(item), item]))
  const afterMap = new Map(after.map(item => [key(item), item]))
  const diffs = []
  for (const [k, item] of beforeMap) {
    if (!afterMap.has(k)) diffs.push(`${label}: removed ${k}`)
  }
  for (const [k, item] of afterMap) {
    if (!beforeMap.has(k)) diffs.push(`${label}: added ${k}`)
  }
  return diffs
}

function profileDiff(baseline, snapshot) {
  const diffs = []
  const before = baseline.observed || baseline
  const after = snapshot.observed

  diffs.push(...diffLists('profile.entries', before.profile?.entries || [], after.profile.entries))
  diffs.push(...diffLists('nodeModulesLinks', before.profile?.nodeModulesLinks || [], after.profile.nodeModulesLinks))
  diffs.push(...diffLists('bundles', before.bundles || [], after.bundles))

  const beforeManifest = JSON.stringify(before.profile?.manifest ?? null)
  const afterManifest = JSON.stringify(after.profile.manifest ?? null)
  if (beforeManifest !== afterManifest) diffs.push(`profile.manifest: ${beforeManifest} -> ${afterManifest}`)

  // Home + workspace state are reported as warnings: daily shared-home use can
  // legitimately change the workspace set between runs. Profile/manifest drift
  // is the structural error that fails --check.
  const warnings = []
  warnings.push(...diffLists('home.topLevel.directories', before.home?.topLevel?.directories || [], after.home.topLevel.directories))
  warnings.push(...diffLists('home.profileNames', before.home?.profileNames || [], after.home.profileNames))
  warnings.push(...diffLists('workspaces', before.workspaces || [], after.workspaces))
  return { diffs, warnings }
}

function humanSummary(snapshot, findings) {
  const { home, profile, bundles, workspaces } = snapshot.observed
  const lines = []
  lines.push(`DSH profile structure (read-only)`)
  lines.push(`  dsh home: ${snapshot.homeLabel}`)
  lines.push(`  profile:  ${profileName} -> ${profile.root}`)
  lines.push(`  workspace root: ${snapshot.workspaceRoot}`)
  lines.push('')
  lines.push('Home top-level directories: ' + home.topLevel.directories.join(', '))
  lines.push(`  safe files: ${home.topLevel.otherFiles.join(', ') || '(none)'}; redacted credential-like files: ${home.topLevel.redactedFileCount}`)
  lines.push(`  profiles (${home.profileNames.length}): ${home.profileNames.join(', ')}`)
  lines.push(`  workspace registry: present=${home.workspaceRegistry.present} count=${home.workspaceRegistry.workspaceCount} defaultWorkspaceFound=${home.workspaceRegistry.defaultWorkspaceFound}`)
  lines.push('')
  lines.push('Profile entries:')
  for (const entry of profile.entries) lines.push(`  ${entry.kind.padEnd(5)} ${entry.path}${entry.bytes !== undefined ? ` (${entry.bytes} B)` : ''}${entry.sha256 ? ` sha256=${entry.sha256.slice(0, 16)}…` : ''}${entry.children ? ` [children: ${entry.children.join(', ') || 'none'}]` : ''}`)
  lines.push(`  links: ${profile.nodeModulesLinks.map(link => `${link.name} -> ${link.target}`).join('; ') || '(none)'}`)
  lines.push('  bundles: ' + (profile.manifest?.bundles?.join(', ') || '(none)'))
  lines.push('  dependencies: ' + (profile.manifest?.dependencies?.map(dep => `${dep.name} (${dep.kind} ${dep.target ?? ''})`).join('; ') || '(none)'))
  for (const bundle of bundles) lines.push(`  bundle ${bundle.name}: installed=${bundle.installed} resolved=${bundle.resolvedTo ?? '?'} version=${bundle.version ?? '?'} patch=${bundle.bundlePatch?.join(',') ?? '?'} patchPresent=${bundle.bundlePatchPresent ?? '?'}`)
  lines.push('')
  lines.push(`Workspaces visible from this home (${workspaces.length}):`)
  for (const workspace of workspaces) lines.push(`  - ${workspace.title} -> ${workspace.pathRole}${workspace.pathBasename && workspace.pathRole.startsWith('external:') ? ` (${workspace.pathBasename})` : ''} [sessions=${workspace.sessions}]`)
  lines.push('')
  lines.push(`Policy findings (${findings.filter(finding => finding.severity === 'warning').length} warning, ${findings.filter(finding => finding.severity === 'error').length} error):`)
  if (findings.length === 0) lines.push('  none')
  for (const finding of findings) lines.push(`  [${finding.severity}] ${finding.id}: ${finding.message}`)
  return lines.join('\n')
}

function main() {
  const snapshot = buildSnapshot()
  const findings = policyFindings(snapshot)

  if (mode === 'write-baseline') {
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true })
    fs.writeFileSync(baselinePath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8')
    console.log(`wrote baseline ${roleOfPath(baselinePath)} (${snapshot.observed.profile.entries.length} profile entries, ${snapshot.observed.workspaces.length} workspaces)`)
    return 0
  }

  if (mode === 'json') {
    console.log(JSON.stringify({ ...snapshot, findings }, null, 2))
    return findings.some(finding => finding.severity === 'error') ? 1 : 0
  }

  if (mode === 'check') {
    if (!fs.existsSync(baselinePath)) throw new Error(`baseline not found: ${roleOfPath(baselinePath)}; run --write-baseline first`)
    const baseline = readJson(baselinePath, 'baseline')
    const { diffs, warnings } = profileDiff(baseline, snapshot)
    console.log(`profile-structure check: profile=${profileName} home=${snapshot.homeLabel}`)
    console.log(`baseline: ${roleOfPath(baselinePath)} (generatedAt ${baseline.generatedAt || 'unknown'})`)
    console.log(`profile/manifest drift: ${diffs.length}`)
    for (const diff of diffs) console.log(`  [drift] ${diff}`)
    console.log(`home/workspace drift (warnings): ${warnings.length}`)
    for (const warning of warnings) console.log(`  [warn] ${warning}`)
    console.log(`policy findings: ${findings.length}`)
    for (const finding of findings) console.log(`  [${finding.severity}] ${finding.id}: ${finding.message}`)
    const failed = diffs.length > 0 || findings.some(finding => finding.severity === 'error') || (strict && (warnings.length > 0 || findings.length > 0))
    console.log(failed ? 'RESULT: FAIL' : 'RESULT: PASS (warnings may remain; use --strict to fail on them)')
    return failed ? 1 : 0
  }

  console.log(humanSummary(snapshot, findings))
  return 0
}

try {
  process.exitCode = main()
} catch (error) {
  console.error(`profile-structure-check: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
