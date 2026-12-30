# Pinned FlowGate stage table

**Project:** FlowGate (`dsh-flowgate`), MIT
**URL:** <https://github.com/ChthollyWn/dsh-flowgate>
**Commit:** `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`
**Read:** 2026-12-29 UTC

| Stage | Exit gate | Approver | Main artifacts |
|---|---|---|---|
| S0 kickoff | G0 auto | automatic | project.md, staged change directory |
| S1 requirements | G1 human | owner | clarify.md, proposal.md, delta spec |
| S2 context | G2 auto | automatic | context.md, baseline test record |
| S3 design and breakdown | G3 human | owner | design.md, risk.md, tasks.md, execution plan/graph |
| S4 execution | G4 task gate | automatic | code plus fresh RED/GREEN evidence per task |
| S5 verification | G5 auto | automatic | full-suite comparison, review verdicts, runtime evidence |
| S6 delivery | G6 human | owner | commit notes, changelog, archived specs, retro, HTML report |

The README's rule reference shows `R-STAGE-SRC`: S0–S3 writes to `**` are denied except under `.flowgate/changes/{change}/**`; unlock is to complete the stage artifacts and call `flow_submit`, or ask the owner for a one-time allowance. `R-SCOPE` denies S4 writes outside `task.scope`; unlock is `flow_request_scope_change` and owner approval.
