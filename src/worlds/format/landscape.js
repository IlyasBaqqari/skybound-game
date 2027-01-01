import * as T from 'three'
import { codeOf } from './code.js'
import { cells, noise, slope } from './noise.js'
import { groundOf, surfaces } from './surfaces.js'

// The land of a whole world, made from a handful of numbers. Nothing is stored but the
// settings, so any of them can still be changed after years of building on top.
//
// A landscape is a list of layers. The first covers the world. Each one after it covers an
// area, and is blended into what is below. README.md describes every setting.
export const patterns = {
  hills: 'Hills',
  ridges: 'Ridges',
  billows: 'Billows',
  dunes: 'Dunes',
  stacks: 'Stacks',
  craters: 'Craters',
  flat: 'Smooth',
  picture: 'Picture',
}
export const mixes = {
  blend: 'Replace it',
  add: 'Add to it',
  highest: 'Keep the highest',
  lowest: 'Keep the lowest',
}
// Every setting as [name, least, most, usual value, step], in the groups Studio shows.
export const layerGroups = [
  [
    'Shape',
    {
      height: ['Height', 0, 160, 24, 1],
      size: ['Feature size', 12, 600, 130, 1],
      lift: ['Raise or sink', -60, 100, 0, 1],
      fill: ['High ground', 0.05, 0.95, 0.5, 0.01],
      steep: ['Steepness', -0.9, 0.95, 0, 0.01],
    },
  ],
  [
    'Detail',
    {
      detail: ['Detail', 0, 1, 0.45, 0.01],
      erode: ['Weathering', 0, 1, 0.3, 0.01],
      swirl: ['Twist', 0, 1, 0.15, 0.01],
      stretch: ['Stretch', 1, 8, 1, 0.1],
      turn: ['Direction', 0, 180, 0, 1],
      rough: ['Small bumps', 0, 4, 0, 0.05],
    },
  ],
  [
    'Steps',
    {
      floor: ['Flat valleys', 0, 0.95, 0, 0.01],
      top: ['Flat tops', 0, 0.95, 0, 0.01],
      terraces: ['Terraces', 0, 20, 0, 1],
      tread: ['Sharpness', 0, 1, 0.8, 0.01],
    },
  ],
  [
    'Outline',
    {
      centre: ['Middle', -1, 1, 0, 0.01],
      crater: ['Crater', 0, 1, 0, 0.01],
      rim: ['Edges', -1, 1, 0, 0.01],
      rimWidth: ['Edge width', 0.05, 0.9, 0.35, 0.01],
    },
  ],
  [
    'Rivers',
    {
      river: ['Depth', 0, 80, 0, 1],
      riverWidth: ['Width', 3, 120, 18, 1],
      riverGap: ['Spacing', 40, 600, 240, 5],
      riverBank: ['Bank slope', 0, 1, 0.5, 0.01],
      riverBend: ['Bends', 0, 1, 0.4, 0.01],
    },
  ],
]
export const layerSettings = Object.assign({}, ...layerGroups.map(([, group]) => group))
export const layerDefaults = Object.fromEntries(
  Object.entries(layerSettings).map(([key, [, , , usual]]) => [key, usual]),
)
export const areaLimits = { radius: [15, 500], fade: [0, 1] }
export const maxLayers = 12
// How finely a height picture is kept, along each side.
export const pictureSize = 128
// Bands of a second surface, low down and high up. Only surfaces the ground's own shading
// can draw, so they fade into each other.
export const coverSurfaces = Object.keys(surfaces).filter((id) => surfaces[id].natural)

