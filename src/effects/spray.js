import * as T from 'three'
import { kinds, particlePool } from './particles.js'

const LIMIT = 260

// One persistent pool for everything underfoot: water crowns, foam rings, and
// the dust kicked up by landings and quick steps.
export function waterSpray(scene) {
  const pool = particlePool(scene, LIMIT)
  const teal = new T.Color(0x2fbcc8),
    white = new T.Color(0xf6ffff),
    shade = new T.Color()
  const drops = [],
    ripples = [],
    puffs = []
  let delay = 0,
    side = 1,
    stride = 0
  function emit(x, y, z, size, n) {
    const seed = Math.random() * 6
    for (let i = 0; i < n; i++) {
      const a = seed + i * 2.4,
        t = 0.45 + Math.random() * 0.55
      const speed = Math.sqrt(size) * (1.4 + Math.random() * 2.4)
      drops.push({
        x,
        y,
        z,
        vx: speed * Math.sin(a),
        vz: speed * Math.cos(a),
        vy: Math.sqrt(18 * size) * t,
        r: Math.sqrt(size) * (0.034 + Math.random() * 0.05),
        age: 0,
      })
    }
    const life = 0.5 + Math.sqrt(size) * 0.55
    ripples.push({ x, y, z, age: 0, life, size: 0.34 + size * 1.3, turn: seed })
  }
  function puff(x, y, z, vx, vy, vz, size, life, tint, alpha = 0.85) {
    if (puffs.length > 60) puffs.shift()
    puffs.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      size,
      life,
      alpha,
      tint: tint.clone(),
      age: 0,
      turn: Math.random() * 6,
    })
  }
  function impact(p, y, height) {
    const size = 0.93 + Math.min(6.8, Math.sqrt(Math.max(0, height)) * 0.51)
    emit(p.x, y, p.z, size, Math.round(24 + size * 10))
    emit(p.x, y, p.z, size * 0.49, 27)
    // A burst of white water at the foot of the crown.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = Math.sqrt(size)
      puff(
        p.x + 0.2 * r * Math.sin(a),
        y + 0.12,
        p.z + 0.2 * r * Math.cos(a),
        r * 1.5 * Math.sin(a),
        r * (0.9 + 0.3 * (i % 3)),
        r * 1.5 * Math.cos(a),
        0.3 * r,
        0.55 + 0.05 * (i % 4),
        white,
      )
    }
    delay = 0.24
  }
  // Landings throw a low ring of dust. Quick steps leave a small puff behind.
  function land(p, force, tint) {
    if (force < 0.2) return
    const n = Math.round(4 + 7 * force)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5,
        v = 1.2 + 2.6 * force * (0.7 + Math.random() * 0.5)
      puff(
        p.x + 0.2 * Math.sin(a),
        p.y + 0.09,
        p.z + 0.2 * Math.cos(a),
        v * Math.sin(a),
        0.35 + 0.5 * force * Math.random(),
        v * Math.cos(a),
        0.14 + 0.17 * force,
        0.42 + 0.25 * force,
        tint,
        0.8,
      )
    }
    stride = 0
  }
  function run(p, distance, vx, vz, tint) {
    stride += distance
    if (stride < 1.75) return
    stride = 0
    side = -side
    const speed = Math.hypot(vx, vz)
    puff(
      p.x - (vz / speed) * side * 0.12 - (vx / speed) * 0.2,
      p.y + 0.07,
      p.z + (vx / speed) * side * 0.12 - (vz / speed) * 0.2,
      vx * 0.08,
      0.4,
      vz * 0.08,
      0.12 + 0.007 * Math.min(12, speed),
      0.42,
      tint,
      0.62,
    )
  }
  function step(dt, p, y, wading, swimming, vx, vz) {
    const speed = Math.hypot(vx, vz)
    delay -= dt
    if (delay <= 0 && (wading || swimming) && speed > 0.5) {
      side = -side
      const offset = side * (swimming ? 0.46 : 0.18)
      emit(
        p.x - (vz / speed) * offset,
        y,
        p.z + (vx / speed) * offset,
        swimming ? 0.61 : 0.27,
        swimming ? 9 : 5,
      )
      delay = swimming ? 0.16 : 0.21
    }
    if (!drops.length && !ripples.length && !puffs.length) {
      if (pool.count) {
        pool.begin()
        pool.end()
      }
      return
    }
    pool.begin()
    for (let i = ripples.length - 1; i >= 0; i--) {
      const q = ripples[i],
        t = (q.age += dt) / q.life
      if (t > 1) {
        ripples.splice(i, 1)
        continue
      }
      const r = q.size * (0.12 + 0.88 * Math.sqrt(t))
      shade.copy(white).lerp(teal, t * 0.7)
      pool.put(kinds.ring, q.x, q.y + 0.046, q.z, r, shade, 0.85, t, q.turn, 1)
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const q = puffs[i],
        t = (q.age += dt) / q.life
      if (t > 1) {
        puffs.splice(i, 1)
        continue
      }
      // Air drag brings each puff to a stop as it swells.
      const drift = (q.life * (1 - (1 - t) ** 3)) / 3
      pool.put(
        kinds.puff,
        q.x + q.vx * drift,
        q.y + q.vy * drift,
        q.z + q.vz * drift,
        q.size * (0.7 + 1.1 * Math.sqrt(t)),
        q.tint,
        q.alpha,
        t,
        q.turn,
      )
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const q = drops[i],
        t = (q.age += dt),
        h = t * (q.vy - 9 * t)
      if (h < 0) {
        drops.splice(i, 1)
        continue
      }
      const r = q.r * (1 - (0.55 * t * 9) / q.vy),
        rise = q.vy - 18 * t
      pool.put(
        kinds.drop,
        q.x + q.vx * t,
        q.y + h,
        q.z + q.vz * t,
        r,
        i % 3 ? 0xeafdff : 0x7fe3f2,
        0.95,
        0,
        0,
        q.vx * 0.022,
        rise * 0.022,
        q.vz * 0.022,
      )
    }
    pool.end()
  }
  return {
    // Water droplets in the air, for tests.
    get airborne() {
      return drops.length
    },
    impact,
    step,
    land,
    run,
    clear() {
      drops.length = ripples.length = puffs.length = delay = stride = 0
      pool.begin()
      pool.end()
    },
  }
}
