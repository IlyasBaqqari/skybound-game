import * as T from 'three'
import { kinds, particlePool } from './particles.js'
import { createSheets } from './splash.js'

const LIMIT = 520

// One persistent pool for everything underfoot: fine spray, mist, foam rings, and
// the dust kicked up by landings and quick steps.
export function waterSpray(scene) {
  const pool = particlePool(scene, LIMIT),
    sheets = createSheets(scene)
  const teal = new T.Color(0x2fbcc8),
    white = new T.Color(0xf6ffff)
  const drops = [],
    ripples = [],
    puffs = []
  let rebound = null,
    delay = 0,
    side = 1,
    stride = 0
  // Spray leaves in jets of many fine beads. Each has its own speed, so a jet strings out
  // as it flies. `lift` and `wide` are how fast it goes up and out.
  function burst(
    x,
    y,
    z,
    { jets, beads, lift, wide, size, radius = 0.1, toward = 0, wrap = 6.28 },
  ) {
    for (let i = 0; i < jets; i++) {
      const a = toward + ((i + Math.random()) / jets - 0.5) * wrap,
        power = 0.55 + 0.6 * Math.random()
      for (let j = 0; j < beads; j++) {
        if (drops.length > 380) return
        const v = power * (0.62 + (0.48 * (j + Math.random())) / beads),
          turn = a + (Math.random() - 0.5) * 0.16
        drops.push({
          x: x + radius * Math.sin(a),
          y,
          z: z + radius * Math.cos(a),
          vx: wide * v * Math.sin(turn),
          vz: wide * v * Math.cos(turn),
          vy: lift * v,
          // Mostly fine droplets with the odd heavier one.
          r: size * (0.35 + 0.9 * Math.random() ** 3),
          age: 0,
        })
      }
    }
  }
  // One drop falling from `up` above the ground at y.
  function drip(x, y, z, up, vx, vz) {
    if (drops.length > 380) return
    drops.push({ x, y, z, up, vx, vz, vy: 0, r: 0.008 + 0.005 * Math.random(), age: 0 })
  }
  function ripple(x, y, z, size, life) {
    ripples.push({ x, y, z, age: 0, life, size, turn: Math.random() * 6 })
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
    // Wading in deep only stirs the surface.
    if (height < 0.3) return ripple(p.x, y, p.z, 1.3, 1)
    const force = Math.min(1, Math.sqrt(Math.max(0, height)) / 5.5),
      // A long fall moves far more water than a hop.
      heavy = force * force,
      radius = 0.5 + 0.7 * force + 1.05 * heavy,
      tall = 0.75 + 2 * force + 1.7 * heavy
    // A crown opens round the runner, then the hole closes and throws a jet up the middle.
    sheets.raise(p.x, y, p.z, radius, tall, 0.62 + 0.4 * force)
    sheets.raise(p.x, y, p.z, radius * 0.62, tall * 0.62, 0.5 + 0.3 * force)
    if (heavy > 0.2) sheets.raise(p.x, y, p.z, radius * 1.5, tall * 0.42, 0.75 + 0.45 * force)
    burst(p.x, y + 0.1, p.z, {
      jets: Math.round(13 + 13 * force + 8 * heavy),
      beads: 7,
      lift: 4.6 + 5.4 * force + 3.4 * heavy,
      wide: 2 + 2.3 * force + 2 * heavy,
      size: 0.026 + 0.014 * force + 0.01 * heavy,
      radius: radius * 0.6,
    })
    rebound = { x: p.x, y, z: p.z, force, wait: 0.2 + 0.14 * force + 0.1 * heavy }
    ripple(p.x, y, p.z, 1.5 + 2.4 * force + 3 * heavy, 1 + 0.6 * force + 0.7 * heavy)
    ripple(p.x, y, p.z, 0.8 + 1.3 * force, 0.7 + 0.4 * force)
    mist(p.x, y + 0.15, p.z, Math.round(8 + 8 * heavy), radius, 0.5 + 0.9 * force + heavy)
    delay = 0.24
  }
  // Water torn too fine to see as drops hangs for a moment as mist.
  function mist(x, y, z, n, radius, lift) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + Math.random()
      puff(
        x + radius * 0.7 * Math.sin(a),
        y,
        z + radius * 0.7 * Math.cos(a),
        radius * 1.3 * Math.sin(a),
        lift * (0.6 + Math.random()),
        radius * 1.3 * Math.cos(a),
        0.34 * radius + 0.12,
        0.45 + 0.3 * Math.random(),
        white,
        0.16,
      )
    }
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
  // Dust thrown out low and even by a push off the ground.
  function kick(p, n, wide, tint) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4,
        x = Math.sin(a),
        z = Math.cos(a),
        v = wide * (0.8 + 0.4 * Math.random())
      puff(p.x + 0.14 * x, p.y + 0.08, p.z + 0.14 * z, v * x, 0.5, v * z, 0.15, 0.42, tint, 0.7)
    }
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
      const offset = side * (swimming ? 0.42 : 0.18),
        wx = vx / speed,
        wz = vz / speed,
        x = p.x - wz * offset + wx * 0.16,
        z = p.z + wx * offset + wz * 0.16,
        hard = Math.min(1, speed / 9)
      // Each step or stroke pushes a low bow of water ahead and flicks spray off it.
      const bow = swimming ? 0.36 : 0.22 + 0.2 * hard,
        tall = swimming ? 0.34 : 0.2 + 0.5 * hard
      sheets.raise(x, y, z, bow, tall, 0.34 + 0.14 * hard, 3.6, wx, wz)
      burst(x, y + 0.03, z, {
        jets: Math.round(3 + 5 * hard),
        beads: 4,
        lift: swimming ? 2.4 : 1.7 + 2.6 * hard,
        wide: 0.9 + 2 * hard,
        size: 0.017 + 0.006 * hard,
        toward: Math.atan2(wx, wz),
        wrap: 3.8,
        radius: bow * 0.6,
      })
      ripple(x, y, z, 0.55 + 0.5 * hard, 0.75)
      delay = swimming ? 0.24 : Math.max(0.13, 0.3 - 0.018 * speed)
    }
    if (rebound && (rebound.wait -= dt) <= 0) {
      const { x, y: at, z, force } = rebound
      rebound = null
      sheets.raise(
        x,
        at,
        z,
        0.16 + 0.24 * force,
        0.9 + 2.2 * force + 1.6 * force * force,
        0.6 + 0.3 * force,
      )
      burst(x, at + 0.2, z, {
        jets: 6,
        beads: 7,
        lift: 5 + 5.5 * force,
        wide: 0.5 + 0.5 * force,
        size: 0.03 + 0.012 * force,
      })
    }
    sheets.step(dt)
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
      pool.put(kinds.ripple, q.x, q.y + 0.046, q.z, r, teal, 0.9, t, q.turn, 1)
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
        h = (q.up ?? 0) + t * (q.vy - 9 * t)
      if (h < 0) {
        drops.splice(i, 1)
        continue
      }
      const rise = q.vy - 18 * t,
        life = q.up ? 0 : (t * 9) / q.vy
      // Beads this small read as short bright threads, longer the faster they go.
      pool.put(
        kinds.drop,
        q.x + q.vx * t,
        q.y + h,
        q.z + q.vz * t,
        q.r * (1 - 0.45 * life),
        i % 3 ? white : 0xbfe6ee,
        0.8 * (1 - 0.5 * life * life),
        0,
        0,
        q.vx * 0.013,
        rise * 0.013,
        q.vz * 0.013,
      )
    }
    pool.end()
  }
  return {
    // What the water here looks like in the body of a splash.
    // Water droplets in the air, for tests.
    get airborne() {
      return drops.length
    },
    impact,
    drip,
    step,
    land,
    kick,
    run,
    clear() {
      drops.length = ripples.length = puffs.length = delay = stride = 0
      rebound = null
      sheets.clear()
      pool.begin()
      pool.end()
    },
  }
}
