import {
  girth,
  sides,
  arms,
  belt,
  boots,
  core,
  hair,
  hands,
  legs,
  skull,
  sleeves,
  strap,
  trousers,
} from '../figure.js'

const beach = [
  [
    [
      [0.09, 1.82, 0.06],
      [0.13, 1.74, 0.1],
      [0.115, 1.66, 0.1],
    ],
    0.032,
  ],
  [
    [
      [-0.09, 1.82, 0.06],
      [-0.13, 1.74, 0.1],
      [-0.115, 1.66, 0.1],
    ],
    0.032,
  ],
  [
    [
      [0.04, 1.8, 0.13],
      [0.055, 1.71, 0.17],
      [0.03, 1.63, 0.16],
    ],
    0.038,
  ],
  [
    [
      [-0.04, 1.8, 0.13],
      [-0.055, 1.71, 0.17],
      [-0.02, 1.64, 0.165],
    ],
    0.038,
  ],
  [
    [
      [0.115, 1.83, -0.03],
      [0.133, 1.77, -0.03],
      [0.122, 1.71, -0.015],
    ],
    0.022,
  ],
  [
    [
      [-0.115, 1.83, -0.03],
      [-0.133, 1.77, -0.03],
      [-0.122, 1.71, -0.015],
    ],
    0.022,
  ],
]

function shades(s, frame = 'base') {
  s.on('head')
  for (const k of sides) {
    s.loft(
      'glass',
      'z',
      [
        [0.008, 0, 0, 0.038, 0.026, 3],
        [-0.004, 0, 0, 0.041, 0.029, 3],
        [-0.011, 0, 0, 0.034, 0.022, 3],
      ],
      { at: [k * 0.05, 1.768, -0.119], turn: [0, -k * 0.3, 0], seg: 16 },
    )
    s.tube(
      frame,
      [
        [k * 0.088, 1.785, -0.1],
        [k * 0.122, 1.782, -0.03],
        [k * 0.124, 1.768, 0.03],
      ],
      0.0055,
    )
    s.tube(
      frame,
      [
        [k * 0.012, 1.79, -0.129],
        [k * 0.05, 1.799, -0.125],
        [k * 0.092, 1.789, -0.1],
      ],
      0.0065,
    )
  }
  s.tube(
    frame,
    [
      [-0.014, 1.782, -0.13],
      [0, 1.786, -0.134],
      [0.014, 1.782, -0.13],
    ],
    0.005,
  )
  // An easy smile.
  s.tube(
    'base',
    [
      [-0.032, 1.688, -0.112],
      [0, 1.677, -0.124],
      [0.036, 1.691, -0.11],
    ],
    [0.002, 0.0042, 0.002],
  )
}

