import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '../src/game')

function loadModules() {
  const context = { console, module: { exports: {} }, exports: {}, globalThis: null }
  context.window = context
  vm.createContext(context)
  for (const file of ['physics.js', 'deliveries.js', 'tricks.js']) {
    vm.runInContext(fs.readFileSync(path.join(GAME, file), 'utf8'), context, { filename: file })
  }
  return { Physics: context.WillRunPhysics, Deliveries: context.WillRunDeliveries, Tricks: context.WillRunTricks }
}

const { Physics, Deliveries, Tricks } = loadModules()

function advance(sim, seconds, input) {
  const steps = Math.round(seconds * 60)
  for (let i = 0; i < steps; i += 1) {
    sim.step(1 / 60, typeof input === 'function' ? input(i, sim.state) : input)
    if (sim.state.crashed) break
  }
  return sim.state
}

function headingAt(pitch) {
  const sim = new Physics({ roadHalfWidth: 1000, pointsPerSecond: 1 })
  sim.state.speed = 14
  // Hold speed and pitch constant so only the steering-authority factor varies.
  for (let i = 0; i < 180; i += 1) {
    sim.state.speed = 14
    sim.state.pitch = pitch
    sim.state.pitchRate = 0
    sim.step(1 / 60, { throttle: 0, steer: 1 })
  }
  return sim.state.heading
}

test('full throttle enters the sweet spot, then loop-outs around four seconds', () => {
  const sim = new Physics({ roadHalfWidth: 5.1, pointsPerSecond: 1 })
  const marks = {}
  let crashAt = null
  for (let i = 0; i < 60 * 10; i += 1) {
    sim.step(1 / 60, { throttle: 1, steer: 0 })
    const t = (i + 1) / 60
    for (const [key, value] of Object.entries({ ten: 10, sweetMin: 60, sweetMax: 70, loop: 102 })) {
      if (marks[key] === undefined && sim.state.pitch >= value) marks[key] = t
    }
    if (sim.state.crashed) { crashAt = t; break }
  }
  assert.ok(marks.sweetMin > 2.2 && marks.sweetMin < 3.2, 'sweet spot entry ' + marks.sweetMin)
  assert.ok(marks.sweetMax > marks.sweetMin && marks.sweetMax < 3.4, 'sweet spot exit ' + marks.sweetMax)
  assert.ok(marks.loop > 3.6 && marks.loop < 4.6, 'loop angle ' + marks.loop)
  assert.ok(crashAt !== null && crashAt < 4.6)
  assert.equal(sim.state.crashReason, 'loop-out')
  assert.equal(sim.state.liveScore, 0)
})

test('a fixed feathering policy can hold the 60–70° sweet spot for a long wheelie', () => {
  const sim = new Physics({ roadHalfWidth: 5.1, pointsPerSecond: 1 })
  let sweetTime = 0
  let wheelieTime = 0
  let maxSweetPitch = 0
  let minSweetPitch = 999
  for (let i = 0; i < 60 * 20; i += 1) {
    const p = sim.state.pitch
    const throttle = i < 30 ? 1 : p >= 66 ? 0 : p <= 62 ? 1 : 0
    sim.step(1 / 60, { throttle, steer: 0 })
    if (sim.state.sweetSpot) {
      sweetTime += 1 / 60
      maxSweetPitch = Math.max(maxSweetPitch, sim.state.pitch)
      minSweetPitch = Math.min(minSweetPitch, sim.state.pitch)
    }
    if (sim.state.wheelieActive) wheelieTime += 1 / 60
  }
  assert.equal(sim.state.crashed, false)
  assert.ok(sweetTime > 12, 'sweet time ' + sweetTime)
  assert.ok(wheelieTime > 16, 'wheelie time ' + wheelieTime)
  assert.ok(maxSweetPitch <= 70.01 && minSweetPitch >= 60, `sweet pitch range ${minSweetPitch}–${maxSweetPitch}`)
  assert.ok(sim.state.speed > 12, 'maintains speed ' + sim.state.speed)
  assert.ok(sim.state.liveScore > 10, 'accrues live cash ' + sim.state.liveScore)
  assert.equal(sim.state.bankedScore, 0, 'unbanked until a clean landing')
})