const { abs, floor, max, min, sqrt } = Math
const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
const mix = (a, b, t) => a + (b - a) * t
const ease = (v, a, b) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
// The higher or lower of two values, with the crease between them rounded off.
const softMax = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k
  return max(a, b) + (h * h * k) / 4
}
const softMin = (a, b, k) => -softMax(-a, -b, k)
// Bend 0 to 1 towards one end, keeping both ends where they are.
const bias = (v, b) => v / ((1 / b - 2) * (1 - v) + 1)
// Bend 0 to 1 towards both ends, or towards the middle.
const gain = (v, g) => (v < 0.5 ? bias(v * 2, 1 - g) / 2 : 1 - bias(2 - v * 2, 1 - g) / 2)

// Heights from a picture, smoothed so its 256 shades don't show as steps.
const pictures = new Map()
function openPicture(text) {
  if (!text) return () => 0
  if (!pictures.has(text)) {
    if (pictures.size > 6) pictures.clear()
    pictures.set(
      text,
      Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
    )
  }
  const shades = pictures.get(text),
    last = pictureSize - 1,
    at = (i, j) => shades[clamp(j, 0, last) * pictureSize + clamp(i, 0, last)],
    weights = (t) => [
      ((1 - t) * (1 - t) * (1 - t)) / 6,
      (3 * t * t * t - 6 * t * t + 4) / 6,
      (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6,
      (t * t * t) / 6,
    ]
  // Both from 0 to 1 across the picture.
  return (u, w) => {
    const x = clamp(u) * last,
      z = clamp(w) * last,
      i = floor(x),
      j = floor(z),
      a = weights(x - i),
      b = weights(z - j)
    let sum = 0
    for (let n = 0; n < 4; n++)
      for (let m = 0; m < 4; m++) sum += a[m] * b[n] * at(i + m - 1, j + n - 1)
    return sum / 255
  }
}

// One layer, as metres above the world's ground height at any point.
function compile(layer, limit) {
  const o = { ...layerDefaults, ...layer },
    seed = o.seed ?? 1,
    // Angles go through sin and cos once, and are rounded so every machine agrees.
    angle = (o.turn * Math.PI) / 180,
    c = Math.round(Math.cos(angle) * 1e6) / 1e6,
    s = Math.round(Math.sin(angle) * 1e6) / 1e6,
    { area } = o,
    [cx, cz] = area?.at ?? [0, 0],
    reach = area?.radius ?? limit,
    // Detail stops where it would be finer than the ground can show.
    octaves = clamp(floor(Math.log2(o.size / 5) + 1e-6), 1, 7),
    keep = 0.22 + 0.42 * o.detail,
    wear = o.erode * 1.6,
    twist = o.swirl * 0.9,
    picture = o.pattern === 'picture' && openPicture(o.picture)

  function rolling(u, w, fold) {
    let sum = 0,
      size = 1,
      whole = 0,
      gx = 0,
      gz = 0,
      carry = 1
    for (let n = 0; n < octaves; n++) {
      const v = noise(u, w, seed + n * 17)
      if (fold === 1) {
        // Sharp crests, with detail gathering on the high ground.
        let r = 1 - abs(v)
        r *= r
        sum += size * r * carry
        carry = mix(1, clamp(r * 1.7), 0.35 + 0.65 * o.erode)
      } else {
        gx += slope.x * size
        gz += slope.z * size
        // Steep ground sheds its detail, as if water had run down it.
        const worn = 1 / (1 + wear * (gx * gx + gz * gz))
        sum += size * (fold === 2 ? abs(v) * 1.5 - 0.35 : v) * worn
      }
      whole += size
      size *= keep
      // Turned a little each time, so the grid the noise is built on never shows.
      const next = 1.6 * u - 1.2 * w + 7.3
      w = 1.2 * u + 1.6 * w - 3.1
      u = next
    }
    return fold === 1 ? (sum / whole) * 1.12 : 0.5 + (sum / whole) * (fold === 2 ? 0.9 : 0.78)
  }
  const bumps = {
    hills: (u, w) => rolling(u, w, 0),
    ridges: (u, w) => rolling(u, w, 1),
    billows: (u, w) => rolling(u, w, 2),
    dunes(u, w) {
      const bend = noise(u * 0.45, w * 0.3, seed) * 1.1 + noise(u * 1.3, w * 0.8, seed + 5) * 0.16,
        at = w * 1.6 + bend,
        t = at - floor(at),
        // A long back and a short, steep face.
        crest = t < 0.72 ? ease(t, 0, 0.78) : ease(1 - t, 0, 0.3),
        tall = 0.55 + 0.45 * noise(u * 0.6 + 9, w * 0.5, seed + 9)
      return clamp(crest * tall + 0.05 * o.detail * noise(u * 5, w * 5, seed + 3))
    },
    stacks(u, w) {
      const { first, second, id } = cells(u, w, seed),
        side = ease(second - first, 0.04, 0.3),
        crown = 0.45 + 0.55 * id
      return side * crown * (1 + 0.35 * (rolling(u * 1.7, w * 1.7, 0) - 0.5) * o.detail * 2)
    },
    craters(u, w) {
      let v = 0.45 + 0.4 * (rolling(u * 0.8, w * 0.8, 0) - 0.5) * (0.4 + o.detail)
      for (const [by, deep] of [
        [1, 1],
        [2.3, 0.45],
      ]) {
        const { first, id } = cells(u * by, w * by, seed + by * 10),
          wide = 0.2 + 0.26 * id,
          r = first / wide
        if (r < 1) v += deep * mix(-0.42, 0.24, r * r * r)
        else if (r < 2) v += deep * 0.24 * (2 - r) * (2 - r)
      }
      return clamp(v)
    },
    flat: () => 0,
    picture: (u, w, x, z) =>
      picture((x - cx) / (2 * reach) + 0.5, (z - cz) / (2 * reach) + 0.5) +
      (rolling(u, w, 0) - 0.5) * o.detail * 0.12,
  }[o.pattern ?? 'hills']

  function height(x, z) {
    const dx = x - cx,
      dz = z - cz
    let u = (dx * c - dz * s) / o.size / o.stretch,
      w = (dx * s + dz * c) / o.size
    if (twist) {
      const a = noise(u * 0.9 + 3.7, w * 0.9, seed + 101),
        b = noise(u * 0.9, w * 0.9 + 8.1, seed + 102)
      u += twist * a
      w += twist * b
    }
    let v = clamp(bumps(u, w, x, z))
    if (o.fill !== 0.5) v = bias(v, o.fill)
    if (o.steep) v = gain(v, 0.5 + 0.5 * o.steep)
    if (o.floor) v = max(0, softMax(v, o.floor, 0.12) - o.floor) / (1 - o.floor)
    if (o.top) v = softMin(v, 1 - o.top * 0.9, 0.12) / (1 - o.top * 0.9)
    if (o.centre || o.rim) {
      // Uneven, so a coast or a mountain never comes out as a perfect circle.
      const ragged = noise(dx / reach / 0.42, dz / reach / 0.42, seed + 77) * 0.13,
        // An area is round. A world is nearly square, like the ground it fills.
        far = area
          ? sqrt(dx * dx + dz * dz) / reach
          : sqrt(sqrt(dx * dx * dx * dx + dz * dz * dz * dz)) / reach
      if (o.centre) {
        const r = clamp(far + ragged * 0.6),
          cone = (1 - r) * (1 - r) * (1 + 0.6 * r),
          peak = o.centre > 0 ? cone : 1 - (1 - r * r) * (1 - r * r)
        let y = mix(v * 0.35, 1, peak) * (0.86 + 0.14 * v)
        if (o.crater && o.centre > 0) {
          const lip = 1 - 0.42 * (0.35 + 0.65 * o.crater)
          if (y > lip) y = lip - (y - lip) * 1.25 * o.crater
        }
        v = mix(v, y, abs(o.centre))
      }
      if (o.rim) {
        const at = ease(far + ragged, 1 - o.rimWidth, 1.02)
        v = o.rim > 0 ? v + at * o.rim * (0.55 + 0.6 * v) : mix(v, -0.35, at * -o.rim)
      }
    }
    if (o.terraces) {
      const t = v * o.terraces,
        step = floor(t),
        width = mix(1, 0.12, o.tread)
      v = (step + ease(t - step, 1 - width, 1)) / o.terraces
    }
    let y = o.lift + o.height * v
    if (o.river) {
      const { riverGap: gap, riverWidth: wide } = o,
        bend = o.riverBend * 0.55,
        a = x / gap + bend * noise(x / gap / 0.45, z / gap / 0.45, seed + 201),
        b = z / gap + bend * noise(x / gap / 0.45 + 5, z / gap / 0.45, seed + 202),
        n = noise(a * 0.8, b * 0.8, seed + 200),
        // Rivers follow the line where slow noise crosses zero.
        off = (abs(n) * gap) / (0.8 * max(0.35, sqrt(slope.x * slope.x + slope.z * slope.z))),
        bank = wide * 0.5 + (2 + o.riverBank * 1.6 * max(0, y - o.lift + o.river)),
        cut = 1 - ease(off, wide * 0.36, bank)
      y = mix(y, min(y, o.lift - o.river), cut)
    }
    if (o.rough) y += o.rough * noise(x / 9, z / 9, seed + 301)
    return y
  }
  // How much of this layer there is at a point.
  function share(x, z) {
    if (!area) return 1
    const far = sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)) / reach
    return far >= 1 ? 0 : 1 - ease(far, 1 - max(0.02, area.fade ?? 0.5), 1)
  }
  return { height, share, mix: o.mix ?? 'blend' }
}

