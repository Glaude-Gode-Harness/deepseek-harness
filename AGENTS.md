# Project rules

## Status claims require authority

- Status documents are replicas; owner-approved decision records are authority.
- Any document or agent response claiming **"not in scope"**, **"not approved"**, **"not included"**, or **"no X"** must cite the owner-approved decision record that says so: path plus date and decision ids (for example `plans/users-groups-agency-plan.md`, approved 2026-12-28, decisions 9.1–9.12).
- If there is no such citation, the sentence is a **status note only**. Label it `Status note only — not scope authority.` and never use it to infer scope, reject a feature, or describe an approved capability as unapproved.
- Before implementing or rejecting work, resolve authority from the decision record, then compare the status document against it. If they disagree, the decision record wins; record the finding (`F-…`) in the knowledge library and the status/scope parity audit.
- An implementation claim is checkable, not assertable: verify the storage schema, Host route, client UI, tests, and live UI evidence before reporting it as implemented.
- Known finding: **F-GROUPS-STATUS-001** — a status note in `docs/USERS_AND_GROUPS.md` was treated as a product decision against groups, contradicted by `plans/users-groups-agency-plan.md` decisions 9.1–9.12.

See `docs/STATUS_AND_SCOPE_RULE.md`, `docs/audits/status-scope-parity-audit-2026-12-29.md`, and knowledge record `K-758`.
