// The body under every outfit, and the clothes most of them share. Everything is
// drawn in the resting pose: feet at 0, shoulders near 1.45 and the crown near 1.95.

export const sides = [-1, 1]

// Half width, front depth and back depth of the trunk at each height.
const trunk = [
  [0.8, 0.1, 0.085, 0.09],
  [0.86, 0.152, 0.106, 0.122],
  [0.93, 0.166, 0.112, 0.134],
  [1.0, 0.153, 0.108, 0.117],
  [1.08, 0.137, 0.104, 0.099],
  [1.18, 0.152, 0.116, 0.106],
  [1.29, 0.182, 0.133, 0.122],
  [1.38, 0.193, 0.131, 0.124],
  [1.445, 0.184, 0.11, 0.112],
  [1.49, 0.146, 0.085, 0.09],
  [1.53, 0.088, 0.066, 0.072],
  [1.58, 0.06, 0.056, 0.058],
  [1.66, 0.056, 0.054, 0.056],
]
export function girth(y) {
  const above = trunk.findIndex((r) => r[0] > y),
    i = above < 0 ? trunk.length - 2 : Math.max(0, above - 1),
    [a, b] = [trunk[i], trunk[i + 1]]
  const f = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * f)
}

// A close layer over the trunk, `puff` metres off the body.
export function core(s, role, { from = 0.8, to = 1.66, puff = () => 0, ...o } = {}) {
  s.on('torso')
  const rows = trunk.filter(([y]) => y > from + 0.015 && y < to - 0.015)
  const row = (y) => [y, ...girth(y)]
  s.loft(
    role,
    'y',
    [row(from), ...rows, row(to)].map(([y, w, f, b]) => {
      const p = typeof puff === 'function' ? puff(y) : puff
      return [y, 0, 0, w + p, [f + p, b + p], 2.35]
    }),
    { seg: 26, ...o },
  )
}

// A belt, hem or collar that follows the trunk.
export function belt(s, role, y, h, { puff = 0.012, t = 0.018, ...o } = {}) {
  s.on('torso')
  const [w, f, b] = girth(y)
  s.band(role, [0, y, 0], [w + puff, f + puff, b + puff], [h, t], { shape: 2.35, ...o })
}

// A jacket with a gathered hem, open at the throat.
export function jacket(s, role, { hem = 0.98, puff = 0.024, top = 1.52, ...o } = {}) {
  core(s, role, {
    from: hem,
    to: top,
    puff: (y) => puff * (1 + 0.55 * Math.exp(-(((y - hem - 0.07) / 0.06) ** 2))),
    fold: 0.0035,
    sub: 5,
    ...o,
  })
}

export function strap(
  s,
  role,
  k,
  { x = 0.115, low = 1.0, size = [0.021, 0.008], off = 0.03 } = {},
) {
  s.on('torso')
  const at = (y, front, inset = 1) => {
    const [, f, b] = girth(y)
    return [k * x * inset, y, front ? -(f + off) : b + off]
  }
  s.tube(
    role,
    [
      at(low, true, 1.22),
      at(1.18, true, 1.08),
      at(1.33, true),
      [k * x, 1.455, -0.095],
      [k * x, 1.512, 0.005],
      [k * x, 1.46, 0.115],
      at(1.33, false),
    ],
    [size, size],
    { side: [1, 0, 0], power: 4, step: 5 },
  )
}

// Trousers. `fit` is added to the leg and `end` is where they stop.
export function trousers(s, role, { fit = 0.012, end = 0.26, fold = 0.004, seat = role } = {}) {
  core(s, seat, { from: 0.8, to: 1.06, puff: 0.008 + fit * 0.4 })
  for (const k of sides) {
    const x = k * 0.098
    s.on('leg' + k)
    s.loft(
      role,
      'y',
      [
        [0.985, x - k * 0.012, 0.004, 0.05, 0.07],
        [0.93, x - k * 0.006, 0.004, 0.086 + fit, 0.105 + fit],
        [0.83, x, 0.002, 0.086 + fit, [0.098 + fit, 0.1 + fit]],
        [0.7, x + k * 0.003, 0, 0.076 + fit, [0.092 + fit, 0.084 + fit]],
        [0.58, x + k * 0.004, 0, 0.062 + fit, [0.074 + fit, 0.066 + fit]],
        [0.5, x + k * 0.003, 0, 0.056 + fit, 0.062 + fit],
        [0.455, x + k * 0.003, 0.004, 0.044 + fit * 0.6, 0.05 + fit * 0.6],
      ],
      { fold, sub: 6, seg: 16 },
    )
    s.on('shin' + k)
    if (end < 0.48)
      s.loft(
        role,
        'y',
        [
          [0.55, x + k * 0.003, 0.002, 0.04, 0.046],
          [0.51, x + k * 0.003, 0, 0.055 + fit, 0.06 + fit],
          [0.43, x + k * 0.004, 0.012, 0.055 + fit, [0.052 + fit, 0.066 + fit]],
          [0.35, x + k * 0.004, 0.017, 0.054 + fit, [0.05 + fit, 0.068 + fit]],
          [end, x + k * 0.002, 0.012, 0.045 + fit * 1.15, 0.052 + fit * 1.15],
        ],
        { fold, sub: 6, seg: 16 },
      )
  }
}

