/**
 * Hardening regression tests for scripts/plan-gate.mjs and spec/plan-manifest.schema.json
 * (plan standard 2.0, P-27 / G-182 / T-803).
 *
 * Each test builds a disposable fixture repository under os.tmpdir() containing a copy
 * of the real gate script, the real schema and minimal plans/, research/, spec/,
 * services/, docs/, settings/ and .dsh/skills/ trees, then runs the copied gate with
 * node. The real repository is never modified. Dependency-free (node:test).
 *
 * Run: node --test test/plan-gate-hardening.test.mjs
 */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const GATE_SOURCE = path.join(REPO_ROOT, 'scripts', 'plan-gate.mjs')
const SCHEMA_SOURCE = path.join(REPO_ROOT, 'spec', 'plan-manifest.schema.json')

const createdRoots = []
after(() => {
  for (const root of createdRoots) fs.rmSync(root, { recursive: true, force: true })
})

const MANIFEST = 'fixture.manifest.json'
const PLAN = 'fixture.plan.md'
const PLAN_ID = 'fixture-plan'
const OPTIONS_PLAN_ID = 'fixture-options-plan'

// Synthetic absolute values for negative fixtures; assembled so this source file
// contains no literal absolute host path.
const DRIVE_PATH = ['C', ':', '/', 'outside', '/', 'artifact'].join('')
const ROOTED_PATH = ['', 'outside', 'approved'].join('/')

// Synthetic forbidden secret-file names for scanner fixtures; assembled so this
// file does not itself contain the forbidden literals.
const SECRET_REF_CASES = [
  ['host secrets env file', '.secrets' + '.env'],
  ['cloudflare MCP token file', 'cloudflare' + '-mcp' + '.token'],
  ['findings MCP token file', 'findings' + '-mcp' + '.token'],
  ['board MCP token file', 'board' + '-mcp' + '.token'],
  ['bridge token file', 'bridge' + '-token' + '.txt'],
  ['arbitrary token txt file', 'custom-service' + '-token' + '.txt'],
  ['credential store yaml', '.credentials' + '.yaml'],
  ['secret-file environment variable', ['AIOS', 'SECRETS', 'FILE'].join('_')]
]

// ---------------------------------------------------------------------------
// Fixture plan texts
// ---------------------------------------------------------------------------
function fixturePlanText({ extra = '' } = {}) {
  const lines = [
    '# Fixture implementation plan',
    '',
    `This fixture plan refers to its plan manifest \`${MANIFEST}\` and states its requirements and validation.`,
    'Public reference: https://example.com/docs/guide',
    '',
    '## 4. Application path structure',
    'The structure is defined in `docs/APPLICATION_STRUCTURE.md`; parameters are read from `settings/cloudflare.json`.',
    'Existing handler `services/probe/src/index.js`; new acceptance test `services/probe/test/probe.test.mjs`.',
    '',
    '## 5. Research and provenance',
    'Research index: `research/fixture-plan/research.md`.',
    'Provenance register: `research/fixture-plan/provenance.json`.',
    'Open questions: `research/fixture-plan/open-questions.json`.',
    'Research artifacts: `research/fixture-plan/01-landscape.md`, `research/fixture-plan/02-oss.md`, `research/fixture-plan/03-specs/schemas`, `research/fixture-plan/04-capabilities.md`, `research/fixture-plan/05-qualification.md`, `research/fixture-plan/external-dependencies.json`.',
    '',
    '## 6. Schema-first data contracts',
    'Entity JSON Schema: `spec/schemas/fixture-plan/probe.schema.json`.',
    'Migration: `services/probe/migrations/0001_init.sql` with rollback `services/probe/migrations/0001_init.rollback.sql`.',
    '',
    '## 7. Machine-readable interfaces',
    'Contract: `spec/fixture-plan-api.json`.',
    'External docs: Probe external docs (pinned snapshot `research/fixture-plan/pinned/probe.md`, https://example.com/docs).',
    '',
    '## 8. System logic and how it works',
    'REQ-001 is served by `POST /api/probes` through workflow W1; diagram D-2 is the data flow and diagram D-3 is the sequence drawn at `docs/probe/d3-sequence.mmd`.',
    '',
    '### Context diagram',
    '```mermaid',
    '%% D-1',
    'flowchart TD',
    '  U[Member] --> P[POST /api/probes]',
    '```',
    '',
    '### Data flow',
    '```mermaid',
    '%% D-2',
    'flowchart TD',
    '  A[request] --> B[(probes table)]',
    '```',
    '',
    '### State transitions',
    '```mermaid',
    '%% D-4',
    'stateDiagram-v2',
    '  [*] --> pending',
    '  pending --> done',
    '```',
    '',
    '## 12. API docs and capabilities',
    'Pinned API docs and capabilities are listed above; the contract is `spec/fixture-plan-api.json`.',
    '',
    '## 13. Behaviour specifications and acceptance tests',
    'Behaviour spec B-01 covers REQ-001; the acceptance test is `services/probe/test/probe.test.mjs` and the command is `node --version`.',
    '',
    '## 14. Journey map',
    'Journey step J-01 is served by `POST /api/probes` with evidence `services/probe/src/index.js`.',
    '',
    '## 15. Skills and role identities',
    'Skills: planning-runbook (`.dsh/skills/planning-runbook/SKILL.md`), schema-first (`.dsh/skills/schema-first/SKILL.md`), probe-builder (`.dsh/skills/probe-builder/SKILL.md`), cloudflare-deploy-access (`.dsh/skills/cloudflare-deploy-access/SKILL.md`), plan-review, completed-work-review, probe-gate.',
    '',
    '## 16. Task cards and completion gates',
    'Task card PC-01 maps to gate GATE-001.',
    '',
    '## Secrets, vault and credential handling',
    'Credentials come from the owner-only vault / Host credential service by reference.',
    '',
    '## Deployment access',
    'Deployment uses an owner-approved, short-lived credential reference.',
    '',
    '## Plan review',
    'Reviewed in the fixture (the amended manifest awaits fresh independent review).',
    '',
    '## Validation',
    'Validated in the fixture with `node --version`.',
    '',
    '## Plan manifest',
    `See \`plans/${MANIFEST}\`.`,
    '',
    '### Citation verification appendix',
    '| Id | Claim | Command run | Real output or exit code | Status |',
    '| --- | --- | --- | --- | --- |',
    '| C-01 | Node is available | `node --version` | v24.6.0 | VERIFIED |',
    '| C-02 | Upstream was not fetched | not executed | not fetched | UNVERIFIED |'
  ]
  if (extra) lines.push('', extra)
  return lines.join('\n') + '\n'
}

function fixtureOptionsPlanText({ extra = '' } = {}) {
  const lines = [
    '# Fixture options plan',
    '',
    `This decision record refers to its plan manifest \`${MANIFEST}\`.`,
    'Public reference: https://example.com/docs/guide',
    '',
    '## 10. Plan review and validation',
    'Reviewed and validated in the fixture.',
    '',
    '## 11. Plan manifest',
    `See \`plans/${MANIFEST}\`.`,
    '',
    '## 13. Research index and provenance',
    `Research index: \`research/${OPTIONS_PLAN_ID}/research.md\`.`,
    `Provenance register: \`research/${OPTIONS_PLAN_ID}/provenance.json\`.`,
    '',
    '### 1.1 Decision logic — how this decision was reached',
    '```mermaid',
    '%% D-1',
    'flowchart TD',
    '  A[Option A] --> B[Option B]',
    '  B --> C[Chosen slice plan]',
    '```',
    '',
    '### Citation verification appendix',
    '| Id | Claim | Command run | Real output or exit code | Status |',
    '| --- | --- | --- | --- | --- |',
    '| C-01 | Node is available | `node --version` | v24.6.0 | VERIFIED |',
    '| C-02 | Upstream was not fetched | not executed | not fetched | UNVERIFIED |'
  ]
  if (extra) lines.push('', extra)
  return lines.join('\n') + '\n'
}

