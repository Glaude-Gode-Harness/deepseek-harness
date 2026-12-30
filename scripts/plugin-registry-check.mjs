import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { EXPECTED_ENGINE_RANGE, parseRange } from './bundle-manifest-gate.mjs'
import { openLedger, insertGateRun } from './plugin-gate-ledger.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const repoRoot = path.resolve(here, '..')
const NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]{0,213}$/
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const COMMIT_RE = /^[0-9a-f]{40}$/
const SAFE_REL_RE = /^(?:\/)?[A-Za-z0-9._@+/-]+$/
const LOCALIZED_KEY_RE = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/
const INLINE_ICON_RE = /^data:image\/(svg\+xml|png|jpeg|webp);base64,([A-Za-z0-9+/=\s]+)$/

function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v) }
function sha256(value) { return crypto.createHash('sha256').update(value).digest('hex') }
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}
function testKeys(obj, allowed, at, errors, ruleId = 'REGISTRY-UNKNOWN-FIELD') {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) errors.push({ ruleId, path: `${at}.${k}`, message: `unknown field ${k}` })
}
function localized(v) {
  if (typeof v === 'string') return v.trim().length > 0
  if (!isObject(v)) return false
  if (!Object.prototype.hasOwnProperty.call(v, 'en') || typeof v.en !== 'string' || !v.en.trim()) return false
  return Object.entries(v).every(([k, val]) => LOCALIZED_KEY_RE.test(k) && typeof val === 'string' && val.trim().length > 0)
}
function safeRel(p) {
  if (typeof p !== 'string' || !p || p.startsWith('/') || p.startsWith('\\') || /^[A-Za-z]:/.test(p) || p.includes('\\')) return false
  if (!SAFE_REL_RE.test(p)) return false
  return p.split('/').every((s) => s && s !== '.' && s !== '..')
}
function validSemver(v) { return typeof v === 'string' && SEMVER_RE.test(v) }
function validRange(v) {
  if (typeof v !== 'string' || !v.trim() || /^\s*workspace:/.test(v)) return false
  return Boolean(parseRange(v))
}
function validIcon(v) {
  if (typeof v !== 'string' || !v.trim()) return false
  if (v.startsWith('data:')) {
    const m = INLINE_ICON_RE.exec(v)
    if (!m) return false
    const b64 = m[2].replace(/\s+/g, '')
    if (!b64 || b64.length % 4 !== 0) return false
    try {
      const bytes = Buffer.from(b64, 'base64')
      return bytes.length > 0 && bytes.length <= 32768
    } catch { return false }
  }
  if (v.startsWith('https://')) return true
  return safeRel(v)
}
function validGitUrl(v) {
  if (typeof v !== 'string' || !v.startsWith('https://') || /\.tgz(?:$|\?)/i.test(v)) return false
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && u.hostname && u.pathname.split('/').filter(Boolean).length >= 2
  } catch { return false }
}

