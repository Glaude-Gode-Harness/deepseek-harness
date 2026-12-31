# FlowGate onboarding artifact — runbook, dependencies and repo pins

**Recorded:** 2026-12-31 (UTC) · **Branch:** `feature/flowgate-onboarding-2026-12-31` · **Research + pinned-repo commit:** `13b99025` · **Status:** setup executed on the isolated pinned DSH 0.2.1-rc.5 host; a fresh test project was initialized through `/flow init`; **21 `flow_*` tools are registered** in that host. Owner acceptance and independent review are pending. No gate approval, delivery, or model-driven tool use is claimed.

**Authority.** Owner directions on 2026-12-31: (1) install the FlowGate tools; (2) move the pinned repository into its own folder and run `/flow init` plus the test project on this repo; (3) move the research work into a feature-branch commit, move the pinned repo, run the proper setup and confirm it; (4) after the onboarding artifact was requested: "ok go ahead. It will review everything and recommend the gates so just continue." This artifact is the written execution record, with its evidence, for that review.

**Companion records.**
- Setup execution + raw evidence: [aios-flowgate-setup-2026-12-31/README.md](../aios-flowgate-setup-2026-12-31/README.md)
- Onboarding research and claims: [research.md](research.md), [onboarding-claims.json](onboarding-claims.json)
- Earlier remediation plan (not executed as written; two independent reviews returned `changes`): [plan.md](plan.md), [review/independent-review.md](review/independent-review.md), [review/independent-review-r2.md](review/independent-review-r2.md)
- Subsystem runbook requirements: [aios-dsh-subsystems-runbook-2026-12-31/README.md](../aios-dsh-subsystems-runbook-2026-12-31/README.md)
- Owner-supplied FlowGate Setup Runbook (RB-0…RB-8): [owner-provided-flowgate-setup-runbook.md](../aios-dsh-subsystems-runbook-2026-12-31/owner-provided-flowgate-setup-runbook.md)

---

## 1. Repo pins

Local copies are committed on the feature branch under [`references/`](../../../references/README.md), each in its own folder with a `PIN.json` (origin, commit, tree hash, version, license, snapshot scope).

| Pinned folder | Repository | Commit | Tree | Version | Snapshot scope |
|---|---|---|---|---|---|
| [`references/deepseek-harness/`](../../../references/deepseek-harness/PIN.json) | `deepseek-ai/deepseek-harness` | `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` | `432f09ce4b1e2da2c51a6e1c567bf2046d992018` | `0.4.0-rc.1` | Full working tree without `.git` (26,562 files, 190.0 MB) |
| [`references/deepseek-harness-0.2.1/`](../../../references/deepseek-harness-0.2.1/PIN.json) | `deepseek-ai/deepseek-harness` | `b830ec950faba0a46dda564be3e2d854afed94f1` (tag `dsh-v0.2.1-rc.5`) | `83b5907ce7d490eaafc7f5acadb81876b25bb77a` | `0.2.1-rc.5` | Sparse checkout: `docs/`, `website/`, root metadata (858 files, 24.5 MB); source packages not materialized offline |
| [`references/dsh-flowgate/`](../../../references/dsh-flowgate/PIN.json) | `ChthollyWn/dsh-flowgate` | `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` | `4bb4d93c3a9c8da4fa24e3f3f8605e585f6c06be` | `0.1.0` | Source, built `lib/`, docs, tests, scripts, 15 built-in skills; excludes `.git`, `node_modules`, `lib.tmp`, tarball (1,064 files, 31.4 MB) |

**Why two DeepSeek Harness commits.** `0.2.1-rc.5` is the owner-directed FlowGate base (`D-BASE-01`); its isolated runtime is what FlowGate actually runs on. `0.4.0-rc.1` (`a27af8b2`) is the daily AI OS Desktop runtime and the checkout used by the UI/grounding evidence. Both are recorded rather than collapsed into one.

