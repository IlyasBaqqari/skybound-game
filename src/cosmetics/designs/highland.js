import {
  sides,
  belt,
  boots,
  core,
  goggles,
  hair,
  hands,
  jacket,
  scarf,
  skull,
  sleeves,
  strap,
  trousers,
} from '../figure.js'

// A rolltop pack with a flap, buckled straps, a side bottle and a bedroll.
export function rucksack(
  s,
  { body = 'base', flap = 'pack', roll = 'plate', light = 'light', size = 1 } = {},
) {
  s.on('torso')
  const back = 0.128
  s.loft(
    body,
    'y',
    [
      [1.015, 0, back + 0.07, 0.115 * size, 0.055, 3.4],
      [1.035, 0, back + 0.078, 0.142 * size, 0.075, 3.4],
      [1.13, 0, back + 0.088, 0.15 * size, 0.09, 3],
      [1.28, 0, back + 0.082, 0.146 * size, 0.082, 3],
      [1.38, 0, back + 0.07, 0.132 * size, 0.066, 3],
      [1.41, 0, back + 0.066, 0.11 * size, 0.045, 3],
    ],
    { seg: 24, fold: 0.003, sub: 4 },
  )
  // The top is rolled shut and buckled.
  s.tube(
    flap,
    [
      [-0.125 * size, 1.405, back + 0.066],
      [0, 1.422, back + 0.07],
      [0.125 * size, 1.405, back + 0.066],
    ],
    [0.036, 0.042, 0.036],
    { seg: 10 },
  )
  // A pocket with its own flap.
  s.loft(
    flap,
    'z',
    [
      [0.13, 0, 1.12, 0.1 * size, 0.062, 4],
      [0.19, 0, 1.12, 0.1 * size, 0.062, 4],
      [0.202, 0, 1.12, 0.082 * size, 0.046, 4],
    ],
    { at: [0, 0, back - 0.108 + 0.09], seg: 20 },
  )
  s.loft(
    flap,
    'z',
    [
      [0, 0, 0, 0.106 * size, 0.03, 4],
      [0.016, 0, 0, 0.106 * size, 0.03, 4],
      [0.022, 0, 0, 0.094 * size, 0.022, 4],
    ],
    { at: [0, 1.168, back + 0.168], turn: [-0.08, 0, 0], seg: 20 },
  )
  for (const k of sides) {
    s.tube(
      flap,
      [
        [k * 0.062 * size, 1.43, back + 0.02],
        [k * 0.062 * size, 1.45, back + 0.088],
        [k * 0.062 * size, 1.36, back + 0.16],
        [k * 0.062 * size, 1.25, back + 0.178],
      ],
      [0.013, 0.006],
      { side: [1, 0, 0], power: 4 },
    )
    s.slab('steel', [k * 0.062 * size, 1.3, back + 0.177], [0.034, 0.026, 0.014], [-0.1, 0, 0])
    if (roll)
      s.tube(
        flap,
        [
          [k * 0.09, 1.04, back + 0.03],
          [k * 0.09, 0.985, back + 0.12],
          [k * 0.09, 0.93, back + 0.07],
          [k * 0.09, 0.965, back - 0.005],
        ],
        [0.011, 0.005],
        { closed: true, side: [1, 0, 0], power: 4 },
      )
  }
  if (roll) {
    s.tube(
      roll,
      [
        [-0.185, 0.98, back + 0.058],
        [0.185, 0.98, back + 0.058],
      ],
      [0.05, 0.05],
      { seg: 14, step: 8, side: [0, 1, 0] },
    )
    for (const k of sides)
      for (const r of [0.034, 0.018])
        s.ring(flap, [k * 0.187, 0.98, back + 0.058], r, 0.0045, [0, Math.PI / 2, 0], { step: 1 })
  }
  // A bottle on one side and a small beacon on the other.
  s.loft(
    'steel',
    'y',
    [
      [1.06, 0, 0, 0.022, 0.022],
      [1.07, 0, 0, 0.032, 0.032],
      [1.21, 0, 0, 0.032, 0.032],
      [1.235, 0, 0, 0.017, 0.017],
      [1.27, 0, 0, 0.017, 0.017],
    ],
    { at: [0.178 * size, 0, back + 0.06], seg: 12 },
  )
  s.band(flap, [0.178 * size, 1.11, back + 0.06], [0.034, 0.034], [0.05, 0.01], { count: 8 })
  if (light) {
    s.slab(flap, [-0.166 * size, 1.24, back + 0.075], [0.03, 0.075, 0.05])
    s.ball(light, [-0.166 * size, 1.25, back + 0.106], [0.016, 0.022, 0.012], { seg: 10, rows: 6 })
  }
  for (const k of sides) strap(s, flap, k)
  s.tube(
    flap,
    [
      [-0.12, 1.3, -0.162],
      [0, 1.292, -0.176],
      [0.12, 1.3, -0.162],
    ],
    [0.009, 0.005],
    { side: [0, 1, 0], power: 4 },
  )
}

