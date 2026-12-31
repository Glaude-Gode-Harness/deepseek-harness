# DSH profile file-tree structure audit — 2026-12-31

**Task:** P-22 / G-213 / T-913 · **Status:** read-only audit complete; baseline pinned and checker added. No profile, workspace, storage or product source was changed by this audit.

**Owner direction (2026-12-31):** the new profile launched with the new bundle shows the workspace `C:\Apps` and documents in places they should not be; run a DeepSeek artifact inspector that checks the Harness file structure. Question: is there a file-structure validation tool available in the DSH repo? The file-tree structure artifact should be pinned as part of our docs.

**Artifacts pinned here:**
- [`file-tree-baseline.json`](file-tree-baseline.json) — `aios.profile-structure/1`; deterministic observation of the new bundle profile, its home and the workspaces visible from it. SHA-256 recorded in §7.
- [`scripts/profile-structure-check.mjs`](../../../scripts/profile-structure-check.mjs) — read-only inspector + baseline comparator added in this repository (not a DSH package).

## 1. Direct answer: does DSH ship a file-structure validation tool?

**No general file-tree validator or `doctor` command is shipped in the installed DSH 0.4.0-rc.1 desktop runtime.** What exists, verified against the installed package sources and docs:

| Tool / package (installed) | What it validates | File-tree validator? |
|---|---|---|
| `@deepseek-ai/dsh@0.4.0-rc.1` CLI (`src/args.ts`) | Launches a profile; `--dump-config`, `--dump-default-config`, `--dump-config-schema` preview/validate composed configuration; `dsh plugin` forwards pnpm in the profile directory. Commands listed in `HELP_EXAMPLES` and `parseDshArgs`: only profile boot, `plugin`, and config dumps. | **No** — there is no `doctor`, `validate`, `inspect` or `structure` command. |
| `@deepseek-ai/dsh-app-boot` | Boot-time validation: profile loading/JSON validation, bundle manifest and patch resolution, `engines.dsh`/peer compatibility preflight, skipped-bundle reporting. | **No** — validates what loads, not a file-tree diff; no standalone tree-check CLI. |
| `@deepseek-ai/dsh-plugin-manager` | Plugin/bundle install, removal, diagnostics and manifest validation on its operations. | **No** — plugin lifecycle, not a profile/home tree validator. |
| `@deepseek-ai/dsh-experimental-inspector` (0.4.0-rc.1) | Chrome DevTools/Chrome CDP inspection of the Host and browser Client Cordis runtimes (console, sources, network, Elements, CPU stalls). | **No** — runtime inspector, not a file-tree inspector. |
| `@deepseek-ai/dsh-experimental-session-inspector` | Raw Session log and Chat group/node tables. | **No.** |
| `@deepseek-ai/dsh-host-plugin-inventory` | Read-only list of loaded Cordis plugins and preset compositions. | **No.** |
| `@deepseek-ai/dsh-plugin-package-inventory-deepseek` | Active plugin package metadata sent as request diagnostics. | **No.** |

The official DSH source repository (`deepseek-ai/deepseek-harness`, `master` currently `0.4.1-alpha.1`) does have **source-repo-internal** gates: `pnpm run constraints` → `scripts/check-workspace-constraints.ts`, `verify-npm-install-layout`, `verify-package-paths`, `verify-application-entrypoints`, `verify-product-use`, etc. (see the root [`package.json`](https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/master/package.json)). Those check the DSH monorepo's own package/install layout; they are not shipped in the installed CLI and do not validate an arbitrary user profile, `$DSH_HOME` or workspace tree. A community `dsh-doctor` project exists in DSH Discussion #1719, but it is not part of the official installation and was not used.

**Closest things already in this repository:**
- `scripts/security-structure-check.mjs` — the repository's approved structure/security contract check (`docs/APPLICATION_STRUCTURE.md`); it scans the workspace for absolute host paths, out-of-tree links and misplaced artifacts. It is **not** a DSH profile validator. It found one issue introduced by our earlier work (fixed; §4).
- `scripts/profile-structure-check.mjs` (new) — records and checks the DSH profile/home file tree against the pinned baseline in this directory. It is a repository tool, not an upstream DSH tool.
- `pilot/dsh-aios-artifact-inspector` — our pilot host plugin `/aios-artifacts`; it summarizes the **container artifact ledger** and does not inspect the file tree. Do not confuse it with a Harness structure inspector.

## 2. Which profile is "the new profile with our new bundle"?

