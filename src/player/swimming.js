import { WALK } from './speeds.js'
import { mechanics } from '../core/mechanics.js'
import { hideFlow } from '../ui/hud.js'
import * as T from 'three'

export function createSwimming({
  spray,
  pos,
  water,
  powerState,
  abilities,
  recovery,
  player,
  effects,
  avatar,
  collision,
  surface,
  fieldFloor,
  landing,
  park,
}) {
  const { waterAt, deepWater } = water
  const { clearFlight } = recovery
  const { body, runner, limbs } = avatar
  const { move } = collision
  const { height } = surface
  const { finishLanding } = landing

  function splash(drop) {
    spray.impact(pos, waterAt(pos.x, pos.z), drop)
    powerState.hover = powerState.powerHold = null
    powerState.hoverSpent = abilities.lent = false
    powerState.airCharge = powerState.leap = false
    powerState.dash = null
    powerState.boostJump = powerState.autoChute = false
    abilities.charge = null
    abilities.auto = null
    clearFlight(true)
    park.reset()
    powerState.floating = powerState.coasting = powerState.dashCarry = false
    player.swimming = true
    player.cutAway = false
    player.ground = player.climb = player.pivot = null
    player.buffer = player.grace = player.edgeTime = player.wallTime = player.runTime = 0
    player.pace = player.chain = 0
    hideFlow()
    player.vy = -Math.min(17, Math.sqrt(Math.max(0, drop)) * 1.9)
    pos.y = player.apex = waterAt(pos.x, pos.z)
    effects.actionTime = 0
  }

  function swim(dt, dx, dz) {
    // Tarns, pools and the sea all sit at different heights.
    if (player.buffer > 0 && pos.y >= waterAt(pos.x, pos.z) - 1) {
      player.swimming = false
      player.buffer = 0
      player.vy = mechanics.jump.swimExit
      player.apex = pos.y
      body.position.y = body.rotation.x = 0
      return
    }
    player.buffer = 0
    player.vx = dx * WALK
    player.vz = dz * WALK
    move('x', player.vx * dt)
    move('z', player.vz * dt)
    const bed = height(pos.x, pos.z)
    if (!deepWater(pos.x, pos.z)) {
      player.swimming = false
      fieldFloor.y = bed
      finishLanding(fieldFloor)
      player.apex = bed
      body.rotation.x = body.position.y = 0
      return
    }
    const level = waterAt(pos.x, pos.z),
      afloat = level - 0.92
    player.vy = Math.min(3.8, player.vy + dt * 22)
    pos.y = Math.max(bed, pos.y + player.vy * dt)
    if (pos.y <= bed) player.vy = Math.max(0, player.vy)
    if (player.vy >= 0 && pos.y >= afloat) {
      pos.y = Math.max(afloat, bed)
      player.vy = 0
    }
    player.camY = T.MathUtils.damp(player.camY, Math.max(pos.y, level - 1.6), 7, dt)
    if (dx || dz) runner.rotation.y = Math.atan2(-dx, -dz)
    player.phase += dt * 5
    body.rotation.x = -0.58
    body.position.y = 0.17 + 0.07 * Math.sin(player.phase)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.x = k * 0.38 * Math.sin(player.phase)
      arm.rotation.z = k * (0.98 + 0.42 * Math.sin(player.phase))
      arm.rotation.x = 0.9 * Math.cos(player.phase)
    }
  }
  return { splash, swim }
}
