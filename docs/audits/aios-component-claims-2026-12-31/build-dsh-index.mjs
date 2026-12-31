// Build the pinned DSH component-name index used by the claims register verifier.
// Scans ALL 84 inventory client packages plus the pinned experimental/timeline client packages.
// Read-only against the pinned checkout; writes only this audit folder.
// Fails closed (non-zero exit, no write) when the pin is missing/partial or its commit/version
// does not match the inventory baseline. Output is deterministic and host-path-free.
import fs from 'node:fs'
import path from 'node:path'
import { HERE, REPO, INVENTORY_REL, PIN_ROOT_ENV, readJson, packageSpecs, derivePinIndex, pinRoot } from './common.mjs'

const OUT = path.join(HERE, 'dsh-component-index.json')
const inventoryPath = path.join(REPO, INVENTORY_REL)
let inventory
try { inventory = readJson(inventoryPath) } catch (e) {
  console.error('BUILD FAILED: cannot read DSH inventory ' + INVENTORY_REL + ': ' + e.message)
  process.exit(1)
}
const specs = packageSpecs(inventory)
const derived = derivePinIndex({ pin: pinRoot(), inventory, specs })
if (derived.errors.length || !derived.packages) {
  console.error('BUILD FAILED: refused to write dsh-component-index.json (previous index left untouched)')
  for (const e of derived.errors) console.error(' - ' + e)
  process.exit(1)
}
const base = derived.baseline
const out = {
  schema: 'aios.dsh-component-index/2',
  generated_by: 'docs/audits/aios-component-claims-2026-12-31/build-dsh-index.mjs',
  status: 'Read-only generated evidence. Deterministic source-level uppercase export list for every pinned client package and the pinned experimental/timeline UI packages; not a plan approval. Runtime visibility/mount is not asserted.',
  pin: {
    logical_ref: 'deepseek-harness@' + base.git_commit,
    dsh_version: base.dsh_version,
    env_override: PIN_ROOT_ENV,
    note: 'Local checkout path is never recorded in this artifact. verify-register.mjs re-derives this index from the pin and fails closed when the pin cannot be checked.',
  },
  dsh_version: base.dsh_version,
  baseline: {
    git_commit: base.git_commit,
    dsh_version: base.dsh_version,
    slot_entries: base.slot_entries,
    slot_entries_fork: base.slot_entries_fork,
    inventory_client_packages: base.inventory_client_packages,
    experimental_packages: specs.filter((s) => s.kind === 'experimental').length,
  },
  method: 'Deterministic regex scan of exported uppercase declarations (export [default] [async] function|class|const [A-Z]*) and named export { ... } re-exports across each package src; sorted unique. Constant-like uppercase names are included; see README for what that means.',
  counts: derived.counts,
  packages: derived.packages,
  missing: [],
}
const text = JSON.stringify(out, null, 2) + '\n'
if (/[A-Za-z]:[\\/]/.test(text) || /(?:^|["'\s])\/(?:Users|home)\//.test(text)) {
  console.error('BUILD FAILED: generated index contains a host-absolute path; refusing to write')
  process.exit(1)
}
fs.writeFileSync(OUT, text, 'utf8')
console.log('wrote dsh-component-index.json:', derived.counts.total_packages, 'packages (' + derived.counts.client_packages_indexed + ' client + ' + derived.counts.experimental_packages_indexed + ' experimental/timeline);', derived.counts.uppercase_exports, 'uppercase exports; missing: none')
console.log('pin baseline:', base.git_commit, '@', base.dsh_version, '| pinned slots:', base.slot_entries, '| fork slots:', base.slot_entries_fork)