const tousled = [
  [
    [
      [0.0, 1.93, -0.04],
      [0.05, 1.975, -0.1],
      [0.1, 1.95, -0.16],
    ],
    0.034,
  ],
  [
    [
      [-0.05, 1.92, -0.04],
      [-0.04, 1.965, -0.115],
      [-0.085, 1.93, -0.165],
    ],
    0.032,
  ],
  [
    [
      [0.07, 1.91, -0.03],
      [0.12, 1.93, -0.075],
      [0.15, 1.885, -0.105],
    ],
    0.028,
  ],
  [
    [
      [-0.08, 1.9, -0.02],
      [-0.13, 1.905, -0.07],
      [-0.15, 1.85, -0.085],
    ],
    0.027,
  ],
  [
    [
      [0.02, 1.94, 0.03],
      [0.05, 1.985, 0.08],
      [0.1, 1.975, 0.14],
    ],
    0.036,
  ],
  [
    [
      [-0.04, 1.94, 0.04],
      [-0.05, 1.98, 0.1],
      [-0.02, 1.955, 0.18],
    ],
    0.036,
  ],
  [
    [
      [0.08, 1.88, 0.07],
      [0.13, 1.88, 0.13],
      [0.15, 1.82, 0.185],
    ],
    0.034,
  ],
  [
    [
      [-0.08, 1.88, 0.08],
      [-0.125, 1.87, 0.14],
      [-0.13, 1.8, 0.195],
    ],
    0.034,
  ],
  [
    [
      [0.0, 1.87, 0.12],
      [0.01, 1.83, 0.19],
      [0.05, 1.76, 0.21],
    ],
    0.038,
  ],
  [
    [
      [0.07, 1.8, 0.12],
      [0.085, 1.74, 0.165],
      [0.06, 1.68, 0.17],
    ],
    0.034,
  ],
  [
    [
      [-0.05, 1.8, 0.13],
      [-0.06, 1.73, 0.175],
      [-0.03, 1.67, 0.165],
    ],
    0.034,
  ],
  [
    [
      [0.115, 1.83, 0.02],
      [0.135, 1.77, 0.045],
      [0.12, 1.71, 0.06],
    ],
    0.026,
  ],
  [
    [
      [-0.115, 1.83, 0.02],
      [-0.135, 1.77, 0.045],
      [-0.12, 1.71, 0.06],
    ],
    0.026,
  ],
]

const swept = [
  [
    [
      [0.03, 1.92, -0.06],
      [0.1, 1.94, -0.12],
      [0.145, 1.85, -0.115],
    ],
    0.036,
  ],
  [
    [
      [-0.02, 1.93, -0.05],
      [-0.09, 1.935, -0.11],
      [-0.14, 1.85, -0.105],
    ],
    0.034,
  ],
  [
    [
      [0.115, 1.84, -0.03],
      [0.14, 1.76, -0.045],
      [0.125, 1.68, -0.03],
    ],
    0.024,
  ],
  [
    [
      [-0.115, 1.84, -0.03],
      [-0.14, 1.76, -0.045],
      [-0.125, 1.68, -0.03],
    ],
    0.024,
  ],
  [
    [
      [0.04, 1.93, 0.04],
      [0.05, 1.93, 0.12],
      [0.015, 1.86, 0.17],
    ],
    0.04,
  ],
  [
    [
      [-0.05, 1.93, 0.04],
      [-0.05, 1.93, 0.12],
      [-0.015, 1.86, 0.17],
    ],
    0.04,
  ],
]

