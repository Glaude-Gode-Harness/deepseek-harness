import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { openLedger, insertInventoryRecord } from './plugin-gate-ledger.mjs'
import { verifyReferenceCache, DEFAULT_REFERENCE_BASELINE_FILE } from './reference-cache.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
export const DEFAULT_SCOPE = 'settings/plugin-inventory-scope.json'
export const DEFAULT_JSON_OUT = 'docs/audits/aios-plugin-inventory-2026-12-29.json'
export const DEFAULT_MD_OUT = 'docs/audits/aios-plugin-inventory-2026-12-29.md'
export const DEFAULT_DEPENDENCIES_FILE = 'research/aios-plugin-distribution/external-dependencies.json'
export const DEFAULT_CREATED_AT = '2026-12-29T00:00:00.000Z'
export const INVENTORY_SCHEMA = JSON.parse(fs.readFileSync(path.join(repoRoot, 'spec/schemas/aios-plugin-distribution/inventory-record.schema.json'), 'utf8'))

const KINDS = INVENTORY_SCHEMA.properties.kind.enum
const ACTIONS = INVENTORY_SCHEMA.properties.targetAction.enum
const PLANES = INVENTORY_SCHEMA.properties.ownerPlane.enum
const CLASS_STATUSES = INVENTORY_SCHEMA.properties.classificationStatus.enum
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', 'coverage', '.cache',
  'template', 'artifacts', 'backups', '.review', '.dsh', 'vault', 'extensions',
  'sidecar', 'services', 'plans', 'research', 'docs', 'spec', 'scripts', 'test',
  'settings', 'uploads', 'uploads-review',
  '_review', '_market-backup', '_repo-backup', '_scratch', '.agents', '.inspect',
  '.npm-cache', '.dsh-drops', '.dsh-profile-backup', '.project-office',
  'AI-OS-CLOUDFLARE', 'Projects', 'apps', 'packages', 'git-clones', 'vendor',
  '.buildtmp', '.tmp', '.wrangler', 'dist-plugin', 'verification', 'workers',
])
const MAX_DEPTH = 6
const MAX_FILES = 20000

export class InventoryError extends Error {
  constructor(ruleId, message) {
    super(`${ruleId}: ${message}`)
    this.name = 'InventoryError'
    this.ruleId = ruleId
  }
}

function fail(ruleId, message) {
  throw new InventoryError(ruleId, message)
}

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex')
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function isSafeRepoRelative(p) {
  return typeof p === 'string' && p.length > 0 && !p.startsWith('/') && !/^[A-Za-z]:/.test(p) && !p.startsWith('\\\\') && !p.split('/').includes('..')
}

function containsUnsafePathOrSecret(value) {
  if (typeof value !== 'string') return false
  return [
    /(^|[^A-Za-z0-9])[A-Za-z]:[\\/]/,
    /\\\\[A-Za-z0-9_.-]+\\/,
    /(?:^|[\s"'])\/(?:Users|home|root)\//i,
    /~[\\/]/,
    /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/,
    /\bBearer\s+[A-Za-z0-9._~+/-]{10,}/i,
    /\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*["']?[A-Za-z0-9_-]{20,}/i,
  ].some((re) => re.test(value))
}

export function findUnsafeOutput(value, at = '$') {
  if (typeof value === 'string') {
    return containsUnsafePathOrSecret(value) ? at : null
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = findUnsafeOutput(value[i], `${at}[${i}]`)
      if (hit) return hit
    }
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (containsUnsafePathOrSecret(key)) return at
      const hit = findUnsafeOutput(child, `${at}.${key}`)
      if (hit) return hit
    }
  }
  return null
}

function assertSafeOutput(value) {
  const hit = findUnsafeOutput(value)
  if (hit) fail('INVENTORY-UNSAFE-OUTPUT', `forbidden host path or secret-shaped value at ${hit}`)
}

export function normalizeScopeRepositories(scope) {
  if (Array.isArray(scope.primaryBundleSources) && Array.isArray(scope.referenceOnly)) {
    return [
      ...scope.primaryBundleSources.map((r) => ({ ...r, kind: 'primary', repositoryClass: r.class ?? 'primary-bundle-source' })),
      ...scope.referenceOnly.map((r) => ({ ...r, kind: 'reference-only', repositoryClass: r.class ?? 'reference-only' })),
    ]
  }
  if (Array.isArray(scope.repositories)) {
    return scope.repositories.map((r) => ({ ...r, repositoryClass: r.class ?? (r.kind === 'reference-only' ? 'reference-only' : 'primary-bundle-source') }))
  }
  return []
}

export function validateScope(scope) {
  if (!scope || typeof scope !== 'object' || scope.schema !== 1) fail('INVENTORY-SCOPE-MALFORMED', 'scope schema must be 1')
  const splitMode = Array.isArray(scope.primaryBundleSources) || Array.isArray(scope.referenceOnly)
  if (splitMode && (!Array.isArray(scope.primaryBundleSources) || !Array.isArray(scope.referenceOnly))) {
    fail('INVENTORY-SCOPE-MALFORMED', 'split scope must declare both primaryBundleSources and referenceOnly arrays')
  }
  const repositories = normalizeScopeRepositories(scope)
  if (repositories.length === 0) fail('INVENTORY-SCOPE-MALFORMED', 'scope must contain at least one repository')
  const ids = new Set()
  for (const r of repositories) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || typeof r.name !== 'string' || !r.name || typeof r.url !== 'string' || !/^https:\/\//.test(r.url)) {
      fail('INVENTORY-SCOPE-MALFORMED', 'every repository needs id, name and https url')
    }
    if (r.kind !== 'primary' && r.kind !== 'reference-only') fail('INVENTORY-SCOPE-MALFORMED', `invalid repository kind for ${r.id}`)
    if (splitMode) {
      const expectedClass = r.kind === 'primary' ? 'primary-bundle-source' : 'reference-only'
      if (r.class !== expectedClass) fail('INVENTORY-SCOPE-MALFORMED', `repository ${r.id} must declare class ${expectedClass}`)
    }
    if (r.required !== undefined && typeof r.required !== 'boolean') fail('INVENTORY-SCOPE-MALFORMED', `invalid required flag for ${r.id}`)
    if (r.kind === 'primary' && r.disposition !== undefined) {
      if (!r.disposition || typeof r.disposition !== 'object' || r.disposition.status !== 'out-of-scope' || typeof r.disposition.decisionRef !== 'string' || !r.disposition.decisionRef || typeof r.disposition.rationale !== 'string' || !r.disposition.rationale) {
        fail('INVENTORY-SCOPE-MALFORMED', `primary disposition for ${r.id} must be an explicit out-of-scope owner decision with decisionRef and rationale`)
      }
    }
    if (ids.has(r.id)) fail('INVENTORY-SCOPE-MALFORMED', `duplicate repository id ${r.id}`)
    ids.add(r.id)
  }
  const aliases = scope.localAliases ?? []
  if (!Array.isArray(aliases)) fail('INVENTORY-SCOPE-MALFORMED', 'localAliases must be an array')
  const labels = new Set()
  for (const a of aliases) {
    if (!a || typeof a.label !== 'string' || !a.label || !ids.has(a.for)) fail('INVENTORY-SCOPE-MALFORMED', 'alias label/for is invalid')
    if (labels.has(a.label)) fail('INVENTORY-SCOPE-MALFORMED', `duplicate alias label ${a.label}`)
    labels.add(a.label)
  }
  assertSafeOutput(scope)
  return true
}

