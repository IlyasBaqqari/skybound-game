import { mechanics } from '../core/mechanics.js'

export function createWalls({ actor, signals }) {
  const { pos, player } = actor
  const { effects, feedback } = signals
  function beginVault(hit, speed, dx, dz, rise) {
    const carry = Math.max(speed, effects.approach, 5) * 0.97
    const duration = 0.18 + 0.12 * rise
    const travel = Math.min(
      3,
      Math.max(0.85, carry * duration * 0.9),
      hit.axis === 'x' ? hit.p.w : hit.p.d,
    )
    player.climb = {
      ...hit,
      t: 0,
      y: pos.y,
      from: pos[hit.axis],
      duration,
      travel,
      rise,
      // How fast they were already going up, so the climb starts from there.
      lift: player.vy,
      lead: player.lead ?? 1,
    }
    const forward = Math.max(0.45, hit.inward)
    const side = hit.axis === 'x' ? dz : dx
    const scale = carry / Math.hypot(forward, side)
    player.vx = (hit.axis === 'x' ? -hit.n * forward : side) * scale
    player.vz = (hit.axis === 'z' ? -hit.n * forward : side) * scale
    player.vy = player.buffer = player.grace = player.edgeTime = 0
    feedback('Vault', 0.25)
  }
  // `nx` and `nz` point from the wall to the runner.
  function lean(nx, nz) {
    player.wallSide = Math.sign(player.vz * nx - player.vx * nz) || 1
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
      lean(bend.nx, bend.nz)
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
      lean(hit.axis === 'x' ? hit.n : 0, hit.axis === 'z' ? hit.n : 0)
      feedback('Wall run', 0.14)
    } else if (player.vy < 0 && player.apex - pos.y < 3) player.vy = Math.max(player.vy, -6)
  }
  function wallKick() {
    if (player.wall.p.kind === 'bend') {
      player.vx += player.wall.nx * 9
      player.vz += player.wall.nz * 9
    } else if (player.wall.axis === 'x') player.vx = player.wall.n * 9
    else player.vz = player.wall.n * 9
    player.vy = mechanics.jump.wallKick
    player.kicked = true
    player.takeoff = { kick: true, chain: player.chain }
    player.kickLock = 0.19
    player.wallTime = player.buffer = 0
    feedback(player.runTime ? 'Wall leap' : 'Wall kick')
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

  return { tryVault, runBend, runWall, wallKick }
}
