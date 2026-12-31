# Budget, pricing and rewards audit — AI OS / FlowGate / DSH telemetry

**Task:** task-10 · **Auditor:** budget-auditor (Worker) · **Snapshot:** `2026-12-31T05:18:07.641Z`
**Write scope:** `research/budget-audit/` only. Everything else was read-only. No code, config, settings, board or secrets were modified or read as values.
**Deliverables:** [`telemetry-review.md`](telemetry-review.md) · [`pricing-model.json`](pricing-model.json) · [`analyze.mjs`](analyze.mjs) · [`analysis-output.json`](analysis-output.json) · this report.

> **What was actually "deployed":** the deterministic, read-only auditor [`analyze.mjs`](analyze.mjs) and the reference model in [`pricing-model.json`](pricing-model.json). No production runtime, FlowGate config, template pricing or rewards code was changed. Runtime fixes below are proposals for owner approval.

---

## 1. Executive summary

**Telemetry (62 days, 2026-10-31 → 2026-12-31, one operator/agent-swarm machine):**
2,404 non-zero sessions, **73,651,692,500 tokens**, **$920.122267** at DeepSeek V4.1 Flash peak list rates → **$451.75 per 30.44-day month-equivalent**, **$18.78 per active day**, mean **$0.382746/session**, p90 **$0.528326**, p99 **$5.822986**, max **$20.075663**, peak day **$75.371552** (2026-12-14).

**The four things that matter most:**

1. **CacheRead breaks raw-token budgets as cost controls.** cacheRead is **98.78% of tokens but 47.44% of cost**; input+output are 1.21% of tokens but **52.30% of cost**. Cost per million raw tokens is $0.0125 overall but **$0.0431 for FlowGate-scale sessions (200k–2M tokens)**; the same 2M raw tokens cost $0.012–$2.40 depending on bucket mix (200×). A token count alone says almost nothing about USD.
2. **FlowGate's token budget is a work-volume / human-attention guard, not a cost budget — and it is session-cumulative, not change-scoped.** A-001 (low complexity, budget 200,000) reached **396,164** cumulative tokens, raised **RK-1/RK-2/RK-3 at 205,072 / 295,421 / 344,724**, and needed three owner approvals. Our best estimate of its list-rate inference cost is **$0.005–$0.027** (mix-based; band mean $0.0266; bucket split not persisted). After each approval, the next emit with changed usage re-created a risk card because only *open* token-budget pendings suppress a new one. **Low should be raised to 600,000 (covers A-001 with 1.5× headroom) and the retrigger must be fixed.**
3. **Pricing and rewards have no cost linkage at all.** The template has **zero** references to `token_budget`, `tokenUsage`, `flowgate`, `cacheRead`, `usage_event`, `costUsd` or `inferenceCost`. Tiers are flat fees for concurrency ceilings ($0/1, $49/4, $199/8, $79/4); rewards are earned stages (1/2/4/8) and Boost; effective concurrency = `min(tier maxAgents, earned capacity)`. Free tier has no cap; Boost is a free 24h upgrade whose cap is only expiry; expired Boosts can be re-offered (no lifetime limit). **Unbounded inference liability, not a pricing model.**
4. **Per-project / per-agent billing is not measurable yet.** `mcp__board__project_usage_get(P-22, 90d)` = **0 events, costUsd null, tracked=true**. The Project Manager "Telemetry" tab reads the **global cache-derived** `/token-monitor/usage`, not project `usage_event` rows. Work-kind, task/change id, project/container/agent id and outcome labels are absent from the cache, so per-work-kind costs are **proposed**, not measured.

**Cost-based reference for the observed run-rate:** if Enterprise had to cover the operator's own $451.75/month intensity at 30% gross margin and 10% platform cost, the list price would be **$752.92/month**, not $199 (current $199 = 26.4% of that). This is **not** a customer forecast — it is one power user's build telemetry.

---

## 2. Answers to the six analysis questions

### Q1 — What does the telemetry show by session size and cost?

Per-session distribution (n=2,404; nearest-rank percentiles; source `analysis-output.json → totals`):

| Per session | mean | p50 | p75 | p90 | p95 | p99 | max |
|---|---:|---:|---:|---:|---:|---:|---:|
| Total tokens | 30,637,143 | 7,380,818 | 14,451,018 | 40,935,823 | 128,744,706 | 538,565,428 | 1,827,078,266 |
| Actual USD | 0.382746 | 0.137543 | 0.225127 | 0.528326 | 1.503555 | 5.822986 | 20.075663 |

- **Daily:** 49 active of 62 calendar days; $14.84/calendar day, **$18.78/active day**; active-day p50 $11.52, p90 $48.37, p95 $51.53, peak **$75.37** (2026-12-14, 61 sessions, $35.02 of it uncached input). Peak session count was 2026-12-10 (279 sessions, $51.53).
- **Monthly:** Nov $369.50 (794 sessions, 22 active days); Dec $546.03 (1,607 sessions, 26 active days); Oct $4.59 (one day). **Monthly-equivalent $451.75** (30.44 days; $445.22 at 30 days).
- **CacheRead share:** **98.780% of tokens, 47.442% of cost**; input 0.886% tokens / 21.277% cost; output 0.323% / 31.026%; cacheWrite 0.011% / 0.255%. CacheRead costs 1/50 of input and 1/200 of output per token, so counting it unweighted **overstates the cost relevance of the dominant token bucket**: a 200k-token budget at the overall mix is $0.00250; at the FlowGate-scale mix $0.00862; if the 200k were output tokens it would be $0.24. **Same token count, ~28–96× different cost.**
- **Heavy tail:** top 1% of sessions (24) = **23.25%** of cost; top 5% (120) = **54.88%**; top 10% (240) = **65.49%**; 146 sessions ≥$1 (6.07%) = 58.32% of cost; 7 sessions ≥$10 = 10.05%. Token volume is even more concentrated (top 10% = 74.24% of tokens).
- **Cost per raw token falls with session size** ($0.152/M under 100k → $0.010/M at ≥1B) because big sessions are 99% cacheRead; total cost rises with size because volume dominates. 130 sessions ≥100M tokens (5.4%) = 57.1% of cost. **Conclusion: token budgets and USD budgets are different instruments; both are needed.** Details: [`telemetry-review.md`](telemetry-review.md) §2–§6.