// The mountaineer. The three colours are three people: tousled hair, a knitted hat
// and a long ponytail.
export function trailblazer(s, index) {
  trousers(s, 'base', { fit: 0.016, end: 0.27 })
  boots(s, { upper: 'pack', cap: 'base', cuff: 'plate', top: 0.32 })
  core(s, 'plate', { from: 1.3, to: 1.62, puff: 0.004 })
  jacket(s, 'shell', { hem: 0.985, puff: 0.026 })
  // Quilting across the back and chest, a ribbed hem and a zip.
  for (const y of [1.13, 1.25, 1.37])
    belt(s, 'shell', y, 0.017, { puff: 0.026 + (y > 1.3 ? 0.002 : 0.004), t: 0.012 })
  belt(s, 'trim', 0.985, 0.05, { puff: 0.03, t: 0.022 })
  s.tube(
    'plate',
    [
      [0, 1.5, -0.092],
      [0, 1.42, -0.15],
      [0, 1.3, -0.166],
      [0, 1.15, -0.15],
      [0, 1.0, -0.146],
    ],
    [0.009, 0.006],
    { side: [1, 0, 0], power: 4 },
  )
  sleeves(s, 'shell', { fit: 0.021, cuff: 'trim', end: 0.965 })
  for (const k of sides) {
    // A bright flash down each sleeve and a patch at the shoulder.
    s.on('arm' + k)
    s.band('trim', [k * 0.215, 1.345, 0.005], [0.078, 0.087], [0.036, 0.012], { count: 12 })
    s.on('leg' + k)
    s.loft(
      'pack',
      'z',
      [
        [0, 0, 0, 0.044, 0.055, 4],
        [0.024, 0, 0, 0.044, 0.055, 4],
        [0.031, 0, 0, 0.034, 0.044, 4],
      ],
      { at: [k * 0.198, 0.735, 0.012], turn: [0, (k * Math.PI) / 2, 0], seg: 16 },
    )
    s.slab('pack', [k * 0.224, 0.782, 0.012], [0.092, 0.026, 0.02], [0, (k * Math.PI) / 2, 0])
    s.on('shin' + k)
    // Shaped knee pads.
    s.ball('trim', [k * 0.101, 0.495, -0.045], [0.054, 0.064, 0.044], { seg: 14, rows: 8 })
  }
  hands(s, 'base', { bulk: 0.007, cuff: 'plate' })
  rucksack(s)
  belt(s, 'pack', 1.005, 0.026, { puff: 0.024, t: 0.012 })
  skull(s)
  // A gaiter over the nose keeps the face simple.
  s.on('head')
  s.loft(
    'trim',
    'y',
    [
      [1.555, 0, 0.004, 0.073, 0.076],
      [1.61, 0, -0.012, 0.078, [0.094, 0.09]],
      [1.66, 0, -0.012, 0.099, [0.121, 0.108]],
      [1.705, 0, -0.004, 0.113, [0.134, 0.122]],
      [1.732, 0, 0, 0.115, [0.136, 0.126]],
    ],
    { seg: 22, fold: 0.0025, sub: 4 },
  )
  goggles(s, { frame: 'base', lens: 'glass', band: 'pack', y: 1.785, grow: 0.004 })
  if (index === 1) {
    hair(s, swept.slice(2, 4), { cap: -0.004 })
    s.ball('plate', [0, 1.805, 0.014], [0.137, 0.168, 0.15], {
      from: 1,
      to: 0.02,
      turn: [0.12, 0, 0],
      seg: 22,
    })
    s.band('trim', [0, 1.825, 0.012], [0.139, 0.138, 0.152], [0.062, 0.026], {
      lift: (a) => -0.012 * Math.sin(a),
    })
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = 0.03 * Math.sqrt(i / 9)
      s.ball(
        'trim',
        [r * Math.cos(a), 1.99 + 0.012 * Math.sin(i * 5), 0.035 + r * Math.sin(a)],
        [0.027, 0.027, 0.027],
        { seg: 8, rows: 6 },
      )
    }
  } else if (index === 2) {
    hair(s, swept)
    // The tie, then a ponytail that swings.
    s.ring('trim', [0, 1.875, 0.165], 0.028, 0.012, [0.7, 0, 0])
    for (const [x, long, w] of [
      [0, 0.42, 0.05],
      [0.032, 0.35, 0.036],
      [-0.034, 0.37, 0.036],
      [0.01, 0.3, 0.034],
    ])
      s.tube(
        'hair',
        [
          [0, 1.87, 0.15],
          [x * 0.6, 1.885, 0.21],
          [x, 1.8, 0.255],
          [x * 1.5, 1.86 - long * 0.7, 0.25],
          [x * 1.1, 1.86 - long, 0.235],
        ],
        [
          [0.02, 0.018],
          [w * 0.75, w * 0.62],
          [w, w * 0.75],
          [w * 0.75, w * 0.55],
          [0.004, 0.004],
        ],
        { seg: 9, sway: (_, y) => (1.86 - y) * 0.75 },
      )
  } else hair(s, tousled)
  scarf(s, 'trim', { hem: 'plate' })
}

