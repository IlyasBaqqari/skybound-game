import { matter } from '../../core/art.js'
import { crag } from '../../core/shapes.js'
import * as T from 'three'
const { cos, sin, PI, hypot, abs, max } = Math
const { lerp } = T.MathUtils
import { paths, byPath, riftSites } from './terrain.js'

export function shortcuts(kit) {
  const { height, pad, power, line } = kit
  // Six shortcuts that span ravines between districts.
  const crossings = [
    ['Rift Runner', -157, 12, 1, 0],
    ['Sunken Way', -13, -165, 0, 1],
    ['West Weir', -153, -190, 1, 0],
    ['Ribbon Pass', 155, 7, 1, 0],
    ['The Narrows', 19, 172, 0, 1],
    ['East Weir', 163, -225, 1, 0],
  ]
  for (const [name, x, z, ux, uz] of crossings) {
    const pts = []
    for (let i = -3; i <= 3; i++) {
      const v = sin(i * 1.13) * 5
      const u = x + i * 14 * ux + v * uz,
        w = z + i * 14 * uz + v * ux
      pts.push([u, w, height(u, w)])
    }
    // Grade from both banks, allowing for the occasional high bank in the middle.
    const ys = pts.map(([, , y], i) =>
      max(y + 1.2, lerp(pts[0][2], pts[6][2], i / 6) + 1.4 + 3 * sin((i * PI) / 6)),
    )
    const path = line(
      name,
      pts.map(([x, z], i) => [x, z, max(...ys.map((v, j) => v - abs(i - j) * 1.5)), 8.8, 'span']),
      'span',
    )
    for (const side of [-1, 1]) {
      const p = path[side === 1 ? 6 : 0]
      const rise = p.y - height(p.x, p.z)
      if (rise < 2.7) continue
      const x = p.x + ux * side * 8,
        z = p.z + uz * side * 8,
        h = height(x, z)
      const step = pad(x, z, max(5.38, h + 1.1), 6, 'timber', 6, false)
      if (p.y - step.y > 2.6) power(step, 'jump')
    }
  }
}

export function bridges(kit) {
  const { height, platforms, pad } = kit
  // Bridges only on the narrow cuts. Wide pools are for swimming or flight.
  for (const path of paths) {
    let start = null
    for (const p of path) {
      if (height(p.x, p.z) < 5.8) {
        start ??= p
        continue
      }
      if (!start) continue
      const len = hypot(start.x - p.x, start.z - p.z)
      if (len > 4 && len < 29) {
        const x = (start.x + p.x) / 2,
          z = (start.z + p.z) / 2
        if (!platforms.some((q) => hypot(q.x - x, q.z - z) < 14)) {
          const n = Math.ceil(len / 4)
          for (let j = 0; j <= n; j++)
            pad(lerp(start.x, p.x, j / n), lerp(start.z, p.z, j / n), 6.35, 5, 'timber', 5, false)
        }
      }
      start = null
    }
  }
}

export function outskirts(kit) {
  const { g, mesh, height, platforms, rand, pad } = kit
  // Mesa silhouettes on the horizon and warm sandstone stacks on the outskirts.
  for (let i = 0; i < 96; i++) {
    const a = i * 2.4,
      r = 490 + rand() * 105,
      x = r * cos(a),
      z = r * sin(a)
    const h = 55 + rand() * 140,
      b = 25 + rand() * 52
    // Tall buttes, banded and worn, with rubble slopes at the foot.
    const butte = (w, tall, y, c, spread) => {
      const o = mesh(
        g,
        crag(w, tall, w * 0.86, { rough: w * 0.05, spread, lip: 2, seed: i + y, step: 24 }),
        c,
        x,
        y,
        z,
      )
      o.rotation.y = a
      o.userData.matter = matter.stone
    }
    butte(b * 1.5, 40 + h * 0.36, h * 0.18 - 20, 0xa9584a, 0.34)
    butte(b * 1.22, h * 0.3, h * 0.5, 0xc4704f, 0.04)
    butte(b * 1.1, h * 0.26, h * 0.76, 0xb35c48, 0.02)
    butte(b * 1.16, h * 0.13, h * 0.94, 0xd98d60, 0)
  }
  for (let i = 0; i < 205; i++) {
    const x = rand() * 636 - 318,
      z = rand() * 636 - 318,
      y = height(x, z)
    if (
      y < 18 ||
      hypot(x, z) < 120 ||
      byPath(x, z) ||
      platforms.some((p) => hypot(x - p.x, z - p.z) < 17) ||
      riftSites.slice(0, 14).some(([, u, v, , rad]) => hypot(x - u, z - v) < rad + 6)
    )
      continue
    const h = 5 + rand() * 26,
      w = 3 + rand() * 6
    pad(x, z, y + h, w, 'rock', w, false)
  }
}
