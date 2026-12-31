# T-866 / REP-020: Container, containers-document and OAuth connection schemas — engine proof and provenance evidence

**Date:** 2026-12-30 (UTC)
**Task:** T-866 (P-22 / G-199), remediation of REP-020 from `.review/returns-t866/repository-reviewer.json`
**Status:** Schema-first remediation package prepared. The schemas, migration, engine proof and provenance entries are on disk and the proof commands exit 0. This record is **not** a schemaGate pass and does not close T-866; the independent schemaGate record and the plan/manifest integration are owned by others (see §8 and §10).

## 1. Finding addressed

REP-020 (blocker) stated that T-866 introduced the `aios.container/1` entity, the `aios_containers` document and OAuth/`allowedTools` connection fields, but no authoritative JSON Schema existed under `spec/schemas/aios-plugin-distribution/`, `schemaRefs` listed only InventoryRecord and GateRun, no research entries covered the container fields, and the schemaGate/engine proof predated T-866.

This package adds:

1. Authoritative JSON Schemas derived from the delivered runtime validators (not from the prose contract alone):
   - `spec/schemas/aios-plugin-distribution/container-record.schema.json` — the `aios.container/1` record.
   - `spec/schemas/aios-plugin-distribution/containers-document.schema.json` — the `aios_containers` single global document; `containers` is an id-keyed map whose values reference the record schema.
   - `spec/schemas/aios-plugin-distribution/connection-oauth.schema.json` — the OAuth and `allowedTools` slice of a staged Watchdog MCP connection record.
2. A forward migration and rollback (`0002_container_store.sql` / `.rollback.sql`) creating the derived SQLite projection tables for those three contracts.
3. A real `node:sqlite` engine proof (`research/aios-plugin-distribution/engine-proof-containers.mjs`) that builds fixtures with the runtime validators, validates the schemas, applies both migrations, inserts runtime-shaped rows, round-trips them, verifies SQL guards and rolls back to zero tables.
4. Research provenance sources/entries and updates to the derivation map and research index.
5. An independent-review candidate checklist at `docs/audits/aios-container-schema-gate-candidate-2026-12-30.json` with the exact manifest handoff.

The existing `research/aios-plugin-distribution/engine-proof.mjs` (citation C-03, gate ledger) and `.review/gate-result-aios-plugin-distribution-schema.json` (Phase 1 schemaGate) are unchanged. The new proof is a sibling script so the C-03 output and the immutable Phase 1 record remain true.

## 2. Files added and changed

| Path | Action | Purpose |
|---|---|---|
| `spec/schemas/aios-plugin-distribution/container-record.schema.json` | create | Authoritative `aios.container/1` record schema (JSON Schema 2020-12, closed). |
| `spec/schemas/aios-plugin-distribution/containers-document.schema.json` | create | Authoritative `aios_containers` single-document schema; references the record schema. |
| `spec/schemas/aios-plugin-distribution/connection-oauth.schema.json` | create | Authoritative staged-connection OAuth/`allowedTools` record schema. |
| `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` | create | Derived projection tables `container_records`, `container_documents`, `connection_records`. |
| `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.rollback.sql` | create | Drops `connection_records`, `container_documents`, `container_records`. |
| `research/aios-plugin-distribution/engine-proof-containers.mjs` | create | Real `node:sqlite` engine + schema + runtime-alignment proof. |
| `research/aios-plugin-distribution/provenance.json` | modify | Adds 3 sources and 13 entries (3 entities + 10 fields) and no other change. |
| `research/aios-plugin-distribution/research.md` | modify | Adds the proof to the artefact list and the T-866/REP-020 entries to the evidence index. |
| `research/aios-plugin-distribution/03-specs/schemas/README.md` | modify | Adds the three schemas and migration 0002 to the derivation map. |
| `docs/audits/aios-container-schema-engine-proof-2026-12-30.md` | create | This evidence report. |
| `docs/audits/aios-container-schema-gate-candidate-2026-12-30.json` | create | Candidate check list/evidence and manifest handoff for the independent schemaGate reviewer (not a gate record). |

No file under `plans/`, `.review/`, `lib/`, `index.js`, `client.js`, `test/` or `docs/decisions` / `docs/updates` was modified by this package. No absolute host path is recorded in any new or changed file.

## 3. Authoritative contracts

