# <Slice title> — implementation plan

> **TEMPLATE — adopted under the plan standard (P-27 / G-182 / T-803).** Copy this file to `plans/<slice>.plan.md` and its companion manifest to `plans/<slice>.manifest.json`, replace every `<...>` placeholder, and delete this note. Tables marked *example — replace* are illustrative only; never leave example content in a real plan. A plan is the specification package defined in [`docs/PLAN_STANDARD.md`](../PLAN_STANDARD.md) §2 — prose alone, or a manifest with links, is not a plan. The template lives under `docs/templates/` (outside `plans/`) because the plan gate treats every `plans/*.md` except `README.md` and `policy-review-*.md` as a plan needing a manifest.
>
> **Planner rules that stop prose-only drift:** (1) every `REQ-xxx` appears in the schema/interface, behaviour spec, journey map, module trace and task card; (2) every claim about the repo, an API or a capability cites a provenance id or an appendix row; (3) no "will" without a file + schema/contract + acceptance test; (4) every key workflow has a Mermaid diagram and every error path is modelled; (5) every task card has a completion gate with exact Pass/Fail conditions; (6) no placeholder survives — each remaining `MISSING` / `UNVERIFIED` is intentional and explained, never stated as fact; (7) `<slice>` equals the manifest `planId` and the filename stem everywhere; (8) headings in this file are gate-critical — keep the 16 gate heading keywords verbatim.
>
> **Manifest contract — plan standard 2.0 (`spec/plan-manifest.schema.json` is authoritative).** `schemaVersion: "2.0"` is the single accepted value; legacy `"1.0"` manifests fail closed. Required blocks for `implementation` plans: the T-800 blocks `applicationStructure`, `secretsAndCredentials`, `deploymentAccess`, **plus** `research`, `schemaRefs`, `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix` and `relatedBoard` (`goalId` + `taskIds`); the top-level `apiDocs[]` is a single pinned list (`kind: "external" | "contract"`, at least one contract); optional `securityHold`. Full field shapes in §21; a field name that differs from the schema is a defect in this plan, not in the schema.

**Status:** `draft` | `in_review` | `approved` | `superseded`
**Date:** <YYYY-MM-DD> (America/Los_Angeles; <YYYY-MM-DD> UTC)
**Owner / final acceptor:** <human name>. Only the human marks done.
**Author / planner:** <agent name>, DSH session `<session-id>` — authored this revision.
**Board:** P-<n> · goal **G-<n>** · task **T-<n>** (planning/review) · build tasks <...>.
**Companion manifest:** [`plans/<slice>.manifest.json`](<slice>.manifest.json). Gate: `npm run plan:check`.
**Related decisions:** <approved options plan / owner decisions this follows; do not reopen them>.
**Security hold:** <active hold T-792/T-800 — no deploy/redeploy/messaging; vault readiness truthfully false/true via manifest `deploymentAccess.vaultReady`; or "not applicable — this slice deploys nothing" with reason>.
**Environment / versions:** DSH `<version>`; plugin `<name@version>`; <other tools pinned here with version>. **No secret value is read or written by this plan.**

---

## 1. Problem & intent

<2–4 sentences: who has what problem, why this slice, what changes for them. Link the approved decision.>

## 2. Current boundary (facts)

<Bullets of what exists / what does not, each with a source that resolves: repo-relative path + line, or a provenance id, or `UNVERIFIED`. No host literals.>

- <fact> — source: `<repo-relative path:line>` or `<provenance id>`.
- <fact> — source: <...>.
- Not present today: <...> — verified by `<command>` → see appendix row `<C-n>`.

## 3. Scope and non-goals

### In scope (this slice)

1. <...>
2. <...>

### Explicitly out of scope (do not build here)

<...>

## 4. Requirements (testable)

Each requirement is server-enforced unless stated. "MUST" is normative. Tag each requirement with the provenance ids that justify it: `[PROV: ...]`.

- **REQ-001 (<short name>).** <What MUST happen; measurable condition.> [PROV: `<provenance id>`]
- **REQ-002 (<short name>).** <...> [PROV: `<provenance id>`]
- **REQ-00N (<short name>).** <...> [PROV: `<provenance id>`]

*Every REQ-xxx must reappear in §6/§7 (schema/contract), §13 (behaviour/acceptance), §14 (journey, if user-facing), §9 (file trace) and §16 (task card).*

## 5. Research and provenance

> Artefact **A1**. Index: `research/<slice>/research.md`; provenance register: `research/<slice>/provenance.json` (WS2 provenance ids — `CON-` constraint, `DEC-` decision, `CAP-` capability, `ENT-` entity, `FLD-` field, `API-` operation, `REJ-` rejected option — the machine-readable mirror of the source register and downstream pointers below); open questions: `research/<slice>/open-questions.json` (or `openQuestions[]` in the register); pinned docs under `research/<slice>/pinned/`. Manifest `research`: `{index, provenance, openQuestions?, artifacts?: [{kind, path, note?}], gates: {documentationGate: {decision: "pass"|"fail"|"MISSING", reviewer?, checkedAt?, resultPath?, note?}}}`. The bundle is the 11-artefact set with conditional applicability (an artefact that does not apply says "not applicable — reason"). Every claim/constraint/capability cites a source URL or repo path + version/commit + UTC read date + locator/evidence + downstream artefact. Existing `research/cloudflare-os-*.md` notes are inputs referenced here (sanitised), not a substitute index.

