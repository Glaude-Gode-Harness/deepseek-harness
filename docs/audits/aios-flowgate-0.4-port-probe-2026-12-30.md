# FlowGate to DSH 0.4.0-rc.1 port-feasibility probe — evidence

- **Recorded:** 2026-12-30 (working date)
- **Status note only — not scope authority.** This is a read-only/scratch feasibility probe for the owner-directed base assembly (G-202/T-869). It authorizes no profile mutation, install, version exemption or code change.
- **Context:** FlowGate 0.1.0 is rejected on DSH 0.4.0-rc.1 at install; this probe establishes what a real port requires before any implementation slice is planned.
- **Scratch work only:** the probe copied the repository to a temp directory; no workspace file, DSH profile, token file or existing clone was modified, and nothing was committed by the probe.
- **Appended artifact:** the verified manifest-bump patch (applies to FlowGate main `0ac2d48` in scratch; it does not fix the runtime breaks below).

---
# FlowGate â†’ DSH 0.4.0-rc.1 port-feasibility probe

Scratch copy: `scratch copy under the host TEMP directory` (copy of `dsh-flowgate-inspect`, HEAD `0ac2d48`).
Installed DSH runtime under test: 0.4.0-rc.1 (`runtime/primary-runtime/runtime.json`; CLI `dsh.cmd --version` â†’ `0.4.0-rc.1`).
No profile, token file, existing clone, or `the workspace repository` content was modified. Nothing committed.

## 1. Method

- Extracted `app.asar` `dsh/node_modules` (394 `@deepseek-ai/*` packages, all 0.4.0-rc.1 except Cordis 4.3.0 and Cordis plugins 1.x) to `_dsh-runtime/` with a small ASAR reader (`_probe/asar.mjs`). The desktop archive ships **JS only, no `.d.ts`**.
- 0.4.0-rc.1 is **public on npm**: `npm view @deepseek-ai/dsh-tools@0.4.0-rc.1 version` â†’ `0.4.0-rc.1`; `dsh-session` dist-tags `latest: 0.4.0-rc.2`.
- Installed 0.4.0-rc.1 devDeps + peer set into the scratch project (`node_modules`), and installed a reference set of 0.4.0-rc.1 packages into `_probe/types-ref/` to read `.d.ts` declarations.
- No live host session was run (would require installing into a profile, which was out of bounds). Host behaviour results below come from the shipped 0.4.0-rc.1 runtime JS + npm `.d.ts`, not an end-to-end host run.

## 2. Commands and results (scratch)

| Step | Command | Result |
|---|---|---|
| Baseline install | `npm install --no-audit --no-fund` | exit 1, npm arborist bug `Cannot read properties of null (reading 'edgesOut')` (vitest peer resolution); not FlowGate/DSH |
| Baseline install (retry) | `npm install --no-audit --no-fund --legacy-peer-deps` | exit 0, 185 packages, 14 s (only Node-engine warnings for tsdown@0.23.13 on Node 24.6.0) |
| Baseline typecheck | `npm run typecheck` | exit 0 |
| Baseline build | `npm run build` | exit 0 (`lib/host.js`, `lib/client.js`, `tools/admin.js`) |
| Baseline test | `npm test` | exit 1 â€” **10 failed / 1865 passed**; 7 failed test files (6 with failures + `test/host/validate-tools.test.ts` failed to collect: `Cannot find package '@deepseek-ai/cordis'`, because npm legacy mode did not install optional peers) |
| Bump | engines/peers/devDeps â†’ 0.4.0-rc.1 (`_probe/flowgate-0.4.0-rc.1-bump.patch`) | applied in scratch; `git apply --check --reverse` passes |
| Bumped install | `npm install --no-audit --no-fund --legacy-peer-deps` | exit 0; `dsh-session@0.4.0-rc.1`, `dsh-tools@0.4.0-rc.1` (`dsh-brand`, `dsh-util-values` 0.4.0-rc.1) |
| Peers (for tests only) | `npm install --save-dev --legacy-peer-deps @deepseek-ai/cordis@4.3.0 @deepseek-ai/dsh-agent@0.4.0-rc.1 dsh-error dsh-llm dsh-scope dsh-system-prompt dsh-user-approval @0.4.0-rc.1` | exit 0; full 0.4.0-rc.1 peer set + Cordis 4.3.0 present |
| Bumped typecheck | `npm run typecheck` | exit 0 (only `tsc --noEmit`) |
| Bumped build | `npm run build` | exit 0 |
| Bumped lint | `npm run lint` | exit 0 (layer check 149 files + tsc) |
| Bumped test | `npm test` | exit 1 â€” **10 failed / 1866 passed**, 6 failed files. Same 10 pre-existing failures; `validate-tools` now passes. +1 test vs baseline |
| Client verification | `npm run verify:client` | exit 0 â€” bundle valid, 18 slots, 1 right-panel tab |
| Package verification | `npm run verify:package` | exit 1 â€” `æ— æ³•ç”ŸæˆåŒ…æ¸…å•ï¼š spawnSync npm ENOENT`. Script calls `execFileSync('npm', ['pack','--dry-run','--json'])`; on this Windows box that lookup fails. Environmental/script portability, not a 0.4.0 incompatibility |
| Real compat script | `npm run verify:compat` | NOT run: it creates/uses `--profile flowgate-dev` and runs `--dump-config`; would touch `~/.dsh/profiles/*` |
| CLI check | `dsh.cmd --version` | `0.4.0-rc.1` |

