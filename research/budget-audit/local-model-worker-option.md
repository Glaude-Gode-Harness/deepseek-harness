# Local-model worker option (Ollama) — cost offload, paid-upgrade treatment and governance reconciliation

**Date:** 2026-12-30 · **Task:** T-879 (G-206) · **Status:** PROPOSED budget treatment and governance reconciliation; **no pricing, budget, template, FlowGate, entitlement or application code changed.**
**Owner direction:** add the local model as an option where **Ollama can run as a worker to offload costs**; owner plans to add the local model as an **upgrade with the paid version for deterministic work** ("Cloudflare does this as well"). Question asked: **was this documented in the plans anywhere?**
**Companion files:** [connected-hour-model.mjs](connected-hour-model.mjs) → [connected-hour-model.json](connected-hour-model.json) (`localWorkerOption`); [pricing-model.json](pricing-model.json) → `localModelWorker`; [process-efficiency-connected-hour.md](process-efficiency-connected-hour.md); proposed **D-BUDGET-16** in [`docs/decisions/2026-12-30-budget-pricing-audit-proposal.md`](../../docs/decisions/2026-12-30-budget-pricing-audit-proposal.md).

---

## 1. Answer first — where is this documented?

**Not in `plans/` and not in the budget/pricing proposals before this addendum.** `git grep -n -i -E "ollama|local[ -]model" -- plans` returns **0 matches**; the repo had no Ollama mention outside the governance audit, and the budget proposal (D-BUDGET-01..15) had no local-model component.

**It is documented in the adopted governance source of truth** — the pinned **AIOS Governing Documents** (`gateway-global-ai/aios-governing-docs`, commit `c09b2dff…`), adopted as governance source of truth by **D-GOV-01** ([`docs/decisions/2026-12-30-approved-governance-adoption.md`](../../docs/decisions/2026-12-30-approved-governance-adoption.md), line 16):

| Document | Registry / status | What it establishes |
|---|---|---|
| `operations/OLLAMA_RUNTIME_STANDARD.md` | **AIOS-OPS-001**, v0.1.0, **ratified** 2026-04-08 | **Ollama is the approved local inference runtime for sovereign interpretation tasks** — summarization, classification, extraction and proposed reply bullets over **retrieved Workspace content (mail, calendar)**. Defines when local is required, where it runs, allowed capabilities (`local.llm.*`), readiness states, fallback and disclosure. |
| `specifications/IntentPrimitiveAndExecutionModel.md` (AIOS-SPEC-009) | §16 "Local interpretation lane and Ollama runtime (REQUIRED)" (lines 640–717); §17 "Sovereign voice and local runtime lanes (REQUIRED)" (lines 718–776) | Normative where the product claims **sovereign or local-first** interpretation: prefer/required local lane, POL-MODEL-001..004, local STT/LLM/TTS as separate lanes, no silent remote substitution, readiness disclosure, audit of remote fallback. |
| `amendments/AMD-2026-008.md` | "Sovereign Voice and Local Runtime Lanes", ratified 2026-04-08 | Incorporates OLLAMA/WHISPER/LOCAL_TTS standards; binding clauses: no silent remote substitution (§4.2), readiness/disclosure (§4.3), side-by-side shell/session readiness before production/multi-tenant/non-founder exposure (§4.4), auditability of fallback (§4.5); §5 economics/liability cross-refers to MPOA and data classification. |
| `operations/WHISPER_RUNTIME_STANDARD.md`, `operations/LOCAL_TTS_RUNTIME_STANDARD.md` | AIOS-OPS-002 / AIOS-OPS-003 | Speech-input (Whisper) and speech-output (local TTS) lanes; separate from interpretation. |
| `docs/audits/governance-graph/01-governing-docs.md:43` | Our repo's governance audit | Records the OLLAMA/WHISPER/LOCAL_TTS aliases and flags a registry defect: AMD-2026-008 declares **AIOS-OPS-001..003** canonical aliases, but `registry_generator.py` drops `registry_id`, so the registry/API have **no alias resolver** (the standard file itself carries `registry_id: AIOS-OPS-001`). This is a governance-graph/registry hygiene gap (D-11/T-873), not an absence of the standard. |

