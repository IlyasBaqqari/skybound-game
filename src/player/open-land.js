import { mechanics } from '../core/mechanics.js'

// Land shapes and dug land can have sheer walls, ledges and rough slopes, which the plain
// hills of the older worlds never do. This is how the runner meets them. It does nothing
// unless the world has some, which `grid.shaped` says.
//
// The runner's body stays this far from anything sheer.
const BODY = 0.28
// Land that climbs this far within the body's width is a wall.
const SHEER = 1
const ways = Array.from({ length: 16 }, (_, i) => [
  Math.sin((i * Math.PI) / 8),
  Math.cos((i * Math.PI) / 8),
])

export function createOpenLand({
  surface,
  pos,
  player,
  powerState,
  effects,
  gradient,
  floorAt,
  STEP_HEIGHT,
  HEAD_HEIGHT,
}) {
  const { grid, height, land } = surface

  // Take away whatever part of the speed goes into a wall, and keep it for a vault.
  function stopInto(ux, uz) {
    const into = player.vx * ux + player.vz * uz
    if (into <= 0) return
    effects.approach = Math.max(effects.approach, Math.hypot(player.vx, player.vz))
    player.vx -= ux * into
    player.vz -= uz * into
  }
  // Keep the body out of sheer land, so it slides along it. Pieces have walls of their own.
  function keepClear(feet) {
    let x = 0,
      z = 0,
      deep = 0
    for (const [ux, uz] of ways) {
      if (land(pos.x + ux * BODY, pos.z + uz * BODY) - feet < SHEER) continue
      let near = 0,
        far = BODY
      for (let i = 0; i < 5; i++) {
        const middle = (near + far) / 2
        if (land(pos.x + ux * middle, pos.z + uz * middle) - feet < SHEER) near = middle
        else far = middle
      }
      const depth = BODY - near
      x += ux * depth
      z += uz * depth
      deep = Math.max(deep, depth)
    }
    const length = Math.hypot(x, z)
    if (length < 1e-6) return
    pos.x -= (x / length) * deep
    pos.z -= (z / length) * deep
    stopInto(x / length, z / length)
  }
  // Rough ground is judged by its slope over a stride, so a bump on a gentle hill doesn't
  // stop a run and a steep one doesn't let it creep up. Land that would only slide the runner
  // back down stops them at its foot. Gives the way up when a step from `last` is too steep.
  function tooSteep(feet, lastX, lastZ) {
    const x = pos.x - lastX,
      z = pos.z - lastZ,
      distance = Math.hypot(x, z),
      rise = height(pos.x, pos.z) - feet
    if (distance < 1e-6 || rise <= 0) return null
    const [gx, gz] = gradient(0.5),
      grade = Math.hypot(gx, gz),
      { slideGrade } = mechanics.slope,
      up = { x: gx / (grade || 1), z: gz / (grade || 1) }
    if (rise > Math.max(STEP_HEIGHT, 1.15 * distance)) return up
    if (gx * x + gz * z <= 0) return null
    if (rise > 1.15 * distance && grade > slideGrade) return up
    return [1, 0.3].every((reach) => Math.hypot(...gradient(reach)) >= slideGrade) ? up : null
  }
  // Settle a step that has just been taken. True when it has been dealt with here. A Super
  // Run climbs almost anything and crashes into the rest, as it does everywhere.
  function settle(lastX, lastY, lastZ) {
    if (!grid.shaped || powerState.surfTime > 0) return false
    const feet = Math.max(lastY, pos.y)
    keepClear(feet)
    const up = tooSteep(feet, lastX, lastZ)
    if (!up) return true
    // Go along the hill instead of up it.
    const into = Math.max(0, (pos.x - lastX) * up.x + (pos.z - lastZ) * up.z)
    pos.x -= up.x * into
    pos.z -= up.z * into
    stopInto(up.x, up.z)
    if (tooSteep(feet, lastX, lastZ)) {
      pos.x = lastX
      pos.z = lastZ
    }
    return true
  }
  // The edge of a cliff only falls away on one side, so it's safe to stand on. A real slope
  // carries on rising behind the runner.
  function footing(grade, fall) {
    if (!grid.shaped || player.sliding || player.slipping) return grade
    const behind = height(pos.x - fall.x * 0.5, pos.z - fall.z * 0.5) - height(pos.x, pos.z)
    return Math.min(grade, Math.max(0, behind) / 0.5)
  }

  // A wall beside a runner in the air, in the same form as the side of a platform.
  function ledge(dx, dz) {
    if (!grid.shaped) return null
    let x = 0,
      z = 0
    for (const [ux, uz] of ways) {
      const rise = land(pos.x + ux * 0.6, pos.z + uz * 0.6) - pos.y
      if (rise < 0.35) continue
      x += ux * Math.min(rise, 2)
      z += uz * Math.min(rise, 2)
    }
    const length = Math.hypot(x, z)
    if (length < 0.3) return null
    const ux = x / length,
      uz = z / length,
      inward = dx * ux + dz * uz
    if (inward < -0.2) return null
    const rise = (far) => land(pos.x + ux * far, pos.z + uz * far) - pos.y
    let gap = 0
    while (gap <= 0.56 && rise(gap) < 0.15) gap += 0.04
    if (gap > 0.56 || (gap > 0.42 && inward < 0.2)) return null
    const hit = { nx: -ux, nz: -uz, inward, gap, land: true }
    // Somewhere to stand within reach, up a face too steep to walk.
    for (let far = gap; far <= gap + 1.3; far += 0.1) {
      const high = rise(far)
      if (high > HEAD_HEIGHT) break
      if (high < 0.35 || rise(far + 0.3) - high > 0.3 * mechanics.slope.settleGrade) continue
      if (high < (far - gap) * mechanics.slope.slideGrade) return null
      return { ...hit, lip: far, reachable: true, p: { kind: 'land', y: pos.y + high } }
    }
    return null
  }
  // How far over the lip a vault can go and still end on level ground.
  function landing(hit, travel) {
    const spot = (far) => floorAt(pos.x - hit.nx * far, pos.z - hit.nz * far, hit.p.y + 0.4),
      least = hit.lip + 0.35
    let far = Math.max(least, travel)
    while (far > least && Math.abs(spot(far) - hit.p.y) > 0.4) far -= 0.15
    return { travel: far, y: spot(far) }
  }
  return { settle, footing, ledge, landing }
}
