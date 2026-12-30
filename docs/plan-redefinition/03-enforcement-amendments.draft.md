# 03 — Enforcement amendments: manifest schema, plan gate, review gate and process availability (WS3 draft)

**Status:** DRAFT for owner review — **no live file is changed by this draft.** Nothing in `spec/`, `scripts/`, `test/`, `plans/`, `.dsh/skills/`, the review-gate plugin or the DSH profile has been edited.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles)
**Board:** P-27 / goal G-182 / task T-801 / shared task `task-10`
**Author:** enforcement-agent (WS3)
**Companions:** `00-quick-plan.md`; `01-plan-definition-and-template.draft.md` + `plan-template.draft.md` (WS1); `02-research-and-schema-provenance.draft.md` (WS2 — **not on disk when this draft was written**; see §1.3); `04-amendment-*.draft.md` (WS4); `05-owner-review-summary.md` (lead).

---

## 0. What this draft decides (quick map)

| # | Question | Decision drafted here | Where |
|---|---|---|---|
| 1 | `schemaVersion` | **`"2.0"`** — a single accepted const; both existing manifests are amended (WS4) and old `"1.0"` manifests fail closed. | §2.1 |
| 2 | Required manifest blocks for implementation plans | Existing `applicationStructure`, `secretsAndCredentials`, `deploymentAccess` **plus** `research`, `schemas`, `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix` and `relatedBoard`; `apiDocs` becomes **pinned** (external docs + internal contracts). | §2.2–§2.5 |
| 3 | Exact field names | Fixed here (owners: WS3). Mapping from WS1/WS4 working names in §1.4. | §1.4, §2.3 |
| 4 | Schema keyword subset | Keep the **existing dependency-free subset**; add **no** new JSON Schema keywords; cross-field/uniqueness/file checks live in imperative gate code. | §2.6 |
| 5 | `scripts/plan-gate.mjs` checks | Per-block existence, provenance resolution, diagram format, file-structure actions, pinned API docs, behaviour/command agreement, citation-appendix table parsing, manifest↔plan references, extended schema/gate self-check probes. | §4 |
| 6 | Review-gate checklist | **12 new blocker items, `REP-018`–`REP-029`**, all in the existing **`repository_engineering_rule`** bucket — **no new bucket**, no roster/schema-enum change. | §5.1–§5.2 |
| 7 | Review-gate skills | `plan-review` and `completed-work-review` SKILL.md amended with a mandatory "plan standard" procedure; a prose-only plan cannot pass. | §5.5–§5.6 |
| 8 | Canonical skills visibility | Adopt `planning-runbook` + `schema-first` into the repo skill loader root `.dsh/skills/` (pinned copy), reference them from `plan-review`, and let the manifest `skills[]` check resolve them (owner decision D13). | §6 |
| 9 | What is enforced where | Gap/enforcement matrix: manifest gate vs plan review vs completed-work review vs process. | §6 |
| 10 | Open owner decisions | D1–D16 with recommendations and impact. | §7 |

---

## 1. Evidence base, assumptions and reconciliation

### 1.1 Live files read (facts, not assumptions)

| Artefact | Observed state (2026-12-29 UTC) |
|---|---|
| `spec/plan-manifest.schema.json` | Draft 2020-12; `schemaVersion` const `"1.0"`; 13 top-level required fields; top-level `if planType = "implementation"` / `then` requires only `applicationStructure`, `secretsAndCredentials`, `deploymentAccess`; `apiDocs` items require `title` + (`url` and/or `path`), no pin; `$defs`: `repoRelativePath`, `credentialRef`, `validation`; no research/schema/design/behaviour/journey/skill/task-gate/citation blocks. |
| `scripts/plan-gate.mjs` | 736 lines, dependency-free. Validates every manifest against the schema with its own subset validator; supported keywords: `$ref`, `type`, `required`, `properties`, `additionalProperties`, `const`, `enum`, `pattern`, `minLength`, `minItems`, `items`, `anyOf`, `if`, `then`, `else`, `exclusiveMinimum`, `minimum`, `maximum`; unsupported keywords fail closed. Has `checkSchemaContract()` with probes that fail on schema/gate drift; path rules mirror `repoRelativePath`; secret-file/absolute-path text scan; requires headings "Plan review", "Validation", "Plan manifest" and (implementation) "Application path structure", "Secrets, vault and credential handling", "Deployment access", plus references to `structureDoc` and `parameterSource`; approved implementation plans need a passing `planReview.resultPath`; prints a PASS line per plan. |
| `test/plan-gate-hardening.test.mjs` | 497 lines, `node:test`, disposable fixture repositories under `os.tmpdir()`, copies the real gate + real schema; positive/negative cases for the three blocks, path rules, forbidden text, schema drift. Fixtures currently build `schemaVersion: "1.0"` manifests with no new blocks; they must be updated when this draft is adopted. |
| `plans/agency-foundation-phase1.manifest.json` | `schemaVersion "1.0"`, `planType "implementation"`, `status "approved"`; has the three T-800 blocks; `planReview.checklist` says "39 items" (stale — live checklist has 43); **no** research/schemas/design/behaviour/journey/skills/taskGates/citationAppendix blocks; `apiDocs` entries unpinned (several bare URLs, no local capture for external docs). |
| `plans/users-groups-agency-plan.manifest.json` | `planType "options"`, `status "approved"`, `schemaVersion "1.0"`; `apiDocs` is the loose legacy shape; no T-800 blocks. |
| `plans/README.md` | Defines "a plan is one Markdown plan plus one matching manifest JSON"; required content is prose-section oriented; lists the thin manifest fields and three gates. |
| `docs/APPLICATION_STRUCTURE.md` | Approved structure contract; `approvedRoots: ["."]`; parameter source `settings/cloudflare.json`; `.dsh/skills/` currently lists only `cloudflare-deploy-access` and `critical-security-audit`; §9 "Enforcement" describes the current plan gate. |
| `package.json` | `check` = syntax checks + `scripts/verify.mjs` + `plan-gate.mjs` + `security-structure-check.mjs --gate`; `plan:check` = `node scripts/plan-gate.mjs`. The plan-gate hardening test is run explicitly (`node --test test/plan-gate-hardening.test.mjs`). |
| `scripts/security-structure-check.mjs` | Scans `plans/`, `docs/`, `spec/`, `scripts/`, `services/`, `settings/`, `.dsh/skills/` + `README.md`; workspace-blocking IDs `ABS-HOST-PATH`, `SECRET-FILE-REF`, `CREDENTIAL-FILE-READ`, `IN-REPO-SECRET-FILE`; `docs/audits` and the audit skill are exempt. **This draft lives under `docs/` and is subject to that scan** — see §10. |
| `.review/gate-result-agency-foundation-phase1.json` | Recorded plan review: `review_type: plan`, 32 checks, 24 pass + 8 `needs_policy_legal_verification`, 0 blocking. Its ids omit **`REP-016`, `REP-017`, `SEC-007`, `SEC-008`**. Under the live 43-item checklist with `--strict`, those four applicable blockers are absent → `check_missing`, so the recorded review could not pass strict evaluation today and a fresh review is required regardless (T-800 added these items after the review was recorded). |
| `.review/gate-result-agency-foundation-phase1-completed.json` | Recorded completed-work review: 32 checks, 28 pass + 4 signoff; also omits `REP-016`, `REP-017`, `SEC-007`, `SEC-008`. |
| Review-gate plugin (profile-linked `@local/dsh-review-gate@1.2.0`, outside this repo, linked into the DSH desktop profile) | `contracts/checklist.json`: `schema_version "1.0"`, 4 buckets, **43 items** (PLG-001..010, REP-001..017, SEC-001..008, POL-001..008); plan-applicable 36 (23 blockers), completed-work-applicable 36 (30 blockers). `contracts/gate-result.schema.json`: `schema_version const "1.0"`, `review_type` plan/completed_work, check `id` pattern `^[A-Z][A-Z0-9-]{2,31}$`, `source` enum of the 4 buckets + `confirmed_codex_security_review` alias. `lib/gate.mjs`: `evaluate` recomputes the decision; strict mode fails an absent applicable blocker (`check_missing`); blocker pass needs usable evidence; downgrade/relabel blocked; policy items need `human:<name>`. `lib/team.mjs`: dispatch/merge assign by **bucket → one roster agent**. `agents/roster.json`: 4 agents, one per bucket (`repository-reviewer` owns `repository_engineering_rule`); `mergeReports` refuses a return for an unassigned id or an unowned bucket. `index.js`: 10 tools; `review_gate_classify` requires **every** checklist item classified; `review_gate_record`/`review_gate_decision` use the shipped checklist as authority; `registerSkills` registers `plan-review`, `completed-work-review`, `chatgpt-plugin-marketplace`, `local-review-team` from the plugin's `skills/*/SKILL.md`. `review_gate_scaffold` is **not** installed in this repo (`.review/` holds results/returns only; no `.review/gate.mjs`, `.review/checklist.json`, `.review/gate-result.schema.json`). |
| Workspace skills | Repo `.dsh/skills/` contains only `cloudflare-deploy-access` and `critical-security-audit`; both appear in this session's skill catalog, so the repo `.dsh/skills` root is a live native loader root. `planning-runbook` and `schema-first` are **absent** from this session's catalog; `schema-first-api` in the catalog is the HETIBANK API contract skill, not the canonical `schema-first` procedure. |
| `pm_skills` discovery (Harness project-office plugin) | Roots, first-wins: `<workspace>/.project-office/skills`, `<workspace>/.harness/skills`, `<workspace>/.dsh/skills`, `<dataDir>/skills`, then skills the harness registered via `skills.register`. This repo has no `.project-office/skills` or `.harness/skills`. The index is advisory — it does not load a skill into the model. |
| Canonical process sources (outside this repo) | `planning-runbook` skill + `docs/governance/runbooks/03-planning-runbook.md` (v1.0.0) exist in the V2 governance repo; the canonical `schema-first` skill exists in the Harness project-office skill set. Neither is in this repo's loader root. |

### 1.2 Counts used in this draft

- Existing checklist: 43 items. Plan-applicable: 36 (23 blockers). Completed-work-applicable: 36 (30 blockers).
- Proposed: 43 + 12 = **55 items**. Plan-applicable: 36 + 12 = **48 (35 blockers)**. Completed-work-applicable: 36 + 9 = **45 (39 blockers)**.
- Recorded Phase 1 results have 32 checks each — they must be regenerated, never hand-edited.

### 1.3 Assumptions (flagged for reconciliation)

1. **WS2's draft was not on disk when this draft was first written** (re-checked immediately before writing; `docs/plan-redefinition/` held `00`, `01`, `plan-template`, `04-amendment-*`; `02-research-and-schema-provenance.draft.md` landed afterwards). The research/provenance shapes in §2–§4 are WS3's concrete pre-02 default: `research/<slice>/research.md` index + 7-artifact bundle + **`research/<slice>/provenance.json` register** with `R-nn` ids, plus `research/<slice>/pinned/` local doc captures. WS2's draft proposes richer, differently named shapes ({index, provenance, openQuestions}, `schemaRefs`, `pinnedApiDocs`, `CON-`/`DEC-`/`CAP-`/`ENT-`/`FLD-` ids, `@prov`/`$comment`/`x-provenance` pointers); **§1.5 is the concrete delta and recommended merge.** The enforcement model is the same either way. **Owner/lead: reconcile (D16) before adoption.**
2. **WS1's `plan-template.draft.md` is the matching half of this enforcement.** The gate heading regexes in §4.3 are written against the template's headings and table formats (5-column citation appendix with `Id | Claim | Command run | Real output or exit code | Status`; `D-n` Mermaid blocks; `B-xx`, `J-xx`, `W1`, `REQ-xxx` ids). If WS1 renames a heading, update the regex in the same change.
3. **WS1/WS4 working field names are renaming inputs, not final names** (WS1 §4.3 and §8 say WS3 owns final names and `schemaVersion`; WS4 §13 says provisional). Mapping in §1.4.
4. **Options/instruction plans keep a lighter profile**: `schemaVersion` is still `"2.0"`, `apiDocs` may remain the loose legacy shape, and the new blocks are **optional** (not required) for `planType` `options` / `instruction`; a plan that includes them is schema-checked. Recommendation D5; owner may instead require a full standard for options plans.
5. **Diagrams**: hybrid, matching the template — an in-plan anchored fenced `mermaid` block (`anchor`, template default) **or** a repo-relative source file (`path`, `.mmd`/`.mermaid`/`.md`). The gate validates whichever is declared. D7 lets the owner choose file-only.
6. **No new bucket; no `roles[]` manifest block** (`skills[]` carries role + resolution; identities live in the plan §15 and review records, enforced by REP-011/REP-012/REP-015). D2 and D6.
7. **Checklist version 1.1; plugin version 1.3.0.** Counts in §1.2 are arithmetic from the live checklist and must be verified by the review-gate test suite after the edit.

### 1.4 Reconciliation: working names → final names

| WS1 working name (§4.3) | WS4 provisional name (§13 of the agency draft) | **Final name in this draft** |
|---|---|---|
| `research {index, artifacts[], unknowns[]}` | `research {index, status, sources, upstream, gap}` | `research {indexPath, provenancePath, artifacts[{kind,path,note?}], unknowns[{id,question,status,recordedIn}]}` |
| `schemaRefs[]` | `schemaRefs {apiContract, migration, rollback, entityJsonSchemas, justification, engineValidation}` | `schemas.entities[]` `{entity, schemaPath, migrationPath, rollback?/rollbackPath?, keys[], justification[R-nn], engineValidation{engine,command,status,evidence[]}}` |
| `specs[]` | folded into `pinnedApiDocs` | `apiDocs[]` entries with `kind: "contract"` (`{title, kind, path, version?, operations?, note?}`) |
| `design {diagrams[]}` + `applicationStructure.moduleMap` / `.requirementTrace` | `design {logicSection, diagrams, invariants, failureModes}` | `design {workflows[], diagrams[], fileStructure[], moduleMap[], parameterSource, credentialRefs}` |
| `apiDocs[]` pin fields `versionPin, retrievedAt, capabilities[], usedBy[]`, local `path` | `pinnedApiDocs[]` | `apiDocs[]` entries with `kind: "external"` (`{title, kind, url, versionPin, commit?, retrievedAt, path, capabilities[], usedBy[]?, note?}`) + `kind: "contract"` (above). A legacy `{title,url?,path?,note?}` entry is allowed only for non-implementation plans. |
| `behaviourSpecs[] {id, requirementIds[], inputs, outputs, errors, boundaries, testRef, command}` | `behaviourSpecs {suite, command, tests, ...}` | `behaviourSpecs[] {id, requirementIds[], unit, inputs, outputs, errors, boundaries, testRef, command}` |
| `journeyMap[] {stepId, actor, step, surface, apiOrJob, testRef}` | `journey {section, unserved[]}` | `journeyMap[] {stepId, actor, step, surface, servedBy[{kind,ref,evidence}], testRef?}` |
| `roles[]`, `skills[] {name, source, versionPin?, skillPath?, resolved, verifiedAt}` | `skills[] {skill, path, resolved, availability}` | `skills[] {role, name, source:"repo"\|"plugin", path?, plugin?, versionPin, verifiedAt, usedFor?}` (no `roles[]`) |
| `taskGates[] {cardId, boardTaskId, gateId, reads, pass, fail, evidence, acceptanceTestRef}` | `taskGates {cards, gates, holdGateStatus}` | `taskGates[] {cardId, boardTaskId, goalId?, gateId, reads, pass, fail, evidence, behaviourSpecIds[]}`; `relatedBoard{goalId, taskIds}` required for implementation plans |
| `citationAppendix {anchor, rows, verified, unverified}` | `citationAppendix {section, commandsExecuted, verified, unverified}` | `citationAppendix {heading, total, verified, unverified, planned}` — parsed by the gate from the plan's 5-column table and reconciled with these counts |
| `planReview` extension: `checklist`, `revision`, `reviewerIdentity` | `checklistAtReview`, `amendedPlanRequiresFreshReview` | existing `planReview {gate, reviewerRole, resultPath, checklist}` + optional `checklistVersion`, `revision` (1–3), `reviewerIdentity` |
| `PLAN-COMP-01`–`PLAN-COMP-12` (working review labels) | — | `REP-019`–`REP-029` (+ `REP-018` umbrella); mapping in §5.3 |
| `schemaVersion` bump candidate (`1.1` or `2.0`) | "remains 1.0 until WS3 bumps" | **`"2.0"`** (D1) |

**Not carried into the manifest** (kept in the plan/review records): WS4's `securityHold` (a plan/board fact, not a plan-standard block — optional extra keys would fail the closed manifest, so it belongs in the plan §Owner decisions or the board; owner may add it to the schema later); `roles[]`; `drift` notes; `pinnedApiDocs` as a separate field.

### 1.5 Reconciliation with WS2 (`02-research-and-schema-provenance.draft.md`, which landed after this draft was first written)

`02` was **not on disk** while §1.3–§2.6 were written and appeared afterwards. §2–§4 below remain the complete enforcement model and draft schema/gate/checklist text, but WS2 proposes a **richer research/schema shape** that differs in names and in what the gate can check. **Recommendation: adopt WS2's substantive shapes (option A) and fold them into §2–§4 before implementation; the enforcement model (manifest gate → plan review → completed-work review → process), the `REP-018`–`REP-029` ids, the 12-block coverage, `schemaVersion "2.0"`, no new bucket and the skill amendments do not change either way.** Owner/lead decision D16.

