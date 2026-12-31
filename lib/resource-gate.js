/**
 * Host resource gate for the AI OS Desktop plugin.
 *
 * A quick, read-only check that runs when the plugin loads and on demand (tool
 * `resource_status`, CLI `scripts/resource-gate.mjs`). It answers:
 *   - what hardware is available (CPU, RAM, GPU/VRAM, workspace disk);
 *   - which local systems already exist (Ollama, Node, Python, Git, Docker);
 *   - which local models are installed and whether each can fit in GPU VRAM or RAM;
 *   - which dependent features may be claimed/used (fail closed).
 *
 * Boundaries: no installs, no pulls, no model loads, no config writes, no secret
 * or prompt reads, no network beyond the loopback Ollama endpoint. Unknown or
 * unready resources are reported as unavailable, never assumed.
 *
 * Readiness vocabulary for Ollama matches AIOS-OPS-001 (Ollama Local Model
 * Runtime Standard): not_installed | installed_not_running | running_no_models |
 * running_ready | degraded. `running_ready` here means the API is reachable and
 * at least one model is listed; no inference smoke test is run (it would load a
 * model and consume GPU). `degraded` means the API answered but a required
 * metadata call failed.
 */
import { execFile as execFileCallback } from 'node:child_process'
import { existsSync as existsSyncDefault, statfsSync as statfsSyncDefault } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsyncDefault = promisify(execFileCallback)

export const RESOURCE_GATE_SCHEMA = 'aios.resource-gate/2'
export const HOST_RESOURCE_GATE_ID = 'HOST-RESOURCE-GATE'
export const OLLAMA_ENDPOINT_DEFAULT = 'http://127.0.0.1:11434'
export const SIDECAR_BRIDGE_PORT_DEFAULT = 47821
export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const OLLAMA_RUNTIME_STANDARD = 'AIOS-OPS-001 v0.1.0 (ratified 2026-04-08)'
export const OLLAMA_APPROVED_CAPABILITIES = Object.freeze([
  'local.llm.summarize',
  'local.llm.classify',
  'local.llm.extract_actions',
  'local.llm.propose_reply',
])
export const OLLAMA_READINESS_STATES = Object.freeze([
  'not_installed',
  'installed_not_running',
  'running_no_models',
  'running_ready',
  'degraded',
])
export const DEFAULT_TIMEOUT_MS = 1200
export const DEFAULT_TTL_MS = 60_000

const GIB = 1024 ** 3

function toBytesFromMib(value) {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1024 * 1024) : null
}
function gib(bytes) {
  return Number.isFinite(Number(bytes)) ? Math.round((Number(bytes) / GIB) * 100) / 100 : null
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}
function firstLine(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).find(Boolean) || ''
}
function normalizeBaseUrl(value) {
  const text = String(value || '').trim().replace(/\/+$/, '')
  return text || OLLAMA_ENDPOINT_DEFAULT
}

/** Minimal read-only environment probe. Everything is injectable for tests. */
export function createProbeDeps(overrides = {}) {
  const platform = overrides.platform || process.platform
  return {
    platform,
    arch: overrides.arch || process.arch,
    homedir: overrides.homedir || os.homedir(),
    env: overrides.env || process.env,
    existsSync: overrides.existsSync || existsSyncDefault,
    execFile: overrides.execFile || execFileAsyncDefault,
    statfsSync: overrides.statfsSync === undefined ? statfsSyncDefault : overrides.statfsSync,
    fetchImpl: overrides.fetchImpl || ((url, init) => fetch(url, init)),
    networkInterfaces: overrides.networkInterfaces || (() => os.networkInterfaces()),
    cpus: overrides.cpus || (() => os.cpus()),
    totalmem: overrides.totalmem || (() => os.totalmem()),
    freemem: overrides.freemem || (() => os.freemem()),
  }
}

function ollamaCandidatePaths(deps) {
  const localAppData = deps.env.LOCALAPPDATA || join(deps.homedir, 'AppData', 'Local')
  const programFiles = deps.env.ProgramFiles || 'C:\\Program Files'
  if (deps.platform === 'win32') {
    return [
      join(localAppData, 'Programs', 'Ollama', 'ollama.exe'),
      join(programFiles, 'Ollama', 'ollama.exe'),
      join(deps.homedir, '.local', 'bin', 'ollama.exe'),
    ]
  }
  return ['/usr/local/bin/ollama', '/usr/bin/ollama', '/opt/homebrew/bin/ollama', join(deps.homedir, '.local', 'bin', 'ollama')]
}

async function findBinary(name, candidates, deps, timeoutMs) {
  for (const candidate of candidates) {
    try {
      if (deps.existsSync(candidate)) return { present: true, path: candidate, source: 'known_path' }
    } catch { /* ignore */ }
  }
  try {
    const finder = deps.platform === 'win32' ? 'where.exe' : 'which'
    const result = await deps.execFile(finder, [name], { timeout: timeoutMs, windowsHide: true, maxBuffer: 64 * 1024 })
    const found = firstLine(result && result.stdout)
    if (found) return { present: true, path: found, source: 'path' }
  } catch { /* not found on PATH */ }
  return { present: false, path: null, source: null }
}

async function runCommand(deps, file, args, timeoutMs) {
  try {
    const result = await deps.execFile(file, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 256 * 1024 })
    return { ok: true, stdout: String(result && result.stdout ? result.stdout : '').trim(), stderr: String(result && result.stderr ? result.stderr : '').trim() }
  } catch (error) {
    return { ok: false, stdout: String(error && error.stdout ? error.stdout : '').trim(), stderr: errorMessage(error) }
  }
}

