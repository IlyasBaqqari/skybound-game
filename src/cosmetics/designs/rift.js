import {
  arms,
  boxes,
  ears,
  eyes,
  helmet,
  legs,
  neck,
  rucksack,
  sides,
  strap,
  trunk,
  visor,
} from '../robot.js'
import { armBand, cuirass, gorget, legBand, pauldron, wound } from '../armour.js'

const { PI, abs, hypot } = Math

// A scarf wound round the neck, with loose ends that stream out behind.
export function scarf(s, tails, { role = 'trim', stripe = 'plate' } = {}) {
  s.on('torso')
  wound(s, role)
  s.block(role, [0.15, 1.32, 0.325], [0.16, 0.13, 0.1], { r: 0.045, power: 2.6, turn: [0, 0, 0.5] })
  for (const [x, z, length, lean] of tails) {
    const top = 1.31,
      sway = (_, y) => (top - y) * 0.92
    const pts = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10
      return [x + lean * t + 0.02 * Math.sin(t * 5), top - length * t, z + 0.05 * Math.sin(t * PI)]
    })
    s.tube(
      role,
      pts,
      [
        [0.05, 0.024],
        [0.074, 0.021],
        [0.085, 0.019],
        [0.09, 0.018],
      ],
      { side: [1, 0, 0], power: 3, seg: 12, sway },
    )
    const [a, b] = [pts[9], pts[10]].map((p) => [...p])
    s.tube(
      stripe,
      [
        [a[0], a[1] + 0.012, a[2]],
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.018, (a[2] + b[2]) / 2],
      ],
      [[0.093, 0.022]],
      { side: [1, 0, 0], power: 3, seg: 12, step: 2, sway },
    )
  }
}

// Desert kit: canvas coat, wrapped scarf, sun band and a slung strap.
export function duneScout(s) {
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, {})
  legs(s, {})
  // Linen wound up the shin, each turn lapping the last.
  for (const [i, y] of [0.2, 0.245, 0.29, 0.335].entries())
    legBand(s, 'plate', y, y + 0.056, { lift: 0.012, flare: 0.012, lean: i % 2 ? -0.16 : 0.13 })
  for (const k of sides) {
    s.on('torso')
    // Cargo pockets.
    s.block('shell', [k * 0.185, 0.83, -0.212], [0.17, 0.14, 0.05], { r: 0.02, power: 4 })
    s.block('trim', [k * 0.185, 0.885, -0.222], [0.18, 0.045, 0.05], { r: 0.016, power: 4 })
  }
  helmet(s)
  visor(s)
  ears(s, { band: false })
  eyes(s)
  s.on('head')
  // The band is wound twice and knotted at the side.
  s.block('plate', [0, 1.81, 0.012], [0.772, 0.105, 0.72], {
    r: 0.045,
    power: 4.2,
    turn: [0, 0, -0.075],
  })
  s.block('plate', [0, 1.84, 0.012], [0.752, 0.09, 0.705], {
    r: 0.04,
    power: 4.2,
    turn: [0.03, 0, 0.05],
  })
  s.block('light', [0, 1.815, -0.365], [0.07, 0.07, 0.03], { r: 0.014, turn: [0, 0, PI / 4] })
  strap(
    s.on('torso') ?? s,
    'plate',
    [
      [-0.27, 1.27],
      [-0.09, 1.1],
      [0.09, 0.93],
      [0.27, 0.78],
    ],
    [0.045, 0.014],
    { side: [0.7, 0.7, 0], lift: 0.012 },
  )
  s.block('steel', [-0.02, 1.035, -0.262], [0.1, 0.066, 0.02], { r: 0.008, turn: [0, 0, 0.78] })
  rucksack(s, { straps: false })
  // Rolled blanket under the pack.
  s.loft(
    'trim',
    'x',
    [
      [-0.27, 0.735, 0.33, 0.07, 0.07],
      [-0.25, 0.735, 0.33, 0.088, 0.088],
      [0.25, 0.735, 0.33, 0.088, 0.088],
      [0.27, 0.735, 0.33, 0.07, 0.07],
    ],
    { sub: 2, seg: 18 },
  )
  for (const k of sides)
    s.block('joint', [k * 0.15, 0.735, 0.33], [0.04, 0.19, 0.19], { r: 0.03, power: 2.4 })
  scarf(s, [
    [0.08, 0.45, 0.72, 0.02],
    [0.22, 0.44, 0.92, 0.12],
  ])
}

