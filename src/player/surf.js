import { RUN } from './speeds.js'
import { mechanics } from '../core/mechanics.js'
import * as T from 'three'

export function createSurf({
  abilities,
  tide,
  closet,
  powerState,
  chargeFX,
  feedback,
  session,
  player,
  pos,
  holdPower,
  hoverStep,
  avatar,
  seaFloor,
  water,
  park,
  collectRings,
}) {
  const { body, runner, limbs } = avatar
  const { waterAt } = water

  abilities.has = (kind) => tide.has(kind)
  abilities.sliceCount = () => closet.slices
  // Trial pads loan the required move in levels. World pads instead demonstrate
  // a locked power without changing the player's inventory.
  abilities.trial = (item) => {
    // Only the marked fuel gates on Tidal Lift refill a run in progress.
    if (item.refill && powerState.surfTime > 0) {
      powerState.surfTime = Math.min(powerState.surfSpan, powerState.surfTime + 7)
      chargeFX.fire('surf', 0.6)
      feedback('Run refilled', 0.55, true)
      return true
    }
    if (session.mode || tide.has(item.kind)) return false
    if (item.kind === 'jump') {
      player.ground = null
      player.grace = player.wallTime = player.buffer = 0
      player.apex = pos.y
      powerState.boostJump = true
      player.vy = Math.sqrt(mechanics.superJump.launchFactor * (item.pad ? 35 : 13))
      abilities.burst('jump')
      chargeFX.fire('jump', 0.51)
      return true
    }
    const target = item.pad?.dashTo
    const angle = target ? Math.atan2(pos.x - target.x, pos.z - target.z) : player.yaw
    const amount = target ? Math.min(30, Math.hypot(target.x - pos.x, target.z - pos.z)) : 17
    abilities.auto = { kind: 'dash', amount, angle, target }
    powerState.powerHold = 'auto'
    abilities.charge = 0
    holdPower()
    hoverStep(0)
    return true
  }

  function startSurf(seconds) {
    powerState.surfTime = powerState.surfSpan = Math.max(powerState.surfTime, seconds)
    powerState.surfYaw =
      Math.hypot(player.vx, player.vz) > 2 ? Math.atan2(-player.vx, -player.vz) : player.yaw
    if (player.swimming) {
      player.swimming = false
      body.rotation.x = body.position.y = 0
      pos.y = player.apex = seaFloor.y = waterAt(pos.x, pos.z)
      player.vy = 0
      player.ground = seaFloor
    }
    chargeFX.fire('surf', 0.75)
  }

  function collectRun(seconds) {
    if (!tide.unlocked) {
      startSurf(seconds)
      return
    }
    abilities.store('surf')
    feedback('Super Run stored', 0.65, true)
  }

  function endSurf() {
    powerState.surfTime = powerState.grade = 0
    park.reset()
    if (player.ground === seaFloor) player.ground = null
    const slow = Math.min(1, RUN / Math.max(0.001, Math.hypot(player.vx, player.vz)))
    player.vx *= slow
    player.vz *= slow
  }

  function runIncline() {
    return park.riding ? Math.sin(park.tilt) : powerState.grade / Math.hypot(1, powerState.grade)
  }
  // Take the contact normal as the new forward direction. Preserve the
  // outbound arc even with forward held, until the runner is clear of the wall.

  function superWallKick(nx, nz) {
    park.reset()
    const up = Math.min(26.4, Math.max(24, Math.hypot(player.vx, player.vy, player.vz) * 1.18))
    player.yaw = powerState.surfYaw = runner.rotation.y = Math.atan2(-nx, -nz)
    player.vx = 18 * nx
    player.vz = 18 * nz
    player.vy = up
    player.apex = pos.y
    player.ground = player.wall = null
    powerState.grade =
      player.wallTime =
      player.runTime =
      player.buffer =
      player.edgeTime =
      player.grace =
        0
    powerState.superKicked = player.kicked = true
    player.kickLock = 1.18
    chargeFX.fire('surf', 1)
    feedback('Super wall kick', 0.82, true)
  }
  // Ride a continuous tangent. A jump or a head-on impact never starts a climb.

  function rideRamp(dt, dx, dz) {
    if (!powerState.surfTime) return false
    if (park.flying && park.catchReturn(pos, player.vy)) player.yaw += Math.PI
    if (
      !park.riding &&
      (!player.ground || player.ground !== seaFloor || !park.enter(pos, player.vx, player.vz))
    )
      return false
    const v = park.advance(pos, dt, dx, dz, player.buffer > 0)
    powerState.surfTime = Math.max(
      0.001,
      powerState.surfTime - dt * Math.max(0, Math.sin(v.tilt)) * mechanics.superRun.rampDrain,
    )
    player.ground = null
    player.grace = player.wallTime = player.edgeTime = player.buffer = 0
    player.apex = pos.y
    player.camY = T.MathUtils.damp(player.camY, pos.y, 18, dt)
    if (v.kick) {
      superWallKick(v.nx, v.nz)
      body.rotation.x = 0
      return true
    }
    player.vx = v.x
    player.vz = v.z
    player.vy = v.y
    powerState.surfYaw = runner.rotation.y = Math.atan2(-player.vx, -player.vz)
    player.phase += dt * 32
    body.rotation.x = v.launch ? 0 : v.tilt - 0.18
    for (const { leg, arm, k } of limbs) {
      leg.rotation.x = k * Math.sin(player.phase)
      arm.rotation.x = -k * Math.sin(player.phase)
    }
    collectRings()
    return true
  }
  return { startSurf, collectRun, endSurf, runIncline, superWallKick, rideRamp }
}
