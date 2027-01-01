#!/usr/bin/env node
/**
 * Telemetry → budget decision artifact (FR-6.7).
 *
 * Reads ONLY the session telemetry of another DSH desktop install
 * (`<home>/sessions/**\/session.v4.jsonl.zstd`) and never copies prompts,
 * tool output, credentials, or raw session rows into the artifact. Only
 * aggregate token counts, tier coverage, and pricing checks are written.
 *
 * Usage:
 *   node scripts/telemetry-budget.mjs --home C:/Users/<you>/.dsh
 *   node scripts/telemetry-budget.mjs --home <dsh-home> --since-days 30 \
 *     --billing-dir <dir-with-cost-*.csv-and-amount-*.csv>
 *
 * Exit code 0 when the decision artifact passes its checks, 1 otherwise.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])

/** The owner-supplied current tier table implies this rate. */
export const TABLE_IMPLIED_USD_PER_MILLION_TOKENS = 0.0431

/** Owner-selected USD-guard rate: observed Harness-billed blended rate (Dec 2-31 export). */
export const CALIBRATED_USD_PER_MILLION_TOKENS = 0.009662

/** Pinned DSH sources the owner uses for containers; recorded in the decision artifact. */
export const PINNED_SOURCES = {
  docs: 'https://github.com/deepseek-ai/deepseek-harness/tree/master/docs',
  repo: 'https://github.com/deepseek-ai/deepseek-harness/',
  telemetry: 'https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/telemetry',
  readme: 'https://github.com/deepseek-ai/deepseek-harness/blob/master/README.md',
  subsystems: 'https://github.com/deepseek-ai/deepseek-harness/tree/master/docs/subsystems',
  devDocs: 'https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/development.md',
  telemetryNotes: {
    packagesTelemetryReadme:
      'https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/telemetry/README.md',
    otelSubsystem: 'https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/otel.md',
    productTelemetrySubsystem:
      'https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/product-telemetry.md',
  },
}

/** Current budget table supplied by the owner (tokens, inference cost, gross margin). */
export const CURRENT_PRICING = [
  { tier: 'low', tokens: 200_000, inferenceCostUsd: 0.0086, grossMarginPct: 99.97 },
  { tier: 'medium', tokens: 600_000, inferenceCostUsd: 0.0259, grossMarginPct: 99.9 },
  { tier: 'high', tokens: 1_200_000, inferenceCostUsd: 0.0517, grossMarginPct: 99.79 },
  { tier: 'ultra', tokens: 2_000_000, inferenceCostUsd: 0.0862, grossMarginPct: 99.66 },
]

/** Proposed tiers (owner decision input). */
export const PROPOSED_TIERS = {
  low: 600_000,
  medium: 2_000_000,
  high: 6_000_000,
  ultra: 15_000_000,
}

/** USD budgets configured for the USD guard in src/core/store/config.ts. */
export const CONFIGURED_USD_BUDGETS = {
  low: 0.0058,
  medium: 0.0193,
  high: 0.058,
  ultra: 0.1449,
}

const COMPLEXITIES = ['low', 'medium', 'high', 'ultra']

export function quantile(sorted, q) {
  if (sorted.length === 0) return null
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  const next = sorted[Math.min(base + 1, sorted.length - 1)]
  return Math.round(sorted[base] + (next - sorted[base]) * rest)
}

export function summarizeTokens(values) {
  const sorted = [...values].filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  const sum = sorted.reduce((acc, v) => acc + v, 0)
  return {
    sessionsWithUsage: sorted.length,
    totalTokens: sum,
    meanTokens: sorted.length === 0 ? null : Math.round(sum / sorted.length),
    minTokens: sorted.length === 0 ? null : sorted[0],
    quantiles: {
      p50: quantile(sorted, 0.5),
      p75: quantile(sorted, 0.75),
      p90: quantile(sorted, 0.9),
      p95: quantile(sorted, 0.95),
      p99: quantile(sorted, 0.99),
      max: sorted.length === 0 ? null : sorted[sorted.length - 1],
    },
  }
}

export function coverage(values, budgets) {
  const total = values.length
  const rows = []
  let cumulative = 0
  for (const tier of COMPLEXITIES) {
    const budget = budgets[tier]
    const within = values.filter((v) => v > 0 && v <= budget).length
    cumulative = within
    rows.push({
      tier,
      budget,
      sessionsWithin: within,
      percentOfSessionsWithUsage: total === 0 ? null : Number(((within / total) * 100).toFixed(2)),
      withinOneTierFromTop: cumulative,
    })
  }
  return {
    rows,
    overTopTier: values.filter((v) => v > 0 && v > budgets.ultra).length,
  }
}

