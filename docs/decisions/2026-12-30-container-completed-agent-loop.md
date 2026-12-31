# Container-completed agent loop: FlowGate source-only, containers end to end

- **Recorded:** 2026-12-30 (working date)
- **Authority:** human owner (Jason Trindade), owner message of 2026-12-30:
  > "for the Flowgate model, it looks like our container model essentially completes the loop so Flowgate is source only but with our containers it is end to end."
- **Status:** **Owner direction recorded.** D10 in Watchdog artifact `UPD-2026-12-30-P22-03` is recorded as `A` by owner (FlowGate source-only; containers complete the loop; no FlowGate 0.4 port required for this path). D11 (`A`, registry-hygiene amendment first) was recorded separately by the owner in the same Watchdog artifact. The container side of the loop is **not yet operational as an end-to-end trace** — see §4 gaps. This record does not change the pinned base, profiles or code.
- **Related:** [governance graph Phase-1 proposal](2026-12-30-governance-graph-phase1-proposal.md); [approved governance adoption](2026-12-30-approved-governance-adoption.md); [role matrix adopted](2026-12-30-container-role-matrix-adopted.md); [Super Container](2026-12-30-super-container-product-bundle.md); [container first-class](2026-12-30-container-first-class.md); [AIOS surfaces audit](../audits/governance-graph/05-aios-surfaces.md); [FlowGate audit](../audits/governance-graph/04-flowgate.md); [parity research](../audits/aios-governance-knowledge-graph-research-2026-12-30.md).

## 1. Decision

| ID | Decision |
|---|---|
| D-CONTAINER-14 | **FlowGate is the source-only process model for the agent loop; it is not ported or modified to provide runtime binding.** FlowGate's gates, task cards, artifacts, evidence receipts, review verdicts and HMAC ledger (pinned `0ac2d48…`, DSH 0.2.1-rc.5 base) remain authoritative for process definitions and source references. The governance graph models FlowGate nodes/edges as `status: source-only`. No FlowGate 0.4 port is required for the container-completed loop. |
| D-CONTAINER-15 | **The Container model completes the loop end to end at runtime.** The runtime loop is: Governance Container pins sources/docs/associations → Super Container is the shipped product → per-repo child Containers pin repository/docs/connections/resources → Host Container hosts reusable Workers → a Worker is deployed into the target repo Container with a task-scoped delegation (targets, expiry, budget, permitted operations, revocation) → the Worker/Agent executes through DSH tool/session/guard paths → execution events and evidence are recorded → results return to the FlowGate gate/task/receipt and review path → the Super Container releases the product. |
| D-CONTAINER-16 | **The container model owns runtime authority and evidence; FlowGate owns process definition and source truth.** Container grants/policies/delegations authorize what an identity may do in a Container; Host/Container guards enforce it; execution events record what happened (authorizing human, Host, Agent, Worker, delegation, Container, task, target, policy revision, outcome, reason, usage). FlowGate supplies the process contract and gate/artifact/receipt IDs that the runtime references. Neither side silently overrides the other; no agent/worker owns or manages a Container. |
| D-CONTAINER-17 | **Cross-links are references by stable IDs, not FlowGate modification.** Graph edges bind `flowgate:change/task/receipt` to `aios:container`, `aios:worker`, `aios:delegation` and `aios:execution-event`; runtime events carry the relevant FlowGate change/task IDs when the work is governed. FlowGate remains unchanged; the Container/execution-event schema carries the binding fields. |
| D-CONTAINER-18 | **End-to-end is claimed only when both sides have recorded evidence.** FlowGate source-only nodes are never presented as runtime-bound. Container/Worker/Delegation/ExecutionEvent nodes are `DESIGN` until implemented and extracted from real records. A parity pass requires every executed FlowGate task/receipt to resolve to an authorized container/worker execution event plus evidence, and every governed runtime execution to resolve to the active policy/delegation and a process record. Missing links are reported as gaps, never filled by inference. |

## 2. Completed loop

```mermaid
flowchart LR
  GC["Governance Container<br/>pinned sources, docs, associations"] --> SC["Super Container<br/>product to ship"]
  SC --> RC["Repo / child Containers<br/>pinned repo, docs, connections, artifacts"]
  FG["FlowGate process model (source-only)<br/>changes, gates, tasks, artifacts, receipts, ledger"] -. "process contract + IDs" .-> HC
  HC["Host Container<br/>trusted runtime, reusable Workers"] --> W["Worker deployment<br/>task-scoped delegation"]
  RC --> W
  W --> EX["Execution events<br/>tool calls, approvals, guard decisions, outcomes, usage"]
  EX --> EV["Evidence + receipts"]
  EV -. "bound by FlowGate change/task IDs" .-> FG
  SC --> REL["Product release<br/>member Containers + pinned revisions"]
```

## 3. Loop legs: FlowGate source vs Container runtime