export function loadDependencyRegister(file = path.join(repoRoot, DEFAULT_DEPENDENCIES_FILE)) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    fail('INVENTORY-DEPENDENCIES-ABSENT', 'external-dependencies register is missing or unreadable')
  }
  let register
  try {
    register = JSON.parse(text)
  } catch {
    fail('INVENTORY-DEPENDENCIES-MALFORMED', 'external-dependencies register is not valid JSON')
  }
  if (!register || (!Array.isArray(register.dependencies) && !Array.isArray(register.referencePins))) fail('INVENTORY-DEPENDENCIES-MALFORMED', 'dependencies or referencePins array is required')
  assertSafeOutput(register)
  const pins = new Map()
  const rows = [
    ...(Array.isArray(register.dependencies) ? register.dependencies : []),
    ...(Array.isArray(register.referencePins) ? register.referencePins : []),
  ]
  for (const dep of rows) {
    if (!dep || typeof dep !== 'object' || typeof dep.registerId !== 'string' || !dep.registerId) continue
    if (typeof dep.sourceRepo !== 'string' || !dep.sourceRepo) continue
    const validCommit = typeof dep.commitSha === 'string' && /^[0-9a-f]{40}$/.test(dep.commitSha)
    const validArtifact = typeof dep.artifactPath === 'string' && isSafeRepoRelative(dep.artifactPath) && fs.existsSync(path.join(repoRoot, dep.artifactPath))
    const validStatus = dep.status === 'VERIFIED'
    const validDate = typeof dep.retrievedAt === 'string' && dep.retrievedAt.length > 0
    const pinned = validCommit && validArtifact && validStatus && validDate
    const existing = pins.get(dep.sourceRepo)
    if (!existing || pinned) pins.set(dep.sourceRepo, { pinned, registerId: dep.registerId, commitSha: dep.commitSha ?? null, artifactPath: dep.artifactPath ?? null, retrievedAt: dep.retrievedAt ?? null, status: dep.status ?? 'UNPINNED' })
  }
  return pins
}

export function loadScope(scopeFile = path.join(repoRoot, DEFAULT_SCOPE)) {
  let text
  try {
    text = fs.readFileSync(scopeFile, 'utf8')
  } catch {
    fail('INVENTORY-SCOPE-ABSENT', 'scope file is missing or unreadable')
  }
  let scope
  try {
    scope = JSON.parse(text)
  } catch {
    fail('INVENTORY-SCOPE-MALFORMED', 'scope file is not valid JSON')
  }
  validateScope(scope)
  return scope
}

function runGit(root, args) {
  let dir = null
  let outFd = null
  let errFd = null
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-inventory-git-'))
    const outPath = path.join(dir, 'out.txt')
    const errPath = path.join(dir, 'err.txt')
    outFd = fs.openSync(outPath, 'w')
    errFd = fs.openSync(errPath, 'w')
    const res = spawnSync('git', ['-c', 'safe.directory=*', '-C', root, ...args], {
      stdio: ['ignore', outFd, errFd],
      windowsHide: true,
    })
    fs.closeSync(outFd)
    fs.closeSync(errFd)
    outFd = null
    errFd = null
    return {
      ok: res.status === 0 && !res.error,
      status: res.status,
      stdout: fs.readFileSync(outPath, 'utf8'),
      stderr: fs.readFileSync(errPath, 'utf8'),
      error: res.error?.code ?? null,
    }
  } catch (err) {
    return { ok: false, status: null, stdout: '', stderr: '', error: err?.code ?? 'SPAWN-FAILED' }
  } finally {
    if (outFd !== null) try { fs.closeSync(outFd) } catch {}
    if (errFd !== null) try { fs.closeSync(errFd) } catch {}
    if (dir) try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
}

function resolveGitDir(root) {
  const dotGit = path.join(root, '.git')
  if (!fs.existsSync(dotGit)) return null
  const st = fs.statSync(dotGit)
  if (st.isDirectory()) return dotGit
  if (!st.isFile()) return null
  const text = fs.readFileSync(dotGit, 'utf8').trim()
  const m = /^gitdir:\s*(.+)$/i.exec(text)
  if (!m) return null
  const gitDir = path.resolve(root, m[1])
  const rel = path.relative(root, gitDir)
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null
  return gitDir
}

