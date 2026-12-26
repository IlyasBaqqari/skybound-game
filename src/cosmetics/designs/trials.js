import {
  sides,
  belt,
  boots,
  core,
  goggles,
  hands,
  jacket,
  scarf,
  skull,
  sleeves,
  trousers,
} from '../figure.js'
import { helmet } from './highland.js'

// A lightning bolt as a pointed ribbon.
function bolt(s, role, at, size, turn = [0, 0, 0]) {
  const p = [
    [0.32, 1],
    [-0.42, 0.02],
    [0.02, 0.06],
    [-0.3, -1],
    [0.46, 0.2],
    [0.04, 0.16],
  ]
  const pts = [],
    faces = []
  for (const z of [0, 0.012]) for (const [x, y] of p) pts.push([x * size * 0.6, y * size, z])
  const cap = [0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]
  // Flat faces keep their own corners, so the edge stays crisp.
  const front = p.map(([x, y]) => [x * size * 0.6, y * size, 0.012])
  for (let i = 0; i < 6; i++) {
    const n = (i + 1) % 6
    faces.push(i, n, i + 6, n, n + 6, i + 6)
  }
  s.patch(role, pts, faces, { at, turn })
  s.patch(role, front, cap, { at, turn })
}

// A studded jacket with a bolt on the back, ripped jeans and a tall mohawk.
export function rebel(s) {
  trousers(s, 'base', { fit: 0.006, end: 0.2, fold: 0.005 })
  boots(s, { upper: 'trim', sole: 'plate', cap: 'plate', cuff: 'base', top: 0.24, wide: 1.06 })
  core(s, 'plate', { from: 0.94, to: 1.6, puff: 0.006 })
  jacket(s, 'shell', { hem: 1.03, puff: 0.022, top: 1.5 })
  s.on('torso')
  s.tube(
    'plate',
    [
      [0, 1.46, -0.135],
      [0, 1.33, -0.158],
      [0, 1.18, -0.146],
      [0, 1.05, -0.138],
    ],
    [
      [0.05, 0.012],
      [0.034, 0.012],
      [0.024, 0.012],
      [0.02, 0.012],
    ],
    { side: [1, 0, 0], power: 4 },
  )
  belt(s, 'shell', 1.04, 0.04, { puff: 0.03, t: 0.022 })
  belt(s, 'pack', 0.985, 0.032, { puff: 0.018, t: 0.012 })
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    s.ball(
      'steel',
      [0.18 * Math.cos(a), 0.985, (Math.sin(a) < 0 ? 0.138 : 0.148) * Math.sin(a)],
      [0.009, 0.009, 0.009],
      { seg: 6, rows: 4 },
    )
  }
  bolt(s, 'light', [0, 1.245, 0.15], 0.125, [-0.02, 0, -0.18])
  // A turned-up collar.
  for (const k of sides) {
    s.tube(
      'trim',
      [
        [k * 0.045, 1.42, -0.15],
        [k * 0.108, 1.505, -0.08],
        [k * 0.112, 1.555, 0.03],
        [0, 1.57, 0.108],
      ],
      [
        [0.014, 0.008],
        [0.036, 0.01],
        [0.046, 0.01],
        [0.044, 0.01],
      ],
      { side: [0, 1, 0.2], power: 3, step: 6 },
    )
    s.on('arm' + k)
    // Shoulder studs and an armband.
    for (let i = 0; i < 3; i++)
      for (let j = -1; j <= 1; j++) {
        const x = 0.184 + i * 0.026
        s.loft(
          'steel',
          'y',
          [
            [0, 0, 0, 0.0095, 0.0095],
            [0.024, 0, 0, 0.001, 0.001],
          ],
          {
            at: [k * x, 1.517 - i * i * 0.0085 - Math.abs(j) * 0.009, j * 0.036 + 0.004],
            turn: [j * 0.35, 0, -k * i * 0.35],
            seg: 7,
            sub: 1,
          },
        )
      }
    s.band('trim', [k * 0.215, 1.3, 0.005], [0.07, 0.078], [0.04, 0.012], { count: 12 })
    s.on('leg' + k)
    s.slab('skin', [k * 0.1, 0.56, -0.074], [0.066, 0.02, 0.018])
    s.on('shin' + k)
    s.slab('skin', [k * 0.1, 0.47, -0.058], [0.07, 0.024, 0.018])
  }
  sleeves(s, 'shell', { fit: 0.018, end: 0.99, cuff: 'trim', fold: 0.005 })
  hands(s, 'base', { bulk: 0.004, tips: 'skin' })
  // Chain at the hip.
  s.on('torso')
  s.tube(
    'steel',
    [
      [0.14, 0.965, -0.09],
      [0.2, 0.87, -0.02],
      [0.15, 0.96, 0.1],
    ],
    [0.005, 0.005],
    { seg: 6, step: 8 },
  )
  skull(s)
  s.on('head')
  s.ball('base', [0, 1.79, 0.016], [0.121, 0.148, 0.138], {
    from: 1,
    to: -0.05,
    turn: [0.3, 0, 0],
    seg: 20,
  })
  for (let i = 0; i < 11; i++) {
    const t = i / 10,
      a = -0.62 + t * 2.45,
      r = 0.135
    const root = [0, 1.79 + r * Math.cos(a), 0.016 + r * Math.sin(a)]
    const long = 0.13 + 0.07 * Math.sin(t * Math.PI)
    s.feather(
      i % 3 === 1 ? 'light' : 'trim',
      root,
      [
        0.006 * (i % 2 ? 1 : -1),
        root[1] + long * Math.cos(a - 0.12),
        root[2] + long * Math.sin(a - 0.12) + 0.03,
      ],
      0.038,
      { side: [0, -Math.sin(a), Math.cos(a)], bow: [0, 0, 0.004], sway: () => 0.018 },
    )
  }
  goggles(s, { frame: 'trim', lens: 'light', band: 'base', y: 1.776 })
  s.tube(
    'base',
    [
      [-0.03, 1.688, -0.113],
      [0.004, 1.683, -0.122],
      [0.04, 1.698, -0.108],
    ],
    [0.003, 0.004, 0.002],
  )
  s.ring('steel', [0.128, 1.722, 0.01], 0.013, 0.003, [0, 1.2, 0], { step: 1 })
}

