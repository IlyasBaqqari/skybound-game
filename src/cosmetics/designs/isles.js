import {
  arms,
  boxes,
  ears,
  eyes,
  helmet,
  legs,
  neck,
  onChest,
  rucksack,
  sides,
  strap,
  trunk,
  visor,
} from '../robot.js'
import { hood } from './highland.js'

const { PI, cos, sin } = Math

// Beach kit: a peaked cap, a float vest and a life ring on the pack.
export function islander(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, {})
  legs(s, {})
  helmet(s, { size: [0.71, 0.66, 0.67], at: [0, 1.59, 0] })
  visor(s)
  ears(s, { band: false })
  eyes(s)
  hood(s)
  rucksack(s, { straps: false })
  s.on('head')
  s.block('trim', [0, 1.88, 0.01], [0.765, 0.12, 0.7], { r: 0.05, power: 4 })
  s.block('shell', [0, 1.955, 0.01], [0.66, 0.12, 0.6], { r: 0.058, power: 3.4 })
  s.ball('trim', [0, 2.015, 0.01], [0.04, 0.02, 0.04], { seg: 12, rows: 6 })
  // The peak curves down at both sides.
  s.loft(
    'plate',
    'z',
    [
      [-0.61, 0, 1.812, 0.2, 0.012, 3],
      [-0.58, 0, 1.822, 0.29, 0.02, 3.4],
      [-0.46, 0, 1.838, 0.375, 0.022, 4],
      [-0.3, 0, 1.848, 0.392, 0.024, 4],
      [-0.2, 0, 1.848, 0.38, 0.02, 4],
    ],
    { sub: 3, seg: 24 },
  )
  s.on('torso')
  s.ring('trim', [0, 1, 0.482], 0.171, 0.05, [0, 0, 0], { step: 2, seg: 12 })
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    s.block('plate', [0.171 * cos(a), 1 + 0.171 * sin(a), 0.482], [0.108, 0.075, 0.108], {
      r: 0.03,
      power: 2.6,
      turn: [0, 0, a],
    })
  }
  for (const k of sides) {
    // Vest panels with orange webbing and clips.
    const [x, y, z] = onChest(k * 0.175, 1.04, 0.01)
    s.block('plate', [x, y, z + 0.004], [0.2, 0.44, 0.06], {
      r: 0.028,
      power: 4,
      grooves: [0.33, -0.33],
      turn: [0, 0, -k * 0.05],
    })
    s.block('trim', [x, 1, z - 0.02], [0.21, 0.09, 0.034], { r: 0.012 })
    s.block('joint', [k * 0.05, 1, z - 0.022], [0.05, 0.062, 0.03], { r: 0.01 })
    strap(
      s,
      'trim',
      [
        [k * 0.16, 1.24],
        [k * 0.155, 1.3],
        [k * 0.15, 1.345],
      ],
      [0.04, 0.012],
    )
  }
}

