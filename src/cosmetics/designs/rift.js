import {
  sides,
  belt,
  boots,
  core,
  goggles,
  hands,
  legs,
  skull,
  sleeves,
  trousers,
} from '../figure.js'

// A cloth head wrap: overlapping turns round the brow, a covered face and a tail.
function wrap(s, role, second) {
  s.on('head')
  s.ball(role, [0, 1.79, 0.016], [0.132, 0.162, 0.148], {
    from: 1,
    to: -0.2,
    turn: [0.25, 0, 0],
    seg: 22,
  })
  for (const [i, [y, tilt, h]] of [
    [1.835, 0.22, 0.06],
    [1.862, -0.2, 0.056],
    [1.895, 0.13, 0.052],
    [1.92, -0.12, 0.046],
  ].entries()) {
    const r = 0.136 - i * 0.012
    s.band(i === 2 ? second : role, [0, y, 0.014], [r, r + 0.002, r + 0.016], [h, 0.034], {
      power: 2,
      lift: (a) => tilt * 0.13 * Math.cos(a) - 0.014 * Math.sin(a),
    })
  }
  s.loft(
    role,
    'y',
    [
      [1.545, 0, 0.004, 0.085, 0.084],
      [1.6, 0, -0.008, 0.088, [0.102, 0.096]],
      [1.655, 0, -0.01, 0.102, [0.124, 0.112]],
      [1.705, 0, -0.004, 0.116, [0.138, 0.126]],
      [1.738, 0, 0, 0.119, [0.139, 0.132]],
    ],
    { seg: 22, fold: 0.004, sub: 5 },
  )
  // The loose end hangs from the knot.
  s.ball(second, [0.055, 1.84, 0.165], [0.034, 0.028, 0.026], { seg: 10, rows: 6 })
  for (const [x, long, w] of [
    [0.075, 0.36, 0.04],
    [0.04, 0.26, 0.034],
  ])
    s.tube(
      role,
      [
        [0.055, 1.84, 0.17],
        [x, 1.79, 0.205],
        [x * 1.15, 1.84 - long * 0.6, 0.21],
        [x * 1.3, 1.84 - long, 0.215],
      ],
      [
        [0.018, 0.014],
        [w, 0.01],
        [w * 1.05, 0.007],
        [w * 0.9, 0.006],
      ],
      { side: [1, 0, 0.15], power: 3.4, step: 6, sway: (_, y) => (1.83 - y) * 0.95 },
    )
}

function petals(s, at, turn, count, size, role, heart, open = 0.55) {
  const [cx, cy, cz] = at,
    [nx, ny] = turn
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2,
      c = Math.cos(a),
      d = Math.sin(a)
    // Petals lie across the way the flower faces.
    const out = [c * Math.cos(ny) + 0, d * Math.cos(nx), -c * Math.sin(ny) - d * Math.sin(nx)]
    const face = [Math.sin(ny), Math.sin(nx), Math.cos(nx) * Math.cos(ny)]
    s.feather(
      role,
      [cx + out[0] * size * 0.1, cy + out[1] * size * 0.1, cz + out[2] * size * 0.1],
      [0, 1, 2].map((j) => at[j] + out[j] * size + face[j] * size * open),
      size * 0.42,
      { side: [-d * Math.cos(ny), c, d * Math.sin(ny)] },
    )
  }
  s.ball(heart, at, [size * 0.2, size * 0.2, size * 0.2], { seg: 8, rows: 6 })
}

