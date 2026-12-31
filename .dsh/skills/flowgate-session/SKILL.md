---
name: flowgate-session
description: Mandatory session-start FlowGate acknowledgment and operating rules. Load at the start of every session in this workspace, before planning, editing files, or running mutating commands; defines the FlowGate source of truth, stages/documents, protections, limits and budget-change gate.
when_to_use: At the start of every session or subagent task in this repository, and whenever an action touches .flowgate, FlowGate tools, gated stage work, budget surfaces, or source-of-truth/derived files.
whenToUse: At the start of every session or subagent task in this repository, and whenever an action touches .flowgate, FlowGate tools, gated stage work, budget surfaces, or source-of-truth/derived files.
---

# FlowGate Session Contract (`FLOWGATE-AGENT-ACK-v1`)

At the start of every session in this repository, you must read [`docs/FLOWGATE_AGENT_ACK.md`](../../../docs/FLOWGATE_AGENT_ACK.md) in full and begin your first status update with:

> **FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budgets or other budget surfaces without an owner-approved proof-backed record.

When delegating, include this requirement in the subagent prompt; do not accept a return that has not acknowledged it.

## Non-negotiable operating rules

1. **FlowGate is the process gate**, not a sandbox. It is installed on the pinned `aios-base` host (`127.0.0.1:56880`, DSH 0.2.1-rc.5, FlowGate 0.1.0 @ `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`). The daily desktop profile is separate.
2. **`.flowgate/` is the single cross-session source of truth.** `state/ledger.jsonl` is append-only, hash-chained and HMAC-signed; `status.json` is plugin-owned; the plugin derives execution-plan, evidence, review, handoff, report, index, dashboard, metrics and archive. **Never hand-edit plugin-owned or derived files.**
3. **Stage-authored documents** (`clarify.md`, `proposal.md`, incremental specs, `context.md`, `design.md`, `risk.md`, `tasks.md`, project-level roadmap docs) are written only by the designated writer in the designated stage. After human gate approval their hashes are frozen in `status.json.frozen`; do not edit frozen artifacts — use rework or a new change.
4. **Use FlowGate tools for all state changes:** `flow_status`, `flow_new_change` (change or read-only `analysis`), `flow_task_start`/`flow_dispatch_next`, `flow_verify`, `flow_submit`, `flow_task_done`, `flow_fix_start` for bugs. Native delegation is denied; use FlowGate dispatch/investigation. No agent tool can approve, override or lower a level.
5. **Human gates and exceptions belong to the owner** (panel/card or `/flow` command). A chat remark is not approval. Follow the `ruleId`/`unlock` in a denial; never retry unchanged or use another tool path to bypass it.
6. **Never use safe-mode/takeover off to bypass a gate.** The current test account is `takeover: enforce`, with no safe-mode sentinel. Recovery is owner/ops only.
7. **Budget surfaces are frozen unless approved through [Budget Change Control v1](../../../docs/decisions/2026-12-31-budget-change-control.md).** The proposed D-BUDGET-01 raw-token ladder is **not approved** and not applied; original FlowGate defaults are in force. No direct `.flowgate/config.yaml` budget edit. Budgets require a source-of-proof bundle and owner-approved `aios.budget-change/1` record when that method is approved.
8. **Do not paper over failures or drift.** Report policy violations, missing proof, failed gates or conflicting sources with locators; do not edit evidence/state to make them consistent.

## Required reading (source-grounded)

- Full artifact: [`docs/FLOWGATE_AGENT_ACK.md`](../../../docs/FLOWGATE_AGENT_ACK.md) — what FlowGate is, every stage and document, source-of-truth/parity model, protection matrix, setup verification, graph status and known gaps.
- Primary FlowGate docs (pinned source): `~/.dsh-pin-0.2.1/src/dsh-flowgate/README.en.md`, `docs/03-技术方案.md` §9.1, `docs/impl/dev-loop.md`, `docs/impl/host-recovery.md`.
- Project: [`AGENTS.md`](../../../AGENTS.md), [`docs/PROJECT_UPDATES.md`](../../../docs/PROJECT_UPDATES.md), [`docs/decisions/2026-12-31-budget-change-control.md`](../../../docs/decisions/2026-12-31-budget-change-control.md).
- Verification evidence: [`docs/audits/aios-flowgate-agent-ack-2026-12-31/evidence.json`](../../../docs/audits/aios-flowgate-agent-ack-2026-12-31/evidence.json) and [screenshot](../../../docs/audits/aios-flowgate-agent-ack-2026-12-31/pinned-flowgate-live.png).

## Known setup gaps (do not claim closed)

- `verify:host` was not recorded as run for the local pinned installs; local proof is boot/HTTP, `--dump-config`, hash equality and live UI. See F-FLOWGATE-SETUP-01.
- `.flowgate/project.md` is still an init draft with `待确认` module responsibilities/conventions. See F-FLOWGATE-SETUP-02.
- Graph static FlowGate `evidence_ref` paths (`governance/flowgate/...`) do not resolve under the configured sources root; graph parity passes without checking them. See F-FLOWGATE-GRAPH-01.
- Live A-001 is an analysis task at S1/G1 pending; full S0–S6 completion, task gates, delivery and repair lane have not been exercised on this account.
- FlowGate tool guard is not an OS sandbox; external edits are detected at gates/tamper checks, not physically prevented. See the artifact's limits section.
