# Method re-review (round 2) — T-904 repair of the AI OS component claims method

**FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budgets or other budget surfaces without an owner-approved proof-backed record.
*Honesty note: this daily desktop session has no `flow_*` tools registered. I read `docs/FLOWGATE_AGENT_ACK.md` in full and loaded `.dsh/skills/flowgate-session/SKILL.md`; I did not read, edit or touch `.flowgate/**`, budget files, or any other agent's work.*

**Reviewer:** `method-reviewer` (independent reviewer; author of the round-1 method review, T-901)
**Task:** T-911 · **Shared team task:** `task-7` · **Project:** P-22 · **Goal:** G-212 · **Round-1 subject:** T-901 (`reviews/method-review.md`) · **Repair under review:** T-904 by research-fixer (working tree atop commit `0325def`) · **Date:** 2026-12-31 UTC
**Round-2 verdict:** `changes` — **all 15 round-1 findings F-01..F-15 are fixed and mechanically verified**; the research gate itself is sound and ready for owner Gate R1. The `changes` verdict is for **new residual completion-gate findings** (R-01..R-03 major, R-04..R-06 minor, R-07 nit) where the repaired docs state completion rules the gate does not actually enforce. None is a blocker; the research register, anchors, census, index, absence checks and slice validator passed every independent test below.

## Scope checked

- Repaired folder `docs/audits/aios-component-claims-2026-12-31/` in the current working tree: `verify-register.mjs`, `common.mjs`, `ledger.mjs`, `build-register.mjs`, `build-dsh-index.mjs`, `selftest-verifier.mjs`, `verification/README.md`, `verification/artifacts/README.md`, `register.json`, `dsh-component-index.json`, `COMPONENT-REGISTER.md`, `README.md`, `FINDINGS-RESOLUTION.md`, `data-claims-shell.mjs`, `data-claims-chat.mjs`, `data-claims-apps.mjs`, `data-intents-flows.mjs`.
- `client.js` at `0325def` (unmodified), `docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json`, and pinned DSH `C:/Apps/ai-os-bundle/repos/deepseek-harness` at `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` / `0.4.0-rc.1` for index re-derivation and experimental-package inspection.
- Round-1 returns `reviews/method-review.md`, `reviews/claims-review.md`, `reviews/flows-review.md` (read-only; integrity checked).
- All tamper tests ran on an independent mirror at `%TEMP%\rr-t911\repo` with a pristine snapshot at `%TEMP%\rr-t911\pristine`; no repo file was written except this return file. I did not rely on `selftest-verifier.mjs` or `FINDINGS-RESOLUTION.md` for any result.

## Method (commands + outputs)

### 1. Repo runs (read-only)

```
node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs
  exit 0
  PASS: component register — research completeness
   - claims: 69 | AI OS top-level components: 43/43 (42 functions + 1 React class; asserted census)
   - owner decisions flagged: 8 (all decision=owner-decision; ...) | structural gaps: 19
   - intents: 20 | flows: 6
   - evidence anchors: 83 entries (81 unique) re-resolved: occurrence index + SHA-256 line context matched
   - absence assertions re-checked: 20/20 passed across OC-14, OC-15, OC-16, AP-16
   - DSH index: 90 packages (84 client + 6 experimental/timeline), 1355 uppercase exports; baseline a27af8b2… @ 0.4.0-rc.1; re-derived from pin and matched
   - DSH slots: 34 cited unique, all in pinned 161-slot catalog (fork 163 catalog not used for validation); attribution checked
   - verification ledger: claims 0/69, flows 0/6, intents 0/20, owner decisions 0 (records present: 0)
   - slice gate: plan-stage (slices.json not authored; run with --slices at plan stage)

node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --completion
  exit 1
  COMPLETION GATE: NOT COMPLETE
  Unverified/incomplete items: 104 (claims 69/69; flows 6/6; intents 20/20; owner decisions missing 9; target-state problems 0)

node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --slices
  exit 1   slices.json is missing
```

Matches README.md:46-89, README.md:29-33.

### 2. Independent harness A — research gate, census, anchors, index, absence, slices (temp mirror; 43 cases)

All 43 behaved as required. Two "MISMATCH" labels in my raw harness output were only my expected-substring wording; the actual output was correct in both (S7c printed the full attribution rejection; B3 printed `BUILD FAILED (1): no file was written` / `slot no.such.slot is not in the pinned 161-slot catalog` and left both outputs untouched). Results:

