import { CatmullRomCurve3, Vector3, MathUtils } from 'three'
const { smoothstep, lerp } = MathUtils

// Roads meet at junctions on the edge of each settlement. The same samples
// clear trees, draw the paving and mark the map.
const routes = [
  [
    [-43, 8],
    [-76, 3],
    [-99, -38],
    [-121, -34],
    [-138, -42],
    [-138, -68],
    [-148, -98],
    [-161, -139],
    [-209, -148],
    [-236, -191],
    [-255, -211],
  ],
  [
    [-99, -38],
    [-136, -27],
    [-140, 9],
    [-145, 56],
    [-145, 85],
    [-176, 104],
    [-166, 137],
  ],
  [
    [-166, 137],
    [-131, 182],
    [-91, 186],
    [-54, 191],
    [-39, 216],
    [-25, 249],
    [-14, 268],
    [0, 273],
    [66, 263],
    [111, 218],
    [168, 214],
    [208, 185],
  ],
  [
    [38, 8],
    [76, 12],
    [90, 2],
    [110, 2],
    [134, -50],
  ],
  [
    [134, -110],
    [133, -148],
    [191, -164],
    [229, -197],
    [246, -218],
  ],
  [
    [194, -50],
    [230, -20],
    [244, 12],
    [244, 35],
    [216, 70],
    [233, 111],
    [232, 161],
    [208, 185],
  ],
  [
    [76, 12],
    [49, 42],
    [-6, 67],
    [-13, 104],
  ],
  [
    [-13, 104],
    [-56, 99],
    [-97, 119],
    [-132, 111],
    [-166, 137],
  ],
  [
    [49, 42],
    [78, 61],
    [111, 59],
    [132, 81],
    [176, 63],
    [216, 70],
  ],
  [
    [132, 81],
    [134, 102],
    [124, 120],
    [156, 146],
    [184, 161],
  ],
  [
    [-13, 104],
    [-19, 130],
    [-19, 151],
    [5, 179],
    [-25, 249],
  ],
  [
    [-166, 137],
    [-190, 137],
    [-240, 137],
    [-263, 137],
    [-293, 79],
    [-302, 14],
    [-300, -54],
    [-293, -107],
    [-259, -107],
    [-215, -118],
    [-209, -148],
  ],
]
export const roads = routes.map((points) => {
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)))
  return curve.getSpacedPoints(Math.ceil(curve.getLength() / 1.6))
})
const mask = new Uint8Array(801 * 801)
for (const road of roads)
  for (const p of road) {
    const x = Math.round(p.x) + 400,
      z = Math.round(p.z) + 400
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) if (i * i + j * j <= 36) mask[x + i + (z + j) * 801] = 1
  }
