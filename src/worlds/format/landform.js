import { chance } from './noise.js'

// The shape of natural land, as formulas.
//
// Mountains, ridges, hills and islands are heights: how high the land is at a spot. Shapes in
// a group are joined into one height first, and only then weathered: gullies are cut down
// whichever way the joined land slopes, big ones first and smaller ones branching off them.
// So ridges run on from one shape into the next, and there is no line where they meet.
const { abs, floor, max, min, sqrt } = Math
export const clamp = (n, low = 0, high = 1) => (n < low ? low : n > high ? high : n)
export const lerp = (a, b, t) => a + (b - a) * t
// Far quicker than Math.hypot, and this is asked for millions of times.
export const hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z)
export const ease = (t) => t * t * (3 - 2 * t)

// ---- Noise, read from tables that come round again further off than any piece goes
const WIDE = 64,
  flat = new Float32Array(WIDE * WIDE),
  jumpX = new Float32Array(WIDE * WIDE),
  jumpZ = new Float32Array(WIDE * WIDE)
for (let n = 0; n < flat.length; n++) {
  const [i, j] = [n % WIDE, floor(n / WIDE)]
  flat[n] = chance(i, j, 5) * 2 - 1
  jumpX[n] = 0.5 + (chance(i, j, 11) - 0.5) * 0.7
  jumpZ[n] = 0.5 + (chance(i, j, 17) - 0.5) * 0.7
}
// Smooth, from about -1 to 1, with features one unit across.
export function rolling(x, z) {
  const i = floor(x),
    j = floor(z),
    u = ease(x - i),
    v = ease(z - j),
    a = i & 63,
    b = (i + 1) & 63,
    c = (j & 63) << 6,
    d = ((j + 1) & 63) << 6
  return (
    (flat[c | a] * (1 - u) + flat[c | b] * u) * (1 - v) +
    (flat[d | a] * (1 - u) + flat[d | b] * u) * v
  )
}
const SPAN = 32
let pattern = null
export function lumps(x, y, z) {
  if (!pattern) {
    pattern = new Float32Array(SPAN ** 3)
    for (let n = 0; n < pattern.length; n++)
      pattern[n] = chance(n % SPAN, floor(n / SPAN), 5) * 2 - 1
  }
  const i = floor(x),
    j = floor(y),
    k = floor(z),
    u = ease(x - i),
    v = ease(y - j),
    w = ease(z - k),
    a = i & 31,
    a1 = (i + 1) & 31,
    b = (j & 31) << 5,
    b1 = ((j + 1) & 31) << 5,
    c = (k & 31) << 10,
    c1 = ((k + 1) & 31) << 10,
    p = pattern,
    low =
      (p[a | b | c] * (1 - u) + p[a1 | b | c] * u) * (1 - v) +
      (p[a | b1 | c] * (1 - u) + p[a1 | b1 | c] * u) * v,
    high =
      (p[a | b | c1] * (1 - u) + p[a1 | b | c1] * u) * (1 - v) +
      (p[a | b1 | c1] * (1 - u) + p[a1 | b1 | c1] * u) * v
  return low * (1 - w) + high * w
}

// ---- Joining
// The higher of two, rounded where they are about as high. `share` is how much of the answer
// came from the first.
export let share = 0
export function over(a, b, k) {
  if (k < 1e-6) {
    share = a > b ? 1 : 0
    return max(a, b)
  }
  share = clamp(0.5 + (0.5 * (a - b)) / k)
  const near = max(0, k - abs(a - b))
  return max(a, b) + (near * near) / (4 * k)
}
export function under(a, b, k) {
  const low = -over(-a, -b, k)
  return low
}