export function validateMarketIndex(index) {
  const errors = []
  const err = (ruleId, at, message) => errors.push({ ruleId, path: at, message })
  if (!isObject(index)) { err('REGISTRY-SHAPE', '$', 'index must be a JSON object'); return { ok: false, errors } }
  testKeys(index, ['format', 'title', 'description', 'metadata', 'plugins'], '$', errors)
  if (index.format !== 1) err('REGISTRY-FORMAT', '$.format', 'format must be 1')
  if (!localized(index.title)) err('REGISTRY-TITLE', '$.title', 'title must be localized non-empty text')
  if (index.description !== undefined && !localized(index.description)) err('REGISTRY-DESCRIPTION', '$.description', 'description must be localized non-empty text')
  if (index.metadata !== undefined) validateRootMetadata(index.metadata, '$.metadata', err)
  if (!Array.isArray(index.plugins) || index.plugins.length === 0) err('REGISTRY-PLUGINS', '$.plugins', 'plugins must be a non-empty array under AI OS policy')
  if (Array.isArray(index.plugins)) {
    const names = new Set()
    index.plugins.forEach((plugin, pi) => {
      const at = `$.plugins[${pi}]`
      if (!isObject(plugin)) { err('REGISTRY-PLUGIN-SHAPE', at, 'plugin must be an object'); return }
      testKeys(plugin, ['name', 'title', 'description', 'icon', 'author', 'homepage', 'repository', 'metadata', 'versions'], at, errors)
      if (typeof plugin.name !== 'string' || !NAME_RE.test(plugin.name)) err('REGISTRY-PLUGIN-NAME', `${at}.name`, 'plugin name is not npm-valid')
      else if (names.has(plugin.name)) err('REGISTRY-DUPLICATE-NAME', `${at}.name`, `duplicate plugin name ${plugin.name}`)
      else names.add(plugin.name)
      if (plugin.title !== undefined && !localized(plugin.title)) err('REGISTRY-PLUGIN-TITLE', `${at}.title`, 'title must be localized non-empty text')
      if (plugin.description !== undefined && !localized(plugin.description)) err('REGISTRY-PLUGIN-DESCRIPTION', `${at}.description`, 'description must be localized non-empty text')
      if (plugin.icon !== undefined && !validIcon(plugin.icon)) err('REGISTRY-ICON', `${at}.icon`, 'icon must be valid inline data image <= 32 KiB, HTTPS URL or safe relative path')
      if (plugin.author !== undefined && (typeof plugin.author !== 'string' || !plugin.author.trim())) err('REGISTRY-AUTHOR', `${at}.author`, 'author must be non-empty')
      if (plugin.homepage !== undefined && (typeof plugin.homepage !== 'string' || !/^https:\/\//.test(plugin.homepage))) err('REGISTRY-HOMEPAGE', `${at}.homepage`, 'homepage must be https')
      if (plugin.repository !== undefined) {
        if (!isObject(plugin.repository)) err('REGISTRY-REPOSITORY', `${at}.repository`, 'repository must be an object')
        else {
          testKeys(plugin.repository, ['url', 'directory'], `${at}.repository`, errors)
          if (typeof plugin.repository.url !== 'string' || !/^https:\/\//.test(plugin.repository.url)) err('REGISTRY-REPOSITORY', `${at}.repository.url`, 'repository url must be https')
          if (plugin.repository.directory !== undefined && !safeRel(plugin.repository.directory)) err('REGISTRY-REPOSITORY', `${at}.repository.directory`, 'directory must be a safe relative path')
        }
      }
      if (plugin.metadata !== undefined) validatePluginMetadata(plugin.metadata, `${at}.metadata`, err)
      if (!Array.isArray(plugin.versions) || plugin.versions.length === 0) { err('REGISTRY-VERSIONS', `${at}.versions`, 'versions must be non-empty'); return }
      const seenVersions = new Set()
      plugin.versions.forEach((ver, vi) => {
        const vat = `${at}.versions[${vi}]`
        if (!isObject(ver)) { err('REGISTRY-VERSION-SHAPE', vat, 'version entry must be an object'); return }
        testKeys(ver, ['version', 'publishTimestamp', 'source', 'engines'], vat, errors)
        if (!validSemver(ver.version)) err('REGISTRY-VERSION', `${vat}.version`, 'version must be exact SemVer')
        else if (seenVersions.has(ver.version)) err('REGISTRY-DUPLICATE-VERSION', `${vat}.version`, `duplicate version ${ver.version}`)
        else seenVersions.add(ver.version)
        if (!Number.isInteger(ver.publishTimestamp) || ver.publishTimestamp < 0 || ver.publishTimestamp >= 100000000000) err('REGISTRY-TIMESTAMP', `${vat}.publishTimestamp`, 'publishTimestamp must be Unix seconds integer < 10^11')
        if (ver.engines !== undefined) {
          if (!isObject(ver.engines)) err('REGISTRY-ENGINES', `${vat}.engines`, 'engines must be an object')
          else {
            testKeys(ver.engines, ['dsh'], `${vat}.engines`, errors)
            if (!validRange(ver.engines.dsh)) err('REGISTRY-ENGINES', `${vat}.engines.dsh`, 'engines.dsh must be a valid non-workspace SemVer range')
          }
        }
        if (!isObject(ver.source)) { err('REGISTRY-SOURCE', `${vat}.source`, 'source must be an object'); return }
        if (ver.source.type === 'npm') {
          testKeys(ver.source, ['type', 'registry'], `${vat}.source`, errors)
          if (ver.source.registry !== undefined && (typeof ver.source.registry !== 'string' || !/^https?:\/\//.test(ver.source.registry))) err('REGISTRY-SOURCE', `${vat}.source.registry`, 'registry must be an http(s) URL')
        } else if (ver.source.type === 'git') {
          testKeys(ver.source, ['type', 'url', 'commit', 'path'], `${vat}.source`, errors)
          if (!validGitUrl(ver.source.url)) err('REGISTRY-SOURCE', `${vat}.source.url`, 'git url must be canonical HTTPS with owner/repo path and no tarball')
          if (typeof ver.source.commit !== 'string' || !COMMIT_RE.test(ver.source.commit)) err('REGISTRY-SOURCE', `${vat}.source.commit`, 'git commit must be lowercase 40-hex')
          if (ver.source.path !== undefined && !safeRel(ver.source.path)) err('REGISTRY-SOURCE', `${vat}.source.path`, 'git path must be a safe relative path')
        } else err('REGISTRY-SOURCE', `${vat}.source.type`, 'source type must be npm or git')
      })
    })
  }
  return { ok: errors.length === 0, errors }
}

function validateRootMetadata(meta, at, err) {
  if (!isObject(meta)) { err('REGISTRY-METADATA', at, 'metadata must be an object'); return }
  for (const k of Object.keys(meta)) if (!['categories', 'labels', 'sortKeys'].includes(k)) err('REGISTRY-UNKNOWN-FIELD', `${at}.${k}`, `unknown field ${k}`)
  for (const group of ['categories', 'labels']) {
    if (meta[group] === undefined) continue
    if (!isObject(meta[group])) { err('REGISTRY-METADATA', `${at}.${group}`, `${group} must be an object`); continue }
    for (const [k, v] of Object.entries(meta[group])) {
      if (!isObject(v) || !localized(v.title)) err('REGISTRY-METADATA', `${at}.${group}.${k}`, 'entry needs localized title')
      else for (const x of Object.keys(v)) if (x !== 'title') err('REGISTRY-UNKNOWN-FIELD', `${at}.${group}.${k}.${x}`, `unknown field ${x}`)
    }
  }
  if (meta.sortKeys !== undefined) {
    if (!isObject(meta.sortKeys)) err('REGISTRY-METADATA', `${at}.sortKeys`, 'sortKeys must be an object')
    else for (const [k, v] of Object.entries(meta.sortKeys)) {
      if (!isObject(v) || !localized(v.title) || !['asc', 'desc'].includes(v.order)) err('REGISTRY-METADATA', `${at}.sortKeys.${k}`, 'sortKey needs localized title and asc/desc order')
      else for (const x of Object.keys(v)) if (!['title', 'order'].includes(x)) err('REGISTRY-UNKNOWN-FIELD', `${at}.sortKeys.${k}.${x}`, `unknown field ${x}`)
    }
  }
}
function validatePluginMetadata(meta, at, err) {
  if (!isObject(meta)) { err('REGISTRY-METADATA', at, 'metadata must be an object'); return }
  for (const k of Object.keys(meta)) if (!['category', 'keywords', 'labels', 'sortKeys'].includes(k)) err('REGISTRY-UNKNOWN-FIELD', `${at}.${k}`, `unknown field ${k}`)
  if (meta.category !== undefined && typeof meta.category !== 'string') err('REGISTRY-METADATA', `${at}.category`, 'category must be a string')
  if (meta.keywords !== undefined && (!Array.isArray(meta.keywords) || meta.keywords.some((k) => typeof k !== 'string'))) err('REGISTRY-METADATA', `${at}.keywords`, 'keywords must be strings')
  if (meta.labels !== undefined && (!Array.isArray(meta.labels) || meta.labels.some((k) => typeof k !== 'string') || new Set(meta.labels).size !== meta.labels.length)) err('REGISTRY-METADATA', `${at}.labels`, 'labels must be unique strings')
  if (meta.sortKeys !== undefined) {
    if (!isObject(meta.sortKeys)) err('REGISTRY-METADATA', `${at}.sortKeys`, 'sortKeys must be an object')
    else for (const [k, v] of Object.entries(meta.sortKeys)) if (!(typeof v === 'number' || v === null)) err('REGISTRY-METADATA', `${at}.sortKeys.${k}`, 'sortKey must be number or null')
  }
}

function runGit(cwd, args) {
  let tmp = null
  let outFd = null
  let errFd = null
  try {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-registry-git-'))
    const hooksDir = path.join(tmp, 'hooks')
    fs.mkdirSync(hooksDir, { recursive: true })
    const outPath = path.join(tmp, 'out.txt')
    const errPath = path.join(tmp, 'err.txt')
    outFd = fs.openSync(outPath, 'w'); errFd = fs.openSync(errPath, 'w')
    const res = spawnSync('git', [
      '-c', 'core.fsmonitor=false',
      '-c', `core.hooksPath=${hooksDir}`,
      '-c', 'core.untrackedCache=false',
      '-c', 'submodule.recurse=false',
      '-C', cwd,
      ...args,
    ], { stdio: ['ignore', outFd, errFd], windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' } })
    fs.closeSync(outFd); fs.closeSync(errFd); outFd = null; errFd = null
    return { ok: res.status === 0 && !res.error, stdout: fs.readFileSync(outPath, 'utf8').trim(), stderr: fs.readFileSync(errPath, 'utf8').trim() }
  } catch (e) { return { ok: false, stdout: '', stderr: String(e?.code ?? e) } } finally {
    if (outFd !== null) try { fs.closeSync(outFd) } catch {}
    if (errFd !== null) try { fs.closeSync(errFd) } catch {}
    if (tmp) try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
  }
}
function findPackages(root) {
  const out = []
  function walk(dir, depth) {
    if (depth > 4) return
    let entries
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    if (entries.some((e) => e.isFile() && e.name === 'package.json')) {
      try { out.push({ dir, pkg: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) }) } catch {}
    }
    for (const e of entries) {
      if (e.isDirectory() && !['node_modules', '.git', 'dist', 'build'].includes(e.name)) walk(path.join(dir, e.name), depth + 1)
    }
  }
  walk(path.resolve(root), 0)
  return out
}
function localeText(v) {
  if (typeof v === 'string') return v
  if (isObject(v)) return v.en ?? Object.values(v)[0] ?? null
  return null
}
export function checkRegistryParity(index, bundlesDir) {
  const errors = []
  const err = (ruleId, at, message) => errors.push({ ruleId, path: at, message })
  const packages = findPackages(bundlesDir)
  const byName = new Map(packages.map((p) => [p.pkg.name, p]))
  for (let pi = 0; pi < (index.plugins || []).length; pi += 1) {
    const plugin = index.plugins[pi]
    const at = `$.plugins[${pi}]`
    const found = byName.get(plugin.name)
    if (!found) { err('REGISTRY-BUNDLE-MISSING', at, `no package.json found for ${plugin.name} under supplied bundles root`); continue }
    const pkg = found.pkg
    const versionEntries = plugin.versions || []
    const matching = versionEntries.find((v) => v.version === pkg.version)
    if (!matching) { err('REGISTRY-VERSION-DRIFT', `${at}.versions`, `no version entry matches package version ${pkg.version}`); continue }
    const pkgEngine = pkg.engines?.dsh
    if (pkgEngine === undefined || matching.engines?.dsh !== pkgEngine) err('REGISTRY-ENGINE-DRIFT', `${at}.versions`, `engines.dsh does not match package value ${pkgEngine ?? 'missing'}`)
    let locale = null
    try { locale = JSON.parse(fs.readFileSync(path.join(found.dir, 'locale/en.json'), 'utf8')) } catch {}
    if (locale?.meta) {
      if (plugin.title !== undefined && localeText(plugin.title) !== locale.meta.title) err('REGISTRY-METADATA-DRIFT', `${at}.title`, 'title does not match locale meta.title')
      if (plugin.description !== undefined && localeText(plugin.description) !== locale.meta.description) err('REGISTRY-METADATA-DRIFT', `${at}.description`, 'description does not match locale meta.description')
    }
    const readmePath = path.join(found.dir, 'README.md')
    if (fs.existsSync(readmePath)) {
      const readme = fs.readFileSync(readmePath, 'utf8')
      if (readme.includes(pkg.version)) err('REGISTRY-README-VERSION', `${at}.versions`, `README restates published version ${pkg.version}`)
    }
    if (matching.source.type === 'git') {
      let repo = found.dir
      while (repo && repo !== path.dirname(repo) && !fs.existsSync(path.join(repo, '.git'))) repo = path.dirname(repo)
      if (!fs.existsSync(path.join(repo, '.git'))) err('REGISTRY-GIT-PIN', `${at}.versions`, 'bundle is not inside a git repository')
      else {
        const rel = path.relative(repo, found.dir).replace(/\\/g, '/')
        const log = runGit(repo, ['log', '-1', '--format=%H', '--', rel || '.'])
        if (!log.ok || log.stdout !== matching.source.commit) err('REGISTRY-GIT-PIN', `${at}.versions`, `git commit is not the last commit changing ${rel || '.'}`)
      }
    }
  }
  return { ok: errors.length === 0, errors }
}

export function selfTest() {
  const valid = {
    format: 1,
    title: { en: 'AI OS test registry' },
    description: 'Fixture registry',
    plugins: [{
      name: '@local/dsh-test-bundle', title: { en: 'Test Bundle' }, description: { en: 'Test plugin' }, author: 'Test',
      icon: 'data:image/png;base64,iVBORw0KGgo=', metadata: { keywords: ['test'], labels: [], sortKeys: {} },
      versions: [{ version: '1.0.0', publishTimestamp: 1767000000, source: { type: 'npm' }, engines: { dsh: EXPECTED_ENGINE_RANGE } }],
    }],
  }
  const clone = () => structuredClone(valid)
  const invalid = [
    ['empty plugins', (() => { const x = clone(); x.plugins = []; return x })(), 'REGISTRY-PLUGINS'],
    ['root dist-tags', (() => { const x = clone(); x['dist-tags'] = { latest: '1.0.0' }; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['root extra field', (() => { const x = clone(); x.extra = true; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['plugin extra field', (() => { const x = clone(); x.plugins[0].extra = 1; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['version extra field', (() => { const x = clone(); x.plugins[0].versions[0].extra = 1; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['npm source extra name', (() => { const x = clone(); x.plugins[0].versions[0].source.name = 'nope'; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['git source extra version', (() => { const x = clone(); x.plugins[0].versions[0].source = { type: 'git', url: 'https://github.com/org/repo', commit: 'a'.repeat(40), version: '1.0.0' }; return x })(), 'REGISTRY-UNKNOWN-FIELD'],
    ['duplicate plugin names', (() => { const x = clone(); x.plugins.push(structuredClone(x.plugins[0])); return x })(), 'REGISTRY-DUPLICATE-NAME'],
    ['invalid semver', (() => { const x = clone(); x.plugins[0].versions[0].version = '1.0'; return x })(), 'REGISTRY-VERSION'],
    ['invalid timestamp', (() => { const x = clone(); x.plugins[0].versions[0].publishTimestamp = 'now'; return x })(), 'REGISTRY-TIMESTAMP'],
    ['uppercase git commit', (() => { const x = clone(); x.plugins[0].versions[0].source = { type: 'git', url: 'https://github.com/org/repo', commit: 'A'.repeat(40) }; return x })(), 'REGISTRY-SOURCE'],
    ['unsafe git path', (() => { const x = clone(); x.plugins[0].versions[0].source = { type: 'git', url: 'https://github.com/org/repo', commit: 'a'.repeat(40), path: '../escape' }; return x })(), 'REGISTRY-SOURCE'],
    ['bad inline icon', (() => { const x = clone(); x.plugins[0].icon = 'data:image/png;base64,%%%%'; return x })(), 'REGISTRY-ICON'],
    ['workspace engine range', (() => { const x = clone(); x.plugins[0].versions[0].engines.dsh = 'workspace:^'; return x })(), 'REGISTRY-ENGINES'],
  ]
  const validRes = validateMarketIndex(valid)
  if (!validRes.ok) throw new Error(`self-test valid fixture failed: ${JSON.stringify(validRes.errors[0])}`)
  for (const [name, fixture, expectedRule] of invalid) {
    const res = validateMarketIndex(fixture)
    if (res.ok) throw new Error(`self-test invalid fixture passed: ${name}`)
    if (!res.errors.some((e) => e.ruleId === expectedRule && e.path.startsWith('$'))) throw new Error(`self-test fixture ${name} did not report ${expectedRule}`)
  }
  return { ok: true, valid: 1, invalid: invalid.length }
}

function parseArgs(argv) {
  const opts = { selfTest: false, index: null, bundles: null, json: false, ledger: null, help: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--self-test') opts.selfTest = true
    else if (a === '--index') { const v = argv[++i]; if (!v) throw new Error('--index requires a value'); opts.index = v }
    else if (a === '--bundles') { const v = argv[++i]; if (!v) throw new Error('--bundles requires a value'); opts.bundles = v }
    else if (a === '--json') opts.json = true
    else if (a === '--ledger') { const v = argv[++i]; if (!v) throw new Error('--ledger requires a value'); opts.ledger = v }
    else if (a === '--help' || a === '-h') opts.help = true
    else throw new Error(`unknown option ${a}`)
  }
  return opts
}

export function writeRegistryEvidence({ index, indexText = null, indexFile = null, bundlesDir = null, result, ledgerPath, now = new Date().toISOString() } = {}) {
  if (!ledgerPath) throw new Error('ledgerPath is required to write registry evidence')
  if (!result || typeof result.ok !== 'boolean' || !Array.isArray(result.errors)) throw new Error('registry result is required for evidence')
  const registryDigest = sha256(indexText ?? stable(index))
  let manifestDigest
  if (bundlesDir) {
    const packages = findPackages(bundlesDir)
      .map((p) => ({ name: p.pkg?.name ?? null, version: p.pkg?.version ?? null, digest: (() => { try { return sha256(fs.readFileSync(path.join(p.dir, 'package.json'), 'utf8')) } catch { return null } })() }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    manifestDigest = sha256(stable(packages))
  } else {
    manifestDigest = sha256(stable({ bundles: 'not-supplied' }))
  }
  let bundlePath = 'registry/index.json'
  if (indexFile) {
    const abs = path.resolve(indexFile)
    const rel = path.relative(repoRoot, abs).replace(/\\/g, '/')
    bundlePath = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : path.basename(abs)
  }
  const outcome = result.ok ? 'pass' : 'fail'
  const checks = result.errors.length
    ? result.errors.map((e) => ({ id: e.ruleId, result: 'fail', message: `${e.path}: ${e.message}` }))
    : [{ id: 'REGISTRY-PARITY', result: 'pass', message: 'format-1 validation and supplied package parity passed' }]
  const runId = `registry-${sha256(stable({ bundlePath, manifestDigest, registryDigest, result: outcome, checks })).slice(0, 16)}`
  fs.mkdirSync(path.dirname(path.resolve(ledgerPath)), { recursive: true })
  const db = openLedger(path.resolve(ledgerPath))
  try {
    insertGateRun(db, { runId, bundlePath, manifestDigest, registryDigest, result: outcome, checks, createdAt: now })
  } finally {
    db.close()
  }
  return { written: 1, runId }
}

export function cli(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help) { console.log('Usage: node scripts/plugin-registry-check.mjs --self-test | --index <file> [--bundles <dir>] [--json] [--ledger <sqlite-file>]'); return 0 }
  if (opts.selfTest) { const r = selfTest(); console.log(JSON.stringify(r)); return 0 }
  if (!opts.index) { console.error('REGISTRY ERROR: --index or --self-test is required'); return 1 }
  let index
  let indexText
  try { indexText = fs.readFileSync(path.resolve(opts.index), 'utf8'); index = JSON.parse(indexText) } catch { console.error('REGISTRY ERROR: index is missing or invalid JSON'); return 1 }
  const validation = validateMarketIndex(index)
  const parity = opts.bundles ? checkRegistryParity(index, path.resolve(opts.bundles)) : { ok: true, errors: [] }
  const errors = [...validation.errors, ...parity.errors]
  const result = { ok: errors.length === 0, errors }
  let ledger = null
  if (opts.ledger) ledger = writeRegistryEvidence({ index, indexText, indexFile: opts.index, bundlesDir: opts.bundles ? path.resolve(opts.bundles) : null, result, ledgerPath: opts.ledger })
  if (opts.json) console.log(JSON.stringify(ledger ? { ...result, ledger } : result, null, 2))
  else if (!result.ok) console.log(`REGISTRY FAIL ${errors[0].ruleId} ${errors[0].path}: ${errors[0].message}`)
  else console.log('REGISTRY PASS')
  if (ledger && !opts.json) console.log(`LEDGER ${ledger.written} run written`)
  return result.ok ? 0 : 1
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = cli() } catch (e) { console.error(`REGISTRY ERROR ${e?.message ?? e}`); process.exitCode = 1 }
}
