# Method re-review (round 3) — T-912 repair confirmation of R-01..R-07

**FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budgets or other budget surfaces without an owner-approved proof-backed record.
*Honesty note: this daily desktop session has no `flow_*` tools registered. I did not read, edit or touch `.flowgate/**`, budget files, or other agents' work; I wrote only this return file in the repository, and all tamper tests ran on temp copies under `%TEMP%\rr3-t917`.*

**Reviewer:** `method-reviewer` (independent reviewer; author of T-901 round-1 and T-911 round-2 returns)
**Task:** T-917 · **Shared team task:** `task-10` · **Project:** P-22 · **Goal:** G-212
**Subject:** T-912 round-2 repair by research-fixer (working tree atop commit `0325def`): `subject-inputs.mjs` (new); changed `common.mjs`, `ledger.mjs`, `verify-register.mjs`, `build-register.mjs`, `build-dsh-index.mjs`, `selftest-verifier.mjs`, `data-claims-*.mjs`, `data-intents-flows.mjs`, `README.md`, `FINDINGS-RESOLUTION.md`, `verification/README.md`, generated `register.json` / `COMPONENT-REGISTER.md` / `dsh-component-index.json`.
**Date:** 2026-12-31 UTC
**Round-3 verdict:** `pass` — **R-01..R-07 are all fixed and independently verified** on a temp mirror. **0 blocker, 0 major, 2 minor residual findings (R2-01, R2-02), 1 nit (R2-03).** The research gate passes (69 claims; 43/43; 103 DSH packages = 84 client + 19 experimental incl. `client-ui-forge`; 1,854 exports re-derived from the pin; 35 cited slots of pinned 161; 20/20 absence assertions; 0 ledger records), `--completion` fails honestly with 106 items, determinism holds, and the residual findings are narrow auditability/edge issues that should be fixed before relying on the completion gate for final owner acceptance.

## Scope checked

- Repaired folder `docs/audits/aios-component-claims-2026-12-31/` in the current working tree: `verify-register.mjs`, `common.mjs`, `ledger.mjs`, `subject-inputs.mjs`, `build-register.mjs`, `build-dsh-index.mjs`, `selftest-verifier.mjs`, `verification/README.md`, `verification/artifacts/README.md`, `register.json`, `dsh-component-index.json`, `COMPONENT-REGISTER.md`, `README.md`, `FINDINGS-RESOLUTION.md`, all four authoring data files.
- `client.js` and `index.js` at `0325def` (read-only), `docs/audits/aios-dsh-ui-fork-merge-2026-12-31/dsh-ui-inventory.json`, and pinned DSH `C:/Apps/ai-os-bundle/repos/deepseek-harness` at `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` / `0.4.0-rc.1`.
- Owner-route store default `C:\Users\jason\.dsh\storages\aios_review_artifacts.json`: only hash/mtime observed and read indirectly by the repo verifier during `--completion`; **never written**. All binding tests used a synthetic store at `%TEMP%\rr3-t917\store\aios_review_artifacts.json` via `--owner-store` / `AIOS_REVIEW_ARTIFACT_STORE`.
- Round-1/round-2 return files in `reviews/` (read-only; integrity checked); all tamper tests on an independent mirror at `%TEMP%\rr3-t917\repo` with pristine snapshot and a temp `.git/HEAD` = `0325def342d472a7a8e54fa814d48a6bd566a13d`.

## Method (commands + outputs)

### 1. Repo runs (read-only)

```
node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs
  exit 0
  PASS: component register — research completeness
   - claims: 69 | AI OS top-level components: 43/43 (42 functions + 1 React class; asserted census)
   - match: already-native=4, closest=41, none=17, exact=7
   - intents: 20 | flows: 6
   - evidence anchors: 84 entries (82 unique) re-resolved: occurrence index + SHA-256 line context matched
   - absence assertions re-checked: 20/20 passed across OC-14, OC-15, OC-16, AP-16
   - DSH index: 103 packages (84 client + 19 pinned experimental client packages incl. client-ui-forge), 1854 uppercase exports; baseline a27af8b2… @ 0.4.0-rc.1; re-derived from pin and matched
   - DSH slots: 35 cited unique, all in pinned 161-slot catalog (fork 163 catalog not used for validation); attribution checked
   - verification ledger: claims 0/69, flows 0/6, intents 0/20, owner decisions 0 (records present: 0)
   - owner-route store: not read (0 owner records; --completion requires it) — the verifier cannot authenticate a human; it validates the binding to accepted owner-route decisions
   - slice gate: plan-stage (slices.json not authored; --completion REQUIRES slices.json covering every claim)

node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --completion
  exit 1
  COMPLETION GATE: NOT COMPLETE
  Unverified/incomplete items: 106 (claims 69/69; flows 6/6; intents 20/20; owner decisions missing 10; target-state problems 0; plan slices 1)

node docs/audits/aios-component-claims-2026-12-31/verify-register.mjs --slices
  exit 1   slices.json is missing
```

