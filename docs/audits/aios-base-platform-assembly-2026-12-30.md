# Base platform assembly — fresh-profile boot and FlowGate compatibility evidence

- **Recorded:** 2026-12-30 (working date)
- **Authority:** human owner (Jason Trindade), 2026-12-30:
  > "we needed to re-organize the current system so that it was built on the DSH Shell and utilized the existing code base and also integrated the flowgate plugin for gating into the base platform ... Defining the account and user management systems as well as the gating, shell UI, Container, apps (Built With Containers), and app marketplace is the critical group ... my goal is to assemble this bundle from a fresh install on a new profile along with the recommended dog food and dev profiles from flowgate. If this base wont build, nothing will work."
  >
  > "And you can create the container that houses it. We should probably support a super container now that I think about it. So you create the containers for each repo and they are part of the super container which is the product we ship."
- **Status note only — not scope authority:** this is execution evidence for the owner-directed base build. It does not approve a plan or close T-866. The Super Container direction is recorded in [2026-12-30-super-container-product-bundle.md](../decisions/2026-12-30-super-container-product-bundle.md).
- **Task:** P-22 / G-202 / T-869 (base platform assembly); G-201/T-868 (six-role/Workers/Super Container model).
- **Environment:** DSH `0.4.0-rc.1`; workspace baseline `0affd53`; daily `desktop` profile untouched.

> **Owner correction, 2026-12-30:** the owner directed that the base is the earlier pinned state FlowGate was built against, not a forward port: *"That was already listed in the repository that Flowgate was pinned to an earlier state so we need to roll back to that pinned version and thats the base. 10 minutes engineering time."* The base was therefore rolled back to **DSH 0.2.1-rc.5** on an isolated runtime/home, with FlowGate 0.1.0 installed in `aios-base`, `flowgate-dev` and `flowgate-dogfood`. Section 8 records the proof; sections 2–4 (0.4.0-rc.1 exploration and the forward-port probe) are retained as history and future-upgrade evidence. The base decision is [2026-12-30-base-pin-rollback-flowgate.md](../decisions/2026-12-30-base-pin-rollback-flowgate.md).

## 1. Fresh profiles created

Created from the shipped `web` template with `dsh --profile <name> --from-default-profile web --dump-config` (exit 0). Each profile initially contained only the `@deepseek-ai/dsh-base` and `@deepseek-ai/dsh-web-app` bundles, no added dependencies.

| Profile | Template source | Current bundle state | Purpose |
|---|---|---|---|
| `aios-base` | shipped `web` template | `dsh-base`, `dsh-web-app`, plus linked existing native plugin `@local/dsh-aios-desktop-native` | Base platform assembly under test |
| `flowgate-dev` | shipped `web` template | `dsh-base`, `dsh-web-app` only; FlowGate install rejected | FlowGate development profile |
| `flowgate-dogfood` | shipped `web` template | `dsh-base`, `dsh-web-app` only; FlowGate not attempted | FlowGate dogfood profile |
| `desktop` (daily) | — | Unchanged | Daily use; never linked to scratch source |

## 2. Boot test 1 — bare fresh base (`aios-base`, before native plugin)

- Launched `dsh --profile aios-base --no-open --port 0` as a managed background process.
- Host printed its local Web UI URL on an ephemeral loopback port; unauthenticated GET returned **401 Unauthorized** (expected), authenticated GET returned **200**, `text/html; charset=utf-8`, **52,213 bytes**.
- No startup error lines were logged. Process stopped; boot log (which contained the access URL) deleted; port verified closed.
- **Result:** the fresh DSH base + web-app profile **boots**. This proves the upstream shell, not the AI OS accounts/Container/apps/marketplace features (which are not yet split out as bundles).

## 3. Boot test 2 — fresh base + existing native codebase (`aios-base`)

- Added the existing plugin to the isolated profile only: `dsh plugin --profile aios-base add link:<workspace repo>`. Result exit 0; `aios-base/package.json` gained `"@local/dsh-aios-desktop-native": "link:<workspace repo>"` and the bundle list gained `@local/dsh-aios-desktop-native`. `desktop` was not modified.
- Launched `dsh --profile aios-base --no-open --port 0`. Authenticated GET returned **200**, `text/html; charset=utf-8`, **52,720 bytes**; page title `DeepSeek Harness`; unauthenticated GET 401.
- The served HTML contained `aios`, `aios-desktop` and `dsh-aios-desktop-native` markers (5 occurrences each), confirming the native plugin's client surface is injected into the base shell. No startup error lines were logged. Process stopped; boot log deleted.
- **Result:** the existing native plugin links into the fresh profile and the combined profile **boots and serves the web shell**. This is a boot/load proof only: interactive verification of accounts, Shell UI, Containers, “Built With Containers” apps, marketplace and gate enforcement on this fresh profile has **not** yet been performed, and no claim is made that they are fully functional on the fresh base.

