# Project updates and owner decisions — artifact standard (gate-closed communication)

**Status:** active standard (2026-12-29, P-27 / G-189; question-register mode and governance-artifact classification added 2026-12-30 after the P-22-01 governance overreach). Owner direction: *"we need an artifact for presenting project updates and me making decisions. This is prose, even though its number, these talk about the planed existence of something and dont cover the logic and deliverable. We have to start closing gates in all communication. It needs to be an artifact and this would have to fail."*

## Rule

Every project update or owner decision request is a **validated artifact**, not prose:

- Source of truth: `docs/updates/<date>-<project>.json` with `schema: "aios.project-update/1"`.
- Owner view: the rendered `docs/updates/<date>-<project>.md` generated from the JSON.
- Validation: `npm run update:check` (also wired into `npm run check`). `npm run update:test` runs the validator tests.
- **Prose-only updates fail.** A numbered list, chat summary, or plain Markdown note is not an artifact: the validator returns `not_an_artifact`. A prior prose update that was rejected is recorded in the artifact's `communicationGate.failedExamples` with the failed checks and why. Planned-existence statements without logic, deliverables, acceptance criteria and gate status do not pass as updates.

## What an artifact contains

| Section | Required content | Validator rule |
| --- | --- | --- |
| Header | `schema`, `id` (`UPD-YYYY-MM-DD-<PROJECT>-NN`), `project` (`P-27`), `generatedAt` (ISO), `author`, `status` (`open-questions` / `open-decisions` / `in-progress` / `closed` / `blocked`), `summary`; optional `questionRegister: true` for an open-question register | A closed artifact may not contain open decisions. A question register must use `open-questions` (or `in-progress` after the owner answers some questions), never `open-decisions`, `blocked` or `closed`. |
| `gates[]` | `id`, `title`, `status` (`pass` / `fail` / `open` / `waived`), checks or closing condition | `pass` needs evidenced `checks[]` whose status is `pass`/`waived`; `fail` needs `reason` or `failedChecks`; `open` needs `closesWhen` or `ownerAction`; `waived` needs `{reason, owner, expiresAt}`. |
| `updates[]` | `id`, `title`, `state`, `logic`, deliverables/evidence as applicable, `gate` | `delivered`: non-empty `deliverables[]` whose paths **exist** (workspace-relative), `evidence[]` with `gate` + `command`/`source` + `result`, `notImplemented` forbidden. `planned`: must set `notImplemented: true`, requires `acceptance[]`, may only list `kind: "design"` deliverables, and must **not** carry delivery evidence. `in-progress` needs `next`; `blocked` needs `blockedBy`; `failed` needs `failure`. `logic` must explain how it works / what is true (≥ 20 chars). |
| `decisions[]` | `id`, `title`, `question`, `options[]` (≥ 2: `id`, `label`, `effect`, `deliverables[]`), `recommended` (decision artifacts only), `logic`, `gate {id, closesWhen, evidenceRequired}`, `status` | Open: `decision`/`decidedBy`/`decidedAt` null and its gate is `open`. Decided: `decision` is one of the options, `decidedBy` non-empty, `decidedAt` ISO, and its gate is `pass` with a check whose evidence references the decision id. In a question register, `recommended` must be absent, option labels/effects and question logic must not state or imply a recommended default, and there must be no acceptance prompt. |
| `communicationGate` | `id` (`GATE-COMMS`), `rule`, `checks[]` (must include an `artifact` check; all pass), `failedExamples[]` (`ref`, `result: "fail"`, `failedChecks[]`, `why`) | Any failed check fails the artifact; the gate must be declared in `gates[]` with status `pass`. |
| `definitionOfDone` | `scope`, `doneWhen[]` (`id`, `condition` ≥ 15 chars, `gate`, `evidence` = how it is proven), `notDoneUntil[]`, `acceptedBy` | **Required.** Missing → `dod_required`; empty `doneWhen` → `dod_done_when_required`; undeclared gate → `dod_gate_unknown`; missing evidence → `dod_evidence_required`; a `closed` artifact requires every `doneWhen` gate to be `pass` (`closed_artifact_dod_not_met`). Only the owner accepts done. |
| Everywhere | No secret values, masked previews, fingerprints, report text or drive-letter host paths | Absolute host paths fail `artifact_host_path`; deliverables must be workspace-relative. |

**Definition of Done is not prose either.** Every artifact carries `definitionOfDone`; it is rendered as a table (ID | done when | gate | how proven) plus `notDoneUntil` and `acceptedBy`. "Is this done?" is answered by the artifact, not by a message: the artifact must validate and every `doneWhen` item must name a gate whose status is `pass`; an open or failing gate states its closing condition. A claim of done without a `doneWhen` item and its closed gate is not an accepted update.

## States mean exactly this

> These are artifact-state definitions, not feature scope decisions. "planned/not implemented" here reports update state and is never scope authority; approved scope comes from the owner-approved decision record.

- **delivered** — exists now: logic + existing deliverable paths + evidence. Counts as done.
- **in-progress** — exists partially; `next` names the next action.
- **blocked** — waits on `blockedBy` (owner decision, external action, dependency).
- **planned** — **not implemented**; design/acceptance only. Never counted as delivered; must be marked `notImplemented: true`.
- **failed** — attempted and rejected/failed; `failure` says why. The earlier numbered-prose update is recorded as `failed`.

## Owner decisions — how to make them

