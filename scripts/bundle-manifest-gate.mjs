import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { openLedger, insertGateRun } from './plugin-gate-ledger.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
export const DEFAULT_RUNTIME_VERSION = '0.4.0-rc.1'
export const EXPECTED_ENGINE_RANGE = '>=0.4.0-rc.1 <0.5.0-0'
const NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]{0,213}$/
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/
const ICON_EXT = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp'])
const DETAIL_LIMIT = 1048576
const IMAGE_LIMIT = 5 * 1024 * 1024
const ICON_LIMIT = 262144

export class BundleGateError extends Error {
  constructor(ruleId, message) {
    super(`${ruleId}: ${message}`)
    this.name = 'BundleGateError'
    this.ruleId = ruleId
  }
}

function parseSemver(v) {
  if (typeof v !== 'string') return null
  const m = SEMVER_RE.exec(v)
  if (!m) return null
  const core = [Number(m[1]), Number(m[2]), Number(m[3])]
  const pre = m[4] ? m[4].split('.') : []
  return { core, pre, raw: v }
}

function compareSemver(a, b) {
  for (let i = 0; i < 3; i += 1) if (a.core[i] !== b.core[i]) return a.core[i] < b.core[i] ? -1 : 1
  if (!a.pre.length && !b.pre.length) return 0
  if (!a.pre.length) return 1
  if (!b.pre.length) return -1
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i += 1) {
    if (a.pre[i] === undefined) return -1
    if (b.pre[i] === undefined) return 1
    const an = /^\d+$/.test(a.pre[i]) ? Number(a.pre[i]) : null
    const bn = /^\d+$/.test(b.pre[i]) ? Number(b.pre[i]) : null
    if (an !== null && bn !== null) { if (an !== bn) return an < bn ? -1 : 1 }
    else if (an !== null) return -1
    else if (bn !== null) return 1
    else if (a.pre[i] !== b.pre[i]) return a.pre[i] < b.pre[i] ? -1 : 1
  }
  return 0
}

export function parseRange(range) {
  if (typeof range !== 'string' || !range.trim()) return null
  const parts = range.trim().split(/\s+/)
  if (!parts.length) return null
  const comps = []
  for (const part of parts) {
    const m = /^(>=|<=|>|<|=)?(.+)$/.exec(part)
    if (!m) return null
    const version = parseSemver(m[2])
    if (!version) return null
    comps.push({ op: m[1] || '=', version })
  }
  return comps
}

export function satisfiesRange(version, range) {
  const v = parseSemver(version)
  const comps = parseRange(range)
  if (!v || !comps) return false
  for (const c of comps) {
    const cmp = compareSemver(v, c.version)
    if (c.op === '=' && cmp !== 0) return false
    if (c.op === '>' && cmp <= 0) return false
    if (c.op === '>=' && cmp < 0) return false
    if (c.op === '<' && cmp >= 0) return false
    if (c.op === '<=' && cmp > 0) return false
  }
  return true
}

export function isEngineRangeValid(range) {
  if (typeof range !== 'string' || /^\s*workspace:/.test(range)) return false
  if (range.trim() !== EXPECTED_ENGINE_RANGE) return false
  if (!satisfiesRange(DEFAULT_RUNTIME_VERSION, range)) return false
  const accepts = ['0.4.0-rc.1', '0.4.0-rc.2', '0.4.0', '0.4.99']
  const rejects = ['0.4.0-beta.1', '0.5.0-0', '0.5.0-alpha.1', '0.5.0-rc.1', '0.5.0']
  return accepts.every((v) => satisfiesRange(v, range)) && rejects.every((v) => !satisfiesRange(v, range))
}

function safeRelative(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.startsWith('\\') || /^[A-Za-z]:/.test(value) || value.includes('\\')) return false
  const parts = value.replace(/^\.\//, '').split('/')
  return parts.every((p) => p && p !== '.' && p !== '..')
}

function realInside(root, candidate) {
  try {
    const realRoot = fs.realpathSync(root)
    const realCandidate = fs.realpathSync(candidate)
    const rel = path.relative(realRoot, realCandidate)
    return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
  } catch { return false }
}