All three schemas declare `$schema: https://json-schema.org/draft/2020-12/schema`, a unique `$id` and a title, close every object with `additionalProperties: false`, and carry PROV `$comment` ids that resolve in `research/aios-plugin-distribution/provenance.json`.

| Schema | `schemaRefs` entity | Runtime source of truth | Derived SQLite table(s) | PROV ids |
|---|---|---|---|---|
| `container-record.schema.json` | `ContainerRecord` | `lib/containers.js` `normalizeContainerRecord` / `validateContainersDocument` | `container_records` | `ENT-CONTAINER`, `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-ATTACHMENTS`, `FLD-CONTAINER-GRANTS` |
| `containers-document.schema.json` | `ContainersDocument` | `lib/containers.js` `validateContainersDocument` / `initialContainersDocument` | `container_documents` (envelope) + `container_records` (`containers` map rows) | `ENT-CONTAINERS-DOC`, `FLD-CONTAINERS-REVISION`, `FLD-CONTAINER-ROLE-GRANTS` |
| `connection-oauth.schema.json` | `ConnectionOAuth` | `index.js` `normalizeStoredConnection` / `validateConnectionDocument` | `connection_records` | `ENT-CONNECTION-OAUTH`, `FLD-CONNECTION-OAUTH`, `FLD-CONNECTION-ALLOWED-TOOLS` |

`containers-document.schema.json` references the record schema by relative URI `container-record.schema.json`; an Ajv reviewer must `addSchema` the record schema (or preload both by `$id`) before compiling the document schema. The engine proof's validator resolves refs by file basename and `$id`.

Note on shape: `validateContainersDocument` stores `containers` as an **object keyed by container id** (`containers: { id: record }`), matching the delivered contract prose `containers:{id: record}` in `spec/desktop-shell-api.json` (`shellExperience.containers.storage`). The schema therefore types `containers` as an object with `additionalProperties: { "$ref": "container-record.schema.json" }`, not an array.

## 4. Alignment to the runtime validators

### 4.1 `aios.container/1` record (`container-record.schema.json`)

Derived from `lib/containers.js`:

- Constants `CONTAINER_SCHEMA = 'aios.container/1'`, statuses `active|paused|closed`, modes `developer|player`, default role grants, and the id/name/key patterns (`lib/containers.js:23-35,48-53`).
- `normalizeContainerRecord` (`lib/containers.js:265-303`) always returns exactly 14 keys: `schema, id, name, revision, owner, status, mode, key, createdAt, updatedAt, resources, policy, access, attachments`. All 14 are required and additional properties are rejected, matching the fact that the normalizer drops unknown input fields.
- `id` is `^cnt_[a-f0-9]{8,32}$` (`CONTAINER_ID_PATTERN`, `lib/containers.js:49,96-98,266`); `revision` is an integer >= 1 (`lib/containers.js:270`); `owner` is an identifier matching `^[A-Za-z0-9_.:-]{1,128}$` (`lib/containers.js:48,82-87`); `name` is 1–120 characters (`lib/containers.js:77-80`); `key` is 0–500 characters (`lib/containers.js:89-94`).
- `resources.repo` is `null` or `{cwd,root,remote,branch,provider}` with at least one of `cwd`/`root`/`remote` non-empty (`lib/containers.js:136-147`); `resources.docs` is `null` or `{repo,required,pinnedAt}` with non-empty `repo` (`lib/containers.js:149-160`); `resources.artifacts` is an array (max 50) of `{path, label?, addedAt?}` (`lib/containers.js:162-177`); `resources.connections` is a deduplicated array (max 200) of server names matching `^[A-Za-z0-9_-]{1,32}$` (`lib/containers.js:50,115-126`).
- `policy` is `{allowedTools: null | pattern[], deniedTools: pattern[]}`; patterns use the Watchdog grammar `^[A-Za-z0-9_.*:/-]{1,128}$` (`lib/containers.js:100-113,179-185`; `lib/watchdog-policy.js:21,33-35`). `null` allowedTools inherits; a non-empty allowlist or a deny rule narrows (`lib/containers.js:766-776`).
- `access.grants[]` each carry at least one of `principalId` (`^[A-Za-z0-9_.:-]{1,128}$`), `role` (normalized lowercase `^[a-z][a-z0-9_-]{0,31}$`) or `groupId` (`^grp_[a-z0-9]{8,64}$`), and `level: use|manage` (`lib/containers.js:187-215`). `level` is defaulted to `use` and is always present in the normalized record.
- `attachments.sessions[]` hold `sessionId`, `principalId`, `role`, `kind: session|worker`, `attachedAt`; `kind = worker` requires `parentSessionId` and a `session` attachment never carries one (`lib/containers.js:217-235,252-263`). `attachments.apps[]` hold `appId` matching `^[a-z0-9][a-z0-9._-]{1,63}$` and `attachedAt` (`lib/containers.js:51,237-250`).