async function fetchJson(deps, url, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await deps.fetchImpl(url, { method: 'GET', headers: { accept: 'application/json' }, signal: controller.signal })
    if (!response || typeof response.json !== 'function') throw new Error('no JSON response')
    if (!response.ok) throw new Error('HTTP ' + response.status)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

function normalizeModel(raw) {
  const sizeBytes = Number(raw && raw.size)
  const details = raw && raw.details && typeof raw.details === 'object' ? raw.details : {}
  return {
    name: String(raw && (raw.name || raw.model) || ''),
    sizeBytes: Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : 0,
    sizeGb: gib(sizeBytes),
    family: details.family || null,
    parameterSize: details.parameter_size || null,
    quantization: details.quantization_level || null,
    modifiedAt: raw && typeof raw.modified_at === 'string' ? raw.modified_at : null,
  }
}

/** Pure readiness evaluation, aligned with AIOS-OPS-001 §5. */
export function evaluateOllamaReadiness(input = {}) {
  const installed = input.installed === true
  const reachable = input.reachable === true
  const models = Array.isArray(input.models) ? input.models : []
  const errors = Array.isArray(input.errors) ? input.errors : []
  if (!reachable) return installed ? 'installed_not_running' : 'not_installed'
  if (errors.some((entry) => entry && entry.phase === 'tags')) return 'degraded'
  if (errors.some((entry) => entry && entry.phase === 'version')) return 'degraded'
  if (models.length === 0) return 'running_no_models'
  return 'running_ready'
}

export function readinessMeaning(state) {
  switch (state) {
    case 'not_installed': return 'Ollama binary was not found and the local API did not answer.'
    case 'installed_not_running': return 'Ollama is installed but the local API did not answer; local inference is unavailable.'
    case 'running_no_models': return 'Ollama is reachable but no model is installed; local inference is unavailable.'
    case 'running_ready': return 'Ollama is reachable and at least one model is installed. No inference smoke test was run; model loading was not triggered.'
    case 'degraded': return 'Ollama answered but a required metadata call failed; do not treat local inference as fully available.'
    default: return 'Unknown readiness state.'
  }
}

/**
 * Estimate whether a model can fit. This is deliberately a size-only estimate:
 * KV cache, context length, runtime overhead and other GPU users are not modeled.
 * It never loads a model.
 */
export function assessModelFit(model, hardware) {
  const sizeBytes = Number(model && (model.sizeBytes ?? model.size)) || 0
  const gpu = hardware && hardware.gpu && typeof hardware.gpu === 'object' ? hardware.gpu : { detected: false, devices: [], totalVramBytes: 0, freeVramBytes: 0 }
  const totalVramBytes = Number(gpu.totalVramBytes || 0)
  const freeVramBytes = Number(gpu.freeVramBytes || 0)
  const totalRamBytes = Number(hardware && hardware.memory && hardware.memory.totalBytes || 0)
  if (!(sizeBytes > 0)) {
    return {
      verdict: 'unknown', sizeBytes: 0, sizeGb: null, gpuDetected: gpu.detected === true,
      fitsFreeVram: null, fitsTotalVram: null, fitsRam: null,
      note: 'Model size was not reported; fit cannot be estimated.',
    }
  }
  const fitsTotalVram = totalVramBytes > 0 && sizeBytes <= totalVramBytes
  const fitsFreeVram = freeVramBytes > 0 && sizeBytes <= freeVramBytes
  const fitsRam = totalRamBytes > 0 && sizeBytes <= totalRamBytes
  let verdict
  let note
  if (fitsFreeVram) {
    verdict = 'gpu_resident_possible'
    note = 'Model size fits within currently free GPU VRAM (size-only estimate; context/KV overhead and other GPU users not modeled).'
  } else if (fitsTotalVram) {
    verdict = 'gpu_contended_possible'
    note = 'Model size fits total GPU VRAM but not the VRAM free at check; another GPU user would need to release memory (size-only estimate).'
  } else if (fitsRam) {
    verdict = 'cpu_ram_offload'
    note = 'Model size exceeds GPU VRAM (or no GPU was detected) but fits total system RAM; expect CPU/RAM offload and different latency/energy.'
  } else {
    verdict = 'insufficient_memory'
    note = 'Model size exceeds both GPU VRAM and total system RAM; it is not expected to run on this host.'
  }
  return { verdict, sizeBytes, sizeGb: gib(sizeBytes), gpuDetected: gpu.detected === true, fitsFreeVram, fitsTotalVram, fitsRam, note }
}

// ---------------------------------------------------------------------------
// Network identity (MAC, IPv4, gateway, subnet) — local machine profile only.
// ---------------------------------------------------------------------------

function ipv4ToInt(ip) {
  const parts = String(ip || '').split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0)
}
function intToIpv4(n) {
  return [((n >>> 24) & 255), ((n >>> 16) & 255), ((n >>> 8) & 255), (n & 255)].join('.')
}
function prefixFromNetmask(mask) {
  const n = ipv4ToInt(mask)
  if (n === null) return null
  let bits = 0
  for (let i = 31; i >= 0; i--) {
    if ((n >>> i) & 1) bits++
    else break
  }
  const expected = bits === 0 ? 0 : ((0xFFFFFFFF << (32 - bits)) >>> 0)
  return expected === n ? bits : null
}
function normalizeMacAddress(mac) {
  if (!mac) return null
  const hex = String(mac).toUpperCase().replace(/[^0-9A-F]/g, '')
  return hex.length === 12 ? hex.match(/../g).join(':') : null
}

