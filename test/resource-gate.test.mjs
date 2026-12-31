import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assessModelFit,
  buildResourceGate,
  collectResourceGate,
  computeIpv4Subnet,
  createResourceGateRuntime,
  evaluateOllamaReadiness,
  formatResourceGate,
  redactResourceReport,
  summarizeNetwork,
  RESOURCE_GATE_SCHEMA,
} from '../lib/resource-gate.js'
import { buildMachineProfile, PROFILE_DOCUMENT_VERSION, validateProfilesDocument } from '../lib/profiles.js'

const NOW = '2026-12-31T06:00:00.000Z'

function hardware(overrides = {}) {
  return {
    platform: 'win32', arch: 'x64', release: '10.0.0',
    cpu: { model: 'Test CPU', logicalCores: 28 },
    memory: { totalBytes: 32 * 1024 ** 3, freeBytes: 8 * 1024 ** 3, totalGb: 32, freeGb: 8 },
    gpu: {
      detected: true, probe: 'nvidia-smi',
      devices: [{ name: 'Test GPU', totalMiB: 8188, freeMiB: 4608, usedMiB: 3580, utilizationPct: 2, driverVersion: '1', totalBytes: 8188 * 1024 * 1024, freeBytes: 4608 * 1024 * 1024 }],
      totalVramBytes: 8188 * 1024 * 1024, freeVramBytes: 4608 * 1024 * 1024, totalVramMiB: 8188, freeVramMiB: 4608,
      note: 'NVIDIA observed', ...overrides.gpu,
    },
    disk: { workspaceFreeBytes: 100 * 1024 ** 3, workspaceTotalBytes: 200 * 1024 ** 3, workspaceFreeGb: 100, workspaceTotalGb: 200 },
    ...overrides,
  }
}

function ollamaSystem(readiness, models = []) {
  return {
    name: 'ollama', installed: readiness !== 'not_installed', reachable: ['running_no_models', 'running_ready', 'degraded'].includes(readiness),
    readiness, readinessMeaning: 'fixture', version: '0.40.24', endpoint: 'http://127.0.0.1:11434',
    binary: { present: readiness !== 'not_installed', path: readiness === 'not_installed' ? null : 'fixture/ollama.exe' },
    models, loadedModels: [], errors: readiness === 'degraded' ? [{ phase: 'tags', message: 'HTTP 500' }] : [],
    approvedCapabilities: ['local.llm.summarize', 'local.llm.classify', 'local.llm.extract_actions', 'local.llm.propose_reply'],
  }
}

function fixtureSystems(ollama = ollamaSystem('running_ready', [
  { name: 'qwen3.8:27b', sizeBytes: Math.round(16.52 * 1e9), sizeGb: 16.52, family: 'qwen35', parameterSize: '27.3B', quantization: 'Q4_K_M' },
  { name: 'qwen3:8b', sizeBytes: Math.round(4.87 * 1e9), sizeGb: 4.87, family: 'qwen3', parameterSize: '8.2B', quantization: 'Q4_K_M' },
  { name: 'llama3.2:latest', sizeBytes: Math.round(1.88 * 1e9), sizeGb: 1.88, family: 'llama', parameterSize: '3.2B', quantization: 'Q4_K_M' },
])) {
  return [
    ollama,
    { name: 'node', present: true, version: 'v24.6.0', status: 'current-host-runtime' },
    { name: 'python', present: true, version: 'Python 3.13.7', status: 'present' },
    { name: 'git', present: true, version: 'git version 2.50', status: 'present' },
    { name: 'docker', present: false, version: null, status: 'not_found' },
    { name: 'watchdog', present: true, kind: 'security-checks', status: 'available_not_run', note: 'security checks available separately' },
    { name: 'sidecar', present: true, kind: 'browser-controls', status: 'loadable_not_running', bridge: { host: '127.0.0.1', port: 47821, listening: false }, note: 'loadable' },
  ]
}

function fixtureNetwork() {
  return summarizeNetwork({
    'Wi-Fi': [{ address: '192.0.2.50', netmask: '255.255.255.0', family: 'IPv4', mac: 'aa-bb-cc-dd-ee-ff', internal: false, cidr: '192.0.2.50/24' }],
    'vEthernet (WSL)': [{ address: '198.51.100.1', netmask: '255.255.240.0', family: 'IPv4', mac: '00-15-5d-00-00-01', internal: false, cidr: '198.51.100.1/20' }],
    Loopback: [{ address: '127.0.0.1', netmask: '255.0.0.0', family: 'IPv4', mac: '00:00:00:00:00:00', internal: true, cidr: '127.0.0.1/8' }],
  }, { address: '192.0.2.1', interfaceAlias: 'Wi-Fi', interfaceIndex: 5, source: 'test' }, NOW)
}