**Cloudflare ("does this as well"):** what our repo documents is **Cloudflare AI Gateway + Workers AI**, not a local Ollama runtime: the owner-supplied gateway snapshot reports Unified Billing (wholesale), **BYOK** as the alternative, **custom costs** (`cf-aig-custom-cost`), metadata/policies/caps, and a **proposed Qwen low-reasoning worker tier** (`@cf/qwen/qwen3.8-27b` for closed-loop, low-reasoning workers) — "the proposed lever, not a current fact" ([`docs/ONBOARDING.md`](../../docs/ONBOARDING.md), lines 198–208). Gateway model aliases/dynamic routes are absent, and the billing/paid-upgrade path is listed as still needed (lines 199, 215, 218). The Cloudflare analogue in our docs is therefore **cheaper/smaller remote worker models behind the gateway**, not local Ollama. Local Ollama is a separate **sovereign/local lane** with its own governance.

The Governed Velocity paper does not mention Ollama/local models either; it treats model substitution as experiment arm G (smaller context/model where eligible) and Pingora/AI Gateway as network/model routing.

### 1.1 Observed local runtime on this machine (2026-12-30, read-only check)

The earlier governance reading only saw Ollama in the standard and in the local boundary rule; the host was not checked until the owner asked. Direct read-only checks now confirm:

| Item | Observed |
|---|---|
| Binary / PATH | `<user-home>\AppData\Local\Programs\Ollama\ollama.exe` exists and is on PATH |
| Running | `ollama` server and `ollama app` processes running (since 2026-12-18); port `127.0.0.1:11434` listening |
| API | `GET /api/version` → **0.40.24**; `/api/ps` → **no model currently loaded** |
| Hardware | NVIDIA GeForce RTX 4060, **8,188 MiB** VRAM total (3,141 MiB already used at check, ~5 GiB free); Intel i7-14700F (20 cores / 28 threads); **31.8 GB RAM** |
| Installed models (all Q4_K_M) | `qwen3.8:27b` (16.52 GB, qwen35 27.3B); `qwen3:8b` (4.87 GB, qwen3 8.2B); `jt_authoring_agent:latest` (4.87 GB, qwen3 8.2B); `gurubot/self-after-dark:latest` (4.58 GB, llama 8B); `fluffy/l3-8b-stheno-v3.2:latest` (4.58 GB, llama 8B); `llama3.2:latest` (1.88 GB, llama 3.2B) |
| Operator workspace | `<source-root>\github_repos\Ollama` exists and contains only `README_LOCAL.md`; per the boundary rule it is local operator-side content, not governed repo content, and was not added to manifests or peer-review exports |

**What this means for the local-worker option:**
- The runtime prerequisite is already met on this host: Ollama is installed, running, and listening on the standard loopback endpoint. No model is loaded at rest.
- **Model fit matters for local compute:** the 8B-class models (~4.6–4.9 GB) and `llama3.2:latest` (1.88 GB) fit within the ~5 GiB of free RTX 4060 VRAM (with room depending on other GPU use). `qwen3.8:27b` at 16.5 GB exceeds 8 GB VRAM and will partially offload to CPU/RAM; 32 GB system RAM is enough capacity, but latency, throughput and energy draw will differ from a fully GPU-resident 8B model. No inference smoke test or throughput measurement was run for this note, and no model was loaded.
- **Budget implication:** if the operator hosts Ollama on this class of machine, local compute is an **infrastructure** cost (electricity + hardware amortization), not zero. Illustratively, a 250–400 W workstation at $0.20/kWh is about **$0.05–$0.08 per active hour** before amortization and maintenance — a placeholder-band estimate only, not measured; actual wall draw, utilization and amortization must be recorded. If the customer hosts Ollama on their own machine, that cost is customer-side and provider API inference is $0 for offloaded work (as modeled in §3).
- The standard's readiness/endpoint requirements are satisfied by the observed loopback setup; the remaining questions are capability registration, model choice/tag, readiness disclosure, fallback audit and measured cost per accepted outcome.

