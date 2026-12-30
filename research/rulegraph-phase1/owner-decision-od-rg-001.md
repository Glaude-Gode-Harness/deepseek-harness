# Owner decision OD-RG-001 — RuleGraph continuous metadata seam

**Owner:** `human:Jason Trindade`
**Recorded:** 2026-12-29 UTC
**Scope:** RuleGraph Phase 1 only

## Decision

The owner approves the RuleGraph Phase 1 read-only Host event collector consuming the **`HostCanonicalEventSeam`** under the **`RuleGraphMetadataBoundaryV1`** consent/redaction boundary. It writes a durable local outbox keyed by **`(session.id, event.seq)`** and ships authenticated batches to the Worker/D1 graph API.

The collector does **not** register a second `SessionTelemetryBackend`, does **not** use `FULL` export, and does not change the shipped `FEEDBACK_ONLY` default for other telemetry.

Because continuous metadata shipping is more permissive than `FEEDBACK_ONLY`, it is an explicitly approved deviation. The named redaction point is **`normalizer.preOutbox`**: the canonical event is normalised synchronously before any outbox, disk, log or network write, and only allowlisted metadata leaves that boundary. Raw prompts, reasoning text, tool arguments/results and command strings are excluded.

This decision resolves the consent basis for Phase 1 metadata-only export. Retention duration and any later content-bearing mode remain separate owner decisions.
