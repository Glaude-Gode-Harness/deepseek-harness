# Repository Rule Guard — implementation plan

**Plan id:** `repo-rule-guard`
**Manifest:** [repo-rule-guard.manifest.json](repo-rule-guard.manifest.json)
**Status:** `in_review` — revision 3; no product code is written until the independent plan review passes.
**Owner:** Jason
**Author / planner:** `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`)
**Date:** 2026-12-29 UTC

## 1. Problem & intent

The repository already documents its approved layout, developer surfaces and routes, but those rules are prompt guidance and after-the-fact checks. The audit recorded green checks while absolute host paths, structure drift and credential exceptions were present. The missing mechanism is a deny-before-execution repository guard.

This slice adds a deterministic policy evaluator in the existing `tools.guard` chain registered through `ctx.inject(['tools'])`. It reads the repository's own policy and contracts, inspects structured file-write executions before dispatch, and denies a rule violation with the rule id and a concrete unlock step. A standalone check runs the same rules against the whole tree and is wired into `npm run check`.

## 2. Current boundary (facts)

- `index.js` L2101–L2118 installs `tools.guard` inside `ctx.inject(['tools'])` for Watchdog per-agent permissions. The callback returns `evaluateToolAccess(...)` and can return only a denial or `undefined`.
- DSH 0.4.0-rc.1 evaluates guards after pre-execute policy and approval resolution; a guard can veto monotonically and receives `execution.name`, `execution.arguments`, `execution.agent`, and `execution.host`.
- `client.js` L6392–L6395 prepends the Chat Container docs pin as a system-reminder. It is advisory context, not enforcement.
- `docs/APPLICATION_STRUCTURE.md` defines the approved root (`.`) and repository-relative path rule.
- `spec/desktop-shell-api.json` and `docs/DEVELOPER_API.md` cover the nine Host route constants in `index.js` L50–L61.
- `scripts/security-structure-check.mjs` detects absolute host paths, credential-file references and secret-like files after files exist; it does not veto a tool execution.

## 3. Scope and non-goals

### In scope (this slice)

- `settings/repo-rules.json`: repository-local policy data.
- `lib/repo-rules.js`: dependency-free deterministic evaluator and route-contract checker.
- `index.js`: extend the existing guard callback with repository policy evaluation.
- `scripts/repo-rules-check.mjs`: whole-repository gate, including a SQLite engine round-trip of the policy snapshot schema.
- `test/repo-rules.test.mjs`: positive and negative tests, including symlink escape, malformed JSON, OpenAPI downgrade, route drift, secret basename and shell mutation.
- `package.json`: add `repo:check`, `repo:test`, wire `repo:check` into `check`.
- `docs/DEVELOPER_API.md`, `docs/APPLICATION_STRUCTURE.md`, and `README.md`: state what is enforced, what is not, and how to unlock.

### Explicitly out of scope (do not build here)

- Installing FlowGate or adding any runtime dependency.
- A new HTTP route or UI panel.
- OS-level sandboxing beyond DSH's existing filesystem sandbox.
- Changing the review-gate checklist or policy/legal authority.
- Deploying any Cloudflare resource.

## 4. Requirements (testable)

- **REQ-001** — A structured mutating tool execution whose target resolves inside this repository passes through `evaluateRepoExecution` before dispatch; an invalid policy denies fail-closed.
- **REQ-002** — A write/edit/apply_patch targeting this repository is denied when the path escapes the approved root, leaves the declared top-level layout, targets a protected path, has a secret-like basename, or escapes through a symlink; the denial names the rule id and unlock.
- **REQ-003** — A write/edit to governed JSON must produce parseable JSON; a JSON Schema file must retain schema shape; an OpenAPI file must retain an `openapi` `3.1` string and an object `paths`; on failure the action is denied before execution.
- **REQ-004** — A write/edit to the route-bearing Host source is denied when a declared route constant is absent from the machine-readable contract or the developer API guide; the unlock says to update contract and docs first.
- **REQ-005** — `npm run repo:check` validates the policy schema, layout, governed JSON/OpenAPI files, route alignment and the SQLite policy-snapshot migration/rollback, exiting non-zero with a rule id on failure.
- **REQ-006** — `npm run check` stays green with the new repo gate included; the existing verification suite remains green.