// A brass-bound diving suit with twin tanks.
export function diver(s) {
  const box = boxes(s)
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'plate' })
  legs(s, { shaft: 'shell' })
  s.on('head')
  s.block('helm', [0, 1.62, 0], [0.82, 0.77, 0.76], { r: 0.29, power: 3, seg: 40, bulge: 0.04 })
  s.block('glass', [0, 1.612, -0.335], [0.55, 0.54, 0.2], { r: 0.095, power: 2.7, seg: 32 })
  s.ring('plate', [0, 1.612, -0.392], 0.293, [0.05, 0.042], [0, 0, 0], { step: 3, seg: 12 })
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * PI) / 4
    s.ball('steel', [0.293 * cos(a), 1.612 + 0.293 * sin(a), -0.436], [0.019, 0.019, 0.013], {
      seg: 10,
      rows: 5,
    })
  }
  eyes(s, { x: 0.12, y: 1.62, z: -0.436, size: [0.074, 0.125] })
  s.tube(
    'plate',
    [
      [0, 1.86, -0.34],
      [0, 1.99, -0.17],
      [0, 2.025, 0.03],
      [0, 1.96, 0.25],
      [0, 1.78, 0.38],
    ],
    [[0.05, 0.03]],
    { side: [1, 0, 0], power: 3, seg: 12 },
  )
  for (const k of sides) {
    s.ring('plate', [k * 0.402, 1.63, 0], 0.142, 0.032, [0, PI / 2, 0], { step: 2, seg: 10 })
    s.ball('glass', [k * 0.395, 1.63, 0], [0.03, 0.125, 0.125], { seg: 18 })
    for (const n of [-1, 1])
      s.block('plate', [k * 0.418, 1.63, n * 0.0], [0.016, 0.02, 0.27], {
        r: 0.007,
        turn: [n * 0.8, 0, 0],
      })
  }
  s.on('torso')
  // Bolted neck ring.
  s.band('plate', [0, 1.325, 0], [0.365, 0.3], [0.085, 0.1], { count: 18, step: 2 })
  s.band('joint', [0, 1.265, 0], [0.33, 0.255], [0.05, 0.06], { count: 18, step: 1 })
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * PI * 2
    s.ball('steel', [0.41 * cos(a) * 0.98, 1.328, 0.345 * sin(a)], [0.018, 0.018, 0.018], {
      seg: 8,
      rows: 5,
    })
  }
  strap(
    s,
    'joint',
    [
      [-0.29, 0.93],
      [0, 0.92],
      [0.29, 0.93],
    ],
    [0.036, 0.014],
    { side: [0, 1, 0] },
  )
  s.block('plate', onChest(0, 0.92, 0.024), [0.13, 0.1, 0.03], { r: 0.014 })
  // Pressure gauge.
  s.ring('steel', onChest(0.17, 1.12, 0.02), 0.05, 0.014, [0, 0, 0], { step: 1 })
  s.ball('light', onChest(0.17, 1.12, 0.012), [0.04, 0.04, 0.014], { seg: 14, rows: 6 })
  for (const k of sides) {
    s.block('base', [k * 0.155, 1.0, 0.35], [0.262, 0.74, 0.262], {
      r: 0.12,
      power: 2.2,
      seg: 24,
    })
    for (const y of [1.15, 0.86])
      s.block('plate', [k * 0.155, y, 0.35], [0.28, 0.065, 0.28], {
        r: 0.022,
        power: 2.2,
        seg: 24,
      })
    s.block('steel', [k * 0.155, 1.385, 0.35], [0.08, 0.08, 0.08], { r: 0.024, power: 2.2 })
    box('light', k * 0.155, 1.0, 0.482, 0.05, 0.16, 0.018, 0.008)
    s.tube(
      'trim',
      [
        [k * 0.155, 1.4, 0.35],
        [k * 0.26, 1.47, 0.36],
        [k * 0.4, 1.4, 0.24],
        [k * 0.405, 1.33, 0.06],
        [k * 0.345, 1.29, -0.12],
      ],
      0.036,
      { seg: 10, step: 5 },
    )
  }
}