// ---------------------------------------------------------------------------
// Fixture manifests
// ---------------------------------------------------------------------------
function implementationManifest() {
  return {
    schemaVersion: '2.0',
    planId: PLAN_ID,
    title: 'Fixture implementation plan',
    planFile: `plans/${PLAN}`,
    planType: 'implementation',
    status: 'in_review',
    owner: 'fixture-owner',
    createdAt: '2026-12-29T00:00:00.000Z',
    openSourceRepos: [
      { name: 'example/repo', url: 'https://example.com/repo', commit: 'abcdef0', license: 'MIT', usage: 'reference only' }
    ],
    apiDocs: [
      {
        title: 'Probe external docs',
        kind: 'external',
        url: 'https://example.com/docs',
        versionPin: 'probe-v1 (2026-01-01)',
        commit: 'abcdef0',
        retrievedAt: '2026-01-01',
        localPath: 'research/fixture-plan/pinned/probe.md',
        section: 'API reference',
        capabilityIds: ['CAP-PROBE'],
        status: 'VERIFIED'
      },
      { title: 'Fixture API contract', kind: 'contract', path: 'spec/fixture-plan-api.json', version: '0.1.0', operations: 1 }
    ],
    validationMethod: { commands: ['node --version'], checks: ['fixture check'], evidence: ['research/fixture-plan/01-landscape.md'] },
    completionValidation: { commands: ['node --version'], checks: ['fixture completion check'], evidence: ['research/fixture-plan/05-qualification.md'] },
    planReview: {
      gate: 'plan-review',
      reviewerRole: 'independent reviewers',
      resultPath: '.review/gate-result-fixture.json',
      checklist: 'review-gate checklist 1.1',
      checklistVersion: '1.1',
      revision: 1
    },
    relatedBoard: { goalId: 'G-1', taskIds: ['T-1001'] },
    securityHold: { status: 'active', acceptanceTask: 'T-999', remediationTask: 'T-1001', remediationComplete: false, accepted: false },
    research: {
      index: 'research/fixture-plan/research.md',
      provenance: 'research/fixture-plan/provenance.json',
      openQuestions: 'research/fixture-plan/open-questions.json',
      artifacts: [
        { kind: 'landscape', path: 'research/fixture-plan/01-landscape.md' },
        { kind: 'oss', path: 'research/fixture-plan/02-oss.md' },
        { kind: 'schemas', path: 'research/fixture-plan/03-specs/schemas' },
        { kind: 'capabilities', path: 'research/fixture-plan/04-capabilities.md' },
        { kind: 'qualification', path: 'research/fixture-plan/05-qualification.md' },
        { kind: 'external-dependencies', path: 'research/fixture-plan/external-dependencies.json' }
      ],
      gates: { documentationGate: { decision: 'MISSING', note: 'independent documentation gate not yet run in fixture' } }
    },
    schemaRefs: {
      entities: [
        {
          name: 'Probe',
          jsonSchema: 'spec/schemas/fixture-plan/probe.schema.json',
          openapi: 'spec/fixture-plan-api.json',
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
          engineEvidence: 'node:sqlite in-memory fixture run recorded in research/fixture-plan/05-qualification.md',
          researchEntries: ['ENT-PROBE']
        }
      ],
      schemaGate: { decision: 'MISSING', note: 'independent schema gate not yet run in fixture' }
    },
    design: {
      workflows: [
        {
          id: 'W1',
          name: 'Create a probe',
          entrypoint: 'POST /api/probes',
          steps: ['validate the request', 'insert the probe row'],
          invariants: ['INV-01 one probe per id'],
          failureModes: ['invalid body -> 400'],
          diagramIds: ['D-1', 'D-2', 'D-3', 'D-4']
        }
      ],
      diagrams: [
        { id: 'D-1', kind: 'context', type: 'mermaid', caption: 'Context', workflowIds: ['W1'], anchor: 'Context diagram' },
        { id: 'D-2', kind: 'dataflow', type: 'mermaid', caption: 'Data flow', workflowIds: ['W1'], anchor: 'Data flow' },
        { id: 'D-3', kind: 'sequence', type: 'mermaid', caption: 'Sequence', workflowIds: ['W1'], path: 'docs/probe/d3-sequence.mmd' },
        { id: 'D-4', kind: 'state', type: 'mermaid', caption: 'State transitions', workflowIds: ['W1'], anchor: 'State transitions' }
      ],
      fileStructure: [
        { path: 'services/probe/src/index.js', action: 'modify', responsibility: 'Add the POST /api/probes handler', requirements: ['REQ-001'] },
        { path: 'services/probe/test/probe.test.mjs', action: 'create', responsibility: 'Acceptance tests', requirements: ['REQ-001'] }
      ],
      moduleMap: [
        { module: 'services/probe/src/index.js', responsibility: 'HTTP handler', requirements: ['REQ-001'], dependsOn: [] }
      ],
      parameterSource: 'settings/cloudflare.json',
      credentialRefs: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']
    },
    behaviourSpecs: [
      {
        id: 'B-01',
        requirementIds: ['REQ-001'],
        unit: 'probes.create',
        inputs: 'valid body',
        outputs: '201 JSON',
        errors: '400 malformed; 409 duplicate',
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
      { role: 'planner', name: 'planning-runbook', source: 'repo', path: '.dsh/skills/planning-runbook/SKILL.md', versionPin: 'repo adopted copy (fixture)', verifiedAt: '2026-01-01' },
      { role: 'schema-reviewer', name: 'schema-first', source: 'repo', path: '.dsh/skills/schema-first/SKILL.md', versionPin: 'repo adopted copy (fixture)', verifiedAt: '2026-01-01' },
      { role: 'builder', name: 'probe-builder', source: 'repo', path: '.dsh/skills/probe-builder/SKILL.md', versionPin: 'fixture', verifiedAt: '2026-01-01' },
      { role: 'plan-reviewer', name: 'plan-review', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'completed-work-reviewer', name: 'completed-work-review', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'gate-lead', name: 'probe-gate', source: 'plugin', plugin: 'review-gate', versionPin: '1.3.0', verifiedAt: '2026-01-01' },
      { role: 'release-operator', name: 'cloudflare-deploy-access', source: 'repo', path: '.dsh/skills/cloudflare-deploy-access/SKILL.md', versionPin: 'fixture', verifiedAt: '2026-01-01' }
    ],
    taskGates: [
      {
        cardId: 'PC-01',
        boardTaskId: 'T-1001',
        goalId: 'G-1',
        gateId: 'GATE-001',
        reads: 'services/probe/test/probe.test.mjs',
        pass: 'node --version exits 0 and the B-01 assertions hold',
        fail: 'non-zero exit or wrong response',
        evidence: 'test output and exit code',
        behaviourSpecIds: ['B-01']
      }
    ],
    citationAppendix: { heading: 'Citation verification appendix', total: 2, verified: 1, unverified: 1, planned: 0 },
    applicationStructure: {
      structureDoc: 'docs/APPLICATION_STRUCTURE.md',
      approvedRoots: ['.'],
      layout: [
        { path: 'plans', purpose: 'Plans and manifests' },
        { path: 'settings', purpose: 'Non-secret configuration' }
      ],
      parameterSource: 'settings/cloudflare.json',
      pathResolution: 'Repository-relative paths or values resolved from the approved configuration source.'
    },
    secretsAndCredentials: {
      source: 'Owner-only vault / DSH Host credential service by reference',
      credentialRefs: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
      fileReadsAllowed: false,
      ownerEntryOnly: true,
      sweepRule: 'Sweep stray secret/parameter files into the vault and retire them; never replicate.'
    },
    deploymentAccess: {
      route: 'Cloudflare API using owner-approved credential reference',
      scopes: ['Workers Scripts Read/Write', 'Secrets Store Read/Write'],
      credentialRef: 'CLOUDFLARE_API_TOKEN',
      ttlMinutes: 45,
      approval: 'owner',
      revocation: 'Revoke short-lived tokens after use and record only the token identifier.',
      tooling: 'services/probe/deploy',
      vaultReady: false
    }
  }
}

// Remove accidental undefined keys (keeps manifests JSON-clean for schema checks).
function clean(value) {
  return JSON.parse(JSON.stringify(value))
}

function optionsManifest() {
  const manifest = clean(implementationManifest())
  for (const block of [
    'applicationStructure', 'secretsAndCredentials', 'deploymentAccess', 'schemaRefs', 'design',
    'behaviourSpecs', 'journeyMap', 'skills', 'taskGates', 'citationAppendix'
  ]) delete manifest[block]
  manifest.planId = OPTIONS_PLAN_ID
  manifest.title = 'Fixture options plan'
  manifest.planType = 'options'
  manifest.status = 'approved'
  manifest.planReview = { gate: 'owner-approval', resultPath: `plans/${PLAN}#owner-approval-and-mandatory-process-requirements` }
  manifest.apiDocs = [
    { title: 'Probe docs', url: 'https://example.com/docs' },
    { title: 'Fixture API contract', kind: 'contract', path: 'spec/fixture-plan-api.json' }
  ]
  manifest.research = {
    index: `research/${OPTIONS_PLAN_ID}/research.md`,
    provenance: `research/${OPTIONS_PLAN_ID}/provenance.json`
  }
  manifest.citationAppendix = { heading: 'Citation verification appendix', total: 2, verified: 1, unverified: 1, planned: 0 }
  manifest.design = {
    diagrams: [{ id: 'D-1', kind: 'flowchart', type: 'mermaid', caption: 'Decision logic', anchor: '1.1 Decision logic' }]
  }
  manifest.relatedBoard = { goalId: 'G-179', taskIds: ['T-791', 'T-793'] }
  return manifest
}

function optionsProvenance(planId) {
  return {
    schemaVersion: '1.0',
    slice: planId,
    planId,
    sources: [
      {
        id: 'LOCAL-01',
        type: 'local-doc',
        title: 'Fixture options research index',
        path: `research/${planId}/research.md`,
        version: 'fixture note 1.0',
        readAt: '2026-01-01'
      }
    ],
    entries: [
      {
        id: 'DEC-001',
        kind: 'decision',
        claim: 'The fixture decision chooses option A.',
        status: 'VERIFIED',
        sourceRef: 'LOCAL-01',
        locator: `research/${planId}/research.md`,
        evidenceRef: `research/${planId}/research.md`
      }
    ]
  }
}

// ---------------------------------------------------------------------------
// Fixture tree writer
// ---------------------------------------------------------------------------
function writeFixture({ manifest, plan, schemaMutate = null, omitSchema = false, fixtures = null }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-gate-hardening-'))
  createdRoots.push(root)
  const write = (relative, content) => {
    const absolute = path.join(root, relative)
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    fs.writeFileSync(absolute, content)
  }
  write('scripts/plan-gate.mjs', fs.readFileSync(GATE_SOURCE, 'utf8'))
  if (!omitSchema) {
    if (schemaMutate) {
      const schema = JSON.parse(fs.readFileSync(SCHEMA_SOURCE, 'utf8'))
      schemaMutate(schema)
      write('spec/plan-manifest.schema.json', JSON.stringify(schema, null, 2) + '\n')
    } else {
      write('spec/plan-manifest.schema.json', fs.readFileSync(SCHEMA_SOURCE, 'utf8'))
    }
  }
  for (const dir of ['plans', 'docs', 'settings', 'spec', 'scripts', 'services/account-service/deploy', 'services/probe/deploy']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true })
  }
  write('docs/APPLICATION_STRUCTURE.md', '# Fixture application structure\n')
  write('settings/cloudflare.json', '{}\n')
  write('services/probe/src/index.js', '// fixture handler (modify target)\nexport function handle() { return { status: 201 } }\n')

  const planId = manifest.planId
  if (manifest.planType === 'implementation') {
    // Research bundle.
    write(`research/${planId}/research.md`, `# Fixture research index (${planId})\n\nProvenance register: research/${planId}/provenance.json\nArtifacts: 01-landscape.md, 02-oss.md, 03-specs/schemas, 04-capabilities.md, 05-qualification.md\n`)
    write(`research/${planId}/01-landscape.md`, '# Landscape\n\nFixture landscape note.\n')
    write(`research/${planId}/02-oss.md`, '# OSS\n\nFixture OSS note.\n')
    write(`research/${planId}/04-capabilities.md`, '# Capabilities\n\nCAP-PROBE is UNVERIFIED pending OQ-fixture-01.\n')
    write(`research/${planId}/05-qualification.md`, '# Qualification\n\nFixture qualification note.\n')
    write(`research/${planId}/03-specs/schemas/probe.schema.json`, JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'probe.schema.json', title: 'Probe', type: 'object', properties: { id: { type: 'string' } } }, null, 2) + '\n')
    write(`research/${planId}/open-questions.json`, JSON.stringify({ openQuestions: [{ id: 'OQ-fixture-01', question: 'Is the probe API available?', probe: 'Read the pinned doc and record version/date.' }] }, null, 2) + '\n')
    write(`research/${planId}/pinned/probe.md`, '# Probe external docs snapshot\n\nFixture pinned excerpt.\n')
    write(`research/${planId}/provenance.json`, JSON.stringify({
      schemaVersion: '1.0',
      slice: planId,
      planId,
      sources: [
        { id: 'SRC-01', type: 'official-doc', title: 'Probe docs', url: 'https://example.com/docs', version: 'v1 (2026-01-01)', readAt: '2026-01-01' },
        { id: 'LOCAL-01', type: 'local-doc', title: 'Fixture landscape note', path: `research/${planId}/01-landscape.md`, version: 'fixture note 1.0', readAt: '2026-01-01' }
      ],
      entries: [
        {
          id: 'ENT-PROBE',
          kind: 'entity',
          claim: 'A probe entity has an id and a name.',
          status: 'VERIFIED',
          sourceRef: 'LOCAL-01',
          locator: `research/${planId}/01-landscape.md`,
          evidenceRef: `research/${planId}/01-landscape.md`
        },
        {
          id: 'CAP-PROBE',
          kind: 'capability',
          claim: 'The probe external API exists.',
          status: 'UNVERIFIED',
          sourceRef: 'SRC-01',
          locator: 'not read yet',
          openQuestion: 'OQ-fixture-01',
          registerIds: ['EXT-PROBE'],
          downstream: [{ artifact: `research/${planId}/04-capabilities.md`, relationship: 'capability' }]
        }
      ]
    }, null, 2) + '\n')
    write(`research/${planId}/external-dependencies.json`, JSON.stringify({
      schemaVersion: '1.0',
      planId,
      generatedAt: '2026-01-01',
      dependencies: [
        {
          registerId: 'EXT-PROBE',
          sourceRef: 'https://example.com/docs',
          localPath: `research/${planId}/pinned/probe.md`,
          title: 'Probe external docs',
          versionPin: 'probe-v1 (2026-01-01)',
          retrievedAt: '2026-01-01',
          capabilityIds: ['CAP-PROBE'],
          status: 'VERIFIED',
          aliases: ['Probe external docs']
        }
      ]
    }, null, 2) + '\n')
    // Entity schema, contract and migrations.
    write(`spec/schemas/${planId}/probe.schema.json`, JSON.stringify({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: 'spec/schemas/fixture-plan/probe.schema.json',
      title: 'Probe',
      $comment: 'PROV: ENT-PROBE',
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string', $comment: 'PROV: ENT-PROBE, CAP-PROBE' } }
    }, null, 2) + '\n')
    write('services/probe/migrations/0001_init.sql', '-- @research research/fixture-plan/research.md\nCREATE TABLE probes (\n  id TEXT PRIMARY KEY, -- @prov ENT-PROBE\n  name TEXT NOT NULL\n);\n')
    write('services/probe/migrations/0001_init.rollback.sql', '-- Fixture rollback\nDROP TABLE probes; -- @prov ENT-PROBE\n')
    // Diagram file for D-3.
    write('docs/probe/d3-sequence.mmd', '%% D-3\nsequenceDiagram\n  participant U as User\n  participant A as API\n  U->>A: POST /api/probes\n')
  } else {
    write(`research/${planId}/research.md`, `# Fixture options research index (${planId})\n\nProvenance register: research/${planId}/provenance.json\n`)
    write(`research/${planId}/provenance.json`, JSON.stringify(optionsProvenance(planId), null, 2) + '\n')
  }

  // Contract file used by both profiles (options references it as a contract entry).
  write('spec/fixture-plan-api.json', JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Fixture API', version: '0.1.0' },
    paths: { '/api/probes': { post: { operationId: 'createProbe', responses: { 201: { description: 'created' } } } } },
    components: { schemas: { Probe: { type: 'object', properties: { id: { type: 'string' } } } } }
  }, null, 2) + '\n')

  // Skills with matching frontmatter names.
  const skills = {
    'planning-runbook': '# Planning runbook (fixture)\n',
    'schema-first': '# Schema-first (fixture)\n',
    'probe-builder': '# Probe builder (fixture)\n',
    'cloudflare-deploy-access': '# Cloudflare deploy access (fixture)\n'
  }
  for (const [name, body] of Object.entries(skills)) {
    write(`.dsh/skills/${name}/SKILL.md`, `---\nname: ${name}\ndescription: Fixture skill ${name}.\n---\n\n${body}`)
  }

  write(`plans/${PLAN}`, plan ?? fixturePlanText())
  write(`plans/${MANIFEST}`, JSON.stringify(clean(manifest), null, 2) + '\n')

  if (typeof fixtures === 'function') fixtures({ write, root, manifest })
  return root
}

