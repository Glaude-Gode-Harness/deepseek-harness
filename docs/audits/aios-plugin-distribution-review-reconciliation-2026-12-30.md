# AI OS plugin-distribution review reconciliation — 2026-12-30

**Scope:** AI OS plugin-distribution Phase 1 (T-837 / `GATE-AIOS-PLUGIN-PH1`), repository-relative workspace root at the frozen baseline `HEAD = 4658297`.

This record reconciles the review ledger with the delivered tree. It restores the deleted `fc945d2` completed-work record, records the fail → superseded-by-pass chain (`fc945d2` 13 blockers → `b107584` pass), proves the `b107584..4658297` diff is evidence-only, dispositions the 10 non-`fileStructure` files, and records the P-27-04 path-limited reset history and the four new controls.

**Freeze baseline.** At the start of this reconciliation the repository was clean at `HEAD 4658297` (`docs: add P-22 owner decision artifact for plugin-distribution policy and Phase 2 questions`). No commit was made on top of `4658297` until the record recovery, supersession, diff reconciliation and dispositions in this document were in place. The forward reconciliation commit is the first commit after `4658297`.

## 1. Recovered deleted completed-work record

The completed-work review of `fc945d2` was written by the audit session at `2026-12-30T08:06:27Z` as `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` (65,976 bytes). It was untracked and never committed. The previous agent treated it as a stale old-review file and deleted it at `2026-12-30T08:09:01Z` (tool call seq 3207); it also restored `.review/gate-result.json` to the committed r5 plan result.

The record has now been recovered from the audit session's review-merge evidence (`e6fc92d13e9f-review_team_merge.txt`, preserved in the session temp area) by removing the dispatch-only `target.evidence` field and serialising the merged result exactly as `review_gate_record` did. The recovered file is **65,976 bytes**, matching the original pre-deletion size, and its sha256 is recorded below.

| Field | Recovered value |
|---|---|
| Path | `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` |
| Target | `revision: fc945d2`, `base: 4944dbf`, plan `plans/aios-plugin-distribution.plan.md` |
| Review type / decision | `completed_work` / **fail** |
| Checks | 45 total: 28 pass, **13 fail**, 4 `needs_policy_legal_verification` |
| Blocking ids (13) | PLG-003, PLG-005, REP-001, REP-004, REP-007, REP-021, REP-022, REP-023, REP-025, REP-026, REP-028, SEC-003, SEC-005 |
| Recovery sha256 | `15b8331d2810ace6e441d1bf95f507c9833836fd7909fcc5862dac5d30574eed` |
| Original written / deleted | `2026-12-30T08:06:27Z` / `2026-12-30T08:09:01Z` |
| Ledger entry | `.review/review-ledger.jsonl` seq 1 (`record`) |

The recovered record is preserved in the ledger and is not rewritten. Recovery commit `ed4579b` is a **byte-exact recovery of the deleted failed review record**; no redaction, normalization or sanitized replacement was applied. A reviewer cannot overwrite or delete it without failing the append-only and evidence-immutability controls in §5.

### 1.1 Recovered-evidence host-path disclosure and consistency check

- **What the recovered record contains:** seven evidence lines in `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` contain host-path literals that were authored by the original reviewers: lines **24** (DSH review-gate plugin install path), **237**, **241**, **279** and **336** (reference-cache root path in command evidence/fix text), and **641** and **673** (reference-cache environment value in command evidence). The literals themselves are not reproduced here so this audit stays repository-relative; they are preserved unchanged in the recovered record. Line 637 is a grep description naming drive-letter, home-directory and UNC path categories with no host-path literal; it is not counted. They are original reviewer evidence, not text written by this reconciliation.
- **Policy:** REP-016's no-absolute-host-path rule applies to newly written evidence. A recovered existing review record is preserved verbatim; rewriting it to remove host paths would be the same class of action as deleting the failed review. No sanitized copy or replacement was created.
- **Scanner exclusion:** `scripts/security-structure-check.mjs` excludes `.review` (line 89) and `docs/audits` (line 92) from the workspace scan because review/audit evidence may cite absolute paths and secret-file names. The security gate run at `ed4579b` and `8e6aecc` reports `workspace-blocking: 0` (15 owner/host OUT-OF-TREE-LINK findings only), confirming the recovered record does not create a workspace-blocking finding.
- **Consistency check (committed `.review/**/*.json` at the reconciliation baseline `8e6aecc`, counting drive-letter/UNC patterns):** **23** committed review JSON files contain host-path literals, **102** matching lines in total. Excluding the recovered record, **22** already-committed review files contain host paths (95 lines), including earlier aios records (`.review/gate-result-aios-plugin-distribution.json` 6, `-r4.json` 4), agency-foundation records, merged results and reviewer returns. The recovered record's 7 lines are therefore consistent with existing committed review evidence, not the first occurrence.
- **Current writing rule:** new evidence written by this reconciliation (ledger, acknowledgement register, history register, this audit, controls and tests) uses repository-relative paths only. One host absolute workspace path briefly appeared in the Scope line of this audit at `ed4579b`; it was corrected in the evidence-only follow-up commit `8e6aecc` (that one line only), and `git diff ed4579b..8e6aecc` is evidence-only.

