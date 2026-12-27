// Pieces worn over the suit. Each is moulded from the cloth beneath it, so plates curve
// round the shoulder and chest and nothing looks as if it was stuck on afterwards.

import { ease, join, limb, meet, mix, near } from './clay.js'
import { coat, elbow, hip, pair, shoulder, slacks, sleeve } from './robot.js'
import { shape } from './sculpt.js'

const { abs, atan2, hypot, max, min, sin, PI } = Math
const within = (v, low, high) => abs(v - (low + high) / 2) - (high - low) / 2

// Plates run a little way into the cloth, which gives them clean edges. The faces buried
// there are never seen, so they're left out.
const deep = 0.05
const kept = new Map()
function mould(name, from, to, cell, cloth, field) {
  if (!kept.has(name)) {
    const made = shape(name, from, to, cell, field),
      buried = made.points.map((p) => cloth(...p) < -0.007),
      named = new Map(),
      out = { points: [], normals: [], bends: [], faces: [] }
    for (let i = 0; i < made.faces.length; i += 3) {
      const face = made.faces.slice(i, i + 3)
      if (face.every((n) => buried[n])) continue
      for (const n of face) {
        if (!named.has(n)) {
          named.set(n, out.points.length)
          for (const list of ['points', 'normals', 'bends']) out[list].push(made[list][n])
        }
        out.faces.push(named.get(n))
      }
    }
    kept.set(name, out)
  }
  return kept.get(name)
}
const shell = (cloth, off) => max(cloth - off, off - deep - cloth)

// Plates over the shoulder, one role for each from the top down. `drop` is how deep each
// is, `flare` how far its lower edge stands off, and `scallop` cuts that edge like feathers.
export function pauldron(s, roles, o = {}) {
  const { top = 1.24, drop = 0.085, lift = 0.02, flare = 0.024, thick = 0.011 } = o,
    { scallop = 0, inner = 0.262 } = o
  roles.forEach((role, i) => {
    const low = top - drop * i,
      high = i ? low + drop + 0.03 : 2,
      out = lift + 0.007 * (roles.length - 1 - i)
    const under = (x, y, z) => join(coat(x, y, z), sleeve(x, y, z), 0.09)
    const made = mould(
      ['pauldron', top, drop, lift, flare, thick, scallop, inner, i, roles.length].join(),
      [0.22, low - 0.09, -0.26],
      [0.66, i ? high + 0.09 : 1.5, 0.26],
      0.013,
      under,
      (x, y, z) => {
        const around = scallop ? scallop * abs(sin(atan2(z, max(0.02, x - 0.36)) * 3.1)) : 0
        // The lower edge drops towards the outside of the arm.
        const v = y + (x - 0.42) * 0.3 - 0.9 * z * z - around
        const off = out + flare * ease(v, low + 0.11, low) + 0.006 * near(v, low + 0.012, 0.012)
        const side = mix(0.372, inner, ease(y, 1.16, 1.27)) - x
        return meet(shell(under(x, y, z), off + thick), max(within(v, low, high), side), 0.012)
      },
    )
    pair(s, role, made, (k) => ['arm' + k, shoulderHeld(k)])
  })
}
// The plate stays with the arm, but its inner edge is held by the chest.
const shoulderHeld = (k) => (x) => {
  const arm = ease(abs(x), 0.24, 0.36)
  return [
    ['torso', 1 - arm],
    ['arm' + k, arm],
  ]
}

// A breastplate, open at the neck and arms. `form(x, y)` raises the metal in relief.
export function cuirass(s, role, name, o = {}) {
  const { low = 0.76, high = 1.31, lift = 0.018, thick = 0.012, back = true } = o,
    { form = () => 0, edge = () => 0, ring, wide = 0.285 } = o
  const made = mould(
    ['cuirass', name].join(),
    [-0.34, low - 0.05, -0.33],
    [0.34, high + 0.06, back ? 0.33 : 0.04],
    0.0165,
    coat,
    (x, y, z) => {
      const face = z < 0 ? form(x, y) : 0
      const opening = 0.13 - hypot(x * 0.72, y - 1.4)
      const cut = max(
        within(y - edge(x), low, high),
        max(abs(x) - wide, max(ring ? ring(x, y) : opening, 0.012 - sleeve(abs(x), y, z))),
      )
      const plate = shell(coat(x, y, z), lift + face + thick)
      return meet(plate, back ? cut : max(cut, z + 0.02), 0.012)
    },
  )
  s.on('torso')
  s.patch(role, made.points, made.faces, made)
}

// A stiff collar that stands off the neck, lower in front.
export function gorget(s, role, o = {}) {
  const { low = 1.275, high = 1.375, flare = 0.03, thick = 0.017, dip = 0.03, rx = 0.32 } = o
  s.on('torso')
  s.sculpt(
    role,
    ['gorget', low, high, flare, thick, dip, rx].join(),
    [-0.45, low - 0.08, -0.4],
    [0.45, high + 0.06, 0.42],
    0.0175,
    (x, y, z) => {
      const front = ease(z, 0.12, -0.26),
        up = ease(y, low, high)
      const r = (hypot(x / (rx + flare * up), (z - 0.012) / (0.255 + flare * up)) - 1) * 0.28
      const bead = 0.008 * near(y + dip * front, high - 0.012, 0.014)
      return meet(abs(r) - thick - bead, within(y + dip * front, low, high), 0.02)
    },
  )
}

