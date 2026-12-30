# <Slice title> — implementation plan

> **TEMPLATE (draft, owner-review).** Copy this file to `plans/<slice>.plan.md` and its companion manifest to `plans/<slice>.manifest.json`, replace every `<...>` placeholder, and delete this note. Tables marked *example — replace* are illustrative only; never leave example content in a real plan. A plan is the specification package defined in `docs/plan-redefinition/01-plan-definition-and-template.draft.md` §2 — prose alone, or a manifest with links, is not a plan.
>
> **Planner rules that stop prose-only drift:** (1) every `REQ-xxx` appears in the schema/interface, behaviour spec, journey map, module trace and task card; (2) every claim about the repo, an API or a capability cites a research entry or an appendix row; (3) no "will" without a file + schema/contract + acceptance test; (4) every key workflow has a Mermaid diagram and every error path is modelled; (5) every task card has a completion gate with exact Pass/Fail conditions; (6) no placeholder survives; each remaining `MISSING` / `UNVERIFIED` is intentional and explained, never stated as fact; (7) `<slice>` equals the manifest `planId` and the filename stem everywhere.

**Status:** `draft` | `in_review` | `approved` | `superseded`
**Date:** <YYYY-MM-DD> (America/Los_Angeles; <YYYY-MM-DD> UTC)
**Owner / final acceptor:** <human name>. Only the human marks done.
**Author / planner:** <agent name>, DSH session `<session-id>` — authored this revision.
**Board:** P-<n> · goal **G-<n>** · task **T-<n>** (planning/review) · build tasks <...>.
**Companion manifest:** [`plans/<slice>.manifest.json`](<slice>.manifest.json). Gate: `npm run plan:check`.
**Manifest contract (WS3 final, aligned in revision 2):** `schemaVersion: "2.0"`; required blocks for `implementation` plans are the existing `applicationStructure`, `secretsAndCredentials`, `deploymentAccess` **plus** `research`, `schemas`, `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix` and `relatedBoard` (`goalId` + `taskIds`); top-level `apiDocs[]` is pinned with `kind: "external" | "contract"`. Full field shapes in §21. **Shape note (pending D16):** the field shapes below match WS3's pre-02 fallback (03 §2.3). WS2's `02` draft (now on disk) proposes `research{index, provenance, openQuestions, gates}`, `schemaRefs{entities, migrations, schemaGate}`, a separate `pinnedApiDocs[]`, provenance ids `CON-`/`DEC-`/`CAP-`/`ENT-`/`FLD-`/`API-`/`REJ-` and `[PROV: …]`/`-- @prov`/`$comment`/`x-provenance` pointers (03 §1.5, decision D16). If the lead/owner adopts WS2 shapes, §5–§7, §12 and §21 rename accordingly; headings, `REP-018`–`REP-029`, the four-diagram/design checks and `schemaVersion "2.0"` do not change.
**Related decisions:** <approved options plan / owner decisions this follows; do not reopen them>.
**Environment / versions:** DSH `<version>`; plugin `<name@version>`; <other tools pinned here with version>. **No secret value is read or written by this plan.**

---

## 1. Problem & intent

<2–4 sentences: who has what problem, why this slice, what changes for them. Link the approved decision.>

## 2. Current boundary (facts)

<Bullets of what exists / what does not, each with a source that resolves: repo-relative path + line, or a research/evidence id, or `UNVERIFIED`. No host literals.>

- <fact> — source: `<repo-relative path:line>` or `<research entry id>`.
- <fact> — source: <...>.
- Not present today: <...> — verified by `<command>` → see appendix row `<C-n>`.

## 3. Scope and non-goals

### In scope (this slice)

1. <...>
2. <...>

### Explicitly out of scope (do not build here)

<...>

## 4. Requirements (testable)

Each requirement is server-enforced unless stated. "MUST" is normative.

- **REQ-001 (<short name>).** <What MUST happen; measurable condition.>
- **REQ-002 (<short name>).** <...>
- **REQ-00N (<short name>).** <...>

*Every REQ-xxx must reappear in §6/§7 (schema/contract), §13 (behaviour/acceptance), §14 (journey, if user-facing), §9 (file trace) and §16 (task card).*

## 5. Research and provenance

> Artefact **A1**. Index: `research/<slice>/research.md`; provenance register: `research/<slice>/provenance.json` (`R-nn` claim rows — the machine-readable form of the table below; manifest `research.indexPath`, `research.provenancePath`); bundle `01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml`, `04-capabilities.md`, `05-qualification.md`; pinned docs under `research/<slice>/pinned/`. Every claim/constraint/capability cites a source URL or repo path + version/commit + read date + downstream artefact.

