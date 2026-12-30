import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { kinds, particlePool } from './particles.js'

const LIMIT = 110,
  GREEN = new T.Color(0x14e85a),
  PALE = new T.Color(0x7dff9a)

// How far a chain has built from its first jump to its liveliest, from 0 to 1.
export const flowHeat = (chain) =>
  T.MathUtils.clamp((chain - 2) / (mechanics.flow.liveliest - 2), 0, 1)

// How the ground leans along one axis, from how far it rises half a metre on each side. At an
// edge one side is a drop, so the gentler side counts, and a drop on both sides counts as level.
function leaning(ahead, behind) {
  const rise = 2 * (Math.abs(ahead) < Math.abs(behind) ? ahead : -behind)
  return Math.abs(rise) < mechanics.slope.slideGrade ? rise : 0
}

// What a good jump leaves on the ground behind it. Chained jumps throw green sparks, more
// with every link. Edge jumps push a soft ring through the dust.
export function createTakeoff({ scene, spray, surface, fieldFloor }) {
  const pool = particlePool(scene, LIMIT),
    sparks = [],
    rings = []
  // Rings lie along the ground, so they need to know how it slopes.
  function ring({ x, y, z, ground }, size, life, tint, alpha, kind, wait = 0) {
    let grade = 0,
      way = 0
    if (ground === fieldFloor) {
      const rise = (dx, dz) => surface.height(x + dx, z + dz) - y,
        sx = leaning(rise(0.5, 0), rise(-0.5, 0)),
        sz = leaning(rise(0, 0.5), rise(0, -0.5))
      grade = Math.hypot(sx, sz)
      way = Math.atan2(sx, sz)
    }
    const turn = Math.random() * 6
    rings.push({ x, y, z, size, life, tint, alpha, kind, grade, way, turn, age: -wait })
  }
  function spark(at, heat) {
    if (sparks.length >= LIMIT - 8) return
    const a = Math.random() * 6.28,
      out = (1.9 + 1.8 * heat) * (0.5 + Math.random()),
      sin = Math.sin(a),
      cos = Math.cos(a)
    sparks.push({
      x: at.x + 0.16 * sin,
      y: at.y + 0.08,
      z: at.z + 0.16 * cos,
      // They follow the runner a little, so the burst leans the way the jump went.
      vx: out * sin + at.vx * 0.14,
      vy: (2.7 + 1.9 * heat) * (0.5 + 0.7 * Math.random()),
      vz: out * cos + at.vz * 0.14,
      size: (0.075 + 0.025 * heat) * (0.7 + 0.6 * Math.random()),
      life: 0.3 + 0.28 * Math.random() + 0.12 * heat,
      tint: Math.random() < 0.3 ? PALE : GREEN,
      age: 0,
    })
  }
  function jump(at, dust) {
    const { chain, edge } = at
    if (edge) {
      const { ringSize, ringTime } = mechanics.jump.edgeEffect
      ring(at, ringSize, ringTime, dust, 0.55, kinds.ring)
      ring(at, ringSize * 0.6, ringTime * 0.8, dust, 0.4, kinds.ring, 0.07)
      spray.kick(at, 9, 1.9, dust)
    }
    if (!chain) return
    const heat = flowHeat(chain),
      count = Math.round(6 + 20 * heat)
    spray.kick(at, 3 + Math.round(3 * heat), 1.1, dust)
    for (let i = 0; i < count; i++) spark(at, heat)
    if (heat) ring(at, 0.6 + 0.7 * heat, 0.3 + 0.08 * heat, GREEN, 0.2 + 0.5 * heat, kinds.pulse)
  }
  function step(dt) {
    if (!sparks.length && !rings.length && !pool.count) return
    pool.begin()
    for (let i = rings.length - 1; i >= 0; i--) {
      const q = rings[i],
        t = (q.age += dt) / q.life
      if (t > 1) {
        rings.splice(i, 1)
        continue
      }
      if (t < 0) continue
      // Out fast, then easing to a stop, like something with a little spring in it.
      const size = q.size * (0.25 + 0.75 * (1 - (1 - t) ** 3))
      const { x, z, tint, alpha, turn, way, grade } = q
      pool.put(q.kind, x, q.y + 0.06, z, size, tint, alpha * (1 - t), t, turn, 1, way, grade)
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const q = sparks[i],
        t = (q.age += dt) / q.life
      if (t > 1) {
        sparks.splice(i, 1)
        continue
      }
      q.vy -= 9 * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.z += q.vz * dt
      const { x, y, z, size, tint, vx, vy, vz } = q,
        fade = 1 - t * t
      // The faster they go, the longer they're drawn.
      const long = 0.028
      pool.put(kinds.spark, x, y, z, size * fade, tint, 1, t, 0, vx * long, vy * long, vz * long)
    }
    pool.end()
  }
  return {
    jump,
    step,
    clear() {
      sparks.length = rings.length = 0
      step(0)
    },
  }
}
