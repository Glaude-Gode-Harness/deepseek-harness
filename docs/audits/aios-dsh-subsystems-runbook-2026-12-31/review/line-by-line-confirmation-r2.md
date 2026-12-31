# Round-2 targeted confirmation — DeepSeek Harness Core Systems + subsystem catalog (T-919)

- **Reviewer identity:** `dsh-catalog-reviewer` — the same independent reviewer subagent as round 1 (not the author); delegated by agent `lead` (root). No product code, catalog file, README, evidence file, owner-runbook file, or board record was written by the reviewer.
- **Task:** **T-919** (P-22 / G-214), owner demand 2026-12-31.
- **UTC date:** 2026-12-31. Round-2 validation window 12:24–12:29Z; fresh pinned re-fetch at **2026-12-31T12:27:40.728Z**; determinism re-run at 12:28:44Z.
- **Pin:** `deepseek-ai/deepseek-harness` commit **`c66d0951286d8351e85186dc50d660ae2703ba4c`** — unchanged. Every re-fetch used this commit; no fetch used `master`/`main`.
- **Validated state (this exact tree):**

| Artifact | SHA-256 | Bytes | mtime (UTC) |
|---|---|---:|---|
| `README.md` | `d154db1d0b702c7432d8de32e0b9426cc9417187d4b0d5220ffcdd60e8d346b6` | 17242 | 2026-12-31T12:20:16.871Z |
| `subsystems.json` | `44c2810c873b1d9489b45002775f52d548bca06bc1a0aa3bf99aa8d68907934d` | 63180 | 2026-12-31T12:19:58.264Z |
| `subsystems.md` | `dc6d1644e8f9756f2cdbd4620f966c8e24a001a7a2455d5fefd118757ebcd12b` | 22536 | 2026-12-31T12:19:58.264Z |
| `core-systems.json` | `3c90a77afda303dfc0d7685fb1b2d54521078446ec04b45c4e4009ab89eab882` | 10751 | 2026-12-31T12:19:58.265Z |
| `core-systems.md` | `b4a49a4a075bdfc8267397f304615385082a5c30d5da9c8c7cbe296c45b5195f` | 5687 | 2026-12-31T12:19:58.265Z |
| `runbook-requirements.json` | `26ee5fbcce734d07bfcae7068f729527c7b2d73699d5620ab4a923a0dc8457a9` | 105446 | 2026-12-31T12:19:58.267Z |
| `source/manifest.json` | `a3f04d87f4f981e27e038d4bc7bb7ef586abd875fbdb8f50dbb21d0a9973e255` | 4068 | 2026-12-31T12:19:53.999Z |
| `tools/build-catalog.mjs` | `01352aea566e77a20bc4acc4d3064b63c01516b5176577443e637efd16f18dbb` | 18533 | 2026-12-31T12:19:51.108Z |
| `owner-provided-flowgate-setup-runbook.md` | `c57afb2a4156b77c290af56084786d3954918ccfe8a46ecd2e2cb5c449b65173` | 9907 | 2026-12-31T12:19:48.478Z |
| `evidence/directory-listing-crosscheck.json` | `f4d76bfc5c5b4bfec00455649cf498d91efb8246d040fab305e4a3d09fc72035` | 978 | 2026-12-31T12:12:56.871Z |
| `review/line-by-line-validation.md` (round 1, untouched) | `48e8263a44ef7dec242ff3610e8ae35db319eeda5aad5787db0c0db32c77e363` | 56081 | 2026-12-31T12:17:35.998Z |

**Session-start acknowledgment.** **FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budget surfaces without an owner-approved proof-backed record. (Round-1 reads of `docs/FLOWGATE_AGENT_ACK.md` and the `flowgate-session` skill remain in force; this daily desktop session still exposes no `flow_*` tools — none were called or faked, and no FlowGate/board/budget surface was touched.)

## 1. Verdict

**Verdict: `changes`** — limited to the owner-runbook preservation claim and one stale JSON note; **no catalog data, count, line number, hash, or requirement problem**.

