# Status and scope authority rule

**Status:** project rule, added 2026-12-29 after finding **F-GROUPS-STATUS-001**.

Status documents and READMEs are replicas. Owner-approved decision records are authority.

Any document or response claiming **"not in scope"**, **"not approved"**, **"not included"**, or **"no X"** must cite the owner-approved decision record that says so, with its path and date/decision ids. If there is no citation, the sentence is a **status note only** and must be labeled:

> Status note only — not scope authority.

It must never be used to infer scope, reject an approved feature, or describe an approved capability as unapproved. Fail closed: no authority citation means no scope conclusion. This mirrors the required-reading rule.

Implementation claims are checkable, not assertable. Before reporting a feature as implemented, verify the storage schema, Host route, client UI, tests, and live UI evidence.

## Required cross-reference check

1. Find every negative status/scope phrase in docs (`not implemented`, `not in scope`, `not included`, `not approved`, `no X`).
2. Resolve the authority: search `plans/` for the owner-approved decision record and decision ids.
3. If authority says the capability is approved, correct the status document and label the difference as a finding.
4. If the phrase is only an implementation status, label it **Current implementation status only** and include the approved-scope reference.
5. Record findings in the knowledge library and the status/scope parity audit.

Known findings: **F-GROUPS-STATUS-001** (knowledge record K-758), audit `docs/audits/status-scope-parity-audit-2026-12-29.md`.