### 4.2 `aios_containers` document (`containers-document.schema.json`)

Derived from `validateContainersDocument` / `initialContainersDocument` (`lib/containers.js:323-356` and the storage schema wiring in `index.js:1163-1181`):

- `version` is the constant `1` (`CONTAINERS_DOCUMENT_VERSION`, `lib/containers.js:24,335`).
- `revision` is a non-negative integer (`lib/containers.js:336`).
- `containers` is a map from container id to `aios.container/1` record (`lib/containers.js:337-344`).
- `defaultContainerId` is `null` or a container id; `validateContainersDocument` rejects a value that does not reference a stored container (`lib/containers.js:345-348`).
- `roleGrants` maps role keys to `{tools: null | pattern[], connections: null | pattern[]}`; the defaults `admin` and `user` are both `{tools:null, connections:null}` and are filled in when absent (`lib/containers.js:30-35,305-321`).

Cross-key rules that JSON Schema cannot express remain runtime-enforced and are exercised by the proof's runtime checks: `defaultContainerId` must resolve, a session attaches to at most one container, and a closed container accepts no sessions (`lib/containers.js:345-348,510-538`).

### 4.3 Staged connection OAuth/`allowedTools` slice (`connection-oauth.schema.json`)

Derived from `normalizeConnectionToolScope`, `normalizeStoredConnection`, `validateConnectionDocument` and `connectionToMcpEntry` in `index.js` (`index.js:502-622,636-658`):

- Required normalized keys: `name, transport, url, command, args, cwd, auth, tokenRef, oauth, allowedTools, enabled, updatedAt` (`index.js:566-579`).
- `name` matches `^[A-Za-z0-9_-]{1,32}$`; `transport` is `streamable-http|stdio`; `args` is at most 60 strings; `cwd` is at most 500 characters (`index.js:503,523-531,566-579`).
- `stdio` connections: `auth` is `none`, `url` is empty, `command` is non-empty, `tokenRef` and `oauth` are `null` (`index.js:526-542,557-565`).
- `streamable-http` connections: `command` is empty, `args` is empty, `cwd` is empty, `url` is an http(s) URL (`index.js:557-562,569-572`).
- `auth` is `none|token|oauth`; `token` requires a `tokenRef` matching `^[A-Za-z_][A-Za-z0-9_]*$` (a Vault secret name); other modes store `tokenRef: null` (`index.js:504,532-542,574`).
- `auth: oauth` (streamable-http only) stores `oauth = {credentialKey, clientId, scope}`: `credentialKey` matches `^mcp-client/[A-Za-z0-9._/-]{1,160}$` (default `mcp-client/aios-watchdog-<name>`), `clientId` is `null` or up to 200 characters, `scope` is `null` or up to 500 characters (`index.js:537,543-555`). No token, grant, client secret or Authorization header is stored; `connectionToMcpEntry` derives the manager entry from the reference (`index.js:648-655`).
- `allowedTools` is `null` or a deduplicated array (max 200) of Watchdog tool patterns (`index.js:510-520,556,576`). The container guard narrows a bound MCP server's tools to matching patterns and returns `CONTAINER-MCP-TOOL-DENIED` otherwise (`lib/containers.js:758-763`).

The schema is the structural contract; `normalizeStoredConnection` is the stricter policy layer. It additionally rejects malformed URLs, URL userinfo, query strings and fragments (`index.js:558-562`), and connection names outside the pattern. The proof asserts those runtime rejections separately (8 negative runtime checks) rather than pretending JSON Schema patterns express a URL parser.

## 5. Migration and rollback

`spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` (tags `@prov ENT-CONTAINER, ENT-CONTAINERS-DOC, ENT-CONNECTION-OAUTH` and the field entries) creates three **local derived** tables. The authoritative stores remain the DSH storage domains `aios_containers` and `aios_watchdog_connections`; these tables are rebuilt from them, are never read as authority, and the deprecated `aios_chat_container` mirror is not projected.