function runGate(root) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'plan-gate.mjs')], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000
  })
  const stdout = result.stdout || ''
  const stderr = result.stderr || ''
  return { status: result.status, stdout, stderr, output: `${stdout}\n${stderr}` }
}

function expectFailure(fixture, pattern, message) {
  const result = runGate(fixture)
  assert.notEqual(result.status, 0, `${message}: gate unexpectedly passed\n${result.output}`)
  assert.match(result.stderr + result.stdout, pattern, message)
  return result
}

function expectPass(fixture, message) {
  const result = runGate(fixture)
  assert.equal(result.status, 0, `${message}: expected PASS\n${result.output}`)
  return result
}

// ===========================================================================
// Positive cases
// ===========================================================================
test('valid v2.0 implementation manifest in in_review passes with honest MISSING gates', () => {
  const root = writeFixture({ manifest: implementationManifest() })
  const result = expectPass(root, 'valid v2.0 implementation manifest')
  assert.match(result.stdout, /PASS: plan manifest gate — 1 plan validated/)
  assert.match(result.stdout, /schema 2\.0/)
  assert.match(result.stdout, /structure "docs\/APPLICATION_STRUCTURE\.md"/)
  assert.match(result.stdout, /2 credential ref\(s\)/)
  assert.match(result.stdout, /6 artifact\(s\), 2 provenance entries, 1 open question\(s\)/)
  assert.match(result.stdout, /2 diagram\(s\)|4 diagram\(s\)/)
  assert.match(result.stdout, /citation appendix 2 row\(s\) \(1 verified, 1 unverified, 0 planned\)/)
  // Honest open items are surfaced, not hidden.
  assert.match(result.stdout, /\[open: documentationGate MISSING; schemaGate MISSING; 1 UNVERIFIED\/MISSING provenance entry; 1 open question\(s\)\]/)
  // The fixture plan text contains an https URL; it must not be flagged as an absolute path.
  assert.doesNotMatch(result.output, /absolute host path/)
})

test('valid options reduced-profile manifest with legacy apiDocs, optional design and approval anchor passes', () => {
  const root = writeFixture({
    manifest: optionsManifest(),
    plan: fixtureOptionsPlanText()
  })
  const result = expectPass(root, 'valid options manifest')
  assert.match(result.stdout, /PASS: plan manifest gate — 1 plan validated/)
  assert.match(result.stdout, /schema 2\.0/)
  assert.match(result.stdout, /citation appendix 2 row\(s\)/)
})

test('valid options manifest without the optional design block passes', () => {
  const manifest = optionsManifest()
  delete manifest.design
  const root = writeFixture({ manifest, plan: fixtureOptionsPlanText() })
  expectPass(root, 'options manifest without design')
})

test('approved implementation plan requires and accepts a passing review result with pass gates', () => {
  const manifest = implementationManifest()
  manifest.status = 'approved'
  manifest.research.gates.documentationGate = { decision: 'pass', reviewer: 'independent-doc-reviewer', checkedAt: '2026-01-01', resultPath: '.review/research-gate-fixture.json' }
  manifest.schemaRefs.schemaGate = { decision: 'pass', reviewer: 'independent-schema-reviewer', checkedAt: '2026-01-01', resultPath: '.review/schema-gate-fixture.json' }
  const root = writeFixture({
    manifest,
    fixtures: ({ write }) => {
      write('.review/gate-result-fixture.json', JSON.stringify({ decision: 'pass' }) + '\n')
      write('.review/research-gate-fixture.json', JSON.stringify({ decision: 'pass', reviewerIdentity: 'independent-doc-reviewer' }) + '\n')
      write('.review/schema-gate-fixture.json', JSON.stringify({ decision: 'pass', reviewerIdentity: 'independent-schema-reviewer' }) + '\n')
    }
  })
  const result = expectPass(root, 'approved implementation with passing review and pass gates')
  assert.doesNotMatch(result.stdout, /documentationGate MISSING|schemaGate MISSING/)
  assert.match(result.stdout, /\[open: 1 UNVERIFIED\/MISSING provenance entry; 1 open question\(s\)\]/)
})

test('in_review implementation plan does not need a plan review result file', () => {
  const manifest = implementationManifest()
  manifest.status = 'in_review'
  // resultPath points at a file that does not exist; gate must still pass.
  const root = writeFixture({ manifest })
  assert.equal(fs.existsSync(path.join(root, '.review')), false)
  expectPass(root, 'in_review without review result')
})

test('approved implementation plan without a review result file fails', () => {
  const manifest = implementationManifest()
  manifest.status = 'approved'
  const root = writeFixture({ manifest })
  expectFailure(root, /approved implementation plan needs its plan-review result file/, 'approved plan needs review result')
})

test('approved implementation plan with a failing review decision fails', () => {
  const manifest = implementationManifest()
  manifest.status = 'approved'
  const root = writeFixture({
    manifest,
    fixtures: ({ write }) => write('.review/gate-result-fixture.json', JSON.stringify({ decision: 'fail' }) + '\n')
  })
  expectFailure(root, /not a passing decision/, 'failing review decision must reject the plan')
})

// ===========================================================================
// Legacy 1.0 fails closed
// ===========================================================================
test('legacy schemaVersion 1.0 implementation manifest fails closed', () => {
  const manifest = implementationManifest()
  manifest.schemaVersion = '1.0'
  const root = writeFixture({ manifest })
  expectFailure(root, /schemaVersion must be "2\.0"/, 'legacy 1.0 must fail closed')
})

test('legacy schemaVersion 1.0 options manifest fails closed', () => {
  const manifest = optionsManifest()
  manifest.schemaVersion = '1.0'
  const root = writeFixture({ manifest, plan: fixtureOptionsPlanText() })
  expectFailure(root, /schemaVersion must be "2\.0"/, 'legacy options 1.0 must fail closed')
})

