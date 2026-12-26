import { nearRoad, crossing } from './valley.js'
import * as T from 'three'
import { matter } from '../../core/art.js'
import { crag, drape, limb, turned } from '../../core/shapes.js'
import { reeds } from './settlements.js'

const of = (kind, o) => {
  o.userData.matter = matter[kind]
  return o
}

export function createLandmarks({
  waterfront,
  speedways,
  smallSpans,
  region,
  collections,
  decks,
  geometry,
  blocks,
  platforms,
  practice,
  surface,
  wood,
  castle,
  canyon,
  cream,
  village,
  summit,
}) {
  const { areas, trails, regions } = collections
  const { platform, collectible, flag } = decks
  const { box, mint, mesh, rock, orange, white, group } = geometry
  const { height } = surface

  function excursions() {
    waterfront()
    speedways()
    smallSpans()
    region.area = areas[11]

    // Twin transit walls. The rings on the face trace the wall runs.
    for (const k of [-1, 1]) {
      const x = 153 + 9 * k
      platform(x, 9, 14, 2.5, 19, 'masonry', false, 12)
      for (let j = -2; j <= 2; j++) {
        box(blocks, mint, x - k * 1.27, 16, 14 + j * 3.7, 0.08, 0.25, 3.6)
        collectible(x - k * 1.85, 15, 14 + j * 3.7)
      }
      platform(x - 3 * k, 2, 14 + 13 * k, 6, 6, 'deck', true, 12)
      platform(x - 3 * k, 3, 14 - 13 * k, 6, 6, 'rock', true, 12)
    }
    for (const k of [-1, 1]) platform(153, 3, 14 + k * 20, 5, 4, 'pad', true, 12)
    const walls = platforms.slice(-8)
    practice('Sunken Court', 'Run along both mint walls', [walls[4], walls[5], walls[1], walls[2]])
    region.area = areas[9]
    const docks = []
    // Switch back between the two loading docks.
    for (let j = 0; j < 3; j++) {
      const x = -104 + j * 10
      for (let i = -2; i <= 2; i++) {
        const z = 48 + i * 9
        const kind = j === 1 ? 'log' : i === 0 ? 'bridge' : 'crate'
        platform(
          x,
          1 + (i + 2) * (j === 1 ? -0.48 : 0.48) + (j === 1 ? 2 : 0),
          z,
          i === 0 ? 4.5 : 6,
          6.5,
          kind,
          true,
          9,
        )
      }
      const lane = platforms.slice(-5)
      docks.push(...(j === 1 ? lane.reverse() : lane))
    }
    practice('Switchyard', 'Sprint between docks', docks)
    flag(-84, 11.92, 66)
    // Cut directly across the lake via a broken line of grassy islets.
    region.area = areas[10]
    const lake = []
    for (const [x, z, y, kind] of crossing) {
      if (kind === 'stone' || kind === 'isle') {
        const r = kind === 'isle' ? 3.8 : 3.05
        const p = { x, y, z, w: r * 1.7, d: r * 1.7, kind: 'rock' }
        platforms.push(p)
        lake.push(p)
        of(
          'stone',
          mesh(
            blocks,
            crag(r * 1.7, y - 3, r * 1.7, { seed: x, rough: 0.4, spread: 0.22, step: 0.9 }),
            0x8b8780,
            x,
            (y + 3) / 2 - 0.2,
            z,
          ),
        )
        for (let n = 0; n < 5; n++) {
          const a = x * 0.31 + n * 1.256,
            h = (y - 5) * (0.33 + 0.12 * Math.cos(n + x))
          rock(
            blocks,
            n % 2 ? 0x7e8278 : 0x878575,
            x + Math.sin(a) * r,
            5 + h * 0.6,
            z + Math.cos(a) * r,
            1.3,
            h,
            1.1,
          )
        }
        of(
          kind === 'isle' ? 'turf' : 'stone',
          mesh(
            blocks,
            crag(r * 1.76, 0.42, r * 1.76, { seed: z, rough: 0.24, lip: 0.18 }),
            kind === 'isle' ? 0x9db552 : 0xc9bda3,
            x,
            y - 0.21,
            z,
          ),
        )
        collectible(x, y, z)
        if (kind === 'isle') {
          for (const k of [-1, 1])
            rock(blocks, 0x5d973a, x + k * 2.6, y + 0.22, z + 1.2, 0.55, 0.63, 0.6)
        }
      } else {
        lake.push(
          platform(
            x,
            y - 3,
            z,
            kind === 'log' ? 7 : 7.5,
            kind === 'log' ? 4.5 : 6.5,
            kind,
            true,
            3,
          ),
        )
      }
    }
    for (const p of lake) p.fastLine = true
    practice('Breakwater', 'Chain jumps across the islets', lake)
    // Reed beds and small stones on quieter stretches of shore.
    for (let i = 0; i < 190; i++) {
      const a = i * 0.61,
        r = 1 + Math.sin(i * 7.1) * 0.22
      const x = 62 + Math.cos(a) * 48 * r,
        z = 120 + Math.sin(a) * 36 * r,
        y = height(x, z)
      if (y < 4.35 || y > 6.8 || Math.abs(z - 120) < 12 || nearRoad(x, z)) continue
      if (i % 3 === 0) rock(blocks, 0x928875, x, y, z, 0.83, 0.53, 0.76)
      else reeds(blocks, mesh, x, y - 0.1, z, i)
    }
    region.area = areas[12]
    // A high rock lip over the deep pool. Run north off the diving board.
    platform(66, 40, 173, 6, 20, 'bridge', true)
    flag(68, 40, 179)
    for (let i = 0; i < 3; i++) collectible(66, 38 - i * i, 162 - i * 5)
    for (const [x, z] of [
      [91, 203],
      [84, 198],
      [78, 193],
      [72, 188],
      [67, 183],
    ]) {
      const y = height(x, z)
      if (z !== 183) collectible(x, y, z)
      box(blocks, wood, x + 2, y + 0.5, z, 0.15, 2, 0.15)
      box(blocks, orange, x + 2, y + 1.4, z, 0.25, 0.4, 0.25)
    }
    region.area = trails
    // Old elevated tramway cuts the bend between Basecamp and town.
    for (let i = 0; i < 8; i++) {
      const x = 52 + 9 * i,
        z = -8 - i * 4.3
      const y = height(x, z)
      platform(
        x,
        7 + 1.4 * Math.sin(i * 0.85),
        z,
        7.4,
        6,
        i === 3 ? 'pad' : i % 3 === 0 ? 'masonry' : 'bridge',
        i !== 4,
        y - 5,
      )
    }
  }

  function landmarks() {
    region.area = areas[8]
    castle()
    region.area = areas[5]
    canyon()
    region.area = areas[2]
    // Pine Ridge canopy circuit, circling the forest trailhead.
    for (let j = 0; j < 10; j++) {
      const a = j * 0.55,
        x = -171 + Math.sin(a) * 13,
        z = -97 + Math.cos(a) * 14,
        y = 1.25 + j * 1.36
      platform(x, y, z, 5.5, 5.5, j === 4 ? 'pad' : 'bridge', true, 38)
      if (j % 2 === 1) {
        const treeX = x + Math.sin(a) * 3.6,
          treeZ = z + Math.cos(a) * 3.6
        of(
          'wood',
          mesh(
            blocks,
            limb(
              [
                [0, -y / 2 - 2, 0],
                [0.2, 0, 0.1],
                [0, y / 2 + 2, 0],
              ],
              [0.95, 0.56, 0.4],
              9,
              5,
            ),
            wood,
            treeX,
            40 + y * 0.5,
            treeZ,
          ),
        )
      }
    }
    platform(-171, 14, -97, 10, 9, 'house', true, 38)
    flag(-171, 52, -97)
    region.area = areas[7]
    // Cliff-top signal station and its split supply trestle.
    for (let j = 0; j < 9; j++) {
      const x = 225 + j * 5,
        z = -235 - 20 * Math.sin(j * 0.335)
      platform(x, 1.45 + j * 1.38, z, 4.6, 5, j % 3 === 0 ? 'rock' : 'bridge', true, 54)
    }
    platform(263, 14, -234, 9, 9, 'masonry', true, 54)
    // Keep the station's original ring centred and accessible beside the lamp.
    const lampX = 265.1,
      lampZ = -236.1
    for (let j = 0; j < 3; j++)
      of(
        'plaster',
        mesh(
          blocks,
          new T.CylinderGeometry(2.18 - j * 0.32, 2.5 - j * 0.32, 3, 22),
          j === 1 ? white : orange,
          lampX,
          69.5 + j * 3,
          lampZ,
        ),
      )
    mesh(
      blocks,
      turned(
        [
          [1.5, 0.3],
          [2.1, 0.3],
          [2.1, 0],
          [1.5, -0.4],
        ],
        22,
      ),
      0x2c4654,
      lampX,
      77,
      lampZ,
    )
    of(
      'paint',
      mesh(blocks, new T.CylinderGeometry(1.15, 1.15, 1.6, 16), 0xffe3a0, lampX, 78, lampZ),
    )
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      box(
        blocks,
        0x2c4654,
        lampX + 1.22 * Math.cos(a),
        78,
        lampZ + 1.22 * Math.sin(a),
        0.1,
        1.6,
        0.1,
      )
    }
    mesh(
      blocks,
      turned(
        [
          [0, 1.3],
          [0.12, 1.1],
          [0.2, 0.86],
          [1.1, 0.5],
          [1.7, 0.1],
          [1.7, 0],
        ],
        22,
      ),
      orange,
      lampX,
      78.7,
      lampZ,
    )
    platforms.push({ x: lampX, y: 79.5, z: lampZ, w: 4.2, d: 4.2, radius: 2.1, kind: 'masonry' })
    platform(252, 10, -230, 6, 6, 'pad', true, 54)
    region.area = areas[6]
    // A packing barn with yard stacks and long orchard rows.
    platform(0, 7, 245, 16, 12, 'house', true, 10)
    for (let j = 0; j < 5; j++) {
      platform(-14 + j * 7, 1.25 + j * 1.15, 255, 5.3, 5, j === 4 ? 'pad' : 'crate', true, 10)
      for (const side of [-1, 1]) {
        const x = side * 16,
          z = 228 + j * 5
        of(
          'wood',
          mesh(
            blocks,
            limb(
              [
                [0, -2, 0],
                [0.12, 0, 0],
                [0, 1.7, 0.1],
              ],
              [0.4, 0.24, 0.2],
              8,
              4,
            ),
            wood,
            x,
            11.5,
            z,
          ),
        )
        rock(blocks, 0x7ba048, x, 13.4, z, 2.4, 1.9, 2.4)
        for (let k = -1; k <= 1; k++)
          rock(blocks, 0xe55726, x + k, 13.5, z + 1.78, 0.24, 0.28, 0.24)
      }
    }
    region.area = areas[4]
    for (const id of [4]) {
      const [, x, z, h] = regions[id]
      for (let i = 0; i < 5; i++)
        platform(
          x - 23 + i * 6,
          1.25 + i * 1.4,
          z + 10,
          5.5,
          5.5,
          i === 4 ? 'pad' : 'crate',
          true,
          h,
        )
      platform(x, 10, z, 11, 9, 'house', true, h)
      const blades = group(blocks, x, h + 9, z + 4.95)
      for (let i = 0; i < 4; i++) {
        const arm = group(blades)
        arm.rotation.z = (i * Math.PI) / 2 + 0.55
        of(
          'wood',
          mesh(
            arm,
            limb(
              [
                [0, 0, 0],
                [0, 4, 0.12],
                [0, 8.2, 0],
              ],
              [0.2, 0.15, 0.08],
              7,
              3,
            ),
            wood,
            0,
            0,
            0,
          ),
        )
        for (let j = 0; j < 6; j++)
          of('wood', box(arm, wood, 0.85, 2.4 + j * 1.04, 0, 1.7, 0.07, 0.07))
        of('wood', box(arm, wood, 1.68, 5, 0, 0.07, 5.4, 0.07))
        mesh(
          arm,
          drape(3, 5, (u, v) => [
            0.1 + u * 1.55,
            2.3 + v * 5.3,
            0.12 + 0.28 * Math.sin(u * 3) * Math.sin(v * 3),
          ]),
          cream,
          0,
          0,
          0,
        )
      }
      for (let i = -3; i <= 3; i++) platform(x + 7 * i, 1.6, z - 13, 4, 4, 'crate', i % 2 === 0, h)
    }
    excursions()
    region.area = areas[0]
    // Wall-run practice lane and exit landing.
    platform(24, 7, -19, 2, 32, 'deck', false)
    for (let j = 0; j < 8; j++) {
      box(blocks, mint, 22.95, 17, -5 - j * 4, 0.1, 0.25, 3.8)
      for (let k of [-1, 1])
        box(blocks, white, 22.94, 18.5 + k * 0.32, -5 - j * 4, 0.1, 0.22, 1.2).rotation.x = k * 0.6
    }
    platform(19, 1.5, -6, 6, 6, 'crate')
    platform(17, 3, -36, 8, 7, 'deck')
    for (let i = 0; i < 4; i++) collectible(22.25, 17, -11 - i * 6)
  }

  function playground() {
    region.area = areas[1]
    village()
    landmarks()
    region.area = areas[3]
    summit()
    region.area = areas[0]
    platform(0, 1.25, -6, 3.5, 2.7, 'crate')
    platform(2.8, 2.65, -15, 6, 6)
    platform(9, 4.1, -23, 6.5, 7)
    platform(10.7, 5.35, -32, 4.2, 8)
    platform(8, 6.8, -42, 7.5, 7, 'check')
    platform(-1, 5, -44, 5, 5, 'pad', false)
    platform(-12, 8.3, -43, 6, 6)
    flag(-14, 22.3, -45)
    for (let i = 0; i < 5; i++) platform(-7 - i * 4.7, 1.4 + i * 1.4, -12 - i * 5, 4, 4, 'rock')
    platform(-24, 7.6, -40, 5, 5)
    platform(-18, 7.3, -41, 6, 1.6)
    for (let i = 0; i < 6; i++)
      platform(-13 + i * 5, 0.9 + i * 0.7, 12, 3, 3, i === 2 ? 'pad' : 'deck')
    platform(-6, 1.1, 0, 1.3, 6, 'deck', false).autoStep = true
    platform(6, 1.4, -3, 2, 2, 'crate')
    platform(10, 2.7, 1, 4, 3)
    platform(14, 3.5, -3, 3, 4, 'pad')
    for (let i = 0; i < 8; i++)
      platform(-38, 1 + (i % 4) * 1.3, 4 - i * 5, 4, 3, i % 2 ? 'crate' : 'deck')
  }
  return { playground }
}