function add(checks, id, result, message) {
  checks.push({ id, result, message })
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function runNpmPack(dir) {
  let tmp = null
  let outFd = null
  let errFd = null
  try {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-bundle-pack-'))
    const outPath = path.join(tmp, 'out.json')
    const errPath = path.join(tmp, 'err.txt')
    outFd = fs.openSync(outPath, 'w')
    errFd = fs.openSync(errPath, 'w')
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
    const res = spawnSync(npm, ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: dir,
      stdio: ['ignore', outFd, errFd],
      windowsHide: true,
      env: { ...process.env, npm_config_ignore_scripts: 'true', npm_config_fund: 'false', npm_config_audit: 'false' },
      shell: process.platform === 'win32',
    })
    fs.closeSync(outFd); fs.closeSync(errFd); outFd = null; errFd = null
    const stdout = fs.readFileSync(outPath, 'utf8').trim()
    const stderr = fs.readFileSync(errPath, 'utf8').trim()
    if (res.error || res.status !== 0) return { ok: false, error: `npm pack failed (${res.error?.code ?? res.status}): ${stderr.slice(0, 200)}` }
    let parsed
    try { parsed = JSON.parse(stdout) } catch { return { ok: false, error: 'npm pack --json output is not valid JSON' } }
    const entry = Array.isArray(parsed) ? parsed[0] : parsed
    const files = Array.isArray(entry?.files) ? entry.files.map((f) => String(f.path).replace(/\\/g, '/')) : null
    if (!files || files.length === 0) return { ok: false, error: 'npm pack returned an empty file list' }
    return { ok: true, files }
  } catch (err) {
    return { ok: false, error: `npm pack could not run: ${err?.code ?? String(err)}` }
  } finally {
    if (outFd !== null) try { fs.closeSync(outFd) } catch {}
    if (errFd !== null) try { fs.closeSync(errFd) } catch {}
    if (tmp) try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
  }
}

