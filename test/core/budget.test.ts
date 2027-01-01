import { describe, expect, it } from 'vitest'
import {
  advanceTokenUsage,
  approvalAllowanceTokens,
  approvalWatermark,
  DEFAULT_USD_PER_MILLION_TOKENS,
  effectiveBudget,
  estimateUsd,
  tokenGuardExceeded,
  usdGuardExceeded,
} from '../../src/core/budget'

describe('change-scoped token accounting', () => {
  it('anchors the first session reading so prior session tokens are not charged to a new change', () => {
    expect(advanceTokenUsage(undefined, undefined, 9_000_000)).toEqual({
      usage: 0,
      sessionTotal: 9_000_000,
      delta: 0,
    })
  })

  it('adds only subsequent deltas to the change usage', () => {
    expect(advanceTokenUsage(100, 9_000_000, 9_000_500)).toEqual({
      usage: 600,
      sessionTotal: 9_000_500,
      delta: 500,
    })
  })

  it('keeps legacy recorded usage on the first observation', () => {
    expect(advanceTokenUsage(42_000, undefined, 5_000_000)).toEqual({
      usage: 42_000,
      sessionTotal: 5_000_000,
      delta: 0,
    })
  })

  it('treats a smaller reading as a new session counter and counts its tokens as new work', () => {
    expect(advanceTokenUsage(100, 9_000_000, 250)).toEqual({
      usage: 350,
      sessionTotal: 250,
      delta: 250,
    })
  })
})

describe('USD billable-equivalent guard', () => {
  it('estimates cost from the telemetry FlowGate-scale mix', () => {
    expect(estimateUsd(1_000_000, DEFAULT_USD_PER_MILLION_TOKENS)).toBe(0.009662)
    expect(estimateUsd(600_000, 0.0431)).toBeCloseTo(0.02586, 6)
    expect(estimateUsd(0, 0.0431)).toBe(0)
    expect(estimateUsd(-5, 0.0431)).toBe(0)
  })

  it('uses calibrated defaults and derives USD for legacy contracts without usd fields', () => {
    const modern = effectiveBudget({ token_budget: { low: 600_000, medium: 2_000_000, high: 6_000_000, ultra: 15_000_000 }, usd_budget: { low: 0.0058, medium: 0.0193, high: 0.058, ultra: 0.1449 }, usd_per_million_tokens: 0.009662 }, 'medium')
    expect(modern).toEqual({ tokenBudget: 2_000_000, usdBudget: 0.0193, usdPerMillionTokens: 0.009662 })
    const legacy = effectiveBudget({ token_budget: { low: 600_000, medium: 2_000_000, high: 6_000_000, ultra: 15_000_000 } }, 'medium')
    expect(legacy.usdPerMillionTokens).toBe(0.009662)
    expect(legacy.usdBudget).toBeCloseTo(0.019324, 6)
  })

  it('trips independently on raw tokens or USD', () => {
    expect(tokenGuardExceeded(601, 600)).toBe(true)
    expect(tokenGuardExceeded(600, 600)).toBe(false)
    expect(usdGuardExceeded(0.02, 0.025)).toBe(false)
    expect(usdGuardExceeded(0.03, 0.025)).toBe(true)
  })

  it('sets an approval watermark one allowance beyond the usage at approval', () => {
    const budget = { tokenBudget: 600_000, usdBudget: 0.0259, usdPerMillionTokens: 0.0431 }
    const allowance = approvalAllowanceTokens(budget)
    expect(allowance).toBeGreaterThanOrEqual(600_000)
    expect(approvalWatermark(700_000, budget)).toBe(Math.ceil(700_000 + allowance))
  })
})