// The ground of a world before anyone sculpts it, as a function of x and z.
export function landOf({ world, land }, limit) {
  const { height: level, sea, below, open: bare } = world.ground,
    // The sea, or whatever else the edges of the land sink into.
    round = sea ?? below?.at ?? null,
    code = codeOf(world),
    deep = round === null ? null : round - (sea === null ? 30 : 19),
    layers = (land?.layers ?? []).filter((o) => !o.hidden).map((o) => compile(o, limit)),
    clearing = layers.length && land.clearing?.radius ? land.clearing : null
  function open(x, z) {
    let y = 0
    for (const { height, share, mix: way } of layers) {
      const part = share(x, z)
      if (!part) continue
      const own = height(x, z)
      if (way === 'add') y += own * part
      else y = mix(y, way === 'highest' ? max(y, own) : way === 'lowest' ? min(y, own) : own, part)
    }
    return y
  }
  // Somewhere level to start from, whatever the land does around it.
  const [ax, az] = clearing?.at ?? [0, 0],
    rest = clearing ? max(open(ax, az), round === null ? -Infinity : round + 2.5 - level) : 0
  // A world can have no ground at all, only what lies below. Without a sea its floor is far
  // down, so nobody lands on it before they are put back.
  if (bare && deep !== null) return () => (sea === null ? deep - 60 : deep)
  return (x, z) => {
    let y = level
    if (layers.length) {
      let own = open(x, z)
      if (clearing) {
        const far = sqrt((x - ax) * (x - ax) + (z - az) * (z - az)),
          { radius } = clearing
        own = mix(rest, own, ease(far, radius, radius * 1.8 + 12))
      }
      // The land settles before the ground runs out, so its cut edge never shows.
      y += own * (1 - ease(max(abs(x), abs(z)), limit + 26, limit + 72))
    }
    if (code?.height) y = code.height(x, z, y)
    if (deep === null) return y
    // With a sea or clouds, the edges fold under them.
    const edge =
      max(abs(x), abs(z)) + 0.19 * min(abs(x), abs(z)) + 8 * Math.sin(0.051 * x + 0.039 * z)
    return mix(y, deep, ease(edge, limit + 9, limit + 60))
  }
}

