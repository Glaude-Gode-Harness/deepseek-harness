# Quick plan — close the plan-standard holes and redefine "plan"

**Status:** DRAFT for owner review — no live plan, standard, schema, gate or checklist is changed by this phase.
**Date:** 2026-12-29 UTC (2026-12-28 America/Los_Angeles)
**Board:** P-27 / goal G-182 / task T-801
**Author / coordinator:** lead (root agent). Amendment drafts are produced by a subagent team and handed to the owner for review.
**Predecessors:** T-800 remediation and the security/structure audit (`docs/audits/security-structure-audit-2026-12-29.md`, `docs/audits/watchdog-capability-audit-2026-12-29.md`). T-792 remains on security hold; this quick plan does not change that.

---

## 1. Why this plan exists

The owner reviewed the Phase 1 plan behavior and identified a process failure: a plan can pass plan review as **prose describing a hypothetical app** without containing the logic of how it works, diagrams, a concrete file structure, or schemas tied to their research sources. The plan-review gate has been checking process, repository and security wording — not whether the plan is a buildable, evidence-linked specification.

Today there is no single definition of "plan":

| Where | What it currently says | Is it enforced here? |
|---|---|---|
| Canonical Loop 1 runbook (V2 governance repo, `docs/governance/runbooks/03-planning-runbook.md`; entry skill `planning-runbook`) | Plan = passing Loop 1 artifact: research artifacts → schema (PL-2) → testable specifications (PL-3) → journey (PL-4) → skills (PL-5) → completion gates (PL-6) → task cards (PL-7) → independent plan review (PL-8) → citation verification appendix (PL-9); no code until PL passes | No — the runbook and `schema-first` skill are not loaded in this profile; the `pm_skills` index is advisory. |
| Schema-first skill (Harness skill library, `schema-first`) | Research with URLs/versions → documentation gate → schema justified by research entries → schema gate against a real engine → only then plan/code | No — same availability gap. |
| Review-gate `plan-review` skill (live) | "May this be built as written?" — a decision with evidence against the checklist; the checklist is the authority | Yes, procedurally — but the 43-item checklist has no item for logic/workflow, diagrams, schema provenance, pinned API docs, journey mapping or a citation appendix (REP-016 only requires the directory/parameter layout added in T-800). |
| Repo standard `plans/README.md` + `spec/plan-manifest.schema.json` + `scripts/plan-gate.mjs` | "A plan is one Markdown plan plus one matching manifest JSON"; required sections and manifest fields; manifest gate + plan review + completion validation | Yes — this is the definition that was actually applied to Phase 1. It is much thinner than the canonical runbook. |

**Result:** Phase 1's plan passed plan review (24 pass / 8 advisory policy / 0 blocking) and the completed-work review (28 pass / 4 advisory / 0 blocking) while missing research-provenance gates, a logic/workflow model, diagrams, a full file-structure/module map and schema justification. The checklist cannot require what it does not contain, and the plan standard never asked for it. That is the hole this plan closes.

---

## 2. Goal and success criteria

**Goal:** one explicit, enforced definition of a plan that makes a slice **reviewable and buildable without guessing**; close the holes in the plan standard, enforcement gates and the existing plans; produce drafts for owner review, then, on approval, adopt them and re-review Phase 1 under the new standard.

**Success criteria (for this phase — owner review package):**
1. A single normative definition of "plan" with its required artifacts, locations and evidence.
2. Draft amendments covering the plan standard/template, research and schema-provenance rules, enforcement (manifest schema, plan-gate, review-gate checklist/plan-review procedure), and the existing planning documents.
3. Drafts are written to `docs/plan-redefinition/*.draft.md`; no live `plans/`, `spec/`, `scripts/`, `.dsh/skills/` or review-gate file is modified before the owner reviews them.
4. Each draft amendment states what changes, why, the exact files/sections affected, evidence, and open owner decisions.
5. No invented provenance: where the existing plans lack real research pointers/diagrams/schemas, the draft marks the gap as **MISSING / UNVERIFIED** and proposes the concrete artifact instead of claiming it exists.
6. Security hygiene: drafts contain no secret values, no drive-letter absolute paths and no secret-file names (the workspace security scanner scans `docs/`).

