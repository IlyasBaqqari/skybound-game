import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { gravityFor } from './flight-limits.js'

// Open ground that is too steep to stand on. Platforms, paths laid on decks and
// Super Runs keep their footing.
export function createSliding({ actor, terrain, feedback }) {
  const { avatar, player, pos, powerState } = actor
  const { surface, fieldFloor } = terrain
  const { body, limbs } = avatar
  const { fall } = player
  // Where the slide was a moment ago, to notice when something is holding it.
  const anchor = { x: 0, z: 0, time: 0 }

  function gradient(reach) {
    const { height } = surface
    return [
      (height(pos.x + reach, pos.z) - height(pos.x - reach, pos.z)) / (2 * reach),
      (height(pos.x, pos.z + reach) - height(pos.x, pos.z - reach)) / (2 * reach),
    ]
  }
  // Both the hillside and the ground underfoot have to be steep. That leaves
  // narrow ledges on a cliff safe, and ignores a single tilted patch.
  function readSlope() {
    const wide = gradient(1),
      near = gradient(0.3)
    fall.grade = Math.min(Math.hypot(...wide), Math.hypot(...near))
    const x = wide[0] + near[0],
      z = wide[1] + near[1]
    const length = Math.hypot(x, z) || 1
    fall.x = -x / length
    fall.z = -z / length
    return fall.grade
  }
  function stand() {
    player.sliding = false
    player.loose = 0
    player.slopeKick = null
  }
  // Pinned against a wall or in the bottom of a gully, the runner can stand and
  // jump out. This lasts until they leave the spot.
  function wedged(dt) {
    if (player.wedge) {
      if (Math.hypot(pos.x - player.wedge.x, pos.z - player.wedge.z) < 0.5) return true
      player.wedge = null
    }
    if (!player.sliding) return false
    anchor.time += dt
    if (anchor.time < 0.3) return false
    const held = Math.hypot(pos.x - anchor.x, pos.z - anchor.z) < 0.3
    Object.assign(anchor, { x: pos.x, z: pos.z, time: 0 })
    if (held) player.wedge = { x: pos.x, z: pos.z }
    return held
  }

  // Decide whether the ground holds before anything else uses it.
  function checkFooting(dt) {
    const { slope } = mechanics
    if (!player.ground || powerState.surfTime > 0) {
      // Landing on a steep hill, or a run ending on one, slides straight away.
      player.sliding = false
      player.loose = Infinity
      player.wedge = null
      return
    }
    if (
      !slope.slides ||
      player.ground !== fieldFloor ||
      readSlope() < (player.sliding ? slope.settleGrade : slope.slideGrade) ||
      wedged(dt)
    ) {
      stand()
      return
    }
    if (player.sliding) return
    // Running over a short steep bank, or up to a lip, keeps its footing.
    player.loose += dt
    if (player.loose < slope.foothold) return
    player.sliding = true
    Object.assign(anchor, { x: pos.x, z: pos.z, time: 0 })
  }

  // Gravity does the work. Input only drifts across the hill, or eases the speed.
  function slide(dt, input, dx, dz) {
    const { slope } = mechanics
    const strength = Math.min(1, input)
    // Speeds are measured along the hill, so steeper ground covers less map.
    const level = 1 / Math.hypot(1, fall.grade)
    const lean = strength * (dx * fall.x + dz * fall.z)
    const steepness = T.MathUtils.smoothstep(fall.grade, slope.slideGrade, 3)
    const top =
      T.MathUtils.lerp(slope.slowest, slope.fastest, steepness) * (1 + slope.lean * lean) * level
    let down = player.vx * fall.x + player.vz * fall.z
    const pull = gravityFor(powerState) * fall.grade * level * level
    if (down < top) down = Math.min(top, down + (down < 0 ? slope.uphillBrake : pull) * dt)
    else down = top + (down - top) * Math.exp(-5 * dt)
    let across = player.vz * fall.x - player.vx * fall.z
    const drift = strength * (dz * fall.x - dx * fall.z) * slope.drift
    across += (drift - across) * (1 - Math.exp(-4 * dt))
    player.vx = fall.x * down - fall.z * across
    player.vz = fall.z * down + fall.x * across
    player.grace = player.edgeTime = 0
    return Math.hypot(down, across)
  }

  // Jumping off a slide goes out and down. It can't be used again until the
  // runner is lower, so kicks between two hillsides never gain height.
  function kickOff() {
    const { slope } = mechanics
    const last = player.slopeKick
    if (last && pos.y > last.y - slope.kickDrop) return
    const across = (player.vz * fall.x - player.vx * fall.z) * 0.6
    const down = Math.max(0, player.vx * fall.x + player.vz * fall.z) * 0.25 + slope.kickAway
    player.vx = fall.x * down - fall.z * across
    player.vz = fall.z * down + fall.x * across
    player.vy = slope.kickLift
    player.slopeKick = { x: fall.x, z: fall.z, y: pos.y, free: false }
    player.ground = null
    player.sliding = false
    player.chain = 0
    player.grace = player.buffer = player.edgeTime = 0
    feedback('Slope kick')
  }
  // No turning back to the hill until the kick has lost height or met a wall.
  function holdKick() {
    const kick = player.slopeKick
    if (!kick || kick.free || player.ground) return
    const { kickAway, kickDrop } = mechanics.slope
    if (pos.y < kick.y - kickDrop) {
      kick.free = true
      return
    }
    const short = kickAway * 0.8 - (player.vx * kick.x + player.vz * kick.z)
    if (short <= 0) return
    player.vx += kick.x * short
    player.vz += kick.z * short
  }
  // A kick that comes down on the same steep hill carries on sliding. The height
  // it drops through isn't a fall.
  const softLanding = () => !!player.slopeKick && readSlope() >= mechanics.slope.slideGrade

  // Leaning back with the feet out in front and the arms wide for balance.
  function poseSlide(dt) {
    player.slidePose = T.MathUtils.damp(player.slidePose, player.sliding ? 1 : 0, 12, dt)
    const amount = player.slidePose
    if (amount < 0.01) return
    const { lerp, clamp } = T.MathUtils
    // A steeper hill leaves less room to lean back before touching it.
    const back = clamp(Math.PI / 2 - Math.atan(fall.grade) - 0.42, -0.1, 0.35)
    body.position.y = lerp(body.position.y, -0.12, amount)
    body.rotation.x = lerp(body.rotation.x, back, amount)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.x = lerp(leg.rotation.x, 0.42 + 0.2 * k, amount)
      arm.rotation.x = lerp(arm.rotation.x, -0.35, amount)
      arm.rotation.z = lerp(arm.rotation.z, k * 1.15, amount)
    }
  }

  return { checkFooting, slide, kickOff, holdKick, softLanding, poseSlide }
}