- **Catalog/data: PASS.** Fresh independent re-fetch at 12:27:40Z: 73 rows, 73/73 pages HTTP 200 (zero retries), all 8 pinned source hashes identical to round 1; **73/73** subsystem rows, **14/14** rules, **78/78** runbook requirements match the fresh fetch; all **9/9** README §8 hashes match current files; the updated builder deterministically reproduces the current outputs (modulo `generatedAt`); round-1 data is unchanged (byte-identical Markdown; JSON equal after removing `generatedAt`); round-1 review file untouched.
- **Round-1 findings:** F-01, F-03, F-04 (accepted as prospective per the lead; `review-check.md` pending after confirmation and **not** treated as a finding), F-05, F-06 **resolved**; F-02 **resolved in substance** (owner text is now stored in a dedicated file, JSON records `sourceFile`/`sourceSha256`/`referencePins`/`noteOnVerbatim`, and RB-0 is aligned across README and JSON) **but two residuals remain**:
  - **F-R2-01 (minor):** the owner-runbook file is declared "(verbatim)" and its header says "Markdown code fences in the original are preserved", yet the file contains **zero** code-fence markers (0 backticks, 0 tildes, no `<pre>`/`<code>`); 11 bare language labels (`text`/`bash`) sit where fences would be. Either the original fences were stripped (so it is not verbatim) or the note is false. README §5 "preserved **verbatim**", §9 F-02 "Full owner text stored verbatim", and JSON `noteOnVerbatim` inherit this claim.
  - **F-R2-02 (nit):** `runbook-requirements.json` top-level `note` still says "RB-0..RB-8 below is the owner-authored reference runbook …", but the runbook text now lives in `owner-provided-flowgate-setup-runbook.md`; "below" no longer describes the file.
- **Not independently verifiable by this reviewer:** line-for-line identity of the owner-runbook file to the owner's original message. That message is not in my delegated context and was not found in the workspace files, local board state, or workspace session logs I searched (read-only); see §6 and §8. The lead/author must perform that diff against the owner's message. The fence contradiction is provable from the delivered file alone and is the basis for F-R2-01.

## 2. What was independently repeated (and what was not)

| Activity | Round-2 performance |
|---|---|
| Fresh fetch of 8 pinned source files + all 73 linked subsystem pages at `c66d095…` (`raw.githubusercontent.com`, attempt-1 200 each) | **Re-run** at 12:27:40Z; 73/73 HTTP 200, 0 retries, 0 failures; all hashes/bytes/lines/titles identical to the round-1 fetch. |
| Independent parse of the subsystems README table, page hashing/H1 titles, core-guideline rule enumeration, 78 requirement checks | **Re-run** against the fresh fetch (reviewer scripts in `%TEMP%\dsh-Y3aGNy\t919-review`; 64/64 scripted checks passed). |
| Diff of round-1 state → current state | **Re-run** using the reviewer's preserved round-1 copy (`%T%\det`, taken from the round-1 tree at 12:13:33Z) as the baseline. |
| Updated-builder determinism | **Re-run** from a temp copy `%T%\det2` (repo untouched): 73 pages verified, 0 failed, 73 subsystems, 5 sections, 14 rules, 78 requirements; 0.7 s; `subsystems.md`/`core-systems.md` byte-identical; all four JSON outputs equal to the repo after removing `generatedAt`. |
| Directory-listing cross-check (`evidence/directory-listing-crosscheck.json`) | Not re-queried in round 2; file unchanged (`f4d76bfc…`, mtime 12:12:56Z) and its round-1 independent verification stands. |
| GitHub commit/master/package metadata | Not re-queried in round 2; pin unchanged and round-1 verification stands; no round-2 claim depends on new upstream metadata. |
| Full 73-row line-by-line table | Not reprinted; data is proven unchanged from round 1 (see §4) and re-validated cell-by-cell against the fresh fetch. Round-1 table remains the per-row record. |
| Owner-runbook original-message diff | **Not possible for this reviewer**: original owner message not available in delegated context or accessible workspace/board/session stores searched. |
| `review/review-check.md` | Absent at validation time; per the lead's instruction and §7/§9 wording it is produced after confirmation and is **not** treated as a finding. |

## 3. Round-1 findings — resolution status

