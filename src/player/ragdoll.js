import { mechanics } from '../core/mechanics.js'
import { inCurve } from '../core/curves.js'
import { nearestFace, over, WALL } from '../core/angled-shapes.js'
import * as T from 'three'

// A limp runner, thrown by whatever speed they hit the ground with. Fourteen points held
// together by rods tumble over the terrain and the platforms around them, and the body is
// then posed to match. It only runs during a crash.

const [HIP, SHOULDER, ELBOW, HAND, KNEE, FOOT] = [0, 2, 4, 6, 8, 10],
  HEAD = 12,
  CORE = 13,
  COUNT = 14
// The left of each pair comes first. How far each point keeps off the ground, in metres.
const size = [0.17, 0.17, 0.16, 0.16, 0.08, 0.08, 0.09, 0.09, 0.1, 0.1, 0.09, 0.09, 0.3, 0.19]
// Where the points sit on a standing runner that aren't joints of their own.
const ends = { hand: [0, -0.27, 0], foot: [0, -0.31, 0], head: [0, 0.29, 0], core: [0, 0.25, 0] }

// How far the hips are above the feet of a standing runner.
export const HIP_HEIGHT = 0.7

// Rods between points: from, to, length and how stiff. The neck gives a little.
const HIPS = 0.33,
  SHOULDERS = 0.83,
  SIDE = Math.hypot(0.25, 0.54),
  CROSS = Math.hypot(0.58, 0.54)
const rods = [
  [HIP, HIP + 1, HIPS, 1],
  [SHOULDER, SHOULDER + 1, SHOULDERS, 1],
  [HEAD, CORE, 0.63, 0.5],
]
// The least room between points, so the body doesn't fold through itself.
const gaps = [
  [HAND, HAND + 1, 0.2],
  [KNEE, KNEE + 1, 0.22],
  [FOOT, FOOT + 1, 0.2],
  [ELBOW, ELBOW + 1, 0.6],
]
for (const k of [0, 1]) {
  const other = 1 - k
  rods.push(
    [HIP + k, SHOULDER + k, SIDE, 1],
    [HIP + k, SHOULDER + other, CROSS, 1],
    [HIP + k, CORE, Math.hypot(HIPS / 2, 0.29), 1],
    [SHOULDER + k, CORE, Math.hypot(SHOULDERS / 2, 0.25), 1],
    [HEAD, SHOULDER + k, Math.hypot(0.415, 0.38), 0.6],
    [SHOULDER + k, ELBOW + k, 0.25, 1],
    [ELBOW + k, HAND + k, 0.27, 1],
    [HIP + k, KNEE + k, 0.3, 1],
    [KNEE + k, FOOT + k, 0.31, 1],
  )
  gaps.push(
    [CORE, ELBOW + k, 0.38],
    [CORE, HAND + k, 0.36],
    [CORE, KNEE + k, 0.46],
    [CORE, FOOT + k, 0.6],
    [HEAD, ELBOW + k, 0.42],
    [HEAD, HAND + k, 0.42],
    [HEAD, KNEE + k, 0.75],
    [HEAD, FOOT + k, 0.7],
    [HIP + k, FOOT + k, 0.46],
    [SHOULDER + k, HAND + k, 0.4],
    [KNEE + k, FOOT + other, 0.2],
    [HAND + k, HIP + k, 0.26],
  )
}
// Joints that bend one way only: root, middle, end, and which way the middle points.
const hinges = [0, 1].flatMap((k) => [
  [HIP + k, KNEE + k, FOOT + k, 1],
  [SHOULDER + k, ELBOW + k, HAND + k, -1],
])

const ROUNDS = 6,
  // How far from the middle a rolling body meets the ground.
  GIRTH = 0.5,
  { clamp, smoothstep } = T.MathUtils,
  vectors = (n) => Array.from({ length: n }, () => new T.Vector3())

