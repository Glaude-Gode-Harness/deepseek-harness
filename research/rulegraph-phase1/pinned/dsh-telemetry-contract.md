# Pinned DSH 0.4.0-rc.1 contracts (runtime inspection)

Read 2026-12-29 UTC from the installed Desktop distribution.

## `ctx.otel` (`@deepseek-ai/dsh-otel`)

- Mounting creates no queue, identity or network connection.
- `createEventReporter(options)` creates a caller-owned ordinary-event channel.
- `createSessionLogReporter(options)` creates a caller-owned byte-bounded Session-log channel.
- `snapshotExecutionEnvironment(session?)` / `settleExecutionEnvironment(session, signal?)` expose shell/sandbox facts.
- Consumers own authorization, redaction, resource identity, shutdown and outer deadlines. Delivery is best-effort; no durable outbox or acknowledgement.

## `ctx.sessionTelemetry` (`@deepseek-ai/dsh-session-telemetry`)

- A single backend service per context; duplicate load throws.
- `SessionTelemetryRecord` has `channel: 'ledger' | 'ops'`, `time`, pre-mapped severity, minimal identity attributes and a redacted-copy body.
- Ledger records mirror canonical session events one-to-one; ops records are `agent-error` and `shutdown` and omit `event.seq` identity.
- Every outbound record passes the `session-telemetry/record` waterfall; the package ships no redaction rules.
- Handoff is best-effort: receivers dedupe ledger records on `(session.id, session.format_version, event.seq)`; ops records tolerate duplicates.

## Shipped backend (`@deepseek-ai/dsh-session-telemetry-otel`)

- Modes exposed in 0.4.0-rc.1: `FEEDBACK_ONLY` (default) and `DISABLED`. `FULL` is not accepted.
- Coordinator uses `capture: 'on-demand', includeHistory: true`; capture is triggered only by a new own canonical feedback event.
- `emit(record)` is an intentional no-op; ops records lacking `sourceEvent` are withheld.
- Captures after explicit feedback release the complete prefix through that feedback; later records wait for the next feedback.
- Default fallback exporter URL exists in the package docs, but a deployment must choose its own endpoint and redaction rules.

## Canonical Session events

`SessionEventMap` includes `turn/start`, `turn/end` (reason), `step/start`, `step/end`, `user/message`, `developer/message`, `system/message`, `assistant/message` (usage, interrupted, compact stream), `assistant/attempt`, `tool/call`, `tool/result` (error via `message.isError`/`error`), `request/header`, `request/context`, `session/end-seed`; merge-extensible event types are allowed. `Session` is append-only and sequence numbers are contiguous.

## Goals

`dsh-goal` stores one current goal per session in the session log via `goal/change`. `goal/changed` fires after commit with the operation/ref/fresh view; `goal/activation-changed` is process-local. Goals have phases `active|paused|blocked|complete`, `roundsStarted`, `maxGoalRounds`, `blockedReason`. Session end is not goal completion.