## 5. Research and provenance

Research index: [research/repo-rule-guard/research.md](../research/repo-rule-guard/research.md)
Provenance register: [research/repo-rule-guard/provenance.json](../research/repo-rule-guard/provenance.json)
Open questions: [research/repo-rule-guard/open-questions.json](../research/repo-rule-guard/open-questions.json) (empty)

Research bundle: [01-landscape.md](../research/repo-rule-guard/01-landscape.md), [02-oss.md](../research/repo-rule-guard/02-oss.md), [03-specs/schemas/README.md](../research/repo-rule-guard/03-specs/schemas/README.md), [04-capabilities.md](../research/repo-rule-guard/04-capabilities.md), [05-qualification.md](../research/repo-rule-guard/05-qualification.md).

Pinned sources: [pinned/dsh-tools-guard.md](../research/repo-rule-guard/pinned/dsh-tools-guard.md), [pinned/flowgate-stages.md](../research/repo-rule-guard/pinned/flowgate-stages.md).

External-dependency register: [research/repo-rule-guard/external-dependencies.json](../research/repo-rule-guard/external-dependencies.json) — canonical owner for the `DSH tools.guard Service contract` and `FlowGate stage/gate reference`; `apiDocs[]` and capability rows derive from it, and the plan gate fails closed on any unresolved external reference or mapping mismatch.

