import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
export const DEFAULT_DEPENDENCIES_FILE = 'research/aios-plugin-distribution/external-dependencies.json'
export const DEFAULT_REFERENCE_BASELINE_FILE = 'research/aios-plugin-distribution/reference-baseline-manifest.json'
export const DEFAULT_VERIFICATION_REPORT = 'research/aios-plugin-distribution/reference-cache-verification.json'
export const CACHE_INDEX_BASENAME = 'cache-index.json'
export const CACHE_PATH_CONVENTION = '<cache-root>/<org>__<repo>'

export class ReferenceCacheError extends Error {
  constructor(ruleId, message) {
    super(`${ruleId}: ${message}`)
    this.name = 'ReferenceCacheError'
    this.ruleId = ruleId
  }
}

function fail(ruleId, message) {
  throw new ReferenceCacheError(ruleId, message)
}

function resolveWorkspaceFile(file, defaultRel) {
  if (!file) return path.join(repoRoot, defaultRel)
  return path.isAbsolute(file) ? file : path.resolve(process.cwd(), file)
}

function assertCacheRootOutsideRepo(cacheRoot) {
  if (typeof cacheRoot !== 'string' || !cacheRoot.trim()) {
    fail('REFERENCE-CACHE-ROOT-REQUIRED', 'cache root is required (pass --cache-root <outside-workspace-dir> or set AIOS_REFERENCE_CACHE; see research/aios-plugin-distribution/reference-source-pins.md)')
  }
  const resolved = path.resolve(cacheRoot)
  const rel = path.relative(repoRoot, resolved)
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    fail('REFERENCE-CACHE-INSIDE-REPO', 'reference cache root must be outside the workspace repository')
  }
  return resolved
}

function isSafeRelativeDir(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || value.startsWith('/') || /^[A-Za-z]:/.test(value)) return false
  const parts = value.split('/')
  return parts.length > 0 && parts.every((part) => part && part !== '.' && part !== '..')
}

export function referenceCacheDirName(sourceRepo) {
  if (typeof sourceRepo !== 'string' || !/^[^/]+\/[^/]+$/.test(sourceRepo)) fail('REFERENCE-REPO-INVALID', 'sourceRepo must be owner/repo')
  return sourceRepo.replace('/', '__')
}

function runGit(cwd, args) {
  let dir = null
  let outFd = null
  let errFd = null
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-reference-git-'))
    const hooksDir = path.join(dir, 'hooks')
    fs.mkdirSync(hooksDir, { recursive: true })
    const outPath = path.join(dir, 'out.txt')
    const errPath = path.join(dir, 'err.txt')
    outFd = fs.openSync(outPath, 'w')
    errFd = fs.openSync(errPath, 'w')
    const res = spawnSync('git', [
      '-c', 'core.fsmonitor=false',
      '-c', `core.hooksPath=${hooksDir}`,
      '-c', 'core.untrackedCache=false',
      '-c', 'submodule.recurse=false',
      '-C', cwd,
      ...args,
    ], {
      stdio: ['ignore', outFd, errFd],
      windowsHide: true,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' },
    })
    fs.closeSync(outFd)
    fs.closeSync(errFd)
    outFd = null
    errFd = null
    return {
      ok: res.status === 0 && !res.error,
      status: res.status,
      stdout: fs.readFileSync(outPath, 'utf8').trim(),
      stderr: fs.readFileSync(errPath, 'utf8').trim(),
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

function readJsonFile(file, ruleId, label) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    fail(ruleId, `${label} is missing or unreadable`)
  }
  try {
    return JSON.parse(text)
  } catch {
    fail(ruleId, `${label} is not valid JSON`)
  }
}

