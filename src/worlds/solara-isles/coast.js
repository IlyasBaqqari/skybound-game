import * as T from 'three'
import { matter } from '../../core/art.js'
import { crag, drape, turned } from '../../core/shapes.js'
const { cos, sin, PI, abs, min, max } = Math
import { navy, teal, wood, sand, foam, hot, basalt, hue } from './palette.js'

function iColor(p) {
  return hue(Math.round(p.x))
}

export function calaVerde(kit, { timed }) {
  const { g, rock, height, beam, sign, bunting, shade, ship } = kit
  timed(
    0,
    'Citrus Sprint',
    ['pier', 'pier', 'coral'],
    [
      [381, 390],
      [348, 383],
      [312, 407],
      [281, 382],
      [275, 347],
      [253, 326],
    ],
    0.86,
  )
  for (const [x, z] of [
    [358, 399],
    [350, 367],
    [369, 406],
    [302, 388],
    [271, 367],
  ]) {
    const y = height(x, z)
    shade(x, y, z, hue(x))
    beam(teal, x, y + 0.65, z, 3.2, 1.3, 1.6)
    for (let i = -2; i <= 2; i++)
      rock(g, i % 2 ? 0xf09040 : 0xf4c84f, x + 0.55 * i, y + 1.47, z, 0.36, 0.34, 0.36)
  }
  bunting(350, 23, 368, 366, 23, 406)
  for (const x of [368, 384]) sign(x, 15, 383, hot)
  const grove = timed(
    1,
    'Harvest Loop',
    ['pier', 'pier', 'temple'],
    [
      [252, 314],
      [230, 283],
      [250, 249],
      [295, 232],
      [320, 262],
      [312, 301],
    ],
    2.6,
  )
  for (const p of grove.filter((_, i) => i % 3 === 0)) shade(p.x + 3, p.y, p.z + 3, 0xea9a4a)
  const port = timed(
    2,
    'Harbour Rush',
    ['house', 'barge', 'house'],
    [
      [344, 166],
      [380, 130],
      [377, 79],
      [352, 55],
      [314, 91],
      [327, 129],
      [356, 116],
      [349, 83],
    ],
    4,
    9.2,
  )
  for (const p of port.filter((_, i) => i % 5 === 0))
    bunting(p.x - 5, p.y + 6, p.z, p.x + 5, p.y + 5, p.z)
  ship(425, 5, 83, 1.28)
  return grove
}

export function fortAndFalls(kit, { timed }) {
  const { g, mesh, rock, height, rand, beam, solid, sign } = kit
  // Fort battlements and arched inner courtyard.
  const fort = timed(
    6,
    'Sentinel',
    'temple',
    [
      [-396, -225],
      [-435, -229],
      [-448, -275],
      [-421, -306],
      [-399, -280],
      [-400, -248],
    ],
    3.5,
  )
  for (const p of fort.filter((_, i) => i % 3 === 0)) {
    for (const k of [-1, 1]) beam(sand, p.x + 3 * k, p.y + 0.73, p.z, 1.55, 1.46, 1.4)
    sign(p.x + 3, p.y, p.z, navy)
  }
  const ash = timed(
    7,
    'Black Sand',
    ['cliff', 'pier'],
    [
      [-320, -410],
      [-282, -433],
      [-231, -423],
      [-196, -399],
    ],
    1,
  )
  for (const p of ash.filter((_, i) => i % 3 === 0)) {
    const stack = mesh(
      g,
      crag(2.9, 19, 2.9, { seed: p.x, rough: 0.5, spread: 0.12, step: 2 }),
      basalt,
      p.x,
      p.y + 2,
      p.z - 10,
    )
    stack.userData.matter = matter.stone
    solid(p.x, p.y + 11.5, p.z - 10, 3, 3, 'rock').radius = 1.5
  }
  // The displaced line of the falls leaves a walkable path behind the water.
  timed(
    8,
    'Rainveil',
    ['coral', 'pier'],
    [
      [-81, -245],
      [-120, -273],
      [-126, -307],
      [-94, -317],
      [-61, -292],
      [-58, -252],
    ],
    1.1,
  )
  for (let i = 0; i < 8; i++) {
    const x = -128 + 4.6 * i,
      z = -324 + sin(i) * 1.7,
      y = height(x, z)
    // Leave an opening in the water above the path into the recess.
    const top = i === 5 ? 60 : y + 6 + sin(i) * 1.5,
      tall = i === 5 ? 16 : 28 + sin(i) * 3
    for (let k = 0; k < 4; k++)
      mesh(
        g,
        drape(2, 8, (u, v) => [
          (k + u - 2) * 1.24 * (1 + 0.12 * v),
          -v * tall,
          0.9 + 0.55 * sin((k + u) * 2.1 + i) + 1.5 * Math.sqrt(v),
        ]),
        [0x9adbe0, 0xd8f2f0, 0x7fcbd6, 0xbfe8ea][(k + i) % 4],
        x,
        top,
        z,
      )
    for (let j = 0; j < 3; j++)
      rock(g, 0xf2fbf8, x + rand() * 3, 29 + rand() * 2, z + 3 * j, 3, 1.6, 2)
  }
  return ash
}