// Fluted plate, a crested great helm and a swallowtail cloak.
export function knight(s) {
  trousers(s, 'base', { fit: 0.006, end: 0.3, fold: 0.002 })
  core(s, 'base', { from: 0.8, to: 1.6, puff: 0.006 })
  // Breastplate: a ridge in front, a waist and flared faulds.
  core(s, 'shell', {
    from: 1.02,
    to: 1.5,
    puff: (y) => 0.02 + 0.016 * Math.exp(-(((y - 1.32) / 0.1) ** 2)),
  })
  s.on('torso')
  s.tube(
    'plate',
    [
      [0, 1.47, -0.115],
      [0, 1.34, -0.176],
      [0, 1.18, -0.15],
      [0, 1.05, -0.134],
    ],
    [
      [0.008, 0.008],
      [0.011, 0.012],
      [0.009, 0.01],
      [0.005, 0.005],
    ],
  )
  for (const [i, y] of [1.03, 0.985, 0.94].entries())
    belt(s, i % 2 ? 'steel' : 'shell', y, 0.054, { puff: 0.026 + i * 0.012, t: 0.016 })
  belt(s, 'plate', 1.055, 0.026, { puff: 0.03, t: 0.016 })
  // Tabard in front, cloak behind.
  s.tube(
    'trim',
    [
      [0, 1.03, -0.172],
      [0, 0.85, -0.185],
      [0, 0.68, -0.19],
    ],
    [
      [0.055, 0.007],
      [0.062, 0.007],
      [0.07, 0.006],
    ],
    { side: [1, 0, 0], power: 4, step: 6 },
  )
  s.slab('plate', [0, 0.87, -0.193], [0.05, 0.05, 0.01], [0, 0, Math.PI / 4])
  const pts = [],
    rows = 16,
    seg = 24
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    for (let j = 0; j < seg * 2; j++) {
      const front = j < seg,
        u = (front ? j / (seg - 1) : (seg * 2 - 1 - j) / (seg - 1)) * 2 - 1
      const width = 0.17 + 0.085 * t,
        cut = t > 0.72 ? 0.13 * (1 - Math.abs(u)) * ((t - 0.72) / 0.28) : 0
      pts.push([
        u * width,
        1.475 - 0.86 * t + cut + 0.02 * (1 - u * u) * (1 - t),
        0.152 +
          0.055 * t ** 0.6 +
          0.012 * Math.sin(u * 9 + 1) * Math.min(1, t * 2) -
          0.045 * u * u * (1 - t) +
          (front ? 0.004 : -0.004),
      ])
    }
  }
  const loose = (_, y) => Math.max(0, 1.42 - y) * 0.85
  s.sheet('trim', pts, seg * 2, { sway: loose })
  // Heraldry: a gold chevron and star, and a gold edge.
  for (const k of sides) {
    s.tube(
      'plate',
      [
        [k * 0.13, 1.06, 0.215],
        [k * 0.065, 1.13, 0.226],
        [0, 1.2, 0.228],
      ],
      [0.017, 0.006],
      { side: [0, 1, 0], power: 4, sway: loose },
    )
    s.ball('plate', [k * 0.15, 1.475, 0.11], [0.03, 0.03, 0.022], { seg: 12, rows: 6 })
  }
  for (let i = 0; i < 4; i++)
    s.feather(
      'plate',
      [0, 1.29, 0.222],
      [0.06 * Math.sin((i * Math.PI) / 2), 1.29 + 0.06 * Math.cos((i * Math.PI) / 2), 0.222],
      0.018,
      { sway: loose },
    )
  sleeves(s, 'base', { fit: 0.004, end: 0.96, fold: 0.001 })
  hands(s, 'steel', { bulk: 0.008, cuff: 'shell' })
  boots(s, { upper: 'shell', cap: 'steel', cuff: 'plate', lace: '', top: 0.1 })
  for (const k of sides) {
    const x = k * 0.212
    s.on('arm' + k)
    // Three overlapping plates on each shoulder.
    for (let j = 0; j < 3; j++)
      s.ball(
        j === 1 ? 'steel' : 'shell',
        [k * (0.226 + j * 0.006), 1.452 - j * 0.044, 0.005],
        [0.088 - j * 0.004, 0.07, 0.098 - j * 0.006],
        { from: 1, to: -0.02, turn: [0, 0, -k * 0.35], seg: 16, rows: 7 },
      )
    s.band('plate', [k * 0.228, 1.45, 0.005], [0.089, 0.099], [0.012, 0.01], {
      count: 12,
      lift: (a) => -k * 0.032 * Math.cos(a),
    })
    s.on('fore' + k)
    s.ball('plate', [x + k * 0.012, 1.165, 0.022], [0.05, 0.048, 0.05], { seg: 12, rows: 8 })
    s.loft(
      'shell',
      'y',
      [
        [0.99, x, 0, 0.044, 0.05],
        [1.06, x, 0.001, 0.051, 0.057],
        [1.12, x, 0.003, 0.053, 0.059],
      ],
      { seg: 14 },
    )
    s.on('leg' + k)
    s.loft(
      'shell',
      'y',
      [
        [0.56, k * 0.102, -0.002, 0.075, 0.085],
        [0.68, k * 0.101, -0.002, 0.086, 0.1],
        [0.8, k * 0.104, 0, 0.092, 0.108],
        [0.84, k * 0.106, 0, 0.088, 0.1],
      ],
      { seg: 16 },
    )
    s.on('shin' + k)
    s.ball('plate', [k * 0.101, 0.497, -0.034], [0.062, 0.062, 0.058], { seg: 14, rows: 8 })
    s.feather('plate', [k * 0.15, 0.5, -0.01], [k * 0.2, 0.52, 0.035], 0.036, { side: [0, 1, 0] })
    s.loft(
      'shell',
      'y',
      [
        [0.09, k * 0.1, 0.014, 0.058, 0.064],
        [0.2, k * 0.1, 0.012, 0.056, 0.062],
        [0.35, k * 0.102, 0.014, 0.068, [0.07, 0.078]],
        [0.44, k * 0.102, 0.006, 0.06, 0.064],
      ],
      { seg: 16 },
    )
    s.tube(
      'steel',
      [
        [k * 0.1, 0.42, -0.058],
        [k * 0.1, 0.3, -0.06],
        [k * 0.1, 0.13, -0.05],
      ],
      [0.007, 0.01],
    )
  }
  // The helm.
  s.on('head')
  s.loft(
    'shell',
    'y',
    [
      [1.545, 0, 0.004, 0.105, 0.11],
      [1.58, 0, 0.0, 0.1, [0.112, 0.106]],
      [1.68, 0, 0, 0.122, [0.15, 0.13]],
      [1.77, 0, 0.004, 0.135, [0.156, 0.146]],
      [1.85, 0, 0.008, 0.134, [0.14, 0.146]],
      [1.915, 0, 0.012, 0.1, [0.104, 0.112]],
      [1.955, 0, 0.014, 0.045, 0.05],
      [1.965, 0, 0.014, 0.008, 0.008],
    ],
    { seg: 28, sub: 4 },
  )
  // A dark slit under a gold brow, with breaths below.
  s.tube(
    'glass',
    [
      [-0.12, 1.79, -0.075],
      [-0.07, 1.785, -0.135],
      [0, 1.783, -0.159],
      [0.07, 1.785, -0.135],
      [0.12, 1.79, -0.075],
    ],
    [0.014, 0.012],
    { side: [0, 1, 0], power: 3 },
  )
  s.tube(
    'light',
    [
      [-0.085, 1.785, -0.122],
      [0, 1.783, -0.162],
      [0.085, 1.785, -0.122],
    ],
    [0.0045, 0.012],
    { side: [0, 1, 0] },
  )
  s.tube(
    'plate',
    [
      [-0.135, 1.825, -0.055],
      [-0.07, 1.812, -0.143],
      [0, 1.808, -0.164],
      [0.07, 1.812, -0.143],
      [0.135, 1.825, -0.055],
    ],
    [0.012, 0.01],
    { side: [0, 1, 0], power: 3 },
  )
  s.tube(
    'plate',
    [
      [0, 1.94, -0.075],
      [0, 1.85, -0.148],
      [0, 1.74, -0.17],
      [0, 1.6, -0.13],
    ],
    [
      [0.008, 0.008],
      [0.013, 0.012],
      [0.015, 0.014],
      [0.008, 0.008],
    ],
  )
  for (const k of sides)
    for (let i = 0; i < 6; i++)
      s.ball(
        'glass',
        [
          k * (0.034 + (i % 3) * 0.022),
          1.715 - Math.floor(i / 3) * 0.03,
          -0.146 + (i % 3) * 0.012 + (i > 2 ? 0.006 : 0),
        ],
        [0.007, 0.007, 0.007],
        { seg: 6, rows: 4 },
      )
  s.band('plate', [0, 1.555, 0.004], [0.112, 0.116], [0.022, 0.018])
  // A swept plume.
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    s.feather(
      i % 3 === 1 ? 'plate' : 'trim',
      [0, 1.955 - t * t * 0.05, -0.05 + t * 0.15],
      [0.012 * (i % 2 ? 1 : -1), 2.09 - t * 0.2, 0.1 + t * 0.24],
      0.042,
      {
        side: [0, 0.6, -0.8],
        bow: [0, 0.045, 0.01],
        sway: (_, y, z) => Math.max(0, z - 0.02) * 0.4,
      },
    )
  }
}