| Case (mine) | Patch | Result |
|---|---|---|
| baseline | none | default exit 0; `--completion` exit 1 with 104; `--slices` exit 1 |
| S1 | register `contains:""` | **exit 1** — `needle must be at least 12…` |
| B4 | data SH-03 needle `''` | builder **exit 1**, register + md byte-identical |
| S2 | register SH-03 anchored to `function readWorkMode()` line 62 | **exit 1** — differs from re-derived data |
| S2b | register SH-03 moved to alternate occurrence `:6336` | **exit 1** — `occurrence mismatch` |
| S2c | register `context_hash` zeroed | **exit 1** — `context_hash mismatch` |
| S2d | duplicate `function Desktop(` appended to client.js | **exit 1** — `ambiguous needle` |
| S2e | `aiosn-workmode-switch` comment prepended to client.js (shifts anchor) | **exit 1** — differs from re-derived data |
| S3 | register OC-04 prose falsified | **exit 1** — `differs from re-derived data at claim` |
| S4 | `summary.claims=999`, intents/flows 99 | **exit 1** — summary mismatch |
| S5 | data `match:none` + DSH package | **exit 1** — `match none must not list DSH packages` |
| S7b | data `match:none` + slot | **exit 1** — `match none must not list DSH slots` |
| S6 | register FLOW-01 `check.id="X"` | **exit 1** — must be `AC-FLOW-01` |
| S7 | data OC-01 fork-only slot `permission.confirmation.content` | **exit 1** — `fork-only addition` |
| S7c | data OC-01 pin-valid but unattributed slot `deliverables.file.actions` | **exit 1** — `not attributed to any cited package … by inventory registrations/occupants/declarations` |
| S8 | index ui-chat export `TotallyFakeComponent` injected (+count fixed) | **exit 1** — differs from pinned checkout re-derivation |
| S9 | index `baseline.git_commit = deadbeef…` | **exit 1** — does not match inventory pin |
| D3/D4 | `DSH_PINNED_SOURCE` bogus / fake pin with root pkg + `.git/HEAD` only | verifier **exit 1** (`pinned DSH checkout not found` / `pinned package missing`) |
| D2/D4b | `build-dsh-index.mjs` with bogus / partial pin | **exit 1** `refused to write`; committed index byte-unchanged |
| C7/C7b | summary top-level 42; remove SH-29 `symbols` | **exit 1** — must be 43; `DesktopBoundary` uncovered |
| C8 | add `DesktopBoundary` to SH-01 symbols | **exit 1** — claimed twice |
| C9 | append `class ExtraBoundary extends React.Component` to client.js | **exit 1** — expected 1 class, found 2 |
| C9b | append `const ExtraThing = React.memo(...)` to client.js | **exit 1** — other top-level component-like form |
| C11/C11b | register / data `VERIFIED` label | **exit 1** — `VERIFIED is retired` |
| C12 | append `// SidechatTab` to client.js | **exit 1** — `ABSENCE ASSERTION FAILED … OC-14` |
| C13 | remove OC-14 `absence` from register | **exit 1** — `required explicit absence assertion is missing` |
| C10 | SH-09 `owner_decision_required=false` | **exit 1** — must equal `(decision === 'owner-decision')` |
| C2/C1 | INT-01 unknown claim `OC-99`; duplicate claim id | **exit 1** rejected |
| B3 | SH-01 slot `no.such.slot` | builder **exit 1**, no write, outputs unchanged |
| SG1/SG1b | valid `slices.json` (`SLICE-01`: SH-01, SH-29) | `--slices` exit 0; default auto-validates present file -> `slice gate: PASS` |
| SG2/SG3/SG4/SG5 | claim in two slices / empty slice / unknown claim / `AC-FLOW-01` check in slice | **exit 1** all rejected |
| DET | two `build-register` + two `build-dsh-index` runs in temp | all exit 0; `register.json`, `COMPONENT-REGISTER.md`, `dsh-component-index.json` **byte-identical to committed artifacts** |

### 3. Independent harness B — synthetic verification ledger and completion gate (temp mirror; 48 cases)

My own generator (not the selftest helper) wrote 69 claim + 6 flow + 20 intent records with `git_head = "a"×40`, `worktree_diff_sha256 = "b"×64` (neither is the real commit/diff), `at = 2026-12-31T00:00:00Z`, plain-text synthetic artifacts, and 9 `OWNER-*.json` records written **by the review script** with `decided_by:"owner"` (8 flagged claims + `OWNER-FLOW-05`; owner records had no `evidence_refs`; `OWNER-FLOW-05` omitted them deliberately).

**Positive path**