test('Ollama readiness follows the AIOS-OPS-001 states', () => {
  assert.equal(evaluateOllamaReadiness({ installed: false, reachable: false, models: [] }), 'not_installed')
  assert.equal(evaluateOllamaReadiness({ installed: true, reachable: false, models: [] }), 'installed_not_running')
  assert.equal(evaluateOllamaReadiness({ installed: true, reachable: true, models: [] }), 'running_no_models')
  assert.equal(evaluateOllamaReadiness({ installed: true, reachable: true, models: [{ name: 'm' }] }), 'running_ready')
  assert.equal(evaluateOllamaReadiness({ installed: true, reachable: true, models: [{ name: 'm' }], errors: [{ phase: 'tags', message: 'bad' }] }), 'degraded')
  assert.equal(evaluateOllamaReadiness({ installed: true, reachable: true, models: [{ name: 'm' }], errors: [{ phase: 'version', message: 'bad' }] }), 'degraded')
})

test('IPv4 subnet and network identity selection', () => {
  const subnet = computeIpv4Subnet('192.168.1.50', '255.255.255.0')
  assert.deepEqual(subnet, { prefixLength: 24, networkAddress: '192.168.1.0', broadcastAddress: '192.168.1.255', subnetCidr: '192.168.1.0/24' })
  const net = fixtureNetwork()
  assert.equal(net.available, true)
  assert.equal(net.primary.interface, 'Wi-Fi')
  assert.equal(net.primary.macAddress, 'AA:BB:CC:DD:EE:FF')
  assert.equal(net.primary.ipv4Address, '192.0.2.50')
  assert.equal(net.primary.subnetCidr, '192.0.2.0/24')
  assert.equal(net.gateway.address, '192.0.2.1')
  assert.equal(net.interfaces.length, 2)
  assert.ok(!net.interfaces.some((entry) => entry.interface === 'Loopback'))
  assert.match(net.note, /local user profile/i)
})

test('network selection falls back to gateway subnet then non-virtual interface', () => {
  const raw = {
    Ethernet: [{ address: '10.0.0.25', netmask: '255.255.255.0', family: 'IPv4', mac: '00:11:22:33:44:55', internal: false }],
    'vEthernet (WSL)': [{ address: '172.20.0.1', netmask: '255.255.240.0', family: 'IPv4', mac: '00:15:5d:00:00:01', internal: false }],
  }
  const bySubnet = summarizeNetwork(raw, { address: '10.0.0.1', interfaceAlias: null, source: 'test' }, NOW)
  assert.equal(bySubnet.primary.interface, 'Ethernet')
  assert.equal(bySubnet.primary.subnetCidr, '10.0.0.0/24')
  const noGateway = summarizeNetwork(raw, { address: null, source: 'test', error: 'no route' }, NOW)
  assert.equal(noGateway.primary.interface, 'Ethernet')
  assert.ok(noGateway.warnings.some((line) => /gateway was not observed/.test(line)))
  const noInterfaces = summarizeNetwork({ Loopback: [{ address: '127.0.0.1', netmask: '255.0.0.0', family: 'IPv4', mac: '00:00:00:00:00:00', internal: true }] }, null, NOW)
  assert.equal(noInterfaces.available, false)
  assert.equal(noInterfaces.primary, null)
})

test('model fit estimates GPU-resident, contended, CPU/RAM offload and insufficient cases', () => {
  const hw = hardware()
  assert.equal(assessModelFit({ sizeBytes: 1.88e9 }, hw).verdict, 'gpu_resident_possible')
  assert.equal(assessModelFit({ sizeBytes: 4.87e9 }, hw).verdict, 'gpu_contended_possible')
  assert.equal(assessModelFit({ sizeBytes: 16.52e9 }, hw).verdict, 'cpu_ram_offload')
  assert.equal(assessModelFit({ sizeBytes: 40e9 }, hw).verdict, 'insufficient_memory')
  const noGpu = hardware({ gpu: { detected: false, devices: [], totalVramBytes: 0, freeVramBytes: 0 } })
  assert.equal(assessModelFit({ sizeBytes: 4.87e9 }, noGpu).verdict, 'cpu_ram_offload')
  assert.equal(assessModelFit({ sizeBytes: 0 }, hw).verdict, 'unknown')
})