/** Validate the owner pricing table and derive the proposed tier USD budgets. */
export function validatePricing() {
  const implied = CURRENT_PRICING.map((row) => ({
    tier: row.tier,
    tokens: row.tokens,
    inferenceCostUsd: row.inferenceCostUsd,
    grossMarginPct: row.grossMarginPct,
    impliedUsdPerMillionTokens: Number(((row.inferenceCostUsd / row.tokens) * 1_000_000).toFixed(6)),
  }))
  const deviations = implied.map(
    (row) =>
      Math.abs(row.impliedUsdPerMillionTokens - TABLE_IMPLIED_USD_PER_MILLION_TOKENS) /
      TABLE_IMPLIED_USD_PER_MILLION_TOKENS,
  )
  const maxDeviationPct = Number((Math.max(...deviations) * 100).toFixed(3))
  const proposed = COMPLEXITIES.map((tier) => {
    const tokens = PROPOSED_TIERS[tier]
    const computed = Number(((tokens / 1_000_000) * CALIBRATED_USD_PER_MILLION_TOKENS).toFixed(4))
    const configured = CONFIGURED_USD_BUDGETS[tier]
    return {
      tier,
      tokens,
      tokenBudget: tokens,
      inferenceCostUsd: computed,
      configuredUsdBudget: configured,
      usdBudgetMatchesTable: Math.abs(computed - configured) <= 0.0001,
      notes:
        'Raw-token work-volume tier; USD budget is the billable-equivalent guard at the telemetry-calibrated rate. Gross margin is a pricing-policy input and is not derived from token counts.',
    }
  })
  return {
    calibratedUsdPerMillionTokens: CALIBRATED_USD_PER_MILLION_TOKENS,
    ownerTableImpliedUsdPerMillionTokens: TABLE_IMPLIED_USD_PER_MILLION_TOKENS,
    currentTiers: implied,
    consistency: {
      tolerancePct: 5,
      maxDeviationPct,
      passed: maxDeviationPct <= 5,
      note: 'Each current tier implies USD per 1M raw tokens; all tiers must agree within tolerance for a single-rate USD guard.',
    },
    proposedTiers: proposed,
    proposedUsdBudgetsMatchConfig: proposed.every((row) => row.usdBudgetMatchesTable),
    grossMarginNote:
      'Gross margin cannot be recomputed from token telemetry alone; it depends on the charged price. The table records the owner-supplied margins for the current tiers.',
  }
}

function findFiles(dir, matcher) {
  const out = []
  if (!fs.existsSync(dir)) return out
  const stack = [dir]
  while (stack.length > 0) {
    const current = stack.pop()
    let entries
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) stack.push(full)
      else if (entry.isFile() && matcher(entry.name)) out.push(full)
    }
  }
  return out
}

/**
 * Yield decompressed buffers for each zstd frame in a session log. DSH appends
 * one zstd frame per record batch, so zlib's single-frame sync API is applied
 * frame-by-frame. A false magic inside payload is tolerated by extending the
 * slice until decompression succeeds.
 */
export function* decompressedFrames(buffer) {
  const positions = []
  let idx = 0
  while ((idx = buffer.indexOf(ZSTD_MAGIC, idx)) !== -1) {
    positions.push(idx)
    idx += 4
  }
  let p = 0
  while (p < positions.length) {
    let endIndex = p + 1
    let yielded = false
    while (endIndex <= positions.length) {
      const start = positions[p]
      const end = endIndex < positions.length ? positions[endIndex] : buffer.length
      try {
        yield zlib.zstdDecompressSync(buffer.subarray(start, end))
        yielded = true
        p = endIndex
        break
      } catch {
        endIndex += 1
      }
    }
    if (!yielded) break
  }
}

function usageOf(value) {
  if (value === null || typeof value !== 'object') return null
  const record = value
  const num = (key) => (typeof record[key] === 'number' && Number.isFinite(record[key]) && record[key] >= 0 ? record[key] : 0)
  const hasAny = ['uncachedInputTokens', 'inputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'totalTokens'].some(
    (key) => typeof record[key] === 'number' && Number.isFinite(record[key]) && record[key] >= 0,
  )
  if (!hasAny) return null
  const input = num('uncachedInputTokens') + num('inputTokens')
  return {
    uncachedInputTokens: input,
    outputTokens: num('outputTokens'),
    cacheReadTokens: num('cacheReadTokens'),
    cacheWriteTokens: num('cacheWriteTokens'),
    totalTokens: num('totalTokens') || input + num('outputTokens') + num('cacheReadTokens') + num('cacheWriteTokens'),
  }
}

