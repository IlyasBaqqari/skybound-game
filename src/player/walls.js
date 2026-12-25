import { mechanics } from '../core/mechanics.js'

export function createWalls({ actor, terrain, signals, collision, surf }) {
  const { pos, player, powerState } = actor
  const { surface, fieldFloor } = terrain
  const { height } = surface
  const { effects, feedback } = signals
  const { nearbyWall } = collision
  const { superWallKick } = surf
  function beginVault(hit, speed, dx, dz, rise) {
    const carry = Math.max(speed, effects.approach, 5) * 0.97
    const duration = 0.09 + 0.038 * rise
    const travel = Math.min(
      2.3,
      Math.max(0.85, carry * duration * 0.9),
      hit.axis === 'x' ? hit.p.w : hit.p.d,
    )
    player.climb = { ...hit, t: 0, y: pos.y, from: pos[hit.axis], duration, travel }
    const forward = Math.max(0.45, hit.inward)
    const side = hit.axis === 'x' ? dz : dx
    const scale = carry / Math.hypot(forward, side)
    player.vx = (hit.axis === 'x' ? -hit.n * forward : side) * scale
    player.vz = (hit.axis === 'z' ? -hit.n * forward : side) * scale
    player.vy = player.buffer = player.grace = player.edgeTime = 0
    feedback('Vault', 0.25)
  }
  function runBend(dt, bend, sprint, speed, dx, dz) {
    player.wall = bend
    player.wallTime = 0.16
    const { tx, tz, p } = bend
    const tangent = player.vx * tx + player.vz * tz,
      along = dx * tx + dz * tz
    if (
      sprint &&
      Math.abs(tangent) > 4.2 &&
      Math.abs(tangent) >= speed * 0.55 &&
      along * Math.sign(tangent) > 0.55 &&
      player.runTime < mechanics.movement.wallRunTime
    ) {
      const carry = Math.sign(tangent) * Math.max(9, Math.abs(tangent))
      // Keep the camera and the runner tangent to the inside of the arc.
      player.yaw -= (p.side * carry * dt) / (p.r - 0.27)
      player.vx = carry * tx
      player.vz = carry * tz
      player.runTime += dt
      player.vy = Math.max(player.vy, 2.4 - 3.4 * player.runTime)
      feedback('Wall run', 0.14)
    }
  }
  function canRunWall(sprint, tangent, along, speed) {
    return (
      sprint &&
      Math.abs(tangent) > 4.2 &&
      along * Math.sign(tangent) > 0.55 &&
      Math.abs(tangent) >= speed * 0.55 &&
      player.wall.inward < 0.84 &&
      player.runTime < mechanics.movement.wallRunTime
    )
  }
  function runWall(dt, hit, sprint, speed, dx, dz) {
    player.wall = hit
    player.wallTime = 0.16
    const tangent = player.wall.axis === 'x' ? player.vz : player.vx
    const along = player.wall.axis === 'x' ? dz : dx
    if (canRunWall(sprint, tangent, along, speed)) {
      player.runTime += dt
      player.vy = Math.max(player.vy, 2.4 - 3.4 * player.runTime)
      const pull = player.wall.p.striped
        ? -player.wall.n * Math.max(0, player.wall.gap - 0.31) * 10
        : 0
      if (player.wall.axis === 'x') {
        player.vx = pull
        player.vz = Math.sign(along) * Math.max(9, Math.abs(tangent))
      } else {
        player.vz = pull
        player.vx = Math.sign(along) * Math.max(9, Math.abs(tangent))
      }
      feedback('Wall run', 0.14)
    } else if (player.vy < 0 && player.apex - pos.y < 3) player.vy = Math.max(player.vy, -6)
  }
  function wallKick() {
    if (player.wall.p.kind === 'bend') {
      player.vx += player.wall.nx * 9
      player.vz += player.wall.nz * 9
    } else if (player.wall.axis === 'x') player.vx = player.wall.n * 9
    else player.vz = player.wall.n * 9
    player.vy = 11.4
    player.kicked = true
    player.kickLock = 0.19
    player.wallTime = player.buffer = 0
    feedback(player.runTime ? 'Wall leap' : 'Wall kick')
  }
  function kickOffSlope() {
    const nx = height(pos.x - 0.26, pos.z) - height(pos.x + 0.26, pos.z)
    const nz = height(pos.x, pos.z - 0.26) - height(pos.x, pos.z + 0.26)
    const n = Math.hypot(nx, nz)
    if (n > 0.65) superWallKick(nx / n, nz / n)
  }

  function canKick(face) {
    return (
      face &&
      !face.reachable &&
      face.p.kind !== 'ramp' &&
      (player.ground || player.runTime > 0 || face.inward > 0.35)
    )
  }
  function trySuperKick(speed, hit) {
    const face = player.ground ? nearbyWall(player.vx / speed, player.vz / speed) : hit
    if (canKick(face)) {
      superWallKick(face.axis === 'x' ? face.n : 0, face.axis === 'z' ? face.n : 0)
    } else if (player.ground === fieldFloor && powerState.grade > 1.5) {
      kickOffSlope()
    }
  }

  function tryVault(hit, input, speed, dx, dz) {
    player.wallTime = 0
    const into = -hit.n * (hit.axis === 'x' ? player.vx : player.vz)
    const rise = hit.p.y - pos.y
    // A rising jump which already clears the lip keeps its natural arc.
    if (player.vy <= 3 && (hit.inward > 0.2 || into > 1 || (player.buffer > 0 && !input))) {
      beginVault(hit, speed, dx, dz, rise)
      return true
    }
    return false
  }

  return { tryVault, runBend, runWall, trySuperKick, wallKick }
}
