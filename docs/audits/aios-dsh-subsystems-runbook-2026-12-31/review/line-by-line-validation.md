# Independent line-by-line validation — DeepSeek Harness Core Systems + subsystem catalog (T-919)

- **Reviewer identity:** `dsh-catalog-reviewer` — independent reviewer subagent, **not the author**; delegated by agent `lead` (root). No product code, catalog file, README, evidence file, or board record was written by the reviewer.
- **Task:** **T-919** (P-22 / G-214), owner demand 2026-12-31 (quoted in the package README lines 5–10).
- **UTC date:** 2026-12-31. Independent fetch window 12:11:18Z; final comparison 12:14–12:17Z; review written ~12:17Z.
- **Pin:** `deepseek-ai/deepseek-harness` commit **`c66d0951286d8351e85186dc50d660ae2703ba4c`** (`c66d095`), upstream `master` at validation time (see §3.3). Every fetch below used this commit; no fetch used `master`, `main`, or a moving ref.
- **Artifacts validated (this exact state):**

| Artifact | SHA-256 | Bytes | mtime (UTC) |
|---|---|---:|---|
| `README.md` | `d7ad79f55b60447e52b5701e16b3d2b316efa417447b93f5dd0ad79c038eceb0` | 16030 | 2026-12-31T12:12:59.825Z |
| `subsystems.json` | `211a176ae9e0b9b4b17382337d3c5bac06cd6e72eb3e27c3100437a80081b7b9` | 63180 | 2026-12-31T12:09:51.218Z |
| `subsystems.md` | `dc6d1644e8f9756f2cdbd4620f966c8e24a001a7a2455d5fefd118757ebcd12b` | 22536 | 2026-12-31T12:09:51.223Z |
| `core-systems.json` | `c5b812754cb527971ffaa498c0922ec5590f374c8b268eddcb7c5833bde3812c` | 10751 | 2026-12-31T12:09:51.226Z |
| `core-systems.md` | `b4a49a4a075bdfc8267397f304615385082a5c30d5da9c8c7cbe296c45b5195f` | 5687 | 2026-12-31T12:09:51.226Z |
| `runbook-requirements.json` | `f6574c0f02c0797816019467a2687f48a1bdf3fa5aa328ea8f033170b973fb16` | 104644 | 2026-12-31T12:09:51.226Z |
| `source/manifest.json` | `bdbabce4e58025c9cfe471ad7fdfe15a34fd216f146c00403aa00dde24887499` | 4068 | 2026-12-31T12:09:46.624Z |
| `tools/build-catalog.mjs` | `ad2d790f1a685b884c7a8b6c7b7b498b9b700812ca1fea3ea5ffb1548c8b7733` | 17726 | 2026-12-31T12:09:44.404Z |
| `evidence/directory-listing-crosscheck.json` | `f4d76bfc5c5b4bfec00455649cf498d91efb8246d040fab305e4a3d09fc72035` | 978 | 2026-12-31T12:12:56.871Z |

## 0. Session-start acknowledgment

**FLOWGATE ACK v1 — read and accepted.** I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budget surfaces without an owner-approved proof-backed record.

I read [`docs/FLOWGATE_AGENT_ACK.md`](../../../FLOWGATE_AGENT_ACK.md) in full and loaded `.dsh/skills/flowgate-session/SKILL.md` before planning or running any command. **This daily desktop session exposes no `flow_*` tools** (only the tools listed in the session tool set; none is a FlowGate `flow_*` tool). I therefore did not call any `flow_*` tool, did not fake one, and did not claim FlowGate stage/gate state. This review is a read-only audit of the pinned upstream sources and the catalog package; it wrote only this file and made no state transition, approval, or budget change. Acknowledgment is an instruction, not technical enforcement; FlowGate's host guard/ledger/owner gates are the enforcement layers and were not exercised or altered.

## 1. Verdict

**Verdict: `changes`.**

- **Catalog data, requirements, hashes, and line numbers: PASS.** 127/127 independent checks passed; **zero** mismatches across all 73 subsystem rows, 5 Core Systems, 14 rules, 78 runbook requirements, 8 source snapshots, 8 README §8 artifact hashes, and every manifest field.
- **Required changes (README only; minor):** **F-01** (quotation silently truncated in §1) and **F-02** (§5 "preserved" overstates what `runbook-requirements.json` actually stores; owner RB primary text/reference-pins list absent from the package; RB-0 represented differently in README vs JSON).
- **Optional nits (non-blocking):** **F-03** (§4 orientation grouping omits 7 topics and repeats `read-aloud`), **F-04** (§7 cites `review/review-check.md`, absent at validation), **F-05** (§10 says only README/core-guideline snapshots are stored, but `architecture.md` is also stored), **F-06** (§3 "not numeric-sorted" wording).
- **No blocking or major findings.** No change is required to `subsystems.json`, `subsystems.md`, `core-systems.json`, `core-systems.md`, `runbook-requirements.json`, `source/**`, `tools/build-catalog.mjs`, or `evidence/directory-listing-crosscheck.json` for the catalog to be accurate. The package correctly does **not** claim any runbook is authored.
- The verdict is driven by the owner's "validated … as to its accuracy line by line" standard: the data is exact, but two README sentences about that data are imprecise. Both can be fixed in README prose without touching any hashed artifact. If the lead classifies these as non-blocking editorial nits, the data verdict above stands on its own as a full pass.

## 2. Scope, independence, and package stability

