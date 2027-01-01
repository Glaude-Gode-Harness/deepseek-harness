# Token / USD budget model (FR-6.7, F-BUDGET-04)

> Status: raw-token tiers, change-scoped accounting, approval watermark, and USD billable-equivalent guard implemented; USD-guard rate calibrated to the observed Harness billing mix (owner decision, see §6).
> Related: [requirements FR-6.7](../02-需求规格说明.md), [technical design §8.2](../03-技术方案.md), generated evidence [token-budget-telemetry.md](token-budget-telemetry.md) and [token-budget-decision.json](token-budget-decision.json).

## 1. Requirement (recorded from the owner's telemetry research)

FlowGate counts **raw, unweighted tokens**:

```text
uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens
```

The host reports this **session-cumulative** count (no USD weighting). Budgets are
therefore a **work-volume** guard, not a provider invoice. The owner's telemetry
research established the tier table and the inference cost equivalents:

| Tier | Old tokens | Old inference cost (USD) | Old gross margin | Proposed tokens |
|---|---:|---:|---:|---:|
| low | 200,000 | 0.0086 | 99.97% | **600,000** |
| medium | 600,000 | 0.0259 | 99.90% | **2,000,000** |
| high | 1,200,000 | 0.0517 | 99.79% | **6,000,000** |
| ultra | 2,000,000 | 0.0862 | 99.66% | **15,000,000** |

The old table implies a **FlowGate-scale mix** of about **$0.0431 per 1M raw tokens**
(max deviation 0.232%). The proposed tiers keep the complexity ladder and scale each
allowance with the seven-stage pipeline. Gross margin is a pricing-policy input and
cannot be derived from token counts alone.

Additional owner requirements (2026-12-31):

1. **F-BUDGET-04 retrigger fix**: one approval must not raise a fresh RK on every
   subsequent emit. Keep an **approval watermark** (allowed: one approval per change,
   but a watermark is used here).
2. **Change-scoped budget**: budget usage belongs to the change, not the whole host
   session. Host session-cumulative readings must be converted to per-change usage.
3. **Dual guard**: keep the raw-token work-volume guard and add a
   **USD / billable-equivalent guard** alongside it.
4. **Telemetry decision artifact**: provide a tool that scans the other desktop
   install's telemetry and validates pricing so the budgets have parity with
   governance and the pipeline.

A-001 (low / normal / analysis) reached 396,164 raw tokens and raised RK-1/2/3 at
205,072 / 295,421 / 344,724 (three approvals) for an estimated $0.005–$0.027 of
inference under the old tiers. This is the observed retrigger loop that motivates
the watermark.

## 2. F-BUDGET-04 root cause and fix

`FlowEngine.recordTokenUsage` previously created a token-budget RK whenever the
usage exceeded the budget and **no open** token-budget pending existed. After the
owner approved the pending, it was no longer open, so the next emit created a new
RK at the same exceeded total (RK-1 → RK-2 → …). Approving again only unblocked
one emit.

Fix:

- On approval of a `token-budget` risk pending, record
  `change.tokenBudgetWatermark = usedAtApproval + allowance`.
- `allowance = max(tokenBudget, usdBudget / usdPerMillionTokens × 1,000,000)`, so
  one approval covers both guards.
- `recordTokenUsage` raises a new RK only when a guard is exceeded **and** usage is
  beyond the watermark. Within the watermark, decisions can continue without
  repeated cards.

## 3. Change-scoped accounting

New `ChangeStatus` fields (`src/core/types.ts`):

- `tokenUsage`: change-scoped cumulative raw tokens.
- `tokenUsageSessionTotal`: last raw session reading observed for this change.
- `tokenBudgetWatermark`: last owner-approved usage ceiling.

Pure logic lives in `src/core/budget/index.ts`:

- First observation only anchors the session counter (prior session tokens are not
  charged to a new change; legacy changes keep their recorded usage).
- Later readings add only the delta.
- A smaller reading means the host session counter reset (new session); that
  session's reported tokens count as new work for the same change.

## 4. Dual guard configuration

`limits` in `.flowgate/config.yaml` (defaults in `src/core/store/config.ts`):

```yaml
limits:
  token_budget: { low: 600000, medium: 2000000, high: 6000000, ultra: 15000000 }
  usd_budget: { low: 0.0058, medium: 0.0193, high: 0.058, ultra: 0.1449 }
  usd_per_million_tokens: 0.009662
```