test('a clean landing after a sweet-spot wheelie banks the live cash', () => {
  const sim = new Physics({ roadHalfWidth: 5.1, pointsPerSecond: 1 })
  let inSweet = 0
  let t = 0
  // Ride into the sweet spot and hold it for ~3 seconds.
  for (let i = 0; i < 60 * 20; i += 1) {
    const p = sim.state.pitch
    const throttle = i < 20 ? 1 : p >= 66 ? 0 : p <= 62 ? 1 : 0
    sim.step(1 / 60, { throttle, steer: 0 })
    t += 1 / 60
    if (sim.state.sweetSpot) inSweet += 1 / 60
    if (t > 1 && inSweet >= 3) break
  }
  const liveAtRelease = sim.state.liveScore
  assert.ok(liveAtRelease > 0)
  let bankedAt = null
  let bankAmount = 0
  for (let i = 0; i < 60 * 20; i += 1) {
    const result = sim.step(1 / 60, { throttle: 0, steer: 0 })
    t += 1 / 60
    for (const event of result.events) {
      if (event.type === 'bank') { bankedAt = t; bankAmount = event.amount }
    }
    if (bankedAt !== null) break
  }
  assert.ok(bankedAt !== null, 'bank event fired')
  assert.ok(bankAmount > 0 && bankAmount >= Math.floor(liveAtRelease), 'banked ' + bankAmount + ' live at release ' + liveAtRelease)
  assert.equal(sim.state.bankedScore, bankAmount)
  assert.equal(sim.state.liveScore, 0)
  assert.equal(sim.state.pitch, 0)
})

test('wheelieing only mildly reduces steering authority; road edges still crash', () => {
  const h0 = headingAt(0)
  const h60 = headingAt(60)
  const h102 = headingAt(102)
  assert.ok(h0 > h60 && h60 > h102)
  const dropAtSweet = (h0 - h60) / h0
  const dropAtLoop = (h0 - h102) / h0
  assert.ok(dropAtSweet > 0.03 && dropAtSweet < 0.12, 'sweet steering drop ' + dropAtSweet)
  assert.ok(dropAtLoop > 0.08 && dropAtLoop < 0.2, 'loop steering drop ' + dropAtLoop)

  const edge = new Physics({ roadHalfWidth: 5.1 })
  advance(edge, 6, { throttle: 1, steer: 1 })
  assert.equal(edge.state.crashed, true)
  assert.equal(edge.state.crashReason, 'road-edge')
})

test('restart keeps the wallet including negative balances; reset clears it', () => {
  const sim = new Physics()
  sim.state.bankedScore = 325
  sim.restart()
  assert.equal(sim.state.bankedScore, 325)
  assert.equal(sim.state.liveScore, 0)
  sim.state.bankedScore = -250
  sim.restart()
  assert.equal(sim.state.bankedScore, -250)
  assert.equal(sim.reset().bankedScore, 0)
})

function deliverTargets(targets) {
  return new Deliveries({ sweetMin: 60, sweetMax: 70, targetProvider: () => targets })
}

function throwAt(targets, { aim = null, pitch = 30, riderPitch = pitch } = {}) {
  const d = deliverTargets(targets)
  const rider = { distance: 0, laneX: 0, speed: 8, pitch: riderPitch, crashed: false }
  const launch = d.throwPaper(rider, aim)
  let hit = null
  let miss = null
  for (let i = 0; i < 400; i += 1) {
    const result = d.update(1 / 120, rider)
    for (const event of result.events) {
      if (event.type === 'delivery-hit') hit = event
      if (event.type === 'delivery-miss') miss = event
    }
    if (hit || miss) break
  }
  return { d, launch, hit, miss, state: { ...d.state } }
}

const sign = { id: 1, kind: 'campaign-sign', x: 0, y: 1.3, z: 12, radius: 0.75, halfSize: { x: 0.78, y: 0.49, z: 0.055 }, cashBase: 100, cashBonus: 200, label: 'Campaign sign' }
const premium = { ...sign, id: 2, cashBase: 500, cashBonus: 1000, label: 'Large campaign sign' }
const mailbox = { ...sign, id: 3, kind: 'mailbox', x: 1.5, y: 1.1, z: 10, radius: 0.45, halfSize: { x: 0.3, y: 0.19, z: 0.23 }, cashBase: 25, cashBonus: 50, label: 'Delivery' }
const carWindow = { ...sign, id: 4, kind: 'car-window', x: -2, y: 0.96, z: 9, radius: 0.725, halfSize: { x: 0.045, y: 0.215, z: 0.725 }, cashBase: -250, cashBonus: -250, label: 'Car window' }
const houseWindow = { ...sign, id: 5, kind: 'house-window', x: 3, y: 1.75, z: 14, radius: 0.875, halfSize: { x: 0.055, y: 0.875, z: 0.675 }, cashBase: -1000, cashBonus: -1000, label: 'House window' }

