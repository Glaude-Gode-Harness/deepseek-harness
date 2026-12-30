---
name: planning-runbook
description: Enter the Planning Runbook (Loop 1) — research, schema-first data contracts, testable specifications, journey map, skills, completion gates and task cards, then an independent plan review recorded against the repository review-gate checklist (REP-018–REP-029). Maximum three revisions. Gate PL. No code is written until PL passes.
when_to_use: Every time a plan is produced, repaired or re-reviewed in this repository, and before any code is written for a slice.
whenToUse: Every time a plan is produced, repaired or re-reviewed in this repository, and before any code is written for a slice.
---

# Planning Runbook (Loop 1) — adopted copy for this repository

**This is a pinned, adapted copy of the canonical planning-runbook entry skill and its procedure.** The canonical source lives in the V2 governance repo: `docs/governance/runbooks/03-planning-runbook.md` (runbook version `1.0.0`, gate **PL**, `revision_limit: 3`) and `.project-office/skills/planning-runbook/SKILL.md`. The pin and adaptation note are in the footer.

**In this repository the normative standard is [`docs/PLAN_STANDARD.md`](../../../docs/PLAN_STANDARD.md)** — the definition of a plan, the 12-artefact matrix A1–A12, the required manifest blocks and the role/independence/revision rules — with the gate summary in [`plans/README.md`](../../../plans/README.md) and the fill-in template at [`docs/templates/plan-template.md`](../../../docs/templates/plan-template.md). This skill is the entry point; where the canonical runbook and this repository's adopted standard differ in paths or manifest field names, the repository standard wins and the canonical loop (PL-1…PL-9) is unchanged.

## The loop

```
Research ─► Planning ─► Plan Review ──pass──► build (Loop 2)
                 ▲            │
                 └──fail──────┘   (max 3 revisions, then Yellow Card)
```

**No code is written until the plan review records `pass`.** A plan that has not passed is a proposal, and code written against a proposal is a defect even when the code is correct.

## Roles and independence

| Step | Role | Produces | Independence |
|---|---|---|---|
| Research | Researcher | `research/<slice>/` bundle and index (`research.md`) | must not be the planner of the same plan, nor the schema-gate reviewer of the schema they produced |
| Planning | Planner / author | `plans/<slice>.plan.md`, `plans/<slice>.manifest.json`, schemas, task cards, completion gates, citation appendix | must not be the plan reviewer of the exact candidate |
| Plan Review | Independent plan reviewers | recorded gate result at `.review/gate-result-<planId>.json` | must not be the author or the repairer; identities recorded (REP-011, REP-012) |
| Gate lead | Coordinator | merges returns, records/validates the result, keeps the revision log | may be the author, but authors no reviewer verdict |
| Owner | Final acceptor | accepts work as done, approves exceptions and accepted risks | `human:<name>` in the plan header and owner decisions |

Role labels on one identity are not independence. Record **actual identities** (agent/task name, DSH session id, or `human:<name>`) in the plan's roles table (§15) and in the review records; there is no top-level `roles[]` block in the manifest.

## Procedure — aim for the artefacts, then pass the independent review

The procedure follows the canonical PL-1…PL-9 order. The artefact ids `A1`–`A12` are from `docs/PLAN_STANDARD.md`.

### PL-1 — Research (A1)

Research produces **artefacts, not prose**, under `research/<slice>/` (where `<slice>` is the manifest `planId`):

- the index `research/<slice>/research.md` — slice, plan id, researcher identity, date; artefact list with paths; source register; provenance entries by id; schema-derivation map; capability summary; open questions; "safe to plan / explicitly still unknown"; rejected options; evidence index;
- the provenance register `research/<slice>/provenance.json` — the machine-readable mirror of the index; every entry has a stable id, a falsifiable claim, status, a source with URL or repo path **plus version/commit pin and UTC read date**, a locator, an evidence reference and downstream pointers;
- open questions (`open-questions.json` or inside the register) — every `UNVERIFIED`/`MISSING` item with the probe that answers it;
- the research bundle (`docs/PLAN_STANDARD.md` lists the 11 artefacts and when each applies): `01-landscape.md`, `02-oss.md`, `03-specs/openapi.yaml` (for slices with an HTTP API), `03-specs/schemas/*.json` (research-derived copies), `03-specs/arazzo.yaml` (for multi-step workflows), `04-capabilities.md`, `05-qualification.md`, and dated `sources/` snapshots for unversioned living docs;
- pinned local docs under `research/<slice>/pinned/` for every external or Harness API the plan relies on.

Required content (each must point at an artefact): existing coverage; constraints; real capabilities; open questions; rejected options. **A plan built on unverified capability is the defect that produces code that cannot run.** An unverified capability is recorded as an open unknown and is never stated as fact.

### PL-2 — Schema (A2)

Define the data contract before the interface. For every entity the work introduces or changes:

- record shape, fields, types, required/optional, enums, constraints;
- identity and keys;
- the migration and its rollback;
- the authoritative JSON Schema file path under `spec/schemas/<slice>/<entity>.schema.json` that proves it;
- the research entry id that justifies every table, column, key, constraint and index (no unjustified column is kept — extend the research first or remove it).

**No API, page or component is specified before its schema exists.** The schema is validated against a real engine and the engine's own command, output and evidence are recorded; an independent schema-gate reviewer checks the derivation (see the adopted `schema-first` skill).

### PL-3 — Specifications (A7)

For each unit of work, specify behaviour in testable terms: inputs, outputs, errors and boundary behaviour; the acceptance test that proves each behaviour (file + test name); and the exact command that runs it. Every `REQ-nnn` in the plan is covered by at least one behaviour spec, and every behaviour spec by at least one task gate. **A specification that cannot fail a test is not a specification.** Planned (not-yet-existing) test commands are marked and stay `UNVERIFIED (planned)` in the appendix until they run.

### PL-4 — Journey (A8)

Carry the customer/agent journey in scope into the plan. Map every journey step `J-nn` to the page, component, API operation or job that serves it, with evidence that resolves to a file, module or contract path. **Every step must be served; every surface must serve a step.** An orphan surface or an unserved step is a plan defect.

### PL-5 — Skills (A9)

Name the skills each role will load, and verify each resolves to a real `SKILL.md` on disk (repo-relative path with matching frontmatter `name:`) or a verified plugin/catalog entry with a version pin. **A skill named that does not exist is `reference unresolved` and blocks the plan.** Record the resolution in the manifest `skills[]` (at least the six required roles: `planner`, `builder`, `plan-reviewer`, `completed-work-reviewer`, `gate-lead`, `release-operator`).

### PL-6 — Completion gates (A10)

For every task card, state its completion gate:

| Field | Meaning |
|---|---|
| Gate id | a stable id, e.g. `GATE-01` |
| Reads | the artifact or command the gate inspects |
| Pass | the exact condition that means pass |
| Fail | the exact condition that means fail |
| Evidence | what is recorded when it runs |

**A task with no completion gate cannot be closed, so it must not be created.** "Tests pass" is not a Pass condition; name the command, the expected exit code and the assertions.

### PL-7 — Task cards (A10)

Create the cards on the board with `pm_task action=create`: one card per unit of work, each linked to the goal, each carrying its completion gate and evidence requirement. Record the board task ids in the manifest `relatedBoard` (`goalId` + `taskIds`) and `taskGates[]` (`cardId`, `boardTaskId`, `gateId`, `reads`, `pass`, `fail`, `evidence`, `behaviourSpecIds[]`); `boardTaskId` is unique and set-equal to `relatedBoard.taskIds`.

### PL-8 — Plan Review (A12)

Dispatch an **independent** plan review (the review-gate `plan-review` skill and its checklist). The reviewer:

1. reads the plan package at a named revision (plan, manifest, research bundle, schemas, contracts, diagrams, tests, review records);
2. classifies and judges **every** checklist item whose `applies_to` includes `plan` — including the plan-completeness blockers **`REP-018`–`REP-029`** (research, schemas, logic, diagrams, file structure, pinned API docs and contracts, behaviour specs, journey, skills/identities, task gates, citation appendix, umbrella standard + gate pass);
3. records the gate result with `review_gate_record` and validates it with `review_gate_check` at the manifest `planReview.resultPath` (convention `.review/gate-result-<planId>.json`, mirrored to `.review/gate-result.json`).

Verdicts: **pass** → the plan is approved to build, Loop 1 is closed, Loop 2 may begin. **fail** → the planner repairs the plan and Loop 1 repeats from the failing step. **Third consecutive fail** → the gate lead raises the **Yellow Card** and the owner steers.

The reviewer must also:

- **Re-run a sample of the plan's citations.** Open the citation verification appendix (PL-9), pick a sample of its claims (including every claim that a gate/check/review passed), and execute them again. A plan with no appendix, a required artefact absent, or a sampled claim that does not reproduce its recorded result is `fail` / returned unreviewed — never approved on trust.
- **Never read or echo the value of a host secret/parameter file.** The reviewer may name a credential ref (`CLOUDFLARE_API_TOKEN` etc.), never print, quote or paste its value. A raw secret value echoed into review output is a defect in the review itself and fails the review.
- **Not be the author or the repairer.** One identity doing both is a fail regardless of the plan's quality.

Review procedure detail and the role rules are in `docs/PLAN_STANDARD.md`. The live review-gate checklist is authoritative for item wording; the repository's checklist 1.1 (55 items; plan-applicable 48 with 35 blockers; completed-work-applicable 45 with 39 blockers) takes effect once the DSH Host has restarted with the updated review-gate plugin.

### PL-9 — Citation verification (A11)

Every command, path, `file:line` reference and count a plan cites must be **executed or resolved in the session** before the plan is finalised, and the result recorded in a **citation verification appendix** inside the plan (`## 17. Validation, completion and citation verification` → `### Citation verification appendix` in the template). The appendix is a table with the columns:

| Id | Claim | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | the claim exactly as the plan states it | the command or resolution that tests it | the observed output or exit code, verbatim | `VERIFIED` / `UNVERIFIED` (`UNVERIFIED (planned)` for not-yet-runnable planned commands) |

Rules for the appendix:

- Every row records what **actually ran** and what **actually came back**. A remembered or assumed result is not a result.
- A claim that cannot be executed in the session — no network, a sandbox denial, a missing credential — is labelled `UNVERIFIED` with the reason and is worded as unresolved in the plan body. It is never stated as fact.
- A plan submitted without the appendix, or with a citation that does not resolve to a real path, command or line, is **returned unreviewed**. The reviewer does not review around a missing appendix.
- The manifest `citationAppendix` counts (`heading`, `total`, `verified`, `unverified`, `planned`) must agree with the plan's table.

## Revision policy

**Three revisions maximum.** Each revision records, in the plan's revision log:

- the revision number (1–3);
- the failing gate result path;
- what changed;
- why the change addresses the cause, not the symptom.

A fourth revision is `revision limit exceeded`. It is not attempted. A third consecutive fail raises the **Yellow Card**: the owner steers; if the owner cannot resolve it, the plan is discarded and the process (research brief, planning instruction, schema template or gate) is fixed before Loop 1 restarts.

## The Gate (PL)

| ID | Check | Fail means |
|---|---|---|
| PL-1 | Research index, provenance register and bundle with evidence; no unverified capability stated as fact | Blocked |
| PL-2 | Schema defined before interface; schema path exists; research-justified; engine-validated; migration + rollback | Blocked |
| PL-3 | Behaviour specified with a runnable acceptance test and exact command | Blocked |
| PL-4 | Every journey step served; every surface serves a step | Blocked |
| PL-5 | Every named skill resolves to a `SKILL.md` or verified plugin entry | Red Card |
| PL-6 | Every task has a completion gate with Reads / Pass / Fail / Evidence | Blocked |
| PL-7 | Cards created and linked to the goal; `boardTaskId` agrees with `relatedBoard` | Blocked |
| PL-8 | Independent plan review recorded `pass` | Blocked; loop repeats |
| PL-9 | Every citation executed and recorded in the appendix | Blocked |

**PASS** requires PL-1 … PL-9 all `pass`, with PL-8 recorded by a reviewer who authored and repaired none of the plan. The executable manifest/plan gate (`npm run plan:check`, also part of `npm run check`) enforces the machine-checkable part on `schemaVersion: "2.0"` manifests; the independent review enforces the judgement part.

## Red Cards

| Condition | Red Card |
|---|---|
| Code written before the plan review records `pass` | **loop inversion** |
| Plan with no research bundle / provenance | **unresearched plan** |
| API or page specified before its schema | **schema after interface** |
| A task card with no completion gate | **unclosable card** |
| The reviewer authored or repaired the plan | **no independent review** |
| A fourth revision attempted | **revision limit exceeded** |
| No citation appendix, or a citation that does not reproduce | **unexecuted claim** |

## What this runbook refuses

- Writing code before plan review records `pass`.
- A plan with no research artefact.
- An API or page specified before its schema.
- A specification with no acceptance test.
- A task card with no completion gate.
- A reviewer who authored or repaired the plan.
- A fourth revision.
- A plan whose citations were not executed (no PL-9 verification appendix).
- A citation to a path that does not resolve.
- Patching the plan to satisfy a reviewer without addressing the cause.

## Failure and rollback

A failed plan is repaired **in the plan**, never in the code — because no code exists yet. The repair targets the cause: a research gap is fixed by more research, a schema gap by a schema, a specification gap by a testable spec, a journey gap by the journey, a citation gap by executing the claim. After three failed revisions the Yellow Card is raised and the owner steers.

---

**Pin and adaptation note.** Adopted by owner decision D-8 of the plan-standard redefinition (P-27 / G-182 / T-803). Source: V2 governance repo at commit `b8844d6a041fba553e63104fd823e6e1b268da17` — `docs/governance/runbooks/03-planning-runbook.md` (runbook version `1.0.0`, gate PL, `revision_limit: 3`) and `.project-office/skills/planning-runbook/SKILL.md`. Adaptations for this repository: (a) the procedure is inlined here and every path is repository-relative (`docs/PLAN_STANDARD.md`, `plans/README.md`, `research/<slice>/`, `spec/schemas/<slice>/`, `plans/<slice>.plan.md`, `.review/gate-result-<planId>.json`); (b) the canonical open-questions/`record_unknown` and `research/<vertical>/` references are mapped to this repo's `research/<slice>/` bundle; (c) the review-gate checklist ids `REP-018`–`REP-029` and the 55-item counts are added; (d) the canonical secret-file name is neutralised to "host secret/parameter file" so the copy contains no secret-file reference; (e) the canonical text lives in the owner's V2 governance repo and is not edited by this copy. This copy must be re-pinned if the canonical runbook version changes.