function readGitDirFallback(root) {
  const gitDir = resolveGitDir(root)
  if (!gitDir) return { ok: false, reason: 'not a git repository' }
  let headText
  try {
    headText = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim()
  } catch {
    return { ok: false, reason: 'git HEAD is unreadable' }
  }
  let commit = null
  let unborn = false
  if (/^[0-9a-f]{40}$/i.test(headText)) {
    commit = headText.toLowerCase()
  } else {
    const m = /^ref:\s*(\S+)$/.exec(headText)
    if (!m) return { ok: false, reason: 'git HEAD is malformed' }
    const refPath = path.join(gitDir, ...m[1].split('/'))
    if (fs.existsSync(refPath)) {
      const raw = fs.readFileSync(refPath, 'utf8').trim()
      if (/^[0-9a-f]{40}$/i.test(raw)) commit = raw.toLowerCase()
    } else {
      const packed = path.join(gitDir, 'packed-refs')
      if (fs.existsSync(packed)) {
        const line = fs.readFileSync(packed, 'utf8').split(/\r?\n/).find((l) => l.endsWith(` ${m[1]}`))
        if (line && /^[0-9a-f]{40}\b/i.test(line)) commit = line.slice(0, 40).toLowerCase()
      }
    }
    if (!commit) unborn = true
  }
  const entries = fs.readdirSync(root).filter((name) => name !== '.git')
  return { ok: true, commit, unborn, dirty: unborn ? entries.length > 0 : true, source: 'dot-git-fallback', branch: null, detachedHead: false }
}

export function readRepositoryState(root) {
  let stat
  try {
    stat = fs.statSync(root)
  } catch {
    return { ok: false, reason: 'repository root not found' }
  }
  if (!stat.isDirectory()) return { ok: false, reason: 'repository root is not a directory' }
  const entries = fs.readdirSync(root)
  if (entries.length === 0) return { ok: false, reason: 'repository is empty' }
  if (!fs.existsSync(path.join(root, '.git'))) return { ok: false, reason: 'not a git repository' }

  const inside = runGit(root, ['rev-parse', '--is-inside-work-tree'])
  if (!inside.ok || inside.stdout.trim() !== 'true') {
    const fallback = readGitDirFallback(root)
    if (!fallback.ok) return fallback
    return fallback
  }

  const head = runGit(root, ['rev-parse', '--verify', 'HEAD'])
  let commit = null
  let unborn = false
  if (head.ok && /^[0-9a-f]{40}$/i.test(head.stdout.trim())) {
    commit = head.stdout.trim().toLowerCase()
  } else {
    const fallback = readGitDirFallback(root)
    if (fallback.ok && fallback.unborn) {
      unborn = true
      commit = null
    } else {
      return { ok: false, reason: 'git commit state is unreadable' }
    }
  }
  const status = runGit(root, ['status', '--porcelain', '--untracked-files=all'])
  const dirty = status.ok ? status.stdout.trim().length > 0 : true
  const branchProbe = runGit(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
  let branch = branchProbe.ok && branchProbe.stdout.trim() ? branchProbe.stdout.trim() : null
  if (unborn && branch === 'HEAD') branch = null
  const detachedHead = !unborn && branch === 'HEAD'
  return { ok: true, commit, unborn, dirty, source: 'git', branch, detachedHead }
}

function walkCandidateDirs(root) {
  const found = new Set()
  let fileCount = 0
  function walk(dir, rel, depth) {
    if (depth > MAX_DEPTH || fileCount > MAX_FILES) return
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      const childRel = rel === '.' ? entry.name : `${rel}/${entry.name}`
      const childAbs = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue
        walk(childAbs, childRel, depth + 1)
      } else if (entry.isFile()) {
        fileCount += 1
        if (
          entry.name === 'package.json' ||
          entry.name === 'SKILL.md' ||
          entry.name === 'GOVERNANCE.md' ||
          entry.name === 'REFERENCE.md' ||
          entry.name === 'harness.json' ||
          entry.name === 'cordis.patch.yml' ||
          entry.name.endsWith('.archive')
        ) {
          found.add(rel)
        }
      }
    }
  }
  walk(root, '.', 0)
  return [...found].sort((a, b) => a.localeCompare(b))
}

function readJson(abs) {
  let text
  try {
    text = fs.readFileSync(abs, 'utf8')
  } catch {
    fail('INVENTORY-MALFORMED-PACKAGE', 'package.json is unreadable')
  }
  try {
    return JSON.parse(text)
  } catch {
    fail('INVENTORY-MALFORMED-PACKAGE', 'package.json is not valid JSON')
  }
}

function normalizePatch(value) {
  if (typeof value === 'string' && value.length > 0) return value
  if (Array.isArray(value) && value.length > 0 && value.every((x) => typeof x === 'string' && x.length > 0)) return value
  return null
}