/** Compute subnet/broadcast from IPv4 + netmask. Exported for tests. */
export function computeIpv4Subnet(address, netmask) {
  const ip = ipv4ToInt(address)
  const mask = ipv4ToInt(netmask)
  if (ip === null || mask === null) return null
  const prefixLength = prefixFromNetmask(netmask)
  if (prefixLength === null) return null
  const network = (ip & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  return {
    prefixLength,
    networkAddress: intToIpv4(network),
    broadcastAddress: intToIpv4(broadcast),
    subnetCidr: intToIpv4(network) + '/' + prefixLength,
  }
}

/**
 * Merge OS interface data with the default gateway into a network identity.
 * Pure and exported for tests. Includes all non-internal IPv4 interfaces and
 * selects a primary interface by gateway alias, then gateway subnet, then a
 * non-virtual interface.
 */
export function summarizeNetwork(rawInterfaces, gatewayInfo = null, observedAt = new Date().toISOString()) {
  const interfaces = []
  for (const [name, entries] of Object.entries(rawInterfaces || {})) {
    const ipv4 = []
    let macAddress = null
    let internal = false
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (!entry) continue
      if (entry.internal) internal = true
      const isIpv4 = entry.family === 'IPv4' || entry.family === 4
      if (!isIpv4) continue
      if (!macAddress) macAddress = normalizeMacAddress(entry.mac)
      const subnet = computeIpv4Subnet(entry.address, entry.netmask)
      ipv4.push({
        address: entry.address,
        netmask: entry.netmask || null,
        cidr: entry.cidr || (subnet ? entry.address + '/' + subnet.prefixLength : null),
        prefixLength: subnet ? subnet.prefixLength : null,
        subnetCidr: subnet ? subnet.subnetCidr : null,
        networkAddress: subnet ? subnet.networkAddress : null,
        broadcastAddress: subnet ? subnet.broadcastAddress : null,
      })
    }
    if (internal || ipv4.length === 0) continue
    interfaces.push({
      interface: name,
      macAddress,
      virtual: /vEthernet|WSL|Docker|Hyper-V|VirtualBox|VMware|Tailscale|ZeroTier|Loopback/i.test(name),
      ipv4,
    })
  }
  const gw = gatewayInfo && gatewayInfo.address && gatewayInfo.address !== '0.0.0.0' ? gatewayInfo.address : null
  let primary = null
  const findIn = (candidate) => {
    if (!candidate) return null
    if (gatewayInfo && gatewayInfo.interfaceAlias && candidate.interface.toLowerCase() === String(gatewayInfo.interfaceAlias).toLowerCase()) {
      return { iface: candidate, ip: candidate.ipv4[0] }
    }
    if (gw) {
      const gwInt = ipv4ToInt(gw)
      for (const ip of candidate.ipv4) {
        const net = ipv4ToInt(ip.networkAddress)
        const mask = ipv4ToInt(ip.netmask)
        if (gwInt !== null && net !== null && mask !== null && ((gwInt & mask) >>> 0) === net) return { iface: candidate, ip }
      }
    }
    return null
  }
  if (gatewayInfo && gatewayInfo.interfaceAlias) {
    for (const candidate of interfaces) {
      const match = candidate.interface.toLowerCase() === String(gatewayInfo.interfaceAlias).toLowerCase() ? { iface: candidate, ip: candidate.ipv4[0] } : null
      if (match) { primary = match; break }
    }
  }
  if (!primary) {
    for (const candidate of interfaces) {
      const match = findIn(candidate)
      if (match) { primary = match; break }
    }
  }
  if (!primary) {
    const pool = interfaces.filter((candidate) => !candidate.virtual)
    const ordered = (pool.length > 0 ? pool : interfaces).slice().sort((a, b) => {
      const aLinkLocal = a.ipv4.every((ip) => String(ip.address).startsWith('169.254.'))
      const bLinkLocal = b.ipv4.every((ip) => String(ip.address).startsWith('169.254.'))
      return Number(aLinkLocal) - Number(bLinkLocal)
    })
    if (ordered.length > 0) primary = { iface: ordered[0], ip: ordered[0].ipv4[0] }
  }
  const warnings = []
  if (interfaces.length === 0) warnings.push('No non-internal IPv4 interface observed.')
  if (!gw) warnings.push('Default gateway was not observed; MAC/IP/subnet still reported when available.')
  if (interfaces.length > 1) warnings.push(interfaces.length + ' non-internal IPv4 interface(s) observed; primary selected by gateway alias/subnet/non-virtual preference.')
  return {
    available: interfaces.length > 0,
    primary: primary ? {
      interface: primary.iface.interface,
      macAddress: primary.iface.macAddress,
      ipv4Address: primary.ip.address,
      netmask: primary.ip.netmask,
      prefixLength: primary.ip.prefixLength,
      cidr: primary.ip.cidr,
      subnetCidr: primary.ip.subnetCidr,
      networkAddress: primary.ip.networkAddress,
      broadcastAddress: primary.ip.broadcastAddress,
      gateway: gw,
    } : null,
    gateway: {
      address: gw,
      interfaceAlias: gatewayInfo && gatewayInfo.interfaceAlias ? gatewayInfo.interfaceAlias : null,
      interfaceIndex: gatewayInfo && Number.isInteger(gatewayInfo.interfaceIndex) ? gatewayInfo.interfaceIndex : null,
      source: gatewayInfo && gatewayInfo.source ? gatewayInfo.source : null,
      error: gatewayInfo && gatewayInfo.error ? gatewayInfo.error : null,
    },
    interfaces,
    warnings,
    observedAt,
    note: 'MAC address, IPv4 address, gateway and subnet are recorded in the local user profile for this machine. They are redacted from tool/CLI output unless explicitly included. Never send them to remote services or commit them to reports.',
  }
}

/** Read-only default-gateway probe (PowerShell on Windows; ip/route elsewhere). */
async function probeDefaultGateway(deps, timeoutMs) {
  if (deps.platform === 'win32') {
    const script = "Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1 NextHop,InterfaceAlias,InterfaceIndex | ConvertTo-Json -Compress"
    // On a cold boot the PowerShell host may need >1s to start and answer;
    // allow a longer first attempt and retry once if no route was observed.
    let result = null
    for (let attempt = 0; attempt < 2; attempt++) {
      const attemptTimeout = attempt === 0 ? Math.max(timeoutMs, 3000) : Math.max(timeoutMs, 3500)
      result = await runCommand(deps, 'powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], attemptTimeout)
      if (result.ok && result.stdout) {
        try {
          const parsed = JSON.parse(result.stdout)
          const nextHop = parsed && parsed.NextHop ? String(parsed.NextHop).trim() : null
          if (nextHop && nextHop !== '0.0.0.0') {
            return { address: nextHop, interfaceAlias: parsed.InterfaceAlias ? String(parsed.InterfaceAlias) : null, interfaceIndex: Number.isInteger(parsed.InterfaceIndex) ? parsed.InterfaceIndex : null, source: 'powershell Get-NetRoute' }
          }
        } catch { /* fall through to retry/error */ }
      }
      if (attempt === 0) await new Promise((resolveDelay) => setTimeout(resolveDelay, 600))
    }
    return { address: null, interfaceAlias: null, interfaceIndex: null, source: 'powershell Get-NetRoute', error: (result && result.stderr) || 'no default IPv4 route observed' }
  }
  if (deps.platform === 'darwin') {
    const result = await runCommand(deps, 'route', ['-n', 'get', 'default'], timeoutMs)
    const gw = result.stdout.match(/gateway:\s*(\S+)/)
    const iface = result.stdout.match(/interface:\s*(\S+)/)
    if (result.ok && gw) return { address: gw[1], interfaceAlias: iface ? iface[1] : null, interfaceIndex: null, source: 'route -n get default' }
    return { address: null, interfaceAlias: null, interfaceIndex: null, source: 'route -n get default', error: result.stderr || 'no default gateway observed' }
  }
  const result = await runCommand(deps, 'ip', ['route', 'show', 'default'], timeoutMs)
  const match = result.stdout.match(/default\s+via\s+(\S+)(?:\s+dev\s+(\S+))?/)
  if (result.ok && match) return { address: match[1], interfaceAlias: match[2] || null, interfaceIndex: null, source: 'ip route show default' }
  return { address: null, interfaceAlias: null, interfaceIndex: null, source: 'ip route show default', error: result.stderr || 'no default gateway observed' }
}

/** Probe the local network identity. Read-only OS queries; no remote network calls. */
export async function probeNetworkIdentity(deps, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const gateway = await probeDefaultGateway(deps, timeoutMs)
  let raw = {}
  try { raw = (deps.networkInterfaces || (() => os.networkInterfaces()))() || {} } catch { raw = {} }
  return summarizeNetwork(raw, gateway, new Date().toISOString())
}

function probeTcpReachable(host, port, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false
    let socket
    const finish = (value) => {
      if (settled) return
      settled = true
      try { if (socket) socket.destroy() } catch { /* ignore */ }
      resolve(value)
    }
    try {
      socket = net.connect({ host, port })
      socket.setTimeout(timeoutMs)
      socket.once('connect', () => finish(true))
      socket.once('timeout', () => finish(false))
      socket.once('error', () => finish(false))
    } catch { finish(false) }
  })
}