Matches README.md:46-90 and the lead's stated baseline (69 claims, 43/43, 103 packages, 1,854 exports, 35 cited slots, 20/20 absence, 106 completion items).

### 2. Independent scans (not trusting the self-test or resolution map)

- **Experimental coverage (R-06):** scanned `packages/experimental/*` at the pin for `src/client` or `client-ui-*` (19) and for any `.tsx`/`.jsx` files (18 dirs; all indexed; no unindexed dir has client `.tsx` outside `src/client`; `webworker-runtime` is the 19th with `.ts` client sources). The set of 19 indexed experimental keys equals the pin set exactly: `client-ui-claude-code-mods, -connectors, -cot-translation, -exec-host, -forge, -im-connector, -office-frame-forwarding, -read-aloud, -sidechat, -slot-inspector, -stats, -voice-input, -worktree, inspector, liveshare, session-auto-resume, session-inspector, timeline, webworker-runtime`.
- **Index:** 103 packages = 84 client + 19 experimental, 1,854 uppercase exports, all 19 experimental keys present including `experimental/client-ui-forge`; `client-ui-forge` exports include `ChangedFiles`, `ChangesTab`, `ChangesView`, `ReviewTabBody`, `ReviewPage`, `ReviewQueue`, `ChangeRequestCard`, `SessionPanel`.
- **WD-06 reclassification:** `register.json:3835` WD-06 is `match:"closest"`, package `experimental/client-ui-forge`, components `ReviewPage, ReviewTabBody, ReviewNavIcon, ChangeRequestsSection, ChangedFiles, ChangesTab, ReviewQueue`, decision `keep-aios-extension`; note states it is code-host change-request review, not an owner-decision/video-review ledger; `data-claims-apps.mjs:28`; README.md:104,117.
- **Owner store:** default store exists (150,750 B); repo default run does not read it; repo `--completion` reads it read-only. Store content was not inspected.

### 3. Temp harness (own scripts; 27 + 34 + 54 checks)

The mirror includes `client.js`, `index.js`, inventory and a temp `.git/HEAD`; the synthetic owner store, ledger records, artifacts and slices are mine and are **not evidence**. Synthetic records used the real `subject-inputs.mjs` helper values for `subject_sha256`, `source_sha256` and `code_revision`; artifacts are plain text (role-tagged for `screenshot-diff`); the 10 owner records were written by my script against a synthetic owner-route store with accepted decisions.

**Positive synthetic completion (P1)**

```
build-register.mjs                         exit 0  verification merged: claims 69/69 | flows 6/6 | intents 20/20 | owner decisions 10
verify-register.mjs --owner-store <tmp>    exit 0  verification ledger: 69/69, 6/6, 20/20, owner decisions 10; owner-route store: OK (revision 1, 10 artifacts); slice gate: PASS (4 slices, 69 claims mapped)
verify-register.mjs --completion --owner-store <tmp>  exit 0
  PASS: component register — COMPLETION gate
  COMPLETION: verified claims 69/69; verified flows 6/6; verified intents 20/20; owner decisions 10 (store-bound); target states valid; slices valid and complete
```

Also verified: `AIOS_REVIEW_ARTIFACT_STORE` env override passes; a second rebuild is byte-identical and completion stays green (69/6/20/10 preserved); `subject-inputs.mjs claim SH-01` output exactly equals the staleness fields in `AC-SH-01.json`; the synthetic store hash is unchanged by every verifier run; the 105 records are `69 claim + 6 flow + 20 intent + 10 owner`.