```
build-register.mjs            exit 0   verification merged: claims 69/69 | flows 6/6 | intents 20/20 | owner decisions 9
verify-register.mjs           exit 0   verification ledger: claims 69/69, flows 6/6, intents 20/20, owner decisions 9
verify-register.mjs --completion  exit 0
  PASS: component register — COMPLETION gate
  COMPLETION: verified claims 69/69; verified flows 6/6; verified intents 20/20; owner decisions 9; target states valid
```

Second rebuild: byte-identical register + md, **still 69/6/20/9**, completion still exit 0 (B2 **fixed**).

**Negative / gating cases — all rejected (exit 1)**

| Case | Result |
|---|---|
| T1 register-only `verified` + fake `verification` (no ledger) | default exit 1 (`verification is never self-asserted`); completion exit 1 |
| R-1/R-2 ledger record deleted, register still verified | default exit 1 (`implementation_status=verified but the ledger says not_started`); completion exit 1 |
| R-3 rebuild after record deletion | completion exit 1 lists `SH-01: no passing verification record verification/AC-SH-01.json` |
| O-1 missing `OWNER-SH-09.json` (after rebuild) | completion exit 1 `SH-09: missing owner decision record … (owner_decision_required)` |
| O-2 missing `OWNER-FLOW-05.json` | completion exit 1 `FLOW-05: owner-gated flow is missing verification/OWNER-FLOW-05.json owner decision record` |
| O-3 `OWNER-SH-09.decided_by="agent"` | completion exit 1 `decided_by must be "owner"` |
| G-1/G-2/G-3 missing claim / flow / intent record | completion exit 1 lists `WD-06`, `FLOW-06`, `INT-20` missing |
| G-4 flow record deleted without rebuild | completion exit 1 |
| L-01 artifact content changed | exit 1 `SHA-256 mismatch` |
| L-02 method mismatch | exit 1 `method must equal the acceptance method dom-snapshot` |
| L-03 check_id mismatch | exit 1 `check_id must equal the acceptance check AC-SH-01` |
| L-04 `at:"x"` | exit 1 `ISO-8601 UTC` |
| L-05 `result:"fail"` | exit 1 `result must be "pass"` |
| L-06 `exit_code:1` | exit 1 `exit_code must be 0` |
| L-07/L-08 empty output / empty command | exit 1 rejected |
| L-09 runtime-probe `artifacts:[]` | exit 1 `method runtime-probe requires at least one actual artifact` |
| L-10 empty `evidence_refs` | exit 1 `must contain at least one entry` |
| L-11 URL evidence | exit 1 `URLs are not accepted evidence` |
| L-12 `C:/Windows/win.ini` | exit 1 `absolute/host paths are rejected` |
| L-13 `register.json` as evidence | exit 1 `cannot be its own evidence` |
| L-14 `reviews/method-review.md` as evidence | exit 1 `review return is not verification evidence` |
| L-15 `verification/artifacts/../AC-SH-01.txt` | exit 1 `must not contain empty, . or .. segments` |
| L-16 `client.js` evidence outside audit folder | exit 1 `evidence must be strictly inside the audit folder` |
| L-17/L-18/L-19 flow / intent check_id swapped; flow method mismatch | exit 1 all rejected |
| L-20 intent runtime-probe without artifact | exit 1 rejected |
| L-21 unknown JSON at ledger root | exit 1 `unknown kind` |
| L-22/L-23 wrong record file name (claim / owner) | exit 1 required-name errors |
| L-24 evidence under `verification/` root not `artifacts/` | exit 1 rejected |
| B-4 invalid ledger before build | builder exit 1 `BUILD FAILED … SHA-256 mismatch`; register + md byte-unchanged |

**Observed residuals (these drive R-01..R-05)**

```
STALE-1  client.js changed after synthetic verification (comment appended)      -> verify --completion exit 0
STALE-2  OC-04 claim prose rewritten in data + build-register (records kept)     -> verify --completion exit 0; claim now "REWRITTEN after verification…"
SL-1     --completion with NO slices.json                                       -> exit 0
SL-2     --completion --slices with NO slices.json                              -> exit 1 (slices.json is missing)
SL-3     --completion with valid slices.json present                            -> exit 0 (auto-validated, slice gate PASS)
SL-4     --completion with invalid slices.json present                          -> exit 1 (bad check id AC-FLOW-01)
OWNER-*  all 9 owner records accepted though authored by the review script; OWNER-INT-14 not required/absent; INT-14 (owner-signoff) passes completion; OWNER-FLOW-05 has no evidence_refs; AC-FLOW-05 artifact is a plain text file -> completion exit 0
TGT-1    FLOW-03 target_status "gap"                                            -> exit 1 structural "target_status must be target or current-works"
```