### Q2 — Work kinds: can we classify, and what budgets follow?

**No honest classification is possible from today's telemetry.** The projection cache exposes only: cwd (32 distinct working directories; top cwd 28.79%; this workspace 131 sessions = 5.45%), `agentPreset` (`standard` 2,152; `cordis` 216; `director-lead` 24; none 10; `ptc` 2), model (lastUsed), turns/steps, and four token buckets. There is **no work_kind, task_id, FlowGate change_id, project_id, container_id, agent_id, cost, outcome or tier field**. cwd and preset do not identify the kind of work; classifying by session title would require reading content we must not reproduce and would still be heuristic.

**Proposed AI OS work-kind taxonomy** (6 kinds) with budgets anchored to observed token-size bands. **Kind mapping = hypothesis; band cost = observed.** `FlowGate-scale mix` = sessions with 200k–2M cumulative tokens (n=309; $0.04311/M raw; token shares input 5.565%, output 1.738%, cacheRead 92.697%). BET = billable-equivalent tokens at $0.30/M.

| Work kind | FlowGate complexity | Token budget (total) | BET @ FG-scale mix | USD at budget edge @ FG mix | Observed band | Band mean / p90 USD | USD soft / hard cap | Anchor |
|---|---|---:|---:|---:|---|---:|---:|---|
| FlowGate analysis/audit (read-only) | low | **600,000** | 86,220 | $0.0259 | 100k–<600k | $0.0266 / $0.0506 | $0.10 / $0.25 | **A-001 396,164** observed |
| Planning/research deliverable | medium | 2,000,000 | 287,399 | $0.0862 | 600k–<2M | $0.0515 / $0.0811 | $0.20 / $0.50 | band only |
| Small fix (localized, tests) | medium | 2,000,000 | 287,399 | $0.0862 | 600k–<2M | $0.0515 / $0.0811 | $0.20 / $0.50 | band only |
| Review/verification | medium | 2,000,000 | 287,399 | $0.0862 | 600k–<2M | $0.0515 / $0.0811 | $0.20 / $0.50 | band only |
| Feature/change (multi-file) | high | 6,000,000 | 862,196 | $0.2587 | 2M–<10M | $0.1145 / $0.1675 | $0.50 / $1.50 | band only |
| Large/multi-repo build | ultra | 15,000,000 | 2,155,489 | $0.6466 | 10M–<100M | $0.3248 / $0.5762 | $2.00 / $5.00 | band only |

Reading: "USD at budget edge" is the cost if a change actually consumes the whole budget at the FlowGate-scale mix; "band mean/p90" is the observed cost distribution of sessions whose total tokens land in that band. Both are shown because a change rarely consumes its entire budget.

**Fields that must be added before work-kind budgets can be called measured:** `work_kind` enum (analysis/audit, planning/research, small_fix, feature/change, large_build, review/verification, other); `task_id`/`flowgate_change_id`; `project_id`, `container_id`, `agent_id`/stream id; per-request model + provider + rate version; per-request timestamp and four buckets (+ reasoning tokens if billed); `outcome` (accepted/rework/rejected/abandoned) and retry count; `tier`, `boost_id`, concurrency ceiling, earned stage, budget outcome; invoice-verified cost and peak/off-peak flag. (Also in `pricing-model.json → unknowns` and `analysis-output.json → unknownFieldsRequired`.)

### Q3 — FlowGate budgets: what USD do they correspond to, and what should change?

**Verified semantics** (pinned `C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate`):
- Defaults `low 200,000 / medium 600,000 / high 1,200,000 / ultra 2,000,000` (`src/core/store/config.ts:55`; effective `.flowgate/config.yaml:14-18`).
- `tokenUsageFromProjection` sums `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens` (`src/host/projection/context.ts:86-105`). `readTokenUsage` reads the **main session's** cumulative `tokenUsage` projection (`:108-130`, `:157`). `runtime.emit` passes it to `engine.recordTokenUsage` on every emit (`src/host/runtime.ts:750-760`).
- `recordTokenUsage` stores it on `change.tokenUsage`, compares with `limits.token_budget[change.complexity]`, creates a risk RK on `used > budget` and logs `budget.exceeded` (`src/core/engine.ts:2858-2884`). R-BUDGET denies actions while an **open** token-budget RK exists (`src/core/engine.ts:2200-2216`).
- **Therefore:** it counts **raw total tokens including cacheRead**, unweighted; it is **session-cumulative** (a change started mid-session inherits all prior session tokens; no offset at change start); it has **no USD, bucket weighting or model price**.

**Current budgets → USD under observed mixes:**

| Complexity | Token budget | Sessions ≤ budget | USD @ overall mix ($0.01249/M) | USD @ FlowGate-scale mix ($0.04311/M) | BET @ FG mix | USD @ agentic mix ($0.02736/M) |
|---|---:|---:|---:|---:|---:|---:|
| low | 200,000 | 31 (1.29%) | $0.00250 | $0.00862 | 28,740 | $0.00547 |
| medium | 600,000 | 105 (4.37%) | $0.00750 | $0.02587 | 86,220 | $0.01642 |
| high | 1,200,000 | 206 (8.57%) | $0.01499 | $0.05173 | 172,439 | $0.03283 |
| ultra | 2,000,000 | 340 (14.14%) | $0.02499 | $0.08622 | 287,399 | $0.05472 |