**Stage 1 — research gate / R-06 (27/27 as required):** baseline default/`--completion`/`--slices`; empty `contains`; empty data needle (builder exit 1, outputs untouched); alternative occurrence `:6336`; context-hash tamper; register prose tamper; summary tamper; `match:none` + package; fork-only slot; unattributed slot; new class component; legacy `VERIFIED`; now-present absence pattern; removed required absence; unknown claim; invalid slot fails build before write; fake export in index; baseline git_commit tamper; index missing `experimental/client-ui-forge` rejected; removing `client-ui-forge` from temp `EXPERIMENTAL_PACKAGES` makes the index builder exit 1 with `unindexed pinned experimental client-UI package: packages/experimental/client-ui-forge` and leaves the index untouched, and the verifier fails closed; two rebuilds of register/md/index are byte-identical to the committed artifacts; WD-06 check; index counts check.

**Stage 2a — R-01 owner binding (15 cases) and R-02 I0 roles (8 cases), 33/34 exact includes + 1 harness-wording mismatch:**

| Case | Result |
|---|---|
| R01-1 OWNER `artifact_id` absent from store | default + completion **exit 1** (`does not exist in the Watchdog review-artifact store — an agent-authored OWNER record without a matching owner-route decision is not owner authority`) |
| R01-2 / 2b store decision `pending` / `declined` | **exit 1** (`decision.status is "pending"/"declined"`) |
| R01-3 store `decidedBy:"agent"` | **exit 1** |
| R01-4 OWNER `decision` ≠ store `choice` | **exit 1** |
| R01-5 OWNER `at` ≠ store `decidedAt` | **exit 1** |
| R01-6 store title/subject/summary no longer names `SH-09` | **exit 1** (`does not reference SH-09`) |
| R01-7 reuse `ra-sh-09`/its choice for `SH-11` (title does not name SH-11) | **exit 1** (`does not reference SH-11`) |
| R01-8 store `decisionRequested:false` | **exit 1** |
| R01-9 OWNER `decided_by:"agent"` | default **exit 1** (`decided_by must be "owner"`) |
| R01-10 completion with unreadable store (`--owner-store` missing file) | **exit 1** (`owner-route Watchdog review-artifact store unreadable (fail closed)`) |
| R01-10b default with owner records + unreadable store | **exit 1** same fail-closed |
| R01-11 invalid-JSON store / R01-12 wrong-shape store | **exit 1** (`cannot parse` / `has no global.artifacts[]`) |
| R01-13 `--owner-store` without path | **exit 1** (`--owner-store requires a path argument`) |
| R01-14 clean research default with bogus store path | **exit 0** (store not read) |
| R01-15 clean research completion with bogus store path | **exit 1** (store unreadable + 106 missing) |
| R02-1 AC-FLOW-05 plain-text artifact without roles + owner refs to plain file | default + completion **exit 1** (`requires an artifact declaring role "before-screenshot"`, `"after-screenshot"`, `"region-diff"`) |
| R02-2 FLOW-05 missing `region-diff` role | **exit 1** |
| R02-3 OWNER-FLOW-05 `evidence_refs` deleted | default + completion **exit 1** (`evidence_refs must point at the "before-screenshot" artifact …`) |
| R02-4 OWNER-FLOW-05 refs missing region-diff | **exit 1** (`evidence_refs must point at the "region-diff" artifact`) |
| R02-5 OWNER-FLOW-05 ref digest mismatch | **exit 1** (`SHA-256 mismatch`) |
| R02-6/6b screenshot-diff claim OC-01 missing `region-diff` role | default + completion **exit 1** (generalized role check) |

The single harness mismatch was my expected substring `slice gate: PASS (4 slices, 69/69 claims mapped)` in **default** mode; default prints `PASS (4 slices, 69 claims mapped)` (completion prints `69/69 claims mapped`). Behavior is correct. P1 default output confirmed ledger 69/69, 6/6, 20/20, owner decisions 10, store OK, slice gate PASS, 105 records.

**Stage 2b — R-03 staleness (14 both-mode cases), R-04 (6), R-05 (12), R-07 (8): 54/54 as required:**