| Area | WS3 default in this draft | WS2 draft (section) | Delta / action if option A |
|---|---|---|---|
| `research` block | `research {indexPath, provenancePath, artifacts[7 fixed kinds], unknowns[]}` | `research {index, provenance, openQuestions?, gates{documentationGate}}`; bundle of 11 artefacts, several **conditional** (openapi for HTTP APIs, arazzo where multi-step workflows, sources/snapshots SHOULD) | rename `indexPath`→`index`, `provenancePath`→`provenance`; add `gates.documentationGate` and `openQuestions`; replace the fixed 7-kind list with WS2's required minimum (research.md, provenance.json, open-questions.json, 01-landscape.md, 02-oss.md, 04-capabilities.md, 05-qualification.md; 03-specs/openapi + schemas + arazzo conditional on the slice). Changes: schema `research`, `$defs`, gate `validateResearch`, REP-019, template §5. |
| provenance ids | `R-nn` (`^R-[0-9]{2,4}$`) | `CON-001`, `DEC-001`, `CAP-001`, `ENT-…`, `FLD-…`, `API-…`, `REJ-…`; `sources[]` register + `entries[]` with `kind`, `status`, `sourceRef`, `locator`, `evidenceRef`, `downstream[{artifact,locator,relationship}]`, `openQuestion` | replace `researchId` with WS2's `provenanceId`; `validateResearch` implements WS2 §6.4 items 2–3 (VERIFIED needs resolving `sourceRef` with version/readAt/locator/evidenceRef; UNVERIFIED/MISSING needs `openQuestion` resolving to a probe; every `downstream[].artifact` exists); replace this draft's `usedBy` bidirectional rule with WS2's `schemaRefs.entities[].researchEntries` + `downstream[]`, plus pointer greps: SQL `-- @prov <id>` on every table/column/index line, JSON Schema `"$comment": "PROV: <ids>"`, OpenAPI `x-provenance` / `x-research-index`, plan `[PROV: <ids>]`. |
| schema block | `schemas.entities[] {entity, schemaPath, migrationPath, rollback/rollbackPath, keys[], justification[R-nn], engineValidation{engine,command,status,evidence[]}}` | `schemaRefs {entities[{name, jsonSchema, openapi?, openapiPointer?, tables[], researchEntries[]}], migrations[{path, rollbackPath, engine, engineEvidence, researchEntries[]}], schemaGate{decision, reviewer, checkedAt, resultPath}}` | rename `schemas`→`schemaRefs`; adopt WS2's shape (one migration can serve many entities → `migrations[]` separate); `justification[]`→`researchEntries[]`; `engineValidation`→`schemaGate` result file + `engineEvidence`; gate adds: every `tables[]` name appears as `CREATE TABLE` in the cited migration; `@prov` on every table/column/index line; every `researchEntries[]` id exists; `schemaGate.decision === "pass"` with an existing `resultPath` whose recorded `decision` is pass (recorded reviewer ≠ author is checked by review, REP-011/012); rollback file exists and is non-empty. REP-020 wording absorbs schema-gate + rollback proof. |
| pinned API docs | `apiDocs[]` strict, each entry `kind:"external"` or `kind:"contract"` (external: `url, versionPin, commit?, retrievedAt, path` under `research/<slice>/pinned/`, `capabilities[]`; contract: `path, version?, operations?`) | separate `pinnedApiDocs[] {title, kind: external\|harness\|local, url?/path, version, commit?, readAt, section, capabilityIds[], status}`; existing `apiDocs` kept minimal; O-7 recommends a separate block now | **owner choice**: separate `pinnedApiDocs` (WS2 O-7) vs folded into `apiDocs` (this draft). If separate: `apiDocs` stays legacy/loose; add `pinnedApiDocs[]` required for implementation; gate checks `version` non-empty, `readAt` date, at least one of `url`/`path` (path exists, url https), `section`, `capabilityIds[]` resolve to provenance entries, no relied-on capability is `UNVERIFIED`/`MISSING`; REP-024 wording. |
| checklist items | `REP-018`–`REP-029` (12 items, §4.2) | proposes 7 items (also numbered REP-018–REP-024, different content) | **do not add 7 more items**; fold WS2 clauses into the 12: open-question/probe and "`MISSING`/`UNVERIFIED` not stated as fact" → REP-019 + REP-024; schema-gate result + rollback proof → REP-020; `researchEntries`/`@prov`/`$comment`/`x-provenance` citation form → REP-020; Harness-doc visibility → REP-024 + REP-027; documentation-gate reviewer independence → REP-027 (+ REP-011/REP-012). Keep `REP-018`–`REP-029` ids/counts; merge WS2 §8.2 wording in the same pass. |
| text scans | plans + manifests only (`scanTextForbidden`) | scan `research/<slice>/` + schema/migration files too; existing notes carry 9 drive-letter host-path mentions to sanitise first | extend `scanTextForbidden` target set to `research/<slice>/**` and schema/migration files after WS4/owner sanitises the notes (WS2 §8.5); until then the existing scan stays. |
| options plans | new blocks optional; legacy `apiDocs` allowed | options minimum: `research` index/provenance + pinned docs; no `schemaRefs`/schema gate (WS2 O-4) | if owner wants WS2's minimum, make `research` (+ `pinnedApiDocs` if separate) required for options too; else keep optional (D5). |
| O-1 canonical skills | adopt into `.dsh/skills/` + reference + gate resolution | agrees: adopt runbooks 03 + 05 + schema-first, pinned source, agent-visible | same recommendation; WS2 adds runbook 05 to the adoption set. |

