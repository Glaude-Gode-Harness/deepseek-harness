# Container / Super Container GitHub pin array + validation gate — 2026-12-31

Task: **T-918** (P-22 / G-201). Owner demand: add a commit-pinned `github` array to the
Container and Super Container schema, make a Container exist and be validated before work
can be done in it, seed the first array with the DeepSeek Harness, run a review, run the
checks, and have the review checked.

Status: **implemented; independent review round 1 returned `changes` (one blocking regression
+ majors); blocking/major code and documentation findings were fixed; round 2 returned `pass`;
the separate review-check returned `pass` and its non-blocking findings are addressed/accepted**
(see §8 and §11). Live host process has not been restarted; open owner decisions and accepted
limits remain in §9.

---

## 1. What changed

| Area | File | Change |
|---|---|---|
| Pin schema + verifier | `lib/github-pins.js` (new) | `parseGithubPinUrl`, `normalizeGithubPins`, `computeGithubPinsDigest`, `normalizeGithubValidation`, `resetGithubValidation`, `evaluateGithubPinGate`, `verifyGithubPins` |
| Container schema + guard | `lib/containers.js` | `kind` (`container`\|`super-container`), `parentId`, top-level `github[]`, `githubValidation`; new actions `set_github_pins`, `record_github_validation`; guard evaluates the Super Container parent and the Container pin gate before normal policy |
| Host wiring | `index.js` | snapshots expose `kind`/`parentId`/`github`/`githubValidation`; route action `set_github_pins` and `verify_github_pins`; agent tool **`container_verify_pins {containerId?}`** |
| Operator CLI | `scripts/container-github-pins.mjs` (new) | `list`, `show`, `create`, `set-pins`, `verify`; handles the DSH storage envelope `{unit, global, tables}`; atomic write; real GitHub check |
| Record schema | `spec/schemas/aios-plugin-distribution/container-record.schema.json` | requires `kind`, `parentId`, `github`, `githubValidation`; enumerates the pin item and validation result shapes |
| Grounding | `research/aios-plugin-distribution/container-dsh-grounding.json` | 119 logical schema paths = 18 `dsh-contract` + 101 `aios-extension`; 26 new AIOS-extension paths for the pin fields, cited to `lib/github-pins.js` and `lib/containers.js`; all shifted `aios.locator` ranges re-derived from the verbatim quotes by `tools/update-grounding.mjs` |
| API spec | `spec/desktop-shell-api.json` | container record, actions, guard rules, `container_verify_pins` tool and grounding counts updated |
| Tests | `test/container-github-pins.test.mjs` (new), `test/helpers/container-pins.mjs` (new), existing container/grounding tests | see §6 |
| SQL projection + engine proof (review F-01) | `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql`, `research/aios-plugin-distribution/engine-proof-containers.mjs` | `container_records` now carries `kind`, `parent_id`, `github_json`, `github_validation_json` (CHECK on kind); the fixture, INSERT, rebuild and SQL-guard rows round-trip one commit-pinned file pin; `node research/aios-plugin-distribution/engine-proof-containers.mjs` exits 0 with the same output shape (32 schema cases, 13/13 alignment, 9/9 SQL guards, round-trip true, 2/0 tables after rollback) |
| Plan / provenance / manifest parity (review F-02) | `plans/aios-plugin-distribution.plan.md`, `plans/aios-plugin-distribution.manifest.json`, `research/aios-plugin-distribution/provenance.json` | grounding counts corrected to 119/119 paths, `container-record` 82, `aios-extension` 101; plan's `container_records` column mapping lists the new fields; C-14 engine-proof output is unchanged and still exit 0 |
| Docs parity (review F-03) | `README.md` (root), `docs/DEVELOPER_API.md` | root README now describes the two live records (Super Container + child, pins, validation), the implemented containment/pin gate and the still-open target items; DEVELOPER_API lists `container_verify_pins`, `set_github_pins`/`verify_github_pins`, `githubValidation`, `lib/github-pins.js`, `scripts/container-github-pins.mjs`, the 43-test suite and 119/101 grounding counts |

## 2. Pin contract

A pin is an object stored in the top-level `github` array of a Container or Super Container
record:

```
{ schema: "aios.github-pin/1",
  url: "https://github.com/<owner>/<repo>/blob/<40-hex commit>/<path>",
  repo, commit, path, mustExist: true|false, priority: 1-99|null, label: string|null }
```

- **Commit-pinned only.** `parseGithubPinUrl` accepts only `https://github.com/<owner>/<repo>/blob/<40-hex>/<path>`.
  Branch/tag refs, `raw.githubusercontent.com`, `/tree/`, non-40-hex SHAs and `..` path segments are rejected.
- **Normalization.** The URL is canonicalized; the array is deduplicated by URL and capped at 200.
  `priority` must be an integer 1–99; `label` is trimmed to 160 chars; `mustExist` defaults to true.
- **Verification.** `verifyGithubPins` performs read-only `HEAD` requests to
  `https://raw.githubusercontent.com/<repo>/<commit>/<path>` (20 s timeout). `mustExist:true`
  passes on HTTP 200/206; `mustExist:false` passes on 404/410; any other status or a network
  error is recorded as `error` and makes the validation invalid. No credentials are read, no
  repository content is downloaded, and the fetcher is injectable for tests.
- **Digest.** `pinsDigest` is SHA-256 over the canonical `{url, mustExist, priority, label}` list.
  Changing any pin input changes the digest; `githubValidation` becomes `stale` or resets to
  `unverified`, and work is blocked until re-verified.

## 3. Gate (work cannot be done in an unvalidated Container)

`evaluateContainerToolAccess` now runs the pin gate after principal / access / paused / closed
checks and before normal policy:

1. If the Container has a `parentId`, that parent must exist in the store and have
   `kind: "super-container"` — otherwise `CONTAINER-SUPER-CONTAINER-MISSING`.
2. The parent Super Container must be `active` — otherwise
   `CONTAINER-SUPER-CONTAINER-INACTIVE` — and must pass `evaluateGithubPinGate` — otherwise
   `CONTAINER-SUPER-CONTAINER-GITHUB-PINS-INVALID`.
3. The Container itself must have at least one pin — otherwise `CONTAINER-GITHUB-PINS-MISSING`.
4. Its `githubValidation.status` must be `valid` and the digest must match — otherwise
   `CONTAINER-GITHUB-PINS-UNVERIFIED` / `-STALE` / `-INVALID`.

Only `container_status`, `resource_status` and `container_verify_pins` remain allowed by the
guard while work is blocked, so an agent can explain and repair its state. `container_status`
and `resource_status` are read-only; `container_verify_pins` performs real HEAD requests and
records `githubValidation`, and its handler still requires a resolved principal and access to
the target. Two fail-closed cases differ: when the container store is unavailable, diagnostics
pass the guard while non-diagnostic tools get `CONTAINER-STORE-UNAVAILABLE`; when no active
principal resolves for the attached session, `evaluateContainerGuard` denies every tool
including diagnostics (`CONTAINER-PRINCIPAL-UNRESOLVED`). The gate is enforced **only for
sessions attached to a Container**; unattached sessions remain outside container enforcement
(the existing container rule, unchanged).

Related lifecycle guards added with the parent relation: a Super Container that still has child
Containers referencing it as `parentId` cannot be deleted (HTTP 409, so the store cannot be
left with an orphaned parent reference), and pausing/closing a Super Container suspends work in
its child Containers.

The internal `record_github_validation` model action refuses a validation whose `pinsDigest`
does not match the current pin list (model error with status 409). It is **not** exposed as a
public route action: a direct POST with that action returns HTTP 400 `Unknown container
action`. A stored `githubValidation.status: "valid"` that is not backed by per-pin results
matching the current pins normalizes to `invalid`; a digest mismatch normalizes to `stale`.
The host route action `verify_github_pins` and the agent tool `container_verify_pins` run the
real verifier and then record the result. Invalid pin input on create/update/set_github_pins
now maps to HTTP 400 (previously a plain `Error` surfaced as 500); this applies to model
validation errors without a status.

The JSON Schema expresses field shapes and the `kind` enum; the cross-record parent rules
(`parentId` must reference an existing Super Container, a Super Container cannot have a
parent, no self-parent) and the "parent must be active" rule are enforced by
`normalizeContainerRecord` / `validateContainersDocument` / `applyContainerChange` and the
guard, not by JSON Schema `if`/`then`.

