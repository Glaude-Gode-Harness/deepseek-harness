# Process efficiency and connected-hour budgeting — SkyDive at $25/hour

**Date:** 2026-12-30 · **Task:** T-878 (G-206) · **Status:** PROPOSED model and design findings; **no pricing, budget, template, FlowGate or application code changed.**
**Companion files:** [hourly-physics.json](hourly-physics.json) and [hourly-physics.mjs](hourly-physics.mjs) (measured active-agent rates); [connected-hour-model.mjs](connected-hour-model.mjs) → [connected-hour-model.json](connected-hour-model.json) (scenarios); [hourly-pricing-peer-review.md](hourly-pricing-peer-review.md); [`pricing-model.json`](pricing-model.json) → `connectedHourModel`; proposed decisions **D-BUDGET-13..15** in [`docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`](../../docs/decisions/2026-12-30-budget-pricing-audit-proposal.md).

**Owner direction:** the next budgeting item is **process efficiency**. Billing is on **connected hours** (e.g. the user's mic is on and the SkyDive connection stays open), while inference cost is **actual model usage**, **all parallel workers** count, and **idle time carries connection and infrastructure costs**. The auditor must reconcile **total cost per connected hour** against **$25**, not the $1.09 per active agent-hour. Reference findings supplied by the owner: mic-on idle connection; remote-viewer redesign (one-way TTS, deterministic connection, queued client-side text, event-driven 1–24 fps video, timestamped limited-string context); upload processing (worker-first, claims with sources, verified vs claimed, large files never in the agent context, very large files sliced for parallel processing).

**Evidence boundary:** inference rates are **measured** from session telemetry. Connected hours, streaming cost, infrastructure cost, storage and per-upload cost are **not measured**; the $5.00/connected-hour non-inference figure is an explicit assumption, not a bill. The three reference documents are design/research inputs: the paper says its calculations are illustrative and not measured production results; the upload-disclosure note is v0.1 and deliberately minimal; the scaling note is a design rationale with an illustrative token-reduction example.

---

## 1. The formula to budget against

```
Revenue            = connected hours × $25
Inference          = actual model usage across every session / worker (tokens × billed rates)
Streaming          = connection, mic audio, TTS, video frames, transport/egress
Infrastructure     = deterministic compute, queues, connection state, indexing, storage
Other              = platform, payment processing, support, retries/rework, allocated fixed cost

Margin             = (Revenue − Inference − Streaming − Infrastructure − Other) / Revenue
Total cost per connected hour = (Inference + Streaming + Infrastructure + Other) / connected hours
```

This matches the owner's formula and the Governed Velocity paper's total delivery cost `C` (§5.1: model cost + indexing/refresh, retrieval, validation, orchestration, compute, network, external fees, human effort, retries/rework, allocated fixed costs; each expense recorded once). It also matches the paper's rule that the economic endpoint is **cost per accepted outcome**, not cost per token — see §6 of the paper (validated outcome velocity `V`, cost per accepted weight `ΣC / ΣW_final`, including failed/abandoned attempts and rework).

**What changed from the earlier hourly model:** earlier we treated billing as $25 per *active* hour and derived an inference-only envelope. Under connected-hour billing, **revenue runs during idle time** while inference may be zero; the key ratio is therefore `total cost per connected hour`, with inference across all parallel workers in the numerator. The $1.09/active agent-hour is an **input** to that calculation, not the cost per billed hour.

---

## 2. Measured inference rates (input to the model)

From [`hourly-physics.json`](hourly-physics.json) (`generatedAt 2026-12-31T05:37:29.877Z`): 2,249 timed `deepseek-flash` sessions, **$819.05**, **752.53 active agent-hours** (model time 401.89 h + tool time 350.64 h), active time = `sessionStats.llmMs + sessionStats.toolMs`; 49 active days in the telemetry window.

| Basis | $ per active agent-hour |
|---|---:|
| Fleet-weighted average (total $ ÷ total active hours) | **$1.0884** |
| Unweighted mean per session | $1.4700 |
| Median session | **$1.4685** |
| p90 / p95 / p99 | $2.0265 / $2.2020 / **$2.7414** |
| Maximum observed session-average | **$8.4047** (short 0.5-min session) |
| Max among sessions ≥10 / ≥30 / ≥60 active min | $3.3556 / $2.7414 / $2.7414 |

Observed per active day (Flash-only): **$16.72 inference**, **15.36 active agent-hours**. All-model equivalent: $920.34 over 49 active days = **$18.78/day**, 18.38 active agent-hours/day. Peak day in the audit window: **$75.37** (all models, 61 sessions).

Because a connected hour contains many sessions and parallel workers, inference per connected hour is:

```
Inference per connected hour = Σ over active workers (active minutes in the hour / 60 × that worker's $/active hour)
```

Equivalently, on the observed average day: `inference per connected hour = $16.72 ÷ connected hours per day`, with average concurrently active workers = `15.36 ÷ connected hours per day`.

---

## 3. Reconciliation against $25: observed days

Non-inference assumption for the tables below: **$5.00/connected hour** = streaming $1.00 + infrastructure $1.50 + platform/payment/support $2.50 (ASSUMPTIONS — not measured; replace with provider bills). Sensitivity: **every $1.00/h of non-inference cost moves margin by 4.0 percentage points at $25**.

### 3.1 Observed average active day, Flash-only ($16.72 inference, 15.36 active agent-hours)

| Connected hours/day | Inference/connected h | Avg concurrent active agents | Total cost/connected h (incl. $5 assumed) | Margin | Inference-only margin |
|---:|---:|---:|---:|---:|---:|
| 1 | $16.72 | 15.36 (exceeds 8-stream ceiling) | $21.72 | 13.1% | 33.1% |
| 2 | $8.36 | 7.68 | $13.36 | 46.6% | 66.6% |
| 4 | $4.18 | 3.84 | $9.18 | 63.3% | 83.3% |
| **8** | **$2.09** | **1.92** | **$7.09** | **71.6%** | **91.6%** |
| 12 | $1.39 | 1.28 | $6.39 | 74.4% | 94.4% |
| 24 | $0.70 | 0.64 | $5.70 | 77.2% | 97.2% |

All-model average day ($18.78 inference, 18.38 active agent-hours): 4h → $4.70/h, $9.70 total, **61.2%**; 8h → $2.35/h, $7.35 total, **70.6%**; 24h → $0.78/h, $5.78 total, **76.9%**; 1h → $18.78/h, $23.78, 4.9% (and 18.38 concurrent agents is infeasible under a 1/4/8-stream ceiling).

**Reading:** with typical observed usage, billing connected hours is very favourable to margin as long as the connection is held for several hours and the non-inference cost stays near the assumed $5/h or below. The equation flips at high concurrency or when the day's usage is compressed into 1–4 connected hours.

### 3.2 Concurrency: every worker fully active for the whole connected hour

Inference per connected hour = workers × measured $/active agent-hour; margin after assumed $5 non-inference in parentheses.

| Fully active workers | Weighted $1.0884/h | Median session $1.4685/h | p99 $2.7414/h |
|---:|---:|---:|---:|
| 1 | $1.09 — 95.6% (75.6%) | $1.47 — 94.1% (74.1%) | $2.74 — 89.0% (69.0%) |
| 2 | $2.18 — 91.3% (71.3%) | $2.94 — 88.3% (68.3%) | $5.48 — 78.1% (58.1%) |
| 4 | $4.35 — 82.6% (62.6%) | $5.87 — 76.5% (56.5%) | $10.97 — 56.1% (36.1%) |
| **8** | **$8.71 — 65.2% (45.2%)** | **$11.75 — 53.0% (33.0%)** | **$21.93 — 12.3% (−7.7%)** |

At the observed maximum session-average ($8.40/h), 8 fully active workers would cost **$67.24/h** in inference alone — far above $25. That is the tail the envelope must stop; it is not typical usage.

**Break-even connected hours/day** for the observed days (with $5/h assumed non-inference):

| Target margin | Avg day Flash-only ($16.72) | Avg day all models ($18.78) | Peak day ($75.37) |
|---:|---:|---:|---:|
| 0% (break-even) | 0.84 h | 0.94 h | 3.77 h |
| 30% floor | **1.34 h** | **1.50 h** | **6.03 h** |
| 50% | **2.23 h** | **2.50 h** | **10.05 h** |
| 60% | 3.34 h | 3.76 h | 15.07 h |

**Peak-day spread** (all models, $75.37): 4h → $18.84/h inference, $23.84 total, **4.6%** margin; 6h → $12.56/h, $17.56, 29.8%; 8h → $9.42/h, $14.42, 42.3%; 10h → $7.54/h, $12.54, 49.9%; 12h → $6.28/h, $11.28, 54.9%; 24h → $3.14/h, $8.14, 67.4%.

### 3.3 What the non-inference line must be to hold margin

At **8 workers fully active**, the most streaming + infrastructure + platform cost the $25 price can absorb:

| Target margin | Max total cost/h | Weighted ($8.71 inf) | Median ($11.75 inf) | p99 ($21.93 inf) |
|---:|---:|---:|---:|---:|
| 30% | $17.50 | $8.79 | $5.75 | impossible (−$4.43) |
| 50% | $12.50 | $3.79 | $0.75 | impossible (−$9.43) |
| 60% | $10.00 | $1.29 | impossible (−$1.75) | impossible (−$11.93) |

At 8 fully active workers the **inference alone** is 47% of revenue at the median rate and 88% at p99; if that concurrency is common, the price cannot carry much streaming/infra at a 30–50% margin. With 1–4 active-equivalent workers it can carry much more. This is why the budget must be an **account-level connected-hour envelope** (all workers), not a per-change token budget.

### 3.4 Proposed connected-hour envelope — D-BUDGET-13 (not applied)

At $25/connected hour, with the illustrative $5.00/h non-inference allowance:

| Line | Soft (50% target margin) | Hard (30% floor) |
|---|---:|---:|
| Revenue | $25.00 | $25.00 |
| Inference — all workers combined | **$7.50** | **$12.50** |
| Streaming + infrastructure + platform/payment/support (assumed $5.00 in total) | $5.00 | $5.00 |
| Total cost | **$12.50** | **$17.50** |
| Retained margin | **$12.50 (50%)** | **$7.50 (30%)** |

Worker/rate ceilings implied by the soft and hard inference budgets (average fully active workers during the connected hour):

| Rate basis | Soft $7.50/h | Hard $12.50/h |
|---|---:|---:|
| Fleet-weighted $1.0884 | 6.89 | 11.48 |
| Median session $1.4685 | 5.11 | 8.51 |
| p99 $2.7414 | 2.74 | 4.56 |

Mechanics:
- **Revenue on connected hours** (mic/connection open); idle connection accrues streaming/infrastructure only, **not** inference.
- **All sessions and parallel workers share the account-level connected-hour cap**; per-worker/per-stream sub-caps prevent one worker consuming the whole hour (e.g. inference share ÷ effective streams).
- **Soft cap** $12.50 total/h → alert/queue/throttle/overage decision; **hard cap** $17.50 total/h → pause or owner approval. Overage, if enabled, should be billed at 1.3× cost with the hard stop.
- **Idle hour economics:** with inference $0 and assumed $5/h non-inference, margin is **80%**; if streaming + infrastructure alone are $2.50/h, margin is **90%**. The redesign's goal is to push idle non-inference cost toward the low end — and the measured cost must replace the $5 placeholder.
- **Revise D-BUDGET-12:** its "per billed active hour" basis is superseded by the connected-hour billing basis if the owner adopts D-BUDGET-13. D-BUDGET-12's inference-only $15/$30 active-hour envelope remains the fallback if billing stays active-hour based.

---

## 4. Process efficiency — where it enters the budget

The efficiency objective is **lower total cost per connected hour** and **more validated outcome per connected hour** — not lower token counts by themselves. The Governed Velocity paper's KPI set applies: cost per accepted outcome/weight (including rework and failed attempts), validated outcome velocity, capacity utilization, capacity/peak seats, rework, and network performance; the scaling note's allocation rule says buy deterministic compute where rules/evidence decide and buy model intelligence only where judgment is required.

**Margin sensitivity at $25:** each $1/h of streaming/infrastructure/platform cost is **4.0 percentage points**; each fully active worker for a whole hour is **4.35 points** (weighted) / **5.87 points** (median) / **10.97 points** (p99). Efficiency that removes $2/h of idle streaming/infrastructure improves margin by 8 points; efficiency that removes one median-rate fully-active worker improves it by 5.87 points; context slicing that cuts uncached input cost affects a smaller share (see §5.3).

### 4.1 Mic-on idle connection (SkyDive example)

- The connection is open while the mic is on, so **revenue continues on connected hours** while the agent is not thinking. In the model, an idle connected hour has **inference $0** and cost = streaming + infrastructure (plus platform); at the assumed $5/h that is an **80% margin**, and at $2.50/h non-inference it is **90%**.
- The budget must therefore distinguish **connected hours** (revenue basis), **active agent-hours** (inference driver), and **idle hours** (non-inference cost only). A single "active-hour" metric misstates both revenue and cost.
- The engineering rule that follows: during mic-on idle, hold **no model session/GPU/agent loop**; keep only the audio/control connection and minimal deterministic state. Billing and measurement must prove idle inference is actually zero, not merely assumed.

### 4.2 Remote viewer: managed deterministic connection + event-driven video

Owner's design: replace a live two-way server connection with a **managed connection handled by deterministic math**; mic only needs speech→TTS, queue and deliver; agent response is text queued/delivered client-side; video output can be **1–24 fps** because a person is not watching the stream — only necessary data matters; context from video is captured, summarised and logged as a **limited, timestamped string**, not full video; if no meaningful change occurs, no event is logged.

| Component | Current live pattern (as described) | Proposed process-efficient pattern | Budget line affected |
|---|---|---|---|
| Connection | Live server connection held for the session | Deterministic managed connection; mic audio/control only | Streaming + infrastructure (lower idle cost; no live model session) |
| Speech | Two-way conversation path | One-way mic → speech-to-TTS; queue/deliver | Streaming (audio only) |
| Agent response | Server-streamed interaction | Text queued and delivered client-side | Streaming/infrastructure (fewer round trips) |
| Video | Full-motion stream for a human viewer | 1–24 fps, change-driven; no event on no meaningful change | Streaming (bytes/frames) + inference (vision tokens) |
| Context | Full video/context accumulates | Limited timestamped string summarising meaningful changes | Inference (bounded tokens) + storage |
| Idle | Server session may stay live | No inference; only connection + minimal infra | Idle connected-hour cost = streaming + infrastructure only |

**Quantified relative effect on video volume** (illustrative assumptions; actual codec, resolution, bandwidth and model cost are unmeasured):

| Video policy | Relative frame volume vs full-motion 24 fps | Frame reduction |
|---|---:|---:|
| 24 fps | 1.00× | 0% |
| 12 fps | 0.50× | 50% |
| 6 fps | 0.25× | 75% |
| 1 fps | 0.0417× | 95.8% |
| 1 fps + only meaningful changes (assumed 10% of sampled frames) | 0.00417× (6 frames/min) | **99.58%** |

Budget treatment: the connected-hour envelope includes **all video-event inference and streaming**; cap frames/events per connected hour and cap the per-event context string length; meter frames sent/processed/changed, video bytes, mic seconds, TTS seconds and event count; compare against the live-stream baseline. **No event may trigger a model call when the change detector says nothing meaningful changed**; change detection itself should be deterministic. This is a design approval (D-BUDGET-14), not a measured saving claim.

### 4.3 File uploads: worker-first processing, claims, disclosure

Owner's design: uploads are handled by a worker; informative files with text are logged as **claims with source references** and deployed to research workers with search tools as required; workers can search the project, pinned repos, MCP connections or the internet (within permission); sources are verified, documented, and split into **verified** and **claimed**; **large files never hit the agent directly** — they are processed first, the original is saved as a reference artifact and claims are stored in JSON or posted to a DB via MCP as required; **very large files are broken into slices processed in parallel**.

**Cost mapping:**

| Upload stage | Cost line | Budget rule |
|---|---|---|
| Intake, hashing, disposition row, classification | Infrastructure (deterministic; no model) | Per-upload overhead; record `upload:<id>`, size, mime, digest, classification, disposition, location |
| Deterministic parsing/indexing/claim extraction prep | Infrastructure | Prefer deterministic extraction for paths, hashes, line ranges, schemas; no model call for mechanical work |
| Claim extraction + verification reasoning | Inference (bounded workers) | Per-upload worker envelope; count every worker in the account connected-hour envelope; cap slices/concurrency per upload |
| Research workers (project/pinned repos/MCP/internet) | Inference + network/streaming | Only when requirements need search; cite source; split verified vs claimed; count in the same envelope |
| Original reference artifact + claims JSON/DB | Infrastructure (storage/DB) | R2/D1/local-only storage per GB-month; original stored once; claims are small JSON/DB rows; quarantine persists until resolved |
| Very large files sliced across workers | Infrastructure + inference; **parallel worker multiplier** | Slice count × worker budget counts; do not let slicing bypass the account connected-hour cap |

**Reference numbers (illustrative, not our measured cost):**

- Governed Velocity paper §5.2 / Table 3: 8 workers × 100,000 vs 12,000 input tokens = 800,000 → 96,000 tokens (**88.0% input-token reduction**); at $2/M uncached input, cost $1.600 → $0.192, plus $0.450 indexing/governance → compared cost **$1.600 → $0.642 (59.9% reduction)**. The paper states this is illustrative, excludes common costs, and requires testing against a caching-enabled baseline at actually billed rates.
- Repriced at DeepSeek Flash uncached input $0.30/M: 800,000 tokens = **$0.240** vs 96,000 = **$0.0288** → saving **$0.2112** per 8-worker run before indexing cost. If the baseline would have been cache-read at $0.006/M, the same token cut saves only ~$0.0042 — so the saving depends on the caching-enabled baseline, exactly as the paper warns.
- Our fleet cost mix: uncached input is **21.28%** of inference cost ($195.77 of $920.12), output 31.03%, cacheRead 47.44%, cacheWrite 0.26%. A 50% cut in uncached input tokens saves about **10.6%** of inference cost only if nothing else changes; cutting cacheRead tokens is dramatically less valuable. For fresh uploads the incremental input is uncached, so per-upload savings can be larger than the fleet average — measure per upload.
- The scaling note's deterministic allocation: indexing/parsing, dependency resolution, schema validation, context retrieval, resource allocation and mechanical gate validation are deterministic; reserve model intelligence for ambiguity, design, judgment, code generation. Budget deterministic compute as infrastructure and measure inference only where judgment is genuinely required. "Why pay a reasoning model to repeatedly discover information the system has already discovered, validated and indexed?"

**Disclosure and storage cost — from the User Upload Disclosure note (v0.1):**

- A **disposition row per upload, written at upload**, not at deletion: `upload:<id>` with `path, digest, size, mime, uploaded_at, uploader`; `classification` = document | image | archive | config | credential-match | unknown; `disposition` = pending | kept | quarantined | deleted; `disposed_at, disposed_by, reason`; `location` = r2://… | d1:record | local-only.
- **Invariant:** `kept + quarantined + deleted + pending == total uploads`. The budget/cost ledger should join to this row, so every upload's storage and processing cost is attributable and no file leaves without a row.
- **Secrets are quarantined, never deleted**: a credential match is recorded, the owner is told where it is, and the value is never logged. Cost implication: quarantined objects **continue to incur storage**; deletion is not the default and cannot be used as a cost saving. Logs hold path, digest, pattern class — never values (same rule in the cost/telemetry ledger).
- **Where the record lives:** the note says session memory loses the record on an abandoned session; a D1 record from first upload is needed so cost/disposition survives. **What counts as an upload** (pasted text, screenshot, 100 MB zip, agent-created file) is open and changes the count and therefore the cost unit. **Retention vs worktree:** uploads land in an ephemeral worktree; "keep for N days" requires the file to leave the worktree at intake, otherwise the retention setting governs nothing — and storage cost cannot be planned.
- The note is deliberately minimal (disclosure, not full retention): retention periods, GitHub mirror, per-project settings, knowledge library and session-summary steering are deferred. Those are open budget inputs (storage duration and mirror egress are cost drivers). Precedence: system default → user → project, with **strictest security class winning**; a project cannot be configured into leaking. For budgets, security and disclosure requirements are **non-compensable** (the paper's rule): cheaper processing cannot override quarantine/authority.
- **Budget implication:** upload-triggered workers can consume inference even when the user is not connected. They must be charged to an **account-level upload/worker envelope** (or prepaid credits) and counted in total spend; otherwise parallel upload workers bypass the connected-hour price. Large files never enter the main agent context; the original stays a reference artifact; slices are bounded and their inference counts.

---

### 4.4 Local-model worker (Ollama) — final component

Owner follow-up: add a **local model option where Ollama runs as a worker to offload costs**, proposed as a paid-version upgrade for deterministic/bounded work. Full analysis and governance reconciliation: [`local-model-worker-option.md`](local-model-worker-option.md); scenarios: `connected-hour-model.json → localWorkerOption`; proposed **D-BUDGET-16**.

- **Governance:** it is **not in our plans**; it is in the adopted **AIOS Governing Documents** — `OLLAMA_RUNTIME_STANDARD.md` (AIOS-OPS-001, v0.1.0 ratified 2026-04-08), AIOS-SPEC-009 §16–§17, AMD-2026-008. Ollama is the approved local inference runtime for sovereign **interpretation** (summarize, classify, extract actions, propose reply bullets) over retrieved **Workspace mail/calendar** content; deterministic policy/execution-plan evaluation and mechanical gates **must remain deterministic** and must not move to a local LLM. Readiness (`running_ready`), disclosure, no silent remote fallback, audit trail and trust-zone confinement are required. The standards are silent on price/entitlement; "paid upgrade" is a product decision, and if the product claims local-first/sovereign, Ollama is the required default path.
- **Budget:** customer-hosted Ollama makes provider API inference **$0** for offloaded work (customer bears hardware/electricity); operator-hosted Ollama is **infrastructure** (local compute) and stays inside the D-BUDGET-13 total-cost envelope. At the observed average day over 8 connected hours (non-inference assumed $5.00): moving 0% → 50% → 100% of active agent-hours to local raises margin **71.6% → 75.8% → 80.0%** (customer-hosted) or **71.6% → 74.7% → 77.7%** (operator-hosted at a placeholder $0.30/active local hour). At 8 fully active workers, 100% local offload gives **80.0%** customer-hosted / **70.4%** operator-hosted vs 45.2% remote. Monthly at 8h/day: baseline Flash inference $402.13/month; local offload saves up to that (minus local compute/rework/support); every $1/connected-hour upgrade fee = $192.46/month at this profile (illustrative, not a price recommendation).
- **Caveat:** local-model quality/retry/fallback and local compute actuals are unmeasured; an upgrade only pays if local compute + rework + support < remote rate avoided ($1.0884 weighted / $1.4685 median / $2.7414 p99 per active agent-hour). Cost per **accepted outcome** is the test.

---

## 5. Efficiency measurement and KPI set

Budget and report these per connected hour and per accepted outcome (not just tokens):

| KPI | Definition | Source |
|---|---|---|
| Total cost per connected hour | (inference all workers + streaming + infrastructure + other) ÷ connected hours | owner formula; connected-hour model |
| Inference per connected hour | actual inference across all workers ÷ connected hours | usage_event + worker/session tags |
| Non-inference per connected hour | streaming + infrastructure + platform ÷ connected hours | provider bills + media/connection meters |
| Idle connected hours / idle cost | connected minutes with zero active model time; their streaming/infra cost | connection + usage events |
| Validated outcome velocity | accepted criterion weight / wall-clock hour | Governed Velocity §6.1 |
| Cost per accepted outcome/weight | all incurred cost ÷ accepted weight, including rework and failed attempts | Governed Velocity §6.2; paper §5.1 |
| Rework/retry share | tokens/time of returned, invalidated or duplicate attempts | gate/review lineage |
| Concurrency | average/peak active workers per connected hour; eligible-parallel frontier | worker/session events |
| Video/event efficiency | frames sampled/sent/changed per connected hour; events per hour; context-string length | media/event telemetry |
| Upload efficiency | cost and latency per file/MB; slices; verified vs claimed claims; storage GB-month; quarantine count | upload disposition rows + worker events |
| Context economics | tokens by cache class; retrieval misses; index refresh cost | usage_event + index logs |

**Missing today:** the session cache has no per-request timestamps, no connected-hour/connection records, no mic/TTS/video/streaming bytes, no storage or upload costs, and `project_usage_get(P-22)` = 0 events. All non-inference figures are therefore placeholders until the instrumentation in D-BUDGET-11/13 is implemented. The paper's event contract (§7.2) already lists the required cost fields: `billed token classes, provider rate/currency, infrastructure/labor amount, settlement receipt`; extend with `connected_hour_id, connection_minutes, mic_seconds, tts_seconds, audio_bytes, video_frames_sampled/sent/changed, video_bytes, deterministic_ms, storage_bytes, upload_id, worker_id, parent_session_id`.

---

## 6. Worked example — one connected hour, 8 workers

Assume 8 workers are active for 30 minutes each in a connected hour (4.0 active agent-hours total), at the measured weighted rate:

- Inference = 4.0 h × $1.0884 = **$4.35**. At the median rate: 4.0 × $1.4685 = **$5.87**; at p99: **$10.97**.
- Non-inference (assumed): streaming + infrastructure + platform = **$5.00**.
- Total = $4.35 + $5.00 = **$9.35** → margin **62.6%** (weighted); $5.87 + $5.00 = $10.87 → **56.5%** (median); $10.97 + $5.00 = $15.97 → **36.1%** (p99).
- If the remaining 30 minutes are idle (no model usage), the idle half costs only the non-inference $2.50 for half an hour and adds $12.50 revenue; combined connected-hour cost = $4.35 + $5.00 = $9.35, still 62.6% under weighted rates.
- If all 8 workers are active for the **whole** hour, weighted inference $8.71 + $5.00 = $13.71 → **45.2%** (below the 50% target, above the 30% floor); median $11.75 + $5.00 = $16.75 → **33.0%**; p99 $21.93 + $5.00 = $26.93 → **−7.7%**, which the hard stop must prevent.

This is the reconciliation in one line: **the number to watch is total cost per connected hour, with all workers included — not $1.09 per active agent-hour.**

---

## 7. Proposed owner decisions (added to D-BUDGET-01..12)

| ID | Decision | Recommended option | Alternatives / notes | Evidence |
|---|---|---|---|---|
| **D-BUDGET-13** | **Connected-hour billing basis and total-cost envelope.** Approve revenue on connected hours and an account-level total-cost envelope reconciled against $25. | **$25 per connected hour (mic/connection open); idle connection accrues streaming/infrastructure only, no inference. Account-level envelope shared by all sessions/workers: soft total cost $12.50/connected hour (50% target margin) = inference $7.50 + non-inference $5.00 (streaming/infra/platform placeholder); hard total cost $17.50/connected hour (30% floor) = inference $12.50 + non-inference $5.00.** Replace $5.00 with measured bills before launch; overage (if enabled) at 1.3× cost; hard stop at $17.50. Revises D-BUDGET-12's active-hour basis. | Active-hour billing ($25/active hour, D-BUDGET-12 $15/$30 inference-only) if the owner wants usage-aligned billing; different target margin (60% soft → $10.00 total, $2.50 non-inference → inference $7.50? compute as chosen); different non-inference allowance. | `connected-hour-model.json`; §2–§3 above; measured weighted $1.09/median $1.47/p99 $2.74; 8 fully active workers: weighted $8.71/median $11.75/p99 $21.93; required non-inference at 8 full for 30% margin: $8.79/$5.75/impossible. |
| **D-BUDGET-14** | **Remote-viewer process efficiency.** Approve the managed deterministic connection design and its budget rules: mic-only one-way TTS, client-side queued text, 1–24 fps event/change-driven video, timestamped limited-string context, no event/model call when nothing meaningful changes. | **Approve as the target design and meter it before/after.** Cap frames/events and context-string length per connected hour; no live model session during idle; video/streaming/event inference counts in the D-BUDGET-13 envelope; deterministic change detection; target: idle cost = streaming+infrastructure only, video frame volume at 1 fps = 95.8% below 24 fps full motion (event-only at 10% change = 99.58% below, illustrative). | Keep live server connection and full-motion video (current; higher streaming/infrastructure and inference); hybrid 24 fps for human-watch sessions and event mode otherwise. | Owner findings; §4.2; `connected-hour-model.json → processEfficiencyReference.videoFrameReduction`; no measured streaming savings yet. |
| **D-BUDGET-15** | **Upload processing and disclosure budgeting.** Approve worker-first uploads with claims/sources, verified vs claimed, original reference artifact, no large file in the main agent context, sliced parallel processing for very large files, and per-upload disclosure/cost rows. | **Approve.** Each upload gets `upload:<id>` disposition row from first upload (classification, disposition, location, size, digest) as in the v0.1 note; secrets quarantined, never deleted, values never logged; deterministic parsing/indexing runs as infrastructure; claim/research workers count in the account inference envelope with per-upload caps; storage (R2/D1/local-only) budgeted per GB-month; per-upload cost record joins the disposition row. Settle the note's open questions — what counts as an upload, D1 record location, retention vs ephemeral worktree. | Restrict uploads to small files only; defer worker pipeline and keep current direct handling (higher main-agent context burn; no claim provenance); adopt disclosure v0.1 without the worker pipeline first. | Owner findings; User Upload Disclosure v0.1 §2–§7; Governed Velocity §5.1–5.2 (59.9% illustrative compared-cost reduction, 88% input-token cut); scaling note deterministic allocation; §4.3 above. |

**Also:** extend **D-BUDGET-11** `usage_event` to include connected/media/upload fields (§5); update **D-BUDGET-12** so its active-hour basis does not conflict with D-BUDGET-13 if connected-hour billing is adopted. Nothing in this report is applied until the owner decides.

---

## 8. Reference documents reviewed (user-supplied; digests pinned)

| Document | SHA-256 | What it contributes |
|---|---|---|
| Governed-Velocity-Research-Paper.docx | `931320bfd5958be00563d6680ff6ea64969adc75ebd638b59b30b0f3d427f3d3` | Total delivery cost `C` (§5.1); context-slicing illustration (§5.2, Table 3: 88% input tokens / 59.9% compared cost); validated outcome velocity and cost per accepted outcome/weight (§6); event/cost telemetry contract (§7.2); non-compensable constraints (security/authorization/acceptance); "no live provider performance, costs, or production deployment results have been measured" for the proposed integration. |
| scaling_flash_models.txt | `a7873b8152e2887255f81ccaf6cc131756e3c592d0052b892c996df9d5e1e994` | Deterministic processing vs model intelligence allocation; illustrative 8×100K → 8×12K context slicing (88% reduction); "intelligence becomes a variable expense"; system continuity vs local execution. |
| User-Upload-Disclosure-Disposition.md | `8f19143d8b3ca2b628fc57dbe16302cb79e10905e29f782e2e2f3ca5a3151e0b` | Upload disclosure v0.1: disposition row at upload; classification/disposition/location; invariant kept+quarantined+deleted+pending = total; secrets quarantined never deleted; D1 from first upload; precedence (strictest security class); open questions on upload definition, record location and retention vs worktree. |

These are research/design inputs; no claim is made that the proposed remote-viewer, upload, or context-slicing architecture is implemented or measured.

---

## 9. What cannot be answered from current telemetry yet

- Connected hours/day, mic-on minutes, idle fraction and concurrency during the connected hour (no connection or timestamp telemetry).
- Streaming cost: audio/TTS seconds and bytes, video frames/bytes, egress; infrastructure cost: deterministic compute, queue, connection state, storage GB-month.
- Per-upload cost: ingestion, slices, worker tokens, verification/search, storage and retention; quarantine storage persistence.
- Cache-enabled baseline for uploads/context slicing at actually billed rates; retries/rework cost and cost per accepted outcome.
- Payment processing, support and platform costs; invoice reconciliation per provider/model.
- Customer willingness to pay, plan mix, idle-connection behavior and fairness/abuse of mic-on billing (revenue while idle must be disclosed/priced transparently; the paper's transparency/control requirements apply).

**Bottom line:** at $25/connected hour, typical observed usage leaves a healthy margin once idle and active hours are both considered (e.g. Flash-only observed day over 8 connected hours: $2.09 inference + $5.00 assumed non-inference = $7.09, **71.6% margin**). The margin is consumed by **concurrency** (8 fully active workers at median = $11.75 inference before streaming) and by **non-inference idle/streaming/infrastructure cost** (each $1/h = 4 points). Budget the **total cost per connected hour across all workers**, enforce the account-level envelope, and treat the remote-viewer and upload-worker designs as efficiency levers whose savings must be measured — not assumed.