## 4. FlowGate compatibility — blocked at install

### Published package

Command attempted in the isolated profile:

```
dsh plugin --profile flowgate-dev add dsh-flowgate@0.1.0
```

Result: **exit 1, nothing installed**; `flowgate-dev/package.json` remained unchanged (no dependencies, bundles `dsh-base` + `dsh-web-app`). Host diagnostic:

> `installation rejected: Plugin dsh-flowgate@0.1.0 is incompatible with dsh 0.4.0-rc.1: requirements {"engines.dsh":">=0.2.1-rc.5 <0.3.0"}. Running it may cause crashes or data loss. Update the plugin or install a plugin version compatible with this dsh runtime. ... Exact-version exemption: not active. ... nothing was installed.`

The 0.4.0-rc.1 host also offers an exact-version exemption (`allow-version ... --accept-risk`). **No exemption was requested or applied**: accepting a risk of crashes/data loss is not a base build fix.

### Repository `main` (read-only clone inspection)

- `dsh-flowgate` on npm has only `0.0.0-stage` and `0.1.0`; repo `main` HEAD at inspection `0ac2d48` still declares version `0.1.0`, `engines.dsh ">=0.2.1-rc.5 <0.3.0"`, peer `@deepseek-ai/dsh-session ">=0.2.1-rc.5 <0.3.0"`, devDeps on DSH `0.2.1-rc.5`.
- The repo README and compatibility docs state Host compatibility as DSH `>=0.2.1-rc.5 <0.3.0`; the source has extensive 0.2/0.3-era surface (149 source files per README).
- **Conclusion:** FlowGate is not installable on the 0.4.0-rc.1 base as published, and `main` is not yet a 0.4 build. A real port (engine/peer ranges plus any host/client API changes, then build and verification) is required before FlowGate can be used for gating in the base platform. `flowgate-dev` and `flowgate-dogfood` therefore exist as fresh empty base profiles, not yet FlowGate-enabled.

### Port-feasibility probe (2026-12-30, scratch only)

A separate scratch probe (FlowGate `main` `0ac2d48`, DSH `0.4.0-rc.1` public packages and the installed runtime) found that **a manifest bump alone is not sufficient**. Full evidence: [aios-flowgate-0.4-port-probe-2026-12-30.md](aios-flowgate-0.4-port-probe-2026-12-30.md) (includes the verified manifest-bump patch; it was not applied to the workspace).

- **Bump result:** updating `engines.dsh`/peers/devDeps to 0.4.0-rc.1 lets the scratch copy install, typecheck, build, lint and pass client-bundle verification. Its test suite reports 10 failed / 1866 passed, matching the original baseline's 10 failed / 1865 — the suite uses a fake `ctx` and does **not** prove runtime compatibility.
- **Runtime breaks found:**
  1. Session plugin-record API moved from the DSH session package to the session-store package; FlowGate caches `null` and stops writing its state/ledger, silently losing cold resume/fork state.
  2. `ctx.subagents.list()` was removed; FlowGate's review capability and subagent dispatch degrade to unavailable.
  3. Activation spec is flat in 0.4.0; FlowGate still sends a nested `request` object, so executor/reviewer starts would throw.
  4. `outputSchema` / structured subagent results were removed; FlowGate's executor summaries and review verdicts would be empty and need a replacement schema-validated contract (largest item).
  5. Delegation/guard drift: missing `presentAs`/`schemas` degrade silently, and the `run_code` deny interaction with the 0.4.0 `restrict` API needs a live PTC check.
- **Effort estimate:** roughly **3–5 focused engineer-days** for parity; a "loads + core guard/commands/tools" port is about 1–1.5 days but leaves review, dispatch and cross-session state degraded. No live host session was run in the probe; the port must be verified in `flowgate-dev` and then `flowgate-dogfood`.
- **Decision:** no version exemption was granted or requested. FlowGate integration proceeds via a real 0.4 port, not by accepting the risk warning.

## 5. Super Container direction (recorded, not implemented)

Owner clarified that per-repository Containers are parts of a product-level **Super Container** that is the shipped product. Decision **D-SUPERCONTAINER-01..07** / **D-CONTAINER-13** in [2026-12-30-super-container-product-bundle.md](../decisions/2026-12-30-super-container-product-bundle.md) records: product Super Container is first-class; each repo gets a child Container with pinned resources; the product ships as the Super Container (member Containers + pinned resources + product manifest); containment grants no implicit access; ownership/management stay human; Kernel/Shell platform Containers remain Super-Admin-owned; existing standalone Containers stay valid. Current `lib/containers.js` still lacks `kind`, parent/member relation and product/release fields, so this is design-only until the T-868/base slice implements it.