### 4. Selftest and integrity cross-checks

- `selftest-verifier.mjs` in the temp mirror (with a minimal temp `.git/HEAD` = `0325def342d472a7a8e54fa814d48a6bd566a13d`): **exit 0, `SELFTEST SUMMARY: 77/77 cases passed; 0 failed`**. (It fails with `.git not found` if the mirror has no `.git`; the real repo has `.git`, so this is a mirror artifact, not a selftest defect.)
- **Repo untouched by this re-review:** all **20** files under the repaired folder had identical SHA-256 before and after my tests. `git status` shows only the pre-existing working-tree state from T-904/other agents (plus this new file).
- **Round-1 reviews untouched:** `claims-review.md` 49,687 B @ 02:52:08, `flows-review.md` 55,740 B @ 02:48:45, `method-review.md` 33,757 B @ 02:44:58 — sizes and mtimes identical to my round-1 final listing and all predate the repair files (02:58–03:12).

## Per-finding resolution table (T-901 F-01..F-15 → T-904)

| ID | R1 sev | Resolution | Independent evidence |
|---|---|---|---|
| F-01 | blocker | **fixed** (mechanism); residual R-01/R-03 | Direct tests: register-only self-assert fails default + completion; URL / host / register / review evidence rejected (L-11..L-14); wrong check_id/method, bad `at`, `fail`, missing artifact/evidence, digest mismatch all rejected (L-01..L-10); positive only with a structurally valid ledger. `ledger.mjs:86-110`, `verify-register.mjs:295-323`, `verification/README.md:31-85`. Residual: records are format-authenticated, not execution- or owner-authenticated (R-01, R-03). |
| F-02 | blocker | **fixed** | My synthetic ledger: builder merged 69/6/20/9; second rebuild byte-identical and completion stayed green; deleting a record + rebuild removed it and failed completion (R-3/B-4). `build-register.mjs:34-70`, `verify-register.mjs:302-323`. |
| F-03 | major | **fixed** for claims/flows/intents/owner-record presence; residual R-01/R-04 | Completion exit 1 with 104 missing at research stage; O-1/O-2/O-3 missing/agent owner records fail; G-1..G-4 missing claim/flow/intent records fail; flow/intent check_id mismatch rejected (L-17..L-19); FLOW-05 owner gate enforced. `verify-register.mjs:370-397`. Residual: agent-authored `OWNER-*` accepted (R-01); INT-14 owner-signoff intent needs no owner record (R-04). |
| F-04 | major | **fixed** | Explicit `absence` assertions on OC-14/15/16/AP-16 (20 patterns) re-checked each run: C12 now-present pattern fails `ABSENCE ASSERTION FAILED`; C13 required assertion removed fails; absence claims are `SOURCE-ANCHORED`, legacy `VERIFIED` rejected (C11/C11b). `common.mjs:435-443`, `verify-register.mjs:211-244`, `data-claims-chat.mjs:16-18`, `data-claims-apps.mjs`, `register.json:1524` (SH-29). |
| F-05 | major | **fixed** for client packages; residual scope note R-06 | Index covers **84/84** inventory client packages + 6 experimental/timeline = 90 packages, 1,355 exports; verifier fails if any inventory dir missing or count ≠ 84; `none` is explicitly scoped to indexed packages; pin re-derivation matches. `common.mjs:158-166,217-225`, `verify-register.mjs:257-273`, `README.md:100,148-149`. Residual: 6 experimental packages are a curated subset (R-06). |
| F-06 | major | **fixed** | INT-06 now cites pinned `ui-message-feedback` (`FeedbackDialog`, `FeedbackSurface`, `MessageFeedbackActions`, controllers; `conversation.chat.assistant-actions`/`conversation.input.overlay`), and the package is in the index (index includes `ui-message-feedback`; 84 client count passes). `data-intents-flows.mjs:10`, `register.json:4015` (INT-06), `README.md:143-144`. |
| F-07 | major | **fixed** | Census asserted at 42 functions + 1 class = 43; `DesktopBoundary` is SH-29; verifier independently re-derives classes too; C7/C7b/C8/C9/C9b all fail as required (uncovered class, double claim, new class, new memo form). `common.mjs:27-31,82-124`, `verify-register.mjs:98-118`, `data-claims-shell.mjs` SH-29, `register.json:1524`. |
| F-08 | major | **fixed** | Needle ≥12 alphanumeric chars; occurrence + context SHA-256 stored and re-resolved; empty needle fails builder (B4) and register (S1); wrong/unrelated anchor (S2), alternative occurrence `:6336` (S2b), context hash tamper (S2c), duplicate anchor in source (S2d), shifted anchor (S2e), and register prose tamper (S3) all rejected. `common.mjs:279-347`, `verify-register.mjs:66-86`. Residual staleness after verification is R-03, not an anchor defect. |
| F-09 | major | **fixed** | Missing pin builder exit 1, index untouched (D2); partial pin builder exit 1 (D4b); verifier fails closed with bogus/partial pin (D3/D4); fake export (S8) and baseline tamper (S9) rejected by re-derivation; index carries logical pin ref only and host-path-free. `common.mjs:170-227`, `build-dsh-index.mjs:18-23,49-54`, `verify-register.mjs:246-293`. |
| F-10 | minor | **fixed** | Summary headline counts/citedSlots/dshIndex/verification/census validated; S4 rejected; `match:none` rejects packages, slots and components (S5/S7b); flow/intent check ids enforced (S6). `verify-register.mjs:160-193,203-209,244`, `common.mjs:403-414,427-430,479,498`. |
| F-11 | minor | **fixed** | Validation uses pinned 161-slot catalog (all_slots minus two fork-only keys); S7 fork-only rejected; output reports 34 cited unique vs pinned 161 / fork 163; attribution also enforced (S7c). `verify-register.mjs:195-209`, `common.mjs:229-235,415-426`. |
| F-12 | minor | **fixed (mechanism) / deferred (`slices.json`)** — deferral acceptable | `--slices` validates `aios.slice-plan/1`: SG1 valid passes, SG2 double claim, SG3 empty slice, SG4 unknown claim, SG5 non-claim check id all rejected; present `slices.json` is auto-validated on default/completion. Deferral of authoring is acceptable at research stage. Residual: `--completion` without `slices.json` still exits 0 (R-05, SL-1/SL-2). `verify-register.mjs:325-365`, `FINDINGS-RESOLUTION.md:135`. |
| F-13 | minor | **fixed** | Two rebuilds of register/md/index byte-identical to committed artifacts; no `generated_at_utc` in register/index; `deterministic: true` enforced; no host-absolute path in index; client.js line count computed; labels "uppercase exports" not "components". `build-register.mjs:72-128`, `build-dsh-index.mjs:25-54`, `verify-register.mjs:54-55,275`, DET test. |
| F-14 | minor | **fixed** | `VERIFIED` retired; allowed labels `SOURCE-ANCHORED`/`INFERRED`/`UNKNOWN`; 65 claims SOURCE-ANCHORED, 4 INFERRED; C11/C11b reject VERIFIED; register method defines SOURCE-ANCHORED as not a passed check / not implementation verification. `common.mjs:24-25,402`, `verify-register.mjs:95-96`, `README.md:115`, `build-register.mjs:98-102`. |
| F-15 | nit | **fixed** | Completion success banner is `PASS: component register — COMPLETION gate` (P1); builder and verifier share `deriveModel` + `validateLedger` and builder validates before any write (B3 and B-4); output reports 83 entries (81 unique) and 34 cited vs pinned 161. `verify-register.mjs:428`, `build-register.mjs:31-43`, P1/B3. |