// ===========================================================================
// Required implementation blocks
// ===========================================================================
const IMPLEMENTATION_BLOCKS = [
  'applicationStructure', 'secretsAndCredentials', 'deploymentAccess',
  'research', 'schemaRefs', 'design', 'behaviourSpecs', 'journeyMap',
  'skills', 'taskGates', 'citationAppendix', 'relatedBoard'
]
for (const block of IMPLEMENTATION_BLOCKS) {
  test(`implementation manifest missing ${block} fails`, () => {
    const manifest = implementationManifest()
    delete manifest[block]
    const root = writeFixture({ manifest })
    expectFailure(root, new RegExp(block), `missing ${block} must fail`)
  })
}

test('unapproved top-level roles[] is rejected', () => {
  const manifest = implementationManifest()
  manifest.roles = [{ name: 'planner' }]
  const root = writeFixture({ manifest })
  expectFailure(root, /manifest schema: roles: is not an allowed property/, 'roles[] is not in the manifest')
})

test('extra keys in new blocks fail (closed shapes)', () => {
  const cases = [
    ['research.extra', (m) => { m.research.extra = true }],
    ['schemaRefs.extra', (m) => { m.schemaRefs.extra = true }],
    ['design.extra', (m) => { m.design.extra = true }],
    ['securityHold.extra', (m) => { m.securityHold.extra = true }],
    ['behaviourSpecs[0].extra', (m) => { m.behaviourSpecs[0].extra = true }],
    ['journeyMap[0].extra', (m) => { m.journeyMap[0].extra = true }],
    ['taskGates[0].extra', (m) => { m.taskGates[0].extra = true }]
  ]
  for (const [label, mutate] of cases) {
    const manifest = implementationManifest()
    mutate(manifest)
    const root = writeFixture({ manifest })
    expectFailure(root, new RegExp(label.replace(/[[\].]/g, '\\$&') + '.*not an allowed property'), `extra key ${label} must fail`)
  }
})

test('securityHold cannot be accepted while remediation is incomplete', () => {
  const manifest = implementationManifest()
  manifest.securityHold.accepted = true
  manifest.securityHold.remediationComplete = false
  const root = writeFixture({ manifest })
  expectFailure(root, /securityHold cannot be accepted while remediationComplete is not true/, 'hold invariant')
})

// ===========================================================================
// Pinned apiDocs (implementation)
// ===========================================================================
const API_DOC_CASES = [
  ['legacy apiDoc entry on implementation', (m) => { m.apiDocs[0] = { title: 'Legacy docs', url: 'https://example.com/docs' } }, /apiDocs\[0\]/],
  ['external doc without a version pin', (m) => { delete m.apiDocs[0].versionPin }, /apiDocs\[0\]/],
  ['external doc without url or path', (m) => { delete m.apiDocs[0].url }, /apiDocs\[0\]/],
  ['external doc without capabilityIds', (m) => { delete m.apiDocs[0].capabilityIds }, /apiDocs\[0\]/],
  ['external doc with drive-letter localPath', (m) => { m.apiDocs[0].localPath = `${DRIVE_PATH}.md` }, /apiDocs\[0\]/],
  ['external doc with unknown capability id', (m) => { m.apiDocs[0].capabilityIds = ['CAP-NOPE'] }, /unknown provenance entry CAP-NOPE/],
  ['contract doc missing on disk', (m) => { m.apiDocs[1].path = 'spec/missing-contract.json' }, /apiDocs\[1\]\.path does not exist/],
  ['contract doc invalid JSON', (m) => { m.apiDocs[1].path = 'spec/broken-contract.json' }, /is not valid JSON/],
  ['no contract entry', (m) => { m.apiDocs = [m.apiDocs[0]] }, /at least one kind:"contract"/],
  ['external doc with bad commit format', (m) => { m.apiDocs[0].commit = 'not-a-sha' }, /apiDocs\[0\]/]
]
for (const [label, mutate, pattern] of API_DOC_CASES) {
  test(`pinned apiDocs rejected: ${label}`, () => {
    const manifest = implementationManifest()
    mutate(manifest)
    const root = writeFixture({
      manifest,
      fixtures: ({ write }) => write('spec/broken-contract.json', '{ not json\n')
    })
    expectFailure(root, pattern, label)
  })
}

test('VERIFIED external doc needs retrievedAt and a pinned local snapshot when it has a url', () => {
  const noDate = implementationManifest()
  delete noDate.apiDocs[0].retrievedAt
  expectFailure(writeFixture({ manifest: noDate }), /is marked VERIFIED but has no retrievedAt read date/, 'VERIFIED external needs retrievedAt')

  const noSnapshot = implementationManifest()
  delete noSnapshot.apiDocs[0].localPath
  expectFailure(writeFixture({ manifest: noSnapshot }), /needs a pinned localPath \(snapshot\) under research\/fixture-plan\/pinned\/ or a repo-local path/, 'VERIFIED external with url needs a local pin')

  const outsidePinned = implementationManifest()
  outsidePinned.apiDocs[0].localPath = 'research/fixture-plan/04-capabilities.md'
  expectFailure(writeFixture({ manifest: outsidePinned }), /localPath must be a pinned local copy under research\/fixture-plan\/pinned\//, 'snapshot must live under pinned/')

  const missingSnapshot = implementationManifest()
  missingSnapshot.apiDocs[0].localPath = 'research/fixture-plan/pinned/missing.md'
  expectFailure(writeFixture({ manifest: missingSnapshot }), /apiDocs\[0\]\.localPath does not exist/, 'snapshot must exist on disk')
})

test('UNVERIFIED external docs need a retrieved date and matching register row, but no local snapshot', () => {
  const manifest = implementationManifest()
  manifest.apiDocs[0] = {
    title: 'Probe external docs',
    kind: 'external',
    url: 'https://example.com/docs',
    version: 'unversioned',
    retrievedAt: '2026-01-01',
    capabilityIds: ['CAP-PROBE'],
    status: 'UNVERIFIED'
  }
  const root = writeFixture({
    manifest,
    fixtures: ({ write, root: fixtureRoot }) => {
      const registerPath = path.join(fixtureRoot, `research/${PLAN_ID}/external-dependencies.json`)
      const register = JSON.parse(fs.readFileSync(registerPath, 'utf8'))
      Object.assign(register.dependencies[0], { versionPin: 'unversioned', status: 'UNVERIFIED' })
      write(`research/${PLAN_ID}/external-dependencies.json`, JSON.stringify(register, null, 2) + '\n')
    }
  })
  expectPass(root, 'UNVERIFIED external doc is honest and accepted')
  expectFailure(writeFixture({
    manifest: (() => { const m = implementationManifest(); m.apiDocs[0].localPath = 'research/fixture-plan/pinned/missing.md'; return m })()
  }), /localPath does not exist/, 'declared localPath must still exist')
})

test('external-dependency register is required for implementation plans', () => {
  const missingKind = implementationManifest()
  missingKind.research.artifacts = missingKind.research.artifacts.filter((artifact) => artifact.kind !== 'external-dependencies')
  expectFailure(writeFixture({ manifest: missingKind }), /missing: external-dependencies/, 'register artifact kind is required')

  const missingFile = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ root }) => fs.rmSync(path.join(root, 'research/fixture-plan/external-dependencies.json'))
  })
  expectFailure(missingFile, /research\.artifacts\[\d+\]\.path does not exist.*external-dependencies\.json/, 'declared register file must exist')
})

test('register rows must match exactly one external apiDocs entry with identical fields', () => {
  const unmatchedRow = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write, root }) => {
      const file = path.join(root, 'research/fixture-plan/external-dependencies.json')
      const register = JSON.parse(fs.readFileSync(file, 'utf8'))
      register.dependencies.push({
        registerId: 'EXT-GHOST', sourceRef: 'https://example.com/ghost', versionPin: 'ghost-v1', retrievedAt: '2026-01-01', capabilityIds: ['CAP-PROBE'], status: 'VERIFIED'
      })
      write('research/fixture-plan/external-dependencies.json', JSON.stringify(register, null, 2) + '\n')
    }
  })
  expectFailure(unmatchedRow, /external-dependencies EXT-GHOST sourceRef .* has no matching external apiDocs\[\] entry/, 'register row needs apiDocs entry')

  const pinDrift = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write, root }) => {
      const file = path.join(root, 'research/fixture-plan/external-dependencies.json')
      const register = JSON.parse(fs.readFileSync(file, 'utf8'))
      register.dependencies[0].versionPin = 'wrong-v1'
      write('research/fixture-plan/external-dependencies.json', JSON.stringify(register, null, 2) + '\n')
    }
  })
  expectFailure(pinDrift, /apiDocs\[0\] versionPin\/version must equal register EXT-PROBE\.versionPin/, 'version pin must match register')

  const docWithoutRow = implementationManifest()
  docWithoutRow.apiDocs.push({
    title: 'Ghost external docs', kind: 'external', url: 'https://example.com/ghost', version: 'unversioned', retrievedAt: '2026-01-01', capabilityIds: ['CAP-PROBE'], status: 'UNVERIFIED'
  })
  const docWithoutRowRoot = writeFixture({
    manifest: docWithoutRow,
    plan: fixturePlanText({ extra: 'External reference: Ghost external docs at https://example.com/ghost.' })
  })
  expectFailure(docWithoutRowRoot, /external apiDocs\[\d+\] \(Ghost external docs\) has no external-dependencies register row/, 'external apiDocs needs register row')
})

test('capability provenance must reference register rows bidirectionally', () => {
  const missingLink = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write, root }) => {
      const file = path.join(root, 'research/fixture-plan/provenance.json')
      const provenance = JSON.parse(fs.readFileSync(file, 'utf8'))
      delete provenance.entries[1].registerIds
      write('research/fixture-plan/provenance.json', JSON.stringify(provenance, null, 2) + '\n')
    }
  })
  expectFailure(missingLink, /capability CAP-PROBE is externally sourced and needs non-empty registerIds/, 'externally sourced capability needs registerIds')
})

test('unresolved external references in plan prose fail the gate', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    plan: fixturePlanText({ extra: 'Unresolved external dependency: https://unregistered.example.net/api.' })
  })
  expectFailure(root, /unresolved external reference\(s\).*url "https:\/\/unregistered\.example\.net\/api"/, 'unresolved external URL must fail')
})

// ===========================================================================
// Research bundle and provenance register
// ===========================================================================
test('missing research files are rejected', () => {
  const indexMissing = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ root }) => fs.rmSync(path.join(root, 'research/fixture-plan/research.md'))
  })
  expectFailure(indexMissing, /research\.index does not exist: research\/fixture-plan\/research\.md/, 'research index must exist')

  const provenanceMissing = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ root }) => fs.rmSync(path.join(root, 'research/fixture-plan/provenance.json'))
  })
  expectFailure(provenanceMissing, /research\.provenance does not exist/, 'provenance register must exist')

  const invalidProvenance = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('research/fixture-plan/provenance.json', '{ not json\n')
  })
  expectFailure(invalidProvenance, /research\.provenance is not valid JSON/, 'provenance must parse')
})

