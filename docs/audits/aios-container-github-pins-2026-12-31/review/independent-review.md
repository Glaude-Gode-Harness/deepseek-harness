# Independent review — T-918 / P-22 / G-201: Container & Super Container commit-pinned GitHub arrays + validation gate

**Reviewer:** `container-pins-reviewer` — independent reviewer subagent (not the author or implementer; no product/test/schema/store/README/board files were edited by this review).
**Task:** T-918 (P-22 / G-201), workspace `C:\Apps\ai-os-desktop-2027`.
**Date (UTC):** 2026-12-31. **Reviewed tree snapshot:** 2026-12-31T12:06:00Z – 12:12:10Z UTC (tree stable during checks; key hashes in §2).
**Mode:** read-only adversarial review. Scratch files were written only under the OS temp directory (`%TEMP%\container-pins-review\`). The only repo file written is this file. The live store `C:\Users\jason\.dsh\storages\aios_containers.json` was read only (hash before = after = `3f8acd34…`); the CLI was exercised against a temp copy.

**FLOWGATE ACK v1 — read and accepted.** I read `docs/FLOWGATE_AGENT_ACK.md` and `.dsh/skills/flowgate-session/SKILL.md` and loaded the `flowgate-session` skill before doing anything else. I will use `.flowgate/` and FlowGate's `flow_*` tools as the process source of truth, will not hand-edit plugin-owned/derived files, will not bypass gates or owner approvals, and will not change budgets or other budget surfaces without an owner-approved proof-backed record. **Honest limitation:** this daily desktop session exposes **no `flow_*` tools** in its tool list (it does expose board/watchdog/cloudflare/etc. tools and `resource_status`). I therefore could not call FlowGate tools and did not fake them; I treated `.flowgate/` as read-only source of truth and did not touch `.flowgate/**`. This review is a repository review artifact, not a FlowGate transition or gate approval.

---

## 1. Verdict

**Verdict: `changes`** — the pin contract, guard, live data and the two mid-review lifecycle fixes are substantively sound, but the change is **not ready for owner acceptance as-is**:

1. **Blocking (F-01):** the change breaks a previously passing verification. `node research/aios-plugin-distribution/engine-proof-containers.mjs` exits **0 at git HEAD** (`forward:true`, round-trip `containerRecord:true`, `containersDocument:true`) and exits **1 on the current working tree** (`forward:false`, round-trip `containerRecord:false`, `containersDocument:false`). The new required `kind`/`parentId`/`github`/`githubValidation` fields are absent from the SQL projection `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` and from the proof's rebuild, while `plans/aios-plugin-distribution.plan.md:1601` still records C-14 as **VERIFIED** and `plans/aios-plugin-distribution.manifest.json:644` still quotes the old exit-0 output. This is a regression caused by this change, not pre-existing debt.
2. **Major:** plan/provenance/manifest grounding counts are stale (93/56/75 vs actual 119/82/101), the root `README.md` and `docs/DEVELOPER_API.md` now contradict the schema and live store, and the "Super Container" containment is optional and revocable by a child Container's manager.
3. **Operational:** the running Host was not reloaded, so the gate is not enforced live, and the live store was rewritten out-of-band while the running Host still holds the pre-change in-memory document (overwrite risk if any container mutation happens before reload).

The pin URLs, remote existence, live-store content, backup shape, README hash table, core gate rules, anti-forgery through the public route, and the two lead fixes (parent delete refusal, inactive-parent block) were independently verified and hold.

**Required before acceptance:** fix F-01 and F-02 (update the SQL projection/migration + engine proof + plan/manifest/provenance evidence, or explicitly re-baseline the T-866 package with owner approval), update F-03 (root README + DEVELOPER_API parity), decide F-09/F-10, and reload/verify the Host before claiming live enforcement (F-11). F-04–F-08 and F-12–F-14 are non-blocking accuracy/hardening items.

---

## 2. Scope, files inspected, reviewed snapshot

Deliverables and directly relevant files read in full or in the cited regions (current working tree):

- `lib/github-pins.js` (new, 214 lines; inspected in full)
- `lib/containers.js` (current 944 lines; inspected in full — includes the two mid-review fixes)
- `index.js` (container service runtime 1160–1243, snapshot/action handlers 1299–1515, guard 1516–1585, route registration 3290–3380, `container_status` tool 3585–3603, `container_verify_pins` tool 3605–3657)
- `scripts/container-github-pins.mjs`; `package.json`; `scripts/harness-grounding-gate.mjs` (runGate/returns); `research/aios-plugin-distribution/engine-proof-containers.mjs` (fixture/round-trip); `research/aios-plugin-distribution/provenance.json`; `plans/aios-plugin-distribution.plan.md`; `plans/aios-plugin-distribution.manifest.json`; `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql`; `spec/schemas/aios-plugin-distribution/containers-document.schema.json`
- `spec/schemas/aios-plugin-distribution/container-record.schema.json`; `research/aios-plugin-distribution/container-dsh-grounding.json`; `spec/desktop-shell-api.json` §`shellExperience.containers` (lines 416–431)
- Tests: `test/container-github-pins.test.mjs`, `test/helpers/container-pins.mjs`, `test/containers.test.mjs`, `test/container-guard.test.mjs`, `test/container-acceptance.test.mjs` (relevant regions), `test/connections.test.mjs` (executed), `test/harness-grounding-gate.test.mjs` (relevant regions)
- Audit folder: `docs/audits/aios-container-github-pins-2026-12-31/README.md`, `pins/deepseek-harness.json`, `pins/flowgate.json`, `evidence/*.txt`, `evidence/github-pin-verification.json`, `backups/aios_containers.json.before-github-pins`, `tools/update-grounding.mjs` (header/writes/idempotency inspected; not executed)
- Live store `C:\Users\jason\.dsh\storages\aios_containers.json` (read-only, decoded and re-validated in memory)
- Root `README.md` (lines 42–70), `docs/DEVELOPER_API.md` (lines 207–214, 264), `docs/audits/aios-container-schema-engine-proof-2026-12-30.md` (context)
- `.flowgate/**`: not touched; no `flow_*` tools available (see acknowledgment).

Reviewed snapshot hashes (SHA-256 prefix; full hashes of all README-table artifacts match the audit README table — see §6):

| File | SHA-256 (prefix) |
|---|---|
| `lib/github-pins.js` | `8975d823c9d40330…` |
| `lib/containers.js` (post-fix) | `fe1f77160292ac6d…` |
| `index.js` | `99a70565b72d6439…` |
| `scripts/container-github-pins.mjs` | `63c47c35d96800cc…` |
| `spec/schemas/aios-plugin-distribution/container-record.schema.json` | `f11b76da406d5e36…` |
| `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql` | `b26cc6b56afb66c4…` |
| `research/aios-plugin-distribution/container-dsh-grounding.json` | `1a228eca6ba01fbb…` |
| `research/aios-plugin-distribution/engine-proof-containers.mjs` | `520fb1cec98ac1e4…` |
| `research/aios-plugin-distribution/provenance.json` | `2cc523eb821c50fc…` |
| `spec/desktop-shell-api.json` | `21b75e638cdc74ee…` |
| `test/container-github-pins.test.mjs` | `984f6e6b6ab98049…` |
| `test/helpers/container-pins.mjs` | `35c278bfa39e668d…` |
| `test/containers.test.mjs` / `container-guard` / `container-acceptance` / `harness-grounding-gate` | `9eac00b86a807dfe…` / `f5a117e4ec065000…` / `2e8b4a55796c2d20…` / `56a4cddee6ded759…` |
| `package.json` | `4daa7c9506cd1ffc…` |
| Audit `README.md` | `20d57dfb4f49e910…` |
| `README.md` (root) | `acb7f739e330150e…` |
| `docs/DEVELOPER_API.md` | `40f4d7d2d8ab85c4…` |
| Live store | `3f8acd340aa60104…` (28,614 B, doc revision 7) |
| Backup | `8ec1a018d10fe9df…` (1,769 B) |

---

## 3. Commands re-run — real results and capture

Outputs were captured under `%TEMP%\container-pins-review\` (not committed). "In-process" means `node --test --test-isolation=none` because the confined sandbox denies worker `spawn` (`EPERM`); this is stated explicitly wherever it applies.

| # | Command | Real result | Exit | Captured |
|---|---|---|---|---|
| 1 | `node --test test/containers.test.mjs test/connections.test.mjs test/container-guard.test.mjs test/container-acceptance.test.mjs test/container-github-pins.test.mjs` | **Failed to run**: all **5/5 test files** aborted with `Error: spawn EPERM` (Node v24.6.0 test runner spawns workers; sandbox is workspace-write, approvals disabled). 0 tests executed. | **1** | yes |
| 2 | `node --test --test-isolation=none test/containers.test.mjs test/connections.test.mjs test/container-guard.test.mjs test/container-acceptance.test.mjs test/container-github-pins.test.mjs` | **43 tests, 43 pass, 0 fail, 0 skipped**, 0 cancelled. All assertions in the five files executed in one process. | **0** | yes |
| 3 | `node scripts/harness-grounding-gate.mjs` | **PASS**: 119 schema paths, 18 dsh-contract, 101 aios-extension, 31 snapshot excerpts, 8 components, 6 runtime bindings; declared counts 119/18/101 match; note: manifest has no pinnedDsh/dshPin declaration, cross-check skipped. | **0** | yes |
| 4 | `node --test --test-isolation=none test/harness-grounding-gate.test.mjs` | **Could not be reproduced in this sandbox**: 23 tests, 1 pass, **16 fail**, 6 skipped. Every failure is `ok.status === null` because `runCli()` (`spawnSync(process.execPath, …)`) is denied (`spawn EPERM`); the 6 skips are `git executable is not available` / `DSH_PINNED_SOURCE` unset. The author's captured full-access run shows **22 pass, 0 fail, 1 skipped** (`evidence/grounding-tests.txt`). I independently re-ran the gate logic in-process (see §5.D): real repo passes and 5 deliberate mutations fail closed. | 1 (sandbox artifact) | yes |
| 5 | `node scripts/verify.mjs` | **PASS**: manifest, runtime factory, slots, registry lifecycle, in-desktop apps, home shell, data windows, design contract, deliverables contract, watchdog security assessment, browser capture contract, preserved developer spec, watchdog MCP server, watchdog agent permissions. | **0** | yes |
| 6 | `node scripts/security-structure-check.mjs --gate` | **PASS**: `15 findings - critical 0, high 15, medium 0`; `workspace-blocking: 0`; `owner/host-blocked: 15` (all `OUT-OF-TREE-LINK` in `~/.dsh/profiles/desktop/package.json`, pre-existing host profile). `RESULT: PASS - no workspace-blocking critical/high findings.` | **0** | yes |
| 7 | **Extra:** `node research/aios-plugin-distribution/engine-proof-containers.mjs` on current tree | **FAIL**: `forward:false`, `roundTrip:{containerRecord:false, containersDocument:false, connectionRecords:3}`, failure `container record and document round-trip through SQLite unchanged and schema-valid`; 32/32 schema cases and 13/13 runtime alignment still pass, SQL guards 9/9, rollback 0 tables. | **1** | yes |
| 8 | **Extra:** same engine proof from a `git archive HEAD` temp extraction (`lib`, `index.js`, `scripts`, `spec`, `research/aios-plugin-distribution`, `package.json`) | **PASS**: `forward:true`, `roundTrip:{containerRecord:true, containersDocument:true, connectionRecords:3}`, `exitCode:0`. Confirms the regression is introduced by the uncommitted T-918 change. | **0** | yes |
| 9 | **Extra:** `node --check` on the 11 changed/new JS/MJS files (`lib/github-pins.js`, `lib/containers.js`, `index.js`, `scripts/container-github-pins.mjs`, 5 container/grounding test files, `test/helpers/container-pins.mjs`, audit `tools/update-grounding.mjs`) | All **exit 0** (syntax OK). JSON parses OK for `spec/desktop-shell-api.json`, `container-dsh-grounding.json`, both schemas, `package.json`. | 0 | yes |
| 10 | **Extra:** `node scripts/plan-gate.mjs` | **FAIL (104 problems)** — all inspected examples are pre-existing T-866/earlier-plan drift: files declared `create` but already on disk, `design.baseCommit 4944dbf8…` not resolving; no T-918-specific failure identified. Not attributed to this change. | 1 | yes |
| 11 | **Extra:** `node scripts/review-ledger.mjs check` | **Could not run**: `git status --porcelain=v1 -z -uall could not run: spawnSync git EPERM` (sandbox artifact). | 1 | yes |
| 12 | **Extra:** `node scripts/reference-cache.mjs --check` | **Could not run**: `REFERENCE-CACHE-ROOT-REQUIRED` (environment/config: `--cache-root` / `AIOS_REFERENCE_CACHE` not set). | 1 | yes |
| 13 | **Extra:** `node scripts/update-artifact.mjs check` | **PASS** (6 update artifacts including `docs/updates/2026-12-31-P-22-04.json`). | 0 | yes |
| 14 | **Extra:** `node scripts/container-github-pins.mjs list` and `verify --container all --json` against a **temp copy** of the live store | `list` exit 0, revision 7, 2 records; `verify` exit 0, `valid:true`, both containers `valid`, 16/16 and 13/13 `exists`; temp copy revision 7→9. **Live store hash unchanged** (`3f8acd34…` before and after). | 0 | yes |
| 15 | **Extra:** remote HEAD check of all 29 pins against `raw.githubusercontent.com/<repo>/<commit>/<path>` (independent script, no auth) | **29/29 HTTP 200**, 0 missing, 0 error, 0 redirects (13 DSH + 16 FlowGate). Sanity probes: fabricated filename at each pinned commit → **404**; all-zero commit → **404**; DSH commit on FlowGate repo → **404**; branch-ref raw `master` → 200 (shows why branch refs must be rejected — parser does reject them). | 0 | yes |
| 16 | **Extra:** GitHub API commit lookups (unauthenticated) | DSH `c66d0951…` exists, message `Merge pull request #11485 …`, committed 2026-12-29; **`master` branch head at check = `c66d0951…`** (matches "upstream master at pin time"); raw `package.json` at commit: `@deepseek-ai/dsh-root` version **`0.4.1-alpha.1`**. FlowGate `0ac2d48f…` exists, committed 2026-11-01; default branch head = `0ac2d48f…`; raw `package.json`: `dsh-flowgate` **0.1.0**, `engines.dsh: ">=0.2.1-rc.5 <0.3.0"`. | — | yes |
| 17 | **Extra:** read-only live-store / pin-file / schema / backup probe (`verify-store.mjs`, 34 checks) | **34/34 PASS** — see §5.A/§6. | 0 | yes |
| 18 | **Extra:** 74 adversarial probes (`adversarial-probe.mjs`) | **74 outcomes captured** — see §5.B–F. | 0 | yes |

No command in this review wrote to the live store or to any repo file other than this review.

---

## 4. Findings

| ID | Severity | Claim / location | Evidence | Blocks owner acceptance? |
|---|---|---|---|---|
| **F-01** | **blocking** | The T-866/REP-020 container schema package still passes: `plans/aios-plugin-distribution.plan.md:1601` marks C-14 **VERIFIED** and `plans/aios-plugin-distribution.manifest.json:644` quotes `engine-proof-containers.mjs … forward:true … roundTrip:{containerRecord:true, containersDocument:true} … exitCode:0`. | **Actual on current tree: exit 1**, `forward:false`, `roundTrip.containerRecord:false`, `containersDocument:false`, failure `container record and document round-trip through SQLite unchanged and schema-valid`. **At HEAD: exit 0**, round-trip true. Root cause: `container-record.schema.json:8` now requires `kind`, `parentId`, `github`, `githubValidation`; `research/aios-plugin-distribution/engine-proof-containers.mjs:364-368` inserts only the 14 old columns into `container_records` and `:399-426` rebuilds records without the new fields; `spec/schemas/aios-plugin-distribution/migrations/0002_container_store.sql:12-27` has no columns for them. Schema changed, owning SQL projection/engine proof/evidence did not. | **YES** |
| **F-02** | major | Plan/provenance/manifest grounding evidence reflects the new map: `research/aios-plugin-distribution/provenance.json:632` "All 93 enumerated logical schema paths … container-record (56) … 75 aios-extension"; `plans/aios-plugin-distribution.manifest.json:339,433,2413` "93/93 schema paths … 75"; `plan.md:180` `container_records` column mapping lists only old fields. | Actual: **119 paths, container-record 82, aios-extension 101** (grounding gate + in-process probe). The gate passes because it does not validate these narrative counts; the stale claims live in the plan package's own provenance/manifest. | No (fix with F-01) |
| **F-03** | major | Root docs match the schema/live store: `README.md:55` "One live Container: … flat `aios.container/1` record revision 3"; `README.md:60` "The current `aios.container/1` schema has **no `kind`, parent, members or release fields**; the live container is flat and records none of them." `docs/DEVELOPER_API.md:211` lists only `container_status` and the old test command; `:264` says verify asserts `container_status` only. | Live store now has **2 records**: `cnt_d10984492467` kind `super-container`, rev 2, and `cnt_ac9da952e2f2` kind `container`, parent `cnt_d10984492467`, rev 5, both with `github`/`githubValidation`; schema requires `kind`/`parentId`/`github`/`githubValidation`. `DEVELOPER_API.md` has **zero** mentions of `githubValidation`/`set_github_pins`/`verify_github_pins`/`container_verify_pins`/`super-container`, while the root README calls it "the authoritative route/tool inventory". Audit README §1 "What changed" does not list either doc as updated. | No (doc parity; fix before final status) |
| **F-04** | minor | `container_verify_pins` tool reports whether work is allowed after validation: `index.js:3637-3640` sets `workAllowedAfterValidation = evaluateGithubPinGate(updated).ok && Boolean(parent && evaluateGithubPinGate(parent).ok)`. | Ignores parent `status`/`kind`: with a **paused or closed Super Container whose pins are valid** and a validated child, the expression is `true`, while the guard returns `CONTAINER-SUPER-CONTAINER-INACTIVE` (`lib/containers.js:852-856`; probe `C.gate: parent paused`). Misleading tool output only; the guard still blocks. Add `parent.kind === 'super-container' && parent.status === 'active'`. | No |
| **F-05** | minor | `spec/desktop-shell-api.json` is accurate: `:422` "kind and parentId are immutable after creation"; `:424` "container_status, resource_status and container_verify_pins are read-only/diagnostic and always allowed"; `:426` "Verification is the only way to turn a Container from blocked to work-allowed"; audit README §3 "`record_github_validation` refuses … (HTTP 409)". | (a) `:422` contradicts `:423` ("parentId may be changed … or null") and code `lib/containers.js:550-562`; probe `D.unparent` changed `parentId` to null. (b) `container_verify_pins` **writes** `githubValidation` (`index.js:3633-3634` → `lib/containers.js:652-658`); guard treats it as diagnostic (`lib/containers.js:33,817`), but the Host guard returns `CONTAINER-PRINCIPAL-UNRESOLVED` for it when no principal resolves (`index.js:1531-1537`; probe `E.gate: unresolved principal`). (c) `record_github_validation` is not an HTTP action at all: route action → **400 `Unknown container action`** (probe `B.route`), so "(HTTP 409)" is unreachable over HTTP; direct/CLI calls can record caller-supplied results (F-06). | No |
| **F-06** | minor | "A hand-written valid status without matching per-pin results is normalized to invalid" / trusted-operator boundary. | Verified: empty results → `invalid`; wrong digest → `stale`; missing digest → normalize `valid` but gate `stale` (blocked). **However** `record_github_validation` (`lib/containers.js:652-658`) accepts caller-supplied per-pin results with a matching unkeyed SHA-256 digest and **no network check**: probe `B.forged` recorded `status:"valid"`, `checkedBy:"probe-forged"`, gate allowed. `normalizeResult`/`normalizeGithubValidation` (`lib/github-pins.js:105-150`) also accept extra non-pin results, accept `status:"missing"`+`exists:true` (validity driven by `exists`), and do not check `httpStatus`. Not reachable through the public container route (`handleContainersAction` allow-list, `index.js:1441-1503`; probe → 400) and README §9 now discloses "trusted operator with store/CLI access" — but spec §426 still says verification is the only way. | No |
| **F-07** | minor | `container-record.schema.json` describes the actual normalization, including kind/parentId constraints: description at `:5` says "normalizeContainerRecord additionally enforces … container-wide cross-record rules". | Live records validate against the schema (0 errors, independent draft-2020-12 subset validator). But the schema **accepts** records `validateContainersDocument` rejects: super-container with `parentId` (0 schema errors vs `a super-container cannot have a parentId`), self-parent (0 vs "cannot be its own parent"), parentId pointing to a plain container (0 vs "must reference a super-container") — `lib/containers.js:358-375`. The description does not name the parent rules; an `if kind=super-container then parentId=null` and a description sentence would close most of it (parent existence/kind is cross-record and stays runtime-only). Minor; schema is structural. | No |
| **F-08** | minor | `mustExist:false` "passes on 404/410" means the path is absent at the pinned commit (`lib/github-pins.js:198-205`). | 404/410 cannot distinguish "file absent at a real commit" from "repo/commit does not exist": probe `F.verify` with `https://github.com/o/does-not-exist/blob/0000…/x.md`, `mustExist:false`, fetcher 404 → validation **valid**, result `missing`. All 29 live pins are `mustExist:true` (no current exposure). Suggest requiring a real-commit anchor (e.g. a `mustExist:true` pin or commit API check) before accepting `mustExist:false` pins. | No |
| **F-09** | major | "a Container must exist and be validated before work can be done in it" with a Super Container parent gate (README §3 step 1: "If the Container has a `parentId` …"). | Parent relation is **optional and revocable by the child's manager**: (a) Container created with no `parentId` is work-allowed once its own pins are valid (probe `C.create: container with no parentId` → allowed, parentId null); (b) a non-admin Container **owner** (manage) can `update {parentId:null}` (`lib/containers.js:550-562`; route requires manage, `index.js:1494-1496`): probe `D.unparent` — while parented and Super Container unvalidated → `CONTAINER-SUPER-CONTAINER-GITHUB-PINS-INVALID`; after unparenting → **allowed** while `superStillUnvalidated:false`. (c) A manager/owner can replace the pin array (`set_github_pins`) and re-verify; probe `D.repin`: non-admin owner set pins to `[docs/guide.md, CHANGELOG.md]`, recorded a fabricated valid validation, gate allowed. The gate proves "non-empty valid commit-pinned pin list", not "the owner-mandated pin list / hierarchy". README/spec disclose `parentId` mutable and optional, so this is a design/authority question: if the Super Container relation or pin list must be owner/admin-controlled, this is a blocking gap; if optional-by-design, it should be stated plainly in README §3/§9. | No (owner decision) |
| **F-10** | minor (known limit) | README §9 "Attached-session enforcement only … not changed here." | Verified, pre-existing: admin can `detach_session` (non-admin → 403, probe `D.detach`); admin — or a container owner for a closed container — can close then `delete` a container that has an attached session; after delete `containerForSession` returns null and `evaluateContainerGuard` returns `undefined` (allowed). Probe `D.detachdelete`: `beforeBlocked:false`, `afterGuard:"undefined (allowed)"`, document valid. So "Container must exist" holds only while the session remains attached; releasing it (admin detach / delete) puts the session outside enforcement again. Documented; owner should confirm acceptable. | No |
| **F-11** | major (operational) | README §9 "Live Host not reloaded … A Host restart/reload is required for the running GUI to enforce the gate and expose the tool." | Consistent with observation: the current session's tool list contains `resource_status` but **no `container_status` and no `container_verify_pins`**. No live Host call was possible; the running GUI does not enforce the new gate. Additional risk not stated in README: the live store was rewritten by the CLI at 12:01 UTC (rev 7, new fields) while the running Host still holds the pre-change document (backup rev 3, flat, `cnt_ac9da952e2f2` only); **if the old Host performs any container mutation before reload, its in-memory document could overwrite the file and drop `kind`/`parentId`/`github`/`githubValidation`** (backup exists). Restart/reload the Host, confirm `aios_containers.json` hash/revision 7 and the pins survived, then live-call `container_verify_pins` on a probe/temp first. | No for code; **YES before claiming live enforcement** |
| **F-12** | minor | Evidence files are ordinary text/JSON. | All six `evidence/*` files are **UTF-16LE with BOM** (`ff fe`), produced by PowerShell redirection. `evidence/github-pin-verification.json` cannot be parsed as UTF-8 JSON (`JSON.parse(fs.readFileSync(...,'utf8'))` fails at byte 0); decoded as UTF-16LE it is valid and matches the live store/README (rev 7, valid:true, 13+16 `exists:200`). Write evidence as UTF-8 (`Out-File -Encoding utf8` / `Set-Content -Encoding utf8`) so standard tooling can consume it. Hashes match either way. | No |
| **F-13** | nit | `docs/audits/…/tools/update-grounding.mjs` is a deterministic, repeatable update (audit README §10 reproduce). | It skips existing entries, but unconditionally `concat`s a note into `map.coverage.notes` (`:214-216`) and sets a fixed `generatedAt` (`:213`); the map already carries the same note **3×** (script run 3×). Re-running the README reproduce command adds a 4th identical note (gate still passes). Dedupe the note. | No |
| **F-14** | nit | Route action validation returns proper 4xx for bad pin input; pin parsing edge cases. | `normalizeGithubPins` throws plain `Error` (no `.status`), so `handleContainersAction` → route catch maps to **500** for e.g. a branch-ref pin URL (same pre-existing pattern as invalid connections). Also `parseGithubPinUrl` rejects GitHub's legitimate `owner/.github` repository because the repo must not start with `.` (`lib/github-pins.js:54`). Neither affects the 29 live pins. | No |

### 4.1 The two mid-review fixes (lead note) — assessed

Both fixes are **correct** and covered by tests; I re-verified them independently on the current tree (`lib/containers.js` hash `fe1f7716…`):

1. **Delete closed Super Container with children → 409.** `lib/containers.js:528-531`: after the closed check, any record whose `parentId === record.id` blocks deletion with `409 "A Super Container with child containers cannot be deleted; reparent or delete its child containers first."` Probe `C.lifecycle: delete closed Super Container with children` → `{status:409, message:…}`, document still valid with 2 records. Probe `C.lifecycle: delete closed child then closed parent` → succeeds, 0 containers, document valid. Test: `test/container-github-pins.test.mjs:185-187`. Correct: no orphaned `parentId` can be produced by the delete action through the validated document path.
2. **Paused/closed Super Container blocks child work → `CONTAINER-SUPER-CONTAINER-INACTIVE`.** `lib/containers.js:53` (rule id), `:852-856` (check before parent pin gate, after parent existence/kind). Probe `C.gate: parent paused`: validated child + validated parent → allowed; parent paused → `INACTIVE`; resumed → allowed; parent closed → `INACTIVE`; diagnostics/verify tool still allowed while blocked. Child created under a paused Super Container → `INACTIVE`. Tests: `test/container-github-pins.test.mjs:173-184`; 43/43 pass. Correct, and `parent.status !== 'active'` correctly covers `paused` and `closed`.

**Similar lifecycle holes that remain:** (i) child manager unparents itself (F-09a) and the optional-parent design (F-09a); (ii) deleting/detaching a container with an attached session releases the session from the guard (F-10, pre-existing); (iii) pin array is self-service for a container manager (F-09c, F-06). Also `container_verify_pins`'s `workAllowedAfterValidation` does not include the new parent-active check (F-04) — the new rule is missing from that reporting expression.

---

## 5. Adversarial probes — what I ran and what actually happened

Scratch scripts: `verify-store.mjs`, `remote-check.mjs`, `grounding-probe.mjs`, `adversarial-probe.mjs` under `%TEMP%\container-pins-review\`. All operated on in-memory docs, temp copies, or read-only HTTP; no live-store CLI write.

### 5.A Live store, pins, backup, schema (34/34 checks PASS)

- Live doc validates via `validateContainersDocument`; revision 7; 2 records.
- `cnt_d10984492467`: kind `super-container`, parentId null, revision 2, 13 pins, all at commit `c66d0951286d8351e85186dc50d660ae2703ba4c`, `githubValidation.status: valid`, 13/13 `exists:true/expected exists/httpStatus 200`, checkedAt `2026-12-31T12:01:06.989Z`, checkedBy `container-github-pins-cli`, digest `aef04c8f…` = `computeGithubPinsDigest(current pins)`.
- `cnt_ac9da952e2f2`: kind `container`, parentId `cnt_d10984492467`, revision 5, 16 pins at `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, `valid`, 16/16 exists/200, checkedAt `…06.699Z`, checkedBy CLI, digest `5e765d45…` = computed. One attached session `session-da4812b0-a45a-4a36-8f9a-e3dea741313c` (admin `usr_8f9d670ab08e088a`).
- Live pins are **element-for-element equal** (normalized: url/repo/commit/path/mustExist/priority/label) to `pins/deepseek-harness.json` (13) and `pins/flowgate.json` (16); pin-file `repository`/`commit` headers agree.
- Both stored validations re-normalize to `valid`; `evaluateGithubPinGate` ok for both; every pin URL has exactly one result, no extras.
- Guard on the live validated doc for the attached session → normal `read` **allowed**; super-container has no attached sessions.
- Backup: envelope `{unit, global, tables}`; one legacy record `cnt_ac9da952e2f2` rev 3 with **no** `kind`/`parentId`/`github`/`githubValidation`; validates and normalizes to `kind:"container"`, `parentId:null`, `github:[]`, `githubValidation:unverified`; such a legacy record attached to a session would be blocked (`missing`) until pins are added — i.e. the backup is restorable in shape and the pre-change behaviour is recoverable only with the old code (which is the backup's purpose).
- Schema: live super-container and live child both validate against `container-record.schema.json` (0 errors); schema gaps in F-07.

### 5.B Pin URL / normalization probes (all as designed)

- **Rejected (`parse → null`/throw):** branch `main`; tag `v0.1.0`; `raw.githubusercontent.com`; `/tree/`; 39-hex; 41-hex; uppercase 40-hex; `../secret`; `%2e%2e`; `docs%2f..%2f..%2fsecret`; `..\secret`; double-slash path; `http://`; owner with `_`; `/raw/` prefix; `owner/.github` repo (nit F-14); non-array; non-boolean `mustExist`; priority `0`/`100`/`1.5`; 201 pins.
- **Accepted/normalized (by design):** query `?raw=1` and fragment `#L1` stripped to canonical URL; trailing slash stripped; a 40-hex commit-shaped ref accepted; 200 pins accepted; duplicate URL collapses keeping the **first** pin's `mustExist`/priority/label; label trimmed/truncated to 160; digest changes with `priority`, `label`, `mustExist`, URL.
- Note: a 40-hex **branch** name cannot be distinguished from a commit by the regex; GitHub resolves full 40-hex refs to the commit, so this is a theoretical residual only (not tested against a crafted branch).

### 5.C Validation / forgery probes

- `status:"valid"`, empty results → normalizes `invalid`, gate blocked. ✔
- wrong digest + matching results → `stale`, blocked. ✔
- no digest + matching results → normalize `valid` but gate `stale` (blocked). ✔
- pin list changed, old validation kept → normalizes `stale`, gate `CONTAINER-GITHUB-PINS-STALE`. ✔
- **Expected-to-be-rejected but passed (documented, F-06):** hand-written `status:"valid"` + per-pin results + correct SHA-256 digest via `record_github_validation` → **accepted as `valid`, gate allowed**, `checkedBy:"probe-forged"`, **no network call**. Not reachable via the public route (next probe) — requires direct `applyContainerChange`/CLI/operator store access. Extra non-pin results tolerated; `httpStatus:null` with `exists:true` accepted; `status:"missing"`+`exists:true` accepted.
- `update` with `githubValidation`/`validation` fields → ignored (stays valid). `update` with a new `github` array → reset `unverified` + blocked. `set_github_pins` → reset `unverified` + `CONTAINER-GITHUB-PINS-UNVERIFIED` blocked.
- **Route:** `handleContainersAction` `action:"record_github_validation"` → **400 `Unknown container action.`** (allow-list does not expose it, `index.js:1441-1503`).

### 5.D Gate probes (all as designed)

| Scenario | Actual |
|---|---|
| unverified pins, attached session | `CONTAINER-GITHUB-PINS-UNVERIFIED`; `write` blocked; `container_status`/`resource_status`/`container_verify_pins` → allowed (principal resolved, active) |
| no pins | `CONTAINER-GITHUB-PINS-MISSING` |
| failed result | `CONTAINER-GITHUB-PINS-INVALID` |
| stale validation | `CONTAINER-GITHUB-PINS-STALE` |
| parent missing (hand-built doc, bypassing validate) | `CONTAINER-SUPER-CONTAINER-MISSING` |
| parent kind `container` (hand-built) | `CONTAINER-SUPER-CONTAINER-MISSING` |
| parent unvalidated, child valid | `CONTAINER-SUPER-CONTAINER-GITHUB-PINS-INVALID` |
| parent paused / closed, both valid | `CONTAINER-SUPER-CONTAINER-INACTIVE`; resumed → allowed; diagnostics allowed while blocked |
| child created under paused parent | `CONTAINER-SUPER-CONTAINER-INACTIVE` |
| create super-container with parentId / self-parent / plain parent | throws (super cannot have parentId / cannot be own parent / parentId must reference a super-container) |
| update super-container parentId / kind | throws; `kind` immutable |
| container with no parentId, own pins valid | allowed (F-09a) |
| guard: attached + unvalidated | `CONTAINER-GITHUB-PINS-UNVERIFIED`; `container_status`/`container_verify_pins` allowed |
| guard: unattached session | `undefined` (allowed — pre-existing attached-only) |
| guard: store unavailable | normal tool `CONTAINER-STORE-UNAVAILABLE`; `container_verify_pins` allowed by guard |
| guard: no resolvable principal | normal **and** `container_verify_pins` → `CONTAINER-PRINCIPAL-UNRESOLVED` (so "always allowed" is not absolute; F-05) |
| guard: attached session on closed container | `CONTAINER-CLOSED` |

Note: a hand-built doc with a missing parent or a non-super parent can only be produced in memory (or by editing the store); `validateContainersDocument` rejects both on load (`lib/containers.js:358-375`), so the `SUPER_CONTAINER_MISSING` branch is defensive rather than reachable through the validated API.

### 5.E Ownership / route probes

- Non-manager with `use` grant → `set_github_pins` **403**; `update` **403** (`"Only the container owner, a manager grant holder or an administrator can change this container."`). ✔
- User with no access → `verify_github_pins` **403**. ✔
- Non-admin owner cannot `detach_session` → **403 admin-only** (`lib/containers.js:624-627`; probe `D.detach`). ✔
- **Admin `verify_github_pins` over the real network on a temp doc with the 13 DSH pins** → snapshot `action:"verify_github_pins"`, `validation.status:"valid"`, 13 results all `status exists/httpStatus 200`, stored validation `valid`, `snapshot.ok:true`. ✔ (Route handler works end-to-end; only the temp in-memory doc was written.)
- **Unparenting:** non-admin child owner (`canManage:true`) `update {parentId:null}` → allowed; gate allowed while Super Container unvalidated (F-09a). ✔ as a hole.
- **Re-pinning:** non-admin container owner set pins + crafted validation → `valid`, `checkedBy:"probe-forged"`, allowed (F-09c/F-06).
- **Delete/detach escape:** admin closes and deletes a child Container with an attached session → session unattached; guard returns `undefined`; doc valid (F-10).

### 5.F Real verifier edge cases (injected fetcher)

- 200 → exists; 206 → exists; 404 → missing; 410 → missing; 403 → error; 500 → error; network throw → error; 301/302/204 → error (validation invalid, per-case statuses shown). Empty pin list → `invalid`, results `[]`.
- `mustExist:false`: 404 → valid; 200 → invalid.
- **`mustExist:false` with a nonexistent repo + all-zero commit + 404 → valid** (F-08).
- Real network: 29/29 pins HEAD 200 at the pinned commits; fabricated filenames 404; all-zero commit 404.

### 5.G Grounding gate in-process probes (replacing denied CLI spawn)

- `runGate({root: repo})` → `pass:true`, counts `{schemaPaths:119, entries:119, dshContract:18, aiosExtension:101, components:8, runtimeBindings:6, snapshotExcerpts:31}`, 0 failures, 1 note (manifest no pinnedDsh).
- Temp clean copy (schemas + research + `lib/containers.js`, `lib/github-pins.js`, `lib/watchdog-policy.js`, `index.js`) → `pass:true`.
- Remove `lib/github-pins.js` from copy → **fail** (`aios.source file does not exist: lib/github-pins.js`, entries 96–99…).
- Tamper a `lib/github-pins.js` quote in the map → **fail** (`aios.quote is not present verbatim in lib/github-pins.js:88-88`).
- Remove the `github`/`githubValidation` entries from the map → **fail** (`uncovered schema path: …/github`, `…/githubValidation`, counts 99 vs 101).
- Change provenance `SRC-DSH-040.commit` → **fail** (`must equal a27af8b2…; got cccc…`).
- Remove `properties.github` from the copy schema → **fail** (`path does not exist in the three target schemas`).
- Map coverage: `container-record` 82 (4 dsh + 78 aios), `containers-document` 14 (1+13), `connection-oauth` 23 (13+10); sources: `lib/containers.js` 63, `lib/github-pins.js` 22, `index.js` 12, `lib/watchdog-policy.js` 4, DSH 18. The 26 new paths (`kind`, `parentId`, `github` 10, `githubValidation` 14) are present and cited to `lib/github-pins.js`/`lib/containers.js`; quotes verified verbatim by the gate.

---

## 6. Claims in the audit README / lead context — checked

| Claim | Result | Evidence |
|---|---|---|
| Super Container `cnt_d10984492467`, kind `super-container`, 13 DSH pins at `c66d0951…`, rev 2 | **TRUE** | live store + probe |
| Container `cnt_ac9da952e2f2`, parent `cnt_d10984492467`, 16 FlowGate pins at `0ac2d48f…`, rev 5 | **TRUE** | live store + probe |
| Both `githubValidation.status: valid` with per-pin results; checkedAt/by; digests recompute | **TRUE** | 13/13 & 16/16 `exists:200`; digests match; checkedAt `12:01:06.699Z` / `.989Z`; `container-github-pins-cli` |
| Live store doc revision **7**, file SHA-256 `3f8acd34…a71207` | **TRUE** | hash before/after review identical |
| Backup hash `8ec1a018…a03ca`, one pre-existing record, no kind/parentId/github, legacy normalizes to container/null/[]/unverified | **TRUE** | backup read + normalized; shape restorable (not restored) |
| All 29 pins genuinely commit-pinned, exist at those exact remote commits | **TRUE** | 29/29 HEAD 200; commit API confirms both SHAs are real commits; DSH commit = `master` head, FlowGate commit = default-branch head; branch/tag/raw URLs rejected by parser |
| DSH pinned commit is upstream `master`, package `0.4.1-alpha.1` | **TRUE** | GitHub API `branches/master` + raw `package.json` at commit |
| "installed runtime remains 0.4.0-rc.1" and "not upgraded/modified" | **UNVERIFIED** | DSH install resources expose only Node/pnpm metadata; the desktop app version was not readable from `resources/runtime`; no upgrade action observed (`package.json` engines `>=0.4.0-rc.1 <0.5.0-0` only). Not contradicted. |
| README §7 hash table (16 entries) matches current files | **TRUE** | all 16 MATCH (including the refreshed `lib/containers.js` `fe1f7716…` and new `evidence/grounding-tests.txt` `fc3a9c11…`); stale-table issue from the lead note was already fixed at 12:06:32Z |
| 43 pass, 0 fail (container + pin + guard + acceptance + connections) | **TRUE** | my in-process run 43/43; evidence file also 43/43 |
| Grounding gate PASS, 119 paths, 18 dsh-contract, 101 aios-extension | **TRUE** | my run + in-process probes |
| Grounding tests 22 pass, 0 fail, 1 env-skip | **EVIDENCE TRUE; not independently re-run** | `evidence/grounding-tests.txt` shows 22/0/1; my sandbox denied `spawnSync`, so I verified gate logic in-process (5 mutations fail closed) instead |
| `node scripts/verify.mjs` PASS | **TRUE** | exit 0, PASS line |
| Structure gate PASS, 0 workspace-blocking | **TRUE** | exit 0; 15 owner/host-blocked `OUT-OF-TREE-LINK` (pre-existing profile links), 0 workspace-blocking |
| CLI verify exit 0, PASS, 29 exists / 0 missing / 0 error | **TRUE** | temp-copy run: exit 0, valid:true, 13+16 exists; live untouched |
| `github-pin-verification.json` content (`ad60399c…`, rev 7, valid, 13+16 exists:200) | **TRUE when decoded** | UTF-16LE BOM; not UTF-8-parseable (F-12) |
| "Recorded as a Watchdog review artifact" (review chain §8) | **UNVERIFIED / pending at review time** | `review/` did not exist when I started; I create `independent-review.md`; `review-check.md` is a separate agent's deliverable; no `review_artifact` record verified by me |
| "No commit/push" | **TRUE locally** | HEAD `0aa68d38…`; T-918 files uncommitted/untracked in `git status`; no remote check performed |
| "UI not changed" | **TRUE** | `client.js` not modified in `git status`; no `client.js` in `git diff --stat` |
| "Live Host not reloaded" | **CONSISTENT / not directly observable** | current session tool list has `resource_status` but **no** `container_status`/`container_verify_pins`; no live call possible |
| Plan/manifest C-14 "VERIFIED … exit 0 … roundTrip true" | **FALSE now** | `engine-proof-containers.mjs` exit **1**, round-trip false; passed at HEAD (F-01) |
| Plan/provenance "93 schema paths … 75 aios-extension … container-record 56" | **FALSE now** | actual 119/101/82 (F-02) |
| Root README "no `kind`, parent …; live container is flat … rev 3" | **FALSE now** | live store has 2 records, kind/parent, rev 5/2 (F-03) |
| "Attached-session enforcement only" | **TRUE** | unattached sessions & released sessions allowed (F-10) |
| "Verification is existence, not content" | **TRUE** | HEAD only, status checks, no body/hash; confirmed `lib/github-pins.js:192-211` |
| "A hand-written valid status without matching results normalizes invalid" | **TRUE (narrowly)** | empty results → invalid; results supplied with digest → accepted (F-06) |

---

## 7. Existing-test adaptation — did the helper hide a regression?

`test/helpers/container-pins.mjs` builds a Container with one `GOOD_GITHUB_PINS` entry and records a **synthetic** valid validation directly through `record_github_validation` (no network). `test/containers.test.mjs`, `test/container-guard.test.mjs`, `test/container-acceptance.test.mjs` each create their baseline via `createValidatedContainer`, so existing container tests now exercise the *validated* baseline rather than the default unverified one.

Assessment: **legitimate test-fixture adaptation, not a hidden product bypass.** The pre-existing assertions (MCP binding, policy, role scope, lifecycle, attach/detach, acceptance/route security) are unchanged and still run; the new pin-gate behaviour has its own tests using the real `verifyGithubPins` with an injected fetcher, and the real route/tool path uses the real verifier (`probes E.route admin verify_github_pins`, `F.verify`). However:
- The helper demonstrates exactly the F-06 trust boundary: `record_github_validation` is an internal/trusted action, not a public one. Keeping it out of `handleContainersAction` is what makes the public gate sound.
- Behavioural change worth stating: a pre-existing attached Container with no pins (legacy record) is now **blocked** after the new code loads (`CONTAINER-GITHUB-PINS-MISSING`) until an operator adds pins and verifies. The live store's only existing attached Container was reparented + pinned + verified, and the backup is legacy; the audit README describes legacy normalization but does not explicitly call out this blocking consequence for other legacy stores. Fail-closed is the intended direction; no test hides it (probe on backup record: gate `ok:false, status:"missing"`).

---

## 8. What I did NOT check / residual risks

- **No live Host verification, no Host reload, no UI/browser exercise.** `container_verify_pins`/`verify_github_pins`/new guard rules were exercised only via exported functions and in-process route handlers; the running GUI still runs pre-change code (F-11). No live session was attached/detached.
- **Overwrite risk on the live store (F-11):** the running Host's stale in-memory document vs the CLI-written rev-7 file was not testable; treat as a real risk until restart/reload and hash re-check. Backup exists.
- **No full `npm run check`.** `plan-gate` fails on pre-existing `create`-vs-`modify`/`baseCommit` drift (104 problems; not attributed to T-918); `review-ledger` could not run (git spawn EPERM in sandbox); `reference-cache` needs an env cache root. `npm run check` would not have caught F-01 (the engine proof is not in its chain).
- **Grounding test CLI path not re-run** (spawn denied); verified equivalent gate logic via exported `runGate` on the real repo and 5 mutated copies; the author's full-access evidence shows 22/0/1.
- **Default `node --test` worker mode not runnable** in this session; ran `--test-isolation=none` (43/43). Tests that themselves spawn (`harness-grounding-gate.test.mjs`, `review-ledger`) cannot be reproduced here.
- **No credential read, no authenticated GitHub access.** Remote checks were unauthenticated HEAD/API; rate limits could change results later.
- **Installed DSH runtime version not independently verified** (README says 0.4.0-rc.1; pinned commit package says 0.4.1-alpha.1; not upgraded by this change as far as observable).
- **`tools/update-grounding.mjs` was not executed** (it writes the repo); only inspected for write scope (`MAP` only) and idempotency (F-13). Its output is consistent with the gate.
- **Backup not restored**; only shape/normalization validated.
- **Attached-only enforcement (F-10)** and **optional/revocable parent + self-service pins (F-09)** are the main remaining "escape" surfaces; both are pre-existing/design boundaries that the owner should explicitly accept or tighten.
- **Theoretical 40-hex branch ambiguity** (`owner/repo/blob/<40hex>/…` cannot distinguish a 40-hex branch name from a commit); not demonstrated against a crafted branch; commit lookups confirm the live SHAs are real commits at branch heads.
- **Review chain not complete:** this file is the independent review; the separate review-check and Watchdog review artifact recording are outside this review's execution. The audit README §8 references `review-check.md` and "Recorded as a Watchdog review artifact" — those were not present/verified when this review was written.
- **Concurrent edits:** the tree was edited during the review (12:05:42–12:06:32Z: `lib/containers.js`, tests, spec, grounding, README, evidence). This review reflects the stable snapshot from 12:06:32Z onward (hashes in §2); any later change must be re-checked.

---

## 9. Recommendation to the reviewer-check / owner

1. **Fix F-01 + F-02 first** (needed for acceptance): either (a) extend `0002_container_store.sql` (new migration, e.g. `0003_container_store_github_pins.sql` + rollback, or an owner-approved revision of 0002) with `kind`, `parent_id`, `github_json`, `github_validation_json` (+ CHECK/FK where possible), update `engine-proof-containers.mjs` fixture/round-trip to cover them and the schema's new required fields, and refresh `plan.md` C-14, `manifest.json` `engineEvidence`/grounding counts (`:339,:433,:644,:2413`), `provenance.json:632` (and `plan.md:180` mapping); or (b) record an owner-approved re-baseline that explicitly supersedes C-14 for the new schema. Re-run `node research/aios-plugin-distribution/engine-proof-containers.mjs` and require exit 0.
2. **Update F-03** docs (root `README.md:55,60`; `docs/DEVELOPER_API.md:211,264`; audit README §1 file list) to match the live store/schema or carry an explicit status note/authority. Decide whether root README's "Target model — not yet implemented" now needs a "partially implemented (kind/parentId/github pins; members/release still absent)" statement.
3. **Decide F-09/F-10** as owner policy: is a Super Container parent mandatory and admin-controlled, is the pin array owner-controlled, and is attached-only enforcement acceptable? If yes, state plainly; if no, treat as follow-up change.
4. **Fix F-04/F-05/F-06/F-07/F-08/F-12/F-13/F-14** as low-risk follow-ups (parent-active in `workAllowedAfterValidation`; spec wording; `record_github_validation` provenance or keep internal; schema `if/then`; `mustExist:false` anchor; UTF-8 evidence; idempotent note; 4xx error mapping).
5. **Before claiming live enforcement (F-11):** restart/reload the Host, confirm `aios_containers.json` still has revision 7 and both records' `kind`/`parentId`/`github`/`githubValidation` (hash `3f8acd34…`), then call `container_verify_pins` live on a contained probe (or the attached session) and record the receipt. Do not perform container mutations from the old Host first.

*End of independent review — `container-pins-reviewer`, 2026-12-31 (UTC).*
