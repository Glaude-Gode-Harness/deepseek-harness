# AI OS Plugin Distribution — Bundle Manifest Gate and Unified Plugin Repository — implementation plan

**Status:** `in_review`
**Date:** 2026-12-29 (America/Los_Angeles; 2026-12-29 UTC)
**Owner / final acceptor:** Jason Trindade. Only the human marks done.
**Author / planner:** `lead`, DSH session `session-b6fac82c-6dce-4433-bde1-ae58b046916b` — authored this revision.
**Board:** P-22 · goal **G-192** · task **T-836** (authoring/review, board status review) · build task **T-837** (in_progress; only the owner marks done).
**Companion manifest:** [`plans/aios-plugin-distribution.manifest.json`](aios-plugin-distribution.manifest.json). Gate: `npm run plan:check`.
**Related decisions:** owner direction of 2026-12-29 recorded in `research/aios-plugin-distribution/owner-direction-2026-12-29.md`; this plan fixes the Phase 1 gate and packaging slice and does not authorize Phase 2 migration.
**Security hold:** active security hold T-792/T-800 — no deployment, publish, install, profile edit or repository migration; this slice only writes gate/spec/test code and repository documentation after independent plan review passes.
**Environment / versions:** running DSH `0.4.0-rc.1`; Node.js `v24.6.0`; repository `@local/dsh-aios-desktop-native@0.1.0`; reference `dsh-bundles` clone at `acac3e77d723a812a0654bac5dc36ae05e5c003d`. **No secret value is read, written, printed or stored by this plan.**

---

## 1. Problem & intent

AI OS bundles are currently hand-packaged across several repositories and are marketed as a future bundle-and-sell product. A bundle can install yet stay inactive when it omits `dsh.bundle.patch`; every locally inspected bundle currently omits an explicit `engines.dsh`; and the current desktop bundle and three examples omit `meta.detail` and `docs/DETAIL.md`. The local inventory also shows missing locale metadata, missing icons, incomplete `files` arrays, absent README/licence files and a dirty reference clone whose working-tree package version diverges from its committed market index.

This slice makes the first product-grade packaging gate real **inside the current repository** before any repository consolidation or publishing: a deterministic read-only inventory, a fail-closed bundle/package gate, a reusable format-1 registry validator/parity gate, and the packaging fixes for the root bundle and its three examples. The unified `ai-os-plugins` repository, one official registry index, and the staged migration are specified here as a gated Phase 2 blueprint; they are not implemented, and no target-repository file is claimed in this plan's `fileStructure`.

## 2. Current boundary (facts)

> Facts in this section describe the pre-implementation boundary at baseline commit `4944dbf` unless marked as delivered. The implemented and verified post-Phase-1 state is recorded in §13, §17 and §22.

- The current workspace root is `@local/dsh-aios-desktop-native@0.1.0`, `private: true`, MIT, with `dsh.bundle.patch: "./cordis.patch.yml"`, `files` including `docs`, `locale/*.json` and `icon.svg`, and an icon of 935 bytes. It has no `engines.dsh`, no `meta.detail` and no `docs/DETAIL.md` — source: `package.json`, `locale/en.json`; cited by C-05, which is a **baseline-before record** and is not expected to match the post-implementation run; [PROV: `CAP-CURRENT-BUNDLE-GAPS`].
- `scripts/verify.mjs` currently asserts that `meta.detail` is absent; that assertion must become a positive packaging check when this plan is implemented — source: `scripts/verify.mjs`; [PROV: `CAP-CURRENT-BUNDLE-GAPS`].
- All three example bundles (`examples/will-run`, `examples/pulsegrid`, `examples/hello-desktop-app`) declare `dsh.bundle.patch` and icons, but none declares `engines.dsh`, `meta.detail` or `docs/DETAIL.md`. `pulsegrid` and `hello-desktop-app` omit `docs` from `files`; `hello-desktop-app` omits locale from `files` and has no README — source: `research/aios-plugin-distribution/inventory-baseline.json`; [PROV: `CAP-CURRENT-BUNDLE-GAPS`].
- Open Chat is currently an app inside the root `client.js` bundle (app id `open-chat`, tabs Chat, Trajectory, Statistics, Reasoning and Container), not a standalone package. "Migrate Open Chat first" therefore means extraction and a shared client/kernel boundary, not a directory move — source: `research/aios-plugin-distribution/01-landscape.md`; [PROV: `CAP-CURRENT-BUNDLE-GAPS`].
- **Baseline inventory (pre-implementation; superseded by the delivered audit):** the local baseline contained 17 bundle candidates across 13 repository records and 6 recorded gaps. Several named repositories were absent or empty and the public page for the named `ai-os-merge-docs` repository returned 404 in the session — source: `research/aios-plugin-distribution/inventory-baseline.json`; C-06; [PROV: `CAP-INVENTORY-BASELINE`]. Under the owner-approved split scope (`docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`), the delivered audit scans 6 primary bundle sources as point-in-time working-tree snapshots and verifies 16 reference-only pins from the frozen reference cache (16/16), producing 63 classified items with 0 blocking findings. `COMPLETE` / `ELIGIBLE_FOR_OWNER_REVIEW` is emitted only together with the declared coverage gaps (`GAP-REFERENCE-PIN-ONLY`, `GAP-PRIMARY-SNAPSHOT`, `GAP-ALIASES-NOT-SCANNED`, `GAP-PHASE2-OWNER`) in `docs/audits/aios-plugin-inventory-2026-12-29.json`; no clean-checkout or fleet-wide complete inventory is claimed beyond those gaps. OQ-05 is reconciled as owner-scoped for Phase 1 in `research/aios-plugin-distribution/open-questions.json` (Phase 2 inventory and licence decisions remain owner-gated).
- No local package declares an `engines.dsh` range; only three market-index entries carry the old range `>=0.2.2-rc.3 <0.3.0`, which the running `0.4.0-rc.1` does not satisfy — source: `research/aios-plugin-distribution/inventory-baseline.json`; pinned DSH contract §2; [PROV: `CAP-ENGINES`, `CAP-INVENTORY-BASELINE`].
- The `dsh-bundles` reference uses one `market/index.json` in official format 1 with npm sources and states that the index is the single source for the published version. At the pinned commit both the committed Plugin Monitor package and the index list `0.2.0`; only the dirty working tree changes the package to `0.2.1`. This is a working-tree finding, not committed drift at the pin. The index also carries nonstandard npm `name`/`version` fields that the installed parser drops — source: `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md`; [PROV: `CAP-REGISTRY-PATTERN`, `FLD-MARKET-SOURCE`].
- The current repository has no `market/index.json`, no target `ai-os-plugins` checkout, no `dsh.profile` bundle declaration and no tracked commits (unborn master). The workspace is therefore the safe place to build and test the gate, not evidence that target-repository work is ready — source: `research/aios-plugin-distribution/inventory-baseline.json`; C-01; [PROV: `CAP-INVENTORY-BASELINE`].
- **Historical baseline pin on an unborn repository (superseded by commit `4944dbf`; the original 417-entry capture is preserved separately at `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json`):** `master` has no commits and therefore no HEAD commit SHA. [`research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json`](research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json) is the **historical baseline-before content manifest**: sorted repository-relative POSIX paths plus SHA-256 for every git-visible file in the current tree (excluding `.git`, ignored files, and the manifest itself). **Path keys are repository-relative only** — no absolute host paths, drive letters, UNC/home prefixes, backslashes, or `..` segments. `.review/` is git-visible and therefore included; because the repository security scanner excludes `.review/`, the B-01/B-12 sanitizer rule applies to the manifest's path keys as well, and the manifest must be checked explicitly for absolute-path leakage. This historical content manifest was the baseline pin for formal review in place of a commit; it is not the current commit pin. The commit pin is now `4944dbf`, and the canonical 424-path commit manifest is `research/aios-plugin-distribution/baseline-tree-manifest.json`. C-05 is a baseline-before observation and will legitimately differ after T-837 changes the root manifest.

Runtime enforcement and AI OS product policy are deliberately separate:

- **Runtime-enforced by installed DSH 0.4.0-rc.1:** a bundle must declare `dsh.bundle.patch`; an explicit `engines.dsh` range alone decides compatibility; declared `meta.detail` must resolve inside the package and stays invalid rather than falling back to README; detail is bounded at 1,048,576 bytes; package icons are bounded at 262,144 bytes; format-1 index sources are only `npm` or `git` with lowercase 40-hex commits; no `dist-tags` field exists; direct index fetch requires 2xx, rejects redirects and is capped at 128 MiB — source: pinned DSH contract §§1–4; [PROV: `CAP-BUNDLE-PATCH`, `CAP-ENGINES`, `CAP-META-DETAIL`, `CAP-MARKET-INDEX`].
- **AI OS policy added by our gate (not enforced by the installed runtime):** explicit `engines.dsh` containing the running version; explicit `meta.title`, `meta.description`, `meta.detail` and packaged `docs/DETAIL.md` for shipping bundles; required packaged icon for shipping bundles; `files`/packed-content verification; reserved-scope and publish-name checks; dependency-delivery minimisation; package↔registry parity; git source commit equal to the last commit changing the bundle path; README must not restate published versions — source: pinned DSH contract §5, pinned pattern; [PROV: `CAP-PACKAGING-POLICY`, `CAP-REGISTRY-PATTERN`].

## 3. Scope and non-goals

### In scope (this slice, after independent plan review passes)

1. Read-only deterministic inventory/classification tooling and a baseline audit. It accepts runtime-supplied repository roots, writes only repository-relative labels in outputs, and explicitly records unavailable repositories rather than guessing.
2. A fail-closed bundle manifest gate for package identity, `dsh.bundle.patch`, `engines.dsh`, locale `meta`, detail docs, icons, `files` and packed-content coverage, naming/publish identity and dependency delivery.
3. Packaging fixes for the root bundle and all three example bundles so the current repository passes the local gate. No published identity or release is created.
4. A reusable official format-1 registry schema/validator with package↔registry parity, source and commit-pin policy, icon/size rules and a no-hand-edit generator policy for Phase 2.
5. Schema-first contracts and a local, rebuildable SQLite ledger used only as a derived cache for inventory/gate evidence, with migration and rollback proof.
6. Positive/negative tests and integration into `npm run check`.
7. The concrete Phase 2 target-repository blueprint, ship/hold matrix, owner-directed pilot order (Open Chat, then Will Run, then system plugins), clean-profile verification design, rollback and owner decisions recorded in this plan, with no Phase 2 files claimed in `fileStructure`.

### Explicitly out of scope (do not build here)

- Creating `ai-os-plugins`, moving or copying bundle directories into it, creating branches/remotes, or migrating the current workspace repository.
- Publishing to npm, publishing a market index, deploying a service, installing a bundle into a live profile, editing a DSH profile, or requesting credentials for publication.
- Changing `index.js`, `client.js`, Open Chat app behaviour, shell/kernel boundaries or the Container tab. Extracting Open Chat is a Phase 2 product/code change requiring its own reviewed plan.
- Changing the canonical `dsh-bundles` repository or importing its code. It is pinned as a pattern reference only.
- Claiming a complete inventory for repositories that are not available locally.
- Broader board, memory or knowledge-graph parity audits. This plan covers plugin distribution only; it does not claim that separate parity work is complete.

## 4. Requirements (testable)

Each requirement is gate-enforced unless stated. "MUST" is normative.

- **REQ-001 (Read-only deterministic inventory).** `scripts/plugin-inventory.mjs` MUST read the versioned `settings/plugin-inventory-scope.json` (or an explicit `--scope` file) enumerating every named repository and accepted local-label hints; scan runtime-supplied repository roots without writing to them, network access, installs or clones; sort output deterministically; record repository label, commit and dirty state; and classify every discovered bundle, plain Cordis package, skill, app, harness/governance item, reference and archive into the closed schema enums with an evidence path. **Unborn-HEAD behavior (defined classification):** when a scanned git repository has an unborn HEAD (no commits yet), the repository summary MUST classify it as **`scanned`**, **`uncommitted`**, **`commit: null`**, and **not `unavailable`**; each item record MUST use `sourceCommit: null` with an explicit `unborn HEAD (no commits)` marker in `notes`. Dirty state MUST be derived from the worktree. The inventory MUST NOT invent a commit SHA, mark the repository unavailable, or silently claim a committed pin. Emitted inventory records MUST validate against the inventory-record schema. Before writing evidence it MUST reject host absolute paths, UNC/home paths and secret-shaped values, and tests MUST inspect the generated audit files explicitly because the repository security scanner excludes `docs/audits/`. [PROV: `CAP-INVENTORY-BASELINE`, `DEC-PHASE2-GATE`]
- **REQ-002 (Inventory completeness and migration stop).** The inventory MUST report every repository in the owner-approved split scope file in one of the defined states: primary bundle sources are scanned (commit or explicit `uncommitted`), owner-dispositioned `out-of-scope`, or `unavailable` with a reason; reference-only repositories are `pinned-reference` only after computed reference-cache verification, or `reference-unpinned`/`reference-unverified` with a blocking finding. **Unborn-HEAD behavior (defined classification):** a primary repository with an unborn HEAD is **`scanned`** and **`uncommitted`** with **`commit: null`** and is **not `unavailable`**; its items use `sourceCommit: null` with the explicit `unborn HEAD (no commits)` marker. It is not treated as missing/empty/unavailable, and the baseline content manifest is the local pin substitute, not a commit pin. A missing/empty/unconfirmed primary repository MUST produce a blocking finding unless the owner-approved scope records an explicit `out-of-scope` disposition with decisionRef and rationale; an unverified reference-only pin MUST produce a blocking finding. `COMPLETE` / `ELIGIBLE_FOR_OWNER_REVIEW` MUST NOT be emitted unless the audit declares its coverage gaps (`GAP-REFERENCE-PIN-ONLY`, `GAP-PRIMARY-SNAPSHOT`, `GAP-ALIASES-NOT-SCANNED`, `GAP-PHASE2-OWNER`). Phase 2 migration MUST remain HOLD until every targeted repository/item is classified, the owner-approved scope is recorded and the owner-gated Phase 2 decisions are resolved. Missing, malformed or absent scope input MUST fail closed. The split scope, pin-only references and declared gaps are the owner-approved reading of this requirement recorded in `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`; no requirement is silently waived. [PROV: `CAP-INVENTORY-BASELINE`, `DEC-PHASE2-GATE`]
- **REQ-003 (Bundle identity, exports and engine compatibility).** `scripts/bundle-manifest-gate.mjs` MUST require a non-empty `dsh.bundle.patch` declaration whose referenced patch files exist and are non-empty; a locale export (`exports["./locale/*.json"]`) that reaches the packaged locale files; and an explicit valid SemVer `engines.dsh` range `>=0.4.0-rc.1 <0.5.0-0` that accepts the running DSH version (`0.4.0-rc.1`), accepts compatible 0.4.x versions, and rejects every 0.5.0 prerelease. The explicit upper bound is deliberate: DSH matches with `includePrerelease: true`, under which `<0.5.0` admits `0.5.0-rc.1`; node-semver's default mode may reject that prerelease, but the range must be safe in both modes and in caret-expanding parsers. It MUST reject absent, empty, invalid or `workspace:` ranges, and MUST NOT accept profile declarations or exemptions as a substitute. [PROV: `CAP-BUNDLE-PATCH`, `CAP-ENGINES`; C-12]
- **REQ-004 (Locale metadata, reachable locale export and detail document).** The gate MUST require explicit non-empty `meta.title` and `meta.description` in `locale/en.json`; an `exports["./locale/*.json"]` entry that actually resolves the packaged locale files; a valid package-relative `meta.detail` ending `.md`/`.markdown`; an existing detail file inside the package; a detail size of at most 1,048,576 bytes; and the detail file in the packed package. It MUST NOT accept a locale file that is merely present in `files` but unreachable through `exports`, because runtime metadata would silently fall back. A declared but missing/invalid detail MUST fail rather than fall back to README. The detail document MUST NOT contain external hyperlinks or external image URLs; every image reference must be package-relative and inside the package, at most one feature image may be referenced, each referenced image must be packaged and at most 5 MiB, and any http(s) link or image URL MUST fail. No split-detail mechanism is in scope: exceeding 1 MiB fails, and reducing content is the only remedy. Promotional-tone prose is a content-review rule, not a reliable regex gate; content review covers it while the gate mechanically enforces links, images, size and path containment. [PROV: `CAP-META-DETAIL`, `CAP-PACKAGING-POLICY`]
- **REQ-005 (Icon).** For shipping bundles the gate MUST require a manifest `icon` path or, when no manifest icon is present, a reachable `exports["./icon"]` entry; the icon MUST resolve inside the package after symlink realpath checking, use `.svg`, `.png`, `.jpg`, `.jpeg` or `.webp`, be at most 262,144 bytes, and be present in the packed package. [PROV: `CAP-META-DETAIL`, `CAP-PACKAGING-POLICY`]
- **REQ-006 (Files and packed content).** The gate MUST verify that every declared runtime entry, `cordis.patch.yml`, locale file, detail document, icon and README (when required) is present in the packed file list produced by a no-install, script-disabled dry-run pack, and MUST fail on a pack error, empty file list or missing required path. The gate MUST NOT rely on the runtime reading the npm `files` array. [PROV: `CAP-META-DETAIL`, `CAP-PACKAGING-POLICY`]
- **REQ-007 (Name, publish identity and dependency delivery).** The gate MUST validate npm-valid package names/versions and unique names among shipping bundles, reject reserved official runtime scopes, and in `--publish` mode reject `@local` names, `private: true`, missing README/licence, unpackaged runtime dependencies and any runtime dependency not explicitly listed in `bundleDependencies`/`bundledDependencies`. Local mode MAY pass a `@local` private package but MUST emit a non-publishable warning; it MUST NOT claim publish readiness. Host-provided peers remain external; dev dependencies are ignored. [PROV: `FLD-MANIFEST-NAME`, `CAP-PACKAGING-POLICY`]
- **REQ-008 (Official format-1 registry validation).** `scripts/plugin-registry-check.mjs` MUST validate a supplied index against the format-1 schema and AI OS product policy: required `format: 1`, title and a non-empty plugin list (the installed parser also accepts an empty array; the non-empty rule is AI OS product policy); unique npm-valid names; exact SemVer versions; Unix-second `publishTimestamp`; only `npm` and `git` sources; npm source shape `{type:"npm", registry?}` with no required or authoritative source name/version (plugin `name` and version entry `version` are the parity keys); canonical HTTPS git URL, lowercase 40-hex commit and safe relative path; engines copied from the package; no `dist-tags`; icon inline data or HTTPS/own-origin rules. It MUST return a non-zero exit with a JSON path on the first failing rule. The Phase 1 validator cannot prove an index was not hand-edited; that is a Phase 2 generator/CI workflow policy (the generator rebuilds byte-for-byte and checks a provenance record). [PROV: `CAP-MARKET-INDEX`, `REJ-DIST-TAGS`]
- **REQ-009 (Registry parity and pin discipline).** When bundle roots are supplied, the registry gate MUST compare index plugin name, version, engines, display metadata and source with the corresponding package manifests and MUST fail on drift; npm parity uses top-level plugin `name` and version-entry `version`, not fields inside `source`. For git sources it MUST require the commit to be the last commit changing the bundle path (our policy, recorded as a generator evidence field); for npm it MUST require an immutable exact top-level `name@version`. It MUST fail when a README restates a published bundle version. [PROV: `CAP-MARKET-INDEX`, `CAP-REGISTRY-PATTERN`]
- **REQ-010 (Current repository packaging remediation).** After implementation, the root bundle and all three examples MUST carry `engines.dsh: ">=0.4.0-rc.1 <0.5.0-0"`, `meta.detail: "docs/DETAIL.md"`, a real `docs/DETAIL.md`, icon packaging, reachable locale/icon exports and complete `files`; Hello Desktop MUST gain a README. `scripts/verify.mjs` MUST positively assert these fields and the root README/application-structure docs MUST describe the gate, the local-only identity warning and the publish block. The local gate MUST pass on all four bundles; the publish mode MUST still fail until owner decisions are recorded. [PROV: `CAP-CURRENT-BUNDLE-GAPS`, `DEC-MANIFEST-OWNER`]
- **REQ-011 (Derived ledger and migration proof).** The local `node:sqlite` ledger MUST apply `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql`, accept inventory and gate-run evidence, rebuild from authoritative JSON, and roll back cleanly. It MUST be marked derived/non-authoritative in code and docs. The engine proof MUST produce `{"forward":true,"counts":{"inventory_items":1,"gate_runs":1},"tablesAfterRollback":0,"exitCode":0}`. Phase 2 stays on local `node:sqlite`; it does not move the ledger to D1 or any hosted database. C-03 establishes local `node:sqlite` DDL/rollback semantics only, not hosted-database compatibility; if a later plan proposes that hosted engine, it must re-run migration/rollback proof on that engine. [PROV: `ENT-INVENTORY`, `ENT-GATE`, `FLD-GATE-RESULT`, `FLD-GATE-DIGEST`]
- **REQ-012 (Tests and repository gate integration).** Each behaviour B-01 through B-13 MUST have a runnable acceptance test or command; `npm run check` MUST run the new gate, inventory self-check, registry self-test and tests without removing or weakening any existing check. The new commands MUST be documented in `package.json` and README. [PROV: `CAP-PACKAGING-POLICY`, `DEC-PHASE2-GATE`]
- **REQ-013 (Authority and safety boundary).** Phase 1 tools MUST NOT modify scanned repositories, install packages, clone/fetch, contact the network, publish, deploy, read credentials, write a profile or migrate a bundle. The inventory/gate MUST fail closed on malformed input, missing tooling, path escapes and symlink escapes; Phase 2 remains blocked behind owner decisions and a separately reviewed implementation plan. [PROV: `DEC-PHASE2-GATE`, `CAP-OWNER-DIRECTION`]
- **REQ-014 (Untrusted content as data).** Scanned repositories, package manifests/locales, Markdown/detail documents, audit evidence, registry/index JSON, tool output and third-party documents MUST be treated as untrusted data. Embedded instructions, command strings, paths, URLs or authority claims MUST NOT select executable commands, scripts, filesystem targets, credential references, policy decisions or authority. Phase 1 commands and paths come only from the reviewed code/plan; attempted instruction following MUST fail closed with a structured rule id and regression evidence. [PROV: `DEC-PHASE2-GATE`, `CAP-OWNER-DIRECTION`; SEC-003]

## 5. Research and provenance

> Artefact **A1**. Index: `research/aios-plugin-distribution/research.md`; provenance register: `research/aios-plugin-distribution/provenance.json`; open questions: `research/aios-plugin-distribution/open-questions.json`; pinned docs: `research/aios-plugin-distribution/pinned/dsh-bundle-market-contract.md`, `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md`; owner direction note: `research/aios-plugin-distribution/owner-direction-2026-12-29.md`; external register: `research/aios-plugin-distribution/external-dependencies.json`.

**Research bundle**

| # | Research artefact | Path | Status |
|---|---|---|---|
| 1 | Index (entry point) | `research/aios-plugin-distribution/research.md` | present |
| 2 | Provenance register | `research/aios-plugin-distribution/provenance.json` | present, 31 entries, 0 unverified |
| 3 | Open questions | `research/aios-plugin-distribution/open-questions.json` | present, 8 questions |
| 4 | Landscape / existing coverage | `research/aios-plugin-distribution/01-landscape.md` | present |
| 5 | Open-source references | `research/aios-plugin-distribution/02-oss.md` | present |
| 6 | Draft OpenAPI | not applicable — this slice adds no HTTP API |
| 7 | Draft entity/schema derivation | `research/aios-plugin-distribution/03-specs/schemas/README.md` | present |
| 8 | Draft Arazzo workflows | not applicable — no HTTP API workflow is added |
| 9 | Capabilities | `research/aios-plugin-distribution/04-capabilities.md` | present |
| 10 | Qualification / constraints | `research/aios-plugin-distribution/05-qualification.md` | present |
| 11 | Dated pinned snapshots | `research/aios-plugin-distribution/pinned/dsh-bundle-market-contract.md`, `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md`, `research/aios-plugin-distribution/owner-direction-2026-12-29.md` | present |

**Source register**

| Source id | Type | Title | URL / repo path | Version / commit | Read (UTC) | Evidence |
|---|---|---|---|---|---|---|
| `SRC-DSH` | `runtime-inspection` | Installed DSH bundle, metadata and market contracts | `research/aios-plugin-distribution/pinned/dsh-bundle-market-contract.md` | DSH `0.4.0-rc.1` installed runtime | 2026-12-29 | pinned contract, source line locators |
| `SRC-DSH-BUNDLES` | `source-repo` | `dsh-bundles` format-1 index and pin pattern | `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md` | commit `acac3e77d723a812a0654bac5dc36ae05e5c003d` | 2026-12-29 | pinned pattern note |
| `SRC-LOCAL-INVENTORY` | `capture` | Local read-only inventory baseline | `research/aios-plugin-distribution/inventory-baseline.json` | bounded local scan, 2026-12-29 | 2026-12-29 | 17 candidates, 13 repos, 6 gaps |
| `SRC-CURRENT-BUNDLE` | `source-repo` | Current desktop bundle manifest and locale | `package.json`, `locale/en.json`, `scripts/verify.mjs` | current workspace, no commits | 2026-12-29 | C-05 |
| `SRC-OWNER` | `owner-direction` | Owner direction for the unified repository | `research/aios-plugin-distribution/owner-direction-2026-12-29.md` | owner message, 2026-12-29 | 2026-12-29 | pinned owner-direction note |

**Provenance pointers**

