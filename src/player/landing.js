import { isleSites } from '../worlds/solara-isles/isles.js'
import { mechanics } from '../core/mechanics.js'
import { toast } from '../ui/hud.js'
import * as T from 'three'

export function createLanding({
  pos,
  powerState,
  collectRings,
  player,
  session,
  seaFloor,
  abilities,
  avatar,
  effects,
  race,
  airSchool,
  recovery,
  endSurf,
  fieldFloor,
  region,
  practiceLanding,
  gates,
}) {
  const { poses, runner } = avatar
  const { requestRespawn, nearSummit } = recovery
  const { reachGate } = gates

  function finishLanding(floor) {
    pos.y = floor.y
    if (powerState.boostJump) collectRings()
    powerState.hover = null
    powerState.hoverSpent = powerState.leap = false
    if (powerState.airCharge) {
      // A charge started in the air can't be carried onto the ground.
      powerState.airCharge = false
      powerState.powerHold = abilities.charge = null
    }
    powerState.boostJump = powerState.autoChute = false
    if (
      !player.ground &&
      !session.mode &&
      floor.kind !== 'ramp' &&
      floor !== seaFloor &&
      floor.kind !== 'tree' &&
      floor.kind !== 'pad' &&
      floor.kind !== 'field' &&
      player.crash === null
    ) {
      player.safe = { x: floor.x, y: floor.y, z: floor.z, surface: floor }
    }
    if (!player.ground) {
      player.wallTime = player.runTime = 0
      player.kicked = false
      player.contact = 0
      player.impact = Math.min(1, Math.abs(player.vy) / 14)
    }
    player.vy = 0
    const landed = player.ground !== floor
    player.ground = floor
    if (landed) {
      if (floor.launch) {
        // Grant the course move before the next input event.
        abilities.tick(0, pos, floor, true)
      }
      land(floor)
      player.cutAway = false
    }
  }

  function mantle(dt) {
    const c = player.climb
    c.t = Math.min(1, c.t + dt / c.duration)
    const { smoothstep, lerp } = T.MathUtils
    // Up the face first, then over the top, so the body never passes through the edge.
    const high = smoothstep(c.rise, 0.85, 1.25),
      up = lerp(
        Math.sin((Math.min(1, c.t / 0.62) * Math.PI) / 2),
        // A beat to hang from the ledge before the pull.
        smoothstep(c.t, 0.02, 0.76),
        high,
      ),
      over = lerp(smoothstep(c.t, 0.05, 1.3) / 0.92, Math.max(0, (c.t - 0.3) / 0.7) ** 1.6, high)
    pos.y = lerp(c.y, c.p.y, up) + 0.14 * (1 - high) * Math.sin(Math.PI * c.t)
    pos[c.axis] = c.from - c.n * c.travel * Math.min(1, over)
    player.camY = T.MathUtils.damp(player.camY, pos.y, 14, dt)
    // Square up to the ledge while climbing it.
    const across = c.axis === 'x' ? 'z' : 'x',
      side = c.axis === 'x' ? player.vz : player.vx,
      ahead = Math.max(0.1, Math.hypot(player.vx, player.vz)),
      way = { [c.axis]: -c.n, [across]: (side / ahead) * lerp(0.8, 0.3, high) }
    const angle = Math.atan2(-way.x, -way.z) - runner.rotation.y
    runner.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 26)
    // Hands plant on the platform just inside its lip, either side of the runner.
    const lip = c.p[c.axis] + (c.n * (c.axis === 'x' ? c.p.w : c.p.d)) / 2,
      yaw = runner.rotation.y,
      right = { x: Math.cos(yaw), z: -Math.sin(yaw) }
    c.hold ??= pos[across]
    poses.climb(c.t, high, c.lead, (k) => ({
      [c.axis]: lip - c.n * 0.09,
      [across]: c.hold + k * right[across] * 0.36,
      y: c.p.y + 0.05,
    }))
    if (c.t === 1) {
      player.climb = null
      finishLanding(c.p)
      player.apex = pos.y
      effects.approach = 0
    }
  }

  function land(p) {
    if (race.won) return
    if (airSchool() && p !== race.start && p.kind !== 'finish' && !p.takeoff) {
      requestRespawn(true)
      return
    }
    if (p.waveLanding) {
      endSurf()
      player.vx = player.vz = 0
      if (p.waterStart) player.yaw = runner.rotation.y = p.heading
    }
    if (!session.mode) {
      if (p === seaFloor || p === fieldFloor || p.kind === 'tree') return
      if (region.isles && p.climbRoute) {
        if (p.station && p !== race.summitSave) {
          race.summitStage = p.station
          race.summitSave = race.checkpoint = p
          toast(isleSites[p.climbRoute][0] + ' · Checkpoint ' + p.station)
        }
        return
      }
      practiceLanding(p)
      if (p.kind === 'pad') {
        player.vy = mechanics.jump.pad
        player.contact = 1
        player.ground = null
        player.grace = player.buffer = 0
        return
      }
      race.checkpoint = p.summit
        ? race.summitSave || p
        : race.summitSave && nearSummit(p.x, p.z)
          ? race.summitSave
          : p
    } else reachGate(p)
  }
  return { finishLanding, mantle, land }
}
