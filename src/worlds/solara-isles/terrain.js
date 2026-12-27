import { ramp } from '../shared/ramp.js'
import * as T from 'three'
const { cos, sin, hypot, abs, min, max } = Math
const { smoothstep: fade, lerp } = T.MathUtils

// Local orders double as persistent IDs. Label coordinates are on the 460px atlas.
export const isleSites = [
  // place, x, z, radius, slices, label, colour
  ['Cala Verde', 378, 381, 62, 16, 388, 390, '#ff8224'],
  ['Mango Grove', 285, 278, 61, 16, 347, 341, '#a5fa28'],
  ['Mosaic Port', 360, 95, 73, 22, 405, 269, '#ff4877'],
  ['Mt Brasa', -276, -278, 123, 60, 112, 77, '#ff3924'],
  ['Ember Vault', -276, -278, 46, 24, 135, 126, '#fff6b5'],
  ['Vila Sol', -249, -122, 78, 30, 118, 177, '#ff5edc'],
  ['West Fort', -416, -262, 57, 16, 43, 115, '#ac89ff'],
  ['Ash Coast', -254, -422, 56, 14, 111, 30, '#f0ae84'],
  ['Mist Falls', -100, -298, 65, 18, 192, 76, '#4cfcff'],
  ['Sky Garden', -1, -48, 84, 26, 219, 210, '#eaffff'],
  ['Sail Loft', 115, 356, 62, 18, 284, 406, '#1281ff'],
  ['Tide Pools', -88, 320, 70, 16, 195, 385, '#49ffc4'],
  ['Gale Point', -341, 351, 71, 20, 70, 399, '#fdf347'],
  ['Wreck Bay', -393, 108, 72, 18, 49, 277, '#ffa3b1'],
  ['Drum Cove', -207, 65, 65, 16, 132, 256, '#ffac36'],
  ['Sun Temple', 144, -235, 78, 22, 299, 121, '#ff6448'],
  ['Pearl Banks', 348, -365, 62, 16, 395, 58, '#f8baff'],
  ['Storm Wall', 365, -125, 69, 16, 401, 173, '#7784ff'],
  ['Stilt Market', 160, 122, 65, 18, 302, 278, '#b754ff'],
  ['Kelp Keys', -47, 145, 59, 14, 212, 303, '#41dd55'],
  ['Kite Reef', 37, -413, 55, 14, 247, 39, '#32c6ff'],
  ['Sea lanes', 0, 0, 0, 58, 303, 207, '#ffbd00'],
  ['Sunbreak', 110, 453, 23, 12, 190, 435, '#ffff64'],
]
export const lavaY = 14,
  brasaX = -276,
  brasaZ = -278
