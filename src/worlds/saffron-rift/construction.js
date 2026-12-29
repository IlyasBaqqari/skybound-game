import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
const { cos, sin, PI, abs, min, max } = Math
const { lerp } = T.MathUtils
import { of, randomFrom } from '../../core/art.js'
import {
  arch as opening,
  archivolt,
  crag,
  drape,
  gateway,
  hip,
  limb,
  turned,
} from '../../core/shapes.js'
import { teal, tile, bronze, gilt, ivory, umber } from './palette.js'

const tileGlow = 0x4fcfb8
const indigoShade = 0x33304c
const drop = [
  [0, -1],
  [0.16, -0.9],
  [0.52, -0.55],
  [0.72, -0.18],
  [0.66, 0.14],
  [0.38, 0.48],
  [0.16, 0.76],
  [0, 1.08],
]
const crystal = [
  [0, -1],
  [0.6, -0.42],
  [0.72, 0.1],
  [0.44, 0.62],
  [0, 1.05],
]
// Decoration has its own dice, so it never moves a landing. The sites of one world
// share them, and a new world starts them again.
export const riftDice = () => randomFrom(71)

// Bind coin ownership to the site. Every platform and pickup still uses the shared world arrays.
export function createRiftSite(
  {
    blocks: g,
    box,
    chevron,
    mesh,
    group,
    height,
    platforms,
    coin,
    practice,
    abilities,
    stations,
    rand,
    dice = riftDice(),
  },
  region,
) {
  const pick = (list) => list[Math.floor(dice() * list.length)]
  const placeCoin = (x, y, z) => coin(region, x, y, z)
  const stone = (color, x, y, z, w, h, d) => box(g, color, x, y, z, w, h, d)
  const cyl = (color, x, y, z, a, b, h, n = 10) =>
    mesh(g, new T.CylinderGeometry(a, b, h, n), color, x, y, z)
  // Metal and tile turn into a smooth drop. Anything else is a cut crystal.
  const gem = (color, x, y, z, r) => {
    const worked = color === gilt || color === tile
    const cut = (worked ? drop : crystal).map(([u, v]) => new T.Vector2(u * r, v * r))
    const stone = new T.LatheGeometry(cut, worked ? 16 : 7)
    return of(
      worked ? 'metal' : 'crystal',
      mesh(g, worked ? stone : toCreasedNormals(stone, 0.3), color, x, y, z),
    )
  }
  const hoop = (color, x, y, z, r, t) => mesh(g, new T.TorusGeometry(r, t, 8, 48), color, x, y, z)
  function bridgeSupport(wood, u, v, y) {
    const length = max(0.46, y - height(u, v) + 1)
    if (wood) {
      of('wood', cyl(umber, u, y - length / 2 - 0.3, v, 0.2, 0.27, length, 8))
      if (length > 5) of('wood', cyl(bronze, u, y - 1.12, v, 0.3, 0.3, 0.22, 8))
      return
    }
    of('stone', mesh(g, hip(1.7, 1.7, 1, 1, length), 0xc98a63, u, y - length / 2 - 0.3, v))
    of('stone', mesh(g, hip(1, 1, 1.7, 1.7, 0.7), 0xe3bd8b, u, y - 0.92, v))
  }
  function bridge(x, y, z, size, d, wood) {
    // Decks overlap their neighbours, so each sits a shade lower than the last.
    y -= (platforms.length % 3) * 0.014
    if (wood) {
      const n = max(3, Math.round(d / 1.05))
      for (let j = 0; j < n; j++) {
        const b = stone(
          pick([0xa86f45, 0xb98052, 0x9a623d, 0xb0764a]),
          x + (dice() - 0.5) * 0.16,
          y - 0.13,
          z + ((j + 0.5) / n - 0.5) * d,
          size,
          0.26,
          d / n - 0.07,
        )
        b.rotation.y = (dice() - 0.5) * 0.02
      }
      for (const k of [-1, 1]) {
        const rail = of(
          'wood',
          cyl(umber, x + k * (size * 0.5 - 0.42), y - 0.48, z, 0.23, 0.23, d + 0.3, 8),
        )
        rail.rotation.x = PI / 2
      }
    } else {
      of('stone', stone(0xc98a63, x, y - 0.42, z, size, 0.6, d))
      of('stone', stone(ivory, x, y - 0.1, z, size + 0.06, 0.2, d + 0.06))
      for (const k of [-1, 1])
        of('stone', stone(teal, x + k * (size * 0.5 - 0.24), y - 0.09, z, 0.4, 0.2, d + 0.1))
    }
    for (const k of [-1, 1])
      for (const side of [-1, 1]) {
        if (size > 24 && k === 1) continue
        bridgeSupport(wood, x + k * (size * 0.5 - 0.6), z + side * (d * 0.5 - 0.6), y)
      }
  }
  // A wind-cut column with its colours laid down in bands.
  function pillar(x, y, z, size, d, h, salt) {
    const bands = salt ? [0x9482ab, 0x86aab6, 0xab9abb] : [0xb35c40, 0xd07f55, 0xa14e3a, 0xdc9a66]
    const deep = h,
      n = max(1, min(7, Math.round(deep / 3.6))),
      cap = min(0.7, h)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        waist = 0.9 - 0.12 * sin(min(1, t * 1.6) * PI) + 0.16 * t * t,
        tall = deep / n + 0.24
      of(
        'stone',
        mesh(
          g,
          crag(size * waist, tall, d * waist, {
            seed: x + j * 1.7,
            rough: (salt ? 0.42 : 0.3) + 0.012 * h,
            spread: 0.03,
            lip: 0.2,
            step: salt ? 1.6 : 4.2,
          }),
          bands[(j + Math.abs(Math.round(x))) % bands.length],
          x,
          y - cap - (j + 0.5) * (deep / n) + 0.1,
          z,
        ),
      )
    }
    of(
      'stone',
      mesh(
        g,
        crag(size, cap, d, { seed: z, rough: salt ? 0.24 : 0.16 }),
        salt ? 0xdfeaea : 0xf0c48c,
        x,
        y - cap / 2,
        z,
      ),
    )
    if (salt) crust(x, y - cap, z, size * 0.49, d * 0.49, h)
  }
  // A few small crystals growing out of the rock, below the ledge and round the foot.
  function crust(x, y, z, w, d, h) {
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5 + dice() * 0.12) * 2 * PI,
        low = i % 2 ? h - 0.9 : h * (0.25 + 0.3 * dice())
      for (const k of [0, 1]) {
        const r = (0.75 + 0.4 * dice()) * (k ? 0.6 : 1),
          a = turn + k * 0.09
        // Follows the squared outline of the column.
        const out = min(1 / max(abs(cos(a)), 0.01), 1 / max(abs(sin(a)), 0.01))
        const shard = gem(
          [0x9a78c4, 0x7fd3d6][(i + k) % 2],
          x + cos(a) * w * out,
          y - low,
          z + sin(a) * d * out,
          r,
        )
        shard.scale.x = shard.scale.z = 0.42
        shard.rotation.set(sin(a) * 0.9, 0, -cos(a) * 0.9)
      }
    }
  }
  function masonry(x, y, z, size, d, h, roof) {
    if (!roof) {
      of('stone', stone(0xbd7a55, x, y - h / 2 - 0.18, z, size - 0.32, h, d - 0.32))
      of(
        'stone',
        mesh(g, hip(size - 0.3, d - 0.3, size + 0.1, d + 0.1, 0.5), 0xa9644a, x, y - 0.6, z),
      )
      of('stone', stone(ivory, x, y - 0.18, z, size + 0.06, 0.36, d + 0.06))
      for (const k of [-1, 1])
        for (const l of [-1, 1])
          of(
            'stone',
            mesh(
              g,
              hip(1.3, 1.3, 0.8, 0.8, h),
              0xd29a6b,
              x + k * (size / 2 - 0.4),
              y - h / 2 - 0.4,
              z + l * (d / 2 - 0.4),
            ),
          )
      return
    }
    // Limewashed houses: soft walls, beam ends, arched shutters and a tiled edge.
    const wall = pick([0xf3d6a6, 0xeec394, 0xf6e2c0, 0xe9b48a]),
      trim = pick([teal, teal, 0x3f6f8f, 0xb8553f])
    of(
      'plaster',
      mesh(g, hip(size + 0.1, d + 0.1, size - 0.34, d - 0.34, h), wall, x, y - h / 2 - 0.18, z),
    )
    of('plaster', stone(0xf9e9c9, x, y - 0.17, z, size, 0.34, d))
    of('tiles', mesh(g, hip(size + 0.7, d + 0.7, size - 0.1, d - 0.1, 0.3), trim, x, y - 0.47, z))
    if (h < 3.4) return
    for (let i = 0; i < 4; i++) {
      const side = group(g, x, y, z)
      side.rotation.y = (i * PI) / 2
      const a = i % 2 ? d : size,
        b = (i % 2 ? size : d) / 2 - 0.12
      for (let u = -a / 2 + 1.1; u < a / 2 - 0.5; u += 1.55)
        of(
          'wood',
          mesh(
            side,
            new T.CylinderGeometry(0.12, 0.12, 0.8, 5).rotateX(PI / 2),
            umber,
            u,
            -0.98,
            b + 0.2,
          ),
        )
      for (let low = -4.1, floor = 0; low > -h + 0.6 && floor < 3; low -= 3.7, floor++)
        for (const k of a > 9 ? [-0.3, 0, 0.3] : [-0.22, 0.22]) {
          const u = k * a
          of('plaster', mesh(side, opening(1.62, 2.5, 0.16), 0xfaeccd, u, low - 0.12, b - 0.06))
          mesh(side, opening(1.2, 2.2, 0.2), indigoShade, u, low, b - 0.04)
          of('wood', box(side, trim, u, low + 0.62, b + 0.2, 1.24, 1.05, 0.07))
          box(side, 0xfaeccd, u, low + 0.62, b + 0.25, 0.06, 1.05, 0.05)
          of('wood', box(side, umber, u, low - 0.14, b + 0.2, 1.7, 0.14, 0.4))
        }
    }
  }
  function drawPad({ x, y, z, w: size, d, kind }, h, style) {
    if (kind === 'bridge') bridge(x, y, z, size, d, style === 'timber')
    else if (style === 'rock' || style === 'salt') pillar(x, y, z, size, d, h, style === 'salt')
    else masonry(x, y, z, size, d, h, style === 'roof')
  }
  function pad(x, z, y, size = 7, style = 'rock', d = size, collect = true) {
    const ground = height(x, z)
    y = max(y, ground + 0.32)
    const h = max(0.6, y - ground + 0.9)
    const isBridge = style === 'timber' || style === 'span'
    const p = {
      x,
      y,
      z,
      w: size,
      d,
      kind: isBridge ? 'bridge' : style === 'roof' ? 'house' : style,
    }
    platforms.push(p)
    const first = g.children.length
    drawPad(p, h, style)
    g.userData.linkSurface?.(p, first)
    if (collect) placeCoin(x, y, z)
    return p
  }
  function power(p, kind) {
    p.launch = kind === 'jump' ? 'Climb · Super Jump' : 'Cross · Super Dash'
    abilities.place(kind, p.x, p.y, p.z, p)
    const color = kind === 'jump' ? 0x55b4e6 : 0xa678dc
    for (let r of [1.55, 1.94]) hoop(color, p.x, p.y + 0.05, p.z, r, 0.075).rotation.x = PI / 2
  }
  // Traverse over a lintel, or go through the opening between its piers.
  function solid(x, y, z, w, d, kind = 'house', bottom) {
    const p = { x, y, z, w, d, kind, bottom }
    platforms.push(p)
    return p
  }
  function arch(x, y, z, width, rot = 0, color = teal) {
    const u = cos(rot),
      v = sin(rot)
    for (const k of [-1, 1]) {
      solid(x + (k * u * width) / 2, y + 6.6, z - (k * v * width) / 2, 1.54, 1.95)
    }
    const n = Math.abs(u * v) < 0.001 ? 1 : Math.ceil(width / 1.15)
    for (let j = 0; j < n; j++) {
      const w = (width + 2.8) / n,
        t = (j + 0.5 - n / 2) * w
      const top = solid(
        x + u * t,
        y + 7.695,
        z - v * t,
        abs(u) * w + abs(v) * 2.5,
        abs(v) * w + abs(u) * 2.5,
        'bridge',
        y + 6.56,
      )
      top.arch = true
    }
    const a = group(g, x, y, z)
    a.rotation.y = rot
    const gap = width - 1.6,
      rise = min(2.3, gap * 0.34)
    of('plaster', mesh(a, gateway(width + 1.5, 7, gap, 4.2, rise, 1.8), 0xefc797, 0, 0, 0))
    of('stone', mesh(a, archivolt(gap - 0.08, 4.2, rise - 0.04, 0.7, 2.06), color, 0, 0, 0))
    of('stone', box(a, ivory, 0, 7.12, 0, width + 2.1, 0.3, 2.3))
    of('tiles', mesh(a, hip(width + 3, 2.9, width + 2.2, 2.2, 0.42), color, 0, 7.45, 0))
    for (const k of [-1, 1]) {
      of('stone', mesh(a, hip(2.3, 2.5, 1.7, 2, 0.9), 0xcf9468, (k * width) / 2, 0.45, 0))
      of('stone', box(a, ivory, (k * width) / 2, 4.2, 0, 1.75, 0.26, 2.1))
      mesh(
        a,
        turned(
          [
            [0, 1.5],
            [0.12, 1.1],
            [0.42, 0.75],
            [0.5, 0.4],
            [0.32, 0.1],
            [0.42, 0],
          ],
          14,
        ),
        gilt,
        (k * width) / 2,
        7.6,
        0,
      )
    }
  }
  function sail(x, y, z, h, rot, c) {
    const a = group(g, x, y, z)
    a.rotation.y = rot
    of(
      'wood',
      mesh(
        a,
        limb(
          [
            [0, 0, 0],
            [0.08, h * 0.5, 0],
            [-0.1, h, 0],
          ],
          [0.2, 0.16, 0.09],
          8,
          4,
        ),
        umber,
        0,
        0,
        0,
      ),
    )
    of(
      'wood',
      mesh(
        a,
        limb(
          [
            [-0.7, h * 0.99, 0],
            [1.4, h * 0.9, 0],
            [3.5, h * 0.7, 0],
          ],
          [0.06, 0.1, 0.05],
          6,
          5,
        ),
        umber,
        0,
        0,
        0,
      ),
    )
    // A lateen sail filled by the wind, with one pale stripe.
    const at = (u, v) => {
      const top = [-0.5 + u * 3.9, h * (0.98 - 0.27 * u * u - 0.02 * u), 0],
        foot = [0.12 + u * 1.9, h * (0.3 + 0.1 * u), 0]
      return [
        lerp(top[0], foot[0], v),
        lerp(top[1], foot[1], v),
        0.95 * sin(u * PI * 0.9) * sin(v * PI * 0.85) + 0.05,
      ]
    }
    const part = (from, to, color) =>
      mesh(
        a,
        drape(7, 3, (u, v) => at(u, lerp(from, to, v))),
        color,
        0,
        0,
        0,
      )
    part(0, 0.42, c)
    part(0.42, 0.62, ivory)
    part(0.62, 1, c)
  }
  function dome(x, y, z, r) {
    for (let i = 0; i < 4; i++) {
      const radius = r * Math.sqrt(1 - ((i + 0.5) / 4) ** 2)
      solid(x, y + (r * (i + 1)) / 4, z, 2 * radius, 2 * radius).radius = radius
    }
    const curve = [
      [0.02, 1.2],
      [0.12, 1.1],
      [0.34, 0.98],
      [0.62, 0.8],
      [0.86, 0.55],
      [0.99, 0.28],
      [0.98, 0.1],
      [0.93, 0],
    ]
    mesh(
      g,
      turned(
        curve.map(([a, b]) => [a * r, b * r]),
        24,
      ),
      teal,
      x,
      y,
      z,
    )
    for (let i = 0; i < 8; i++) {
      const rib = group(g, x, y, z)
      rib.rotation.y = (i * PI) / 4
      mesh(
        rib,
        limb(
          curve.slice(1, 7).map(([a, b]) => [a * r, b * r + 0.02, 0]),
          [0.03 * r, 0.045 * r],
          5,
          8,
        ),
        0x49b3a6,
        0,
        0,
        0,
      )
    }
    of('plaster', cyl(ivory, x, y + r * 0.05, z, r * 1.02, r * 1.05, r * 0.14, 24))
    mesh(
      g,
      turned(
        [
          [0, 1.5],
          [0.07, 1],
          [0.24, 0.72],
          [0.24, 0.5],
          [0.07, 0.32],
          [0.16, 0],
        ],
        10,
      ),
      gilt,
      x,
      y + r * 1.14,
      z,
    )
  }
  function line(name, points, style, fast = true) {
    const road = points.map(([x, z, y, w = 7, skin = style, d = w]) => pad(x, z, y, w, skin, d))
    if (fast) for (const p of road) p.fastLine = true
    if (name) practice(name, 'Chain the marked landings in either direction', road)
    return road
  }
  function arrow(p, q, c = gilt) {
    const a = group(g, p.x, p.y + 0.04, p.z)
    g.userData.attachPart?.(p, a)
    a.rotation.y = Math.atan2(p.x - q.x, p.z - q.z)
    chevron(a, c, 0, -min(p.w, p.d) * 0.31, 0.54, 1.42, 0.055, 0.38, 0.6)
  }
  // Damp stone steps that reach just below the surface let swimmers get
  // back onto the course without requiring a fresh launch from the rim.
  function jetty(x, z, end, steps = 3) {
    for (let j = 0; j < steps; j++) {
      const t = j / steps
      pad(lerp(x, end.x, t), lerp(z, end.z, t), lerp(5.29, end.y, t), 5.2, 'timber', 5.2, false)
    }
  }
  function wall(x, z, y, w, d) {
    const p = pad(x, z, y, w, 'masonry', d, false)
    for (const k of [-1, 1])
      for (let i = -3; i <= 3; i++) {
        stone(
          tileGlow,
          x + (w > d ? (i * w) / 7 : (k * w) / 2),
          y - 6.4,
          z + (w > d ? (k * d) / 2 : (i * d) / 7),
          w > d ? w / 7 - 0.28 : 0.15,
          0.44,
          w > d ? 0.15 : d / 7 - 0.28,
        )
      }
    return p
  }
  return {
    g,
    box,
    chevron,
    mesh,
    group,
    height,
    platforms,
    practice,
    stations,
    rand,
    stone,
    cyl,
    gem,
    hoop,
    pad,
    power,
    solid,
    arch,
    sail,
    dome,
    pillar,
    line,
    arrow,
    jetty,
    wall,
    placeCoin,
  }
}
