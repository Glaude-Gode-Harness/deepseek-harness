# Project rules

## Session start — mandatory FlowGate acknowledgment

- Before planning, editing files, or running mutating commands, every agent — including every delegated subagent — must read [`docs/FLOWGATE_AGENT_ACK.md`](docs/FLOWGATE_AGENT_ACK.md) and load the `flowgate-session` skill (`.dsh/skills/flowgate-session/SKILL.md`).
- Begin the first status update with: **FLOWGATE ACK v1 — read and accepted.** State that you will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budget surfaces without an owner-approved proof-backed record.
- Root agents must include this requirement in every delegation prompt and must not accept a subagent return that has not acknowledged it. Acknowledgment is an instruction, not technical enforcement; FlowGate's host guard, frozen hashes, ledger and owner gates are the enforcement layers.
- `.flowgate/state/**`, `status.json`, derived execution-plan/evidence/review/handoff/report/index/dashboard files and frozen artifacts are not agent-editable. Budget changes are frozen pending the owner-approved method in [`docs/decisions/2026-12-31-budget-change-control.md`](docs/decisions/2026-12-31-budget-change-control.md).

## Status claims require authority

- Status documents are replicas; owner-approved decision records are authority.
- Any document or agent response claiming **"not in scope"**, **"not approved"**, **"not included"**, or **"no X"** must cite the owner-approved decision record that says so: path plus date and decision ids (for example `plans/users-groups-agency-plan.md`, approved 2026-12-28, decisions 9.1–9.12).
- If there is no such citation, the sentence is a **status note only**. Label it `Status note only — not scope authority.` and never use it to infer scope, reject a feature, or describe an approved capability as unapproved.
- Before implementing or rejecting work, resolve authority from the decision record, then compare the status document against it. If they disagree, the decision record wins; record the finding (`F-…`) in the knowledge library and the status/scope parity audit.
- An implementation claim is checkable, not assertable: verify the storage schema, Host route, client UI, tests, and live UI evidence before reporting it as implemented.
- Known finding: **F-GROUPS-STATUS-001** — a status note in `docs/USERS_AND_GROUPS.md` was treated as a product decision against groups, contradicted by `plans/users-groups-agency-plan.md` decisions 9.1–9.12.

See `docs/STATUS_AND_SCOPE_RULE.md`, `docs/audits/status-scope-parity-audit-2026-12-29.md`, and knowledge record `K-758`.
