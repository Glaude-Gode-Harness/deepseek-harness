import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
export const DEFAULT_BASELINE_MANIFEST = 'research/aios-plugin-distribution/baseline-tree-manifest.json'

export class BaselineManifestError extends Error {
  constructor(ruleId, message, details = {}) {
    super(`${ruleId}: ${message}`)
    this.name = 'BaselineManifestError'
    this.ruleId = ruleId
    this.details = details
  }
}

function fail(ruleId, message, details = {}) {
  throw new BaselineManifestError(ruleId, message, details)
}

function runGit(cwd, args, { inputFile = null } = {}) {
  let dir = null
  let inFd = null
  let outFd = null
  let errFd = null
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-baseline-verify-'))
    const hooksDir = path.join(dir, 'hooks')
    fs.mkdirSync(hooksDir, { recursive: true })
    const outPath = path.join(dir, 'out.bin')
    const errPath = path.join(dir, 'err.txt')
    outFd = fs.openSync(outPath, 'w')
    errFd = fs.openSync(errPath, 'w')
    if (inputFile) inFd = fs.openSync(inputFile, 'r')
    const res = spawnSync('git', [
      '-c', 'core.fsmonitor=false',
      '-c', `core.hooksPath=${hooksDir}`,
      '-c', 'core.untrackedCache=false',
      '-c', 'submodule.recurse=false',
      '-C', cwd,
      ...args,
    ], {
      stdio: [inFd ?? 'ignore', outFd, errFd],
      windowsHide: true,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' },
    })
    fs.closeSync(outFd)
    fs.closeSync(errFd)
    outFd = null
    errFd = null
    if (inFd !== null) {
      fs.closeSync(inFd)
      inFd = null
    }
    return {
      ok: res.status === 0 && !res.error,
      status: res.status,
      stdoutBuffer: fs.readFileSync(outPath),
      stdout: fs.readFileSync(outPath, 'utf8').trim(),
      stderr: fs.readFileSync(errPath, 'utf8').trim(),
      error: res.error?.code ?? null,
    }
  } catch (err) {
    return { ok: false, status: null, stdoutBuffer: Buffer.alloc(0), stdout: '', stderr: '', error: err?.code ?? 'SPAWN-FAILED' }
  } finally {
    if (outFd !== null) try { fs.closeSync(outFd) } catch {}
    if (errFd !== null) try { fs.closeSync(errFd) } catch {}
    if (inFd !== null) try { fs.closeSync(inFd) } catch {}
    if (dir) try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
}

function displayPath(root, abs) {
  const rel = path.relative(root, abs)
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.replace(/\\/g, '/') : path.basename(abs)
}

export function safeManifestPath(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || value.includes('\0')) return false
  if (value.startsWith('/') || /^[A-Za-z]:/.test(value) || value.startsWith('//')) return false
  const parts = value.split('/')
  return parts.every((part) => part && part !== '.' && part !== '..')
}

function containedRepoFile(root, rel) {
  if (!safeManifestPath(rel)) return null
  const abs = path.resolve(root, ...rel.split('/'))
  const relCheck = path.relative(root, abs)
  if (relCheck === '' || relCheck.startsWith('..') || path.isAbsolute(relCheck)) return null
  let realRoot
  try {
    realRoot = fs.realpathSync(root)
  } catch {
    return null
  }
  let current = root
  for (const part of rel.split('/')) {
    current = path.join(current, part)
    try {
      if (fs.lstatSync(current).isSymbolicLink()) return null
    } catch {
      // Missing tail: the caller reports it as missing after containment is checked.
      break
    }
  }
  let existing = current
  while (!fs.existsSync(existing)) {
    const parent = path.dirname(existing)
    if (parent === existing) return null
    existing = parent
  }
  try {
    const realExisting = fs.realpathSync(existing)
    const realRel = path.relative(realRoot, realExisting)
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) return null
  } catch {
    return null
  }
  return abs
}

export const resolveContainedRepoFile = containedRepoFile