**What stays unchanged whichever option the owner picks:** the manifest gate → plan review → completed-work review → process split (§6); coverage of the 12 blocks; `schemaVersion "2.0"` (WS2 O-4 accepts an explicit bump; only the `const` and gates change); no new bucket; the plan-review and completed-work-review skill procedures (§4.5–§4.6); the citation-appendix parser; the requirement-coverage, task-gates, skills, journey and design checks; the negative-test matrix (fixture values change if WS2's research/schema shapes are adopted). **WS2's own draft says the exact ids/schema are WS3's to assign; this draft's §4.2 mapping is the proposed merge.**

---

## 2. `spec/plan-manifest.schema.json` — draft amendment

### 2.1 `schemaVersion` decision

**Drafted recommendation: bump `schemaVersion` to `"2.0"` (single accepted `const`).**

- The change is breaking for implementation plans by design: new required blocks, a stricter `apiDocs`, tighter heading checks. Keeping `"1.0"` would make the version claim the old contract while the gate enforces a new one, so a reader could not tell which standard a manifest satisfies.
- Migration: the owner-approved adoption rewrites both existing manifests (WS4 drafts) to `"2.0"` in the same change that installs the schema + gate. If a plan is not yet amended, `npm run plan:check` fails with a specific message — that is the intended fail-closed migration signal, not a regression. `policy-review-*.md` notes stay exempt (existing gate rule).
- Alternatives: (a) keep `"1.0"` and add conditional fields → version no longer identifies the contract; (b) `enum ["1.0","2.0"]` with `"1.0"` allowed only for `status: "superseded"` → gentler for archives, but adds a legacy branch the gate must keep testing. If the owner wants historical `superseded` manifests untouched, use (b); this draft does not, because there are only two live plans and both are amended.
- `schemaVersion` is checked twice: schema `const "2.0"` and an explicit gate message.

### 2.2 Required blocks

For `planType: "implementation"` (`then.required`), in addition to the 13 top-level fields and `then`-required `relatedBoard`:

| Block | Required? | Artefact (WS1) | Purpose |
|---|---|---|---|
| `applicationStructure` | existing, required | A4 + T-800 | approved roots, layout, structure doc, parameter source, path resolution |
| `secretsAndCredentials` | existing, required | T-800 | vault/credential-ref contract |
| `deploymentAccess` | existing, required | T-800 | route, scopes, TTL, approval, revocation, tooling, vaultReady |
| `research` | **new, required** | A1 | index, provenance register, 7-artifact bundle, open unknowns |
| `schemas` | **new, required** | A2 | entity JSON Schema files, migration/rollback, research justification, engine validation |
| `design` | **new, required** | A3 + A4 | workflows, Mermaid diagrams, file structure, module map, parameter source, credential refs |
| `behaviourSpecs` | **new, required** | A7 | inputs/outputs/errors/boundaries, acceptance test file, exact command |
| `journeyMap` | **new, required** | A8 | step → serving surface/operation/job with evidence |
| `skills` | **new, required** | A9 | skills per role, repo path or verified plugin/catalog reference |
| `taskGates` | **new, required** | A10 | card → gate id, reads/pass/fail/evidence, behaviour-spec coverage |
| `citationAppendix` | **new, required** | A11 | counts reconciled against the plan's executed-claims table |
| `relatedBoard` | **existing, now required for implementation** | A10 | `goalId` + non-empty `taskIds`; `taskGates[].boardTaskId` must agree |
| `apiDocs` | existing top-level field, **strict pinned shape for implementation** | A5 + A6 | external docs pinned by URL + version/commit + read date + local path + capabilities; internal contracts (`kind: "contract"`) with existing path |
| `openSourceRepos`, `validationMethod`, `completionValidation`, `planReview` | existing | — | unchanged shape (plus optional `planReview` fields) |

Notes:
- `design.parameterSource` mirrors `applicationStructure.parameterSource`; `design.credentialRefs` mirrors `secretsAndCredentials.credentialRefs`. The gate enforces equality (§4.4) so a plan cannot declare two different parameter sources / credential sets. Owner may instead drop the mirrors and let the gate read the existing blocks (D6).
- `interfaces`/`specs` is **not** a separate block: machine-readable contracts are `apiDocs[]` entries with `kind: "contract"`; an implementation plan must include **at least one** contract entry (A6 MUST). Entity JSON Schemas live in `schemas.entities[]`.
- `roles[]` is **not** in the manifest (D6): identities are recorded in the plan §15 and in the review records; REP-011/REP-012/REP-015 enforce them.

### 2.3 Exact field list (closed shapes)

`additionalProperties: false` on every object. Id/path patterns are in `$defs` (§2.4).

| Path | Type | Required | Notes |
|---|---|---|---|
| `research.indexPath` | repo-relative path | yes | gate requires `research/<planId>/research.md`; exists; referenced by plan |
| `research.provenancePath` | repo-relative path | yes | gate requires `research/<planId>/provenance.json`; exists; valid register |
| `research.artifacts[]` | `{kind, path, note?}` | yes, ≥7 | kinds: `landscape`, `oss`, `openapi`, `schemas`, `arazzo`, `capabilities`, `qualification` — all 7 exactly once; each path under `research/<planId>/`; exists; referenced by plan + index |
| `research.unknowns[]` | `{id, question, status, recordedIn}` | yes (may be `[]`) | `id` `U-nn`; `status` `open`\|`resolved`; `recordedIn` exists; each `id` appears in plan |
| `schemas.entities[]` | object | yes, ≥1 | |
| `.entity` | string | yes | `^[a-z][a-z0-9_]{1,63}$`; unique |
| `.schemaPath` | repo-relative path | yes | ends `.schema.json`, under `spec/`, exists, parses as JSON, looks like a schema |
| `.migrationPath` | repo-relative path | yes | exists **or** declared `create`/`modify` in `design.fileStructure` |
| `.rollback` / `.rollbackPath` | string / repo-relative path | one of the two | rollback text non-empty, or file exists / declared |
| `.keys[]` | string[] | yes, ≥1 | identity/keys |
| `.justification[]` | `R-nn`[] | yes, ≥1 | every id resolves in provenance; bidirectional with provenance `usedBy` (`schema:<entity>`) |
| `.engineValidation{engine, command, status, evidence[]}` | object | yes | `command` must be one of `validationMethod.commands` ∪ `completionValidation.commands`; `status` `passed`\|`failed`\|`pending`; `evidence[]` existing repo-relative paths; for `status: "approved"` every entity must be `passed` |
| `design.workflows[]` | `{id, name, entrypoint, steps[], invariants[], failureModes[], diagramIds[]}` | yes, ≥1 | `id` `W1`–`W99`; `steps`/`invariants`/`failureModes` non-empty; `diagramIds` resolve; each workflow referenced by ≥1 diagram; ids unique |
| `design.diagrams[]` | `{id, kind, type, caption, workflowIds[], anchor?, path?}` | yes, ≥4 | `id` `D-n`; `kind` `context`\|`dataflow`\|`sequence`\|`state`\|`flowchart`\|`er`; `type` const `mermaid`; one of `anchor`/`path` required; kinds must cover `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart`; see §4.5 |
| `design.fileStructure[]` | `{path, action, responsibility, requirements[]}` | yes, ≥1 | `action` `create`\|`modify`\|`delete`; `requirements` items `REQ-nnn` or `TOOLING`/`EVIDENCE`; path inside an approved root; create ⇒ absent on disk, modify/delete ⇒ exists; unique |
| `design.moduleMap[]` | `{module, responsibility, requirements[], dependsOn?[]}` | yes, ≥1 | `module`/`dependsOn` resolve to an existing file or a `fileStructure` create/modify entry; requirements as above |
| `design.parameterSource` | repo-relative path | yes | equals `applicationStructure.parameterSource` |
| `design.credentialRefs[]` | credential refs | yes, ≥1 | set-equal to `secretsAndCredentials.credentialRefs` |
| `apiDocs[]` (implementation) | external \| contract | yes, ≥1 | at least one `kind: "contract"` |
| `.` external | `{title, kind:"external", url, versionPin, commit?, retrievedAt, path, capabilities[], usedBy[]?, note?}` | listed | `url` https; `versionPin` non-empty; `retrievedAt` `YYYY-MM-DD`; `path` under `research/<planId>/pinned/` and exists; `capabilities` ≥1; referenced by plan |
| `.` contract | `{title, kind:"contract", path, version?, operations?, note?}` | listed | path exists; `.json` parses; extension matches kind; referenced by plan |
| `behaviourSpecs[]` | `{id, requirementIds[], unit, inputs, outputs, errors, boundaries, testRef, command}` | yes, ≥1 | `id` `B-nn`; `requirementIds` `REQ-nnn` appearing in plan; every `REQ-` token in the plan covered by ≥1 spec; `testRef` exists or declared create/modify; `command` ∈ allowed commands; referenced by plan; every spec covered by ≥1 task gate |
| `journeyMap[]` | `{stepId, actor, step, surface, servedBy[], testRef?}` | yes, ≥1 | `stepId` `J-nn` unique; `servedBy[]` ≥1 `{kind: page\|component\|api\|job, ref, evidence}`; `evidence` exists or declared; `testRef` resolves if present; referenced by plan |
| `skills[]` | `{role, name, source, path?, plugin?, versionPin, verifiedAt, usedFor?}` | yes, ≥6 | required roles: `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`; `source:"repo"` ⇒ `path` ends `SKILL.md`, exists, frontmatter `name:` matches; `source:"plugin"` ⇒ `plugin` non-empty; `versionPin` non-empty; `verifiedAt` date; plan references each `name` and each repo `path` |
| `taskGates[]` | `{cardId, boardTaskId, goalId?, gateId, reads, pass, fail, evidence, behaviourSpecIds[]}` | yes, ≥1 | `cardId` `[A-Za-z][A-Za-z0-9-]{2,63}`, unique; `boardTaskId` `T-n`, unique, set-equal to `relatedBoard.taskIds`; `goalId` = `relatedBoard.goalId` if present; `gateId` `GATE-…`, unique; `behaviourSpecIds` resolve; every behaviour spec covered; referenced by plan (card id + gate id) |
| `citationAppendix{heading, total, verified, unverified, planned}` | object | yes | integers; `total ≥ 1`, `verified ≥ 1`; reconciles with the parsed plan table (§4.6) |
| `relatedBoard{goalId, taskIds[]}` | object | yes for implementation | `goalId` non-empty; `taskIds` `T-n`, ≥1 |
| `planReview` | existing + optional `checklistVersion`, `revision` (1–3), `reviewerIdentity` | gate/resultPath required as today | no new required field |

### 2.4 Draft JSON shape (illustrative skeleton)

`<...>` placeholders below are **not** valid values; the real values come from WS4's amended manifests (with real evidence only, or marked `MISSING`/`UNVERIFIED` in the plan, never invented). Paths are repo-relative.

```json
{
  "schemaVersion": "2.0",
  "planId": "example-slice",
  "title": "Example slice",
  "planFile": "plans/example-slice.plan.md",
  "planType": "implementation",
  "status": "in_review",
  "owner": "owner",
  "createdAt": "2026-12-29T00:00:00.000Z",
  "openSourceRepos": [{ "name": "org/repo", "url": "https://example.com/repo", "commit": "abcdef0", "license": "MIT", "usage": "reference only" }],
  "apiDocs": [
    {
      "title": "Example external API",
      "kind": "external",
      "url": "https://example.com/docs/api",
      "versionPin": "v2 (read 2026-12-29)",
      "commit": "abcdef0",
      "retrievedAt": "2026-12-29",
      "path": "research/example-slice/pinned/example-api.md",
      "capabilities": ["capability A is supported"],
      "usedBy": ["REQ-001"]
    },
    {
      "title": "Example slice OpenAPI contract",
      "kind": "contract",
      "path": "spec/example-slice-api.json",
      "version": "0.1.0",
      "operations": 3
    }
  ],
  "validationMethod": { "commands": ["npm run plan:check", "npm run check"], "checks": ["schema validates against the real engine"], "evidence": ["research/example-slice/research.md"] },
  "completionValidation": { "commands": ["npm test"], "checks": ["the behaviour specs pass"], "evidence": [".review/gate-result-completed.json"] },
  "planReview": { "gate": "plan-review", "reviewerRole": "independent reviewers", "resultPath": ".review/gate-result-example-slice.json", "checklist": "review-gate checklist 1.1 (55 items)", "checklistVersion": "1.1", "revision": 1 },
  "relatedBoard": { "goalId": "G-1", "taskIds": ["T-1001", "T-1002"] },
  "research": {
    "indexPath": "research/example-slice/research.md",
    "provenancePath": "research/example-slice/provenance.json",
    "artifacts": [
      { "kind": "landscape", "path": "research/example-slice/01-landscape.md" },
      { "kind": "oss", "path": "research/example-slice/02-oss.md" },
      { "kind": "openapi", "path": "research/example-slice/03-specs/openapi.yaml" },
      { "kind": "schemas", "path": "research/example-slice/03-specs/schemas/" },
      { "kind": "arazzo", "path": "research/example-slice/03-specs/arazzo.yaml" },
      { "kind": "capabilities", "path": "research/example-slice/04-capabilities.md" },
      { "kind": "qualification", "path": "research/example-slice/05-qualification.md" }
    ],
    "unknowns": [{ "id": "U-01", "question": "Does the provider support X?", "status": "open", "recordedIn": "research/example-slice/05-qualification.md" }]
  },
  "schemas": {
    "entities": [
      {
        "entity": "things",
        "schemaPath": "spec/schemas/example-slice/thing.schema.json",
        "migrationPath": "services/example-service/migrations/0001_init.sql",
        "rollbackPath": "services/example-service/migrations/0001_rollback.sql",
        "keys": ["id"],
        "justification": ["R-01"],
        "engineValidation": { "engine": "SQLite via the service test harness", "command": "npm run example:test", "status": "passed", "evidence": ["services/example-service/VALIDATION.md"] }
      }
    ]
  },
  "design": {
    "workflows": [
      { "id": "W1", "name": "Create a thing", "entrypoint": "POST /api/things", "steps": ["validate", "insert", "respond"], "invariants": ["INV-01 one thing per key"], "failureModes": ["duplicate key -> 409"], "diagramIds": ["D-2", "D-3"] }
    ],
    "diagrams": [
      { "id": "D-1", "kind": "context", "type": "mermaid", "caption": "Actors, modules and stores", "workflowIds": ["W1"], "anchor": "8.1 Component / context" },
      { "id": "D-2", "kind": "dataflow", "type": "mermaid", "caption": "Create-thing data flow", "workflowIds": ["W1"], "path": "docs/example-slice/diagrams/d2-dataflow.mmd" },
      { "id": "D-3", "kind": "sequence", "type": "mermaid", "caption": "Create-thing sequence", "workflowIds": ["W1"], "anchor": "8.3 Key sequence" },
      { "id": "D-4", "kind": "state", "type": "mermaid", "caption": "Thing lifecycle", "workflowIds": ["W1"], "anchor": "8.4 State transitions" }
    ],
    "fileStructure": [
      { "path": "services/example-service/src/index.js", "action": "modify", "responsibility": "Add the POST route", "requirements": ["REQ-001"] },
      { "path": "services/example-service/test/thing.test.mjs", "action": "create", "responsibility": "Acceptance tests", "requirements": ["REQ-001"] }
    ],
    "moduleMap": [
      { "module": "services/example-service/src/index.js", "responsibility": "HTTP handler", "requirements": ["REQ-001"], "dependsOn": [] }
    ],
    "parameterSource": "settings/cloudflare.json",
    "credentialRefs": ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]
  },
  "behaviourSpecs": [
    { "id": "B-01", "requirementIds": ["REQ-001"], "unit": "things.create", "inputs": "valid body", "outputs": "201 JSON", "errors": "400 malformed; 409 duplicate", "boundaries": "duplicate key under concurrent insert", "testRef": "services/example-service/test/thing.test.mjs", "command": "npm test" }
  ],
  "journeyMap": [
    { "stepId": "J-01", "actor": "Member", "step": "Create a thing", "surface": "Things API", "servedBy": [{ "kind": "api", "ref": "POST /api/things", "evidence": "services/example-service/src/index.js" }], "testRef": "services/example-service/test/thing.test.mjs" }
  ],
  "skills": [
    { "role": "planner", "name": "planning-runbook", "source": "repo", "path": ".dsh/skills/planning-runbook/SKILL.md", "versionPin": "canonical runbook 1.0.0 (adopted 2026-12-29)", "verifiedAt": "2026-12-29" },
    { "role": "plan-reviewer", "name": "plan-review", "source": "plugin", "plugin": "dsh-review-gate", "versionPin": "1.3.0", "verifiedAt": "2026-12-29" }
  ],
  "taskGates": [
    { "cardId": "T-example-slice-01", "boardTaskId": "T-1001", "goalId": "G-1", "gateId": "GATE-001", "reads": "services/example-service/test/thing.test.mjs", "pass": "command exits 0 and B-01 assertions hold", "fail": "non-zero exit, missing test, or wrong status code", "evidence": "test output + exit code", "behaviourSpecIds": ["B-01"] }
  ],
  "citationAppendix": { "heading": "Citation verification appendix", "total": 2, "verified": 1, "unverified": 1, "planned": 0 },
  "applicationStructure": { "structureDoc": "docs/APPLICATION_STRUCTURE.md", "approvedRoots": ["."], "layout": [{ "path": "plans", "purpose": "Plans and manifests" }], "parameterSource": "settings/cloudflare.json", "pathResolution": "repository-relative or resolved from the approved config" },
  "secretsAndCredentials": { "source": "DSH Host credential service / owner-only Vault by reference", "credentialRefs": ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"], "fileReadsAllowed": false, "ownerEntryOnly": true, "sweepRule": "sweep stray secrets/parameters into the vault and retire them; never replicate" },
  "deploymentAccess": { "route": "Cloudflare API with owner-approved credential reference", "scopes": ["Workers Scripts Read/Write"], "credentialRef": "CLOUDFLARE_API_TOKEN", "ttlMinutes": 45, "approval": "owner", "revocation": "revoke short-lived tokens in finally; record token id only", "tooling": "services/example-service/deploy/", "vaultReady": false }
}
```

For the **provenance register** at `research/<slice>/provenance.json` (gate-validated; WS2 may publish a JSON Schema for it):

```json
{
  "schemaVersion": "1.0",
  "entries": [
    {
      "id": "R-01",
      "claim": "The provider's D1 database supports the column type and statement used by the migration.",
      "sourceKind": "external",
      "sourceUrl": "https://example.com/docs/d1",
      "version": "2026-12 docs page version",
      "commit": "abcdef0",
      "readAt": "2026-12-29",
      "localDoc": "research/example-slice/pinned/example-provider.md",
      "usedBy": ["schema:things", "requirement:REQ-001", "operation:POST /api/things"]
    }
  ]
}
```

Gate rules for the register: non-empty `entries[]`; unique `id` matching `^R-[0-9]{2,4}$`; non-empty `claim`; `sourceKind` `external`|`repo`; `external` ⇒ https `sourceUrl`, at least one of `version`/`commit`, `readAt` date, existing `localDoc` under `research/<slice>/pinned/`; `repo` ⇒ existing `sourcePath`, `readAt` date; `usedBy[]` non-empty with items `requirement:REQ-nnn` (must appear in plan), `schema:<entity>` (entity must exist in `schemas.entities` **and** that entity's `justification` must include this entry id — this is the source→schema pointer in both directions), or `operation:<METHOD> <path>` (the path must appear in the plan); every `schemas.entities[].justification` id must resolve. External sources are not fetched by the gate (no network, no new dependency): the reviewer checks pins and the sample re-run covers claims.

### 2.5 Exact JSON Schema draft (`spec/plan-manifest.schema.json`, not applied)

This is written for the **existing dependency-free keyword subset** so the gate's `assertSupportedSchema` keeps passing; it uses no `oneOf`, `allOf`, `not`, `maxLength`, `uniqueItems`, `minProperties`, `format` validation or external `$ref`. Uniqueness and cross-field rules are imperative gate checks (§4).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "plan-manifest.schema.json",
  "title": "AI OS Desktop plan manifest",
  "description": "Plan manifest contract, standard 2.0. Implementation plans must declare the T-800 blocks (applicationStructure, secretsAndCredentials, deploymentAccess), the plan-standard blocks (research, schemas, design, behaviourSpecs, journeyMap, skills, taskGates, citationAppendix, relatedBoard) and pinned apiDocs; see the if/then rule. scripts/plan-gate.mjs validates every manifest against this file with a dependency-free subset validator and adds cross-field, existence and table checks; the schema is authoritative for shape.",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schemaVersion", "planId", "title", "planFile", "planType", "status", "owner",
    "createdAt", "openSourceRepos", "apiDocs", "validationMethod", "completionValidation", "planReview"
  ],
  "if": {
    "properties": { "planType": { "const": "implementation" } },
    "required": ["planType"]
  },
  "then": {
    "required": [
      "applicationStructure", "secretsAndCredentials", "deploymentAccess",
      "research", "schemas", "design", "behaviourSpecs", "journeyMap", "skills",
      "taskGates", "citationAppendix", "relatedBoard"
    ],
    "properties": {
      "apiDocs": {
        "type": "array",
        "minItems": 1,
        "items": { "$ref": "#/$defs/pinnedApiDocEntry" }
      },
      "relatedBoard": {
        "required": ["goalId", "taskIds"],
        "properties": {
          "goalId": { "type": "string", "minLength": 1 },
          "taskIds": {
            "type": "array",
            "minItems": 1,
            "items": { "type": "string", "pattern": "^T-[0-9]+$" }
          }
        }
      }
    }
  },
  "properties": {
    "schemaVersion": { "const": "2.0" },
    "planId": { "type": "string", "pattern": "^[a-z0-9][a-z0-9-]{2,63}$" },
    "title": { "type": "string", "minLength": 1 },
    "planFile": { "$ref": "#/$defs/repoRelativePath" },
    "planType": { "enum": ["options", "implementation", "instruction"] },
    "status": { "enum": ["draft", "in_review", "approved", "superseded"] },
    "owner": { "type": "string", "minLength": 1 },
    "createdAt": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\\.[0-9]+)?Z$" },
    "openSourceRepos": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["name", "url", "commit", "license", "usage"],
        "properties": {
          "name": { "type": "string", "minLength": 1 },
          "url": { "type": "string", "pattern": "^https://" },
          "localPath": { "$ref": "#/$defs/repoRelativePath" },
          "commit": { "type": "string", "minLength": 7 },
          "license": { "type": "string", "minLength": 1 },
          "usage": { "type": "string", "minLength": 1 }
        }
      }
    },
    "apiDocs": {
      "type": "array",
      "minItems": 1,
      "items": { "$ref": "#/$defs/apiDocEntry" }
    },
    "validationMethod": { "$ref": "#/$defs/validation" },
    "completionValidation": { "$ref": "#/$defs/validation" },
    "planReview": {
      "type": "object",
      "additionalProperties": false,
      "required": ["gate", "resultPath"],
      "properties": {
        "gate": { "type": "string", "minLength": 1 },
        "reviewerRole": { "type": "string" },
        "resultPath": { "$ref": "#/$defs/repoRelativePath" },
        "checklist": { "type": "string" },
        "checklistVersion": { "type": "string", "minLength": 1 },
        "revision": { "type": "integer", "minimum": 1, "maximum": 3 },
        "reviewerIdentity": { "type": "string", "minLength": 1 }
      }
    },
    "relatedBoard": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "goalId": { "type": "string" },
        "taskIds": { "type": "array", "items": { "type": "string" } }
      }
    },
    "research": {
      "type": "object",
      "additionalProperties": false,
      "required": ["indexPath", "provenancePath", "artifacts", "unknowns"],
      "properties": {
        "indexPath": { "$ref": "#/$defs/repoRelativePath" },
        "provenancePath": { "$ref": "#/$defs/repoRelativePath" },
        "artifacts": {
          "type": "array",
          "minItems": 7,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["kind", "path"],
            "properties": {
              "kind": { "enum": ["landscape", "oss", "openapi", "schemas", "arazzo", "capabilities", "qualification"] },
              "path": { "$ref": "#/$defs/repoRelativePath" },
              "note": { "type": "string" }
            }
          }
        },
        "unknowns": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["id", "question", "status", "recordedIn"],
            "properties": {
              "id": { "$ref": "#/$defs/unknownId" },
              "question": { "type": "string", "minLength": 1 },
              "status": { "enum": ["open", "resolved"] },
              "recordedIn": { "$ref": "#/$defs/repoRelativePath" }
            }
          }
        }
      }
    },
    "schemas": {
      "type": "object",
      "additionalProperties": false,
      "required": ["entities"],
      "properties": {
        "entities": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["entity", "schemaPath", "migrationPath", "keys", "justification", "engineValidation"],
            "properties": {
              "entity": { "type": "string", "pattern": "^[a-z][a-z0-9_]{1,63}$" },
              "schemaPath": { "$ref": "#/$defs/repoRelativePath" },
              "migrationPath": { "$ref": "#/$defs/repoRelativePath" },
              "rollback": { "type": "string", "minLength": 1 },
              "rollbackPath": { "$ref": "#/$defs/repoRelativePath" },
              "keys": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
              "justification": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/researchId" } },
              "engineValidation": {
                "type": "object",
                "additionalProperties": false,
                "required": ["engine", "command", "status", "evidence"],
                "properties": {
                  "engine": { "type": "string", "minLength": 1 },
                  "command": { "type": "string", "minLength": 1 },
                  "status": { "enum": ["passed", "failed", "pending"] },
                  "evidence": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/repoRelativePath" } }
                }
              }
            },
            "anyOf": [{ "required": ["rollback"] }, { "required": ["rollbackPath"] }]
          }
        }
      }
    },
    "design": {
      "type": "object",
      "additionalProperties": false,
      "required": ["workflows", "diagrams", "fileStructure", "moduleMap", "parameterSource", "credentialRefs"],
      "properties": {
        "workflows": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["id", "name", "entrypoint", "steps", "invariants", "failureModes", "diagramIds"],
            "properties": {
              "id": { "$ref": "#/$defs/workflowId" },
              "name": { "type": "string", "minLength": 1 },
              "entrypoint": { "type": "string", "minLength": 1 },
              "steps": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
              "invariants": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
              "failureModes": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
              "diagramIds": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/diagramId" } }
            }
          }
        },
        "diagrams": {
          "type": "array",
          "minItems": 4,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["id", "kind", "type", "caption", "workflowIds"],
            "properties": {
              "id": { "$ref": "#/$defs/diagramId" },
              "kind": { "enum": ["context", "dataflow", "sequence", "state", "flowchart", "er"] },
              "type": { "const": "mermaid" },
              "caption": { "type": "string", "minLength": 1 },
              "workflowIds": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/workflowId" } },
              "anchor": { "type": "string", "minLength": 1 },
              "path": { "$ref": "#/$defs/repoRelativePath" }
            },
            "anyOf": [{ "required": ["anchor"] }, { "required": ["path"] }]
          }
        },
        "fileStructure": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["path", "action", "responsibility", "requirements"],
            "properties": {
              "path": { "$ref": "#/$defs/repoRelativePath" },
              "action": { "enum": ["create", "modify", "delete"] },
              "responsibility": { "type": "string", "minLength": 1 },
              "requirements": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/requirementRef" } }
            }
          }
        },
        "moduleMap": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["module", "responsibility", "requirements"],
            "properties": {
              "module": { "$ref": "#/$defs/repoRelativePath" },
              "responsibility": { "type": "string", "minLength": 1 },
              "requirements": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/requirementRef" } },
              "dependsOn": { "type": "array", "items": { "$ref": "#/$defs/repoRelativePath" } }
            }
          }
        },
        "parameterSource": { "$ref": "#/$defs/repoRelativePath" },
        "credentialRefs": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/credentialRef" } }
      }
    },
    "behaviourSpecs": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "requirementIds", "unit", "inputs", "outputs", "errors", "boundaries", "testRef", "command"],
        "properties": {
          "id": { "$ref": "#/$defs/behaviourId" },
          "requirementIds": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/requirementId" } },
          "unit": { "type": "string", "minLength": 1 },
          "inputs": { "type": "string", "minLength": 1 },
          "outputs": { "type": "string", "minLength": 1 },
          "errors": { "type": "string", "minLength": 1 },
          "boundaries": { "type": "string", "minLength": 1 },
          "testRef": { "$ref": "#/$defs/repoRelativePath" },
          "command": { "type": "string", "minLength": 1 }
        }
      }
    },
    "journeyMap": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["stepId", "actor", "step", "surface", "servedBy"],
        "properties": {
          "stepId": { "$ref": "#/$defs/stepId" },
          "actor": { "type": "string", "minLength": 1 },
          "step": { "type": "string", "minLength": 1 },
          "surface": { "type": "string", "minLength": 1 },
          "servedBy": {
            "type": "array",
            "minItems": 1,
            "items": {
              "type": "object",
              "additionalProperties": false,
              "required": ["kind", "ref", "evidence"],
              "properties": {
                "kind": { "enum": ["page", "component", "api", "job"] },
                "ref": { "type": "string", "minLength": 1 },
                "evidence": { "$ref": "#/$defs/repoRelativePath" }
              }
            }
          },
          "testRef": { "$ref": "#/$defs/repoRelativePath" }
        }
      }
    },
    "skills": {
      "type": "array",
      "minItems": 6,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["role", "name", "source", "versionPin", "verifiedAt"],
        "properties": {
          "role": { "enum": ["planner", "builder", "plan-reviewer", "completed-work-reviewer", "gate-lead", "release-operator", "researcher", "schema-reviewer"] },
          "name": { "type": "string", "minLength": 1 },
          "source": { "enum": ["repo", "plugin"] },
          "path": { "$ref": "#/$defs/repoRelativePath" },
          "plugin": { "type": "string", "minLength": 1 },
          "versionPin": { "type": "string", "minLength": 1 },
          "verifiedAt": { "$ref": "#/$defs/dateStamp" },
          "usedFor": { "type": "string", "minLength": 1 }
        },
        "if": {
          "properties": { "source": { "const": "repo" } },
          "required": ["source"]
        },
        "then": { "required": ["path"] },
        "else": { "required": ["plugin"] }
      }
    },
    "taskGates": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["cardId", "boardTaskId", "gateId", "reads", "pass", "fail", "evidence", "behaviourSpecIds"],
        "properties": {
          "cardId": { "$ref": "#/$defs/cardId" },
          "boardTaskId": { "type": "string", "pattern": "^T-[0-9]+$" },
          "goalId": { "type": "string", "pattern": "^G-[0-9]+$" },
          "gateId": { "$ref": "#/$defs/gateId" },
          "reads": { "type": "string", "minLength": 1 },
          "pass": { "type": "string", "minLength": 1 },
          "fail": { "type": "string", "minLength": 1 },
          "evidence": { "type": "string", "minLength": 1 },
          "behaviourSpecIds": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/behaviourId" } }
        }
      }
    },
    "citationAppendix": {
      "type": "object",
      "additionalProperties": false,
      "required": ["heading", "total", "verified", "unverified", "planned"],
      "properties": {
        "heading": { "type": "string", "minLength": 1 },
        "total": { "type": "integer", "minimum": 1 },
        "verified": { "type": "integer", "minimum": 1 },
        "unverified": { "type": "integer", "minimum": 0 },
        "planned": { "type": "integer", "minimum": 0 }
      }
    },
    "applicationStructure": {
      "type": "object",
      "additionalProperties": false,
      "required": ["structureDoc", "approvedRoots", "layout", "parameterSource", "pathResolution"],
      "properties": {
        "structureDoc": { "$ref": "#/$defs/repoRelativePath" },
        "approvedRoots": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/repoRelativePath" } },
        "layout": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["path", "purpose"],
            "properties": {
              "path": { "$ref": "#/$defs/repoRelativePath" },
              "purpose": { "type": "string", "minLength": 1 }
            }
          }
        },
        "parameterSource": { "$ref": "#/$defs/repoRelativePath" },
        "pathResolution": { "type": "string", "minLength": 1 }
      }
    },
    "secretsAndCredentials": {
      "type": "object",
      "additionalProperties": false,
      "required": ["source", "credentialRefs", "fileReadsAllowed", "ownerEntryOnly", "sweepRule"],
      "properties": {
        "source": { "type": "string", "minLength": 1 },
        "credentialRefs": { "type": "array", "minItems": 1, "items": { "$ref": "#/$defs/credentialRef" } },
        "fileReadsAllowed": { "const": false },
        "ownerEntryOnly": { "const": true },
        "sweepRule": { "type": "string", "minLength": 1 }
      }
    },
    "deploymentAccess": {
      "type": "object",
      "additionalProperties": false,
      "required": ["route", "scopes", "credentialRef", "ttlMinutes", "approval", "revocation", "tooling", "vaultReady"],
      "properties": {
        "route": { "type": "string", "minLength": 1 },
        "scopes": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
        "credentialRef": { "$ref": "#/$defs/credentialRef" },
        "ttlMinutes": { "type": "number", "exclusiveMinimum": 0 },
        "approval": { "type": "string", "minLength": 1 },
        "revocation": { "type": "string", "minLength": 1 },
        "tooling": { "$ref": "#/$defs/repoRelativePath" },
        "vaultReady": { "type": "boolean" }
      }
    }
  },
  "$defs": {
    "repoRelativePath": {
      "type": "string",
      "minLength": 1,
      "description": "Repository-relative path only: no drive letter, no leading slash or backslash, no parent-directory segments.",
      "pattern": "^(?![A-Za-z]:)(?![/\\\\])(?!\\.\\.(?:[/\\\\]|$))(?!.*[/\\\\]\\.\\.(?:[/\\\\]|$)).+$"
    },
    "credentialRef": {
      "type": "string",
      "description": "Credential reference name (POSIX environment-variable style); never a secret value or a file path.",
      "pattern": "^[A-Z][A-Z0-9_]{1,63}$"
    },
    "validation": {
      "type": "object",
      "additionalProperties": false,
      "required": ["commands", "checks", "evidence"],
      "properties": {
        "commands": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
        "checks": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
        "evidence": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } }
      }
    },
    "dateStamp": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
    "researchId": { "type": "string", "pattern": "^R-[0-9]{2,4}$" },
    "unknownId": { "type": "string", "pattern": "^U-[0-9]{2,3}$" },
    "requirementId": { "type": "string", "pattern": "^REQ-[0-9]{2,4}$" },
    "requirementRef": { "type": "string", "pattern": "^(?:REQ-[0-9]{2,4}|TOOLING|EVIDENCE)$" },
    "diagramId": { "type": "string", "pattern": "^D-[0-9]{1,3}$" },
    "workflowId": { "type": "string", "pattern": "^W[0-9]{1,2}$" },
    "behaviourId": { "type": "string", "pattern": "^B-[0-9]{2,3}$" },
    "stepId": { "type": "string", "pattern": "^J-[0-9]{2,3}$" },
    "gateId": { "type": "string", "pattern": "^GATE-[A-Z0-9][A-Z0-9-]{0,39}$" },
    "cardId": { "type": "string", "pattern": "^[A-Za-z][A-Za-z0-9-]{2,63}$" },
    "legacyDoc": {
      "type": "object",
      "additionalProperties": false,
      "required": ["title"],
      "properties": {
        "title": { "type": "string", "minLength": 1 },
        "url": { "type": "string", "pattern": "^https://" },
        "path": { "$ref": "#/$defs/repoRelativePath" },
        "note": { "type": "string" }
      },
      "anyOf": [{ "required": ["url"] }, { "required": ["path"] }]
    },
    "externalDoc": {
      "type": "object",
      "additionalProperties": false,
      "required": ["title", "kind", "url", "versionPin", "retrievedAt", "path", "capabilities"],
      "properties": {
        "title": { "type": "string", "minLength": 1 },
        "kind": { "const": "external" },
        "url": { "type": "string", "pattern": "^https://" },
        "versionPin": { "type": "string", "minLength": 1 },
        "commit": { "type": "string", "pattern": "^[0-9a-fA-F]{7,40}$" },
        "retrievedAt": { "$ref": "#/$defs/dateStamp" },
        "path": { "$ref": "#/$defs/repoRelativePath" },
        "capabilities": { "type": "array", "minItems": 1, "items": { "type": "string", "minLength": 1 } },
        "usedBy": { "type": "array", "items": { "type": "string", "minLength": 1 } },
        "note": { "type": "string" }
      }
    },
    "contractDoc": {
      "type": "object",
      "additionalProperties": false,
      "required": ["title", "kind", "path"],
      "properties": {
        "title": { "type": "string", "minLength": 1 },
        "kind": { "const": "contract" },
        "path": { "$ref": "#/$defs/repoRelativePath" },
        "version": { "type": "string", "minLength": 1 },
        "operations": { "type": "integer", "minimum": 0 },
        "note": { "type": "string" }
      }
    },
    "apiDocEntry": {
      "anyOf": [
        { "$ref": "#/$defs/externalDoc" },
        { "$ref": "#/$defs/contractDoc" },
        { "$ref": "#/$defs/legacyDoc" }
      ]
    },
    "pinnedApiDocEntry": {
      "anyOf": [
        { "$ref": "#/$defs/externalDoc" },
        { "$ref": "#/$defs/contractDoc" }
      ]
    }
  }
}
```

Notes on the draft schema:
- `$defs.dateStamp` validates dates with a pattern (the gate ignores `format`); `createdAt` gets an explicit UTC pattern rather than relying on the unvalidated `format`.
- `citationAppendix.verified` has `minimum: 1`, so a plan with zero executed-verified claims is rejected by the schema itself.
- `then.properties.apiDocs` uses `pinnedApiDocEntry` (external|contract only). The top-level `apiDocs` uses `apiDocEntry` (adds legacy), so options/instruction manifests keep working while implementation manifests cannot contain a legacy entry. Both validate the same value for an implementation manifest; pinned entries satisfy both.
- `skills` uses `if/then/else` inside each item to require `path` for `repo` and `plugin` for `plugin`; an unexpected `source` fails the enum.

### 2.6 Dependency-free subset decision

Keep the validator's keyword set **unchanged**. Everything expressible in the subset is in the schema (types, enums, patterns, minItems, required, closed objects, one-of-two via `anyOf`, if/then/else, minimum/maximum). Everything that is stateful or has no keyword in the subset is an imperative gate check:

| Rule | Why not in the schema | Enforced in |
|---|---|---|
| 7 artifact kinds each exactly once | no `uniqueItems`/`contains`/count-by-const | `validateResearch` |
| ids unique per list | no `uniqueItems` | per-block gate checks |
| paths exist / create is absent / modify exists | filesystem | gate path helpers |
| justification resolves in provenance; bidirectional `usedBy` | cross-file | `validateResearch` + `validateSchemas` |
| commands ∈ validation/completion commands | cross-field | `validateSchemas`, `validateBehaviourSpecs` |
| parameterSource/credentialRefs equality | cross-field | `validateDesign` |
| diagram file content / anchor Mermaid block | reads files + plan text | `validateDesign` |
| appendix counts reconcile with the plan table | reads plan text | `validateCitationAppendix` |
| plan references its manifest artefacts; every `REQ-` covered | reads plan text | §4.4 |

If the owner prefers more in the schema, that is a validator extension (new keywords) — not recommended: the gate's fail-closed schema/gate drift guard exists to keep the executable rule set and the schema in step (D3).

---

## 3. `scripts/plan-gate.mjs` — draft amendments (checks to enforce the blocks)

The gate stays read-only, dependency-free (`node:fs`, `node:path`, `node:url` only), and a single file. No new npm script is needed; `npm run plan:check` / `npm run check` already run it.

### 3.1 Constants and helpers to add

```js
const IMPLEMENTATION_BLOCKS = [
  'applicationStructure', 'secretsAndCredentials', 'deploymentAccess',
  'research', 'schemas', 'design', 'behaviourSpecs', 'journeyMap',
  'skills', 'taskGates', 'citationAppendix', 'relatedBoard'
]
const RESEARCH_ARTIFACT_KINDS = ['landscape', 'oss', 'openapi', 'schemas', 'arazzo', 'capabilities', 'qualification']
const REQUIRED_DIAGRAM_KINDS = ['context', 'dataflow', 'sequence']
const REQUIRED_SKILL_ROLES = ['planner', 'builder', 'plan-reviewer', 'completed-work-reviewer', 'gate-lead', 'release-operator']
const DIAGRAM_FILE_EXT = new Set(['.mmd', '.mermaid', '.md'])
const MERMAID_KEYWORD = /\b(?:flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|journey|gantt|pie|mindmap|timeline)\b/
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const REQ_TOKEN_RE = /REQ-[0-9]{2,4}/g

