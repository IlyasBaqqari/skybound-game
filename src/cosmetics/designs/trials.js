import { arms, boxes, eyes, helmet, legs, neck, onChest, sides, strap, trunk } from '../robot.js'
import { armBand, cuirass, gorget, legBand, pauldron, plumage, wound } from '../armour.js'

const { PI, abs, cos, exp, sin } = Math

// A studded leather jacket and a spiked crest.
export function rebel(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'plate' })
  legs(s, { heel: 'trim', shaft: 'joint' })
  // A padded leather yoke for the spikes to sit in.
  pauldron(s, ['joint'], { top: 1.215, lift: 0.012, flare: 0.006 })
  helmet(s, { size: [0.72, 0.65, 0.68], at: [0, 1.62, 0], r: 0.19, open: null })
  s.on('head')
  s.block('glass', [0, 1.62, -0.275], [0.71, 0.25, 0.18], { r: 0.08, power: 4 })
  eyes(s, { x: 0.0, y: 1.62, z: -0.362, size: [0.56, 0.115] })
  for (let j = -3; j <= 3; j++)
    s.blade(
      'trim',
      [0, 2.03 - 0.009 * j * j, 0.112 * j + 0.02],
      [0.13, 0.52 - 0.035 * abs(j), 0.1],
      [j * 0.24, 0, 0],
    )
  s.block('joint', [0, 1.93, 0.02], [0.17, 0.07, 0.62], { r: 0.03, power: 3 })
  for (const k of sides) {
    s.on('head')
    s.block('joint', [k * 0.366, 1.6, 0.04], [0.09, 0.32, 0.36], { r: 0.04, power: 3 })
    s.block('trim', [k * 0.392, 1.6, 0.04], [0.09, 0.24, 0.28], { r: 0.04, power: 3 })
    s.ring('light', [k * 0.438, 1.6, 0.04], 0.062, 0.01, [0, PI / 2, 0], { step: 1 })
    s.on('torso')
    // Wide lapels with a steel edge.
    strap(
      s,
      'shell',
      [
        [k * 0.2, 1.3],
        [k * 0.16, 1.18],
        [k * 0.05, 1.0],
      ],
      [0.075, 0.018],
      { lift: 0.016 },
    )
    s.block('steel', onChest(k * 0.215, 1.17, 0.034), [0.03, 0.03, 0.02], { r: 0.01 })
    s.block('steel', onChest(k * 0.19, 0.9, 0.012), [0.14, 0.016, 0.016], {
      r: 0.006,
      turn: [0, 0, k * 0.4],
    })
    s.on('arm' + k)
    for (let j = -1; j <= 1; j++)
      s.loft(
        'plate',
        'y',
        [
          [0, 0, 0, 0.034, 0.034],
          [0.03, 0, 0, 0.028, 0.028],
          [0.11, 0, 0, 0.003, 0.003],
        ],
        { sub: 2, seg: 10, at: [k * 0.455, 1.352, j * 0.092], turn: [0, 0, -k * 0.5] },
      )
  }
  s.on('torso')
  strap(
    s,
    'steel',
    [
      [0.03, 0.72],
      [0.03, 0.86],
      [0.03, 1.0],
    ],
    [0.01, 0.008],
  )
  gorget(s, 'trim', { low: 1.25, high: 1.4, flare: 0.06, thick: 0.021, dip: 0.055 })
  // Belt with studs, and a lightning bolt on the back.
  s.block('joint', [0, 0.735, 0], [0.655, 0.075, 0.478], { r: 0.026, power: 4.6 })
  for (let j = -3; j <= 3; j++)
    for (const z of [-1, 1])
      s.block('plate', [j * 0.083, 0.735, z * 0.241], [0.042, 0.042, 0.03], {
        r: 0.012,
        turn: [0, 0, PI / 4],
      })
  const bolt = [
    [0.05, 1.2],
    [-0.1, 1.0],
    [0.0, 1.0],
    [-0.05, 0.82],
    [0.11, 1.04],
    [0.01, 1.045],
  ]
  const z = 0.236
  s.patch(
    'light',
    [...bolt.map(([x, y]) => [x, y, z + 0.018]), ...bolt.map(([x, y]) => [x, y, z - 0.03])],
    [
      ...[0, 1, 5, 5, 1, 2, 5, 2, 4, 2, 3, 4],
      ...[6, 11, 7, 11, 8, 7, 11, 10, 8, 8, 10, 9],
      ...Array.from({ length: 6 }, (_, i) => {
        const n = (i + 1) % 6
        return [i, i + 6, n, n, i + 6, n + 6]
      }).flat(),
    ],
  )
}