/** Scan one session log into aggregate token usage (no raw content is returned). */
export function scanSessionFile(file) {
  const buffer = fs.readFileSync(file)
  const seenSeq = new Set()
  let totalTokens = 0
  let turns = 0
  let malformedFrames = 0
  let flowgateMarked = false
  const byComponent = { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  for (const frame of decompressedFrames(buffer)) {
    let text
    try {
      text = frame.toString('utf8')
    } catch {
      malformedFrames += 1
      continue
    }
    if (text.includes('plugin:dsh-flowgate')) flowgateMarked = true
    if (!text.includes('"assistant/message"') || !text.includes('"usage"')) continue
    for (const line of text.split(/\r?\n/)) {
      if (!line.includes('"assistant/message"') || !line.includes('"usage"')) continue
      let event
      try {
        event = JSON.parse(line)
      } catch {
        continue
      }
      if (event.type !== 'assistant/message') continue
      const usage = usageOf(event.data?.usage)
      if (!usage) continue
      const key = typeof event.seq === 'number' ? `seq:${event.seq}` : null
      if (key !== null) {
        if (seenSeq.has(key)) continue
        seenSeq.add(key)
      }
      totalTokens += usage.totalTokens
      byComponent.uncachedInputTokens += usage.uncachedInputTokens
      byComponent.outputTokens += usage.outputTokens
      byComponent.cacheReadTokens += usage.cacheReadTokens
      byComponent.cacheWriteTokens += usage.cacheWriteTokens
      turns += 1
    }
  }
  return { totalTokens, turns, flowgateMarked, malformedFrames, byComponent, bytes: buffer.length }
}

export function scanInstall(home, options = {}) {
  const sessionsDir = path.join(home, 'sessions')
  const sinceDays = options.sinceDays ?? 7
  const cutoff = sinceDays > 0 ? Date.now() - sinceDays * 24 * 60 * 60 * 1000 : 0
  const maxFiles = options.maxFiles ?? 2000
  let candidates = findFiles(sessionsDir, (name) => name === 'session.v4.jsonl.zstd')
  const totalFound = candidates.length
  if (cutoff > 0) {
    candidates = candidates.filter((file) => {
      try {
        return fs.statSync(file).mtimeMs >= cutoff
      } catch {
        return false
      }
    })
  }
  candidates.sort((a, b) => {
    try {
      return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs
    } catch {
      return 0
    }
  })
  const selected = candidates.slice(0, maxFiles)
  const sessions = []
  let bytesScanned = 0
  let malformedFrames = 0
  let errors = 0
  for (const file of selected) {
    try {
      const result = scanSessionFile(file)
      bytesScanned += result.bytes
      malformedFrames += result.malformedFrames
      sessions.push({ file, ...result })
    } catch {
      errors += 1
    }
  }
  const tokenTotals = sessions.map((s) => s.totalTokens)
  const flowgateTotals = sessions.filter((s) => s.flowgateMarked).map((s) => s.totalTokens)
  return {
    home,
    sessionsDir,
    sinceDays,
    maxFiles,
    totalSessionFilesFound: totalFound,
    sessionFilesInWindow: candidates.length,
    sessionFilesScanned: sessions.length,
    sessionFilesSkippedByLimit: Math.max(0, candidates.length - selected.length),
    bytesScanned,
    errors,
    malformedFrames,
    sessionsWithUsage: sessions.filter((s) => s.totalTokens > 0).length,
    flowgateMarkedSessions: sessions.filter((s) => s.flowgateMarked).length,
    totalAssistantTurns: sessions.reduce((acc, s) => acc + s.turns, 0),
    byComponent: sessions.reduce(
      (acc, s) => {
        for (const key of Object.keys(acc)) acc[key] += s.byComponent[key]
        return acc
      },
      { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    ),
    allSessions: summarizeTokens(tokenTotals),
    flowgateMarked: summarizeTokens(flowgateTotals),
    tokensBySession: tokenTotals.filter((v) => v > 0),
    flowgateTokensBySession: flowgateTotals.filter((v) => v > 0),
    coverage: {
      current: coverage(tokenTotals, Object.fromEntries(CURRENT_PRICING.map((row) => [row.tier, row.tokens]))),
      proposed: coverage(tokenTotals, PROPOSED_TIERS),
    },
  }
}

/** Combine multiple installs (e.g. Windows desktop + WSL Ubuntu) into one summary. */
export function combineScans(scans) {
  if (scans.length === 0) throw new Error('no telemetry sources')
  const tokens = scans.flatMap((s) => s.tokensBySession)
  const flowgateTokens = scans.flatMap((s) => s.flowgateTokensBySession)
  const sum = (key) => scans.reduce((acc, s) => acc + s[key], 0)
  const notes = scans.map((s) => ({
    home: s.home,
    sessionsDir: s.sessionsDir,
    sessionFilesScanned: s.sessionFilesScanned,
    sessionFilesInWindow: s.sessionFilesInWindow,
    sessionsWithUsage: s.sessionsWithUsage,
    flowgateMarkedSessions: s.flowgateMarkedSessions,
    bytesScanned: s.bytesScanned,
    errors: s.errors,
    malformedFrames: s.malformedFrames,
  }))
  return {
    homes: scans.map((s) => s.home),
    sinceDays: scans[0].sinceDays,
    maxFiles: scans[0].maxFiles,
    totalSessionFilesFound: sum('totalSessionFilesFound'),
    sessionFilesInWindow: sum('sessionFilesInWindow'),
    sessionFilesScanned: sum('sessionFilesScanned'),
    sessionFilesSkippedByLimit: sum('sessionFilesSkippedByLimit'),
    bytesScanned: sum('bytesScanned'),
    errors: sum('errors'),
    malformedFrames: sum('malformedFrames'),
    sessionsWithUsage: tokens.length,
    flowgateMarkedSessions: scans.reduce((acc, s) => acc + s.flowgateMarkedSessions, 0),
    totalAssistantTurns: sum('totalAssistantTurns'),
    byComponent: scans.reduce(
      (acc, s) => {
        for (const key of Object.keys(acc)) acc[key] += s.byComponent[key]
        return acc
      },
      { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    ),
    allSessions: summarizeTokens(tokens),
    flowgateMarked: summarizeTokens(flowgateTokens),
    coverage: {
      current: coverage(tokens, Object.fromEntries(CURRENT_PRICING.map((row) => [row.tier, row.tokens]))),
      proposed: coverage(tokens, PROPOSED_TIERS),
    },
    sources: notes,
  }
}

function parseCsvLine(line) {
  // Exports have no quoted commas in the fields we consume; keep a minimal quoted parser.
  const out = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else quoted = !quoted
    } else if (ch === ',' && !quoted) {
      out.push(current)
      current = ''
    } else current += ch
  }
  out.push(current)
  return out
}

function readCsv(file) {
  const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean)
  if (lines.length === 0) return []
  const headers = parseCsvLine(lines[0])
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line)
    const row = {}
    headers.forEach((header, i) => {
      row[header] = cells[i] ?? ''
    })
    return row
  })
}

