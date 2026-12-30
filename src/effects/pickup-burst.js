import * as T from 'three'
import { kinds, particlePool } from './particles.js'

const LIMIT = 260,
  WHITE = new T.Color(0xffffff)
// How each kind of find goes off: its motes, how big it is and how long the motes take to
// reach the runner.
const finds = {
  token: { motes: 11, size: 0.5, life: 0.42 },
  bolt: { motes: 18, size: 0.7, life: 0.5 },
  piece: { motes: 30, size: 0.85, life: 0.7 },
}

// What a collectible leaves behind as it's taken. It flashes and bursts into motes of its own
// colour, which fly out and are then drawn into the runner's chest.
export function createCollect(scene, pos) {
  const pool = particlePool(scene, LIMIT, 3),
    calm = matchMedia('(prefers-reduced-motion: reduce)'),
    motes = [],
    flashes = []

  function take({ x, y, z }, color, kind = 'token') {
    const { motes: count, size, life } = finds[kind],
      tint = new T.Color(color),
      pale = tint.clone().lerp(WHITE, 0.5)
    flashes.push({ x, y, z, tint, pale, size, age: 0, big: kind === 'piece' })
    if (calm.matches) return
    for (let i = 0; i < count && motes.length < LIMIT - 30; i++) {
      // Spread round the outline of the item, and then thrown outwards from it.
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4,
        rise = Math.random() * 2 - 1,
        out = size * (3 + 3 * Math.random())
      motes.push({
        x: x + size * 0.7 * Math.sin(a),
        y: y + size * 0.7 * rise,
        z: z + size * 0.7 * Math.cos(a),
        wayX: out * Math.sin(a),
        wayY: out * (0.35 + 0.8 * rise),
        wayZ: out * Math.cos(a),
        // Where it was last drawn.
        lastX: null,
        lastY: 0,
        lastZ: 0,
        tint: i % 3 ? tint : pale,
        size: (0.07 + 0.05 * Math.random()) * (kind === 'token' ? 1 : 1.3),
        life: life * (0.75 + 0.5 * Math.random()),
        age: 0,
      })
    }
  }

  function flash(q, dt) {
    const t = (q.age += dt) / (q.big ? 0.5 : 0.3)
    if (t > 1) return false
    const { x, y, z, tint, pale, size } = q,
      left = (1 - t) ** 2,
      grown = 1 - (1 - t) ** 3
    pool.put(kinds.glow, x, y, z, size * (1.6 + 1.6 * grown), tint, 0.8 * left)
    pool.put(kinds.glint, x, y, z, size * (2.6 - 1.2 * grown), pale, left, 0, 0.6 * t)
    // A puzzle piece also sends a wave out across the ground below it.
    if (q.big) pool.put(kinds.pulse, x, y - 1.4, z, 0.6 + 2.4 * grown, tint, 1 - t, t, 0, 1)
    return true
  }

  function fly(q, dt) {
    const t = (q.age += dt) / q.life
    if (t > 1) return false
    const { tint } = q,
      { lerp } = T.MathUtils,
      // Out fast and slowing, while the pull of the runner takes over.
      out = (1 - Math.exp(-5 * q.age)) / 5,
      pull = t * t * t,
      x = lerp(q.x + q.wayX * out, pos.x, pull),
      y = lerp(q.y + q.wayY * out, pos.y + 1.1, pull),
      z = lerp(q.z + q.wayZ * out, pos.z, pull)
    const first = q.lastX === null,
      vx = first ? 0 : (x - q.lastX) / dt,
      vy = first ? 0 : (y - q.lastY) / dt,
      vz = first ? 0 : (z - q.lastZ) / dt
    q.lastX = x
    q.lastY = y
    q.lastZ = z
    // The faster one goes, the longer it's drawn, up to a point.
    const long = Math.min(0.03, 0.55 / Math.max(1, Math.hypot(vx, vy, vz))),
      size = q.size * Math.min(1, 8 * t) * (1 - 0.6 * pull)
    pool.put(kinds.spark, x, y, z, size, tint, 1, t, 0, vx * long, vy * long, vz * long)
    if (t < 0.6) pool.put(kinds.glint, x, y, z, size * 1.8, tint, 0.6 * (1 - t / 0.6))
    return true
  }

  function keep(list, draw, dt) {
    let n = 0
    for (const q of list) if (draw(q, dt)) list[n++] = q
    list.length = n
  }
  function step(dt) {
    if (!motes.length && !flashes.length && !pool.count) return
    pool.begin()
    keep(flashes, flash, dt)
    keep(motes, fly, dt)
    pool.end()
  }
  return {
    take,
    step,
    clear() {
      motes.length = flashes.length = 0
      step(0)
    },
  }
}