test('research.index and research.provenance must use the canonical research/<planId>/ paths', () => {
  const wrongIndex = implementationManifest()
  wrongIndex.research.index = 'research/other/research.md'
  expectFailure(writeFixture({ manifest: wrongIndex }), /research\.index must be research\/fixture-plan\/research\.md/, 'index path rule')

  const wrongProvenance = implementationManifest()
  wrongProvenance.research.provenance = 'research/other/provenance.json'
  expectFailure(writeFixture({ manifest: wrongProvenance }), /research\.provenance must be research\/fixture-plan\/provenance\.json/, 'provenance path rule')
})

test('plan must reference the research index and provenance register', () => {
  const manifest = implementationManifest()
  const plan = fixturePlanText().replaceAll('research/fixture-plan/research.md', 'the research index').replaceAll('research/fixture-plan/provenance.json', 'the register')
  const root = writeFixture({ manifest, plan })
  const result = expectFailure(root, /plan does not reference research\.index/, 'plan must reference research index')
  assert.match(result.stderr, /plan does not reference research\.provenance/)
})

test('research artifacts must exist, be unique and cover the required kinds', () => {
  const missingFile = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ root }) => fs.rmSync(path.join(root, 'research/fixture-plan/04-capabilities.md'))
  })
  expectFailure(missingFile, /research\.artifacts\[3\]\.path does not exist/, 'declared artifact must exist')

  const wrongKind = implementationManifest()
  wrongKind.research.artifacts = wrongKind.research.artifacts.filter((a) => a.kind !== 'capabilities')
  expectFailure(writeFixture({ manifest: wrongKind }), /research\.artifacts must include each required research bundle kind \(missing: capabilities\)/, 'required artifact kind')

  const duplicate = implementationManifest()
  duplicate.research.artifacts.push({ kind: 'oss', path: 'research/fixture-plan/02-oss.md' })
  expectFailure(writeFixture({ manifest: duplicate }), /declares duplicate kind\(s\): oss/, 'duplicate artifact kind')

  const outside = implementationManifest()
  outside.research.artifacts[0].path = 'docs/APPLICATION_STRUCTURE.md'
  expectFailure(writeFixture({ manifest: outside }), /research\.artifacts\[0\]\.path must live under research\/fixture-plan\//, 'artifact must live in the bundle')

  const unreferenced = implementationManifest()
  unreferenced.research.artifacts.push({ kind: 'sources', path: 'research/fixture-plan/06-extra.md' })
  expectFailure(writeFixture({
    manifest: unreferenced,
    fixtures: ({ write }) => write('research/fixture-plan/06-extra.md', '# Extra note\n\nNot referenced by the plan.\n')
  }), /plan does not reference research artifact research\/fixture-plan\/06-extra\.md/, 'plan must reference declared artifacts')
})

test('provenance register entries must be well-formed and resolve their pointers', () => {
  const cases = [
    ['openQuestion does not resolve', (p) => { p.entries[1].openQuestion = 'OQ-nope' }, /openQuestion "OQ-nope" does not resolve to an open question with a probe/],
    ['VERIFIED entry without sourceRef', (p) => { delete p.entries[0].sourceRef }, /status VERIFIED requires sourceRef/],
    ['VERIFIED entry with unknown sourceRef', (p) => { p.entries[0].sourceRef = 'SRC-99' }, /sourceRef "SRC-99" does not resolve to a source in sources\[\]/],
    ['VERIFIED entry without locator', (p) => { delete p.entries[0].locator }, /status VERIFIED requires a locator/],
    ['VERIFIED entry without evidenceRef', (p) => { delete p.entries[0].evidenceRef }, /status VERIFIED requires an evidenceRef/],
    ['source without readAt', (p) => { delete p.sources[0].readAt }, /must record readAt as YYYY-MM-DD/],
    ['source without a version or commit pin', (p) => { delete p.sources[0].version }, /must record a version or commit pin/],
    ['unversioned source without a dated snapshot', (p) => { p.sources[0].version = 'unversioned' }, /needs a dated snapshotPath under research\/fixture-plan\/sources\//],
    ['source with non-https url', (p) => { p.sources[0].url = 'http://example.com/docs' }, /url must be https/],
    ['bad entry id', (p) => { p.entries[0].id = 'R-01' }, /id must match \(CAP\|CON\|ENT\|FLD\|API\|DEC\|REJ\)/],
    ['duplicate entry id', (p) => { p.entries[1].id = 'ENT-PROBE' }, /duplicate provenance entry id ENT-PROBE/],
    ['unknown status', (p) => { p.entries[1].status = 'MAYBE' }, /status must be VERIFIED\|UNVERIFIED\|MISSING\|INFERRED/],
    ['unknown kind', (p) => { p.entries[1].kind = 'note' }, /kind must be capability\|constraint\|entity\|field\|api\|decision\|rejected-option/],
    ['UNVERIFIED entry without openQuestion', (p) => { delete p.entries[1].openQuestion }, /status UNVERIFIED requires openQuestion/],
    ['downstream artifact missing on disk', (p) => { p.entries[1].downstream = [{ artifact: 'research/fixture-plan/missing.md', relationship: 'capability' }] }, /downstream\[0\]\.artifact does not exist/],
    ['downstream bad relationship', (p) => { p.entries[1].downstream = [{ artifact: 'research/fixture-plan/04-capabilities.md', relationship: 'relates' }] }, /relationship must be justifies\|informs\|capability\|asserted-by-schema-unverified/],
    ['slice mismatch', (p) => { p.slice = 'other-slice' }, /slice "other-slice" must equal planId "fixture-plan"/],
    ['empty entries', (p) => { p.entries = [] }, /non-empty entries array/]
  ]
  for (const [label, mutate, pattern] of cases) {
    const root = writeFixture({
      manifest: implementationManifest(),
      fixtures: ({ write, root: fixtureRoot }) => {
        const provPath = path.join(fixtureRoot, 'research/fixture-plan/provenance.json')
        const prov = JSON.parse(fs.readFileSync(provPath, 'utf8'))
        mutate(prov)
        write('research/fixture-plan/provenance.json', JSON.stringify(prov, null, 2) + '\n')
      }
    })
    expectFailure(root, pattern, `provenance: ${label}`)
  }
})

test('open questions require a probe', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('research/fixture-plan/open-questions.json', JSON.stringify({ openQuestions: [{ id: 'OQ-fixture-01', question: 'Is the probe API available?', probe: '' }] }) + '\n')
  })
  expectFailure(root, /open question OQ-fixture-01 is missing a probe/, 'open question needs a probe')
})

test('a VERIFIED/INFERRED provenance entry requires a sources[] register', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write, root: fixtureRoot }) => {
      const provPath = path.join(fixtureRoot, 'research/fixture-plan/provenance.json')
      const prov = JSON.parse(fs.readFileSync(provPath, 'utf8'))
      delete prov.sources
      write('research/fixture-plan/provenance.json', JSON.stringify(prov, null, 2) + '\n')
    }
  })
  expectFailure(root, /needs a non-empty sources\[\] register/, 'VERIFIED entries need sources')
})

// ===========================================================================
// schemaRefs: entities, migrations, schema gate, provenance pointers
// ===========================================================================
test('bad schemaRefs provenance and pointer references are rejected', () => {
  const cases = [
    ['entity researchEntries unknown id', (m) => { m.schemaRefs.entities[0].researchEntries = ['ENT-NOPE'] }, /schemaRefs\.entities\[0\]\.researchEntries: unknown research entry ENT-NOPE/],
    ['migration researchEntries unknown id', (m) => { m.schemaRefs.migrations[0].researchEntries = ['ENT-NOPE'] }, /schemaRefs\.migrations\[0\]\.researchEntries: unknown research entry ENT-NOPE/],
    ['openapiPointer does not resolve', (m) => { m.schemaRefs.entities[0].openapiPointer = '#/components/schemas/Missing' }, /openapiPointer #\/components\/schemas\/Missing does not resolve/],
    ['table not created by any migration', (m) => { m.schemaRefs.entities[0].tables = ['ghost_table'] }, /table "ghost_table" is not created \(CREATE TABLE\)/],
    ['entity jsonSchema outside spec/schemas/<planId>/', (m) => { m.schemaRefs.entities[0].jsonSchema = `research/${PLAN_ID}/03-specs/schemas/probe.schema.json` }, /must live under spec\/schemas\/fixture-plan\//],
    ['entity jsonSchema missing on disk', (m) => { m.schemaRefs.entities[0].jsonSchema = 'spec/schemas/fixture-plan/missing.schema.json' }, /jsonSchema does not exist/],
    ['migration path missing on disk', (m) => { m.schemaRefs.migrations[0].path = 'services/probe/migrations/0009_missing.sql' }, /migrations\[0\]\.path does not exist/],
    ['rollback path missing on disk', (m) => { m.schemaRefs.migrations[0].rollbackPath = 'services/probe/migrations/0009_missing.rollback.sql' }, /rollbackPath does not exist/],
    ['empty engineEvidence', (m) => { m.schemaRefs.migrations[0].engineEvidence = '' }, /migrations\[0\]\.engineEvidence/]
  ]
  for (const [label, mutate, pattern] of cases) {
    const manifest = implementationManifest()
    mutate(manifest)
    expectFailure(writeFixture({ manifest }), pattern, label)
  }
})

test('entity JSON Schema problems are rejected: invalid JSON, not a schema, bad PROV $comment', () => {
  const invalidJson = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('spec/schemas/fixture-plan/probe.schema.json', '{ not json\n')
  })
  expectFailure(invalidJson, /jsonSchema .*invalid JSON/, 'invalid JSON schema file')

  const notSchema = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('spec/schemas/fixture-plan/probe.schema.json', '{}\n')
  })
  expectFailure(notSchema, /does not look like a JSON Schema/, 'empty object is not a schema')

  const badComment = implementationManifest()
  badComment.schemaRefs.entities[0].researchEntries = ['ENT-PROBE']
  const root = writeFixture({
    manifest: badComment,
    fixtures: ({ write }) => write('spec/schemas/fixture-plan/probe.schema.json', JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', $comment: 'PROV: ENT-NOPE', properties: { id: { type: 'string' } } }) + '\n')
  })
  expectFailure(root, /cites unknown provenance entry ENT-NOPE in a PROV \$comment/, 'PROV $comment must resolve')
})