// Fill a grid of heights. A `skip` above 1 works out only some points and joins them with
// straight lines, which is quick enough to follow a slider.
export function layLand(heightAt, { xGrid: X, zGrid: Z, stride }, out, skip = 1) {
  const rows = Z.length
  if (skip === 1) {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < stride; i++) out[j * stride + i] = heightAt(X[i], Z[j])
    return out
  }
  const at = (n, last) => min(n * skip, last),
    across = Math.ceil((stride - 1) / skip),
    down = Math.ceil((rows - 1) / skip)
  let above = null
  for (let b = 0; b <= down; b++) {
    const row = at(b, rows - 1),
      here = Float64Array.from({ length: across + 1 }, (_, a) =>
        heightAt(X[at(a, stride - 1)], Z[row]),
      )
    if (above) {
      const from = at(b - 1, rows - 1)
      for (let j = from; j <= row; j++) {
        const t = (j - from) / (row - from || 1)
        for (let i = 0; i < stride; i++) {
          const a = min(across - 1, floor(i / skip)),
            left = a * skip,
            u = (i - left) / (at(a + 1, stride - 1) - left)
          out[j * stride + i] = mix(mix(above[a], above[a + 1], u), mix(here[a], here[a + 1], u), t)
        }
      }
    }
    above = here
  }
  return out
}