**Round-1 findings: 15/15 fixed** (F-12 mechanism fixed, artifact deferred as accepted; F-01/F-03 carry the residual limits recorded as new findings below).

## New / residual findings

| ID | Severity | Area | Finding | Evidence (file:line) |
|---|---|---|---|---|
| R-01 | **major** | Owner authority / completion | The completion gate accepts **agent-written `OWNER-*.json`** records as owner decisions. My review script wrote all 9 `OWNER-*.json` files (`decided_by:"owner"`, arbitrary `artifact_id`, no `evidence_refs` on `OWNER-FLOW-05`) and `--completion` exited 0. The validator checks only fields (`decided_by === "owner"`, non-empty decision/artifact_id/at); nothing ties the record to an owner-controlled surface, owner signature, or owner-authored artifact. `verification/README.md:112-113` itself says "Agent-authored records are not owner approval", yet the verifier cannot distinguish them, and `COMPONENT-REGISTER.md:405` states `--completion` exits 0 only when "the owner has accepted" — not true as enforced. This is the residual of F-03: owner gating is presence-of-record, not owner authority. | `ledger.mjs:112-125`; `verify-register.mjs:371-389`; `verification/README.md:105-113`; `COMPONENT-REGISTER.md:405`; `build-register.mjs:243`; harness B P1/O-3 |
| R-02 | **major** | Completion rule / FLOW-05 no-redesign | The documented FLOW-05 I0 rule is **not implemented**. `verification/README.md:127-128` (completion rule 6) says FLOW-05's acceptance "additionally requires the 09-I0 evidence (before/after screenshots, region diff, owner visual sign-off) inside its artifact", and README.md:141 says "AC-FLOW-05 is screenshot-diff and requires that I0 evidence first". The verifier has no FLOW-05/I0 content check: `screenshot-diff` only requires a non-empty artifact, and the owner-gate only requires `OWNER-FLOW-05.json`. In P1 the `AC-FLOW-05` artifact was a one-paragraph synthetic text file and `OWNER-FLOW-05` had no `evidence_refs`; `--completion` exited 0. The I0 requirement exists only as prose in `check.expect` (`register.json:5300-5302`). | `verification/README.md:82-85,127-128`; `verify-register.mjs:380-390`; `ledger.mjs:13,105-108`; `README.md:141`; `register.json:5300-5302`; harness B P1 |
| R-03 | **major** | Auditability / freshness | Verification records are **not bound to actual code or claim definition**, so they never expire. `code_revision.git_head` / `worktree_diff_sha256` are format-checked only (40/64 hex) and never compared with the repo HEAD/worktree; the record contains no hash of `client.js`, the claim prose or the acceptance criterion. STALE-1: after synthetic completion, appending a line to `client.js` still left `--completion` exit 0. STALE-2: rewriting OC-04's claim prose in the authoring data and running `build-register.mjs` kept the old record valid and `--completion` exit 0. P1 used `git_head="a"×40`, `worktree_diff_sha256="b"×64` with no error. The recorded revision is useful metadata for a human auditor, but the gate itself cannot detect stale verification. | `ledger.mjs:98-100`; `verify-register.mjs:295-323`; `build-register.mjs:47-64`; `verification/README.md:66-69`; harness B STALE-1/STALE-2/P1 |
| R-04 | minor | Owner gating / INT-14 | `INT-14` ("Manage permissions") has `check.method:"owner-signoff"` and its `expect` says "the owner record names the chosen model", but completion requires an `OWNER-<id>.json` only for claims and the owner-gated flow — never for intents — and the owner-decision schema permits `subject_type` only `claim|flow`. P1 passed completion with **no `OWNER-INT-14`**; the intent loop checks only the verification record/check_id/target_state. `verification/README.md:84-85` says an owner decision record is mandatory for `owner-signoff`. | `register.json:4232-4234`; `verify-register.mjs:375-378,391-396`; `ledger.mjs:140-154`; `verification/README.md:84-85,107-108`; harness B P1 |
| R-05 | minor | Slices / completion | Slices deferral judgment: **deferring authoring `slices.json` to the plan stage is acceptable** (research output does not contain a plan; `--slices` validator and schema exist and passed SG1–SG5; a present `slices.json` is auto-validated on default/completion). Residual: `--completion` with **no** `slices.json` exits 0 (SL-1), while `--completion --slices` fails (SL-2); so the final completion command can be green without any claim→slice mapping. Either make `--completion` require `slices.json` (or wire the slice check into completion when absent) or document `--completion --slices` as the final command. | `verify-register.mjs:325-365`; `README.md:30-32,198`; harness B SL-1..SL-4 |
| R-06 | minor | DSH index scope | The 84/84 client-package coverage is fixed, but the "6 experimental/timeline packages" are a **curated subset**, not all pinned experimental UI packages. The pin has at least 8 further `packages/experimental/client-ui-*` packages with client sources and exports not indexed: `client-ui-forge` (`ChangedFiles`, `ChangesTab`, `ChangesView`, `ReviewTab`, `ReviewPage`, `ReviewQueue`, `SessionPanel`), `client-ui-slot-inspector`, `client-ui-cot-translation`, `client-ui-office-frame-forwarding`, `client-ui-worktree`, `client-ui-im-connector`, `client-ui-exec-host`, `client-ui-claude-code-mods`. README says "84 client + 6 experimental/timeline" and `none` is scoped to "indexed pinned packages", which is literally honest, but the 6 are hand-picked; `client-ui-forge`'s `ChangedFiles`/`ReviewTab`/`ReviewPage` overlap the change/review surface of OC-15/WD-06 and deserve an explicit note or indexing. | `common.mjs:34-41,158-166`; `README.md:15,100,148`; `FINDINGS-RESOLUTION.md:68`; `pin:packages/experimental/client-ui-forge/src/client/ChangedFiles.tsx:122`; `pin:…/src/client/ChangesTab.tsx:696`; `pin:…/src/client/ReviewTab.tsx:46`; `pin:…/src/client/review-page/ReviewPage.tsx:69`; `pin:…/src/panel.ts:69` |
| R-07 | nit | Flow target-state waiver | The owner-waiver path for a `gap`/`partial` flow `target_status` is unreachable: verification README completion rule 2 and README.md:32 say such a target needs `OWNER-<flow>.json`, but `TARGET_STATUSES`/`deriveModel` and the verifier structurally require `target_status` ∈ `target|current-works` before completion; TGT-1 (`FLOW-03.target_status="gap"`) fails structurally. Currently all 6 flows have `target_status:"target"`, so no current state is affected — either allow `gap`/`partial` target_status with an owner waiver or remove the waiver wording and the dead branch. | `common.mjs:23,495`; `verify-register.mjs:150,384-386`; `verification/README.md:120-122`; `README.md:32`; harness B TGT-1 |

