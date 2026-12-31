#!/usr/bin/env node
/**
 * analyze.mjs — deterministic aggregate telemetry auditor for the DSH session
 * projection cache (builtins only, Node ESM). Reads ONLY numeric/aggregate
 * fields; never prints session titles, prompts, messages or raw cwd values.
 *
 * Invocation:
 *   node research/budget-audit/analyze.mjs
 *   node research/budget-audit/analyze.mjs --out research/budget-audit/analysis-output.json
 *   node research/budget-audit/analyze.mjs --cache-dir "C:/Users/<you>/.dsh/storages/session_projcache/sessions"
 *
 * Exit codes: 0 ok; 2 cache dir missing/unreadable.
 *
 * Data contract verified 2026-12-31 against the local cache:
 *   record.rows.tokenUsage.val.totals = {
 *     uncachedInputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }
 *     -> cumulative session usage (tokenUsage.ver 2 or 3).
 *   record.rows.tokenMeasurement.val.usage -> only the last step/context usage.
 *     DO NOT use as session cumulative (the audit's extraction trap).
 *   record.rows.modelSelection.val.lastUsed.model -> model label (last used).
 *   record.rows.agentPreset.val -> preset label.
 *   record.rows.sessionStats.val.turns/steps -> counts.
 *   record.identity.createdAt -> epoch ms (UTC day used for attribution).
 *   record.rows.sessionListMetadata.val.blank -> boolean.
 *
 * Cost basis: pm_token_usage prices ALL tokens (every model) at DeepSeek V4.1
 * Flash peak list rates (pricedAt 2026-12-07):
 *   input $0.30/M, cacheRead $0.006/M, cacheWrite $0.30/M, output $1.20/M.
 * Off-peak is half; non-DeepSeek models are NOT priced at their own rates.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RATES = {
  label: 'DeepSeek V4.1 Flash (peak list)',
  pricedAt: '2026-12-07',
  inputPerMTok: 0.3,
  cacheReadPerMTok: 0.006,
  cacheWritePerMTok: 0.3,
  outputPerMTok: 1.2,
};

// Baseline aggregate provided by pm_token_usage(period=all), generated at
// 2026-12-31T05:09:15Z: 2,403 sessions (2,432 cache entries scanned).
const BASELINE = {
  generatedAt: '2026-12-31T05:09:15Z',
  scannedCacheEntries: 2432,
  sessions: 2403,
  tokens: {
    inputTokens: 652381144,
    outputTokens: 237733545,
    cacheReadTokens: 72718806600,
    cacheWriteTokens: 7835999,
  },
  actualUsd: 919.6582365,
  pricedAt: '2026-12-07',
  rates: RATES,
};

const args = process.argv.slice(2);
function arg(name, def) {
  const hit = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return def;
  if (hit.includes('=')) return hit.slice(hit.indexOf('=') + 1);
  const i = args.indexOf(hit);
  return args[i + 1] !== undefined ? args[i + 1] : def;
}
const CACHE_DIR =
  arg('cache-dir', process.env.DSH_PROJCACHE_DIR) ||
  path.join(os.homedir(), '.dsh', 'storages', 'session_projcache', 'sessions');
const OUT = arg('out', null);

if (!fs.existsSync(CACHE_DIR)) {
  console.error(JSON.stringify({ error: 'cache_dir_missing', cacheDir: CACHE_DIR }));
  process.exit(2);
}

// ---------- helpers ----------
const r6 = (x) => (x === null || x === undefined || Number.isNaN(x) ? null : Math.round(x * 1e6) / 1e6);
const r2 = (x) => (x === null || x === undefined || Number.isNaN(x) ? null : Math.round(x * 100) / 100);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

function costUsd({ u, o, r, w }) {
  return (
    (u * RATES.inputPerMTok +
      o * RATES.outputPerMTok +
      r * RATES.cacheReadPerMTok +
      w * RATES.cacheWritePerMTok) /
    1e6
  );
}
// Billable-equivalent tokens (BET): USD / ($0.30 per 1M) -> raw tokens weighted
// so that 1 uncached input token = 1, output = 4, cacheRead = 0.02, cacheWrite = 1.
function bet({ u, o, r, w }) {
  return u * 1 + o * (RATES.outputPerMTok / RATES.inputPerMTok) + r * (RATES.cacheReadPerMTok / RATES.inputPerMTok) + w * (RATES.cacheWritePerMTok / RATES.inputPerMTok);
}
function betFromUsd(usd) {
  return (usd / RATES.inputPerMTok) * 1e6;
}
// Nearest-rank percentile on an ascending-sorted numeric array.
function pct(sorted, q) {
  if (sorted.length === 0) return null;
  const rank = Math.max(1, Math.ceil((q / 100) * sorted.length));
  return sorted[Math.min(sorted.length - 1, rank - 1)];
}
function dist(values) {
  const s = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (s.length === 0) return { n: 0 };
  return {
    n: s.length,
    min: r6(s[0]),
    mean: r6(sum(s) / s.length),
    p50: r6(pct(s, 50)),
    p75: r6(pct(s, 75)),
    p90: r6(pct(s, 90)),
    p95: r6(pct(s, 95)),
    p99: r6(pct(s, 99)),
    max: r6(s[s.length - 1]),
  };
}
function bucketTotals(rows) {
  const t = { u: 0, o: 0, r: 0, w: 0, total: 0, cost: 0 };
  for (const x of rows) {
    t.u += x.u; t.o += x.o; t.r += x.r; t.w += x.w;
    t.total += x.total; t.cost += x.cost;
  }
  return t;
}
function shares(t) {
  return {
    inputTokens: t.u,
    outputTokens: t.o,
    cacheReadTokens: t.r,
    cacheWriteTokens: t.w,
    totalTokens: t.total,
    usd: r6(t.cost),
    tokenSharePct: {
      input: r6((t.u / t.total) * 100),
      output: r6((t.o / t.total) * 100),
      cacheRead: r6((t.r / t.total) * 100),
      cacheWrite: r6((t.w / t.total) * 100),
    },
    costSharePct: {
      input: r6(((t.u * RATES.inputPerMTok) / 1e6 / t.cost) * 100),
      output: r6(((t.o * RATES.outputPerMTok) / 1e6 / t.cost) * 100),
      cacheRead: r6(((t.r * RATES.cacheReadPerMTok) / 1e6 / t.cost) * 100),
      cacheWrite: r6(((t.w * RATES.cacheWritePerMTok) / 1e6 / t.cost) * 100),
    },
    costByBucketUsd: {
      input: r6((t.u * RATES.inputPerMTok) / 1e6),
      output: r6((t.o * RATES.outputPerMTok) / 1e6),
      cacheRead: r6((t.r * RATES.cacheReadPerMTok) / 1e6),
      cacheWrite: r6((t.w * RATES.cacheWritePerMTok) / 1e6),
    },
    costPerMillionRawTokens: r6(t.cost / (t.total / 1e6)),
    billableEquivalentTokens: r6(bet({ u: t.u, o: t.o, r: t.r, w: t.w })),
    cacheReadShareOfTokensPct: r6((t.r / t.total) * 100),
    cacheReadShareOfCostPct: r6(((t.r * RATES.cacheReadPerMTok) / 1e6 / t.cost) * 100),
  };
}

// ---------- scan cache ----------
const startedAt = new Date().toISOString();
const entries = fs.readdirSync(CACHE_DIR, { withFileTypes: true }).filter((d) => d.isFile());
const allFiles = entries.map((d) => d.name);
const tmpFiles = allFiles.filter((n) => n.endsWith('.tmp'));
const jsonFiles = allFiles.filter((n) => n.endsWith('.json')).sort();

const sessions = [];
const parseFailures = [];
let missingTotals = 0;
let missingCreatedAt = 0;
const versions = {};
const presetCounts = {};
const zeroUsageModels = {};
const zeroUsageReasons = { blankTrue: 0, blankFalse: 0, blankMissing: 0 };
const cwdBuckets = {};
let cwdMissing = 0;
const trap = {
  filesWithTokenMeasurement: 0,
  stepsWithUsage: 0,
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
};

for (const fn of jsonFiles) {
  let j;
  try {
    j = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, fn), 'utf8'));
  } catch {
    parseFailures.push(fn);
    continue;
  }
  const rec = j && j.record;
  if (!rec) { missingTotals++; continue; }
  const rows = rec.rows || {};
  const tu = rows.tokenUsage && rows.tokenUsage.val && rows.tokenUsage.val.totals;
  if (!tu || typeof tu !== 'object') { missingTotals++; continue; }
  const ver = rows.tokenUsage.ver !== undefined ? String(rows.tokenUsage.ver) : 'unknown';
  versions[ver] = (versions[ver] || 0) + 1;
  const createdAt = rec.identity && typeof rec.identity.createdAt === 'number' ? rec.identity.createdAt : null;
  if (createdAt === null) missingCreatedAt++;
  const model =
    (rows.modelSelection && rows.modelSelection.val && rows.modelSelection.val.lastUsed && rows.modelSelection.val.lastUsed.model) ||
    null;
  const preset = rows.agentPreset && rows.agentPreset.val !== undefined ? String(rows.agentPreset.val) : null;
  const turns = rows.sessionStats && rows.sessionStats.val ? num(rows.sessionStats.val.turns) : null;
  const steps = rows.sessionStats && rows.sessionStats.val ? num(rows.sessionStats.val.steps) : null;
  const blankVal = rows.sessionListMetadata && rows.sessionListMetadata.val ? rows.sessionListMetadata.val.blank : undefined;

  // Extraction-trap evidence: tokenMeasurement holds only the last step/context
  // usage (anchor.usage). Summing it must NOT be used as session usage.
  const tm = rows.tokenMeasurement && rows.tokenMeasurement.val;
  if (tm) {
    trap.filesWithTokenMeasurement++;
    const cand = tm.usage || (tm.anchor && tm.anchor.usage);
    if (cand) {
      trap.stepsWithUsage++;
      trap.input += num(cand.inputTokens);
      trap.output += num(cand.outputTokens);
      trap.cacheRead += num(cand.cacheReadTokens);
      trap.cacheWrite += num(cand.cacheWriteTokens);
    }
  }

  const s = {
    u: num(tu.uncachedInputTokens),
    o: num(tu.outputTokens),
    r: num(tu.cacheReadTokens),
    w: num(tu.cacheWriteTokens),
    createdAt,
    model,
    preset,
    turns,
    steps,
  };
  s.total = s.u + s.o + s.r + s.w;
  s.cost = costUsd(s);
  s.day = createdAt !== null ? new Date(createdAt).toISOString().slice(0, 10) : null;

  if (s.total === 0) {
    const m = model || '<none>';
    zeroUsageModels[m] = (zeroUsageModels[m] || 0) + 1;
    if (blankVal === true) zeroUsageReasons.blankTrue++;
    else if (blankVal === false) zeroUsageReasons.blankFalse++;
    else zeroUsageReasons.blankMissing++;
    continue;
  }

  presetCounts[preset || '<none>'] = (presetCounts[preset || '<none>'] || 0) + 1;
  // Workspace label = final path segment only; names are never emitted.
  const cwd = (rec.identity && rec.identity.cwd) || '';
  const label = cwd.replace(/\\/g, '/').split('/').filter(Boolean).pop() || '<none>';
  if (cwd) cwdBuckets[label] = (cwdBuckets[label] || 0) + 1;
  else cwdMissing++;
  sessions.push(s);
}

// ---------- totals ----------
const all = bucketTotals(sessions);
const total = shares(all);
const n = sessions.length;

const tokenCounts = sessions.map((s) => s.total).sort((a, b) => a - b);
const costCounts = sessions.map((s) => s.cost).sort((a, b) => a - b);
const totalTokenDist = dist(tokenCounts);
const costDist = dist(costCounts);

// ---------- cost concentration (heavy tail) ----------
const byCostDesc = [...sessions].sort((a, b) => b.cost - a.cost);
function topShare(k) {
  const kk = Math.min(k, byCostDesc.length);
  const top = byCostDesc.slice(0, kk);
  const t = bucketTotals(top);
  return {
    sessions: kk,
    pctOfSessions: r6((kk / n) * 100),
    usd: r6(t.cost),
    costSharePct: r6((t.cost / all.cost) * 100),
    tokens: t.total,
    tokenSharePct: r6((t.total / all.total) * 100),
  };
}
const concentration = {
  top1Sessions: topShare(1),
  top10Sessions: topShare(10),
  top24Sessions: topShare(24),
  top1Pct: topShare(Math.round(n * 0.01)),
  top5Pct: topShare(Math.round(n * 0.05)),
  top10Pct: topShare(Math.round(n * 0.1)),
};
const heavyThresholds = {};
for (const th of [0.5, 1, 2, 5, 10, 20]) {
  const sel = sessions.filter((s) => s.cost >= th);
  heavyThresholds[`ge_${th}_usd`] = {
    sessions: sel.length,
    pctOfSessions: r6((sel.length / n) * 100),
    usd: r6(sum(sel.map((s) => s.cost))),
    costSharePct: r6((sum(sel.map((s) => s.cost)) / all.cost) * 100),
  };
}
const topSessions = byCostDesc.slice(0, 10).map((s, i) => ({
  rank: i + 1,
  day: s.day,
  model: s.model,
  tokens: s.total,
  inputTokens: s.u,
  outputTokens: s.o,
  cacheReadTokens: s.r,
  cacheWriteTokens: s.w,
  usd: r6(s.cost),
  cacheReadShareOfTokensPct: r6((s.r / s.total) * 100),
  turns: s.turns,
  steps: s.steps,
}));

// ---------- model mix ----------
const byModel = {};
for (const s of sessions) {
  const k = s.model || '<none>';
  if (!byModel[k]) byModel[k] = { sessions: 0, u: 0, o: 0, r: 0, w: 0, total: 0, cost: 0 };
  const b = byModel[k];
  b.sessions++; b.u += s.u; b.o += s.o; b.r += s.r; b.w += s.w; b.total += s.total; b.cost += s.cost;
}
const modelMix = Object.fromEntries(
  Object.entries(byModel)
    .sort((a, b) => b[1].cost - a[1].cost)
    .map(([k, b]) => [
      k,
      {
        sessions: b.sessions,
        sessionSharePct: r6((b.sessions / n) * 100),
        tokens: { input: b.u, output: b.o, cacheRead: b.r, cacheWrite: b.w, total: b.total },
        tokenSharePct: r6((b.total / all.total) * 100),
        usdAtDeepSeekFlashRates: r6(b.cost),
        costSharePct: r6((b.cost / all.cost) * 100),
        costPerMillionRawTokens: r6(b.cost / (b.total / 1e6)),
        cacheReadShareOfTokensPct: r6((b.r / b.total) * 100),
      },
    ])
);
const nonDeepSeekCost = sum(
  Object.entries(byModel).filter(([k]) => !k.startsWith('deepseek')).map(([, b]) => b.cost)
);
const nonDeepSeekTokens = sum(
  Object.entries(byModel).filter(([k]) => !k.startsWith('deepseek')).map(([, b]) => b.total)
);

// ---------- daily series ----------
const dailyMap = {};
for (const s of sessions) {
  const d = s.day || 'unknown';
  if (!dailyMap[d]) dailyMap[d] = { sessions: 0, u: 0, o: 0, r: 0, w: 0, total: 0, cost: 0 };
  const b = dailyMap[d];
  b.sessions++; b.u += s.u; b.o += s.o; b.r += s.r; b.w += s.w; b.total += s.total; b.cost += s.cost;
}
const days = Object.keys(dailyMap).sort();
const firstDay = days[0];
const lastDay = days[days.length - 1];
function dayList(a, b) {
  const out = [];
  const cur = new Date(a + 'T00:00:00Z');
  const end = new Date(b + 'T00:00:00Z');
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
const calendar = firstDay && lastDay ? dayList(firstDay, lastDay) : [];
const daily = calendar.map((day) => {
  const b = dailyMap[day] || { sessions: 0, u: 0, o: 0, r: 0, w: 0, total: 0, cost: 0 };
  return {
    day,
    sessions: b.sessions,
    inputTokens: b.u,
    outputTokens: b.o,
    cacheReadTokens: b.r,
    cacheWriteTokens: b.w,
    totalTokens: b.total,
    usd: r6(b.cost),
  };
});
const activeDays = days.length;
const calendarDays = calendar.length;
const dailyCosts = daily.map((d) => d.usd);
const activeDailyCosts = daily.filter((d) => d.sessions > 0).map((d) => d.usd);
const dailyTokens = daily.map((d) => d.totalTokens);
const dailySessions = daily.map((d) => d.sessions);
const peakByCost = [...daily].sort((a, b) => b.usd - a.usd)[0];
const peakBySessions = [...daily].sort((a, b) => b.sessions - a.sessions)[0];
const peakByTokens = [...daily].sort((a, b) => b.totalTokens - a.totalTokens)[0];
const dailySummary = {
  firstDay,
  lastDay,
  calendarDays,
  activeDays,
  zeroSessionDays: calendarDays - activeDays,
  sessionsPerCalendarDay: r6(n / calendarDays),
  sessionsPerActiveDay: r6(n / activeDays),
  usdPerCalendarDay: r6(all.cost / calendarDays),
  usdPerActiveDay: r6(all.cost / activeDays),
  tokensPerCalendarDay: Math.round(all.total / calendarDays),
  tokensPerActiveDay: Math.round(all.total / activeDays),
  dailyUsdDistributionAllCalendarDays: dist(dailyCosts),
  dailyUsdDistributionActiveDaysOnly: dist(activeDailyCosts),
  dailyTokensDistributionAllCalendarDays: dist(dailyTokens),
  dailySessionsDistributionAllCalendarDays: dist(dailySessions),
  peakByCost: { ...peakByCost },
  peakBySessions: { ...peakBySessions },
  peakByTokens: { ...peakByTokens },
  top5DaysByCost: [...daily].sort((a, b) => b.usd - a.usd).slice(0, 5),
};

// ---------- monthly ----------
const monthlyMap = {};
for (const s of sessions) {
  const m = s.day ? s.day.slice(0, 7) : 'unknown';
  if (!monthlyMap[m]) monthlyMap[m] = { sessions: 0, u: 0, o: 0, r: 0, w: 0, total: 0, cost: 0, activeDays: new Set() };
  const b = monthlyMap[m];
  b.sessions++; b.u += s.u; b.o += s.o; b.r += s.r; b.w += s.w; b.total += s.total; b.cost += s.cost;
  if (s.day) b.activeDays.add(s.day);
}
const monthly = Object.fromEntries(
  Object.entries(monthlyMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([m, b]) => {
      const daysInMonth = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
      return [
        m,
        {
          sessions: b.sessions,
          activeDays: b.activeDays.size,
          calendarDays: daysInMonth,
          totalTokens: b.total,
          usd: r6(b.cost),
          usdPer30_44DayMonth: r6(b.cost * (30.44 / daysInMonth)),
          cacheReadShareOfTokensPct: r6((b.r / b.total) * 100),
          cacheReadShareOfCostPct: r6(((b.r * RATES.cacheReadPerMTok) / 1e6 / b.cost) * 100),
        },
      ];
    })
);
const totalSpanDays = calendarDays;
const monthlyEquivalent = {
  basis: `observed ${totalSpanDays} calendar days (${firstDay}..${lastDay})`,
  per30_44DayMonthUsd: r6(all.cost * (30.44 / totalSpanDays)),
  per30DayMonthUsd: r6(all.cost * (30 / totalSpanDays)),
  sessionCountPer30_44DayMonth: r6(n * (30.44 / totalSpanDays)),
};

// ---------- size bands (also gives FlowGate-scale mixes) ----------
const BANDS = [
  { id: 'lt_100k', lo: 0, hi: 100_000, label: '<100k tokens' },
  { id: '100k_600k', lo: 100_000, hi: 600_001, label: '100k–<600k' },
  { id: '600k_2M', lo: 600_001, hi: 2_000_001, label: '600k–<2M' },
  { id: '2M_10M', lo: 2_000_001, hi: 10_000_001, label: '2M–<10M' },
  { id: '10M_100M', lo: 10_000_001, hi: 100_000_001, label: '10M–<100M' },
  { id: '100M_1B', lo: 100_000_001, hi: 1_000_000_001, label: '100M–<1B' },
  { id: 'ge_1B', lo: 1_000_000_001, hi: Infinity, label: '>=1B' },
];
const sizeBands = BANDS.map((b) => {
  const rows = sessions.filter((s) => s.total >= b.lo && s.total < b.hi);
  const t = bucketTotals(rows);
  const costs = rows.map((s) => s.cost).sort((x, y) => x - y);
  return {
    id: b.id,
    label: b.label,
    sessions: rows.length,
    sessionSharePct: r6((rows.length / n) * 100),
    tokens: t.total,
    tokenSharePct: r6((t.total / all.total) * 100),
    usd: r6(t.cost),
    costSharePct: r6((t.cost / all.cost) * 100),
    minUsd: rows.length ? r6(costs[0]) : null,
    meanUsd: rows.length ? r6(t.cost / rows.length) : null,
    medianUsd: rows.length ? r6(pct(costs, 50)) : null,
    p90Usd: rows.length ? r6(pct(costs, 90)) : null,
    p95Usd: rows.length ? r6(pct(costs, 95)) : null,
    p99Usd: rows.length ? r6(pct(costs, 99)) : null,
    maxUsd: rows.length ? r6(costs[costs.length - 1]) : null,
    billableEquivalentTokens: rows.length ? Math.round(bet({ u: t.u, o: t.o, r: t.r, w: t.w })) : null,
    costPerMillionRawTokens: t.total ? r6(t.cost / (t.total / 1e6)) : null,
    cacheReadShareOfTokensPct: t.total ? r6((t.r / t.total) * 100) : null,
    cacheReadShareOfCostPct: t.cost ? r6(((t.r * RATES.cacheReadPerMTok) / 1e6 / t.cost) * 100) : null,
    bucketShares: rows.length ? shares(t) : null,
  };
});

// "FlowGate-scale" cohort: sessions whose cumulative tokens fall in the range
// a FlowGate token_budget governs (200k–2M), i.e. comparable work loops.
const flowgateScale = sessions.filter((s) => s.total >= 200_000 && s.total <= 2_000_000);
const fgTotals = bucketTotals(flowgateScale);
const flowgateScaleMix = {
  definition: 'sessions with cumulative total tokens in [200,000, 2,000,000] (the FlowGate low..ultra budget range)',
  sessions: flowgateScale.length,
  shareOfSessionsPct: r6((flowgateScale.length / n) * 100),
  ...shares(fgTotals),
  meanUsd: r6(fgTotals.cost / flowgateScale.length),
  medianUsd: r6(pct(flowgateScale.map((s) => s.cost).sort((a, b) => a - b), 50)),
  p90Usd: r6(pct(flowgateScale.map((s) => s.cost).sort((a, b) => a - b), 90)),
};
const smallFlowgateCohort = sessions.filter((s) => s.total >= 100_000 && s.total <= 5_000_000);
const smallFgTotals = bucketTotals(smallFlowgateCohort);
const agenticMix = {
  definition: 'sessions with cumulative total tokens in [100,000, 5,000,000] (agentic work-loop scale)',
  sessions: smallFlowgateCohort.length,
  shareOfSessionsPct: r6((smallFlowgateCohort.length / n) * 100),
  ...shares(smallFgTotals),
  meanUsd: r6(smallFgTotals.cost / smallFlowgateCohort.length),
};

// ---------- cost model: FlowGate budgets ----------
function costAtMix(tokens, mixShares) {
  return (
    (tokens *
      (mixShares.tokenSharePct.input / 100 * RATES.inputPerMTok +
        mixShares.tokenSharePct.output / 100 * RATES.outputPerMTok +
        mixShares.tokenSharePct.cacheRead / 100 * RATES.cacheReadPerMTok +
        mixShares.tokenSharePct.cacheWrite / 100 * RATES.cacheWritePerMTok)) /
    1e6
  );
}
const overallMix = {
  tokenSharePct: total.tokenSharePct,
  cacheReadShareOfTokensPct: total.cacheReadShareOfTokensPct,
  costSharePct: total.costSharePct,
  costPerMillionRawTokens: total.costPerMillionRawTokens,
};
const currentBudgets = { low: 200_000, medium: 600_000, high: 1_200_000, ultra: 2_000_000 };
const cdfAt = (tokens) => {
  const c = sessions.filter((s) => s.total <= tokens).length;
  return { sessions: c, pctOfSessions: r6((c / n) * 100) };
};
const budgetMappingCurrent = Object.fromEntries(
  Object.entries(currentBudgets).map(([k, tokens]) => {
    const usdOverall = costAtMix(tokens, overallMix);
    const usdFgScale = costAtMix(tokens, flowgateScaleMix);
    const usdAgentic = costAtMix(tokens, agenticMix);
    return [
      k,
      {
        tokenBudgetTotal: tokens,
        sessionsAtOrBelowBudget: cdfAt(tokens),
        usdAtOverallObservedMix: r6(usdOverall),
        billableEquivalentTokensAtOverallMix: Math.round(betFromUsd(usdOverall)),
        usdAtFlowGateScaleMix: r6(usdFgScale),
        billableEquivalentTokensAtFlowGateScaleMix: Math.round(betFromUsd(usdFgScale)),
        usdAtAgenticMix: r6(usdAgentic),
      },
    ];
  })
);
// A-001 observed live example (from .flowgate state, read-only).
const A001 = { changeId: 'A-001', cumulativeTokenUsage: 396_164, riskTriggers: [205_072, 295_421, 344_724], lowBudget: 200_000 };
const a001 = {
  observed: A001,
  observedBand: (() => {
    const band = sizeBands.find((b) => b.id === '100k_600k');
    return band
      ? { id: band.id, label: band.label, sessions: band.sessions, meanUsd: band.meanUsd, medianUsd: band.medianUsd, p90Usd: band.p90Usd, p99Usd: band.p99Usd, maxUsd: band.maxUsd }
      : null;
  })(),
  usdAtOverallObservedMix: r6(costAtMix(A001.cumulativeTokenUsage, overallMix)),
  usdAtFlowGateScaleMix: r6(costAtMix(A001.cumulativeTokenUsage, flowgateScaleMix)),
  usdAtAgenticMix: r6(costAtMix(A001.cumulativeTokenUsage, agenticMix)),
  billableEquivalentTokensAtFlowGateScaleMix: Math.round(betFromUsd(costAtMix(A001.cumulativeTokenUsage, flowgateScaleMix))),
  firstTriggerAt205072UsdAtFlowGateScaleMix: r6(costAtMix(205_072, flowgateScaleMix)),
  ratioFinalUsageToLowBudget: r6(A001.cumulativeTokenUsage / A001.lowBudget),
  note: 'A-001 bucket split is not persisted; USD values are mix-based estimates, not measured change cost.',
};

// Recommended FlowGate budgets: derived from the cumulative-token distribution
// of sessions and the A-001 observed usage; see audit-report.md for rationale.
const recommendedBudgets = {
  low: { current: 200_000, recommended: 600_000 },
  medium: { current: 600_000, recommended: 2_000_000 },
  high: { current: 1_200_000, recommended: 6_000_000 },
  ultra: { current: 2_000_000, recommended: 15_000_000 },
};
const budgetMappingRecommended = Object.fromEntries(
  Object.entries(recommendedBudgets).map(([k, v]) => {
    const usd = costAtMix(v.recommended, flowgateScaleMix);
    return [
      k,
      {
        currentTokenBudget: v.current,
        recommendedTokenBudget: v.recommended,
        sessionsAtOrBelowCurrent: cdfAt(v.current),
        sessionsAtOrBelowRecommended: cdfAt(v.recommended),
        usdAtFlowGateScaleMix: r6(usd),
        billableEquivalentTokensAtFlowGateScaleMix: Math.round(betFromUsd(usd)),
        sessionsInBand: sessions.filter((s) => s.total > v.current && s.total <= v.recommended).length,
      },
    ];
  })
);

// Proposed work-kind taxonomy + budget recommendations. The cache has NO work-kind
// label, so budgets are anchored to token-size bands and the A-001 observation;
// they are proposals to validate, not measured per-kind averages.
const bandById = (id) => sizeBands.find((b) => b.id === id);
const workKindSpecs = [
  {
    kind: 'analysis_audit',
    label: 'FlowGate analysis/audit (read-only)',
    flowgateComplexity: 'low',
    tokenBudgetTotal: 600_000,
    band: '100k_600k',
    usdSoftCap: 0.1,
    usdHardCap: 0.25,
    anchor: 'A-001 observed 396,164 cumulative tokens (low budget 200k, 3 risk approvals)',
  },
  {
    kind: 'planning_research',
    label: 'Planning/research deliverable',
    flowgateComplexity: 'medium',
    tokenBudgetTotal: 2_000_000,
    band: '600k_2M',
    usdSoftCap: 0.2,
    usdHardCap: 0.5,
    anchor: 'no labeled sessions; budget anchored to the 600k–2M token band',
  },
  {
    kind: 'small_fix',
    label: 'Small fix (localized, tests)',
    flowgateComplexity: 'medium',
    tokenBudgetTotal: 2_000_000,
    band: '600k_2M',
    usdSoftCap: 0.2,
    usdHardCap: 0.5,
    anchor: 'no labeled sessions; budget anchored to the 600k–2M token band',
  },
  {
    kind: 'review_verification',
    label: 'Review/verification',
    flowgateComplexity: 'medium',
    tokenBudgetTotal: 2_000_000,
    band: '600k_2M',
    usdSoftCap: 0.2,
    usdHardCap: 0.5,
    anchor: 'no labeled sessions; budget anchored to the 600k–2M token band',
  },
  {
    kind: 'feature_change',
    label: 'Feature/change (multi-file)',
    flowgateComplexity: 'high',
    tokenBudgetTotal: 6_000_000,
    band: '2M_10M',
    usdSoftCap: 0.5,
    usdHardCap: 1.5,
    anchor: 'no labeled sessions; budget anchored to the 2M–10M token band',
  },
  {
    kind: 'large_build',
    label: 'Large/multi-repo build',
    flowgateComplexity: 'ultra',
    tokenBudgetTotal: 15_000_000,
    band: '10M_100M',
    usdSoftCap: 2.0,
    usdHardCap: 5.0,
    anchor: 'no labeled sessions; budget anchored to the 10M–100M token band',
  },
];
const workKinds = workKindSpecs.map((w) => {
  const b = bandById(w.band);
  const usdAtBudget = costAtMix(w.tokenBudgetTotal, flowgateScaleMix);
  return {
    kind: w.kind,
    label: w.label,
    flowgateComplexity: w.flowgateComplexity,
    tokenBudgetTotal: w.tokenBudgetTotal,
    billableEquivalentTokensAtFlowGateScaleMix: Math.round(betFromUsd(usdAtBudget)),
    usdAtBudgetAtFlowGateScaleMix: r6(usdAtBudget),
    observedBand: {
      id: b.id,
      label: b.label,
      sessions: b.sessions,
      meanUsd: b.meanUsd,
      medianUsd: b.medianUsd,
      p90Usd: b.p90Usd,
      p95Usd: b.p95Usd,
      p99Usd: b.p99Usd,
      maxUsd: b.maxUsd,
    },
    recommendedUsdSoftCap: w.usdSoftCap,
    recommendedUsdHardCap: w.usdHardCap,
    riskTrigger:
      'R-BUDGET (owner approval required) when session-cumulative tokenUsage > tokenBudgetTotal; USD soft cap warns, USD hard cap blocks until owner approval',
    anchor: w.anchor,
    classificationStatus: 'PROPOSED — no work-kind label exists in telemetry; band cost is observed, kind mapping is a hypothesis',
  };
});

// ---------- pricing model scenarios ----------
const tiers = [
  { id: 'base_intelligence', name: 'Personal Advisor', monthlyPriceUsd: 0, maxAgents: 1, trialEligible: false },
  { id: 'small_business_advisor', name: 'Small Business Advisor', monthlyPriceUsd: 49, maxAgents: 4, trialEligible: true },
  { id: 'enterprise_advisor', name: 'Enterprise Advisor', monthlyPriceUsd: 199, maxAgents: 8, trialEligible: true },
  { id: 'developer_intelligence', name: 'Developer Intelligence', monthlyPriceUsd: 79, maxAgents: 4, trialEligible: false },
];
const avgCost = costDist.mean;
const p90Cost = costDist.p90;
const p99Cost = costDist.p99;
const pricingScenarios = {
  costBasis: {
    avgSessionUsd: avgCost,
    p90SessionUsd: p90Cost,
    p99SessionUsd: p99Cost,
    maxSessionUsd: costDist.max,
    avgSessionTokens: totalTokenDist.mean,
  },
  sessionsPerMonth: [20, 100, 500],
  monthlyInferenceCost: {},
  tierMargin: {},
};
for (const spm of pricingScenarios.sessionsPerMonth) {
  pricingScenarios.monthlyInferenceCost[`${spm}_sessions`] = {
    atAvgSessionCostUsd: r6(spm * avgCost),
    atP90SessionCostUsd: r6(spm * p90Cost),
    atP99SessionCostUsd: r6(spm * p99Cost),
  };
}
for (const t of tiers) {
  const rows = {};
  for (const spm of pricingScenarios.sessionsPerMonth) {
    for (const [label, unit] of [['avg', avgCost], ['p90', p90Cost], ['p99', p99Cost]]) {
      const cost = spm * unit;
      rows[`${spm}_sessions_at_${label}`] = {
        inferenceCostUsd: r6(cost),
        grossMarginUsdBeforePlatformCost: r6(t.monthlyPriceUsd - cost),
        grossMarginPctBeforePlatformCost: r6(((t.monthlyPriceUsd - cost) / t.monthlyPriceUsd) * 100),
      };
    }
  }
  const platform = 0; // unknown; margin rows above are before platform cost
  const marginTarget = 0.3;
  const platformAssume = 0.1; // 10% of price hypothesis
  pricingScenarios.tierMargin[t.id] = {
    monthlyPriceUsd: t.monthlyPriceUsd,
    maxAgents: t.maxAgents,
    breakEvenSessionsAtAvgCost: avgCost > 0 ? Math.floor((t.monthlyPriceUsd - platform) / avgCost) : null,
    breakEvenSessionsAtP90Cost: p90Cost > 0 ? Math.floor(t.monthlyPriceUsd / p90Cost) : null,
    allowanceHypothesis: {
      assumptions: { platformCostPctOfPrice: platformAssume, targetGrossMarginPct: marginTarget },
      monthlyInferenceAllowanceUsd: r6(t.monthlyPriceUsd * (1 - platformAssume - marginTarget)),
      note: 'Zero for free tier; free tier is an explicit inference liability unless capped.',
    },
    scenarios: rows,
  };
}
// Boost 24h cap scenarios.
const boost = {
  durationHours: 24,
  observedDaily: {
    usdPerActiveDay: dailySummary.usdPerActiveDay,
    peakDayUsd: peakByCost.usd,
    peakDaySessions: peakByCost.sessions,
    p95ActiveDayUsd: dailySummary.dailyUsdDistributionActiveDaysOnly.p95,
    p99ActiveDayUsd: dailySummary.dailyUsdDistributionActiveDaysOnly.p99,
  },
  proposedCaps: {
    perStream24hUsd: 10,
    small_business_boost: { ceilingAgents: 4, capUsd24hAtFullCeiling: 40 },
    enterprise_boost: { ceilingAgents: 8, capUsd24hAtFullCeiling: 80 },
    note: 'Hypothesis, not observed. Each Boost must still earn execution stage: effective streams = min(boosted ceiling, earned capacity); the 24h cap must be effective_streams × $10, not boosted ceiling × $10. Observed operator peak day was $75.37 (61 sessions), so the $80 Enterprise-Boost cap covers a peak operator-like day while $40 SMB cap is ~2.1× the observed active-day mean of $18.77.',
  },
  workedExample: {
    assumption: '6 sessions per stream per 24h at observed per-session cost; caps at $10/stream/day',
    small_business_boost: {
      streams: 4,
      sessions: 24,
      expectedUsdAtAvgSessionCost: r6(24 * avgCost),
      p90Usd: r6(24 * p90Cost),
      capUsd24h: 40,
      headroomVsAvg: r6(40 / (24 * avgCost)),
      hardStopBindsAtAvgCost: 24 * avgCost > 40,
    },
    enterprise_boost: {
      streams: 8,
      sessions: 48,
      expectedUsdAtAvgSessionCost: r6(48 * avgCost),
      p90Usd: r6(48 * p90Cost),
      capUsd24h: 80,
      headroomVsAvg: r6(80 / (48 * avgCost)),
      hardStopBindsAtAvgCost: 48 * avgCost > 80,
    },
  },
};

// ---------- rewards -> concurrency -> budget ----------
const executionStages = [
  { stage: 1, name: 'Framing & Discovery', earnedConcurrencyCapacity: 1 },
  { stage: 2, name: 'Model & Market Validated', earnedConcurrencyCapacity: 2 },
  { stage: 3, name: 'Acquisition & Feedback Verified', earnedConcurrencyCapacity: 4 },
  { stage: 4, name: 'Earned Scaled Execution', earnedConcurrencyCapacity: 8 },
];
const concurrencyMatrix = [];
for (const t of tiers) {
  for (const st of executionStages) {
    const effective = Math.min(t.maxAgents, st.earnedConcurrencyCapacity);
    concurrencyMatrix.push({
      tier: t.id,
      tierMaxAgents: t.maxAgents,
      earnedStage: st.stage,
      readinessAllowedAgents: st.earnedConcurrencyCapacity,
      effectiveConcurrencyLimit: effective,
      ceilingConstrained: st.earnedConcurrencyCapacity > t.maxAgents,
    });
  }
}
const perStreamBudget = {
  assumptions: [
    'Per-stream soft USD budget/day = observed active-day mean USD / observed mean concurrent streams, rounded up.',
    'Observed mean concurrent streams is unknown; we use 1 stream = one active session at a time as the unit and scale by effective concurrency.',
    'Token budget per stream/day uses observed active-day mean tokens / 8 (Enterprise ceiling) rounded up.',
  ],
  usdSoftPerStreamPerDay: 10,
  usdHardPerStreamPerDay: 25,
  tokenSoftPerStreamPerDay: 250_000_000,
  tokenHardPerStreamPerDay: 500_000_000,
};
const tierBudgetEnvelope = tiers.map((t) => {
  const effMax = t.maxAgents;
  return {
    tier: t.id,
    monthlyPriceUsd: t.monthlyPriceUsd,
    ceilingAgents: effMax,
    dailyUsdCeilingAtSoftPerStream: r6(effMax * perStreamBudget.usdSoftPerStreamPerDay),
    dailyUsdCeilingAtHardPerStream: r6(effMax * perStreamBudget.usdHardPerStreamPerDay),
    monthlyUsdCeilingAtSoftPerStream_x30_44: r6(effMax * perStreamBudget.usdSoftPerStreamPerDay * 30.44),
    dailyTokenCeilingAtSoftPerStream: effMax * perStreamBudget.tokenSoftPerStreamPerDay,
    breakEvenSessionsAtAvgCostPerStreamPerDay: (perStreamBudget.usdSoftPerStreamPerDay / avgCost).toFixed(1),
  };
});

// ---------- recommended cost/pricing model (hypotheses, explicitly parameterised) ----------
const MODEL = {
  platformCostPctOfPrice: 0.1,
  targetGrossMarginPct: 0.3,
  includedAllowancePctOfPrice: 0.6,
  overageMarkupOnCost: 1.3,
  hardStopMultipleOfAllowance: 2.0,
  freeTierMonthlyCapUsd: 5.0,
};
function allowanceScenario(t, sessionsPerMonth, unitCost) {
  const inference = sessionsPerMonth * unitCost;
  const isFree = t.monthlyPriceUsd === 0;
  const allowance = isFree ? 0 : t.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice;
  const hardStop = isFree ? MODEL.freeTierMonthlyCapUsd : allowance * MODEL.hardStopMultipleOfAllowance;
  const hardStopBinding = inference > hardStop;
  const cappedInference = hardStopBinding ? hardStop : inference;
  const overageCost = isFree ? 0 : Math.max(0, cappedInference - allowance);
  const overageBilled = overageCost * MODEL.overageMarkupOnCost;
  const revenue = t.monthlyPriceUsd + overageBilled;
  const platformCost = t.monthlyPriceUsd * MODEL.platformCostPctOfPrice;
  const margin = revenue - cappedInference - platformCost;
  return {
    tier: t.id,
    sessionsPerMonth,
    unitCostBasis: unitCost === avgCost ? 'avg_session' : unitCost === p90Cost ? 'p90_session' : 'p99_session',
    inferenceCostAtListRatesUsd: r6(inference),
    freeTier: isFree,
    includedAllowanceUsd: r6(allowance),
    hardStopUsd: r6(hardStop),
    hardStopBinds: hardStopBinding,
    cappedInferenceUsd: r6(cappedInference),
    overageCostUsd: r6(overageCost),
    overageBilledToCustomerUsd: r6(overageBilled),
    revenueUsd: r6(revenue),
    platformCostUsd: r6(platformCost),
    grossMarginUsd: r6(margin),
    grossMarginPct: revenue > 0 ? r6((margin / revenue) * 100) : null,
  };
}
const recommendedTiers = tiers.map((t) => {
  const allowance = t.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice;
  const hardStop = allowance * MODEL.hardStopMultipleOfAllowance;
  const freeCap = t.monthlyPriceUsd === 0 ? MODEL.freeTierMonthlyCapUsd : null;
  const effectiveCap = freeCap !== null ? freeCap : hardStop;
  return {
    tier: t.id,
    name: t.name,
    monthlyPriceUsd: t.monthlyPriceUsd,
    maxAgents: t.maxAgents,
    includedInferenceAllowanceUsd: freeCap !== null ? 0 : r6(allowance),
    freeTierHardCapUsd: freeCap,
    hardStopUsd: r6(effectiveCap),
    avgSessionsWithinAllowance: freeCap !== null ? r6(freeCap / avgCost) : r6(allowance / avgCost),
    p90SessionsWithinAllowance: freeCap !== null ? r6(freeCap / p90Cost) : r6(allowance / p90Cost),
    avgSessionsAtHardStop: r6(effectiveCap / avgCost),
    p90SessionsAtHardStop: r6(effectiveCap / p90Cost),
    breakEvenSessionsAtAvgCost: avgCost > 0 ? r6(t.monthlyPriceUsd / avgCost) : 0,
    breakEvenSessionsAtP90Cost: p90Cost > 0 ? r6(t.monthlyPriceUsd / p90Cost) : 0,
  };
});
const recommendedWorkedExamples = [];
for (const t of tiers) {
  for (const spm of [20, 100, 500]) {
    recommendedWorkedExamples.push(allowanceScenario(t, spm, avgCost));
    recommendedWorkedExamples.push(allowanceScenario(t, spm, p90Cost));
  }
}
const enterpriseTier = tiers.find((t) => t.id === 'enterprise_advisor');
const operatorMonthly = monthlyEquivalent.per30_44DayMonthUsd;
const operatorRunRate = {
  observedMonthlyEquivalentUsd: operatorMonthly,
  observedSessionsPerMonth: monthlyEquivalent.sessionCountPer30_44DayMonth,
  enterpriseIncludedAllowanceUsd: r6(enterpriseTier.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice),
  enterpriseHardStopUsd: r6(enterpriseTier.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice * MODEL.hardStopMultipleOfAllowance),
  enterpriseAllowanceCoversAvgSessions: r6((enterpriseTier.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice) / avgCost),
  observedIntensityVsEnterpriseAllowanceRatio: r6(operatorMonthly / (enterpriseTier.monthlyPriceUsd * MODEL.includedAllowancePctOfPrice)),
  costBasedListPriceAt30PctMarginAnd10PctPlatform: r6(operatorMonthly / (1 - MODEL.platformCostPctOfPrice - MODEL.targetGrossMarginPct)),
  currentEnterprisePriceAsPctOfCostBasedPrice: r6((enterpriseTier.monthlyPriceUsd / (operatorMonthly / (1 - MODEL.platformCostPctOfPrice - MODEL.targetGrossMarginPct))) * 100),
  note: 'The observed run-rate is the operator/agent-swarm build telemetry, not a paying-customer profile. If the owner wanted an Enterprise subscription to include this intensity, the cost-based list price at 30% margin and 10% platform cost is ≈ $753/month, not $199.',
};
const boostCaps = {
  perStream24hUsd: 10,
  formula: 'boost_24h_cap = min(boosted ceiling, earned execution-stage capacity) × $10 per stream',
  matrix: [],
  repeatedDailyExposure30_44d: {
    small_business_boost_full: r6(40 * 30.44),
    enterprise_boost_full: r6(80 * 30.44),
    note: 'Current template code allows a new Boost after the previous one expires (alreadyBoostedOrActive only checks active|converted), so unlimited sequential free Boosts would create unbounded liability. Recommend at most one Boost per tier per 30 days or a paid Boost.',
  },
};
for (const t of tiers.filter((x) => x.trialEligible)) {
  for (const st of executionStages) {
    const effective = Math.min(t.maxAgents, st.earnedConcurrencyCapacity);
    boostCaps.matrix.push({
      boostProduct: t.id,
      proposedMonthlyPriceAfterBoostUsd: t.monthlyPriceUsd,
      boostedCeilingAgents: t.maxAgents,
      earnedStage: st.stage,
      earnedCapacity: st.earnedConcurrencyCapacity,
      effectiveStreamsDuringBoost: effective,
      capUsd24h: effective * 10,
    });
  }
}
const observedMonthlyTokens = all.total * (30.44 / calendarDays);
const perStreamDerivation = {
  observedMonthlyEquivalentUsd: operatorMonthly,
  observedMonthlyEquivalentTokens: Math.round(observedMonthlyTokens),
  observedActiveDayUsd: dailySummary.usdPerActiveDay,
  observedActiveDayTokens: dailySummary.tokensPerActiveDay,
  divideBy8Streams: {
    usdPerStreamPerMonth: r6(operatorMonthly / 8),
    tokensPerStreamPerMonth: Math.round(observedMonthlyTokens / 8),
    usdPerStreamPerActiveDay: r6(dailySummary.usdPerActiveDay / 8),
    tokensPerStreamPerActiveDay: Math.round(dailySummary.tokensPerActiveDay / 8),
  },
  rounding: 'soft = round up of observed/8; hard = 2× soft for monthly and tokens; daily USD soft $10 (4.3× observed/8 active-day mean $2.35), daily USD hard $25',
};
const streamBudgets = {
  perStream: {
    monthlySoftUsd: 60,
    monthlyHardUsd: 120,
    dailySoftUsd: 10,
    dailyHardUsd: 25,
    monthlyTokenSoft: 6_000_000_000,
    monthlyTokenHard: 12_000_000_000,
    dailyTokenSoft: 250_000_000,
    dailyTokenHard: 500_000_000,
  },
  freeTierOverride: {
    monthlyHardUsd: MODEL.freeTierMonthlyCapUsd,
    dailyHardUsd: 1,
    monthlyTokenHard: 250_000_000,
    dailyTokenHard: 50_000_000,
    note: 'Free tier has no earned allowance; without a hard cap, every free session is pure inference liability (avg $0.38, p99 $5.82, max $20.08 per session observed).',
  },
  derivation: perStreamDerivation,
};
const tierEnvelopes = tiers.map((t) => {
  const base = {
    tier: t.id,
    monthlyPriceUsd: t.monthlyPriceUsd,
    ceilingAgents: t.maxAgents,
    expectedMonthlyInferenceAtAvgCost_20sessions: r6(20 * avgCost),
    expectedMonthlyInferenceAtAvgCost_100sessions: r6(100 * avgCost),
    expectedMonthlyInferenceAtAvgCost_500sessions: r6(500 * avgCost),
    monthlyCostCeilingSoftUsd: t.monthlyPriceUsd === 0 ? r6(MODEL.freeTierMonthlyCapUsd) : t.maxAgents * 60,
    monthlyCostCeilingHardUsd: t.monthlyPriceUsd === 0 ? r6(MODEL.freeTierMonthlyCapUsd) : t.maxAgents * 120,
    dailyCostCeilingSoftUsd: t.monthlyPriceUsd === 0 ? 1 : t.maxAgents * 10,
    dailyCostCeilingHardUsd: t.monthlyPriceUsd === 0 ? 1 : t.maxAgents * 25,
    monthlyTokenCeilingSoft: t.monthlyPriceUsd === 0 ? 250_000_000 : t.maxAgents * 6_000_000_000,
    monthlyTokenCeilingHard: t.monthlyPriceUsd === 0 ? 250_000_000 : t.maxAgents * 12_000_000_000,
    dailyTokenCeilingSoft: t.monthlyPriceUsd === 0 ? 50_000_000 : t.maxAgents * 250_000_000,
    dailyTokenCeilingHard: t.monthlyPriceUsd === 0 ? 50_000_000 : t.maxAgents * 500_000_000,
  };
  base.notes = t.monthlyPriceUsd === 0
    ? 'Free tier overridden to $5/month hard cap; no Boost.'
    : `Ceiling = ${t.maxAgents} streams × per-stream budget; this is a worst-case liability bound, not expected usage. Expected cost at 100 avg sessions is $${r6(100 * avgCost)}, far below the ceiling.`;
  return base;
});
const recommendedModel = {
  status: 'HYPOTHESIS / PROPOSAL — parameters are explicit assumptions, not measured facts',
  parameters: MODEL,
  formulas: {
    monthlyPrice: 'MonthlyPrice = expected_inference_cost + platform_cost + margin',
    expectedInferenceCost: 'sessions_per_month × E[cost_per_session | intensity]',
    includedAllowance: 'allowance = monthly_price × (1 − platform_cost_share − target_margin) = 0.60 × price',
    overage: 'overage_billed = max(0, min(inference, 2×allowance) − allowance) × 1.30; beyond 2× allowance usage is hard-stopped',
    freeTier: 'free tier hard cap = $5/month; no Boost',
    effectiveConcurrency: 'effective_concurrency = min(tier.maxAgents, earnedConcurrencyCapacity)',
    monthlyCostCeiling: 'effective_concurrency × per-stream monthly budget',
    boostCap: 'boost_24h_cap = min(boosted ceiling, earned capacity) × $10 per stream',
    breakEvenSessions: 'monthly_price / avg_session_cost',
  },
  tiers: recommendedTiers,
  workedExamples: recommendedWorkedExamples,
  operatorRunRate,
  boostCaps,
  streamBudgets,
  tierEnvelopes,
};

// ---------- workspace / labels ----------
const cwdCounts = Object.values(cwdBuckets).sort((a, b) => b - a);
const thisWorkspace = cwdBuckets['ai-os-desktop-2027'] || 0;
const labels = {
  workKindFieldPresent: false,
  taskIdFieldPresent: false,
  projectIdFieldPresent: false,
  outcomeFieldPresent: false,
  note: 'Projection rows inspected contain no work-kind, task/change id, project/container/agent id or outcome field. Only cwd, agentPreset, model, turns/steps and token buckets exist.',
  distinctCwd: Object.keys(cwdBuckets).length,
  cwdMissing: cwdMissing,
  topCwdSharePct: cwdCounts[0] !== undefined ? r6((cwdCounts[0] / n) * 100) : null,
  thisWorkspaceSessions: thisWorkspace,
  thisWorkspaceSharePct: r6((thisWorkspace / n) * 100),
  agentPresetCounts: Object.fromEntries(Object.entries(presetCounts).sort((a, b) => b[1] - a[1])),
};

// ---------- reconciliation ----------
const t0 = Date.parse(BASELINE.generatedAt);
const late = sessions.filter((s) => s.createdAt !== null && s.createdAt > t0);
const lateT = bucketTotals(late);
const beforeOrAt = sessions.filter((s) => s.createdAt !== null && s.createdAt <= t0);
const beforeT = bucketTotals(beforeOrAt);
const delta = {
  input: all.u - BASELINE.tokens.inputTokens,
  output: all.o - BASELINE.tokens.outputTokens,
  cacheRead: all.r - BASELINE.tokens.cacheReadTokens,
  cacheWrite: all.w - BASELINE.tokens.cacheWriteTokens,
  total: all.total - (BASELINE.tokens.inputTokens + BASELINE.tokens.outputTokens + BASELINE.tokens.cacheReadTokens + BASELINE.tokens.cacheWriteTokens),
  usd: r6(all.cost - BASELINE.actualUsd),
  sessions: n - BASELINE.sessions,
};
const growthOfPreExisting = {
  input: delta.input - lateT.u,
  output: delta.output - lateT.o,
  cacheRead: delta.cacheRead - lateT.r,
  cacheWrite: delta.cacheWrite - lateT.w,
  total:
    delta.total -
    (lateT.u + lateT.o + lateT.r + lateT.w),
  usd: r6(delta.usd - lateT.cost),
};
const reconciliation = {
  baseline: BASELINE,
  live: {
    generatedAt: startedAt,
    jsonFiles: jsonFiles.length,
    zeroUsageSessionsExcluded: jsonFiles.length - n,
    sessionsCounted: n,
    totals: { ...total, usd: r6(all.cost) },
  },
  deltaLiveMinusBaseline: delta,
  lateSessionsCreatedAfterBaseline: {
    count: late.length,
    tokens: { input: lateT.u, output: lateT.o, cacheRead: lateT.r, cacheWrite: lateT.w, total: lateT.u + lateT.o + lateT.r + lateT.w },
    usd: r6(lateT.cost),
  },
  preExistingSessionsAtOrBeforeBaseline: {
    count: beforeOrAt.length,
    tokens: { input: beforeT.u, output: beforeT.o, cacheRead: beforeT.r, cacheWrite: beforeT.w, total: beforeT.u + beforeT.o + beforeT.r + beforeT.w },
    usd: r6(beforeT.cost),
  },
  inferredInFlightGrowthOfPreExistingSessions: {
    ...growthOfPreExisting,
    note: 'Residual = (live − baseline) − (new sessions created after baseline). It is growth of sessions that already existed at the snapshot instant; the cache stores only current totals, so this is inferred, not per-session measured.',
  },
  countReconciliation: {
    baselineScannedCacheEntries: BASELINE.scannedCacheEntries,
    baselineZeroUsageExcluded: BASELINE.scannedCacheEntries - BASELINE.sessions,
    liveJsonFiles: jsonFiles.length,
    liveTmpFilesExcluded: tmpFiles.length,
    liveZeroUsageExcluded: jsonFiles.length - n,
    liveNonZeroSessions: n,
    lateNonZeroSessions: late.length,
    check: `${BASELINE.sessions} baseline + ${late.length} late − 0 = ${BASELINE.sessions + late.length} (live counted ${n})`,
  },
  notes: [
    'Live cache is a moving target: our own audit sessions are in the cache and grow while scanning.',
    'pm_token_usage calls at 05:09:15Z and 05:11:46Z already differed (2403 vs 2404 sessions, $919.6582365 vs $919.8055670); that is live growth, not disagreement.',
    'Baseline `inputTokens` maps to uncachedInputTokens; `totalTokens` = input + output + cacheRead + cacheWrite.',
  ],
};

// ---------- data quality ----------
const dataQuality = {
  cacheDir: CACHE_DIR,
  scannedAt: startedAt,
  cacheFilesTotal: allFiles.length,
  jsonFiles: jsonFiles.length,
  tmpFilesExcluded: tmpFiles.length,
  parseFailures: parseFailures.length,
  missingTotalsOrRecord: missingTotals,
  missingCreatedAt,
  zeroUsageSessions: jsonFiles.length - n,
  zeroUsageModels,
  zeroUsageBlankBreakdown: zeroUsageReasons,
  countedSessions: n,
  tokenUsageVersions: versions,
  dateRange: { firstDay, lastDay, calendarDays, activeDays },
  extractionTrap:
    'tokenMeasurement.val.usage (and .anchor.usage) is only the last step/context usage; cumulative usage lives in tokenUsage.val.totals. Using tokenMeasurement undercounts catastrophically (naive parse ≈ 614M raw tokens ≈ $13.74 vs 73.6B ≈ $919.8).',
};
const trapTotal = trap.input + trap.output + trap.cacheRead + trap.cacheWrite;
const trapUsd = costUsd({ u: trap.input, o: trap.output, r: trap.cacheRead, w: trap.cacheWrite });
dataQuality.extractionTrapCheck = {
  filesWithTokenMeasurement: trap.filesWithTokenMeasurement,
  stepsWithUsage: trap.stepsWithUsage,
  naiveSum: {
    input: trap.input,
    output: trap.output,
    cacheRead: trap.cacheRead,
    cacheWrite: trap.cacheWrite,
    total: trapTotal,
    usdAtDeepSeekFlashRates: r6(trapUsd),
  },
  ratioNaiveToCorrectTotalTokens: r6(trapTotal / all.total),
  ratioNaiveToCorrectUsd: r6(trapUsd / all.cost),
  note: 'Summing the last-step usage across the sessions that carry it yields ~614.3M tokens / ~$13.74, i.e. 0.83% of the true ~73.65B tokens and 1.49% of the true ~$920. Any parser that reads tokenMeasurement instead of tokenUsage under-reports tokens by ~120× and cost by ~67×.',
};

const out = {
  schema: 'budget-audit/analysis-output@1',
  generatedAt: startedAt,
  rates: RATES,
  methodology: {
    unit: 'session (one projection-cache JSON entry with non-zero cumulative usage)',
    tokenTotal: 'uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens',
    costFormula: 'USD = (input*0.30 + output*1.20 + cacheRead*0.006 + cacheWrite*0.30)/1e6',
    billableEquivalentTokens: 'BET = input + 4*output + 0.02*cacheRead + 1*cacheWrite = USD / (0.30/1e6)',
    percentile: 'nearest-rank on ascending values: sorted[ceil(q*n)-1]',
    dayAttribution: 'UTC day of identity.createdAt (session start), not per-request time',
    costBasis: 'all models priced at DeepSeek V4.1 Flash peak list rates; non-DeepSeek models are approximated, not their real price',
    noSessionContent: 'only numeric aggregates and model/preset labels are emitted; titles, prompts, messages, ids and raw cwd are never printed',
  },
  dataQuality,
  reconciliation,
  totals: {
    sessions: n,
    ...total,
    tokenDistributionPerSession: totalTokenDist,
    costDistributionPerSessionUsd: costDist,
  },
  concentration,
  heavySessionThresholds: heavyThresholds,
  topSessionsByCost: topSessions,
  modelMix,
  nonDeepSeekShare: {
    sessions: nonDeepSeekTokens >= 0 ? sum(Object.entries(byModel).filter(([k]) => !k.startsWith('deepseek')).map(([, b]) => b.sessions)) : null,
    tokens: nonDeepSeekTokens,
    tokenSharePct: r6((nonDeepSeekTokens / all.total) * 100),
    usdAtDeepSeekFlashRates: r6(nonDeepSeekCost),
    costSharePct: r6((nonDeepSeekCost / all.cost) * 100),
    caveat: 'Real provider invoices for mai-code-2, gemini-4-hydrogen, anthropic models are not available; this is the DeepSeek-rate approximation.',
  },
  dailySummary,
  daily,
  monthly,
  monthlyEquivalent,
  sizeBands,
  flowgateScaleMix,
  agenticMix,
  overallMix,
  flowgate: {
    currentBudgets,
    budgetMappingCurrent,
    workKinds,
    a001,
    budgetMappingRecommended,
  },
  pricing: {
    costBasis: pricingScenarios.costBasis,
    sessionsPerMonth: pricingScenarios.sessionsPerMonth,
    monthlyInferenceCost: pricingScenarios.monthlyInferenceCost,
    tiers: tiers.map((t) => ({ ...t, ...pricingScenarios.tierMargin[t.id] })),
    boost,
    executionStages,
    concurrencyMatrix,
    perStreamBudget,
    tierBudgetEnvelope,
    recommendedModel,
    formula: {
      monthlyPrice: 'MonthlyPrice = expected_inference_cost + platform_cost + margin',
      expectedInferenceCost: 'sessions_per_month × E[cost_per_session | intensity]',
      allowance: 'monthly_inference_allowance = monthly_price × (1 − platform_cost_share − target_margin)',
      concurrency: 'effective_concurrency = min(tier.maxAgents, earnedConcurrencyCapacity)',
      monthlyCostCeiling: 'tier ceiling × per-stream monthly budget (or active_days × per-stream daily budget)',
      boostCostCap: 'boost_24h_cap = min(boosted_ceiling, earnedCapacity) × per-stream daily budget',
      breakEvenSessions: 'monthly_price / avg_session_cost',
    },
    notes: [
      'All prices are USD list values from template/server/governanceService.ts DEFAULT_PRICES (lines 94–99) and catalog maxAgents (357/401/451/501).',
      'Platform cost (hosting, storage, egress, payments, support) is not measured anywhere; margin rows are before platform cost.',
      'Observed cost is the owner/operator build telemetry, not a paying-customer mix.',
    ],
  },
  labels,
  unknownFieldsRequired: [
    'work_kind (enum: analysis/audit, planning/research, small_fix, feature/change, large_build, review/verification, other)',
    'task_id / FlowGate change_id (ties usage to a governed work item)',
    'project_id, container_id, agent_id / worker stream id, session_id (per-agent and per-tenant billing)',
    'model per request (not just lastUsed), provider, pricing version',
    'per-request usage rows with timestamp and all four token buckets (input, output, cacheRead, cacheWrite), optionally reasoning tokens',
    'outcome (accepted, rework, rejected, abandoned) and retry count',
    'tier, Boost/trial id, concurrency ceiling, earned execution stage, budget outcome (within/exceeded/approved)',
    'invoice-verified cost per provider/model; off-peak vs peak flag',
  ],
};

const text = JSON.stringify(out, null, 2);
if (OUT) {
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, text + '\n', 'utf8');
  console.error(`wrote ${OUT} (${text.length} bytes, ${out.generatedAt})`);
} else {
  process.stdout.write(text + '\n');
}
