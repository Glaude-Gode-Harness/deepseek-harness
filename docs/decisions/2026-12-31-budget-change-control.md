# Budget Change Control v1 — source-grounded method and record format

- **Recorded:** 2026-12-31 (America/Los_Angeles).
- **Status:** **PROPOSED — owner approval required.** No budget change is approved or in force. This document proposes the *method*, *source-of-proof requirements*, and *format* for any future budget change; it does not approve any ladder, value, pricing, or enforcement change.
- **Authority:** The owner is the only approver. This record is an agent proposal routed for an owner decision in the Watchdog review artifact and the paired `aios.project-update/1` artifact ([2026-12-31-P-22-04.json](../updates/2026-12-31-P-22-04.json)). A chat message is direction, not approval. An agent may not accept its own artifact.
- **Board:** P-22 / G-206 / T-903.
- **Owner direction this answer is built on:** *"The goal of the system is to have parity and that only comes from the budgets lining up with the reality. So the budgets being in line with the workflow and expected costs is critical. Thats why budgets need a source of proof for justification."* (owner, 2026-12-31)
- **Related:** [budget audit report](../../research/budget-audit/audit-report.md); [pricing model](../../research/budget-audit/pricing-model.json); [budget audit proposal](2026-12-30-budget-pricing-audit-proposal.md); [FlowGate in place](2026-12-30-flowgate-in-place-owner-direction.md); [approved governance adoption](2026-12-30-approved-governance-adoption.md); [Watchdog review artifacts](2026-12-30-watchdog-review-artifacts.md); [project update standard](../PROJECT_UPDATES.md); [proposed schema](../../spec/schemas/budget-change/budget-change.schema.json).

## 1. Why this artifact exists

On 2026-12-31 an agent applied the auditor's **proposed** D-BUDGET-01 token ladder (`600,000 / 2,000,000 / 6,000,000 / 15,000,000`) to `.flowgate/config.yaml` for the pinned `aios-base` test account after the owner asked to configure budgets. The owner challenged the ladder. It had not been approved, and more importantly it did not meet the standard the owner then stated: **a budget must line up with the workflow and expected costs and carry a source of proof.**

The change was reverted before this artifact was drafted:

- `.flowgate/config.yaml` current SHA-256 equals the pre-change backup SHA-256: `087bdda3fc3fdb756e3c3885e4dfd0c32ccd2cc44bdf7e2272125b4487b381da` (backup under `relay/_t903-backups/config.yaml.before`).
- Restored values: `low 200000 / medium 600000 / high 1200000 / ultra 2000000`.
- The pinned `aios-base` host was restarted after the revert and is listening on `127.0.0.1:56880`.
- A-001's `status.json` and `.flowgate/state/ledger.jsonl` were not edited. Its frozen contract still carries the original 200k/600k/1.2M/2M snapshot.

### 1.1 Why the ladder was not a proof-backed budget

The telemetry audit is explicit about what it measured and what it did not. Reading it again shows why that ladder was far from a parity budget:

| Gap | What the research actually says | Source |
|---|---|---|
| Workflow is not measured | "No honest classification is possible from today's telemetry." The cache has no `work_kind`, `task_id`, `FlowGate change_id`, `project_id`, `container_id`, `agent_id`, `outcome` or `tier`; cwd/preset do not identify work. The six work kinds are a **proposed taxonomy** whose mapping is a hypothesis. | `audit-report.md` Q2 lines 44–48, 61 |
| Token budgets are not cost budgets | FlowGate counts **raw session-cumulative tokens including cacheRead**, with no bucket weighting, model price, USD or hourly clock. cacheRead is 98.78% of tokens but 47.44% of cost; the same token count can differ ~28–96× in cost. A-001's 396,164 tokens cost an estimated **$0.005–$0.027**. | `audit-report.md` Q1 lines 35–42; Q3 lines 65–80 |
| The low tier is anchored to one observed session | Low 600k is anchored to A-001 (396,164 tokens = 1.98× the old 200k; 1.5× headroom). Medium/high/ultra are session-size distribution estimates with "no labeled sessions"; the ladder is status **PROPOSAL**. | `audit-report.md` Q2 lines 50–59; Q3 lines 82–95; `pricing-model.json` `flowgate.recommendedBudgets.status` |
| Coverage is not expected-cost parity | The proposed ladder covers 105 / 340 / 997 / 1,821 sessions (4.37% / 14.14% / 41.47% / 75.75% of sessions); the median session is 7.38M tokens. Most changes in a typical session start already above the low/medium/high budgets because usage is session-cumulative. | `audit-report.md` Q1 line 35; Q3 lines 84–94 |
| The workflow-to-budget link is not measured | Bands and per-work-kind USD caps ($0.10/$0.25 for analysis, etc.) are proposed from session-size bands; the audit says per-work-kind cost is "proposed, not measured" and requires usage-event instrumentation and outcome labels. | `audit-report.md` Q2 lines 44–61; Q5; `pricing-model.json` `unknowns` |

The old ladder is therefore a **raw-token coverage heuristic**, not a parity budget. Setting it as the account's budgets would have hard-coded a workflow/cost mismatch. This is recorded as a failed example in the paired update artifact.

## 2. What "budget parity" means

A budget has **parity** only when all three hold:

1. **Grounded derivation.** Its value is computed by a reproducible method from measured units of the workflow it governs and the actual/expected cost of those units (not from an unlabeled raw-token distribution or a single anecdote).
2. **Declared operating point.** The record states the chosen coverage or pass rate, expected human interventions, expected cost per unit and expected cost at the budget edge, alternatives, and what the budget is *not* controlling.
3. **Verified against reality after apply.** Actual usage, cost and outcomes are measured on the same workflow basis over a declared window; the budget is `parity_verified` only when observed behavior stays within the declared tolerance. Drift starts a new budget-change record.

A budget that is not at parity is a guess. Guesses may be discussed in research; they may not be installed as enforced budgets.

## 3. Source grounding

