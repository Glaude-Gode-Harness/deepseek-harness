# Peer review — SkyDive at $25 per billed hour (ChatGPT review verified and corrected)

**Date:** 2026-12-30 · **Task:** T-877 (G-206) · **Status:** peer-review verification and hourly-plan proposal; **no pricing, budget, template or FlowGate change applied.**
**Input:** ChatGPT peer review supplied by the owner, priced at **$25 per billed hour** using the audit's FlowGate-scale inference cost of **$0.0431 per million raw tokens** (from [`audit-report.md`](audit-report.md) Q3 and the audit snapshot in [`analysis-output.json`](analysis-output.json), `2026-12-31T05:18:07.641Z`).
**Related:** [`pricing-model.json`](pricing-model.json) → `hourlyPlanSkyDive`; proposed decision **D-BUDGET-12** in [`docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`](../../docs/decisions/2026-12-30-budget-pricing-audit-proposal.md).

---

## 1. Verdict

- **The peer's arithmetic is correct.** Every token-cost and inference-margin figure in both tables reproduces exactly from `tokens × $0.0431/M` and `1 − cost / $25` (differences are $0.00004 rounding only).
- **The peer's core risk conclusion is correct and matches this audit:** uncontrolled usage across sessions and parallel workers is the larger economic risk; change-scoped budgets and actual spend tracking are needed to protect margins. That is F-BUDGET-02/03/04/07 and R1–R4/R7 of the audit.
- **The margin framing is not:** the figures are **inference-only contribution margins**, not gross margin. They exclude the hosting, compute, storage, support, payment-processing and platform costs the peer itself says still need to be deducted. At the audit's assumed 10% platform cost, each margin drops by 10 points (e.g. Ultra one-budget: 97.41% → 87.41%).
- **The "one full budget consumed per billed hour" assumption is not a property of FlowGate.** FlowGate budgets are per-change, session-cumulative raw-token thresholds; there is no hourly allowance, hourly reset, USD conversion or cross-session/cross-worker hourly aggregate. One billed hour can contain many changes, sessions and streams; one change can span hours. Margins depend on **how much usage occurs per billed hour**, not on the size of one budget.
- **Using one $/M rate for every tier misstates cost.** Observed cost per million raw tokens falls from $0.1518/M (<100k sessions) to $0.0101/M (≥1B sessions) as cache-read share rises. At observed band mixes, a 6M budget costs about **$0.12** and a 15M budget about **$0.20**, not $0.2586 and $0.6465 — the peer overstates those two tier costs by about **2.1×** and **3.2×**.
- **The larger tail and concurrency risk is real:** 24.25% of observed sessions exceed 15M tokens; 5.70% exceed 100M; 7 sessions ≥1B average **$12.79**; p99 session **$5.82**; max **$20.08**. One max-cost session in an hour leaves 19.7% inference-only margin (9.7% after assumed 10% platform). Eight streams each consuming one Ultra budget per hour cost $5.17/h at the peer's rate (69.3% after platform); at the observed average-day rate of 6.13 sessions/hour, one stream costs $2.35/h (80.6% after platform) but eight streams at that same per-stream rate cost $18.78/h (14.9% after platform).

**Bottom line:** $25/hour is comfortably viable at typical observed daily intensity if billed across a normal working day (80.6% margin after assumed 10% platform at 8 billed hours per active day), but the peer's 99% margins are a best case under an unenforced assumption. The control that protects the margin is an **account-level hourly USD/BET envelope shared by every session and worker** — not the raw-token FlowGate budget, and not "one budget per hour."

---

## 2. Peer arithmetic verification

Formula: `cost = tokens / 1e6 × $0.0431`; `inference margin = 1 − cost / $25`.

