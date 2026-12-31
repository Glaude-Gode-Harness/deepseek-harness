#!/usr/bin/env node
// Hourly cost physics for DeepSeek V4.1 Flash agent sessions.
// Read-only, builtins only, aggregate output only: no session content, titles, prompts,
// ids or raw cwd are printed. Active agent time = sessionStats.llmMs + sessionStats.toolMs.
// Cost = buckets x DeepSeek V4.1 Flash peak list rates (same rates as analyze.mjs).
// Usage: node research/budget-audit/hourly-physics.mjs [--out <file>] [--cache-dir <dir>]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
function argValue(name) {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}
const CACHE_DIR = argValue('--cache-dir') || path.join(os.homedir(), '.dsh', 'storages', 'session_projcache', 'sessions');
const OUT = argValue('--out');
const RATES = { input: 0.30, output: 1.20, cacheRead: 0.006, cacheWrite: 0.30 };
const PRICE = 25;
const PLATFORM = 2.5;

const round = (x, d = 4) => Number(Number(x).toFixed(d));
const sum = (a, f) => a.reduce((acc, x) => acc + f(x), 0);
function quantile(sorted, p) {
  if (sorted.length === 0) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return round(sorted[i]);
}
function quantiles(values, ps = [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 1]) {
  const s = values.slice().sort((a, b) => a - b);
  const out = {};
  for (const p of ps) out[String(p)] = quantile(s, p);
  return out;
}

const files = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith('.json'));
const rows = [];
let zeroUsage = 0, noTotals = 0, parseFailures = 0, noStats = 0;
const byModel = {};

for (const f of files) {
  let j;
  try { j = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, f), 'utf8')); } catch { parseFailures++; continue; }
  const record = j?.record || {};
  const rr = record?.rows || {};
  const totals = rr?.tokenUsage?.val?.totals;
  if (!totals) { noTotals++; continue; }
  const ui = Number(totals.uncachedInputTokens || 0);
  const out = Number(totals.outputTokens || 0);
  const cr = Number(totals.cacheReadTokens || 0);
  const cw = Number(totals.cacheWriteTokens || 0);
  const totalTokens = ui + out + cr + cw;
  if (totalTokens === 0) { zeroUsage++; continue; }
  const usd = (ui * RATES.input + out * RATES.output + cr * RATES.cacheRead + cw * RATES.cacheWrite) / 1e6;
  const model = rr?.modelSelection?.val?.lastUsed?.model || 'unknown';
  byModel[model] = (byModel[model] || 0) + 1;
  const ss = rr?.sessionStats?.val || null;
  if (!ss) { noStats++; continue; }
  const llmMs = Number(ss.llmMs || 0);
  const toolMs = Number(ss.toolMs || 0);
  const activeH = (llmMs + toolMs) / 3.6e6;
  if (!(activeH > 0)) { noStats++; continue; }
  rows.push({
    model, usd, totalTokens, llmMs, toolMs, activeH,
    turns: Number(ss.turns || 0), steps: Number(ss.steps || 0),
    rate: usd / activeH,
  });
}

