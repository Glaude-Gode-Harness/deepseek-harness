import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  startGame,
  stepGame,
  normalizeInput,
  resultOf,
  GRID_COLS,
  GRID_ROWS,
  START_MS,
  MAX_MS,
  MAX_LIVES,
  MAX_COMBO,
} from '../src/game-core.js'

function advance(state, ms, input = { x: 0, y: 0 }) {
  let remaining = ms
  while (remaining > 0) {
    const chunk = Math.min(50, remaining)
    stepGame(state, input, chunk)
    remaining -= chunk
  }
  return state
}

function quietGame(seed = 7) {
  const state = startGame(createGame(seed))
  state.staticHazards = []
  state.sweepers = []
  return state
}

test('createGame is deterministic for a seed and produces valid, separated entities', () => {
  const a = createGame(424242)
  const b = createGame(424242)
  assert.deepEqual(a, b)
  assert.equal(a.status, 'ready')
  assert.equal(a.lives, MAX_LIVES)
  assert.equal(a.score, 0)
  assert.equal(a.timeLeftMs, START_MS)
  assert.equal(a.player.x, 7)
  assert.equal(a.player.y, 4)

  for (const seed of [1, 2, 3, 42, 2026, 424242]) {
    const state = createGame(seed)
    assert.equal(state.staticHazards.length, 3, 'seed ' + seed)
    assert.equal(state.sweepers.length, 2, 'seed ' + seed)
    for (const hazard of state.staticHazards) {
      assert.ok(hazard.x >= 0 && hazard.x <= GRID_COLS - 1)
      assert.ok(hazard.y >= 0 && hazard.y <= GRID_ROWS - 1)
      assert.ok(Math.hypot(hazard.x - state.player.x, hazard.y - state.player.y) >= 3.0, 'safe start seed ' + seed)
    }
    for (const sweeper of state.sweepers) {
      assert.ok(sweeper.x >= 0 && sweeper.x <= GRID_COLS - 1)
      assert.ok(sweeper.y >= 0 && sweeper.y <= GRID_ROWS - 1)
      assert.notEqual(sweeper.vx, 0)
      assert.notEqual(sweeper.vy, 0)
      assert.ok(Math.hypot(sweeper.x - state.player.x, sweeper.y - state.player.y) >= 3.5, 'safe start seed ' + seed)
    }
    assert.ok(state.pulse.x >= 0 && state.pulse.x <= GRID_COLS - 1)
    assert.ok(state.pulse.y >= 0 && state.pulse.y <= GRID_ROWS - 1)
    assert.ok(Math.hypot(state.pulse.x - state.player.x, state.pulse.y - state.player.y) >= 2.0, 'pickup not on player seed ' + seed)
  }
  const c = createGame(1)
  const d = createGame(2)
  assert.notDeepEqual([c.pulse, c.staticHazards, c.sweepers], [d.pulse, d.staticHazards, d.sweepers])
})

test('input is normalised so diagonals are not faster than straight lines', () => {
  assert.deepEqual(normalizeInput({ x: 1, y: 0 }), { x: 1, y: 0 })
  assert.deepEqual(normalizeInput({ x: 0, y: 0 }), { x: 0, y: 0 })
  const diagonal = normalizeInput({ x: 1, y: 1 })
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-12)
  assert.ok(Math.abs(diagonal.x - Math.SQRT1_2) < 1e-12)
  assert.deepEqual(normalizeInput({ x: 'bad', y: null }), { x: 0, y: 0 })
  assert.deepEqual(normalizeInput(null), { x: 0, y: 0 })
})

test('movement is clamped to the arena and ready/over states ignore input', () => {
  const state = quietGame()
  advance(state, 10000, { x: 1, y: 0 })
  assert.equal(state.player.x, GRID_COLS - 1)
  advance(state, 10000, { x: -1, y: 0 })
  assert.equal(state.player.x, 0)
  advance(state, 10000, { x: 0, y: -1 })
  assert.equal(state.player.y, 0)
  advance(state, 10000, { x: 0, y: 1 })
  assert.equal(state.player.y, GRID_ROWS - 1)

  const ready = createGame(5)
  const before = ready.elapsedMs
  stepGame(ready, { x: 1, y: 0 }, 500)
  assert.equal(ready.status, 'ready')
  assert.equal(ready.elapsedMs, before)

  const over = quietGame()
  over.status = 'over'
  const overElapsed = over.elapsedMs
  advance(over, 500, { x: 1, y: 0 })
  assert.equal(over.elapsedMs, overElapsed)
})

test('collecting the signal scores 100 x combo, extends the clock and respawns away from hazards', () => {
  const state = quietGame()
  state.staticHazards = [{ x: 1, y: 1 }, { x: 13, y: 1 }, { x: 7, y: 1 }]
  state.sweepers = [{ x: 1.2, y: 7.2, vx: 0.5, vy: -0.5 }, { x: 13.2, y: 7.2, vx: -0.5, vy: -0.5 }]
  state.pulse = { x: state.player.x, y: state.player.y }
  const startTime = state.timeLeftMs
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.score, 100)
  assert.equal(state.collected, 1)
  assert.equal(state.combo, 2)
  assert.equal(state.maxCombo, 2)
  assert.equal(state.lastGain, 100)
  assert.equal(state.comboTimerMs, 5000)
  assert.equal(state.timeLeftMs, startTime - 16 + 1500)
  assert.ok(state.fx.collect > 0)
  assert.ok(Math.hypot(state.pulse.x - state.player.x, state.pulse.y - state.player.y) >= 2.0)
  for (const hazard of state.staticHazards.concat(state.sweepers)) {
    assert.ok(Math.hypot(state.pulse.x - hazard.x, state.pulse.y - hazard.y) >= 1.0, 'pickup not on a hazard')
  }
})