## 2. Append-only supersession chain

`.review/review-ledger.jsonl` is the append-only review ledger. Its first two entries are the historical chain that had been missing from the record:

| Seq | Event | Target | Decision | Counts | Record |
|---|---|---|---|---|---|
| 1 | `record` | `fc945d2` | **fail** | 45 checks · 28 pass · 13 fail · 4 policy · 13 blocking | `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` |
| 2 | `supersede` seq 1 | `b107584` | **pass** | 45 checks · 41 pass · 0 fail · 4 policy · 0 blocking | `.review/gate-result-aios-plugin-distribution-completed.json` |

**Ledger state:** `fail(fc945d2, 13 blockers) → superseded-by(pass@b107584)`. Entry 2 explicitly records `supersedesSeq: 1`, `supersedesRevision: fc945d2`, `resolvedBlocking: 13`, and `evidenceOnlyThrough: { revision: 4658297, files: [the 10 paths in §3] }`.

The 13 blockers were repaired in `b884df9` (first completed-work repair set), `0fb0c3a` (git-helper containment and plan evidence declarations) and `b107584` (refreshed independent sub-gate evidence). The independent completed-work review of `b107584` passed: `review_gate_check` returns `pass` exit 0, 45 checks = 41 pass + 4 advisory policy items, 0 fail, 0 blocking, 0 gate errors; `review_gate_decision` returns `allow: true`. The four policy items (POL-001, POL-002, POL-006, POL-007) remain advisory owner signoffs and are not resolved by this record.

## 3. Reviewed revision vs HEAD — evidence-only reconciliation

Reviewed implementation candidate: **`b107584`**. HEAD at reconciliation: **`4658297`**. Exact `git diff --name-status b107584..4658297` (10 files, all evidence):

| # | Status | Path | Evidence class |
|---|---|---|---|
| 1 | A | `.review/gate-result-aios-plugin-distribution-completed.json` | completed-work pass record for `b107584` |
| 2 | M | `.review/gate-result.json` | hook-path byte mirror of that pass record |
| 3 | A | `.review/returns-completed-aios/mechanics-reviewer.json` | independent reviewer return |
| 4 | A | `.review/returns-completed-aios/policy-router.json` | independent reviewer return (policy advisories) |
| 5 | A | `.review/returns-completed-aios/repository-reviewer.json` | independent reviewer return |
| 6 | A | `.review/returns-completed-aios/security-reviewer.json` | independent reviewer return |
| 7 | A | `docs/updates/2026-12-30-P-22-01.json` | owner decision artifact (12 open decisions) |
| 8 | A | `docs/updates/2026-12-30-P-22-01.md` | rendered owner decision artifact |
| 9 | M | `docs/updates/2026-12-30-P-27-04.json` | recorded owner decision `D-SEC008=A` |
| 10 | A | `docs/updates/2026-12-30-P-27-04.md` | rendered owner decision record |

**No code, test, plan, manifest, schema, script or package file changed between `b107584` and `4658297`.** The completed-work pass at `b107584` therefore applies to `4658297` as an evidence-only extension. This is machine-checked: ledger seq 2's `evidenceOnlyThrough.files` must equal the actual `git diff --name-only b107584..4658297` and every listed path must be under an evidence-only root.

**This reconciliation commit is different.** It adds `scripts/review-ledger.mjs`, `test/review-ledger.test.mjs`, plan/manifest/package edits and this audit, so its diff from `b107584` is **not** evidence-only. The `b107584` pass is not claimed to cover the reconciliation commit. Under the new staleness rule (§5) the reconciliation commit must receive a fresh completed-work review before the gate can pass at that HEAD; the result is appended to `.review/review-ledger.jsonl` (seq 3) when the review is recorded. Any later commit must either equal that reviewed commit or differ from it only by evidence-only files.