| ID | Claim used by this proposal | Source | Locator | What it establishes |
|---|---|---|---|---|
| S1 | Status documents are replicas; owner-approved decision records are authority; an implementation claim must be checkable, not asserted. | [AGENTS.md](../../AGENTS.md) | lines 3–10 | An agent cannot treat its own recommendation or config edit as approved scope. |
| S2 | Every project update or owner decision is a validated `aios.project-update/1` JSON artifact plus rendered Markdown; prose-only updates fail; owner choices are recorded by `update:decide --by owner` or the owner route. | [PROJECT_UPDATES.md](../PROJECT_UPDATES.md); [update-artifact.mjs](../../scripts/update-artifact.mjs) | `PROJECT_UPDATES.md` lines 5–12, 38–48; validator/decide functions | The decision record has an approved structure and an owner-only decision path. |
| S3 | Watchdog Reviews is the owner decision surface for review artifacts; options require a blocker and a source; agent accept/decline/defer/comment is refused; an artifact supplements but never replaces the review gate or ledger. | [WATCHDOG.md](../WATCHDOG.md); [review artifacts decision](2026-12-30-watchdog-review-artifacts.md) | `WATCHDOG.md` lines 277–280; D-REVIEW-03..06 | Owner approval must be recorded through the owner route; an agent cannot self-approve. |
| S4 | FlowGate token budgets are raw-token, session-cumulative work-volume/human-checkpoint guards, not cost caps; contract snapshots freeze limits at creation and in-flight changes use the frozen snapshot; `config.yaml` affects new changes only; over-budget creates an RK and R-BUDGET denies while an open RK exists. | Pinned FlowGate 0.1.0 source, commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`; [.flowgate/README.md](../../.flowgate/README.md) | `src/core/store/config.ts:55`; `src/core/engine.ts:528–537, 2198–2216, 2858–2880`; `.flowgate/README.md` | A config change is not retroactive; in-flight records (A-001) must never be edited; the record must state effective scope and in-flight treatment. |
| S5 | The telemetry study measured 2,404 non-zero sessions over 62 days, 73.65B raw tokens, $920.12 at Flash peak list rates; cacheRead is 98.78% of tokens / 47.44% of cost; work-kind labels are absent; per-work-kind budgets are proposed, not measured. | [audit report](../../research/budget-audit/audit-report.md); [pricing model](../../research/budget-audit/pricing-model.json); [analyze.mjs](../../research/budget-audit/analyze.mjs); [analysis-output.json](../../research/budget-audit/analysis-output.json) | `audit-report.md` Q1–Q3, Q5; `pricing-model.json` `flowgate.recommendedBudgets.status`; analysis snapshot `2026-12-31T05:18:07.641Z` | A budget record must cite snapshot, extraction method, sample size, distribution, cost model, derivation and limitations; raw token totals alone cannot justify a cost-aligned budget. |
| S6 | D-BUDGET-01..16 are proposals, not applied; no pricing, budget, template, rewards or FlowGate configuration/code changes until the owner decides. | [budget audit proposal](2026-12-30-budget-pricing-audit-proposal.md); [P-22-03 updates](../updates/2026-12-30-P-22-03.json) | proposal lines 1–8, 57–80; `U-BUDGET-01..04` state `in-progress` | No budget value or method may be inferred from the audit alone; each budget change needs its own recorded owner decision and proof. |
| S7 | Use approved governance systems; map new mechanisms to adopted sources; do not create a bespoke parallel governance framework; new mechanisms need owner approval. | [approved governance adoption](2026-12-30-approved-governance-adoption.md) | D-GOV-04, D-GOV-07 | This proposal reuses the existing owner decision, review artifact, update artifact, plan/review gates and FlowGate constraints; it is not a new authority layer. No conformance claim is made. |
| S8 | Existing structured artifacts use a versioned schema, immutable evidence, digests and fail-closed verification. | [container artifact evolution](2026-12-30-container-artifact-evolution.md); [container-artifact.js](../../lib/container-artifact.js); [container-artifact-pipeline.json](../../settings/container-artifact-pipeline.json) | D-CONTAINER-19..24 and the immutable revision/digest chain | The budget record should be versioned, digest-bound, inspectable JSON with before/after values, proof, evidence and rollback, not prose. |
| S9 | FlowGate is in place and used now; the working part is used and findings are fixed as they surface. | [FlowGate in place](2026-12-30-flowgate-in-place-owner-direction.md) | D-FLOWGATE-01..06 | The method must work on the pinned test account now without waiting for a complete future product; it must preserve the frozen-contract and ledger boundaries. |
| S10 | Governance artifacts under `docs/updates/` and `docs/decisions/` are not review evidence; a change covered by them needs a fresh review at the current commit unless the decision is owner-approved. | [PROJECT_UPDATES.md](../PROJECT_UPDATES.md) | line 59 | Recording this proposal passes no review gate; approval, proof review and verification remain separate checkable steps. |
| S11 | Pricing/rewards have no cost linkage: template has zero references to token budgets, tokenUsage, FlowGate, usage_event, costUsd or inferenceCost; rewards gate readiness/quality/parallelism while pricing gates capacity; the free tier is uncapped and Boost can repeat. | `audit-report.md` Q4 lines 97–110; `template/server/governanceService.ts`; `template/data/governance-state.json` | F-BUDGET-08/10; D-BUDGET-06..10, 12–16 | A pricing/entitlement budget change needs expected-cost proof and a reward/cost boundary; it cannot be inferred from the token ladder. |

**Evidence boundary.** Sources S1–S11 are read from repository content or the pinned FlowGate 0.1.0 source. Telemetry figures are observed at the audit snapshot `2026-12-31T05:18:07.641Z` (aggregate output; no secret values or session content). Work-kind mapping, USD caps and the proposed ladder are proposals, not measured per-work-kind budgets. No conformance claim is made for AGAF/TRACE/AGF/AIOS.

## 4. Proposed method — Budget Change Control v1 (proof-gated)

### 4.1 Core rule

**No budget surface may be changed without an owner-approved `aios.budget-change/1` record carrying a complete source-of-proof bundle and a post-apply parity plan.** Agents may read, analyze, propose, draft records, run deterministic analyzers and request decisions; only the owner approves. The rule applies to every profile, including test accounts, experiments and "temporary" values.

### 4.2 Proof grades and what each can authorize

| Grade | Meaning | May authorize |
|---|---|---|
| `measured` | Workflow labels/units, observed costs and outcomes, reproducible derivation and parity plan are present. | A production or test budget change through the full method; parity must still be verified after apply. |
| `proxy-band` | Observed cost of unlabeled session-size bands; workflow mapping is a stated hypothesis; key labels missing. | Only a time-boxed, reversible **calibration experiment** explicitly approved by the owner with a waiver; no production/default budget, no parity claim, no enforcement claim beyond the experiment. |
| `unmeasured` | No qualifying cost/workflow evidence. | No budget change. Instrument first. |

An agent may not silently upgrade a grade. A record that says "proposed" but uses `proxy-band` cannot be presented as measured or approved.

### 4.3 Required source-of-proof bundle (P1–P8)

Every `aios.budget-change/1` record must contain `proof` with all of the following. Missing proof blocks the change.

| ID | Proof element | Required content | Required in schema field |
|---|---|---|---|
| P1 | Decision question | Which workflow(s), users/agents, stage, and system behavior the budget governs; what failure/harm it prevents; what a change would make true; what is explicitly not governed. | `proof.decisionQuestion` |
| P2 | Data provenance | Snapshot/observation time; sources; extraction method; deterministic analyzer command and output reference/digest; filters/inclusions; row/unit counts; known gaps and unknowns. No secrets, PII or session text. | `proof.dataProvenance` |
| P3 | Workflow mapping | Work-kind taxonomy; unit of work (change, task, session, agent-hour, upload, etc.); whether labels were actually present; labeling method; proxy basis if any; limitations. If labels are absent, `labelsPresent: false` and grade cannot be `measured`. | `proof.workflow` |
| P4 | Observed evidence | Distributions, counts, percentiles, bucket shares, cost per unit, outcomes, sample sizes, confidence; distinguish observed from inferred; handle outliers and include cache share; state what the sample represents. | `proof.observedEvidence[]` |
| P5 | Expected-cost model | Currency; rates and as-of date; cost formula; expected cost per unit; expected cost at budget edge; concurrency/idle/streaming/infrastructure assumptions where applicable; sensitivity to unknown rates. | `proof.expectedCostModel` |
| P6 | Budget derivation | How P4+P5 produce the chosen value; inputs; chosen value; coverage or expected pass rate; expected budget triggers/human interventions; alternatives considered; limitations. Show the arithmetic, not only a conclusion. | `proof.budgetDerivation` |
| P7 | Parity plan | Baseline measurements before apply; live measurements after apply; tolerance; observation window; drift trigger; rollback trigger; recalibration route. Name the data fields that must exist. If the required fields do not exist, the first change is instrumentation (for example D-BUDGET-11 `usage_event` labels), not a budget value. | `proof.parityPlan`, `parity` |
| P8 | Reproducibility | The analyzer command can be re-run to reproduce the cited numbers from the same snapshot; an independent reviewer reproduces the proof; the output digest matches; the record identifies what could not be reproduced. | `proof.dataProvenance.analyzerCommand`, `.analyzerOutputRef`, `.analyzerOutputDigest`; `verification.checks[]` |

**Rule for workflow budgets today:** the current session projection cache does not carry the work-kind/change/outcome labels the audit says are required, so no per-work-kind budget can honestly be graded `measured` yet. A parity-backed first change must therefore either (a) instrument the workflow/cost fields and produce measured proof, or (b) be an owner-approved reversible calibration experiment explicitly limited as `proxy-band` with no parity claim. Changing enforcement values from the old raw-token ladder alone is not an approved budget under this method.

### 4.4 Change classes and required gates

| Class | Examples | Required before apply | Required before parity/done |
|---|---|---|---|
| `config-value` | FlowGate `.flowgate/config.yaml` token values only | Board task; complete proof bundle; owner-approved Watchdog review artifact and matching `aios.project-update/1` decision; backup; declared verification. Plan review is optional unless the owner asks or it is not a pure value edit. | Apply only declared scope; proof reproduction; config load; new-change effective value; existing changes unchanged; parity measurement; owner acceptance. |
| `enforcement-code` | FlowGate retrigger/watermark fix, change-scoped delta, USD/BET guard, persisted buckets | Everything for `config-value`, plus an approved implementation plan through the repo plan-review gate, tests, and an independent completed-work review before done; one approved slice. | Tests, plan/review evidence, live pinned-host verification, parity measurement, fresh completed-work review, owner acceptance. |
| `pricing-policy` | Tier prices/allowances/overage/hard stops, free cap, Boost caps, rewards linkage, connected-hour envelope, local-worker posture | Board task; complete proof; owner policy decision; plan/review for any implementation code; expected cost and reward/cost boundary explicit. No placeholder price is applied as approved. | Approved policy values, implementation evidence, parity check against connected-hour and cost actuals; owner acceptance. |
| `schema-or-contract` | `aios.budget-change/1`, `usage_event`, budget contract fields | Schema-first research; owner approval of format/contract change; version bump; plan review; migration/rollback and compatibility evidence. | Schema/gate tests, independent review, parity fields instantiated, owner acceptance. |

Mixed proposals take the strictest class. Splitting an instrumentation change from a value change is allowed, but each approved record names its exact surface; one cannot be used to smuggle the other.

### 4.5 Required steps

| Step | Action | Gate / evidence |
|---|---|---|
| R0 — Intake | Create or claim a PM board task under the owning goal; record project/goal/task IDs in the record. | Board readback; no work before task. |
| R1 — Ground | Gather sources; produce a reproducible proof bundle with P1–P8. Label grade honestly; state unknowns; do not convert a proposal into a measured claim. | `proof` object; analyzer command/output/digest; sourceGrounding. |
| R2 — Draft record | Write `docs/budget-changes/<id>.json` using `aios.budget-change/1` with exact scope, operations (target, before, after, unit), effectiveFor, in-flight policy, impact, implementation, verification, parity plan and rollback. | Schema-valid draft; digest recorded. A draft is not approval. |
| R3 — Proof review | Re-run the analyzer from the snapshot; confirm counts, arithmetic and digest; verify grade and that P1–P8 are present; check that workflow labels are real or that the grade is `proxy-band`; check the parity plan is measurable; independent reviewer differs from author. | `G-PROOF` review evidence; reproduction result; `verification.checks[]`. |
| R4 — Request decision | Record a Watchdog review artifact (kind `plan` or `other`, verdict `blocked` while awaiting approval) with record ID/digest, blocker, reasoning, evidence references and 3–6 options (one recommended). Record the matching `aios.project-update/1` decision artifact. | Watchdog review artifact `ra-…`; update decision ID; `decisionRequested: true`. |
| R5 — Owner approval | The owner accepts one option through the Watchdog owner route; the matching option is recorded in the update artifact with `update:decide --by owner` (or the owner route). Approval names the record ID, digest/version, option and any scope/experiment limits. If the records disagree or the digest changed, no apply occurs. | `approval.status: accepted`, `decidedBy: owner`, `decidedAt`, `reviewArtifactId`, `updateArtifactId`, `decisionId`, `optionId`, `decisionRef`. Agent accept is refused. |
| R6 — Apply | Apply only the approved record's declared operations and files; create a pre-change backup whose hash is recorded; use no undeclared files. For FlowGate: never edit `.flowgate/state/ledger.jsonl`, `.flowgate/changes/*/status.json`, contract snapshots or archived records to force an outcome. In-flight changes stay on their frozen contracts. | Scoped diff; backup hash; before/after values; `approval.status: accepted`; record status `applied`. |
| R7 — Verify and measure parity | Run declared checks: proof reproduction; config parses / FlowGate loads; new change contract carries approved values; existing changes retain frozen values; unrelated budgets unchanged; collect the P7 baseline and live measurements over the declared window; compare to expected cost/tolerance. | `verification.checks[]` with actual commands/results; `parity` status `measuring` → `in_parity` or `drifted`; `evidenceRefs[]`. |
| R8 — Close, recalibrate or roll back | Owner acceptance closes the task/artifact. If variance exceeds tolerance or the owner rejects, either roll back using the declared procedure or open a new budget-change record for recalibration; record a `drifted` or `rolled_back` history entry. Never rewrite the ledger or history. | Rollback/recalibration evidence; update artifact/board updated; only owner moves a task to done. |

### 4.6 FlowGate in-flight behavior (such as A-001)

FlowGate freezes `contract.snapshot` at change creation; editing `.flowgate/config.yaml` affects new changes only. If a budget record is approved while a change is active, it must state one of:

1. **Leave frozen:** the active change continues under its original contract; the new budget applies to changes created later. Further over-budget risk on the active change is handled through FlowGate's legitimate risk process (or a documented level change where FlowGate permits it) — never by editing status or ledger.
2. **Use a documented FlowGate action:** e.g. raising complexity through FlowGate's own command when approved in the record; record the ledger event it produces. Never hand-edit `contract.snapshot`.
3. **Reviewed migration/code fix:** only a separate `enforcement-code` record with plan review, tests and owner approval; it must not silently rewrite historical evidence.

A record that cannot state one of these treatments is blocked.

### 4.7 Explicit prohibitions

- No direct config edit, script, hot patch, profile change or "test-only" exception outside an approved record.
- No agent approval, no self-review, no inferred approval from a recommendation, audit, plan or chat remark.
- No budget value presented as parity-backed without a proof bundle and an independent reproduction of P1–P8.
- No workflow classification claim without labels; no `measured` grade when labels are absent; no silent promotion of `proxy-band` to `measured`.
- No editing of FlowGate `ledger.jsonl`, `changes/*/status.json`, contract snapshots or archived evidence.
- No secret values, credentials, host absolute paths, masked previews or session content as proof; use aggregates and references.
- No retroactive claim: a value change applies only as stated in `effectiveFor`.
- No silent value drift: if approved values, scope, proof or operations change materially, stop and return for a new or amended owner decision.
- No fabricated coverage, USD, savings, parity or conformance claims.

### 4.8 Emergency path

If continued spend or an unsafe budget setting requires immediate mitigation, an agent may only use existing owner-controlled suspension/pause/stop mechanisms. It may not change a budget value, cap or rule as an emergency shortcut. The owner records any emergency value change through the same R1–R7 path; the record may be shorter but may not omit the owner decision, proof, before/after values, backup, verification or parity plan.

## 5. Approved structure and format (proposed)

### 5.1 Record

- Schema: `aios.budget-change/1` at [budget-change.schema.json](../../spec/schemas/budget-change/budget-change.schema.json).
- Canonical record location (proposed): `docs/budget-changes/<id>.json`.
- Required top-level fields: `schema`, `id`, `title`, `createdAt`, `author`, `status`, `changeClass`, `board`, `change`, `rationale`, `proof`, `sourceGrounding`, `impact`, `approval`, `implementation`, `verification`, `parity`, `rollback`, `evidenceRefs`; optional `notes`, `history`.
- `change.operations[]` is the authoritative before/after: each entry has `op`, `target` (for example `.flowgate/config.yaml#limits.token_budget.low`), `before`, `after`, `unit`.
- `proof` is mandatory and carries P1–P8. `proof.grade` is `measured`, `proxy-band` or `unmeasured`; `proof.workflow.labelsPresent` must be truthful; `proof.dataProvenance` carries the snapshot, command and output reference/digest; `proof.expectedCostModel` carries rates, formula and expected cost per unit/at edge; `proof.budgetDerivation` carries inputs, coverage/pass rate, expected triggers, alternatives and limitations; `proof.parityPlan` carries baseline, measurements, tolerance, window and drift/rollback triggers.
- `status` lifecycle: `draft` → `proof_complete` → `proposed` → `approved` → `applied` → `parity_verified`; `drifted` opens recalibration; `rolled_back`, `rejected`, `withdrawn` are terminal/historical states. Only the owner moves `approved`; only measured evidence moves `parity_verified`.
- `approval` names both records (`reviewArtifactId`, `updateArtifactId`, `decisionId`, `optionId`), the owner decision (`decidedBy`, `decidedAt`) and status; an agent proposing the record leaves `status: pending` and `decidedBy: null`.
- `verification.checks[]` states exact commands and expected observations; `parity` records post-apply measured status, variance and next review; `rollback` states backup, restored values and ledger policy.