test('combo climbs to x5, each collect uses the multiplier earned so far, and the clock caps at 60s', () => {
  const state = quietGame(11)
  const expected = [100, 200, 300, 400, 500, 500]
  let total = 0
  for (const gain of expected) {
    state.pulse = { x: state.player.x, y: state.player.y }
    stepGame(state, { x: 0, y: 0 }, 16)
    total += gain
    assert.equal(state.score, total)
  }
  assert.equal(state.collected, 6)
  assert.equal(state.combo, MAX_COMBO)
  assert.equal(state.maxCombo, MAX_COMBO)
  assert.equal(state.timeLeftMs, START_MS + 6 * (1500 - 16))
  for (let i = 0; i < 6; i += 1) {
    state.pulse = { x: state.player.x, y: state.player.y }
    stepGame(state, { x: 0, y: 0 }, 16)
  }
  assert.equal(state.timeLeftMs, MAX_MS)
})

test('the combo resets after 5s without a collect', () => {
  const state = quietGame(13)
  state.pulse = { x: state.player.x, y: state.player.y }
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.combo, 2)
  assert.equal(state.comboTimerMs, 5000)
  advance(state, 4900)
  assert.equal(state.combo, 2)
  assert.ok(state.comboTimerMs > 0)
  advance(state, 120)
  assert.equal(state.combo, 1)
  assert.equal(state.comboTimerMs, 0)
})

test('a hazard hit costs one life, grants invulnerability, and resets the combo', () => {
  const state = quietGame(17)
  state.pulse = { x: state.player.x, y: state.player.y }
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.combo, 2)
  state.staticHazards = [{ x: state.player.x, y: state.player.y }]
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.lives, MAX_LIVES - 1)
  assert.equal(state.combo, 1)
  assert.equal(state.comboTimerMs, 0)
  assert.equal(state.invulnMs, 1200)
  assert.ok(state.fx.hit > 0)
  const livesAfterHit = state.lives
  advance(state, 300)
  assert.equal(state.lives, livesAfterHit, 'invulnerable while the timer runs')
  state.invulnMs = 0
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.lives, MAX_LIVES - 2)
})

test('losing the last life ends the run; further steps are ignored', () => {
  const state = quietGame(19)
  state.lives = 1
  state.staticHazards = [{ x: state.player.x, y: state.player.y }]
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.equal(state.lives, 0)
  assert.equal(state.status, 'over')
  const elapsed = state.elapsedMs
  stepGame(state, { x: 1, y: 0 }, 16)
  assert.equal(state.elapsedMs, elapsed)
  assert.equal(state.status, 'over')
  const result = resultOf(state)
  assert.equal(result.status, 'over')
  assert.equal(result.score, state.score)
  assert.equal(result.collected, state.collected)
  assert.equal(result.durationMs, Math.max(1000, Math.round(elapsed)))
})

test('the clock reaching zero ends the run', () => {
  const state = quietGame(23)
  state.timeLeftMs = 10
  stepGame(state, { x: 0, y: 0 }, 20)
  assert.equal(state.status, 'over')
  assert.equal(state.timeLeftMs, 0)
  assert.ok(state.elapsedMs > 0)
})

test('the run has a 60s hard cap even if pickups keep extending the clock', () => {
  const state = quietGame(27)
  state.timeLeftMs = 59000
  state.elapsedMs = 59950
  advance(state, 100)
  assert.equal(state.status, 'over')
  assert.equal(state.elapsedMs, 60000)
  assert.ok(resultOf(state).durationMs <= 60000)
})

test('sweepers bounce off the arena walls and remain in bounds', () => {
  const state = quietGame(29)
  state.sweepers = [{ x: GRID_COLS - 1, y: 4, vx: 2, vy: 0 }]
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.ok(state.sweepers[0].x < GRID_COLS - 1)
  assert.ok(state.sweepers[0].x >= 0)
  assert.ok(state.sweepers[0].vx < 0)
  assert.equal(state.sweepers[0].y, 4)

  state.sweepers = [{ x: 4, y: 0, vx: 0, vy: -2 }]
  stepGame(state, { x: 0, y: 0 }, 16)
  assert.ok(state.sweepers[0].y > 0)
  assert.ok(state.sweepers[0].vy > 0)
})

test('a large frame delta is clamped to 50ms so a tab switch cannot tunnel hazards', () => {
  const state = quietGame(31)
  state.pulse = { x: GRID_COLS - 1, y: GRID_ROWS - 1 }
  state.player.x = 0
  state.player.y = 0
  stepGame(state, { x: 1, y: 0 }, 5000)
  assert.ok(state.player.x <= 0 + 5.2 * 0.05 + 1e-9)
  assert.equal(state.elapsedMs, 50)
  assert.equal(state.timeLeftMs, START_MS - 50)
})