// `onSplash` hears where they went into the water, its level and the drop that would match.
export function createRagdoll({ avatar, pos, collision, surface, water, onSplash }) {
  const { runner, body, limbs, head, trunk } = avatar,
    { localPlatforms, inside } = collision,
    { height, grid } = surface
  const points = vectors(COUNT),
    // Where each was a step ago, which is also how fast it's going.
    last = vectors(COUNT),
    // Which way the ground under each one faces, how far along that it lies and how well it
    // holds.
    slopes = vectors(COUNT),
    planes = new Float32Array(COUNT),
    holds = new Float32Array(COUNT),
    // How hard each came down this step.
    fall = new Float32Array(COUNT),
    nearby = []
  // How many points were on the ground a step ago. They carry the whole body between them.
  let bearing = COUNT,
    // The fastest anything goes up, so being squeezed out of a corner can't launch them.
    highest = 0,
    // The most speed and height any part set off with, as energy. Nothing goes faster than
    // that and its fall allow, however hard a cliff face pushes the body back out.
    energy = 0,
    // How long they've been on the ground and in the water, in seconds.
    down = 0,
    soaked = 0
  const [right, up, back, slope, a, b, c, bent] = vectors(8),
    basis = new T.Matrix4(),
    facing = new T.Quaternion(),
    inverse = new T.Quaternion()

  // The torso's own axes, from its four corners.
  function frame() {
    const [hipL, hipR, shoulderL, shoulderR] = points
    up.addVectors(shoulderL, shoulderR).sub(hipL).sub(hipR).normalize()
    right.subVectors(shoulderR, shoulderL).add(hipR).sub(hipL)
    right.addScaledVector(up, -right.dot(up)).normalize()
    back.crossVectors(right, up)
  }

  const hips = (target) => target.addVectors(points[HIP], points[HIP + 1]).multiplyScalar(0.5)

  // Take over from whatever pose the runner is in. `velocity` is what they came down with.
  function start(velocity) {
    runner.updateWorldMatrix(true, true)
    limbs.forEach(({ leg, arm, shin, fore }, k) => {
      leg.getWorldPosition(points[HIP + k])
      arm.getWorldPosition(points[SHOULDER + k])
      shin.getWorldPosition(points[KNEE + k])
      fore.getWorldPosition(points[ELBOW + k])
      fore.localToWorld(points[HAND + k].fromArray(ends.hand))
      shin.localToWorld(points[FOOT + k].fromArray(ends.foot))
    })
    head.localToWorld(points[HEAD].fromArray(ends.head))
    trunk.localToWorld(points[CORE].fromArray(ends.core))
    frame()
    const { carry, shove, kick, leap, pitch, whirl, roll } = mechanics.falling.tumble,
      speed = Math.hypot(velocity.x, velocity.z)
    // The ground kicks them up and over, the way they were heading.
    a.set(velocity.x, 0, velocity.z)
    if (speed < 0.5) a.copy(back).negate().setY(0)
    a.normalize()
    const middle = hips(bent),
      thrown = leap * speed - kick * velocity.y,
      spin = pitch + whirl * speed
    highest = energy = down = soaked = 0
    points.forEach((p, i) => {
      // Turning about the hips: what's above goes forward, and what's in front goes down.
      const high = p.y - middle.y,
        ahead = c.subVectors(p, middle).dot(a),
        side = i < HEAD ? (i % 2) - 0.5 : 0
      b.copy(a).multiplyScalar(Math.max(shove, speed * carry) + spin * high + roll * side)
      b.y = thrown - spin * ahead + roll * side
      highest = Math.max(highest, b.y)
      energy = Math.max(energy, b.lengthSq() / 2 + mechanics.gravity.normal * p.y)
      last[i].copy(p).addScaledVector(b, -1 / 120)
    })
    bearing = COUNT
    nearby.length = 0
    const reach = 4 + speed
    for (const p of localPlatforms()) {
      const w = p.radius ?? p.w / 2,
        d = p.radius ?? p.d / 2
      if (Math.abs(p.x - pos.x) < w + reach && Math.abs(p.z - pos.z) < d + reach) nearby.push(p)
    }
  }

  function pull([i, j, length, stiff], apart) {
    a.subVectors(points[j], points[i])
    const d = a.length() || 0.001
    if (apart && d >= length) return
    a.multiplyScalar((0.5 * (apart ? 0.5 : stiff) * (d - length)) / d)
    points[i].add(a)
    points[j].sub(a)
  }
  // Knees stay in front of the leg and elbows behind the arm.
  function hinge([root, middle, end, way]) {
    a.addVectors(points[root], points[end]).multiplyScalar(0.5)
    const wrong = way * b.subVectors(points[middle], a).dot(back)
    if (wrong <= 0) return
    points[middle].addScaledVector(back, -way * wrong * 0.5)
    points[root].addScaledVector(back, way * wrong * 0.25)
    points[end].addScaledVector(back, way * wrong * 0.25)
  }

  // Being lifted clear isn't a jump.
  function lift(i, rise) {
    points[i].y += rise
    last[i].y += rise
    return true
  }
  // Out through the side of a wall, coming off it slower than it went in.
  function eject(i, x, z, depth) {
    const at = points[i],
      was = last[i],
      going = (at.x - was.x) * x + (at.z - was.z) * z,
      back = depth + going - Math.max(going, -0.25 * going)
    at.x += x * depth
    at.z += z * depth
    was.x += x * back
    was.z += z * back
  }
  // Caves have roofs and hanging sides.
  function underRoof(p, was, r) {
    const low = { x: p.x, y: p.y - r, z: p.z }
    if (!grid.volumeContact(low, { x: was.x, y: was.y - r, z: was.z }, 2 * r, 0)) return
    p.set(low.x, low.y + r, low.z)
  }
  // The same for an angled piece: out by its nearest face. Sloping tops are ground already.
  function keepOutOf(p, i, at, r) {
    if (!p.sloped && last[i].y >= p.y + r - 0.12)
      return over(p, at.x, at.z, 0.23) && lift(i, p.y + r - at.y)
    const face = nearestFace(p, at.x, at.y, at.z, r)
    if (!face) return
    const { x, y, z, depth } = face,
      flat = Math.hypot(x, z)
    if (y >= WALL) return !p.sloped && lift(i, depth / y)
    if (flat > 0.05) return eject(i, x / flat, z / flat, depth / flat)
  }
  // Keep a point out of one platform. It comes to rest on top, or stops against the side.
  function keepOut(p, i) {
    const at = points[i],
      r = size[i],
      rise = p.y + r - at.y
    if (rise < 0) return
    if (p.faces) return keepOutOf(p, i, at, r)
    const from = last[i].y >= p.y + r - 0.12
    if (p.kind === 'bend' ? !inCurve(p, at) || !from : from && !inside(p, at)) return
    if (from) return lift(i, rise)
    if (p.kind === 'ramp' || at.y < (p.bottom ?? (p.kind === 'bridge' ? p.y - 0.6 : -Infinity)) - r)
      return
    const x = at.x - p.x,
      z = at.z - p.z
    if (p.radius) {
      const d = Math.hypot(x, z) || 0.001
      if (d >= p.radius + r) return
      if (rise < p.radius + r - d) return lift(i, rise)
      return eject(i, x / d, z / d, p.radius + r - d)
    }
    const deepX = p.w / 2 + r - Math.abs(x),
      deepZ = p.d / 2 + r - Math.abs(z)
    if (deepX <= 0 || deepZ <= 0) return
    // Out by the nearest way. Going right through to the far side would drag the rest along.
    if (rise < Math.min(deepX, deepZ)) return lift(i, rise)
    if (deepX < deepZ) eject(i, Math.sign(x), 0, deepX)
    else eject(i, 0, Math.sign(z), deepZ)
  }

  // Which way the ground faces at a point, measured across twice `reach`.
  function incline(target, { x, y, z }, reach) {
    target
      .set(
        height(x - reach, z, y) - height(x + reach, z, y),
        2 * reach,
        height(x, z - reach, y) - height(x, z + reach, y),
      )
      .normalize()
  }
  // Water bears a point up and carries it along, more the further under it is. The swell
  // reaches each part in turn, and every limb at its own moment, so a body never lies still.
  function wade(i, move, level, dt) {
    const { drag, body, limbs, swell, pace } = mechanics.falling.tumble.water,
      { x, y, z } = points[i],
      limb = i >= ELBOW && i < HEAD,
      wave = x * 1.7 + z * 1.3 - soaked * pace + (limb ? i : 0),
      under = clamp((level + swell * Math.sin(wave) - y) / 0.3, 0, 1)
    if (!under) return
    const { gravity } = mechanics,
      caught = 1 - Math.exp(-drag * under * dt),
      sway = swell * pace * Math.sin(wave) * dt
    move.x += (sway * 0.8 - move.x) * caught
    move.y += (-swell * pace * Math.cos(wave) * dt - move.y) * caught
    move.z += (sway * 0.6 - move.z) * caught
    move.y += (limb ? limbs : body) * under * gravity.normal * dt * dt
  }

  // `sunk` lowers the ground for lava, which takes the runner in slowly.
  function step(dt, sunk = null) {
    const { gravity } = mechanics,
      { bounce, grip, sheer, rolls, settles } = mechanics.falling.tumble,
      core = points[CORE],
      settled = smoothstep(down, ...settles),
      level = sunk === null && water.wet(core.x, core.z) ? water.waterAt(core.x, core.z) : -Infinity
    if (bearing) down += dt
    // The lie of the land under the whole body.
    if (sunk === null) incline(slope, core, 0.5)
    else slope.set(0, 1, 0)
    const steep = Math.hypot(slope.x, slope.z)
    if (steep > rolls && bearing && core.y > level)
      roll(dt, steep, smoothstep(steep, rolls, sheer) * (1 - settled))
    if (core.y < level) {
      if (!soaked)
        onSplash(core, level, core.distanceToSquared(last[CORE]) / (dt * dt * 2 * gravity.normal))
      soaked += dt
    }
    points.forEach((p, i) => {
      a.subVectors(p, last[i]).multiplyScalar(0.997)
      last[i].copy(p)
      a.clampLength(0, Math.sqrt(2 * Math.max(0, energy - gravity.normal * p.y)) * dt)
      a.y = Math.min(a.y, highest * dt) - gravity.normal * dt * dt
      wade(i, a, level, dt)
      p.add(a)
      if (grid?.volumeContact) underRoof(p, last[i], size[i])
      const ground = sunk ?? height(p.x, p.z, Math.max(p.y, last[i].y) - size[i])
      fall[i] = Math.max(0, -a.y)
      // Each part lies on its own bit of ground, so a dip cradles them instead of carrying
      // them along it.
      if (sunk === null && p.y < ground + 0.6) incline(slopes[i], p, 0.15)
      else slopes[i].set(0, 1, 0)
      const lean = Math.hypot(slopes[i].x, slopes[i].z)
      holds[i] = grip * Math.max(settled, 1 - lean / sheer)
      planes[i] = slopes[i].dot(p) + (ground + size[i] - p.y) * slopes[i].y
    })
    let landed = 0
    for (let round = 0; round < ROUNDS; round++) {
      frame()
      for (const rod of rods) pull(rod, false)
      for (const gap of gaps) pull(gap, true)
      for (const joint of hinges) hinge(joint)
      const final = round === ROUNDS - 1
      points.forEach((p, i) => {
        // How well whatever it's touching holds it.
        let held = -1
        const deep = planes[i] - slopes[i].dot(p)
        if (deep > 0) {
          p.addScaledVector(slopes[i], deep)
          // One that began the step in the ground comes out without being thrown.
          last[i].addScaledVector(slopes[i], Math.max(0, planes[i] - slopes[i].dot(last[i])))
          held = holds[i]
        }
        for (const deck of nearby) if (keepOut(deck, i)) held = grip
        if (!final || held < 0) return
        landed++
        land(i, dt, bounce, held)
      })
    }
    bearing = landed
    frame()
  }
  // On a hill the body turns over as fast as it's going down, so it rolls instead of sliding.
  function roll(dt, steep, strength) {
    const core = points[CORE],
      down = b.set(slope.x / steep, 0, slope.z / steep),
      axis = c.set(down.z, 0, -down.x)
    let speed = 0,
      turning = 0,
      spread = 0
    points.forEach((p, i) => {
      a.subVectors(p, last[i])
      bent.subVectors(p, core)
      speed += a.dot(down) / COUNT
      turning += bent.cross(a).dot(axis)
      spread += p.distanceToSquared(core)
    })
    const short = speed / GIRTH - turning / spread,
      push = clamp(short, 0, 70 * strength * dt * dt)
    points.forEach((p, i) => last[i].addScaledVector(a.subVectors(p, core).cross(axis), push))
  }
  // A point on the ground bounces a little and drags, harder the harder it landed.
  function land(i, dt, bounce, grip) {
    const p = points[i],
      was = last[i],
      hit = fall[i] / dt > 2.5 ? fall[i] : 0
    was.y = p.y - bounce * hit
    const x = p.x - was.x,
      z = p.z - was.z,
      going = Math.hypot(x, z),
      weight = (mechanics.gravity.normal * dt * dt * COUNT) / (bearing || COUNT),
      drag = clamp((grip * (weight + 0.6 * hit)) / (going || 1), 0, 1)
    was.x += x * drag
    was.z += z * drag
  }

  // Pose the body to match. Joints turn about their own places on the torso.
  function pose() {
    basis.makeBasis(right, up, back)
    facing.setFromRotationMatrix(basis)
    inverse.copy(runner.quaternion).invert()
    body.quaternion.multiplyQuaternions(inverse, facing)
    hips(a).sub(pos)
    body.position.copy(a).applyQuaternion(inverse)
    body.position.sub(a.set(0, HIP_HEIGHT, 0).applyQuaternion(body.quaternion))
    inverse.copy(facing).invert()
    limbs.forEach(({ leg, arm, shin, fore }, k) => {
      fold(leg, shin, HIP + k, KNEE + k, FOOT + k, -1)
      fold(arm, fore, SHOULDER + k, ELBOW + k, HAND + k, 1)
    })
  }
  function fold(joint, lower, root, middle, end, way) {
    a.subVectors(points[middle], points[root]).applyQuaternion(inverse).normalize()
    b.subVectors(points[end], points[middle]).applyQuaternion(inverse).normalize()
    // The joint's axis lies across its bend. A straight limb takes it from the torso.
    c.crossVectors(a, b).multiplyScalar(way)
    c.x += 0.25
    a.negate()
    c.addScaledVector(a, -c.dot(a)).normalize()
    bent.crossVectors(c, a)
    joint.quaternion.setFromRotationMatrix(basis.makeBasis(c, a, bent))
    lower.rotation.set(way * Math.acos(clamp(-a.dot(b), -1, 1)), 0, 0)
  }

  // Where the hips are, how fast the body still moves and how long it's been in water.
  return {
    start,
    step,
    pose,
    hips,
    soaked: () => soaked,
    speed: (dt) => points[CORE].distanceTo(last[CORE]) / dt,
  }
}