## 4. Pin arrays (the first is the DeepSeek Harness)

Source files: `pins/deepseek-harness.json`, `pins/flowgate.json`.

| Container | Kind | Commit | Pins | Verified |
|---|---|---|---|---|
| `cnt_d10984492467` "AI OS Desktop (Super Container)" | `super-container` | `deepseek-ai/deepseek-harness` @ `c66d0951286d8351e85186dc50d660ae2703ba4c` (upstream `master`, 0.4.1-alpha.1) | 13 | 13 exists, 0 missing, 0 error |
| `cnt_ac9da952e2f2` "Containers" | `container`, parent `cnt_d10984492467` | `ChthollyWn/dsh-flowgate` @ `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` | 16 | 16 exists, 0 missing, 0 error |

DeepSeek Harness pins: `README.md`, `LICENSE`, `package.json`, `pnpm-lock.yaml`,
`CONTRIBUTING.md`, `AGENTS.md`, `docs/user/index.md`, `docs/user/guide/index.md`,
`docs/development.md`, `scripts/check-workspace-constraints.ts`,
`scripts/verify-npm-install-layout.ts`, `scripts/verify-package-paths.ts`,
`.github/workflows/ci.yml`.

FlowGate pins: `README.en.md`, `README.md`, `LICENSE`, `package.json`, `pnpm-lock.yaml`,
`cordis.patch.yml`, `CHANGELOG.md`, `docs/impl/dev-loop.md`, `docs/impl/host-recovery.md`,
`docs/compat/0.2.1-rc.5.md`, `docs/release/v0.1.0.md`, `docs/impl/implementation-status.md`,
`docs/impl/repair-lane.md`, `scripts/smoke-host.mjs`, `scripts/host-recover.mjs`,
`.github/workflows/ci.yml`.

The DeepSeek Harness pin commit is the upstream `master` at pin time; the installed runtime is
still DSH 0.4.0-rc.1. Pinning does not install, upgrade or modify DSH. FlowGate pins were added
to the pre-existing repository Container so that container is also validated; its record was
given the new Super Container parent.

## 5. Live store state

Store: `C:\Users\jason\.dsh\storages\aios_containers.json` (DSH envelope `{unit, global, tables}`).
Document revision **7**; file SHA-256 `3f8acd340aa60104c7334f3190a48114c90c0b1c34773dbca0a52c1671a71207`.

| Record | Name | Kind | Parent | Record rev | Pins | Validation |
|---|---|---|---|---|---|---|
| `cnt_d10984492467` | AI OS Desktop (Super Container) | `super-container` | — | 2 | 13 DSH | `valid`, 13/13 exists, checked 2026-12-31T12:01:06.989Z by `container-github-pins-cli` |
| `cnt_ac9da952e2f2` | Containers | `container` | `cnt_d10984492467` | 5 | 16 FlowGate | `valid`, 16/16 exists, checked 2026-12-31T12:01:06.699Z by `container-github-pins-cli` |

Backup before the change: `backups/aios_containers.json.before-github-pins`, SHA-256
`8ec1a018d10fe9dfc0505756f36f7f0a1dfee83983344351f8273a94d82a03ca` (one pre-existing record,
`cnt_ac9da952e2f2`, no `kind`/`parentId`/`github`; legacy records normalize to
`kind: "container"`, `parentId: null`, `github: []`, `githubValidation: unverified`).

## 6. Checks actually run

All commands from `C:\Apps\ai-os-desktop-2027`. Tests were run with full host access because the
Node test runner spawns worker processes that the confined sandbox denies (`spawn EPERM`).