export function loadReferencePins(file = null, { allowIncomplete = false } = {}) {
  const abs = resolveWorkspaceFile(file, DEFAULT_DEPENDENCIES_FILE)
  const register = readJsonFile(abs, 'REFERENCE-PINS-MALFORMED', 'external-dependencies register')
  if (!register || !Array.isArray(register.referencePins)) fail('REFERENCE-PINS-MALFORMED', 'referencePins array is required')
  const pins = []
  const seen = new Set()
  for (const dep of register.referencePins) {
    if (!dep || typeof dep.sourceRepo !== 'string' || !/^[^/]+\/[^/]+$/.test(dep.sourceRepo)) fail('REFERENCE-PIN-INVALID', 'every reference pin needs owner/repo sourceRepo')
    if (seen.has(dep.sourceRepo)) fail('REFERENCE-PIN-DUPLICATE', `duplicate reference pin for ${dep.sourceRepo}`)
    seen.add(dep.sourceRepo)
    const validCommit = typeof dep.commitSha === 'string' && /^[0-9a-f]{40}$/.test(dep.commitSha)
    const validArtifact = typeof dep.artifactPath === 'string' && isSafeRelativeDir(dep.artifactPath) && (() => {
      const abs = path.resolve(repoRoot, ...dep.artifactPath.split('/'))
      const rel = path.relative(repoRoot, abs)
      return !rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(abs)
    })()
    const validDate = typeof dep.retrievedAt === 'string' && dep.retrievedAt.length > 0
    const complete = validCommit && validArtifact && validDate && dep.status === 'VERIFIED'
    if (!complete && !allowIncomplete) fail('REFERENCE-PIN-INCOMPLETE', `${dep.sourceRepo} is not a complete VERIFIED pin`)
    pins.push({
      registerId: typeof dep.registerId === 'string' ? dep.registerId : null,
      sourceRepo: dep.sourceRepo,
      commitSha: validCommit ? dep.commitSha : null,
      retrievedAt: validDate ? dep.retrievedAt : null,
      artifactPath: validArtifact ? dep.artifactPath : null,
      status: typeof dep.status === 'string' ? dep.status : 'UNPINNED',
      complete,
    })
  }
  return { pins, file: abs }
}

export function loadReferenceBaseline(file = null) {
  const abs = resolveWorkspaceFile(file, DEFAULT_REFERENCE_BASELINE_FILE)
  if (!fs.existsSync(abs)) fail('REFERENCE-BASELINE-ABSENT', 'reference-baseline manifest is missing')
  const manifest = readJsonFile(abs, 'REFERENCE-BASELINE-MALFORMED', 'reference-baseline manifest')
  if (!manifest || manifest.schema !== 1 || manifest.kind !== 'reference-baseline-manifest' || !Array.isArray(manifest.references)) {
    fail('REFERENCE-BASELINE-MALFORMED', 'reference-baseline manifest shape is invalid')
  }
  const entries = new Map()
  for (const entry of manifest.references) {
    if (!entry || typeof entry.sourceRepo !== 'string' || !/^[^/]+\/[^/]+$/.test(entry.sourceRepo)) fail('REFERENCE-BASELINE-MALFORMED', 'baseline reference needs owner/repo sourceRepo')
    if (entries.has(entry.sourceRepo)) fail('REFERENCE-BASELINE-MALFORMED', `duplicate baseline entry for ${entry.sourceRepo}`)
    if (typeof entry.commitSha !== 'string' || !/^[0-9a-f]{40}$/.test(entry.commitSha)) fail('REFERENCE-BASELINE-MALFORMED', `${entry.sourceRepo} baseline commitSha is invalid`)
    if (typeof entry.treeHash !== 'string' || !/^[0-9a-f]{40}$/.test(entry.treeHash)) fail('REFERENCE-BASELINE-MALFORMED', `${entry.sourceRepo} baseline treeHash is invalid`)
    if (typeof entry.retrievedAt !== 'string' || !entry.retrievedAt) fail('REFERENCE-BASELINE-MALFORMED', `${entry.sourceRepo} baseline retrievedAt is missing`)
    const expectedDir = referenceCacheDirName(entry.sourceRepo)
    if (entry.cacheDir !== expectedDir) fail('REFERENCE-BASELINE-MALFORMED', `${entry.sourceRepo} cacheDir must follow ${CACHE_PATH_CONVENTION}`)
    entries.set(entry.sourceRepo, {
      sourceRepo: entry.sourceRepo,
      commitSha: entry.commitSha,
      treeHash: entry.treeHash,
      retrievedAt: entry.retrievedAt,
      cacheDir: entry.cacheDir,
    })
  }
  return { entries, file: abs, manifest }
}