1. Read the rendered `docs/updates/<date>-<project>.md` (or the JSON).
2. Record a choice with the decide command (closes that decision's gate, adds a `pass` check referencing the decision, re-renders the Markdown, re-validates the artifact):

   ```bash
   npm run update:decide -- docs/updates/2026-12-29-P-27.json D1 A --by owner --note "dedicated vault server"
   ```

   `decisionId` is `D1`…`D10`; `optionId` is one of the decision's options (`A`, `B`, …). The recommended default is shown as `recommended`. Decisions can also be given to the lead in any form; the lead records them with `--by owner` and the same command — the artifact is the record, chat is not.
3. Re-run `npm run update:check` (or `npm run check`). The artifact remains valid only if every decided gate is closed with evidence and every open decision still has its gate open.

## Open-question registers — no defaults, no acceptance prompt

An agent may need the owner to answer open questions without steering the answer. That is an **open-question register**: the same `aios.project-update/1` schema with `questionRegister: true` and `status: "open-questions"`.

- Every question is `OPEN` (`decision` / `decidedBy` / `decidedAt` null) with its own open gate.
- No question carries `recommended`; no option label/effect and no question logic may say "recommended" or describe an option as the default. The renderer prints `OPEN (owner decides; no default)`.
- No acceptance prompt is allowed: a question register must not contain a `D-ACCEPT` / `GATE-ACCEPT` entry, and no gate title may ask for acceptance. Acceptance is a separate owner act, requested only when the governance prerequisites are recorded and the task is ready for the owner's decision.
- The owner answers; the lead records each answer with `update:decide --by owner`; unanswered questions stay `OPEN`.

**Governance artifacts are not review evidence.** `docs/updates/` holds owner-decision and governance artifacts. They are not "evidence-only": a change under `docs/updates/` or `docs/decisions/` cannot extend an earlier completed-work review pass unless the artifact is an owner-approved decision (every decision `decided` by `owner` / `human:*`) or the change is covered by a fresh review at the current commit. `scripts/review-ledger.mjs` enforces this distinction; it may not be waived by adding the artifact to `.review/evidence-acknowledgements.json`. Review/audit evidence lives under `.review/` and `docs/audits/`.

## Command reference

| Command | Purpose |
| --- | --- |
| `npm run update:check` | Validate every `docs/updates/*.json` artifact. Prints `PASS`/`FAIL` per file with typed error codes; exit 0/1. A prose or non-artifact file fails `not_an_artifact`. |
| `npm run update:test` | Run `test/update-artifact.test.mjs` (good artifact, prose failure, delivered/planned/decision/gate negative cases, decide CLI, live P-27 artifact). |
| `npm run update:render -- <artifact.json>` | Render/refresh the Markdown view. Refuses to render an invalid artifact. |
| `npm run update:decide -- <artifact.json> <decisionId> <optionId> --by owner [--note "..."]` | Record an owner decision and close its gate. |
| `node scripts/update-artifact.mjs list <artifact.json>` | List questions/decisions with status, optional default and options. |

## Codes the validator emits (selection)

`not_an_artifact`, `update_logic_required`, `delivered_deliverables_required`, `deliverable_missing`, `deliverable_path_not_relative`, `evidence_required`, `evidence_source_required`, `evidence_result_required`, `delivered_marked_not_implemented`, `planned_must_be_marked`, `planned_acceptance_required`, `planned_evidence_not_allowed`, `planned_deliverable_kind`, `inprogress_next_required`, `blocked_reason_required`, `failed_reason_required`, `gate_pass_without_checks`, `gate_check_evidence_required`, `gate_open_closes_when_required`, `gate_waiver_invalid`, `decision_options_required`, `option_deliverables_required`, `decision_default_invalid`, `decision_logic_required`, `decision_gate_required`, `open_decision_has_choice`, `open_decision_gate_status`, `decided_choice_invalid`, `decided_by_required`, `decided_at_required`, `decided_decision_gate_not_closed`, `decided_decision_gate_evidence`, `comms_artifact_check_required`, `comms_gate_failed`, `comms_gate_not_pass`, `comms_failed_example_result`, `artifact_host_path`, `dod_required`, `dod_scope_required`, `dod_accepted_by_required`, `dod_done_when_required`, `dod_item_invalid`, `dod_item_id_required`, `dod_item_duplicate`, `dod_condition_required`, `dod_gate_required`, `dod_gate_unknown`, `dod_evidence_required`, `dod_not_done_until_required`, `dod_not_done_until_invalid`, `closed_artifact_dod_not_met`, `question_register_status`, `question_register_invalid`, `question_register_default_forbidden`, `question_register_default_language`, `question_register_acceptance_prompt`.

## Current artifact

`docs/updates/2026-12-29-P-27.json` (+ `.md`): Vault sweep delivered state and live run 1 (115 pending, 0 decisions applied), folder-scoped bulk + reversible Restore + ignore + validators, the starter-kit foundation plan, planned (not implemented) MCP endpoint/gates, the rejected prose update, and owner decisions **D1–D10** with gates `GATE-D1`…`GATE-D10`. The foundation plan's detailed logic lives in `docs/project-starter-kit-foundation.md`.

## Communication gate in this session

Every subsequent project update or decision request from the lead is an artifact in `docs/updates/` (validated by `npm run update:check`) or a direct reference to one — not a prose list. Gaps are stated as gate status (`open` / `fail`) with the closing condition, never implied as delivered.
