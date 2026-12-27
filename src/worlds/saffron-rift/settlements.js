const { cos, sin, PI } = Math
import { matter } from '../../core/art.js'
import { drape, arch as opening, turned } from '../../core/shapes.js'
import { teal, indigo, ivory, ember } from './palette.js'

export function amberGate(kit) {
  const { pad, arch, sail, dome, line, arrow } = kit
  // The caravan steps face the spire directly from the arrival court.
  const approach = line(
    'Silk Road',
    [
      [-246, 244, 53.2, 8],
      [-237, 235, 54.7],
      [-225, 229, 56],
      [-213, 231, 57.3],
      [-201, 224, 58.7],
      [-194, 213, 60],
      [-195, 201, 61.2],
      [-206, 194, 60],
      [-218, 189, 58.7],
      [-231, 190, 57.5],
      [-242, 196, 56.2],
      [-253, 202, 55],
      [-266, 200, 53.8],
      [-278, 207, 52.6, 9],
    ],
    'span',
  )
  for (let i = 0; i < approach.length - 1; i++) arrow(approach[i], approach[i + 1], teal)
  for (const k of [-1, 1]) {
    const x = -249 + k * 7,
      z = 247 + k * 7
    sail(x, 52, z, 10, -0.78, k > 0 ? ember : teal)
    for (let j = 0; j < 4; j++) {
      const u = -293 + j * 12,
        v = 285 + 4 * sin(j * 1.45) + k * 9
      pad(u, v, 55, 9, 'roof', 8, false)
      if (j === 0) dome(u, 55, v, 3.1)
    }
  }
  arch(-227, 52, 256, 9, PI / 2)
  arch(-258, 52, 221, 10)
}

export function silkBazaar(kit) {
  const { g, mesh, group, height, practice, pad, solid, arch, dome } = kit
  // The bazaar. Roof courtyards, fabric awnings, clay chimney pots and minarets.
  function tower(x, y, z) {
    const shaft = mesh(
      g,
      turned(
        [
          [2.7, 18.4],
          [3.7, 18.1],
          [3.7, 17.7],
          [2.75, 17],
          [2.6, 14.4],
          [3.2, 14.1],
          [3.2, 13.7],
          [2.75, 13.2],
          [3.1, 6.4],
          [3.5, 6.1],
          [3.5, 5.7],
          [3.2, 5.4],
          [3.6, 0.8],
          [4, 0.4],
          [4, -2],
        ],
        24,
      ),
      0xf3d6a6,
      x,
      y,
      z,
    )
    shaft.userData.matter = matter.plaster
    for (let i = 0; i < 8; i++) {
      const side = group(g, x, y, z)
      side.rotation.y = (i * PI) / 4
      mesh(side, opening(0.8, 2, 0.3), indigo, 0, 14.75, 2.42)
      if (i % 2 === 0) mesh(side, opening(0.9, 2.4, 0.3), teal, 0, 8.4, 2.72)
    }
  }
  function buildMinarets() {
    for (const x of [-277, -193]) {
      const y = height(x, 85)
      solid(x, y + 18.36, 85, 7.2, 7.2).radius = 3.6
      tower(x, y, 85)
      dome(x, y + 18.4, 85, 2.65)
    }
  }
  function pot(x, y, z) {
    const o = mesh(
      g,
      turned(
        [
          [0.3, 0.95],
          [0.42, 0.95],
          [0.32, 0.78],
          [0.55, 0.45],
          [0.46, 0.14],
          [0.3, 0],
        ],
        12,
      ),
      0xb9603f,
      x,
      y,
      z,
    )
    o.userData.matter = matter.paint
  }
  const town = []
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const x = -235 + (j % 2 ? 1.5 - i : i - 1.5) * 17,
        z = 111 - j * 17
      const h = 38.4 + 1.7 * sin((4 * j + i) * 0.7)
      const p = pad(x, z, h, 12, 'roof', 12)
      town.push(p)
      for (const k of [-1, 1]) {
        const tone = [ember, teal, indigo][(j + i) % 3]
        for (let n = 0; n < 5; n++)
          mesh(
            g,
            drape(2, 4, (u, v) => [
              ((n + u) / 5 - 0.5) * 7.8,
              -0.95 - 0.9 * v - 0.16 * Math.sin(v * PI) - 0.1 * v * Math.abs(sin((n + u) * PI)),
              k * (5.95 + 2.05 * v),
            ]),
            n % 2 ? ivory : tone,
            x,
            h,
            z,
          )
        pot(x + k * 4.2, h, z + 4.5)
      }
      if ((j + i) % 3 === 0) dome(x - 3.4, h, z - 3.35, 1.83)
    }
  town.push(pad(-269, 99, 36.3, 6, 'timber'), pad(-269, 89, 35.2, 6, 'timber'))
  pad(-269, 110, 35.38, 6, 'timber', 6, false)
  pad(-271, 60, 35.41, 6, 'timber', 6, false)
  practice('Market Dash', 'Cut across the rooftops', town.slice(0, 16))
  for (const p of town) p.fastLine = true
  buildMinarets()
  arch(-235, 34, 122, 8)
  arch(-235, 34, 46, 8)
}

export function palmReach(kit) {
  const { sail, line, jetty } = kit
  // Lily barges and an oasis loop over shallow and deep water.
  const oasis = []
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8,
      r = 31 + 5 * sin(3 * a)
    oasis.push([
      -241 + r * cos(a),
      -71 + 0.78 * r * sin(a),
      9.3 + 1.05 * sin(a * 3),
      6,
      i % 3 ? 'timber' : 'rock',
    ])
  }
  const rafts = line('Palm Drift', oasis.slice(0, 8), 'timber')
  jetty(-196, -71, rafts[0], 3)
  const lagoon = line('Lagoon Loop', oasis.slice(8), 'timber')
  jetty(-288, -71, lagoon[0], 3)
  for (const k of [-1, 1]) sail(-241 + k * 5, 5, -71, 10, k, teal)
}