test('throws implement the published payout table and sweet-spot bonus', () => {
  const cases = [
    { name: 'sign', targets: [sign], aim: 1, pitch: 30, cash: 100, bonus: false },
    { name: 'sign sweet', targets: [sign], aim: 1, pitch: 65, cash: 200, bonus: true },
    { name: 'premium', targets: [premium], aim: 2, pitch: 30, cash: 500, bonus: false },
    { name: 'premium sweet', targets: [premium], aim: 2, pitch: 65, cash: 1000, bonus: true },
    { name: 'mailbox', targets: [mailbox], aim: 3, pitch: 30, cash: 25, bonus: false },
    { name: 'mailbox sweet', targets: [mailbox], aim: 3, pitch: 65, cash: 50, bonus: true },
    { name: 'car window', targets: [carWindow], aim: 4, pitch: 65, cash: -250, bonus: false },
    { name: 'house window', targets: [houseWindow], aim: 5, pitch: 65, cash: -1000, bonus: false },
  ]
  for (const c of cases) {
    const r = throwAt(c.targets, { aim: c.aim, pitch: c.pitch })
    assert.equal(r.launch.launched, true, c.name)
    assert.equal(r.launch.reason, 'aimed', c.name)
    assert.ok(r.hit, c.name + ' hit')
    assert.equal(r.hit.cashDelta, c.cash, c.name + ' cash')
    assert.equal(r.hit.bonus, c.bonus, c.name + ' bonus flag')
    assert.equal(r.state.netCash, c.cash, c.name + ' netCash')
    assert.equal(r.state.hits, 1, c.name + ' hits')
    if (c.cash < 0) assert.equal(r.state.windowsBroken, 1, c.name + ' windowsBroken')
  }
})

test('automatic selection skips penalty targets and picks the nearest positive target', () => {
  // Mailbox at z=10 is nearer than the campaign sign at z=12; auto-select picks it.
  const first = throwAt([sign, mailbox], { aim: null, pitch: 30 })
  assert.equal(first.launch.reason, 'aimed')
  assert.equal(first.hit.kind, 'mailbox')
  assert.equal(first.hit.cashDelta, 25)

  // With the sign nearer than the window, auto-select never chooses the window.
  const second = throwAt([{ ...sign, z: 9 }, carWindow], { aim: null, pitch: 30 })
  assert.equal(second.launch.reason, 'aimed')
  assert.equal(second.hit.kind, 'campaign-sign')
  assert.equal(second.hit.cashDelta, 100)
})

test('out-of-range throws are unassisted and miss; cooldown and already-hit targets cannot farm cash', () => {
  const far = throwAt([{ ...sign, z: 45 }], { aim: 1, pitch: 30 })
  assert.equal(far.launch.launched, true)
  assert.equal(far.launch.reason, 'free-throw')
  assert.equal(far.hit, null)
  assert.ok(far.miss, 'unassisted long throw misses')
  assert.equal(far.state.netCash, 0)

  const d = deliverTargets([{ ...sign }])
  const rider = { distance: 0, laneX: 0, speed: 8, pitch: 30, crashed: false }
  assert.equal(d.throwPaper(rider, 1).launched, true)
  const immediate = d.throwPaper(rider, 1)
  assert.equal(immediate.launched, false)
  assert.equal(immediate.reason, 'cooldown')
  for (let i = 0; i < 400; i += 1) { d.update(1 / 120, rider); if (d.state.hits) break }
  for (let i = 0; i < 120; i += 1) d.update(1 / 120, rider)
  assert.equal(d.state.hits, 1)
  assert.equal(d.state.netCash, 100)
  const again = d.throwPaper(rider, 1)
  assert.equal(again.launched, true, 'can throw again, but...')
  assert.equal(again.projectile.assisted, false, '...not at an already-hit target')
  for (let i = 0; i < 160; i += 1) d.update(1 / 120, rider)
  assert.equal(d.state.hits, 1, 'already-hit target cannot be farmed')
  assert.equal(d.state.netCash, 100)
})

test('trick input supports triggered moves, the double-tap trick and sitting out', () => {
  const t = new Tricks()
  assert.equal(t.trigger('Snap', 0), true)
  let state = t.update(10, 1 / 60)
  assert.equal(state.trickName, 'Snap')
  assert.equal(state.active, true)
  state = t.update(1300, 1 / 60)
  assert.equal(state.active, false)

  const d = new Tricks()
  d.keyDown('ArrowUp', 0)
  d.update(10, 1 / 60)
  d.keyDown('ArrowLeft', 100)
  d.keyUp('ArrowLeft', 150)
  d.update(160, 1 / 60)
  d.keyDown('ArrowLeft', 250)
  const doubleTap = d.update(300, 1 / 60)
  assert.equal(doubleTap.trickName, 'Knee Knocker')
  assert.equal(doubleTap.active, true)

  d.keyDown('ArrowDown', 400)
  const sat = d.update(420, 1 / 60)
  assert.equal(sat.standing, false)
  assert.equal(sat.active, false)
})