---

## 2. What the ratified standard actually requires

Sources below are the pinned `aios-governing-docs` documents (relative paths under the governance repo).

### 2.1 Scope — what Ollama is for

- **Purpose:** "Ollama is the approved local inference runtime for sovereign interpretation tasks in the AI OS — summarization, classification, extraction, and proposed reply bullets over retrieved Workspace content (mail, calendar context), as defined in AIOS-SPEC-009 §16." (`OLLAMA_RUNTIME_STANDARD.md` §1.)
- **When required:** if the product claims **local-first** or **sovereign** interpretation for Workspace mail/calendar, Ollama (or a future approved local runtime) **SHALL** be the default interpretation path when the environment is declared for local inference; central servers with interpretation features **SHALL** run Ollama or equivalent in the same trust zone/private endpoint; dev/founder workstations **SHOULD** (`OLLAMA_RUNTIME_STANDARD.md` §2; `AIOS-SPEC-009` §16.1, §16.2, §17.1).
- **Not required for:** MCP retrieval only; voice/live layers that use Gemini by product design, provided Workspace mail interpretation still follows §16 (`OLLAMA_RUNTIME_STANDARD.md` §2; `AIOS-SPEC-009` §16.4, §17.6). **A product that does not claim sovereign voice is not required to use local STT/TTS** (§17.6).

### 2.2 Allowed capabilities vs prohibited uses

| Item | Requirement | Source |
|---|---|---|
| Initial approved local capabilities | `local.llm.summarize` (workspace.mail, workspace.calendar, read), `local.llm.classify` (workspace.mail, read), `local.llm.extract_actions` (workspace.mail, read), `local.llm.propose_reply` (workspace.mail, read — bullets/draft text for user review; actual Gmail draft via tool + §15) | `OLLAMA_RUNTIME_STANDARD.md` §4; `AIOS-SPEC-009` §16.3 |
| **MUST NOT (default)** | Irreversible sends without §15 execution gating; **replace policy or execution-plan evaluation — those remain deterministic governance layers**; mark a capability enabled without readiness | `OLLAMA_RUNTIME_STANDARD.md` §4 |
| **Local runtime MUST NOT be used by default for** | Direct policy decisions (allow/deny execution plans); uncontrolled execution planning (§15 still applies); sending email or irreversible writes (Gmail tools + §15 gating) | `AIOS-SPEC-009` §16.5 |
| Capability registry fields | `id`, `domain`, `plane` (read), `modelLane` (local\|remote), `runtime` (e.g. ollama), `fallbackPolicy`, `ui`; not enabled unless readiness checks pass | `AIOS-SPEC-009` §16.3 |

**This directly touches the owner's phrase "for deterministic work":**
- **Deterministic governance/policy/plan evaluation and mechanical gates remain deterministic** — they must **not** be moved to a local LLM (or any LLM). The scaling note says the same: indexing/parsing, dependency resolution, schema validation, retrieval, allocation and mechanical gate validation are deterministic processing; reserve model intelligence for ambiguity, design, judgment and code generation.
- The **approved local model work** is **bounded interpretation** (summarize, classify, extract actions, propose reply bullets) over retrieved Workspace mail/calendar. If "deterministic work" means repeatable/bounded low-judgment interpretation, this is the lane — with the standard's capability list and disclosure rules. If it means policy/gates/planning or general code/upload work, that is **not** covered by the initial approved capabilities and would require capability registration and/or amendment.
- A local LLM is **not deterministic**; its outputs remain claims/proposals requiring validation/gates and must not become authority.

