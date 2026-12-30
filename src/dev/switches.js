import { mechanics } from '../core/mechanics.js'

// The sliders and toggles. Each change rebuilds mechanics from the game's own
// values, so switches that share a value never build on each other's leftovers.
export const DEFAULTS = Object.freeze({
  // Powerups
  infinitePowers: false,
  infiniteSurf: false,
  surfDuration: mechanics.superRun.duration,
  surfSpeedScale: 1,
  surfDrainScale: 1,
  jumpChargeScale: 1,
  jumpHeightScale: 1,
  flowLiftsJump: mechanics.flow.liftsSuperJump,
  dashChargeScale: 1,
  dashDistanceScale: 1,
  // Flow gauge
  alwaysFullFlow: false,
  flowAlwaysEnabled: false,
  flowMax: mechanics.flow.gaugeSize,
  flowGainScale: 1,
  flowBoltGain: mechanics.flow.boltPoints,
  chainWindowScale: 1,
  chainAirTime: mechanics.jump.chainAirTime,
  extraSlots: 0,
  // Physics and player
  timeScale: 1,
  noCrash: false,
  noLavaBurn: false,
  speedScale: 1,
  oldGravity: false,
  gravityScale: 1,
  flowGravityScale: 1,
  surfGravityScale: 1,
  lightFall: mechanics.falling.lightLanding,
  jumpPowerScale: 1,
  wallRunDurationScale: 1,
  // Sliding
  noSliding: false,
  slideGrade: mechanics.slope.slideGrade,
  fallGrade: mechanics.slope.fallGrade,
  slideSlowest: mechanics.slope.slowest,
  slideFastest: mechanics.slope.fastest,
  slideDrift: mechanics.slope.drift,
  slideFoothold: mechanics.slope.foothold,
  slideKickScale: 1,
  pickupRadiusScale: 1,
  // Wingsuit and glider
  anyAltitudeFlight: false,
  flightSpeedScale: 1,
  flightSinkScale: 1,
  // Camera
  cameraFov: 0,
  cameraSpeedZoom: 1,
  cameraDistance: 1,
  cameraHeight: mechanics.camera.height,
  cameraSide: 0,
  cameraThroughWalls: false,
  lookSpeed: 1,
  haze: 1,
})
const KEY = 'skybound-dev-switches'
// A charge shorter than this leaves no time to aim between minimum and full power.
const SHORTEST_CHARGE = 0.12
export const original = structuredClone(mechanics)
// How the game fell before gravity rose by half. Launch speeds go back with it.
const OLD_GRAVITY = {
  gravity: { normal: 24, flowCharge: 18 },
  jump: { wallKick: 11.4, pad: 15, swimExit: 8, edgeBonus: 2.3, edgeSpeed: 1.9 },
  superJump: { launchFactor: 48 },
}
const values = { ...DEFAULTS }

// While comparing, the game runs on its own values and yours wait here.
let comparing = false
const inUse = () => (comparing ? DEFAULTS : values)

