#!/usr/bin/env node
/**
 * Container artifact CLI — record the Container as an immutable, versioned artifact through the pipeline.
 *
 *   node scripts/container-artifact.mjs record [--container <id|name>] [--storages <dir>] [--flowgate-state <dir>] [--file <path>] [--force]
 *   node scripts/container-artifact.mjs list [--file <path>]
 *   node scripts/container-artifact.mjs verify [--file <path>]
 *
 * Defaults: storages $DSH_HOME/storages (or ~/.dsh/storages), FlowGate state <cwd>/.flowgate,
 * artifact ledger $DSH_HOME/aios/container-artifacts.jsonl (or ~/.dsh/aios/container-artifacts.jsonl).
 * The tool is keyless: it reads observed container and FlowGate state, never a ledger key, and
 * appends a new revision only when the observed material changed (or --force).
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  appendArtifactRevision, artifactFingerprint, buildArtifactRevision, readArtifacts, readContainerStore, readFlowgateState, verifyArtifacts,
} from '../lib/container-artifact.js'

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) { flags[key] = next; i++ } else flags[key] = true
    } else positional.push(a)
  }
  return { positional, flags }
}

const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
const fileFor = (flags) => path.resolve(flags.file || process.env.AIOS_CONTAINER_ARTIFACTS || path.join(dshHome, 'aios', 'container-artifacts.jsonl'))
const storagesFor = (flags) => path.resolve(flags.storages || process.env.AIOS_DSH_STORAGES || path.join(dshHome, 'storages'))
const flowgateStateFor = (flags) => path.resolve(flags['flowgate-state'] || process.env.AIOS_FLOWGATE_STATE || path.join(process.cwd(), '.flowgate'))
const printJson = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)

function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2))
  const command = positional[0] || 'help'
  const file = fileFor(flags)
  if (command === 'help' || flags.help) {
    process.stdout.write('Container artifact CLI: record | list | verify. See header of scripts/container-artifact.mjs for flags.\n')
    return 0
  }
  if (command === 'list') {
    const records = readArtifacts(file)
    if (flags.json) { printJson(records); return 0 }
    process.stdout.write(`container artifacts: ${file}\n`)
    if (records.length === 0) process.stdout.write('  (none)\n')
    for (const r of records) process.stdout.write(`  ${r.containerId} r${r.revision} stage=${r.stage}:${r.stageStatus} role=${r.role?.shape || '?'}(${r.role?.confidence || '?'}) digest=${String(r.digest || '').slice(0, 12)} recorded=${r.recordedAt}\n`)
    return 0
  }
  if (command === 'verify') {
    const records = readArtifacts(file)
    const result = verifyArtifacts(records)
    if (flags.json) { printJson(result); return result.ok ? 0 : 1 }
    process.stdout.write(`${result.ok ? 'PASS' : 'FAIL'} container artifacts: ${result.revisions} revision(s), ${result.containers} container(s)\n`)
    for (const p of result.problems) process.stdout.write(`  - ${p}\n`)
    return result.ok ? 0 : 1
  }
  if (command === 'record') {
    const storages = storagesFor(flags)
    const storeFile = path.join(storages, 'aios_containers.json')
    if (!fs.existsSync(storeFile)) throw new Error(`container store not found: ${storeFile} (pass --storages)`)
    const containers = readContainerStore(storeFile)
    const wanted = flags.container ? String(flags.container) : null
    const targets = wanted ? containers.filter((c) => c.id === wanted || c.name === wanted) : containers
    if (targets.length === 0) throw new Error(`container not found: ${wanted || '(store has none)'}`)
    const flowgateDir = flowgateStateFor(flags)
    const flowgate = readFlowgateState(flowgateDir)
    const records = readArtifacts(file)
    const results = []
    for (const container of targets) {
      const existing = records.filter((r) => r.containerId === container.id)
      const previous = existing[existing.length - 1] || null
      const next = buildArtifactRevision({ container, flowgate, previous, flowgateStateDir: flags['flowgate-state'] || '.flowgate' })
      if (previous && artifactFingerprint(previous) === artifactFingerprint(next) && flags.force !== true) {
        results.push({ containerId: container.id, action: 'unchanged', revision: previous.revision, digest: previous.digest })
        continue
      }
      appendArtifactRevision(file, next)
      records.push(next)
      results.push({ containerId: container.id, action: 'recorded', revision: next.revision, stage: next.stage, stageLabel: next.stageLabel, stageStatus: next.stageStatus, gate: next.gate.id, gateStatus: next.gate.status, role: next.role.shape, digest: next.digest, file })
    }
    if (flags.json) { printJson({ file, flowgateInitialized: flowgate.initialized, stage: flowgate.stage, stageStatus: flowgate.stageStatus, results }); return 0 }
    process.stdout.write(`container artifacts: ${file}\n`)
    for (const r of results) process.stdout.write(`  ${r.containerId} ${r.action} r${r.revision}${r.stage ? ` stage=${r.stage}:${r.stageStatus}` : ''}${r.gate ? ` gate=${r.gate}:${r.gateStatus}` : ''}${r.role ? ` role=${r.role}` : ''}${r.digest ? ` digest=${r.digest}` : ''}\n`)
    if (!flowgate.initialized) process.stdout.write('  note: FlowGate is not initialized in the given state dir; stage defaults to S0 uninitialized.\n')
    return 0
  }
  throw new Error(`unknown command: ${command}`)
}

try {
  process.exitCode = main()
} catch (error) {
  process.stderr.write(`container-artifact: ${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
}
