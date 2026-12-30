import { play } from '../effects/sound.js'
import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

export function createWalls({ actor, signals, vaultRoom }) {
  const { pos, player } = actor
  const { effects, feedback } = signals
  function beginVault(hit, speed, dx, dz, rise) {
    const pace = Math.max(speed, effects.approach),
      carry = Math.max(pace, 5) * 0.97,
      duration = 0.18 + 0.12 * rise,
      // A high ledge is pulled up onto before going over it.
      high = T.MathUtils.smoothstep(rise, 0.85, 1.25),
      wait = 0.25 * high
    const { nx, nz } = hit,
      forward = Math.max(0.45, hit.inward),
      out = dx * nx + dz * nz,
      sideX = dx - out * nx,
      sideZ = dz - out * nz
    const scale = carry / Math.hypot(forward, sideX, sideZ),
      share = Math.min(1, pace / carry)
    // Only as far over as the run was already taking them. Whatever part of it goes along the
    // lip carries on through the climb.
    const room = vaultRoom(
      hit,
      Math.min(3, forward * scale * share * duration * (1 - wait) * 0.9),
      { x: sideX * scale * share * duration, z: sideZ * scale * share * duration },
    )
    if (!room) return false
    const { travel, side, y } = room
    player.climb = {
      ...hit,
      t: 0,
      y: pos.y,
      top: y,
      from: { x: pos.x, z: pos.z },
      duration,
      travel,
      side,
      rise,
      high,
      wait,
      // How fast they were already going up, so the climb starts from there.
      lift: player.vy,
      lead: player.lead ?? 1,
    }
    player.vx = (sideX - nx * forward) * scale
    player.vz = (sideZ - nz * forward) * scale
    player.vy = player.buffer = player.grace = player.edgeTime = 0
    feedback('Vault', 0.25)
    return true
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
    const { nx, nz } = hit,
      tangent = player.vz * nx - player.vx * nz,
      along = dz * nx - dx * nz
    if (canRunWall(sprint, tangent, along, speed)) {
      player.runTime += dt
      player.vy = Math.max(player.vy, 2.4 - 3.4 * player.runTime)
      const pull = hit.p.striped ? Math.max(0, hit.gap - 0.31) * 10 : 0,
        carry = Math.sign(along) * Math.max(9, Math.abs(tangent))
      player.vx = -nx * pull - nz * carry
      player.vz = -nz * pull + nx * carry
      lean(nx, nz)
      feedback('Wall run', 0.14)
    } else if (player.vy < 0 && player.apex - pos.y < 3) player.vy = Math.max(player.vy, -6)
  }
  function wallKick() {
    const { p, nx, nz } = player.wall,
      into = p.kind === 'bend' ? 0 : player.vx * nx + player.vz * nz
    player.vx += (9 - into) * nx
    player.vz += (9 - into) * nz
    player.vy = mechanics.jump.wallKick
    player.kicked = true
    play('wall_kick')
    player.takeoff = { kick: true, chain: player.chain }
    player.kickLock = 0.19
    player.wallTime = player.buffer = 0
    feedback(player.runTime ? 'Wall leap' : 'Wall kick')
  }
  function tryVault(hit, input, speed, dx, dz) {
    player.wallTime = 0
    const into = -(player.vx * hit.nx + player.vz * hit.nz)
    const rise = hit.p.y - pos.y
    // A rising jump which already clears the lip keeps its natural arc.
    if (player.vy <= 3 && (hit.inward > 0.2 || into > 1 || (player.buffer > 0 && !input))) {
      if (beginVault(hit, speed, dx, dz, rise)) return true
      // With no room on top of it, it's a wall like any other.
      hit.reachable = false
    }
    return false
  }

  return { tryVault, runBend, runWall, wallKick }
}