test('migration and rollback @prov citations must resolve to provenance entries', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('services/probe/migrations/0001_init.sql', 'CREATE TABLE probes (\n  id TEXT PRIMARY KEY, -- @prov ENT-NOPE\n  name TEXT NOT NULL\n);\n')
  })
  expectFailure(root, /cites unknown provenance entry ENT-NOPE via @prov/, '@prov citation must resolve')

  const rollbackRoot = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('services/probe/migrations/0001_init.rollback.sql', 'DROP TABLE probes; -- @prov ENT-NOPE\n')
  })
  expectFailure(rollbackRoot, /rollbackPath .* cites unknown provenance entry ENT-NOPE via @prov/, 'rollback @prov citation must resolve')
})

test('migration rollback file must exist and be non-empty', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('services/probe/migrations/0001_init.rollback.sql', '\n')
  })
  expectFailure(root, /rollbackPath .* is empty/, 'rollback must be non-empty')
})

test('schema gate: pass requires reviewer, checkedAt and an existing passing result', () => {
  const base = () => {
    const m = implementationManifest()
    m.status = 'in_review'
    return m
  }
  const noReviewer = base()
  noReviewer.schemaRefs.schemaGate = { decision: 'pass', checkedAt: '2026-01-01', resultPath: '.review/schema-gate-fixture.json' }
  expectFailure(writeFixture({
    manifest: noReviewer,
    fixtures: ({ write }) => write('.review/schema-gate-fixture.json', JSON.stringify({ decision: 'pass' }) + '\n')
  }), /schemaRefs\.schemaGate\.reviewer is required/, 'pass needs reviewer')

  const noCheckedAt = base()
  noCheckedAt.schemaRefs.schemaGate = { decision: 'pass', reviewer: 'independent-schema-reviewer', resultPath: '.review/schema-gate-fixture.json' }
  expectFailure(writeFixture({
    manifest: noCheckedAt,
    fixtures: ({ write }) => write('.review/schema-gate-fixture.json', JSON.stringify({ decision: 'pass' }) + '\n')
  }), /schemaRefs\.schemaGate\.checkedAt must be a YYYY-MM-DD date/, 'pass needs checkedAt')

  const missingResult = base()
  missingResult.schemaRefs.schemaGate = { decision: 'pass', reviewer: 'independent-schema-reviewer', checkedAt: '2026-01-01', resultPath: '.review/schema-gate-missing.json' }
  expectFailure(writeFixture({ manifest: missingResult }), /schemaRefs\.schemaGate\.resultPath does not exist/, 'pass needs existing result file')

  const failingResult = base()
  failingResult.schemaRefs.schemaGate = { decision: 'pass', reviewer: 'independent-schema-reviewer', checkedAt: '2026-01-01', resultPath: '.review/schema-gate-fixture.json' }
  expectFailure(writeFixture({
    manifest: failingResult,
    fixtures: ({ write }) => write('.review/schema-gate-fixture.json', JSON.stringify({ decision: 'fail' }) + '\n')
  }), /schemaGate result at \.review\/schema-gate-fixture\.json is not a passing decision/, 'pass needs a passing recorded result')

  const docGate = base()
  docGate.research.gates.documentationGate = { decision: 'pass', reviewer: 'independent-doc-reviewer', checkedAt: '2026-01-01', resultPath: '.review/research-gate-fixture.json' }
  expectFailure(writeFixture({ manifest: docGate }), /research\.gates\.documentationGate\.resultPath does not exist/, 'documentation gate pass needs result file')
})

test('approved plan cannot carry MISSING gates', () => {
  const manifest = implementationManifest()
  manifest.status = 'approved'
  const root = writeFixture({
    manifest,
    fixtures: ({ write }) => write('.review/gate-result-fixture.json', JSON.stringify({ decision: 'pass' }) + '\n')
  })
  const result = expectFailure(root, /research\.gates\.documentationGate\.decision must be "pass" for an approved plan/, 'approved needs pass documentation gate')
  assert.match(result.stderr, /schemaRefs\.schemaGate\.decision must be "pass" for an approved plan/)
})

// ===========================================================================
// Design: diagrams, file structure, module map, mirrors
// ===========================================================================
test('diagram anchors must resolve to a heading with a Mermaid block tagged D-n', () => {
  const noHeading = implementationManifest()
  noHeading.design.diagrams[0].anchor = 'No such heading'
  expectFailure(writeFixture({ manifest: noHeading }), /anchor heading "No such heading" not found in the plan/, 'anchor heading must exist')

  const plan = fixturePlanText().replace('%% D-1\n', '')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan }), /has no Mermaid block tagged D-1 under anchor "Context diagram"/, 'anchor section needs its mermaid block tagged D-1')

  const noSectionBlock = fixturePlanText().replace('### Context diagram', '### Unrelated heading')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: noSectionBlock }), /anchor heading "Context diagram" not found/, 'heading must match the anchor text')
})

test('diagram files must be Mermaid with the right extension and tag', () => {
  const badExt = implementationManifest()
  badExt.design.diagrams[2].path = 'docs/probe/d3-sequence.png'
  expectFailure(writeFixture({
    manifest: badExt,
    fixtures: ({ write }) => write('docs/probe/d3-sequence.png', 'not a diagram')
  }), /extension must be \.mmd, \.mermaid or \.md/, 'diagram extension rule')

  expectFailure(writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ root }) => fs.rmSync(path.join(root, 'docs/probe/d3-sequence.mmd'))
  }), /diagrams\[2\] \(D-3\): does not exist/, 'diagram file must exist')

  expectFailure(writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('docs/probe/d3-sequence.mmd', 'this is not a mermaid diagram\n')
  }), /does not contain a recognised Mermaid diagram keyword/, 'diagram file needs a Mermaid keyword')

  expectFailure(writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('docs/probe/d3-sequence.mmd', 'sequenceDiagram\n  A->>B: hi\n')
  }), /does not contain the diagram tag D-3/, 'diagram file needs its D-n tag')
})

test('diagram kinds, workflow references and coverage are enforced', () => {
  const missingKind = implementationManifest()
  missingKind.design.diagrams[1] = { id: 'D-2', kind: 'er', type: 'mermaid', caption: 'Entity relationships', workflowIds: ['W1'], anchor: 'Context diagram' }
  expectFailure(writeFixture({ manifest: missingKind }), /missing required diagram kind\(s\): dataflow/, 'kind coverage requires dataflow')

  const unknownDiagram = implementationManifest()
  unknownDiagram.design.workflows[0].diagramIds.push('D-9')
  expectFailure(writeFixture({ manifest: unknownDiagram }), /workflow W1 references unknown diagram D-9/, 'workflow diagramIds must resolve')

  const orphanWorkflow = implementationManifest()
  orphanWorkflow.design.workflows.push({
    id: 'W2', name: 'Second flow', entrypoint: 'GET /api/probes', steps: ['read'], invariants: ['INV-02'], failureModes: ['none'], diagramIds: ['D-1']
  })
  const result = expectFailure(writeFixture({ manifest: orphanWorkflow }), /workflow W2 is not referenced by any design\.diagrams\[\]\.workflowIds/, 'every workflow needs a diagram')
  assert.match(result.stderr, /plan does not reference workflow|W2/)
})

test('fileStructure actions must match disk state and stay inside approved roots', () => {
  const createExists = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('services/probe/test/probe.test.mjs', '// already here\n')
  })
  expectFailure(createExists, /is declared create but already exists on disk/, 'create path must not exist yet')

  const modifyMissing = implementationManifest()
  modifyMissing.design.fileStructure[0].path = 'services/probe/src/missing.js'
  const result = expectFailure(writeFixture({ manifest: modifyMissing }), /is declared modify but does not exist on disk/, 'modify path must exist')
  assert.match(result.stderr, /plan does not reference|missing\.js|moduleMap/)

  const outsideRoots = implementationManifest()
  outsideRoots.applicationStructure.approvedRoots = ['plans']
  expectFailure(writeFixture({ manifest: outsideRoots }), /not inside any applicationStructure\.approvedRoots entry/, 'file paths must stay in approved roots')
})

test('moduleMap entries and mirrors are enforced', () => {
  const unknownModule = implementationManifest()
  unknownModule.design.moduleMap[0].module = 'services/probe/src/ghost.js'
  expectFailure(writeFixture({ manifest: unknownModule }), /module services\/probe\/src\/ghost\.js does not exist and is not a create\/modify entry/, 'module must resolve')

  const unknownDep = implementationManifest()
  unknownDep.design.moduleMap[0].dependsOn = ['services/probe/src/ghost.js']
  expectFailure(writeFixture({ manifest: unknownDep }), /dependsOn: services\/probe\/src\/ghost\.js does not exist/, 'dependsOn must resolve')

  const paramMismatch = implementationManifest()
  paramMismatch.design.parameterSource = 'settings/other.json'
  expectFailure(writeFixture({ manifest: paramMismatch }), /design\.parameterSource must equal applicationStructure\.parameterSource/, 'parameterSource mirror')

  const credMismatch = implementationManifest()
  credMismatch.design.credentialRefs = ['CLOUDFLARE_API_TOKEN']
  expectFailure(writeFixture({ manifest: credMismatch }), /design\.credentialRefs must equal secretsAndCredentials\.credentialRefs/, 'credentialRefs mirror')
})

// ===========================================================================
// behaviourSpecs, journeyMap, skills, taskGates
// ===========================================================================
test('behaviour specifications: command, coverage and task gate coverage are enforced', () => {
  const badCommand = implementationManifest()
  badCommand.behaviourSpecs[0].command = 'npm run not-declared'
  expectFailure(writeFixture({ manifest: badCommand }), /behaviourSpecs\[0\]\.command "npm run not-declared" is not in validationMethod\.commands or completionValidation\.commands/, 'command must be declared')

  const plan = fixturePlanText({ extra: 'REQ-002 is also stated here without a behaviour spec.' })
  expectFailure(writeFixture({ manifest: implementationManifest(), plan }), /no behaviour spec covers requirement REQ-002/, 'every REQ token needs a behaviour spec')

  const missingTest = implementationManifest()
  missingTest.behaviourSpecs[0].testRef = 'services/probe/test/missing.test.mjs'
  expectFailure(writeFixture({ manifest: missingTest }), /behaviourSpecs\[0\]\.testRef services\/probe\/test\/missing\.test\.mjs: does not exist and is not declared create\/modify/, 'testRef must exist or be declared')

  const ungated = implementationManifest()
  ungated.behaviourSpecs.push({ ...implementationManifest().behaviourSpecs[0], id: 'B-02' })
  const result = expectFailure(writeFixture({ manifest: ungated }), /behaviour spec B-02 is not covered by any taskGates\[\]\.behaviourSpecIds/, 'every behaviour spec needs a task gate')
  assert.match(result.stderr, /plan does not reference behaviour spec B-02/)
})

