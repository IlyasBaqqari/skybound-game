import { RUN } from './speeds.js'
import { mechanics } from '../core/mechanics.js'
import { types } from './powers.js'
import { play } from '../effects/sound.js'
import * as T from 'three'

export function createSurf({
  abilities,
  tide,
  closet,
  powerState,
  chargeFX,
  feedback,
  player,
  pos,
  avatar,
  seaFloor,
  water,
  park,
  collectRings,
  collision,
}) {
  const { body, runner, poses } = avatar
  const { waterAt } = water

  abilities.has = (kind) => tide.has(kind)
  abilities.sliceCount = () => closet.slices
  abilities.banked = () => powerState.banked > 0
  abilities.running = () => powerState.surfTime > 0
  abilities.renew = () => {
    startSurf(mechanics.superRun.duration)
    abilities.onTake?.(types.surf.color)
  }
  // Only the marked fuel gates on Tidal Lift refill a run in progress.
  abilities.refuel = (item) => {
    if (!item.refill || !powerState.surfTime) return false
    powerState.surfTime = Math.min(powerState.surfSpan, powerState.surfTime + 7)
    chargeFX.fire('surf', 0.6)
    play('run_refill')
    feedback('Run refilled', 0.55, true)
    return true
  }

  function markRunStart() {
    const floor = player.ground
    const place = collision.canRespawnHere()
      ? { x: pos.x, y: pos.y, z: pos.z, surface: floor }
      : player.safe
    powerState.runStart = place && { ...place, heading: player.yaw }
  }

  // One started during another is a new run in every way, with a fresh start to return to after a
  // crash. A course keeps its first, so a second run can't move where a crash sends them.
  function startSurf(seconds) {
    if (!powerState.surfTime || !abilities.inLevel) markRunStart()
    powerState.surfTime = powerState.surfSpan = Math.max(powerState.surfTime, seconds)
    powerState.surfYaw =
      Math.hypot(player.vx, player.vz) > 2 ? Math.atan2(-player.vx, -player.vz) : player.yaw
    if (player.swimming) {
      player.swimming = false
      body.rotation.x = 0
      body.position.set(0, 0, 0)
      pos.y = player.apex = seaFloor.y = waterAt(pos.x, pos.z)
      player.vy = 0
      player.ground = seaFloor
    }
    chargeFX.fire('surf', 0.75)
    play('run_start')
  }

  // `orb` floats over the sea, and rests once it's taken.
  function collectRun(orb) {
    const rest = () => (orb.rest = abilities.returnTime(orb))
    if (abilities.renews('surf')) {
      abilities.renew()
      rest()
      return
    }
    if (!abilities.owns('surf')) {
      abilities.borrow('surf', rest)
      return
    }
    if (!abilities.store('surf')) return
    rest()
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
    player.phase += dt * 25
    powerState.tip.pitch = v.launch ? 0.3 : v.tilt
    powerState.tip.roll = body.rotation.z = 0
    poses.superRun(player.phase, powerState.tip.pitch)
    collectRings()
    return true
  }
  return { startSurf, collectRun, endSurf, runIncline, rideRamp }
}