test('resource gate reports ready local models and keeps the local worker disabled pending product decision', () => {
  const report = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: NOW, durationMs: 42 })
  assert.equal(report.schema, RESOURCE_GATE_SCHEMA)
  assert.equal(report.gate.id, 'HOST-RESOURCE-GATE')
  assert.equal(report.gate.status, 'pass')
  assert.equal(report.localModels.readiness, 'running_ready')
  assert.equal(report.localModels.count, 3)
  assert.equal(report.localModels.gpuResidentPossibleCount, 1)
  assert.equal(report.localModels.fitPossibleCount, 3)
  const gpu = report.featureGates.find((entry) => entry.id === 'gpu.acceleration')
  assert.equal(gpu.status, 'available')
  const models = report.featureGates.find((entry) => entry.id === 'local.models')
  assert.equal(models.status, 'available')
  const worker = report.featureGates.find((entry) => entry.id === 'local.worker')
  assert.equal(worker.resourceReady, true)
  assert.equal(worker.status, 'resource_ready')
  assert.equal(worker.enabled, false)
  assert.match(worker.reason, /D-BUDGET-16/)
  assert.equal(report.featureGates.find((entry) => entry.id === 'local.firstSovereignClaim').status, 'blocked')
  assert.equal(report.networkSummary.macAddressRecorded, true)
  assert.equal(report.networkSummary.gatewayRecorded, true)
  assert.equal(report.networkSummary.subnetRecorded, true)
  assert.ok(report.optionalAbsent.includes('docker'))
  assert.ok(report.checks.some((entry) => entry.id === 'system.watchdog' && entry.status === 'not_run'))
  assert.ok(report.checks.some((entry) => entry.id === 'system.sidecar' && entry.status === 'not_running'))
  assert.ok(report.next.some((line) => /Watchdog security checks/.test(line)))
  assert.ok(report.next.some((line) => /Browser-controls sidecar/.test(line)))
  assert.equal(report.privacy.readOnly, true)
  assert.equal(report.privacy.noModelLoad, true)
  assert.equal(report.privacy.networkIdentifiersLocalProfileOnly, true)
  assert.match(report.claimPolicy, /Network identity is recorded in the local user profile/)
})

test('missing or unready Ollama blocks dependent features but the host gate remains observable', () => {
  for (const [readiness, models, expected] of [
    ['not_installed', [], 'blocked'],
    ['installed_not_running', [], 'blocked'],
    ['running_no_models', [], 'blocked'],
    ['degraded', [{ name: 'x', sizeBytes: 1e9 }], 'blocked'],
  ]) {
    const report = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(ollamaSystem(readiness, models)), network: fixtureNetwork(), now: NOW })
    assert.equal(report.gate.status, 'pass')
    assert.equal(report.localModels.readiness, readiness)
    assert.equal(report.featureGates.find((entry) => entry.id === 'local.models').status, expected, readiness)
    assert.equal(report.featureGates.find((entry) => entry.id === 'local.worker').resourceReady, false, readiness)
    assert.ok(report.missing.some((line) => line.startsWith('ollama:running_ready')), readiness)
  }
})

test('GPU absence is reported honestly without blocking RAM-capable local models', () => {
  const hw = hardware({ gpu: { detected: false, probe: 'nvidia-smi', devices: [], totalVramBytes: 0, totalVramMiB: 0, freeVramBytes: 0, freeVramMiB: 0, error: 'nvidia-smi unavailable' } })
  const report = buildResourceGate({ hardware: hw, systems: fixtureSystems(ollamaSystem('running_ready', [{ name: 'qwen3:8b', sizeBytes: 4.87e9 }])), network: fixtureNetwork(), now: NOW })
  assert.equal(report.featureGates.find((entry) => entry.id === 'gpu.acceleration').status, 'unavailable')
  assert.equal(report.featureGates.find((entry) => entry.id === 'local.models').status, 'available')
  assert.equal(report.models[0].fit.verdict, 'cpu_ram_offload')
  assert.ok(report.warnings.length === 0)
})

test('redaction removes MAC, IP, gateway and subnet by default; includeNetwork restores them', () => {
  const report = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: NOW })
  const redacted = redactResourceReport(report)
  const text = JSON.stringify(redacted)
  for (const raw of ['AA:BB:CC:DD:EE:FF', '192.0.2.50', '192.0.2.1', '192.0.2.0/24']) assert.ok(!text.includes(raw), 'raw network value leaked: ' + raw)
  assert.match(text, /recorded in local user profile/)
  assert.equal(redacted.networkSummary.macAddressRecorded, true)
  assert.equal(redacted.network.primary.interface, 'Wi-Fi')
  const full = redactResourceReport(report, { includeNetwork: true })
  assert.ok(JSON.stringify(full).includes('AA:BB:CC:DD:EE:FF'))
  assert.ok(JSON.stringify(full).includes('192.0.2.50'))
  // The in-memory report itself retains full values for profile recording.
  assert.equal(report.network.primary.macAddress, 'AA:BB:CC:DD:EE:FF')
})