test('journey map evidence and api routes must resolve', () => {
  const badEvidence = implementationManifest()
  badEvidence.journeyMap[0].servedBy[0].evidence = 'services/probe/src/missing.js'
  expectFailure(writeFixture({ manifest: badEvidence }), /journeyMap\[0\]\.servedBy\[0\]\.evidence services\/probe\/src\/missing\.js: does not exist/, 'journey evidence must resolve')

  const badRef = implementationManifest()
  badRef.journeyMap[0].servedBy[0].ref = 'POST /api/ghost'
  expectFailure(writeFixture({ manifest: badRef }), /does not resolve: route \/api\/ghost does not appear in the plan/, 'journey api route must appear in the plan')

  const badTestRef = implementationManifest()
  badTestRef.journeyMap[0].testRef = 'services/probe/test/missing.test.mjs'
  expectFailure(writeFixture({ manifest: badTestRef }), /journeyMap\[0\]\.testRef services\/probe\/test\/missing\.test\.mjs: does not exist/, 'journey testRef must resolve')
})

test('skills: required roles, repo SKILL.md resolution, frontmatter name and plugin declaration', () => {
  const missingRole = implementationManifest()
  missingRole.skills = missingRole.skills.filter((skill) => skill.role !== 'release-operator')
  expectFailure(writeFixture({ manifest: missingRole }), /no skill declared for required role release-operator/, 'required roles must be covered')

  const missingPath = implementationManifest()
  missingPath.skills[0].path = '.dsh/skills/missing/SKILL.md'
  expectFailure(writeFixture({ manifest: missingPath }), /skills\[0\]\.path does not exist: \.dsh\/skills\/missing\/SKILL\.md/, 'repo skill path must exist')

  const wrongName = implementationManifest()
  wrongName.skills[0].name = 'wrong-name'
  expectFailure(writeFixture({ manifest: wrongName }), /skills\[0\]\.name "wrong-name" does not match frontmatter name "planning-runbook"/, 'frontmatter name must match')

  const noPlugin = implementationManifest()
  delete noPlugin.skills[3].plugin
  expectFailure(writeFixture({ manifest: noPlugin }), /skills\[3\]\.plugin/, 'plugin skill needs plugin name')

  const noPath = implementationManifest()
  delete noPath.skills[0].path
  expectFailure(writeFixture({ manifest: noPath }), /skills\[0\]\.path/, 'repo skill needs a path')

  const notSkillFile = implementationManifest()
  notSkillFile.skills[0].path = 'research/fixture-plan/01-landscape.md'
  expectFailure(writeFixture({ manifest: notSkillFile }), /skills\[0\]\.path must end with \/SKILL\.md/, 'repo skill must be a SKILL.md file')

  const plan = fixturePlanText().replaceAll('planning-runbook', 'the runbook')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan }), /plan does not reference skill planning-runbook/, 'plan must reference every skill')
})

test('task gates: boardTaskId is required, unique and set-equal to relatedBoard.taskIds', () => {
  const notOnBoard = implementationManifest()
  notOnBoard.taskGates[0].boardTaskId = 'T-9999'
  expectFailure(writeFixture({ manifest: notOnBoard }), /taskGates\[\]\.boardTaskId must agree with relatedBoard\.taskIds \(missing on board: T-9999; unused board task: T-1001\)/, 'boardTaskId must be on the board')

  const extraBoardTask = implementationManifest()
  extraBoardTask.relatedBoard.taskIds = ['T-1001', 'T-1002']
  expectFailure(writeFixture({ manifest: extraBoardTask }), /must agree with relatedBoard\.taskIds \(missing on board: none; unused board task: T-1002\)/, 'board task must be claimed by a task gate')

  const duplicateGate = implementationManifest()
  duplicateGate.taskGates.push({ ...implementationManifest().taskGates[0], cardId: 'PC-02', gateId: 'GATE-001' })
  expectFailure(writeFixture({ manifest: duplicateGate }), /duplicate gateId GATE-001/, 'gateId must be unique')

  const duplicateBoard = implementationManifest()
  duplicateBoard.taskGates.push({ ...implementationManifest().taskGates[0], cardId: 'PC-02', gateId: 'GATE-002' })
  expectFailure(writeFixture({ manifest: duplicateBoard }), /duplicate boardTaskId T-1001/, 'boardTaskId must be unique')

  const goalMismatch = implementationManifest()
  goalMismatch.taskGates[0].goalId = 'G-2'
  expectFailure(writeFixture({ manifest: goalMismatch }), /taskGates\[0\]\.goalId must equal relatedBoard\.goalId \(G-1\)/, 'goalId must mirror relatedBoard.goalId')

  const badSpec = implementationManifest()
  badSpec.taskGates[0].behaviourSpecIds = ['B-99']
  expectFailure(writeFixture({ manifest: badSpec }), /taskGates\[0\]\.behaviourSpecIds: unknown behaviour spec B-99/, 'behaviourSpecIds must resolve')

  const plan = fixturePlanText().replaceAll('GATE-001', 'the gate')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan }), /plan does not reference task gate GATE-001/, 'plan must reference gate ids')
})

// ===========================================================================
// Citation appendix
// ===========================================================================
test('citation appendix table is parsed and reconciled with the manifest counts', () => {
  const headingMissing = fixturePlanText().replace('### Citation verification appendix', '### Appendix without the required title')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: headingMissing }), /citationAppendix: heading "Citation verification appendix" not found in the plan/, 'heading must be present')

  const header = fixturePlanText().replace('| Id | Claim | Command run | Real output or exit code | Status |', '| Id | Claim | Command run | Real output or exit code | Verdict |')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: header }), /header is missing "status"/, 'header must carry the required columns')

  const placeholder = fixturePlanText().replace('| v24.6.0 | VERIFIED |', '| TBD | VERIFIED |')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: placeholder }), /placeholder output "TBD" for a VERIFIED row/, 'VERIFIED rows need real output')

  const badStatus = fixturePlanText().replace('| v24.6.0 | VERIFIED |', '| v24.6.0 | PASS |')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: badStatus }), /status must start with VERIFIED or UNVERIFIED, got "PASS"/, 'status prefix rule')

  const fourCells = fixturePlanText().replace('| C-02 | Upstream was not fetched | not executed | not fetched | UNVERIFIED |', '| C-02 | Upstream was not fetched | not executed | UNVERIFIED |')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: fourCells }), /citation row 2 must have 5 cells/, 'every row needs 5 cells')

  const noSeparator = fixturePlanText().replace('| --- | --- | --- | --- | --- |', '| not a separator |')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: noSeparator }), /citation table is missing its separator row/, 'table needs a separator row')

  const totalMismatch = implementationManifest()
  totalMismatch.citationAppendix.total = 3
  expectFailure(writeFixture({ manifest: totalMismatch }), /citationAppendix\.total is 3 but the plan appendix has 2/, 'total must reconcile')

  const plannedMismatch = implementationManifest()
  plannedMismatch.citationAppendix.planned = 1
  expectFailure(writeFixture({ manifest: plannedMismatch }), /citationAppendix\.planned is 1 but the plan appendix has 0/, 'planned must reconcile')

  const zeroVerified = fixturePlanText().replace('| v24.6.0 | VERIFIED |', '| v24.6.0 | UNVERIFIED |')
  const zeroManifest = implementationManifest()
  zeroManifest.citationAppendix = { heading: 'Citation verification appendix', total: 2, verified: 1, unverified: 1, planned: 0 }
  const result = expectFailure(writeFixture({ manifest: zeroManifest, plan: zeroVerified }), /citationAppendix\.verified is 1 but the plan appendix has 0/, 'verified rows must reconcile')
  assert.match(result.stderr, /citationAppendix\.verified must be at least 1/)
})

test('planned UNVERIFIED rows are counted only with the (planned) marker', () => {
  const plan = fixturePlanText().replace('| not executed | not fetched | UNVERIFIED |', '| not executed | not fetched | UNVERIFIED (planned) |')
  const manifest = implementationManifest()
  manifest.citationAppendix = { heading: 'Citation verification appendix', total: 2, verified: 1, unverified: 1, planned: 1 }
  expectPass(writeFixture({ manifest, plan }), 'planned row is counted')
})

// ===========================================================================
// Forbidden text: absolute paths and secret-file names
// ===========================================================================
for (const [label, secretRef] of SECRET_REF_CASES) {
  test(`plan text containing a forbidden secret-file reference fails: ${label}`, () => {
    const manifest = implementationManifest()
    const root = writeFixture({
      manifest,
      plan: fixturePlanText({ extra: `The deploy step reads ${secretRef} from disk.` })
    })
    expectFailure(root, /forbidden secret-file reference/, `${label} in plan text must fail`)
  })
}

test('manifest free text containing a forbidden secret-file reference fails', () => {
  const manifest = implementationManifest()
  manifest.secretsAndCredentials.source = `Reads ${SECRET_REF_CASES[0][1]} at runtime`
  expectFailure(writeFixture({ manifest }), /forbidden secret-file reference/, 'secret-file reference in manifest text')

  const tokenManifest = implementationManifest()
  tokenManifest.title = `Fixture using ${SECRET_REF_CASES[4][1]}`
  expectFailure(writeFixture({ manifest: tokenManifest }), /forbidden secret-file reference/, 'token-file reference in manifest text')
})

test('drive-letter paths in plan and manifest free text fail', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    plan: fixturePlanText({ extra: `Local checkout: ${DRIVE_PATH}/repo.` })
  })
  const result = expectFailure(root, /absolute host path is not allowed/, 'absolute host path in plan text')
  assert.match(result.stderr, /fixture\.plan\.md:\d+:/, 'error should include the plan file and line')

  const manifestPath = implementationManifest()
  manifestPath.title = `Fixture stored at ${DRIVE_PATH}`
  expectFailure(writeFixture({ manifest: manifestPath }), /absolute host path is not allowed/, 'absolute host path in manifest text')
})