// Bare legs from the shorts or skirt down.
export function legs(s, role = 'skin', { from = 0.9, end = 0.1 } = {}) {
  for (const k of sides) {
    const x = k * 0.098
    s.on('leg' + k)
    s.loft(
      role,
      'y',
      [
        [from, x, 0.003, 0.08, 0.092],
        [0.72, x + k * 0.003, 0, 0.074, 0.084],
        [0.58, x + k * 0.004, 0, 0.056, 0.062],
        [0.52, x + k * 0.003, -0.004, 0.052, 0.058],
        [0.46, x + k * 0.003, 0.002, 0.042, 0.044],
      ],
      { sub: 4, seg: 14 },
    )
    s.on('shin' + k)
    s.loft(
      role,
      'y',
      [
        [0.54, x + k * 0.003, -0.002, 0.044, 0.05],
        [0.47, x + k * 0.003, 0.002, 0.048, 0.05],
        [0.37, x + k * 0.005, 0.014, 0.052, [0.044, 0.062]],
        [0.25, x + k * 0.002, 0.008, 0.038, 0.044],
        [0.14, x, 0.006, 0.032, 0.036],
        [end, x, 0.004, 0.034, 0.04],
      ],
      { sub: 4, seg: 14 },
    )
  }
}

// Boots with a shaped last, a toe cap, a lugged sole and laces.
export function boots(
  s,
  {
    upper = 'pack',
    sole = 'sole',
    cap = upper,
    cuff = 'trim',
    lace = 'plate',
    top = 0.33,
    wide = 1,
  } = {},
) {
  for (const k of sides) {
    const x = k * 0.1
    s.on('shin' + k)
    if (top > 0.1)
      s.loft(
        upper,
        'y',
        [
          [0.05, x, 0.018, 0.05 * wide, 0.058],
          [0.12, x, 0.012, 0.055 * wide, [0.066, 0.06]],
          [0.19, x, 0.012, 0.05 * wide, 0.058],
          [Math.max(0.24, top - 0.06), x + k * 0.002, 0.014, 0.06 * wide, 0.066],
          [top, x + k * 0.003, 0.015, 0.067 * wide, 0.075],
        ],
        { fold: 0.0022, sub: 5, seg: 16 },
      )
    const foot = (role, inset = 0, heel = 0.092) =>
      s.loft(
        role,
        'z',
        [
          [heel - inset, x, 0.055, 0.026, 0.03],
          [heel - 0.014, x, 0.06, 0.047 * wide - inset, 0.05 - inset],
          [0.03, x, 0.075, 0.056 * wide - inset, 0.066 - inset],
          [-0.06, x + k * 0.004, 0.068, 0.058 * wide - inset, 0.064 - inset],
          [-0.13, x + k * 0.007, 0.054, 0.062 * wide - inset, 0.05 - inset],
          [-0.19, x + k * 0.005, 0.047, 0.053 * wide - inset, 0.042 - inset],
          [-0.225 + inset, x + k * 0.002, 0.04, 0.03 * wide, 0.026],
        ],
        { sub: 4, seg: 16 },
      )
    foot(upper)
    if (cap !== upper)
      s.loft(
        cap,
        'z',
        [
          [-0.128, x + k * 0.007, 0.054, 0.065 * wide, 0.053],
          [-0.15, x + k * 0.007, 0.052, 0.064 * wide, 0.05],
          [-0.196, x + k * 0.005, 0.046, 0.053 * wide, 0.043],
          [-0.231, x + k * 0.002, 0.038, 0.03 * wide, 0.027],
        ],
        { seg: 16 },
      )
    // The outsole curls up at the toe and has a raised heel.
    s.loft(
      sole,
      'z',
      [
        [0.102, x, 0.02, 0.038 * wide, 0.014, 3],
        [0.085, x, 0.02, 0.056 * wide, 0.02, 3],
        [0.02, x, 0.018, 0.058 * wide, 0.018, 3],
        [-0.06, x + k * 0.004, 0.019, 0.061 * wide, 0.015, 3],
        [-0.135, x + k * 0.007, 0.018, 0.069 * wide, 0.018, 3],
        [-0.2, x + k * 0.005, 0.023, 0.06 * wide, 0.016, 3],
        [-0.24, x + k * 0.002, 0.03, 0.034 * wide, 0.011, 3],
      ],
      { sub: 3, seg: 14 },
    )
    if (lace)
      for (let i = 0; i < 4; i++) {
        const y = 0.116 + i * 0.03,
          z = -0.082 + i * 0.012
        s.tube(
          lace,
          [
            [x - 0.034, y - 0.006, z + 0.026],
            [x, y + 0.003, z],
            [x + 0.034, y - 0.006, z + 0.026],
          ],
          0.0052,
          { seg: 5, step: 3 },
        )
      }
    if (cuff && top > 0.15)
      s.band(cuff, [x + k * 0.003, top, 0.015], [0.069 * wide, 0.077], [0.036, 0.02], {
        count: 12,
      })
  }
}