/** Probe GPU + workspace disk. NVIDIA only via nvidia-smi; absence is reported honestly. */
async function probeGpuAndDisk(deps, timeoutMs, workspaceDir) {
  let gpu = { detected: false, probe: 'nvidia-smi', devices: [], totalVramBytes: 0, totalVramMiB: 0, freeVramBytes: 0, freeVramMiB: 0, note: 'Only NVIDIA GPUs are probed via nvidia-smi; other vendors are not detected by this probe.' }
  // A just-started desktop host may still be warming up the NVIDIA driver.
  let result = await runCommand(deps, 'nvidia-smi', ['--query-gpu=name,memory.total,memory.free,utilization.gpu,driver_version', '--format=csv,noheader,nounits'], Math.max(timeoutMs, 3000))
  if (!(result.ok && result.stdout)) {
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 600))
    result = await runCommand(deps, 'nvidia-smi', ['--query-gpu=name,memory.total,memory.free,utilization.gpu,driver_version', '--format=csv,noheader,nounits'], Math.max(timeoutMs, 3500))
  }
  if (result.ok && result.stdout) {
    const devices = []
    for (const line of result.stdout.split(/\r?\n/)) {
      const parts = line.split(',').map((part) => part.trim())
      if (parts.length < 4 || !parts[0]) continue
      const totalMiB = Number(parts[1])
      const freeMiB = Number(parts[2])
      const utilization = Number(parts[3])
      if (!Number.isFinite(totalMiB) || !Number.isFinite(freeMiB)) continue
      devices.push({
        name: parts[0],
        totalMiB: Math.round(totalMiB),
        freeMiB: Math.round(freeMiB),
        usedMiB: Math.round(Math.max(0, totalMiB - freeMiB)),
        utilizationPct: Number.isFinite(utilization) ? utilization : null,
        driverVersion: parts[4] || null,
        totalBytes: toBytesFromMib(totalMiB),
        freeBytes: toBytesFromMib(freeMiB),
      })
    }
    if (devices.length > 0) {
      const totalVramBytes = devices.reduce((sum, device) => sum + Number(device.totalBytes || 0), 0)
      const freeVramBytes = devices.reduce((sum, device) => sum + Number(device.freeBytes || 0), 0)
      gpu = {
        detected: true, probe: 'nvidia-smi', devices,
        totalVramBytes, freeVramBytes,
        totalVramMiB: Math.round(totalVramBytes / (1024 * 1024)),
        freeVramMiB: Math.round(freeVramBytes / (1024 * 1024)),
        note: 'NVIDIA GPU(s) observed via nvidia-smi; free VRAM is a point-in-time snapshot and may be used by other workloads. Only NVIDIA is probed; other vendors are not detected.',
      }
    } else {
      gpu.error = 'nvidia-smi returned no parseable device rows'
    }
  } else {
    gpu.error = result.ok ? 'nvidia-smi returned no output' : result.stderr || 'nvidia-smi unavailable'
  }

  let disk = null
  try {
    if (typeof deps.statfsSync === 'function') {
      const stats = deps.statfsSync(workspaceDir)
      const bsize = Number(stats && stats.bsize)
      const blocks = Number(stats && stats.blocks)
      const bavail = Number(stats && stats.bavail)
      if ([bsize, blocks, bavail].every(Number.isFinite)) {
        disk = { workspaceFreeBytes: bsize * bavail, workspaceTotalBytes: bsize * blocks, workspaceFreeGb: gib(bsize * bavail), workspaceTotalGb: gib(bsize * blocks) }
      }
    }
  } catch { /* disk probe is optional */ }
  return { gpu, disk }
}

async function probeHardwareInternal(deps, timeoutMs, workspaceDir) {
  const cpus = deps.cpus() || []
  const totalBytes = Number(deps.totalmem())
  const freeBytes = Number(deps.freemem())
  const { gpu, disk } = await probeGpuAndDisk(deps, timeoutMs, workspaceDir)
  return {
    platform: deps.platform,
    arch: deps.arch,
    release: typeof os.release === 'function' ? os.release() : null,
    cpu: {
      model: cpus.length > 0 && cpus[0] && cpus[0].model ? String(cpus[0].model).trim() : null,
      logicalCores: cpus.length,
      note: 'Logical processor count from os.cpus(); physical core count is not probed.',
    },
    memory: {
      totalBytes: Number.isFinite(totalBytes) ? totalBytes : 0,
      freeBytes: Number.isFinite(freeBytes) ? freeBytes : 0,
      totalGb: gib(totalBytes),
      freeGb: gib(freeBytes),
    },
    gpu,
    disk,
  }
}

async function probeOllama(deps, timeoutMs, endpoint) {
  const binary = await findBinary('ollama', ollamaCandidatePaths(deps), deps, timeoutMs)
  const errors = []
  const map = new Map()
  const [versionResult, tagsResult, psResult] = await Promise.allSettled([
    fetchJson(deps, endpoint + '/api/version', timeoutMs),
    fetchJson(deps, endpoint + '/api/tags', timeoutMs),
    fetchJson(deps, endpoint + '/api/ps', timeoutMs),
  ])
  let version = null
  let reachable = false
  if (versionResult.status === 'fulfilled' && versionResult.value && typeof versionResult.value.version === 'string') {
    version = versionResult.value.version
    reachable = true
  } else {
    errors.push({ phase: 'version', message: versionResult.status === 'rejected' ? errorMessage(versionResult.reason) : 'no version returned' })
  }
  let models = []
  if (tagsResult.status === 'fulfilled' && tagsResult.value && Array.isArray(tagsResult.value.models)) {
    reachable = true
    models = tagsResult.value.models.map(normalizeModel).filter((model) => model.name)
  } else {
    errors.push({ phase: 'tags', message: tagsResult.status === 'rejected' ? errorMessage(tagsResult.reason) : 'no model list returned' })
  }
  let loadedModels = []
  if (psResult.status === 'fulfilled' && psResult.value && Array.isArray(psResult.value.models)) {
    loadedModels = psResult.value.models.map((raw) => ({
      name: String(raw && (raw.name || raw.model) || ''),
      sizeBytes: Number.isFinite(Number(raw && raw.size)) ? Number(raw.size) : 0,
      sizeVramBytes: Number.isFinite(Number(raw && raw.size_vram)) ? Number(raw.size_vram) : 0,
      expiresAt: raw && typeof raw.expires_at === 'string' ? raw.expires_at : null,
    })).filter((model) => model.name)
  } else {
    errors.push({ phase: 'ps', message: psResult.status === 'rejected' ? errorMessage(psResult.reason) : 'no running-model list returned' })
  }
  const readiness = evaluateOllamaReadiness({ installed: binary.present, reachable, version, models, errors })
  return {
    name: 'ollama', kind: 'local-inference-runtime',
    installed: binary.present,
    binary: { present: binary.present, path: binary.present ? binary.path : null, source: binary.source },
    reachable, endpoint, version,
    readiness, readinessMeaning: readinessMeaning(readiness),
    models, loadedModels, errors: errors.filter((entry) => entry.phase !== 'ps' || reachable === false),
    approvedCapabilities: OLLAMA_APPROVED_CAPABILITIES.slice(),
    capabilityScope: 'Workspace mail/calendar interpretation (AIOS-SPEC-009 §16); initial approved local.llm.* capabilities only',
    runtimeStandard: OLLAMA_RUNTIME_STANDARD,
    notes: [
      'No inference smoke test and no model load was performed by this gate.',
      'running_ready means API reachable and at least one installed model listed; policy/capability approval is a separate gate.',
    ],
  }
}