// Allowed commands = the plan's declared validation + completion commands.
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

// Resolve a repo-relative path and require it to stay inside the repository root.
const resolveRepoPath = (value) => {
  if (!isRepoRelative(value)) return null
  const absolute = path.resolve(ROOT, value)
  return insideRepo(absolute) ? absolute : null
}

// A path that may exist already OR be declared as create/modify in design.fileStructure.
function declaredOrExisting(manifest, value) {
  const absolute = resolveRepoPath(value)
  if (absolute === null) return { ok: false, reason: 'not a repository-relative path inside the repository' }
  if (fs.existsSync(absolute)) return { ok: true, exists: true, absolute }
  const structure = isObject(manifest.design) && Array.isArray(manifest.design.fileStructure) ? manifest.design.fileStructure : []
  const declared = structure.some((entry) => isObject(entry) && entry.path === value && (entry.action === 'create' || entry.action === 'modify'))
  return declared ? { ok: true, exists: false, absolute } : { ok: false, exists: false, reason: 'does not exist and is not declared create/modify in design.fileStructure' }
}

// True when `value` is inside one of applicationStructure.approvedRoots ("." = repo root).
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

const readRepoText = (relative) => fs.readFileSync(path.resolve(ROOT, relative), 'utf8')
const hasHeading = (planText, pattern) => pattern.test(planText)
const references = (planText, value) => typeof value === 'string' && value.length > 0 && planText.includes(value)
```

### 3.2 Plan heading checks (implementation plans)

Existing regexes stay unchanged (`Plan review`, `Validation`, `Manifest`, `Application path structure`, `Secrets…vault…credential handling`, `Deployment access`). Add these (all use `^#{1,4}` so the template's `###` sub-headings match; WS1 confirmed the citation appendix is `###`):

| # | Artefact | Pattern (case-insensitive) | Template heading |
|---|---|---|---|
| H1 | Research | `/^#{1,4}\s+.*research/im` | `## 5. Research and provenance` |
| H2 | Schema-first | `/^#{1,4}\s+.*schema-first/im` | `## 6. Schema-first data contracts` |
| H3 | Interfaces | `/^#{1,4}\s+.*machine-readable interfaces/im` | `## 7. Machine-readable interfaces` |
| H4 | Logic | `/^#{1,4}\s+.*(?:system logic\|logic and how it works)/im` | `## 8. System logic and how it works` |
| H5 | API docs | `/^#{1,4}\s+.*api docs/im` | `## 12. API docs and capabilities` |
| H6 | Behaviour | `/^#{1,4}\s+.*behaviou?r specifications/im` | `## 13. Behaviour specifications and acceptance tests` |
| H7 | Journey | `/^#{1,4}\s+.*journey map/im` | `## 14. Journey map` |
| H8 | Skills | `/^#{1,4}\s+.*skills/im` | `## 15. Skills and role identities` |
| H9 | Task cards | `/^#{1,4}\s+.*task cards/im` | `## 16. Task cards and completion gates` |
| H10 | Citation appendix | dynamic: a heading line (`^#{1,4}\s+`) whose lowercased text contains `citationAppendix.heading` lowercased | `### Citation verification appendix` |

Failure message: `` `${where}: implementation plan is missing a "<heading>" section heading` ``.

### 3.3 Plan ↔ manifest reference checks

After the existing `planFile` read, for an implementation plan compare the manifest to the plan text. Each failure is `` `${where}: implementation plan does not reference <field> <value>` ``.

| Field(s) | Must appear in plan text |
|---|---|
| `research.indexPath`, each `research.artifacts[].path`, each `research.unknowns[].id` | literal value |
| each `schemas.entities[].schemaPath`, `.migrationPath` | literal value |
| each `design.workflows[].id`, each `design.diagrams[].id` | literal id (`W1`, `D-1`) |
| each `design.diagrams[].path` (when set) | literal path (and the anchored Mermaid block is checked in §3.5) |
| each `design.fileStructure[].path`, each `design.moduleMap[].module` | literal path |
| each `behaviourSpecs[].id`, each `journeyMap[].stepId` | literal id |
| each `skills[].name`; each repo `skills[].path` | literal name / path |
| each `taskGates[].cardId`, each `taskGates[].gateId` | literal id |
| each `apiDocs[].path` | literal path |
| every `REQ-nnn` token found in the plan | appears in ≥1 `behaviourSpecs[].requirementIds` (and the plan must contain at least one `REQ-nnn`) |
| every `fileStructure[].requirements[]` / `moduleMap[].requirements[]` value matching `^REQ-` | appears in the plan |
| every `behaviourSpecs[].requirementIds[]` | appears in the plan |
| every provenance `usedBy` entry of the form `requirement:REQ-nnn` | the `REQ-nnn` appears in the plan |
| every provenance `usedBy` entry of the form `operation:<METHOD> <path>` | the `<path>` substring appears in the plan |

### 3.4 Per-block imperative checks

**`validateResearch(where, manifest, planText)`** — messages in backticks.

| Check | Failure message |
|---|---|
| `indexPath === 'research/' + planId + '/research.md'` and exists | `research.indexPath must be research/<planId>/research.md and exist` |
| `provenancePath === 'research/' + planId + '/provenance.json'` and exists, parses as JSON object with non-empty `entries[]` | `research.provenancePath must be research/<planId>/provenance.json with a non-empty entries array` |
| artifacts: every required kind exactly once, no duplicates, no unknown kind | `research.artifacts must contain each required kind exactly once: <missing/duplicate>` |
| every artifact `path` starts `research/<planId>/`, exists (directory allowed for `schemas`), plan references it | `research.artifacts[i].path ...` |
| index text references `provenancePath`, every artifact path, every unknown id | `research index does not reference <value>` |
| unknowns: ids unique, `recordedIn` exists, `recordedIn` starts `research/<planId>/` or `docs/` | `research.unknowns[i].recordedIn ...` |
| provenance entries: id pattern + unique; `claim` non-empty; `sourceKind` external/repo; external ⇒ https `sourceUrl`, `version` or `commit`, `readAt` date, `localDoc` under `research/<planId>/pinned/` and exists; repo ⇒ `sourcePath` exists, `readAt` date; `usedBy` non-empty and each matches `requirement:REQ-nnn` / `schema:<entity>` / `operation:<METHOD> <path>` | `provenance entry <id>: <detail>` |
| every `usedBy` `schema:<entity>`: entity exists in `schemas.entities` **and** that entity's `justification` includes the entry id | `provenance entry <id>: usedBy schema:<entity> is not justified by it` |
| every `schemas.entities[].justification[]` id exists in provenance | `schemas.entities[i].justification: unknown research entry <id>` |
| every provenance entry is referenced by at least one entity justification or by a `usedBy` entry (it always has one) | — (structural) |

**`validateSchemas(where, manifest, planText)`**

| Check | Failure message |
|---|---|
| `entity` unique | `schemas.entities: duplicate entity <name>` |
| `schemaPath` under `spec/`, ends `.schema.json`, exists, parses JSON, has one of `$schema` / `type` / `properties` / `$defs` / `items` | `schemas.entities[i].schemaPath ...` |
| `migrationPath` exists or is declared `create`/`modify` in `design.fileStructure` | `schemas.entities[i].migrationPath ...` |
| `rollback` non-empty or `rollbackPath` exists/declared (schema already requires one of the two) | `schemas.entities[i].rollback ...` |
| `justification` ids resolve in provenance (above) | — |
| `engineValidation.command` ∈ allowed commands | `schemas.entities[i].engineValidation.command "<cmd>" is not in validationMethod.commands or completionValidation.commands` |
| `engineValidation.evidence[]` exists (file or dir) | `schemas.entities[i].engineValidation.evidence[j] does not exist` |
| `manifest.status === 'approved'` ⇒ every entity `engineValidation.status === 'passed'` | `schemas.entities[i].engineValidation.status must be "passed" for an approved plan` |

**`validateDesign(where, manifest, planText)`**

| Check | Failure message |
|---|---|
| workflow ids unique; every `diagramIds[]` resolves to `design.diagrams[].id`; every workflow referenced by ≥1 diagram `workflowIds[]`; ids both ways | `design.workflows: ...` |
| diagram ids unique; every `workflowIds[]` resolves to a workflow; `kind` coverage: kinds include `context`, `dataflow`, `sequence` and ≥1 of `state`/`flowchart` | `design.diagrams: missing required diagram kind(s) ...` |
| diagram with `path`: extension ∈ `.mmd`/`.mermaid`/`.md`; exists; non-empty; `.mmd`/`.mermaid` content matches `MERMAID_KEYWORD`; `.md` contains a fenced `mermaid` block whose body matches `MERMAID_KEYWORD` | `design.diagrams[i].path "<path>" ...` |
| diagram with `anchor` (and no `path`): a heading whose text contains the anchor (after stripping a leading `§`), and inside that section a fenced `mermaid` block containing the diagram id (`%% D-1` or `D-1`) | `design.diagrams[i].anchor "<anchor>" has no Mermaid block tagged <id> in the plan` |
| diagram with both `path` and `anchor`: both checks apply | — |
| `fileStructure`: paths unique; each path inside an approved root (`insideApprovedRoot`); `action` `create` ⇒ **must not** exist; `modify`/`delete` ⇒ must exist; every `REQ-` requirement token appears in plan | `design.fileStructure[i] ...` |
| `moduleMap`: `module` resolves to an existing file or a `create`/`modify` entry in `fileStructure`; `dependsOn[]` likewise; module appears in plan | `design.moduleMap[i].module ...` |
| `design.parameterSource === applicationStructure.parameterSource` | `design.parameterSource must equal applicationStructure.parameterSource` |
| sorted `design.credentialRefs` equals sorted `secretsAndCredentials.credentialRefs` | `design.credentialRefs must equal secretsAndCredentials.credentialRefs` |

