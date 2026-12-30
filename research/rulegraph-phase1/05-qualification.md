# Qualification, scope boundary and gated phases

## Adopt

- Read-only DSH Host bundle observing canonical session/goal/agent events.
- Local bounded outbox with deterministic event keys and at-least-once idempotent delivery.
- Metadata-only normalizer with allowlisted identifiers, counts, hashes, command classes and outcomes.
- Cloudflare Worker + D1 graph API deployed through the owner-routed Watchdog path.
- Static logic-pattern and code-rule catalog derived from FlowGate S0–S6 and the planned RepoRuleGuard plan.
- Conformance observations with evidence references and explicit `insufficient_evidence`/`not_applicable`.

## Adapt

- Session-telemetry identity envelope and severity rules are mirrored conceptually, not mounted as a second backend.
- FlowGate stages/rules are catalog data; no FlowGate code, host dependency or runtime stage gate is installed.
- Watchdog artifact ingestion is an optional adapter behind feature detection; exact external format is unresolved.

## Reject in Phase 1

- Treating the shipped OTel feedback backend as a continuous graph feed.
- Storing raw prompts, reasoning text, tool results or command strings in the cloud graph.
- Neo4j, R2 raw archive, Queue or a new client UI before measured need/approval.
- Any feedback of graph scores into routing, supervision, container grounding or tool permissions.
- Creating or modifying cloud resources while T-792/T-800 hold remains active.

## Later phases (each requires its own reviewed plan)

1. **Phase 2 — content connectors:** optional redacted tool-call details and goal/policy notes with retention/consent and redaction review.
2. **Phase 3 — rule catalog authority:** make source-level rule definitions and guard IDs first-class and keep them synchronized with the guard implementation (requires RepoRuleGuard implementation/review).
3. **Phase 4 — container grounding:** use graph/rules to select authoritative docs and repository context for sessions instead of verbose prompts; separate code change to Chat Container/context injection.
4. **Phase 5 — supervision/routing feedback:** feed calibrated graph observations into Watchdog/routing only with a separate policy, owner approval and evaluation; never a direct automatic authority transfer.

## Known limitations

- The outbox/sink is inside the DSH Host process; a crash before local persistence can still lose an event. The outbox records gaps rather than claiming completeness.
- D1 is not a general graph database; Phase 1 queries are indexed relational joins/recursive CTEs with bounded depth and row limits.
- No raw reasoning analysis is possible in Phase 1 by design.
- `RULEGRAPH_INGEST_TOKEN` and `RULEGRAPH_QUERY_TOKEN` are new owner-managed credentials; deployment cannot be ready until they are provisioned.
- Cloudflare limits/quotas and the exact D1/Worker resource identifiers must be verified at the deployment gate from current docs and live account metadata.
