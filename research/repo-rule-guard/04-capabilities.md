# Verified capabilities

| Id | Capability | Status | Evidence | What relies on it |
|---|---|---|---|---|
| `CAP-001` | `ctx.inject(['tools'])` registers a `tools.guard` callback returning a `ToolGuardDenial`; it is evaluated after pre-execute policy and approval resolution and denials are monotonic | VERIFIED | Runtime inspection of the Host `tools` Service (`guard`, `checkGuards`) in DSH 0.4.0-rc.1 | `lib/repo-rules.js` guard wiring; `plans/repo-rule-guard.plan.md` §7, §8 |
| `CAP-002` | The plugin already owns a guard registration and can append repo policy evaluation to it | VERIFIED | `index.js` L2101–L2118 | `index.js` integration; `REQ-001` |
| `CAP-003` | The repository defines an approved root, layout, path-resolution rule and scanner contract | VERIFIED | `docs/APPLICATION_STRUCTURE.md` §1, §2, §3, §9 | `settings/repo-rules.json`; `REQ-002`, `REQ-005` |
| `CAP-004` | Nine Host route constants are all present in `spec/desktop-shell-api.json` and `docs/DEVELOPER_API.md` | VERIFIED | Route extraction check recorded in the plan citation appendix C-03 (`9 0 0`) | `REQ-004`; `REPO-ROUTE-CONTRACT` |
| `CAP-005` | Executions expose `name`, `arguments`, `agent.id` and `host.cwd` to guards | VERIFIED | `ToolExecution`/`ToolExecutionInput` in the runtime `tools` Service contract | `lib/repo-rules.js` target extraction; `B-01`, `B-03` |

## Register projection

The canonical external-contract facts live in `research/repo-rule-guard/external-dependencies.json`; this table is a projection.

| Capability | Register row(s) |
|---|---|
| `CAP-001` | `EXT-DSH-GUARD` |
| `CAP-005` | `EXT-DSH-GUARD` |
| `CAP-FLOWGATE` | `EXT-FLOWGATE` |