| Check | Command | Result | Evidence |
|---|---|---|---|
| Container + pin + guard + acceptance tests | `node --test test/containers.test.mjs test/connections.test.mjs test/container-guard.test.mjs test/container-acceptance.test.mjs test/container-github-pins.test.mjs` | **43 pass, 0 fail** | `evidence/container-tests.txt` |
| Grounding gate | `node scripts/harness-grounding-gate.mjs` | **PASS**, 119 paths, 18 dsh-contract, 101 aios-extension | `evidence/grounding-gate.txt` |
| Grounding tests | `node --test test/harness-grounding-gate.test.mjs` | **22 pass, 0 fail, 1 env-skip** (`DSH_PINNED_SOURCE` unset) | `evidence/grounding-tests.txt` |
| Repo verify | `node scripts/verify.mjs` | **PASS** | `evidence/verify-script.txt` |
| Structure/security gate | `node scripts/security-structure-check.mjs --gate` | **PASS**, 0 workspace-blocking findings | `evidence/structure-gate.txt` |
| Real GitHub pin verification | `node scripts/container-github-pins.mjs verify --storages C:\Users\jason\.dsh\storages --container all --json` | **exit 0, PASS**, 29 exists / 0 missing / 0 error | `evidence/github-pin-verification.json` |
| Container SQLite engine proof | `node research/aios-plugin-distribution/engine-proof-containers.mjs` | **exit 0**, `forward:true`, 32 schema cases (7 positive / 25 negative), 13/13 runtime alignment, round-trip record+document true, 9/9 SQL guards, 0 FK violations, 2→0 tables after rollback | `evidence/engine-proof-containers.json` |

`test/container-github-pins.test.mjs` covers: commit-pinned URL requirement (branch/tag/raw
rejected); normalization + legacy defaults; pin changes reset to unverified and digest mismatch
is refused; gate blocks unverified / invalid / missing / stale / unparented containers while
diagnostics and the verify tool stay open; Super Container + child Container both must exist,
be active and be validated; deleting a Super Container with children is refused and a
paused/closed parent suspends work (`CONTAINER-SUPER-CONTAINER-INACTIVE`); per-pin HEAD
verification (exists, missing, expected-absent, HTTP error); validation recording/replay and
rejection of hand-written `valid` without results.

Not run / not claimed: a full `npm run check` (pre-existing review-ledger/reference-cache debt
in this repo is outside this change); a live Host call to `container_verify_pins`; UI/browser
exercise of the Containers app (unchanged).

## 7. Tests and evidence integrity

| Artifact | SHA-256 |
|---|---|
| `lib/github-pins.js` | `8975d823c9d40330705658528484fdbdf31e3790dd22aa48c49832e1ed85333d` |
| `lib/containers.js` | `fe1f77160292ac6d622b48d96bf2ae07d741f486ca8c503dde405fe1907f6e40` |
| `scripts/container-github-pins.mjs` | `63c47c35d96800ccf3d4eb62729cbc0229d6d271df4aeb4ee3d2187cc385955b` |
| `test/container-github-pins.test.mjs` | `984f6e6b6ab980495c9cc673a31f7507828e816d6edac0bdfc3cc97591f27ccd` |
| `test/helpers/container-pins.mjs` | `35c278bfa39e668d806afd8239dd3f29f73a6e5679b35656ffa9245ecbb5a3f7` |
| `spec/schemas/aios-plugin-distribution/container-record.schema.json` | `f11b76da406d5e36e917b28ea9e424377275e8f5c45cbe6f77f64c0cd31c1e89` |
| `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` | `439485b5df04cb99f052fa65aa1aacb05e3c5a0f6eae33f326c97dbda9ec3fbe` |
| `research/aios-plugin-distribution/engine-proof-containers.mjs` | `01d9199843b380fc8ab0b104cd8c91704324501bebfd6019c29841d0a3696286` |
| `research/aios-plugin-distribution/container-dsh-grounding.json` | `fff46a4d232e96c95269833d00552154b854cf0eb955a9c1667a614e834d12b0` |
| `research/aios-plugin-distribution/provenance.json` | `8d95d14d4111ada92959b6ec1f85d0dabd0794591c5fa2c5a50ec7cb954877e5` |
| `spec/desktop-shell-api.json` | `40c35f64bf258f671cff10f99ffd2aa076dd32570981e775a2ef72ccb1e959e0` |
| `plans/aios-plugin-distribution.plan.md` | `4c1d35de9d98acd769efcda3e55286212f5e2645460fd9b69fab7c1eda43f939` |
| `plans/aios-plugin-distribution.manifest.json` | `e1d87f421bcf810a46c01c9c2a3ce959c355aedff834f4526934ac5b0df792dc` |
| `tools/update-grounding.mjs` | `7af108eb3176e0580ca6febaf9f0caf1ace6a10bf93911d066546b61cfe11de6` |
| `pins/deepseek-harness.json` | `5c095c1e208a712025e7456db74efd62a3fb2f14d848637e55f43d935099b2cc` |
| `pins/flowgate.json` | `cf361ebba2645f2c8fe92633be40793c43d4e21564f4874635723497fe657d7d` |
| `evidence/github-pin-verification.json` | `efd6bab9926de7763e7d9fd42a0f25c248ab420d1573eeb41471ad72fec08bcc` |
| `evidence/container-tests.txt` | `a5a42446a3625b5cc28423949e8a0346e483c730840b386f191000a7867b2757` |
| `evidence/grounding-gate.txt` | `09edbfac53bfaa546671b076706292ddd26854857bb98b64b88803392f4b4bcc` |
| `evidence/grounding-tests.txt` | `c93d83c825fa1625f3ba170042f467bce006acbcbff51318a741d1ae441411c4` |
| `evidence/verify-script.txt` | `ef71f4dfe911c0c27a242dc43c4128d87a4d40e9352a8cd189d3b30561e2c30d` |
| `evidence/structure-gate.txt` | `d3c5af984bed7988ea76be393caa25e21f1398d4979a81cc196406e4ac761980` |
| `evidence/engine-proof-containers.json` | `8502f94238b52f31edadbff5b95b28b96ca8c698cf12d631e64420d8a32f3af7` |
| `evidence/engine-proof-containers.stderr.txt` | `3ca2890715692dfdf8b8d150f729abc1c788960b1c913a0f7b2a7a27f09cea4d` |