There are **two different profiles named `aios-base`** in two different DSH homes:

| Home | Profile path | Contents | Role |
|---|---|---|---|
| Daily home `~/.dsh` | `~/.dsh/profiles/aios-base` | Bundles: `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `@local/dsh-aios-desktop-native`. Dependency: `@local/dsh-aios-desktop-native` → `link:<workspace>`; empty `cordis.patch.yml` (`[]`). | **The new profile launched with the new AI OS Desktop bundle** (modified 2026-12-30 18:36 local). This is the subject of this audit. |
| Pinned home `~/.dsh-pin-0.2.1/home` | `~/.dsh-pin-0.2.1/home/profiles/aios-base` | Only `dsh-flowgate@0.1.0` from the pinned `.tgz`; isolated FlowGate test host on `127.0.0.1:56880`. | The FlowGate test profile described in `docs/FLOWGATE_AGENT_ACK.md` and T-905. |

Earlier answers only described the pinned-home FlowGate profile. That profile is **not** the new bundle profile. The name collision is recorded as **F-PROFILE-STRUCTURE-06**; distinct names are recommended for future profiles.

## 3. What the new bundle profile's tree actually looks like

Observed through `scripts/profile-structure-check.mjs` (read-only; credential-like file names are redacted, values are never read):

```text
~/.dsh/                                  (daily home — shared with the desktop profile)
  AGENTS.md                              user-global instructions, inherited
  profiles/                              9 profiles: aios-base, desktop, flowgate-dev, flowgate-dogfood, headless, m3a6-clean, mcp-test, plugincompiler, web
    aios-base/                           the new bundle profile
      .plugin-manager/                   logs/ (plugin-manager operation log)
      node_modules/
        @local/dsh-aios-desktop-native -> <workspace>   (junction/link)
      cordis.patch.yml                   [] (empty user patch)
      cordis.yml                         [] (profile root; composed from patches)
      package.json                       dsh-profile-aios-base; bundles dsh-base, dsh-web-app, @local/dsh-aios-desktop-native
      pnpm-lock.yaml
      pnpm-workspace.yaml
  sessions/                              daily sessions, shared/inherited
  storages/workspace.json               daily workspace registry: 17 workspaces
  ...                                    daily plugins' state (aios, project-office, cache, logs, etc.)
  credential-like files                  inherited from daily home (names redacted)