Pre-existing failing tests (identical before/after bump): `test/host/coverage-host.test.ts` (4, Windows path), `test/host/dispatch-checkpoint.test.ts` (1), `test/host/dispatch.test.ts` (1), `test/host/guard.test.ts` (2, path normalisation), `test/host/review.test.ts` (1), `test/core/evidence/parse.test.ts` (1, cargo parser).

**Important:** FlowGate has zero static `@deepseek-ai/*` imports in product source (only `test/host/validate-tools.test.ts` imports `@deepseek-ai/dsh-tools`), and its host uses hand-written structural types + a fake `ctx` in tests. So typecheck/build/unit-test green does **not** prove 0.4.0 host compatibility.

## 3. Exact compatibility blockers

### B1 â€” Session plugin-record API moved out of `@deepseek-ai/dsh-session` (silent persistence loss)
- Evidence (new runtime): `dsh-session@0.4.0-rc.1` exports contain no `appendPluginRecord`; `node -e "import('@deepseek-ai/dsh-session').then(m=>console.log(typeof m.appendPluginRecord))"` â†’ `undefined`. `dsh-session/README.md` says to depend on `@deepseek-ai/dsh-session-store` to write plugin records.
- New home: `@deepseek-ai/dsh-session-store@0.4.0-rc.1`: `appendPluginRecord(session, type, data)` exported from `lib/index.js` (line 1387); type at `lib/types/index.d.ts:45`. Record-type grammar accepts `plugin:dsh-flowgate/state` and `.../ledger` (`PLUGIN_RECORD_TYPE` regex in runtime `dsh-session-store/lib/index.js:794`).
- FlowGate: `src/host/adapters/session-record.ts:33-34` dynamically imports `'@deepseek-ai/dsh-session'` and looks for `appendPluginRecord`; on absence it caches `null`. `src/host/runtime.ts:838-867, 896` then skips writing `plugin:dsh-flowgate/state` / `ledger`; capabilities `sessionAppendPluginRecord=false`; projection falls back to in-memory latest snapshot only. Result: no crash, but **cold resume/fork loses FlowGate state** and doctor reports degraded.
- Port: change specifier to `@deepseek-ai/dsh-session-store` (or take the record writer from the session/store provider), add peer/devDep, update doctor/docs. Small change (~0.5 day incl. tests).

### B2 â€” `ctx.subagents.list()` removed â†’ review/dispatch capability disabled
- Evidence (new runtime): `SubagentRuntime` public methods in `dsh-subagent/lib/types/index.d.ts:100-300` include `getProvider(name)` (line 300) but **no `list()`**; runtime JS has no `list()`/provider-list method.
- FlowGate: `src/host/review/index.ts:64-76` (`reviewCapability` / `safeList` â†’ `subagents.list?.() ?? []`). With no list, `providers=[]` â†’ `{available:false}`. `src/host/dispatch/index.ts:154-160, 267` uses the same capability; subagent dispatch refuses (tasks rolled back as failed) and review falls back/refuses. `src/host/adapters/dsh-types.ts:380-381` type still assumes `list?()`.
- Port: discover providers via `getProvider('spawn') ?? getProvider('local')` (or probe candidate names), not `list()`. Small (~0.5 day incl. tests).

