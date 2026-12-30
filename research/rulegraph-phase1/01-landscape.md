# Landscape and peer-proposal review

The peer proposal's highest-value idea is correct: make the graph a **read-only consumer** of the existing session/telemetry surface and never change the harness, watchdog plugins, or guard execution to get observability. The graph should model four separate things: process (tool calls and ordering), reasoning metadata (step/attempt characteristics), failures/constraints (errors, rule denials, watchdog interventions) and closure (goal phase/rounds).

The proposal needs four corrections for the installed DSH 0.4.0-rc.1 runtime:

1. **Source seam.** `ctx.otel` creates independent exporter channels; it does not collect sessions. `ctx.sessionTelemetry` is the capture/backend seam, but only one backend can be mounted, the shipped backend is `FEEDBACK_ONLY`/`DISABLED`, it captures only feedback-authorized prefixes, and ops records without `sourceEvent` are withheld. The graph bundle therefore observes canonical Host events itself and applies its own explicit consent/redaction/outbox contract. This is still additive and read-only; it does not replace or bypass the existing feedback backend.
2. **Reasoning content.** A `ReasoningStep` node can represent the presence, length, hash, outcome and usage of an `assistant/message` or `assistant/attempt` without copying the reasoning text or prompts to D1. The peer's proposal to store reasoning content by default is replaced with metadata-only.
3. **Watchdog availability.** The proposal names external watchdog plugins/artifacts that are not installed in the inspected profile/workspace. The Phase 1 adapter accepts allowlisted watchdog events from a configurable path when they exist; its source format is an explicit open question and no dependency is installed.
4. **Cloudflare storage.** A separate Neo4j service is not used. A Worker + D1 relational graph with indexed node/edge tables and SQL CTE queries is deployable on the existing Cloudflare account and keeps one data boundary. R2 raw archives and Queues are deferred until measured need and data-retention approval.

Phase 1 ends with observations only: conformance queries return `match`, `deviation`, `insufficient_evidence` or `not_applicable` with node/event evidence. Scores never influence tool permissions, routing, watchdog intervention or prompts. Later phases need separate reviewed plans.