Anchored Mermaid check sketch:

```js
function hasMermaidBlock(planText, { anchor, id, path }) {
  if (path) {
    const absolute = resolveRepoPath(path)
    if (absolute === null) return { ok: false, reason: 'not a repository-relative path' }
    if (!fs.existsSync(absolute) || fs.statSync(absolute).isDirectory()) return { ok: false, reason: 'does not exist' }
    const ext = path.extname(path).toLowerCase()
    if (!DIAGRAM_FILE_EXT.has(ext)) return { ok: false, reason: 'extension must be .mmd, .mermaid or .md' }
    const body = fs.readFileSync(absolute, 'utf8').trim()
    if (body === '') return { ok: false, reason: 'is empty' }
    if (ext === '.md') {
      const blocks = [...body.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((m) => m[1])
      if (!blocks.some((block) => MERMAID_KEYWORD.test(block))) return { ok: false, reason: 'has no mermaid fenced block' }
    } else if (!MERMAID_KEYWORD.test(body)) {
      return { ok: false, reason: 'does not contain a recognised Mermaid diagram keyword' }
    }
  }
  if (anchor) {
    const wanted = String(anchor).replace(/^§\s*/, '').trim().toLowerCase()
    const lines = planText.split(/\r?\n/)
    const headingAt = lines.findIndex((line) => /^#{1,4}\s+/.test(line) && line.toLowerCase().includes(wanted))
    if (headingAt === -1) return { ok: false, reason: `anchor heading "${anchor}" not found in the plan` }
    const level = (lines[headingAt].match(/^#+/) || ['#'])[0].length
    let end = lines.length
    for (let i = headingAt + 1; i < lines.length; i += 1) {
      if (/^#{1,4}\s+/.test(lines[i]) && (lines[i].match(/^#+/) || ['#'])[0].length <= level) { end = i; break }
    }
    const section = lines.slice(headingAt + 1, end).join('\n')
    const blocks = [...section.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((m) => m[1])
    if (!blocks.some((block) => block.includes(id))) return { ok: false, reason: `has no Mermaid block tagged ${id} under anchor "${anchor}"` }
  }
  return { ok: true }
}
```

(If the owner picks file-only diagrams, drop the `anchor` branch and make `path` required in the schema — D7.)

**`validatePinnedApiDocs(where, manifest, planText)`** — implementation plans only

| Check | Failure message |
|---|---|
| entries are `external` or `contract` (schema already rejects legacy for implementation) | (schema path `apiDocs[i]`) |
| at least one `contract` entry | `apiDocs must include at least one kind:"contract" machine-readable interface` |
| external: `path` starts `research/<planId>/pinned/` and exists; `url` https; `versionPin` non-empty; `retrievedAt` date; `capabilities` non-empty; plan references `path` | `apiDocs[i].path must be an existing local pinned doc under research/<planId>/pinned/` (or field-specific) |
| contract: `path` exists; extension matches kind (`openapi` `.json/.yaml/.yml`, `arazzo` `.yaml/.yml/.json`, `json-schema` `.schema.json/.json`, `message-schema` `.json/.yaml/.yml`); `.json` parses; plan references path | `apiDocs[i].path ...` |
| options/instruction plans keep the existing loose check (title + https url and/or existing path) | unchanged |

**`validateBehaviourSpecs(where, manifest, planText)`**

| Check | Failure message |
|---|---|
| ids unique; `testRef` exists or declared `create`/`modify` in `design.fileStructure` | `behaviourSpecs[i].testRef ...` |
| `command` ∈ allowed commands | `behaviourSpecs[i].command "<cmd>" is not in validationMethod.commands or completionValidation.commands` |
| every `requirementIds[]` appears in plan; every `REQ-nnn` token in the plan is covered by ≥1 spec | `no behaviour spec covers requirement <REQ-nnn>` |
| every spec `id` is referenced by ≥1 `taskGates[].behaviourSpecIds` and plan references it | `behaviourSpec <id> is not covered by any taskGates[].behaviourSpecIds` |

**`validateJourneyMap(where, manifest, planText)`**: `stepId` unique; each `servedBy[].evidence` exists or is declared `create`/`modify`; each `servedBy[].ref` non-empty; `testRef` (when present) exists or is declared; step ids in plan.

**`validateSkills(where, manifest, planText)`**

| Check | Failure message |
|---|---|
| required roles each covered by ≥1 entry | `skills: no skill declared for required role <role>` |
| `(role, name)` pairs unique | `skills: duplicate skill <name> for role <role>` |
| `source: "repo"`: `path` ends `/SKILL.md`, exists; frontmatter line `name:` equals `name` | `skills[i].path ...` / `skills[i].name ...` |
| `source: "plugin"`: `plugin` and `name` non-empty, `versionPin` non-empty (registration is verified by the reviewer via `review_gate_contract` / `pm_skills` / the skill catalog; the gate cannot read the host profile) | `skills[i].plugin is required for a plugin skill` |
| plan references every `name` and every repo `path` | `implementation plan does not reference skill ...` |

**`validateTaskGates(where, manifest, planText)`**

| Check | Failure message |
|---|---|
| `cardId`, `gateId`, `boardTaskId` unique | `taskGates: duplicate <field> <value>` |
| set of `boardTaskId` equals set of `relatedBoard.taskIds` (both directions) | `taskGates[].boardTaskId must agree with relatedBoard.taskIds (missing on board: ...; unused board task: ...)` |
| `goalId` (when present) equals `relatedBoard.goalId` | `taskGates[i].goalId must equal relatedBoard.goalId` |
| every `behaviourSpecIds[]` resolves; every behaviour spec covered | `taskGates[i].behaviourSpecIds: unknown behaviour spec <id>` / `behaviour spec <id> has no task gate` |
| plan references each `cardId` and `gateId` | `implementation plan does not reference task gate <gateId>` |

**`validateCitationAppendix(where, manifest, planText)`** — parse the plan table (snippet in §3.5). Checks: a heading line contains `citationAppendix.heading` (case-insensitive); the table under it has a header containing Id, Claim, Command run, Real output or exit code, Status; every data row has 5 non-empty cells; claim/command/output not placeholders (`TBD`, `TODO`, `n/a`, `...`, `-`, empty); status begins `VERIFIED` or `UNVERIFIED`; at least one row begins `VERIFIED`; counts: `total` = data rows, `verified` = rows beginning `VERIFIED`, `unverified` = rows beginning `UNVERIFIED`, `planned` = rows beginning `UNVERIFIED` and containing `(planned)`; every count equals the manifest value and `verified + unverified === total`. Also: every claim id in the appendix (`C-nnn`) referenced in the appendix's `Id` column is unique. Failure messages name the count or row.

### 3.5 Citation appendix parser sketch

```js
function parseCitationAppendix(planText, heading) {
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
  const wanted = ['claim', 'command', 'output', 'status']
  for (const word of wanted) {
    if (!header.some((cell) => cell.toLowerCase().includes(word))) return { ok: false, reason: `citation table header is missing "${word}"` }
  }
  const rows = tableLines.slice(2).map((line, index) => ({ index: index + 1, cells: cellsOf(line) }))
  const placeholder = /^(?:tbd|todo|n\/?a|\.\.\.|-+|—|)$/i
  const verified = { total: 0, verified: 0, unverified: 0, planned: 0 }
  const ids = new Set()
  for (const row of rows) {
    if (row.cells.length !== 5) return { ok: false, reason: `citation row ${row.index} must have 5 cells (Id, Claim, Command run, Real output or exit code, Status), got ${row.cells.length}` }
    const [id, claim, command, output, status] = row.cells
    if (!id || ids.has(id)) return { ok: false, reason: `citation row ${row.index} has an empty or duplicate id` }
    ids.add(id)
    if (!claim || !command || placeholder.test(output)) return { ok: false, reason: `citation row ${row.index} (${id}) has an empty claim/command or placeholder output "${output}"` }
    const isVerified = /^VERIFIED\b/i.test(status)
    const isUnverified = /^UNVERIFIED\b/i.test(status)
    if (!isVerified && !isUnverified) return { ok: false, reason: `citation row ${row.index} (${id}) status must start with VERIFIED or UNVERIFIED, got "${status}"` }
    verified.total += 1
    if (isVerified) verified.verified += 1
    else { verified.unverified += 1; if (/\(planned\)/i.test(status)) verified.planned += 1 }
  }
  return { ok: true, counts: verified }
}
```

Then in `validateCitationAppendix`: compare `counts` with `manifest.citationAppendix` `{total, verified, unverified, planned}` field by field; `verified.verified >= 1`; report each mismatch as `citationAppendix.<field> is <manifest value> but the plan appendix has <parsed value>`.

### 3.6 Schema/gate contract self-check (`checkSchemaContract`) amendments

1. `IMPLEMENTATION_BLOCKS` grows to the 12 blocks. The loop `for (const block of IMPLEMENTATION_BLOCKS)` checks each `properties[block]` exists and has `additionalProperties === false`; `then.required` must include all 12.
2. New assertions on the schema (fail closed):
   - `then.properties.apiDocs.items.$ref === '#/$defs/pinnedApiDocEntry'`;
   - `$defs.pinnedApiDocEntry.anyOf` refs `#/$defs/externalDoc` and `#/$defs/contractDoc` (no `legacyDoc`);
   - `$defs.apiDocEntry.anyOf` includes `#/$defs/legacyDoc`;
   - `externalDoc.required` includes `versionPin`, `retrievedAt`, `path`, `capabilities`, `url`;
   - `research.artifacts.minItems === 7` and `research.artifacts.items.properties.kind.enum` length 7;
   - `schemas.entities.items.anyOf` requires `rollback` and `rollbackPath`;
   - `design.diagrams.minItems === 4` and `type.const === 'mermaid'`;
   - `citationAppendix.properties.verified.minimum === 1`;
   - `skills.items.if` / `then` / `else` present;
   - `relatedBoard` is in `then.required` with `taskIds` minItems 1.
3. `baseProbeManifest()` → `schemaVersion: '2.0'` (options, legacy apiDocs, no new blocks — must stay valid).
4. `implementationProbeManifest()` → add the new blocks in the exact shape of §2.4 (valid probe must pass). Add the probes below; each names the expected error path, and schema weakening is detected by mutation probes.

| Probe (must FAIL at path) | Mutation |
|---|---|
| missing each of the 12 blocks | `delete manifest[block]` → path = block name |
| legacy apiDoc on implementation | `apiDocs = [{title, url}]` → `apiDocs[0]` |
| external doc without pin | `delete apiDocs[0].versionPin` → `apiDocs[0]` |
| external doc with drive-letter path | `apiDocs[0].path = driveRoot + '.md'` → `apiDocs[0]` |
| diagram with neither anchor nor path | `delete design.diagrams[0].anchor` → `design.diagrams[0]` |
| diagram type png | `design.diagrams[0].type = 'png'` → `design.diagrams[0].type` |
| empty justification | `schemas.entities[0].justification = []` → `schemas.entities[0].justification` |
| bad engine status | `schemas.entities[0].engineValidation.status = 'ok'` → `...status` |
| zero verified citations | `citationAppendix.verified = 0` → `citationAppendix.verified` |
| repo skill without path | `delete skills[0].path` → `skills[0].path` |
| plugin skill without plugin | `delete skills[2].plugin` → `skills[i].plugin` |
| extra key in research | `research.extra = true` → `research.extra` |
| schemaVersion 1.0 | `schemaVersion = '1.0'` → `schemaVersion` |
| relatedBoard empty | `relatedBoard.taskIds = []` → `relatedBoard.taskIds` |
| planReview revision 4 | `planReview.revision = 4` → `planReview.revision` |

Drift-detection tests (in `test/plan-gate-hardening.test.mjs`, existing `schemaMutate` pattern): schema drops `research` from `then.required`; then `apiDocs` uses `apiDocEntry` instead of `pinnedApiDocEntry`; `research.artifacts.minItems` → 1; `design.diagrams.minItems` → 1; `citationAppendix.verified.minimum` removed; `skills.items.then` removed; a new unsupported keyword (`maxLength`) added → gate exits non-zero with `/schema\/gate contract drift/` naming the weakened rule.

### 3.7 PASS line

Extend the existing `ok(...)` line, e.g.:

```text
<manifestFile>: PASS — schema 2.0, open-source repos 1, API docs 4 (external 2, contracts 2), validation commands 3, completion commands 2, review gate "plan-review", structure "docs/APPLICATION_STRUCTURE.md" (1 approved root, 7 layout entries), 2 credential ref(s), deployment access via "...", research "research/<slice>/research.md" (7 artifacts, 6 provenance entries, 1 unknown), 3 entity schema(s), 2 workflow(s)/5 diagram(s), 12 file(s) in structure, 4 behaviour spec(s)/4 journey step(s), 9 skill(s), 3 task gate(s), citation appendix 14 rows (11 verified, 3 unverified, 1 planned)
```

The existing tests that match `/structure "docs\/APPLICATION_STRUCTURE\.md"/` and `/2 credential ref\(s\)/` keep matching if those fragments are preserved.

### 3.8 Negative tests to add later (`test/plan-gate-hardening.test.mjs`)

Fixture helper changes first: `implementationManifest()` → `schemaVersion: '2.0'` + all new blocks + pinned `apiDocs`; `optionsManifest()` → `schemaVersion: '2.0'` + legacy `apiDocs`; `fixturePlanText()` → adds the 10 new headings, `REQ-001`, `B-01`, `J-01`, `W1`, `D-1..D-4` (anchored mermaid blocks tagged `%% D-1`..`%% D-4`), a `### Citation verification appendix` 5-column table, references to research index/artifacts/schema/diagram/anchor/files/card/gate/skills, and `relatedBoard` ids; `writeFixture()` → creates the research bundle, provenance register, pinned doc, entity schema, migration, a `services/account-service/src/index.js` (modify target), a `services/account-service/test/thing.test.mjs` (testRef), `.dsh/skills/planning-runbook/SKILL.md`, `.dsh/skills/schema-first/SKILL.md`, `.dsh/skills/cloudflare-deploy-access/SKILL.md` (frontmatter names), and the `docs/`/`settings/` files already created. The full fixture tree is in §8.2.