FlowGate is a design reference only (MIT, commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`). It is not evidenced as loaded in the inspected desktop runtime: the profile bundle list and runtime config enumeration have no `dsh-flowgate` entry, module resolution fails, and the target session log has zero `flow_*` tool calls. Its declared host range also ends below the running DSH version. The documentation gate and schema gate are honestly `MISSING` until independent reviewers record them.

## 6. Schema-first data contracts

Authoritative schema: [spec/schemas/repo-rule-guard/repo-rules.schema.json](../spec/schemas/repo-rule-guard/repo-rules.schema.json) (JSON Schema 2020-12). It defines `RepoRulePolicy` with `version`, `layout`, `protectedPaths`, `jsonRules`, `routeRule`, and `textRules`. The policy document is the runtime source at `settings/repo-rules.json`.

No database entity is added to the runtime feature. The pair [0001_repo_rule_policy.sql](../spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.sql) and [0001_repo_rule_policy.rollback.sql](../spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.rollback.sql) defines an in-memory SQLite policy-snapshot audit table used only to prove the schema contract through a real engine. The `repo:check` script applies the forward migration, inserts the current policy digest and UTC timestamp, asserts one row, and applies the rollback.

Each policy group is justified by the research entries: policy version by `FLD-POLICY-VERSION`; the layout and approved root by `CON-001` and `ENT-POLICY`; route rules by `CON-003` and `API-001`; text rules by `CON-001`; the audit snapshot columns by `FLD-POLICY-SHA256` and `FLD-POLICY-VALIDATED-AT`.

## 7. Machine-readable interfaces

- **Policy read:** `loadRepoPolicy(root)` reads `settings/repo-rules.json`, parses it, validates the six top-level groups, and returns `{ ok, policy, sha256, errors }`; malformed or missing policy fails closed in the guard.
- **Guard evaluation:** `evaluateRepoExecution(policy, execution, options)` returns `undefined` to allow or `{ reason, info: { name: 'RepoRuleGuard', code, ruleId, unlock } }` to deny.
- **Target extraction:** `extractTargets(execution)` handles `write` (`file_path`, `content`), `edit` (`file_path`, `old_string`, `new_string`), `apply_patch` (`input` file headers), and common shell mutation shapes (`pwsh`, `bash`).
- **Route agreement:** `checkRouteContract({ hostText, contractText, docsText, constantPattern })` returns `{ ok, routes, missingInContract, missingInDocs }`.
- **Whole-tree command:** `node scripts/repo-rules-check.mjs` prints a human report and exits 0 on pass, 1 on any workspace rule failure.

## 8. System logic and how it works

Two workflows are in scope: **W1** guard evaluation at tool dispatch, and **W2** whole-tree repository check.

### 8.1 Component / context

```mermaid
%% D-1
flowchart LR
  A[Agent tool call] --> B[DSH tools.guard]
  B --> C[Existing Watchdog policy]
  C --> D[RepoRuleGuard]
  D --> E[(settings/repo-rules.json)]
  D --> F[spec and developer docs contracts]
  D --> G[Host index.js route constants]
  D --> H[ToolGuardDenial with rule id and unlock]
```

### 8.2 Data and control flow

```mermaid
%% D-2
flowchart TD
  X[ToolExecution name arguments host.cwd agent.id] --> Y{Target inside this repository?}
  Y -- no --> ALLOW[Allow: host sandbox governs outside this repo]
  Y -- yes --> P{Policy valid?}
  P -- no --> DENY[Deny: REPO-POLICY-INVALID]
  P -- yes --> M{Structured or shell mutation?}
  M -- no --> ALLOW
  M -- yes --> PATH{Layout, protected path, secret basename, symlink safe?}
  PATH -- no --> DENY
  PATH -- yes --> JSON{Governed JSON or OpenAPI post-image valid?}
  JSON -- no --> DENY
  JSON -- yes --> ROUTE{Host routes align with spec and docs?}
  ROUTE -- no --> DENY
  ROUTE -- yes --> ALLOW2[Allow dispatch]
```

### 8.3 Key sequence — W1 guard evaluation

```mermaid
%% D-3
sequenceDiagram
  participant A as Agent
  participant G as ctx.tools.guard
  participant R as RepoRuleGuard
  participant F as Repository files
  A->>G: write / edit / apply_patch execution
  G->>R: evaluateRepoExecution(policy, execution)
  R->>F: read policy, target file, spec, developer docs
  R-->>G: denial object or undefined
  alt denial
    G-->>A: rule id, reason, unlock step
  else allow
    G-->>A: dispatch proceeds
  end
```

### 8.4 State transitions — W2 whole-tree check

```mermaid
%% D-4
flowchart LR
  S([Start repo:check]) --> P{Policy schema valid?}
  P -- no --> X([Exit 1 with rule id])
  P -- yes --> L{Layout and protected-path checks pass?}
  L -- no --> X
  L -- yes --> J{Governed JSON and OpenAPI files parse?}
  J -- no --> X
  J -- yes --> R{Host routes match spec and docs?}
  R -- no --> X
  R -- yes --> Q{SQLite snapshot migration and rollback pass?}
  Q -- no --> X
  Q -- yes --> Y([Exit 0 and PASS report])
```

Failure modes are explicit: invalid policy → `REPO-POLICY-INVALID` fail closed; out-of-layout, protected, secret-like or symlink-escape target → path denial; malformed JSON/OpenAPI → schema denial; route drift → route denial; shell mutation not on the approved script path → shell denial. No retry or timeout path exists because the evaluator is synchronous and bounded to the repository files.

### 8.5 Sequence — W2 whole-tree check

```mermaid
%% D-5
sequenceDiagram
  participant O as Agent or Operator
  participant C as repo-rules-check.mjs
  participant R as RepoRuleGuard
  participant E as node:sqlite
  O->>C: node scripts/repo-rules-check.mjs
  C->>R: load policy, scan layout, JSON/OpenAPI and routes
  R-->>C: findings or clean
  C->>E: apply migration, insert snapshot, rollback
  E-->>C: rows=1, tables=0
  alt findings or engine failure
    C-->>O: exit 1 with rule id
  else clean
    C-->>O: exit 0 and PASS report
  end
```

## 9. Application path structure and file/module map

Structure contract: [docs/APPLICATION_STRUCTURE.md](../docs/APPLICATION_STRUCTURE.md). Approved root is `.` only; paths are repository-relative and resolved at run time from the repository root. Parameter source remains [settings/cloudflare.json](../settings/cloudflare.json), which this slice does not change.

| Path | Action | Responsibility | Requirements |
|---|---|---|---|
| `settings/repo-rules.json` | create | Declarative repo policy: layout, protected paths, JSON rules, route rule, text rules | `REQ-001`, `REQ-002`, `REQ-005` |
| `lib/repo-rules.js` | create | Pure evaluator, target extraction, route contract checker, policy validation | `REQ-001`, `REQ-002`, `REQ-003`, `REQ-004` |
| `scripts/repo-rules-check.mjs` | create | Whole-tree gate and SQLite snapshot round-trip | `REQ-005` |
| `test/repo-rules.test.mjs` | create | Negative and positive acceptance tests | `REQ-001`–`REQ-006` |
| `index.js` | modify | Extend existing `tools.guard` callback (registered through `ctx.inject(['tools'])`) with repo policy evaluation | `REQ-001` |
| `package.json` | modify | Add `repo:check`, `repo:test`; include repo gate in `check` | `REQ-005`, `REQ-006` |
| `docs/DEVELOPER_API.md` | modify | Document guard behavior, coverage and unlock instructions | `REQ-002`–`REQ-004` |
| `docs/APPLICATION_STRUCTURE.md` | modify | Record that the policy guard enforces the structure contract before execution | `REQ-002`, `REQ-005` |
| `README.md` | modify | Point operators at the policy and check command | `REQ-005` |
| `spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.sql` | modify | Policy snapshot audit schema | `REQ-005` |
| `spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.rollback.sql` | modify | Rollback for the snapshot schema | `REQ-005` |

Module map: `lib/repo-rules.js` depends on no runtime package and is imported by `index.js` and `scripts/repo-rules-check.mjs`; `scripts/repo-rules-check.mjs` depends on `lib/repo-rules.js`; `test/repo-rules.test.mjs` imports both. `settings/repo-rules.json` is data read by the evaluator. `spec/schemas/repo-rule-guard/repo-rules.schema.json` is the policy schema; `spec/schemas/repo-rule-guard/migrations/0001_repo_rule_policy.sql` and its rollback are the snapshot schema pair. `index.js`, `package.json`, `docs/DEVELOPER_API.md`, `docs/APPLICATION_STRUCTURE.md` and `README.md` are modified integration points.

## 10. Secrets, vault and credential handling

This slice adds no credential, no secret-ref lookup and no network call. The policy text rules deny secret-like basenames in this repository and deny absolute host-path references in governed artifact text. Credentials remain sourced only from the DSH Host credential service / owner-only Vault by reference; no host credential file is read, copied, printed or embedded. The code and tests must not contain secret values or host credential file names.

## 11. Deployment access, tooling and release

No deployment occurs in this slice: no Cloudflare API call, no Worker, no D1 database and no new credential. The repository-local check tool is `scripts/repo-rules-check.mjs`; owner approval is required for a later deployment if any. Revocation is not applicable because no credential is acquired. `settings/cloudflare.json` remains the parameter source and is not edited.

## 12. API docs and capabilities

- Contract 1: [spec/desktop-shell-api.json](../spec/desktop-shell-api.json) — existing desktop Host/Client contract containing all nine Host route references.
- Contract 2: [spec/schemas/repo-rule-guard/repo-rules.schema.json](../spec/schemas/repo-rule-guard/repo-rules.schema.json) — new policy document contract.
- External API doc (runtime-pinned): [research/repo-rule-guard/pinned/dsh-tools-guard.md](../research/repo-rule-guard/pinned/dsh-tools-guard.md) — DSH 0.4.0-rc.1 `tools` Service `guard` / `checkGuards` contract, capabilities `CAP-001` and `CAP-005`.
- FlowGate pinned reference: [research/repo-rule-guard/pinned/flowgate-stages.md](../research/repo-rule-guard/pinned/flowgate-stages.md).
- The `tools.guard` callback registered via `ctx.inject(['tools'])` is the only new enforcement seam; no new HTTP route is added, so all existing route-contract entries remain unchanged.

## 13. Behaviour specifications and acceptance tests

All test commands run in `test/repo-rules.test.mjs` unless noted.

| Id | Requirement | Behaviour | Error / boundary | Test | Command |
|---|---|---|---|---|---|
| `B-01` | `REQ-001`, `REQ-002` | Allowed structured write succeeds; out-of-root, out-of-layout, protected-path, secret-basename and symlink-escape writes return a `RepoRuleGuard` denial with a rule id and unlock | No secret value is logged; outside-repo targets are left to the host sandbox | `repo-rules.test.mjs` filesystem cases | `npm run repo:test` |
| `B-02` | `REQ-003` | Valid JSON/JSON Schema/OpenAPI 3.1 write/edit allowed; malformed JSON, broken schema shape and OpenAPI downgrade denied before execution | `apply_patch` on governed JSON is denied with an unlock to use write/edit | `repo-rules.test.mjs` schema cases | `npm run repo:test` |
| `B-03` | `REQ-004` | Host route source allowed when every declared route appears in both spec and developer docs; missing either is denied | Route constants extracted from `index.js` only; comment text is ignored | `repo-rules.test.mjs` route cases | `npm run repo:test` |
| `B-04` | `REQ-005` | `node scripts/repo-rules-check.mjs` validates policy, layout, governed JSON/OpenAPI, routes and SQLite snapshot migration/rollback | Malformed policy or migration fails with non-zero exit and a rule id | `test/repo-rules.test.mjs` fixture-root acceptance cases; whole-tree run via `npm run repo:check` | `npm run repo:test` and `npm run repo:check` |
| `B-05` | `REQ-006` | Existing `npm run check` remains green after repo gate is inserted | Any pre-existing check failure remains a failure; no check is removed | `scripts/verify.mjs` and the `package.json` check script | `npm run check` |

## 14. Journey map

- **J-01** — Agent attempts a noncompliant write before execution; served by the `lib/repo-rules.js` evaluator called from the `tools.guard` callback registered by `ctx.inject(['tools'])` in `index.js`; evidence: [index.js](../index.js) and the guard sequence `D-3`.
- **J-02** — Agent or operator runs the whole-tree check before claiming completion; served by `scripts/repo-rules-check.mjs`; evidence: [scripts/repo-rules-check.mjs](../scripts/repo-rules-check.mjs), `D-4` and `D-5`.
- **J-03** — Agent changes a Host route and is forced to update the contract and developer guide first; served by the route rule in `lib/repo-rules.js` and the existing contract `spec/desktop-shell-api.json`; evidence: [docs/DEVELOPER_API.md](../docs/DEVELOPER_API.md).

## 15. Skills and role identities

| Role | Skill | Path | Version / verification | Actual identity | Authored / assigned scope |
|---|---|---|---|---|---|
| owner | — | — | policy/legal authority | `human:Jason Trindade` | final acceptance; policy/legal signoff only |
| planner | `planning-runbook` | `.dsh/skills/planning-runbook/SKILL.md` | repository copy read 2026-12-29 | `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`) | plan, manifest, research index, schema/migration, revision 2 repair |
| researcher | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`) | research bundle and provenance derivations |
| schema-reviewer | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `repo-guard-schema-reviewer` (independent gate agent) | schema gate record only; did not author schema |
| builder | `schema-first` | `.dsh/skills/schema-first/SKILL.md` | repository copy read 2026-12-29 | `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`) | product code only after plan review passes |
| plan-reviewer | `critical-security-audit` | `.dsh/skills/critical-security-audit/SKILL.md` | repository copy read 2026-12-29 | `plan-mechanics-reviewer`, `plan-repository-reviewer`, `plan-security-reviewer`, `plan-policy-router` | round-1 independent review; none authored or repaired the plan |
| completed-work-reviewer | `critical-security-audit` | `.dsh/skills/critical-security-audit/SKILL.md` | repository copy read 2026-12-29 | `repo-guard-completed-work-reviewer` (independent agent assigned after build) | completed-work review only; not the builder |
| gate-lead | `planning-runbook` | `.dsh/skills/planning-runbook/SKILL.md` | repository copy read 2026-12-29 | `lead` (`session-b6fac82c-6dce-4433-bde1-ae58b046916b`) | merges independent returns and records gate status; authors no reviewer verdict |
| release-operator | `cloudflare-deploy-access` | `.dsh/skills/cloudflare-deploy-access/SKILL.md` | repository copy read 2026-12-29 | `human:Jason Trindade` | owner decision: no deployment in this slice |