| Research artefact | Path | Status |
|---|---|---|
| Landing / existing coverage | `research/<slice>/01-landscape.md` | <present / not applicable — reason> |
| Open-source references | `research/<slice>/02-oss.md` | <...> |
| Draft OpenAPI | `research/<slice>/03-specs/openapi.yaml` | <...> |
| Draft schemas | `research/<slice>/03-specs/schemas/<entity>.json` | <...> |
| Draft Arazzo workflows | `research/<slice>/03-specs/arazzo.yaml` | <...> |
| Capabilities | `research/<slice>/04-capabilities.md` | <...> |
| Qualification / constraints | `research/<slice>/05-qualification.md` | <...> |

**Provenance pointers (claim → source → downstream; the same `R-nn` rows go in `research/<slice>/provenance.json`).**

| Id | Claim / constraint | Source URL or repo path | Version / commit | Read (UTC) | Justifies (schema field / API op / REQ) |
|---|---|---|---|---|---|
| `R-01` | <claim> | <https URL or repo path> | <version/tag/commit> | <YYYY-MM-DD> | <...> |
| `R-02` | <claim> | <...> | <...> | <...> | <...> |

**Open unknowns** (must match manifest `research.unknowns`; none may be stated as fact elsewhere):

- `U-01` <unknown> — owner/next action: <...>.
- Rejected options: <option> — rejected because `R-xx` / <reason>.

## 6. Schema-first data contracts

> Artefact **A2**. Every entity: record shape, fields/types/required, identity/keys, constraints, justification, migration + rollback, engine validation. No API/page/component is specified before its schema exists. Each entity below becomes one entry in manifest `schemas.entities[]`: `{entity, schemaPath, migrationPath, rollback?|rollbackPath?, keys[], justification[R-nn], engineValidation{engine, command, status, evidence[]}}` — `justification[]` and the provenance rows must agree in both directions; `engineValidation.command` must be one of the manifest `validationMethod.commands`/`completionValidation.commands`; `status` is `passed`|`failed`|`pending` (all `passed` before approval).

| Entity | Schema file (JSON Schema 2020-12) | Identity / keys | Migration | Rollback | Engine validation |
|---|---|---|---|---|---|
| <entity> | `spec/schemas/<slice>/<entity>.schema.json` | <PK / unique keys> | `services/<service>/migrations/NNNN_<name>.sql` | <rollback SQL path or statement> | `<command>` → <observed result / appendix row> |

**Justification — every table, column and constraint names the research entry that justifies it.**

| Schema / table.column / constraint | Type / rule | Justified by | Notes |
|---|---|---|---|
| `<table>.<column>` | <type, required/optional, constraint> | `R-01` | <...> |
| `<table>.<column>` | <...> | `R-02` | <...> |

**Invariants (server-enforced):**

- <invariant> — enforced by <constraint / transaction / code path>; tested by <B-xx>.

*Schema gate evidence (independent of schema author):* `<command that validates against the real engine>` → <output/exit code, appendix row>.

## 7. Machine-readable interfaces

> Artefact **A6**. Contracts before handlers. Each contract below is a top-level `apiDocs[]` entry with `kind: "contract"`: `{title, kind: "contract", path, version?, operations?, note?}` — at least one contract entry for an implementation plan; there is no separate `specs[]` field. External docs are `kind: "external"`: `{title, kind, url, versionPin, commit?, retrievedAt, path, capabilities[], usedBy[]?, note?}` with `path` under `research/<planId>/pinned/`. Handlers implement the frozen contract; tables below are explanatory and MUST NOT diverge.

| Contract | Kind | Path | Version | Operations / items | Validated by |
|---|---|---|---|---|---|
| <name> | OpenAPI 3.1 | `spec/<slice>-api.json` | <semver> | <N paths / M operations> | `<command>` → appendix `<C-n>` |
| <name> | Arazzo 1.0.1 | `spec/<slice>-workflows.yaml` | <version> | <N workflows> | `<command>` → appendix `<C-n>` |
| <name> | JSON Schema | `spec/schemas/<slice>/<entity>.schema.json` | <version> | <N definitions> | `<command>` → appendix `<C-n>` |

<Route / interface table — one row per operation, matching the contract exactly; state the operation count and assert the table matches the contract's count. For non-API slices, state "no machine-readable interface in this slice because…" and link the decision/data contract.>