// The desert scout: a wrapped head, a poncho that moves, a sash and bound shins.
export function duneScout(s, index) {
  trousers(s, 'base', { fit: 0.034, end: 0.3, fold: 0.007 })
  boots(s, { upper: 'pack', cap: 'plate', cuff: '', lace: '', top: 0.3 })
  core(s, 'plate', { from: 0.96, to: 1.6, puff: 0.012, fold: 0.003, sub: 5 })
  sleeves(s, 'plate', { fit: 0.02, fold: 0.0055, end: 1.0 })
  hands(s, 'pack', { bulk: 0.004 })
  for (const k of sides) {
    s.on('shin' + k)
    for (let i = 0; i < 6; i++) {
      const y = 0.13 + i * 0.037
      s.band(
        'plate',
        [k * 0.1, y, 0.014],
        [0.057 + i * 0.0028, 0.063 + i * 0.0032],
        [0.034, 0.012],
        {
          count: 10,
          lift: (a) => 0.012 * Math.sin(a + i * 1.6 + k),
        },
      )
    }
    s.on('fore' + k)
    for (let i = 0; i < 4; i++)
      s.band(
        'trim',
        [k * 0.212, 0.97 + i * 0.03, 0],
        [0.046 + i * 0.002, 0.052 + i * 0.002],
        [0.029, 0.011],
        {
          count: 10,
          lift: (a) => 0.008 * Math.sin(a + i * 1.9),
        },
      )
  }
  // Sash with a knot at the hip.
  for (const [y, tilt] of [
    [1.02, 0.014],
    [1.055, -0.012],
  ])
    belt(s, 'trim', y, 0.052, { puff: 0.024, t: 0.028, power: 2, lift: (a) => tilt * Math.cos(a) })
  s.ball('trim', [0.155, 1.03, 0.07], [0.03, 0.032, 0.03], { seg: 10, rows: 6 })
  for (const [x, long] of [
    [0.175, 0.32],
    [0.14, 0.25],
  ])
    s.tube(
      'trim',
      [
        [0.158, 1.02, 0.085],
        [x, 0.95, 0.13],
        [x * 1.05, 1.02 - long, 0.145],
      ],
      [
        [0.018, 0.012],
        [0.032, 0.009],
        [0.036, 0.006],
      ],
      { side: [1, 0, -0.4], power: 3.4, step: 6, sway: (_, y) => (1.02 - y) * 0.7 },
    )
  s.on('torso')
  // The poncho drapes off the shoulders to a point front and back.
  const folds = (a, y) => 0.013 * Math.sin(a * 9 + 1) * Math.min(1, (1.5 - y) * 3.4)
  const drape = (role, from, to, out) => {
    const rows = [],
      seg = 44,
      count = 12
    for (let i = 0; i <= count; i++) {
      const t = from + ((to - from) * i) / count
      rows.push(
        Array.from({ length: seg }, (_, j) => {
          const a = (j / seg) * Math.PI * 2,
            sin = Math.sin(a),
            cos = Math.cos(a)
          const point = 0.09 * Math.abs(sin) ** 1.5 - 0.05 * Math.abs(cos) ** 3
          const y = 1.535 - (0.29 + point) * t ** 1.45
          const flare = Math.min(1, t * 1.7)
          const r = [
            0.098 + 0.165 * flare ** 0.72 + 0.02 * t,
            0.09 + 0.09 * flare ** 0.8 + 0.032 * t,
          ]
          return [
            cos * (r[0] + out + folds(a, y)),
            y + out * (1 - t) * 0.6,
            0.012 + sin * (r[1] + out + folds(a, y)) + (sin > 0 ? 0.012 * t : 0),
          ]
        }),
      )
    }
    s.sheet(role, rows.flat(), seg, { sway: (_, y, z) => (z > 0 ? (1.4 - y) * 0.3 : 0) })
  }
  drape('shell', 0, 0.86, 0)
  drape('trim', 0.78, 0.88, 0.004)
  drape('plate', 0.9, 1, 0.002)
  // A satchel slung across the back.
  s.tube(
    'pack',
    [
      [-0.15, 1.12, -0.135],
      [0.0, 1.3, -0.205],
      [0.13, 1.49, -0.09],
      [0.13, 1.52, 0.03],
      [0.02, 1.38, 0.19],
      [-0.14, 1.12, 0.175],
    ],
    [0.017, 0.007],
    { side: [0.7, 0.7, 0], power: 4 },
  )
  s.loft(
    'pack',
    'z',
    [
      [0, 0, 0, 0.09, 0.066, 3.4],
      [0.05, 0, 0, 0.096, 0.07, 3.4],
      [0.066, 0, 0, 0.08, 0.055, 3.4],
    ],
    { at: [-0.15, 1.06, 0.13], turn: [0.05, -0.55, 0.12], seg: 20 },
  )
  s.loft(
    'trim',
    'z',
    [
      [0, 0, 0, 0.1, 0.036, 3.4],
      [0.014, 0, 0, 0.1, 0.036, 3.4],
      [0.02, 0, 0, 0.088, 0.026, 3.4],
    ],
    { at: [-0.183, 1.097, 0.183], turn: [0.05, -0.55, 0.12], seg: 18 },
  )
  s.slab('steel', [-0.188, 1.062, 0.203], [0.022, 0.03, 0.012], [0, -0.55, 0.12])
  skull(s, 'skin', { ears: false })
  wrap(s, index === 5 ? 'plate' : 'shell', 'trim')
  goggles(s, {
    frame: 'pack',
    lens: index === 5 ? 'light' : 'glass',
    band: 'base',
    y: 1.785,
    grow: 0.006,
  })
  if (index === 6) {
    // A hibiscus behind one ear and a clasp at the shoulder.
    s.on('head')
    petals(s, [0.142, 1.85, 0.03], [0.2, 1.25], 5, 0.088, 'trim', 'light')
    s.on('torso')
    petals(s, [-0.09, 1.44, 0.18], [0.5, 0], 5, 0.062, 'trim', 'light')
  } else if (index === 7) {
    s.on('torso')
    // A lotus opens across the shoulders.
    petals(s, [0, 1.35, 0.215], [0.2, 0], 8, 0.13, 'plate', 'light', 0.3)
    petals(s, [0, 1.35, 0.23], [0.2, 0], 7, 0.088, 'trim', 'light', 0.75)
    s.on('head')
    petals(s, [0, 1.92, -0.13], [0.6, Math.PI], 6, 0.05, 'plate', 'light', 0.7)
  }
}