**Recorded outcome:** the fresh completed-work review of `ed4579b` passed: 45 checks = 41 pass + 4 advisory policy/legal items, 0 fail, 0 blocking, 0 gate errors. It is recorded at `.review/gate-result-aios-plugin-distribution-completed-reconciliation.json` (mirrored to `.review/gate-result.json`) and appended as `.review/review-ledger.jsonl` seq 3 (`supersede` of seq 2, target `ed4579b`). Evidence-only follow-ups are `8e6aecc` (host-path line correction), `bd07330` (host-path disclosure and consistency check) and the evidence commit recording the review and ledger entry; `git diff ed4579b..HEAD` is evidence-only, so the pass at `ed4579b` covers the final HEAD.

## 4. Disposition of the 10 non-`fileStructure` files

`design.fileStructure` describes implementation/control targets relative to `design.baseCommit = 4944dbf`. Review results, reviewer returns, the hook mirror and owner-decision artifacts added after `b107584` are **evidence**, not implementation targets. They are acknowledged machine-readably in `.review/evidence-acknowledgements.json` and in plan §9 and §17; none is an unowned changed file.

| Path | Disposition | Reason |
|---|---|---|
| `.review/gate-result-aios-plugin-distribution-completed.json` | `review-record` | Immutable completed-work pass record for `b107584` |
| `.review/gate-result.json` | `review-hook-mirror` | Hook-path copy of the pass record; never the evidence of record |
| `.review/returns-completed-aios/*.json` (4 files) | `review-return` | Independent bucket returns merged into the pass record |
| `docs/updates/2026-12-30-P-22-01.json` / `.md` | `owner-decision-evidence` | Owner decision artifact with 12 open decisions (4 policy, `D-ACCEPT`, 7 Phase 2 OQs) |
| `docs/updates/2026-12-30-P-27-04.json` / `.md` | `owner-decision-evidence` | Recorded owner decision `D-SEC008=A`, validated and rendered; committed forward in `6ee91d0` |

`scripts/review-ledger.mjs` and `test/review-ledger.test.mjs` are implementation/control targets, not evidence, and are declared in `design.fileStructure` (create) and plan §9. The four new records `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json`, `.review/review-ledger.jsonl`, `.review/evidence-acknowledgements.json`, `.review/history-operations.jsonl` and this audit are acknowledged as evidence in the same register.

## 5. P-27-04 reset history verification

The previous agent repeatedly ran `git add -A; git reset -- docs/updates/2026-12-30-P-27-04.json docs/updates/2026-12-30-P-27-04.md` before committing `b884df9` (`2026-12-30T08:22:28Z`), `0fb0c3a` (`08:40:00Z`) and `27d4e87` (`08:52:53Z`). This was a **path-limited index reset**, not a history rewrite: `HEAD` never moved and no file content was changed or deleted. The reason recorded by the agent was that it believed the files were another session's in-flight edits and wanted to keep them out of the implementation/review candidate commits.

Verification performed for this record:

| Check | Result |
|---|---|
| Did the reset move HEAD? | No. HEAD reflog contains `commit:` entries only; no `reset:` entry exists. |
| Did the excluded files survive? | Yes. Both existed in the working tree throughout, were inspected after the owner challenged the exclusion, and were committed forward in `6ee91d0` (`2026-12-30T09:07:58Z` UTC; `01:07:58-08:00`). |
| Exact commits touching the files | `4944dbf` (baseline, open artifact) → `6ee91d0` (recorded decision) and no later change. |
| Content at HEAD | `docs/updates/2026-12-30-P-27-04.json` (7,537 bytes, sha256 `14da15150ad6d60af7ead52f3f4201a39db0207f092212b267d2860575e77c7f`) records `D-SEC008` status `decided`, decision `A`, `decidedBy: owner`, `decidedAt: 2026-12-30T08:08:48.837Z`. `docs/updates/2026-12-30-P-27-04.md` (6,553 bytes, sha256 `616be72dc86e7b101aeece9c63bc58bc54ecf9c96b343bb4c5b2126cd566e237`) is the matching render. `npm run update:check` PASSes for both. |
| Content dropped by reset? | None. The agent never edited either file; the JSON update came from the recorded chat decision. The later deletion of the unrelated `fc945d2` review record is treated separately and recovered in §1. |

