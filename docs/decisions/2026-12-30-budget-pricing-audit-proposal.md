# Budgeting, pricing model, rewards and FlowGate alignment — audit findings and owner decision proposals

**Date:** 2026-12-30 (America/Los_Angeles; snapshot `2026-12-31T05:18:07.641Z`)
**Status:** **PROPOSED — owner decision required.** This record reports the completed audit and asks for decisions D-BUDGET-01..12. **No pricing, budget, template, rewards or FlowGate configuration/code has been changed.** Everything here is a recommendation until the owner records a choice.
**Board:** P-22 / G-206 / T-876 / T-877 · **Auditor:** Worker `budget-auditor` (Agent Teams, team task-10; write scope `research/budget-audit/`) · **Lead review:** independent extraction cross-check, source verification, gate re-run.
**Deliverables (research, read-only):** [`audit-report.md`](../../research/budget-audit/audit-report.md) · [`telemetry-review.md`](../../research/budget-audit/telemetry-review.md) · [`pricing-model.json`](../../research/budget-audit/pricing-model.json) · [`analyze.mjs`](../../research/budget-audit/analyze.mjs) · [`analysis-output.json`](../../research/budget-audit/analysis-output.json)
**Evidence boundary:** the observed-cost arithmetic is **VERIFIED** against the session projection cache and the pinned FlowGate source. Work-kind budgets, USD-at-budget-edge and all commercial pricing are **PROPOSED / INFERRED**; the template rewards state is demo-only and no Boost or customer billing was ever exercised. No conformance claim is made.

---

## 1. What the audit found

### 1.1 Telemetry (62 days, 2026-10-31 → 2026-12-31)

| Measure | Observed |
|---|---:|
| Non-zero sessions | 2,404 (2,433 cache files; 29 zero-usage) |
| Total tokens | 73,651,692,500 |
| Cost at DeepSeek V4.1 Flash peak list rates (input $0.30/M, cacheRead $0.006/M, cacheWrite $0.30/M, output $1.20/M) | **$920.122267** |
| Monthly equivalent (30.44 days) | **$451.75** |
| Active days / per active day | 49 / $18.78 |
| Mean / p50 / p90 / p99 / max per session | $0.382746 / $0.137543 / $0.528326 / $5.822986 / $20.075663 |
| Peak day | $75.371552 (2026-12-14, 61 sessions) |
| cacheRead share | **98.78% of tokens, 47.44% of cost** |
| input+output share | 1.21% of tokens, **52.30% of cost** |
| Cost per million raw tokens | $0.0125 overall; **$0.0431 FlowGate-scale (200k–2M, n=309)** |

- **F-BUDGET-01 (extraction trap, verified):** cumulative usage is `record.rows.tokenUsage.val.totals` (`uncachedInputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`). `tokenMeasurement.val.usage` / `anchor.usage` is only the last step/context usage; summing the latter gives 614,343,628 tokens / $13.739210 (0.83% of tokens, 1.49% of cost). The lead reproduced the correct extraction and the auditor's figures reconcile with `pm_token_usage` within live-cache drift (+$0.17 late session + $0.30 background growth while the cache was being read).
- **F-BUDGET-02 (cacheRead decouples tokens from cost):** the same 2M raw tokens cost $0.012–$2.40 depending on bucket mix (200×). A raw token count is not a cost control.
- Model mix (baseline `pm_token_usage`): deepseek-flash 2,253 sessions; deepseek-v4-pro 56; mai-code-2 53; gemini-4-hydrogen 22; mai-code-2-flash 8; anthropic/claude-sonnet-5 7; anthropic/claude-opus-5.5 4. Non-DeepSeek is 9.88% of tokens / 10.56% of modeled cost, approximated at DeepSeek rates because no per-model rate table was applied.
- **F-BUDGET-07 (project billing not measurable):** `mcp__board__project_usage_get(P-22, 90d)` = **0 events, costUsd null, tracked=true**. The Project Manager "Telemetry" tab reads the global cache-derived `/token-monitor/usage`, not project `usage_event` rows. The cache carries only `cwd` (32 directories; this workspace 131 sessions / 5.45%), `agentPreset`, model, turns/steps and buckets — **no** work-kind, task/change, project, container, agent, outcome, tier or Boost label.

### 1.2 FlowGate budgets (verified from pinned FlowGate 0.1.0 source)