// A pressure suit with a clear dome, ribbed joints and an orbital ring.
export function stardust(s) {
  trousers(s, 'shell', { fit: 0.026, end: 0.26, fold: 0.006 })
  core(s, 'shell', { from: 0.94, to: 1.55, puff: 0.032, fold: 0.004, sub: 5 })
  core(s, 'base', { from: 1.48, to: 1.66, puff: 0.02 })
  boots(s, { upper: 'shell', cap: 'trim', cuff: 'trim', lace: '', top: 0.31, wide: 1.16 })
  sleeves(s, 'shell', { fit: 0.028, end: 0.98, cuff: 'trim', fold: 0.005 })
  hands(s, 'trim', { bulk: 0.011 })
  belt(s, 'trim', 1.0, 0.05, { puff: 0.04, t: 0.024 })
  s.on('torso')
  s.slab('base', [0, 1.27, -0.172], [0.15, 0.11, 0.05], [0.06, 0, 0])
  for (const [i, role] of ['light', 'plate', 'trim'].entries())
    s.ball(role, [-0.045 + i * 0.045, 1.295, -0.2], [0.013, 0.013, 0.009], { seg: 10, rows: 5 })
  s.slab('plate', [0, 1.248, -0.196], [0.11, 0.02, 0.012])
  for (const k of sides) {
    s.on('arm' + k)
    for (const y of [1.4, 1.375, 1.35])
      s.band(y === 1.375 ? 'trim' : 'shell', [k * 0.215, y, 0.005], [0.085, 0.095], [0.02, 0.018], {
        count: 12,
        power: 2,
      })
    s.on('leg' + k)
    for (const y of [0.6, 0.575])
      s.band('trim', [k * 0.103, y, 0], [0.094, 0.106], [0.018, 0.014], { count: 12, power: 2 })
    s.on('shin' + k)
    s.ball('plate', [k * 0.102, 0.49, -0.06], [0.05, 0.056, 0.042], { seg: 14, rows: 8 })
    s.on('torso')
    // Life support: two glowing cells either side of a console.
    s.loft(
      'plate',
      'y',
      [
        [1.03, k * 0.105, 0.2, 0.02, 0.02],
        [1.05, k * 0.105, 0.2, 0.042, 0.045],
        [1.34, k * 0.105, 0.2, 0.042, 0.045],
        [1.38, k * 0.105, 0.2, 0.018, 0.02],
      ],
      { seg: 14 },
    )
    s.band('light', [k * 0.105, 1.2, 0.2], [0.045, 0.048], [0.1, 0.008], { count: 12 })
    s.tube(
      'trim',
      [
        [k * 0.09, 1.37, 0.21],
        [k * 0.16, 1.47, 0.2],
        [k * 0.155, 1.56, 0.1],
      ],
      [0.014, 0.014],
      { step: 6 },
    )
  }
  s.slab('shell', [0, 1.22, 0.185], [0.15, 0.32, 0.13], [0, 0, 0], { power: 4 })
  s.ring('light', [0, 1.26, 0.255], 0.044, 0.007, [0, 0, 0])
  bolt(s, 'light', [0, 1.26, 0.25], 0.032)
  s.slab('trim', [0, 1.12, 0.254], [0.09, 0.03, 0.014])
  s.band('trim', [0, 1.565, 0.006], [0.132, 0.136], [0.055, 0.036])
  s.on('head')
  skull(s, 'base', { ears: false, nose: false })
  // The dome is dark glass over a shell, so it needs no blending.
  s.ball('shell', [0, 1.775, 0.02], [0.178, 0.188, 0.176], { seg: 28, rows: 14 })
  s.ball('glass', [0, 1.77, -0.03], [0.156, 0.142, 0.152], { seg: 28, rows: 12 })
  s.tube(
    'plate',
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2
      return [0.158 * Math.cos(a), 1.772 + 0.144 * Math.sin(a), -0.068 + 0.012 * Math.cos(a * 2)]
    }),
    [0.012, 0.012],
    { closed: true, step: 2 },
  )
  s.tube(
    'light',
    [
      [-0.092, 1.85, -0.128],
      [-0.05, 1.872, -0.146],
      [-0.012, 1.878, -0.15],
    ],
    [0.004, 0.007, 0.002],
  )
  for (const k of sides) {
    s.loft(
      'trim',
      'x',
      [
        [k * 0.16, 1.765, 0.03, 0.05, 0.05],
        [k * 0.186, 1.765, 0.03, 0.05, 0.05],
        [k * 0.196, 1.765, 0.03, 0.03, 0.03],
      ],
      { seg: 16 },
    )
    s.ball('light', [k * 0.197, 1.765, 0.03], [0.007, 0.018, 0.018], { seg: 10, rows: 5 })
  }
  s.tube(
    'steel',
    [
      [0.165, 1.86, 0.06],
      [0.185, 1.97, 0.09],
    ],
    0.004,
  )
  s.ball('light', [0.186, 1.985, 0.092], [0.014, 0.014, 0.014], { seg: 10, rows: 6 })
  // A tilted ring with a moon on it.
  const orbit = (a) => [
    0.27 * Math.cos(a),
    1.79 + 0.075 * Math.cos(a) + 0.03 * Math.sin(a),
    0.02 + 0.27 * Math.sin(a),
  ]
  s.tube(
    'plate',
    Array.from({ length: 24 }, (_, i) => orbit((i / 24) * Math.PI * 2)),
    [0.011, 0.004],
    { closed: true, side: [1, 0, 1], step: 2, power: 3 },
  )
  s.ball('trim', orbit(2.2), [0.026, 0.026, 0.026], { seg: 12, rows: 8 })
}