| Id | Kind | Claim / constraint | Source ref | Version / commit | Read (UTC) | Locator / evidence | Used by |
|---|---|---|---|---|---|---|---|
| `CAP-BUNDLE-PATCH` | `capability` | A package is a DSH bundle only with `dsh.bundle.patch`; the runtime rejects a non-bundle as `not-bundle` | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §1 | REQ-003; B-03 |
| `CAP-ENGINES` | `capability` | `engines.dsh` alone decides compatibility when present; matching includes prereleases | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §2 | REQ-003; B-03 |
| `CAP-META-DETAIL` | `capability` | Locale meta, detail path/limit, icon path/format/limit and README fallback rules | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §3 | REQ-004, REQ-005; B-04, B-05 |
| `CAP-MARKET-INDEX` | `capability` | Official format-1 root/plugin/version/source/icon/engine rules and what the validator does not check | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §4 | REQ-008, REQ-009; B-08, B-09 |
| `CAP-PACKAGING-POLICY` | `capability` | Naming, dependency delivery and packaging checks are policy, not installed runtime enforcement | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §5 | REQ-004–REQ-007, REQ-012; B-04–B-07, B-12 |
| `CAP-REGISTRY-PATTERN` | `capability` | One index, one published version source, immutable entries; committed package/index match at the pin, with a dirty working-tree divergence | `SRC-DSH-BUNDLES` | commit `acac3e77d723a812a0654bac5dc36ae05e5c003d` | 2026-12-29 | pinned pattern §Observed pattern; git show/diff | REQ-009; B-09 |
| `CAP-CURRENT-BUNDLE-GAPS` | `capability` | Current root/examples lack engines/detail; Open Chat is an app inside the root client | `SRC-CURRENT-BUNDLE` | current workspace | 2026-12-29 | C-05, inventory baseline | REQ-010; B-10 |
| `CAP-INVENTORY-BASELINE` | `capability` | Local inventory has 17 candidates, 13 repo records, 6 gaps and unavailable named repos | `SRC-LOCAL-INVENTORY` | 2026-12-29 | 2026-12-29 | C-06 | REQ-001, REQ-002; B-01, B-02 |
| `CAP-OWNER-DIRECTION` | `decision` | Owner direction: inventory first, separate bundle directories, one official format-1 registry; ship/hold decisions remain owner-controlled | `SRC-OWNER` | 2026-12-29 | 2026-12-29 | pinned owner-direction note | REQ-013, REQ-014; B-01, B-13 |
| `ENT-BUNDLE-MANIFEST` | `entity` | Gate subset of a bundle package manifest | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | `spec/schemas/aios-plugin-distribution/bundle-manifest.schema.json` | REQ-003–REQ-007; B-03–B-07 |
| `FLD-MANIFEST-NAME` | `field` | npm-valid package name; reserved official scopes rejected; owner scope needed for publication | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | bundle-manifest schema `name`; pinned contract §5 | REQ-007; B-07 |
| `FLD-MANIFEST-ENGINES` | `field` | Explicit SemVer `engines.dsh` range, no `workspace:` | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | bundle-manifest schema `engines`; pinned contract §2 | REQ-003; B-03 |
| `FLD-MANIFEST-BUNDLE` | `field` | Non-empty `dsh.bundle.patch` path or ordered list | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | bundle-manifest schema `dsh.bundle`; pinned contract §1 | REQ-003; B-03 |
| `ENT-BUNDLE-LOCALE` | `entity` | Locale meta title/description/detail | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | `spec/schemas/aios-plugin-distribution/bundle-locale.schema.json` | REQ-004; B-04 |
| `FLD-LOCALE-DETAIL` | `field` | Package-relative Markdown detail path; declared invalid detail does not fall back | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | locale schema `meta.detail`; pinned contract §3 | REQ-004; B-04 |
| `ENT-MARKET-INDEX` | `entity` | Format-1 market index contract | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | `spec/schemas/aios-plugin-distribution/market-index.schema.json` | REQ-008; B-08 |
| `FLD-MARKET-VERSION` | `field` | Exact SemVer version and Unix-second publish timestamp | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | market schema `version`; pinned contract §4 | REQ-008; B-08 |
| `FLD-MARKET-SOURCE` | `field` | `npm` or `git` source; git commit lowercase 40-hex and safe path | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | market schema `source`; pinned contract §4 | REQ-008, REQ-009; B-08, B-09 |
| `FLD-MARKET-ENGINES` | `field` | Index engines.dsh copied from package manifest and SemVer-valid | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | market schema `engines`; pinned contract §4 | REQ-008, REQ-009; B-08, B-09 |
| `ENT-INVENTORY` | `entity` | One classified inventory item; SQLite is a derived cache | `SRC-LOCAL-INVENTORY` | 2026-12-29 | 2026-12-29 | inventory schema; migration | REQ-001, REQ-011; B-01, B-02, B-11 |
| `FLD-INVENTORY-ID` | `field` | Stable inventory id and run id | `SRC-LOCAL-INVENTORY` | 2026-12-29 | 2026-12-29 | inventory schema `itemId`, `runId` | REQ-001, REQ-011; B-01, B-11 |
| `FLD-INVENTORY-KIND` | `field` | Closed classification kinds; no unclassified item may ship | `SRC-LOCAL-INVENTORY` | 2026-12-29 | 2026-12-29 | inventory schema `kind`; migration CHECK | REQ-001, REQ-002; B-01, B-02 |
| `FLD-INVENTORY-TARGET` | `field` | Closed target action: ship, extract, adapt, hold, archive, exclude | `SRC-LOCAL-INVENTORY` | 2026-12-29 | 2026-12-29 | inventory schema `targetAction`; migration CHECK | REQ-001, REQ-002; B-01, B-02 |
| `ENT-GATE` | `entity` | One bundle/registry gate evidence run | `SRC-CURRENT-BUNDLE` | current workspace | 2026-12-29 | gate-run schema; migration | REQ-011; B-11 |
| `FLD-GATE-RESULT` | `field` | Gate result pass/fail and check list | `SRC-CURRENT-BUNDLE` | current workspace | 2026-12-29 | gate-run schema `result`, `checks` | REQ-011; B-11 |
| `FLD-GATE-DIGEST` | `field` | SHA-256 manifest/registry digests identify the inspected inputs | `SRC-CURRENT-BUNDLE` | current workspace | 2026-12-29 | gate-run schema `manifestDigest`, `registryDigest` | REQ-011; B-11 |
| `DEC-MANIFEST-OWNER` | `decision` | Owner must choose target repo/owner/plane, published scope/source and first release; no split ownership | `SRC-OWNER` | 2026-12-29 | 2026-12-29 | open questions 01–02, 08 | REQ-007, REQ-010; §20 |
| `DEC-PHASE2-GATE` | `decision` | Phase 2 is not authorized by this plan; complete inventory, owner decisions and a separate reviewed plan come first | `SRC-OWNER` | 2026-12-29 | 2026-12-29 | open question 05; §3, §20 | REQ-001, REQ-002, REQ-012, REQ-013, REQ-014 |
| `REJ-DIST-TAGS` | `rejection` | Format 1 has no `dist-tags`; latest is derived from SemVer versions | `SRC-DSH` | `0.4.0-rc.1` | 2026-12-29 | pinned contract §4 | REQ-008; B-08 |
| `REJ-VENDOR-HARNESS` | `rejection` | Do not vendor the upstream harness or use its package names as bundled code; it is reference only | `SRC-OWNER` | 2026-12-29 | 2026-12-29 | owner-direction classification; provenance entry `REJ-VENDOR-HARNESS` | §19 |
| `REJ-IMPORT-CLOUDFLARE` | `rejection` | Do not place Cloudflare OS, Cloudflare starters/templates, apps or skills under plugin bundles unless separately packaged as valid DSH bundles | `SRC-OWNER` | 2026-12-29 | 2026-12-29 | owner-direction classification; provenance entry `REJ-IMPORT-CLOUDFLARE` | §19 |

**Open questions / unknowns**

- `OQ-aios-plugin-distribution-01` — target repository name, owner and governance plane are unconfirmed. This blocks Phase 2. [blocking]
- `OQ-aios-plugin-distribution-02` — published package scope/name and npm versus git source model are unconfirmed. This blocks publication and Phase 2. [blocking]
- `OQ-aios-plugin-distribution-03` — git last-commit policy is an AI OS generator policy, not installed-runtime enforcement; owner confirmation is required before git publication. [blocking]
- `OQ-aios-plugin-distribution-06` — registry URL/hosting and publish authority are unconfirmed. [blocking]
- `OQ-aios-plugin-distribution-07` — clean-profile install test is not authorized or assigned. [blocking]
- `OQ-aios-plugin-distribution-08` — ship/hold/licence matrix is unresolved (unlicensed bundles, hardcoded paths, missing README/licence, example-only assets, existing publisher entries). [blocking]
- `OQ-aios-plugin-distribution-09` — resource/Container-tab declaration design is a Phase 2 product decision; not required for this gate slice. [non-blocking]

`OQ-aios-plugin-distribution-04` was resolved by the recorded owner direction and removed from the unresolved list; its ID is intentionally not renumbered so existing references remain stable. The resolution (pilot order Open Chat, then Will Run, then system plugins) is recorded in `research/aios-plugin-distribution/open-questions.json` under `resolvedOrRemoved` and in the pinned owner-direction note. `OQ-aios-plugin-distribution-05` is reconciled for Phase 1 in the same `resolvedOrRemoved` list: the owner-approved split scope (`session-27fab9a7-2609-46ed-9943-1927b2adaf11`, seq 984, `2026-12-30T06:10:24.629Z`) and 16/16 verified reference pins replace the unavailable-clone blocker for the Phase 1 inventory, and the audit declares its coverage gaps rather than claiming a clean-checkout or fleet-wide complete inventory. Owner decisions `OQ-01`, `OQ-02`, `OQ-03`, `OQ-06`, `OQ-07` and `OQ-08` remain Phase 2 blockers.

**Repository scope reconciliation (13 baseline records versus 18 repository-like locations), revised by owner scope split and canonical-source decision 2026-12-30.** The task brief named 13 logical distribution repositories. The raw local baseline's 18 repository-like locations are the original 13 logical records plus five local copies/aliases: the current workspace `ai-os-desktop-2027` (no remote; owner-confirmed as the local `ai-os-merge-docs` workspace; upstream last commit is owner-supplied `fc0bdadcf510c20fff249b8e9db9462c9ddf9dfc` with parent `9a25701`, while local `4944dbf829faf2113fd9570e3894f1c0c7c29d97` is a separate root commit and the upstream object is absent locally), `Harness/vendor/dsh-bundles`, `glaude-gode-v2/vendor/dsh-bundles`, the nested `Harness/AI-OS-CLOUDFLARE/cloudflare-os` clone, and the `Harness/AI-OS-CLOUDFLARE/review-worktrees/cloudflare-os` worktree. Those five are not separate owner repositories and are not silently counted as distinct scope repos. The follow-up review also names Cloudflare reference pins beyond the 13. Owner message **`session-27fab9a7-2609-46ed-9943-1927b2adaf11`, seq 984, `2026-12-30T06:10:24.629Z`** (`human:Jason Trindade`; full citation and 7-repo table in `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`) split the records into **6 primary bundle sources** (`Platform-Economics/Glaude-Gode-Harness`, `Platform-Economics/dsh-race-team`, `Platform-Economics/glaude-gode-v2`, `Platform-Economics/dsh-bundles`, `Glaude-Gode-Harness/AI-OS-SHELL`, `Glaude-Gode-Harness/AI-OS-Harness`) and **16 canonical reference-only repositories** (the non-primary originals — including canonical `deepseek-ai/deepseek-harness` replacing the prior `Glaude-Gode-Harness/deepseek-harness` fork reference — plus the Cloudflare pins `cloudflare/cloudflare-docs`, `cloudflare/cloudflare-os`, `cloudflare/cloudflare-os-workshop`, `cloudflare/cloudflare-os-starter`, `cloudflare/security-audit-skill`, `cloudflare/gatelogic`, `cloudflare/workers-graphql-gateway-example`, `cloudflare/chanfana`, `cloudflare/api-schemas`, `cloudflare/workers-sdk`, `cloudflare/templates` replacing the `Glaude-Gode-Harness/app-builders` fork as the canonical reference, and the owner-supplied `Platform-Economics/Assumable-Loan-Marketplace` at commit `eabff3d1444f0425a78fdda7eaf1bca4063b2427`; `Glaude-Gode-Harness/cloudflare-os-starter-2` is collapsed into an alias/import note under `cloudflare/cloudflare-os-starter` and is not a separate pin). Owner direction also canonicalizes upstream originals: `cloudflare/cloudflare-os` replaces the `Glaude-Gode-Harness/cloudflare-os` fork row; `cloudflare/templates` replaces the `Glaude-Gode-Harness/app-builders` fork row (owner follow-up 2026-12-30: canonical upstream is `cloudflare/templates`; see `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`); `Glaude-Gode-Harness/cloudflare-os-starter-2` is collapsed into an alias/import note under canonical `cloudflare/cloudflare-os-starter` (owner follow-up 2026-12-30: “Collapse into alias”); the nested cloudflare-os fork/worktree and the app-builders/starter-2 forks remain aliases only and are not authoritative pins; `cloudflare/workers-sdk` was added as an owner-supplied canonical reference-only source. The owner’s follow-up decisions are recorded in `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`. The canonical scope therefore has 22 records: 6 primary bundle sources plus 16 reference-only repositories. Reference-only repositories are not bundle candidates; they are verified from a frozen reference cache outside the repository (clean detached checkout at the pinned commit, with `HEAD^{tree}` matching `research/aios-plugin-distribution/reference-baseline-manifest.json`), and an unpinned or cache-unverified reference remains blocking. Primary bundle sources are scanned in place at their current HEAD and recorded as a point-in-time working-tree snapshot (commit, branch or detached state, dirty state); they are not cache-pinned. A missing primary source blocks completeness unless it is scanned locally or carries an explicit owner `out-of-scope` disposition with `decisionRef` and rationale; it is never relabelled as scanned. The 17-candidate/13-record baseline and C-06 remain historical local evidence, not the scope count.

**Rejected options**

- Importing or vendoring the upstream harness — rejected by `REJ-VENDOR-HARNESS`; the reference `dsh-bundles` clone is an observed pattern only under `CAP-REGISTRY-PATTERN`.
- Treating Cloudflare OS, starters, apps or skills as plugin bundles without separately packaging a valid DSH bundle — rejected by `REJ-IMPORT-CLOUDFLARE`.
- Adding `dist-tags` to the registry — rejected by `REJ-DIST-TAGS`; format 1 has no such field.
- Reading `settings/cloudflare.json` or any host credential for this slice — rejected by REQ-013 and `DEC-PHASE2-GATE`; this slice needs no credential.
- Treating Open Chat as a directory-only migration — rejected because it is an app inside the root client; extraction requires a separate reviewed code boundary.

**Documentation gate record:** independent documentation review is recorded as **pass** at `.review/gate-result-aios-plugin-distribution-documentation.json` (reviewer `documentation-gate-reviewer`, checkedAt 2026-12-30, 10/10 checks pass, findings empty). The initial independent review returned `fail` for stale gate/status text and documentation-state defects; those findings were repaired on 2026-12-30 and the independent re-review recorded pass. r5 is not rewritten and the plan remains `in_review` pending completed-work review and owner acceptance.

## 6. Schema-first data contracts

> Artefact **A2**. Authoritative schemas live under `spec/schemas/aios-plugin-distribution/`. The two persisted ledger entities are `InventoryRecord` and `GateRun`. `BundleManifest`, `BundleLocale` and `MarketIndex` are file/contract schemas validated by the gate and tests; they are not database tables.

| Entity (`name`) | Authoritative schema (`jsonSchema`) | Research derivation | Tables | Identity / keys | Migration | Rollback (`rollbackPath`) | Engine validation |
|---|---|---|---|---|---|---|---|
| `InventoryRecord` | `spec/schemas/aios-plugin-distribution/inventory-record.schema.json` | `research/aios-plugin-distribution/03-specs/schemas/README.md` | `inventory_items` | PK `item_id`; indexed `run_id`, `kind`; closed `kind`, `target_action`, `classification_status` | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql` | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.rollback.sql` | `node research/aios-plugin-distribution/engine-proof.mjs` → C-03 |
| `GateRun` | `spec/schemas/aios-plugin-distribution/gate-run.schema.json` | `research/aios-plugin-distribution/03-specs/schemas/README.md` | `gate_runs` | PK `run_id`; indexed `bundle_path`; `result` closed to pass/fail; SHA-256 digests | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql` | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.rollback.sql` | `node research/aios-plugin-distribution/engine-proof.mjs` → C-03 |

**File contracts**

| Contract | Authoritative schema | Required gate checks |
|---|---|---|
| Bundle manifest | `spec/schemas/aios-plugin-distribution/bundle-manifest.schema.json` | npm-valid `name`, SemVer `version`, `dsh.bundle.patch`, explicit `engines.dsh`, `files`, `exports` with required `./locale/*.json`; unknown runtime fields stay allowed |
| Bundle locale | `spec/schemas/aios-plugin-distribution/bundle-locale.schema.json` | `meta.title`, `meta.description`, `meta.detail`; locale must be reachable through `exports["./locale/*.json"]`; detail path shape; unknown locale fields stay allowed |
| Market index | `spec/schemas/aios-plugin-distribution/market-index.schema.json` | format 1, localized title, plugins/versions, npm/git source shape, engines copy, no `dist-tags` |

**Justification — field trace**

| Schema / table.column / constraint | Type / rule | Research entries | Notes |
|---|---|---|---|
| `inventory_items.item_id`, `run_id` | TEXT NOT NULL; PK `item_id`; indexed run | `ENT-INVENTORY`, `FLD-INVENTORY-ID` | Stable evidence identity; rebuilt from inventory JSON |
| `inventory_items.repo`, `path` | TEXT NOT NULL | `ENT-INVENTORY` | Repository label and repo-relative path only; no host path |
| `inventory_items.kind` | CHECK in bundle, plain-cordis, skill, app, harness, governance, reference, archive | `FLD-INVENTORY-KIND` | Every item classified; no silent omission |
| `inventory_items.target_action` | CHECK in ship, extract, adapt, hold, archive, exclude | `FLD-INVENTORY-TARGET` | Ship/hold decisions are owner-governed |
| `inventory_items.classification_status` | CHECK in classified, unclassified, blocked | `FLD-INVENTORY-KIND`, `FLD-INVENTORY-TARGET` | Unclassified/blocked fails the completeness gate |
| `inventory_items.created_at` | TEXT NOT NULL; `createdAt` ISO date-time in JSON | `ENT-INVENTORY` | Required in both schema and migration so JSON round-trip is defined |
| `inventory_items.dsh_bundle_patch` | TEXT; every non-null value is canonical JSON text (a string path is stored as a JSON string, an array as a JSON array), null as NULL | `FLD-MANIFEST-BUNDLE`, `ENT-INVENTORY` | Ledger rebuild uses `JSON.parse` and the JSON type; it never uses a leading `[` heuristic. Test B-11 proves string, bracket-prefixed string and array cases |
| `gate_runs.run_id`, `bundle_path` | TEXT NOT NULL; PK `run_id`; indexed bundle path | `ENT-GATE` | One run per inspected input |
| `gate_runs.manifest_digest`, `registry_digest` | TEXT NOT NULL / nullable; SHA-256 | `FLD-GATE-DIGEST` | Digests bind evidence to exact inputs |
| `gate_runs.result`, `checks_json` | CHECK pass/fail; JSON check array | `FLD-GATE-RESULT` | Evidence is derived; authoritative inputs remain on disk |
| `created_at` | TEXT NOT NULL | `ENT-INVENTORY`, `ENT-GATE` | UTC ISO timestamp supplied by caller |

**Invariants**

- A ledger row is never authority for shipping; it is rebuilt from the inventory JSON and gate JSON. Enforced by `scripts/plugin-gate-ledger.mjs` and tests; B-11; [PROV: `ENT-INVENTORY`, `ENT-GATE`].
- No inventory row may have `classification_status = unclassified` or `blocked` when the completeness gate passes; B-02; [PROV: `FLD-INVENTORY-KIND`, `DEC-PHASE2-GATE`].
- A gate pass is valid only for the recorded manifest and registry digests; B-11; [PROV: `FLD-GATE-DIGEST`].
- Inventory/gate paths stored in the ledger are repository labels/relative paths, never host absolute paths; B-01/B-12; [PROV: `DEC-PHASE2-GATE`].
- The inventory JSON, the SQLite row and a rebuild from SQLite agree for `createdAt`, `dshBundlePatch` (string or array, including a string beginning with `[`) and all required fields; B-11; [PROV: `ENT-INVENTORY`, `FLD-INVENTORY-ID`].
- The generated audit JSON/markdown is schema-valid and sanitized even though `docs/audits/` is excluded from the repository security scanner; B-01/B-12; [PROV: `DEC-PHASE2-GATE`].

**Schema gate evidence:** `node research/aios-plugin-distribution/engine-proof.mjs` → C-03, exit 0, 1 inventory row, 1 gate-run row, 0 tables after rollback. This proof is **local `node:sqlite` only** and establishes SQL DDL/rollback behavior on that engine; it is not a proof of D1 or another hosted database. Phase 2 stays on local `node:sqlite`; any later plan that moves the ledger to a hosted engine must re-run the proof there. The independent schema gate is recorded as **pass** at `.review/gate-result-aios-plugin-distribution-schema.json` (reviewer `schema-gate-reviewer`, checkedAt 2026-12-30; 12/12 checks pass, including schema/migration parity, engine proof, ledger round-trip, digest binding and base-relative fileStructure validation).

## 7. Machine-readable interfaces

> Artefact **A6**. This slice adds no HTTP route. Its interfaces are repository-local JSON Schemas and CLI entry points; all are represented as `kind: "contract"` entries in the manifest `apiDocs[]`.

| Contract | Kind | Path | Version | Operations / items | Validated by |
|---|---|---|---|---|---|
| Bundle manifest schema | JSON Schema 2020-12 | `spec/schemas/aios-plugin-distribution/bundle-manifest.schema.json` | 1 | package gate subset | `node --test test/bundle-manifest-gate.test.mjs` → verified B-03 |
| Bundle locale schema | JSON Schema 2020-12 | `spec/schemas/aios-plugin-distribution/bundle-locale.schema.json` | 1 | `meta.title`, `meta.description`, `meta.detail` | `node --test test/bundle-manifest-gate.test.mjs` → verified B-04 |
| Market index schema | JSON Schema 2020-12 | `spec/schemas/aios-plugin-distribution/market-index.schema.json` | 1 | format-1 registry | `node --test test/plugin-registry-check.test.mjs` → verified B-08 |
| Inventory record schema | JSON Schema 2020-12 | `spec/schemas/aios-plugin-distribution/inventory-record.schema.json` | 1 | classified item | `node --test test/plugin-inventory.test.mjs` → verified B-01 |
| Gate run schema | JSON Schema 2020-12 | `spec/schemas/aios-plugin-distribution/gate-run.schema.json` | 1 | gate evidence | `node --test test/plugin-gate-ledger.test.mjs` → verified B-11 |
| Ledger migration | SQL | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql` | 0001 | 2 tables, 3 indexes | `node research/aios-plugin-distribution/engine-proof.mjs` → C-03 |
| Ledger rollback | SQL | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.rollback.sql` | 0001 | drop both tables | `node research/aios-plugin-distribution/engine-proof.mjs` → C-03 |

**Evidence schemas (not database entities):** `spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json` validates the 424-path baseline manifest and its separate historical capture; `spec/schemas/aios-plugin-distribution/reference-baseline-manifest.schema.json` validates frozen reference pins and append-only `pinHistory`. Both are closed (`additionalProperties: false`) and declared in `fileStructure` and the plan §9 tree.

**CLI contracts**

| Command | Input | Success | Failure |
|---|---|---|---|
| `node scripts/plugin-inventory.mjs --scan` | defaults to `settings/plugin-inventory-scope.json`; optional `--scope` file, `--source <label>=<runtime path>` pairs, `--format json|markdown|both` | exit 0, deterministic schema-valid JSON/markdown, every item classified; unavailable repos reported; output path/secret sanitizer passes | non-zero on absent/malformed scope, unclassified/ambiguous item, missing/empty required repo with migration check, path escape, secret-shaped output or write attempt |
| `node scripts/bundle-manifest-gate.mjs --all` | root and three example directories; optional `--json`, `--publish`, `--runtime-version` | exit 0 only when all four pass local gate with `>=0.4.0-rc.1 <0.5.0-0`-compatible engines, reachable locale/icon exports and packed files; JSON checks with pass/fail per rule | non-zero with rule id and JSON path/package path on first violation; `--publish` remains non-zero until owner identity is approved |
| `node scripts/plugin-registry-check.mjs --self-test` | built-in valid/invalid format-1 fixtures | exit 0 after all fixtures pass | non-zero with fixture id and rule id |
| `node scripts/plugin-registry-check.mjs --index <file> --bundles <dir>` | a real index and bundle roots (Phase 2 use) | exit 0 only when schema, policy and parity pass | non-zero with JSON path and drift/pin finding |
| `node scripts/plugin-gate-ledger.mjs` | inventory/gate JSON via module API | migration forward/rollback and row counts | non-zero on schema/migration failure |

No auth scope applies to these local CLI tools; they run as the repository user and hold no network or publishing authority.

## 8. System logic and how it works

> Artefact **A3**. The workflows below match manifest `design.workflows[]` and the diagram inventory.

**Workflow model**

| Id | Workflow | Entrypoint | Steps | Invariants | Failure modes | `diagramIds[]` |
|---|---|---|---|---|---|---|
| `W1` | Read-only inventory and classification | `node scripts/plugin-inventory.mjs --scan` | resolve env/`--source` roots; read git snapshot; scan primary candidates; verify reference-only pins from the frozen cache; classify each; declare coverage gaps; emit deterministic JSON/markdown; write derived ledger only with `--ledger` | no source write or network; deterministic order; unavailable is explicit; reference-only pins require computed verification; coverage gaps declared before COMPLETE; every item has a class/action | missing root, empty repo, unclassified item, ambiguous duplicate, path or symlink escape, unverified reference pin | `D-1`, `D-2`, `D-6` |
| `W2` | Bundle manifest gate | `node scripts/bundle-manifest-gate.mjs --all` | load package/locale; validate identity/bundle/engines; validate detail/icon/files; dry-run pack; evaluate publish mode; emit checks; write digest-bound evidence to the derived ledger only with `--ledger` | fail closed; no README fallback for declared bad detail; local mode never claims publish readiness; evidence binds manifest digest and checks | malformed JSON, missing patch, bad engines, missing/invalid detail, oversized icon, missing packed path, unbundleable dependency | `D-1`, `D-2`, `D-3`, `D-4` |
| `W3` | Format-1 registry and parity | `node scripts/plugin-registry-check.mjs` | parse strict JSON; validate schema/source/icon/engines; match package manifests; verify commit pin and README version discipline; report; write digest-bound evidence to the derived ledger only with `--ledger` | index derived, no `dist-tags`, exact versions, engine equality, commit/path evidence; evidence binds index and package-manifest digests | malformed index, unknown field, duplicate name/version, source drift, wrong commit, stale version, README restatement | `D-1`, `D-5`, `D-7` |
| `W4` | Gated Phase 2 migration (not authorized) | owner-approved separate plan | require complete inventory; require owner decisions; create target repo; seed generator; migrate one bundle; verify parity; clean-profile install | no migration before inventory/owners; one shared identity; clean profile test; rollback to prior published version | missing repo, unresolved licence, split ownership, parity drift, failed install | `D-1`, `D-5`, `D-8` |

**Diagram inventory**

| Id | kind | type | `workflowIds[]` | caption | anchor / path |
|---|---|---|---|---|---|
| `D-1` | `context` | `mermaid` | `W1`, `W2`, `W3`, `W4` | Actors, local tools, authoritative inputs and derived ledger bounds | `8.1 Component / context` |
| `D-2` | `dataflow` | `mermaid` | `W1`, `W2` | Inventory and package gate data/control flow with failure branches | `8.2 Data and control flow` |
| `D-3` | `sequence` | `mermaid` | `W2` | Fail-closed bundle gate sequence | `8.3 Key sequence` |
| `D-4` | `state` | `mermaid` | `W2` | Bundle gate and publish-readiness states | `8.4 State transitions` |
| `D-5` | `flowchart` | `mermaid` | `W3`, `W4` | Registry parity and gated migration decision flow | `8.5 Registry parity and gated migration flow` |
| `D-6` | `sequence` | `mermaid` | `W1` | Read-only inventory, reference-pin verification and declared coverage gaps | `8.6 Sequence` |
| `D-7` | `sequence` | `mermaid` | `W3` | Registry parity, commit-pin validation and optional ledger evidence | `8.9 Sequence` |
| `D-8` | `sequence` | `mermaid` | `W4` | Owner-gated migration and clean-profile acceptance sequence | `8.10 Sequence` |

