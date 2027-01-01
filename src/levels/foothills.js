import * as T from 'three'
import { archivolt } from '../core/shapes.js'
const { sin, cos, hypot, abs, min, max } = Math
const { smoothstep: fade, lerp } = T.MathUtils
// Routes are laid out as continuous sight lines. Every fourth point is a
// required gate. The intermediate corner pads leave the inside line open.
const routes = [
  [
    [0, -10],
    [0, -20],
    [2, -30],
    [7, -40],
    [16, -47],
    [27, -49],
    [38, -47],
    [48, -41],
    [55, -32],
    [58, -21],
    [56, -10],
    [51, 0],
    [48, 10],
    [50, 21],
    [56, 30],
    [66, 36],
    [77, 39],
    [88, 37],
    [98, 31],
    [105, 22],
    [108, 11],
    [107, 0],
    [103, -11],
    [96, -20],
  ],
  [
    [0, -11],
    [-1, -24],
    [-7, -38],
    [-19, -46],
    [-37, -50],
    [-51, -51],
    [-63, -46],
    [-72, -36],
    [-74, -23],
    [-69, -10],
    [-57, -3],
    [-43, 0],
    [-31, 7],
    [-26, 20],
    [-28, 34],
    [-37, 44],
    [-56, 48],
    [-69, 47],
    [-81, 41],
    [-93, 39],
    [-107, 42],
    [-118, 51],
    [-121, 65],
    [-116, 78],
    [-105, 87],
    [-91, 91],
    [-76, 90],
    [-63, 85],
    [-49, 84],
    [-36, 90],
    [-28, 102],
    [-25, 116],
  ],
  [
    [0, -12],
    [5, -25],
    [16, -33],
    [31, -35],
    [45, -39],
    [54, -50],
    [57, -64],
    [51, -78],
    [41, -87],
    [27, -91],
    [12, -91],
    [-2, -85],
    [-14, -76],
    [-28, -74],
    [-42, -79],
    [-51, -91],
    [-54, -105],
    [-49, -119],
    [-37, -128],
    [-23, -131],
    [-9, -130],
    [5, -133],
    [18, -140],
    [28, -150],
    [41, -157],
    [55, -159],
    [69, -154],
    [78, -144],
    [81, -130],
    [86, -117],
    [97, -108],
    [111, -106],
    [125, -109],
    [136, -119],
    [138, -133],
    [138, -157],
    [135, -171],
    [126, -182],
    [112, -186],
    [97, -185],
  ],
]
const profiles = [
  [
    0.65, 1.35, 2.05, 2.8, 3.6, 4.2, 4.8, 5.3, 5, 4, 3, 2.4, 2.2, 2.2, 2.5, 3, 3.8, 4.6, 5.5, 6.3,
    7.1, 8, 8.8, 9.4,
  ],
  [
    1, 2, 2.8, 3.4, 4.5, 5.3, 6.4, 7.5, 8, 9, 9.6, 10.7, 9.4, 8, 6.6, 5.2, 4, 2.5, 2.1, 2.1, 2.3,
    2.4, 3.4, 4.8, 6, 7.3, 8.6, 10, 11.3, 12.6, 13.7, 15,
  ],
  [
    0.8, 2, 3.2, 4.6, 5.7, 7, 8.2, 9.5, 10.5, 11.6, 13, 14.3, 13, 11.8, 10, 8, 6, 4.1, 2.8, 2, 2, 2,
    2.6, 3.6, 5, 6.2, 7.4, 8.8, 10, 11.4, 12.6, 14, 15.1, 16, 17, 17, 18.2, 19.6, 21, 22,
  ],
]
function river(level, x, z) {
  if (level === 1) return hypot((x - 54) * 0.48, z - 12) - 8
  if (level === 2) return abs(x + 93 - 9 * sin((z - 39) * 0.045)) - 12
  return abs(z + 132 - 7 * sin((x + 20) * 0.04)) - 11
}
export function foothillHeight(level, x, z) {
  const ripple = sin(0.082 * x + 0.04 * z) * cos(0.052 * z) + 0.3 * cos(0.21 * x - 0.15 * z)
  const peaks = level === 3 ? 92 : level === 2 ? 58 : 35
  let d2 = 1e6,
    ledge = 0
  const path = routes[level - 1]
  let a = 0,
    b = 0,
    h = 0
  // Minimum distance to the route and its interpolated height.
  for (let i = 0; i < path.length; i++) {
    const c = path[i][0],
      e = path[i][1],
      u = c - a,
      v = e - b
    const t = max(0, min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)))
    const q = (x - a - u * t) ** 2 + (z - b - v * t) ** 2
    const y = profiles[level - 1][i]
    if (q < d2) {
      d2 = q
      ledge = lerp(h, y, t)
    }
    a = c
    b = e
    h = y
  }
  const d = Math.sqrt(d2)
  const banks = river(level, x, z) + ripple * 1.8
  const water = 1 - fade(banks, -3, 7)
  const valley = 2.4 + max(0, ledge - 6) * 0.73 + 1.15 * ripple
  const ridge =
    peaks * (0.59 + 0.29 * sin(x * 0.037 + z * 0.019) + 0.16 * ripple + 0.12 * cos(z * 0.11))
  const rock = level === 2 ? Math.floor(ridge / 4) * 4 : ridge
  const y = valley + max(0, rock) * fade(d + 3 * ripple, 13, 65)
  const cut = lerp(min(y, max(0.26, ledge - 4.8)), y, fade(d, 7, 17))
  return (
    lerp(cut, -4.2 + ripple, water) * fade(hypot(x, z), 6, 10) -
    0.3 * (1 - fade(hypot(x, z), 6, 10))
  )
}
export function foothills(level, kit) {
  const { start, blocks, platform, group, box, chevron, mesh, flag, gate, route, wall } = kit
  const line = routes[level - 1],
    palette = [0x5c9c68, 0xbf6f45, 0x4f7f93]
  const accent = palette[level - 1],
    ink = 0x1f3a4a,
    mint = 0x4fe0c0,
    amber = 0xf2a33c
  let a = start
  start.heading = 0
  // Give the entry a clear surface and a coloured line to launch from.
  box(blocks, level === 1 ? 0x95613c : level === 2 ? 0x9b603f : 0x3f617e, 0, -0.25, 0, 6, 0.5, 6)
  for (const k of [-1, 1]) {
    box(blocks, accent, k * 2.76, 0.026, 0, 0.4, 0.05, 5.98)
    box(blocks, 0xf8f1e3, k * 2.35, 0.026, 0, 0.1, 0.05, 5.98)
  }
  box(blocks, 0xf8f1e3, 0, 0.017, -2.77, 4.84, 0.04, 0.21)
  for (let i = 0; i < line.length; i++) {
    const [x, z] = line[i],
      y = profiles[level - 1][i]
    const hub = i % 8 === 7,
      end = i === line.length - 1,
      mark = i % 4 === 3
    const size = hub ? 10.5 : level === 1 ? 8.4 : level === 2 ? 8 : 7.6
    const bridge = level === 1 ? i >= 10 && i < 16 : i >= 17 && i < 23
    const type = bridge
      ? 'bridge'
      : i < 3
        ? ['log', 'masonry', 'alpine'][level - 1]
        : level === 1 && i >= 6 && i <= 8
          ? 'house'
          : level === 2 && i >= 7 && i < 16
            ? 'ruin'
            : level === 3 && i > 6 && i < 13
              ? 'alpine'
              : i % 5 === 0
                ? 'deck'
                : 'rock'
    const p = platform(x, y, z, size, size, type, !mark)
    p.order = i + 1
    route.push(p)
    if (hub) p.kind = end ? 'finish' : 'check'
    const dx = x - a.x,
      dz = z - a.z
    a.heading = Math.atan2(-dx, -dz)
    const arrow = group(blocks, a.x, a.y + 0.075, a.z)
    blocks.userData.attachPart?.(a, arrow)
    arrow.rotation.y = a.heading
    const long = hypot(dx, dz) > 14
    chevron(arrow, ink, 0, -a.d * 0.28, 0.48, 1.45, 0.043, 0.43, 0.56)
    chevron(arrow, long ? amber : 0xffffff, 0.032, -a.d * 0.28, 0.48, 1.28, 0.04, 0.28, 0.56)
    if (long) box(arrow, amber, 0, 0.023, -a.d * 0.46, a.w * 0.76, 0.05, 0.32)
    if (level === 3 && i === 35) wall(a, p, -1)
    if (mark) {
      gate(p, hub && !end ? mint : amber, abs(dx) > abs(dz))
      const arch = group(blocks, x, y, z)
      arch.rotation.y = Math.atan2(-dx, -dz)
      if (end) {
        for (let j = 0; j < 14; j++)
          box(arch, j % 2 ? 0xffffff : ink, (j - 6.5) * 0.66, 4, 0, 0.66, 0.63, 0.19)
        for (const s of [-1, 1]) flag(x + s * 5.8, y, z)
      } else if (hub) {
        for (const k of [-1, 1])
          box(arch, mint, k * 4.58, 4, 0, 0.24, 1.04, 0.23).rotation.z = k * 0.46
      }
    }
    a = p
  }
  // A mill, a ruined aqueduct and the snow lodge are distinct landmarks.
  // Buildings stand on the outside of the racing line.
  if (level === 1) {
    platform(72, 13, -26, 11, 12, 'house', false)
    const wheel = group(blocks, 66, 6, -26)
    wheel.rotation.y = -Math.PI / 2
    mesh(wheel, new T.TorusGeometry(4.7, 0.42, 8, 40), 0x70432f, 0, 0, 0)
    for (let i = 0; i < 12; i++) {
      const spoke = group(wheel)
      spoke.rotation.z = (i * Math.PI) / 6
      box(spoke, 0x9a5736, 0, 2.4, 0, 0.3, 5, 0.65)
      box(spoke, 0xe8b969, 0, 4.65, 0, 0.81, 0.58, 1.8)
    }
    for (const [x, z, h] of [
      [35, -69, 10],
      [49, -62, 8],
      [83, -41, 11],
      [85, -27, 7],
    ])
      platform(x, h, z, 10, 10, 'house', false)
  } else if (level === 2) {
    for (let i = 0; i < 10; i++) {
      const x = -142 + i * 13
      platform(x, 18, -70, 4.5, 6, 'masonry', false)
      if (i === 9 || i === 3) continue
      const g = group(blocks, x + 6.5, 12, -70),
        first = blocks.children.length - 1
      mesh(g, archivolt(8.4, 0, 4.2, 1.6, 5), 0xd2b98f, 0, 0, 0)
      box(g, 0xe6ac73, 0, 6, 0, 13, 1.3, 5.8)
      kit.platforms.push({
        x: x + 6.5,
        z: -70,
        w: 13,
        d: 5.8,
        y: 18.65,
        bottom: 14,
        kind: 'bridge',
      })
      blocks.userData.linkSurface?.(kit.platforms.at(-1), first)
    }
  } else {
    for (const [x, z, h] of [
      [-8, -107, 13],
      [5, -112, 15],
      [19, -110, 10],
    ]) {
      platform(x, h, z, 11, 10, 'house', false)
      const first = blocks.children.length
      for (const k of [-1, 1])
        box(blocks, 0xf0faff, x + k * 3, h + 1.5, z, 7, 0.6, 12).rotation.z = -k * 0.47
      kit.platforms.push({ x, y: h + 2.6, z, w: 8, d: 11, kind: 'roof' })
      blocks.userData.linkSurface?.(kit.platforms.at(-1), first)
    }
  }
  // Optional inside banks cut a corner across two long strides.
  for (const j of [
    [5, 17],
    [5, 13, 22, 27],
    [6, 14, 26, 30],
  ][level - 1]) {
    const before = route[j - 1],
      mid = route[j],
      next = route[j + 1]
    const x = (before.x + next.x) * 0.5,
      z = (before.z + next.z) * 0.5
    const u = x - mid.x,
      v = z - mid.z,
      r = hypot(u, v)
    if (r < 0.7) continue
    const q = platform(x + (u / r) * 6, mid.y + 0.32, z + (v / r) * 6, 4.3, 4.3, 'rock', false)
    for (const k of [-1, 1]) box(blocks, accent, q.x + k * 1.8, q.y + 0.035, q.z, 0.27, 0.065, 4)
  }
}
