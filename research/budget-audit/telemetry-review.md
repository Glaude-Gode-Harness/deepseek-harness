# Telemetry review — DSH session projection cache, 2026-10-31 → 2026-12-31

**Auditor:** budget-auditor (Worker, task-10) · **Snapshot:** `2026-12-31T05:18:07.641Z` · **Scope:** read-only, aggregates only, no session titles/prompts/ids reproduced.
**Machine-readable companion:** [`analysis-output.json`](analysis-output.json) (full output of [`analyze.mjs`](analyze.mjs)); pricing tables in [`pricing-model.json`](pricing-model.json); findings in [`audit-report.md`](audit-report.md).

**Reproduce:**
```powershell
node research/budget-audit/analyze.mjs --out research/budget-audit/analysis-output.json
```
The script uses Node ESM builtins only. It reads `~/.dsh/storages/session_projcache/sessions/*.json` (override with `--cache-dir`), excludes `*.tmp`, skips zero-usage sessions, and emits aggregates only. **The cache is live:** a re-run minutes later gives slightly larger totals because active sessions (including this audit) keep appending. All numbers below are pinned to the saved snapshot unless marked otherwise.

---

## 1. Sources and coverage

| Source | What it is | Observed at | Use |
|---|---|---|---|
| `~/.dsh/storages/session_projcache/sessions/*.json` | DSH session projection cache, one JSON per session | scanned `2026-12-31T05:18:07.641Z` | primary telemetry; recomputed by `analyze.mjs` |
| `pm_token_usage(period=all)` | Host MCP aggregate derived from the same cache | briefing `2026-12-31T05:09:15Z`; own call `05:11:46Z` | baseline to reconcile against |
| `mcp__board__project_usage_get(P-22, 90d)` | Board project `usage_event` store | `2026-12-31T05:17:13.403Z` | per-project/per-agent billing evidence |
| `client.js` + `spec/desktop-shell-api.json` | Project Manager Telemetry tab reading `/token-monitor/usage` | repo read-only | shows what the UI displays |
| `.flowgate/` + pinned `dsh-flowgate` source | change state, ledger, budgets, token accounting | repo & `C:/Users/jason/.dsh-pin-0.2.1` read-only | FlowGate section of audit |
| `template/` | AI OS template server/UI (pricing, rewards) | repo read-only | pricing/rewards section of audit |

### Coverage of the cache scan

| Item | Value |
|---|---:|
| Files in cache dir | 2,435 |
| `.json` session entries | 2,433 |
| `.tmp` files (excluded; in-progress writes) | 2 |
| JSON parse failures / missing totals / missing `createdAt` | 0 / 0 / 0 |
| Zero-usage sessions excluded | 29 |
| **Counted sessions (non-zero usage)** | **2,404** |
| `tokenUsage` schema versions among 2,433 entries | v2: 2,277 · v3: 156 |
| Date range (UTC day of session start) | `2026-10-31` → `2026-12-31` |
| Calendar days / active days / zero-session days | 62 / 49 / 13 |

Zero-usage exclusion detail: 23 entries have no model, 3 are `deepseek-flash`, 2 `anthropic/claude-sonnet-5`, 1 `qwen3.8:27b`; 18 have `sessionListMetadata.blank=true`, 8 `blank=false`, 3 missing. They are empty/aborted starts, not dropped usage. `agentPreset` among counted sessions: `standard` 2,152 · `cordis` 216 · `director-lead` 24 · none 10 · `ptc` 2.

### Reconciliation to `pm_token_usage`

Baseline (briefing, `2026-12-31T05:09:15Z`): 2,432 cache entries scanned → 2,403 sessions, `$919.6582365`.
Snapshot (`05:18:07Z`): 2,433 `.json` entries → 2,404 sessions, **`$920.122267`**.