| Method & path / message | Auth / scope | Purpose | Key success / error codes |
|---|---|---|---|
| `<METHOD> </path>` | <none / session / token / scope> | <...> | <2xx; 4xx...> |

**Authority matrix** (replace/omit only if no roles):

| Operation | <Owner> | <Admin> | <Customer/Member> | <Anonymous/Non-member> |
|---|---|---|---|---|
| <...> | <...> | <...> | <...> | <...> |

## 8. System logic and how it works

> Artefact **A3**. Required views: component/context; data and control flow; sequence per key workflow; state transitions for stateful entities; error/retry/expiry paths; invariants and failure modes. At least one machine-renderable Mermaid diagram per key workflow. Each diagram has an id `D-n`, a caption, and is referenced from the logic rows. **Two accepted forms (WS3 hybrid):** (a) an in-plan Mermaid block under a heading containing its `anchor` text — a substring of the heading text with any leading `§` stripped, e.g. `8.1 Component / context` — with the diagram id in a comment (`%% D-n`; default, used below); or (b) a source file at `path` (`.mmd`, `.mermaid` or `.md`) that exists and starts with a Mermaid diagram keyword. The inventory below is mirrored in manifest `design.diagrams[]`: `{id, kind, type: "mermaid", workflowIds[], caption, anchor?, path?}` — at least **4** diagrams, `kind` (`context`|`dataflow`|`sequence`|`state`|`flowchart`|`er`) covering `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`.

**Workflow model** (must match manifest `design.workflows[]`: `{id: W-n, name, entrypoint, steps[], invariants[], failureModes[], diagramIds[]}`):

| Id | Workflow | Entrypoint | Steps | Invariants | Failure modes | `diagramIds[]` |
|---|---|---|---|---|---|---|
| `W1` | <key workflow> | `<route / function / job>` | <1. ...; 2. ...> | <...> | <...> | `D-2`, `D-3` |
| `W2` | <...> | `<...>` | <...> | <...> | <...> | `D-4` |

**Diagram inventory** (must match manifest `design.diagrams[]`; every `workflowIds[]` entry must be a workflow defined above; every workflow referenced by ≥1 diagram; ≥4 diagrams):

| Id | kind | type | `workflowIds[]` | caption | anchor (heading substring, no leading `§`) / path |
|---|---|---|---|---|---|
| `D-1` | `context` | `mermaid` | <W1 / whole slice> | <one-line caption> | `8.1 Component / context` (in-plan block `%% D-1`) |
| `D-2` | `dataflow` | `mermaid` | <W1> | <...> | `8.2 Data and control flow` (in-plan block `%% D-2`) |
| `D-3` | `sequence` | `mermaid` | <W1> | <...> | `8.3 Key sequence` (in-plan block `%% D-3`) |
| `D-4` | `state` | `mermaid` | <W2> | <...> | `8.4 State transitions` (in-plan block `%% D-4`) |

*Error/retry/expiry paths live in the §8.5 table. If an error flow is non-trivial, add a fifth Mermaid block in §8.5 under a heading (e.g. `### 8.6 Error path`), tag it `%% D-5`, give it `kind: "flowchart"` (or `sequence`), and add its row here — then the inventory, workflows and blocks match.*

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
  [*] --> <pending>
  <pending> --> <accepted>: <event>
  <pending> --> <expired>: <expiry>
  <accepted> --> [*]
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

> Artefact **A4** + T-800. Workspace structure contract: `docs/APPLICATION_STRUCTURE.md`. Manifest: `applicationStructure` (`structureDoc`, `approvedRoots: ["."]`, `layout[]`, `parameterSource`, `pathResolution`) **plus** `design.fileStructure[]` (`{path, action: create|modify|delete, responsibility, requirements[]}`) and `design.moduleMap[]` (`{module, responsibility, requirements[], dependsOn?[]}`) carrying the tables below — every `REQ-nnn` traced to files; `requirements[]` may also be `TOOLING` or `EVIDENCE`; `create` paths must be absent on disk and `modify`/`delete` paths present at review time. `design.parameterSource` equals `applicationStructure.parameterSource` and `design.credentialRefs[]` is set-equal to `secretsAndCredentials.credentialRefs` — the gate checks equality.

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
| `vaultReady` | <true|false — truthful> |
| Preflight result | <ok / owner-approved blocker record> |
| Release status | <e.g. not started / security hold T-800 / ...> |