// ---- Weathering
// One size of gully: ridges and valleys that run down the slope. `ax, az` points across it.
// Each cell of a grid has stripes of its own, and they fade into each other, which makes the
// ridges fork and run out like real ones. Leaves how fast it changes across the slope.
let rate = 0
function gullies(x, z, ax, az) {
  const i = floor(x),
    j = floor(z),
    fx = x - i,
    fz = z - j
  let sum = 0,
    turn = 0,
    all = 0
  for (let n = -1; n <= 1; n++)
    for (let m = -1; m <= 1; m++) {
      const k = (((j + n) & 63) << 6) | ((i + m) & 63),
        px = fx - m - jumpX[k],
        pz = fz - n - jumpZ[k],
        q = 1 - (px * px + pz * pz) / 1.32
      if (q <= 0) continue
      const w = q * q,
        t = px * ax + pz * az,
        u = t - floor(t + 0.5),
        a = abs(u) * 2
      sum += w * (1 - 2 * ease(a))
      turn += w * -24 * a * (1 - a) * (u < 0 ? -1 : 1)
      all += w
    }
  // Sharp along the ridges and open in the valleys.
  const c = sum / all,
    edge = sqrt((1 - c) / 2 + 0.012)
  rate = ((turn / all) * 0.5) / edge
  return 1 - 2 * edge
}
const FINE = 10,
  SIZES = [90, 44, 21, FINE, 4.8]
// How much weather changes the land at a spot, and how steep it is afterwards. `gx, gz` is
// how the joined land slopes, `rise` how far it stands above what is round it.
export const worn = { by: 0, steep: 0 }
// `wide` is its slope over a longer way, which the big gullies follow, so that they fade out
// towards a crest and don't nibble at it.
// `climb` is how much higher the land gets within that way. It is nothing on a summit, a crest
// or the rim of a plateau, which are left as they are. `drop` is how much lower, so that valley
// floors and feet stay smooth too.
export function weather(x, z, y, near, wide, climb, drop, rise, rugged, cliffs) {
  let by = 0,
    [gx, gz] = wide
  const below = ease(clamp(climb / 5)) * ease(clamp(drop / 4))
  if (rugged > 0 && rise > 0)
    for (const size of SIZES) {
      if (size === FINE) {
        gx += near[0] - wide[0]
        gz += near[1] - wide[1]
      }
      const steep = hypot(gx, gz)
      if (steep < 1e-3) break
      const tall = size * 0.55 * rugged * clamp(rise / (size * 0.8)) ** 1.5 * below,
        [ax, az] = [-gz / steep, gx / steep],
        v = gullies(x / size + 7.3, z / size + 3.1, ax, az)
      by += tall * 0.7 * (min(v, 0.45) + 0.28)
      const more = (tall * 0.7 * rate) / size
      gx += ax * more
      gz += az * more
    }
  // Gullies cut land away far more than they pile it up.
  by = min(by, climb * 0.4)
  let steep = hypot(gx, gz)
  // Hard layers of rock stand out as cliffs, with ledges between them.
  const hard =
    cliffs *
    clamp((steep - 0.45) / 0.5) *
    ease(clamp((rise - 5) / 11)) *
    clamp(0.75 + rolling(x / 37, z / 37))
  if (hard > 0) {
    const tall = 8,
      q = (y + by + 3.5 * rolling(x / 23 + 9, z / 23)) / tall,
      f = q - floor(q),
      ledge = ease(clamp((f - 0.5) * 1.6 + 0.5))
    by += (ledge - f) * tall * hard
    steep *= 1 + hard * 0.6
  }
  if (rugged > 0) by += 0.45 * rugged * clamp(steep - 0.5) * rolling(x / 2.3, z / 2.3)
  worn.by = by
  worn.steep = steep
  return by
}