```

**The profile directory itself matches the DSH profile shape.** It is a normal profile at `$DSH_HOME/profiles/<name>` with the expected manifest, empty profile root, user patch layer, pnpm workspace files, `.plugin-manager`, and a single `node_modules/@local/...` link resolving to `<workspace>`. Its bundle manifest declares `dsh.bundle.patch: ./cordis.patch.yml`, present in the bundle package, and entry files `index.js` + `client.js`; the bundle package is version `0.1.0`.

The structural problem is **not inside the profile folder** — it is that this profile lives in the **shared daily home**.

## 4. Why the workspace list shows `C:\Apps`, and where the "wrong place" documents are

### 4.1 Workspace `C:\Apps` is an inherited daily workspace, not created by the new bundle

- Daily `~/.dsh/storages/workspace.json` has **17 workspaces**. One is titled **`Apps`** with environment resource `kind: dir`, path resolving to the **parent folder of this repository** (the folder that contains `ai-os-desktop-2027`; owner sees it as `C:\Apps`). It was created **2026-12-08T23:02:21Z**, has 13 sessions, and is also mirrored by the old `~/.dsh/sessions/--C-Apps--` directory. It **pre-dates** the new bundle profile (created 2026-12-30).
- The repository workspace itself, `ai-os-desktop-2027`, is another of the 17 (`<workspace>`, created 2026-12-28, 11 sessions).
- The other 15 workspaces are unrelated daily/legacy workspaces (AI OS build/analysis folders, HETIBANK, WatchDogAdmin, Apps directories, etc.). All 16 non-repository workspaces are inherited from `~/.dsh`; none is created by the `aios-base` profile.
- **Registry inconsistency:** daily `workspace.json` has `defaultWorkspaceId` `6e038eaf-0d2b-41e6-b2a0-d99c663247ed` but **no workspace row has that id** (`DEFAULT-WORKSPACE-MISSING`). The UI's default selection is therefore not deterministically backed by the registry. (No repair was attempted; `workspace.json` is live host state.)

An isolated home shows the difference: pinned `~/.dsh-pin-0.2.1/home` has only **2** workspaces (`default-workspace` and `ai-os-desktop-2027`) and 4 profiles; none of the daily workspaces or daily sessions/credentials is visible there.

**Conclusion:** the new bundle profile is running against the default daily harness home `~/.dsh`. DSH then lists every workspace, session, storage and credential of that home. If the new profile was meant to be a clean/isolated profile for the new bundle, it must be launched with a dedicated `DSH_HOME` (as the pinned FlowGate home does). If it is meant to share the daily home, the 17 workspaces are the expected shared-home behaviour and the fix is selecting/cleaning the workspace list (including the stale `Apps` workspace) — not changing the bundle.

### 4.2 Documents in places they should not be

- **`relay/` inside the repository root is untracked scratch and is not in the approved repository layout** (`docs/APPLICATION_STRUCTURE.md` does not list it). At audit time it contained:
  - `relay/HANDOFF-20261231T103044Z.md` (29,491 B) — handoff from another session;
  - `relay/_scratch/prev-session.jsonl` (~90 MB) — an untracked session/journal scratch file, **not** a docs artifact;
  - `relay/_t903-backups/` and `relay/_t908-backups/` — change-control backups referenced by pinned evidence (not deleted here);
  - temporary inspection/link-check helper scripts created by this session (`_t905-*`, `_t908-*`, `_dsh-*`, `_ws-*`, `_fix-*`). These helper scripts were removed after this audit; the backups were retained because earlier evidence pins their paths and hashes.
  This is **F-PROFILE-STRUCTURE-03**. The HANDOFF and `_scratch` files belong to another session and were not touched; they should be relocated by their owner (or removed by the owner) before this repository is treated as clean. Recommended location for any durable handoff/evidence is `docs/` (with `docs/audits/` for retained evidence); scratch and session dumps do not belong in the workspace.
- **One workspace-blocking structure finding was ours and is fixed:** `.dsh/skills/flowgate-session/SKILL.md:10` contained an absolute host path to this repository. Replaced with "this repository"; the skill hash in `docs/audits/aios-flowgate-agent-ack-2026-12-31/evidence.json` was updated. `node scripts/security-structure-check.mjs --gate` now reports **0 workspace-blocking findings**.
- The strict structure check still reports **15 pre-existing owner/host `OUT-OF-TREE-LINK` findings** in the daily `desktop` profile manifest (links to `C:/Apps/...` packages, including this repository). They are owner/host-blocked, not caused by the new profile, and are left for the owner.
- Repo top-level entries such as `pilot/`, `integrations/`, `vault/`, `.flowgate/` are work products with their own records or runtime state; `docs/APPLICATION_STRUCTURE.md` is older than some of them. This audit only asserts `relay/` as an untracked, unlisted scratch area. If the owner saw a different misplaced document, name it and it can be classified against the layout table.

## 5. Pinned file-tree artifact and checker

**Baseline:** [`file-tree-baseline.json`](file-tree-baseline.json) — schema `aios.profile-structure/1`, generated 2026-12-31T11:23:05.085Z from daily home `~/.dsh`, profile `aios-base`, workspace root `<workspace>`. It records:
- home top-level directories (credential-like file names redacted; only counts);
- profile entries with sizes and SHA-256 for the five manifest/config/pnpm files;
- `node_modules` links by symbolic target (`@local/dsh-aios-desktop-native -> <workspace>`);
- normalized profile manifest (bundles + dependency kind/target);
- resolved bundle package facts (name, version, `engines.dsh`, patch path/presence, entry files);
- all 17 visible workspaces with `pathRole` (machine paths are not stored; external workspaces are named by role/basename);
- pinned policy: expect isolation from daily home; allowed workspace paths = `<workspace>`.

**Checker usage** (run from the repository root):

```powershell
# human-readable observed structure; read-only
node scripts/profile-structure-check.mjs

# machine-readable observation; read-only
node scripts/profile-structure-check.mjs --json

# compare live profile/manifest/bundle structure with the pinned baseline
node scripts/profile-structure-check.mjs --check

# same, and treat shared-home / inherited-workspace / registry warnings as failure
node scripts/profile-structure-check.mjs --check --strict

