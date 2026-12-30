/*
 * Pulsegrid game core — deterministic, dependency-free rules.
 *
 * This file is the source of truth for the rules used by the plugin UI and by
 * the Node tests. The plugin build inlines it into the generated `client.js`
 * (the DSH Client module loader takes a single lazy factory, not relative ESM
 * imports), so keep this file free of imports, DOM access and timers.
 */

export const GRID_COLS = 15
export const GRID_ROWS = 9
export const START_MS = 45000
export const MAX_MS = 60000
export const MAX_LIVES = 3
export const PICKUP_BONUS_MS = 1500
export const COMBO_WINDOW_MS = 5000
export const MOVE_SPEED = 5.2
export const PLAYER_RADIUS = 0.36
export const PICKUP_RADIUS = 0.3
export const HAZARD_RADIUS = 0.34
export const INVULN_MS = 1200
export const STATIC_HAZARDS = 3
export const SWEEPERS = 2
export const MAX_COMBO = 5
export const POINT_VALUE = 100

export const GAME_CONSTANTS = Object.freeze({
  GRID_COLS,
  GRID_ROWS,
  START_MS,
  MAX_MS,
  MAX_LIVES,
  PICKUP_BONUS_MS,
  COMBO_WINDOW_MS,
  MOVE_SPEED,
  PLAYER_RADIUS,
  PICKUP_RADIUS,
  HAZARD_RADIUS,
  INVULN_MS,
  STATIC_HAZARDS,
  SWEEPERS,
  MAX_COMBO,
  POINT_VALUE,
})

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value
}

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy
}

/* Mulberry32, kept as an integer in state so a run is serialisable/deterministic. */
function nextRandom(state) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) >>> 0)
  t = Math.imul(t ^ (t >>> 15), 1 | t)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function randomCell(state) {
  return {
    x: Math.floor(nextRandom(state) * GRID_COLS),
    y: Math.floor(nextRandom(state) * GRID_ROWS),
  }
}

function farEnough(cell, points, minDistance) {
  const threshold = minDistance * minDistance
  for (const point of points) {
    if (distanceSq(cell.x, cell.y, point.x, point.y) < threshold) return false
  }
  return true
}

function pickHazardCells(state, count, minFromPlayer, minFromEachOther) {
  const chosen = []
  let guard = 0
  while (chosen.length < count && guard < 400) {
    guard += 1
    const candidate = randomCell(state)
    if (!farEnough(candidate, [state.player], minFromPlayer)) continue
    if (!farEnough(candidate, chosen, minFromEachOther)) continue
    chosen.push(candidate)
  }
  /* Deterministic fallback if the random attempts were unlucky. */
  for (const fallback of [
    { x: 1, y: 1 },
    { x: GRID_COLS - 2, y: 1 },
    { x: 1, y: GRID_ROWS - 2 },
    { x: GRID_COLS - 2, y: GRID_ROWS - 2 },
    { x: Math.floor(GRID_COLS / 2), y: 1 },
  ]) {
    if (chosen.length >= count) break
    if (farEnough(fallback, [state.player], minFromPlayer) && farEnough(fallback, chosen, minFromEachOther)) {
      chosen.push(fallback)
    }
  }
  return chosen
}

function pickPickupCell(state) {
  const avoid = state.staticHazards.concat(state.sweepers)
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const candidate = randomCell(state)
    if (!farEnough(candidate, [state.player], 2.2)) continue
    if (!farEnough(candidate, avoid, 1.6)) continue
    return candidate
  }
  /* Farthest of a bounded deterministic sample from the player and hazards. */
  let best = { x: 0, y: 0 }
  let bestScore = -1
  for (let i = 0; i < 60; i += 1) {
    const candidate = randomCell(state)
    let margin = Math.sqrt(distanceSq(candidate.x, candidate.y, state.player.x, state.player.y))
    for (const hazard of avoid) margin = Math.min(margin, Math.sqrt(distanceSq(candidate.x, candidate.y, hazard.x, hazard.y)))
    if (margin > bestScore) {
      bestScore = margin
      best = candidate
    }
  }
  return best
}

export function createGame(seed = 1) {
  const normalizedSeed = Number.isFinite(seed) ? (Math.trunc(seed) >>> 0) : 1
  const state = {
    seed: normalizedSeed,
    rng: normalizedSeed || 0x9e3779b9,
    cols: GRID_COLS,
    rows: GRID_ROWS,
    status: 'ready',
    player: { x: (GRID_COLS - 1) / 2, y: (GRID_ROWS - 1) / 2 },
    staticHazards: [],
    sweepers: [],
    pulse: { x: 0, y: 0 },
    lives: MAX_LIVES,
    score: 0,
    collected: 0,
    combo: 1,
    maxCombo: 1,
    comboTimerMs: 0,
    timeLeftMs: START_MS,
    elapsedMs: 0,
    invulnMs: 0,
    lastGain: 0,
    fx: { collect: 0, hit: 0 },
  }
  state.staticHazards = pickHazardCells(state, STATIC_HAZARDS, 3.2, 2.2)

  /* Sweepers start near the edges and move diagonally, bouncing off the arena walls. */
  const corners = [
    { x: 0.6, y: 0.6 },
    { x: GRID_COLS - 1.6, y: 0.6 },
    { x: 0.6, y: GRID_ROWS - 1.6 },
    { x: GRID_COLS - 1.6, y: GRID_ROWS - 1.6 },
  ]
  const startCorner = Math.floor(nextRandom(state) * corners.length)
  for (let i = 0; i < SWEEPERS; i += 1) {
    const corner = corners[(startCorner + i * 2) % corners.length]
    const speedX = 1.25 + nextRandom(state) * 0.65
    const speedY = 1.05 + nextRandom(state) * 0.55
    state.sweepers.push({
      x: corner.x,
      y: corner.y,
      vx: nextRandom(state) < 0.5 ? -speedX : speedX,
      vy: nextRandom(state) < 0.5 ? -speedY : speedY,
    })
  }
  state.pulse = pickPickupCell(state)
  return state
}