Independence rule: the plan author and revision-2 repairer is `lead`; the plan reviewers and completed-work reviewer are different identities and did not author or repair this candidate. Policy/legal items are routed to `human:Jason Trindade`; this slice makes no policy/legal decision.

## 16. Task cards and completion gates

One board card is used for this slice: `PC-01` / board task `T-832` under goal `G-190`.

| Gate | Reads | Pass | Fail | Evidence |
|---|---|---|---|---|
| `GATE-REPO-01` | `npm run repo:test`, `npm run repo:check`, `npm run check`, policy and schema files | `npm run repo:test` exits 0 with all negative cases denied and positive cases allowed; `npm run repo:check` exits 0; `npm run check` exits 0; `GATE-REPO-01` recorded | Any rule case fails, any check exits non-zero, or evidence is missing | command output captured in the completed-work review; tests and policy/schema files linked by the review |

## 17. Validation, completion and citation verification

Plan-time and while building: run `node scripts/plan-gate.mjs`, `node scripts/security-structure-check.mjs --gate`, `npm run repo:test`, `npm run repo:check`, then `npm run check` after code changes. Completion validation requires the same commands plus an independent completed-work review against the live checklist; the owner is the only party who accepts done.

### Required test matrix

| Requirement | Positive | Negative |
|---|---|---|
| `REQ-001` | compliant write allowed | unknown tool/policy error denied fail-closed |
| `REQ-002` | path inside approved layout allowed | out-of-root, protected, secret basename, symlink escape denied |
| `REQ-003` | valid JSON/OpenAPI allowed | malformed JSON, bad schema shape, OpenAPI 3.0 denied |
| `REQ-004` | all nine routes documented allowed | missing contract or docs entry denied |
| `REQ-005` | repo check reports PASS | malformed fixture policy/migration fails |
| `REQ-006` | full check remains green | any existing suite failure remains visible |

