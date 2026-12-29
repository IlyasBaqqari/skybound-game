import { WALK } from './speeds.js'
import { mechanics } from '../core/mechanics.js'
import { hideFlow } from '../ui/flow-text.js'
import * as T from 'three'
import { SWIM_DEPTH } from '../worlds/shared/water.js'

export function createSwimming({
  sliding,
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
  const { waterAt, deepWater, wet } = water
  const { clearFlight } = recovery
  const { body, runner, poses } = avatar
  const { move, readGround, openLand, meetRoof } = collision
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
    player.leap = player.takeoff = null
    player.sliding = player.slipping = false
    player.cutAway = false
    player.ground = player.climb = player.pivot = null
    player.buffer = player.grace = player.edgeTime = player.wallTime = player.runTime = 0
    player.pace = player.chain = 0
    hideFlow()
    // Even a small hop has the weight to take them under for a moment.
    player.vy = drop > 0.1 ? -Math.min(30, 3.6 + Math.sqrt(drop) * 4.9) : 0
    // Wading in starts from where they stand. A fall goes under from the surface.
    const level = waterAt(pos.x, pos.z)
    pos.y = T.MathUtils.clamp(pos.y, level - SWIM_DEPTH, level)
    player.apex = level
    effects.actionTime = 0
    player.impact = Math.min(1, Math.max(0, drop) / 14)
    // Carry on from however they were held in the air.
    player.stroke = player.under = 0
    player.tilt = T.MathUtils.clamp(body.rotation.x, -1.2, 0.3)
    player.entry = T.MathUtils.smoothstep(drop, 0, 0.3)
    player.phase = 0
  }

  function swim(dt, dx, dz) {
    // Tarns, pools and the sea all sit at different heights.
    if (player.buffer > 0 && pos.y >= waterAt(pos.x, pos.z) - 1.4) {
      player.swimming = false
      player.buffer = 0
      player.vy = mechanics.jump.swimExit
      player.apex = pos.y
      player.takeoff = { breach: true }
      spray.impact(pos, waterAt(pos.x, pos.z), 1.1)
      return
    }
    // A jump pressed on the way back up waits for the surface.
    player.buffer = Math.max(0, player.buffer - dt)
    // Water takes the pace off a run over a few strokes.
    player.vx = T.MathUtils.damp(player.vx, dx * WALK, 7, dt)
    player.vz = T.MathUtils.damp(player.vz, dz * WALK, 7, dt)
    const lastX = pos.x,
      lastZ = pos.z
    move('x', player.vx * dt)
    move('z', player.vz * dt)
    openLand.settle(lastX, pos.y, lastZ)
    meetRoof(lastX, pos.y, lastZ)
    // A bank too steep to stand on can't be climbed out onto.
    const held =
      !deepWater(pos.x, pos.z) &&
      sliding.holdAtBank(lastX, lastZ, waterAt(lastX, lastZ) - SWIM_DEPTH)
    const bed = height(pos.x, pos.z)
    // They stand up a little shallower than they start swimming, so an uneven bed can't
    // flick them between the two.
    const shallow =
      !deepWater(pos.x, pos.z) &&
      (!wet(pos.x, pos.z) || waterAt(pos.x, pos.z) - bed < SWIM_DEPTH - 0.14)
    if (!held && shallow) {
      player.swimming = false
      player.loose = 0
      readGround()
      finishLanding(fieldFloor)
      player.apex = bed
      return
    }
    player.impact = Math.max(0, player.impact - dt * 5)
    const level = waterAt(pos.x, pos.z),
      surface = level - 0.92
    // Water carries them like a soft spring: they sink, slow, float up and settle.
    // Breaking the surface takes most of the speed off, which leaves only a bob.
    const drag =
      player.vy > 0 ? 3.5 + 6 * T.MathUtils.smoothstep(pos.y, surface - 0.9, surface) : 3.5
    player.vy = Math.min(5.6, player.vy + ((surface - pos.y) * 17 - player.vy * drag) * dt)
    pos.y = Math.max(bed, pos.y + player.vy * dt)
    if (pos.y <= bed) player.vy = Math.max(0, player.vy)
    player.camY = T.MathUtils.damp(
      player.camY,
      Math.max(pos.y, level - mechanics.camera.dips),
      7,
      dt,
    )
    if (dx || dz) {
      // Beside a bank, turn partly along it.
      const x = dx * WALK * dt + pos.x - lastX,
        z = dz * WALK * dt + pos.z - lastZ
      const angle = Math.atan2(-x, -z) - runner.rotation.y
      runner.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 10)
    }
    player.slidePose = T.MathUtils.damp(player.slidePose, 0, 12, dt)
    pose(dt, surface)
  }

  // Upright while treading water, stretched out along the surface on the move. Each eases into
  // the next.
  function pose(dt, surface) {
    const { damp, lerp, smoothstep } = T.MathUtils,
      speed = Math.hypot(player.vx, player.vz),
      fast = smoothstep(speed, 1.2, 6)
    player.entry = Math.max(0, player.entry - dt / 0.85)
    // A landing glides on under its own weight before the first stroke.
    const held = smoothstep(player.entry, 0, 0.75),
      deep = Math.max(smoothstep(surface - pos.y, 0.15, 0.8), held)
    player.stroke = damp(player.stroke, fast * (1 - held), 4.5, dt)
    player.under = damp(player.under, deep, deep > player.under ? 15 : 5, dt)
    player.tilt = damp(player.tilt, lerp(-0.1, -1.2, fast) * (1 - 0.6 * held), 5, dt)
    player.phase += dt * lerp(3.3, 6.6, player.stroke) * (1 - 0.75 * held)
    poses.swim({ ...player, fast, rising: smoothstep(player.vy, -3, 1.5) })
  }
  return { splash, swim }
}