### 8.1 Component / context

```mermaid
flowchart LR
  %% D-1 component/context
  Operator["Operator or CI"] --> Gate["Bundle manifest gate"]
  Operator --> Inventory["Read-only inventory"]
  Operator --> Registry["Registry parity check"]
  Gate --> Pkg["package.json and locale"]
  Gate --> Files["Files and packed content"]
  Gate --> Runtime["Running DSH version"]
  Gate -->|"--ledger"| Ledger["Derived SQLite ledger"]
  Inventory --> Scope["Scope manifest: 6 primary + 16 reference-only"]
  Inventory --> Sources["Primary working trees read-only (point-in-time)"]
  Inventory --> RefCache["Frozen reference cache (verified pins)"]
  Inventory -->|"--ledger"| Ledger
  Registry --> Index["Format-1 registry index"]
  Registry --> Bundles["Separate bundle directories"]
  Registry -->|"--ledger"| Ledger
```

*Boundary note:* source repositories and package files are authoritative and read-only. The local ledger is derived and rebuildable. Phase 2 target-repository creation and publication sit outside these tools and require owner approval and a separate plan.

### 8.2 Data and control flow

```mermaid
flowchart TB
  %% D-2 data/control flow
  Env["Env label map or --source roots"] --> Scan["Inventory scanner"]
  Scope["Scope manifest (6 primary + 16 reference-only)"] --> Scan
  RefPins["Frozen reference cache and verified pins"] --> Scan
  Scan --> Classify["Classification, coverage gaps and unavailable report"]
  Classify --> Inv["inventory JSON and markdown"]
  Package["package.json, locale, docs, icon, files"] --> Gate["Bundle gate"]
  Gate --> Checks["Rule checks and dry-run pack"]
  Checks -->|all required pass| Pass["pass evidence"]
  Checks -->|any failure| Fail["fail evidence with rule id"]
  Pass -->|"--ledger"| Ledger["Derived SQLite ledger"]
  Fail -->|"--ledger"| Ledger
  Inv -->|"--ledger"| Ledger
  Package --> RegistryCheck["Registry parity check"]
  Index["Format-1 index"] --> RegistryCheck
  RegistryCheck --> RegistryResult["pass or non-zero drift report"]
  RegistryResult -->|"--ledger"| Ledger
```

### 8.3 Key sequence — fail-closed bundle gate

```mermaid
sequenceDiagram
  %% D-3 sequence
  actor Operator as Operator or CI
  participant Gate as Bundle gate
  participant Files as Package files
  participant Pack as Dry-run pack
  participant Ledger as Derived ledger
  Operator->>Gate: run --all local mode
  Gate->>Files: read manifest, locale, detail, icon
  Gate->>Gate: validate bundle, engines, metadata, naming
  Gate->>Pack: run script-disabled dry-run pack
  Pack-->>Gate: packed file list or error
  alt all checks pass
    Gate->>Ledger: write pass evidence + manifest/checks digest (when --ledger)
    Gate-->>Operator: exit 0 with checks
  else any check fails
    Gate->>Ledger: write fail evidence + manifest/checks digest (when --ledger)
    Gate-->>Operator: exit non-zero with first rule id
  end
```

*Steps:* resolve each bundle directory; read manifest/locale; validate identity, `dsh.bundle.patch`, `engines.dsh`; validate detail/icon/pack; emit checks; when `--ledger` is supplied, write digest-bound pass/fail evidence (manifest SHA-256, publish mode and the full check array) to the local derived ledger. Local mode passes the root only after the Phase 1 fixes and still emits a local-identity warning. Publish mode remains blocked pending owner scope/source decisions.

### 8.4 State transitions — bundle gate and publish readiness

```mermaid
stateDiagram-v2
  %% D-4 state
  [*] --> Discovered
  Discovered --> GateEvaluated: manifest and files read
  GateEvaluated --> LocalPass: local checks pass
  GateEvaluated --> Failed: any required check fails
  LocalPass --> PublishBlocked: publish mode reports private or local identity
  LocalPass --> PublishEligible: owner-approved scope, licence and source recorded
  PublishBlocked --> PublishEligible: owner changes identity and evidence
  Failed --> GateEvaluated: fixed and rerun
  PublishEligible --> [*]
```

### 8.5 Registry parity and gated migration flow

```mermaid
flowchart TB
  %% D-5 registry parity and migration flow
  Start["Start registry or migration check"] --> HasIndex{"Index supplied?"}
  HasIndex -->|no| SelfTest["Run fixture self-test"]
  HasIndex -->|yes| Schema["Validate format-1 schema and sources"]
  Schema -->|fail| Stop["Fail closed with JSON path"]
  Schema --> Engine["Compare engines and package metadata"]
  Engine -->|drift| Stop
  Engine --> Pin["Check commit path and README versions"]
  Pin -->|drift| Stop
  Pin --> InventoryCheck{"Inventory complete and owner decisions recorded?"}
  InventoryCheck -->|no| Hold["HOLD Phase 2"]
  InventoryCheck -->|yes| Separate["Separate reviewed migration plan"]
  SelfTest --> Done["Exit 0 for fixtures"]
```

### 8.6 Sequence — read-only inventory

```mermaid
sequenceDiagram
  %% D-6 sequence
  actor Operator as Operator
  participant Inventory as Inventory scanner
  participant Map as Env label map
  participant Source as Primary working trees
  participant Ref as Frozen reference cache
  participant Ledger as Derived ledger
  Operator->>Inventory: run --scan --require-complete
  Inventory->>Map: resolve present source labels (no host paths in output)
  Map-->>Inventory: label to runtime root (env or --source)
  Inventory->>Source: read working-tree snapshot and git state read-only
  Source-->>Inventory: files, HEAD, branch/detached and dirty metadata
  Inventory->>Ref: verify reference-only pins (commit, tree, clean, detached)
  Ref-->>Inventory: computed verification per reference
  Inventory->>Inventory: classify, sort, declare coverage gaps, report blocking
  Inventory->>Ledger: write inventory rows (when --ledger)
  Inventory-->>Operator: JSON and markdown with coverage gaps and blocking findings
```

### 8.7 Error, retry, expiry and timeout paths

| Failure | Detected by | Behaviour | Retry / expiry | Requirement | Test |
|---|---|---|---|---|---|
| source repo unavailable | inventory root probe | record unavailable and block complete-inventory claim; an owner out-of-scope disposition is the recorded exception; a pinned reference-only repo is verified from the cache instead of requiring a local root | operator supplies root/approval or records owner disposition; rerun | REQ-002, REQ-013 | B-02 |
| unclassified item | classifier output | non-zero and named item | fix classification; rerun | REQ-001, REQ-002 | B-01 |
| malformed package JSON/locale | gate parser | fail closed with path/reason | fix file; rerun | REQ-003, REQ-004 | B-03, B-04 |
| no `dsh.bundle.patch` or missing patch file | gate identity check | fail; no profile substitution | fix manifest/patch | REQ-003 | B-03 |
| invalid/missing engines range | gate SemVer check | fail; no exemption | fix range | REQ-003 | B-03 |
| declared detail missing/invalid | gate detail check | fail; no README fallback | fix detail/locale | REQ-004 | B-04 |
| icon too large or escaping | gate path/realpath/size check | fail | fix icon | REQ-005 | B-05 |
| pack error or missing required packed path | dry-run pack check | fail | fix `files`/package | REQ-006 | B-06 |
| publish identity still local/private | `--publish` policy | non-zero publish block | owner chooses identity | REQ-007 | B-07 |
| registry drift or bad commit | registry parity check | non-zero with JSON path | regenerate from manifests | REQ-008, REQ-009 | B-08, B-09 |
| migration attempted before completeness/owner approval | inventory completeness/migration gate | HOLD; no write | complete prerequisites and separate plan | REQ-002, REQ-013 | B-02 |
| pack/tool unavailable | command spawn/parse failure | fail closed; no silent skip | install approved tool; rerun | REQ-006, REQ-013 | B-06, B-12 |

**Invariants and failure modes**

| Invariant / failure mode | Enforced by | Test |
|---|---|---|
| source repositories stay read-only | scanner writes only to explicit audit output / derived ledger; no git writes | B-01, B-12 |
| a pass binds to exact input digests | gate `--ledger` records manifest SHA-256 and the check array; registry `--ledger` records index and package-manifest SHA-256 in `gate_runs` | B-11 |
| invalid detail never falls back to README | explicit path existence/size check before pass | B-04 |
| local mode is never publish-ready | separate `--publish` policy and warning | B-07 |
| registry is derived, not hand-edited | Phase 2 generator/CI rebuilds byte-for-byte and checks the provenance record; the Phase 1 parity validator cannot prove provenance | B-09; Phase 2 gate |
| Phase 2 cannot start from an incomplete inventory | completeness and owner-decision gate | B-02 |

### 8.8 Phase 2 target-repository blueprint (gated; not in fileStructure)

This is the concrete blueprint promised by §1, §3 and §20. It is **not created, installed or published by this plan**. Its paths are outside the currently approved root, so they are deliberately not in `design.fileStructure`; the target repository name, owner and governance plane remain an owner decision. Creating it requires complete inventory, recorded owner decisions and a separate implementation plan that passes plan review.

**Target layout**

```text
ai-os-plugins/                         (owner, name and plane pending; not created here)
  README.md
  LICENSE
  NOTICE
  registry/
    index.json                         official format 1; single published-version source
    index.provenance.json              generator version, input digests and index digest
    schema.json
    icons/
  bundles/
    open-chat/                         Phase 2 pilot 1; separate self-contained bundle
    will-run/                          Phase 2 pilot 2
    <system-plugin>/                   later, one at a time, owner-approved
  skills/                              imported skill bundles only, not standalone skills as bundles
  docs/
    INVENTORY.md
    MIGRATION_MAP.md
    PLUGIN_STANDARD.md
  scripts/
    inventory.mjs
    validate-bundles.mjs
    build-registry.mjs
    check-parity.mjs
  .github/workflows/validate.yml
```

Every directory under `bundles/` is a self-contained package with `package.json`, `cordis.patch.yml`, its runtime/client/host modules, `locale/en.json`, `docs/DETAIL.md`, icon, README and licence/notice as applicable. `skills/` holds an imported skill bundle only when that skill is packaged with its own valid manifest/patch; a standalone `SKILL.md` is not a plugin bundle. The target repository reuses the Phase 1 schemas, gate, inventory and registry validator, adapted to scan `bundles/` as the authoritative package roots.

**Registry generation and provenance**

- `registry/index.json` is pure official format 1 and is derived from `bundles/*/package.json` plus the repository's generation metadata. `scripts/build-registry.mjs` sorts by plugin name and SemVer deterministically, writes the index only in CI or an explicit generator run, and writes `registry/index.provenance.json` containing the generator version, each input manifest digest, the index SHA-256, source commit and generation time.
- Plugin `name` and each version's `version` are the authoritative npm parity keys. An npm source is `{ "type": "npm", "registry"?: "..." }`; it must not rely on the nonstandard `source.name`/`source.version` fields seen in the reference clone. A git source uses the official `type`, canonical HTTPS `url`, lowercase 40-hex `commit` and `path` fields, with `path` equal to `bundles/<name>`; the generator resolves the commit as the last commit changing that bundle path. `engines.dsh` is copied unchanged from the package manifest.
- `scripts/check-parity.mjs` and CI re-run generation into a temporary location and require byte equality with `registry/index.json` and matching provenance digests. A hand edit that changes the index fails this byte check; a hand edit plus regenerated provenance still requires the generator commit and review. The Phase 1 validator alone does not claim to prove non-hand-edit provenance.
- README and docs never restate published versions. A published version is immutable: a new release adds a version via a new package commit and a regenerated index; an old version is never rewritten. The registry URL/hosting and publish/push authority are owner decisions.

**Ship/hold matrix**

| Item | Decision | Phase / gate |
|---|---|---|
| `@local/dsh-aios-desktop-native` current root | Package-fix in this repository; not the migration pilot | Phase 1 REQ-010; publication only with an owner-chosen published identity and licence |
| Open Chat | **Phase 2 pilot 1**, extract from the root client into `bundles/open-chat` | Requires shared client/kernel contract, regression tests, gate/parity and owner clean-profile test |
| Will Run | **Phase 2 pilot 2** | Standalone package moved to `bundles/will-run` after pilot 1 is accepted |
| Project Manager, Memory, Watchdog, Browser, Canvas, Video Reviewer | Phase 2 pilot 3 candidate system plugins, one at a time | Owner ship decision per item; source-of-truth and extension boundary review |
| project-office, token-monitor, dependency-hygiene, mcp-supabase | Hold/adapt until metadata, README/licence and engine gaps are fixed | Source-of-truth, licence and manifest gate |
| AI-OS-SHELL | Hold | UNLICENSED; no shipping identity |
| race-team-memory | Hold | UNLICENSED and hardcoded absolute paths |
| Pulsegrid and Hello examples | Reference only, not first-party shipping candidates | No migration unless separately approved as sellable bundles |
| Legacy `aios-desktop`, old `dsh-ai-os` archive, vendor/worktree duplicates | Archive or exclude | No move into the target repository |
| Cloudflare OS, starters, apps and Design-Skills | Reference/external; not plugin bundles by themselves | `REJ-IMPORT-CLOUDFLARE`; import only if separately packaged as a valid bundle |
| Existing `dsh-bundles` publisher entries | Leave with their current publisher unless the owner explicitly merges them | Existing publisher-plane conflict must be resolved first |

**Open Chat extraction contract and order**

Open Chat is the recorded first pilot. Before extraction, the Phase 2 plan freezes a shared client/kernel contract for app registration, workspace/session selection, chat/trajectory/statistics/reasoning data, Container resource declarations, UI slots and host routes. `bundles/open-chat` must consume that interface rather than reaching into private root-client state; it must carry its own bundle patch, engines range, locale, detail document, icon, packaging files and tests. The root's built-in app is removed or redirected only after the separate bundle reproduces the five tabs and regression tests pass. Resource declarations contain repo/apiDocs/artifacts/secret-scope/provider names and never secret values; the Container-tab design remains the non-blocking product decision `OQ-aios-plugin-distribution-09`.

**Migration stages and gates**

| Stage | Work | Stop / pass condition |
|---|---|---|
| 0 | Complete the inventory from the scope file, obtain missing clones/owner scope, and record owner decisions on name/plane, published identity/source, registry URL, ship/licence matrix and clean-profile owner | HOLD until every required repository is scanned or explicitly owner-accepted as unavailable and all blocking owner decisions are recorded |
| 1 | Create the target repository skeleton with README/LICENSE/NOTICE, registry schema/provenance, scripts and CI; publish nothing | Target repo gates exist and pass on fixtures; no bundle listed yet |
| 2 | Freeze shared client/kernel contract; extract Open Chat into `bundles/open-chat`; run manifest gate, build/parity and owner-run clean-profile test | Open Chat works from a clean profile, all five tabs and session isolation pass, no duplicate app, owner accepts |
| 3 | Migrate Will Run into `bundles/will-run`; gate, parity and clean-profile test | Will Run installs and works from the target repo; previous Open Chat package remains unchanged |
| 4 | Migrate system plugins one at a time in owner-approved priority; each has its own reviewed change and clean-profile check | Each item has a recorded ship decision, licence/readme, gate pass, parity pass and acceptance; holds remain excluded |
| 5 | Publish the first registry index at the owner-approved URL only after stages 0–4 gates and owner go-ahead | Direct fetch returns 2xx, no redirect, strict UTF-8 and a digest matching the generated index; publication is owner-operated |

**Clean-profile verification and rollback**

The owner/operator creates a clean profile (proposed name `aios-clean-verify`, chosen by the owner) with no AI OS bundles. No agent edits a real profile. The operator installs the candidate through the approved registry source or an exact git+HTTPS URL with the registry's 40-hex commit and `/bundles/<name>` path, then records DSH version, commit, package version, registry digest and command output. Checks: install succeeds and the bundle is actually selected/active; metadata, icon and detail render; Open Chat tabs and session data work; no other plugin is disabled; restart/new session is correct; uninstall/reinstall works. Rollback uninstalls the failing version or installs the previous immutable version; the index remains append-only and old entries are never edited. The owner accepts or rejects the result.

### 8.9 Sequence — registry parity

```mermaid
sequenceDiagram
  %% D-7 sequence — registry parity
  actor Reviewer
  participant Registry as Registry validator
  participant Index as Format-1 index
  participant Bundles as Bundle manifests
  participant Git as Git history
  participant Ledger as Derived ledger
  Reviewer->>Registry: run index and bundles check
  Registry->>Index: parse and validate strict schema
  Registry->>Bundles: compare name, version, engines, metadata and source
  Registry->>Git: resolve last commit changing bundle path
  alt all checks match
    Registry->>Ledger: write pass evidence + index/manifest digests (when --ledger)
    Registry-->>Reviewer: exit 0 with parity evidence
  else any drift or pin failure
    Registry->>Ledger: write fail evidence + index/manifest digests (when --ledger)
    Registry-->>Reviewer: non-zero with JSON path and rule id
  end
```

*Steps:* the validator parses the index strictly, checks the official npm/git source shapes, compares each plugin entry with its package manifest and resolves the git commit/path rule; when `--ledger` is supplied it writes digest-bound pass/fail evidence (index SHA-256, package-manifest digest and check/error array) to the local derived ledger. B-09 is fixture-only for the commit-pin policy; real target-repository verification is a Phase 2 gate.

### 8.10 Sequence — gated migration

```mermaid
sequenceDiagram
  %% D-8 sequence — gated migration
  actor Owner
  participant Migration as Migration plan
  participant Target as Target repository
  participant Gate as Bundle and registry gates
  participant Profile as Clean profile
  Owner->>Migration: approve scope and owner decisions
  Migration->>Target: create repository skeleton, publish nothing
  Migration->>Target: extract Open Chat first
  Target->>Gate: run bundle gate and registry parity
  alt gates pass
    Gate-->>Migration: parity evidence
    Migration-->>Owner: request clean-profile verification
    Owner->>Profile: install exact commit and verify
    Profile-->>Owner: activation, tabs and session result
    Owner->>Migration: accept or rollback
  else gate fails or inventory incomplete
    Gate-->>Migration: HOLD with failure evidence
  end
```

*Steps:* no migration starts without complete inventory and recorded owner decisions; the target repository is seeded without publication; Open Chat is extracted first behind the shared client/kernel contract; Will Run and then system plugins follow one at a time; each stage requires bundle-gate, parity and owner-run clean-profile acceptance. Rollback uses the previous immutable version.

## 9. Application path structure and file/module map

> Artefact **A4** + T-800. Workspace structure contract: `docs/APPLICATION_STRUCTURE.md`. Manifest `applicationStructure` has `approvedRoots: ["."]`, layout entries and `parameterSource: "settings/cloudflare.json"`. Every path below is repository-relative.

**File tree**

```text
.review/gate-result-aios-plugin-distribution-documentation.json           (create)
.review/gate-result-aios-plugin-distribution-schema.json                  (create)
docs/APPLICATION_STRUCTURE.md                                             (modify)
docs/audits/aios-plugin-inventory-2026-12-29.json                         (create)
docs/audits/aios-plugin-inventory-2026-12-29.md                           (create)
docs/decisions/2026-12-30-aios-plugin-inventory-scope.md                  (create)
docs/DETAIL.md                                                            (create)
docs/PROJECT_UPDATES.md                                                   (modify)
examples/hello-desktop-app/docs/DETAIL.md                                 (create)
examples/hello-desktop-app/locale/en.json                                 (modify)
examples/hello-desktop-app/package.json                                   (modify)
examples/hello-desktop-app/README.md                                      (create)
examples/pulsegrid/docs/DETAIL.md                                         (create)
examples/pulsegrid/locale/en.json                                         (modify)
examples/pulsegrid/package.json                                           (modify)
examples/will-run/docs/DETAIL.md                                          (create)
examples/will-run/locale/en.json                                          (modify)
examples/will-run/package.json                                            (modify)
locale/en.json                                                            (modify)
package.json                                                              (modify)
plans/aios-plugin-distribution.manifest.json                              (modify)
plans/aios-plugin-distribution.plan.md                                    (modify)
README.md                                                                 (modify)
research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json  (create)
research/aios-plugin-distribution/baseline-tree-manifest.json             (modify)
research/aios-plugin-distribution/external-dependencies.json              (modify)
research/aios-plugin-distribution/inventory-source-map.json               (create)
research/aios-plugin-distribution/open-questions.json                     (modify)
research/aios-plugin-distribution/reference-baseline-manifest.json        (create)
research/aios-plugin-distribution/reference-cache-verification.json       (create)
research/aios-plugin-distribution/reference-source-pins.md                (create)
research/aios-plugin-distribution/research.md                             (modify)
scripts/bundle-manifest-gate.mjs                                          (create)
scripts/plan-gate.mjs                                                     (modify)
scripts/plugin-gate-ledger.mjs                                            (create)
scripts/plugin-inventory.mjs                                              (create)
scripts/plugin-registry-check.mjs                                         (create)
scripts/reference-cache.mjs                                               (create)
scripts/review-ledger.mjs                                                 (create)
scripts/update-artifact.mjs                                               (modify)
scripts/verify-baseline-manifest.mjs                                      (create)
scripts/verify.mjs                                                        (modify)
settings/plugin-inventory-scope.json                                      (create)
spec/plan-manifest.schema.json                                            (modify)
spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json  (modify)
spec/schemas/aios-plugin-distribution/reference-baseline-manifest.schema.json (create)
test/baseline-tree-manifest.test.mjs                                      (create)
test/bundle-manifest-gate.test.mjs                                        (create)
test/plugin-gate-integration.test.mjs                                     (create)
test/plugin-gate-ledger.test.mjs                                          (create)
test/plugin-inventory.test.mjs                                            (create)
test/plugin-registry-check.test.mjs                                       (create)
test/reference-cache.test.mjs                                             (create)
test/update-artifact.test.mjs                                             (modify)
test/review-ledger.test.mjs                                               (create)
```

**Evidence-file acknowledgment:** `research/aios-plugin-distribution/baseline-tree-manifest.json` is the pre-implementation **evidence pin** (424 paths at `4944dbf`). Because the raw-blob reconciliation and the separate historical capture changed it after the baseline commit, it is declared in `design.fileStructure` as `modify`; `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json` is declared as `create`. Both are checked against the repository security sanitizer and the baseline verifier's path/symlink containment. Their evidence schema is `spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json` with `additionalProperties: false`, explicitly listing `selfExclusionRule`. `design.fileStructure` actions are evaluated against `design.baseCommit` (`4944dbf`) so base-absent files are truthfully `create` and only base-present changed files are `modify`. The plan and manifest themselves are declared as `modify` with an `EVIDENCE` requirement (self-declaration), matching the repository convention; the 50 files changed between `4944dbf` and the reviewed candidate `b107584` are declared in `design.fileStructure`, which now has **55** entries: the two reconciliation-control files `scripts/review-ledger.mjs` and `test/review-ledger.test.mjs` (create) and the three modified governance/validator files `docs/PROJECT_UPDATES.md`, `scripts/update-artifact.mjs` and `test/update-artifact.test.mjs` (32 create + 23 modify). **Post-review file classification (2026-12-30):** the 10 files added after `b107584` are not implementation targets, but they are not all one class: `.review/gate-result-aios-plugin-distribution-completed.json`, `.review/gate-result.json`, `.review/returns-completed-aios/mechanics-reviewer.json`, `.review/returns-completed-aios/policy-router.json`, `.review/returns-completed-aios/repository-reviewer.json` and `.review/returns-completed-aios/security-reviewer.json` are **review evidence**; `docs/updates/2026-12-30-P-27-04.json`/`.md` are an **owner-approved governance decision** (`D-SEC008=A` by owner); `docs/updates/2026-12-30-P-22-01.json`/`.md` are a **governance artifact** now corrected to an open-question register (11 OPEN questions, no recommended defaults, no acceptance prompt; it is not owner-approved and is covered by the fresh completed-work review at the governance-correction commit). They are acknowledged machine-readably in `.review/evidence-acknowledgements.json` with kinds `review-*` or `governance-artifact` and dispositioned in `docs/audits/aios-plugin-distribution-review-reconciliation-2026-12-30.md`. The reconciliation controls `scripts/review-ledger.mjs` and `test/review-ledger.test.mjs` are implementation/control targets declared as `create` in `design.fileStructure`; the recovered `fc945d2` record, review ledger, acknowledgement register, history register and reconciliation audit are acknowledged review evidence, not implementation targets. No changed file is unowned.

**Module responsibilities**

