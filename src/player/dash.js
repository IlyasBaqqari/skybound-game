import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

export function createDash({ pos, player, collision, surface, powerState, avatar, collectRings }) {
  const { shiftAxis } = collision
  const { height } = surface
  const { body, limbs } = avatar

  // Static terrain and platforms let us replay the exact path shown on release.
  // Reuse the samples while aiming, then leave them untouched until arrival.
  const dashPath = [new T.Vector3()]

  function plotDash(amount, heading) {
    const ticks = Math.ceil((amount * 120) / 43)
    const dx = (-Math.sin(heading) * amount) / ticks,
      dz = (-Math.cos(heading) * amount) / ticks
    dashPath[0].copy(pos)
    let count = 0
    while (count < ticks) {
      const from = dashPath[count]
      const point = (dashPath[count + 1] ??= new T.Vector3())
      point.copy(from)
      shiftAxis(point, 'x', dx, false)
      shiftAxis(point, 'z', dz, false)
      const bed = height(point.x, point.z)
      if (bed > point.y + 0.5) break
      point.y = Math.max(point.y, bed)
      count++
      if (Math.hypot(point.x - from.x, point.z - from.z) < 0.01) break
    }
    return { heading, count, ticks, index: 0, blocked: count < ticks }
  }

  function dashStep(dx, dz) {
    if (powerState.dash.index < powerState.dash.count) pos.copy(dashPath[++powerState.dash.index])
    body.rotation.x = -0.65
    for (const { arm, k } of limbs) {
      arm.rotation.z = k * 0.45
      arm.rotation.x = -1
    }
    collectRings()
    if (powerState.dash.index === powerState.dash.count) {
      const { heading, blocked } = powerState.dash
      powerState.dash = null
      // Holding forward carries speed out of the dash. Anything else stops dead.
      const x = -Math.sin(heading),
        z = -Math.cos(heading)
      if (!blocked && dx * x + dz * z > 0.35) {
        player.vx = x * mechanics.superDash.exitSpeed
        player.vz = z * mechanics.superDash.exitSpeed
        powerState.dashCarry = true
      } else player.vx = player.vz = 0
    }
  }
  return { dashPath, plotDash, dashStep }
}