export function loadCacheIndex(file, cacheRoot) {
  if (!fs.existsSync(file)) fail('REFERENCE-CACHE-INDEX-ABSENT', 'local reference cache index is missing')
  const index = readJsonFile(file, 'REFERENCE-CACHE-INDEX-MALFORMED', 'local reference cache index')
  if (!index || index.schema !== 1 || index.kind !== 'reference-cache-index' || !Array.isArray(index.entries)) {
    fail('REFERENCE-CACHE-INDEX-MALFORMED', 'local reference cache index shape is invalid')
  }
  const root = path.resolve(cacheRoot)
  const entries = new Map()
  for (const entry of index.entries) {
    if (!entry || typeof entry.sourceRepo !== 'string' || !/^[^/]+\/[^/]+$/.test(entry.sourceRepo)) fail('REFERENCE-CACHE-INDEX-MALFORMED', 'cache index entry needs owner/repo sourceRepo')
    if (entries.has(entry.sourceRepo)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `duplicate cache index entry for ${entry.sourceRepo}`)
    if (typeof entry.commitSha !== 'string' || !/^[0-9a-f]{40}$/.test(entry.commitSha)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${entry.sourceRepo} cache index commitSha is invalid`)
    if (typeof entry.treeHash !== 'string' || !/^[0-9a-f]{40}$/.test(entry.treeHash)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${entry.sourceRepo} cache index treeHash is invalid`)
    if (!isSafeRelativeDir(entry.localDir)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${entry.sourceRepo} localDir must be a safe cache-relative directory`)
    const resolved = path.resolve(root, entry.localDir)
    const rel = path.relative(root, resolved)
    if (rel.startsWith('..') || path.isAbsolute(rel)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${entry.sourceRepo} localDir escapes the cache root`)
    entries.set(entry.sourceRepo, {
      sourceRepo: entry.sourceRepo,
      registerId: typeof entry.registerId === 'string' ? entry.registerId : null,
      commitSha: entry.commitSha,
      treeHash: entry.treeHash,
      retrievedAt: typeof entry.retrievedAt === 'string' ? entry.retrievedAt : null,
      localDir: entry.localDir,
    })
  }
  return { entries, file, index }
}