## 6. What is proven vs not proven

| Claim | Status |
|---|---|
| Fresh `aios-base` profile from shipped template boots and serves Web UI on DSH 0.4.0-rc.1 | **Proven** (200 authenticated GET; 401 unauthenticated; log clean) |
| Existing native plugin links into `aios-base` and its client surface is served | **Proven at boot/load level** (bundle listed, HTML markers, HTTP 200); feature interaction not yet exercised |
| `flowgate-dev` / `flowgate-dogfood` profiles created from shipped template | **Proven** (package.json / bundles inspected) |
| FlowGate installed and gating in the fresh base | **Not achieved** — install rejected; real 0.4 port required |
| Accounts, gating, Shell UI, Container, apps, marketplace split into base bundles and verified | **Not achieved** — currently the existing native plugin is linked whole into the fresh profile; extraction/split not done |
| Super Container schema/implementation | **Not achieved** — direction recorded; no code/schema yet |
| Daily `desktop` profile unchanged | **Maintained** — no edits to its package.json/cordis.yml; test used only `aios-base` |

## 7. Next steps

1. Port FlowGate to DSH 0.4.0-rc.1 per the probe report (or obtain a 0.4-compatible release): manifest bump, session-store API, subagent provider/flat spec/structured-result replacement, delegation guard, then install into `flowgate-dev` and verify the gating tools/host actually load; only then promote through `flowgate-dogfood`. Budget roughly 3–5 engineer-days for parity.
2. Turn the fresh profile's linked monolith into the declared base bundle set (accounts/roles, FlowGate gating integration, Shell UI, Container service with Super Container, “Built With Containers” apps, marketplace) and prove each loads with automated plus live checks.
3. Implement the Super Container + six-role/Worker schema and migrations before claiming product ship capability.
4. Record review for the base-assembly plan; do not report T-866 closed.

## 8. Pinned base rollback — DSH 0.2.1-rc.5 with FlowGate (owner-directed, 2026-12-30)

The owner directed the base back to FlowGate's pinned state. FlowGate 0.1.0 declares `engines.dsh ">=0.2.1-rc.5 <0.3.0"` and its repository compatibility record (`docs/compat/0.2.1-rc.5.md`) verifies against the DSH **0.2.1-rc.5** runtime. Decision: [2026-12-30-base-pin-rollback-flowgate.md](../decisions/2026-12-30-base-pin-rollback-flowgate.md), D-BASE-01..07.

### 8.1 Pinned runtime and isolation

- Installed `@deepseek-ai/dsh@0.2.1-rc.5` from npm into an isolated runtime at `~/.dsh-pin-0.2.1/runtime` (684 packages, `npm install` exit 0). `dsh-pin.cmd --version` prints `0.2.1-rc.5`; node is `v24.6.0`.
- Pinned home is `~/.dsh-pin-0.2.1/home` (`DSH_HOME`); the daily 0.4.0-rc.1 desktop and its `~/.dsh` profiles were not touched.
- Launcher: `~/.dsh-pin-0.2.1/dsh-pin.cmd` sets `DSH_HOME` and runs the pinned CLI. FlowGate source used by the dev profile lives at `~/.dsh-pin-0.2.1/src/dsh-flowgate`.

### 8.2 Profiles created from the shipped web template (pinned CLI)

All three were created with `--from-default-profile web` (exit 0) and start with `@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`.

| Profile | FlowGate source | Install result |
|---|---|---|
| `aios-base` | published npm `dsh-flowgate@0.1.0` | exit 0 via `plugin --profile aios-base add -w dsh-flowgate@0.1.0`; `package.json` dependency `dsh-flowgate: 0.1.0`, bundle list includes `dsh-flowgate` |
| `flowgate-dev` | `link:` local built source (`~/.dsh-pin-0.2.1/src/dsh-flowgate`, main `0ac2d48`) | source `npm install --legacy-peer-deps` exit 0, `npm run build` exit 0 (`lib/host.js` 1,355,700 bytes; `lib/client.js` 389,466 bytes); profile add exit 0 |
| `flowgate-dogfood` | `file:` packed tarball `dsh-flowgate-0.1.0.tgz` (1,235,505 bytes) | `npm pack` + profile add exit 0; dependency resolved to `dsh-flowgate 0.1.0` |

