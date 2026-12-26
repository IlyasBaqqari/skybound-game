import { courses } from './speedways.js'
import { footbridges } from './valley.js'
import * as T from 'three'
import { matter } from '../../core/art.js'
import { crag, drape, gateway, limb } from '../../core/shapes.js'

const of = (kind, o) => {
  o.userData.matter = matter[kind]
  return o
}

export function createRoads({
  platforms,
  geometry,
  blocks,
  cream,
  wood,
  plank,
  region,
  collections,
  surface,
  decks,
  practice,
}) {
  const { box, orange, mesh, group, rock } = geometry
  const { areas, trails } = collections
  const { height } = surface
  const { collectible } = decks

  function roadBridge(x, z, y, w) {
    // The thin span can be swum under.
    platforms.push({ x, z, y, w, d: 8, kind: 'bridge', road: true })
    of('stone', box(blocks, 0xb9ab93, x, y - 0.34, z, w, 0.68, 7.9))
    for (let u = -w / 2 + 2; u < w / 2; u += 6)
      box(blocks, cream, x + u, y + 0.02, z, 3, 0.04, 0.18)
    for (const k of [-1, 1]) {
      of('stone', box(blocks, 0xdccba8, x, y - 0.22, z + k * 3.78, w, 0.68, 0.5))
      for (let u = -w / 2 + 2; u < w / 2; u += 8) {
        of('stone', box(blocks, 0xcdbb98, x + u, y + 0.5, z + k * 3.78, 0.5, 0.9, 0.5))
        of('stone', box(blocks, 0xe9dcc0, x + u, y + 0.98, z + k * 3.78, 0.62, 0.14, 0.62))
      }
      of('wood', box(blocks, wood, x, y + 0.7, z + k * 3.78, w, 0.16, 0.14))
      // Low arches carry the deck from pier to pier.
      for (let u = -w / 2; u < w / 2 - 1; u += 20) {
        const long = Math.min(20, w / 2 - u)
        if (long > 5)
          of(
            'stone',
            mesh(
              blocks,
              gateway(long, 2.9, long - 2.2, 0, 2.3, 0.7),
              0xc6b595,
              x + u + long / 2,
              y - 3.3,
              z + k * 3.2,
            ),
          )
      }
      for (let u = -w / 2 + 10; u < w / 2; u += 20) {
        of(
          'stone',
          mesh(
            blocks,
            crag(1.7, 18, 2.1, { rough: 0.1, spread: 0.02 }),
            0xb0a189,
            x + u,
            y - 10.4,
            z + k * 2.75,
          ),
        )
        of('stone', box(blocks, 0xdccba8, x + u, y - 1.2, z + k * 2.75, 2.3, 0.5, 2.6))
      }
    }
  }

  function smallSpans() {
    for (const [x, z, w, d, y] of footbridges) {
      const span = Math.max(w, d),
        width = Math.min(w, d)
      platforms.push({ x, z, w, d, y, kind: 'bridge', road: true })
      const g = group(blocks, x, y, z)
      if (w < d) g.rotation.y = Math.PI / 2
      for (let i = 0; i < span; i++)
        box(g, i % 2 ? wood : plank, i + 0.5 - span / 2, -0.14, 0, 0.97, 0.28, width)
      for (const k of [-1, 1]) {
        const edge = k * (width / 2 - 0.3)
        const beam = of(
          'wood',
          mesh(g, new T.CylinderGeometry(0.3, 0.3, span, 9), wood, 0, -0.56, edge),
        )
        beam.rotation.z = Math.PI / 2
        // Rope rail, slack between its posts.
        const posts = Math.max(1, Math.round(span / 5))
        for (let i = 0; i <= posts; i++) {
          const u = (i / posts - 0.5) * (span - 0.5)
          of('wood', mesh(g, new T.CylinderGeometry(0.09, 0.12, 1.3, 8), wood, u, 0.5, edge))
          if (i === posts) continue
          const step = (span - 0.5) / posts
          for (const h of [1.02, 0.6])
            mesh(
              g,
              limb(
                [
                  [u, h, edge],
                  [u + step / 2, h - 0.2, edge],
                  [u + step, h, edge],
                ],
                [0.04, 0.04],
                5,
                6,
              ),
              0xd9bd8c,
              0,
              0,
              0,
            )
        }
        for (const a of [-1, 1]) {
          of(
            'wood',
            mesh(
              g,
              new T.CylinderGeometry(0.26, 0.34, 11, 9),
              wood,
              a * (span / 2 - 2),
              -5.8,
              edge,
            ),
          )
        }
      }
    }
  }

  function speedways() {
    for (const [index, { name, kind, points }] of courses.entries()) {
      region.area = index < 3 ? areas[13] : trails
      const path = []
      for (const [i, { x, y, z }] of points.entries()) {
        const end = !i || i === points.length - 1
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(i + 1, points.length - 1)]
        const across = Math.abs(b.x - a.x) > Math.abs(b.z - a.z)
        // Give longer crossings and uphill launches more run-up.
        const span = Math.max(Math.hypot(x - a.x, z - a.z), Math.hypot(b.x - x, b.z - z))
        const length = end ? 12 : Math.min(12.5, span * 0.62 + Math.max(0, b.y - y) * 0.6)
        const width = end ? 10 : Math.abs(b.x - a.x) > 9 && Math.abs(b.z - a.z) > 9 ? 9 : 8
        const w = across ? length : width,
          d = across ? width : length
        const p = { x, z, y, w, d, fastLine: true, kind: kind === 'isle' ? 'rock' : 'bridge' }
        platforms.push(p)
        path.push(p)
        const g = group(blocks, x, y, z)
        if (!across) g.rotation.y = Math.PI / 2
        const drop = Math.max(3, y - height(x, z) + 2)
        if (kind === 'pier' || kind === 'log') {
          const logs = kind === 'log'
          const count = logs ? Math.ceil(length / 0.91) : 19
          for (let j = 0; j < count; j++) {
            const u = ((j + 0.5) * length) / count - length * 0.5
            if (logs) {
              mesh(
                g,
                new T.CylinderGeometry(length / count / 2, length / count / 2, width, 10),
                j % 2 ? wood : plank,
                u,
                -0.46,
                0,
              ).rotation.x = Math.PI / 2
            } else
              box(g, j % 2 ? 0xb76437 : 0xd48e51, u, -0.18, 0, length / count - 0.02, 0.36, width)
          }
          for (const k of [-1, 1]) {
            box(g, wood, 0, -0.72, k * (width / 2 - 0.6), length, 0.65, 0.55)
            for (const side of [-1, 1]) {
              const u = side * (length / 2 - 1),
                v = k * (width / 2 - 0.6)
              of(
                'wood',
                mesh(
                  g,
                  new T.CylinderGeometry(0.25, 0.32, drop - 0.44, 9),
                  wood,
                  u,
                  -drop / 2 - 0.22,
                  v,
                ),
              )
              mesh(g, new T.CylinderGeometry(0.31, 0.31, 0.26, 9), 0xd9bd8c, u, -0.9, v)
            }
          }
          if (!logs && i % 3 === 1) {
            of(
              'wood',
              mesh(
                g,
                limb(
                  [
                    [0, -0.4, 0],
                    [0, 1.8, 0.03],
                    [0, 4, 0],
                  ],
                  [0.1, 0.08, 0.06],
                  7,
                  3,
                ),
                wood,
                0,
                0,
                width * 0.5,
              ),
            )
            mesh(
              g,
              drape(6, 2, (u, v) => [
                0.16 * Math.sin(u * 6) * u,
                3.8 - v * 1.3 + (v - 0.5) * u * 0.9,
                -u * 2.2,
              ]),
              index === 0 ? orange : 0x4fb3a4,
              0,
              0,
              width * 0.5,
            )
          }
        } else if (kind === 'arch') {
          // Masonry piers with a vaulted opening beneath the running surface.
          box(g, 0xccb989, 0, -0.32, 0, length, 0.64, width)
          for (const side of [-1, 1]) {
            const offset = side * (length / 2 - 1.1)
            platforms.push({
              x: x + (across ? offset : 0),
              z: z + (across ? 0 : offset),
              y: y - 0.55,
              w: across ? 2.2 : width - 0.7,
              d: across ? width - 0.7 : 2.2,
              kind: 'masonry',
            })
          }
          const tall = drop + 0.4,
            rise = Math.min(2.4, tall * 0.5)
          of(
            'stone',
            mesh(
              g,
              gateway(length - 0.1, tall, length - 4.4, tall - rise - 0.4, rise, width - 0.7),
              0xb8a486,
              0,
              -0.6 - tall,
              0,
            ),
          )
          of('stone', box(g, 0xe3d3b0, 0, -0.6, 0, length + 0.2, 0.2, width + 0.2))
        } else {
          const r = length * 0.52
          of(
            'stone',
            mesh(
              g,
              crag(length * 0.96, drop, width * 0.96, {
                seed: x,
                rough: 0.5,
                spread: 0.14,
                step: 1.6,
              }),
              0x86827c,
              0,
              -drop / 2 - 0.3,
              0,
            ),
          )
          of(
            i % 3 === 1 ? 'stone' : 'turf',
            mesh(
              g,
              crag(length, 0.5, width, { seed: z, rough: 0.26, lip: 0.2 }),
              i % 3 === 1 ? 0xc4b69b : 0x9db552,
              0,
              -0.25,
              0,
            ),
          )
          for (let j = 0; j < 4; j++)
            rock(
              g,
              0x888677,
              Math.sin(i + j) * r,
              -1.4,
              Math.cos(i + j) * width * 0.46,
              1.7,
              1.25,
              1.56,
            )
        }
        for (const k of [-1, 1])
          box(g, orange, k * (length / 2 - 1.2), 0.03, 0, 0.22, 0.05, width * 0.63)
        if (region.area !== trails || !end) collectible(x, y, z)
      }
      practice(name, 'Sprint · Jump at the orange stripe', path)
    }
  }
  return { roadBridge, smallSpans, speedways }
}