const TOKEN_TYPES = new Set(['input_cache_hit_tokens', 'input_cache_miss_tokens', 'output_tokens'])

/** Optional: validate against a platform usage export directory (cost-*.csv + amount-*.csv). */
export function validateBillingExport(dir) {
  if (!dir) return null
  const costFile = findFiles(dir, (name) => /^cost-.*\.csv$/i.test(name))[0]
  const amountFile = findFiles(dir, (name) => /^amount-.*\.csv$/i.test(name))[0]
  if (!costFile || !amountFile) {
    return { available: false, error: 'cost-*.csv and/or amount-*.csv not found in billing directory' }
  }
  const costRows = readCsv(costFile)
  const amountRows = readCsv(amountFile)
  const costCsvTotalUsd = costRows.reduce((acc, row) => acc + (Number(row.cost) || 0), 0)
  let tokenCostUsd = 0
  let rawTokens = 0
  const byType = {}
  const byModel = {}
  const byCredential = {}
  for (const row of amountRows) {
    const type = row.type
    const price = Number(row.price)
    const amount = Number(row.amount)
    if (!Number.isFinite(amount)) continue
    const model = row.model || '(unattributed)'
    const credential = row.api_key_name || '(unknown)'
    if (!byType[type]) byType[type] = { amount: 0, costUsd: 0 }
    byType[type].amount += amount
    if (Number.isFinite(price)) {
      byType[type].costUsd += price * amount
    }
    if (TOKEN_TYPES.has(type)) {
      rawTokens += amount
      tokenCostUsd += Number.isFinite(price) ? price * amount : 0
      if (!byCredential[credential]) byCredential[credential] = { rawTokens: 0, tokenCostUsd: 0, byType: {} }
      byCredential[credential].rawTokens += amount
      byCredential[credential].tokenCostUsd += Number.isFinite(price) ? price * amount : 0
      if (!byCredential[credential].byType[type]) byCredential[credential].byType[type] = { tokens: 0, costUsd: 0 }
      byCredential[credential].byType[type].tokens += amount
      byCredential[credential].byType[type].costUsd += Number.isFinite(price) ? price * amount : 0
      if (!byModel[model]) byModel[model] = {}
      if (!byModel[model][type]) byModel[model][type] = { tokens: 0, costUsd: 0, prices: [] }
      byModel[model][type].tokens += amount
      byModel[model][type].costUsd += Number.isFinite(price) ? price * amount : 0
      if (Number.isFinite(price)) byModel[model][type].prices.push(price)
    }
  }
  const modelRates = {}
  for (const [model, types] of Object.entries(byModel)) {
    modelRates[model] = {}
    for (const [type, stats] of Object.entries(types)) {
      modelRates[model][type] = {
        tokens: stats.tokens,
        costUsd: Number(stats.costUsd.toFixed(6)),
        effectiveUsdPerMillionTokens:
          stats.tokens > 0 ? Number(((stats.costUsd / stats.tokens) * 1_000_000).toFixed(6)) : null,
        listPricePerMillionTokens: [...new Set(stats.prices)].sort((a, b) => a - b).map((p) => p * 1_000_000),
      }
    }
  }
  const blendedUsdPerMillionRawTokens = rawTokens > 0 ? Number(((tokenCostUsd / rawTokens) * 1_000_000).toFixed(6)) : null
  const credentialSummary = {}
  for (const [credential, stats] of Object.entries(byCredential)) {
    credentialSummary[credential] = {
      rawTokens: stats.rawTokens,
      tokenCostUsd: Number(stats.tokenCostUsd.toFixed(6)),
      blendedUsdPerMillionRawTokens:
        stats.rawTokens > 0 ? Number(((stats.tokenCostUsd / stats.rawTokens) * 1_000_000).toFixed(6)) : null,
      ratioVsCalibrated:
        stats.rawTokens > 0
          ? Number((((stats.tokenCostUsd / stats.rawTokens) * 1_000_000) / CALIBRATED_USD_PER_MILLION_TOKENS).toFixed(4))
          : null,
      byType: Object.fromEntries(
        Object.entries(stats.byType).map(([type, t]) => [
          type,
          {
            tokens: t.tokens,
            costUsd: Number(t.costUsd.toFixed(6)),
            effectiveUsdPerMillionTokens: t.tokens > 0 ? Number(((t.costUsd / t.tokens) * 1_000_000).toFixed(6)) : null,
          },
        ]),
      ),
    }
  }
  const harnessCredential = Object.entries(credentialSummary)
    .filter(([name]) => /harness/i.test(name))
    .reduce(
      (acc, [, stats]) => {
        acc.rawTokens += stats.rawTokens
        acc.tokenCostUsd += stats.tokenCostUsd
        return acc
      },
      { rawTokens: 0, tokenCostUsd: 0 },
    )
  const harnessBlendedUsdPerMillionRawTokens =
    harnessCredential.rawTokens > 0 ? Number(((harnessCredential.tokenCostUsd / harnessCredential.rawTokens) * 1_000_000).toFixed(6)) : null
  return {
    available: true,
    costCsvTotalUsd: Number(costCsvTotalUsd.toFixed(6)),
    amountCsvTokenCostUsd: Number(tokenCostUsd.toFixed(6)),
    rawTokens,
    blendedUsdPerMillionRawTokens,
    calibratedRateUsdPerMillionTokens: CALIBRATED_USD_PER_MILLION_TOKENS,
    ratioPlatformBlendedVsCalibrated:
      blendedUsdPerMillionRawTokens !== null ? Number((blendedUsdPerMillionRawTokens / CALIBRATED_USD_PER_MILLION_TOKENS).toFixed(4)) : null,
    byType,
    modelRates,
    byCredential: credentialSummary,
    harnessBilled: {
      rawTokens: harnessCredential.rawTokens,
      tokenCostUsd: Number(harnessCredential.tokenCostUsd.toFixed(6)),
      blendedUsdPerMillionRawTokens: harnessBlendedUsdPerMillionRawTokens,
      ratioVsCalibrated:
        harnessBlendedUsdPerMillionRawTokens !== null
          ? Number((harnessBlendedUsdPerMillionRawTokens / CALIBRATED_USD_PER_MILLION_TOKENS).toFixed(4))
          : null,
      note: 'Aggregated rows whose api_key_name/label contains "harness" or "desktop harness"; labels only, no key values.',
    },
    caveats: [
      'Platform export prices reflect actual provider billing (cache hits priced far below cache misses); the FlowGate raw-token guard is unweighted by design.',
      'This export may cover a different account, API key, date range, and model mix than the desktop telemetry; it is a pricing sanity check, not a per-session cost ledger.',
      'The USD guard uses the FlowGate-scale mix rate; change it only with owner sign-off after re-running this tool.',
    ],
  }
}