- Load `.dsh/skills/cloudflare-deploy-access/SKILL.md` for the approved route, the D1 API-token quirk and the permission-boundary STOP rule; `.dsh/skills/critical-security-audit/SKILL.md` for SEC-007/SEC-008/REP-016/REP-017.
- Parameters come from `settings/cloudflare.json` (`<keys>`), never duplicated as literals. No messaging/deploy without the owner's explicit go-ahead.
- Rollback / release procedure: <...>.

## 12. API docs and capabilities

> Artefact **A5**. Every external and Harness API the plan relies on is pinned by URL + version/commit + read date + **local doc path**. Save the excerpt/constraint list under `research/<slice>/pinned/` so agents can read it without the network.

| Doc / API | URL | Version / commit / pin | Read (UTC) | Local pinned path | Capabilities / constraints used | Used by (REQ / schema / op) |
|---|---|---|---|---|---|---|
| <external API doc> | <https URL> | <API version / tag / page version> | <YYYY-MM-DD> | `research/<slice>/pinned/<slug>.md` | <capability ids> | <...> |
| <Harness API / tool / contract> | <catalog or doc URL, if any> | DSH `<version>`; plugin `<name@version>`; contract `<name@version>` | <YYYY-MM-DD> | `research/<slice>/pinned/harness-<topic>.md` | <...> | <...> |

**Capability verification** (`research/<slice>/04-capabilities.md`): capability | needed for | verified in (doc + pin) | verified by | status `VERIFIED` / `UNVERIFIED`. No unnamed "the API supports it". Unpinned → open unknown `U-xx`, not fact.

**New outbound endpoints / integrations** (SEC-006): <host, purpose, auth, inventory location>.

## 13. Behaviour specifications and acceptance tests

> Artefact **A7**. One row per behaviour `B-xx`; every `REQ-nnn` token in the plan covered by ≥1 spec; each row has a unit, inputs, outputs, errors, boundaries, a concrete acceptance test and the exact command. A specification that cannot fail a test is not a specification. Manifest `behaviourSpecs[]`: `{id, requirementIds[], unit, inputs, outputs, errors, boundaries, testRef, command}` — `testRef` exists or is a declared `create`/`modify` path; `command` appears in `validationMethod.commands` or `completionValidation.commands`; every spec is covered by ≥1 task gate (`taskGates[].behaviourSpecIds[]`); the plan references each `B-nn`. Planned (not-yet-existing) test commands are marked and are `UNVERIFIED (planned)` in §17 until they run.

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

> Artefact **A8**. Source of journey: <approved journey / runbook 02 RP-3 / options plan section, by id>. Every journey step is served by a named surface; every surface (page/component/API/job in §7/§9) serves ≥1 step — no orphan surface, no unserved step. Manifest `journeyMap[]`: `{stepId, actor, step, surface, servedBy: [{kind, ref, evidence}], testRef?}` — `kind` is `page`|`component`|`api`|`job`; `servedBy[]` lists every surface that serves the step with the evidence (repo path or contract operation) that proves it; `testRef` is optional (resolves if present).

| Step id | Actor | Journey step | Surface | `servedBy[]` — kind: page/component/API/job; ref; evidence | Acceptance test | Status |
|---|---|---|---|---|---|---|
| `J-01` | <actor> | <step> | `<surface name>` | `{kind: "api", ref: "<METHOD /path or module/job>", evidence: "<path:line or contract op>"}` | `B-xx` | served |
| `J-02` | <...> | <...> | <...> | `{kind: "<...>", ref: "<...>", evidence: "<...>"}` | `<...>` | `<...>` |

**Orphan / unserved check:** every surface in §9 appears in the table above; list any surface deliberately carrying no journey step with the reason.

## 15. Skills and role identities

> Artefact **A9**. Record actual identities (agent id / session id / `human:<name>`), not role labels alone. Every named skill must resolve to a real `SKILL.md` or a verified catalog entry; unresolved = `reference unresolved` and blocks. Author ≠ reviewer ≠ repairer; combined duties need a prior owner-approved exception.

**Roles**

| Role | Actual identity | Authored / responsible for | Skills loaded |
|---|---|---|---|
| Owner / final acceptor | `human:<name>` | <...> | — |
| Researcher | `<agent-name>` (session `<...>`) | `research/<slice>/*` | `<skill>` |
| Planner / author | `<agent-name>` (session `<...>`) | plan, manifest, schemas, cards | `planning-runbook`, `schema-first`, `<...>` |
| Builder | `<agent-name or to be named on board>` | `<paths>` | `<skill>` |
| Independent plan reviewers | `<mechanics-reviewer>`, `<repository-reviewer>`, `<security-reviewer>`, `<policy-router>`, `<plan-completeness reviewer>` | reviewer returns only | `plan-review`, `<...>` |
| Quality gate lead / coordinator | `<agent-name>` | merges returns; records/validates result; revision log | `<skill>` |
| Release operator | `<agent-name>` | deploys only after gates + owner go-ahead | `cloudflare-deploy-access`, `<...>` |