async function probeVersionCommand(deps, name, commands, timeoutMs) {
  for (const command of commands) {
    const result = await runCommand(deps, command.file, command.args, timeoutMs)
    if (result.ok) {
      const text = firstLine(result.stdout || result.stderr)
      return { name, present: true, version: text || 'present', status: 'present' }
    }
  }
  return { name, present: false, version: null, status: 'not_found' }
}

async function probeSystemsInternal(deps, timeoutMs, endpoint, pluginRoot = PLUGIN_ROOT) {
  const [ollama, python, git, docker] = await Promise.all([
    probeOllama(deps, timeoutMs, endpoint).catch((error) => ({
      name: 'ollama', kind: 'local-inference-runtime', installed: false, binary: { present: false, path: null, source: null },
      reachable: false, endpoint, version: null, readiness: 'not_installed', readinessMeaning: readinessMeaning('not_installed'),
      models: [], loadedModels: [], errors: [{ phase: 'probe', message: errorMessage(error) }],
      approvedCapabilities: OLLAMA_APPROVED_CAPABILITIES.slice(), capabilityScope: 'Workspace mail/calendar interpretation', runtimeStandard: OLLAMA_RUNTIME_STANDARD,
    })),
    probeVersionCommand(deps, 'python', deps.platform === 'win32'
      ? [{ file: 'python', args: ['--version'] }, { file: 'python3', args: ['--version'] }, { file: 'py', args: ['-3', '--version'] }]
      : [{ file: 'python3', args: ['--version'] }, { file: 'python', args: ['--version'] }], timeoutMs),
    probeVersionCommand(deps, 'git', [{ file: 'git', args: ['--version'] }], timeoutMs),
    probeVersionCommand(deps, 'docker', [{ file: 'docker', args: ['--version'] }], timeoutMs),
  ])
  const sidecarFiles = ['extensions/aios-companion/manifest.json', 'sidecar/bridge.mjs']
  let sidecarFilesPresent = true
  for (const relativePath of sidecarFiles) {
    try { if (!deps.existsSync(join(pluginRoot, relativePath))) sidecarFilesPresent = false } catch { sidecarFilesPresent = false }
  }
  const bridgePort = Number(deps.env.AIOS_COMPANION_PORT) > 0 ? Number(deps.env.AIOS_COMPANION_PORT) : SIDECAR_BRIDGE_PORT_DEFAULT
  const bridgeListening = sidecarFilesPresent ? await probeTcpReachable('127.0.0.1', bridgePort, Math.min(timeoutMs, 600)) : false
  const sidecar = {
    name: 'sidecar', kind: 'browser-controls', present: sidecarFilesPresent,
    filesPresent: sidecarFilesPresent,
    status: sidecarFilesPresent ? (bridgeListening ? 'available_running' : 'loadable_not_running') : 'not_found',
    bridge: { host: '127.0.0.1', port: bridgePort, listening: bridgeListening },
    note: 'AI OS Companion browser-controls sidecar (extension + bridge) is detected read-only. It is not auto-started or enabled by this resource gate; load/run it separately if browser controls are needed.',
  }
  const watchdog = {
    name: 'watchdog', kind: 'security-checks', present: true,
    status: 'available_not_run',
    note: 'Extensive read-only device security checks are available through the Watchdog app and the Host route /aios-watchdog/security (antivirus, firewall, encryption, screen lock, updates, remote-control apps, detections, sign-ins, services, listeners, UAC/RDP/accounts). They are not executed by this quick resource gate; run/enable Watchdog separately.',
  }
  return [
    ollama,
    { name: 'node', present: true, version: process.version, status: 'current-host-runtime', note: 'The plugin is running inside this Node runtime.' },
    { ...python, note: 'Python is optional; used only if present. Version command is read-only.' },
    { ...git, note: 'Git is optional; version command is read-only.' },
    { ...docker, note: 'Docker version is read-only; daemon reachability is not probed.' },
    watchdog,
    sidecar,
  ]
}

function findSystem(systems, name) {
  return (Array.isArray(systems) ? systems : []).find((entry) => entry && entry.name === name) || null
}

/**
 * Build the gate report from observed hardware/systems data (pure; tests use fixtures).
 */