| # | Test (fixture mutation) | Expected stderr match |
|---|---|---|
| 1 | valid v2 implementation manifest (new positive) | exit 0; `/PASS: plan manifest gate/` |
| 2 | options manifest with legacy apiDocs (positive) | exit 0 |
| 3 | approved implementation + passing review result (positive) | exit 0 |
| 4 | `schemaVersion: '1.0'` | `/schemaVersion must be "2.0"/` |
| 5–16 | delete each of `research`, `schemas`, `design`, `behaviourSpecs`, `journeyMap`, `skills`, `taskGates`, `citationAppendix`, `relatedBoard` (and existing 3 blocks) | `/<block>/` |
| 17 | implementation `apiDocs` legacy entry | `/apiDocs\[0\]/` |
| 18 | external doc missing `versionPin` | `/apiDocs\[0\]/` |
| 19 | external doc `path` not under `research/<planId>/pinned/` | `/apiDocs\[0\]\.path must be an existing local pinned doc/` |
| 20 | external doc local path missing on disk | `/apiDocs\[0\]\.path/` |
| 21 | contract path missing on disk | `/apiDocs\[1\]\.path does not exist/` |
| 22 | no contract entry (`apiDocs` external only) | `/at least one kind:"contract"/` |
| 23 | research index missing on disk | `/research\.indexPath/` |
| 24 | research index at wrong path (`research/other/research.md`) | `/research\.indexPath must be research\/<planId>\/research\.md/` |
| 25 | provenance register missing | `/research\.provenancePath/` |
| 26 | provenance register invalid JSON | `/research\.provenancePath/` |
| 27 | artifact file missing on disk | `/research\.artifacts/` |
| 28 | duplicate artifact kind (replace `arazzo` with `oss`) | `/research\.artifacts must contain each required kind exactly once/` |
| 29 | artifact path outside `research/<planId>/` | `/research\.artifacts/` |
| 30 | unknown `recordedIn` missing | `/research\.unknowns\[0\]\.recordedIn/` |
| 31 | provenance external entry missing `localDoc` | `/provenance entry R-01/` |
| 32 | provenance entry bad `readAt` | `/provenance entry R-01/` |
| 33 | schema `justification` cites unknown `R-99` | `/unknown research entry R-99/` |
| 34 | provenance `usedBy: ["schema:things"]` but entity justification omits the entry | `/usedBy schema:things is not justified/` |
| 35 | entity `schemaPath` missing on disk | `/schemaPath/` |
| 36 | entity schema file not valid JSON | `/schemaPath/` |
| 37 | entity schema file is `{}` (not a schema) | `/schemaPath/` |
| 38 | `migrationPath` missing and not declared in fileStructure | `/migrationPath/` |
| 39 | engineValidation `status: 'pending'` on an approved plan | `/engineValidation\.status must be "passed"/` |
| 40 | engineValidation `command` not declared in validation/completion commands | `/engineValidation\.command/` |
| 41 | engineValidation evidence path missing | `/engineValidation\.evidence/` |
| 42 | diagram `path` with disallowed extension (`.png`) | `/design\.diagrams/` |
| 43 | diagram file exists but has no Mermaid keyword | `/design\.diagrams/` |
| 44 | diagram anchor not present in plan | `/anchor heading .* not found/` |
| 45 | anchor section exists but has no block tagged `D-1` | `/has no Mermaid block tagged D-1/` |
| 46 | remove the `dataflow` diagram (leaving context/sequence/state) | `/missing required diagram kind/` |
| 47 | diagram id not referenced by any workflow | `/design\.workflows/` |
| 48 | fileStructure `create` path already exists | `/already exists/` |
| 49 | fileStructure `modify` path missing | `/does not exist/` |
| 50 | fileStructure path outside approved roots (approvedRoots `['plans']`, path `services/x.js`) | `/approved root/` |
| 51 | moduleMap module neither existing nor declared | `/design\.moduleMap\[0\]\.module/` |
| 52 | `design.parameterSource` differs from `applicationStructure.parameterSource` | `/design\.parameterSource must equal/` |
| 53 | `design.credentialRefs` differs from `secretsAndCredentials.credentialRefs` | `/design\.credentialRefs must equal/` |
| 54 | behaviourSpec `testRef` missing and not declared | `/behaviourSpecs\[0\]\.testRef/` |
| 55 | behaviourSpec `command` not declared in validation/completion | `/behaviourSpecs\[0\]\.command/` |
| 56 | plan has `REQ-002` with no behaviour spec covering it | `/no behaviour spec covers requirement REQ-002/` |
| 57 | journey `servedBy[0].evidence` missing | `/journeyMap\[0\]\.servedBy\[0\]\.evidence/` |
| 58 | skills missing required role `release-operator` | `/no skill declared for required role release-operator/` |
| 59 | repo skill path missing on disk | `/skills\[\d+\]\.path/` |
| 60 | repo skill frontmatter `name` mismatch | `/skills\[\d+\]\.name/` |
| 61 | plugin skill missing `plugin` | `/skills\[\d+\]\.plugin/` |
| 62 | taskGate `gateId` duplicate | `/duplicate gateId/` |
| 63 | taskGate `boardTaskId` not in `relatedBoard.taskIds` | `/must agree with relatedBoard\.taskIds/` |
| 64 | relatedBoard has an extra `T-` id no taskGate references | `/must agree with relatedBoard\.taskIds/` |
| 65 | no taskGate covers `B-01` | `/has no task gate/` |
| 66 | citation appendix heading missing from plan | `/heading "Citation verification appendix" not found/` |
| 67 | appendix table header missing Status column | `/header is missing "status"/` |
| 68 | appendix row has a placeholder output (`TBD`) | `/placeholder output/` |
| 69 | appendix row status `PASS` | `/status must start with VERIFIED or UNVERIFIED/` |
| 70 | appendix has zero VERIFIED rows | `/citationAppendix\.verified/` or `/citation/` |
| 71 | manifest `citationAppendix.total` disagrees with table rows | `/citationAppendix\.total is .* but the plan appendix has/` |
| 72 | manifest `citationAppendix.planned` disagrees | `/citationAppendix\.planned/` |
| 73 | plan missing each new heading (loop over H1–H10) | `/<heading>/` |
| 74 | plan does not reference research index / a schema path / a diagram path / a task gate id | `/<field>/` |
| 75 | plan omits `REQ-001` (so no REQ token) | `/REQ-/` |
| 76 | schema `then.required` drops `research` | `/schema\/gate contract drift/` + `/research/` |
| 77 | schema `then.properties.apiDocs` uses `apiDocEntry` (legacy allowed on implementation) | `/schema\/gate contract drift/` + `/apiDocs/` |
| 78 | schema `research.artifacts.minItems` reduced | `/schema\/gate contract drift/` + `/artifacts/` |
| 79 | schema `citationAppendix.verified.minimum` removed | `/schema\/gate contract drift/` + `/verified/` |
| 80 | schema `skills.items.then` removed | `/schema\/gate contract drift/` + `/skills/` |
| 81 | schema adds unsupported keyword (`maxLength`) | `/schema\/gate contract drift.*maxLength/` |

Each negative test asserts the gate exits non-zero and the message carries the manifest filename (`fixture.manifest.json`) and/or plan filename, so a failure can be traced to the plan that caused it. Positive/negative tests for the old three blocks, path rules, forbidden secret-file/absolute-path text and the missing-schema case stay (updated fixtures).

---

## 4. Review-gate amendments: checklist, schema, roster and skills

### 4.1 Bucket decision: **no new bucket** — add `REP-018`–`REP-029` to `repository_engineering_rule`

| Option | What changes | Assessment |
|---|---|---|
| **(a) Add 12 blocker items to `repository_engineering_rule`** (recommended) | `contracts/checklist.json` (items + `schema_version` 1.1), `agents/repository-reviewer.md` (scope list), `skills/plan-review/SKILL.md`, `skills/completed-work-review/SKILL.md`, plugin version/comment/docs. **No** `gate-result.schema.json` enum change, **no** roster change, **no** new reviewer agent, `lib/gate.mjs`/`lib/team.mjs` unchanged. | The plan standard is a rule **the repository itself sets** for a change (see the bucket description: "Rules the repository itself sets for a change. A reviewer may resolve these from the diff, the gate output and the contract files."), and a plan review already runs against the manifest/schema/gate output. The risk (one reviewer holding 29 REP items) is acceptable because the items are evidence- and file-based; owners can add a dedicated completeness reviewer later without a new bucket (see below). |
| (b) New bucket `plan_completeness` (+ roster agent) | `checklist.json` buckets + items; `gate-result.schema.json` `source` enum + descriptions; `agents/roster.json` new agent + new `agents/plan-completeness-reviewer.md`; `package.json` `files`; `index.js` descriptions (hardcoded "four buckets"/bucket list text, not enums); `contracts/prompts.json` classification prompt; `docs/DETAIL.md` + `README.md`; `test/gate.test.mjs`; plugin minor version. | Real authority churn for the same evidence. `lib/team.mjs` already assigns by bucket, so it would work if done, but every recorded result and the "four buckets" contract is touched. Defer. |
| (c) Skill/procedure only | `plan-review` SKILL.md only. | Cannot enforce: strict mode only requires the blockers in the checklist; a prose-only plan would still pass the machine gate. Reject. |

**If the owner chooses (b)** later, the exact extra edits are: `contracts/checklist.json` → add `buckets.plan_completeness` and set the 12 items' `bucket` to it; `contracts/gate-result.schema.json` → add `"plan_completeness"` to `$defs.check.properties.source.enum` and update its description; `agents/roster.json` → add `{id:"plan-completeness-reviewer", bucket:"plan_completeness", title, spec:"agents/plan-completeness-reviewer.md", owns:"..."}`; add the spec file; `package.json` `files`; `index.js`/`DETAIL.md`/`README.md` "four buckets" wording; `contracts/prompts.json` classification + pass approval wording; bump plugin to 1.4.0. **No `lib/gate.mjs` logic change is needed** (`KNOWN_BUCKETS` derives from the checklist; `BUCKET_ALIASES` only aliases the security legacy value; `evaluate` treats any non-policy bucket as a confirmed technical rule). The old recorded results stay schema-valid, but they cannot satisfy strict mode for the new items either way.

**Dedicated completeness reviewer without a new bucket (optional follow-up):** today `buildDispatch`/`mergeReports` map a bucket to exactly one roster agent (`roster.agents.find((entry) => entry.bucket === item.bucket)`), so a second `repository_engineering_rule` agent would not receive items. A small follow-up change would let a checklist item name `owner_agent: "plan-completeness-reviewer"` and have both functions prefer `item.owner_agent` over the bucket lookup; `repository-reviewer` would keep REP-001..REP-017 and the new agent would own REP-018..REP-029. This draft does **not** require that change; until then `repository-reviewer` owns all REP items (its spec is updated below). D2.

### 4.2 New checklist items — exact JSON (`contracts/checklist.json`, `items` appended after `REP-017`)

Checklist header changes: `"schema_version": "1.1"` (was `"1.0"`); `title` and `purpose` unchanged; `buckets` and `severity` unchanged; item count in `purpose`/docs not embedded in the file (update `README.md`/`DETAIL.md` prose from 43 to 55). All 12 items are `severity: "blocker"`, `bucket: "repository_engineering_rule"`.

```json
[
  {
    "id": "REP-018",
    "bucket": "repository_engineering_rule",
    "title": "Plan is an evidence-linked, buildable specification package (not prose)",
    "statement": "The plan and its manifest conform to the amended plan standard: `npm run plan:check` passes on the amended schema (schemaVersion 2.0) for the reviewed candidate, and an implementation manifest declares research, schemas, design, behaviourSpecs, journeyMap, skills, taskGates, citationAppendix and relatedBoard alongside applicationStructure, secretsAndCredentials and deploymentAccess. A prose description of an intended application, a requirements list with no schema/logic/file structure, a manifest with links, an artifact asserted but absent, or a plan that only passed by bypassing the gate is not a plan and cannot pass.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "The `npm run plan:check` PASS line for this manifest/plan, the manifest `schemaVersion` and block list, and the plan section(s) that carry each artefact.",
    "source_ref": "plan standard (plans/README.md; spec/plan-manifest.schema.json 2.0); quick plan H1/H9; plan-template self-check"
  },
  {
    "id": "REP-019",
    "bucket": "repository_engineering_rule",
    "title": "Research index and provenance pointers exist",
    "statement": "Research is a governed artifact, not prose: the index `research/<slice>/research.md`, the provenance register `research/<slice>/provenance.json` and the required bundle (landscape, OSS, specs/OpenAPI/Arazzo/schemas, capabilities, qualification) exist in the repository and are referenced from the plan. Every capability, constraint and claim row cites a source URL or repo path plus a version/commit pin and a UTC read date, names the downstream artefact it justifies (schema entity/field, API operation, requirement), and open unknowns are recorded as unresolved rather than stated as fact.",
    "severity": "blocker",
    "applies_to": ["plan"],
    "evidence_hint": "research index and provenance register paths, the seven artifact paths, sample provenance rows with URL/pin/read date/usedBy, and the plan section that cites them.",
    "source_ref": "runbook 03 PL-1; schema-first skill (research + documentation gate); plan standard A1"
  },
  {
    "id": "REP-020",
    "bucket": "repository_engineering_rule",
    "title": "Entity schemas are research-justified and engine-validated",
    "statement": "For every entity the work introduces or changes there is a JSON Schema file under `spec/`, a migration and a stated rollback; every table, column, key and constraint names the research entry (`R-nn`) that justifies it and that entry resolves, with the provenance row and the schema justification agreeing in both directions; the schema was validated against a real engine and the engine's own command, output and evidence path are recorded; no interface is specified before its schema exists. At completed-work review the delivered migrations and schemas match the approved contract and the engine validation was re-run.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest schemas.entities: schemaPath, migrationPath, rollback/rollbackPath, justification ids, engineValidation command/status/evidence; the schema file and migration; the citation-appendix row for the engine command.",
    "source_ref": "runbook 03 PL-2; schema-first skill (schema + schema gate); plan standard A2; quick plan H3"
  },
  {
    "id": "REP-021",
    "bucket": "repository_engineering_rule",
    "title": "Logic and failure paths are specified",
    "statement": "The plan models how the system works, not only what it should do: component/context view, data and control flow, a sequence per key workflow, state transitions for stateful entities (or an explicit statement that there are none), error/retry/expiry/timeout paths, and invariants and failure modes for every key workflow, each tied to a requirement or a test. At completed-work review the delivered code follows the approved flows and failure paths and there is no undocumented behaviour change.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "plan logic section; manifest design.workflows (entrypoint, steps, invariants, failureModes, diagramIds); the code paths and tests at completed-work review.",
    "source_ref": "runbook 03 PL-3 (logic); plan standard A3; quick plan H4"
  },
  {
    "id": "REP-022",
    "bucket": "repository_engineering_rule",
    "title": "Machine-renderable diagrams exist for key workflows",
    "statement": "Every key workflow has at least one machine-renderable Mermaid diagram (`D-n`) at the declared repo-relative source path or anchored fenced mermaid block under the plan heading; diagram kinds cover component/context, data and control flow and a sequence per key workflow, plus state transitions or an error/flow diagram; every diagram file exists, is non-empty and contains a recognised Mermaid diagram, every anchored block carries the diagram id, each diagram is referenced by the plan and by at least one workflow, and the plan inventory matches the manifest `design.diagrams`. A diagram that is asserted but absent, empty, not Mermaid, unreferenced or unlinked to a workflow fails. At completed-work review the diagrams are still present and updated where behaviour changed.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest design.diagrams (id, kind, type, caption, workflowIds, anchor|path); the diagram files or the plan's Mermaid blocks tagged `%% D-n`; the plan diagram inventory.",
    "source_ref": "plan standard A3; runbook 03 PL-3 (logic); quick plan H4"
  },
  {
    "id": "REP-023",
    "bucket": "repository_engineering_rule",
    "title": "File structure, module map and path contract are concrete",
    "statement": "The plan and manifest give the repo-relative tree of every file/module to be created, changed or deleted with an action, a responsibility and a requirement trace; a module map with responsibilities and dependencies; the approved root(s); the parameter source; and credential references by name only. Every path resolves inside an approved root, a create path does not already exist, a modify/delete path exists, parameters name their config key and credentials name their ref, and the manifest mirrors agree. At completed-work review the diff matches the declared file structure; an undeclared file, a renamed module, an out-of-tree path or a symlink is a finding.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest design.fileStructure/moduleMap + applicationStructure + secretsAndCredentials; plan file tree/module table; docs/APPLICATION_STRUCTURE.md; at completed-work review, the changed-file list and link/junction enumeration.",
    "source_ref": "plan standard A4; REP-016; REP-017; runbook 03 PL-2 (file structure)"
  },
  {
    "id": "REP-024",
    "bucket": "repository_engineering_rule",
    "title": "External and Harness API docs are pinned and capabilities verified",
    "statement": "Every external or Harness API the plan relies on is pinned in `apiDocs` with an https URL, a version/commit pin, a UTC read date, an existing local doc path under `research/<slice>/pinned/` and the capabilities/constraints it justifies; every internal machine-readable contract (OpenAPI 3.1 / Arazzo / JSON Schema / message schema) is listed as a contract entry with an existing, valid path and is contract-first before handlers. No capability is asserted without a verified source; an unpinned capability is recorded as an open unknown, never as fact.",
    "severity": "blocker",
    "applies_to": ["plan"],
    "evidence_hint": "manifest apiDocs entries (kind external/contract, url, versionPin, commit, retrievedAt, path, capabilities, usedBy); the pinned local doc files; research 04-capabilities.md and 05-qualification.md; the plan API docs and interface sections.",
    "source_ref": "plan standard A5/A6; runbook 03 PL-1 (capabilities) / PL-3 (contracts); quick plan H6"
  },
  {
    "id": "REP-025",
    "bucket": "repository_engineering_rule",
    "title": "Behaviour specs map to runnable acceptance tests",
    "statement": "For every requirement and unit of work the plan states inputs, outputs, errors and boundary behaviour, names a concrete acceptance test file and the exact runnable command, and every command is declared in the validation or completion method; every requirement in the plan is covered by at least one behaviour spec and every behaviour spec by at least one task gate. A specification that cannot fail a test is not a specification. At completed-work review the named tests exist, fail without the change where applicable, pass with it, and the commands were actually run.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest behaviourSpecs (id, requirementIds, inputs/outputs/errors/boundaries, testRef, command); test file paths; command output/exit code; plan behaviour table; test run at completed-work review.",
    "source_ref": "runbook 03 PL-3; plan standard A7; REP-007; quick plan H7"
  },
  {
    "id": "REP-026",
    "bucket": "repository_engineering_rule",
    "title": "Journey map serves every step and no surface is orphaned",
    "statement": "Every customer/agent journey step in scope is mapped to the page, component, API operation or job that serves it, with evidence that resolves to a file, module or contract path and a test reference where applicable, and with a cited source for the journey. No step is unserved, and no surface in the file/module map or interface contract is an orphan without a recorded reason. At completed-work review the delivered surfaces and operations match the map.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest journeyMap (stepId, actor, step, surface, servedBy[{kind, ref, evidence}], testRef); plan journey table; interface operations; delivered routes/pages at completed-work review.",
    "source_ref": "runbook 03 PL-4; plan standard A8; quick plan H7"
  },
  {
    "id": "REP-027",
    "bucket": "repository_engineering_rule",
    "title": "Skills resolve and role identities are recorded",
    "statement": "Every skill a role loads resolves to a real `SKILL.md` on disk (repo path with matching frontmatter name) or a verified plugin/catalog entry with a version pin, and the plan records the actual identity (agent/session or `human:<name>`) for owner, researcher, planner, builder, independent reviewers, gate lead and release operator. An unresolved skill is a blocking reference-unresolved finding; author, repairer and reviewer identities differ (REP-011, REP-012); combined duties carry a prior owner-approved exception (REP-015). At completed-work review the identities recorded in the plan and review records agree and the named skills resolve.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest skills (role, name, source repo|plugin, path or plugin, versionPin, verifiedAt); the SKILL.md files or plugin catalog entry; plan roles/skills tables; review identities.",
    "source_ref": "runbook 03 PL-5/PL-8; plan standard A9; REP-011; REP-012; REP-015"
  },
  {
    "id": "REP-028",
    "bucket": "repository_engineering_rule",
    "title": "Task cards carry completion gates and cover the behaviour specs",
    "statement": "Every unit of work has a task card linked to the goal and a completion gate with a unique gate id and exact Reads, Pass, Fail and Evidence conditions; every behaviour spec is covered by at least one card/gate, every card/gate names the behaviour specs it proves, and the board task ids agree with the manifest relatedBoard/taskGates. A task with no completion gate must not be created. At completed-work review each card's completion gate was executed and its evidence recorded.",
    "severity": "blocker",
    "applies_to": ["plan", "completed_work"],
    "evidence_hint": "manifest relatedBoard + taskGates (cardId, boardTaskId, gateId, reads, pass, fail, evidence, behaviourSpecIds); the board cards; plan task-card/gate tables; gate execution evidence at completed-work review.",
    "source_ref": "runbook 03 PL-6/PL-7; plan standard A10; quick plan H7"
  },
  {
    "id": "REP-029",
    "bucket": "repository_engineering_rule",
    "title": "Citation verification appendix is executed and reproducible",
    "statement": "Every command, path, `file:line` reference and count the plan cites has a row in the citation verification appendix recording the command actually run and the real output or exit code, with status `VERIFIED` or `UNVERIFIED` (planned commands marked `UNVERIFIED (planned)`); `UNVERIFIED` claims are worded as unresolved in the plan body; the manifest counts match the appendix; and the reviewer re-runs a sample of rows, including every claim that a gate/check/review passed. A claim that does not reproduce its recorded result fails the review.",
    "severity": "blocker",
    "applies_to": ["plan"],
    "evidence_hint": "plan 5-column citation verification appendix table; manifest citationAppendix counts; re-run output for the sampled rows; the working-tree/revision the rows were produced from.",
    "source_ref": "runbook 03 PL-8/PL-9; plan standard A11; quick plan H8"
  }
]
```

