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
  const { body, limbs, runner } = avatar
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
    const f = T.MathUtils.smoothstep(c.t, 0, 1)
    pos.y = T.MathUtils.lerp(c.y, c.p.y, f)
    pos[c.axis] = c.from - c.n * c.travel * (0.3 * c.t + 0.7 * f)
    player.camY = T.MathUtils.damp(player.camY, pos.y, 14, dt)
    body.rotation.x = -0.55 * (1 - f)
    for (const l of limbs) l.arm.rotation.x = 2.7 * (1 - f)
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
      if (p.gate) {
        if (race.summitSave !== p) toast('Checkpoint')
        race.summitSave = race.checkpoint = p
        return
      }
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
