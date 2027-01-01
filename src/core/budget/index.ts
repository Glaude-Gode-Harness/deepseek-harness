/**
 * Token/USD budget accounting (FR-6.7, 03 §8.2).
 *
 * The host reports a SESSION-cumulative token count:
 *   uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens
 * (raw, unweighted; no USD conversion). A change's budget must be scoped to that
 * change, so this module converts the session counter into change-scoped usage
 * by anchoring the first observation and adding only subsequent deltas.
 *
 * Cost is a billable-equivalent estimate derived from telemetry-calibrated
 * FlowGate-scale mix (USD per million raw tokens), never a provider invoice.
 */
import type { Complexity, LimitSettings } from '../types'

/**
 * Owner-calibrated billable-equivalent rate from the 2026-12-02..12-31 Harness
 * billing export: ~$0.009662 per 1M raw tokens (the supplied tier table implies
 * ~$0.0431/1M; the owner chose the observed Harness-billed rate for parity).
 */
export const DEFAULT_USD_PER_MILLION_TOKENS = 0.009662

export interface TokenUsageAdvance {
  /** Change-scoped cumulative tokens. */
  usage: number
  /** Last raw session total observed for this change. */
  sessionTotal: number
  /** Tokens added by this observation. */
  delta: number
}

/**
 * Convert a new raw session-cumulative reading into change-scoped usage.
 * - First observation only anchors the session total (prior session tokens are
 *   not charged to this change; a legacy change keeps its recorded usage).
 * - Normal growth adds the delta.
 * - A smaller reading means the host session counter reset (new session); the
 *   new session's reported tokens count as new work for the same change.
 */
export function advanceTokenUsage(
  previousUsage: number | undefined,
  previousSessionTotal: number | undefined,
  reportedSessionTotal: number,
): TokenUsageAdvance {
  const reported = Math.max(0, Math.round(reportedSessionTotal))
  const usage = Math.max(0, previousUsage ?? 0)
  if (previousSessionTotal === undefined) {
    return { usage, sessionTotal: reported, delta: 0 }
  }
  if (reported >= previousSessionTotal) {
    const delta = reported - previousSessionTotal
    return { usage: usage + delta, sessionTotal: reported, delta }
  }
  // Session counter reset: the new session's cumulative total is new work.
  return { usage: usage + reported, sessionTotal: reported, delta: reported }
}

/** Estimated billable-equivalent USD from raw (unweighted) tokens. */
export function estimateUsd(tokens: number, usdPerMillionTokens: number): number {
  if (!Number.isFinite(tokens) || tokens <= 0) return 0
  if (!Number.isFinite(usdPerMillionTokens) || usdPerMillionTokens <= 0) return 0
  return (tokens / 1_000_000) * usdPerMillionTokens
}

export interface EffectiveBudget {
  tokenBudget: number
  usdBudget: number
  usdPerMillionTokens: number
}

/**
 * Resolve a change's effective budget from frozen/current limits. Legacy
 * contracts created before USD budgets existed fall back to the telemetry rate
 * and derive USD from the token budget, so they never throw or silently lose
 * their guard.
 */
export function effectiveBudget(limits: Partial<LimitSettings> | undefined, complexity: Complexity): EffectiveBudget {
  const tokenBudget = limits?.token_budget?.[complexity] ?? 0
  const rawRate = limits?.usd_per_million_tokens
  const usdPerMillionTokens =
    typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate >= 0
      ? rawRate
      : DEFAULT_USD_PER_MILLION_TOKENS
  const rawUsdBudget = limits?.usd_budget?.[complexity]
  const usdBudget =
    typeof rawUsdBudget === 'number' && Number.isFinite(rawUsdBudget) && rawUsdBudget >= 0
      ? rawUsdBudget
      : (tokenBudget / 1_000_000) * usdPerMillionTokens
  return { tokenBudget, usdBudget, usdPerMillionTokens }
}

export function tokenGuardExceeded(used: number, tokenBudget: number): boolean {
  return tokenBudget > 0 && used > tokenBudget
}

export function usdGuardExceeded(usd: number, usdBudget: number): boolean {
  return usdBudget > 0 && usd > usdBudget
}

/**
 * Token allowance granted by one owner approval. A single approval must not
 * re-raise an RK on every subsequent emit (F-BUDGET-04): approval sets a
 * watermark at `used + allowance`, and only usage beyond that watermark raises
 * the next RK. The allowance is the larger of the raw-token budget and the
 * token-equivalent of the USD budget, so either guard is covered.
 */
export function approvalAllowanceTokens(budget: EffectiveBudget): number {
  const usdEquivalentTokens =
    budget.usdPerMillionTokens > 0 ? (budget.usdBudget / budget.usdPerMillionTokens) * 1_000_000 : budget.tokenBudget
  return Math.max(budget.tokenBudget, usdEquivalentTokens, 0)
}

export function approvalWatermark(used: number, budget: EffectiveBudget): number {
  // Token usage is integer; round the ceiling up so the approved allowance is
  // never shortened by fractional USD-derived tokens (e.g. 600,289.795).
  return Math.ceil(Math.max(0, used) + approvalAllowanceTokens(budget))
}