**Remaining findings by severity:** 0 blocker · **3 major** (R-01, R-02, R-03) · **3 minor** (R-04, R-05, R-06) · **1 nit** (R-07). No round-1 finding remains unfixed.

## Verified correct (independent re-review)

- Research gate: default exit 0; 69 claims; **43/43** (42 functions + 1 React class `DesktopBoundary` = SH-29); match 7 exact / 40 closest / 4 already-native / 18 none; decisions 35 keep / 14 adapt / 6 reuse / 6 retire / 8 owner-decision; 19 structural gaps; 20 intents; 6 flows; **83 anchors (81 unique)** re-resolved; **20/20 absence assertions**; **90 packages / 1,355 exports**; **34 cited slots of pinned 161**; 0 ledger records.
- `--completion`: exit 1 with **104** missing items (69 claims + 6 flows + 20 intents + 9 owner decisions, 0 target-state problems).
- All 84 inventory client packages are covered; index equals a fresh pin re-derivation; baseline/commit/version/counts match inventory; fake export, baseline tamper, missing pin and partial pin all fail closed; builder index untouched on failure; both builders byte-deterministic and equal to the committed artifacts.
- Census catches classes, exported/arrow/memo/forwardRef/context forms and fails on new/unclaimed/double-claimed/other forms; SH-29 `DesktopBoundary` is claimed and verified; summary/top-level counts enforced.
- Anchors: non-empty ≥12 alphanumeric needles, occurrence index + context SHA-256; empty, wrong, moved, alternative-occurrence, duplicate-source anchor and register prose tamper all rejected; builder fails before write on empty/ambiguous/invalid anchors.
- Absence: OC-14/OC-15/OC-16/AP-16 20 literal patterns re-checked each run; present pattern fails; removed required assertion fails; `VERIFIED` label retired and rejected in both register and data.
- Slots: pinned 161 catalog used, fork-only rejected; `match:none` with package/component/slot rejected; each cited slot attributed to a cited package; 34 cited unique reported separately from 161.
- Ledger mechanics: all 24 ledger tamper cases (digest, method, check_id, at, result, exit_code, command/output, missing artifact, evidence URL/host/register/review/traversal/outside, wrong file name, unknown kind, intent/flow mismatches) rejected; missing claim/flow/intent/owner records fail completion; register-only self-assert fails default + completion; rebuild after deletion removes verified status; builder refuses an invalid ledger before writing; valid synthetic ledger passes completion 69/69, 6/6, 20/20, 9 owners, and rebuild preserves it.
- Integrity: all 20 subject files byte-identical before/after my tests; round-1 reviews untouched (sizes/mtimes predate T-904); no repo writes except this return file; selftest 77/77 in temp mirror.