function summarize(label, arr) {
  const costUsd = sum(arr, (x) => x.usd);
  const tokens = sum(arr, (x) => x.totalTokens);
  const activeHours = sum(arr, (x) => x.activeH);
  const llmHours = sum(arr, (x) => x.llmMs) / 3.6e6;
  const toolHours = sum(arr, (x) => x.toolMs) / 3.6e6;
  const rates = arr.map((x) => x.rate);
  const sortedRates = rates.slice().sort((a, b) => a - b);
  const weighted = costUsd / activeHours;
  const meanRate = sum(rates, (x) => x) / rates.length;
  const medianRate = quantile(sortedRates, 0.5);
  const byActiveMinutes = {};
  for (const [key, lo, hi] of [
    ['all', 0, Infinity], ['lt_1', 0, 1], ['lt_5', 0, 5], ['ge_5', 5, Infinity],
    ['ge_10', 10, Infinity], ['ge_30', 30, Infinity], ['ge_60', 60, Infinity], ['ge_120', 120, Infinity],
  ]) {
    const sub = arr.filter((x) => x.activeH * 60 >= lo && x.activeH * 60 < hi);
    if (sub.length === 0) continue;
    const c = sum(sub, (x) => x.usd);
    const h = sum(sub, (x) => x.activeH);
    byActiveMinutes[key] = {
      filterMinutes: hi === Infinity ? `>= ${lo}` : `< ${hi}`,
      sessions: sub.length,
      costUsd: round(c, 2),
      activeHours: round(h, 2),
      weightedUsdPerHour: round(c / h, 4),
      sessionRateQuantiles: quantiles(sub.map((x) => x.rate)),
    };
  }
  const topByCost = arr.slice().sort((a, b) => b.usd - a.usd).slice(0, 10).map((x) => ({
    costUsd: round(x.usd, 4), activeMinutes: round(x.activeH * 60, 1), tokensM: round(x.totalTokens / 1e6, 1),
    steps: x.steps, turns: x.turns, usdPerActiveHour: round(x.rate, 2),
  }));
  const rateBands = [
    ['0-0.5', 0, 0.5], ['0.5-1', 0.5, 1], ['1-1.5', 1, 1.5], ['1.5-2', 1.5, 2],
    ['2-3', 2, 3], ['3-5', 3, 5], ['5-10', 5, 10], ['10+', 10, Infinity],
  ].map(([band, lo, hi]) => {
    const sub = arr.filter((x) => x.rate >= lo && x.rate < hi);
    return { band, sessions: sub.length, costUsd: round(sum(sub, (x) => x.usd), 2), activeHours: round(sum(sub, (x) => x.activeH), 2) };
  });
  const p99 = quantile(sortedRates, 0.99);
  const maxRate = Math.max(...rates);
  const margin = (rate) => ({
    usdPerHour: round(rate, 4),
    inferenceMarginPct: round(100 * (1 - rate / PRICE), 2),
    afterAssumedPlatformPct: round(100 * (PRICE - PLATFORM - rate) / PRICE, 2),
  });
  return {
    label,
    sessions: arr.length,
    costUsd: round(costUsd, 2),
    tokens: tokens,
    activeHours: round(activeHours, 2),
    llmHours: round(llmHours, 2),
    toolHours: round(toolHours, 2),
    weightedUsdPerActiveHour: round(weighted, 4),
    unweightedMeanUsdPerActiveHour: round(meanRate, 4),
    sessionRateQuantilesUsdPerActiveHour: quantiles(rates),
    medianActiveMinutes: quantile(arr.map((x) => x.activeH * 60).sort((a, b) => a - b), 0.5),
    meanActiveMinutes: round(activeHours / arr.length * 60, 2),
    maxActiveMinutes: round(Math.max(...arr.map((x) => x.activeH * 60)), 1),
    byActiveMinutes,
    rateBands,
    topByCost,
    oneHourCostAt25: {
      listPriceUsd: PRICE,
      assumedPlatformUsd: PLATFORM,
      weighted: margin(weighted),
      unweightedMean: margin(meanRate),
      medianSession: margin(medianRate),
      p90: margin(quantile(sortedRates, 0.9)),
      p95: margin(quantile(sortedRates, 0.95)),
      p99: margin(p99),
      maxObserved: margin(maxRate),
    },
  };
}

const deepseek = rows.filter((x) => x.model === 'deepseek-flash');
const output = {
  schema: 'budget-audit/hourly-physics@1',
  generatedAt: new Date().toISOString(),
  status: 'ESTIMATE from observed session metadata; active agent time = sessionStats.llmMs + sessionStats.toolMs; no per-request timestamps; not an enforced cap',
  rates: { label: 'DeepSeek V4.1 Flash (peak list)', ...RATES, perMillion: true, pricedAt: '2026-12-07' },
  methodology: {
    activeTime: 'sessionStats.val.llmMs + sessionStats.val.toolMs (model time + tool time)',
    costFormula: 'USD = (uncachedInput*0.30 + output*1.20 + cacheRead*0.006 + cacheWrite*0.30) / 1e6',
    sessionRate: 'USD / activeHours (average burn rate over a session; not a peak instantaneous rate)',
    deepseekFlashFilter: 'modelSelection.val.lastUsed.model === "deepseek-flash" (last-used model label, not per-request model)',
    wallClockExcluded: 'timeContext.lastMessageTime - identity.createdAt is inconsistent with sessionStats active time for some sessions (e.g. active > wall), so wall-clock rates are not reported',
    noContent: 'numeric aggregates and model labels only; no prompts, responses, titles, ids or cwd are emitted',
    drift: 'live projection cache read at generatedAt; totals may differ slightly from the pinned 2026-12-31T05:18:07.641Z snapshot because sessions continue to update',
  },
  source: {
    cacheFilesScanned: files.length,
    nonZeroUsageSessions: rows.length + noStats,
    zeroUsageFiles: zeroUsage,
    missingTotalsOrRecord: noTotals,
    parseFailures,
    sessionsWithoutTiming: noStats,
    modelCounts: byModel,
    deepseekFlashSessions: deepseek.length,
  },
  allModels: summarize('all non-zero sessions priced at DeepSeek V4.1 Flash rates', rows),
  deepseekFlash: summarize('sessions whose lastUsed model is deepseek-flash', deepseek),
  proposedEnforcedHourlyCap: {
    status: 'PROPOSED, not applied; see docs/decisions/2026-12-30-budget-pricing-audit-proposal.md D-BUDGET-12',
    includedAllowanceUsdPerAccountHour: 15,
    overageMarkupOnCost: 1.3,
    hardStopUsdPerAccountHour: 30,
    tighterFlatOptionUsdPerAccountHour: 7.5,
    note: 'Account-level envelope shared by all sessions/workers; requires usage_event timestamps and USD/BET metering. FlowGate per-change raw-token budgets do not enforce an hourly USD cap today.',
  },
};

const json = JSON.stringify(output, null, 2) + '\n';
if (OUT) {
  fs.writeFileSync(OUT, json);
  console.error(`wrote ${OUT}`);
} else {
  process.stdout.write(json);
}
