import { waterline } from './valley.js'
import * as T from 'three'

export function createSettlements({
  decks,
  geometry,
  blocks,
  practice,
  platforms,
  region,
  collections,
  wood,
  plank,
  cream,
  surface,
}) {
  const { platform, collectible, flag } = decks
  const { box, rock, group, mesh, navy, orange } = geometry
  const { trails } = collections
  const { height } = surface

  function castle() {
    const x = -255,
      z = -242,
      h = 46
    function stonework(u, v, rise, w, d, tower = false) {
      const p = platform(x + u, rise, z + v, w, d, 'masonry', false, h)
      if (tower) {
        for (const k of [-1, 1]) {
          for (let j = 3; j < rise - 1; j += 4) {
            box(blocks, 0x253440, p.x + k * 1.55, h + j, p.z + d / 2, 0.45, 1.68, 0.1)
            box(blocks, 0x253440, p.x + w / 2, h + j, p.z + k * 1.55, 0.1, 1.68, 0.45)
          }
          for (let i = -1; i <= 1; i++)
            if (i !== 0 || k === -1)
              box(
                blocks,
                0xbeb69f,
                p.x + i * (w / 2 - 0.55),
                p.y + 0.47,
                p.z + k * (d / 2 - 0.55),
                1.1,
                0.94,
                1.1,
              )
        }
      }
      return p
    }
    for (const k of [-1, 1]) {
      stonework(k * 16, 17, k === 1 ? 9 : 6, 7, 7, true)
      stonework(k * 8.5, 18, 5, 8, 3)
      stonework(k * 18, 3, k === 1 ? 14 : 7, 3, 20)
      stonework(k * 17, -17, k === 1 ? 17 : 11, 8, 8, true)
      stonework(k * 9, -18, k === 1 ? 15 : 12, 7, 3)
    }
    // Broken gatehouse, banners and inner colonnade.
    for (const k of [-1, 1]) {
      box(blocks, 0xa3372f, x + k * 6, h + 3, z + 19.58, 1.45, 3, 0.12)
      box(blocks, 0xe8ba5e, x + k * 6, h + 3, z + 19.67, 0.24, 3, 0.08)
      for (let j = 0; j < 3; j++)
        box(blocks, 0xbcb29c, x + k * (4.1 - j * 0.48), h + 4 + j * 0.53, z + 18, 1.2, 0.55, 3)
    }
    for (let j = 0; j < 8; j++) {
      const a = j * 0.78
      rock(
        blocks,
        0x8d8773,
        x + Math.sin(a) * 3,
        h + 0.36,
        z + 10 + Math.cos(a) * 2,
        0.88,
        0.7,
        0.9,
      )
    }
    // Slow rubble climb, fast gallery, broken battlement and a final reversal.
    const path = [
      [-6, 10, 1.4, 4, 4],
      [-12, 7, 2.9, 4, 4],
      [-11, 0, 4.5, 3, 5],
      [-13, -8, 6, 5, 4],
      [-7, -10, 7.5, 4, 3],
      [1, -10, 8.3, 5, 3],
      [10, -10, 9.4, 5, 4],
      [11, -3, 11, 4, 4],
      [11, 5, 12.6, 4, 5],
      [10, 11, 14, 4, 4],
      [4, 11, 15.6, 4, 3],
      [2, 4, 17, 3, 4],
      [-5, 3, 18.3, 4, 3],
      [-4, -3, 20, 7, 8],
    ]
    path.forEach(([u, v, y, w, d], i) => {
      const p =
        i === 5 || i === 11
          ? platform(x + u, y, z + v, w, d, 'bridge', false, h)
          : stonework(u, v, y, w, d, i === 13)
      collectible(p.x, p.y, p.z)
    })
    practice('Hollow Keep', 'Follow the broken gallery', platforms.slice(-path.length))
    flag(x - 6, h + 20, z - 5)
  }
  function waterWheel(x, y, z) {
    const wheel = group(blocks, x, y, z)
    for (const side of [-1, 1]) {
      const rim = mesh(wheel, new T.TorusGeometry(4, 0.23, 6, 24), wood, side * 0.9, 0, 0)
      rim.rotation.y = Math.PI / 2
    }
    for (let i = 0; i < 12; i++) {
      const blade = group(wheel)
      blade.rotation.x = (i * Math.PI) / 6
      box(blade, wood, 0, 2, 0, 0.28, 4, 0.25)
      box(blade, plank, 0, 4, 0, 2.4, 0.54, 0.6)
    }
    box(wheel, navy, 0, 0, 0, 4, 0.73, 0.73)
  }
  function dinghy(x, y, z, c, turn = 0) {
    const boat = group(blocks, x, y, z)
    boat.rotation.y = turn
    const hull = mesh(boat, new T.CylinderGeometry(1.5, 1.1, 0.92, 8), c, 0, 0.16, 0)
    hull.scale.z = 2.1
    box(boat, wood, 0, 3, 0, 0.12, 6, 0.12)
    const sail = new T.BufferGeometry()
    sail.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [0, 1, 0, 0, 5.8, 0, 0, 1, 2.3, 0, 1, 2.3, 0, 5.8, 0, 0, 1, 0],
        3,
      ),
    )
    sail.computeVertexNormals()
    mesh(boat, sail, cream, 0, 0, 0)
    return boat
  }

  // Small landmarks frame the race lines without blocking their landings.

  function waterfront() {
    // Mill on the eastern reach: a paddle wheel and brick wheelhouse.
    region.area = trails
    platform(293, 8.5, 2, 10, 13, 'house', true, 5)
    waterWheel(287.4, 8.7, 2)
    platform(290, 3, 13, 6, 7, 'bridge', true, 5)
    platform(292, 5.4, 21, 6, 6, 'crate', true, 5)
    // Lake buoys and sailing dinghies stay outside the sprint lanes.
    for (const [x, z, c] of [
      [-247, -5, orange],
      [-192, 21, 0x2fa7a5],
      [-218, -10, 0xd14640],
    ]) {
      const boat = dinghy(x, waterline, z, c, 0.12 * x)
      for (const t of [-1.72, 0, 1.72]) {
        const radius = t ? 1.12 : 1.48
        platforms.push({
          x: x + t * Math.sin(boat.rotation.y),
          z: z + t * Math.cos(boat.rotation.y),
          y: waterline + 0.62,
          w: 2 * radius,
          d: 2 * radius,
          radius,
          kind: 'bridge',
        })
      }
    }
    for (let i = 0; i < 120; i++) {
      const a = i * 2.4,
        r = 1 + 0.13 * Math.sin(i * 5)
      const x = -220 + 57 * r * Math.cos(a),
        z = 10 + 50 * r * Math.sin(a)
      const y = height(x, z)
      if (
        y < 4.3 ||
        y > 7.6 ||
        platforms.some((p) => Math.abs(x - p.x) < p.w / 2 + 2 && Math.abs(z - p.z) < p.d / 2 + 2)
      )
        continue
      for (let j = -2; j <= 2; j++)
        box(
          blocks,
          j % 2 ? 0x8bad39 : 0x498239,
          x + j * 0.23,
          y + 0.65,
          z,
          0.11,
          1.7 + 0.5 * Math.sin(j * i),
          0.12,
        ).rotation.z = -j * 0.2
    }
  }

  function lamp(x, y, z) {
    box(blocks, navy, x, y + 1.8, z, 0.12, 3.6, 0.12)
    box(blocks, 0xffeca4, x, y + 3.7, z, 0.44, 0.55, 0.44)
    box(blocks, navy, x, y + 4, z, 0.63, 0.1, 0.63)
  }

  function village() {
    const y = 20
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x = 164 + i * 20,
          z = -80 + j * 20
        if (!i && !j) {
          // Pedestrian plaza, fountain and steps.
          platform(x, 1, z, 8, 8, 'rock', false, y)
          platform(x, 1.35, z, 2, 2, 'rock', true, y + 1.05)
          // Water, streams and splashes come from fountain.js.
          for (const k of [-1, 1]) {
            box(blocks, cream, x + 3.87 * k, y + 1.08, z, 0.26, 0.17, 8)
            box(blocks, cream, x, y + 1.08, z + 3.87 * k, 8, 0.17, 0.26)
            box(blocks, cream, x + 0.97 * k, y + 2.52, z, 0.2, 0.26, 2.14)
            box(blocks, cream, x, y + 2.52, z + 0.97 * k, 2.14, 0.26, 0.2)
          }
          continue
        }
        const h = 6.2 + (i + 1) * 1.23 + (1 - j) * 1.32
        const w = j === 0 ? 10 : 11.5,
          d = 9.5
        platform(x, h, z, w, d, 'house', true, y)
        // Stair access via shop canopies and an adjoining annex.
        if (j === 1 || i === -1) {
          platform(x - 4, 1.35, z + 6.35, 3, 2.6, 'crate', false, y)
          platform(x - 0.6, 2.7, z + 6.35, 3.2, 2.6, 'crate', false, y)
          platform(x + 3, 4.2, z + 6.35, 3.2, 2.6, 'deck', false, y)
        }
        if (j !== 1 && i !== -1)
          for (let k = 0; k < 7; k++)
            box(
              blocks,
              k % 2 ? cream : 0xd84429,
              x - 2.4 + k * 0.8,
              y + 3.02,
              z + d / 2 + 0.56,
              0.81,
              0.12,
              1.22,
            ).rotation.x = 0.22
        lamp(x + 6.4, y, z - 6.5)
        if (j === -1) flag(x - 4, y + h, z - 3)
      }
    // Rooftop route from the square.
    for (let k of [-1, 1]) {
      platform(164 + 6 * k, 2.8, -80, 2, 5, 'deck', false, y)
      platform(164 + 6 * k, 4.35, -85, 2, 4, 'pad', false, y)
    }
  }
  return { castle, waterfront, village, waterWheel, dinghy, lamp }
}