| Table | Columns | Guards / indexes |
|---|---|---|
| `container_records` | `container_id` PK, `schema`, `name`, `revision`, `owner`, `status`, `mode`, `key`, `created_at`, `updated_at`, `resources_json`, `policy_json`, `access_json`, `attachments_json` | `CHECK (schema = 'aios.container/1')`, `CHECK (revision >= 1)`, `status IN ('active','paused','closed')`, `mode IN ('developer','player')`; indexes on `status`, `owner`. Nested objects are canonical JSON text exactly as the record stores them. |
| `container_documents` | `domain` PK, `version`, `revision`, `default_container_id`, `role_grants_json` | `CHECK (domain = 'aios_containers')`, `CHECK (version = 1)`, `CHECK (revision >= 0)`; `FOREIGN KEY (default_container_id) REFERENCES container_records(container_id) ON DELETE SET NULL`. One singleton envelope row; the `containers` map is projected into `container_records`. |
| `connection_records` | `connection_name` PK, `transport`, `url`, `command`, `args_json`, `cwd`, `auth`, `token_ref`, `oauth_credential_key`, `oauth_client_id`, `oauth_scope`, `allowed_tools_json`, `enabled`, `updated_at` | `transport IN ('streamable-http','stdio')`, `auth IN ('none','token','oauth')`, `enabled IN (0,1)`; CHECKs tie `auth` to `oauth_credential_key` (and null the other OAuth columns when not oauth), `auth` to `token_ref`, and `transport = 'stdio'` to `auth = 'none'`; indexes on `auth`, `transport`. Only references are stored. |

`0002_container_store.rollback.sql` drops `connection_records`, then `container_documents`, then `container_records` (dependency order). Combined with the unchanged `0001_plugin_gate_ledger.rollback.sql`, the proof rolls the whole local cache back to zero application tables.

Field mapping summary: `id → container_id`, `createdAt → created_at`, `updatedAt → updated_at`, `resources/policy/access/attachments → *_json`; `version/revision/defaultContainerId/roleGrants → version/revision/default_container_id/role_grants_json`; `name/transport/url/command/args/cwd/auth/tokenRef/oauth.*/allowedTools/enabled/updatedAt → connection_name/transport/url/command/args_json/cwd/auth/token_ref/oauth_credential_key/oauth_client_id/oauth_scope/allowed_tools_json/enabled/updated_at`.

## 6. Engine proof: command and output

Command (run from the repository root; no writes, network or dependencies; Node v24.6.0):

```
node research/aios-plugin-distribution/engine-proof-containers.mjs
```

Observed output (exit code 0; single deterministic JSON line):

```json
{"forward":true,"engine":"node:sqlite","migrations":["0001_plugin_gate_ledger.sql","0002_container_store.sql"],"counts":{"inventory_items":1,"gate_runs":1,"container_records":1,"container_documents":1,"connection_records":3},"schemaValidation":{"cases":32,"positive":7,"positivePassed":7,"negative":25,"negativeRejected":25},"runtimeAlignment":{"checks":13,"passed":13},"roundTrip":{"containerRecord":true,"containersDocument":true,"connectionRecords":3},"sqlGuardChecks":{"attempted":9,"rejected":9},"foreignKeyViolations":0,"tablesAfterRollback0002":2,"tablesAfterRollback":0,"exitCode":0}
```

What the proof does:

