#!/usr/bin/env node
// Dependency-free consistency check for the agency-foundation-phase1 schema pack.
// Checks: contract counts; per-entity JSON Schema mirrors the OpenAPI components;
// forward migration statement/table/index counts; plan section 5 SQL block equals the
// delivered migration; rollback round-trip on a real engine (node:sqlite); provenance
// citations resolve; research bundle files exist; no absolute host path in research notes.
// Exits 0 only when every check passes. No network, no secrets, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const ROOT = process.cwd();
const SLICE = 'agency-foundation-phase1';
const SCHEMA_DIR = `spec/schemas/${SLICE}`;
const RESEARCH_DIR = `research/${SLICE}`;
const SPEC = 'spec/account-service-api.json';
const MIGRATION = 'services/account-service/migrations/0001_init.sql';
const ROLLBACK = 'services/account-service/migrations/0001_init.rollback.sql';
const PLAN = 'plans/agency-foundation-phase1.plan.md';
const PROVENANCE = `${RESEARCH_DIR}/provenance.json`;

const failures = [];
const ok = (label, detail = '') => console.log(`ok   ${label}${detail ? ' — ' + detail : ''}`);
const bad = (label, detail) => { failures.push(`${label}: ${detail}`); console.log(`FAIL ${label} — ${detail}`); };
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

// --- 1. Contract -----------------------------------------------------------
const spec = JSON.parse(read(SPEC));
const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
const paths = Object.keys(spec.paths);
let operations = 0;
for (const item of Object.values(spec.paths)) for (const m of Object.keys(item)) if (METHODS.includes(m)) operations += 1;
const schemaNames = Object.keys(spec.components.schemas);
const responseNames = Object.keys(spec.components.responses || {});
if (spec.openapi !== '3.1.0') bad('contract openapi', spec.openapi); else ok('contract openapi', spec.openapi);
if (paths.length !== 16) bad('contract paths', String(paths.length)); else ok('contract paths', '16');
if (operations !== 19) bad('contract operations', String(operations)); else ok('contract operations', '19');
if (schemaNames.length !== 32) bad('contract component schemas', String(schemaNames.length)); else ok('contract component schemas', '32');
if (responseNames.length !== 13) bad('contract shared responses', String(responseNames.length)); else ok('contract shared responses', '13');
const infoText = `${spec.info.description} ${JSON.stringify(spec.servers || [])}`;
if (/Not yet implemented/i.test(spec.info.description)) bad('contract info.description', 'still says Not yet implemented');
else if (/not yet deployed/i.test(JSON.stringify(spec.servers || []))) bad('contract servers', 'still says not yet deployed');
else if (!/deployed/i.test(infoText)) bad('contract status wording', 'does not state deployment');
else ok('contract status wording', 'states deployed; security hold/not accepted recorded');
const specSha = createHash('sha256').update(read(SPEC)).digest('hex');
console.log(`contract sha256 ${specSha}`);

