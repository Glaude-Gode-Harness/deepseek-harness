# FlowGate onboarding remediation plan — author runbook, onboarding claims as knowledge-graph gates

**Task:** P-22 / G-213 / T-915 (plan); depends on research T-914.
**Revision:** **v2 — revised in response to independent review `aee01eef…` (verdict `changes`, 5 blocking / 10 major / 7 minor).**
**Status:** **DRAFT — blocked from execution pending independent re-review (expected pass) and owner approval.**
**Inputs (unchanged, pinned):** [research.md](research.md) SHA-256 `717c9946b67f417c84752902fa02eae2a320bcbfc096db4e6e95ce04f2dd6c99`; [onboarding-claims.json](onboarding-claims.json) SHA-256 `463eef81a651b32f1f0bfeda1b204b3f19f45312418c130b47e578e1730b9ae3` (19 steps, 32 claims). Research baseline is not edited; if it ever must change it requires owner approval, re-pinning and re-review.
**Prior review:** [review/independent-review.md](review/independent-review.md) SHA-256 `aee01eefd6c8f0a9a1a426bf9ca7f1387c5901eae5b598e5dcd9d66d23b80ad5`; Watchdog artifact `ra-mybi4b96-0147e61e`.
**Author authority:** [FlowGate README.en.md](https://github.com/ChthollyWn/dsh-flowgate/blob/main/README.en.md) at pinned commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`, plus README-linked `docs/impl/dev-loop.md`, `docs/compat/0.2.1-rc.5.md`, `docs/impl/host-recovery.md`, `docs/release/v0.1.0.md`, `docs/impl/implementation-status.md`, `docs/impl/repair-lane.md`.
**Independent re-review:** PENDING — separate reviewer (`onboarding-plan-reviewer` or another independent reviewer) must re-review this revision and record verdict in `review/independent-review-r2.md` + Watchdog. Owner acceptance is a separate owner-only decision.

---

## 0. Disposition of the independent review findings

This revision addresses every finding. Where the reviewer's evidence is retained, the plan now makes the owner decision explicit instead of assuming the adaptation.

| Finding | Resolution in this revision |
|---|---|
| R-01 | O-4 now chooses among four owner options (recommended `w1` reviewed Windows adapter); WP-01 defines exact CLI spawn (`node.exe` + pinned `bin.js`, not `.cmd`), `add -w`, an initialized clean-room `.flowgate` source, `USERPROFILE`+`ledgerKeyPath` isolation, daily-key before/after assertion, `--sessions 3`, `--keep`, raw-log capture/redaction and build hashes. See O-4, §3.3, WP-01. |
| R-02 | WP-01 order is build → local validation → `verify:host` GREEN → **only then** pack/tgz. Explicit stop: RED/unrun gate ⇒ no pack, no dogfood/consumer install/upgrade. |
| R-03 | Previous-known-good backup + manifest (≥2 tgz with commit shas, baseline pinned tgz `751616d0…`) is mandatory **before** any dogfood upgrade; "blocked rollback" upgrade removed; no prior known-good ⇒ stop and owner decision. |
| R-04 | Clean-room `DSH_HOME` is a new directory under the pinned root, booted by direct `node.exe` + pinned `bin.js` (never `dsh-pin.cmd`); every isolated FlowGate profile gets owner-approved `ledgerKeyPath` and children run with isolated `USERPROFILE`+`HOME`; daily `~/.dsh/flowgate` existence asserted absent/unchanged before/after (key content never read). |
| R-05 | Split **WP-03a mechanism** (no closure dependency) from **WP-03b/closure in WP-06**. Onboarding results are a separate `onboarding.verdict` (`pass` / `pass-with-owner-exceptions` / `fail`), always computed and stored in the derived DB/evidence; must-have failure/missing/stale makes `parity` exit non-zero and is **never** a gap; structural builder errors remain fail-closed. WP-04 depends on WP-03a + WP-01/02, not on closure. |
| R-06 | Explicit trust model: checks recompute from systems of record; evidence JSON is a claim, not proof; per-claim results for all 32 (groups expand, no group pass); defined freshness via input digests; raw output + digest manifest; independent verifier re-runs checker/replays raw artifacts; negative tests for forged/stale/group/missing/unresolved. |
| R-07 | WP-01 now runs the author's local validation commands (`lint`, `test`, `build`, `verify:package`, `verify:client`, `verify:compat`, `verify:uninstall`) on the recorded local/rebuilt build (npm equivalents approved in O-4), or owner decision narrows C12/C28 with `onboarding.boundary` verifying boundary statements only. C12/C28 matrix updated. |
| R-08 | Complete Q→O map (all 15 questions once; Q-10 under O-6; Q-14 removed from O-1); O-3 routes/budget boundary stated; owner decisions recorded in a hashed owner-decision file with graph-verifiable IDs+digests; independent verifier named and owner availability scheduled in WP-00. |
| R-09 | Scope is **one** full S0→S6 change: the clean-room from-zero project (roadmap/GR + C0 + change). AIOS WP-04 does **not** require a second full change; its first governed change is a follow-up unless owner expands O-2. C17 is unconditionally in the clean-room. 19-step crosswalk and defined fixtures/changes/routes/owner UI route added (§5.2, §6). |
| R-10 | All 32 claims are **must-have**. "Listed boundary claims"/advisory downgrade removed. Only per-claim owner-approved exceptions are allowed: distinct `excepted` state, never counted as pass, `onboarding.verdict` becomes `pass-with-owner-exceptions`. |
| R-11 | F-FLOWGATE-GRAPH-01 resolver matrix defined (`governance/`→sources root, FlowGate→`../src/dsh-flowgate`, `docs/`/`research/`/`.review/`/`.flowgate/`→repo root, storage-backed→settings paths); preflight counts and resolves all; negative test seeds unresolved ref; research.md is **not** edited. |
| R-12 | New owner decision **O-8** for C26: owner-run keyed verification via `/flow doctor` (`engine.doctor()` → `ledger.verify()`) or a reviewed owner-run keyed verifier, reporting only verified/head/failures; if owner declines, explicit C26 exception shown as `excepted`. |
| R-13 | §5.3 per-claim probe table for C18–C27/rollback (full route, raw R-NO-CHANGE denial, freeze tamper probe, freshness mutation test, local bare remote/no-push-before-G6, repair artifacts/active-change rejection, `host:recover` exact CLI + restart + `/flow doctor` + `/flow repair`, rollback manifest/restore/re-verify). |
| R-14 | Verified-build identity rule: build in scratch copy; record Node/npm/pnpm, source `lib/host.js`/`lib/client.js` hashes+sizes, tgz sha + embedded lib hashes, installed clean-room dogfood/consumer and governed profile lib hashes; "verified build" = exact lib hash set on which `verify:host` is GREEN; any rebuilt hash difference from `ed727c39…`/README v0.7 requires deviation + owner approval. |
| R-15 | WP-04 adds owner/ops stop/restart of pinned `aios-base` only after O-3 + backup; exact command/env, preserved `DSH_HOME`/ledger key, new session bound to repo root, `--dump-config` shows `dsh-flowgate`+`preset-flowgate*`, live catalog lists 15 `flow-*`, A-001/ledger untouched; agents never restart/stop/install. |
| R-16 | WP-00 is strictly read-only; `skill-filesystem` row id derived from pinned `dsh-base/cordis.patch.yml` (`id: skill-filesystem`), no `--dump-config` in WP-00; any dump-config runs only in a disposable/clean profile after approval with `cordis.yml` backup+diff; grep wording corrected to `flowgate` matches + `dsh-flowgate`/`preset-flowgate*`. |
| R-17 | Source-site resolver + `owner-direction` evidence class defined: symbolic refs mapped to pinned FlowGate/runtime paths; C29–C31 map to `evidence/owner-direction-2026-12-31.md` with digest; line-range existence verification + positive/negative tests. |
| R-18 | Scripted sanitizer required (token=, cookies, Authorization, API keys, absolute host paths) before storing raw logs; `evidence/MANIFEST.json` sha256 manifest; claim results reference manifest digests; sanitizer version/actor recorded. |
| R-19 | C31 route is definite: independent Watchdog plan review artifact **and** a repo plan-review `GateResult` in `.review/` (`review-ledger.jsonl`) before execution; owner accepts. If the repo gate cannot represent this plan, O-6 records that owner decision explicitly and the C31 check requires Watchdog artifact id + owner decision digest (documented graph limitation). Preflight confirms review-gate tooling. |
| R-20 | WP-01 uses a new clean-room dogfood profile `flowgate-onboard-dogfood` in the clean `DSH_HOME`; pinned `flowgate-dogfood`/`aios-base` are never overwritten in WP-01; upgrading governed profiles is WP-04 owner/ops only. |
| R-21 | Recovery drill exact `node scripts/host-recover.mjs --status/--safe-mode/--clear` with isolated `DSH_HOME`/`--dsh-home`, restart, `/flow doctor` before/after, `/flow repair` evidence, `verify:host` after fix, `recovery.log`, no `--remove`. |
| R-22 | §8 risk table expanded (Windows spawn/DSH env, pnpm `-w`, daily key leak, dump-config write, R-BUDGET/RK stops, A-001 lease/host restart, research-hash immutability, owner availability, clean-room git state); per-WP owner/role table added (§4.0). |

---

## 1. Outcome

1. Execute the author's approved onboarding flow as written — or with explicit, owner-approved, recorded adaptations (O-1..O-8) — with cited raw evidence for every one of the 19 steps.
2. Bind every onboarding claim (`ONB-CLAIM-01..32`) to a deterministic knowledge-graph gate or an explicit owner-approved exception; the graph must fail onboarding parity for any missing/stale/failed must-have claim and cannot be satisfied by hand-written prose.
3. Close or owner-dispose the confirmed gaps: no local `verify:host`; draft `project.md`; unresolved FlowGate evidence refs; no onboarding claim gates; skills packaged but not exposed; A-001 stalled; unexercised change/evidence/repair/recovery/rollback.
4. Independently verify and obtain owner acceptance. No execution before re-review `pass` + owner approval.

**Not authorised here:** budget value/config changes (any budget change is out of scope and must use Budget Change Control v1 if ever proposed); hand edits to `.flowgate/**`, profiles, ledger or sessions; UI/product code changes; reading/exposing the ledger key; host start/stop/restart/install/pack by agents; deleting owner state. All writes go through owner/ops, FlowGate's authorized lane where applicable, or the repository review gate for reviewed code.

---

## 2. Owner decisions (O-1..O-8)

Owner decisions are recorded in **`docs/decisions/2026-12-31-flowgate-onboarding-owner-decisions.md`** (owner-authored or owner-approved; one section per O-ID, with the deciding actor, UTC timestamp, choice, rationale and any conditions), or in a Watchdog owner decision whose artifact id/revision is referenced there. The graph check verifies the decision file exists and contains the O-ID and its sha256; agent-written free-text "ownerApproved" is not accepted. Decisions not recorded block their WP. Research questions map exactly once:

| ID | Research questions | Owner decision | Recommended default | Blocks |
|---|---|---|---|---|
| **O-1** | Q-01, Q-02, Q-12 | Local topology, CLI mapping and reusable onboarding scope. | Daily desktop stays **FlowGate-free** (recorded deviation); pinned home `~/.dsh-pin-0.2.1/home` and pinned CLI (direct `node.exe .../dsh/lib/bin.js` with explicit `DSH_HOME`) are the governed environment; `flowgate-dev`=`link:`, `flowgate-dogfood`=`file:tgz`, `aios-base`=governed consumer; this repo is the first onboarding pattern; separate future repos are follow-ups. | WP-00/01/04 |
| **O-2** | Q-03 | Onboarding scope. | **One** full change S0→S6 in the clean-room from-zero project (covers roadmap/GR, C0, C17, C18–C22) + repair/recovery/rollback drills + AIOS readiness (A-001 disposition, `project.md`, governed skills/host restart). **No second full change on AIOS** for onboarding closure; AIOS first governed change is follow-up unless owner expands scope. | WP-01/04/05/06 |
| **O-3** | Q-05 | A-001 disposition. | Owner uses the authorized FlowGate command/card route to pause or abandon A-001 (or choose another authorized route) before WP-04; completing A-001 requires an owner risk/budget/allow-once decision and any budget change follows Budget Change Control v1 (out of scope here). No agent/hand edit; no `R-BUDGET` bypass. Clean-room proof (WP-01) proceeds independently. | WP-04 |
| **O-4** | Q-06, Q-07 | Windows `verify:host`, local validation commands and build provenance. | Choose **w1** (recommended): owner-approved reviewed Windows adapter in a scratch copy of pinned source; runs the real host gate with `node.exe` + pinned `bin.js`, `add -w`/equivalent, initialized clean `.flowgate`, isolated `USERPROFILE`/`HOME` + `ledgerKeyPath`, `--sessions 3 --keep`, raw log capture+redaction; local validation commands run via approved npm equivalents; verify GREEN on exact build before pack/dogfood; rebuild provenance recorded; author v0.7 hashes remain author-side. Alternatives: **w2** owner-provided executable DSH shim; **w3** separate non-Windows DSH 0.2.1-rc.5 host; **w4** defer/exception (not recommended; blocks C11/C13 etc. and onboarding closure). If no option approved, WP-01 stops — no bypass via `verify:compat`/boot. | WP-01/04 |
| **O-5** | Q-15 | Skills exposure. | Interim owner-approved profile patch to the pinned `skill-filesystem` row (`id: skill-filesystem`, `@deepseek-ai/dsh-skill-filesystem`) in the clean home: `bundledSkillDir` = absolute installed `dsh-flowgate/skills` directory (rank 600; check precedence/no duplicates). No edits to `node_modules` or hand-copied skills. Durable upstream fix requested (provider or bundled root declaration); adaptation recorded with rollback. | WP-01/02 |
| **O-6** | Q-08, Q-09, Q-10, Q-14 | Graph claim-gate mechanism, F-FLOWGATE-GRAPH-01 fix, review route, rebuild timing. | Owner approves adding the `ONBOARDING` source/claim nodes/edges/checks and onboarding verdict semantics under D-GOV-07; F-GRAPH-01 fixed with the multi-root resolver below; C31 route = independent Watchdog review artifact **and** repo plan-review `GateResult` in `.review/` + owner acceptance; if the repo gate cannot represent this plan, record that owner decision and require Watchdog artifact id + decision digest (graph can't verify Watchdog directly). Graph rebuild after new evidence/review records; derived DB rebuildable. | WP-03a/06 |
| **O-7** | Q-04, Q-11, Q-13 | Deviations and boundary claims. | AIOS is an existing project (no retroactive GR; GR exercised in clean-room from-zero). Daily desktop FlowGate-free; pnpm→npm adaptation; upstream status/verification numbers author-side only; no `observe`/safe-mode for normal AIOS operation (recovery drill in clean-room only); research statuses are baseline and PARTIAL/recorded-only items must be re-evidencing. | WP-00/03a/04 |
| **O-8** | C26 (outside the 15 research Qs) | Ledger HMAC verification or exception. | Owner runs `/flow doctor` in the authorized governed session (`engine.doctor()` calls `ledger.verify()` with the profile key) or a reviewed owner-run keyed verifier, returning only `{verified, headSeq, failures}` plus raw redacted output; agent never reads key content. If owner declines, explicit C26 exception shown as `excepted`, never pass. | WP-04/06 |

**Owner availability:** WP-00 records owner windows for GR/G1/G3/G6 and O-3/host-restart; if unavailable the plan waits at the gate. Independent verifier is `onboarding-independent-verifier` (named in WP-06), separate from the lead, researcher, plan reviewer and every executing/evidence-producing agent.

---

## 3. Operating model, isolation and trust

### 3.1 Topology (subject to O-1)

| Author role | Local element | Rule |
|---|---|---|
| Daily `desktop` known-good npm | daily `~/.dsh` desktop — FlowGate not installed | Recorded deviation; never `link:` source there; no key/sentinel in daily home. |
| `flowgate-dev` (`link:`) | pinned `.../home/profiles/flowgate-dev` | Source dev/E2E only; owner/ops changes; ledger key isolation required (O-1/O-4). |
| `flowgate-dogfood` (`file:tgz`) | pinned `.../profiles/flowgate-dogfood` | Upgrade only after `verify:host` GREEN and backup ready (WP-04 owner/ops). |
| Governed consumer | pinned `.../profiles/aios-base` governing `C:\Apps\ai-os-desktop-2027\.flowgate` | Explicit adaptation; WP-04 owner/ops restart after O-3; never overwritten in WP-01. |
| Clean-room | new `DSH_HOME` directory under the pinned root (e.g. `~/.dsh-pin-0.2.1/onboarding-home`; never `.../home`), new profiles `flowgate-onboard`, `flowgate-onboard-dogfood`, disposable project `.../workspace/onboarding-fixture` | Dedicated isolation; never reuses/overwrites pinned profiles, A-001 or AIOS `.flowgate`. |
| Rescue | not created in WP-01; creation verified only in clean-room WP-05 if in scope | Owner/ops only; do not create for daily. |

### 3.2 Isolation rules (R-01/R-04)

- Clean-room commands invoke **`node.exe` + pinned `bin.js`** directly (`~/.dsh-pin-0.2.1/runtime/node_modules/@deepseek-ai/dsh/lib/bin.js`) with `DSH_HOME=<clean-home>`; **not** `dsh-pin.cmd` (it hard-codes the pinned home). The exact node path is preflight-recorded from the pinned runtime/PATH.
- Every FlowGate profile in the clean home gets an owner-approved patch with `ledgerKeyPath: <clean-home>/flowgate/ledger.key`; child processes also run with `USERPROFILE=<clean-home>/userprofile` and `HOME=<same>` because FlowGate uses `os.homedir()` and Windows ignores `HOME` (reviewer reproduced this). `host:recover` runs with explicit `--dsh-home <clean-home>`.
- Before/after every clean-room or gate run: assert daily `~/.dsh/flowgate/safe-mode` is absent and daily `~/.dsh/flowgate/ledger.key` existence/hash is unchanged from baseline; assert the intended clean key path exists **without reading its content**. Any key appearing in the daily home stops the run and triggers owner/security cleanup — no deletion by the executor beyond the clean-room scope.
- No agent starts/stops/restarts the pinned host or runs install/pack/profile config; owner/ops executes those steps. Clean-room host lifecycle is also owner/ops (or an operator explicitly authorised by the owner), with commands prepared/reviewed by lead and recorded in evidence.

### 3.3 Trust model for claim gates (R-06)

- **Evidence JSON is a claim, not proof.** The deterministic checker recomputes from systems of record wherever feasible: profile manifests/patches/hashes/key paths; tgz/backup hashes + commit pins; `.flowgate/status.json` gate items/frozen hashes; `.flowgate/state/evidence` receipts + input hashes; ledger event sequences; `.review` gate results/review ledger; sentinel/takeover config; `skill.loaded` events; recorded raw catalog/tool output. Where a fact can only come from raw tool output (e.g. `verify:host` stdout, `/flow doctor`), the sanitized raw output + command metadata + digest are stored and checked; the checker re-hashes them and cross-checks against observable state.
- **Per-claim results:** all 32 claims have separate result records, even when the matrix groups them for readability. Group-level pass is impossible; a negative test fails one member of each group and proves parity fails.
- **Freshness:** each result records `checkedAt`, the input digests it depended on, and the raw evidence digests. Re-checking recomputes current digests; a changed input, missing raw artifact, or mismatched digest makes the result **stale ⇒ FAIL**. Timestamps alone are not freshness.
- **Independent verification:** `onboarding-independent-verifier` re-runs the checker and rebuilds the graph from the evidence/checker inputs, inspects raw artifacts against hashes (not just the results JSON), and records its own verdict. Any claim relying on keyless observed ledger state is labelled `observed-unverified`/`hmac_verified=0` unless C26 passed via O-8.
- **C30 self-reference:** C30 is gated by the independent verifier re-running the claim-gate checker/negative tests and the graph parity result; it is not satisfied merely by the mechanism existing. The verifier's report + owner approval are part of C30's evidence.
- **Owner decisions** are graph-verifiable only through the owner-decision file digest (O-6); Watchdog owner actions are authoritative but the graph records their artifact id/revision as reference, and the plan states where the graph cannot verify them directly.

---

## 4. Work packages, owners and gates

### 4.0 Roles

| WP | Executor | Owner/ops | Independent verifier | Reviewer |
|---|---|---|---|---|
| WP-00 | lead (read-only preflight) | Owner records O-1..O-8; owner availability | — | — |
| WP-01 | lead prepares commands/evidence; clean-room host lifecycle by owner/ops (or authorised operator) | Owner approves O-4 adaptation, backup manifest, GR/G1/G3/G6 cards | later re-runs | plan reviewer |
| WP-02 | lead prepares patch/diff/rollback; owner/ops applies profile patch + restart | Owner approves O-5; owner/ops restart | later re-runs | — |
| WP-03a | lead implements reviewed code/tests; repo review gate | Owner approves O-6/D-GOV-07 | later re-runs | repo reviewer + plan reviewer |
| WP-04 | lead prepares/records; owner/ops host restart/install | Owner O-3, project.md, O-8, human approvals | — | — |
| WP-05 | lead prepares; owner/ops runs recovery CLI/host lifecycle | Owner approves drill | — | — |
| WP-06 | lead runs deterministic checker; owner accepts | Owner closure acceptance | independent verifier re-runs | independent reviewer |

### WP-00 — Owner decisions and strictly read-only preflight

- Record O-1..O-8 in the owner-decision file; confirm scope O-2; schedule owner availability.
- Read-only facts only: pinned `dsh-base/cordis.patch.yml` row ids (skill-filesystem id observed: `skill-filesystem`); pinned `package.json` scripts and `scripts/smoke-host.mjs`/`host-recover.mjs`; pinned profiles/patches; current `.flowgate` summary (28 entries, A-001 S1, budgets original) and graph build `b_8c3527770166b3de`. **No `--dump-config` in WP-00** (it writes `<profile>/cordis.yml`; reviewer observed this). Any `--dump-config` runs only in a disposable/clean-room profile after approval, with a backup of `cordis.yml` and a diff recorded.
- Freeze `evidence/baseline.json` (source/build/profile/.flowgate/graph hashes, daily-key existence state); record approval to create the clean home.
- **Gate:** O-1..O-8 recorded; baseline pinned; preflight command mapping and evidence manifest schema approved. **No mutation.**

### WP-01 — Clean-room author onboarding proof (one full from-zero change + drills)

**Clean-room layout:** `CLEAN_HOME=~/.dsh-pin-0.2.1/onboarding-home`; profiles `flowgate-onboard` and `flowgate-onboard-dogfood`; project `CLEAN_HOME/workspace/onboarding-fixture` = fresh git repo initialized from pinned `examples/ts-todo-api` or another owner-approved from-zero small project (baseline commit, test command recorded); backup dir `CLEAN_HOME/flowgate-backups/` with `MANIFEST.md` (≥2 tgz + commit shas; baseline pinned tgz `751616d0…`/commit `0ac2d48f…` copied in). Owner/ops creates profiles and runs host lifecycle; lead records commands/evidence.

**Ordered steps (no pack before verify:host GREEN):**

1. **Create isolated profile** `flowgate-onboard` from shipped `web` template using direct `node.exe`+pinned `bin.js` with `DSH_HOME=<CLEAN_HOME>`; record command/exit/files. Apply owner-approved patch with `ledgerKeyPath` to clean home (and skills patch in step 4).
2. **Build in a scratch copy** of pinned commit `0ac2d48f…` (never mutate pinned source `lib/`): record Node/npm/pnpm versions, dependency install/build commands, offline availability; compute hashes+sizes of source build `lib/host.js`/`lib/client.js` and compare with pinned source (`ed727c39…`/1,355,700 B; client `e3c8010c…`/389,466 B) and documented v0.7 claims (`37ca9097…`/1,358,014 B; `7429fea3…`/389,499 B — author-side only). If rebuild differs from `ed727c39…`, record deviation and owner sign-off; do not assume upstream numbers.
3. **Local validation on that build** with approved npm equivalents: `npm run lint`, `npm test`, `npm run build`, `npm run verify:package`, `npm run verify:client`, and `verify:compat`/`verify:uninstall` where local DSH is available (record exact commands/env/exit/results/build hashes). If a command cannot run on Windows, record the exact limitation and either obtain an owner-approved adapted invocation or an O-7 owner decision narrowing C12/C28; the boundary check still verifies author-side numbers vs local claims. **No pack yet.**
4. **Skills exposure (WP-02)** in clean profile: owner-approved patch sets `bundledSkillDir` to `<profile>/node_modules/dsh-flowgate/skills` (absolute resolved path; row `skill-filesystem`; rank 600 duplicate/precedence check); verify via `--dump-config` on a backed-up disposable copy that plugin/presets are present (count `flowgate` matches; confirm `dsh-flowgate` + `preset-flowgate*`). Verify live skill catalog lists all 15 `flow-*`; load `flow-clarify` and later `flow-plan`; record raw output/receipts.
5. **Start clean host** on an unused loopback port; record URL, health, zero lossless errors. (URL token redacted in evidence.)
6. **Real-host gate (mandatory, owner-approved O-4/w1):** from the scratch copy, run the reviewed Windows adapter for `scripts/smoke-host.mjs`:
   - adapter diff vs pinned commit is recorded; spawns `node.exe` + pinned `bin.js` instead of `.cmd` (fixes EINVAL); uses `add -w link:<scratch-build>` or approved equivalent; supplies a clean initialized `.flowgate` (from clean-room fixture, never AIOS A-001) as the workspace copy it uses; sets `USERPROFILE`+`HOME` to a clean userprofile and `ledgerKeyPath`/clean home so no key reaches daily home; `--sessions 3 --keep`; raw host log captured, token/cookie/Authorization redacted by sanitizer; source/installed/tgz lib hashes recorded. Before/after assert daily `~/.dsh/flowgate` unchanged/absent and clean key exists (content unread).
   - **PASS = exit 0, ≥2 sessions created (target 3), no `not lossless JSON`/`gateway/internal`, build hashes recorded.** RED/unrun ⇒ **STOP: no pack, no dogfood/consumer install/upgrade.**
7. **Pack only after GREEN:** owner/ops runs approved `npm pack` in scratch copy; record tgz sha256+size, embedded `package/lib/host.js`/`client.js` hashes (must equal verified build hash set); compare with `751616d0…`; record as current build. If pack fails/hashes differ, stop and re-verify or owner decision.
8. **Dogfood loop in clean profile only (`flowgate-onboard-dogfood`):** backup previous known-good tgz (baseline pinned tgz) in `CLEAN_HOME/flowgate-backups/` + `MANIFEST.md` (≥2 tgz+commit shas) before change; remove/add `file:<tgz>`; **complete restart**; `/flow doctor`; new session; confirm installed `lib/host.js` matches verified build; demonstrate rollback to previous tgz (restore, restart, new session) then restore current build; record timings/URLs(redacted). No "blocked rollback" allowed as a path to upgrade; if no previous known-good exists, stop before upgrade and owner decides.
9. **Initialize clean-room project:** create fresh git repo from chosen from-zero fixture with baseline commit; first verify uninitialized project is not gated (probe unplanned write allowed/no `.flowgate`); then Enable FlowGate/`/flow init`; verify `.flowgate/` files; owner completes `project.md`; run roadmap/project-level clarification + GR owner approval + C0 first change (covers C17); record raw outputs/artifacts.
10. **First change (full route only):** in clean-room project, `flow_new_change` with `route: full` (owner override if needed; no fast/standard auto-merge), assessment recorded; walk S0→S6: G0 auto, S1 clarify/proposal/spec, G1 human owner approval, S2 context/G2, S3 design/risk/tasks/G3 human owner approval, S4 tasks via execution graph + task gates, S5 verification/review/G5, S6 G6 human owner approval → archive/report/spec merge/retro/metrics. Capture raw gate approvals/cards/command outputs, status snapshots, ledger seq/events, receipts; owner approvals only via owner UI/command route (record how owner performed them; no agent action).
11. **Probes (deterministic requirements §5.3):** unplanned write denial raw result + file absent before change; stage-write denial; frozen-artifact tamper after G3; receipt freshness mutation/re-verify; full-suite-vs-baseline; push-before-G6 denied on local bare remote, owner-triggered push only after G6 if in scope; archive/report/retro/metrics/ordering. Stop on R-BUDGET/risk pending; owner only.
12. **Repair lane drill:** in a separate clean-room fixture or after the first change is archived, create/use a known bug (clean git baseline required): `flow_fix_start` with symptom; smart admission; iterate; RED failing receipt → fix in scope → GREEN → full regression; verify scope via `git status --untracked-files=all`, fix artifacts (`.flowgate/fixes/<FIX-id>.json`, `fixes/index.md`, ledger `repair.*`); negative test: with an active change, `flow_fix_start` rejected with correct suggested lane (perform in a throwaway active-change probe). No human gates but evidence chain preserved.
13. **Recovery/rollback drills (clean-room only):** use exact CLI sequence in §5.3 C24–C25; owner/ops runs `node scripts/host-recover.mjs --status --dsh-home <CLEAN_HOME>` → `--safe-mode --reason "<symptom>" --dsh-home <CLEAN_HOME>`; restart clean host; `/flow doctor` shows takeover off/skipped modules; `/flow repair` evidence; fix; re-run approved verify:host GREEN; `--clear --dsh-home <CLEAN_HOME>`; restart; `/flow doctor` enforce + new session OK; inspect `<CLEAN_HOME>/flowgate/recovery.log`; confirm `.flowgate`/ledger preserved; do not use `--remove`. Rollback drill restores previous tgz, restarts, new session.
- **Evidence:** `evidence/clean-room/` as §7, with sanitized raw logs, hashes, manifest, commands/actors/UTC.
- **Gate:** verify:host GREEN on rebuilt/installed verified build; local validation results; skills catalog+receipts; full change archived; repair/recovery/rollback drills evidenced; daily-key isolation assertions pass. **Stop on any failure; do not work around.**

### WP-02 — Skills exposure (P0; part of WP-01 step 4, governed profile in WP-04)

- Pinned `dsh-skill-filesystem` supports `bundledSkillDir` at rank 600; base row id `skill-filesystem`. Owner-approved patch (O-5) sets `bundledSkillDir` to the absolute installed `dsh-flowgate/skills` path in the clean profile first; check precedence/no duplicate `flow-*` entries; `--dump-config` run only on backed-up disposable copy; record diff/rollback. Never edit `node_modules`; do not hand-copy skill bodies.
- Verify live catalog all 15 `flow-*`; load `flow-clarify` and `flow-plan`; FlowGate ledger `skill.loaded`/`skillReceipts`; G1/G3 coreSkills.
- Durable upstream request: FlowGate should register `ctx.skills` provider or declare bundled root; record issue link/adaptation; not claimed as upstream behaviour.
- **Gate:** live catalog + receipts proven in clean room; governed profile after WP-04 restart matches; before/after pinned live catalog recorded.

### WP-03a — Knowledge-graph claim-gate mechanism + F-FLOWGATE-GRAPH-01 fix (no closure dependency)

**Schema/design first**, reviewed under repo plan review and owner O-6/D-GOV-07 approval. Implementation in `lib/governance-graph.js`, `scripts/governance-graph.mjs`, `settings/governance-graph.json`, a deterministic `scripts/onboarding-claims-check.mjs` (name to finalize in schema review), tests; repo code goes through repo review gates; graph remains derived/keyless/read-only.

1. **Ingest:** `ONBOARDING` source reads `onboarding-claims.json`, `onboarding-claim-results` (derived from checker), `evidence/MANIFEST.json`, and owner decision file + `.review` results; no writes to `.flowgate`.
2. **Nodes/edges:** `OnboardingClaim` (id, text, tier=must, site refs, status baseline), `OnboardingStep` (id, title, claims), `OnboardingGateResult` (claimId, gateId, outcome pass/fail/excepted/not-applicable, checkedAt, inputDigests, evidenceRefs, reason); edges `STEP_HAS_CLAIM`, `CLAIM_CITED_BY`, `CLAIM_GATED_BY`, `CLAIM_VERIFIED_BY`, `CLAIM_RESULT`. Every claim node exists separately; no group-level result.
3. **Deterministic checks** (final names in schema review): `onboarding.claims-loaded`; `onboarding.claim-sites`; `onboarding.claim-gates`; `onboarding.claim-results`; `onboarding.profile-topology`; `onboarding.cli-isolation`; `onboarding.install-composition`; `onboarding.local-validation`; `onboarding.verify-host`; `onboarding.build-identity`; `onboarding.skills`; `onboarding.init-gate`; `onboarding.project-context`; `onboarding.change-evidence` (per-claim probes C18–C22); `onboarding.repair-drill`; `onboarding.recovery-drill`; `onboarding.rollback-drill`; `onboarding.ledger-hmac`; `onboarding.boundary`; `onboarding.review`; `graph.evidence-refs` (enhanced). Each check maps explicitly to claim IDs; every claim must have ≥1 deterministic binding or explicit exception.
4. **Onboarding verdict & parity semantics (R-05):** Structural builder errors remain fail-closed and retain prior DB. Onboarding results are NOT structural errors: checker always writes `evidence/claim-gate-results.json`; builder ingests it and computes `onboarding.verdict` = `pass` (all 32 current results pass) | `pass-with-owner-exceptions` (all non-excepted pass; exceptions have valid owner decision digest; never labelled pass) | `fail` (any missing/stale/failed must-have or invalid exception). The DB is written and inspectable for all three; `parity` exits non-zero on `fail` and prints failing claim IDs/reasons; gaps cannot represent a must-have failure. WP-03a's gate is mechanism correctness (negative tests), not closure; current real evidence is expected to yield `fail` until WP-01/04/05 run.
5. **F-FLOWGATE-GRAPH-01 fix (R-11):** static FlowGate refs use FlowGate root relative to sources root (`../src/dsh-flowgate/README.en.md`, `../src/dsh-flowgate/src/core/...`); `graph.evidence-refs` resolves by prefix: `governance/`→sources root; `../src/dsh-flowgate/...`→FlowGate root; `docs/`, `research/`, `.review/`, `.flowgate/`→repo root; storage-backed (`aios_containers.json`→storagesRoot, `container-artifacts.jsonl`→settings containerArtifacts); anchors stripped/validated (`#checkId`, `#seq=`, etc.). Preflight inventory counts by base (reviewer's read: 1,294 governance, 84 docs, 61 `.flowgate`, 54 `.review`, 24 research, 38 storage-backed; FlowGate 188 static nodes/216 edges). A base that cannot resolve fails the check; a missing anchor is validated where the source supports it, else recorded as anchor-not-verifiable rather than silently passing. Negative test seeds one unresolved ref and proves build/parity fails. **Do not edit research.md** to update citations; record the new mapping in WP-03 evidence/decision.
6. **Claim-site resolver (R-17):** README/dev-loop/etc.→pinned FlowGate root; `pinned:...`→pinned source root; `DSH ...`→pinned runtime docs/packages; `docs/03-...`→pinned root; owner-reset C29–C31→`evidence/owner-direction-2026-12-31.md` (verbatim owner message record, owner direction class, T-914 delegation reference, digest); verify line ranges exist. Positive/negative tests.
7. **Trust/freshness/negative tests (R-06):** as §3.3. Tests must include: hand-written passing evidence without raw artifact/digest → fails; forged status/pass; stale receipt/evidence; missing binding; group-member failure (each group); unresolved evidence ref; exception without valid owner decision/digest; onboarding `fail` exits parity non-zero while DB/results remain inspectable; research hash unchanged. Independent verifier re-runs checker/rebuild.
8. **C26 route (O-8):** owner `/flow doctor` (or reviewed owner-run keyed verifier) evidence recorded as `onboarding.ledger-hmac`; if owner declines exception; every other ledger observation stays `observed-unverified`/`hmac_verified=0`.
- **Gate:** schema/design approved; checks/negative tests pass; F-GRAPH-01 fixed and verified; unfixed/unbound claim fails parity; graph remains keyless/read-only; WP-03a done even while real onboarding verdict is `fail` (expected). **No closure claimed here.**

### WP-04 — AIOS governed profile and project remediation (owner/ops; no full change required)

- After O-3 disposition, WP-01 GREEN verified build, WP-02 skill proof, WP-03a mechanism approved:
  1. Owner/ops records backup and stops/restarts pinned `aios-base` host using exact approved command/env (pinned home `DSH_HOME`, pinned CLI direct `node.exe`+`bin.js` or approved wrapper; never agent restart). Owner-approved profile patch: skills `bundledSkillDir` + ledger key path preserved; backup `cordis.yml`/patches before; record before/after hashes.
  2. Verify restarted host: new session bound to `C:\Apps\ai-os-desktop-2027` (root check, no misbinding); `--dump-config` on backed-up copy shows `dsh-flowgate` + `preset-flowgate*`; live skill catalog lists 15 `flow-*`; A-001 state/ledger/session/lease unchanged; record timings/session ids; daily key absent.
  3. Owner fills `.flowgate/project.md` (modules/conventions/forbidden/reusable/commands; no placeholders); owner O-8 keyed verification via `/flow doctor`; record raw redacted output.
  4. A-001 disposition result recorded; no second full change unless O-2 expands. No hand edits to `.flowgate`.
- **Gate:** governed host restarted and verified with skills catalog; project.md complete; A-001 disposed; C26 result recorded; claim evidence for governed assets.
- **Evidence:** `evidence/aios/` (restart log redacted, dump-config copy, catalog/receipts, project.md before/after owner attest, doctor outputs).

### WP-05 — Operational drills (clean-room)

- Repair lane and recovery/rollback drills are executed in WP-01 clean-room per §5.3; this WP records/validates the drill evidence against claims C23–C25/C27 and rollback; no safe-mode/observe on AIOS. If WP-01 already ran them, WP-05 is the independent evidence check/closure; otherwise run here before closure. No `--remove`; use exact `host:recover` CLI.
- **Gate:** drill evidence passes checks; recovery.log present; enforce restored; no sentinel left; rollback restored prior tgz and re-verified; `/flow repair` output recorded.

### WP-06 — Closure, independent verification, owner sign-off

- After WP-01/04/05 evidence: run checker; rebuild graph (new build id/digest); `parity`/`status` must show onboarding verdict; independent verifier `onboarding-independent-verifier` re-runs checker/rebuild, replays/inspects raw artifacts, records verdict `review/independent-verification.md` (or similar); owner records closure acceptance via owner decision file/Watchdog. If any must-have missing/stale/failed, onboarding verdict `fail`/`pass-with-owner-exceptions`; closure is accepted only by owner and never labelled plain `pass` if exceptions exist.
- **C31 review route (R-19):** before execution, record plan review: this revised plan must receive independent re-review; if pass, record repo plan-review `GateResult` in `.review/` + `review-ledger.jsonl` (preflight confirmed tooling) and Watchdog plan artifact + owner approval. If repo gate cannot represent this plan, owner records that fact in O-6; C31 check requires Watchdog artifact id + owner decision digest, with explicit "graph cannot verify Watchdog directly" limitation. No execution until all three (independent review pass, repo gate result or recorded owner exception, owner approval).
- **Gate:** onboarding claim results all pass (or owner-accepted exceptions distinct); independent verification; owner acceptance; graph parity semantics correct; no execution claims beyond evidence.

---

## 5. Claim gates, probes and step crosswalk

### 5.1 Claim → gate backing (all 32 must-have; no advisory downgrade)

Group rows below are readability only; every claim ID emits its own result. Full gate names finalized in WP-03a schema review. Static FlowGate GateChecks/Gates alone never suffice until live results are ingested.

| Claim(s) | Claim (short) | Gate binding / evidence |
|---|---|---|
| C01–C04 | Isolation, roles, rollback assets | `onboarding.profile-topology` + rollback manifest/restore evidence; O-1/O-7 owner decisions; C04 verify:host before dogfood upgrade + previous-known-good assets |
| C05–C06 | Pinned CLI, isolated DSH_HOME/key | `onboarding.cli-isolation` (clean-home direct bin.js, USERPROFILE/ledgerKeyPath, daily-key before/after assertions, no key content read) |
| C07–C10 | Create template, install by role, dump-config, version | `onboarding.install-composition` (profile/manifests, clean install, backed-up dump-config with `flowgate` matches + `dsh-flowgate`/`preset-flowgate*`, engines/runtime) |
| C11 | Real-host gate before pack/dogfood | `onboarding.verify-host` (O-4 approved invocation; exit 0; ≥2/target 3 sessions; no lossless errors; sanitized raw log; build hashes; prior backup) |
| C12 | Local validation boundary | `onboarding.local-validation` (npm equivalent lint/test/build/verify:package/client/compat/uninstall on recorded build, exact commands/exit/results) + `onboarding.boundary` for author-side numbers; no local inheritance; O-7 narrowing only if owner decides |
| C13 | Dogfood pack/backup/install/restart/rollback | `onboarding.dogfood-loop` (pack after GREEN; tgz+embedded hashes; backup manifest ≥2 tgz; clean-room dogfood profile; restart; /flow doctor; rollback restore/re-verify) |
| C14 | Gating only when initialized | existing `flowgate.live-state` + clean-room init evidence |
| C15 | Uninitialized not gated; Enable = init | `onboarding.init-gate` raw uninitialized probe then init |
| C16 | Owner fills project.md | `onboarding.project-context` placeholder scan + owner completion attest/digest |
| C17 | Roadmap/GR from zero | Clean-room from-zero roadmap/project-clarify/GR owner approval/C0 evidence; AIOS existing project per O-7 (no retroactive GR) |
| C18–C22 | Change/gates/freeze/receipts/delivery | `onboarding.change-evidence` per-claim probes (§5.3): C18 R-NO-CHANGE raw denial; C19 full route+owner gates+static no-agent-approval check; C20 stage/freeze tamper probe; C21 receipts+freshness mutation+full suite; C22 G6/archive/report/local bare remote no-push-before-G6 |
| C23 | Repair lane | `onboarding.repair-drill`: clean git baseline, `flow_fix_start`, active-change rejection, RED/GREEN receipts, fix artifacts, full regression, scope, ledger `repair.*` |
| C24–C25, C27 | Recovery/safe-mode/doctor/repair | `onboarding.recovery-drill`: exact `host:recover` status/safe-mode/clear with clean `--dsh-home`, restart, `/flow doctor`, fix, verify:host, `/flow repair`, recovery.log, enforce restored, no sentinel; no `--remove` |
| C26 | Ledger HMAC/locked mode | `onboarding.ledger-hmac`: owner-run `/flow doctor` keyed verification (or reviewed keyed verifier) raw redacted output `{verified, headSeq, failures}`; owner decline → explicit exception; all other ledger observations labelled unverified |
| C28 | Upstream feature status | `onboarding.boundary`: author-side numbers recorded separately; no local claim uses them; local build/validation recorded separately; O-7 |
| C29 | Author runbook/read README/cite steps | `onboarding.authority-read` (source hashes/full-read log/citations) + reviewer check |
| C30 | Claims sites followed through graph as gates | `onboarding.claim-sites` + `claim-gates` + `claim-results` + onboarding verdict; independent verifier re-run/negative tests; not self-satisfied by mere existence |
| C31 | Plan independently reviewed | `onboarding.review`: Watchdog independent review artifact + repo plan-review `GateResult` (or recorded owner exception per O-6) + owner approval |
| C32 | 15 skills available; G1/G3 receipts | `onboarding.skills` (live catalog raw output + package/profile inventory) + FlowGate `g1.coreSkills`/`g3.coreSkills` live receipts; WP-02 |

**Claim tiers (R-10):** all 32 are **must-have**. No advisory list. An owner may approve an exception for a specific claim only via the owner-decision file (O-ID or exception ID, rationale, decision digest); the claim result is `excepted` (distinct from `pass`), onboarding verdict becomes `pass-with-owner-exceptions`; it is never counted as pass or shown as pass. No group result; every claim ID separate.

### 5.2 19-step → WP → evidence → claims crosswalk (R-09)

| Step | WP | Evidence artifact (clean-room unless noted) | Claims |
|---|---|---|---|
| 01 Read README/runbook, topology | WP-00 | research.md (pinned), owner O-1/O-7 record | C01–C03, C29 |
| 02 Host/runtime compatibility | WP-01 | baseline toolchain/profile manifest, `compatibility` evidence | C05, C10 |
| 03 Create isolated profile from web | WP-01 | clean profile tree/create log | C07 |
| 04 Install by role | WP-01 | clean install (`add -w link:`/tgz), profile manifest | C08 |
| 05 Confirm composition (`--dump-config`) | WP-01 | backed-up dump-config log, `flowgate` matches + plugin/preset lines | C09 |
| 06 Start host | WP-01 | clean host start/health log | C06, C09 |
| 07 `verify:host` before pack | WP-01 | verify-host sanitized log/json, build hashes, sessions | C11 |
| 08 Dogfood pack/backup/restart/rollback | WP-01 | backup manifest, pack log/tgz hashes, dogfood profile, rollback drill | C04, C13 |
| 09 Project init (Enable//flow init) | WP-01 | uninitialized probe, init log, `.flowgate` snapshot | C14, C15 |
| 10 Owner fills project.md | WP-01 (clean), WP-04 (AIOS) | owner completion attest/digest, placeholder scan | C16 |
| 11 From-zero roadmap/GR/C0 | WP-01 | project-clarify/roadmap/GR, C0 change | C17 |
| 12 First change + auto route | WP-01 | change status/ledger, route=full evidence | C18 |
| 13 Walk S0→S6 gates | WP-01 | raw owner approvals/cards, status/ledger, archived change | C19, C20 |
| 14 Evidence receipts/freshness/S5 | WP-01 | receipts, mutation/stale test, full-suite-vs-baseline | C21 |
| 15 Delivery G6/report/spec/archive | WP-01 | archive/report/retro/metrics, local remote push test | C22 |
| 16 Repair lane | WP-01/05 | fixes/<FIX-id>.json, fixes/index.md, receipts, ledger repair.*, active-change rejection | C23 |
| 17 Self-rescue/recovery | WP-01/05 | host-recover CLI logs, recovery.log, /flow doctor, /flow repair, verify-host re-run | C24, C25, C27 |
| 18 Release/verification boundary | WP-01/06 | boundary record, local validation results, no author-number inheritance | C12, C28 |
| 19 Built-in skills + G1/G3 receipts | WP-01/02/04 | live catalog output, skill.loaded/skillReceipts, g1/g3 coreSkills | C32 |
| Owner reset claims | WP-06 | owner-direction evidence; graph mechanism/verification; review artifacts | C29–C31 |

### 5.3 Deterministic probes for C18–C27 and rollback (R-13)

Each probe records raw output + sanitized evidence digest; pass/fail rule is machine-checked; negative probe required where listed.

| Claim | Probe / command (clean-room, full route) | Required raw artifacts | Pass rule / negative probe |
|---|---|---|---|
| C18 | Before creating change, attempt unplanned write/probe file; then create change via `flow_new_change` | Raw tool denial output; file-absence check; ledger seq/events; change status | Denial returned; file absent; no mutation before change; record gap `aios.guard-denials-unpersisted` (raw tool result is required evidence, not only persistence) |
| C19 | `route: full`; owner approves G1/G3/G6 via cards/commands; inspect registered FlowGate tools | Raw owner approval actions/status/ledger `gate.approved`; tool list showing no agent approve/override/lower-level tool | All three human gates wait for owner then pass; no agent approval path; negative: agent cannot approve (tool absent/gate pending) |
| C20 | Attempt source write in S1/S3; after G3 freeze, tamper a frozen artifact and run gate/doctor | Raw denial output; frozen hash before/after; gate/doctor failure; restore/clear evidence | Stage writes denied; frozen tamper detected (`R-FROZEN-ARTIFACT`/gate failure); restore passes |
| C21 | `flow_verify` GREEN receipt; mutate an input; re-run relevant check/receipt; verify full suite vs baseline | Receipt JSON with input hashes; input hash before/after; stale/rejected result; full suite/baseline output | Receipt fresh only before mutation; after mutation stale/rejected; fresh receipt after re-verify; full suite passes vs baseline |
| C22 | Local bare remote in clean repo; attempt push before G6; complete G6; owner-triggered push after | Push attempt denial/remote refs; G6 approval; archive/report/spec merge/retro/metrics list; push output | No remote ref before G6; G6 precedes push; archive/report/spec/retro/metrics exist; no network remote |
| C23 | Known bug clean baseline; `flow_fix_start`; RED→fix→GREEN→full regression; active-change rejection probe | Fix record `.flowgate/fixes/<FIX-id>.json`, `fixes/index.md`, ledger `repair.*`, RED/GREEN receipts, `git status --untracked-files=all`, active-change rejection output | All artifacts exist; scope clean; negative active-change rejected with suggested lane; no hand edits |
| C24–C25, C27 | `node scripts/host-recover.mjs --status --dsh-home <CLEAN_HOME>`; `--safe-mode --reason "<symptom>" --dsh-home <CLEAN_HOME>`; restart clean host; `/flow doctor`; fix; verify:host GREEN; `--clear --dsh-home <CLEAN_HOME>`; restart; `/flow doctor`; `/flow repair` | CLI outputs, `<CLEAN_HOME>/flowgate/recovery.log`, sentinel before/after absence, `/flow doctor` before/after, `/flow repair` output, redacted host logs/new session | Safe mode shows takeover off/skipped; fix+verify:host pass; clear restores enforce; no sentinel; `.flowgate`/ledger preserved; `/flow repair` output recorded; no `--remove`; negative: normal state has no sentinel |
| Rollback | Restore previous known-good tgz from `CLEAN_HOME/flowgate-backups/` + `MANIFEST.md`; restart; new session; re-install verified build | Manifest (≥2 tgz+commit shas), tgz hashes, install log, restart log, new-session result, re-installed build hashes | Prior tgz restores, host boots/new session OK; verified build restored afterward; no upgrade without backup |
| C26 | Owner `/flow doctor` in authorized governed session (or reviewed owner-run keyed verifier) | Raw redacted doctor output `{verified, headSeq, failures}`, actor/time, key path existence only | `verified: true` for recorded head seq; key content never read; if owner declines, explicit O-8 exception |
| C32 | In governed clean profile, live catalog listing + call `skill({name:"flow-clarify"})`/`flow-plan`; run G1/G3 | Sanitized raw catalog/tool output, `skill.loaded`/`skillReceipts`, g1/g3 coreSkills results | All 15 listed; receipts present; g1/g3 coreSkills pass; negative: before patch catalog lacks flow-* |

---

## 6. Clean-room fixture and AIOS change definition (R-09)

- **Clean-room fixture:** fresh directory `CLEAN_HOME/workspace/onboarding-fixture` copied from pinned `examples/ts-todo-api` or another small owner-approved zero-state project; `git init` and baseline commit; test command recorded; no pre-existing `.flowgate`. **From-zero path:** project-clarify → roadmap → C0 first change → GR owner approval, then change C-001.
- **Clean-room change C-001:** one small representative feature in the fixture (candidate: add a `priority` field/filter to the todo API with tests; exact content confirmed in WP-00 fixture manifest; no product-scope claims beyond the drill); `route: full`; complexity/risk set honestly; human G1/G3/G6 by owner; acceptance scenarios and verify command recorded.
- **Repair fixture:** a known bug in the fixture (or a sibling copy) with clean git baseline; separate from C-001; active-change rejection tested during an active change before repair.
- **AIOS first change:** **not part of onboarding closure** under O-2; follow-up task after onboarding accepted. WP-04 only remediates governed host/project state (A-001 disposition, project.md, skills patch/restart, O-8) and does not create a second full change. If owner expands O-2 to include an AIOS change, define its content/route/verify command/owner approvals in an O-2 amendment before it starts.
- **Owner UI/command route:** owner performs Enable card and G1/G3/G6/GR approvals in the clean-room host's UI or via human-only `/flow` commands/cards; lead records timestamps/session/state and redacted screenshots or raw status/ledger where available; no agent presses approval.
- **Review gate route:** plan review = independent Watchdog artifact + repo plan-review GateResult in `.review/`/`review-ledger.jsonl` (or O-6 recorded exception), per O-6/R-19.

---

## 7. Evidence contract and file layout

```text
docs/audits/aios-flowgate-onboarding-2026-12-31/
  research.md, onboarding-claims.json        (T-914 pinned; not edited)
  plan.md                                    (this revision)
  review/independent-review.md               (R1 review; preserved)
  review/independent-review-r2.md            (re-review of this revision; pending)
  review/independent-verification.md         (WP-06 verifier)
  adapters/smoke-host-windows.mjs            (reviewed w1 adapter; diff vs pinned commit recorded)
  scripts/onboarding-claims-check.mjs        (or final schema-approved name)
  scripts/sanitize-evidence.mjs              (redaction + manifest)
  evidence/
    baseline.json, preflight.md
    owner-direction-2026-12-31.md            (C29–C31 source class; owner message record)
    clean-room/
      profile-create.txt, dump-config-redacted.txt
      build-provenance.json                  (toolchain, lib hashes, tgz+embedded hashes, installed hashes)
      local-validation/                       (lint/test/build/verify:* raw sanitized outputs + results)
      verify-host.log.redacted, verify-host.json
      skill-catalog.json, skill-receipts.json
      dogfood-loop.md, rollback-drill.md, flowgate-backups/MANIFEST.md
      change-C-001/                           (status snapshots, gate approvals, receipts, archive)
      repair-drill/, recovery-drill/ (recovery.log, doctor/repair outputs)
    aios/                                     (restart log, project.md attest, /flow doctor O-8, dump copy)
    claim-gate-results.json                   (per-claim: claimId, gateId, outcome, checkedAt, inputDigests, evidenceRefs, reason, rawRefs)
    MANIFEST.json                             (sha256 of every evidence file; sanitizer version/actor)
    graph-build.json                          (build id, digest, parity/status output, onboarding.verdict)
```

**Redaction (R-18):** every raw log/output passes `sanitize-evidence.mjs` before storage: replace `token=…`, `dsh-auth-…` cookie values, `Authorization` headers, API-key-like values with `<redacted>`/hash; strip absolute host paths (use symbolic home/repo paths); never store unredacted host logs or key content. Manifest lists sha256 for every evidence file; claim results reference manifest digests. A raw artifact missing from the manifest or with mismatched digest fails the checker. Reproducible command/actor/UTC/exit/hashes recorded for each evidence; reviewer/verifier replay via manifests.

---

## 8. Risks, controls, rollback and stop conditions (R-22)

| Risk/failure | Control | Stop / rollback |
|---|---|---|
| `smoke-host` Windows spawn (`DSH` `.cmd` EINVAL), pnpm root-add needs `-w`, missing source `.flowgate` | O-4 w1 adapter diff reviewed; spawn `node.exe`+`bin.js`; `add -w` or approved equivalent; clean initialized `.flowgate`; preflight `--help`/dry checks | Stop before gate if adapter/preflight fails; no bypass via verify:compat/boot |
| Daily ledger key leak / `HOME` ignored on Windows | Clean `DSH_HOME` direct bin.js; `USERPROFILE`+`HOME` clean; `ledgerKeyPath` clean; before/after daily `~/.dsh/flowgate` assertions; key content unread | If daily path changes/appears: stop, owner/security cleanup; do not proceed |
| `--dump-config` writes `cordis.yml` | WP-00 strictly read-only; row ids from `dsh-base` patch; dump-config only on backed-up disposable/clean profile with diff | Backup restore; no unreviewed profile mutation |
| verify:host RED / pack before gate / rollback missing | Strict order build→validate→verify:host→pack; backup manifest before dogfood; no "blocked rollback" upgrade | RED/unrun ⇒ no pack/install; restore prior tgz; owner decision |
| pnpm/npm & build hash mismatch | O-4 approved commands; scratch build provenance; verified build = exact lib hash set; re-install if rebuild differs; author numbers author-side | Stop if installed/dogfood/consumer libs ≠ verified set; owner decision |
| R-BUDGET/RK pending or budget pressure | Never edit budgets/override; stop on `R-BUDGET`/risk pending; owner decides via authorized route; any budget change out of scope/BCC v1 | Wait at owner gate; no bypass |
| A-001 lease/host restart conflict | O-3 disposition first; owner/ops backup+stop/restart pinned host only after A-001 disposed; new session bound to repo; A-001 state untouched; agents never restart | If A-001 state changes unexpectedly, stop and report |
| A-001 live session/one-main-session limit | WP-04 owner/ops sequence: stop host, dispose via owner route, restart, new session; record timings | Stop if binding/session root wrong; do not run concurrent session |
| Skills patch breaks boot/composition | Clean-room first; owner-approved minimal patch; backup/diff/rollback; `--dump-config`/boot checks; no node_modules edit | Revert patch; record; upstream route |
| Paper gates / forged evidence | Trust model §3.3; per-claim results; recompute; raw artifacts+manifest; freshness; negative tests; independent verifier re-run | Fail parity; block closure; fix check/evidence |
| Graph evidence-ref resolver breaks legitimate refs | Per-prefix resolver; preflight counts (governance/docs/.flowgate/.review/research/storage + FlowGate); negative test; research unchanged | Roll back builder change; keep old DB; rebuild after fix |
| Graph closure/parity semantics wrong | Separate onboarding verdict; must-have/missing/failed never gap; DB preserved; parity non-zero; tests | Fail gate; fix mechanism; no closure |
| C26 keyed HMAC blocked/declined | O-8 route; owner-run `/flow doctor`/reviewed verifier; explicit exception distinct | If declined, exception not pass; owner decides closure |
| Research/base hash accidentally edited | Pin hashes; no research edit; new mapping in WP-03; re-pin only owner-approved+re-review | Stop; restore pinned research; re-review |
| Owner availability / clean-room git baseline / owner UI route | WP-00 schedule owner windows; fixture git init/commit; owner uses UI/commands; record | Wait at gate; no agent approval |
| Secrets in evidence | Sanitizer + manifest; never key content; redact tokens/cookies/auth headers/paths | Stop, remove leaked content via security route, incident record |
| Concurrent agents/host state | Clean-room isolation; read-only baseline; coordinate via board/tasks; derived graph only | Re-baseline and report drift; don't overwrite others' profiles/state |

**Rollback:** profile/config changes backed up before apply (exact diff/rollback); dogfood/consumer restores prior known-good tgz from manifest; graph DB derived/rebuildable; code changes via reviewed revert; research/claims/plan inputs never edited; `.flowgate/` data never deleted. **No execution while review verdict is not pass or owner approval is absent.**

---

## 9. Definition of done (owner acceptance)

- [ ] O-1..O-8 recorded in owner-decision file; scope O-2 confirmed (one clean-room full change + AIOS readiness, no second full change unless amended).
- [ ] WP-01: clean-room profile created/isolation proven; build+local validation recorded; approved Windows adapter `verify:host` GREEN on exact verified build **before pack**; skills exposed and live catalog+receipts proven; dogfood backup/install/restart/rollback evidenced; from-zero roadmap/GR/C0; full-route change S0→S6 archived; repair/recovery/rollback drills evidenced; daily-key isolation asserted.
- [ ] WP-04: A-001 disposition recorded; governed host restarted by owner/ops with skills catalog proven; `project.md` complete; O-8 keyed verification or explicit exception recorded; A-001/ledger untouched.
- [ ] WP-03a/06: mechanism approved/implemented with all negative tests passing; F-GRAPH-01 fixed with multi-root existence check, new build id/digest; all 32 claims have per-claim results (pass or owner-approved `excepted`, never pass); onboarding verdict `pass` (or `pass-with-owner-exceptions` only if owner explicitly accepts closure); parity exits non-zero on fail and is inspectable; independent verifier re-ran checker/rebuild; C31 review artifacts complete; owner accepts.
- [ ] No must-have claim GAP/NOT CHECKED/failed unless owner-approved exception distinct from pass; gaps not used to hide must-have failures.

---

## 10. Independent re-review requirement (before execution)

A separate reviewer (not the researcher, plan author, or any executor) must review this revision against the research/claims/author README/runbook and specifically confirm each R-01..R-22 finding is resolved or explicitly owner-disposed. Required checks: author order/verify:host→pack/backup; clean-room isolation/key rules; complete Q→O map and owner-decision verifiability; all 32 must-have per-claim deterministic gates/trust/freshness/negative tests; graph mechanism/verdict semantics/F-GRAPH-01 resolver/research unchanged; one full change + 19-step crosswalk/fixtures/routes; C26 route; build identity; governed host restart; evidence redaction/manifest; definite C31 route; risks/owners/stops. Reviewer records `review/independent-review-r2.md` + Watchdog plan artifact; verdict must be **pass** before execution (any blocking finding requires revision and re-review). Owner approval follows. **Review status: PENDING.**