// Cloth wound twice round the neck, with folds that follow each turn.
function wound(s, role) {
  s.on('torso')
  s.sculpt(role, 'wound', [-0.48, 1.14, -0.42], [0.48, 1.52, 0.46], 0.0185, (x, y, z) => {
    const a = atan2(x, z - 0.02),
      r = (hypot(x / 0.335, (z - 0.02) / 0.288) - 1) * 0.31
    const lap = (mid, out, w, h) =>
      limb(r, y, 0, [out, mid - h, 0, w, 1], [out - 0.012, mid + h, 0, w * 0.86, 1])
    const lower = lap(1.29 + 0.022 * sin(a + 0.9), 0.02, 0.056, 0.022),
      upper = lap(1.378 + 0.026 * sin(a + 3.6), -0.002, 0.05, 0.02)
    const folds = 0.0048 * sin(y * 78 + 3.1 * sin(a + 0.6) + 1.2 * sin(a * 3))
    return join(lower, upper, 0.018) - folds
  })
}

// A scarf knotted at the back, with loose ends that stream out behind. Each end is
// [x, length, lean]. It leaves the knot gathered, folds over anything worn on the back out
// to `depth`, then hangs. `stripe` is how far along the hanging part its band starts and stops.
export function scarf(s, ends, { depth, stripe = [0.9, 0.95] }) {
  const knot = [0.15, 1.32, 0.325],
    top = 1.31
  wound(s, 'trim')
  s.block('trim', knot, [0.16, 0.13, 0.1], { r: 0.045, power: 2.6, turn: [0, 0, 0.5] })
  const cloth = { side: [1, 0, 0], power: 3, seg: 12, sway: (_, y) => top - y }
  for (const [x, length, lean] of ends) {
    const spread = (t) => knot[0] + (x - knot[0]) * t
    const hang = (t) => [
      x + lean * t + 0.02 * sin(t * 5),
      top - length * t,
      depth + 0.05 * sin(t * PI),
    ]
    s.tube(
      'trim',
      [
        [spread(0.2), knot[1], knot[2] - 0.02],
        [spread(0.6), top + 0.025, depth - 0.03],
        ...Array.from({ length: 11 }, (_, i) => hang(i / 10)),
      ],
      [
        [0.034, 0.03],
        [0.074, 0.021],
        [0.085, 0.019],
        [0.09, 0.018],
      ],
      cloth,
    )
    s.tube('plate', stripe.map(hang), [[0.093, 0.022]], cloth)
  }
}

// A band moulded round an arm or a leg between two heights. `lean` tilts it.
function cuff(name, cloth, low, high, { lift = 0.016, flare = 0, lean = 0 }, from, to) {
  const mid = (from + to) / 2
  return mould(
    [name, low, high, lift, flare, lean].join(),
    [from, low - 0.05, -0.25],
    [to, high + 0.05, 0.25],
    high - low < 0.045 ? 0.0135 : 0.0165,
    cloth,
    (x, y, z) => {
      const v = y + lean * (z + (x - mid) * 0.6)
      return meet(
        shell(cloth(x, y, z), lift + flare * ease(v, low, high)),
        max(within(v, low, high), 0.01 - x),
        min(0.02, (high - low) * 0.42),
      )
    },
  )
}
export const legBand = (s, role, low, high, o = {}) =>
  pair(s, role, cuff('leg', slacks, low, high, o, -0.03, 0.33), (k) => ['shin' + k, hip])
export const armBand = (s, role, low, high, o = {}) =>
  pair(s, role, cuff('arm', sleeve, low, high, o, 0.28, 0.6), (k) => [
    (low + high) / 2 > 0.99 ? 'arm' + k : 'fore' + k,
    high > 1.05 ? shoulder(k) : elbow(k),
  ])

// Rows of feathers or fur laid down the chest, each tucked under the one above.
export function plumage(s, roles, o = {}) {
  const { top = 1.31, drop = 0.115, count = 5, back = false, wide = 0.285, point = 0.045 } = o
  roles.forEach((role, i) => {
    const low = top - drop * (i + 1)
    cuirass(s, role, ['plumage', top, drop, count, wide, point, i], {
      low,
      high: i ? low + drop + 0.05 : 1.45,
      lift: 0.012 + 0.0055 * (roles.length - i),
      thick: 0.0095,
      back,
      wide,
      // Every feather has a rounded tip and a faint quill, and each row is staggered.
      edge: (x) => {
        const u = abs(sin(((x * count) / 0.6 + (i % 2) / 2) * PI))
        return point * (1 - u ** 0.55) + 0.5 * x * x
      },
      form: (x, y) =>
        0.007 * near(y, low + 0.03, 0.05) * abs(sin(((x * count) / 0.6 + (i % 2) / 2) * PI)),
    })
  })
}