export function buildResourceGate(input = {}) {
  const now = input.now instanceof Date ? input.now : new Date(input.now || Date.now())
  const hardware = input.hardware || {}
  const systems = Array.isArray(input.systems) ? input.systems : []
  const network = input.network && typeof input.network === 'object'
    ? input.network
    : { available: false, primary: null, gateway: null, interfaces: [], warnings: ['Network identity was not probed.'], observedAt: now.toISOString() }
  const durationMs = Number(input.durationMs || 0)
  const warnings = Array.isArray(input.warnings) ? input.warnings.slice() : []
  const errors = Array.isArray(input.errors) ? input.errors.slice() : []
  const probeErrors = []

  const ollama = findSystem(systems, 'ollama') || {
    name: 'ollama', installed: false, reachable: false, readiness: 'not_installed', readinessMeaning: readinessMeaning('not_installed'),
    binary: { present: false, path: null }, version: null, models: [], loadedModels: [], errors: [],
  }
  const rawModels = Array.isArray(ollama.models) ? ollama.models : []
  const models = rawModels.map((model) => ({ ...model, fit: assessModelFit(model, hardware) }))
  const ollamaSystem = {
    ...ollama,
    models: models.map((model) => ({ name: model.name, sizeBytes: model.sizeBytes, sizeGb: model.sizeGb, fitVerdict: model.fit.verdict })),
    approvedCapabilities: Array.isArray(ollama.approvedCapabilities) ? ollama.approvedCapabilities : OLLAMA_APPROVED_CAPABILITIES.slice(),
  }
  const outputSystems = [ollamaSystem, ...systems.filter((entry) => entry && entry.name !== 'ollama')]

  const cpuReadable = Number(hardware.cpu && hardware.cpu.logicalCores) > 0
  const memoryReadable = Number(hardware.memory && hardware.memory.totalBytes) > 0
  const gpuDetected = Boolean(hardware.gpu && hardware.gpu.detected === true)
  const coreReadable = cpuReadable && memoryReadable
  const localModelsReady = ollama.readiness === 'running_ready' && models.length > 0
  const fitPossible = models.filter((model) => ['gpu_resident_possible', 'gpu_contended_possible', 'cpu_ram_offload'].includes(model.fit.verdict))
  const fitGpuReady = models.filter((model) => model.fit.verdict === 'gpu_resident_possible')
  const localModelsReadyUsable = localModelsReady && fitPossible.length > 0

  const checks = [
    { id: 'hardware.cpu', status: cpuReadable ? 'pass' : 'fail', detail: cpuReadable ? `${hardware.cpu.logicalCores} logical processors${hardware.cpu.model ? ' — ' + hardware.cpu.model : ''}` : 'CPU count unavailable' },
    { id: 'hardware.memory', status: memoryReadable ? 'pass' : 'fail', detail: memoryReadable ? `${hardware.memory.totalGb} GiB total, ${hardware.memory.freeGb} GiB free` : 'Total memory unavailable' },
    { id: 'hardware.gpu', status: gpuDetected ? 'pass' : 'not_available', detail: gpuDetected ? `${hardware.gpu.devices.length} NVIDIA GPU(s), ${hardware.gpu.totalVramMiB} MiB total / ${hardware.gpu.freeVramMiB} MiB free` : (hardware.gpu && hardware.gpu.error) || 'No NVIDIA GPU detected; GPU acceleration unavailable/unknown' },
    { id: 'system.ollama', status: ollama.readiness === 'running_ready' ? 'pass' : (ollama.readiness === 'degraded' ? 'degraded' : 'blocked'), readiness: ollama.readiness, detail: `${ollama.readiness} — ${ollama.readinessMeaning || readinessMeaning(ollama.readiness)}` },
    { id: 'models.local', status: localModelsReadyUsable ? 'pass' : 'blocked', detail: localModelsReadyUsable ? `${models.length} installed model(s); ${fitPossible.length} fit-estimate(s) possible (${fitGpuReady.length} GPU-resident possible)` : (localModelsReady ? 'Models listed but none fit the detected memory' : 'No usable local models observed') },
  ]
  for (const name of ['node', 'python', 'git', 'docker', 'watchdog', 'sidecar']) {
    const system = findSystem(systems, name)
    if (!system) continue
    let status = system.present ? 'pass' : 'not_available'
    let detail = system.present ? (system.version || 'present') : 'not found (optional)'
    if (system.status === 'available_not_run') { status = 'not_run'; detail = system.note || 'available; not executed by this quick gate' }
    else if (system.status === 'available_running') { status = 'pass'; detail = 'loadable sidecar observed listening on ' + (system.bridge ? system.bridge.host + ':' + system.bridge.port : 'local port') }
    else if (system.status === 'loadable_not_running') { status = 'not_running'; detail = system.note || 'present/loadable but not running' }
    else if (system.status === 'not_found') { status = 'not_available'; detail = 'not found' }
    checks.push({ id: 'system.' + name, status, detail, optional: name !== 'node' })
  }

  const missing = []
  if (!cpuReadable || !memoryReadable) missing.push('core hardware information')
  if (ollama.readiness !== 'running_ready') missing.push('ollama:running_ready (observed ' + ollama.readiness + ')')
  if (localModelsReady && fitPossible.length === 0) missing.push('model that fits detected memory')
  const optionalAbsent = ['python', 'git', 'docker', 'sidecar'].filter((name) => {
    const system = findSystem(systems, name)
    return system && !system.present
  })

  const gateStatus = !coreReadable ? 'fail' : (errors.length > 0 ? 'degraded' : 'pass')
  const gate = {
    id: HOST_RESOURCE_GATE_ID,
    schema: RESOURCE_GATE_SCHEMA,
    status: gateStatus,
    coreHardwareReadable: coreReadable,
    observedAt: now.toISOString(),
    durationMs: Math.round(durationMs),
    meaning: 'pass means the host was readable and the probe completed; dependent features are controlled by featureGates below. Unknown/unready resources are blocked, never assumed.',
  }

  const featureGates = [
    {
      id: 'gpu.acceleration',
      status: gpuDetected ? 'available' : 'unavailable',
      available: gpuDetected,
      evidence: gpuDetected ? `${hardware.gpu.devices.map((device) => device.name).join(', ')} — ${hardware.gpu.freeVramMiB} MiB free VRAM` : 'No GPU detected by the NVIDIA probe',
      note: hardware.gpu && hardware.gpu.note ? hardware.gpu.note : null,
    },
    {
      id: 'local.models',
      status: localModelsReadyUsable ? 'available' : 'blocked',
      available: localModelsReadyUsable,
      readiness: ollama.readiness,
      modelCount: models.length,
      fitPossibleCount: fitPossible.length,
      gpuResidentPossibleCount: fitGpuReady.length,
      reason: localModelsReadyUsable
        ? `Ollama is running_ready with ${models.length} model(s); ${fitPossible.length} fit the detected memory by size estimate.`
        : (localModelsReady ? 'Ollama has models but none fits the detected memory by size estimate.' : `Local models unavailable: Ollama readiness is ${ollama.readiness}.`),
    },
    {
      id: 'local.worker',
      status: localModelsReadyUsable ? 'resource_ready' : 'blocked',
      resourceReady: localModelsReadyUsable,
      enabled: false,
      productDecision: 'D-BUDGET-16 — proposed, not approved/implemented',
      reason: localModelsReadyUsable
        ? 'Resource prerequisite met (Ollama running_ready and at least one model fits by size estimate), but the local worker feature is not enabled: owner decision D-BUDGET-16, capability registration, readiness disclosure and audited fallback are required before use.'
        : `Blocked: local model resource prerequisite is not met (${ollama.readiness}${localModelsReady ? '; no model fits memory' : ''}).`,
    },
    {
      id: 'local.firstSovereignClaim',
      status: 'blocked',
      enabled: false,
      reason: 'A local-first/sovereign claim requires Ollama as the default interpretation path and readiness/fallback disclosure (AIOS-OPS-001, AIOS-SPEC-009 §16–§17, AMD-2026-008); no such product claim or implementation is approved here.',
    },
  ]

  const next = []
  if (ollama.readiness === 'not_installed') next.push('Install Ollama or point the host at an approved local runtime; no automatic install is performed.')
  else if (ollama.readiness === 'installed_not_running') next.push('Start Ollama and confirm the local API is reachable before claiming local inference.')
  else if (ollama.readiness === 'running_no_models') next.push('Install/pull a model for Ollama; no automatic pull is performed.')
  else if (ollama.readiness === 'degraded') next.push('Inspect the Ollama API errors; do not treat local inference as available.')
  if (localModelsReady && fitPossible.length === 0) next.push('Choose a model that fits the host memory, or reduce quantization; no model was loaded or downloaded.')
  if (localModelsReadyUsable) next.push('Local model resources are ready. D-BUDGET-16 approval, capability registration, readiness/fallback disclosure and a measured pilot are still required before enabling a local worker.')
  const watchdog = findSystem(systems, 'watchdog')
  if (watchdog) next.push('Watchdog security checks are available separately and were not executed by this quick gate; run the Watchdog checks when device posture is needed.')
  const sidecar = findSystem(systems, 'sidecar')
  if (sidecar && sidecar.present && sidecar.bridge && sidecar.bridge.listening !== true) {
    next.push('Browser-controls sidecar is present/loadable but not listening on ' + sidecar.bridge.host + ':' + sidecar.bridge.port + '; load/run it separately if browser controls are needed.')
  }
  if (optionalAbsent.length > 0) next.push('Optional systems not found: ' + optionalAbsent.join(', ') + '. This does not block the host gate.')

  return {
    schema: RESOURCE_GATE_SCHEMA,
    ok: gateStatus !== 'fail',
    observedAt: now.toISOString(),
    durationMs: Math.round(durationMs),
    gate,
    checks,
    featureGates,
    missing,
    optionalAbsent,
    hardware,
    network,
    networkSummary: {
      available: Boolean(network.available),
      primaryInterface: network.primary ? network.primary.interface : null,
      macAddressRecorded: Boolean(network.primary && network.primary.macAddress),
      ipv4AddressRecorded: Boolean(network.primary && network.primary.ipv4Address),
      subnetRecorded: Boolean(network.primary && network.primary.subnetCidr),
      gatewayRecorded: Boolean(network.gateway && network.gateway.address),
      recordedInLocalProfile: true,
      note: 'Raw MAC/IP/gateway/subnet live in the local user profile for this machine; redacted from tool/CLI output by default.',
    },
    systems: outputSystems,
    models,
    localModels: {
      readiness: ollama.readiness,
      count: models.length,
      loadedCount: Array.isArray(ollama.loadedModels) ? ollama.loadedModels.length : 0,
      fitPossibleCount: fitPossible.length,
      gpuResidentPossibleCount: fitGpuReady.length,
      fitVerdicts: models.reduce((acc, model) => { acc[model.fit.verdict] = (acc[model.fit.verdict] || 0) + 1; return acc }, {}),
      note: 'Model fit is a size-only estimate (no KV-cache/context/runtime overhead, no model loaded); loadedModels comes from /api/ps.',
    },
    warnings, errors, probeErrors,
    privacy: {
      readOnly: true, noAutoInstall: true, noModelLoad: true, noPull: true, noConfigWrite: true,
      loopbackOnly: true, noSecretsRead: true, noPromptContent: true,
      networkIdentifiersLocalProfileOnly: true,
      note: 'Probes read hardware metadata, version commands, local network configuration and the loopback Ollama API only; no environment values, credentials, prompts or session content are returned. Network identifiers are persisted only in the local user profile.',
    },
    claimPolicy: 'Do not claim that a system, GPU or local model is available unless the corresponding featureGate is available/resource_ready in a fresh resource gate run. A resource-ready gate is not feature approval. Network identity is recorded in the local user profile; do not paste raw MAC/IP/gateway/subnet into reports, commits or remote services.',
    next,
  }
}