- **R-03:** STALE-1 appending a comment to `client.js` → default + completion exit 1 (`STALE: client.js changed since verification`); STALE-1b appending to `index.js` → `STALE: index.js changed since verification`; STALE-2 rewriting OC-04 claim prose in the authoring data + builder (builder exit 0, merges old record) → default + completion exit 1 (`STALE: subject_sha256 …`, `STALE: code_revision.worktree_diff_sha256 …`); REV-1a fake `git_head="a"×40` → `STALE: code_revision.git_head … does not equal the repository HEAD`; REV-1b fake worktree `"b"×64` → `STALE: … worktree_diff_sha256`; REV-1c both; REV-2a/b fake `source_sha256` for client.js/index.js; REV-2c fake `subject_sha256`; REV-3 moving temp `.git/HEAD` to a different commit → STALE; REV-4 removing temp `.git` → `STALE: cannot read the repository git HEAD (fail closed)`. All fail in **default and completion**.
- **R-04:** deleting `OWNER-INT-14.json` without rebuild → default fails `INT-14: register owner_decision does not match the verification ledger`; removing + rebuild merges 9 owners, default passes with 9, completion fails `INT-14: missing owner decision record verification/OWNER-INT-14.json (owner-signoff acceptance)` and `owner decisions missing 1`; store artifact not naming `INT-14` → `does not reference INT-14`; `INT-14` `target_status:"gap"` is rejected by default verifier and builder (`intent target_status must be target or current-works`).
- **R-05:** no `slices.json` → default passes with `slice gate: plan-stage …`, completion **exit 1** (`plan slices missing: slices.json is required at completion`; `Unverified/incomplete items: 1`; `plan slices 1`); partial draft slices (WD slice omitted) → `--slices` exit 0 `PASS (3 slices, 63 claims mapped)`, default exit 0, completion **exit 1** (`claim WD-06 is not mapped to any slice`); empty slice, bad check id `AC-FLOW-01`, claim in two slices, claim missing its matching check, unknown claim, wrong schema, invalid JSON all rejected at completion (wrong schema also rejected by default when the file is present).
- **R-07:** with `FLOW-03 target_status:"gap"` in authoring data + rebuild → builder/default verify pass structurally (summary `flowsByTargetStatus {"gap":1}`); completion without waiver fails `FLOW-03: target_status gap is gap/partial and needs an explicit owner waiver record verification/OWNER-FLOW-03.json` (`target-state problems 1`); with a synthetic 11th store-bound `OWNER-FLOW-03.json` (accepted store artifact naming FLOW-03; choice/at match) plus full ledger/slices → completion **exit 0** (`owner decisions 11 (store-bound); target states valid; slices valid and complete`); removing the waiver + rebuild → default passes, completion fails target state again; binding the waiver to unrelated `ra-sh-09` → `does not reference FLOW-03`. Intents stay non-waivable (R-04).

**Selftest (cross-check only):** `selftest-verifier.mjs` in the temp mirror with the temp `.git/HEAD`: **exit 0, `SELFTEST SUMMARY: 107/107 cases passed; 0 failed`**; real default owner-store hash unchanged by it (it uses its own temp store via env).

### 4. Determinism and integrity

- Two `build-register.mjs` and two `build-dsh-index.mjs` runs in temp: all exit 0; `register.json`, `COMPONENT-REGISTER.md`, `dsh-component-index.json` **byte-identical to committed artifacts**.
- **Pre-existing audit-folder files:** all 20 files present at my start are byte-identical at my end. The only other change under the audit folder was another reviewer's concurrent `reviews/flows-rereview-r2.md` (03:50:00 local); the existing six review returns (`method-review.md`, `claims-review.md`, `flows-review.md`, `method-rereview.md`, `claims-rereview.md`, `flows-rereview.md`) are unchanged (sizes/mtimes identical). This return file is my only repo write.
- **Real owner store changed concurrently, not by my commands:** hash `E59CF83D…` @ 11:21:08Z → `155A39B1…` @ 11:50:48Z. My repo commands were read-only and the store hash/mtime stayed stable across the post-change repo default/completion re-runs (default exit 0; completion exit 1, 106 items). All my store tests used the temp synthetic store (hash unchanged across all verifier runs); selftest used its own temp store. The real store is outside my write scope and I did not write it; I report the concurrent change as drift for the lead.

## Per-finding resolution table (round-2 R-01..R-07 → T-912)

