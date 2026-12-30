import { isleSites } from '../worlds/solara-isles/isles.js'
import { mechanics } from '../core/mechanics.js'
import { toast } from '../ui/hud.js'
import { play } from '../effects/sound.js'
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
  const { body, poses, runner } = avatar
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
    const { lerp } = T.MathUtils
    // Up the face first, then over the top, so the body never passes through the edge. The
    // climb picks up whatever speed they arrived with and eases out at the top.
    const { high, wait } = c,
      rising = lerp(0.54, 0.8, high),
      at = Math.min(1, c.t / rising),
      push = T.MathUtils.clamp((c.lift * c.duration * rising) / c.rise, 0.5, 2.2),
      up = at * at * (3 - 2 * at) + push * at * (1 - at) ** 2,
      // Forward pace joins the run's on both sides, so nothing lurches as they stand up.
      along = Math.max(0, (c.t - wait) / (1 - wait)),
      pace = (-(player.vx * c.nx + player.vz * c.nz) * c.duration * (1 - wait)) / c.travel,
      over =
        along * along * (3 - 2 * along) +
        pace * (along ** 3 - along * along) +
        0.55 * pace * (1 - high) * (along ** 3 - 2 * along * along + along)
    pos.y = lerp(c.y, c.top, up) + 0.1 * (1 - high) * Math.sin(Math.PI * c.t) ** 2
    pos.x = c.from.x - c.nx * c.travel * Math.min(1, over) + c.side.x * c.t
    pos.z = c.from.z - c.nz * c.travel * Math.min(1, over) + c.side.z * c.t
    player.camY = T.MathUtils.damp(player.camY, pos.y, 10, dt)
    // Turn part of the way to the ledge. They keep heading wherever they were going.
    const out = player.vx * c.nx + player.vz * c.nz,
      ahead = Math.max(0.1, Math.hypot(player.vx, player.vz)),
      share = lerp(1, 0.7, high) / ahead,
      way = {
        x: (player.vx - out * c.nx) * share - c.nx,
        z: (player.vz - out * c.nz) * share - c.nz,
      }
    const angle = Math.atan2(-way.x, -way.z) - runner.rotation.y
    runner.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 12)
    // Hands plant on the platform just inside its lip, either side of where the runner is by then.
    const yaw = runner.rotation.y,
      right = { x: Math.cos(yaw), z: -Math.sin(yaw) },
      // Only the part of it that runs along the lip.
      off = right.x * c.nx + right.z * c.nz
    const planted = lerp(0.62, 0.76, high)
    c.running = c.t > planted
    if (c.running) {
      // The front foot is down, so the run picks up from that very step.
      const speed = Math.hypot(player.vx, player.vz)
      if (c.step === undefined) player.phase = (c.lead * Math.PI) / 2
      c.step = player.phase += poses.cadence(speed) * dt
      body.position.set(0, 0, 0)
      body.rotation.set(-speed * 0.007, 0, 0)
      poses.stride(player.phase, speed)
    } else
      poses.climb(c.t, high, c.lead, (k) => ({
        x: c.from.x + c.side.x * 0.35 - c.nx * (c.lip + 0.09) + k * (right.x - off * c.nx) * 0.36,
        z: c.from.z + c.side.z * 0.35 - c.nz * (c.lip + 0.09) + k * (right.z - off * c.nz) * 0.36,
        y: c.p.y + 0.05,
      }))
    if (c.t === 1) {
      player.climb = null
      if (c.land) fieldFloor.y = c.top
      finishLanding(c.land ? fieldFloor : c.p)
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
          play('checkpoint')
          toast(isleSites[p.climbRoute][0] + ' · Checkpoint ' + p.station)
        }
        return
      }
      practiceLanding(p)
      if (p.gate) {
        if (race.summitSave !== p) {
          play('checkpoint')
          toast('Checkpoint')
        }
        race.summitSave = race.checkpoint = p
        return
      }
      if (p.kind === 'pad') {
        player.vy = mechanics.jump.pad
        play('pad')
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