| Loop leg | FlowGate (source-only) | Container model (runtime, target) | Status today |
|---|---|---|---|
| Process definition, stages, gates, checks | 7-stage pipeline, GR/G0–G6/TG, 52 checks, 96 declared ledger event types, risk/takeover/repair rules (`0ac2d48`) | Gates/approvals become container workflow steps referencing FlowGate IDs | FlowGate source installed on 0.2.1 base; loop not initialized (`.flowgate/` absent) |
| Resource pinning | Project/repo context, docs, change artifacts | Governance Container pins associations/repos/docs at commits; repo Containers pin repo/docs/connections/artifacts; Super Container membership | Governance Container manifest only; `aios.container/1` has no commit pins/multi-doc/associations; live container docs `null` |
| Authority and delegation | Human gates GR/G1/G3/G6, owner approvals, FlowGate guard | Host Container, reusable Worker identities, task-scoped capability/delegation, revocation, Container grants/policies, AGAF/AGF-aligned tickets | Only human `admin`/`user` Container grants and manual worker-session attachment exist on 0.4; machine identities, delegation, Workers are **DESIGN** |
| Execution | Task cards with scope/tests/verify groups; FlowGate guard in the 0.2.1 session | Host/Worker executes inside repo Container; DSH session/tool execution/guard; policy revision recorded | Container service + DSH guard exist only in 0.4 native plugin; pinned 0.2.1 base has no Container service |
| Evidence and receipts | Plugin-run verification receipts (inputs hash, expiry), review verdicts, HMAC ledger | Persisted execution events, guard decisions/denials, tool outcomes, usage, evidence refs; evidence linked to FlowGate receipt | Guard denials are **not persisted**; no ExecutionEvent record or execution-event ledger exists; container changes/denials not audited |
| Review and delivery | S5 verification, review rounds, G6 approval, archive, merged specs, report | Super Container release: product-level resources + member repo Containers at pinned revisions; owner approval recorded | Super Container is **DESIGN**; release/export not implemented |

## 4. What must be true before "end to end" is proven

1. **Container loop implemented on the runtime that runs the loop.** The Container service is implemented only in the 0.4-targeted native plugin; the pinned FlowGate 0.2.1 base has no Container service. Because FlowGate is source-only per D10, the completed loop runs on the Container stack; a single-runtime end-to-end trace requires the container loop (Container service + Host/Worker/delegation/execution events) to run and record there. FlowGate source model is referenced, not executed.
2. **Persist execution events and guard denials.** Add the `ExecutionEvent` record (authorizing human, Host, Agent, Worker, parent delegation, Container, FlowGate change/task id when governed, target, policy revision, outcome, reason, usage) and persist guard denials (`info.code` ruleId + `info.reason` unlock). Today neither exists; this is a first-class evidence gap.
3. **Implement machine identities and delegation.** Host/Agent/Worker identities, task-scoped delegation/capability (targets, expiry, budget, permitted operations, revocation), and revocation on detach/expiry must move from design to code; align with AGF Authority/Delegation and AGAF Capability Ticket models.
4. **Extend the Container record.** Commit-pinned repo/docs/associations, multi-doc pins, kind/parent/members (Super Container and repo children), and the Governance Container record; current `aios.container/1` cannot express them.
5. **Graph extractor for the runtime family.** Extract `aios_containers`, execution events, guard decisions, review ledger/gate results, baseline/reference manifests and external dependencies; mark unimplemented entities `DESIGN`; never infer runtime binding from FlowGate source nodes.
6. **Parity run v1 for the loop:** for every FlowGate task/receipt claimed executed → resolve to active Container/Worker/Delegation → execution event → evidence (inputs hash/outcome); every governed execution → resolves to active policy/delegation and FlowGate change/task; every guard denial → recorded event with ruleId/reason; every Super Container release → member Containers at pinned revisions plus their evidence; coverage, orphan, conflict, broken-ref and unverified-claim counts reported.

## 5. What this settles and what remains open

- **D10 is settled (A):** FlowGate is source-only; containers complete the loop; no FlowGate 0.4 port is required for this path. The earlier D10 "port/test FlowGate on 0.4" alternative is not selected.
- **D11 is recorded by the owner (A):** governing-docs registry hygiene goes through a ratified amendment first; the graph emits broken-ref findings and a source-not-clean caveat until then.
- **Remaining open decisions:** D1 (vocabulary/crosswalk ownership), D2 (semantic formalism), D3 (runtime topology), D4 (board D1 role), D5 (v1 scope), D6 (HMAC key custody), D7 (external OSS policy), D8 (FlowGate contract change), D9 (retention/privacy). D1, D2, D3 and D5 remain the key unblockers for Phase-1 build.
- **No conformance claim:** the container-completed loop maps to AGAF/TRACE/AGF concepts by design; conformance/evidence-maturity assessment is still required. This record does not claim end-to-end operation until the gaps in §4 are implemented and a parity run proves the trace.