| Bucket | Baseline (05:09:15Z) | Snapshot (05:18:07Z) | Δ | Δ explained by 1 new session (created after baseline) | Residual = growth of sessions that already existed |
|---|---:|---:|---:|---:|---:|
| input (uncached) | 652,381,144 | 652,582,652 | +201,508 | +106,020 | +95,488 |
| output | 237,733,545 | 237,897,009 | +163,464 | +78,250 | +85,214 |
| cacheRead | 72,718,806,600 | 72,753,376,840 | +34,570,240 | +7,089,408 | +27,480,832 |
| cacheWrite | 7,835,999 | 7,835,999 | 0 | 0 | 0 |
| **total tokens** | **73,616,757,288** | **73,651,692,500** | **+34,935,212** | **+7,273,678** | **+27,661,534** |
| **USD at DeepSeek Flash list** | **919.6582365** | **920.122267** | **+0.464031** | **+0.168242** | **+0.295789** |
| sessions | 2,403 | 2,404 | +1 | +1 | 0 |

**Exact count reconciliation:** 2,432 entries scanned at baseline = 2,403 non-zero + 29 zero-usage. Now 2,433 `.json` = 2,404 non-zero + 29 zero-usage; +2 `.tmp` are excluded. So the 2,403-vs-2,433 gap is fully explained (29 zero-usage + 1 session created after the baseline + 2 temp files), not a disagreement.

**`inputTokens` mapping:** `pm_token_usage.tokens.inputTokens` = cache `uncachedInputTokens`. `totalTokens` = input + output + cacheRead + cacheWrite. Verified by bucket-for-bucket equality at the baseline instant (cacheWrite exactly 7,835,999).

**Residual is live growth, not disagreement.** `pm_token_usage` itself returned different values 8 minutes apart: at `05:11:46Z` it reported 2,433 scanned / 2,404 sessions / `$919.8055670`; the baseline at `05:09:15Z` reported 2,403 / `$919.6582365`. The cache stores only current totals; the residual +27,661,534 tokens / +$0.295789 is inferred (Δ minus the late session), not per-session measured. **Consequence:** billing/reporting must pin a snapshot timestamp and ideally persist immutable per-event usage (see audit F-BUDGET-12).

### Extraction trap: `tokenMeasurement` vs `tokenUsage`

`record.rows.tokenMeasurement.val.usage` (in practice `.anchor.usage`) is only the **last step / current context** usage. `record.rows.tokenUsage.val.totals` is the **cumulative session** usage. Verified across the cache:

| Naive parse (sum of last-step usage) | Correct parse (sum of cumulative totals) | Ratio |
|---|---:|---:|
| 2,220 sessions carry a last-step usage; 614,343,628 tokens | 2,404 sessions; 73,651,692,500 tokens | 0.834% of tokens (~120× under) |
| $13.739210 at DeepSeek rates | $920.122267 | 1.493% of cost (~67× under) |

This exactly reproduces the lead's naive figure (~614M / $13.74). Any budget, dashboard or pricing model that reads `tokenMeasurement` is wrong by ~67× in cost. `tokenUsage.ver` is 2 on most old entries and 3 on newer ones; both expose `val.totals` with the same four fields. See F-BUDGET-01.

---

## 2. Token buckets and cost

Rates (pm_token_usage, `pricedAt 2026-12-07`, DeepSeek V4.1 Flash **peak list**): input $0.30/M · cacheRead $0.006/M · cacheWrite $0.30/M · output $1.20/M. Off-peak is half. **All models are priced at these rates** by `pm_token_usage` (a known approximation, §6).

```
USD = (input×0.30 + output×1.20 + cacheRead×0.006 + cacheWrite×0.30) / 1e6
```

| Bucket | Tokens | Token share | Cost (USD) | Cost share | Rate per M |
|---|---:|---:|---:|---:|---:|
| input (uncached) | 652,582,652 | 0.886% | 195.774796 | 21.277% | $0.30 |
| output | 237,897,009 | 0.323% | 285.476411 | 31.026% | $1.20 |
| cacheRead | 72,753,376,840 | **98.780%** | 436.520261 | **47.442%** | $0.006 |
| cacheWrite | 7,835,999 | 0.011% | 2.350800 | 0.255% | $0.30 |
| **Total** | **73,651,692,500** | 100% | **920.122267** | 100% | — |