export function startGame(state) {
  if (state && state.status === 'ready') state.status = 'playing'
  return state
}

export function normalizeInput(input) {
  const rawX = input && Number.isFinite(Number(input.x)) ? Number(input.x) : 0
  const rawY = input && Number.isFinite(Number(input.y)) ? Number(input.y) : 0
  const length = Math.hypot(rawX, rawY)
  if (length <= 1) return { x: rawX, y: rawY }
  return { x: rawX / length, y: rawY / length }
}

function wallBounce(sweeper) {
  if (sweeper.x < 0) {
    sweeper.x = -sweeper.x
    sweeper.vx = Math.abs(sweeper.vx)
  } else if (sweeper.x > GRID_COLS - 1) {
    sweeper.x = 2 * (GRID_COLS - 1) - sweeper.x
    sweeper.vx = -Math.abs(sweeper.vx)
  }
  if (sweeper.y < 0) {
    sweeper.y = -sweeper.y
    sweeper.vy = Math.abs(sweeper.vy)
  } else if (sweeper.y > GRID_ROWS - 1) {
    sweeper.y = 2 * (GRID_ROWS - 1) - sweeper.y
    sweeper.vy = -Math.abs(sweeper.vy)
  }
  sweeper.x = clamp(sweeper.x, 0, GRID_COLS - 1)
  sweeper.y = clamp(sweeper.y, 0, GRID_ROWS - 1)
}

function hitPlayer(state) {
  if (state.invulnMs > 0) return false
  state.lives -= 1
  state.invulnMs = INVULN_MS
  state.combo = 1
  state.comboTimerMs = 0
  state.lastGain = 0
  state.fx.hit = 320
  if (state.lives <= 0) {
    state.lives = 0
    state.status = 'over'
  }
  return true
}

/**
 * Advance one frame. dtMs is clamped to 50ms so a backgrounded tab cannot
 * tunnel the player through hazards. The UI calls this once per animation
 * frame; tests call it in fixed steps.
 */
export function stepGame(state, input, dtMs) {
  if (!state || state.status !== 'playing') return state
  const dt = clamp(Number.isFinite(dtMs) ? dtMs : 0, 0, 50) / 1000
  if (dt === 0) return state

  const move = normalizeInput(input)
  state.elapsedMs += dt * 1000
  state.timeLeftMs = Math.max(0, state.timeLeftMs - dt * 1000)
  state.invulnMs = Math.max(0, state.invulnMs - dt * 1000)
  state.fx.collect = Math.max(0, state.fx.collect - dt * 1000)
  state.fx.hit = Math.max(0, state.fx.hit - dt * 1000)

  state.player.x = clamp(state.player.x + move.x * MOVE_SPEED * dt, 0, GRID_COLS - 1)
  state.player.y = clamp(state.player.y + move.y * MOVE_SPEED * dt, 0, GRID_ROWS - 1)

  for (const sweeper of state.sweepers) {
    sweeper.x += sweeper.vx * dt
    sweeper.y += sweeper.vy * dt
    wallBounce(sweeper)
  }

  const pickupThreshold = (PLAYER_RADIUS + PICKUP_RADIUS) * (PLAYER_RADIUS + PICKUP_RADIUS)
  if (distanceSq(state.player.x, state.player.y, state.pulse.x, state.pulse.y) <= pickupThreshold) {
    const gain = POINT_VALUE * state.combo
    state.score += gain
    state.collected += 1
    state.lastGain = gain
    state.combo = Math.min(MAX_COMBO, state.combo + 1)
    state.maxCombo = Math.max(state.maxCombo, state.combo)
    state.comboTimerMs = COMBO_WINDOW_MS
    state.timeLeftMs = Math.min(MAX_MS, state.timeLeftMs + PICKUP_BONUS_MS)
    state.fx.collect = 240
    state.pulse = pickPickupCell(state)
  } else if (state.combo > 1) {
    state.comboTimerMs = Math.max(0, state.comboTimerMs - dt * 1000)
    if (state.comboTimerMs === 0) state.combo = 1
  }

  const hitThreshold = (PLAYER_RADIUS + HAZARD_RADIUS) * (PLAYER_RADIUS + HAZARD_RADIUS)
  let collided = false
  for (const hazard of state.staticHazards) {
    if (distanceSq(state.player.x, state.player.y, hazard.x, hazard.y) <= hitThreshold) {
      collided = true
      break
    }
  }
  if (!collided) {
    for (const sweeper of state.sweepers) {
      if (distanceSq(state.player.x, state.player.y, sweeper.x, sweeper.y) <= hitThreshold) {
        collided = true
        break
      }
    }
  }
  if (collided) hitPlayer(state)

  if (state.timeLeftMs <= 0) {
    state.timeLeftMs = 0
    state.status = 'over'
  }
  if (state.elapsedMs >= MAX_MS) {
    state.status = 'over'
  }
  return state
}

export function resultOf(state) {
  return {
    score: state.score,
    collected: state.collected,
    maxCombo: state.maxCombo,
    durationMs: Math.max(1000, Math.round(state.elapsedMs)),
    status: state.status,
  }
}
