/**
 * Host half of the AI OS Desktop (Native) bundle.
 *
 * The desktop is a Client plugin composed into the existing DSH Web profile.
 * Its only Host addition is one read-only device-security endpoint for the
 * Watchdog app: GET /aios-watchdog/security.
 *
 * The endpoint runs bounded, read-only Windows checks through Windows
 * PowerShell (no elevation, no settings changes, no settings writes, no file
 * contents, no credentials). It exposes aggregate status only; it never
 * returns passwords, secrets, event-log messages, process command lines or
 * user names. There is no background watcher and no automatic remediation.
 */
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { WATCHDOG_MCP_SERVER_NAME, WATCHDOG_MCP_TOOL_NAMES, startWatchdogMcpServer } from './lib/watchdog-mcp.js'
import {
  POLICY_DOMAIN_NAME,
  WATCHDOG_DEFAULT_AGENT,
  applyPolicyRuleChange,
  evaluateToolAccess,
  initialPolicyDocument,
  mcpServerOfTool,
  policyAgentKeyIsValid,
  policyPatternIsValid,
  validatePolicyDocument,
} from './lib/watchdog-policy.js'
import {
  PROFILE_DOCUMENT_VERSION,
  PROFILE_FREE_MAX_DESKTOPS,
  PROFILE_FREE_REQUEST_LIMIT,
  PROFILE_OTP_MAX_ATTEMPTS,
  PROFILE_OTP_TTL_SECONDS,
  PROFILE_PAID_MAX_DESKTOPS,
  PROFILE_ROLES,
  buildMachineProfile,
  generateGroupId,
  generateProfileApiKey,
  generateProfileId,
  generateSetupToken,
  initialProfilesDocument,
  normalizeUsPhone,
  publicProfileAccount,
  publicProfileGroup,
  validateProfileContact,
  validateProfilesDocument,
} from './lib/profiles.js'
import { createResourceGateRuntime, redactResourceReport } from './lib/resource-gate.js'
import {
  REVIEW_ARTIFACTS_DOMAIN_NAME,
  REVIEW_ARTIFACT_DECISION_ACTIONS,
  REVIEW_ARTIFACT_KINDS,
  REVIEW_ARTIFACT_VERDICTS,
  createReviewArtifactStore,
  handleReviewArtifactAction,
} from './lib/review-artifacts.js'
import { IDENTITY_MCP_SERVER_NAME, createIdentityMcpVerifier, createIdentityTools, startIdentityMcpServer } from './lib/identity-mcp.js'
import { applyDecision, renderMarkdown, validateArtifact, SCHEMA as UPDATE_ARTIFACT_SCHEMA } from './scripts/update-artifact.mjs'
import {
  CONTAINER_DIAGNOSTIC_TOOLS,
  CONTAINER_MODES,
  CONTAINER_STATUSES,
  CONTAINERS_DOMAIN_NAME,
  CONTAINERS_ROUTE,
  applyContainerChange,
  canAccessContainer,
  canManageContainer,
  containerByKey,
  containerForSession,
  describeContainerAccess,
  evaluateContainerToolAccess,
  generateContainerId,
  initialContainersDocument,
  migrateLegacyContainerPins,
  resolveContainerRef,
  upsertLegacyContainerPin,
  validateContainersDocument,
} from './lib/containers.js'
import { evaluateGithubPinGate, verifyGithubPins } from './lib/github-pins.js'

const execFileAsync = promisify(execFile)
const ROUTE_PREFIXES = ['/aios-watchdog', '/aios-browser', '/aios-chat', '/api/aios-chat', '/api/aios-containers', '/aios-video-reviewer', '/api/aios-review-artifacts']
const SECURITY_ROUTE = '/aios-watchdog/security'
const VAULT_ROUTE = '/aios-watchdog/credentials'
const CONNECTIONS_ROUTE = '/api/aios-watchdog/connections'
const PERMISSIONS_ROUTE = '/api/aios-watchdog/permissions'
const CONTAINER_ROUTE = '/api/aios-chat/container'
const DECISIONS_ROUTE = '/api/aios-chat/decisions'
const CONTAINER_DOMAIN_NAME = 'aios_chat_container'
const PROFILE_ROUTE = '/api/aios-profile'
const PROFILE_DOMAIN_NAME = 'aios_profiles'
const BROWSER_CAPTURE_ROUTE = '/aios-browser/capture'
const VIDEO_REVIEWER_ROUTE = '/api/aios-video-reviewer'
const VIDEO_REVIEWER_MEDIA_ROUTE = '/aios-video-reviewer/media'
const VIDEO_REVIEWER_DIR = join(dirname(fileURLToPath(import.meta.url)), 'artifacts', 'video-reviewer')
const VIDEO_REVIEWS_DOMAIN_NAME = 'aios_video_reviews'
const REVIEW_ARTIFACTS_ROUTE = '/api/aios-review-artifacts'
// User profile workspaces belong in the repository's git-ignored DSH worktree
// pool (`.agents/worktrees`), never under the DSH profile home or `~/.dsh`.
// The pool is self-ignoring (DSH writes `.gitignore` = "*" when it creates it)
// and the repository `.gitignore` also excludes `.agents/worktrees/`.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url))
const PROFILE_WORKSPACE_DIRNAME = '.agents/worktrees'
const DECISIONS_DIR = join(REPO_ROOT, 'docs', 'updates')

function defaultProfileWorkspaceRoot() {
  return join(REPO_ROOT, '.agents', 'worktrees')
}
const VAULT_REFS = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
  'GITHUB_PUBLISH_TOKEN',
  'GITHUB_PAT',
  'HOST_TOKEN',
  'FINDINGS_TOKEN',
]
const PROBE_TIMEOUT_MS = 25000

const POWERSHELL_PROBE = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$out = [ordered]@{}

try {
  $os = Get-CimInstance Win32_OperatingSystem -ErrorAction Stop | Select-Object -First 1
  $out.os = [ordered]@{ caption = [string]$os.Caption; version = [string]$os.Version }
} catch { $out.osError = $_.Exception.Message }

$out.avProducts = @()
try {
  foreach ($p in @(Get-CimInstance -Namespace 'root/SecurityCenter2' -ClassName AntiVirusProduct -ErrorAction Stop)) {
    $out.avProducts += [ordered]@{ name = [string]$p.displayName; state = [int]$p.productState }
  }
} catch { $out.avProductsError = $_.Exception.Message }

$out.defender = $null
try {
  $mp = Get-MpComputerStatus -ErrorAction Stop | Select-Object -First 1
  $sigAge = $null; if ($null -ne $mp.AntivirusSignatureAge) { $sigAge = [int64]$mp.AntivirusSignatureAge }
  $quickAge = $null; if ($null -ne $mp.QuickScanAge) { $quickAge = [int64]$mp.QuickScanAge }
  $fullAge = $null; if ($null -ne $mp.FullScanAge) { $fullAge = [int64]$mp.FullScanAge }
  $tamper = $null; if ($null -ne $mp.IsTamperProtected) { $tamper = [bool]$mp.IsTamperProtected }
  $out.defender = [ordered]@{
    amServiceEnabled = ($mp.AMServiceEnabled -eq $true)
    antivirusEnabled = ($mp.AntivirusEnabled -eq $true)
    realTimeProtectionEnabled = ($mp.RealTimeProtectionEnabled -eq $true)
    signatureAge = $sigAge
    quickScanAge = $quickAge
    fullScanAge = $fullAge
    tamperProtected = $tamper
  }
} catch { $out.defenderError = $_.Exception.Message }

$out.firewall = @()
try {
  foreach ($p in @(Get-NetFirewallProfile -ErrorAction Stop)) {
    $out.firewall += [ordered]@{ name = [string]$p.Name; enabled = [bool]$p.Enabled }
  }
} catch { $out.firewallError = $_.Exception.Message }

$out.encryption = $null
try {
  $bl = Get-BitLockerVolume -MountPoint ($env:SystemDrive + ':') -ErrorAction Stop | Select-Object -First 1
  $out.encryption = [ordered]@{
    volumeStatus = [string]$bl.VolumeStatus
    protectionStatus = [string]$bl.ProtectionStatus
    encryptionPercentage = [int]$bl.EncryptionPercentage
  }
} catch { $out.encryptionError = $_.Exception.Message }

try {
  $d = Get-ItemProperty 'HKCU:\Control Panel\Desktop' -ErrorAction SilentlyContinue
  $out.screenSaver = [ordered]@{
    active = [string]$d.ScreenSaveActive
    secure = [string]$d.ScreenSaverIsSecure
    timeout = [string]$d.ScreenSaveTimeOut
  }
} catch { $out.screenSaverError = $_.Exception.Message }

try {
  $delayLock = $null
  $desk = Get-ItemProperty 'HKCU:\Control Panel\Desktop' -ErrorAction SilentlyContinue
  if ($null -ne $desk.DelayLockInterval) { $delayLock = [int64]$desk.DelayLockInterval }
  $consoleAc = $null; $consoleDc = $null
  $consoleText = (& powercfg.exe /qh SCHEME_CURRENT SUB_NONE CONSOLELOCK 2>$null | Out-String)
  $acMatch = [regex]::Match($consoleText, 'Current AC Power Setting Index:\s*0x([0-9A-Fa-f]+)')
  $dcMatch = [regex]::Match($consoleText, 'Current DC Power Setting Index:\s*0x([0-9A-Fa-f]+)')
  if ($acMatch.Success) { $consoleAc = [int64][Convert]::ToInt64($acMatch.Groups[1].Value, 16) }
  if ($dcMatch.Success) { $consoleDc = [int64][Convert]::ToInt64($dcMatch.Groups[1].Value, 16) }
  $out.signInPolicy = [ordered]@{
    delayLockInterval = $delayLock
    consoleLockAc = $consoleAc
    consoleLockDc = $consoleDc
  }
} catch { $out.signInPolicyError = $_.Exception.Message }

try {
  $ps = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System' -ErrorAction SilentlyContinue
  $inactivity = $null; if ($null -ne $ps.InactivityTimeoutSecs) { $inactivity = [int]$ps.InactivityTimeoutSecs }
  $lua = $null; if ($null -ne $ps.EnableLUA) { $lua = [int]$ps.EnableLUA }
  $out.systemPolicy = [ordered]@{ inactivityTimeoutSecs = $inactivity; enableLua = $lua }
} catch { $out.systemPolicyError = $_.Exception.Message }

try {
  $ts = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server' -ErrorAction SilentlyContinue
  $deny = $null; if ($null -ne $ts.fDenyTSConnections) { $deny = [int]$ts.fDenyTSConnections }
  $out.rdpDeny = $deny
} catch { $out.rdpError = $_.Exception.Message }

$out.localAccounts = $null
try {
  $users = @(Get-LocalUser -ErrorAction Stop)
  $enabledCount = 0; $guestEnabled = $false; $adminEnabled = $false
  foreach ($u in $users) {
    if ($u.Enabled -ne $true) { continue }
    $enabledCount++
    $sid = ''
    if ($null -ne $u.SID) { $sid = [string]$u.SID.Value }
    if ($sid.EndsWith('-501')) { $guestEnabled = $true }
    if ($sid.EndsWith('-500')) { $adminEnabled = $true }
  }
  $out.localAccounts = [ordered]@{
    available = $true
    enabledCount = $enabledCount
    guestEnabled = $guestEnabled
    adminEnabled = $adminEnabled
  }
} catch {
  $out.localAccounts = [ordered]@{ available = $false; error = $_.Exception.Message }
}

$out.remoteTools = @()
try {
  $pattern = 'anydesk|teamviewer|rustdesk|screenconnect|connectwise|aeroadmin|logmein|gotomypc|supremo|remoteutilities|rutserv|vnc|tvnserver|dwagent|splashtop|parsec|remoting_host|ammyy|radmin|remotepc|zohoassist|atera|naverisk|kaseya|itarian|pulseway'
  $out.remoteTools = @(Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessName -match $pattern } |
    Select-Object -ExpandProperty ProcessName -Unique |
    Sort-Object)
} catch { $out.remoteToolsError = $_.Exception.Message }

try {
  $out.listenerCount = @(Get-NetTCPConnection -State Listen -ErrorAction Stop | Select-Object -ExpandProperty LocalPort -Unique).Count
} catch { $out.listenerCountError = $_.Exception.Message }

$out.latestUpdate = $null
try {
  $hf = Get-HotFix -ErrorAction Stop | Sort-Object InstalledOn -Descending | Select-Object -First 1
  if ($null -ne $hf) {
    $installed = $null
    if ($null -ne $hf.InstalledOn) { $installed = ([datetime]$hf.InstalledOn).ToString('o') }
    $out.latestUpdate = [ordered]@{ id = [string]$hf.HotFixID; installedOn = $installed }
  }
} catch { $out.latestUpdateError = $_.Exception.Message }

$out.systemIntegrity = $null
try {
  $winDir = [string]$env:SystemRoot
  $expected = [System.IO.Path]::Combine($winDir, 'System32')
  $names = '^(svchost|lsass|csrss|winlogon|services|smss|wininit|spoolsv|taskhostw)$'
  $checked = 0; $suspicious = @()
  foreach ($proc in @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match $names })) {
    $path = $null
    try { $path = [string]$proc.Path } catch { $path = $null }
    if ([string]::IsNullOrWhiteSpace($path)) { continue }
    $checked++
    if (-not $path.StartsWith($expected, [System.StringComparison]::OrdinalIgnoreCase)) {
      $suspicious += $proc.ProcessName
    }
  }
  $out.systemIntegrity = [ordered]@{ checked = $checked; suspicious = @($suspicious | Select-Object -Unique) }
} catch { $out.systemIntegrityError = $_.Exception.Message }

function Read-WatchdogEvents([string]$name, [string]$logName, [int[]]$ids, [datetime]$start, [int]$max) {
  try {
    $null = Get-WinEvent -LogName $logName -MaxEvents 1 -ErrorAction Stop
  } catch {
    $out[$name] = [ordered]@{ available = $false; error = $_.Exception.Message }
    return
  }
  try {
    $filter = @{ LogName = $logName; StartTime = $start; Id = $ids }
    $events = @(Get-WinEvent -FilterHashtable $filter -MaxEvents $max -ErrorAction Stop)
    $out[$name] = [ordered]@{ available = $true; count = $events.Count; truncated = ($events.Count -ge $max) }
  } catch {
    if ($_.Exception.Message -match 'No events were found') {
      $out[$name] = [ordered]@{ available = $true; count = 0; truncated = $false }
    } else {
      $out[$name] = [ordered]@{ available = $false; error = $_.Exception.Message }
    }
  }
}

Read-WatchdogEvents 'failedSignIns' 'Security' @(4625) (Get-Date).AddHours(-24) 200
Read-WatchdogEvents 'defenderDetections' 'Microsoft-Windows-Windows Defender/Operational' @(1116, 1117) (Get-Date).AddDays(-7) 100
Read-WatchdogEvents 'newServices' 'System' @(7045) (Get-Date).AddDays(-7) 100