export const atLava = (x, z) => hypot(x - brasaX, z - brasaZ) < 41
// Connected shelves, drowned river channels, isolated volcanic plugs and sand bars.
const land = [
  [-272, -278, 192, 217, 23],
  [-199, -179, 139, 121, 18],
  [-407, -250, 84, 161, 15],
  [-110, -303, 100, 91, 28],
  [356, 353, 126, 125, 15],
  [288, 259, 117, 100, 22],
  [390, 113, 85, 111, 13],
  [25, -51, 119, 122, 33],
  [-43, -103, 83, 81, 29],
  [135, -249, 113, 107, 24],
  [367, -132, 85, 101, 25],
  [-352, 343, 119, 106, 24],
  [-422, 273, 62, 89, 20],
  [-196, 62, 89, 73, 16],
  [121, 364, 73, 79, 14],
  [-84, 304, 56, 53, 9],
  [-406, 120, 57, 62, 11],
  [165, 129, 41, 37, 9],
  [-49, 139, 32, 34, 10],
  [372, -386, 47, 45, 10],
  [32, -432, 45, 31, 12],
  [230, -393, 29, 42, 19],
  [248, -56, 43, 37, 24],
  [37, 244, 29, 26, 14],
  [-204, 263, 32, 49, 18],
  [-341, -30, 42, 43, 26],
  [-144, -58, 21, 31, 22],
  [-300, 168, 40, 29, 16],
  [-210, 407, 23, 18, 10],
  [238, 428, 32, 20, 15],
  [442, 228, 23, 26, 19],
  [198, -110, 26, 18, 12],
  [-62, -425, 24, 32, 16],
  [101, -31, 51, 62, 29],
  [-246, -101, 113, 72, 16],
  [339, 50, 72, 60, 17],
  [409, -418, 38, 55, 22],
]
const hills = [
  [332, 335, 38, 53, 40],
  [429, 346, 29, 45, 22],
  [242, 310, 42, 32, 21],
  [336, 227, 42, 29, 37],
  [331, 36, 37, 31, 36],
  [410, 149, 36, 31, 28],
  [94, 401, 30, 29, 23],
  [-383, 402, 42, 41, 35],
  [-389, 303, 43, 54, 51],
  [-301, 310, 22, 22, 20],
  [-236, 35, 25, 23, 20],
  [63, -56, 46, 58, 59],
  [-45, -109, 36, 34, 41],
  [-51, 3, 23, 29, 24],
  [381, -184, 48, 33, 44],
  [405, -114, 27, 43, 29],
  [200, -252, 44, 54, 49],
  [102, -300, 45, 32, 31],
  [-110, -339, 48, 29, 46],
  [-193, -187, 37, 35, 16],
  [-344, -123, 34, 44, 30],
  [-398, -341, 33, 44, 38],
  [-184, -394, 29, 43, 17],
  [-159, -282, 22, 45, 35],
  [275, 264, 28, 33, 17],
  [-191, 92, 24, 26, 19],
]
// The climbing lines shape the rock underneath them. A breach from Vila Sol
// reaches the floor of the caldera without having to scale the cone first.
export const exterior = [],
  interior = []
let angle = 1.28
for (let i = 0; i < 60; i++) {
  const r = 124 - (71 * i) / 59
  const y = 22 + 1.37 * i + 24 * [10, 23, 37, 51].filter((k) => k <= i).length
  exterior.push({ x: brasaX + r * cos(angle), z: brasaZ + r * sin(angle), y, r })
  angle -= 12.45 / r
}
// Spread the approaches out over several strides, retaining both ends of
// the original trail. The caldera has long open traverses over lava.
export const outerDashes = [5, 17, 30, 42, 56],
  outerWalls = [12, 35, 53]
const cuts = []
for (const i of [...outerDashes, ...outerWalls]) {
  const p = exterior[i],
    q = exterior[i + 1],
    wall = outerWalls.includes(i)
  const x = (p.x + q.x) / 2,
    z = (p.z + q.z) / 2
  const span = hypot(q.x - p.x, q.z - p.z)
  const dx = wall ? 0 : (q.x - p.x) / span,
    dz = wall ? Math.sign(q.z - p.z) : (q.z - p.z) / span
  const half = wall ? 11.6 : i === 5 ? 13.7 : 14.65
  for (const [j, d] of [
    [i, -1],
    [i + 1, 1],
  ]) {
    const a = exterior[j],
      u = x + d * half * dx - a.x,
      v = z + d * half * dz - a.z
    a.x += u
    a.z += v
    const prev = exterior[j + d]
    prev.x += u * 0.46
    prev.z += v * 0.46
  }
  if (wall) {
    q.y = p.y
    // The landing shelf and its far edge need a clear cut on steep rock.
    const after = exterior[i + 2]
    if (after.y - p.y < 5) after.y = p.y + (i === 53 ? 2.02 : i === 12 ? 2.08 : 1.35)
  }
  cuts.push({ x, z, y: p.y, dx, dz })
}
export const innerWalls = [2, 5, 11, 17],
  innerDashes = [1, 8, 14, 20]
