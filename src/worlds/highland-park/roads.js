import { courses } from './speedways.js'
import { footbridges } from './valley.js'
import * as T from 'three'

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
  const { box, navy, orange, mesh, group, mint, rock } = geometry
  const { areas, trails } = collections
  const { height } = surface
  const { collectible } = decks

  function roadBridge(x, z, y, w) {
    // The thin span can be swum under.
    platforms.push({ x, z, y, w, d: 8, kind: 'bridge', road: true })
    box(blocks, 0x667280, x, y - 0.34, z, w, 0.68, 8)
    for (let u = -w / 2 + 2; u < w / 2; u += 6)
      box(blocks, cream, x + u, y + 0.02, z, 3, 0.04, 0.18)
    for (const k of [-1, 1]) {
      box(blocks, 0xe5ce9f, x, y - 0.3, z + k * 3.78, w, 0.84, 0.44)
      for (let u = -w / 2 + 2; u < w / 2; u += 8) {
        box(blocks, navy, x + u, y + 0.44, z + k * 3.78, 0.24, 1, 0.24)
        box(blocks, orange, x + u, y + 0.84, z + k * 3.78, 0.27, 0.22, 0.27)
      }
      box(blocks, wood, x, y + 0.7, z + k * 3.78, w, 0.14, 0.14)
      for (let u = -w / 2 + 10; u < w / 2; u += 20) {
        mesh(
          blocks,
          new T.CylinderGeometry(0.71, 1.1, 20, 8),
          0x908885,
          x + u,
          y - 10,
          z + k * 2.75,
        )
        box(blocks, 0x494a50, x + u, y - 1, z + k * 2.75, 2, 1, 2.5)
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
        box(g, wood, 0, -0.6, edge, span, 1, 0.46)
        box(g, plank, 0, 0.84, edge, span, 0.15, 0.18)
        for (const a of [-1, 1]) {
          box(g, wood, a * (span / 2 - 2), -5, edge, 0.61, 12, 0.61)
          box(g, cream, a * (span / 2 - 2), 1.1, edge, 0.7, 0.2, 0.7)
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
              box(g, wood, u, -drop / 2 - 0.22, v, 0.55, drop - 0.44, 0.55)
              box(g, cream, u, -0.5, v, 0.59, 0.19, 0.59)
            }
          }
          if (!logs && i % 3 === 1) {
            box(g, navy, 0, 1.6, width * 0.5, 0.15, 4, 0.15)
            box(g, index === 0 ? orange : mint, 0, 2.7, width * 0.5 - 1, 0.08, 1.3, 2)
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
            box(g, 0x998979, offset, -drop / 2 - 0.55, 0, 2.2, drop, width - 0.7)
            for (let j = 0; j < 3; j++)
              box(
                g,
                j % 2 ? 0xb4a28a : 0xafa18c,
                side * (length / 2 - 1.6 - 0.36 * j),
                -2.75 + 0.79 * j,
                0,
                2.8,
                0.83,
                width - 0.46,
              )
            for (let j = 4; j < drop; j += 3)
              box(g, 0xc0b094, side * (length / 2 - 1.1), -j, 0, 2.34, 0.22, width - 0.45)
          }
        } else {
          const r = length * 0.52
          mesh(
            g,
            new T.CylinderGeometry(r, r + 3, drop, 9),
            0x6e757b,
            0,
            -drop / 2 - 0.29,
            0,
          ).scale.z = width / length
          mesh(
            g,
            new T.CylinderGeometry(r, r + 0.13, 0.38, 9),
            i % 3 === 1 ? 0xb7a991 : 0x94bb49,
            0,
            -0.19,
            0,
          ).scale.z = width / length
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
