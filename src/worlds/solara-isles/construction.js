import * as T from 'three'
const { sin, PI, hypot, min, max } = Math
const { lerp } = T.MathUtils
import { isleSites } from './terrain.js'
import { of, randomFrom } from '../../core/art.js'
import { arch, bead, crag, drape, hip, hull, limb, turned } from '../../core/shapes.js'
import { navy, teal, wood, sand, foam, hot, basalt, hue, wash } from './palette.js'

const boards = [0xc79763, 0xb9875a, 0xd3a673, 0xae7b50]

export function createIslandKit({
  blocks: g,
  box,
  chevron,
  rock,
  group,
  mesh,
  platforms,
  practice,
  abilities,
  height,
  rand,
  slice,
}) {
  // Decoration has its own dice, so it never moves a landing. A new world starts them again.
  const dice = randomFrom(97)
  const pick = (list) => list[Math.floor(dice() * list.length)]
  const routes = [],
    counts = isleSites.map(() => 0)
  const beam = (c, x, y, z, w, h, d) => box(g, c, x, y, z, w, h, d)
  const cyl = (c, x, y, z, r, R, h, n = 14) =>
    mesh(g, new T.CylinderGeometry(r, R, h, n), c, x, y, z)
  function solid(x, y, z, w, d, kind = 'bridge') {
    const p = { x, y, z, w, d, kind }
    platforms.push(p)
    return p
  }
  function token(i, p) {
    slice(i, p.x, p.y, p.z)
    counts[i]++
  }
  function power(p, kind) {
    p.launch = kind === 'jump' ? 'Super Jump' : 'Super Dash'
    abilities.place(kind, p.x, p.y, p.z, p)
    for (const s of [-1, 1])
      beam(
        kind === 'jump' ? 0x4d9fe0 : 0xa678dc,
        p.x + s * p.w * 0.41,
        p.y + 0.065,
        p.z,
        0.32,
        0.06,
        p.d * 0.83,
      )
  }
  function sign(x, y, z, c) {
    of(
      'wood',
      mesh(
        g,
        limb(
          [
            [0, 0, 0],
            [0.04, 2.3, 0],
            [0, 4.7, 0],
          ],
          [0.13, 0.1, 0.08],
          7,
          3,
        ),
        wood,
        x,
        y,
        z,
      ),
    )
    // A swallow-tailed pennant.
    const strip = (from, to, tone) =>
      mesh(
        g,
        drape(6, 1, (u, v) => {
          const t = lerp(from, to, v),
            long = 2.7 - 0.8 * (1 - Math.abs(t * 2 - 1))
          return [0.08 + u * long, 4.5 - t * 1.35 + 0.1 * sin(u * 3), 0.16 * sin(u * 5)]
        }),
        tone,
        x,
        y,
        z,
      )
    strip(0, 0.34, c)
    strip(0.34, 0.66, foam)
    strip(0.66, 1, c)
  }
  function post(c, x, z, y, b, w = 0.44) {
    if (y > b) of('wood', cyl(c, x, (y + b) / 2, z, w * 0.46, w * 0.56, y - b, 9))
  }
  function tie(a, b, c, r = 0.06) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      m = p.clone().lerp(q, 0.5)
    const o = cyl(c, m.x, m.y, m.z, r, r, p.distanceTo(q), 6)
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p.sub(q).normalize())
  }
  function bunting(x, y, z, u, v, w) {
    post(wood, x, z, y + 0.16, height(x, z) - 0.4, 0.23)
    post(wood, u, w, v + 0.16, height(u, w) - 0.4, 0.23)
    const n = Math.ceil(hypot(x - u, w - z) / 2.3)
    const point = (t) => [lerp(x, u, t), lerp(y, v, t) - sin(PI * t) * 1.8, lerp(z, w, t)]
    for (let i = 0; i < n; i++) {
      const a = point(i / n),
        b = point((i + 1) / n)
      tie(a, b, navy, 0.034)
      const m = point((i + 0.5) / n)
      const f = mesh(
        g,
        drape(2, 2, (u, v) => [
          (u - 0.5) * 1.25 * (1 - v * 0.96),
          -v * 1.15,
          0.22 * v * v + 0.08 * sin(u * 6),
        ]),
        hue(i),
        m[0],
        m[1],
        m[2],
      )
      f.rotation.y = Math.atan2(z - w, u - x)
    }
  }
  function puff(parent, c, x, y, z, w, h) {
    of('leaf', mesh(parent, bead(), c, x, y, z)).scale.set(w, h, w)
  }
  function house(p, i) {
    const { x, y, z, w, d } = p,
      wall = wash(i),
      accent = pick([teal, hue(i + 3), 0x4c7f93, hot]),
      floor = height(x, z) - 3,
      h = y - floor
    p.kind = 'house'
    of('plaster', beam(wall, x, y - h / 2 - 0.18, z, w - 0.1, h - 0.36, d - 0.1))
    of('plaster', beam(foam, x, y - 0.17, z, w + 0.1, 0.34, d + 0.1))
    of('stone', beam(0xe9d3ad, x, y + 0.012, z, w - 0.5, 0.05, d - 0.5))
    of(
      'tiles',
      mesh(g, hip(w + 0.95, d + 0.95, w - 0.05, d - 0.05, 0.42), 0xc4694c, x, y - 0.55, z),
    )
    const floors = min(4, max(1, Math.floor((h - 1.4) / 3.4)))
    for (let k = 0; k < 4; k++) {
      const side = group(g, x, y, z)
      side.rotation.y = (k * PI) / 2
      const a = k % 2 ? d : w,
        out = (k % 2 ? w : d) / 2 - 0.08
      for (const s of [-1, 1])
        of('plaster', box(side, foam, s * (a / 2 - 0.2), -h / 2 - 0.4, out, 0.44, h - 0.8, 0.14))
      for (let j = 0; j < floors; j++) {
        const low = -3.1 - j * 3.42
        for (const s of [-1, 1]) {
          const u = s * a * 0.27,
            ground = k === 0 && j === floors - 1 && s === 1
          of('plaster', mesh(side, arch(1.62, 2.2, 0.14), foam, u, low - 0.1, out - 0.02))
          mesh(side, arch(1.24, 1.96, 0.18), 0x2c5566, u, low, out)
          if (ground) continue
          box(side, foam, u, low + 0.9, out + 0.19, 0.07, 1.75, 0.05)
          box(side, foam, u, low + 1.02, out + 0.19, 1.2, 0.07, 0.05)
          for (const q of [-1, 1])
            of(
              'wood',
              box(side, accent, u + q * 0.98, low + 0.86, out + 0.12, 0.56, 1.8, 0.08),
            ).rotation.y = -q * 0.12
          if ((i + k + j) % 2) {
            of('wood', box(side, wood, u, low - 0.02, out + 0.36, 1.5, 0.28, 0.4))
            for (const q of [-1, 0, 1])
              puff(side, q ? hue(i + q) : 0x7da552, u + q * 0.46, low + 0.26, out + 0.4, 0.34, 0.24)
          } else {
            // A small balcony with an iron rail.
            of('stone', box(side, foam, u, low - 0.12, out + 0.42, 1.95, 0.16, 0.85))
            box(side, navy, u, low + 0.66, out + 0.8, 1.9, 0.06, 0.06)
            for (let q = -3; q <= 3; q++)
              box(side, navy, u + q * 0.31, low + 0.3, out + 0.8, 0.035, 0.72, 0.035)
          }
        }
      }
    }
    if (i % 3 === 0) {
      const u = x + w * 0.33,
        v = z - d * 0.34
      of(
        'paint',
        mesh(
          g,
          turned(
            [
              [0.5, 1.25],
              [0.72, 1.25],
              [0.6, 1.02],
              [0.95, 0.6],
              [0.8, 0.16],
              [0.55, 0],
            ],
            14,
          ),
          0xc4694c,
          u,
          y,
          v,
        ),
      )
      puff(g, 0x6f9c50, u, y + 1.75, v, 0.95, 0.75)
      puff(g, hue(i + 1), u + 0.4, y + 2.05, v + 0.3, 0.4, 0.34)
    }
  }
  function stoneDeck(p, bed, style, c) {
    const { x, y, z, w } = p
    p.kind = 'rock'
    const h = max(1, y - bed + 2.3),
      [body, crust] = {
        cliff: [basalt, 0x8c6a63],
        temple: [0xc98d63, sand],
      }[style] || [0xb98573, 0xf0bd97]
    const n = max(1, min(4, Math.round(h / 9)))
    for (let j = 0; j < n; j++)
      of(
        'stone',
        mesh(
          g,
          crag(w * (0.93 + 0.05 * (j % 2)), h / n + 0.4, w * (0.95 - 0.04 * (j % 2)), {
            seed: x + j * 2,
            rough: 0.36,
            spread: 0.025,
            step: 4.5,
          }),
          body,
          x,
          y - 0.5 - (j + 0.5) * (h / n),
          z,
        ),
      )
    of('stone', mesh(g, crag(w, 0.74, w, { seed: z, rough: 0.14 }), crust, x, y - 0.37, z))
    of(
      'stone',
      mesh(
        g,
        crag(w * 0.72, 0.1, w * 0.72, { seed: x, rough: 0.12, lip: 0.05 }),
        c,
        x,
        y - 0.026,
        z,
      ),
    )
    return p
  }
  function piles(x, y, z, w, style) {
    if ((style === 'raft' || style === 'barge' || style === 'drum') && y > 6.65) {
      for (const k of [-1, 1])
        for (const j of [-1, 1]) {
          const u = x + k * w * 0.31,
            v = z + j * w * 0.31
          post(style === 'drum' ? navy : wood, u, v, y - 0.74, height(u, v) - 0.68, 0.65)
        }
    }
  }
  function pier(x, y, z, w, style, c) {
    if (style !== 'gallery')
      for (const k of [-1, 1])
        for (const s of [-1, 1]) {
          const u = x + k * w * 0.38,
            v = z + s * w * 0.38
          post(wood, u, v, y - 0.19, height(u, v) - 1, 0.6)
          cyl(c, u, y - 0.72, v, 0.36, 0.36, 0.34, 9)
        }
    for (const k of [-1, 1]) {
      const joist = of('wood', cyl(wood, x, y - 0.52, z + k * w * 0.32, 0.22, 0.22, w + 0.2, 8))
      joist.rotation.z = PI / 2
    }
  }
  function planks(x, y, z, w, style, i, c) {
    if (style === 'drum') {
      of('wood', cyl(boards[i % 2], x, y - 0.09, z, w * 0.54, w * 0.54, 0.18, 26))
      return
    }
    const n = max(3, Math.round(w / 1.05))
    for (let k = 0; k < n; k++)
      beam(
        pick(boards),
        x + ((k + 0.5) / n - 0.5) * w,
        y - 0.13 - dice() * 0.02,
        z,
        w / n - 0.06,
        0.26,
        w + (dice() - 0.5) * 0.24,
      )
    for (const k of [-1, 1])
      of('wood', beam(c, x, y - 0.1, z + k * (w / 2 - 0.2), w + 0.08, 0.24, 0.32))
  }
  function floatingDeck(x, y, z, w, style, i, c) {
    if (style === 'raft') {
      // Lashed logs, ends showing.
      const n = Math.round(w / 0.95)
      for (let k = 0; k < n; k++) {
        const log = of(
          'wood',
          cyl(
            k % 2 ? wood : 0x7b4f38,
            x,
            y - 0.72,
            z + ((k + 0.5) / n - 0.5) * w,
            0.44,
            0.47,
            w + 0.5 + dice() * 0.5,
            9,
          ),
        )
        log.rotation.z = PI / 2
      }
    } else if (style === 'barge') {
      const o = of('wood', mesh(g, hull(w + 1.1, 1.9, w + 5), i % 2 ? navy : c, x, y - 0.24, z))
      const rail = of('wood', mesh(g, hull(w + 1.4, 0.26, w + 5.3), foam, x, y - 0.2, z))
      o.rotation.y = rail.rotation.y = (i % 2) * PI
    } else if (style === 'drum') {
      mesh(
        g,
        turned(
          [
            [0.53, -0.16],
            [0.57, -0.3],
            [0.57, -0.7],
            [0.52, -0.86],
            [0.56, -1.2],
            [0.5, -1.7],
            [0.3, -1.95],
            [0, -1.95],
          ].map(([r, h]) => [r * w, h]),
          26,
        ),
        c,
        x,
        y,
        z,
      )
      mesh(g, new T.TorusGeometry(w * 0.555, 0.13, 8, 26).rotateX(PI / 2), foam, x, y - 0.78, z)
    } else {
      pier(x, y, z, w, style, c)
    }
  }
  function deck(x, y, z, size, style, i = 0, c = teal) {
    const first = g.children.length
    const p = buildDeck(x, y, z, size, style, i, c)
    g.userData.linkSurface?.(p, first)
    return p
  }
  function buildDeck(x, y, z, size, style, i, c) {
    const p = solid(x, y, z, size, size)
    const bed = height(x, z),
      w = size
    if (style === 'house') {
      house(p, i)
      return p
    }
    if (style === 'cliff' || style === 'coral' || style === 'temple') {
      return stoneDeck(p, bed, style, c)
    }
    piles(x, y, z, w, style)
    floatingDeck(x, y, z, w, style, i, c)
    planks(x, y, z, w, style, i, c)
    return p
  }
  function arrow(p, q, c) {
    const a = group(g, p.x, p.y + 0.04, p.z)
    g.userData.attachPart?.(p, a)
    a.rotation.y = Math.atan2(p.x - q.x, p.z - q.z)
    chevron(a, c, 0, -1.45, 0.5, 1.28, 0.05, 0.34, 0.58)
  }
  function station(p, n) {
    p.station = n
    for (const s of [-1, 1]) {
      const x = p.x + s * 3.16
      beam(navy, x, p.y + 0.86, p.z, 0.44, 1.72, 0.44)
      mesh(g, new T.OctahedronGeometry(0.65), 0x7fe0c4, x, p.y + 2.4, p.z).scale.y = 1.77
    }
  }
  function shade(x, y, z, c) {
    post(wood, x, z, y + 4.9, y, 0.2)
    // A canvas parasol with a scalloped valance.
    for (let j = 0; j < 10; j++)
      mesh(
        g,
        drape(3, 4, (u, v) => {
          const a = ((j + u) * PI) / 5,
            hem = max(0, v - 0.8) * 5,
            r = min(1, v / 0.8) * 3.8 * (1 - 0.035 * sin(u * PI))
          return [
            r * Math.cos(a),
            5 - 1.35 * min(1, v / 0.8) ** 1.35 - hem * (0.3 + 0.16 * sin(u * PI)),
            r * sin(a),
          ]
        }),
        j % 2 ? c : foam,
        x,
        y,
        z,
      )
    mesh(
      g,
      turned(
        [
          [0, 0.42],
          [0.13, 0.26],
          [0.16, 0.1],
          [0.08, 0],
        ],
        10,
      ),
      wood,
      x,
      y + 4.95,
      z,
    )
  }
  function ship(x, y, z, scale) {
    const ship = group(g, x, y, z)
    ship.scale.setScalar(scale)
    of(
      'wood',
      mesh(ship, hull(8.2, 4.4, 25, { bow: 0.3, stern: 0.86, sheer: 0.3 }), wood, 0, 1.83, 1.4),
    )
    of(
      'wood',
      mesh(ship, hull(8.5, 0.9, 25.4, { bow: 0.3, stern: 0.86, sheer: 1.3 }), hot, 0, 1.72, 1.4),
    )
    for (let j = 0; j < 7; j++) beamOn(ship, pick(boards), (j - 3) * 1.03, 1.77, 0, 0.98, 0.14, 17)
    of('wood', box(ship, wood, 0, 2.5, -9.6, 6.4, 2.6, 2.6))
    of('wood', box(ship, foam, 0, 3.85, -9.6, 6.8, 0.24, 3))
    of(
      'wood',
      mesh(
        ship,
        limb(
          [
            [0, 1.6, 0],
            [0, 9, 0],
            [0, 16.4, 0.2],
          ],
          [0.42, 0.34, 0.18],
          9,
          4,
        ),
        wood,
        0,
        0,
        0,
      ),
    )
    of(
      'wood',
      mesh(
        ship,
        limb(
          [
            [0, 2.2, 12.4],
            [0, 4.4, 17.6],
          ],
          [0.28, 0.12],
          7,
          2,
        ),
        wood,
        0,
        0,
        0,
      ),
    )
    for (let j = 0; j < 2; j++) {
      const top = 9.4 + 5.6 * j,
        wide = 11 - j * 2.6,
        yard = of(
          'wood',
          mesh(ship, new T.CylinderGeometry(0.17, 0.17, wide + 0.8, 8), wood, 0, top, 0.3),
        )
      yard.rotation.z = PI / 2
      const cloth = (from, to, tone) =>
        mesh(
          ship,
          drape(4, 5, (u, v) => {
            const t = lerp(from, to, u)
            return [
              (t - 0.5) * wide * (1 + 0.1 * v),
              top - v * 4.7 + 0.4 * v * sin(t * PI),
              0.35 + 1.7 * sin(v * PI * 0.86) * (0.35 + 0.65 * sin(t * PI)),
            ]
          }),
          tone,
          0,
          0,
          0,
        )
      cloth(0, 0.3, j ? hot : foam)
      cloth(0.3, 0.7, j ? foam : hot)
      cloth(0.7, 1, j ? hot : foam)
    }
    solid(x, y + 1.83 * scale, z, 7.2 * scale, 17 * scale)
  }
  function beamOn(parent, c, x, y, z, w, h, d) {
    of('wood', box(parent, c, x, y, z, w, h, d))
  }

  function finish() {
    counts.forEach((n, i) => {
      if (i !== 22 && n !== isleSites[i][4])
        throw Error('Slice total ' + isleSites[i][0] + ': ' + n)
    })
    return routes
  }
  return {
    g,
    box,
    rock,
    group,
    mesh,
    platforms,
    practice,
    height,
    rand,
    routes,
    beam,
    cyl,
    solid,
    token,
    power,
    sign,
    post,
    tie,
    bunting,
    deck,
    arrow,
    station,
    shade,
    ship,
    finish,
  }
}