// Sleeves. `end` is where the cloth stops, and `fore` can be another colour.
export function sleeves(
  s,
  role,
  { fit = 0.012, fore = role, end = 0.95, cuff, fold = 0.0035, cap = 0 } = {},
) {
  for (const k of sides) {
    const x = k * 0.212
    const bare = end > 1.18
    s.on('arm' + k)
    s.loft(
      role,
      'y',
      [
        [1.505 + cap, x - k * 0.034, 0.004, 0.022, 0.03],
        [1.488 + cap, x - k * 0.022, 0.004, 0.05 + fit, 0.056 + fit],
        [1.435, x, 0.005, 0.058 + fit + cap, 0.068 + fit + cap],
        [1.36, x + k * 0.003, 0.005, 0.054 + fit, 0.062 + fit],
        ...(bare
          ? [[end, x + k * 0.003, 0.004, 0.052 + fit * 1.5, 0.058 + fit * 1.5]]
          : [
              [1.26, x + k * 0.002, 0.005, 0.047 + fit, 0.053 + fit],
              [1.17, x, 0.005, 0.043 + fit, 0.047 + fit],
              [1.13, x, 0.003, 0.032 + fit * 0.5, 0.034 + fit * 0.5],
            ]),
      ],
      { fold, sub: 5, seg: 14 },
    )
    if (bare) {
      if (cuff)
        s.band(
          cuff,
          [x + k * 0.003, end + 0.008, 0.004],
          [0.055 + fit * 1.5, 0.061 + fit * 1.5],
          [0.02, 0.012],
          { count: 12 },
        )
      continue
    }
    s.on('fore' + k)
    s.loft(
      fore,
      'y',
      [
        [1.205, x, 0.005, 0.03 + fit * 0.5, 0.033 + fit * 0.5],
        [1.17, x, 0.005, 0.043 + fit, 0.046 + fit],
        [1.1, x, 0.003, 0.043 + fit, 0.048 + fit],
        [Math.min(1.09, end + 0.05), x, 0, 0.034 + fit * 1.25, 0.04 + fit * 1.25],
        [end, x, -0.001, 0.03 + fit * 0.8, 0.036 + fit * 0.8],
      ],
      { fold, sub: 6, seg: 14 },
    )
    if (cuff)
      s.band(cuff, [x, end + 0.012, -0.001], [0.035 + fit, 0.041 + fit], [0.034, 0.016], {
        count: 12,
      })
  }
}