export function buildArtifact(telemetry, billing) {
  const pricing = validatePricing()
  const harnessBilled = billing?.available ? billing.harnessBilled : null
  const hasHarnessBilling = Boolean(harnessBilled && harnessBilled.rawTokens > 0 && harnessBilled.ratioVsCalibrated !== null)
  const billingRateDeviationPct =
    hasHarnessBilling && harnessBilled.ratioVsCalibrated !== null
      ? Number((Math.abs(harnessBilled.ratioVsCalibrated - 1) * 100).toFixed(3))
      : null
  const billingRateTolerancePct = 25
  const billingRateConsistent =
    !hasHarnessBilling || (billingRateDeviationPct !== null && billingRateDeviationPct <= billingRateTolerancePct)
  const checks = {
    pricingConsistency: pricing.consistency.passed,
    proposedUsdBudgetsMatchConfig: pricing.proposedUsdBudgetsMatchConfig,
    billingRateMatchesCalibrated: billingRateConsistent,
    telemetryHasUsage: telemetry.sessionsWithUsage > 0,
    atLeastOneSessionWithinUltra: telemetry.coverage.proposed.rows.some((row) => row.sessionsWithin > 0),
    scanErrorsBelowOnePercent: telemetry.errors <= Math.max(1, Math.floor(telemetry.sessionFilesScanned * 0.01)),
  }
  const status = Object.values(checks).every(Boolean) ? 'pass' : 'warn'
  const baseRationale = [
    'Current pricing table is internally consistent at ~$0.0431 per 1M raw tokens (within 5%).',
    'Owner chose the observed Harness-billed blended rate (~$0.009662 per 1M raw tokens, Dec 2-31 export) as the USD-guard basis for billable parity.',
    'Proposed token tiers scale with FlowGate complexity levels and preserve one full allowance per approval watermark.',
    'Observed telemetry coverage is reported above; owner should confirm that the chosen tier boundary matches the governance goal.',
  ]
  if (hasHarnessBilling && !billingRateConsistent) {
    baseRationale.push(
      `Actual Harness-billed rows show $${harnessBilled.blendedUsdPerMillionRawTokens} per 1M raw tokens (ratio ${harnessBilled.ratioVsCalibrated} to the calibrated guard rate).`,
    )
  }
  return {
    schema: 'flowgate.token-budget-decision/1',
    generatedAt: new Date().toISOString(),
    generatedBy: 'scripts/telemetry-budget.mjs',
    status,
    checks,
    governance: {
      requirement: 'FR-6.7 (docs/02-需求规格说明.md) + docs/impl/token-budget.md',
      tokenAccounting:
        'uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens — raw, unweighted, no USD; session-cumulative at the host, converted to change-scoped usage with a first-observation anchor.',
      pipelineParity:
        'Budget tiers follow FlowGate complexity levels so the seven-stage pipeline (roadmap → S1 → … → S6) can run within one allowance; owner approval sets a watermark one allowance above the usage at approval (F-BUDGET-04).',
      guards: ['R-BUDGET raw-token work-volume guard', 'R-BUDGET USD/billable-equivalent guard'],
      changeScopedBudget: true,
    },
    source: {
      note: 'Only aggregate token counts and tier coverage are written; no prompts, tool output, credentials, or raw session rows are copied.',
      homes: telemetry.homes ?? [telemetry.home],
      sinceDays: telemetry.sinceDays,
      maxFiles: telemetry.maxFiles,
      totalSessionFilesFound: telemetry.totalSessionFilesFound,
      sessionFilesInWindow: telemetry.sessionFilesInWindow,
      sessionFilesScanned: telemetry.sessionFilesScanned,
      sessionFilesSkippedByLimit: telemetry.sessionFilesSkippedByLimit,
      bytesScanned: telemetry.bytesScanned,
      errors: telemetry.errors,
      malformedFrames: telemetry.malformedFrames,
      pinnedSources: PINNED_SOURCES,
      tokenUsageSource:
        'DSH session telemetry: assistant/message data.usage events in <home>/sessions/**/session.v4.jsonl.zstd, deduped by event seq; same raw components as the tokenUsage session projection (uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens).',
    },
    telemetry,
    pricing,
    billing,
    decision: {
      ownerDecision: 'pending',
      usdGuardRateStatus: hasHarnessBilling && !billingRateConsistent ? 'needs-owner-decision' : 'calibrated-to-harness-billing',
      recommendation:
        hasHarnessBilling && !billingRateConsistent
          ? 'Adopt raw-token tiers 600k / 2M / 6M / 15M (low / medium / high / ultra); HOLD the USD-guard rate/budgets pending owner decision because actual Harness billing differs from the calibrated rate.'
          : 'Adopt raw-token tiers 600k / 2M / 6M / 15M (low / medium / high / ultra) and calibrate the USD-equivalent guard to the observed Harness-billed blended rate (~$0.009662 per 1M raw tokens).',
      proposedTokenBudgets: PROPOSED_TIERS,
      proposedUsdBudgets: CONFIGURED_USD_BUDGETS,
      usdPerMillionTokens: CALIBRATED_USD_PER_MILLION_TOKENS,
      billingRateCheck: {
        hasHarnessBilling,
        observedHarnessBlendedUsdPerMillionRawTokens: harnessBilled?.blendedUsdPerMillionRawTokens ?? null,
        calibratedUsdPerMillionRawTokens: CALIBRATED_USD_PER_MILLION_TOKENS,
        ownerTableImpliedUsdPerMillionRawTokens: TABLE_IMPLIED_USD_PER_MILLION_TOKENS,
        ratio: harnessBilled?.ratioVsCalibrated ?? null,
        deviationPct: billingRateDeviationPct,
        tolerancePct: billingRateTolerancePct,
        passed: billingRateConsistent,
      },
      rationale: baseRationale,
      caveats: [
        telemetry.sessionFilesSkippedByLimit > 0
          ? `Only ${telemetry.sessionFilesScanned} of ${telemetry.sessionFilesInWindow} in-window session files were scanned (max-files limit).`
          : 'All in-window session files were scanned.',
        'Telemetry token totals are model-agnostic and raw; USD is a billable-equivalent estimate.',
        'Session totals are session-scoped and include all activity in that install; FlowGate budgets are change-scoped. The coverage table is contextual evidence, not a direct pass/fail of a tier; FlowGate-marked sessions are reported separately in the JSON.',
        ...(billing?.available ? billing.caveats : []),
      ],
    },
  }
}