function classifyItem(root, rel, repo, repoState) {
  const absDir = rel === '.' ? root : path.join(root, ...rel.split('/'))
  const relPosix = rel === '.' ? '.' : rel.replace(/\\/g, '/')
  if (!isSafeRepoRelative(relPosix) && relPosix !== '.') fail('INVENTORY-PATH-ESCAPE', `unsafe item path ${relPosix}`)
  const pkgPath = path.join(absDir, 'package.json')
  const skillPath = path.join(absDir, 'SKILL.md')
  const govPath = path.join(absDir, 'GOVERNANCE.md')
  const refPath = path.join(absDir, 'REFERENCE.md')
  const harnessPath = path.join(absDir, 'harness.json')
  const cordisPath = path.join(absDir, 'cordis.patch.yml')

  let pkg = null
  if (fs.existsSync(pkgPath)) pkg = readJson(pkgPath)
  let kind = null
  let name = path.basename(absDir) || repo.name
  let version = null
  let patch = null
  let enginesDsh = null

  if (pkg) {
    const packageName = typeof pkg.name === 'string' && pkg.name ? pkg.name : null
    if (pkg.dsh && pkg.dsh.bundle) {
      kind = 'bundle'
    } else if (/(^|\/)(archive|archives|backup|backups|\.inspect)(\/|$)/i.test(relPosix)) {
      kind = 'archive'
    } else if (pkg.aiosApp === true || (pkg.dsh && pkg.dsh.client)) {
      kind = 'app'
    } else if ((pkg.dependencies && (pkg.dependencies.cordis || Object.keys(pkg.dependencies).some((k) => k.startsWith('@cordisjs/')))) || fs.existsSync(cordisPath)) {
      kind = 'plain-cordis'
    } else if (pkg.aiosHarness === true || Array.isArray(pkg.workspaces)) {
      kind = 'harness'
    } else {
      fail('INVENTORY-UNCLASSIFIED', `package at ${relPosix} has no recognized bundle/package classification`)
    }
    if (!packageName) fail('INVENTORY-UNCLASSIFIED', `package at ${relPosix} has no valid name`)
    name = packageName
    version = typeof pkg.version === 'string' ? pkg.version : null
    patch = pkg.dsh?.bundle ? normalizePatch(pkg.dsh.bundle.patch) : null
    enginesDsh = typeof pkg.engines?.dsh === 'string' ? pkg.engines.dsh : null
  } else if (fs.existsSync(skillPath)) {
    kind = 'skill'
  } else if (fs.existsSync(govPath)) {
    kind = 'governance'
  } else if (fs.existsSync(refPath)) {
    kind = 'reference'
  } else if (fs.existsSync(harnessPath)) {
    kind = 'harness'
  } else if (fs.existsSync(cordisPath)) {
    kind = 'plain-cordis'
  } else if (fs.readdirSync(absDir).some((f) => f.endsWith('.archive'))) {
    kind = 'archive'
  } else {
    fail('INVENTORY-UNCLASSIFIED', `candidate at ${relPosix} has no recognized classification`)
  }

  let ownerPlane = 'unknown'
  if (repo.kind === 'reference-only' || kind === 'reference') ownerPlane = 'reference'
  else if (kind === 'governance' || kind === 'harness') ownerPlane = 'system_governance'
  else if (kind === 'bundle' || kind === 'plain-cordis' || kind === 'app' || kind === 'skill') ownerPlane = 'marketplace_apps'

  let targetAction
  if (kind === 'bundle') {
    if (repo.kind === 'reference-only') targetAction = 'hold'
    else if (relPosix === '.' && /aios-desktop-native/.test(name)) targetAction = 'ship'
    else if (/pulsegrid|hello-desktop-app/i.test(relPosix)) targetAction = 'hold'
    else targetAction = 'adapt'
  } else if (kind === 'archive') {
    targetAction = 'archive'
  } else if (kind === 'governance' || kind === 'harness' || kind === 'reference') {
    targetAction = 'exclude'
  } else {
    targetAction = 'adapt'
  }
  if (kind === 'bundle' && /UNLICENSED/i.test(String(pkg?.license ?? ''))) targetAction = 'hold'

  let notes = `${kind} discovered from repository metadata; read-only classification`
  if (pkg?.license === 'UNLICENSED') notes += '; UNLICENSED requires owner decision'
  if (repoState.unborn) notes += '; unborn HEAD (no commits)'

  const item = {
    itemId: `inv-${sha256(`${repo.id}|${relPosix}|${name}`).slice(0, 16)}`,
    runId: '',
    repo: repo.id,
    path: relPosix,
    name,
    version,
    kind,
    dshBundlePatch: patch,
    enginesDsh,
    ownerPlane,
    targetAction,
    sourceCommit: repoState.commit,
    notes,
    classificationStatus: 'classified',
    createdAt: '',
  }
  return item
}

export function validateInventoryRecord(record) {
  const s = INVENTORY_SCHEMA
  for (const key of s.required) {
    if (!(key in record)) fail('INVENTORY-SCHEMA-INVALID', `missing ${key}`)
  }
  if (Object.keys(record).some((k) => !(k in s.properties))) fail('INVENTORY-SCHEMA-INVALID', 'additional property')
  if (!KINDS.includes(record.kind)) fail('INVENTORY-SCHEMA-INVALID', 'invalid kind')
  if (!ACTIONS.includes(record.targetAction)) fail('INVENTORY-SCHEMA-INVALID', 'invalid targetAction')
  if (!PLANES.includes(record.ownerPlane)) fail('INVENTORY-SCHEMA-INVALID', 'invalid ownerPlane')
  if (!CLASS_STATUSES.includes(record.classificationStatus)) fail('INVENTORY-SCHEMA-INVALID', 'invalid classificationStatus')
  if (record.ownerPlane === undefined || record.dshBundlePatch === undefined) fail('INVENTORY-SCHEMA-INVALID', 'required optional-shaped field missing')
  if (!['string', 'object'].includes(typeof record.dshBundlePatch) && record.dshBundlePatch !== null) fail('INVENTORY-SCHEMA-INVALID', 'invalid dshBundlePatch')
  if (!(typeof record.version === 'string' || record.version === null)) fail('INVENTORY-SCHEMA-INVALID', 'invalid version')
  if (!(typeof record.enginesDsh === 'string' || record.enginesDsh === null)) fail('INVENTORY-SCHEMA-INVALID', 'invalid enginesDsh')
  if (!(typeof record.notes === 'string' || record.notes === null)) fail('INVENTORY-SCHEMA-INVALID', 'invalid notes')
  if (!(typeof record.sourceCommit === 'string' || record.sourceCommit === null)) fail('INVENTORY-SCHEMA-INVALID', 'invalid sourceCommit')
  if (typeof record.createdAt !== 'string' || Number.isNaN(Date.parse(record.createdAt))) fail('INVENTORY-SCHEMA-INVALID', 'invalid createdAt')
  return true
}

