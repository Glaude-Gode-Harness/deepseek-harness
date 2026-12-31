#!/usr/bin/env node
/**
 * DSH Bundle for AI OS Desktop — container deployment / fork gate CLI.
 *
 *   node scripts/container-deploy.mjs plan
 *   node scripts/container-deploy.mjs deploy [--no-verify]
 *   node scripts/container-deploy.mjs artifact
 *   node scripts/container-deploy.mjs status
 *   node scripts/container-deploy.mjs fork-check --container <id> | --remote <url> | --root <path> [--branch <name>]
 *   node scripts/container-deploy.mjs fork-admit --container <id> (--remote <url> | --root <path>) [--branch <name>]
 *
 * Defaults: manifest docs/containers/dsh-bundle-aios-desktop.manifest.json,
 * storages $DSH_HOME/storages, artifact ledger $DSH_HOME/aios/container-artifacts.jsonl.
 * `deploy` backs up the live store into $DSH_HOME/backups before writing, reconciles
 * the product Super Container + repository child Containers from the manifest, then
 * verifies any unvalidated commit-pinned GitHub files. `artifact` writes the portable
 * artifact to the bundle (docs/containers) and the current desktop DSH home.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import {
  applyContainerChange, DEFAULT_CONTAINER_ARTIFACT_PATH, evaluateRepoForkGate, generateContainerId, validateContainersDocument,
} from '../lib/containers.js'
import { evaluateGithubPinGate, verifyGithubPins } from '../lib/github-pins.js'
import {
  applyContainerDeployment, buildDeploymentArtifact, inspectSharedDshData, loadDeploymentManifest,
  planContainerDeployment, readPinsFile, verifyDeploymentArtifact,
} from '../lib/container-deployment.js'

const repoRoot = path.resolve(process.env.AIOS_WORKSPACE_ROOT || process.cwd())
const dshHome = path.resolve(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'))
const manifestFile = path.resolve(process.env.AIOS_CONTAINER_MANIFEST || path.join(repoRoot, 'docs', 'containers', 'dsh-bundle-aios-desktop.manifest.json'))
const argv = process.argv.slice(2)
const command = argv[0] || 'status'
function has(flag) { return argv.includes(flag) }
function option(name, fallback = null) {
  const index = argv.indexOf(name)
  if (index < 0) return fallback
  const value = argv[index + 1]
  if (value === undefined || value.startsWith('--')) throw new Error(`${name} needs a value`)
  return value
}
const storages = path.resolve(option('--storages', process.env.DSH_STORAGES || path.join(dshHome, 'storages')))
const storeFile = path.join(storages, 'aios_containers.json')
const manifest = loadDeploymentManifest(manifestFile)
const artifactBundlePath = path.resolve(repoRoot, manifest.artifactPath)
const artifactDesktopPath = path.join(dshHome, 'aios', 'containers', path.basename(manifest.artifactPath))
function inferForkRootFromStore() {
  try {
    if (!fs.existsSync(storeFile)) return ''
    const raw = JSON.parse(fs.readFileSync(storeFile, 'utf8').replace(/^\uFEFF/, ''))
    const containers = raw && raw.global && raw.global.containers ? raw.global.containers : (raw.containers || {})
    const record = Object.values(containers).find((entry) => entry && entry.key === 'repo:glaude-gode-harness/deepseek-harness@c66d0951286d8351e85186dc50d660ae2703ba4c')
    return record && record.resources && record.resources.repo ? record.resources.repo.root || '' : ''
  } catch { return '' }
}
const env = {
  WORKSPACE: repoRoot,
  AIOS_DSH_FORK_ROOT: process.env.AIOS_DSH_FORK_ROOT || inferForkRootFromStore(),
}
const print = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)

function loadStore() {
  if (!fs.existsSync(storeFile)) throw new Error(`container store not found: ${storeFile}`)
  const raw = JSON.parse(fs.readFileSync(storeFile, 'utf8').replace(/^\uFEFF/, ''))
  const envelope = raw && raw.unit && raw.global && raw.unit.name === 'aios_containers'
  return { envelope: envelope ? raw : null, doc: validateContainersDocument(envelope ? raw.global : raw) }
}

function backupStore(label) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dir = path.join(dshHome, 'backups', `${label}-${stamp}`)
  fs.mkdirSync(dir, { recursive: true })
  const target = path.join(dir, 'aios_containers.json')
  fs.copyFileSync(storeFile, target)
  if (fs.existsSync(artifactDesktopPath)) fs.copyFileSync(artifactDesktopPath, path.join(dir, path.basename(artifactDesktopPath)))
  return target
}

function saveStore(doc, expectedRevision) {
  const loaded = loadStore()
  if (loaded.doc.revision !== expectedRevision) {
    throw new Error(`container store changed during the operation (expected revision ${expectedRevision}, now ${loaded.doc.revision}); refusing to overwrite`)
  }
  if (path.resolve(storeFile) !== path.resolve(storages, 'aios_containers.json')) {
    throw new Error('refusing to write an unexpected container store target')
  }
  const next = loaded.envelope ? { ...loaded.envelope, global: doc } : doc
  const temp = storeFile + '.tmp-' + process.pid
  fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, storeFile)
}

function actorOf(doc, explicit = null) {
  const id = explicit || (Object.values(doc.containers).map((record) => record.owner).find(Boolean) || 'local-owner')
  return { id, role: 'admin' }
}

function pinsFor(rel) {
  return readPinsFile(path.resolve(repoRoot, rel))
}

async function verifyTargets(doc, targets, actor, now) {
  let current = doc
  const results = []
  for (const target of targets) {
    if (evaluateGithubPinGate(target).ok) {
      results.push({ containerId: target.id, name: target.name, state: 'already-valid', pins: target.github.length, status: target.githubValidation.status })
      continue
    }
    const validation = await verifyGithubPins(target.github, { checkedBy: actor.id })
    const updated = applyContainerChange(current, {
      action: 'record_github_validation', containerId: target.id, validation,
    }, { actor, now })
    current = updated.document
    results.push({
      containerId: target.id, name: target.name, state: 'verified', pins: target.github.length,
      status: validation.status, results: validation.results.map((row) => ({ url: row.url, status: row.status, httpStatus: row.httpStatus })),
    })
  }
  return { document: current, results }
}

function buildArtifact(doc) {
  const dshData = inspectSharedDshData({ dshHome })
  return buildDeploymentArtifact({ doc, manifest, env, dshData })
}

function writeArtifact(artifact) {
  const verified = verifyDeploymentArtifact(artifact)
  if (!verified.ok) throw new Error(`built artifact failed verification: ${verified.reason}`)
  if (manifest.artifactPath !== DEFAULT_CONTAINER_ARTIFACT_PATH) {
    throw new Error(`refusing to write unexpected artifact path: ${manifest.artifactPath}`)
  }
  const bundleRoot = path.join(repoRoot, 'docs', 'containers')
  const desktopRoot = path.join(dshHome, 'aios', 'containers')
  const bundleRel = path.relative(bundleRoot, artifactBundlePath)
  const desktopRel = path.relative(desktopRoot, artifactDesktopPath)
  if (bundleRel.startsWith('..') || path.isAbsolute(bundleRel) || bundleRel.includes(path.sep)) {
    throw new Error('refusing to write the bundle artifact outside docs/containers/')
  }
  if (desktopRel.startsWith('..') || path.isAbsolute(desktopRel) || desktopRel.includes(path.sep)) {
    throw new Error('refusing to write the desktop artifact outside $DSH_HOME/aios/containers/')
  }
  const backupDir = path.join(dshHome, 'backups', 'containers-artifact-' + new Date().toISOString().replace(/[:.]/g, '-'))
  const backups = []
  if (fs.existsSync(artifactBundlePath) || fs.existsSync(artifactDesktopPath)) fs.mkdirSync(backupDir, { recursive: true })
  if (fs.existsSync(artifactBundlePath)) {
    const target = path.join(backupDir, 'bundle-' + path.basename(artifactBundlePath))
    fs.copyFileSync(artifactBundlePath, target)
    backups.push(target)
  }
  if (fs.existsSync(artifactDesktopPath)) {
    const target = path.join(backupDir, 'desktop-' + path.basename(artifactDesktopPath))
    fs.copyFileSync(artifactDesktopPath, target)
    backups.push(target)
  }
  const text = JSON.stringify(artifact, null, 2) + '\n'
  fs.mkdirSync(path.dirname(artifactBundlePath), { recursive: true })
  fs.writeFileSync(artifactBundlePath, text, 'utf8')
  fs.mkdirSync(path.dirname(artifactDesktopPath), { recursive: true })
  fs.writeFileSync(artifactDesktopPath, text, 'utf8')
  return {
    artifactId: artifact.id,
    digest: artifact.digest,
    bundlePath: path.relative(repoRoot, artifactBundlePath).replace(/\\/g, '/'),
    desktopPath: artifactDesktopPath,
    bundleSha256: SHA256(text),
    desktopSha256: SHA256(text),
    previousArtifactsBackedUp: backups,
  }
}

function SHA256(value) { return createHash('sha256').update(value).digest('hex') }

function forkInputFromFlags() {
  const containerId = option('--container', null)
  const repo = {
    cwd: option('--cwd', ''),
    root: option('--root', ''),
    remote: option('--remote', ''),
    branch: option('--branch', ''),
    provider: option('--provider', 'Git'),
  }
  const hasRepo = Boolean(repo.cwd || repo.root || repo.remote)
  return {
    containerId: containerId || undefined,
    repo: hasRepo ? repo : undefined,
  }
}

function forkInputForDoc(doc) {
  const input = forkInputFromFlags()
  if (input.containerId && !input.repo) {
    const record = doc.containers[input.containerId]
    const repo = record && record.resources && record.resources.repo
    if (repo) input.repo = { ...repo }
  }
  return input
}

async function main() {
  if (command === 'plan') {
    const { doc } = loadStore()
    const plan = planContainerDeployment({ doc, manifest, repoRoot, env })
    if (has('--json')) print(plan)
    else {
      process.stdout.write(`Deployment plan: ${plan.product}\n`)
      for (const action of plan.actions) {
        process.stdout.write(`  [${action.action}] ${action.target} ${action.containerId || ''} ${action.name || ''}${action.changes ? ' changes=' + action.changes.join(',') : ''}\n`)
      }
    }
    return 0
  }
  if (command === 'status') {
    const { doc } = loadStore()
    const plan = planContainerDeployment({ doc, manifest, repoRoot, env })
    let artifact = null
    if (fs.existsSync(artifactBundlePath)) {
      try { artifact = { bundle: verifyDeploymentArtifact(JSON.parse(fs.readFileSync(artifactBundlePath, 'utf8'))) } } catch (error) { artifact = { bundle: { ok: false, reason: error.message } } }
    }
    if (fs.existsSync(artifactDesktopPath)) {
      try { artifact = Object.assign(artifact || {}, { desktop: verifyDeploymentArtifact(JSON.parse(fs.readFileSync(artifactDesktopPath, 'utf8'))) }) } catch (error) { artifact = Object.assign(artifact || {}, { desktop: { ok: false, reason: error.message } }) }
    }
    print({ storeFile, revision: doc.revision, plan, artifact })
    return 0
  }
  if (command === 'deploy') {
    const { doc } = loadStore()
    const actor = actorOf(doc, option('--actor', null))
    const now = new Date().toISOString()
    const backup = backupStore('containers-deploy')
    const applied = applyContainerDeployment({ doc, manifest, repoRoot, env, actor, pinsFor, now, createId: generateContainerId })
    let current = applied.document
    const deployedIds = [applied.superContainerId, ...Object.values(current.containers)
      .filter((record) => record.parentId === applied.superContainerId).map((record) => record.id)]
    const targets = deployedIds.map((id) => current.containers[id]).filter(Boolean)
    let verification = { results: [] }
    if (!has('--no-verify')) {
      verification = await verifyTargets(current, targets, actor, now)
      current = verification.document
    }
    saveStore(current, doc.revision)
    const artifact = buildArtifact(current)
    const written = writeArtifact(artifact)
    const after = loadStore().doc
    const memberIds = Object.values(after.containers).filter((record) => record.parentId === applied.superContainerId).map((record) => record.id)
    print({
      action: 'deploy', backup, revision: after.revision, actions: applied.actions,
      superContainerId: applied.superContainerId, memberContainerIds: memberIds,
      verification: verification.results, artifact: written,
      allPinsValid: Object.values(after.containers).every((record) => evaluateGithubPinGate(record).ok),
    })
    return 0
  }
  if (command === 'artifact') {
    const { doc } = loadStore()
    const artifact = buildArtifact(doc)
    print({ action: 'artifact', ...writeArtifact(artifact) })
    return 0
  }
  if (command === 'fork-check') {
    const { doc } = loadStore()
    const actor = actorOf(doc, option('--actor', null))
    const verdict = evaluateRepoForkGate(doc, Object.assign({}, forkInputForDoc(doc), {
      principal: { id: actor.id, role: actor.role },
    }))
    if (has('--json')) print(verdict)
    else process.stdout.write(`${verdict.allowed ? 'ALLOW' : 'DENY'} ${verdict.ruleId || 'ok'}${verdict.reason ? ' — ' + verdict.reason : ''}${verdict.unlock ? '\nUNLOCK: ' + verdict.unlock : ''}\n`)
    return verdict.allowed ? 0 : 1
  }
  if (command === 'fork-admit') {
    const { doc } = loadStore()
    const actor = actorOf(doc, option('--actor', null))
    const input = forkInputForDoc(doc)
    if (!input.containerId) throw new Error('fork-admit needs --container <id>; run fork-check first to resolve the repository Container.')
    const now = new Date().toISOString()
    const backup = backupStore('containers-fork-admit')
    const result = applyContainerChange(doc, Object.assign({ action: 'fork_repo' }, input), { actor, now, createId: generateContainerId })
    saveStore(result.document, doc.revision)
    print({ action: 'fork-admit', backup, containerId: result.containerId, fork: result.fork, revision: result.document.revision, repo: result.container.resources.repo })
    return 0
  }
  throw new Error(`unknown command: ${command}`)
}

try {
  process.exitCode = await main()
} catch (error) {
  process.stderr.write(`container-deploy: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}