export function nearRoad(x, z) {
  return mask[Math.round(x) + 400 + (Math.round(z) + 400) * 801]
}
export function riverX(z) {
  return -216 + 10 * Math.sin((z - 135) * 0.068) + 3 * Math.sin(z * 0.17)
}
export const waterline = 5
// Layer broad folds and small knolls, easing off around roads and POIs.
function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z)
  const sample = (i, j) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return (v - Math.floor(v)) * 2 - 1
  }
  const u = smoothstep(x - a, 0, 1),
    v = smoothstep(z - b, 0, 1)
  return lerp(
    lerp(sample(a, b), sample(a + 1, b), u),
    lerp(sample(a, b + 1), sample(a + 1, b + 1), u),
    v,
  )
}
export function relief(x, z) {
  const bend = 9 * noise(x / 51, z / 51)
  const u = x + 0.34 * z + bend,
    v = z - 0.37 * x
  const swell =
    8 * noise(u / 33, v / 42) + 3.3 * noise(x / 17, z / 14) + 1.15 * noise(u / 8, v / 10)
  return swell + 3.5 * Math.sin(u * 0.072) * Math.cos(v * 0.044)
}
export const crossing = [
  [8, 120, 7.7, 'bridge'],
  [17, 120, 8.4, 'log'],
  [25, 116, 8.9, 'isle'],
  [33, 112, 8.25, 'stone'],
  [42, 113, 7, 'log'],
  [50, 117, 7.8, 'stone'],
  [57, 122, 9.1, 'isle'],
  [64, 128, 9.4, 'stone'],
  [73, 129, 8.4, 'log'],
  [81, 125, 8.8, 'stone'],
  [88, 119, 9.3, 'isle'],
  [96, 115, 8.1, 'stone'],
  [105, 116, 7.5, 'log'],
  [114, 120, 7.8, 'bridge'],
]
export const yards = [
  ['Switchyard', -94, 48, 9, 30],
  ['Breakwater', 62, 120, 7, 29],
  ['Sunken Court', 153, 14, 12, 26],
  ['Kite Bluff', 66, 198, 13, 25],
  ['Mirror Lake', -220, 10, 8, 67],
]
export function valleyFloor(x, z, y) {
  for (const [, cx, cz, h, r] of yards) {
    if (cx === 62 || cx === -220) continue
    y = lerp(h, y, smoothstep(Math.hypot(x - cx, z - cz), r, r + 15))
  }
  if (Math.abs(x - 62) < 105 && Math.abs(z - 120) < 83) {
    const r =
      Math.hypot((x - 62) / 52, (z - 120) / 39) +
      0.075 * Math.sin(x * 0.16 + z * 0.07) +
      0.046 * Math.cos(z * 0.24)
    const shore = 7 + 1.85 * noise(x / 12, z / 13) + 2.6 * noise(x / 20, z / 29)
    y = lerp(
      lerp(-7, Math.max(6.6, shore), smoothstep(r, 0.45, 1.02)),
      y,
      smoothstep(r, 1.08, 1.83),
    )
    for (const [u, v, h, kind] of crossing)
      if (kind === 'isle') {
        const d = Math.hypot((x - u) * 0.93, z - v)
        y = Math.max(y, h - 0.34 - Math.max(0, d - 2) * 1.28)
      }
    const bank = Math.abs(x - 62)
    if (x > 116)
      y = lerp(
        y,
        7 + Math.max(0, x - 123) * 0.54,
        (1 - smoothstep(Math.abs(z - 120), 20, 38)) * (1 - smoothstep(x, 152, 178)),
      )
    y = lerp(
      y,
      7,
      (1 - smoothstep(Math.abs(z - 120), 4, 12)) *
        smoothstep(bank, 47, 57) *
        (1 - smoothstep(bank, 60, 72)),
    )
    if (r > 1.09) y = Math.max(y, 6.45 - 12 * smoothstep(r, 1.3, 1.75))
  }
  if (Math.abs(z - 135) < 90) {
    const r = Math.abs(x - riverX(z)),
      end = smoothstep(Math.abs(z - 135), 54, 69)
    const bed = lerp(
      -4 +
        13 * smoothstep(r, 2, 12) +
        15 * smoothstep(r, 12, 25) +
        noise(x / 9, z / 16) * 3 * smoothstep(r, 8, 14) * (1 - smoothstep(r, 19, 25)),
      24,
      end,
    )
    y = lerp(y, bed, (1 - smoothstep(r, 30, 54)) * (1 - smoothstep(Math.abs(z - 135), 70, 89)))
  }
  // Long, climbable southern shoulder with a sheer lake-facing scarp.
  if (x > 22 && x < 116 && z > 151 && z < 225) {
    const u = x - 66,
      v = z - 179
    const ridge = Math.hypot(u * 0.86, v * 0.89)
    const spur = Math.hypot((u - 13) * 0.83, v - 13)
    const rim = 38 - 1.04 * Math.max(0, ridge - 6) + 1.6 * Math.sin(u * 0.45) * Math.sin(v * 0.28)
    const shelf = 25 - 0.67 * Math.max(0, spur - 5)
    y = lerp(
      y,
      Math.max(y, rim, shelf),
      smoothstep(z + 2 * Math.sin(x * 0.29), 156, 173) * (1 - smoothstep(z, 209, 222)),
    )
  }
  return abutments(x, z, watershed(x, z, y))
}