### Completion validation (after implementation, before the human accepts)

Run `npm run repo:test`, `npm run repo:check`, `npm run security:gate`, `npm run plan:check`, `npm run check`; record the completed-work review and do not mark the card done. Only the owner marks done.

### Citation verification appendix

| Id | Claim | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | The existing plan gate passes all manifests before this plan is approved | `node scripts/plan-gate.mjs` | `PASS: plan manifest gate — 3 plans validated` after this manifest is added | VERIFIED |
| `C-02` | The security gate currently has zero workspace-blocking findings and 15 owner/host-only findings | `node scripts/security-structure-check.mjs --gate --json` | `summary.exitCode 0; workspaceBlocking.total 0; ownerHost.total 15` | VERIFIED |
| `C-03` | Nine Host route constants all appear in the API contract and developer guide | `node -e "const fs=require('fs');const h=fs.readFileSync('index.js','utf8'),s=fs.readFileSync('spec/desktop-shell-api.json','utf8'),d=fs.readFileSync('docs/DEVELOPER_API.md','utf8');const r=[...h.matchAll(/^const [A-Z0-9_]*ROUTE = '([^']+)'/gm)].map(m=>m[1]);console.log(r.length,r.filter(x=>!s.includes(x)).length,r.filter(x=>!d.includes(x)).length)"` | `9 0 0` | VERIFIED |
| `C-04` | The Host already owns the guard callback and permission evaluator | `node -e "const fs=require('fs');const h=fs.readFileSync('index.js','utf8');console.log(h.includes('tools.guard('),h.includes('evaluateToolAccess'))"` | `true true` | VERIFIED |
| `C-05` | The new negative and positive test suite passes before completion | `npm run repo:test` | `UNVERIFIED (planned)` — expected `node --test` exit 0 after implementation | UNVERIFIED (planned) |
| `C-06` | The policy-snapshot migration applies, inserts one row and rolls back on the real node:sqlite engine | `node research/repo-rule-guard/engine-proof.mjs` | `{"forward":true,"rows":[{"id":1,"policy_version":1,"sha_len":64}],"tablesAfterRollback":0,"exitCode":0}` | VERIFIED |

