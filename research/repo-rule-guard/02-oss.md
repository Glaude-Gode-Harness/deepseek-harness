# Open-source reference

**Project:** FlowGate (`dsh-flowgate`)
**URL:** <https://github.com/ChthollyWn/dsh-flowgate>
**Pinned commit:** `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`
**Licence:** MIT (README and repository licence)
**Usage:** design reference only; no source copied.

FlowGate's relevant mechanics are:

- a seven-stage S0–S6 state machine with G0–G6 exit gates;
- a data-driven rule engine evaluated by `ctx.tools.guard`, denying before execution with a rule id and an unlock instruction;
- monotonic evaluation order: protected path, lock/risk, stage, scope, new-file/TDD, exceptions, then allow;
- human-only approval commands and no model tool to approve or lower a stage.

Its README declares host compatibility `>=0.2.1-rc.5 <0.3.0`; the running Host is `0.4.0-rc.1`. Direct installation is therefore not qualified for this slice. The useful lesson is the guard shape, not the dependency.

In the inspected desktop runtime there is no evidence that FlowGate is loaded: the profile bundle list and runtime config enumeration have no `dsh-flowgate` entry, module resolution fails, and the target session log has zero `flow_*` tool calls. The slice therefore neither credits FlowGate for observed compliance nor depends on it.
