import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { assessDeviceSecurity, listDecisionArtifacts, recordDecisionFromChat } from '../index.js'

const root = resolve(import.meta.dirname, '..')
const updates = join(root, 'docs', 'updates')
const latestFile = '2026-12-29-P-27-03.json'

function tempUpdates() {
  const dir = mkdtempSync(join(tmpdir(), 'aios-decision-prompts-'))
  copyFileSync(join(updates, '2026-12-29-P-27.json'), join(dir, '2026-12-29-P-27.json'))
  copyFileSync(join(updates, latestFile), join(dir, latestFile))
  return dir
}

test('decision API lists one current artifact per project with decision fields only', () => {
  const dir = tempUpdates()
  try {
    const artifacts = listDecisionArtifacts({ dir })
    assert.equal(artifacts.length, 1)
    assert.equal(artifacts[0].file, latestFile)
    assert.equal(artifacts[0].id, 'UPD-2026-12-29-P27-03')
    assert.equal(artifacts[0].decisions.length, 10)
    const first = artifacts[0].decisions[0]
    assert.equal(first.id, 'D1')
    assert.ok(first.question.length > 20)
    assert.ok(first.options.length >= 2)
    assert.ok(first.options.every((option) => option.id && option.label && option.effect))
    assert.equal('deliverables' in first.options[0], false, 'chat summaries must not expose full option deliverables')
    assert.equal('evidence' in first, false, 'chat summaries must not expose evidence payloads')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('owner decision from chat is recorded durably in the update artifact and its Markdown', () => {
  const dir = tempUpdates()
  try {
    const fixturePath = join(dir, latestFile)
    const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'))
    const fixtureDecision = fixture.decisions.find((entry) => entry.id === 'D1')
    fixtureDecision.status = 'open'
    fixtureDecision.decision = null
    fixtureDecision.decidedBy = null
    fixtureDecision.decidedAt = null
    const fixtureGate = fixture.gates.find((entry) => entry.id === 'GATE-D1')
    fixtureGate.status = 'open'
    fixtureGate.checks = []
    writeFileSync(fixturePath, JSON.stringify(fixture, null, 2) + '\n', 'utf8')
    const result = recordDecisionFromChat({ file: latestFile, decisionId: 'D1', optionId: 'A' }, { dir })
    const decision = result.decisions.find((entry) => entry.id === 'D1')
    assert.equal(decision.status, 'decided')
    assert.equal(decision.decision, 'A')
    assert.equal(decision.decidedBy, 'owner')
    assert.ok(decision.decidedAt)

    const updated = JSON.parse(readFileSync(join(dir, latestFile), 'utf8'))
    assert.equal(updated.decisions.find((entry) => entry.id === 'D1').decision, 'A')
    assert.equal(updated.gates.find((entry) => entry.id === 'GATE-D1').status, 'pass')
    assert.match(updated.gates.find((entry) => entry.id === 'GATE-D1').checks.at(-1).evidence, /decision: D1=A recorded by owner/)
    assert.ok(existsSync(join(dir, latestFile.replace(/\.json$/, '.md'))))
    assert.match(readFileSync(join(dir, latestFile.replace(/\.json$/, '.md')), 'utf8'), /Vault MCP server architecture/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('decision recording rejects path traversal, unknown decisions and invalid options', () => {
  const dir = tempUpdates()
  try {
    assert.throws(() => recordDecisionFromChat({ file: '../outside.json', decisionId: 'D1', optionId: 'A' }, { dir }), /basename/)
    assert.throws(() => recordDecisionFromChat({ file: latestFile, decisionId: 'D999', optionId: 'A' }, { dir }), /unknown_decision/)
    assert.throws(() => recordDecisionFromChat({ file: latestFile, decisionId: 'D1', optionId: 'Z' }, { dir }), /unknown_option/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Watchdog attention posture is driven by concrete flagged checks', () => {
  const assessment = assessDeviceSecurity({
    os: { caption: 'Microsoft Windows 11 Pro', version: '10.0.26100' },
    avProducts: [{ name: 'Windows Defender', state: 397568 }],
    defender: { antivirusEnabled: true, realTimeProtectionEnabled: true, signatureAge: 1, quickScanAge: 3 },
    firewall: [{ name: 'Domain', enabled: true }, { name: 'Private', enabled: true }, { name: 'Public', enabled: true }],
    encryption: { protectionStatus: 'On', volumeStatus: 'FullyEncrypted', encryptionPercentage: 100 },
    screenSaver: { active: '1', secure: '1', timeout: '600' },
    systemPolicy: { inactivityTimeoutSecs: 0, enableLua: 0 },
    rdpDeny: 1,
    localAccounts: { available: true, enabledCount: 2, guestEnabled: false, adminEnabled: false },
    remoteTools: [],
    listenerCount: 4,
    latestUpdate: { id: 'KB123456', installedOn: '2026-12-23T12:00:00Z' },
    systemIntegrity: { checked: 9, suspicious: [] },
    failedSignIns: { available: true, count: 0, truncated: false },
    defenderDetections: { available: true, count: 0, truncated: false },
    newServices: { available: true, count: 0, truncated: false },
  }, Date.parse('2026-12-28T12:00:00Z'))
  assert.equal(assessment.posture, 'attention')
  const flagged = assessment.checks.filter((item) => item && (item.status === 'risk' || item.status === 'attention'))
  assert.ok(flagged.length >= 1)
  assert.ok(flagged.some((item) => item.id === 'uac' && item.status === 'attention'))
})

test('modern Windows Require a password on wakeup clears the screen-lock warning', () => {
  const assessment = assessDeviceSecurity({
    systemPolicy: { enableLua: 1 },
    screenSaver: { active: '1', secure: '', timeout: '' },
    signInPolicy: { consoleLockAc: 1, consoleLockDc: 1, delayLockInterval: null },
  }, Date.parse('2026-12-28T12:00:00Z'))
  const screenLock = assessment.checks.find((item) => item.id === 'screen-lock')
  assert.equal(screenLock.status, 'good')
  assert.equal(screenLock.label, 'Sign-in lock')
})

test('screen-off timeout without a sign-in lock remains attention with the exact remediation', () => {
  const assessment = assessDeviceSecurity({
    systemPolicy: { enableLua: 1 },
    screenSaver: { active: '1', secure: '', timeout: '' },
    signInPolicy: { consoleLockAc: 0, consoleLockDc: 0, delayLockInterval: null },
  }, Date.parse('2026-12-28T12:00:00Z'))
  const screenLock = assessment.checks.find((item) => item.id === 'screen-lock')
  assert.equal(screenLock.status, 'attention')
  assert.match(screenLock.detail, /Require a password on wakeup/)
  assert.match(screenLock.detail, /Settings > Accounts > Sign-in options/)
})