// ---- Dragged points
// Each one holds a spot on the land and where it was dragged to, and the land around it
// follows. They are solved together, so every spot ends up exactly where it was put,
// however close the points are.
const fall = (s) => (s >= 1 ? 0 : (1 - s) ** 4 * (4 * s + 1))
// `flatly` measures from above, for land that is a height.
export function createPull(points, flatly) {
  if (!points.length) return null
  const size = points.length,
    to = points.map(({ at, by }) => at.map((n, i) => n + by[i])),
    wide = points.map(({ by, reach }) =>
      max(reach, flatly ? 1.5 * hypot(by[0], by[2]) + 0.5 * abs(by[1]) : 2 * hypot(...by)),
    ),
    far = (p, q) =>
      flatly ? hypot(p[0] - q[0], p[2] - q[2]) : hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
    rows = to.map((p, i) => [
      ...to.map((q, j) => fall(far(p, q) / wide[j]) + (i === j ? 0.002 : 0)),
      ...points[i].by,
    ])
  for (let i = 0; i < size; i++) {
    let best = i
    for (let j = i + 1; j < size; j++) if (abs(rows[j][i]) > abs(rows[best][i])) best = j
    ;[rows[i], rows[best]] = [rows[best], rows[i]]
    const p = rows[i][i] || 1e-6
    for (let k = i; k < size + 3; k++) rows[i][k] /= p
    for (let j = 0; j < size; j++)
      if (j !== i) {
        const n = rows[j][i]
        if (n) for (let k = i; k < size + 3; k++) rows[j][k] -= n * rows[i][k]
      }
  }
  // Two points pulled apart from nearly one spot would fling the land about. No push is
  // allowed to be much more than was asked for.
  const most = max(...points.map(({ by }) => hypot(...by))) * 1.6,
    push = rows.map((row) => row.slice(size).map((n) => clamp(n, -most, most))),
    pull = { x: 0, y: 0, z: 0, reach: most }
  return Object.assign(pull, {
    at(x, y, z) {
      pull.x = pull.y = pull.z = 0
      for (let i = 0; i < size; i++) {
        const p = to[i],
          dx = x - p[0],
          dy = flatly ? 0 : y - p[1],
          dz = z - p[2],
          s = (dx * dx + dy * dy + dz * dz) / (wide[i] * wide[i])
        if (s >= 1) continue
        const w = fall(sqrt(s))
        pull.x += push[i][0] * w
        pull.y += push[i][1] * w
        pull.z += push[i][2] * w
      }
      return pull
    },
    // Where each one reaches, and how hard it ends up pulling.
    box: to.map((p, i) => [p, wide[i], push[i]]),
  })
}

// ---- Heights
// How far down the side a spot is, 0 in the middle and 1 at the edge, then how high the land
// is there from 0 to 1. Every version of a shape has its own arms and bends.
const heights = {
  peak: {
    bend: 0.24,
    arms: true,
    // Steepest near the top, and easing out at the foot. Blunter ones round over at the top.
    tall(t, sharp) {
      const swept = ((t * t) / (t + 0.14)) * 1.14 * (0.22 + 0.78 * t)
      return lerp(ease(t), swept, 0.5 + 0.5 * sharp)
    },
  },
  mound: { bend: 0.16, tall: (t, sharp) => ease(t) ** (1 + sharp * 0.6) },
  mesa: {
    bend: 0.2,
    // Loose rock at the foot, then a wall, then the flat top.
    tall(t, sharp) {
      const f = min(1, t / lerp(0.62, 0.24, sharp))
      return f < 0.5 ? 1.3 * f * f : 0.325 + 0.675 * ease((f - 0.5) * 2)
    },
  },
}
// One plain summit, with none of the arms.
heights.cone = { bend: 0.1, tall: heights.peak.tall }
heights.island = { ...heights.peak, bend: 0.17 }
export const isHeight = (shape) => shape in heights || shape === 'ridge'