- I did not trust the author's README, builder, or results. I re-fetched every pinned source and all 73 subsystem pages myself from `raw.githubusercontent.com` at `c66d0951286d8351e85186dc50d660ae2703ba4c`, parsed the tables and headings with my own scripts, computed my own SHA-256/byte/line/H1 values, and compared them field-by-field to the deliverables.
- **Package moved during the review window.** At my session start the audit directory contained 16 files and `README.md` was 15,208 B (mtime 12:10:19Z); there was no `evidence/` directory and no `review/` directory. At 12:12:56Z the author added `evidence/directory-listing-crosscheck.json`; at 12:12:59Z `README.md` changed to 16,030 B (new §4 directory-cross-check bullet, new §8 hash row, reflowed lines). **All results in this review were re-run against the final state** shown in the table above (README `d7ad79f5…`). Any later edit to README/evidence must be re-validated against the affected claims; the other seven previously present catalog/build files were unchanged from 12:09:44Z–12:09:51Z through the end of validation (the evidence file's mtime is 12:12:56Z).
- Scope files: only `docs/audits/aios-dsh-subsystems-runbook-2026-12-31/**`. Context-only reads: workspace docs for version claims, installed runtime metadata, GitHub API metadata. No other project data was read or exposed.

## 3. Method, pinned fetches, and exact commands

### 3.1 Pinned fetch

All raw fetches used the URL template:

```
https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/c66d0951286d8351e85186dc50d660ae2703ba4c/<path>
```

Text was LF-normalized (`text.replace(/\r\n?/g, '\n')`); SHA-256 is over the UTF-8 bytes of the LF-normalized text; `bytes = Buffer.byteLength(normalized,'utf8')`; `lines = normalized.split('\n').length` (see measurement note in §8.1). Every page was retried only on 429/5xx/transport error, up to 4 attempts with backoff.

Scratch directory (outside the repo): `C:\Users\jason\AppData\Local\Temp\dsh-Y3aGNy\t919-review` (referred to below as `%T%`). Scripts written and run there by me:

| Script (`%T%\…`) | Purpose |
|---|---|
| `independent-fetch.mjs` | Fresh fetch of 8 source files + all linked pages; independent table parse; hashes, bytes, lines, H1; saves raw text under `%T%\fetched\upstream` and `%T%\fetched\pages` and results to `%T%\fetched\independent-fetch.json`. |
| `headings.mjs` | Dumb print of `docs/core-guidelines/README.md` and every H1–H3 heading with line numbers and code-fence state for the five section files. |
| `compare.mjs` | 127 independent checks of snapshots, manifest, `subsystems.json/md`, `core-systems.json/md`, `runbook-requirements.json`, URLs, README §2/§3/§5/§8 claims; results in `%T%\comparison.json`. |
| `extras.mjs` | `<a id>` anchor verification, root `package.json` at pin, architecture.md "Core packages" check, attempts summary; generated the per-subsystem and per-rule table bodies used in §5/§6 from `comparison.json`. (It exited nonzero only on an unused optional appendix code path; the two required tables were written before that line, and no check result depends on it. Appendix A was generated by `report-data.mjs` instead.) |
| `dir-crosscheck.mjs` / `dir-compare.mjs` | Independent GitHub contents-API listings of `docs/subsystems` and `docs/core-guidelines` at the pin; set comparison to the 73 index rows. |
| `meta-check.mjs` | GitHub API commit metadata and `commits/master` (a compare branch exists but was not needed because master HEAD equals the pin), `docs/defensive-patterns/README.md` HTTP status. |
| `report-data.mjs` | Final hash/mtime snapshot, table generation, derived data. |
| `det-compare.mjs` | Compared a fresh builder run in a temp copy with the repo artifacts (excluding `generatedAt`). |

Commands actually run (from the repo root or `%T%`):

```powershell
node "$env:TEMP\t919-review\independent-fetch.mjs" "$env:TEMP\t919-review\fetched"
node "$env:TEMP\t919-review\headings.mjs" "$env:TEMP\t919-review"
node "$env:TEMP\t919-review\compare.mjs" "$env:TEMP\t919-review" "C:\Apps\ai-os-desktop-2027\docs\audits\aios-dsh-subsystems-runbook-2026-12-31"
node "$env:TEMP\t919-review\dir-crosscheck.mjs"
node "$env:TEMP\t919-review\dir-compare.mjs" "$env:TEMP\t919-review"
node "$env:TEMP\t919-review\meta-check.mjs"
# determinism: copy the audit folder (excluding nothing; review/ did not exist) into a temp tree and run the builder there
node "$env:TEMP\t919-review\det\docs\audits\aios-dsh-subsystems-runbook-2026-12-31\tools\build-catalog.mjs"
node "$env:TEMP\t919-review\det-compare.mjs" "<repo audit dir>" "$env:TEMP\t919-review\det\docs\audits\aios-dsh-subsystems-runbook-2026-12-31"
```

I did **not** run the builder against the repository (it would overwrite files and `generatedAt`). The determinism run used a temp copy only.

### 3.2 What was independently re-fetched

- **8 pinned source files**, each HTTP 200 on attempt 1, zero retries:
  `docs/subsystems/README.md`, `docs/core-guidelines/README.md`, `general.md`, `frontend.md`, `backend.md`, `data-exchange.md`, `prompt.md`, `docs/architecture.md`.
- **All 73 linked subsystem pages** at the same commit (`docs/subsystems/<page>`), each HTTP 200 on attempt 1, zero retries, zero rate-limit responses, zero failures. No page was skipped or read in part. None of the fetched sources or pages contained a CR byte, so raw and LF-normalized SHA-256 coincide for this fetch.
- **GitHub contents listings** at `ref=c66d095…` for `docs/subsystems` and `docs/core-guidelines`.
- **GitHub commit metadata** for `c66d095…` and `commits/master`; raw `package.json` at the pin; raw `docs/defensive-patterns/README.md` at the pin (HTTP 200). Installed runtime metadata read locally.

### 3.3 Results of the additional independent checks

| Check | Result |
|---|---|
| `GET /repos/deepseek-ai/deepseek-harness/commits/c66d095…` | HTTP 200; sha `c66d0951286d8351e85186dc50d660ae2703ba4c`; author date 2026-12-29T12:29:57Z; message "Merge pull request #11485 from deepseek-harness/worktree-release-vendor-0.4.1-alpha.1 … release(vendor): prepare cordis 4.3.1-alpha.1 family for DSH 0.4.1-alpha.1". |
| `GET /repos/deepseek-ai/deepseek-harness/commits/master` (2026-12-31T12:14Z) | HTTP 200; sha `c66d0951286d8351e85186dc50d660ae2703ba4c` = the pin. README's "upstream `master` at pin time" is true at validation time. |
| `GET /repos/…/contents/docs/subsystems?ref=c66d095…` | HTTP 200; **222** entries, all files: 73 English subsystem pages, 73 `.zh.md`, 73 `.i18n.yaml`, 3 README files (`README.md`, `README.zh.md`, `README.i18n.yaml`); no other files. |
| English subsystem pages vs 73 index rows | Set-equal: **0 missing from the index, 0 extra in the index** (73 = 73). |
| `GET /repos/…/contents/docs/core-guidelines?ref=c66d095…` | HTTP 200; **18** files: 5 English section pages (`backend.md`, `data-exchange.md`, `frontend.md`, `general.md`, `prompt.md`), 5 `.zh.md`, 5 `.i18n.yaml`, 3 README files; no other files. |
| Root `package.json` at the pin | `name=@deepseek-ai/dsh-root`, `version=0.4.1-alpha.1`. |
| `docs/defensive-patterns/README.md` at the pin | HTTP 200 (exists; not counted as a Core System). |
| Installed runtime | `…\DeepSeek Harness\resources\runtime\primary-runtime\runtime.json`: `desktopVersion: "0.4.0-rc.1"`; daily desktop profile manifest includes `@deepseek-ai/dsh-client-ui-sidechat: 0.4.0-rc.1`. Supports README §10 ("installed runtime … still DSH 0.4.0-rc.1"). |
| `docs/architecture.md` "Core packages" | Present at line 49 (`## Core packages`); architecture is context only and not counted. |

### 3.4 Scratch and repository hygiene

- All scratch files are under `%T%`; the temp builder run was under `%T%\det\docs\audits\aios-dsh-subsystems-runbook-2026-12-31`.
- The only repository file written by me is **this file** (`review/line-by-line-validation.md`). I created the `review/` directory to hold it. `git status --porcelain -- docs/audits/aios-dsh-subsystems-runbook-2026-12-31` showed the whole package untracked (`?? docs/audits/aios-dsh-subsystems-runbook-2026-12-31/`) before my write; I made no commit, no stage, and no edit to any catalog file, README, evidence, builder, product code, or board.

## 4. Pinned subsystems README — table and completeness validation

Independent fetch: `docs/subsystems/README.md` at `c66d095…`.

- **SHA-256 (LF-normalized):** `5d73027a6daf7d990cbd5d6d95eca886916346e8786ce4a6d751a47b1dd099cf`; 12,183 B; **84** split-lines (83 LF; line 84 is the empty element after the final newline). Matches the expected hash, the package snapshot, `manifest.files[0].sha256`, `subsystems.json.sourceSha256`, and my independent fetch, character for character after normalization.
- **Table structure:** line 7 = header `| Page | Owns |`; line 8 = `|---|---|`; lines **9–81** = 73 data rows; no other line begins with `|`.
- **Whole-file scan for rows:** outside lines 7–81 the only line containing a pipe is line 3 `English | [中文](README.zh.md)` (language navigation, not a table row). The only markdown links outside the table rows are line 3 (`README.zh.md`), line 5 (prose link to `../architecture.md`) and line 83 (blockquote note `> Type declarations … **Cordis API** section.` linking `../development.md#…`). None is table-row-shaped; the row regex `^\|\s*\[page\]\(link\)\s*\| …\|` matches **only** lines 9–81. No row was omitted or added; no prose/note was misread as a row.
- **Rows:** 73 rows; row 1 = `boot.md` at line 9; row 73 = `shared-texture.md` at line 81; ordinals 1–73, pages, and source lines are each unique; `sourceLine = 8 + ordinal` for every row.
- **Links:** all 73 are plain page links matching `^[A-Za-z0-9._-]+\.md$`; no subdirectory, anchor, external URL, or non-`.md` link; `path = docs/subsystems/<link>` and the pinned `blobUrl`/`rawUrl` follow the commit URL template for every row.
- **Owns text:** every JSON `owns` equals my independently extracted README cell character-for-character (including backticks, em/en dashes, `→`, `…`, and code identifiers). Reconstructing `| [page](link) | owns |` from each JSON row equals the actual README line at `sourceLine` exactly for all 73 rows. No `owns` cell contains a raw pipe, so neither Markdown table is corrupted.
- **Representation:** `subsystems.json` contains all 73 rows exactly once, in README order, with identical page/link/owns/sourceLine; `subsystems.md` contains all 73 rows exactly once, in order, with the same ordinal/page/owns/sourceLine and correct 16-hex SHA-256 prefix; its only other table lines are header line 7 and separator line 8; its prose lines 5/83 match the measured values.
- **Pages:** 73/73 fetched HTTP 200 at the pin. For every row: `pageSha256`, `pageBytes`, `pageLines`, `pageTitle` equal my independent values; `pageHttpStatus === 200`, `pageExists === true`, `error === null`; `pageTitle` equals the first H1 (my first `# ` line outside fences equals the builder's first `# ` line for all 73 pages — zero differences). All `pageSha256` values are present and 64-hex; `pagesFailed` is `[]`; `pagesVerified` is 73.
- **Cross-check beyond the index:** the GitHub contents listing at the pin has 73 English subsystem pages and they are set-equal to the 73 index rows (0 missing, 0 extra). `evidence/directory-listing-crosscheck.json` records `directoryTotalFiles: 222` = 73 English + 73 `.zh.md` + 73 `.i18n.yaml` + 3 README files, and `directoryTotalFiles: 18` for `docs/core-guidelines` with those 5 English section pages; both independently reproduced (the 18 are 5 English + 5 `.zh.md` + 5 `.i18n.yaml` + 3 README), as are its `match: true` for both directories and its empty `missingFromIndex`/`extraInIndex`. Its own SHA-256 matches README §8.

## 5. Per-subsystem line-by-line validation table (all 73 rows)

Legend / what each column proves:

- **README line** = 1-based line in the pinned `docs/subsystems/README.md`; also the JSON `sourceLine`. "Page/source match" = ordinal, page name, link, `sourceLine`, `path`, pinned URLs, and the reconstructed README row all equal the independent parse/actual line.
- **Owns match** = JSON `owns` equals the pinned README "Owns" cell character-for-character (and `subsystems.md` row is identical).
- **HTTP @commit** = independent GET of `raw.githubusercontent.com/…/<commit>/docs/subsystems/<page>`.
- **pageSha256 match** = `pageSha256`, `pageBytes`, and `pageLines` all equal my independently computed values.
- **Title match** = JSON `pageTitle` equals the page's first H1 (both fence-aware and builder definitions).

| # | Page | README line | Page/source match | Owns match | HTTP @commit | pageSha256 match | Title match |
|---:|---|---:|---|---|---:|---|---|
| 1 | `boot.md` | 9 | yes | yes | 200 | yes | yes |
| 2 | `core.md` | 10 | yes | yes | 200 | yes | yes |
| 3 | `llm-streaming.md` | 11 | yes | yes | 200 | yes | yes |
| 4 | `token-meter.md` | 12 | yes | yes | 200 | yes | yes |
| 5 | `scope.md` | 13 | yes | yes | 200 | yes | yes |
| 6 | `typert.md` | 14 | yes | yes | 200 | yes | yes |
| 7 | `goal.md` | 15 | yes | yes | 200 | yes | yes |
| 8 | `im.md` | 16 | yes | yes | 200 | yes | yes |
| 9 | `schedule.md` | 17 | yes | yes | 200 | yes | yes |
| 10 | `todo.md` | 18 | yes | yes | 200 | yes | yes |
| 11 | `deliverables.md` | 19 | yes | yes | 200 | yes | yes |
| 12 | `commands.md` | 20 | yes | yes | 200 | yes | yes |
| 13 | `session.md` | 21 | yes | yes | 200 | yes | yes |
| 14 | `working-directory.md` | 22 | yes | yes | 200 | yes | yes |
| 15 | `worktrees.md` | 23 | yes | yes | 200 | yes | yes |
| 16 | `exec-host.md` | 24 | yes | yes | 200 | yes | yes |
| 17 | `forge.md` | 25 | yes | yes | 200 | yes | yes |
| 18 | `persistence.md` | 26 | yes | yes | 200 | yes | yes |
| 19 | `settings.md` | 27 | yes | yes | 200 | yes | yes |
| 20 | `credentials.md` | 28 | yes | yes | 200 | yes | yes |
| 21 | `account.md` | 29 | yes | yes | 200 | yes | yes |
| 22 | `session-query.md` | 30 | yes | yes | 200 | yes | yes |
| 23 | `session-search.md` | 31 | yes | yes | 200 | yes | yes |
| 24 | `feedback.md` | 32 | yes | yes | 200 | yes | yes |
| 25 | `session-title.md` | 33 | yes | yes | 200 | yes | yes |
| 26 | `session-reference.md` | 34 | yes | yes | 200 | yes | yes |
| 27 | `system-prompt.md` | 35 | yes | yes | 200 | yes | yes |
| 28 | `tools.md` | 36 | yes | yes | 200 | yes | yes |
| 29 | `mcp.md` | 37 | yes | yes | 200 | yes | yes |
| 30 | `user-questions.md` | 38 | yes | yes | 200 | yes | yes |
| 31 | `approval.md` | 39 | yes | yes | 200 | yes | yes |
| 32 | `office-kit.md` | 40 | yes | yes | 200 | yes | yes |
| 33 | `attachment.md` | 41 | yes | yes | 200 | yes | yes |
| 34 | `shell.md` | 42 | yes | yes | 200 | yes | yes |
| 35 | `subprocess.md` | 43 | yes | yes | 200 | yes | yes |
| 36 | `ssh.md` | 44 | yes | yes | 200 | yes | yes |
| 37 | `terminal.md` | 45 | yes | yes | 200 | yes | yes |
| 38 | `sandbox.md` | 46 | yes | yes | 200 | yes | yes |
| 39 | `ptc-runtime.md` | 47 | yes | yes | 200 | yes | yes |
| 40 | `computer-use.md` | 48 | yes | yes | 200 | yes | yes |
| 41 | `browser-use.md` | 49 | yes | yes | 200 | yes | yes |
| 42 | `extensions.md` | 50 | yes | yes | 200 | yes | yes |
| 43 | `filesystem.md` | 51 | yes | yes | 200 | yes | yes |
| 44 | `lsp.md` | 52 | yes | yes | 200 | yes | yes |
| 45 | `skills.md` | 53 | yes | yes | 200 | yes | yes |
| 46 | `compaction.md` | 54 | yes | yes | 200 | yes | yes |
| 47 | `subagent.md` | 55 | yes | yes | 200 | yes | yes |
| 48 | `voice-input.md` | 56 | yes | yes | 200 | yes | yes |
| 49 | `read-aloud.md` | 57 | yes | yes | 200 | yes | yes |
| 50 | `translation.md` | 58 | yes | yes | 200 | yes | yes |
| 51 | `agent-team.md` | 59 | yes | yes | 200 | yes | yes |
| 52 | `liveshare.md` | 60 | yes | yes | 200 | yes | yes |
| 53 | `claude-code-mods.md` | 61 | yes | yes | 200 | yes | yes |
| 54 | `web.md` | 62 | yes | yes | 200 | yes | yes |
| 55 | `spill.md` | 63 | yes | yes | 200 | yes | yes |
| 56 | `jobs.md` | 64 | yes | yes | 200 | yes | yes |
| 57 | `permission-presets.md` | 65 | yes | yes | 200 | yes | yes |
| 58 | `plan.md` | 66 | yes | yes | 200 | yes | yes |
| 59 | `web-server.md` | 67 | yes | yes | 200 | yes | yes |
| 60 | `webhook.md` | 68 | yes | yes | 200 | yes | yes |
| 61 | `storage.md` | 69 | yes | yes | 200 | yes | yes |
| 62 | `workspace.md` | 70 | yes | yes | 200 | yes | yes |
| 63 | `web-client.md` | 71 | yes | yes | 200 | yes | yes |
| 64 | `client-modules.md` | 72 | yes | yes | 200 | yes | yes |
| 65 | `slots.md` | 73 | yes | yes | 200 | yes | yes |
| 66 | `client-resources.md` | 74 | yes | yes | 200 | yes | yes |
| 67 | `sidebar-right.md` | 75 | yes | yes | 200 | yes | yes |
| 68 | `conversation.md` | 76 | yes | yes | 200 | yes | yes |
| 69 | `session-projection.md` | 77 | yes | yes | 200 | yes | yes |
| 70 | `session-telemetry.md` | 78 | yes | yes | 200 | yes | yes |
| 71 | `otel.md` | 79 | yes | yes | 200 | yes | yes |
| 72 | `product-telemetry.md` | 80 | yes | yes | 200 | yes | yes |
| 73 | `shared-texture.md` | 81 | yes | yes | 200 | yes | yes |

**Row-level mismatches: 0 / 73.** For auditability of the values behind the "yes" cells, Appendix A lists each page's H1 title, `pageSha256` prefix, bytes, and lines; the full 64-hex values, raw URLs, and `owns` cells are in `subsystems.json`.

### Appendix A — per-page evidence (independent fetch @ `c66d095…`)

| # | Page | H1 title (`pageTitle`) | pageSha256 (first 16) | bytes | lines |
|---:|---|---|---|---:|---:|
| 1 | `boot.md` | Profile management | `c357519de4a9f964…` | 49222 | 860 |
| 2 | `core.md` | Core | `657b099f5b54499f…` | 64644 | 1237 |
| 3 | `llm-streaming.md` | LLM Streaming | `977ff88e5e0f86b3…` | 81199 | 1416 |
| 4 | `token-meter.md` | Token Meter | `d284e102ddc834fe…` | 8089 | 152 |
| 5 | `scope.md` | Scoped Registration | `e0c374a5d8ec48dc…` | 3688 | 60 |
| 6 | `typert.md` | Typert remote calls | `06aaefcc704e5219…` | 34323 | 701 |
| 7 | `goal.md` | Same-session goals | `61ffd70b828be91d…` | 11696 | 314 |
| 8 | `im.md` | IM automation | `157c576df3e9845e…` | 34689 | 613 |
| 9 | `schedule.md` | Host-wide Schedule | `e3df992e18be291e…` | 27688 | 335 |
| 10 | `todo.md` | Todo | `ca361f42e16346ae…` | 2456 | 37 |
| 11 | `deliverables.md` | Deliverables | `2d2242cf33e0c643…` | 9744 | 181 |
| 12 | `commands.md` | Human Commands | `c8e48e2883696f19…` | 10212 | 224 |
| 13 | `session.md` | Sessions | `494395e9390af6b1…` | 111688 | 1948 |
| 14 | `working-directory.md` | Working Directory | `98e9e29d0bfca040…` | 12035 | 145 |
| 15 | `worktrees.md` | Git Worktrees | `bd9eeb280aaab07e…` | 47907 | 799 |
| 16 | `exec-host.md` | Execution hosts | `86083ebaabd09672…` | 14044 | 149 |
| 17 | `forge.md` | Forges | `ed98838959ee7b7b…` | 189559 | 3222 |
| 18 | `persistence.md` | Session Persistence | `63364e954a6a1fc1…` | 34970 | 514 |
| 19 | `settings.md` | Plugin Configuration Forms | `f928e56c58691c88…` | 9515 | 186 |
| 20 | `credentials.md` | User Credentials | `c4c447af4353ed4a…` | 16279 | 330 |
| 21 | `account.md` | DeepSeek Account | `030e44001b94d17e…` | 22861 | 337 |
| 22 | `session-query.md` | Session Query | `87e2f64f7943e238…` | 22044 | 519 |
| 23 | `session-search.md` | Session Search | `b2ad10d5f4e7db6f…` | 16373 | 330 |
| 24 | `feedback.md` | Message Feedback | `c5f0013c783c0a72…` | 22099 | 380 |
| 25 | `session-title.md` | Session Titles | `8a00854c52c06976…` | 9460 | 215 |
| 26 | `session-reference.md` | Session References | `12b1aa01fbce2e48…` | 10947 | 223 |
| 27 | `system-prompt.md` | System Prompt Assembly | `7c9d360f2cc06716…` | 14882 | 274 |
| 28 | `tools.md` | Tools | `b0bd14c10ef9204e…` | 76937 | 1196 |
| 29 | `mcp.md` | MCP | `2fdc3e12e326dbdc…` | 20312 | 332 |
| 30 | `user-questions.md` | User Interaction | `33d278d15bd34149…` | 20975 | 380 |
| 31 | `approval.md` | User Approval | `795418a89bbd276c…` | 9459 | 171 |
| 32 | `office-kit.md` | Office Kit | `686a8d81617ddbda…` | 13560 | 148 |
| 33 | `attachment.md` | Durable Attachments | `5aff2dab7e1071cd…` | 20624 | 389 |
| 34 | `shell.md` | Shell Executor | `90d24082f66ee1cc…` | 19283 | 336 |
| 35 | `subprocess.md` | Subprocess | `94e384487ddd6708…` | 18959 | 322 |
| 36 | `ssh.md` | SSH | `459f74fe52a25055…` | 8700 | 145 |
| 37 | `terminal.md` | Persistent PTY Sessions | `894b2e1155d719db…` | 8585 | 187 |
| 38 | `sandbox.md` | Process Sandbox | `bdbd4053daf17a9c…` | 17355 | 288 |
| 39 | `ptc-runtime.md` | PTC runtime | `3df8cf79a5fee2d6…` | 20359 | 341 |
| 40 | `computer-use.md` | Computer use | `d3cce058a2229498…` | 21932 | 349 |
| 41 | `browser-use.md` | Browser use | `828c60dec80bdccb…` | 5212 | 66 |
| 42 | `extensions.md` | Extensions | `875263fe5a363c9b…` | 17314 | 388 |
| 43 | `filesystem.md` | Filesystem | `450117f6d9ed7859…` | 45460 | 763 |
| 44 | `lsp.md` | LSP navigation | `4923ad2e32e38765…` | 13746 | 227 |
| 45 | `skills.md` | Skills | `24926d6acef48671…` | 29045 | 399 |
| 46 | `compaction.md` | Compaction | `609c4f537885d9de…` | 21550 | 288 |
| 47 | `subagent.md` | Subagents | `4cf9beb0b597726d…` | 39336 | 735 |
| 48 | `voice-input.md` | Voice input | `b35376df3615d338…` | 10619 | 166 |
| 49 | `read-aloud.md` | Read-aloud | `869487400334528d…` | 10110 | 147 |
| 50 | `translation.md` | Text translation | `67d6ce2b6966c49e…` | 9855 | 105 |
| 51 | `agent-team.md` | Agent Teams | `9a2c9b10d2b8a6c9…` | 9825 | 195 |
| 52 | `liveshare.md` | LiveShare | `bb3d813696328c35…` | 22332 | 189 |
| 53 | `claude-code-mods.md` | Claude Code mods: compatibility | `c13a592a9dc9ee15…` | 17221 | 147 |
| 54 | `web.md` | Web Access | `d2f14b1bcdb06250…` | 18505 | 272 |
| 55 | `spill.md` | Spill Storage | `030d0f5361283f39…` | 7166 | 125 |
| 56 | `jobs.md` | Background Job Runtime | `47b6f8bdcebfc31d…` | 30387 | 592 |
| 57 | `permission-presets.md` | Permission Presets | `59fc82e9cccce5d6…` | 13217 | 201 |
| 58 | `plan.md` | Plan Mode | `d5e43c86effee9da…` | 8725 | 89 |
| 59 | `web-server.md` | HTTP Server | `3c85ddba719f9034…` | 35585 | 641 |
| 60 | `webhook.md` | Webhook runtime | `b9aa487cc851ec95…` | 5919 | 71 |
| 61 | `storage.md` | Storage | `baf12a69cb2cc9ff…` | 22035 | 277 |
| 62 | `workspace.md` | Workspaces | `a33a81002b3876a0…` | 73008 | 1111 |
| 63 | `web-client.md` | Web Client architecture | `cd07cb9bae087914…` | 19700 | 158 |
| 64 | `client-modules.md` | Client Modules | `5eee118b0c0616dd…` | 17378 | 226 |
| 65 | `slots.md` | Web Client Slots | `85dc2c92086b1ed6…` | 28297 | 309 |
| 66 | `client-resources.md` | Client Resources | `10a283b26356cddf…` | 7999 | 93 |
| 67 | `sidebar-right.md` | Right Sidebar | `4247318e0047a9e6…` | 31379 | 164 |
| 68 | `conversation.md` | Conversation assembly | `cdbf001d4e8be6c6…` | 25879 | 304 |
| 69 | `session-projection.md` | Session Projections | `620c607b9f19615b…` | 28695 | 455 |
| 70 | `session-telemetry.md` | SessionTelemetryBackend | `455dc79903517067…` | 12823 | 213 |
| 71 | `otel.md` | OTel reporting | `129244f44e85bdf5…` | 5627 | 95 |
| 72 | `product-telemetry.md` | Product telemetry | `d2d37fd56c1b8af2…` | 4153 | 82 |
| 73 | `shared-texture.md` | Shared textures | `359695a07802db16…` | 3613 | 44 |

## 6. Core Systems validation (5 sections, 14 rules)

Independently fetched `docs/core-guidelines/README.md` and the five section files at the pin.

**Sections (README lines):** README line 11 `- [G: General](general.md)` → G General @ 11; line 21 `- [F: Frontend](frontend.md)` → F Frontend @ 21; line 24 `- [B: Backend](backend.md)` → B Backend @ 24; line 27 `- [D: Data exchange](data-exchange.md)` → D Data exchange @ 27; line 28 `- [P: Prompt](prompt.md)` → P Prompt @ 28. Exactly five top-level sections; `core-systems.json` and `core-systems.md` carry the same five names and README lines.

**Independent rule enumeration:** I toggled code-fence state on lines beginning with three backticks and collected every `^## ` line outside fences, then matched `^## ([A-Z])\.(\d+):\s*(.+?)\s*$` (section letter must match the file) and excluded titles containing `<…>` template placeholders.

| Section | File | H2 outside fences | Rule IDs found (line) | core-systems.json / md |
|---|---|---:|---|---|
| G | `docs/core-guidelines/general.md` | 9 | G.1@8, G.2@61, G.3@120, G.4@164, G.5@261, G.6@319, G.7@376, G.8@416, G.9@449 | 9 rules; all 9 rows exact and ordered |
| F | `docs/core-guidelines/frontend.md` | 2 | F.1@8, F.2@67 | 2 rules; both exact and ordered |
| B | `docs/core-guidelines/backend.md` | 2 | B.1@8, B.2@86 | 2 rules; both exact and ordered |
| D | `docs/core-guidelines/data-exchange.md` | 0 | — | 0 rules; `note` present; "no rules" row in md |
| P | `docs/core-guidelines/prompt.md` | 1 | P.1@8 | 1 rule; exact |
| **Total** | | **14** | **14 unique IDs** | `sectionCount: 5`, `ruleCount: 14` |

**D has no rules (evidence):**

- `docs/core-guidelines/data-exchange.md` is 5 text lines / 221 B / 6 split-lines; line 5 ends: "…events, and persisted Session data. **This section has no rules.**" There is no H2 heading in the file (outside or inside fences).
- `core-systems.json` → D: `ruleCount: 0`, `rules: []`, `note: "This section explicitly declares that it has no rules at the pinned commit."`
- `core-systems.md` line 43: "No rules at the pinned commit: This section explicitly declares that it has no rules at the pinned commit." No rule rows in D.
- README §3 line 71 states `— (the pinned page states: "This section has no rules.")`. No D rule was invented.

**Excluded example headings (evidence):**

- `general.md` line 16 opens a fenced block (```` ```md ````), line 17 is `## Callbacks`, line 20 closes the fence. It is inside a fence and does not match the `<ID>: <title>` rule-heading form.
- `general.md` line 26 opens a fenced block (```` ```md ````), line 28 is `## G.9: <One imperative sentence>`, line 34 closes the fence. It is the G.1 format template inside G.1's "Example" block, not a rule.
- Parse-count evidence: correct fence-aware parse with template exclusion gives **14** entries, with G.9 only at line 449. A fence-unaware parse **with** the `<…>` template filter also yields 14 entries only because the template title is filtered by the angle-bracket test (the `## Callbacks` heading never matches the ID regex). A fence-unaware parse **without** the template filter yields **15** G/F/B/P-shaped entries including the spurious `G.9@28` (10 G entries, G.9 twice). README §3's statement that the exclusion is why G has 9 rules, not 10 is correct.
- `core-systems.md` contains no row for `Callbacks` or the template, and exactly 14 rule rows. Rule IDs across all sections are unique.

**Anchors and quotes:** every one of the 14 headings is immediately preceded by `<a id="<lowercased id without dot>"></a>` (e.g. `<a id="g1"></a>` before `## G.1`), matching each JSON `anchor`; each JSON `quote` equals the actual heading line trimmed; each `blobUrl` is the pinned section URL + `#L<line>`. Section metadata in `core-systems.json` (`id`, `name`, `readmeLine`, `readmeUrl`, `sourcePath`, `sourceSha256`, `blobUrl`, `rawUrl`, `ruleCount`, `rules`) matches my independent values for all five sections.

### Core Systems per-rule table (all 14)

| Section | Rule ID | Title (verbatim) | Line | Title match | Line match | Present in JSON | Present in MD |
|---|---|---|---|---:|---|---|---|
| G | G.1 | Write every rule in the standard format | 8 | yes | yes | yes (line 8) | yes (line 8, quote exact) |
| G | G.2 | Avoid callbacks in public interface parameters | 61 | yes | yes | yes (line 61) | yes (line 61, quote exact) |
| G | G.3 | Add a gate with every new rule that a script can check | 120 | yes | yes | yes (line 120) | yes (line 120, quote exact) |
| G | G.4 | Store only state, and compute derived values with a function or method | 164 | yes | yes | yes (line 164) | yes (line 164, quote exact) |
| G | G.5 | Never nest a conditional expression, and keep its operands literal-level | 261 | yes | yes | yes (line 261) | yes (line 261, quote exact) |
| G | G.6 | Do not implement a specific business need inside infrastructure | 319 | yes | yes | yes (line 319) | yes (line 319, quote exact) |
| G | G.7 | Translate external data into domain types at the integration point | 376 | yes | yes | yes (line 376) | yes (line 376, quote exact) |
| G | G.8 | Make invalid states unrepresentable | 416 | yes | yes | yes (line 416) | yes (line 416, quote exact) |
| G | G.9 | After changing an input, classify each old value by its effect | 449 | yes | yes | yes (line 449) | yes (line 449, quote exact) |
| F | F.1 | Use CSS and browser mechanisms for layout and animation instead of real-time JS calibration | 8 | yes | yes | yes (line 8) | yes (line 8, quote exact) |
| F | F.2 | Limit style recalculation to what the interaction changes | 67 | yes | yes | yes (line 67) | yes (line 67, quote exact) |
| B | B.1 | Drive plugin work from lifecycle events, not loops that poll Agent state | 8 | yes | yes | yes (line 8) | yes (line 8, quote exact) |
| B | B.2 | Register independent entries through a registry instead of listing them in one plugin's config | 86 | yes | yes | yes (line 86) | yes (line 86, quote exact) |
| P | P.1 | Describe a tool in its schema description, not in a system prompt section | 8 | yes | yes | yes (line 8) | yes (line 8, quote exact) |

**Rule-level mismatches: 0 / 14.** `core-systems.json` `sourceSha256` equals my independent hash of the pinned core-guidelines README (`c322cfab…`); section source hashes match §2 and the manifest; the core-systems.md per-section SHA lines match the independent section hashes; `core-systems.md` states "5 sections, 14 rules total" and lists D as no rules.

## 7. Runbook requirements validation (78 required runbooks)

`runbook-requirements.json` checked field-by-field:

| Check | Result |
|---|---|
| Top-level counts | `runbookCount: 78`; `requirements.length: 78`; `coreSystemRunbooks: 5`; `subsystemRunbooks: 73`; kinds in the array: 5 `core-system` + 73 `subsystem`. |
| Unique IDs | 78 `runbookId` values, 78 unique; no duplicates; no bad patterns. Core IDs `RB-DSH-CORE-G/F/B/D/P`; all 73 subsystem IDs equal `RB-DSH-SUB-` + page stem upper-cased with `-`→`_` (e.g. `RB-DSH-SUB-BOOT`, `RB-DSH-SUB-WEB_SERVER`, `RB-DSH-SUB-PERMISSION_PRESETS`). |
| Every Core System has one | 5/5; one per section G, F, B, D, P; `id` and `name` equal the section id/name. |
| Every subsystem has one | 73/73; in catalog order; exactly the 73 catalog pages; no extras. |
| Required source fields | All 78: `pinnedSource` equals the section `sourcePath` (core) or `docs/subsystems/<page>` (subsystem); `pinnedUrl` equals the pinned commit blob URL of that source; `sourceSha256` equals the independent section hash (5/5) or page hash (73/73). All 78 are non-null 64-hex. |
| Core rule coverage | G `requiredRuleIds` = G.1–G.9, count 9; F = F.1–F.2, count 2; B = B.1–B.2, count 2; D = `[]`, count 0; P = P.1, count 1. Union = all 14 rule IDs exactly. Every required rule ID exists in the 14-rule catalog. |
| Subsystem rule coverage | All 73: `requiredRuleIds: ["G.1","G.3"]`, `requiredRuleCount: 2`; both IDs exist; README explains these are the minimum and that the runbook must add every other rule the subsystem touches. |
| Names / owns | Core `name` = section name; subsystem `name` = page's first H1 (`pageTitle`); subsystem `owns` = catalog `owns` verbatim for all 73. |
| Required sections | All 78 have a non-empty `requiredSections` string; core and subsystem shapes are the six/seven-section requirements summarised in README §5. |
| Status | All 78 `status: "required-not-yet-authored"` (single distinct status). `authoredAtThisSlice: 0`; `note` and `limits` state the runbooks are not authored. No runbook artifacts exist: the audit directory contains only catalog/source/evidence/tools files, and a repo-wide search for `RB-DSH-` outside the audit directory found no files. README does **not** claim any runbook is authored (§Intro lines 12–16, §5, §10). |
| URL pinning | 272 GitHub blob/raw URL strings across the four JSON files; **0** lack the commit; **0** `/master/` or `/main/` URL refs. (The word "master" appears only as prose in notes/limits, not in URLs.) |

### 7.1 Owner FlowGate RB-0..RB-8 mapping (as recorded)

`runbook-requirements.json.flowgateReferenceRunbook` has 9 `steps` labels RB-0..RB-8, 9 `mappedToPinnedSources` keys RB-0..RB-8, and a note. Every cited `docs/...` file exists at the pin and every cited rule ID exists in the 14-rule catalog:

| Step | README-cited pinned source(s) | README-cited rule(s) | JSON mapping targets | Exist? | Catalog row / README line |
|---|---|---|---|---|---|
| RB-0 | `docs/subsystems/README.md`, `docs/core-guidelines/README.md` | G.1 | `docs/core-guidelines/general.md G.1`, `docs/subsystems/README.md` | yes (both) | index README (not a row); G.1 at general.md:8 |
| RB-1 | `docs/subsystems/boot.md` | — | `docs/subsystems/boot.md` | yes | row 1 / line 9 |
| RB-2 | `docs/subsystems/boot.md` | — | `docs/subsystems/boot.md` | yes | row 1 / line 9 |
| RB-3 | `docs/subsystems/scope.md`, `docs/subsystems/boot.md` | — | same | yes | row 5 / line 13; row 1 / line 9 |
| RB-4 | `docs/subsystems/boot.md` | — | `docs/subsystems/boot.md` | yes | row 1 / line 9 |
| RB-5 | `docs/subsystems/commands.md`, `docs/subsystems/approval.md` | G.2 | + `docs/core-guidelines/general.md G.2` | yes | row 12 / line 20; row 31 / line 39; G.2 at general.md:61 |
| RB-6 | `docs/subsystems/credentials.md`, `docs/subsystems/settings.md` | — | same | yes | row 20 / line 28; row 19 / line 27 |
| RB-7 | `docs/subsystems/persistence.md`, `docs/subsystems/boot.md` | — | same | yes | row 18 / line 26; row 1 / line 9 |
| RB-8 | `docs/core-guidelines/general.md` | G.1, G.3 | `docs/core-guidelines/general.md G.1`, `G.3` | yes | G.1 at general.md:8; G.3 at general.md:120 |

- Every one of the seven subsystem pages cited by the README RB table exists in the 73-row catalog at the exact row/line claimed: `boot.md` row 1 / line 9; `scope.md` row 5 / line 13; `commands.md` row 12 / line 20; `persistence.md` row 18 / line 26; `settings.md` row 19 / line 27; `credentials.md` row 20 / line 28; `approval.md` row 31 / line 39. All three rule IDs cited (G.1, G.2, G.3) are real.
- **Limits of this mapping check (see F-02 and §11):** the owner's original RB-0..RB-8 text / reference-pins list is not stored in the package or repo, and it is not available to this reviewer. I verified existence, commit pinning, catalog row/line claims, rule-ID existence, and README↔JSON internal consistency. I could not independently verify that these are the owner's exact reference-pins (said to be 9 files) or that the semantic page/rule mapping matches the owner's original wording. The README-cited core-guideline source for RB-0 (`docs/core-guidelines/README.md`) differs from the JSON target (`docs/core-guidelines/general.md G.1`); both exist at the pin and G.1 lives in general.md. All targets are pinned to the commit; no URL resolves to `master`.

## 8. README §1–§10 claim verification

### 8.1 Facts checked (all correct unless a finding is cited)

- **§1 (meaning):** five sections G/F/B/D/P as the Core Systems and 73 subsystem pages as indexed — confirmed by the pinned READMEs and directory listings. `docs/architecture.md` is context (snapshot hash matches; its "Core packages" table at line 49 is not counted); `docs/defensive-patterns/README.md` exists at the pin (HTTP 200) and is not one of the five sections. The sentence "Owner message replay of the core-guidelines README confirms the five sections and 14 rules" is not independently verifiable (owner message not in repo), but the pinned core-guidelines README itself lists the five sections and exactly 14 rule links (README lines 12–20, 22–23, 25–26, 29), so the claimed content is true. **F-01** applies to the quotation at lines 33–35.
- **§2 (snapshots):** 8 rows; every SHA-256 and line value matches my independent fetch and `source/manifest.json`. Snapshot files equal the independently fetched LF-normalized text exactly (all 8), and bytes/lines match too.
- **§3 (Core Systems table):** G/F/B/D/P names, README lines 11/21/24/27/28, rule counts 9/2/2/0/1, and every rule ID@line (G.1@8 … G.9@449, F.1@8, F.2@67, B.1@8, B.2@86, P.1@8, D none) match my independent parse. Notes: G.1's standard-format description matches the pinned text (Reason and Enforcement required; at least one of Example, bad/Example; optional Alternative/Exception/Note; lines 44–52); G.2/G.3/G.9 title content matches; the template/Callbacks exclusion is correct; rule IDs unique. **F-06** applies to "not numeric-sorted".
- **§4 (subsystem catalog):** count 73; lines 9–81; first `boot.md` row 1 / line 9; last `shared-texture.md` row 73 / line 81; first/last quoted owns strings match (wrapping aside); "Every page was fetched at the same commit: 73/73 HTTP 200" independently confirmed; "No omissions or additions" confirmed against both the README table and the directory listing at the pin; the new directory cross-check bullet (lines 98–105) is accurate: 222 = 73 English + 73 `.zh.md` + 73 `.i18n.yaml` + 3 README files; 18 = 5 English section pages + 5 translations + 5 metadata + 3 README files; the 73 English pages are set-equal to the 73 index rows. **F-03** applies to the orientation grouping paragraph (lines 113–122).
- **§5 (runbook requirements):** 78 required = 5 core + 73 subsystem; ID patterns and examples (`RB-DSH-SUB-BOOT`, `RB-DSH-SUB-WEB_SERVER`) correct; `required-not-yet-authored` for all 78; entry fields present; required shape list matches the builder strings and README summary; core-system/subsystem rule-coverage statements match the rule titles and counts. RB table: all cited pages/rules exist; row/line claims exact; `approval.md` is row 31 / line 39 and is not among the 9 files listed in the JSON reference-pins note. **F-02** applies to "preserved" (line 157), the "9 files" reference-pins claim (lines 174–176), and the RB-0 source difference between README and JSON.
- **§6 (method and reproduce):** builder path and inspect commands are correct; the builder never uses `master`; it is deterministic except `generatedAt` (verified in §9.2). Observed runtime here was 1.8 s, so the "~1–2 min" estimate is conservative, not wrong. Note: when snapshots already exist the builder reads them rather than re-fetching the 8 source files; it still fetches the 73 subsystem pages.
- **§7 (independent validation):** describes this review file and a separate `review/review-check.md`; at the time this file was written, `review/` did not exist before it and `review/review-check.md` was not present in the validated state. **F-04**.
- **§8 (artifact hashes):** all **8/8** claimed SHA-256 values equal the actual current files (see §9.1). Note the README is not self-hashed (normal).
- **§9 (findings):** "Pending reviewer return; add triage here…" is accurate at the moment of this return (this is the return). The historical working note about corrected wording could not be independently reconstructed; it describes a pre-review draft, not a claim about the current pins. §9 contains no other substantive claim; it awaits triage of F-01–F-06.
- **§10 (limits):** "0 authored" true; one-commit pin true; upstream master at pin time true at validation (12:14Z); package version 0.4.1-alpha.1 true (commit message and root `package.json`); installed runtime DSH 0.4.0-rc.1 true (`runtime.json` `desktopVersion`, desktop profile packages); upstream index authoritative and stale-on-newer-commit true; page bodies not reproduced true; Core Systems interpretation flagged; "reviewer should re-fetch independently" done. **F-05** applies to "Only the pinned README/core-guideline snapshots are stored" (the architecture snapshot is also stored, as §2 itself shows).

**Measurement convention (not a finding):** `lines` is `normalized.split('\n').length`, so a trailing newline contributes a final empty element: e.g. `docs/subsystems/README.md` has 83 newlines and is recorded as 84; `data-exchange.md` has 5 newlines and is recorded as 6 (5 printed text lines). The same convention is used by the independent check, the manifest, README §2, and the expected 84; all values agree. Readers should interpret the column as split-line count, not editor text-line count.

## 9. Artifact hash verification and determinism

### 9.1 README §8 hashes vs current files

| Artifact | §8 SHA-256 | Actual SHA-256 | Match |
|---|---|---|---|
| `subsystems.json` | `211a176ae9e0b9b4b17382337d3c5bac06cd6e72eb3e27c3100437a80081b7b9` | same | yes |
| `subsystems.md` | `dc6d1644e8f9756f2cdbd4620f966c8e24a001a7a2455d5fefd118757ebcd12b` | same | yes |
| `core-systems.json` | `c5b812754cb527971ffaa498c0922ec5590f374c8b268eddcb7c5833bde3812c` | same | yes |
| `core-systems.md` | `b4a49a4a075bdfc8267397f304615385082a5c30d5da9c8c7cbe296c45b5195f` | same | yes |
| `runbook-requirements.json` | `f6574c0f02c0797816019467a2687f48a1bdf3fa5aa328ea8f033170b973fb16` | same | yes |
| `source/manifest.json` | `bdbabce4e58025c9cfe471ad7fdfe15a34fd216f146c00403aa00dde24887499` | same | yes |
| `tools/build-catalog.mjs` | `ad2d790f1a685b884c7a8b6c7b7b498b9b700812ca1fea3ea5ffb1548c8b7733` | same | yes |
| `evidence/directory-listing-crosscheck.json` | `f4d76bfc5c5b4bfec00455649cf498d91efb8246d040fab305e4a3d09fc72035` | same | yes |

`source/manifest.json` itself: schema/repository/commit correct; 8 entries in order; every entry's `path`, `blobUrl`, `rawUrl`, `sha256`, `bytes`, `lines` equals my independent values. All 8 snapshot files equal the independently fetched upstream text exactly.

### 9.2 Determinism test (temp copy only; repo untouched)

- Copied the audit directory to `%T%\det\docs\audits\aios-dsh-subsystems-runbook-2026-12-31` and ran `node …\det\docs\audits\aios-dsh-subsystems-runbook-2026-12-31\tools\build-catalog.mjs`. Because the builder derives its root from its own location, every write stayed inside `%T%\det`.
- Run output: `subsystems: 73`, `pagesVerified: 73`, `failedPages: []`, `coreSystems: 5`, `rules: 14` (G 9, F 2, B 2, D 0, P 1), `runbooksRequired: 78`; elapsed 1.8 s; `generatedAt` 2026-12-31T12:13:33.066Z (repo artifacts: 2026-12-31T12:09:46.618Z).
- `subsystems.md` and `core-systems.md`: **byte-identical** (`dc6d1644…`, `b4a49a4a…`).
- `subsystems.json`, `core-systems.json`, `runbook-requirements.json`, `source/manifest.json`: **equal to the repo files after removing `generatedAt`** (recursive diff: no other difference; byte sizes identical). Rebuild hashes differ only because `generatedAt` changed (e.g. `subsystems.json` rebuilt `c44a6adb…` vs repo `211a176a…`).
- The repository catalog files were not rewritten by me; their mtimes/hashes remained as recorded in §0 (the only in-package changes during the window were the author's README/evidence updates at 12:12:56–12:12:59Z, which I detected and re-validated).

## 10. Findings

| ID | Severity | Location | Evidence | Required fix |
|---|---|---|---|---|
| **F-01** | **minor** | `README.md` §1 lines 33–35 (quotation) | The quoted sentence closes after "…a generated Cordis API section." but the pinned `docs/subsystems/README.md` line 5 continues: "…a generated **Cordis API** section carrying its service and event reference." The README silently drops "carrying its service and event reference" and the bold emphasis, with no ellipsis. | Mark the omission (e.g. "… API section …") or quote the full sentence verbatim. README-only; no hashed artifact changes. |
| **F-02** | **minor** | `README.md` §5 lines 157–158 ("preserved"), lines 174–176 ("reference pins list is a minimum (9 files)"), line 162 RB-0 row; `runbook-requirements.json` → `flowgateReferenceRunbook` (steps/mapping/note); builder lines 299–315 | (a) `flowgateReferenceRunbook` stores nine short step labels, `mappedToPinnedSources`, and a note only — not the owner's verbatim RB-0..RB-8 runbook text or the owner's reference-pins list. "Preserved" overstates what is stored; the "9 files" pins-list claim and the semantic page/rule mapping cannot be independently verified against the owner's primary message from the package (the owner text is not in the repo and was not available to this reviewer). (b) RB-0 is represented differently: the README table pins `docs/core-guidelines/README.md` (with G.1), while the JSON maps `docs/core-guidelines/general.md G.1`; both sources exist at the pin and G.1 is defined in general.md. Nothing is broken in existence/pinning/row-line terms: all 7 cited subsystem pages exist at the exact claimed rows/lines; rules G.1/G.2/G.3 exist; all targets are commit-pinned. | Either (i) store the owner's RB-0..RB-8 text and reference-pins list verbatim in the package (e.g. `evidence/` + README reference; then update §8 hash), or (ii) reword README/JSON to say the step labels and a source/rule mapping are recorded and that the mapping is author-derived, not a verbatim preservation; align RB-0's pinned source across README and JSON (general.md for G.1). If the JSON note is edited, regenerate and update the affected §8 hashes. |
| **F-03** | nit (optional) | `README.md` §4 lines 113–122 (orientation grouping) | The grouping repeats `read-aloud` (line 119 in the providers list and line 122 at the end). Even allowing the shorthand labels it uses (e.g. "LLM streaming"→`llm-streaming`, "search/query"→`session-query`+`session-search`, "goals"→`goal`, "sessions"→`session`), seven page topics are not represented: `token-meter`, `typert`, `commands`, `system-prompt`, `subagent`, `settings`, `credentials`. The paragraph itself says "for orientation … the table, not this grouping, is the list", and the authoritative table covers all 73 exactly, so this is not a completeness defect of the catalog. | Add the seven topics and drop the duplicate `read-aloud`, or state explicitly "illustrative, not exhaustive". Non-blocking. |
| **F-04** | nit (optional) | `README.md` §7 lines 196–200 | At validation time `review/` did not yet exist (this file is its first artifact) and `review/review-check.md`, described as "A separate review checker", was not present. The README's own sentence ("does not assert a verdict before those files exist") is accurate and §7 is prospective. | Create `review/review-check.md` as planned, or mark it "planned/not yet present". Non-blocking. |
| **F-05** | nit (optional) | `README.md` §10 lines 235–236 vs §2 line 58 and `source/manifest.json` | §10 says "Only the pinned README/core-guideline snapshots are stored", but `source/docs__architecture.md` is also stored and hashed (context only, as §2 and manifest correctly show). | Reword to "the pinned READMEs/core-guideline sections (plus `architecture.md` for context) are stored". |
| **F-06** | nit (optional) | `README.md` §3 line 78 | "G.1–G.9 as authored (`general.md` order, not numeric-sorted)": the authored order in `general.md` is G.1..G.9, identical to numeric order; "not numeric-sorted" describes the extraction method but can mislead a reader into expecting a different order. | Say "authored order (here G.1..G.9, which equals numeric order)". |

Severity summary: **blocking 0, major 0, minor 2 (F-01, F-02), nit 4 (F-03–F-06).** No finding is about the catalog data, counts, line numbers, page hashes/titles, Core System rules, runbook requirement fields, or artifact hashes — those all passed.

## 11. Limits and residual risks

1. **Owner RB primary text unavailable.** The owner's original FlowGate Setup Runbook (RB-0..RB-8) and its reference-pins list are not in the package or workspace; the mapping was validated only for target existence, commit pinning, exact catalog row/line claims, rule-ID existence and README↔JSON consistency. F-02 records the verifiability gap; the fix should capture the primary text.
2. **Page content not audited.** For each of the 73 pages I verified HTTP 200 at the pin, LF-normalized SHA-256, byte/line counts, and first-H1 title. I did not audit page bodies for accuracy, and the catalog does not reproduce them.
3. **Upstream index is authoritative for membership.** The 73-row completeness claim is proven against the pinned `docs/subsystems/README.md` table *and* against the pinned directory listing (73 English pages, set-equal, 0 missing/0 extra). Whether every upstream package/page should be called a "subsystem" is upstream's indexing decision, which the package correctly discloses.
4. **Point-in-time external data.** Raw/content/API fetches occurred 2026-12-31T12:11–12:15Z. GitHub returned HTTP 200 throughout with zero retries, but live network/API results are not immutable. "Master at pin time" was verified at 12:14Z (master HEAD = `c66d095`); it cannot prove what the branch head was at an earlier pin moment, though it is consistent with the pin message/date.
5. **Package mutability.** README/evidence changed mid-review (12:12:56–12:12:59Z); all checks were re-run after. The validated state is pinned by the hashes in §0. Any later edit to README/evidence invalidates the affected claim checks; any edit to a hashed artifact also invalidates §8/§9.1.
6. **`review/review-check.md` absent.** A separate checker artifact referenced by README §7 was not present at validation; this review makes no claim about it.
7. **No `flow_*` tools.** This daily desktop session has none; FlowGate stage/gate records, ledger and owner gates were not read, exercised or changed. The acknowledgment is an instruction; FlowGate's host guard/ledger/owner gates remain the enforcement layers and are outside this review's scope.
8. **Runtime version claim.** Verified from the installed `runtime.json` (`desktopVersion` 0.4.0-rc.1) and the desktop profile manifest's `0.4.0-rc.1` packages, not by launching a host or reading the asar payload.
9. **Determinism scope.** Tested once from a temp copy with successful network fetches; the builder's outputs are deterministic given the same snapshots and successful page responses. Error-path formatting (non-200 pages) was not exercised because all pages returned 200.

## 12. Reviewer attestation

- I am not the author and did not contribute to the catalog. I had no write access to, and did not write, any catalog JSON/Markdown, snapshot, manifest, builder, evidence, README, product code, or board record.
- The only repository file I created is this review (`docs/audits/aios-dsh-subsystems-runbook-2026-12-31/review/line-by-line-validation.md`), plus the `review/` directory needed to hold it.
- Every fetch, hash, count, row/line comparison, rule enumeration, requirement check, and determinism comparison reported above was actually executed in this session; nothing is inferred from the author's README or builder output. Where a thing could not be verified (owner RB primary text, page body accuracy, historical pin moment, a separate review-check artifact), I say so explicitly rather than claiming it.
- No secrets, credentials, or unrelated project data were accessed. Scratch files are confined to `C:\Users\jason\AppData\Local\Temp\dsh-Y3aGNy\t919-review`.
