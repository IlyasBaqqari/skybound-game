import { ramp } from '../shared/ramp.js'
import * as T from 'three'
const { cos, sin, hypot, abs, min, max } = Math
const { smoothstep: fade, lerp } = T.MathUtils

export const riftSites = [
  // name, x, z, altitude, radius, coins, map label
  ['Amber Gate', -258, 256, 52, 55, 14, 64, 373],
  ['Silk Bazaar', -235, 85, 34, 59, 18, 62, 260],
  ['Palm Reach', -241, -71, 8, 57, 16, 63, 153],
  ['Sunspire', 0, 0, 35, 111, 56, 225, 207],
  ['Wind Dunes', -236, -238, 48, 54, 14, 61, 42],
  ['Split Crown', 244, 74, 44, 56, 16, 397, 252],
  ['Jade Steps', 243, -229, 68, 54, 14, 395, 42],
  ['Starwatch', 83, -246, 64, 49, 14, 285, 40],
  ['Sand Vault', -82, -236, 42, 54, 16, 171, 51],
  ['Copper Mine', 223, 235, 48, 61, 22, 387, 372],
  ['Blue Locks', -82, 229, 9, 55, 16, 172, 404],
  ['Prism Beds', 76, 246, 36, 54, 14, 280, 427],
  ['Sailport', 238, -76, 8, 54, 16, 397, 144],
  ['Moonwell', -137, 90, 23, 34, 12, 152, 316],
  ['Caravan trails', 0, 0, 0, 0, 42, 295, 316],
]
const curve = (pts) =>
  new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z))).getSpacedPoints(160)
export const paths = [
  [
    [-258, 256],
    [-225, 216],
    [-228, 164],
    [-259, 114],
    [-235, 85],
    [-207, 28],
    [-224, -23],
    [-285, -58],
    [-287, -118],
    [-232, -170],
    [-236, -238],
  ],
  [
    [-258, 256],
    [-231, 271],
    [-179, 274],
    [-139, 255],
    [-87, 276],
    [-25, 264],
    [34, 221],
    [76, 246],
    [135, 267],
    [176, 270],
    [187, 204],
    [226, 181],
    [277, 219],
  ],
  [
    [-236, -238],
    [-177, -274],
    [-135, -259],
    [-82, -236],
    [-9, -258],
    [45, -279],
    [91, -282],
    [132, -277],
    [165, -268],
    [243, -229],
    [285, -181],
    [256, -138],
    [285, -85],
    [263, -13],
    [244, 74],
    [199, 123],
    [226, 181],
  ],
  [
    [-244, 190],
    [-183, 187],
    [-146, 156],
    [-162, 116],
    [-144, 120],
    [-111, 106],
    [-79, 79],
    [-14, 128],
    [62, 123],
    [138, 146],
    [144, 219],
  ],
  [
    [-212, -133],
    [-165, -162],
    [-127, -126],
    [-145, -52],
    [-158, 3],
    [-153, 55],
    [-164, 90],
    [-206, 81],
  ],
  [
    [-127, -126],
    [-88, -157],
    [-30, -134],
    [32, -160],
    [92, -128],
    [151, -118],
    [184, -166],
    [256, -138],
  ],
  [
    [92, -128],
    [134, -57],
    [121, 17],
    [145, 85],
    [199, 123],
  ],
  [
    [-87, 276],
    [-35, 213],
    [-51, 163],
    [-79, 79],
  ],
  [
    [-82, -236],
    [-53, -197],
    [-88, -157],
  ],
  [
    [57, -210],
    [54, -186],
    [92, -128],
  ],
  [
    [121, 17],
    [171, 10],
    [216, 37],
  ],
  [
    [238, -76],
    [177, -64],
    [134, -57],
  ],
].map(curve)
// Index winding paths in small neighbourhoods for decoration and clearance.
const bins = new Map()
for (const path of paths)
  for (const p of path) {
    const id = Math.floor(p.x / 12) * 100 + Math.floor(p.z / 12)
    for (const i of [-100, 0, 100])
      for (const j of [-1, 0, 1]) {
        const key = id + i + j
        if (!bins.has(key)) bins.set(key, [])
        bins.get(key).push(p)
      }
  }