### 5.2 Shape of a record (illustrative only — not an approved change)

```json
{
  "schema": "aios.budget-change/1",
  "id": "bc-example-0001",
  "title": "Example: change one budget from a proof-backed derivation",
  "status": "proposed",
  "changeClass": "config-value",
  "board": { "project": "P-22", "goalId": "G-206", "taskId": "T-000" },
  "change": {
    "surface": "flowgate-token-budget",
    "summary": "Illustrative shape only; no value is approved.",
    "scope": { "profile": "aios-base", "workspace": "ai-os-desktop-2027", "files": [".flowgate/config.yaml"] },
    "operations": [
      { "op": "set", "target": ".flowgate/config.yaml#limits.token_budget.low", "before": 200000, "after": 0, "unit": "tokens" }
    ],
    "effectiveFor": "new-changes-only",
    "inFlightPolicy": "Existing changes remain on their frozen contract; no in-flight record is edited."
  },
  "rationale": "Why this exact workflow, value and scope are requested, with alternatives and unknowns.",
  "proof": {
    "grade": "unmeasured",
    "decisionQuestion": "Which workflow unit does this budget govern and what expected cost must it bound?",
    "workflow": { "workKinds": ["example-kind"], "unitOfWork": "change", "labelsPresent": false, "mappingBasis": "Placeholder; a real record must name the measured labeling basis.", "limitations": ["Placeholder only."] },
    "dataProvenance": { "snapshotAt": "2026-12-31T05:18:07.641Z", "sources": ["research/budget-audit/analysis-output.json"], "extractionMethod": "Placeholder; real method must be reproducible.", "analyzerCommand": "node research/budget-audit/analyze.mjs", "analyzerOutputRef": "research/budget-audit/analysis-output.json", "limitations": ["Placeholder only."] },
    "observedEvidence": [{ "metric": "placeholder", "value": 0, "unit": "count", "sampleSize": 1, "source": "placeholder" }],
    "expectedCostModel": { "currency": "USD", "ratesAsOf": "2026-12-07", "rates": [{ "name": "placeholder", "unit": "per-million-tokens", "value": 0, "source": "placeholder" }], "formula": "Placeholder formula", "expectedCostPerUnit": 0, "expectedCostAtBudgetEdge": 0, "sensitivity": ["Placeholder sensitivity."] },
    "budgetDerivation": { "method": "Placeholder derivation; a real record must show arithmetic from P4/P5.", "inputs": ["placeholder"], "chosenValue": 0, "coverageOrPassRate": "placeholder", "expectedTriggers": "placeholder", "alternativesConsidered": ["placeholder alternative"], "limitations": ["Placeholder only."] },
    "parityPlan": { "baseline": ["placeholder baseline"], "measurements": ["placeholder measurement"], "tolerance": "placeholder", "window": "placeholder", "driftTrigger": "placeholder drift trigger", "rollbackTrigger": "placeholder rollback trigger" }
  },
  "sourceGrounding": [{ "claim": "Current value and freeze semantics.", "source": "pinned FlowGate 0.1.0 source", "locator": "src/core/store/config.ts:55; src/core/engine.ts:528-537" }],
  "impact": { "affectedSurfaces": ["new FlowGate changes in aios-base"], "limitations": ["No claim about in-flight changes."] },
  "approval": { "status": "pending", "reviewArtifactId": null, "updateArtifactId": null, "decisionId": null, "optionId": null, "decidedBy": null, "decidedAt": null },
  "implementation": { "taskId": "T-000", "steps": ["Backup file.", "Apply only the declared key."], "expectedFiles": [".flowgate/config.yaml"], "rollbackPlan": "Restore the backup and verify its hash." },
  "verification": { "method": "Reproduce the proof, compare before/after, load config and observe a new change contract.", "checks": [{ "id": "V1", "command": "declared verification command", "expected": "declared expected observation" }] },
  "parity": { "status": "not_started", "baselineRef": null, "measuredAt": null, "observed": [], "variance": null, "decisionRef": null, "nextReviewAt": null },
  "rollback": { "method": "Restore backup and restart the host.", "backupRef": "relay/budget-backups/<id>/config.yaml.before", "expectedRestoredValues": ["low 200000"], "ledgerPolicy": "Never rewrite the ledger; rollback is recorded as a new history entry." },
  "evidenceRefs": ["docs/budget-changes/bc-example-0001.json"]
}
```

