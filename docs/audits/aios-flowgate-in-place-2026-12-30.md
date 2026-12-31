# FlowGate in place — test evidence (pinned base)

- **Recorded:** 2026-12-30 (working date); operations 20:28–20:37 local (2026-12-31T04:28–04:37Z).
- **Authority:** owner direction [2026-12-30-flowgate-in-place-owner-direction.md](../decisions/2026-12-30-flowgate-in-place-owner-direction.md) (D-FLOWGATE-01..06): use FlowGate's working part now; test with FlowGate in place; fix what fails.
- **Environment:** pinned DSH `0.2.1-rc.5` runtime at `~/.dsh-pin-0.2.1/runtime`, pinned home `~/.dsh-pin-0.2.1/home`, profile `aios-base` with FlowGate `0.1.0` (source `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`), workspace `C:\Apps\ai-os-desktop-2027`. Daily `~/.dsh` profiles and the running 0.4 desktop were not modified.
- **Browser:** a fresh Edge window opened for this test only (`http://127.0.0.1:56880`); the existing user Edge window was not navigated.

## 1. What was done

1. Launched the pinned `aios-base` host (`--no-open --port 56880`, `DSH_HOME=~/.dsh-pin-0.2.1/home`, cwd = repo).
2. In the pinned web UI, added the workspace `ai-os-desktop-2027` (workspace registry entry confirmed at `C:\Apps\ai-os-desktop-2027`), selected its session, dismissed the "Get started" credential dialog and clicked **Enable FlowGate**.
3. Found the first trial had bound FlowGate to the pre-existing `Default workspace` session (`C:\Users\jason\OneDrive\Documents\deepseek-harness\default-workspace`), created a `.flowgate/` there and a ledger key at `~/.dsh/flowgate/ledger.key`; then:
   - recorded the FlowGate 0.1.0 single-main-session limitation and the home-relative ledger-key path (findings F-FLOWGATE-01/02 below);
   - removed the stray `Default workspace/.flowgate` and the created `~/.dsh/flowgate` key directory (verified paths/timestamps; daily home restored);
   - patched `~/.dsh-pin-0.2.1/home/profiles/aios-base/cordis.patch.yml` to pass `ledgerKeyPath: C:/Users/jason/.dsh-pin-0.2.1/home/flowgate/ledger.key` and `takeover: enforce`;
   - removed the repo `.flowgate/` from the first trial, restarted the pinned host, reloaded the browser (workspace `ai-os-desktop-2027` session restored), and clicked **Enable FlowGate** again.
4. Verified `.flowgate/`, the signed ledger entry, the isolated key location, and the live FlowGate panel. Corrected the detected test command in `.flowgate/config.yaml` and `.flowgate/project.md`.
5. Extended the governance graph builder to project `.flowgate/` read-only/keyless, added the live-state test, rebuilt the graph and re-ran the repository gates.

## 2. Observed state (repo, after re-init)

`.flowgate/` contains `config.yaml`, `project.md`, `README.md`, `.gitignore` (`*`), and `state/ledger.jsonl`, plus empty `archive/ changes/ fixes/ incidents/ metrics/ rules/ specs/ state/ worktrees/` directories.

`.flowgate/config.yaml` (start):
```yaml
levels:
  complexity: auto
  risk: auto
dispatch: auto
commands:
  test: node --disable-warning=ExperimentalWarning --test
```

`.flowgate/project.md`: title `项目上下文：@local/dsh-aios-desktop-native`; stack `Node.js 项目（@local/dsh-aios-desktop-native@0.1.0）`; command row `| test | node --disable-warning=ExperimentalWarning --test |`; generated `2026-12-30T20:35:15-08:00`.

`.flowgate/state/ledger.jsonl`:

```json
{"seq":1,"at":"2026-12-30T20:35:15-08:00","type":"flow.init","data":{"root":"C:/Apps/ai-os-desktop-2027","stack":"node","commands":{"test":"npm test"}},"prev":"genesis","mac":"f31b62e19a4fb718dc9979fb1bc92369043ff4c56e1a25b92561bae5697904bb"}
```

(The entry records the command detected at init time; the config/project command was corrected afterwards as stated above.)

- Pinned ledger key: `~/.dsh-pin-0.2.1/home/flowgate/ledger.key`, created `2026-12-30T20:34:49-08:00` (the host launch); **content never read or printed**.
- Daily `~/.dsh/flowgate`: **absent** after cleanup.
- Pinned web UI (FlowGate panel): `FlowGate` sidebar open; banner/hint changed from "FlowGate is not enabled — one-click enable below / No pipeline data yet" to live pipeline; header `Updated 2026-12-30T20:35:15-08:00`; `Scoping`, `0/7 done`; seven-stage pipeline `0 Scoping … 6 Ship`; Ledger tab reports "No changes yet". This is host-level live evidence bound to the repo session.