# re-pin the baseline after an owner-approved profile change (writes only the baseline path)
node scripts/profile-structure-check.mjs --write-baseline
```

**Current results (2026-12-31):**

| Check | Result |
|---|---|
| `--check` (profile/manifest/bundle drift vs baseline) | **PASS** — 0 drift; warnings remain. |
| `--check --strict` | **FAIL** — 18 policy warnings: 1 `SHARED-DAILY-HOME`, 16 `WORKSPACE-OUTSIDE-ROOT` (all non-repository daily workspaces, including `Apps`), 1 `DEFAULT-WORKSPACE-MISSING`. |
| `node --check scripts/profile-structure-check.mjs` | PASS |
| `node scripts/security-structure-check.mjs --gate` | PASS — 0 workspace-blocking findings after the skill fix. |
| `node scripts/security-structure-check.mjs` (strict) | 15 pre-existing owner/host `OUT-OF-TREE-LINK` findings in daily `desktop` profile; no in-repo blocking finding. |
| Other-profile drift test (`--check --profile desktop`) | **FAIL** as expected — 60 profile/manifest drift items, confirming the comparator detects a different profile. |

The checker does not read secret values, does not modify the profile/home/workspace, and does not decide policy: it reports the isolation expectation. `--strict` currently fails by design because the new profile shares the daily home.

## 6. What "expected" means (DSH contract)

- A profile lives at `$DSH_HOME/profiles/<name>` and combines installable bundles with its own `cordis.patch.yml` (`@deepseek-ai/dsh-app-boot` README §Profiles; `$DSH_HOME` is `~/.dsh` by default or `$DSH_HOME` when set — `@deepseek-ai/dsh-home-paths` README).
- New profiles are created from a shipped template (`dsh --profile <name> --from-default-profile <template>`) or initialized as base-backed profiles by `dsh plugin`; the profile manifest (`package.json` → `dsh.profile.bundles` + dependencies) and patch layers are validated at boot. There is no upstream command that compares the resulting file tree to a pinned snapshot.
- `dsh-home-paths` documents conventional top-level entries (`sessions/`, `profiles/`, `skills/`, `AGENTS.md`, `.env`, `.credentials.yaml`) and category paths (`config`, `data`, `state`, `cache`, `backup`). All of those live under one resolved home; choosing the home is what isolates a profile. The daily `~/.dsh` is intentionally the shared desktop home; the pinned FlowGate home is separate.
- Therefore the baseline policy in this audit ("isolated from daily home; only `<workspace>` visible") is a **repository/owner expectation for the new bundle profile**, not something DSH enforces by default when you launch `--profile aios-base` against `~/.dsh`.

## 7. Pinned hashes and follow-ups

- `file-tree-baseline.json` SHA-256: `bc230cc2c0725e55cec11faff4971eca2bac361945fe72c2d3a0e47d248d50c3` (8,519 B; re-check after any approved re-pin).
- `scripts/profile-structure-check.mjs` SHA-256: recorded in the T-913 board/verification record and recomputed when the script changes.
- Findings: **F-PROFILE-STRUCTURE-01** shared daily home exposes unrelated daily workspaces/sessions/credentials; **F-PROFILE-STRUCTURE-02** default workspace id missing from registry; **F-PROFILE-STRUCTURE-03** `relay/` untracked scratch outside the approved layout; **F-PROFILE-STRUCTURE-04** absolute path in `flowgate-session` skill (resolved); **F-PROFILE-STRUCTURE-05** no upstream DSH file-tree validator (repo-local checker added); **F-PROFILE-STRUCTURE-06** duplicate `aios-base` profile name in two homes.

**Decisions for the owner (not taken here):**
1. **Profile isolation:** should the new bundle profile run in its own `DSH_HOME` (clean workspaces/sessions/credentials, no `C:\Apps` workspace) like the pinned FlowGate home? If yes, create/launch it against a dedicated home and re-pin the baseline there; if no, keep the shared daily home and treat the 17 workspaces as expected.
2. **Daily workspace cleanup:** if the shared daily home remains, remove/retire the stale `Apps` workspace (`C:\Apps`) and repair the dangling `defaultWorkspaceId` through the owner/UI or an owner-approved migration — not by hand-editing `workspace.json` from this audit.
3. **Scratch cleanup:** the other session should relocate/remove `relay/HANDOFF-20261231T103044Z.md` and `relay/_scratch/prev-session.jsonl` (90 MB); the two change-control backup folders remain evidence until an owner-approved cleanup updates their pinned references.

**No files outside the repository were changed** except reading: no profile was created or edited, no `workspace.json` was edited, no session was opened or deleted, no UI or product source was changed. This audit's files: `docs/audits/aios-profile-structure-2026-12-31/README.md`, `file-tree-baseline.json`, `scripts/profile-structure-check.mjs`, plus the skill/evidence fix in §4.2.