export function verifyBaselineManifest({
  manifestFile = path.join(repoRoot, DEFAULT_BASELINE_MANIFEST),
  repo = repoRoot,
} = {}) {
  const root = path.resolve(repo)
  const manifestAbs = path.isAbsolute(manifestFile) ? manifestFile : path.resolve(process.cwd(), manifestFile)
  const display = displayPath(root, manifestAbs)
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'))
  } catch {
    fail('BASELINE-MANIFEST-UNREADABLE', `${display} is missing or not valid JSON`)
  }
  if (!manifest || manifest.schema !== 1 || manifest.kind !== 'baseline-before-content-manifest') {
    fail('BASELINE-MANIFEST-MALFORMED', `${display} has an invalid schema/kind`)
  }
  if (typeof manifest.gitHead !== 'string' || !/^[0-9a-f]{7,40}$/.test(manifest.gitHead)) {
    fail('BASELINE-MANIFEST-MALFORMED', `${display} must name a gitHead commit`)
  }
  if (!Array.isArray(manifest.files) || !Number.isInteger(manifest.fileCount) || manifest.fileCount !== manifest.files.length) {
    fail('BASELINE-MANIFEST-MALFORMED', `${display} fileCount must equal files.length`)
  }
  const seen = new Set()
  for (const entry of manifest.files) {
    if (!entry || !safeManifestPath(entry.path)) {
      fail('BASELINE-MANIFEST-MALFORMED', `${display} has an unsafe or missing path entry`)
    }
    if (seen.has(entry.path)) fail('BASELINE-MANIFEST-MALFORMED', `${display} has duplicate path ${entry.path}`)
    seen.add(entry.path)
    if (typeof entry.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.sha256)) {
      fail('BASELINE-MANIFEST-MALFORMED', `${display} has an invalid sha256 for ${entry.path}`)
    }
  }
  if (manifest.historicalUnbornCapture !== undefined) {
    const capture = manifest.historicalUnbornCapture
    if (!capture || typeof capture !== 'object' || !safeManifestPath(capture.manifestPath)) {
      fail('BASELINE-MANIFEST-MALFORMED', `${display} historicalUnbornCapture.manifestPath must be a safe repository-relative path without backslashes or traversal`)
    }
  }
  const head = runGit(root, ['rev-parse', '--verify', `${manifest.gitHead}^{commit}`])
  if (!head.ok || !/^[0-9a-f]{40}$/.test(head.stdout)) {
    fail('BASELINE-COMMIT-MISSING', `${display} gitHead ${manifest.gitHead} does not resolve to a commit in this repository`)
  }
  const commit = head.stdout
  const ancestor = runGit(root, ['merge-base', '--is-ancestor', commit, 'HEAD'])
  if (!ancestor.ok) {
    fail('BASELINE-COMMIT-NOT-ANCESTOR', `${display} gitHead ${manifest.gitHead} is not in the current HEAD history`)
  }
  const treePaths = runGit(root, ['ls-tree', '-r', '--name-only', commit])
  if (!treePaths.ok) fail('BASELINE-TREE-UNREADABLE', `cannot list commit tree for ${manifest.gitHead}`)
  const committedPaths = treePaths.stdout ? treePaths.stdout.split(/\r?\n/).filter(Boolean) : []
  const committedSet = new Set(committedPaths)
  const manifestSet = new Set(manifest.files.map((f) => f.path))
  const missing = committedPaths.filter((p) => !manifestSet.has(p))
  const extra = manifest.files.map((f) => f.path).filter((p) => !committedSet.has(p))
  if (missing.length || extra.length || committedPaths.length !== manifest.files.length) {
    fail('BASELINE-PATH-MISMATCH', `${display} paths do not exactly match commit ${manifest.gitHead}`, {
      commit: manifest.gitHead,
      committedCount: committedPaths.length,
      manifestCount: manifest.files.length,
      missingFromManifest: missing.slice(0, 10),
      extraInManifest: extra.slice(0, 10),
    })
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-baseline-batch-'))
  try {
    const specsPath = path.join(tempDir, 'specs.txt')
    fs.writeFileSync(specsPath, manifest.files.map((f) => `${commit}:${f.path}`).join('\n') + '\n', 'utf8')
    const batch = runGit(root, ['cat-file', '--batch'], { inputFile: specsPath })
    if (!batch.ok) fail('BASELINE-BLOBS-UNREADABLE', `git cat-file --batch failed for commit ${manifest.gitHead}`)
    const dump = batch.stdoutBuffer
    let pos = 0
    const mismatches = []
    let matched = 0
    for (const entry of manifest.files) {
      const nl = dump.indexOf(0x0a, pos)
      if (nl < 0) fail('BASELINE-BLOBS-UNREADABLE', `git cat-file --batch output ended before ${entry.path}`)
      const header = dump.subarray(pos, nl).toString('utf8')
      pos = nl + 1
      const parts = header.split(' ')
      const type = parts[1]
      const size = Number(parts[2])
      if (type !== 'blob' || !Number.isFinite(size)) {
        fail('BASELINE-BLOBS-UNREADABLE', `unexpected git cat-file header for ${entry.path}`)
      }
      if (pos + size > dump.length) fail('BASELINE-BLOBS-UNREADABLE', `git cat-file content truncated for ${entry.path}`)
      const content = dump.subarray(pos, pos + size)
      pos += size
      if (dump[pos] === 0x0a) pos += 1
      const actual = crypto.createHash('sha256').update(content).digest('hex')
      if (actual === entry.sha256) matched += 1
      else mismatches.push({ path: entry.path, expected: entry.sha256, actual, bytes: size })
    }
    if (pos !== dump.length) fail('BASELINE-BLOBS-UNREADABLE', 'git cat-file --batch output has trailing bytes')
    if (mismatches.length) {
      fail('BASELINE-HASH-MISMATCH', `${display} has ${mismatches.length} hash mismatch(es) against raw blobs at ${manifest.gitHead}`, {
        commit: manifest.gitHead,
        fileCount: manifest.files.length,
        matched,
        mismatchCount: mismatches.length,
        sample: mismatches.slice(0, 10),
      })
    }
    let historical = null
    if (manifest.historicalUnbornCapture) {
      const capture = manifest.historicalUnbornCapture
      const historicalAbs = containedRepoFile(root, capture.manifestPath)
      if (!historicalAbs) fail('BASELINE-PATH-ESCAPE', `historicalUnbornCapture.manifestPath escapes the repository root: ${capture.manifestPath}`)
      if (!fs.existsSync(historicalAbs)) {
        fail('BASELINE-HISTORICAL-MISSING', `${capture.manifestPath} is missing`)
      }
      let historicalObj
      try {
        historicalObj = JSON.parse(fs.readFileSync(historicalAbs, 'utf8'))
      } catch {
        fail('BASELINE-HISTORICAL-MISSING', `${capture.manifestPath} is not valid JSON`)
      }
      if (historicalObj.fileCount !== capture.fileCount) {
        fail('BASELINE-HISTORICAL-MISSING', `${capture.manifestPath} fileCount does not match historicalUnbornCapture`)
      }
      historical = { manifestPath: capture.manifestPath, fileCount: historicalObj.fileCount }
    }
    return {
      ok: true,
      manifest: display,
      gitHead: manifest.gitHead,
      commit,
      fileCount: manifest.files.length,
      matched,
      mismatchCount: 0,
      historical,
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function parseArgs(argv) {
  const opts = { manifestFile: null, repo: null, help: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--manifest') { const v = argv[++i]; if (!v) fail('BASELINE-USAGE', '--manifest requires a value'); opts.manifestFile = v }
    else if (arg === '--repo') { const v = argv[++i]; if (!v) fail('BASELINE-USAGE', '--repo requires a value'); opts.repo = v }
    else fail('BASELINE-USAGE', `unknown option ${arg}`)
  }
  return opts
}

function cli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help) {
    console.log('Usage: node scripts/verify-baseline-manifest.mjs [--manifest <file>] [--repo <dir>]')
    console.log('Verifies baseline-tree-manifest.json paths and SHA-256 hashes against raw git blobs at its declared gitHead commit; fails closed on any mismatch.')
    return 0
  }
  const result = verifyBaselineManifest({
    manifestFile: opts.manifestFile ? path.resolve(opts.manifestFile) : path.join(repoRoot, DEFAULT_BASELINE_MANIFEST),
    repo: opts.repo ? path.resolve(opts.repo) : repoRoot,
  })
  console.log(JSON.stringify(result, null, 2))
  return 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = cli()
  } catch (err) {
    console.error(`BASELINE MANIFEST ERROR ${err?.message ?? String(err)}`)
    if (err?.details?.sample) console.error(JSON.stringify(err.details, null, 2))
    process.exitCode = 1
  }
}