**Success criteria (after owner approval — not part of this draft phase):**
- The definition and template are adopted in `plans/README.md` and a standard document/template; the manifest schema + plan-gate + review-gate checklist/plan-review skill enforce it; the canonical planning runbook and schema-first skill are made visible to agents (loaded/referenced).
- The amended plans pass the amended gates and an independent plan review; the Phase 1 delivery is re-reviewed under the new checklist; the board records the decisions.

---

## 3. Proposed definition of "plan" (draft for the team to refine)

> **A plan is an evidence-linked, buildable specification package for one slice — not prose about an intended application.** It is valid only when an independent reviewer can trace every requirement to a verified source, read the schema that proves every entity, follow the logic of how the system works through diagrams and failure paths, find the concrete file structure and parameter/credential source, and map every task to an acceptance test and completion gate — with all artefacts in the repository and every cited command/path executed in the session.

The plan package must contain (detail and exact paths are for WS1/WS2/WS3 to draft):

| # | Required artifact | Must contain / evidence | Draft owner |
|---|---|---|---|
| 1 | **Research index and provenance pointers** | `research/<slice>/research.md` index pointing to `01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml`, `03-specs/schemas/*.json`, `03-specs/arazzo.yaml`, `04-capabilities.md`, `05-qualification.md`; each capability/constraint has source URL/doc + version/commit + read date; open unknowns recorded | WS2 |
| 2 | **Schema-first data contracts** | For every entity: record shape, fields/types/required, identity/keys, migration + rollback; JSON Schema file path; every table/column/constraint cites the research entry that justifies it; schema validated against a real engine; no interface specified before its schema | WS2 |
| 3 | **Logic and how it works** | Component/context view, data and control flow, key sequence flows, state transitions, error/retry/expiry paths, invariants and failure modes; at least one machine-renderable diagram (e.g. Mermaid) per key workflow | WS1 / WS3 |
| 4 | **File structure and module map** | Repository-relative tree of files/modules to be created or changed; responsibility per module; mapping requirements → files; approved roots, parameter/config source (`settings/cloudflare.json` pattern) and credential references by name | WS1 |
| 5 | **Pinned API docs and capabilities** | Every external/Harness API the plan relies on pinned by URL + version/commit + local doc path; capability claims verified (no unnamed "the API supports it"); Harness API docs pinned and visible to agents | WS2 |
| 6 | **Machine-readable interfaces** | OpenAPI 3.1 / Arazzo / JSON Schema / message schemas under `spec/`, contract-first before handlers; linked from plan + manifest | WS2 |
| 7 | **Behaviour specifications and acceptance tests** | For every unit: inputs, outputs, errors, boundary behaviour, acceptance test, exact command that runs it | WS1 |
| 8 | **Journey map** | Each customer/agent journey step mapped to the page/component/API/job that serves it; no orphan surface, no unserved step | WS1 |
| 9 | **Skills and role identities** | Skills each role loads, each resolving to a real `SKILL.md`; identities for owner, planner, builder, independent reviewers, gate lead, release operator | WS1 |
| 10 | **Task cards and completion gates** | One card per unit of work, linked to the goal; each carries completion-gate id, reads, pass, fail, evidence | WS1 |
| 11 | **Validation, completion gates and citation verification appendix** | Validation + completion commands/checks/evidence; every command, path, `file:line` and count the plan cites has an executed-command row with real output/exit code and status `VERIFIED`/`UNVERIFIED` | WS1 / WS3 |
| 12 | **Independent plan review under the amended checklist** | Reviewer is not author/repairer; every applicable blocker is checked; missing/contradicted artifacts fail the review; no code until pass; max three revisions then Yellow Card | WS3 |

**What is NOT a plan:** a prose description of a hypothetical app; a requirements list with no schema/logic/file structure; a manifest with links; a plan whose research, schemas or citations are asserted but not present; a plan that cannot fail an acceptance test.

---

## 4. Holes to fix (mapped to workstreams)