| Tier | Tokens | Peer cost | Exact cost @ $0.0431/M | Peer margin | Verified inference margin |
|---|---:|---:|---:|---:|---:|
| Current low | 200,000 | $0.0086 | $0.008620 | 99.97% | 99.97% |
| Current medium | 600,000 | $0.0259 | $0.025860 | 99.90% | 99.90% |
| Current high | 1,200,000 | $0.0517 | $0.051720 | 99.79% | 99.79% |
| Current ultra | 2,000,000 | $0.0862 | $0.086200 | 99.66% | 99.66% |
| Proposed low | 600,000 | $0.0259 | $0.025860 | 99.90% | 99.90% |
| Proposed medium | 2,000,000 | $0.0862 | $0.086200 | 99.66% | 99.66% |
| Proposed high | 6,000,000 | $0.2586 | $0.258600 | 98.97% | 98.97% |
| Proposed ultra | 15,000,000 | $0.6465 | $0.646500 | 97.41% | 97.41% |

All rows verified within $0.00004 rounding. The proposed ladder (600k / 2M / 6M / 15M) is the same ladder recommended by this audit (`audit-report.md` Q3, R1).

**Margin after the audit's assumed 10% platform cost of price ($2.50/hour):** `(25 − 2.50 − cost) / 25`.

| Tier | Peer cost | Inference-only margin | After assumed 10% platform |
|---|---:|---:|---:|
| Proposed low 600k | $0.0259 | 99.90% | 89.90% |
| Proposed medium 2M | $0.0862 | 99.66% | 89.66% |
| Proposed high 6M | $0.2586 | 98.97% | 88.97% |
| Proposed ultra 15M | $0.6465 | 97.41% | 87.41% |

"Gross margin" properly includes cost of goods sold (hosting/compute/storage/support/payment processing/platform). Those costs are **not measured** in the telemetry; the inference-only numbers above are contribution margins before those costs.

---

## 3. Correction 1 — one $/M rate does not fit every tier

The audit's `$0.0431/M` is the **FlowGate-scale mix for sessions of 200k–2M tokens** (n = 309). Mix shifts with session size: longer sessions carry a larger cache-read share (cheaper per token). Observed by size band (audit snapshot):

| Session size band (raw tokens) | Sessions | Session share | Mean cost/session | $/M raw tokens | cacheRead share of tokens |
|---|---:|---:|---:|---:|---:|
| <100k | 20 | 0.83% | $0.005835 | $0.151841 | 67.8% |
| 100k–<600k | 85 | 3.54% | $0.026558 | $0.075024 | 84.1% |
| 600k–<2M | 235 | 9.78% | $0.051503 | $0.040251 | 93.5% |
| 2M–<10M | 1,166 | 48.50% | $0.114450 | $0.020181 | 97.6% |
| 10M–<100M | 761 | 31.66% | $0.324775 | $0.013556 | 98.8% |
| 100M–<1B | 130 | 5.41% | $3.349846 | $0.010996 | 98.9% |
| ≥1B | 7 | 0.29% | $12.794565 | $0.010094 | 99.2% |

Using the observed band mix for each budget size (the band in which a session of that size sits):

| Proposed tier | Peer cost @ $0.0431/M | Observed-band estimate | Ratio | Inference-only margin (band estimate) | After assumed 10% platform |
|---|---:|---:|---:|---:|---:|
| Low 600k (600k–2M mix) | $0.0259 | **$0.0242** | 0.93× | 99.90% | 89.90% |
| Medium 2M (600k–2M mix) | $0.0862 | **$0.0805** | 0.93× | 99.68% | 89.68% |
| High 6M (2M–10M mix) | $0.2586 | **$0.1211** | **0.47×** | 99.52% | 89.52% |
| Ultra 15M (10M–100M mix) | $0.6465 | **$0.2033** | **0.31×** | 99.19% | 89.19% |

Note: applying a budget-edge cost to a session is itself only an approximation — FlowGate compares a **session-cumulative** total with the budget, and actual bucket mix and prefix usage determine the true cost. The band estimate is a better point estimate than a single small-session mix; the peer's figures are a conservative upper bound for large tiers, not an expected cost.

---

## 4. Correction 2 — "one full budget per billed hour" is not enforced

What FlowGate actually does (verified in the audit from pinned FlowGate 0.1.0 source):