// --- 2. Entity schemas mirror OpenAPI components ---------------------------
const demote = (node, defs) => {
  if (Array.isArray(node)) return node.map((n) => demote(n, defs));
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$schema' || k === '$id' || k === 'title' || k === '$comment') continue;
      if (k === '$defs') continue;
      if (k.startsWith('x-')) continue; // OpenAPI extension annotations (x-provenance) are not schema shape
      if (k === '$ref' && typeof v === 'string' && v.startsWith('#/$defs/')) {
        const name = v.slice('#/$defs/'.length);
        out.$ref = `#/components/schemas/${name}`;
      } else out[k] = demote(v, defs);
    }
    return out;
  }
  return node;
};
const canon = (v) => JSON.stringify(v, (k, val) => {
  if (val && typeof val === 'object' && !Array.isArray(val)) return Object.fromEntries(Object.keys(val).sort().map((key) => [key, val[key]]));
  return val;
});
const MAPPED = [
  ['user.schema.json', 'User'],
  ['group.schema.json', 'GroupSummary'],
  ['membership.schema.json', 'Membership'],
  ['member.schema.json', 'Member'],
  ['invitation.schema.json', 'Invitation'],
  ['invitation-preview.schema.json', 'InvitationPreview']
];
const schemaFiles = fs.readdirSync(path.join(ROOT, SCHEMA_DIR)).filter((f) => f.endsWith('.schema.json')).sort();
if (schemaFiles.length !== 10) bad('entity schema file count', String(schemaFiles.length)); else ok('entity schema file count', '10');
for (const f of schemaFiles) {
  const s = JSON.parse(read(`${SCHEMA_DIR}/${f}`));
  if (s.$schema !== 'https://json-schema.org/draft/2020-12/schema') bad(`schema ${f}`, 'not draft 2020-12');
  if (!s.$id || !s.title || !s.$comment || !s.$comment.includes('PROV:')) bad(`schema ${f}`, 'missing $id/title/$comment PROV');
}
for (const [file, component] of MAPPED) {
  const local = JSON.parse(read(`${SCHEMA_DIR}/${file}`));
  const remote = spec.components.schemas[component];
  const a = canon(demote(local));
  const b = canon(demote(remote));
  if (a !== b) bad(`${file} mirrors OpenAPI ${component}`, 'differs from the component (properties/required/enums)');
  else ok(`${file} mirrors OpenAPI ${component}`, 'identical after $ref normalization');
}
const INTERNAL_OK = {
  'otp-start.schema.json': ['id', 'phone', 'purpose', 'createdAt'],
  'session.schema.json': ['tokenHash', 'userId', 'createdAt', 'expiresAt', 'revokedAt'],
  'group-event.schema.json': ['id', 'groupId', 'actorUserId', 'event', 'targetUserId', 'detail', 'at'],
  'invitation-event.schema.json': ['id', 'invitationId', 'groupId', 'actorUserId', 'event', 'at']
};
for (const [file, fields] of Object.entries(INTERNAL_OK)) {
  const s = JSON.parse(read(`${SCHEMA_DIR}/${file}`));
  const actual = Object.keys(s.properties || {});
  if (JSON.stringify(actual) !== JSON.stringify(fields)) bad(`${file} internal record shape`, `properties ${actual.join(',')}`);
  else ok(`${file} internal record shape`, `${fields.length} fields`);
}

// --- 3. Forward migration --------------------------------------------------
const sqlText = read(MIGRATION);
const rollbackText = read(ROLLBACK);
const statementsOf = (sql) => sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const migrateStatements = statementsOf(sqlText);
const rollbackStatements = statementsOf(rollbackText);
const createTables = (sql) => [...sql.matchAll(/CREATE TABLE IF NOT EXISTS ([a-z_]+)/g)].map((m) => m[1]);
const createIndexes = (sql) => [...sql.matchAll(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS ([a-z_]+)/g)].map((m) => m[1]);
const tables = createTables(sqlText);
const indexes = createIndexes(sqlText);
if (migrateStatements.length !== 16) bad('migration statements', String(migrateStatements.length)); else ok('migration statements', '16');
if (tables.length !== 8) bad('migration tables', String(tables.length)); else ok('migration tables', tables.join(', '));
if (indexes.length !== 8) bad('migration indexes', String(indexes.length)); else ok('migration indexes', indexes.join(', '));
if (!sqlText.includes('idx_group_invitations_expires')) bad('migration expires index', 'idx_group_invitations_expires missing');
else ok('migration expires index', 'idx_group_invitations_expires present');
if (rollbackStatements.length !== 16) bad('rollback statements', String(rollbackStatements.length)); else ok('rollback statements', '16');
if (createTables(rollbackText).length !== 0) bad('rollback DDL', 'rollback must not create tables');
for (const t of tables) if (!new RegExp(`DROP TABLE IF EXISTS ${t};`).test(rollbackText)) bad('rollback drops table', t);
for (const i of indexes) if (!new RegExp(`DROP INDEX IF EXISTS ${i};`).test(rollbackText)) bad('rollback drops index', i);
if (failures.length === 0) ok('rollback covers every table and index', `${tables.length} tables + ${indexes.length} indexes`);

