import * as T from 'three'
import { WALK, RUN } from './speeds.js'
import { mechanics } from '../core/mechanics.js'
import { showFlow } from '../ui/flow-text.js'
import { play, stepUp } from '../effects/sound.js'

export function createJumps({ actor, progress, practiceRuns, feedback, terrain }) {
  const { pos, player, powerState, abilities } = actor
  const { session, route, airSchool } = progress
  const { runs, trials } = practiceRuns
  function boostJump(fast, edge) {
    const v = Math.hypot(player.vx, player.vz)
    if (!powerState.surfTime && v > 0 && (fast || edge)) {
      const gain = Math.min(19, v + (fast ? 1.55 : 0) + (edge ? mechanics.jump.edgeSpeed : 0)) / v
      player.vx *= gain
      player.vz *= gain
    }
    const links = fast && player.airTime >= mechanics.jump.chainAirTime
    player.chain = links ? player.chain + 1 : 0
    if (player.chain) {
      showFlow(player.chain, abilities.link(player.chain), abilities.hasRoom)
      play('flow', { rate: stepUp(player.chain - 1) })
    }
  }
  function nextCourseDeck() {
    return session.mode &&
      player.ground &&
      !player.ground.rail &&
      !player.ground.railSide &&
      !player.ground.launch &&
      !player.ground.takeoff &&
      !airSchool()
      ? route[player.ground.order || 0]
      : null
  }
  function fitJump(next, dir, alignment, speed, dx, dz) {
    if (alignment > 0.8 && speed > (session.mode ? 10 : 8)) {
      const range = Math.hypot(next.x - pos.x, next.z - pos.z)
      const along = ((next.x - pos.x) * dx + (next.z - pos.z) * dz) / range
      if (along > 0.72 && (!session.mode || (!next.aerial && !next.wave && range < 15.6))) {
        // These arcs were drawn at 24 m/s². A stronger pull needs a quicker hop
        // to clear the same height, so times shrink and launch speeds grow.
        const { normal, flowCharge } = mechanics.gravity
        const gravity = powerState.flowTime > 0 ? flowCharge : normal
        const pull = Math.max(1, Math.sqrt(gravity / 24))
        const seconds = T.MathUtils.clamp(
          range / Math.hypot(player.vx, player.vz),
          0.57 / pull,
          0.93 / pull,
        )
        player.vy = T.MathUtils.clamp(
          (gravity / 2) * seconds + (next.y - pos.y) / seconds,
          5.6 * pull,
          (dir < 0 ? 14.9 : 11.2) * pull,
        )
      }
    }
  }
  function aimFastJump(alignment, speed, dx, dz) {
    // Flatten a high-speed jump onto the next close landing. Aiming
    // across the inside of a bend still leaves the player a free jump.
    const line = player.ground?.fastLine && runs[player.ground.practice - 1]
    const dir = line && trials.attempt?.run === line ? trials.attempt.dir : 1
    const next = line ? line.points[player.ground.stage + dir] : nextCourseDeck()
    if (next) fitJump(next, dir, alignment, speed, dx, dz)
  }
  function groundJump(speed, alignment, dx, dz) {
    const { walking, running, edgeBonus, chainContact, fastChainContact } = mechanics.jump
    const window = speed > 11 ? fastChainContact : chainContact
    const fast = player.contact < window && speed > 6.6 && alignment > 0.65
    const edge = player.edgeTime > 0 && alignment > 0.3
    boostJump(fast, edge)
    player.vy =
      T.MathUtils.lerp(walking, running, T.MathUtils.smoothstep(speed, WALK, RUN)) +
      (edge ? edgeBonus : 0) +
      player.slopeLift
    // A chain lifts the next jump. Launch speed grows with the root of height.
    const { firstLift, secondLift, fullLift } = mechanics.flow
    const lift = [1, firstLift, secondLift, fullLift][Math.min(3, player.chain)]
    player.vy *= Math.sqrt(lift)
    aimFastJump(alignment, speed, dx, dz)
    if (edge) feedback('Edge jump')
    player.takeoff = { edge, chain: player.chain }
    player.sprung = {
      edge,
      chain: player.chain,
      ground: player.ground,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      vx: player.vx,
      vz: player.vz,
    }
    play(edge ? 'edge_jump' : 'jump')
    player.ground = null
    player.airTime = 0
    player.grace = player.buffer = player.edgeTime = 0
  }

  // Jumping off a steep hill during a Super Run throws the player clear of it and
  // spends some of the run. Badge level III makes it a long arc.
  function slopeJump() {
    const { surface, fieldFloor } = terrain
    if (!powerState.surfTime || player.ground !== fieldFloor) return false
    const { height } = surface
    const sx = (height(pos.x + 1, pos.z) - height(pos.x - 1, pos.z)) / 2,
      sz = (height(pos.x, pos.z + 1) - height(pos.x, pos.z - 1)) / 2
    const steep = Math.hypot(sx, sz)
    const { superRun } = mechanics
    if (steep < superRun.steepGrade) return false
    const far = abilities.level('surf') > 2
    const x = -sx / steep,
      z = -sz / steep
    // Keep the speed that runs along the hill or down it, never into it.
    const into = Math.min(0, player.vx * x + player.vz * z)
    const away = far ? superRun.leapAway : superRun.hopAway
    player.vx = (player.vx - into * x) * 0.6 + x * away
    player.vz = (player.vz - into * z) * 0.6 + z * away
    player.vy = far ? superRun.leapLift : superRun.hopLift
    powerState.surfYaw = Math.atan2(-player.vx, -player.vz)
    powerState.surfTime = Math.max(0.001, powerState.surfTime - superRun.slopeJumpCost)
    powerState.grade = 0
    powerState.leap = true
    player.ground = null
    player.grace = player.buffer = player.edgeTime = 0
    play('jump')
    feedback(far ? 'Slope leap' : 'Slope jump', 0.7, true)
    return true
  }

  return { groundJump, slopeJump }
}
