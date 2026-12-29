import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

export function createDash({
  pos,
  player,
  abilities,
  collision,
  surface,
  water,
  powerState,
  avatar,
  collectRings,
}) {
  const { shiftAxis, localPlatforms, inside, baseAt, HEAD_HEIGHT, STEP_HEIGHT } = collision
  const { height, grid } = surface
  const { wet, waterAt } = water
  const { poses } = avatar

  // Static terrain and platforms let us replay the exact path shown on release.
  // Reuse the samples while aiming, then leave them untouched until arrival.
  const dashPath = [new T.Vector3()]

  // Badge level III dashes where the camera looks, up or down. The usual view and
  // small tilts around it still dash level.
  const LEVEL_VIEW = 0.13,
    SLACK = 0.16
  function tilt() {
    if (abilities.auto || abilities.level('dash') < 3) return 0
    const look = LEVEL_VIEW - player.pitch
    const most = T.MathUtils.degToRad(mechanics.superDash.maxTilt)
    return Math.sign(look) * Math.min(most, Math.max(0, Math.abs(look) - SLACK))
  }
  // How far the current dash points up or down, for the camera and the runner.
  function dashTilt() {
    if (powerState.dash) return powerState.dash.climb
    return powerState.hover && abilities.armed === 'dash' ? tilt() : 0
  }
  // Rise or sink one step, stopping at decks, ceilings and the water.
  function shiftHeight(point, dy) {
    let y = point.y + dy
    for (const p of localPlatforms(point)) {
      if (p.kind === 'bend' || !inside(p, point)) continue
      if (dy < 0 && !p.sloped && point.y >= p.y) y = Math.max(y, p.y)
      const base = baseAt(p, point)
      if (dy > 0 && base !== undefined && point.y + HEAD_HEIGHT <= base)
        y = Math.min(y, base - HEAD_HEIGHT)
    }
    if (dy < 0 && wet(point.x, point.z)) {
      const level = waterAt(point.x, point.z)
      if (point.y >= level) y = Math.max(y, level)
    }
    point.y = y
  }

  function plotDash(amount, heading) {
    const ticks = Math.ceil((amount * 120) / 43)
    const climb = tilt(),
      flat = amount * Math.cos(climb)
    const dx = (-Math.sin(heading) * flat) / ticks,
      dy = (amount * Math.sin(climb)) / ticks,
      dz = (-Math.cos(heading) * flat) / ticks
    dashPath[0].copy(pos)
    let count = 0
    while (count < ticks) {
      const from = dashPath[count]
      const point = (dashPath[count + 1] ??= new T.Vector3())
      point.copy(from)
      shiftAxis(point, 'x', dx, false)
      shiftAxis(point, 'z', dz, false)
      if (dy) shiftHeight(point, dy)
      grid.volumeContact?.(point, from, HEAD_HEIGHT, STEP_HEIGHT)
      const bed = height(point.x, point.z, point.y)
      if (bed > point.y + 0.5) break
      point.y = Math.max(point.y, bed)
      count++
      if (Math.hypot(point.x - from.x, point.z - from.z) < 0.01) break
    }
    return { heading, climb, count, ticks, index: 0, blocked: count < ticks }
  }

  function dashStep(dx, dz) {
    if (powerState.dash.index < powerState.dash.count) {
      const from = pos.y
      pos.copy(dashPath[++powerState.dash.index])
      if (powerState.dash.climb) player.camY += pos.y - from
    }
    const { climb: slope, index, count } = powerState.dash
    poses.dash(slope, index / 120, (count - index) / 120)
    collectRings()
    if (powerState.dash.index === powerState.dash.count) {
      const { heading, climb, blocked } = powerState.dash
      powerState.dash = null
      // Diving isn't falling, so the next fall is measured from here. The view
      // eases back to level too, so the player sees where they come out.
      if (climb) {
        player.apex = pos.y
        player.pitch = LEVEL_VIEW
      }
      // Holding forward carries speed out of the dash. Anything else stops dead.
      const x = -Math.sin(heading),
        z = -Math.cos(heading)
      if (!blocked && dx * x + dz * z > 0.35) {
        const speed = mechanics.superDash.exitSpeed * Math.cos(climb)
        player.vx = x * speed
        player.vz = z * speed
        powerState.dashCarry = true
      } else player.vx = player.vz = 0
    }
  }
  return { dashPath, plotDash, dashStep, dashTilt }
}
