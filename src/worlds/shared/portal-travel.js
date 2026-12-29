import * as T from 'three'
import { kinds } from '../../effects/particles.js'
import { createRibbons } from '../../effects/energy.js'

// How the runner is pulled into a portal and dropped out of one: its shape at each moment,
// and the light that goes with it.
const { lerp, smoothstep } = T.MathUtils
const { sin, cos, exp, max, min, PI } = Math

// [seconds, tall, wide, lift]. Out: braced, squashed, then drawn up into a thread of light.
const out = [
  [0, 1, 1, 0],
  [0.13, 0.76, 1.14, 0],
  [0.2, 0.74, 1.16, 0],
  [0.3, 1.7, 0.62, 0.5],
  [0.42, 4.6, 0.04, 7],
]
// In: the thread comes down, lands squashed, springs up a little and settles.
const back = [
  [0, 4.6, 0.04, 7],
  [0.18, 2.1, 0.5, 0.4],
  [0.24, 1.3, 0.88, 0],
  [0.33, 0.72, 1.17, 0],
  [0.5, 1.09, 0.96, 0],
  [0.68, 0.975, 1.015, 0],
  [0.86, 1, 1, 0],
]
// When the light bursts in each, and how long each takes in all.
const fires = { out: 0.3, in: 0.22 }
export const travelTime = { out: 0.62, in: 0.9 }

function shapeAt(track, t) {
  let i = 0
  while (i < track.length - 2 && t > track[i + 1][0]) i++
  const [from, ...a] = track[i],
    [to, ...b] = track[i + 1],
    k = smoothstep(t, from, to)
  return a.map((v, n) => lerp(v, b[n], k))
}

const THREAD = 9,
  BURST = 30,
  burstLength = 0.75

export function portalTravel(root) {
  const thread = createRibbons(root, 1, THREAD)
  const path = Array.from({ length: THREAD }, () => new T.Vector3())
  thread.mesh.visible = false
  let age = Infinity,
    fired = false
  return {
    // The runner's height, width and lift. While waiting it dips on each beat of the count.
    shape(phase, time, charge, beat) {
      if (phase === 'out') return shapeAt(out, time)
      if (phase === 'menu') return out.at(-1).slice(1)
      if (phase === 'in') return shapeAt(back, time)
      const dip = (0.02 + 0.03 * charge) * exp(-7 * beat) * sin(18 * beat)
      const tall = charge ? 1 - dip : 1
      return [tall, 1 / Math.sqrt(tall), 0]
    },
    // The beam draws in round the runner as it leaves, then swells as the light bursts.
    girth(phase, time) {
      if (phase !== 'out' && phase !== 'in') return 1
      const at = fires[phase]
      return time < at
        ? lerp(1, 0.3, smoothstep(time, at - 0.2, at))
        : lerp(1, 0.3, exp(-9 * (time - at)) * cos(14 * (time - at)))
    },
    // A short glint over the whole screen as the light bursts.
    flash: () => exp(-14 * age),
    draw(dt, phase, time, sparks, seen, inside) {
      const moving = phase === 'out' || phase === 'in'
      if (moving && time >= fires[phase]) {
        if (!fired) age = 0
        fired = true
      } else if (moving || !phase) fired = false
      age += dt

      // A thread of light runs up after the runner, or down ahead of it.
      const t = phase === 'out' ? (time - 0.24) / 0.34 : phase === 'in' ? 1 - time / 0.3 : -1
      // The runner's own eyes are in the middle of it.
      thread.mesh.visible = t > 0 && t < 1 && !inside
      if (thread.mesh.visible) {
        const top = 16 * t ** 0.7,
          foot = 16 * t ** 2.4
        path.forEach((p, i) => p.set(0, 0.3 + lerp(foot, top, i / (THREAD - 1)), 0))
        thread.line(
          0,
          path,
          0xffb84a,
          (k) => 0.15 + 1.05 * sin(PI * k),
          (k) => sin(PI * min(1, k * 1.1)) * min(1, 5 * (1 - t)),
        )
        thread.send()
      }

      if (age > burstLength) return
      const s = age / burstLength,
        gone = (1 - s) ** 2
      sparks.put(kinds.pool, 0, 0.4, 0, 5 + 7 * s, 0xffb54a, 0.9 * gone * seen, 0, 0, 1)
      for (const [delay, reach] of [
        [0, 6.5],
        [0.16, 9.5],
      ]) {
        const k = min(1, max(0, (s - delay) / (1 - delay)))
        if (k > 0 && k < 1) {
          const run = 1 - (1 - k) ** 2.2
          sparks.put(kinds.wave, 0, 0.42, 0, 0.5 + reach * run, 0xffd98a, 1 - k, k, delay * 9, 1)
        }
      }
      // Sparks are thrown out in a crown and fall back.
      for (let i = 0; i < BURST; i++) {
        const a = i * 2.4,
          push = 3.2 + 3.4 * ((i * 0.618) % 1),
          rise = 5 + 5 * ((i * 0.382) % 1),
          far = 0.4 + (push * (1 - exp(-3 * age))) / 1.6,
          y = 0.4 + rise * age - 8.5 * age * age,
          vy = rise - 17 * age
        if (y < 0.3) continue
        const x = sin(a),
          z = cos(a)
        if (i % 3)
          sparks.put(
            kinds.streak,
            x * far,
            y,
            z * far,
            0.07 * (1 - s),
            0xffd27a,
            1,
            0,
            0,
            x * push * 0.05,
            vy * 0.06,
            z * push * 0.05,
          )
        else sparks.put(kinds.glint, x * far, y, z * far, 0.34 * (1 - s), 0xfff0b8)
      }
    },
  }
}