// A fox hood with tall ears, a pale ruff and a great brush of a tail.
export function fox(s) {
  trousers(s, 'base', { fit: 0.012, end: 0.28, fold: 0.004 })
  boots(s, { upper: 'base', cap: 'light', cuff: 'trim', lace: '', top: 0.3 })
  jacket(s, 'shell', { hem: 0.97, puff: 0.022 })
  belt(s, 'base', 0.975, 0.05, { puff: 0.028, t: 0.022 })
  s.on('torso')
  s.tube(
    'plate',
    [
      [0, 1.46, -0.13],
      [0, 1.33, -0.158],
      [0, 1.18, -0.146],
      [0, 1.02, -0.14],
    ],
    [
      [0.07, 0.012],
      [0.066, 0.012],
      [0.045, 0.012],
      [0.028, 0.012],
    ],
    { side: [1, 0, 0], power: 3 },
  )
  sleeves(s, 'shell', { fit: 0.018, fore: 'base', end: 0.97, cuff: 'light' })
  hands(s, 'base', { bulk: 0.007 })
  for (const k of sides) {
    // Neon piping over the shoulders and down the back.
    s.tube(
      'light',
      [
        [k * 0.1, 1.49, 0.108],
        [k * 0.12, 1.36, 0.152],
        [k * 0.07, 1.2, 0.14],
        [k * 0.1, 1.02, 0.142],
      ],
      0.0055,
      { step: 6 },
    )
    s.on('shin' + k)
    s.band('light', [k * 0.102, 0.42, 0.012], [0.07, 0.079], [0.012, 0.01], { count: 12 })
    s.on('torso')
  }
  // Fur collar.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2,
      c = Math.cos(a),
      d = Math.sin(a)
    s.feather(
      i % 2 ? 'plate' : 'trim',
      [0.075 * c, 1.565, 0.004 + 0.075 * d],
      [0.17 * c, 1.49 - 0.022 * (i % 2), 0.006 + 0.15 * d],
      0.036,
      { side: [-d, 0, c], bow: [0, 0.018, 0] },
    )
  }
  // The tail swings from the belt: a full brush with a pale tip.
  const path = [
    [0, 1.0, 0.14],
    [0.02, 0.93, 0.27],
    [0.05, 0.78, 0.36],
    [0.08, 0.62, 0.41],
    [0.1, 0.5, 0.5],
    [0.11, 0.45, 0.62],
  ]
  const swing = (_, y) => Math.max(0, 1.0 - y) * 0.42
  s.tube('shell', path.slice(0, 5), [0.036, 0.075, 0.108, 0.108, 0.082], {
    seg: 14,
    step: 6,
    sway: swing,
  })
  s.tube(
    'plate',
    path.slice(3),
    [
      [0.104, 0.104],
      [0.086, 0.086],
      [0.004, 0.004],
    ],
    { seg: 14, step: 6, sway: swing },
  )
  for (let i = 0; i < 16; i++) {
    const t = 0.2 + (i / 16) * 0.72,
      n = Math.min(4, Math.floor(t * 5)),
      f = t * 5 - n,
      a = i * 2.4
    const p = path[n].map((v, j) => v + (path[n + 1][j] - v) * f),
      r = [0.05, 0.085, 0.1, 0.095, 0.07][n]
    s.feather(
      t > 0.66 ? 'plate' : i % 3 ? 'shell' : 'trim',
      [p[0] + r * Math.cos(a) * 0.8, p[1] + r * Math.sin(a) * 0.6, p[2]],
      [p[0] + r * Math.cos(a) * 1.5, p[1] + r * Math.sin(a) * 1.1 - 0.05, p[2] + 0.1],
      0.04,
      { sway: swing },
    )
  }
  // The mask: a long muzzle, slanted eyes and cheek ruffs.
  s.on('head')
  s.loft(
    'shell',
    'y',
    [
      [1.555, 0, 0.006, 0.09, 0.094],
      [1.62, 0, 0, 0.108, [0.112, 0.114]],
      [1.69, 0, 0.002, 0.13, [0.132, 0.134]],
      [1.77, 0, 0.006, 0.139, [0.136, 0.148]],
      [1.85, 0, 0.012, 0.13, [0.126, 0.144]],
      [1.915, 0, 0.014, 0.092, [0.092, 0.108]],
      [1.945, 0, 0.014, 0.012, 0.014],
    ],
    { seg: 26, sub: 4 },
  )
  s.loft(
    'shell',
    'z',
    [
      [-0.09, 0, 1.748, 0.088, 0.058],
      [-0.16, 0, 1.738, 0.058, 0.044],
      [-0.24, 0, 1.728, 0.036, 0.029],
      [-0.285, 0, 1.726, 0.018, 0.017],
    ],
    { seg: 16 },
  )
  s.loft(
    'plate',
    'z',
    [
      [-0.08, 0, 1.698, 0.088, 0.05],
      [-0.155, 0, 1.7, 0.058, 0.031],
      [-0.235, 0, 1.704, 0.034, 0.018],
      [-0.27, 0, 1.707, 0.014, 0.009],
    ],
    { seg: 16 },
  )
  for (const k of sides)
    s.ball('plate', [k * 0.066, 1.695, -0.082], [0.066, 0.05, 0.066], { seg: 14, rows: 8 })
  s.ball('glass', [0, 1.74, -0.284], [0.022, 0.016, 0.016], { seg: 10, rows: 6 })
  for (const k of sides) {
    s.tube(
      'glass',
      [
        [k * 0.03, 1.775, -0.13],
        [k * 0.066, 1.797, -0.128],
        [k * 0.112, 1.823, -0.086],
      ],
      [
        [0.008, 0.008],
        [0.02, 0.012],
        [0.004, 0.004],
      ],
    )
    s.tube(
      'light',
      [
        [k * 0.042, 1.783, -0.138],
        [k * 0.068, 1.797, -0.138],
        [k * 0.094, 1.811, -0.115],
      ],
      [
        [0.004, 0.004],
        [0.009, 0.006],
        [0.003, 0.003],
      ],
    )
    for (let i = 0; i < 4; i++)
      s.feather(
        i % 2 ? 'trim' : 'plate',
        [k * 0.095, 1.73 - i * 0.022, -0.07 + i * 0.02],
        [k * (0.19 - i * 0.012), 1.7 - i * 0.045, 0.0 + i * 0.03],
        0.027,
        { side: [0, 1, 0.3] },
      )
    // Ears with dark backs and glowing linings.
    s.tube(
      'shell',
      [
        [k * 0.082, 1.88, 0.015],
        [k * 0.112, 1.98, 0.025],
        [k * 0.135, 2.11, 0.05],
      ],
      [
        [0.056, 0.03],
        [0.042, 0.02],
        [0.004, 0.004],
      ],
      { side: [1, 0, 0.35], step: 6 },
    )
    s.tube(
      'light',
      [
        [k * 0.088, 1.915, -0.012],
        [k * 0.111, 1.98, 0.004],
        [k * 0.127, 2.055, 0.03],
      ],
      [
        [0.026, 0.006],
        [0.021, 0.006],
        [0.003, 0.003],
      ],
      { side: [1, 0, 0.35] },
    )
    s.tube(
      'base',
      [
        [k * 0.12, 2.025, 0.037],
        [k * 0.137, 2.118, 0.053],
      ],
      [
        [0.03, 0.019],
        [0.004, 0.004],
      ],
      { side: [1, 0, 0.35] },
    )
  }
}