function collectProbeErrors(options) {
  return Array.isArray(options.errors) ? options.errors.slice() : []
}

/** Collect a fresh resource gate. Hardware and systems may be injected for deterministic tests. */
export async function collectResourceGate(options = {}) {
  const started = Date.now()
  const timeoutMs = Number.isFinite(Number(options.timeoutMs)) ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS
  const endpoint = normalizeBaseUrl(options.endpoint || OLLAMA_ENDPOINT_DEFAULT)
  const deps = createProbeDeps(options.deps || {})
  const workspaceDir = options.workspaceDir || process.cwd()
  const errors = collectProbeErrors(options)
  let hardware = options.hardware
  let systems = options.systems
  let network = options.network
  const networkPromise = network
    ? Promise.resolve(network)
    : probeNetworkIdentity(deps, timeoutMs).catch((error) => {
        errors.push({ phase: 'network', message: errorMessage(error) })
        return { available: false, primary: null, gateway: null, interfaces: [], warnings: ['Network identity probe failed: ' + errorMessage(error)], observedAt: new Date().toISOString() }
      })
  try {
    if (!hardware) hardware = await probeHardwareInternal(deps, timeoutMs, workspaceDir)
  } catch (error) {
    errors.push({ phase: 'hardware', message: errorMessage(error) })
    hardware = { platform: deps.platform, arch: deps.arch, release: null, cpu: { model: null, logicalCores: 0 }, memory: { totalBytes: 0, freeBytes: 0, totalGb: 0, freeGb: 0 }, gpu: { detected: false, probe: 'nvidia-smi', devices: [], totalVramBytes: 0, totalVramMiB: 0, freeVramBytes: 0, freeVramMiB: 0, error: 'hardware probe failed' }, disk: null }
  }
  try {
    if (!systems) systems = await probeSystemsInternal(deps, timeoutMs, endpoint, options.pluginRoot || PLUGIN_ROOT)
  } catch (error) {
    errors.push({ phase: 'systems', message: errorMessage(error) })
    systems = []
  }
  if (!network) network = await networkPromise
  const report = buildResourceGate({ hardware, systems, network, now: options.now || new Date(), durationMs: Date.now() - started, errors })
  return report
}