function renderMarkdown(artifact) {
  const t = artifact.telemetry
  const p = artifact.pricing
  const lines = []
  lines.push('# Token budget telemetry decision artifact (generated)')
  lines.push('')
  lines.push(`Generated: ${artifact.generatedAt}  ·  Status: **${artifact.status}**  ·  Schema: \`${artifact.schema}\``)
  lines.push('')
  lines.push('> Generated by `scripts/telemetry-budget.mjs`. Do not hand-edit; re-run the tool after new telemetry or pricing changes.')
  lines.push('')
  lines.push('## Source scan')
  lines.push('')
  lines.push(`- Source home(s): ${(t.homes ?? [t.home]).map((h) => `\`${h}\``).join(', ')}`)
  lines.push(`- Window: last ${t.sinceDays > 0 ? `${t.sinceDays} day(s)` : 'all history'}; files scanned: ${t.sessionFilesScanned} / ${t.sessionFilesInWindow} in window (${t.totalSessionFilesFound} total); skipped by limit: ${t.sessionFilesSkippedByLimit}`)
  lines.push(`- Sessions with usage: ${t.sessionsWithUsage}; FlowGate-marked sessions: ${t.flowgateMarkedSessions}; assistant turns: ${t.totalAssistantTurns}`)
  lines.push(`- Raw token components: uncachedInput=${t.byComponent.uncachedInputTokens}, output=${t.byComponent.outputTokens}, cacheRead=${t.byComponent.cacheReadTokens}, cacheWrite=${t.byComponent.cacheWriteTokens}`)
  if (Array.isArray(t.sources)) {
    for (const s of t.sources) {
      lines.push(`- Install \`${s.home}\`: ${s.sessionFilesScanned}/${s.sessionFilesInWindow} files scanned, ${s.sessionsWithUsage} sessions with usage, ${s.flowgateMarkedSessions} FlowGate-marked, ${s.bytesScanned} bytes`)
    }
  }
  lines.push('- Pinned DSH sources consulted: repo, docs, packages/telemetry, docs/subsystems (including otel.md and product-telemetry.md); URLs recorded in the JSON artifact.')
  lines.push('')
  lines.push('## Observed session token distribution')
  lines.push('')
  const q = t.allSessions.quantiles
  lines.push(`- p50=${q.p50} · p75=${q.p75} · p90=${q.p90} · p95=${q.p95} · p99=${q.p99} · max=${q.max}`)
  lines.push(`- total=${t.allSessions.totalTokens} · mean=${t.allSessions.meanTokens}`)
  lines.push('')
  lines.push('| Tier | Budget tokens | Sessions within | % of sessions with usage |')
  lines.push('|---|---:|---:|---:|')
  for (const row of t.coverage.proposed.rows) {
    lines.push(`| ${row.tier} | ${row.budget} | ${row.sessionsWithin} | ${row.percentOfSessionsWithUsage ?? 'n/a'} |`)
  }
  lines.push('')
  lines.push(`Sessions above ultra: ${t.coverage.proposed.overTopTier}`)
  if (t.flowgateMarked.sessionsWithUsage > 0) {
    const fq = t.flowgateMarked.quantiles
    lines.push('')
    lines.push(`FlowGate-marked subset: ${t.flowgateMarked.sessionsWithUsage} sessions; p50=${fq.p50} · p90=${fq.p90} · max=${fq.max}`)
  }
  lines.push('')
  lines.push('## Pricing validation')
  lines.push('')
  lines.push(`- USD-guard calibrated rate (owner decision: observed Harness billing): **$${p.calibratedUsdPerMillionTokens} per 1M raw tokens**`)
  lines.push(`- Owner tier table implied rate: **$${p.ownerTableImpliedUsdPerMillionTokens} per 1M raw tokens**`)
  lines.push(`- Consistency of current tiers: max deviation **${p.consistency.maxDeviationPct}%** (tolerance ${p.consistency.tolerancePct}%) → ${p.consistency.passed ? 'PASS' : 'WARN'}`)
  lines.push('')
  lines.push('| Tier | Current tokens | Current cost USD | Implied $/1M | Proposed tokens | Proposed USD budget | Config match |')
  lines.push('|---|---:|---:|---:|---:|---:|---|')
  for (const row of p.currentTiers) {
    const np = p.proposedTiers.find((x) => x.tier === row.tier)
    lines.push(`| ${row.tier} | ${row.tokens} | ${row.inferenceCostUsd} | ${row.impliedUsdPerMillionTokens} | ${np.tokens} | ${np.configuredUsdBudget} | ${np.usdBudgetMatchesTable ? 'yes' : 'NO'} |`)
  }
  lines.push('')
  if (artifact.billing?.available) {
    const b = artifact.billing
    lines.push('## Platform usage export sanity check')
    lines.push('')
    lines.push(`- Raw tokens in export: ${b.rawTokens}; token cost from amount CSV: $${b.amountCsvTokenCostUsd}; cost CSV total: $${b.costCsvTotalUsd}`)
    lines.push(`- Blended platform USD per 1M raw tokens: **$${b.blendedUsdPerMillionRawTokens}** (ratio to FlowGate-scale rate: ${b.ratioPlatformBlendedVsCalibrated})`)
    if (b.harnessBilled && b.harnessBilled.rawTokens > 0) {
      lines.push(`- Harness-billed rows: ${b.harnessBilled.rawTokens} raw tokens, $${b.harnessBilled.tokenCostUsd}; blended **$${b.harnessBilled.blendedUsdPerMillionRawTokens}** per 1M raw tokens (ratio to calibrated: ${b.harnessBilled.ratioVsCalibrated})`)
    }
    if (b.byCredential) {
      lines.push('')
      lines.push('| Source label | Raw tokens | Token cost USD | Effective $/1M |')
      lines.push('|---|---:|---:|---:|')
      for (const [label, stats] of Object.entries(b.byCredential)) {
        lines.push(`| ${label} | ${stats.rawTokens} | ${stats.tokenCostUsd} | ${stats.blendedUsdPerMillionRawTokens} |`)
      }
    }
    lines.push('')
    lines.push(...b.caveats.map((c) => `- ${c}`))
    lines.push('')
  }
  lines.push('## Checks')
  lines.push('')
  for (const [key, value] of Object.entries(artifact.checks)) lines.push(`- ${value ? 'PASS' : 'WARN'} — ${key}`)
  if (artifact.decision.billingRateCheck?.hasHarnessBilling) {
    const br = artifact.decision.billingRateCheck
    lines.push('')
    lines.push(`Billing-rate check: observed $${br.observedHarnessBlendedUsdPerMillionRawTokens}/1M vs calibrated $${br.calibratedUsdPerMillionRawTokens}/1M → ratio ${br.ratio}, deviation ${br.deviationPct}% (tolerance ${br.tolerancePct}%) → ${br.passed ? 'PASS' : 'WARN — owner decision required'}`)
  }
  lines.push('')
  lines.push('## Decision')
  lines.push('')
  lines.push(`**${artifact.decision.recommendation}**`)
  lines.push('')
  for (const item of artifact.decision.rationale) lines.push(`- ${item}`)
  lines.push('')
  lines.push('### Caveats')
  lines.push('')
  for (const item of artifact.decision.caveats) lines.push(`- ${item}`)
  lines.push('')
  return lines.join('\n')
}

