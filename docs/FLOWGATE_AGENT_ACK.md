# FlowGate Agent Acknowledgment — Session-Start Contract (v1)

**Artifact ID:** `FLOWGATE-AGENT-ACK-v1`  
**Status:** active session-start instruction, issued under owner direction 2026-12-31 (P-22 / G-213 / T-905).  
**Owner direction:** *"And you need to review flowgate and provide with me an artifact that all agents will acknowledge when they start a session and it needs to define what Flowgate is and how it works. You need to review each one of the pipeline stages, the documents for each stage, and how one of source of truths establishes the parity in the documents and the files are not to be changed by hand. They are derived from a source of truth. Please review for me the protections we have in place to avoid this policy being violated and can you confirm we have this knowledge graph implemented with the FlowGate install and check if any setup documents exists and confirm the process was followed correct..."*

**Authority boundary.** This document is the agent-facing operating contract and source-grounded guide. It is not a substitute for FlowGate's own source/README, an owner decision record, or the repository review gates. Where this summary and a primary source disagree, the primary source wins; report the drift. Source verification and known gaps are recorded in [the evidence record](audits/aios-flowgate-agent-ack-2026-12-31/evidence.json) and summarised in §7–§8.

**Board:** P-22 / G-213 / T-905 — see the project board (`pm_board`).

---

## 0. Required acknowledgment — first status update of every session

Every root agent and every delegated subagent working in this workspace **must read this artifact and load `.dsh/skills/flowgate-session/SKILL.md` before planning, editing files, or running mutating commands**. In its first status update, the agent must begin with exactly:

> **FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budgets or other budget surfaces without an owner-approved proof-backed record.

For a delegation, the root agent includes this requirement in the subagent prompt and does not accept a subagent return that has not acknowledged it. Acknowledgment is an instruction to the agent, not a technical enforcement mechanism; enforcement is provided by FlowGate's host guard, hashes, ledger and owner gates described below. Acknowledgment does not grant permission to act, approve work, or change budgets.

---

## 1. What FlowGate is

FlowGate is a **DeepSeek Harness (DSH) plugin that enforces a development process in code** for a managed repository. It turns the requirement, design, execution, verification and delivery loop into a gated pipeline. It is not a sandbox and not a replacement for DSH permissions/approvals: DSH controls whether a tool call may run; FlowGate controls whether the process allows that action at this stage. *(FlowGate README.en lines 10, 25–59, 310–340; `docs/03-技术方案.md` §2/§4.)*

Installed on the pinned base (verified 2026-12-31):

| Item | Verified value | Evidence |
|---|---|---|
| Base runtime | `@deepseek-ai/dsh` **0.2.1-rc.5**, isolated pinned home `~/.dsh-pin-0.2.1/home` | pinned runtime `package.json`; [base decision](decisions/2026-12-30-base-pin-rollback-flowgate.md) D-BASE-01/02 |
| FlowGate | package **0.1.0**, source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, `engines.dsh: >=0.2.1-rc.5 <0.3.0` | pinned source `package.json`, `git rev-parse HEAD`; [base assembly](audits/aios-base-platform-assembly-2026-12-30.md) §8.6 |
| Active test profile | `aios-base` (fresh isolated web profile) | pinned profile `package.json`; live host `127.0.0.1:56880` |
| Other pinned profiles | `flowgate-dev` (link to local built source); `flowgate-dogfood` (file tarball); `aios-pilot` is a separate pilot profile without FlowGate | profile manifests and node_modules inspection |
| Daily desktop | `~/.dsh` desktop profile has **no** `dsh-flowgate` dependency; daily `~/.dsh/flowgate/` is absent | daily desktop `package.json`; filesystem check |
| Installed binary provenance | all three pinned profiles' installed `lib/host.js` SHA-256 = `ed727c399a1f14d6f57fd19ea735660c66aac29582f0cfbd118e55e6dc3b5bf8` (1,355,700 B) = built source tree | hash comparison 2026-12-31; source `lib/` is build output, not tracked by git |

The plugin exposes a graphical dock/panel, human authorization cards and owner-only `/flow` commands. The model receives FlowGate tools; **no model tool can approve a gate, grant an override, lower a level, or clear a breaker**. Those actions are reserved to the owner through the panel/card or `/flow` commands. *(README.en lines 55–59, 122–180.)*

### 1.1 Three hard constraints

1. **Ordering:** S0–S3 may write only the current change's stage artifacts; source/test/config writes are rejected. In S4 the agent must claim a task and may write only within that task's declared scope/tests/new-files/deletions. *(README.en lines 55–59, 180–203; `src/core/rules/builtin.ts`; `src/core/state/scope.ts`; `src/core/rules/evaluate.ts`.)*
2. **Evidence:** the plugin itself executes verification (`flow_verify`) and records receipts with command, exit code, test counts and input hashes. Receipts expire when inputs change. Agent-pasted "it passed" and `flow_attach_evidence` are agent claims, not RED/GREEN evidence. *(README.en lines 58, 158–171; `skills/flow-verify/`; `src/core/evidence/`; `src/core/artifacts/checks.ts`.)*
3. **Delivery:** GR, G1, G3 and G6 are human gates by default. The agent has no tool to approve, override or lower a level; pushes/PR creation wait until after G6 and owner action. *(README.en lines 59, 122–180; `src/core/state/stages.ts` lines 124–137; `src/core/engine.ts` `approveGate`.)*

FlowGate supports route modes (full / standard / fast) selected by assessment and deterministic host review; low-complexity normal-risk work may merge G1+G3 or auto-pass G1/G3/G6. The owner can override route. The gates remain FlowGate's; route mode does not grant agents approval authority. *(README.en lines 233–273; `src/core/engine.ts` fast-flow branches; `docs/impl/auto-flow.md`.)*

---

## 2. The single source of truth and parity model

### 2.1 The source of truth

> "FlowGate-produced files all live under `.flowgate/` in the project root; it is the **single cross-session source of truth**: any session, panel and board reads state from here." — `docs/03-技术方案.md` §9.1 line 549; generated `.flowgate/README.md` lines 1–11.

For this repository that directory is the workspace `.flowgate/` (git-ignored; see §8). Its authoritative runtime records are:

- `.flowgate/state/ledger.jsonl` — **append-only** audit ledger; every event is `{seq, at, type, data, prev, mac}`; `seq` is contiguous from 1; `prev` is the SHA-256 of the previous full line (including `mac`); `mac` is HMAC-SHA256 over the canonical event using the host-held ledger key. *(FlowGate `src/core/ledger/ledger.ts` lines 1–22, 170–238.)*
- `.flowgate/state/sessions.json` — cross-session leases for who owns which change. *(FlowGate `src/core/ledger`, `engine.ts`; `.flowgate/state/sessions.json`.)*
- `.flowgate/changes/<id>/status.json` — plugin-owned runtime state: stage, gates, tasks, pending items, overrides/exceptions, frozen artifact hashes, contract snapshot. *(FlowGate `src/core/store/state.ts`; `src/core/types.ts` `ChangeStatus`; `layout.ts` lines 53–146.)*
- `.flowgate/config.yaml`, `.flowgate/project.md`, `.flowgate/project-clarify.md`, `.flowgate/roadmap.md`, and stage artifacts (see §3) — the configuration/project/stage inputs from which state and gates are computed.

The ledger and state are the **process source of truth** for what happened and what is permitted now. `status.json`, the execution plan, handoff, evidence summary, review summary, report, changes index, dashboard, metrics, archive copies and roadmap status columns are **plugin-written derived views**. Group/panel/projection caching is presentation only; the file + host engine are authoritative. *(FlowGate `src/core/store/layout.ts`; `src/core/store/state.ts`; `src/core/engine.ts` lines 794–801, 5651–5660, 5897–5922; `docs/03-技术方案.md` §9.1.)*

### 2.2 What is derived vs what is authored

This distinction matters: not every file under `.flowgate/` is derived, and an agent must not treat this document as saying "nobody ever writes a stage document."

| File / group | Designated writer | Status / parity rule |
|---|---|---|
| `.flowgate/README.md`, `.flowgate/.gitignore`, `config.yaml` scaffold | plugin on init | plugin-owned; `README.md`/`.gitignore` refreshed by plugin; existing `config.yaml` is preserved by scaffold. The owner maintains `config.yaml`; agents may not write it. |
| `.flowgate/project.md` | owner / human edit; `/flow init` generates draft | **protected path**; agent writes denied. Owner reviews/edits it; the current draft is still incomplete (see F-FLOWGATE-SETUP-02). |
| `.flowgate/project-clarify.md`, `.flowgate/roadmap.md` | agent during `roadmap` stage; plugin updates roadmap status | agent-writable only in the roadmap stage; GR archives the PROJECT change; roadmap status for delivery is written by the plugin from progress (`updateRoadmapStatus`). |
| `.flowgate/changes/<id>/clarify.md`, `proposal.md`, `specs/**/spec.md` | agent in **S1** | authored inputs to G1/G3; after human gate approval their raw hashes are frozen in `status.json.frozen`; later edits denied (`R-FROZEN-ARTIFACT`) and detected by gate checks. |
| `.flowgate/changes/<id>/context.md` | agent in **S2** | authored input; frozen with the human-approved set; agents cannot write in later stages. |
| `.flowgate/changes/<id>/design.md`, `risk.md`, `tasks.md` | agent in **S3** | authored inputs to G3; frozen at human approval; `execution-plan.md` (derived) is generated from `tasks.md`/plan. |
| `.flowgate/changes/<id>/execution-plan.md` | **plugin only** | derived from the execution plan; regenerated whenever task/batch state changes. *(engine.ts lines 794–801, 1865–1866; `protected_paths`.)* |
| `.flowgate/changes/<id>/status.json` | **plugin only** | runtime state; atomic write via temp+rename; not agent-writable. |
| `.flowgate/changes/<id>/handoff.md`, `evidence.md`, `review.md`, `report.html`, `analysis.md` | **plugin only** | derived summaries/reports; `analysis.md` is written by the plugin after citation-verified `flow_submit_analysis`; `report.html` is generated on archival. |
| `.flowgate/changes/index.md`, `dashboard.html`, `retro.md`, `metrics/*.json` | **plugin only** | derived index/dashboard/retro/metrics. |
| `.flowgate/changes/**/evidence/**`, `.flowgate/state/**`, `.flowgate/archive/**`, `.flowgate/specs/**`, `.flowgate/rules/**` | **plugin only** | state, evidence logs, archived copies, merged specs, owner-approved rules; agent writes denied. |
| `.flowgate/changes/<id>/<agent files>` in S4–S6 code paths | agent only within the active task card's declared scope/tests/new-files/changes | scope-control rules; final delivery work is governed by G4/G5/G6 and review. |

**The rule in one line:** stage documents are authored by the agent at the designated stage and then validated/frozen; derived state, index, dashboard, report, evidence, review, handoff and execution-plan files are written by the plugin from the source of truth and are **never** to be hand-edited by an agent. The owner may maintain `config.yaml` and `project.md`; a human edit to plugin-owned state is a recovery/tamper event, not a normal workflow.

**Parity mechanics verified:**

- Gate checks parse the authored artifacts and calculate their input hashes; at human gate approval the plugin freezes the raw artifact hashes in `status.json.frozen` (`freeze.ts` lines 131–152, 171–201; `engine.ts` lines 1659–1666). G3/G5/G6 include "frozen artifacts not modified" checks; `R-FROZEN-ARTIFACT` denies direct agent edits after approval (`engine.ts` lines 2280–2292). A bypassed edit is still caught by the `g3.frozenArtifacts` / G5 / G6 checks.
- The plugin writes `execution-plan.md`, `status.json`, `evidence.md`, `review.md`, `handoff.md`, `report.html`, `changes/index.md`, `dashboard.html`, `retro.md` and `metrics` from state/artifacts/ledger. `/flow repair` rebuilds change state from the ledger and artifacts and refuses/animates repairs when the ledger is corrupt; the ledger itself is never rewritten (`engine.ts` repair path lines 5784–5837; `store/repair.ts`).
- Gate and ledger parity is **not** a continuous filesystem mirror: an external/manual edit outside agent tools is detected via frozen hashes, tamper signals and non-agent change tracking, and is confirmed by the owner at G6. It is not prevented at the OS level. See §5 limits.

---

## 3. Pipeline stages, documents and gates

Default route: **roadmap (for a project from zero) → S0 → S1 → S2 → S3 → S4 → S5 → S6 → archived**. Gate order from `src/core/state/transitions.ts` lines 67–72 and `stages.ts` lines 89–137. "Who approves" is the default full route; standard/fast routes may merge or auto-pass described below.