// Feathered armour and a hooked beak.
export function macaw(s, index) {
  neck(s)
  trunk(s, { hem: 'plate' })
  arms(s, {})
  legs(s, { shaft: 'trim', heel: 'shell' })
  for (const k of sides) {
    const a = k * 0.415,
      x = k * 0.165
    s.on('arm' + k)
    s.block('plate', [a, 1.215, 0], [0.32, 0.2, 0.4], { r: 0.09, power: 3 })
    for (const [i, z] of [-0.125, 0, 0.125].entries())
      s.blade(
        'trim',
        [a + k * 0.1, 1.1, z],
        [0.14, 0.27, 0.05],
        [0, PI / 2, k * 0.1 * (i - 1) * 0],
        {},
      )
    s.on('shin' + k)
    for (const z of [-0.09, 0.05])
      s.blade('plate', [x + k * 0.135, 0.27, z], [0.12, 0.23, 0.035], [0, PI / 2, 0])
  }
  s.on('head')
  s.block('helm', [0, 1.626, 0], [0.79, 0.7, 0.72], { r: 0.19, power: 4, seg: 36 })
  s.block('glass', [0, 1.59, -0.295], [0.78, 0.35, 0.27], { r: 0.115, power: 3.8, seg: 36 })
  // The beak hooks down over a darker lower half.
  s.loft(
    'plate',
    'z',
    [
      [-0.36, 0, 1.54, 0.11, 0.1, 2.6],
      [-0.46, 0, 1.53, 0.096, 0.088, 2.4],
      [-0.55, 0, 1.485, 0.07, 0.07, 2.2],
      [-0.605, 0, 1.415, 0.038, 0.052, 2],
      [-0.6, 0, 1.36, 0.01, 0.018, 2],
    ],
    { sub: 5, seg: 18 },
  )
  s.loft(
    'joint',
    'z',
    [
      [-0.36, 0, 1.43, 0.08, 0.045, 2.4],
      [-0.46, 0, 1.425, 0.065, 0.036, 2.2],
      [-0.52, 0, 1.42, 0.03, 0.018, 2],
    ],
    { sub: 3, seg: 14 },
  )
  eyes(s, { x: 0.205, y: 1.615, z: -0.43, size: [0.205, 0.07], slant: 0.3 })
  for (const k of sides) {
    s.on('head')
    s.tube(
      'plate',
      [
        [k * 0.0, 1.69, -0.42],
        [k * 0.16, 1.735, -0.425],
        [k * 0.34, 1.81, -0.37],
        [k * 0.45, 1.9, -0.2],
      ],
      [
        [0.05, 0.04],
        [0.06, 0.045],
        [0.052, 0.036],
        [0.014, 0.012],
      ],
      { side: [0, 1, 0], power: 2.6, seg: 12 },
    )
    for (let j = 0; j < 4; j++) {
      const role = ['plate', 'trim', 'shell', 'plate'][j]
      s.on('head')
      s.blade(
        role,
        [k * (0.3 + 0.048 * j), 1.93 - j * 0.1, 0.12 + j * 0.012],
        [0.15, 0.54 - j * 0.05, 0.11],
        [0.5, 0, -k * 0.48],
      )
      s.on('torso')
      s.blade(
        role,
        [k * (0.512 - 0.082 * j), 1.3 - 0.117 * j, 0.415 + j * 0.012],
        [0.17, 0.86 - 0.081 * j, 0.065],
        [0, 0, -k * (0.93 - 0.09 * j)],
      )
      strap(
        s,
        role,
        [
          [k * 0.3, 1.29 - 0.118 * j],
          [k * 0.15, 1.215 - 0.118 * j],
          [k * 0.0, 1.125 - 0.118 * j],
        ],
        [0.058, 0.02],
        { side: [0, 1, 0], lift: 0.018 - j * 0.003, power: 2.4 },
      )
      if (index === 17)
        s.blade(
          'light',
          [k * (0.69 - 0.077 * j), 1.46 - 0.132 * j, 0.45],
          [0.07, 0.32, 0.035],
          [0, 0, -k * 0.92],
        )
    }
    s.on('torso')
    if (index === 18)
      s.blade('plate', [k * 0.62, 0.97, 0.47], [0.14, 0.82, 0.06], [0, 0, -k * 1.19])
  }
  s.on('torso')
  s.band('plate', [0, 1.345, 0], [0.335, 0.27], [0.12, 0.08], { count: 16 })
  s.block('base', [0, 1.01, 0.3], [0.56, 0.6, 0.23], { r: 0.1, power: 3.6 })
  s.block('plate', [0, 1.09, 0.43], [0.26, 0.26, 0.06], {
    r: 0.026,
    power: 6,
    turn: [0, 0, PI / 4],
  })
  s.block('light', [0, 1.09, 0.462], [0.18, 0.18, 0.06], {
    r: 0.026,
    power: 6,
    turn: [0, 0, PI / 4],
  })
  if (index === 18) sun(s)
}

function sun(s) {
  s.on('head')
  s.ring('plate', [0, 1.89, 0.371], 0.505, [0.042, 0.03], [0, 0, 0], { step: 4, seg: 10 })
  for (let j = 0; j < 11; j++) {
    const a = (j * PI) / 10,
      long = j % 2 ? 0.16 : 0.27
    s.blade(
      j % 2 ? 'light' : 'plate',
      [(0.53 + long / 2) * cos(a), 1.89 + (0.53 + long / 2) * sin(a), 0.372],
      [0.09, long, 0.04],
      [0, 0, a - PI / 2],
    )
  }
  s.block('light', [0, 1.86, -0.385], [0.14, 0.14, 0.07], {
    r: 0.024,
    power: 6,
    turn: [0, 0, PI / 4],
  })
}