// Fluted plate, a plume and a swallowtail tabard.
export function knight(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'plate' })
  legs(s, { shaft: 'shell', heel: 'shell', knee: 'shell' })
  helmet(s, { size: [0.755, 0.71, 0.69], at: [0, 1.64, 0], r: 0.18, open: null })
  s.on('head')
  s.block('glass', [0, 1.665, -0.3], [0.7, 0.15, 0.13], { r: 0.05, power: 4 })
  eyes(s, { x: 0.15, y: 1.665, z: -0.369, size: [0.12, 0.052] })
  s.block('shell', [0, 1.775, -0.31], [0.765, 0.085, 0.16], { r: 0.034, power: 4 })
  // The visor plate comes to a gentle keel.
  s.loft(
    'shell',
    'y',
    [
      [1.32, 0, -0.27, 0.24, [0.05, 0.05], 3],
      [1.36, 0, -0.27, 0.33, [0.1, 0.05], 2.8],
      [1.46, 0, -0.27, 0.365, [0.13, 0.05], 2.8],
      [1.56, 0, -0.27, 0.365, [0.12, 0.05], 3],
      [1.59, 0, -0.27, 0.34, [0.08, 0.05], 3],
    ],
    { sub: 3, seg: 26 },
  )
  s.block('plate', [0, 1.67, -0.393], [0.06, 0.37, 0.05], { r: 0.022, power: 3 })
  for (let j = -2; j <= 2; j++)
    if (j)
      s.block('joint', [j * 0.088, 1.46, -0.383 + abs(j) * 0.008], [0.026, 0.13, 0.034], {
        r: 0.012,
        turn: [0, -j * 0.06, 0],
      })
  for (const k of sides)
    s.loft(
      'plate',
      'x',
      [
        [-0.02, 0, 0, 0.07, 0.07],
        [0.0, 0, 0, 0.082, 0.082],
        [0.02, 0, 0, 0.055, 0.055],
      ],
      { sub: 2, seg: 20, at: [k * 0.4, 1.655, -0.04] },
    )
  // Plume: overlapping tufts that stream back.
  for (let j = 0; j < 7; j++) {
    const a = j * 0.34
    s.ball(
      'trim',
      [0, 2.07 + sin(a * 1.9) * 0.11 - Math.max(0, j - 4) * 0.05, -0.04 + j * 0.098],
      [0.085 - j * 0.003, 0.115, 0.1],
      { seg: 14, rows: 8, turn: [a, 0, 0], sway: j * 0.03 },
    )
  }
  s.block('plate', [0, 1.985, -0.03], [0.12, 0.06, 0.16], { r: 0.024, power: 3 })
  s.on('torso')
  // A breastplate with a raised keel, over two hoops at the waist.
  cuirass(s, 'shell', 'knight', {
    low: 0.875,
    lift: 0.028,
    form: (x, y) =>
      0.026 * exp(-(((y - 1.08) / 0.16) ** 2)) +
      0.018 * exp(-((x / 0.07) ** 2)) +
      0.009 * exp(-(((y - 0.89) / 0.014) ** 2)),
  })
  for (const i of [0, 1])
    cuirass(s, 'shell', ['hoop', i], {
      low: 0.79 - 0.055 * i,
      high: 0.88 - 0.055 * i,
      lift: 0.02 + 0.007 * i,
    })
  strap(
    s,
    'plate',
    [
      [0, 0.86],
      [0, 1.05],
      [0, 1.22],
    ],
    [0.014, 0.012],
    { lift: 0.086 },
  )
  gorget(s, 'plate', { high: 1.36, thick: 0.02 })
  // The tabard: cloth that flares and lifts, with gold borders.
  const top = 1.32,
    seg = 14,
    rows = 9,
    points = []
  const place = (u, t, lift) => {
    const wide = 0.27 + 0.1 * t,
      notch = abs(u) < 0.999 ? 0.11 * t ** 6 * (1 - abs(u)) : 0
    return [
      u * wide,
      top - t * (0.92 - notch * 2),
      0.27 + 0.07 * t + 0.018 * sin(u * 7) * t + lift - 0.06 * abs(u) ** 3,
    ]
  }
  for (const [side, d] of [
    [1, 0.012],
    [-1, -0.012],
  ])
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < seg; j++)
        points.push(place((j / (seg - 1)) * 2 - 1, i / rows, d * (side > 0 ? 1 : 1)))
  const faces = [],
    half = (rows + 1) * seg
  for (const start of [0, half])
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < seg - 1; j++) {
        const p = start + i * seg + j
        faces.push(
          ...(start
            ? [p, p + seg, p + 1, p + 1, p + seg, p + seg + 1]
            : [p, p + 1, p + seg, p + 1, p + seg + 1, p + seg]),
        )
      }
  const sway = (_, y) => (top - y) * 0.85
  s.patch('trim', points, faces, { sway })
  for (const k of sides)
    s.tube(
      'plate',
      [0, 0.25, 0.5, 0.75, 1].map((t) => place(k * 0.98, t, 0)),
      [[0.026, 0.016]],
      { side: [1, 0, 0], power: 3, sway },
    )
  s.block('plate', [0, 0.95, 0.33], [0.2, 0.2, 0.035], {
    r: 0.014,
    power: 6,
    turn: [0, 0, PI / 4],
    sway: 0.3,
  })
  pauldron(s, ['shell', 'shell', 'plate'], { drop: 0.068, lift: 0.024, flare: 0.03 })
  armBand(s, 'shell', 0.835, 0.955, { lift: 0.014, flare: 0.016 })
  legBand(s, 'plate', 0.352, 0.385, { lift: 0.035 })
  for (const k of sides) {
    s.on('foot' + k)
    s.block('shell', [k * 0.165, 0.14, -0.2], [0.27, 0.075, 0.17], { r: 0.034, power: 3 })
  }
}

