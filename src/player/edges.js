import { outside } from '../core/boundaries.js'
import { play } from '../effects/sound.js'
import * as T from 'three'

export function createEdges({
  player,
  avatar,
  race,
  session,
  gates,
  pos,
  fieldFloor,
  transition,
  route,
  recovery,
  beginGuide,
  powerState,
  region,
  notice,
  abilities,
}) {
  const { runner } = avatar
  const { gateAt } = gates
  const { spawn } = recovery

  // Leaving the course only counts once the player has been on it since the last
  // spawn. Otherwise a start away from the course would respawn for ever.
  let onCourse = false,
    placed = null,
    stood = false,
    spawns = 0

  // A turn at the playable boundary also turns the input frame inland.

  function turn(dt) {
    const p = player.pivot
    p.t = Math.min(1, p.t + dt / 0.165)
    const f = T.MathUtils.smoothstep(p.t, 0, 1)
    player.yaw = p.yawStart + f * p.angle
    const angle = p.from + f * p.angle
    const v = Math.min(19, p.speed * (1 - 0.26 * Math.sin(f * Math.PI)) + 1.3 * f)
    player.vx = Math.sin(angle) * v
    player.vz = Math.cos(angle) * v
    runner.rotation.y = angle + Math.PI
    if (p.t === 1) {
      player.pivot = null
      player.contact = 0
    }
  }

  function boundaries(dt) {
    if (race.won) return false
    if (spawns !== transition.spawns) {
      spawns = transition.spawns
      onCourse = false
      stood = player.ground !== fieldFloor
      placed = null
    } else if (player.ground && player.ground !== fieldFloor) stood = true
    // A platform placed away from the course can be jumped from, until the player drops past it.
    if (player.ground) placed = player.ground.placed ? player.ground : null
    const near = placed && pos.y > placed.y - 10
    const hoop = session.mode && gateAt()
    const missed =
      hoop?.hoop &&
      (pos.y < hoop.y - hoop.radius - 5 ||
        (hoop.dive && (pos.x - hoop.x) * hoop.nx + (pos.z - hoop.z) * hoop.nz > 8))
    const missedFloor =
      session.mode &&
      stood &&
      player.ground === fieldFloor &&
      session.mode !== 16 &&
      pos.distanceToSquared(race.start) > 64
    const left =
      session.mode && (missedFloor || (!near && outside(pos, race.start, route, session.mode)))
    if (session.mode && !left) onCourse = true
    if (transition.wipe || (session.mode && !player.crash && (missed || (left && onCourse)))) {
      if (!transition.wipe && !player.crash) {
        abilities.points = 0
        transition.failed = true
      }
      const before = transition.wipe
      transition.wipe += dt
      if (before < 0.47 && transition.wipe >= 0.47) {
        const time = transition.wipe
        const died = !!player.crash || transition.failed
        spawn(!!player.crash || !!transition.fell)
        play('respawn')
        if (died) play('revive', { delay: 0.12 })
        transition.wipe = time
      }
      if (transition.wipe >= 0.95) {
        transition.wipe = 0
        if (transition.pendingGuide) {
          transition.pendingGuide = false
          beginGuide()
        }
      }
      return true
    }
    if (powerState.hover) return false
    const edge = Math.max(Math.abs(pos.x), Math.abs(pos.z))
    if (edge < region.limit - 9) transition.returning = false
    if (edge < region.limit - 7 || player.pivot?.edge || player.crash || player.climb) return false
    if (transition.returning && edge < region.limit - 4) return false
    if (!(
      (Math.abs(pos.x) >= region.limit - 7 && pos.x * player.vx > 0) ||
      (Math.abs(pos.z) >= region.limit - 7 && pos.z * player.vz > 0)
    ))
      return false
    transition.returning = true
    const speed = Math.hypot(player.vx, player.vz)
    // Rotate the input frame too, so holding forward continues back inland.
    if (player.flight || player.swimming) {
      player.yaw += Math.PI
      player.vx = -player.vx
      player.vz = -player.vz
    } else {
      player.pivot = {
        from: Math.atan2(player.vx, player.vz),
        angle: Math.PI,
        speed,
        t: 0,
        edge: true,
        yawStart: player.yaw,
      }
      notice('Turn back', 0.65)
    }
    return false
  }
  return { turn, boundaries }
}