export function arms(s, role = 'skin') {
  for (const k of sides) {
    const x = k * 0.212
    s.on('arm' + k)
    s.loft(
      role,
      'y',
      [
        [1.47, x, 0.005, 0.045, 0.052],
        [1.38, x, 0.004, 0.049, 0.056],
        [1.28, x, 0.004, 0.044, 0.05],
        [1.18, x, 0.005, 0.037, 0.04],
        [1.14, x, 0.004, 0.026, 0.028],
      ],
      { sub: 3, seg: 12 },
    )
    s.on('fore' + k)
    s.loft(
      role,
      'y',
      [
        [1.2, x, 0.005, 0.028, 0.03],
        [1.16, x, 0.004, 0.037, 0.04],
        [1.09, x, 0.002, 0.037, 0.043],
        [0.98, x, 0, 0.026, 0.033],
        [0.92, x, -0.001, 0.024, 0.031],
      ],
      { sub: 3, seg: 12 },
    )
  }
}

// A relaxed hand with four fingers and a thumb. `bulk` thickens it for gloves.
export function hands(s, role = 'base', { bulk = 0.004, cuff, tips = role } = {}) {
  for (const k of sides) {
    const x = k * 0.212
    s.on('fore' + k)
    s.loft(
      role,
      'y',
      [
        [0.965, x, -0.001, 0.029 + bulk, 0.036 + bulk],
        [0.925, x, -0.002, 0.025 + bulk, 0.034 + bulk],
        [0.88, x, -0.005, 0.026 + bulk, 0.047 + bulk, 2.6],
        [0.845, x - k * 0.004, -0.005, 0.024 + bulk, 0.047 + bulk, 2.6],
        [0.82, x - k * 0.007, -0.004, 0.018 + bulk, 0.04 + bulk, 2.6],
      ],
      { sub: 3, seg: 14 },
    )
    for (const [i, z] of [-0.037, -0.013, 0.011, 0.033].entries()) {
      const long = [0.062, 0.072, 0.067, 0.052][i]
      s.tube(
        tips,
        [
          [x - k * 0.005, 0.842, z],
          [x - k * 0.012, 0.83 - long * 0.55, z * 1.04 - 0.002],
          [x - k * 0.032, 0.827 - long, z - 0.004],
        ],
        [0.0125 + bulk * 0.7, 0.0122 + bulk * 0.7, 0.009 + bulk * 0.6],
        { seg: 7, step: 3 },
      )
    }
    s.tube(
      tips,
      [
        [x - k * 0.008, 0.9, -0.03],
        [x - k * 0.02, 0.868, -0.058],
        [x - k * 0.027, 0.83, -0.066],
      ],
      [0.016 + bulk, 0.0145 + bulk, 0.0095 + bulk],
      { seg: 7, step: 3 },
    )
    if (cuff)
      s.loft(
        cuff,
        'y',
        [
          [0.94, x, -0.001, 0.034 + bulk, 0.041 + bulk],
          [0.965, x, -0.001, 0.036 + bulk, 0.043 + bulk],
          [1.03, x, 0.001, 0.046 + bulk, 0.053 + bulk],
          [1.045, x, 0.001, 0.047 + bulk, 0.054 + bulk],
        ],
        { seg: 14 },
      )
  }
}

// A head with a brow, nose, jaw and ears.
export function skull(s, role = 'skin', { ears = true, nose = true } = {}) {
  s.on('head')
  s.loft(
    role,
    'y',
    [
      [1.555, 0, 0.012, 0.05, 0.052],
      [1.6, 0, 0.0, 0.056, [0.062, 0.058]],
      [1.622, 0, -0.022, 0.058, [0.068, 0.07]],
      [1.655, 0, -0.01, 0.085, [0.1, 0.098]],
      [1.7, 0, -0.002, 0.102, [0.114, 0.118]],
      [1.76, 0, 0.004, 0.112, [0.118, 0.13]],
      [1.82, 0, 0.007, 0.114, [0.118, 0.132]],
      [1.875, 0, 0.01, 0.1, [0.104, 0.118]],
      [1.915, 0, 0.012, 0.064, [0.066, 0.078]],
      [1.93, 0, 0.012, 0.012, 0.014],
    ],
    { sub: 4, seg: 22 },
  )
  if (nose)
    s.tube(
      role,
      [
        [0, 1.775, -0.107],
        [0, 1.745, -0.126],
        [0, 1.722, -0.136],
        [0, 1.709, -0.115],
      ],
      [
        [0.01, 0.008],
        [0.012, 0.013],
        [0.018, 0.016],
        [0.009, 0.006],
      ],
      { seg: 8 },
    )
  if (ears)
    for (const k of sides)
      s.ball(role, [k * 0.116, 1.752, 0.012], [0.014, 0.034, 0.022], {
        turn: [0.15, k * 0.35, 0],
        seg: 10,
        rows: 6,
      })
}