// A pressure suit with a bubble visor and an orbiting ring.
export function stardust(s) {
  neck(s)
  trunk(s, { quilt: 0.006, rows: 4, hem: 'joint' })
  arms(s, { cuff: 'plate', quilt: 0.004 })
  legs(s, { leg: 'base', shaft: 'shell', heel: 'trim' })
  legBand(s, 'trim', 0.2, 0.25, { lift: 0.026 })
  s.on('head')
  s.block('helm', [0, 1.68, 0], [0.86, 0.82, 0.84], { r: 0.34, power: 2.9, seg: 40, bulge: 0.03 })
  s.block('glass', [0, 1.665, -0.215], [0.76, 0.6, 0.55], { r: 0.26, power: 2.8, seg: 40 })
  s.rim('trim', [0, 1.665, -0.385], [0.375, 0.3], [0.045, 0.026], { shape: 2.9, wrap: 0.13 })
  eyes(s, { x: 0.14, y: 1.655, z: -0.487, size: [0.085, 0.13] })
  // The ring floats, and a small moon goes slowly round it.
  const centre = [0, 1.735, 0.05],
    tilt = 1.22
  s.on('charm')
  s.ring('plate', centre, 0.6, 0.024, [tilt, 0, 0], { step: 4, seg: 8 })
  s.on('orb')
  s.ball('light', [0.45, 1.875, 0.42], [0.055, 0.055, 0.055], { seg: 14 })
  s.notes.orbit = { centre, axis: [0, -sin(tilt), cos(tilt)] }
  s.on('head')
  for (const k of sides) {
    s.block('trim', [k * 0.425, 1.66, 0.03], [0.1, 0.36, 0.29], { r: 0.045, power: 3 })
    s.block('light', [k * 0.476, 1.66, 0.03], [0.016, 0.18, 0.045], { r: 0.007 })
  }
  s.on('torso')
  gorget(s, 'plate', { high: 1.36, thick: 0.024 })
  // Chest controls.
  s.block('joint', onChest(0, 1.07, 0.012), [0.27, 0.19, 0.05], { r: 0.022 })
  for (let j = -1; j <= 1; j++)
    s.block(j ? 'plate' : 'light', onChest(j * 0.075, 1.1, 0.04), [0.045, 0.045, 0.024], {
      r: 0.01,
    })
  s.block('light', onChest(0, 1.02, 0.04), [0.19, 0.022, 0.016], { r: 0.007 })
  s.block('base', [0, 1, 0.31], [0.56, 0.61, 0.26], { r: 0.1, power: 3.6 })
  s.ring('light', [0, 1.01, 0.448], 0.172, 0.024, [0, 0, 0], { step: 2, seg: 9 })
  s.ball('glass', [0, 1.01, 0.43], [0.15, 0.15, 0.035], { seg: 20 })
  s.ball('light', [0.045, 1.03, 0.462], [0.02, 0.02, 0.012], { seg: 8, rows: 5 })
  for (const k of sides) {
    s.block('plate', [k * 0.274, 0.982, 0.369], [0.125, 0.53, 0.18], { r: 0.058, power: 2.6 })
    s.block('joint', [k * 0.274, 0.7, 0.369], [0.09, 0.07, 0.12], { r: 0.02, power: 2.4 })
  }
}