// Enamel and gold armour with a striped headdress.
export function guardian(s, index) {
  const box = boxes(s)
  neck(s)
  trunk(s, { hem: 'plate' })
  arms(s, { cuff: 'plate' })
  legs(s, { heel: 'plate' })
  legBand(s, 'plate', 0.285, 0.37, { lift: 0.018, flare: 0.014 })
  legBand(s, 'trim', 0.222, 0.27, { lift: 0.016 })
  pauldron(s, ['shell', 'plate'], { top: 1.2, drop: 0.06, lift: 0.018 })
  armBand(s, 'plate', 0.86, 0.93, { lift: 0.014 })
  // A broad collar in tiers, like a string of enamel laid over the shoulders.
  for (const [i, role] of ['plate', 'trim', 'plate', 'shell', 'plate'].entries()) {
    const from = 0.13 + 0.054 * i
    cuirass(s, role, ['usekh', i], {
      low: 0.7,
      high: 1.5,
      lift: 0.022 - 0.002 * i + (i % 2 ? 0 : 0.006),
      back: false,
      // Only a ring round the neck is kept.
      ring: (x, y) => abs(hypot(x * 0.86, y - 1.34) - from - 0.027) - 0.027,
    })
  }
  s.on('head')
  box('base', 0, 1.62, 0, 0.78, 0.64, 0.7, 0.18)
  box('helm', 0, 1.84, 0, 0.84, 0.32, 0.78, 0.15)
  s.block('plate', [0, 1.777, 0], [0.872, 0.066, 0.802], { r: 0.028, power: 4.4 })
  s.block('glass', [0, 1.575, -0.286], [0.678, 0.31, 0.24], { r: 0.09, power: 3.8, seg: 36 })
  s.block('plate', [0, 1.53, -0.4], [0.07, 0.19, 0.085], { r: 0.024, power: 3, taper: -0.16 })
  s.block('plate', [0, 1.79, -0.402], [0.15, 0.15, 0.06], { r: 0.018, turn: [0, 0, PI / 4] })
  s.block('light', [0, 1.79, -0.436], [0.085, 0.085, 0.035], { r: 0.014, turn: [0, 0, PI / 4] })
  eyes(s, { x: 0.165, y: 1.605, z: -0.404, size: [0.18, 0.06], slant: 0.28 })
  for (const k of sides) {
    s.on('head')
    // Lapis lappets, banded in gold.
    s.block('shell', [k * 0.38, 1.5, 0.026], [0.15, 0.56, 0.52], {
      r: 0.066,
      power: 3.8,
      turn: [0, 0, k * 0.15],
    })
    for (let j = 0; j < 4; j++)
      s.block(
        j % 2 ? 'trim' : 'plate',
        [k * (0.36 + j * 0.0165), 1.655 - 0.11 * j, 0.03],
        [0.176, 0.045, 0.545],
        { r: 0.018, power: 3.8, turn: [0, 0, k * 0.15] },
      )
    s.blade('plate', [k * 0.312, 1.965, 0.06], [0.2, 0.41, 0.12], [0.35, 0, -k * 0.38])
    s.blade('trim', [k * 0.3, 1.99, -0.005], [0.12, 0.28, 0.08], [0.35, 0, -k * 0.38])
    s.on('torso')
    for (let j = 0; j < 3; j++) {
      s.blade(
        'plate',
        [k * (0.25 - 0.023 * j), 1.157 - 0.11 * j, 0.436],
        [0.085, 0.3 - 0.024 * j, 0.06],
        [0, 0, k * (0.39 - PI / 2)],
      )
    }
  }
  s.on('torso')
  gorget(s, 'plate', { high: 1.37 })
  gorget(s, 'trim', { low: 1.305, high: 1.335, thick: 0.023, rx: 0.325 })
  box('base', 0, 1, 0.3, 0.51, 0.56, 0.24, 0.09)
  // The scarab: a lit body under a gold rim.
  s.ball('plate', [0, 1.06, 0.42], [0.135, 0.165, 0.05], { seg: 20 })
  s.ball('light', [0, 1.05, 0.44], [0.095, 0.115, 0.055], { seg: 20 })
  s.block('plate', [0, 1.05, 0.492], [0.014, 0.22, 0.014], { r: 0.006 })
  if (index === 9) eclipse(s)
}

function eclipse(s) {
  s.on('torso')
  for (const k of sides)
    for (let j = 0; j < 3; j++)
      s.blade(
        j === 1 ? 'light' : 'plate',
        [k * (0.51 - 0.049 * j), 1.304 - 0.14 * j, 0.41],
        [0.1, 0.62 - j * 0.08, 0.05],
        [0, 0, -k * (0.93 + 0.14 * j)],
      )
  s.on('charm')
  s.ring('light', [0, 2.114, 0.075], 0.177, 0.02, [0, 0, 0], { step: 2 })
  s.ring('plate', [0, 2.114, 0.075], 0.232, [0.03, 0.022], [0, 0, 0], { step: 2 })
  s.ball('light', [0, 2.114, 0.075], [0.07, 0.07, 0.05], { seg: 16 })
}