1. **Runtime-built fixtures.** It builds a container document through `applyContainerChange` (create -> attach session -> attach worker -> attach app) and normalizes it with `validateContainersDocument`; it builds three connections through `buildStoredConnection` / `normalizeStoredConnection` (OAuth + `allowedTools` patterns; token with empty `allowedTools` array; stdio with `allowedTools: null`) and normalizes them with `validateConnectionDocument`.
2. **JSON Schema validation.** A self-contained draft 2020-12 subset validator (no Ajv, no dependencies; throws on any keyword it does not implement) validates 32 cases: 7 positives (runtime record, document with one container, initial empty document, OAuth connection, token connection, stdio connection, record with `docs: null`) and 25 negatives (bad status/schema/version/id/revision, unknown properties, worker without parent, session with parent, invalid tool/server patterns, grant without a principal, missing roleGrants default, bad `defaultContainerId`, OAuth on stdio, non-`mcp-client/` credential key, token without `tokenRef`, OAuth without `oauth` object, non-oauth `tokenRef`, empty `clientId`, malformed URL/command/args combinations, etc.). The `$comment` PROV ids resolve and the record schema is referenced cross-file by the document schema.
3. **Runtime alignment.** 13 runtime checks pass: document/connection round-trips, `defaultContainerId` must resolve, version must be 1, unknown record status rejected, worker attachment requires `parentSessionId`, OAuth rejected on stdio, URL userinfo/query/fragment rejected, invalid tool pattern rejected, non-`mcp-client/` credential key rejected, invalid connection name rejected.
4. **Real `node:sqlite` engine.** It applies `0001_plugin_gate_ledger.sql` and `0002_container_store.sql` to an in-memory database with `PRAGMA foreign_keys = ON`; inserts 1 inventory row, 1 gate run, the container record, the container document, and 3 connection rows; counts them (1/1/1/1/3); reads each row back, rebuilds the record/document/connections from columns, checks deep equality with the runtime-built shapes, and re-validates the rebuilt objects against the schemas.
5. **SQL guards.** 9 bad inserts are attempted and all 9 are rejected with SQLite `constraint failed`: container status CHECK, record schema CHECK, revision CHECK, duplicate container primary key, connection transport CHECK, OAuth credential-key CHECK, token-ref CHECK, stdio/auth CHECK, and `container_documents.default_container_id` FOREIGN KEY (inside a savepoint that is rolled back so the evidence rows remain). `PRAGMA foreign_key_check` returns 0 violations.
6. **Rollback.** `0002_container_store.rollback.sql` leaves the 2 `0001` tables (`tablesAfterRollback0002: 2`); `0001_plugin_gate_ledger.rollback.sql` then leaves 0 application tables (`tablesAfterRollback: 0`).

The migration pair creates 5 tables total (0001: `inventory_items`, `gate_runs`; 0002: `container_records`, `container_documents`, `connection_records`), 4 new explicit indexes (`idx_container_records_status`, `idx_container_records_owner`, `idx_connection_records_auth`, `idx_connection_records_transport`) and one implicit SQLite PK autoindex per TEXT primary key.

The unchanged ledger proof also still runs:

```
node research/aios-plugin-distribution/engine-proof.mjs
-> {"forward":true,"counts":{"inventory_items":1,"gate_runs":1},"tablesAfterRollback":0,"exitCode":0}  (exit 0)
```

## 7. Provenance

`research/aios-plugin-distribution/provenance.json` now has 45 entries (was 32) and 9 sources (was 6). Added sources: `SRC-CONTAINER-MODEL` (`lib/containers.js`), `SRC-CONNECTION-VALIDATOR` (`index.js`), `SRC-CONTAINER-CONTRACT` (`spec/desktop-shell-api.json`). Added entries (all `VERIFIED`, each with a resolving `sourceRef`, a `locator` and an `evidenceRef`):

- Entities: `ENT-CONTAINER`, `ENT-CONTAINERS-DOC`, `ENT-CONNECTION-OAUTH`.
- Fields: `FLD-CONTAINER-ID`, `FLD-CONTAINER-STATUS`, `FLD-CONTAINER-POLICY`, `FLD-CONTAINER-BINDINGS`, `FLD-CONTAINER-ATTACHMENTS`, `FLD-CONTAINER-GRANTS`, `FLD-CONTAINERS-REVISION`, `FLD-CONTAINER-ROLE-GRANTS`, `FLD-CONNECTION-OAUTH`, `FLD-CONNECTION-ALLOWED-TOOLS`.

Every `$comment` PROV id in the three schemas and every `@prov` id in the new migration/rollback resolves to one of these entries. `research.md` and the derivation map (`03-specs/schemas/README.md`) were updated to list the new contracts, tables, entries and proof. `node scripts/plan-gate.mjs` still exits 0 on the current (pre-integration) tree and reports 45 provenance entries, 0 unverified.

## 8. schemaGate status and independence