// Holiday clothes: an open shirt, shorts, sunglasses and a life ring for a pack.
export function islander(s, index) {
  legs(s)
  arms(s)
  skull(s)
  core(s, 'plate', { from: 0.92, to: 1.5, puff: 0.006, fold: 0.002, sub: 4 })
  core(s, 'skin', { from: 1.44, to: 1.62, puff: 0.004 })
  // Shorts with a contrast hem.
  core(s, 'base', { from: 0.79, to: 1.02, puff: 0.018 })
  for (const k of sides) {
    const x = k * 0.1
    s.on('leg' + k)
    s.loft(
      'base',
      'y',
      [
        [0.96, x, 0.004, 0.07, 0.09],
        [0.88, x, 0.003, 0.104, 0.122],
        [0.74, x + k * 0.006, 0.002, 0.104, 0.116],
        [0.63, x + k * 0.01, 0.001, 0.103, 0.112],
      ],
      { fold: 0.005, sub: 5, seg: 16 },
    )
    s.band('trim', [x + k * 0.01, 0.635, 0.001], [0.105, 0.114], [0.03, 0.012], { count: 12 })
    s.tube(
      'trim',
      [
        [k * 0.206, 0.92, 0.004],
        [k * 0.214, 0.78, 0.004],
        [k * 0.216, 0.65, 0.002],
      ],
      [0.013, 0.005],
      { side: [0, 0, 1], power: 4 },
    )
    // Rolled socks.
    s.on('shin' + k)
    s.band('plate', [k * 0.1, 0.165, 0.006], [0.04, 0.045], [0.034, 0.022], { count: 10, power: 2 })
    s.loft(
      'plate',
      'y',
      [
        [0.08, k * 0.1, 0.006, 0.04, 0.05],
        [0.12, k * 0.1, 0.006, 0.037, 0.042],
        [0.16, k * 0.1, 0.006, 0.036, 0.041],
      ],
      { seg: 12 },
    )
  }
  boots(s, { upper: 'trim', sole: 'plate', cap: 'plate', cuff: '', top: 0.09 })
  // The shirt hangs open and flaps at the tail.
  core(s, 'shell', {
    from: 0.9,
    to: 1.49,
    puff: (y) => 0.024 + 0.022 * Math.max(0, 1.12 - y) * 4,
    fold: 0.005,
    sub: 6,
    sway: (_, y, z) => (z > 0.02 ? Math.max(0, 1.12 - y) * 0.7 : 0),
  })
  s.on('torso')
  s.tube(
    'plate',
    [
      [0, 1.475, -0.115],
      [0, 1.38, -0.151],
      [0, 1.24, -0.147],
      [0, 1.1, -0.139],
      [0, 0.93, -0.146],
    ],
    [
      [0.066, 0.014],
      [0.05, 0.014],
      [0.045, 0.014],
      [0.056, 0.014],
      [0.075, 0.014],
    ],
    { side: [1, 0, 0], power: 4 },
  )
  for (const k of sides) {
    // Collar and palm-leaf print.
    s.tube(
      'shell',
      [
        [k * 0.035, 1.455, -0.15],
        [k * 0.095, 1.51, -0.075],
        [k * 0.092, 1.535, 0.02],
        [0, 1.54, 0.09],
      ],
      [
        [0.012, 0.007],
        [0.03, 0.008],
        [0.032, 0.008],
        [0.032, 0.008],
      ],
      { side: [0, 1, 0.3], power: 3 },
    )
  }
  const leaf = (x, y, turn, size, role) => {
    for (let i = -3; i <= 3; i++) {
      const a = turn + i * 0.36
      s.feather(role, [x, y, 0], [x + Math.sin(a) * size, y + Math.cos(a) * size, 0], size * 0.16, {
        at: [0, 0, 0.158],
        bow: [0, 0, 0.004],
      })
    }
  }
  leaf(-0.085, 1.36, 0.6, 0.075, 'trim')
  leaf(0.1, 1.3, -0.9, 0.07, 'plate')
  leaf(-0.09, 1.08, 0.4, 0.07, 'plate')
  leaf(0.1, 1.05, -0.5, 0.075, 'trim')
  sleeves(s, 'shell', { fit: 0.024, end: 1.27, cuff: 'trim', fold: 0.005 })
  hands(s, 'skin', { bulk: 0 })
  s.on('fore1')
  s.band('light', [0.212, 0.975, 0], [0.032, 0.039], [0.018, 0.012], { count: 10 })
  // A life ring, banded and roped, strapped where a pack would go.
  s.on('torso')
  const ring = [0, 1.2, 0.205]
  s.ring('plate', ring, 0.118, 0.043, [0, 0, 0], { step: 3, seg: 12 })
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      d = 0.2
    s.tube(
      'trim',
      [-d, 0, d].map((o) => [
        ring[0] + 0.118 * Math.cos(a + o),
        ring[1] + 0.118 * Math.sin(a + o),
        ring[2],
      ]),
      [0.0465, 0.0465],
      { side: [0, 0, 1], seg: 12 },
    )
    const b = a + Math.PI / 4
    s.tube(
      'light',
      [-0.6, 0, 0.6].map((o) => [
        ring[0] + (0.165 + 0.014 * Math.cos(o * 2.6)) * Math.cos(b + o),
        ring[1] + (0.165 + 0.014 * Math.cos(o * 2.6)) * Math.sin(b + o),
        ring[2],
      ]),
      0.006,
      { seg: 6 },
    )
  }
  for (const k of sides) strap(s, 'pack', k, { off: 0.036, size: [0.016, 0.006] })
  shades(s)
  s.on('head')
  if (index === 10) {
    // A wide straw hat.
    hair(s, beach)
    s.ball('plate', [0, 1.85, 0.012], [0.136, 0.128, 0.146], { from: 1, to: -0.05, seg: 22 })
    const pts = []
    for (let i = 0; i <= 5; i++)
      for (let j = 0; j < 40; j++) {
        const a = (j / 40) * Math.PI * 2,
          t = i / 5
        pts.push([
          (0.13 + 0.15 * t) * Math.cos(a),
          1.855 - 0.03 * t * t + 0.016 * t * Math.sin(a * 2 + 0.6),
          0.012 + (0.138 + 0.15 * t) * Math.sin(a),
        ])
      }
    s.sheet('plate', pts, 40)
    s.band('plate', [0, 1.828, 0.012], [0.279, 0.287], [0.014, 0.014], {
      count: 24,
      lift: (a) => 0.016 * Math.sin(a * 2 + 0.6),
    })
    s.band('trim', [0, 1.875, 0.012], [0.139, 0.149], [0.042, 0.012])
    s.tube(
      'trim',
      [
        [0.02, 1.87, 0.16],
        [0.05, 1.82, 0.22],
        [0.06, 1.7, 0.27],
      ],
      [
        [0.016, 0.01],
        [0.024, 0.006],
        [0.02, 0.005],
      ],
      { side: [1, 0, 0], power: 3, sway: (_, y) => (1.87 - y) * 0.9 },
    )
  } else if (index === 11) {
    // A cap turned back to front, with a sprig of guava leaves.
    hair(s, beach)
    s.ball('shell', [0, 1.815, 0.012], [0.136, 0.156, 0.15], {
      from: 1,
      to: 0.02,
      turn: [0.06, 0, 0],
      seg: 22,
    })
    s.band('trim', [0, 1.826, 0.012], [0.138, 0.139, 0.152], [0.03, 0.012])
    s.loft(
      'trim',
      'z',
      [
        [0.13, 0, 1.828, 0.1, 0.012, 2.6],
        [0.2, 0, 1.822, 0.1, 0.01, 2.6],
        [0.255, 0, 1.808, 0.074, 0.008, 2.4],
        [0.275, 0, 1.8, 0.02, 0.004],
      ],
      { seg: 18 },
    )
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI
      s.tube(
        'plate',
        [
          [0, 1.972, 0.02],
          [0.09 * Math.cos(a), 1.93, 0.02 + 0.1 * Math.sin(a * 2)],
          [0.135 * Math.cos(a), 1.84, 0.012 + 0.148 * Math.sin(a) * (i % 2 ? 1 : -1)],
        ].slice(0, 2),
        0.003,
        { seg: 5 },
      )
    }
    s.ball('trim', [0, 1.973, 0.014], [0.014, 0.009, 0.014], { seg: 8, rows: 5 })
    s.feather('trim', [0.11, 1.88, 0.06], [0.2, 1.99, 0.12], 0.032)
    s.feather('trim', [0.11, 1.88, 0.05], [0.215, 1.91, 0.06], 0.03)
    s.ball('light', [0.137, 1.875, 0.056], [0.021, 0.021, 0.021], { seg: 8, rows: 6 })
  } else {
    // A skipper's cap with a marlin's fin.
    hair(s, beach)
    s.band('base', [0, 1.85, 0.01], [0.134, 0.136, 0.148], [0.06, 0.02])
    s.loft(
      'plate',
      'y',
      [
        [1.865, 0, 0.012, 0.132, 0.142],
        [1.9, 0, 0.016, 0.16, 0.17],
        [1.94, 0, 0.02, 0.165, 0.175],
        [1.962, 0, 0.022, 0.13, 0.14],
        [1.968, 0, 0.022, 0.02, 0.02],
      ],
      { seg: 24, fold: 0.002 },
    )
    s.loft(
      'glass',
      'z',
      [
        [-0.11, 0, 1.834, 0.1, 0.01, 2.4],
        [-0.165, 0, 1.822, 0.09, 0.008, 2.4],
        [-0.2, 0, 1.806, 0.05, 0.006, 2.2],
      ],
      { seg: 16 },
    )
    s.ball('light', [0, 1.862, -0.13], [0.022, 0.022, 0.01], { seg: 10, rows: 6 })
    s.feather('shell', [0, 1.93, -0.03], [0, 2.07, 0.2], 0.05, {
      side: [0, 0.8, -0.6],
      bow: [0, 0.02, -0.02],
    })
    s.feather('trim', [0, 1.935, 0.06], [0, 2.02, 0.235], 0.032, { side: [0, 0.8, -0.6] })
  }
}

