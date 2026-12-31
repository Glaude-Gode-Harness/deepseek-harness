# FlowGate setup execution — pinned DSH 0.2.1-rc.5 + fresh test project (2026-12-31)

**Status:** setup executed and verified live; owner/independent review pending. No gate approval, delivery, or model-driven tool use is claimed. Consolidated onboarding artifact: [aios-flowgate-onboarding-2026-12-31/ONBOARDING.md](../aios-flowgate-onboarding-2026-12-31/ONBOARDING.md).

**Branch:** `feature/flowgate-onboarding-2026-12-31` (base `d01ea2c`). **Research + pinned-repo commit:** `13b99025`. This setup record and the consolidated onboarding artifact are added in the follow-up commit on the same branch.

## 1. What this run did

1. **Feature branch + commit.** Created `feature/flowgate-onboarding-2026-12-31` and committed the accumulated research/implementation work and the pinned reference snapshots: 28,591 files, 4,243,665 insertions (`git show --stat 13b99025`). Working tree clean after commit. `relay/` scratch and local audit backups are ignored, not committed.
2. **Pinned repositories in their own folders.** Materialized under [`references/`](../../../references/README.md):
   - `references/deepseek-harness/` — full `deepseek-ai/deepseek-harness` working tree at `a27af8b2…` (`0.4.0-rc.1`), no `.git`;
   - `references/deepseek-harness-0.2.1/` — sparse docs/website checkout at `b830ec95…` (`dsh-v0.2.1-rc.5`);
   - `references/dsh-flowgate/` — `ChthollyWn/dsh-flowgate` source, built `lib/`, docs and skills at `0ac2d48…` (`0.1.0`), no `.git`/`node_modules`.
   Each has a `PIN.json`; the main README links them.
3. **Test project in its own folder.** `git worktree add --detach C:\Apps\ai-os-desktop-2027-flowgate-test feature/flowgate-onboarding-2026-12-31`. It is a checkout of the feature branch at `13b99025`, **outside** the main repo tree. A first worktree under `.agents/worktrees/flowgate-test-project` resolved FlowGate's project root to the main repo (the root resolver walks up to the nearest `.flowgate/config.yaml`); that worktree was removed and the test project was placed outside the main tree.
4. **Pinned host prepared.** Backed up the pinned workspace registry and pinned session store to `~/.dsh/backups/flowgate-test-project-2026-12-31/`; set the pinned `workspace.json` to list only `C:\Apps\ai-os-desktop-2027-flowgate-test` with no sessions; moved the previous pinned `sessions/` and `session_projcache/sessions/` into the backup (not deleted). This prevents auto-resumed main-repo sessions from binding FlowGate's single main session before the test session. **Observed side effect before this reset:** the first pinned-host start (with the old session store still present) auto-resumed main-repo session `session-c10f6407-c328-4e2f-8015-3f745da553a8` and appended `.flowgate` ledger seq 35–41 on the main repo (`session.attached`, `budget.exceeded` RK-4, `risk.approved`/`gate.approved` RK-4, `change.updated`). A-001 remains S1/active, G0 passed, no frozen artifacts. The clean test-project run did not change the main `.flowgate` further; the entries are recorded, not reverted (no hand edits).
5. **Host started.** `& 'C:\Users\jason\.dsh-pin-0.2.1\dsh-pin.cmd' --profile aios-base --no-open --host 127.0.0.1 --port 56880` from the main repo, pinned home `~/.dsh-pin-0.2.1/home`. Host ready; unauthenticated `/` → 401. Tokenised URL is in ignored `relay/flowgate-host.log`; not committed.
6. **Session + `/flow init` + `/flow doctor`.** Used `tools/flowgate-rpc-driver.mjs`: `GET /connect?token=…` → `dsh-auth` cookie; `POST /api/session/create` with `cwd = test project`; then `POST /api/commands/execute` for `/flow doctor` (before), `/flow init`, `/flow status`, `/flow doctor` (after). This is the same registered human-command remote FlowGate's UI bridge calls (`bridge.runCommand` → `ctx.remote.commands.execute`); nothing was sent to a model and no FlowGate state file was hand-written.
7. **Verified state.** Fresh `.flowgate/` in the test project: `config.yaml`, `project.md` draft, `README.md`, `.gitignore`, `state/ledger.jsonl` with seq 1 `flow.init` at `2026-12-31T05:31:44-08:00`, root `C:/Apps/ai-os-desktop-2027-flowgate-test`. Before doctor: `初始化：否`; after: `初始化：是`, root test project, ledger complete, config normal, all 12 modules ✓.
8. **Tool confirmation.** Doctor after reports `[tools] 已注册 20/20 个工具` and `[dispatch] 已注册 flow_dispatch_next` → **21 `flow_*` tools registered**. Full names in [evidence/tools-registered.json](evidence/tools-registered.json).

## 2. Evidence

Raw/derived outputs are in [`evidence/`](evidence/); hashes in [`evidence-hashes.json`](evidence-hashes.json). Token values are redacted; the FlowGate ledger MAC is omitted from the state snapshot.