function readSourceMap(scope, sources = []) {
  const byLabel = new Map()
  for (const raw of sources) {
    if (typeof raw !== 'string') fail('INVENTORY-SOURCE-MALFORMED', 'source must be label=path')
    const idx = raw.indexOf('=')
    if (idx <= 0) fail('INVENTORY-SOURCE-MALFORMED', 'source must be label=path')
    const label = raw.slice(0, idx)
    const runtimePath = raw.slice(idx + 1)
    if (!label || !runtimePath) fail('INVENTORY-SOURCE-MALFORMED', 'source label/path is empty')
    const abs = path.resolve(runtimePath)
    if (!byLabel.has(label)) byLabel.set(label, [])
    byLabel.get(label).push(abs)
  }
  const repositories = normalizeScopeRepositories(scope)
  const aliasToRepo = new Map((scope.localAliases ?? []).map((a) => [a.label, a.for]))
  const repoRoots = new Map()
  for (const [label, paths] of byLabel.entries()) {
    const repoId = repositories.some((r) => r.id === label) ? label : aliasToRepo.get(label)
    if (!repoId) fail('INVENTORY-UNKNOWN-SOURCE-LABEL', `source label ${label} is not in scope or aliases`)
    const existing = repoRoots.get(repoId) ?? []
    for (const p of paths) if (!existing.includes(p)) existing.push(p)
    repoRoots.set(repoId, existing)
  }
  for (const [repoId, roots] of repoRoots.entries()) {
    if (roots.length > 1) fail('INVENTORY-AMBIGUOUS-SOURCE', `multiple runtime roots supplied for ${repoId}`)
  }
  return new Map([...repoRoots.entries()].map(([k, v]) => [k, v[0]]))
}

function sanitizePathLabel(file) {
  const posix = file.replace(/\\/g, '/')
  if (path.isAbsolute(file) || /[A-Za-z]:/.test(file) || posix.startsWith('/')) return path.basename(file)
  return posix
}