export function skyGarden(kit, { spiral }) {
  const { g, mesh, rock, solid, tie } = kit
  const garden = spiral(9, 'Canopy Crown', 'pier', 29, 1.42, [5, 11, 17, 23])
  const crown = garden.y
  const trunk = solid(-1, crown * 0.915, -48, 14, 14, 'rock')
  trunk.radius = 7
  // A giant trunk that flares into its roots.
  const h = crown * 0.91
  const trunkShape = turned(
    [
      [6, h],
      [6.1, h * 0.7],
      [6.6, h * 0.45],
      [7.6, h * 0.25],
      [9.6, h * 0.1],
      [13, 0],
    ],
    24,
  )
  const at = trunkShape.attributes.position
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getX(i), at.getZ(i)),
      flare = 1 + (0.03 + 0.11 * (1 - at.getY(i) / h) ** 3) * Math.sin(a * 7)
    at.setX(i, at.getX(i) * flare)
    at.setZ(i, at.getZ(i) * flare)
  }
  trunkShape.computeVertexNormals()
  mesh(g, trunkShape, wood, -1, 0, -48).userData.matter = matter.wood
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      y = crown * (0.27 + 0.037 * i)
    tie([-1, y - 7, -48], [-1 + 10 * cos(a), y, -48 + 9 * sin(a)], wood, 1.32)
    rock(g, [0x4a8a58, 0x6a9e52, 0x92b455][i % 3], -1 + 10 * cos(a), y, -48 + 9 * sin(a), 11, 5, 10)
  }
  for (let i = 0; i < 7; i++)
    rock(g, 0x7ba852, -1 + 9 * sin(i), crown - 8 + 3 * cos(i), -48 + 9 * cos(i), 12, 8, 12)
}

export function sailLoft(kit, { timed }) {
  const { g, mesh, post } = kit
  const mast = timed(
    10,
    'Outrigger',
    ['pier', 'barge', 'raft'],
    [
      [51, 351],
      [104, 330],
      [145, 340],
      [156, 377],
      [123, 387],
      [85, 369],
    ],
    1.2,
  )
  for (const p of mast.filter((_, i) => i % 4 === 0)) {
    post(wood, p.x + 3, p.z, p.y + 13, p.y)
    mesh(
      g,
      drape(6, 6, (u, v) => [
        1.1 * sin(u * PI * 0.9) * sin(v * PI * 0.8),
        11.8 - 7.4 * v,
        (u - 0.04) * (1.4 + 4.6 * v),
      ]),
      iColor(p),
      p.x + 3.1,
      p.y,
      p.z,
    )
  }
  timed(
    11,
    'Lily Run',
    ['coral', 'drum', 'coral'],
    [
      [-154, 344],
      [-134, 294],
      [-80, 273],
      [-44, 289],
      [-41, 323],
      [-80, 355],
    ],
    0.74,
  )
}