// A racing suit built like a ray: gill lights, fins on every limb and a swept helm.
export function deepCurrent(s) {
  trousers(s, 'base', { fit: 0.004, end: 0.2, fold: 0.001 })
  core(s, 'shell', { from: 0.97, to: 1.56, puff: 0.012 })
  core(s, 'base', { from: 1.48, to: 1.66, puff: 0.014 })
  core(s, 'base', { from: 1.02, to: 1.24, puff: 0.0145 })
  boots(s, { upper: 'shell', cap: 'trim', cuff: 'trim', lace: '', top: 0.36 })
  sleeves(s, 'shell', { fit: 0.007, fore: 'base', end: 0.95, cuff: 'trim', fold: 0.001 })
  hands(s, 'trim', { bulk: 0.004 })
  belt(s, 'trim', 0.985, 0.036, { puff: 0.018, t: 0.014 })
  for (const k of sides) {
    s.on('torso')
    // Gills along the ribs, front and back.
    for (let i = 0; i < 4; i++) {
      const y = 1.36 - i * 0.052
      s.tube(
        'light',
        [
          [k * 0.055, y - 0.012, 0.142 - i * 0.004],
          [k * 0.12, y + 0.008, 0.128 - i * 0.004],
          [k * 0.17, y - 0.004, 0.066],
        ],
        [0.005, 0.0075, 0.002],
      )
      s.tube(
        'light',
        [
          [k * 0.06, y - 0.012, -0.145 + i * 0.006],
          [k * 0.12, y + 0.008, -0.128 + i * 0.006],
          [k * 0.17, y - 0.004, -0.066],
        ],
        [0.004, 0.006, 0.002],
      )
    }
    s.on('fore' + k)
    s.feather('trim', [k * 0.24, 1.13, 0.02], [k * 0.33, 0.96, 0.13], 0.05, {
      side: [0, 1, 0.4],
      bow: [k * 0.02, 0.02, 0.02],
    })
    s.band('light', [k * 0.212, 1.03, 0.001], [0.044, 0.051], [0.012, 0.008], { count: 10 })
    s.on('shin' + k)
    s.feather('trim', [k * 0.15, 0.36, 0.05], [k * 0.22, 0.13, 0.19], 0.058, {
      side: [0, 1, 0.3],
      bow: [k * 0.015, 0.03, 0.02],
    })
    s.tube(
      'light',
      [
        [k * 0.165, 0.32, 0.0],
        [k * 0.158, 0.2, 0.02],
        [k * 0.155, 0.11, 0.04],
      ],
      0.005,
    )
    s.on('arm' + k)
    s.ball('trim', [k * 0.219, 1.455, 0.005], [0.074, 0.058, 0.083], {
      from: 1,
      to: -0.1,
      turn: [0, 0, -k * 0.42],
      seg: 16,
    })
  }
  // One tall fin down the spine.
  s.on('torso')
  const pts = [],
    seg = 12
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      reach = 0.02 + 0.17 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8 * (1 - t * 0.35)
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2
      pts.push([
        (0.016 * (0.6 - 0.4 * Math.cos(a)) + 0.002) * Math.sin(a),
        1.47 - t * 0.46 - 0.075 * (0.5 - 0.5 * Math.cos(a)) * 1,
        0.115 + reach * (0.5 - 0.5 * Math.cos(a)),
      ])
    }
  }
  s.sheet('trim', pts, seg)
  s.tube(
    'light',
    [
      [0, 1.42, 0.17],
      [0, 1.28, 0.27],
      [0, 1.12, 0.268],
      [0, 1.0, 0.18],
    ],
    [0.004, 0.008, 0.007, 0.003],
    { step: 6 },
  )
  helmet(s, { shell: 'shell', visor: 'glass', chin: 'base' })
  s.on('head')
  s.tube(
    'light',
    [
      [-0.13, 1.79, -0.05],
      [-0.075, 1.812, -0.137],
      [0, 1.82, -0.158],
      [0.075, 1.812, -0.137],
      [0.13, 1.79, -0.05],
    ],
    0.0045,
  )
  s.feather('trim', [0, 1.92, -0.09], [0, 2.0, 0.28], 0.06, {
    side: [0, 1, -0.3],
    bow: [0, 0.03, 0],
  })
  for (const k of sides)
    s.feather('trim', [k * 0.12, 1.76, 0.0], [k * 0.2, 1.8, 0.24], 0.04, {
      side: [0, 1, -0.2],
      bow: [k * 0.02, 0, 0],
    })
}