- `token_budget` is the raw-token guard.
- `usd_budget` is the billable-equivalent guard; `usd_per_million_tokens` converts
  raw tokens to estimated USD. `0` disables a guard.
- Legacy frozen contracts without `usd_budget` / `usd_per_million_tokens` derive
  them from the token budget at the default rate (no crash, no silent loss of the
  guard).
- A `budget.exceeded` ledger event and pending item record both token and USD
  values; pending items still use `data.trigger = "token-budget"` for
  compatibility.

## 5. Telemetry decision tool

`scripts/telemetry-budget.mjs` (run via `pnpm telemetry:budget -- ...` or
`node scripts/telemetry-budget.mjs`):

- Reads only `<home>/sessions/**/session.v4.jsonl.zstd` from one or more DSH
  homes (`--home` may be repeated; Windows and WSL UNC paths both work).
- Decompresses multi-frame zstd session logs, reads top-level
  `assistant/message.data.usage`, dedupes by `event.seq`, and sums
  `inputTokens` (uncached) + `outputTokens` + `cacheReadTokens` + `cacheWriteTokens`.
- Writes only aggregates (session token distribution, tier coverage, FlowGate-
  marked subset, pricing checks); no prompts, tool output, credentials, or raw
  session rows.
- Optionally ingests a provider usage export (`--billing-dir` with `cost-*.csv` and
  `amount-*.csv`) and reports by-type, by-model and by-source-label blended rates.
- Emits `docs/impl/token-budget-decision.json` (schema
  `flowgate.token-budget-decision/1`) and `docs/impl/token-budget-telemetry.md`.
- Records the pinned DSH sources used for telemetry semantics (repo, docs,
  `packages/telemetry`, `docs/subsystems/otel.md`,
  `docs/subsystems/product-telemetry.md`).

Artifact status is `pass` only when every check passes; it is `warn` (exit code 1)
when, for example, actual Harness-billed rates disagree with the calibrated rate.

## 6. Validation evidence (2026-12-31)

- Targeted tests: `test/core/budget.test.ts`, `test/core/store/config.test.ts`,
  `test/integration/engine-audit.test.ts` — **61 passed**.
- Combined telemetry scan (Windows daily `C:\Users\jason\.dsh` + WSL Ubuntu-24.04
  `~/.dsh`, 45-day window, 2026-12-31): **2,583 / 2,583 session files** (2,497 with
  usage; 7 FlowGate-marked). Raw components: uncachedInput 706,111,818 · output
  234,532,153 · cacheRead 69,640,401,222 · cacheWrite 7,835,999.
- Proposed tier coverage across those sessions: low 3.36% · medium 13.86% · high
  41.77% · ultra 76.09% (session totals include all activity; FlowGate budgets are
  change-scoped, so this is contextual evidence).
- Pricing table consistency: max deviation **0.232%** from $0.0431/1M → pass.
- **Billing validation from the 2026-12-02..12-31 provider export:** the combined
  Harness-billed rows show **$0.009662 per 1M raw tokens**, which is the
  observed billed mix (the vendor blended rate is $0.009344/M). The owner chose
  this observed Harness-billed rate as the USD-guard basis, so the calibrated
  rate was changed from the table's implied $0.0431/M to **$0.009662/M** and the
  USD budgets to **$0.0058 / $0.0193 / $0.0580 / $0.1449**.

Interpretation: the raw-token tiers (600k / 2M / 6M / 15M) are consistent with the
owner-supplied table and telemetry work volume. The table's USD inference-cost
assumptions were **~4.5× higher** than actual Harness-billed blended cost in the
newest export (cache-hit-heavy mix), so the owner selected the observed
Harness-billed rate for billable parity. The tool records both rates and re-runs
the comparison on each scan.

## 7. Decision recorded

1. Raw-token tiers **600k / 2M / 6M / 15M** adopted (owner input, 2026-12-31).
2. USD-guard rate: **calibrated to observed Harness billing, $0.009662 per 1M raw
   tokens** (owner selected, 2026-12-31), with USD budgets **$0.0058 / $0.0193 /
   $0.0580 / $0.1449**.

Re-run `scripts/telemetry-budget.mjs` after more telemetry or pricing changes; the
artifact status is `pass` only when the table, configured USD budgets and billing
rate agree.