export function galePoint(kit, { spiral }) {
  const { g, mesh, beam, cyl, solid, sign, tie, arrow } = kit
  const beacon = spiral(12, 'Gale Light', 'pier', 22, 1.52, [5, 10, 15])
  for (let j = 0; j < 8; j++)
    cyl(
      j % 2 ? foam : hot,
      -341,
      (beacon.y * (j + 0.5)) / 8,
      351,
      10 - j * 0.52,
      10.52 - j * 0.52,
      beacon.y / 8 + 0.03,
      32,
    )
  solid(-341, beacon.y + 1, 351, 20, 20, 'house').radius = 10
  solid(-341, beacon.y + 7.5, 351, 12, 12, 'house').radius = 6
  for (let j = 0; j < 6; j++)
    solid(-341, beacon.y + 8 + j, 351, 16 - 2.6 * j, 16 - 2.6 * j, 'house').radius = 8.1 - 1.3 * j
  cyl(navy, -341, beacon.y, 351, 10, 9.4, 2, 32)
  cyl(0xffe3a0, -341, beacon.y + 4, 351, 5.7, 5.7, 7, 28)
  for (let j = 0; j < 12; j++)
    beam(
      navy,
      -341 + 5.9 * cos((j * PI) / 6),
      beacon.y + 4,
      351 + 5.9 * sin((j * PI) / 6),
      0.3,
      7,
      0.3,
    )
  mesh(
    g,
    turned(
      [
        [0, 8.6],
        [0.4, 7.6],
        [0.7, 6.4],
        [3, 5],
        [5.8, 3],
        [7.8, 1],
        [8.6, 0.2],
        [8.6, -0.2],
        [6, -0.2],
      ],
      32,
    ),
    hot,
    -341,
    beacon.y + 7.3,
    351,
  )
  const takeoff = solid(-311, beacon.y, 338, 25, 9)
  takeoff.sailRun = 'Tailwind'
  beam(navy, -311, beacon.y - 0.92, 338, 24.9, 1.49, 8.94)
  beam(foam, -311, beacon.y - 0.065, 338, 25, 0.22, 9)
  for (const k of [-1, 1]) {
    tie([-320, beacon.y - 8, 338 + k * 3], [-300, beacon.y - 1, 338 + k * 3], navy, 0.42)
    sign(-316, beacon.y, 338 + k * 3.8, hot)
  }
  for (let j = 0; j < 5; j++)
    arrow({ x: -317 + j * 4, y: beacon.y, z: 338 }, { x: -280, z: 338 }, hot)
}

export function wreckBay(kit, { timed }) {
  const { cyl, solid, ship } = kit
  const wreck = timed(
    13,
    'Flotsam',
    ['raft', 'pier', 'barge'],
    [
      [-432, 52],
      [-441, 104],
      [-421, 144],
      [-381, 154],
      [-359, 118],
      [-371, 83],
    ],
    0.9,
  )
  ship(-397, 11, 111, 1.95)
  timed(
    14,
    'Samba Steps',
    'drum',
    [
      [-259, 85],
      [-219, 67],
      [-207, 25],
      [-168, 20],
      [-164, 61],
      [-177, 90],
    ],
    1.14,
  )
  for (let j = 0; j < 7; j++) {
    const h = 8 + (j % 3) * 3,
      x = -228 + j * 5
    cyl(hue(j), x, 17, 96, 2, 2.4, h)
    solid(x, 17 + h * 0.5, 96, 4.2, 4.2, 'bridge').radius = 2.1
  }
  return wreck
}

