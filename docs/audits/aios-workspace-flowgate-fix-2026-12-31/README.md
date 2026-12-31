# Workspace location, FlowGate skills and FlowGate setup — remediation 2026-12-31

**Trigger:** owner rejection after the T-918/T-919 review: user workspaces were placed under
`~/.dsh/profiles/desktop/aios-profiles/<accountId>`; the 15 FlowGate skills were not in the
DSH project skill folder; and the FlowGate README setup/real-host gate had not been executed.

**Result:** all three corrected in this slice, with the deviations below stated plainly. No git
commit or push was made.

## Rule set (owner clarification)

- **FlowGate project data** (rules, ledger, records) lives in `.flowgate/` at the project root and
  is self-ignored by the plugin. It was not moved.
- **Worktree checkouts / user workspaces** belong in the hidden, self-ignoring worktree pool;
  DSH's worktree service defaults to `<repo>/.agents/worktrees` (DSH docs/subsystems/worktrees.md
  and `packages/experimental/worktree/src/index.ts`; pool `.gitignore` = `*`). Repository path:
  `<repo>/.agents/worktrees/<accountId>`.
- **DSH profiles, sessions, storages and plugin caches** stay under `$DSH_HOME` (`~/.dsh`) and
  are not placed inside the repository. They were not moved.

## 1. User workspace → `.agents/worktrees` (fixed)

| Item | Before | After |
|---|---|---|
| Workspace root | `~/.dsh/profiles/desktop/aios-profiles` | `<repo>/.agents/worktrees` |
| Active account workspace | `~/.dsh/profiles/desktop/aios-profiles/usr_8f9d670ab08e088a` | `C:\Apps\ai-os-desktop-2027\.agents\worktrees\usr_8f9d670ab08e088a` |
| Pool ignore | none | `<pool>/.gitignore` = `*` (DSH convention), plus root `.gitignore`: `.agents/worktrees/` |
| DSH storage | `workspace.json` environment `7910edec…` pointed to old path; `aios_profiles.json` `workspacePath` old | both updated to the new path (raw JSON updated in place, formatting preserved) |

- `index.js`: `defaultProfileWorkspaceRoot()` now returns `join(REPO_ROOT, '.agents', 'worktrees')`;
  `PROFILE_WORKSPACE_DIRNAME = '.agents/worktrees'`; `ensureWorkspace()` creates the workspace at
  `<pool>/<accountId>` and writes the self-ignoring pool `.gitignore` when missing. It no longer
  uses `DSH_PROFILE_DIR` or `~/.dsh`.
- Live migration: moved the existing 1,665-file / 321,629,971-byte workspace directory to the new
  path; old workspace path removed and empty old parent removed. `workspace.json` and
  `aios_profiles.json` now point to the new path. Evidence: `evidence/workspace-relocation.json`.
- `git check-ignore -v .agents/worktrees/usr_8f9d670ab08e088a/ctx.mjs` →
  `.gitignore:66:.agents/worktrees/`; `git status` shows no workspace files.
- Backups (outside repo): `~/.dsh/backups/worktree-skills-fix-2026-12-31/workspace.json`,
  `aios_profiles.json`.
- Tests/docs: `scripts/verify.mjs` assertions updated; `docs/ONBOARDING.md`,
  `docs/DEVELOPER_API.md`, `spec/desktop-shell-api.json` updated; `node scripts/verify.mjs` PASS;
  `node --test test/platform-accounts.test.mjs` 13/13 pass.

**Caveat:** the running Host still holds the old workspace path in memory until it is restarted
or reloaded. DSH session log folders for the five old workspace sessions remain under
`~/.dsh/sessions/--C-Users-jason-.dsh-profiles-desktop-aios-profiles-usr_8f9d670ab08e088a--/`;
their recorded cwd was the old workspace path. They were not deleted; existing sessions may
need re-opening/attention after the Host reload. The three FlowGate skill/path data areas are
otherwise untouched (`$DSH_HOME` storages/profiles, `.flowgate/`).

## 2. FlowGate skills → `.dsh/skills` (fixed)

- Copied the **15 built-in FlowGate skills / 30 files** from the pinned source checkout
  `C:\Users\jason\.dsh-pin-0.2.1\src\dsh-flowgate\skills` (git HEAD `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`,
  the same commit as `ChthollyWn/dsh-flowgate` main) into this repository's `.dsh/skills/`:
  `flow-analysis`, `flow-clarify`, `flow-context`, `flow-debug`, `flow-design`,
  `flow-orchestrate`, `flow-plan`, `flow-qa`, `flow-retro`, `flow-review`, `flow-roadmap`,
  `flow-scope`, `flow-ship`, `flow-tdd`, `flow-verify`.