**Research bundle (11 artefacts; superset of the quick plan's 7 minimum)**

| # | Research artefact | Path | Status |
|---|---|---|---|
| 1 | Index (entry point) | `research/<slice>/research.md` | <present> |
| 2 | Provenance register | `research/<slice>/provenance.json` | <present> |
| 3 | Open questions | `research/<slice>/open-questions.json` | <present / embedded in register> |
| 4 | Landscape / existing coverage | `research/<slice>/01-landscape.md` | <present / not applicable — reason> |
| 5 | Open-source references | `research/<slice>/02-oss.md` | <present / not applicable — reason> |
| 6 | Draft OpenAPI (HTTP-API slices) | `research/<slice>/03-specs/openapi.yaml` | <present / not applicable — reason> |
| 7 | Draft entity JSON Schemas (research copies) | `research/<slice>/03-specs/schemas/<entity>.schema.json` | <present / not applicable — reason> |
| 8 | Draft Arazzo workflows (multi-step workflow slices) | `research/<slice>/03-specs/arazzo.yaml` (+ `workflows.declaration.yaml`) | <present / not applicable — reason / MISSING> |
| 9 | Capabilities | `research/<slice>/04-capabilities.md` | <present / not applicable — reason> |
| 10 | Qualification / constraints | `research/<slice>/05-qualification.md` | <present / not applicable — reason> |
| 11 | Dated source snapshots (unversioned living docs) | `research/<slice>/sources/<slug>-<YYYY-MM-DD>.md` | <present / not applicable — reason> |

*Manifest `research.artifacts[]` lists the applicable artefacts as `{kind: "landscape"|"oss"|"openapi"|"schemas"|"arazzo"|"capabilities"|"qualification"|"sources", path, note?}`. For an implementation plan the gate requires at least the five unconditional kinds — `landscape`, `oss`, `capabilities`, `qualification`, `schemas` (the `schemas` path may be the `03-specs/schemas/` directory) — and validates `openapi`/`arazzo`/`sources` when declared; their applicability (e.g. no HTTP API → no openapi) is a plan-review judgement (`REP-019`). Every listed path must exist under `research/<slice>/` and be referenced in this plan; the plan must also reference `research.index`, `research.provenance` and (when set) `research.openQuestions`.*

**Source register** (`sources[]` in `provenance.json`; illustrative rows — replace):

| Source id | Type | Title | URL / repo path | Version / commit | Read (UTC) | Snapshot / evidence |
|---|---|---|---|---|---|---|
| `SRC-01` | `source-repo` | <repo> | <https URL or repo path> | <commit full hash / version> | <YYYY-MM-DD> | <evidenceRef / snapshot path> |
| `SRC-02` | `official-doc` | <doc> | <https URL> | <version / tag / page version> | <YYYY-MM-DD> | `research/<slice>/pinned/<slug>.md` |

*A branch name is not a pin; `unversioned` is allowed only for a living doc, with a dated snapshot in `sources/`.*

**Provenance pointers (claim → source → downstream; the same entries go in `research/<slice>/provenance.json`).**

| Id | Kind | Claim / constraint | Source ref (URL or repo path) | Version / commit | Read (UTC) | Locator / evidence | Used by (downstream: schema entity/field, API op, REQ) |
|---|---|---|---|---|---|---|---|
| `CON-001` | `constraint` | <claim> | `SRC-01` | <version/commit> | <YYYY-MM-DD> | <locator; evidenceRef> | `schema:<entity>`; `requirement:REQ-001` |
| `DEC-001` | `decision` | <claim> | <source> | <...> | <YYYY-MM-DD> | <...> | `requirement:REQ-002` |
| `CAP-001` | `capability` | <claim> | `SRC-02` | <...> | <YYYY-MM-DD> | <...> | `operation:<METHOD> /path` |

**Open questions / unknowns** (must match `openQuestions[]` in the register; none may be stated as fact elsewhere). Every `UNVERIFIED`/`MISSING` provenance entry names the question; every question carries a probe:

- `OQ-<slice>-01` <unknown> — why it matters: <...>; probe: <command / URL / owner question>; owner: <...>; blocking: <true|false>.
- Rejected options (`REJ-…`): <option> — rejected because `<provenance id>` / <reason>.

**Documentation gate record** (independent of the researcher; manifest `research.gates.documentationGate`): `decision`: <`pass` | `fail` | `MISSING`>; `reviewer`: <identity distinct from the researcher>; `checkedAt`: <YYYY-MM-DD>; `resultPath`: `.review/<documentation-gate-result>.json`; `note`: <...>. A `pass` requires the recorded result; `MISSING` is honest only while `status` is `draft`/`in_review`. A gate that "reviewed and approved" without a file read is not a gate.

## 6. Schema-first data contracts

> Artefact **A2**. Every entity: record shape, fields/types/required, identity/keys, constraints, justification, migration + rollback, engine validation. No API/page/component is specified before its schema exists. **Authoritative** entity JSON Schemas live at `spec/schemas/<slice>/<entity>.schema.json` (JSON Schema 2020-12); research-derived copies live under `research/<slice>/03-specs/schemas/`. Manifest `schemaRefs`: `{entities: [{name, jsonSchema, openapi?, openapiPointer?, tables[], researchEntries[]}], migrations: [{path, rollbackPath, engine, engineEvidence, researchEntries[]}], schemaGate: {decision: "pass"|"fail"|"MISSING", reviewer?, checkedAt?, resultPath?, note?}}`. Every `researchEntries[]` id must resolve in `provenance.json` and the provenance entry's downstream pointer must agree in both directions; every `tables[]` name must match a `CREATE TABLE` in the cited migration. `schemaGate` is recorded by a reviewer distinct from the schema author, and validates the SQL against a real engine.

| Entity (`name`) | Authoritative schema (`jsonSchema`) | Research copy | Tables | Identity / keys | Migration | Rollback (`rollbackPath`) | Engine validation |
|---|---|---|---|---|---|---|---|
| <entity> | `spec/schemas/<slice>/<entity>.schema.json` | `research/<slice>/03-specs/schemas/<entity>.schema.json` | `<table>` | <PK / unique keys> | `services/<service>/migrations/NNNN_<name>.sql` | `services/<service>/migrations/NNNN_<name>.rollback.sql` | engine: <SQLite/D1>; command: `<npm run ...>` → <observed result / appendix row>; evidence: `<path>` |

**Justification — trace every table, column, key, index and constraint to the research entry that justifies it.** In SQL: `-- @prov <id>[, <id>]` on the table header line and, where you can cite them, trailing on column and index/constraint lines, plus a `-- @research research/<slice>/research.md#<anchor>` header. In JSON Schema: `"$comment": "PROV: <ids>"` on every schema object/property with a claim, `$id` + `title` on the root. **Any pointer that is present must resolve to an entry in `provenance.json`** — the gate resolves and rejects unknown ids whenever such citations are present; it does not require every line of an existing base migration to carry one, and the reviewer judges whether the derivation covers the entity's tables, fields and constraints.

| Schema / table.column / constraint | Type / rule | Research entries | Notes |
|---|---|---|---|
| `<table>.<column>` | <type, required/optional, constraint> | `FLD-…`, `CON-…` | <...> |
| `<table>.<column>` | <...> | `FLD-…` | <...> |

**Invariants (server-enforced):**

- <invariant> — enforced by <constraint / transaction / code path>; tested by <B-xx>; `[PROV: …]`.

**Schema gate evidence** (independent of the schema author): `<command that validates against the real engine>` → <output/exit code, appendix row>; recorded at `.review/<schema-gate-result>.json`; manifest `schemaRefs.schemaGate` (`decision`, `reviewer`, `checkedAt`, `resultPath`). A gate result that predates a change to the environment constraints or schema is stale and must be re-run.

## 7. Machine-readable interfaces

> Artefact **A6**. Contracts before handlers. Each contract below is a top-level `apiDocs[]` entry with `kind: "contract"`: `{title, kind: "contract", path, version?, versionPin?, commit?, localPath?, retrievedAt?, section?, capabilityIds[]?, status?, operations?, note?}` — required `title`, `kind`, `path`; at least one contract entry for an implementation plan; there is **no separate `specs[]` field**. External docs are `kind: "external"` (listed in §12). Handlers implement the frozen contract; the tables below are explanatory and MUST NOT diverge.

| Contract | Kind | Path | Version | Operations / items | Validated by |
|---|---|---|---|---|---|
| <name> | OpenAPI 3.1 | `spec/<slice>-api.json` | <semver> | <N paths / M operations> | `<command>` → appendix `<C-n>` |
| <name> | Arazzo 1.0.1 | `spec/<slice>-workflows.yaml` | <version> | <N workflows> | `<command>` → appendix `<C-n>` |
| <name> | JSON Schema | `spec/schemas/<slice>/<entity>.schema.json` | <version> | <N definitions> | `<command>` → appendix `<C-n>` |

<Route / interface table — one row per operation, matching the contract exactly; state the operation count and assert the table matches the contract's count. For non-API slices, state "no machine-readable interface in this slice because…" and link the decision/data contract.>

| Method & path / message | Auth / scope | Purpose | Key success / error codes |
|---|---|---|---|
| `<METHOD> /path` | <none / session / token / scope> | <...> | <2xx; 4xx...> |

**Authority matrix** (replace/omit only if no roles):

| Operation | <Owner> | <Admin> | <Customer/Member> | <Anonymous/Non-member> |
|---|---|---|---|---|
| <...> | <...> | <...> | <...> | <...> |

## 8. System logic and how it works

> Artefact **A3**. Required views: component/context; data and control flow; sequence per key workflow; state transitions for stateful entities (or an explicit statement that there are none); error/retry/expiry/timeout paths; invariants and failure modes. At least one machine-renderable Mermaid diagram per key workflow. Each diagram has an id `D-n`, a caption, and is referenced from the logic rows. **Two accepted forms (hybrid, D-9):** (a) an in-plan Mermaid block under a heading containing its `anchor` text — a substring of the heading text with any leading `§` stripped, e.g. `8.1 Component / context` — with the diagram id in a comment (`%% D-n`; default, used below); or (b) a source file at `path` (`.mmd`, `.mermaid` or `.md`) that exists, is non-empty, contains a recognised Mermaid diagram keyword (for `.md`, inside a fenced `mermaid` block) **and** contains the diagram id (`%% D-n`, or `D-n`). When both `anchor` and `path` are declared both are checked. The inventory below is mirrored in manifest `design.diagrams[]`: `{id, kind, type: "mermaid", caption, workflowIds[], anchor?, path?}` — at least **4** diagrams, `kind` (`context`|`dataflow`|`sequence`|`state`|`flowchart`|`er`) covering `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`.

**Workflow model** (must match manifest `design.workflows[]`: `{id: "W<n>", name, entrypoint, steps[], invariants[], failureModes[], diagramIds[]}`):

| Id | Workflow | Entrypoint | Steps | Invariants | Failure modes | `diagramIds[]` |
|---|---|---|---|---|---|---|
| `W1` | <key workflow> | `<route / function / job>` | <1. ...; 2. ...> | <...> | <...> | `D-2`, `D-3` |
| `W2` | <...> | `<...>` | <...> | <...> | <...> | `D-4` |

**Diagram inventory** (must match manifest `design.diagrams[]`; every `workflowIds[]` entry must be a workflow defined above; every workflow referenced by ≥1 diagram; ≥4 diagrams):

| Id | kind | type | `workflowIds[]` | caption | anchor (heading substring, no leading `§`) / path |
|---|---|---|---|---|---|
| `D-1` | `context` | `mermaid` | <W1 / W2> | <one-line caption> | `8.1 Component / context` (in-plan block `%% D-1`) |
| `D-2` | `dataflow` | `mermaid` | <W1> | <...> | `8.2 Data and control flow` (in-plan block `%% D-2`) |
| `D-3` | `sequence` | `mermaid` | <W1> | <...> | `8.3 Key sequence` (in-plan block `%% D-3`) |
| `D-4` | `state` | `mermaid` | <W2> | <...> | `8.4 State transitions` (in-plan block `%% D-4`) |

*Error/retry/expiry paths live in the §8.5 table. If an error flow is non-trivial, add a fifth Mermaid block under its own heading (e.g. `### 8.6 Error path`), tag it `%% D-5`, give it `kind: "flowchart"` (or `sequence`), and add its row here — then inventory, workflows and blocks match.*

### 8.1 Component / context

```mermaid
flowchart LR
  %% D-1 component/context — replace nodes and edges with the real actors, modules, stores and boundaries
  Actor["<actor / caller>"] --> Entry["<entry module / route>"]
  Entry --> Service["<service / module>"]
  Service --> Store["<data store / external API>"]
```

*Boundary note:* <trust boundaries, what is inside/outside, which components this slice creates vs reuses>.

### 8.2 Data and control flow

```mermaid
flowchart TB
  %% D-2 data/control flow — inputs, transforms, stores, outputs; show error branches
  Input["<input>"] --> Validate["<validate/normalize>"]
  Validate --> Store[("<table/schema>")]
  Store --> Render["<response / view / job>"]
```

### 8.3 Key sequence — <workflow W1>

```mermaid
sequenceDiagram
  %% D-3 sequence — replace participants and messages; number the steps
  actor Caller as <Actor>
  participant API as <API/route>
  participant Svc as <module>
  participant DB as <store>
  Caller->>API: <request>
  API->>Svc: <call>
  Svc->>DB: <read/write>
  DB-->>Svc: <result>
  Svc-->>Caller: <response / error>
```

*Steps:* <numbered narrative that matches the diagram and the acceptance test; each step names the module and requirement.>

### 8.4 State transitions — <stateful entity>

```mermaid
stateDiagram-v2
  %% D-4 state — replace with the real states/events; show terminal states and expiry
  [*] --> pending
  pending --> accepted: <event>
  pending --> expired: <expiry>
  accepted --> [*]
```

### 8.5 Error, retry, expiry and timeout paths

| Failure | Detected by | Behaviour | Retry / expiry | Requirement | Test |
|---|---|---|---|---|---|
| <provider failure> | <condition> | <fail closed / pending / message> | <...> | `REQ-0xx` | `B-xx` |

**Invariants and failure modes**

| Invariant / failure mode | Enforced by | Test |
|---|---|---|
| <invariant> | <constraint / transaction / code path> | `B-xx` |

## 9. Application path structure and file/module map

> Artefact **A4** + T-800. Workspace structure contract: `docs/APPLICATION_STRUCTURE.md`. Manifest: `applicationStructure` (`structureDoc`, `approvedRoots: ["."]`, `layout[]`, `parameterSource`, `pathResolution`) **plus** `design.fileStructure[]` (`{path, action: "create"|"modify"|"delete", responsibility, requirements[]}` — requirements items `REQ-nnn`/`TOOLING`/`EVIDENCE`) and `design.moduleMap[]` (`{module, responsibility, requirements[], dependsOn?[]}`) carrying the tables below — every `REQ-nnn` traced to files; `create` paths must be absent on disk and `modify`/`delete` paths present at review time. `design.parameterSource` equals `applicationStructure.parameterSource` and `design.credentialRefs[]` is set-equal to `secretsAndCredentials.credentialRefs` — the gate checks equality.

**Approved root:** `.` (repository root only, resolved from platform configuration at run time; no literal host path in any artefact). **Parameter source:** `settings/cloudflare.json`. **Credential refs:** by name only (`<CLOUDFLARE_API_TOKEN>`, `<...>`); no secret value or file.

**File tree** (`(new)` = `design.fileStructure.action: create`; `(changed)` = `modify`; `(removed)` = `delete`; repository-relative; every path inside the approved structure; out-of-path files are relocated, never symlinked):

```
plans/<slice>.plan.md                       (new)
plans/<slice>.manifest.json                  (new)
research/<slice>/...                         (new)
research/<slice>/provenance.json             (new)
research/<slice>/pinned/...                  (new)
spec/schemas/<slice>/<entity>.schema.json    (new)
spec/<slice>-api.json                       (new)
services/<service>/src/<module>.js          (new)
services/<service>/migrations/NNNN_<name>.sql (new)
services/<service>/migrations/NNNN_<name>.rollback.sql (new)
services/<service>/test/<name>.test.mjs     (new)
docs/<slice>/...                             (new/changed)
```

**Module responsibilities**

| Module / file | Responsibility (purpose, entry point/export) | Requirements served | Key config keys / credential refs | Tests |
|---|---|---|---|---|
| `<path>` | <...> | `REQ-0xx`, `REQ-0yy` | `<settings/cloudflare.json key>`; `<CREDENTIAL_REF>` | `B-xx` |

**Requirements → files trace** (every REQ maps to ≥1 file; every new file maps to ≥1 REQ or is justified as `TOOLING`/`EVIDENCE`; feeds `design.fileStructure[].requirements[]` and `design.moduleMap[].requirements[]`):

| Requirement | Files (action) |
|---|---|
| `REQ-001` | `<path>` (create), `<path>` (modify) |
| `REQ-002` | `<path>` (create) |
| `TOOLING` / `EVIDENCE` | `<deploy tooling / evidence path>` |

## 10. Secrets, vault and credential handling

> T-800 contract (MUST; mirrors manifest `secretsAndCredentials`). **Vault / credential-seam only.**

- **Source of truth:** DSH Host credential service / owner-only vault, by reference; dependency-hygiene vault (`settings/cloudflare.json.vault.schemaPath`) as the role layer.
- **Credential refs:** `<CLOUDFLARE_API_TOKEN>`, `<CLOUDFLARE_ACCOUNT_ID>`, <...> — names only; owner enters/rotates values in the secure Host window; agents see only set/not-set metadata.
- **No secret-file reads:** no agent, script, skill or procedure reads a host secret/parameter file; no admin key from disk.
- **Sweep rule:** stray secret/parameter files are swept into the vault by owner entry and retired; never copied or replicated.
- **Readiness (truthful):** `vault_status` → <state>; required refs → <configured / not configured>; `deploymentAccess.vaultReady` = <true|false>. Preflight: if not ready → **STOP** and report the blocker to the owner. No fallback.
- **Rotation / revocation:** least-privilege, short-lived; revoke in `finally`, record token id only.

## 11. Deployment access, tooling and release

> T-800 contract (MUST for deployment slices; mirrors manifest `deploymentAccess`). Omit only if the slice deploys nothing, and say so explicitly.

| Field | Value |
|---|---|
| Route | <Cloudflare API with owner-approved credential ref; Watchdog-admin runner when active> |
| Scopes (least privilege) | <Workers Scripts Read/Write; Secrets Store Read/Write; ...> |
| Credential ref | `<CLOUDFLARE_API_TOKEN>` |
| TTL | <45> minutes (short-lived) |
| Approval | owner |
| Revocation | <revoke in finally; record token id only> |
| Tooling (in repo, in review scope) | `services/<service>/deploy/` |
| `vaultReady` | <true\|false — truthful> |
| Preflight result | <ok / owner-approved blocker record> |
| Release status | <e.g. not started / security hold T-792/T-800 active — no deployment or redeploy> |

- Load `.dsh/skills/cloudflare-deploy-access/SKILL.md` for the approved vault/credential-ref route, the D1 API-token quirk and the permission-boundary STOP rule; `.dsh/skills/critical-security-audit/SKILL.md` for SEC-007/SEC-008/REP-016/REP-017.
- Parameters come from `settings/cloudflare.json` (`<keys>`), never duplicated as literals. No messaging/deploy without the owner's explicit go-ahead and only after the hold is lifted.
- Rollback / release procedure: <...>.

## 12. API docs and capabilities

> Artefact **A5**. Every external and Harness API the plan relies on is pinned in the top-level `apiDocs[]` list as `kind: "external"` — required `title`, `kind`, `status` (`VERIFIED`/`UNVERIFIED`), `capabilityIds[]` (provenance ids `CAP-…`, each resolving in `provenance.json`), and one of `url`+`versionPin`/`url`+`version`/`path`+`versionPin`/`path`+`version`; optional `commit`, `localPath` (local pinned doc under `research/<slice>/pinned/`), `retrievedAt`, `section`, `note`. A `VERIFIED` entry needs a read date (`retrievedAt`) and a pin (`version`/`versionPin`); a `VERIFIED` entry with a `url` needs its pinned local snapshot `localPath` under `research/<slice>/pinned/` (or a repo-local `path` instead of a url). Save the excerpt/constraint list under `research/<slice>/pinned/` so agents can read it without the network. There is **no separate `pinnedApiDocs[]`**; contracts are `kind: "contract"` entries (§7). The plan must reference every entry (title, url, path or localPath).

| Doc / API (manifest `title`) | kind | URL | version / versionPin / commit | read (UTC) `retrievedAt` | local pinned path (`localPath`) | capabilityIds | status | Used by (REQ / schema / op) |
|---|---|---|---|---|---|---|---|---|
| <external API doc> | `external` | <https URL> | <API version / tag / page version; commit if a repo> | <YYYY-MM-DD> | `research/<slice>/pinned/<slug>.md` | `CAP-…` | `VERIFIED` / `UNVERIFIED` | <...> |
| <Harness API / tool / contract> | `external` | <catalog or doc URL, if any; or repo path> | DSH `<version>`; plugin `<name@version>`; contract `<name@version>` | <YYYY-MM-DD> | `research/<slice>/pinned/harness-<topic>.md` | `CAP-…` | `VERIFIED` / `UNVERIFIED` | <...> |

**Capability verification** (`research/<slice>/04-capabilities.md`): capability id | needed for | verified in (doc + pin) | verified by (command/section) | status `VERIFIED` / `UNVERIFIED`. No unnamed "the API supports it". Unpinned → open question `OQ-…`, not fact. Only `VERIFIED` may justify a MUST schema/API construct.

**New outbound endpoints / integrations** (SEC-006): <host, purpose, auth, inventory location>.

## 13. Behaviour specifications and acceptance tests

> Artefact **A7**. One row per behaviour `B-xx`; every `REQ-nnn` token in the plan covered by ≥1 spec; each row has a unit, inputs, outputs, errors, boundaries, a concrete acceptance test and the exact command. A specification that cannot fail a test is not a specification. Manifest `behaviourSpecs[]`: `{id: "B-<2-3 digits>", requirementIds[], unit, inputs, outputs, errors, boundaries, testRef, command}` — `testRef` exists or is a declared `create`/`modify` path; `command` appears in `validationMethod.commands` or `completionValidation.commands`; every spec is covered by ≥1 task gate (`taskGates[].behaviourSpecIds[]`); the plan references each `B-nn`. Planned (not-yet-existing) test commands are marked and are `UNVERIFIED (planned)` in §17 until they run.

| Id | Req (`requirementIds[]`) | Unit | Behaviour | Inputs | Outputs | Errors | Boundaries | Acceptance test (`testRef`: file + name) | Exact command | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| `B-01` | `REQ-001` | `<module / unit>` | <...> | <...> | <...> | <...> | <...> | `services/<service>/test/<name>.test.mjs` → `<test name>` | `npm run <script>` | <planned / existing> |
| `B-02` | `REQ-002` | `<unit>` | <...> | <...> | <...> | <...> | <...> | `<...>` | `<command>` | <...> |

**Test matrix by area** (expand; at least the areas below):

| Area | Cases (at least) | Test refs |
|---|---|---|
| <area> | <cases> | `B-xx`… |
| Negative / security | <invalid input, unauthorised, secret hygiene, ...> | `B-xx`… |
| <...> | <...> | <...> |

## 14. Journey map

> Artefact **A8**. Source of journey: <approved journey / runbook 02 RP-3 / options plan section, by id>. Every journey step is served by a named surface; every surface (page/component/API/job in §7/§9) serves ≥1 step — no orphan surface, no unserved step. Manifest `journeyMap[]`: `{stepId: "J-<2-3 digits>", actor, step, surface, servedBy: [{kind, ref, evidence}], testRef?}` — `kind` is `page`|`component`|`api`|`job`; `evidence` is a repo-relative path that resolves (or a declared file); `servedBy[]` lists every surface that serves the step; `testRef` is optional (resolves if present).

| Step id | Actor | Journey step | Surface | `servedBy[]` — kind: page/component/API/job; ref; evidence | Acceptance test | Status |
|---|---|---|---|---|---|---|
| `J-01` | <actor> | <step> | `<surface name>` | `{kind: "api", ref: "<METHOD> /path or module/job>", evidence: "<repo-relative path>"}` | `B-xx` | served |
| `J-02` | <...> | <...> | <...> | `{kind: "<...>", ref: "<...>", evidence: "<...>"}` | `<...>` | `<...>` |

**Orphan / unserved check:** every surface in §9 appears in the table above; list any surface deliberately carrying no journey step with the reason.

## 15. Skills and role identities

> Artefact **A9**. Record actual identities (agent id / session id / `human:<name>`), not role labels alone. Every named skill must resolve to a real `SKILL.md` or a verified catalog entry; unresolved = `reference unresolved` and blocks. Author ≠ reviewer ≠ repairer; combined duties need a prior owner-approved exception. **There is no top-level `roles[]` in the manifest** — role identities are recorded in the table below and in the review records (`REP-011`, `REP-012`, `REP-015`).

**Roles**

| Role | Actual identity | Authored / responsible for | Skills loaded |
|---|---|---|---|
| Owner / final acceptor | `human:<name>` | <...> | — |
| Researcher | `<agent-name>` (session `<...>`) | `research/<slice>/*` | `planning-runbook`, `schema-first`, `<...>` |
| Planner / author | `<agent-name>` (session `<...>`) | plan, manifest, schemas, cards | `planning-runbook`, `schema-first`, `<...>` |
| Builder | `<agent-name or to be named on board>` | `<paths>` | `<skill>` |
| Independent plan reviewers | `<mechanics-reviewer>`, `<repository-reviewer>`, `<security-reviewer>`, `<policy-router>` | reviewer returns only | `plan-review`, `critical-security-audit`, `<...>` |
| Quality gate lead / coordinator | `<agent-name>` | merges returns; records/validates result; revision log | `<skill>` |
| Release operator | `<agent-name>` | deploys only after gates + owner go-ahead | `cloudflare-deploy-access`, `<...>` |

**Skills resolution** — mirrored in manifest `skills[]`: `{role, name, source: "repo"|"plugin", path?, plugin?, versionPin, verifiedAt, usedFor?}` — **≥6 entries** covering the required roles `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator` (role enum also admits `researcher`, `schema-reviewer`). `source: "repo"` requires a repo-relative `path` ending `SKILL.md` that exists under the approved root with matching frontmatter `name:`; `source: "plugin"` requires `plugin`; `versionPin` and `verifiedAt` (YYYY-MM-DD) are required on every entry. The plan references each `name` and each repo `path`. An unresolved skill is `reference unresolved` and blocks the plan.

| Skill | Roles | source | path (repo) / plugin (plugin) | versionPin | Verified how / date | Used for |
|---|---|---|---|---|---|---|
| `planning-runbook` | planner, gate-lead | `"repo"` | `path: ".dsh/skills/planning-runbook/SKILL.md"` | adopted copy, canonical runbook 1.0.0 @ `b8844d6a` (2026-12-29) | <how/date> | Loop 1 procedure |
| `schema-first` | planner, builder, plan-reviewer, schema-reviewer | `"repo"` | `path: ".dsh/skills/schema-first/SKILL.md"` | adopted copy @ `15e6ddb8` (2026-12-29) | <how/date> | research → schema → gate order |
| `cloudflare-deploy-access` | planner, release-operator | `"repo"` | `path: ".dsh/skills/cloudflare-deploy-access/SKILL.md"` | workspace T-800 revision (2026-12-29) | <how/date> | approved deployment route |
| `critical-security-audit` | planner, plan-reviewer, completed-work-reviewer | `"repo"` | `path: ".dsh/skills/critical-security-audit/SKILL.md"` | workspace T-800 revision (2026-12-29) | <how/date> | SEC-007/SEC-008/REP-016/REP-017 audit |
| `plan-review` | plan-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | `1.3.0` (checklist 1.1; live 1.2.0/43 items until DSH Host restart) | <how/date> | plan review |
| `completed-work-review` | completed-work-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | `1.3.0` (checklist 1.1; live 1.2.0/43 items until DSH Host restart) | <how/date> | completed-work review |

**Independence statement:** <who wrote what; confirm reviewer identities differ from author and from any repairer; confirm builder cannot change acceptance criteria; any combined duty → REP-015 exception recorded where>.

## 16. Task cards and completion gates

> Artefact **A10**. One card per unit of work, linked to the goal; each card carries a completion gate. **Gate fields:** Gate id, Reads, Pass, Fail, Evidence. Create the cards on the board with `pm_task action=create`; record board ids in manifest `relatedBoard` (`goalId` `G-<n>` + `taskIds` `T-<n>[]`, required for implementation plans) and `taskGates[]`: `{cardId, boardTaskId, goalId?, gateId, reads, pass, fail, evidence, behaviourSpecIds[]}` — `cardId` pattern `[A-Za-z][A-Za-z0-9-]{2,63}`, `boardTaskId` `^T-[0-9]+$` required, unique and set-equal to `relatedBoard.taskIds`, `goalId` `^G-[0-9]+$` = `relatedBoard.goalId` when present, `gateId` `^GATE-[A-Z0-9][A-Z0-9-]{0,39}$`; `behaviourSpecIds[]` resolve and every behaviour spec is covered; plan references each card id + gate id. A task with no completion gate must not be created.

**Task cards**

| Card (`cardId`) | Board task (`boardTaskId`) | Unit of work | Requirements | Files | Depends on | Completion gate | Behaviour spec ids (`behaviourSpecIds[]`) | Evidence |
|---|---|---|---|---|---|---|---|---|
| `T-<slice>-01` | `T-<n>` | <...> | `REQ-0xx` | `<paths>` | — | `GATE-01` | `B-xx` | <file / output> |
| `T-<slice>-02` | `T-<n>` | <...> | `REQ-0yy` | `<paths>` | `T-<slice>-01` | `GATE-02` | `B-yy` | <...> |

**Completion gates**

| Gate id | Reads | Pass (exact condition) | Fail (exact condition) | Evidence recorded |
|---|---|---|---|---|
| `GATE-01` | `<artifact / command>` | `<e.g. command exits 0 and <assertion> holds>` | `<any non-zero exit / missing artifact / assertion false>` | `<output file, exit code, path>` |
| `GATE-02` | `<...>` | `<...>` | `<...>` | `<...>` |

**Work breakdown / order** (keep the contract-first step numbered; any out-of-order step is a plan defect):

| Step | Work | Files / resources | Gate |
|---|---|---|---|
| 0 | Owner approval; independent plan review passes; `npm run plan:check` PASS | this plan, manifest, `.review/` | `plan-review` pass |
| 1 | **Contract first — no handlers before this:** write/freeze `spec/<slice>-api.json` and `spec/schemas/<slice>/*`; validate | `spec/...` | <...> |
| 2 | <...> | `<paths>` | `GATE-xx` |
| … | <...> | <...> | <...> |

## 17. Validation, completion and citation verification

> Artefact **A11**. Keep the heading keyword "Validation". Manifest `validationMethod` (`commands`, `checks`, `evidence`), `completionValidation` (same), and `citationAppendix: {heading, total, verified, unverified, planned}` must agree with this section; the gate parses the 5-column appendix table below against those counts and checks the `citationAppendix.heading` appears as a heading in this plan.

### Plan-time and while building

- Commands: `<npm run plan:check>`, `<...>` — what each proves.
- Schema validation: `<command>` against `<real engine>` → <appendix row>.
- Contract validation: `<command>` → <appendix row>.

### Required test matrix

<Summarise or reference §13's matrix; no area may be empty.>

### Completion validation (after implementation, before the human accepts)

1. `<command>` → <expected result/exit code>.
2. `<command>` → <...>.
3. Completed-work review gate recorded (`completed-work-review`); no blocking failures.
4. Live checks (no messaging): `<command / endpoint>` → <expected>.
5. Evidence files: <repo-relative paths>.
6. **Known coverage gaps (declared):** <...>. Only the human marks done.

### Citation verification appendix

> Every command, path, `file:line` reference and count this plan cites has a row below with what **actually ran** and what **actually came back**. `Status` is `VERIFIED` or `UNVERIFIED` only; planned commands that do not exist yet are `UNVERIFIED (planned)` and never stated as current fact. Claim ids `C-n` are referenced from the body. Manifest `citationAppendix`: `{heading: "Citation verification appendix", total, verified, unverified, planned}` — the gate parses this 5-column table (`Id` | `Claim` | `Command run` | `Real output or exit code` | `Status`) to check the counts; `total ≥ 1`, `verified ≥ 1`.

| Id | Claim (as stated in the plan) | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | <claim, e.g. the file exists / line says X / the count is N / gate passes> | `<command>` | <observed output / exit code, verbatim> | `VERIFIED` |
| `C-02` | <claim> | `<command>` | <observed output / exit code> | `UNVERIFIED` — <reason: blocked by ...> |
| `C-03` | <planned test command, stated as future work> | `<command that will run the test>` | <not yet runnable — test to be created> | `UNVERIFIED (planned)` |

**Summary:** `total` = `<N>` rows; `verified` = `<V>`; `unverified` = `<U>`; `planned` = `<P>` (the `UNVERIFIED (planned)` subset, counted **within** `unverified`, so `V + U = N`). Manifest `citationAppendix` `heading`, `total`, `verified`, `unverified`, `planned` must match this table; at least one row must be `VERIFIED`, and a `VERIFIED` row's output must be real, non-placeholder text.

## 18. Independent plan review

> Artefact **A12**. Keep the heading keyword "Plan review". Review answers "may this be built as written?"; a recorded `pass` with zero blocking failures is required before any code. Old review results are historical only; an amended plan is reviewed afresh and results are never hand-edited.

| Field | Value |
|---|---|
| Gate | `plan-review` |
| Checklist | `review_gate_contract` checklist `<1.1>` (`55` items; plan-applicable `48`, `35` blockers; completed-work-applicable `45`, `39` blockers) + plan-completeness items `REP-018`–`REP-029` (`repository_engineering_rule` bucket): `REP-018` umbrella standard + gate pass, `REP-019` research, `REP-020` schemas, `REP-021` logic, `REP-022` diagrams, `REP-023` file structure, `REP-024` pinned API docs/contracts, `REP-025` behaviour specs, `REP-026` journey, `REP-027` skills/identities, `REP-028` task gates, `REP-029` citation appendix. `REP-019`, `REP-024`, `REP-029` are plan-only. The live review-gate tool caches the checklist at load: 55 items are live only after a DSH Host restart; the live tool reports 43 items until then. |
| Checklist version | `<1.1 from review_gate_contract>` — recorded in result and manifest `planReview.checklistVersion` |
| Revision | `<1–3>` — recorded in manifest `planReview.revision` and the revision log below |
| Reviewer identity | `<distinct from author and repairer>` — recorded in the result and manifest `planReview.reviewerIdentity` |
| Reviewer identities | <mechanics-reviewer>, <repository-reviewer>, <security-reviewer>, <policy-router> — distinct from author/repairer |
| Result path | `.review/gate-result-<planId>.json` (mirror `.review/gate-result.json`; reviewer returns in `.review/returns/`) |
| Current status | `in_review` until pass; `approved` only after the passing result exists |
| Policy/legal items | routed to `<authorized human>`; not resolved by a reviewer |
| Citation sample re-run | reviewer selects the sample (includes every claim that a gate/check/review passed); any non-reproduction = fail |

**Revision log** (max 3; a fourth is `revision limit exceeded`; a third consecutive fail raises a Yellow Card):

| Rev | Failing gate result path | What changed | Why this addresses the cause, not the symptom |
|---|---|---|---|
| 1 | <none / `.review/...`> | <...> | <...> |

## 19. Risks, rejected alternatives and accepted risks

- **Risks:** <...>.
- **Rejected alternatives:** <option> — rejected because <evidence / decision / `REJ-…`>.
- **Accepted risks (owner approval required; record who approved and where):** <...>.
- **Policy/legal (owner signoff, not resolved by the plan author):** <...>.

## 20. Owner decisions

- **Already approved:** <decisions / options plan ids> — this plan follows them and does not reopen them.
- **Requested by this plan (blocking):** <...>.
- **Requested by this plan (non-blocking):** <...>.
- **Security hold:** <active hold T-792/T-800; acceptance/remediation tasks; truthful release status — or "not applicable — this slice deploys nothing">.

## 21. Plan manifest

> Keep the heading keyword "Plan manifest". Companion: [`plans/<slice>.manifest.json`](<slice>.manifest.json) (schema [`spec/plan-manifest.schema.json`](../../spec/plan-manifest.schema.json), `schemaVersion: "2.0"`). Gate: `npm run plan:check` (also part of `npm run check`). The plan MUST reference its manifest filename. The schema is authoritative for every field name and closed shape; this checklist summarises it.

**Common fields (all plans; all required unless marked):**

| Field | Status in this manifest |
|---|---|
| `schemaVersion: "2.0"` (single accepted const; legacy `"1.0"` fails closed) | <set> |
| `planId`, `title`, `planFile`, `planType: "implementation"`, `status`, `owner`, `createdAt` | <set; status `in_review` until a fresh review passes; `approved` only after the passing result exists> |
| `openSourceRepos[]` (≥1: `name`, https `url`, pinned `commit` ≥7 chars, `license`, `usage`; optional repo-relative `localPath`) | <set> |
| `apiDocs[]` (≥1; top-level single **PINNED** list — `kind: "external"` / `kind: "contract"`, at least one contract; no separate `pinnedApiDocs[]` or `specs[]`) | <set> |
| `validationMethod` (`commands`, `checks`, `evidence`) | <set> |
| `completionValidation` (`commands`, `checks`, `evidence`) | <set> |
| `planReview` (`gate: "plan-review"`, `resultPath`; optional `reviewerRole`, `checklist`, `checklistVersion`, `revision` 1–3, `reviewerIdentity` distinct from author) | <set> |
| `relatedBoard` (`goalId` `G-<n>`, `taskIds[]` `T-<n>`) | **required for implementation**; <set> |
| `securityHold` (optional, closed shape: `status` required; `acceptanceTask?`, `remediationTask?`, `remediationComplete?`, `accepted?`, `audit?`, `releaseRecord?`; `accepted: true` requires `remediationComplete: true`) | <set / absent — reason> |

**Required blocks for `planType: "implementation"` (closed shapes; schema authoritative):**

| Field | Shape | Artefact | Status in this manifest |
|---|---|---|---|
| `applicationStructure` | `{structureDoc, approvedRoots, layout: [{path, purpose}], parameterSource, pathResolution}` | A4 | <set> |
| `secretsAndCredentials` | `{source, credentialRefs[], fileReadsAllowed: false, ownerEntryOnly: true, sweepRule}` | A4/A9 | <set> |
| `deploymentAccess` | `{route, scopes[], credentialRef, ttlMinutes, approval, revocation, tooling, vaultReady}` | A4 | <set; `vaultReady` truthful> |
| `research` | `{index, provenance, openQuestions?, artifacts: [{kind, path, note?}], gates: {documentationGate: {decision: "pass"\|"fail"\|"MISSING", reviewer?, checkedAt?, resultPath?, note?}}}` — index `research/<slice>/research.md`; register `research/<slice>/provenance.json`; `artifacts[]` must declare at least `landscape`, `oss`, `capabilities`, `qualification`, `schemas` (conditional `openapi`/`arazzo`/`sources` validated when declared); every path under `research/<slice>/` and referenced in the plan | A1 | <set; gate decision honest> |
| `schemaRefs` | `{entities: [{name, jsonSchema, openapi?, openapiPointer?, tables[], researchEntries[]}], migrations: [{path, rollbackPath, engine, engineEvidence, researchEntries[]}], schemaGate: {decision: "pass"\|"fail"\|"MISSING", reviewer?, checkedAt?, resultPath?, note?}}` — authoritative schemas at `spec/schemas/<slice>/`; research copies under `research/<slice>/03-specs/` | A2 | <set; gate decision honest> |
| `design` | `{workflows: [{id: "W<n>", name, entrypoint, steps[], invariants[], failureModes[], diagramIds[]}], diagrams: [{id: "D-<n>", kind: "context"\|"dataflow"\|"sequence"\|"state"\|"flowchart"\|"er", type: "mermaid", caption, workflowIds[], anchor?, path?}] (≥4; at least one of `anchor`/`path`; kinds cover `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`), fileStructure: [{path, action: "create"\|"modify"\|"delete", responsibility, requirements[]}], moduleMap: [{module, responsibility, requirements[], dependsOn?[]}], parameterSource, credentialRefs}` — `parameterSource` equals `applicationStructure.parameterSource`; `credentialRefs` set-equal to `secretsAndCredentials.credentialRefs` | A3, A4 | <set> |
| `behaviourSpecs` | `[{id: "B-<2-3 digits>", requirementIds: ["REQ-nnn"], unit, inputs, outputs, errors, boundaries, testRef, command}]` — every `REQ` covered; every spec covered by a task gate | A7 | <set> |
| `journeyMap` | `[{stepId: "J-<2-3 digits>", actor, step, surface, servedBy: [{kind: "page"\|"component"\|"api"\|"job", ref, evidence}], testRef?}]` | A8 | <set> |
| `skills` | `[{role: "planner"\|"builder"\|"plan-reviewer"\|"completed-work-reviewer"\|"gate-lead"\|"release-operator"\|"researcher"\|"schema-reviewer", name, source: "repo"\|"plugin", path? (required for repo), plugin? (required for plugin), versionPin, verifiedAt, usedFor?}]` — ≥6 entries covering the six required roles; **no top-level `roles[]`**; identities live in §15 and the review records | A9 | <set> |
| `taskGates` | `[{cardId, boardTaskId: "T-<n>", goalId?: "G-<n>", gateId: "GATE-<id>", reads, pass, fail, evidence, behaviourSpecIds: ["B-nn"]}]` — `boardTaskId` required, unique and set-equal to `relatedBoard.taskIds`; every behaviour spec covered | A10 | <set> |
| `citationAppendix` | `{heading, total, verified, unverified, planned}` — parsed against the 5-column appendix table in §17; `heading` must match the plan heading | A11 | <set> |

A gate record's `decision: "pass"` requires `reviewer`, `checkedAt` and an existing `resultPath` whose recorded decision is passing; `"MISSING"` is an honest open gate permitted only while `status` is `draft` or `in_review`; an `approved` plan requires `pass`. Do not claim a gate `pass` that an independent reviewer has not recorded.

No secret values, tokens or personal data; no drive-letter absolute paths; no secret/parameter file references in the plan or manifest.

## 22. Evidence map

- Approved options / decisions: <repo-relative path>.
- Research bundle: `research/<slice>/research.md` and artefacts above.
- Contracts / schemas: `spec/...`.
- Board: G-<n>; T-<n>.
- Gate results: `.review/...`; manifest: `plans/<slice>.manifest.json`.
- Operator docs / reports: <repo-relative paths>.

---

## Appendix — pre-submission self-check (delete before review only if all boxes are ticked)

- [ ] Normative definition satisfied (`docs/PLAN_STANDARD.md` §2): this is a specification package, not prose; every artefact A1–A12 exists or is honestly marked `MISSING`/`UNVERIFIED`; the plan is not in the "what is NOT a plan" list.
- [ ] `MUST` headings present and gate-critical keywords intact. **Existing six:** "Plan review" (§18), "Validation" (§17), "Plan manifest" (§21), "Application path structure" (§9), "Secrets, vault and credential handling" (§10), "Deployment access" (§11). **Redefined-standard ten:** "Research and provenance" (§5), "Schema-first data contracts" (§6), "Machine-readable interfaces" (§7), "System logic and how it works" (§8), "API docs and capabilities" (§12), "Behaviour specifications and acceptance tests" (§13), "Journey map" (§14), "Skills and role identities" (§15), "Task cards and completion gates" (§16), "Citation verification appendix" (§17).
- [ ] Plan references its manifest filename, `docs/APPLICATION_STRUCTURE.md` (`structureDoc`) and `settings/cloudflare.json` (`parameterSource`).
- [ ] Every `REQ-xxx` appears in schema/contract, behaviour spec, module trace, journey map (if user-facing) and a task card; every `B-nn` has its `unit`, input, output, error, boundary, test ref and exact command, and is covered by ≥1 task gate (`behaviourSpecIds[]`); every task card has a completion gate with Gate id / Reads / Pass / Fail / Evidence; `boardTaskId` is required and set-equal to `relatedBoard.taskIds`.
- [ ] Research bundle exists (11 artefacts with conditional applicability); `research/<slice>/provenance.json` (WS2 provenance ids) matches the plan's pointer table and `[PROV: …]` tags; every claim/capability/constraint has URL or repo path + version/commit + read date + locator/evidence + downstream artefact; open questions recorded; every listed artefact exists and is referenced; documentation gate record honest.
- [ ] Every `schemaRefs` entity has its authoritative JSON Schema under `spec/schemas/<slice>/` (and research copy under `research/<slice>/03-specs/`); every table/column/key/constraint cites its research entry (`-- @prov`, `"$comment": "PROV: …"`); migration + rollback + real-engine evidence recorded; schema gate record honest; schemas precede interfaces in the work order.
- [ ] Every external and Harness API is pinned in the single top-level `apiDocs[]` (`kind: "external"`: `status`, `capabilityIds[]`, pin via `version`/`versionPin` + `url`/`path`; local pinned docs under `research/<slice>/pinned/`); contracts are `kind: "contract"` entries with existing paths; no separate `pinnedApiDocs[]` or `specs[]`; no unnamed capability claims.
- [ ] Every key workflow has a Mermaid diagram (`D-n`); state transitions and error/retry/expiry paths modelled; `design.workflows[]` present with `diagramIds[]` resolving; the inventory matches manifest `design.diagrams[]` (`{id, kind, type: "mermaid", caption, workflowIds[], anchor?, path?}`; ≥4 diagrams; kinds cover `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`); each in-plan block carries `%% D-n` under a heading containing its `anchor` text (heading substring, leading `§` stripped), or its source-file `path` exists and is non-empty Mermaid.
- [ ] File tree is repository-relative, inside the approved root; module responsibilities and REQ→file trace complete (`design.fileStructure[]` / `design.moduleMap[]`); `design.parameterSource` and `design.credentialRefs` equal the T-800 blocks; no drive-letter host paths or secret/parameter file names anywhere.
- [ ] T-800 blocks complete in plan and manifest; `vaultReady` truthful; preflight result recorded; STOP condition stated; security hold recorded truthfully (`securityHold` block and §20) — or the slice deploys nothing and says so.
- [ ] Journey map complete: every step served and every surface serves ≥1 step; manifest `journeyMap[]` uses `servedBy[{kind: page|component|api|job, ref, evidence}]` and optional `testRef`.
- [ ] Skills all resolve (manifest `skills[]` ≥6 entries covering `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`; `source: "repo"` with existing `path` ending `SKILL.md` and matching frontmatter `name:`, or `source: "plugin"` with `plugin`; `versionPin` + `verifiedAt` required; role in the schema enum); actual identities recorded in §15 and the review records (there is no top-level `roles[]`); author ≠ reviewer ≠ repairer; no combined duty without prior owner-approved exception.
- [ ] Citation verification appendix present: every command/path/line/count has an executed row with real output/exit code and status `VERIFIED`/`UNVERIFIED` (planned commands marked `UNVERIFIED (planned)`); manifest `citationAppendix` `{heading, total, verified, unverified, planned}` matches the 5-column table; reviewer can reproduce a sample.
- [ ] No `<...>` placeholder survives; grep for `TODO`/`TBD`/`MISSING`/`UNVERIFIED` and confirm each remaining hit is intentional and explained.
- [ ] `npm run plan:check` PASS on this plan + manifest under `schemaVersion: "2.0"`; `relatedBoard` (`goalId` + `taskIds`) and `taskGates[]` (`behaviourSpecIds[]`) complete; manifest `status` is `in_review` until the independent plan review records `pass` under checklist 1.1 with `REP-018`–`REP-029` resolved (plan-applicable 48 items, 35 blockers; `REP-019`, `REP-024`, `REP-029` plan-only; `REP-018` umbrella + `REP-011`/`REP-012`/`REP-015` for independent review).
- [ ] No code written for this slice before the plan review passes; no live file outside the approved change set touched by planning.
