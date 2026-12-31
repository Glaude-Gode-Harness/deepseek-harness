#!/usr/bin/env node
/**
 * Container / Super Container GitHub pin CLI.
 *
 *   node scripts/container-github-pins.mjs list [--storages <dir>]
 *   node scripts/container-github-pins.mjs create --name <name> --kind <container|super-container> --pins <file> [--key <key>] [--parent <id>] [--actor <id>] [--storages <dir>]
 *   node scripts/container-github-pins.mjs set-pins --container <id> --pins <file> [--parent <id>] [--actor <id>] [--storages <dir>]
 *   node scripts/container-github-pins.mjs verify [--container <id|all>] [--storages <dir>] [--json]
 *   node scripts/container-github-pins.mjs show [--container <id>] [--storages <dir>]
 *
 * Reads/writes `aios_containers.json` in the storage directory using the same
 * schema functions as the Host. `verify` performs read-only HEAD requests to
 * raw.githubusercontent.com for every commit-pinned GitHub file and records
 * `githubValidation`; the Host Container guard blocks work in an attached
 * Container until the Container and its Super Container parent are validated.
 *
 * This is an operator/audit CLI (the Host route POST /api/aios-containers
 * action `verify_github_pins` and the `container_verify_pins` agent tool use the
 * same verifier). It never reads credentials or repository contents.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { applyContainerChange, validateContainersDocument } from '../lib/containers.js'
import { verifyGithubPins } from '../lib/github-pins.js'

const argv = process.argv.slice(2)
const command = argv[0] || 'list'
function has(flag) { return argv.includes(flag) }
function option(name, fallback) {
  const index = argv.indexOf(name)
  if (index < 0) return fallback
  const value = argv[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`)
  return value
}
const storages = path.resolve(option('--storages', process.env.DSH_STORAGES || path.join(os.homedir(), '.dsh', 'storages')))
const storeFile = path.join(storages, 'aios_containers.json')

function load() {
  if (!fs.existsSync(storeFile)) throw new Error(`container store not found: ${storeFile}`)
  const raw = JSON.parse(fs.readFileSync(storeFile, 'utf8').replace(/^\uFEFF/, ''))
  const doc = raw && raw.global && raw.unit && raw.unit.name === 'aios_containers' ? raw.global : raw
  return validateContainersDocument(doc)
}
function save(doc) {
  const current = JSON.parse(fs.readFileSync(storeFile, 'utf8').replace(/^\uFEFF/, ''))
  const envelope = current && current.global && current.unit && current.unit.name === 'aios_containers'
  const next = envelope ? { ...current, global: doc } : doc
  const temp = storeFile + '.tmp-' + process.pid
  fs.writeFileSync(temp, JSON.stringify(next, null, 2) + '\n', 'utf8')
  fs.renameSync(temp, storeFile)
}
function readPins(file) {
  const raw = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8').replace(/^\uFEFF/, ''))
  if (Array.isArray(raw)) return raw
  if (raw && Array.isArray(raw.github)) return raw.github
  if (raw && Array.isArray(raw.pins)) return raw.pins
  throw new Error('pins file must be a JSON array or an object with a github array')
}
function actorOf(doc, explicit) {
  const id = explicit || (Object.values(doc.containers).map(record => record.owner).find(Boolean) || 'local-owner')
  return { id, role: 'admin' }
}
function findContainer(doc, ref) {
  if (doc.containers[ref]) return doc.containers[ref]
  const byName = Object.values(doc.containers).find(record => record.name === ref)
  if (!byName) throw new Error(`container not found: ${ref}`)
  return byName
}

async function main() {
  if (command === 'list' || command === 'show') {
    const doc = load()
    const ref = option('--container', null)
    const rows = ref ? [findContainer(doc, ref)] : Object.values(doc.containers)
    const summary = rows.map(record => ({
      id: record.id, name: record.name, kind: record.kind, parentId: record.parentId || null,
      revision: record.revision, githubPins: record.github.length,
      githubValidation: record.githubValidation ? record.githubValidation.status : 'unverified',
      pins: record.github.map(pin => ({ url: pin.url, path: pin.path, mustExist: pin.mustExist, priority: pin.priority || null })),
    }))
    console.log(JSON.stringify({ store: storeFile, documentRevision: doc.revision, containers: summary }, null, 2))
    return 0
  }
  if (command === 'create') {
    const doc = load()
    const pinsFile = option('--pins', null)
    if (!pinsFile) throw new Error('--pins <file> is required')
    const name = option('--name', null)
    if (!name) throw new Error('--name is required')
    const kind = option('--kind', 'container')
    const actor = actorOf(doc, option('--actor', null))
    const change = { action: 'create', name, kind, key: option('--key', ''), parentId: option('--parent', null), github: readPins(pinsFile) }
    const id = option('--id', null)
    if (id) change.id = id
    const result = applyContainerChange(doc, change, { actor, now: new Date().toISOString() })
    save(result.document)
    console.log(JSON.stringify({ action: 'create', containerId: result.containerId, kind: result.container.kind, parentId: result.container.parentId, githubPins: result.container.github.length, githubValidation: result.container.githubValidation.status, revision: result.document.revision }, null, 2))
    return 0
  }
  if (command === 'set-pins') {
    const doc = load()
    const ref = option('--container', null)
    if (!ref) throw new Error('--container <id|name> is required')
    const pinsFile = option('--pins', null)
    if (!pinsFile) throw new Error('--pins <file> is required')
    const record = findContainer(doc, ref)
    const actor = actorOf(doc, option('--actor', null))
    const change = { action: 'update', containerId: record.id, github: readPins(pinsFile) }
    const parent = option('--parent', null)
    if (parent) change.parentId = parent
    const result = applyContainerChange(doc, change, { actor, now: new Date().toISOString() })
    save(result.document)
    console.log(JSON.stringify({ action: 'set-pins', containerId: result.containerId, parentId: result.container.parentId || null, githubPins: result.container.github.length, githubValidation: result.container.githubValidation.status, revision: result.document.revision }, null, 2))
    return 0
  }
  if (command === 'verify') {
    const doc = load()
    const ref = option('--container', 'all')
    const targets = ref === 'all' ? Object.values(doc.containers) : [findContainer(doc, ref)]
    if (targets.length === 0) throw new Error('no containers to verify')
    let current = doc
    const output = []
    let allValid = true
    for (const target of targets) {
      const validation = await verifyGithubPins(target.github, { checkedBy: 'container-github-pins-cli' })
      const result = applyContainerChange(current, { action: 'record_github_validation', containerId: target.id, validation }, { actor: { id: 'container-github-pins-cli', role: 'admin' }, now: new Date().toISOString() })
      current = result.document
      if (validation.status !== 'valid') allValid = false
      output.push({
        containerId: target.id, name: target.name, kind: target.kind || 'container', parentId: target.parentId || null,
        status: validation.status, checkedAt: validation.checkedAt, pinsDigest: validation.pinsDigest,
        results: validation.results.map(row => ({ url: row.url, exists: row.exists, status: row.status, httpStatus: row.httpStatus, expected: row.expected, error: row.error })),
      })
    }
    save(current)
    if (has('--json')) console.log(JSON.stringify({ store: storeFile, documentRevision: current.revision, valid: allValid, containers: output }, null, 2))
    else {
      console.log(`GitHub pin verification (${targets.length} container(s))`)
      for (const row of output) {
        console.log(`  ${row.containerId} "${row.name}" [${row.kind}] parent=${row.parentId || '-'} -> ${row.status}`)
        for (const pin of row.results) console.log(`    ${pin.status === 'exists' ? 'EXISTS ' : pin.status === 'missing' ? 'MISSING' : 'ERROR  '} ${pin.url} (${pin.expected}, http=${pin.httpStatus ?? 'n/a'})${pin.error ? ' — ' + pin.error : ''}`)
      }
      console.log(allValid ? 'RESULT: PASS — all GitHub pins validated.' : 'RESULT: FAIL — at least one container has unverified/failed pins.')
    }
    return allValid ? 0 : 1
  }
  throw new Error(`unknown command: ${command}`)
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(`container-github-pins: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
}