// Goggles that wrap the brow, with a strap round the back.
export function goggles(
  s,
  { frame = 'base', lens = 'light', band = 'pack', y = 1.775, grow = 0, tilt = 0 } = {},
) {
  s.on('head')
  for (const k of sides) {
    s.loft(
      frame,
      'z',
      [
        [0.02, 0, 0, 0.05, 0.036, 2.6],
        [-0.012, 0, 0, 0.056, 0.042, 2.6],
        [-0.026, 0, 0, 0.052, 0.038, 2.6],
      ],
      { at: [k * 0.052, y, -0.115 - grow], turn: [tilt, -k * 0.34, 0], seg: 16 },
    )
    s.loft(
      lens,
      'z',
      [
        [0, 0, 0, 0.044, 0.031, 2.6],
        [-0.028, 0, 0, 0.043, 0.03, 2.6],
        [-0.036, 0, 0, 0.03, 0.02, 2.4],
      ],
      { at: [k * 0.052, y, -0.115 - grow], turn: [tilt, -k * 0.34, 0], seg: 16 },
    )
  }
  s.band(band, [0, y, 0.006], [0.121 + grow, 0.122 + grow, 0.14 + grow], [0.034, 0.012], {
    lift: (a) => 0.012 * Math.sin(a),
  })
}

// Loose hair: a cap of it, then locks that follow the head and flick out.
export function hair(s, locks, { role = 'hair', cap = 0.0 } = {}) {
  s.on('head')
  s.ball(role, [0, 1.79, 0.016], [0.128 + cap, 0.152 + cap, 0.143 + cap], {
    from: 1,
    to: -0.1,
    turn: [0.32, 0, 0],
  })
  for (const [pts, w, thick = 0.55, free = 0] of locks)
    s.tube(
      role,
      pts,
      [
        [w * 0.7, w * 0.4],
        [w, w * thick],
        [w * 0.7, w * thick * 0.8],
        [0.001, 0.001],
      ],
      {
        seg: 7,
        step: 4,
        sway: free ? (x, y) => (pts[0][1] - y) * free : 0,
      },
    )
}

// A scarf wound round the neck, with tails that hang from the nape and stream back.
export function scarf(
  s,
  role,
  {
    tails = [
      [0.05, 0.62, 0.046],
      [-0.035, 0.5, 0.04],
    ],
    hem,
    y = 1.545,
    bulk = 1,
  } = {},
) {
  s.on('torso')
  s.band(role, [0, y - 0.02, 0.004], [0.104 * bulk, 0.1 * bulk, 0.1 * bulk], [0.075, 0.052], {
    power: 2,
    lift: (a) => 0.018 * Math.sin(a) + 0.008 * Math.sin(a * 3),
  })
  s.band(role, [0, y + 0.022, 0.006], [0.09 * bulk, 0.088 * bulk, 0.088 * bulk], [0.06, 0.044], {
    power: 2,
    lift: (a) => 0.02 * Math.sin(a + 0.6) + 0.006 * Math.sin(a * 2),
  })
  for (const [x, long, wide] of tails) {
    const top = y + 0.005,
      z = 0.115 * bulk
    const pts = [0, 0.12, 0.4, 0.7, 1].map((t) => [
      x * (1 + t * 0.9),
      top - long * t,
      z + 0.055 * Math.min(1, t * 5) + 0.012 * Math.sin(t * 7),
    ])
    const o = { side: [1, 0, 0.12], power: 3.4, step: 5, sway: (_, py) => (top - py) * 0.95 }
    s.tube(
      role,
      pts,
      [
        [wide * 0.6, 0.014],
        [wide * 0.85, 0.011],
        [wide, 0.008],
        [wide, 0.007],
        [wide * 1.05, 0.006],
      ],
      o,
    )
    if (hem) {
      const cut = (t) => [x * (1 + t * 0.9), top - long * t, z + 0.055 + 0.012 * Math.sin(t * 7)]
      s.tube(
        hem,
        [cut(0.86), cut(0.94)],
        [
          [wide * 1.04, 0.011],
          [wide * 1.05, 0.011],
        ],
        o,
      )
    }
  }
}
