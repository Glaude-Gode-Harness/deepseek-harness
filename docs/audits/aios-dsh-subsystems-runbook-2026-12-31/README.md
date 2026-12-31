# DeepSeek Harness Core Systems + subsystem catalog and runbook requirements — 2026-12-31

Task: **T-919** (P-22 / G-214). Owner demand (2026-12-31):

> The Core Systems define the runbook for developing in the Harness and the subsystems define
> the runbook for how to code the subsystems. So, for each Core System and each subsystem I
> require a runbook that follows best practices based on the relevant commit we are on. This is
> an artifact that will be required for all integrations where we are building on their open
> source repo. I need a complete list of the subsystems and it has to be validated by a reviewer
> as to its accuracy line by line.

This package delivers the **complete pinned list** of the DeepSeek Harness Core Systems (five
core-guideline sections, 14 rules) and subsystems (73 indexed pages), plus the **runbook
requirements** for all 78 required runbooks. The individual runbooks themselves are indexed as
`required-not-yet-authored`; this package does not claim they exist. Independent line-by-line
validation is recorded under `review/` (see §7).

**Pin:** `deepseek-ai/deepseek-harness` at commit **`c66d0951286d8351e85186dc50d660ae2703ba4c`**
(upstream `master` at pin time; DSH 0.4.1-alpha.1). Every source URL below is a
`blob/<commit>/...` or `raw.githubusercontent.com/.../<commit>/...` URL, never `master`.

---

## 1. What "Core Systems" and "subsystems" mean here