test('formatResourceGate summaries redacted and full reports', () => {
  const report = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: NOW })
  const redactedText = formatResourceGate(redactResourceReport(report))
  assert.match(redactedText, /HOST RESOURCE GATE — PASS/)
  assert.match(redactedText, /Ollama: running_ready — v0\.40\.24/)
  assert.match(redactedText, /recorded in local user profile \(redacted in this output\)/)
  assert.ok(!redactedText.includes('AA:BB:CC:DD:EE:FF'))
  const fullText = formatResourceGate(report)
  assert.match(fullText, /MAC AA:BB:CC:DD:EE:FF \| IP 192\.0\.2\.50 \| gateway 192\.0\.2\.1 \| subnet 192\.0\.2\.0\/24/)
  assert.match(fullText, /watchdog: available/)
  assert.match(fullText, /sidecar: loadable_not_running/)
})

test('runtime refreshes on first get, caches, coalesces and returns a failed report on error', async () => {
  let calls = 0
  const fixture = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: NOW })
  const runtime = createResourceGateRuntime({ ttlMs: 60_000, collect: async () => { calls++; return fixture } })
  const [a, b] = await Promise.all([runtime.get(), runtime.refresh()])
  assert.equal(calls, 1)
  assert.equal(a.observedAt, fixture.observedAt)
  assert.equal(b.observedAt, fixture.observedAt)
  assert.equal(runtime.peek().gate.status, 'pass')
  await runtime.get()
  assert.equal(calls, 1)
  await runtime.get({ refresh: true })
  assert.equal(calls, 2)

  let failCalls = 0
  const failing = createResourceGateRuntime({ ttlMs: 60_000, collect: async () => { failCalls++; if (failCalls === 1) return fixture; throw new Error('probe boom') } })
  assert.equal((await failing.get()).gate.status, 'pass')
  const stale = await failing.get({ refresh: true })
  assert.equal(stale.stale, true)
  assert.match(stale.refreshError.message, /probe boom/)
  assert.ok(failing.error())
  const failedOnly = createResourceGateRuntime({ collect: async () => { throw new Error('probe boom') } })
  const failed = await failedOnly.get()
  assert.equal(failed.ok, false)
  assert.equal(failed.gate.status, 'fail')
  assert.match(failed.error.message, /probe boom/)
})

test('collectResourceGate accepts injected probes and carries network/checks without host calls', async () => {
  const report = await collectResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: new Date(NOW) })
  assert.equal(report.gate.status, 'pass')
  assert.equal(report.network.primary.macAddress, 'AA:BB:CC:DD:EE:FF')
  assert.equal(report.schema, 'aios.resource-gate/2')
  assert.ok(Array.isArray(report.models))
})

test('machine profile records the full report and network identity in the local profile document', () => {
  const report = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: NOW })
  const machine = buildMachineProfile(null, report)
  assert.match(machine.machineId, /^mach_[a-z0-9]{8,64}$/)
  assert.equal(machine.firstRecordedAt, NOW)
  assert.equal(machine.lastRecordedAt, NOW)
  assert.equal(machine.resourceReport.network.primary.macAddress, 'AA:BB:CC:DD:EE:FF')
  assert.equal(machine.resourceReport.network.primary.ipv4Address, '192.0.2.50')
  assert.equal(machine.resourceReport.network.gateway.address, '192.0.2.1')
  assert.equal(machine.resourceReport.network.primary.subnetCidr, '192.0.2.0/24')

  const doc = validateProfilesDocument({ version: PROFILE_DOCUMENT_VERSION, revision: 5, activeAccountId: null, accounts: [], machine })
  assert.equal(doc.machine.machineId, machine.machineId)
  assert.equal(doc.machine.resourceReport.network.primary.macAddress, 'AA:BB:CC:DD:EE:FF')
  // Existing profile documents without a machine record still validate.
  const legacy = validateProfilesDocument({ version: PROFILE_DOCUMENT_VERSION, revision: 4, activeAccountId: null, accounts: [] })
  assert.equal(legacy.machine, null)

  const later = buildResourceGate({ hardware: hardware(), systems: fixtureSystems(), network: fixtureNetwork(), now: '2026-12-31T07:00:00.000Z' })
  const updated = buildMachineProfile(doc.machine, later)
  assert.equal(updated.machineId, machine.machineId)
  assert.equal(updated.firstRecordedAt, NOW)
  assert.equal(updated.lastRecordedAt, '2026-12-31T07:00:00.000Z')

  assert.throws(() => validateProfilesDocument({ version: PROFILE_DOCUMENT_VERSION, revision: 6, accounts: [], machine: { ...machine, machineId: 'bad' } }), /invalid machine id/)
  assert.throws(() => validateProfilesDocument({ version: PROFILE_DOCUMENT_VERSION, revision: 6, accounts: [], machine: { ...machine, resourceReport: { schema: 'wrong', gate: {} } } }), /resourceReport schema/)
})