// ---- What the ground is covered with

// The ground colours at one point, reused for every one.
const main = new T.Color(),
  steep = new T.Color(),
  tones = {
    low: new T.Color(),
    high: new T.Color(),
    lowSide: new T.Color(),
    highSide: new T.Color(),
  }
const sideOf = (id) => surfaces[surfaces[id].sides] ?? surfaces[id]
// The colours of level and steep ground, at any point and height.
export function coverOf({ world, land }) {
  const { low, high, sides } = land?.cover ?? {},
    id = groundOf(world),
    code = codeOf(world)
  main.set(world.ground.color ?? surfaces[id].color)
  if (sides) steep.set(surfaces[sides].color)
  else if (surfaces[id].sides) steep.set(sideOf(id).color)
  else steep.copy(main)
  if (low) {
    tones.low.set(surfaces[low.surface].color)
    tones.lowSide.set(sides ? steep : sideOf(low.surface).color)
  }
  if (high) {
    tones.high.set(surfaces[high.surface].color)
    // Rock still shows through where snow can't settle.
    tones.highSide.set(steep)
  }
  const soft = (band) => 0.4 + 14 * (band.fade ?? 0.3)
  return {
    main: main.getHexString(),
    paint(x, y, z, top, side) {
      top.copy(main)
      side.copy(steep)
      if (low || high) bands(x, y, z, top, side)
      code?.color?.(x, y, z, top, side)
    },
  }
  function bands(x, y, z, top, side) {
    // The line wanders up and down, as it would on a hillside.
    const drift = noise(x / 23, z / 23, 11) + 0.5 * noise(x / 7, z / 7, 12)
    if (low) {
      const t = 1 - ease(y + drift * soft(low) * 0.35, low.at, low.at + soft(low))
      top.lerp(tones.low, t)
      side.lerp(tones.lowSide, t)
    }
    if (high) {
      const t = ease(y + drift * soft(high) * 0.8, high.at - soft(high) / 2, high.at + soft(high))
      top.lerp(tones.high, t)
      side.lerp(tones.highSide, t * 0.6)
    }
  }
}
// Colour the ground to match, once its heights are settled.
export function coverGround(draft, { grid, heights }, ground) {
  const { color, cliff } = ground.geometry.attributes,
    { xGrid: X, stride, zGrid: Z } = grid,
    cover = coverOf(draft),
    top = new T.Color(),
    side = new T.Color()
  for (let k = 0; k < heights.length && k < stride * Z.length; k++) {
    cover.paint(X[k % stride], heights[k], Z[floor(k / stride)], top, side)
    top.toArray(color.array, k * 3)
    side.toArray(cliff.array, k * 3)
  }
  color.needsUpdate = cliff.needsUpdate = true
}