- `tokenUsageFromProjection` sums `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens` — raw tokens including cacheRead; no USD, no bucket weighting, no model price.
- `readTokenUsage` reads the **main session's cumulative** usage; `recordTokenUsage` compares it with `limits.token_budget[change.complexity]`. A change created mid-session inherits prior session tokens; a new session resets usage.
- Budgets are per **change/complexity**, not per **billed hour**. There is no hourly clock, no reset, no conversion to USD and no cross-session/cross-worker aggregation.
- The current retrigger bug (F-BUDGET-04): only *open* token-budget pendings suppress a new RK, so after an approval the next emit with changed usage above budget raises a fresh RK. Approve-and-retry loops; it is not an hourly fuse.
- There is no `usage_event` store populated (P-22: 0 events, `costUsd: null`), and the session cache has no per-request timestamps or hourly labels — so the number of budgets consumed per billed hour cannot be measured today.

Consequences for the peer's statement "you retain $24.35 per billed hour after inference alone":

- It is true only if exactly **one** 15M budget is consumed in the hour and there is **no** other usage, no concurrent worker and no platform cost.
- At the peer's own Ultra cost, **8 streams** each consuming one Ultra budget in the hour cost `8 × $0.6465 = $5.172/h` → **$17.33 retained (69.3%)** after assumed 10% platform; 10 Ultra budgets/hour cost $6.465 → **$16.03 (64.1%)**; zero margin after platform at **34.8 Ultra budgets/hour** (or 110.7/hour at the observed 15M-band mix of $0.2033).
- One Ultra budget covers only 15M raw tokens. **24.25% of observed sessions exceed 15M**, 37.36% exceed 10M, 5.70% exceed 100M; the p99 session is 538.6M tokens / **$5.82**, and the max is 1.827B tokens / **$20.08**. One max session in an hour leaves 19.70% inference-only margin (9.70% after assumed 10% platform); two max sessions exceed the entire $25 in inference.
- Budgets also work in the other direction: applying 15M as an hourly allowance would let an average observed active day (1.503B tokens, 49.06 sessions) consume 100.2 Ultra budgets if allocated per session. At the peer's $0.6465 that would look like $64.78/day against an actual observed cost of **$18.78/day** — the single-$/M method overstates cost by 3.45× because heavy sessions are cache-heavy.

The key question for a $25/hour product is therefore **what is included per billed hour and what happens when the account exceeds it** — not the size of one FlowGate per-change budget.

---

## 5. Corrected hourly economics at $25/billed hour

Assumptions stated explicitly: inference at the audit's observed session costs; an assumed platform cost of 10% of price ($2.50/hour); hosting, compute, storage, support and payment-processing costs are **not** included (unmeasured). "Margin" below is after inference and the assumed 10% platform only. Actual billed-hour occupancy is unmeasured (no per-request timestamps).

### 5.1 Break-even volumes per billed hour

Inference consumes the whole $25 at the counts below; at $22.50 (after assumed 10% platform) it breaks even slightly earlier.

| Session cost basis | Cost/session | Sessions/hour to $25 (inference only) | Sessions/hour to $22.50 (after 10% platform) | Sessions per $7.50/hour inference budget |
|---|---:|---:|---:|---:|
| Observed mean | $0.382746 | 65.32 | 58.79 | 19.60 |
| Observed p90 | $0.528326 | 47.32 | 42.59 | 14.20 |
| Observed p99 | $5.822986 | 4.29 | 3.86 | 1.29 |
| Observed max | $20.075663 | 1.25 | 1.12 | 0.37 |

Token break-even per hour: **$25** buys 2,001M raw tokens at the overall observed mix ($0.012493/M), 914M at the agentic mix ($0.027359/M) or **580M** at the FlowGate-scale mix ($0.0431/M). At $22.50: 1,801M / 822M / 522M. At a $7.50/hour inference allowance: 600M / 274M / 174M.

Why one number is not enough: the same raw-token allowance can cost 3.45× more or less depending on cache-read share. An hourly control should be **USD or billable-equivalent tokens (BET)**, not raw tokens. BET = `input + 4×output + 0.02×cacheRead + cacheWrite`; `$1 = 3.333M BET` at these list rates.

