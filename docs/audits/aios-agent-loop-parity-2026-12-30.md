# Base agent-loop parity check and pinned source of truth

- **Recorded:** 2026-12-30 (working date)
- **Status note only — not scope authority.** This is a parity/evidence record for the owner-directed base assembly. Authority for governance: [approved governance adoption](../decisions/2026-12-30-approved-governance-adoption.md); for the base pin: [base pin rollback](../decisions/2026-12-30-base-pin-rollback-flowgate.md).
- **Owner direction:** "we need to do a parity check and establish a source of truth for the agent loop so that flowgate becomes the source of truths and creates the files that are down stream and their is parity"; then "focus on using the approved governance systems instead of creating our own. We should have a governance container with the associations and repos pinned as the source of truth."
- **Related:** [governance Container pin manifest](aios-governance-container-pins-2026-12-30.json); [base assembly evidence](aios-base-platform-assembly-2026-12-30.md) §8; K-786, K-787.

## 1. Parity verdict (current state)

| Question | Current answer |
|---|---|
| Is the pinned base up? | **Yes** — DSH 0.2.1-rc.5 isolated at `~/.dsh-pin-0.2.1`; `aios-base`, `flowgate-dev`, `flowgate-dogfood` boot with FlowGate (`dsh.web` HTTP 200; FlowGate client markers 5; clean logs). |
| Is FlowGate at one pinned commit? | **Yes** — all three profiles now install pins from FlowGate source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` (base tarball, dev link, dogfood tarball). Published npm `0.1.0` (older, tag `c193e980…`) was replaced in `aios-base`. |
| Is DSH docs/source pinned at the matching commit? | **Yes** — DSH source + `docs/` + `website/` pinned at tag `dsh-v0.2.1-rc.5`, commit `b830ec950faba0a46dda564be3e2d854afed94f1` under `~/.dsh-pin-0.2.1/refs/deepseek-harness` (docs tree `4dcce419…`, 779 files; website tree `912b7115…`, 32 files). |
| Is FlowGate initialized on the project? | **No** — no `.flowgate/` directory in the workspace; `/flow init` / enable card not yet run. |
| Does FlowGate create downstream files yet? | **No** — no project state, artifacts, tasks, receipts, ledger, reports or archive exist yet. |
| Are existing plan/board/review files derived from FlowGate? | **No** — they are independent pre-FlowGate records. |
| Is there a Governance Container with associations/repos pinned? | **No** — see §6. |
| **Parity established?** | **Not yet.** FlowGate is installed and pinned, but the loop source of truth has not been initialized and no downstream projection/parity check exists. **0 of 12 loop concerns are FlowGate-derived.** |

## 2. Source-of-truth pins

| Source | Commit / pin | Local pin (in `~/.dsh-pin-0.2.1/refs/`) |
|---|---|---|
| DSH source + docs | `b830ec950faba0a46dda564be3e2d854afed94f1` (`dsh-v0.2.1-rc.5`) | `deepseek-harness` (docs 779 files, website 32 files) |
| FlowGate source + docs | `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` (main, version 0.1.0, docs describe v0.7) | `../src/dsh-flowgate` (docs 595 files, skills 30 files) |
| AIOS Governing Documents | `c09b2dff65617ffbbc6fc03dc85b55c920fccaa1` | `governance/aios-governing-docs` |
| AGAF v2.2 + DEK appendix | DOI `10.5281/zenodo.19200231`; SHA-256s in pin manifest | `governance/agaf/` |
| TRACE | `e3a70d0e3f9008cc413f4072d13aab4ede0471c5` (V2.1.0) | `governance/trace` |
| AGF AAP standards | `277bde7130c2aef3bb2150fd4c02d06562592e14` | `governance/agf-standards` |
| AI OS docs reference | `fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc` (`ai-os-merge-docs`) | existing reference pin |
| Agile AI Foundation standard | Agile AI Functional Elements v1.1 (`AAF-FAE-1.1-2026`) | web pin; no official GitHub repo found |

**Stale docs pin:** `ai-os-bundle/docs/pins.json` pins 68 DSH docs at `a27af8b2` (0.4.0-rc.1). The base is rolled back to `b830ec95` (0.2.1-rc.5), so that docs pin must be re-pinned to `b830ec95` before being used as base docs truth (D-GOV-06). It was not edited here.

## 3. Parity matrix — FlowGate loop concern vs current repo state

FlowGate's own layout contract (`src/core/store/layout.ts`, README) states `.flowgate/` is the single cross-session source of truth; plugin-only files are written only by the plugin.

| # | Loop concern | FlowGate canonical source (target) | Current state | Parity |
|---|---|---|---|---|
| 1 | Project context / commands | `.flowgate/project.md`, `config.yaml` | none (no `.flowgate/`) | missing |
| 2 | Stage / gate state | `.flowgate/changes/<id>/status.json`, `changes/index.md`, `state/ledger.jsonl` | independent board status + docs | not derived |
| 3 | Requirements | `clarify.md`, `proposal.md`, incremental `specs/**` | plan/decisions/audit docs written manually | not derived |
| 4 | Context | `context.md`, baseline test record | none | missing |
| 5 | Design & risk | `design.md`, `risk.md` | independent plan sections | not derived |
| 6 | Tasks & execution graph | `tasks.md` + plugin-generated `execution-plan.md` | board tasks / plan task cards (independent) | not derived |
| 7 | Scope / process guard | FlowGate guard (`R-STAGE-SRC`, `R-SCOPE`, protected paths, takeover) | 0.4 Container guard exists for tool/MCP access; not FlowGate scope guard on pinned base | absent in governed loop |
| 8 | Evidence / verification | plugin-run `flow_verify` receipts under `state/evidence/` | docs/audits + manual command outputs | not plugin receipts |
| 9 | Review | FlowGate review verdicts / `review.md` | `.review/gate-result-*.json` + review ledger (T-866 failed) | independent |
| 10 | Approvals / human gates | GR/G1/G3/G6 owner approvals recorded in ledger | owner messages/decision records; not in FlowGate | not unified |
| 11 | Delivery / archive / specs | `archive/<date>-<id>/`, merged `specs/<capability>/spec.md`, `report.html`, `retro.md` | commits + docs | not derived |
| 12 | Downstream files (docs/board/tasks/review) | generated projections of `.flowgate/` | authored directly, no source refs/digests | no parity gate |

## 4. Target: FlowGate as loop source of truth, downstream in parity

This is implementation/verification architecture under the approved governance (D-GOV-05), not a new governance standard.

- **Authority chain:** owner-approved governance (AIOS Governing Documents, AGAF/TRACE/AGF/Agile AI) and owner decisions → FlowGate `.flowgate/` state and artifacts → generated downstream files → validators. Downstream files never override FlowGate state.
- **FlowGate owns:** stage/gate state, task cards, scope, approval records, plugin-run evidence receipts, review verdicts, ledger, merge of incremental specs, archive, report/retro.
- **Downstream projections (to build):** plan/change summary, task cards and board tasks, evidence/review records, spec docs, release notes. Each projection carries `source: .flowgate/...`, source commit/change id and SHA-256 of the source artifact(s), plus `do_not_edit: true`; regeneration is the only update path.
- **Parity checks (to build as a verifier, not a new governance layer):**
  1. Every active FlowGate change has exactly one downstream projection; no downstream task exists without a FlowGate change id after cutover.
  2. Projection source digests match current `.flowgate` artifacts/status/ledger head.
  3. Projected stage/task/approval/evidence states equal `status.json`, task gates and ledger; board status cannot lead or lag.
  4. Only ledger-recorded owner approvals and fresh `flow_verify` receipts count; downstream prose/evidence cannot substitute.
  5. Approved task scope and plan match the frozen artifact hash; changes require FlowGate scope/plan-change/rework then regeneration.
  6. Generated files are not hand-edited; parity verifier fails on digest mismatch.
  7. FlowGate ledger integrity (`/flow doctor` / HMAC chain) is checked before projection.
  8. Delivered change is closed only when FlowGate archived it, report exists and `.flowgate/specs` matches downstream specs.
- **Legacy transition:** existing P-22 tasks/plans/review records remain legacy until reopened as FlowGate changes. No dual status: a task is either legacy (pre-FlowGate) or projected from FlowGate, never both authoritative.

## 5. Configuration check for this repo (pinned base)

FlowGate project commands must be directly executable, without `&&`, `||`, `;`, pipes or redirection (verified in `src/core/artifacts/checks.ts` G2). Candidate baseline commands were run on 2026-12-30:

| Role | Candidate command | Result |
|---|---|---|
| test | `node --test` | exit 0 — **300 tests, 300 pass, 0 fail** (32.9 s) |
| build / syntax | `node --check index.js` | exit 0 |
| lint | `node scripts/security-structure-check.mjs --gate` | exit 0 (0 workspace-blocking; 15 owner/host advisory) |
| full `npm run check` | — | **not usable as FlowGate baseline yet** — `node scripts/review-ledger.mjs check` exits 1 (T-866 review fail, review ledger seq 6) |

Recommended FlowGate target config (to apply at initialization, not yet written):
- `levels: { complexity: auto, risk: auto }`; human gates **GR/G1/G3/G6**; `git.commit_flowgate: true` so the durable plan/spec/artifact set is tracked and parity can be verified against git (FlowGate's default `false` ignores the whole `.flowgate/` directory; `state/`, `worktrees/`, `dashboard.html` stay ignored and need external backup).
- `takeover: enforce` for governed work; `observe` only while bootstrapping the project, never as the end state.
- FlowGate initialization is human-gated: run the **Enable FlowGate** authorization card or `/flow init` in the pinned base with project root `C:/Apps/ai-os-desktop-2027`, review the generated `project.md`/`config.yaml` draft, fill the command table with the verified commands above, then run a pilot change. **Not done in this turn; no fake `.flowgate/` state was created.**

## 6. Governance Container status

- A Governance Container does **not** exist yet. The only live container (`cnt_ac9da952e2f2`, "Containers") has `resources.docs: null` and no pinned repos/associations. The pinned 0.2.1 base has no Container service (native plugin is 0.4-only).
- `aios.container/1` cannot represent the governance pin set: `docs` is a single `{repo, required, pinnedAt}` with no commit; `repo` has no commit; no `associations[]`, multi-repo list or per-document SHA-256 pins.
- The working pinned set is [the pin manifest](aios-governance-container-pins-2026-12-30.json) plus local pins under `~/.dsh-pin-0.2.1/refs/governance/`. Required Container record shape and exact pins are recorded there (D-GOV-02/03, G-203/T-870).

## 7. Approved governance mapping (no conformance claim yet)

| Our mechanism | Approved governance anchor | Gap / next |
|---|---|---|
| Container roles, grants, delegations, Worker attachments | AGF AAP identity, delegation tokens/chains, trust zones, risk layers, revocation, audit trail; AGAF scoped capability issuance | Align schema/authority checks and revocation to AAP/AGAF; no conformance test yet |
| Host/Container tool guard and FlowGate guard | AGAF Deterministic Enforcement Kernel (DEK) / trusted mediation layer; TRACE gateway mediation; fail-closed gating of world-affecting actions | Current guards are not capability-ticket based; map allow/deny decisions, ticket lifetime/scope, fail-closed evidence |
| FlowGate ledger / receipts / review verdicts | TRACE tamper-evident evidence chain + offline verifier; AGF audit trail; AGAF evidence maturity | FlowGate ledger is hash-chained + HMAC with doctor/repair; assess vs TRACE chain/terminal seal and offline verification |
| Owner gates / decisions | AIOS Governing Documents (ratified documents bind); AGAF owner authority / human gates | Ensure owner decisions cite AIOS Governing Documents and FlowGate/Gates; do not invent substitute runtime rules |
| Six-role matrix and custom container records | Implementation material under the adopted sources; Agile AI Foundation structural model | Reconcile terminology and controls; no bespoke governance expansion (D-GOV-07) |
| Agent loop process | FlowGate 7-stage pipeline + gates | Initialize and prove parity before claiming loop control |

## 8. Next actions

1. **Governance Container:** extend the Container model for committed repository/docs/association pins, then create `AIOS Governance` from the pin manifest (G-203/T-870 with G-201/T-868).
2. **Initialize FlowGate** on the pinned base for this repo; review `project.md`/`config.yaml`, apply the verified baseline commands, run a pilot change, and record live gating evidence.
3. **Build the downstream projector + parity verifier** under D-GOV-05; until then treat the existing plan/board/review records as legacy/independent and do not claim parity.
4. **Gap assessment / conformance** against AIOS Governing Documents, AGAF v2.2/DEK and TRACE/AGF before any compliance claim; keep claims bounded.