function fill(m, s) {
  for (const group of Object.keys(original)) Object.assign(m[group], original[group])
  const scale = (group, amount, names) => {
    for (const name of names) m[group][name] *= amount
  }

  m.storage.powersAreSpent = !s.infinitePowers
  m.storage.extraSlots = s.extraSlots
  m.superRun.duration = s.surfDuration
  m.superRun.tidalLiftDuration *= s.surfDuration / original.superRun.duration
  scale('superRun', s.surfSpeedScale, ['speed'])
  scale('superRun', s.infiniteSurf ? 0 : s.surfDrainScale, [
    'drain',
    'climbDrain',
    'hillDrain',
    'rampDrain',
    'slopeJumpCost',
  ])
  scale('superJump', s.jumpHeightScale, ['stageOneHeight', 'stageTwoHeight'])
  scale('superDash', s.dashDistanceScale, ['stageOneDistance', 'stageTwoDistance'])
  for (const [name, amount] of [
    ['superJump', s.jumpChargeScale],
    ['superDash', s.dashChargeScale],
  ]) {
    const { chargeTime, stageOneTime } = original[name]
    m[name].chargeTime = Math.max(SHORTEST_CHARGE, chargeTime * amount)
    m[name].stageOneTime = (m[name].chargeTime * stageOneTime) / chargeTime
  }

  m.storage.needsPuzzle = !s.flowAlwaysEnabled
  m.flow.liftsSuperJump = s.flowLiftsJump
  m.flow.gaugeSize = s.flowMax
  m.flow.boltPoints = s.flowBoltGain * s.flowGainScale
  scale('flow', s.flowGainScale, ['chainStart', 'chainNext'])
  scale('jump', s.chainWindowScale, ['chainContact', 'fastChainContact', 'chainEnds'])
  m.jump.chainAirTime = s.chainAirTime

  m.time.scale = s.timeScale
  m.falling.canCrash = !s.noCrash
  m.falling.lightLanding = s.lightFall
  m.lava.burns = !s.noLavaBurn
  scale('movement', s.speedScale, ['walk', 'jog', 'run'])
  scale('movement', s.wallRunDurationScale, ['wallRunTime'])
  m.slope.slides = !s.noSliding
  m.slope.slideGrade = s.slideGrade
  // Falling always starts steeper than sliding. The gentler grades that end each
  // one keep their distance, so neither can flicker on and off.
  m.slope.fallGrade = Math.max(s.fallGrade, s.slideGrade + 0.1)
  m.slope.settleGrade *= m.slope.slideGrade / original.slope.slideGrade
  m.slope.catchGrade *= m.slope.fallGrade / original.slope.fallGrade
  m.slope.slowest = s.slideSlowest
  m.slope.fastest = s.slideFastest
  m.slope.drift = s.slideDrift
  m.slope.foothold = s.slideFoothold
  scale('slope', s.slideKickScale, ['kickAway', 'kickLift'])
  if (s.oldGravity)
    for (const [group, numbers] of Object.entries(OLD_GRAVITY)) Object.assign(m[group], numbers)
  for (const name of Object.keys(m.gravity)) m.gravity[name] *= s.gravityScale
  scale('gravity', s.flowGravityScale, ['flowCharge'])
  scale('gravity', s.surfGravityScale, ['superRun'])
  scale('jump', s.jumpPowerScale, ['walking', 'running', 'edgeBonus'])
  scale('pickups', s.pickupRadiusScale, ['reach', 'landedReach', 'superJumpReach'])

  if (s.anyAltitudeFlight) m.flight.minHeight = 0.01
  scale('flight', s.flightSpeedScale, [
    'wingsuitSpeed',
    'diveSpeed',
    'steepSpeed',
    'brakeSpeed',
    'gliderSpeed',
    'speedLean',
    'domeSpeed',
  ])
  scale('flight', s.flightSinkScale, [
    'wingsuitSink',
    'diveSink',
    'steepSink',
    'brakeSink',
    'gliderSink',
    'domeSink',
  ])

  m.camera.fov += s.cameraFov
  m.camera.portraitFov += s.cameraFov
  scale('camera', s.cameraSpeedZoom, ['movingFov', 'speedFov', 'superRunFov'])
  scale('camera', s.cameraDistance, ['distance', 'portraitDistance', 'flightDistance'])
  m.camera.height = s.cameraHeight
  m.camera.side = s.cameraSide
  m.camera.avoidsWalls = !s.cameraThroughWalls
  scale('camera', s.lookSpeed, ['turnSpeed', 'tiltSpeed'])
  m.camera.haze = s.haze
}
let afterApply = () => {}
const apply = () => {
  fill(mechanics, inUse())
  afterApply()
}

// What your settings change in mechanics.js, as [name, normal, yours].
export function realChanges() {
  const yours = structuredClone(original)
  fill(yours, values)
  const tidy = (v) => (typeof v === 'number' ? Number(v.toFixed(4)) : v)
  return Object.entries(original).flatMap(([group, numbers]) =>
    Object.keys(numbers)
      .filter((name) => yours[group][name] !== numbers[name])
      .map((name) => [group + '.' + name, tidy(numbers[name]), tidy(yours[group][name])]),
  )
}

// Kept for this browser tab only, so a refresh doesn't lose a tuning session.
function remember() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(active())))
  } catch {}
}
const valid = (key, value) =>
  Object.hasOwn(DEFAULTS, key) &&
  typeof value === typeof DEFAULTS[key] &&
  (typeof value !== 'number' || Number.isFinite(value))

export const active = () => Object.entries(values).filter(([k, v]) => v !== DEFAULTS[k])

export const switches = {
  get: (key) => values[key],
  set(key, value) {
    if (!valid(key, value)) throw Error('Unknown setting or value: ' + key + ' = ' + value)
    values[key] = value
    comparing = false
    apply()
    remember()
  },
  reset(keys = Object.keys(DEFAULTS)) {
    for (const key of keys) values[key] = DEFAULTS[key]
    comparing = false
    apply()
    remember()
  },
  get comparing() {
    return comparing
  },
  compare(on = !comparing) {
    comparing = on && active().length > 0
    apply()
  },
  changed: (keys) => keys.filter((key) => values[key] !== DEFAULTS[key]).length,
}

// Keeping the gauge full is a cheat, not a game rule, so it stays out here.
export function connectSwitches(abilities, spares) {
  // Unlocking or locking the powers changes which pickups belong in the world.
  let locked = mechanics.storage.needsPuzzle
  afterApply = () => {
    if (locked !== mechanics.storage.needsPuzzle) spares.refresh()
    locked = mechanics.storage.needsPuzzle
  }
  const tick = abilities.tick
  abilities.tick = function (...args) {
    if (inUse().alwaysFullFlow) this.points = mechanics.flow.gaugeSize
    // A smaller gauge can't hold what a bigger one did.
    this.points = Math.min(this.points, mechanics.flow.gaugeSize)
    return tick.apply(this, args)
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY)) || {}
    for (const [key, value] of Object.entries(saved)) if (valid(key, value)) values[key] = value
  } catch {}
  apply()
}