| Stage | What it decides | Who writes what | Exit gate | Gate checks / evidence (source) |
|---|---|---|---|---|
| **Roadmap** (project start only) | Split the project into capability changes, set MVP line, mark C0 engineering skeleton first and dependencies acyclic. | Agent writes `.flowgate/project-clarify.md`, `.flowgate/roadmap.md`; plugin scaffolds the PROJECT change and later updates roadmap status. | **GR — human** | 7 mapped checks: MVP line, task-count limit, every MVP capability mapped, first change C0, dependency graph acyclic/references exist, ≥1 change, project six elements closed. |
| **S0 Kickoff** | Create the change record, suggest complexity/risk, freeze the effective rule/trigger/level/limit contract. | Plugin creates change dir/templates; `status.json` holds the frozen contract. No separate S0 document; the change record and contract are the artifacts. | **G0 — auto** | 4 checks: change dir created, complexity/risk suggested, contract frozen, title + one-line goal non-empty. |
| **S1 Requirements** | Make the goal, boundaries and acceptance verifiable; write the proposal and delta spec; close the six elements. | Agent writes `clarify.md`, `proposal.md`, `specs/<capability>/spec.md`. | **G1 — human** (standard may merge G1+G3; fast route auto-passes G1) | 10 checks: six elements/hypotheses, non-empty "not doing", no vague THEN words, valid delta-spec format, facts have verifiable citations, 0 open questions, each requirement has a testable scenario, clarification rounds ≤ limit, Q&A records what changed, stage skill loaded. |
| **S2 Context** | Give the agent the facts it needs without guessing: project + change context, and a baseline test record. | Agent writes `context.md`; plugin records baseline verification evidence. | **G2 — auto** | 6 checks: required context sections non-empty, `project.md` command executable, baseline recorded, frozen artifacts unmodified, verified citations unchanged/flagged, interface constraints/data models cite source. |
| **S3 Design & breakdown** | Decide how, identify risks, split into small task cards and an executable plan. | Agent writes `design.md`, `risk.md`, `tasks.md`; plugin derives `execution-plan.md` from `tasks.md`/plan. | **G3 — human** (low-complexity normal-risk may merge G1+G3; fast route auto-passes G3) | 14 checks: task-card schema/dependencies/coverage/scope/size, task count, clean worktree, frozen artifacts unchanged, verified citations unchanged, execution plan valid, every task has valid verify command, missing automated tests registered as risk, design options/recommendation when required, traceability matrix covers every scenario, stage skill loaded, 5 risk categories, high-risk low-complexity rollback plan. After approval the human-approved artifact hashes are frozen; S4 begins. |
| **S4 Execution** | Implement one task card at a time: TDD, plugin-verified evidence, scope control, independent review. | Agent writes code/tests only inside the active task card's declared scope/tests/new-files/changes; plugin updates `execution-plan.md`, `evidence.md`, `review.md`, `status.json`; tasks may run inline or via FlowGate-dispatched subagents/worktrees. | **G4 — auto aggregate + TG — per-task gate** | No human gate. Task gate checks fresh RED/GREEN evidence, scope, TDD ordering, review critical/major clearance; G4 is the engine aggregate "all tasks done". Each task's verify group is executed by the plugin (`flow_verify`); unclaimed source writes/undeclared new files/out-of-scope edits are denied. |
| **S5 Verification** | Prove it works without regressions: full verification vs baseline, acceptance evidence, runtime evidence by risk, review hygiene. | Plugin runs full checks/verify groups and writes `evidence.md`, `review.md`, `status.json`; no new agent stage document. | **G5 — auto** | 7 checks: lint/build/typecheck, full tests vs baseline no regression, frozen artifacts unchanged, verified citations unchanged, final review no unresolved critical/major, runtime evidence by risk, every acceptance scenario has passing evidence. On failure, S5 returns to S4 and creates repair task cards for the failed scope. |
| **S6 Delivery** | Make handoff/reproducibility real: delivery checklist, manual-evidence confirmation, tamper and non-agent change confirmation, risk closure. | Agent prepares delivery material (PR description/CHANGELOG as the delivery skill directs); plugin writes `handoff.md`, `report.html`, archive copies, `retro.md`, `metrics/<id>.json`. | **G6 — human** | 9 checks: G5 passed, all tasks complete, frozen artifacts unchanged, manual evidence confirmed, tamper items confirmed, no unresolved critical/major, non-agent changes listed and confirmed, all risks handled, all scenarios have passing evidence. On approval: `stage=archived`, move to archive, generate HTML report; change and artifacts become read-only. |
| **Archived** | Read-only record for retrospective, metrics, dashboard and handoff. | Plugin owns archive and derived artifacts. | — | Archived changes cannot be modified; new work requires a related new change (or rework declaration before archive). |

**Gate check counts.** FlowGate 0.1.0 declares **52 unique gate checks** across GR/G0–G3/G5/G6, 96 ledger event types, 9 stages and 9 gates in the static model (`src/core/state/stages.ts`, `src/core/artifacts/checks.ts`, `src/core/types.ts`). G4/TG are engine-enforced task/aggregate gates rather than entries in that 52-check table. Per-gate rows above reflect the graph's derived check mapping; some checks serve more than one gate.

### 3.1 Special lanes (do not confuse with the seven stages)

- **Read-only analysis (`A-xxx`):** start with `flow_new_change({kind: "analysis"})`; `R-ANALYSIS-READONLY` denies write/create/delete/rename/shell; the agent reads/source-cites and submits via `flow_submit_analysis` (conclusion, proposal, limitations, citations); the plugin verifies citations before writing `analysis.md` and archiving. No test/review/delivery stages. *(README.en lines 152–174, 216–228; `builtin.ts` lines 28–39; `skills/flow-analysis/SKILL.md`.)* Current live **A-001** is an analysis mode (stage S1, read-only).
- **Repair lane (`FIX-xxx`):** for known bugs/incident regressions, `flow_fix_start` declares the symptom/scope (smart admission may derive scope/verify from failed receipts, dirty changes and project commands); RED is reproduced by plugin `flow_verify`, the agent iterates freely inside scope, GREEN is produced, full regression runs, and the fix auto-archives under `.flowgate/fixes/` with a ledger record. It **does not use seven-stage documents or human gates**, but `R-FIX-SCOPE`/`R-FIX-SHELL`/`R-FIX-TOOL` and evidence freshness still apply. New features/requirement changes must use the change lane. *(README.en lines 113, 316; `docs/impl/repair-lane.md`; `skills/flow-debug/`.)*
- **New project from zero:** `flow_new_change({project:true})` creates the PROJECT roadmap change before S0; GR approval is needed before the first change; the first change must be C0 (engineering skeleton). *(README.en lines 25–53; `stages.ts`; `engine.ts` roadmap branches.)*

