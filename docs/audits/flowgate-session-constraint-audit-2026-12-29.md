# FlowGate stage audit and session constraint-satisfaction analysis

**Session analysed:** `session-1ddbc7b2-56a6-446e-9d92-6c1798362ef7`
**Audit date:** 2026-12-29 UTC
**Analyst:** `lead`
**Related plan:** [plans/repo-rule-guard.plan.md](../../plans/repo-rule-guard.plan.md)

## 1. Executive finding

The FlowGate S0–S6 process was **not evidenced as active in this session**. The inspected desktop profile's bundle list has no `dsh-flowgate`, runtime config enumeration returns no `dsh-flowgate` entry, module resolution from the profile fails, and the decompressed session log contains **zero `flow_*` tool calls** and no FlowGate tool definitions in system/developer messages. This is worded as "not evidenced as active/loaded" rather than "conclusively absent", because a loaded package could be renamed or loaded from an unobserved location.

The constraints that did affect the session were DSH's sandbox/approval pipeline, Watchdog pauses, the review gate, and (at the end) the repository plan gate. The session's own audit record demonstrates that post-hoc green checks did not prevent structure and credential failures.

## 2. Observed session metrics

Derived by parsing the decompressed v4 session event log (34,042 parsed events):

| Measure | Value |
|---|---:|
| Turns | 123 |
| Tool calls / tool results | 4,724 / 4,724 |
| FlowGate `flow_*` calls | 0 |
| FlowGate literal matches in tool names/arguments | 0 |
| Approval requests decided | 59 |
| Approval decisions | 52 `allowed-once`, 7 `rejected` |
| Watchdog pause events | 7 (5 `pwsh`, 2 `write`; rule `secret-file-access`) |
| Check-script invocations matched (`verify`/`plan`/`security`/`check`) | 213 |
| Check-script invocations with error results | 2 |

Counts are event counts, not a success-rate score. The 7 rejected approval decisions and the 7 Watchdog pauses are separate observations; the log does not prove one-to-one identity.

## 3. Constraint-satisfaction assessment

| Constraint mechanism | Evidence from the session | Effect on constraint satisfaction |
|---|---|---|
| FlowGate stage ordering (S0–S6, G0–G6) | No loaded `dsh-flowgate` entry; zero `flow_*` calls; no `.flowgate/config.yaml` workflow in the workspace | **No measured effect.** Compliance cannot be attributed to FlowGate. |
| DSH sandbox and approval | 59 approval decisions; 7 rejected | Hard stop only for the operations that reached approval; not a repository-rule engine. |
| Watchdog `secret-file-access` pause | 7 pre-execution pauses (5 shell, 2 write) | Stopped the matched tool invocation 7/7, but the agent's log describes several as false positives and then used a different tool or rewrote the command. Tool-class enforcement is not semantic enforcement. |
| Repository checks run by the agent | 213 check-script invocations | Post-hoc; the audit records green checks coexisting with hardcoded paths, missing structure and a credential-route bypass. |
| Plan review before code | Independent plan review returned fail on SEC-008; owner chose "Stop at plan and audit only" | The gate did stop product-code changes in this turn; no file among `index.js`, `lib/repo-rules.js`, `scripts/repo-rules-check.mjs` or `test/repo-rules.test.mjs` was created or modified. |

**Conclusion on constraint satisfaction:** this session shows that deterministic pre-execution checks (Watchdog) change behavior at the point of action, while prompt text, pinned documentation and after-the-fact scanners do not reliably constrain behavior. FlowGate's specific seven-stage state machine contributed no measured constraint satisfaction here because it was not evidenced as loaded or invoked.

## 4. FlowGate S0–S6 stage contract (reference)