### 5.2 Observed active-day intensity spread over N billed hours

Observed: 49 active days in 62 calendar days; 2,404 sessions / 49 = **49.06 sessions and $18.78 inference per active day**; peak day $75.37 (61 sessions). "After platform" = (revenue − $2.50×N − inference) / revenue with revenue = $25×N.

| Billed hours on the day (N) | Avg day: inference/hour | Avg day: inference-only margin | Avg day: after 10% platform | Peak day: inference/hour | Peak day: inference-only margin | Peak day: after 10% platform |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | $18.78 | 24.9% | 14.9% | $75.37 | −201.5% | −211.5% |
| 2 | $9.39 | 62.4% | 52.4% | $37.69 | −50.7% | −60.7% |
| 4 | $4.69 | 81.2% | 71.2% | $18.84 | 24.6% | 14.6% |
| 6 | $3.13 | 87.5% | 77.5% | $12.56 | 49.8% | 39.8% |
| 8 | **$2.35** | **90.6%** | **80.6%** | $9.42 | 62.3% | 52.3% |
| 10 | $1.88 | 92.5% | 82.5% | $7.54 | 69.9% | 59.9% |
| 12 | $1.56 | 93.7% | 83.7% | $6.28 | 74.9% | 64.9% |
| 24 | $0.78 | 96.9% | 86.9% | $3.14 | 87.4% | 77.4% |

Only billed **active** hours are assumed to earn revenue; idle hours are not billed. The table shows the same observed usage can swing from a 14.9% to an 86.9% post-platform margin depending on how many hours the usage is billed across — a product/billing-rule decision, not an inference-cost fact.

### 5.3 Monthly equivalent ($25/hour × N billed hours per active day)

Monthly equivalent uses the audit's 30.44-day month (24.06 active days; inference $451.75/month).

| Billed hours per active day | Revenue/month | Inference share | Margin after assumed 10% platform |
|---:|---:|---:|---:|
| 1 | $601.44 | 75.1% | 14.9% |
| 2 | $1,202.87 | 37.6% | 52.4% |
| 4 | $2,405.74 | 18.8% | 71.2% |
| 8 | **$4,811.48** | **9.4%** | **80.6%** |
| 12 | $7,217.23 | 6.3% | 83.7% |
| 24 | $14,434.45 | 3.1% | 86.9% |

This is an illustrative operator profile at observed usage, not a customer forecast. There is no WTP, customer-mix, churn, hosting or payment-processing evidence.

### 5.4 Concurrency: sessions per hour across streams

Inference/hour = sessions per hour × mean session cost. S = 6.13/h is the observed active-day rate spread over 8 hours (49.06/8). At the peak-day mean session cost ($75.37/61 = $1.2356), the same counts cost much more.

| Sessions per hour (all streams) | At observed mean $0.3827: inference/hour | Margin after assumed 10% platform | At peak-day mean $1.2356: inference/hour | Margin after assumed 10% platform |
|---:|---:|---:|---:|---:|
| 6.13 (observed active-day rate over 8h, 1 stream) | $2.35 | 80.6% | $7.57 | 59.7% |
| 12.26 (2 streams at that rate) | $4.69 | 71.2% | $15.15 | 29.4% |
| 24.53 (4 streams at that rate) | $9.39 | 52.4% | $30.31 | −31.2% |
| 49.06 (8 streams at that rate) | $18.78 | 14.9% | $60.62 | −152.5% |
| 65.32 (break-even at mean) | $25.00 | −10.0% | $80.71 | −232.8% |

An 8-stream Enterprise ceiling at the observed *whole-account* daily throughput would mean each stream is as busy as today's entire account — possible only if every stream is kept fully loaded. That is exactly why the account-level hourly envelope must cover **all** streams: the worst-case liability is set by the concurrency ceiling, not by per-change budgets.

---

## 6. Recommended SkyDive $25/hour control — proposed D-BUDGET-12

Values below are proposals for owner decision, consistent with the audit's hourly-equivalent parameters (allowance 60% of price, overage 1.3× cost, hard stop 2× allowance, platform 10% of price). **Not applied.**

