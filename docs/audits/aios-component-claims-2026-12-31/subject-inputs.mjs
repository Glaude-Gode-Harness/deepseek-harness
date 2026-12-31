// Read-only helper: print the staleness-binding inputs that a REAL verification record must carry
// for one claim/flow/intent (R-03). It never writes anything.
// Usage: node docs/audits/aios-component-claims-2026-12-31/subject-inputs.mjs <claim|flow|intent> <ID>
// Example: node .../subject-inputs.mjs claim SH-01
// The printed object is { kind, id, subject_sha256, source_sha256, code_revision:{git_head, worktree_diff_sha256} }.
// Recompute it AFTER building the register at the commit/revision you verified; records go STALE when
// client.js/index.js/authoring data/register/index/HEAD changes.
import path from 'node:path'
import { HERE, REPO, readJson, readGitHead, subjectSha256, sourceHashes, worktreeFingerprint } from './common.mjs'

const [kind, id] = process.argv.slice(2)
if (!['claim', 'flow', 'intent'].includes(kind) || !id) {
  console.error('usage: node subject-inputs.mjs <claim|flow|intent> <ID>')
  process.exit(2)
}
const reg = readJson(path.join(HERE, 'register.json'))
let subject = null
if (kind === 'claim') subject = (reg.claims || []).find((c) => c.id === id)
else if (kind === 'flow') subject = (reg.flows || []).find((f) => f.id === id)
else subject = (reg.intents || []).find((i) => i.id === id)
if (!subject) { console.error(`${kind} ${id} not found in register.json`); process.exit(1) }
let gitHead = null
try { gitHead = readGitHead(REPO) } catch (e) { console.error('cannot read repository HEAD: ' + e.message); process.exit(1) }
const out = {
  kind, id,
  subject_sha256: subjectSha256(kind, subject),
  source_sha256: sourceHashes(REPO),
  code_revision: { git_head: gitHead, worktree_diff_sha256: worktreeFingerprint(REPO) },
}
console.log(JSON.stringify(out, null, 2))