test('absolute paths are rejected in every manifest path field', () => {
  const cases = [
    ['planFile', (m) => { m.planFile = `${DRIVE_PATH}/plans/${PLAN}` }, /planFile/],
    ['openSourceRepos[0].localPath', (m) => { m.openSourceRepos[0].localPath = DRIVE_PATH }, /localPath/],
    ['apiDocs[0].localPath', (m) => { m.apiDocs[0].localPath = `${DRIVE_PATH}.md` }, /apiDocs\[0\]/],
    ['apiDocs[1].path', (m) => { m.apiDocs[1].path = DRIVE_PATH }, /apiDocs\[1\]/],
    ['planReview.resultPath', (m) => { m.planReview.resultPath = `${DRIVE_PATH}.json` }, /resultPath/],
    ['applicationStructure.structureDoc', (m) => { m.applicationStructure.structureDoc = DRIVE_PATH }, /structureDoc/],
    ['applicationStructure.approvedRoots[0] drive path', (m) => { m.applicationStructure.approvedRoots = [DRIVE_PATH] }, /approvedRoots\[0\]/],
    ['applicationStructure.approvedRoots[0] rooted path', (m) => { m.applicationStructure.approvedRoots = [ROOTED_PATH] }, /approvedRoots\[0\]/],
    ['applicationStructure.layout[0].path', (m) => { m.applicationStructure.layout[0].path = DRIVE_PATH }, /layout\[0\]\.path/],
    ['deploymentAccess.tooling', (m) => { m.deploymentAccess.tooling = DRIVE_PATH }, /tooling/],
    ['research.index', (m) => { m.research.index = `${DRIVE_PATH}/research.md` }, /research\.index/],
    ['research.artifacts[0].path', (m) => { m.research.artifacts[0].path = `${DRIVE_PATH}.md` }, /research\.artifacts\[0\]/],
    ['schemaRefs.entities[0].jsonSchema', (m) => { m.schemaRefs.entities[0].jsonSchema = `${DRIVE_PATH}.json` }, /jsonSchema/],
    ['schemaRefs.migrations[0].path', (m) => { m.schemaRefs.migrations[0].path = `${DRIVE_PATH}.sql` }, /migrations\[0\]\.path/],
    ['design.diagrams[2].path', (m) => { m.design.diagrams[2].path = `${DRIVE_PATH}.mmd` }, /design\.diagrams\[2\]\.path/],
    ['design.fileStructure[0].path', (m) => { m.design.fileStructure[0].path = DRIVE_PATH }, /fileStructure\[0\]\.path/],
    ['behaviourSpecs[0].testRef', (m) => { m.behaviourSpecs[0].testRef = `${DRIVE_PATH}.mjs` }, /testRef/],
    ['journeyMap[0].servedBy[0].evidence', (m) => { m.journeyMap[0].servedBy[0].evidence = DRIVE_PATH }, /evidence/],
    ['skills[0].path', (m) => { m.skills[0].path = `${DRIVE_PATH}/SKILL.md` }, /skills\[0\]\.path/]
  ]
  for (const [label, mutate, pattern] of cases) {
    const manifest = implementationManifest()
    mutate(manifest)
    const root = writeFixture({ manifest })
    expectFailure(root, pattern, `${label} must reject an absolute path`)
  }
})

test('parent-directory escape is rejected in manifest path fields', () => {
  const manifest = implementationManifest()
  manifest.applicationStructure.structureDoc = '../outside/APPLICATION_STRUCTURE.md'
  expectFailure(writeFixture({ manifest }), /structureDoc/, 'parent-directory segments must be rejected')
})

test('forbidden absolute paths and secret-file references in referenced artifacts are rejected', () => {
  const secretInResearch = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('research/fixture-plan/01-landscape.md', `# Landscape\n\nIt mentions ${SECRET_REF_CASES[0][1]}.\n`)
  })
  const researchResult = expectFailure(secretInResearch, /forbidden secret-file reference/, 'secret-file reference in referenced research artifact')
  assert.match(researchResult.stderr, /research\/fixture-plan\/01-landscape\.md:\d+:/, 'scan label names the artifact')

  const driveInSchema = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('spec/schemas/fixture-plan/probe.schema.json', JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', description: `checkout ${DRIVE_PATH}/repo`, properties: { id: { type: 'string' } } }) + '\n')
  })
  expectFailure(driveInSchema, /absolute host path is not allowed/, 'drive path in referenced schema artifact')

  const secretInMigration = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('services/probe/migrations/0001_init.rollback.sql', `-- reads ${SECRET_REF_CASES[0][1]}\nDROP TABLE probes;\n`)
  })
  expectFailure(secretInMigration, /forbidden secret-file reference/, 'secret-file reference in referenced rollback')
})

// ===========================================================================
// Headings
// ===========================================================================
test('implementation plan requires all plan-standard headings', () => {
  const cases = [
    ['research heading', '## 5. Research and provenance', /Research and provenance/],
    ['schema-first heading', '## 6. Schema-first data contracts', /Schema-first data contracts/],
    ['machine-readable interfaces heading', '## 7. Machine-readable interfaces', /Machine-readable interfaces/],
    ['system logic heading', '## 8. System logic and how it works', /System logic and how it works/],
    ['API docs heading', '## 12. API docs and capabilities', /API docs and capabilities/],
    ['behaviour specifications heading', '## 13. Behaviour specifications and acceptance tests', /Behaviour specifications and acceptance tests/],
    ['journey map heading', '## 14. Journey map', /Journey map/],
    ['skills heading', '## 15. Skills and role identities', /Skills and role identities/],
    ['task cards heading', '## 16. Task cards and completion gates', /Task cards and completion gates/]
  ]
  for (const [label, heading, pattern] of cases) {
    const plan = fixturePlanText().replace(heading, '## Replaced heading')
    expectFailure(writeFixture({ manifest: implementationManifest(), plan }), pattern, `missing ${label}`)
  }
})

test('implementation plan must reference its structureDoc, parameterSource and manifest', () => {
  const manifest = implementationManifest()
  const plan = fixturePlanText()
    .replaceAll('docs/APPLICATION_STRUCTURE.md', 'the structure document')
    .replaceAll('settings/cloudflare.json', 'the parameter source')
  const root = writeFixture({ manifest, plan })
  const result = expectFailure(root, /structureDoc/, 'plan must reference structureDoc')
  assert.match(result.stderr, /parameterSource/)

  const noManifestRef = fixturePlanText().replaceAll(`plans/${MANIFEST}`, 'the manifest').replaceAll(MANIFEST, 'manifest')
  expectFailure(writeFixture({ manifest: implementationManifest(), plan: noManifestRef }), /plan does not reference its manifest/, 'plan must reference its manifest')
})

test('options plan is not forced through implementation-only headings', () => {
  // fixtureOptionsPlanText has none of the implementation headings, and passes.
  const root = writeFixture({ manifest: optionsManifest(), plan: fixtureOptionsPlanText() })
  expectPass(root, 'options reduced headings')
})

// ===========================================================================
// Schema is authoritative: schema/gate drift and missing schema fail closed
// ===========================================================================
test('gate fails closed when the schema drops the conditional requirement for a new block', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      schema.then.required = schema.then.required.filter((block) => block !== 'research')
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'schema weakening must fail the gate')
  assert.match(result.stderr, /missing research/)
})

test('gate fails closed when implementation apiDocs are weakened to allow legacy entries', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      schema.then.properties.apiDocs.items.$ref = '#/$defs/apiDocEntry'
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'legacy apiDocs on implementation must not be allowed by the schema')
  assert.match(result.stderr, /apiDocs/)
})

test('gate fails closed when the schema weakens citationAppendix.verified', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      delete schema.properties.citationAppendix.properties.verified.minimum
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'weakened citation verified constraint must fail the gate')
  assert.match(result.stderr, /verified/)
})

test('gate fails closed when the schema weakens skills repo/plugin resolution', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      delete schema.properties.skills.items.then
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'weakened skills resolution must fail the gate')
  assert.match(result.stderr, /skills/)
})

test('gate fails closed when the schema weakens schemaVersion to 1.0', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      schema.properties.schemaVersion.const = '1.0'
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'schemaVersion weakening must fail the gate')
  assert.match(result.stderr, /schemaVersion|2\.0/)
})

test('gate fails closed when the schema drops the implementation diagram minimum', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      delete schema.then.properties.design.properties.diagrams.minItems
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'weakened diagram minimum must fail the gate')
  assert.match(result.stderr, /diagrams/)
})

test('gate fails closed when the schema opens up a closed block', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      schema.properties.research.additionalProperties = true
    }
  })
  const result = expectFailure(root, /schema\/gate contract drift/, 'opened research block must fail the gate')
  assert.match(result.stderr, /closed research block/)
})

test('gate fails closed when the schema uses a keyword the validator does not implement', () => {
  const manifest = implementationManifest()
  const root = writeFixture({
    manifest,
    schemaMutate: (schema) => {
      schema.properties.title.maxLength = 10
    }
  })
  expectFailure(root, /schema\/gate contract drift.*maxLength/, 'unsupported schema keywords must fail closed')
})

test('gate fails when the schema file is missing', () => {
  const manifest = implementationManifest()
  const root = writeFixture({ manifest, omitSchema: true })
  expectFailure(root, /cannot load spec\/plan-manifest\.schema\.json/, 'missing schema must fail the gate')
})

// ===========================================================================
// Plan/manifest hygiene kept from the original gate
// ===========================================================================
test('policy-review notes and plans/README.md are still not plans', () => {
  const root = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => {
      write('plans/README.md', '# Plans\n\nNot a plan.\n')
      write('plans/policy-review-example.md', '# Policy review note\n\nAdvisory only.\n')
    }
  })
  const result = expectPass(root, 'README and policy-review notes stay exempt')
  assert.match(result.stdout, /1 plan validated/)
})

test('a plan without a manifest fails, and a manifest without a plan fails', () => {
  const orphanPlan = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('plans/orphan.plan.md', '# Orphan plan\n')
  })
  expectFailure(orphanPlan, /orphan\.plan\.md: missing plan manifest plans\/orphan\.manifest\.json/, 'orphan plan needs a manifest')

  const orphanManifest = writeFixture({
    manifest: implementationManifest(),
    fixtures: ({ write }) => write('plans/orphan.manifest.json', JSON.stringify({ schemaVersion: '2.0' }) + '\n')
  })
  expectFailure(orphanManifest, /orphan\.manifest\.json: no matching plan Markdown file/, 'orphan manifest needs a plan')
})