The example is not a real change record and must never be applied. A real record must validate against the schema and carry real, checkable proof, source references, evidence and owner fields. In particular `grade: unmeasured` here is deliberate: the current evidence cannot justify a value, so the sample cannot pass G-PROOF.

### 5.3 Paired decision artifact

Every requested budget change also has an `aios.project-update/1` artifact under `docs/updates/`, with:

- a decision whose options map to the Watchdog options;
- an open gate for owner approval and its closing evidence;
- `definitionOfDone` naming the proof, approval, apply, parity and rollback/close conditions; and
- no claim of delivery, approval or parity until the owner records it and measurement supports it.

The existing update artifact for this proposal is [2026-12-31-P-22-04.json](../updates/2026-12-31-P-22-04.json). Only the owner records the decision; the rendering and validation commands are documented in [PROJECT_UPDATES.md](../PROJECT_UPDATES.md).

## 6. Owner decisions requested

| Decision | Question | Recommended option |
|---|---|---|
| **D-BUDGET-CHANGE-01** | Approve this proof-gated Budget Change Control v1 method for any budget change? | **A** — adopt the method as described, including proof grades, P1–P8, `G-PROOF`, owner approval and post-apply parity; this authorizes the process only, not any budget value. |
| **D-BUDGET-CHANGE-02** | Approve the proposed `aios.budget-change/1` schema, canonical record and paired update/review artifacts as the structure and format? | **A** — approve the schema and format, including the mandatory `proof` and `parity` objects; no specific budget change is approved by this decision. |

The complete options, effects and gates are in [2026-12-31-P-22-04.json](../updates/2026-12-31-P-22-04.json). The Watchdog review artifact records the same questions for the owner route. Until the owner records a decision, this document is **PROPOSED** and no budget surface may change.

## 7. Current state

- FlowGate token budgets: **original defaults restored**; no approved change in force.
- Proposed budget ladder D-BUDGET-01: **not approved, not applied**; it is a raw-token coverage heuristic, not proof-backed parity budget.
- Workflow labels and per-work-kind cost measurements: **not present in current telemetry**; D-BUDGET-11 instrumentation is the prerequisite for measured proof, not yet approved or implemented.
- Other D-BUDGET-01..16 proposals: **not approved, not applied**.
- Pinned test host: running at `http://127.0.0.1:56880` on `aios-base` with the original config; A-001 unchanged.
- This method and schema: **proposed only**; no validator code, no enforcement, no budget change is implemented by this record.