$out | ConvertTo-Json -Depth 8 -Compress
`

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function clearOwnRoutes(webServer) {
  let cleared = 0
  for (const prefix of ROUTE_PREFIXES) {
    for (const table of [webServer.exact, webServer.prefixes]) {
      if (!table || typeof table.keys !== 'function') continue
      for (const key of Array.from(table.keys())) {
        if (key === prefix || String(key).startsWith(prefix + '/')) {
          table.delete(key)
          cleared += 1
        }
      }
    }
  }
  if (cleared > 0) console.warn('[aios-desktop-native] cleared ' + cleared + ' stale Watchdog route(s)')
}

function decisionArtifactSummary(file, artifact) {
  const decisions = Array.isArray(artifact.decisions) ? artifact.decisions : []
  return {
    file,
    id: artifact.id,
    project: artifact.project,
    generatedAt: artifact.generatedAt,
    status: artifact.status,
    decisions: decisions.map((decision) => ({
      id: decision.id,
      title: decision.title,
      question: decision.question,
      options: (Array.isArray(decision.options) ? decision.options : []).map((option) => ({
        id: option.id,
        label: option.label,
        effect: option.effect,
      })),
      recommended: decision.recommended,
      logic: decision.logic,
      status: decision.status,
      decision: decision.decision || null,
      decidedBy: decision.decidedBy || null,
      decidedAt: decision.decidedAt || null,
      gateId: decision.gate && decision.gate.id ? decision.gate.id : null,
    })),
  }
}

/**
 * Return one current policy-update artifact per project: the latest
 * docs/updates/*.json artifact by generatedAt. Read-only and deliberately
 * limited to decision fields so the chat surface never receives evidence,
 * file paths or secret-adjacent payloads.
 */
export function listDecisionArtifacts(options = {}) {
  const dir = options && typeof options.dir === 'string' && options.dir ? options.dir : DECISIONS_DIR
  if (!existsSync(dir)) return []
  const latest = new Map()
  for (const file of readdirSync(dir).filter((name) => /^[A-Za-z0-9._-]+\.json$/.test(name)).sort()) {
    let artifact
    try {
      artifact = JSON.parse(readFileSync(join(dir, file), 'utf8').replace(/^\uFEFF/, ''))
    } catch (error) {
      continue
    }
    if (!artifact || artifact.schema !== UPDATE_ARTIFACT_SCHEMA) continue
    const project = typeof artifact.project === 'string' && artifact.project ? artifact.project : String(artifact.id || '')
    const current = latest.get(project)
    if (!current || String(artifact.generatedAt || '') > current.generatedAt) {
      latest.set(project, { generatedAt: String(artifact.generatedAt || ''), file, artifact })
    }
  }
  return Array.from(latest.values())
    .sort((left, right) => right.generatedAt.localeCompare(left.generatedAt))
    .map(({ file, artifact }) => decisionArtifactSummary(file, artifact))
}

/**
 * Record the owner's choice from the chat decision card into the same
 * validated project-update artifact the CLI uses, then refresh its Markdown
 * rendering. The decision API never accepts a caller-supplied actor: the
 * local owner is the actor, and every write is validated before touching disk.
 */
export function recordDecisionFromChat(input, options = {}) {
  const dir = options && typeof options.dir === 'string' && options.dir ? options.dir : DECISIONS_DIR
  const file = input && typeof input.file === 'string' ? input.file : ''
  if (!/^[A-Za-z0-9._-]+\.json$/.test(file)) {
    throw Object.assign(new Error('file must be a docs/updates JSON basename.'), { status: 400 })
  }
  const decisionId = input && typeof input.decisionId === 'string' ? input.decisionId : ''
  const optionId = input && typeof input.optionId === 'string' ? input.optionId : ''
  if (!decisionId || !optionId) {
    throw Object.assign(new Error('decisionId and optionId are required.'), { status: 400 })
  }
  const path = join(dir, file)
  if (!existsSync(path)) throw Object.assign(new Error('Decision artifact was not found.'), { status: 404 })
  let artifact
  try {
    artifact = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
  } catch (error) {
    throw Object.assign(new Error('Decision artifact is not valid JSON.'), { status: 400 })
  }
  if (!artifact || artifact.schema !== UPDATE_ARTIFACT_SCHEMA) {
    throw Object.assign(new Error('File is not an aios.project-update/1 artifact.'), { status: 400 })
  }
  const note = input && typeof input.note === 'string' ? input.note.slice(0, 500) : ''
  let updated
  try {
    updated = applyDecision(artifact, { decisionId, optionId, by: 'owner', note })
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), { status: 400 })
  }
  const validation = validateArtifact(updated)
  if (!validation.ok) {
    const detail = validation.errors.map((entry) => entry.code + ': ' + entry.message).join('; ')
    throw Object.assign(new Error('Decision did not validate: ' + detail), { status: 400 })
  }
  writeFileSync(path, JSON.stringify(updated, null, 2) + '\n', 'utf8')
  writeFileSync(path.replace(/\.json$/, '.md'), renderMarkdown(updated) + '\n', 'utf8')
  return decisionArtifactSummary(file, updated)
}

function safeMcpStatus(view) {
  if (!view || typeof view !== 'object') {
    return { name: WATCHDOG_MCP_SERVER_NAME, registered: false, state: 'not-registered', toolCount: 0, reason: null, attempt: null, maxAttempts: null }
  }
  const status = view.status && typeof view.status === 'object' ? view.status : {}
  return {
    name: typeof view.name === 'string' && view.name ? view.name : WATCHDOG_MCP_SERVER_NAME,
    registered: view.configured !== false,
    state: typeof status.state === 'string' ? status.state : 'unknown',
    toolCount: Number.isFinite(status.toolCount) ? status.toolCount : 0,
    reason: typeof status.reason === 'string' ? status.reason : null,
    attempt: Number.isFinite(status.attempt) ? status.attempt : null,
    maxAttempts: Number.isFinite(status.maxAttempts) ? status.maxAttempts : null,
  }
}

function safeActivationStatus(status) {
  if (!status || typeof status !== 'object') return null
  const out = {
    runner: status.runner === true,
    findings: status.findings === true,
    github: status.github === true,
    approvalRoutingEnabled: status.approvalRoutingEnabled === true,
    approvalRouting: status.approvalRouting === true,
    cloudflare: status.cloudflare === true,
    ownerApprovalSurface: status.ownerApprovalSurface === true,
    missing: Array.isArray(status.missing)
      ? status.missing.filter((entry) => typeof entry === 'string').slice(0, 20)
      : [],
  }
  return out
}

async function describeCredentialReadiness(ctx) {
  const rows = []
  let credentials = null
  try { credentials = typeof ctx.get === 'function' ? ctx.get('credentials') : null } catch (error) { credentials = null }
  for (const credentialRef of VAULT_REFS) {
    let configured = false
    try {
      if (credentials && typeof credentials.describe === 'function') {
        const info = await credentials.describe(credentialRef)
        configured = info && info.configured === true
      }
    } catch (error) { configured = false }
    rows.push({ credentialRef, configured })
  }
  return rows
}

function collectMcpToolGroups(ctx) {
  const groups = new Map()
  let registry = null
  try { registry = typeof ctx.get === 'function' ? ctx.get('tools') : null } catch (error) { registry = null }
  if (!registry || typeof registry.getAll !== 'function') return groups
  let tools = []
  try { tools = registry.getAll() } catch (error) { return groups }
  for (const tool of Array.isArray(tools) ? tools : []) {
    const name = tool && typeof tool.name === 'string' ? tool.name : ''
    if (!name.startsWith('mcp__')) continue
    const parts = name.slice(5).split('__')
    if (parts.length < 2 || !parts[0]) continue
    const server = parts[0]
    const current = groups.get(server) || { name: server, state: 'connected', toolCount: 0, reason: null, registered: true, origin: 'tools' }
    current.toolCount += 1
    groups.set(server, current)
  }
  return groups
}

function hostService(ctx, name) {
  try { return typeof ctx.get === 'function' ? ctx.get(name) : null } catch (error) { return null }
}

const CONNECTION_DOMAIN_NAME = 'aios_watchdog_connections'
const CONNECTION_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/
const CONNECTION_TOKEN_REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

function initialConnectionDocument() {
  return { version: 1, revision: 0, connections: {} }
}

function normalizeConnectionToolScope(value) {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) throw new Error('allowedTools must be an array or null.')
  const out = []
  for (const entry of value) {
    if (!policyPatternIsValid(entry)) throw new Error('allowedTools contains an invalid tool pattern.')
    if (!out.includes(entry)) out.push(entry)
    if (out.length > 200) throw new Error('allowedTools has too many patterns.')
  }
  return out
}

/** Normalize one staged MCP connection, including Vault-token and OAuth auth. */
export function normalizeStoredConnection(name, raw) {
  if (!CONNECTION_NAME_PATTERN.test(String(name || ''))) throw new Error('Connection name must be 1-32 letters, digits, underscore or dash.')
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const transport = source.transport === 'stdio' ? 'stdio' : source.transport === 'streamable-http' ? 'streamable-http' : null
  if (!transport) throw new Error('Connection transport must be streamable-http or stdio.')
  const url = typeof source.url === 'string' ? source.url.trim() : ''
  const command = typeof source.command === 'string' ? source.command.trim() : ''
  const args = Array.isArray(source.args) ? source.args.filter((item) => typeof item === 'string').slice(0, 60) : []
  const cwd = typeof source.cwd === 'string' ? source.cwd.trim().slice(0, 500) : ''
  const tokenRefInput = typeof source.tokenRef === 'string' && source.tokenRef.trim() ? source.tokenRef.trim() : null
  if (tokenRefInput && !CONNECTION_TOKEN_REF_PATTERN.test(tokenRefInput)) throw new Error('tokenRef must be a Vault secret name.')
  const authInput = typeof source.auth === 'string' ? source.auth.trim().toLowerCase() : (typeof source.authMode === 'string' ? source.authMode.trim().toLowerCase() : '')
  let auth
  if (transport === 'stdio') {
    if (authInput === 'oauth') throw new Error('OAuth is only supported for streamable-http connections.')
    auth = 'none'
  } else if (authInput === 'oauth') auth = 'oauth'
  else if (authInput === 'token') auth = 'token'
  else if (authInput === 'none') auth = 'none'
  else auth = tokenRefInput ? 'token' : 'none'
  let oauth = null
  if (auth === 'oauth') {
    const rawOAuth = source.oauth && typeof source.oauth === 'object' && !Array.isArray(source.oauth) ? source.oauth : {}
    const credentialKey = typeof rawOAuth.credentialKey === 'string' && rawOAuth.credentialKey.trim()
      ? rawOAuth.credentialKey.trim()
      : 'mcp-client/aios-watchdog-' + name
    if (!/^mcp-client\/[A-Za-z0-9._/-]{1,160}$/.test(credentialKey)) throw new Error('OAuth credentialKey must start with "mcp-client/".')
    const clientId = typeof rawOAuth.clientId === 'string' ? rawOAuth.clientId.trim() : ''
    if (clientId.length > 200) throw new Error('OAuth clientId is too long.')
    const scope = typeof rawOAuth.scope === 'string' ? rawOAuth.scope.trim() : ''
    if (scope.length > 500) throw new Error('OAuth scope is too long.')
    oauth = { credentialKey, clientId: clientId || null, scope: scope || null }
  }
  const allowedTools = normalizeConnectionToolScope(source.allowedTools !== undefined ? source.allowedTools : source.toolScope)
  if (transport === 'streamable-http') {
    let parsed
    try { parsed = new URL(url) } catch (error) { throw new Error('Streamable HTTP connections need a valid http(s) URL.') }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Connection URL must use http or https.')
    if (parsed.username || parsed.password) throw new Error('Put connection credentials in a Vault secret ref, not in the URL.')
    if (parsed.search || parsed.hash) throw new Error('Connection URL must not carry a query string or fragment; put credentials in a Vault secret ref.')
  } else if (!command) {
    throw new Error('A stdio connection needs a command.')
  }
  return {
    name,
    transport,
    url: transport === 'streamable-http' ? url : '',
    command: transport === 'stdio' ? command : '',
    args: transport === 'stdio' ? args : [],
    cwd: transport === 'stdio' ? cwd : '',
    auth,
    tokenRef: transport === 'streamable-http' && auth === 'token' ? tokenRefInput : null,
    oauth,
    allowedTools,
    enabled: source.enabled === true,
    updatedAt: typeof source.updatedAt === 'string' && source.updatedAt ? source.updatedAt : new Date().toISOString(),
  }
}

export function validateConnectionDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('connection document must be an object')
  if (raw.version !== 1) throw new Error('unsupported connection document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('revision must be a non-negative integer')
  const connections = {}
  if (raw.connections !== undefined && raw.connections !== null) {
    if (typeof raw.connections !== 'object' || Array.isArray(raw.connections)) throw new Error('connections must be an object')
    for (const [name, connection] of Object.entries(raw.connections)) {
      if (!CONNECTION_NAME_PATTERN.test(name)) throw new Error('invalid connection name')
      connections[name] = normalizeStoredConnection(name, connection)
    }
  }
  return { version: 1, revision: raw.revision, connections }
}

export function buildStoredConnection(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {}
  const name = String(source.name || '').trim()
  const transport = source.transport === 'stdio' ? 'stdio' : 'streamable-http'
  const authInput = typeof source.auth === 'string' ? source.auth.trim().toLowerCase() : 'none'
  const auth = transport === 'streamable-http' && (authInput === 'token' || authInput === 'oauth') ? authInput : 'none'
  const rawOAuth = source.oauth && typeof source.oauth === 'object' && !Array.isArray(source.oauth) ? source.oauth : {}
  const draft = {
    transport,
    url: transport === 'streamable-http' ? String(source.url || '').trim() : '',
    command: transport === 'stdio' ? String(source.command || '').trim() : '',
    args: transport === 'stdio'
      ? (Array.isArray(source.args) ? source.args.map(String).filter(Boolean).slice(0, 60) : String(source.args || '').split(/\s+/).filter(Boolean).slice(0, 60))
      : [],
    cwd: transport === 'stdio' ? String(source.cwd || '').trim().slice(0, 500) : '',
    auth,
    tokenRef: transport === 'streamable-http' && auth === 'token' ? String(source.tokenRef || '').trim() : null,
    oauth: auth === 'oauth'
      ? { clientId: typeof rawOAuth.clientId === 'string' ? rawOAuth.clientId.trim() : '', scope: typeof rawOAuth.scope === 'string' ? rawOAuth.scope.trim() : '', ...(typeof rawOAuth.credentialKey === 'string' ? { credentialKey: rawOAuth.credentialKey.trim() } : {}) }
      : null,
    allowedTools: source.allowedTools !== undefined ? source.allowedTools : null,
    enabled: false,
    updatedAt: new Date().toISOString(),
  }
  return normalizeStoredConnection(name, draft)
}

function connectionEndpoint(connection) {
  if (!connection) return null
  if (connection.transport === 'streamable-http') {
    try {
      const parsed = new URL(connection.url)
      return parsed.origin + parsed.pathname
    } catch (error) { return null }
  }
  return connection.command.split(/[\\/]/).filter(Boolean).pop() || connection.command
}

/** Build the DSH mcp-manager registration entry for one stored connection. */
export function connectionToMcpEntry(connection) {
  const entry = {
    transport: connection.transport,
    startupTimeoutMs: 15000,
    toolCallTimeoutMs: 30000,
  }
  if (connection.transport === 'stdio') {
    entry.command = connection.command
    entry.args = connection.args.slice()
    entry.cwd = connection.cwd
  } else {
    entry.url = connection.url
    if (connection.auth === 'oauth' && connection.oauth) {
      const oauth = { credentialKey: connection.oauth.credentialKey }
      if (connection.oauth.clientId) oauth.clientId = connection.oauth.clientId
      if (connection.oauth.scope) oauth.scope = connection.oauth.scope
      entry.oauth = oauth
    } else if (connection.tokenRef) {
      entry.headers = { Authorization: 'Bearer ${credential:' + connection.tokenRef + '}' }
    }
  }
  return entry
}

function createConnectionRuntime() {
  const runtime = {
    domain: null,
    owned: false,
    opening: false,
    error: '',
    mcpManager: null,
    registrations: new Map(),
    registerErrors: new Map(),
    writeQueue: Promise.resolve(),
    restoring: null,
  }
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateConnectionDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateConnectionDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateConnectionDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      const spec = {
        name: CONNECTION_DOMAIN_NAME,
        version: 1,
        layout: 'single',
        global: { initial: initialConnectionDocument(), schema },
        tables: {},
      }
      try {
        runtime.domain = await storageDomain.open(spec)
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(CONNECTION_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the staged connections store: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
      void runtime.restore()
    } finally {
      runtime.opening = false
    }
  }
  runtime.bindManager = (manager) => {
    runtime.mcpManager = manager || null
    runtime.registerErrors.clear()
    void runtime.restore()
  }
  runtime.unbindManager = (manager) => {
    if (manager && runtime.mcpManager !== manager) return
    for (const dispose of runtime.registrations.values()) {
      try { dispose() } catch (error) { /* already removed */ }
    }
    runtime.registrations.clear()
    runtime.mcpManager = null
  }
  runtime.registerOne = (connection) => {
    if (runtime.registrations.has(connection.name)) return
    if (!runtime.mcpManager || typeof runtime.mcpManager.register !== 'function') {
      throw new Error('DSH MCP manager is unavailable.')
    }
    const existing = typeof runtime.mcpManager.list === 'function'
      ? runtime.mcpManager.list().find((view) => view && view.name === connection.name)
      : null
    if (existing) throw new Error('An MCP server named "' + connection.name + '" already exists in DSH.')
    const dispose = runtime.mcpManager.register(connection.name, connectionToMcpEntry(connection))
    if (typeof dispose !== 'function') throw new Error('DSH MCP manager did not return a registration handle.')
    runtime.registrations.set(connection.name, dispose)
    runtime.registerErrors.delete(connection.name)
  }
  runtime.unregisterOne = (name) => {
    const dispose = runtime.registrations.get(name)
    if (!dispose) return
    try { dispose() } catch (error) { /* already removed */ }
    runtime.registrations.delete(name)
  }
  runtime.restore = async () => {
    if (runtime.restoring) return runtime.restoring
    runtime.restoring = (async () => {
      if (!runtime.domain || !runtime.mcpManager) return
      const doc = runtime.document()
      if (!doc) {
        runtime.error = 'Stored connection definitions did not validate.'
        return
      }
      for (const connection of Object.values(doc.connections)) {
        if (!connection.enabled || runtime.registrations.has(connection.name)) continue
        try {
          runtime.registerOne(connection)
        } catch (error) {
          runtime.registerErrors.set(connection.name, error instanceof Error ? error.message : String(error))
        }
      }
    })()
    try { await runtime.restoring } finally { runtime.restoring = null }
  }
  runtime.applyChange = (change, expectedRevision) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) throw new Error(runtime.error || 'The staged connections store is unavailable.')
      if (Number.isInteger(expectedRevision) && expectedRevision !== doc.revision) {
        const conflict = new Error('Connections changed since they were loaded; refresh and retry.')
        conflict.status = 409
        throw conflict
      }
      const action = change && change.action
      const name = change && typeof change.name === 'string' ? change.name : ''
      const next = { version: 1, revision: doc.revision + 1, connections: { ...doc.connections } }
      const now = new Date().toISOString()
      if (action === 'save') {
        const connection = normalizeStoredConnection(change.connection && change.connection.name, change.connection)
        if (doc.connections[connection.name]) {
          const exists = new Error('A connection named "' + connection.name + '" already exists.')
          exists.status = 409
          throw exists
        }
        if (runtime.mcpManager && typeof runtime.mcpManager.list === 'function'
          && runtime.mcpManager.list().some((view) => view && view.name === connection.name)) {
          const exists = new Error('An MCP server named "' + connection.name + '" already exists in DSH.')
          exists.status = 409
          throw exists
        }
        const enable = change.enable === true
        if (enable) {
          try {
            runtime.registerOne(connection)
          } catch (error) {
            const failure = new Error(error instanceof Error ? error.message : String(error))
            failure.status = 503
            throw failure
          }
        }
        next.connections[connection.name] = { ...connection, enabled: enable, updatedAt: now }
        try {
          await runtime.domain.global.set(next)
        } catch (error) {
          if (enable) runtime.unregisterOne(connection.name)
          throw error
        }
        return next
      }
      if (action !== 'enable' && action !== 'disable' && action !== 'remove') throw statusError(400, 'Unknown connection action.')
      const current = doc.connections[name]
      if (!current) throw statusError(404, 'The connection was not found.')
      if (action === 'enable') {
        const wasRegistered = runtime.registrations.has(name)
        if (!wasRegistered) {
          try {
            runtime.registerOne(current)
          } catch (error) {
            const failure = new Error(error instanceof Error ? error.message : String(error))
            failure.status = 503
            throw failure
          }
        }
        next.connections[name] = { ...current, enabled: true, updatedAt: now }
        try {
          await runtime.domain.global.set(next)
        } catch (error) {
          if (!wasRegistered) runtime.unregisterOne(name)
          throw error
        }
        return next
      }
      if (action === 'disable') {
        next.connections[name] = { ...current, enabled: false, updatedAt: now }
        await runtime.domain.global.set(next)
        runtime.unregisterOne(name)
        return next
      }
      delete next.connections[name]
      await runtime.domain.global.set(next)
      runtime.unregisterOne(name)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.snapshot = (managerList = []) => {
    const doc = runtime.document()
    const views = new Map((Array.isArray(managerList) ? managerList : []).map((view) => [view && view.name, view]))
    const servers = []
    if (doc) {
      for (const connection of Object.values(doc.connections)) {
        let state = 'off'
        let error = null
        let toolCount = 0
        let authorization = null
        if (connection.enabled) {
          state = 'on'
          if (!runtime.mcpManager) {
            state = 'failed'
            error = 'DSH MCP manager is unavailable.'
          } else {
            const view = views.get(connection.name)
            if (view && view.authorization && typeof view.authorization === 'object') {
              authorization = {
                id: view.authorization.id || null,
                phase: view.authorization.phase || 'unknown',
                authorizationUrl: typeof view.authorization.authorizationUrl === 'string' ? view.authorization.authorizationUrl : null,
                lastError: typeof view.authorization.lastError === 'string' ? view.authorization.lastError : null,
              }
            }
            if (view && view.status && typeof view.status === 'object') {
              const status = view.status
              if (status.state === 'failed') {
                state = 'failed'
                error = status.lastError || (status.result && status.result.cleanupError) || 'Connection failed.'
              } else if (status.state === 'waiting-credentials') {
                state = 'failed'
                error = status.lastError || status.state
              } else if (status.state === 'waiting-authorization') {
                state = 'authorization-required'
                error = status.lastError || ('OAuth authorization required (' + (status.reason || 'missing') + ').')
              } else if (status.state === 'connecting' || status.state === 'reconnecting') {
                state = 'connecting'
              } else if (status.state === 'connected') {
                toolCount = Number.isFinite(status.toolCount) ? status.toolCount : 0
              } else if (status.state === 'closed') {
                state = 'failed'
                error = (status.result && status.result.cleanupError) || 'Connection closed.'
              }
            } else if (runtime.registerErrors.get(connection.name)) {
              state = 'failed'
              error = runtime.registerErrors.get(connection.name)
            }
          }
        }
        servers.push({
          id: connection.name,
          name: connection.name,
          inherited: false,
          state,
          error: error ? String(error).slice(0, 400) : null,
          transport: connection.transport,
          endpoint: connectionEndpoint(connection),
          authMode: connection.auth,
          tokenRef: connection.tokenRef || null,
          oauth: connection.oauth ? { credentialKey: connection.oauth.credentialKey, clientId: connection.oauth.clientId || null, scope: connection.oauth.scope || null } : null,
          allowedTools: Array.isArray(connection.allowedTools) ? connection.allowedTools.slice() : null,
          authorization,
          toolCount,
        })
      }
    }
    return {
      available: !!doc,
      reason: doc ? null : (runtime.error || 'Staged connections are unavailable.'),
      revision: doc ? doc.revision : null,
      servers,
    }
  }
  runtime.close = async () => {
    runtime.unbindManager()
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

function policyDocumentOf(runtime) {
  if (!runtime || !runtime.domain) return null
  try { return validatePolicyDocument(runtime.domain.global.get()) } catch (error) { return null }
}

function initialContainerDocument() {
  return { version: 1, revision: 0, pins: {} }
}

export function normalizeDocsRepo(raw) {
  let value = String(raw == null ? '' : raw).trim()
  if (!value) return ''
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value)) value = 'https://github.com/' + value
  let parsed
  try { parsed = new URL(value) } catch (error) { throw statusError(400, 'Docs repo must be a repository URL or owner/repo.') }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw statusError(400, 'Docs repo must use http or https.')
  if (parsed.username || parsed.password) throw statusError(400, 'Put docs repo credentials in the provider connection, not in the URL.')
  parsed.search = ''
  parsed.hash = ''
  let href = parsed.href.replace(/\/+$/, '').replace(/\.git$/i, '')
  if (href.length > 500) throw statusError(400, 'Docs repo URL is too long.')
  return href
}

export function validateContainerDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('container document must be an object')
  if (raw.version !== 1) throw new Error('unsupported container document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('revision must be a non-negative integer')
  const pins = {}
  if (raw.pins !== undefined && raw.pins !== null) {
    if (typeof raw.pins !== 'object' || Array.isArray(raw.pins)) throw new Error('pins must be an object')
    for (const [key, pin] of Object.entries(raw.pins)) {
      if (typeof key !== 'string' || key.length < 1 || key.length > 500) throw new Error('invalid container pin key')
      if (!pin || typeof pin !== 'object' || Array.isArray(pin)) throw new Error('invalid container pin')
      const docsRepo = normalizeDocsRepo(pin.docsRepo)
      if (!docsRepo) throw new Error('container pin needs a docsRepo')
      pins[key] = { docsRepo, updatedAt: typeof pin.updatedAt === 'string' && pin.updatedAt ? pin.updatedAt : new Date().toISOString() }
    }
  }
  return { version: 1, revision: raw.revision, pins }
}

export function containerKeyOf(input) {
  const workspaceId = String(input && input.workspaceId ? input.workspaceId : '').trim()
  if (workspaceId) return 'workspace:' + workspaceId
  const cwd = String(input && input.cwd ? input.cwd : '').trim().replace(/[\\/]+$/, '')
  if (cwd) return 'directory:' + cwd.toLowerCase()
  const sessionId = String(input && input.sessionId ? input.sessionId : '').trim()
  if (sessionId) return 'session:' + sessionId
  return ''
}

function createContainerRuntime() {
  const runtime = { domain: null, owned: false, opening: false, error: '', writeQueue: Promise.resolve() }
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateContainerDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateContainerDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateContainerDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      const spec = {
        name: CONTAINER_DOMAIN_NAME,
        version: 1,
        layout: 'single',
        global: { initial: initialContainerDocument(), schema },
        tables: {},
      }
      try {
        runtime.domain = await storageDomain.open(spec)
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(CONTAINER_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the Chat Container store: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
    } finally {
      runtime.opening = false
    }
  }
  runtime.mutate = (key, docsRepo, expectedRevision) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) throw new Error(runtime.error || 'The Chat Container store is unavailable.')
      if (Number.isInteger(expectedRevision) && expectedRevision !== doc.revision) {
        const conflict = new Error('The Chat Container changed since it was loaded; refresh and retry.')
        conflict.status = 409
        throw conflict
      }
      const pins = Object.assign({}, doc.pins)
      if (docsRepo) pins[key] = { docsRepo, updatedAt: new Date().toISOString() }
      else delete pins[key]
      const next = { version: 1, revision: doc.revision + 1, pins }
      await runtime.domain.global.set(next)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

export function displayRemoteUrl(remote) {
  const value = String(remote || '').trim()
  if (!value) return ''
  try {
    if (/^https?:\/\//i.test(value)) {
      const parsed = new URL(value)
      parsed.username = ''
      parsed.password = ''
      return parsed.href.replace(/\/+$/, '').replace(/\.git$/i, '')
    }
    const ssh = value.match(/^git@([^:]+):(.+)$/)
    if (ssh) return 'https://' + ssh[1] + '/' + ssh[2].replace(/\/+$/, '').replace(/\.git$/i, '')
  } catch (error) { /* fall through */ }
  return value.replace(/\/+$/, '').replace(/\.git$/i, '')
}

export function providerForRepository(url) {
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host === 'github.com' || host.endsWith('.github.com')) return 'GitHub'
    if (host === 'gitlab.com' || host.endsWith('.gitlab.com')) return 'GitLab'
    return host
  } catch (error) { return 'Git' }
}

export async function readRepositoryAt(cwd) {
  const dir = String(cwd || '').trim()
  if (!dir || dir.length > 1000) return null
  try { if (!statSync(dir).isDirectory()) return null } catch (error) { return null }
  const git = async (args, timeout = 8000) => {
    const result = await execFileAsync('git', args, {
      cwd: dir,
      timeout,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
      env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' }),
    })
    return String(result.stdout || '').trim()
  }
  try {
    if (await git(['rev-parse', '--is-inside-work-tree']) !== 'true') return null
    const root = await git(['rev-parse', '--show-toplevel'])
    let branch = ''
    try { branch = await git(['rev-parse', '--abbrev-ref', 'HEAD']) } catch (error) { branch = '' }
    let remote = ''
    try { remote = await git(['remote', 'get-url', 'origin']) } catch (error) { remote = '' }
    if (!remote) {
      try {
        const first = (await git(['remote'])).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0]
        if (first) remote = await git(['remote', 'get-url', first])
      } catch (error) { /* no remote */ }
    }
    const url = displayRemoteUrl(remote)
    return { root, branch, remote: url, provider: url ? providerForRepository(url) : 'Git' }
  } catch (error) { return null }
}

async function checkGitRemoteReachable(url) {
  if (!url) return null
  try {
    await execFileAsync('git', ['-c', 'credential.helper=', 'ls-remote', '--', url, 'HEAD'], {
      cwd: process.cwd(),
      timeout: 8000,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
      env: Object.assign({}, process.env, {
        GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', SSH_ASKPASS: '', SSH_ASKPASS_REQUIRE: 'never', LC_ALL: 'C',
      }),
    })
    return true
  } catch (error) { return false }
}

/** Resolve the acting user from the active local profile; null means no signed-in principal. */
export function resolveActingPrincipal(profileRuntime) {
  let doc = null
  try { doc = profileRuntime && typeof profileRuntime.document === 'function' ? profileRuntime.document() : null } catch (error) { doc = null }
  const active = activeProfileAccount(doc)
  if (!active || active.disabled === true) return null
  const groupRoles = []
  const groupIds = []
  for (const membership of Array.isArray(active.memberships) ? active.memberships : []) {
    if (!membership || membership.status === 'suspended') continue
    if (typeof membership.role === 'string' && membership.role) groupRoles.push(membership.role)
    if (typeof membership.groupId === 'string' && membership.groupId) groupIds.push(membership.groupId)
  }
  return { id: active.id, role: active.role === 'admin' ? 'admin' : 'user', groupRoles, groupIds }
}

function createContainerServiceRuntime() {
  const runtime = { domain: null, owned: false, opening: false, error: '', writeQueue: Promise.resolve() }
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateContainersDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateContainersDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateContainersDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      const spec = {
        name: CONTAINERS_DOMAIN_NAME,
        version: 1,
        layout: 'single',
        global: { initial: initialContainersDocument(), schema },
        tables: {},
      }
      try {
        runtime.domain = await storageDomain.open(spec)
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(CONTAINERS_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the container store: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
    } finally {
      runtime.opening = false
    }
  }
  const enqueue = (run) => {
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.mutate = (change, context) => enqueue(async () => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The container store is unavailable.')
    let result
    try {
      result = applyContainerChange(doc, change, context)
    } catch (error) {
      if (error && typeof error.status === 'number') throw error
      throw statusError(400, error instanceof Error ? error.message : String(error))
    }
    await runtime.domain.global.set(result.document)
    return result
  })
  runtime.upsertLegacyPin = (input, context) => enqueue(async () => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The container store is unavailable.')
    const result = upsertLegacyContainerPin(doc, input, context)
    if (result.document.revision !== doc.revision) await runtime.domain.global.set(result.document)
    return result
  })
  runtime.migrateLegacy = (legacyDoc, context) => enqueue(async () => {
    const doc = runtime.document()
    if (!doc || !legacyDoc || !legacyDoc.pins || Object.keys(legacyDoc.pins).length === 0) return null
    const next = migrateLegacyContainerPins(doc, legacyDoc, context)
    if (next.revision === doc.revision) return null
    await runtime.domain.global.set(next)
    return next
  })
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

export async function containerSnapshot(runtime, input, serviceRuntime = null, profileRuntime = null) {
  const doc = runtime.document()
  const serviceDoc = serviceRuntime ? serviceRuntime.document() : null
  const key = containerKeyOf(input)
  const sessionId = typeof input.sessionId === 'string' ? input.sessionId.trim() : ''
  const legacyPin = doc && key ? doc.pins[key] || null : null
  const principal = resolveActingPrincipal(profileRuntime)
  let record = null
  if (serviceDoc && principal) {
    record = (sessionId ? containerForSession(serviceDoc, sessionId) : null)
      || (key ? containerByKey(serviceDoc, key) : null)
      || (input.containerId ? resolveContainerRef(serviceDoc, input.containerId) : null)
    if (record && !canAccessContainer(record, principal)) record = null
  }
  // aios_containers is authoritative. The legacy aios_chat_container pin is a
  // deprecated compatibility mirror; a stale legacy write must never win over a
  // stored container docs resource.
  const containerDocs = record && record.resources && record.resources.docs
    ? { docsRepo: record.resources.docs.repo, updatedAt: record.resources.docs.pinnedAt || record.updatedAt }
    : null
  const containerRecordExists = Boolean(serviceDoc && key && containerByKey(serviceDoc, key))
  // A legacy pin is only a fallback for an admin when no container record exists;
  // it is never disclosed to a non-admin or when an inaccessible container owns the key.
  const pin = principal ? (containerDocs || (!containerRecordExists && principal.role === 'admin' ? legacyPin : null)) : null
  const repo = await readRepositoryAt(input.cwd)
  return {
    ok: true,
    available: Boolean(doc),
    revision: doc ? doc.revision : null,
    error: doc ? null : (runtime.error || 'The Chat Container store is unavailable.'),
    key,
    pin,
    repo,
    container: record,
    attached: Boolean(record && sessionId && record.attachments.sessions.some((entry) => entry.sessionId === sessionId)),
    containerAccess: record && principal ? describeContainerAccess(serviceDoc, record, principal) : null,
    serviceRevision: serviceDoc ? serviceDoc.revision : null,
    serviceError: serviceDoc ? null : (serviceRuntime ? (serviceRuntime.error || 'The container store is unavailable.') : null),
    legacyStore: {
      domain: CONTAINER_DOMAIN_NAME,
      deprecated: true,
      authoritative: false,
      pinPresent: Boolean(legacyPin),
      shadowedByContainer: Boolean(record && legacyPin && (!containerDocs || legacyPin.docsRepo !== containerDocs.docsRepo)),
    },
    principal: principal ? { id: principal.id, role: principal.role } : null,
    workspace: {
      cwd: typeof input.cwd === 'string' ? input.cwd : '',
      workspaceId: typeof input.workspaceId === 'string' ? input.workspaceId : '',
      sessionId,
    },
  }
}

export async function handleContainerAction(runtime, body, serviceRuntime = null, profileRuntime = null) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  const key = containerKeyOf(input)
  if (!key) throw statusError(400, 'A workspace, directory or session is required.')
  const principal = resolveActingPrincipal(profileRuntime)
  if (!principal) throw statusError(403, 'Sign in to a local profile before changing a container.')
  const docsRepo = normalizeDocsRepo(input.docsRepo)
  const expectedRevision = Number.isInteger(input.expectedRevision) ? input.expectedRevision : undefined
  if (!runtime.document()) throw statusError(503, runtime.error || 'The Chat Container store is unavailable.')
  // Write the authoritative container record first; if that fails, the legacy
  // compatibility pin is not written either, so the two stores cannot silently
  // diverge on a failed request.
  if (serviceRuntime && serviceRuntime.document()) {
    try {
      const serviceDoc = serviceRuntime.document()
      const existing = containerByKey(serviceDoc, key)
        || (typeof input.containerId === 'string' && serviceDoc.containers[input.containerId] ? serviceDoc.containers[input.containerId] : null)
      if (existing && !canManageContainer(existing, principal)) {
        throw statusError(403, 'Your role or account cannot change this container.')
      }
      const repo = await readRepositoryAt(input.cwd)
      await serviceRuntime.upsertLegacyPin({ key, docsRepo, repo }, { actor: principal, now: new Date().toISOString(), createId: generateContainerId })
    } catch (error) {
      if (error && error.status) throw error
      throw statusError(503, 'The authoritative container record could not be updated: ' + (error instanceof Error ? error.message : String(error)))
    }
  }
  await runtime.mutate(key, docsRepo, expectedRevision)
  const snapshot = await containerSnapshot(runtime, input, serviceRuntime, profileRuntime)
  snapshot.docsCheck = docsRepo ? { ok: await checkGitRemoteReachable(docsRepo) } : null
  return snapshot
}

export async function collectContainersSnapshot(ctx, serviceRuntime, connectionRuntime, profileRuntime, options = {}) {
  const doc = serviceRuntime ? serviceRuntime.document() : null
  const principal = resolveActingPrincipal(profileRuntime)
  const sessionId = typeof options.sessionId === 'string' ? options.sessionId.trim() : ''
  const workspaceId = typeof options.workspaceId === 'string' ? options.workspaceId.trim() : ''
  const cwd = typeof options.cwd === 'string' ? options.cwd : ''
  const key = containerKeyOf({ sessionId, workspaceId, cwd })
  let connections = { revision: null, servers: [] }
  try {
    const status = await collectWatchdogConnectionsStatus(ctx, connectionRuntime)
    const merged = new Map()
    for (const server of Array.isArray(status.mcpServers) ? status.mcpServers : []) {
      if (server && server.name) merged.set(server.name, { name: server.name, state: server.state || 'unknown', toolCount: Number(server.toolCount) || 0, origin: 'mcp' })
    }
    const staged = status.connectors && Array.isArray(status.connectors.servers) ? status.connectors.servers : []
    for (const server of staged) {
      if (!server || !server.name) continue
      const existing = merged.get(server.name)
      if (existing) {
        existing.staged = true
        existing.stagedState = server.state
        existing.error = server.error || null
        existing.authMode = server.authMode || 'none'
        existing.authorization = server.authorization || null
      } else {
        merged.set(server.name, { name: server.name, state: server.state || 'unknown', toolCount: Number(server.toolCount) || 0, origin: 'staged', staged: true, stagedState: server.state, error: server.error || null, authMode: server.authMode || 'none', authorization: server.authorization || null })
      }
    }
    connections = {
      revision: status.connectors ? status.connectors.revision : null,
      available: status.connectors ? status.connectors.available !== false : true,
      servers: Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name)),
    }
  } catch (error) {
    connections = { revision: null, servers: [], error: error instanceof Error ? error.message : String(error) }
  }
  const visible = doc && principal ? Object.values(doc.containers).filter((record) => canAccessContainer(record, principal)) : []
  const containers = visible.map((record) => ({
    id: record.id,
    name: record.name,
    revision: record.revision,
    owner: record.owner,
    status: record.status,
    mode: record.mode,
    key: record.key,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    resources: record.resources,
    kind: record.kind || 'container',
    parentId: record.parentId || null,
    github: Array.isArray(record.github) ? record.github : [],
    githubValidation: record.githubValidation || null,
    policy: record.policy,
    access: record.access,
    attachments: record.attachments,
    attachedToSession: Boolean(sessionId && record.attachments.sessions.some((entry) => entry.sessionId === sessionId)),
    canAccess: true,
    canManage: canManageContainer(record, principal),
    effective: describeContainerAccess(doc, record, principal),
  }))
  const active = principal
    ? (sessionId ? containerForSession(doc, sessionId) : (key ? containerByKey(doc, key) : null))
    : null
  const activeVisible = active && canAccessContainer(active, principal) ? active : null
  return {
    ok: true,
    available: !!doc,
    error: doc ? (principal ? null : 'Sign in to a local profile to view containers.') : (serviceRuntime ? (serviceRuntime.error || 'The container store is unavailable.') : 'The container store is unavailable.'),
    enforced: Boolean(serviceRuntime && serviceRuntime.guardInstalled),
    guardError: serviceRuntime ? (serviceRuntime.guardError || null) : 'DSH tool guard is unavailable.',
    revision: doc ? doc.revision : null,
    defaultContainerId: doc && principal && doc.defaultContainerId && visible.some((entry) => entry.id === doc.defaultContainerId) ? doc.defaultContainerId : null,
    activeContainerId: activeVisible ? activeVisible.id : null,
    attached: Boolean(activeVisible && sessionId),
    containers,
    roleGrants: doc && principal ? doc.roleGrants : initialContainersDocument().roleGrants,
    principal: principal ? { id: principal.id, role: principal.role, groupRoles: principal.groupRoles } : null,
    roleOptions: principal ? Array.from(new Set(['admin', 'user', ...principal.groupRoles])) : [],
    connections,
    workspace: { sessionId, workspaceId, cwd, key },
    generatedAt: new Date().toISOString(),
  }
}

export async function handleContainersAction(ctx, body, serviceRuntime, connectionRuntime, profileRuntime) {
  if (!serviceRuntime || !serviceRuntime.document()) throw statusError(503, (serviceRuntime && serviceRuntime.error) || 'The container store is unavailable.')
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  const action = typeof input.action === 'string' ? input.action : ''
  if (!action) throw statusError(400, 'A container action is required.')
  const principal = resolveActingPrincipal(profileRuntime)
  if (!principal) throw statusError(403, 'Sign in to a local profile before managing containers.')
  const context = { actor: { id: principal.id, role: principal.role }, now: new Date().toISOString(), createId: generateContainerId }
  const doc = serviceRuntime.document()
  const targetId = typeof input.containerId === 'string' && input.containerId ? input.containerId : (typeof input.id === 'string' && input.id ? input.id : '')
  const target = targetId && doc.containers[targetId] ? doc.containers[targetId] : null
  const requireTarget = () => {
    if (!target) throw statusError(404, 'The container was not found.')
    return target
  }
  const requireAccess = () => {
    const record = requireTarget()
    if (!canAccessContainer(record, principal)) throw statusError(403, 'Your role or account does not have access to this container.')
    return record
  }
  const requireManage = () => {
    const record = requireAccess()
    if (!canManageContainer(record, principal)) throw statusError(403, 'Only the container owner, a manager grant holder or an administrator can change this container.')
    return record
  }
  if (action === 'verify_github_pins') {
    let record = target
    if (!record && typeof input.sessionId === 'string' && input.sessionId.trim()) record = containerForSession(doc, input.sessionId.trim())
    if (!record) throw statusError(404, 'The container was not found.')
    if (!canAccessContainer(record, principal)) throw statusError(403, 'Your role or account does not have access to this container.')
    const validation = await verifyGithubPins(record.github, { checkedBy: principal.id })
    const result = await serviceRuntime.mutate({ action: 'record_github_validation', containerId: record.id, validation }, context)
    const snapshot = await collectContainersSnapshot(ctx, serviceRuntime, connectionRuntime, profileRuntime, {
      sessionId: input.sessionId, workspaceId: input.workspaceId, cwd: input.cwd,
    })
    return Object.assign(snapshot, {
      action,
      containerId: result.containerId,
      container: result.container,
      validation: result.container ? result.container.githubValidation : validation,
    })
  }
  let change
  if (action === 'create') {
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    if (!name) throw statusError(400, 'A container name is required.')
    const docsRepo = input.docsRepo !== undefined ? normalizeDocsRepo(input.docsRepo) : ''
    const repo = input.cwd ? await readRepositoryAt(input.cwd) : (input.repo || null)
    const attach = input.attachSession !== false && typeof input.sessionId === 'string' && input.sessionId.trim()
      ? input.sessionId.trim() : undefined
    if (attach && principal.role !== 'admin') throw statusError(403, 'Only an administrator can attach a session while creating a container.')
    change = {
      action: 'create',
      name,
      key: typeof input.key === 'string' && input.key.trim() ? input.key.trim() : containerKeyOf(input),
      mode: input.mode,
      kind: input.kind,
      parentId: input.parentId,
      github: input.github,
      docsRepo,
      repo,
      connections: input.connections !== undefined ? input.connections : [],
      policy: input.policy,
      grants: input.grants,
      attachSessionId: attach,
    }
  } else if (action === 'attach_session' || action === 'detach_session') {
    requireManage()
    // No session-to-account binding exists in the local profile store yet, so
    // only an administrator may attach or detach a session (consistent with the
    // admin-only create+attach rule and the adopted role-matrix note). This
    // blocks the two-step bypass: create an unattached container, then attach
    // another principal's session to it.
    if (principal.role !== 'admin') throw statusError(403, 'Only an administrator can attach or detach sessions until Host session ownership verification is available.')
    change = Object.assign({}, input, { action, containerId: targetId, principalId: principal.id, role: principal.role })
  } else if (action === 'attach_app' || action === 'detach_app') {
    requireManage()
    change = Object.assign({}, input, { action, containerId: targetId, principalId: principal.id, role: principal.role })
  } else if (action === 'set_status' || action === 'bind_connection' || action === 'unbind_connection' || action === 'set_docs' || action === 'set_repo' || action === 'set_github_pins' || action === 'update' || action === 'delete' || action === 'fork_repo') {
    requireManage()
    // fork_repo accepts only the target repository fields; requiredConnections
    // and artifactPath are server-side policy and must never come from a request.
    change = action === 'fork_repo'
      ? {
        action, containerId: targetId,
        ...(input.repo !== undefined ? { repo: input.repo } : {}),
        ...(input.cwd !== undefined ? { cwd: input.cwd } : {}),
        ...(input.root !== undefined ? { root: input.root } : {}),
        ...(input.remote !== undefined ? { remote: input.remote } : {}),
        ...(input.branch !== undefined ? { branch: input.branch } : {}),
        ...(input.provider !== undefined ? { provider: input.provider } : {}),
      }
      : Object.assign({}, input, { action, containerId: targetId })
    if (action === 'set_docs') change.docsRepo = normalizeDocsRepo(input.docsRepo)
  } else if (action === 'set_role_grants') {
    if (principal.role !== 'admin') throw statusError(403, 'Only an administrator can change role scope.')
    change = Object.assign({}, input, { action })
  } else {
    throw statusError(400, 'Unknown container action.')
  }
  const result = await serviceRuntime.mutate(change, context)
  const snapshot = await collectContainersSnapshot(ctx, serviceRuntime, connectionRuntime, profileRuntime, {
    sessionId: input.sessionId, workspaceId: input.workspaceId, cwd: input.cwd,
  })
  return Object.assign(snapshot, {
    action,
    containerId: result.containerId,
    container: result.container,
    ...(action === 'set_role_grants' ? { role: result.role, grants: result.grants } : {}),
  })
}

/** Evaluate one tool execution against the attached container; called from the DSH tool guard. */
export function evaluateContainerGuard(execution, serviceRuntime, profileRuntime, connectionRuntime) {
  const doc = serviceRuntime ? serviceRuntime.document() : null
  const toolName = execution && typeof execution.name === 'string' ? execution.name : ''
  const sessionId = execution && execution.agent && typeof execution.agent.id === 'string' ? execution.agent.id : ''
  if (!doc) {
    if (CONTAINER_DIAGNOSTIC_TOOLS.includes(toolName)) return undefined
    return {
      reason: 'Container policy CONTAINER-STORE-UNAVAILABLE: the container store is unavailable, so tool execution is blocked until it is restored. Unlock: reload the Host plugin or repair the aios_containers storage store, then retry.',
      info: { name: 'ContainerPolicy', code: 'CONTAINER-STORE-UNAVAILABLE', reason: 'Reload the Host plugin or repair the aios_containers storage store, then retry.' },
    }
  }
  if (!sessionId) return undefined
  const record = containerForSession(doc, sessionId)
  if (!record) return undefined
  const principal = resolveActingPrincipal(profileRuntime)
  if (!principal) {
    return {
      reason: 'Container policy CONTAINER-PRINCIPAL-UNRESOLVED: no active local profile resolves the acting user for this attached session. Unlock: sign in to the local profile that owns this session.',
      info: { name: 'ContainerPolicy', code: 'CONTAINER-PRINCIPAL-UNRESOLVED', reason: 'Sign in to the local profile that owns this session, then retry.' },
    }
  }
  const connections = connectionRuntime ? connectionRuntime.document() : null
  const verdict = evaluateContainerToolAccess({ doc, sessionId, toolName, principal, connections })
  if (verdict.allowed) return undefined
  return {
    reason: 'Container policy ' + verdict.ruleId + ': ' + verdict.reason + ' Unlock: ' + verdict.unlock,
    info: { name: 'ContainerPolicy', code: verdict.ruleId, reason: verdict.unlock },
  }
}

export function containerStatusForExecution(execution, serviceRuntime, profileRuntime, connectionRuntime, toolName) {
  const doc = serviceRuntime ? serviceRuntime.document() : null
  const principal = resolveActingPrincipal(profileRuntime)
  if (!doc) return { ok: false, available: false, error: (serviceRuntime && serviceRuntime.error) || 'The container store is unavailable.', principal }
  if (!principal) return { ok: true, available: true, attached: false, principal: null, error: 'Sign in to a local profile to inspect containers.', note: 'No active local profile resolves the acting user.' }
  const sessionId = execution && execution.agent && typeof execution.agent.id === 'string' ? execution.agent.id : ''
  const record = sessionId ? containerForSession(doc, sessionId) : null
  if (!record) {
    return {
      ok: true, available: true, attached: false, principal,
      note: 'This session is not attached to a container. Open Containers and attach it to bind MCP tools and role scope.',
      containers: Object.values(doc.containers).filter((entry) => canAccessContainer(entry, principal)).map((entry) => ({ id: entry.id, name: entry.name, status: entry.status, boundConnections: entry.resources.connections.slice() })),
    }
  }
  if (!canAccessContainer(record, principal)) {
    return {
      ok: true, available: true, attached: true, principal,
      container: { id: record.id, name: record.name, status: record.status },
      access: null,
      denied: { ruleId: 'CONTAINER-ACCESS-DENIED', reason: 'Container access is not granted to this account or role.', unlock: 'Ask the container owner or an administrator to grant access in Containers.' },
    }
  }
  const access = describeContainerAccess(doc, record, principal)
  const probe = toolName ? evaluateContainerToolAccess({ doc, sessionId, toolName, principal, connections: connectionRuntime ? connectionRuntime.document() : null }) : null
  return {
    ok: true,
    available: true,
    attached: true,
    principal,
    container: {
      id: record.id, name: record.name, status: record.status, mode: record.mode, owner: record.owner, key: record.key,
      kind: record.kind || 'container', parentId: record.parentId || null,
      resources: record.resources, github: record.github, githubValidation: record.githubValidation,
      policy: record.policy,
    },
    access,
    probe,
  }
}

function videoReviewerFile(file) {
  const relative = String(file || '').replace(/\\/g, '/')
  if (!relative || relative.includes('..') || !/^[A-Za-z0-9._/-]+\.(mp4|png|jpg|jpeg)$/i.test(relative)) return null
  const root = resolve(VIDEO_REVIEWER_DIR)
  const full = resolve(root, relative)
  if (full !== root && !full.startsWith(root + sep)) return null
  if (!existsSync(full)) return null
  return { full, relative }
}

function listVideoRecordings() {
  try {
    mkdirSync(VIDEO_REVIEWER_DIR, { recursive: true })
    return readdirSync(VIDEO_REVIEWER_DIR)
      .filter((name) => /^[A-Za-z0-9._-]+\.mp4$/i.test(name))
      .map((name) => {
        const full = join(VIDEO_REVIEWER_DIR, name)
        const info = statSync(full)
        let meta = null
        try { meta = JSON.parse(readFileSync(join(VIDEO_REVIEWER_DIR, name.replace(/\.mp4$/i, '.json')), 'utf8')) } catch (error) { meta = null }
        return {
          id: name.replace(/\.mp4$/i, ''),
          name,
          file: name,
          path: full,
          relativePath: name,
          mediaUrl: VIDEO_REVIEWER_MEDIA_ROUTE + '?file=' + encodeURIComponent(name),
          sizeBytes: info.size,
          modifiedAt: new Date(info.mtimeMs).toISOString(),
          capture: meta && typeof meta.capture === 'string' ? meta.capture : '',
          fps: meta && Number.isFinite(meta.fps) ? meta.fps : null,
          durationSeconds: meta && Number.isFinite(meta.durationSeconds) ? meta.durationSeconds : null,
          endedAt: meta && typeof meta.endedAt === 'string' ? meta.endedAt : null,
          warning: meta && typeof meta.warning === 'string' ? meta.warning : '',
        }
      })
      .sort((left, right) => right.modifiedAt.localeCompare(left.modifiedAt))
  } catch (error) {
    return []
  }
}

export function writeVideoRecordingMeta(record) {
  try {
    writeFileSync(join(VIDEO_REVIEWER_DIR, record.id + '.json'), JSON.stringify({
      id: record.id, capture: record.capture, fps: record.fps, durationSeconds: record.durationSeconds,
      startedAt: record.startedAt, endedAt: record.endedAt || null, sizeBytes: record.sizeBytes || 0,
      state: record.state, error: record.error || '', warning: record.warning || '', analysis: record.analysis || null,
    }, null, 2) + '\n')
  } catch (error) { /* the sidecar is advisory metadata; the MP4 remains the recording */ }
}

/**
 * Detect a capture that is almost entirely black. gdigrab captures the
 * displayable desktop; a window that is covered, minimized, or on a locked
 * desktop can record as black frames. The MP4 is kept, and the recording is
 * flagged so the app and the agent do not treat it as usable evidence.
 */
export async function analyzeVideoRecording(record, output) {
  try {
    const { stderr } = await execFileAsync(process.env.FFMPEG_PATH || 'ffmpeg', [
      '-hide_banner', '-nostats', '-i', output,
      '-vf', 'blackdetect=d=0.2:pix_th=0.10', '-an', '-f', 'null', '-',
    ], { windowsHide: true, maxBuffer: 1024 * 1024 })
    const durationMatch = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(stderr)
    const duration = durationMatch ? Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + parseFloat(durationMatch[3]) : 0
    let blackSeconds = 0
    for (const match of stderr.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)) {
      blackSeconds = Math.max(blackSeconds, Number(match[3]))
    }
    record.analysis = { durationSeconds: duration, blackSeconds }
    if (duration > 0 && blackSeconds >= duration * 0.9) {
      record.warning = 'Recording is almost entirely black. The target window may be covered by another window or not capturable with gdigrab. Keep the target window visible and in front, or record the full desktop (leave Window title empty).'
    }
  } catch (error) {
    record.analysis = { error: error instanceof Error ? error.message : String(error) }
  }
}

function initialVideoReviewsDocument() {
  return { version: 1, revision: 0, reviews: [] }
}

function normalizeVideoSurface(value) {
  const surface = String(value || '').toLowerCase()
  return surface === 'code' || surface === 'browser' || surface === 'desktop' ? surface : 'desktop'
}

function normalizeVideoVerdict(value) {
  const verdict = String(value || '').toLowerCase()
  return verdict === 'pass' || verdict === 'changes' || verdict === 'blocked' ? verdict : 'changes'
}

function normalizeVideoReviewer(value) {
  const reviewer = String(value || '').toLowerCase()
  return reviewer === 'desktop-agent' || reviewer === 'agent' ? 'desktop-agent' : 'owner'
}

export function validateVideoReviewsDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('video review document must be an object')
  if (raw.version !== 1) throw new Error('unsupported video review document version')
  if (!Number.isInteger(raw.revision) || raw.revision < 0) throw new Error('revision must be a non-negative integer')
  if (!Array.isArray(raw.reviews)) throw new Error('reviews must be an array')
  if (raw.reviews.length > 5000) throw new Error('too many video reviews')
  const reviews = raw.reviews.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('invalid video review')
    const id = String(entry.id || '').trim()
    const recordingId = String(entry.recordingId || '').trim()
    const recordingFile = String(entry.recordingFile || '').trim()
    const title = String(entry.title || '').trim()
    const findings = String(entry.findings || '').trim()
    if (!id || id.length > 100) throw new Error('invalid video review id')
    if (!recordingId || recordingId.length > 200) throw new Error('invalid video review recording')
    if (!/^[A-Za-z0-9._-]+\.mp4$/i.test(recordingFile)) throw new Error('invalid video review recording file')
    if (!title || title.length > 200) throw new Error('invalid video review title')
    if (!findings || findings.length > 20000) throw new Error('invalid video review findings')
    const createdAt = typeof entry.createdAt === 'string' && entry.createdAt ? entry.createdAt : new Date().toISOString()
    const timings = []
    if (entry.timings !== undefined && entry.timings !== null) {
      if (!Array.isArray(entry.timings)) throw new Error('video review timings must be an array')
      if (entry.timings.length > 100) throw new Error('too many video review timings')
      for (const timing of entry.timings) {
        if (!timing || typeof timing !== 'object' || Array.isArray(timing)) throw new Error('invalid video review timing')
        const atSeconds = Number(timing.atSeconds)
        const note = String(timing.note || '').trim()
        if (!Number.isFinite(atSeconds) || atSeconds < 0) throw new Error('invalid video review timing second')
        if (!note || note.length > 1000) throw new Error('invalid video review timing note')
        timings.push({ atSeconds, note })
      }
    }
    return {
      id, recordingId, recordingFile, title,
      surface: normalizeVideoSurface(entry.surface), findings, timings,
      verdict: normalizeVideoVerdict(entry.verdict), reviewer: normalizeVideoReviewer(entry.reviewer),
      createdAt, updatedAt: typeof entry.updatedAt === 'string' && entry.updatedAt ? entry.updatedAt : createdAt,
    }
  })
  return { version: 1, revision: raw.revision, reviews }
}

export function createVideoReviewStore() {
  const runtime = { domain: null, owned: false, opening: false, error: '', writeQueue: Promise.resolve() }
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateVideoReviewsDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.list = () => {
    const doc = runtime.document()
    return doc ? doc.reviews.slice() : []
  }
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateVideoReviewsDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateVideoReviewsDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      const spec = {
        name: VIDEO_REVIEWS_DOMAIN_NAME,
        version: 1,
        layout: 'single',
        global: { initial: initialVideoReviewsDocument(), schema },
        tables: {},
      }
      try {
        runtime.domain = await storageDomain.open(spec)
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(VIDEO_REVIEWS_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the Watchdog review ledger: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
    } finally {
      runtime.opening = false
    }
  }
  runtime.write = (build, expectedRevision) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) {
        const unavailable = new Error(runtime.error || 'The Watchdog review ledger is unavailable.')
        unavailable.status = 503
        throw unavailable
      }
      if (Number.isInteger(expectedRevision) && expectedRevision !== doc.revision) {
        const conflict = new Error('The review ledger changed since it was loaded; refresh and retry.')
        conflict.status = 409
        throw conflict
      }
      const next = validateVideoReviewsDocument({ version: 1, revision: doc.revision + 1, reviews: build(doc.reviews) })
      await runtime.domain.global.set(next)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.mutate = (review, expectedRevision) => runtime.write((reviews) => reviews.concat([review]), expectedRevision)
  runtime.update = (id, patch, expectedRevision) => runtime.write((reviews) => reviews.map((entry) => entry.id === id
    ? Object.assign({}, entry, patch, { id: entry.id, recordingId: entry.recordingId, recordingFile: entry.recordingFile, createdAt: entry.createdAt, updatedAt: new Date().toISOString() })
    : entry), expectedRevision)
  runtime.remove = (id, expectedRevision) => runtime.write((reviews) => reviews.filter((entry) => entry.id !== id), expectedRevision)
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

async function saveVideoReview(runtime, body) {
  const store = runtime.reviews
  if (!store || !store.document()) throw statusError(503, 'The Watchdog review ledger is unavailable.')
  const recordingId = String(body && body.recordingId ? body.recordingId : '').trim()
  const recordings = listVideoRecordings()
  const recording = recordingId
    ? recordings.find((entry) => entry.id === recordingId || entry.name === recordingId || entry.file === recordingId)
    : null
  if (!recording) throw statusError(400, 'A saved video recording is required to save a review.')
  const title = String(body && body.title ? body.title : '').trim()
  if (!title) throw statusError(400, 'A review title is required.')
  if (title.length > 200) throw statusError(400, 'Review title is too long.')
  const findings = String(body && body.findings ? body.findings : '').trim()
  if (!findings) throw statusError(400, 'Review findings are required.')
  if (findings.length > 20000) throw statusError(400, 'Review findings are too long.')
  const timings = []
  if (body && body.timings !== undefined && body.timings !== null) {
    if (!Array.isArray(body.timings)) throw statusError(400, 'Review timings must be an array.')
    if (body.timings.length > 100) throw statusError(400, 'Review timings are limited to 100 entries.')
    for (const timing of body.timings) {
      if (!timing || typeof timing !== 'object' || Array.isArray(timing)) throw statusError(400, 'Each review timing must have atSeconds and a note.')
      const atSeconds = Number(timing.atSeconds)
      const note = String(timing.note === undefined || timing.note === null ? '' : timing.note).trim()
      if (!Number.isFinite(atSeconds) || atSeconds < 0) throw statusError(400, 'Each review timing needs a non-negative atSeconds value.')
      if (!note || note.length > 1000) throw statusError(400, 'Each review timing needs a note of at most 1000 characters.')
      timings.push({ atSeconds, note })
    }
  }
  const now = new Date().toISOString()
  const review = {
    id: 'vr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    recordingId: recording.id,
    recordingFile: recording.file,
    title,
    surface: normalizeVideoSurface(body.surface),
    findings,
    timings,
    verdict: normalizeVideoVerdict(body.verdict),
    reviewer: normalizeVideoReviewer(body && body.reviewer),
    createdAt: now,
    updatedAt: now,
  }
  const next = await store.mutate(review, Number.isInteger(body && body.expectedRevision) ? body.expectedRevision : undefined)
  return { ok: true, review, revision: next.revision, reviews: next.reviews.slice().reverse() }
}

async function updateVideoReview(runtime, body) {
  const store = runtime.reviews
  if (!store || !store.document()) throw statusError(503, 'The Watchdog review ledger is unavailable.')
  const id = String(body && body.id ? body.id : '').trim()
  if (!id) throw statusError(400, 'A review id is required.')
  const existing = store.list().find((entry) => entry.id === id)
  if (!existing) throw statusError(404, 'Video review not found.')
  const title = body.title !== undefined ? String(body.title).trim() : existing.title
  const findings = body.findings !== undefined ? String(body.findings).trim() : existing.findings
  if (!title) throw statusError(400, 'A review title is required.')
  if (title.length > 200) throw statusError(400, 'Review title is too long.')
  if (!findings) throw statusError(400, 'Review findings are required.')
  if (findings.length > 20000) throw statusError(400, 'Review findings are too long.')
  const merged = {
    id: existing.id,
    recordingId: existing.recordingId,
    recordingFile: existing.recordingFile,
    title,
    surface: body.surface !== undefined ? normalizeVideoSurface(body.surface) : existing.surface,
    findings,
    timings: body.timings !== undefined ? body.timings : existing.timings,
    verdict: body.verdict !== undefined ? normalizeVideoVerdict(body.verdict) : existing.verdict,
    reviewer: normalizeVideoReviewer(body.reviewer),
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  }
  let review
  try {
    review = validateVideoReviewsDocument({ version: 1, revision: 0, reviews: [merged] }).reviews[0]
  } catch (error) {
    throw statusError(400, error instanceof Error ? error.message : String(error))
  }
  const next = await store.update(id, review, Number.isInteger(body.expectedRevision) ? body.expectedRevision : undefined)
  const updated = next.reviews.find((entry) => entry.id === id)
  return { ok: true, review: updated, revision: next.revision, reviews: next.reviews.slice().reverse() }
}

async function deleteVideoReview(runtime, body) {
  const store = runtime.reviews
  if (!store || !store.document()) throw statusError(503, 'The Watchdog review ledger is unavailable.')
  const id = String(body && body.id ? body.id : '').trim()
  if (!id) throw statusError(400, 'A review id is required.')
  const existing = store.list().find((entry) => entry.id === id)
  if (!existing) throw statusError(404, 'Video review not found.')
  const next = await store.remove(id, Number.isInteger(body.expectedRevision) ? body.expectedRevision : undefined)
  return { ok: true, deleted: id, revision: next.revision, reviews: next.reviews.slice().reverse() }
}

function createVideoReviewerRuntime() {
  const runtime = { child: null, current: null, reviews: null }
  const active = () => runtime.current && runtime.current.state === 'recording' ? runtime.current : null
  runtime.status = () => ({ recording: active(), current: runtime.current, totalRecordings: listVideoRecordings().length })
  runtime.start = async (input = {}) => {
    if (runtime.child) throw statusError(409, 'A recording is already running.')
    mkdirSync(VIDEO_REVIEWER_DIR, { recursive: true })
    const requestedDuration = Number(input.durationSeconds)
    const durationSeconds = Math.max(1, Math.min(300, Number.isFinite(requestedDuration) ? requestedDuration : 20))
    const requestedFps = Number(input.fps)
    const fps = Math.max(1, Math.min(30, Number.isFinite(requestedFps) ? requestedFps : 8))
    const windowTitle = input.windowTitle === undefined || input.windowTitle === null ? '' : String(input.windowTitle).trim()
    if (windowTitle && (/[\r\n]/.test(windowTitle) || windowTitle.length > 200)) throw statusError(400, 'windowTitle must be a single line of at most 200 characters.')
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const id = 'ui-review-' + stamp
    const name = id + '.mp4'
    const output = join(VIDEO_REVIEWER_DIR, name)
    const capture = windowTitle ? 'title=' + windowTitle : 'desktop'
    const args = [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'gdigrab', '-framerate', String(fps), '-t', String(durationSeconds), '-i', capture,
      '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output,
    ]
    const child = spawn(process.env.FFMPEG_PATH || 'ffmpeg', args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] })
    const record = {
      id, name, path: output, relativePath: name,
      mediaUrl: VIDEO_REVIEWER_MEDIA_ROUTE + '?file=' + encodeURIComponent(name),
      startedAt: new Date().toISOString(), durationSeconds, fps, capture, state: 'recording', error: '', pid: child.pid,
    }
    runtime.child = child
    runtime.current = record
    let stderr = ''
    child.stderr.on('data', (chunk) => { if (stderr.length < 4000) stderr += String(chunk) })
    child.on('error', (error) => {
      record.state = 'failed'
      record.error = error && error.code === 'ENOENT' ? 'ffmpeg was not found on PATH' : String(error && error.message ? error.message : error)
      if (runtime.child === child) runtime.child = null
    })
    child.on('exit', (code) => {
      if (runtime.child === child) runtime.child = null
      if (record.state !== 'failed') {
        record.state = code === 0 ? 'analyzing' : 'failed'
        if (code !== 0 && code !== null) record.error = stderr.trim().split(/\r?\n/).slice(-2).join(' ').slice(0, 500) || ('ffmpeg exited with code ' + code)
      }
      record.endedAt = new Date().toISOString()
      try { record.sizeBytes = statSync(output).size } catch (error) { record.sizeBytes = 0 }
      if (record.state === 'analyzing') {
        if (record.sizeBytes <= 0) {
          record.state = 'failed'
          record.error = record.error || 'Recording produced no video.'
          writeVideoRecordingMeta(record)
        } else {
          void analyzeVideoRecording(record, output).finally(() => {
            if (record.state === 'analyzing') record.state = 'completed'
            writeVideoRecordingMeta(record)
          })
        }
      } else {
        writeVideoRecordingMeta(record)
      }
    })
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 300))
    if (record.state === 'failed') throw statusError(500, record.error || 'ffmpeg failed to start')
    return { ok: true, recording: record, message: 'Recording started. Drive the UI with CUA or the desktop, then stop the recording or wait for its timer.' }
  }
  runtime.stop = async () => {
    const child = runtime.child
    if (!child || !runtime.current) return { ok: true, recording: null, message: 'No recording is running.' }
    const record = runtime.current
    try { child.stdin.write('q\n') } catch (error) { /* stdin may already be closed */ }
    const exited = new Promise((resolveExit) => {
      if (child.exitCode !== null || child.signalCode !== null) resolveExit()
      else child.once('exit', resolveExit)
    })
    const timedOut = new Promise((resolveTimeout) => setTimeout(() => resolveTimeout(false), 6000))
    const result = await Promise.race([exited.then(() => true), timedOut])
    if (!result) { try { child.kill() } catch (error) { /* already gone */ } }
    return { ok: true, recording: record, message: result ? 'Recording stopped.' : 'Recording stop timed out; ffmpeg was terminated.' }
  }
  runtime.list = () => ({ ok: true, recordings: listVideoRecordings() })
  runtime.review = async (input = {}) => {
    const recordings = listVideoRecordings()
    const target = input.id ? recordings.find((entry) => entry.id === input.id || entry.name === input.id || entry.file === input.id) : recordings[0]
    if (!target) throw statusError(404, 'No video recording was found to review.')
    let meta = { duration: null, width: null, height: null }
    try {
      const probe = await execFileAsync(process.env.FFPROBE_PATH || 'ffprobe', [
        '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', target.path,
      ], { timeout: 10000, windowsHide: true, maxBuffer: 1024 * 1024 })
      const parsed = JSON.parse(String(probe.stdout || '{}'))
      meta = {
        duration: Number(parsed.format && parsed.format.duration) || null,
        width: parsed.streams && parsed.streams[0] ? Number(parsed.streams[0].width) || null : null,
        height: parsed.streams && parsed.streams[0] ? Number(parsed.streams[0].height) || null : null,
      }
    } catch (error) { /* metadata stays unknown */ }
    const reviewDir = join(VIDEO_REVIEWER_DIR, 'reviews', target.id)
    mkdirSync(reviewDir, { recursive: true })
    const duration = meta.duration && meta.duration > 0 ? meta.duration : 10
    const interval = Math.max(1, Math.ceil(duration / 12))
    const contactPath = join(reviewDir, 'contact.png')
    const framePattern = join(reviewDir, 'frame-%02d.png')
    await execFileAsync(process.env.FFMPEG_PATH || 'ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error', '-i', target.path,
      '-vf', 'fps=1/' + interval + ',scale=640:-1,tile=4x3:padding=4:margin=4', '-frames:v', '1', contactPath,
    ], { timeout: 30000, windowsHide: true, maxBuffer: 1024 * 1024 })
    await execFileAsync(process.env.FFMPEG_PATH || 'ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error', '-i', target.path,
      '-vf', 'fps=1/' + interval + ',scale=960:-1', framePattern,
    ], { timeout: 60000, windowsHide: true, maxBuffer: 1024 * 1024 })
    const frameNames = readdirSync(reviewDir).filter((name) => /^frame-\d+\.png$/i.test(name)).sort()
    const reviewRelative = 'reviews/' + target.id + '/'
    return {
      ok: true,
      video: target,
      durationSeconds: meta.duration,
      width: meta.width,
      height: meta.height,
      intervalSeconds: interval,
      contactSheet: {
        file: reviewRelative + 'contact.png', path: contactPath,
        mediaUrl: VIDEO_REVIEWER_MEDIA_ROUTE + '?file=' + encodeURIComponent(reviewRelative + 'contact.png'),
      },
      frames: frameNames.map((name, index) => ({
        index, atSeconds: index * interval, file: reviewRelative + name, path: join(reviewDir, name),
        mediaUrl: VIDEO_REVIEWER_MEDIA_ROUTE + '?file=' + encodeURIComponent(reviewRelative + name),
      })),
      note: 'Inspect the contact sheet and individual frames visually. Frame timestamps are approximate ' + interval + 's intervals.',
    }
  }
  runtime.cleanup = async () => {
    const child = runtime.child
    if (!child) return
    try { child.stdin.write('q\n') } catch (error) { /* ignore */ }
    try { child.kill() } catch (error) { /* ignore */ }
    runtime.child = null
  }
  runtime.execute = async (args) => {
    const action = String(args && args.action ? args.action : '').trim().toLowerCase()
    if (action === 'start') return await runtime.start(args)
    if (action === 'stop') return await runtime.stop()
    if (action === 'status') return { ok: true, status: runtime.status() }
    if (action === 'list') return runtime.list()
    if (action === 'review') return await runtime.review(args)
    if (action === 'save_review') return await saveVideoReview(runtime, args)
    if (action === 'update_review') return await updateVideoReview(runtime, args)
    if (action === 'delete_review') return await deleteVideoReview(runtime, args)
    if (action === 'list_reviews') {
      return { ok: true, available: Boolean(runtime.reviews && runtime.reviews.document()), reviews: runtime.reviews ? runtime.reviews.list().slice().reverse() : [] }
    }
    if (action === 'get_review') {
      const id = String(args && args.id ? args.id : '').trim()
      const review = runtime.reviews ? runtime.reviews.list().find((entry) => entry.id === id) : null
      if (!review) throw statusError(404, 'Video review not found.')
      return { ok: true, review }
    }
    throw statusError(400, 'Unknown video_reviewer action. Use start, stop, status, list, review, save_review, update_review, delete_review, list_reviews, or get_review.')
  }
  return runtime
}

async function handleVideoReviewerAction(runtime, body) {
  const action = String(body && body.action ? body.action : '').trim().toLowerCase()
  if (action === 'start') return await runtime.start(body)
  if (action === 'stop') return await runtime.stop()
  if (action === 'review') return await runtime.review(body)
  if (action === 'list') return runtime.list()
  if (action === 'status') return { ok: true, status: runtime.status() }
  if (action === 'save_review') return await saveVideoReview(runtime, body)
  if (action === 'update_review') return await updateVideoReview(runtime, body)
  if (action === 'delete_review') return await deleteVideoReview(runtime, body)
  if (action === 'list_reviews') {
    return { ok: true, available: Boolean(runtime.reviews && runtime.reviews.document()), reviews: runtime.reviews ? runtime.reviews.list().slice().reverse() : [] }
  }
  if (action === 'get_review') {
    const id = String(body && body.id ? body.id : '').trim()
    const review = runtime.reviews ? runtime.reviews.list().find((entry) => entry.id === id) : null
    if (!review) throw statusError(404, 'Video review not found.')
    return { ok: true, review }
  }
  throw statusError(400, 'Unknown video reviewer action. Use start, stop, status, list, review, save_review, update_review, delete_review, list_reviews, or get_review.')
}

function handleVideoReviewerMedia(request) {
  const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
  if (method !== 'GET' && method !== 'HEAD') return new Response('Method not allowed', { status: 405 })
  const url = new URL(request.url, 'http://127.0.0.1')
  const found = videoReviewerFile(url.searchParams.get('file') || '')
  if (!found) return new Response('Not found', { status: 404 })
  const info = statSync(found.full)
  const extension = extname(found.full).toLowerCase()
  const type = extension === '.mp4' ? 'video/mp4' : extension === '.png' ? 'image/png' : extension === '.jpg' || extension === '.jpeg' ? 'image/jpeg' : 'application/octet-stream'
  const range = request.headers && typeof request.headers.get === 'function' ? request.headers.get('range') : null
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim())
    if (match) {
      let start = match[1] ? Number(match[1]) : 0
      let end = match[2] ? Number(match[2]) : info.size - 1
      if (!Number.isFinite(start) || start < 0) start = 0
      if (!Number.isFinite(end) || end >= info.size) end = info.size - 1
      if (start > end) return new Response(null, { status: 416, headers: { 'content-range': 'bytes */' + info.size } })
      const length = end - start + 1
      const data = readFileSync(found.full).subarray(start, end + 1)
      return new Response(method === 'HEAD' ? null : data, {
        status: 206,
        headers: {
          'content-type': type, 'content-length': String(length),
          'content-range': 'bytes ' + start + '-' + end + '/' + info.size,
          'accept-ranges': 'bytes', 'cache-control': 'no-store',
        },
      })
    }
  }
  const data = readFileSync(found.full)
  return new Response(method === 'HEAD' ? null : data, {
    status: 200,
    headers: { 'content-type': type, 'content-length': String(data.length), 'accept-ranges': 'bytes', 'cache-control': 'no-store' },
  })
}

function createPolicyRuntime() {
  const runtime = {
    domain: null,
    owned: false,
    opening: false,
    error: '',
    writeQueue: Promise.resolve(),
  }
  runtime.document = () => policyDocumentOf(runtime)
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validatePolicyDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validatePolicyDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      const spec = {
        name: POLICY_DOMAIN_NAME,
        version: 1,
        layout: 'single',
        global: { initial: initialPolicyDocument(), schema },
        tables: {},
      }
      try {
        runtime.domain = await storageDomain.open(spec)
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(POLICY_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the permissions store: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
      try { runtime.document() } catch (error) { /* validation is repeated on every read */ }
    } finally {
      runtime.opening = false
    }
  }
  runtime.mutate = (change, expectedRevision) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) throw new Error(runtime.error || 'The permissions store is unavailable.')
      if (Number.isInteger(expectedRevision) && expectedRevision !== doc.revision) {
        const conflict = new Error('Permissions changed since they were loaded; refresh and retry.')
        conflict.status = 409
        throw conflict
      }
      const next = applyPolicyRuleChange(doc, change)
      await runtime.domain.global.set(next)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

function liveAgentsForPolicy(ctx) {
  const agents = hostService(ctx, 'agents')
  let list = []
  try { list = agents && typeof agents.list === 'function' ? agents.list() : [] } catch (error) { list = [] }
  const presets = hostService(ctx, 'agentPresets')
  const workingDirectory = hostService(ctx, 'workingDirectory')
  const out = []
  for (const agent of Array.isArray(list) ? list : []) {
    const session = agent && agent.session ? agent.session : null
    const id = agent && typeof agent.id === 'string' ? agent.id : session && typeof session.id === 'string' ? session.id : null
    if (!id) continue
    let preset = null
    let cwd = null
    try { preset = presets && typeof presets.presetForSession === 'function' ? presets.presetForSession(session) : null } catch (error) { preset = null }
    try { cwd = workingDirectory && typeof workingDirectory.get === 'function' ? workingDirectory.get(session) : null } catch (error) { cwd = null }
    out.push({
      id,
      status: agent && typeof agent.status === 'string' ? agent.status : 'unknown',
      preset: typeof preset === 'string' ? preset : null,
      cwd: typeof cwd === 'string' && cwd ? cwd.split(/[\\/]/).filter(Boolean).pop() || null : null,
    })
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

function collectPermissionsSnapshot(ctx, runtime) {
  const doc = runtime.document()
  const guardInstalled = typeof runtime.guardDispose === 'function'
  const toolRegistry = hostService(ctx, 'tools')
  let allTools = []
  try { allTools = toolRegistry && typeof toolRegistry.getAll === 'function' ? toolRegistry.getAll() : [] } catch (error) { allTools = [] }
  const tools = []
  const seen = new Set()
  for (const tool of Array.isArray(allTools) ? allTools : []) {
    const name = tool && typeof tool.name === 'string' ? tool.name : ''
    if (!name || seen.has(name)) continue
    seen.add(name)
    tools.push({ name, server: mcpServerOfTool(name) })
  }
  tools.sort((a, b) => a.name.localeCompare(b.name))
  const groups = collectMcpToolGroups(ctx)
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    available: !!doc && guardInstalled,
    stored: !!doc,
    enforced: guardInstalled,
    error: runtime.error || (guardInstalled ? null : 'DSH tool guard is unavailable; permissions cannot be enforced.'),
    policy: doc || initialPolicyDocument(),
    liveAgents: liveAgentsForPolicy(ctx),
    tools,
    mcpServers: Array.from(groups.values()).map((group) => ({ name: group.name, toolCount: group.toolCount })).sort((a, b) => a.name.localeCompare(b.name)),
  }
}

async function collectWatchdogConnectionsStatus(ctx, connectionRuntime = null) {
  let activation = null
  try {
    const host = typeof ctx.get === 'function' ? ctx.get('watchdogAdminHost') : null
    if (host && typeof host.activationStatus === 'function') activation = safeActivationStatus(await host.activationStatus())
  } catch (error) { activation = null }
  const credentials = await describeCredentialReadiness(ctx)
  const providers = activation
    ? [
        { id: 'cloudflare', labelKey: 'watchdog.activationCloudflare', on: activation.cloudflare, credentials: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'] },
        { id: 'github', labelKey: 'watchdog.activationGithub', on: activation.github, credentials: ['GITHUB_PUBLISH_TOKEN', 'GITHUB_PAT'] },
        { id: 'findings', labelKey: 'watchdog.activationFindings', on: activation.findings, credentials: ['HOST_TOKEN', 'FINDINGS_TOKEN'] },
        { id: 'runner', labelKey: 'watchdog.activationRunner', on: activation.runner, credentials: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'] },
        { id: 'approvals', labelKey: 'watchdog.activationApprovals', on: activation.approvalRouting || activation.ownerApprovalSurface, credentials: [] },
      ]
    : []
  const servers = new Map()
  const managerViews = []
  try {
    const manager = typeof ctx.get === 'function' ? ctx.get('mcpManager') : null
    const list = manager && typeof manager.list === 'function' ? manager.list() : []
    for (const view of Array.isArray(list) ? list : []) {
      managerViews.push(view)
      const safe = safeMcpStatus(view)
      servers.set(safe.name, { name: safe.name, state: safe.state, toolCount: safe.toolCount, reason: safe.reason, registered: safe.registered, origin: 'manager' })
    }
  } catch (error) { /* manager unavailable */ }
  for (const group of collectMcpToolGroups(ctx).values()) {
    const existing = servers.get(group.name)
    if (existing) {
      if (!existing.toolCount) existing.toolCount = group.toolCount
      if (!existing.state || existing.state === 'unknown') existing.state = 'connected'
    } else {
      servers.set(group.name, group)
    }
  }
  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    activation,
    providers,
    credentials,
    mcpServers: Array.from(servers.values()).sort((a, b) => a.name.localeCompare(b.name)),
    connectors: connectionRuntime
      ? connectionRuntime.snapshot(managerViews)
      : { available: false, reason: 'Staged connections are unavailable.', revision: null, servers: [] },
  }
}

function statusError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function managerListOf(runtime) {
  try {
    return runtime && runtime.mcpManager && typeof runtime.mcpManager.list === 'function' ? runtime.mcpManager.list() : []
  } catch (error) { return [] }
}

async function handleConnectionsAction(ctx, body, connectionRuntime) {
  if (!connectionRuntime || !connectionRuntime.document()) {
    throw statusError(503, (connectionRuntime && connectionRuntime.error) || 'The staged connections store is unavailable.')
  }
  const action = body && typeof body.action === 'string' ? body.action : ''
  const expectedRevision = Number.isInteger(body && body.revision) ? body.revision : undefined
  if (action === 'save') {
    let connection
    try {
      connection = buildStoredConnection(body.draft)
    } catch (error) {
      throw statusError(400, error instanceof Error ? error.message : String(error))
    }
    try {
      await connectionRuntime.applyChange({ action: 'save', connection, enable: body.mode === 'enable' }, expectedRevision)
    } catch (error) {
      if (error && error.status) throw error
      throw statusError(400, error instanceof Error ? error.message : String(error))
    }
    return { ok: true, action: 'save', warning: null, connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)) }
  }
  if (action === 'enable' || action === 'disable' || action === 'remove') {
    const name = typeof body.id === 'string' ? body.id : ''
    if (!name) throw statusError(400, 'A connection name is required.')
    if (!CONNECTION_NAME_PATTERN.test(name)) throw statusError(400, 'Invalid connection name.')
    try {
      await connectionRuntime.applyChange({ action, name }, expectedRevision)
    } catch (error) {
      if (error && error.status) throw error
      throw statusError(400, error instanceof Error ? error.message : String(error))
    }
    return { ok: true, action, warning: null, connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)) }
  }
  if (action === 'authorize' || action === 'sign_out' || action === 'probe') {
    const name = typeof body.id === 'string' ? body.id : ''
    if (!name) throw statusError(400, 'A connection name is required.')
    if (!CONNECTION_NAME_PATTERN.test(name)) throw statusError(400, 'Invalid connection name.')
    const doc = connectionRuntime.document()
    if (!doc.connections[name]) throw statusError(404, 'The connection was not found.')
    const manager = connectionRuntime.mcpManager
    if (!manager) throw statusError(503, 'DSH MCP manager is unavailable.')
    try {
      if (action === 'authorize') {
        if (typeof manager.startAuthorization !== 'function') throw new Error('OAuth authorization is unavailable in this DSH runtime.')
        const authorization = await manager.startAuthorization(name)
        return { ok: true, action, authorization, warning: null, connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)) }
      }
      if (action === 'sign_out') {
        if (typeof manager.signOut !== 'function') throw new Error('OAuth sign-out is unavailable in this DSH runtime.')
        await manager.signOut(name)
        return { ok: true, action, warning: null, connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)) }
      }
      if (typeof manager.probe !== 'function') throw new Error('Connection probing is unavailable in this DSH runtime.')
      const probe = await manager.probe(name)
      return { ok: true, action, probe, warning: null, connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)) }
    } catch (error) {
      if (error && error.status) throw error
      throw statusError(400, error instanceof Error ? error.message : String(error))
    }
  }
  throw statusError(400, 'Unknown connection action.')
}

function activeProfileAccount(doc) {
  if (!doc || !doc.activeAccountId) return null
  return doc.accounts.find((account) => account.id === doc.activeAccountId) || null
}

/**
 * Local front-door profile store and onboarding state machine.
 *
 * The local preview deliberately does not send SMS, issue Cloudflare AI
 * Gateway tokens, or meter requests. OTP challenges live in memory for a
 * short window; only the account ledger is durable (DSH storage domain
 * aios_profiles). The UI labels these boundaries.
 */
export function createProfilesRuntime(options = {}) {
  const runtime = { domain: null, owned: false, opening: false, error: '', writeQueue: Promise.resolve(), challenges: new Map(), pendingSetup: null }
  runtime.verifier = options && options.verifier ? options.verifier : null
  runtime.workspaceRegistry = options && options.workspaceRegistry ? options.workspaceRegistry : null
  runtime.workspaceRoot = options && options.workspaceRoot ? String(options.workspaceRoot) : defaultProfileWorkspaceRoot()
  runtime.workspaceQueue = Promise.resolve()
  runtime.smsConfigured = Boolean(runtime.verifier && runtime.verifier.configured !== false)
  runtime.verificationRoute = runtime.verifier && runtime.verifier.baseUrl ? runtime.verifier.baseUrl : null
  runtime.document = () => {
    if (!runtime.domain) return null
    try { return validateProfilesDocument(runtime.domain.global.get()) } catch (error) { return null }
  }
  runtime.open = async (ctx) => {
    if (runtime.domain || runtime.opening) return
    runtime.opening = true
    try {
      const storageDomain = hostService(ctx, 'storageDomain')
      if (!storageDomain || typeof storageDomain.open !== 'function') {
        runtime.error = 'DSH storage domain service is unavailable.'
        return
      }
      const schema = {
        parse(raw) { return validateProfilesDocument(raw) },
        safeParse(raw) {
          try { return { success: true, data: validateProfilesDocument(raw) } } catch (error) { return { success: false, error } }
        },
      }
      try {
        runtime.domain = await storageDomain.open({
          name: PROFILE_DOMAIN_NAME, version: PROFILE_DOCUMENT_VERSION, layout: 'single',
          global: { initial: initialProfilesDocument(), schema }, tables: {},
        })
        runtime.owned = true
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const alreadyOpen = error && (error.code === 'already-open' || /already open/i.test(message))
        const existing = alreadyOpen && typeof storageDomain.get === 'function' ? storageDomain.get(PROFILE_DOMAIN_NAME) : null
        if (!existing) {
          runtime.error = 'Could not open the local profile store: ' + message
          return
        }
        runtime.domain = existing
        runtime.owned = false
      }
    } finally {
      runtime.opening = false
    }
  }
  runtime.mutate = (build) => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
      const draft = build(doc)
      const next = validateProfilesDocument({
        version: PROFILE_DOCUMENT_VERSION, revision: doc.revision + 1,
        activeAccountId: draft.activeAccountId, accounts: draft.accounts, groups: draft.groups,
        machine: draft.machine !== undefined ? draft.machine : doc.machine,
      })
      await runtime.domain.global.set(next)
      return next
    }
    const result = runtime.writeQueue.then(run, run)
    runtime.writeQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.pruneChallenges = () => {
    const now = Date.now()
    for (const [id, challenge] of runtime.challenges) {
      if (challenge.expiresAt <= now) runtime.challenges.delete(id)
    }
    if (runtime.challenges.size > 50) {
      for (const id of Array.from(runtime.challenges.keys()).slice(0, runtime.challenges.size - 50)) runtime.challenges.delete(id)
    }
  }
  runtime.rememberChallenge = (phone, purpose, accountId, expiresInSeconds) => {
    runtime.pruneChallenges()
    const challengeId = 'otp_' + generateSetupToken().replace(/^setup_/, '') + Date.now().toString(36)
    const ttl = Number.isFinite(expiresInSeconds) && expiresInSeconds > 0 ? Math.min(expiresInSeconds, 3600) : PROFILE_OTP_TTL_SECONDS
    const expiresAt = Date.now() + ttl * 1000
    runtime.challenges.set(challengeId, {
      phone, purpose, accountId: accountId || null, attempts: 0, expiresAt,
    })
    return { challengeId, expiresAt: new Date(expiresAt).toISOString(), expiresInSeconds: ttl }
  }
  runtime.snapshot = (doc) => {
    const current = doc || runtime.document()
    if (!current) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const active = activeProfileAccount(current)
    const canManageAccounts = Boolean(active && active.role === 'admin')
    const machine = current.machine ? {
      machineId: current.machine.machineId,
      platform: current.machine.platform,
      arch: current.machine.arch,
      firstRecordedAt: current.machine.firstRecordedAt,
      lastRecordedAt: current.machine.lastRecordedAt,
      resourceGateSchema: current.machine.resourceReport && current.machine.resourceReport.schema ? current.machine.resourceReport.schema : null,
      gateStatus: current.machine.resourceReport && current.machine.resourceReport.gate ? current.machine.resourceReport.gate.status : null,
      networkRecorded: Boolean(current.machine.resourceReport && current.machine.resourceReport.network && current.machine.resourceReport.network.available),
      note: 'Machine resource report (hardware, systems, models and local network identity) is recorded in the local user profile; raw MAC/IP/gateway/subnet are not echoed in this snapshot.',
    } : null
    return {
      ok: true, preview: true, version: PROFILE_DOCUMENT_VERSION, revision: current.revision,
      smsConfigured: runtime.smsConfigured,
      verification: {
        provider: runtime.verifier && runtime.verifier.provider ? runtime.verifier.provider : 'twilio-verify',
        configured: runtime.smsConfigured,
        route: runtime.verificationRoute,
      },
      gateway: {
        provider: 'cloudflare-ai-gateway', connected: false,
        note: 'Cloudflare AI Gateway is the intended upstream. This local preview does not issue gateway tokens or meter requests.',
      },
      account: active ? publicProfileAccount(active) : null,
      activeAccountId: current.activeAccountId,
      canManageAccounts,
      accounts: canManageAccounts ? current.accounts.map(publicProfileAccount) : [],
      groups: canManageAccounts ? current.groups.map(publicProfileGroup) : [],
      machine,
      roles: PROFILE_ROLES,
      hasAccounts: current.accounts.length > 0,
      plans: {
        free: { label: 'Free', requestLimit: PROFILE_FREE_REQUEST_LIMIT, maxDesktops: PROFILE_FREE_MAX_DESKTOPS },
        paid: { label: 'Paid', requestLimit: null, maxDesktops: PROFILE_PAID_MAX_DESKTOPS, available: false },
      },
    }
  }
  runtime.recordMachineResourceReport = async (report) => {
    if (!report || typeof report !== 'object' || Array.isArray(report)) throw statusError(400, 'A resource gate report is required.')
    const current = runtime.document()
    if (!current) throw statusError(503, runtime.error || 'The local profile store is unavailable, so the machine resource report could not be recorded.')
    const existing = current.machine || null
    const nextMachine = buildMachineProfile(existing, report)
    if (existing && existing.lastRecordedAt === nextMachine.lastRecordedAt && existing.resourceReport && existing.resourceReport.observedAt === report.observedAt && existing.resourceReport.schema === report.schema) {
      return current
    }
    return await runtime.mutate((doc) => Object.assign({}, doc, { machine: nextMachine }))
  }

  runtime.sendOtp = async (input) => {
    const mode = String(input && (input.mode || input.purpose) || 'signup').trim().toLowerCase() === 'login' ? 'login' : 'signup'
    const phone = normalizeUsPhone(input && input.phone)
    if (!phone.ok) throw statusError(400, phone.error)
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const existing = doc.accounts.find((account) => account.phone === phone.e164) || null
    if (mode === 'login' && !existing) throw statusError(404, 'No local account was found for that number. Create a free account first.')
    if (mode === 'login' && existing && existing.disabled) throw statusError(403, 'This account is disabled. Ask an administrator to enable it.')
    if (mode === 'signup' && existing) throw statusError(409, 'This number already has an account. Choose Login to continue.')
    if (!runtime.verifier) throw statusError(503, 'SMS verification is not available yet.')
    if (!runtime.smsConfigured) throw statusError(503, 'SMS verification is not configured.')
    let started
    try { started = await runtime.verifier.start(phone.e164) } catch (error) { started = { ok: false, status: 0, error: 'The verification service is unreachable. Check your connection and try again.' } }
    if (!started || started.ok !== true) {
      const upstream = started && Number.isInteger(started.status) ? started.status : 0
      const status = upstream === 429 ? 429 : upstream === 503 ? 503 : upstream === 400 ? 400 : 502
      throw statusError(status, started && started.error ? started.error : 'The verification service could not send a code. Please try again.')
    }
    const challenge = runtime.rememberChallenge(phone.e164, mode, existing ? existing.id : null, started.expiresInSeconds)
    return {
      ok: true, mode, phone: phone.e164, formattedPhone: phone.formatted,
      delivery: 'sms', smsSent: true, expiresInSeconds: challenge.expiresInSeconds,
      message: 'Verification code sent by SMS.', challengeId: challenge.challengeId, expiresAt: challenge.expiresAt,
    }
  }
  runtime.verifyOtp = async (input) => {
    const challengeId = String(input && input.challengeId || '').trim()
    const code = String(input && input.code || '').trim()
    const challenge = runtime.challenges.get(challengeId)
    if (!challenge || challenge.expiresAt <= Date.now()) {
      runtime.challenges.delete(challengeId)
      throw statusError(400, 'That verification code has expired. Send a new code.')
    }
    if (challenge.attempts >= PROFILE_OTP_MAX_ATTEMPTS) {
      runtime.challenges.delete(challengeId)
      throw statusError(429, 'Too many attempts. Send a new code.')
    }
    if (!/^\d{6}$/.test(code)) {
      challenge.attempts += 1
      if (challenge.attempts >= PROFILE_OTP_MAX_ATTEMPTS) runtime.challenges.delete(challengeId)
      throw statusError(400, 'Enter the 6-digit verification code.')
    }
    // Reserve this attempt before awaiting the verifier so parallel guesses
    // cannot all observe the same pre-await attempt count.
    challenge.attempts += 1
    if (challenge.attempts > PROFILE_OTP_MAX_ATTEMPTS) {
      runtime.challenges.delete(challengeId)
      throw statusError(429, 'Too many attempts. Send a new code.')
    }
    let checked
    try { checked = await runtime.verifier.check(challenge.phone, code) } catch (error) { checked = { ok: false, status: 0, error: 'The verification service is unreachable. Check your connection and try again.' } }
    if (!checked || checked.ok !== true) {
      if (challenge.attempts >= PROFILE_OTP_MAX_ATTEMPTS) runtime.challenges.delete(challengeId)
      throw statusError(checked && checked.status === 429 ? 429 : 400, checked && checked.error ? checked.error : 'That verification code is not correct.')
    }
    runtime.challenges.delete(challengeId)
    if (challenge.purpose === 'login') {
      const doc = runtime.document()
      if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
      const existing = doc.accounts.find((account) => account.id === challenge.accountId && account.phone === challenge.phone)
      if (!existing) throw statusError(404, 'No local account was found for that number.')
      if (existing.disabled) throw statusError(403, 'This account is disabled. Ask an administrator to enable it.')
      let verified = existing
      if (!existing.phoneVerifiedAt || existing.pendingInvite) {
        const now = new Date().toISOString()
        const savedLogin = await runtime.mutate((current) => ({
          ...current,
          accounts: current.accounts.map((account) => account.id === existing.id
            ? { ...account, phoneVerifiedAt: now, pendingInvite: false, updatedAt: now }
            : account),
        }))
        verified = savedLogin.accounts.find((account) => account.id === existing.id) || existing
      }
      if (!verified.profileComplete) {
        const setupToken = generateSetupToken()
        runtime.pendingSetup = { accountId: verified.id, token: setupToken, expiresAt: Date.now() + 30 * 60 * 1000 }
        return { ok: true, next: 'profile', account: publicProfileAccount(verified), apiKey: verified.apiKey, setupToken }
      }
      const saved = await runtime.mutate((current) => ({ ...current, activeAccountId: verified.id }))
      const active = saved.accounts.find((account) => account.id === verified.id)
      return { ok: true, next: active.onboardedAt ? 'desktop' : 'welcome', account: publicProfileAccount(active), state: runtime.snapshot(saved) }
    }
    const now = new Date().toISOString()
    let created = null
    const saved = await runtime.mutate((current) => {
      const existing = current.accounts.find((account) => account.phone === challenge.phone)
      if (existing) { created = existing; return { ...current } }
      created = {
        id: generateProfileId(), role: current.accounts.length === 0 ? 'admin' : 'user', plan: 'free', phone: challenge.phone, phoneVerifiedAt: now,
        apiKey: generateProfileApiKey(), firstName: '', lastName: '', email: '', profileComplete: false,
        desktops: [{ id: 'desktop-1', name: 'User 1' }], createdAt: now, updatedAt: now, createdBy: 'self-signup',
        disabled: false, pendingInvite: false, webProfile: null, activatedAt: null, onboardedAt: null,
      }
      return { ...current, accounts: current.accounts.concat([created]) }
    })
    const setupToken = generateSetupToken()
    runtime.pendingSetup = { accountId: created.id, token: setupToken, expiresAt: Date.now() + 30 * 60 * 1000 }
    return { ok: true, next: 'profile', account: publicProfileAccount(created), apiKey: created.apiKey, setupToken, state: runtime.snapshot(saved) }
  }
  runtime.activateProfile = async (input) => {
    const pending = runtime.pendingSetup
    if (!pending || pending.token !== String(input && input.setupToken || '') || pending.expiresAt <= Date.now()) {
      throw statusError(400, 'Your profile setup session has expired. Verify your phone number again.')
    }
    const contact = validateProfileContact(input)
    if (!contact.ok) throw statusError(400, contact.error)
    const now = new Date().toISOString()
    const saved = await runtime.mutate((doc) => {
      const target = doc.accounts.find((account) => account.id === pending.accountId)
      if (!target) throw statusError(404, 'The account could not be found.')
      return {
        ...doc, activeAccountId: pending.accountId,
        accounts: doc.accounts.map((account) => account.id === pending.accountId
          ? { ...account, firstName: contact.firstName, lastName: contact.lastName, email: contact.email, profileComplete: true, activatedAt: account.activatedAt || now, updatedAt: now }
          : account),
      }
    })
    runtime.pendingSetup = null
    const active = saved.accounts.find((account) => account.id === pending.accountId)
    return { ok: true, next: 'welcome', account: publicProfileAccount(active), state: runtime.snapshot(saved) }
  }
  runtime.updateProfile = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const active = activeProfileAccount(doc)
    if (!active) throw statusError(401, 'Sign in to update your profile.')
    const contact = validateProfileContact(input)
    if (!contact.ok) throw statusError(400, contact.error)
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === active.id ? { ...account, ...contact, updatedAt: now } : account),
    }))
    const updated = saved.accounts.find((account) => account.id === active.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.completeOnboarding = async () => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const active = activeProfileAccount(doc)
    if (!active) throw statusError(401, 'Sign in to finish onboarding.')
    if (active.onboardedAt) return { ok: true, account: publicProfileAccount(active), state: runtime.snapshot(doc) }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === active.id ? { ...account, onboardedAt: now, updatedAt: now } : account),
    }))
    const updated = saved.accounts.find((account) => account.id === active.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  // Each local profile owns a separate DSH workspace and only sessions that belong
  // to that workspace are shown in the profile's desktop. This is a scope guard in
  // one owner DSH process, not OS-level isolation between people.
  runtime.ensureWorkspace = () => {
    const run = async () => {
      const doc = runtime.document()
      if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
      const active = activeProfileAccount(doc)
      if (!active) throw statusError(401, 'Sign in to set up your profile workspace.')
      if (!active.profileComplete) throw statusError(400, 'Complete your profile before setting up a conversation workspace.')
      if (active.workspaceId) {
        return {
          ok: true, account: publicProfileAccount(active), workspaceId: active.workspaceId,
          workspacePath: active.workspacePath || null, state: runtime.snapshot(doc),
        }
      }
      const registry = runtime.workspaceRegistry
      if (!registry || typeof registry.create !== 'function' || typeof registry.resolveByPath !== 'function') {
        throw statusError(503, 'The DSH workspace service is unavailable, so this profile has no conversation workspace yet.')
      }
      const workspacePath = join(runtime.workspaceRoot, active.id)
      try { mkdirSync(workspacePath, { recursive: true }) } catch (error) {
        throw statusError(500, 'Could not create the profile workspace directory: ' + (error instanceof Error ? error.message : String(error)))
      }
      // The worktree pool is self-ignoring. Existing pools keep their files;
      // only the process that creates the pool writes the `.gitignore` file.
      try {
        mkdirSync(runtime.workspaceRoot, { recursive: true })
        const poolIgnore = join(runtime.workspaceRoot, '.gitignore')
        if (!existsSync(poolIgnore)) writeFileSync(poolIgnore, '*\n', { flag: 'wx' })
      } catch (error) {
        throw statusError(500, 'Could not prepare the worktree pool: ' + (error instanceof Error ? error.message : String(error)))
      }
      let workspace
      try {
        workspace = await registry.resolveByPath(workspacePath)
        if (!workspace) {
          const displayName = [active.firstName, active.lastName].filter(Boolean).join(' ') || active.id
          workspace = await registry.create(workspacePath, 'AI OS Profile — ' + displayName)
        }
      } catch (error) {
        throw statusError(500, 'Could not register the profile workspace: ' + (error instanceof Error ? error.message : String(error)))
      }
      const workspaceId = workspace && workspace.id ? String(workspace.id) : ''
      if (!workspaceId) throw statusError(500, 'The DSH workspace service returned no workspace id.')
      const now = new Date().toISOString()
      const saved = await runtime.mutate((current) => ({
        ...current,
        accounts: current.accounts.map((account) => account.id === active.id
          ? { ...account, workspaceId, workspacePath, updatedAt: now }
          : account),
      }))
      const updated = saved.accounts.find((account) => account.id === active.id)
      return {
        ok: true, account: publicProfileAccount(updated), workspaceId, workspacePath,
        state: runtime.snapshot(saved),
      }
    }
    const result = runtime.workspaceQueue.then(run, run)
    runtime.workspaceQueue = result.then(() => undefined, () => undefined)
    return result
  }
  runtime.logout = async () => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    if (!doc.activeAccountId) return { ok: true, ...runtime.snapshot(doc) }
    const saved = await runtime.mutate((current) => ({ ...current, activeAccountId: null }))
    runtime.pendingSetup = null
    return { ok: true, ...runtime.snapshot(saved) }
  }
  runtime.reset = async (input) => {
    if (!input || input.confirm !== 'reset') throw statusError(400, 'Confirm the local reset with confirm: "reset".')
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    runtime.adminActor(doc)
    runtime.challenges.clear()
    runtime.pendingSetup = null
    const saved = await runtime.mutate(() => ({ activeAccountId: null, accounts: [] }))
    return { ok: true, ...runtime.snapshot(saved) }
  }
  runtime.adminActor = (doc) => {
    const active = activeProfileAccount(doc)
    if (!active) throw statusError(401, 'Sign in as an administrator to manage users.')
    if (active.role !== 'admin') throw statusError(403, 'Only an administrator can manage users.')
    return active
  }
  runtime.createUser = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const actor = runtime.adminActor(doc)
    const contact = validateProfileContact(input)
    if (!contact.ok) throw statusError(400, contact.error)
    const phone = normalizeUsPhone(input && input.phone)
    if (!phone.ok) throw statusError(400, phone.error)
    const role = String(input && input.role || 'user').trim().toLowerCase()
    if (!PROFILE_ROLES.includes(role)) throw statusError(400, 'Choose admin or user.')
    if (doc.accounts.some((account) => account.phone === phone.e164)) throw statusError(409, 'A local account already uses that phone number.')
    const now = new Date().toISOString()
    let created = null
    const saved = await runtime.mutate((current) => {
      if (current.accounts.some((account) => account.phone === phone.e164)) throw statusError(409, 'A local account already uses that phone number.')
      created = {
        id: generateProfileId(), role, plan: 'free', phone: phone.e164, phoneVerifiedAt: '',
        apiKey: generateProfileApiKey(), firstName: contact.firstName, lastName: contact.lastName, email: contact.email,
        profileComplete: false, desktops: [{ id: 'desktop-1', name: 'User 1' }], createdAt: now, updatedAt: now,
        createdBy: actor.id, disabled: false, pendingInvite: true, webProfile: null, activatedAt: null, onboardedAt: null,
      }
      return { ...current, accounts: current.accounts.concat([created]) }
    })
    return { ok: true, account: publicProfileAccount(created), state: runtime.snapshot(saved) }
  }
  runtime.setUserRole = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const actor = runtime.adminActor(doc)
    const accountId = String(input && input.accountId || '').trim()
    const role = String(input && input.role || '').trim().toLowerCase()
    if (!PROFILE_ROLES.includes(role)) throw statusError(400, 'Choose admin or user.')
    const target = doc.accounts.find((account) => account.id === accountId)
    if (!target) throw statusError(404, 'User not found.')
    if (target.id === actor.id) throw statusError(400, 'You cannot change your own role. Ask another administrator.')
    if (target.role === role) return { ok: true, account: publicProfileAccount(target), state: runtime.snapshot(doc) }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === target.id ? { ...account, role, updatedAt: now } : account),
    }))
    const updated = saved.accounts.find((account) => account.id === target.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.setUserDisabled = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const actor = runtime.adminActor(doc)
    const accountId = String(input && input.accountId || '').trim()
    const target = doc.accounts.find((account) => account.id === accountId)
    if (!target) throw statusError(404, 'User not found.')
    const disabled = input && input.disabled === true
    if (target.id === actor.id) throw statusError(400, 'You cannot disable the account you are signed in with.')
    if (disabled && target.memberships.some((membership) => membership.role === 'owner' && membership.status === 'active')) {
      throw statusError(409, 'Transfer or delete this user\'s groups before disabling a group owner.')
    }
    if (target.disabled === disabled) return { ok: true, account: publicProfileAccount(target), state: runtime.snapshot(doc) }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === target.id ? { ...account, disabled, updatedAt: now } : account),
    }))
    const updated = saved.accounts.find((account) => account.id === target.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.createWebProfile = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const actor = runtime.adminActor(doc)
    const accountId = String(input && input.accountId || '').trim()
    const target = doc.accounts.find((account) => account.id === accountId)
    if (!target) throw statusError(404, 'User not found.')
    if (target.pendingInvite || !target.phoneVerifiedAt) throw statusError(400, 'Verify the user phone before creating a web profile.')
    if (target.webProfile) return { ok: true, account: publicProfileAccount(target), state: runtime.snapshot(doc) }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === target.id
        ? { ...account, webProfile: { createdAt: now, createdBy: actor.id }, updatedAt: now }
        : account),
    }))
    const updated = saved.accounts.find((account) => account.id === target.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.createGroup = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    const actor = runtime.adminActor(doc)
    const name = String(input && input.name || '').trim()
    if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) throw statusError(400, 'Enter a group name of at most 80 characters.')
    const type = String(input && input.type || 'agency').trim().toLowerCase()
    if (!['agency', 'agents'].includes(type)) throw statusError(400, 'Choose group type agency or agents.')
    const description = String(input && input.description || '').trim()
    if (description.length > 280 || /[\u0000-\u001f\u007f]/.test(description)) throw statusError(400, 'Enter a description of at most 280 characters.')
    if (doc.groups.some((group) => group.name.toLowerCase() === name.toLowerCase())) throw statusError(409, 'A group with that name already exists.')
    const now = new Date().toISOString()
    const created = { id: generateGroupId(), type, name, description, ownerUserId: actor.id, createdAt: now, updatedAt: now, createdBy: actor.id }
    const saved = await runtime.mutate((current) => ({
      ...current,
      groups: current.groups.concat([created]),
      accounts: current.accounts.map((account) => account.id === actor.id
        ? { ...account, memberships: account.memberships.concat([{ groupId: created.id, role: 'owner', status: 'active', joinedAt: now, invitedBy: null }]) }
        : account),
    }))
    return { ok: true, group: publicProfileGroup(created), state: runtime.snapshot(saved) }
  }
  runtime.deleteGroup = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    runtime.adminActor(doc)
    const groupId = String(input && input.groupId || '').trim()
    if (!doc.groups.some((group) => group.id === groupId)) throw statusError(404, 'Group not found.')
    const saved = await runtime.mutate((current) => ({
      ...current,
      groups: current.groups.filter((group) => group.id !== groupId),
      accounts: current.accounts.map((account) => account.memberships.some((membership) => membership.groupId === groupId)
        ? { ...account, memberships: account.memberships.filter((membership) => membership.groupId !== groupId) }
        : account),
    }))
    return { ok: true, state: runtime.snapshot(saved) }
  }
  runtime.setGroupMember = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    runtime.adminActor(doc)
    const groupId = String(input && input.groupId || '').trim()
    const group = doc.groups.find((entry) => entry.id === groupId)
    if (!group) throw statusError(404, 'Agency group not found.')
    const accountId = String(input && input.accountId || '').trim()
    const target = doc.accounts.find((account) => account.id === accountId)
    if (!target) throw statusError(404, 'User not found.')
    const role = String(input && input.role || 'customer').trim().toLowerCase()
    if (!['owner', 'admin', 'customer'].includes(role)) throw statusError(400, 'Choose owner, admin, or customer.')
    const status = String(input && input.status || 'active').trim().toLowerCase()
    if (!['active', 'suspended'].includes(status)) throw statusError(400, 'Choose active or suspended.')
    const existing = target.memberships.find((membership) => membership.groupId === groupId)
    if (group.ownerUserId === target.id && (role !== 'owner' || status !== 'active')) throw statusError(409, 'The Agency group owner must remain an active owner.')
    if (existing && existing.role === role && existing.status === status) return { ok: true, account: publicProfileAccount(target), state: runtime.snapshot(doc) }
    if (existing && existing.role === 'owner' && existing.status === 'active' && (role !== 'owner' || status !== 'active')) {
      const activeOwners = doc.accounts.filter((account) => account.memberships.some((membership) => membership.groupId === groupId && membership.role === 'owner' && membership.status === 'active'))
      if (activeOwners.length <= 1) throw statusError(409, 'An Agency group must keep at least one active owner.')
    }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === target.id
        ? {
            ...account, updatedAt: now,
            memberships: existing
              ? account.memberships.map((membership) => membership.groupId === groupId ? { ...membership, role, status } : membership)
              : account.memberships.concat([{ groupId, role, status, joinedAt: now, invitedBy: null }]),
          }
        : account),
    }))
    const updated = saved.accounts.find((account) => account.id === target.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.removeGroupMember = async (input) => {
    const doc = runtime.document()
    if (!doc) throw statusError(503, runtime.error || 'The local profile store is unavailable.')
    runtime.adminActor(doc)
    const groupId = String(input && input.groupId || '').trim()
    const group = doc.groups.find((entry) => entry.id === groupId)
    if (!group) throw statusError(404, 'Agency group not found.')
    const accountId = String(input && input.accountId || '').trim()
    const target = doc.accounts.find((account) => account.id === accountId)
    if (!target) throw statusError(404, 'User not found.')
    const existing = target.memberships.find((membership) => membership.groupId === groupId)
    if (!existing) return { ok: true, account: publicProfileAccount(target), state: runtime.snapshot(doc) }
    if (group.ownerUserId === target.id) throw statusError(409, 'The Agency group owner cannot be removed.')
    if (existing.role === 'owner' && existing.status === 'active') {
      const activeOwners = doc.accounts.filter((account) => account.memberships.some((membership) => membership.groupId === groupId && membership.role === 'owner' && membership.status === 'active'))
      if (activeOwners.length <= 1) throw statusError(409, 'An Agency group must keep at least one active owner.')
    }
    const now = new Date().toISOString()
    const saved = await runtime.mutate((current) => ({
      ...current,
      accounts: current.accounts.map((account) => account.id === target.id ? { ...account, memberships: account.memberships.filter((membership) => membership.groupId !== groupId), updatedAt: now } : account),
    }))
    const updated = saved.accounts.find((account) => account.id === target.id)
    return { ok: true, account: publicProfileAccount(updated), state: runtime.snapshot(saved) }
  }
  runtime.close = async () => {
    const domain = runtime.domain
    const owned = runtime.owned
    runtime.domain = null
    runtime.owned = false
    if (domain && owned) {
      try { await domain.close() } catch (error) { /* already closed */ }
    }
  }
  return runtime
}

async function handleProfileAction(runtime, body) {
  const action = String(body && body.action ? body.action : '').trim().toLowerCase()
  if (action === 'get' || action === 'status') return runtime.snapshot()
  if (action === 'send_otp') return await runtime.sendOtp(body)
  if (action === 'verify_otp') return await runtime.verifyOtp(body)
  if (action === 'activate_profile') return await runtime.activateProfile(body)
  if (action === 'update_profile') return await runtime.updateProfile(body)
  if (action === 'complete') return await runtime.completeOnboarding()
  if (action === 'ensure_workspace') return await runtime.ensureWorkspace()
  if (action === 'logout') return await runtime.logout()
  if (action === 'reset') return await runtime.reset(body)
  if (action === 'create_user') return await runtime.createUser(body)
  if (action === 'set_user_role') return await runtime.setUserRole(body)
  if (action === 'set_user_disabled') return await runtime.setUserDisabled(body)
  if (action === 'create_web_profile') return await runtime.createWebProfile(body)
  if (action === 'create_group') return await runtime.createGroup(body)
  if (action === 'delete_group') return await runtime.deleteGroup(body)
  if (action === 'set_group_member') return await runtime.setGroupMember(body)
  if (action === 'remove_group_member') return await runtime.removeGroupMember(body)
  throw statusError(400, 'Unknown profile action. Use send_otp, verify_otp, activate_profile, update_profile, complete, ensure_workspace, logout, reset, create_user, set_user_role, set_user_disabled, create_web_profile, create_group, delete_group, set_group_member, or remove_group_member.')
}

export function apply(ctx) {
  const policyRuntime = createPolicyRuntime()
  const connectionRuntime = createConnectionRuntime()
  const containerRuntime = createContainerRuntime()
  const containerServiceRuntime = createContainerServiceRuntime()
  const videoReviewerRuntime = createVideoReviewerRuntime()
  const videoReviewStore = createVideoReviewStore()
  const reviewArtifactStore = createReviewArtifactStore()
  const profileRuntime = createProfilesRuntime()
  const resourceGateRuntime = createResourceGateRuntime()
  const resourceGateLoadPromise = Promise.resolve(resourceGateRuntime.refresh()).then((report) => {
    resourceGateRuntime.loadObservedAt = report && report.observedAt ? report.observedAt : null
    return report
  }).catch((error) => {
    resourceGateRuntime.loadError = error instanceof Error ? error.message : String(error)
    return null
  })
  videoReviewerRuntime.reviews = videoReviewStore
  ctx.inject(['storageDomain'], (scope) => {
    void policyRuntime.open(scope).catch((error) => {
      policyRuntime.error = 'Could not open the permissions store: ' + (error instanceof Error ? error.message : String(error))
    })
    void connectionRuntime.open(scope).catch((error) => {
      connectionRuntime.error = 'Could not open the staged connections store: ' + (error instanceof Error ? error.message : String(error))
    })
    void videoReviewStore.open(scope).catch((error) => {
      videoReviewStore.error = 'Could not open the Watchdog review ledger: ' + (error instanceof Error ? error.message : String(error))
    })
    void reviewArtifactStore.open(hostService(scope, 'storageDomain')).catch((error) => {
      reviewArtifactStore.error = 'Could not open the Watchdog review artifacts ledger: ' + (error instanceof Error ? error.message : String(error))
    })
    void Promise.all([
      containerRuntime.open(scope).catch((error) => {
        containerRuntime.error = 'Could not open the Chat Container store: ' + (error instanceof Error ? error.message : String(error))
      }),
      containerServiceRuntime.open(scope).catch((error) => {
        containerServiceRuntime.error = 'Could not open the container store: ' + (error instanceof Error ? error.message : String(error))
      }),
      profileRuntime.open(scope).catch((error) => {
        profileRuntime.error = 'Could not open the local profile store: ' + (error instanceof Error ? error.message : String(error))
      }),
    ]).then(async () => {
      if (containerServiceRuntime.document() && containerRuntime.document()) {
        try {
          await containerServiceRuntime.migrateLegacy(containerRuntime.document(), {
            actor: resolveActingPrincipal(profileRuntime) || { id: 'system', role: 'admin', groupRoles: [], groupIds: [] },
            now: new Date().toISOString(),
            createId: generateContainerId,
          })
        } catch (error) {
          containerServiceRuntime.error = 'Could not migrate legacy chat container pins: ' + (error instanceof Error ? error.message : String(error))
        }
      }
      try {
        const report = await resourceGateLoadPromise
        if (report) {
          const doc = await profileRuntime.recordMachineResourceReport(report)
          resourceGateRuntime.profileRecord = {
            recorded: true,
            machineId: doc.machine ? doc.machine.machineId : null,
            recordedAt: doc.machine ? doc.machine.lastRecordedAt : null,
            profileRevision: doc.revision,
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        profileRuntime.machineReportError = 'Could not record the machine resource report in the local user profile: ' + message
        resourceGateRuntime.profileRecord = { recorded: false, error: message }
      }
      // Cold-boot settle pass: the GPU driver and default-route query can be
      // slower than the first probe right after launch. Refresh once after boot
      // and update the machine record if the observation changed.
      const settleTimer = setTimeout(async () => {
        try {
          const refreshed = await resourceGateRuntime.refresh()
          const doc = await profileRuntime.recordMachineResourceReport(refreshed)
          resourceGateRuntime.profileRecord = {
            recorded: true,
            machineId: doc.machine ? doc.machine.machineId : null,
            recordedAt: doc.machine ? doc.machine.lastRecordedAt : null,
            profileRevision: doc.revision,
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          profileRuntime.machineReportError = 'Could not refresh the machine resource report after boot: ' + message
        }
      }, 5000)
      if (typeof settleTimer.unref === 'function') settleTimer.unref()
      if (typeof scope.effect === 'function') scope.effect(() => () => { clearTimeout(settleTimer) }, 'aios-desktop-native.resource-gate-settle-refresh')
    })
  })
  ctx.inject(['workspaceRegistry'], (scope) => {
    const registry = scope.workspaceRegistry || hostService(scope, 'workspaceRegistry')
    profileRuntime.workspaceRegistry = registry || null
    scope.effect(() => () => {
      if (profileRuntime.workspaceRegistry === registry) profileRuntime.workspaceRegistry = null
    }, 'aios-desktop-native.profile-workspace-registry')
  })
  ctx.inject(['mcpManager'], (scope) => {
    const manager = scope.mcpManager || hostService(scope, 'mcpManager')
    connectionRuntime.bindManager(manager)
    scope.effect(() => () => { connectionRuntime.unbindManager(manager) }, 'aios-desktop-native.watchdog-staged-connections')
  })
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.guard !== 'function') {
      policyRuntime.error = 'DSH tool guard is unavailable; per-agent permissions cannot be enforced.'
      containerServiceRuntime.guardError = 'DSH tool guard is unavailable; container policy cannot be enforced.'
      return
    }
    scope.effect(() => {
      const dispose = tools.guard((execution) => {
        const doc = policyRuntime.document()
        return doc ? evaluateToolAccess(doc, execution) : undefined
      })
      policyRuntime.guardDispose = typeof dispose === 'function' ? dispose : null
      return () => {
        try { if (typeof dispose === 'function') dispose() } catch (error) { /* already removed */ }
        if (policyRuntime.guardDispose === dispose) policyRuntime.guardDispose = null
      }
    }, 'aios-desktop-native.watchdog-permissions-guard')
    scope.effect(() => {
      const dispose = tools.guard((execution) => evaluateContainerGuard(execution, containerServiceRuntime, profileRuntime, connectionRuntime))
      containerServiceRuntime.guardInstalled = typeof dispose === 'function'
      containerServiceRuntime.guardError = null
      return () => {
        try { if (typeof dispose === 'function') dispose() } catch (error) { /* already removed */ }
        if (containerServiceRuntime.guardInstalled) containerServiceRuntime.guardInstalled = false
      }
    }, 'aios-desktop-native.container-policy-guard')
  })
  ctx.effect(() => () => { void policyRuntime.close() }, 'aios-desktop-native.watchdog-policy-store')
  ctx.effect(() => () => { void connectionRuntime.close() }, 'aios-desktop-native.watchdog-connections-store')
  ctx.effect(() => () => { void containerRuntime.close() }, 'aios-desktop-native.chat-container-store')
  ctx.effect(() => () => { void containerServiceRuntime.close() }, 'aios-desktop-native.containers-store')
  ctx.effect(() => () => { void videoReviewerRuntime.cleanup() }, 'aios-desktop-native.video-reviewer-process')
  ctx.effect(() => () => { void videoReviewStore.close() }, 'aios-desktop-native.video-review-store')
  ctx.effect(() => () => { void reviewArtifactStore.close() }, 'aios-desktop-native.review-artifacts-store')
  ctx.effect(() => () => { void profileRuntime.close() }, 'aios-desktop-native.profile-store')

  ctx.inject(['webServer'], () => {
    ctx.effect(() => {
      const webServer = ctx.get('webServer')
      if (!webServer || typeof webServer.register !== 'function') return () => {}
      clearOwnRoutes(webServer)
      let disposeSecurity
      let disposeCapture
      let disposeVault
      let disposeVideoMedia
      try {
        disposeSecurity = webServer.register({
          kind: 'exact',
          path: SECURITY_ROUTE,
          resource: async (request) => {
            const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
            if (method !== 'GET' && method !== 'HEAD') {
              return jsonResponse(405, { ok: false, error: 'Device security checks are read-only; use GET.' })
            }
            try {
              return jsonResponse(200, await collectDeviceSecurity())
            } catch (error) {
              return jsonResponse(200, {
                ok: false,
                supported: process.platform === 'win32',
                error: 'Device security check failed: ' + (error instanceof Error ? error.message : String(error)),
                checks: [],
              })
            }
          },
        })
        disposeCapture = webServer.register({
          kind: 'exact',
          path: BROWSER_CAPTURE_ROUTE,
          resource: async (request) => {
            try {
              return await handleBrowserCaptureRequest(request)
            } catch (error) {
              return jsonResponse(500, {
                ok: false,
                error: 'Browser capture failed: ' + (error instanceof Error ? error.message : String(error)),
              })
            }
          },
        })
        disposeVault = webServer.register({
          kind: 'exact',
          path: VAULT_ROUTE,
          resource: async (request) => {
            const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
            if (method !== 'GET' && method !== 'HEAD') {
              return jsonResponse(405, { ok: false, error: 'Vault metadata is read-only; use the Watchdog credential route to store a value.' })
            }
            let credentials
            try {
              credentials = ctx.get('credentials')
            } catch (error) {
              credentials = null
            }
            if (!credentials || typeof credentials.describe !== 'function') {
              return jsonResponse(200, { ok: true, available: false, credentials: [] })
            }
            const url = new URL(request.url, 'http://127.0.0.1')
            const extraRefs = []
            for (const raw of String(url.searchParams.get('refs') || '').split(',')) {
              const ref = raw.trim()
              if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(ref) || VAULT_REFS.includes(ref) || extraRefs.includes(ref) || extraRefs.length >= 64) continue
              extraRefs.push(ref)
            }
            const requestedRefs = [...VAULT_REFS, ...extraRefs]
            const rows = []
            for (const ref of requestedRefs) {
              const builtIn = VAULT_REFS.includes(ref)
              try {
                const info = await credentials.describe(ref)
                rows.push({
                  credentialRef: ref,
                  configured: info && info.configured === true,
                  source: info && info.source ? info.source : null,
                  writable: info && info.writable === true,
                  masked: builtIn && info && info.masked ? info.masked : null,
                  isCustom: !builtIn,
                })
              } catch (error) {
                rows.push({ credentialRef: ref, configured: false, source: null, writable: false, masked: null, isCustom: !builtIn })
              }
            }
            return jsonResponse(200, { ok: true, available: true, credentials: rows })
          },
        })
        disposeVideoMedia = webServer.register({
          kind: 'exact',
          path: VIDEO_REVIEWER_MEDIA_ROUTE,
          resource: async (request) => {
            try { return handleVideoReviewerMedia(request) } catch (error) { return new Response('Video media failed', { status: 500 }) }
          },
        })
      } catch (error) {
        console.warn('[aios-desktop-native] could not register a Host route:', error instanceof Error ? error.message : String(error))
        return () => {}
      }
      return () => {
        try { if (typeof disposeSecurity === 'function') disposeSecurity() } catch (error) { /* already disposed */ }
        try { if (typeof disposeCapture === 'function') disposeCapture() } catch (error) { /* already disposed */ }
        try { if (typeof disposeVault === 'function') disposeVault() } catch (error) { /* already disposed */ }
        try { if (typeof disposeVideoMedia === 'function') disposeVideoMedia() } catch (error) { /* already disposed */ }
      }
    }, 'aios-desktop-native.watchdog-security-route')
  })

  ctx.inject(['connection'], (scope) => {
    const connection = scope.connection || hostService(scope, 'connection')
    if (!connection || !connection.fetch || typeof connection.fetch.register !== 'function') return
    scope.effect(() => connection.fetch.register({
      path: CONNECTIONS_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          try {
            return jsonResponse(200, await collectWatchdogConnectionsStatus(ctx, connectionRuntime))
          } catch (error) {
            return jsonResponse(500, { ok: false, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'Connections support GET and POST.' })
        let body
        try {
          body = await request.json()
        } catch (error) {
          return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' })
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        }
        try {
          return jsonResponse(200, await handleConnectionsAction(ctx, body, connectionRuntime))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
            connectors: connectionRuntime.snapshot(managerListOf(connectionRuntime)),
          })
        }
      },
    }), 'aios-desktop-native.watchdog-connections-route')
    scope.effect(() => connection.fetch.register({
      path: PERMISSIONS_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          return jsonResponse(200, collectPermissionsSnapshot(ctx, policyRuntime))
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'Permissions support GET and POST.' })
        if (!policyRuntime.document() || typeof policyRuntime.guardDispose !== 'function') {
          return jsonResponse(503, {
            ok: false,
            error: policyRuntime.error || 'Per-agent permissions are unavailable; the policy store or tool guard did not start.',
          })
        }
        let body
        try {
          body = await request.json()
        } catch (error) {
          return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' })
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        }
        const action = body.action === 'delete' ? 'delete' : body.action === 'set' ? 'set' : ''
        if (!action) return jsonResponse(400, { ok: false, error: 'action must be set or delete.' })
        const agentId = body.agentId === WATCHDOG_DEFAULT_AGENT ? WATCHDOG_DEFAULT_AGENT : body.agentId
        if (agentId !== WATCHDOG_DEFAULT_AGENT && !policyAgentKeyIsValid(agentId)) {
          return jsonResponse(400, { ok: false, error: 'agentId must be "default" or a DSH session id.' })
        }
        try {
          const next = await policyRuntime.mutate(
            { action, agentId, rule: body.rule },
            Number.isInteger(body.expectedRevision) ? body.expectedRevision : undefined,
          )
          return jsonResponse(200, Object.assign({}, collectPermissionsSnapshot(ctx, policyRuntime), { ok: true, policy: next, revision: next.revision }))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'aios-desktop-native.watchdog-permissions-route')
    scope.effect(() => connection.fetch.register({
      path: CONTAINER_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          try {
            const url = new URL(request.url, 'http://127.0.0.1')
            const input = {
              sessionId: url.searchParams.get('sessionId') || '',
              workspaceId: url.searchParams.get('workspaceId') || '',
              cwd: url.searchParams.get('cwd') || '',
            }
            return jsonResponse(200, await containerSnapshot(containerRuntime, input, containerServiceRuntime, profileRuntime))
          } catch (error) {
            return jsonResponse(500, { ok: false, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'The Chat Container supports GET and POST.' })
        let body
        try {
          body = await request.json()
        } catch (error) {
          return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' })
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        }
        try {
          return jsonResponse(200, await handleContainerAction(containerRuntime, body, containerServiceRuntime, profileRuntime))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      },
    }), 'aios-desktop-native.chat-container-route')
    scope.effect(() => connection.fetch.register({
      path: CONTAINERS_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          try {
            const url = new URL(request.url, 'http://127.0.0.1')
            return jsonResponse(200, await collectContainersSnapshot(ctx, containerServiceRuntime, connectionRuntime, profileRuntime, {
              sessionId: url.searchParams.get('sessionId') || '',
              workspaceId: url.searchParams.get('workspaceId') || '',
              cwd: url.searchParams.get('cwd') || '',
            }))
          } catch (error) {
            return jsonResponse(500, { ok: false, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'The container service supports GET and POST.' })
        let body
        try { body = await request.json() } catch (error) { return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }) }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        try {
          return jsonResponse(200, await handleContainersAction(ctx, body, containerServiceRuntime, connectionRuntime, profileRuntime))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'aios-desktop-native.containers-route')
    scope.effect(() => connection.fetch.register({
      path: DECISIONS_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          try {
            return jsonResponse(200, { ok: true, artifacts: listDecisionArtifacts() })
          } catch (error) {
            return jsonResponse(500, { ok: false, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'Policy decisions support GET and POST.' })
        let body
        try {
          body = await request.json()
        } catch (error) {
          return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' })
        }
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        }
        try {
          return jsonResponse(200, { ok: true, artifact: recordDecisionFromChat(body) })
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 400, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      },
    }), 'aios-desktop-native.chat-decisions-route')
    scope.effect(() => connection.fetch.register({
      path: VIDEO_REVIEWER_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          return jsonResponse(200, {
            ok: true, status: videoReviewerRuntime.status(), recordings: listVideoRecordings(),
            reviews: videoReviewStore.list().slice().reverse(), reviewsAvailable: Boolean(videoReviewStore.document()),
            revision: videoReviewStore.document() ? videoReviewStore.document().revision : null,
          })
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'The Video Reviewer supports GET and POST.' })
        let body
        try { body = await request.json() } catch (error) { return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }) }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        try {
          return jsonResponse(200, await handleVideoReviewerAction(videoReviewerRuntime, body))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'aios-desktop-native.video-reviewer-route')
    scope.effect(() => connection.fetch.register({
      path: REVIEW_ARTIFACTS_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        if (method === 'GET' || method === 'HEAD') {
          const document = reviewArtifactStore.document()
          return jsonResponse(200, {
            ok: true,
            artifacts: reviewArtifactStore.list().slice().reverse(),
            available: Boolean(document),
            revision: document ? document.revision : null,
            decisions: REVIEW_ARTIFACT_DECISION_ACTIONS,
            kinds: REVIEW_ARTIFACT_KINDS,
            verdicts: REVIEW_ARTIFACT_VERDICTS,
            error: document ? undefined : (reviewArtifactStore.error || undefined),
          })
        }
        if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'The review artifacts route supports GET and POST.' })
        let body
        try { body = await request.json() } catch (error) { return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }) }
        if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
        // The route is the owner surface (Watchdog → Reviews). Agents record and
        // read through the review_artifact tool; explicit agent calls stay agent
        // calls so owner-only decision actions are refused.
        const recordedBy = body.recordedBy === 'desktop-agent' || body.recordedBy === 'agent' ? 'desktop-agent' : 'owner'
        try {
          return jsonResponse(200, await handleReviewArtifactAction(reviewArtifactStore, Object.assign({}, body, { recordedBy })))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'aios-desktop-native.review-artifacts-route')
    scope.effect(() => connection.fetch.register({
      path: PROFILE_ROUTE,
      methods: ['GET', 'HEAD', 'POST'],
      requestBody: 'streaming',
      fetch: async (request) => {
        const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
        try {
          if (method === 'GET' || method === 'HEAD') return jsonResponse(200, profileRuntime.snapshot())
          if (method !== 'POST') return jsonResponse(405, { ok: false, error: 'The profile route supports GET and POST.' })
          let body
          try { body = await request.json() } catch (error) { return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }) }
          if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse(400, { ok: false, error: 'A JSON object body is required.' })
          return jsonResponse(200, await handleProfileAction(profileRuntime, body))
        } catch (error) {
          return jsonResponse(error && error.status ? error.status : 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'aios-desktop-native.profile-route')
  })

  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.register !== 'function') return
    scope.effect(() => tools.register({
      name: 'video_reviewer',
      description: 'Record, stop, list, and review UI test videos and save or amend review findings in the Watchdog review ledger. Actions: start {durationSeconds?, fps?, windowTitle?} records the desktop or a titled window with ffmpeg gdigrab; stop ends the current recording; status (active recording plus last recording in current, including any black-capture warning); list (recordings with warning/capture metadata); review {id?} generates a contact sheet and frames for visual inspection; save_review {recordingId, title, surface: code|browser|desktop, findings, verdict: pass|changes|blocked, timings?: [{atSeconds, note}]} stores the recording + findings + timed findings as the review source of truth; update_review {id, title?, surface?, findings?, timings?, verdict?, expectedRevision?} amends a saved review; delete_review {id, expectedRevision?} removes the review record (the MP4 file is not deleted); list_reviews; get_review {id}. Reviews saved or updated through this tool are recorded with reviewer: desktop-agent; app/owner API edits record reviewer: owner. If list or status.current carries a black-capture warning, the recording is not usable evidence: keep the target window visible and in front, or record the full desktop. After start, drive the UI with CUA, then stop, review, and save or update the review.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['start', 'stop', 'status', 'list', 'review', 'save_review', 'update_review', 'delete_review', 'list_reviews', 'get_review'], description: 'Video Reviewer action.' },
          durationSeconds: { type: 'number', description: 'Recording duration in seconds (1-300; default 20).' },
          fps: { type: 'number', description: 'Capture frame rate (1-30; default 8).' },
          windowTitle: { type: 'string', description: 'Optional window title for window-only capture; omitted records the desktop.' },
          id: { type: 'string', description: 'Recording id for review (defaults to newest), or saved review id for update_review, delete_review and get_review.' },
          recordingId: { type: 'string', description: 'Saved recording id for save_review.' },
          title: { type: 'string', description: 'Review title for save_review or update_review.' },
          surface: { type: 'string', enum: ['code', 'browser', 'desktop'], description: 'What was reviewed: code (shell/composer), browser, or desktop.' },
          findings: { type: 'string', description: 'Review findings saved with the recording.' },
          verdict: { type: 'string', enum: ['pass', 'changes', 'blocked'], description: 'Review verdict.' },
          timings: { type: 'array', description: 'Optional timed findings tied to moments in the recording; each item is {atSeconds, note}.', items: { type: 'object', properties: { atSeconds: { type: 'number' }, note: { type: 'string' } }, required: ['atSeconds', 'note'], additionalProperties: false } },
          expectedRevision: { type: 'number', description: 'Optional ledger revision for update_review/delete_review optimistic checking; stale revisions return 409.' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
      async execute(args) {
        const input = Object.assign({}, args && typeof args === 'object' ? args : {}, { reviewer: 'desktop-agent' })
        return await videoReviewerRuntime.execute(input)
      },
    }), 'aios-desktop-native.video-reviewer-tool')
  })

  // Watchdog → Reviews: review artifacts (completed work, plan, security,
  // research, verification, other). Complements — never replaces — the
  // independent review gate and review ledger.
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.register !== 'function') return
    scope.effect(() => tools.register({
      name: 'review_artifact',
      description: 'Record and read review artifacts shown under Watchdog → Reviews (alongside video reviews): completed-work, plan, security, research, verification or other reviews. Use this interface for every review/verification step. Record action fields: kind, title, verdict, reviewer, summary, findings, targetRevision, baseRevision, planId, subject, counts, blockingIds, evidenceRefs, artifactPath, artifactSha256, source. A review that finds a blocker may set blocker (what blocks, why it matters) and reasoning, and propose options (the recommended option plus at least two alternatives) so the owner can accept, decline, defer or comment in Watchdog → Reviews. Rules: options require a blocker, a blocker requires a source (evidenceRefs, artifactPath, or blockingIds); never invent a blocker and never ask the owner to decide when nothing blocks — omit blocker and options for a clean record. The artifact supplements but never replaces the independent review gate/checklist/ledger and never records a pass the gate did not give. Owner decision actions (accept, decline, defer, comment) are owner-only and are not available through this tool. Actions: record (default), list, get, update, delete.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['record', 'list', 'get', 'update', 'delete'], description: 'Review artifact action.' },
          id: { type: 'string', description: 'Artifact id for get, update and delete.' },
          kind: { type: 'string', enum: Array.from(REVIEW_ARTIFACT_KINDS), description: 'Review kind.' },
          title: { type: 'string', description: 'Short artifact title (max 200 characters).' },
          verdict: { type: 'string', enum: Array.from(REVIEW_ARTIFACT_VERDICTS), description: 'Review verdict.' },
          reviewer: { type: 'string', description: 'Reviewer label (max 80 characters; defaults to desktop-agent).' },
          summary: { type: 'string', description: 'One-paragraph summary (max 4000 characters).' },
          findings: { type: 'string', description: 'Review findings (max 20000 characters).' },
          blocker: { type: 'string', description: 'What blocks progress and why it matters (max 4000 characters). Required to be non-empty for any options; must cite a source (evidenceRefs, artifactPath or blockingIds). Omit when nothing blocks.' },
          reasoning: { type: 'string', description: 'Why the blocker matters and why the recommended option is the best (max 8000 characters).' },
          options: {
            type: 'array',
            description: 'Owner decision options when a blocker is cited: the recommended option plus at least two alternatives (3-6 entries), exactly one recommended. Each option {id, label, description, tradeoffs, recommended}.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Short lowercase option id (defaults to option-1, option-2, ...).' },
                label: { type: 'string', description: 'Option label (max 160 characters).' },
                description: { type: 'string', description: 'What this option does (max 2000 characters).' },
                tradeoffs: { type: 'string', description: 'Costs, risks or consequences of this option (max 2000 characters).' },
                recommended: { type: 'boolean', description: 'True for exactly one option: the reviewer’s recommended option.' },
              },
              required: ['label'],
              additionalProperties: false,
            },
          },
          targetRevision: { type: 'string', description: 'Revision reviewed (commit or target label).' },
          baseRevision: { type: 'string', description: 'Base revision the review compares against.' },
          planId: { type: 'string', description: 'Plan id, when the review is against a plan.' },
          subject: { type: 'string', description: 'Short subject of the review (max 200 characters).' },
          counts: { type: 'object', additionalProperties: true, description: 'Optional numeric counts map (for example total, pass, fail, blocking).' },
          blockingIds: { type: 'array', items: { type: 'string' }, description: 'Ids of blocking findings from the review gate or ledger. Counts as a source for a blocker.' },
          evidenceRefs: { type: 'array', items: { type: 'string' }, description: 'Repo-relative paths or http(s) URLs of the evidence.' },
          artifactPath: { type: 'string', description: 'Repo-relative path of the recorded artifact (for example a gate-result JSON).' },
          artifactSha256: { type: 'string', description: '64-character hex SHA-256 digest of the recorded artifact.' },
          source: { type: 'string', description: 'Where the review came from (for example review-gate, watch-dog-chat, manual).' },
          expectedRevision: { type: 'number', description: 'Optional ledger revision for record/update/delete optimistic checking; stale revisions return 409.' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
      async execute(args) {
        const input = Object.assign({}, args && typeof args === 'object' ? args : {}, { recordedBy: 'desktop-agent' })
        return await handleReviewArtifactAction(reviewArtifactStore, input)
      },
    }), 'aios-desktop-native.review-artifact-tool')
  })

  // Kernel Container introspection: every agent can ask which container it is in,
  // what that container binds, and (optionally) whether a tool name would pass.
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.register !== 'function') return
    scope.effect(() => tools.register({
      name: 'container_status',
      description: 'Report the first-class AI OS Container attached to this session: identity, lifecycle status, declared resources, bound MCP connections, the acting user and role, effective role/connection grants, and attached sessions/apps. Optional `tool` tests one tool name against the container policy, role scope and bound MCP connections and returns the structured ruleId and unlock hint that the guard would use. Read-only and always available (even when the container is paused or closed) so a denied agent can explain what it needs.',
      parameters: {
        type: 'object',
        properties: {
          tool: { type: 'string', description: 'Optional tool name to evaluate against the attached container policy (for example mcp__board__project_task_list).' },
        },
        additionalProperties: false,
      },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
      async execute(args, exec) {
        return containerStatusForExecution(exec, containerServiceRuntime, profileRuntime, connectionRuntime, args && typeof args.tool === 'string' ? args.tool : '')
      },
    }), 'aios-desktop-native.container-status-tool')
  })

  // GitHub pin gate: verify every commit-pinned GitHub file on a Container (or
  // its Super Container) exists — or is absent when mustExist is false — and
  // record the resulting validation. Work in a Container is blocked by the
  // guard until the Container and its Super Container parent are validated.
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.register !== 'function') return
    scope.effect(() => tools.register({
      name: 'container_verify_pins',
      description: 'Verify every commit-pinned GitHub file pin on the attached Container (or a specified container via containerId, including a Super Container) and record the validation result. Each pin is a commit-pinned URL https://github.com/<owner>/<repo>/blob/<40-hex commit>/<path>; the tool performs read-only HEAD requests and records exists/missing/error per input. Work in the container is blocked by the Container guard until every pin matches its mustExist expectation and the Super Container parent is validated too.',
      parameters: {
        type: 'object',
        properties: {
          containerId: { type: 'string', description: 'Optional container or super-container id. Default: the container attached to this session.' },
        },
        additionalProperties: false,
      },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
      async execute(args, exec) {
        const doc = containerServiceRuntime.document()
        if (!doc) return { ok: false, available: false, error: containerServiceRuntime.error || 'The container store is unavailable.' }
        const sessionId = exec && exec.agent && typeof exec.agent.id === 'string' ? exec.agent.id : ''
        const containerId = args && typeof args.containerId === 'string' && args.containerId.trim() ? args.containerId.trim() : ''
        const record = containerId ? doc.containers[containerId] || null : (sessionId ? containerForSession(doc, sessionId) : null)
        if (!record) return { ok: false, attached: false, containerId: containerId || null, error: containerId ? 'The container was not found.' : 'This session is not attached to a container. Pass containerId to verify a container or Super Container.' }
        const principal = resolveActingPrincipal(profileRuntime)
        if (!principal) return { ok: false, error: 'Sign in to the local profile that owns this session, then retry.' }
        if (!canAccessContainer(record, principal)) return { ok: false, error: 'Your role or account does not have access to this container.' }
        const validation = await verifyGithubPins(record.github, { checkedBy: principal.id })
        const result = await containerServiceRuntime.mutate({ action: 'record_github_validation', containerId: record.id, validation }, { actor: { id: principal.id, role: principal.role }, now: new Date().toISOString(), createId: generateContainerId })
        const updated = result.container || record
        const currentDoc = containerServiceRuntime.document()
        let workAllowedAfterValidation = updated.status === 'active' && evaluateGithubPinGate(updated).ok
        if (updated.parentId) {
          const parent = currentDoc && currentDoc.containers ? currentDoc.containers[updated.parentId] : null
          workAllowedAfterValidation = workAllowedAfterValidation && Boolean(parent && parent.kind === 'super-container' && parent.status === 'active' && evaluateGithubPinGate(parent).ok)
        }
        return {
          ok: validation.status === 'valid',
          containerId: updated.id,
          name: updated.name,
          kind: updated.kind || 'container',
          parentId: updated.parentId || null,
          status: validation.status,
          checkedAt: validation.checkedAt,
          checkedBy: validation.checkedBy,
          pins: validation.results,
          validation: updated.githubValidation,
          workAllowedAfterValidation,
        }
      },
    }), 'aios-desktop-native.container-verify-pins-tool')
  })

  // Host resource gate: runs on plugin load and is recorded in the local machine
  // user profile. Every agent can ask what resources/systems/models are observed;
  // the same gate blocks claims and dependent features when resources are absent.
  ctx.inject(['tools'], (scope) => {
    const tools = scope.tools || hostService(scope, 'tools')
    if (!tools || typeof tools.register !== 'function') return
    scope.effect(() => tools.register({
      name: 'resource_status',
      description: 'Read-only Host resource gate: reports hardware (CPU, RAM, GPU/VRAM, workspace disk), existing systems (Ollama with AIOS-OPS-001 readiness, installed models and size-fit estimates, Node, Python, Git, Docker, Watchdog security-check availability, browser-controls sidecar), network-identity presence, and feature gates (GPU, local models, local worker, local-first claim). Runs on plugin load and is recorded in the local user profile for this machine. Raw MAC/IP/gateway/subnet are redacted from tool output unless includeNetwork is true; there is no auto-install, pull, model load or config write.',
      parameters: {
        type: 'object',
        properties: {
          refresh: { type: 'boolean', description: 'Run a fresh probe and update the machine record in the local user profile. Default false returns the load-time/cached report if fresh.' },
          includeNetwork: { type: 'boolean', description: 'Owner/local display only: include raw MAC address, IPv4 address, gateway and subnet recorded in the local profile. Default false redacts them.' },
        },
        additionalProperties: false,
      },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }] },
      async execute(args) {
        const report = await resourceGateRuntime.get({ refresh: Boolean(args && args.refresh === true) })
        let profileRecord = resourceGateRuntime.profileRecord || null
        try {
          const doc = await profileRuntime.recordMachineResourceReport(report)
          profileRecord = {
            recorded: true,
            machineId: doc.machine ? doc.machine.machineId : null,
            recordedAt: doc.machine ? doc.machine.lastRecordedAt : null,
            profileRevision: doc.revision,
          }
          resourceGateRuntime.profileRecord = profileRecord
        } catch (error) {
          profileRecord = { recorded: false, error: error instanceof Error ? error.message : String(error) }
          resourceGateRuntime.profileRecord = profileRecord
        }
        return {
          ...redactResourceReport(report, { includeNetwork: Boolean(args && args.includeNetwork === true) }),
          profile: profileRecord,
          loadCheck: { observedAt: resourceGateRuntime.loadObservedAt || null, error: resourceGateRuntime.loadError || null },
        }
      },
    }), 'aios-desktop-native.resource-status-tool')
  })

  ctx.inject(['mcpManager'], (scope) => {
    let broker = null
    let disposeRegistration = null
    let closed = false
    scope.effect(() => () => {
      closed = true
      try { if (typeof disposeRegistration === 'function') disposeRegistration() } catch (error) { /* already removed */ }
      disposeRegistration = null
      try { if (broker) void broker.close() } catch (error) { /* already closed */ }
      broker = null
    }, 'aios-desktop-native.watchdog-mcp')
    void (async () => {
      try {
        const manager = scope.mcpManager || (typeof scope.get === 'function' ? scope.get('mcpManager') : null)
        if (!manager || typeof manager.register !== 'function') return
        const handle = await startWatchdogMcpServer({
          resolveTool: (name) => {
            if (name === 'activation_status') {
              return {
                description: 'Report whether the Watchdog administration runner, provider adapters, approval routing, and owner approval surface are active on this Host. Never returns secrets or paths.',
                parameters: { type: 'object', properties: {}, additionalProperties: false },
                async execute() {
                  try {
                    const host = typeof ctx.get === 'function' ? ctx.get('watchdogAdminHost') : null
                    if (!host || typeof host.activationStatus !== 'function') {
                      return { ok: false, status: 503, error: 'watchdog admin Host service unavailable' }
                    }
                    return { ok: true, status: 200, ...(safeActivationStatus(await host.activationStatus()) || {}) }
                  } catch (error) {
                    return { ok: false, status: 503, error: error instanceof Error ? error.message : String(error) }
                  }
                },
              }
            }
            if (name === 'admin_requests_list') {
              return {
                description: 'List recent Watchdog administration requests with status, operation, target, risk, expiry, and receipt summary. Never returns payload snapshots, request bodies, or secrets.',
                parameters: { type: 'object', properties: {}, additionalProperties: false },
                async execute() {
                  try {
                    const host = typeof ctx.get === 'function' ? ctx.get('watchdogAdminHost') : null
                    if (!host || typeof host.listRequests !== 'function') {
                      return { ok: false, status: 503, error: 'watchdog admin Host service unavailable' }
                    }
                    const all = await host.listRequests()
                    const requests = (Array.isArray(all) ? all : []).slice(-100).map((entry) => ({
                      requestId: entry.requestId ?? null,
                      status: entry.status ?? null,
                      operation: entry.operation ?? null,
                      target: entry.target ?? null,
                      risk: entry.risk ?? null,
                      requester: entry.requester ?? null,
                      createdAt: entry.createdAt ?? null,
                      expiresAt: entry.expiresAt ?? null,
                      receiptDisposition: entry.receipt && entry.receipt.disposition ? entry.receipt.disposition : null,
                      receiptRetryable: entry.receipt && entry.receipt.retryable === true,
                      executionId: entry.executionId ?? null,
                    }))
                    return { ok: true, status: 200, requests }
                  } catch (error) {
                    return { ok: false, status: 503, error: error instanceof Error ? error.message : String(error) }
                  }
                },
              }
            }
            try {
              const registry = typeof ctx.get === 'function' ? ctx.get('tools') : null
              return registry && typeof registry.get === 'function' ? registry.get(name) : undefined
            } catch (error) {
              return undefined
            }
          },
        })
        if (closed) { await handle.close(); return }
        broker = handle
        const dispose = await manager.register(WATCHDOG_MCP_SERVER_NAME, {
          transport: 'streamable-http',
          url: handle.url,
          headers: { Authorization: 'Bearer ' + handle.token },
          startupTimeoutMs: 15000,
          toolCallTimeoutMs: 30000,
        })
        if (closed) {
          try { if (typeof dispose === 'function') dispose() } catch (error) { /* already removed */ }
          await handle.close()
          broker = null
          return
        }
        disposeRegistration = typeof dispose === 'function' ? dispose : null
      } catch (error) {
        try {
          console.warn('[aios-desktop-native] Watchdog MCP registration failed: ' + (error instanceof Error ? error.message : String(error)))
        } catch (logError) { /* logger unavailable */ }
        try { if (broker) await broker.close() } catch (closeError) { /* already closed */ }
        broker = null
      }
    })()
  })

  // Identity MCP server: the structured SMS verification service shared by the
  // onboarding Host and DSH agents. The Host reaches it over the MCP protocol.
  ctx.inject(['mcpManager'], (scope) => {
    let broker = null
    let disposeRegistration = null
    let closed = false
    scope.effect(() => () => {
      closed = true
      profileRuntime.verifier = null
      profileRuntime.smsConfigured = false
      profileRuntime.verificationRoute = null
      try { if (typeof disposeRegistration === 'function') disposeRegistration() } catch (error) { /* already removed */ }
      disposeRegistration = null
      try { if (broker) void broker.close() } catch (error) { /* already closed */ }
      broker = null
    }, 'aios-desktop-native.identity-mcp')
    void (async () => {
      try {
        const manager = scope.mcpManager || (typeof scope.get === 'function' ? scope.get('mcpManager') : null)
        if (!manager || typeof manager.register !== 'function') {
          console.warn('[aios-desktop-native] Identity MCP registration skipped: mcpManager is unavailable.')
          return
        }
        const tools = createIdentityTools()
        const handle = await startIdentityMcpServer({ resolveTool: (name) => tools[name] })
        if (closed) { await handle.close(); return }
        broker = handle
        const dispose = await manager.register(IDENTITY_MCP_SERVER_NAME, {
          transport: 'streamable-http', url: handle.url, headers: { Authorization: 'Bearer ' + handle.token },
          startupTimeoutMs: 15000, toolCallTimeoutMs: 30000,
        })
        if (closed) {
          try { if (typeof dispose === 'function') dispose() } catch (error) { /* already removed */ }
          await handle.close()
          broker = null
          return
        }
        disposeRegistration = typeof dispose === 'function' ? dispose : null
        profileRuntime.verifier = createIdentityMcpVerifier(handle)
        profileRuntime.smsConfigured = true
        profileRuntime.verificationRoute = handle.url
      } catch (error) {
        try { console.warn('[aios-desktop-native] Identity MCP registration failed: ' + (error instanceof Error ? error.message : String(error))) } catch (logError) { /* logger unavailable */ }
        try { if (broker) await broker.close() } catch (closeError) { /* already closed */ }
        broker = null
        profileRuntime.verifier = null
        profileRuntime.smsConfigured = false
        profileRuntime.verificationRoute = null
      }
    })()
  })
}

function bool(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

function num(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function daysBetween(iso, nowMs) {
  if (typeof iso !== 'string' || !iso) return null
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return null
  return Math.max(0, Math.floor((nowMs - at) / 86400000))
}

function plural(count, one, many) {
  return count + ' ' + (count === 1 ? one : many)
}

function ageText(value) {
  const days = num(value)
  if (days === null) return 'unknown'
  if (days <= 0) return 'today'
  if (days >= 1000) return 'never'
  return plural(days, 'day', 'days') + ' ago'
}

function check(id, group, label, status, value, detail) {
  return { id, group, label, status, value, detail }
}

function assessAntivirus(raw) {
  const products = Array.isArray(raw.avProducts) ? raw.avProducts.filter((item) => item && typeof item.name === 'string' && item.name) : []
  const names = Array.from(new Set(products.map((item) => item.name)))
  const name = names.find((item) => /defender/i.test(item)) || names[0] || 'Antivirus'
  const defender = raw.defender && typeof raw.defender === 'object' ? raw.defender : null
  if (defender) {
    if (!bool(defender.antivirusEnabled)) {
      return check('antivirus', 'protection', 'Antivirus', 'risk', 'Antivirus off', name)
    }
    if (!bool(defender.realTimeProtectionEnabled)) {
      return check('antivirus', 'protection', 'Antivirus', 'risk', 'Real-time off', name)
    }
    const signatureAge = num(defender.signatureAge)
    if (signatureAge !== null && signatureAge > 7) {
      return check('antivirus', 'protection', 'Antivirus', 'attention', 'Definitions ' + signatureAge + 'd old', 'Update virus definitions.')
    }
    const quick = num(defender.quickScanAge)
    let detail = name + ' · defs ' + (signatureAge !== null ? signatureAge + 'd' : '?')
    if (quick !== null) detail += ' · scan ' + (quick >= 1000 ? 'never' : quick + 'd ago')
    return check('antivirus', 'protection', 'Antivirus', 'good', 'Real-time on', detail)
  }
  if (names.length > 0) {
    return check('antivirus', 'protection', 'Antivirus', 'unknown', 'Detected', names.join(', '))
  }
  if (raw.defenderError || raw.avProductsError) {
    return check('antivirus', 'protection', 'Antivirus', 'unknown', 'Unavailable', '')
  }
  return check('antivirus', 'protection', 'Antivirus', 'risk', 'Not detected', '')
}

function assessFirewall(raw) {
  const profiles = Array.isArray(raw.firewall) ? raw.firewall.filter((item) => item && typeof item === 'object') : []
  if (profiles.length === 0) {
    return check('firewall', 'protection', 'Firewall', 'unknown', 'Unavailable', '')
  }
  const enabled = profiles.filter((item) => bool(item.enabled))
  const disabled = profiles.filter((item) => !bool(item.enabled))
  const disabledNames = disabled.map((item) => item.name).filter(Boolean).join(', ')
  if (disabled.length === 0) {
    return check('firewall', 'protection', 'Firewall', 'good', 'On · all profiles', '')
  }
  if (enabled.length === 0) {
    return check('firewall', 'protection', 'Firewall', 'risk', 'Off', 'All profiles')
  }
  return check('firewall', 'protection', 'Firewall', 'attention', 'Off · ' + disabledNames, '')
}

function assessEncryption(raw) {
  const encryption = raw.encryption && typeof raw.encryption === 'object' ? raw.encryption : null
  if (encryption) {
    const protection = String(encryption.protectionStatus || '').toLowerCase()
    const volume = String(encryption.volumeStatus || '').toLowerCase()
    const percentage = num(encryption.encryptionPercentage)
    if (protection.includes('on') || protection === '1' || volume.includes('fullyencrypted')) {
      return check('disk-encryption', 'protection', 'Disk encryption', 'good', 'On', percentage !== null ? percentage + '% encrypted' : '')
    }
    if (protection.includes('off') || protection === '0' || volume.includes('decrypted')) {
      return check('disk-encryption', 'protection', 'Disk encryption', 'attention', 'Protection off', '')
    }
    return check('disk-encryption', 'protection', 'Disk encryption', 'unknown', 'Unclear', '')
  }
  const error = String(raw.encryptionError || '')
  if (/access.*denied|unauthorized|elevat|administrator|privilege/i.test(error)) {
    return check('disk-encryption', 'protection', 'Disk encryption', 'unknown', 'Needs admin', '')
  }
  if (error) {
    return check('disk-encryption', 'protection', 'Disk encryption', 'unknown', 'Unavailable', '')
  }
  return check('disk-encryption', 'protection', 'Disk encryption', 'unknown', 'Unavailable', '')
}

function assessScreenLock(raw) {
  const signIn = raw.signInPolicy && typeof raw.signInPolicy === 'object' ? raw.signInPolicy : {}
  const consoleLock = num(signIn.consoleLockAc) === 1 || num(signIn.consoleLockDc) === 1
  const delay = num(signIn.delayLockInterval)
  const delayNever = delay !== null && (delay < 0 || delay === 4294967295)
  if (consoleLock || (delay !== null && !delayNever)) {
    return check('screen-lock', 'protection', 'Sign-in lock', 'good', 'On', '')
  }
  const saver = raw.screenSaver && typeof raw.screenSaver === 'object' ? raw.screenSaver : {}
  const active = bool(saver.active)
  const secure = bool(saver.secure)
  const timeout = num(saver.timeout)
  const inactivity = raw.systemPolicy && typeof raw.systemPolicy === 'object' ? num(raw.systemPolicy.inactivityTimeoutSecs) : null
  if (inactivity !== null && inactivity > 0) {
    const minutes = Math.max(1, Math.round(inactivity / 60))
    if (minutes <= 15) return check('screen-lock', 'protection', 'Auto-lock', 'good', 'On · ' + minutes + ' min', '')
    return check('screen-lock', 'protection', 'Auto-lock', 'attention', 'Slow · ' + minutes + ' min', 'Use 15 minutes or less.')
  }
  if (active && secure && timeout !== null && timeout > 0) {
    const minutes = Math.max(1, Math.round(timeout / 60))
    if (minutes <= 15) return check('screen-lock', 'protection', 'Screen lock', 'good', 'On · ' + minutes + ' min', '')
    return check('screen-lock', 'protection', 'Screen lock', 'attention', 'Slow · ' + minutes + ' min', 'Use 15 minutes or less.')
  }
  if (active && !secure) {
    return check('screen-lock', 'protection', 'Screen lock', 'attention', 'No sign-in lock', 'Enable Require a password on wakeup in Settings > Accounts > Sign-in options; a screen-off timer alone does not lock Windows.')
  }
  return check('screen-lock', 'protection', 'Screen lock', 'attention', 'Not set', 'Enable Require a password on wakeup in Settings > Accounts > Sign-in options, or a password-protected screen saver.')
}

function assessUpdates(raw, nowMs) {
  const latest = raw.latestUpdate && typeof raw.latestUpdate === 'object' ? raw.latestUpdate : null
  if (!latest || !latest.installedOn) {
    return check('windows-updates', 'protection', 'Windows updates', 'unknown', 'Unavailable', '')
  }
  const age = daysBetween(latest.installedOn, nowMs)
  if (age === null) {
    return check('windows-updates', 'protection', 'Windows updates', 'unknown', 'Unavailable', '')
  }
  const label = latest.id || 'Windows update'
  if (age <= 45) {
    return check('windows-updates', 'protection', 'Windows updates', 'good', 'Recent', label + ' · ' + age + 'd ago')
  }
  return check('windows-updates', 'protection', 'Windows updates', 'attention', 'Stale · ' + age + 'd', label + ' · check Windows Update.')
}

function assessRemoteTools(raw) {
  const tools = Array.isArray(raw.remoteTools) ? Array.from(new Set(raw.remoteTools.filter((name) => typeof name === 'string' && name))) : []
  if (tools.length > 0) {
    return check('remote-access-tools', 'activity', 'Remote-control apps', 'attention', plural(tools.length, 'app', 'apps') + ' running', tools.join(', ') + ' · disconnect if unexpected.')
  }
  if (raw.remoteToolsError) {
    return check('remote-access-tools', 'activity', 'Remote-control apps', 'unknown', 'Unavailable', '')
  }
  return check('remote-access-tools', 'activity', 'Remote-control apps', 'good', 'None', '')
}

function assessEventSignal(raw, key, id, label, goodValue, goodDetail, attentionValue, attentionDetail, unknownDetail) {
  const info = raw[key]
  if (!info || typeof info !== 'object' || info.available === false) {
    return check(id, 'activity', label, 'unknown', 'Unavailable', unknownDetail)
  }
  const count = num(info.count) || 0
  if (count > 0) {
    return check(id, 'activity', label, 'attention', attentionValue(count, info.truncated === true), attentionDetail)
  }
  return check(id, 'activity', label, 'good', goodValue, '')
}

function assessDetections(raw) {
  return assessEventSignal(raw, 'defenderDetections', 'defender-detections', 'Malware detections',
    'None · 7d', '', (count, plus) => count + (plus ? '+' : '') + ' · 7d', 'Review Windows Security > Protection history.', 'Log unavailable.')
}

function assessFailedSignIns(raw) {
  return assessEventSignal(raw, 'failedSignIns', 'failed-sign-ins', 'Failed sign-ins',
    'None · 24h', '', (count, plus) => count + (plus ? '+' : '') + ' · 24h', 'Review failed sign-in attempts.', 'Requires administrator access.')
}

function assessNewServices(raw) {
  return assessEventSignal(raw, 'newServices', 'new-services', 'New services',
    'None · 7d', '', (count, plus) => count + (plus ? '+' : '') + ' new', 'Confirm you or a trusted installer added it.', 'Log unavailable.')
}

function assessSystemIntegrity(raw) {
  const info = raw.systemIntegrity && typeof raw.systemIntegrity === 'object' ? raw.systemIntegrity : null
  if (!info) {
    return check('system-integrity', 'activity', 'System processes', 'unknown', 'Unavailable', '')
  }
  const suspicious = Array.isArray(info.suspicious) ? info.suspicious.filter((name) => typeof name === 'string' && name) : []
  if (suspicious.length > 0) {
    return check('system-integrity', 'activity', 'System processes', 'risk', plural(suspicious.length, 'process', 'processes') + ' suspicious', suspicious.join(', ') + ' outside System32.')
  }
  const checked = num(info.checked) || 0
  if (checked > 0) {
    return check('system-integrity', 'activity', 'System processes', 'good', 'No masquerading', checked + ' checked.')
  }
  return check('system-integrity', 'activity', 'System processes', 'unknown', 'Unavailable', '')
}

function assessListeners(raw) {
  const listeners = num(raw.listenerCount)
  if (listeners === null) {
    return check('network-listeners', 'activity', 'Network listeners', 'info', 'Unavailable', '')
  }
  return check('network-listeners', 'activity', 'Network listeners', 'info', plural(listeners, 'port', 'ports'), '')
}

function assessIdentity(raw) {
  const policy = raw.systemPolicy && typeof raw.systemPolicy === 'object' ? raw.systemPolicy : null
  const lua = policy ? num(policy.enableLua) : null
  const uac = lua === null
    ? check('uac', 'identity', 'User Account Control', 'unknown', 'Unavailable', '')
    : bool(lua)
      ? check('uac', 'identity', 'User Account Control', 'good', 'On', '')
      : check('uac', 'identity', 'User Account Control', 'attention', 'Off', 'Enable UAC.')

  const deny = num(raw.rdpDeny)
  const rdp = deny === null
    ? check('remote-desktop', 'identity', 'Remote Desktop', 'unknown', 'Unavailable', '')
    : bool(deny)
      ? check('remote-desktop', 'identity', 'Remote Desktop', 'good', 'Off', '')
      : check('remote-desktop', 'identity', 'Remote Desktop', 'attention', 'On', 'Disable if unused.')

  const accounts = raw.localAccounts && typeof raw.localAccounts === 'object' ? raw.localAccounts : null
  let guest
  let admin
  let list
  if (!accounts || accounts.available === false) {
    guest = check('guest-account', 'identity', 'Guest account', 'unknown', 'Unavailable', '')
    admin = check('builtin-admin', 'identity', 'Built-in Administrator', 'unknown', 'Unavailable', '')
    list = check('local-accounts', 'identity', 'Local accounts', 'info', 'Unavailable', '')
  } else {
    guest = bool(accounts.guestEnabled)
      ? check('guest-account', 'identity', 'Guest account', 'risk', 'Enabled', 'Disable it.')
      : check('guest-account', 'identity', 'Guest account', 'good', 'Disabled', '')
    admin = bool(accounts.adminEnabled)
      ? check('builtin-admin', 'identity', 'Built-in Administrator', 'attention', 'Enabled', 'Disable if unused.')
      : check('builtin-admin', 'identity', 'Built-in Administrator', 'good', 'Disabled', '')
    const enabledCount = num(accounts.enabledCount) || 0
    list = check('local-accounts', 'identity', 'Local accounts', 'info', plural(enabledCount, 'account', 'accounts'), '')
  }

  return [uac, rdp, guest, admin, list]
}

/**
 * Turn raw Windows probe output into a stable, browser-friendly assessment.
 * Pure and deterministic except for the injected clock, so it can be unit
 * tested without running PowerShell.
 */
export function assessDeviceSecurity(raw, nowMs = Date.now()) {
  const data = raw && typeof raw === 'object' ? raw : {}
  const checks = [
    assessAntivirus(data),
    assessFirewall(data),
    assessEncryption(data),
    assessScreenLock(data),
    assessUpdates(data, nowMs),
    assessRemoteTools(data),
    assessDetections(data),
    assessFailedSignIns(data),
    assessNewServices(data),
    assessSystemIntegrity(data),
    assessListeners(data),
    ...assessIdentity(data),
  ]
  const summary = { good: 0, attention: 0, risk: 0, unknown: 0, info: 0 }
  for (const item of checks) {
    if (Object.prototype.hasOwnProperty.call(summary, item.status)) summary[item.status] += 1
  }
  const posture = summary.risk > 0 ? 'risk' : summary.attention > 0 ? 'attention' : summary.unknown > 0 ? 'partial' : 'protected'
  const os = data.os && typeof data.os === 'object' ? data.os : {}
  return {
    posture,
    summary,
    checks,
    machine: {
      os: typeof os.caption === 'string' && os.caption ? os.caption : 'Windows PC',
      version: typeof os.version === 'string' ? os.version : '',
    },
  }
}

function runWindowsProbe(timeoutMs = PROBE_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from(POWERSHELL_PROBE, 'utf16le').toString('base64')
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    }, (error, stdout, stderr) => {
      if (error) {
        const message = error.killed || error.code === 'ETIMEDOUT'
          ? 'the Windows security check timed out after ' + timeoutMs + ' ms'
          : 'the Windows security check could not run (' + (error.message || String(error)) + ')'
        reject(new Error(message))
        return
      }
      const text = String(stdout || '').trim()
      if (!text) {
        reject(new Error('the Windows security check returned no data' + (stderr ? ' (' + String(stderr).trim().slice(0, 240) + ')' : '')))
        return
      }
      const start = text.indexOf('{')
      const end = text.lastIndexOf('}')
      if (start < 0 || end <= start) {
        reject(new Error('the Windows security check returned an unexpected response'))
        return
      }
      try {
        resolve(JSON.parse(text.slice(start, end + 1)))
      } catch (problem) {
        reject(new Error('the Windows security check returned unreadable JSON'))
      }
    })
  })
}

export async function collectDeviceSecurity(options = {}) {
  const platform = process.platform
  if (platform !== 'win32') {
    return {
      ok: true,
      supported: false,
      platform,
      generatedAt: new Date().toISOString(),
      posture: 'partial',
      summary: { good: 0, attention: 0, risk: 0, unknown: 0, info: 0 },
      checks: [],
      machine: { os: platform, version: '' },
      note: 'Device security checks are currently available on Windows hosts only, so nothing was verified on this machine.',
    }
  }
  const raw = await runWindowsProbe(options.timeoutMs || PROBE_TIMEOUT_MS)
  const assessment = assessDeviceSecurity(raw)
  return Object.assign({ ok: true, supported: true, platform, generatedAt: new Date().toISOString() }, assessment)
}

const SCREEN_CAPTURE_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
$x = [int]$env:AIOS_CAPTURE_X
$y = [int]$env:AIOS_CAPTURE_Y
$width = [int]$env:AIOS_CAPTURE_W
$height = [int]$env:AIOS_CAPTURE_H
$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
  $graphics.CopyFromScreen($x, $y, 0, 0, (New-Object System.Drawing.Size($width, $height)))
  $stream = New-Object System.IO.MemoryStream
  try {
    $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    [Console]::Out.Write([Convert]::ToBase64String($stream.ToArray()))
  } finally {
    $stream.Dispose()
  }
} finally {
  $graphics.Dispose()
  $bitmap.Dispose()
}
`