---

## 4. Protections against policy violation (source-of-truth and hand-edit violations)

The protections are layered: hard tool-call guard, rule data, protected paths, scope/stage controls, artifact/contract freeze, tamper/non-agent detection, ledger integrity and owner gates. No single layer is claimed as absolute (§5).

| # | Protection | What it does | Source |
|---|---|---|---|
| P1 | **Host guard + synchronous `ctx.tools.guard`** | Pre-execute computes the FlowGate decision asynchronously and caches it by call id; the synchronous guard consumes the cache and denies `deny`/`human` decisions; missing cache or internal error in a managed session fails closed. `observe` only relaxes unplanned writes; `safe-mode`/`takeover:off` is the only full bypass (owner recovery; §5). | `src/host/guard/index.ts` lines 4–13, 129–146, 148–265; `.flowgate/config.yaml` / profile patch `takeover: enforce`; README.en lines 195–203, 277–283 |
| P2 | **Data-driven built-in rules / ordered evaluation** | `R-PROTECTED` (non-cancellable), locked mode, read-only analysis, native-delegation block, risk triggers, push, stage policy, scope/new-file/delete, TDD order, project rules, uncovered tools→human, then exceptions/allow-once. First deny wins; later rules cannot flip it. | `src/core/rules/builtin.ts` lines 13–124; `src/core/rules/evaluate.ts` lines 460–712; README.en lines 180–203 |
| P3 | **Protected paths / plugin-owned state** | Agents cannot write `.git/**`, `.flowgate/state/**`, config, `project.md`, specs, rules, archive, metrics, retro, dashboard, changes index, status/execution-plan/handoff/evidence/review/report/analysis and evidence logs; only the current stage's own artifact set is exempted for agent writes. `R-PROTECTED` cannot be cancelled by a one-time override. | `src/core/state/scope.ts` lines 18–135; `src/core/rules/evaluate.ts` lines 497–506, 679–708, 743–765; `layout.ts` |
| P4 | **Stage/write ordering and task scope** | S0–S3 block source/test/config writes; S4 requires an active task and only permits task scope/tests/new-files/changes; S5 remains within task scope; archived is read-only; S6 only delivery files; undeclared new files/deletes/renames denied. | `scope.ts`; `evaluate.ts` lines 568–646; `builtin.ts` lines 50–112; README.en lines 55–59, 195–203 |
| P5 | **Frozen contracts and artifacts** | Contract (rules/triggers/levels/limits) snapshots at change creation; config edits affect new changes only. Human gate approval freezes the raw hashes of approved artifacts; `R-FROZEN-ARTIFACT` denies later edits, and G3/G5/G6 verify hashes even if the guard is bypassed. Rework/plan change is the legitimate unfreeze route. | `src/core/store/freeze.ts` lines 25–78, 131–214; `engine.ts` lines 528–537, 1659–1666, 2280–2292; `scope.ts` `BUILTIN_PROTECTED_PATHS` |
| P6 | **Tamper detection and non-agent change attribution** | Tamper signals identify skipped tests, removed assertions, removed test files and changed test/CI/lint/coverage config; they become pending TM items/review inputs and G6 confirmations rather than silent passes. Before/after shell snapshots attribute agent changes; edits between calls are recorded as `external` and require owner confirmation at G6. | `src/core/tamper/index.ts` lines 1–179; `src/host/postcheck/index.ts` lines 1–16; `engine.ts` lines 2714–2763, 5400–5416; G6 checks |
| P7 | **Evidence freshness** | `flow_verify` is the only recognized RED/GREEN receipt producer; receipts carry command, exit code, test counts and input hashes; inputs changed ⇒ stale; S5 compares full results to the S2 baseline and requires each acceptance scenario covered; `flow_attach_evidence` is explicitly an agent claim and never substitutes. | README.en lines 58, 158–171; `skills/flow-verify/`; `src/core/evidence/`; `checks.ts` G5/G6 |
| P8 | **Append-only ledger with hash chain + HMAC; locked mode** | Every event is appended with sequence, previous-line SHA-256 and HMAC-SHA256 using a host-held key outside the repo; `verify()` checks sequence continuity, prev chain and every MAC. A corrupt/unverifiable ledger or state puts the engine in locked mode (`R-LOCKED`), denying writes; `/flow repair` rebuilds state from ledger/artifacts and never rewrites the ledger. | `src/core/ledger/ledger.ts` lines 1–22, 170–238; `engine.ts` lines 343–372, 2146–2155, 5784–5837; `docs/03` §9.1 |
| P9 | **Cross-session leases** | The first active session holds the change lease; another session's writes are denied with `R-LEASE` while the lease is live; takeover requires explicit owner/command action and is logged (`session.takeover`). | `engine.ts` lines 478–480, 5339–5505; `.flowgate/state/sessions.json`; README.en command table |
| P10 | **Owner-only gates and exceptions** | Model tools cannot approve, override, lower levels or clear blockers; human gates and pending items are handled through the panel/card or `/flow` commands. Exceptions and allow-once are owner actions, revocable/one-use and logged; risk triggers and push/action escalation require owner confirmation. | README.en lines 59, 122–180; `src/host/commands/index.ts`; `engine.ts` `approveGate`/pending handling; `builtin.ts` |
| P11 | **Recovery ladder (controlled escape hatch)** | `host:recover` supports safe-mode sentinel, module switches, takeover modes (`enforce` / `observe` / `off`) and plugin remove; recovery does not delete `.flowgate/`; safe-mode forces takeover off and skips guard/delegation/gates/dispatch for recovery. Current pinned test account has no safe-mode sentinel and profile patch `takeover: enforce`. | `docs/impl/host-recovery.md` lines 7–18, 62–81; `.flowgate`/profile check 2026-12-31 |
| P12 | **Human review/plan gates** | Code/policy/schema work uses the repo plan-review/completed-work gates and owner approval through Watchdog; the review artifact supplements but does not replace those gates. Budget changes use the separate owner-approved proof gate in [Budget Change Control v1](decisions/2026-12-31-budget-change-control.md). | `AGENTS.md`; [PROJECT_UPDATES.md](PROJECT_UPDATES.md); [Watchdog review artifacts](decisions/2026-12-30-watchdog-review-artifacts.md); [budget change control](decisions/2026-12-31-budget-change-control.md) |