### 2.3 Where it runs, readiness, fallback and disclosure

| Requirement | Rule | Source |
|---|---|---|
| Installation / endpoint | Local dev or operator workstation: Ollama app/CLI; default API `http://127.0.0.1:11434` unless overridden. Server: private network, service/container; **MUST NOT** expose unauthenticated inference to the public internet without separate security review. Browser UIs must not assume Ollama is callable; preferred backend/desktop-helper call to loopback. | `OLLAMA_RUNTIME_STANDARD.md` §3 |
| Readiness (normative) | `not_installed`, `installed_not_running`, `running_no_models`, `running_ready`, `degraded`; unavailable unless `running_ready` (or policy-defined degraded allowance). Checks: base URL reachable (TCP+HTTP), required model listed (`/api/tags`), optional smoke inference. Missing/failed checks MUST be disclosed (POL-MODEL-002). | `OLLAMA_RUNTIME_STANDARD.md` §5–§6; `AIOS-SPEC-009` §16.1 |
| Fallback | Never silent: if local not `running_ready`, **block** local interpretation or **propose** cloud; remote allowed only on explicit user opt-in or policy allowance (or documented capability fallback with user/operator informed); every remote inference for a local-first task SHALL leave an audit trail (intent id, policy decision, disclosure flag, POL-MODEL-003). | `OLLAMA_RUNTIME_STANDARD.md` §7; `AIOS-SPEC-009` §16.4; `AMD-2026-008` §4.2, §4.5 |
| Disclosure | Show local model Ready/Unavailable/Degraded, runtime Ollama, model tag, fallback posture (Disabled / Enabled by policy / User opted in / Blocked). Before production/multi-tenant/non-founder exposure, shell or session summary SHALL disclose readiness side-by-side for local STT, local interpretation (Ollama) and local TTS when in scope. | `OLLAMA_RUNTIME_STANDARD.md` §8; `AMD-2026-008` §4.3–§4.4 |
| Security / data | Mail/calendar text in prompts SHALL stay in the trust zone of the Ollama deployment (local disk/private network); logs SHOULD be redacted or disabled unless compliance requires retention; remote fallback follows tenant data-classification rules. | `OLLAMA_RUNTIME_STANDARD.md` §9; `AMD-2026-008` §5 |

### 2.4 Reconciliation with "paid upgrade for deterministic work"

| Owner plan element | Standard position | Recommended treatment |
|---|---|---|
| **Local model as an upgrade bundled with the paid version** | The runtime standards and AMD-2026-008 are **silent on price, tier and entitlement**; pricing is a product/economics decision (MPOA economics cross-ref, AMD-2026-008 §5.1). | **Product decision** (owner). Two coherent postures: **(A) Optional paid add-on, no local-first/sovereign claim** — free tier remains remote; paid tier bundles the local worker with management/readiness/disclosure/support; permitted because local is not claimed as the default. **(B) Local-first/sovereign claim** — Ollama is then the **required default** in declared environments; a paid tier may bundle capacity/management/support/enterprise controls but cannot make the claimed-default local path conditional or silently route it to cloud. Pick one posture explicitly; do not market local-first while paywalling the default local path. |
| **"for deterministic work"** | Local LLM **MUST NOT** replace deterministic policy/execution-plan evaluation or mechanical gates; approved local uses are bounded Workspace interpretation capabilities. Deterministic indexing/parsing/schema validation/retrieval/allocation are deterministic compute (not any LLM). | Route **policy/gates/planning/indexing/parsing/schema/retrieval/allocation** to deterministic compute. Route **bounded interpretation** (summarize/classify/extract/propose) to the local worker where it is cost-effective. Treat any extension to uploads, code, research workers or other domains as a **new registered capability/amendment**, not implicitly approved. |
| **"offload costs"** | Local inference is not free: hardware/electricity/maintenance and quality/rework costs exist. Customer-hosted cost is borne by the customer; operator-hosted local compute is infrastructure. | Model both hosting cases explicitly; compare **cost per accepted outcome** vs remote Flash ($1.0884 weighted / $1.4685 median / $2.7414 p99 / $8.4047 max observed per active agent-hour); count fallback and rework; measure local compute. |

