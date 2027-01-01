import * as T from 'three'
import { of } from '../../core/art.js'
import { arch, drape, hip, turned } from '../../core/shapes.js'

// A street of joined houses climbing to a square and its clock tower, after Sunset Town in
// Highland Park. It is level in the middle, with low hills around it.
const Y = 12,
  STREET = 3.5, // From the middle of the street to the houses.
  DEEP = 10.5 // From the front of a house to the back.
const { max, sin, cos, hypot } = Math
const ease = (t) => {
  t = Math.min(1, max(0, t))
  return t * t * (3 - 2 * t)
}
// How far a point is outside the town.
const outside = (x, z) => hypot(max(0, Math.abs(x) - 30), max(0, Math.abs(z - 10) - 62))

// Each terrace from the south to the square: how long a house is and how high its roof.
// Studio's changes follow the `id`, here and in the lists below, so it stays with its item.
const west = [
    { id: 'west-house-1', long: 10, high: 6.2 },
    { id: 'west-house-2', long: 12, high: 7.5, awning: 0xd95b43 },
    { id: 'west-house-3', long: 11, high: 8.8 },
    { id: 'west-house-4', long: 11, high: 7.4, awning: 0x4f8f7a },
  ],
  east = [
    { id: 'east-house-1', long: 11, high: 8.8, awning: 0x4f8f7a },
    { id: 'east-house-2', long: 12, high: 7.5 },
    { id: 'east-house-3', long: 10, high: 6.9, awning: 0xd95b43 },
    { id: 'east-house-4', long: 11, high: 8 },
  ]