// A fox mask with tall lit ears and a thick brush of a tail.
export function fox(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'light', lower: 'base' })
  legs(s, { shaft: 'base' })
  s.on('head')
  s.block('helm', [0, 1.61, 0], [0.77, 0.64, 0.68], { r: 0.19, power: 3.8, seg: 36 })
  // Muzzle and nose.
  s.loft(
    'plate',
    'z',
    [
      [-0.26, 0, 1.44, 0.26, 0.12, 2.6],
      [-0.38, 0, 1.43, 0.2, 0.1, 2.4],
      [-0.46, 0, 1.42, 0.13, 0.078, 2.2],
      [-0.505, 0, 1.415, 0.06, 0.045, 2],
    ],
    { sub: 4, seg: 22 },
  )
  s.ball('joint', [0, 1.465, -0.495], [0.062, 0.042, 0.038], { seg: 14, rows: 8 })
  eyes(s, { x: 0.172, y: 1.66, z: -0.402, size: [0.15, 0.062], slant: 0.235 })
  for (const k of sides) {
    s.on('head')
    s.block('glass', [k * 0.172, 1.655, -0.338], [0.27, 0.15, 0.1], {
      r: 0.045,
      power: 3,
      turn: [0, 0, k * 0.235],
    })
    // Cheek fur in three points.
    for (let j = 0; j < 3; j++)
      s.blade(
        'plate',
        [k * (0.315 + j * 0.02), 1.52 - j * 0.055, -0.235 + j * 0.05],
        [0.12, 0.3 - j * 0.03, 0.1],
        [0.0, k * 0.3, k * (1.75 + j * 0.22) + PI],
      )
    const ear = (role, w, h, d, z, up) =>
      s.loft(
        role,
        'y',
        [
          [-0.5 * h, 0, 0, w * 0.44, d * 0.5, 2.6],
          [-0.25 * h, 0, 0, w * 0.5, d * 0.5, 2.6],
          [0.1 * h, 0, 0, w * 0.4, d * 0.42, 2.4],
          [0.4 * h, 0, 0, w * 0.18, d * 0.26, 2.2],
          [0.5 * h, 0, 0, w * 0.03, d * 0.08, 2],
        ],
        { sub: 3, seg: 16, at: [k * 0.3, 1.99 + up, z], turn: [0, 0, -k * 0.29] },
      )
    ear('helm', 0.29, 0.56, 0.17, 0.01, 0)
    ear('light', 0.15, 0.32, 0.05, -0.078, -0.03)
    s.on('torso')
    s.block('joint', [k * 0.15, 1.2, 0.225], [0.05, 0.16, 0.03], { r: 0.012 })
  }
  s.on('torso')
  plumage(s, ['plate', 'plate', 'plate'], { drop: 0.085, count: 5, wide: 0.2, point: 0.06 })
  gorget(s, 'plate', { thick: 0.03, flare: 0.045, high: 1.385 })
  // One full tail that sweeps up behind, tipped in cream.
  const tail = [
    [0, 0.76, 0.2],
    [0, 0.74, 0.42],
    [0, 0.82, 0.62],
    [0, 1.0, 0.72],
    [0, 1.17, 0.7],
  ]
  const sway = (x, y, z) => Math.max(0, z - 0.25) * 0.42
  s.tube('trim', tail, [0.06, 0.13, 0.185, 0.19, 0.15], { seg: 18, step: 5, sway })
  s.tube(
    'plate',
    [
      [0, 1.1, 0.72],
      [0, 1.24, 0.69],
      [0, 1.38, 0.61],
    ],
    [0.165, 0.14, 0.02],
    { seg: 18, step: 6, sway },
  )
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * PI * 2
    s.blade(
      j % 2 ? 'shell' : 'trim',
      [0.13 * cos(a), 0.98 + 0.05 * sin(a), 0.7 + 0.13 * sin(a)],
      [0.13, 0.32, 0.07],
      [-0.1, 0, 0],
      { sway },
    )
  }
}