## Slices deferral judgment

**Acceptable** to defer `slices.json` to the plan stage: the research register should not embed an implementation plan (and T-904 was forbidden to write one), while the validator, schema and rejection rules already exist and pass independent tests (SG1–SG5); any `slices.json` that appears is validated automatically on every run including `--completion`. The only residual (R-05, minor) is that the bare `--completion` command does not require the file to exist; at plan/implementation time use `--completion --slices` (which fails when absent) or change `--completion` to require slices.

## Limits

- This is a method / evidence-chain re-review with independent tamper tests on a **temp mirror**; no runtime mount, DOM probe, browser play or screenshot was run. I did not re-judge the semantic truth of all 69 claim prose statements or DSH behaviour; I verified mechanics, anchors, absence literals, census, index coverage, gating and tamper behaviour.
- The "synthetic ledger" records and artifacts are mine and are **not evidence** that any acceptance check passed; they exist only to prove the gate's positive and negative mechanics, exactly as the task asked. The positive pass demonstrates the gate mechanics, and the residual findings show what that pass does not authenticate.
- My temp mirror had no `.git`, so `readGitHead` could not be exercised against the temp REPO; the verifier's pin re-derivation read the real pinned checkout's `.git` successfully, and the selftest needed a minimal temp `.git/HEAD` to run. I did not test a repository where the pin `.git` is unreadable in the real repo (the code path was exercised through the fake-pin D4 test).
- I inspected the excluded experimental packages by directory/export scan, not by reading their full UI behaviour; R-06 is a scope/coverage observation, not a claim that any specific `none` statement is false.
- Owner/budget/FlowGate surfaces were not touched; `.flowgate/**`, `AGENTS.md`, `docs/FLOWGATE_AGENT_ACK.md`, budget files and other agents' files are outside this review's write scope. I did not verify the other reviewers' findings (T-899/T-900) beyond confirming their return files are untouched.