The reset reason and content check are recorded in `.review/history-operations.jsonl` seq 1 (`kind: path-limited-index-reset`, `headChanged: false`, `affectedCommits: [b884df9, 0fb0c3a, 27d4e87]`, `contentCheck.finalCommit: 6ee91d0`). Under the new control, path-limited resets must be recorded with a reason and a content check; a reset that drops content fails. **Forward commits are preferred over `git reset`.**

## 6. Controls added

`scripts/review-ledger.mjs` (Node builtins only, read-only) is wired into `npm run check` as `node scripts/review-ledger.mjs check` and covered by `test/review-ledger.test.mjs` (9 tests; positive, negative and boundary).

1. **Append-only review ledger; supersede, never erase.**
   - `.review/review-ledger.jsonl` is a single append-only chain: seq 1 is `record`, every later entry is `supersede` of the previous entry; `supersedesSeq`/`supersedesRevision` must match the previous entry, and a fail→pass supersession must record `resolvedBlocking` equal to the failed record's blocking count.
   - Every entry's `recordPath` must exist, byte-match `recordSha256`, and its record content (target, decision, counts, blocking ids) must match the ledger metadata. Once a ledger entry is committed, its record must also be committed at HEAD with the same sha256.
   - The working ledger must preserve the committed HEAD prefix; every committed version must extend its parent's version. Deleting or editing an earlier entry fails (`append-only`).
   - After the ledger exists, tracked review evidence under `.review/` is immutable: any commit or working-tree delete/modify/rename of a per-target gate-result, reviewer return or other review evidence fails (`review evidence deleted ...`, `review evidence rewritten ...`). Only the hook mirror, the ledger, the acknowledgement register and the history register are mutable evidence infrastructure. New evidence is added and superseded by appending, never by replacing.
2. **Completed-work target revision staleness rule.**
   - The latest `completed_work` entry for the plan must be a `pass`; a later fail fails the gate.
   - Its `targetRevision` must resolve to a commit that is `HEAD` or an ancestor of `HEAD`. A target that is not an ancestor fails `STALE`.
   - The candidate tree is HEAD plus uncommitted changes. Every changed path between the target and the candidate must be evidence-only: under `.review/`, `docs/updates/`, `docs/audits/` or `docs/decisions/`. Any code/test/script/plan/manifest/schema/package/docs change fails `STALE: completed_work pass at <target> does not cover candidate HEAD ...; non-evidence change(s): ...`.
   - `evidenceOnlyThrough` on a ledger entry is checked against the actual `git diff --name-only target..through` and must be evidence-only.
3. **File-change audit.**
   - Every file changed between `design.baseCommit` and the candidate tree (HEAD plus working-tree changes, including untracked files) must either be declared in `design.fileStructure` or acknowledged in `.review/evidence-acknowledgements.json`.
   - An acknowledgement must name a path under an evidence root, an existing file, a kind, a reason and where it is acknowledged. A code/test/plan/script file cannot be acknowledged as evidence; it must be added to `fileStructure`. Any other changed file fails `ORPHAN`.
   - `.review/evidence-acknowledgements.json` is validated against the manifest `planId`; duplicate or missing acknowledgements fail.
4. **History rewrite control.**
   - `.review/history-operations.jsonl` records operations with `reason` (≥ 20 chars), `paths`, `headChanged`, and a `contentCheck` (`paths` + `result`, optional `finalCommit`).
   - Every `reset:` (HEAD-moving), `commit (amend)`, `rebase` or `filter-branch` entry in the HEAD reflog requires a matching recorded operation with `headChanged: true`, the matching kind and `afterHead` equal to the reflog entry hash, plus a passing content check.
   - A recorded `contentCheck` fails if any listed path is missing from the tree or differs from its recorded `finalCommit`. The P-27-04 path-limited reset and the `fc945d2` record deletion/recovery are recorded with reasons and content checks; no head-moving rewrite exists in the current reflog.

## 7. Reconciliation commit contents and verification

The forward reconciliation commit adds the recovered record, ledger, acknowledgement register, history register, this audit, `scripts/review-ledger.mjs` and `test/review-ledger.test.mjs`, and updates `package.json`, `plans/aios-plugin-distribution.plan.md`, `plans/aios-plugin-distribution.manifest.json` and `docs/APPLICATION_STRUCTURE.md`. No owner-decision document, prior review record or other evidence file is deleted or rewritten.

Verification at reconciliation time:

- `node --test --test-isolation=none test/review-ledger.test.mjs` → 9/9 pass.
- `node scripts/review-ledger.mjs check` before the reconciliation commit returns the expected `STALE` result because the new controls are non-evidence changes outside the `b107584` pass; after the fresh completed-work review at the reconciliation HEAD and the evidence-only recording commit, the same check passes (ledger seq 3).
- `node scripts/plan-gate.mjs` → PASS; `npm run update:check` → PASS (all 5 artifacts); `npm run check` at `8ba5105` (the seq 3 evidence commit) → exit 0 (70/70 core tests including the 9 new review-ledger tests, 50/50 game tests, review-ledger PASS with 3 ledger entries, file-change audit 52 declared + 20 acknowledged + 0 orphan, history operations 2 recorded / 0 unrecorded rewrites, security gate workspace-blocking 0), and the tracked evidence stayed unchanged.
- Addendum verification at HEAD `2dd4714`: `npm run check` → exit 0 (70/70 core tests and 50/50 game tests; review-ledger PASS with 4 ledger entries; file-change audit 52 declared + 21 acknowledged evidence + 0 orphan; history operations 2 recorded / 0 unrecorded rewrites; security gate workspace-blocking 0), and the tracked evidence stayed unchanged.

Owner action remaining: `D-POL-001`, `D-POL-002`, `D-POL-006`, `D-POL-007`, `D-ACCEPT` and `D-OQ-01/02/03/06/07/08/09` are open in `docs/updates/2026-12-30-P-22-01.json`; `T-837` remains in `review` and only the owner can accept it. Phase 2 remains out of scope.

## 8. Review-window integrity finding — review freeze (F-REVIEW-FREEZE-001)

**Finding (systemic process finding; not a blocker for target `ed4579b`).** The working tree moved while a formal review was open again. During the completed-work review of `ed4579b`, the reviewer observed uncommitted `M` edits to this audit (the section 1.1 disclosure) and `.review/evidence-acknowledgements.json` (the ack register). Read-only `git log` / `git diff` showed these were the lead's evidence edits, not the reviewer's writes. The lead committed them in `bd07330`; the review record and ledger seq 3 were committed in `8ba5105`; two further evidence-only audit wording commits, `759880e` and `b84e8b5`, landed while the review addendum was being prepared. The target remains `ed4579b`; every path in `git diff --name-status ed4579b..2dd4714` is under `.review/` or `docs/audits/`, so the diff is evidence-only. The addendum record is `.review/gate-result-aios-plugin-distribution-completed-reconciliation-addendum.json` and ledger seq 4, committed in `2dd4714`.

**Reported pattern (thread history; not re-investigated in this addendum).** Groups status note vs decision record; Container "pinned" = empty pin store; baseline manifest 424 hashes never compared; reference pins "VERIFIED" not computed; failed review record deleted as "stray old-review files"; lead editing evidence while the reviewer was reviewing.

**Common cause.** There is no review freeze: no rule says the working tree is immutable while a formal review is open except for the reviewer's own return file. Every review therefore has to reconstruct what changed underneath it. The gate exists; the discipline does not.

**Review-freeze rule.**

1. During an open review, the tree is frozen. Evidence-only fixes land as a new commit, and the reviewer's target is the commit, not the working tree.
2. The reviewer's return is the only allowed write during the review window.
3. If the tree moves mid-review, the reviewer reports the target and the delta; the review either extends to the delta or is re-run.

**Disposition record.** The review addendum (ledger seq 4) records the review-time working-tree disclosure for the lead and the corrected dispositions: REP-016 pass with disclosure; REP-008 pass for target `ed4579b` with the follow-up disclosure error noted and corrected in `bd07330`; REP-025 pass with the section 13 documentation note; REP-021/REP-022 pass; REP-001/REP-028 pass with the STALE-to-PASS simulation at target `ed4579b`. `bd07330` corrected section 1.1 to the seven lines actually found by the scan (24, 237, 241, 279, 336, 641, 673) and states that line 637 is prose; the target `ed4579b` did not contain section 1.1. The section 13 documentation gap ("the five test files" and no B-spec row for the review-ledger) is a follow-up, not a blocker: `test/review-ledger.test.mjs` and its command are named and pass 9/9.

**Enforcement status.** This is a recorded finding and rule only. Encoding a freeze check in `scripts/review-ledger.mjs` or the plan would be a non-evidence change and requires a fresh completed-work review; it is not claimed here.