export default {
  height(x, z, y) {
    const far = outside(x, z),
      rim = max(Math.abs(x), Math.abs(z)),
      hills = 9 + 5 * sin(x / 37 + 1) * cos(z / 31) + 3 * sin(x / 17 - z / 23)
    return y + hills * ease(far / 85) * (1 - ease((rim - 235) / 70))
  },

  build({ geometry, blocks, platforms, decks, part }) {
    const { box, mesh, group, leaves, navy } = geometry,
      cream = 0xf4e6c8
    const house = (x, z, w, d, high) => decks.platform(x, high, z, w, d, 'house', false, Y)

    // Striped cloth over a shop front. `turn` is the way it faces.
    function awning(x, z, turn, color) {
      const g = group(blocks, x, Y, z)
      g.rotation.y = turn
      for (let k = 0; k < 7; k++)
        mesh(
          g,
          drape(3, 5, (u, v) => {
            const hem = max(0, v - 0.82) / 0.18,
              out = Math.min(1, v / 0.82)
            return [
              -2.8 + (k + u) * 0.8,
              3.25 - 0.55 * out - hem * (0.2 + 0.12 * sin(u * Math.PI)),
              1.5 * out,
            ]
          }),
          k % 2 ? cream : color,
          0,
          0,
          0,
        )
    }

    // ---- The street
    for (const [side, list] of [
      [-1, west],
      [1, east],
    ]) {
      let z = 36
      for (const { id, long, high, awning: color } of list) {
        const x = side * (STREET + DEEP / 2),
          middle = z - long / 2
        part(id, [x, Y, middle], () => {
          house(x, middle, DEEP, long, high)
          if (color) awning(side * STREET, middle, (-side * Math.PI) / 2, color)
        })
        z -= long
      }
    }
    // Crates and an annex at the end of the first house lead up to its roof.
    part('market-steps', [-8.75, Y, 37.35], () => {
      decks.platform(-12.75, 1.35, 37.35, 3, 2.6, 'crate', false, Y)
      decks.platform(-9.35, 2.7, 37.35, 3.2, 2.6, 'crate', false, Y)
      decks.platform(-5.75, 4.2, 37.35, 3.2, 2.6, 'deck', false, Y)
    })

    // ---- The square
    part('west-inn', [-18, Y, -18], () => house(-18, -18, 11, 14, 8.6))
    part('east-inn', [18, Y, -18], () => {
      house(18, -18, 11, 14, 8.6)
      awning(12.5, -18, -Math.PI / 2, 0xd95b43)
    })
    part('west-corner', [-15, Y, -36], () => house(-15, -36, 12, 12, 7.2))
    part('east-corner', [15, Y, -36], () => house(15, -36, 12, 12, 7.8))
    part('town-hall', [0, Y, -36.5], () => {
      house(0, -36.5, 18, 11, 9)
      for (const k of [-1, 1]) decks.flag(8 * k, Y + 9, -31.8)
    })
    part('fountain', [0, Y, -20], () => {
      decks.platform(0, 1, -20, 8, 8, 'rock', false, Y)
      decks.platform(0, 1.35, -20, 2, 2, 'rock', false, Y + 1.05)
      box(blocks, 0x5fb4bd, 0, Y + 1.02, -20, 7.5, 0.08, 7.5)
      box(blocks, 0x7fd0d4, 0, Y + 2.44, -20, 1.8, 0.08, 1.8)
      for (const k of [-1, 1]) {
        box(blocks, cream, 3.87 * k, Y + 1.08, -20, 0.26, 0.17, 8)
        box(blocks, cream, 0, Y + 1.08, -20 + 3.87 * k, 8, 0.17, 0.26)
        box(blocks, cream, 0.97 * k, Y + 2.52, -20, 0.2, 0.26, 2.14)
        box(blocks, cream, 0, Y + 2.52, -20 + 0.97 * k, 2.14, 0.26, 0.2)
      }
    })
    // A second way up, from beside the fountain to the ends of the terraces.
    for (const [name, k] of [
      ['west', -1],
      ['east', 1],
    ]) {
      part(name + '-stand', [6.5 * k, Y, -20], () =>
        decks.platform(6.5 * k, 2.8, -20, 2, 5, 'deck', false, Y),
      )
      part(name + '-pad', [6.5 * k, Y, -14.5], () =>
        decks.platform(6.5 * k, 4.35, -14.5, 2, 4, 'pad', false, Y),
      )
    }

    // ---- The clock tower, standing on the town hall
    const hall = Y + 9,
      tall = 7.4
    part('clock-tower', [0, hall, -38], () => {
      const g = group(blocks, 0, hall, -38)
      platforms.push({ x: 0, y: hall + tall, z: -38, w: 5.5, d: 5.5, kind: 'masonry' })
      of('plaster', box(g, 0xf0cf98, 0, tall / 2 - 0.1, 0, 5.3, tall - 0.2, 5.3))
      box(g, 0xa89c8a, 0, 0.3, 0, 5.6, 0.6, 5.6)
      of('stone', box(g, 0xd9b98f, 0, tall - 0.14, 0, 5.5, 0.28, 5.5))
      for (let i = 0; i < 4; i++) {
        const side = group(g)
        side.rotation.y = (i * Math.PI) / 2
        for (const k of [-1, 1])
          of('stone', box(side, 0xcdbda0, 2.5 * k, tall / 2 - 0.1, 2.62, 0.5, tall - 0.4, 0.12))
        of('stone', mesh(side, arch(1.3, 2.3, 0.12), 0xe9dcc0, 0, 0.9, 2.62))
        mesh(side, arch(1, 2.1, 0.14), 0x2f5260, 0, 1, 2.62)
        // The clock, at ten to six.
        const face = (r, color, out) => {
          const m = mesh(side, new T.CylinderGeometry(r, r, 0.12, 32), color, 0, 5.4, out)
          m.rotation.x = Math.PI / 2
          return m
        }
        of('metal', face(1.35, navy, 2.68))
        of('paint', face(1.18, 0xfaf3df, 2.72))
        for (const [turn, long] of [
          [Math.PI / 3, 0.95],
          [Math.PI + 0.09, 0.65],
        ]) {
          const hand = box(side, navy, -sin(turn) * long * 0.45, 5.4, 2.8, 0.1, long, 0.04)
          hand.position.y += cos(turn) * long * 0.45
          hand.rotation.z = turn
        }
        // A post at each corner holds up the roof over the lookout.
        of('stone', box(side, 0xe9dcc0, 2.4, tall + 1.7, 2.4, 0.5, 3.4, 0.5))
      }
      of('tiles', mesh(g, hip(6.6, 6.6, 0.4, 0.4, 2.8), 0xc4663f, 0, tall + 4.8, 0))
      of('metal', mesh(g, turned([[0, 1.5], [0.05, 1.4], [0.09, 0.4], [0.2, 0.2], [0.1, 0]]), navy, 0, tall + 6.1, 0)) // prettier-ignore
    })
    // Stone balconies climb round it. The second is under the clock.
    ;[
      ['balcony-1', 4.35, -36.6, 1.9, 1],
      ['balcony-2', 0.4, -33.65, 3.7, 0],
      ['balcony-3', -4.35, -36.6, 5.5, -1],
    ].forEach(([id, x, z, rise, side]) =>
      part(id, [x, hall + rise - 0.9, z], () => {
        const y = hall + rise,
          g = group(blocks, x, y, z)
        g.rotation.y = (side * Math.PI) / 2
        platforms.push({ x, y, z, w: 3.2, d: 3.2, kind: 'masonry', bottom: y - 0.34 })
        of('stone', box(g, 0xd9b98f, 0, -0.17, 0, 3.2, 0.34, 3.2))
        for (const k of [-1, 1]) {
          box(g, 0x9c8a74, 1.1 * k, -0.62, -0.95, 0.36, 0.56, 1.3)
          box(g, 0x9c8a74, 1.1 * k, -0.46, 0.1, 0.36, 0.24, 1.1)
        }
      }),
    )

    // ---- Lamps and planters
    const lamps = [
      ['lamp-1', -2.7, 26],
      ['lamp-2', 2.7, 13],
      ['lamp-3', -2.7, 3],
      ['lamp-4', 2.7, 36],
      ['lamp-5', -10.6, -12],
      ['lamp-6', 10.6, -12],
      ['lamp-7', -8, -28.6],
      ['lamp-8', 8, -28.6],
    ]
    lamps.forEach(([id, x, z]) => part(id, [x, Y, z], () => lamp(x, z)))
    const planters = [
      ['planter-1', -2.9, 8.5],
      ['planter-2', 2.9, 19],
      ['planter-3', -2.9, 31],
      ['planter-4', -3.6, -30],
      ['planter-5', 3.6, -30],
    ]
    planters.forEach(([id, x, z]) =>
      part(id, [x, Y, z], () => {
        box(blocks, 0xb8654a, x, Y + 0.28, z, 0.7, 0.56, 1.8)
        for (let k = -2; k <= 2; k++)
          leaves(
            blocks,
            k % 2 ? 0xe86a7c : 0x6b9e4a,
            x + 0.1 * sin(k * 3),
            Y + 0.7,
            z + k * 0.34,
            0.36,
            0.32 + 0.1 * geometry.rand(),
            0.32,
          )
      }),
    )
    function lamp(x, z) {
      const iron = (profile, y) => of('metal', mesh(blocks, turned(profile, 10), navy, x, Y + y, z))
      // prettier-ignore
      iron([[0.05, 3.45], [0.06, 2.6], [0.12, 2.5], [0.07, 2.4], [0.08, 0.9], [0.17, 0.7], [0.17, 0.2], [0.26, 0.1], [0.26, 0]], 0)
      // prettier-ignore
      of('paint', mesh(blocks, turned([[0.2, 0.55], [0.29, 0.5], [0.2, 0.02], [0, 0]], 10), 0xffeab0, x, Y + 3.45, z))
      iron([[0, 0.38], [0.05, 0.3], [0.08, 0.2], [0.36, 0.04], [0.36, 0]], 3.98) // prettier-ignore
    }
  },
}
