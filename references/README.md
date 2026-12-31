# Pinned external repositories

This folder holds local, reviewable copies of the external repositories this project pins. Each copy lives in its own folder with a `PIN.json` manifest (origin, commit, tree hash, version, license and snapshot scope). They are snapshots for reading and for the FlowGate pinned-base setup, not installations: DSH profiles load the pinned runtime from the isolated pinned home, never from here.

| Folder | Upstream | Commit | Version | Snapshot scope |
|---|---|---|---|---|
| `deepseek-harness/` | `deepseek-ai/deepseek-harness` | `a27af8b2726eccfcbdbffc1c79b5100248bb81bc` | `0.4.0-rc.1` | Full working tree without `.git` (the `ai-os-bundle/repos/deepseek-harness` pinned checkout) |
| `deepseek-harness-0.2.1/` | `deepseek-ai/deepseek-harness` | `b830ec950faba0a46dda564be3e2d854afed94f1` (tag `dsh-v0.2.1-rc.5`) | `0.2.1-rc.5` | Sparse checkout: `docs/`, `website/` and root metadata; source packages were not materialized offline |
| `dsh-flowgate/` | `ChthollyWn/dsh-flowgate` | `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384` | `0.1.0` | Source, built `lib/`, docs, tests, scripts and the 15 built-in skills; excludes `.git`, `node_modules`, `lib.tmp` and the packed tarball |

## Why two DeepSeek Harness commits

- **`a27af8b2` (0.4.0-rc.1)** is the runtime the daily AI OS Desktop installation runs and the checkout used by the AI OS planning/grounding evidence. It is the source reference for the container grounding map.
- **`b830ec95` (0.2.1-rc.5)** is the owner-directed base for FlowGate 0.1.0 (`D-BASE-01`). FlowGate declares `engines.dsh ">=0.2.1-rc.5 <0.3.0"`; the pinned runtime under the isolated pinned home is built from this release. The local clone is a sparse docs checkout, so the committed copy carries the pinned documentation and site, with source-contract citations resolved through the pinned runtime's installed packages (or the GitHub permalink at the commit).

## Rules

- A newer upstream commit is a **new pin**, not an automatic update. Do not `git pull` or overwrite these folders in place.
- Every citation into these folders includes the commit from `PIN.json`; a permalink to a moving branch is not a pin.
- These copies are not installed into `~/.dsh` and are not the FlowGate `.flowgate/` project state. FlowGate records live only in `.flowgate/`.
- Licenses: DeepSeek Harness is MIT (`deepseek-harness/LICENSE`, `deepseek-harness-0.2.1/LICENSE`); FlowGate is MIT (`dsh-flowgate/LICENSE`, with `THIRD_PARTY_NOTICES.md`).