export function parseCaptureRegion(searchParams) {
  const values = ['x', 'y', 'width', 'height'].map((name) => Number(searchParams.get(name)))
  if (values.some((value) => !Number.isFinite(value))) {
    return { ok: false, error: 'Capture region needs numeric x, y, width, and height.' }
  }
  const region = {
    x: Math.round(values[0]),
    y: Math.round(values[1]),
    width: Math.round(values[2]),
    height: Math.round(values[3]),
  }
  if (region.width < 16 || region.height < 16) {
    return { ok: false, error: 'The browser capture region is too small.' }
  }
  if (region.width > 6000 || region.height > 6000 || region.width * region.height > 20000000) {
    return { ok: false, error: 'The browser capture region is too large.' }
  }
  if (Math.abs(region.x) > 100000 || Math.abs(region.y) > 100000) {
    return { ok: false, error: 'The browser capture region is outside the desktop.' }
  }
  return { ok: true, region }
}

export async function captureScreenRegion(region) {
  if (process.platform !== 'win32') {
    throw new Error('Browser screenshots currently require the Windows desktop app.')
  }
  let stdout
  try {
    const result = await execFileAsync('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCREEN_CAPTURE_SCRIPT,
    ], {
      env: Object.assign({}, process.env, {
        AIOS_CAPTURE_X: String(region.x),
        AIOS_CAPTURE_Y: String(region.y),
        AIOS_CAPTURE_W: String(region.width),
        AIOS_CAPTURE_H: String(region.height),
      }),
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: 15000,
      windowsHide: true,
    })
    stdout = result.stdout
  } catch (error) {
    const message = error && error.killed ? 'the browser screenshot timed out' : (error && error.message ? error.message : String(error))
    throw new Error('Browser screenshots are unavailable on this display (' + message + ').')
  }
  const base64 = String(stdout || '').trim()
  if (!base64) throw new Error('The browser screenshot produced no image.')
  return {
    dataUrl: 'data:image/png;base64,' + base64,
    width: region.width,
    height: region.height,
  }
}

export async function handleBrowserCaptureRequest(request) {
  const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
  if (method !== 'GET') {
    return jsonResponse(405, { ok: false, error: 'Browser capture is read-only; use GET.' })
  }
  const marker = request && request.headers && typeof request.headers.get === 'function'
    ? request.headers.get('x-aios-capture')
    : null
  if (marker !== 'browser-pane') {
    return jsonResponse(403, { ok: false, error: 'Browser capture requires the browser-pane request marker.' })
  }
  let url
  try {
    url = new URL(request.url, 'http://127.0.0.1')
  } catch (error) {
    return jsonResponse(400, { ok: false, error: 'Invalid browser capture URL.' })
  }
  const parsed = parseCaptureRegion(url.searchParams)
  if (!parsed.ok) return jsonResponse(400, { ok: false, error: parsed.error })
  const result = await captureScreenRegion(parsed.region)
  return jsonResponse(200, Object.assign({ ok: true }, result))
}