| Hole | Today | Fix | WS |
|---|---|---|---|
| H1 No single definition; canonical Loop 1 runbook and schema-first not loaded/enforced | `plan-review` is checklist-procedural; repo standard is thin; canonical skills are advisory/not in DSH loader | Normative definition + template; adopt/cite the canonical runbook + schema-first; update `plans/README.md`; make skills visible to agents | WS1, WS2 |
| H2 Research is not a gated artifact with provenance pointers | Research notes exist in `research/` but no required index/source→schema pointer set | Required research index and artifacts with URL/version/commit provenance before planning | WS2 |
| H3 Schema not derived from research; no justification per constraint | Only an API OpenAPI contract is required; data model is prose/tables | Schema-first gate: JSON Schema files, justification comments, engine-validated, migration+rollback | WS2 |
| H4 No logic model or diagrams | Plan explains behavior in prose | Required component/data-flow/sequence/state/error-path model + Mermaid diagrams | WS1 |
| H5 File structure/module responsibilities incomplete | Only a directory layout map was added in T-800 manifest; no module map or requirements→file trace | Detailed repo-relative file tree, module responsibilities, config/parameter/credential source mapping | WS1 |
| H6 External/Harness API docs not pinned/verified | `apiDocs` lists URLs/paths; no version/commit requirement | Pinned docs + capability verification rules; Harness docs pinned and discoverable | WS2 |
| H7 No behaviour-spec acceptance-test mapping, journey map, skills resolution or per-task completion gates in the plan standard | Checklist lacks these for plans | Required sections + manifest fields + checklist items | WS1, WS3 |
| H8 No citation verification appendix (executed claims) | No requirement | PL-9-style verification appendix with real command output/exit code | WS3 |
| H9 Review checklist cannot block missing design/schema/provenance | 43 items; no logic/diagram/schema-provenance/design-completeness item | New blocker checklist items + plan-review skill procedure + manifest/gate enforcement | WS3 |
| H10 Existing plans do not conform | Phase 1 plan + options plan lack the new sections/pointers/diagrams/schema refs | Draft amendments to the Agency Foundation Phase 1 plan + manifest; note for options plan; `plans/README.md` stale admin-key wording fixed in draft | WS4 |

---

## 5. Workstreams and subagent team (drafts only)

All draft files live under `docs/plan-redefinition/`. **No live edits** to `plans/`, `spec/`, `scripts/`, `.dsh/skills/`, `.dsh/skills/critical-security-audit`, `settings/`, the review-gate plugin or any deployed resource until the owner reviews and approves. Drafts must not include drive-letter absolute paths or secret-file names.

| WS | Agent (subagent) | Deliverable file(s) | Must cover |
|---|---|---|---|
| WS1 | `plan-definition-agent` | `01-plan-definition-and-template.draft.md`; `plan-template.draft.md` | Normative definition; required artifacts table with MUST/SHOULD and acceptance evidence; a fill-in plan template (research index, schema refs, logic + Mermaid diagrams, file structure/module map, pinned APIs, behaviour specs, journey, skills, task cards/completion gates, validation + citation appendix); draft amendments to `plans/README.md` (including removing the stale admin-key wording); who owns what; how the canonical runbook + schema-first skill are adopted/referenced |
| WS2 | `research-schema-agent` | `02-research-and-schema-provenance.draft.md` | Research artifact bundle + index format; provenance pointer rules (claim → source URL/doc + version/commit + read date + downstream schema/API path); required research artifacts and locations; schema-first sequence and gates (documentation gate, schema justification, engine validation, migration/rollback); capability verification; pinned Harness API docs; concrete JSON-Schema/manifest field additions for research + schema refs; what to do about the existing `research/` notes and Phase 1 contracts |
| WS3 | `enforcement-agent` | `03-enforcement-amendments.draft.md` | Exact draft amendments to `spec/plan-manifest.schema.json` (downstream of WS1/WS2: required fields/blocks for implementation plans; research pointers, design/logic/diagram/file-structure artifacts, schema refs, pinned apiDocs, behaviour specs, journey, skills, task gates, citation appendix), `scripts/plan-gate.mjs` checks, the review-gate checklist (new blocker items and any bucket/schema implications), the plan-review and completed-work-review skills/procedure, and how to make the canonical runbooks/skills available to agents. Include draft JSON snippets and exact checklist item text; owner decisions listed. No live edits. |
| WS4 | `plan-amendment-agent` | `04-amendment-agency-foundation-plan.draft.md`; `04-amendment-users-groups-plan.draft.md` | Draft amendments to the Agency Foundation Phase 1 plan + manifest to conform to the new definition: research index/provenance pointing at real existing artifacts (verified, not invented), schema/contract refs, logic + Mermaid workflow diagrams, concrete file structure/module map, pinned API docs, behaviour-spec/acceptance-test matrix, journey map, skills resolution, task cards/completion gates, citation verification appendix with real executed commands; flag every gap as MISSING/UNVERIFIED. Note for the options plan whether/what applies. Do not edit live plans. |
| — | lead | `05-owner-review-summary.md` | Compile the four drafts, list decisions/open questions for the owner, outline the post-approval implementation steps and gates. |