### 4.1 What the protections do not guarantee — do not overclaim

- **They are tool-call guards, not an OS sandbox.** A human or an out-of-band process can edit files on disk. FlowGate detects many such edits through frozen hashes, tamper signals, external-change attribution and G6 confirmation; it does not make files physically immutable. The owner may edit `config.yaml` and `project.md` by design.
- **`safe-mode` and `takeover: off` disable blocking.** `observe` relaxes only `R-NO-CHANGE`; `safe-mode` (startup sentinel) is the full bypass and is only for recovery. The current test account has none active and is `enforce`; a future agent must not create safe-mode to bypass a gate.
- **Not every stage artifact is plugin-derived.** `clarify.md`, `proposal.md`, incremental specs, `context.md`, `design.md`, `risk.md`, `tasks.md`, `project-clarify.md` and `roadmap.md` are authored by agents/owner at their stages and then gated/frozen. The "never hand-edit" rule applies to plugin-owned/derived files and to frozen approved artifacts after approval.
- **Misclassification:** unknown/MCP tools are sent to the owner (`R-MCP`); coverage is not a proof that every possible write path is recognized. Sandboxes/approvals should still be used where the host supports them. *(README.en lines 277–283.)*
- **Parity checks happen at gates and repair, not as a continuously running watcher over every file.** The ledger is the audit record; disk-level manual edits are detected at check time and by external-change tracking, not instantly prevented.
- **Rule misfire downgrade:** at ≥20 intercepts and >5% misfire, a rule can be downgraded to a hint (one action allowed, `rule.hinted`, enters retro). This is deliberate, logged, and the owner can change config/exceptions. *(README.en lines 318–322.)*

---

## 5. Current test-account state (observed 2026-12-31)

- **Host:** pinned `aios-base` running at `http://127.0.0.1:56880`; unauth GET 401; live UI shows FlowGate panel with **A-001 — Review pinned DSH 0.2.1-rc.5 host-only plugin contract**, 0 Scoping done / G0 passed, 1 Clarify current / G1 pending, seven-stage pipeline, 1/7 done. Screenshot: [pinned-flowgate-live.png](audits/aios-flowgate-agent-ack-2026-12-31/pinned-flowgate-live.png).
- **`.flowgate/`:** initialized; `config.yaml` budgets are original defaults `low 200000 / medium 600000 / high 1200000 / ultra 2000000`; `project.md` generated draft; ledger **28 entries**, seq 1 `flow.init` through seq 28; `changes/A-001` has `clarify.md`, `proposal.md`, `handoff.md`, `status.json`; `dashboard.html`, `changes/index.md`, `state/sessions.json` exist.
- **A-001:** kind `analysis`, complexity `low`, risk `normal`, stage `S1`, lifecycle `active`, only G0 passed; RK-1/RK-2/RK-3 are all `approved`; `tokenUsage` 396,164; contract snapshot retains original budgets; no `frozen` artifacts yet. **A-001 has not completed through G1/S2–S6; only S0→S1 and risk-takeover enforcement have been exercised.** Ledger event types present: `flow.init`, `change.created`, `gate.passed`, `stage.entered`, `change.updated` ×12, `budget.exceeded` ×3, `rule.denied` ×3 (all `R-BUDGET`), `risk.approved` ×3, `gate.approved` ×3. *(No `artifacts.frozen` yet because no human gate has been approved.)*
- **Known state gap:** `/flow init` test command was corrected from detected `npm test` to `node --disable-warning=ExperimentalWarning --test`; `project.md` still has module responsibilities/encoding/forbidden/reusable sections marked `待确认` / owner to supply. See F-FLOWGATE-SETUP-02.
- **Isolation and key:** ledger key exists only under pinned home `~/.dsh-pin-0.2.1/home/flowgate/ledger.key`; content was not read. Daily `~/.dsh/flowgate/` absent; daily desktop has no FlowGate dependency. No safe-mode sentinel; profile patch `takeover: enforce`.

---

## 6. Knowledge graph — implementation status with this FlowGate install

**Confirmed: a governance knowledge graph is implemented in this repository and reads the pinned FlowGate install read-only.** It is *not* part of the FlowGate plugin itself; it is a separate derived/rebuildable SQLite projection in this repo: [`lib/governance-graph.js`](../lib/governance-graph.js), [`scripts/governance-graph.mjs`](../scripts/governance-graph.mjs), [`settings/governance-graph.json`](../settings/governance-graph.json). The graph never writes `.flowgate/` and never reads the ledger key.

**Rebuilt from the current pinned sources and live `.flowgate` state 2026-12-31 (latest rebuild includes Container artifact r4):**

- **Build:** `b_8c3527770166b3de` → `~/.dsh/aios/governance-graph.sqlite` (earlier in the day the DB was stale at `b_045db508474e9b12`, ledger seq 21; it was rebuilt, first to `b_fe254a7517e043d4`, then to the current build after Container artifact r4 was appended).
- **Size:** **664 nodes, 1,555 edges**; content digest `2f2f03e60c76597e8d881db6d2e30a5fa6504ff6895b16c34a0358dc318a986f`; **parity pass**; **integrity 9/9 pass**; **17 gaps**.
- **FlowGate static model:** **188 source-only nodes** — 9 stages, 9 gates, 52 gate checks, 96 ledger event types, 22 artifacts — read from pinned source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`. The static model is labelled `source-only`, not runtime-bound.
- **FlowGate live state:** **32 observed nodes** — `flowgate:live:project` (VERIFIED), `flowgate:live:config` (VERIFIED), `flowgate:live:ledger` + 28 ledger entry nodes (UNVERIFIED observed, head seq 28, chain `prev` linkage intact; `hmacVerified=false`), and `flowgate:live:change:A-001` (UNVERIFIED observed). Source `FLOWGATE-LIVE` at `.flowgate`.
- **Container loop:** 9 design nodes, 39 DESIGN edges across 9 stages/9 gates, 1 live Container, **runtime bindings 0**; **4 container artifact revisions verified** (r1 S0 pending; r2–r4 S1 active; latest r4 digest `cb7e4b5aaf0fa79f72de787d14d4ef714d941f4e08b4c9b8ba749404a32df2e5`, recorded 2026-12-31T11:04:39.865Z, S1/G1 in-progress; appended by CLI from live state at FlowGate ledger seq 28; `verify` PASS). The live Container `cnt_ac9da952e2f2` is still a flat record (no `kind`/parent/members).
- **Gaps that remain (do not claim closed):** `flowgate.runtime-binding` (no Container/Worker/Delegation/ExecutionEvent records linking FlowGate IDs; no end-to-end binding), `flowgate.schema-versioning` (no schemaVersion; version-gated adapter required), `flowgate.hmac-unverified` (builder keyless; HMAC not verified), `aios.container.docs-unpinned`, `container.loop.design-only`, `aios.runtime-split` (Container service exists only in 0.4-targeted native plugin; pinned 0.2.1 FlowGate host has none), guard denials unpersisted, execution events absent, identity authorities, DSH agent-loop extractor deferred, RuleGraph boundary, standards crosswalk empty, and the aiosdocs source-not-clean/crossreference gaps. Full list from `node scripts/governance-graph.mjs status` / `parity`.
- **Finding F-FLOWGATE-GRAPH-01:** FlowGate static nodes/edges use `evidence_ref` values such as `governance/flowgate/README.en.md` and `governance/flowgate/src/core/...`; under the configured `--sources ~/.dsh-pin-0.2.1/refs` there is **no** `governance/flowgate` directory (only `agaf`, `agf-standards`, `aios-governing-docs`, `trace`). The actual FlowGate source is `../src/dsh-flowgate` relative to `refs`. Parity passes because static FlowGate evidence-ref existence is not checked. This must be fixed before citing those particular graph evidence refs as resolvable; the underlying FlowGate source files themselves were reviewed directly and exist.

**Commands used:**

```powershell
node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs build `
  --sources ~/.dsh-pin-0.2.1/refs --flowgate ~/.dsh-pin-0.2.1/src/dsh-flowgate `
  --flowgate-state .flowgate --storages ~/.dsh/storages --db ~/.dsh/aios/governance-graph.sqlite
