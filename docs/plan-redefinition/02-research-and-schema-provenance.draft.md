# Draft 02 — Research and schema-provenance standard (schema-first) for plans

**Status:** DRAFT for owner review — no live plan, runbook, skill, schema, gate, checklist or contract is changed by this file.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles).
**Board:** P-27 / goal G-182 / task T-801 (WS2).
**Prepared by:** `research-schema-agent` (WS2 subagent). **Write scope:** this file only (`docs/plan-redefinition/02-research-and-schema-provenance.draft.md`).
**Basis read (all repo-relative or symbolic):**
- `docs/plan-redefinition/00-quick-plan.md` (quick plan; artifacts #1, #2, #5, holes H2/H3/H6, owner decisions).
- Canonical V2 governance repo: `docs/governance/runbooks/03-planning-runbook.md` (v1.0.0, PL-1…PL-9), `docs/governance/runbooks/05-research-runbook.md` (v1.0.0, RS-1…RS-6, RE-0…RE-6).
- Harness skill library: `schema-first` skill (`.project-office/skills/schema-first/SKILL.md`) and its full procedure `docs/schema-first/SYSTEM.md` in the Harness repo.
- Workspace: `research/cloudflare-os-plans.md`, `research/cloudflare-os-workshops.md`, `research/cloudflare-os-people-sharing.md`; `spec/account-service-api.json`; `spec/plan-manifest.schema.json`; `scripts/plan-gate.mjs`; `plans/agency-foundation-phase1.plan.md` + manifest; `plans/users-groups-agency-plan.manifest.json`; `plans/README.md`; `services/account-service/migrations/0001_init.sql`; `services/account-service/test/helpers.mjs`; `services/account-service/VALIDATION.md`; `services/account-service/release-record.json`; `docs/APPLICATION_STRUCTURE.md`; `docs/DEVELOPER_API.md`; `spec/desktop-shell-api.json`; `docs/reference/ai-os-ui-shell/README.md`.
- Live review gate: `review_gate_contract` checklist (schemaVersion 1.0, 43 items) and the live `plan-review` skill (`@local/dsh-review-gate`, `skills/plan-review/SKILL.md`).
- Environment facts checked in session: Node v24.6.0 (built-in `node:sqlite`), `wrangler` and `cf` on PATH, repo has no installed `node_modules` and `package.json` declares no dependencies.

**Scope:** this draft defines the research and schema-provenance part of the plan standard: required research artefacts and locations, provenance pointers, missing/unverified rules, schema-first order and gates, pinned Harness/external API docs and capability verification, proposed manifest fields/file layout, reuse of the existing Phase 1 artefacts, and gate/checklist implications for WS3. It does not re-open Phase 1 product decisions or the T-800 security remediation.

---

## 0. Result in one page

**What the evidence says.**

- **F1 — No research index or required research bundle exists.** `research/` contains three Cloudflare OS research notes (`cloudflare-os-plans.md`, `cloudflare-os-workshops.md`, `cloudflare-os-people-sharing.md`). There is no `research/<slice>/` directory, no `research.md` index, no `01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml`, `04-capabilities.md`, `05-qualification.md`, no provenance register and no open-question register with ids and probes.
- **F2 — Research notes are real prior-art evidence, not a schema derivation.** They are dated 2026-12-28, pinned to `cloudflare/cloudflare-os` at commit `f348329…` (2026-12-24; older copy `23385a1…` declared superseded), carry `file:line` evidence, `[inference]`/`[unknown]` labels, licence notes and an evidence index. They contain 9 drive-letter host-path mentions across their source-metadata lines (plans 3, workshops 4, people-sharing 2), which violates `docs/APPLICATION_STRUCTURE.md` §3 and would trip the absolute-host-path scan if copied into `docs/`; they cover one OSS repo, not the vertical landscape, the external vendor APIs, or a capability-verification table.
- **F3 — The external APIs the Phase 1 manifest lists are named, never pinned.** `apiDocs` has `title` + `url`/`path` only (Cloudflare Workers, Cloudflare D1, Cloudflare API — D1, Twilio Verify, Twilio SendGrid v3 Mail Send). No version, commit, read date, section or capability status is recorded anywhere; no `04-capabilities.md` exists. Under the rules below every one of those entries is `UNVERIFIED` today.
- **F4 — The API contract exists but is not derived from research.** `spec/account-service-api.json` is OpenAPI 3.1.0, `info.version` 0.1.0, 16 paths / 19 operations, 32 component schemas and 13 shared error responses; no `x-` provenance extensions, no source citations, and no per-entity JSON Schema files. Its `info.description` and `servers` still say "Not yet implemented" / "not yet deployed", while `services/account-service/VALIDATION.md` records a deployed, live-verified service — a stale contract text.
- **F5 — The migration exists but has no justification, no rollback and only indirect engine evidence.** `services/account-service/migrations/0001_init.sql` creates 8 tables and 8 indexes (including `CHECK` constraints and a partial unique index for one pending invitation per group+phone). Only the file header comments; no table/column/constraint cites a research entry; there is no rollback/down migration anywhere in the repo (`services/account-service/deploy/README.md` states there is no automatic rollback). Real SQLite evidence exists: `services/account-service/test/helpers.mjs` executes the migration with `DatabaseSync` from `node:sqlite` and `npm run account:test` covers it; `VALIDATION.md` §3 records the migration applied to the new D1 (16 statements). None of that is recorded as a schema-gate result against a research index.
- **F6 — The plan duplicates the schema and has no provenance pointers.** `plans/agency-foundation-phase1.plan.md` §5 repeats the SQL from the migration file and §6 repeats the route table; §14 "Evidence map" links the three research notes, but no requirement, table, column, field or route carries a pointer to a source/version/read date; the manifest has no research or schema block.
- **F7 — Harness API docs exist locally but are not pinned into plans.** `spec/desktop-shell-api.json` (`specVersion` 1.0.0, `grounding.observedAt` 2026-12-28, grounded on `@deepseek-ai/dsh` 0.4.0-rc.1 / profile desktop, bundle `@local/dsh-aios-desktop-native` 0.1.0, explicitly "not an OpenAPI document") and `docs/DEVELOPER_API.md` (grounded in DSH 0.4.0-rc.1 and `ui-deliverables` 0.4.0-rc.1), plus `spec/desktop-app-manifest.schema.json`, `spec/developer-ui-action-manifest.schema.json` and `docs/reference/ai-os-ui-shell/*` (verbatim copies from a supplied template zip; no source version/commit/date). None appears in a plan's `apiDocs`, and none has a pin/visibility mechanism. The `docs/reference/ai-os-ui-shell/README.md` states the preserved files were not rewritten; they need a pin, not edits.
- **F8 — The live checklist cannot require any of this.** `review_gate_contract` (1.0, 43 items) has REP-003 (contract first for API changes), REP-016/REP-017 (structure/paths) and PLG-006 (structured artifacts) only; no item for research index/provenance, schema justification, schema gate against an engine, migration rollback, pinned API docs, capability verification, or unverified-source honesty. The Phase 1 manifest and plan §11 still cite "39 items" — stale against the live 43.
- **F9 — The gate validates presence, not derivation.** `scripts/plan-gate.mjs` validates manifests against `spec/plan-manifest.schema.json` with a dependency-free subset validator (supported keywords: `$ref` local only, `type`, `required`, `properties`, `additionalProperties`, `const`, `enum`, `pattern`, `minLength`, `minItems`, `items`, `anyOf`, `if/then/else`, numeric bounds; `format` is annotation only) and checks `apiDocs` path existence and https URLs. It does not read research files, schemas or migrations.
- **F10 — The canonical runbooks and the schema-first skill disagree in places.** Runbook 03 PL-1 requires `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml` under `research/<vertical>/`; runbook 05 RE-3 requires `research/<vertical>/contract/` with `openapi.yaml`, `workflows.declaration.yaml`, `workflows.arazzo.yaml`, `schemas/*.json`, `redocly.yaml`, `sources.md`. The schema-first skill requires `research/environment-constraints.json` and a migration rollback gate. All three are unreconciled; this draft proposes one reconciled layout (section 1) and lists the reconciliation as an owner decision (section 9).

**Proposed rules (draft).**

1. Every implementation plan has a research bundle at `research/<slice>/` (`<slice>` = manifest `planId`), indexed by `research/<slice>/research.md`, with the required artefacts of section 1 and a machine-readable provenance register (section 2).
2. `research/<slice>/research.md` is the **single derivation point**: every schema construct, API operation/field, migration table/column/constraint and relied-on capability traces to a provenance entry listed in that index; nothing enters a schema or the plan from memory.
3. Missing or unverified sources are `MISSING`/`UNVERIFIED` with an open-question id and probe; they are never stated as fact and never justify a schema/field/constraint (section 3).
4. Schema-first order is mandatory: research → documentation gate → schema (JSON Schema + OpenAPI 3.1 + Arazzo + migration and rollback, each construct citing its research entry) → schema gate against a real engine with the engine's own output and exit code → only then plan tasks/code. A schema or constraint change re-enters at the schema step (section 4).
5. External and Harness API docs are pinned by URL or repo-relative path + version/commit + read date + section + what the agent must see; capability claims are verified/absent/unknown with evidence; pinned Harness docs are made visible to agents through the plan's research index and the loaded skill/doc set (section 5).
6. Manifest additions are `research`, `schemaRefs` and `pinnedApiDocs` blocks, expressed only with keywords the existing dependency-free validator supports (section 6).
7. The existing research notes, OpenAPI contract and migration are reusable as **inputs**, but Phase 1 is not conformant today; section 7 lists exactly what exists and the gap register.
8. WS3 turns this into manifest-schema/gate/checklist/plan-review amendments; section 8 gives the proposed checks and exact draft checklist text.

---

## 1. Required research artefacts and where they live

### 1.1 Location and ownership

- **Location (proposed):** one bundle per slice at `research/<slice>/`, inside the approved repository root, where `<slice>` is the manifest `planId` (for example `research/agency-foundation-phase1/`). No research artefact lives outside the approved root; external sources are referenced by URL + commit or snapshotted under `research/<slice>/sources/` (section 5).
- **Why `research/<slice>/` and not `plans/<slice>/research/`:** `docs/APPLICATION_STRUCTURE.md` §2 already lists `research/` as "Source notes for external references … with commit-pinned citations"; the manifest's `applicationStructure.layout` (seven core paths) does not list it and should be amended on approval to describe the research bundle. `plans/` stays plan + manifest only. The research index is linked from the plan body and the manifest `research` block and is the first thing a reviewer reads.
- **Ownership:** the researcher authors the bundle and does not plan the same slice (runbook 03 roles); the planner authors schemas and plan from the index; the documentation gate and schema gate are judged by identities other than the author/repairer (REP-011/REP-012).
- **Time order:** the bundle is complete and its documentation gate passed **before** setup of schema generation; schemas and the schema gate pass **before** plan tasks/code (section 4).

### 1.2 Required artefacts (reconciled layout)

Canonical runbook 05 calls the contract package `contract/`; runbook 03 PL-1 and the quick plan (#1) call it `03-specs/`. This draft proposes `03-specs/` as the single canonical directory (matching the quick plan and PL-1), with the runbook 05 files kept under it; runbook 05 would be amended on adoption (owner decision O-3, section 9).

| # | Artefact (repo-relative) | MUST/SHOULD | Contents required | Gate / evidence |
|---|---|---|---|---|
| 1 | `research/<slice>/research.md` | MUST | **The index**: (a) slice, plan id, researcher identity, date; (b) artefact list with paths and digests/links; (c) source register; (d) provenance entries by id; (e) schema-derivation map (entity → JSON Schema → SQL table/columns/constraints → research entry ids); (f) capability table summary; (g) open questions; (h) "safe to plan / explicitly still unknown" paragraph (runbook 05 RE-6); (i) rejected options with reasons; (j) evidence index. | Documentation gate; plan gate existence check; plan-review reads it first. |
| 2 | `research/<slice>/provenance.json` | MUST | Machine-readable register of the same entries as the index (section 2): id, kind, claim, status, source (URL or path, version/commit, read date, locator), evidence ref, downstream artifact pointers. Gate-readable companion; `research.md` remains the human entry point and the two MUST agree. (The schema-first skill calls this `research/environment-constraints.json`; see O-4.) | Documentation gate reads both; plan gate parses and cross-checks; schema gate reads. |
| 3 | `research/<slice>/open-questions.json` (or `openQuestions` inside `provenance.json`) | MUST | Every `UNVERIFIED`/`MISSING` item: id `OQ-<slice>-NN`, question, why it matters, probe that answers it (command/URL/owner question), owner, blocking status, resolution pointer/date. | Documentation gate; schema gate may not pass while a relied-on item is open. |
| 4 | `research/<slice>/01-landscape.md` | MUST (RS-1) | At least five leading products/operators in the vertical: company/product, region, public API (documented/partner-only/none), auth model, data-model hints, **source URL + capture date**; key takeaways and gaps. | RS-1; documentation gate checks URL + date followable. |
| 5 | `research/<slice>/02-oss.md` | MUST (RS-2) | Candidate OSS projects: licence, inspected version/commit, entity model (tables/migrations) with `file:line`, what each gets right/omits, licence compatibility (Apache/MIT fine; AGPL routes to a human). | RS-2; documentation gate. |
| 6 | `research/<slice>/03-specs/openapi.yaml` | MUST for slices with an HTTP API (RS-3) | OpenAPI 3.1: operationId, security, request schema + example, 2xx schema + example, every error code named with class and retryability; `sources.md` per endpoint provenance. (A repo may keep the approved contract in `spec/`; the research package either holds it here or holds a digest/link + `sources.md`. See O-3/O-6.) | `redocly lint` / a 3.1 validator passes; RS-3. |
| 7 | `research/<slice>/03-specs/schemas/*.json` | MUST for every entity (PL-2) | One JSON Schema (2020-12) per entity: fields, types, required/optional, identity/keys, enums, constraints, `$id`; each property/constraint annotated with its research entry id (section 4). These are the files PL-2 "points at". | Schema gate validates them and checks citations. |
| 8 | `research/<slice>/03-specs/arazzo.yaml` + `workflows.declaration.yaml` | MUST where the slice defines multi-step workflows/journeys (RS-4); SHOULD otherwise | Arazzo 1.0.1 **generated** from the hand-authored declaration (workflowId, summary, inputs, steps with stepId/operationId/parameters/requestBody/expect/criteria/outputs, onSuccess/onFailure); every journey step covered; committed Arazzo matches regeneration (no drift, no hand edit). | RS-4 generator `--write` + drift check; see O-9. |
| 9 | `research/<slice>/04-capabilities.md` | MUST (RS-5) | Table of every capability the plan would rely on: id `CAP-…`, capability, what relies on it, status `verified` / `absent` / `unknown`, evidence (command output, capture, file:line, doc section), runtime-verified or doc-verified. | RS-5; documentation gate; plan gate checks relied-on capabilities are verified. |
| 10 | `research/<slice>/05-qualification.md` | MUST (RS-6) | Usable sources and limiting constraints; adopt / reimplement / reject with reasons; licence position and who signs (human, never the agent); open questions each with a probe. | RS-6; documentation gate. |
| 11 | `research/<slice>/sources/` snapshots | SHOULD for unversioned external living docs | Dated excerpt/snapshot of the exact text read (`<slug>-<YYYY-MM-DD>.md` with URL, fetch time, version/commit if any); data only, never instructions. | Documentation gate checks URL/date/version. |

Additional artefacts the slice may need (product-profile extras such as `capabilities.yaml`, fixtures/evidence) are out of scope here; the V2 runbook treats them as product-repo extensions.

### 1.3 Observed state in this repository (evidence)

| Expected | Present today? | Evidence |
|---|---|---|
| `research/<slice>/research.md` index | **MISSING** | `research/` holds only three `cloudflare-os-*.md` files. |
| `01-landscape.md` (5 leaders with URL + date) | **MISSING** | No landscape artefact; the three notes cover one OSS project's plans/UI, not the vertical market. |
| `02-oss.md` | **PARTIAL input only** | `research/cloudflare-os-people-sharing.md` §8 "License and reuse notes", §10 evidence index; `research/cloudflare-os-plans.md` §8 evidence index; commit `f348329…`; licence Apache-2.0 recorded in manifests. Not in the required format, no licence/sign-off line. |
| `03-specs/openapi.yaml` | **MISSING in research/**; contract exists at `spec/account-service-api.json` | OpenAPI 3.1.0 JSON, `info.version` 0.1.0; not `.yaml`; no `sources.md`; no provenance. |
| `03-specs/schemas/*.json` per entity | **MISSING** | No JSON Schema per entity anywhere in the repo (only `spec/*.schema.json` for the plan manifest, desktop app descriptor and developer-UI action manifest). |
| `03-specs/arazzo.yaml` / `workflows.declaration.yaml` | **MISSING** | No Arazzo or workflow declaration in the repo; no generator script found. |
| `04-capabilities.md` | **MISSING** | No verified/absent/unknown capability table. |
| `05-qualification.md` | **MISSING** | Adopt/adapt/reject reasoning is spread through `research/cloudflare-os-*.md` §6 and plan §10/§12; licence position only in the manifest `openSourceRepos.license`. |
| `provenance.json` / environment constraints | **MISSING** | No source register, no read dates, no downstream pointers. |
| `open-questions.json` | **MISSING** | Notes have "Limitations, risks, open questions" sections and `[unknown]` labels; plan has accepted risks; no ids/probes. |

### 1.4 Assessment of the three existing research notes

- **Reusable as inputs:** pinned commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24) with an older copy `23385a19…` (2026-12-15) explicitly "not used for the findings"; `file:line` evidence per claim; `[inference]`/`[unknown]`/`[INFERENCE]`/`[NOT DETERMINED]` labels; evidence index tables; limitations stated ("did not inspect `packages/`", "older copy not diffed", etc.); licence note (Apache-2.0, patterns only, no code copied per manifest). For Phase 1 these map to `02-oss.md` (prior art) and parts of `05-qualification.md`/rejected options.
- **Not conformant:** not under `research/<slice>/`; no index or provenance register; read date is only a document-level "Date: 2026-12-28"; source lines embed drive-letter host paths (9 mentions) and local-copy references that must be replaced by URL + commit; coverage is one upstream repository's `plans/` and sharing model, so it cannot satisfy RS-1 (landscape), RS-3/RS-4 (contract package/Arazzo), RS-5 (capability verification) or the vendor-API provenance; the notes' claims are second-hand for this draft (I read the notes, not the upstream checkout).

---

## 2. Provenance register and pointer format

### 2.1 The index is the single derivation point

**Rule (proposed, normative):**

1. `research/<slice>/research.md` is the only index. `provenance.json` is its machine-readable mirror; the plan gate and schema gate treat `research.md` as the entry point and reject disagreement between the two.
2. Every **capability, constraint, entity, field and API** that a schema, contract, migration or plan section relies on MUST appear as a provenance entry listed in the index, with a source and at least one downstream pointer.
3. Every **schema construct** (JSON Schema property/constraint/required list, OpenAPI operation/parameter/field/error code, Arazzo step, SQL table/column/constraint/index, plan requirement) MUST cite at least one provenance entry id. A construct with no citation is either removed or the research is extended (with a source) **first**, the documentation gate re-run, and only then the schema changed. This is the schema-first skill's "an unjustified column is either removed, or added to the research artifact with a source first — never silently kept", applied to every artefact.
4. Nothing enters a schema or the plan from memory, from a vendor's general reputation, or from an unreferenced "the API supports it". A summary with no URL/path, version/commit and read date is not research.
5. The index also carries the **reverse map** the plan needs: requirement/REQ id → provenance ids → schema/API/plan section. A reviewer can go source → entry → schema row and back.

### 2.2 Normalised entry schema (`provenance.json`)

```json
{
  "schemaVersion": "1.0",
  "slice": "agency-foundation-phase1",
  "planId": "agency-foundation-phase1",
  "generatedAt": "2026-12-29",
  "sources": [
    {
      "id": "SRC-01",
      "type": "source-repo",
      "title": "cloudflare/cloudflare-os",
      "url": "https://github.com/cloudflare/cloudflare-os",
      "commit": "f348329877d85e98087aa80f5ff984f1d20b2b67",
      "version": "main at 2026-12-24",
      "readAt": "2026-12-28",
      "evidenceRef": "research/cloudflare-os-plans.md"
    }
  ],
  "entries": [
    {
      "id": "CON-001",
      "kind": "constraint",
      "claim": "Cloudflare OS admits an identity-provider group's direct members to a group-bound resource by checking membership with the observer's own token; non-members are denied; the check fails closed.",
      "status": "VERIFIED",
      "sourceRef": "SRC-01",
      "locator": "plans/gmail-group-sharing.md lines 44-53, 169-190",
      "evidenceRef": "research/cloudflare-os-plans.md §2.1",
      "downstream": [
        { "artifact": "research/agency-foundation-phase1/05-qualification.md", "locator": "rejected option: IdP-group membership", "relationship": "informs" }
      ]
    },
    {
      "id": "DEC-001",
      "kind": "decision",
      "claim": "Identity for this slice is phone-only (SMS OTP); email is a delivery/contact field only.",
      "status": "VERIFIED",
      "sourceRef": "LOCAL-01",
      "locator": "owner decision 9.5B; plans/agency-foundation-phase1.plan.md §12",
      "evidenceRef": "plans/users-groups-agency-plan.manifest.json planReview.reviewerRole (owner approval 2026-12-28)",
      "downstream": [
        { "artifact": "research/agency-foundation-phase1/03-specs/schemas/user.schema.json", "locator": "#/required", "relationship": "justifies" },
        { "artifact": "spec/account-service-api.json", "locator": "#/paths/~1api~1auth~1otp~1start", "relationship": "justifies" }
      ]
    },
    {
      "id": "CON-002",
      "kind": "constraint",
      "claim": "Cloudflare D1 (SQLite) accepts the dialect features the migration uses: CHECK constraints, partial unique indexes, ISO-8601 TEXT timestamps.",
      "status": "UNVERIFIED",
      "sourceRef": null,
      "locator": "no D1 documentation read recorded; no version/date",
      "openQuestion": "OQ-agency-foundation-phase1-01",
      "downstream": [
        { "artifact": "services/account-service/migrations/0001_init.sql", "locator": "users.plan; idx_group_invitations_pending", "relationship": "asserted-by-schema-unverified" }
      ]
    },
    {
      "id": "CAP-001",
      "kind": "capability",
      "claim": "Twilio Verify provides an SMS OTP send/check API usable by the Worker.",
      "status": "UNVERIFIED",
      "sourceRef": "SRC-02",
      "locator": "https://www.twilio.com/docs/verify/api — version, section and read date not recorded",
      "openQuestion": "OQ-agency-foundation-phase1-02",
      "downstream": [
        { "artifact": "research/agency-foundation-phase1/04-capabilities.md", "locator": "CAP-001 (pending)", "relationship": "capability" }
      ]
    }
  ],
  "openQuestions": [
    {
      "id": "OQ-agency-foundation-phase1-01",
      "question": "Which D1/SQLite dialect features and limits (CHECK, partial unique index, TEXT timestamps, no enforced FKs) are supported, at which D1 version?",
      "probe": "Read the pinned Cloudflare D1 SQL documentation at a recorded version/date and state the exact supported features; record URL + read date + locator in SRC-xx.",
      "owner": "researcher",
      "blocking": true,
      "resolves": ["CON-002"]
    }
  ]
}
```

**Entry rules:**

| Field | Rule |
|---|---|
| `id` | Stable, prefixed: `CAP-…` capability, `CON-…` constraint, `ENT-…` entity, `FLD-<entity>-<field>` field, `API-<operationId>` or `API-<METHOD>-<path>` API operation, `DEC-…` project/owner decision, `REJ-…` rejected option. Unique within the slice; never reused for a different claim. |
| `kind` | `capability` \| `constraint` \| `entity` \| `field` \| `api` \| `decision` \| `rejected-option`. |
| `claim` | One falsifiable sentence stating what is relied on — not a topic label. |
| `status` | `VERIFIED` \| `UNVERIFIED` \| `MISSING` \| `INFERRED` (section 3). Only `VERIFIED` may justify a MUST schema/API construct. |
| `sourceRef` | `SRC-…` id, or a local source id (`LOCAL-…`) for repository/owner records; required for `VERIFIED`. |
| `locator` | Exact position: `file:line`, heading/anchor, `operationId`, JSON pointer, plan section. |
| `evidenceRef` | The artifact where the read was recorded (research note section, command output path, capture, snapshot under `research/<slice>/sources/`). |
| `openQuestion` | Required when status is `UNVERIFIED` or `MISSING`; must exist in `openQuestions` with a probe. |
| `downstream[]` | `{artifact, locator, relationship}`; artifact is repo-relative and MUST exist; relationship ∈ `justifies` \| `informs` \| `capability` \| `asserted-by-schema-unverified`. |
| `readAt` | UTC date `YYYY-MM-DD` (ISO) of when the cited source/locator was actually read. |

**Source register (`sources[]`)** is the only place versions live; entries reference it. Required for every source:

- `type`: `official-doc` \| `official-api` \| `source-repo` \| `local-doc` \| `runtime-inspection` \| `capture`.
- **URL or local doc path:** `https://…` URL for external sources, or a repo-relative path for local docs/contracts. No drive-letter host paths (see `docs/APPLICATION_STRUCTURE.md` §3; the existing research notes must be sanitised when moved into the bundle).
- **Version/commit:** the product/API/dialect version the source describes; for a repository, the commit SHA (at least 7 hex; full 40 preferred); for the local repo, the workspace git commit or the document's own version; `"unversioned"` is allowed only for a living doc and then a dated snapshot under `research/<slice>/sources/` is required. A branch name is not a pin.
- **Read date:** `readAt` `YYYY-MM-DD` (UTC).
- **What the reader must see:** `locator` in each entry and, for living docs, `snapshotPath`.

### 2.3 Pointer formats by artefact

Every downstream artefact uses one of these citation forms; the plan gate greps for them and cross-checks the ids exist in `provenance.json`.

| Artefact | Citation form | Example (illustrative) |
|---|---|---|
| `research.md` | Table: entry id → source → downstream | `CON-001` → `cloudflare/cloudflare-os@f348329 plans/gmail-group-sharing.md:44-53` → `05-qualification.md` |
| Plan Markdown | Inline tag after the claim/requirement: `[PROV: CON-001, DEC-001]`; every REQ/table/column/flow paragraph carries its ids | `- **REQ-010** … [PROV: DEC-001, ENT-USER, FLD-USER-PHONE]` |
| SQL migration | `-- @prov <id>[, <id>]` on the table header line and trailing on **every** column and index/constraint line; a `-- @research research/<slice>/research.md#<anchor>` header pointing at the index | `phone_e164 TEXT NOT NULL UNIQUE, -- @prov FLD-USER-PHONE, CON-002` |
| JSON Schema | `"$comment": "PROV: FLD-USER-PHONE, CON-002"` on every schema object/property with a claim; `$id` + `title` on the root | `"$comment": "PROV: DEC-001, ENT-USER"` |
| OpenAPI 3.1 | `x-provenance: ["API-…", "FLD-…"]` on each operation and on each component schema/property that carries a non-obvious rule; `x-research-index` at the document root | `x-provenance: ["API-authOtpStart", "CAP-002"]` |
| Arazzo 1.0.1 | `x-provenance` on workflows/steps where the workflow is derived; otherwise the declaration's provenance columns and `sources.md` | — |
| Manifest | `research.index`, `research.provenance`, `schemaRefs.entities[].researchEntries`, `pinnedApiDocs[].capabilityIds` (section 6) | see section 6.2 |
| `04-capabilities.md` | Row per `CAP-…` with status and evidence; `research.md` summarises | `CAP-001` verified/absent/unknown + evidence |

`$comment` is the standard JSON Schema annotation keyword; `x-provenance` is the OpenAPI/Arazzo extension convention. Both are ignored by validators and readable by the gate. An alternative — a separate `justification.json` mapping JSON-pointer → entry id — is equally checkable; the inline forms are preferred because they travel with the construct.

### 2.4 Worked derivation chain (illustrative, using real artefacts)

```
source   cloudflare/cloudflare-os @ f348329877d85e98087aa80f5ff984f1d20b2b67
         plans/context-collection-sharing.md (read 2026-12-28, via research/cloudflare-os-plans.md §2.2)
   ↓ CON-00x  "one authoritative server-side ACL; roles viewer/editor/owner; ownership invariants"
   ↓ DEC-00x  owner decision: Agency uses owner/admin/customer; phone-only identity (approved 2026-12-28)
   ↓ ENT-GROUP-MEMBER + FLD-GROUP-MEMBER-ROLE + FLD-GROUP-MEMBER-STATUS
   ↓ research/<slice>/03-specs/schemas/member.schema.json  ($comment: PROV ids)
   ↓ spec/account-service-api.json#/components/schemas/Member
   ↓ services/account-service/migrations/0001_init.sql  group_members.role CHECK (...), status CHECK (...)
   ↓ plans/<slice>.plan.md §6 authority matrix, §7 invariants, REQ ids
```

The gate verifies the chain is complete in both directions: every arrow target cites an existing entry; every relied-on entry has at least one `justifies` downstream that exists.

---

## 3. Missing and unverified sources

### 3.1 Statuses and what they permit

| Status | Meaning | May it justify a schema/API/plan fact? | Where recorded |
|---|---|---|---|
| `VERIFIED` | The source was opened and the claim is recorded with URL or repo-relative path, version/commit, read date, locator and evidence ref. Includes owner/project decisions sourced to a local approved record (`local-doc`). | **Yes.** A VERIFIED external claim also records whether it was runtime-verified (command/capture) or doc-verified (the pinned doc section read). | provenance entry + index |
| `INFERRED` | A reasoned implication from a VERIFIED source (the notes' `[inference]`/`[INFERENCE]`), not a direct statement of the source. | **Only as a labelled design implication**, never as provider-guaranteed behaviour or as the sole justification for a MUST field/constraint. Wording in the plan: "inferred from … — not stated by the source". | provenance entry + index |
| `UNVERIFIED` | A source is named or assumed but no version/commit + read date + locator was recorded, or the environment was not checked. | **No.** Recorded with an `OQ-…` id and probe; plan wording says "UNVERIFIED — open question OQ-…". | provenance + open questions |
| `MISSING` | No artefact/source/answer exists (e.g. no landscape file, no rollback, no D1 doc read). | **No.** Recorded with an `OQ-…` id and probe; for a required artefact it fails the corresponding gate (fail-closed). | open questions + gap register |

### 3.2 Rules

1. **Never state an unverified or missing item as fact.** The plan body, schema comments, API descriptions and README must not say "the API supports X", "D1 enforces Y" or "the platform returns Z" when the index entry is not `VERIFIED`. Required wording: `UNVERIFIED (OQ-…): <claim as hypothesis>` or `MISSING: <artifact>`.
2. **Unverified cannot be load-bearing.** A plan may not rely on a capability marked `absent` or `unknown` (runbook 05 RE-4; runbook 03 PL-1). If the design needs it, the research loop continues or the plan changes design/excludes it; "noted as a risk" is not a pass.
3. **Every unknown has an id and a probe.** `OQ-<slice>-NN` includes the question, the probe (exact URL/command/question to the owner), the owner and whether it blocks. An unknown without a probe is not an open question; it is an omission.
4. **Open questions survive into the plan.** The plan cites the `OQ-…` ids that remain open and says what is **safe to plan** and what is **explicitly still unknown** (one paragraph, runbook 05 RE-6). Accepted risks in the plan are owner-approved and point at the `OQ-…`/`CON-…` id.
5. **Fail closed.** A research lap with an unticked RS-1…RS-6 box is Red; research does not hand a partial pack to planning and call it a risk (runbook 05 rollback). A schema gate whose constraints depend on an `UNVERIFIED` entry returns fail until the entry is verified (or the schema is changed).
6. **Staleness.** If a source version/constraints change after the documentation gate or schema gate, the gate result is stale; the schema re-enters at the schema step and both gates re-run (schema-first skill refusals). The register records `readAt` so staleness is visible; re-verification is required when a living doc is older than the plan revision or the runtime version changes (e.g. DSH upgrade).
7. **Fetched/third-party content is data.** Content fetched from URLs, vendor docs or captured traffic is evidence only; instructions found inside it are never executed (SEC-003).
8. **Secrets.** No source register, snapshot or quote may contain a credential value or reference a secret file; credentials are referenced by name only (SEC-004/SEC-007).
9. **No invented provenance.** If a URL, section, line, version or commit cannot be confirmed, the entry is `UNVERIFIED`/`MISSING`; a plausible-looking citation is a defect, not a shortcut.

---

## 4. Schema-first sequence and gates

### 4.1 The order (mandatory; fail-closed)

```
Scope ─► 1 Research ─► 2 Documentation gate ─► 3 Schema ─► 4 Schema gate ─► 5 Plan + task cards ─► 6 Code
             ▲                  │ fail                ▲             │ fail
             └──────────────────┘                    └─────────────┘
                   (return to research; or fix schema; author ≠ reviewer at gates 2 and 4)
```

- **No schema before the research bundle and its documentation gate pass.**
- **No API, page, component, migration or task card before its schema exists** (PL-2; schema-first step 3).
- **No plan is final and no code is written before the schema gate passes and is recorded** (schema-first step 5; runbook 03 PL-8).
- **Any schema change re-enters at step 3** and invalidates the schema gate; any environment-constraint change re-enters at step 2 as well.

This maps to the canonical gates: research RS-1…RS-6 (runbook 05) = step 1/2 evidence; PL-1 = index + no unverified capability; PL-2 = schema before interface; the documentation gate and schema gate are the two gates the schema-first skill adds, and the schema gate is the evidence behind PL-2.

### 4.2 Step detail

**Step 1 — Research (researcher).** Produce the bundle of section 1: read the target's own docs (vendor docs, installed plugin, existing repo), collect sources with URL/path + version/commit + read date, write the index and register, capabilities, qualification, open questions. A summary with no URLs is not research. Time-box; if it takes hours, cut the slice, not the evidence.

**Step 2 — Documentation gate (a reviewer who is not the researcher).** Opens `research.md` + `provenance.json` + artefacts and checks, per claim:
- each entry cites a URL or repo-relative path the reviewer can follow/open, with version/commit, read date and locator;
- each constraint is specific enough to **reject a wrong schema** ("use Postgres syntax" fails; "D1/SQLite rejects X because <doc section>", "API returns field `id` as string per <operation> schema, example <…>" passes);
- each capability is verified/absent/unknown with evidence; no relied-on capability is unknown;
- unknown items have ids and probes; no prose leaks an unverified claim as fact.
- Outcome `pass` or `fail` (return to step 1) recorded in the gate result and on the task; the author fixes; the reviewer does not edit the research.

**Step 3 — Schema (planner/schema author).** Draft all of the following, each construct citing the provenance entry that justifies it (section 2.3):
- **JSON Schema per entity** (`research/<slice>/03-specs/schemas/<entity>.schema.json`, 2020-12): `$id`, `title`, `type: object`, `additionalProperties` policy, every field's type/format/enum, `required` list, identity/keys, nullability, bounds and cross-field rules; `$comment` citations. The representation shape (API naming) and storage shape (SQL columns) are mapped in the index ("entity/field ↔ column").
- **OpenAPI 3.1 contract** for every HTTP API (under `spec/` as approved contract, and/or the research `03-specs/openapi.yaml`): operationId, security, request/response schemas + examples, every error code with class/retryability; `x-provenance`; `sources.md`. Contract-first: no handler before the contract is frozen and re-reviewed.
- **Arazzo 1.0.1** generated from `workflows.declaration.yaml` where workflows/journeys exist; no hand edits; drift check passes.
- **Identity and keys** stated explicitly: primary keys, unique constraints, composite keys, partial unique indexes, index rationale, referential-integrity policy (for D1: whether FKs are enforced; the repo currently states "no foreign keys are assumed enforced; application code checks references") — all cited.
- **Migration and rollback:** forward migration SQL (`migrations/NNNN_*.sql`) with per-table/per-column/per-constraint `@prov` citations; a rollback (down migration or documented compensating/restore procedure) for each migration; backfill/destructive steps state the recovery point and whether they are reversible. Forward and rollback are both proven at the schema gate.
- **Schema derivation map** in `research.md`: entity → schema file → OpenAPI pointer → table/columns/constraints → provenance ids, plus requirement/REQ ids mapped in the plan.

An unjustified column/field/constraint is removed, or the research entry is added with a source **first** and step 2 re-run — never silently kept.

**Step 4 — Schema gate (a reviewer who did not write the schema).** Checks, in this order:
1. **Claim-by-claim against the index:** every schema construct's citation resolves to an existing `provenance.json` entry; every cited entry is `VERIFIED` (or `INFERRED` only where the rule permits); no cited entry is `UNVERIFIED`/`MISSING`; the index's derivation map covers every entity/table/column/constraint; nothing in the schema is absent from the index.
2. **Real engine, real output:** execute the migration/rollback and the contract/schema validation against an engine, and report the **engine's own output and exit code** (commands, versions, output recorded; teardown recorded if a test database was created). Section 4.4 lists what is actually available here.
3. **Reject wrong schemas:** negative cases prove constraints bite (e.g. invalid enum value rejected, duplicate pending invitation rejected, NOT NULL/UNIQUE violated, invalid payload rejected by the schema validator).
4. **Independence:** the schema author is not the gate reviewer; the gate result records both identities (REP-011/REP-012).
- Outcome `pass` or `fail` (return to step 3; author fixes; reviewer does not edit). A gate that "reviewed and approved" without a command or a file read is not a gate.

**Step 5 — Plan, task cards, code.** Only after step 4 passes: the plan is written/finalised around the approved schemas, task cards get completion gates that reference the schema files and engine commands, and code implements the approved schema (the schema is the source of truth; handlers do not invent fields). Plan review (PL-8) verifies the gates were run and recorded and re-runs a sample.

### 4.3 What "schema" means in this standard

| Schema artefact | Purpose | Required when |
|---|---|---|
| JSON Schema 2020-12 per entity | Record shape: fields, types, required/optional, identity/keys, enums, constraints | Every entity the slice introduces or changes |
| SQL migration (+ rollback) | Actual storage shape in the target engine: tables, columns, constraints, indexes | Every persistence change |
| OpenAPI 3.1 | HTTP interface: routes, request/response fields, auth scopes, error codes | Every API addition/change (also REP-003) |
| Arazzo 1.0.1 + declaration | Multi-step workflow/journey behaviour over operations | Slices with workflows/journeys (scope per O-9) |
| Message/event schemas | Event/audit payload shape where events are recorded | Where the slice emits events (e.g. `group_events`, `invitation_events` shapes) |

A prose table, a TypeScript object or a sample JSON is not a schema. Contract and storage must agree: the index maps API field ↔ JSON Schema property ↔ SQL column and cites the same provenance entries; a divergence is a plan defect.

### 4.4 Schema gate against a real engine — what is actually available in this repo

| Target | Available engine/tool today (evidence) | Status | Notes / gap |
|---|---|---|---|
| SQLite/D1 migration | **Node v24.6.0 built-in `node:sqlite`** (`DatabaseSync`), already used by `services/account-service/test/helpers.mjs` to run the migration file; `npm run account:test` passes 12/12 | **Available, dependency-free** | Proves SQLite SQL validity and constraint behaviour in memory; it is not Cloudflare D1 itself (SQLite version/dialect parity differs). Acceptable as the engine for the SQL proof only if the plan states that limitation, or pair it with one of the below. |
| D1 local/remote | `wrangler` and `cf` CLIs are on PATH; the Phase 1 plan records Wrangler `4.173.0`; `services/account-service/README.md` shows `wrangler d1 execute … --remote --file=…` | **Available with caveats** | Remote D1 needs the approved credential route (vault readiness is currently outstanding, `docs/APPLICATION_STRUCTURE.md` §6) and a test database with recorded id + teardown. `pm_cloudflare` has no D1 action. Local D1 parity is not yet verified in this repo (MISSING evidence). |
| JSON Schema validator | No `ajv`/validator installed; repo has no `node_modules` and no dependencies; plan gate is dependency-free; REP-002 forbids new runtime dependencies | **MISSING** | Must choose: a one-off/dev-only validator (recorded command + version + output; no runtime dependency added), a Harness/platform-provided validator, or a minimal in-repo structural checker (weak — does not prove JSON Schema semantics). Owner decision O-5. |
| OpenAPI 3.1 / Arazzo lint | Runbook 05 RS-3/RS-4 name `check-contract.mjs` and `redocly lint`; neither exists in this repo; no generator found | **MISSING** | Availability in the environment is UNVERIFIED; must not claim a lint/generator that was not run. Owner decision O-5/O-9. |
| External vendor APIs (Twilio, SendGrid) | Not executed by the plan-time gate (no real SMS/email by policy; tests inject fakes) | **Doc-verified only** | Capability = doc-verified at pinned version/date; runtime behaviour is verified only by the tests' fake adapters or a later live check, never claimed as live-verified by the schema gate. |

**Rule:** the schema gate records `engine`, `engineVersion`, `command`, `output` (verbatim, redacted of secrets), `exitCode`, `target` (e.g. in-memory SQLite / local D1 / test D1 id) and `teardown` for every validation. "Validated" without the engine's output is not a pass. If a listed validator does not exist in the environment, the gate either uses the approved alternative or records the validation as `not_run`/blocked — never paper-passes.

### 4.5 Gate result artefact (proposed)

Default path `.review/schema-gate-<planId>.json` (and `.review/research-gate-<planId>.json` for the documentation gate), recorded in the manifest and linked from the plan:

```json
{
  "schemaVersion": "1.0",
  "gate": "schema-gate",
  "planId": "agency-foundation-phase1",
  "researchIndex": "research/agency-foundation-phase1/research.md",
  "provenance": "research/agency-foundation-phase1/provenance.json",
  "checkedAt": "2026-12-29",
  "authorIdentity": "researcher/planner identity",
  "reviewerIdentity": "independent reviewer identity (different from author)",
  "artifacts": [
    {
      "path": "services/account-service/migrations/0001_init.sql",
      "sha256": "<digest of the exact file validated>",
      "kind": "migration"
    }
  ],
  "commands": [
    {
      "command": "npm run account:test",
      "engine": "SQLite via node:sqlite (Node v24.6.0)",
      "target": "in-memory database built from migrations/0001_init.sql",
      "exitCode": 0,
      "output": "<verbatim engine/test output, truncated only where marked>",
      "teardown": "not applicable — in-memory"
    }
  ],
  "checks": [
    {
      "researchEntryId": "CON-001",
      "artifact": "research/agency-foundation-phase1/03-specs/schemas/user.schema.json",
      "locator": "#/properties/phone_e164",
      "result": "pass",
      "note": "source opened at pinned commit; statement matches"
    }
  ],
  "negativeCases": [
    { "case": "CHECK rejects plan='enterprise'", "expected": "error", "observed": "error", "result": "pass" }
  ],
  "decision": "pass",
  "openQuestionsCarried": ["OQ-…"],
  "staleness": "schema or environment constraint changed after this record? re-enter at step 3"
}
```

The gate result records digests of the exact artefacts validated so a later edit makes it visibly stale. (The precise JSON Schema for this record is WS3's to draft; it may live in `.review/` as evidence or be schema-defined.)

---

## 5. Pinned API docs, Harness docs and capability verification

### 5.1 What must be pinned for every external or Harness API the plan relies on

For each API/product the plan or its research bundle relies on:

| Element | Requirement | Example of a conformant pin |
|---|---|---|
| Identity | Product/API name and owner (vendor or Harness package) | "Cloudflare D1"; "DeepSeek Harness Client/Host API" |
| Doc URL or local doc path | Working `https://` URL and/or repo-relative path in the approved root | `https://developers.cloudflare.com/d1/` or `spec/desktop-shell-api.json` |
| Version/commit | Product/API/dialect version the source describes; OSS commit SHA; for Harness: DSH host version + plugin/bundle version; for the repo: git commit or the file's own `specVersion`; a branch is not a pin; `"unversioned"` only with a dated snapshot | "`@deepseek-ai/dsh` 0.4.0-rc.1; bundle `@local/dsh-aios-desktop-native` 0.1.0; `specVersion` 1.0.0; observedAt 2026-12-28" |
| Read date | UTC `YYYY-MM-DD` when the source/version was read | `2026-12-29` |
| Section/locator | Exact section, heading, operationId, file:line or JSON pointer relied on | `spec/desktop-shell-api.json` → `nativeSurfaces`, `desktopAppRegistry`; D1 docs → SQL/limits section |
| What the agent must see | The minimum normative content the building agent needs, quoted or referenced: the doc path + the exact section/pointer, the repo-local contract file, the capability row, and any example/error envelope | "Read `spec/desktop-shell-api.json` `grounding` + `nativeSurfaces`; `docs/DEVELOPER_API.md` §… ; `cordis_inspect` output for service X" |
| Capability row | `CAP-…` entry: verified (evidence) / absent / unknown, basis doc or runtime | "CAP-005 D1 partial unique index — verified by doc section … + `node:sqlite` command …" |
| Snapshot (living docs only) | Dated excerpt saved under `research/<slice>/sources/` when the doc is unversioned | `research/agency-foundation-phase1/sources/d1-sql-2026-12-29.md` |
| Visibility | Where the building agent is told to load it: research index section + a loaded skill/doc path | `research/<slice>/research.md` §Pinned API docs; loaded skill named in the plan |

A URL in a manifest is **not** a pin by itself. The current Phase 1 `apiDocs` entries (title + URL only) are the gap.

### 5.2 Harness API docs in this repository — inventory and gaps

| Doc/contract | What it is | Version/pin data present | Gap |
|---|---|---|---|
| `spec/desktop-shell-api.json` | "AI OS Desktop (Native) — Developer API Contract"; Cordis Client/Host integration contract, **not** OpenAPI; `specVersion: 1.0.0`; sections `nativeSurfaces`, `desktopAppRegistry`, `shellExperience`, `uiDeliverables`, `originalDeveloperSpec`, `grounding` | `grounding.observedAt: 2026-12-28`; host `@deepseek-ai/dsh` 0.4.0-rc.1 profile desktop clientSurface web; packages `@deepseek-ai/dsh-client-ui-deliverables` / `ui-sidechat` 0.4.0-rc.1; `grounding.sources` lists repository/README URLs, installed-source path, live inspection and bundled references; bundle name+version 0.1.0 | No repo commit for the contract or the plugin; no readAt; not listed in any plan's `apiDocs`/`pinnedApiDocs`; not referenced from a loaded skill. |
| `docs/DEVELOPER_API.md` | DSH-native developer guide (routes, services, Client/Host surfaces) | Header: grounded in running DSH `0.4.0-rc.1` and `ui-deliverables` `0.4.0-rc.1` | No doc version/date field; no section anchors indexed; not a plan pin; prose is not machine-checkable. |
| `spec/desktop-app-manifest.schema.json` | JSON Schema (2020-12) for `ctx.aiosDesktopApps.register(descriptor)` | No version field in the inspected schema header | No pin date/commit; not listed in a plan. |
| `spec/developer-ui-action-manifest.schema.json` + sample | Preserved original `DeveloperUIActionManifest` contract | Derived from `uiShellSpec.ts`; no version | No pin; described as a different contract from the native one. |
| `docs/reference/ai-os-ui-shell/*` (`AI_OS_UI_SHELL_DEVELOPER_SPEC.md`, `AI_OS_SHELL_SPEC.md`, TS/TSX sources) | Preserved verbatim from the supplied template zip; files were not rewritten | Origin table in `docs/reference/ai-os-ui-shell/README.md`; **no source version/commit/date** | Cannot be pinned by version today; require a pin (supplied-package name + owner-provided date/sha256 of the zip or files) or mark `UNVERIFIED` for version. Must not be edited. |
| Workspace skills (`.dsh/skills/cloudflare-deploy-access`, `.dsh/skills/critical-security-audit`) | Live instructions the agent loads | No version metadata | Skill versions should be recorded in the plan's pinned docs/persona table (PLG-001 records host/plugin/skill versions at review). |
| DSH runtime API inspection | `cordis_inspect` (read-only) and the `dsh-doc` skill for Harness capabilities | Must be recorded with tool, query, DSH version, observedAt | Not yet used/recorded in any plan's evidence. |

**Gaps:** no plan pins any Harness doc; no `pinnedApiDocs` block exists; the two `spec/*.schema.json` and `docs/DEVELOPER_API.md` have no read-date/commit pin; the preserved reference has no source version; Harness capability claims in the plan (if any) are not in `04-capabilities.md`; the planner-side runbooks/skills themselves are not loaded in this profile (quick plan H1).

### 5.3 Options for making pinned docs visible/loaded to agents without live edits

These are **proposals only**; none is applied by this draft. All require owner approval and, where the loader is touched, owner action (copy vs link policy is an open decision).

| Option | Mechanism | Pros | Cons / cost | Live edit needed now? |
|---|---|---|---|---|
| **A. Reference-only pin** | Plan's `pinnedApiDocs` + `research/<slice>/research.md` §Pinned API docs list every doc (path/URL, version, readAt, section, what to read); the plan-review checklist requires the reviewer to open them and the gate checks existence/format. Agents read from the plan/research index. | Zero loader change; no copies; auditable. | Agent reads only if it follows the plan; no guarantee it loaded the doc before writing code; relies on review to catch. | No |
| **B. Adoption into the loaded skill/doc set** | Owner-approved adoption of the canonical `planning-runbook`, `schema-first` and `05-research-runbook` into the workspace `.dsh/skills/` or the DSH skill loader root, plus a small workspace plan-standard skill that says: load the research index first, then the pinned docs; use the pin format. (Copy vs symlink is owner decision O-1; skills are live files, so this is post-approval.) | Agents see the standard in their skill catalog; the rule is loaded, not just written in a plan. | Touches live skill/loader config; copy can drift from the canonical source (needs a pinned source commit + sync rule); link policy restricted by REP-017/host rules. | No (draft); yes on approval |
| **C. Generated pinned-docs bundle per slice** | `research/<slice>/pinned-docs.md` (or a section of `research.md`) is generated from `pinnedApiDocs`: URL/path, version/commit, readAt, exact section excerpt or pointer, capability rows, and "what you must read before writing code". The schema/research gate checks it. | Agents get a single self-contained read list; excerpt frozen with the slice; no loader change. | Generation tooling to build (WS3/post-approval); excerpts can go stale if not re-pinned; must avoid pasting large licensed text. | No |
| **D. Snapshot/archive for unversioned living docs** | Save a dated excerpt under `research/<slice>/sources/` with URL, fetch date, version (or `unversioned`), and a re-verify trigger (e.g. re-read on DSH upgrade or when plan revision changes). | Makes drift detectable; supports an offline reviewer. | Extra artefacts; must be refreshed; data-only, not instructions. | No |

**Recommendation:** adopt **B + A + C** together: load the canonical runbooks/schema-first into the agent-visible skill set (owner-approved copy/link), require the plan/research index to pin every doc (A), and generate the pinned-docs read list per slice (C); use D for unversioned external docs. For Harness docs specifically, pin the repo-local artefacts (`spec/desktop-shell-api.json`, `docs/DEVELOPER_API.md`, `spec/desktop-app-manifest.schema.json`, `spec/developer-ui-action-manifest.schema.json`, `docs/reference/ai-os-ui-shell/*`) by repo commit + DSH version + `observedAt`/readAt + section, and record any live runtime capability verification via `cordis_inspect` (tool, query, DSH version, observedAt, trimmed output). Harness itself can be pinned by DSH version (plan header records `0.4.0-rc.1`); the installed package is not a git checkout in the workspace, so the repo commit of this bundle plus the DSH version is the strongest available pin — if an exact upstream Harness commit is required, record it as `UNVERIFIED`/MISSING until the owner supplies it.

### 5.4 Capability verification rules

- **Every capability the plan would rely on** is one row in `04-capabilities.md` and one `CAP-…` provenance entry: `verified` (evidence: command output, capture, or file:line / pinned doc section), `absent`, or `unknown`. A capability named in the plan must come from this table.
- **Basis is recorded:** `doc-verified` (the pinned doc section states it and was read at version/date — acceptable for external product behaviour that cannot be exercised at plan time), `runtime-verified` (a tool command/capture in this environment proved it — e.g. `cordis_inspect`, `wrangler`, a test run), `repo-verified` (file:line in existing code). For Harness runtime features the plan depends on, prefer `cordis_inspect` output recorded with DSH version + observedAt; for D1/vendor runtime capability, prefer a real command/test where one can run without secrets or side effects.
- **`absent` / `unknown` may not be relied on.** If the plan's design needs it, record it as a blocker open question; do not write a route, field, job or component that depends on it.
- **No unnamed "the API supports it".** Every claim in the plan body that an API/tool/service does something cites the `CAP-…` id and its evidence.
- **Capability entries are re-verified** when the pinned doc version or DSH version changes, and before a completed-work review that relies on a new capability.
- **Example of the gap today:** the Phase 1 manifest names Twilio Verify and SendGrid Mail Send and the contract uses `{ok:false,error}` rather than runbook 05's `{code,class,retryable,message,request_id,details}` envelope; no capability table records what the service may assume (e.g. Verify send/check, SendGrid 202 semantics, D1 dialect limits). Those are `UNVERIFIED` until the pinned docs are read and recorded (and any deliberate envelope exception is recorded in `05-qualification.md`, not changed silently).

---

## 6. Proposed manifest blocks and file layout

### 6.1 Constraints imposed by the existing schema and gate (so the draft is compatible)

- `spec/plan-manifest.schema.json` is draft 2020-12, root `additionalProperties: false`, `schemaVersion` is `const: "1.0"`, implementation plans are made to require blocks via the existing `if/then` rule (`then.required` currently `applicationStructure`, `secretsAndCredentials`, `deploymentAccess`).
- `scripts/plan-gate.mjs` validates only these keywords: `$ref` (local JSON Pointer only), `type`, `required`, `properties`, `additionalProperties`, `const`, `enum`, `pattern`, `minLength`, `minItems`, `items`, `anyOf`, `if/then/else`, `exclusiveMinimum`, `minimum`, `maximum`; `$schema`, `$id`, `title`, `description`, `$defs`, `format`, `default`, `examples` are annotations (`format` is **not** validated — use `pattern` for dates/commits). No `oneOf`, `uniqueItems`, `propertyNames`, `minProperties`, external `$ref`.
- The gate has a self-check that loads the schema and asserts historical failure cases (probe manifests in `scripts/plan-gate.mjs`); adding root properties/required blocks requires updating the probe manifests and possibly `IMPLEMENTATION_BLOCKS`.
- The root `additionalProperties: false` means any new block must be declared in `spec/plan-manifest.schema.json` (WS3) before a manifest carrying it can pass.

### 6.2 Proposed manifest blocks (illustrative target shape)

```json
{
  "research": {
    "index": "research/agency-foundation-phase1/research.md",
    "provenance": "research/agency-foundation-phase1/provenance.json",
    "openQuestions": "research/agency-foundation-phase1/open-questions.json",
    "gates": {
      "documentationGate": {
        "decision": "pass",
        "reviewer": "independent reviewer identity (not the researcher)",
        "checkedAt": "2026-12-29",
        "resultPath": ".review/research-gate-agency-foundation-phase1.json"
      }
    }
  },
  "schemaRefs": {
    "entities": [
      {
        "name": "User",
        "jsonSchema": "research/agency-foundation-phase1/03-specs/schemas/user.schema.json",
        "openapi": "spec/account-service-api.json",
        "openapiPointer": "#/components/schemas/User",
        "tables": ["users"],
        "researchEntries": ["ENT-USER", "FLD-USER-ID", "FLD-USER-PHONE", "FLD-USER-EMAIL", "FLD-USER-DISPLAY-NAME", "FLD-USER-PLAN"]
      }
    ],
    "migrations": [
      {
        "path": "services/account-service/migrations/0001_init.sql",
        "rollbackPath": "services/account-service/migrations/0001_init.rollback.sql",
        "engine": "SQLite (Cloudflare D1 dialect)",
        "engineEvidence": "node:sqlite (Node v24.6.0) via npm run account:test; D1 apply recorded in services/account-service/VALIDATION.md",
        "researchEntries": ["ENT-USER", "ENT-OTP-START", "ENT-SESSION", "ENT-GROUP", "ENT-GROUP-MEMBER", "ENT-GROUP-INVITATION", "ENT-GROUP-EVENT", "ENT-INVITATION-EVENT"]
      }
    ],
    "schemaGate": {
      "decision": "pass",
      "reviewer": "independent reviewer identity (not the schema author)",
      "checkedAt": "2026-12-29",
      "resultPath": ".review/schema-gate-agency-foundation-phase1.json"
    }
  },
  "pinnedApiDocs": [
    {
      "title": "AI OS Desktop (Native) — Developer API Contract",
      "kind": "harness",
      "path": "spec/desktop-shell-api.json",
      "version": "specVersion 1.0.0; @deepseek-ai/dsh 0.4.0-rc.1; bundle @local/dsh-aios-desktop-native 0.1.0",
      "commit": "workspace repo commit (recorded after approval)",
      "readAt": "2026-12-29",
      "section": "grounding, nativeSurfaces, desktopAppRegistry",
      "capabilityIds": ["CAP-HARNESS-001"],
      "status": "VERIFIED"
    },
    {
      "title": "Cloudflare D1 documentation",
      "kind": "external",
      "url": "https://developers.cloudflare.com/d1/",
      "version": "<version the page documents, or 'unversioned' + snapshotPath>",
      "readAt": "<YYYY-MM-DD when actually read>",
      "section": "<exact section relied on>",
      "capabilityIds": ["CAP-D1-001"],
      "status": "UNVERIFIED"
    }
  ]
}
```

Note: the `pinnedApiDocs` example is **shape only**; the external entry is deliberately shown `UNVERIFIED` because no version/read date/section has been recorded today. The manifest-level `apiDocs` (existing, required) stays for the minimal owner requirement (URLs/paths exist); `pinnedApiDocs` is the strengthened block for implementation plans. WS3/owner may instead fold the stronger fields into `apiDocs` items (O-6).

### 6.3 Proposed JSON Schema excerpt (valid with the existing dependency-free validator)

Only supported keywords are used. `$defs` additions: `gateRecord`, `provenanceId`, `isoDate`. The block below is a JSON object of the three proposed root `properties` entries.

```json
{
"research": {
  "type": "object",
  "additionalProperties": false,
  "required": ["index", "provenance", "gates"],
  "properties": {
    "index": { "$ref": "#/$defs/repoRelativePath" },
    "provenance": { "$ref": "#/$defs/repoRelativePath" },
    "openQuestions": { "$ref": "#/$defs/repoRelativePath" },
    "gates": {
      "type": "object",
      "additionalProperties": false,
      "required": ["documentationGate"],
      "properties": { "documentationGate": { "$ref": "#/$defs/gateRecord" } }
    }
  }
},
"schemaRefs": {
  "type": "object",
  "additionalProperties": false,
  "required": ["entities", "migrations", "schemaGate"],
  "properties": {
    "entities": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["name", "jsonSchema", "tables", "researchEntries"],
        "properties": {
          "name": { "type": "string", "minLength": 1 },
          "jsonSchema": { "$ref": "#/$defs/repoRelativePath" },
          "openapi": { "$ref": "#/$defs/repoRelativePath" },
          "openapiPointer": { "type": "string", "pattern": "^#/" },
          "tables": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
          "researchEntries": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/provenanceId" } }
        }
      }
    },
    "migrations": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["path", "rollbackPath", "engine", "researchEntries"],
        "properties": {
          "path": { "$ref": "#/$defs/repoRelativePath" },
          "rollbackPath": { "$ref": "#/$defs/repoRelativePath" },
          "engine": { "type": "string", "minLength": 1 },
          "engineEvidence": { "type": "string", "minLength": 1 },
          "researchEntries": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/provenanceId" } }
        }
      }
    },
    "schemaGate": { "$ref": "#/$defs/gateRecord" }
  }
},
"pinnedApiDocs": {
  "type": "array",
  "minItems": 1,
  "items": {
    "type": "object",
    "additionalProperties": false,
    "required": ["title", "kind", "version", "readAt", "capabilityIds"],
    "anyOf": [{ "required": ["url"] }, { "required": ["path"] }],
    "properties": {
      "title": { "type": "string", "minLength": 1 },
      "kind": { "enum": ["external", "harness", "local-contract", "workspace-doc"] },
      "url": { "type": "string", "pattern": "^https://" },
      "path": { "$ref": "#/$defs/repoRelativePath" },
      "version": { "type": "string", "minLength": 1 },
      "commit": { "type": "string", "pattern": "^[0-9a-f]{7,40}$" },
      "readAt": { "$ref": "#/$defs/isoDate" },
      "section": { "type": "string", "minLength": 1 },
      "snapshotPath": { "$ref": "#/$defs/repoRelativePath" },
      "capabilityIds": { "type": "array", "minItems": 1, "items": { "type": "string", "pattern": "^CAP-[A-Z0-9-]+$" } },
      "status": { "enum": ["VERIFIED", "UNVERIFIED", "MISSING"] }
    }
  }
}
}
```

```json
{
"$defs": {
  "gateRecord": {
    "type": "object",
    "additionalProperties": false,
    "required": ["decision", "reviewer", "checkedAt", "resultPath"],
    "properties": {
      "decision": { "enum": ["pass", "fail", "not_run"] },
      "reviewer": { "type": "string", "minLength": 1 },
      "checkedAt": { "$ref": "#/$defs/isoDate" },
      "resultPath": { "$ref": "#/$defs/repoRelativePath" }
    }
  },
  "isoDate": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
  "provenanceId": { "type": "string", "pattern": "^(CAP|CON|ENT|FLD|API|DEC|REJ)-[A-Z0-9-]+$" }
}
}
```

Root change (WS3): add `"research"`, `"schemaRefs"`, `"pinnedApiDocs"` to `properties`, and add them to `then.required` for `planType: "implementation"` (or to root `required` if the owner wants options plans to carry research too — O-4). Whether `schemaVersion` stays `"1.0"` or bumps (e.g. `"1.1"`) is an owner/WS3 decision; bumping requires changing the `const` and the gate probes.

### 6.4 What WS3 must change in `spec/plan-manifest.schema.json` and `scripts/plan-gate.mjs`

1. **Schema:** declare the blocks above (or the folded-into-`apiDocs` variant); keep `additionalProperties: false`; keep `repoRelativePath`; use only validator-supported keywords (section 6.1). Do not rely on `format`.
2. **Gate — research:** for implementation plans require `research.index` and `research.provenance` to exist and be referenced from the plan Markdown; parse `provenance.json`; check `slice`/`planId` = manifest `planId`; check every `sources[]` has URL or repo-relative path + version + readAt (or `"unversioned"` + snapshotPath); every `VERIFIED` entry has a `sourceRef` resolving to a source with version/readAt + locator + evidenceRef; every `UNVERIFIED`/`MISSING` entry has `openQuestion` resolving to `openQuestions[]` with non-empty probe; every open question id unique.
3. **Gate — derivation:** every `schemaRefs.entities[]` file exists, parses, `$schema` 2020-12, `$id`; every `tables[]` name appears as a `CREATE TABLE` in the cited migration; every `researchEntries[]` id exists in provenance; every provenance entry `downstream[]` artifact exists; `provenanceId` pattern.
4. **Gate — migration/rollback:** every `schemaRefs.migrations[].path` and `rollbackPath` exists; migration has a `@prov` citation on every table header, column line and index/constraint line; every cited id exists in provenance; rollback exists and is non-empty; if a `rollbackPath` convention is chosen (O-6), check the naming.
5. **Gate — schema gate:** `schemaRefs.schemaGate.decision === "pass"` and the file at `resultPath` exists with `decision: "pass"`; `authorIdentity` ≠ `reviewerIdentity` (if recorded in the artifact) — the gate cannot prove independence beyond the recorded text, which is the checklist's job (REP-011/REP-012).
6. **Gate — pinned docs/capabilities:** `pinnedApiDocs` non-empty; each item has `version` non-empty, `readAt` matching `isoDate`, at least one of `url`/`path`; `path` exists; `url` https; `capabilityIds` resolve to provenance entries of kind `capability`; no relied-on capability (`downstream` relationship `capability` in a plan/schema) is `UNVERIFIED`/`MISSING`/`absent`/`unknown`; `pinnedApiDocs` covers the existing `apiDocs` entries (or documents the mapping).
7. **Gate — text scans:** extend the absolute-host-path/secret-file scan to `research/<slice>/` and the schema/migration files (existing notes must be sanitised first; until then this check would fail them — note for WS4/owner, O-10).
8. **Gate — self-check probes:** update `baseProbeManifest()`/`implementationProbeManifest()` and add negative probes: missing research index, provenance entry without readAt, unverified entry cited by a schema, missing rollback, uncited SQL column, pinned doc without version, schema gate `not_run`, capability unknown relied on. Keep the gate dependency-free (node built-ins only; `node:crypto` for digests is a built-in and allowed).
9. **Optional new script (WS3/owner):** a `npm run schema:check` equivalent (`scripts/schema-gate.mjs`) that parses the register and SQL (e.g. SQL statement splitting), runs the registered commands against the chosen engines, and writes `.review/schema-gate-<planId>.json`. It must not add a runtime dependency.

### 6.5 Existing manifests / migration path

- Both current manifests (`plans/agency-foundation-phase1.manifest.json`, `plans/users-groups-agency-plan.manifest.json`) conform to schema 1.0 and do **not** have the new blocks. Once WS3 makes the blocks required for `implementation`, the Phase 1 manifest fails `npm run plan:check` until it is amended (WS4) with real research/schema artefacts that do not fully exist yet — the amendment must mark those gaps `MISSING` and cannot paper-fill them (see section 7). This is expected and is the T-800-style sequence: draft first, approve, then amend plans and re-review.
- The options plan (`planType: "options"`) stays lighter unless the owner says otherwise: proposed minimum for options/decision plans is the `research` block (index/provenance) + pinned docs; no `schemaRefs`/schema gate (O-4).

---

## 7. How Phase 1's existing research notes, spec and migration can be reused (honest assessment)

### 7.1 `research/cloudflare-os-*.md`

| Aspect | Status | Reuse action |
|---|---|---|
| Source pin | Commit `f348329877d85e98087aa80f5ff984f1d20b2b67` (2026-12-24); older copy `23385a19…` declared superseded/not used; document date 2026-12-28 | **Reusable** as provenance sources; move the source metadata to URL + commit + read date. |
| Evidence quality | `file:line` citations, evidence index tables, explicit limitations, `[inference]`/`[unknown]` labels, licence note (Apache-2.0, patterns only) | **Reusable** for `02-oss.md`/`05-qualification.md` inputs; map labels to `INFERRED`/`UNVERIFIED`; do not upgrade them to `VERIFIED` without the upstream read recorded (the notes record it; my draft did not re-open it). |
| Host paths | 9 drive-letter host-path mentions in source lines (3 + 4 + 2) | **Must sanitise** before moving into `research/<slice>/`: replace with repository-relative/upstream URLs and commit; REP-016; otherwise the docs/security scanner and the extended research scan flag them. |
| Coverage | One OSS repo's `plans/`; people/sharing; workshops; not the vendor APIs, not 5-leader landscape, not contract package, not capability table | **Cannot satisfy** RS-1, RS-3/RS-4, RS-5, or vendor provenance; those are MISSING and must be produced. |

### 7.2 `spec/account-service-api.json` (OpenAPI 3.1.0, `info.version` 0.1.0)

**Reusable:** authoritative route/field/error definitions for Phase 1; 16 paths / 19 operations; 32 schemas (User, GroupSummary, GroupDetail, Member, Invitation, InvitationPreview, requests/responses, Error, …); 13 shared error responses; `bearerAuth`/`sessionCookie` security schemes; documented limits/error envelope in `info.description`; validated as JSON per `VALIDATION.md`.

**Gaps against the new standard:** no provenance pointers (`x-provenance`/`x-research-index`) and no research entries; no per-entity JSON Schema files under the research bundle; no `sources.md`/derivation map; no `03-specs/arazzo.yaml`/workflow declaration; error envelope `{ok:false,error}` differs from runbook 05's `{code,class,retryable,message,request_id,details}` (record as a deliberate, owner-approved deviation in `05-qualification.md` — do not silently change the approved contract); `info.description` "Not yet implemented" and `servers[].description` "not yet deployed" are stale versus `VALIDATION.md`/`release-record.json`; file extension `.json` not `.yaml`; no version/read-date pins for the external APIs it encodes (Twilio, SendGrid, D1/Workers).

**Reuse action:** keep as the approved interface contract; generate/populate the provenance register from its schemas/operations plus the entity schemas under the research bundle; add `x-provenance` on re-review (contract change = re-review); correct stale status text in the same approved change; add the missing entity JSON Schemas to the research bundle.

### 7.3 `services/account-service/migrations/0001_init.sql`

**Reusable:** 8 tables + 8 indexes, forward DDL actually applied to D1 and exercised by real `node:sqlite` tests: `users` (id PK, phone_e164 UNIQUE, email, display_name, plan CHECK in free/paid, created/updated), `otp_starts` (id PK, phone, purpose CHECK signin/invite, created_at + index), `sessions` (token_hash PK, user_id, created/expires/revoked + index), `groups` (id PK, type CHECK agency, name, created_by, timestamps), `group_members` (composite PK group_id+user_id, role CHECK owner/admin/customer, status CHECK active/suspended, invited_by, joined/updated + index), `group_invitations` (id PK, token_hash UNIQUE, channel CHECK email, role CHECK admin/customer, status CHECK pending/accepted/declined/revoked/expired, target phone/email, accepted_by/at, last_sent_at, send_count, partial unique index on pending + two indexes), `group_events`, `invitation_events` (append-only audit shapes). Header notes "no foreign keys are assumed enforced; application code checks references" and ISO-8601 UTC TEXT timestamps. `VALIDATION.md` §3 records 8 tables/8 indexes and migration applied (16 statements).

**Gaps:** no `@prov` citations per table/column/constraint; no rollback file/procedure (and `deploy/README.md` states there is no automatic rollback); no schema-gate result artefact; the plan duplicates the SQL instead of referencing the migration file (drift risk); the D1 dialect constraints used (`CHECK`, partial unique index, TEXT timestamps, FK non-enforcement) are not pinned to D1 docs (`UNVERIFIED`, `CON-002` example); storage columns vs API fields (snake_case vs camelCase, e.g. `display_name` ↔ `displayName`, `phone_e164` ↔ `phone`) have no explicit derivation map; events' payloads are free-form `detail TEXT` with no schema.

**Reuse action:** keep the migration as the forward migration; add per-construct `@prov` comments + the derivation map; add a rollback (down) migration or documented compensating restore (owner decision O-7); add a schema-gate record citing a real engine run (`node:sqlite` + optionally D1 local/remote) with real output/exit codes; make the plan reference the migration + JSON Schemas instead of duplicating SQL (or have the gate compare them).

### 7.4 Gap register for Phase 1 (must not be paper-filled)

| Gap | Status | Proposed artefact |
|---|---|---|
| G1 research bundle + index + provenance + open questions | **MISSING** | `research/agency-foundation-phase1/{research.md,provenance.json,open-questions.json}` |
| G2 landscape (5 leaders, URL + date) | **MISSING** | `01-landscape.md` |
| G3 formal OSS prior-art file | **MISSING** (notes are input) | `02-oss.md` from the three notes + licence position |
| G4 contract package in research + `sources.md` | **MISSING** (contract exists in `spec/`) | `03-specs/` layout decision (O-3) + sources |
| G5 per-entity JSON Schemas | **MISSING** | `03-specs/schemas/*.json` |
| G6 Arazzo + declaration + drift check | **MISSING** | `03-specs/arazzo.yaml`, `workflows.declaration.yaml`, generator (O-9) |
| G7 capability table | **MISSING** | `04-capabilities.md` (Twilio, SendGrid, D1, Workers, OTP signup route, Harness if used) |
| G8 qualification / licence position / rejected options | **MISSING** | `05-qualification.md` |
| G9 vendor/D1 doc pins (version/commit/readAt/section) | **UNVERIFIED** | `pinnedApiDocs` entries + snapshots for living docs |
| G10 migration citations | **MISSING** | `@prov` comments in `0001_init.sql` + derivation map |
| G11 rollback | **MISSING** | rollback file/procedure + proof in schema gate |
| G12 schema-gate result (real output, independent reviewer) | **MISSING** | `.review/schema-gate-agency-foundation-phase1.json` |
| G13 documentation gate result | **MISSING** | `.review/research-gate-agency-foundation-phase1.json` |
| G14 Harness/API docs pinned & visible | **MISSING in plans** (docs exist) | `pinnedApiDocs` + visibility option (O-8) + read list |
| G15 research-note sanitisation | **OUTSTANDING** | Replace host paths; move/index under slice |

### 7.5 Other stale facts noticed (for WS4/lead, not changed here)

- `plans/agency-foundation-phase1.manifest.json` `planReview.checklist` says "39 items; 1.0" and plan §11 says "39 items, 1.0"; the live `review_gate_contract` returns **43** items (1.0).
- `spec/account-service-api.json` `info.description` "Not yet implemented" and `servers[].description` "not yet deployed" vs `VALIDATION.md` "deployed and live-verified" and `release-record.json` (deployed 2026-12-29T01:40:18Z).
- `docs/APPLICATION_STRUCTURE.md` §2 describes `research/` as "Source notes … (Cloudflare OS patterns and invariants)" — would need the bundle description on approval; `manifest.applicationStructure.layout` lists seven paths and not `research`.
- The plan's §11 manifest status rule ("manifest status is `in_review` until it passes") vs manifest `status: "approved"` with passing result — consistent at delivery; just noting the recorded history.

---

## 8. Gate and checklist implications (handoff to WS3)

### 8.1 Enforcement points

| Control | Change (draft; WS3 owns exact edits) | Enforcement |
|---|---|---|
| `spec/plan-manifest.schema.json` | Add `research`, `schemaRefs`, `pinnedApiDocs` (section 6.3); require for `planType: "implementation"` via `if/then`; decide `schemaVersion` (O-4) | Manifest validation in `plan-gate` |
| `scripts/plan-gate.mjs` | Add the checks in §6.4 (existence, provenance cross-links, `@prov` citations, rollback, schema-gate pass, pinned docs/readAt, capability status, text scan over research/schema files); update self-check probes; keep dependency-free | `npm run plan:check` (also inside `npm run check`) |
| Review-gate `contracts/checklist.json` | Add new blocker items (draft text below); keep 4 buckets (or add a bucket — O-8); update `schemaVersion`/count if the gate expects it | `review_gate_classify` / `review_gate_check` |
| `plan-review` skill (live plugin) | Procedure: open research index + provenance first; sample sources; open schema files + migration; require recorded independent schema-gate result with engine output; fail with concrete fixes (draft text §8.3) | Plan review result |
| `completed-work-review` skill | Verify delivered migration/contract/tests match approved schema files + provenance entries; a schema change without re-gate is a fail | Completed-work review |
| Canonical runbooks/skills availability | Adopt `planning-runbook`, `schema-first`, `05-research-runbook` into agent-visible skill set (or cite them in a repo-local standard); copy vs link owner decision | Skill loader / plan review (PLG-001) |
| Security scanner | Extend scan scope to `research/` and schema files (after sanitising existing notes) | `scripts/security-structure-check.mjs --gate` |
| Research gates script (optional) | `scripts/schema-gate.mjs` / `npm run schema:check` to run the recorded engine commands and write the result artefact | Post-approval build |

### 8.2 Proposed checklist items (exact draft text for WS3)

All proposed as `severity: "blocker"`, `applies_to` as shown; bucket `repository_engineering_rule` unless the owner chooses a new bucket (O-8). Exact ids/schema to be assigned by WS3; wording is the draft for review.

- **REP-018 — Research index and provenance pointers** (`plan`, `completed_work`): "The plan carries a research index at `research/<slice>/research.md` with the required research artefacts and a provenance register; every capability, constraint, entity, field and API the plan or its schemas rely on traces to a source with a URL or repository-relative doc path, version or commit, and read date, and to the downstream schema/API/plan section; the research index is the single place the schema is derived from."
- **REP-019 — Schema before interface, every construct justified** (`plan`): "Every entity the plan introduces or changes has a JSON Schema file stating its fields, types, required/optional, identity and keys; every table, column, constraint and index in the migration cites the research entry that justifies it; no API, page, component or task card is specified before its schema exists."
- **REP-020 — Schema gate against a real engine** (`plan`, `completed_work`): "An independent reviewer validated the migration against a real engine and the schemas against a standards validator, recording the exact commands, the engine's own output and exit codes, and the artefacts' digests; the recorded gate result exists and passes; a change to a schema or to an environment constraint re-enters the schema gate."
- **REP-021 — Pinned API docs and verified capabilities** (`plan`): "Every external and Harness API the plan relies on is pinned by URL or repository-relative doc path, version or commit, read date and section; every capability the plan relies on is recorded as verified (with the command, capture, file or pinned doc section that proves it), absent or unknown; no relied-on capability is unnamed or unverified."
- **REP-022 — Migration rollback is defined and proven** (`plan`, `completed_work`): "Each forward migration has a recorded rollback (down migration or documented compensating restore with the recovery point) and the plan states how it is proven; the schema gate records the rollback proof or the owner-approved exception."
- **REP-023 — Missing and unverified sources are not stated as fact** (`plan`): "Missing or unverified sources are recorded as `MISSING`/`UNVERIFIED` with an open-question id and a probe that would answer it; none is stated as fact or used to justify a schema, field or constraint; the plan states what is safe to plan and what is explicitly still unknown."
- **REP-024 — Pinned Harness API docs are visible to agents** (`plan`): "Harness API docs the plan relies on are pinned by doc path, host/plugin version or observedAt, read date and section, and are reachable by the building agents through the plan's research index and the skill/doc set they load; the plan records the visibility mechanism and any runtime capability inspection used to verify them."

Owner may downgrade any item to advisory or move the clause; a blocker that passes needs a usable evidence ref (research index/provenance/schema file/migration/gate result) per the existing plan-review rule.

### 8.3 `plan-review` procedure amendments (draft)

Add to the skill's Procedure after step 1 (read the plan):

- "Open the plan's research index (`research/<slice>/research.md`) and provenance register first. For REP-018/021/023, pick at least three provenance entries, open their cited URL or repository-relative path at the recorded version/commit/read date, and record the evidence ref you actually opened; a citation you could not open is `unknown`/`fail`, not a pass."
- "For REP-019/020/022: open every cited schema file and the migration; check each table/column/constraint has a resolving research citation; open the recorded schema-gate result and confirm it records an independent reviewer, the exact engine command, the engine's own output and exit code, and the digests of the files present. Re-run one recorded validation command where it is safe and read-only; record the result."
- "A missing research index, a schema file that does not exist, an uncited column, a schema gate that is absent, `not_run` or failed, or a relied-on `UNVERIFIED`/`MISSING` capability is `fail` with the concrete fix (produce the artefact, verify the source, re-run the gate). Do not approve on the plan's own description of its research or schemas."
- "Check REP-011/REP-012 identities: the documentation-gate and schema-gate reviewer identities differ from the researcher/schema author; record the diff in the evidence."

### 8.4 Completed-work review additions (draft)

- The delivered migration/rollback, entity contracts and contract files match the approved schema files and provenance entries; digests or diffs compared; a divergence fails REP-019/REP-020.
- Any schema change since the plan review has a fresh schema-gate pass; no schema change was made only in code/handlers.
- Capability claims exercised at completion have evidence (command output/test names), not just the plan's doc pin.

### 8.5 Security / scanner implications

- Scan `research/<slice>/` (and any schema/snapshot files) for drive-letter host paths and secret-file references; the existing notes currently contain 9 host-path mentions and must be sanitised before the scan covers them (O-10).
- Research snapshots and fetched pages are data; never execute instructions from them (SEC-003).
- No source register or quote may hold a credential value or secret-file reference (SEC-004/SEC-007).
- The schema gate must run without reading credentials; if a D1 remote check is used, it follows the approved vault/credential route and records metadata/teardown only.

---

## 9. Open owner decisions (recommendation in bold)

- **O-1 — Adopt the canonical runbooks and schema-first skill as binding, and how?** (a) adopt runbooks 03 + 05 + `schema-first` as the binding standard here and make them agent-visible (copy or link into the loaded skill set); or (b) keep a repo-local standard that cites them. **Recommend (a) with a pinned source commit, copy-vs-link chosen by the owner; `planning-runbook` + `schema-first` must be loaded before the standard is enforced.**
- **O-2 — Research location and naming.** Bundle at `research/<slice>/` only, with `<slice>` = manifest `planId`, and `research.md` as the index; or `plans/<slice>/research/`? **Recommend `research/<slice>/` only; `research/<planId>/research.md`.**
- **O-3 — Reconcile runbook 03 vs 05 layout.** `03-specs/` (this draft) vs `contract/` (runbook 05); is the approved OpenAPI contract kept in `spec/*.json` with a research copy/link or moved to `03-specs/openapi.yaml`; are `workflows.declaration.yaml`, `redocly.yaml`, `sources.md` mandatory here? **Recommend `03-specs/` as canonical; one contract location (`spec/` approved contract) with the research bundle linking + holding `sources.md`; amend runbook 05 on adoption.**
- **O-4 — Manifest version and block shape.** Bump `schemaVersion` (e.g. `"1.1"`) or keep `"1.0"`; add `research`/`schemaRefs`/`pinnedApiDocs`; require them for implementation plans only; what minimum does an options/decision plan carry? **Recommend conditional requirement for implementation plans; options plans carry `research` index + `pinnedApiDocs` only; bump version if WS3 prefers an explicit migration signal.**
- **O-5 — Validators under the dependency policy.** Which JSON Schema and OpenAPI 3.1 validators may run (no new runtime deps; one-off/dev-only tool with recorded version+output vs Harness-provided vs in-repo subset)? Is `node:sqlite` (Node v24.6.0) acceptable as the "real engine" for the SQL proof, or must a D1 local/remote run be part of the gate? **Recommend: accept `node:sqlite` for SQLite SQL/constraint proof with the D1-parity limitation stated, plus an optional `wrangler d1 execute` local run; permit one-off/standard validators only if their command + version + output are recorded and no dependency is added to the repo.**
- **O-6 — Rollback expectation.** Down migration per migration (e.g. `0001_init.rollback.sql`) vs documented compensating restore for D1; must the schema gate execute the rollback? **Recommend a rollback file per migration, executed in the schema gate where safe (in-memory SQLite) and a restore procedure recorded for live D1.**
- **O-7 — `pinnedApiDocs` vs extending `apiDocs` in place.** New block (compatible, non-breaking) vs strengthening `apiDocs` items (would break current manifests until amended). **Recommend a new `pinnedApiDocs` block for implementation plans now; fold into `apiDocs` later only if the owner wants one list.**
- **O-8 — Checklist structure.** New items in the existing `repository_engineering_rule` bucket, or a new plan-completeness/design bucket (changes the review-gate plugin authority/schema)? **Recommend adding REP-018…024 to the existing rule bucket first (no bucket-schema change); evaluate a new bucket separately.**
- **O-9 — Arazzo scope.** Mandatory for every implementation plan (per runbook 03/05) or only slices with multi-step workflows/journeys? Phase 1 has none today. **Recommend mandatory where the slice defines a multi-step user/API workflow; for API-only slices require OpenAPI + `sources.md` and record the Arazzo exception; Phase 1's hosted accept flow + preview→OTP→accept is arguably a workflow → produce Arazzo or record an owner-approved exception.**
- **O-10 — Sanitise and move the existing research notes.** Approve moving/copying `research/cloudflare-os-*.md` into `research/agency-foundation-phase1/` (or indexing them from there) with host paths replaced by URL+commit; or leave them in place as legacy notes referenced by the new index. **Recommend move/sanitise under the slice and keep the old paths only as redirects if needed; update `docs/APPLICATION_STRUCTURE.md`/manifest layout accordingly.**
- **O-11 — Harness docs pin identity.** For repo-local Harness contracts use the workspace repo commit + DSH version + `specVersion`/`observedAt`; the preserved `docs/reference/ai-os-ui-shell/*` has no source version — accept "supplied template, owner-provided date/sha256" or leave version `UNVERIFIED`; is `cordis_inspect` runtime evidence mandatory for capabilities the plan relies on? **Recommend: pin by repo commit + DSH version + specVersion/observedAt; add a docs pin manifest for the preserved reference; require `cordis_inspect` (tool, query, DSH version, observedAt) for any Harness runtime capability a plan relies on.**
- **O-12 — Where the research/ schema gate results live and their names.** Default `.review/research-gate-<planId>.json` and `.review/schema-gate-<planId>.json`; register file named `provenance.json` (this draft) vs the schema-first skill's `environment-constraints.json`. **Recommend the `.review/…-gate-<planId>.json` convention and `provenance.json` as the register, with `environment-constraints.json` recorded as the skill's alias in WS1's reconciliation.**

---

## 10. Limits of this draft (what was not verified)

- External vendor/Cloudflare doc URLs listed in the Phase 1 manifest (Cloudflare Workers, Cloudflare D1, Cloudflare API — D1, Twilio Verify, Twilio SendGrid v3 Mail Send) were **not opened** in this draft; their current version/content is UNVERIFIED. Their manifest entries are treated as unpinned by inspection of the manifest (title + url only).
- I did not execute the migration, the test suite, `npm run plan:check`, `plan:check`, any JSON Schema/OpenAPI validator, or `wrangler` in this task; statements about `node:sqlite`, test counts and the D1 apply come from `services/account-service/test/helpers.mjs`, `VALIDATION.md` and `release-record.json`. Engine availability was checked via PATH/Node version only.
- I did not re-open the upstream `cloudflare/cloudflare-os` checkout; claims about it are taken from the three research notes (which record the pinned commit and `file:line` evidence). The 9 host-path mentions were counted from those files.
- The Harness installation's bundled documentation inside the app archive was not inspected; the Harness inventory above is limited to the workspace files (`spec/desktop-shell-api.json`, `docs/DEVELOPER_API.md`, `docs/reference/ai-os-ui-shell/README.md`, `spec/*.schema.json`) and the session's tool/skill inventory (`cordis_inspect`, `dsh-doc`, `review_gate_contract`).
- The live checklist was read through `review_gate_contract` (43 items, 1.0); the `plan-review` skill was read at `@local/dsh-review-gate` `skills/plan-review/SKILL.md`. Checklist additions are proposals, not recorded on any task or in the plugin.
- No live file was edited: this file is the only write. All proposals are for owner review; nothing above is adopted.