**Skills resolution** — mirrored in manifest `skills[]`: `{role, name, source: "repo"|"plugin", path?, plugin?, versionPin, verifiedAt, usedFor?}` — **≥6 entries** covering the required roles `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`. There is **no top-level `roles[]`** in the manifest: role identities are recorded in the table above and in the review records (`REP-011`, `REP-012`, `REP-015`). `source:"repo"` requires a repo-relative `path` ending `SKILL.md` that exists under the approved root with matching frontmatter `name:`; `source:"plugin"` requires `plugin`; `versionPin` and `verifiedAt` (date) are required on every entry. The plan references each `name` and each repo `path`. An unresolved skill is `reference unresolved` and blocks the plan.

| Skill | Role | source | path (repo) / plugin (plugin) | versionPin | Verified how / date | Used for |
|---|---|---|---|---|---|---|
| `cloudflare-deploy-access` | planner, release-operator | `"repo"` | `path: ".dsh/skills/cloudflare-deploy-access/SKILL.md"` | workspace `<revision>` | <how/date> | approved deployment route |
| `critical-security-audit` | planner, plan-reviewer, completed-work-reviewer | `"repo"` | `path: ".dsh/skills/critical-security-audit/SKILL.md"` | workspace `<revision>` | <how/date> | SEC-007/SEC-008/REP-016/REP-017 audit |
| `plan-review` | plan-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | `<1.3.0 once checklist 1.1 is installed; live 1.2.0>` | <how/date> | plan review |
| `completed-work-review` | completed-work-reviewer | `"plugin"` | `plugin: "@local/dsh-review-gate"` | `<1.3.0 once checklist 1.1 is installed; live 1.2.0>` | <how/date> | completed-work review |
| `planning-runbook` | planner, gate-lead | <`"repo"` / `"plugin"` per owner decision D1> | <resolved source per D1> | V2 governance repo `<revision>` | <how/date> | Loop 1 procedure |
| `schema-first` | planner, builder, plan-reviewer | <`"repo"` / `"plugin"` per owner decision D1> | <resolved source per D1> | Harness skill library `<revision>` | <how/date> | research → schema → gate order |

**Independence statement:** <who wrote what; confirm reviewer identities differ from author and from any repairer; confirm builder cannot change acceptance criteria; any combined duty → REP-015 exception recorded where>.

## 16. Task cards and completion gates

> Artefact **A10**. One card per unit of work, linked to the goal; each card carries a completion gate. **Gate fields:** Gate id, Reads, Pass, Fail, Evidence. Create the cards on the board with `pm_task action=create`; record board ids in manifest `relatedBoard` (`goalId` + `taskIds`, required for implementation plans) and `taskGates[]`: `{cardId, boardTaskId, goalId?, gateId, reads, pass, fail, evidence, behaviourSpecIds[]}` — `boardTaskId` unique and set-equal to `relatedBoard.taskIds`; `goalId` = `relatedBoard.goalId` if present; `behaviourSpecIds[]` resolve and every behaviour spec is covered; plan references each card id + gate id. A task with no completion gate must not be created.

**Task cards**

| Card | Unit of work | Requirements | Files | Depends on | Completion gate | Behaviour spec ids (`behaviourSpecIds[]`) | Evidence |
|---|---|---|---|---|---|---|---|
| `T-<slice>-01` | <...> | `REQ-0xx` | `<paths>` | — | `GATE-01` | `B-xx` | <file / output> |
| `T-<slice>-02` | <...> | `REQ-0yy` | `<paths>` | `T-<slice>-01` | `GATE-02` | `B-yy` | <...> |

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

> Artefact **A11**. Keep the heading keyword "Validation". Manifest `validationMethod`, `completionValidation`, and `citationAppendix: {heading, total, verified, unverified, planned}` must agree with this section; the gate parses the 5-column appendix table below against those counts.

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

