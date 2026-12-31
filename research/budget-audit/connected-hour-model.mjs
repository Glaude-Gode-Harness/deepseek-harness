#!/usr/bin/env node
// Connected-hour budgeting model for SkyDive at $25/connected hour.
// Read-only, builtins only. Uses measured DeepSeek Flash active-hour rates from hourly-physics.json
// and the peak day from analysis-output.json. Streaming, infrastructure and platform lines are
// EXPLICIT ASSUMPTIONS (not measured) and are parameterised so they can be replaced with bills.
// Usage: node research/budget-audit/connected-hour-model.mjs [--out <file>] [--non-inference <usd>]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function argValue(name) { const i = args.indexOf(name); return i >= 0 && i + 1 < args.length ? args[i + 1] : null; }
const OUT = argValue('--out');
const NON_INF = argValue('--non-inference') !== null ? Number(argValue('--non-inference')) : 5.0;
const LOCAL_COMPUTE = argValue('--local-compute') !== null ? Number(argValue('--local-compute')) : 0.3;

const physics = JSON.parse(fs.readFileSync(path.join(__dirname, 'hourly-physics.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(__dirname, 'analysis-output.json'), 'utf8'));

const PRICE = 25;
const round = (x, d = 4) => Number(Number(x).toFixed(d));
const pct = (x) => round(x * 100, 1);
const rates = {
  weighted: physics.deepseekFlash.weightedUsdPerActiveHour,
  medianSession: physics.deepseekFlash.sessionRateQuantilesUsdPerActiveHour['0.5'],
  p90: physics.deepseekFlash.sessionRateQuantilesUsdPerActiveHour['0.9'],
  p95: physics.deepseekFlash.sessionRateQuantilesUsdPerActiveHour['0.95'],
  p99: physics.deepseekFlash.sessionRateQuantilesUsdPerActiveHour['0.99'],
  maxObserved: physics.deepseekFlash.sessionRateQuantilesUsdPerActiveHour['1'],
};
const flash = {
  activeDays: 49,
  inferenceUsd: physics.deepseekFlash.costUsd,
  activeAgentHours: physics.deepseekFlash.activeHours,
  inferencePerActiveDayUsd: physics.deepseekFlash.costUsd / 49,
  activeAgentHoursPerActiveDay: physics.deepseekFlash.activeHours / 49,
};
const all = {
  activeDays: 49,
  inferenceUsd: physics.allModels.costUsd,
  activeAgentHours: physics.allModels.activeHours,
  inferencePerActiveDayUsd: physics.allModels.costUsd / 49,
  activeAgentHoursPerActiveDay: physics.allModels.activeHours / 49,
};
const peakDayUsd = audit.daily?.maxUsd ?? 75.371552;
const peakDaySessions = audit.daily?.maxSessions ?? 61;

function margin(revenue, inference, nonInf) { return (revenue - inference - nonInf) / revenue; }
function connectedScenarios(day) {
  return [1, 2, 4, 8, 12, 24].map((h) => {
    const inf = day.inferencePerActiveDayUsd / h;
    const total = inf + NON_INF;
    const concurrency = day.activeAgentHoursPerActiveDay / h;
    return {
      connectedHoursPerDay: h,
      inferencePerConnectedHourUsd: round(inf, 2),
      averageConcurrentActiveAgents: round(concurrency, 2),
      fitsWithin8StreamsAtFullActivity: concurrency <= 8,
      nonInferenceAssumedUsd: round(NON_INF, 2),
      totalCostPerConnectedHourUsd: round(total, 2),
      marginPct: pct(margin(PRICE, inf, NON_INF)),
      inferenceOnlyMarginPct: pct(margin(PRICE, inf, 0)),
    };
  });
}
const peakScenarios = [2, 4, 6, 8, 10, 12, 16, 24].map((h) => {
  const inf = peakDayUsd / h;
  const total = inf + NON_INF;
  return {
    connectedHours: h,
    inferencePerConnectedHourUsd: round(inf, 2),
    nonInferenceAssumedUsd: round(NON_INF, 2),
    totalCostPerConnectedHourUsd: round(total, 2),
    marginPct: pct(margin(PRICE, inf, NON_INF)),
  };
});
const concurrency = [1, 2, 4, 8].map((workers) => {
  const row = { workersFullyActiveForConnectedHour: workers };
  for (const [k, r] of Object.entries({ weighted: rates.weighted, medianSession: rates.medianSession, p99: rates.p99, maxObserved: rates.maxObserved })) {
    const inf = workers * r;
    row[k] = {
      inferencePerConnectedHourUsd: round(inf, 2),
      inferenceOnlyMarginPct: pct(margin(PRICE, inf, 0)),
      marginAfterAssumedNonInferencePct: pct(margin(PRICE, inf, NON_INF)),
    };
  }
  return row;
});
const targets = [0.3, 0.5, 0.6];
const requiredNonInference = targets.map((m) => ({
  targetMarginPct: pct(m),
  maxTotalCostPerConnectedHourUsd: round(PRICE * (1 - m), 2),
  maxInferenceAtFullyActive8Workers: Object.fromEntries(Object.entries({ weighted: rates.weighted, medianSession: rates.medianSession, p99: rates.p99 }).map(([k, r]) => [k, round(PRICE * (1 - m) - 8 * r, 2)])),
}));
const softInference = round(PRICE * 0.5 - NON_INF, 2);
const hardInference = round(PRICE * 0.7 - NON_INF, 2);
const workerCeilings = {
  softInferenceBudgetUsdPerConnectedHour: softInference,
  hardInferenceBudgetUsdPerConnectedHour: hardInference,
  maxAverageFullyActiveWorkersAtSoftCap: Object.fromEntries(Object.entries({ weighted: rates.weighted, medianSession: rates.medianSession, p99: rates.p99 }).map(([k, r]) => [k, round(softInference / r, 2)])),
  maxAverageFullyActiveWorkersAtHardCap: Object.fromEntries(Object.entries({ weighted: rates.weighted, medianSession: rates.medianSession, p99: rates.p99 }).map(([k, r]) => [k, round(hardInference / r, 2)])),
};
function connectedHoursForMargin(dayCost, targetMargin) { return dayCost / (PRICE - NON_INF - PRICE * targetMargin); }
const breakEvenHours = {
  targetMargins: targets.map((m) => ({
    targetMarginPct: pct(m),
    avgDayFlashOnlyHours: round(connectedHoursForMargin(flash.inferencePerActiveDayUsd, m), 2),
    avgDayAllModelsHours: round(connectedHoursForMargin(all.inferencePerActiveDayUsd, m), 2),
    peakDayHours: round(connectedHoursForMargin(peakDayUsd, m), 2),
  })),
};
const video = [24, 12, 6, 1].map((fps) => ({ fps, relativeFrameVolumeVs24fps: round(fps / 24, 4), frameReductionPct: pct(1 - fps / 24) }));
const eventOnly = { fps: 1, assumedMeaningfulChangeRatePerSampledFrame: 0.1, effectiveFramesPerSecond: 0.1, framesPerMinute: 6, relativeTo24fpsFullMotion: round(0.1 / 24, 5), reductionPct: pct(1 - 0.1 / 24) };
const processEfficiencyReference = {
  governedVelocityPaper: {
    paperIllustrationStatus: 'ILLUSTRATIVE, not measured; paper §5.2 and Table 3',
    workers: 8, broadContextInputTokensPerWorker: 100000, slicedContextInputTokensPerWorker: 12000,
    broadTotalInputTokens: 800000, slicedTotalInputTokens: 96000, inputTokenReductionPct: 88.0,
    assumedUncachedInputPricePerMillionUsd: 2.0, broadInputCostUsd: 1.6, slicedInputCostUsd: 0.192,
    incrementalIndexingGovernanceUsd: 0.45, broadComparedCostUsd: 1.6, slicedComparedCostUsd: 0.642, comparedCostReductionPct: 59.9,
    paperNote: 'Model cost formula and total delivery cost C in §5.1; costs must be measured at actually billed rates against a caching-enabled baseline; no measured production integration results.',
  },
  atDeepSeekFlashUncachedInputRate: {
    assumedRatePerMillionUsd: 0.3,
    broadInputCostUsd: round(800000 / 1e6 * 0.3, 4),
    slicedInputCostUsd: round(96000 / 1e6 * 0.3, 4),
    inputCostSavingUsd: round((800000 - 96000) / 1e6 * 0.3, 4),
    note: 'Same illustrative token counts repriced at DeepSeek Flash uncached-input $0.30/M; real baseline may be cacheRead ($0.006/M) or output-heavy ($1.20/M); indexing deterministic cost unmeasured.',
  },
  videoFrameReduction: video,
  eventOnlyVideo: eventOnly,
};

// --- Local-model worker option (Ollama) cost offload scenarios (D-BUDGET-16 proposal) ---
const baseConnectedHours = 8;
const baseRemoteInferencePerHour = flash.inferencePerActiveDayUsd / baseConnectedHours;
const localShares = [0, 0.25, 0.5, 0.75, 1.0];
const localWorkerObservedDay = localShares.map((share) => {
  const remoteInference = baseRemoteInferencePerHour * (1 - share);
  const localActiveHoursPerDay = flash.activeAgentHoursPerActiveDay * share;
  const localComputePerConnectedHour = (localActiveHoursPerDay * LOCAL_COMPUTE) / baseConnectedHours;
  return {
    shareOfActiveAgentHoursMovedToLocal: share,
    remoteInferencePerConnectedHourUsd: round(remoteInference, 2),
    localActiveAgentHoursPerDay: round(localActiveHoursPerDay, 2),
    localComputePlaceholderUsdPerActiveLocalHour: round(LOCAL_COMPUTE, 2),
    customerHosted: {
      localComputeCostToProviderUsdPerConnectedHour: 0,
      totalCostPerConnectedHourUsd: round(remoteInference + NON_INF, 2),
      marginPct: pct(margin(PRICE, remoteInference, NON_INF)),
      note: 'Customer hardware/electricity bears local inference; provider bears orchestration/control/support/validation; paid upgrade fee is additional revenue',
    },
    operatorHosted: {
      localComputeUsdPerConnectedHour: round(localComputePerConnectedHour, 2),
      totalCostPerConnectedHourUsd: round(remoteInference + localComputePerConnectedHour + NON_INF, 2),
      marginPct: pct(margin(PRICE, remoteInference + localComputePerConnectedHour, NON_INF)),
      note: 'Local compute is infrastructure (hardware amortization + electricity + maintenance) counted in total cost per connected hour; placeholder rate, not measured',
    },
  };
});
const localWorkerEightFullyActive = localShares.map((share) => {
  const remoteInference = 8 * rates.weighted * (1 - share);
  const localCompute = 8 * LOCAL_COMPUTE * share;
  return {
    shareOfActiveAgentHoursMovedToLocal: share,
    remoteInferencePerConnectedHourUsd: round(remoteInference, 2),
    localComputePlaceholderUsdPerConnectedHour: round(localCompute, 2),
    customerHostedMarginPct: pct(margin(PRICE, remoteInference, NON_INF)),
    operatorHostedMarginPct: pct(margin(PRICE, remoteInference + localCompute, NON_INF)),
  };
});
const monthsActiveDays = (49 / 62) * 30.44;
const connectedHoursPerMonthAt8 = monthsActiveDays * baseConnectedHours;
const baselineMonthlyFlashInference = flash.inferencePerActiveDayUsd * monthsActiveDays;
const baselineMonthlyAllModelInference = all.inferencePerActiveDayUsd * monthsActiveDays;
const localWorkerMonthly = localShares.map((share) => ({
  shareOfActiveAgentHoursMovedToLocal: share,
  remoteInferenceSavedPerMonthFlashUsd: round(baselineMonthlyFlashInference * share, 2),
  remoteInferenceSavedPerMonthAllModelsUsd: round(baselineMonthlyAllModelInference * share, 2),
  customerHostedLocalComputeUsdPerMonth: 0,
  operatorHostedLocalComputePlaceholderUsdPerMonth: round(flash.activeAgentHoursPerActiveDay * monthsActiveDays * share * LOCAL_COMPUTE, 2),
}));
const localWorkerOption = {
  status: 'PROPOSED D-BUDGET-16; cost-shift scenarios only; local compute rate is a placeholder (not measured); paid-upgrade price not set; no application/config change',
  governance: {
    status: 'AIOS Governing Documents adopted as governance source of truth (D-GOV-01); AIOS-OPS-001 OLLAMA_RUNTIME_STANDARD v0.1.0 ratified 2026-04-08; AIOS-SPEC-009 §16-17; AMD-2026-008',
    runtime: 'Ollama is the approved local inference runtime for sovereign interpretation; default endpoint 127.0.0.1:11434 via backend/desktop helper; no unauthenticated public exposure; mail/calendar text stays in trust zone',
    approvedCapabilities: ['local.llm.summarize', 'local.llm.classify', 'local.llm.extract_actions', 'local.llm.propose_reply'],
    scope: 'Interpretation of retrieved Workspace content (mail/calendar): summarization, classification, action extraction, proposed reply bullets; normative where product claims sovereign or local-first interpretation',
    mustNot: ['direct policy decisions or allow/deny execution plans', 'uncontrolled execution planning', 'sending email or irreversible writes', 'silent remote substitution for local-first/sovereign tasks', 'treating missing/not-running local runtime as available'],
    readiness: ['not_installed', 'installed_not_running', 'running_no_models', 'running_ready', 'degraded'],
    fallback: 'never silent; only by explicit policy allowance or explicit user/operator opt-in; remote inference auditable (POL-MODEL-003 / POL-LANE-VOICE-001); remote cost counted',
    paidUpgrade: 'standard is silent on price/entitlement; product decision; if local-first/sovereign is claimed, Ollama is the required default in declared environments; a paid tier may bundle management/capacity/support but cannot contradict the local-first claim',
    deterministicWork: 'local LLM MUST NOT replace deterministic governance/policy/plan evaluation; deterministic indexing/parsing/schema validation/retrieval/allocation/mechanical gates remain deterministic compute; initial local.llm.* capabilities cover bounded Workspace mail/calendar interpretation; other domains/workers need capability registration/amendment',
    cloudflareParallel: 'docs/ONBOARDING.md documents Cloudflare AI Gateway + Workers AI resale/BYOK and a proposed Qwen low-reasoning worker tier (not wired); no Cloudflare local Ollama is documented there',
  },
  costShift: {
    remoteRateAvoidedUsdPerActiveAgentHour: rates,
    localComputePlaceholderUsdPerActiveLocalHour: round(LOCAL_COMPUTE, 2),
    breakEvenRule: 'Local worker is cheaper than remote only when local compute (hardware amortization + electricity + maintenance) + rework/retry + fallback + management/support < remote inference rate avoided; a paid upgrade fee is additional revenue. Measure cost per accepted outcome, not tokens.',
    customerHosted: 'Customer machine runs Ollama: provider API inference cost for offloaded work is $0; customer bears hardware/electricity; provider bears orchestration/control/streaming/support/validation and counts those in total cost per connected hour.',
    operatorHosted: 'Provider/operator runs Ollama in the same trust zone/private endpoint: local compute appears in infrastructure and must be included in total cost per connected hour.',
  },
  observedAverageDayOver8ConnectedHours: {
    baseline: { remoteInferencePerConnectedHourUsd: round(baseRemoteInferencePerHour, 2), nonInferenceAssumedUsd: round(NON_INF, 2), marginPct: pct(margin(PRICE, baseRemoteInferencePerHour, NON_INF)), note: 'Flash average active day $16.72 inference / 15.36 active agent-hours; 8 connected hours' },
    scenarios: localWorkerObservedDay,
  },
  eightFullyActiveWorkers: {
    note: 'Weighted rate $1.0884/active agent-hour × 8 fully active for the connected hour; non-inference assumed $5.00; local compute placeholder $' + LOCAL_COMPUTE + '/local active hour',
    scenarios: localWorkerEightFullyActive,
  },
  monthlyIllustration: {
    assumptions: '8 connected hours per active day; 24.06 active days per 30.44-day month; 192.48 connected hours/month; observed average active day; not a customer forecast',
    connectedHoursPerMonth: round(connectedHoursPerMonthAt8, 2),
    baselineMonthlyInferenceUsd: { flashOnly: round(baselineMonthlyFlashInference, 2), allModels: round(baselineMonthlyAllModelInference, 2) },
    revenueAt25UsdPerConnectedHour: round(connectedHoursPerMonthAt8 * PRICE, 2),
    upgradeFeeIllustration: 'Every $1.00 per connected hour of upgrade fee = $' + round(connectedHoursPerMonthAt8, 2) + '/month at this profile; price is an owner decision and not set here.',
    scenarios: localWorkerMonthly,
  },
  unknowns: [
    'local compute cost per active hour (hardware amortization, electricity, maintenance) for customer and operator hosts',
    'which work kinds are eligible for local.llm.* capabilities; current standard initial scope is Workspace mail/calendar interpretation',
    'local-model quality vs DeepSeek Flash; retry/rework and fallback rates; cost per accepted outcome',
    'paid upgrade price/entitlement and whether the product claims local-first/sovereign (which makes Ollama default)',
    'readiness/failure rates and disclosure UX; security review for any non-localhost exposure',
  ],
};

const out = {
  schema: 'budget-audit/connected-hour-model@1',
  generatedAt: new Date().toISOString(),
  status: 'PROPOSED model — inference rates measured; streaming/infrastructure/platform are explicit assumptions; connected-hour occupancy and media/upload costs not yet metered; owner decisions D-BUDGET-13..15 required; not applied',
  pricePerConnectedHourUsd: PRICE,
  formula: 'Margin = (Revenue_connected_hours - Inference_all_workers - Streaming - Infrastructure - Other) / Revenue_connected_hours; Revenue = connectedHours x $25; Inference = actual model usage across every session/worker; non-inference assumption = $' + NON_INF + '/connected hour',
  inferenceRatesUsdPerActiveAgentHour: rates,
  measured: {
    flashOnly: { ...flash, inferencePerActiveDayUsd: round(flash.inferencePerActiveDayUsd, 2), activeAgentHoursPerActiveDay: round(flash.activeAgentHoursPerActiveDay, 2), weightedUsdPerActiveHour: round(flash.inferenceUsd / flash.activeAgentHours, 4) },
    allModels: { ...all, inferencePerActiveDayUsd: round(all.inferencePerActiveDayUsd, 2), activeAgentHoursPerActiveDay: round(all.activeAgentHoursPerActiveDay, 2), weightedUsdPerActiveHour: round(all.inferenceUsd / all.activeAgentHours, 4) },
    peakDay: { inferenceUsd: peakDayUsd, sessions: peakDaySessions },
  },
  nonInferenceAssumption: {
    status: 'ASSUMPTION — not measured; replace with provider bills',
    streamingUsdPerConnectedHour: 1.0,
    infrastructureUsdPerConnectedHour: 1.5,
    platformPaymentSupportUsdPerConnectedHour: 2.5,
    totalUsdPerConnectedHour: NON_INF,
    note: 'Streaming and infrastructure are placeholders; platform/payment/support approximates the audit 10%-of-price assumption. Sensitivity: every $1/h of non-inference cost moves margin by 4.0 percentage points at $25.',
  },
  envelopeProposal: {
    status: 'PROPOSED D-BUDGET-13; owner decision required',
    softTotalCostPerConnectedHourUsd: round(PRICE * 0.5, 2),
    softTargetMarginPct: 50,
    hardTotalCostPerConnectedHourUsd: round(PRICE * 0.7, 2),
    hardFloorMarginPct: 30,
    softInferenceBudgetUsdPerConnectedHour: softInference,
    hardInferenceBudgetUsdPerConnectedHour: hardInference,
    nonInferenceBudgetUsdPerConnectedHour: round(NON_INF, 2),
    sharedBy: 'all sessions/workers; idle connection accrues streaming/infrastructure only',
  },
  observedDayScenarios: { flashOnly: connectedScenarios(flash), allModels: connectedScenarios(all) },
  peakDayScenarios: { inferenceUsd: peakDayUsd, sessions: peakDaySessions, scenarios: peakScenarios },
  concurrencyScenarios: concurrency,
  requiredNonInferenceAllowanceAt8FullyActiveWorkers: requiredNonInference,
  workerCeilings,
  breakEvenConnectedHoursPerDay: breakEvenHours,
  processEfficiencyReference,
  localWorkerOption,
  unknowns: [
    'connected hours per day, idle fraction and mic-on duration',
    'streaming minutes/bytes: mic audio, TTS seconds, video frames sent/processed, egress',
    'deterministic compute and infrastructure per connected hour (managed connection, queues, storage)',
    'storage GB-month for kept/quarantined uploads; per-upload ingestion, slicing and worker cost',
    'concurrency and active-agent overlap within a connected hour',
    'actual payment processing, support and platform costs; invoice reconciliation',
  ],
};
const json = JSON.stringify(out, null, 2) + '\n';
if (OUT) { fs.writeFileSync(OUT, json); console.error('wrote ' + OUT); } else { process.stdout.write(json); }