| ID | R2 sev | Resolution | Independent evidence |
|---|---|---|---|
| R-01 | major | **fixed** (store-bound owner authority); residual R2-01/R2-02 | `verification/README.md:113-175`; `ledger.mjs:37-60` (`--owner-store`/env/default), `64-82` (`validateOwnerBinding` all 7 binding rules), `194-207`, `225-231`; `verify-register.mjs:345-371` (read store, fail closed, bind every OWNER, FLOW-05 gate evidence), `434-453`. My 15 cases: artifact absent, pending/declined, `decidedBy:agent`, choice/at mismatch, missing subject token, replay to wrong subject, `decisionRequested:false`, OWNER agent, unreadable/invalid/wrong-shape store, missing arg all rejected; clean research default does not read store; synthetic store accepted and never written by the verifier. Residuals R2-01 (one artifact that mentions multiple subject ids can bind several OWNER records) and R2-02 (override store path/hash not printed in the completion receipt). |
| R-02 | major | **fixed** (role-tagged I0 artifacts + owner evidence_refs); note role tags are metadata only | `common.mjs:165-171` (`SCREENSHOT_ROLES`, `requiredArtifactRoles`); `ledger.mjs:143-160` (required roles), `162-192`, `301-321` (owner gate evidence refs must match role artifacts path+digest); `verify-register.mjs:364-368, 380-390`; `verification/README.md:103-107, 196-198`. Tests R02-1..R02-6b: plain-text FLOW-05 artifact without roles failed; missing region-diff failed; bare OWNER-FLOW-05 `evidence_refs` failed; partial/wrong-digest owner refs failed; OC-01 missing region-diff failed. P1 with role-tagged artifacts + owner refs passed. Limit: a text file tagged with the three role names passes; content authenticity remains reviewer/owner inspection. |
| R-03 | major | **fixed** (staleness binding recomputed and enforced) | `common.mjs:29-40` (evidence inputs), `118-132` (`sourceHashes`, `worktreeFingerprint`), `134-163` (`subjectDefinition`/`subjectSha256`); `ledger.mjs:174-181, 274-297` (`checkFreshness`: real HEAD, worktree fingerprint, subject hash, client.js/index.js hashes); `verify-register.mjs:329-343` (freshness for every present record, fails closed without `.git`); `subject-inputs.mjs:22-29`; `verification/README.md:70-86`. Tests: STALE-1 client.js, STALE-1b index.js, STALE-2 prose+rebuild, REV-1a/b/c, REV-2a/b/c, REV-3 HEAD moved, REV-4 no `.git` — all rejected in default + completion; P1 helper values match records. |
| R-04 | minor | **fixed** (INT-14 owner-signoff intent gated) | `ledger.mjs:140-154, 225-231` (owner subject_type now `claim|flow|intent`); `verify-register.mjs:459-461` (owner-signoff intent requires `OWNER-INT-14.json`); `verification/README.md:171-175, 194-195`; `register.json:4248` (INT-14), `4265-4267` (`AC-INT-14` owner-signoff). Tests: missing OWNER-INT-14 (rebuild) fails completion with `INT-14: missing owner decision record …`; wrong token fails; intent gap target non-waivable. P1 has 10 owner records incl. INT-14. |
| R-05 | minor | **fixed** (completion requires valid complete slices); deferral accepted | `verify-register.mjs:373-429` (completion: `slices.json` present, schema, per-slice rules, all claims mapped), `433, 464, 486-490`; README.md:31-34, 186, 199; `verification/README.md:181-186`. Tests: no slices → completion exit 1 (`plan slices missing …`, 1 item); partial draft accepted by `--slices`/default but completion rejects unmapped WD claims; empty slice, non-claim check, double claim, missing check, unknown claim, wrong schema, invalid JSON rejected; P1 with 4 slices mapping 69/69 passes. Research stage has no `slices.json` (plan stage owns it) — acceptable deferral now that completion requires it. |
| R-06 | minor | **fixed** (all 19 experimental client packages indexed; WD-06 reclassified with evidence) | `common.mjs:48-72` (19 list), `294-309` (pin scan fails closed on any unindexed `src/client` or `client-ui-*` experimental package); `verify-register.mjs:250-299` (expected set, counts, pin re-derivation all 103 packages); `dsh-component-index.json` counts 84+19+1,854. Independent scan: indexed set equals pin set of 19 exactly; no unindexed experimental dir has `.tsx` client code outside `src/client`. WD-06: `register.json:3835`, `data-claims-apps.mjs:28`, README.md:104,117 — `closest` → `experimental/client-ui-forge` (`ReviewPage/ReviewTabBody/ChangeRequestsSection/ChangedFiles/ChangesTab/ReviewQueue`), decision `keep-aios-extension`, note states it is code-host change-request review, not the AIOS owner-decision/video ledger. Tests: index missing forge rejected; temp unlisted-forge builder/verifier fail closed; build deterministic. |
| R-07 | nit | **fixed** (flow target-status owner waiver is real); residual output nit R2-03 | `common.mjs:25, 633` (`FLOW_TARGET_STATUSES` allows gap/partial); `verify-register.mjs:126, 156, 447-449` (completion: gap/partial needs store-bound `OWNER-<flow>` waiver), `459` (intents non-waivable); `ledger.mjs:64-82` (waiver binding). Tests R07-1..R07-6: gap target builds/default-verifies; completion without waiver fails target state; with store-bound `OWNER-FLOW-03` waiver completion passes with 11 owners; waiver unbound to FLOW-03 rejected; intent gap rejected. |