> Every command, path, `file:line` reference and count this plan cites has a row below with what **actually ran** and what **actually came back**. `Status` is `VERIFIED` or `UNVERIFIED` only. A claim that cannot be executed (no network, sandbox denial, missing credential) is `UNVERIFIED` with the reason and is worded as unresolved in the body. Planned test commands that do not exist yet are `UNVERIFIED (planned)` and never stated as current fact. Claim ids `C-n` are referenced from the body. Manifest `citationAppendix`: `{heading: "Citation verification appendix", total, verified, unverified, planned}` — the gate parses this 5-column table to check the counts.

| Id | Claim (as stated in the plan) | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | <claim, e.g. the file exists / line says X / the count is N / gate passes> | `<command>` | <observed output / exit code, verbatim> | `VERIFIED` |
| `C-02` | <claim> | `<command>` | <observed output / exit code> | `UNVERIFIED` — <reason: blocked by ...> |
| `C-03` | <planned test command, stated as future work> | `<command that will run the test>` | <not yet runnable — test to be created> | `UNVERIFIED (planned)` |

**Summary:** `total` = `<N>` rows; `verified` = `<V>`; `unverified` = `<U>`; `planned` = `<P>` (the `UNVERIFIED (planned)` subset). Manifest `citationAppendix` `heading`, `total`, `verified`, `unverified`, `planned` must match this table.

## 18. Independent plan review

> Artefact **A12**. Keep the heading keyword "Plan review". Review answers "may this be built as written?"; a recorded `pass` with zero blocking failures is required before any code.

| Field | Value |
|---|---|
| Gate | `plan-review` |
| Checklist | `review_gate_contract` checklist `<1.1>` (`55` items; plan-applicable `48`, `35` blockers; live before amendment: 43 items, plan-applicable 36, 23 blockers) + plan-completeness items `REP-018`–`REP-029` (`repository_engineering_rule`; WS3 final ids: `REP-018` umbrella, `REP-019` research, `REP-020` schemas, `REP-021` logic, `REP-022` diagrams, `REP-023` file structure, `REP-024` pinned API docs, `REP-025` behaviour specs, `REP-026` journey, `REP-027` skills, `REP-028` task gates, `REP-029` citation appendix) |
| Checklist version | `<1.1 from review_gate_contract>` — recorded in result and manifest `planReview.checklistVersion` |
| Revision | `<1–3>` — recorded in manifest `planReview.revision` and the revision log below |
| Reviewer identity | `<distinct from author and repairer>` — recorded in the result and manifest `planReview.reviewerIdentity` |
| Reviewer identities | <mechanics-reviewer>, <repository-reviewer>, <security-reviewer>, <policy-router>, <completeness reviewer> — distinct from author/repairer |
| Result path | `.review/gate-result-<planId>.json` (mirror `.review/gate-result.json`; reviewer returns in `.review/returns/`) |
| Current status | `in_review` until pass |
| Policy/legal items | routed to `<authorized human>`; not resolved by a reviewer |
| Citation sample re-run | reviewer selects the sample (includes every claim that a gate/check/review passed); any non-reproduction = fail |

**Revision log** (max 3; a fourth is `revision limit exceeded`; a third consecutive fail raises a Yellow Card):

| Rev | Failing gate result path | What changed | Why this addresses the cause, not the symptom |
|---|---|---|---|
| 1 | <none / `.review/...`> | <...> | <...> |

## 19. Risks, rejected alternatives and accepted risks

- **Risks:** <...>.
- **Rejected alternatives:** <option> — rejected because <evidence / decision>.
- **Accepted risks (owner approval required; record who approved and where):** <...>.
- **Policy/legal (owner signoff, not resolved by the plan author):** <...>.

## 20. Owner decisions

- **Already approved:** <decisions / options plan ids> — this plan follows them and does not reopen them.
- **Requested by this plan (blocking):** <...>.
- **Requested by this plan (non-blocking):** <...>.

## 21. Plan manifest

> Keep the heading keyword "Plan manifest". Companion: [`plans/<slice>.manifest.json`](<slice>.manifest.json) (schema `spec/plan-manifest.schema.json`). Gate: `npm run plan:check` (also part of `npm run check`). The plan MUST reference its manifest filename.

**Manifest checklist — common fields (all MUST unless marked):** WS3's enforced schema, aligned in revision 2.