### B3 â€” `startActivation` spec is flat in 0.4.0; FlowGate sends nested `request`
- Evidence (new runtime): `SubagentActivationSpec` extends `SubagentStartRequest` directly (`dsh-subagent/lib/types/types.d.ts:29-47` and `activation` type); fields are top-level `provider`, `label`, `parent`, `prompt`, `agentPreset`, `cwd`, `signal`, `delivery`, `maxDepth`, `agentOptions`. Runtime `startActivation` reads `spec.parent.id` directly (`dsh-subagent/lib/index.js:3229`) â€” no `spec.request` unwrapping.
- FlowGate: `src/host/adapters/dsh-types.ts:363-369` declares `{provider,label,request:{...},signal,delivery}`; call sites `src/host/dispatch/index.ts:339-352` and `src/host/review/index.ts:255-268, 513-524, 812-825` send nested `request`. In 0.4.0 `spec.parent` is `undefined` â†’ `TypeError` / failed start for every executor/reviewer subagent.
- Port: flatten the 3 call sites (move parent/agentPreset/prompt/cwd/signal/agentOptions/maxDepth to top level alongside provider/label/delivery) and update fake-ctx/tests. Small once B4 design is agreed.

### B4 â€” `outputSchema` / `SubagentResult.structured` removed â†’ structured executor/reviewer protocol must be redesigned
- Evidence (new runtime): `SubagentStartRequest` (`dsh-subagent/lib/types/types.d.ts:138-184`) has no `outputSchema`; `SubagentResult` (`:212-233`) has only `output`, `diagnostic`, `stopReason`. No `outputSchema`/`structured` in `dsh-subagent`, `dsh-agent`, `dsh-tools` 0.4.0 type declarations or runtime JS.
- FlowGate: `src/host/dispatch/index.ts:346` sends `outputSchema: EXECUTOR_OUTPUT_SCHEMA`, then `:390` `parseExecutorSummary(result?.structured)`; `src/host/review/index.ts:262, 519` send `REVIEW_OUTPUT_SCHEMA`, then `:273, 530, 587` read `result.structured` (`verdict`, `findings`, `readFilesSatisfied`). With no structured field, executor summaries and review verdicts/findings are always empty/fallback â†’ task gate / auto-review cannot work.
- Port: choose a replacement contract, e.g. a dedicated tool the child must call with a schema-validated payload (registered via `ctx.tools.register`, declared in child presets), or strict JSON-block extraction from final assistant output, then adapt `parseExecutorSummary` / `parseReviewResult` and prompts/tests. This is the largest work item (~1â€“2 days).

### B5 â€” Guard/delegation API drift (degradation, not crash)
- `ToolsService` 0.4.0 (`dsh-tools/lib/types/index.d.ts`) keeps `register`, `guard`, `restrict`, `get`, `getAll`, `execute`, `checkGuards`; **no `presentAs`** and **no `schemas`**.
- `src/host/guard/delegation.ts:87-97` probes `agentTools.presentAs` (optional chaining + typeof): on 0.4.0 it silently cannot force Native Function Calling; `delegationClosure.presentAsNative=false` and doctor note. `src/host/guard/delegation.ts:104-110` probes `rootTools.schemas`/`agentTools.schemas` â†’ always empty, so it attempts a batch `restrict({deny: candidates})`. `blockedDelegationTools()` includes `run_code` (`src/host/testing/fake-ctx.ts:1042`, `src/host/core-bridge.ts:33`), and 0.4.0 `restrict` **throws when a deny name is `run_code`** (`dsh-tools/lib/types/index.d.ts:114`), then FlowGate's per-name fallback still denies the rest. `presentAs` is also referenced in `src/host/review/index.ts:879-880` and `src/host/dsh-types.ts:172`.
- Port: drop `presentAs` use (or find the 0.4.0 tool-mode/Root mechanism), remove `run_code` from the deny list, replace `schemas` with `getAll(scope)`/`get(name,scope)` or accept batch fallback; verify whether PTC nested calls still hit `tools/pre-execute` (0.4.0 docs say program calls carry `parent` and traverse policy) so the guard does not regress. ~0.5â€“1 day including live check.

## 4. Verified compatible (no code change found)