All `evidence/*` files are now UTF-8 without BOM (round 1 reviewer F-12; previously PowerShell
`>` produced UTF-16LE). Content is unchanged apart from the UTF-8 normalization; the pin
verification JSON parses directly and still reports document revision 7, 13+16 pins, 29 exists
at HTTP 200. The engine-proof JSON is the real stdout of the proof (LF, 592 bytes; the
committed file has CRLF from Windows check-out and is 593 bytes on disk, same JSON);
`engine-proof-containers.stderr.txt` is a clean `cmd /c` capture containing only Node's
`ExperimentalWarning: SQLite`.

## 8. Review chain

1. **Round 1 independent review** (not the author): `review/independent-review.md` — verdict
   **`changes`**, one blocking (F-01 engine-proof regression), major (F-02 stale plan/provenance
   counts, F-03 stale root README/DEVELOPER_API, F-09 optional/revocable parent owner decision,
   F-11 live Host not reloaded) and minor/nit findings F-04..F-08, F-10, F-12..F-14. Recorded
   as Watchdog review artifact **`ra-mybjp4rv-57732d40`**.
2. **Round 2 targeted confirmation** (same independent reviewer): `review/independent-review-r2.md`
   — verdict **`pass`**; F-01..F-14 all fixed or accepted limits; four non-blocking nits
   (N-01..N-04) recorded and addressed below. Recorded as Watchdog review artifact
   **`ra-mybjp4sa-0e4deaf9`**.
3. **Review checker** (separate agent, not the reviewer): `review/review-check.md` — independently
   re-runs the checks and audits whether the reviewer's findings and verdict are supported.
   Verdict **`pass`**: the round-2 reviewer's pass is supported, the final tree is acceptable,
   and no blocking/major defect was missed; five non-blocking findings R-01..R-05 were recorded.
   Recorded as Watchdog review artifact **`ra-mybjp4sp-d882c50e`**.

This README does not assert a final pass beyond the recorded files. §11 is the finding-by-finding
ledger.

## 9. Limits and not-done (honest)

- **Attached-session enforcement only.** The Container guard applies to sessions attached to a
  Container; a session not attached to any Container is outside container enforcement. This was
  pre-existing behavior and is not changed here.
- **Live Host not reloaded.** The Host process serving the GUI still runs the code loaded before
  this change. The new tool `container_verify_pins`, route action `verify_github_pins` and guard
  rules are verified by direct module tests, not by a live Host tool call. A Host restart/reload
  is required for the running GUI to enforce the gate and expose the tool. **Operational risk
  (review F-11):** the live store was rewritten by the CLI at 12:01 while the old Host still
  holds the pre-change document in memory; if that old Host performs a container mutation
  before reload, its write could overwrite the file and drop the new fields. A backup exists at
  `backups/aios_containers.json.before-github-pins`; reload the Host before mutating containers
  through the UI, or stop and re-run the pin verification if that happens.