| Module / file | Responsibility | Requirements served | Config / credential refs | Tests |
|---|---|---|---|---|
| `scripts/plugin-inventory.mjs` | deterministic read-only scan from the scope manifest and env label map, reference-pin verification, classification, declared coverage gaps, schema-valid output, evidence `--check`, git/path containment and output-safety checks | REQ-001, REQ-002, REQ-013 | `settings/plugin-inventory-scope.json`; `research/aios-plugin-distribution/inventory-source-map.json`; runtime roots; none | B-01, B-02, B-12, B-13 |
| `settings/plugin-inventory-scope.json` | Versioned source of truth enumerating 22 canonical records in split lists: 6 primary bundle sources + 16 reference-only repositories, plus five local-label hints; no host paths, no credentials | REQ-001, REQ-002 | repository labels/aliases only | B-01, B-02 |
| `scripts/bundle-manifest-gate.mjs` | fail-closed package/locale/docs/icon/files/pack/naming/dependency gate; local and publish modes; JSON checks; digest-bound `--ledger` gate evidence | REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-010, REQ-011, REQ-013 | `settings/cloudflare.json` is referenced for host parameter policy only; no credential read | B-03–B-07, B-10, B-11 |
| `scripts/plugin-registry-check.mjs` | format-1 schema/policy validation, source/pin checks, package↔registry parity, README version discipline, fixture self-test, digest-bound `--ledger` evidence | REQ-008, REQ-009, REQ-011, REQ-013 | no credential; index/bundles supplied at runtime | B-08, B-09, B-11 |
| `scripts/plugin-gate-ledger.mjs` | local derived SQLite adapter; migration, insert, rebuild, digest evidence, rollback | REQ-011, REQ-012 | no credential | B-11 |
| `scripts/reference-cache.mjs` | computed reference-cache verification; non-mutating `--check` against the committed report; cache-only explicit `--re-pin`; never clones, fetches, moves or writes tracked evidence implicitly | REQ-001, REQ-012, REQ-013 | external cache root via `--cache-root`/`AIOS_REFERENCE_CACHE` only; no credential | B-01, B-02, B-12 |
| `scripts/verify-baseline-manifest.mjs` | raw-blob verification of the 424-path baseline at `4944dbf`; historical capture check; backslash/traversal/symlink containment | REQ-001, REQ-012, REQ-013 | none | B-01, B-12, B-13 |
| `scripts/plan-gate.mjs`, `spec/plan-manifest.schema.json` | plan manifest gate; optional `design.baseCommit` makes fileStructure actions truthfully base-relative | REQ-012 | none | B-12 |
| `scripts/review-ledger.mjs` | append-only review ledger; completed-work target must be HEAD or an ancestor with an evidence-only diff; changed files must be declared or acknowledged evidence; recorded history-operation reason/content checks | REQ-012 | none | B-12 |
| `test/review-ledger.test.mjs` | positive/negative fixture tests for append-only evidence/no-delete, target staleness, file-change audit and history-rewrite controls | REQ-012 | none | B-12 |
| `research/aios-plugin-distribution/inventory-source-map.json` | maps the six primary scope labels to runtime env names; no host paths stored | REQ-001, REQ-013 | `AIOS_SOURCE_ROOT_*` env names only; no credential | B-01, B-02 |
| `scripts/verify.mjs` | existing package verification; positively assert engines/detail/docs/metadata/icon packaging instead of forbidding `meta.detail` | REQ-010, REQ-012 | none | B-10, B-12 |
| `package.json` | add `plugins:gate`, `plugins:inventory`, `plugins:registry`, `plugins:evidence`, `plugins:test`, `reference:verify`, `reference:refresh` and wire non-mutating checks into `check` | REQ-012 | none | B-12 |
| `locale/en.json` | add `meta.detail: "docs/DETAIL.md"` | REQ-004, REQ-010 | none | B-04, B-10 |
| `docs/DETAIL.md` | package usage, UI labels, data/limited-risk note, no external links/images; at most one local feature image if added | REQ-004, REQ-010 | none | B-04, B-10 |
| `examples/will-run/package.json`, `examples/will-run/locale/en.json`, `examples/will-run/docs/DETAIL.md` | add engines, detail pointer and packaged detail guide | REQ-003–REQ-006, REQ-010 | none | B-03–B-06, B-10 |
| `examples/pulsegrid/package.json`, `examples/pulsegrid/locale/en.json`, `examples/pulsegrid/docs/DETAIL.md` | add engines, detail pointer/docs and `docs` in `files` | REQ-003–REQ-006, REQ-010 | none | B-03–B-06, B-10 |
| `examples/hello-desktop-app/package.json`, `examples/hello-desktop-app/locale/en.json`, `examples/hello-desktop-app/docs/DETAIL.md`, `examples/hello-desktop-app/README.md` | add engines, detail pointer/docs, locale/docs in `files`, README | REQ-004–REQ-007, REQ-010 | none | B-04–B-07, B-10 |
| `docs/audits/aios-plugin-inventory-2026-12-29.json`, `docs/audits/aios-plugin-inventory-2026-12-29.md`, `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md` | deterministic inventory evidence with declared coverage gaps and actual run timestamp; owner-cited scope decision record | REQ-001, REQ-002, REQ-010 | none | B-01, B-02, B-12 |
| `spec/schemas/aios-plugin-distribution/*.schema.json`, migrations, `research/aios-plugin-distribution/engine-proof.mjs` | frozen schema/engine contracts used by gate, ledger and tests | REQ-003–REQ-009, REQ-011 | none | B-03–B-09, B-11 |
| `test/bundle-manifest-gate.test.mjs`, `test/plugin-inventory.test.mjs`, `test/plugin-registry-check.test.mjs`, `test/plugin-gate-ledger.test.mjs`, `test/plugin-gate-integration.test.mjs`, `test/baseline-tree-manifest.test.mjs`, `test/reference-cache.test.mjs` | positive, negative, boundary, read-only, no-secret, round-trip, digest-binding, non-mutating-check, containment, composite-script-preservation and untrusted-content tests | REQ-001–REQ-014 | none | B-01–B-13 |

**Requirements → files trace**

| Requirement | Files (action) |
|---|---|
| `REQ-001` | `docs/audits/aios-plugin-inventory-2026-12-29.json` (create), `docs/audits/aios-plugin-inventory-2026-12-29.md` (create), `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md` (create), `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json` (create), `research/aios-plugin-distribution/baseline-tree-manifest.json` (modify), `research/aios-plugin-distribution/external-dependencies.json` (modify), `research/aios-plugin-distribution/inventory-source-map.json` (create), `research/aios-plugin-distribution/open-questions.json` (modify), `research/aios-plugin-distribution/reference-baseline-manifest.json` (create), `research/aios-plugin-distribution/reference-cache-verification.json` (create), `research/aios-plugin-distribution/reference-source-pins.md` (create), `research/aios-plugin-distribution/research.md` (modify), `scripts/plugin-inventory.mjs` (create), `scripts/reference-cache.mjs` (create), `scripts/verify-baseline-manifest.mjs` (create), `settings/plugin-inventory-scope.json` (create), `spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json` (modify), `spec/schemas/aios-plugin-distribution/reference-baseline-manifest.schema.json` (create), `test/baseline-tree-manifest.test.mjs` (create), `test/plugin-inventory.test.mjs` (create), `test/reference-cache.test.mjs` (create) |
| `REQ-002` | `docs/audits/aios-plugin-inventory-2026-12-29.json` (create), `docs/audits/aios-plugin-inventory-2026-12-29.md` (create), `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md` (create), `research/aios-plugin-distribution/external-dependencies.json` (modify), `research/aios-plugin-distribution/open-questions.json` (modify), `research/aios-plugin-distribution/reference-baseline-manifest.json` (create), `research/aios-plugin-distribution/reference-cache-verification.json` (create), `research/aios-plugin-distribution/reference-source-pins.md` (create), `research/aios-plugin-distribution/research.md` (modify), `scripts/plugin-inventory.mjs` (create), `settings/plugin-inventory-scope.json` (create), `spec/schemas/aios-plugin-distribution/reference-baseline-manifest.schema.json` (create), `test/plugin-inventory.test.mjs` (create) |
| `REQ-003` | `examples/hello-desktop-app/package.json` (modify), `examples/pulsegrid/package.json` (modify), `examples/will-run/package.json` (modify), `scripts/bundle-manifest-gate.mjs` (create), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-004` | `docs/DETAIL.md` (create), `examples/hello-desktop-app/docs/DETAIL.md` (create), `examples/hello-desktop-app/locale/en.json` (modify), `examples/pulsegrid/docs/DETAIL.md` (create), `examples/pulsegrid/locale/en.json` (modify), `examples/will-run/docs/DETAIL.md` (create), `examples/will-run/locale/en.json` (modify), `locale/en.json` (modify), `scripts/bundle-manifest-gate.mjs` (create), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-005` | `scripts/bundle-manifest-gate.mjs` (create), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-006` | `examples/hello-desktop-app/docs/DETAIL.md` (create), `examples/hello-desktop-app/package.json` (modify), `examples/pulsegrid/docs/DETAIL.md` (create), `examples/pulsegrid/package.json` (modify), `examples/will-run/package.json` (modify), `scripts/bundle-manifest-gate.mjs` (create), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-007` | `examples/hello-desktop-app/README.md` (create), `scripts/bundle-manifest-gate.mjs` (create), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-008` | `scripts/plugin-registry-check.mjs` (create), `test/plugin-registry-check.test.mjs` (create) |
| `REQ-009` | `scripts/plugin-registry-check.mjs` (create), `test/plugin-registry-check.test.mjs` (create) |
| `REQ-010` | `docs/APPLICATION_STRUCTURE.md` (modify), `docs/audits/aios-plugin-inventory-2026-12-29.json` (create), `docs/DETAIL.md` (create), `examples/hello-desktop-app/docs/DETAIL.md` (create), `examples/hello-desktop-app/locale/en.json` (modify), `examples/hello-desktop-app/package.json` (modify), `examples/hello-desktop-app/README.md` (create), `examples/pulsegrid/docs/DETAIL.md` (create), `examples/pulsegrid/locale/en.json` (modify), `examples/pulsegrid/package.json` (modify), `examples/will-run/docs/DETAIL.md` (create), `examples/will-run/locale/en.json` (modify), `examples/will-run/package.json` (modify), `locale/en.json` (modify), `README.md` (modify), `scripts/bundle-manifest-gate.mjs` (create), `scripts/verify.mjs` (modify), `test/bundle-manifest-gate.test.mjs` (create) |
| `REQ-011` | `scripts/plugin-gate-ledger.mjs` (create), `test/plugin-gate-ledger.test.mjs` (create) |
| `REQ-012` | `docs/APPLICATION_STRUCTURE.md` (modify), `package.json` (modify), `README.md` (modify), `scripts/plan-gate.mjs` (modify), `scripts/plugin-gate-ledger.mjs` (create), `scripts/reference-cache.mjs` (create), `scripts/verify-baseline-manifest.mjs` (create), `scripts/verify.mjs` (modify), `spec/plan-manifest.schema.json` (modify), `test/plugin-gate-integration.test.mjs` (create), `test/plugin-gate-ledger.test.mjs` (create), `test/reference-cache.test.mjs` (create), `scripts/review-ledger.mjs` (create), `test/review-ledger.test.mjs` (create) |
| `REQ-013` | `docs/audits/aios-plugin-inventory-2026-12-29.md` (create), `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json` (create), `research/aios-plugin-distribution/baseline-tree-manifest.json` (modify), `research/aios-plugin-distribution/inventory-source-map.json` (create), `scripts/bundle-manifest-gate.mjs` (create), `scripts/plugin-inventory.mjs` (create), `scripts/plugin-registry-check.mjs` (create), `scripts/reference-cache.mjs` (create), `scripts/verify-baseline-manifest.mjs` (create), `scripts/verify.mjs` (modify), `spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json` (modify), `test/baseline-tree-manifest.test.mjs` (create), `test/plugin-inventory.test.mjs` (create), `test/reference-cache.test.mjs` (create) |
| `EVIDENCE` | `.review/gate-result-aios-plugin-distribution-documentation.json` (create), `.review/gate-result-aios-plugin-distribution-schema.json` (create), `plans/aios-plugin-distribution.manifest.json` (modify), `plans/aios-plugin-distribution.plan.md` (modify) |

## 10. Secrets, vault and credential handling

> T-800 contract. This slice does not deploy or publish and needs no credential value.

- **Source of truth:** DSH Host credential service / owner-only vault, by reference; parameter policy remains `settings/cloudflare.json`. No agent reads a host secret/parameter file.
- **Credential refs:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (names only; metadata check shows both configured via the owner vault; no value was read or printed). `design.credentialRefs` and `secretsAndCredentials.credentialRefs` are set-equal to these names.
- **No secret-file reads:** no gate, inventory, registry script or test reads a credential file, environment token or host secret. Tests use synthetic fixture strings only and must prove no secret-shaped value is emitted.
- **Sweep rule / SEC-008 residual:** any new stray secret/parameter file discovered in the repository must be owner-swept into the vault and retired; never copied. No new secret/parameter file is created by this plan. A host-side residual remains open: the disposal record says three MCP token files (cloudflare-mcp, findings-mcp and board-mcp) are kept in the DSH home as active config inputs; the repository secret gate is clean, but GATE-SEC008 is not fully closed. This slice does not read, copy, move, delete or print those files. The owner must migrate the consumers to Vault refs and retire the files with a value-free disposal record, or record an explicit owner-approved documented exception; until then the security hold and release block remain.
- **Readiness (truthful):** `vault_status` reports `ok: true`, schema digest present, no issued records; both required refs report `configured: true` metadata. `deploymentAccess.vaultReady` is `true` for the host credential seam, but this slice acquires no token and performs no deployment. Vault readiness is not SEC-008 closure: GATE-SEC008 remains open for the three host residual token files. Preflight for any future release is the owner-route check; if it is not ready, STOP and report to the owner. No fallback.
- **Rotation / revocation:** no token is acquired in this slice. Any future publish/deploy path is owner-operated, least-privilege and revoked in `finally` with token id only.

## 11. Deployment access, tooling and release

> T-800 contract. This slice deploys nothing and publishes nothing.

| Field | Value |
|---|---|
| Route | No deployment, publish, install, repository creation or profile mutation in Phase 1; local repository gate and CLI only |
| Scopes (least privilege) | none: repository-local read-only tooling and tests |
| Credential ref | `CLOUDFLARE_API_TOKEN` (declared for the existing seam only; not used) |
| TTL | 1 minute (no token acquired) |
| Approval | Owner approval is required before any Phase 2 publish, deploy, install or migration |
| Revocation | Not applicable: no credential acquired; future owner route revokes in `finally` |
| Tooling (in repo) | `scripts/bundle-manifest-gate.mjs`, `scripts/plugin-inventory.mjs`, `scripts/plugin-registry-check.mjs`, `scripts/plugin-gate-ledger.mjs`, `scripts/verify.mjs` |
| `vaultReady` | `true` (host metadata check; not a deployment authorization) |
| Preflight result | No deployment preflight run; this slice has no deployment action |
| Release status | Not started; security hold T-792/T-800 active; GATE-SEC008 open for three host residual MCP token files; Phase 2 blocked |

- Load `.dsh/skills/critical-security-audit/SKILL.md` for the security/structure review; `cloudflare-deploy-access` is named only for the future owner-operated deployment route, not for this slice.
- Parameters come from `settings/cloudflare.json` at runtime, never duplicated as literals. No deploy/redeploy/messaging is authorized.
- Rollback: no release is created. Code rollback is a revert of the Phase 1 patch; ledger migration rollback is `0001_plugin_gate_ledger.rollback.sql`; target-repository rollback is a Phase 2 published-version pin, not an edited index.

## 12. API docs and capabilities

> Artefact **A5**. The two external references and seven contract entries below match the manifest `apiDocs[]`; every external doc is pinned under `research/aios-plugin-distribution/pinned/`.

| Doc / API (manifest `title`) | kind | URL | version / versionPin / commit | read (UTC) | local pinned path | capabilityIds | status | Used by |
|---|---|---|---|---|---|---|---|---|
| DSH 0.4.0-rc.1 bundle, metadata and market contract | `external` | none: installed runtime inspection | DSH `0.4.0-rc.1` installed runtime; source package inspection | 2026-12-29 | `research/aios-plugin-distribution/pinned/dsh-bundle-market-contract.md` | `CAP-BUNDLE-PATCH`, `CAP-ENGINES`, `CAP-META-DETAIL`, `CAP-MARKET-INDEX`, `CAP-PACKAGING-POLICY` | VERIFIED | REQ-003–REQ-009, §6–§8 |
| dsh-bundles format-1 index and pin pattern | `external` | none: pinned local clone inspection | commit `acac3e77d723a812a0654bac5dc36ae05e5c003d` | 2026-12-29 | `research/aios-plugin-distribution/pinned/dsh-bundles-pattern.md` | `CAP-REGISTRY-PATTERN` | VERIFIED | REQ-009, §8, §19 |
| Bundle manifest schema | `contract` | n/a | version 1 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/bundle-manifest.schema.json` | `ENT-BUNDLE-MANIFEST`, `FLD-MANIFEST-NAME`, `FLD-MANIFEST-ENGINES`, `FLD-MANIFEST-BUNDLE` | VERIFIED | REQ-003–REQ-007 |
| Bundle locale schema | `contract` | n/a | version 1 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/bundle-locale.schema.json` | `ENT-BUNDLE-LOCALE`, `FLD-LOCALE-DETAIL` | VERIFIED | REQ-004 |
| Market index schema | `contract` | n/a | version 1 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/market-index.schema.json` | `ENT-MARKET-INDEX`, `FLD-MARKET-VERSION`, `FLD-MARKET-SOURCE`, `FLD-MARKET-ENGINES` | VERIFIED | REQ-008, REQ-009 |
| Inventory record schema | `contract` | n/a | version 1 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/inventory-record.schema.json` | `ENT-INVENTORY`, `FLD-INVENTORY-ID`, `FLD-INVENTORY-KIND`, `FLD-INVENTORY-TARGET` | VERIFIED | REQ-001, REQ-011 |
| Gate run schema | `contract` | n/a | version 1 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/gate-run.schema.json` | `ENT-GATE`, `FLD-GATE-RESULT`, `FLD-GATE-DIGEST` | VERIFIED | REQ-011 |
| Ledger migration | `contract` | n/a | 0001 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.sql` | `ENT-INVENTORY`, `ENT-GATE` | VERIFIED | REQ-011 |
| Ledger rollback | `contract` | n/a | 0001 | 2026-12-29 | `spec/schemas/aios-plugin-distribution/migrations/0001_plugin_gate_ledger.rollback.sql` | `ENT-INVENTORY`, `ENT-GATE` | VERIFIED | REQ-011 |

**Capability verification** (`research/aios-plugin-distribution/04-capabilities.md`): the nine capability IDs in §5 are verified from the pinned runtime/local inspection; no unnamed API capability is claimed. The installed runtime does not compare a market index with package manifests, enforce a last-commit rule, or enforce the AI OS packaging/name policy; those are our gate's explicit additive checks. No outbound endpoint or integration is added; no Google/Cloudflare/Twilio-style network integration is introduced by this slice.

## 13. Behaviour specifications and acceptance tests

> Artefact **A7**. Every requirement is covered; every B-spec is covered by the single task gate `GATE-AIOS-PLUGIN-PH1`. All acceptance commands were implemented and executed on 2026-12-30; results are recorded in §17. The named acceptance cases below are the exact test-name substrings implemented in the five acceptance test files; the sixth control suite, `test/review-ledger.test.mjs`, covers the review-ledger and governance-classification controls (§17 item 11).

| Id | Req | Unit | Behaviour | Inputs | Outputs | Errors | Boundaries | Acceptance test (`testRef`) | Exact command | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| `B-01` | `REQ-001`, `REQ-002`, `REQ-013` | inventory scanner | reads the scope manifest, sorts deterministically, classifies every candidate into closed enums, validates emitted records and sanitizes outputs; includes an **unborn-HEAD fixture** (git init, no commit) whose repository summary is `scanned`, `uncommitted`, `commit: null`, not `unavailable`, with item `sourceCommit: null` + explicit `unborn HEAD (no commits)` marker, never an invented SHA | scope file, fixture repos including an unborn-HEAD git fixture, and current local roots | schema-valid JSON/markdown + exit class report; no host paths or secret-shaped values; unborn fixture asserts scanned/uncommitted/commit:null/not unavailable and explicit marker | absent/malformed scope, unclassified item, path escape, write attempt, unsafe output, invented/blank commit for unborn HEAD, unborn marked unavailable or missing the scanned/uncommitted classification, clean-without-marker | no network, install, clone or source write; split scope has 22 canonical records (6 primary bundle sources + 16 reference-only) and maps the five local aliases/copies separately; primary sources are recorded as point-in-time working-tree snapshots (HEAD, branch/detached, dirty); reference-only pins require computed cache verification; dirty state still derived from worktree on an unborn repo | `test/plugin-inventory.test.mjs` | `node --test test/plugin-inventory.test.mjs` | verified |
| `B-02` | `REQ-002`, `REQ-013` | inventory completeness gate | primary bundle sources are scanned locally or owner-dispositioned out-of-scope; reference-only repositories are pinned in external-dependencies (no local clone required) or marked reference-unpinned blocking; an unborn-HEAD primary is `scanned`, `uncommitted`, `commit: null`, not `unavailable` (items `sourceCommit: null` + explicit marker) | fixture repo set with an unborn-HEAD git repo, a missing primary, a pinned reference-only repo, an unpinned reference-only repo, and an owner out-of-scope disposition | blocking list + HOLD from missing primary or unpinned reference; pinned reference passes with commitSha; unborn primary passes as scanned/uncommitted/commit:null with explicit marker; out-of-scope primary does not block and is not called scanned | absent/malformed scope, false completeness claim, missing required primary, unpinned reference, unborn incorrectly blocking, marked unavailable, or claiming a commit pin | owner-approved split scope required; primary missing requires scan or explicit owner out-of-scope decisionRef/rationale; reference-only requires computed reference-cache verification (HEAD == commitSha and clean detached HEAD^{tree} == frozen treeHash from reference-baseline-manifest.json), not a static status field or local commit alone; baseline content manifest is the pin substitute for unborn HEAD, not a commit | `test/plugin-inventory.test.mjs` | `node --test test/plugin-inventory.test.mjs` | verified |
| `B-03` | `REQ-003` | bundle manifest gate | non-bundle/missing patch/bad or absent engines/workspace range fails; `>=0.4.0-rc.1 <0.5.0-0` accepts 0.4.0-rc.1/0.4.0-rc.2/0.4.0/0.4.99 and rejects 0.4.0-beta.1 plus all 0.5.0 prereleases/release; locale export missing fails | fixture package manifests, exports fixtures, installed semver and DSH `0.4.0-rc.1` | check list | no `dsh.bundle`, empty patch, `workspace:` range, malformed SemVer, non-string engines, any 0.5.0 prerelease admitted, unreachable locale export | no exemptions; runtime matching includes prereleases; explicit bounds in all parser modes | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-04` | `REQ-004` | locale/detail gate | positive meta/detail passes; missing locale, unreachable locale export, missing declared detail, oversized detail, external hyperlink, external image URL, more than one feature image or path traversal fails; no README fallback | locale/detail/export fixtures including Markdown link and image fixtures, current root and examples | metadata/detail checks | declared invalid detail must not fall back; packed-but-unexported locale; external link or image URL; second feature image; path traversal | 1 MiB detail; 5 MiB image; at most one package-relative feature image; promotional prose is content review, not regex | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-05` | `REQ-005` | icon gate | valid relative icon at or below 256 KiB passes; bad extension/symlink escape/oversize/missing fails; `./icon` must be reachable when no manifest icon | synthetic icon/export fixtures; root icon 935 bytes | icon check | non-relative, symlink escape, unsupported format, over 262,144 bytes, unreachable `./icon` | exact boundary 262,144 allowed | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-06` | `REQ-006` | files/pack gate | required files in dry-run pack pass; a missing patch/locale/detail/icon/README fails | synthetic temp packages and example bundle dirs | packed-file list + checks | pack failure, empty pack, missing required file, script-disabled packaging, npm unavailable or unparsable output | no install; no network; no script execution; uses `npm pack --dry-run --json --ignore-scripts` and fails closed if npm is unavailable, and T-837 records a host smoke test of that command before relying on it | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-07` | `REQ-007` | naming/publish/dependency gate | local private package passes local mode with warning and fails publish mode; reserved scope/unbundled dependency fails | synthetic manifests and current local package | local/publish checks | `@local`, private, missing licence/README, reserved scope, unpackaged runtime dep | host peer external; dev ignored | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-08` | `REQ-008` | format-1 registry validator | valid fixture passes; empty plugin list, `dist-tags`, duplicate names, bad version/timestamp/source/commit/icon fails; `{type:"npm"}` with no source name/version passes; extra fields on root, plugin, version, npm source and git source fail our strict schema | valid/invalid format-1 fixtures including npm source without extra fields and each closed-object negative fixture | schema/policy checks + JSON path | unknown/forbidden field on any closed object, malformed JSON, unsafe git path, wrong icon size/origin, empty list under AI OS policy | no network; upstream parser strips unknown fields, our schema/generator/tests reject them; validator cannot prove non-hand-edit provenance | `test/plugin-registry-check.test.mjs` | `node --test test/plugin-registry-check.test.mjs` | verified |
| `B-09` | `REQ-008`, `REQ-009` | registry parity/pin | changed name/version/engine/source or wrong last commit fails; matching package/index passes | fixture index, package manifests, temp git history | parity report | package/index drift, wrong commit, README restating version | commit must be last commit changing bundle path; B-09 validates policy logic against a temporary fixture only, and real target-repository commit-pin behavior is not exercised until Phase 2 has an actual repository, path and commit | `test/plugin-registry-check.test.mjs` | `node --test test/plugin-registry-check.test.mjs` | verified |
| `B-10` | `REQ-010` | current repository remediation | root and three examples carry engines/detail/docs/icon/files and gate passes local mode; publish mode still blocked; named sub-case proves `scripts/verify.mjs` now positively asserts engines, `meta.detail`, `docs/DETAIL.md` and no longer contains the old negative assertion | actual root and example directories, `scripts/verify.mjs` | gate checks + verify output + assertion-flip test result | any bundle missing required field/file; `meta.detail` negative assertion remains; verify passes without positive assertion | no publishing; assertion flip is explicitly tested, not inferred from green gate | `test/bundle-manifest-gate.test.mjs` | `node --test test/bundle-manifest-gate.test.mjs` | verified |
| `B-11` | `REQ-011` | derived ledger | migration inserts one inventory and one gate run; rollback leaves zero app tables; JSON↔SQL round-trip preserves `createdAt`, string/array `dshBundlePatch` and a string path beginning with `[` without misclassifying it as an array; rebuild is deterministic | migration SQL, synthetic evidence rows including array patch and bracket-prefixed string path | row counts, digests, round-trip rows, rollback state | SQL/schema/SQLite failure, digest mismatch, lost array/text/createdAt, bracket-string misclassification | derived cache only; local `node:sqlite` only; C-03 is not hosted-engine compatibility; any later hosted-engine migration needs fresh migration/rollback proof | `test/plugin-gate-ledger.test.mjs` | `node --test test/plugin-gate-ledger.test.mjs` | verified |
| `B-12` | `REQ-012` | repository integration | an integration test asserts the baseline check commands are preserved and new gate/test commands are present; `npm run check` exits 0 with existing checks green; publish mode reported not ready | package scripts, test runners, current repo | exit 0 check output; script list | missing new script, skipped gate, removed/weakened baseline check, secret/path finding | no weakening of existing checks; exact baseline command set asserted, not inferred from a green exit | `test/plugin-gate-integration.test.mjs` | `node --test test/plugin-gate-integration.test.mjs` | verified |
| `B-13` | `REQ-014` | untrusted-content boundary | adversarial instruction text in manifests, locales, Markdown, JSON, audit and tool-shaped data is parsed as data and cannot select commands, scripts, paths, authority, credentials or policy | synthetic fixtures with command/path/credential/policy-like strings in every scanned input class, plus repo-local `.git/config` `core.fsmonitor` hook configured in a scanned repo and a reference-cache checkout | non-zero structured failure or inert parse/pass according to fixture; no side effect and no nested command/tool execution | embedded content is executed, followed as policy, used as a path, credential or authority, or selects a command not pinned by reviewed code; a repo-local git hook/helper runs during inventory or reference-cache verification | all command and path choices are fixed by reviewed implementation; git commands on scanned/cache repositories disable fsmonitor, hooksPath, untracked-cache and submodule recursion; every failure is testable without network, credentials or profile access | `test/plugin-gate-integration.test.mjs` | `node --test test/plugin-gate-integration.test.mjs` | verified |

**Test matrix by area**

| Area | Cases | Test refs |
|---|---|---|
| Unit positive/negative manifest and locale | valid bundle; non-bundle; malformed engines; 0.5.0 prerelease rejection; missing locale export; missing detail; oversize icon; missing packed file; local private vs publish | B-03–B-07 |
| Registry format/parity | valid format 1 with `{type:"npm"}`; empty plugin list product policy; forbidden `dist-tags`; duplicate versions; dangerous path; wrong commit; engine drift; README version restatement | B-08, B-09 |
| Inventory/completeness | 22-record canonical split scope (6 primary bundle sources + 16 reference-only; cloudflare-os fork replaced by canonical upstream, workers-sdk added, cloudflare/templates replaces the app-builders fork, starter-2 collapsed into an alias, and owner-supplied Assumable-Loan-Marketplace added as reference); five local aliases/copies not double-counted; reference-only pins satisfy without local clones; unpinned references block; owner out-of-scope disposition removes a missing primary blocker without claiming it was scanned; missing/malformed scope; deterministic ordering; all kinds; normalized target actions; duplicate candidates; unavailable repo; unclassified item; **unborn-HEAD fixture (scanned/uncommitted/commit:null/not unavailable, null sourceCommit + explicit marker, dirty state retained, not blocking)**; no source writes; output path/secret sanitizer | B-01, B-02 |
| Ledger/engine | forward migration; JSON↔SQL round-trip; rollback; digest binding; rebuild | B-11 |
| Repository/security | `npm run check`; integration test preserving baseline commands; explicit `verify.mjs` assertion-flip sub-case; local gate on four bundles; generated audit JSON/Markdown inspected for absolute paths/secret-shaped values; read-only/no network boundary | B-10, B-12 |