**A-001, observed:** low / normal / analysis; cumulative `tokenUsage` **396,164**; RK at **205,072 / 295,421 / 344,724**; budget 200,000; 3 owner approvals; no source changed (`.flowgate/changes/A-001/status.json:58-99,197`; `docs/audits/aios-flowgate-in-place-2026-12-30.md:81-98`). USD estimates: **$0.00495** (overall mix), **$0.01084** (agentic mix), **$0.01708** (FlowGate-scale mix), **$0.02656** (observed mean of the 85 sessions in the 100k–600k band); first trigger at 205,072 ≈ **$0.00884** at FG mix. Its bucket split is not persisted, so these are estimates. **A-001 burned three human approvals over ~1–3 cents of list-rate inference.**

**Recommended budgets** (low anchored to A-001; others estimated from the session-size distribution; see `pricing-model.json → flowgate.recommendedBudgets`):

| Complexity | Current → recommended | Sessions ≤ new budget | USD at budget edge @ FG mix | BET @ FG mix | Rationale |
|---|---|---:|---:|---:|---|
| low | 200,000 → **600,000** | 105 (4.37%) | $0.0259 | 86,220 | A-001 396,164 = 1.98× current; 600k gives 1.5× headroom over final usage |
| medium | 600,000 → **2,000,000** | 340 (14.14%) | $0.0862 | 287,399 | covers the 600k–2M band |
| high | 1,200,000 → **6,000,000** | 997 (41.47%) | $0.2587 | 862,196 | median session is 7.38M tokens |
| ultra | 2,000,000 → **15,000,000** | 1,821 (75.75%) | $0.6466 | 2,155,489 | covers 10M–100M build band |

**A-001 handled sensibly:** with low=600,000 it completes with **zero** budget risk cards. Additionally:
- **Fix the retrigger:** `existing` only matches an *open* `token-budget` pending (`engine.ts:2865-2868`); after approval the pending is closed and the next changed emit creates a new RK. Recommend one approval per change that raises a **watermark** (e.g. to next tier, or `used + 50%`), or an explicit "approve this change's remaining overage" decision. **Do not** keep approving and retrying — the evidence doc already warns against it.
- **Split the two guards:** raw-token ladder (work volume / human checkpoint) **plus** a USD or BET cap. Today FlowGate cannot enforce a cost cap because it only receives the raw total. Minimum change: extend `readTokenUsage` to read all four buckets and have the host pass a weighted cost/usage; or add a separate cost meter outside FlowGate that gates on USD.
- **Make the budget change-scoped:** record session usage at change creation and compare the delta, or enforce one active change per session. Otherwise a change created in a typical 7.38M-token session is instantly over even a 6M budget.
- **Route, don't only raise:** a High-reasoning model doing a read-only analysis is not "low" work; route it to medium, and keep per-work-kind USD soft/hard caps ($0.10/$0.25 for analysis) as anomaly guards.

### Q4 — Pricing model: tiers, Boost, concurrency and the rewards linkage

**What exists today (verified, not inferred):**
- `DEFAULT_PRICES = { base_intelligence: 0, small_business_advisor: 49, enterprise_advisor: 199, developer_intelligence: 79 }` (`template/server/governanceService.ts:94-99`); `pricingOverrides` matches in `template/data/governance-state.json:6-11`.
- `maxAgents`: 1 / 4 / 8 / 4 (`governanceService.ts:358,401,451,501`); `trialEligible`: false / true / true / false (`:360,403,453,503`).
- `BOOST_DURATION_MS = 24h` (`:33`); offer proposes `product.monthlyPriceUsd` (the *full* monthly price) as the optional price afterward, `automaticBilling:false` (`:1676-1738`); activation extends `expiresAt` 24h and never raises `currentActiveAgents` (`:1740-1800`); expiry auto-removes ceiling/intelligence, preserves work, no charge (`:933-971`).
- `computeExecutionStage` earns capacities **1 / 2 / 4 / 8** (`:974-1046`); **effective concurrency = `Math.min(maxAgents, readinessAllowedAgents)`** (`:1067-1073`); Boost raises `maxAgents` but the project must still earn its stage (`:1071-1072`).
- RULE 1: never sell an upgrade to resolve a planning problem (`:1479`); RULE 2: when preparation is complete or ceiling is exceeded, recommend upgrade/Boost (`:1553`).
- **No template code links rewards/Boost/tiers to tokens, USD, budgets or FlowGate** (grep of all text files in `template/` for `token_budget|tokenBudget|flowgate|tokenUsage|cacheRead|usage_event|costUsd|inferenceCost|token-meter` → 0 matches; bare `budget` hits are `cpuMsBudget`, `resourceBudget`, design "action/motion budgets", latency budget; bare `cost` hits are "zero cost" copy and retry-cost notes). Reward strings are manifest metadata only: `"Temporary capability & ceiling Boost with preserved work records"`, `"Higher earned execution stage and parallel agent eligibility"` (`spec/developer-ui-action-manifests.sample.json:128,198`), `"Earned execution stage unlock"`, `"Preserved plan deliverable"` (`template/docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md:129`), `"Structured Outputs → Preserved Workspace Work Records"`.

**Cost reality at observed session costs (before platform cost):**

| Monthly inference | 20 sessions | 100 sessions | 500 sessions |
|---|---:|---:|---:|
| at avg $0.382746 | $7.65 | $38.27 | $191.37 |
| at p90 $0.528326 | $10.57 | $52.83 | $264.16 |
| at p99 $5.822986 | $116.46 | $582.30 | $2,911.49 |

Flat-fee coverage (inference only; negative = loss):

| Tier (price) | Break-even sessions at avg / p90 | 20 avg | 100 avg | 100 p90 | 500 avg | 500 p90 |
|---|---|---:|---:|---:|---:|---:|
| SMB $49 | 128 / 93 | +$41.35 (84%) | +$10.73 (22%) | −$3.83 (−8%) | −$142.37 | −$215.16 |
| Enterprise $199 | 520 / 377 | +$191.35 (96%) | +$160.73 (81%) | +$146.17 (73%) | +$7.63 (4%) | −$65.16 (−33%) |
| Developer $79 | 206 / 150 | +$71.35 (90%) | +$40.73 (52%) | +$26.17 (33%) | −$112.37 | −$185.16 |