// The deep diver: a brass helmet, twin tanks and heavy boots. The manta grows fins
// and the lionfish a crest of banded spines.
export function diver(s, index) {
  trousers(s, 'base', { fit: 0.018, end: 0.24, fold: 0.006, seat: 'base' })
  core(s, 'shell', { from: 0.97, to: 1.53, puff: 0.02, fold: 0.005, sub: 6 })
  boots(s, { upper: 'base', cap: 'plate', cuff: 'plate', lace: '', top: 0.3, wide: 1.14 })
  sleeves(s, 'shell', { fit: 0.02, end: 0.97, cuff: 'plate', fold: 0.0055 })
  hands(s, 'trim', { bulk: 0.009 })
  belt(s, 'pack', 1.0, 0.05, { puff: 0.026, t: 0.02 })
  for (let i = -2; i <= 2; i++)
    s.slab(
      'steel',
      [i * 0.066, 1.0, -0.148 + Math.abs(i) * 0.008],
      [0.042, 0.056, 0.026],
      [0, i * -0.18, 0],
    )
  // Breastplate and corselet bolts.
  s.loft(
    'plate',
    'y',
    [
      [1.375, 0, 0, 0.196, [0.166, 0.16], 2.3],
      [1.4, 0, 0, 0.21, [0.166, 0.16], 2.3],
      [1.47, 0, 0, 0.176, [0.142, 0.14], 2.2],
      [1.525, 0, 0.004, 0.128, 0.128],
      [1.56, 0, 0.006, 0.12, 0.122],
    ],
    { seg: 26 },
  )
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    s.ball('steel', [0.184 * Math.cos(a), 1.45, 0.15 * Math.sin(a)], [0.011, 0.011, 0.011], {
      seg: 6,
      rows: 4,
    })
  }
  for (const k of sides) {
    const x = k * 0.071
    s.loft(
      'trim',
      'y',
      [
        [0.99, x, 0.208, 0.03, 0.03],
        [1.01, x, 0.208, 0.06, 0.06],
        [1.06, x, 0.208, 0.068, 0.068],
        [1.3, x, 0.208, 0.068, 0.068],
        [1.35, x, 0.208, 0.056, 0.056],
        [1.385, x, 0.208, 0.02, 0.02],
        [1.41, x, 0.208, 0.018, 0.018],
      ],
      { seg: 18, sub: 4 },
    )
    for (const y of [1.09, 1.26])
      s.band('plate', [x, y, 0.208], [0.071, 0.071], [0.026, 0.01], { count: 12 })
    s.ball('steel', [x, 1.42, 0.208], [0.024, 0.014, 0.024], { seg: 10, rows: 6 })
    // Hoses run from the tanks into the helmet.
    s.tube(
      'base',
      [
        [x, 1.42, 0.208],
        [k * 0.13, 1.5, 0.21],
        [k * 0.17, 1.62, 0.13],
        [k * 0.135, 1.69, 0.04],
      ],
      [0.016, 0.016],
      { seg: 8, step: 6 },
    )
    s.on('shin' + k)
    s.ball('plate', [k * 0.101, 0.495, -0.046], [0.052, 0.062, 0.042], { seg: 14, rows: 8 })
    s.on('torso')
  }
  s.slab('light', [0, 1.2, 0.272], [0.026, 0.12, 0.014])
  // The helmet: a brass globe with a grilled porthole on every side.
  s.on('head')
  s.ball('shell', [0, 1.765, 0.008], [0.172, 0.18, 0.178], { seg: 28, rows: 14 })
  s.band('plate', [0, 1.6, 0.006], [0.128, 0.13], [0.05, 0.03])
  const port = (at, turn, r) => {
    const o = { at, turn }
    s.loft(
      'plate',
      'z',
      [
        [0, 0, 0, r * 1.12, r * 1.12],
        [0.03, 0, 0, r * 1.12, r * 1.12],
        [0.042, 0, 0, r, r],
      ],
      { seg: 22, ...o },
    )
    s.loft(
      'glass',
      'z',
      [
        [0.03, 0, 0, r * 0.88, r * 0.88],
        [0.048, 0, 0, r * 0.82, r * 0.82],
        [0.058, 0, 0, r * 0.4, r * 0.4],
      ],
      { seg: 20, ...o },
    )
    for (const [x, y] of [
      [-0.3, 0],
      [0.3, 0],
      [0, -0.3],
      [0, 0.3],
    ]) {
      const reach = Math.sqrt(0.8 - 0.09) * r
      s.tube(
        'plate',
        x
          ? [
              [x * r, -reach, 0.052],
              [x * r, 0, 0.066],
              [x * r, reach, 0.052],
            ]
          : [
              [-reach, y * r, 0.052],
              [0, y * r, 0.066],
              [reach, y * r, 0.052],
            ],
        0.0048,
        { seg: 5, ...o },
      )
    }
  }
  port([0, 1.765, -0.152], [0, Math.PI, 0], 0.098)
  port([-0.148, 1.775, 0.0], [0, -Math.PI / 2, 0], 0.052)
  port([0.148, 1.775, 0.0], [0, Math.PI / 2, 0], 0.052)
  s.ball('light', [0, 1.945, -0.075], [0.026, 0.026, 0.026], { seg: 12, rows: 8 })
  s.band('plate', [0, 1.94, -0.07], [0.028, 0.028], [0.024, 0.012], { count: 8 })
  s.tube(
    'plate',
    [
      [0, 1.945, -0.03],
      [0, 1.958, 0.05],
      [0, 1.9, 0.14],
    ],
    [
      [0.016, 0.01],
      [0.016, 0.014],
      [0.014, 0.006],
    ],
    { power: 3 },
  )
  if (index === 14) {
    // Manta: a wide winged mantle with a whip tail, and horns on the helmet.
    s.on('torso')
    for (const k of sides) {
      const pts = [],
        seg = 14
      for (let i = 0; i <= 9; i++)
        for (let j = 0; j < seg; j++) {
          const t = i / 9,
            a = (j / seg) * Math.PI * 2,
            chord = 0.21 * (1 - t) ** 0.75 + 0.004,
            thick = 0.018 * (1 - t) + 0.003
          pts.push([
            k * (0.02 + 0.46 * t),
            1.36 - 0.05 * t - 0.12 * t * t + chord * Math.cos(a) - chord * 0.6,
            0.275 + 0.05 * Math.sin(t * 3) + thick * Math.sin(a),
          ])
        }
      s.sheet('shell', pts, seg, { sway: (x) => Math.max(0, Math.abs(x) - 0.15) * 0.45 })
      s.tube(
        'light',
        [
          [k * 0.06, 1.32, 0.302],
          [k * 0.22, 1.27, 0.33],
          [k * 0.38, 1.21, 0.33],
        ],
        [0.006, 0.006, 0.002],
        { sway: (x) => Math.max(0, Math.abs(x) - 0.15) * 0.45 },
      )
      s.on('head')
      s.tube(
        'shell',
        [
          [k * 0.09, 1.9, -0.06],
          [k * 0.13, 1.99, -0.13],
          [k * 0.095, 2.03, -0.22],
        ],
        [
          [0.034, 0.02],
          [0.028, 0.014],
          [0.006, 0.004],
        ],
      )
      s.on('torso')
    }
    s.tube(
      'trim',
      [
        [0, 1.12, 0.285],
        [0, 0.92, 0.32],
        [0.02, 0.72, 0.33],
        [0, 0.55, 0.35],
      ],
      [0.022, 0.016, 0.01, 0.003],
      { step: 6, sway: (_, y) => (1.1 - y) * 0.8 },
    )
  } else if (index === 15) {
    // Lionfish: banded spines fan from the head, back and arms.
    const spine = (root, tip, w) => {
      const at = (t) => root.map((v, i) => v + (tip[i] - v) * t)
      for (let i = 0; i < 4; i++)
        s.tube(
          i % 2 ? 'plate' : 'trim',
          [at(i / 4), at((i + 1) / 4 + (i < 3 ? 0.01 : 0))],
          [w * (1 - i * 0.22), w * (0.78 - i * 0.22) + 0.001],
          { seg: 7, step: 2 },
        )
    }
    s.on('head')
    for (let i = 0; i < 7; i++) {
      const a = -0.55 + i * 0.36
      spine(
        [0, 1.765 + 0.165 * Math.cos(a), 0.008 + 0.165 * Math.sin(a)],
        [0, 1.765 + 0.33 * Math.cos(a), 0.02 + 0.34 * Math.sin(a)],
        0.013,
      )
    }
    s.on('torso')
    for (const k of sides)
      for (let i = 0; i < 6; i++) {
        const a = 1.0 - i * 0.36
        spine(
          [k * 0.1, 1.34 - i * 0.03, 0.235],
          [k * (0.1 + 0.36 * Math.cos(a * 0.8)), 1.3 + 0.32 * Math.sin(a), 0.33],
          0.012,
        )
      }
    for (const k of sides) {
      const pts = []
      const n = 8
      for (let i = 0; i <= n; i++) {
        const a = 1.0 - (i / n) * 1.8,
          r = i % 2 ? 0.27 : 0.24
        pts.push([
          [k * 0.1, 1.34 - i * 0.02, 0.24],
          [k * (0.1 + r * Math.cos(a * 0.8)), 1.3 + r * Math.sin(a), 0.306],
        ])
      }
      for (let i = 0; i < n; i++) {
        const mid = pts[i][1].map((v, j) => (v + pts[i + 1][1][j]) / 2)
        s.feather('shell', pts[i][0], mid, 0.032, { side: [0, 1, 0] })
      }
      s.on('fore' + k)
      for (let i = 0; i < 3; i++)
        spine([k * 0.25, 1.1 - i * 0.045, 0.02], [k * 0.36, 1.13 - i * 0.05, 0.07], 0.008)
      s.on('torso')
    }
  }
}