export function sunTemple(kit, { spiral }) {
  const { g, mesh, beam, solid, deck, arrow } = kit
  const shrine = spiral(15, 'Solstice', 'pier', 28, 1.52, [7, 15])
  beam(0xbb7050, 144, 13, -235, 42, 26, 42)
  for (let j = 0; j < 9; j++) {
    const w = 42 - j * 3,
      level = (shrine.y - 26) / 9,
      top = 26 + level * (j + 1)
    const terrace = solid(144, top + 0.665, -235, w + 0.7, w + 0.7, 'house')
    terrace.temple = j
    beam(j % 2 ? 0xd08a62 : 0xbb7050, 144, top - level * 0.5, -235, w, level, w)
    beam(sand, 144, top, -235, w + 0.7, 1.33, w + 0.7)
  }
  // A final pair of steps winds from the last gallery to the sundial.
  for (const [j, x, z] of [
    [0, 130, -251],
    [1, 140, -248],
  ]) {
    const p = deck(x, shrine.y + 0.34 + j * 0.25, z, 6.7, 'gallery', j, sand)
    p.sundialStep = j
    if (j === 0) arrow(p, { x: 140, z: -248 }, hot)
    else arrow(p, { x: 134, z: -242 }, 0xf4c04c)
  }
  mesh(g, new T.TorusGeometry(8, 1.5, 12, 44), 0xeeb550, 144, shrine.y + 8, -235)
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) * PI) / 22
    const arc = solid(144 + 8 * cos(a), shrine.y + 8 + 8 * sin(a) + 1.34, -235, 2.11, 2.6, 'bridge')
    arc.bottom = arc.y - 2.68
    solid(144 + 8 * cos(a), shrine.y + 8 - 8 * sin(a) + 1.34, -235, 2.11, 2.6, 'house')
  }
  return shrine
}

export function eastReefs(kit, { timed }) {
  const { g, rock, beam, solid } = kit
  timed(
    16,
    'Pearl Dive',
    ['coral', 'drum'],
    [
      [288, -348],
      [313, -393],
      [344, -402],
      [366, -367],
      [346, -331],
      [309, -315],
    ],
    0.72,
  )
  for (let j = 0; j < 9; j++) rock(g, 0xffebdc, 321 + j * 4, 5.8, -367 + 4 * sin(j), 2, 3.3, 2)
  const walls = timed(
    17,
    'Storm Chase',
    'cliff',
    [
      [314, -96],
      [333, -148],
      [361, -150],
      [365, -102],
      [389, -81],
      [416, -116],
    ],
    1.6,
  )
  for (let i = 1; i < walls.length - 2; i += 4) {
    const a = walls[i],
      b = walls[i + 1]
    const sideways = abs(a.z - b.z) > abs(a.x - b.x)
    const x = (a.x + b.x) / 2 + (sideways ? -6 : 0),
      z = (a.z + b.z) / 2 + (sideways ? 0 : -6),
      top = a.y + 10
    const p = solid(x, top, z, sideways ? 2 : 19, sideways ? 19 : 2, 'wall')
    beam(navy, x, top - 10, z, p.w, 20, p.d)
    beam(0x7fe0c4, x, top - 8, z, p.w + 0.1, 1.15, p.d + 0.1)
  }
}

export function marketAndKites(kit, { timed }) {
  const { g, mesh, solid, post, tie } = kit
  const market = timed(
    18,
    'Night Market',
    ['barge', 'pier'],
    [
      [101, 139],
      [133, 96],
      [179, 84],
      [206, 118],
      [182, 151],
      [142, 153],
    ],
    1.1,
  )
  for (const p of market.filter((_, i) => i % 3 === 0)) {
    solid(p.x, p.y + 5.44, p.z, 8.25, 6)
    for (const s of [-1, 1]) post(wood, p.x + 3 * s, p.z, p.y + 5.3, p.y)
    for (let j = -2; j <= 2; j++)
      for (const s of [-1, 1])
        mesh(
          g,
          drape(3, 5, (u, v) => {
            const hem = max(0, v - 0.84) / 0.16
            return [
              (j + u - 0.5) * 1.65,
              5.7 - 0.55 * min(1, v / 0.84) - hem * (0.26 + 0.16 * sin(u * PI)),
              s * 3.05 * min(1, v / 0.84),
            ]
          }),
          j % 2 ? foam : iColor(p),
          p.x,
          p.y,
          p.z,
        )
  }
  timed(
    19,
    'Sea Glass',
    ['raft', 'coral'],
    [
      [-105, 140],
      [-73, 103],
      [-32, 108],
      [-7, 142],
      [-45, 176],
    ],
    1,
  )
  const kite = timed(
    20,
    'Trade Winds',
    ['pier', 'raft'],
    [
      [-29, -383],
      [12, -417],
      [52, -422],
      [76, -380],
      [35, -365],
    ],
    1,
  )
  for (const p of kite.filter((_, i) => i % 4 === 0)) {
    tie([p.x + 3, p.y, p.z], [p.x + 8, p.y + 25, p.z + 6], foam)
    // A bowed diamond kite with a ribbon tail.
    for (const s of [-1, 1])
      mesh(
        g,
        drape(4, 6, (u, v) => {
          const wide = v < 0.36 ? v / 0.36 : (1 - v) / 0.64
          return [s * u * 3.3 * wide, 3.6 - 9 * v, 0.7 * (1 - u * u) * wide]
        }),
        s > 0 ? iColor(p) : foam,
        p.x + 8,
        p.y + 25,
        p.z + 6,
      )
    mesh(
      g,
      drape(14, 1, (u, v) => [
        0.9 * sin(u * 9) * u + (v - 0.5) * 0.5,
        -5.4 - 8 * u,
        0.6 * sin(u * 6),
      ]),
      hot,
      p.x + 8,
      p.y + 25,
      p.z + 6,
    )
  }
  return kite
}