So current flat tiers are profitable only for low-to-moderate volume at **average** session cost; a single p99-heavy month breaks SMB and Developer, and 500 avg sessions breaks SMB/Developer and barely leaves Enterprise $7.63 before platform cost.

**Recommended model (parameters are hypotheses; formula is in `pricing-model.json → formulas`):**

```
MonthlyPrice = expected_inference_cost + platform_cost + margin
included_allowance = price × (1 − platform_share − target_margin) = 0.60 × price   [platform 10%, margin 30%]
overage_billed = max(0, min(inference, 2×allowance) − allowance) × 1.30             [hard stop at 2× allowance]
effective_concurrency = min(tier.maxAgents, earnedConcurrencyCapacity)
monthly_cost_ceiling = effective_concurrency × per_stream_monthly_budget
boost_24h_cap = min(boosted_ceiling, earned_capacity) × $10/stream
break_even_sessions = price / avg_session_cost
```

| Tier | Price | Allowance (60%) | Hard stop (2×) | Avg sessions within / at hard stop | p90 sessions within | Recommended overage |
|---|---:|---:|---:|---:|---:|---|
| Base (free) | $0 | $0 | **$5/mo hard cap** | 13.1 / 13.1 | 9.5 | none; hard stop |
| SMB | $49 | $29.40 | $58.80 | 76.8 / 153.6 | 55.6 | 1.3× cost |
| Enterprise | $199 | $119.40 | $238.80 | 312.0 / 623.9 | 226.0 | 1.3× cost |
| Developer | $79 | $47.40 | $94.80 | 123.8 / 247.7 | 89.7 | 1.3× cost |

Worked examples (inference at observed cost; platform = 10% of list price; margin after both):

| Case | Inference | Overage billed | Revenue | Margin | Margin % |
|---|---:|---:|---:|---:|---:|
| SMB, 20 sessions avg | $7.65 | $0 | $49.00 | $36.45 | 74.4% |
| SMB, 100 sessions avg | $38.27 | $11.54 | $60.54 | $17.36 | 28.7% |
| SMB, 100 sessions p90 | $52.83 | $30.46 | $79.46 | $21.73 | 27.3% |
| SMB, 500 sessions avg | $191.37 → capped $58.80 | $38.22 | $87.22 | $23.52 | 27.0% |
| SMB, 20 sessions p90 | $10.57 | $0 | $49.00 | $33.53 | 68.4% |
| Enterprise, 20 sessions avg | $7.65 | $0 | $199.00 | $171.45 | 86.2% |
| Enterprise, 100 sessions avg | $38.27 | $0 | $199.00 | $140.83 | 70.8% |
| Enterprise, 100 sessions p90 | $52.83 | $0 | $199.00 | $126.27 | 63.5% |
| Enterprise, 500 sessions avg | $191.37 | $93.56 | $292.56 | $81.29 | 27.8% |
| Enterprise, 500 sessions p90 | $264.16 → capped $238.80 | $155.22 | $354.22 | $95.52 | 27.0% |
| Developer, 100 sessions avg | $38.27 | $0 | $79.00 | $32.83 | 41.6% |
| Developer, 100 sessions p90 | $52.83 | $7.06 | $86.06 | $25.33 | 29.4% |
| Base free, 20 sessions avg | $7.65 → capped $5.00 | $0 | $0 | −$5.00 | n/a |

**Observed run-rate:** $451.75/month-equivalent ≈ 1,180 sessions/month. Enterprise allowance $119.40 covers 312 avg sessions → observed intensity is **3.78×** the allowance. Cost-based list price at 30% margin + 10% platform = **$752.92/month**; current $199 is **26.4%** of it. Treat the observed run-rate as internal R&D / a design-partner profile, not a customer forecast.

**Boost:** each Boost must still earn execution stage, so **effective streams = min(boosted ceiling, earned capacity)**. 24h cap = effective streams × $10:

| Boost product | Stage 1 | Stage 2 | Stage 3 | Stage 4 |
|---|---:|---:|---:|---:|
| SMB Boost (ceiling 4, proposed $49/mo) | $10 | $20 | $40 | $40 |
| Enterprise Boost (ceiling 8, proposed $199/mo) | $10 | $20 | $40 | $80 |

Worked example: SMB Boost, 4 streams × 6 sessions/24h = 24 sessions → $9.19 avg / $12.68 p90 vs $40 cap (4.35× headroom). Enterprise Boost, 8 × 6 = 48 sessions → $18.37 avg / $25.36 p90 vs $80 cap. Observed active-day mean $18.78, p95 $51.53, peak $75.37 → the $80 Enterprise cap covers an operator-peak-like day; $40 SMB cap is 2.13× the observed active-day mean. **But current code allows a new Boost after expiry** (`alreadyBoostedOrActive` checks only `active|converted`, `:1607-1618`; `offerTrial` blocks only an existing active Boost for the same product, `:1694-1699`): at full stage a renewing free Boost costs up to $1,217.60/month (SMB) or $2,435.20/month (Enterprise) → **limit to one Boost per tier per 30 days, or make repeat Boosts paid, and always enforce the 24h cap.**

**Per-stream budgets / concurrency envelopes** (derived from observed operator/8 streams): observed $451.75/mo ÷ 8 = $56.47 → **monthly soft $60 / hard $120**; observed active-day $18.78 ÷ 8 = $2.35 → **daily soft $10 / hard $25**; observed active-day tokens 1.503B ÷ 8 = 187.9M → **daily token soft 250M / hard 500M**; observed monthly tokens 36.16B ÷ 8 = 4.52B → **monthly token soft 6B / hard 12B**.