### 4.3 Mapping WS1 `PLAN-COMP-01`–`12` → final ids

| WS1 working label | Final checklist id(s) |
|---|---|
| PLAN-COMP-01 research | `REP-019` |
| PLAN-COMP-02 schema | `REP-020` |
| PLAN-COMP-03 logic + diagrams | `REP-021` + `REP-022` |
| PLAN-COMP-04 file structure | `REP-023` |
| PLAN-COMP-05 pinned API docs | `REP-024` |
| PLAN-COMP-06 machine-readable interfaces | `REP-024` (+ existing `REP-003` contract-first) |
| PLAN-COMP-07 behaviour specs | `REP-025` |
| PLAN-COMP-08 journey map | `REP-026` |
| PLAN-COMP-09 skills/roles | `REP-027` (+ `REP-011`, `REP-012`, `REP-015`) |
| PLAN-COMP-10 task cards/gates | `REP-028` |
| PLAN-COMP-11 citation appendix | `REP-029` |
| PLAN-COMP-12 independent plan review | `REP-018` (standard + gate pass) + `REP-011`, `REP-012`, `REP-015` (existing) + `plan-review` skill procedure |

### 4.4 Other review-gate files: exact impact

| File | Change | Required? |
|---|---|---|
| `contracts/checklist.json` | `schema_version` `"1.1"`; append the 12 items of §4.2 after `REP-017`. | Yes |
| `contracts/gate-result.schema.json` | **No change** for option (a): `source` already accepts `repository_engineering_rule`, and `id` pattern `^[A-Z][A-Z0-9-]{2,31}$` accepts `REP-018`–`REP-029`. | No |
| `agents/roster.json` | **No change** for option (a): `repository-reviewer` owns the bucket; `mergeReports` assigns the new ids to it automatically; `review_team_dispatch` briefs include them. | No |
| `agents/repository-reviewer.md` | Update "What you decide": add the plan-standard/completeness scope and the REP-018–REP-029 list; state that the reviewer runs `npm run plan:check`, opens the manifest artefacts, and that a prose-only plan / failing gate is a blocker; keep the prohibition on deciding security, policy or plugin mechanics. | Yes |
| `skills/plan-review/SKILL.md` | Add the plan-standard procedure (§4.5), update Severity and "What this skill may not do". | Yes |
| `skills/completed-work-review/SKILL.md` | Add the approved-plan-as-specification section and new look-for bullets (§4.6). | Yes |
| `skills/local-review-team/SKILL.md` | No bucket/roster change. Optional one-line note that REP-018–REP-029 are `repository-reviewer` items. | Optional |
| `contracts/prompts.json` | Optional: mention the plan standard in `passes.plan.approval_rule`; classification prompt is unchanged (same four buckets). | Optional |
| `index.js` | Header comment only: `"1.3.0 — checklist 1.1 carries REP-018..REP-029 (plan standard)"`; tool descriptions that say "four checklist buckets" stay true. `KNOWN_ITEMS`/`KNOWN_BUCKETS` derive from the checklist at load. | Comment |
| `package.json` | Version `1.2.0` → `1.3.0`; `files` unchanged. | Yes |
| `docs/DETAIL.md`, `README.md` | Update counts (43 → 55 items; plan blockers 23 → 35) and describe the plan-standard items. | Yes |
| `test/gate.test.mjs` | Add/update: item-count assertions if any; a merged plan review that includes REP-018–REP-029 passes; omitting one of them in strict mode fails `check_missing`; `review_gate_classify` needs all 55; dispatch sends REP-018–REP-029 to `repository-reviewer`; `review_gate_scaffold` copies unchanged (not installed here). | Yes |
| `.review/*.json` (this repo) | Do **not** hand-edit. The Phase 1 plan and completed-work results are regenerated by a fresh independent review under the 55-item checklist (WS4 + owner). | Process |

**Checklist arithmetic (verify by test; live counts read 2026-12-29 UTC):** 43 → 55 items; plan-applicable 36 → 48 (blockers 23 → 35); completed-work-applicable 36 → 45 (blockers 30 → 39). `review_gate_classify` requires all 55 classified; strict plan review requires all 35 plan blockers; strict completed-work review requires all 39 completed-work blockers.

### 4.5 Amendment to `skills/plan-review/SKILL.md` — exact insertion

Insert after the "## Source boundaries" section and before "## Procedure" (or as the first step of Procedure):

```markdown
## The plan standard is part of the checklist (checklist 1.1: REP-018–REP-029)

A plan is an **evidence-linked, buildable specification package**, not prose about an
intended application. A clean process review is not evidence of a buildable specification.
Before you judge any item:

1. **Run the gate.** Run `npm run plan:check` in the repository and record the output. If the
   plan's manifest does not pass the amended plan gate (schemaVersion 2.0), record **REP-018**
   as `fail` with the gate output as evidence and a concrete fix, and do not approve the plan.
   Do not review around a gate that cannot pass; a plan that only "passes" because the gate was
   bypassed is not a plan.
2. **Open the manifest and follow its pointers.** Read `plans/<slice>.manifest.json` and open
   every artifact it names: the research index and provenance register (`REP-019`), each entity
   schema, migration and engine-validation evidence (`REP-020`), the plan logic, workflows and
   diagrams (`REP-021`, `REP-022`), the file structure and module map (`REP-023`), the pinned
   API docs and contracts (`REP-024`), the behaviour specs and acceptance tests (`REP-025`), the
   journey map (`REP-026`), the skills/roles tables (`REP-027`), the task cards and completion
   gates (`REP-028`), and the citation verification appendix (`REP-029`). A path that does not
   exist, a schema with no research justification, a diagram that is not Mermaid, a test with no
   runnable command, or an appendix row that was not executed is a `fail`, not an `unknown`.
3. **A prose-only plan cannot pass.** If the plan describes an intended application but lacks the
   research provenance, entity schemas, logic and diagrams, concrete file structure/module map,
   pinned API docs, behaviour-spec/acceptance-test mapping, journey map, resolved skills, task
   gates or citation appendix, record the corresponding REP-018–REP-029 items as `fail` with a
   concrete fix. "Not applicable" is only a `pass` when the plan says so **with a reason and
   evidence**; silence is a fail.
4. **Re-run a sample of the appendix yourself.** Pick rows from the citation verification
   appendix, including every claim that a gate, check or review passed. A sampled claim that
   does not reproduce its recorded output/exit code is a `fail`; return the plan for repair —
   never approve it on trust (PL-8, PL-9).
5. **Check independence.** The reviewer identity is not the author or repairer of the exact
   candidate; combined duties need a prior owner-approved REP-015 exception recorded in the plan.
   Record the checklist version and item count in the result `notes`/manifest `planReview`.
```

Then update the **Severity** section's `blocker` bullet to add: "or a missing/invalid plan-standard artifact (REP-018–REP-029): no research provenance, no justified/engine-validated schema, no logic or Mermaid diagrams, no concrete file structure/module map, unpinned API docs, no runnable acceptance test, no journey map, an unresolved skill, no completion gate, or an unexecuted citation appendix."

And add to **"What this skill may not do"**:
- "Approve a plan whose manifest fails `npm run plan:check`, or a prose-only plan that lacks the standard artifacts (REP-018–REP-029)."
- "Treat a described diagram, schema, test or citation as present because the plan says so; open the file or run the command."

Evidence section: add "A plan review's evidence is the artifact paths the manifest names, the `plan:check` output and the re-run citation rows — not the plan's own assertion that they exist."

### 4.6 Amendment to `skills/completed-work-review/SKILL.md` — exact insertion

Insert after "## Source boundaries" (or as new step 4 bullets):

```markdown
## The approved plan is the amended standard's specification package

Under the redefined plan standard the approved plan includes the research provenance, entity
schemas, logic and Mermaid diagrams, concrete file structure/module map, pinned API docs,
behaviour specs and acceptance tests, journey map, resolved skills and task cards with
completion gates. A completed-work review checks the delivery against those artifacts, not only
against prose:

- **REP-018** the manifest on the reviewed revision still passes `npm run plan:check` on
  schemaVersion 2.0; the standard blocks are present.
- **REP-020** delivered migrations and schemas match the approved entity schemas, justifications
  and rollback; the engine validation was re-run on the delivered change.
- **REP-021 / REP-022** the implemented flows, failure paths and invariants match the approved
  logic; diagrams are still present and updated where behaviour changed.
- **REP-023** the diff matches the approved file structure/module map: an undeclared file, a
  renamed module, an out-of-tree path or a symlink is a finding (with REP-016/REP-017).
- **REP-024** external calls use the pinned API/version the plan pinned; a capability used
  beyond the pinned docs is a finding.
- **REP-025** every accepted behaviour spec has its named test; the exact commands were run and
  pass; the tests fail without the change where applicable (with REP-007).
- **REP-026** every journey step is served by the delivered surfaces; no orphan surface.
- **REP-027** the identities recorded in the plan and the review agree; the named skills resolve.
- **REP-028** each delivered unit maps to its card and completion gate, and the gate's evidence
  is recorded; a completion gate that was never run is a fail.

If the approved plan predates the standard and is prose-only, the missing artifacts are recorded
against REP-020–REP-028 as `fail`/`unknown` — an old approval is not a sufficient specification,
and the slice returns to plan re-review rather than being accepted on prose.
```

Update step 4 "Look specifically for what a plan review cannot see" with:
- "a file or module not declared in the approved file structure/module map"
- "a schema/migration drift from the approved entity schema, or a missing rollback"
- "a delivered flow or failure path that differs from the approved logic/diagrams, or a stale diagram"
- "an acceptance test that does not exist, does not fail without the change, or a command that was never run"
- "an unserved journey step or an orphan surface"
- "a completion gate that was not executed, or evidence that is not recorded"

And to "What this skill may not do": "Treat an old prose-only approval as a sufficient specification, or pass a delivery whose approved plan lacks the standard artifacts (REP-018–REP-029)."

Update `agents/repository-reviewer.md` "What you decide" with a new group:
- the plan is a buildable specification package: `npm run plan:check` passes, the manifest carries research/schemas/design/behaviourSpecs/journeyMap/skills/taskGates/citationAppendix/relatedBoard, and none of REP-018–REP-029 is missing or merely asserted
- research provenance (index, 7 artifacts, `R-nn` rows resolved and used by schemas/operations/requirements)
- entity schemas justified by research entries and engine-validated, with migration and rollback
- logic/workflow modelling and machine-renderable Mermaid diagrams per key workflow
- concrete file structure/module map and approved-root/parameter/credential path contract
- pinned external/Harness API docs and internal contracts; verified capabilities
- behaviour-spec → acceptance-test/command mapping, journey map, skills resolution, task-gate coverage
- executed, reconcilable citation verification appendix (sample re-run)

### 4.7 What the review gate still cannot prove (stays with the reviewer or process)

| Property | Automated gate/review status |
|---|---|
| The engine validation was really run | gate checks command/status/evidence path; the reviewer re-runs the command or samples its citation row |
| A citation's recorded output is truthful | gate parses the table and reconciles counts; the reviewer re-runs a sample (REP-029) |
| Diagrams actually render | structural check only (keyword/fence/id); no renderer/Mermaid dependency is added (D7) |
| Research URLs/pins still describe the page | gate checks URL/pin/date fields and local capture existence; the reviewer checks the pinned excerpt supports the capability |
| Journey completeness / orphan surfaces | gate checks each step's evidence resolves; the reviewer cross-checks the module map and operations for orphans (REP-026) |
| Requirement trace is semantically right | gate checks `REQ-nnn` tokens are covered and referenced; the reviewer judges the mapping (REP-023/025) |
| Author ≠ reviewer ≠ repairer | REP-011/REP-012/REP-015 + recorded identities; the gate only enforces the checklist verdict |
| Contract-first order in the work breakdown | REP-003 + REP-024; the gate checks files exist/parse and are referenced, not step ordering |
| Board cards exist with those ids | gate string-matches `taskGates[].boardTaskId` with `relatedBoard.taskIds`; the reviewer checks the board/cards and their gates (REP-028) |
| Plugin/catalog skills are registered | gate checks repo `SKILL.md` files; the reviewer checks plugin/catalog skills via `review_gate_contract`/`pm_skills`/the skill catalog (REP-027) |
| Identities/role separation | REP-011/012/015 are already blocker items; enforced by review records, not by the manifest gate |

---

## 5. Process availability: making `planning-runbook` and `schema-first` visible and loaded

### 5.1 Current state (facts, §1.1)

- The repo skill loader root `.dsh/skills/` holds only `cloudflare-deploy-access` and `critical-security-audit`; both are in this session's skill catalog, so a repo `.dsh/skills/<name>/SKILL.md` **is** visible to agents in this workspace.
- The review-gate plugin registers its own four skills from its `skills/*/SKILL.md` (`plan-review`, `completed-work-review`, `chatgpt-plugin-marketplace`, `local-review-team`); those are in the catalog too.
- `planning-runbook` and `schema-first` are **not** in this session's skill catalog. `schema-first-api` is a different (HETIBANK API) skill.
- `pm_skills` indexes `.project-office/skills`, `.harness/skills`, `.dsh/skills`, `<dataDir>/skills` and registered skills, first-wins; it is a discovery/index aid only and does not inject a skill into the model context.
- `dependency-hygiene` (and other project-office process skills) sit in another workspace's `.project-office/skills`; the same gap class applies if the owner wants them authoritative here.

### 5.2 Options

| Option | Mechanism | Visibility to agents here | Cost / risk | Verdict |
|---|---|---|---|---|
| **A. Adopt into the repo loader root `.dsh/skills/`** | Add `.dsh/skills/planning-runbook/SKILL.md` and `.dsh/skills/schema-first/SKILL.md` as repo-owned, adapted copies of the canonical skills, pinned in their header (source, version/revision, read date, "adapted for this repo; canonical source is X"). Update `docs/APPLICATION_STRUCTURE.md` §2 `.dsh/skills/` purpose and `plans/README.md`. | **Yes** — native loader root (proven by the two repo skills) and `pm_skills`; `skills[].source:"repo"` + `path` becomes gate-checkable. | Two copies can drift from canonical; needs owner copy/link decision and attribution; must strip HETIBANK-only references and keep this repo's approved route (vault/credential refs, no file reads). Effort S–M. | **Recommended** (D1). |
| **B. Bind by reference only** | `plans/README.md` + `plan-review` SKILL say the canonical runbook/schema-first are binding and cite their source + revision; agents must fetch/read them on demand. | No automatic visibility; depends on the agent locating another workspace; `skills[]` cannot resolve a repo path (plugin/external pin only). | Keeps H1 visibility hole; not sufficient alone. | Use **with A**, not instead. |
| **C. Register through a DSH plugin (`registerSkills`)** | Ship the canonical skills inside a plugin bundle (e.g. a process-skills/review-gate bundle) so the catalog lists them; no repo copy. | Yes, when that plugin is installed/linked in the profile. | Plugin packaging + release + profile linking (host/owner territory; profile links are already an owner/host finding under REP-017); canonical `planning-runbook` is UNLICENSED/unclear packaging. | Owner alternative if A is rejected; not first choice. |
| **D. Board/process gate only** | Require the `planning-runbook` skill in the runbook assignment / task card / `pm_skills action=index`; plan-review checks `skills[]` resolution. | No visibility; advisory. | Does not fix H1 alone. | Reinforcement only. |
| **E. Put under repo `.project-office/skills/`** | Discovered by `pm_skills` (first root) only. | Not proven for the native DSH loader; `pm_skills` is advisory. | Weaker than A; only if the owner does not want `.dsh/skills/` growth. | Not recommended. |

### 5.3 Recommended combination

1. **Adopt** `planning-runbook` + `schema-first` into `.dsh/skills/` (option A), adapted and pinned; keep a one-line provenance header in each SKILL.md (canonical source, version/revision, read date, adaptation note). Owner decision D13; no live edit here.
2. **Reference** them from `plan-review` (procedure step on independence/skills) and from the plan standard (`plans/README.md` "Planning authority"), so a reviewer verifies the plan's `skills[]` entries resolve and the planner's skills are the canonical ones.
3. **Gate the plan**: `skills[]` requires `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator` entries; repo paths must exist with matching frontmatter; plugin skills carry a version pin and are verified by the reviewer through the catalog. Thus a plan that names an unloaded skill fails REP-027 until the skills exist in the repo or plugin catalog.
4. **Process**: the planner's runbook assignment references the adopted skills; `pm_skills action=index` after adoption; optionally the same mechanism adopts `dependency-hygiene`/other canonical process skills if the owner wants them binding here.

After adoption, the two skills appear in the session catalog for every agent in this workspace (like `critical-security-audit`), and `skills[].source:"repo"` entries resolve. The gate cannot check the host catalog: plugin entries are reviewer-verified, repo entries are gate-verified.

---

## 6. Gap / enforcement matrix — what is enforced where