**Other pins that remain authorities elsewhere:**
- **Container/Super Container GitHub pins** (live `aios_containers` records, unchanged): Super Container `cnt_d10984492467` pins 13 DeepSeek Harness files at `c66d0951286d8351e85186dc50d660ae2703ba4c`; child Container `cnt_ac9da952e2f2` pins 16 FlowGate files at `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`. See the [GitHub pin gate audit](../aios-container-github-pins-2026-12-31/README.md) and its `pins/` files.
- **Reference cache register:** [external-dependencies.json](../../../research/aios-plugin-distribution/external-dependencies.json), [reference-baseline-manifest.json](../../../research/aios-plugin-distribution/reference-baseline-manifest.json), [reference-source-pins.md](../../../research/aios-plugin-distribution/reference-source-pins.md). The canonical `deepseek-ai/deepseek-harness` reference pin in that cache is `da0d9842537f4ce472691d53ad9467eaa5a0b0a8`; it is a different, older reference pin and was not changed.
- **Main README:** [`README.md`](../../../README.md) now links the three `references/` folders and their `PIN.json` files.

**Local pin honesty boundary:** the committed `deepseek-harness` copy is a complete tree snapshot without `.git`; the `deepseek-harness-0.2.1` copy is docs/website only because the pinned home's checkout was sparse and the full source tree could not be fetched offline in this session. Container GitHub pins (which verify individual files at `c66d095`) are not replaced or re-verified by these snapshots.

---

## 2. Dependencies and environment

| Dependency / setting | Value | Evidence |
|---|---|---|
| Daily desktop runtime | DSH `0.4.0-rc.1`, `~/.dsh` / profile `desktop` | Outside FlowGate's `engines.dsh ">=0.2.1-rc.5 <0.3.0"`; not used for FlowGate |
| Pinned FlowGate runtime | `@deepseek-ai/dsh@0.2.1-rc.5` under `~/.dsh-pin-0.2.1/runtime`; launcher `dsh-pin.cmd` sets `DSH_HOME=~/.dsh-pin-0.2.1/home` | `dsh-pin.cmd --version` → `0.2.1-rc.5`; [host-startup.txt](../aios-flowgate-setup-2026-12-31/evidence/host-startup.txt) |
| Node / pnpm | Node `v24.6.0`; pnpm `9.15.9` | Shell versions; pnpm 9 requires `-w` on profile root add (earlier install record) |
| Pinned home / profile | `~/.dsh-pin-0.2.1/home`, profile `aios-base` | [aios-base-dump-config.txt](../aios-flowgate-setup-2026-12-31/evidence/aios-base-dump-config.txt) |
| FlowGate package | `dsh-flowgate@0.1.0` from `file:C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/dsh-flowgate-0.1.0.tgz` (sha256 `751616d0620ab4c3c94bdce29df7fc8f62c81cb837bd96b799563805b332e0e6`) | `home/profiles/aios-base/package.json`; dump-config shows `dsh-flowgate`, `preset-flowgate`, `flowgate` |
| Profile patch | `enabled: true`, `ledgerKeyPath: C:/Users/jason/.dsh-pin-0.2.1/home/flowgate/ledger.key`, `takeover: enforce` | `home/profiles/aios-base/cordis.patch.yml`; dump-config output |
| Bundles | `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `dsh-flowgate` | `home/profiles/aios-base/package.json` |
| FlowGate ledger key | Only at pinned-home `flowgate/ledger.key`; content never read or printed | Path visible in dump-config/doctor; daily `~/.dsh/flowgate` is separate and was not used by this run |
| Pinned host | `http://127.0.0.1:56880`, isolated pinned home/profile; background job `pwsh-3a2a2a2f3fc7443f` | [host-startup.txt](../aios-flowgate-setup-2026-12-31/evidence/host-startup.txt); unauthenticated `GET /` → 401; token is in ignored `relay/flowgate-host.log` and is not committed |
| Test project | `C:\Apps\ai-os-desktop-2027-flowgate-test` — detached git worktree of `feature/flowgate-onboarding-2026-12-31` at `13b99025`, outside the main repo tree | [test-project-flowgate-state.json](../aios-flowgate-setup-2026-12-31/evidence/test-project-flowgate-state.json) |
| Test project `.flowgate` | Created by `/flow init`: `config.yaml`, `project.md`, `README.md`, `.gitignore`, `state/ledger.jsonl` (seq 1 `flow.init`, root `C:/Apps/ai-os-desktop-2027-flowgate-test`, `2026-12-31T05:31:44-08:00`), plus empty `archive/ changes/ fixes/ incidents/ metrics/ rules/ specs/ worktrees/` | [test-project-flowgate-state.json](../aios-flowgate-setup-2026-12-31/evidence/test-project-flowgate-state.json); [flowgate-init.txt](../aios-flowgate-setup-2026-12-31/evidence/flowgate-init.txt) |
| Main repo `.flowgate` | A-001 analysis state; **changed during the first pinned-host bind** — ledger seq 35–41 appended (`session.attached`, `budget.exceeded` RK-4, `risk.approved`/`gate.approved` RK-4, `change.updated`) when the host auto-resumed the main-repo session. Stage still `S1`, G0 passed, no frozen artifacts. The clean test-project run did not change it further. | `git status` clean (`.flowgate` self-ignored); ledger now 41 entries; [ledger tail observed 2026-12-31] |
| Backups | `~/.dsh/backups/flowgate-test-project-2026-12-31/workspace.json` and `pinned-home-sessions/{sessions,projcache-sessions}` | Old pinned sessions preserved; workspace registry now lists only the test project |