---

## 3. Budget treatment and cost-offload scenarios

### 3.1 Where the local worker's cost goes

| Cost / revenue item | Customer-hosted Ollama (user's machine) | Operator/SkyDive-hosted Ollama (same trust zone/private endpoint) |
|---|---|---|
| Remote API inference for offloaded work | **$0** (no remote call; tokens not sent) | **$0** for offloaded work |
| Local inference compute | Customer bears hardware, electricity, maintenance | **Infrastructure line**: local active hours × (hardware amortization + electricity + maintenance); include in total cost per connected hour |
| Streaming/connection | Same connected-hour streaming/infrastructure; local worker may run during connected idle | Same + compute to run local service |
| Rework/fallback | If local is not ready or quality fails: remote retry/fallback only with policy/user opt-in and audit; remote cost + rework counted | Same |
| Management/support/readiness/disclosure | Provider support, model management, capability registration/audit | Same + ops |
| Paid upgrade fee | **Revenue** if bundled/add-on; owner sets price | **Revenue** if bundled/add-on |
| `Inference` budget line | Remote API spend only | Remote API spend only |
| `Infrastructure` budget line | Streaming/control/support/validation; **local compute not a provider cost** | Streaming/control/support + **local compute** |
| Envelope D-BUDGET-13 | Total cost per connected hour must include all costs the provider bears; local offload cannot be used to exceed the envelope | Total cost includes local compute; local offload only improves margin if local compute + rework + support < remote inference avoided |

**Formula:** `TotalCost_connectedHour = remoteInference + localCompute(if operator-hosted) + streaming + infrastructure + other + rework/fallback`. If the upgrade fee is separately billed, `TotalRevenue = 25 × connectedHours + upgradeFees`; margin `= (TotalRevenue − totalCost) / TotalRevenue`.
**Break-even rule:** local worker is cheaper only when `local compute + rework/retry + fallback + management/support < remote inference rate avoided`; a paid upgrade fee is additional revenue. Compare **cost per accepted outcome**, not tokens; local-model quality and fallback rates must be measured.

### 3.2 Observed average day over 8 connected hours (Flash: $16.72 inference, 15.36 active agent-hours; non-inference assumed $5.00/h)

Local share = share of observed active agent-hours moved to local; "local compute" placeholder **$0.30 per active local hour** (operator-hosted only; NOT measured). Customer-hosted = provider local compute $0.

| Local share | Remote inference/h | Customer-hosted total/h | Customer-hosted margin | Operator-hosted local compute/h | Operator-hosted total/h | Operator-hosted margin |
|---:|---:|---:|---:|---:|---:|---:|
| 0% | $2.09 | $7.09 | **71.6%** | $0.00 | $7.09 | 71.6% |
| 25% | $1.57 | $6.57 | **73.7%** | $0.14 | $6.71 | 73.2% |
| 50% | $1.04 | $6.04 | **75.8%** | $0.29 | $6.33 | 74.7% |
| 75% | $0.52 | $5.52 | **77.9%** | $0.43 | $5.95 | 76.2% |
| 100% | $0.00 | $5.00 | **80.0%** | $0.58 | $5.58 | 77.7% |

### 3.3 Eight fully active workers (weighted $1.0884/active agent-hour; non-inference assumed $5.00/h)

| Local share | Remote inference/h | Customer-hosted margin | Operator-hosted local compute/h | Operator-hosted margin |
|---:|---:|---:|---:|---:|
| 0% | $8.71 | 45.2% | $0.00 | 45.2% |
| 25% | $6.53 | 53.9% | $0.60 | 51.5% |
| 50% | $4.35 | 62.6% | $1.20 | 57.8% |
| 75% | $2.18 | 71.3% | $1.80 | 64.1% |
| 100% | $0.00 | **80.0%** | $2.40 | **70.4%** |

Local offload is the strongest margin lever in the concurrency case: at 8 fully active workers it can raise the margin from 45.2% to 62.6–80.0% depending on hosting and share. But it cannot exceed the envelope: local compute, support and rework still count where the provider bears them, and the local standard limits which work may be offloaded.

### 3.4 Monthly illustration (8 connected h × 24.06 active days = 192.46 connected hours/month; observed average day — not a customer forecast)

- Baseline remote inference at 8h connected/day: **$402.13/month Flash-only** ($451.86 all-model); revenue at $25/connected hour = **$4,811.48/month**.
- Every **$1.00/connected hour** of upgrade fee = **$192.46/month** at this profile (price is an owner decision; not set here).
- Remote inference saved by local share:

| Local share | Flash saved/month | All-model saved/month | Operator-hosted local compute @$0.30/active h (placeholder)/month | Net saving vs Flash before rework/support/month |
|---:|---:|---:|---:|---:|
| 25% | $100.53 | $112.96 | $27.71 | $72.82 |
| 50% | $201.06 | $225.93 | $55.42 | $145.64 |
| 75% | $301.60 | $338.89 | $83.13 | $218.46 |
| 100% | $402.13 | $451.86 | $110.84 | $291.28 |

- Customer-hosted: provider remote inference falls toward **$0** for the offloaded share; the customer pays for hardware/electricity; the provider gains the upgrade fee and avoids API inference (up to ~$402/month Flash at this profile), but must support/manage/validate local workers.
- Operator-hosted: local compute at $0.30/active hour (placeholder) is far below the $1.0884/active-hour weighted remote rate; but if actual local compute + rework + support approaches or exceeds the remote rate, the saving disappears. Measure before committing to a price.
- Quality/fallback: a local model may need rework or remote escalation; every fallback adds remote cost (counted in inference) and requires disclosure/audit. Model `effective cost per accepted local hour = (local compute + rework + fallback×remote) / (1 − rework rate)` and compare with remote cost per accepted outcome.

### 3.5 Idle connected-hour interaction

During a mic-on idle connected hour with no active work, inference stays $0 and cost is streaming/infrastructure ($5 assumed; $2.50 in the sensitivity case). A local worker running during that hour is active work on local compute: **customer-hosted** adds no provider API inference, so the connected-hour margin remains driven by the non-inference line; **operator-hosted** adds local compute (count it in infrastructure). Either way, revenue continues at $25/connected hour and the local worker must be metered as active local compute, not silently treated as free infrastructure.

---

## 4. Instrumentation to add (extend D-BUDGET-11/13)

Per local worker event/call: `worker_id`, `worker_runtime` (e.g. `ollama`), `host_owner` (`customer` | `operator`), `capability_id` (must be a registered `local.llm.*` capability), `model`/tag, `local_compute_ms`, input/output tokens (local, for cost-per-outcome not provider billing), `local_cost_basis` (customer-side or operator amortized/electricity), `readiness_state` at invocation (`running_ready` required), `fallback_flag`, `fallback_remote_cost_usd`, `fallback_audit_id`, `disclosure_flag`, `upload_id`/session/change context. Add `localComputeUsd` to the infrastructure line (operator-hosted). The event contract in the Governed Velocity paper (§7.2) already requires billed token classes, provider rate/currency, infrastructure/labor amount and settlement receipt; add these local-worker fields.

---

## 5. Proposed owner decision — D-BUDGET-16 (not applied)

**Local-model worker option (Ollama) and paid-upgrade treatment.**

**Recommended:** adopt the local worker option **as a registered, constrained lane** with the following terms:
1. **Scope:** only approved `local.llm.*` capabilities — `summarize`, `classify`, `extract_actions`, `propose_reply` — over retrieved Workspace mail/calendar content in the initial scope. General upload/code/research workers require a new capability registration/amendment; deterministic policy/execution-plan evaluation, indexing, parsing, schema validation, retrieval, allocation and mechanical gates stay deterministic compute and **never** move to a local LLM.
2. **Runtime/security:** Ollama runs on `127.0.0.1:11434` via desktop helper/backend (or private endpoint on a server); no unauthenticated public exposure; mail/calendar prompt text stays in the trust zone; logs redacted/disabled; model tag configured and disclosed.
3. **Readiness/disclosure:** capability unavailable unless `running_ready`; show local model status, runtime, model, fallback posture in shell/session (side-by-side with local STT/TTS where in scope) before production/multi-tenant/non-founder exposure; no silent remote fallback; remote fallback only by explicit policy or user/operator opt-in, audited (POL-MODEL-003), with remote cost counted.
4. **Budget:** remote API inference line = only remote calls; operator-hosted local compute = infrastructure and included in total cost per connected hour; customer-hosted local compute tracked as customer-side and excluded from provider cost; every local worker hour, rework and fallback included where provider bears cost; D-BUDGET-13 total-cost envelope still binds; measure cost per accepted outcome; upgrade fee is revenue.
5. **Paid-upgrade posture (owner must choose):** **(A)** optional paid add-on / paid-tier feature with **no local-first/sovereign claim** (free tier remains remote; paid bundles local worker management/readiness/disclosure/support); or **(B)** local-first/sovereign claim — then Ollama is the required default in declared environments; the paid tier may bundle management/capacity/support, not gate the claimed-default local path. The standards are silent on price/entitlement; price is an owner decision.
6. **Telemetry:** add the local-worker fields in §4; compare local vs remote cost per accepted outcome on a pilot before pricing the upgrade; record local compute actuals to replace the $0.30 placeholder.

**Alternatives:** no local worker (keep remote only); optional paid add-on only with no local-first claim; operator-hosted only vs customer-hosted only; extend to additional capabilities only after registration/amendment. **Evidence:** this report; `connected-hour-model.json → localWorkerOption`; `OLLAMA_RUNTIME_STANDARD.md`; `AIOS-SPEC-009` §16–§17; `AMD-2026-008` §4–§5; `docs/audits/governance-graph/01-governing-docs.md:43`; `docs/ONBOARDING.md:174–218`.

---

## 6. What remains unknown / to measure

- Which work kinds/capabilities (beyond initial Workspace mail/calendar interpretation) are eligible; any expansion needs capability registration/amendment.
- Local compute cost per active hour (customer hardware/electricity vs operator server/GPU amortization); the $0.30/active-hour figure is a placeholder.
- Local-model quality vs DeepSeek Flash; retry/rework and fallback rates; cost per accepted outcome.
- Paid-upgrade price and the chosen local-first/sovereign posture; customer WTP for local/sovereign processing.
- Readiness/failure rates, disclosure UX, and security review for any non-localhost exposure.
- Whether the Cloudflare gateway model-substitution route (e.g. proposed Qwen low-reasoning worker tier) or local Ollama is cheaper for each work kind; both should be compared against the measured remote rates ($1.0884 weighted / $1.4685 median / $2.7414 p99 / $8.4047 max observed per active agent-hour) and cost per accepted outcome.

**Bottom line:** the local Ollama worker is a real cost lever in the budget — at the observed average day, moving 50–100% of active work to local raises the connected-hour margin from 71.6% to 75.8–80.0% (customer-hosted) or 74.7–77.7% (operator-hosted with a placeholder $0.30/active-hour local compute). But it is **governed**: the approved standard scopes Ollama to local-first/sovereign **interpretation of retrieved Workspace mail/calendar content**, keeps deterministic policy/gates/planning away from LLMs, requires readiness disclosure and audited fallback, and is silent on pricing. "Paid upgrade for deterministic work" therefore needs a precise definition and an explicit choice on the local-first claim. No code/config/price has been changed.