**Round-2 findings: 7/7 fixed.** No round-2 finding remains open.

## New / residual findings

| ID | Severity | Area | Finding | Evidence (file:line) |
|---|---|---|---|---|
| R2-01 | minor | Owner binding / replay | **One store artifact can bind more than one OWNER record when its title/subject/summary mentions another subject id.** I appended `Related: SH-09 footer decision.` to the synthetic FLOW-05 store artifact's `summary`, then pointed `OWNER-SH-09.json` at `artifact_id:"ra-flow-05"` with `decision:"approve-flow-05"` and `at` = the same `decidedAt`; after rebuild, default verify and `--completion` both exited 0 (owner decisions 10), so a single owner decision for FLOW-05 satisfied both FLOW-05 and SH-09. The binding haystack is `[title, subject, summary]` and there is no uniqueness/1:1 check between store artifact ids and OWNER subjects or count of distinct artifacts. This partially defeats rule 7 ("an owner decision for an unrelated artifact cannot be replayed") when an owner artifact cross-references related claims (FLOW-05 naturally relates to SH-09/SH-10/SH-11)). | `ledger.mjs:64-82` (token test over title/subject/summary lines 77-80); `verify-register.mjs:361-363` (binding loop), `325`, `510` (owner count = records, not distinct artifacts); my replay probe (P1 baseline + summary mention + OWNER-SH-09 rebind + rebuild → default exit 0, completion exit 0). Fix: require a dedicated subject field or exact subject match in `title`/`subject`; enforce one store artifact id per OWNER subject (and one subject per artifact); report distinct bound artifacts. |
| R2-02 | minor | Auditability / owner-route store override | **The completion receipt does not identify which owner store was used, so a synthetic/override store produces an indistinguishable `COMPLETION gate` pass.** With `--owner-store %TEMP%\rr3-t917\store\aios_review_artifacts.json` (or `AIOS_REVIEW_ARTIFACT_STORE`), `--completion` exits 0 and prints only `owner-route store: OK (revision 1, 10 artifacts)` — no path, no store SHA-256, no "override/test store" flag. An auditor reading the transcript/`register.json` cannot tell whether the default owner-route store or an agent-writable synthetic store was bound; the same is true for `summary.verification` (counts only). The docs do say the verifier cannot authenticate a human and synthetic fixtures are mechanics-only, so this is an auditability gap rather than a broken binding. | `ledger.mjs:37-46` (override resolution), `48-60` (load); `verify-register.mjs:347-360` (only `revision` + artifact count captured), `507` (output line), `509-510` (completion line); `verification/README.md:115-122`, README.md:204; P1 receipt output. Fix: print `store source` (`default`/`--owner-store`/env), path (or logical id), file SHA-256, revision, artifact count, and a clear `SYNTHETIC/TEST STORE` banner or refuse override at final acceptance unless an explicit test flag is set; record the store binding in the completion summary. |
| R2-03 | nit | Output accuracy | **Default-mode status lines are hardcoded research-stage/current-state text and misreport non-research states.** With 105 valid records and 4 slices present, default verify still ends `…research stage has no slices.json and no verification records — expected`; with the R-07 gap-waiver case (`FLOW-03 target_status:"gap"`) default verify prints `flows: 6 (all target_status target/current-works; current statuses honest)`. Not a gate-logic defect (exit codes and checks are correct), but the audit log contradicts the actual state. | `verify-register.mjs:501` (hardcoded line), `512` (hardcoded research-stage line); observed outputs in P1 default (`105 records`, `slice gate: PASS`) and R07-2 (`FLOW-03 target_status gap`). Fix: derive both lines from the actual register/ledger state. |