## 3. Governance graph live projection (build `b_f9bdf6d9aa0341f3`)

- Build from the pinned sources plus the repo `.flowgate/`: **625 nodes, 1,428 edges**, content digest `62f0cf6c811d63a0cfff134b14712346c121086da95f6c0b675faab03e70f987`.
- Statuses: `VERIFIED` 132, `UNVERIFIED` 297, `source-only` 188, `DESIGN` 8.
- FlowGate live nodes (source `FLOWGATE-LIVE`, family `flowgate-live-state`): `flowgate:live:project` (FlowGateProject, VERIFIED), `flowgate:live:config` (FlowGateConfig, VERIFIED), `flowgate:live:ledger` (FlowGateLedger, UNVERIFIED), `flowgate:live:ledger:1` (FlowGateLedgerEntry, UNVERIFIED). Edges: `HAS_FLOWGATE_PROJECT`, `CONFIGURED_BY`, `HAS_LEDGER`, `HAS_EVENT`, `USES_EVENT_TYPE` (→ static `flowgate:eventtype:flow.init`), `INITIALIZED_PROJECT`, one each.
- `flowgate.live-state` is now a **passing integrity check**: "FlowGate initialized in place at .flowgate: project.md and config.yaml observed; ledger 1 entry/entries (head seq 1); changes 0; HMAC not verified (builder keyless)." Integrity **7/7** pass.
- Gaps remain **16**: the previous 16 minus `flowgate.live-state`, plus `flowgate.hmac-unverified` (live ledger has 1 entry; builder did not verify HMAC/chain authentication; owner-gated). `flowgate.runtime-binding` and `flowgate.schema-versioning` remain.
- Build metadata: `flowgate_head=seq:1:unverified`, `hmac_verified=0` (the builder reads no key). The `.flowgate` state is read-only; `.flowgate/.gitignore` keeps it out of git, so it is local evidence, not a committed source.
- Tests: `test/governance-graph.test.mjs` **5/5** (new test covers live project/config/ledger/entry, observed status, HMAC-unverified gap, event-type link and base-name-only root).

## 4. Findings surfaced by testing

- **F-FLOWGATE-01 — Ledger key path ignores `DSH_HOME`.** FlowGate 0.1.0 host resolves the default key at `os.homedir()/.dsh/flowgate/ledger.key` (`src/host/runtime.ts`), so the first pinned run created a key under the daily home. Fixed for this profile with the `ledgerKeyPath` override in `cordis.patch.yml`; no key content was read. Recommend FlowGate respect `DSH_HOME` by default.
- **F-FLOWGATE-02 — One main session per host process.** `bindMainAgent` binds the first root agent; later main sessions are marked inert (documented in `runtime.ts`). The first loaded session was DSH's `Default workspace`, so FlowGate initialized the wrong project until the host was restarted with the repo session first. Operationally: start the pinned host with the intended workspace active; multi-workspace FlowGate needs a FlowGate change.
- **F-FLOWGATE-03 — Init test command was incomplete.** `/flow init` detected `npm test`; this repo's `npm test` runs only `node scripts/verify.mjs`, not the test suite. Corrected to `node --disable-warning=ExperimentalWarning --test` in `.flowgate/config.yaml` and `project.md`.
- **F-FLOWGATE-04 — Draft project knowledge is thin.** `project.md` lists module responsibilities as 待确认 and commands as only `test`; owner/agent review needed before large changes rely on it. No blocker to initializing or running the host.

## 5. Not yet verified (honest boundary)

- **No model-driven agent turn was run.** The pinned home has no model credentials: `Select model` showed "No models available" and the "Get started" dialog asks to sign in or add an API key. Consequently `R-NO-CHANGE` write denial, change creation, G1/G3/G6 human approval cards, `flow_verify` receipts, repair lane and delivery were **not exercised** in the live host during this test.
- To continue the test: sign in / add a model credential in the pinned host window (or configure a model for `aios-base`), then run the steps in the decision record §"Next test". The host is a local managed background process on `http://127.0.0.1:56880` (fresh token printed in its startup log; token not stored here).
- No Container/Worker/ExecutionEvent runtime binding; no HMAC verification by the builder; no conformance or full-integration claim.