1. **Price:** $25 per **billed active hour**; do not bill idle time. Define the billing boundary explicitly (suggest a fixed clock hour or a rolling 60-minute window) and whether partial hours round up.
2. **Account-level hourly envelope, shared by every session, change and worker:** included inference allowance **$15/account-hour** (= 60% of $25); overage billed at **1.3× cost** above $15; **hard stop $30/account-hour** (= 2× allowance). If metered overage is not enabled at launch, use a **flat hard cap of $15/account-hour** (floor: 30% margin after assumed 10% platform).
3. **Per-stream sub-cap:** divide the account allowance and hard stop across effective streams (`min(tier ceiling, earned stage)`): e.g. 8 streams → $1.875 included and $3.75 hard **per stream-hour**; 4 streams → $3.75 / $7.50. The **account cap is the hard bound**; the per-stream share only stops one stream consuming the whole hour. Unused stream budget may be shared within the account, never beyond the account cap.
4. **Billing examples:** observed average day over 8 billed hours = $2.35/h inference → 80.6% post-platform margin; peak day over 8 billed hours = $9.42/h → 52.3%; peak day compressed into 4 billed hours = $18.84/h → $15 allowance exceeded, overage (18.84−15)×1.3 = $4.99 → revenue $29.99, margin after platform and inference ≈ 28.8%; the $30 hard stop is not reached. Peak day compressed into 1 hour would hit the $30 hard stop early and must pause until the next window.
5. **Do not use FlowGate's per-change raw-token budget as the hourly control.** Keep the 600k/2M/6M/15M ladder as the work-volume/human-attention guard, and add the USD/BET hourly meter that aggregates across sessions and workers. Fix the RK retrigger/watermark (D-BUDGET-02) and make FlowGate budgets change-scoped (D-BUDGET-03) separately.
6. **Enforcement data required before launch:** `usage_event` per request/turn with timestamp (billed-hour attribution), session/change/agent/stream/project ids, model, four token buckets, USD/BET cost, tier/stage/Boost, and budget outcome (D-BUDGET-11). Until then, billed-hour occupancy and cross-stream aggregation cannot be computed; do not advertise a per-hour cap that is not enforced.
7. **Boost and free tier remain separate caps:** 24h Boost cap = effective streams × $10 (audit recommendation), one Boost per tier per 30 days or paid; free tier $5/month hard cap. Boost must not lift the hourly account envelope without a matching cap.

**Alternatives for the owner:** (a) flat $25/hour with a tighter **$7.50/hour** inference hard cap (60% floor after platform; at mean session cost that allows 19.6 sessions/hour) for a safer launch; (b) pure metered billing; (c) monthly tiers as already proposed. Observed usage fits comfortably under the $15/hour option at normal daily intensity; the choice is how much tail risk to retain.

---

## 7. What the peer review gets right, and what the audit adds

| Point | Peer review | Audit position |
|---|---|---|
| Token-cost and inference-margin arithmetic for one budget | Correct | Verified exactly |
| Proposed ladder 600k / 2M / 6M / 15M | Correct | Same ladder recommended (R1) |
| Bigger risk is uncontrolled usage across sessions and parallel workers | Correct | Confirmed quantitatively: 8 streams at observed rate → 14.9% post-platform; peak-day rate → loss |
| Change-scoped budgets + actual spend tracking protect margins | Correct | Matches F-BUDGET-02/03/04/07 and R1–R4, R7 |
| "Gross margin" 97–99% | Inference-only; excludes platform/hosting/payment; after assumed 10% platform 87.4–89.9% | Label as inference-only contribution margin; gross margin requires measured COGS |
| One $/M rate for all tiers | Overstates high/ultra cost 2.1×/3.2× vs observed band mixes | Mix varies 15× across bands; use band mix or BET |
| "One full budget per billed hour" | Assumption; not enforced by FlowGate | FlowGate is per-change, session-cumulative raw tokens; no hourly clock/reset/USD; retrigger loop; no cross-stream aggregate |
| "Retain $24.35 per billed hour" | Only one-Ultra-budget, single-stream, no platform cost | $21.85 after 10% platform; $17.33 (69.3%) at 8 streams × one Ultra budget/h; one max session leaves $2.42 after platform (9.7%) |
| Extra: 24.25% sessions >15M, 5.70% >100M, max $20.08 | Not mentioned | Budget size alone does not bound session cost; per-hour/account USD cap is the bound |
| Extra: FlowGate retrigger bug, session-cumulative accounting | Not mentioned | F-BUDGET-03/04; fix needed regardless of hourly price |