// All water uses a common datum. Stamp winding stream beds into a distance
// field once, then sample it at terrain vertices, including below bridges.
const creeks = [
  [
    6,
    [
      [-217, 101],
      [-212, 78],
      [-227, 55],
      [-219, 22],
    ],
  ],
  [
    4,
    [
      [-287, -157],
      [-264, -126],
      [-275, -88],
      [-249, -61],
      [-245, -30],
      [-221, 10],
    ],
  ],
  [
    3,
    [
      [-85, -108],
      [-79, -88],
      [-102, -72],
      [-128, -62],
      [-164, -43],
      [-182, -20],
      [-201, -12],
    ],
  ],
  [
    4,
    [
      [-196, 37],
      [-164, 58],
      [-135, 76],
      [-107, 86],
      [-76, 78],
      [-48, 91],
      [-26, 78],
      [4, 85],
      [27, 112],
    ],
  ],
  [
    3,
    [
      [71, 111],
      [96, 77],
      [89, 55],
      [106, 29],
      [100, 4],
      [87, -23],
      [101, -62],
      [92, -91],
      [97, -117],
    ],
  ],
  [
    4,
    [
      [95, 112],
      [132, 96],
      [155, 100],
      [186, 80],
      [200, 41],
      [230, 20],
      [262, 29],
      [278, 5],
      [272, -36],
    ],
  ],
  [
    4,
    [
      [15, 109],
      [-6, 133],
      [-46, 152],
      [-65, 180],
      [-58, 206],
      [-92, 238],
      [-111, 271],
    ],
  ],
  [
    3,
    [
      [-111, 271],
      [-75, 289],
      [-19, 288],
      [30, 304],
      [94, 289],
      [137, 266],
      [161, 244],
      [186, 242],
      [220, 243],
      [271, 223],
      [285, 167],
      [277, 106],
      [297, 65],
      [262, 29],
    ],
  ],
]
const distances = new Float32Array(801 * 801).fill(100)
for (const [width, points] of creeks) {
  const path = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)))
  for (const p of path.getSpacedPoints(Math.ceil(path.getLength() / 1.4))) {
    const x = Math.round(p.x),
      z = Math.round(p.z)
    for (let i = x - 23; i <= x + 23; i++)
      for (let j = z - 23; j <= z + 23; j++) {
        const k = i + 400 + (j + 400) * 801
        distances[k] = Math.min(distances[k], Math.sqrt((p.x - i) ** 2 + (p.z - j) ** 2) - width)
      }
  }
}
export function bankDistance(x, z) {
  return distances[Math.round(x) + 400 + (Math.round(z) + 400) * 801]
}
export function lakeRadius(x, z) {
  return (
    Math.hypot((x + 220) / 61, (z - 10) / 56) +
    0.047 * Math.sin(0.14 * x + 0.06 * z) +
    0.043 * Math.cos(z * 0.21 - 0.07 * x)
  )
}
function watershed(x, z, y) {
  const lake = lakeRadius(x, z)
  if (lake < 1.4) {
    const shore = 8.1 + 1.3 * noise(x / 14, z / 14)
    y = lerp(lerp(-10, shore, smoothstep(lake, 0.52, 1.01)), y, smoothstep(lake, 1.02, 1.4))
  }
  // Two low marshes slow the southern river before it bends north.
  for (const [cx, cz, rx, rz] of [
    [-111, 268, 39, 23],
    [274, 9, 26, 40],
  ]) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz) + 0.065 * Math.sin(x * 0.21 + z * 0.18)
    if (d < 1.55) y = lerp(-2 + 10 * smoothstep(d, 0.4, 1), y, smoothstep(d, 1, 1.55))
  }
  const d = bankDistance(x, z)
  if (d < 16) {
    const bed = 1.45 + 6.3 * smoothstep(d, -4, 3)
    const cut = lerp(bed, y, smoothstep(d, 3, 16))
    y = Math.min(y, cut)
  }
  return y
}
// Stream crossings: centre, span along X and Z, deck height and surface.
export const footbridges = [
  [-138, -56, 9, 24, 31],
  [-145, 71, 9, 22, 14],
  [-65, 188, 20, 9, 9],
  [100, 2, 20, 13, 9],
  [244, 24, 9, 20, 8],
  [-11, 79, 8, 18, 8],
  [90, 60, 18, 9, 8],
  [193, 64, 20, 10, 9],
  [134, 96, 10, 20, 9],
  [-19, 140, 9, 20, 8],
  [-270, -107, 22, 9, 11],
]
function abutments(x, z, y) {
  for (const [u, v, w, d, h] of footbridges) {
    const horizontal = w > d
    const along = horizontal ? Math.abs(x - u) - w / 2 : Math.abs(z - v) - d / 2
    const side = horizontal ? Math.abs(z - v) - d / 2 : Math.abs(x - u) - w / 2
    if (side > 10 || along < -3 || along > 18) continue
    const t = smoothstep(along, -3, -0.5) * (1 - smoothstep(side, 2, 10))
    const delta = Math.max(0, along - 2)
    const grade =
      h === 31 && z < v
        ? Math.min(38, h + delta * 0.5)
        : lerp(h, Math.max(h - delta * 0.5, Math.min(y, h + delta * 0.5)), smoothstep(delta, 0, 4))
    y = lerp(y, grade, t * (1 - smoothstep(along, 10, 18)))
  }
  return y
}