| Requirement / artefact | Manifest gate (`npm run plan:check`) | Plan review (checklist) | Completed-work review | Process / board |
|---|---|---|---|---|
| A1 research index, 7 artifacts, provenance rows, unknowns | indexPath/provenancePath/artifact existence + plan/index references; provenance row shape; `R-nn` ↔ `justification` / `usedBy` resolution; unknown recordedIn | REP-019 (truth, sufficiency, source→downstream mapping, open unknowns) | REP-008/REP-018 (claims still hold on the revision) | Planner/researcher roles; runbook PL-1; schema-first documentation gate |
| A2 entity schemas, migration, rollback, research justification | file exists/parses/under `spec/`; migration exists or declared; rollback present; justification ids resolve; `usedBy schema:` bi-directional; engine command ∈ allowed commands; status `passed` when approved; evidence exists | REP-020 (justification quality, engine really run, no interface before schema, sample column trace) | REP-020 (applied migration/schema matches approved; engine re-run) | Schema-first schema gate; independent schema reviewer (D6 role in skills) |
| A3 logic, workflows, failure paths | heading; workflow fields non-empty; workflow↔diagram links; plan references ids | REP-021 (modelled fully, invariants/failure modes tied to REQ/test) | REP-021 (code follows approved flows; no undocumented behaviour change) | Runbook PL-3 |
| A3 diagrams (Mermaid) | heading; ≥4 diagrams; kinds cover context/dataflow/sequence + state\|flowchart; file exists/extension/content keyword OR anchor heading + fenced block tagged `D-n`; plan references id/path | REP-022 (diagram content matches the actual logic; inventory matches) | REP-022 (still present/updated where behaviour changed) | Runbook PL-3; optional renderer check |
| A4 file structure, module map, parameter/credential sources | heading; fileStructure/moduleMap non-empty; approved-root containment; create absent / modify-delete exist; module resolves; parameterSource/credentialRefs equality; plan references paths | REP-023 + REP-016/REP-017/SEC-007 (structure conforms; responsibilities; requirements trace; no out-of-path/symlink) | REP-023 + REP-016/REP-017 (diff matches; undeclared file/symlink finding) | `docs/APPLICATION_STRUCTURE.md`; structure change control |
| A5 pinned API docs (external + Harness) | heading; external pins (url/versionPin/retrievedAt/path under `research/<slice>/pinned/`/capabilities) + existing local path; plan references path | REP-024 (pin supports the capability; no unnamed "the API supports it") | REP-024 (calls use the pinned version; excess is a finding) | Research 04-capabilities/05-qualification; read dates |
| A6 machine-readable interfaces | contract entries: path exists/parses, kind/extension match, plan references; ≥1 contract entry | REP-024 + REP-003 (contract-first order; contract fixes routes/fields/scopes/errors; route-table count matches) | REP-003/REP-007 (handlers implement frozen contract; coverage test) | Schema-first; contract change control |
| A7 behaviour specs + acceptance tests | heading; every plan `REQ-nnn` covered; spec fields non-empty; testRef resolves; command ∈ allowed commands; BS↔taskGate coverage; plan references ids | REP-025 (specs are testable; tests named; planned commands marked) | REP-025 + REP-007 (tests exist, fail without change, pass, commands run) | Runbook PL-3; REP-007 |
| A8 journey map | heading; stepId unique; servedBy evidence resolves; testRef resolves; plan references ids | REP-026 (every step served; no orphan surface; source cited) | REP-026 (delivered surfaces/operations match) | Runbook PL-4; journey source (runbook 02 / options plan) |
| A9 skills + role identities | heading; required roles covered; repo `SKILL.md` exists + frontmatter matches; plugin entries pinned; plan references names/paths | REP-027 + REP-011/012/013/015 (actual identities, independence, unresolved = blocking) | REP-027 + REP-011/012/014/015 (identities agree; release ≠ quality verdict) | Adoption of canonical skills (§5); review-gate roster; owner decisions |
| A10 task cards + completion gates | heading; taskGates fields non-empty; card/gate/board ids unique; board ids = relatedBoard.taskIds; BS coverage both ways; plan references ids | REP-028 (cards on board linked to goal; exact Pass/Fail/Evidence; no gate-less card) | REP-028 + REP-014 (gate executed with evidence; release authority separate) | `pm_task`; runbook PL-6/PL-7; board |
| A11 validation + citation appendix | heading; table header/5 cells/status values; no placeholder output; ≥1 VERIFIED; manifest counts reconcile | REP-029 + PL-8 sample re-run (claims reproduce; UNVERIFIED worded unresolved) | REP-001/REP-007 (completion commands run; evidence recorded); REP-029 remains the plan artifact | Runbook PL-9; session execution |
| A12 independent plan review | approved implementation needs a passing `planReview.resultPath`; `planReview.gate = plan-review`; optional checklistVersion/revision/reviewerIdentity shape | REP-018 + REP-011/012/015 + `plan-review` skill (repeatable checklist, sample re-run, max 3 revisions) | n/a (the plan approval is the input) | Runbook PL-8; Yellow Card after 3 fails; owner acceptance |
| T-800 structure/secrets/deployment (existing) | unchanged checks (three blocks, refs, paths, text scan) | REP-016/REP-017/SEC-007/SEC-008 + existing | same | `docs/APPLICATION_STRUCTURE.md`; audit remediation |

**Reading the matrix:** the manifest gate proves the package's *shape, presence, references and executable formats*; the plan review proves the *content is correct, complete and reproducible* against REP-018–REP-029; the completed-work review proves the *delivery matches the approved package*; process/board supplies what no file gate can (identities, board cards, owner authority, canonical skill adoption).

---

## 7. Open owner decisions

| ID | Decision | Options | Recommendation | Impact if different |
|---|---|---|---|---|
| **D1** | `schemaVersion` | (a) `"2.0"` single const, both manifests amended; (b) `enum ["1.0","2.0"]`, `"1.0"` only for `status:"superseded"`; (c) keep `"1.0"` | **(a)**; (b) only if untouched historical superseded manifests are required | (b) adds a legacy branch to gate + tests; (c) breaks version semantics |
| **D2** | New checklist bucket vs existing | (a) `REP-018`–`REP-029` in `repository_engineering_rule`; (b) new `plan_completeness` bucket + reviewer; (c) dedicated completeness reviewer via `owner_agent` override while keeping bucket | **(a)** now; optional (c) follow-up if one reviewer is too loaded | (b) touches checklist, gate-result schema enum, roster, agent spec, package files, docs, prompts, tests, version 1.4.0 (§4.1) |
| **D3** | Dependency-free JSON-Schema subset | (a) keep existing keyword set; uniqueness/cross-field/file checks imperative; (b) extend the validator with `uniqueItems`/`oneOf`/`maxLength`/etc. | **(a)** — no new keywords, validator untouched; gate stays dependency-free | (b) changes `assertSupportedSchema`, validator, probes, tests; not needed |
| **D4** | Adoption path | (a) atomic post-approval change: schema + gate + tests + both amended manifests/plans + checklist 1.1 + skills + plugin 1.3.0; (b) phased with a temporary legacy allowance | **(a)**; no `--legacy` bypass; the gate failing on an unamended manifest is the migration signal | (b) needs a time-boxed flag or allowlist and a second removal change |
| **D5** | Options/instruction profile | (a) `schemaVersion 2.0`, new blocks optional, legacy `apiDocs` allowed; (b) full standard for options too | **(a)** | (b) expands WS4's options-plan amendment and the gate's options checks |
| **D6** | `roles[]` in manifest and mirrored fields | (a) no `roles[]` (plan §15 + review records); keep `design.parameterSource`/`credentialRefs` mirrors with equality check; (b) add `roles[]` to the manifest; (c) drop mirrors and read existing blocks | **(a)**; mirrors cost two lines and catch drift | (b) adds a block + gate checks + WS4 edits; (c) removes duplicate fields but loses one explicit declaration point |
| **D7** | Diagram mode | (a) hybrid `anchor` (in-plan fenced block, template default) or `path` (file `.mmd`/`.mermaid`/`.md`), both gate-checked; (b) file-only for every diagram; (c) in-plan only | **(a)** matches WS1's template; (b) if the owner wants every diagram as a renderable source file | (b) makes `path` required in schema, drops anchor branch + template change; (c) removes diagram-file checks and `path` |
| **D8** | Pinned API docs local capture | (a) external/Harness docs need an existing local path under `research/<slice>/pinned/`; (b) URL + version only for external, local path only for Harness | **(a)** (WS1 D8) | (b) leaves capability claims unreadable offline and weakens the gate check |
| **D9** | Citation appendix format/counts | (a) 5-column table (Id/Claim/Command run/Real output or exit code/Status) with `total/verified/unverified/planned` reconciled; (b) counts only, no table reconciliation | **(a)** | (b) weaker gate; format drift goes undetected |
| **D10** | Completed-work applicability of the new items | (a) as listed in §4.2: 9 items apply to both; `REP-019`/`REP-024`/`REP-029` plan-only; (b) all 12 both; (c) plan-only for all 12 | **(a)** | (b) burdens every completed-work review with research/citation re-audit; (c) leaves delivery-vs-plan drift unchecked |
| **D11** | `boardTaskId` required per task gate | (a) required + set-equal to `relatedBoard.taskIds`; (b) optional until PL-7 cards exist | **(a)** — PL-7 says cards are created in planning; the gate failing before cards exist is the intended order | (b) weakens board↔plan agreement; cards can be missing silently |
| **D12** | Template home | (a) `docs/templates/plan-template.md` outside `plans/` (WS1 D7); (b) `plans/PLAN-TEMPLATE.md` + gate exemption | **(a)** — no gate exemption needed; this draft adds none | (b) adds an exemption to `planFile`/manifest pairing and tests |
| **D13** | Canonical skills adoption | (a) adopt `planning-runbook` + `schema-first` into `.dsh/skills/` (pinned copies) + reference from plan-review; (b) reference only; (c) plugin-registered; (d) repo-local standard only | **(a)** (§5.3); owner must approve the copy/link policy | (b)/(d) leave the H1 visibility gap; (c) needs a new plugin release/profile link |
| **D14** | Checklist/plugin versioning | checklist `schema_version "1.1"` (additive items; gate-result contract stays `1.0`); plugin `1.3.0`; docs counts 43→55 | as stated | if the owner wants a gate-result contract bump, old result files need regeneration anyway (required by strict completeness) |
| **D15** | Existing plans under the amended gate | (a) both manifests/plans amended by WS4 before adoption, then Phase 1 re-reviewed under the 55-item checklist; (b) grandfather old approved plans | **(a)** per quick plan; no invented provenance; T-792 hold unchanged | (b) leaves the gap open and old reviews failing strict completeness (REP-016/017/SEC-007/008 already missing) |
| **D16** | WS2 reconciliation (`02` landed after this draft) | (a) adopt WS2's richer shapes: `research{index, provenance, openQuestions, gates}`, `schemaRefs{entities, migrations, schemaGate}`, `pinnedApiDocs` separate, `CON-`/`DEC-`/`CAP-`/`ENT-`/`FLD-` provenance ids, `@prov`/`$comment`/`x-provenance` pointers; (b) adopt WS2 shapes but fold `pinnedApiDocs` into `apiDocs`; (c) keep this draft's compact pre-02 shapes and have WS2 align to them | **(a) or (b)** — WS2's register/status/pointer standard is the substantive research/schema rule; keep this draft's `REP-018`–`REP-029` ids (fold WS2 §8.2 clauses in), `schemaVersion "2.0"`, no new bucket, and the design/citation/skill/task-gate/journey checks. **§1.5 is the delta table and edit list.** | field/block renames touch §2.4–§2.6, §3.1–§3.8, REP-019/020/024, template §5–§7/§12 and WS4's manifests; owner choice on O-7 (`pinnedApiDocs` separate vs folded) and options minimum (D5) |

---

## 8. Adoption sequence, test plan and fixture

### 8.1 What must change together (post-approval, not this draft)

1. `spec/plan-manifest.schema.json` → §2.5; `scripts/plan-gate.mjs` → §3; `test/plan-gate-hardening.test.mjs` → §3.8; `plans/README.md` → WS1 §7; `plans/agency-foundation-phase1.plan.md` + manifest and `plans/users-groups-agency-plan.md` + manifest → WS4 (real artifacts or `MISSING`/`UNVERIFIED`, never invented); `docs/APPLICATION_STRUCTURE.md` → `.dsh/skills` entry, enforcement section, layout.
2. `.dsh/skills/planning-runbook/SKILL.md` + `.dsh/skills/schema-first/SKILL.md` (if D13 = a).
3. Review-gate plugin: `contracts/checklist.json` (1.1 + 12 items), `agents/repository-reviewer.md`, `skills/plan-review/SKILL.md`, `skills/completed-work-review/SKILL.md`, `package.json` 1.3.0, `index.js` header comment, `README.md`/`docs/DETAIL.md` counts, `test/gate.test.mjs`; `contracts/prompts.json` optional.
4. Re-run and record: the recorded `.review/gate-result-agency-foundation-phase1*.json` files are **not** hand-edited; a fresh independent plan review under checklist 1.1 and a fresh completed-work review (when the hold lifts) produce new records.

### 8.2 Test fixture tree (for `test/plan-gate-hardening.test.mjs`)

```text
<tmp>/scripts/plan-gate.mjs                      (copy of real gate)
<tmp>/spec/plan-manifest.schema.json             (copy of real schema)
<tmp>/plans/fixture.plan.md                      (fixturePlanText: headings, REQ-001, B-01, J-01, W1, D-1..D-4, appendix)
<tmp>/plans/fixture.manifest.json                (implementationManifest or optionsManifest)
<tmp>/docs/APPLICATION_STRUCTURE.md
<tmp>/settings/cloudflare.json
<tmp>/docs/fixture-plan/diagrams/d2-dataflow.mmd (or in-plan anchors; fixture uses anchors by default)
<tmp>/research/fixture-plan/research.md          (references provenance.json, 7 artifacts, U-01)
<tmp>/research/fixture-plan/provenance.json      (R-01..R-03: external + repo + usedBy requirement/schema/operation)
<tmp>/research/fixture-plan/01-landscape.md
<tmp>/research/fixture-plan/02-oss.md
<tmp>/research/fixture-plan/03-specs/openapi.yaml
<tmp>/research/fixture-plan/03-specs/schemas/thing.schema.json
<tmp>/research/fixture-plan/03-specs/arazzo.yaml
<tmp>/research/fixture-plan/04-capabilities.md
<tmp>/research/fixture-plan/05-qualification.md  (records U-01)
<tmp>/research/fixture-plan/pinned/example-api.md
<tmp>/spec/schemas/fixture-plan/thing.schema.json
<tmp>/spec/fixture-plan-api.json                 (contract entry; valid JSON)
<tmp>/services/account-service/migrations/0001_init.sql
<tmp>/services/account-service/src/index.js      (modify target)
<tmp>/services/account-service/test/thing.test.mjs
<tmp>/services/account-service/VALIDATION.md     (engine validation evidence)
<tmp>/services/account-service/deploy/README.md  (existing tooling dir fixture)
<tmp>/.dsh/skills/planning-runbook/SKILL.md      (frontmatter name: planning-runbook)
<tmp>/.dsh/skills/schema-first/SKILL.md          (frontmatter name: schema-first)
<tmp>/.dsh/skills/cloudflare-deploy-access/SKILL.md
```

The fixture manifest blocks match this tree (`schemas.entities[0].schemaPath` → `spec/schemas/fixture-plan/thing.schema.json`, `migrationPath` → the migration, `testRef` → the test, `skills` paths → the three fixture SKILL.md files, `design.fileStructure` → modify `services/account-service/src/index.js` + create the test, `relatedBoard.taskIds` = `["T-1001"]`, `taskGates[0].boardTaskId` = `T-1001`, `citationAppendix` counts match the plan table). Negative tests mutate one thing at a time.

### 8.3 Commands to run after implementation (expected results)

| Command | Expected |
|---|---|
| `node --test test/plan-gate-hardening.test.mjs` | all updated + new tests pass |
| `node --test <review-gate plugin>/test/gate.test.mjs` | plugin suite passes with 55 items, 12 new blockers, dispatch/merge/strict checks |
| `npm run plan:check` | PASS for every amended plan (1 PASS line per manifest) |
| `npm run check` | syntax + verify + plan gate + security `--gate` PASS |
| `node scripts/security-structure-check.mjs --gate` | no workspace-blocking findings; owner/host items reported separately (vault/profile links unchanged) |
| `node --test scripts/security-structure-check.test.mjs` | scanner tests pass |
| `pm_skills action=index` then `pm_skills action=search query=planning-runbook` / `schema-first` | both indexed after adoption (advisory index) |
| `review_gate_contract section=checklist includeStatements=true` | total 55; `REP-018`–`REP-029` present with bucket `repository_engineering_rule` |
| fresh plan review (`review_gate_record` + `review_gate_check --require-review-type plan`) | all 35 plan blockers present; pass only with zero blocking failures; policy items routed as signoff |
| fresh completed-work review (`--require-review-type completed_work`) | all 39 completed-work blockers present; pass only with zero blocking failures |

---

## 9. Draft verification and hygiene

- **Draft only:** only `docs/plan-redefinition/03-enforcement-amendments.draft.md` was written. No live file in `plans/`, `spec/`, `scripts/`, `test/`, `.dsh/skills/`, `settings/` or the review-gate plugin was edited; no board state was changed by this draft.
- **Schema draft checked without applying it:** the JSON Schema block in §2.5 and the checklist item array in §4.2 parse as valid JSON; the schema was run through a copy of the gate's dependency-free validator logic (same keyword set and anyOf/if-then-else handling) with a stand-in options probe, a stand-in v2 implementation probe and 50+ negative probes — valid probes accepted, missing blocks / legacy apiDocs on an implementation plan / drive-letter paths / bad diagram type / bad justification / bad citation counts rejected at the expected paths. This is a design check only; the real assertions are the post-approval tests in §3.8.
- **Security hygiene:** this draft contains no secret values, no drive-letter absolute Windows paths and no forbidden secret-file names; all references are repository-relative or symbolic. The workspace security scanner (`node scripts/security-structure-check.mjs --gate --json`) was run after writing: exit 0, `RESULT: PASS`, workspace-blocking findings 0, **0 findings in this file**, owner/host items 15 (unchanged: vault not initialized and profile link edges, neither caused by this draft).
- **No invented provenance:** where the existing plans lack research pointers, diagrams, entity schemas, pinned docs or executed citations, this draft describes the enforcement, not the content; WS4's amendments must mark those gaps `MISSING` / `UNVERIFIED` with real files produced, never asserted.

*Prepared for owner review. Nothing in this draft is applied. Open questions: §7 (D1–D16), especially WS2 reconciliation (D16), the new-bucket question (D2), diagram mode (D7), and canonical skill adoption (D13).*