**Windows implementation detail:** the pinned CLI is a `.cmd` wrapper. It was started from PowerShell directly (no Node spawn of `.cmd`). Earlier `verify:host` used a temporary Node shim for the documented smoke script; that artifact remains in the earlier remediation audit and is not re-claimed here.

---

## 3. Runbook compliance — owner-provided FlowGate Setup Runbook (RB-0…RB-8)

The owner supplied the runbook in chat on 2026-12-31; it is transcribed at [owner-provided-flowgate-setup-runbook.md](../aios-dsh-subsystems-runbook-2026-12-31/owner-provided-flowgate-setup-runbook.md). This is the execution record against it. Deviations are stated explicitly per RB-8.

| RB | Requirement | Result | Evidence / deviation |
|---|---|---|---|
| **RB-0** | Pin normative sources to specific commit SHAs | **Done for the sources used here** | DSH 0.2.1 docs/site pinned at `b830ec95` in `references/deepseek-harness-0.2.1`; FlowGate at `0ac2d48` in `references/dsh-flowgate`; DSH 0.4.0-rc.1 at `a27af8b2` in `references/deepseek-harness`. **Gap:** the 78 per-subsystem runbooks are not authored (0 authored; catalog only) |
| **RB-1** | Create isolated profile from `web`; no daily contamination | **Done earlier; reused and verified** | Pinned profiles `aios-base`, `flowgate-dev`, `flowgate-dogfood` under `~/.dsh-pin-0.2.1/home/profiles`; `aios-base` bundles base + web-app + dsh-flowgate; daily `~/.dsh` untouched |
| **RB-2** | Install FlowGate into the profile via plugin manager; published package normally, `link:` only in dev | **Done earlier; verified in profile** | `aios-base` uses `file:` tarball; `flowgate-dev` uses `link:` to pinned source; no hand-edited profile dependencies; `-w` workaround was required for pnpm 9 root add (recorded earlier) |
| **RB-3** | Confirm composition before starting (`--dump-config`) | **Pass** | `aios-base --dump-config` shows `dsh-flowgate` patched by `cordis.patch.yml`, `ledgerKeyPath`, `takeover: enforce`, `preset-flowgate`, `flowgate` presets — [aios-base-dump-config.txt](../aios-flowgate-setup-2026-12-31/evidence/aios-base-dump-config.txt). Earlier dumps for `flowgate-dev`/`flowgate-dogfood` are in the remediation audit |
| **RB-4** | Start the isolated host only | **Pass** | Pinned `aios-base` host on `127.0.0.1:56880`; startup line in [host-startup.txt](../aios-flowgate-setup-2026-12-31/evidence/host-startup.txt); unauthenticated `/` → 401; `/flow doctor` shows all 12 modules ✓ and host capabilities |
| **RB-5** | Initialize the project through the authorized seam (UI card or registered `/flow init`); never hand-write `project.md` | **Pass (command remote)** | `/flow init` executed on the test session through `POST /api/commands/execute` — the registered human-command remote FlowGate's UI bridge calls (`bridge.runCommand`). Before doctor: `初始化：否`; after: `初始化：是`; fresh `.flowgate` and signed `flow.init` seq 1 with root = test project. No file was hand-edited. **Deviation:** executed from the command remote instead of clicking the card |
| **RB-6** | Store credential references, never values; settings owned by seam | **Not exercised for model calls; no secret value handled** | Profile config contains only `ledgerKeyPath`/`takeover`; no API key or token written by this run. Pinned home has `.credentials.yaml` (not read); host startup reports 2 models listed, but no model turn was run |
| **RB-7** | Use safe-mode/recovery path, never delete logs or bypass persistence | **Not exercised** | Safe-mode not triggered; no recovery command run. Old pinned session logs were **moved to backup**, not deleted, and the host was restarted cleanly; this is session-store maintenance, not a recovery drill |
| **RB-8** | Record deviations with rule/base | **Done in this table** | See deviations below |