/** Format a compact human-readable summary. */
export function formatResourceGate(report) {
  if (!report || typeof report !== 'object') return 'Resource gate: no report'
  const lines = []
  const gate = report.gate || {}
  lines.push(`HOST RESOURCE GATE — ${String(gate.status || 'unknown').toUpperCase()} (${report.observedAt || 'unknown time'}, ${report.durationMs ?? '?'} ms)`)
  const hw = report.hardware || {}
  if (hw.cpu) lines.push(`CPU: ${hw.cpu.model || 'unknown'} — ${hw.cpu.logicalCores ?? '?'} logical processors`)
  if (hw.memory) lines.push(`RAM: ${hw.memory.totalGb ?? '?'} GiB total, ${hw.memory.freeGb ?? '?'} GiB free`)
  const gpu = hw.gpu || {}
  if (gpu.detected) {
    for (const device of gpu.devices || []) lines.push(`GPU: ${device.name} — ${device.totalMiB} MiB total, ${device.freeMiB} MiB free (${device.utilizationPct ?? '?'}% util)`)
  } else {
    lines.push(`GPU: not detected/available (${gpu.error || gpu.note || 'no NVIDIA GPU probe result'})`)
  }
  const net = report.network
  if (net) {
    const primary = net.primary
    if (primary) {
      const redacted = primary.macAddress === '[recorded in local user profile]'
      if (redacted) lines.push(`Network: interface ${primary.interface || '?'} — MAC/IP/gateway/subnet recorded in local user profile (redacted in this output)`)
      else lines.push(`Network: interface ${primary.interface || '?'} — MAC ${primary.macAddress || 'n/a'} | IP ${primary.ipv4Address || 'n/a'} | gateway ${primary.gateway || 'n/a'} | subnet ${primary.subnetCidr || 'n/a'}`)
    } else {
      lines.push('Network: no non-internal IPv4 interface observed')
    }
  }
  const systems = Array.isArray(report.systems) ? report.systems : []
  const ollama = systems.find((entry) => entry.name === 'ollama')
  if (ollama) {
    lines.push(`Ollama: ${ollama.readiness}${ollama.version ? ' — v' + ollama.version : ''}${ollama.reachable ? ' — ' + ollama.endpoint : ''}`)
    if (ollama.binary && ollama.binary.present) lines.push(`  binary: ${ollama.binary.path}`)
    lines.push(`  ${ollama.readinessMeaning || ''}`)
  }
  for (const name of ['node', 'python', 'git', 'docker', 'watchdog', 'sidecar']) {
    const system = systems.find((entry) => entry.name === name)
    if (!system) continue
    if (name === 'watchdog') lines.push(`watchdog: available (extensive security checks; not executed by this quick gate)`)
    else if (name === 'sidecar') lines.push(`sidecar: ${system.status}${system.bridge ? ' — 127.0.0.1:' + system.bridge.port + (system.bridge.listening ? ' (listening)' : ' (not listening)') : ''}`)
    else lines.push(`${name}: ${system.present ? (system.version || 'present') : 'not found'}`)
  }
  if (Array.isArray(report.models) && report.models.length > 0) {
    lines.push('Local models:')
    for (const model of report.models) {
      const fit = model.fit || {}
      lines.push(`  - ${model.name}: ${model.sizeGb ?? '?'} GB — ${fit.verdict || 'unknown'}${fit.note ? ' (' + fit.note + ')' : ''}`)
    }
  } else {
    lines.push('Local models: none observed')
  }
  if (Array.isArray(report.featureGates) && report.featureGates.length > 0) {
    lines.push('Feature gates:')
    for (const feature of report.featureGates) {
      lines.push(`  - ${feature.id}: ${feature.status}${feature.enabled === false && feature.resourceReady === true ? ' (not enabled; product decision pending)' : ''}`)
    }
  }
  if (Array.isArray(report.missing) && report.missing.length > 0) lines.push(`Missing / blocked: ${report.missing.join('; ')}`)
  if (Array.isArray(report.optionalAbsent) && report.optionalAbsent.length > 0) lines.push(`Optional systems not found: ${report.optionalAbsent.join(', ')}`)
  if (Array.isArray(report.next) && report.next.length > 0) {
    lines.push('Next:')
    for (const line of report.next) lines.push(`  - ${line}`)
  }
  return lines.join('\n')
}

/** Return a report safe for tool/CLI output: raw network identifiers are redacted unless explicitly requested. */
export function redactResourceReport(report, options = {}) {
  if (!report || typeof report !== 'object') return report
  const includeNetwork = options.includeNetwork === true
  const clone = JSON.parse(JSON.stringify(report))
  if (includeNetwork || !clone.network) return clone
  const n = clone.network
  const placeholder = '[recorded in local user profile]'
  clone.network = {
    ...n,
    redacted: true,
    primary: n.primary ? {
      ...n.primary,
      macAddress: n.primary.macAddress ? placeholder : null,
      ipv4Address: n.primary.ipv4Address ? placeholder : null,
      netmask: n.primary.netmask ? placeholder : null,
      cidr: n.primary.cidr ? placeholder : null,
      subnetCidr: n.primary.subnetCidr ? placeholder : null,
      networkAddress: n.primary.networkAddress ? placeholder : null,
      broadcastAddress: n.primary.broadcastAddress ? placeholder : null,
      gateway: n.primary.gateway ? placeholder : null,
    } : null,
    gateway: n.gateway ? {
      ...n.gateway,
      address: n.gateway.address ? placeholder : null,
      interfaceAlias: n.gateway.interfaceAlias || null,
    } : null,
    interfaces: (Array.isArray(n.interfaces) ? n.interfaces : []).map((iface) => ({
      interface: iface.interface,
      macAddress: iface.macAddress ? placeholder : null,
      virtual: Boolean(iface.virtual),
      ipv4: (Array.isArray(iface.ipv4) ? iface.ipv4 : []).map((ip) => ({
        address: placeholder,
        netmask: placeholder,
        cidr: placeholder,
        prefixLength: ip.prefixLength,
        subnetCidr: placeholder,
        networkAddress: placeholder,
        broadcastAddress: placeholder,
      })),
    })),
    note: 'Raw MAC address, IPv4 address, gateway and subnet are recorded in the local user profile for this machine and redacted from this output. Pass includeNetwork=true (owner/local display only) to see them.',
  }
  return clone
}

/**
 * Runtime for the plugin: refreshes on load, caches briefly, coalesces concurrent
 * refreshes, and returns the last report if a refresh fails.
 */
export function createResourceGateRuntime(options = {}) {
  const ttlMs = Number.isFinite(Number(options.ttlMs)) ? Number(options.ttlMs) : DEFAULT_TTL_MS
  const collect = typeof options.collect === 'function' ? options.collect : () => collectResourceGate(options.collectOptions || {})
  let cached = null
  let cachedAt = 0
  let inflight = null
  let lastError = null

  async function refresh() {
    if (inflight) return inflight
    inflight = (async () => {
      try {
        const report = await collect()
        cached = report
        cachedAt = Date.now()
        lastError = null
        return report
      } catch (error) {
        lastError = { message: errorMessage(error), at: new Date().toISOString() }
        if (cached && typeof cached === 'object') return { ...cached, stale: true, refreshError: lastError }
        return {
          schema: RESOURCE_GATE_SCHEMA, ok: false, observedAt: new Date().toISOString(),
          gate: { id: HOST_RESOURCE_GATE_ID, status: 'fail', meaning: 'Resource gate collection failed; nothing may be assumed available.' },
          error: lastError, checks: [], featureGates: [], missing: ['resource gate collection'], models: [], systems: [],
        }
      } finally {
        inflight = null
      }
    })()
    return inflight
  }

  async function get(opts = {}) {
    const wantRefresh = opts && opts.refresh === true
    if (wantRefresh || !cached || (Date.now() - cachedAt) > ttlMs) return await refresh()
    if (inflight) return await inflight
    return cached
  }

  return {
    ttlMs,
    refresh,
    get,
    peek: () => cached,
    error: () => lastError,
    cachedAt: () => cachedAt,
  }
}