// A finned racing suit with overlapping scales.
export function deepCurrent(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'light' })
  legs(s, { shaft: 'shell', heel: 'trim' })
  s.on('head')
  s.block('helm', [0, 1.64, 0], [0.8, 0.7, 0.77], { r: 0.25, power: 3.3, seg: 40 })
  s.block('glass', [0, 1.65, -0.262], [0.8, 0.4, 0.36], { r: 0.15, power: 3.2, seg: 36 })
  eyes(s, { x: 0, y: 1.645, z: -0.444, size: [0.52, 0.07] })
  // Dorsal fin.
  s.loft(
    'trim',
    'y',
    [
      [1.88, 0, 0.12, 0.05, 0.26, 2.2],
      [1.99, 0, 0.17, 0.045, 0.2, 2.2],
      [2.1, 0, 0.24, 0.035, 0.12, 2.2],
      [2.18, 0, 0.3, 0.012, 0.04, 2],
    ],
    { sub: 4, seg: 18 },
  )
  for (const k of sides) {
    s.on('head')
    s.block('joint', [k * 0.395, 1.62, 0.02], [0.08, 0.3, 0.38], { r: 0.036, power: 3 })
    for (let j = 0; j < 3; j++)
      s.block('trim', [k * 0.42, 1.62, -0.06 + j * 0.09], [0.06, 0.22 - j * 0.03, 0.045], {
        r: 0.02,
        power: 3,
        turn: [0.4, 0, 0],
      })
    s.on('torso')
    for (let j = 0; j < 3; j++)
      s.blade(
        'plate',
        [k * (0.3 + j * 0.035), 1.21 - j * 0.115, 0.34 + j * 0.02],
        [0.13, 0.5, 0.05],
        [PI / 2 - 0.35, k * 0.35, 0],
      )
    strap(
      s,
      'light',
      [
        [k * 0.29, 1.24],
        [k * 0.2, 1.08],
        [k * 0.19, 0.9],
        [k * 0.25, 0.76],
      ],
      [0.013, 0.01],
    )
  }
  s.on('torso')
  gorget(s, 'joint', { thick: 0.022 })
  // Scales down the spine.
  for (let i = 0; i < 5; i++)
    s.block('plate', [0, 0.81 + 0.115 * i, 0.262], [0.3 + 0.07 * i, 0.09, 0.08], {
      r: 0.034,
      power: 2.6,
      turn: [-0.35, 0, 0],
    })
}