// The ronin: horned helmet, lacquered plates laced in crimson, a mask and long tails.
export function ronin(s) {
  trousers(s, 'base', { fit: 0.03, end: 0.3, fold: 0.007 })
  core(s, 'base', { from: 0.92, to: 1.58, puff: 0.012 })
  boots(s, { upper: 'base', cap: 'plate', cuff: '', lace: '', top: 0.3 })
  // Cuirass in laced rows.
  for (const [i, y] of [1.41, 1.355, 1.3, 1.245, 1.19, 1.135, 1.08].entries()) {
    belt(s, 'shell', y, 0.058, { puff: 0.025, t: 0.018 })
    if (i % 2) belt(s, 'trim', y - 0.028, 0.009, { puff: 0.032, t: 0.012 })
  }
  belt(s, 'trim', 1.03, 0.06, { puff: 0.03, t: 0.03, power: 2 })
  belt(s, 'plate', 1.03, 0.014, { puff: 0.045, t: 0.01 })
  s.on('torso')
  s.ball('trim', [0, 1.035, 0.165], [0.042, 0.034, 0.028], { seg: 12, rows: 6 })
  // Skirt plates hang all the way round.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 2,
      c = Math.cos(a),
      d = Math.sin(a)
    for (let row = 0; row < 4; row++) {
      const y = 0.965 - row * 0.056,
        r = 1 + row * 0.055
      s.slab(
        row === 3 ? 'trim' : 'shell',
        [0.186 * c * r, y, 0.15 * d * r],
        [0.128, row === 3 ? 0.022 : 0.056, 0.016],
        [0, Math.atan2(c * 0.8, d), 0],
        { skirt: (_, y) => 0.98 - y },
      )
    }
  }
  // A glowing crest cut into the back.
  s.ring('light', [0, 1.26, 0.162], 0.062, 0.007, [0, 0, 0])
  s.tube(
    'light',
    [
      [-0.05, 1.225, 0.164],
      [0, 1.31, 0.168],
      [0.05, 1.225, 0.164],
    ],
    0.006,
  )
  for (const k of sides) {
    s.on('arm' + k)
    // Square shoulder guards.
    for (let j = 0; j < 4; j++) {
      s.tube(
        j === 3 ? 'plate' : 'shell',
        [
          [k * (0.262 + j * 0.017), 1.475 - j * 0.052, -0.092],
          [k * (0.288 + j * 0.017), 1.482 - j * 0.052, 0.005],
          [k * (0.262 + j * 0.017), 1.475 - j * 0.052, 0.102],
        ],
        [0.03, 0.009],
        { side: [0, 1, 0], power: 4 },
      )
      if (j < 3)
        s.tube(
          'trim',
          [
            [k * (0.27 + j * 0.017), 1.448 - j * 0.052, -0.09],
            [k * (0.297 + j * 0.017), 1.455 - j * 0.052, 0.005],
            [k * (0.27 + j * 0.017), 1.448 - j * 0.052, 0.1],
          ],
          0.0055,
        )
    }
    s.on('fore' + k)
    s.loft(
      'shell',
      'y',
      [
        [0.97, k * 0.212, 0, 0.042, 0.049],
        [1.05, k * 0.212, 0.001, 0.049, 0.056],
        [1.11, k * 0.212, 0.002, 0.05, 0.056],
      ],
      { seg: 14 },
    )
    for (const y of [1.0, 1.08])
      s.band('trim', [k * 0.212, y, 0.001], [0.05, 0.057], [0.014, 0.01], { count: 10 })
    s.band('light', [k * 0.212, 1.04, 0.001], [0.05, 0.057], [0.007, 0.01], { count: 10 })
    s.on('shin' + k)
    s.loft(
      'shell',
      'y',
      [
        [0.12, k * 0.1, 0.01, 0.062, 0.068],
        [0.3, k * 0.102, 0.012, 0.075, 0.08],
        [0.41, k * 0.102, 0, 0.07, [0.082, 0.07]],
        [0.47, k * 0.102, -0.02, 0.046, [0.066, 0.03]],
      ],
      { seg: 16 },
    )
    for (const y of [0.18, 0.34])
      s.band(
        'trim',
        [k * 0.101, y, 0.012],
        [0.072 + (y - 0.18) * 0.07, 0.078 + (y - 0.18) * 0.07],
        [0.018, 0.012],
        { count: 12 },
      )
  }
  sleeves(s, 'base', { fit: 0.016, end: 0.97 })
  hands(s, 'base', { bulk: 0.006 })
  // A sheathed blade across the hips.
  s.on('torso')
  s.tube(
    'glass',
    [
      [-0.2, 1.02, 0.08],
      [-0.25, 0.95, 0.26],
      [-0.27, 0.84, 0.5],
    ],
    [
      [0.02, 0.013],
      [0.019, 0.012],
      [0.015, 0.01],
    ],
    { step: 6 },
  )
  s.tube(
    'trim',
    [
      [-0.195, 1.04, 0.02],
      [-0.165, 1.12, -0.17],
    ],
    [0.015, 0.012],
  )
  s.ring('plate', [-0.194, 1.045, 0.01], 0.028, [0.006, 0.01], [0.4, 0, 0])
  // The helmet: a ribbed bowl, a flared neck guard, horns and a scowling mask.
  skull(s, 'glass', { ears: false, nose: false })
  s.on('head')
  s.ball('shell', [0, 1.82, 0.01], [0.147, 0.15, 0.156], { from: 1, to: -0.05, seg: 26 })
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    s.tube(
      'base',
      [
        [0.03 * Math.cos(a), 1.97, 0.01 + 0.03 * Math.sin(a)],
        [0.11 * Math.cos(a), 1.925, 0.01 + 0.115 * Math.sin(a)],
        [0.149 * Math.cos(a), 1.83, 0.01 + 0.158 * Math.sin(a)],
      ],
      [0.004, 0.005],
      { seg: 5 },
    )
  }
  s.ball('plate', [0, 1.972, 0.01], [0.026, 0.014, 0.026], { seg: 12, rows: 6 })
  s.band('plate', [0, 1.825, 0.008], [0.151, 0.154, 0.16], [0.024, 0.014])
  for (let row = 0; row < 4; row++) {
    const r = 0.158 + row * 0.02
    s.tube(
      row === 3 ? 'plate' : 'shell',
      Array.from({ length: 9 }, (_, i) => {
        const a = -0.35 + (i / 8) * (Math.PI + 0.7)
        return [r * Math.cos(a), 1.795 - row * 0.045, 0.014 + (r + 0.01) * Math.sin(a)]
      }),
      [0.027, 0.0075],
      { side: [0, 1, 0], power: 4 },
    )
    if (row < 3)
      s.tube(
        'trim',
        Array.from({ length: 9 }, (_, i) => {
          const a = -0.35 + (i / 8) * (Math.PI + 0.7)
          return [(r + 0.012) * Math.cos(a), 1.772 - row * 0.045, 0.014 + (r + 0.022) * Math.sin(a)]
        }),
        0.005,
        { seg: 6 },
      )
  }
  // Mask.
  s.loft(
    'trim',
    'y',
    [
      [1.6, 0, -0.006, 0.05, [0.09, 0.03]],
      [1.64, 0, -0.004, 0.085, [0.13, 0.04]],
      [1.7, 0, 0, 0.11, [0.148, 0.04]],
      [1.735, 0, 0, 0.114, [0.142, 0.04]],
    ],
    { seg: 22, sub: 4 },
  )
  s.tube(
    'plate',
    [
      [-0.05, 1.672, -0.128],
      [0, 1.66, -0.15],
      [0.05, 1.672, -0.128],
    ],
    [0.008, 0.006],
    { side: [0, 1, 0] },
  )
  s.loft(
    'glass',
    'y',
    [
      [1.72, 0, 0, 0.112, [0.128, 0.05]],
      [1.77, 0, 0, 0.118, [0.13, 0.05]],
      [1.82, 0, 0, 0.118, [0.128, 0.05]],
    ],
    { seg: 22 },
  )
  for (const k of sides) {
    s.tube(
      'light',
      [
        [k * 0.022, 1.764, -0.134],
        [k * 0.055, 1.778, -0.13],
        [k * 0.094, 1.8, -0.1],
      ],
      [
        [0.003, 0.003],
        [0.01, 0.006],
        [0.003, 0.003],
      ],
    )
    s.tube(
      'plate',
      [
        [k * 0.02, 1.86, -0.152],
        [k * 0.085, 1.925, -0.175],
        [k * 0.15, 2.03, -0.15],
        [k * 0.165, 2.13, -0.1],
      ],
      [
        [0.017, 0.013],
        [0.02, 0.012],
        [0.014, 0.009],
        [0.002, 0.002],
      ],
      { step: 6 },
    )
    s.tube(
      'plate',
      [
        [k * 0.05, 1.665, -0.132],
        [k * 0.072, 1.63, -0.142],
      ],
      [0.007, 0.002],
    )
  }
  s.ball('light', [0, 1.862, -0.158], [0.021, 0.021, 0.01], { seg: 12, rows: 6 })
  scarf(s, 'trim', {
    tails: [
      [0.055, 0.82, 0.05],
      [-0.04, 0.66, 0.044],
    ],
    hem: 'plate',
    y: 1.535,
    bulk: 1.05,
  })
  // The sash is tied behind.
  s.on('torso')
  for (const k of sides)
    s.tube(
      'trim',
      [
        [k * 0.02, 1.03, 0.185],
        [k * 0.07, 0.97, 0.2],
        [k * 0.08, 0.84, 0.21],
      ],
      [
        [0.014, 0.01],
        [0.022, 0.007],
        [0.024, 0.006],
      ],
      { side: [1, 0, 0], power: 3, sway: (_, y) => (1.03 - y) * 0.8 },
    )
}
