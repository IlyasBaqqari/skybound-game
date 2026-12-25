import { firmFloor } from './collision.js'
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
    if (session.mode || abilities.owns(item.kind)) return false
    if (item.kind === 'jump') {
      player.ground = null
      player.grace = player.wallTime = player.buffer = 0
      player.apex = pos.y
      powerState.boostJump = true
      powerState.flowJump = false
      player.vy = Math.sqrt(
        mechanics.superJump.launchFactor * (item.pad ? mechanics.superJump.stageTwoHeight : 13),
      )
      abilities.burst('jump')
      chargeFX.fire('jump', 0.51)
      return true
    }
    const target = item.pad?.dashTo
    const angle = target ? Math.atan2(pos.x - target.x, pos.z - target.z) : player.yaw
    const amount = target ? Math.min(30, Math.hypot(target.x - pos.x, target.z - pos.z)) : 14
    abilities.auto = { kind: 'dash', amount, angle, target }
    powerState.powerHold = 'auto'
    abilities.charge = 0
    holdPower()
    hoverStep(0)
    return true
  }

  function markRunStart() {
    const floor = player.ground
    const place = firmFloor(floor) ? { x: pos.x, y: pos.y, z: pos.z, surface: floor } : player.safe
    powerState.runStart = place && { ...place, heading: player.yaw }
  }

  function startSurf(seconds) {
    if (!powerState.surfTime) markRunStart()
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
    if (!abilities.owns('surf')) {
      startSurf(seconds)
      return true
    }
    const stored = abilities.store('surf')
    if (stored) feedback('Super Run stored', 0.65, true)
    return stored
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
  // Ride a continuous tangent. A jump or a head-on impact never starts a climb.

  function rideRamp(dt, dx, dz) {
    if (!powerState.surfTime && !park.riding && !park.flying) return false
    if (park.flying && park.catchReturn(pos, player.vy)) player.yaw += Math.PI
    if (
      !park.riding &&
      (!powerState.surfTime ||
        !player.ground ||
        player.ground !== seaFloor ||
        !park.enter(pos, player.vx, player.vz))
    )
      return false
    const v = park.advance(pos, dt, dx, dz, player.buffer > 0)
    if (powerState.surfTime)
      powerState.surfTime = Math.max(
        0.001,
        powerState.surfTime - dt * Math.max(0, Math.sin(v.tilt)) * mechanics.superRun.rampDrain,
      )
    // Leaving the lip spends whatever is left of the run.
    if (v.launch && park.flying) {
      powerState.surfTime = powerState.grade = 0
      powerState.coasting = true
    }
    player.ground = null
    player.grace = player.wallTime = player.edgeTime = player.buffer = 0
    player.apex = pos.y
    player.camY = T.MathUtils.damp(player.camY, pos.y, 18, dt)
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
  return { startSurf, collectRun, endSurf, runIncline, rideRamp }
}
