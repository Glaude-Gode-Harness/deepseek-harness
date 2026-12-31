#!/usr/bin/env node
/**
 * Review-ledger and reconciliation controls for AI OS plans.
 *
 * Enforces four controls that the completed-work review process previously lacked:
 *   1. The review ledger and review evidence are append-only: a recorded gate
 *      result may be superseded by a later review, never deleted or rewritten;
 *      the ledger itself must extend (never rewrite) its committed prefix.
 *   2. A completed-work review pass covers its target revision only while the
 *      candidate tree (HEAD plus uncommitted changes) is HEAD, the target, or a
 *      descendant whose diff from the target is review/audit evidence only.
 *      Review evidence lives under `.review/` and `docs/audits/`. Owner-facing
 *      governance artifacts under `docs/updates/` and `docs/decisions/` are NOT
 *      evidence-only: a governance change after the reviewed target fails as
 *      STALE unless the artifact is an owner-approved decision or the change is
 *      covered by a fresh completed-work review at the candidate commit.
 *   3. Every file changed since design.baseCommit must either be declared in
 *      design.fileStructure or acknowledged in
 *      .review/evidence-acknowledgements.json. Review/audit evidence may be
 *      acknowledged as evidence; a governance artifact must be acknowledged as
 *      `governance-artifact` and must be owner-approved or covered by the latest
 *      completed-work pass. A changed code/test/plan file cannot be acknowledged
 *      as evidence; it must be declared.
 *      Pinned external reference snapshots declared in the manifest (see
 *      design.referenceSnapshots or openSourceRepos entries with localPath) are
 *      excluded from the changed-file audit only when every declaration is
 *      valid, pinned and rooted in a real directory under references/.
 *   4. Head-moving history rewrites (reset/rebase/amend/filter-branch visible in
 *      the HEAD reflog) require a recorded reason and content check in
 *      .review/history-operations.jsonl. Path-limited index resets are recorded
 *      with a reason and a check that excluded content still exists.
 *
 * Usage:
 *   node scripts/review-ledger.mjs check [--root <dir>] [--manifest <relative path>] [--json]
 *
 * Dependency-free (Node builtins only). Read-only: never writes a tracked file.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_MANIFEST = 'plans/aios-plugin-distribution.manifest.json'
const LEDGER_PATH = '.review/review-ledger.jsonl'
const ACK_PATH = '.review/evidence-acknowledgements.json'
const HISTORY_PATH = '.review/history-operations.jsonl'
const LEDGER_SCHEMA = 'aios.review-ledger/1'
const ACK_SCHEMA = 'aios.evidence-acknowledgements/1'
const HISTORY_SCHEMA = 'aios.history-operations/1'

// A completed-work pass may be extended only by review/audit evidence. These
// are the roots whose changes never alter executable, build or specification
// behaviour and never change an owner-facing governance decision.
const EVIDENCE_ONLY_ROOTS = ['.review/', 'docs/audits/']

// Owner-decision and governance artifacts. They are deliberately NOT
// evidence-only: an agent-written question register or a changed owner-facing
// record must be covered by a fresh review, or be an owner-approved decision,
// before it can sit under an earlier completed-work pass.
const GOVERNANCE_ROOTS = ['docs/updates/', 'docs/decisions/']

// Pinned external reference snapshots. The manifest schema closes design, so
// the live manifest carries the declarations on openSourceRepos entries that
// have a localPath; review-ledger also understands design.referenceSnapshots
// for manifests whose schema admits it. A declaration may excuse changed paths
// only under a real directory strictly inside references/.
const REFERENCE_SNAPSHOT_PREFIX = 'references/'
const REFERENCE_REPOSITORY_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]*[A-Za-z0-9])?\/[A-Za-z0-9](?:[A-Za-z0-9_.-]*[A-Za-z0-9])?$/

// Historical ledger entries recorded before this classification was introduced
// are validated against the roots that were in force when they were recorded;
// their recorded evidenceOnlyThrough file lists are not rewritten.
const GOVERNANCE_CLASSIFICATION_RECORDED_AT = '2026-12-30T10:00:00.000Z'

// Files under .review/ that are intentionally mutable evidence infrastructure.
// Every other tracked file under .review/ is immutable review evidence.
const MUTABLE_REVIEW_FILES = new Set([
  '.review/gate-result.json',
  LEDGER_PATH,
  ACK_PATH,
  HISTORY_PATH,
])

const REWRITE_KINDS = [
  { kind: 'head-reset', test: (subject) => /^reset:\s/.test(subject) },
  { kind: 'commit-amend', test: (subject) => /^commit \(amend\)/.test(subject) },
  { kind: 'rebase', test: (subject) => /^rebase\b/.test(subject) },
  { kind: 'filter-branch', test: (subject) => /^filter-branch\b/.test(subject) },
]

class GateFailure extends Error {}

function parseArgs(argv) {
  const args = { command: 'check', root: REPO_ROOT, manifest: DEFAULT_MANIFEST, json: false }
  const rest = [...argv]
  if (rest.length > 0 && !rest[0].startsWith('--')) args.command = rest.shift()
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i]
    if (token === '--json') args.json = true
    else if (token === '--root') args.root = path.resolve(rest[++i] ?? '')
    else if (token === '--manifest') args.manifest = rest[++i] ?? ''
    else throw new GateFailure(`unknown argument: ${token}`)
  }
  if (args.command !== 'check') throw new GateFailure(`unknown command: ${args.command}`)
  if (!args.manifest) throw new GateFailure('--manifest requires a repository-relative path')
  return args
}

function git(root, args, { allowFail = false } = {}) {
  const result = spawnSync(
    'git',
    ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false', ...args],
    {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
      env: {
        ...process.env,
        GIT_OPTIONAL_LOCKS: '0',
        GIT_TERMINAL_PROMPT: '0',
      },
    },
  )
  if (result.error) {
    if (allowFail) return { ok: false, status: -1, stdout: '', stderr: result.error.message }
    throw new GateFailure(`git ${args.join(' ')} could not run: ${result.error.message}`)
  }
  if (result.status !== 0 && !allowFail) {
    throw new GateFailure(`git ${args.join(' ')} failed: ${String(result.stderr || '').trim()}`)
  }
  return { ok: result.status === 0, status: result.status, stdout: result.stdout || '', stderr: result.stderr || '' }
}

function gitBuffer(root, args) {
  const result = spawnSync(
    'git',
    ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false', ...args],
    {
      cwd: root,
      encoding: null,
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' },
    },
  )
  if (result.error || result.status !== 0) return null
  return Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout || '')
}

// -z disables git's core.quotePath escaping, so non-ASCII reference snapshot
// paths arrive as real repository-relative paths and can be matched to roots.
function gitDiffNames(root, from, to) {
  const result = git(root, ['diff', '--name-only', '-z', from, to])
  return result.stdout.split('\0').filter(Boolean)
}

function revParse(root, revision) {
  if (typeof revision !== 'string' || revision.trim() === '') return null
  const result = git(root, ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`], { allowFail: true })
  if (!result.ok) return null
  const sha = result.stdout.trim()
  return /^[0-9a-f]{40}$/.test(sha) ? sha : null
}

function isAncestor(root, ancestor, descendant) {
  const result = git(root, ['merge-base', '--is-ancestor', ancestor, descendant], { allowFail: true })
  return result.status === 0
}

// Two revision labels agree when they are identical, or when both are commit
// hashes (short or full) that resolve to the same commit. A review record that
// names the reviewed commit by an unambiguous short hash and a ledger entry
// that stores the full hash describe the same review; comparing only the raw
// strings produced a false mismatch (T-866 seq 6) that could not be repaired
// by rewriting immutable review evidence. Non-hash labels (plan names) still
// require exact equality.
function revisionsAgree(root, left, right) {
  if (left === right) return true
  const a = String(left === undefined || left === null ? '' : left).trim()
  const b = String(right === undefined || right === null ? '' : right).trim()
  if (a === '' || b === '') return false
  if (!/^[0-9a-f]{7,40}$/i.test(a) || !/^[0-9a-f]{7,40}$/i.test(b)) return false
  const ra = revParse(root, a)
  const rb = revParse(root, b)
  return Boolean(ra && rb && ra === rb)
}

function isUnderRoot(relativePath, roots) {
  return roots.some((prefix) => relativePath === prefix.slice(0, -1) || relativePath.startsWith(prefix))
}

function isReviewEvidence(relativePath) {
  return isUnderRoot(relativePath, EVIDENCE_ONLY_ROOTS)
}

function isGovernanceArtifact(relativePath) {
  return isUnderRoot(relativePath, GOVERNANCE_ROOTS)
}

function referenceSnapshotRootsOverlap(left, right) {
  const a = left.toLowerCase()
  const b = right.toLowerCase()
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
}

// Resolve declared pinned reference snapshot roots fail-closed. Any malformed
// declaration (including overlap, escape or a missing directory) voids the
// whole declaration set and adds a problem, so the file-change audit cannot
// silently exclude paths on a bad declaration.
function resolveReferenceSnapshots(root, manifest, problems) {
  const declarations = []
  let present = false
  let malformed = false

  const design = manifest && manifest.design !== null && typeof manifest.design === 'object' && !Array.isArray(manifest.design)
    ? manifest.design
    : null
  if (design && Object.prototype.hasOwnProperty.call(design, 'referenceSnapshots')) {
    present = true
    const list = design.referenceSnapshots
    if (!Array.isArray(list)) {
      problems.push('reference snapshots: design.referenceSnapshots must be an array when present')
      malformed = true
    } else {
      list.forEach((entry, index) => {
        const label = `reference snapshots: design.referenceSnapshots[${index}]`
        if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
          problems.push(`${label} must be an object`)
          malformed = true
          return
        }
        declarations.push({ label, root: entry.root, repository: entry.repository, commit: entry.commit })
      })
    }
  }

  if (manifest && Object.prototype.hasOwnProperty.call(manifest, 'openSourceRepos')) {
    const list = manifest.openSourceRepos
    if (!Array.isArray(list)) {
      problems.push('reference snapshots: openSourceRepos must be an array when present')
      malformed = true
    } else {
      list.forEach((entry, index) => {
        if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return
        if (!Object.prototype.hasOwnProperty.call(entry, 'localPath')) return
        present = true
        declarations.push({
          label: `reference snapshots: openSourceRepos[${index}]`,
          root: entry.localPath,
          repository: entry.name,
          commit: entry.commit,
        })
      })
    }
  }

  if (!present) return { declared: false, roots: [], declarations: [] }

  let valid = !malformed
  const seenRoots = []
  for (const declaration of declarations) {
    const { label, root: declaredRoot, repository, commit } = declaration
    let ok = true
    const rootIsSafe = safeRelative(declaredRoot)
    const rootInReferences = rootIsSafe && declaredRoot.startsWith(REFERENCE_SNAPSHOT_PREFIX) && declaredRoot.length > REFERENCE_SNAPSHOT_PREFIX.length
    if (!rootIsSafe || !rootInReferences) {
      if (!rootIsSafe) problems.push(`${label}: root must be a safe repository-relative path under references/`)
      else problems.push(`${label}: root ${JSON.stringify(declaredRoot)} must be under references/`)
      ok = false
    } else {
      const absolute = path.join(root, declaredRoot)
      let stat = null
      try {
        stat = fs.lstatSync(absolute)
      } catch {
        stat = null
      }
      if (stat === null) {
        problems.push(`${label}: root ${declaredRoot} does not exist on disk`)
        ok = false
      } else if (!stat.isDirectory()) {
        problems.push(`${label}: root ${declaredRoot} must be a directory`)
        ok = false
      } else {
        try {
          const referencesReal = fs.realpathSync(path.join(root, 'references'))
          const rootReal = fs.realpathSync(absolute)
          const relative = path.relative(referencesReal, rootReal)
          if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
            problems.push(`${label}: root ${declaredRoot} resolves outside references/`)
            ok = false
          }
        } catch (error) {
          problems.push(`${label}: root ${declaredRoot} cannot be resolved under references/: ${error.message}`)
          ok = false
        }
      }
    }
    if (typeof repository !== 'string' || !REFERENCE_REPOSITORY_PATTERN.test(repository)) {
      problems.push(`${label}: repository must be a non-empty owner/name`)
      ok = false
    }
    if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit)) {
      problems.push(`${label}: commit must be a 40-character lowercase hex SHA`)
      ok = false
    }
    if (rootIsSafe) {
      const overlap = seenRoots.find((previous) => referenceSnapshotRootsOverlap(previous.root, declaredRoot))
      if (overlap) {
        problems.push(`${label}: root ${declaredRoot} overlaps or duplicates declared snapshot root ${overlap.root}`)
        ok = false
      }
      seenRoots.push({ root: declaredRoot })
    }
    if (!ok) valid = false
  }

  if (!valid) return { declared: true, roots: [], declarations }
  return { declared: true, roots: declarations.map((declaration) => declaration.root), declarations }
}

// Kept as the exported name used by callers/tests: only review/audit evidence
// is evidence-only.
function isEvidenceOnly(relativePath) {
  return isReviewEvidence(relativePath)
}

// A governance artifact is owner-approved only when it is a validated-shaped
// project-update JSON (or its rendered .md sibling) whose decisions are ALL
// decided by the owner/human and named a concrete option and timestamp. A
// question register with open decisions is never owner-approved.
function isOwnerApprovedGovernanceArtifact(root, relativePath) {
  if (!isGovernanceArtifact(relativePath)) return false
  if (!relativePath.startsWith('docs/updates/')) return false
  let jsonPath = null
  if (relativePath.endsWith('.json')) jsonPath = relativePath
  else if (relativePath.endsWith('.md')) jsonPath = relativePath.slice(0, -3) + '.json'
  if (jsonPath === null || !safeRelative(jsonPath)) return false
  const absolute = path.join(root, jsonPath)
  if (!fs.existsSync(absolute)) return false
  let data
  try {
    data = JSON.parse(fs.readFileSync(absolute, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    return false
  }
  if (data === null || typeof data !== 'object' || data.schema !== 'aios.project-update/1') return false
  const decisions = Array.isArray(data.decisions) ? data.decisions : []
  if (decisions.length === 0) return false
  return decisions.every((decision) => {
    if (decision === null || typeof decision !== 'object') return false
    return decision.status === 'decided'
      && typeof decision.decision === 'string' && decision.decision.trim() !== ''
      && typeof decision.decidedBy === 'string' && /^(owner$|human:)/.test(decision.decidedBy)
      && typeof decision.decidedAt === 'string' && !Number.isNaN(Date.parse(decision.decidedAt))
  })
}

function latestCompletedWorkPass(entries, planId) {
  const relevant = entries.filter((entry) => entry && entry.planId === planId && entry.reviewType === 'completed_work')
  if (relevant.length === 0) return null
  const latest = relevant[relevant.length - 1]
  return latest.decision === 'pass' ? latest : null
}

// A governance artifact is covered by the latest pass when it already existed
// at the reviewed target and has not changed since (no committed or working
// tree diff from the target to that path).
function isCoveredByCompletedWorkPass(root, entries, planId, relativePath) {
  const latest = latestCompletedWorkPass(entries, planId)
  if (latest === null) return false
  const target = revParse(root, latest.targetRevision)
  if (!target) return false
  if (!existsAtCommit(root, target, relativePath)) return false
  const diff = git(root, ['diff', '--name-only', target, '--', relativePath], { allowFail: true })
  return diff.status === 0 && diff.stdout.trim() === ''
}

function safeRelative(value) {
  if (typeof value !== 'string' || value.length === 0) return false
  if (value.includes('\\') || value.startsWith('/') || /^[A-Za-z]:/.test(value)) return false
  const segments = value.split('/')
  return segments.every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function normalizeLines(text) {
  return text.replace(/\r\n/g, '\n').split('\n').filter((line, index, all) => !(index === all.length - 1 && line === ''))
}

function readJsonFile(file, label, problems) {
  let raw
  try {
    raw = fs.readFileSync(file)
  } catch (error) {
    problems.push(`${label}: cannot read: ${error.message}`)
    return null
  }
  try {
    return { raw, data: JSON.parse(raw.toString('utf8')) }
  } catch (error) {
    problems.push(`${label}: invalid JSON: ${error.message}`)
    return null
  }
}

function parseJsonl(file, label, problems) {
  let raw
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch (error) {
    problems.push(`${label}: cannot read: ${error.message}`)
    return null
  }
  const lines = normalizeLines(raw)
  if (lines.length === 0) {
    problems.push(`${label}: is empty`)
    return null
  }
  const entries = []
  lines.forEach((line, index) => {
    if (line.trim() === '') {
      problems.push(`${label}: blank line at line ${index + 1}; append-only JSONL has one object per line`)
      return
    }
    try {
      const entry = JSON.parse(line)
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
        problems.push(`${label}: line ${index + 1} must be a JSON object`)
        return
      }
      entries.push(entry)
    } catch (error) {
      problems.push(`${label}: line ${index + 1} is not valid JSON: ${error.message}`)
    }
  })
  return entries
}

function isPrefix(prefixLines, fullLines) {
  if (prefixLines.length > fullLines.length) return false
  return prefixLines.every((line, index) => line === fullLines[index])
}

function readLinesAtCommit(root, commit, relativePath) {
  const result = git(root, ['show', `${commit}:${relativePath}`], { allowFail: true })
  if (!result.ok) return null
  return normalizeLines(result.stdout)
}

function existsAtCommit(root, commit, relativePath) {
  const result = git(root, ['cat-file', '-e', `${commit}:${relativePath}`], { allowFail: true })
  return result.ok
}

function headBlobSha(root, relativePath) {
  const buffer = gitBuffer(root, ['cat-file', 'blob', `HEAD:${relativePath}`])
  return buffer === null ? null : sha256(buffer)
}

function statusEntries(root) {
  const result = git(root, ['status', '--porcelain=v1', '-z', '-uall'])
  const tokens = result.stdout.split('\0')
  const entries = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (token === '') continue
    const code = token.slice(0, 2)
    const relativePath = token.slice(3)
    let originalPath = null
    if (code.includes('R') || code.includes('C')) {
      originalPath = tokens[i + 1] ?? null
      i += 1
    }
    entries.push({ code, path: relativePath, originalPath })
  }
  return entries
}

function worktreeChangedPaths(root) {
  const paths = new Set()
  for (const entry of statusEntries(root)) {
    paths.add(entry.path)
    if (entry.originalPath) paths.add(entry.originalPath)
  }
  return [...paths].filter((entry) => safeRelative(entry))
}

function summarizeRecord(record) {
  const checks = Array.isArray(record.checks) ? record.checks : []
  const count = (status) => checks.filter((check) => check && check.status === status).length
  const failing = checks.filter((check) => check && check.status === 'fail')
  const blockingIds = failing
    .filter((check) => check.severity === 'blocker')
    .map((check) => check.id)
    .sort()
  return {
    reviewType: record.review_type,
    targetRevision: record.target && typeof record.target === 'object' ? record.target.revision : undefined,
    baseRevision: record.target && typeof record.target === 'object' ? record.target.base : undefined,
    decision: record.decision,
    checks: checks.length,
    pass: count('pass'),
    fail: count('fail'),
    needsPolicyLegalVerification: count('needs_policy_legal_verification'),
    blocking: blockingIds.length,
    blockingIds,
  }
}

function validateCountsShape(counts, label, problems) {
  if (counts === null || typeof counts !== 'object' || Array.isArray(counts)) {
    problems.push(`${label}: counts must be an object`)
    return false
  }
  for (const field of ['checks', 'pass', 'fail', 'needsPolicyLegalVerification', 'blocking']) {
    if (!Number.isInteger(counts[field]) || counts[field] < 0) {
      problems.push(`${label}: counts.${field} must be a non-negative integer`)
      return false
    }
  }
  if (counts.pass + counts.fail + counts.needsPolicyLegalVerification > counts.checks) {
    problems.push(`${label}: counts.pass + counts.fail + counts.needsPolicyLegalVerification exceeds counts.checks`)
    return false
  }
  return true
}

function validateEvidenceOnlyThrough(root, entry, label, problems) {
  const extension = entry.evidenceOnlyThrough
  if (extension === undefined) return
  if (extension === null || typeof extension !== 'object' || Array.isArray(extension)) {
    problems.push(`${label}.evidenceOnlyThrough must be an object`)
    return
  }
  if (!safeRelative(extension.revision) && !/^[0-9a-f]{7,40}$/i.test(String(extension.revision ?? ''))) {
    problems.push(`${label}.evidenceOnlyThrough.revision must be a revision`)
    return
  }
  if (!Array.isArray(extension.files) || extension.files.length === 0 || extension.files.some((file) => !safeRelative(file))) {
    problems.push(`${label}.evidenceOnlyThrough.files must be a non-empty array of repository-relative paths`)
    return
  }
  if (new Set(extension.files).size !== extension.files.length) {
    problems.push(`${label}.evidenceOnlyThrough.files contains duplicate paths`)
    return
  }
  const target = revParse(root, entry.targetRevision)
  const through = revParse(root, extension.revision)
  if (!target || !through) {
    problems.push(`${label}.evidenceOnlyThrough: target or through revision does not resolve`)
    return
  }
  if (!isAncestor(root, target, through)) {
    problems.push(`${label}.evidenceOnlyThrough: ${extension.revision} is not ${entry.targetRevision} or a descendant of it`)
    return
  }
  const diff = git(root, ['diff', '--name-only', target, through]).stdout.split(/\r?\n/).filter(Boolean).sort()
  const recorded = [...extension.files].sort()
  if (JSON.stringify(diff) !== JSON.stringify(recorded)) {
    problems.push(`${label}.evidenceOnlyThrough.files does not equal the actual diff ${entry.targetRevision}..${extension.revision}`)
  }
  const legacy = !Number.isNaN(Date.parse(entry.recordedAt)) && Date.parse(entry.recordedAt) < Date.parse(GOVERNANCE_CLASSIFICATION_RECORDED_AT)
  const nonEvidence = recorded.filter((file) => {
    if (isReviewEvidence(file)) return false
    if (legacy && isUnderRoot(file, [...EVIDENCE_ONLY_ROOTS, ...GOVERNANCE_ROOTS])) return false
    if (isGovernanceArtifact(file) && isOwnerApprovedGovernanceArtifact(root, file)) return false
    return true
  })
  if (nonEvidence.length > 0) {
    problems.push(`${label}.evidenceOnlyThrough contains non-evidence or unapproved governance change(s): ${nonEvidence.join(', ')}`)
  }
}

function checkReviewEvidenceImmutability(root, problems) {
  const result = git(root, ['log', '--format=@@%H', '--name-status', '--', '.review'], { allowFail: true })
  if (result.ok) {
    const commits = []
    let current = null
    for (const line of result.stdout.split(/\r?\n/)) {
      if (line.startsWith('@@')) {
        current = { commit: line.slice(2).trim(), changes: [] }
        commits.push(current)
      } else if (current && line.trim() !== '') {
        const parts = line.split('\t')
        if (parts.length >= 2) {
          current.changes.push({ status: parts[0].trim(), path: parts[1].trim(), to: parts[2] ? parts[2].trim() : null })
        }
      }
    }
    for (const commit of commits) {
      // Enforcement starts at the first commit that contains the review ledger.
      // Earlier history predates this control and is reconciled separately.
      if (!existsAtCommit(root, commit.commit, LEDGER_PATH)) continue
      const short = commit.commit.slice(0, 7)
      for (const change of commit.changes) {
        const paths = [change.path, ...(change.to ? [change.to] : [])]
        for (const changedPath of paths) {
          if (!changedPath.startsWith('.review/')) continue
          const status = change.status
          if (status.startsWith('D')) {
            problems.push(`review evidence deleted in commit ${short}: ${changedPath}; supersede with a new record, never delete`)
          } else if ((status.startsWith('M') || status.startsWith('R') || status.startsWith('T')) && !MUTABLE_REVIEW_FILES.has(changedPath)) {
            problems.push(`review evidence rewritten in commit ${short}: ${changedPath}; append a superseding record instead of modifying evidence`)
          }
        }
      }
    }
  }
  for (const entry of statusEntries(root)) {
    if (entry.code === '??') continue
    const paths = [entry.path, ...(entry.originalPath ? [entry.originalPath] : [])]
    for (const changedPath of paths) {
      if (!changedPath.startsWith('.review/')) continue
      if (entry.code.includes('D')) {
        problems.push(`review evidence deleted in working tree: ${changedPath}; restore it or supersede with a new record, never delete`)
      } else if ((entry.code.includes('M') || entry.code.includes('R') || entry.code.includes('T')) && !MUTABLE_REVIEW_FILES.has(changedPath)) {
        problems.push(`review evidence modified in working tree: ${changedPath}; append a superseding record instead of modifying evidence`)
      }
    }
  }
}

function checkCompletedWorkTarget(root, entries, planId, problems, notes) {
  const relevant = entries.filter((entry) => entry.planId === planId && entry.reviewType === 'completed_work')
  if (relevant.length === 0) {
    problems.push(`no completed_work review entry exists for plan ${planId}`)
    return
  }
  const latest = relevant[relevant.length - 1]
  if (latest.decision !== 'pass') {
    problems.push(`latest completed_work review for ${planId} at ${latest.targetRevision} is ${latest.decision}; the gate cannot pass on a failing review`)
    return
  }
  const target = revParse(root, latest.targetRevision)
  const head = revParse(root, 'HEAD')
  if (!target) {
    problems.push(`completed_work target revision ${latest.targetRevision} does not resolve to a commit`)
    return
  }
  if (!head) {
    problems.push('HEAD does not resolve to a commit')
    return
  }
  if (!isAncestor(root, target, head)) {
    problems.push(`STALE: completed_work pass at ${latest.targetRevision} is not HEAD or an ancestor of HEAD`)
    return
  }
  const changed = new Set()
  for (const file of gitDiffNames(root, target, head)) changed.add(file)
  for (const file of worktreeChangedPaths(root)) changed.add(file)
  const stale = []
  const unapprovedGovernance = []
  for (const file of changed) {
    if (isReviewEvidence(file)) continue
    if (isGovernanceArtifact(file) && isOwnerApprovedGovernanceArtifact(root, file)) continue
    stale.push(file)
    if (isGovernanceArtifact(file)) unapprovedGovernance.push(file)
  }
  if (stale.length > 0) {
    const parts = []
    const other = stale.filter((file) => !isGovernanceArtifact(file)).sort()
    if (other.length > 0) parts.push(`non-evidence change(s): ${other.join(', ')}`)
    if (unapprovedGovernance.length > 0) parts.push(`governance change(s) requiring owner approval or a fresh review: ${unapprovedGovernance.sort().join(', ')}`)
    problems.push(`STALE: completed_work pass at ${latest.targetRevision} does not cover candidate HEAD ${head.slice(0, 7)}; ${parts.join('; ')}`)
    return
  }
  notes.push(`completed_work pass at ${latest.targetRevision} applies to candidate HEAD ${head.slice(0, 7)} via evidence-only diff (review/audit evidence and owner-approved governance only; ${changed.size} file(s))`)
}

function checkReviewLedger(root, planId, problems, notes) {
  const ledgerFile = path.join(root, LEDGER_PATH)
  if (!fs.existsSync(ledgerFile)) {
    problems.push(`${LEDGER_PATH} is missing; the review ledger is required`)
    return null
  }
  const entries = parseJsonl(ledgerFile, LEDGER_PATH, problems)
  if (entries === null) return null
  if (entries.length === 0) {
    problems.push(`${LEDGER_PATH}: must contain at least one review entry`)
    return null
  }
  const headLines = readLinesAtCommit(root, 'HEAD', LEDGER_PATH)
  const headEntryCount = headLines === null ? 0 : headLines.length
  let previous = null
  entries.forEach((entry, index) => {
    const expectedSeq = index + 1
    const label = `${LEDGER_PATH} seq ${expectedSeq}`
    if (entry.schema !== LEDGER_SCHEMA) problems.push(`${label}: schema must be ${LEDGER_SCHEMA}`)
    if (entry.seq !== expectedSeq) problems.push(`${label}: seq must be ${expectedSeq} (got ${JSON.stringify(entry.seq)})`)
    if (entry.event !== (index === 0 ? 'record' : 'supersede')) {
      problems.push(`${label}: event must be ${index === 0 ? 'record' : 'supersede'}; the ledger is one append-only chain`)
    }
    if (typeof entry.recordedAt !== 'string' || Number.isNaN(Date.parse(entry.recordedAt))) problems.push(`${label}: recordedAt must be an ISO timestamp`)
    if (typeof entry.planId !== 'string' || entry.planId.trim() === '') problems.push(`${label}: planId is required`)
    if (!['plan', 'completed_work'].includes(entry.reviewType)) problems.push(`${label}: reviewType must be plan or completed_work`)
    if (typeof entry.targetRevision !== 'string' || entry.targetRevision.trim() === '') problems.push(`${label}: targetRevision is required`)
    if (typeof entry.baseRevision !== 'string' || entry.baseRevision.trim() === '') problems.push(`${label}: baseRevision is required`)
    if (!['pass', 'fail'].includes(entry.decision)) problems.push(`${label}: decision must be pass or fail`)
    if (!validateCountsShape(entry.counts, label, problems)) return
    if (!Array.isArray(entry.blockingIds) || entry.blockingIds.some((id) => typeof id !== 'string' || id.trim() === '')) {
      problems.push(`${label}: blockingIds must be an array of review check ids`)
    } else if (entry.blockingIds.length !== entry.counts.blocking) {
      problems.push(`${label}: blockingIds length must equal counts.blocking`)
    }
    if (entry.decision === 'pass') {
      if (entry.counts.fail !== 0 || entry.counts.blocking !== 0) problems.push(`${label}: a pass entry must have zero fail and zero blocking counts`)
    } else if (entry.counts.fail < 1 || entry.counts.blocking < 1) {
      problems.push(`${label}: a fail entry must record at least one blocking failure`)
    }
    if (!safeRelative(entry.recordPath) || !entry.recordPath.startsWith('.review/')) {
      problems.push(`${label}: recordPath must be a repository-relative path under .review/`)
      return
    }
    if (typeof entry.recordSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.recordSha256)) {
      problems.push(`${label}: recordSha256 must be a lowercase sha256`)
    }
    const recordFile = path.join(root, entry.recordPath)
    if (!fs.existsSync(recordFile)) {
      problems.push(`${label}: recorded evidence ${entry.recordPath} is missing; review records are preserved, never deleted`)
    } else {
      const bytes = fs.readFileSync(recordFile)
      if (sha256(bytes) !== entry.recordSha256) problems.push(`${label}: ${entry.recordPath} sha256 does not match recordSha256`)
      if (index < headEntryCount) {
        const committedSha = headBlobSha(root, entry.recordPath)
        if (committedSha === null) problems.push(`${label}: ${entry.recordPath} is not committed at HEAD although the ledger entry is committed`)
        else if (committedSha !== entry.recordSha256) problems.push(`${label}: committed ${entry.recordPath} differs from recordSha256`)
      }
      let record
      try {
        record = JSON.parse(bytes.toString('utf8'))
      } catch (error) {
        problems.push(`${label}: ${entry.recordPath} is not valid JSON: ${error.message}`)
        record = null
      }
      if (record !== null) {
        const summary = summarizeRecord(record)
        if (summary.reviewType !== entry.reviewType) problems.push(`${label}: record review_type (${summary.reviewType}) differs from ledger reviewType (${entry.reviewType})`)
        if (!revisionsAgree(root, summary.targetRevision, entry.targetRevision)) problems.push(`${label}: record target revision (${summary.targetRevision}) differs from ledger targetRevision (${entry.targetRevision})`)
        if (!revisionsAgree(root, summary.baseRevision, entry.baseRevision)) problems.push(`${label}: record target base (${summary.baseRevision}) differs from ledger baseRevision (${entry.baseRevision})`)
        if (summary.decision !== entry.decision) problems.push(`${label}: record decision (${summary.decision}) differs from ledger decision (${entry.decision})`)
        for (const field of ['checks', 'pass', 'fail', 'needsPolicyLegalVerification', 'blocking']) {
          if (summary[field] !== entry.counts[field]) problems.push(`${label}: counts.${field} (${entry.counts[field]}) differs from record (${summary[field]})`)
        }
        if (JSON.stringify([...summary.blockingIds].sort()) !== JSON.stringify([...entry.blockingIds].sort())) {
          problems.push(`${label}: blockingIds differ from the record's blocking findings`)
        }
      }
    }
    if (index > 0) {
      if (entry.supersedesSeq !== previous.seq) problems.push(`${label}: supersedesSeq must be the previous entry seq (${previous.seq})`)
      if (entry.supersedesRevision !== previous.targetRevision) problems.push(`${label}: supersedesRevision must equal the previous targetRevision (${previous.targetRevision})`)
      const expectResolved = previous.decision === 'fail' && entry.decision === 'pass' ? previous.counts.blocking : 0
      if (entry.resolvedBlocking !== expectResolved) problems.push(`${label}: resolvedBlocking must be ${expectResolved} (got ${JSON.stringify(entry.resolvedBlocking)})`)
    } else if (entry.supersedesSeq !== undefined || entry.supersedesRevision !== undefined) {
      problems.push(`${label}: the first entry cannot supersede an earlier record`)
    }
    validateEvidenceOnlyThrough(root, entry, label, problems)
    previous = entry
  })

  // Append-only against HEAD and against every committed version of the ledger.
  const currentLines = normalizeLines(fs.readFileSync(ledgerFile, 'utf8'))
  if (headLines !== null && !isPrefix(headLines, currentLines)) {
    problems.push(`append-only: working ${LEDGER_PATH} does not preserve the committed HEAD prefix (existing entries were removed or edited)`)
  }
  const touches = git(root, ['log', '--format=%H', '--', LEDGER_PATH], { allowFail: true })
  if (touches.ok) {
    for (const commit of touches.stdout.split(/\r?\n/).filter(Boolean)) {
      const childLines = readLinesAtCommit(root, commit, LEDGER_PATH)
      if (childLines === null) {
        problems.push(`append-only: ${LEDGER_PATH} was deleted at commit ${commit.slice(0, 7)}`)
        continue
      }
      const parent = revParse(root, `${commit}^`)
      if (!parent) continue
      const parentLines = readLinesAtCommit(root, parent, LEDGER_PATH)
      if (parentLines !== null && !isPrefix(parentLines, childLines)) {
        problems.push(`append-only: commit ${commit.slice(0, 7)} rewrites or removes earlier ${LEDGER_PATH} entries`)
      }
    }
  }

  checkReviewEvidenceImmutability(root, problems)
  checkCompletedWorkTarget(root, entries, planId, problems, notes)
  return { entries, lines: currentLines }
}

function checkFileChangeAudit(root, manifestPath, problems, notes, ledgerEntries = [], planId = '') {
  const manifestFile = path.join(root, manifestPath)
  const manifestRead = readJsonFile(manifestFile, manifestPath, problems)
  if (manifestRead === null) return
  const manifest = manifestRead.data
  const base = manifest.design && typeof manifest.design.baseCommit === 'string' ? manifest.design.baseCommit : ''
  const baseSha = revParse(root, base)
  if (!baseSha) {
    problems.push(`file-change audit: design.baseCommit ${JSON.stringify(base)} does not resolve to a commit`)
    return
  }
  const head = revParse(root, 'HEAD')
  if (!head) {
    problems.push('file-change audit: HEAD does not resolve to a commit')
    return
  }
  const snapshots = resolveReferenceSnapshots(root, manifest, problems)
  const changed = new Set()
  for (const file of gitDiffNames(root, baseSha, head)) changed.add(file)
  for (const file of worktreeChangedPaths(root)) changed.add(file)
  const referenceChanged = snapshots.roots.length > 0
    ? [...changed].filter((file) => snapshots.roots.some((snapshotRoot) => file.startsWith(`${snapshotRoot}/`))).sort()
    : []
  const excluded = new Set(referenceChanged)
  const audited = new Set([...changed].filter((file) => !excluded.has(file)))
  if (snapshots.roots.length > 0) {
    notes.push(`reference snapshots: ${snapshots.roots.length} pinned root${snapshots.roots.length === 1 ? '' : 's'}, ${referenceChanged.length} changed path${referenceChanged.length === 1 ? '' : 's'} excluded`)
  }

  const declared = new Set()
  for (const entry of Array.isArray(manifest.design?.fileStructure) ? manifest.design.fileStructure : []) {
    if (entry && safeRelative(entry.path)) declared.add(entry.path)
  }

  const ackFile = path.join(root, ACK_PATH)
  const ack = new Map()
  if (!fs.existsSync(ackFile)) {
    problems.push(`file-change audit: ${ACK_PATH} is missing; changed files outside design.fileStructure need an evidence acknowledgement`)
  } else {
    const ackRead = readJsonFile(ackFile, ACK_PATH, problems)
    if (ackRead !== null) {
      const data = ackRead.data
      if (data.schema !== ACK_SCHEMA) problems.push(`${ACK_PATH}: schema must be ${ACK_SCHEMA}`)
      if (data.planId !== manifest.planId) problems.push(`${ACK_PATH}: planId ${JSON.stringify(data.planId)} must equal manifest planId ${JSON.stringify(manifest.planId)}`)
      const list = Array.isArray(data.acknowledgements) ? data.acknowledgements : null
      if (list === null) problems.push(`${ACK_PATH}: acknowledgements must be an array`)
      else {
        list.forEach((entry, index) => {
          const label = `${ACK_PATH} acknowledgements[${index}]`
          if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
            problems.push(`${label}: must be an object`)
            return
          }
          if (!safeRelative(entry.path)) {
            problems.push(`${label}: path must be repository-relative`)
            return
          }
          if (ack.has(entry.path)) problems.push(`${label}: duplicate acknowledgement for ${entry.path}`)
          const reviewEvidence = isReviewEvidence(entry.path)
          const governanceArtifact = isGovernanceArtifact(entry.path)
          if (!reviewEvidence && !governanceArtifact) {
            problems.push(`${label}: ${entry.path} is not under an evidence root (review: ${EVIDENCE_ONLY_ROOTS.join(', ')}; governance: ${GOVERNANCE_ROOTS.join(', ')}); implementation files must be declared in design.fileStructure, not acknowledged as evidence`)
          }
          if (governanceArtifact) {
            if (entry.kind !== 'governance-artifact') {
              problems.push(`${label}: ${entry.path} is a governance artifact and must be acknowledged with kind "governance-artifact", not as review evidence`)
            }
            const ownerApproved = isOwnerApprovedGovernanceArtifact(root, entry.path)
            const coveredByReview = isCoveredByCompletedWorkPass(root, ledgerEntries, planId, entry.path)
            if (!ownerApproved && !coveredByReview) {
              problems.push(`${label}: governance artifact ${entry.path} is neither owner-approved nor covered by the latest completed-work pass; a fresh review or owner decision is required`)
            }
          }
          for (const field of ['kind', 'reason', 'acknowledgedIn']) {
            if (typeof entry[field] !== 'string' || entry[field].trim() === '') problems.push(`${label}: ${field} is required`)
          }
          if (!fs.existsSync(path.join(root, entry.path))) {
            problems.push(`${label}: acknowledged evidence ${entry.path} does not exist`)
          }
          ack.set(entry.path, entry)
        })
      }
    }
  }

  const orphans = [...audited].filter((file) => !declared.has(file) && !ack.has(file)).sort()
  if (orphans.length > 0) {
    problems.push(`ORPHAN: changed file(s) not in design.fileStructure and not acknowledged as evidence: ${orphans.join(', ')}`)
  } else {
    const declaredChanged = [...audited].filter((file) => declared.has(file)).length
    const ackChanged = [...audited].filter((file) => !declared.has(file) && ack.has(file)).length
    notes.push(`file-change audit: ${audited.size} changed path(s) = ${declaredChanged} declared + ${ackChanged} acknowledged evidence + 0 orphan`)
  }
}

function contentCheckPasses(root, operation, label, problems) {
  const check = operation.contentCheck
  if (check === null || typeof check !== 'object' || Array.isArray(check)) {
    problems.push(`${label}: contentCheck object is required (reason alone is not a content check)`)
    return false
  }
  if (typeof check.result !== 'string' || check.result.trim() === '') {
    problems.push(`${label}: contentCheck.result is required`)
  }
  if (!Array.isArray(check.paths) || check.paths.length === 0 || check.paths.some((entry) => !safeRelative(entry))) {
    problems.push(`${label}: contentCheck.paths must be a non-empty array of repository-relative paths`)
    return false
  }
  let finalCommit = null
  if (check.finalCommit !== undefined && check.finalCommit !== null) {
    finalCommit = revParse(root, check.finalCommit)
    if (!finalCommit) {
      problems.push(`${label}: contentCheck.finalCommit ${JSON.stringify(check.finalCommit)} does not resolve to a commit`)
      return false
    }
  }
  let ok = true
  for (const contentPath of check.paths) {
    const present = fs.existsSync(path.join(root, contentPath)) || existsAtCommit(root, 'HEAD', contentPath)
    if (!present) {
      problems.push(`${label}: contentCheck path ${contentPath} is missing; the recorded history operation may have dropped content`)
      ok = false
      continue
    }
    if (finalCommit !== null) {
      const diff = git(root, ['diff', '--quiet', finalCommit, 'HEAD', '--', contentPath], { allowFail: true })
      if (diff.status !== 0) {
        problems.push(`${label}: contentCheck path ${contentPath} differs from ${check.finalCommit}; the excluded content changed after its recorded final commit`)
        ok = false
      }
    }
  }
  return ok
}

function checkHistoryOperations(root, problems, notes) {
  const historyFile = path.join(root, HISTORY_PATH)
  const operations = []
  if (!fs.existsSync(historyFile)) {
    notes.push(`${HISTORY_PATH} absent: no history operations recorded`)
  } else {
    const parsed = parseJsonl(historyFile, HISTORY_PATH, problems)
    if (parsed !== null) {
      parsed.forEach((operation, index) => {
        const expectedSeq = index + 1
        const label = `${HISTORY_PATH} seq ${expectedSeq}`
        if (operation.schema !== HISTORY_SCHEMA) problems.push(`${label}: schema must be ${HISTORY_SCHEMA}`)
        if (operation.seq !== expectedSeq) problems.push(`${label}: seq must be ${expectedSeq}`)
        if (typeof operation.recordedAt !== 'string' || Number.isNaN(Date.parse(operation.recordedAt))) problems.push(`${label}: recordedAt must be an ISO timestamp`)
        if (typeof operation.kind !== 'string' || operation.kind.trim() === '') problems.push(`${label}: kind is required`)
        if (typeof operation.reason !== 'string' || operation.reason.trim().length < 20) problems.push(`${label}: reason must state why the operation was needed (>= 20 chars)`)
        if (typeof operation.headChanged !== 'boolean') problems.push(`${label}: headChanged must be boolean`)
        if (!Array.isArray(operation.paths) || operation.paths.some((entry) => !safeRelative(entry))) problems.push(`${label}: paths must be an array of repository-relative paths`)
        if (operation.headChanged === true) {
          if (!operation.afterHead || !revParse(root, operation.afterHead)) problems.push(`${label}: afterHead must resolve to a commit for a head-moving operation`)
          if (!operation.beforeHead || !revParse(root, operation.beforeHead)) problems.push(`${label}: beforeHead must resolve to a commit for a head-moving operation`)
        }
        contentCheckPasses(root, operation, label, problems)
        operations.push(operation)
      })
    }
  }

  const reflog = git(root, ['reflog', 'show', 'HEAD', '--format=%H%x09%gs'], { allowFail: true })
  if (!reflog.ok) {
    notes.push('reflog unavailable; history rewrite detection skipped')
    return
  }
  let rewriteCount = 0
  for (const line of reflog.stdout.split(/\r?\n/).filter(Boolean)) {
    const tab = line.indexOf('\t')
    if (tab < 0) continue
    const hash = line.slice(0, tab).trim()
    const subject = line.slice(tab + 1).trim()
    const match = REWRITE_KINDS.find((entry) => entry.test(subject))
    if (!match) continue
    rewriteCount += 1
    const recorded = operations.find((operation) => operation.headChanged === true && operation.kind === match.kind && operation.afterHead === hash)
    if (!recorded) {
      problems.push(`HISTORY-REWRITE: reflog ${match.kind} entry ${hash.slice(0, 7)} (${subject}) has no recorded reason and content check in ${HISTORY_PATH}`)
    }
  }
  notes.push(`history operations: ${operations.length} recorded operation(s); ${rewriteCount} head-moving rewrite reflog entr${rewriteCount === 1 ? 'y' : 'ies'} checked`)
}

function runCheck(args) {
  const root = args.root
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new GateFailure(`--root is not a directory: ${root}`)
  const manifestFile = path.join(root, args.manifest)
  const manifestRead = readJsonFile(manifestFile, args.manifest, [])
  const planId = manifestRead && manifestRead.data && typeof manifestRead.data.planId === 'string' ? manifestRead.data.planId : ''
  if (!planId) throw new GateFailure(`${args.manifest}: cannot read planId for the review ledger check`)

  const problems = []
  const notes = []
  const ledger = checkReviewLedger(root, planId, problems, notes)
  checkFileChangeAudit(root, args.manifest, problems, notes, ledger ? ledger.entries : [], planId)
  checkHistoryOperations(root, problems, notes)

  const summary = {
    ok: problems.length === 0,
    planId,
    root: '.',
    ledgerEntries: ledger ? ledger.entries.length : 0,
    problems,
    notes,
  }
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2))
  } else if (summary.ok) {
    console.log(`PASS: review-ledger and reconciliation controls — ${summary.ledgerEntries} ledger entr${summary.ledgerEntries === 1 ? 'y' : 'ies'}`)
    for (const note of notes) console.log(` - ${note}`)
  } else {
    console.error(`REVIEW-LEDGER GATE FAIL (${problems.length} problem${problems.length === 1 ? '' : 's'}):`)
    for (const problem of problems) console.error(` - ${problem}`)
  }
  return summary.ok ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2))
    process.exitCode = runCheck(args)
  } catch (error) {
    console.error(`REVIEW-LEDGER GATE FAIL: ${error instanceof GateFailure ? error.message : error.stack || error.message}`)
    process.exitCode = 1
  }
}

export { summarizeRecord, isEvidenceOnly, isGovernanceArtifact, isOwnerApprovedGovernanceArtifact, safeRelative }
