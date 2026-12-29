import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { gravityFor } from './flight-limits.js'

// Open ground that is too steep to stand on. Hills slide, and faces close to
// vertical drop the runner. Platforms and Super Runs keep their footing.
export function createSliding({ actor, progress, terrain, collision, feedback, surf }) {
  const { avatar, player, pos, powerState } = actor
  const { mountain, region, surface, fieldFloor } = terrain
  const { session } = progress
  const { height } = surface
  const { move, gradient, openLand, STEP_HEIGHT } = collision
  const { body, limbs } = avatar
  const { fall } = player
  // Where the runner was a moment ago, to notice when something is holding them.
  const anchor = { x: 0, y: 0, z: 0, time: 0 }
  // How fast the runner was dropping down a face, to carry into a slide.
  let dropSpeed = 0

  // Both the hillside and the ground underfoot have to be steep. That leaves
  // narrow ledges on a cliff safe, and ignores a single tilted patch. Someone
  // already on their way down needs a wider ledge to stop on. At the foot of a
  // hill the ground just below is level, so that holds too.
  function readSlope() {
    const wide = gradient(1),
      near = gradient(player.sliding || player.slipping ? 0.6 : 0.3)
    fall.grade = Math.min(Math.hypot(...wide), Math.hypot(...near))
    const x = wide[0] + near[0],
      z = wide[1] + near[1]
    const length = Math.hypot(x, z) || 1
    fall.x = -x / length
    fall.z = -z / length
    const drop = height(pos.x, pos.z) - wayDown(0.5).y
    if (drop < 0.25) fall.grade = Math.min(fall.grade, drop / 0.5)
    if (!fieldFloor.piece) fall.grade = openLand.footing(fall.grade, fall)
    if (fall.grade >= mechanics.slope.settleGrade && onTrail()) fall.grade = 0
    return fall.grade
  }
  function onTrail() {
    if (session.mode || region.worldIndex) return false
    const { trailReach, trailDepth } = mechanics.slope
    const trail = mountain.highlandDetail(pos.x, pos.z)
    return trail.distance <= trailReach && height(pos.x, pos.z) > trail.y - trailDepth
  }
  // The lowest ground this far away, or here if it all rises.
  function wayDown(reach) {
    const lowest = { x: 0, z: 0, y: height(pos.x, pos.z) }
    for (let i = 0; i < 16; i++) {
      const x = Math.sin((i * Math.PI) / 8),
        z = Math.cos((i * Math.PI) / 8)
      const y = height(pos.x + x * reach, pos.z + z * reach)
      if (y < lowest.y) Object.assign(lowest, { x, z, y })
    }
    return lowest
  }
  // In a crease the average slope can point into the far side. Look around for
  // the way down instead, and drop any speed that would run into that side.
  function followCrease() {
    const here = height(pos.x, pos.z)
    const falls = (reach) => height(pos.x + fall.x * reach, pos.z + fall.z * reach) < here
    if (falls(0.05) && falls(0.3)) return
    const { x, z } = wayDown(0.3)
    if (!x && !z) return
    Object.assign(fall, { x, z })
    const along = Math.max(0, player.vx * x + player.vz * z)
    player.vx = x * along
    player.vz = z * along
  }
  function dropAnchor() {
    Object.assign(anchor, { x: pos.x, y: pos.y, z: pos.z, time: 0 })
  }
  function stand() {
    if (player.sliding || player.slipping) player.repelled = true
    player.sliding = player.slipping = false
    player.loose = 0
    player.slopeKick = null
  }
  // Pinned against a wall or in the bottom of a gully, the runner can stand and
  // jump out. This lasts until they leave the spot.
  function wedged(dt) {
    const { wedge } = player
    if (wedge) {
      if (Math.hypot(pos.x - wedge.x, pos.y - wedge.y, pos.z - wedge.z) < 0.5) return true
      player.wedge = null
    }
    if (!player.sliding && !player.slipping) return false
    anchor.time += dt
    if (anchor.time < 0.3) return false
    const held = Math.hypot(pos.x - anchor.x, pos.y - anchor.y, pos.z - anchor.z) < 0.3
    dropAnchor()
    if (held) player.wedge = { x: pos.x, y: pos.y, z: pos.z }
    return held
  }

  // Decide whether the ground holds before anything else uses it.
  function checkFooting(dt) {
    const { slope } = mechanics
    const climbs =
      slope.slides &&
      powerState.surfTime > 0 &&
      player.ground === fieldFloor &&
      readSlope() >= slope.slideGrade
    player.climbing = climbs ? mechanics.superRun.climbMemory : Math.max(0, player.climbing - dt)
    if (!player.ground || powerState.surfTime > 0) {
      // Landing on a steep hill, or a run ending on one, slides straight away.
      player.sliding = false
      player.loose = Infinity
      if (player.ground) player.slipping = false
      if (player.slipping) wedged(dt)
      else player.wedge = null
      return
    }
    if (
      !slope.slides ||
      player.ground !== fieldFloor ||
      readSlope() < (player.sliding || player.slipping ? slope.settleGrade : slope.slideGrade) ||
      wedged(dt)
    ) {
      stand()
      return
    }
    if (!player.sliding) {
      // Running over a short steep bank, or up to a lip, keeps its footing.
      // A face too steep to slide down never does.
      player.loose += dt
      if (player.loose < slope.foothold && fall.grade < slope.fallGrade) return
      if (!player.slipping) dropAnchor()
    }
    if (fall.grade >= slope.fallGrade) {
      letGo()
      return
    }
    if (player.slipping) {
      // Carry the drop into the slide, along the hill.
      const down = (dropSpeed * fall.grade) / (1 + fall.grade ** 2)
      player.vx += fall.x * down
      player.vz += fall.z * down
      player.slipping = false
    }
    player.sliding = true
  }

  // Too steep to slide. It counts as a fall from here, however it ends.
  function letGo() {
    const down = Math.max(0, player.vx * fall.x + player.vz * fall.z)
    player.vy = player.sliding ? -down * fall.grade : 0
    player.ground = null
    player.sliding = false
    player.slipping = true
    player.grace = player.edgeTime = 0
    if (player.slopeKick) player.slopeKick.fell = true
  }
  // A Super Run up a hill met a face too steep to follow. It ends there, and the
  // ground underneath decides between a slide and a fall.
  function loseGrip() {
    surf.endSurf()
    player.climbing = 0
    player.loose = Infinity
    if (readSlope() < mechanics.slope.fallGrade) return
    dropAnchor()
    if (player.ground) letGo()
    else player.slipping = true
  }
  // Called when a falling runner meets the ground. On a face too steep to slide
  // down they scrape past it and keep falling. Returns false if the ground catches
  // them instead.
  function slipDown() {
    const { slope } = mechanics
    if (!slope.slides || player.wedge) return false
    if (readSlope() < (player.slipping ? slope.catchGrade : slope.fallGrade)) return false
    if (!player.slipping) dropAnchor()
    player.slipping = true
    if (player.slopeKick) player.slopeKick.fell = true
    const into = Math.min(0, player.vx * fall.x + player.vz * fall.z)
    player.vx -= fall.x * into
    player.vz -= fall.z * into
    dropSpeed = Math.max(0, -player.vy)
    // Ease out from the face until the runner is clear of it.
    for (let i = 0; i < 8; i++) {
      const inside = height(pos.x, pos.z) - pos.y
      if (inside <= 0) return true
      const out = Math.min(0.25, inside / slope.catchGrade + 0.002)
      move('x', fall.x * out)
      move('z', fall.z * out)
    }
    return height(pos.x, pos.z) <= pos.y
  }

  // Whether a bank that slides starts within reach uphill, and is too tall for
  // an ordinary step up.
  function steepBank(reach) {
    const [x, z] = gradient(0.6)
    const length = Math.hypot(x, z)
    if (length < 0.1) return false
    for (let far = 0; far <= reach; far += 0.4) {
      const u = pos.x + (x / length) * far,
        v = pos.z + (z / length) * far
      const grade = Math.min(Math.hypot(...gradient(1, u, v)), Math.hypot(...gradient(0.3, u, v)))
      const rise = height(u + (x / length) * 0.85, v + (z / length) * 0.85) - height(u, v)
      if (grade >= mechanics.slope.slideGrade && rise > STEP_HEIGHT) return true
    }
    return false
  }
  // Leaving water up a bank that slides would only drop the runner back in, so
  // treat it as a wall. The same goes for a hill they have just slid down. They
  // glide along it at the height of limit. Returns true beside one.
  function holdAtBank(lastX, lastZ, limit = height(lastX, lastZ)) {
    if (!mechanics.slope.slides || player.sliding || player.slipping) return false
    // Someone who slid off it needs stopping sooner, where the hill starts to rise.
    if (!steepBank(player.repelled ? 2.4 : 1.2)) return false
    if (height(pos.x, pos.z) <= limit) return true
    const up = uphill()
    const x = pos.x - lastX,
      z = pos.z - lastZ
    const climb = Math.max(0, x * up.x + z * up.z)
    const alongX = x - up.x * climb,
      alongZ = z - up.z * climb
    // Swimmers pushing against the bank at an angle keep most of their speed.
    const along = Math.hypot(alongX, alongZ)
    const glide =
      player.swimming && along > 1e-6
        ? Math.min(mechanics.slope.bankGlide, Math.hypot(x, z) / along)
        : 1
    pos.x = lastX
    pos.z = lastZ
    move('x', alongX * glide)
    move('z', alongZ * glide)
    // Follow the shoreline as it curves, rather than catching on it.
    for (let i = 0; i < 6; i++) {
      const over = height(pos.x, pos.z) - limit
      if (over <= 0) break
      const { x, z, grade } = uphill()
      const back = Math.min(0.15, over / Math.max(0.5, grade) + 0.002)
      move('x', -x * back)
      move('z', -z * back)
    }
    if (height(pos.x, pos.z) > limit + 0.001) {
      pos.x = lastX
      pos.z = lastZ
    }
    const into = Math.max(0, player.vx * up.x + player.vz * up.z)
    player.vx -= up.x * into
    player.vz -= up.z * into
    return true
  }
  // Measured close by, so a cliff to one side can't hide the way past it.
  function uphill() {
    const [x, z] = gradient(0.15)
    const grade = Math.hypot(x, z)
    return { x: x / (grade || 1), z: z / (grade || 1), grade }
  }

  // Someone dropping down a face can't push back into it. They come away from it
  // instead, whichever way they were running before.
  function clearFace() {
    if (!player.slipping || player.ground || powerState.surfTime > 0) return
    if (height(pos.x - fall.x * 0.6, pos.z - fall.z * 0.6) < pos.y) return
    const short = mechanics.slope.dropAway - (player.vx * fall.x + player.vz * fall.z)
    if (short <= 0) return
    player.vx += fall.x * short
    player.vz += fall.z * short
  }

  // Gravity does the work. Input only drifts across the hill, or eases the speed.
  function slide(dt, input, dx, dz) {
    const { slope } = mechanics
    const strength = Math.min(1, input)
    followCrease()
    // Speeds are measured along the hill, so steeper ground covers less map.
    const level = 1 / Math.hypot(1, fall.grade)
    const lean = strength * (dx * fall.x + dz * fall.z)
    const steepness = T.MathUtils.clamp(
      (fall.grade - slope.slideGrade) / (slope.fallGrade - slope.slideGrade),
      0,
      1,
    )
    const top =
      T.MathUtils.lerp(slope.slowest, slope.fastest, steepness) * (1 + slope.lean * lean) * level
    let down = player.vx * fall.x + player.vz * fall.z
    const pull = gravityFor(powerState) * fall.grade * level * level
    if (down < top) down = Math.min(top, down + (down < 0 ? slope.uphillBrake : pull) * dt)
    else down = top + (down - top) * Math.exp(-slope.speedFade * dt)
    let across = player.vz * fall.x - player.vx * fall.z
    const drift = strength * (dz * fall.x - dx * fall.z) * slope.drift
    across += (drift - across) * (1 - Math.exp(-slope.driftRate * dt))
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
    player.slopeKick = { x: fall.x, z: fall.z, y: pos.y, free: false, fell: false }
    player.ground = null
    player.sliding = false
    player.chain = 0
    player.grace = player.buffer = player.edgeTime = 0
    feedback('Slope kick')
  }
  // No turning back to the hill until the kick has lost height or met a wall.
  function holdKick() {
    const kick = player.slopeKick
    if (!kick || player.ground) return
    const { kickAway, kickDrop, kickLift } = mechanics.slope
    // A power has taken over, so the kick is done.
    if (powerState.boostJump || powerState.surfTime > 0 || player.vy > kickLift) {
      player.slopeKick = null
      return
    }
    if (kick.free) return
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
  // it drops through isn't a fall, unless it met a face too steep to slide down.
  function softLanding() {
    const kick = player.slopeKick
    const { kickFall, slideGrade } = mechanics.slope
    if (!kick || kick.fell || kick.y - pos.y > kickFall) return false
    return [1, 0.3].every((reach) => Math.hypot(...gradient(reach)) >= slideGrade)
  }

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

  return {
    checkFooting,
    slide,
    slipDown,
    loseGrip,
    holdAtBank,
    clearFace,
    kickOff,
    holdKick,
    softLanding,
    poseSlide,
  }
}