**Ordering/coordination:** WS1 and WS2 define the definition and artifact rules; WS3 expresses them as enforcement; WS4 amends the plans against them. Agents may start in parallel, but WS3 and WS4 should read WS1/WS2 drafts as they land (shared filesystem) and flag any inconsistency. The lead reconciles.

---

## 6. Constraints and guardrails

- **Drafts only.** No live changes to `plans/`, `spec/`, `scripts/`, `.dsh/skills/`, settings/profile, the review-gate plugin, the dependency-hygiene plugin or deployed Cloudflare resources. No code implementation. No re-running deployment or messaging.
- **Owner review.** The owner reviews the quick plan + all draft amendments; nothing is adopted until the owner approves. Accepted decisions 9.x, the contract `spec/account-service-api.json` and active security hold on T-792 are not changed.
- **Evidence first.** Use real paths/facts; if a cited research source, schema, diagram or command does not exist, say MISSING/UNVERIFIED and propose what must be produced. Do not invent provenance.
- **Security:** no secret values; no drive-letter absolute paths or forbidden secret-file names in the drafts under `docs/`; do not read any secret file or credential value.
- **Scope:** this plan is about the definition of a plan, the plan authoring standard/template, plan-review enforcement, and amendments to the current planning documents. It does not reopen the Phase 1 product decisions or the T-800 remediation (which continues separately, as does vault enablement).
- **Tooling constraints:** the repo has one runtime dependency; the plan gate must remain dependency-free. The manifest/gate/checklist amendments in WS3 are drafts; tests/gates are written only in the post-approval implementation phase.

---

## 7. Owner review checkpoints

1. **Now:** owner reviews `docs/plan-redefinition/00-quick-plan.md` (this file) and the four draft sets; gives feedback or approval.
2. **On approval:** implement the adopted amendments to the standard/template/schema/gate/checklist/skills; run `npm run check`, `npm run plan:check`, the plan-gate hardening tests, the review-gate plugin tests and the security scanner; record results and a completed-work review.
3. **Then:** amend the Agency Foundation Phase 1 plan + manifest against the new standard; re-review it under the amended checklist; re-plan/re-review the Phase 1 delivery; decide T-792 acceptance (still on security hold until then); update knowledge/board.

## 8. Open decisions for the owner (to confirm in review)

- Adopt the canonical Loop 1 planning runbook + schema-first skill as binding here (and make them visible/loaded to agents), or keep a repo-local standard that cites them?
- Where do research artifacts live: `research/<slice>/` only, or also `plans/<slice>/research/`? Exact index path and required files.
- Which manifest schema version bump / field set (research, design, schemaRefs, specs, journey, skills, taskGates, citationAppendix, pinnedApiDocs, implementation structure, security/deployment blocks)?
- Do options/decision plans (`users-groups-agency-plan.md`) follow the full standard, or a lighter subset?
- New review-gate bucket for plan-completeness/design, or add items to existing buckets (`repository_engineering_rule` / `security_review_criterion`)? This affects the review-gate plugin authority.
- Adopting the canonical skills into the DSH loader root (copy/link policy) — owner decision.

---

*Prepared for owner review. Live files are unchanged; the draft amendments are in `docs/plan-redefinition/`. The vault-enablement work from T-800 is queued on the owner's Host restart and is not part of this plan.*