// A close flight suit with a sculpted helmet, wrapped visor and twin turbines.
// Solar Crown adds a circlet, a halo and folded golden wings.
export function aviator(s, index) {
  const royal = index === 4
  trousers(s, 'base', { fit: 0.006, end: 0.24, fold: 0.0018 })
  boots(s, { upper: 'shell', cap: 'plate', cuff: 'trim', lace: '', top: 0.39, wide: 1.04 })
  core(s, 'shell', { from: 0.96, to: 1.55, puff: 0.012, fold: 0.0012 })
  core(s, 'base', { from: 1.0, to: 1.2, puff: 0.016 })
  core(s, 'base', { from: 1.48, to: 1.66, puff: 0.014 })
  belt(s, 'plate', 0.985, 0.042, { puff: 0.02, t: 0.016 })
  belt(s, 'base', 1.525, 0.05, { puff: 0.018, t: 0.03 })
  s.slab('light', [0, 0.985, -0.142], [0.05, 0.026, 0.014])
  sleeves(s, 'base', { fit: 0.008, fore: 'shell', end: 0.96, cuff: 'plate', fold: 0.0014 })
  hands(s, 'base', { bulk: 0.006 })
  for (const k of sides) {
    s.on('torso')
    // Lit seams run from the collar to the hips.
    s.tube(
      'light',
      [
        [k * 0.055, 1.5, -0.094],
        [k * 0.13, 1.4, -0.136],
        [k * 0.085, 1.26, -0.146],
        [k * 0.13, 1.12, -0.108],
        [k * 0.15, 1.01, -0.082],
      ],
      [0.0055, 0.004],
      { step: 6 },
    )
    s.loft(
      'plate',
      'z',
      [
        [0, 0, 0, 0.066, 0.05, 2.8],
        [0.022, 0, 0, 0.062, 0.046, 2.8],
        [0.034, 0, 0, 0.04, 0.026, 2.4],
      ],
      { at: [k * 0.086, 1.36, -0.13], turn: [0.1, Math.PI + k * 0.35, k * 0.35], seg: 16 },
    )
    // Turbine pods, open at the bottom with a lit throat.
    const x = k * 0.082
    s.loft(
      'shell',
      'y',
      [
        [0.985, x, 0.2, 0.034, 0.036],
        [1.0, x, 0.2, 0.05, 0.052],
        [1.1, x, 0.202, 0.061, 0.066],
        [1.27, x, 0.194, 0.063, 0.068],
        [1.4, x, 0.178, 0.045, 0.05],
        [1.45, x, 0.166, 0.014, 0.018],
      ],
      { seg: 18, sub: 4 },
    )
    s.band('plate', [x, 1.265, 0.195], [0.067, 0.072], [0.03, 0.01], { count: 12 })
    s.band('steel', [x, 1.0, 0.2], [0.05, 0.052], [0.045, 0.016], { count: 12 })
    s.ball('light', [x, 0.985, 0.2], [0.036, 0.022, 0.038], { seg: 12, rows: 6 })
    s.tube(
      'light',
      [
        [x + k * 0.03, 1.38, 0.224],
        [x + k * 0.042, 1.24, 0.254],
        [x + k * 0.036, 1.08, 0.256],
      ],
      [0.006, 0.005],
    )
    // A stub fin on each pod.
    s.feather('trim', [k * 0.13, 1.33, 0.2], [k * 0.24, 1.09, 0.265], 0.045, { side: [0, 1, 0.3] })
    strap(s, 'base', k, { off: 0.022, size: [0.024, 0.008] })
    s.on('arm' + k)
    s.ball('plate', [k * 0.222, 1.452, 0.005], [0.079, 0.068, 0.088], {
      from: 1,
      to: -0.12,
      turn: [0, 0, -k * 0.42],
      seg: 16,
    })
    s.band('light', [k * 0.226, 1.438, 0.005], [0.079, 0.088], [0.009, 0.008], {
      count: 12,
      lift: (a) => -k * 0.032 * Math.cos(a),
    })
    s.on('fore' + k)
    s.band('light', [k * 0.212, 1.03, 0], [0.051, 0.058], [0.011, 0.008], { count: 10 })
    s.on('shin' + k)
    s.ball('plate', [k * 0.101, 0.49, -0.04], [0.05, 0.064, 0.044], { seg: 14, rows: 8 })
    s.tube(
      'light',
      [
        [k * 0.168, 0.36, 0.01],
        [k * 0.162, 0.24, 0.02],
        [k * 0.156, 0.13, 0.045],
      ],
      [0.005, 0.005],
    )
  }
  s.on('torso')
  s.slab('base', [0, 1.24, 0.17], [0.1, 0.26, 0.09])
  s.ring('plate', [0, 1.27, 0.222], 0.036, 0.009, [0, 0, 0])
  s.ball('light', [0, 1.27, 0.216], [0.031, 0.031, 0.016], { seg: 14, rows: 6 })
  helmet(s, { shell: 'shell', visor: 'glass', chin: 'base' })
  s.on('head')
  s.tube(
    'light',
    [
      [-0.128, 1.77, -0.056],
      [-0.08, 1.752, -0.138],
      [0, 1.742, -0.168],
      [0.08, 1.752, -0.138],
      [0.128, 1.77, -0.056],
    ],
    [0.0045, 0.0045],
    { side: [0, 1, 0] },
  )
  for (const k of sides) {
    // Swept fins either side of a central ridge.
    s.feather('trim', [k * 0.118, 1.82, -0.03], [k * 0.165, 1.96, 0.26], 0.036, {
      side: [0, 1, -0.5],
      bow: [k * 0.02, -0.02, 0],
    })
    s.loft(
      'plate',
      'x',
      [
        [0, 1.755, 0.012, 0.042, 0.05],
        [0.018, 1.755, 0.012, 0.042, 0.05],
        [0.03, 1.755, 0.012, 0.026, 0.032],
      ].map(([x, ...r]) => [k * (0.124 + x), ...r]),
      { seg: 16 },
    )
    s.ball('light', [k * 0.152, 1.755, 0.012], [0.008, 0.016, 0.018], { seg: 10, rows: 6 })
  }
  if (!royal) {
    s.tube(
      'trim',
      [
        [0, 1.93, -0.09],
        [0, 1.975, 0.01],
        [0, 1.95, 0.12],
        [0, 1.88, 0.2],
      ],
      [
        [0.008, 0.012],
        [0.012, 0.022],
        [0.012, 0.024],
        [0.004, 0.004],
      ],
    )
    return
  }
  // Circlet, halo and three golden feathers folded over each turbine.
  s.band('plate', [0, 1.875, 0.004], [0.13, 0.138, 0.148], [0.024, 0.016], {
    lift: (a) => -0.03 * Math.sin(a),
  })
  s.ball('light', [0, 1.905, -0.142], [0.018, 0.026, 0.012], { seg: 10, rows: 6 })
  for (const x of [-0.09, -0.047, 0, 0.047, 0.09]) {
    const high = 0.075 - Math.abs(x) * 0.42,
      z = -0.128 + x * x * 3.4
    s.feather('plate', [x, 1.9, z], [x * 1.35, 1.92 + high, z - 0.006], 0.017)
  }
  s.ring('plate', [0, 1.86, 0.245], 0.2, [0.007, 0.012], [0.12, 0, 0], { step: 3 })
  for (let i = 0; i < 9; i++) {
    const a = ((i + 1) / 10) * Math.PI
    s.feather(
      i % 2 ? 'light' : 'plate',
      [0.212 * Math.cos(a), 1.86 + 0.212 * Math.sin(a), 0.245],
      [(i % 2 ? 0.25 : 0.285) * Math.cos(a), 1.86 + (i % 2 ? 0.25 : 0.285) * Math.sin(a), 0.255],
      0.013,
    )
  }
  s.on('torso')
  for (const k of sides)
    for (let j = 0; j < 5; j++)
      s.feather(
        j === 4 ? 'trim' : 'plate',
        [k * (0.09 + j * 0.006), 1.415 - j * 0.035, 0.262],
        [k * (0.46 - j * 0.055), 1.3 - j * 0.115, 0.33 + j * 0.012],
        0.05 - j * 0.003,
        {
          side: [0, 1, 0],
          bow: [0, 0.055, 0.01],
          sway: (x) => Math.max(0, Math.abs(x) - 0.1) * 0.16,
        },
      )
}

