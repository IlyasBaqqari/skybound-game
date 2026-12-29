import * as T from 'three'
import { createFlame, createTrail, firstPersonLens } from './energy.js'
import { kinds, particlePool } from './particles.js'

const { sin, cos, PI, hypot } = Math
// A run would leave its wake behind before it could be seen, so it opens `lead` metres ahead
// of the feet and is carried along for part of the way. Through the runner's own eyes it has
// to be further ahead. From outside it's drawn out into a longer trail, `life` seconds old.
const wakes = {
  inside: { lead: 3.1, carry: 0.68, life: 0.55 },
  outside: { lead: 0.9, carry: 0.4, life: 1.15 },
}
const FADE = 0.55

function texture(n, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = n
  paint(c.getContext('2d'))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function sprite(t, color, size) {
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false }),
  )
  s.scale.setScalar(size)
  return s
}

// Pool trail and splash particles. Their ages follow simulation time so
// opening a menu cannot advance a run or an impact.
export function surfTrail(scene, light, speedAura) {
  const glow = texture(64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'white')
    g.addColorStop(0.38, '#ffffff85')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const halo = sprite(glow, 0xffc021, 4.4)
  scene.add(halo)
  halo.material.blending = T.AdditiveBlending
  const blaze = createFlame(scene, 2)
  blaze.dye(0xff9a12, 0xe02400)
  const streams = createTrail(scene, 4, 16)
  const heads = Array.from({ length: 4 }, () => new T.Vector3()),
    base = new T.Vector3(),
    wash = new T.Vector3()
  // Climbing drains a run faster, and its light burns from yellow to orange with the meter.
  const shades = {
    halo: [0xffc021, 0xff5a08],
    glow: [0xffc42e, 0xff6a14],
    pool: [0xffb81f, 0xff5206],
    heel: [0xffb81f, 0xff4a04],
    shoulder: [0xffd84a, 0xff7a1c],
    mote: [0xffc934, 0xff6410],
    spark: [0xfff0a8, 0xffb060],
  }
  const tones = {}
  for (const name in shades) {
    const [calm, hard] = shades[name].map((hex) => new T.Color(hex))
    shades[name] = [calm, hard]
    tones[name] = calm.clone()
  }
  const up = new T.Vector3(0, 1, 0),
    ahead = new T.Vector3(),
    across = new T.Vector3(),
    lean = new T.Euler(0, 0, 0, 'YXZ')
  let heat = 0,
    strain = 0,
    clock = 0
  const pool = particlePool(scene, 260)
  let particles = [],
    step = 0,
    trail = 0,
    side = 1,
    seeds = 0
  const prev = new T.Vector3(),
    dir = new T.Vector3(0, 0, -1),
    faced = dir.clone()
  const streamLook = {
    tints: [tones.heel, tones.shoulder],
    width: 0.07,
    life: 0.36,
    alpha: 0.5,
  }
  // Which way is uphill under the runner, and how steeply it rises.
  const slant = { heading: 0, rise: 0 }
  return {
    reset() {
      particles = []
      trail = step = heat = strain = 0
      blaze.mesh.visible = halo.visible = false
      streams.reset()
      speedAura(0)
    },
    step(dt, pos, wet, running) {
      for (const p of particles) p.age += dt
      while (particles.length && particles[0].age > wakes.outside.life) particles.shift()
      if (!running) {
        prev.copy(pos)
        return
      }
      const a = Math.atan2(pos.x - prev.x, pos.z - prev.z)
      if (Math.hypot(pos.x - prev.x, pos.z - prev.z) > 0.01) dir.set(sin(a), 0, cos(a))
      const inside = firstPersonLens.value > 0,
        { lead, carry, life } = inside ? wakes.inside : wakes.outside
      if (wet)
        for (const p of particles) {
          if (!p.carried) continue
          p.x += carry * (pos.x - prev.x)
          p.z += carry * (pos.z - prev.z)
        }
      prev.copy(pos)
      if ((trail -= dt) <= 0) {
        trail = 0.022
        particles.push({
          age: 0,
          x: pos.x,
          y: pos.y + 0.18,
          z: pos.z,
          a,
          wet,
          carried: wet && !inside,
          seed: seeds++,
          tint: tones.pool.getHex(),
          uphill: slant.heading,
          rise: slant.rise,
        })
      }
      if (wet && (step -= dt) <= 0) {
        side *= -1
        step = 0.105
        const x = pos.x + lead * dir.x,
          z = pos.z + lead * dir.z
        particles.push({
          ring: true,
          life,
          carried: true,
          x,
          y: pos.y,
          z,
          a,
          age: 0,
          seed: seeds % 64,
        })
        for (let i = 0; i < 12; i++) {
          const angle = i * 2.4 + seeds,
            // Up close they'd otherwise all start from one point.
            out = (inside ? 0.3 : 0.1) + 0.9 * ((i * 0.618) % 1)
          particles.push({
            age: 0,
            carried: true,
            seed: (seeds + i) % 64,
            x: x + side * 0.22 * cos(a) + out * sin(angle),
            y: pos.y,
            z: z - side * 0.22 * sin(a) + out * cos(angle),
            dx: sin(angle) * 5.6 - 3 * sin(a),
            dz: cos(angle) * 5.6 - 3 * cos(a),
            vy: 2.8 + (i % 5),
          })
        }
      }
    },
    draw(time, pos, surf, burn, gone, effort, tip, heading) {
      // A sharp turn would drag each trail across to the other side.
      if (faced.dot(dir) < 0.3) streams.reset()
      faced.copy(dir)
      const dt = Math.min(0.1, Math.max(0, time - clock))
      clock = time
      const running = surf > 0
      // The last second of a run flickers as a warning.
      const weak = running && surf < 1.2 ? 0.62 + 0.3 * sin(time * 26) : 1
      heat = T.MathUtils.damp(heat, running ? weak : 0, running ? 10 : 5, dt)
      strain = T.MathUtils.damp(strain, running ? T.MathUtils.clamp(effort, 0, 1) : 0, 9, dt)
      for (const name in tones) tones[name].lerpColors(...shades[name], strain)
      // Everything is laid out along the runner's own body, which stands square to the hill.
      up.set(0, 1, 0).applyEuler(lean.set(tip.pitch, heading, tip.roll))
      ahead.copy(dir).addScaledVector(up, -dir.dot(up)).normalize()
      across.crossVectors(up, ahead)
      slant.heading = Math.atan2(-up.x, -up.z)
      slant.rise = Math.min(4, hypot(up.x, up.z) / Math.max(0.05, up.y))
      halo.visible = heat > 0.02 && !gone
      if (halo.visible) light(tones.glow.getHex(), 0.85 * heat, time)
      // Its glow would wash out the view from inside it. The visor lights the edges instead.
      if (firstPersonLens.value) halo.visible = false
      if (halo.visible) {
        halo.position.copy(pos).add(up)
        halo.material.color.copy(tones.halo)
        halo.material.opacity = heat * (0.5 + 0.06 * sin(time * 10))
      }
      // The aura streams up off the runner when they're slow and back when they're fast.
      wash
        .copy(ahead)
        .multiplyScalar(-1)
        .addScaledVector(up, 0.42 + 0.06 * sin(time * 5))
        .normalize()
      speedAura(dt, { level: heat, time, wash, effort: strain, running, gone })
      // Light peels off the heels and shoulders and hangs in the air behind.
      heads.forEach((head, i) => {
        const high = i > 1
        head
          .copy(pos)
          .addScaledVector(across, (i % 2 ? 1 : -1) * (high ? 0.42 : 0.2))
          .addScaledVector(ahead, -0.2)
          .addScaledVector(up, high ? 1.25 : 0.16 + 0.1 * Math.abs(sin(time * 13 + i * PI)))
      })
      streams.draw(dt, running ? heads : null, streamLook)
      pool.begin()
      if (heat > 0.02 && !gone) {
        pool.put(
          kinds.pool,
          pos.x,
          pos.y + 0.08,
          pos.z,
          2.7,
          tones.pool,
          0.55 * heat,
          0,
          0,
          1 / Math.hypot(1, slant.rise),
          slant.heading,
          slant.rise,
        )
        // Motes of light are left hanging in the slipstream.
        for (let i = 0; i < 18; i++) {
          const t = (time * (1.5 + (i % 4) * 0.22) + i * 0.618) % 1,
            a = i * 2.4 + Math.floor(time * 1.5 + i * 0.618) * 1.7,
            back = 0.4 + 5.4 * t,
            wide = 0.35 + 0.8 * t
          const x = sin(a) * wide,
            y = 0.85 + cos(a) * wide * 0.9 + 0.5 * t
          if (y < 0.05) continue
          pool.put(
            kinds.streak,
            pos.x - back * ahead.x + x * across.x + y * up.x,
            pos.y - back * ahead.y + x * across.y + y * up.y,
            pos.z - back * ahead.z + x * across.z + y * up.z,
            0.045 * (1 - t) * heat,
            i % 3 ? tones.mote : tones.spark,
            1,
            0,
            0,
            ahead.x * 0.22 + up.x * 0.03,
            ahead.y * 0.22 + up.y * 0.03,
            ahead.z * 0.22 + up.z * 0.03,
          )
        }
      }
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i],
          t = p.age,
          k = 1 - t / (p.life ?? FADE)
        if (k <= 0) continue
        if (p.ring) {
          // It spreads quickly, then drifts.
          const wide = 0.35 + 5 * Math.min(t, FADE) + 1.6 * Math.max(0, t - FADE),
            come = Math.min(1, t * 7)
          pool.put(
            kinds.ripple,
            p.x,
            p.y + 0.05,
            p.z,
            1.2 * wide,
            0xdff4fa,
            0.75 * come,
            1 - k,
            p.seed,
            1.4,
            p.a,
          )
          pool.put(
            kinds.froth,
            p.x,
            p.y + 0.06,
            p.z,
            wide,
            0xf0fbff,
            0.9 * come,
            1 - k,
            p.seed,
            1.4,
            p.a,
          )
        } else if (p.vy) {
          const y = p.y + t * (0.7 * p.vy - 9 * t)
          if (y > p.y - 0.05)
            pool.put(
              kinds.spray,
              p.x + p.dx * t,
              y + 0.05,
              p.z + p.dz * t,
              0.1 + 0.75 * t,
              0xf2fbff,
              0.8 * Math.min(1, t * 20),
              1 - k,
              p.seed,
              p.dx * 0.025,
              (0.7 * p.vy - 18 * t) * 0.025,
              p.dz * 0.025,
            )
        } else {
          // Footfalls leave light on the ground that sinks away.
          const seed = p.seed
          if (!p.wet && seed % 3 === 0)
            pool.put(
              kinds.pool,
              p.x,
              p.y - 0.1,
              p.z,
              1.05 * k,
              p.tint,
              0.32 * k,
              0,
              0,
              1 / Math.hypot(1, p.rise),
              p.uphill,
              p.rise,
            )
          if (p.wet)
            for (const s of [-1, 1]) {
              const offset = s * (0.22 + t * 4.5)
              pool.put(
                kinds.spray,
                p.x + offset * cos(p.a),
                p.y + 0.12,
                p.z - offset * sin(p.a),
                0.2 + 0.7 * t,
                0xf2fbff,
                0.7,
                1 - k,
                (seed + s) % 64,
                s * cos(p.a) * 0.1,
                0.06,
                -s * sin(p.a) * 0.1,
              )
            }
        }
      }
      if (burn === null) blaze.mesh.visible = false
      else {
        const t = burn,
          going = Math.max(0, Math.min(1, (2.04 - t) * 1.4)),
          flare = Math.exp(-t * 5)
        blaze.burn(dt, {
          base: base.set(pos.x, pos.y - 0.05, pos.z),
          axis: wash.set(0.05 * sin(t * 3), 1, 0.05 * cos(t * 2.3)),
          length: 2.7 + 1.9 * flare,
          radius: 0.95 + 0.9 * flare,
          front: 0.75,
          heat: 0.55 + 0.45 * flare,
          fade: going,
          speed: 3.4 + 4 * flare,
        })
        pool.put(
          kinds.pool,
          pos.x,
          pos.y + 0.08,
          pos.z,
          3.2 + 2 * flare,
          0xff6a10,
          0.8 * going,
          0,
          0,
          1,
        )
        pool.put(kinds.glow, pos.x, pos.y + 1, pos.z, 2.6 + 2 * flare, 0xff5200, 0.5 * going)
        if (t < 0.7) {
          const spread = t / 0.7
          pool.put(
            kinds.wave,
            pos.x,
            pos.y + 0.12,
            pos.z,
            1 + 5.4 * spread ** 0.6,
            0xffa22c,
            1,
            spread,
            1,
            1,
          )
        }
        // Smoke rolls up off the top of the fire.
        for (let i = 0; i < 16; i++) {
          const v = (i * 0.618 + t * 0.55) % 1,
            a = i * 2.4 + t * 0.6
          pool.put(
            kinds.puff,
            pos.x + (0.25 + 0.7 * v) * sin(a),
            pos.y + 2 + 2.9 * v,
            pos.z + (0.25 + 0.7 * v) * cos(a),
            0.32 + 0.75 * v,
            0x4d4348,
            Math.min(0.62, going) * Math.min(1, v * 5),
            v * 0.9,
            i,
          )
        }
        // Embers fly out and fall.
        for (let i = 0; i < 56; i++) {
          const a = i * 2.39996,
            r = 0.3 + t * (1.5 + ((i * 13) % 27) * 0.23)
          const lift = 5 + ((i * 17) % 37) * 0.29,
            h = t * (lift - 12 * t)
          if (h < 0) continue
          const out = (r - 0.3) / Math.max(0.05, t)
          pool.put(
            kinds.streak,
            pos.x + r * sin(a),
            pos.y + h,
            pos.z + r * cos(a),
            (0.05 + 0.014 * (i % 5)) * (1 - t * 0.45),
            [0xff5a14, 0xff9416, 0xffd04a][i % 3],
            1,
            0,
            a,
            out * sin(a) * 0.035,
            (lift - 24 * t) * 0.035,
            out * cos(a) * 0.035,
          )
        }
      }
      pool.end()
    },
  }
}