Counts: 6 total, 5 verified, 1 unverified, 1 planned.

## 18. Independent plan review

The candidate at revision 2 is awaiting an independent `plan-review` by identities other than `lead`. The review must run `npm run plan:check`, open every manifest pointer, re-run the citation appendix sample, classify all 55 checklist items, and record the result at `.review/gate-result-repo-rule-guard.json`. No code is written before that record has a passing decision. A failed review is repaired in this plan and re-reviewed; a fourth revision is not attempted.

Revision log:

1. **Revision 1** — initial candidate; independent round 1 returned blockers REP-011, REP-019, REP-020, REP-021, REP-024, REP-025, REP-027, REP-029 and SEC-008. Recorded in `.review/returns-repo-rule-guard/`.
2. **Revision 2** — corrected C-04 to the real `tools.guard(` registration; added CAP-002..CAP-005 provenance and capability status columns; recorded the real engine proof C-06 and engineEvidence; added W2 sequence D-5 and REQ/B links on workflow invariants and failure modes; added the external DSH `tools.guard` apiDoc; assigned B-04 to the test suite; replaced reviewer placeholders with actual identities and authored scope. Owner/host SEC-008 remains externally blocked and is not waived.
3. **Revision 3** — corrected the stale diagram count in the self-check from four to five (D-1..D-5). No product code exists for this slice; SEC-008 remains an owner/host blocker.