// A closed helmet with a sculpted jaw and a visor that wraps the face.
export function helmet(s, { shell = 'shell', visor = 'glass', chin = 'base', grow = 0 } = {}) {
  s.on('head')
  s.loft(
    chin,
    'y',
    [
      [1.575, 0, 0.004, 0.07, 0.074],
      [1.605, 0, -0.006, 0.09, [0.1, 0.098]],
      [1.65, 0, -0.004, 0.108 + grow, [0.142 + grow, 0.122 + grow]],
      [1.7, 0, 0, 0.12 + grow, [0.15 + grow, 0.138 + grow]],
      [1.74, 0, 0.004, 0.122 + grow, [0.138 + grow, 0.146 + grow]],
    ],
    { seg: 26, sub: 4 },
  )
  s.loft(
    visor,
    'y',
    [
      [1.685, 0, -0.004, 0.112 + grow, [0.142 + grow, 0.08]],
      [1.72, 0, -0.004, 0.122 + grow, [0.156 + grow, 0.08]],
      [1.78, 0, -0.004, 0.127 + grow, [0.158 + grow, 0.08]],
      [1.84, 0, -0.002, 0.124 + grow, [0.142 + grow, 0.08]],
      [1.88, 0, 0, 0.1 + grow, [0.11 + grow, 0.07]],
    ],
    { seg: 28, sub: 4 },
  )
  // The crown comes down to the brow in front and the nape behind.
  s.loft(
    shell,
    'y',
    [
      [1.64, 0, 0.056, 0.092 + grow, [0.02, 0.078 + grow]],
      [1.7, 0, 0.044, 0.124 + grow, [0.04, 0.106 + grow]],
      [1.77, 0, 0.032, 0.135 + grow, [0.05, 0.126 + grow]],
      [1.83, 0, 0.018, 0.136 + grow, [0.1, 0.138 + grow]],
      [1.86, 0, 0.012, 0.132 + grow, [0.146 + grow, 0.14 + grow]],
      [1.905, 0, 0.014, 0.112 + grow, [0.126 + grow, 0.122 + grow]],
      [1.945, 0, 0.018, 0.07 + grow, [0.08 + grow, 0.08 + grow]],
      [1.962 + grow * 0.5, 0, 0.02, 0.008, 0.008],
    ],
    { seg: 28, sub: 4 },
  )
}