- **UI not changed.** The Containers app / Open Chat Container view do not yet show or edit
  `kind`, `parentId`, `github`, `githubValidation` or call the verify action. The CLI and route
  are the current operator surfaces.
- **Pin commit vs installed runtime.** Pins reference DeepSeek Harness `master` at
  `c66d0951286d8351e85186dc50d660ae2703ba4c`; the installed runtime remains 0.4.0-rc.1 and was not
  upgraded or modified.
- **Verification is existence, not content.** `verifyGithubPins` checks HTTP status only; it does
  not hash file content. The digest binds the pin list, not the remote file bytes at the commit
  (a commit-pinned URL is immutable by construction).
- **Where the "must verify" guarantee lives.** The agent-facing tool `container_verify_pins` and
  the route action `verify_github_pins` always perform the real HEAD check before recording; the
  public container route does not accept `record_github_validation` directly (it is an internal
  Host action used by those two paths, the trusted CLI and tests). A stored validation that
  claims `valid` without matching per-pin results is normalized to `invalid`. A trusted operator
  with write access to the store/CLI could still record fabricated results; the gate protects
  against an agent skipping the check, not against a malicious owner with store access.
- **Parent is optional and manager-revocable; pins are self-service for a manager (F-09, owner
  decision).** An unparented Container passes the gate on its own pins; a non-admin Container
  manager can `update {parentId: null}`, replace `github` via `set_github_pins`, or re-run
  verification on their own container. The gate therefore proves "non-empty pin list,
  verified at this commit" — not "the owner's mandated file list" and not "must have a Super
  Container parent." Whether parent linkage should be mandatory for work, and whether pin lists
  should be owner/admin-only, is an owner policy decision; not changed here.
- **`mustExist:false` cannot prove the repo/commit exists (F-08).** Verification passes 404/410
  for expected-absent pins; a nonexistent repo or bogus all-zero commit also yields 404 and
  would count as a pass for such a pin. Every live pin uses `mustExist:true`; no live pin relies
  on absence.
- **Schema does not encode parent/kind cross-record rules (F-07).** Those are enforced by the
  runtime (`validateContainersDocument`, `applyContainerChange`) with tests; the live records
  validate against the schema. Only `kind` is constrained in SQL/JSON Schema.
- **Session escape via admin detach or container deletion (F-10, pre-existing).** A session
  leaves the Container guard when detached, or when a container with an attached session is
  closed and deleted. Attached-only enforcement is the existing model; detach is admin-only.
- **`normalizeGithubValidation` tolerance (F-06).** It tolerates extra result rows and a
  `status:"missing"` row whose `exists` is true as long as every pin matches its expected
  outcome; the digest binds the pin list, not the result rows. Not a route/tool bypass; noted.
- **FlowGate pins added to the existing repository Container.** The existing `cnt_ac9da952e2f2`
  record was reparented and given 16 FlowGate pins; this is a live store change backed up in
  `backups/`. No other container record existed in the store.
- **No commit/push.** Changes are in the working tree; no git commit or push was made.

## 10. Reproduce

```powershell
# tests (full access needed for test worker spawn)
node --test test/containers.test.mjs test/connections.test.mjs test/container-guard.test.mjs test/container-acceptance.test.mjs test/container-github-pins.test.mjs

# schema grounding
node docs/audits/aios-container-github-pins-2026-12-31/tools/update-grounding.mjs
node scripts/harness-grounding-gate.mjs
node --test test/harness-grounding-gate.test.mjs

# repo checks
node scripts/verify.mjs
node scripts/security-structure-check.mjs --gate

# real GitHub verification against the live store (read-only HEAD requests; writes validation)
node scripts/container-github-pins.mjs verify --storages C:\Users\jason\.dsh\storages --container all --json
```

## 11. Independent review findings and resolution