| Evidence file | What it shows | SHA-256 |
|---|---|---|
| [aios-base-dump-config.txt](evidence/aios-base-dump-config.txt) | Composed `aios-base` profile: `dsh-flowgate` patched, `ledgerKeyPath`, `takeover: enforce`, `preset-flowgate`, `flowgate` presets | `d6e3f03261d73c9e8004a60f405bc3db256364667434973e2b933dc599516d34` |
| [host-startup.txt](evidence/host-startup.txt) | Pinned host ready on `127.0.0.1:56880` with token redacted; 2 models listed | `36730df04d5e99956904893a193ec19bd7453d1f7488d343e9387649bb071bd4` |
| [session.json](evidence/session.json) | Session `session-7b8dec58-f7d1-4053-b935-1e80ae91bbf3`, command sequence, transport | `1dbcab9913fdbe8fbcde7bb6683b34f48c6d36b70f13f9e6616fa1b3c6b2a51b` |
| [flowgate-doctor-before.txt](evidence/flowgate-doctor-before.txt) | Root test project, `初始化：否`, `flow_*` 20/20 + dispatch registered, modules ✓ | `490efc2a6b646b9e4816a5acc452d7306ca58ddabb47be2150a3ee4c0d430e07` |
| [flowgate-init.txt](evidence/flowgate-init.txt) | `/flow init` success: node project detected, `project.md` draft generated (2 files read), detected `npm test` | `549c40b75206275b170a876b98688fcf0ccce7bcd13c1b45c905f27b1b5c708d` |
| [flowgate-status.txt](evidence/flowgate-status.txt) | `/flow status` after init: no active change; next step is `flow_new_change` | `7399dc75d95192493790540a246eefc1f8a0f7c7991558e1edfefe39cf185868` |
| [flowgate-doctor-after.txt](evidence/flowgate-doctor-after.txt) | Root test project, `初始化：是`, ledger complete, all 12 modules ✓, 20/20 + `flow_dispatch_next` registered, projection self-check pass | `fafab52fdc13d20144cb5d568e04d829b20e3913100624c18edcda973b4f4baf` |
| [test-project-flowgate-state.json](evidence/test-project-flowgate-state.json) | Files, sizes and hashes created in the test `.flowgate`; ledger seq 1 with root; MAC omitted | `af8a884d9099d3cf21cb27f7104afc29549796f7c2547102248179aae86b8370` |
| [tools-registered.json](evidence/tools-registered.json) | 20 core `flow_*` tools + `flow_dispatch_next` = 21, with source excerpt from doctor | `cf8bd7865eb6147b8fb7a604312722ae9c7662a35f9edb11d5c950c70f8cc9bf` |

The RPC driver is preserved at [tools/flowgate-rpc-driver.mjs](tools/flowgate-rpc-driver.mjs) for reproduction. It reads the host URL/token from the ignored `relay/flowgate-host.log`, exchanges it for a cookie, creates a session in the test project, and executes `/flow doctor`, `/flow init`, `/flow status`, `/flow doctor` through the command remote.

## 3. Live state after the run

- **Host:** pinned `aios-base`, `http://127.0.0.1:56880`, background job `pwsh-3a2a2a2f3fc7443f`. Keep it running for the test project; do not confuse it with the daily Desktop GUI (`http://127.0.0.1:55417`, DSH 0.4.0-rc.1, no FlowGate tools).
- **Test project:** `C:\Apps\ai-os-desktop-2027-flowgate-test`, detached worktree of `feature/flowgate-onboarding-2026-12-31` at `13b99025`. It is not on a branch; the feature branch itself is checked out in the main repo.
- **Main repo:** on `feature/flowgate-onboarding-2026-12-31`; git tree clean; `relay/` and the audit `backups/` folder are ignored. `.flowgate/` A-001 is at **41 ledger entries** after the first-bind auto-resume described in step 4; stage S1/active, G0 passed, no frozen artifacts. It was not hand-edited and the clean test-project run did not change it further.
- **Pinned home:** workspace registry lists only the test project; previous pinned sessions are backed up at `~/.dsh/backups/flowgate-test-project-2026-12-31/`. Restore the old pinned sessions only deliberately.

## 4. Not done / limits

- **Daily Desktop has no FlowGate tools.** FlowGate requires DSH `<0.3.0`; daily Desktop is `0.4.0-rc.1`. Tools are live in the pinned host, not the daily session/GUI.
- **No model turn.** Registration is from `/flow doctor`; no model was prompted to call `flow_status`/`flow_new_change`, and no change/gate/repair/safe-mode path is exercised.
- **`project.md` is a generated draft** (detected `npm test`; 2 files read); owner review/refinement pending.
- **78 subsystem runbooks are not authored** (0 authored in the catalog); this setup follows the owner-supplied FlowGate Setup Runbook RB-0…RB-8 and records deviations in the consolidated artifact.
- **DSH 0.2.1 source is sparse** (docs + website only); full 0.2.1 source was not fetched offline. `references/deepseek-harness` is full at `a27af8b2` (0.4.0-rc.1).
- **`verify:host` was not rerun after this slice**; the earlier pinned-runtime `verify:host` passed 3/3 sessions and is recorded in [aios-workspace-flowgate-fix-2026-12-31](../aios-workspace-flowgate-fix-2026-12-31/README.md). This run's evidence is the live host, dump-config, RPC command outputs and doctor.
- **No gate/owner approval.** The independently reviewed plan in `aios-flowgate-onboarding-2026-12-31/plan.md` was not executed as written; this is the actual execution record for that review to assess.