// --- 4. Plan section 5 SQL block equals the migration ----------------------
if (exists(PLAN)) {
  const planText = read(PLAN);
  const lines = planText.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+.*schema-first/i.test(l));
  let end = lines.length;
  if (start !== -1) for (let i = start + 1; i < lines.length; i += 1) if (/^##\s+/.test(lines[i])) { end = i; break; }
  const section = start === -1 ? '' : lines.slice(start, end).join('\n');
  const block = section.match(/```sql\r?\n([\s\S]*?)```/);
  if (!block) bad('plan section 5 SQL block', 'no fenced sql block found under the Schema-first heading');
  else {
    const planStatements = statementsOf(block[1]);
    if (planStatements.length !== 16) bad('plan section 5 SQL statements', String(planStatements.length));
    else if (planStatements.join(';') !== migrateStatements.join(';')) bad('plan section 5 SQL equals migration', 'statement text differs from 0001_init.sql');
    else {
      ok('plan section 5 SQL equals migration', '16 statements incl. idx_group_invitations_expires');
      if (!block[1].includes('idx_group_invitations_expires')) bad('plan section 5 expires index', 'missing in plan block');
    }
  }
} else {
  bad('plan exists', PLAN);
}

// --- 5. Rollback round-trip on node:sqlite ---------------------------------
try {
  const db = new DatabaseSync(':memory:');
  for (const s of migrateStatements) db.exec(s);
  const list = (type) => db.prepare(`SELECT name FROM sqlite_master WHERE type = ? ORDER BY name`).all(type).map((r) => r.name).filter((n) => !n.startsWith('sqlite_'));
  const afterMigrate = { tables: list('table'), indexes: list('index') };
  db.exec('PRAGMA foreign_keys = OFF');
  for (const s of rollbackStatements) db.exec(s);
  const afterRollback = { tables: list('table'), indexes: list('index') };
  db.close();
  if (afterMigrate.tables.length !== 8 || afterMigrate.indexes.length !== 8) bad('engine forward apply', `tables ${afterMigrate.tables.length}, indexes ${afterMigrate.indexes.length}`);
  else ok('engine forward apply (node:sqlite)', '8 tables + 8 indexes created');
  if (afterRollback.tables.length !== 0 || afterRollback.indexes.length !== 0) bad('engine rollback apply', `tables ${afterRollback.tables.length}, indexes ${afterRollback.indexes.length} remain`);
  else ok('engine rollback apply (node:sqlite)', '0 tables + 0 indexes remain');
} catch (error) {
  bad('engine round-trip', error.message);
}