- The existing `.review/gate-result-aios-plugin-distribution-schema.json` (reviewer `schema-gate-reviewer`, 2026-12-30, decision pass) covers the Phase 1 schemas/migrations and **predates T-866**. It is immutable and was not modified; it remains the Phase 1 record.
- A **new** schemaGate record covering T-866 is required. Proposed path: `.review/gate-result-aios-plugin-distribution-schema-t866.json`. Only an independent schema-gate reviewer (not `schema-author`, not the lead) may create that record with reviewer identity, `checkedAt` and a passing decision.
- The candidate checklist and evidence for that reviewer are at `docs/audits/aios-container-schema-gate-candidate-2026-12-30.json` (checks `SCH-T866-01`..`SCH-T866-08`, digests, commands, manifest handoff). It is a candidate file, not a gate record; its `decision` is `pending_independent_review`.
- Until the new record exists, the manifest must not claim T-866 schemaGate pass. Acceptable honest states are `decision: "MISSING"`, or retaining the Phase 1 record with an explicit note that T-866 coverage is open pending the new record. During concurrent integration, plan-remediator was observed using the latter (Phase 1 record kept, note states T-866 schemaGate is open and points at the candidate package); that is honest, provided the gate switches to the new record once the independent pass exists.
- Once the independent record exists with a passing decision, `plans/aios-plugin-distribution.manifest.json` `schemaRefs.schemaGate` should point to it (`resultPath: ".review/gate-result-aios-plugin-distribution-schema-t866.json"`, `reviewer` and `checkedAt` copied from the record, `decision: "pass"`), with a note that it supplements and does not replace the Phase 1 record.

## 9. Commands run

| Command | Exit | Result |
|---|---|---|
| `node --check research/aios-plugin-distribution/engine-proof-containers.mjs` | 0 | Syntax OK. |
| `node research/aios-plugin-distribution/engine-proof-containers.mjs` | 0 | Exact JSON in §6: forward true, 32 schema cases (7 positive / 25 negative), 13/13 runtime checks, 9/9 SQL guard rejections, 0 FK violations, round-trips true, tables 2 after 0002 rollback and 0 after both rollbacks. |
| `node research/aios-plugin-distribution/engine-proof.mjs` | 0 | Existing C-03 output unchanged. |
| JSON parse of the three new schemas, `provenance.json` and the current manifest | 0 | All valid JSON. |
| Repository-read consistency check (provenance ids, `$comment`/`@prov` resolution, entity tables in 0002, base-commit truthfulness, host-path scan) | 0 | 45 entries / 9 sources; all 13 new ids present; 0 unresolved PROV/`@prov` tokens; 0 entity problems; all create paths absent at base `4944dbf`, all modify paths present at base; 0 host-path lines. |
| `node scripts/plan-gate.mjs` (before manifest integration) | 0 | 5 plans PASS; `aios-plugin-distribution` PASS with 45 provenance entries, 2 entity schemas and 122 files in structure. |
| Temp-copy handoff dry run against pristine HEAD `plans/` (applying `manifestHandoff` + plan references + a throwaway passing record in the temp copy only; temp copy deleted) | 0 | 5 plans PASS; `aios-plugin-distribution` PASS with 5 entity schema(s), 2 migrations in `schemaRefs`, 45 provenance entries, 15 API docs (12 contracts), 132 files in structure, 20 moduleMap entries, 0 gate-open notes. This validates the exact handoff snippet. |
| `node scripts/plan-gate.mjs` (working tree during concurrent plan-remediator integration) | 1 | Fails only on `plan does not reference ...` for the newly added manifest entries (contracts, entity schemas, migration, fileStructure/moduleMap paths, D-9..D-11 anchors, B-14..B-19, J-06..J-10, PC-02, GATE-AIOS-CONTAINER-T866) while the plan Markdown is still being authored by plan-remediator. No `schemaRefs` entity/table/researchEntries/migration error was reported. |

## 10. Manifest and plan handoff

The exact JSON is in `docs/audits/aios-container-schema-gate-candidate-2026-12-30.json` (`manifestHandoff`). Summary:

- `schemaRefs.entities`: add `ContainerRecord` (`container-record.schema.json`, table `container_records`), `ContainersDocument` (`containers-document.schema.json`, table `container_documents`), `ConnectionOAuth` (`connection-oauth.schema.json`, table `connection_records`), each with the resolving `researchEntries` listed in §3.
- `schemaRefs.migrations`: add the `0002_container_store.sql` / `.rollback.sql` entry with engine `node:sqlite (Node v24.6.0; local derived container/connection projection)`, `engineEvidence` quoting the §6 output, and all 13 new `researchEntries` (or the entity ids plus field ids used by the migration `@prov` tags; all 12 non-DOC ids are safe, and including all 13 matches the SQL).
- `schemaRefs.schemaGate`: point to `.review/gate-result-aios-plugin-distribution-schema-t866.json` with the independent reviewer identity and `checkedAt` from that record, once recorded pass. **Do not claim T-866 `pass` before the independent record exists**; either `MISSING`, or the Phase 1 record with an explicit open-T-866 note (the in-progress manifest uses the latter), is honest until then (the plan is `in_review`).
- `design.fileStructure`: add the six create rows (`container-record.schema.json`, `containers-document.schema.json`, `connection-oauth.schema.json`, `0002_container_store.sql`, `0002_container_store.rollback.sql`, `engine-proof-containers.mjs`) and the three modify rows (`provenance.json` already declared — update responsibility; `research.md` already declared — update responsibility; `03-specs/schemas/README.md` new modify row). Add the two new `docs/audits/` evidence files as create rows if the review ledger will not acknowledge them as evidence; otherwise acknowledge them in `.review/evidence-acknowledgements.json`. Add the `.review/gate-result-aios-plugin-distribution-schema-t866.json` create row once the independent reviewer creates the record (requirements `["EVIDENCE"]`, matching the other gate records). Requirements for schema/migration/proof rows: `["REQ-011","REQ-012","REQ-013"]` (or the plan-remediator's T-866 requirement ids if new ones are added); `docs/audits` evidence rows: `["REQ-012","REQ-013"]`. As observed during concurrent integration, the six spec/research files, the README row, the three entities, the 0002 migration, moduleMap rows and five apiDocs contract entries were added; the two `docs/audits/` files and the `.review/...-t866.json` row were not yet declared at that point.
- `design.moduleMap` (optional, consistent with existing pattern where `engine-proof.mjs` is not a moduleMap entry): add `research/aios-plugin-distribution/engine-proof-containers.mjs` with responsibility, requirements and dependsOn the three schemas, the two migrations, `lib/containers.js`, `index.js` and `provenance.json`. If the plan-remediator prefers the minimal change, leaving moduleMap at 19 entries remains consistent with the existing proof-script pattern.
- `apiDocs` (recommended, mirroring the Phase 1 contract entries): add contract entries for the three schemas and the 0002 migration + rollback, each `kind: "contract"`, `version: "1"` / `"0002"`, `capabilityIds` resolving to the new provenance ids. If added, the plan must reference each contract path or title.
- The plan (§6/§7/§23 as amended by plan-remediator) must mention each entity schema path, the migration path, the rollback path, `engine-proof-containers.mjs`, both `docs/audits/` files, and the `research/README` updates, because plan-gate requires `planReferences` for entity schemas, migrations, every `fileStructure` path and every contract.

## 11. Limits and open items

- **Independent schemaGate record pending.** The candidate file is not a pass; no `.review/` file was created or edited by `schema-author`.
- **Plan/manifest integration pending (partially integrated concurrently).** `plans/` is owned by plan-remediator. At the time of writing, the manifest carried the three `schemaRefs` entities, the 0002 migration, the five apiDocs contracts, the six spec/research `fileStructure` rows, the README modify row and moduleMap rows; the plan Markdown references, the two `docs/audits/` rows and the `.review/...-t866.json` row were still outstanding, so the working-tree plan-gate exited 1 only on those plan references/anchors and on plan-remediator's other in-progress T-866 rows. The handoff was validated against pristine HEAD `plans/` in a throwaway temp copy and passed. REP-020 is not closed until the integrated tree passes and the independent review completes.
- **Completed-work review pending** on the repair commit; T-866 remains open until the fresh review passes and the owner accepts.
- **Projection only.** The SQLite tables are a rebuildable local projection; `aios_containers` and `aios_watchdog_connections` documents remain authoritative.
- **Schema vs policy.** The schemas express the normalized structure; runtime validators enforce cross-key/URL/uniqueness rules that JSON Schema cannot (listed in §4). The proof asserts those runtime rejections separately.
- **Validator coverage.** The author's proof uses a dependency-free subset validator; the independent reviewer should also compile the three schemas with Ajv 2020-12 (loading `container-record.schema.json` before `containers-document.schema.json`) as the prior schemaGate review did.
- **Author-provided evidence.** Every result above was produced by `schema-author`; it is evidence for the independent reviewer, not an independent verdict.
