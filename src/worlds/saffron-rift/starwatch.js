import * as T from 'three'
import { arch as opening } from '../../core/shapes.js'
const { PI } = Math
import { teal, bronze, indigo, gilt, ivory, ember } from './palette.js'

export function starwatch(kit) {
  const {
    g,
    box,
    mesh,
    group,
    height,
    platforms,
    stone,
    cyl,
    power,
    solid,
    arch,
    arrow,
    placeCoin,
  } = kit
  // Starwatch. Four concentric temple terraces wrap a solid, climbable core.
  // Each balcony ends at a spring well, just below the next cornice.
  const tx = 83,
    tz = -246,
    levels = [96, 128, 160, 194]
  function tower() {
    for (const [tier, y] of levels.entries()) {
      const r = 26 - tier * 6,
        b = tier ? levels[tier - 1] : 58,
        h = y - b
      const paint = tier % 2 ? 0xcf8a5c : 0xe6ab72
      platforms.push({ x: tx, y, z: tz, w: 2 * r, d: 2 * r, kind: 'house' })
      stone(paint, tx, b + h / 2 - 0.38, tz, 2 * r - 0.24, h - 0.76, 2 * r - 0.24)
      for (const [drop, thick, trim, c] of [
        [0.36, 0.72, 0.45, ivory],
        [1.15, 0.95, 0.22, indigo],
        [1.81, 0.39, 0.32, gilt],
        [3.32, 1.6, 0.07, teal],
        [5.2, 0.57, 0.24, ivory],
        [h - 1, 0.85, 0.18, bronze],
      ]) {
        stone(c, tx, y - drop, tz, 2 * (r + trim), thick, 2 * (r + trim))
      }
      for (let k = 0; k < 4; k++) {
        windows(tx, tz, b, k, tier, r, h)
      }
    }
  }
  function windows(tx, tz, b, k, tier, r, h) {
    const side = group(g, tx, b, tz)
    side.rotation.y = (k * PI) / 2
    const n = 7 - tier * 2 + (tier === 3 ? 1 : 0),
      w = (2 * r) / n
    for (let j = 0; j < n; j++) {
      const u = -r + w * (j + 0.5)
      // Recessed arched windows, tiled insets and gold stars on all four faces.
      const low = h * 0.22,
        tall = h * 0.62
      mesh(side, opening(w * 0.7, tall + 0.7, 0.34), ivory, u, low - 0.3, r - 0.1)
      mesh(side, opening(w * 0.54, tall, 0.4), indigo, u, low, r - 0.08)
      mesh(side, opening(w * 0.34, tall * 0.74, 0.46), j % 2 ? teal : 0x46689a, u, low, r - 0.04)
      box(side, gilt, u, low - 0.36, r + 0.3, w * 0.76, 0.3, 0.7)
      box(side, gilt, u, h * 0.5, r + 0.42, 0.9, 0.9, 0.16).rotation.z = PI / 4
      box(side, gilt, u, h - 3.25, r + 0.24, 0.95, 0.95, 0.18).rotation.z = PI / 4
    }
    for (const s of [-1, 1]) {
      box(side, bronze, s * (r - 0.64), h * 0.48, r + 0.11, 1.28, h * 0.91, 0.9)
      box(side, ivory, s * (r - 0.64), h * 0.48, r + 0.61, 0.75, h * 0.89, 0.23)
    }
  }
  function balcony(x, y, z, size, i) {
    const foot = i < 5 ? height(x, z) - 0.7 : i < 9 ? 95.5 : i < 12 ? 127.5 : 159.5
    stone(indigo, x, y - 0.52, z, size, 0.83, size)
    stone(ivory, x, y - 0.14, z, size + 0.05, 0.28, size + 0.05)
    stone(gilt, x, y - 0.79, z, size + 0.1, 0.18, size + 0.1)
    const angle = i < 5 ? 0 : i < 9 ? PI / 2 : i < 12 ? PI : -PI / 2
    const blk = group(g, x, y, z)
    blk.rotation.y = angle
    box(blk, bronze, 0, -0.66, -3.2, size - 0.3, 0.9, 6)
    for (const s of [-1, 1])
      box(blk, bronze, s * 2.85, (foot - y) / 2 - 0.46, 2.71, 0.57, y - foot, 0.64)
  }
  function telescopeDeck() {
    // A brass equatorial telescope, glass lens, sighting rings and fork mount.
    const ox = 86,
      oz = -249
    solid(ox, 197.265, oz, 6, 6).radius = 3.02
    cyl(indigo, ox, 195.4, oz, 2.6, 3.3, 2.8, 16)
    cyl(gilt, ox, 197, oz, 3.02, 3.02, 0.53, 16)
    for (const s of [-1, 1]) stone(teal, ox, 199.8, oz + 2.4 * s, 1.35, 6.1, 1.28)
    const telescope = group(g, ox, 202, oz)
    telescope.rotation.z = -0.96
    mesh(telescope, new T.CylinderGeometry(2.52, 1.24, 16, 20), indigo, 0, 2, 0)
    for (const j of [-5, -1, 3, 6, 9.9]) {
      const r = 1.87 + 0.082 * j
      mesh(telescope, new T.CylinderGeometry(r, r, 0.56, 20), gilt, 0, j, 0)
    }
    mesh(telescope, new T.SphereGeometry(2.36, 20, 10), 0x9fe3e0, 0, 10.21, 0).scale.y = 0.23
    const runway = { x: 64, y: 194, z: -248, w: 22, d: 6, kind: 'bridge', sailRun: 'Starlight' }
    platforms.push(runway)
    stone(indigo, 64, 193.4, -248, 22, 1.1, 6)
    stone(ivory, 64, 193.87, -248, 22.05, 0.26, 6.05)
    for (const s of [-1, 1]) {
      stone(gilt, 64, 194, -248 + s * 2.83, 22, 0.12, 0.34)
      for (let j = 0; j < 5; j++)
        stone(ember, 71 - 4 * j, 194.06, -248 + s * 0.66, 0.46, 0.07, 1.86).rotation.y = s * 0.69
      stone(0x3f4f80, 66, 187.2, -248 + s * 2.4, 1.23, 22, 0.77).rotation.z = -0.82
    }
  }
  tower()
  // Clockwise from the south court. Keep the fourteen original coin IDs.
  const walk = [
    [-26, 32, 65.3],
    [-13, 32, 67.1],
    [0, 32, 68.9],
    [13, 32, 70.7],
    [26, 32, 72.5],
    [26, 20, 100],
    [26, 7, 101.9],
    [26, -6, 103.8],
    [26, -20, 105.7],
    [14, -20, 133.2],
    [0, -20, 135.1],
    [-14, -20, 137],
    [-14, -8, 164.5],
    [-14, 5, 166.4],
    [-3, 4, 194.24],
  ]
  const galleries = walk.map(([u, v, y], i) => {
    const x = tx + u,
      z = tz + v
    const boost = [4, 8, 11, 13].includes(i)
    const size = boost ? 9 : 8
    // Tie the balconies to the walls. Leave the space below each one open.
    const p = { x, y, z, w: size, d: size, kind: 'bridge', gallery: i }
    platforms.push(p)
    if (i < 14) {
      balcony(x, y, z, size, i)
    } else {
      stone(gilt, x, y - 0.16, z, size, 0.26, size)
      stone(ivory, x, y - 0.05, z, size - 0.39, 0.1, size - 0.39)
    }
    if (i) placeCoin(x, y, z)
    if (boost) power(p, 'jump')
    return p
  })
  for (let i = 0; i < 14; i++)
    arrow(galleries[i], galleries[i + 1], galleries[i].launch ? 0x4d9fe0 : indigo)
  arch(57, 64, -209, 8, 0, indigo)
  telescopeDeck()
}
