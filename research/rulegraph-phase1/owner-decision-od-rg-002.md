# Owner decision OD-RG-002 — parity gate as hard precondition for the RuleGraph collector

**Owner:** `human:Jason Trindade`
**Recorded:** 2026-12-29 UTC
**Scope:** RuleGraph Phase 1 (collector and its rule nodes)

## Decision

The parity peer review's gate is accepted as a **hard precondition** for the RuleGraph collector. Gate id: **`GATE-RG-PARITY-0`**; machine-readable criteria: `spec/parity/slice0-gate.v1.json`.

The gate passes only when the System-of-Record and Parity Audit report exists and is read-only, and all eight explicit criteria are evidenced:

1. **Report exists and is read-only** — no writes to board, memory, watchdog or session log during the audit.
2. **Entity ownership table complete** — every state-holding subsystem has a declared canonical owner, derived replicas and parity check.
3. **Authority classification complete** — each subsystem is labeled authoritative / derived / independent workflow store / advisory, with the board-vs-goal boundary stated explicitly.
4. **Consent boundary declared** — the seam the collector consumes (`HostCanonicalEventSeam`), the redaction point (`normalizer.preOutbox`), and continuous metadata-only shipping recorded as an owner-approved deviation from `FEEDBACK_ONLY`.
5. **Rule claim parity matrix produced** — every rule/claim x subsystem present/absent/conflicting, with `ruleId` resolution status.
6. **Drift findings enumerated** — each mismatch with exact record IDs, fields and severity, even if not yet repaired.
7. **Dedup key contract fixed** — ledger `(session.id, event.seq)`; ops `(session.id, source, op, ruleId, turn, step, errorName, observedAtUtcMinute)`.
8. **Test-before-deploy gate defined** — declare, parity fixtures, behavioral tests, activate; the collector's rule nodes must satisfy the same gate.

The gate passes when the report is complete and the collector's contract inputs are all declared. It does **not** require drift findings to be repaired first: the read-only audit is the baseline and repairs follow behind their own gates.

## What the gate does not block

- Research and schema contracts for the collector may be drafted in parallel, provided they are marked dependent on the report and are not treated as final.
- Read-only parity check scripts may be written; they are part of producing the report.
- Nothing that writes to board, memory, watchdog, session log or any graph store proceeds until the gate passes.

## Ordering recorded

```text
Parity audit (read-only)
  -> classification report
  -> gate pass (criteria above)
  -> collector contract finalized against report inputs
  -> collector research + schema contracts
  -> plan/manifest
  -> board planning artifact
  -> implementation
```

Scoring, supervision feedback and routing stay Phase 2 behind their own review.