Round 1 (`review/independent-review.md`) verdict: **changes** (F-01 blocking; F-02, F-03, F-09,
F-11 major; F-04..F-08, F-10, F-12..F-14 minor/nit). Resolution in the working tree:

| ID | Severity | Finding (round 1) | Resolution + evidence |
|---|---|---|---|
| F-01 | **blocking** | `engine-proof-containers.mjs` failed (exit 1) because the record schema now requires `kind`/`parentId`/`github`/`githubValidation` but migration 0002 and the SQL round-trip dropped them; plan C-14 still claimed exit 0 | Migration `0002_container_store.sql` adds `kind` (CHECK), `parent_id`, `github_json`, `github_validation_json`; `engine-proof-containers.mjs` inserts/rebuilds/guards them and round-trips one commit-pinned pin. **Re-run: exit 0, `forward:true`, round-trip true, 32 schema cases, 13/13 alignment, 9/9 SQL guards, 2→0 tables** (`evidence/engine-proof-containers.json`). |
| F-02 | major | Plan/provenance/manifest still said 93 paths / 56 container-record / 75 aios-extension; plan `container_records` mapping omitted new fields | Updated plan (`:180`, `:146`, `:233`, `:289`, `:699`, `:1222`, `:1450`, `:1464`, `:1496`, `:1573`, `:1582`, `:1609`, `:1729`, `:1863`, `:1868`, `:1887`), manifest (`:339`, `:433`, `:2413`, `:2433`, `:3008`, `:3926`, `:3928`) and provenance (`:632`, `:635`) to **119/119, container-record 82, aios-extension 101**, `lib/github-pins.js` cited. Re-scan shows no stale grounding counts; grounding gate still exit 0 (51 checks). |
| F-03 | major | Root `README.md` said one live flat Container rev 3 and "no kind/parent"; `docs/DEVELOPER_API.md` omitted `container_verify_pins`, `set_github_pins`, `verify_github_pins`, `githubValidation` | Root README now describes the two live records (Super Container `cnt_d10984492467` rev 2 + child `cnt_ac9da952e2f2` rev 5, 13+16 pins, both valid), implemented `kind`/`parentId`/pin gate, and separately lists what is still open (membership, release/export, roles, view). DEVELOPER_API adds the tool/actions/fields, `lib/github-pins.js`, the CLI, schema/migration/engine-proof updates, 119/101 counts and the 43-test suite. |
| F-04 | minor | `workAllowedAfterValidation` ignored parent status/kind | Now `updated.status === 'active' && pinGate(updated)` and parent must be `kind: 'super-container'`, `status: 'active'` and pin-valid. |
| F-05 | minor | Spec/README wording: kind/parentId "immutable"; `container_verify_pins` called read-only/always allowed; "verification only way"; HTTP 409 wording | Spec: kind immutable, parentId changeable; diagnostics vs verify tool distinguished; trusted-operator boundary; README describes internal 409 and public route 400; handler principal/access caveat. R-02 wording completed after round 2 (store-unavailable allows diagnostics, unresolved principal denies all). |
| F-06 | minor | `record_github_validation` trusts caller results; not on public route; README discloses operator boundary | Kept as disclosed trusted-operator boundary; public route still rejects direct `record_github_validation` with 400 (verified by reviewer); §9 states what the gate does and does not protect. Validation normalization tolerance noted in §9. |
| F-07 | minor | JSON Schema does not express kind/parentId invariants | Cross-record/active rules enforced by runtime with tests; spec record text and this README state so (the schema file itself is unchanged from round 1, `f11b76da…`); `kind` also has SQL CHECK. Live records schema-validate. |
| F-08 | minor | `mustExist:false` passes 404/410 even for a bogus repo/commit | Documented limit in §9; all 29 live pins are `mustExist:true`. |
| F-09 | major (owner decision still open) | Parent optional and child manager can unparent/re-pin; gate proves non-empty valid pins, not owner-mandated list/hierarchy | Disclosed as an open owner policy decision in §9; behavior intentionally not changed (existing standalone Containers must keep working; owner direction D-SUPERCONTAINER-01..07 keeps standalone containers on migration). |
| F-10 | minor (known limit) | Admin detach or closing+deleting a container releases the attached session from the guard | Pre-existing attached-only model, disclosed in §9; no change. |
| F-11 | major (operational) | Live Host not reloaded; old Host could overwrite the store with its pre-change in-memory doc | Cannot reload from this task without host action; disclosed in §9 with the clobber risk and backup/recovery note. No live enforcement claimed. |
| F-12 | minor | Evidence files were UTF-16LE; JSON failed direct UTF-8 parse | All `evidence/*` converted to UTF-8 without BOM and re-run outputs captured; `github-pin-verification.json` parses directly (rev 7, 29 exists); hashes in §7 updated. |
| F-13 | nit | `tools/update-grounding.mjs` duplicated the coverage note on each run | Script dedupes the pin note; grounding map notes count reduced from duplicated to 4 distinct notes (3 original + 1 pin note); second run adds nothing and changes no locator. |
| F-14 | nit | Invalid pin URL thrown as plain `Error` returned HTTP 500; parser rejects `owner/.github` repos | Model validation errors are mapped to HTTP 400 in `runtime.mutate` (only around `applyContainerChange`; storage-write failures remain 500); statused errors preserved. Parser's dot-leading-repo rejection left as-is, so a repo named `.github` (e.g. `owner/.github`) is rejected; not required by this task, recorded as a known parser limitation. |

