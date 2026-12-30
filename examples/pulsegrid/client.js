/*
 * GENERATED FILE — do not edit client.js by hand.
 * Source: src/game-core.js + src/client-ui.js
 * Build:  node examples/pulsegrid/scripts/build-client.mjs
 * API base baked in: (local-demo mode; Worker not configured)
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-pulsegrid',
  factory(require) {
    'use strict'
    const React = require('react')
    const h = React.createElement
/*
 * Pulsegrid game core — deterministic, dependency-free rules.
 *
 * This file is the source of truth for the rules used by the plugin UI and by
 * the Node tests. The plugin build inlines it into the generated `client.js`
 * (the DSH Client module loader takes a single lazy factory, not relative ESM
 * imports), so keep this file free of imports, DOM access and timers.
 */

const GRID_COLS = 15
const GRID_ROWS = 9
const START_MS = 45000
const MAX_MS = 60000
const MAX_LIVES = 3
const PICKUP_BONUS_MS = 1500
const COMBO_WINDOW_MS = 5000
const MOVE_SPEED = 5.2
const PLAYER_RADIUS = 0.36
const PICKUP_RADIUS = 0.3
const HAZARD_RADIUS = 0.34
const INVULN_MS = 1200
const STATIC_HAZARDS = 3
const SWEEPERS = 2
const MAX_COMBO = 5
const POINT_VALUE = 100