- `dsh-tools`: `PreToolDecision` deny shape `{kind:'deny', reason, info?}` matches FlowGate's `evaluatePreExecute` return (`dsh-tools/lib/types/contracts.d.ts:443-458`); `ToolGuard` still allows `string | undefined` (`:499`); `ToolDefinition`/`ToolOutputDefinition` (`schema`, `render`, `presentationMeta`) match (`contracts.d.ts:16-22, 52-168`); `tools/pre-execute`, `tools/post-execute`, `tools/result` events and `tools.guard`/`restrict` signatures match (`events.d.ts:17-48`, `index.d.ts:253`); FlowGate's post-execute handler receives `(exec, result, next)` and returns accept/block (`src/host/evidence/index.ts:220-270`), compatible with `PostToolDecision` (`contracts.d.ts:464-479`).
- `dsh-commands`: `CommandRuntime.register(CommandDefinition)` â†’ disposer; `CommandInvocation` `{commandId, agent, rawInput, attachments, signal}` matches `src/host/commands/index.ts:93-110`.
- `dsh-agent` events/Agent members: `agent/created` `{agent, source}` with `SessionStartSource = 'startup'|'resume'|'clear'|'compact'`; `agent/disposed`; `agent/pre-step` `PreStepDecision {kind:'reject'}|{kind:'enter', messages, startsRequestSeries?}`; `agent/turn-stopping`; `Agent.session`, `.ctx`, `.status`, `.inject()`, `.steer()`, `.cancel()`, `.whenIdle()` all still present (`dsh-agent/lib/types/runtime-types.d.ts:164, 198-278, 296-311, 403-410, 489-493`).
- `session/disposed` still declared (`dsh-session/lib/types/index.d.ts:54`). Session accessors `snapshotEvents`, `ownEvents`, `deriveMessages`, `seq` exist on `Session` (`dsh-session-store/lib/types/index.d.ts:112,133,195`).
- `dsh-system-prompt`: `section()`/`getSectionOrder()` still exist (`dsh-system-prompt/lib/types/index.d.ts:329,335`); `AssembleContext.agent` is preserved by module augmentation in `dsh-agent/lib/types/runtime-types.d.ts:18-22`; unknown section order falls back to FlowGate's 9000.
- `dsh-session-projection`: definition shape (`key/stateSchema/init/apply/wire/stateVersion`) matches; runtime only calls `stateSchema/viewSchema.parse` for FlowGate's path, so passthrough schemas work; `register` still returns a callable disposer with thenable/handle attached (legacy compat, runtime `dsh-session-projection/lib/index.js:88-102`), so `src/host/projection/index.ts:284-285` works (awaiting it is recommended but not required).
- `dsh-session-query`: `readSession` â†’ `{session: SessionHeader, inheritedEventCount, events}` matches (`dsh-session-query/lib/types/types.d.ts:49`).
- Subagent provider id `spawn` still exists (`dsh-subagent-spawn-in-process/lib/index.js:12` default `providerName: "spawn"`).
- `cordis.patch.yml`: `PresetDefinition` still `{id,name,description,order,plugins}` (`dsh-agent-preset-registry/lib/types/definition.d.ts`); referenced packages `dsh-agent-preset`, `dsh-persona`, `dsh-tool-fs`, `dsh-tool-fs-search`, `dsh-tool-skill`, `dsh-tool-ask-user`, `dsh-tool-bash` all exist in 0.4.0; `dsh-tool-fs-search` still accepts `sampleOverCapGlobResults`.
- Client: `window.__ModuleLoader__.load` still used in 0.4.0 client bundles; `conversation.input.dock` and `sidebar.right.pane.tab` still present; all five `dsh.client.inject` packages exist in the 0.4.0 runtime.
- `@deepseek-ai/cordis` peer `>=4.0.2 <5.0.0` already covers 4.3.0; tightening to `>=4.3.0` is tidy, not required.

## 5. Verdict and effort

**Bump-only is not enough.** The bump gets past the engine gate, builds, typechecks, lint-passes, passes client-bundle verification, and unit tests look the same as baseline (the fake ctx hides host drift). But against the real 0.4.0-rc.1 runtime:
- FlowGate loses all durable plugin-record/projection persistence (B1, silent degradation);
- subagent review and subagent dispatch are disabled/broken (B2, B3) and their structured-result protocol no longer exists (B4);
- native-tool forcing and the schemas probe in delegation closure silently degrade (B5).