export function scanInventory({
  scopeFile = path.join(repoRoot, DEFAULT_SCOPE),
  sources = [],
  createdAt = DEFAULT_CREATED_AT,
  dependenciesFile = path.join(repoRoot, DEFAULT_DEPENDENCIES_FILE),
  referenceCacheRoot = process.env.AIOS_REFERENCE_CACHE ?? null,
  referenceBaselineFile = path.join(repoRoot, DEFAULT_REFERENCE_BASELINE_FILE),
} = {}) {
  const scope = loadScope(scopeFile)
  if (!Number.isFinite(Date.parse(createdAt))) fail('INVENTORY-CREATED-AT-INVALID', 'createdAt must be ISO date-time')
  const repositories = normalizeScopeRepositories(scope)
  const repoRoots = readSourceMap(scope, sources)
  const pins = repositories.some((r) => r.kind === 'reference-only') ? loadDependencyRegister(dependenciesFile) : new Map()
  let referenceVerification = null
  let referenceVerificationError = null
  if (referenceCacheRoot && repositories.some((r) => r.kind === 'reference-only')) {
    try {
      referenceVerification = verifyReferenceCache({
        cacheRoot: referenceCacheRoot,
        dependenciesFile,
        baselineFile: referenceBaselineFile,
        now: createdAt,
        allowIncompletePins: true,
      })
    } catch (err) {
      referenceVerificationError = err
    }
  }
  const referenceVerificationByRepo = new Map((referenceVerification?.references ?? []).map((r) => [r.sourceRepo, r]))
  const repoSummaries = []
  const items = []
  const blocking = []
  const seen = new Set()

  for (const repo of repositories) {
    const isReference = repo.kind === 'reference-only'
    const root = repoRoots.get(repo.id)
    const disposition = !isReference && repo.disposition?.status === 'out-of-scope' ? repo.disposition : null
    if (disposition) {
      repoSummaries.push({
        repo: repo.id,
        scopeKind: repo.kind,
        required: repo.required !== false,
        status: 'out-of-scope',
        pinned: false,
        pinSource: null,
        commit: null,
        unbornHead: false,
        uncommitted: false,
        dirty: null,
        itemCount: 0,
        unavailableReason: null,
        disposition,
      })
      continue
    }

    const state = root ? readRepositoryState(root) : { ok: false, reason: 'no runtime repository root supplied' }
    const pin = isReference ? pins.get(repo.id) : null
    if (isReference && !state.ok) {
      if (pin?.pinned) {
        const verification = referenceVerificationByRepo.get(repo.id)
        if (!referenceCacheRoot) {
          repoSummaries.push({
            repo: repo.id,
            scopeKind: repo.kind,
            required: repo.required !== false,
            status: 'reference-unverified',
            pinned: false,
            pinSource: null,
            commit: pin.commitSha,
            unbornHead: false,
            uncommitted: false,
            dirty: null,
            itemCount: 0,
            unavailableReason: 'reference cache root not supplied; verified cannot be computed',
            pin: { ...pin, verified: false, treeHash: null, cacheDir: null },
          })
          blocking.push({
            id: 'INVENTORY-REFERENCE-CACHE-REQUIRED',
            severity: 'blocking',
            repo: repo.id,
            message: 'reference-only pin requires computed cache verification (--reference-cache <root> or AIOS_REFERENCE_CACHE)',
          })
        } else if (referenceVerificationError || !verification || verification.verified !== true) {
          const reason = verification?.errors?.length
            ? verification.errors.join('; ')
            : (referenceVerificationError?.message ?? 'reference cache verification failed')
          repoSummaries.push({
            repo: repo.id,
            scopeKind: repo.kind,
            required: repo.required !== false,
            status: 'reference-unverified',
            pinned: false,
            pinSource: null,
            commit: pin.commitSha,
            unbornHead: false,
            uncommitted: false,
            dirty: null,
            itemCount: 0,
            unavailableReason: reason,
            pin: { ...pin, verified: false, treeHash: verification?.treeHash ?? null, cacheDir: verification?.cacheDir ?? null },
          })
          blocking.push({
            id: 'INVENTORY-REFERENCE-UNVERIFIED',
            severity: 'blocking',
            repo: repo.id,
            message: reason,
          })
        } else {
          repoSummaries.push({
            repo: repo.id,
            scopeKind: repo.kind,
            required: repo.required !== false,
            status: 'pinned-reference',
            pinned: true,
            pinSource: 'external-dependencies',
            commit: pin.commitSha,
            unbornHead: false,
            uncommitted: false,
            dirty: null,
            itemCount: 0,
            unavailableReason: null,
            pin: {
              ...pin,
              verified: true,
              treeHash: verification.treeHash,
              cacheDir: verification.cacheDir,
              checks: verification.checks,
            },
          })
        }
      } else {
        repoSummaries.push({
          repo: repo.id,
          scopeKind: repo.kind,
          required: repo.required !== false,
          status: 'reference-unpinned',
          pinned: false,
          pinSource: null,
          commit: null,
          unbornHead: false,
          uncommitted: false,
          dirty: null,
          itemCount: 0,
          unavailableReason: `no local root and no verified pin: ${state.reason}`,
          pin: pin ?? null,
        })
        blocking.push({
          id: 'INVENTORY-REFERENCE-UNPINNED',
          severity: 'blocking',
          repo: repo.id,
          message: 'reference-only repository needs a verified commitSha + artifactPath pin in external-dependencies.json or an explicit local source',
        })
      }
      continue
    }

    if (!state.ok) {
      repoSummaries.push({
        repo: repo.id,
        scopeKind: repo.kind,
        required: repo.required !== false,
        status: 'unavailable',
        pinned: false,
        pinSource: null,
        commit: null,
        unbornHead: false,
        uncommitted: false,
        dirty: null,
        itemCount: 0,
        unavailableReason: state.reason,
      })
      if (repo.required !== false) {
        blocking.push({
          id: 'INVENTORY-REPO-UNAVAILABLE',
          severity: 'blocking',
          repo: repo.id,
          message: state.reason,
        })
      }
      continue
    }

    const candidates = walkCandidateDirs(root)
    let repoItems = []
    for (const rel of candidates) {
      const item = classifyItem(root, rel, repo, state)
      if (seen.has(item.itemId)) fail('INVENTORY-AMBIGUOUS-DUPLICATE', `duplicate item id for ${repo.id} ${rel}`)
      seen.add(item.itemId)
      repoItems.push(item)
    }
    if (repoItems.length === 0) {
      repoItems.push({
        itemId: `inv-${sha256(`${repo.id}|.|${repo.name}`).slice(0, 16)}`,
        runId: '',
        repo: repo.id,
        path: '.',
        name: repo.name,
        version: null,
        kind: repo.kind === 'reference-only' ? 'reference' : 'governance',
        dshBundlePatch: null,
        enginesDsh: null,
        ownerPlane: repo.kind === 'reference-only' ? 'reference' : 'system_governance',
        targetAction: 'exclude',
        sourceCommit: state.commit,
        notes: `Repository-level ${repo.kind} record; no package/bundle candidate discovered` + (state.unborn ? '; unborn HEAD (no commits)' : ''),
        classificationStatus: 'classified',
        createdAt,
      })
    }
    for (const item of repoItems) items.push(item)
    const referencePinned = isReference ? Boolean(state.commit || pin?.pinned) : false
    if (isReference && !referencePinned) {
      blocking.push({
        id: 'INVENTORY-REFERENCE-UNPINNED',
        severity: 'blocking',
        repo: repo.id,
        message: 'reference-only local source has no commit pin; record an evidenced commitSha + artifactPath or a committed source',
      })
    }
    repoSummaries.push({
      repo: repo.id,
      scopeKind: repo.kind,
      required: repo.required !== false,
      status: 'scanned',
      pinned: referencePinned,
      pinSource: isReference ? (pin?.pinned ? 'external-dependencies' : (state.commit ? 'local-scan' : null)) : null,
      commit: state.commit,
      branch: state.branch ?? null,
      detachedHead: state.detachedHead ?? null,
      unbornHead: state.unborn,
      uncommitted: state.unborn,
      dirty: state.dirty,
      itemCount: repoItems.length,
      unavailableReason: null,
    })
  }

  repoSummaries.sort((a, b) => a.repo.localeCompare(b.repo))
  items.sort((a, b) => `${a.repo}|${a.path}|${a.itemId}`.localeCompare(`${b.repo}|${b.path}|${b.itemId}`))
  blocking.sort((a, b) => `${a.repo ?? ''}|${a.id}`.localeCompare(`${b.repo ?? ''}|${b.id}`))

  const primaryComplete = repoSummaries.filter((r) => r.scopeKind === 'primary').every((r) => r.status === 'scanned' || r.status === 'out-of-scope' || (r.required === false && r.status === 'unavailable'))
  const referencesComplete = repoSummaries.filter((r) => r.scopeKind === 'reference-only').every((r) => r.pinned === true && (r.status === 'pinned-reference' || r.status === 'scanned'))
  const complete = blocking.length === 0 && primaryComplete && referencesComplete && items.every((i) => i.classificationStatus === 'classified')
  const runId = `inv-${sha256(canonical({ scopeVersion: scope.scopeVersion, repositories: repoSummaries, items: items.map((i) => ({ ...i, runId: '', createdAt: '' })) })).slice(0, 16)}`
  for (const item of items) {
    item.runId = runId
    item.createdAt = createdAt
    validateInventoryRecord(item)
  }
  const primarySnapshot = repoSummaries
    .filter((r) => r.scopeKind === 'primary')
    .map((r) => ({
      repo: r.repo,
      status: r.status,
      commit: r.commit,
      branch: r.branch ?? null,
      detachedHead: r.detachedHead ?? null,
      dirty: r.dirty,
    }))
  const result = {
    schema: 1,
    scanId: runId,
    runId,
    generatedAt: createdAt,
    mode: 'read_only_local_bounded',
    scope: sanitizePathLabel(scopeFile),
    scopeVersion: scope.scopeVersion,
    scopeMode: Array.isArray(scope.primaryBundleSources) ? 'split-primary-reference' : 'legacy-repositories',
    scopeOwnerApproved: scope.ownerApproved === true,
    complete,
    status: complete ? 'COMPLETE' : 'HOLD',
    migrationDecision: complete && scope.ownerApproved === true ? 'ELIGIBLE_FOR_OWNER_REVIEW' : 'HOLD',
    scopeCounts: {
      total: repositories.length,
      primary: repositories.filter((r) => r.kind === 'primary').length,
      referenceOnly: repositories.filter((r) => r.kind === 'reference-only').length,
      aliases: (scope.localAliases ?? []).length,
    },
    snapshot: {
      kind: 'point-in-time-working-tree-scan',
      capturedAt: createdAt,
      primarySourcesPinnedInReferenceCache: false,
      note: 'Primary bundle sources are scanned in place from the local working trees found on the host. Their current HEAD commit, branch or detached state, and dirty state are recorded per repository. They are not detached at pinned commits and the scan is a point-in-time snapshot, not a clean-checkout reproduction. Reference-only repositories are verified from the frozen reference cache.',
      primary: primarySnapshot,
    },
    repositories: repoSummaries,
    items,
    blocking,
  }
  assertSafeOutput(result)
  return result
}