// The temple guardian: a striped headdress, broad collar, scarab and pleated kilt.
export function guardian(s, index) {
  const eclipse = index === 9
  legs(s, 'base', { end: 0.12 })
  core(s, 'base', { from: 0.8, to: 1.6, puff: 0.004 })
  core(s, 'shell', { from: 1.02, to: 1.47, puff: 0.012 })
  boots(s, { upper: 'pack', cap: 'plate', cuff: '', lace: '', top: 0.09 })
  s.on('torso')
  // Pleats, longer at the back, with a jewelled panel in front.
  const seg = 48,
    skirt = (_, y) => 0.98 - y
  for (const [role, y0, y1, out] of [
    ['plate', 1.015, 0.66, 0],
    ['shell', 0.665, 0.63, 0.003],
  ]) {
    const rings = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6,
        y = y0 + (y1 - y0) * t,
        grown = role === 'shell' ? 1 : t
      return [
        y,
        0.182 + 0.046 * grown ** 0.8 + out,
        0.132 + 0.046 * grown + out,
        0.15 + 0.046 * grown + out,
      ]
    })
    const pts = []
    rings.forEach(([y, w, f, b], i) => {
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          pleat = 0.007 * Math.min(1, i / 2 + (role === 'shell' ? 1 : 0)) * (j % 2 ? 1 : -1)
        const sin = Math.sin(a)
        pts.push([
          Math.cos(a) * (w + pleat),
          y -
            (role === 'shell' || i ? 0.03 * Math.max(0, sin) * (role === 'shell' ? 1 : i / 6) : 0),
          sin * ((sin < 0 ? f : b) + pleat),
        ])
      }
    })
    s.sheet(role, pts, seg, { skirt })
  }
  belt(s, 'trim', 1.02, 0.05, { puff: 0.022, t: 0.022 })
  belt(s, 'light', 1.02, 0.012, { puff: 0.034, t: 0.008 })
  s.tube(
    'trim',
    [
      [0, 1.01, -0.158],
      [0, 0.85, -0.18],
      [0, 0.66, -0.194],
    ],
    [
      [0.036, 0.01],
      [0.044, 0.01],
      [0.058, 0.01],
    ],
    { side: [1, 0, 0], power: 4, skirt },
  )
  for (const y of [0.92, 0.84, 0.76, 0.69])
    s.slab(
      'plate',
      [0, y, -0.2 + (y - 0.69) * 0.09],
      [0.074 + (0.92 - y) * 0.12, 0.012, 0.012],
      [0.08, 0, 0],
      { skirt },
    )
  // Collar: rows of beads over the shoulders.
  for (const [i, role] of ['plate', 'trim', 'plate', 'shell', 'plate'].entries()) {
    const t = i / 4
    s.band(
      role,
      [0, 1.515 - t * 0.085, 0.006 + t * 0.006],
      [0.094 + t * 0.106, 0.092 + t * 0.074, 0.092 + t * 0.076],
      [0.032, 0.02],
      { lift: (a) => -0.04 * t * Math.abs(Math.sin(a)) ** 1.4 },
    )
  }
  // The scarab on the back opens its wing cases over folded wings.
  s.ball('trim', [0, 1.235, 0.15], [0.074, 0.105, 0.06], { seg: 18 })
  s.ball('plate', [0, 1.345, 0.15], [0.052, 0.036, 0.045], { seg: 14, rows: 8 })
  s.ball('light', [0, 1.4, 0.158], [0.022, 0.022, 0.018], { seg: 10, rows: 6 })
  s.tube(
    'plate',
    [
      [0, 1.33, 0.208],
      [0, 1.24, 0.214],
      [0, 1.14, 0.195],
    ],
    0.006,
  )
  for (const k of sides) {
    s.tube(
      'plate',
      [
        [k * 0.04, 1.36, 0.17],
        [k * 0.075, 1.42, 0.175],
        [k * 0.03, 1.445, 0.172],
      ],
      [0.011, 0.01, 0.003],
    )
    for (let j = 0; j < 5; j++)
      s.feather(
        ['plate', 'trim', 'plate', 'shell', 'plate'][j],
        [k * 0.06, 1.29 - j * 0.028, 0.155],
        [k * (0.3 - j * 0.03), 1.39 - j * 0.1, 0.2],
        0.036,
        { side: [0, 1, 0], bow: [0, 0.01, 0.018] },
      )
    s.on('arm' + k)
    s.band('plate', [k * 0.215, 1.325, 0.004], [0.057, 0.064], [0.05, 0.016], { count: 12 })
    s.band('light', [k * 0.215, 1.325, 0.004], [0.062, 0.069], [0.012, 0.012], { count: 12 })
    s.on('fore' + k)
    s.loft(
      'plate',
      'y',
      [
        [0.955, k * 0.212, 0, 0.04, 0.046],
        [0.965, k * 0.212, 0, 0.042, 0.048],
        [1.08, k * 0.212, 0.002, 0.052, 0.058],
        [1.095, k * 0.212, 0.002, 0.048, 0.054],
      ],
      { seg: 16 },
    )
    s.band('trim', [k * 0.212, 1.02, 0.001], [0.05, 0.056], [0.022, 0.01], { count: 10 })
    s.on('shin' + k)
    s.loft(
      'plate',
      'y',
      [
        [0.13, k * 0.099, 0.005, 0.043, 0.048],
        [0.15, k * 0.099, 0.006, 0.045, 0.05],
        [0.36, k * 0.102, 0.012, 0.061, [0.06, 0.07]],
        [0.44, k * 0.102, -0.01, 0.05, [0.06, 0.03]],
      ],
      { seg: 18 },
    )
    s.tube(
      'light',
      [
        [k * 0.1, 0.4, -0.066],
        [k * 0.1, 0.3, -0.055],
        [k * 0.1, 0.17, -0.047],
      ],
      0.005,
    )
    s.on('torso')
  }
  sleeves(s, 'base', { fit: 0.002, end: 0.95, fold: 0 })
  hands(s, 'pack')
  skull(s, 'plate', { ears: false })
  s.on('head')
  // Enamelled eyes and brows on a golden mask.
  for (const k of sides) {
    s.tube(
      'light',
      [
        [k * 0.02, 1.765, -0.119],
        [k * 0.05, 1.775, -0.117],
        [k * 0.085, 1.765, -0.094],
      ],
      [
        [0.006, 0.006],
        [0.012, 0.008],
        [0.004, 0.004],
      ],
    )
    s.tube(
      'base',
      [
        [k * 0.018, 1.803, -0.119],
        [k * 0.055, 1.816, -0.112],
        [k * 0.097, 1.8, -0.085],
      ],
      [0.006, 0.007, 0.004],
    )
  }
  s.tube(
    'base',
    [
      [-0.03, 1.68, -0.115],
      [0, 1.677, -0.121],
      [0.03, 1.68, -0.115],
    ],
    0.004,
  )
  // The striped headdress falls in two lappets and is gathered behind.
  s.ball('shell', [0, 1.8, 0.02], [0.142, 0.165, 0.15], {
    from: 1,
    to: -0.12,
    turn: [0.2, 0, 0],
    seg: 24,
  })
  for (const k of sides)
    for (let i = 0; i < 8; i++) {
      const t = i / 7,
        y = 1.86 - t * 0.36
      s.tube(
        i % 2 ? 'plate' : 'shell',
        [
          [k * (0.1 + 0.03 * Math.sin(t * 3)), y, -0.055 - 0.05 * t],
          [k * (0.142 + 0.045 * Math.sin(t * 2.6)), y + 0.004, 0.015],
          [k * (0.1 + 0.02 * Math.sin(t * 3)), y, 0.12 + 0.02 * Math.sin(t * 3)],
        ],
        [
          [0.028, 0.013],
          [0.03, 0.018],
          [0.028, 0.013],
        ],
        { side: [0, 1, 0], power: 3 },
      )
    }
  for (let i = 0; i < 6; i++)
    s.band(
      i % 2 ? 'plate' : 'shell',
      [0, 1.72 - i * 0.045, 0.125 + i * 0.006],
      [0.078 - i * 0.009, 0.05, 0.05 - i * 0.004],
      [0.05, 0.02],
      { count: 10 },
    )
  s.band('plate', [0, 1.865, 0.01], [0.138, 0.134, 0.15], [0.036, 0.018], {
    lift: (a) => -0.022 * Math.sin(a),
  })
  // A rearing cobra at the brow.
  s.tube(
    'plate',
    [
      [0, 1.9, -0.13],
      [0, 1.93, -0.17],
      [0, 1.975, -0.158],
      [0, 1.995, -0.185],
    ],
    [
      [0.01, 0.01],
      [0.026, 0.01],
      [0.02, 0.01],
      [0.007, 0.006],
    ],
    { side: [1, 0, 0] },
  )
  if (!eclipse) return
  // The eclipse: a dark sun in a burning ring, held over the shoulders.
  s.on('torso')
  s.ball('base', [0, 1.77, 0.31], [0.15, 0.15, 0.02], { seg: 28, rows: 8 })
  s.ring('light', [0, 1.77, 0.31], 0.165, 0.011, [0, 0, 0], { step: 3 })
  s.ring('plate', [0, 1.77, 0.31], 0.2, [0.012, 0.009], [0, 0, 0], { step: 3 })
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      r = i % 2 ? 0.25 : 0.29
    s.feather(
      i % 2 ? 'light' : 'plate',
      [0.205 * Math.cos(a), 1.77 + 0.205 * Math.sin(a), 0.31],
      [r * Math.cos(a), 1.77 + r * Math.sin(a), 0.315],
      0.018,
    )
  }
  s.tube(
    'plate',
    [
      [0, 1.42, 0.17],
      [0, 1.5, 0.27],
      [0, 1.6, 0.31],
    ],
    [0.016, 0.014, 0.012],
  )
}