- `tokenUsageFromProjection` sums `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens` (`src/host/projection/context.ts:86-105`); `readTokenUsage` reads the **main session's cumulative** projection (`:108-130`, `:157`), passed on every emit (`src/host/runtime.ts:750-760`) to `recordTokenUsage` (`src/core/engine.ts:2858-2884`).
- Defaults: **low 200,000 / medium 600,000 / high 1,200,000 / ultra 2,000,000** (`.flowgate/config.yaml:14-18`; source defaults `src/core/store/config.ts:55`). Unchanged by this audit.
- Therefore the budget counts **raw tokens including cacheRead**, unweighted; it is **session-cumulative** (a change started mid-session inherits all prior session tokens); it has **no USD, bucket weighting or model price**.
- USD at the budget edge (FlowGate-scale mix, $0.0431/M): low **$0.0086**, medium **$0.0259**, high **$0.0517**, ultra **$0.0862**. The three lowest bands cover only 1.29% / 4.37% / 8.57% / 14.14% of observed sessions.
- **A-001 (observed, low/normal/analysis):** cumulative tokenUsage **396,164**; RK-1 205,072, RK-2 295,421, RK-3 344,724 (three owner approvals); estimated inference **$0.005–$0.027** (FlowGate-scale mix $0.0171). Its bucket split is not persisted, so this is an estimate.
- **F-BUDGET-04 (retrigger bug):** `existing =` matches only an **open** token-budget pending (`src/core/engine.ts:2865-2868`). After approval the pending closes, so the next emit with changed usage above budget creates a fresh RK. Approve-and-retry is a loop; it is not a fix.

### 1.3 Rewards, pricing and FlowGate linkage (verified from `template/`)

- Tiers (`template/server/governanceService.ts:94-99,348-520`; `template/data/governance-state.json:6-11`): `base_intelligence` Personal Advisor **$0**, maxAgents **1**; `small_business_advisor` **$49**, 4; `enterprise_advisor` **$199**, 8; `developer_intelligence` **$79**, 4.
- Earned execution stages give capacities **1 / 2 / 4 / 8** (`computeExecutionStage`, `:974-1046`); **effective concurrency = min(tier maxAgents, readinessAllowedAgents)** (`:1067-1073`). Readiness is earned, never purchased.
- Boost: 24h higher ceiling/intelligence (`BOOST_DURATION_MS = 24h`), offered at the target tier's full monthly price ($49 / $199) with `automaticBilling:false`, auto-expiring with no charge and preserving work (`:933-971`, `:1676-1800`). It still requires earned stage for effective streams. **F-BUDGET-08 (repeated free Boost):** `alreadyBoostedOrActive` ignores `expired`/`declined` (`:1607-1618`) and `offerTrial` blocks only an active Boost (`:1694-1699`). At full stage, a renewing free Boost exposes up to **$1,217.60/month (SMB)** or **$2,435.20/month (Enterprise)** over 30.44 days. No Boost was ever exercised on real usage; template state is demo-only (`trials: []`, `paidConsumerTier: base_intelligence`).
- **F-BUDGET-10 (no linkage):** grep of all `template/` text for `token_budget|tokenBudget|flowgate|tokenUsage|cacheRead|usage_event|costUsd|inferenceCost|token-meter` → **0 matches**. Reward strings are manifest metadata only ("Earned execution stage unlock", "Higher earned parallel agent eligibility", "Temporary capability & ceiling Boost with preserved work records", "Preserved plan deliverable"). Rewards gate **quality/parallelism**; pricing gates **authorized capacity**; neither creates a token/USD budget nor a FlowGate change.

### 1.4 Pricing economics at observed session costs

- Break-even sessions per month (inference only, average / p90 session cost): SMB $49 → **128 / 93**; Enterprise $199 → **520 / 377**; Developer $79 → **206 / 150**. Free tier has no cap.
- At 100 average sessions ($38.27) SMB keeps $10.73 (22%) before platform cost; at 100 p90 sessions ($52.83) SMB loses $3.83. At 500 average sessions ($191.37) SMB loses $142.37 and Developer loses $112.37; Enterprise keeps $7.63 before platform cost.
- Operator run-rate $451.75/month-equivalent ≈ 1,180 sessions/month = **3.78× Enterprise's proposed $119.40 allowance**. Cost-based Enterprise-equivalent list price at 30% margin + 10% platform = **$752.92/month**; current $199 is **26.4%** of that. **This is one power user's build telemetry, not a customer forecast.**

---

## 2. Proposed owner decisions (D-BUDGET-01..12)

The owner is final authority. Each row records the question, the auditor's recommended option, alternatives, and the evidence. **Nothing in this table is applied until the owner records a choice.**

