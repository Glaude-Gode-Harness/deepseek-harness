# FlowGate in place — owner direction to use the working part now

- **Recorded:** 2026-12-30 (working date; test operations 20:28–20:37 local / 2026-12-31T04:28–04:37Z).
- **Authority:** human owner (Jason Trindade), owner message of 2026-12-30:
  > "I want to go over these gaps. Just because flow gate is not 100% ready to integrate does not mean I am not using it. It means that I am going to use the part of it that works. I Want to test the system with flowgate in place, if it does not work, we will address it. There is no reason not to implement it now."
- **Status:** **Owner direction recorded and implemented in the pinned test environment.** FlowGate 0.1.0 is enabled and initialized in this repo on the pinned `aios-base` profile; the governance graph now projects the live `.flowgate/` state read-only. Model-driven agent gating tests (write denial, change lifecycle, human gates) are **not yet executed** because the pinned host has no model credentials — see D-FLOWGATE-05. No full-readiness, conformance or end-to-end runtime-binding claim.
- **Related:** [FlowGate in-place test evidence](../audits/aios-flowgate-in-place-2026-12-30.md); [governance graph evidence](../audits/aios-governance-graph-mvp-2026-12-30.md); [container-completed loop](2026-12-30-container-completed-agent-loop.md); [governance graph proposal](2026-12-30-governance-graph-phase1-proposal.md); Watchdog `UPD-2026-12-30-P22-03`.

## Direction (D-FLOWGATE-01..06)

1. **D-FLOWGATE-01 — Use FlowGate now.** FlowGate is not held out until it is 100% ready. The working part is enabled and used; gaps are findings to fix as testing exposes them, not blockers to use. This does not assert full integration readiness, conformance, or end-to-end runtime binding.
2. **D-FLOWGATE-02 — In place on the pinned base in the repo workspace.** Pinned DSH `0.2.1-rc.5` profile `aios-base` hosts FlowGate `0.1.0` (source commit `0ac2d48f3dedbc655e29f9f9ffadc449fcea5384`) bound to the `ai-os-desktop-2027` session. `/flow init` created `.flowgate/config.yaml`, `.flowgate/project.md`, `.flowgate/state/ledger.jsonl` (`flow.init`, seq 1, root set to the repository root `ai-os-desktop-2027`, `2026-12-30T20:35:15-08:00`) and the FlowGate panel shows the live seven-stage pipeline (Scoping, 0/7 done).
3. **D-FLOWGATE-03 — Keep the pinned test isolated; key stays out of the daily home.** FlowGate 0.1.0 resolves its default ledger key against the OS home (`~/.dsh/flowgate/ledger.key`) even when `DSH_HOME` is the pinned home. The first trial therefore created that key and initialized DSH's pre-existing `Default workspace` session. Corrected: the `aios-base` profile `cordis.patch.yml` now overrides the plugin config with `ledgerKeyPath: ~/.dsh-pin-0.2.1/home/flowgate/ledger.key` and `takeover: enforce`; the stray `Default workspace/.flowgate` and the newly created `~/.dsh/flowgate` were removed; the pinned host was restarted and re-initialized in the repo session. Verified: daily `~/.dsh/flowgate` absent; pinned key exists only under the pinned home and was never read or printed. FlowGate 0.1.0 tracks **one main session per host process**; the repo session must be the first/only main session.
4. **D-FLOWGATE-04 — Governance graph projects live FlowGate state read-only and keyless.** `.flowgate/project.md` and `config.yaml` are observed records (`VERIFIED`); ledger and entries are observed but `UNVERIFIED` because the builder does not read the key or verify HMAC (owner-gated, D6). Static FlowGate model nodes stay `source-only`. The `flowgate.live-state` gap is replaced by a passing `flowgate.live-state` integrity check; `flowgate.hmac-unverified`, `flowgate.runtime-binding` and `flowgate.schema-versioning` remain gaps.
5. **D-FLOWGATE-05 — Test boundary.** The pinned home has no model credentials (`Select model` shows "No models available"), so the agent-level gating tests — unplanned write denied by `R-NO-CHANGE`, change creation and stage artifacts, human G1/G3/G6 cards, verification receipts, delivery — are **not yet executed**. They require signing in or adding a model/API key in the pinned host, or a configured model. This is an environment prerequisite, not a FlowGate failure.
6. **D-FLOWGATE-06 — Fix findings as they surface.** (a) Ledger-key isolation via profile config (D-FLOWGATE-03). (b) Single-main-session binding (D-FLOWGATE-03). (c) The `/flow init` draft detected `npm test` (this repo's `verify` wrapper, not the full suite); `.flowgate/config.yaml` and `.flowgate/project.md` now declare the real test command `node --disable-warning=ExperimentalWarning --test`. (d) `.flowgate/project.md` remains a draft for owner/agent refinement.

## What is proven / not proven

| Claim | Status |
|---|---|
| FlowGate 0.1.0 host plugin loads on pinned DSH 0.2.1-rc.5 and serves the FlowGate client surface/panel | **Proven** (pinned rebuild boot; FlowGate panel live; repo session) |
| `/flow init` initializes `.flowgate/` in `ai-os-desktop-2027` and writes a signed `flow.init` ledger entry | **Proven** (files + ledger seq 1 + panel updated timestamp) |
| Ledger key isolated to the pinned home; daily `~/.dsh` restored | **Proven** (key under pinned home; daily dir absent; profile dump shows override) |
| Agent write denied without a change (`R-NO-CHANGE`), change lifecycle, human gates, receipts | **Not yet exercised** — no model credentials in pinned host |
| Container/Worker/ExecutionEvent runtime binding to FlowGate IDs | **Not implemented** — gap remains |
| Builder HMAC verification of live ledger | **Not performed** — builder keyless; owner-gated |

## Next test (once a model is available in the pinned host)

1. In the pinned host (profile `aios-base`, workspace `ai-os-desktop-2027`), ask the agent to write a file without a change: expect a `R-NO-CHANGE` denial (no write).
2. Start a real change with a one-sentence description; walk S0–S1, submit G1, approve the owner card; continue to S3/G3; verify a task with `flow_verify`; complete G5/G6.
3. Rebuild the governance graph and confirm live change/ledger nodes, receipt evidence, and the remaining `flowgate.runtime-binding` gap until Container/ExecutionEvent evidence links to FlowGate IDs.