- `--dump-config` for all three exits 0 and contains the `dsh-flowgate` plugin, engineering preset, persona and FlowGate tool entries (20 FlowGate-matching lines each in the dev/dogfood dump).
- pnpm 9.15.9 in PATH rejects a root add on the profile's `pnpm-workspace.yaml` with `ERR_PNPM_ADDING_TO_ROOT`; passing `-w` to `dsh plugin ... add` succeeds. pnpm 9 also rejects FlowGate's workspace file (`packages field missing or empty`), so the dev build and dogfood pack used npm; this is recorded in D-BASE-04.

### 8.3 Boot results on the pinned runtime

| Profile | Command (via `dsh-pin.cmd`, or `DSH_HOME=... node <pinned bin>`) | Authenticated GET | FlowGate markers in HTML | Unauthenticated GET | Startup log |
|---|---|---|---|---|---|
| `aios-base` | `--profile aios-base --no-open --port 0` | **200**, `text/html; charset=utf-8`, 38,319 bytes | `flowgate` / `FlowGate` / `dsh-flowgate`: 5 each | 401 | clean; server stopped and log deleted |
| `flowgate-dev` | `--profile flowgate-dev --no-open --port 0` | **200**, 38,319 bytes | 5 | not separately probed on this profile | clean; server stopped and log deleted |
| `flowgate-dogfood` | `--profile flowgate-dogfood --no-open --port 0` | **200**, 38,319 bytes | 5 | not separately probed on this profile | clean; server stopped and log deleted |

Test servers were stopped and their boot logs (which contain the access URL) deleted; listening ports verified closed.

### 8.4 What is proven / not proven on the pinned base

| Claim | Status |
|---|---|
| DSH 0.2.1-rc.5 pinned runtime runs from an isolated home; desktop 0.4 untouched | **Proven** |
| Three fresh profiles created from the shipped web template on the pinned runtime | **Proven** |
| FlowGate 0.1.0 installed in `aios-base`; dev source built and linked in `flowgate-dev`; packed tarball installed in `flowgate-dogfood` | **Proven** (install + `--dump-config` exit 0) |
| Pinned `aios-base` / `flowgate-dev` / `flowgate-dogfood` boot and serve the web shell with FlowGate client surface | **Proven at boot/load level** (HTTP 200, markers, clean logs) |
| A live FlowGate gating session (enable card, write blocked without an active change, approval card, workflow) | **Not yet exercised** |
| Existing native AI OS plugin on the pinned base | **Not present** — it targets DSH 0.4 (`engines.dsh >=0.4.0-rc.1 <0.5.0-0`) and was not installed into 0.2.1. Accounts, Shell UI, Container/Super Container, apps and marketplace still need to be brought onto the pinned base. |

### 8.5 Next on the pinned base

1. Run a real FlowGate gating session on `aios-base` and record the live denial/approval evidence.
2. Roll back/adapt the existing native codebase to the 0.2.1 pinned base (or decide which surfaces are rebuilt on it); then prove accounts, Shell UI, Container + Super Container, apps and marketplace there.
3. Keep the earlier 0.4 forward-port probe as future-upgrade evidence only; do not port FlowGate forward for the pinned base.

### 8.6 Pin corrections and governance redirect (owner-directed, 2026-12-30)

- **FlowGate pin:** all three profiles now install the same FlowGate source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` (built `lib/host.js` SHA-256 `ed727c39…`; installed README 50,953 bytes). `aios-base` was switched from npm `0.1.0` (older tag commit `c193e980…`, README 27,509 bytes) to the pinned source tarball; `--dump-config` still exits 0 with 20 FlowGate-matching lines, and a fresh boot returned HTTP 200 / 38,319 bytes / FlowGate markers 5.
- **DSH source + docs pin:** `deepseek-ai/deepseek-harness` at tag `dsh-v0.2.1-rc.5` = `b830ec950faba0a46dda564be3e2d854afed94f1`; sparse checkout at `~/.dsh-pin-0.2.1/refs/deepseek-harness` contains `docs/` (779 files) and `website/` (32 files). The DSH API and public repo place the docs in the source repo at the same commit; no separate public `deepseek-ai` docs repo was found. `ai-os-bundle/docs/pins.json` is pinned at `a27af8b2` (0.4.0-rc.1) and is stale for this base.
- **Governance Container pins:** AIOS Governing Documents, AGAF v2.2 + DEK, TRACE, Agent Governance Foundation AAP and Agile AI Foundation are pinned in `docs/audits/aios-governance-container-pins-2026-12-30.json`; adoption recorded in `docs/decisions/2026-12-30-approved-governance-adoption.md`. The live Governance Container record is **not** written (current Container model cannot hold associations/multiple committed repos/document hashes; pinned base has no Container service).
- **Agent-loop parity:** recorded separately in `docs/audits/aios-agent-loop-parity-2026-12-30.md`; FlowGate is installed but not initialized, so parity is not yet established.