| ID | Decision | Recommended option | Alternatives / notes | Evidence |
|---|---|---|---|---|
| **D-BUDGET-01** | **FlowGate token-budget ladder.** What should `limits.token_budget` be? | Adopt **low 600,000 / medium 2,000,000 / high 6,000,000 / ultra 15,000,000**. Low is anchored to A-001 (396,164 = 1.98× current 200k; 600k gives 1.5× headroom). Coverage: 105 / 340 / 997 / 1,821 sessions. Also route High-reasoning analysis to medium rather than low. | Keep current 200k/600k/1.2M/2M (A-001 would still raise risk cards); or a custom ladder. Higher tiers are distribution estimates, not A-001-like measurements. | `audit-report.md` Q3; `pricing-model.json → flowgate.recommendedBudgets`; F-BUDGET-04/05 |
| **D-BUDGET-02** | **Fix the RK retrigger.** Should one approval cover remaining overage for that change? | **Yes.** One approval per change raises an **approval watermark** (next tier, or `used + 50%`); or an explicit "allow remaining overage for this change" decision. Never approve-and-retry loops. | Per-emit new RK (current, rejected as a loop); per-change hard block until budget raised manually. | `engine.ts:2865-2868`; F-BUDGET-04; A-001 RK-1/2/3 |
| **D-BUDGET-03** | **Change-scoped budgeting and a cost guard.** Should FlowGate stay a work-volume guard while a second guard controls spend? | **Yes.** Keep the raw-token ladder as a work-volume/human-checkpoint guard **plus** a USD or billable-equivalent-token (BET) soft/hard cap. Make the budget **change-scoped**: record session usage at change creation and compare the delta, or enforce one active change per session. Persist bucket split + USD in change status/ledger. | Session-cumulative raw-token only (current; a mid-session change inherits prior session tokens and is instantly over); USD-only budget without a token guard. | F-BUDGET-02/03; `context.ts:86-130`; `runtime.ts:750-760` |
| **D-BUDGET-04** | **Pricing architecture.** Flat fee, pure metered, or allowance + overage + hard stop? | **Allowance + metered overage + hard stop.** Allowance = 60% of price ($29.40 SMB / $119.40 Enterprise / $47.40 Developer); overage billed at **1.3× cost**; **hard stop at 2× allowance** ($58.80 / $238.80 / $94.80); free tier hard-capped at $5/mo. Keep current list prices as hypotheses until willingness-to-pay and customer data exist. | Pure flat fee with tight fair-use caps; pure metered billing. Recommended model yields ~27–29% margin on overage cases and 63–86% at low volume. | `pricing-model.json → pricing.recommendedModel`; F-BUDGET-09 |
| **D-BUDGET-05** | **Assumed parameters.** Confirm or override: platform cost **10%** of price, target gross margin **30%**, allowance **60%** of price, overage **1.3× cost**, hard stop **2× allowance**, free-tier cap **$5/month**. | Confirm as initial hypotheses (all are parameterised in the model; none is measured). | Any other values; the model recomputes from parameters. | `pricing-model.json → pricing.recommendedModel.parameters`; F-BUDGET-09 |
| **D-BUDGET-06** | **Free tier.** Keep $0 with a cap, or remove free inference? | Keep `base_intelligence` at $0 with a **$5/month hard inference cap** and no Boost. | Remove free inference or make it trial-credit only; leave uncapped (current; average $0.38/session, max $20.08, unbounded liability). | F-BUDGET-08; `governanceService.ts:357-360`; pricing worked example |
| **D-BUDGET-07** | **Boost caps and repetition.** Can free Boosts repeat? | **No unlimited free repeats.** 24h hard cap = effective streams × **$10/stream/24h** (SMB $10/$20/$40/$40 and Enterprise $10/$20/$40/$80 by earned stage 1/2/3/4; effective streams = min(boosted ceiling, earned capacity)); **one Boost per tier per 30 days**, or make repeat Boosts paid. | Keep current unlimited sequential free Boosts (liability up to $1,217.60/$2,435.20 per 30.44 days at full stage — reject unless intentional); paid Boost at the target tier's monthly price. | F-BUDGET-08; `governanceService.ts:1607-1618,1694-1699`; Q4 Boost table |
| **D-BUDGET-08** | **Rewards/credits policy.** May rewards or credits ever add inference allowance? | **No.** Rewards gate readiness/quality and parallelism eligibility; pricing gates capacity/cost; FlowGate enforces the per-change envelope. Rewards/credits only ever add inference with a prepaid balance or a matched cap. | Allow earned rewards to extend inference allowance (requires prepaid balance or matched cap); leave rewards and spend unlinked (current — rejected: no economic control). | F-BUDGET-10; `governanceService.ts:974-1073` |
| **D-BUDGET-09** | **Per-stream budgets tied to concurrency.** Should each effective stream carry an envelope? | **Yes.** Per effective stream: monthly USD soft/hard **$60 / $120**, daily **$10 / $25**, monthly tokens **6B / 12B**, daily **250M / 500M**. Tier ceiling × per-stream = worst-case ceiling (SMB $240/$480, Enterprise $480/$960, Developer $240/$480 monthly soft/hard); price on expected usage + allowance. Base free is $5/$5 override. | One shared tier envelope instead of per-stream; expected-usage-only with no per-stream bound. | `audit-report.md` Q4 per-stream table; F-BUDGET-10 |
| **D-BUDGET-10** | **Operator run-rate.** Internal R&D or a sellable tier? | Treat the observed **$451.75/month** as **internal R&D / design-partner profile**, not a customer forecast. If sold at that intensity, the cost-based Enterprise-equivalent price is **~$752.92/month** at 30% margin + 10% platform, not $199. | Keep $199 and accept the loss at that intensity; create a high-volume tier priced near $753; wait for customer/WTP data. | `pricing-model.json → pricing.costCoverageAtObservedSessionCost.operatorRunRate`; F-BUDGET-09 |
| **D-BUDGET-11** | **Telemetry persistence and labeling.** Approve `usage_event` persistence and the Telemetry fix? | **Yes.** Persist `usage_event` per request/turn with `project_id`, `container_id`, `agent_id`, `task_id`, `change_id`, `work_kind`, `outcome`, `model`, four token buckets, `cost_usd`, `tier`, `boost`, budget outcome; freeze billing periods; label the Project Manager "Telemetry" tab as **global cache spend** vs **project ledger** (currently 0 events). Reconcile to invoices monthly per provider/model (peak/off-peak/discounts). | Continue cache-only global telemetry (cannot bill per project/agent/work kind); add labels first and persist events later. | F-BUDGET-07/11/12; `project_usage_get(P-22)` = 0 events; `client.js` Telemetry reads `/token-monitor/usage?period=` |
| **D-BUDGET-12** | **SkyDive $25/hour plan — hourly envelope.** Is $25/billed active hour approved, and what hourly control bounds inference? | **Approve $25/billed active hour with an account-level hourly envelope shared by every session/worker:** included inference **$15/account-hour** (60% of price), overage at **1.3× cost**, **hard stop $30/account-hour**; if metered overage is not enabled at launch, flat hard cap **$15/account-hour** (30% floor after assumed 10% platform). Per-stream sub-cap = account allowance ÷ effective streams (e.g. 8 streams → $1.875 included / $3.75 hard per stream-hour); the account cap is the hard bound. Bill only active hours; define clock/rolling window and partial-hour rounding. Do **not** rely on "one budget per billed hour" — FlowGate budgets are per-change, session-cumulative raw tokens with no hourly clock, reset, USD or cross-stream aggregate; enforce the hourly envelope with a USD/BET meter fed by `usage_event` timestamps. | Tighter launch: flat $25/h with **$7.50/h** inference hard cap (60% floor after platform); pure metered billing; monthly tiers only. Observed DeepSeek Flash physics: fleet-weighted **$1.09/active hour**, median **$1.47**, p99 **$2.74**, max observed **$8.40**; 8 streams at observed rate = $18.78/h → 14.9% after platform. | `research/budget-audit/hourly-pricing-peer-review.md` §5–§8; `hourly-physics.json`; D-BUDGET-02/03/11; F-BUDGET-02/03/04/07/08 |