export function byPath(x, z) {
  return bins
    .get(Math.floor(x / 12) * 100 + Math.floor(z / 12))
    ?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 19)
}
const climbs = [10, 26, 43]
export const dashes = [5, 18, 35, 48]
export const ascent = []
let radius = 110,
  angle = 0.78,
  top = 36
for (let i = 0; i < 56; i++) {
  const jump = climbs.includes(i),
    dash = dashes.includes(i)
  ascent.push({ x: -radius * sin(angle), z: radius * cos(angle), r: radius, y: top, jump, dash })
  const next = radius - (jump ? 7 : 1.39)
  angle += (jump ? 5 : dash ? 26 : 11.8 + 1.45 * sin(i * 0.94)) / ((radius + next) * 0.5)
  radius = next
  top += jump ? 23 : dash ? 1.3 : 1.39 + 0.41 * sin(i * 0.7)
}
function sunRock(x, z, r) {
  const a = Math.atan2(z, x)
  const wash = (0.5 + 0.5 * sin(7 * a + r * 0.047 + sin(a * 5))) ** 4
  const flute = (0.5 + 0.5 * cos(a * 19 + 0.05 * r)) ** 3
  const retreat = (wash * 11 + flute * 3 + 3.4 * (1 + sin(3 * a))) * fade(r, 17, 78)
  const d = r + 1.8 * sin(x * 0.16 + z * 0.11) + 1.1 * cos(z * 0.19) + retreat
  // The winding route follows a set of eroded, retreating cliff bands.
  let i = 0
  while (i < 55 && d < ascent[i + 1].r) i++
  const band = Math.floor(i / 3) * 3
  let y = ascent[band].y - 9 + 2 * fade(ascent[band].r - d, 1, 4)
  if (band > 0) {
    const rim = ascent[band].r
    const step = ascent[band].y - ascent[band - 3].y
    y -= step * (1 - fade(rim - d, 0, step > 15 ? 4 : 2))
  }
  if (d < 15) y = lerp(y, ascent[55].y - 1, 1 - fade(d, 9, 15))
  if (r > 86) y = max(y, 33)
  return y
}
export const west = (z) => -157 + 19 * sin((z + 95) * 0.031) + 8 * sin(z * 0.051)
export const east = (z) => 155 + 22 * sin(z * 0.028) + 10 * cos(z * 0.05)
export const south = (x) => 166 + 13 * sin(x * 0.043) - 9 * cos(x * 0.021)
export const north = (x) => -165 + 9 * sin(x * 0.034) + 9 * cos(x * 0.019)
function rawTerrain(x, z) {
  let y =
    32 +
    7 * sin(x * 0.038 + cos(z * 0.032)) * cos(z * 0.043) +
    5 * cos(z * 0.052 + x * 0.03) +
    3 * sin(x * 0.08 - z * 0.075)
  y += max(0, cos(0.055 * x + 0.028 * z)) ** 4 * 5
  // The bottom of the rift is over forty metres below the caravan rim.
  const river = min(abs(x - west(z)), abs(x - east(z)), abs(z - south(x)), abs(z - north(x)))
  const gulf = min(abs(z + 71 + 14 * sin(x * 0.05)), abs(z - 231 + 11 * sin(x * 0.034)))
  const ch = min(river, abs(x) > 129 ? gulf + max(0, 149 - abs(x)) * 0.55 : 100)
  const channel = lerp(-5, 9, fade(ch, 4, 14))
  const shelf = lerp(channel, 15, fade(ch, 14, 28))
  y = lerp(shelf, y, fade(ch, 18, 48))
  for (let i = 0; i < 14; i++) {
    const [, u, v, h, rad] = riftSites[i]
    const dx = x - u,
      dz = z - v
    if (abs(dx) > rad + 41 || abs(dz) > rad + 41) continue
    const d = hypot(dx, dz)
    if (i === 3) {
      if (d < 135) y = lerp(y, sunRock(x, z, d), 1 - fade(d, 108, 135))
      continue
    }
    let ground = h
    if (i === 2 || i === 10 || i === 12) {
      const delta = abs(dz + 8 * sin(dx * 0.049))
      ground = lerp(
        -6,
        h,
        fade(
          min(hypot(dx * 0.83, dz), delta + max(0, abs(dx) - 54) * 0.8),
          i === 10 ? 18 : 13,
          i === 10 ? 35 : 31,
        ),
      )
    }
    if (i === 9 || i === 13) {
      const t = d / (i === 9 ? 1 : 0.6) + sin(x * 0.28 + z * 0.12) * 1.2
      ground =
        lerp(-7, 7, fade(t, 9, 17)) +
        (h - 7) * (0.26 * fade(t, 16, 20) + 0.35 * fade(t, 26, 31) + 0.39 * fade(t, 37, 44))
    }
    y = lerp(y, ground, 1 - fade(d, rad, rad + 36))
  }
  return y
}
// Cut switchbacks into steep ground, preserving the channel bottoms and
// the silhouettes of the mine, well and spire. The same grade feeds collision.
for (const path of paths) {
  for (const p of path) p.y = max(5, rawTerrain(p.x, p.z))
  for (const dir of [-1, 1]) {
    for (let i = dir > 0 ? 1 : path.length - 2; path[i]; i += dir) {
      const p = path[i],
        q = path[i - dir]
      p.y = min(p.y, q.y + 0.79 * hypot(p.x - q.x, p.z - q.z))
    }
  }
}
export function basin(x, z) {
  const base = rawTerrain(x, z)
  if (base <= 5 || hypot(x, z) < 111 || hypot(x - 223, z - 235) < 57 || hypot(x + 137, z - 90) < 31)
    return base
  const neighbours = bins.get(Math.floor(x / 12) * 100 + Math.floor(z / 12))
  if (!neighbours) return base
  let result = base
  for (const p of neighbours) {
    const d = hypot(x - p.x, z - p.z)
    if (d < 12) result = min(result, p.y + 0.8 * d + max(0, d - 4) ** 2 * 0.52)
  }
  return result
}
const oasis = ramp([6, 0xf6dfae], [8, 0x8fae6b], [9, 0x8fae6b], [14, 0xe6b176]),
  dune = [0xeec488, 0xe0a06a, 0xcc7450, 0xe9cbd2, 0x9cb068].map((c) => new T.Color(c)),
  cliff = ramp([4, 0xc98a5e], [16, 0xc2674a], [60, 0xc2674a], [110, 0xb45a44])