function mdEscape(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

export function renderInventoryMarkdown(result) {
  const lines = [
    '# AI OS plugin inventory',
    '',
    `- **Generated:** ${result.generatedAt}`,
    `- **Run:** ${result.runId}`,
    `- **Mode:** ${result.mode}`,
    `- **Status:** ${result.status}`,
    `- **Complete:** ${result.complete ? 'yes' : 'no'}`,
    `- **Migration decision:** ${result.migrationDecision}`,
    `- **Scope owner approved:** ${result.scopeOwnerApproved ? 'yes' : 'no'}`,
    `- **Scope mode:** ${result.scopeMode}`,
    `- **Scope repositories:** ${result.scopeCounts.total} (${result.scopeCounts.primary} primary, ${result.scopeCounts.referenceOnly} reference-only); aliases/copies: ${result.scopeCounts.aliases}`,
    '- **Snapshot semantics:** point-in-time working-tree scan; primary sources are read in place at their current HEAD (not detached at pinned commits). Commit, branch/detached and dirty state are recorded below; reference-only pins come from the frozen reference cache.',
    '',
    '## Primary source snapshot',
    '',
    '| Repository | Status | HEAD | Branch | Detached | Dirty |',
    '|---|---|---|---|---|---|',
    ...result.snapshot.primary.map((r) => `| ${mdEscape(r.repo)} | ${r.status} | ${r.commit ?? 'null'} | ${mdEscape(r.branch ?? 'n/a')} | ${r.detachedHead === true ? 'yes' : r.detachedHead === false ? 'no' : 'n/a'} | ${r.dirty === null ? 'n/a' : r.dirty ? 'yes' : 'no'} |`),
    '',
    '## Repositories',
    '',
    '| Repository | Scope | Status | Pinned | Verified | Commit | Unborn | Dirty | Items | Unavailable reason |',
    '|---|---|---|---|---|---|---|---|---:|---|',
    ...result.repositories.map((r) => `| ${mdEscape(r.repo)} | ${r.scopeKind} | ${r.status} | ${r.pinned ? 'yes' : 'no'} | ${r.pin?.verified === true ? 'yes' : 'no'} | ${r.commit ?? 'null'} | ${r.unbornHead ? 'yes' : 'no'} | ${r.dirty === null ? 'n/a' : r.dirty ? 'yes' : 'no'} | ${r.itemCount} | ${mdEscape(r.unavailableReason ?? '')} |`),
    '',
    '## Blocking findings',
    '',
    ...(result.blocking.length ? result.blocking.map((b) => `- \`${b.id}\` — ${mdEscape(b.repo)}: ${mdEscape(b.message)}`) : ['- none']),
    '',
    '## Items',
    '',
    '| Item | Repository | Path | Name | Version | Kind | Target action | Owner plane | Source commit | Classification | Notes |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...result.items.map((i) => `| ${i.itemId} | ${mdEscape(i.repo)} | ${mdEscape(i.path)} | ${mdEscape(i.name)} | ${mdEscape(i.version ?? '')} | ${i.kind} | ${i.targetAction} | ${i.ownerPlane} | ${i.sourceCommit ?? 'null'} | ${i.classificationStatus} | ${mdEscape(i.notes ?? '')} |`),
    '',
  ]
  const markdown = lines.join('\n')
  assertSafeOutput(markdown)
  return markdown
}

export function writeInventoryOutputs(result, { format = 'both', jsonOut = path.join(repoRoot, DEFAULT_JSON_OUT), mdOut = path.join(repoRoot, DEFAULT_MD_OUT), ledgerPath = null } = {}) {
  if (!['json', 'markdown', 'both'].includes(format)) fail('INVENTORY-USAGE', '--format must be json, markdown or both')
  const json = JSON.stringify(result, null, 2) + '\n'
  const markdown = renderInventoryMarkdown(result)
  if (format === 'json' || format === 'both') assertSafeOutput(json)
  if (format === 'markdown' || format === 'both') assertSafeOutput(markdown)
  if (format === 'json' || format === 'both') {
    fs.mkdirSync(path.dirname(jsonOut), { recursive: true })
    fs.writeFileSync(jsonOut, json, 'utf8')
  }
  if (format === 'markdown' || format === 'both') {
    fs.mkdirSync(path.dirname(mdOut), { recursive: true })
    fs.writeFileSync(mdOut, markdown, 'utf8')
  }
  if (ledgerPath) {
    fs.mkdirSync(path.dirname(ledgerPath), { recursive: true })
    const db = openLedger(ledgerPath)
    for (const item of result.items) insertInventoryRecord(db, item)
    db.close()
  }
  return { jsonOut, mdOut }
}

export function parseArgs(argv) {
  const opts = {
    scan: false,
    help: false,
    scopeFile: null,
    sources: [],
    format: 'both',
    jsonOut: null,
    mdOut: null,
    ledgerPath: null,
    dependenciesFile: null,
    referenceCacheRoot: process.env.AIOS_REFERENCE_CACHE ?? null,
    referenceBaselineFile: null,
    requireComplete: false,
    createdAt: DEFAULT_CREATED_AT,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--scan') opts.scan = true
    else if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--require-complete' || arg === '--migration-check') opts.requireComplete = true
    else if (arg === '--scope') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--scope requires a value'); opts.scopeFile = v }
    else if (arg === '--source') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--source requires a value'); opts.sources.push(v) }
    else if (arg === '--format') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--format requires a value'); opts.format = v }
    else if (arg === '--json-out') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--json-out requires a value'); opts.jsonOut = v }
    else if (arg === '--md-out') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--md-out requires a value'); opts.mdOut = v }
    else if (arg === '--ledger') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--ledger requires a value'); opts.ledgerPath = v }
    else if (arg === '--dependencies') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--dependencies requires a value'); opts.dependenciesFile = v }
    else if (arg === '--reference-cache') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--reference-cache requires a value'); opts.referenceCacheRoot = v }
    else if (arg === '--reference-baseline') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--reference-baseline requires a value'); opts.referenceBaselineFile = v }
    else if (arg === '--created-at') { const v = argv[++i]; if (!v) fail('INVENTORY-USAGE', '--created-at requires a value'); opts.createdAt = v }
    else fail('INVENTORY-USAGE', `unknown option ${arg}`)
  }
  if (!opts.help && !opts.scan) fail('INVENTORY-USAGE', 'use --scan (or --help)')
  if (opts.format === null || opts.format === undefined || opts.format === '') fail('INVENTORY-USAGE', '--format requires a value')
  if (opts.createdAt === null || opts.createdAt === undefined || opts.createdAt === '') fail('INVENTORY-USAGE', '--created-at requires a value')
  if (opts.sources.some((s) => !s)) fail('INVENTORY-USAGE', '--source requires label=path')
  return opts
}

export function cli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help) {
    console.log('Usage: node scripts/plugin-inventory.mjs --scan [--scope <file>] [--dependencies <file>] [--reference-cache <root>] [--reference-baseline <file>] [--source <label>=<runtime-path>]... [--format json|markdown|both] [--json-out <file>] [--md-out <file>] [--ledger <file>] [--require-complete] [--created-at <iso>]')
    return 0
  }
  const sources = opts.sources.length > 0 ? opts.sources : []
  const result = scanInventory({
    scopeFile: opts.scopeFile ? path.resolve(opts.scopeFile) : path.join(repoRoot, DEFAULT_SCOPE),
    sources,
    createdAt: opts.createdAt,
    dependenciesFile: opts.dependenciesFile ? path.resolve(opts.dependenciesFile) : path.join(repoRoot, DEFAULT_DEPENDENCIES_FILE),
    referenceCacheRoot: opts.referenceCacheRoot ? path.resolve(opts.referenceCacheRoot) : null,
    referenceBaselineFile: opts.referenceBaselineFile ? path.resolve(opts.referenceBaselineFile) : path.join(repoRoot, DEFAULT_REFERENCE_BASELINE_FILE),
  })
  const outputs = writeInventoryOutputs(result, {
    format: opts.format,
    jsonOut: opts.jsonOut ? path.resolve(opts.jsonOut) : path.join(repoRoot, DEFAULT_JSON_OUT),
    mdOut: opts.mdOut ? path.resolve(opts.mdOut) : path.join(repoRoot, DEFAULT_MD_OUT),
    ledgerPath: opts.ledgerPath ? path.resolve(opts.ledgerPath) : null,
  })
  console.log(JSON.stringify({
    ok: true,
    runId: result.runId,
    status: result.status,
    complete: result.complete,
    migrationDecision: result.migrationDecision,
    repositories: result.repositories.length,
    scanned: result.repositories.filter((r) => r.status === 'scanned').length,
    unavailable: result.repositories.filter((r) => r.status === 'unavailable').length,
    pinnedReferences: result.repositories.filter((r) => r.status === 'pinned-reference').length,
    verifiedReferences: result.repositories.filter((r) => r.status === 'pinned-reference' && r.pin?.verified === true).length,
    unverifiedReferences: result.repositories.filter((r) => r.status === 'reference-unverified').length,
    unpinnedReferences: result.repositories.filter((r) => r.status === 'reference-unpinned').length,
    outOfScope: result.repositories.filter((r) => r.status === 'out-of-scope').length,
    items: result.items.length,
    blocking: result.blocking.length,
    outputs: { json: sanitizePathLabel(opts.jsonOut ?? DEFAULT_JSON_OUT), markdown: sanitizePathLabel(opts.mdOut ?? DEFAULT_MD_OUT) },
  }, null, 2))
  if (opts.requireComplete && !result.complete) return 1
  return 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = cli()
  } catch (err) {
    console.error(`INVENTORY ERROR ${err?.message ?? String(err)}`)
    process.exitCode = 1
  }
}