| ID | R1 severity | Verified round-2 state | Status |
|---|---|---|---|
| F-01 | minor | README §1 lines 33–35 now quote the full pinned first sentence verbatim, including `**Cordis API**` and "carrying its service and event reference."; normalized README quote equals pinned `docs/subsystems/README.md` line 5 first sentence exactly. | **Resolved** |
| F-02 | minor | Owner runbook text now in `owner-provided-flowgate-setup-runbook.md` (9,907 B, SHA-256 `c57afb2a…65173`); `runbook-requirements.json.flowgateReferenceRunbook` has `sourceFile`, `sourceSha256` (= file hash), `noteOnVerbatim`, `referencePins` (9 files), `steps`, author-derived `mappedToPinnedSources`; RB-0 maps to `docs/core-guidelines/README.md` + `docs/core-guidelines/general.md G.1` + `docs/subsystems/README.md` in both JSON and README; README §8 lists the file hash. **Residual:** fence/verbatim contradiction (F-R2-01) and stale top-level `note` (F-R2-02). | **Resolved in substance; residual F-R2-01 (minor) + F-R2-02 (nit)** |
| F-03 | nit | Orientation grouping paragraph removed; README §4 states "The 73-row table is the list; no thematic grouping is authoritative. `subsystems.md` prints all 73 rows with their verbatim "Owns" text, README line and page SHA-256." No duplicate `read-aloud` remains. | **Resolved** |
| F-04 | nit | README §7 records round-1 status and that targeted confirmation is requested; says "This README does not assert a final pass before confirmation"; §9 F-04 row records review-check follows confirmation. `review-check.md` still pending — accepted as prospective per lead; not a finding. | **Resolved/accepted** |
| F-05 | nit | README §10 now: "Only the pinned README, core-guideline and architecture snapshots (`source/`) are stored; subsystem page bodies are verified by HTTP 200 + SHA-256 + H1 title, not embedded." Matches §2/manifest. | **Resolved** |
| F-06 | nit | README §3 line 79 now: "Reading order: G.1–G.9 as authored (`general.md` order); every rule ID is unique within the pinned commit." `not numeric-sorted` no longer appears in §3 (it remains only inside §9's F-06 finding description, which is expected). | **Resolved** |

## 4. Data and hash verification (no-regression confirmation)

### 4.1 Fresh-fetch data match

- **Sources:** all 8 pinned source snapshots in `source/` equal the freshly fetched LF-normalized text; SHA-256/bytes/lines identical to round 1 and to `manifest`/README §2.
- **Subsystems:** 73/73 rows match the fresh `docs/subsystems/README.md` and fresh page fetches: ordinal, page, link, `owns` character-for-character, `sourceLine` (actual line = rebuilt `| [page](link) | owns |`), pinned URLs, HTTP 200, `pageSha256`, `pageBytes`, `pageLines`, `pageTitle` (first H1), `error: null`; `pagesFailed: []`; `rowCount/pagesVerified: 73`. `subsystems.md` still has 73 data rows.
- **Core Systems:** 5 sections with README lines 11/21/24/27/28; 14 rules with exact IDs/titles/lines (G.1@8 … G.9@449, F.1@8, F.2@67, B.1@8, B.2@86, P.1@8; D none); `core-systems.json` matches the fresh parse; `core-systems.md` still has the 5 section headers, 5 SHA lines and 14 exact rule rows.
- **Requirements:** 78 = 5 core + 73 subsystem; 78 unique IDs; all `required-not-yet-authored`; `authoredAtThisSlice: 0`; every `pinnedSource`/`pinnedUrl`/`sourceSha256` matches the fresh catalog; core `requiredRuleIds` cover all 14 rules (9/2/2/0/1); every subsystem requires `[G.1,G.3]`; names/owns match; 78 requirements identical to round 1.

### 4.2 Round-1 → current diff (proves no catalog data changed)

| Item | Result |
|---|---|
| `subsystems.json` | Equal to round-1 state after removing `generatedAt` (only `generatedAt` changed: round-1 12:09:46.618Z→round-2 12:19:53.996Z in repo; baseline copy used 12:13:33.066Z). Rebuilt hash `44c2810c…` matches lead claim/§8. |
| `core-systems.json` | Equal after removing `generatedAt`. Rebuilt hash `3c90a77a…` matches lead claim/§8. |
| `source/manifest.json` | Equal after removing `generatedAt`; 8 entries unchanged; hash `a3f04d87…` matches lead claim/§8. |
| `subsystems.md` | **Byte-identical** to round 1; hash `dc6d1644…` unchanged. |
| `core-systems.md` | **Byte-identical** to round 1; hash `b4a49a4a…` unchanged. |
| `runbook-requirements.json` | `requirements` array identical to round 1; top level unchanged except `generatedAt` and `flowgateReferenceRunbook`; that object kept its round-1 `title`, `ownerProvided`, `steps`, `mappedToPinnedSources` (RB-1..RB-8 identical; RB-0 gained `docs/core-guidelines/README.md`) and `note`, and gained `sourceFile`, `sourceSha256`, `noteOnVerbatim`, `referencePins`. Hash `26ee5fbc…` matches lead claim/§8. |
| `tools/build-catalog.mjs` | Diff vs round-1 copy is confined to the `flowgateReferenceRunbook` literal: added `sourceFile`, `sourceSha256` (computed by reading the owner file), `noteOnVerbatim`, `referencePins` (9), and the RB-0 source addition. No row/rule/requirement extraction logic changed. Hash `01352aea…` matches §8. |
| `evidence/directory-listing-crosscheck.json` | Unchanged (`f4d76bfc…`, 12:12:56Z). |
| `README.md` | Changed as described: §1 quote (F-01), §3 wording (F-06), §4 grouping replaced (F-03), §5 owner-runbook block + RB-0 row (F-02), §7 round-1 status, §8 hashes (new JSON/builder/owner hashes), §9 resolution table, §10 snapshots wording (F-05). No other sections changed. |

### 4.3 README §8 artifact hashes (9/9 match)

| Artifact | §8 SHA-256 | Actual current file | Match |
|---|---|---|---|
| `subsystems.json` | `44c2810c873b1d9489b45002775f52d548bca06bc1a0aa3bf99aa8d68907934d` | same | yes |
| `subsystems.md` | `dc6d1644e8f9756f2cdbd4620f966c8e24a001a7a2455d5fefd118757ebcd12b` | same | yes |
| `core-systems.json` | `3c90a77afda303dfc0d7685fb1b2d54521078446ec04b45c4e4009ab89eab882` | same | yes |
| `core-systems.md` | `b4a49a4a075bdfc8267397f304615385082a5c30d5da9c8c7cbe296c45b5195f` | same | yes |
| `runbook-requirements.json` | `26ee5fbcce734d07bfcae7068f729527c7b2d73699d5620ab4a923a0dc8457a9` | same | yes |
| `source/manifest.json` | `a3f04d87f4f981e27e038d4bc7bb7ef586abd875fbdb8f50dbb21d0a9973e255` | same | yes |
| `tools/build-catalog.mjs` | `01352aea566e77a20bc4acc4d3064b63c01516b5176577443e637efd16f18dbb` | same | yes |
| `owner-provided-flowgate-setup-runbook.md` | `c57afb2a4156b77c290af56084786d3954918ccfe8a46ecd2e2cb5c449b65173` | same | yes |
| `evidence/directory-listing-crosscheck.json` | `f4d76bfc5c5b4bfec00455649cf498d91efb8246d040fab305e4a3d09fc72035` | same | yes |

### 4.4 Determinism re-run with the updated builder

- Temp copy `%T%\det2\docs\audits\aios-dsh-subsystems-runbook-2026-12-31` (copied from the current tree; repo not written). `node …\tools\build-catalog.mjs`: 73 subsystems, 73 pages verified, `failedPages: []`, 5 core systems, 14 rules (G 9, F 2, B 2, D 0, P 1), 78 runbooks; 0.7 s; `generatedAt` 2026-12-31T12:28:44.435Z.
- `subsystems.md` and `core-systems.md`: byte-identical to repo (`dc6d1644…`, `b4a49a4a…`).
- `subsystems.json`, `core-systems.json`, `runbook-requirements.json`, `source/manifest.json`: recursively equal to the repo files after removing `generatedAt`; rebuilt hashes differ only via `generatedAt` (`subsystems.json` rebuilt `3c2a08c1…` vs repo `44c2810c…`; `core-systems.json` `8189ac1e…` vs `3c90a77a…`; `runbook-requirements.json` `3d686cdb…` vs `26ee5fbc…`; manifest `e9867620…` vs `a3f04d87…`). The builder reads the owner-runbook file to compute `sourceSha256`; it does not modify it.

## 5. Owner-provided runbook — what was verified

Deliverable: `owner-provided-flowgate-setup-runbook.md` — 9,907 B, 158 text lines (159 split-lines), SHA-256 `c57afb2a4156b77c290af56084786d3954918ccfe8a46ecd2e2cb5c449b65173`; matches README §8, `flowgateReferenceRunbook.sourceSha256`, and the lead's stated hash.

**Verified structurally and by cross-reference (all passed):**

- Header/title: author-added framing lines 1–4; runbook title line 5 "FlowGate Setup Runbook — DSH contract-aligned"; "Scope and normative sources" block lines 6–17 with 9 source rows; RB-0..RB-8 sections; "Reference pins for this runbook" list lines 145–158.
- **RB-0..RB-8 present in order**, headings `RB-0 — …` through `RB-8 — …`; headings (with " — " normalized to a space) equal `flowgateReferenceRunbook.steps` exactly.
- Every RB section has **Requirement.**, **Reason.**, a **Procedure** (RB-2 has two: published package / source checkout) and **Enforcement.** — counts: Requirement 9, Reason 9, Enforcement 9, procedures all 9 sections; `Source.` present for RB-1, RB-2, RB-3, RB-5, RB-6, RB-7 (RB-0/RB-4/RB-8 carry requirement/reason/enforcement without a separate Source line).
- **Reference pins:** the owner file's 9-file "Pin at minimum" list equals `flowgateReferenceRunbook.referencePins` exactly and equals the 9 files in the Scope table, in order: `docs/core-guidelines/README.md`, `docs/core-guidelines/general.md`, `docs/subsystems/README.md`, `docs/subsystems/boot.md`, `docs/subsystems/scope.md`, `docs/subsystems/settings.md`, `docs/subsystems/credentials.md`, `docs/subsystems/commands.md`, `docs/subsystems/persistence.md`.
- `approval.md` is cited in RB-5's Source line but is not in the pins list; it is catalog row 31 / README line 39 — consistent with README §5.
- **Mapping consistency:** RB-0's sources (core-guidelines README, subsystems README, G.1) match JSON RB-0 and the README RB-0 row; RB-5 cites commands/approval/G.2; RB-6 credentials/settings; RB-7 persistence/boot; RB-8 G.1/G.3; etc. All targets exist at the pin (round-1 verification, data unchanged).
- **Scope descriptions vs pinned pages (spot checks):** `boot.md` description equals the pinned "Owns" cell verbatim ("Current-profile plugin management and launcher reload coordination"); descriptions of `scope.md`, `settings.md`, `credentials.md`, `commands.md`, `persistence.md` are consistent with the pinned pages' H1/owns (e.g. credential references never values, per-operation resolution; human-command registration and direct invocation; durable log/flush/crash recovery). Core-guideline descriptions (G.1 rule format, G.2 callbacks, G.3 gate-recorded existing violations, business-domain rules with the subsystem owner) are consistent with the pinned docs.

**Not verified / contradicted:**

- **Verbatim identity to the owner's original message could not be verified by this reviewer** because the owner's original RB text is not in my delegated context and I did not find it in the workspace files, local board state (`~/.dsh/project-office/state.json` has only the task/goal summaries), or the workspace session logs I searched (read-only). The lead/author has the owner message and must diff the file against it; I make no claim that the prose is byte-for-byte faithful to the owner's original beyond the consistency checks above.
- **Fence contradiction (F-R2-01):** the file's blockquote header (line 3) states "**Markdown code fences in the original are preserved.**" The file contains **0** triple-backtick runs (also 0 `~~~`, 0 backticks total, no `<pre>`/`<code>`); the code blocks appear as bare language labels on their own lines — `text` at lines 26, 111, 140, 148; `bash` at lines 41, 55, 59, 72, 83, 125, 129 — followed directly by code (e.g. lines 26–29: `text` / URL / URL / `...`; lines 41–43: `bash` / `DSH=…` / `"$DSH" flowgate-dev --from-default-profile web`). That pattern is what remains when Markdown fences are stripped (or the note is false if there were none). Either way, the delivered file cannot substantiate "verbatim" as written, and README §5 ("preserved **verbatim**"), §9 F-02 ("Full owner text stored verbatim") and JSON `noteOnVerbatim` inherit the claim.

## 6. README §1/§3/§4/§5/§7/§8/§9/§10 accuracy (round 2)

- **§1:** quotation is now the complete pinned first sentence (normalized equality confirmed, including `**Cordis API**` and "carrying its service and event reference."). Other §1 statements unchanged; round-1 verification stands.
- **§2:** 8 snapshot rows still match fresh fetch/manifest (hash and lines). Measurement convention note from round 1 still applies.
- **§3:** 5-row table exact against fresh parse; "not numeric-sorted" removed from §3 (only appears in §9's F-06 description); "as authored (`general.md` order)" line accurate; exclusion notes and rule counts unchanged.
- **§4:** count 73 / lines 9–81 / first-last / directory cross-check claims unchanged and verified (fresh parse); grouping paragraph removed; the "73-row table is the list" sentence present; no authoritative thematic grouping remains.
- **§5:** owner block now accurate in substance: owner runbook file hash `c57afb2a…` present and correct; JSON fields as described (step index, 9-file reference pins, source file SHA-256, author-derived mapping); RB-0 row contains `docs/core-guidelines/README.md`, `docs/core-guidelines/general.md`, `docs/subsystems/README.md` and G.1; all 9 RB rows exist; all cited subsystem pages exist; the row/line claims (`approval.md` row 31 / README line 39 etc.) still exact; "reference pins list is a minimum (9 files)" matches the owner file. **"preserved **verbatim**" is subject to F-R2-01.**
- **§7:** states round-1 verdict accurately ("changes", "127/127 data checks passed, 0 data mismatches", F-01..F-06 with correct summaries), says targeted confirmation is requested, and "does not assert a final pass before confirmation". `review-check.md` still pending after confirmation per lead; not a finding. No final-pass claim found.
- **§8:** 9/9 hashes match current files (table §4.3); includes new owner-runbook file and evidence file.
- **§9:** resolution table F-01..F-06 present; F-01/F-03/F-04/F-05/F-06 accurately described; F-02 accurately describes the new files/fields/RB-0, except "Full owner text stored verbatim" (F-R2-01). "no catalog data was changed by these fixes" is **verified** by the round-1→current diff in §4.2; "JSON `generatedAt` and hashes were regenerated" verified.
- **§10:** updated snapshots wording ("Only the pinned README, core-guideline and architecture snapshots (`source/`) are stored") is accurate; other limits unchanged/valid. Noted: the package stores the owner-runbook file at the package root, not under `source/` — the sentence is about upstream snapshots in `source/`, which is accurate.

**JSON note (F-R2-02):** `runbook-requirements.json` top-level `note` still reads: "This slice delivers … RB-0..RB-8 below is the owner-authored reference runbook for FlowGate setup, mapped to the EVIDENCE/section sources it cites." With the runbook text now in `owner-provided-flowgate-setup-runbook.md` and `flowgateReferenceRunbook` holding only the step index/mapping, "below" is stale (the object is `noteOnVerbatim`-qualified but the top-level note is not). Nit only; does not affect data.

## 7. Findings (round 2)

| ID | Severity | Location | Evidence | Required fix |
|---|---|---|---|---|
| **F-R2-01** | **minor** | `owner-provided-flowgate-setup-runbook.md` line 3 (header note), also README §5 lines ~150–152 ("preserved **verbatim**"), README §9 F-02 resolution ("Full owner text stored verbatim"), `runbook-requirements.json` `flowgateReferenceRunbook.noteOnVerbatim` | Header states "Markdown code fences in the original are preserved", but the file has **0** triple-backtick runs (0 backticks, 0 tildes, no `<pre>`/`<code>`); 11 bare language labels (`text`/`bash` at lines 26, 41, 55, 59, 72, 83, 111, 125, 129, 140, 148) precede code blocks with no fence markers. Either the original fences were stripped (file not verbatim) or the note is false. Verbatim identity to the owner's message could not be diffed by this reviewer (original not available); the file-internal contradiction is proven. | Restore the code fences exactly as in the owner's message (and re-diff the scope block/table and every Requirement/Reason/Source/Procedure/Enforcement line against the owner message) **or**, if the owner's input genuinely had no fenced blocks, remove/correct the fence note and change "preserved verbatim" to an accurate description in README/§9/`noteOnVerbatim`. If the file bytes change, regenerate (`runbook-requirements.json` `sourceSha256` is computed from the file), update README §8 hash for the owner file and the regenerated JSON hash, and update the §9 F-02 wording. No catalog data change required. |
| **F-R2-02** | nit | `runbook-requirements.json` top-level `note` (and the matching string in `tools/build-catalog.mjs`) | `"… RB-0..RB-8 below is the owner-authored reference runbook for FlowGate setup, mapped to the EVIDENCE/section sources it cites."` The runbook text is no longer below; it is in `owner-provided-flowgate-setup-runbook.md` (`flowgateReferenceRunbook.sourceFile`), while the JSON object carries the step index and author-derived mapping. | Reword to point at `owner-provided-flowgate-setup-runbook.md`/`sourceFile` (e.g. "The owner-provided reference runbook is preserved in owner-provided-flowgate-setup-runbook.md; `flowgateReferenceRunbook` carries its step index and the author-derived mapping to pinned sources."). Then regenerate `runbook-requirements.json` and update README §8's hash for it. Optional; no data impact. |

Severity summary: **blocking 0, major 0, minor 1 (F-R2-01), nit 1 (F-R2-02).** The round-2 verdict `changes` is driven by F-R2-01 (the `verbatim` preservation claim is part of the F-02 resolution the owner's accuracy demand covers). If the lead determines the owner's original had no code fences and only wants the note corrected, F-R2-01 reduces to a wording fix; the catalog data remains fully validated.

## 8. Limits and residual risks

1. **Owner original not accessible to this reviewer.** The owner's FlowGate Setup Runbook text in the root conversation/lead prompt is not part of my delegated context; read-only searches of workspace files, the local board state and the workspace DSH session logs did not surface the original RB text. The lead/author must diff the file against the owner message; my verification is structural/cross-reference plus the file-internal fence contradiction.
2. **`review/review-check.md` pending.** Absent at validation time; per the lead and README §7/§9 it is produced after confirmation and is not a finding in round 2.
3. **Round-2 fetch scope.** Fresh fetch covered the 8 sources + 73 pages (all 200). GitHub contents-API directory listings, commit/master metadata and runtime-version checks were not re-queried in round 2; their round-1 results stand and the evidence file is unchanged.
4. **Point-in-time.** Validation is against the tree hashed in §0 at ~12:29Z; any later edit to README/owner file/JSON/builder invalidates the affected checks. README and owner file mtimes (12:20:16Z, 12:19:48Z) remained unchanged from the start of round-2 verification through write time.
5. **No `flow_*` tools.** This daily desktop session still exposes none; no FlowGate state, ledger, gate, approval or budget surface was touched. The review is a read-only audit plus this file.
6. **Determinism scope.** One temp-copy run with all network fetches successful; error-path formatting not exercised (all 200). `generatedAt` is the only output difference.
7. **Round-1 report not overwritten.** `review/line-by-line-validation.md` remains byte-identical (`48e8263a…`); the full 73-row table there remains the per-row record and is re-validated here against a fresh fetch.

## 9. Reviewer attestation

- I am not the author; I wrote none of the round-2 changes. The only repository file I created is this confirmation (`docs/audits/aios-dsh-subsystems-runbook-2026-12-31/review/line-by-line-confirmation-r2.md`); the round-1 review and every catalog/README/owner/JSON/builder/evidence file were left untouched by me.
- Scratch files are confined to `C:\Users\jason\AppData\Local\Temp\dsh-Y3aGNy\t919-review` (fresh fetch `fetched-r2`, checks `r2-verify.mjs`/`r2-report.json`, determinism copy `det2`).
- Every round-2 result reported above was executed in this session against the pinned sources and the current files; nothing is inferred from the author's README or JSON. Where verification was not possible (owner original diff, pending review-check, un-re-queried APIs), I state it explicitly.