### Deviations (RB-8)

1. **Pinned runtime, not the daily desktop.** FlowGate declares `<0.3.0`; daily desktop is `0.4.0-rc.1`, so setup runs on the isolated pinned `0.2.1-rc.5` runtime/home. `flow_*` tools are therefore live in the pinned host at 56880, not in the daily Desktop session.
2. **`/flow init` through the command RPC, not a UI click.** This is the same registered human-command path (`commands/execute`) the FlowGate UI uses, executed after cookie auth. The command was not sent to a model.
3. **Test project in its own folder.** FlowGate resolves the project root by walking up from the session cwd to the nearest `.flowgate/config.yaml`. The first attempt used a worktree inside the main repo and resolved to the main repo's existing `.flowgate`; it was moved to `C:\Apps\ai-os-desktop-2027-flowgate-test`, outside the main tree, and the clean run initialized there.
4. **Pinned session store reset.** The pinned host auto-resumed old main-repo sessions on restart (including one that bound FlowGate's single main session to the main repo). After backing up the pinned `sessions` and `session_projcache/sessions` to `~/.dsh/backups/flowgate-test-project-2026-12-31/pinned-home-sessions/`, the host was restarted with an empty pinned session store and the workspace registry pointing only at the test project. The new session `session-7b8dec58-f7d1-4053-b935-1e80ae91bbf3` is the FlowGate main session; doctor no longer reports the multi-main-session degradation.
5. **DSH 0.2.1 full source not materialized.** `references/deepseek-harness-0.2.1` is a sparse docs/website snapshot; full source for 0.2.1 is represented by the pinned runtime's installed packages and the pinned docs. `references/deepseek-harness` carries the full `a27af8b2` tree.
6. **No model-driven tool invocation.** `/flow doctor` reports registration from the plugin runtime (`已注册 20/20 个工具` + `flow_dispatch_next`); no model turn was sent, so no tool-execution transcript is claimed.
7. **pnpm 9 `-w`.** Earlier profile installs required `-w` on `dsh plugin ... add`; recorded in D-BASE-04 and the earlier audit.

---

## 4. Live verification — what “done” means here

All outputs are in [`aios-flowgate-setup-2026-12-31/evidence/`](../aios-flowgate-setup-2026-12-31/evidence/).

1. **Tool registration — 21 tools.** `/flow doctor` after init reports:
   - `[tools] 已注册 20/20 个工具：flow_status、flow_new_change、flow_submit、flow_task_start、flow_task_done、flow_request_scope_change、flow_report_risk、flow_attach_evidence、flow_verify、flow_request_plan_change、flow_propose_rule、flow_investigate、flow_submit_analysis、flow_declare_rework、flow_fix_start、flow_fix_done、flow_fix_abort、flow_self_pause、flow_incident_close、flow_diff`
   - `[dispatch] 已注册 flow_dispatch_next`
   - Total **21** `flow_*` tools; see [tools-registered.json](../aios-flowgate-setup-2026-12-31/evidence/tools-registered.json) and [flowgate-doctor-after.txt](../aios-flowgate-setup-2026-12-31/evidence/flowgate-doctor-after.txt).
2. **Modules and capabilities.** All 12 modules ✓ (`session`, `guard`, `delegation`, `coverage`, `postcheck`, `compression`, `context`, `projection`, `gates`, `commands`, `tools`, `dispatch`); host capabilities include `工具注册表`, `单调守卫 ctx.tools.guard`, `tools/execute`, `tools/post-execute`, `命令注册 ctx.commands`, session projection; tool coverage self-check `已覆盖可写工具 7 个，未覆盖 0 个`; projection self-check passed (1083 B); presets `flowgate / flowgate-executor / flowgate-reviewer` declared.
3. **Fresh project initialization.** `before` doctor: root `C:\Apps\ai-os-desktop-2027-flowgate-test`, `初始化：否`; `init`: `FlowGate 已初始化。探测到 node 项目…`; `after` doctor: root same, `初始化：是`, ledger complete, config normal, engine normal, takeover enforce. Ledger seq 1 is `flow.init` with `root: "C:/Apps/ai-os-desktop-2027-flowgate-test"` at `2026-12-31T05:31:44-08:00`; project.md is the generated draft.
4. **Host alive.** `http://127.0.0.1:56880` responds 401 unauthenticated; background job `pwsh-3a2a2a2f3fc7443f` is running from the pinned `aios-base` profile. The tokenised URL is in ignored `relay/flowgate-host.log` and is not committed.
5. **Main repo git tree clean; `.flowgate` changed by the first host bind.** `git status` on the main repo is clean after the commits, and the fresh test project is separate. However the first pinned-host start (before the pinned session store was cleared) auto-resumed the main-repo session `session-c10f6407-c328-4e2f-8015-3f745da553a8` and appended ledger entries 35–41 to `.flowgate/state/ledger.jsonl`: `session.attached` (A-001), `budget.exceeded` (RK-4, used 1,373,497 / budget 200,000), `risk.approved` and `gate.approved` (RK-4), and `change.updated`. A-001 remains `S1`/active, G0 passed, no frozen artifacts. These entries are recorded in the plugin ledger; they were not a hand edit and are not claimed as an owner approval mediated by this run. The clean test-project run did not modify the main `.flowgate`.

---

## 5. Known gaps and limits (do not claim closed)

- **No model-driven turn yet.** The 21 tools are registered in the pinned host; no model was asked to call one, so `flow_status`/`flow_new_change` execution via model and guard enforcement are not evidenced here.
- **Daily Desktop still has no `flow_*` tools.** The active daily runtime is 0.4.0-rc.1 and outside FlowGate's engine range; the live FlowGate session is the pinned host. Making FlowGate available in the daily GUI requires a compatible harness/port, not a profile toggle.
- **Runbook coverage:** this artifact maps the owner-supplied RB-0…RB-8 FlowGate Setup Runbook and records evidence. The 78 subsystem runbooks from the catalog remain unauthored (0/78); this is not a full per-subsystem runbook set.
- **Pinned DSH 0.2.1 source is sparse** (docs + website). `references/deepseek-harness` is full at 0.4.0-rc.1; container GitHub pins remain at `c66d095` and were not re-verified by this run.
- **Not exercised:** change lifecycle (S0–S6), `flow_new_change`, human G1/G3/G6 gates, `flow_verify` receipts, repair lane, safe-mode/recovery, HMAC ledger verification by the keyless graph, `flow_dispatch_next` dispatch, model provider calls.
- **`project.md` is still a generated draft** (2 files read; npm test detected); owner review/refinement is still needed.
- **Old pinned sessions are in backup**, not in the active store; restoring them would require merging the backup `workspace.json`/`sessions` back into the pinned home.
- **Main A-001 ledger advanced to 41 entries.** The first bind auto-resumed the main-repo session and appended seq 35–41 (including RK-4 approval records). This is a side effect of the setup attempts and is recorded, not reverted; reverting plugin state by hand is not allowed. Owner/reviewer should treat A-001 as needing disposition before any governed work on the main repo.
- **A full-`--dump-config` / `verify:host` rerun was not performed after this slice**; earlier `verify:host` (pinned runtime, isolated temp home) passed 3/3 sessions. This run's evidence is the live pinned host, command RPC, dump-config and doctor output.

---

## 6. Gate review input (for the independent reviewer; none of these are approvals)

Suggested checks the reviewer may turn into gates:

1. **G-PIN** — `.dsh` repo pins exist in `references/` with `PIN.json` commit/tree/license and main README links; container pins unchanged.
2. **G-RB** — RB-0…RB-8 matrix has evidence or an explicit gap/deviation; no step claimed without a file.
3. **G-TOOLS** — `tools-registered.json` + doctor-after show 20 core + `flow_dispatch_next` = 21 registered in the pinned host.
4. **G-INIT** — fresh test-project `.flowgate` created by `/flow init`, not hand-written; `flow.init` ledger seq 1 root equals test project; before/after doctor confirms.
5. **G-BOUNDARY** — no claim that daily Desktop has FlowGate tools, no model turn claimed, no gate approved or delivery claimed.
6. **G-OWNER** — owner review/acceptance of this artifact and the test-project setup.

No gate result, approval, or ledger signature is asserted in this document.