**Headline:** cacheRead is **98.78% of tokens but only 47.44% of cost**; input+output are **1.21% of tokens but 52.30% of cost**. Cost per million raw tokens is **$0.012493 overall** — but the same raw token count can cost 50–200× more if it is uncached input or output:

| 2,000,000 raw tokens, all in one bucket | Cost |
|---|---:|
| cacheRead only | $0.012 |
| input only | $0.60 |
| output only | $2.40 |

So a raw token budget is not a cost budget: it maps to a **200× cost range** depending on the bucket mix.

### Billable-equivalent tokens (BET)

Define `BET = input + 4×output + 0.02×cacheRead + 1×cacheWrite = USD / ($0.30/1e6)`. One BET is one uncached-input-rate token; **1M BET = $0.30**. Total observed = 3,067,074,223.8 BET; total raw tokens ÷ BET = 24.0 (the average raw token carries 1/24 of an input token's cost).

---

## 3. Distributions

Per counted session (n = 2,404), nearest-rank percentiles (`sorted[ceil(q·n)-1]`):

| Metric | mean | p50 | p75 | p90 | p95 | p99 | max |
|---|---:|---:|---:|---:|---:|---:|---:|
| Total tokens | 30,637,143 | 7,380,818 | 14,451,018 | 40,935,823 | 128,744,706 | 538,565,428 | 1,827,078,266 |
| Actual USD | **0.382746** | 0.137543 | 0.225127 | 0.528326 | 1.503555 | 5.822986 | 20.075663 |
| min | tokens 13,638 | — | — | — | — | — | USD 0.0012 |

- Mean cost ($0.383) is **2.78× the median** ($0.138); p99 is **15.2× the mean**; max is **52.5× the mean**.
- **Cost is far more concentrated than session count.** Top 1% of sessions (24) = **23.25%** of cost; top 5% (120) = **54.88%**; top 10% (240) = **65.49%**. Sessions costing ≥ $1 (146; 6.07%) = 58.32% of cost; ≥ $5 (36; 1.50%) = 30.50%; ≥ $10 (7; 0.29%) = 10.05%; ≥ $20 (1) = 2.18%.
- Top single session: `2026-12-28`, 1.827B tokens, **$20.075663** (input 13.17M, output 4.39M, cacheRead 1.81B). Top 5 are all ≥ $11.31 and all `deepseek-flash`.
- Token concentration is similar: top 10% of sessions = 74.24% of tokens.

### Cost by session-size band (observed)

| Token band | Sessions | % sessions | % cost | Mean USD | Median USD | p90 USD | p99 USD | Max USD | USD / M raw | cacheRead share of tokens | cacheRead share of cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| <100k | 20 | 0.83% | 0.01% | 0.005835 | 0.004256 | 0.011234 | 0.024212 | 0.024212 | $0.15184 | 67.76% | 2.68% |
| 100k–<600k | 85 | 3.54% | 0.25% | 0.026558 | 0.023969 | 0.050558 | 0.076437 | 0.076437 | $0.07502 | 84.13% | 6.73% |
| 600k–<2M | 235 | 9.78% | 1.32% | 0.051503 | 0.047102 | 0.081070 | 0.114597 | 0.125706 | $0.04025 | 93.51% | 13.94% |
| 2M–<10M | 1,166 | 48.50% | 14.50% | 0.114450 | 0.111650 | 0.167497 | 0.226814 | 0.475503 | $0.02018 | 97.63% | 29.03% |
| 10M–<100M | 761 | 31.66% | 26.86% | 0.324775 | 0.246594 | 0.576158 | 1.019161 | 2.155667 | $0.01356 | 98.76% | 43.71% |
| 100M–<1B | 130 | 5.41% | 47.33% | 3.349846 | 2.923642 | 6.055351 | 9.444381 | 12.777906 | $0.01100 | 98.94% | 53.99% |
| ≥1B | 7 | 0.29% | 9.73% | 12.794565 | 11.305455 | 20.075663 | 20.075663 | 20.075663 | $0.01009 | 99.20% | 58.97% |

Reading: small sessions are expensive *per raw token* ($0.15/M under 100k, $0.075/M at 100k–600k) because a larger share is fresh input/output; large sessions are almost pure cheap cacheRead ($0.010–$0.014/M) but dominate total spend through sheer volume. The 130 sessions ≥100M tokens (5.4% of sessions) are **57.1% of cost**.

### FlowGate-scale mix (budget-sized sessions, 200k–2M tokens)

n = 309 sessions (12.85% of sessions), 329,157,585 tokens, $14.189913:

| Bucket | Token share | Cost share |
|---|---:|---:|
| input | 5.565% | 38.730% |
| output | 1.738% | 48.369% |
| cacheRead | 92.697% | 12.902% |
| **Cost per M raw** | — | **$0.043110** |
| Mean / median / p90 session cost | — | $0.045922 / $0.042855 / $0.077745 |

This is the most relevant mix for FlowGate budgets (200k–2M range): **3.45× the overall cost per raw token**, and cacheRead is only 12.9% of cost. A broader agentic cohort (100k–5M; n=815) costs $0.027359/M raw. The **overall** $0.012493/M is dominated by huge sessions and must not be used to price small work loops.

---

## 4. Time series

| View | Value |
|---|---:|
| Calendar days | 62 (2026-10-31..2026-12-31); 49 active, 13 zero |
| Sessions / calendar day · / active day | 38.77 · 49.06 |
| USD / calendar day · / active day | $14.840682 · $18.778005 |
| Tokens / calendar day · / active day | 1,187,930,524 · 1,503,095,765 |
| Active-day USD: p50 / p75 / p90 / p95 / p99 / max | $11.52 / $25.70 / $48.37 / $51.53 / $75.37 / $75.37 |
| All-calendar-day USD: p50 / p90 / p95 | $8.67 / $36.79 / $51.05 |
| **Monthly-equivalent (30.44 days)** | **$451.750352** (≈1,180.29 sessions/month; 36,160,605,156 tokens) |
| Monthly-equivalent (30-day) | $445.220452 |

Calendar months observed: Oct (only 31st): 3 sessions, $4.590088 · Nov: 794 sessions, 22 active days, $369.503924 · Dec: 1,607 sessions, 26 active days, $546.028255. The range is **62 days (~2.04 months), not a full clean month**; October is one day and the last day is partial (the scan runs during 12-31).

Top 5 days by cost:

| Day | Sessions | USD | Tokens | Input | Output | cacheRead |
|---|---:|---:|---:|---:|---:|---:|
| 2026-12-14 | 61 | **75.371552** | 5,572,716,368 | 116,721,689 | 6,381,137 | 5,449,613,542 |
| 2026-11-02 | 65 | 55.083163 | 4,836,637,436 | 33,879,305 | 13,486,451 | 4,789,271,680 |
| 2026-12-10 | 279 | 51.527768 | 3,613,093,534 | 31,324,094 | 17,286,368 | 3,564,483,072 |
| 2026-11-10 | 18 | 51.046857 | 5,076,303,997 | 29,116,909 | 10,074,256 | 5,037,112,832 |
| 2026-12-09 | 269 | 48.365700 | 3,430,000,511 | 32,226,410 | 15,335,957 | 3,382,438,144 |

**Peaks disagree by metric:** peak cost 2026-12-14 ($75.37, only 61 sessions) vs peak session count 2026-12-10 (279 sessions, $51.53). Dec 14's cost is driven by uncached input: input cost $35.02 (46.5% of the day), output $7.66, cacheRead $32.70 — versus the aggregate input cost share of 21.3%. A session-count or token-volume-only budget would not predict the cost peak. Dec 9–11 were the high-volume swarm days (269 / 279 / 156 sessions; $48.37 / $51.53 / $34.96), matching the briefing.

---

## 5. Model mix

Model is `modelSelection.val.lastUsed.model` — one value per session (last used). If a session switched models, all its tokens are attributed to the last model; there is no per-request model. Cost is at DeepSeek Flash rates for every model.

| Last-used model | Sessions | % sess | Tokens | % tokens | USD @ DS rates | % cost | USD/M raw | cacheRead % of tokens |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| deepseek-flash | 2,254 | 93.76% | 66,190,578,811 | 89.87% | 818.810166 | 88.99% | $0.01237 | 98.88% |
| mai-code-2 | 53 | 2.20% | 5,705,155,642 | 7.75% | 73.992576 | 8.04% | $0.01297 | 97.95% |
| mai-code-2-flash | 8 | 0.33% | 1,473,745,474 | 2.00% | 18.030305 | 1.96% | $0.01223 | 98.40% |
| gemini-4-hydrogen | 22 | 0.92% | 88,526,880 | 0.12% | 4.551619 | 0.49% | $0.05142 | 86.32% |
| deepseek-v4-pro | 56 | 2.33% | 181,469,699 | 0.25% | 4.153446 | 0.45% | $0.02289 | 96.59% |
| anthropic/claude-sonnet-5 | 7 | 0.29% | 12,158,542 | 0.02% | 0.566880 | 0.06% | $0.04662 | 86.71% |
| anthropic/claude-opus-5.5 | 4 | 0.17% | 57,452 | 0.0001% | 0.017275 | 0.002% | $0.30069 | 0% |
| **Non-DeepSeek (5 models)** | **94** | **3.91%** | **7,279,643,990** | **9.88%** | **97.158656** | **10.56%** | — | — |

Notes:
- 89.0% of modeled cost is `deepseek-flash`; non-DeepSeek models are 3.9% of sessions, 9.9% of tokens, **10.6% of cost at DeepSeek rates**. Their real provider invoices are not available; the actual share could be higher or lower. `mai-code-2` alone has 110.7M **uncached input** tokens; at a plausible premium coding-model rate this could exceed its $73.99 DeepSeek-rate figure by a large multiple. Treat total cost as **DeepSeek-rate-normalized**, not invoice-verified.
- `deepseek-v4-pro` (56 sessions) is priced at Flash rates here; if Pro has a higher list price, its $4.15 is understated.
- `anthropic/claude-opus-5.5` has only 4 tiny sessions (57k tokens, $0.017).

---

## 6. Anomalies and notable observations

1. **Extraction trap** — last-step vs cumulative usage (above). The single biggest reliability hazard.
2. **Live cache drift** — baseline `$919.6582365` (05:09:15Z) → `$920.122267` (05:18:07Z): +$0.46 in ~9 minutes while active sessions run. Re-running `analyze.mjs` later will not reproduce the same cents; it reproduces the *calculation*, and `analysis-output.json` is the pinned snapshot.
3. **CacheRead share swings by session size** — 67.8% of tokens for <100k sessions vs 99.2% for ≥1B sessions. The overall 98.78% is not representative of small work loops (FlowGate-scale 92.70%).
4. **Heavy tail** — top 1% of sessions carry 23.25% of cost; max session $20.08 vs mean $0.38. Flat-fee pricing without caps is exposed to a small number of cache-miss / long-loop sessions.
5. **Peak day ≠ peak sessions** — Dec 14 cost spike from uncached input (46.5% of day cost). Input-heavy days break token-volume heuristics.
6. **29 zero-usage entries** — blank/aborted sessions; excluded from counts to match `pm_token_usage` (2,404). If included, average cost drops and session count rises; do not mix denominators.
7. **Temp files and schema versions** — 2 `.tmp` excluded, no double counting; `tokenUsage.ver` 2 vs 3 both expose `val.totals` and are handled identically.
8. **No per-request timeline / no work-kind** — daily attribution is by *session start* (UTC); a session created before midnight and running after is fully attributed to the start day. A 2-day session appears on day 1.

---

## 7. What the telemetry cannot support yet

| Gap | Evidence | Consequence |
|---|---|---|
| No work-kind / task / change / project / agent / outcome labels | `labels` object in `analysis-output.json`: only cwd (32 distinct; top cwd 28.79%; this workspace 131 sessions = 5.45%), `agentPreset`, model, turns/steps, token buckets | per-work-kind budgets are proposals anchored to token-size bands, not measured per-kind costs (§ work kinds in audit) |
| Project `usage_event` store empty | `mcp__board__project_usage_get(P-22, 90d)` at 05:17:13Z: `events=0`, all token sums 0, `costUsd=null`, `tracked=true` | no per-project or per-agent billing, no project-level P&L, no tenant attribution |
| Project Manager Telemetry tab shows cache-global numbers | `client.js:10642-10659` fetches `/token-monitor/usage?period=`; `client.js:10727-10745` renders actual/hypothetical USD, sessions, summed tokens; `spec/desktop-shell-api.json:581-588` documents the view; `pm_token_usage` has no project filter and its schema matches the fields the tab reads | the tab looks project-scoped but is not; a selected project's "actual" is the whole machine's cache spend |
| No per-request rows | cache has session totals only; `period` is session-start day | cannot reconstruct retries, per-turn cost spikes, or exact FlowGate change cost |
| No invoice data | `pm_token_usage` notes: "Actual spend is DeepSeek V4.1 Flash at peak list rates; off-peak is half, so the actual is conservative" | cost is list-rate estimate, not billed amount; no discounts/credits |
| Non-DeepSeek models priced at DeepSeek rates | `pm_token_usage.costs.actual.id="deepseek"`; model table above; model = `lastUsed` only | 10.56% of modeled cost is an approximation; model-switching sessions misattributed |
| No concurrency / tier / Boost / reward data | cache has no tier, trial, stage, or agent-stream fields; template state is a single demo snapshot (`template/data/governance-state.json`: `paidConsumerTier=base_intelligence`, `trials=[]`) | pricing cannot be calibrated on paying-customer usage; only cost-side reference model possible |
| 62-day single-operator sample | 2,404 sessions, one machine/workspace mix, 49 active days; 15.13B of 73.65B tokens (20.5%) on 12-09, 12-10, 12-11 and 12-14 alone | not a customer distribution; no plan mix, no seasonality, no WTP |
| FlowGate A-001 only | `.flowgate/` has one change; no bucket split in change state; `.flowgate/metrics/` not populated with token history | change USD for A-001 is mix-estimated ($0.005–$0.027), not measured |

---

## 8. Verification commands and citations

```powershell
# Recompute all aggregates (builtins only, no session content printed)
node research/budget-audit/analyze.mjs --out research/budget-audit/analysis-output.json

# Key aggregate spots in the saved snapshot
node -e "const j=require('./research/budget-audit/analysis-output.json'); console.log(j.totals.usd, j.totals.sessions, j.totals.tokenSharePct, j.totals.costSharePct)"
```
- Project usage ledger: `mcp__board__project_usage_get(projectId="P-22", windowSeconds=7776000)` → `totals.events=0`, `costUsd=null`, `tracked=true` (`asOf 2026-12-31T05:17:13.403Z`).
- Telemetry aggregate: `pm_token_usage(period=all)` called `2026-12-31T05:11:46.409Z`: scanned 2,433, sessions 2,404, actual $919.805566968; briefing baseline `05:09:15Z`: 2,403 sessions, $919.6582365. Both superseded by the pinned snapshot `05:18:07Z` ($920.122267).
- UI: `client.js:10642-10659` (fetch + summed tokens), `client.js:10727-10745` (Telemetry card), `spec/desktop-shell-api.json:581-588` and `:734-738` (Project Manager route contract).
- FlowGate: pinned `src/dsh-flowgate/src/core/store/config.ts:55`; `.flowgate/config.yaml:14-18`; `src/host/projection/context.ts:86-105,108-130,157`; `src/host/runtime.ts:750-760`; `src/core/engine.ts:2200-2216,2858-2884`; `.flowgate/changes/A-001/status.json:58-99,197`; `docs/audits/aios-flowgate-in-place-2026-12-30.md:81-98`.
- Template/no-linkage and pricing citations are in [`audit-report.md`](audit-report.md) §Evidence.