const GAME_CONSTANTS = Object.freeze({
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

function createGame(seed = 1) {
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

function startGame(state) {
  if (state && state.status === 'ready') state.status = 'playing'
  return state
}

function normalizeInput(input) {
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
function stepGame(state, input, dtMs) {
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

function resultOf(state) {
  return {
    score: state.score,
    collected: state.collected,
    maxCombo: state.maxCombo,
    durationMs: Math.max(1000, Math.round(state.elapsedMs)),
    status: state.status,
  }
}

/*
 * Pulsegrid UI — runs inside the generated DSH Client module factory.
 * `createGame`, `stepGame`, `startGame`, `resultOf` and the GRID constants come
 * from src/game-core.js, which the build inlines ahead of this file.
 * The build replaces "" with a string literal.
 */
const API_BASE = ""
const LOCAL_SCORES_KEY = 'pulsegrid.local.scores.v1'
const MAX_BOARD_ROWS = 6

const KEY_DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
}

function clampValue(value, min, max) {
  return value < min ? min : value > max ? max : value
}

function makeRunId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch (_error) { /* fall through */ }
  return 'run-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12)
}

function defaultCallsign() {
  return 'SPARK-' + Math.floor(100 + Math.random() * 900)
}

function isValidCallsign(value) {
  return /^[A-Za-z0-9][A-Za-z0-9 _-]{1,14}[A-Za-z0-9]$/.test(String(value || '').trim())
}

function normalizeCallsign(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

function readLocalScores() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_SCORES_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((entry) => entry && typeof entry.callsign === 'string' && Number.isFinite(entry.score))
      .map((entry) => ({
        callsign: entry.callsign,
        score: Math.max(0, Math.trunc(entry.score)),
        collected: Math.max(0, Math.trunc(entry.collected || 0)),
        durationMs: Math.max(0, Math.trunc(entry.durationMs || 0)),
        createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date(0).toISOString(),
      }))
      .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
      .slice(0, MAX_BOARD_ROWS)
  } catch (_error) {
    return []
  }
}

function saveLocalScore(entry) {
  try {
    const next = readLocalScores()
      .concat([entry])
      .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
      .slice(0, MAX_BOARD_ROWS)
    window.localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(next))
    return true
  } catch (_error) {
    return false
  }
}

function formatSeconds(ms) {
  const seconds = Math.max(0, ms) / 1000
  return seconds >= 10 ? seconds.toFixed(1) + 's' : '0' + seconds.toFixed(1) + 's'
}

function computeLayout(width, height) {
  const hudH = Math.max(38, Math.round(height * 0.11))
  const padX = Math.max(10, Math.round(width * 0.025))
  const padBottom = Math.max(10, Math.round(height * 0.028))
  const cell = Math.min((width - padX * 2) / GRID_COLS, (height - hudH - padBottom) / GRID_ROWS)
  const gridW = cell * GRID_COLS
  const gridH = cell * GRID_ROWS
  return {
    cell,
    gridW,
    gridH,
    ox: (width - gridW) / 2,
    oy: hudH + Math.max(0, (height - hudH - padBottom - gridH) / 2),
    hudH,
    width,
    height,
  }
}

function drawGame(ctx, state, canvas, now) {
  const width = canvas.width
  const height = canvas.height
  if (!width || !height) return
  const layout = computeLayout(width, height)
  const { cell, gridW, gridH, ox, oy, hudH } = layout
  const centerX = (gx) => ox + (gx + 0.5) * cell
  const centerY = (gy) => oy + (gy + 0.5) * cell

  const background = ctx.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, '#060f1c')
  background.addColorStop(0.55, '#081728')
  background.addColorStop(1, '#0b1e33')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  /* Arena */
  ctx.fillStyle = 'rgba(7, 20, 36, 0.9)'
  ctx.fillRect(ox, oy, gridW, gridH)
  ctx.strokeStyle = 'rgba(116, 190, 255, 0.09)'
  ctx.lineWidth = Math.max(1, cell * 0.025)
  for (let c = 0; c <= GRID_COLS; c += 1) {
    const x = ox + c * cell
    ctx.beginPath()
    ctx.moveTo(x, oy)
    ctx.lineTo(x, oy + gridH)
    ctx.stroke()
  }
  for (let r = 0; r <= GRID_ROWS; r += 1) {
    const y = oy + r * cell
    ctx.beginPath()
    ctx.moveTo(ox, y)
    ctx.lineTo(ox + gridW, y)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(104, 190, 255, 0.28)'
  ctx.lineWidth = Math.max(1, cell * 0.035)
  ctx.strokeRect(ox + 0.5, oy + 0.5, gridW - 1, gridH - 1)

  /* HUD */
  const pad = Math.max(12, Math.round(width * 0.028))
  const valueSize = clampValue(Math.round(hudH * 0.34), 11, 20)
  const labelSize = clampValue(Math.round(hudH * 0.21), 8, 12)
  const labelY = hudH * 0.26
  const valueY = hudH * 0.64
  const mono = 'ui-monospace, "Cascadia Code", Consolas, monospace'
  const sans = 'ui-sans-serif, system-ui, "Segoe UI", sans-serif'
  const labelColor = 'rgba(151, 187, 219, 0.82)'
  const valueColor = '#eaf5ff'
  const lowTime = state.timeLeftMs < 10000

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = '700 ' + labelSize + 'px ' + sans
  ctx.fillStyle = labelColor
  ctx.fillText('TIME', pad, labelY)
  ctx.fillText('SCORE', Math.round(width * 0.27), labelY)
  ctx.fillText('COMBO', Math.round(width * 0.52), labelY)
  ctx.textAlign = 'right'
  ctx.fillText('LIVES', width - pad, labelY)

  ctx.font = '700 ' + valueSize + 'px ' + mono
  ctx.fillStyle = lowTime ? '#ff7d92' : valueColor
  ctx.textAlign = 'left'
  ctx.fillText(formatSeconds(state.timeLeftMs), pad, valueY)
  ctx.fillStyle = valueColor
  ctx.fillText(String(state.score).padStart(5, '0'), Math.round(width * 0.27), valueY)
  ctx.fillStyle = state.combo > 1 ? '#ffe066' : 'rgba(234, 245, 255, 0.55)'
  ctx.fillText('x' + state.combo, Math.round(width * 0.52), valueY)

  for (let i = 0; i < MAX_LIVES; i += 1) {
    const cx = width - pad - i * (valueSize * 0.95) - valueSize * 0.3
    ctx.beginPath()
    ctx.arc(cx, valueY, valueSize * 0.3, 0, Math.PI * 2)
    ctx.fillStyle = i < state.lives ? '#4be4ff' : 'rgba(120, 150, 180, 0.22)'
    ctx.fill()
  }

  /* Time bar */
  const barY = hudH - Math.max(3, Math.round(hudH * 0.1))
  ctx.fillStyle = 'rgba(120, 160, 200, 0.15)'
  ctx.fillRect(pad, barY, width - pad * 2, 2)
  const timeFraction = clampValue(state.timeLeftMs / START_MS, 0, 1)
  ctx.fillStyle = lowTime ? '#ff6b86' : '#42d7f5'
  ctx.fillRect(pad, barY, (width - pad * 2) * timeFraction, 2)

  /* Pickup */
  const pickupPulse = 1 + 0.08 * Math.sin(now / 150)
  const pickupX = centerX(state.pulse.x)
  const pickupY = centerY(state.pulse.y)
  ctx.save()
  ctx.shadowColor = 'rgba(255, 224, 102, 0.95)'
  ctx.shadowBlur = cell * 1.1
  ctx.strokeStyle = '#ffe066'
  ctx.fillStyle = 'rgba(255, 224, 102, 0.18)'
  ctx.lineWidth = Math.max(1.5, cell * 0.08)
  ctx.beginPath()
  ctx.arc(pickupX, pickupY, cell * 0.34 * pickupPulse, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(pickupX, pickupY, cell * 0.14, 0, Math.PI * 2)
  ctx.fillStyle = '#fff3b0'
  ctx.fill()
  ctx.restore()

  /* Static noise nodes */
  for (const hazard of state.staticHazards) {
    const hx = centerX(hazard.x)
    const hy = centerY(hazard.y)
    const radius = cell * 0.3
    ctx.save()
    ctx.shadowColor = 'rgba(255, 70, 110, 0.85)'
    ctx.shadowBlur = cell * 0.9
    ctx.beginPath()
    ctx.moveTo(hx, hy - radius)
    ctx.lineTo(hx + radius, hy)
    ctx.lineTo(hx, hy + radius)
    ctx.lineTo(hx - radius, hy)
    ctx.closePath()
    ctx.fillStyle = '#ff3d6e'
    ctx.fill()
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(hx, hy - radius * 0.5)
    ctx.lineTo(hx + radius * 0.5, hy)
    ctx.lineTo(hx, hy + radius * 0.5)
    ctx.lineTo(hx - radius * 0.5, hy)
    ctx.closePath()
    ctx.fillStyle = '#3a0717'
    ctx.fill()
  }

  /* Patrol sweepers */
  for (const sweeper of state.sweepers) {
    const sx = centerX(sweeper.x)
    const sy = centerY(sweeper.y)
    const radius = cell * 0.31
    ctx.save()
    ctx.shadowColor = 'rgba(255, 161, 64, 0.9)'
    ctx.shadowBlur = cell * 0.95
    ctx.beginPath()
    ctx.arc(sx, sy, radius, 0, Math.PI * 2)
    ctx.fillStyle = '#ffa140'
    ctx.fill()
    ctx.restore()
    ctx.beginPath()
    ctx.arc(sx, sy, radius * 0.5, 0, Math.PI * 2)
    ctx.fillStyle = '#3b1c02'
    ctx.fill()
    const speed = Math.hypot(sweeper.vx, sweeper.vy) || 1
    ctx.strokeStyle = 'rgba(50, 20, 0, 0.75)'
    ctx.lineWidth = Math.max(1.5, cell * 0.07)
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + (sweeper.vx / speed) * radius * 0.55, sy + (sweeper.vy / speed) * radius * 0.55)
    ctx.stroke()
  }

  /* Player */
  const px = centerX(state.player.x)
  const py = centerY(state.player.y)
  const blink = state.invulnMs > 0 && Math.floor(now / 80) % 2 === 0
  ctx.save()
  ctx.globalAlpha = blink ? 0.38 : 1
  ctx.shadowColor = 'rgba(64, 226, 255, 0.95)'
  ctx.shadowBlur = cell * 1.15
  ctx.beginPath()
  ctx.arc(px, py, cell * PLAYER_RADIUS * 0.88, 0, Math.PI * 2)
  ctx.fillStyle = '#3fe6ff'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.beginPath()
  ctx.arc(px - cell * 0.1, py - cell * 0.1, cell * 0.13, 0, Math.PI * 2)
  ctx.fillStyle = '#d9fbff'
  ctx.fill()
  ctx.strokeStyle = 'rgba(190, 247, 255, 0.85)'
  ctx.lineWidth = Math.max(1, cell * 0.05)
  ctx.beginPath()
  ctx.arc(px, py, cell * 0.47, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  /* Frame effects */
  if (state.fx.collect > 0) {
    const alpha = clampValue(state.fx.collect / 240, 0, 1)
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 224, 102, ' + (alpha * 0.8) + ')'
    ctx.lineWidth = Math.max(1.5, cell * 0.07)
    ctx.beginPath()
    ctx.arc(px, py, cell * (0.5 + (1 - alpha) * 0.6), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  if (state.fx.hit > 0) {
    ctx.fillStyle = 'rgba(255, 45, 95, ' + (0.16 * clampValue(state.fx.hit / 320, 0, 1)) + ')'
    ctx.fillRect(ox, oy, gridW, gridH)
  }

  /* Ready / over overlay */
  if (state.status !== 'playing') {
    ctx.save()
    ctx.fillStyle = 'rgba(3, 9, 18, 0.76)'
    ctx.fillRect(ox, oy, gridW, gridH)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const cx = ox + gridW / 2
    const cy = oy + gridH / 2
    const titleSize = clampValue(Math.round(gridW * 0.075), 20, 40)
    const bodySize = clampValue(Math.round(gridW * 0.027), 11, 16)
    ctx.fillStyle = '#eaf5ff'
    ctx.font = '800 ' + titleSize + 'px ' + sans
    ctx.fillText(state.status === 'ready' ? 'PULSEGRID' : 'RUN COMPLETE', cx, cy - titleSize * 0.7)
    ctx.font = '600 ' + bodySize + 'px ' + sans
    ctx.fillStyle = 'rgba(206, 228, 248, 0.92)'
    if (state.status === 'ready') {
      ctx.fillText('Collect the signal. Dodge the noise. Keep the combo alive.', cx, cy + bodySize * 0.2)
      ctx.fillStyle = 'rgba(151, 187, 219, 0.9)'
      ctx.fillText('Press START RUN, then click the board. WASD / arrows or drag to steer.', cx, cy + bodySize * 1.6)
    } else {
      ctx.fillStyle = '#ffe066'
      ctx.font = '700 ' + Math.round(bodySize * 1.45) + 'px ' + mono
      ctx.fillText('SCORE ' + state.score, cx, cy + bodySize * 0.3)
      ctx.fillStyle = 'rgba(206, 228, 248, 0.9)'
      ctx.font = '600 ' + bodySize + 'px ' + sans
      ctx.fillText(state.collected + ' signals collected  ·  peak combo x' + state.maxCombo + '  ·  ' + formatSeconds(state.elapsedMs + 0).replace('s', '') + 's elapsed', cx, cy + bodySize * 1.45)
      ctx.fillStyle = 'rgba(151, 187, 219, 0.9)'
      ctx.fillText('Press RUN AGAIN to send another run.', cx, cy + bodySize * 2.45)
    }
    ctx.restore()
  }
}

const STYLE = `
.pg-root {
  --pg-panel: var(--aios-surface-elevated, #0d1c30);
  --pg-border: var(--aios-border-subtle, rgba(125, 176, 226, 0.22));
  --pg-text: var(--aios-text-primary, #e8f2ff);
  --pg-muted: var(--aios-text-secondary, #9fb3c8);
  --pg-accent: var(--aios-accent, #38bdf8);
  box-sizing: border-box;
  width: 100%;
  color: var(--pg-text);
  font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 2px 2px 18px;
}
.pg-root *, .pg-root *::before, .pg-root *::after { box-sizing: border-box; }
.pg-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; }
.pg-kicker { display: block; font-size: 10px; letter-spacing: 0.16em; font-weight: 700; color: var(--pg-accent); margin-bottom: 4px; text-transform: uppercase; }
.pg-title { margin: 0; font-size: clamp(24px, 4vw, 34px); line-height: 1.05; letter-spacing: -0.02em; font-weight: 800; }
.pg-sub { margin: 6px 0 0; font-size: 13px; line-height: 1.45; color: var(--pg-muted); max-width: 58ch; }
.pg-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.pg-btn { appearance: none; border: 1px solid var(--pg-border); background: var(--pg-panel); color: var(--pg-text); font: inherit; font-size: 13px; font-weight: 700; padding: 9px 13px; border-radius: 10px; cursor: pointer; }
.pg-btn:hover { border-color: var(--pg-accent); }
.pg-btn:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 2px; }
.pg-btn-primary { background: var(--pg-accent); border-color: var(--pg-accent); color: #04121f; }
.pg-grid { display: flex; flex-direction: column; gap: 12px; }
.pg-canvas { display: block; width: 100%; aspect-ratio: 15 / 10.2; background: #07111f; border: 1px solid var(--pg-border); border-radius: 14px; touch-action: none; cursor: crosshair; outline: none; }
.pg-canvas:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 3px; }
.pg-hint { margin: 0; font-size: 11.5px; line-height: 1.5; color: var(--pg-muted); }
.pg-result { border: 1px solid var(--pg-border); border-radius: 10px; background: rgba(56, 189, 248, 0.12); background: color-mix(in srgb, var(--pg-accent) 12%, transparent); padding: 10px 12px; font-size: 13px; line-height: 1.45; }
.pg-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; align-items: start; }
.pg-card { border: 1px solid var(--pg-border); border-radius: 14px; background: var(--pg-panel); padding: 13px 14px; min-width: 0; }
.pg-card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.pg-card h2 { margin: 0; font-size: 13px; font-weight: 800; letter-spacing: 0.01em; }
.pg-card-head h2 { margin: 0; }
.pg-pill { font-size: 9px; font-weight: 800; letter-spacing: 0.12em; padding: 3px 6px; border-radius: 999px; border: 1px solid var(--pg-border); color: var(--pg-muted); white-space: nowrap; }
.pg-label { display: block; font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--pg-muted); margin: 4px 0 5px; }
.pg-input { width: 100%; font: inherit; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: var(--pg-text); background: rgba(52, 84, 120, 0.16); border: 1px solid var(--pg-border); border-radius: 9px; padding: 8px 10px; }
.pg-input:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 1px; }
.pg-input:disabled { opacity: 0.6; }
.pg-note { margin: 8px 0 0; font-size: 11.5px; line-height: 1.5; color: var(--pg-muted); }
.pg-note-accent { color: var(--pg-text); }
.pg-board { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.pg-board-row { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 7px; align-items: baseline; padding: 5px 0; border-bottom: 1px dashed var(--pg-border); font-size: 12px; }
.pg-board-row:last-child { border-bottom: 0; }
.pg-rank { font-size: 10px; font-weight: 800; color: var(--pg-muted); font-variant-numeric: tabular-nums; }
.pg-callsign { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; letter-spacing: 0.03em; }
.pg-score { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-weight: 700; font-variant-numeric: tabular-nums; }
.pg-empty { padding: 6px 0; font-size: 12px; color: var(--pg-muted); }
.pg-list { margin: 8px 0 0; padding-left: 17px; font-size: 12px; line-height: 1.6; color: var(--pg-muted); }
.pg-list li::marker { color: var(--pg-accent); }
.pg-list strong { color: var(--pg-text); }
@media (max-width: 520px) {
  .pg-head { align-items: flex-start; }
  .pg-actions { width: 100%; }
  .pg-actions .pg-btn { flex: 1 1 auto; }
}
`

function PulsegridApp(props) {
  const appTitle = props && props.app && props.app.title ? props.app.title : 'Pulsegrid'
  const canvasRef = React.useRef(null)
  const gameRef = React.useRef(null)
  const keysRef = React.useRef(new Set())
  const pointerRef = React.useRef({ active: false, x: 0, y: 0 })
  const runIdRef = React.useRef(null)
  const submittedRef = React.useRef(false)
  const callsignRef = React.useRef(defaultCallsign())
  const copiedTimerRef = React.useRef(0)
  const mountedRef = React.useRef(true)

  const [phase, setPhase] = React.useState('ready')
  const [result, setResult] = React.useState(null)
  const [scores, setScores] = React.useState([])
  const [boardMode, setBoardMode] = React.useState(API_BASE ? 'cloud' : 'local')
  const [boardNote, setBoardNote] = React.useState(API_BASE ? 'Loading the cloud leaderboard...' : 'Local demo board: scores stay in this browser. Set PULSEGRID_API_BASE and rebuild to use the Worker.')
  const [callsign, setCallsign] = React.useState(() => callsignRef.current)
  const [submitNote, setSubmitNote] = React.useState('')
  const [copied, setCopied] = React.useState('')

  async function refreshBoard() {
    if (!API_BASE) {
      if (!mountedRef.current) return
      setScores(readLocalScores())
      setBoardMode('local')
      return
    }
    try {
      const response = await fetch(API_BASE + '/api/leaderboard?limit=' + MAX_BOARD_ROWS, { headers: { accept: 'application/json' } })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const data = await response.json()
      if (!mountedRef.current) return
      setScores(Array.isArray(data.scores) ? data.scores.slice(0, MAX_BOARD_ROWS) : [])
      setBoardMode('cloud')
      setBoardNote('Cloud leaderboard: top ' + MAX_BOARD_ROWS + '. Public callsigns only; no sign-in.')
    } catch (_error) {
      if (!mountedRef.current) return
      setScores(readLocalScores())
      setBoardMode('local')
      setBoardNote('Cloud board unreachable; showing this browser’s local scores instead.')
    }
  }

  async function postScore(run) {
    const cleanCallsign = normalizeCallsign(callsignRef.current)
    const localEntry = {
      callsign: cleanCallsign || 'PILOT',
      score: run.score,
      collected: run.collected,
      durationMs: run.durationMs,
      createdAt: new Date().toISOString(),
    }
    if (!isValidCallsign(cleanCallsign)) {
      saveLocalScore(localEntry)
      if (mountedRef.current) {
        setScores(readLocalScores())
        setSubmitNote('Callsign must be 3–16 letters, digits, spaces, “_” or “-”. Run saved to this browser only.')
      }
      return
    }
    if (!API_BASE) {
      const saved = saveLocalScore(localEntry)
      if (!mountedRef.current) return
      setScores(readLocalScores())
      setSubmitNote(saved ? 'Saved to this browser’s demo board. No Worker configured.' : 'Could not write local storage; the run stays in this window only.')
      return
    }
    try {
      const response = await fetch(API_BASE + '/api/scores', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          callsign: cleanCallsign,
          score: run.score,
          collected: run.collected,
          durationMs: run.durationMs,
          clientRunId: runIdRef.current || makeRunId(),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error((data && data.message) || 'HTTP ' + response.status)
      saveLocalScore(localEntry)
      if (mountedRef.current) {
        setSubmitNote(data && data.duplicate ? 'This run was already posted to the cloud board.' : 'Score posted to the cloud leaderboard.')
      }
      await refreshBoard()
    } catch (_error) {
      saveLocalScore(localEntry)
      if (!mountedRef.current) return
      setScores(readLocalScores())
      setBoardMode('local')
      setBoardNote('Cloud submit failed; showing this browser’s local scores.')
      setSubmitNote('Cloud board unavailable. Run saved locally; try again after the Worker is reachable.')
    }
  }

  function startRun() {
    const seed = ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0
    const game = startGame(createGame(seed))
    gameRef.current = game
    runIdRef.current = makeRunId()
    submittedRef.current = false
    keysRef.current.clear()
    pointerRef.current.active = false
    setResult(null)
    setSubmitNote('')
    setCopied('')
    if (copiedTimerRef.current) {
      window.clearTimeout(copiedTimerRef.current)
      copiedTimerRef.current = 0
    }
    setPhase('playing')
    try {
      if (canvasRef.current) canvasRef.current.focus({ preventScroll: true })
    } catch (_error) { /* focus is best-effort */ }
  }

  function buildBrief() {
    const state = gameRef.current
    const lines = ['Pulsegrid run brief', 'App: ' + appTitle + ' (AI OS Desktop plugin)', '']
    if (state) {
      lines.push(
        'Status: ' + state.status,
        'Score: ' + state.score,
        'Signals collected: ' + state.collected,
        'Combo: x' + state.combo + ' (peak recorded x' + state.maxCombo + ')',
        'Lives: ' + state.lives + '/' + MAX_LIVES,
        'Time left: ' + formatSeconds(state.timeLeftMs),
        'Duration: ' + formatSeconds(state.elapsedMs),
        'Leaderboard mode: ' + (API_BASE ? 'Cloudflare Worker configured' : 'local demo only'),
        '',
      )
    }
    lines.push(
      'Please act as my game co-pilot. If you can access the Pulsegrid repository files, read examples/pulsegrid/src/game-core.js, examples/pulsegrid/src/client-ui.js, and examples/pulsegrid/README.md, then suggest one concrete improvement to feel or clarity. If I ask you to change code, edit those sources, run the Pulsegrid tests, and rebuild client.js with the build script. If you cannot see the files, tell me what you need rather than guessing. Do not deploy or spend money without my explicit approval.',
    )
    return lines.join('\n')
  }

  async function copyBrief() {
    const text = buildBrief()
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text)
      } else {
        throw new Error('clipboard unavailable')
      }
      if (!mountedRef.current) return
      setCopied('Copied — paste into the Chat Assistant')
    } catch (_error) {
      if (mountedRef.current) setCopied('Copy failed — open the README for the brief')
    }
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current)
    copiedTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setCopied('')
      copiedTimerRef.current = 0
    }, 2400)
  }

  function updatePointer(event) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const pixelX = (event.clientX - rect.left) * (canvas.width / rect.width)
    const pixelY = (event.clientY - rect.top) * (canvas.height / rect.height)
    const layout = computeLayout(canvas.width, canvas.height)
    pointerRef.current.x = (pixelX - layout.ox) / layout.cell - 0.5
    pointerRef.current.y = (pixelY - layout.oy) / layout.cell - 0.5
  }

  function handlePointerDown(event) {
    if (phase !== 'playing') return
    const canvas = canvasRef.current
    if (!canvas) return
    try { canvas.focus({ preventScroll: true }) } catch (_error) { /* best-effort */ }
    try { canvas.setPointerCapture(event.pointerId) } catch (_error) { /* not fatal */ }
    pointerRef.current.active = true
    updatePointer(event)
    event.preventDefault()
  }

  function handlePointerMove(event) {
    if (!pointerRef.current.active) return
    updatePointer(event)
    event.preventDefault()
  }

  function handlePointerEnd(event) {
    pointerRef.current.active = false
    try {
      const canvas = canvasRef.current
      if (canvas && event.pointerId !== undefined) canvas.releasePointerCapture(event.pointerId)
    } catch (_error) { /* not fatal */ }
  }

  function handleKeyDown(event) {
    const direction = KEY_DIRECTIONS[event.code]
    if (direction) {
      if (phase === 'playing') {
        event.preventDefault()
        keysRef.current.add(event.code)
      }
      return
    }
    if ((event.code === 'Enter' || event.code === 'Space') && phase !== 'playing') {
      event.preventDefault()
      startRun()
    }
  }

  function handleKeyUp(event) {
    keysRef.current.delete(event.code)
  }

  function handleBlur() {
    keysRef.current.clear()
    pointerRef.current.active = false
  }

  React.useEffect(() => {
    mountedRef.current = true
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const context = canvas.getContext('2d')
    if (!context) return undefined
    if (!gameRef.current) gameRef.current = createGame((Date.now() ^ 0x5bd1e995) >>> 0)
    refreshBoard()

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const width = Math.max(240, Math.round(rect.width * dpr))
      const height = Math.max(160, Math.round((rect.height || rect.width * (10.2 / 15)) * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
    }
    resize()
    let observer = null
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(resize)
      observer.observe(canvas)
    } else {
      window.addEventListener('resize', resize)
    }

    let raf = 0
    let last = performance.now()
    const frame = (now) => {
      const state = gameRef.current
      if (state && state.status === 'playing') {
        const dt = clampValue(now - last, 0, 50)
        let input = { x: 0, y: 0 }
        if (pointerRef.current.active) {
          const dx = pointerRef.current.x - state.player.x
          const dy = pointerRef.current.y - state.player.y
          const distance = Math.hypot(dx, dy)
          if (distance > 0.1) input = { x: dx / distance, y: dy / distance }
        } else if (keysRef.current.size > 0) {
          for (const code of keysRef.current) {
            const direction = KEY_DIRECTIONS[code]
            if (direction) {
              input.x += direction.x
              input.y += direction.y
            }
          }
        }
        stepGame(state, input, dt)
        if (state.status === 'over' && !submittedRef.current) {
          submittedRef.current = true
          const finalResult = resultOf(state)
          setResult(finalResult)
          setPhase('over')
          keysRef.current.clear()
          pointerRef.current.active = false
          postScore(finalResult)
        }
      }
      last = now
      drawGame(context, state || createGame(1), canvas, now)
      raf = window.requestAnimationFrame(frame)
    }
    raf = window.requestAnimationFrame(frame)

    return () => {
      mountedRef.current = false
      window.cancelAnimationFrame(raf)
      if (observer) observer.disconnect()
      else window.removeEventListener('resize', resize)
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current)
        copiedTimerRef.current = 0
      }
    }
  }, [])

  const buttonLabel = phase === 'playing' ? 'Restart run' : phase === 'over' ? 'Run again' : 'Start run'
  const note = copied || ''

  return h('div', { className: 'pg-root', 'data-aios-game': 'pulsegrid' },
    h('style', null, STYLE),
    h('header', { className: 'pg-head' },
      h('div', null,
        h('span', { className: 'pg-kicker' }, 'AI OS ARCADE / REFERENCE SLICE'),
        h('h1', { className: 'pg-title' }, appTitle),
        h('p', { className: 'pg-sub' }, 'Collect the signal. Dodge the noise. Keep the combo alive. The native Chat Assistant sits beside this board — it does not read your live run or this screen automatically, so copy the run brief and paste it into the chat when you want help.')
      ),
      h('div', { className: 'pg-actions' },
        h('button', { type: 'button', className: 'pg-btn pg-btn-primary', onClick: startRun, 'data-testid': 'pulsegrid-start' }, buttonLabel),
        h('button', { type: 'button', className: 'pg-btn', onClick: copyBrief, 'data-testid': 'pulsegrid-copy-brief' }, note || 'Copy run brief for chat')
      )
    ),
    h('div', { className: 'pg-grid' },
      h('div', null,
        h('canvas', {
          ref: canvasRef,
          className: 'pg-canvas',
          tabIndex: 0,
          role: 'application',
          'aria-label': 'Pulsegrid board. Collect the yellow signal, avoid red and orange hazards. Use arrow keys or WASD after clicking the board, or drag inside the board. Press Enter or Space when the board is focused to start or restart.',
          'aria-describedby': 'pg-help',
          onKeyDown: handleKeyDown,
          onKeyUp: handleKeyUp,
          onBlur: handleBlur,
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: handlePointerEnd,
          onPointerCancel: handlePointerEnd,
          onContextMenu: (event) => event.preventDefault(),
        }),
        h('p', { className: 'pg-hint', id: 'pg-help' }, 'Click the board to focus it. Move with arrow keys or WASD; drag inside the board for pointer/touch steering. Keys only reach the game while the board has focus, so typing in the Chat Assistant stays with the assistant.'),
        result ? h('div', { className: 'pg-result', role: 'status' }, 'Run complete: ', h('strong', null, result.score), ' points from ' + result.collected + ' signals (peak combo x' + result.maxCombo + ', ' + formatSeconds(result.durationMs) + ').') : null
      ),
      h('div', { className: 'pg-side' },
        h('section', { className: 'pg-card', 'aria-labelledby': 'pg-board-title' },
          h('div', { className: 'pg-card-head' },
            h('h2', { id: 'pg-board-title' }, 'Signal board'),
            h('span', { className: 'pg-pill' }, boardMode === 'cloud' ? 'WORKER + D1' : 'LOCAL DEMO')
          ),
          h('label', { className: 'pg-label', htmlFor: 'pg-callsign' }, 'Public callsign (3–16 chars)'),
          h('input', {
            id: 'pg-callsign',
            className: 'pg-input',
            value: callsign,
            maxLength: 16,
            disabled: phase === 'playing',
            spellCheck: false,
            autoComplete: 'off',
            onChange: (event) => {
              const next = event.target.value
              setCallsign(next)
              callsignRef.current = next
            },
          }),
          h('p', { className: 'pg-note' }, 'Callsigns are public. Do not use your real name. This board keeps only callsign, score, signals, duration and time.'),
          h('ol', { className: 'pg-board', 'aria-label': 'Leaderboard' },
            scores.length > 0
              ? scores.map((entry, index) => h('li', { className: 'pg-board-row', key: (entry.createdAt || '') + '-' + index },
                h('span', { className: 'pg-rank' }, String(index + 1).padStart(2, '0')),
                h('span', { className: 'pg-callsign' }, entry.callsign),
                h('span', { className: 'pg-score' }, String(entry.score))
              ))
              : h('li', { className: 'pg-empty' }, 'No runs yet. Be the first signal.')
          ),
          h('p', { className: 'pg-note' }, boardNote),
          submitNote ? h('p', { className: 'pg-note pg-note-accent', role: 'status' }, submitNote) : null
        ),
        h('section', { className: 'pg-card', 'aria-labelledby': 'pg-how-title' },
          h('h2', { id: 'pg-how-title' }, 'How it plays'),
          h('ul', { className: 'pg-list' },
            h('li', null, h('strong', null, 'Gold signal: '), 'collect it for 100 × your combo and +1.5s on the clock.'),
            h('li', null, h('strong', null, 'Combo: '), 'each collect raises the multiplier, up to x5. Let 5s pass without a collect and it resets.'),
            h('li', null, h('strong', null, 'Noise: '), 'red diamonds are fixed; orange sweepers patrol and bounce. A hit costs one of three lives and resets the combo.'),
            h('li', null, h('strong', null, 'Run ends: '), 'the clock reaches zero or all three lives are gone. Your score posts automatically.'),
            h('li', null, h('strong', null, 'Chat Assistant: '), 'use “Copy run brief for chat”, paste it into the pane on the left, and ask for a rules change, a bug fix or a new mechanic.')
          )
        )
      )
    )
  )
}

return {
  inject: ['slots', 'aiosDesktopApps'],
  apply(ctx) {
    ctx.effect(() => ctx.aiosDesktopApps.register({
      id: 'pulsegrid',
      title: 'Pulsegrid',
      description: 'Reference AI OS game plugin: a neon signal-runner arcade beside the native Chat Assistant, with an optional Cloudflare Worker leaderboard.',
      tone: 'brand',
      glyph: 'app',
      launch: {
        kind: 'window',
        defaultSize: { w: 1040, h: 720 },
        render: (props) => h(PulsegridApp, props),
      },
    }), 'pulsegrid.tile')
  },
}

  },
})