// The colour of level ground, or of the cliffs. The shader blends one into the other by slope.
export function sandColor(x, y, z, steep) {
  if (steep) return cliff(y)
  const [pale, warm, high, salt, green] = dune
  const c = pale.clone().lerp(warm, 0.42 + 0.3 * sin(x * 0.086 + z * 0.132 + sin(x * 0.083)))
  c.lerp(oasis(y), 1 - fade(y, 8, 14))
  c.lerp(high, 0.55 * fade(y, 58, 72))
  c.lerp(salt, 0.72 * (1 - fade(hypot(x - 76, z - 246), 48, 66)))
  return c.lerp(green, 0.8 * (1 - fade(hypot(x - 243, z + 229), 47, 63)))
}
export function paintPaths(ctx) {
  ctx.setLineDash([])
  for (const path of paths) {
    ctx.beginPath()
    for (const p of path) ctx.lineTo(p.x, p.z)
    for (const [w, c] of [
      [5.8, '#bd7548'],
      [5, '#ffdb94'],
      [2.4, '#f9c982'],
    ]) {
      ctx.lineWidth = w
      ctx.strokeStyle = c
      ctx.stroke()
    }
  }
  // Paving and narrow alleys between the market blocks.
  ctx.fillStyle = '#d59160'
  ctx.fillRect(-275, 46, 80, 78)
  for (let x = -274; x < -196; x += 4)
    for (let z = 47; z < 124; z += 4) {
      ctx.fillStyle = (x + z) % 8 ? '#ffd096' : '#f2ba81'
      ctx.fillRect(x, z, 3.91, 3.91)
    }
}