---

## 8. Cost per active agent-hour — DeepSeek V4.1 Flash physics (owner follow-up)

**Source:** [`hourly-physics.mjs`](hourly-physics.mjs) → [`hourly-physics.json`](hourly-physics.json), generated `2026-12-31T05:37:29.877Z` from the live read-only session projection cache. **Active agent time** = `sessionStats.val.llmMs + sessionStats.val.toolMs` (model time + tool time). Cost at the same DeepSeek V4.1 Flash peak list rates. Filter: `modelSelection.val.lastUsed.model === "deepseek-flash"` → **2,249 timed sessions** (2,254 tagged; 10 sessions across all models lack timing; 2,433 cache files, 2,404 non-zero-usage sessions, 29 zero-usage). Wall-clock was excluded: `timeContext.lastMessageTime − identity.createdAt` is inconsistent with active time for some sessions (active time exceeds the timestamp span), so only active agent time is used. Live-cache drift means these totals differ slightly from the pinned `05:18Z` snapshot.

### 8.1 Headline — what one hour of a DeepSeek Flash agent costs

| Measure (active agent-hour) | Value |
|---|---:|
| Sessions with active timing | 2,249 |
| Observed inference cost (Flash rates) | $819.05 |
| Total active agent hours (LLM 401.89 h + tool 350.64 h) | 752.53 h |
| **Average — fleet-weighted (total $ ÷ total active hours)** | **$1.09 / active hour** (exact $1.0884) |
| **Average — unweighted across sessions** | **$1.47 / active hour** ($1.4700) |
| **Median session** | **$1.47 / active hour** ($1.4685) |
| p75 / p90 / p95 / p99 | $1.74 / $2.03 / $2.20 / $2.74 per active hour |
| **Maximum observed session-average rate** | **$8.40 / active hour** (short session: 0.5 active min, $0.0673, 10 steps, 1.8M tokens) |
| Max among sessions ≥10 active min | $3.36 / active hour |
| Max among sessions ≥30 active min | $2.74 / active hour |
| Max among sessions ≥60 active min | $2.74 / active hour |
| Median session duration | 5.9 active min (mean 20.1 min; max 1,366.3 min = 22.8 h) |
| Max total cost of one session | **$20.08**, over 900.1 active min → $1.34 / active hour |

**Plain answer:** the average is about **$1.09 per active agent-hour** (fleet-weighted; **$1.47** if you average per session), the median session burns **$1.47 per active hour**, and the maximum observed session-average is **$8.40 per active hour** (a very short, cache-heavy session). For sessions long enough to be a meaningful "hour of work", the worst observed was **$3.36/h** (≥10 active min) and **$2.74/h** (≥30–60 active min), with p99 **$2.74/h**. There is **no enforced hourly cap today** — FlowGate's highest per-change budget (15M tokens ≈ $0.20–$0.65) does not bound an hour of session usage; the proposed D-BUDGET-12 account hard stop would be the enforced ceiling (e.g. $30/account-hour, or $15 included; tighter $7.50/h option).

### 8.2 By session length — short sessions cost more per active hour

