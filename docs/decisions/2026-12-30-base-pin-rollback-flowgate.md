# Base pin rollback: DSH 0.2.1-rc.5 is the base for FlowGate 0.1.0

- **Recorded:** 2026-12-30 (working date)
- **Authority:** human owner (Jason Trindade), owner message of 2026-12-30:
  > "That was already listed in the repository that Flowgate was pinned to an earlier state so we need to roll back to that pinned version and thats the base. 10 minutes engineering time."
- **Status:** **Owner-directed base decision, implemented and proven at boot on the pinned runtime.** This supersedes the forward-port assumption in the base-assembly records: the base is rolled back to the earlier DSH state that FlowGate 0.1.0 was built and verified against, instead of porting FlowGate to DSH 0.4.0-rc.1.
- **Related:** [2026-12-30-super-container-product-bundle.md](2026-12-30-super-container-product-bundle.md); [base assembly evidence](../audits/aios-base-platform-assembly-2026-12-30.md); [FlowGate candidate record](../audits/aios-flowgate-candidate-record-2026-12-30.json); [0.4 port probe](../audits/aios-flowgate-0.4-port-probe-2026-12-30.md) (kept as future-upgrade evidence only); K-784, K-785, K-786.
- **Task:** P-22 / G-202 / T-869.

## Decisions

| ID | Decision |
|---|---|
| D-BASE-01 | **The base platform is pinned to DSH `0.2.1-rc.5`.** FlowGate 0.1.0 declares `engines.dsh ">=0.2.1-rc.5 <0.3.0"`, and FlowGate's own compatibility record (`docs/compat/0.2.1-rc.5.md` in the FlowGate repository) verifies against the DSH `0.2.1-rc.5` desktop runtime. That pinned state is the base; porting FlowGate forward to 0.4.0-rc.1 is deferred and is not the base path. |
| D-BASE-02 | **The pinned base runs from an isolated runtime, home and source tree under `~/.dsh-pin-0.2.1`.** Its `DSH_HOME` is `~/.dsh-pin-0.2.1/home`; the daily 0.4.0-rc.1 desktop and its `~/.dsh` profiles are untouched. A launcher `~/.dsh-pin-0.2.1/dsh-pin.cmd` sets `DSH_HOME` and runs the pinned CLI (`@deepseek-ai/dsh@0.2.1-rc.5` from npm). |
| D-BASE-03 | **Three fresh profiles were created on the pinned runtime from the shipped `web` template**, matching FlowGate's recommended profile set: `aios-base` (base profile, published `dsh-flowgate@0.1.0`), `flowgate-dev` (`link:` to the built local FlowGate source at `~/.dsh-pin-0.2.1/src/dsh-flowgate`, main `0ac2d48`), and `flowgate-dogfood` (`file:` the packed tarball `dsh-flowgate-0.1.0.tgz`). All three boot and serve the web shell with FlowGate's client surface. |
| D-BASE-04 | **Installing FlowGate into a pinned profile uses the 0.2.1 CLI.** The pinned CLI's plugin manager calls `pnpm add` without root-workspace flags, and the available pnpm 9.15.9 refuses a root add for the profile's `pnpm-workspace.yaml`; passing `-w` to `dsh plugin ... add -w <spec>` makes the install succeed. FlowGate's dev source is installed and built with `npm install --legacy-peer-deps` and `npm run build` (pnpm 9 cannot read that repo's workspace file); dogfood is packed with `npm pack`. These are tooling details, not repository code changes. |
| D-BASE-05 | **Boot proof is not full feature proof.** For `aios-base`, `flowgate-dev` and `flowgate-dogfood`, authenticated GET returned HTTP 200 and the served HTML contained FlowGate client markers; unauthenticated GET returned 401. The FlowGate host tools/preset appear in `--dump-config`. A live gating session (FlowGate enable card, tool guard denial, workflow) has not been exercised end-to-end. |
| D-BASE-06 | **The current native AI OS plugin is not part of the pinned base yet.** `@local/dsh-aios-desktop-native` declares `engines.dsh ">=0.4.0-rc.1 <0.5.0-0"`, so it targets the 0.4 runtime and was not installed into the 0.2.1 pinned base. Accounts, Shell UI, Container/Super Container, "Built With Containers" apps and marketplace are therefore not yet present on the pinned base; bringing the existing codebase to the pinned base (roll back/adapt) is the next slice. |
| D-BASE-07 | **The 0.4 port probe is retained as future-upgrade evidence, not as the current base path.** Its five runtime breaks and 3–5 engineer-day estimate describe what a later upgrade to 0.4.0-rc.1 would take; they do not block the pinned 0.2.1-rc.5 base. |

## Reproduce the pinned base

```powershell
# 1. Run a profile on the pinned runtime (isolated home; desktop untouched)
& "$env:USERPROFILE\.dsh-pin-0.2.1\dsh-pin.cmd" --profile aios-base --no-open --port 0

# 2. Inspect the composed FlowGate plugin
& "$env:USERPROFILE\.dsh-pin-0.2.1\dsh-pin.cmd" --profile aios-base --dump-config

# 3. Add FlowGate to another pinned profile (with pnpm 9 in PATH)
& "$env:USERPROFILE\.dsh-pin-0.2.1\dsh-pin.cmd" plugin --profile <name> add -w dsh-flowgate@0.1.0
```

Pinned runtime facts: `@deepseek-ai/dsh@0.2.1-rc.5` installed from npm into `~/.dsh-pin-0.2.1/runtime`; node `v24.6.0`; `dsh-pin.cmd --version` prints `0.2.1-rc.5`.

## Open next steps on the pinned base

- Exercise a real FlowGate gating session on `aios-base` (enable card, blocked write without an active change, approval card) and record the live proof.
- Roll back/adapt the existing native AI OS codebase to the pinned 0.2.1 base (or decide which base surfaces are rebuilt there), then prove accounts, Shell UI, Container + Super Container, apps and marketplace on the pinned runtime.
- Keep the daily desktop on 0.4.0-rc.1 separate; do not merge the pinned home into `~/.dsh`.