Source: [FlowGate README](https://github.com/ChthollyWn/dsh-flowgate) at commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` (MIT), and the pinned [stage table](../../research/repo-rule-guard/pinned/flowgate-stages.md). Artifact names below are relative to the governed project's `.flowgate/` directory unless the repository is the artifact.

**Before S0, for a new project:** run project-level clarification and produce `project-clarify.md`, `roadmap.md`, the capability split, and the engineering-skeleton change `C0`. Unlock: `/flow new --project <description>` then owner approval of **GR**. The route is created by `/flow init` (or the Enable FlowGate card), which scans the repository and drafts `project.md`; a project without `.flowgate/config.yaml` is not gated.

| Stage | Required artifacts | Exit gate / approver | How to unlock the next stage |
|---|---|---|---|
| **S0 Kickoff /立项** | `.flowgate/project.md`; change directory under `.flowgate/changes/<change-id>/`; non-empty title and one-sentence goal; recommended complexity and risk; frozen contract | **G0 automatic** | Create the change with `flow_new_change` (or `/flow new <description>`), ensure the change directory and title/goal are present, then `flow_submit({ gate: "G0" })`. |
| **S1 Requirements** | `clarify.md` (six elements closed, questions resolved, assumptions recorded); `proposal.md`; delta spec with `ADDED` / `MODIFIED` / `REMOVED` requirements, at least one scenario per requirement and no unquantified `THEN`; non-empty "not doing" list | **G1 human** (low-complexity route may combine G1+G3 at the plan confirmation card; fast route auto-passes G1 only after all checks) | Finish the artifacts, call `flow_submit({ gate: "G1" })`; when checks pass the state waits for the owner. Owner runs `/flow approve G1` or clicks the authorization card. The model has no approve tool. |
| **S2 Context** | `context.md` with mandatory sections (facts, interfaces, constraints, out-of-bounds, reusable modules); `project.md` executable commands; baseline record produced by `flow_verify` (at least one test when a test command is declared; build/type-check/lint fallback when `test: none`, or zero tests allowed for `C0`) | **G2 automatic** | Finish `context.md`, run the declared baseline through `flow_verify`, then `flow_submit({ gate: "G2" })`; the plugin checks and advances automatically. |
| **S3 Design & breakdown** | `design.md` with 2–3 options compared and one recommendation; `risk.md` with all five categories (security, performance, cost, compliance, maintainability); `tasks.md` task cards (each with scope, tests, new files, changes, depends-on, TDD requirement, verify group, run mode, size); execution plan/graph and `execution-plan.md`; traceability matrix with no uncovered scenario; workspace clean before entering S4 | **G3 human** | Finish the artifacts, call `flow_submit({ gate: "G3" })`; owner runs `/flow approve G3` or clicks the plan confirmation card. On low complexity, the G3 card can approve G1+G3 together. |
| **S4 Execution** | Claimed task card (`flow_task_start` for inline, or `flow_dispatch_next` for dispatched execution); code within task scope; fresh RED and GREEN receipts from `flow_verify`; required reviews; task-gate evidence | **G4 automatic task gate per task**, then all batches complete | Claim a task with `flow_task_start`; write/run a failing test to obtain a RED receipt; implement within scope; run the verify group to obtain a fresh GREEN receipt; call `flow_task_done`. Repeat/dispatch per the execution graph until every task and integration checkpoint passes, which advances to S5. |
| **S5 Verification** | Fresh full-suite result compared with baseline; lint/build/type-check passed; every acceptance scenario has passing evidence; runtime evidence when risk requires it; final review with no unresolved critical/major findings; stale receipts re-run | **G5 automatic** | Re-run affected verification groups via `flow_verify` so receipts are fresh, then `flow_submit({ gate: "G5" })`; the plugin advances automatically when checks pass. |
| **S6 Delivery** | Delivery checklist; commit notes; `CHANGELOG`; archived specs; `retro.md`; generated HTML report; manual evidence confirmed when high risk; tamper checks confirmed | **G6 human** | Call `flow_submit({ gate: "G6" })`; checks pass and wait for the owner. Owner runs `/flow approve G6` or the delivery card. Push/PR creation is owner-triggered after G6; then the change is archived. Fast route auto-delivers only after all checks pass. |

**Guard behavior supporting the stage contract:** in S0–S3, the built-in `R-STAGE-SRC` rule denies writes outside `.flowgate/changes/{change}/**` (source writes are rejected); unlock is to complete the stage artifacts and call `flow_submit`, or ask the owner for `/flow allow-once R-STAGE-SRC <reason>`. In S4, `R-SCOPE` denies writes outside `task.scope`; unlock is `flow_request_scope_change` plus owner approval. G1/G3/G6 are human-only; the model tool set has no approve, override, or level-lowering tool. Rule evaluation is monotonic: an earlier denial cannot be flipped by a later rule. **Bug-fix lane:** a known bug may use `flow_fix_start` → `flow_verify` RED → scoped fix → GREEN and full regression → `flow_fix_done`, with no seven-stage documents or human gates, but the same scope/evidence guards apply.

## 5. Why the repo guard repair was planned but not applied

The repair plan at [plans/repo-rule-guard.plan.md](../../plans/repo-rule-guard.plan.md) adds a repository-local policy and a deterministic guard in the existing `tools.guard` callback registered through `ctx.inject(['tools'])`, covering filesystem layout, JSON/OpenAPI schema integrity and route-contract alignment. The independent plan review found only one blocking item: **SEC-008** — pre-existing host-side MCP token files remain active; the owner/host has not migrated them to Vault references or recorded an exception.

The owner chose **"Stop at plan and audit only"** when asked how to proceed. Therefore no product code was written or applied. The plan remains `in_review`; SEC-008 is not waived; the repair patch is not represented as implemented.

## 6. Evidence paths

- [plans/repo-rule-guard.plan.md](../../plans/repo-rule-guard.plan.md) and [plans/repo-rule-guard.manifest.json](../../plans/repo-rule-guard.manifest.json)
- [research/repo-rule-guard/research.md](../../research/repo-rule-guard/research.md) and [research/repo-rule-guard/provenance.json](../../research/repo-rule-guard/provenance.json)
- [research/repo-rule-guard/pinned/dsh-tools-guard.md](../../research/repo-rule-guard/pinned/dsh-tools-guard.md)
- [research/repo-rule-guard/pinned/flowgate-stages.md](../../research/repo-rule-guard/pinned/flowgate-stages.md)
- [research/repo-rule-guard/engine-proof.mjs](../../research/repo-rule-guard/engine-proof.mjs)
- [docs/audits/security-structure-audit-2026-12-29.md](security-structure-audit-2026-12-29.md)
- [docs/audits/disposal-record-2026-12-29-vault-sweep.md](disposal-record-2026-12-29-vault-sweep.md)
- [docs/updates/2026-12-29-P-27-03.md](../updates/2026-12-29-P-27-03.md)
- Independent review returns: `.review/returns-repo-rule-guard/`, `.review/returns-repo-rule-guard-r2/`, `.review/returns-repo-rule-guard-r3/`; merged input `.review/merge-repo-rule-guard-r3/`.