## Ranked residual fixes (recommendations only; no plan written)

1. **P1 — Make owner acceptance authentic or stop claiming it (R-01).** Either (a) require an owner-controlled artifact/record the agent cannot self-author (e.g., a Watchdog `review_artifact` id/hash from the owner route, an owner-signed decision digest, or an owner-only step outside `verification/`), or (b) split the gate: `--completion` proves evidence-record completeness and a separate owner-acceptance gate is required before "done", and remove "and the owner has accepted" from COMPONENT-REGISTER.md:405. State explicitly in README/verification README that agent-authored `OWNER-*` records pass the evidence gate. Acceptance: P1 with script-authored OWNER files must not be reported as owner-accepted completion.
2. **P1 — Enforce or remove the FLOW-05 I0 rule (R-02).** Add a FLOW-05 artifact manifest check requiring the before/after screenshots (or their hashes), region diff and owner visual-sign-off artifact with matched digests (e.g., `AC-FLOW-05.before.png`, `after.png`, `region-diff.*`, `OWNER-FLOW-05` bound), and make missing/empty I0 artifacts fail completion; or delete completion rule 6 from verification/README.md:127-128 and correct README.md:141 to say I0 is a manual owner-review requirement. Acceptance: a plain-text `AC-FLOW-05` artifact + bare `OWNER-FLOW-05` must fail if rule 6 is kept.
3. **P1 — Bind verification to revision and definition so it can expire (R-03).** Add `inputs_sha256` to each record over the verified inputs (at minimum `client.js` SHA-256 + the claim/intent/flow JSON definition incl. acceptance `expected` + dsh index/authoring data hash as applicable) and have the verifier recompute it; compare `git_head` to actual `git rev-parse HEAD` when `.git` is present and define/recompute `worktree_diff_sha256`; fail completion when inputs changed since verification. Acceptance: STALE-1 and STALE-2 fail; a fake `git_head="a"×40` fails.
4. **P2 — Gate owner-signoff intents too (R-04).** Allow `subject_type:"intent"` in owner-decision records and require `OWNER-INT-14.json` (or drop `owner-signoff` from INT-14 and make its acceptance a concrete testable check). Acceptance: completion without an INT-14 owner record fails.
5. **P2 — Make completion require slices (R-05).** At plan stage either require `slices.json` for `--completion` or document and use `--completion --slices` as the final command; when `slices.json` is absent at completion, fail with "plan slices missing".
6. **P3 — Make experimental scope explicit (R-06).** Say "6 selected experimental/timeline packages" everywhere, list the 8 excluded `client-ui-*` packages and why; either index all experimental client-UI packages or add a note that OC-15/WD-06 change/review mappings were checked against `client-ui-forge` and intentionally excluded.
7. **P3 — Remove the dead target-state waiver branch or implement it (R-07).** Either allow `target_status: "partial"/"gap"` in the model with an `OWNER-<flow>.json` waiver at completion, or delete the waiver wording/dead branch so docs and code agree.

---

*Independent round-2 re-review for T-911 / shared task `task-7`. Round-1 F-01..F-15: all fixed. Round-2 verdict: `changes` for residual completion-gate findings R-01..R-07 (3 major, 3 minor, 1 nit); the research register and its research gate are ready for owner Gate R1. Repo write scope: this file only. Tamper tests confined to `%TEMP%\rr-t911`; no edits to subject files, v1 reviews, scripts, client, register, board, `.flowgate/**`, budgets, other agents' files; no commits; no plan.*