| Tier | Ceiling | Monthly USD soft / hard | Daily USD soft / hard | Monthly token soft / hard | Daily token soft / hard | Expected cost at 100 avg sessions |
|---|---:|---:|---:|---:|---:|---:|
| Base free | 1 | $5 / $5 (override) | $1 / $1 | 250M / 250M | 50M / 50M | $38.27 (capped at $5) |
| SMB | 4 | $240 / $480 | $40 / $100 | 24B / 48B | 1B / 2B | $38.27 |
| Enterprise | 8 | $480 / $960 | $80 / $200 | 48B / 96B | 2B / 4B | $38.27 |
| Developer | 4 | $240 / $480 | $40 / $100 | 24B / 48B | 1B / 2B | $38.27 |

Ceilings are **worst-case liability bounds**, not expected spend: SMB $240 ceiling = 4.9× its $49 price; Enterprise $480 = 2.4× its $199 price. Expected cost at 100 avg sessions is $38.27; at 500 avg sessions $191.37. Price on **expected usage + allowance**; caps bound the tail.

**Rewards → FlowGate → budget linkage (the missing wiring):**
- Today: rewards increase **parallelism/quality eligibility** (earned stage 1/2/4/8; Boost temporarily raises ceiling/intelligence; delivered plan/structured outputs preserved); pricing increases **authorized ceiling** (1/4/8); **neither carries or creates any token/USD budget or FlowGate change.** FlowGate is a separate plugin with its own budgets and ledger.
- Proposed: **rewards gate quality/parallelism; pricing gates capacity/cost; FlowGate enforces the per-change envelope.** Every effective stream (`min(tier ceiling, earned stage)`) carries the per-stream budgets above. A Boost opens a 24h cap = effective streams × $10 and closes on expiry. Each governed work item inside a stream gets a FlowGate token budget (600k/2M/6M/15M ladder) **and** a USD soft/hard cap; crossing either pauses writes for owner approval; repeat approvals use a watermark, not a new RK per emit. Rewards/credits must not create inference without a matching cap or prepaid balance.

### Q5 — Telemetry gaps and instrumentation order

| Gap | Evidence | Impact |
|---|---|---|
| Project `usage_event` empty | `project_usage_get(P-22, 90d)` at 05:17:13Z: events=0, costUsd=null, tracked=true | no per-project/per-agent/per-tenant billing or P&L |
| Telemetry tab shows global cache | `client.js:10644` `/token-monitor/usage`; `:10659` sums buckets; `:10727-10745` renders; `pm_token_usage` has no project filter; endpoint schema matches | Project Manager "Actual" is machine-wide spend, not the selected project |
| No work-kind/change/task/agent/outcome label | `labels` in `analysis-output.json`; only cwd/preset/model/turns/steps/buckets | work-kind costs cannot be measured |
| No per-request timeline | cache stores session totals; day = session start UTC | cannot price retries, spikes, or exact change cost |
| List rates, not invoices; all models at DeepSeek rates | `pm_token_usage` notes; non-DeepSeek = 94 sessions / 9.88% tokens / 10.56% modeled cost; model=lastUsed | total cost ±unknown; 10.6% is approximated |
| Live moving cache | baseline $919.658 (05:09:15Z) → $920.122 (05:18:07Z): +$0.464; residual growth +$0.296 inferred | billing needs an immutable snapshot/event log |
| One A-001, no bucket split | `.flowgate/`; status.json:197 | change cost is mix-estimated; only low-budget anchor |
| 62-day single-operator sample | 2,404 sessions; 20.5% of tokens on 4 days | no customer mix, plan mix, seasonality or WTP |
| No concurrency/tier/Boost/reward telemetry | cache fields; template state demo-only (`paidConsumerTier=base_intelligence`, `trials=[]`) | cannot calibrate pricing or Boost cost empirically |
| 29 zero-usage entries exclude | 23 no model, 3 flash, 2 sonnet, 1 qwen; 18 blank=true | harmless if excluded consistently (we match `pm_token_usage`); state the denominator |

**Recommended instrumentation order (smallest change that unlocks each decision):**
1. **Persist `usage_event` per request/turn** with: `occurred_at`, `project_id`, `container_id`, `agent_id`/stream id, `session_id`, `flowgate_change_id`/`task_id`, `work_kind`, `model`, `provider`, `pricing_version`, four buckets (+ reasoning), `cost_usd`, `off_peak` flag, `tier`/`boost_id`, `budget_outcome`. This single table unlocks per-project/agent billing, work-kind costs, per-change cost and invoice reconciliation. `usage_event` already exists as the intended board store — it is empty.
2. **Fix attribution in FlowGate:** pass all four buckets or a weighted USD/BET value from the host projection to `recordTokenUsage`; record session usage at change creation and compare delta; make approval a watermark; persist change bucket split and USD estimate in `status.json`/ledger.
3. **Tag work kind at change creation** (FlowGate `kind`/`complexity` already exists for analysis; extend to the 6-kind taxonomy) and carry `change_id` into the usage event; add `outcome` and retry count at task/review close.
4. **Snapshot/freeze billing periods** (daily immutable rollup; include cache file mtime or event-time cutoff) so totals are reproducible; correct the Project Manager Telemetry tab to label "global machine spend (cache)" vs "selected project ledger (usage_event)".
5. **Tie rewards/tier state into the envelope:** store effective concurrency, earned stage, Boost window and the per-stream/tier budget envelope next to the trial/subscription; emit a budget event when a Boost opens/closes.
6. **Reconcile against provider invoices** monthly per model/provider; include off-peak/peak and discounts; replace the all-DeepSeek-rate approximation.
7. **Only then** calibrate pricing on real customer cohorts: sessions/active day, concurrency distribution, tier mix, Boost conversion, cost per accepted outcome.

### Q6 — Honest verdict: how accurate can a pricing model be today?