export function sideClimbs(kit, shrine) {
  const { height, beam, post, tie, deck, arrow } = kit
  // Optional landmark routes use existing local construction styles. They
  // sit off the racing line and work without any stored powers.
  // Climb to Vila Sol’s clock from the last row of houses.
  deck(-219.8, 39.5, -149, 3.8, 'gallery', 0, foam)
  deck(-216.8, 41.25, -146, 3.1, 'gallery', 0, hot)
  // Sea stairs beside the port ship and a collapsed gangway to the wreck.
  for (const [x, y, z] of [
    [437, 5.35, 95],
    [432.8, 6.65, 91],
    [-392, 13.9, 143],
    [-394, 14.5, 134],
    [-387, 6.1, 104],
    [-382, 8, 102],
    [-379, 10, 110],
    [-384, 12, 118],
    [-390, 13.5, 120],
  ]) {
    deck(x, y, z, 4.7, 'pier', 0, sand)
  }
  // A shelf just behind the falls, with a narrow wooden approach.
  deck(-106, 38.6, -330, 7, 'cliff', 0, teal)
  deck(-105, 38.9, -324, 4.6, 'pier', 0, teal)
  // A canopy nest hung from the crown, and an escape from the lighthouse spiral.
  deck(12, 168.9, -61, 6, 'pier', 0, sand)
  tie([-1, 148, -48], [12, 168, -61], wood, 0.66)
  deck(-342, 128.1, 336, 5, 'gallery', 0, foam)
  deck(-350, 129.5, 341, 5, 'gallery', 0, foam)
  deck(-351, 130.2, 351, 5, 'gallery', 0, foam)
  // A side balcony over the lava after the first long wall run.
  deck(-264, 65.8, -291, 6, 'gallery', 0, hot)
  for (const k of [-1, 1]) tie([-255, 59, -298 + 2 * k], [-264, 65, -291 + 2 * k], hot, 0.42)
  // The market stalls and the fort both have a side climb.
  deck(120, 8.1, 112, 4.6, 'barge', 0, hot)
  deck(124, 10, 111, 3.8, 'barge', 1, sand)
  deck(-420, 25.1, -316, 6, 'temple', 0, navy)
  for (const s of [-1, 1]) beam(sand, -420 + s * 2.42, 26, -318.2, 1, 2, 1)
  // Climb the back of the sundial. The final jump lands on its stone rim.
  let previous
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 7
    const x = 144 - 10 * cos(a),
      z = -242 - 7 * sin(a),
      y = shrine.y + 2.3 + 1.85 * j
    const step = deck(x, y, z, 3.9, 'gallery', j, sand)
    if (previous && j % 2) arrow(previous, step, 0xf4c04c)
    previous = step
    post(0xc98259, x, z, y - 0.37, height(x, z), 1.65)
  }
  const ledge = deck(151, shrine.y + 16, -239, 4, 'gallery', 0, sand)
  arrow(ledge, { x: 144, z: -235 }, 0xf4c04c)
}