Effort estimate for a real port with parity: **~3â€“5 focused engineer-days**:
1. Manifest bump + `@deepseek-ai/dsh-session-store` peer/devDep, pnpm workspace `minimumReleaseAgeExclude` update, lockfile refresh: 0.5 day.
2. B1 session-record import + doctor/docs/tests: 0.5 day.
3. B2+B3+B4 subagent port (provider lookup, flat spec, new structured-result contract, 3 call sites, fake-ctx/tests, prompt updates): 1.5â€“2.5 days.
4. B5 delegation/guard adaptation + live PTC/guard check: 0.5â€“1 day.
5. Isolated-profile live host smoke (install tarball in a disposable scratch profile, `/flow doctor`, command, guard block, dispatch, review, client panel/status bar): 0.5â€“1 day.

A "loads and core guard/command/tools work" port could be ~1â€“1.5 days, but with review/dispatch/cross-session state degraded â€” not parity.

## 6. Recommended port path

1. Apply `_probe/flowgate-0.4.0-rc.1-bump.patch`; add `@deepseek-ai/dsh-session-store` (peer, optional) and matching devDep; use pnpm (repo manager) and update `pnpm-workspace.yaml` `minimumReleaseAgeExclude` to 0.4.0-rc.1; verify `verify:compat` against a disposable profile, never the daily profile.
2. `src/host/adapters/session-record.ts`: resolve `appendPluginRecord` from `@deepseek-ai/dsh-session-store`; keep fallback; update doctor text/tests.
3. Subagent: replace `list()` with `getProvider('spawn')`/`getProvider('local')`; flatten `startActivation` calls; design B4 replacement (prefer an explicit schema-validated result tool or strict JSON contract), update executor/reviewer preset prompts and `parseExecutorSummary`/`parseReviewResult`/tests.
4. Delegation: drop `presentAs`; stop denying `run_code`; replace `schemas` with `getAll(scope)` or keep per-name fallback; live-check that `tools/pre-execute` + `tools.guard` cover PTC nested calls.
5. Re-run a secret-free host smoke in an isolated scratch profile and verify client slots/projection/commands; then update `docs/compat`, `CHANGELOG.md`, and the compatibility script.

## 7. Artifacts

- `_probe/flowgate-0.4.0-rc.1-bump.patch` â€” minimal manifest diff (verified with `git apply --check --reverse`).
- `_probe/package.orig.json`, `_probe/package.minimal-bump.json`, `_probe/package.probe-installed.json` (includes extra peer devDeps added only to run tests).
- `_probe/logs/` â€” baseline- and bumped-install/typecheck/build/test/lint/verify logs.
- `_dsh-runtime/` â€” extracted 0.4.0-rc.1 runtime packages (JS).
- `_probe/types-ref/` â€” npm 0.4.0-rc.1 packages used for `.d.ts` inspection.
- `_probe/asar.mjs`, `_probe/list-asar.mjs`, `_probe/extract-runtime.mjs`, `_probe/make-minimal.mjs`, `_probe/asar-inventory.txt`.

---

## Appendix — manifest-bump patch (verified in scratch, not applied here)

```diffdiff --git a/package.json b/package.json
index 5e87249..2e401f2 100644
--- a/package.json
+++ b/package.json
@@ -30,7 +30,7 @@
   ],
   "engines": {
     "node": "^22.19.0 || >=24.0.0",
-    "dsh": ">=0.2.1-rc.5 <0.3.0"
+    "dsh": ">=0.4.0-rc.1 <0.5.0"
   },
   "dsh": {
     "manifestVersion": 1,
@@ -71,8 +71,8 @@
     "eval:collate": "node scripts/collate-evaluation.mjs"
   },
   "devDependencies": {
-    "@deepseek-ai/dsh-session": "0.2.1-rc.5",
-    "@deepseek-ai/dsh-tools": "0.2.1-rc.5",
+    "@deepseek-ai/dsh-session": "0.4.0-rc.1",
+    "@deepseek-ai/dsh-tools": "0.4.0-rc.1",
     "@types/node": "^26.6.6",
     "@types/react": "^18.3.31",
     "@types/react-dom": "^18.3.7",
@@ -86,8 +86,8 @@
     "yaml": "^2.9.1"
   },
   "peerDependencies": {
-    "@deepseek-ai/cordis": ">=4.0.2 <5.0.0",
-    "@deepseek-ai/dsh-session": ">=0.2.1-rc.5 <0.3.0"
+    "@deepseek-ai/cordis": ">=4.3.0 <5.0.0",
+    "@deepseek-ai/dsh-session": ">=0.4.0-rc.1 <0.5.0"
   },
   "peerDependenciesMeta": {
     "@deepseek-ai/cordis": {
```