## 19. Risks, rejected alternatives and accepted risks

- **Risk:** a policy error blocks legitimate edits. **Mitigation:** every denial includes the rule id and unlock; policy data is reviewed and tested; invalid policy fails closed rather than silently allowing.
- **Risk:** shell commands can mutate files through arbitrary code. **Mitigation:** structured tools are fully validated; common shell mutation shapes are denied; the DSH host filesystem sandbox remains the final boundary, and this limitation is documented.
- **Rejected:** prompt-only rule text (existing Container pin is advisory); direct FlowGate installation (host range mismatch and new dependency); post-hoc scanner only (does not prevent the write); new JSON Schema dependency (unnecessary for this small policy).

## 20. Owner decisions

No new owner decision is required for this repository-local, non-deploying slice. The owner remains final acceptor; the active T-792/T-800 security hold is unaffected and no deployment is authorized.

## 21. Plan manifest

The authoritative machine-readable manifest is [repo-rule-guard.manifest.json](repo-rule-guard.manifest.json). It records schemaVersion 2.0, the research bundle, `RepoRulePolicy` schema references, workflows and diagrams, file/module structure, behaviour specs, journey steps, skills, task gate, and citation counts. Every path in the manifest is repository-relative.

## 22. Evidence map

| Claim | Evidence |
|---|---|
| Guard is monotonic and evaluated after approval | `research/repo-rule-guard/pinned/dsh-tools-guard.md` |
| Existing plugin already registers a guard | `index.js` L2101–L2118; C-04 |
| Existing docs and containers are prompt context, not enforcement | `client.js` L6392–L6395; `docs/DEVELOPER_API.md` Container section |
| Approved path and secret-handling contract | `docs/APPLICATION_STRUCTURE.md` §1, §3, §9 |
| Route contract source | `spec/desktop-shell-api.json`; `docs/DEVELOPER_API.md`; C-03 |
| FlowGate stage/gate reference | `research/repo-rule-guard/pinned/flowgate-stages.md`; upstream commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` |
| Current repo gates | `scripts/plan-gate.mjs`, `scripts/security-structure-check.mjs`, `scripts/verify.mjs`; C-01, C-02 |

## Appendix — pre-submission self-check

- [x] Research bundle, provenance register and index exist and are referenced.
- [x] Schema contract exists before interfaces and is justified by provenance entries.
- [x] Logic, five Mermaid diagrams, file structure and module map are present.
- [x] Pinned API contracts and capability sources are listed.
- [x] Behaviour specs map to runnable test commands.
- [x] Journey steps map to surfaces with evidence.
- [x] Skills resolve to real repository `SKILL.md` files.
- [x] Task card, completion gate and citation appendix are present.
- [ ] Independent plan review recorded a passing decision (pending).