**Recommended order if the owner approves everything:** D-BUDGET-01 + 02 first (stops the A-001 approve-and-retry loop; pure FlowGate config/fix), then D-BUDGET-06 + 07 (bound free-tier and Boost liability immediately), then D-BUDGET-03 + 11 (change-scoped budget + `usage_event` so cost is measurable), then D-BUDGET-04/05/08/09/10/12 (pricing architecture and the $25/hour SkyDive envelope against real customer data).

---

## 3. What this audit does **not** change

- No `.flowgate/config.yaml` budget value, no FlowGate source, no plugin, no `settings/*.json`, no `template/` pricing/rewards code, no board/usage rows.
- No model credential, secret or session content was read or reproduced; the auditor's output is aggregate statistics only. `analyze.mjs` is read-only, builtins-only and deterministic (`node research/budget-audit/analyze.mjs`).
- The rewards/Boost findings are read from `template/` source; the template state is demo-only. No Boost, customer billing, or per-work-kind cost has been observed in production.
- This record is a **proposal**, not an approved decision. It must not be cited as approval for any budget or price change.

## 4. What the telemetry cannot support yet

Per-work-kind actual cost (no work-kind/change/outcome label; budgets are band-anchored proposals); per-project / per-agent / per-tenant P&L (`usage_event` empty; cache is machine-global); invoice-exact cost or provider margins (list rates only, non-DeepSeek approximated, off-peak unknown); gross margin including platform cost (never measured); willingness to pay / plan mix / churn (no customer or payment data); A-001 exact change cost (only cumulative totals and boundary crossings persisted; pre-change baseline and bucket split unknown); concurrency/Boost/reward ROI; cost per accepted outcome; price elasticity (62 days of one power user's telemetry, 20.5% of tokens on 4 days).

## 5. How to record a decision

Reply with one choice per decision id, for example `D-BUDGET-01: approve recommended; D-BUDGET-04: option ...`. The owner decision will then be recorded in the Watchdog artifact `UPD-2026-12-30-P22-03` / `docs/updates/2026-12-30-P-22-03.json` (and this record updated from PROPOSED to DECIDED) before any implementation. Implementation of approved decisions is a separate work slice with its own tests and review.

## 6. Verification and limits

- Auditor (`budget-auditor`, task-10) delivered five files under `research/budget-audit/`; `analyze.mjs` recomputes the pinned snapshot; lead reproduced the cumulative extraction (73,626,734,087 tokens / $919.78 across 2,433 files at snapshot time vs `pm_token_usage` 73.62B / $919.66; the snapshot adds a late session and live-cache drift).
- FlowGate budget semantics, the retrigger condition, template prices/Boost/stages and the zero-linkage grep were independently read by the lead.
- The completed-work review gate still has pre-existing open findings (T-866); this audit does not close them and does not claim full review-gate pass.


## 7. Addendum — SkyDive $25/hour peer review and hourly physics (2026-12-30)

The owner supplied a ChatGPT peer review pricing SkyDive at $25/billed hour using the FlowGate-scale inference rate $0.0431/M. Verification and corrected model: `research/budget-audit/hourly-pricing-peer-review.md`; reproducible physics: `hourly-physics.mjs` → `hourly-physics.json`.

- **Arithmetic verified:** all 8 peer rows reproduce exactly at $0.0431/M; margins are inference-only, not gross margin (after assumed 10% platform: 87.41–89.90%). The proposed ladder 600k/2M/6M/15M matches R1.
- **One $/M is wrong for larger tiers:** observed cost/M falls from $0.1518 (<100k) to $0.0101 (≥1B); at observed band mixes, 6M costs ~$0.12 and 15M ~$0.20, not $0.2586/$0.6465 (peer overstates 2.1×/3.2×).
- **"One full budget per billed hour" is not enforced:** FlowGate is per-change, session-cumulative raw tokens; no hourly clock, reset, USD, or cross-stream aggregate; retrigger loop exists. 24.25% of sessions exceed 15M; max session $20.08; p99 session $5.82. 8 streams × one Ultra budget/h = $5.17/h → 69.3% after platform; at observed average-day rate 8 streams = $18.78/h → 14.9%. "Retain $24.35" is one-budget, single-stream, no-platform.
- **Observed DeepSeek Flash physics (2,249 timed sessions, $819.05, 752.53 active hours; active = llmMs+toolMs):** fleet-weighted average **$1.0884/active hour**; unweighted mean $1.47 and median session **$1.4685/active hour**; p90 $2.03, p95 $2.20, p99 $2.74; observed max session-average **$8.40/active hour** (short 0.5-min session), max among ≥10 active min $3.36, ≥30/≥60 min $2.74. Median session 5.9 active min; max total session $20.08 over 15.0 active hours ($1.34/h). At $25/h: inference margin 95.65% weighted / 94.13% median / 89.03% p99 / 66.38% max observed; after assumed $2.50 platform: 85.65% / 84.13% / 79.03% / 56.38%.
- **Proposed D-BUDGET-12:** $25/billed active hour with account-level hourly envelope ($15 included, $30 hard stop, overage 1.3×; or flat $15 hard cap; tighter $7.50/h option), per-stream sub-cap = account allowance ÷ effective streams, bill active hours only, enforced by a USD/BET hourly meter + usage_event timestamps. **No pricing/config change applied; owner decision required.**