// `flat` gives an underside with the same outline instead: from a point at 0 to flat at 1.
export function createHeight({ shape, w, h, d, seed, sharp, rugged, margin, flat }) {
  const [a, b] = [w / 2, d / 2],
    small = min(a, b),
    sx = (seed * 7.31) % WIDE,
    sz = (seed * 3.77) % WIDE,
    lots = (n) => chance(seed, n, 23)
  // Past the edge it keeps going down, gently and then steeply, to meet whatever is there.
  const past = (q) => {
    const s = (q - 1) * small
    return s >= margin ? -1e4 : (-0.6 * s * s) / (s + 5) / (1 - s / margin)
  }
  let side
  if (shape === 'ridge') {
    const [long, wide] = a > b ? [a, b] : [b, a],
      turned = a > b
    side = (x, z) => {
      const l = (turned ? x : z) / long,
        c = (turned ? z : x) / wide,
        bent = c - 0.42 * (rolling(l * 1.7 + sx, sz) + 0.4 * rolling(l * 4.1 + sz, sx)),
        ends = abs(l) ** 2.4,
        q = bent / (0.92 + 0.22 * rolling(l * 3 + sz, sz + 9))
      return hypot(q, ends)
    }
  } else {
    const { bend, arms } = heights[shape],
      many = arms ? 4 + floor(lots(0) * 2) : 0,
      out = Array.from({ length: many }, (_, i) => {
        const turn = ((i + lots(i + 1) * 0.65) / many + lots(9)) * Math.PI * 2
        return { ax: Math.cos(turn), az: Math.sin(turn), long: 1.04 - 0.34 * lots(i + 20) }
      }),
      how = 0.25 + 0.3 * rugged,
      bx = rolling(sx, sz),
      bz = rolling(sz + 31, sx)
    let top = 0
    side = (x, z) => {
      let u = x / a,
        v = z / b
      const far = hypot(u, v),
        near = min(1, far * 1.6),
        // The finer wobble stops at the foot. Further out it would fold the land over.
        fine = 0.45 * ease(clamp((1.5 - far) / 0.7)),
        nx = rolling(u * 1.45 + sx, v * 1.45 + sz) - bx + fine * rolling(u * 3.7 + sz, v * 3.7),
        nz = rolling(u * 1.45 + sz + 31, v * 1.45 + sx) - bz + fine * rolling(u * 3.7, v * 3.7 + sx)
      u += bend * nx * near
      v += bend * nz * near
      const r = hypot(u, v)
      if (!arms) return r
      // Out here only the outline is left.
      if (r >= 1.7) return hypot(r, 0.07) - top
      // Along an arm the land stays high for longest. They bend as they go.
      const turn = 0.9 * min(r, 1) * rolling(min(r, 1) * 2.2 + sx, sz + 17),
        tu = u - v * turn,
        tv = v + u * turn
      // Level where the arms meet, so that the summit isn't a needle.
      let star = 0.1 + r
      for (let i = 0; i < many; i++) {
        const { ax, az, long } = out[i],
          along = tu * ax + tv * az,
          across = hypot(tu * az - tv * ax, 0.07),
          n = along > 0 ? along / long + across * 1.1 : across * 1.1 - along * 1.8
        star = under(star, n, r * 0.45 + 0.03)
      }
      // They run out past the foot, where only the outline is left.
      return lerp(hypot(r, 0.07), star, how * ease(clamp((1.7 - r) / 0.8))) - top
    }
    top = arms ? side(0, 0) : 0
  }
  const usual = heights[shape] ?? heights.peak,
    { arms } = usual,
    tall =
      flat === undefined
        ? usual.tall
        : (t, sharp) => {
            const u = min(1, t / lerp(1, 0.2, flat))
            return lerp(heights.peak.tall(u, sharp), ease(u), flat)
          }
  // From the middle of its base, not turned. An island asks twice at each spot, for its top
  // and its underside.
  let lastX = NaN,
    lastZ = NaN,
    last = 0
  return (x, z) => {
    if (x === lastX && z === lastZ) return last
    lastX = x
    lastZ = z
    return (last = height(x, z))
  }
  function height(x, z) {
    const q = side(x, z)
    if (q >= 1) return past(q)
    let up = tall(1 - q, sharp) * h
    // Shoulders and lesser tops on the way down.
    if (arms)
      up *=
        1 +
        0.3 * rugged * ease(min(1, q * 2)) * rolling((x / a) * 2.1 + sz, (z / b) * 2.1 + sx + 40)
    if (shape === 'ridge') {
      const l = (a > b ? x / a : z / b) * 2.3
      up *= 0.86 + 0.14 * rolling(l + sx, sz + 5) + 0.08 * rolling(l * 2.6 + sz, 3)
    } else if (shape === 'mesa' && flat === undefined)
      up += 0.035 * h * (1 - q) * rolling((x / a) * 3 + sx, (z / b) * 3 + sz)
    return up
  }
}