- Every copied `SKILL.md`/`learn.md` is byte-identical to the source (30/30 sha256 match;
  `evidence/flowgate-skills-copy.json`). The existing five project skills remain
  (`cloudflare-deploy-access`, `critical-security-audit`, `flowgate-session`,
  `planning-runbook`, `schema-first`); `.dsh/skills` now has 20 directories / 35 files.
- **Discovery is real:** DSH's pinned `docs/subsystems/skills.md` local discovery priority lists
  `<projectRoot>/.dsh/skills` (`project-dsh`, rank 100). After the copy, this session's own skill
  catalog was refreshed by DSH and now lists all 15 `flow-*` skills — they are discoverable, not
  merely present on disk.
- Attribution: FlowGate is MIT; `evidence/flowgate-LICENSE.txt` and
  `evidence/flowgate-THIRD_PARTY_NOTICES.md` are copied from the pinned source into this audit
  folder.

## 3. FlowGate README setup and real-host gate (executed)

Pinned sources: `ChthollyWn/dsh-flowgate` @ `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`; its
README declares Host DSH `>=0.2.1-rc.5 <0.3.0` and Node `^22.19.0 || >=24.0.0`. The installed
daily desktop runtime is DSH 0.4.0-rc.1, outside FlowGate's declared range; the compatible
pinned runtime `~/.dsh-pin-0.2.1` is DSH **0.2.1-rc.5**. FlowGate was therefore exercised on the
pinned 0.2.1 runtime/home, not installed into the daily desktop profile (daily `desktop`
remains free of `dsh-flowgate`, as the README's isolation rule requires).

| README step | What was run / observed |
|---|---|
| Isolated `flowgate-dev` profile from `web` | `~/.dsh-pin-0.2.1/home/profiles/flowgate-dev` exists with `dsh-flowgate: link:<pinned source>` and bundles `dsh-base`, `dsh-web-app`, `dsh-flowgate` |
| Dogfood profile from packed tgz | `~/.dsh-pin-0.2.1/home/profiles/flowgate-dogfood` exists with `dsh-flowgate: file:<pinned source>/dsh-flowgate-0.1.0.tgz`; bundles include `dsh-flowgate` |
| Confirm composition (`--dump-config`) | `node bin.js --profile flowgate-dev --dump-config` and `--profile flowgate-dogfood --dump-config` both include `dsh-flowgate`, `preset-flowgate`, `flowgate` preset rows (`evidence/flowgate-dev-dump-config.txt`, `evidence/flowgate-dogfood-dump-config.txt`) |
| Real-host regression gate (`verify:host`) | `node scripts/smoke-host.mjs --sessions 3` equivalent → **exit 0**: real DSH Web host ready in 5.0 s; 3/3 sessions created with `ok:true` + sessionId and no `not lossless JSON`/`gateway/internal`; evidence `evidence/flowgate-verify-host.txt` |
| Project init state | `.flowgate/` exists at repo root (config, project.md, A-001 change, ledger); it was not re-initialized or moved |

**Deviations from the literal README commands (RB-8 record):**

1. **Pinned runtime, not daily desktop:** README requires Host DSH `<0.3.0`; the daily runtime is
   0.4.0-rc.1. The pinned 0.2.1 runtime is the compatible host and already carries the dev and
   dogfood profiles. `flowgate-dogfood` and `aios-base` in that home were already installed from
   the packed tgz; `flowgate-dev` is the `link:` source profile.
2. **Windows CLI spawn:** the pinned CLI is `dsh-pin.cmd`; Node's `spawn` rejects a `.cmd` without
   a shell (`EINVAL`). `verify:host` was run with a temporary copy of the script that calls the
   same pinned `runtime/node_modules/@deepseek-ai/dsh/lib/bin.js` through `process.execPath`.
3. **pnpm 9 workspace-root rule:** the README's `dsh plugin --profile <p> add link:<repo>` fails
   on this host with `ERR_PNPM_ADDING_TO_ROOT` (pnpm 9.15.9); the documented local workaround
   `add -w link:<repo>` (D-BASE-04) was used in the temp copy. The real pinned profiles already
   contain the dependency.
4. **Dogfood `.flowgate` fixture:** the FlowGate source checkout is not itself `/flow init`
   initialized (no `.flowgate/` at its root), so the smoke script's precondition failed. A
   temporary copy of this repo's `.flowgate/` was staged in the FlowGate checkout for the run and
   **removed afterwards**; the smoke run used an isolated temp DSH_HOME/HOME/workspace and left
   the live repo/store untouched.
5. **Empty daily profiles removed:** `~/.dsh/profiles/flowgate-dev` and `flowgate-dogfood` created
   earlier (2026-12-31T02:34Z) with empty dependencies and no FlowGate were backed up to
   `~/.dsh/backups/worktree-skills-fix-2026-12-31/daily-empty-flowgate-profiles/` and removed
   from the daily home, so the profile list no longer shows non-working FlowGate profiles.
6. **Root `.gitignore`:** `.agents/worktrees/` was added as defense in depth; DSH also writes the
   pool's own `.gitignore` (`*`). `.flowgate/` was not edited (the plugin owns its `.gitignore`).

## 4. Checks run

| Check | Result |
|---|---|
| `node --check index.js` | pass |
| `node scripts/verify.mjs` | **PASS** (exit 0) — `evidence/verify-script.txt` |
| `node --test test/platform-accounts.test.mjs` | **13 pass, 0 fail** — `evidence/platform-accounts-test.txt` |
| `node scripts/security-structure-check.mjs --gate` | **PASS**, 0 workspace-blocking findings (15 pre-existing owner/host OUT-OF-TREE-LINK remain) — `evidence/structure-gate.txt` |
| Container + profile regression suites | **56 pass, 0 fail** (43 container/OAuth/pin + 13 platform-account) — `evidence/regression-tests.txt` |
| `node scripts/harness-grounding-gate.mjs` | **PASS** (119 paths / 18 dsh-contract / 101 aios-extension); `index.js` locators refreshed with `tools/update-grounding.mjs`; map hash `fff46a4d…` — `evidence/grounding-gate.txt` |
| FlowGate `verify:host` (pinned runtime, isolated temp home) | **exit 0**, 3/3 sessions, no lossless error — `evidence/flowgate-verify-host.txt` |
| FlowGate dev/dogfood `--dump-config` | flowgate rows present in both — evidence files above |
| FlowGate skills copy | 15 dirs / 30 files, sha256 match 30/30 — `evidence/flowgate-skills-copy.json` |
| Workspace relocation | old path gone, new path exists, both storage refs updated — `evidence/workspace-relocation.json` |
| `git check-ignore` | `.agents/worktrees/` ignored (root rule line 66) |

## 5. File hashes (this slice)

| File | SHA-256 |
|---|---|
| `index.js` | `afdadd71f7987b4b81d1f97a2f0ee5aa0cef129c21d1a900970605b373057123` |
| `.gitignore` | `3145df475c358b146fd9ccef9045d7d185735997716eb777d52229f83b33ed29` |
| `scripts/verify.mjs` | `14cfbc3636f0262cc54d9d39c59955221ae0729ec8c776d42102bb335bccca24` |
| `spec/desktop-shell-api.json` | `38efb932b05cb1a48a0821b0da95bfbec0180232e25e9e912f23889916fa0f19` |
| `docs/ONBOARDING.md` | `98c91db9f0b92ab16a6b7e00ec2bd32cff16c2968fbd57d0257395bb6ffb1d91` |
| `docs/DEVELOPER_API.md` | `576e2e99486a30100d7a4164c6b029450911d271d7eadae7f9a569cd04f6876b` |
| `evidence/flowgate-LICENSE.txt` | `6158c6344215af5166d5efbe0ed062209354088843262a8cdee7b1bc08b3e951` |
| `evidence/flowgate-THIRD_PARTY_NOTICES.md` | `1b0459a4901a6d480510991371848ab4e11d736d5743fb50210e5b11089762f7` |
| `evidence/flowgate-verify-host.txt` | `1dd209847ea5031909e3a84e78b391abaf173199673a79de9777d0326b02aa8f` |
| `evidence/verify-script.txt` | `ef71f4dfe911c0c27a242dc43c4128d87a4d40e9352a8cd189d3b30561e2c30d` |
| `evidence/structure-gate.txt` | `f957898dfff94c9cfad8307ca8240fd07dc9245ecd2b168f955cb51537ce1715` |
| `evidence/regression-tests.txt` | `989bdc3be2030e52b4c69ef018e8863819aa7b0b181a7a71d56448a50dce20ed` |
| `evidence/grounding-gate.txt` | `09edbfac53bfaa546671b076706292ddd26854857bb98b64b88803392f4b4bcc` |

## 6. Open items / limits (honest)

- **Host reload required** for the running desktop to use the new workspace root and the updated
  profile storage; the on-disk records and files are already corrected. Existing old workspace
  sessions remain logged under the old cwd key (not deleted).
- **FlowGate daily-desktop install not claimed.** The README's published-npm install into the
  daily `desktop` profile was not performed because the installed desktop runtime 0.4.0-rc.1 is
  outside FlowGate's declared `<0.3.0` host range. The pinned 0.2.1 runtime is used for the
  actual FlowGate setup and verify:host.
- **verify:host ran with the three deviations above** (temporary Node shim, temp patch adding
  `-w`, temporary `.flowgate` fixture). The gate itself passed; the temp files were removed.
  The pinned FlowGate checkout is otherwise unmodified (only untracked `package-lock.json` and
  `dsh-flowgate-0.1.0.tgz` that pre-existed).
- **Original #3 docs question** (a dedicated docs folder for forked repos pinned from the main
  README) is not addressed by this remediation; it remains open and is not claimed here.
- **No commit/push**, no budget/.flowgate edits, no deletion of `.flowgate/` or DSH storages.