**It can be an accurate *cost* model for the observed operator at DeepSeek list rates; it cannot yet be an accurate *price list*.** Confidence:

| Claim | Confidence | Why |
|---|---|---|
| Observed totals, distributions, bucket shares, cacheRead dominance, reconciliation | **High** | recomputed from cache; matches `pm_token_usage` bucket-for-bucket at baseline; drift explained to the cent/token; extraction trap quantified |
| Cost of a DeepSeek Flash session at list rates | **High** (estimate) / **Medium** (invoice) | formula deterministic; off-peak/discounts not observable |
| Total all-model inference cost | **Medium** | 10.56% of cost is non-DeepSeek approximated at DeepSeek rates; 11.0% of flash cost is pro; model=lastUsed |
| FlowGate current behavior and A-001 facts | **High** | source + state + ledger + evidence doc agree |
| A-001 USD | **Low–Medium** | bucket split not persisted; range $0.005–$0.027 |
| Work-kind budgets | **Low** | no labels; bands observed, kind mapping proposed; only low=600k anchored to A-001 |
| Tier gross margins at observed session cost | **Medium** (arithmetic) / **Low** (representativeness) | depends on assumed session volumes and one operator's cost distribution; platform cost unmeasured |
| Platform cost, WTP, customer mix, Boost cost | **Unknown** | no data anywhere observed |
| Rewards/Boost/FlowGate budget linkage absent today | **High** | zero template references; code paths read; reward strings are metadata only |
| Operator run-rate as a customer forecast | **Low** | single power-user build machine; 20.5% of tokens on 4 days |

**Confounded / underdetermined:** 62 days of mixed operator usage; heavy context caching (98.8% cacheRead tokens); cacheRead share varies 68%→99% with session size; non-DeepSeek models approximated; lastUsed model attribution; peak-list vs off-peak; one heavy day driven by input; only one observed FlowGate change; zero paying users and a demo-only template state; no platform cost; no outcome/quality data. **Do not launch paid tiers or credit rewards at scale on these price points until usage_event persistence, invoice reconciliation and a design-partner cohort exist.** The defensible near-term moves are the caps/limits (free-tier cap, Boost cap + frequency limit, FlowGate retrigger + low budget, overage/hard-stop architecture) because they bound liability without claiming price accuracy.

---

## 3. Findings

Severity: **High** = can materially misstate cost or create unbounded liability; **Medium** = design/measurement gap that blocks decisions; **Low** = hygiene/clarity.

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| **F-BUDGET-01** | High | **Extraction trap:** cumulative usage is `tokenUsage.val.totals`; `tokenMeasurement.val.usage/.anchor.usage` is only the last step/context usage. Summing the latter yields 614,343,628 tokens / $13.739210 — 0.83% of true tokens and 1.49% of true cost (~120× / ~67× under). Any budget/dashboard built on it is wrong. | `analysis-output.json → dataQuality.extractionTrapCheck`; §1 of telemetry review; lead reproduced independently |
| **F-BUDGET-02** | High | **CacheRead decouples tokens from cost:** 98.78% of tokens vs 47.44% of cost; input+output are 1.21% of tokens vs 52.30% of cost. Cost/M raw = $0.0125 overall, $0.0431 at FlowGate scale; 2M raw tokens can cost $0.012–$2.40 (200×). Raw token budgets are not cost controls. | `totals`, `sizeBands`, `referenceMixes` |
| **F-BUDGET-03** | High | **FlowGate's token budget is session-cumulative raw tokens, not change-scoped USD.** `recordTokenUsage` gets the whole main session's cumulative usage on every emit; a mid-session change inherits prior tokens; A-001's 396,164 is session-cumulative; no bucket split or USD is persisted. Current budgets correspond to $0.0025–$0.025 at overall mix (low–ultra) and $0.0086–$0.086 at FlowGate-scale mix. | `context.ts:86-105,108-130,157`; `runtime.ts:750-760`; `engine.ts:2858-2884`; `A-001/status.json:197` |
| **F-BUDGET-04** | High | **Over-budget risk cards re-trigger after each approval.** `existing` matches only *open* token-budget pendings; after approval the next emit with changed usage > budget creates a fresh RK. A-001 got RK-1/RK-2/RK-3 (205,072 / 295,421 / 344,724) for one 200k budget — three human interruptions for ~1–3 cents of inference. "Approve and retry" is an infinite loop. | `engine.ts:2858-2884`; `A-001/status.json:58-99`; `docs/audits/aios-flowgate-in-place-2026-12-30.md:88-98` |
| **F-BUDGET-05** | Medium | **Default budgets sit far below observed session scale.** Current low=200k covers 31/2,404 sessions (1.29%); ultra=2M covers 340 (14.14%); median session is 7.38M tokens. Recommend 600k / 2M / 6M / 15M (covers 105 / 340 / 997 / 1,821 sessions). Low=600k is A-001-anchored; higher tiers are estimates. | `flowgate.recommendedBudgets`; `sizeBands` |
| **F-BUDGET-06** | Medium | **No work-kind (or task/change/project/agent/outcome) labels exist in the cache.** Only cwd (32 dirs; top 28.79%; this workspace 131 sessions = 5.45%), agentPreset (89.5% standard), lastUsed model, turns/steps, buckets. Work-kind budgets are proposals mapped to token-size bands; per-kind actual cost is unmeasurable today. | `labels`; `telemetry-review.md` §7 |
| **F-BUDGET-07** | High | **Per-project billing has no data; the UI shows global spend as if project-scoped.** `project_usage_get(P-22, 90d)` = 0 events / costUsd null / tracked=true. Project Manager Telemetry reads `/token-monitor/usage?period=` and displays cache-global Actual/Sessions/Tokens/Comparison; the payload schema matches `pm_token_usage`, which has no project filter. | `project_usage_get` result; `client.js:10642-10659,10727-10745`; `spec/desktop-shell-api.json:581-588,734-738` |
| **F-BUDGET-08** | High | **Pricing/Boost/rewards have no cost or FlowGate linkage; liability is unbounded.** Zero template references to tokens/cost/usage/FlowGate. Free tier = 1 agent, no cap (avg $0.38/session, max $20.08). Boost = free 24h ceiling/intelligence raise at full tier price "afterward", no cap in code; `alreadyBoostedOrActive` ignores expired/declined, `offerTrial` blocks only an active Boost → repeatable free Boosts; at full stage one Boost/day exposure ≈ $1,217.60 (SMB) / $2,435.20 (Enterprise) per 30.44 days. | `template/` grep; `governanceService.ts:33,94-99,348-520,933-971,1607-1618,1676-1800` |
| **F-BUDGET-09** | Medium | **At observed cost, flat tiers cover only a narrow volume band.** Break-even: SMB 128 avg / 93 p90 sessions; Enterprise 520 / 377; Developer 206 / 150. 100 p90 sessions loses $3.83 at SMB; 500 avg sessions loses $142.37 at SMB, $112.37 at Developer, leaves $7.63 at Enterprise — before platform cost. Observed operator run-rate $451.75/mo = 3.78× Enterprise's $119.40 allowance; cost-based Enterprise-equivalent price $752.92/mo, current $199 = 26.4%. | `pricing.tiers`, `operatorRunRate` |
| **F-BUDGET-10** | High | **Rewards are quality/readiness gates, not budget grants; the missing linkage is the design gap.** Earned stages 1/2/4/8 and tier ceilings 1/4/8 combine via `min`; Boost raises ceiling/intelligence but not earned stage and creates no budget. Rewards strings are manifest metadata; no reward maps to token/USD budget or FlowGate. Recommend 1:1 per-effective-stream envelopes and Boost 24h caps. | `governanceService.ts:974-1046,1067-1073`; `spec/...sample.json:65,128,198,270`; `template/docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md:129` |
| **F-BUDGET-11** | Medium | **Cost basis is approximate, not invoice.** Peak list rates (off-peak half); all models priced at DeepSeek Flash rates — non-DeepSeek = 94 sessions, 9.88% of tokens, 10.56% of modeled cost; `deepseek-v4-pro` priced at Flash; model is lastUsed only; no discounts/credits/invoices. A-001 bucket split absent. | `rates`, `modelMix`, `nonDeepSeekApproximation`; `pm_token_usage.notes` |
| **F-BUDGET-12** | Medium | **Telemetry is a live, moving, single-operator dataset.** Baseline $919.6582365 → snapshot $920.122267 (+$0.464 in 8m52s); +1 session created after baseline ($0.168) and +$0.296 inferred growth of pre-existing sessions. 62 days, 49 active days, 2,404 sessions, 20.5% of tokens on four days; 29 zero-usage entries excluded; day = session start UTC; no per-request timeline. Billing needs immutable snapshots/events. | `reconciliation`; `dailySummary`; `dataQuality` |