function inspectDirectory(dir) {
  const checks = {
    exists: false,
    gitRepository: false,
    headMatches: false,
    detached: false,
    clean: false,
    treeMatches: false,
  }
  const errors = []
  let stat = null
  try {
    stat = fs.statSync(dir)
  } catch {
    errors.push('cache directory is missing')
    return { checks, errors, head: null, treeHash: null, status: [], ok: false }
  }
  if (!stat.isDirectory()) {
    errors.push('cache path is not a directory')
    return { checks, errors, head: null, treeHash: null, status: [], ok: false }
  }
  checks.exists = true
  const inside = runGit(dir, ['rev-parse', '--is-inside-work-tree'])
  checks.gitRepository = inside.ok && inside.stdout === 'true'
  if (!checks.gitRepository) {
    errors.push('cache path is not a git work tree')
    return { checks, errors, head: null, treeHash: null, status: [], ok: false }
  }
  const head = runGit(dir, ['rev-parse', '--verify', 'HEAD'])
  const tree = runGit(dir, ['rev-parse', '--verify', 'HEAD^{tree}'])
  const abbrev = runGit(dir, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const status = runGit(dir, ['status', '--porcelain', '--untracked-files=all'])
  const headSha = head.ok && /^[0-9a-f]{40}$/.test(head.stdout) ? head.stdout : null
  const treeHash = tree.ok && /^[0-9a-f]{40}$/.test(tree.stdout) ? tree.stdout : null
  checks.detached = abbrev.ok && abbrev.stdout === 'HEAD'
  checks.clean = status.ok && status.stdout === ''
  if (!headSha) errors.push('HEAD commit is unreadable')
  if (!treeHash) errors.push('HEAD tree hash is unreadable')
  if (!checks.detached) errors.push('cache checkout is not detached HEAD')
  if (!checks.clean) errors.push('cache work tree is not clean')
  return {
    checks,
    errors,
    head: headSha,
    treeHash,
    status: status.ok ? status.stdout.split(/\r?\n/).filter(Boolean) : [],
    ok: checks.exists && checks.gitRepository && checks.detached && checks.clean && Boolean(headSha) && Boolean(treeHash),
  }
}

function verificationResult(pin, baselineEntry, localDir, state) {
  const checks = {
    exists: state.checks.exists,
    gitRepository: state.checks.gitRepository,
    headMatches: Boolean(state.head && state.head === pin.commitSha),
    detached: state.checks.detached,
    clean: state.checks.clean,
    treeMatches: Boolean(baselineEntry && state.treeHash && state.treeHash === baselineEntry.treeHash),
  }
  const errors = [...state.errors]
  if (state.checks.exists && state.checks.gitRepository) {
    if (!checks.headMatches) errors.push(`HEAD ${state.head ?? 'unknown'} does not match pinned commit ${pin.commitSha}`)
    if (baselineEntry && !checks.treeMatches) errors.push(`HEAD tree ${state.treeHash ?? 'unknown'} does not match recorded tree ${baselineEntry.treeHash}`)
  }
  const verified = Boolean(baselineEntry) && Object.values(checks).every(Boolean)
  return {
    registerId: pin.registerId,
    sourceRepo: pin.sourceRepo,
    commitSha: pin.commitSha,
    treeHash: state.treeHash ?? baselineEntry?.treeHash ?? null,
    recordedTreeHash: baselineEntry?.treeHash ?? null,
    retrievedAt: baselineEntry?.retrievedAt ?? pin.retrievedAt,
    cacheDir: localDir,
    verified,
    checks,
    errors,
  }
}

export function verifyReferenceCache({
  cacheRoot,
  cacheIndexFile = null,
  dependenciesFile = null,
  baselineFile = null,
  now = new Date().toISOString(),
  allowIncompletePins = false,
} = {}) {
  const root = assertCacheRootOutsideRepo(cacheRoot)
  const deps = loadReferencePins(dependenciesFile, { allowIncomplete: allowIncompletePins })
  const baseline = loadReferenceBaseline(baselineFile)
  const indexAbs = cacheIndexFile
    ? (path.isAbsolute(cacheIndexFile) ? cacheIndexFile : path.resolve(process.cwd(), cacheIndexFile))
    : path.join(root, CACHE_INDEX_BASENAME)
  const index = loadCacheIndex(indexAbs, root)
  const results = []
  const globalErrors = []
  const checkedRepos = new Set()

  for (const pin of deps.pins) {
    if (!pin.complete) continue
    checkedRepos.add(pin.sourceRepo)
    const baselineEntry = baseline.entries.get(pin.sourceRepo)
    const indexEntry = index.entries.get(pin.sourceRepo)
    if (!baselineEntry) {
      globalErrors.push(`${pin.sourceRepo} is missing from the reference-baseline manifest`)
      continue
    }
    if (baselineEntry.commitSha !== pin.commitSha) {
      globalErrors.push(`${pin.sourceRepo} baseline commit ${baselineEntry.commitSha} does not match authority pin ${pin.commitSha}`)
    }
    if (!indexEntry) {
      globalErrors.push(`${pin.sourceRepo} is missing from the local cache index`)
      continue
    }
    if (indexEntry.commitSha !== pin.commitSha) {
      globalErrors.push(`${pin.sourceRepo} cache index commit ${indexEntry.commitSha} does not match authority pin ${pin.commitSha}`)
    }
    if (indexEntry.treeHash !== baselineEntry.treeHash) {
      globalErrors.push(`${pin.sourceRepo} cache index tree ${indexEntry.treeHash} does not match baseline tree ${baselineEntry.treeHash}`)
    }
    const absDir = path.resolve(root, indexEntry.localDir)
    const rel = path.relative(root, absDir)
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      globalErrors.push(`${pin.sourceRepo} cache index localDir escapes the cache root`)
      continue
    }
    try {
      const realRoot = fs.realpathSync(root)
      const realAbs = fs.realpathSync(absDir)
      const realRel = path.relative(realRoot, realAbs)
      if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
        globalErrors.push(`${pin.sourceRepo} cache index localDir resolves outside the cache root`)
        continue
      }
    } catch {
      // A missing directory is reported by inspectDirectory as exists:false.
    }
    const state = inspectDirectory(absDir)
    results.push(verificationResult(pin, baselineEntry, indexEntry.localDir, state))
  }

  for (const repo of baseline.entries.keys()) {
    if (!checkedRepos.has(repo)) globalErrors.push(`${repo} is in the reference-baseline manifest but has no complete authority pin`)
  }
  if (deps.pins.some((p) => !p.complete) && !allowIncompletePins) {
    globalErrors.push('one or more reference pins are incomplete')
  }
  results.sort((a, b) => a.sourceRepo.localeCompare(b.sourceRepo))
  const verifiedCount = results.filter((r) => r.verified).length
  const unverifiedCount = results.length - verifiedCount
  const verified = unverifiedCount === 0 && globalErrors.length === 0
  return {
    schema: 1,
    kind: 'reference-cache-verification',
    verifiedAt: now,
    cacheIndex: path.basename(indexAbs),
    connections: {
      pinAuthority: 'external-dependencies.json referencePins',
      frozenBaseline: 'reference-baseline-manifest.json',
      localPathMapping: 'cache-index.json',
    },
    summary: {
      referenced: deps.pins.length,
      checked: results.length,
      verified: verifiedCount,
      unverified: unverifiedCount,
      globalErrors: globalErrors.length,
    },
    verified,
    globalErrors,
    references: results,
  }
}