| Active duration | Sessions | Total cost | Active hours | Weighted $/active h | Median session $/h | p99 session $/h | Max session $/h |
|---|---:|---:|---:|---:|---:|---:|---:|
| <1 min | 61 | $1.20 | 0.60 | $2.00 | $1.82 | $8.40 | $8.40 |
| <5 min | 910 | $73.14 | 46.77 | $1.56 | $1.59 | $3.49 | $8.40 |
| ≥5 min | 1,339 | $745.90 | 705.76 | $1.06 | $1.35 | $2.42 | $3.36 |
| ≥10 min | 568 | $617.28 | 615.81 | $1.00 | $1.22 | $2.51 | $3.36 |
| ≥30 min | 171 | $481.06 | 512.70 | $0.94 | $1.12 | $2.52 | $2.74 |
| ≥60 min | 124 | $436.59 | 479.85 | $0.91 | $0.98 | $2.52 | $2.74 |
| ≥120 min | 82 | $370.80 | 423.27 | $0.88 | $0.89 | $2.21 | $2.21 |

Longer sessions are cheaper per active hour because the fixed initial context/cacheWrite and cacheRead-heavy turns dominate short runs. The heavy sessions cost a lot in **total** but not per hour: the $20.08 session ran 900.1 active min (15.0 h → $1.34/h); the $14.89 session ran 1,366.3 active min (22.8 h → $0.65/h). The top 10 sessions by total cost all run at **$0.65–$1.34 per active hour**.

### 8.3 At the $25/hour price

| Basis | Inference $/active hour | Inference-only margin | After assumed $2.50/h platform |
|---|---:|---:|---:|
| Fleet-weighted average | $1.09 | 95.65% | 85.65% |
| Median session | $1.47 | 94.13% | 84.13% |
| p90 | $2.03 | 91.89% | 81.89% |
| p95 | $2.20 | 91.19% | 81.19% |
| p99 | $2.74 | 89.03% | 79.03% |
| Max observed session-average | $8.40 | 66.38% | 56.38% |

**Important distinction:** these are average burn rates *per session* (session cost ÷ session active time), not instantaneous peaks; the telemetry has no per-request timeline. A session can have a single expensive turn above its average. And the observed max ($8.40/h) is an observation, not a policy cap — with no hourly envelope the liability is unbounded; with 8 concurrent agents each at the observed max, the account could spend $67/h (inference) before platform cost. D-BUDGET-12's shared account-level envelope is what bounds that.

### 8.4 What is not included

- 155 non-DeepSeek sessions (mai-code-2, deepseek-v4-pro, gemini-4-hydrogen, Claude, mai-code-2-flash) are excluded from the Flash-only headline; all-model weighted rate is $1.02/active hour with a max of $63.69/h from an Anthropic 0.1-minute session (excluded from Flash max).
- `sessionStats` is missing for 10 sessions; cost is list-rate estimate (peak rates; off-peak is half); no per-request timestamps; no invoice reconciliation.
- "Active" includes tool execution time; LLM-only cost rate is $2.04 per LLM hour ($819.05 / 401.89 LLM hours) because tool time carries no inference cost. If "running" means model time only, $2.04/LLM-hour is the Flash average; if it means agent active time including tools (used here), $1.09/active hour.

---

## 9. What is still unmeasured

- **Billed-hour occupancy:** the session cache has only start timestamps; per-request timestamps and durations are missing, so how many billed hours the observed usage spans is unknown. The active-day tables are scenario spreads, not measured hourly billing.
- **Cross-session/stream hourly aggregation:** no hourly meter exists; `usage_event` has 0 rows for P-22.
- **Platform/hosting/compute/storage/support/payment costs:** unmeasured; the 10% platform share is an assumption and payment processing alone is a percentage + fixed fee.
- **Customer willingness to pay, plan mix, churn, concurrency and Boost behavior:** no customer or production billing data; the template state is demo-only.
- **Model cost:** non-DeepSeek models (9.88% of tokens / 10.56% of modeled cost) are approximated at DeepSeek rates; no invoice reconciliation yet (F-BUDGET-11).

**Recommended next step:** pilot the account-level hourly USD/BET envelope with `usage_event` timestamps on a small group before setting a public $25/hour guarantee. Until then, the honest statement is: at observed usage $25/hour has healthy margin at normal daily intensity, but the margin is capped by the hourly account envelope and concurrency ceiling — not by FlowGate's per-change token budgets.