- **Core Systems** = the five sections of
  [`docs/core-guidelines/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/core-guidelines/README.md)
  at the pinned commit. These are the repository-wide rules for *how to write code in the
  Harness*, independent of what the code does:
  **G General**, **F Frontend**, **B Backend**, **D Data exchange**, **P Prompt**.
- **Subsystems** = the pages indexed by
  [`docs/subsystems/README.md`](https://github.com/deepseek-ai/deepseek-harness/blob/c66d0951286d8351e85186dc50d660ae2703ba4c/docs/subsystems/README.md)
  at the pinned commit: "One page per subsystem of the DeepSeek Harness: what it is, the data
  structures it moves, and — where a `ctx` service or event scope backs it — a generated
  **Cordis API** section carrying its service and event reference." Each page is the reference
  for one subsystem's vocabulary and wiring.
- `docs/architecture.md` is a behavior map (Cordis, profiles/bundles, launch, core packages,
  events, turn flow, session log, seams) used for context; it is **not** the subsystem index and
  is not counted in the 73. `docs/defensive-patterns/README.md` is the companion review-check
  catalog for known bug classes; it is not one of the five Core Systems.

Owner message replay of the core-guidelines README confirms the five sections and 14 rules;
the generated `core-systems.md` lists them verbatim with line anchors.

## 2. Pinned source snapshots

`source/manifest.json` records path, pinned blob/raw URL, SHA-256 (LF-normalized), bytes and
lines for each snapshot.

| Source | SHA-256 | Lines |
|---|---|---:|
| `docs/subsystems/README.md` | `5d73027a6daf7d990cbd5d6d95eca886916346e8786ce4a6d751a47b1dd099cf` | 84 |
| `docs/core-guidelines/README.md` | `c322cfab3402153abb292d114c1c35d5738adf9aade3fa69363616cfcf2499aa` | 48 |
| `docs/core-guidelines/general.md` | `70971cf3c51b7cc5a3f0b15ee5b34d1da28c47f6222cad029c9efb9f5b31712a` | 540 |
| `docs/core-guidelines/frontend.md` | `c72976f4916acaaf417999404edaf46c93dfe8527ff40d5744b337d5db8168d4` | 105 |
| `docs/core-guidelines/backend.md` | `982c3d6cd4eedc4df95e37cd842f0fc8be4d8a76d37132a4c5d4b053befdcaca` | 150 |
| `docs/core-guidelines/data-exchange.md` | `158774f304146c588eaf2d348a661f60eb6798adba16b73e01a32932e79af50f` | 6 |
| `docs/core-guidelines/prompt.md` | `c254f220d9ddb78dbab0e5ebf9d9a1f234ed75fb1ab40de4967ed82ba1fd9bcf` | 62 |
| `docs/architecture.md` (context only) | `5a772ebdb0782f81088333d165928005e2fa493cf28676763c747a47fc6d5349` | 173 |

## 3. Core Systems (5 sections, 14 rules)

Pinned source: `docs/core-guidelines/*.md` at `c66d0951286d8351e85186dc50d660ae2703ba4c`.
Generated: `core-systems.json` and `core-systems.md` (verbatim headings, rule IDs, line numbers,
pinned line URLs, file hashes).

| Section | Name | README line | Rules | Rule IDs (line in section file) |
|---|---|---:|---:|---|
| G | General | 11 | 9 | G.1@8, G.2@61, G.3@120, G.4@164, G.5@261, G.6@319, G.7@376, G.8@416, G.9@449 |
| F | Frontend | 21 | 2 | F.1@8, F.2@67 |
| B | Backend | 24 | 2 | B.1@8, B.2@86 |
| D | Data exchange | 27 | 0 | — (the pinned page states: "This section has no rules.") |
| P | Prompt | 28 | 1 | P.1@8 |

Notes:
- The G.1 format template heading `## G.9: <One imperative sentence>` inside G.1's example and
  the `## Callbacks` example heading are **not** rules; only H2 headings of the form
  `## <ID>: <title>` outside code fences count. This exclusion is why G has 9 rules, not 10.
- Reading order: G.1–G.9 as authored (`general.md` order); every rule ID is unique within the
  pinned commit.
- G.1 defines the standard rule format (Reason, Example bad, Example, Enforcement and optional
  headings); G.2 avoids callbacks in public interface parameters; G.3 requires a gate with every
  script-checkable rule; G.9 classifies old values after an input change. See `core-systems.md`
  for all titles verbatim.

## 4. Subsystem catalog (73 pages, all verified at the pinned commit)

Generated from the pinned `docs/subsystems/README.md` table:
`subsystems.json` (structured, all fields) and `subsystems.md` (human-readable, same content).

- **Count: 73** table rows, lines **9–81** of the pinned README (`| [page](link) | owns |`).
- **Every "Owns" cell is verbatim** from the pinned README; no row is summarized or invented.
- **Every page was fetched at the same commit**: **73/73 returned HTTP 200**. For each page
  `subsystems.json` records `path`, `blobUrl`, `rawUrl`, `pageHttpStatus`, `pageExists`,
  `pageSha256` (SHA-256 of LF-normalized raw text at that commit), `pageBytes`, `pageLines`,
  `pageTitle` (first H1) and `owns`.
- No omissions or additions: rows come only from the pinned README table. The "first" is
  `boot.md` (row 1, README line 9); the "last" is `shared-texture.md` (row 73, README line 81).
- **Directory cross-check at the pinned commit** (`evidence/directory-listing-crosscheck.json`):
  the GitHub contents listing of `docs/subsystems` at the commit has 222 files = **73 English
  subsystem pages** + 73 `.zh.md` translations + 73 `.i18n.yaml` metadata + 3 README files
  (`README.md`, `README.zh.md`, `README.i18n.yaml`). The 73 English pages match the 73 index rows
  exactly (0 missing from the index, 0 extra in the index). The `docs/core-guidelines` listing
  has exactly the 5 English section pages (`backend.md`, `data-exchange.md`, `frontend.md`,
  `general.md`, `prompt.md`) plus README/translations/metadata. Translations and i18n metadata
  are not counted as separate subsystems.
- The index is upstream's; this catalog does not independently decide that every package is a
  subsystem, nor does it hide any row.

First/last examples (full list in `subsystems.md`): `boot.md` — "Current-profile plugin
management and launcher reload coordination"; `shared-texture.md` — "Abstract Host
shared-texture service, Client bridge plugin, and renderer bridge types".

The 73-row table is the list; no thematic grouping is authoritative. `subsystems.md` prints all
73 rows with their verbatim "Owns" text, README line and page SHA-256.

## 5. Runbook requirements (78 required runbooks)

`runbook-requirements.json` is the machine-readable requirement index; **78 required runbooks**:

| Kind | Count | Runbook ID pattern | Normative source |
|---|---:|---|---|
| Core System runbook | 5 | `RB-DSH-CORE-<G\|F\|B\|D\|P>` | the pinned core-guideline section + every rule ID in it |
| Subsystem runbook | 73 | `RB-DSH-SUB-<PAGE>` (e.g. `RB-DSH-SUB-BOOT`, `RB-DSH-SUB-WEB_SERVER`) | the pinned subsystem page + applicable core rule IDs |

Status at this slice: **`required-not-yet-authored` for all 78**. This package is the complete
list + requirements; it does not fabricate runbooks. Each entry carries `runbookId`, `kind`,
`id`, `name`, `pinnedSource`, `pinnedUrl`, `sourceSha256`, `requiredRuleIds`, `requiredSections`.

Required shape (from the owner-provided FlowGate Setup Runbook RB-0..RB-8, which is the reference
example):

1. Scope and applicability at the pinned commit; 2. normative sources with commit-pinned URLs
and rule IDs; 3. procedure/behavior with reason, compliant/bad example or concrete check, and
enforcement/gate (G.1, G.3); 4. required gates/tests and exact commands; 5. deviation record
format (cite the rule ID or subsystem clause that does not apply and why — RB-8); 6. limits and
unverified items.

Core System runbooks must cover **every rule** in the section (G: 9, F: 2, B: 2, D: 0 (state the
section has no rules; no runbook rule content can be invented), P: 1) with the rule ID and
reason. Subsystem runbooks must cite the pinned subsystem page for vocabulary/wiring and every
core rule ID the subsystem actually touches (at minimum the G.1 format and G.3 gate rules; a
runbook that touches callbacks must cite G.2, a UI/animation change F.1/F.2, lifecycle-event
work B.1, registry work B.2, tool descriptions P.1, external data G.7, state G.4/G.8/G.9 as
applicable). RB-0 applies to every runbook: pin the normative sources to a commit; a citation
that resolves to `master` without a pin is rejected.

### Owner FlowGate Setup Runbook mapped to pinned sources

The owner-provided FlowGate Setup Runbook (Scope/normative sources, RB-0..RB-8, Reference pins)
is transcribed in `owner-provided-flowgate-setup-runbook.md` (SHA-256
`b73ac73f98e41e7e1f8ea4812cc481c44be4991ac0ecd0159e3ddf5db8fb74f3`). The received chat message
displayed the code-block language labels (`text`, `bash`) as bare lines without fence markers;
the original fenced code blocks are restored around those blocks. Prose, steps, sources and
the Reference pins list are otherwise as supplied. `runbook-requirements.json` →
`flowgateReferenceRunbook` stores the step index, the 9-file reference pins list, the source
file SHA-256 and the author-derived mapping below. Its source citations resolve to:

| Step | Pinned source(s) | Core rule ID(s) |
|---|---|---|
| RB-0 Pin normative sources | `docs/core-guidelines/README.md`, `docs/core-guidelines/general.md`, `docs/subsystems/README.md` | G.1 (rule format; citation discipline) |
| RB-1 Create isolated profile | `docs/subsystems/boot.md` | — |
| RB-2 Install FlowGate into profile | `docs/subsystems/boot.md` | — |
| RB-3 Verify composition/registration | `docs/subsystems/scope.md`, `docs/subsystems/boot.md` | — |
| RB-4 Start isolated host | `docs/subsystems/boot.md` | — |
| RB-5 Initialize via authorized seam | `docs/subsystems/commands.md`, `docs/subsystems/approval.md` | G.2 (explicit, serializable interfaces over ad hoc side channels) |
| RB-6 Settings and credentials | `docs/subsystems/credentials.md`, `docs/subsystems/settings.md` | — |
| RB-7 Recovery and safe mode | `docs/subsystems/persistence.md`, `docs/subsystems/boot.md` | — |
| RB-8 Record deviations with a rule ID | `docs/core-guidelines/general.md` | G.1, G.3 |

All cited pages exist in the 73-row catalog: `boot.md` row 1, `scope.md` row 5,
`commands.md` row 12, `persistence.md` row 18, `settings.md` row 19, `credentials.md` row 20,
`approval.md` row 31 (README lines 9, 13, 20, 26, 27, 28, 39 respectively). The FlowGate
reference pins list is a minimum (9 files), not the full subsystem set; RB-5 cites
`approval.md`, which is not in that list but is in the catalog. The owner's runbook is a
DSH-contract-aligned **integration** runbook; the complete per-Core/System catalog above is
broader (73 subsystems + 5 Core Systems).

## 6. Method and reproduce

```powershell
# Rebuild from pinned commit (fetches 73 subsystem pages at the pin; ~1-2 min)
node docs/audits/aios-dsh-subsystems-runbook-2026-12-31/tools/build-catalog.mjs

# Inspect outputs
node -e "const j=require('./docs/audits/aios-dsh-subsystems-runbook-2026-12-31/subsystems.json'); console.log(j.rowCount,j.pagesVerified,j.pagesFailed)"
node -e "const j=require('./docs/audits/aios-dsh-subsystems-runbook-2026-12-31/core-systems.json'); console.log(j.sectionCount,j.ruleCount)"
```

The builder requires network access to `raw.githubusercontent.com` at the pinned commit; it never
calls `master`. It is deterministic except `generatedAt`.

## 7. Independent validation

Reviewer (not the author): `review/line-by-line-validation.md` — round 1 returned `changes`
with **127/127 data checks passed, 0 data mismatches**, and README/package findings F-01..F-06
(quote truncation; owner runbook not stored verbatim; orientation grouping nits; review-check
not yet present; architecture snapshot not acknowledged; "not numeric-sorted" wording). The
README and owner-runbook preservation were corrected and the catalog rebuilt. Round 2
(`review/line-by-line-confirmation-r2.md`) confirmed the catalog data again (64/64 checks,
fresh re-fetch) and returned `changes` for two owner-runbook wording residuals (F-R2-01: the
owner file claimed fences were preserved while the received message had bare `text`/`bash`
labels; F-R2-02: a stale JSON note). Both were fixed: fenced code blocks restored with an
explicit transcription caveat, JSON note corrected, catalog regenerated, hashes refreshed.
Round 3 (`review/line-by-line-confirmation-r3.md`) returned **`pass`** — 35/35 checks, F-R2-01
and F-R2-02 closed, 73/73 rows + 14/14 rules + 78/78 requirements unchanged; the reviewer
confirmed 11 well-formed fenced blocks, the transcription caveat, the corrected JSON note,
9/9 §8 hashes and determinism. A separate review checker (`review/review-check.md`, SHA-256
`d19ea8373c74dcf1db29fcb95d5d9b91efa3c3543f6a49187378721786a7aac2`):
verdict **`pass`** — independently re-fetched 8 sources + 73 pages at the pin (73/73 HTTP 200),
ran 398 scripted checks with 0 failures (73/73 rows, 5 sections, 14 rules, 78 requirements,
9/9 hashes, directory cross-check, determinism), confirmed the reviewer was independent and
that the 73-row line-by-line table is real; no blocking/major/minor findings, only three
non-blocking observations (final README status-only change after r3, two narrative nits).
Findings and resolutions are tracked in §9.

Watchdog review artifacts: r1 `ra-mybjvl3q-6b2bb798`, r2 `ra-mybjvl49-c94dc115`,
r3 `ra-mybjvl4p-81b4bb31`, review-check `ra-mybjvl55-ca483861`.

## 8. Artifact hashes

| Artifact | SHA-256 |
|---|---|
| `subsystems.json` | `6c25f758218adec3e86b0d297dc8c354519bc897553da9b3f81482fbf1412858` |
| `subsystems.md` | `dc6d1644e8f9756f2cdbd4620f966c8e24a001a7a2455d5fefd118757ebcd12b` |
| `core-systems.json` | `d84ba4140f8d83d908ac8ca4addebb81ba20092b28d29bba63f1ec6846e6c3a3` |
| `core-systems.md` | `b4a49a4a075bdfc8267397f304615385082a5c30d5da9c8c7cbe296c45b5195f` |
| `runbook-requirements.json` | `e87ac900690e6d42ac50c22ad0b2e09a718b6bb6222f267cac0f1e3fd50e92a7` |
| `source/manifest.json` | `b007bc99b659a0275eb2a4094c72f506f3312832251fcbbc19d180ce7062ce63` |
| `tools/build-catalog.mjs` | `60bb2ae817bb9c5cef3950734724776c7db90a4facb36f651b33be6883f8c87f` |
| `owner-provided-flowgate-setup-runbook.md` | `b73ac73f98e41e7e1f8ea4812cc481c44be4991ac0ecd0159e3ddf5db8fb74f3` |
| `evidence/directory-listing-crosscheck.json` | `f4d76bfc5c5b4bfec00455649cf498d91efb8246d040fab305e4a3d09fc72035` |

## 9. Findings from validation

Round 1 reviewer findings (`review/line-by-line-validation.md`) and resolution:

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| F-01 | minor | §1 quote stopped after "Cordis API section." and omitted "carrying its service and event reference." | Quote completed verbatim. |
| F-02 | minor | Owner FlowGate runbook described as "preserved" but only step labels/mapping were in JSON; RB-0 mapping mismatch. | Full owner runbook text transcribed in `owner-provided-flowgate-setup-runbook.md` with fenced code blocks restored from the bare `text`/`bash` labels in the received message (hash in §8); `flowgateReferenceRunbook` records sourceFile, sourceSha256, referencePins (9 files) and a transcription note; RB-0 maps to core-guidelines README + general.md G.1 + subsystems README. |
| F-03 | nit | Orientation grouping duplicated `read-aloud` and omitted 7 topics. | Grouping paragraph removed; the 73-row table is stated as the list. |
| F-04 | nit | §7 cited review-check.md before it existed. | §7 now states round-1 status and that the review-check is produced after confirmation; updated when it exists. |
| F-05 | nit | §10 said only README/core-guideline snapshots stored, but architecture.md is also stored. | §10 now says README/core-guideline/architecture snapshots are stored. |
| F-06 | nit | §3 said "not numeric-sorted" although authored order is numeric. | Wording removed. |
| F-R2-01 | minor | Owner runbook claimed fences preserved/verbatim, but had bare `text`/`bash` labels and no fence markers. | Fenced code blocks restored around all 11 code blocks; title/note/README/JSON now say **transcribed from owner message** with the fence restoration caveat; file hash updated in §8. |
| F-R2-02 | nit | `runbook-requirements.json` top-level `note` still said RB-0..RB-8 is "below". | Reworded to point to `owner-provided-flowgate-setup-runbook.md` and `sourceFile`; regenerated and hash updated. |
| Round 3 | — | Confirmation after F-R2 fixes. | Reviewer verdict **pass**; 35/35 checks, 73/73 rows, 14/14 rules, 78/78 requirements, 9/9 hashes, determinism. See `review/line-by-line-confirmation-r3.md` (SHA-256 `3895c288dbdc829ab17941b540deda738b0e6a39ae39891a571a47ef743784cb`). |
| Review-check | — | Independent check of the review chain and final catalog. | Verdict **pass**; 398/398 scripted checks, 0 failed. O-1: final README differs from r3-validated copy only in status text/§9 Round 3 row and checker independently verified current README; N-1/N-2 narrative wording nits only. See `review/review-check.md` (SHA-256 `d19ea8373c74dcf1db29fcb95d5d9b91efa3c3543f6a49187378721786a7aac2`). |

All 73 subsystem rows, 5 sections, 14 rules, 78 requirements and all fetched page hashes were
validated independently with zero data mismatches; no catalog data was changed by these fixes
(only README wording, the owner-runbook file and the mapping/source hash metadata; JSON
`generatedAt` and hashes were regenerated).

## 10. Limits (honest)

- **Catalog + requirements, not 78 authored runbooks.** 78 runbooks are required and indexed;
  0 are authored in this slice. This satisfies the "complete list of subsystems" gate, not the
  full runbook-authoring program.
- **One commit only.** Everything is pinned to `c66d0951286d8351e85186dc50d660ae2703ba4c`
  (upstream `master` at pin time, package version 0.4.1-alpha.1 in the commit message). A
  different integration commit requires re-pinning and re-validation; the installed runtime in
  this workspace is still DSH 0.4.0-rc.1.
- **Upstream index is authoritative for the list.** The 73 rows are exactly what
  `docs/subsystems/README.md` indexes at the pin. If upstream adds/removes a page after the pin,
  this catalog is correct for the pin and stale for the newer commit.
- **Page content not reproduced.** Only the pinned README, core-guideline and architecture
  snapshots (`source/`) are stored; subsystem page bodies are verified by HTTP 200 + SHA-256 +
  H1 title, not embedded.
- **Core Systems interpretation.** This package treats the five core-guideline sections as the
  Core Systems, per the owner's pasted message and `docs/core-guidelines/README.md`. If the owner
  also wants the `docs/architecture.md` "Core packages" table as separate Core Systems, that is
  an additional source and would add rows — flagged, not silently included.
- **Rate/network.** Page verification happened at build time via `raw.githubusercontent.com`
  at the pinned commit; a reviewer should re-fetch independently.
