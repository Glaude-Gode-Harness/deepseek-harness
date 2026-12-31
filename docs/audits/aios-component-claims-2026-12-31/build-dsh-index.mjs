// Build the pinned DSH component-name index used by the claims register verifier.
// Read-only against the pinned checkout; writes only this audit folder.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..', '..')
const PIN = process.env.DSH_PINNED_SOURCE || 'C:/Apps/ai-os-bundle/repos/deepseek-harness'
const INVENTORY = path.join(REPO, 'docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json')

export const PACKAGES = [
  'ui-primitives', 'ui-chat', 'ui-conversation', 'ui-trajectory', 'ui-session-panel', 'ui-deliverables',
  'ui-attachment', 'ui-reference', 'ui-commands', 'ui-approval', 'ui-user-questions', 'ui-theme',
  'ui-layout', 'ui-goal', 'ui-plan', 'ui-schedule', 'ui-code-viewer', 'ui-sidebar-browser',
  'ui-connector-account', 'ui-permission-presets', 'ui-shortcuts', 'ui-settings-account', 'ui-plugin-manager',
  'ui-sidebar-right', 'ui-sidebar-files', 'ui-dockkit', 'ui-subagent', 'ui-jobs', 'ui-agent-team',
  'ui-secret-mask', 'ui-workspace', 'ui-skill', 'ui-open-in-app', 'ui-sidebar-documentpreview',
  'ui-settings', 'ui-settings-general', 'ui-input-trigger', 'ui-model-selection', 'ui-sidebar', 'ui-slots',
  'ui-brand-official', 'ui-account-notifications', 'ui-directory-picker-browse',
]

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, acc)
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) acc.push(p)
  }
  return acc
}

const inventory = JSON.parse(fs.readFileSync(INVENTORY, 'utf8'))
const packages = {}
const missing = []
for (const dir of PACKAGES) {
  const srcDir = path.join(PIN, 'packages', 'client', dir, 'src')
  if (!fs.existsSync(srcDir)) { missing.push(dir); continue }
  const names = new Set()
  for (const file of walk(srcDir)) {
    const text = fs.readFileSync(file, 'utf8')
    for (const m of text.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const)\s+([A-Z][A-Za-z0-9_$]*)/g)) names.add(m[1])
  }
  const meta = (inventory.client_packages || []).find((p) => p.dir === dir) || {}
  packages[dir] = { name: meta.name || ('@deepseek-ai/dsh-client-' + dir), version_pin: meta.version_pin || null, exports: [...names].sort() }
}
const pinRevision = inventory.revisions && inventory.revisions.pin ? inventory.revisions.pin : null
const out = {
  schema: 'aios.dsh-component-index/1',
  generated_at_utc: new Date().toISOString(),
  generated_by: 'docs/audits/aios-component-claims-2026-12-31/build-dsh-index.mjs',
  status: 'Read-only generated evidence. Names are actual uppercase exports found under packages/client/<pkg>/src in the pinned checkout; not a plan approval.',
  source_root: PIN,
  dsh_version: '0.4.0-rc.1',
  baseline: pinRevision,
  method: 'Regex scan of export (default) function|class|const [A-Z]* across each package src; sorted unique. Runtime export visibility is not asserted; names are the source-level component exports.',
  packages,
  missing,
}
fs.writeFileSync(path.join(HERE, 'dsh-component-index.json'), JSON.stringify(out, null, 2) + '\n', 'utf8')
console.log('wrote dsh-component-index.json:', Object.keys(packages).length, 'packages;', 'missing:', missing.join(', ') || 'none')
for (const d of Object.keys(packages)) console.log('  ' + d + ': ' + packages[d].exports.length + ' exports; ' + packages[d].name)