export function inspectBundle(bundleDir, { publish = false, runtimeVersion = DEFAULT_RUNTIME_VERSION } = {}) {
  const dir = path.resolve(bundleDir)
  const relLabel = path.relative(repoRoot, dir).replace(/\\/g, '/')
  const label = relLabel === '' ? '.' : (!relLabel.startsWith('..') && !path.isAbsolute(relLabel) ? relLabel : path.basename(dir))
  const checks = []
  const fail = (id, message) => add(checks, id, 'fail', message)
  const pass = (id, message) => add(checks, id, 'pass', message)
  let pkg
  let manifestText
  try {
    manifestText = fs.readFileSync(path.join(dir, 'package.json'), 'utf8')
    pkg = JSON.parse(manifestText)
  } catch {
    fail('BUNDLE-MANIFEST', 'package.json is missing or malformed')
    return { ok: false, bundle: label, checks, files: [] }
  }

  if (typeof pkg.name === 'string' && NAME_RE.test(pkg.name)) pass('BUNDLE-NAME', pkg.name)
  else fail('BUNDLE-NAME', 'package name is missing or not npm-valid')
  if (typeof pkg.version === 'string' && parseSemver(pkg.version)) pass('BUNDLE-VERSION', pkg.version)
  else fail('BUNDLE-VERSION', 'package version is not exact SemVer')
  if (!/^@(?:deepseek-ai|deepseek)\//.test(String(pkg.name || ''))) pass('BUNDLE-RESERVED-SCOPE', 'no reserved official scope')
  else fail('BUNDLE-RESERVED-SCOPE', 'package name uses a reserved official scope')
  if (typeof pkg.version === 'string' && parseSemver(pkg.version)?.pre.length && runtimeVersion !== DEFAULT_RUNTIME_VERSION) pass('BUNDLE-RUNTIME', `runtime ${runtimeVersion}`)

  const patch = pkg?.dsh?.bundle?.patch
  const patches = typeof patch === 'string' ? [patch] : Array.isArray(patch) ? patch : []
  if (!pkg?.dsh?.bundle || patches.length === 0) fail('BUNDLE-PATCH', 'dsh.bundle.patch must be a non-empty string or non-empty array')
  else if (patches.some((p) => !safeRelative(p))) fail('BUNDLE-PATCH', 'dsh.bundle.patch contains an unsafe package-relative path')
  else {
    let bad = false
    for (const p of patches) {
      const abs = path.join(dir, p)
      if (!realInside(dir, abs) || !fs.statSync(abs, { throwIfNoEntry: false })?.isFile() || fs.statSync(abs).size === 0) bad = true
    }
    if (bad) fail('BUNDLE-PATCH', 'declared dsh.bundle.patch file is missing, empty or escapes the package')
    else pass('BUNDLE-PATCH', `patch file(s) present: ${patches.join(', ')}`)
  }

  const engine = pkg?.engines?.dsh
  if (!isEngineRangeValid(engine)) fail('BUNDLE-ENGINES', `engines.dsh must be exactly ${EXPECTED_ENGINE_RANGE} for runtime ${runtimeVersion}`)
  else pass('BUNDLE-ENGINES', engine)

  const localePattern = pkg?.exports?.['./locale/*.json']
  const enLocaleRel = typeof localePattern === 'string' && localePattern.includes('*') ? localePattern.replace('*', 'en').replace(/^\.\//, '') : null
  let locale = null
  if (!enLocaleRel || !safeRelative(enLocaleRel) || !realInside(dir, path.join(dir, enLocaleRel))) fail('BUNDLE-LOCALE', 'exports["./locale/*.json"] must resolve locale/en.json inside the package')
  else {
    try {
      locale = JSON.parse(fs.readFileSync(path.join(dir, enLocaleRel), 'utf8'))
      const meta = locale?.meta
      if (meta && typeof meta.title === 'string' && meta.title.trim() && typeof meta.description === 'string' && meta.description.trim()) pass('BUNDLE-LOCALE', `${enLocaleRel} meta.title/description present`)
      else fail('BUNDLE-LOCALE', 'locale meta.title and meta.description must be non-empty strings')
    } catch { fail('BUNDLE-LOCALE', 'locale/en.json is missing or invalid JSON') }
  }

  let detailRel = null
  const detail = locale?.meta?.detail
  if (typeof detail !== 'string' || !detail || detail.includes('\\') || !safeRelative(detail) || !/\.(?:md|markdown)$/.test(detail)) {
    fail('BUNDLE-DETAIL', 'meta.detail must be a safe package-relative .md/.markdown path')
  } else {
    detailRel = detail.replace(/^\.\//, '')
    const abs = path.join(dir, ...detailRel.split('/'))
    const st = fs.statSync(abs, { throwIfNoEntry: false })
    if (!st?.isFile() || !realInside(dir, abs)) fail('BUNDLE-DETAIL', `declared detail ${detailRel} is missing or escapes the package`)
    else if (st.size > DETAIL_LIMIT) fail('BUNDLE-DETAIL', `detail exceeds ${DETAIL_LIMIT} bytes`)
    else {
      const text = fs.readFileSync(abs, 'utf8')
      const links = [...text.matchAll(/!\[[^\]]*\]\(([^)]+)\)|\[[^\]]*\]\(([^)]+)\)/g)]
      let imageCount = 0
      let detailErr = null
      for (const m of links) {
        const target = (m[1] ?? m[2]).trim()
        const isImage = Boolean(m[1])
        if (/^(?:https?:)?\/\//i.test(target) || /^[a-z][a-z0-9+.-]*:/i.test(target)) { detailErr = `external link or image URL is forbidden: ${target}`; break }
        const clean = target.split('#')[0]
        if (!safeRelative(clean)) { detailErr = `detail link/image path is unsafe: ${target}`; break }
        const targetAbs = path.join(dir, ...clean.split('/'))
        if (isImage) {
          imageCount += 1
          const ist = fs.statSync(targetAbs, { throwIfNoEntry: false })
          if (imageCount > 1) { detailErr = 'at most one feature image may be referenced'; break }
          if (!ist?.isFile() || !realInside(dir, targetAbs)) { detailErr = `feature image is missing or outside the package: ${clean}`; break }
          if (ist.size > IMAGE_LIMIT) { detailErr = 'feature image exceeds 5 MiB'; break }
        }
      }
      if (detailErr) fail('BUNDLE-DETAIL', detailErr)
      else pass('BUNDLE-DETAIL', `${detailRel} valid (${st.size} bytes, ${imageCount} image(s))`)
    }
  }

  let iconRel = null
  if (typeof pkg.icon === 'string' && pkg.icon.trim()) iconRel = pkg.icon
  else if (typeof pkg?.exports?.['./icon'] === 'string' && pkg.exports['./icon']) iconRel = pkg.exports['./icon']
  if (typeof iconRel !== 'string' || !safeRelative(iconRel)) fail('BUNDLE-ICON', 'an icon path is required and must be package-relative')
  else {
    iconRel = iconRel.replace(/^\.\//, '')
    const abs = path.join(dir, ...iconRel.split('/'))
    const st = fs.statSync(abs, { throwIfNoEntry: false })
    if (!st?.isFile() || !realInside(dir, abs)) fail('BUNDLE-ICON', `icon ${iconRel} is missing or escapes the package`)
    else if (!ICON_EXT.has(path.extname(iconRel).toLowerCase())) fail('BUNDLE-ICON', 'icon format must be svg/png/jpg/jpeg/webp')
    else if (st.size > ICON_LIMIT) fail('BUNDLE-ICON', `icon exceeds ${ICON_LIMIT} bytes`)
    else pass('BUNDLE-ICON', `${iconRel} (${st.size} bytes)`)
  }

  const pack = runNpmPack(dir)
  const packed = pack.ok ? pack.files : []
  if (!pack.ok) fail('BUNDLE-PACK', pack.error)
  else {
    const required = new Set(['package.json', 'README.md'])
    for (const p of patches) required.add(p.replace(/^\.\//, ''))
    if (enLocaleRel) required.add(enLocaleRel)
    if (detailRel) required.add(detailRel)
    if (iconRel) required.add(iconRel)
    for (const [k, v] of Object.entries(pkg.exports || {})) {
      if (typeof v !== 'string' || k.includes('*')) continue
      const rel = v.replace(/^\.\//, '')
      if (safeRelative(rel) && fs.existsSync(path.join(dir, rel)) && fs.statSync(path.join(dir, rel)).isFile()) required.add(rel)
    }
    const missing = [...required].filter((p) => !packed.includes(p))
    if (missing.length) fail('BUNDLE-PACK', `packed file list is missing: ${missing.join(', ')}`)
    else pass('BUNDLE-PACK', `${packed.length} packed files include all required runtime/docs/icon/locale files`)
  }

  const runtimeDeps = Object.keys(pkg.dependencies || {})
  const bundled = new Set([...(pkg.bundleDependencies || []), ...(pkg.bundledDependencies || [])])
  const unbundled = runtimeDeps.filter((d) => !bundled.has(d))
  if (unbundled.length) fail('BUNDLE-DEPENDENCY', `runtime dependencies are not bundled: ${unbundled.join(', ')}`)
  else pass('BUNDLE-DEPENDENCY', 'no unbundled runtime dependency')

  if (!publish) {
    if (pkg.private === true || String(pkg.name || '').startsWith('@local/') || pkg.license == null || pkg.license === '') add(checks, 'BUNDLE-LOCAL-IDENTITY', 'warn', 'local/private license identity; local mode only, not publish-ready')
    else pass('BUNDLE-PUBLISH', 'identity is not local/private')
  } else {
    const pubErrors = []
    if (pkg.private === true) pubErrors.push('private:true is not publishable')
    if (String(pkg.name || '').startsWith('@local/')) pubErrors.push('@local name is not publishable')
    if (typeof pkg.license !== 'string' || !pkg.license.trim()) pubErrors.push('license is missing')
    if (!fs.existsSync(path.join(dir, 'README.md'))) pubErrors.push('README.md is missing')
    if (pubErrors.length) fail('BUNDLE-PUBLISH', pubErrors.join('; '))
    else pass('BUNDLE-PUBLISH', 'publish identity/licence checks pass')
  }

  const ok = !checks.some((c) => c.result === 'fail')
  return { ok, bundle: label, name: pkg.name, version: pkg.version, manifestDigest: sha256(manifestText), checks, files: packed }
}

export function gateBundles(bundleDirs, options = {}) {
  const results = bundleDirs.map((d) => inspectBundle(d, options))
  const names = new Map()
  for (const r of results) {
    if (!r.name) continue
    if (names.has(r.name)) {
      for (const other of results.filter((x) => x.name === r.name)) {
        other.checks.push({ id: 'BUNDLE-UNIQUE-NAME', result: 'fail', message: `duplicate shipping package name ${r.name}` })
        other.ok = false
      }
    }
    names.set(r.name, true)
  }
  return { ok: results.every((r) => r.ok), results }
}

export function parseGateArgs(argv) {
  const opts = { all: false, bundles: [], publish: false, json: false, ledger: null, runtimeVersion: DEFAULT_RUNTIME_VERSION }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--all') opts.all = true
    else if (a === '--publish') opts.publish = true
    else if (a === '--json') opts.json = true
    else if (a === '--ledger') { const v = argv[++i]; if (!v) throw new BundleGateError('BUNDLE-USAGE', '--ledger requires a path'); opts.ledger = path.resolve(v) }
    else if (a === '--bundle') { const v = argv[++i]; if (!v) throw new BundleGateError('BUNDLE-USAGE', '--bundle requires a path'); opts.bundles.push(path.resolve(v)) }
    else if (a === '--runtime-version') { const v = argv[++i]; if (!v) throw new BundleGateError('BUNDLE-USAGE', '--runtime-version requires a value'); opts.runtimeVersion = v }
    else if (a === '--help' || a === '-h') opts.help = true
    else throw new BundleGateError('BUNDLE-USAGE', `unknown option ${a}`)
  }
  if (opts.all) opts.bundles.push(repoRoot, path.join(repoRoot, 'examples/will-run'), path.join(repoRoot, 'examples/pulsegrid'), path.join(repoRoot, 'examples/hello-desktop-app'))
  if (!opts.help && opts.bundles.length === 0) throw new BundleGateError('BUNDLE-USAGE', 'use --all or --bundle <dir>')
  return opts
}

export function writeGateEvidence(result, { ledgerPath, publish = false, now = new Date().toISOString() } = {}) {
  if (!ledgerPath) throw new BundleGateError('BUNDLE-LEDGER-PATH', 'ledger path is required to write gate evidence')
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true })
  const db = openLedger(ledgerPath)
  let written = 0
  try {
    for (const r of result.results) {
      const checks = r.checks.map((c) => ({ id: c.id, result: c.result, message: c.message }))
      const outcome = r.ok ? 'pass' : 'fail'
      const runId = `gate-${sha256(stable({ bundle: r.bundle, manifestDigest: r.manifestDigest ?? null, publish: Boolean(publish), result: outcome, checks })).slice(0, 16)}`
      insertGateRun(db, {
        runId,
        bundlePath: r.bundle,
        manifestDigest: r.manifestDigest ?? sha256('unreadable-package-manifest'),
        registryDigest: null,
        result: outcome,
        checks,
        createdAt: now,
      })
      written += 1
    }
  } finally {
    db.close()
  }
  return { written }
}

export function cli(argv = process.argv.slice(2)) {
  const opts = parseGateArgs(argv)
  if (opts.help) {
    console.log('Usage: node scripts/bundle-manifest-gate.mjs --all|--bundle <dir> [--publish] [--json] [--ledger <sqlite-file>] [--runtime-version <ver>]')
    return 0
  }
  const result = gateBundles(opts.bundles, { publish: opts.publish, runtimeVersion: opts.runtimeVersion })
  let ledger = null
  if (opts.ledger) ledger = writeGateEvidence(result, { ledgerPath: opts.ledger, publish: opts.publish })
  if (opts.json) console.log(JSON.stringify({ ...result, ledger }, null, 2))
  else {
    for (const r of result.results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.bundle}${r.name ? ` (${r.name}@${r.version})` : ''}`)
      for (const c of r.checks) if (c.result !== 'pass') console.log(`  ${c.result.toUpperCase()} ${c.id}: ${c.message}`)
    }
    if (!result.ok) {
      const first = result.results.find((r) => !r.ok)
      const firstFail = first?.checks.find((c) => c.result === 'fail')
      console.log(`GATE FAIL ${firstFail?.id ?? 'BUNDLE-GATE'}: ${first?.bundle ?? 'bundle'}: ${firstFail?.message ?? 'one or more checks failed'}`)
    }
    if (ledger) console.log(`LEDGER ${ledger.written} run(s) written`)
  }
  return result.ok ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = cli() } catch (err) {
    console.error(`BUNDLE GATE ERROR ${err?.message ?? String(err)}`)
    process.exitCode = 1
  }
}