node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs parity
node --disable-warning=ExperimentalWarning scripts/governance-graph.mjs status
```

*(On this Windows host, the build's read-only `git rev-parse` probes need full-access execution; the builder does not read secrets or write sources.)*

---

## 7. Setup documentation and source-grounding verification

### 7.1 Where the setup source of truth lives

1. **FlowGate upstream README** — `~/.dsh-pin-0.2.1/src/dsh-flowgate/README.en.md` (and `README.md`): one-sentence definition, stage table, three constraints, **Quick start** (lines 61–91) and initialization flow (lines 93–107).
2. **README-attached setup SOP** — `~/.dsh-pin-0.2.1/src/dsh-flowgate/docs/impl/dev-loop.md` (path relative to the pinned FlowGate source; README.en line 63 explicitly points to it): three hard rules, desktop/dev/dogfood/rescue profile roles, fixed "change → smoke → pack → install dogfood → restart" SOP with `pnpm verify:host` as the hard gate, rollback, and validation script list.
3. **Compatibility record** — FlowGate `docs/compat/0.2.1-rc.5.md` (linked from README/upstream compatibility docs), which the owner base decision cites for DSH 0.2.1-rc.5 compatibility.
4. **Local owner decisions/evidence** — [base pin decision](decisions/2026-12-30-base-pin-rollback-flowgate.md) (D-BASE-01..07), [base platform assembly audit](audits/aios-base-platform-assembly-2026-12-30.md) §8, [FlowGate in-place owner direction](decisions/2026-12-30-flowgate-in-place-owner-direction.md), and [FlowGate in-place evidence](audits/aios-flowgate-in-place-2026-12-30.md).

The project root [README](../README.md) now carries a **FlowGate governance and source-of-truth parity** summary that points to this artifact and distinguishes implemented vs target capability. The upstream README + dev-loop remains the setup SOP source, and the local `aios-base` procedure is recorded in the owner decisions/audits above. The README parity review is [aios-readme-container-parity-2026-12-31.md](audits/aios-readme-container-parity-2026-12-31.md).

### 7.2 Claim verification matrix

Status meanings: **VERIFIED** = observed directly against current files/runtime or reproduced; **PARTIAL** = observed but incomplete or only prior record; **GAP** = required evidence/step missing or contradicted.

| Claim (source) | Verification performed | Result |
|---|---|---|
| Base pins the runtime FlowGate declares: DSH 0.2.1-rc.5 for FlowGate 0.1.0 (`engines.dsh >=0.2.1-rc.5 <0.3.0`); rollback was owner-directed (D-BASE-01; README quick start requirements). | Pinned runtime `package.json` version = `0.2.1-rc.5`; pinned source package `engines.dsh` and version; source HEAD `0ac2d48f…`; audit §8.6; profile runtime boot. | **VERIFIED** |
| Daily `desktop` profile must not be linked to workspace source; use isolated profiles for dev/trial (`README.en` lines 61–71; `dev-loop.md` §0–§1). | Daily desktop `package.json`: no `dsh-flowgate` dependency; pinned home and profiles separate under `~/.dsh-pin-0.2.1`; no daily `~/.dsh/flowgate/`. | **VERIFIED** |
| Three profile roles: dev uses `link:<repo>`, dogfood uses packed `file:<tgz>`, daily uses known-good published package; do not upgrade dogfood before `verify:host` (`dev-loop.md` lines 20–30, 70–95, 131–148). | Actual manifests: `flowgate-dev` dependency `link:...src/dsh-flowgate`; `flowgate-dogfood` `file:...dsh-flowgate-0.1.0.tgz`; `aios-base` `file:...tgz`; each profile installs the same built `lib/host.js` hash `ed727c39…`. `flowgate-dev`/`flowgate-dogfood` exist and audit §8.3 records boot HTTP 200 + FlowGate markers. | **VERIFIED for profile install/composition; GAP for the `verify:host` gate evidence** — no local `pnpm verify:host`/`smoke-host` result is recorded in project audits before installing the dogfood/base tgz; the recorded proof is boot/HTTP/dump-config (audit §8.3–8.4, D-BASE-05 explicitly says boot proof is not full feature proof). The upstream README reports its own `verify:host` passing for its build; it does not prove the local install gate was run. |
| Fresh `aios-base` should be created from the shipped `web` template; install FlowGate; confirm with `--dump-config`; start it (`README.en` lines 61–91; local D-BASE-03/8.6). | Profile package has `dsh-base`, `dsh-web-app`, `dsh-flowgate`; `aios-base` uses local pinned tarball. `--dump-config` exit 0 for all three profiles: FlowGate matches 24 (`aios-base`) and 22 (`flowgate-dev`, `flowgate-dogfood`). Audit §8.6 records boot 200/markers. Current host listening on 56880; live UI shows FlowGate. | **VERIFIED with recorded deviation:** `aios-base` uses the pinned source tgz, not ROADMAP/README's npm or link example; this matches the later owner-directed pin correction (assembly §8.6) because npm 0.1.0 is an older commit (`c193e980…`). D-BASE-03's text still says "published npm 0.1.0" for `aios-base` — stale documentation, live manifest and §8.6 win. |
| Use the pinned CLI / isolated home; ledger key must not land in daily home; `ledgerKeyPath` is set in the profile patch (`dev-loop.md` isolation note; audit F-FLOWGATE-01). | `aios-base/cordis.patch.yml`: `enabled: true`, `ledgerKeyPath: ~/.dsh-pin-0.2.1/home/flowgate/ledger.key`, `takeover: enforce`; pinned key exists under pinned home; daily key dir absent. Key content not read. | **VERIFIED** |
| Initialize FlowGate on the project and bind to the repo workspace/session (`README.en` lines 93–107; audit in-place §2). | `.flowgate/config.yaml`, `project.md`, `README.md`, `state/ledger.jsonl` exist; ledger seq 1 `flow.init` root = repo; current ledger seq 28; `.flowgate/state/sessions.json` lease on `session-40f0c064-…` for A-001; live UI on 56880 shows the repo workspace and FlowGate panel with A-001. | **VERIFIED** (one main-session-per-host binding: the repo session must be first; audit F-FLOWGATE-02 and current live UI) |
| Review/fill `project.md` after init: commands, conventions, forbidden paths, reusable modules (`README.en` lines 95–107; audit F-FLOWGATE-03/04). | `.flowgate/project.md`: title/stack/test command are filled; module responsibilities for docs/lib/scripts/services/test = `待确认`; coding conventions, forbidden, reusable modules = `待负责人补充`. Only test command corrected from `npm test` to `node --disable-warning=ExperimentalWarning --test`. | **PARTIAL / GAP F-FLOWGATE-SETUP-02** — draft not finalized. No known built-in test command beyond `test`; current gates that require `project.md` executability may pass because all five dirs exist but conventions remain unfilled. |
| FlowGate should actually gate: unplanned writes denied; over-budget risk blocks writes; owner approves risks. | Audit in-place §6.1 records live `R-NO-CHANGE` denial of `flowgate-denial-probe.txt` (file absent); ledger has 3 `rule.denied` events `R-BUDGET` at seq 10/12/23 and 3 `risk.approved`/`gate.approved` events; live A-001 S1 G1 pending; status/token 396,164; no source changed. | **PARTIAL** — enforced denials/approvals observed; full S1–S6 completion, task gates, `flow_verify`/G5/G6, repair lane and delivery have **not** been exercised on this account. |
| FlowGate ledger is tamper-evident (hash chain + HMAC); corrupt ledger locks writes. | Graph rebuild keyless checks `prev` chain for 28 entries and reports no `live-ledger-chain-break` gap; source `ledger.ts` verify sequence/prev/HMAC; profile patch uses pinned key. HMAC itself was not verified by us because the key was not read; graph reports `hmacVerified=false`, gap `flowgate.hmac-unverified`. | **PARTIAL / UNVERIFIED HMAC** — sequence/prev chain observed; HMAC authenticity unverified in this check. |
| FlowGate knowledge graph implemented with the install and live `.flowgate` state (owner question; existing G-205). | Rebuilt `b_8c3527770166b3de`; 664 nodes/1,555 edges; parity pass; integrity 9/9; static FlowGate nodes 188; live nodes 32; 28 ledger entries; A-001 node; container revisions 4. | **VERIFIED implementation; gaps remain** — see §6; graph is separate from plugin, keyless, read-only; runtime binding 0; static evidence-ref path defect F-FLOWGATE-GRAPH-01. |

### 7.3 Setup findings (carry forward; do not claim these are closed)

1. **F-FLOWGATE-SETUP-01 — `verify:host` gate not evidenced for the local pinned installs.** `dev-loop.md` lines 70–95 and 131–148 make `pnpm verify:host` a mandatory gate before packing/upgrading dogfood, and README feature status claims it passed in upstream builds. Project records for the pinned base report install exit 0, `--dump-config` exit 0, and boot HTTP 200/markers/clean logs (assembly §8.2–8.3) but no local `verify:host`/`smoke-host` run. Treat the local install as **boot/load/live-UI verified**, not as having satisfied the SOP's real-host regression gate until that command is run and logged.
2. **F-FLOWGATE-SETUP-02 — `project.md` is an unfinished init draft.** Module responsibilities and conventions are still placeholders; README quick start expects the owner to review/fill it. This does not stop the current read-only analysis or the tested R-NO-CHANGE/R-BUDGET enforcement, but it weakens project-context guidance and the project-level gates that rely on `project.md`.
3. **F-FLOWGATE-SETUP-03 — documentation drift on `aios-base` source.** D-BASE-03 says `aios-base` installs published npm `dsh-flowgate@0.1.0`; the later owner-directed pin correction (assembly §8.6) and actual manifest use the pinned source tgz. Live manifest + §8.6 are current; update the stale decision wording or add a superseding note in a governed change.
4. **F-FLOWGATE-GRAPH-01 — static FlowGate evidence refs do not resolve.** See §6. The graph's 188 static FlowGate nodes carry `governance/flowgate/...` evidence paths that do not exist under the configured `refs` root; parity currently passes because those refs are not checked. Fix the path mapping and add an evidence-ref existence check (or stop claiming those refs as resolvable) before relying on graph evidence links for citation.

**Bottom line on "was the setup process followed correctly?":** the **core installation/isolation/boot/live-binding process is verified** against the pinned README/dev-loop and local owner decisions, with recorded deviations for `aios-base` using the pinned local tgz and the `ledgerKeyPath` override. It is **not fully confirmed** against the README-attached dev-loop SOP because the mandatory `verify:host` gate has no recorded local run, and `project.md` remains an unfinished draft. The live FlowGate instance is real and enforcing at S1; the full pipeline has not yet been completed end-to-end.

---

## 8. Agent behavior contract

### Must do

1. Read this artifact and load `.dsh/skills/flowgate-session/SKILL.md`; begin the first status update with the acknowledgment in §0.
2. Before governed work, call `flow_status`; understand the current stage, gate, task and pending items. Use FlowGate tools (`flow_new_change`, `flow_task_start`/`flow_dispatch_next`, `flow_verify`, `flow_submit`, `flow_task_done`, etc.) for transitions. When in doubt, read the stage's built-in skill (15 skills; `README.en` lines 216–231) and the pinned FlowGate README at `~/.dsh-pin-0.2.1/src/dsh-flowgate/README.en.md` rather than improvising.
3. Use `flow_new_change` for new work; use `kind: "analysis"` for read-only analysis; use `flow_fix_start` for known bug fixes (repair lane); do not pretend a feature is a bug. Never create native delegation; use `flow_dispatch_next` or `flow_investigate`.
4. Write only the current stage's designated artifacts or the active task's declared files/tests/new-files/changes. Let the plugin write `status.json`, `execution-plan.md`, `evidence.md`, `review.md`, `handoff.md`, `report.html`, index/dashboard/metrics/archive and state files. Report manual edits to `config.yaml`/`project.md` through the owner; do not attempt them as an agent.
5. Verify with `flow_verify`; do not treat agent-run output or `flow_attach_evidence` as RED/GREEN evidence. Do not weaken tests, skip assertions, or edit CI/test/lint/coverage config to make gates pass.
6. Treat human gates, risk triggers, scope changes, exceptions, allow-once and rule proposals as **owner decisions**. Explain the reason/unlock; wait for the owner route (panel/card or `/flow` command). A chat remark is not owner approval; the owner decision must be recorded through the authorized route.
7. Check the stage's gate before submitting; if denied, read the `ruleId` and `unlock`, correct the cause or ask the owner. Do not retry the same denied action unchanged or try a different tool/shell path to bypass it.
8. For any budget change: stop. Use [Budget Change Control v1](decisions/2026-12-31-budget-change-control.md) and its proposed `aios.budget-change/1` format; no budget surface is changed without an owner-approved proof-backed record. The D-BUDGET-01 raw-token ladder is **not approved**. Do not edit `.flowgate/config.yaml` budgets directly.
9. For changes to this repository (AI OS Desktop), also follow [AGENTS.md](../AGENTS.md), [docs/PROJECT_UPDATES.md](PROJECT_UPDATES.md), the plan-review/completed-work review gates, and Watchdog owner decisions. FlowGate governs the process; it does not replace the repository's review gates or the owner's authority.
10. If you discover a policy violation, drift, failed gate, missing evidence or conflicting source, **report it with the source locator**; do not edit evidence/state to make it look consistent.

### Must not do

- Do not hand-edit `.flowgate/state/**`, `ledger.jsonl`, `sessions.json`, `status.json`, `config.yaml`, `project.md`, `execution-plan.md`, `handoff.md`, `evidence.md`, `review.md`, `report.html`, `analysis.md`, `changes/index.md`, `archive/**`, `metrics/**`, `retro.md`, `dashboard.html`, `specs/**`, `rules/**`, the generated `.flowgate/README.md` or `.gitignore`, or any frozen artifact.
- Do not use shell commands, scripts, patches, MCP tools, native delegation, symlinks or another tool path to write a protected path or bypass the guard. The guard covers managed tool calls; intentional bypass attempts are a governance violation even where detection is not immediate.
- Do not treat a previous approval, risk approval, route mode, agent claim, audit recommendation or chat message as current approval for a different action. Do not forge `status.json` or re-run harnesses to paper over failures.
- Do not run safe-mode / takeover off to bypass a gate; safe-mode is recovery only, owner/ops-controlled. Do not modify profile config, ledger key, or credentials.
- Do not claim a change is verified/parity-backed just because it is "proposed," "in the plan," or measured by proxy. No budget or parity claim without the proof bundle and measured evidence described in [Budget Change Control v1](decisions/2026-12-31-budget-change-control.md).

---

## 9. Sources and verification record

- **FlowGate source pins:** commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`; package `dsh-flowgate@0.1.0`; pinned source root `~/.dsh-pin-0.2.1/src/dsh-flowgate`; installed `lib/host.js` SHA-256 `ed727c399a1f14d6f57fd19ea735660c66aac29582f0cfbd118e55e6dc3b5bf8` in all three profiles.
- **FlowGate primary references:** `README.en.md` lines 10, 25–59, 61–121, 122–180, 180–203, 205–231, 277–283, 310–340; `docs/03-技术方案.md` §9.1 lines 549–592; `docs/impl/dev-loop.md` lines 10–30, 70–95, 131–148, 161–171; `docs/impl/host-recovery.md` lines 7–18, 62–81; `docs/compat/0.2.1-rc.5.md`; `src/core/state/stages.ts`; `transitions.ts`; `store/layout.ts`; `store/freeze.ts`; `store/state.ts`; `ledger/ledger.ts`; `rules/builtin.ts`; `rules/evaluate.ts`; `state/scope.ts`; `host/guard/index.ts`; `host/postcheck/index.ts`; `core/tamper/index.ts`; `host/commands/index.ts`; `engine.ts` cited line ranges above.
- **Project primary references:** [base pin decision](decisions/2026-12-30-base-pin-rollback-flowgate.md); [base assembly audit](audits/aios-base-platform-assembly-2026-12-30.md) §8 (including §8.6 pin correction); [FlowGate in-place owner direction](decisions/2026-12-30-flowgate-in-place-owner-direction.md); [FlowGate in-place evidence](audits/aios-flowgate-in-place-2026-12-30.md); [governance adoption](decisions/2026-12-30-approved-governance-adoption.md); [budget change control](decisions/2026-12-31-budget-change-control.md); [AGENTS.md](../AGENTS.md); [PROJECT_UPDATES.md](PROJECT_UPDATES.md).
- **Verification record:** [docs/audits/aios-flowgate-agent-ack-2026-12-31/evidence.json](audits/aios-flowgate-agent-ack-2026-12-31/evidence.json) contains the machine-readable checks, hashes, build IDs and findings. Live UI screenshot: [pinned-flowgate-live.png](audits/aios-flowgate-agent-ack-2026-12-31/pinned-flowgate-live.png).
- **Scope of verification:** verified on 2026-12-31 against current pinned profiles, live host `.flowgate` state, rebuilt governance graph, and primary source text. Not performed: full upstream FlowGate test suite rerun, local `pnpm verify:host`, full S1–S6 pipeline completion, HMAC verification with the key, or runtime Container/Worker binding. Do not infer those as done.

---

**End of `FLOWGATE-AGENT-ACK-v1`.** Acknowledgment phrase: `FLOWGATE ACK v1 — read and accepted.`