---

## 4. Recommendations

| # | Recommendation | Owner | Priority | Evidence link |
|---|---|---|---|---|
| R1 | **Raise FlowGate low budget 200,000 → 600,000** (or route High-reasoning analysis to medium); adopt ladder **600k / 2M / 6M / 15M**; keep raw-token budget as a work-volume/human-checkpoint guard. | FlowGate config owner | Now | F-BUDGET-04/05 |
| R2 | **Fix the RK retrigger:** one approval per change raises a watermark (next tier or used + 50%), or an explicit "allow remaining overage for this change"; never approve-and-retry loops. | FlowGate owner | Now | F-BUDGET-04 |
| R3 | **Add a cost guard alongside the token guard:** host passes all four buckets or a USD/BET value from the rate table; FlowGate compares per-change delta (session usage at change create) and persists bucket split + USD in status/ledger. | FlowGate + host | Now–next | F-BUDGET-02/03 |
| R4 | **Persist `usage_event` per request/turn** with project/container/agent/change/work-kind/outcome/model/buckets/cost/tier/Boost fields; snapshot/freeze billing periods; make Project Manager Telemetry clearly label global cache spend vs project ledger. | Board/DSH + UI | Next | F-BUDGET-07/12 |
| R5 | **Bound liability now:** free tier hard cap **$5/month** (no Boost); Boost 24h hard cap **= effective streams × $10** ($10/$20/$40/$80 by stage) and **one Boost per tier per 30 days** (or paid Boost); enforce hard stop at 2× allowance. | Template owner | Now | F-BUDGET-08/10 |
| R6 | **Adopt the allowance + overage architecture** as the default pricing shape: allowance = 60% of price, overage at 1.3× cost, hard stop at 2× allowance; keep current list prices as hypotheses until WTP/customer data exist. | Owner + product | Decision | F-BUDGET-09 |
| R7 | **Attach per-stream envelopes to concurrency:** monthly $60/$120, daily $10/$25, tokens 6B/12B and 250M/500M per effective stream; tier ceiling × stream = worst-case ceiling. Rewards/earned stages gate quality/parallelism; pricing gates capacity/cost; FlowGate enforces per-change caps. | Owner + template + FlowGate | Next | F-BUDGET-10 |
| R8 | **Reconcile to invoices** monthly per provider/model, off-peak/peak and discounts; replace the all-DeepSeek-rate approximation; tag `work_kind` + `outcome` to get cost per accepted outcome and 20/100/500-session cohort scenarios. | Finance/owner | Next | F-BUDGET-11 |
| R9 | **Treat observed run-rate as internal R&D**, not a customer forecast; if a customer consumed $451.75/mo the cost-based Enterprise-equivalent price is $752.92/mo, not $199. | Owner | Decision | F-BUDGET-09 |

---

## 5. Owner decisions needed