// Birds of the isles: a beaked hood with a crest, and a cloak of layered feathers.
export function macaw(s, index) {
  trousers(s, 'base', { fit: 0.01, end: 0.26, fold: 0.003 })
  core(s, 'shell', { from: 0.95, to: 1.55, puff: 0.014, fold: 0.002 })
  boots(s, { upper: 'trim', cap: 'plate', cuff: '', lace: '', top: 0.3 })
  sleeves(s, 'shell', { fit: 0.01, end: 0.96, fold: 0.002 })
  hands(s, 'base', { bulk: 0.005 })
  belt(s, 'plate', 1.01, 0.045, { puff: 0.022, t: 0.018 })
  s.ball('light', [0, 1.01, -0.142], [0.028, 0.028, 0.014], { seg: 12, rows: 6 })
  const storm = index === 17,
    sun = index === 18
  // Chest feathers overlap like scales.
  for (let row = 0; row < 5; row++)
    for (let i = -3; i <= 3; i++) {
      const x = (i + (row % 2) * 0.5) * 0.046,
        y = 1.45 - row * 0.062
      if (Math.abs(x) > 0.15) continue
      const skin = (h) => {
        const [w, f] = girth(h)
        return -(f + 0.018) * (1 - Math.min(0.98, Math.abs(x) / (w + 0.014)) ** 2.35) ** (1 / 2.35)
      }
      s.feather(
        ['plate', 'trim', 'shell', 'trim', 'plate'][row],
        [x, y, skin(y) + 0.004],
        [x, y - 0.078, skin(y - 0.078) - 0.014],
        0.028,
      )
    }
  for (const k of sides) {
    // Cloak of long feathers, layered from the shoulders to the knee.
    s.on('torso')
    for (let row = 0; row < 4; row++) {
      const count = 5 - (row === 3 ? 1 : 0)
      for (let i = 0; i < count; i++) {
        const f = (i + 0.5) / count,
          top = 1.47 - row * 0.07,
          long = [0.3, 0.45, 0.6, 0.78][row] * (1 - f * 0.28)
        const role = storm
          ? ['plate', 'trim', 'shell', 'trim'][row]
          : ['plate', 'trim', 'shell', i % 2 ? 'plate' : 'trim'][row]
        s.feather(
          role,
          [k * (0.02 + f * 0.17), top, 0.15 - row * 0.008 - f * 0.05],
          [k * (0.03 + f * (0.2 + row * 0.035)), top - long, 0.215 - row * 0.012 - f * 0.045],
          0.044,
          { bow: [0, 0, 0.02], sway: (_, y) => Math.max(0, 1.36 - y) * 0.75 },
        )
      }
    }
    // Shoulder ruff and wrist plumes.
    s.on('arm' + k)
    for (let i = 0; i < 6; i++) {
      const a = -1.25 + i * 0.5
      s.feather(
        i % 2 ? 'trim' : 'plate',
        [k * 0.2, 1.485, 0.05 * Math.sin(a)],
        [k * 0.315, 1.375, 0.12 * Math.sin(a)],
        0.036,
        { side: [0, 0, 1], bow: [k * 0.02, 0.028, 0] },
      )
    }
    s.on('fore' + k)
    for (let i = 0; i < 5; i++)
      s.feather(
        i % 2 ? 'plate' : 'trim',
        [k * 0.24, 1.12 - i * 0.032, 0.015],
        [k * 0.3, 1.03 - i * 0.035, 0.13],
        0.024,
        { side: [0, 1, 0.3] },
      )
    s.band('plate', [k * 0.212, 0.975, 0], [0.045, 0.051], [0.03, 0.014], { count: 10 })
    s.on('shin' + k)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      s.feather(
        i % 2 ? 'plate' : 'shell',
        [k * 0.101 + 0.05 * Math.cos(a), 0.4, 0.015 + 0.056 * Math.sin(a)],
        [k * 0.101 + 0.092 * Math.cos(a), 0.275, 0.018 + 0.1 * Math.sin(a)],
        0.032,
        { side: [-Math.sin(a), 0, Math.cos(a)] },
      )
    }
  }
  // The hood is a bird's head: pale cheeks, bright eyes and a hooked beak.
  s.on('head')
  s.loft(
    'shell',
    'y',
    [
      [1.55, 0, 0.006, 0.09, 0.092],
      [1.61, 0, 0.0, 0.1, [0.105, 0.112]],
      [1.67, 0, 0.002, 0.121, [0.134, 0.132]],
      [1.75, 0, 0.006, 0.137, [0.146, 0.15]],
      [1.83, 0, 0.01, 0.138, [0.14, 0.152]],
      [1.9, 0, 0.012, 0.11, [0.112, 0.126]],
      [1.945, 0, 0.012, 0.06, 0.07],
      [1.96, 0, 0.012, 0.01, 0.01],
    ],
    { seg: 26, sub: 4 },
  )
  s.tube(
    'plate',
    [
      [0, 1.815, -0.105],
      [0, 1.795, -0.19],
      [0, 1.735, -0.24],
      [0, 1.675, -0.225],
    ],
    [
      [0.05, 0.036],
      [0.045, 0.036],
      [0.026, 0.026],
      [0.003, 0.004],
    ],
    { side: [1, 0, 0], step: 6, seg: 12 },
  )
  s.tube(
    'base',
    [
      [0, 1.735, -0.12],
      [0, 1.7, -0.175],
      [0, 1.69, -0.19],
    ],
    [
      [0.036, 0.016],
      [0.022, 0.014],
      [0.004, 0.004],
    ],
    { side: [1, 0, 0] },
  )
  for (const k of sides) {
    s.ball(sun ? 'trim' : 'plate', [k * 0.092, 1.76, -0.076], [0.052, 0.058, 0.05], {
      seg: 14,
      rows: 8,
    })
    s.ball('light', [k * 0.098, 1.79, -0.115], [0.021, 0.021, 0.016], { seg: 12, rows: 8 })
    s.ball('glass', [k * 0.1, 1.79, -0.128], [0.0105, 0.0105, 0.007], { seg: 8, rows: 6 })
    s.feather('base', [k * 0.05, 1.835, -0.135], [k * 0.142, 1.846, -0.03], 0.013, {
      side: [0, 1, 0],
    })
  }
  // Crest feathers rise and sweep back.
  for (let i = 0; i < 9; i++) {
    const t = i / 8,
      k = i % 2 ? 1 : -1
    const long = 0.16 + 0.12 * Math.sin(t * Math.PI)
    s.feather(
      ['plate', 'trim', storm ? 'light' : 'shell'][i % 3],
      [k * 0.016 * (i % 3), 1.94 - t * 0.075, -0.05 + t * 0.19],
      [k * 0.03 * (i % 3), 1.95 + long * (1 - t * 0.75), 0.05 + t * 0.32],
      0.03,
      {
        side: [0, 0.6, -0.8],
        bow: [0, 0.03, -0.02],
        sway: (_, y, z) => Math.max(0, z - 0.1) * 0.22,
      },
    )
  }
  if (storm) {
    // Two long tail plumes with charged tips.
    s.on('torso')
    for (const k of sides)
      for (const [i, long] of [0.5, 0.62].entries()) {
        const root = [k * (0.03 + i * 0.035), 0.99, 0.17],
          tip = [k * (0.05 + i * 0.09), 0.99 - long, 0.24]
        s.feather(i ? 'plate' : 'trim', root, tip, 0.036, {
          sway: (_, y) => Math.max(0, 0.98 - y) * 0.8,
        })
        s.feather('light', [tip[0], tip[1] + 0.12, 0.246], [tip[0], tip[1] + 0.01, 0.248], 0.018, {
          sway: (_, y) => Math.max(0, 0.98 - y) * 0.8,
        })
      }
  }
  if (sun) {
    // A sunburst stands behind the head.
    s.on('torso')
    s.ring('plate', [0, 1.72, 0.27], 0.21, [0.012, 0.014], [0, 0, 0], { step: 3 })
    s.ring('light', [0, 1.72, 0.27], 0.185, 0.0065, [0, 0, 0], { step: 3 })
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.13,
        r = i % 2 ? 0.29 : 0.365
      s.feather(
        i % 2 ? 'trim' : 'plate',
        [0.215 * Math.cos(a), 1.72 + 0.215 * Math.sin(a), 0.27],
        [r * Math.cos(a), 1.72 + r * Math.sin(a), 0.275],
        i % 2 ? 0.018 : 0.024,
      )
    }
    s.tube(
      'plate',
      [
        [0, 1.42, 0.15],
        [0, 1.48, 0.25],
        [0, 1.53, 0.27],
      ],
      [0.018, 0.015, 0.012],
    )
  }
}