| Field | Required | Status in this manifest |
|---|---|---|
| `schemaVersion: "2.0"` (WS3 final; single accepted const — both existing manifests are amended under WS4) | yes | <set> |
| `planId`, `title`, `planFile`, `planType: "implementation"`, `status`, `owner`, `createdAt` | yes | <set; status `in_review` until review passes> |
| `openSourceRepos[]` (≥1: `name`, https `url`, pinned `commit`, `license`, `usage`; optional repo-relative `localPath`) | yes | <set> |
| `apiDocs[]` (≥1; top-level, **PINNED** for implementation plans — see the pinned shapes below) | yes | <set> |
| `validationMethod` (`commands`, `checks`, `evidence`) | yes | <set> |
| `completionValidation` (`commands`, `checks`, `evidence`) | yes | <set> |
| `planReview` (`gate: "plan-review"`, `reviewerRole`, `resultPath`, `checklist`; optional `checklistVersion`, `revision`, `reviewerIdentity` — see below) | yes | <set> |
| `relatedBoard` (`goalId`, `taskIds[]`) | **yes for implementation plans** (optional otherwise) | <set> |
| `applicationStructure` (`structureDoc`, `approvedRoots`, `layout[]`, `parameterSource`, `pathResolution`) | yes for implementation plans | <set> |
| `secretsAndCredentials` (`source`, `credentialRefs[]`, `fileReadsAllowed: false`, `ownerEntryOnly: true`, `sweepRule`) | yes for implementation plans | <set> |
| `deploymentAccess` (`route`, `scopes[]`, `credentialRef`, `ttlMinutes`, `approval`, `revocation`, `tooling`, `vaultReady`) | yes for implementation plans | <set> |

**Plan-redefinition fields — WS3 final enforcement draft (pending owner approval; required for `planType: "implementation"` unless marked optional):**

| Field | Shape (WS3) | Artefact | Status in this manifest |
|---|---|---|---|
| `research` | `{indexPath, provenancePath, artifacts: [{kind, path, note?}], unknowns: [{id, question, status, recordedIn}]}` — register at `research/<slice>/provenance.json` | A1 | <set> |
| `schemas` | `{entities: [{entity, schemaPath, migrationPath, rollback?\|rollbackPath?, keys[], justification[R-nn], engineValidation{engine, command, status, evidence[]}}]}` | A2 | <set> |
| `design` | `{workflows: [{id: W-n, name, entrypoint, steps[], invariants[], failureModes[], diagramIds[]}], diagrams: [{id, kind, type: "mermaid", workflowIds[], caption, anchor?, path?}] (≥4; kind `context`\|`dataflow`\|`sequence`\|`state`\|`flowchart`\|`er`, covering context, dataflow, sequence and ≥1 of state/flowchart), fileStructure: [{path, action: create\|modify\|delete, responsibility, requirements[]}], moduleMap: [{module, responsibility, requirements[], dependsOn?[]}], parameterSource, credentialRefs}` — last two equal/set-equal to the T-800 blocks (gate equality check) | A3, A4 | <set> |
| `apiDocs[]` pinned entries | `kind: "external"`: `{title, kind, url, versionPin, commit?, retrievedAt, path, capabilities[], usedBy[]?, note?}` (`path` under `research/<planId>/pinned/`); `kind: "contract"`: `{title, kind, path, version?, operations?, note?}` — at least one contract; no separate `specs[]` | A5, A6 | <set> |
| `behaviourSpecs` | `[{id, requirementIds[], unit, inputs, outputs, errors, boundaries, testRef, command}]` | A7 | <set> |
| `journeyMap` | `[{stepId, actor, step, surface, servedBy: [{kind: page\|component\|api\|job, ref, evidence}], testRef?}]` | A8 | <set> |
| `skills` | `[{role, name, source: "repo"\|"plugin", path?, plugin?, versionPin, verifiedAt, usedFor?}]` — ≥6 entries covering `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`; **no top-level `roles[]`**; identities live in §15 and the review records | A9 | <set> |
| `taskGates` | `[{cardId, boardTaskId, goalId?, gateId, reads, pass, fail, evidence, behaviourSpecIds[]}]` — `boardTaskId` set-equal to `relatedBoard.taskIds` | A10 | <set> |
| `citationAppendix` | `{heading, total, verified, unverified, planned}` — parsed against the 5-column appendix table in §17 | A11 | <set> |
| `planReview` extension | optional `checklistVersion`, `revision`, `reviewerIdentity` (distinct from author) | A12 | <set / optional> |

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