**Remaining findings by severity:** 0 blocker · 0 major · **2 minor** (R2-01, R2-02) · **1 nit** (R2-03). Round-2 findings R-01..R-07: all fixed.

## Verified correct (independent round-3 confirmation)

- Research gate: default exit 0 with 69 claims; 43/43 census; match 7 exact / 41 closest / 4 already-native / 17 none; 20 intents; 6 flows; 84 anchors (82 unique); 20/20 absence; **103** DSH packages (84 client + **19** experimental incl. `client-ui-forge`), **1,854** exports re-derived from pin and matched; **35** cited slots in pinned 161 with attribution; ledger 0 records; owner store not read.
- `--completion`: exit 1 with **106** items (69 claims + 6 flows + 20 intents + 10 owner decisions + 1 plan slices).
- All round-1 regression cases re-tested and still rejected (anchors empty/moved/context, prose/summary tamper, `match:none` package, fork-only/unattributed slot, census new class, legacy `VERIFIED`, absence present/removed, unknown claim, builder fail-before-write, fake export, baseline tamper).
- R-01 owner-route binding: absent artifact, pending/declined, `decidedBy:"agent"`, choice/at mismatch, missing subject token, wrong-subject replay, `decisionRequested:false`, unreadable/invalid/wrong-shape store, bad arg all rejected; default with records fails closed on unreadable store; clean default does not read store; synthetic store accepted and never written.
- R-02: role-tagged before/after/region artifacts enforced for every `screenshot-diff` record (FLOW-05 and OC-01); `OWNER-FLOW-05` refs must match role artifacts by path + SHA-256; plain text without roles and bare owner record fail; P1 with roles passes. (Role tags are metadata; content type is not inspected.)
- R-03: staleness recomputed for every present record in default and completion: real repo HEAD, recomputed worktree fingerprint over client.js/index.js/inventory/4 data files/index, `subject_sha256`, `source_sha256` client.js+index.js; STALE-1, STALE-1b, STALE-2, fake revision/worktree/source/subject, moved HEAD, missing `.git` all rejected; `subject-inputs.mjs` matches records.
- R-04: 10 owner records required at completion (8 claims + INT-14 + FLOW-05); INT-14 missing fails completion; intent target gap not waivable.
- R-05: completion requires present, valid, complete `slices.json` mapping all 69 claims; draft partial accepted by `--slices`; invalid slices rejected; P1 passes only with valid complete slices.
- R-06: all 19 pinned experimental client packages indexed (independent pin scan set equality); any unlisted experimental client package fails both builder and verifier closed; index deterministic; WD-06 reclassified `closest` → `experimental/client-ui-forge` with `keep-aios-extension` and the note distinguishing code-host change review from the AIOS review-artifact/video ledger; OC-15 note explains the forge overlap.
- R-07: flow `target_status` gap/partial allowed structurally, completion requires store-bound `OWNER-<flow>` waiver; positive waiver passes with 11 owners; no waiver fails; intent non-waivable; waiver bound to wrong artifact fails.
- Determinism: both builders byte-identical across runs and to committed artifacts; rebuild preserves 69/6/20/10 and completion stays green. Selftest 107/107 in temp mirror. No pre-existing audit-folder file changed; only this return file and another reviewer's concurrent `reviews/flows-rereview-r2.md` were added.

## Slices deferral judgment

**Acceptable, and now correctly gated.** Deferring the authoring of `slices.json` to the plan stage is right for a research-stage artifact (no plan embedded; research output should not invent implementation slices). The mechanism is real and independently verified: `--completion` now **requires** a present, valid `aios.slice-plan/1` file mapping every claim (`plan slices missing` when absent; unmapped claims rejected; `--slices` still validates a draft/partial plan and accepts 3 slices / 63 claims). My only residual is cosmetic (R2-03 output line in default mode) — no gate hole remains for R-05.