1. **FlowGate budget policy:** approve low **600,000** (and the 600k/2M/6M/15M ladder) and the approval-watermark fix; confirm that token budget remains a human-attention guard rather than a spend stop.
2. **Change budgeting vs session usage:** choose per-change delta (offset at change creation) or one-active-change-per-session; record bucket split/USD in state.
3. **Pricing architecture:** allowance + overage + hard stop (recommended), or pure flat fee with tight fair-use caps, or pure metered billing.
4. **Assumed parameters:** platform cost 10% of price, target gross margin 30%, allowance 60% of price, overage 1.3×, hard stop 2×, free cap $5/mo — confirm or override.
5. **Free tier:** keep $0 with a $5/month hard cap, or remove free inference / make it trial-credit only.
6. **Boost:** $10/stream/24h cap; one Boost per tier per 30 days or paid Boost; decide whether unlimited sequential free Boosts are intentional.
7. **Credits/rewards policy:** may rewards/credits ever add inference allowance? Recommendation: only with a prepaid balance or a matched cap; rewards gate readiness/parallelism, not spend.
8. **Operator run-rate:** internal R&D or a sellable tier (~$753/mo cost-based at 30% margin)?
9. **Telemetry ownership:** approve `usage_event` persistence schema and the Telemetry-tab labeling fix.

---

## 6. What the telemetry cannot support yet

- **Per-work-kind cost** — no work_kind/change/outcome label; budgets are band-anchored proposals.
- **Per-project / per-agent / per-tenant P&L** — `usage_event` empty; cache is machine-global.
- **Invoice-exact cost / provider margins** — list rates only; non-DeepSeek approximated; off-peak unknown; no discounts/credits.
- **Gross margin including platform cost** — platform cost never measured; all margins are inference-only or parameterised.
- **Willingness to pay / plan mix / churn** — no customer or payment data; template state is demo-only (`paidConsumerTier=base_intelligence`, `trials=[]`).
- **A-001 exact change cost** — only cumulative total and boundary crossings are persisted; no bucket split, no per-request log, and the pre-change baseline is unknown.
- **Concurrency / Boost / reward ROI** — no concurrency or tier/Boost tags on usage; no Boost ever exercised on real usage.
- **Cost per accepted outcome** — no outcome or rework labels; no per-request timeline.
- **Price elasticity / packaging** — 62 days of one power user's build telemetry; 20.5% of tokens on 4 days; not a market sample.

---

## 7. Reproduction, commands and citations

```powershell
# Full deterministic aggregate (Node ESM, builtins only; prints aggregates only)
node research/budget-audit/analyze.mjs --out research/budget-audit/analysis-output.json

# Quick spot checks
node -e "const j=require('./research/budget-audit/analysis-output.json'); console.log(j.totals.usd, j.totals.sessions, j.totals.tokenSharePct, j.totals.costSharePct)"
node -e "const j=require('./research/budget-audit/analysis-output.json'); console.log(j.flowgate.a001, j.flowgate.budgetMappingRecommended)"
```
Live sources:
- `pm_token_usage(period=all)`: called `2026-12-31T05:11:46.409Z` (scanned 2,433, sessions 2,404, $919.805566968); briefing baseline `05:09:15Z` (2,403 sessions, $919.6582365); snapshot file `05:18:07.641Z` (**2,404 sessions, $920.122267**).
- `mcp__board__project_usage_get(projectId="P-22", windowSeconds=7776000)`: `2026-12-31T05:17:13.403Z`, `tracked=true`, `events=0`, `costUsd=null`.

Key source citations (full list in `pricing-model.json → citations` and `telemetry-review.md` §8):
- **FlowGate:** `C:/Users/jason/.dsh-pin-0.2.1/src/dsh-flowgate/src/core/store/config.ts:55`; `src/host/projection/context.ts:86-105,108-130,157`; `src/host/runtime.ts:750-760`; `src/core/engine.ts:2200-2216,2858-2884`; `.flowgate/config.yaml:14-18`; `.flowgate/changes/A-001/status.json:58-99,197`; `.flowgate/state/ledger.jsonl` seq 9–28; `docs/audits/aios-flowgate-in-place-2026-12-30.md:81-98`.
- **Template pricing/rewards:** `template/server/governanceService.ts:33,94-99,348-520,933-971,974-1046,1067-1073,1116-1135,1479,1553,1607-1618,1676-1800,1818-1875`; `template/data/governance-state.json:6-11`; `spec/developer-ui-action-manifests.sample.json:65,128,198,270`; `template/docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md:129`.
- **Telemetry/UI:** `client.js:10642-10659,10727-10745`; `spec/desktop-shell-api.json:581-588,734-738`; `~/.dsh/storages/session_projcache/sessions/*.json` (2,433 `.json`, 2 `.tmp` excluded).

---

## 8. Deliverables

| File | Contents |
|---|---|
| [`analyze.mjs`](analyze.mjs) | Deterministic Node ESM auditor (builtins only); reads projection cache; emits aggregates only; recomputes totals, reconciliation, distributions, size bands, mixes, FlowGate mappings, work-kind proposals, pricing/allowance/Boost/concurrency model. `--out` writes JSON; `--cache-dir` overrides cache path. |
| [`analysis-output.json`](analysis-output.json) | Pinned snapshot `2026-12-31T05:18:07.641Z` — full machine-readable inputs to every number in this report. |
| [`telemetry-review.md`](telemetry-review.md) | Sources, coverage, extraction trap, reconciliation, token buckets, distributions, time series, model mix, anomalies, gaps, citations. |
| [`pricing-model.json`](pricing-model.json) | Rates, formulas, snapshot, distributions, work-kind budgets, FlowGate mapping/recommendations, pricing/allowance/Boost/concurrency worked examples, rewards→FlowGate→budget linkage, assumptions, unknowns, decisions, citations. |
| [`audit-report.md`](audit-report.md) | This report: Q1–Q6, findings F-BUDGET-01..12, recommendations, owner decisions, what telemetry cannot support, honest verdict, citations. |