- [ ] Normative definition satisfied: this is a specification package, not prose; every artefact A1–A12 exists or is honestly marked `MISSING`/`UNVERIFIED`.
- [ ] `MUST` headings present and gate-critical keywords intact. **Existing six:** "Plan review" (§18), "Validation" (§17), "Plan manifest" (§21), "Application path structure" (§9), "Secrets, vault and credential handling" (§10), "Deployment access" (§11). **WS3's ten:** "Research and provenance" (§5), "Schema-first data contracts" (§6), "Machine-readable interfaces" (§7), "System logic and how it works" (§8), "API docs and capabilities" (§12), "Behaviour specifications and acceptance tests" (§13), "Journey map" (§14), "Skills and role identities" (§15), "Task cards and completion gates" (§16), "Citation verification appendix" (§17).
- [ ] Plan references its manifest filename, `docs/APPLICATION_STRUCTURE.md` (`structureDoc`) and `settings/cloudflare.json` (`parameterSource`).
- [ ] Every `REQ-xxx` appears in schema/contract, behaviour spec, module trace, journey map (if user-facing) and a task card; every `B-nn` has its `unit`, input, output, error, boundary, test ref and exact command, and is covered by ≥1 task gate (`behaviourSpecIds[]`); every task card has a completion gate with Gate id / Reads / Pass / Fail / Evidence; `boardTaskId` is set-equal to `relatedBoard.taskIds`.
- [ ] Research bundle exists; `research/<slice>/provenance.json` (`R-nn`) matches the plan's pointer table; every claim/capability/constraint has URL or repo path + version/commit + read date + downstream artefact; unknowns recorded (`research.unknowns[]`); every listed artefact exists and is referenced.
- [ ] Every schema entity has a JSON Schema file; every table/column/constraint cites its research entry; engine validation and migration + rollback evidenced; schemas precede interfaces in the work order.
- [ ] Every external and Harness API is pinned (top-level `apiDocs[]` `kind:"external"`: `versionPin` + `retrievedAt` + existing local `path` under `research/<slice>/pinned/`; contracts are `kind:"contract"`; no separate `specs[]`); no unnamed capability claims.
- [ ] Every key workflow has a Mermaid diagram (`D-n`); state transitions and error/retry/expiry paths modelled; `design.workflows[]` present with `diagramIds[]` resolving; the inventory matches manifest `design.diagrams[]` (`{id, kind, type:"mermaid", workflowIds[], caption, anchor?, path?}`; ≥4 diagrams; kinds cover `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`); each in-plan block carries `%% D-n` under a heading containing its `anchor` text (a heading substring with any leading `§` stripped), or its source-file `path` exists and starts with a Mermaid keyword.
- [ ] File tree is repository-relative, inside the approved root; module responsibilities and REQ→file trace complete (`design.fileStructure[]` / `design.moduleMap[]`); `design.parameterSource` and `design.credentialRefs` equal the T-800 blocks; no drive-letter host paths or secret/parameter file names anywhere.
- [ ] T-800 blocks complete in plan and manifest; `vaultReady` truthful; preflight result recorded; STOP condition stated.
- [ ] Journey map complete: every step served and every surface serves ≥1 step; manifest `journeyMap[]` uses `servedBy[{kind: page|component|api|job, ref, evidence}]` and optional `testRef`.
- [ ] Skills all resolve (manifest `skills[]` ≥6 entries covering `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`; `source:"repo"` with existing `path` ending `SKILL.md` and matching frontmatter `name:`, or `source:"plugin"` with `plugin`; `versionPin` + `verifiedAt` required); actual identities recorded in §15 and the review records (there is no top-level `roles[]`); author ≠ reviewer ≠ repairer; no combined duty without prior owner-approved exception.
- [ ] Citation verification appendix present: every command/path/line/count has an executed row with real output/exit code and status `VERIFIED`/`UNVERIFIED`; planned commands marked; manifest `citationAppendix` `{heading, total, verified, unverified, planned}` matches the 5-column table; reviewer can reproduce a sample.
- [ ] No `<...>` placeholder survives; grep for `TODO`/`TBD`/`MISSING`/`UNVERIFIED` and confirm each remaining hit is intentional and explained.
- [ ] `npm run plan:check` PASS on this plan + manifest (once the WS3 `schemaVersion: "2.0"` schema/gate amendment is installed); `relatedBoard` (`goalId` + `taskIds`) and `taskGates[]` (`behaviourSpecIds[]`) complete; manifest `status` is `in_review` until the independent plan review records `pass` under checklist 1.1 with `REP-018`–`REP-029` resolved (plan-applicable 48 items, 35 blockers; `REP-019`, `REP-024`, `REP-029` plan-only; `REP-018` umbrella + `REP-011`/`REP-012`/`REP-015` for independent review).
- [ ] No code written for this slice before the plan review passes; no live file outside the approved change set touched by planning.