Round 2 confirmation is written to `review/independent-review-r2.md`; the separate review-check is
`review/review-check.md`. Anything the round-2 reviewer or checker still marks open is listed in
those files and must be read with this README.

**Round-2 non-blocking nits addressed after the pass:**

- **N-01** (error mapping too broad): the model-error→400 mapping moved into `runtime.mutate`,
  wrapping only `applyContainerChange`; failures from the storage write (`domain.global.set`)
  remain 500. The route handler calls `serviceRuntime.mutate` directly again.
- **N-02** (`03-specs/schemas/README.md` stale): the container-record row and the migration
  note now list `kind`/`parentId`/`github[]`/`githubValidation` and the new SQL columns.
- **N-03** (artifact ledger/graph pre-pin state): root README now states build
  `b_8c3527770166b3de` / ledger r1–r4 are the pre-pin-update snapshot; rebuild/record is the
  next artifact step after Host reload.
- **N-04** (parent optional / diagnostics with unresolved principal): root README and
  DEVELOPER_API now say "when the Container has a `parentId`"; spec lifecycle/guard wording
  corrected (`kind` immutable; `parentId` changeable; guard denies even diagnostics when no
  principal resolves or the store is unavailable).

After these nits: container tests 43/43, grounding gate PASS, grounding tests 22 pass/1 skip,
verify PASS, structure gate PASS, engine proof exit 0; README §7 hashes refreshed.

**Review-check findings R-01..R-05 addressed after the check:**

- **R-01** (record the review artifacts): recorded `ra-mybjp4rv-57732d40` (round 1),
  `ra-mybjp4sa-0e4deaf9` (round 2) and `ra-mybjp4sp-d882c50e` (review-check) in the Watchdog
  review-artifact store; §8 now lists the IDs.
- **R-02** (spec/README fail-closed wording): spec `guard` and audit README §3 now state that an
  unavailable container store lets diagnostics pass while non-diagnostics get
  `CONTAINER-STORE-UNAVAILABLE`, and an unresolved principal denies every tool including
  diagnostics; root README and DEVELOPER_API say "when the Container has a `parentId`".
- **R-03** (`container_verify_pins` scope): root README now says it verifies one target per call
  (attached Container, or a specified `containerId` including a Super Container); validating a
  child does not validate its parent in the same call.
- **R-04** (status/limitations wording): status line no longer says "all findings fixed";
  F-06..F-11 are recorded as accepted limits/open owner decisions; F-07 no longer claims the
  schema file changed; F-09 is labelled "owner decision still open".
- **R-05** (stderr/parser note): `engine-proof-containers.stderr.txt` recaptured cleanly (hash in
  §7; only Node's ExperimentalWarning); the `.github` parser limitation is stated plainly.

After R-01..R-05: spec JSON parses; README §7 hashes refreshed; no code changed after the
review-check, so the 43/43 tests, gates and engine-proof results remain valid. The only later
changes to code after the review-check are none; the remaining edits are documentation/spec
wording and the recorded review artifacts.