for (const [x, z, y] of [
  [0, 40, 19],
  [-7, 28, 21.65],
  [-27, 11, 25],
  [-27, -11, 25],
  [-21, -19, 59],
  [-11, -27, 61.6],
  [11, -27, 61.6],
  [21, -20, 64.4],
  [27, -13, 98.4],
  [27, 13, 102],
  [20, 21, 104.8],
  [11, 27, 107.6],
  [-11, 27, 107.6],
  [-20, 21, 141.6],
  [-27, 13, 144.4],
  [-27, -13, 148],
  [-19, -21, 150.8],
  [-11, -27, 153.6],
  [11, -27, 153.6],
  [20, -21, 156.4],
  [12, -28, 190.4],
  [-15, -26, 194],
  [-24, -32, 196.8],
  [-26, -44, 199.6],
])
  interior.push({ x: brasaX + x, z: brasaZ + z, y })
const passes = [
  [-210, 412, 35, 0.04],
  [238, 429, 34, -0.12],
  [437, 224, 37, 1.53],
  [256, -45, 53, -1.05],
  [35, 249, 34, 0.19],
  [-204, 267, 46, -0.04],
  [-296, 165, 41, 1.26],
  [-336, -29, 56, -1.18],
  [-62, -420, 37, -0.26],
  [231, -391, 32, 0.64],
].map(([x, z, length, a]) => ({ x, z, length, c: cos(a), s: sin(a) }))
export function islandFloor(x, z) {
  const noise =
    sin(x * 0.054 + z * 0.02) * cos(z * 0.07) +
    0.42 * sin(x * 0.166) * sin(z * 0.17) +
    0.13 * sin(x * 0.35 + z * 0.41)
  let y = -12 + noise * 2
  for (const [u, v, w, d, h] of land) {
    if (abs(x - u) > w * 1.14 || abs(z - v) > d * 1.14) continue
    const q = hypot((x - u) / w, (z - v) / d) + noise * 0.057
    y = max(y, lerp(h + noise * 2.5, -13, fade(q, 0.52, 1.13)))
  }
  if (y > 4)
    for (const [u, v, w, d, h] of hills) {
      if (abs(x - u) > w || abs(z - v) > d) continue
      y += h * (1 - fade(hypot((x - u) / w, (z - v) / d), 0.18, 1))
    }
  if (y > 5)
    for (const p of passes) {
      const dx = x - p.x,
        dz = z - p.z
      if (abs(dx) > p.length || abs(dz) > p.length) continue
      const along = dx * p.c + dz * p.s,
        across = abs(dx * p.s - dz * p.c + 3 * sin(0.11 * along))
      const t = (1 - fade(across, 8, 19)) * (1 - fade(abs(along), p.length - 10, p.length))
      y = lerp(y, min(y, 5.6 + noise * 0.86), t)
    }
  const a = x - brasaX,
    b = z - brasaZ,
    r = hypot(a, b)
  if (r < 143) {
    const cone = 22 + 177 * fade(128 - r + noise * 3, 0, 76) + noise * 3
    y = max(y, cone)
    if (r < 54) y = lerp(10, 200 + noise * 2, fade(r, 39, 50))
    const pass = abs(a - 4 * sin(b * 0.041))
    if (b > 32)
      y = lerp(
        y,
        16 + noise * 0.45,
        (1 - fade(pass, 8, 19)) * fade(b, 32, 42) * (1 - fade(b, 123, 143)),
      )
    for (const p of exterior) {
      if (abs(x - p.x) > 14 || abs(z - p.z) > 14) continue
      const t = 1 - fade(hypot(x - p.x, z - p.z), 4.9, 12.3)
      if (pass < 11 && b > 38 && p.y > 30) continue
      y = lerp(y, p.y - 1.35 + noise * 0.48, t)
    }
    for (const c of cuts) {
      const u = x - c.x,
        v = z - c.z
      if (abs(u) > 17 || abs(v) > 17) continue
      const along = abs(u * c.dx + v * c.dz),
        cross = abs(u * c.dz - v * c.dx)
      const depth = (1 - fade(along, 4.1, 10.8)) * (1 - fade(cross, 4.6, 10.5))
      y = min(y, c.y - 1.1 - 23 * depth + max(0, along - 8) * 2.1 + max(0, cross - 4) * 2)
    }
    for (const p of [...interior.slice(-2), interior[0]]) {
      const d = hypot(x - p.x, z - p.z)
      if (d < 9) y = min(y, p.y - 0.9 + 200 * fade(d, 5.8, 9))
    }
    for (const i of outerWalls) {
      const p = exterior[i + 1],
        d = hypot(x - p.x, z - p.z)
      if (d < 10) y = min(y, p.y - 1.2 + Math.max(0, d - 6.8) * 6)
    }
    if (r < 40) y = min(y, 11.3)
  }
  // Cut a pass through the cliff at Rainveil and give the harbour
  // ship a navigable berth. Both cuts feed the terrain mesh and collision.
  if (abs(x + 105) < 15 && abs(z + 327) < 17) {
    const rim = max(abs(x + 105) * 0.89, abs(z + 327) * 0.68)
    y = min(y, 36.7 + 43 * fade(rim, 6, 12))
  }
  if (abs(x - 425) < 23 && abs(z - 83) < 30) {
    y = min(y, 1 + 22 * fade(max(abs(x - 425), abs(z - 83) * 0.72), 10, 21))
  }
  // Painted alleys rise in terraces behind the beach.
  if (abs(x + 249) < 83 && abs(z + 122) < 54) {
    const town = 13 + 0.16 * (-z - 84) + 0.49 * sin(x * 0.06)
    y = lerp(y, town, (1 - fade(abs(x + 249), 61, 83)) * (1 - fade(abs(z + 122), 39, 54)))
  }
  for (const p of exterior.slice(0, 2))
    if (abs(x - p.x) < 10 && abs(z - p.z) < 10)
      y = min(y, p.y - 1 + 20 * fade(hypot(x - p.x, z - p.z), 5, 10))
  if (x > 355 && z > 350) y = lerp(y, 15, 1 - fade(hypot(x - 392, z - 399), 14, 30))
  return y
}
const meadow = ramp(
    [7, 0xf6dfae],
    [9, 0xd2c67c],
    [12, 0x9fbb58],
    [20, 0x9fbb58],
    [29, 0x6c9f55],
    [40, 0x6c9f55],
    [52, 0x4d855c],
  ),
  bluff = ramp([10, 0xc49272], [17, 0xa86145], [34, 0xa86145], [48, 0x78535a]),
  basalt = ramp(
    [62, 0xa8765a],
    [78, 0x8a5f55],
    [114, 0x8a5f55],
    [130, 0x66505a],
    [160, 0x66505a],
    [176, 0x4e4150],
  ),
  terrace = ramp([54, 0x739c4d], [70, 0x91a552]),
  scorched = new T.Color(0xc4513a)
// The colour of level ground, or of the cliffs. The shader blends one into the other by slope.
export function islandColor(x, y, z, steep) {
  const r = hypot(x - brasaX, z - brasaZ)
  const c = steep ? bluff(y) : meadow(y)
  const volcano = max(fade(y, 16, 23) * (1 - fade(r, 112, 126)), 1 - fade(r, 49, 54))
  if (volcano) {
    const rock = basalt(y)
    if (!steep) rock.lerp(terrace(y), fade(r, 51, 56) * (1 - fade(y, 98, 112)))
    rock.multiplyScalar(0.94 + 0.08 * sin(y * 0.24 + x * 0.08 + z * 0.061))
    rock.lerp(scorched, 0.8 * (1 - fade(r, 46, 51)) * (1 - fade(y, 18, 60)))
    c.lerp(rock, volcano)
  }
  return c.multiplyScalar(0.92 + 0.09 * sin(x * 0.48) * cos(z * 0.37))
}