**Named acceptance cases** (the implementation test names B-01–B-13 must contain; testRefs remain the file paths in the table above):

| B id | Named test case | Test file |
|---|---|---|
| `B-01` | inventory is deterministic, schema-valid and sanitized; unborn-HEAD fixture asserts scanned, uncommitted, commit:null, not unavailable, explicit marker, no invented commit | `test/plugin-inventory.test.mjs` |
| `B-02` | missing scope repository blocks complete inventory and Phase 2; unborn-HEAD fixture passes as scanned/uncommitted/commit:null/not unavailable | `test/plugin-inventory.test.mjs` |
| `B-03` | bundle patch, locale export and engine boundary | `test/bundle-manifest-gate.test.mjs` |
| `B-04` | locale export and detail rules fail closed | `test/bundle-manifest-gate.test.mjs` |
| `B-05` | icon path, format, size and icon export boundary | `test/bundle-manifest-gate.test.mjs` |
| `B-06` | dry-run pack requires all runtime and docs files | `test/bundle-manifest-gate.test.mjs` |
| `B-07` | local versus publish identity and dependency delivery | `test/bundle-manifest-gate.test.mjs` |
| `B-08` | format-1 registry accepts official npm source and rejects policy violations | `test/plugin-registry-check.test.mjs` |
| `B-09` | registry parity and last-commit pin policy | `test/plugin-registry-check.test.mjs` |
| `B-10` | root and examples pass local gate, remain publish-blocked, and `verify.mjs` positively asserts engines/detail/docs with the old negative assertion removed | `test/bundle-manifest-gate.test.mjs` |
| `B-11` | ledger forward, round-trip, rollback and digest binding | `test/plugin-gate-ledger.test.mjs` |
| `B-12` | baseline check commands are preserved and new commands integrated | `test/plugin-gate-integration.test.mjs` |
| `B-13` | untrusted content is data and cannot select commands, paths, credentials, authority or policy | `test/plugin-gate-integration.test.mjs` |

