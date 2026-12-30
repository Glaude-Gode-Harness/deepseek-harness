#!/usr/bin/env node
/**
 * Plan manifest gate — plan standard 2.0 (P-27 / G-182 / T-803).
 *
 * Reads only; never modifies files; dependency-free (node:fs, node:path, node:url).
 *
 * Owner requirements (2026-12-28) carried forward: every `plans/*.md` (except README.md
 * and policy-review-*.md advisory notes) needs a matching `*.manifest.json`; every
 * implementation plan in `approved` status needs a passing plan-review result.
 *
 * Hardened after T-800 (audit AUD-04/AUD-07): the schema file is authoritative; path
 * fields are repository-relative; secret-file references and absolute host paths are
 * rejected; implementation plans declare the T-800 blocks.
 *
 * Plan-standard redefinition (owner approved 2026-12-29, see
 * docs/plan-redefinition/06-approved-decisions.md):
 *  - schemaVersion is the single const "2.0"; legacy 1.0 manifests fail closed.
 *  - Implementation plans require: applicationStructure, secretsAndCredentials,
 *    deploymentAccess (T-800) + research, schemaRefs, design, behaviourSpecs,
 *    journeyMap, skills, taskGates, citationAppendix, relatedBoard, and pinned
 *    apiDocs (kind external|contract, at least one contract). WS2 substantive shapes
 *    are folded into the WS3 contract (research {index, provenance, openQuestions?,
 *    artifacts?, gates}, schemaRefs {entities, migrations, schemaGate}, one top-level
 *    pinned apiDocs[] list). No top-level roles[]; the optional approved
 *    securityHold block makes an active hold visible.
 *  - Options plans keep a reduced MUST set: root fields + research (index and
 *    provenance) + citationAppendix; legacy loose apiDocs stay valid; design/skills/
 *    taskGates/relatedBoard are optional and only checked when declared.
 *  - Honest MISSING documentation/schema gate decisions are allowed while status is
 *    draft or in_review (the PASS line lists them as open); status "approved"
 *    requires both gates to be "pass" with a recorded reviewer, checkedAt and an
 *    existing resultPath whose recorded decision is passing.
 *  - planReview is still mandatory for an approved implementation plan only; an
 *    in_review implementation plan (the amended Phase 1 plan awaiting fresh review)
 *    is valid without a passing result. Options plans keep gate "owner-approval"
 *    with an anchor resultPath into the plan.
 *  - A diagram is a Mermaid fenced block in the plan tagged `%% D-n` under a heading
 *    matching the diagram's `anchor`, or a `.mmd`/`.mermaid`/`.md` file at `path`.
 *  - Forbidden secret-file names and absolute host paths are scanned in plans,
 *    manifests and the referenced research/schema/migration/contract artifacts.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PLANS = path.join(ROOT, 'plans')
const SCHEMA_PATH = path.join(ROOT, 'spec', 'plan-manifest.schema.json')
const errors = []
const passes = []

const fail = (message) => errors.push(message)
const ok = (message) => passes.push(message)
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && value.trim().length > 0
const listOfText = (value) => Array.isArray(value) && value.length > 0 && value.every(text)
const isHttps = (value) => typeof value === 'string' && /^https:\/\//.test(value)

const IMPLEMENTATION_BLOCKS = [
  'applicationStructure', 'secretsAndCredentials', 'deploymentAccess',
  'research', 'schemaRefs', 'design', 'behaviourSpecs', 'journeyMap',
  'skills', 'taskGates', 'citationAppendix', 'relatedBoard'
]
const REQUIRED_ARTIFACT_KINDS = ['landscape', 'oss', 'capabilities', 'qualification', 'schemas', 'external-dependencies']
const ARTIFACT_KINDS = ['landscape', 'oss', 'openapi', 'schemas', 'arazzo', 'capabilities', 'qualification', 'sources', 'external-dependencies']
const REQUIRED_DIAGRAM_KINDS = ['context', 'dataflow', 'sequence']
const REQUIRED_SKILL_ROLES = ['planner', 'builder', 'plan-reviewer', 'completed-work-reviewer', 'gate-lead', 'release-operator']
const DIAGRAM_FILE_EXT = new Set(['.mmd', '.mermaid', '.md'])
const MERMAID_KEYWORD = /\b(?:flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|journey|gantt|pie|mindmap|timeline)\b/
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const REQ_TOKEN_RE = /REQ-[0-9]{2,4}/g
const PROVENANCE_ID_RE = /^(CAP|CON|ENT|FLD|API|DEC|REJ)-[A-Z0-9-]+$/
const PROV_ID_TOKEN_RE = /^(?:CAP|CON|ENT|FLD|API|DEC|REJ)-[A-Z0-9-]+$/
const CREDENTIAL_REF_RE = /^[A-Z][A-Z0-9_]{1,63}$/
const TASK_ID_RE = /^T-[0-9]+$/
const GOAL_ID_RE = /^G-[0-9]+$/

function manifestFor(planFileName) {
  const base = planFileName.endsWith('.plan.md')
    ? planFileName.slice(0, -'.plan.md'.length)
    : planFileName.slice(0, -'.md'.length)
  return base + '.manifest.json'
}

// ---------------------------------------------------------------------------
// Path rules (mirrors $defs.repoRelativePath in spec/plan-manifest.schema.json)
// ---------------------------------------------------------------------------
const isDriveAbsolute = (value) => /^[A-Za-z]:/.test(value)
const isRooted = (value) => /^[\\/]/.test(value)

function isRepoRelative(value) {
  if (!text(value)) return false
  if (value.includes('\0')) return false
  if (isDriveAbsolute(value)) return false
  if (isRooted(value)) return false
  if (path.isAbsolute(value)) return false
  if (value.split(/[\\/]+/).includes('..')) return false
  return true
}

function resolvePlanBaseCommit(value) {
  const res = spawnSync('git', ['-C', ROOT, 'rev-parse', '--verify', `${value}^{commit}`], { encoding: 'utf8', windowsHide: true })
  const out = String(res.stdout || '').trim()
  return res.status === 0 && !res.error && /^[0-9a-f]{40}$/.test(out) ? out : null
}

function pathExistsAtCommit(commit, repoRelative) {
  const gitPath = String(repoRelative).replace(/\\/g, '/')
  const res = spawnSync('git', ['-C', ROOT, 'cat-file', '-e', `${commit}:${gitPath}`], { stdio: 'ignore', windowsHide: true })
  return res.status === 0 && !res.error
}

const insideRepo = (absolute) => {
  const relative = path.relative(ROOT, absolute)
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep))
}
const insidePlans = (absolute) => {
  const relative = path.relative(PLANS, absolute)
  return relative !== '' && !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep)
}

function checkManifestPath(where, label, value, options = {}) {
  const { mustExist = true } = options
  if (!isRepoRelative(value)) {
    fail(`${where}: ${label} must be a repository-relative path (no drive letter, no leading slash or backslash, no ".." segments): ${JSON.stringify(value)}`)
    return null
  }
  const absolute = path.resolve(ROOT, value)
  if (!insideRepo(absolute)) {
    fail(`${where}: ${label} must stay inside the repository root: ${value}`)
    return null
  }
  if (mustExist && !fs.existsSync(absolute)) {
    fail(`${where}: ${label} does not exist: ${value}`)
    return null
  }
  return absolute
}

const resolveRepoPath = (value) => {
  if (!isRepoRelative(value)) return null
  const absolute = path.resolve(ROOT, value)
  return insideRepo(absolute) ? absolute : null
}

const statIfExists = (absolute) => {
  try { return fs.statSync(absolute) } catch { return null }
}

// ---------------------------------------------------------------------------
// Text scan: forbidden secret-file references and absolute host paths
// (patterns only; no real paths or secret values are stored in this file)
// ---------------------------------------------------------------------------
const SECRET_FILE_REF = new RegExp(
  [
    '\\.secrets\\.env\\b',
    '(?:cloudflare-mcp|findings-mcp|board-mcp|bridge-token|[a-z0-9-]+-token)\\.(?:token|txt)\\b',
    '\\.credentials\\.ya?ml\\b',
    ['AIOS', 'SECRETS', 'FILE'].join('_') + '\\b'
  ].join('|'),
  'i'
)
const DRIVE_PATH_IN_TEXT = /(?:^|[^A-Za-z0-9])([A-Za-z]:[\\/][^\s`"')\]}>,;]*)/g

function scanTextForbidden(label, rawText) {
  const lines = rawText.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    DRIVE_PATH_IN_TEXT.lastIndex = 0
    let match
    while ((match = DRIVE_PATH_IN_TEXT.exec(line)) !== null) {
      const shown = match[1].length > 100 ? match[1].slice(0, 100) + '...' : match[1]
      fail(`${label}:${index + 1}: absolute host path is not allowed (${shown}); use a repository-relative path or an approved config reference`)
    }
    const secretMatch = line.match(SECRET_FILE_REF)
    if (secretMatch) {
      fail(`${label}:${index + 1}: forbidden secret-file reference "${secretMatch[0]}"; credentials must come from the owner-only vault / DSH Host credential service by reference`)
    }
  }
}

// ---------------------------------------------------------------------------
// Dependency-free JSON Schema subset validator (draft 2020-12 keywords used by
// spec/plan-manifest.schema.json). Unsupported keywords fail closed so the
// executable gate cannot silently drift from the authoritative schema.
// ---------------------------------------------------------------------------
const SCHEMA_ANNOTATIONS = new Set(['$schema', '$id', 'title', 'description', '$defs', 'format', 'default', 'examples'])
const SCHEMA_KEYWORDS = new Set([
  '$ref', 'type', 'required', 'properties', 'additionalProperties', 'const', 'enum',
  'pattern', 'minLength', 'minItems', 'items', 'anyOf', 'if', 'then', 'else',
  'exclusiveMinimum', 'minimum', 'maximum'
])

function assertSupportedSchema(node, at = '$') {
  if (typeof node === 'boolean') return
  if (!isObject(node)) throw new Error(`schema node at ${at} must be an object or boolean`)
  for (const [key, value] of Object.entries(node)) {
    if (SCHEMA_ANNOTATIONS.has(key)) {
      if (key === '$defs') {
        if (!isObject(value)) throw new Error(`schema $defs at ${at} must be an object`)
        for (const [name, sub] of Object.entries(value)) assertSupportedSchema(sub, `${at}.$defs.${name}`)
      }
      continue
    }
    if (!SCHEMA_KEYWORDS.has(key)) {
      throw new Error(`schema uses keyword "${key}" at ${at} that the gate's dependency-free validator does not implement; extend the validator or remove the keyword`)
    }
    if (key === 'properties') {
      if (!isObject(value)) throw new Error(`schema properties at ${at} must be an object`)
      for (const [name, sub] of Object.entries(value)) assertSupportedSchema(sub, `${at}.properties.${name}`)
    } else if (key === 'items' || key === 'if' || key === 'then' || key === 'else') {
      assertSupportedSchema(value, `${at}.${key}`)
    } else if (key === 'additionalProperties' && isObject(value)) {
      assertSupportedSchema(value, `${at}.additionalProperties`)
    } else if (key === 'anyOf') {
      if (!Array.isArray(value) || value.length === 0) throw new Error(`schema anyOf at ${at} must be a non-empty array`)
      value.forEach((sub, index) => assertSupportedSchema(sub, `${at}.anyOf[${index}]`))
    }
  }
}

function resolveSchemaRef(rootSchema, ref) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) throw new Error(`unsupported $ref "${ref}" (only local JSON Pointer refs are supported)`)
  let node = rootSchema
  for (const rawToken of ref.slice(2).split('/')) {
    const token = rawToken.replace(/~1/g, '/').replace(/~0/g, '~')
    if (!isObject(node) || !(token in node)) throw new Error(`unresolved $ref "${ref}"`)
    node = node[token]
  }
  return node
}

function matchesType(value, type) {
  switch (type) {
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'object': return isObject(value)
    case 'array': return Array.isArray(value)
    case 'null': return value === null
    default: throw new Error(`unsupported schema type "${type}"`)
  }
}

const joinPath = (base, key) => (base ? `${base}.${key}` : key)
const indexPath = (base, index) => (base ? `${base}[${index}]` : `[${index}]`)

function validateNode(value, schema, rootSchema, at, out) {
  if (schema === true) return
  if (schema === false) {
    out.push({ path: at, message: 'is not allowed' })
    return
  }
  if (!isObject(schema)) {
    out.push({ path: at, message: 'schema node must be an object or boolean' })
    return
  }
  if (typeof schema.$ref === 'string') {
    validateNode(value, resolveSchemaRef(rootSchema, schema.$ref), rootSchema, at, out)
    return
  }
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type]
    if (!types.some((type) => matchesType(value, type))) {
      out.push({ path: at, message: `must be of type ${types.join(' or ')}` })
      return
    }
  }
  if ('const' in schema && value !== schema.const) {
    out.push({ path: at, message: `must equal ${JSON.stringify(schema.const)}` })
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((entry) => entry === value)) {
    out.push({ path: at, message: `must be one of ${schema.enum.map((entry) => JSON.stringify(entry)).join(', ')}` })
  }
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) {
      out.push({ path: at, message: `must be at least ${schema.minLength} character(s)` })
    }
    if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(value)) {
      out.push({ path: at, message: `must match pattern ${schema.pattern}` })
    }
  }
  if (typeof value === 'number') {
    if (typeof schema.exclusiveMinimum === 'number' && !(value > schema.exclusiveMinimum)) {
      out.push({ path: at, message: `must be greater than ${schema.exclusiveMinimum}` })
    }
    if (typeof schema.minimum === 'number' && !(value >= schema.minimum)) {
      out.push({ path: at, message: `must be at least ${schema.minimum}` })
    }
    if (typeof schema.maximum === 'number' && !(value <= schema.maximum)) {
      out.push({ path: at, message: `must be at most ${schema.maximum}` })
    }
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
      out.push({ path: at, message: `must contain at least ${schema.minItems} item(s)` })
    }
    if (schema.items !== undefined) {
      value.forEach((item, index) => validateNode(item, schema.items, rootSchema, indexPath(at, index), out))
    }
  }
  if (isObject(value)) {
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in value)) out.push({ path: joinPath(at, key), message: 'is required' })
      }
    }
    const properties = isObject(schema.properties) ? schema.properties : {}
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in properties)) out.push({ path: joinPath(at, key), message: 'is not an allowed property' })
      }
    } else if (isObject(schema.additionalProperties)) {
      for (const key of Object.keys(value)) {
        if (!(key in properties)) validateNode(value[key], schema.additionalProperties, rootSchema, joinPath(at, key), out)
      }
    }
    for (const [key, sub] of Object.entries(properties)) {
      if (key in value) validateNode(value[key], sub, rootSchema, joinPath(at, key), out)
    }
  }
  if (Array.isArray(schema.anyOf)) {
    const branches = schema.anyOf.map((branch) => {
      const branchErrors = []
      validateNode(value, branch, rootSchema, at, branchErrors)
      return branchErrors
    })
    if (!branches.some((branchErrors) => branchErrors.length === 0)) {
      const detail = branches.map((branchErrors) => branchErrors.map((entry) => `${entry.path}: ${entry.message}`).join('; ')).join(' | ')
      out.push({ path: at, message: `must match at least one allowed shape (${detail})` })
    }
  }
  if (schema.if !== undefined) {
    const conditionErrors = []
    validateNode(value, schema.if, rootSchema, at, conditionErrors)
    if (conditionErrors.length === 0) {
      if (schema.then !== undefined) validateNode(value, schema.then, rootSchema, at, out)
    } else if (schema.else !== undefined) {
      validateNode(value, schema.else, rootSchema, at, out)
    }
  }
}

function validationErrors(value, schema, rootSchema = schema) {
  const out = []
  validateNode(value, schema, rootSchema, '', out)
  return out
}

// ---------------------------------------------------------------------------
// Schema/gate contract self-check: the loaded schema must keep enforcing the
// plan-standard 2.0 rules even if someone weakens it. Probes are in-memory only.
// ---------------------------------------------------------------------------
function baseProbeManifest() {
  return {
    schemaVersion: '2.0',
    planId: 'gate-schema-probe',
    title: 'Gate schema probe',
    planFile: 'plans/gate-schema-probe.plan.md',
    planType: 'options',
    status: 'draft',
    owner: 'gate probe',
    createdAt: '2026-01-01T00:00:00.000Z',
    openSourceRepos: [{ name: 'probe/repo', url: 'https://example.com/probe', commit: 'abcdef0', license: 'MIT', usage: 'reference only' }],
    apiDocs: [{ title: 'Probe docs', url: 'https://example.com/docs' }],
    validationMethod: { commands: ['node --version'], checks: ['probe'], evidence: ['probe'] },
    completionValidation: { commands: ['node --version'], checks: ['probe'], evidence: ['probe'] },
    planReview: { gate: 'owner-approval', resultPath: 'plans/gate-schema-probe.plan.md#owner-approval' },
    research: { index: 'research/gate-schema-probe/research.md', provenance: 'research/gate-schema-probe/provenance.json' },
    citationAppendix: { heading: 'Citation verification appendix', total: 1, verified: 1, unverified: 0, planned: 0 }
  }
}

function implementationProbeManifest() {
  return {
    ...baseProbeManifest(),
    planType: 'implementation',
    planReview: { gate: 'plan-review', resultPath: '.review/gate-probe.json' },
    apiDocs: [
      {
        title: 'Probe external docs',
        kind: 'external',
        url: 'https://example.com/docs',
        versionPin: 'probe-v1 (2026-01-01)',
        retrievedAt: '2026-01-01',
        localPath: 'research/gate-schema-probe/pinned/probe.md',
        capabilityIds: ['CAP-PROBE'],
        status: 'UNVERIFIED'
      },
      { title: 'Probe contract', kind: 'contract', path: 'spec/gate-probe-api.json', version: '0.1.0', operations: 1 }
    ],
    relatedBoard: { goalId: 'G-1', taskIds: ['T-1001'] },
    research: {
      index: 'research/gate-schema-probe/research.md',
      provenance: 'research/gate-schema-probe/provenance.json',
      openQuestions: 'research/gate-schema-probe/open-questions.json',
      artifacts: [
        { kind: 'landscape', path: 'research/gate-schema-probe/01-landscape.md' },
        { kind: 'oss', path: 'research/gate-schema-probe/02-oss.md' },
        { kind: 'openapi', path: 'research/gate-schema-probe/03-specs/openapi.yaml' },
        { kind: 'schemas', path: 'research/gate-schema-probe/03-specs/schemas' },
        { kind: 'arazzo', path: 'research/gate-schema-probe/03-specs/arazzo.yaml' },
        { kind: 'capabilities', path: 'research/gate-schema-probe/04-capabilities.md' },
        { kind: 'qualification', path: 'research/gate-schema-probe/05-qualification.md' }
      ],
      gates: { documentationGate: { decision: 'MISSING', note: 'probe' } }
    },
    schemaRefs: {
      entities: [
        {
          name: 'Probe',
          jsonSchema: 'spec/schemas/gate-schema-probe/probe.schema.json',
          openapi: 'spec/gate-probe-api.json',
          openapiPointer: '#/components/schemas/Probe',
          tables: ['probes'],
          researchEntries: ['ENT-PROBE']
        }
      ],
      migrations: [
        {
          path: 'services/probe/migrations/0001_init.sql',
          rollbackPath: 'services/probe/migrations/0001_init.rollback.sql',
          engine: 'SQLite via node:sqlite',
          engineEvidence: 'node:sqlite in-memory probe',
          researchEntries: ['ENT-PROBE']
        }
      ],
      schemaGate: { decision: 'MISSING', note: 'probe' }
    },
    design: {
      workflows: [
        {
          id: 'W1',
          name: 'Probe flow',
          entrypoint: 'POST /api/probes',
          steps: ['validate the request', 'insert the row'],
          invariants: ['INV-1 one row per key'],
          failureModes: ['invalid body -> 400'],
          diagramIds: ['D-1', 'D-2', 'D-3', 'D-4']
        }
      ],
      diagrams: [
        { id: 'D-1', kind: 'context', type: 'mermaid', caption: 'Context', workflowIds: ['W1'], anchor: 'System logic' },
        { id: 'D-2', kind: 'dataflow', type: 'mermaid', caption: 'Dataflow', workflowIds: ['W1'], anchor: 'System logic' },
        { id: 'D-3', kind: 'sequence', type: 'mermaid', caption: 'Sequence', workflowIds: ['W1'], path: 'docs/probe/d3-sequence.mmd' },
        { id: 'D-4', kind: 'state', type: 'mermaid', caption: 'State', workflowIds: ['W1'], anchor: 'System logic' }
      ],
      fileStructure: [
        { path: 'services/probe/src/index.js', action: 'modify', responsibility: 'HTTP handler', requirements: ['REQ-001'] },
        { path: 'services/probe/test/probe.test.mjs', action: 'create', responsibility: 'Acceptance tests', requirements: ['REQ-001'] }
      ],
      moduleMap: [{ module: 'services/probe/src/index.js', responsibility: 'HTTP handler', requirements: ['REQ-001'], dependsOn: [] }],
      parameterSource: 'settings/cloudflare.json',
      credentialRefs: ['CLOUDFLARE_API_TOKEN']
    },
    behaviourSpecs: [
      {
        id: 'B-01',
        requirementIds: ['REQ-001'],
        unit: 'probes.create',
        inputs: 'valid body',
        outputs: '201 JSON',
        errors: '400 malformed',
        boundaries: 'duplicate key on concurrent insert',
        testRef: 'services/probe/test/probe.test.mjs',
        command: 'node --version'
      }
    ],
    journeyMap: [
      {
        stepId: 'J-01',
        actor: 'Member',
        step: 'Create a probe',
        surface: 'Probes API',
        servedBy: [{ kind: 'api', ref: 'POST /api/probes', evidence: 'services/probe/src/index.js' }],
        testRef: 'services/probe/test/probe.test.mjs'
      }
    ],
    skills: [
      { role: 'planner', name: 'planning-runbook', source: 'repo', path: '.dsh/skills/planning-runbook/SKILL.md', versionPin: 'probe', verifiedAt: '2026-01-01' },
      { role: 'schema-reviewer', name: 'schema-first', source: 'repo', path: '.dsh/skills/schema-first/SKILL.md', versionPin: 'probe', verifiedAt: '2026-01-01' },
      { role: 'builder', name: 'probe-builder', source: 'repo', path: '.dsh/skills/probe-builder/SKILL.md', versionPin: 'probe', verifiedAt: '2026-01-01' },
      { role: 'plan-reviewer', name: 'plan-review', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'completed-work-reviewer', name: 'completed-work-review', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'gate-lead', name: 'probe-gate', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'release-operator', name: 'cloudflare-deploy-access', source: 'repo', path: '.dsh/skills/cloudflare-deploy-access/SKILL.md', versionPin: 'probe', verifiedAt: '2026-01-01' }
    ],
    taskGates: [
      {
        cardId: 'PC-01',
        boardTaskId: 'T-1001',
        goalId: 'G-1',
        gateId: 'GATE-001',
        reads: 'services/probe/test/probe.test.mjs',
        pass: 'command exits 0 and B-01 assertions hold',
        fail: 'non-zero exit or wrong response',
        evidence: 'test output and exit code',
        behaviourSpecIds: ['B-01']
      }
    ],
    citationAppendix: { heading: 'Citation verification appendix', total: 1, verified: 1, unverified: 0, planned: 0 },
    applicationStructure: {
      structureDoc: 'docs/APPLICATION_STRUCTURE.md',
      approvedRoots: ['.'],
      layout: [{ path: 'plans', purpose: 'Plans and manifests' }],
      parameterSource: 'settings/cloudflare.json',
      pathResolution: 'Repository-relative paths or values resolved from the approved config source.'
    },
    secretsAndCredentials: {
      source: 'Owner-only vault / DSH Host credential service by reference',
      credentialRefs: ['CLOUDFLARE_API_TOKEN'],
      fileReadsAllowed: false,
      ownerEntryOnly: true,
      sweepRule: 'Sweep stray secret/parameter files into the vault and retire them; never replicate.'
    },
    deploymentAccess: {
      route: 'Cloudflare API using owner-approved credential reference',
      scopes: ['Workers Scripts Read/Write'],
      credentialRef: 'CLOUDFLARE_API_TOKEN',
      ttlMinutes: 45,
      approval: 'owner',
      revocation: 'Revoke short-lived tokens after use and record only the token identifier.',
      tooling: 'services/probe/deploy/',
      vaultReady: false
    }
  }
}

function checkSchemaContract(schema) {
  const problems = []
  const props = isObject(schema.properties) ? schema.properties : {}
  const defs = isObject(schema.$defs) ? schema.$defs : {}
  // Object-shaped blocks must be closed; array-shaped blocks must be arrays whose
  // items are closed objects.
  const ARRAY_IMPLEMENTATION_BLOCKS = ['behaviourSpecs', 'journeyMap', 'skills', 'taskGates']
  for (const block of IMPLEMENTATION_BLOCKS) {
    const node = props[block]
    if (!isObject(node)) { problems.push(`schema must define properties.${block}`); continue }
    if (ARRAY_IMPLEMENTATION_BLOCKS.includes(block)) {
      if (node.type !== 'array') problems.push(`schema properties.${block} must be an array`)
      else if (node.items?.additionalProperties !== false) problems.push(`schema properties.${block}.items must set additionalProperties:false`)
    } else if (node.additionalProperties !== false) {
      problems.push(`schema properties.${block} must set additionalProperties:false`)
    }
  }
  const conditionalRequired = isObject(schema.if) &&
    isObject(schema.if.properties) &&
    isObject(schema.if.properties.planType) &&
    schema.if.properties.planType.const === 'implementation' &&
    isObject(schema.then) &&
    Array.isArray(schema.then.required) &&
    IMPLEMENTATION_BLOCKS.every((block) => schema.then.required.includes(block))
  if (!conditionalRequired) {
    problems.push('schema must conditionally require the twelve implementation blocks when planType is "implementation" (top-level if/then)')
  }
  if (props.schemaVersion?.const !== '2.0') problems.push('schema must pin schemaVersion to the single const "2.0"')
  if (structureOf(schema, 'then.properties.apiDocs.items')?.$ref !== '#/$defs/pinnedApiDocEntry') {
    problems.push('schema must constrain implementation apiDocs items to $defs/pinnedApiDocEntry')
  }
  const pinnedBranches = Array.isArray(defs.pinnedApiDocEntry?.anyOf) ? defs.pinnedApiDocEntry.anyOf.map((branch) => branch?.$ref) : []
  if (!pinnedBranches.includes('#/$defs/externalDoc') || !pinnedBranches.includes('#/$defs/contractDoc') || pinnedBranches.includes('#/$defs/legacyDoc')) {
    problems.push('schema $defs.pinnedApiDocEntry must allow exactly externalDoc and contractDoc (legacy docs are not allowed for implementation)')
  }
  const apiBranches = Array.isArray(defs.apiDocEntry?.anyOf) ? defs.apiDocEntry.anyOf.map((branch) => branch?.$ref) : []
  if (!apiBranches.includes('#/$defs/legacyDoc')) problems.push('schema $defs.apiDocEntry must include legacyDoc for options/instruction plans')
  const externalProps = defs.externalDoc?.properties
  if (externalProps?.versionPin === undefined || externalProps?.version === undefined || externalProps?.capabilityIds === undefined) {
    problems.push('schema $defs.externalDoc must define versionPin/version and capabilityIds')
  }
  const gateDecisions = defs.gateRecord?.properties?.decision?.enum
  if (!Array.isArray(gateDecisions) || !['pass', 'fail', 'MISSING'].every((entry) => gateDecisions.includes(entry))) {
    problems.push('schema $defs.gateRecord.decision must allow pass|fail|MISSING')
  }
  if (props.citationAppendix?.properties?.verified?.minimum !== 1) problems.push('schema must constrain citationAppendix.verified to minimum 1')
  if (props.citationAppendix?.properties?.total?.minimum !== 1) problems.push('schema must constrain citationAppendix.total to minimum 1')
  if (props.research?.properties?.artifacts?.items?.properties?.kind?.enum?.length !== ARTIFACT_KINDS.length) {
    problems.push('schema must enumerate the research artifact kinds on research.artifacts.items.properties.kind')
  }
  if (props.skills?.items?.if === undefined || props.skills?.items?.then === undefined || props.skills?.items?.else === undefined) {
    problems.push('schema skills items must use if/then/else to require path for repo skills and plugin for plugin skills')
  }
  const thenDiagramMin = structureOf(schema, 'then.properties.design.properties.diagrams.minItems')
  if (thenDiagramMin !== 4) problems.push('schema then.properties.design.properties.diagrams must set minItems 4')
  if (structureOf(schema, 'else.then.required')?.includes('research') !== true) {
    problems.push('schema must require research for planType "options" (else/then branch)')
  }

  const driveRoot = ['C', ':', '/', 'outside', '/', 'approved'].join('')
  const probe = (label, manifest, expectValid, expectedPath) => {
    let probeErrors
    try {
      probeErrors = validationErrors(manifest, schema)
    } catch (error) {
      problems.push(`schema/gate drift: probe "${label}" could not be validated (${error.message})`)
      return
    }
    if (expectValid && probeErrors.length > 0) {
      problems.push(`schema/gate drift: valid probe "${label}" was rejected (${probeErrors[0].path}: ${probeErrors[0].message})`)
    }
    if (!expectValid && probeErrors.length === 0) {
      problems.push(`schema/gate drift: invalid probe "${label}" was accepted by the schema`)
    }
    if (!expectValid && expectedPath && probeErrors.length > 0 && !probeErrors.some((entry) => entry.path === expectedPath)) {
      problems.push(`schema/gate drift: invalid probe "${label}" failed at [${probeErrors.map((entry) => entry.path).join(', ')}] instead of ${expectedPath}`)
    }
  }
  const patched = (mutate) => {
    const copy = implementationProbeManifest()
    mutate(copy)
    return copy
  }

  // Positive probes.
  probe('options manifest with reduced blocks (research + citationAppendix) and legacy apiDocs', baseProbeManifest(), true)
  probe('valid implementation manifest v2.0', implementationProbeManifest(), true)
  probe('implementation manifest in approved status is still schema-valid (gate checks the review result)', (() => { const m = implementationProbeManifest(); m.status = 'approved'; return m })(), true)

  // Options reduced profile.
  probe('options manifest missing research', (() => { const m = baseProbeManifest(); delete m.research; return m })(), false, 'research')
  probe('options manifest missing citationAppendix', (() => { const m = baseProbeManifest(); delete m.citationAppendix; return m })(), false, 'citationAppendix')
  probe('options manifest with instruction-light shape is not forced through the options branch', (() => { const m = baseProbeManifest(); m.planType = 'instruction'; delete m.research; delete m.citationAppendix; return m })(), true)

  // Required implementation blocks.
  for (const block of IMPLEMENTATION_BLOCKS) {
    probe(`implementation manifest missing ${block}`, patched((m) => { delete m[block] }), false, block)
  }

  // schemaVersion and closed shapes.
  probe('schemaVersion 1.0', patched((m) => { m.schemaVersion = '1.0' }), false, 'schemaVersion')
  probe('closed research block', patched((m) => { m.research.extra = true }), false, 'research.extra')
  probe('closed schemaRefs block', patched((m) => { m.schemaRefs.extra = true }), false, 'schemaRefs.extra')
  probe('closed design block', patched((m) => { m.design.extra = true }), false, 'design.extra')
  probe('closed securityHold block', patched((m) => { m.securityHold = { status: 'active', extra: true } }), false, 'securityHold.extra')
  probe('securityHold without status', patched((m) => { m.securityHold = { acceptanceTask: 'T-1' } }), false, 'securityHold.status')
  probe('top-level roles[] is not allowed', patched((m) => { m.roles = [] }), false, 'roles')

  // Pinned apiDocs.
  probe('legacy apiDoc on implementation', patched((m) => { m.apiDocs[0] = { title: 'Legacy docs', url: 'https://example.com/docs' } }), false, 'apiDocs[0]')
  probe('external doc without version pin', patched((m) => { delete m.apiDocs[0].versionPin }), false, 'apiDocs[0]')
  probe('external doc without url or path', patched((m) => { delete m.apiDocs[0].url }), false, 'apiDocs[0]')
  probe('external doc with drive-letter localPath', patched((m) => { m.apiDocs[0].localPath = driveRoot + '.md' }), false, 'apiDocs[0]')
  probe('external doc without capabilityIds', patched((m) => { delete m.apiDocs[0].capabilityIds }), false, 'apiDocs[0]')
  probe('contract doc missing path', patched((m) => { delete m.apiDocs[1].path }), false, 'apiDocs[1]')

  // Research shape.
  probe('research artifact with unknown kind', patched((m) => { m.research.artifacts[0].kind = 'misc' }), false, 'research.artifacts[0].kind')
  probe('research without gates for implementation', patched((m) => { delete m.research.gates }), false, 'research.gates')
  probe('research gate decision "ok"', patched((m) => { m.research.gates.documentationGate.decision = 'ok' }), false, 'research.gates.documentationGate.decision')
  probe('research openQuestions drive path', patched((m) => { m.research.openQuestions = driveRoot + '.json' }), false, 'research.openQuestions')

  // schemaRefs shape.
  probe('entity with empty researchEntries', patched((m) => { m.schemaRefs.entities[0].researchEntries = [] }), false, 'schemaRefs.entities[0].researchEntries')
  probe('entity with malformed researchEntry id', patched((m) => { m.schemaRefs.entities[0].researchEntries = ['not an id'] }), false, 'schemaRefs.entities[0].researchEntries[0]')
  probe('migration missing rollbackPath', patched((m) => { delete m.schemaRefs.migrations[0].rollbackPath }), false, 'schemaRefs.migrations[0].rollbackPath')
  probe('migration with empty engineEvidence', patched((m) => { m.schemaRefs.migrations[0].engineEvidence = '' }), false, 'schemaRefs.migrations[0].engineEvidence')
  probe('schemaGate with invalid decision', patched((m) => { m.schemaRefs.schemaGate.decision = 'not_run' }), false, 'schemaRefs.schemaGate.decision')

  // Design shape.
  probe('diagram with neither anchor nor path', patched((m) => { delete m.design.diagrams[0].anchor }), false, 'design.diagrams[0]')
  probe('diagram type png', patched((m) => { m.design.diagrams[0].type = 'png' }), false, 'design.diagrams[0].type')
  probe('implementation diagram without workflowIds', patched((m) => { delete m.design.diagrams[0].workflowIds }), false, 'design.diagrams[0].workflowIds')
  probe('implementation with fewer than four diagrams', patched((m) => { m.design.diagrams = m.design.diagrams.slice(0, 2) }), false, 'design.diagrams')
  probe('design credentialRefs invalid', patched((m) => { m.design.credentialRefs = ['not a ref'] }), false, 'design.credentialRefs[0]')

  // behaviour / journey / skills / taskGates / citation.
  probe('behaviour spec missing command', patched((m) => { delete m.behaviourSpecs[0].command }), false, 'behaviourSpecs[0].command')
  probe('journey step missing servedBy', patched((m) => { m.journeyMap[0].servedBy = [] }), false, 'journeyMap[0].servedBy')
  probe('repo skill without path', patched((m) => { delete m.skills[0].path }), false, 'skills[0].path')
  probe('plugin skill without plugin', patched((m) => { delete m.skills[3].plugin }), false, 'skills[3].plugin')
  probe('fewer than six skills', patched((m) => { m.skills = m.skills.slice(0, 2) }), false, 'skills')
  probe('taskGate without boardTaskId', patched((m) => { delete m.taskGates[0].boardTaskId }), false, 'taskGates[0].boardTaskId')
  probe('taskGate with malformed boardTaskId', patched((m) => { m.taskGates[0].boardTaskId = 'PC-01' }), false, 'taskGates[0].boardTaskId')
  probe('relatedBoard with empty taskIds', patched((m) => { m.relatedBoard.taskIds = [] }), false, 'relatedBoard.taskIds')
  probe('relatedBoard with malformed task id', patched((m) => { m.relatedBoard.taskIds = ['task-1'] }), false, 'relatedBoard.taskIds[0]')
  probe('citationAppendix with zero verified rows', patched((m) => { m.citationAppendix.verified = 0 }), false, 'citationAppendix.verified')
  probe('planReview revision out of range', patched((m) => { m.planReview.revision = 4 }), false, 'planReview.revision')
  probe('planReview checklistVersion allowed', patched((m) => { m.planReview.checklistVersion = '1.1'; m.planReview.reviewerIdentity = 'independent-reviewer' }), true)

  return problems
}

function structureOf(root, dotted) {
  let node = root
  for (const key of dotted.split('.')) {
    if (!isObject(node) || !(key in node)) return undefined
    node = node[key]
  }
  return node
}

// ---------------------------------------------------------------------------
// Main-thread helpers
// ---------------------------------------------------------------------------
function allowedCommands(manifest) {
  const list = []
  for (const field of ['validationMethod', 'completionValidation']) {
    const value = manifest && manifest[field]
    if (isObject(value) && Array.isArray(value.commands)) {
      for (const command of value.commands) if (text(command)) list.push(command.trim())
    }
  }
  return new Set(list)
}

function declaredOrExisting(manifest, value) {
  const absolute = resolveRepoPath(value)
  if (absolute === null) return { ok: false, exists: false, reason: 'not a repository-relative path inside the repository' }
  if (fs.existsSync(absolute)) return { ok: true, exists: true, absolute }
  const structure = isObject(manifest.design) && Array.isArray(manifest.design.fileStructure) ? manifest.design.fileStructure : []
  const declared = structure.some((entry) => isObject(entry) && entry.path === value && (entry.action === 'create' || entry.action === 'modify'))
  return declared
    ? { ok: true, exists: false, absolute }
    : { ok: false, exists: false, reason: 'does not exist and is not declared create/modify in design.fileStructure' }
}

function insideApprovedRoot(manifest, value) {
  const structure = manifest.applicationStructure
  const roots = isObject(structure) && Array.isArray(structure.approvedRoots) ? structure.approvedRoots : []
  const normal = value.replace(/\\/g, '/').replace(/^\.\//, '')
  return roots.some((root) => {
    if (!text(root)) return false
    const base = root.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')
    if (base === '' || base === '.') return true
    return normal === base || normal.startsWith(base + '/')
  })
}

const readRepoText = (relative) => {
  const absolute = resolveRepoPath(relative)
  if (absolute === null) return null
  try { return fs.readFileSync(absolute, 'utf8') } catch { return null }
}

const planReferences = (planText, value) => typeof planText === 'string' && text(value) && planText.includes(value)

function planReferencesPath(planText, value) {
  if (typeof planText !== 'string' || !text(value)) return false
  if (planText.includes(value)) return true
  const absolute = resolveRepoPath(value)
  if (absolute !== null && statIfExists(absolute)?.isDirectory()) {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(escaped + '/[^\\s`"\')]+').test(planText)
  }
  return false
}

// Resolve a JSON pointer like #/components/schemas/User against an object.
function resolveJsonPointer(document, pointer) {
  if (typeof pointer !== 'string' || !pointer.startsWith('#/')) return undefined
  let node = document
  for (const rawToken of pointer.slice(2).split('/')) {
    const token = rawToken.replace(/~1/g, '/').replace(/~0/g, '~')
    if (node === null || typeof node !== 'object' || !(token in node)) return undefined
    node = node[token]
  }
  return node
}

function readJsonRepoFile(relative) {
  const absolute = resolveRepoPath(relative)
  if (absolute === null) return { ok: false, reason: 'not a repository-relative path inside the repository' }
  if (!fs.existsSync(absolute)) return { ok: false, reason: 'does not exist' }
  try {
    return { ok: true, value: JSON.parse(fs.readFileSync(absolute, 'utf8')) }
  } catch (error) {
    return { ok: false, reason: `invalid JSON (${error.message})` }
  }
}

// ---------------------------------------------------------------------------
// Collected referenced-artifact scan targets (absolute paths + labels).
// ---------------------------------------------------------------------------
function scanFileIfPresent(label, relative, seen) {
  const absolute = resolveRepoPath(relative)
  if (absolute === null) return
  const info = statIfExists(absolute)
  if (info === null) return
  if (info.isDirectory()) {
    let entries
    try { entries = fs.readdirSync(absolute, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.isDirectory()) scanFileIfPresent(`${label}/${entry.name}/`, `${relative.replace(/\/+$/, '')}/${entry.name}`, seen)
      else if (entry.isFile()) scanFileIfPresent(`${label}/${entry.name}`, `${relative.replace(/\/+$/, '')}/${entry.name}`, seen)
    }
    return
  }
  if (!info.isFile() || info.size > 2_000_000) return
  const key = absolute.toLowerCase()
  if (seen.has(key)) return
  seen.add(key)
  let content
  try { content = fs.readFileSync(absolute, 'utf8') } catch { return }
  scanTextForbidden(relative, content)
}

// ---------------------------------------------------------------------------
// Research block + provenance register (WS2 shapes folded into v2.0)
// ---------------------------------------------------------------------------
function researchRootsFor(manifest) {
  const planId = manifest.planId
  const planStem = path.basename(manifest.planFile || '').replace(/\.plan\.md$/, '').replace(/\.md$/, '')
  return { planId, planStem, roots: [`research/${planId}`, ...(planStem && planStem !== planId ? [`research/${planStem}`] : [])] }
}

function validateResearch(where, manifest, planText, implementation) {
  const research = manifest.research
  const result = { entryIds: new Set(), openQuestionIds: new Set(), scanned: new Set(), unverified: 0, openQuestions: 0, provenanceEntries: 0 }
  if (!isObject(research)) return result
  const planId = manifest.planId
  // The research bundle lives at research/<slice>/. The slice is the manifest planId;
  // when the plan file stem differs (e.g. options planId "users-groups-agency" with
  // plans/users-groups-agency-plan.md), research/<plan-file-stem>/ is also accepted so
  // the bundle directory follows the plan it informs. index and provenance must share
  // one root; artifacts and openQuestions must live under it.
  const allowedRoots = researchRootsFor(manifest).roots
  const indexBase = text(research.index) ? path.posix.basename(String(research.index).replace(/\\/g, '/')) : ''
  const indexDir = text(research.index) ? String(research.index).replace(/\\/g, '/').replace(/\/[^/]+$/, '') : ''
  const researchRoot = allowedRoots.includes(indexDir) ? indexDir : allowedRoots[0]
  const expectedIndex = `${researchRoot}/research.md`
  const expectedProvenance = `${researchRoot}/provenance.json`

  if (research.index !== expectedIndex || indexBase !== 'research.md') {
    fail(`${where}: research.index must be ${allowedRoots.map((root) => `${root}/research.md`).join(' or ')} (got ${JSON.stringify(research.index)})`)
  }
  const indexAbs = checkManifestPath(where, 'research.index', research.index)
  if (indexAbs !== null) {
    if (planText !== null && !planReferences(planText, research.index)) {
      fail(`${where}: plan does not reference research.index ${research.index}`)
    }
    scanFileIfPresent(research.index, research.index, result.scanned)
  }

  if (research.provenance !== expectedProvenance) {
    fail(`${where}: research.provenance must be ${expectedProvenance} (got ${JSON.stringify(research.provenance)})`)
  }
  const provenanceAbs = checkManifestPath(where, 'research.provenance', research.provenance)
  let provenance = null
  if (provenanceAbs !== null) {
    try {
      provenance = JSON.parse(fs.readFileSync(provenanceAbs, 'utf8'))
    } catch (error) {
      fail(`${where}: research.provenance is not valid JSON (${error.message})`)
    }
    if (provenance !== null && !isObject(provenance)) {
      fail(`${where}: research.provenance must be a JSON object with a non-empty entries array`)
      provenance = null
    }
    scanFileIfPresent(research.provenance, research.provenance, result.scanned)
  }
  if (planText !== null && text(research.provenance) && !planReferences(planText, research.provenance)) {
    fail(`${where}: plan does not reference research.provenance ${research.provenance}`)
  }

  // Optional open-questions JSON file.
  const openQuestions = new Map()
  const addOpenQuestion = (item, label) => {
    if (!isObject(item)) { fail(`${where}: ${label} must be an object`); return }
    if (!text(item.id) || !/^OQ-[A-Za-z0-9-]+$/.test(item.id)) { fail(`${where}: ${label}.id must match OQ-<slice>-NN`); return }
    if (openQuestions.has(item.id)) { fail(`${where}: duplicate open question id ${item.id}`); return }
    if (!text(item.question)) fail(`${where}: open question ${item.id} is missing a question`)
    if (!text(item.probe)) fail(`${where}: open question ${item.id} is missing a probe`)
    openQuestions.set(item.id, item)
  }
  if (research.openQuestions !== undefined) {
    const prefix = `${researchRoot}/`
    if (!text(research.openQuestions) || !research.openQuestions.startsWith(prefix)) {
      fail(`${where}: research.openQuestions must live under ${prefix}`)
    } else {
      const abs = checkManifestPath(where, 'research.openQuestions', research.openQuestions)
      if (abs !== null) {
        let parsed
        try { parsed = JSON.parse(fs.readFileSync(abs, 'utf8')) } catch (error) { fail(`${where}: research.openQuestions is not valid JSON (${error.message})`) }
        const list = Array.isArray(parsed) ? parsed : (isObject(parsed) && Array.isArray(parsed.openQuestions) ? parsed.openQuestions : null)
        if (parsed !== undefined && list === null) fail(`${where}: research.openQuestions must be an array or an object with an openQuestions array`)
        if (Array.isArray(list)) list.forEach((item, i) => addOpenQuestion(item, `research.openQuestions[${i}]`))
        scanFileIfPresent(research.openQuestions, research.openQuestions, result.scanned)
      }
    }
    if (planText !== null && text(research.openQuestions) && !planReferences(planText, research.openQuestions)) {
      fail(`${where}: plan does not reference research.openQuestions ${research.openQuestions}`)
    }
  }

  // Artifacts.
  const declaredKinds = []
  if (research.artifacts !== undefined) {
    if (!Array.isArray(research.artifacts)) {
      fail(`${where}: research.artifacts must be an array`)
    } else {
      research.artifacts.forEach((artifact, index) => {
        const at = `research.artifacts[${index}]`
        if (!isObject(artifact)) { fail(`${where}: ${at} must be an object`); return }
        if (!ARTIFACT_KINDS.includes(artifact.kind)) fail(`${where}: ${at}.kind must be one of ${ARTIFACT_KINDS.join(', ')}`)
        else declaredKinds.push(artifact.kind)
        if (!text(artifact.path) || !artifact.path.startsWith(`${researchRoot}/`)) {
          fail(`${where}: ${at}.path must live under ${researchRoot}/: ${JSON.stringify(artifact.path)}`)
          return
        }
        const abs = checkManifestPath(where, `${at}.path`, artifact.path)
        if (abs !== null) {
          if (planText !== null && !planReferencesPath(planText, artifact.path)) {
            fail(`${where}: plan does not reference research artifact ${artifact.path}`)
          }
          scanFileIfPresent(artifact.path, artifact.path, result.scanned)
        }
      })
      const duplicates = declaredKinds.filter((kind, index) => declaredKinds.indexOf(kind) !== index)
      if (duplicates.length > 0) fail(`${where}: research.artifacts declares duplicate kind(s): ${[...new Set(duplicates)].join(', ')}`)
      if (implementation) {
        const missing = REQUIRED_ARTIFACT_KINDS.filter((kind) => !declaredKinds.includes(kind))
        if (missing.length > 0) fail(`${where}: research.artifacts must include each required research bundle kind (missing: ${missing.join(', ')}); required kinds are ${REQUIRED_ARTIFACT_KINDS.join(', ')}`)
      }
    }
  } else if (implementation) {
    fail(`${where}: implementation plans require research.artifacts (the research bundle)`)
  }

  if (isObject(provenance)) {
    if (provenance.slice !== undefined && provenance.slice !== planId) fail(`${where}: research.provenance slice "${provenance.slice}" must equal planId "${planId}"`)
    if (provenance.planId !== undefined && provenance.planId !== planId) fail(`${where}: research.provenance planId "${provenance.planId}" must equal manifest planId "${planId}"`)
    if (provenance.openQuestions !== undefined) {
      if (!Array.isArray(provenance.openQuestions)) fail(`${where}: research.provenance openQuestions must be an array`)
      else provenance.openQuestions.forEach((item, i) => addOpenQuestion(item, `research.provenance openQuestions[${i}]`))
    }

    // Sources register.
    const sources = new Map()
    if (provenance.sources !== undefined) {
      if (!Array.isArray(provenance.sources)) {
        fail(`${where}: research.provenance sources must be an array`)
      } else {
        provenance.sources.forEach((source, index) => {
          const at = `research.provenance sources[${index}]`
          if (!isObject(source)) { fail(`${where}: ${at} must be an object`); return }
          if (!text(source.id) || !/^(SRC|LOCAL)-[A-Za-z0-9-]+$/.test(source.id)) { fail(`${where}: ${at}.id must match SRC-… or LOCAL-…`); return }
          if (sources.has(source.id)) { fail(`${where}: duplicate provenance source id ${source.id}`); return }
          sources.set(source.id, source)
          if (!text(source.readAt) || !DATE_RE.test(source.readAt)) fail(`${where}: ${at} (${source.id}) must record readAt as YYYY-MM-DD`)
          if (source.type !== undefined && !['official-doc', 'official-api', 'source-repo', 'local-doc', 'runtime-inspection', 'capture'].includes(source.type)) {
            fail(`${where}: ${at} (${source.id}) has an unknown type ${JSON.stringify(source.type)}`)
          }
          if (!text(source.url) && !text(source.path)) fail(`${where}: ${at} (${source.id}) needs an https url or a repository-relative path`)
          if (text(source.url) && !isHttps(source.url)) fail(`${where}: ${at} (${source.id}).url must be https`)
          if (text(source.path)) {
            if (checkManifestPath(where, `${at}.path`, source.path) !== null) scanFileIfPresent(source.path, source.path, result.scanned)
          }
          if (!text(source.version) && !text(source.commit)) fail(`${where}: ${at} (${source.id}) must record a version or commit pin`)
          if (text(source.commit) && !/^[0-9a-fA-F]{7,40}$/.test(source.commit)) fail(`${where}: ${at} (${source.id}).commit must be 7-40 hex characters`)
          if (text(source.version) && /^unversioned$/i.test(source.version.trim())) {
            const snapshot = source.snapshotPath
            if (!text(snapshot) || !allowedRoots.some((root) => snapshot.startsWith(`${root}/sources/`))) {
              fail(`${where}: ${at} (${source.id}) marks the source "unversioned" and therefore needs a dated snapshotPath under ${researchRoot}/sources/`)
            } else if (checkManifestPath(where, `${at}.snapshotPath`, snapshot) !== null) {
              scanFileIfPresent(snapshot, snapshot, result.scanned)
            }
          }
        })
      }
    }

    // Entries.
    if (!Array.isArray(provenance.entries) || provenance.entries.length === 0) {
      fail(`${where}: research.provenance must contain a non-empty entries array`)
    } else {
      const entryIds = result.entryIds
      provenance.entries.forEach((entry, index) => {
        const at = `research.provenance entries[${index}]`
        if (!isObject(entry)) { fail(`${where}: ${at} must be an object`); return }
        const label = text(entry.id) ? `provenance entry ${entry.id}` : at
        if (!text(entry.id) || !PROVENANCE_ID_RE.test(entry.id)) {
          fail(`${where}: ${at}.id must match (CAP|CON|ENT|FLD|API|DEC|REJ)-… (got ${JSON.stringify(entry.id)})`)
          return
        }
        if (entryIds.has(entry.id)) { fail(`${where}: duplicate provenance entry id ${entry.id}`); return }
        entryIds.add(entry.id)
        if (!['capability', 'constraint', 'entity', 'field', 'api', 'decision', 'rejected-option'].includes(entry.kind)) {
          fail(`${where}: ${label}: kind must be capability|constraint|entity|field|api|decision|rejected-option (got ${JSON.stringify(entry.kind)})`)
        }
        if (!text(entry.claim)) fail(`${where}: ${label}: claim is required`)
        if (!['VERIFIED', 'UNVERIFIED', 'MISSING', 'INFERRED'].includes(entry.status)) {
          fail(`${where}: ${label}: status must be VERIFIED|UNVERIFIED|MISSING|INFERRED (got ${JSON.stringify(entry.status)})`)
        }
        if (entry.readAt !== undefined && (!text(entry.readAt) || !DATE_RE.test(entry.readAt))) fail(`${where}: ${label}: readAt must be YYYY-MM-DD`)
        if (text(entry.sourceRef) && sources.size > 0 && !sources.has(entry.sourceRef)) {
          fail(`${where}: ${label}: sourceRef "${entry.sourceRef}" does not resolve to a source in sources[]`)
        }
        if (entry.status === 'VERIFIED' || entry.status === 'INFERRED') {
          if (!text(entry.sourceRef)) {
            fail(`${where}: ${label}: status ${entry.status} requires sourceRef resolving to a source in sources[]`)
          } else if (!sources.has(entry.sourceRef)) {
            fail(`${where}: ${label}: sourceRef "${entry.sourceRef}" does not resolve to a source in sources[]`)
          }
          if (!text(entry.locator)) fail(`${where}: ${label}: status ${entry.status} requires a locator`)
          if (!text(entry.evidenceRef)) fail(`${where}: ${label}: status ${entry.status} requires an evidenceRef`)
        }
        if (entry.status === 'UNVERIFIED' || entry.status === 'MISSING') {
          result.unverified += 1
          if (!text(entry.openQuestion)) {
            fail(`${where}: ${label}: status ${entry.status} requires openQuestion resolving to an open question with a probe`)
          } else if (!openQuestions.has(entry.openQuestion)) {
            fail(`${where}: ${label}: openQuestion "${entry.openQuestion}" does not resolve to an open question with a probe`)
          }
        }
        if (entry.downstream !== undefined) {
          if (!Array.isArray(entry.downstream)) {
            fail(`${where}: ${label}: downstream must be an array`)
          } else {
            entry.downstream.forEach((down, downIndex) => {
              const downAt = `${label}: downstream[${downIndex}]`
              if (!isObject(down)) { fail(`${where}: ${downAt} must be an object`); return }
              if (!['justifies', 'informs', 'capability', 'asserted-by-schema-unverified'].includes(down.relationship)) {
                fail(`${where}: ${downAt}.relationship must be justifies|informs|capability|asserted-by-schema-unverified`)
              }
              if (!text(down.artifact)) { fail(`${where}: ${downAt}.artifact is required`); return }
              if (checkManifestPath(where, `${downAt}.artifact`, down.artifact) !== null) {
                scanFileIfPresent(down.artifact, down.artifact, result.scanned)
              }
            })
          }
        }
      })
      result.provenanceEntries = provenance.entries.length
      const needsSources = provenance.entries.some((entry) => isObject(entry) && (entry.status === 'VERIFIED' || entry.status === 'INFERRED'))
      if (needsSources && sources.size === 0) {
        fail(`${where}: research.provenance needs a non-empty sources[] register for its VERIFIED/INFERRED entries`)
      }
    }
  }

  result.openQuestionIds = new Set(openQuestions.keys())
  result.openQuestions = openQuestions.size
  return result
}

// ---------------------------------------------------------------------------
// Gate records (documentationGate / schemaGate)
// ---------------------------------------------------------------------------
const PASSING_DECISIONS = ['pass', 'approve', 'approved', 'allow', 'allowed']

function recordedDecision(data) {
  if (!isObject(data)) return undefined
  return data.decision ?? data.verdict ?? data.outcome ?? data.result?.decision ?? data.result?.verdict ?? data.result?.outcome
}

function validateGateRecord(where, label, record, manifest) {
  if (!isObject(record)) { fail(`${where}: ${label} must be an object`); return 'MISSING' }
  const decision = record.decision
  if (!['pass', 'fail', 'MISSING'].includes(decision)) {
    fail(`${where}: ${label}.decision must be pass|fail|MISSING (got ${JSON.stringify(decision)})`)
    return 'MISSING'
  }
  if (manifest.status === 'approved' && decision !== 'pass') {
    fail(`${where}: ${label}.decision must be "pass" for an approved plan (got ${JSON.stringify(decision)}); MISSING is an honest open gate only while status is draft or in_review`)
  }
  if (decision === 'MISSING') return 'MISSING'
  if (!text(record.reviewer)) fail(`${where}: ${label}.reviewer is required when decision is "${decision}"`)
  if (!text(record.checkedAt) || !DATE_RE.test(record.checkedAt)) fail(`${where}: ${label}.checkedAt must be a YYYY-MM-DD date when decision is "${decision}"`)
  if (!text(record.resultPath)) {
    fail(`${where}: ${label}.resultPath is required when decision is "${decision}"`)
    return decision
  }
  const absolute = checkManifestPath(where, `${label}.resultPath`, record.resultPath)
  if (absolute === null) return decision
  if (decision === 'fail') return decision
  // decision === 'pass': the recorded result must be a passing result.
  let data
  let parsedJson = false
  try {
    data = JSON.parse(fs.readFileSync(absolute, 'utf8'))
    parsedJson = true
  } catch (error) {
    if (/\.json$/i.test(record.resultPath) || error instanceof SyntaxError) {
      // A .json result that does not parse, or any unparseable JSON, is not evidence of a pass.
      if (/\.json$/i.test(record.resultPath)) {
        fail(`${where}: cannot read gate result ${record.resultPath}: ${error.message}`)
        return decision
      }
    }
  }
  if (parsedJson) {
    const found = recordedDecision(data)
    if (!PASSING_DECISIONS.includes(String(found).toLowerCase())) {
      fail(`${where}: ${label} result at ${record.resultPath} is not a passing decision (found ${found})`)
    }
  }
  return decision
}

// ---------------------------------------------------------------------------
// schemaRefs: entities, migrations, schema gate, provenance pointers
// ---------------------------------------------------------------------------
const SQL_TABLE_RE = (table) => new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["\`\\[]?${table.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["\`\\]]?(?![A-Za-z0-9_])`, 'i')

function collectProvComments(value, out, seen = new Set()) {
  if (value === null || typeof value !== 'object') return
  if (seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    for (const item of value) collectProvComments(item, out, seen)
    return
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === '$comment' && typeof child === 'string') {
      const match = child.match(/PROV:\s*([A-Za-z0-9-]+(?:\s*,\s*[A-Za-z0-9-]+)*)/i)
      if (match) for (const id of match[1].split(',').map((token) => token.trim()).filter(Boolean)) out.push(id)
    } else {
      collectProvComments(child, out, seen)
    }
  }
}

function provIdsFromSql(sqlText) {
  const out = []
  for (const line of sqlText.split(/\r?\n/)) {
    const match = line.match(/@prov\s+(.+)$/)
    if (match) {
      for (const token of match[1].match(/(?:CAP|CON|ENT|FLD|API|DEC|REJ)-[A-Z0-9-]+/g) || []) out.push(token)
    }
  }
  return out
}

function validateSchemaRefs(where, manifest, planText, researchResult) {
  const schemaRefs = manifest.schemaRefs
  const entryIds = researchResult.entryIds || new Set()
  const scanned = researchResult.scanned || new Set()
  if (!isObject(schemaRefs)) return
  const planId = manifest.planId

  // Migrations first so table coverage can be checked.
  const migrations = Array.isArray(schemaRefs.migrations) ? schemaRefs.migrations : []
  const migrationTexts = []
  migrations.forEach((migration, index) => {
    const at = `schemaRefs.migrations[${index}]`
    if (!isObject(migration)) return
    if (!text(migration.path)) { fail(`${where}: ${at}.path is required`); return }
    const abs = checkManifestPath(where, `${at}.path`, migration.path)
    let sql = null
    if (abs !== null) {
      try { sql = fs.readFileSync(abs, 'utf8') } catch (error) { fail(`${where}: cannot read ${at}.path ${migration.path}: ${error.message}`) }
      scanFileIfPresent(migration.path, migration.path, scanned)
    }
    if (sql !== null) {
      if (sql.trim().length === 0) fail(`${where}: ${at}.path ${migration.path} is empty`)
      migrationTexts.push(sql)
      for (const id of provIdsFromSql(sql)) {
        if (!entryIds.has(id)) fail(`${where}: ${at}.path ${migration.path} cites unknown provenance entry ${id} via @prov`)
      }
    }
    if (planText !== null && !planReferences(planText, migration.path)) {
      fail(`${where}: implementation plan does not reference migration ${migration.path}`)
    }
    if (!text(migration.rollbackPath)) {
      fail(`${where}: ${at}.rollbackPath is required`)
    } else {
      const rollbackAbs = checkManifestPath(where, `${at}.rollbackPath`, migration.rollbackPath)
      if (rollbackAbs !== null) {
        try {
          const rollbackText = fs.readFileSync(rollbackAbs, 'utf8')
          if (rollbackText.trim().length === 0) fail(`${where}: ${at}.rollbackPath ${migration.rollbackPath} is empty`)
          for (const id of provIdsFromSql(rollbackText)) {
            if (!entryIds.has(id)) fail(`${where}: ${at}.rollbackPath ${migration.rollbackPath} cites unknown provenance entry ${id} via @prov`)
          }
        } catch (error) {
          fail(`${where}: cannot read rollback ${migration.rollbackPath}: ${error.message}`)
        }
        scanFileIfPresent(migration.rollbackPath, migration.rollbackPath, scanned)
      }
    }
    if (!text(migration.engine)) fail(`${where}: ${at}.engine is required`)
    if (!text(migration.engineEvidence)) fail(`${where}: ${at}.engineEvidence must record the engine validation evidence`)
    if (!Array.isArray(migration.researchEntries) || migration.researchEntries.length === 0) {
      fail(`${where}: ${at}.researchEntries must be a non-empty array of provenance entry ids`)
    } else {
      migration.researchEntries.forEach((id) => {
        if (!entryIds.has(id)) fail(`${where}: ${at}.researchEntries: unknown research entry ${id}`)
      })
    }
  })

  // Entities.
  const entities = Array.isArray(schemaRefs.entities) ? schemaRefs.entities : []
  const entityNames = new Set()
  entities.forEach((entity, index) => {
    const at = `schemaRefs.entities[${index}]`
    if (!isObject(entity)) return
    if (text(entity.name)) {
      if (entityNames.has(entity.name)) fail(`${where}: schemaRefs.entities: duplicate entity name ${entity.name}`)
      entityNames.add(entity.name)
    }
    if (!text(entity.jsonSchema)) {
      fail(`${where}: ${at}.jsonSchema is required`)
    } else {
      if (!entity.jsonSchema.startsWith(`spec/schemas/${planId}/`)) {
        fail(`${where}: ${at}.jsonSchema must live under spec/schemas/${planId}/ (authoritative per-entity JSON Schema): ${entity.jsonSchema}`)
      }
      const abs = checkManifestPath(where, `${at}.jsonSchema`, entity.jsonSchema)
      if (abs !== null) {
        const parsed = readJsonRepoFile(entity.jsonSchema)
        if (!parsed.ok) {
          fail(`${where}: ${at}.jsonSchema ${entity.jsonSchema}: ${parsed.reason}`)
        } else if (!isObject(parsed.value) || (!('$schema' in parsed.value) && !('type' in parsed.value) && !('properties' in parsed.value) && !('$defs' in parsed.value) && !('items' in parsed.value))) {
          fail(`${where}: ${at}.jsonSchema ${entity.jsonSchema} does not look like a JSON Schema (needs one of $schema, type, properties, $defs, items)`)
        } else {
          const cited = []
          collectProvComments(parsed.value, cited)
          for (const id of cited) {
            if (!entryIds.has(id)) fail(`${where}: ${at}.jsonSchema ${entity.jsonSchema} cites unknown provenance entry ${id} in a PROV $comment`)
          }
        }
        scanFileIfPresent(entity.jsonSchema, entity.jsonSchema, scanned)
      }
      if (planText !== null && !planReferences(planText, entity.jsonSchema)) {
        fail(`${where}: implementation plan does not reference entity JSON Schema ${entity.jsonSchema}`)
      }
    }
    if (entity.openapi !== undefined || entity.openapiPointer !== undefined) {
      if (!text(entity.openapi)) {
        fail(`${where}: ${at}.openapiPointer requires ${at}.openapi`)
      } else {
        const openapiAbs = checkManifestPath(where, `${at}.openapi`, entity.openapi)
        if (openapiAbs !== null) {
          const parsed = readJsonRepoFile(entity.openapi)
          if (text(entity.openapiPointer)) {
            if (!entity.openapiPointer.startsWith('#/')) {
              fail(`${where}: ${at}.openapiPointer must be a JSON pointer starting with #/`)
            } else if (!parsed.ok) {
              fail(`${where}: ${at}.openapi ${entity.openapi} could not be resolved for openapiPointer ${entity.openapiPointer}: ${parsed.reason}`)
            } else if (resolveJsonPointer(parsed.value, entity.openapiPointer) === undefined) {
              fail(`${where}: ${at}.openapiPointer ${entity.openapiPointer} does not resolve in ${entity.openapi}`)
            }
          }
        }
      }
    }
    if (!Array.isArray(entity.tables) || entity.tables.length === 0) {
      fail(`${where}: ${at}.tables must be a non-empty array of table names`)
    } else {
      for (const table of entity.tables) {
        if (!text(table)) { fail(`${where}: ${at}.tables entries must be non-empty strings`); continue }
        const found = migrationTexts.some((sql) => SQL_TABLE_RE(table).test(sql))
        if (!found) fail(`${where}: ${at}.tables: table "${table}" is not created (CREATE TABLE) by any schemaRefs.migrations[].path`)
      }
    }
    if (!Array.isArray(entity.researchEntries) || entity.researchEntries.length === 0) {
      fail(`${where}: ${at}.researchEntries must be a non-empty array of provenance entry ids`)
    } else {
      entity.researchEntries.forEach((id) => {
        if (!entryIds.has(id)) fail(`${where}: ${at}.researchEntries: unknown research entry ${id}`)
      })
    }
  })

  validateGateRecord(where, 'schemaRefs.schemaGate', schemaRefs.schemaGate, manifest)
}

// ---------------------------------------------------------------------------
// Design: workflows, diagrams, file structure, module map, mirrors
// ---------------------------------------------------------------------------
function hasMermaidBlock(planText, diagram) {
  const id = diagram.id
  const idPattern = new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![0-9])')
  if (diagram.path !== undefined) {
    if (!text(diagram.path)) return { ok: false, reason: 'path is empty' }
    const absolute = resolveRepoPath(diagram.path)
    if (absolute === null) return { ok: false, reason: 'not a repository-relative path' }
    if (!fs.existsSync(absolute) || statIfExists(absolute).isDirectory()) return { ok: false, reason: 'does not exist' }
    const ext = path.extname(diagram.path).toLowerCase()
    if (!DIAGRAM_FILE_EXT.has(ext)) return { ok: false, reason: 'extension must be .mmd, .mermaid or .md' }
    const body = fs.readFileSync(absolute, 'utf8').trim()
    if (body === '') return { ok: false, reason: 'is empty' }
    if (ext === '.md') {
      const blocks = [...body.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((m) => m[1])
      if (!blocks.some((block) => MERMAID_KEYWORD.test(block))) return { ok: false, reason: 'has no mermaid fenced block with a recognised keyword' }
      if (!blocks.some((block) => idPattern.test(block))) return { ok: false, reason: `has no mermaid block tagged ${id}` }
    } else {
      if (!MERMAID_KEYWORD.test(body)) return { ok: false, reason: 'does not contain a recognised Mermaid diagram keyword' }
      if (!idPattern.test(body)) return { ok: false, reason: `does not contain the diagram tag ${id} (use %% ${id})` }
    }
  }
  if (diagram.anchor !== undefined) {
    if (typeof planText !== 'string') return { ok: false, reason: 'plan text is unavailable' }
    const wanted = String(diagram.anchor).replace(/^§\s*/, '').trim().toLowerCase()
    if (wanted === '') return { ok: false, reason: 'anchor is empty' }
    const lines = planText.split(/\r?\n/)
    const headingAt = lines.findIndex((line) => /^#{1,4}\s+/.test(line) && line.toLowerCase().includes(wanted))
    if (headingAt === -1) return { ok: false, reason: `anchor heading "${diagram.anchor}" not found in the plan` }
    const level = (lines[headingAt].match(/^#+/) || ['#'])[0].length
    let end = lines.length
    for (let i = headingAt + 1; i < lines.length; i += 1) {
      if (/^#{1,4}\s+/.test(lines[i]) && (lines[i].match(/^#+/) || ['#'])[0].length <= level) { end = i; break }
    }
    const section = lines.slice(headingAt + 1, end).join('\n')
    const blocks = [...section.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((m) => m[1])
    if (blocks.length === 0) return { ok: false, reason: `anchor "${diagram.anchor}" has no mermaid block in its section` }
    if (!blocks.some((block) => MERMAID_KEYWORD.test(block))) return { ok: false, reason: `mermaid block under anchor "${diagram.anchor}" has no recognised keyword` }
    if (!blocks.some((block) => idPattern.test(block))) return { ok: false, reason: `has no Mermaid block tagged ${id} under anchor "${diagram.anchor}" (use %% ${id})` }
  }
  return { ok: true }
}

function validateDesign(where, manifest, planText, implementation) {
  const design = manifest.design
  if (!isObject(design)) return
  const planId = manifest.planId
  const workflows = Array.isArray(design.workflows) ? design.workflows : []
  const diagrams = Array.isArray(design.diagrams) ? design.diagrams : []
  const workflowIds = new Set()
  if (workflows.length > 0) {
    workflows.forEach((workflow, index) => {
      const at = `design.workflows[${index}]`
      if (!isObject(workflow)) return
      if (text(workflow.id)) {
        if (workflowIds.has(workflow.id)) fail(`${where}: design.workflows: duplicate workflow id ${workflow.id}`)
        workflowIds.add(workflow.id)
      }
      if (implementation) {
        for (const field of ['name', 'entrypoint']) if (!text(workflow[field])) fail(`${where}: ${at}.${field} is required`)
        for (const field of ['steps', 'invariants', 'failureModes']) {
          if (!listOfText(workflow[field])) fail(`${where}: ${at}.${field} must be a non-empty array of non-empty strings`)
        }
      }
    })
  } else if (implementation) {
    fail(`${where}: implementation plans require design.workflows`)
  }

  const diagramIds = new Set()
  const coveredWorkflows = new Set()
  const diagramKinds = []
  diagrams.forEach((diagram, index) => {
    const at = `design.diagrams[${index}]`
    if (!isObject(diagram)) return
    if (text(diagram.id)) {
      if (diagramIds.has(diagram.id)) fail(`${where}: design.diagrams: duplicate diagram id ${diagram.id}`)
      diagramIds.add(diagram.id)
    }
    if (text(diagram.kind)) diagramKinds.push(diagram.kind)
    if (implementation || diagram.workflowIds !== undefined) {
      if (!Array.isArray(diagram.workflowIds) || diagram.workflowIds.length === 0) {
        fail(`${where}: ${at}.workflowIds must be a non-empty array of workflow ids`)
      } else {
        for (const workflowId of diagram.workflowIds) {
          if (!workflowIds.has(workflowId)) fail(`${where}: ${at}.workflowIds: unknown workflow ${workflowId}`)
          else coveredWorkflows.add(workflowId)
        }
      }
    }
    if (text(diagram.id) && planText !== null && !planReferences(planText, diagram.id)) {
      fail(`${where}: plan does not reference diagram ${diagram.id}`)
    }
    if (diagram.path !== undefined) {
      if (!text(diagram.path)) fail(`${where}: ${at}.path must be a non-empty repository-relative path`)
      else {
        checkManifestPath(where, `${at}.path`, diagram.path)
        if (planText !== null && !planReferences(planText, diagram.path)) fail(`${where}: plan does not reference diagram path ${diagram.path}`)
      }
    }
    const mermaid = hasMermaidBlock(planText, diagram)
    if (!mermaid.ok) fail(`${where}: ${at} (${diagram.id || 'diagram'}): ${mermaid.reason}`)
  })

  if (implementation) {
    for (const workflow of workflows) {
      if (!isObject(workflow) || !Array.isArray(workflow.diagramIds)) continue
      for (const diagramId of workflow.diagramIds) {
        if (!diagramIds.has(diagramId)) fail(`${where}: design.workflows: workflow ${workflow.id} references unknown diagram ${diagramId}`)
      }
      if (!coveredWorkflows.has(workflow.id)) fail(`${where}: design.workflows: workflow ${workflow.id} is not referenced by any design.diagrams[].workflowIds`)
    }
    const missingKinds = REQUIRED_DIAGRAM_KINDS.filter((kind) => !diagramKinds.includes(kind))
    if (!diagramKinds.some((kind) => kind === 'state' || kind === 'flowchart')) missingKinds.push('state|flowchart')
    if (missingKinds.length > 0) fail(`${where}: design.diagrams: missing required diagram kind(s): ${missingKinds.join(', ')}`)
  }

  // fileStructure / moduleMap: checked for implementation and, when declared, for options.
  const fileStructure = Array.isArray(design.fileStructure) ? design.fileStructure : []
  const structurePaths = new Map()
  let baseCommit = null
  if (design.baseCommit !== undefined) {
    baseCommit = resolvePlanBaseCommit(design.baseCommit)
    if (!baseCommit) fail(`${where}: design.baseCommit ${JSON.stringify(design.baseCommit)} does not resolve to a commit in this repository`)
  }
  if (fileStructure.length > 0) {
    fileStructure.forEach((entry, index) => {
      const at = `design.fileStructure[${index}]`
      if (!isObject(entry)) return
      const pathValue = entry.path
      if (!text(pathValue)) { fail(`${where}: ${at}.path is required`); return }
      if (structurePaths.has(pathValue)) fail(`${where}: design.fileStructure: duplicate path ${pathValue}`)
      structurePaths.set(pathValue, entry.action)
      if (!isRepoRelative(pathValue)) {
        fail(`${where}: ${at}.path must be a repository-relative path: ${JSON.stringify(pathValue)}`)
        return
      }
      if (implementation && !insideApprovedRoot(manifest, pathValue)) {
        fail(`${where}: ${at}.path ${pathValue} is not inside any applicationStructure.approvedRoots entry`)
      }
      const absolute = resolveRepoPath(pathValue)
      const exists = absolute !== null && fs.existsSync(absolute)
      if (baseCommit) {
        // Truthful base-relative actions: create means absent at the declared pre-implementation base.
        const atBase = pathExistsAtCommit(baseCommit, pathValue)
        if (entry.action === 'create' && atBase) fail(`${where}: ${at}.path ${pathValue} is declared create but already exists at base ${baseCommit}`)
        if ((entry.action === 'modify' || entry.action === 'delete') && !atBase) fail(`${where}: ${at}.path ${pathValue} is declared ${entry.action} but does not exist at base ${baseCommit}`)
        if (entry.action === 'modify' && !exists) fail(`${where}: ${at}.path ${pathValue} is declared modify but does not exist on disk`)
      } else {
        if (entry.action === 'create' && exists) fail(`${where}: ${at}.path ${pathValue} is declared create but already exists on disk (declare modify, or list only build-time files)`)
        if ((entry.action === 'modify' || entry.action === 'delete') && !exists) fail(`${where}: ${at}.path ${pathValue} is declared ${entry.action} but does not exist on disk`)
      }
      if (planText !== null && !planReferences(planText, pathValue)) fail(`${where}: plan does not reference file structure path ${pathValue}`)
      if (Array.isArray(entry.requirements)) {
        for (const requirement of entry.requirements) {
          if (typeof requirement === 'string' && requirement.startsWith('REQ-') && planText !== null && !planText.includes(requirement)) {
            fail(`${where}: ${at}.requirements: ${requirement} does not appear in the plan`)
          }
        }
      }
    })
  } else if (implementation) {
    fail(`${where}: implementation plans require design.fileStructure`)
  }

  const moduleMap = Array.isArray(design.moduleMap) ? design.moduleMap : []
  if (moduleMap.length > 0) {
    moduleMap.forEach((entry, index) => {
      const at = `design.moduleMap[${index}]`
      if (!isObject(entry)) return
      if (!text(entry.module)) { fail(`${where}: ${at}.module is required`); return }
      if (!resolvesAsModule(entry.module, structurePaths)) {
        fail(`${where}: ${at}.module ${entry.module} does not exist and is not a create/modify entry in design.fileStructure`)
      }
      if (planText !== null && !planReferences(planText, entry.module)) fail(`${where}: plan does not reference module map entry ${entry.module}`)
      if (Array.isArray(entry.dependsOn)) {
        for (const dependency of entry.dependsOn) {
          if (!resolvesAsModule(dependency, structurePaths)) {
            fail(`${where}: ${at}.dependsOn: ${dependency} does not exist and is not a create/modify entry in design.fileStructure`)
          }
        }
      }
      if (Array.isArray(entry.requirements)) {
        for (const requirement of entry.requirements) {
          if (typeof requirement === 'string' && requirement.startsWith('REQ-') && planText !== null && !planText.includes(requirement)) {
            fail(`${where}: ${at}.requirements: ${requirement} does not appear in the plan`)
          }
        }
      }
    })
  } else if (implementation) {
    fail(`${where}: implementation plans require design.moduleMap`)
  }

  // Mirrors: equality with the T-800 blocks when both sides are declared.
  if (design.parameterSource !== undefined) {
    const structure = manifest.applicationStructure
    if (isObject(structure) && text(structure.parameterSource) && design.parameterSource !== structure.parameterSource) {
      fail(`${where}: design.parameterSource must equal applicationStructure.parameterSource (${structure.parameterSource})`)
    }
    if (isRepoRelative(design.parameterSource)) {
      const resolved = resolveRepoPath(design.parameterSource)
      if (resolved !== null && !fs.existsSync(resolved)) fail(`${where}: design.parameterSource does not exist: ${design.parameterSource}`)
    }
  } else if (implementation) {
    fail(`${where}: implementation plans require design.parameterSource`)
  }
  if (design.credentialRefs !== undefined) {
    const secrets = manifest.secretsAndCredentials
    if (isObject(secrets) && Array.isArray(secrets.credentialRefs)) {
      const left = Array.isArray(design.credentialRefs) ? [...design.credentialRefs].sort() : []
      const right = [...secrets.credentialRefs].sort()
      if (JSON.stringify(left) !== JSON.stringify(right)) {
        fail(`${where}: design.credentialRefs must equal secretsAndCredentials.credentialRefs (${right.join(', ')})`)
      }
    }
  } else if (implementation) {
    fail(`${where}: implementation plans require design.credentialRefs`)
  }
}

function resolvesAsModule(value, structurePaths) {
  if (!text(value) || !isRepoRelative(value)) return false
  const absolute = resolveRepoPath(value)
  if (absolute !== null && fs.existsSync(absolute)) return true
  return structurePaths.has(value) && (structurePaths.get(value) === 'create' || structurePaths.get(value) === 'modify')
}

// ---------------------------------------------------------------------------
// Pinned apiDocs
// ---------------------------------------------------------------------------
const OPENAPI_PATH_RE = /\.(?:json|ya?ml)$/i

function isOpenApiFile(relative) {
  if (!text(relative) || !OPENAPI_PATH_RE.test(relative)) return false
  const absolute = resolveRepoPath(relative)
  if (absolute === null || !fs.existsSync(absolute)) return false
  if (/\.json$/i.test(relative)) {
    try { return typeof JSON.parse(fs.readFileSync(absolute, 'utf8')).openapi === 'string' } catch { return false }
  }
  try { return /^openapi:\s*["']?3/m.test(fs.readFileSync(absolute, 'utf8')) } catch { return false }
}

function validateApiDocs(where, manifest, planText, implementation, researchResult) {
  const docs = Array.isArray(manifest.apiDocs) ? manifest.apiDocs : []
  const planId = manifest.planId
  const entryIds = (researchResult && researchResult.entryIds) || new Set()
  const scanned = (researchResult && researchResult.scanned) || new Set()
  if (!implementation) {
    // Options / instruction: legacy loose entries stay valid; pinned shapes are also accepted.
    if (docs.length === 0) fail(`${where}: apiDocs must list at least one API documentation reference`)
    docs.forEach((doc, index) => {
      const at = `apiDocs[${index}]`
      if (!isObject(doc)) return
      if (!text(doc.title)) fail(`${where}: ${at}.title is required`)
      const hasUrl = text(doc.url)
      const hasPath = text(doc.path)
      if (!hasUrl && !hasPath) { fail(`${where}: ${at} needs an https url and/or a repository-relative path`); return }
      if (hasUrl && !isHttps(doc.url)) fail(`${where}: ${at}.url must be an https URL`)
      if (hasPath && checkManifestPath(where, `${at}.path`, doc.path) !== null) scanFileIfPresent(doc.path, doc.path, scanned)
      if (doc.localPath !== undefined && checkManifestPath(where, `${at}.localPath`, doc.localPath) !== null) scanFileIfPresent(doc.localPath, doc.localPath, scanned)
      if (doc.kind === 'external') validateExternalDoc(where, at, doc, planText, manifest, entryIds, scanned, { requirePlanReference: false, requireVerifiedPin: true })
    })
    return
  }

  const contracts = docs.filter((doc) => isObject(doc) && doc.kind === 'contract')
  if (contracts.length === 0) {
    fail(`${where}: apiDocs must include at least one kind:"contract" machine-readable interface`)
  }
  docs.forEach((doc, index) => {
    const at = `apiDocs[${index}]`
    if (!isObject(doc)) return
    if (doc.kind === 'contract') {
      if (!text(doc.path)) { fail(`${where}: ${at}.path is required for a contract entry`); return }
      const absolute = checkManifestPath(where, `${at}.path`, doc.path)
      if (absolute !== null) {
        if (statIfExists(absolute)?.isDirectory()) {
          fail(`${where}: ${at}.path ${doc.path} is a directory; contract entries must point at a file`)
        } else if (/\.json$/i.test(doc.path)) {
          const parsed = readJsonRepoFile(doc.path)
          if (!parsed.ok) fail(`${where}: ${at}.path ${doc.path} is not valid JSON (${parsed.reason})`)
        }
        scanFileIfPresent(doc.path, doc.path, scanned)
      }
      if (doc.localPath !== undefined && checkManifestPath(where, `${at}.localPath`, doc.localPath) !== null) scanFileIfPresent(doc.localPath, doc.localPath, scanned)
      if (Array.isArray(doc.capabilityIds)) {
        for (const id of doc.capabilityIds) {
          if (!entryIds.has(id)) fail(`${where}: ${at}.capabilityIds: unknown provenance entry ${id}`)
        }
      }
      if (planText !== null && !planReferences(planText, doc.path) && !planReferences(planText, doc.title)) {
        fail(`${where}: implementation plan does not reference contract ${doc.path}`)
      }
    } else if (doc.kind === 'external') {
      validateExternalDoc(where, at, doc, planText, manifest, entryIds, scanned, { requirePlanReference: true, requireVerifiedPin: true })
    } else {
      fail(`${where}: ${at} must be a pinned apiDocs entry with kind "external" or "contract" for an implementation plan`)
    }
  })
}

function validateExternalDoc(where, at, doc, planText, manifest, entryIds, scanned, options) {
  const { requirePlanReference, requireVerifiedPin } = options
  const pinnedRoots = researchRootsFor(manifest).roots.map((root) => `${root}/pinned/`)
  if (Array.isArray(doc.capabilityIds)) {
    for (const id of doc.capabilityIds) {
      if (!entryIds.has(id)) fail(`${where}: ${at}.capabilityIds: unknown provenance entry ${id}`)
    }
  }
  if (text(doc.localPath)) {
    if (!pinnedRoots.some((prefix) => doc.localPath.startsWith(prefix))) {
      fail(`${where}: ${at}.localPath must be a pinned local copy under ${pinnedRoots[0]}: ${doc.localPath}`)
    }
    if (checkManifestPath(where, `${at}.localPath`, doc.localPath) !== null) scanFileIfPresent(doc.localPath, doc.localPath, scanned)
  }
  if (text(doc.path)) {
    if (checkManifestPath(where, `${at}.path`, doc.path) !== null) scanFileIfPresent(doc.path, doc.path, scanned)
  }
  if (doc.commit !== undefined && !/^[0-9a-fA-F]{7,40}$/.test(doc.commit)) {
    fail(`${where}: ${at}.commit must be 7-40 hex characters`)
  }
  if (doc.retrievedAt !== undefined && !DATE_RE.test(doc.retrievedAt)) {
    fail(`${where}: ${at}.retrievedAt must be a YYYY-MM-DD date`)
  }
  if (doc.status === 'VERIFIED' && requireVerifiedPin) {
    if (!text(doc.retrievedAt)) fail(`${where}: ${at} is marked VERIFIED but has no retrievedAt read date`)
    if (!text(doc.versionPin) && !text(doc.version)) fail(`${where}: ${at} is marked VERIFIED but has no version/versionPin pin`)
    // A VERIFIED doc needs a local pin the reader can open: a `localPath` snapshot or a
    // repo-local `path` (existing). A url alone is not a pin.
    const localPin = text(doc.path) || text(doc.localPath)
    if (!localPin) {
      fail(`${where}: ${at} is a VERIFIED external doc with a url and needs a pinned localPath (snapshot) under ${pinnedRoots[0]} or a repo-local path`)
    }
  }
  if (requirePlanReference && planText !== null) {
    const referenced = planReferences(planText, doc.path) || planReferences(planText, doc.localPath) || planReferences(planText, doc.title) || planReferences(planText, doc.url)
    if (!referenced) fail(`${where}: implementation plan does not reference apiDocs entry ${at} (title, url, path or localPath)`)
  }
}

// ---------------------------------------------------------------------------
// External-dependency register (canonical owner of external-contract facts)
// ---------------------------------------------------------------------------
const EXTERNAL_REGISTER_ID_RE = /^EXT-[A-Z0-9-]+$/
const EXTERNAL_SERVICE_VOCABULARY = [
  'Cloudflare Workers', 'Cloudflare Worker', 'Cloudflare D1', 'Cloudflare API',
  'Twilio Verify', 'Twilio SendGrid', 'Twilio', 'SendGrid',
  'FlowGate', 'DeepSeek Harness', 'DSH', 'D1', 'Wrangler'
]

function normalizeExtRef(value) {
  return String(value).trim().replace(/^[`'"(<]+/, '').replace(/[`'").,;:>\]]+$/, '')
}

function normalizeExtUrl(value) {
  return normalizeExtRef(value).replace(/\/+$/, '')
}

function escapeExtRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sameExternalSet(a, b) {
  const left = new Set(Array.isArray(a) ? a : [])
  const right = new Set(Array.isArray(b) ? b : [])
  return left.size === right.size && [...left].every((item) => right.has(item))
}

function isExternalBasis(entry, sources) {
  if (!isObject(entry) || !text(entry.sourceRef)) return false
  const source = sources.get(entry.sourceRef)
  if (!isObject(source)) return false
  if (text(source.url) && /^https:\/\//.test(source.url)) return true
  if (text(source.path) && source.path.replace(/\\/g, '/').includes('/pinned/')) return true
  return ['official-doc', 'official-api', 'runtime-inspection'].includes(source.type)
}

function externalRegisterRowMatchesToken(row, token, kind) {
  const values = [row.sourceRef, row.apiDocRef, row.localPath, row.title, ...(Array.isArray(row.aliases) ? row.aliases : [])]
    .filter(text)
    .map(normalizeExtRef)
  if (kind === 'url') {
    const target = normalizeExtUrl(token)
    return values.some((value) => {
      const base = normalizeExtUrl(value)
      return /^https:\/\//.test(base) && (target === base || target.startsWith(base + '/'))
    })
  }
  if (kind === 'service') {
    const lowered = normalizeExtRef(token).toLowerCase()
    return values.some((value) => value.toLowerCase() === lowered)
  }
  const target = normalizeExtRef(token)
  return values.some((value) => value === target)
}

function collectExternalResearchMarkdown(researchRoot) {
  const out = []
  const walk = (relative) => {
    const absolute = resolveRepoPath(relative)
    if (absolute === null || !fs.existsSync(absolute)) return
    if (fs.statSync(absolute).isDirectory()) {
      const children = fs.readdirSync(absolute, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
      for (const child of children) {
        const childRelative = `${relative}/${child.name}`
        if (child.isDirectory()) {
          if (child.name === 'pinned') continue
          walk(childRelative)
        } else if (child.isFile() && /\.md$/i.test(child.name)) {
          out.push(childRelative)
        }
      }
    } else if (/\.md$/i.test(relative)) {
      out.push(relative)
    }
  }
  walk(researchRoot)
  return out
}

function isNegatedExternalMention(textValue, index) {
  const before = textValue.slice(Math.max(0, index - 90), index)
  return /(?:^|[^a-z0-9])(?:no|not|never|without|excluded|rejected|does not|do not|isn't|aren't|cannot|can't|must not|out of scope)(?:[^a-z0-9]|$)/i.test(before)
}

function collectExternalTokens(files, manifest) {
  const refs = new Map()
  const add = (token, kind, file) => {
    const key = `${kind}:${token}`
    if (!refs.has(key)) refs.set(key, { token, kind, files: new Set() })
    refs.get(key).files.add(file)
  }
  const openRepos = (Array.isArray(manifest.openSourceRepos) ? manifest.openSourceRepos : [])
    .map((repo) => normalizeExtUrl(repo.url))
    .filter(Boolean)
  const serviceTerms = [...EXTERNAL_SERVICE_VOCABULARY].sort((a, b) => b.length - a.length)
  const servicePattern = new RegExp('(?<![A-Za-z0-9_.-])(?:' + serviceTerms.map(escapeExtRegex).join('|') + ')(?![A-Za-z0-9_.-])', 'gi')
  for (const file of files) {
    const value = file.text
    for (const match of value.matchAll(/https?:\/\/[^\s<>"'`)\]]+/g)) {
      let url = normalizeExtRef(match[0])
      url = url.replace(/[),.;]+$/, '')
      if (!url || /example\.(com|org)|localhost|127\.0\.0\.1/.test(url)) continue
      const normalized = normalizeExtUrl(url)
      if (openRepos.some((base) => normalized === base || normalized.startsWith(base + '/'))) continue
      add(url, 'url', file.path)
    }
    for (const match of value.matchAll(/@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*/gi)) {
      if (/^@local\//i.test(match[0])) continue
      add(match[0], 'package', file.path)
    }
    for (const match of value.matchAll(/research\/[A-Za-z0-9._-]+\/pinned\/[A-Za-z0-9._\/-]+/g)) {
      let pinned = normalizeExtRef(match[0]).replace(/[),.;]+$/, '')
      if (/\/pinned\/README\.md$/i.test(pinned)) continue
      add(pinned, 'pinned', file.path)
    }
    for (const match of value.matchAll(servicePattern)) {
      if (isNegatedExternalMention(value, match.index)) continue
      add(match[0], 'service', file.path)
    }
  }
  return [...refs.values()]
}

function validateExternalDependencies(where, manifest, planText, researchResult) {
  const research = manifest.research
  if (!isObject(research) || !text(research.index)) return
  const researchRoot = String(research.index).replace(/\\/g, '/').replace(/\/[^/]+$/, '')
  const artifact = (Array.isArray(research.artifacts) ? research.artifacts : [])
    .find((item) => isObject(item) && item.kind === 'external-dependencies')
  if (!artifact) {
    fail(`${where}: research.artifacts must include the external-dependencies register (kind external-dependencies)`)
    return
  }
  const absolute = checkManifestPath(where, 'research.artifacts external-dependencies', artifact.path)
  if (absolute === null) return
  let register
  try { register = JSON.parse(fs.readFileSync(absolute, 'utf8')) } catch (error) {
    fail(`${where}: external-dependencies register ${artifact.path} is not valid JSON (${error.message})`)
    return
  }
  if (!isObject(register)) { fail(`${where}: external-dependencies register must be a JSON object`); return }
  if (register.schemaVersion !== '1.0') fail(`${where}: external-dependencies.register.schemaVersion must be "1.0"`)
  if (register.planId !== manifest.planId) fail(`${where}: external-dependencies.register.planId must equal ${manifest.planId}`)
  if (!text(register.generatedAt) || !DATE_RE.test(register.generatedAt)) fail(`${where}: external-dependencies.register.generatedAt must be YYYY-MM-DD`)
  const rows = Array.isArray(register.dependencies) ? register.dependencies : null
  if (rows === null || rows.length === 0) { fail(`${where}: external-dependencies.register.dependencies must be a non-empty array`); return }

  const rowById = new Map()
  rows.forEach((row, index) => {
    const at = `external-dependencies.dependencies[${index}]`
    if (!isObject(row)) { fail(`${where}: ${at} must be an object`); return }
    if (!text(row.registerId) || !EXTERNAL_REGISTER_ID_RE.test(row.registerId)) { fail(`${where}: ${at}.registerId must match EXT-...`); return }
    if (rowById.has(row.registerId)) { fail(`${where}: duplicate external-dependency register id ${row.registerId}`); return }
    if (!text(row.sourceRef)) fail(`${where}: ${at}.sourceRef is required`)
    if (!text(row.versionPin)) fail(`${where}: ${at}.versionPin is required`)
    if (!text(row.retrievedAt) || !DATE_RE.test(row.retrievedAt)) fail(`${where}: ${at}.retrievedAt must be YYYY-MM-DD`)
    if (!Array.isArray(row.capabilityIds) || row.capabilityIds.length === 0) fail(`${where}: ${at}.capabilityIds must be a non-empty array`)
    else row.capabilityIds.forEach((id) => {
      if (!researchResult || !researchResult.entryIds.has(id)) fail(`${where}: ${at}.capabilityIds: unknown provenance entry ${id}`)
    })
    if (!['VERIFIED', 'UNVERIFIED'].includes(row.status)) fail(`${where}: ${at}.status must be VERIFIED or UNVERIFIED`)
    if (row.aliases !== undefined && (!Array.isArray(row.aliases) || row.aliases.some((alias) => !text(alias)))) {
      fail(`${where}: ${at}.aliases must be an array of non-empty strings`)
    }
    rowById.set(row.registerId, row)
  })

  const externalDocs = (Array.isArray(manifest.apiDocs) ? manifest.apiDocs : [])
    .map((doc, index) => ({ doc, index }))
    .filter(({ doc }) => isObject(doc) && doc.kind === 'external')
  const rowForDoc = new Map()
  for (const row of rowById.values()) {
    const rowKeys = [row.sourceRef, row.apiDocRef, row.localPath].filter(text).map(normalizeExtRef)
    const matches = externalDocs.filter(({ doc }) => {
      const docKeys = [doc.path, doc.localPath, doc.url, doc.title].filter(text).map(normalizeExtRef)
      return rowKeys.some((key) => docKeys.includes(key))
    })
    if (matches.length === 0) {
      fail(`${where}: external-dependencies ${row.registerId} sourceRef "${row.sourceRef}" has no matching external apiDocs[] entry`)
      continue
    }
    if (matches.length > 1) {
      fail(`${where}: external-dependencies ${row.registerId} matches ${matches.length} external apiDocs[] entries; exactly one is required`)
      continue
    }
    const { doc, index } = matches[0]
    if (rowForDoc.has(index)) {
      fail(`${where}: external apiDocs[${index}] matches multiple external-dependency register rows (${rowForDoc.get(index).registerId}, ${row.registerId})`)
      continue
    }
    rowForDoc.set(index, row)
    if (doc.status !== row.status) fail(`${where}: external apiDocs[${index}].status (${doc.status}) must equal register ${row.registerId}.status (${row.status})`)
    if ((doc.retrievedAt || '') !== row.retrievedAt) fail(`${where}: external apiDocs[${index}].retrievedAt must equal register ${row.registerId}.retrievedAt (${row.retrievedAt})`)
    if (!sameExternalSet(doc.capabilityIds, row.capabilityIds)) fail(`${where}: external apiDocs[${index}].capabilityIds must equal register ${row.registerId}.capabilityIds`)
    const docPin = text(doc.versionPin) ? doc.versionPin : (text(doc.version) ? doc.version : '')
    if (docPin !== row.versionPin) fail(`${where}: external apiDocs[${index}] versionPin/version must equal register ${row.registerId}.versionPin`)
  }
  externalDocs.forEach(({ doc, index }) => {
    if (!rowForDoc.has(index)) fail(`${where}: external apiDocs[${index}] (${doc.title || doc.path || doc.url}) has no external-dependencies register row`)
  })

  const provenanceAbs = checkManifestPath(where, 'research.provenance', research.provenance)
  let provenance = null
  if (provenanceAbs !== null && fs.existsSync(provenanceAbs)) {
    try { provenance = JSON.parse(fs.readFileSync(provenanceAbs, 'utf8')) } catch (error) { fail(`${where}: research.provenance is not valid JSON (${error.message})`) }
  }
  if (isObject(provenance)) {
    const entries = new Map((Array.isArray(provenance.entries) ? provenance.entries : []).filter((entry) => isObject(entry) && text(entry.id)).map((entry) => [entry.id, entry]))
    const sources = new Map((Array.isArray(provenance.sources) ? provenance.sources : []).filter((source) => isObject(source) && text(source.id)).map((source) => [source.id, source]))
    for (const [id, entry] of entries) {
      if (entry.registerIds !== undefined) {
        if (!Array.isArray(entry.registerIds) || entry.registerIds.length === 0) { fail(`${where}: provenance entry ${id}.registerIds must be a non-empty array`); continue }
        for (const registerId of entry.registerIds) {
          const row = rowById.get(registerId)
          if (!row) fail(`${where}: provenance entry ${id}.registerIds: unknown register id ${registerId}`)
          else if (!row.capabilityIds.includes(id)) fail(`${where}: provenance entry ${id}.registerIds references ${registerId}, but that register's capabilityIds omits ${id}`)
        }
      }
      if (id.startsWith('CAP-') && isExternalBasis(entry, sources) && !(Array.isArray(entry.registerIds) && entry.registerIds.length > 0)) {
        fail(`${where}: capability ${id} is externally sourced and needs non-empty registerIds`)
      }
    }
    for (const row of rowById.values()) {
      for (const capabilityId of row.capabilityIds) {
        const entry = entries.get(capabilityId)
        if (!entry) { fail(`${where}: register ${row.registerId}.capabilityIds: unknown provenance entry ${capabilityId}`); continue }
        if (!Array.isArray(entry.registerIds) || !entry.registerIds.includes(row.registerId)) {
          fail(`${where}: register ${row.registerId}.capabilityIds includes ${capabilityId}, but provenance entry ${capabilityId}.registerIds does not reference ${row.registerId}`)
        }
      }
    }
  }

  const files = []
  if (planText !== null && text(manifest.planFile)) files.push({ path: manifest.planFile, text: planText })
  for (const file of collectExternalResearchMarkdown(researchRoot)) {
    const fileAbs = resolveRepoPath(file)
    if (fileAbs !== null && fs.existsSync(fileAbs)) files.push({ path: file, text: fs.readFileSync(fileAbs, 'utf8') })
  }
  const unresolved = []
  for (const ref of collectExternalTokens(files, manifest)) {
    const matched = rows.some((row) => externalRegisterRowMatchesToken(row, ref.token, ref.kind))
    if (!matched) unresolved.push(`${ref.kind} "${ref.token}" in ${[...ref.files].join(', ')}`)
  }
  if (unresolved.length > 0) {
    fail(`${where}: unresolved external reference(s) not in the external-dependencies register: ${unresolved.join('; ')}`)
  }
}

// ---------------------------------------------------------------------------
// behaviourSpecs
// ---------------------------------------------------------------------------
function validateBehaviourSpecs(where, manifest, planText) {
  const specs = manifest.behaviourSpecs
  if (!Array.isArray(specs) || specs.length === 0) {
    fail(`${where}: implementation plans require a non-empty behaviourSpecs array`)
    return
  }
  const commands = allowedCommands(manifest)
  const planReqs = new Set(planText !== null ? (planText.match(REQ_TOKEN_RE) || []) : [])
  if (planText !== null && planReqs.size === 0) {
    fail(`${where}: plan contains no REQ-nnn requirement token; behaviour specifications must trace to requirement ids`)
  }
  const specIds = new Set()
  const coveredReqs = new Set()
  specs.forEach((spec, index) => {
    const at = `behaviourSpecs[${index}]`
    if (!isObject(spec)) return
    if (text(spec.id)) {
      if (specIds.has(spec.id)) fail(`${where}: behaviourSpecs: duplicate behaviour spec id ${spec.id}`)
      specIds.add(spec.id)
    }
    if (!Array.isArray(spec.requirementIds) || spec.requirementIds.length === 0) {
      fail(`${where}: ${at}.requirementIds must be a non-empty array of REQ-nnn ids`)
    } else {
      for (const req of spec.requirementIds) {
        coveredReqs.add(req)
        if (planText !== null && !planText.includes(req)) fail(`${where}: ${at}.requirementIds: ${req} does not appear in the plan`)
      }
    }
    if (!text(spec.command) || !commands.has(spec.command.trim())) {
      fail(`${where}: ${at}.command "${spec.command}" is not in validationMethod.commands or completionValidation.commands`)
    }
    const testRef = declaredOrExisting(manifest, spec.testRef)
    if (!testRef.ok) fail(`${where}: ${at}.testRef ${spec.testRef}: ${testRef.reason}`)
    if (planText !== null && text(spec.id) && !planReferences(planText, spec.id)) {
      fail(`${where}: plan does not reference behaviour spec ${spec.id}`)
    }
  })
  for (const req of planReqs) {
    if (!coveredReqs.has(req)) fail(`${where}: no behaviour spec covers requirement ${req}`)
  }
  // Every spec must be covered by at least one task gate.
  const gates = Array.isArray(manifest.taskGates) ? manifest.taskGates : []
  const gated = new Set()
  for (const gate of gates) {
    if (isObject(gate) && Array.isArray(gate.behaviourSpecIds)) for (const id of gate.behaviourSpecIds) gated.add(id)
  }
  for (const spec of specs) {
    if (isObject(spec) && !gated.has(spec.id)) fail(`${where}: behaviour spec ${spec.id} is not covered by any taskGates[].behaviourSpecIds`)
  }
}

// ---------------------------------------------------------------------------
// journeyMap
// ---------------------------------------------------------------------------
function validateJourneyMap(where, manifest, planText) {
  const journey = manifest.journeyMap
  if (!Array.isArray(journey) || journey.length === 0) {
    fail(`${where}: implementation plans require a non-empty journeyMap array`)
    return
  }
  const stepIds = new Set()
  journey.forEach((step, index) => {
    const at = `journeyMap[${index}]`
    if (!isObject(step)) return
    if (text(step.stepId)) {
      if (stepIds.has(step.stepId)) fail(`${where}: journeyMap: duplicate stepId ${step.stepId}`)
      stepIds.add(step.stepId)
    }
    if (planText !== null && text(step.stepId) && !planReferences(planText, step.stepId)) {
      fail(`${where}: plan does not reference journey step ${step.stepId}`)
    }
    if (!Array.isArray(step.servedBy) || step.servedBy.length === 0) {
      fail(`${where}: ${at}.servedBy must be a non-empty array of {kind, ref, evidence}`)
    } else {
      step.servedBy.forEach((service, serviceIndex) => {
        const serviceAt = `${at}.servedBy[${serviceIndex}]`
        if (!isObject(service)) return
        if (!text(service.ref)) fail(`${where}: ${serviceAt}.ref is required`)
        if (!text(service.evidence)) {
          fail(`${where}: ${serviceAt}.evidence is required`)
        } else {
          const evidence = declaredOrExisting(manifest, service.evidence)
          if (!evidence.ok) fail(`${where}: ${serviceAt}.evidence ${service.evidence}: ${evidence.reason}`)
          if (planText !== null && !planReferences(planText, service.evidence)) fail(`${where}: plan does not reference journey evidence ${service.evidence}`)
        }
        if (service.kind === 'api' && text(service.ref)) {
          const route = service.ref.replace(/^[A-Z]+\s+/, '').trim()
          if (planText !== null && route.length > 0 && !planText.includes(route)) {
            fail(`${where}: ${serviceAt}.ref "${service.ref}" does not resolve: route ${route} does not appear in the plan`)
          }
        }
      })
    }
    if (step.testRef !== undefined) {
      const testRef = declaredOrExisting(manifest, step.testRef)
      if (!testRef.ok) fail(`${where}: ${at}.testRef ${step.testRef}: ${testRef.reason}`)
    }
  })
}

// ---------------------------------------------------------------------------
// skills — repo skills resolve to real SKILL.md files whose frontmatter name
// matches; plugin skills are declared by plugin name + versionPin (the gate
// cannot read the host profile, so the reviewer verifies registration).
// ---------------------------------------------------------------------------
function skillFrontmatterName(skillText) {
  const match = skillText.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match) return null
  const nameLine = match[1].match(/^name:\s*(.+?)\s*$/m)
  if (!nameLine) return null
  return nameLine[1].replace(/^["']|["']$/g, '').trim()
}

function validateSkills(where, manifest, planText, implementation) {
  const skills = manifest.skills
  if (skills === undefined && !implementation) return
  if (!Array.isArray(skills) || skills.length === 0) {
    fail(`${where}: implementation plans require a non-empty skills array`)
    return
  }
  const pairs = new Set()
  const roles = new Set()
  skills.forEach((skill, index) => {
    const at = `skills[${index}]`
    if (!isObject(skill)) return
    if (text(skill.role)) roles.add(skill.role)
    const pair = `${skill.role}::${skill.name}`
    if (pairs.has(pair)) fail(`${where}: skills: duplicate skill ${skill.name} for role ${skill.role}`)
    pairs.add(pair)
    if (!text(skill.versionPin)) fail(`${where}: ${at}.versionPin is required`)
    if (!text(skill.verifiedAt) || !DATE_RE.test(skill.verifiedAt)) fail(`${where}: ${at}.verifiedAt must be a YYYY-MM-DD date`)
    if (skill.source === 'repo') {
      if (!text(skill.path)) {
        fail(`${where}: ${at}.path is required for a repo skill`)
      } else {
        if (!skill.path.endsWith('/SKILL.md')) fail(`${where}: ${at}.path must end with /SKILL.md`)
        const absolute = checkManifestPath(where, `${at}.path`, skill.path)
        if (absolute !== null) {
          let content = null
          try { content = fs.readFileSync(absolute, 'utf8') } catch { fail(`${where}: cannot read skill file ${skill.path}`) }
          if (content !== null) {
            const declaredName = skillFrontmatterName(content)
            if (declaredName === null) fail(`${where}: ${at}.path ${skill.path} has no SKILL.md frontmatter name`)
            else if (declaredName !== skill.name) fail(`${where}: ${at}.name "${skill.name}" does not match frontmatter name "${declaredName}" in ${skill.path}`)
          }
        }
      }
    } else if (skill.source === 'plugin') {
      if (!text(skill.plugin)) fail(`${where}: ${at}.plugin is required for a plugin skill`)
    }
    if (planText !== null) {
      if (text(skill.name) && !planReferences(planText, skill.name)) fail(`${where}: plan does not reference skill ${skill.name}`)
      if (text(skill.path) && !planReferences(planText, skill.path)) fail(`${where}: plan does not reference skill path ${skill.path}`)
    }
  })
  if (implementation) {
    for (const role of REQUIRED_SKILL_ROLES) {
      if (!roles.has(role)) fail(`${where}: skills: no skill declared for required role ${role}`)
    }
  }
}

// ---------------------------------------------------------------------------
// taskGates + relatedBoard
// ---------------------------------------------------------------------------
function validateTaskGates(where, manifest, planText, implementation) {
  const gates = manifest.taskGates
  const board = manifest.relatedBoard
  if (gates === undefined && !implementation) return
  if (!Array.isArray(gates) || gates.length === 0) {
    fail(`${where}: implementation plans require a non-empty taskGates array`)
    return
  }
  if (!isObject(board)) {
    fail(`${where}: taskGates require relatedBoard{goalId, taskIds} so every boardTaskId can be checked against the board`)
  } else {
    if (!text(board.goalId) || !GOAL_ID_RE.test(board.goalId)) fail(`${where}: relatedBoard.goalId must be a non-empty G-n goal id`)
    if (!Array.isArray(board.taskIds) || board.taskIds.length === 0) {
      fail(`${where}: relatedBoard.taskIds must be a non-empty array of T-n board task ids`)
    } else {
      board.taskIds.forEach((id, index) => {
        if (!text(id) || !TASK_ID_RE.test(id)) fail(`${where}: relatedBoard.taskIds[${index}] must match T-n (got ${JSON.stringify(id)})`)
      })
    }
  }
  const boardTaskIds = new Set(isObject(board) && Array.isArray(board.taskIds) ? board.taskIds : [])
  const specIds = new Set((Array.isArray(manifest.behaviourSpecs) ? manifest.behaviourSpecs : []).filter((spec) => isObject(spec) && text(spec.id)).map((spec) => spec.id))
  const cardIds = new Set()
  const gateIds = new Set()
  const gateBoardTaskIds = new Set()
  gates.forEach((gate, index) => {
    const at = `taskGates[${index}]`
    if (!isObject(gate)) return
    if (text(gate.cardId)) {
      if (cardIds.has(gate.cardId)) fail(`${where}: taskGates: duplicate cardId ${gate.cardId}`)
      cardIds.add(gate.cardId)
    }
    if (text(gate.gateId)) {
      if (gateIds.has(gate.gateId)) fail(`${where}: taskGates: duplicate gateId ${gate.gateId}`)
      gateIds.add(gate.gateId)
    }
    if (!text(gate.boardTaskId) || !TASK_ID_RE.test(gate.boardTaskId)) {
      fail(`${where}: ${at}.boardTaskId must be a T-n board task id (got ${JSON.stringify(gate.boardTaskId)})`)
    } else {
      if (gateBoardTaskIds.has(gate.boardTaskId)) fail(`${where}: taskGates: duplicate boardTaskId ${gate.boardTaskId}`)
      gateBoardTaskIds.add(gate.boardTaskId)
    }
    if (gate.goalId !== undefined && isObject(board) && text(board.goalId) && gate.goalId !== board.goalId) {
      fail(`${where}: ${at}.goalId must equal relatedBoard.goalId (${board.goalId})`)
    }
    if (!Array.isArray(gate.behaviourSpecIds) || gate.behaviourSpecIds.length === 0) {
      fail(`${where}: ${at}.behaviourSpecIds must be a non-empty array of behaviour spec ids`)
    } else {
      for (const id of gate.behaviourSpecIds) {
        if (!specIds.has(id)) fail(`${where}: ${at}.behaviourSpecIds: unknown behaviour spec ${id}`)
      }
    }
    if (planText !== null) {
      if (text(gate.cardId) && !planReferences(planText, gate.cardId)) fail(`${where}: implementation plan does not reference task card ${gate.cardId}`)
      if (text(gate.gateId) && !planReferences(planText, gate.gateId)) fail(`${where}: implementation plan does not reference task gate ${gate.gateId}`)
    }
  })
  if (isObject(board) && Array.isArray(board.taskIds)) {
    const missingOnBoard = [...gateBoardTaskIds].filter((id) => !boardTaskIds.has(id))
    const unusedBoard = [...boardTaskIds].filter((id) => !gateBoardTaskIds.has(id))
    if (missingOnBoard.length > 0 || unusedBoard.length > 0) {
      fail(`${where}: taskGates[].boardTaskId must agree with relatedBoard.taskIds (missing on board: ${missingOnBoard.join(', ') || 'none'}; unused board task: ${unusedBoard.join(', ') || 'none'})`)
    }
  }
}

// ---------------------------------------------------------------------------
// citationAppendix: parse the plan's 5-column table and reconcile counts
// (Id | Claim | Command run | Real output or exit code | Status)
// ---------------------------------------------------------------------------
function parseCitationAppendix(planText, heading) {
  if (typeof planText !== 'string') return { ok: false, reason: 'plan text is unavailable' }
  const lines = planText.split(/\r?\n/)
  const start = lines.findIndex((line) => /^#{1,4}\s+/.test(line) && line.toLowerCase().includes(String(heading).toLowerCase()))
  if (start === -1) return { ok: false, reason: `heading "${heading}" not found in the plan` }
  const level = (lines[start].match(/^#+/) || ['#'])[0].length
  let end = lines.length
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^#{1,4}\s+/.test(lines[i]) && (lines[i].match(/^#+/) || ['#'])[0].length <= level) { end = i; break }
  }
  const section = lines.slice(start + 1, end)
  const tableLines = section.filter((line) => line.trim().startsWith('|'))
  if (tableLines.length < 3) return { ok: false, reason: 'no citation table under the heading' }
  const cellsOf = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim().replace(/^`|`$/g, '').trim())
  const header = cellsOf(tableLines[0])
  if (header.length !== 5) return { ok: false, reason: `citation table header must have 5 columns (Id | Claim | Command run | Real output or exit code | Status), got ${header.length}` }
  const wanted = ['claim', 'command', 'output', 'status']
  for (const word of wanted) {
    if (!header.some((cell) => cell.toLowerCase().includes(word))) return { ok: false, reason: `citation table header is missing "${word}"` }
  }
  const separator = cellsOf(tableLines[1])
  if (separator.length !== 5 || !separator.every((cell) => /^:?-{3,}:?$/.test(cell))) return { ok: false, reason: 'citation table is missing its separator row (| --- | --- | --- | --- | --- |)' }
  const rows = tableLines.slice(2).map((line, index) => ({ index: index + 1, cells: cellsOf(line) }))
  const placeholder = /^(?:tbd|todo|n\/?a|\.\.\.|-+|—|)$/i
  const counts = { total: 0, verified: 0, unverified: 0, planned: 0 }
  const ids = new Set()
  for (const row of rows) {
    if (row.cells.length !== 5) return { ok: false, reason: `citation row ${row.index} must have 5 cells (Id, Claim, Command run, Real output or exit code, Status), got ${row.cells.length}` }
    const [id, claim, command, output, status] = row.cells
    if (!id || ids.has(id)) return { ok: false, reason: `citation row ${row.index} has an empty or duplicate id` }
    ids.add(id)
    const isVerified = /^VERIFIED\b/i.test(status)
    const isUnverified = /^UNVERIFIED\b/i.test(status)
    if (!isVerified && !isUnverified) return { ok: false, reason: `citation row ${row.index} (${id}) status must start with VERIFIED or UNVERIFIED, got "${status}"` }
    if (!claim) return { ok: false, reason: `citation row ${row.index} (${id}) has an empty claim` }
    if (!command || placeholder.test(command)) return { ok: false, reason: `citation row ${row.index} (${id}) has an empty or placeholder command` }
    if (!output) return { ok: false, reason: `citation row ${row.index} (${id}) has an empty output cell` }
    if (isVerified && placeholder.test(output)) return { ok: false, reason: `citation row ${row.index} (${id}) has placeholder output "${output}" for a VERIFIED row` }
    counts.total += 1
    if (isVerified) counts.verified += 1
    else {
      counts.unverified += 1
      if (/\(planned\)/i.test(status)) counts.planned += 1
    }
  }
  return { ok: true, counts }
}

function validateCitationAppendix(where, manifest, planText) {
  const appendix = manifest.citationAppendix
  if (!isObject(appendix)) { fail(`${where}: citationAppendix is required`); return }
  if (!text(appendix.heading)) { fail(`${where}: citationAppendix.heading is required`); return }
  const parsed = parseCitationAppendix(planText, appendix.heading)
  if (!parsed.ok) {
    fail(`${where}: citationAppendix: ${parsed.reason}`)
    return
  }
  const counts = parsed.counts
  if (counts.verified < 1) fail(`${where}: citationAppendix.verified must be at least 1 (the plan appendix has no VERIFIED row)`)
  for (const field of ['total', 'verified', 'unverified', 'planned']) {
    if (appendix[field] !== counts[field]) {
      fail(`${where}: citationAppendix.${field} is ${appendix[field]} but the plan appendix has ${counts[field]}`)
    }
  }
  if (counts.verified + counts.unverified !== counts.total) {
    fail(`${where}: citationAppendix counts do not reconcile (verified ${counts.verified} + unverified ${counts.unverified} != total ${counts.total})`)
  }
}

// ---------------------------------------------------------------------------
// securityHold (optional approved block)
// ---------------------------------------------------------------------------
function validateSecurityHold(where, manifest) {
  const hold = manifest.securityHold
  if (hold === undefined) return
  if (!isObject(hold)) { fail(`${where}: securityHold must be an object`); return }
  if (!text(hold.status)) fail(`${where}: securityHold.status is required`)
  if (hold.accepted === true && hold.remediationComplete !== true) {
    fail(`${where}: securityHold cannot be accepted while remediationComplete is not true`)
  }
}

// ---------------------------------------------------------------------------
// Existing T-800 block validation (kept: explicit messages + existence checks)
// ---------------------------------------------------------------------------
function validateValidation(label, where, value) {
  if (!isObject(value)) return fail(`${where}: ${label} must be an object`)
  if (!listOfText(value.commands)) fail(`${where}: ${label}.commands must be a non-empty array of non-empty strings`)
  if (!listOfText(value.checks)) fail(`${where}: ${label}.checks must be a non-empty array of non-empty strings`)
  if (!listOfText(value.evidence)) fail(`${where}: ${label}.evidence must be a non-empty array of non-empty strings`)
}

function validateStructureBlocks(where, manifest) {
  const implementation = manifest.planType === 'implementation'
  const structure = manifest.applicationStructure
  const secrets = manifest.secretsAndCredentials
  const deployment = manifest.deploymentAccess

  if (implementation) {
    if (!isObject(structure)) fail(`${where}: implementation plans require an applicationStructure object`)
    if (!isObject(secrets)) fail(`${where}: implementation plans require a secretsAndCredentials object`)
    if (!isObject(deployment)) fail(`${where}: implementation plans require a deploymentAccess object`)
  }

  if (isObject(structure)) {
    if (!text(structure.structureDoc)) fail(`${where}: applicationStructure.structureDoc is required`)
    else checkManifestPath(where, 'applicationStructure.structureDoc', structure.structureDoc)
    if (!text(structure.parameterSource)) fail(`${where}: applicationStructure.parameterSource is required`)
    else checkManifestPath(where, 'applicationStructure.parameterSource', structure.parameterSource)
    if (!Array.isArray(structure.approvedRoots) || structure.approvedRoots.length === 0) {
      fail(`${where}: applicationStructure.approvedRoots must be a non-empty array of repository-relative paths`)
    } else {
      structure.approvedRoots.forEach((root, index) => {
        if (!isRepoRelative(root)) {
          fail(`${where}: applicationStructure.approvedRoots[${index}] must be a repository-relative path: ${JSON.stringify(root)}`)
        } else {
          checkManifestPath(where, `applicationStructure.approvedRoots[${index}]`, root)
        }
      })
    }
    if (!Array.isArray(structure.layout) || structure.layout.length === 0) {
      fail(`${where}: applicationStructure.layout must be a non-empty array of {path, purpose} entries`)
    } else {
      structure.layout.forEach((entry, index) => {
        if (!isObject(entry)) return fail(`${where}: applicationStructure.layout[${index}] must be an object`)
        if (!text(entry.purpose)) fail(`${where}: applicationStructure.layout[${index}].purpose is required`)
        if (!text(entry.path)) fail(`${where}: applicationStructure.layout[${index}].path is required`)
        else if (!isRepoRelative(entry.path)) fail(`${where}: applicationStructure.layout[${index}].path must be a repository-relative path: ${JSON.stringify(entry.path)}`)
        else checkManifestPath(where, `applicationStructure.layout[${index}].path`, entry.path)
      })
    }
    if (!text(structure.pathResolution)) fail(`${where}: applicationStructure.pathResolution is required`)
  }

  if (isObject(secrets)) {
    if (!text(secrets.source)) fail(`${where}: secretsAndCredentials.source is required`)
    if (secrets.fileReadsAllowed !== false) fail(`${where}: secretsAndCredentials.fileReadsAllowed must be false (secret/parameter file reads are not allowed)`)
    if (secrets.ownerEntryOnly !== true) fail(`${where}: secretsAndCredentials.ownerEntryOnly must be true (owner-only credential entry)`)
    if (!Array.isArray(secrets.credentialRefs) || secrets.credentialRefs.length === 0) {
      fail(`${where}: secretsAndCredentials.credentialRefs must be a non-empty array of credential reference names`)
    } else {
      secrets.credentialRefs.forEach((ref, index) => {
        if (typeof ref !== 'string' || !CREDENTIAL_REF_RE.test(ref)) {
          fail(`${where}: secretsAndCredentials.credentialRefs[${index}] must be a credential reference name (environment-variable style), not a path or value`)
        }
      })
    }
    if (!text(secrets.sweepRule)) fail(`${where}: secretsAndCredentials.sweepRule is required`)
  }

  if (isObject(deployment)) {
    if (!text(deployment.route)) fail(`${where}: deploymentAccess.route is required`)
    if (!Array.isArray(deployment.scopes) || deployment.scopes.length === 0 || !deployment.scopes.every(text)) {
      fail(`${where}: deploymentAccess.scopes must be a non-empty array of non-empty strings`)
    }
    if (typeof deployment.credentialRef !== 'string' || !CREDENTIAL_REF_RE.test(deployment.credentialRef)) {
      fail(`${where}: deploymentAccess.credentialRef must be a credential reference name`)
    }
    if (typeof deployment.ttlMinutes !== 'number' || !Number.isFinite(deployment.ttlMinutes) || deployment.ttlMinutes <= 0) {
      fail(`${where}: deploymentAccess.ttlMinutes must be a finite positive number`)
    }
    if (!text(deployment.approval)) fail(`${where}: deploymentAccess.approval is required`)
    if (!text(deployment.revocation)) fail(`${where}: deploymentAccess.revocation is required`)
    if (!text(deployment.tooling)) fail(`${where}: deploymentAccess.tooling is required`)
    else checkManifestPath(where, 'deploymentAccess.tooling', deployment.tooling)
    if (typeof deployment.vaultReady !== 'boolean') fail(`${where}: deploymentAccess.vaultReady must be a boolean`)
  }
}

// ---------------------------------------------------------------------------
// Start of checks
// ---------------------------------------------------------------------------
if (!fs.existsSync(PLANS)) {
  console.error('PLAN GATE FAIL: plans/ directory is missing')
  process.exit(1)
}

let schema
try {
  schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'))
} catch (error) {
  console.error(`PLAN GATE FAIL: cannot load spec/plan-manifest.schema.json (${error.message})`)
  process.exit(1)
}
if (!isObject(schema)) {
  console.error('PLAN GATE FAIL: spec/plan-manifest.schema.json must be a JSON object')
  process.exit(1)
}
try {
  assertSupportedSchema(schema)
} catch (error) {
  console.error(`PLAN GATE FAIL: schema/gate contract drift — ${error.message}`)
  process.exit(1)
}
const schemaContractProblems = checkSchemaContract(schema)
if (schemaContractProblems.length > 0) {
  console.error('PLAN GATE FAIL: schema/gate contract drift detected:')
  for (const problem of schemaContractProblems) console.error(' - ' + problem)
  process.exit(1)
}

const entries = fs.readdirSync(PLANS, { withFileTypes: true })
// Policy review notes live beside the plans they inform but are not plans themselves
// (owner: policy items are advisory and become settings; they do not need a plan manifest).
const planFiles = entries
  .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md' && !entry.name.startsWith('policy-review-'))
  .map((entry) => entry.name)
  .sort()
const manifestFiles = entries
  .filter((entry) => entry.isFile() && entry.name.endsWith('.manifest.json'))
  .map((entry) => entry.name)
  .sort()

const expectedManifests = new Set(planFiles.map(manifestFor))
for (const planFile of planFiles) {
  const expected = manifestFor(planFile)
  if (!manifestFiles.includes(expected)) fail(`${planFile}: missing plan manifest plans/${expected}`)
}
for (const manifestFile of manifestFiles) {
  if (!expectedManifests.has(manifestFile)) fail(`plans/${manifestFile}: no matching plan Markdown file`)
}
if (planFiles.length === 0) fail('plans/: no plan files found')

const IMPLEMENTATION_HEADINGS = [
  [/^#{1,4}\s+.*research/im, 'Research', 'Research and provenance'],
  [/^#{1,4}\s+.*schema-first/im, 'Schema-first', 'Schema-first data contracts'],
  [/^#{1,4}\s+.*machine-readable interfaces/im, 'Machine-readable interfaces', 'Machine-readable interfaces'],
  [/^#{1,4}\s+.*(?:system logic|logic and how it works)/im, 'System logic and how it works', 'System logic and how it works'],
  [/^#{1,4}\s+.*api docs/im, 'API docs and capabilities', 'API docs and capabilities'],
  [/^#{1,4}\s+.*behaviou?r specifications/im, 'Behaviour specifications', 'Behaviour specifications and acceptance tests'],
  [/^#{1,4}\s+.*journey map/im, 'Journey map', 'Journey map'],
  [/^#{1,4}\s+.*skills/im, 'Skills and role identities', 'Skills and role identities'],
  [/^#{1,4}\s+.*task cards/im, 'Task cards and completion gates', 'Task cards and completion gates']
]

for (const manifestFile of manifestFiles) {
  const manifestPath = path.join(PLANS, manifestFile)
  const where = `plans/${manifestFile}`
  let manifestRaw
  let manifest
  try {
    manifestRaw = fs.readFileSync(manifestPath, 'utf8')
    manifest = JSON.parse(manifestRaw)
  } catch (error) {
    fail(`${where}: unreadable or invalid JSON (${error.message})`)
    continue
  }
  if (!isObject(manifest)) {
    fail(`${where}: manifest must be a JSON object`)
    continue
  }
  const before = errors.length
  const implementation = manifest.planType === 'implementation'
  const openNotes = []

  // 1) Authoritative schema validation from spec/plan-manifest.schema.json.
  try {
    for (const entry of validationErrors(manifest, schema)) {
      fail(`${where}: manifest schema: ${entry.path || '(root)'}: ${entry.message}`)
    }
  } catch (error) {
    fail(`${where}: schema validation could not run (${error.message})`)
  }

  // 2) Raw manifest text scan (forbidden secret-file references, absolute host paths).
  scanTextForbidden(where, manifestRaw)

  // 3) Base fields, kept from the original gate for explicit messages.
  if (manifest.schemaVersion !== '2.0') {
    fail(`${where}: schemaVersion must be "2.0" (legacy 1.0 manifests fail closed; amend the manifest to the plan standard 2.0)`)

    // Still scan the raw text; skip the rest of the v2.0 checks for a legacy manifest.
    continue
  }
  for (const key of ['planId', 'title', 'planFile', 'owner', 'createdAt']) {
    if (!text(manifest[key])) fail(`${where}: ${key} is required and must be non-empty`)
  }
  if (text(manifest.planId) && !/^[a-z0-9][a-z0-9-]{2,63}$/.test(manifest.planId)) fail(`${where}: planId must be kebab-case`)
  if (!['options', 'implementation', 'instruction'].includes(manifest.planType)) fail(`${where}: planType must be options|implementation|instruction`)
  if (!['draft', 'in_review', 'approved', 'superseded'].includes(manifest.status)) fail(`${where}: status must be draft|in_review|approved|superseded`)

  // The plan file must be repository-relative, exist under plans/, and contain the
  // mandatory sections (plus the standard 2.0 sections for implementation plans).
  let planAbsolute = null
  let planText = null
  if (text(manifest.planFile)) {
    if (!isRepoRelative(manifest.planFile)) {
      fail(`${where}: planFile must be a repository-relative path (no drive letter, no leading slash or backslash, no ".." segments)`)
    } else {
      planAbsolute = path.resolve(ROOT, manifest.planFile)
      if (!insidePlans(planAbsolute)) {
        fail(`${where}: planFile must point inside plans/`)
        planAbsolute = null
      } else if (!fs.existsSync(planAbsolute)) {
        fail(`${where}: planFile does not exist: ${manifest.planFile}`)
        planAbsolute = null
      }
    }
    if (planAbsolute !== null) {
      const expected = manifestFor(path.basename(planAbsolute))
      if (expected !== manifestFile) fail(`${where}: planFile ${path.basename(planAbsolute)} should use manifest ${expected}`)
      try {
        planText = fs.readFileSync(planAbsolute, 'utf8')
      } catch (error) {
        fail(`${where}: cannot read plan file ${manifest.planFile}: ${error.message}`)
        planText = null
      }
      if (planText !== null) {
        scanTextForbidden(`plans/${path.basename(planAbsolute)}`, planText)
        if (!/^#{1,3}\s+.*plan review/im.test(planText)) fail(`${where}: plan is missing a "Plan review" heading`)
        if (!/^#{1,3}\s+.*validation/im.test(planText)) fail(`${where}: plan is missing a "Validation" heading`)
        if (!/^#{1,3}\s+.*manifest/im.test(planText)) fail(`${where}: plan is missing a "Plan manifest" heading`)
        if (!planText.includes(path.basename(manifestPath))) fail(`${where}: plan does not reference its manifest ${manifestFile}`)
        if (implementation) {
          if (!/^#{1,3}\s+.*application path structure/im.test(planText)) fail(`${where}: implementation plan is missing an "Application path structure" section heading`)
          if (!/^#{1,3}\s+.*secrets.*vault.*credential handling/im.test(planText)) fail(`${where}: implementation plan is missing a "Secrets, vault and credential handling" section heading`)
          if (!/^#{1,3}\s+.*deployment access/im.test(planText)) fail(`${where}: implementation plan is missing a "Deployment access" section heading`)
          for (const [pattern, short, full] of IMPLEMENTATION_HEADINGS) {
            if (!pattern.test(planText)) fail(`${where}: implementation plan is missing a "${full}" section heading (${short})`)
          }
          if (isObject(manifest.applicationStructure)) {
            if (text(manifest.applicationStructure.structureDoc) && !planText.includes(manifest.applicationStructure.structureDoc)) {
              fail(`${where}: implementation plan does not reference its structureDoc ${manifest.applicationStructure.structureDoc}`)
            }
            if (text(manifest.applicationStructure.parameterSource) && !planText.includes(manifest.applicationStructure.parameterSource)) {
              fail(`${where}: implementation plan does not reference its parameterSource ${manifest.applicationStructure.parameterSource}`)
            }
          }
          // Dynamic citation-appendix heading.
          if (isObject(manifest.citationAppendix) && text(manifest.citationAppendix.heading)) {
            const wantedHeading = manifest.citationAppendix.heading.toLowerCase()
            const headingPresent = planText.split(/\r?\n/).some((line) => /^#{1,4}\s+/.test(line) && line.toLowerCase().includes(wantedHeading))
            if (!headingPresent) fail(`${where}: citationAppendix: heading "${manifest.citationAppendix.heading}" not found in the plan`)
          }
        }
      }
    }
  }

  // Open-source repo location: at least one pinned repo with URL, commit, license and usage.
  if (!Array.isArray(manifest.openSourceRepos) || manifest.openSourceRepos.length === 0) {
    fail(`${where}: openSourceRepos must list at least one open-source repository location`)
  } else {
    manifest.openSourceRepos.forEach((repo, index) => {
      const at = `${where}: openSourceRepos[${index}]`
      if (!isObject(repo)) return fail(`${at} must be an object`)
      if (!text(repo.name)) fail(`${at}.name is required`)
      if (!isHttps(repo.url)) fail(`${at}.url must be an https repository URL`)
      if (!text(repo.commit) || String(repo.commit).length < 7) fail(`${at}.commit must pin a commit/tag of at least 7 characters`)
      if (!text(repo.license)) fail(`${at}.license is required`)
      if (!text(repo.usage)) fail(`${at}.usage is required (reference only / copied with attribution / not used)`)
      if (repo.localPath !== undefined) {
        checkManifestPath(where, `openSourceRepos[${index}].localPath`, repo.localPath)
      }
    })
  }

  // Validation method and completion validation: all three arrays non-empty.
  validateValidation('validationMethod', where, manifest.validationMethod)
  validateValidation('completionValidation', where, manifest.completionValidation)

  // Plan review gate: a passing result is required only for an approved implementation
  // plan. An approved implementation plan needs an existing result file with a
  // passing decision; an in_review plan may point at a future/unwritten result. Options
  // plans keep gate "owner-approval" with an anchor resultPath into the plan.
  if (!isObject(manifest.planReview)) {
    fail(`${where}: planReview is required`)
  } else {
    if (!text(manifest.planReview.gate)) fail(`${where}: planReview.gate is required`)
    if (implementation && manifest.planReview.gate !== 'plan-review') {
      fail(`${where}: implementation plans need planReview.gate "plan-review"`)
    }
    if (!text(manifest.planReview.resultPath)) {
      fail(`${where}: planReview.resultPath is required`)
    } else {
      const resultFile = manifest.planReview.resultPath.split('#')[0]
      const approvedImplementation = implementation && manifest.status === 'approved'
      const resultAbsolute = checkManifestPath(where, 'planReview.resultPath', resultFile, { mustExist: false })
      if (resultAbsolute !== null && approvedImplementation) {
        if (!fs.existsSync(resultAbsolute)) {
          fail(`${where}: approved implementation plan needs its plan-review result file at ${manifest.planReview.resultPath}`)
        } else {
          try {
            const data = JSON.parse(fs.readFileSync(resultAbsolute, 'utf8'))
            const decision = recordedDecision(data)
            if (!PASSING_DECISIONS.includes(String(decision).toLowerCase())) {
              fail(`${where}: plan-review result at ${manifest.planReview.resultPath} is not a passing decision (found ${decision})`)
            }
          } catch (error) {
            fail(`${where}: cannot read plan-review result ${manifest.planReview.resultPath}: ${error.message}`)
          }
        }
      }
      if (resultAbsolute !== null && implementation && !approvedImplementation && manifest.status === 'in_review') {
        // Honest state signal only; an in_review plan does not need a passing result yet.
      }
    }
  }

  // Structure, secrets and deployment-access contract (explicit messages + existence).
  validateStructureBlocks(where, manifest)
  validateSecurityHold(where, manifest)

  // Plan-standard 2.0 blocks.
  const researchResult = validateResearch(where, manifest, planText, implementation)
  if (isObject(manifest.research) && isObject(manifest.research.gates)) {
    const gateDecision = validateGateRecord(where, 'research.gates.documentationGate', manifest.research.gates.documentationGate, manifest)
    if (gateDecision === 'MISSING') openNotes.push('documentationGate MISSING')
    else if (gateDecision === 'fail') openNotes.push('documentationGate fail')
  }
  validateApiDocs(where, manifest, planText, implementation, researchResult)
  if (implementation) validateExternalDependencies(where, manifest, planText, researchResult)

  if (implementation) {
    validateSchemaRefs(where, manifest, planText, researchResult)
    if (isObject(manifest.schemaRefs)) {
      const gateDecision = validateGateRecord(where, 'schemaRefs.schemaGate', manifest.schemaRefs.schemaGate, manifest)
      if (gateDecision === 'MISSING') openNotes.push('schemaGate MISSING')
      else if (gateDecision === 'fail') openNotes.push('schemaGate fail')
    }
    validateDesign(where, manifest, planText, true)
    validateBehaviourSpecs(where, manifest, planText)
    validateJourneyMap(where, manifest, planText)
    validateSkills(where, manifest, planText, true)
    validateTaskGates(where, manifest, planText, true)
    validateCitationAppendix(where, manifest, planText)
  } else if (manifest.planType === 'options') {
    // Options reduced profile: research index/provenance + citation appendix are
    // enforced above / here; design, skills and taskGates are optional and checked
    // only when declared.
    if (!isObject(manifest.research)) fail(`${where}: options plans require a research block with index and provenance`)
    if (isObject(manifest.design)) validateDesign(where, manifest, planText, false)
    if (manifest.skills !== undefined) validateSkills(where, manifest, planText, false)
    if (manifest.taskGates !== undefined) validateTaskGates(where, manifest, planText, false)
    if (isObject(manifest.citationAppendix)) validateCitationAppendix(where, manifest, planText)
    else fail(`${where}: options plans require a citationAppendix block`)
  }

  if (researchResult && researchResult.unverified > 0) openNotes.push(`${researchResult.unverified} UNVERIFIED/MISSING provenance entr${researchResult.unverified === 1 ? 'y' : 'ies'}`)
  if (researchResult && researchResult.openQuestions > 0) openNotes.push(`${researchResult.openQuestions} open question(s)`)

  if (errors.length === before) {
    let extra = ''
    if (isObject(manifest.applicationStructure) && isObject(manifest.secretsAndCredentials) && isObject(manifest.deploymentAccess)) {
      const refs = Array.isArray(manifest.secretsAndCredentials.credentialRefs) ? manifest.secretsAndCredentials.credentialRefs.length : 0
      const layoutCount = manifest.applicationStructure.layout.length
      extra = `, structure "${manifest.applicationStructure.structureDoc}" (${manifest.applicationStructure.approvedRoots.length} approved root(s), ${layoutCount} layout entr${layoutCount === 1 ? 'y' : 'ies'}), ${refs} credential ref(s), deployment access via "${manifest.deploymentAccess.route}"`
    }
    let planStandard = ''
    if (implementation) {
      const artifacts = Array.isArray(manifest.research?.artifacts) ? manifest.research.artifacts.length : 0
      const contracts = (manifest.apiDocs || []).filter((doc) => isObject(doc) && doc.kind === 'contract').length
      const externals = (manifest.apiDocs || []).filter((doc) => isObject(doc) && doc.kind === 'external').length
      planStandard = `, schema 2.0, API docs ${(manifest.apiDocs || []).length} (external ${externals}, contracts ${contracts}), research "${manifest.research?.index}" (${artifacts} artifact(s), ${researchResult.provenanceEntries} provenance entr${researchResult.provenanceEntries === 1 ? 'y' : 'ies'}, ${researchResult.openQuestions} open question(s)), ${(manifest.schemaRefs?.entities || []).length} entity schema(s), ${(manifest.design?.workflows || []).length} workflow(s)/${(manifest.design?.diagrams || []).length} diagram(s), ${(manifest.design?.fileStructure || []).length} file(s) in structure, ${(manifest.behaviourSpecs || []).length} behaviour spec(s)/${(manifest.journeyMap || []).length} journey step(s), ${(Array.isArray(manifest.skills) ? manifest.skills : []).length} skill(s), ${(Array.isArray(manifest.taskGates) ? manifest.taskGates : []).length} task gate(s), citation appendix ${manifest.citationAppendix?.total} row(s) (${manifest.citationAppendix?.verified} verified, ${manifest.citationAppendix?.unverified} unverified, ${manifest.citationAppendix?.planned} planned)`
    } else if (manifest.planType === 'options') {
      planStandard = `, schema 2.0, research "${manifest.research?.index}" (${researchResult.provenanceEntries} provenance entr${researchResult.provenanceEntries === 1 ? 'y' : 'ies'}), citation appendix ${manifest.citationAppendix?.total} row(s) (${manifest.citationAppendix?.verified} verified, ${manifest.citationAppendix?.unverified} unverified, ${manifest.citationAppendix?.planned} planned)`
    }
    const openSuffix = openNotes.length > 0 ? ` [open: ${openNotes.join('; ')}]` : ''
    ok(`${manifestFile}: PASS — open-source repos ${manifest.openSourceRepos.length}, API docs ${manifest.apiDocs.length}, validation commands ${manifest.validationMethod.commands.length}, completion commands ${manifest.completionValidation.commands.length}, review gate "${manifest.planReview.gate}"${extra}${planStandard}${openSuffix}`)
  }
}

if (errors.length > 0) {
  console.error(`PLAN GATE FAIL (${errors.length} problem${errors.length === 1 ? '' : 's'}):`)
  for (const error of errors) console.error(' - ' + error)
  process.exit(1)
}

console.log(`PASS: plan manifest gate — ${passes.length} plan${passes.length === 1 ? '' : 's'} validated`)
for (const line of passes) console.log(' - ' + line)
