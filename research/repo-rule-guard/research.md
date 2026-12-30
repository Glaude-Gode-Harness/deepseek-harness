# Repository Rule Guard — research index

**Slice / planId:** `repo-rule-guard`
**Researcher:** `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`)
**Date:** 2026-12-29 UTC
**Status:** research recorded; documentation gate is `MISSING` until an independent reviewer records it.

## Artefact list

- [01-landscape.md](01-landscape.md) — where deterministic rule enforcement sits in DSH.
- [02-oss.md](02-oss.md) — FlowGate reference, licence and compatibility boundary.
- [03-specs/schemas/README.md](03-specs/schemas/README.md) — research-to-schema derivation map.
- [04-capabilities.md](04-capabilities.md) — verified DSH and repository capabilities.
- [05-qualification.md](05-qualification.md) — adopt/adapt/reject decisions and limits.
- [pinned/dsh-tools-guard.md](pinned/dsh-tools-guard.md) — pinned runtime `ctx.tools.guard` contract.
- [pinned/flowgate-stages.md](pinned/flowgate-stages.md) — pinned FlowGate stage/gate table.
- [provenance.json](provenance.json) — machine-readable source and claim register.
- [open-questions.json](open-questions.json) — empty; no unresolved blocking question at planning time.
- [external-dependencies.json](external-dependencies.json) — canonical external-contract register for the DSH tools.guard contract and FlowGate stage/gate reference.

## Source register

| Id | Source | Pin | Locator read |
|---|---|---|---|
| `LOCAL-STRUCTURE` | [docs/APPLICATION_STRUCTURE.md](../../docs/APPLICATION_STRUCTURE.md) | owner-approved T-800 structure, 2026-12-29 | §1 approved root, §3 path resolution, §9 enforcement |
| `LOCAL-API` | [docs/DEVELOPER_API.md](../../docs/DEVELOPER_API.md) | AI OS Desktop 0.1.0 on DSH 0.4.0-rc.1 | Host routes, Container, Verify sections |
| `LOCAL-HOST` | [index.js](../../index.js) | plugin 0.1.0; `index.js` sha256 `06fad00de81b500ca7145857bd5f0f826d2e78654aa03d31ecaeb80f5b344dbc` | route constants L50–L61; `ctx.tools.guard` callback L2101–L2118 |
| `LOCAL-CLIENT` | [pinned/client-container-evidence.md](pinned/client-container-evidence.md) | plugin 0.1.0 | sanitized excerpt of Container prompt injection in `client.js` L6392–L6395 |
| `LOCAL-SPEC` | [spec/desktop-shell-api.json](../../spec/desktop-shell-api.json) | repository contract read 2026-12-29 | nine `/aios-*` and `/api/aios-*` Host route references |
| `SRC-AUDIT` | [audit-summary.md](audit-summary.md) | sanitized derivative of audit 2026-12-29 | AUD-01, AUD-04, AUD-05, AUD-07, AUD-08 |
| `SRC-DSH-GUARD` | [pinned/dsh-tools-guard.md](pinned/dsh-tools-guard.md) | DSH 0.4.0-rc.1 runtime inspection | `tools.guard` signature and monotonic denial semantics |
| `SRC-FLOWGATE` | <https://github.com/ChthollyWn/dsh-flowgate> | commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, v0.1.0 | README stage table, rule order, guard limitations |

## Schema derivation map

The policy document contract is [spec/schemas/repo-rule-guard/repo-rules.schema.json](../../spec/schemas/repo-rule-guard/repo-rules.schema.json). Its entity `RepoRulePolicy` is justified by `ENT-POLICY`; its fields `version`, `layout`, `protectedPaths`, `jsonRules`, `routeRule` and `textRules` are derived from `CON-001`, `CON-002`, `CON-003`, `DEC-001`, `CAP-001` and the existing `settings/` + `spec/` layout. The SQL table `repo_rule_policy` is an audit snapshot schema only (not a second source of truth); the JSON policy file remains authoritative.

## Capability summary

- The running Host registers `tools.guard` through `ctx.inject(['tools'])` and evaluates the returned denial after extensible pre-execute policy and approval resolution; the guard is monotonic.
- The plugin already installs one guard callback for per-agent permissions at `index.js` L2101–L2118 (inside `ctx.inject(['tools'])`). The repair extends that callback rather than adding a parallel policy store.
- `execution.name`, `execution.arguments`, `execution.agent.id` and `execution.host.cwd` are the fields available to the guard.
- The repository has a declared approved layout, a machine-readable desktop API contract, and nine Host route constants referenced by both the contract and developer docs.
- The Chat Container pin currently prepends a system-reminder to the prompt (`client.js` L6392–L6395). That is context, not a code-level gate.
- FlowGate is not evidenced as loaded in the inspected desktop runtime: the desktop profile bundle list and runtime config enumeration contain no `dsh-flowgate` entry, module resolution fails, and the target session log contains zero `flow_*` tool calls. Its README also declares host compatibility `>=0.2.1-rc.5 <0.3.0`; the running Host is `0.4.0-rc.1`, so direct adoption is not qualified for this runtime.

## Explicitly still unknown / accepted limits

- The guard covers structured `write`, `edit`, `apply_patch` and common shell mutation shapes; arbitrary executable code can still mutate files inside the Host sandbox. The host filesystem sandbox remains the OS-level boundary.
- Live Host reload proof is recorded only after the plugin is reloaded and a real guarded call is observed; until then it is UNVERIFIED (planned).
- FlowGate's stage machine is a reference design, not a dependency installed by this slice.

## Rejected options

1. **Prompt-only rule text** — rejected: pinned docs reminders and system prompts are advisory; the audit shows green checks while structure and credential rules were violated.
2. **Install FlowGate directly** — rejected for this slice: host range incompatibility, a new external dependency, and the repository already has its own plan/review process that must remain authoritative.
3. **Post-hoc scanner only** — rejected: `npm run check` already catches scans after the fact and can be skipped by an agent; the repair must deny the action before execution.
4. **New JSON Schema dependency** — rejected: the repository is dependency-free and the policy validator is small, deterministic and tested locally.

## Evidence index

- `CAP-001`, `CAP-002`, `CAP-003`, `CAP-004`, `CAP-005`, `CON-001`, `CON-002`, `CON-003`, `API-001`, `DEC-001`, `DEC-002`, `REJ-001`
- entity/field provenance: `ENT-POLICY`, `FLD-POLICY-VERSION`, `FLD-POLICY-SHA256`, `FLD-POLICY-VALIDATED-AT`
