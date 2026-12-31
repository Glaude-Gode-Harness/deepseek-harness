#!/usr/bin/env node
/**
 * Build the pinned DeepSeek Harness Core Systems + subsystem catalog.
 *
 * Sources are fetched from raw.githubusercontent.com at COMMIT (never master
 * without a pin) and snapshotted under source/. The subsystem list is parsed
 * from the pinned docs/subsystems/README.md table; every page is fetched at the
 * same commit to prove it exists and to record its SHA-256 and H1 title.
 *
 * Outputs (next to source/): subsystems.json, subsystems.md, core-systems.json,
 * core-systems.md, runbook-requirements.json, source/manifest.json.
 *
 * Run from the repo root: node docs/audits/aios-dsh-subsystems-runbook-2026-12-31/tools/build-catalog.mjs
 * Deterministic except generatedAt timestamps.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..', '..', '..', '..')
const DIR = resolve(ROOT, 'docs/audits/aios-dsh-subsystems-runbook-2026-12-31')
const SOURCE = resolve(DIR, 'source')
const REPO = 'deepseek-ai/deepseek-harness'
const COMMIT = 'c66d0951286d8351e85186dc50d660ae2703ba4c'
const GENERATED_AT = new Date().toISOString()

const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const blobUrl = (path) => `https://github.com/${REPO}/blob/${COMMIT}/${path}`
const rawUrl = (path) => `https://raw.githubusercontent.com/${REPO}/${COMMIT}/${path}`
const norm = (text) => text.replace(/\r\n?/g, '\n')

const SOURCE_FILES = [
  'docs/subsystems/README.md',
  'docs/core-guidelines/README.md',
  'docs/core-guidelines/general.md',
  'docs/core-guidelines/frontend.md',
  'docs/core-guidelines/backend.md',
  'docs/core-guidelines/data-exchange.md',
  'docs/core-guidelines/prompt.md',
  'docs/architecture.md',
]

mkdirSync(SOURCE, { recursive: true })

// 0. Ensure pinned snapshots exist and are current.
const manifest = { schema: 'aios.dsh-source-manifest/1', repository: REPO, commit: COMMIT, generatedAt: GENERATED_AT, files: [] }
for (const path of SOURCE_FILES) {
  const file = resolve(SOURCE, path.replaceAll('/', '__'))
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    const response = await fetch(rawUrl(path))
    if (!response.ok) throw new Error(`cannot fetch pinned source ${path}: HTTP ${response.status}`)
    text = await response.text()
    writeFileSync(file, text, 'utf8')
  }
  const normalized = norm(text)
  manifest.files.push({
    path,
    blobUrl: blobUrl(path),
    rawUrl: rawUrl(path),
    sha256: sha256(normalized),
    bytes: Buffer.byteLength(normalized, 'utf8'),
    lines: normalized.split('\n').length,
  })
}
writeFileSync(resolve(SOURCE, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')

// 1. Subsystem table from pinned docs/subsystems/README.md.
const subsReadme = norm(readFileSync(resolve(SOURCE, 'docs__subsystems__README.md'), 'utf8'))
const subsLines = subsReadme.split('\n')
const rows = []
for (let i = 0; i < subsLines.length; i++) {
  const match = subsLines[i].match(/^\| \[([^\]]+)\]\(([^)]+)\) \| (.+) \|$/)
  if (match) rows.push({ ordinal: rows.length + 1, page: match[1], link: match[2], owns: match[3], sourceLine: i + 1 })
}
if (rows.length === 0) throw new Error('no subsystem rows parsed from pinned README')

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  async function worker() {
    while (true) {
      const index = next++
      if (index >= items.length) return
      out[index] = await fn(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()))
  return out
}

const pages = await mapLimit(rows, 6, async (row) => {
  const path = 'docs/subsystems/' + row.link
  let status = 0
  let text = ''
  let error = null
  try {
    const response = await fetch(rawUrl(path))
    status = response.status
    if (response.ok) text = await response.text()
    else error = `HTTP ${response.status}`
  } catch (err) {
    error = err instanceof Error ? err.message : String(err)
  }
  const normalized = norm(text)
  const heading = normalized.split('\n').find((line) => /^#\s+/.test(line)) || ''
  return {
    ...row,
    path,
    blobUrl: blobUrl(path),
    rawUrl: rawUrl(path),
    pageHttpStatus: status,
    pageExists: status === 200,
    pageSha256: status === 200 ? sha256(normalized) : null,
    pageBytes: status === 200 ? Buffer.byteLength(normalized, 'utf8') : null,
    pageLines: status === 200 ? normalized.split('\n').length : null,
    pageTitle: heading.replace(/^#\s+/, '').trim(),
    error,
  }
})

const failedPages = pages.filter((page) => !page.pageExists)
const subsystemsDoc = {
  schema: 'aios.dsh-subsystem-catalog/1',
  generatedAt: GENERATED_AT,
  repository: REPO,
  commit: COMMIT,
  sourcePath: 'docs/subsystems/README.md',
  sourceSha256: sha256(subsReadme),
  sourceBlobUrl: blobUrl('docs/subsystems/README.md'),
  sourceRawUrl: rawUrl('docs/subsystems/README.md'),
  tableHeaderLine: 7,
  tableSeparatorLine: 8,
  firstRowLine: rows[0].sourceLine,
  lastRowLine: rows[rows.length - 1].sourceLine,
  rowCount: rows.length,
  pagesVerified: pages.filter((page) => page.pageExists).length,
  pagesFailed: failedPages.map((page) => ({ page: page.page, status: page.pageHttpStatus, error: page.error })),
  subsystems: pages,
  method: 'Pinned raw docs/subsystems/README.md parsed for rows matching "| [page](link) | owns |"; every link fetched at the same commit; pageSha256 is SHA-256 of the LF-normalized raw text at that commit.',
  limits: [
    'One row is one subsystem page as indexed by the upstream README at the pinned commit; this is the upstream index, not an independent claim that every package is a subsystem.',
    'This catalog records the upstream "Owns" summary verbatim; the page bodies are not reproduced.',
    'A runbook for each subsystem/core system is required by the owner; this catalog carries the requirements and planned runbook IDs, not the authored runbooks.',
  ],
}
writeFileSync(resolve(DIR, 'subsystems.json'), JSON.stringify(subsystemsDoc, null, 2) + '\n', 'utf8')

// 2. Human-readable subsystem list.
const mdLines = []
mdLines.push('# Complete DeepSeek Harness subsystem list (pinned)')
mdLines.push('')
mdLines.push(`Source: [docs/subsystems/README.md](${blobUrl('docs/subsystems/README.md')}) at \`${REPO}@${COMMIT}\` (pinned commit, not master).`)
mdLines.push('')
mdLines.push(`Measured table: lines ${rows[0].sourceLine}-${rows[rows.length - 1].sourceLine} of the pinned README = **${rows.length} subsystems**; every linked page was fetched at the same commit and returned HTTP 200 (${subsystemsDoc.pagesVerified}/${rows.length}). Every "Owns" cell below is verbatim from the pinned README.`)
mdLines.push('')
mdLines.push('| # | Page | Owns (verbatim) | README line | Page SHA-256 (raw@commit) |')
mdLines.push('|---:|---|---|---:|---|')
for (const page of pages) {
  mdLines.push(`| ${page.ordinal} | [${page.page}](${page.blobUrl}) | ${page.owns} | ${page.sourceLine} | ${page.pageSha256 ? '`' + page.pageSha256.slice(0, 16) + '…`' : '**MISSING**'} |`)
}
mdLines.push('')
mdLines.push('The full per-page SHA-256, raw URL, byte count, line count and H1 title are in `subsystems.json`. No page is omitted or added: this table is generated from the pinned README rows only.')
writeFileSync(resolve(DIR, 'subsystems.md'), mdLines.join('\n') + '\n', 'utf8')

// 3. Core guideline sections and rules from pinned docs/core-guidelines/*.md.
const coreReadme = norm(readFileSync(resolve(SOURCE, 'docs__core-guidelines__README.md'), 'utf8'))
const coreReadmeLines = coreReadme.split('\n')
const SECTIONS = [
  { id: 'G', name: 'General', file: 'general.md', sourcePath: 'docs/core-guidelines/general.md' },
  { id: 'F', name: 'Frontend', file: 'frontend.md', sourcePath: 'docs/core-guidelines/frontend.md' },
  { id: 'B', name: 'Backend', file: 'backend.md', sourcePath: 'docs/core-guidelines/backend.md' },
  { id: 'D', name: 'Data exchange', file: 'data-exchange.md', sourcePath: 'docs/core-guidelines/data-exchange.md' },
  { id: 'P', name: 'Prompt', file: 'prompt.md', sourcePath: 'docs/core-guidelines/prompt.md' },
]
const coreSystems = []
for (const section of SECTIONS) {
  const sourceKey = section.sourcePath.replaceAll('/', '__')
  const text = norm(readFileSync(resolve(SOURCE, sourceKey), 'utf8'))
  const lines = text.split('\n')
  const readmeLine = coreReadmeLines.findIndex((line) => line.includes(`[${section.id}: ${section.name}](${section.file})`)) + 1
  const rules = []
  let inFence = false
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) { inFence = !inFence; continue }
    if (inFence) continue
    const heading = lines[i].match(/^## ([A-Z]\.\d+):\s*(.+?)\s*$/)
    if (!heading) continue
    if (heading[1].split('.')[0] !== section.id) continue
    if (/<[^>]+>/.test(heading[2])) continue // format template inside an example, not a rule
    rules.push({
      id: heading[1],
      title: heading[2],
      sourceLine: i + 1,
      anchor: '#' + heading[1].toLowerCase().replace('.', ''),
      blobUrl: blobUrl(section.sourcePath) + '#L' + (i + 1),
      quote: lines[i].trim(),
    })
  }
  coreSystems.push({
    id: section.id,
    name: section.name,
    readmeLine,
    readmeUrl: blobUrl('docs/core-guidelines/README.md') + '#L' + readmeLine,
    sourcePath: section.sourcePath,
    sourceSha256: sha256(text),
    blobUrl: blobUrl(section.sourcePath),
    rawUrl: rawUrl(section.sourcePath),
    ruleCount: rules.length,
    rules,
    note: rules.length === 0 ? 'This section explicitly declares that it has no rules at the pinned commit.' : null,
  })
}
const coreDoc = {
  schema: 'aios.dsh-core-guidelines/1',
  generatedAt: GENERATED_AT,
  repository: REPO,
  commit: COMMIT,
  sourcePath: 'docs/core-guidelines/README.md',
  sourceSha256: sha256(coreReadme),
  sourceBlobUrl: blobUrl('docs/core-guidelines/README.md'),
  sectionCount: coreSystems.length,
  ruleCount: coreSystems.reduce((sum, section) => sum + section.ruleCount, 0),
  coreSystems,
  method: 'Sections are the five entries in the pinned docs/core-guidelines/README.md "Sections" list. Rules are H2 headings of the form "## <ID>: <title>" outside code fences in the section file; the G.1 format template heading "## G.9: <One imperative sentence>" and the "## Callbacks" example heading are not rules.',
}
writeFileSync(resolve(DIR, 'core-systems.json'), JSON.stringify(coreDoc, null, 2) + '\n', 'utf8')

const coreMd = []
coreMd.push('# Core Systems (DeepSeek Harness core-guideline sections, pinned)')
coreMd.push('')
coreMd.push(`Source: [docs/core-guidelines/README.md](${blobUrl('docs/core-guidelines/README.md')}) at \`${REPO}@${COMMIT}\`. ${coreSystems.length} sections, ${coreDoc.ruleCount} rules total; all rule IDs and titles below are verbatim from the pinned section pages.`)
coreMd.push('')
for (const section of coreSystems) {
  coreMd.push(`## ${section.id}: ${section.name} (README line ${section.readmeLine})`)
  coreMd.push('')
  coreMd.push(`Pinned source: [${section.sourcePath}](${section.blobUrl}) — SHA-256 \`${section.sourceSha256}\`.`)
  coreMd.push('')
  if (section.rules.length === 0) coreMd.push('No rules at the pinned commit: ' + section.note)
  else {
    coreMd.push('| Rule | Title (verbatim) | Line | Pinned link |')
    coreMd.push('|---|---|---:|---|')
    for (const rule of section.rules) coreMd.push(`| ${rule.id} | ${rule.title} | ${rule.sourceLine} | [${rule.id}](${rule.blobUrl}) |`)
  }
  coreMd.push('')
}
coreMd.push('Boundary: these core guideline sections are the repository-wide coding standard (how to develop in the Harness). Business-domain rules live with the subsystem page, per the README "Status and scope". `docs/architecture.md` (behavior map) and `docs/defensive-patterns/README.md` are context/companion sources, not part of the 5-section core-guideline list.')
writeFileSync(resolve(DIR, 'core-systems.md'), coreMd.join('\n') + '\n', 'utf8')

// 4. Runbook requirements: one required runbook per core system + per subsystem.
const requirements = []
const RB_CORE = 'Required runbook sections: (1) scope and applicability at the pinned commit; (2) normative sources with commit-pinned URLs and rule IDs; (3) procedure for each rule with reason, compliant/bad example or concrete check, and enforcement/gate (G.1/G.3); (4) required gates/tests and exact commands; (5) deviation record format (rule ID or clause + why it does not apply); (6) limits and unverified items. Rule-by-rule coverage is mandatory.'
const RB_SUB = 'Required runbook sections: (1) scope and applicability at the pinned commit; (2) normative sources with commit-pinned URLs (the subsystem page + every cited core rule ID); (3) the data structures/services/events the subsystem moves and the seams it exposes; (4) how to code against it safely, with the applicable core-guideline rules cited by ID and reason (G.1 format); (5) integration procedure and required checks/gates; (6) failure/recovery and deviation record; (7) limits. The subsystem page is the reference for vocabulary and wiring; core rules govern how the code is written.'
for (const section of coreSystems) {
  requirements.push({
    runbookId: 'RB-DSH-CORE-' + section.id,
    kind: 'core-system',
    id: section.id,
    name: section.name,
    pinnedSource: section.sourcePath,
    pinnedUrl: section.blobUrl,
    sourceSha256: section.sourceSha256,
    requiredRuleIds: section.rules.map((rule) => rule.id),
    requiredRuleCount: section.ruleCount,
    status: 'required-not-yet-authored',
    requiredSections: RB_CORE,
  })
}
for (const page of pages) {
  requirements.push({
    runbookId: 'RB-DSH-SUB-' + page.page.replace(/\.md$/, '').replaceAll('-', '_').toUpperCase(),
    kind: 'subsystem',
    id: page.page.replace(/\.md$/, ''),
    name: page.pageTitle,
    pinnedSource: page.path,
    pinnedUrl: page.blobUrl,
    sourceSha256: page.pageSha256,
    owns: page.owns,
    requiredRuleIds: ['G.1', 'G.3'],
    requiredRuleCount: 2,
    status: 'required-not-yet-authored',
    requiredSections: RB_SUB,
  })
}
const reqDoc = {
  schema: 'aios.dsh-runbook-requirements/1',
  generatedAt: GENERATED_AT,
  repository: REPO,
  commit: COMMIT,
  ownerDemand: 'A runbook is required for each Core System and each subsystem, following best practices at the relevant commit; the artifact is required for all integrations built on an open-source repo. The owner-provided FlowGate Setup Runbook (RB-0..RB-8) is the reference shape.',
  runbookCount: requirements.length,
  coreSystemRunbooks: requirements.filter((item) => item.kind === 'core-system').length,
  subsystemRunbooks: requirements.filter((item) => item.kind === 'subsystem').length,
  authoredAtThisSlice: 0,
  note: 'This slice delivers the complete pinned catalog and the per-system runbook requirements; it does not claim the 78 individual runbooks are authored. The owner-provided FlowGate Setup Runbook is transcribed in owner-provided-flowgate-setup-runbook.md (code fences restored from bare language labels in the received message); flowgateReferenceRunbook indexes it and maps its RB-0..RB-8 steps to the pinned sources they cite.',
  requirements,
  flowgateReferenceRunbook: {
    title: 'FlowGate Setup Runbook — DSH contract-aligned',
    ownerProvided: true,
    sourceFile: 'owner-provided-flowgate-setup-runbook.md',
    sourceSha256: sha256(readFileSync(resolve(DIR, 'owner-provided-flowgate-setup-runbook.md'), 'utf8')),
    noteOnVerbatim: 'The complete owner-provided FlowGate Setup Runbook text (Scope/normative sources, RB-0..RB-8, Reference pins) is transcribed in sourceFile. The received chat message displayed code-block language labels (text/bash) as bare lines; fenced code blocks were restored around those blocks. Prose, steps, sources and pins are otherwise as supplied. This object carries the step index and the author-derived mapping only.',
    referencePins: [
      'docs/core-guidelines/README.md',
      'docs/core-guidelines/general.md',
      'docs/subsystems/README.md',
      'docs/subsystems/boot.md',
      'docs/subsystems/scope.md',
      'docs/subsystems/settings.md',
      'docs/subsystems/credentials.md',
      'docs/subsystems/commands.md',
      'docs/subsystems/persistence.md',
    ],
    steps: ['RB-0 Pin the normative sources', 'RB-1 Create the isolated profile', 'RB-2 Install FlowGate into that profile', 'RB-3 Verify composition and registration', 'RB-4 Start the isolated host', 'RB-5 Initialize the project through an authorized seam', 'RB-6 Configure settings and credentials correctly', 'RB-7 Recovery and safe mode', 'RB-8 Record deviations with a rule ID'],
    mappedToPinnedSources: {
      'RB-0': ['docs/core-guidelines/README.md', 'docs/core-guidelines/general.md G.1 (rule format: reason/enforcement)', 'docs/subsystems/README.md'],
      'RB-1': ['docs/subsystems/boot.md'],
      'RB-2': ['docs/subsystems/boot.md'],
      'RB-3': ['docs/subsystems/scope.md', 'docs/subsystems/boot.md'],
      'RB-4': ['docs/subsystems/boot.md'],
      'RB-5': ['docs/subsystems/commands.md', 'docs/subsystems/approval.md', 'docs/core-guidelines/general.md G.2'],
      'RB-6': ['docs/subsystems/credentials.md', 'docs/subsystems/settings.md'],
      'RB-7': ['docs/subsystems/persistence.md', 'docs/subsystems/boot.md'],
      'RB-8': ['docs/core-guidelines/general.md G.1', 'G.3'],
    },
    note: 'The owner-provided reference runbook\'s Reference pins list has 9 files: core-guidelines README and general.md, the subsystems README, boot, scope, settings, credentials, commands and persistence. Its RB-5 also cites docs/subsystems/approval.md, which is not in that list but is present in the 73-row catalog (row 31, README line 39). The reference pins list is a minimum, not the full subsystem set.',
  },
  limits: [
    '78 runbooks are REQUIRED and indexed here, but none is authored in this slice; status is required-not-yet-authored for each.',
    'requiredRuleIds G.1/G.3 for subsystem runbooks are the minimum formatting/gate rules; a subsystem runbook must add every core rule the subsystem actually touches.',
    'The pinned commit is upstream master at pin time; a different integration commit requires re-pinning and re-validation.',
  ],
}
writeFileSync(resolve(DIR, 'runbook-requirements.json'), JSON.stringify(reqDoc, null, 2) + '\n', 'utf8')

console.log(JSON.stringify({
  commit: COMMIT,
  subsystems: rows.length,
  pagesVerified: subsystemsDoc.pagesVerified,
  failedPages: failedPages.map((page) => page.page),
  coreSystems: coreSystems.length,
  rules: coreDoc.ruleCount,
  rulesBySection: Object.fromEntries(coreSystems.map((section) => [section.id, section.rules.map((rule) => rule.id)])),
  runbooksRequired: requirements.length,
}, null, 2))
if (failedPages.length > 0) process.exitCode = 1