export function refreshReferenceCache({
  cacheRoot,
  cacheIndexFile = null,
  dependenciesFile = null,
  baselineFile = null,
  pinBaseline = false,
  rePin = false,
  now = new Date().toISOString(),
} = {}) {
  // Cache-only baseline refresh: this Phase 1 tool never materializes, fetches or moves
  // a cache checkout. The operator materializes every pinned commit outside the tool
  // (REQ-013), then records the observed tree hashes here explicitly with
  // --pin-baseline or --re-pin.
  const root = assertCacheRootOutsideRepo(cacheRoot)
  const deps = loadReferencePins(dependenciesFile)
  const baselineAbs = resolveWorkspaceFile(baselineFile, DEFAULT_REFERENCE_BASELINE_FILE)
  const baselineExists = fs.existsSync(baselineAbs)
  const existingBaseline = baselineExists ? loadReferenceBaseline(baselineAbs) : { entries: new Map(), file: baselineAbs }
  const indexAbs = cacheIndexFile
    ? (path.isAbsolute(cacheIndexFile) ? cacheIndexFile : path.resolve(process.cwd(), cacheIndexFile))
    : path.join(root, CACHE_INDEX_BASENAME)
  const existingIndex = fs.existsSync(indexAbs) ? loadCacheIndex(indexAbs, root) : { entries: new Map(), file: indexAbs }
  const writeBaseline = Boolean(pinBaseline || rePin)
  if (writeBaseline && baselineExists && !rePin) {
    fail('REFERENCE-BASELINE-EXISTS', 'reference baseline already exists; pass --re-pin to deliberately replace it')
  }
  const entries = []
  for (const pin of deps.pins) {
    const conventionDir = referenceCacheDirName(pin.sourceRepo)
    const indexEntry = existingIndex.entries.get(pin.sourceRepo)
    const localDir = indexEntry?.localDir ?? conventionDir
    if (!isSafeRelativeDir(localDir)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${pin.sourceRepo} localDir must be a safe cache-relative directory`)
    const dir = path.resolve(root, localDir)
    const rel = path.relative(root, dir)
    if (rel.startsWith('..') || path.isAbsolute(rel)) fail('REFERENCE-CACHE-INDEX-MALFORMED', `${pin.sourceRepo} localDir escapes the cache root`)
    const baselineEntry = existingBaseline.entries.get(pin.sourceRepo)
    if (!fs.existsSync(dir)) {
      fail('REFERENCE-CACHE-MISSING', `${pin.sourceRepo}: cache directory ${localDir} is missing; materialize the pinned checkout outside this tool, then re-run --verify`)
    }
    const state = inspectDirectory(dir)
    if (!state.ok) fail('REFERENCE-CACHE-STATE-INVALID', `${pin.sourceRepo}: existing cache directory is not a clean detached git checkout (${state.errors.join('; ')})`)
    if (state.head !== pin.commitSha) {
      fail('REFERENCE-CACHE-HEAD-MISMATCH', `${pin.sourceRepo}: cache is at ${state.head ?? 'unknown'}, expected ${pin.commitSha}; materialize the pinned commit outside this tool before an explicit --re-pin`)
    }

    if (baselineExists && !rePin) {
      if (!baselineEntry) fail('REFERENCE-BASELINE-MISSING-ENTRY', `${pin.sourceRepo} is missing from the frozen reference baseline`)
      if (baselineEntry.commitSha !== pin.commitSha) fail('REFERENCE-BASELINE-DRIFT', `${pin.sourceRepo} authority pin changed without deliberate re-pin`)
      if (baselineEntry.treeHash !== state.treeHash) fail('REFERENCE-TREE-MISMATCH', `${pin.sourceRepo} tree ${state.treeHash} does not match frozen baseline tree ${baselineEntry.treeHash}`)
    }
    entries.push({
      sourceRepo: pin.sourceRepo,
      registerId: pin.registerId,
      commitSha: pin.commitSha,
      treeHash: state.treeHash,
      retrievedAt: baselineEntry?.retrievedAt ?? pin.retrievedAt,
      localDir,
    })
  }

  const sorted = [...entries].sort((a, b) => a.sourceRepo.localeCompare(b.sourceRepo))
  const index = {
    schema: 1,
    kind: 'reference-cache-index',
    generatedAt: now,
    cachePathConvention: CACHE_PATH_CONVENTION,
    entries: sorted,
  }
  fs.writeFileSync(indexAbs, JSON.stringify(index, null, 2) + '\n', 'utf8')

  let baselineWritten = false
  if (writeBaseline) {
    const priorHistory = baselineExists && Array.isArray(existingBaseline.manifest?.pinHistory) ? existingBaseline.manifest.pinHistory : []
    const pinHistory = [...priorHistory]
    if (baselineExists && rePin) {
      const newByRepo = new Map(sorted.map((entry) => [entry.sourceRepo, entry]))
      for (const entry of sorted) {
        const previous = existingBaseline.entries.get(entry.sourceRepo)
        const changed = !previous || previous.commitSha !== entry.commitSha || previous.treeHash !== entry.treeHash
        if (!changed) continue
        pinHistory.push({
          sourceRepo: entry.sourceRepo,
          action: previous ? 'updated' : 'added',
          fromCommitSha: previous?.commitSha ?? null,
          fromTreeHash: previous?.treeHash ?? null,
          toCommitSha: entry.commitSha,
          toTreeHash: entry.treeHash,
          rePinnedAt: now,
        })
      }
      for (const [repo, previous] of existingBaseline.entries) {
        if (newByRepo.has(repo)) continue
        pinHistory.push({
          sourceRepo: repo,
          action: 'removed',
          fromCommitSha: previous.commitSha,
          fromTreeHash: previous.treeHash,
          toCommitSha: null,
          toTreeHash: null,
          rePinnedAt: now,
        })
      }
    }
    const baseline = {
      schema: 1,
      kind: 'reference-baseline-manifest',
      planId: 'aios-plugin-distribution',
      capturedAt: now,
      frozen: true,
      cachePathConvention: CACHE_PATH_CONVENTION,
      rePinPolicy: 'Frozen at pin time. The cache is never materialized or updated by this tool. Re-pin is deliberate: materialize the new authority commit outside the tool, update the authority commitSha, then run --re-pin to record the observed treeHash and retrievedAt and re-verify.',
      pinHistory,
      references: sorted.map((entry) => ({
        sourceRepo: entry.sourceRepo,
        commitSha: entry.commitSha,
        treeHash: entry.treeHash,
        retrievedAt: entry.retrievedAt,
        cacheDir: referenceCacheDirName(entry.sourceRepo),
      })),
    }
    fs.mkdirSync(path.dirname(baselineAbs), { recursive: true })
    fs.writeFileSync(baselineAbs, JSON.stringify(baseline, null, 2) + '\n', 'utf8')
    baselineWritten = true
  }

  const verification = verifyReferenceCache({
    cacheRoot: root,
    cacheIndexFile: indexAbs,
    dependenciesFile: resolveWorkspaceFile(dependenciesFile, DEFAULT_DEPENDENCIES_FILE),
    baselineFile: baselineAbs,
    now,
  })
  return {
    ok: verification.verified,
    baselineWritten,
    cacheIndex: path.basename(indexAbs),
    entries: sorted.length,
    verification,
  }
}

function parseArgs(argv) {
  const opts = {
    verify: false,
    check: false,
    help: false,
    cacheRoot: process.env.AIOS_REFERENCE_CACHE ?? null,
    cacheIndexFile: null,
    dependenciesFile: null,
    baselineFile: null,
    out: null,
    pinBaseline: false,
    rePin: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--verify') opts.verify = true
    else if (arg === '--check') opts.check = true
    else if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--pin-baseline') opts.pinBaseline = true
    else if (arg === '--re-pin') opts.rePin = true
    else if (arg === '--cache-root') { const v = argv[++i]; if (!v) fail('REFERENCE-CACHE-USAGE', '--cache-root requires a value'); opts.cacheRoot = v }
    else if (arg === '--cache-index') { const v = argv[++i]; if (!v) fail('REFERENCE-CACHE-USAGE', '--cache-index requires a value'); opts.cacheIndexFile = v }
    else if (arg === '--dependencies') { const v = argv[++i]; if (!v) fail('REFERENCE-CACHE-USAGE', '--dependencies requires a value'); opts.dependenciesFile = v }
    else if (arg === '--baseline') { const v = argv[++i]; if (!v) fail('REFERENCE-CACHE-USAGE', '--baseline requires a value'); opts.baselineFile = v }
    else if (arg === '--out') { const v = argv[++i]; if (!v) fail('REFERENCE-CACHE-USAGE', '--out requires a value'); opts.out = v }
    else fail('REFERENCE-CACHE-USAGE', `unknown option ${arg}`)
  }
  if (opts.help) return opts
  const modes = [opts.verify, opts.check, opts.pinBaseline, opts.rePin].filter(Boolean).length
  if (modes === 0) fail('REFERENCE-CACHE-USAGE', 'use --verify, --check, --pin-baseline or --re-pin')
  if (modes > 1) fail('REFERENCE-CACHE-USAGE', 'use exactly one of --verify, --check, --pin-baseline or --re-pin')
  return opts
}

function normalizedVerification(report) {
  const copy = structuredClone(report)
  delete copy.verifiedAt
  return copy
}

export function checkReferenceEvidence({
  cacheRoot,
  cacheIndexFile = null,
  dependenciesFile = null,
  baselineFile = null,
  reportFile = null,
  now = new Date().toISOString(),
} = {}) {
  const report = verifyReferenceCache({ cacheRoot, cacheIndexFile, dependenciesFile, baselineFile, now })
  const reportAbs = reportFile
    ? (path.isAbsolute(reportFile) ? reportFile : path.resolve(process.cwd(), reportFile))
    : path.join(repoRoot, DEFAULT_VERIFICATION_REPORT)
  let recorded
  try {
    recorded = JSON.parse(fs.readFileSync(reportAbs, 'utf8'))
  } catch {
    fail('REFERENCE-EVIDENCE-MISSING', 'committed reference cache verification report is missing or not valid JSON')
  }
  const live = normalizedVerification(report)
  const stored = normalizedVerification(recorded)
  const keys = [...new Set([...Object.keys(live), ...Object.keys(stored)])]
  const differing = keys.filter((key) => JSON.stringify(live[key]) !== JSON.stringify(stored[key]))
  const matches = differing.length === 0
  return {
    ok: matches && report.verified === true,
    mode: 'check',
    verified: report.verified,
    evidence: {
      report: path.relative(repoRoot, reportAbs).replace(/\\/g, '/') || path.basename(reportAbs),
      matches,
      differing,
    },
    summary: report.summary,
  }
}

function cli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help) {
    console.log('Usage: node scripts/reference-cache.mjs --check --cache-root <dir> [--out <committed-report>]')
    console.log('       node scripts/reference-cache.mjs --verify --cache-root <dir> [--out <report-to-write>]')
    console.log('       node scripts/reference-cache.mjs --pin-baseline|--re-pin --cache-root <dir> [--out <report-to-write>]')
    console.log('Common options: [--cache-index <file>] [--dependencies <file>] [--baseline <file>]')
    console.log('The cache root must be outside the workspace repository. Cache root may also be set with AIOS_REFERENCE_CACHE.')
    console.log('The tool never materializes, fetches or moves cache checkouts; materialize pinned commits outside the tool.')
    console.log('--verify and --check are non-writing unless --verify is given an explicit --out; --check compares against the committed report.')
    console.log('Prerequisite and evidence semantics: research/aios-plugin-distribution/reference-source-pins.md')
    return 0
  }
  if (opts.check) {
    const result = checkReferenceEvidence({
      cacheRoot: opts.cacheRoot,
      cacheIndexFile: opts.cacheIndexFile,
      dependenciesFile: opts.dependenciesFile,
      baselineFile: opts.baselineFile,
      reportFile: opts.out,
    })
    console.log(JSON.stringify(result, null, 2))
    return result.ok ? 0 : 1
  }
  let report
  let summaryMode = 'verify'
  let baselineWritten = false
  if (opts.pinBaseline || opts.rePin) {
    const result = refreshReferenceCache({
      cacheRoot: opts.cacheRoot,
      cacheIndexFile: opts.cacheIndexFile,
      dependenciesFile: opts.dependenciesFile,
      baselineFile: opts.baselineFile,
      pinBaseline: opts.pinBaseline,
      rePin: opts.rePin,
    })
    report = result.verification
    summaryMode = 'refresh'
    baselineWritten = result.baselineWritten
  } else {
    report = verifyReferenceCache({
      cacheRoot: opts.cacheRoot,
      cacheIndexFile: opts.cacheIndexFile,
      dependenciesFile: opts.dependenciesFile,
      baselineFile: opts.baselineFile,
    })
  }
  const written = Boolean(opts.out)
  if (written) {
    const outAbs = path.isAbsolute(opts.out) ? opts.out : path.resolve(process.cwd(), opts.out)
    fs.mkdirSync(path.dirname(outAbs), { recursive: true })
    fs.writeFileSync(outAbs, JSON.stringify(report, null, 2) + '\n', 'utf8')
  }
  console.log(JSON.stringify({
    ok: report.verified,
    mode: summaryMode,
    baselineWritten,
    reportWritten: written,
    verified: report.verified,
    summary: report.summary,
  }, null, 2))
  return report.verified ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = cli()
  } catch (err) {
    console.error(`REFERENCE CACHE ERROR ${err?.message ?? String(err)}`)
    process.exitCode = 1
  }
}