## Limits

- Method / evidence-chain re-review with independent tamper tests on a **temp mirror**; no runtime mount, DOM probe, browser play, screenshot, technical spike or semantic re-judgment of all 69 claim prose statements / DSH behaviour. The synthetic ledger, artifacts, owner store and slices are mine and are **not evidence** that any acceptance check passed or any owner approved; P1 proves gate mechanics only.
- **Owner authority is a store binding, not human authentication** (stated in README.md:204 and verification/README.md:115-122). The verifier checks an accepted owner-route decision in the store it is pointed at; it cannot prove a human clicked the owner route, and it cannot prevent an agent from pointing `--owner-store`/env at a synthetic store (R2-02) or from editing an owner-writable store if it has filesystem access outside this workspace. The real default store is outside my write scope and was not read for content or written.
- **I0 role artifacts are tag-bound metadata**: a text file carrying `role:"before-screenshot"` / `"after-screenshot"` / `"region-diff"` with matching digests passes; the gate does not inspect image content or diff format. This matches the stated rule ("a plain-text artifact without these roles fails"); content authenticity remains a reviewer/owner judgment.
- **Real owner store drift:** the default store file changed concurrently during this review (hash `E59CF83D…` → `155A39B1…`, mtime 11:21:08Z → 11:50:48Z), almost certainly from concurrent owner-route/other-reviewer activity. I did not write it; my tests used `%TEMP%\rr3-t917\store\...`, the selftest used its own temp store via env, and the repo verifier only reads it. The store's contents were not inspected; the count of accepted owner artifacts in the real store is unknown to me (repo `--completion` still reports owner decisions missing 10 and 106 items).
- The temp mirror's `.git/HEAD` is a minimal file with the real commit `0325def342d472a7a8e54fa814d48a6bd566a13d`; I did not create commits or test with real git history/packfiles. The fact that `readGitHead` reads `.git` metadata directly (no `git` subprocess) was exercised.
- I did not test every possible malformed JSON/field combination; I tested the binding, staleness, I0, slice, target-waiver, index and research-gate failure classes listed above. `--owner-store` was tested with absolute temp paths and env override; relative-path resolution was not separately tested.
- `.flowgate/**`, budgets, board, plans, client/index, register and all review returns were read-only; no commits, no plan, no review-artifact writes. I did not verify the claims/flows reviewers' round-3 findings (their files appeared concurrently); my scope is the method, verifier, ledger, owner binding, staleness, I0 and slices.

## Ranked residual fixes (recommendations only; no plan written)

1. **P2 — Close the owner-artifact reuse edge (R2-01).** Require a dedicated subject match (e.g., store artifact `subject === subjectId`, or a strict `title` naming exactly that subject) and enforce a 1:1 mapping between store `artifact_id` and the OWNER subject (reject the same artifact id binding two subjects; report distinct bound artifacts). Acceptance: my replay probe (`ra-flow-05` with `Related: SH-09`, OWNER-SH-09 rebound) fails; P1 with distinct per-subject artifacts still passes.
2. **P2 — Make the store binding visible in the receipt (R2-02).** Print store source (`default` / `--owner-store` / env), path (or logical id), SHA-256 of the store document, revision and artifact count; mark override stores `SYNTHETIC/TEST — not owner-route authority`; for final acceptance either require the default store or require an explicit `--allow-test-store` flag. Acceptance: the completion log distinguishes the synthetic P1 store from the default owner store; `register.json`/summary or receipt carries the store identity/hash.
3. **P3 — Fix hardcoded default-mode status lines (R2-03).** Compute the flows target-status line from `flowsByTargetStatus` and replace the "research stage has no slices.json and no verification records" text with actual verified/slice counts. Acceptance: default output with 105 records/4 slices or a gap-waiver flow no longer contradicts state.

---

*Independent round-3 confirmation for T-917 / shared task `task-10`. Round-2 R-01..R-07: all fixed. Round-3 verdict: `pass` (0 blocker, 0 major, 2 minor residuals R2-01/R2-02, 1 nit R2-03). Repo write scope: this file only; tamper tests confined to `%TEMP%\rr3-t917`; no edits to subject files, v1/v2 reviews, scripts, client/index, register, board, `.flowgate/**`, budgets or other agents' files; no commits; no plan.*