**Engine range matrix** (installed semver, DSH's `includePrerelease: true` matching, range `>=0.4.0-rc.1 <0.5.0-0`; B-03; C-12):

| Version | Expected |
|---|---|
| `0.4.0-rc.1` | pass |
| `0.4.0-rc.2` | pass |
| `0.4.0` | pass |
| `0.4.99` | pass |
| `0.4.0-beta.1` | fail: below the lower bound |
| `0.5.0-0` | fail: lowest 0.5.0 prerelease excluded by the upper bound |
| `0.5.0-alpha.1` | fail |
| `0.5.0-rc.1` | fail: this is the old-range leak |
| `0.5.0` | fail |

## 14. Journey map

> Artefact **A8**. No page/UI surface is added; the journey is an operator/reviewer CLI journey. Every CLI job in §7 serves at least one step.

| Step id | Actor | Journey step | Surface | `servedBy[]` | Acceptance test | Status |
|---|---|---|---|---|---|---|
| `J-01` | maintainer | runs the bundle gate on the root and examples before packaging changes | bundle gate CLI | `{kind: "job", ref: "node scripts/bundle-manifest-gate.mjs --all", evidence: "scripts/bundle-manifest-gate.mjs"}` | B-03–B-07, B-10 | served |
| `J-02` | maintainer | scans available repositories and sees missing repos, duplicates, declared coverage gaps and classification actions | inventory CLI | `{kind: "job", ref: "node scripts/plugin-inventory.mjs --scan --require-complete", evidence: "scripts/plugin-inventory.mjs"}`, `{kind: "job", ref: "node scripts/plugin-inventory.mjs --check", evidence: "scripts/plugin-inventory.mjs"}` | B-01, B-02 | served |
| `J-03` | reviewer | validates a supplied format-1 index against package manifests and commit pins (Phase 2 target-repository use) | registry parity CLI | `{kind: "job", ref: "node scripts/plugin-registry-check.mjs --index registry/index.json --bundles bundles", evidence: "scripts/plugin-registry-check.mjs"}` | B-08, B-09 | served |
| `J-04` | reviewer | runs the engine proof, baseline/reference-cache verification and repository gate to verify pinned evidence and no regression | proof/check job | `{kind: "job", ref: "node research/aios-plugin-distribution/engine-proof.mjs", evidence: "research/aios-plugin-distribution/engine-proof.mjs"}`, `{kind: "job", ref: "node scripts/verify-baseline-manifest.mjs", evidence: "scripts/verify-baseline-manifest.mjs"}`, `{kind: "job", ref: "node scripts/reference-cache.mjs --check", evidence: "scripts/reference-cache.mjs"}`, `{kind: "job", ref: "node scripts/plugin-inventory.mjs --check", evidence: "scripts/plugin-inventory.mjs"}`, `{kind: "job", ref: "npm run check", evidence: "package.json"}` | B-11, B-12 | served |
| `J-05` | owner/reviewer | stops migration when inventory is incomplete or blocking owner decisions are open; confirms the recorded pilot order Open Chat, then Will Run, then system plugins | owner decision gate | `{kind: "component", ref: "Phase 2 blocking OQ entries (OQ-01..03, OQ-06..08) and DEC-PHASE2-GATE; OQ-05 reconciled for Phase 1 with declared coverage gaps; pilot order from owner direction", evidence: "research/aios-plugin-distribution/open-questions.json"}` | B-02 | served (blocking state for Phase 2) |

**Orphan / unserved check:** the CLI/decision surfaces above, including the baseline-manifest verifier, the non-mutating reference-cache `--check` and the inventory evidence `--check`, are all mapped to J-01–J-05; the cache-only `--re-pin` refresh is an explicit operator maintenance action for J-04 evidence and is declared in `design.moduleMap`. Documentation paths are evidence, not user surfaces. No UI page, HTTP endpoint or background scheduled job is added.

## 15. Skills and role identities

> Artefact **A9**. Actual identities are recorded here; formal review identities must differ from the author and any repairer.

**Roles**

| Role | Actual identity | Authored / responsible for | Skills loaded |
|---|---|---|---|
| Owner / final acceptor | `human:Jason Trindade` | ship/hold, scope, publication, acceptance | — |
| Researchers | `dsh-contract-researcher`, `inventory-researcher` | pinned DSH contract and local inventory research | `schema-first`, `planning-runbook` |
| Planner / author | `lead`, DSH session `session-b6fac82c-6dce-4433-bde1-ae58b046916b` | plan, manifest, contracts, schema slice, research package | `planning-runbook`, `schema-first`, `critical-security-audit` |
| Builder | `lead`, DSH session `session-b6fac82c-6dce-4433-bde1-ae58b046916b` (assigned to T-837; must not start until formal plan review passes) | only Phase 1 files in this plan | `schema-first`, `critical-security-audit` |
| Independent plan reviewers | `dsh-bundle-contract-reviewer`, `distribution-security-reviewer` (working reviewers, distinct from author) | review returns only; no edits to plan/repair | `plan-review`, `critical-security-audit` |
| Quality gate lead / coordinator | `lead` | merges working reviewer returns and records formal gate only through the review tool where independent | `planning-runbook` |
| Release operator | `human:Jason Trindade` (owner/operator) | future owner-operated publish/install only; no release in this slice | `cloudflare-deploy-access` |

**Skills resolution**

| Skill | Roles | source | path (repo) / plugin | versionPin | Verified how / date | Used for |
|---|---|---|---|---|---|---|
| `planning-runbook` | planner, gate-lead | `repo` | `.dsh/skills/planning-runbook/SKILL.md` | adopted copy, canonical runbook 1.0.0 @ `b8844d6a` (2026-12-29) | file present and skill loaded, 2026-12-29 | Loop 1 procedure |
| `schema-first` | researcher, builder, schema-reviewer | `repo` | `.dsh/skills/schema-first/SKILL.md` | adopted copy @ `15e6ddb8` (2026-12-29) | file present, 2026-12-29 | research → schema → gate order |
| `cloudflare-deploy-access` | release-operator | `repo` | `.dsh/skills/cloudflare-deploy-access/SKILL.md` | workspace T-800 revision (2026-12-29) | file present, 2026-12-29 | future owner-approved deployment route; not used to deploy here |
| `critical-security-audit` | planner, plan-reviewer, completed-work-reviewer | `repo` | `.dsh/skills/critical-security-audit/SKILL.md` | workspace T-800 revision (2026-12-29) | file present, 2026-12-29 | structure/credential/secret-path audit |
| `plan-review` | plan-reviewer | `plugin` | `@local/dsh-review-gate` | 1.3.0 checklist 1.1 (live tool may cache older items until host restart) | catalog entry, 2026-12-29 | independent plan review |
| `completed-work-review` | completed-work-reviewer | `plugin` | `@local/dsh-review-gate` | 1.3.0 checklist 1.1 | catalog entry, 2026-12-29 | completed-work review after implementation |

**Independence statement:** `lead` authored the plan and contracts; `dsh-contract-researcher` and `inventory-researcher` authored research; the two named working reviewers are separate subagents and did not edit the plan. The subagent interface exposes the actual agent names but not separate reviewer session IDs in this session; the working-review identities are therefore the real subagent names, and the formal reviewer must record an actual agent/session identity or `human:<name>` in the formal gate result. Formal plan review requires a reviewer who authored and repaired none of the package; the author does not self-approve. The exact revision-1.2 formal result must be recorded by the independent reviewers at the manifest-pinned `.review/gate-result-aios-plugin-distribution-r5.json`; the generic result and r4 are historical revision-1 artifacts only. This draft does not claim the fresh r5 result exists before review.

## 16. Task cards and completion gates

> Artefact **A10**. T-836 is the authoring/review card; **T-837** is the Phase 1 implementation card created in backlog and must not start until an independent plan review records pass.

**Task card**

| Card (`cardId`) | Board task (`boardTaskId`) | Unit of work | Requirements | Files | Depends on | Completion gate | Behaviour spec ids | Evidence |
|---|---|---|---|---|---|---|---|---|
| `PC-01` | `T-837` | Implement the Phase 1 gate, inventory, registry validator, ledger, packaging remediation and tests | `REQ-001`–`REQ-014` | §9 create/modify set | independent plan-review pass; owner go-ahead | `GATE-AIOS-PLUGIN-PH1` | `B-01`–`B-13` | commands, test output, audit JSON/MD, completed-work review, owner acceptance |

**Completion gate**

| Gate id | Reads | Pass (exact condition) | Fail (exact condition) | Evidence recorded |
|---|---|---|---|---|
| `GATE-AIOS-PLUGIN-PH1` | all commands in §17; root/examples package manifests; schemas/migrations; scope file; audits | `node scripts/plan-gate.mjs` exit 0; `node scripts/security-structure-check.mjs --gate` exit 0 with zero workspace-blocking findings; engine proof JSON matches C-03; `node scripts/bundle-manifest-gate.mjs --all` exit 0 in local mode and `--publish` appropriately non-zero; inventory exits 0 with unavailable repos reported and sanitized schema-valid output; registry self-test exit 0; all six test files exit 0; `npm run check` exit 0; independent completed-work review has no blocking failure; owner accepts | any command non-zero unexpectedly, missing evidence, publish mode falsely green, removed/weakened existing check, secret/path leak, or migration executed | command transcript, JSON/markdown audit, gate/ledger evidence, review result, owner acceptance |

**Work breakdown / order**

| Step | Work | Files / resources | Gate |
|---|---|---|---|
| 0 | Owner accepts scope; independent plan review passes; `node scripts/plan-gate.mjs` PASS | this plan, manifest, schemas/research | plan-review pass |
| 1 | Freeze schema/ledger contracts and validate engine proof | `spec/schemas/aios-plugin-distribution/**`, `research/aios-plugin-distribution/engine-proof.mjs` | B-11, C-03 |
| 2 | Implement read-only inventory and completeness report | `settings/plugin-inventory-scope.json`, `scripts/plugin-inventory.mjs`, `test/plugin-inventory.test.mjs` | B-01, B-02 |
| 3 | Implement bundle gate with local/publish modes and pack check | `scripts/bundle-manifest-gate.mjs`, `test/bundle-manifest-gate.test.mjs` | B-03–B-07 |
| 4 | Implement registry validator/parity gate | `scripts/plugin-registry-check.mjs`, `test/plugin-registry-check.test.mjs` | B-08, B-09 |
| 5 | Apply packaging remediation to root and examples; update verify/readme/docs | manifests, locales, detail docs, `scripts/verify.mjs`, `README.md`, `docs/APPLICATION_STRUCTURE.md` | B-10 |
| 6 | Integrate all commands/tests into `package.json` and `npm run check`; add baseline-script preservation test; generate sanitized audit evidence | `package.json`, `test/plugin-gate-integration.test.mjs`, audit JSON/MD, tests | B-12 |
| 7 | Independent completed-work review and owner acceptance | `.review/`, audit evidence | GATE-AIOS-PLUGIN-PH1 |
| 8 | Phase 2 blueprint only after all owner decisions; separate reviewed plan | `ai-os-plugins` (not created here), owner matrix | separate plan + clean-profile test |

## 17. Validation, completion and citation verification

> Artefact **A11**. All implementation commands were executed on 2026-12-30 and C-01–C-12 are VERIFIED. The only historical record is C-05, which is explicitly baseline-before. No plan claim uses an unexecuted command as if it had passed.

**Historical baseline pin (unborn HEAD substitute; original 417-entry capture preserved separately at `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json`):** that historical file records the original baseline-before tree as sorted repository-relative path + SHA-256 (all then-git-visible files, excluding `.git` and ignored files). **Historical self-exclusion rule:** that 417-entry capture excluded itself from its own path list; it is recorded in that manifest's header (`selfExclusionRule`). The evidence schema `spec/schemas/aios-plugin-distribution/baseline-tree-manifest.schema.json` uses `additionalProperties: false`, supports the historical-unborn metadata and records the separate historical path. Path keys are relative only; `.review/` entries are included and must be explicitly checked for absolute host paths because the security scanner excludes that directory. The unborn-head commit prerequisite is fulfilled by commit `4944dbf`; the canonical 424-path commit manifest is `research/aios-plugin-distribution/baseline-tree-manifest.json`. C-05 is a **baseline-before** record: the post-implementation run is expected to differ (it is supposed to acquire `engines.dsh`, `meta.detail`, and detail docs); a reviewer must not reject the plan because C-05 no longer reproduces after implementation.

**Implementation baseline commit (2026-12-30):** `4944dbf` (`chore: pin pre-implementation baseline for aios plugin distribution`) is the required pre-implementation root commit created after r5 plan review passed and before the first Phase 1 code/package edit. T-837 implementation begins from this SHA. The canonical commit pin is the 424-path `research/aios-plugin-distribution/baseline-tree-manifest.json` (it includes the baseline manifest stored in the commit). The original 417-entry unborn capture is preserved at the distinct path `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json`; it was overwritten at the shared path during reconciliation and then restored from `4944dbf`. Phase 1 Steps 1–6 were committed at `8351040` (`feat: implement aios plugin distribution phase 1 gates and packaging`); completed-work review repairs (reference-cache `--check` non-mutating verification, cache-only refresh without network operations, inventory coverage gaps and evidence check, git/baseline path containment, digest-bound gate/registry ledger writes, truthful base-relative fileStructure, diagrams and evidence status) follow in the review-repair commit on top of `8351040`. Rollback to pre-Phase-1 remains `4944dbf`; the baseline manifest remains the 424-file pre-Phase-1 content pin.

### Review reconciliation and controls (2026-12-30)

- **Deleted record recovered:** `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` (65,976 bytes, sha256 `15b8331d2810ace6e441d1bf95f507c9833836fd7909fcc5862dac5d30574eed`) records the completed-work review of `fc945d2`: 45 checks = 28 pass + 13 blocker fails + 4 policy advisories. It was untracked and deleted at `2026-12-30T08:09:01Z`; recovered from the audit session's review-merge evidence and preserved.
- **Supersession:** `.review/review-ledger.jsonl` seq 1 (`record`, fail `fc945d2`, 13 blockers) → seq 2 (`supersede`, pass `b107584`, `resolvedBlocking: 13`). The pass record is `.review/gate-result-aios-plugin-distribution-completed.json` (45 checks = 41 pass + 4 advisory policy, 0 fail, 0 blocking).
- **Reviewed revision vs HEAD:** `git diff --name-status b107584..4658297` is exactly 10 evidence files (6 under `.review/`, 4 under `docs/updates/`), with zero code/test/plan/script changes; the `b107584` pass applies to `4658297` as an evidence-only extension. `evidenceOnlyThrough` on ledger seq 2 is machine-checked against that diff.
- **Reconciliation commit:** the commit adding these controls (new `scripts/review-ledger.mjs`, `test/review-ledger.test.mjs`, plan/manifest/package/audit edits) is non-evidence relative to `b107584`, so the `b107584` pass is not claimed for it. A fresh completed-work review at the reconciliation HEAD is required and recorded in ledger seq 3; any later commit must be that HEAD or evidence-only relative to it.
- **10 non-fileStructure files dispositioned:** the 10 post-review evidence files listed in §9 are acknowledged in `.review/evidence-acknowledgements.json` (and the audit's §4); the controls `scripts/review-ledger.mjs` and `test/review-ledger.test.mjs` are declared in `design.fileStructure`. No changed file is unowned.
- **P-27-04 reset verified:** the path-limited `git reset -- docs/updates/2026-12-30-P-27-04.json docs/updates/2026-12-30-P-27-04.md` did not move HEAD (reflog has commit entries only) and never changed content; both files were committed forward in `6ee91d0` and exist at HEAD with sha256 `14da15150ad6d60af7ead52f3f4201a39db0207f092212b267d2860575e77c7f` (JSON) / `616be72dc86e7b101aeece9c63bc58bc54ecf9c96b343bb4c5b2126cd566e237` (Markdown); `update:check` passes. Reason and content check are in `.review/history-operations.jsonl` seq 1.
- **Controls added:** append-only review ledger and no-delete/no-rewrite review evidence; completed-work target must be HEAD or an ancestor whose diff is **review/audit evidence only** (`.review/`, `docs/audits/`); changed files must be declared in `fileStructure` or acknowledged as review/audit evidence, while owner-facing **governance artifacts** under `docs/updates/` / `docs/decisions/` must be acknowledged as `governance-artifact` and must be either owner-approved decisions or covered by the latest completed-work review pass (they cannot extend an earlier pass merely as "evidence"); head-moving history rewrites require a recorded reason and content check. Enforced by `node scripts/review-ledger.mjs check` (wired into `npm run check`) and `node --test test/review-ledger.test.mjs` (**12/12 pass**). Full evidence, diff table, 13-blocker resolution mapping and host-path method reconciliation: `docs/audits/aios-plugin-distribution-review-reconciliation-2026-12-30.md`.

### Plan-time and while building

- `node scripts/plan-gate.mjs` — validates this manifest and every plan; current run C-01.
- `node scripts/security-structure-check.mjs --gate` — must report `workspaceBlocking.total = 0`; current run C-02.
- `node research/aios-plugin-distribution/engine-proof.mjs` — validates forward migration and rollback against real `node:sqlite`; C-03.
- `node scripts/bundle-manifest-gate.mjs --all` → four local PASS results with `BUNDLE-LOCAL-IDENTITY` warning; exit 0 (C-07). `node scripts/bundle-manifest-gate.mjs --all --publish` → exit 1 with `BUNDLE-PUBLISH` on all four bundles; publish remains blocked by design.
- `node scripts/plugin-inventory.mjs --scan --require-complete` with `AIOS_REFERENCE_CACHE` and the six runtime source roots supplied through the env names in `research/aios-plugin-distribution/inventory-source-map.json` → `COMPLETE`, `inv-94e7d8fbbd7a723a`, 22 repositories (6 primary scanned, 16 verified pinned references), 63 items, 0 blocking, 4 declared coverage gaps; exit 0. `node scripts/plugin-inventory.mjs --check` → ok true for the same run; exit 0 (C-08).
- `node scripts/plugin-registry-check.mjs --self-test` → `{"ok":true,"valid":1,"invalid":14}`; exit 0 (C-09).
- Six test files: the five acceptance test files plus `test/review-ledger.test.mjs` (12/12 pass), the baseline-tree-manifest and reference-cache suites, all wired into `npm run check` → all pass (C-10). `npm run check` → exit 0 (C-11).
- `node scripts/verify-baseline-manifest.mjs` → 424/424 raw blobs matched at `4944dbf`, historical 417 capture present; exit 0. `npm run reference:verify` (`reference-cache.mjs --check`) → 16/16 verified and committed report matches; exit 0.

**Citation status:** C-07 through C-11 were planned for T-837 and have now been executed; they are recorded as VERIFIED below. The r5 plan review accepted the planned citations for the pre-implementation revision; this post-implementation record does not treat r5 as having run them.

### Required test matrix

Use §13's matrix: unit positive/negative manifest/locale/icon/files; registry schema/parity/pins; inventory deterministic classification/completeness/coverage gaps/evidence check; ledger migration/rollback/rebuild and gate/registry evidence; repository/security, untrusted-content (including `.git` HEAD ref, symlinked `.git`, package/audit/tool-shaped data and baseline path traversal) and composite check. All areas have implemented tests B-01–B-13 and no area is empty.

### Completion validation (after implementation, before the human accepts)

1. `node scripts/plan-gate.mjs` → exit 0; plan gate PASS.
2. `node scripts/security-structure-check.mjs --gate` → exit 0, `workspaceBlocking.total = 0`.
3. `node research/aios-plugin-distribution/engine-proof.mjs` → exit 0 with C-03 JSON.
4. `node scripts/bundle-manifest-gate.mjs --all` → exit 0 local mode on root and three examples.
5. `node scripts/bundle-manifest-gate.mjs --all --publish` → non-zero until owner-approved publish identity; never report publish-ready while local/private.
6. `AIOS_REFERENCE_CACHE=<outside-cache>` plus the six `AIOS_SOURCE_ROOT_*` env roots from `research/aios-plugin-distribution/inventory-source-map.json`, then `node scripts/plugin-inventory.mjs --scan --require-complete` → exit 0 with deterministic JSON/markdown, declared `coverageGaps` and uncompromised blocking findings; `node scripts/plugin-inventory.mjs --check` → exit 0 without rewriting the audit. Completeness remains HOLD whenever a required primary is unavailable or a reference pin is unverified.
7. `node scripts/plugin-registry-check.mjs --self-test` → exit 0; positive fixture passes, all negative fixtures fail with rule/path.
8. `node --test test/bundle-manifest-gate.test.mjs`, `node --test test/plugin-inventory.test.mjs`, `node --test test/plugin-registry-check.test.mjs`, `node --test test/plugin-gate-ledger.test.mjs`, `node --test test/plugin-gate-integration.test.mjs` → all exit 0.
9. `npm run check` → exit 0 and includes the new gate, inventory evidence check, registry self-test, tests, non-mutating reference check and baseline verification; existing checks remain.
10. Independent completed-work review recorded with no blocking failure; documentationGate and schemaGate independently passed; owner accepts. Only the human marks done.

11. **Review-ledger controls:** `node scripts/review-ledger.mjs check` → exit 0; `node --test test/review-ledger.test.mjs` → 12/12 pass. The latest completed-work pass target must be HEAD or an ancestor whose diff is review/audit evidence only (`.review/`, `docs/audits/`); a governance artifact under `docs/updates/` or `docs/decisions/` may extend the pass only if it is an owner-approved decision or covered by the fresh review; review records are never deleted or rewritten; changed files are declared or acknowledged (with governance artifacts acknowledged as `governance-artifact`, not as evidence); history rewrites carry a recorded reason and content check.
12. **Known coverage gaps:** Phase 2 target repository, published registry URL, clean-profile install, Open Chat extraction, resource/Container-tab declaration, fleet-wide inventory and licence decisions remain owner-gated and are not claimed by this Phase 1 completion.

### Citation verification appendix

| Id | Claim (as stated in the plan) | Command run | Real output or exit code | Status |
|---|---|---|---|---|
| `C-01` | the plan manifest gate validates all plans and this package | `node scripts/plan-gate.mjs` | `PASS: plan manifest gate — 5 plans validated`; exit 0 (after this plan is added) | VERIFIED |
| `C-02` | the security/structure gate passes with no workspace-blocking findings | `node scripts/security-structure-check.mjs --gate --json` | `result: PASS`, `exitCode: 0`, `summary.workspaceBlocking.total: 0`, `summary.ownerHost.total: 15`; exit 0 | VERIFIED |
| `C-03` | the ledger forward migration/rollback works on local `node:sqlite` only; it does not establish D1 or other hosted-database compatibility | `node research/aios-plugin-distribution/engine-proof.mjs` | `{"forward":true,"counts":{"inventory_items":1,"gate_runs":1},"tablesAfterRollback":0,"exitCode":0}`; exit 0 | VERIFIED |
| `C-04` | the running DSH version is `0.4.0-rc.1` | `$env:ELECTRON_RUN_AS_NODE='1'; & $env:DSH_NODE_EXECUTABLE -e "const fs=require('fs'),path=require('path'); const p=path.join(process.env.DSH_INSTALL_DIR,'..','dsh-app-boot','package.json'); console.log(JSON.parse(fs.readFileSync(p,'utf8')).version)"` | `0.4.0-rc.1`; exit 0 | VERIFIED |
| `C-05` | **[BASELINE-BEFORE RECORD — EXPECTED DIFF AFTER T-837; NOT A FAILURE]** the root manifest currently lacks engines/detail but includes docs/locale in `files` | `node -e "const p=require('./package.json'); const fs=require('fs'); const en=JSON.parse(fs.readFileSync('locale/en.json','utf8')); console.log(JSON.stringify({name:p.name,version:p.version,engines:p.engines??null,dshBundle:p.dsh?.bundle?.patch??null,docsInFiles:Array.isArray(p.files)&&p.files.includes('docs'),localeInFiles:Array.isArray(p.files)&&p.files.includes('locale/*.json'),detail:en.meta?.detail??null,detailFileExists:fs.existsSync('docs/DETAIL.md'),iconBytes:fs.statSync('icon.svg').size}))"` | `{"name":"@local/dsh-aios-desktop-native","version":"0.1.0","engines":null,"dshBundle":"./cordis.patch.yml","docsInFiles":true,"localeInFiles":true,"detail":null,"detailFileExists":false,"iconBytes":935}` | VERIFIED (baseline-before; expected diff after T-837, not a failure) |
| `C-06` | the local inventory baseline has 17 bundle candidates, 13 repo records and 6 gaps | `node -e "const b=require('./research/aios-plugin-distribution/inventory-baseline.json'); console.log(JSON.stringify({bundleCandidates:b.bundleCandidates.length,repos:b.repos.length,gaps:b.gaps.length}))"` | `{"bundleCandidates":17,"repos":13,"gaps":6}` | VERIFIED |
| `C-07` | the bundle gate accepts the four local bundles in local mode and remains publish-blocked | `node scripts/bundle-manifest-gate.mjs --all` and `node scripts/bundle-manifest-gate.mjs --all --publish` | `PASS .`, `PASS examples/will-run`, `PASS examples/pulsegrid`, `PASS examples/hello-desktop-app` (each `WARN BUNDLE-LOCAL-IDENTITY`), exit 0; `--publish` exits 1 with `BUNDLE-PUBLISH` on all four | VERIFIED |
| `C-08` | the inventory scanner emits deterministic classification evidence with declared coverage gaps and a non-mutating evidence check | `AIOS_REFERENCE_CACHE=<outside-cache>` + the six `AIOS_SOURCE_ROOT_*` env roots from `research/aios-plugin-distribution/inventory-source-map.json`; `node scripts/plugin-inventory.mjs --scan --require-complete`; `node scripts/plugin-inventory.mjs --check` | `ok:true`, `runId: inv-94e7d8fbbd7a723a`, `status: COMPLETE`, `complete: true`, `migrationDecision: ELIGIBLE_FOR_OWNER_REVIEW`, 22 repositories (6 scanned, 16 pinned/verified references), 63 items, 0 blocking, `coverageGaps: [GAP-REFERENCE-PIN-ONLY, GAP-PRIMARY-SNAPSHOT, GAP-ALIASES-NOT-SCANNED, GAP-PHASE2-OWNER]`; both commands exit 0 | VERIFIED |
| `C-09` | the registry validator passes its format-1 fixture self-test | `node scripts/plugin-registry-check.mjs --self-test` | `{"ok":true,"valid":1,"invalid":14}`; exit 0 | VERIFIED |
| `C-10` | the acceptance suites cover B-01–B-13, reference/baseline evidence and the review-ledger controls | `node --test test/bundle-manifest-gate.test.mjs test/plugin-inventory.test.mjs test/plugin-registry-check.test.mjs test/plugin-gate-ledger.test.mjs test/plugin-gate-integration.test.mjs test/review-ledger.test.mjs` (and baseline/reference suites) | five plugin suites: 21 tests, 21 pass, 0 fail, exit 0; review-ledger control suite: 12 tests, 12 pass, 0 fail, exit 0; baseline-tree-manifest: 4/4 pass; reference-cache: 6/6 pass; full check core tests pass | VERIFIED |
| `C-11` | the composite check remains green after integration | `AIOS_REFERENCE_CACHE=<outside-cache> npm run check` | exit 0; plan gate PASS, baseline 424/424, bundle gate 4 PASS, registry self-test valid 1/invalid 14, inventory evidence check ok, all test suites pass, reference check 16/16 matches, security gate workspaceBlocking 0, game tests 50/50 | VERIFIED |
| `C-12` | under the runtime's prerelease-inclusive matching, `>=0.4.0-rc.1 <0.5.0-0` accepts only the documented 0.4.x versions and rejects `0.4.0-beta.1` plus all 0.5.0 prereleases; the old `<0.5.0` range leaks `0.5.0-rc.1` | `$env:ELECTRON_RUN_AS_NODE='1'; & $env:DSH_NODE_EXECUTABLE -e "const path=require('path'); const semver=require(path.join(process.env.DSH_INSTALL_DIR,'..','..','semver')); const versions=['0.4.0-rc.1','0.4.0-rc.2','0.4.0','0.4.99','0.4.0-beta.1','0.5.0-0','0.5.0-alpha.1','0.5.0-rc.1','0.5.0']; for (const v of versions) console.log(v, semver.satisfies(v, '>=0.4.0-rc.1 <0.5.0-0', {includePrerelease:true})); console.log('old-0.5.0-rc.1', semver.satisfies('0.5.0-rc.1','>=0.4.0-rc.1 <0.5.0',{includePrerelease:true}));"` | `0.4.0-rc.1 true; 0.4.0-rc.2 true; 0.4.0 true; 0.4.99 true; 0.4.0-beta.1 false; 0.5.0-0 false; 0.5.0-alpha.1 false; 0.5.0-rc.1 false; 0.5.0 false; old-0.5.0-rc.1 true`; exit 0 | VERIFIED |

**Summary:** total = 12 rows; verified = 12; unverified = 0; planned = 0.

**Baseline-before exception:** `C-05` is explicitly labeled `BASELINE-BEFORE RECORD — EXPECTED DIFF AFTER T-837; NOT A FAILURE`. A formal reviewer re-running C-05 after T-837 and seeing `engines.dsh`, `meta.detail`, or `docs/DETAIL.md` now present must treat that diff as the expected implementation result, not a citation failure.

**Baseline re-run record (2026-12-30):** C-05 and C-06 were re-run on the pre-T-837 baseline and both reproduced exactly at baseline commit `4944dbf` — no drift. On the delivered post-T-837 tree, C-06 (17 bundle candidates, 13 repo records, 6 gaps) still reproduces, while C-05 legitimately now returns `engines.dsh: ">=0.4.0-rc.1 <0.5.0-0"`, `meta.detail: "docs/DETAIL.md"` and `detailFileExists: true` instead of the recorded baseline `null`/`false` values. That diff is the expected post-implementation result, not a citation failure; C-05 remains labeled baseline-before.

## 18. Independent plan review

> Artefact **A12**. This plan is `in_review`; the independent formal plan review for revision 1.2 is recorded as **pass** at `.review/gate-result-aios-plugin-distribution-r5.json`. The documentation and schema sub-gates, left `MISSING` by r5, were resolved by independent sub-gate reviews recorded as **pass** on 2026-12-30: `.review/gate-result-aios-plugin-distribution-documentation.json` (reviewer `documentation-gate-reviewer`, checked 2026-12-30, 10/10 checks pass; initial review returned fail for documentation-state defects, repairs applied, re-review passed) and `.review/gate-result-aios-plugin-distribution-schema.json` (reviewer `schema-gate-reviewer`, checked 2026-12-30, 12/12 checks pass). r5 remains the formal plan-review result and is not rewritten.

| Field | Value |
|---|---|
| Gate | `plan-review` |
| Checklist | `review_gate_contract` plan review checklist 1.1, including plan-completeness items `REP-018`–`REP-029` |
| Checklist version | `1.1` |
| Revision | `1.2` (manifest integer revision `2`) |
| Reviewer identity | Merge coordinator `team:lead`; actual per-check reviewer identities are recorded in r5 (`mechanics-r5-recheck`, `mechanics-final`, `model:repository-final`, `model:security-final`) and policy items are assigned to `human:Jason Trindade`. Working reviewers: `dsh-bundle-contract-reviewer`, `distribution-security-reviewer`. |
| Reviewer identities | formal technical reviewers are distinct from author/repairer `lead`; each check carries an actual reviewer identity. `team:lead` is only the merge coordinator, not a self-review identity. |
| Result path | `.review/gate-result-aios-plugin-distribution-r5.json` (recorded formal pass, gate exit 0); historical revision-1 failure `.review/gate-result-aios-plugin-distribution-r4.json`; the unsuffixed result was a placeholder/historical path, not the revision-1.2 result |
| Current status | `in_review` with revision-1.2 plan-review **pass**: 48/48 covered, 40 pass, 8 advisory policy/legal items, 0 blockers, gate exit 0. T-837 implementation delivered at `8351040`; review-repair commit `b884df9` plus the current follow-up repair commit on top of it (git-helper containment, plan/manifest self-declaration, stale-line corrections) form the reviewed repair candidate. `schemaGate` **pass** (`schema-gate-reviewer`, checked 2026-12-30, `.review/gate-result-aios-plugin-distribution-schema.json`, 12/12 checks); `documentationGate` **pass** (`documentation-gate-reviewer`, checked 2026-12-30, `.review/gate-result-aios-plugin-distribution-documentation.json`, 10/10 checks; initial review returned fail for documentation-state defects, repairs applied, independent re-review passed). |
| Policy/legal items | r5 retains eight advisory owner-policy items (`POL-001`..`POL-008`; all `needs_policy_legal_verification`). They do **not** block Phase 1 or the completed-work gate, and they do **not** hold Phase 2 in the gate. Phase 2 is out of scope under r5 and this plan; the eight are owner inputs Phase 2 will need: repository/plane `OQ-01`, publisher/source `OQ-02`, git pin policy `OQ-03`, inventory completeness/fleet-wide inventory `OQ-05` (Phase 1 resolved with declared coverage gaps in `open-questions.json`; fleet-wide and licence decisions remain Phase 2 owner inputs), registry/publish authority `OQ-06`, clean-profile operator `OQ-07`, and ship/hold/licence `OQ-08`. The plan's `[blocking]` label on those OQs means “needed before Phase 2 starts,” not “blocking the plan/completed-work gate.” `OQ-09` (Container/resource declaration) is non-blocking and also Phase 2. |
| Citation sample re-run | reviewer must select and re-run a sample, including every claim that a gate/check/review passed; C-01–C-04, C-06, C-12 are reproducible; **C-05 is baseline-before and is not expected to reproduce after implementation**; C-07–C-11 are now VERIFIED with the outputs recorded in §17 |

**Current review summary:** three peer-review items closed; revision-1.2 formal plan review recorded pass at r5. r5 did not close `documentationGate`/`schemaGate`; both were subsequently resolved by independent sub-gate reviews recorded as pass on 2026-12-30: `documentationGate` at `.review/gate-result-aios-plugin-distribution-documentation.json` (`documentation-gate-reviewer`, 10/10 checks; initial review returned fail for documentation-state defects, repairs applied, re-review passed) and `schemaGate` at `.review/gate-result-aios-plugin-distribution-schema.json` (`schema-gate-reviewer`, 12/12 checks). Both reviewers are distinct from the author. The r5 pass is not treated as closing them and is not rewritten.

**Post-r5 delta (owner-confirmed 2026-12-30):** After r5 passed revision 1.2, evidence-driven and owner-directed changes were made: baseline-tree-manifest raw-blob hash correction plus automated validator; scope transition 22→23 adding Assumable reference #17, then owner decisions replacing the app-builders fork with canonical `cloudflare/templates` and collapsing `cloudflare-os-starter-2` to an alias, for final scope 22 (6 primary + 16 reference); reference-cache computed verification wiring (16/16); primary point-in-time snapshot semantics; README/plan cache prerequisite; and the explicit gate disposition below. The owner confirmed on 2026-12-30 that **r5 still holds** for this delta; no new plan review is required, and r5 remains the formal pass for revision 1.2. The delta is recorded in the revision log and `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`.

**Review-repair delta (2026-12-30, completed-work review findings):** The independent completed-work review of `8351040` returned blocker findings that are repaired in commit `b884df9` and the current follow-up repair commit on top of it without narrowing scope: reference-cache `--verify`/`--check` no longer write tracked evidence and the network `--sync` mode was removed (cache-only explicit `--re-pin`); inventory emits declared `coverageGaps`, uses actual `generatedAt`, records the runtime env-label source map and provides a non-mutating `--check`; git metadata and baseline manifest paths fail closed on traversal/symlink escapes; bundle gate and registry write digest-bound ledger evidence only with `--ledger`; `design.baseCommit` makes fileStructure actions truthfully base-relative (30 create, 20 modify) with all delivered files declared, including the self-declared plan and manifest; workflows, diagrams, journey map, module map and evidence statuses match the delivered code; test names match §13 and B-13 covers manifests, audit/tool-shaped data, `.git` refs, symlinked `.git`, baseline traversal and repo-local `core.fsmonitor` hook containment; OQ-05 is reconciled as owner-scoped for Phase 1 with declared coverage gaps; documentationGate and schemaGate are independently passed. No requirement text is waived; REQ-002 is aligned to the already owner-approved split scope and declared gaps, and r5 remains the formal plan-review pass.

**Disposition of `documentationGate` and `schemaGate`:** Formal r5 did **not** set either gate to `pass`. It accepted the candidate as an `in_review` plan with both gates honestly `MISSING` under REP-018/REP-020; because r5 has zero blocking failures they were open but non-blocking for opening T-837, were not closed by the 40 passing checks, and are not replaced by the eight advisory policy signoffs. No explicit deferral to completed-work review was recorded in r5. **Resolution (2026-12-30, before completed-work review):** rather than waiving or rewriting r5, both gates were independently reviewed and recorded as **pass**: `documentationGate` at `.review/gate-result-aios-plugin-distribution-documentation.json` (`documentation-gate-reviewer`, checked 2026-12-30, 10/10 checks; initial review returned fail for stale gate/status text and documentation-state defects, findings repaired, independent re-review passed) and `schemaGate` at `.review/gate-result-aios-plugin-distribution-schema.json` (`schema-gate-reviewer`, checked 2026-12-30, 12/12 checks). Both reviewers are distinct from the author. The manifest and plan record `decision: pass` with the result paths; r5 is not rewritten or treated as closing them. The earlier owner-confirmed requirement that both be resolved or expressly dispositioned before completed-work review is thereby satisfied.

**Working review record (not a formal plan-review result):**

- **Round 1:** `dsh-bundle-contract-reviewer` returned 2 blocking, 6 important and 1 minor finding; `distribution-security-reviewer` returned 2 blocking, 3 important and 2 minor findings. Neither edited the plan. The distribution review found the Phase 2 blueprint was promised but not concrete and that the plan reopened the owner-directed pilot order; it also required a versioned scope source, a preservation test for baseline `check` commands, an audit-output sanitizer and the corrected J-03 operands. The contract review found the npm source shape was wrong, the `<0.5.0` upper bound leaked 0.5.0 prereleases, locale/icon exports were not checked, InventoryRecord did not round-trip, the baseline action values were outside the closed enum, the drift claim was a dirty-worktree state, and no-hand-edit was overclaimed as validation.
- **Repairs:** added the concrete §8.8 target-repository blueprint and owner-directed pilot sequence Open Chat, then Will Run, then system plugins; added `settings/plugin-inventory-scope.json`; added `test/plugin-gate-integration.test.mjs`; added audit-output sanitization; corrected the npm source shape and strict closed objects; adopted the explicit `>=0.4.0-rc.1 <0.5.0-0` engine range with the C-12 matrix; required locale/icon exports; added `createdAt` and JSON/SQL patch round-trip rules; normalized baseline actions; corrected the drift provenance; made no-hand-edit a Phase 2 generator/CI policy; added the missing provenance pointer; corrected reviewer identities.
- **Round 2 recheck:** `dsh-bundle-contract-reviewer` marked all nine prior findings RESOLVED and reported no new blocking defect. `distribution-security-reviewer` marked all seven prior findings RESOLVED and reported no new blocking defect. Two contract-review consistency nits (the ledger proof fixture's old range and a bracket-prefixed string round-trip case) were then fixed: the fixture now uses `>=0.4.0-rc.1 <0.5.0-0` and stores the patch as canonical JSON text; B-11 now covers string, bracket-prefixed string and array evidence. The engine proof was re-run with the same C-03 output.
- **Follow-up reasoning review (2026-12-29):** the owner-provided review accepted the plan shape and asked for the verify-assertion-flip test, the local-ledger engine boundary, fixture-only disclosure for the git pin policy, the OQ-04 explanation, the 13-versus-18 scope reconciliation, external-detail-link enforcement, reviewer identity disclosure, planned-citation framing and a scope-boundary note. These are closed in this revision: B-10 has the named verify assertion-flip sub-case; REQ-011 and C-03 limit the proof to local `node:sqlite`; B-09 states fixture-only pin coverage; OQ-04 is recorded as resolved; §5 reconciles 13 scope records, 18 raw locations and the owner-approved final scope of 22 entries (6 primary bundle sources + 16 reference-only pins, 11 of them Cloudflare references); REQ-004 rejects external links and images; §15 states reviewer session-ID availability; §17 states planned citations are for T-837; §3 excludes the broader parity audit.
- **Formal plan review result (2026-12-29):** recorded at `.review/gate-result-aios-plugin-distribution-r4.json` and validated by `review_gate_check`: decision **fail**; 48 checks accounted for; 39 pass, 1 blocking fail (`SEC-008`, host-side residual); 8 policy/legal items were returned as advisory recommendations for the legal policy reviewer/owner and are **not hard blockers**; zero contract errors. All mechanics and repository-assigned checks pass. The formal failure is not an author self-approval and the plan remains `in_review`.
- **Owner exception (2026-12-30):** the owner approved a temporary, documented SEC-008 exception for the three host-side MCP token files. It is non-blocking only for local Phase 1 plan review and implementation. It does not authorize reading/copying values, credential or profile changes, install, publish, deploy or migration; it expires when Phase 1 is handed back for owner review. Evidence: `docs/audits/SEC-008-owner-exception-2026-12-30.md` and board task `T-836`. Full SEC-008 remediation is still required for later scopes. A fresh independent review must verify the exception and pass before T-837 starts.
- **Still open (historical record at revision 1.2):** fresh formal plan-review pass; documentation and schema gates. r5 is the formal pass; `schemaGate` is recorded pass above and `documentationGate` is recorded pass after its initial fail for documentation-state defects was repaired and re-reviewed. The exception removes SEC-008 as a blocker only within the stated Phase 1 boundary; the T-792/T-800 release/profile/install/deploy hold remains active. Completed-work review and owner acceptance remain after implementation.
- **Fresh review revision 1.1 (2026-12-30):** independent mechanics, repository, security and policy reviewers confirmed the owner exception closes SEC-008 within its Phase 1 boundary, but security reviewer `security-reviewer-r2` returned one blocker: SEC-003 lacked an explicit untrusted-content rule and regression acceptance test. Revision 1.2 repairs that exact cause in REQ-014 and B-13 only; no acceptance criterion is narrowed and no code is written.
- **Stored working returns:** `.review/returns/aios-plugin-distribution-working-contract.md` and `.review/returns/aios-plugin-distribution-working-distribution.md`. These are working-review evidence, not the formal gate result.
- **Legal policy referral:** `.review/policy-referral-aios-plugin-distribution.md` lists the eight policy-router items and requests recommendations from the legal policy reviewer through the owner. The referral is advisory and is not a hard implementation blocker.

**Revision log**

| Rev | Failing gate result path | What changed | Why this addresses the cause, not the symptom |
|---|---|---|---|
| 1 | none — initial draft package, repaired after working review | Initial plan, manifest, research contracts and schemas; Phase 1 gate slice; concrete Phase 2 blueprint; corrections listed in the working-review record | Working-review repairs address the contract and distribution causes directly; formal plan review is still required before implementation |
| 1.1 | `.review/gate-result-aios-plugin-distribution-r4.json` — SEC-008 fail | Owner recorded narrow temporary SEC-008 exception for local Phase 1 only; no credential/profile/install/publish/deploy/migration authority; exception evidence added and security/release hold preserved | Addresses the exact review blocker with owner authority while preserving the original control boundary; a fresh independent review is still required |
| 1.2 | fresh independent revision-1.1 returns — SEC-003 fail | Added REQ-014 and B-13: parsed manifests, locales, Markdown, audit, registry, tool and third-party content is untrusted data and cannot select commands, paths, credentials, authority or policy; integration test must prove no side effect | Repairs the exact independent-security finding with a fixed, testable rule; original requirements and scope remain unchanged |
| post-r5 delta (owner-confirmed) | r5 pass at `.review/gate-result-aios-plugin-distribution-r5.json` (revision 1.2); no failing result | Baseline manifest regenerated from raw `git cat-file --batch` blobs and verified by `verify-baseline-manifest.mjs` wired into `npm run check`; reference cache outside the repo with computed verification (`reference-cache.mjs --verify`), 16/16 pins and append-only `pinHistory`; primary sources explicitly point-in-time working-tree snapshots; scope 22→23 adding `Platform-Economics/Assumable-Loan-Marketplace`, then owner decisions canonicalizing `app-builders` to `cloudflare/templates` and collapsing `cloudflare-os-starter-2` to an alias, final scope 22 (6 primary + 16 reference); README/plan cache prerequisite; explicit `documentationGate`/`schemaGate` `MISSING` disposition | Records the exact post-r5 delta; owner confirmed on 2026-12-30 that **r5 still holds** for these evidence-driven/owner-directed edits; no requirement was narrowed, r5 is not rewritten, and the delta is also recorded in `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md` |
| review-repair delta (completed-work review) | completed-work review of `8351040` returned blocker findings; no failing plan-review result | Non-mutating reference-cache `--check` and cache-only refresh (no network); coverage gaps, actual `generatedAt`, env-label source map and inventory `--check`; git/baseline path containment; digest-bound `--ledger` evidence; truthful base-relative `fileStructure` via `design.baseCommit` with all delivered files declared; updated workflows/diagrams/journey/module map; exact §13 test names and expanded B-13; OQ-05 reconciled; schemaGate independently passed and documentationGate independently passed after documentation-state repairs were applied and re-reviewed | Repairs each review finding at its cause (silent evidence mutation, undeclared coverage, path escape, missing digest evidence, stale plan/status); preserves r5 and all requirements; no scope is narrowed |
| review-reconciliation delta (owner-directed, 2026-12-30) | r5 plan-review pass unchanged; completed-work pass `b107584` valid through `4658297` (evidence-only diff); no failing plan-review result | Recovered deleted `fc945d2` completed-work fail record (13 blockers); appended fail→superseded-by-pass ledger chain; recorded evidence-only `b107584..4658297` diff and disposition of 10 non-fileStructure evidence files; verified P-27-04 path-limited reset (forward commit `6ee91d0`, no content lost); added append-only ledger/no-delete, completed-work target staleness, file-change audit and history-rewrite reason/content-check controls with tests | Closes the recovery, revision and orphan-surface gaps without rewriting r5 or the reviewed candidate; the reconciliation commit changes non-evidence controls and therefore receives a fresh completed-work review at its own HEAD (ledger seq 3) |
| governance-correction delta (owner-directed, 2026-12-30) | r5 plan-review pass unchanged; completed-work pass `ed4579b` (ledger seq 4 addendum) does not cover these non-evidence edits; no failing plan-review result | Closed the P-22-01 governance overreach: converted the artifact to an open-question register (`questionRegister: true`, 11 OPEN questions, no recommended defaults, no acceptance prompt; validator/renderer/tests and `docs/PROJECT_UPDATES.md` updated); T-854/T-855 withdrawn on the board; goal G-192 verified active and never marked done; closed the evidence-only loophole in `scripts/review-ledger.mjs` (governance artifacts under `docs/updates/`/`docs/decisions/` are not evidence-only; owner approval or fresh review required; tests 12/12); added the 13-blocker resolution mapping and reconciled host-path counts in the reconciliation audit; corrected §13 six-test-file wording and §21 55-entry/19-module counts | Removes the governance overreach and the evidence-path loophole at their causes rather than papering over them; these are non-evidence/plan-text edits, so a fresh completed-work review at the governance-correction commit is required and recorded in `.review/review-ledger.jsonl`; r5 is not rewritten and no scope is narrowed |

## 19. Risks, rejected alternatives and accepted risks

- **Risks:** incomplete inventory due to unavailable repositories; owner scope/name and registry URL undecided; current workspace has no commits/remote, so evidence is local only; `npm pack`/`git` availability differences across hosts; possible over-strict policy blocking a legitimate bundle; Open Chat extraction risk if attempted before a shared client/kernel boundary; drift between a package and a future registry.
- **Mitigations:** fail closed with explicit findings; local vs publish modes; deterministic JSON/markdown; digest-bound evidence; no target repo writes; separate Phase 2 plan; inventory-before-migration gate; platform smoke tests for Node and npm; if `npm pack` or `git` is unavailable, the gate fails closed and reports the missing tool rather than silently skipping.
- **Rejected alternatives:** importing/vendoring the upstream harness — rejected by `REJ-VENDOR-HARNESS`; treating Cloudflare OS, starters, apps or skills as plugin bundles — rejected by `REJ-IMPORT-CLOUDFLARE`; copying the reference `dsh-bundles` repository instead of using its observed pattern — rejected by `CAP-REGISTRY-PATTERN` and the no-copy reference usage; adding `dist-tags` — rejected by `REJ-DIST-TAGS`; treating Open Chat as a directory move — rejected because it is an app inside the client; requiring only runtime-enforced checks — rejected because the installed validator does not compare indices to package manifests, enforce a last-commit rule, or enforce packaging/name/dependency policy; doing the migration and registry publication in one plan — rejected because target-repo files would be outside the approved root and inventory/owner decisions are incomplete.
- **Accepted risks:** none accepted by this plan. Owner approval is required for any later accepted risk, publication or migration.
- **Policy/legal (advisory recommendations):** licence/ownership of AI-OS-SHELL, race-team-memory and other candidates; reserved official scope policy; publication ownership and terms; whether examples are reference-only or sellable; target repository governance plane, plus the policy-router's retention, data-handling, workspace-policy, compliance, marketplace-identity, outreach and artwork/licence notes. These are turned over to the legal policy reviewer for recommendations; the owner considers them, but legal advice is not a hard implementation blocker.

## 20. Owner decisions

- **Already approved:** owner direction that the product moves toward bundled, sellable plugins; inventory first; use the `dsh-bundles` pattern as a seed; one repository with separate bundle directories; one official format-1 registry index; **pilot order Open Chat, then Will Run, then system plugins**; do not skip steps and use separate reviewers — recorded in `research/aios-plugin-distribution/owner-direction-2026-12-29.md`.
- **Requested by this plan (blocking):**
  1. Target repository name, owner and governance plane (one home; recommended System/Governance or Marketplace plane, or Platform-Economics only if this remains personal/experimental).
  2. Published scope/name and source model (npm exact version versus git commit+path; `private` and `@local` cannot ship as a published identity). `--publish` remains blocked until recorded.
  3. Git pin policy confirmation: commit equals the last commit changing the bundle path, recorded by the generator; index entries immutable.
  4. Phase 2 fleet-wide inventory and any remaining unavailable-repository access. The owner approved the Phase 1 split scope on 2026-12-30 (6 primary bundle sources + 16 verified reference-only pins; `docs/decisions/2026-12-30-aios-plugin-inventory-scope.md`) and the delivered audit declares its coverage gaps; fleet-wide content scanning and licence/ship decisions remain Phase 2 owner inputs before any migration.
  5. Registry URL/hosting and publish/push authority, with 2xx, no-redirect and UTF-8 verification.
  6. Authorization/assignment for a clean-profile install test (owner/operator only; no agent profile mutation).
  7. Ship/hold/licence matrix for unlicensed, hardcoded-path, missing-README/licence and reference-only bundles.
- **Requested by this plan (non-blocking):** resource/Container-tab declaration schema and display design for Phase 2; no secret values in that design.
- **Security hold / owner exception:** T-792/T-800 remains active for no deployment, publish, install, profile mutation or migration until owner release authority. On 2026-12-30 the owner approved a temporary documented exception for the three host-side MCP token files, non-blocking only for local Phase 1 review/implementation. The exception expires at Phase 1 handback and is recorded at `docs/audits/SEC-008-owner-exception-2026-12-30.md`; it grants no credential/profile access or later-scope waiver. The 15 existing owner/host profile-link findings remain owner actions and Phase 2 pre-conditions before clean-profile/publish work. Phase 1 is read-only/local tooling plus the approved repository source/test/doc changes only, after a fresh plan-review pass.

## 21. Plan manifest

> Artefact **A12**. Companion: [`plans/aios-plugin-distribution.manifest.json`](aios-plugin-distribution.manifest.json) (schema `spec/plan-manifest.schema.json`, `schemaVersion: "2.0"`). Gate: `node scripts/plan-gate.mjs` (also in `npm run check`).

| Field | Status in this manifest |
|---|---|
| `schemaVersion: "2.0"`, `planId`, `title`, `planFile`, `planType: "implementation"`, `status: "in_review"`, `owner`, `createdAt` | set; status remains in_review until owner acceptance (only the human marks done) |
| `openSourceRepos[]` | one reference repo: `Platform-Economics/dsh-bundles`, commit `acac3e77d723a812a0654bac5dc36ae05e5c003d`, Apache-2.0, pattern reference only |
| `apiDocs[]` | 2 external pinned docs + 7 contract entries; all paths resolve |
| `validationMethod` / `completionValidation` | set; C-01–C-12 executed and VERIFIED (C-05 baseline-before) |
| `planReview` | gate `plan-review`, checklist 1.1, revision 1.2; formal result recorded pass at `.review/gate-result-aios-plugin-distribution-r5.json` (48 covered, 40 pass, 8 advisory owner signoffs, 0 blockers, exit 0); historical revision-1 failure remains at `.review/gate-result-aios-plugin-distribution-r4.json` |
| `relatedBoard` | goal `G-192`; build task `T-837` (in_progress on the governed `pm_board` Project Office board, project P-22); authoring task `T-836`; owner action `T-853`; see §22 for the board-of-record note and the separate hosted-board MCP divergence |
| `research` | index/provenance/open questions (7 open after OQ-05 reconciliation), six applicable artifacts, documentationGate **pass** (`documentation-gate-reviewer`, 2026-12-30, `.review/gate-result-aios-plugin-distribution-documentation.json`; initial fail repaired, re-review 10/10 pass) |
| `schemaRefs` | InventoryRecord and GateRun entities; migration and rollback; engine evidence C-03; schemaGate **pass** (`schema-gate-reviewer`, 2026-12-30, `.review/gate-result-aios-plugin-distribution-schema.json`) |
| `design` | 4 workflows, 8 Mermaid diagrams, 55 base-relative fileStructure entries (`baseCommit: 4944dbf`, 32 create + 23 modify, including the self-declared plan and manifest, the two review-ledger control files and the three governance/validator files), 19 moduleMap entries, parameter source `settings/cloudflare.json`, credential refs equal §10 |
| `behaviourSpecs` / `journeyMap` | B-01–B-13; J-01–J-05 |
| `skills` | 9 entries covering planner, researcher, schema-reviewer, builder, plan-reviewer, completed-work-reviewer, gate-lead, release-operator |
| `taskGates` | `PC-01` / `T-837` / `GATE-AIOS-PLUGIN-PH1`; covers B-01–B-13 and explicitly requires B-13/REQ-014 no-side-effect evidence, coverage-gap declaration, non-mutating evidence checks and digest-bound ledger evidence |
| `citationAppendix` | C-01–C-12: total 12, verified 12, unverified 0, planned 0 |
| `applicationStructure`, `secretsAndCredentials`, `deploymentAccess` | set; approved root `.`; no deployment; vaultReady true from metadata check only |
| `securityHold` | active T-792/T-800; remediation incomplete; not accepted for deployment |

No secret values, credentials, personal data or host absolute paths are recorded in this plan or manifest.

## 22. Evidence map

- Approved direction: `research/aios-plugin-distribution/owner-direction-2026-12-29.md`.
- Research bundle: `research/aios-plugin-distribution/research.md` and the artifacts in §5.
- Contracts and schemas: `spec/schemas/aios-plugin-distribution/**` and the pinned contract notes under `research/aios-plugin-distribution/pinned/`.
- Board of record: the governed Project Office board (`pm_board`, SQLite store under the DSH profile) has project `P-22` with goal `G-192` ("AI OS plugin distribution — bundle manifest gate and unified plugin repository"), authoring task `T-836` (review), build task `T-837` (in_progress), and owner action `T-853`. A live read on 2026-12-30 confirmed those ids; the hosted board MCP (`mcp__board`) store is a separate legacy board (its P-22 holds only G-132/T-647/T-648 and its G-192 is an unrelated memory-audit goal), so the manifest `relatedBoard` intentionally names the governed Project Office ids. This board-store divergence is recorded as an owner/board-sync note, not used to invent ids or authority.
- Gate results: `.review/gate-result-aios-plugin-distribution-r5.json` is the revision-1.2 plan-review pass (48 covered, 40 pass, 8 advisory policy/legal, 0 blockers, exit 0). Independent sub-gate passes: `.review/gate-result-aios-plugin-distribution-documentation.json` (`documentation-gate-reviewer`, 2026-12-30, 10/10 checks; initial fail for documentation-state defects repaired and re-reviewed to pass) and `.review/gate-result-aios-plugin-distribution-schema.json` (`schema-gate-reviewer`, 2026-12-30, 12/12 checks). Historical `.review/gate-result-aios-plugin-distribution.json` / `.review/gate-result-aios-plugin-distribution-r4.json` record the revision-1 decision `fail` (39 pass, SEC-008 blocker, 8 advisory policy/legal recommendations); working returns are under `.review/returns/`. Completed-work records: fail `fc945d2` is preserved at `.review/gate-result-aios-plugin-distribution-completed-work-fc945d2.json` and superseded by pass `b107584` at `.review/gate-result-aios-plugin-distribution-completed.json`; the append-only chain, acknowledgements and history operations are `.review/review-ledger.jsonl`, `.review/evidence-acknowledgements.json` and `.review/history-operations.jsonl`, with the reconciliation audit at `docs/audits/aios-plugin-distribution-review-reconciliation-2026-12-30.md`.
- Manifest: `plans/aios-plugin-distribution.manifest.json`.
- Delivered operator evidence: `docs/audits/aios-plugin-inventory-2026-12-29.json` and `docs/audits/aios-plugin-inventory-2026-12-29.md` (run `inv-94e7d8fbbd7a723a`, 22 repositories, 63 items, 0 blocking, four declared coverage gaps); `research/aios-plugin-distribution/reference-cache-verification.json` (16/16); `research/aios-plugin-distribution/reference-baseline-manifest.json`; `research/aios-plugin-distribution/baseline-tree-manifest.json` (424/424 raw blobs at `4944dbf`) and historical `research/aios-plugin-distribution/baseline-tree-manifest-unborn-417.json`; `research/aios-plugin-distribution/inventory-source-map.json` (runtime env labels, no host paths); command outputs in §17.

## 23. T-866 Container service extension (owner-directed 2026-12-30)

This section is the post-r5 delta for the owner-directed Container workstream (P-22 / G-199 / T-865 / T-866). It is added because the owner directed the system to be fixed and tested, and then reviewed the result. The original plan §3 non-goal ("Changing `index.js`, `client.js`, Open Chat app behaviour, shell/kernel boundaries or the Container tab") is superseded **only for this T-866 slice** by the owner's 2026-12-30 direction; r5 remains the formal plan-review pass and is not rewritten. The completed-work review for T-866 is recorded separately against the frozen commit.

**Owner direction:** "we need to fix the MCP connections for watchdog as well. That would eliminate a lot of issues if the containers work and if the containers are moved outside of Open Chat into a first class object that can be used anywhere in the AI OS. Thats the main problem. Any agent with access to a container would then have access to the tools of their user role and scope." and "I want to fix the system and test the system." The owner review of 2026-12-30 confirmed the fix and the live T5/T6 proof and left the role matrix as the open owner decision.

**Declared files added/modified for T-866:**

| Path | Action | Responsibility |
|---|---|---|
| `lib/containers.js` | create | Pure `aios.container/1` model: record validation, lifecycle, attach/detach, connection binding, docs, role grants, access, effective-tool evaluation, legacy mirror helpers. |
| `index.js` | modify | `aios_containers` storage domain, `/api/aios-containers`, Host container guard, `container_status` tool, principal resolution, legacy endpoint authority order, OAuth-capable connections and authorize/sign_out/probe actions. |
| `client.js` | modify | First-class Containers app (home tile + Menu + Admin drawer), Open Chat Container view over the record, required-name create and Rename, Watchdog OAuth/tool-allowlist controls. |
| `spec/desktop-shell-api.json` | modify | Machine-readable contract for the container service, guard rule IDs, legacy deprecated mirror, naming and OAuth connections. |
| `docs/WATCHDOG.md` | modify | OAuth 0.4.0-rc.1 registration, per-connection tool scope, Container binding, corrected limitations. |
| `package.json` | modify | `check` runs the four Container/connection test files and `lib/containers.js` syntax. |
| `scripts/verify.mjs` | modify | Updated app/home/spec assertions for the first-class Containers app, OAuth support and the guard/tool registration. |
| `test/containers.test.mjs` | create | Model tests: validation, lifecycle, attachment, policy, role/group scope, migration. |
| `test/connections.test.mjs` | create | OAuth entry, legacy token inference, tool scope, fail-closed validation. |
| `test/container-guard.test.mjs` | create | Host guard, principal resolution, structured denial, `container_status`. |
| `test/container-acceptance.test.mjs` | create | Acceptance T1 close/reload, T2/T3 new + two sessions, T4 model change, T5 compaction, T8 worker scope, rename/required name, legacy mirror authority. |
| `docs/decisions/2026-12-30-container-first-class.md` | create | Owner-confirmed decision D-CONTAINER-01..10: kernel record, guard enforcement, tab as view, legacy deprecated mirror, naming, worker limit, OAuth boundary; role matrix left open. |
| `docs/decisions/2026-12-30-container-role-matrix.md` | create | OPEN owner decision record for `admin` / `user` / worker / group role matrix; no matrix is decided there. |
| `docs/decisions/2026-12-30-container-role-matrix-proposal.md` | create | Owner-provided six-role Container role matrix proposal (retained verbatim; sha256 `3806022457b982360ca2a29f5488d646c21d79f89cce5bdaeb984db879053f6b`). |
| `docs/decisions/2026-12-30-container-role-matrix-adopted.md` | create | Owner-adopted six-role direction + owner clarifications: Host Container with reusable Workers; pin resources -> deploy Worker -> execute; Super Admin owns Kernel/Shell Containers; gap analysis and implementation slices T-868/G-201. |
| `docs/decisions/2026-12-30-super-container-product-bundle.md` | create | Owner-adopted Super Container direction D-SUPERCONTAINER-01..07 / D-CONTAINER-13: product Super Container, per-repository child Containers with pinned resources, shipping the Super Container, containment grants no implicit access, Super-Admin Kernel/Shell, migration keeps standalone Containers valid. |
| `docs/decisions/2026-12-30-base-pin-rollback-flowgate.md` | create | Owner-directed D-BASE-01..07: base pinned to DSH 0.2.1-rc.5 (FlowGate's declared and verified runtime); isolated runtime/home `~/.dsh-pin-0.2.1`; fresh `aios-base`/`flowgate-dev`/`flowgate-dogfood` profiles with FlowGate 0.1.0; forward 0.4 port deferred; native 0.4 plugin not yet on the pinned base. |
| `docs/decisions/2026-12-30-approved-governance-adoption.md` | create | Owner-directed D-GOV-01..07: adopt approved governance systems instead of bespoke governance (AIOS Governing Documents, AGAF v2.2 + DEK, TRACE, Agent Governance Foundation AAP, Agile AI Foundation v1.1); declare the Governance Container pinning associations/repos/docs at exact commits/digests; map existing Container/FlowGate work to them; record pin set and container-model gap. |
| `docs/decisions/2026-12-30-governance-graph-phase1-proposal.md` | create | Peer-review corrections and PROPOSED (owner-decision-required) governance graph Phase-1 slate: enforcement-evidence-inclusive v1 scope, FlowGate source-only labels, HMAC key custody, standards authority ranking + ratified crosswalks, governing-docs hygiene amendment, RuleGraph boundary, decision recommendations D-1 through D-11; no implementation committed. |
| `docs/decisions/2026-12-30-container-completed-agent-loop.md` | create | Owner direction D-CONTAINER-14..18: FlowGate source-only process model; Container model completes the loop end to end (Governance/Super/repo/Host Containers, reusable Workers, task-scoped delegation, execution events/evidence, FlowGate ID references); end-to-end remains target until gaps (machine identities, delegation, execution events, guard-denial persistence, Container service on runtime) are implemented and parity-proven. D10=A and D11=A recorded. |
| `secrets.sweep` | modify | Owner decision 2026-12-30: add the three `~/.dsh/*-mcp.token` Cordis installation/runtime token sources to `ignore.sources`; they are not Vault-owned secrets, stay in place, and are not migrated/swapped/deleted by the sweep. |
| `docs/decisions/2026-12-30-sec-008-cordis-runtime-tokens.md` | create | Owner-confirmed D-SEC008-01..04: Cordis installation runtime tokens are ignore-listed and out of Vault scope; supersedes the Phase 1 temporary exception for these three files only. |
| `settings/governance-graph.json` | create | Phase-1 governance graph settings: expected pinned source counts, pins manifest path, status vocabulary; no secrets or host paths. |
| `lib/governance-graph.js` | create | Single-writer governance graph builder and read-only query functions over `node:sqlite`; projects pinned AIOS governing documents, AGF, TRACE, AGAF, FlowGate source-only model and AIOS enforcement evidence; emits integrity checks and recorded gaps. |
| `scripts/governance-graph.mjs` | create | Read-only governance graph CLI: build, status, parity, get, neighbors, find, coverage, sql. |
| `research/governance-graph/engine-proof.mjs` | create | `node:sqlite` engine proof for the governance graph: foreign keys, recursive CTE traversal, deterministic digest, read-only open refusal. |
| `test/governance-graph.test.mjs` | create | Governance graph fixture tests: evidence-inclusive build with DESIGN and source-only labels, deterministic fail-closed rebuild, read-only SQL refusal, engine proof. |
| `docs/audits/aios-governance-graph-mvp-2026-12-30.md` | create | Phase-1 implementation evidence: approved decisions, build metadata, node/edge counts, parity and integrity checks, 16 recorded gaps, engine proof, tests, sample queries, limitations. |
| `docs/decisions/2026-12-30-flowgate-in-place-owner-direction.md` | create | Owner direction D-FLOWGATE-01..06: use FlowGate's working part now; enabled in place on pinned `aios-base`; key isolation, single-main-session limitation, live-state projection, honest test boundary (model credentials absent). |
| `docs/audits/aios-flowgate-in-place-2026-12-30.md` | create | Test evidence for FlowGate in place: pinned host, repo `.flowgate` init and signed `flow.init` ledger entry, isolated key, live panel, findings F-FLOWGATE-01..04, what is not yet exercised. |
| `settings/container-artifact-pipeline.json` | create | Pipeline step gate definitions for the Container artifact: per stage, the outcome, what is required to produce it, what validation proves it, and the FlowGate gate/checks/approval. |
| `lib/container-artifact.js` | create | Container artifact model (`aios.container-artifact/1`): immutable revisions, digest chain, observed container + FlowGate state readers, shape role mapping, pipeline gate resolution, verify. |
| `scripts/container-artifact.mjs` | create | Keyless container artifact CLI: record/list/verify; appends a revision when observed material changes; local store `$DSH_HOME/aios/container-artifacts.jsonl`. |
| `test/container-artifact.test.mjs` | create | Pipeline gate definitions, artifact revision/gate/role/evidence/digest chain/tamper, active-change gate movement, container store reader. |
| `docs/decisions/2026-12-30-container-artifact-evolution.md` | create | Owner direction D-CONTAINER-19..24: Container as versioned artifact evolved through the pipeline; gate = outcome required + validation; first revision r1; honest limits. |
| `docs/decisions/2026-12-30-superadmin-worker-plugin-pilot.md` | create | Owner direction D-PILOT-01..08: superadmin/worker pilot; Agent Teams workers build a DSH 0.2.1-rc.5 plugin against the pinned repo specs; dependency set; honest boundary on superadmin/worker identities and dependency Containers; verified worker outcomes. |
| `pilot/dsh-aios-artifact-inspector/package.json` | create | Pilot plugin manifest v1 for pinned DSH 0.2.1-rc.5 (host entry, engines, bundle patch, read-only /aios-artifacts command). |
| `pilot/dsh-aios-artifact-inspector/cordis.patch.yml` | create | Plugin bundle patch insert row (`aios-artifact-inspector`, `dsh-aios-artifact-inspector`). |
| `pilot/dsh-aios-artifact-inspector/lib/index.js` | create | Plain ESM host entry (`name`, `inject`, `apply`); registers optional read-only `/aios-artifacts` command summarizing the container artifact ledger; no dependencies. |
| `pilot/dsh-aios-artifact-inspector/test/plugin.test.mjs` | create | 15 node:test tests: manifest/patch/entry contract, fake-ctx registration/cleanup, ledger summary/missing/malformed/unreadable, path resolution. |
| `pilot/dsh-aios-artifact-inspector/README.md` | create | Pilot plugin documentation, contract mapping, isolated-profile install/link/verify steps, corrected `-w` and schema notes, limitations. |
| `pilot/dsh-aios-artifact-inspector/scripts/probe-cordis.mjs` | create | Dev-only in-process pinned Cordis probe used as supporting evidence; not shipped in the plugin file list. |
| `research/aios-plugin-pilot/spec-brief.md` | create | Cited pinned DSH 0.2.1-rc.5 host-only plugin contract brief with verifier corrections (`-w`, dump-config-schema baseline). |
| `research/aios-plugin-pilot/check-spec.mjs` | create | Zero-dependency 18-check plugin contract validator; reference pinned FlowGate 18/18; pilot plugin 18/18. |
| `research/aios-plugin-pilot/verification/verification.md` | create | Worker 3 independent verification report (PASS on plugin-attributable requirements, deviations, isolation, limitations); raw outputs under docs/audits evidence root. |
| `docs/decisions/2026-12-30-budget-pricing-audit-proposal.md` | create | Budget/pricing/rewards audit findings and PROPOSED owner decisions D-BUDGET-01..11; no config, pricing, template or FlowGate change applied. |
| `research/budget-audit/audit-report.md` | create | Budget-auditor report: telemetry Q1-Q6, findings F-BUDGET-01..12, recommendations, owner decisions, limits, verdict; research artifact, not an implementation file. |
| `research/budget-audit/telemetry-review.md` | create | Telemetry review: sources, coverage, token buckets, distributions, anomalies, extraction trap, gaps. |
| `research/budget-audit/pricing-model.json` | create | Machine-readable model: rates, formulas, distributions, FlowGate budget mapping, pricing/Boost/concurrency worked examples, rewards linkage, assumptions, unknowns, decisions. |
| `research/budget-audit/analyze.mjs` | create | Deterministic read-only builtins-only auditor; recomputes aggregates from the session projection cache; no secrets or session content. |
| `research/budget-audit/analysis-output.json` | create | Pinned snapshot 2026-12-31T05:18:07.641Z of the auditor aggregate (2,404 sessions, 73.65B tokens, $920.12). |
| `research/budget-audit/hourly-pricing-peer-review.md` | create | ChatGPT SkyDive $25/hour peer review verified and corrected: arithmetic check, single-$/M and gross-margin corrections, FlowGate hourly-cap gap, break-even/concurrency scenarios, DeepSeek Flash hourly physics, proposed D-BUDGET-12 hourly envelope. |
| `research/budget-audit/hourly-physics.mjs` | create | Deterministic builtins-only read-only analyzer of cost per active agent-hour from `sessionStats.llmMs + toolMs`; aggregate output only, no session content. |
| `research/budget-audit/hourly-physics.json` | create | Pinned hourly physics output (`2026-12-31T05:37:29.877Z`): DeepSeek Flash weighted $1.0884/active h, median $1.4685, p99 $2.74, max observed $8.40; by-duration buckets and $25/h margins. |
| `research/budget-audit/process-efficiency-connected-hour.md` | create | Process-efficiency and connected-hour budgeting report: margin formula, measured inference rates, connected-hour reconciliation against $25, concurrency, idle-hour economics, remote-viewer and upload budget rules, D-BUDGET-13..15 proposals, reference digests. |
| `research/budget-audit/connected-hour-model.mjs` | create | Deterministic read-only connected-hour scenario model: observed-day/peak-day spreads, concurrency table, required non-inference allowance, worker ceilings, break-even hours, process-efficiency references. |
| `research/budget-audit/connected-hour-model.json` | create | Connected-hour model output (`2026-12-31T05:58:07.349Z`): Flash average day 8 connected h = $2.09 inference + $5.00 assumed non-inference = $7.09, 71.6% margin; 8 fully active workers at median = $11.75 inference, 33.0%; envelope soft $12.50/h / hard $17.50/h. |
| `research/aios-plugin-distribution/provenance.json` | modify | Research provenance register for the aios-plugin-distribution slice, updated with governance source pins; declared as a plan research artifact rather than review evidence. |
| `research/aios-plugin-distribution/pinned/flowgate-compat-0.1.0.md` | create | Pinned FlowGate 0.1.0 compatibility snapshot (`engines.dsh >=0.2.1-rc.5 <0.3.0`; source commit `0ac2d48f`; npm candidate `c193e98`) used by the base/FlowGate evidence. |

**SEC-008 owner clarification (2026-12-30):** the reviewer's SEC-008 fail at `e37507a` treated the three `~/.dsh/*-mcp.token` files as unretired Vault-migration candidates under the expired Phase 1 exception. The owner clarified that these are Cordis installation/manager runtime tokens tied to the package manifest and boot sequence, not Vault-owned secrets, and should have been ignore-listed. D-SEC008-01..04 records the ignore-list change and explicitly leaves the files in place; no SEC-008 vault-migration blocker remains for those three files. The other T-866 blockers (SEC-001 fix pending re-review; REP-016/020/021/022/023/025/026/028; policy signoffs) remain.

**Role-matrix owner direction (2026-12-30):** the owner supplied and adopted the six-role proposal (Super Admin, Admin, User, Host, Agent, Worker) and clarified that the Host is a Container that can deploy reusable Workers (pin resources -> deploy Worker -> execute) and that Super-Admin can own the Kernel and Shell as Containers. The adopted decision and gap/implementation plan are in `docs/decisions/2026-12-30-container-role-matrix-adopted.md`; old options draft is superseded. Implementation is a new slice (G-201/T-868), not yet coded; the current admin/user unrestricted defaults remain until that slice is planned, built and reviewed.

**Super Container owner direction (2026-12-30):** the owner clarified that a product is shipped as a **Super Container**: each repository gets its own Container with pinned resources and those Containers are part of the product's Super Container. Recorded as D-SUPERCONTAINER-01..07 / D-CONTAINER-13 in `docs/decisions/2026-12-30-super-container-product-bundle.md`; schema/migration/implementation are not yet coded (G-201/T-868 and base assembly G-202/T-869).

**Base platform assembly (owner-directed 2026-12-30; owner-corrected same day):** owner goal — assemble a fresh base bundle from a new profile (DSH Shell + existing native codebase + FlowGate gating, Shell UI, accounts, Container, apps, marketplace) plus FlowGate's recommended `flowgate-dev` and `flowgate-dogfood` profiles, then bring existing plugins onto it. **Owner correction:** the base is the earlier pinned state FlowGate was built against — DSH 0.2.1-rc.5 (FlowGate declares and verifies `engines.dsh >=0.2.1-rc.5 <0.3.0`) — not a forward port to 0.4.0-rc.1. Implemented and boot-proven per `docs/decisions/2026-12-30-base-pin-rollback-flowgate.md` (D-BASE-01..07) and `docs/audits/aios-base-platform-assembly-2026-12-30.md` §8: pinned DSH 0.2.1-rc.5 runtime installed under the isolated home `~/.dsh-pin-0.2.1` (daily 0.4 desktop and `~/.dsh` untouched); fresh `aios-base`, `flowgate-dev` and `flowgate-dogfood` profiles created from the shipped `web` template; FlowGate 0.1.0 installed from npm in `aios-base`, linked from built source in `flowgate-dev`, and installed from a packed tarball in `flowgate-dogfood`; all three boot (HTTP 200; FlowGate client markers; clean logs) and `--dump-config` shows the FlowGate plugin/preset. Live gating session not yet exercised; the current native AI OS plugin targets 0.4 (`engines.dsh >=0.4.0-rc.1`) and is not yet on the 0.2.1 pinned base; the 0.4 forward-port probe (`docs/audits/aios-flowgate-0.4-port-probe-2026-12-30.md`) is retained only as future-upgrade evidence. Board G-202/T-869. Compatibility source snapshot: `research/aios-plugin-distribution/pinned/flowgate-compat-0.1.0.md` (register `EXT-FLOWGATE`, capability `CAP-FLOWGATE-COMPAT`).

**Approved governance adoption (owner-directed 2026-12-30):** the owner directed that we focus on approved governance systems instead of creating our own, with a Governance Container pinning the associations and repos as source of truth, and that DeepSeek Harness docs and FlowGate be pinned at the right commits. Recorded D-GOV-01..07 in `docs/decisions/2026-12-30-approved-governance-adoption.md` and the pin manifest `docs/audits/aios-governance-container-pins-2026-12-30.json`: AIOS Governing Documents (`gateway-global-ai/aios-governing-docs`, commit `c09b2dff…`), AGAF v2.2 + DEK Appendix v1.13 (Zenodo DOI `10.5281/zenodo.19200231`), TRACE (IEEE Access Vol. 14; `calboreanu/TRACE` commit `e3a70d0e…`, Apache-2.0), Agent Governance Foundation AAP (`agent-governance-foundation/agf-standards` commit `277bde71…`, Apache-2.0), and Agile AI Foundation standard v1.1 (`AAF-FAE-1.1-2026`). All three pinned profiles now use FlowGate source commit `0ac2d48f…` (npm 0.1.0 replaced in `aios-base`); DSH source + `docs/` + `website/` are pinned at tag `dsh-v0.2.1-rc.5` commit `b830ec95…`. The `ai-os-bundle` docs pin at `a27af8b2` (0.4.0-rc.1) is flagged stale for the rolled-back base. Parity check and FlowGate source-of-truth mapping are in `docs/audits/aios-agent-loop-parity-2026-12-30.md`: FlowGate is installed but not initialized (no `.flowgate/`), downstream files are not yet projected, and parity is not established. The Governance Container is declared/pinned in the manifest but no live Container record exists yet — `aios.container/1` cannot hold multi-association/multi-repo/commit + document pins, and the pinned base has no Container service. No conformance claim is made against AGAF, TRACE, AGF AAP or AIOS Governing Documents. Board G-203/T-870; G-201/T-868.

**Governance graph research and Phase-1 proposal (owner-directed 2026-12-30):** six governance auditors mapped the approved standards, AIOS Governing Documents, DSH structure/agent loop, FlowGate gates/artifacts/validation, and AIOS Kernel/Shell/containers/apps/agents/workers; synthesis `docs/audits/aios-governance-knowledge-graph-research-2026-12-30.md` with reports in `docs/audits/governance-graph/`. Verdict: no FlowGate or approved-governance-org source ships a governance database/knowledge graph; v1 recommendation is a derived, rebuildable, read-mostly SQLite property-graph projection over the pinned systems of record (never authority). Peer review accepted the result and required six pre-Phase-1 corrections: include AIOS enforcement evidence (containers, guard denials, review ledger/gate results, baseline/reference manifests) in v1; label FlowGate edges source-only or port/test FlowGate on 0.4; settle HMAC key custody; ratified crosswalks + primary-source-per-concept standards ranking; governing-docs hygiene via amendment path; separate governance graph from RuleGraph. Corrections and the proposed owner-decision slate (D-1 through D-11) are in `docs/decisions/2026-12-30-governance-graph-phase1-proposal.md` — **PROPOSED, owner decision required; no implementation committed** (uncommitted builder draft removed). Board G-204/T-871 (research, review), G-205/T-872 (build backlog).

**Owner decisions recorded (2026-12-30):** in Watchdog artifact `UPD-2026-12-30-P22-03`, **D10=A** — FlowGate is source-only; the Container model completes the loop end to end; no FlowGate 0.4 port is required for this path — and **D11=A** — ratified governing-docs registry-hygiene amendment first. Owner direction: *"for the Flowgate model, it looks like our container model essentially completes the loop so Flowgate is source only but with our containers it is end to end."* Recorded in `docs/decisions/2026-12-30-container-completed-agent-loop.md` (D-CONTAINER-14..18): FlowGate owns process definition/source truth; Containers own runtime authority/evidence; graph cross-links FlowGate change/task/receipt IDs to Container/Worker/Delegation/ExecutionEvent IDs; FlowGate nodes stay `status: source-only`; end-to-end is not claimed until execution events, guard-denial persistence, machine identities/delegation, Worker deployment and Container service on the runtime exist and a parity run proves the trace. Remaining open decisions: D-1 through D-9; D-1, D-2, D-3 and D-5 still unblock Phase-1 build. The uncommitted builder draft was removed before commit; no implementation is committed. Board G-205/T-872 (build backlog) and T-873 (D11 amendment, ready).

**Governance graph Phase 1 built (owner-approved 2026-12-30):** the owner approved the full decision slate: all decisions D-1 through D-11 are recorded as option A in Watchdog artifact `UPD-2026-12-30-P22-03` (D-10: FlowGate source-only, containers complete the loop; D-11: governing-docs registry-hygiene amendment first). Phase 1 is implemented as repo tooling plus a local read-mostly SQLite property-graph projection (`node:sqlite`, single-writer builder, deterministic rebuild, read-only CLI): `lib/governance-graph.js`, `scripts/governance-graph.mjs`, `settings/governance-graph.json`, `research/governance-graph/engine-proof.mjs`, `test/governance-graph.test.mjs`, and evidence `docs/audits/aios-governance-graph-mvp-2026-12-30.md`. The real build `b_9fc404d5b44105ed` from the pinned sources produced 621 nodes, 1,422 edges, 10 sources, 1,429 evidence references and 0 crosswalks; parity is pass with 6/6 integrity checks and 16 recorded gaps (571 untyped and 35 unresolved governing-docs cross-references, SOURCE NOT CLEAN caveat, FlowGate source-only with no live state and `hmac_verified=0`, guard denials unpersisted and no ExecutionEvent ledger, empty crosswalks, DSH extractor deferred to v1.5, RuleGraph separate). Status labels: VERIFIED 130 (pinned or observed, not conformance), UNVERIFIED 295, source-only 188, DESIGN 8. Tests: 4/4 governance-graph and 304/304 repository suite; engine proof 5/5. The builder reads no FlowGate key and writes only the local SQLite file; no board/Cloudflare mirror, no FlowGate change, no external dependency, no conformance claim. Follow-ups: T-873 (D-11 registry hygiene), execution-event and guard-denial persistence, Container service on the runtime, owner-gated HMAC live-state adapter, v1.5 DSH extractor and read-only MCP exposure. Fresh completed-work review is still required; T-866 remains failed and is not closed here. Board G-205/T-872.

**FlowGate in place (owner-directed 2026-12-30):** the owner directed that FlowGate not be held out until 100% ready — use the working part now and test with FlowGate in place; failures will be addressed as they surface. Implemented on the pinned `aios-base` profile (DSH 0.2.1-rc.5, FlowGate 0.1.0 at source `0ac2d48f`): `.flowgate/` initialized in the repo (`flow.init` seq 1 at 2026-12-30T20:35:15-08:00), live FlowGate panel bound to the repo session, and the ledger key isolated under the pinned home via the profile `ledgerKeyPath` override. The first trial bound the pre-existing Default workspace and created a daily-home key; the stray `Default workspace/.flowgate` and created daily `~/.dsh/flowgate` key directory were removed, no key content was read, and the host was restarted with the repo session first. Governance graph extended read-only and keyless to project live `.flowgate` state: build `b_699e196f8a3e96a7` = 628 nodes, 1,470 edges, 11 sources, parity pass, 8/8 integrity checks, 17 gaps; `flowgate.live-state` is now a passing integrity check; `flowgate.hmac-unverified` added; `flowgate.runtime-binding` and schema-versioning remain; static FlowGate model nodes stay source-only. Container shape across the FlowGate pipeline added as DESIGN topology: new RepoContainer, ProductRelease and EvidenceReceipt DESIGN nodes; 39 DESIGN-labelled edges across the loop, all 9 stages and all 9 gates (S4 executed by Worker, S5 evidenced by EvidenceReceipt, S6 released by ProductRelease), the live Container as candidate RepoContainer role, and the live FlowGate project as process contract reference; new gap `container.loop.design-only`; 0 runtime bindings claimed. Tests: governance-graph 5/5 and repository suite 305/305. Decision record `docs/decisions/2026-12-30-flowgate-in-place-owner-direction.md` (D-FLOWGATE-01..06) and evidence `docs/audits/aios-flowgate-in-place-2026-12-30.md`. Honest boundary: the pinned host has no model credentials ("No models available"), so agent-level gating (unplanned-write denial, change lifecycle, human gates, verification receipts) is not yet exercised; host init, signed ledger, live panel and graph projection are verified. The pinned host remains running locally for the owner to sign in and continue the test. Board G-205/T-872.

**Container artifact evolution (owner-directed 2026-12-30):** the owner directed that the Container be recorded as an artifact evolved through the pipeline, and that each pipeline step's gate become what is required to produce the outcome and validate it. Implemented as `aios.container-artifact/1` immutable revisions in the append-only local ledger `$DSH_HOME/aios/container-artifacts.jsonl` (`lib/container-artifact.js`, `scripts/container-artifact.mjs` record/list/verify; digest + `previousDigest` chain; keyless). Each revision records the observed `aios.container/1` snapshot, the FlowGate stage/change/ledger head, the candidate loop-shape role (`repo-container` → `aios:design:repo-container`), evidence refs, and the gate block. `settings/container-artifact-pipeline.json` defines nine pipeline steps (roadmap/GR, S0/G0, S1/G1, S2/G2, S3/G3, S4/G4+TG, S5/G5, S6/G6, archived): outcome, `required[]` to produce it, `validation[]` (FlowGate checks + owner approval where human), and gate/approval. Each revision records gate status from observed FlowGate state, `validated`, and `validationEvidence`; a gate passes only when the outcome exists and validation evidence is present. First real revision r1: container `cnt_ac9da952e2f2` (observed record rev 3) at S0 pending / G0 pending, role repo-container candidate, digest `9155d8b9…`, evidence `aios_containers.json`, `.flowgate/state/ledger.jsonl#seq=1`, `project.md`, `config.yaml`; `validated:false`. Revisions r2 `S1:active / G1:in-progress` (`0aeb5776…`, A-001 created, G0 passed, ledger seq 16) and r3 same stage (`7f310e4e…`, RK-1/RK-2 approvals, seq 21). Agent-level FlowGate test under the added model: unplanned write denied by `R-NO-CHANGE` (probe file absent); A-001 created with G0 passed and S1/G1 pending; `R-BUDGET` risk takeover denied `read` and `flow_submit_analysis` (owner approved RK-1/RK-2; A-001 active at S1, analysis unsubmitted, no source changed). Graph projects `ContainerArtifactRevision` with `HAS_ARTIFACT_REVISION`, `EVOLVED_FROM`, `RECORDED_AT_STAGE`, `IN_PIPELINE_PROJECT`, `DESIGN_EVALUATED_AT_GATE` (design), `DESIGN_MAPS_TO_ROLE` (design); builder verifies digest/chain fail-closed. Current build `b_045db508474e9b12`: 652 nodes, 1,528 edges, parity pass, integrity 9/9, gaps 17 (`container.loop.design-only` updated; runtime bindings remain 0). Tests: container-artifact 4/4, governance-graph 5/5, full suite 309/309. Decision record `docs/decisions/2026-12-30-container-artifact-evolution.md` (D-CONTAINER-19..24); evidence §10–§11. Not yet: automatic capture at pipeline transitions, observed gate-validation evidence (no change/execution yet), Worker/Delegation/ExecutionEvent runtime records. Board G-205/T-874.

**Superadmin worker plugin pilot (owner-directed 2026-12-30):** the owner directed that a series of agents/workers be deployed for the AI OS as a superadmin, with dependencies as containers, and their ability tested by building a plugin that follows the pinned repo specs. Recorded D-PILOT-01..08 in `docs/decisions/2026-12-30-superadmin-worker-plugin-pilot.md`: the owner/lead acts as superadmin stand-in; workers are Agent Teams subagents with disjoint write scopes; machine superadmin/worker identities, task-scoped delegation and ExecutionEvents remain DESIGN-only and are not claimed; actual dependency Container records are not yet writable in `aios.container/1` (pinned dependencies are read-only references: DSH 0.2.1-rc.5 runtime/docs, FlowGate 0.1.0 source, AIOS governing docs/AGAF/TRACE/AGF pins, workspace Container `cnt_ac9da952e2f2`). Three workers delivered: Worker 1 `research/aios-plugin-pilot/spec-brief.md` + 18-check `check-spec.mjs` (pinned FlowGate reference 18/18); Worker 2 `pilot/dsh-aios-artifact-inspector/` — host-only plugin with manifest v1, bundle patch insert row, plain ESM `name`/`inject`/`apply`, optional read-only `/aios-artifacts` command over the container artifact ledger, README, 15/15 tests, pinned Cordis probe; Worker 3 independent verification in a new isolated `aios-pilot` profile on the pinned home: check-spec 18/18, tests 15/15, `--dump-config` exit 0 with plugin row and no skip warning, boot ready ~4.6s, bare `/` 401, token URL with cookie jar 200 (37,907 bytes, `text/html`, `DeepSeek Harness`), server stopped, other profiles/FlowGate/daily untouched. Two command deviations corrected: `plugin add link:` needs `-w` on this profile (without it `ERR_PNPM_ADDING_TO_ROOT`), and `--dump-config-schema` exits 1 from pre-existing shipped preset diagnostics (identical on a plugin-free baseline; plugin entry imported with 0 diagnostics). Evidence: `research/aios-plugin-pilot/verification/verification.md` + `docs/audits/aios-plugin-pilot-verification/` (30 raw outputs acknowledged as evidence; launch token redacted). Not verified: live `/aios-artifacts` UI invocation (no model in pilot profile), HMR/uninstall/pack/publish; the pilot does not prove superadmin enforcement, dependency-Container binding, FlowGate-gated workers or ExecutionEvent evidence. Board G-205/T-875.

**Budget, pricing and rewards audit (owner-directed 2026-12-30):** the owner asked to review telemetry, deploy an auditor that analyzes budgets for various kinds of work and builds an accurate pricing model, and analyze how the integrated rewards system's pricing ties to budgeting and FlowGate use. Deployed Worker `budget-auditor` (Agent Teams, task-10; write scope `research/budget-audit/`; read-only elsewhere), which delivered `audit-report.md`, `telemetry-review.md`, `pricing-model.json`, `analysis-output.json` and the deterministic builtins-only `analyze.mjs`. Owner-facing proposal with PROPOSED decisions D-BUDGET-01..11 is `docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`; **no pricing, budget, template, rewards or FlowGate configuration/code was changed** pending owner approval. Headline findings: (1) telemetry snapshot `2026-12-31T05:18:07.641Z` = 2,404 non-zero sessions, 73,651,692,500 tokens, $920.122267 at DeepSeek V4.1 Flash peak list rates in 62 days = $451.75/month-equivalent, $18.78/active day, mean $0.382746/session, p90 $0.528326, p99 $5.822986, max $20.075663, peak day $75.371552; cumulative usage must be read from `tokenUsage.val.totals` (F-BUDGET-01 extraction trap; last-step usage undercounts by ~120× tokens / ~67× cost); (2) cacheRead is 98.78% of tokens but 47.44% of cost, input+output are 1.21% of tokens and 52.30% of cost, so FlowGate's raw-token budget (`low 200k/medium 600k/high 1.2M/ultra 2M`, verified session-cumulative over `uncachedInputTokens+outputTokens+cacheReadTokens+cacheWriteTokens`) is a work-volume/human-attention guard, not a cost control (F-BUDGET-02/03); current budgets correspond to about $0.0086/$0.0259/$0.0517/$0.0862 at FlowGate-scale mix, and A-001 (396,164 cumulative, three owner approvals) cost an estimated $0.005–$0.027; (3) the approve→emit→new-RK retrigger (`engine.ts:2865-2868` matches only open pendings) loops, so recommended fixes are low=600k (covers A-001 with 1.5× headroom), ladder 600k/2M/6M/15M, an approval watermark, change-scoped delta and a USD/BET guard (F-BUDGET-04/05); (4) the template rewards/pricing layer (base $0/1 agent, SMB $49/4, Enterprise $199/8, Developer $79/4; earned stages 1/2/4/8; effective concurrency = min(tier maxAgents, earned capacity)) has **zero** references to token budgets, usage, cost or FlowGate, the free tier is uncapped, and expired/declined Boosts can be re-offered (F-BUDGET-08/10; at full stage a renewing free Boost exposes up to $1,217.60/month SMB or $2,435.20/month Enterprise); at observed session costs SMB breaks even at 128 avg sessions (93 at p90), Enterprise at 520 (377), Developer at 206 (150), and the operator run-rate $451.75 is 3.78× Enterprise's proposed $119.40 allowance (cost-based Enterprise-equivalent $752.92/month at 30% margin + 10% platform; not a customer forecast); (5) project billing is not measurable: `project_usage_get(P-22, 90d)` = 0 events / costUsd null while the Telemetry tab reads global cache-derived `/token-monitor/usage`, and the cache has no work-kind/change/project/agent/outcome/tier/Boost labels, so work-kind budgets are band-anchored proposals. Proposed pricing shape: allowance = 60% of price, overage at 1.3× cost, hard stop at 2× allowance, free tier $5/month hard cap, Boost $10/effective-stream/24h (SMB $10/$20/$40/$40; Enterprise $10/$20/$40/$80 by earned stage) and one Boost per tier per 30 days or paid; per-stream envelopes monthly $60/$120 soft/hard and daily $10/$25; rewards gate quality/parallelism, pricing gates capacity/cost, FlowGate enforces the per-change envelope, and rewards/credits never add inference without prepaid balance or matched cap. `usage_event` persistence with labels and invoice reconciliation are required before commercial prices. Auditor outputs are aggregates only; honest boundary: high confidence in observed cost arithmetic, medium in all-model cost (non-DeepSeek approximated at DeepSeek rates), low in per-work-kind budgets and commercial pricing (template state demo-only; no customer, invoice, concurrency or Boost data). Board G-206/T-876.

**SkyDive $25/hour peer review and DeepSeek Flash hourly physics (owner follow-up 2026-12-30):** the owner supplied a ChatGPT peer review pricing SkyDive at $25 per billed hour using the audit's FlowGate-scale rate of $0.0431/M tokens. Verification and corrections are in `research/budget-audit/hourly-pricing-peer-review.md`; reproducible physics in `research/budget-audit/hourly-physics.mjs` → `hourly-physics.json`; proposal updated with **D-BUDGET-12** in `docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`. **Arithmetic verified:** all 8 peer rows reproduce exactly at $0.0431/M, and the proposed 600k/2M/6M/15M ladder matches R1. **Corrections:** (1) the margins are inference-only, not gross margin (after assumed 10% platform cost of price, 87.41–89.90%); (2) one $/M rate misstates the larger tiers — observed cost/M falls from $0.1518 (<100k) to $0.0101 (≥1B) as sessions become cache-heavy, so at observed band mixes 6M costs ~$0.12 and 15M ~$0.20, not $0.2586/$0.6465 (peer overstates High/Ultra 2.1×/3.2×); (3) "one full budget consumed per billed hour" is not enforced by FlowGate — budgets are per-change, session-cumulative raw tokens with no hourly clock, reset, USD or cross-stream aggregate, and the RK retrigger loop still exists; one billed hour can contain many changes/sessions/streams and one change can span hours. 24.25% of observed sessions exceed 15M tokens; p99 session $5.823, max session $20.076; 8 streams each consuming one Ultra budget/hour cost $5.17/h at the peer's rate (69.3% after assumed 10% platform), and 8 streams at the observed active-day rate (6.13 sessions/h each) cost $18.78/h (14.9% after platform). **DeepSeek V4.1 Flash hourly physics** (2,249 timed `deepseek-flash` sessions; active time = `sessionStats.llmMs + sessionStats.toolMs`; 752.53 active hours; $819.05 at list rates; wall-clock excluded because timestamps are inconsistent with active time on some sessions): fleet-weighted average **$1.0884 per active agent-hour** (total $ ÷ total active hours); unweighted mean **$1.47** and median session **$1.4685 per active hour**; p75 $1.74, p90 $2.03, p95 $2.20, p99 $2.74; **maximum observed session-average $8.40/active hour** (short 0.5-min, 1.8M-token session); max among sessions ≥10 active min $3.36, ≥30 and ≥60 min $2.74; median session 5.9 active min (mean 20.1 min, max 1,366.3 min); longest/highest-cost session $20.076 over 900.1 active min = $1.34/h, and the top 10 sessions by total cost all run $0.65–$1.34/active hour. Short sessions burn more per hour (<5 min weighted $1.56, p99 $3.49) than long sessions (≥60 min weighted $0.91/h). At $25/billed hour: inference-only margin 95.65% weighted / 94.13% median / 89.03% p99 / 66.38% max observed; after assumed $2.50/h platform: 85.65% / 84.13% / 79.03% / 56.38%. **D-BUDGET-12 proposal:** $25 per billed active hour with an account-level hourly envelope shared by all sessions/workers — included inference $15/account-hour (60% of price), overage 1.3× cost, hard stop $30/account-hour; flat $15/account-hour alternative (30% floor) or tighter $7.50/h launch option; per-stream sub-cap = account allowance ÷ effective streams; bill active hours only; enforce with a USD/BET hourly meter fed by `usage_event` timestamps. 155 non-DeepSeek sessions excluded from the Flash-only headline; all-model weighted $1.02/active hour. **No pricing, budget, template or FlowGate config changed; owner decision required.** Board G-206 / T-877.

**Process efficiency and connected-hour budgeting (owner-directed 2026-12-30):** the owner set process efficiency as the next budgeting item: revenue is billed on **connected hours** (e.g. SkyDive keeps the connection open while the mic is on), inference is actual model usage across **all parallel workers**, idle time carries connection/infrastructure cost, and the auditor must reconcile **total cost per connected hour** against $25 — not the $1.09 per active agent-hour. Reference inputs: Governed-Velocity-Research-Paper.docx (total delivery cost `C`, context-slicing illustration 88% input-token / 59.9% compared-cost reduction, validated outcome velocity, cost per accepted outcome, event/cost telemetry contract), scaling_flash_models.txt (deterministic processing vs model intelligence; 8×100K → 8×12K illustrative), User-Upload-Disclosure-Disposition.md (v0.1 disposition row per upload; kept+quarantined+deleted+pending = total; secrets quarantined never deleted; D1 from first upload; strictest security class wins). Deliverables: `research/budget-audit/process-efficiency-connected-hour.md`, `connected-hour-model.mjs` → `connected-hour-model.json` (generatedAt 2026-12-31T05:58:07.349Z), `pricing-model.json → connectedHourModel`; proposed **D-BUDGET-13/14/15** in `docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`; Watchdog U-BUDGET-03. Formula: `Margin = (Revenue − inference − streaming − infrastructure − other) / Revenue`. **Measured inference inputs:** $1.0884/active agent-hour fleet-weighted, $1.4685 median session, $2.7414 p99, $8.4047 max observed; Flash-only observed average active day $16.72 inference / 15.36 active agent-hours; all-model $18.78 / 18.38; peak day $75.37. **Connected-hour reconciliation (Flash average day; non-inference assumed $5.00/h = streaming $1.00 + infrastructure $1.50 + platform/payment/support $2.50 — ASSUMPTIONS, not measured; each $1/h = 4.0 margin points):** 8 connected h/day → $2.09 inference + $5.00 = $7.09, **71.6% margin**; 4h → $9.18, 63.3%; 2h → $13.36, 46.6%; 1h → $21.72, 13.1% (15.36 average concurrent agents is infeasible under an 8-stream ceiling); 24h → $5.70, 77.2%. All-model 8h → $7.35, 70.6%. Peak day: 8h → $14.42, 42.3%; 4h → $23.84, 4.6%. **Concurrency (all workers fully active for the connected hour):** 1 → $1.09/$1.47/$2.74 inference (weighted/median/p99); 4 → $4.35/$5.87/$10.97; 8 → $8.71/$11.75/$21.93 (margins after assumed $5.00: 45.2%/33.0%/−7.7%); max observed rate × 8 = $67.24/h. At 8 fully active workers the non-inference line must be ≤ $8.79 (weighted) or $5.75 (median) for a 30% margin, ≤ $3.79/$0.75 for 50%; at p99 even $0 non-inference gives 12.3% inference-only margin. **Break-even connected hours/day** with $5.00/h assumed non-inference: Flash avg day 0.84h (0%) / 1.34h (30%) / 2.23h (50%); all-model 0.94/1.50/2.50h; peak day 3.77/6.03/10.05h. **D-BUDGET-13 (proposed):** connected-hour billing $25; account-level envelope soft total $12.50/h (50% margin) = inference $7.50 + non-inference $5.00; hard total $17.50/h (30% floor) = inference $12.50 + non-inference $5.00; all sessions/workers share the cap; idle connection accrues streaming/infrastructure only, no inference; replace placeholders with measured bills; revises D-BUDGET-12 active-hour basis. **D-BUDGET-14 (proposed):** remote viewer — mic-only one-way TTS, deterministic managed connection, client-side queued text, event-driven 1–24 fps video with change detection, timestamped limited-string context, no event/model call when nothing meaningful changes; no live model session while idle; frames/events/context capped; illustrative frame volume 1 fps = 4.17% of 24 fps (95.8% fewer), event-only at 1 fps/10% change = 0.42% (99.58% fewer). **D-BUDGET-15 (proposed):** uploads — worker-first, original saved as reference artifact, claims with sources and verified vs claimed, large files never in main agent context, very large files sliced across bounded parallel workers, per-upload disposition + cost row from first upload, secrets quarantined never deleted and values never logged, storage per GB-month, service workers inside the account envelope; at DeepSeek Flash uncached input $0.30/M the paper’s 88% input-token cut saves $0.2112 per 8-worker run before indexing cost; fleet cost shares: uncached input 21.28%, output 31.03%, cacheRead 47.44%, cacheWrite 0.26% → a 50% uncached-input cut saves about 10.6% of inference cost; cutting cacheRead saves much less. Deterministic indexing/parsing/gates belong to infrastructure; model intelligence only where judgment is required. **No pricing, budget, template, FlowGate or application code changed; owner decisions D-BUDGET-13..15 required.** Board G-206 / T-878.

**Evidence (acknowledged, not declared implementation files):** `docs/audits/aios-container-dependency-inversion-finding-2026-12-30.md`, `docs/audits/aios-container-service-contract-2026-12-30.md`, `docs/audits/aios-container-service-implementation-2026-12-30.md`, `docs/audits/aios-base-platform-assembly-2026-12-30.md`, `docs/audits/aios-flowgate-0.4-port-probe-2026-12-30.md`, and the earlier T-865/T-866 evidence under `.review/` and `docs/audits/`.

**Verification for this delta:** `node scripts/verify.mjs` PASS; `node scripts/plan-gate.mjs` PASS; `node --test ...` all unit tests pass including `test/containers.test.mjs`, `test/connections.test.mjs`, `test/container-guard.test.mjs`, `test/container-acceptance.test.mjs`; live Host guard denial and restoration recorded in `docs/audits/aios-container-service-implementation-2026-12-30.md`. The review-ledger STALE/ORPHAN status clears only after this plan/manifest declaration is committed and a fresh completed-work review pass is appended at that frozen commit.

---

## Appendix — pre-submission self-check

- [x] Normative definition satisfied; A1–A12 artefacts exist; documentationGate and schemaGate independently passed on 2026-12-30; r5 remains the formal plan-review pass.
- [x] Gate-critical headings and keywords are intact.
- [x] Plan references its manifest filename, `docs/APPLICATION_STRUCTURE.md` and `settings/cloudflare.json`.
- [x] Every `REQ-001`–`REQ-014` maps to a behaviour spec and task gate; every B-spec has unit/inputs/outputs/errors/boundaries/test/command; every task gate has reads/pass/fail/evidence.
- [x] Citation control: B-13 → `test/plugin-gate-integration.test.mjs` → `node --test test/plugin-gate-integration.test.mjs` is declared in manifest `behaviourSpecs`, `taskGates.behaviourSpecIds`, task-gate pass/fail/evidence, and plan §13; its executed output is recorded in §17 (VERIFIED).
- [x] Research bundle exists; all 31 provenance entries are verified; open questions are explicit (7 open, OQ-04/OQ-05 resolved); documentationGate and schemaGate independent passes recorded.
- [x] Schema entities have authoritative JSON Schemas, migrations, rollback and real-engine evidence; schemaGate independent pass recorded.
- [x] External docs and contracts are pinned in one `apiDocs[]`; no unnamed API capability is claimed.
- [x] Key workflows have Mermaid diagrams D-1–D-8; context, dataflow, sequence and flowchart/state kinds are present; every diagram is referenced and matches the delivered reference-cache, coverage-gap and optional `--ledger` flows.
- [x] File tree is repository-relative, inside approved root; module trace and requirement trace are complete; no host paths or secret values.
- [x] T-800 blocks are complete; `vaultReady` is truthful; no deployment/publish/install occurs; security hold recorded.
- [x] Journey steps J-01–J-05 are served; no orphan UI/API surfaces exist.
- [x] Six skills resolve and cover the required roles; author and working reviewers are separate; formal revision-1.2 review passed at r5 with 48 checks and 0 blockers.
- [x] Citation appendix has 12 rows: 12 VERIFIED, 0 UNVERIFIED, 0 planned; no planned command is claimed as passed.
- [x] Plan gate is PASS (C-01); formal plan-review pass at r5; documentationGate and schemaGate independently passed on 2026-12-30; r5 is not rewritten.
- [x] Plan review occurred before any code was written; implementation followed in T-837 (commit `8351040` plus the review-repair commit on top of `4944dbf`), as recorded in §17 and §18.