function parseArgs(argv) {
  const out = {
    homes: [path.join(os.homedir(), '.dsh')],
    sinceDays: 7,
    maxFiles: 2000,
    billingDir: null,
    out: 'docs/impl/token-budget-decision.json',
    markdown: 'docs/impl/token-budget-telemetry.md',
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') out.help = true
    else if (arg === '--all') out.sinceDays = 0
    else if (arg === '--home') {
      const value = argv[++i]
      if (out.homes.length === 1 && out.homes[0] === path.join(os.homedir(), '.dsh') && out.homeCustom !== true) out.homes = []
      out.homeCustom = true
      out.homes.push(value)
    }
    else if (arg === '--since-days') out.sinceDays = Number(argv[++i])
    else if (arg === '--max-files') out.maxFiles = Number(argv[++i])
    else if (arg === '--billing-dir') out.billingDir = argv[++i]
    else if (arg === '--out') out.out = argv[++i]
    else if (arg === '--markdown') out.markdown = argv[++i]
    else if (arg === '--no-markdown') out.markdown = null
    else throw new Error(`Unknown argument: ${arg}`)
  }
  if (out.homes.length === 0 || out.homes.some((h) => !h)) throw new Error('--home requires a DSH home directory')
  if (!Number.isFinite(out.sinceDays) || out.sinceDays < 0) throw new Error('--since-days must be >= 0')
  if (!Number.isFinite(out.maxFiles) || out.maxFiles < 1) throw new Error('--max-files must be >= 1')
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    process.stdout.write(
      [
        'Usage: node scripts/telemetry-budget.mjs --home <DSH_HOME> [--home <DSH_HOME> ...] [options]',
        '  --home <dir>          other desktop DSH home (default ~/.dsh; repeat for Windows + WSL installs); reads only <home>/sessions',
        '  --since-days <n>      only session files modified in the last n days (default 7; 0 = all)',
        '  --all                 same as --since-days 0',
        '  --max-files <n>       cap files scanned, newest first (default 2000)',
        '  --billing-dir <dir>   optional dir with cost-*.csv and amount-*.csv from the usage export',
        '  --out <json>          decision JSON path (default docs/impl/token-budget-decision.json)',
        '  --markdown <md>       decision Markdown path (default docs/impl/token-budget-telemetry.md)',
        '  --no-markdown         skip Markdown output',
        '',
        'Read-only against <home>; writes only the decision artifacts. Artifacts contain aggregates only.',
        '',
      ].join('\n'),
    )
    return
  }
  const scans = args.homes.map((home) => scanInstall(home, { sinceDays: args.sinceDays, maxFiles: args.maxFiles }))
  const telemetry = combineScans(scans)
  const billing = args.billingDir ? validateBillingExport(args.billingDir) : null
  const artifact = buildArtifact(telemetry, billing)
  fs.mkdirSync(path.dirname(args.out), { recursive: true })
  fs.writeFileSync(args.out, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8')
  if (args.markdown) {
    fs.mkdirSync(path.dirname(args.markdown), { recursive: true })
    fs.writeFileSync(args.markdown, renderMarkdown(artifact), 'utf8')
  }
  process.stdout.write(
    [
      `status: ${artifact.status}`,
      `scanned: ${telemetry.sessionFilesScanned}/${telemetry.sessionFilesInWindow} session files (${telemetry.sessionsWithUsage} with usage)`,
      `pricing: max deviation ${artifact.pricing.consistency.maxDeviationPct}%`,
      `artifact: ${args.out}`,
      args.markdown ? `markdown: ${args.markdown}` : '',
      '',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  if (artifact.status !== 'pass') process.exitCode = 1
}

const isMain = process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    main()
  } catch (error) {
    process.stderr.write(`telemetry-budget: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}