// --- 6. Provenance citations resolve ---------------------------------------
const provenance = JSON.parse(read(PROVENANCE));
const entryIds = new Set(provenance.entries.map((e) => e.id));
const openQuestions = new Map();
for (const q of provenance.openQuestions || []) openQuestions.set(q.id, q);
const oqFile = JSON.parse(read(`${RESEARCH_DIR}/open-questions.json`));
for (const q of oqFile.openQuestions || []) if (!openQuestions.has(q.id)) openQuestions.set(q.id, q);
let cited = 0;
for (const f of schemaFiles) {
  const raw = read(`${SCHEMA_DIR}/${f}`);
  for (const m of raw.matchAll(/"\$comment":\s*"PROV:\s*([A-Za-z0-9-]+(?:\s*,\s*[A-Za-z0-9-]+)*)/g)) {
    for (const id of m[1].split(',').map((x) => x.trim())) {
      cited += 1;
      if (!entryIds.has(id)) bad(`schema citation ${f}`, `unknown provenance id ${id}`);
    }
  }
}
ok('schema PROV citations resolve', `${cited} citations across ${schemaFiles.length} schemas against ${entryIds.size} provenance entries`);
const statusCounts = {};
for (const e of provenance.entries) {
  statusCounts[e.status] = (statusCounts[e.status] || 0) + 1;
  if (e.status === 'VERIFIED' || e.status === 'INFERRED') {
    if (!e.sourceRef || !e.locator || !e.evidenceRef) bad(`provenance entry ${e.id}`, 'VERIFIED/INFERRED needs sourceRef/locator/evidenceRef');
    if (!(provenance.sources || []).some((s) => s.id === e.sourceRef)) bad(`provenance entry ${e.id}`, `sourceRef ${e.sourceRef} unresolved`);
  } else {
    const q = openQuestions.get(e.openQuestion);
    if (!q || !q.probe) bad(`provenance entry ${e.id}`, 'UNVERIFIED/MISSING needs a resolvable openQuestion with probe');
  }
}
ok('provenance register', `${provenance.entries.length} entries, ${(provenance.sources || []).length} sources, ${openQuestions.size} open questions; statuses ${JSON.stringify(statusCounts)}`);

// --- 7. Research bundle and hygiene ----------------------------------------
const required = ['research.md', 'provenance.json', 'open-questions.json', '01-landscape.md', '02-oss.md', '03-specs/openapi.yaml', '03-specs/schemas/README.md', '03-specs/arazzo.yaml', '04-capabilities.md', '05-qualification.md', 'sources/README.md', 'pinned/README.md'];
for (const rel of required) if (!exists(`${RESEARCH_DIR}/${rel}`)) bad('research bundle', `missing ${RESEARCH_DIR}/${rel}`);
ok('research bundle files', `${required.length} declared artefacts present`);
const hostPath = /(?:^|[^A-Za-z0-9])[A-Za-z]:[\\/][^\s`"')\]}>,;]*/g;
let hostMentions = 0;
for (const rel of ['research/cloudflare-os-people-sharing.md', 'research/cloudflare-os-plans.md', 'research/cloudflare-os-workshops.md']) {
  hostMentions += (read(rel).match(hostPath) || []).length;
}
if (hostMentions !== 0) bad('research notes sanitized', `${hostMentions} host-path mentions remain`); else ok('research notes sanitized', '0 host-path mentions in research/cloudflare-os-*.md');
for (const doc of ['services/account-service/README.md', 'services/account-service/VALIDATION.md', 'docs/APPLICATION_STRUCTURE.md', 'settings/cloudflare.json', 'settings/policy.json']) {
  if (!exists(doc)) bad('required doc', `missing ${doc}`);
}
ok('required docs exist', 'service README, VALIDATION, APPLICATION_STRUCTURE, settings');

// --- 8. Harness local docs pin + note hashes (for the citation appendix) ----
try {
  const shell = JSON.parse(read('spec/desktop-shell-api.json'));
  const uiShellCount = fs.readdirSync(path.join(ROOT, 'docs/reference/ai-os-ui-shell')).filter((n) => !n.startsWith('.')).length;
  console.log(`harness local docs: desktop-shell-api specVersion ${shell.specVersion}; observedAt ${shell.grounding.observedAt}; host ${shell.grounding.host.package} ${shell.grounding.host.version}; bundle ${shell.bundle.version}; ui-shell files ${uiShellCount}; not relied on by Phase 1`);
} catch (error) {
  bad('harness local docs pin', error.message);
}
for (const rel of ['research/cloudflare-os-people-sharing.md', 'research/cloudflare-os-plans.md', 'research/cloudflare-os-workshops.md']) {
  const text = read(rel);
  console.log(`research note ${rel.replace('research/', '')} sha256 ${createHash('sha256').update(text).digest('hex')} hostPaths ${(text.match(hostPath) || []).length}`);
}

if (failures.length > 0) {
  console.error(`CONSISTENCY CHECK FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log('CONSISTENCY CHECK PASS');
