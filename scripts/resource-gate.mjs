#!/usr/bin/env node
/**
 * Run the Host resource gate from the command line.
 *
 *   node scripts/resource-gate.mjs                 # human summary (network redacted)
 *   node scripts/resource-gate.mjs --json          # machine-readable (network redacted)
 *   node scripts/resource-gate.mjs --out <file>    # write JSON (network redacted unless --include-network)
 *   node scripts/resource-gate.mjs --record-profile
 *       record the full report (including MAC/IP/gateway/subnet) in the local
 *       machine profile (DSH_HOME/storages/aios_profiles.json) with a backup.
 *   node scripts/resource-gate.mjs --require ollama,models,gpu,network
 *       exit 1 if any required resource is not observed/ready.
 *   --include-network   owner/local display only: include raw network values
 *   --timeout <ms>      probe timeout (default 1200)
 *
 * Read-only probes; no install/pull/model-load/config write. The only write is
 * the explicit --record-profile machine record in the local user profile.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { collectResourceGate, formatResourceGate, redactResourceReport } from '../lib/resource-gate.js'
import { buildMachineProfile, PROFILE_DOCUMENT_VERSION, validateProfilesDocument } from '../lib/profiles.js'

function parseArgs(argv) {
  const options = { json: false, includeNetwork: false, recordProfile: false, out: null, profileFile: null, requirements: [], timeoutMs: 1200, help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--json') options.json = true
    else if (arg === '--include-network') options.includeNetwork = true
    else if (arg === '--record-profile') options.recordProfile = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--out') options.out = argv[++i] || null
    else if (arg === '--profile-file') options.profileFile = argv[++i] || null
    else if (arg === '--require') options.requirements.push(...String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean))
    else if (arg === '--timeout') options.timeoutMs = Number(argv[++i])
    else throw new Error('Unknown argument: ' + arg)
  }
  return options
}

function defaultProfileFile() {
  const dshHome = process.env.DSH_HOME ? process.env.DSH_HOME : join(homedir(), '.dsh')
  return join(dshHome, 'storages', 'aios_profiles.json')
}

function recordMachineProfile(profileFile, report) {
  if (!existsSync(profileFile)) throw new Error('The local profile store was not found at the configured DSH storages location.')
  const wrapper = JSON.parse(readFileSync(profileFile, 'utf8'))
  if (!wrapper || typeof wrapper !== 'object' || !wrapper.global || typeof wrapper.global !== 'object') throw new Error('The local profile store is not in single-document storage form.')
  const current = validateProfilesDocument(wrapper.global)
  const nextMachine = buildMachineProfile(current.machine || null, report)
  const same = Boolean(current.machine && current.machine.lastRecordedAt === nextMachine.lastRecordedAt && current.machine.resourceReport && current.machine.resourceReport.observedAt === report.observedAt && current.machine.resourceReport.schema === report.schema)
  if (same) {
    return {
      recorded: true, updated: false, machineId: current.machine.machineId, recordedAt: current.machine.lastRecordedAt,
      profileRevision: current.revision, networkRecorded: Boolean(current.machine.resourceReport.network && current.machine.resourceReport.network.available),
      backup: null,
    }
  }
  const nextDoc = validateProfilesDocument({
    version: PROFILE_DOCUMENT_VERSION, revision: current.revision + 1, activeAccountId: current.activeAccountId,
    accounts: current.accounts, groups: current.groups, machine: nextMachine,
  })
  const directory = dirname(profileFile)
  const backupDirectory = join(directory, 'backups')
  mkdirSync(backupDirectory, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupFile = join(backupDirectory, basename(profileFile, '.json') + '-' + stamp + '.json')
  copyFileSync(profileFile, backupFile)
  const nextWrapper = { ...wrapper, global: nextDoc }
  const tempFile = profileFile + '.machine-report.tmp'
  writeFileSync(tempFile, JSON.stringify(nextWrapper, null, 2) + '\n', 'utf8')
  renameSync(tempFile, profileFile)
  const verified = validateProfilesDocument(JSON.parse(readFileSync(profileFile, 'utf8')).global)
  const reportData = verified.machine.resourceReport
  return {
    recorded: true, updated: true, machineId: verified.machine.machineId, recordedAt: verified.machine.lastRecordedAt,
    profileRevision: verified.revision,
    networkRecorded: Boolean(reportData.network && reportData.network.available),
    macAddressRecorded: Boolean(reportData.network && reportData.network.primary && reportData.network.primary.macAddress),
    ipv4AddressRecorded: Boolean(reportData.network && reportData.network.primary && reportData.network.primary.ipv4Address),
    gatewayRecorded: Boolean(reportData.network && reportData.network.gateway && reportData.network.gateway.address),
    subnetRecorded: Boolean(reportData.network && reportData.network.primary && reportData.network.primary.subnetCidr),
    backup: 'backups/' + basename(backupFile),
  }
}

function evaluateRequirements(report, requirements) {
  const results = []
  const system = (name) => (Array.isArray(report.systems) ? report.systems.find((entry) => entry.name === name) : null)
  const feature = (id) => (Array.isArray(report.featureGates) ? report.featureGates.find((entry) => entry.id === id) : null)
  for (const requirement of requirements) {
    let ok = false
    let detail = ''
    if (requirement === 'host') { ok = report.gate && report.gate.status === 'pass'; detail = 'gate=' + (report.gate && report.gate.status) }
    else if (requirement === 'ollama') { const o = system('ollama'); ok = Boolean(o && o.readiness === 'running_ready'); detail = 'readiness=' + (o ? o.readiness : 'absent') }
    else if (requirement === 'models') { ok = Boolean(report.models && report.models.length > 0 && report.localModels && report.localModels.fitPossibleCount > 0); detail = 'models=' + (report.models ? report.models.length : 0) + ', fitPossible=' + (report.localModels ? report.localModels.fitPossibleCount : 0) }
    else if (requirement === 'gpu') { ok = Boolean(report.hardware && report.hardware.gpu && report.hardware.gpu.detected); detail = 'gpu=' + Boolean(report.hardware && report.hardware.gpu && report.hardware.gpu.detected) }
    else if (requirement === 'local-worker') { const f = feature('local.worker'); ok = Boolean(f && f.resourceReady === true); detail = 'resourceReady=' + Boolean(f && f.resourceReady === true) }
    else if (requirement === 'network') { ok = Boolean(report.network && report.network.available && report.network.primary && report.network.gateway && report.network.gateway.address); detail = 'mac=' + Boolean(report.network && report.network.primary && report.network.primary.macAddress) + ', ipv4=' + Boolean(report.network && report.network.primary && report.network.primary.ipv4Address) + ', gateway=' + Boolean(report.network && report.network.gateway && report.network.gateway.address) + ', subnet=' + Boolean(report.network && report.network.primary && report.network.primary.subnetCidr) }
    else if (requirement === 'watchdog') { const w = system('watchdog'); ok = Boolean(w && w.present); detail = w ? w.status : 'absent' }
    else if (requirement === 'sidecar') { const s = system('sidecar'); ok = Boolean(s && s.present); detail = s ? s.status : 'absent' }
    else { ok = false; detail = 'unknown requirement' }
    results.push({ requirement, ok, detail })
  }
  return results
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    console.log('Usage: node scripts/resource-gate.mjs [--json] [--out <file>] [--record-profile] [--profile-file <path>] [--require host,ollama,models,gpu,local-worker,network,watchdog,sidecar] [--include-network] [--timeout <ms>]')
    return 0
  }
  const report = await collectResourceGate({ timeoutMs: Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 1200 })
  let recording = null
  if (options.recordProfile) {
    const profileFile = options.profileFile || defaultProfileFile()
    recording = recordMachineProfile(profileFile, report)
  }
  const publicReport = redactResourceReport(report, { includeNetwork: options.includeNetwork })
  if (options.out) {
    const payload = recording ? { report: publicReport, recording } : publicReport
    writeFileSync(options.out, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  }
  if (options.json) {
    const payload = recording ? { report: publicReport, recording } : publicReport
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n')
  } else {
    console.log(formatResourceGate(publicReport))
    if (recording) {
      console.log(`Profile: ${recording.recorded ? 'recorded' : 'not recorded'}${recording.updated ? ' (updated)' : ' (unchanged)'} — machine ${recording.machineId}, revision ${recording.profileRevision}; network recorded: ${recording.networkRecorded ? 'yes' : 'no'}${recording.backup ? '; backup ' + recording.backup : ''}`)
    }
  }
  const requirements = evaluateRequirements(report, options.requirements)
  if (requirements.length > 0) {
    for (const result of requirements) console.error(`REQUIRE ${result.requirement}: ${result.ok ? 'PASS' : 'FAIL'} (${result.detail})`)
    if (requirements.some((result) => !result.ok)) return 1
  }
  return 0
}

main().then((code) => { process.exitCode = code }).catch((error) => {
  console.error('Resource gate failed: ' + (error instanceof Error ? error.message : String(error)))
  process.exitCode = 2
})