// Lacquered plates, an ivory crest, a lit mask and a crimson scarf.
export function ronin(s) {
  const box = boxes(s)
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: 'light', lower: 'base' })
  legs(s, { shaft: 'base', heel: 'trim' })
  pauldron(s, ['shell', 'plate', 'shell'], { drop: 0.082, lift: 0.03, flare: 0.042 })
  armBand(s, 'shell', 0.875, 0.97, { lift: 0.018, flare: 0.012 })
  legBand(s, 'trim', 0.355, 0.39, { lift: 0.034 })
  // Lacquered hoops, each lapping the one below.
  for (let i = 0; i < 4; i++)
    cuirass(s, 'shell', ['lame', i], {
      low: 1.11 - 0.115 * i,
      high: i ? 1.255 - 0.115 * i : 1.32,
      lift: 0.02 + 0.004 * i,
      form: (x, y) => 0.012 * exp(-(((y - 1.12 + 0.115 * i) / 0.03) ** 2)),
    })
  s.on('head')
  box('base', 0, 1.62, 0, 0.74, 0.66, 0.66, 0.2)
  s.block('helm', [0, 1.845, 0.025], [0.85, 0.38, 0.78], { r: 0.17, power: 3.4, seg: 36 })
  // Ribs over the bowl.
  for (let j = -2; j <= 2; j++)
    s.tube(
      'joint',
      [
        [j * 0.13, 1.83, -0.375 + abs(j) * 0.012],
        [j * 0.115, 1.985, -0.2],
        [j * 0.1, 2.04 - abs(j) * 0.006, 0.03],
        [j * 0.115, 1.985, 0.25],
        [j * 0.13, 1.83, 0.42 - abs(j) * 0.012],
      ],
      [[0.011, 0.012]],
      { side: [1, 0, 0], seg: 6 },
    )
  s.block('joint', [0, 1.752, -0.05], [1.0, 0.085, 0.86], { r: 0.036, power: 3.4, taper: -0.05 })
  s.block('trim', [0, 1.79, -0.06], [0.94, 0.04, 0.835], { r: 0.018, power: 3.4 })
  s.block('glass', [0, 1.61, -0.307], [0.68, 0.24, 0.185], { r: 0.08, power: 3.6 })
  eyes(s, { x: 0.165, y: 1.638, z: -0.404, size: [0.22, 0.058], slant: 0.19 })
  s.loft(
    'plate',
    'y',
    [
      [1.35, 0, -0.33, 0.1, 0.05, 2.8],
      [1.4, 0, -0.34, 0.17, 0.085, 2.8],
      [1.5, 0, -0.345, 0.23, 0.095, 2.8],
      [1.57, 0, -0.34, 0.24, 0.07, 2.8],
    ],
    { sub: 3, seg: 22 },
  )
  for (let j = -1; j <= 1; j++)
    s.block('joint', [j * 0.075, 1.455, -0.435 + abs(j) * 0.006], [0.024, 0.1, 0.028], {
      r: 0.01,
      turn: [0, 0, j * 0.18],
    })
  for (const z of [-0.462, 0.43]) {
    s.block('plate', [0, 1.825, z], [0.16, 0.16, 0.05], {
      r: 0.018,
      power: 6,
      turn: [0, 0, PI / 4],
    })
    s.block('light', [0, 1.825, z * 1.055], [0.088, 0.088, 0.04], {
      r: 0.014,
      power: 6,
      turn: [0, 0, PI / 4],
    })
  }
  for (const k of sides) {
    s.on('head')
    // Horns sweep up and out from the crest.
    s.tube(
      'plate',
      [
        [k * 0.05, 1.8, -0.45],
        [k * 0.25, 1.885, -0.45],
        [k * 0.45, 2.05, -0.43],
        [k * 0.61, 2.29, -0.39],
      ],
      [
        [0.03, 0.024],
        [0.062, 0.03],
        [0.055, 0.024],
        [0.006, 0.006],
      ],
      { side: [0, 1, 0], power: 2.2, seg: 12, step: 6 },
    )
    for (let i = 0; i < 3; i++)
      s.block(
        i === 2 ? 'base' : 'shell',
        [k * (0.37 + 0.03 * i), 1.685 - 0.115 * i, 0.09],
        [0.14, 0.165, 0.58],
        { r: 0.046, power: 3.4, turn: [0, 0, k * 0.23] },
      )
    s.on('torso')
    for (let i = 0; i < 3; i++) {
      strap(
        s,
        i === 1 ? 'light' : 'joint',
        [
          [k * 0.29, 1.215 - 0.12 * i],
          [k * 0.15, 1.18 - 0.12 * i],
          [k * 0.02, 1.15 - 0.12 * i],
        ],
        [i === 1 ? 0.018 : 0.034, 0.016],
        { side: [0, 1, 0], lift: 0.04 },
      )
      // Lacquered skirt plates that part round the thighs.
      s.block('shell', [k * 0.187, 0.715 - 0.082 * i, 0.02], [0.35, 0.1, 0.52], {
        r: 0.036,
        power: 3.6,
        turn: [0, 0, k * 0.12],
        skirt: () => 0.03 * i,
      })
      s.block('trim', [k * 0.187, 0.672 - 0.082 * i, 0.02], [0.354, 0.016, 0.526], {
        r: 0.007,
        power: 3.6,
        turn: [0, 0, k * 0.12],
        skirt: () => 0.03 * i,
      })
    }
    const x = k * 0.165
    s.on('shin' + k)
    s.block('shell', [x, 0.27, -0.13], [0.2, 0.22, 0.09], { r: 0.04, power: 3 })
  }
  s.on('torso')
  s.block('base', [0, 1.01, 0.25], [0.55, 0.56, 0.14], { r: 0.06, power: 3.6 })
  for (const k of sides)
    strap(
      s,
      'light',
      [
        [k * 0.26, 1.2],
        [k * 0.13, 1.08],
        [0, 0.96],
      ],
      [0.024, 0.012],
      { back: true, side: [0, 1, 0], lift: 0.11 },
    )
  wound(s, 'trim')
  for (const [x, long, lean] of [
    [0.1, 0.98, 0.06],
    [0.25, 1.2, 0.16],
  ]) {
    const top = 1.31
    const sway = (_, y) => (top - y) * 0.95
    const pts = Array.from({ length: 12 }, (_, i) => {
      const t = i / 11
      return [x + lean * t, top - long * t, 0.37 + 0.03 * sin(t * 4)]
    })
    s.tube(
      'trim',
      pts,
      [
        [0.05, 0.026],
        [0.08, 0.02],
        [0.088, 0.018],
        [0.092, 0.017],
      ],
      { side: [1, 0, 0], power: 3, seg: 12, sway },
    )
    s.tube(
      'plate',
      [pts[10], pts[11]].map(([a, b, c]) => [a, b + 0.03, c]),
      [[0.095, 0.021]],
      {
        side: [1, 0, 0],
        power: 3,
        seg: 12,
        step: 2,
        sway,
      },
    )
  }
}
