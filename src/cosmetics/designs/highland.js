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
import { armBand, cuirass, gorget, legBand, pauldron } from '../armour.js'
import { brick, join, limb } from '../clay.js'

const { PI, atan2, cos, exp, hypot, max, min, sin } = Math
const mix = (a, b, t) => a + (b - a) * t

// A soft hood pushed back off the helmet: a thick rolled collar, low under the chin and
// high behind, with the bag of the hood hanging over the shoulders.
const cowl = (x, y, z) => {
  const back = max(0, min(1, (z + 0.26) / 0.56)),
    a = atan2(x, z - 0.03)
  const r = (hypot(x / 0.338, (z - 0.03) / 0.292) - 1) * 0.31,
    middle = mix(1.258, 1.375, back ** 0.9) - 0.02 * exp(-((x / 0.1) ** 2)) * (1 - back)
  const roll = limb(
    r,
    y,
    0,
    [0.012, middle - 0.028, 0, mix(0.044, 0.062, back), 1],
    [-0.012, middle + 0.026, 0, mix(0.036, 0.05, back), 1],
  )
  const bag = brick(x, y - 1.29 + z * 0.1, z - 0.31, 0.2, 0.12, 0.085, 0.08)
  // A few long soft folds that run round with the cloth.
  const folds = 0.0045 * sin(y * 62 + 2.2 * cos(a) + 0.7 * sin(a * 3)) * (0.4 + 0.6 * back)
  return join(roll, bag, 0.08) - folds
}
export function hood(s, role = 'trim') {
  s.on('torso')
  s.sculpt(role, 'hood', [-0.44, 1.1, -0.35], [0.44, 1.5, 0.46], 0.0185, cowl)
  for (const k of sides) {
    const [x, y, z] = onChest(k * 0.062, 1.2, 0.012)
    s.tube(
      'plate',
      [
        [x, y + 0.02, z],
        [x + k * 0.012, y - 0.05, z],
        [x + k * 0.006, y - 0.115, z + 0.002],
      ],
      0.0085,
      { seg: 6, step: 2 },
    )
    s.block('steel', [x + k * 0.006, y - 0.125, z + 0.002], [0.022, 0.034, 0.022], { r: 0.008 })
  }
}

// A quilted jacket, a painted helmet and a day pack.
export function trailblazer(s) {
  neck(s)
  trunk(s, { quilt: 0.011, rows: 5 })
  strap(
    s,
    'joint',
    [
      [0, 0.72],
      [0, 0.92],
      [0, 1.1],
      [0, 1.27],
    ],
    [0.012, 0.008],
    { lift: 0.004 },
  )
  s.block('steel', onChest(0, 1.17, 0.016), [0.026, 0.05, 0.016], { r: 0.007 })
  for (const k of sides) {
    const [x, y, z] = onChest(k * 0.17, 0.845, 0.004)
    s.block('trim', [x, y, z], [0.13, 0.028, 0.02], { r: 0.009, turn: [0, 0, k * 0.5] })
  }
  arms(s)
  legs(s, {})
  helmet(s)
  visor(s)
  ears(s)
  eyes(s)
  hood(s)
  rucksack(s)
}

// A hard flight suit: wraparound visor, swept fins and a split jet pack.
export function aviator(s, index) {
  const box = boxes(s)
  neck(s)
  trunk(s, { hem: 'joint' })
  arms(s, { cuff: null, lower: 'base' })
  legs(s, { shaft: 'shell', heel: 'joint' })
  // A moulded breastplate that swells over the chest and comes to a soft keel.
  cuirass(s, 'shell', 'aviator', {
    low: 0.85,
    form: (x, y) => 0.014 * exp(-(((y - 1.13) / 0.13) ** 2)) + 0.008 * exp(-((x / 0.05) ** 2)),
    edge: (x) => 0.35 * x * x * 4 - 0.05,
  })
  pauldron(s, ['plate', 'trim'], { drop: 0.06, lift: 0.024 })
  legBand(s, 'trim', 0.35, 0.395, { lift: 0.034 })
  armBand(s, 'base', 0.83, 0.965, { lift: 0.018, flare: 0.012 })
  armBand(s, 'light', 0.878, 0.906, { lift: 0.026 })
  for (const k of sides) {
    const x = k * 0.165
    s.on('shin' + k)
    box('light', x, 0.265, 0.17, 0.12, 0.045, 0.02, 0.01)
    s.on('foot' + k)
    box('light', x, 0.12, 0.2, 0.15, 0.036, 0.018, 0.008)
  }
  s.on('head')
  box('base', 0, 1.62, 0, 0.8, 0.6, 0.7, 0.17)
  box('helm', 0, 1.82, 0.02, 0.8, 0.31, 0.74, 0.14)
  s.tube(
    'trim',
    [
      [0, 1.88, -0.36],
      [0, 1.975, -0.2],
      [0, 1.985, 0.05],
      [0, 1.95, 0.3],
      [0, 1.84, 0.4],
    ],
    [[0.062, 0.022]],
    { side: [1, 0, 0], power: 3, seg: 12 },
  )
  s.block('glass', [0, 1.61, -0.262], [0.77, 0.34, 0.29], { r: 0.1, power: 3.8, seg: 36 })
  s.rim('joint', [0, 1.61, -0.3], [0.39, 0.175], [0.028, 0.016], { shape: 4.4, wrap: 0.06 })
  eyes(s, { x: 0.165, y: 1.615, z: -0.405, size: [0.235, 0.062], slant: 0.22 })
  s.on('torso')
  gorget(s, 'joint', { rx: 0.325 })
  gorget(s, 'trim', { low: 1.35, high: 1.392, flare: 0.05, thick: 0.02, rx: 0.33 })
  box('base', 0, 0.98, 0.28, 0.49, 0.62, 0.23, 0.09)
  s.block('trim', [0, 1.04, 0.41], [0.27, 0.27, 0.07], { r: 0.03, turn: [0, 0, PI / 4], power: 6 })
  s.block('light', [0, 1.04, 0.445], [0.15, 0.15, 0.05], {
    r: 0.02,
    turn: [0, 0, PI / 4],
    power: 6,
  })
  box('steel', 0, 0.71, -0.225, 0.19, 0.095, 0.03, 0.02)
  box('light', 0, 0.71, -0.24, 0.12, 0.045, 0.025, 0.012)
  for (const k of sides) {
    // Chevron across the chest.
    const at = [
      [k * 0.275, 1.205],
      [k * 0.14, 1.125],
      [k * 0.012, 1.045],
    ]
    strap(s, 'joint', at, [0.064, 0.016], { side: [0, 1, 0], lift: 0.046 })
    strap(s, 'light', at, [0.021, 0.012], { side: [0, 1, 0], lift: 0.06 })
    // Jet pods with a lit nozzle.
    s.block('plate', [k * 0.245, 1.03, 0.334], [0.155, 0.57, 0.19], {
      r: 0.07,
      power: 3,
      turn: [0, 0, -k * 0.21],
      grooves: [0.5, -0.5],
    })
    s.block('joint', [k * 0.193, 0.765, 0.336], [0.125, 0.08, 0.15], {
      r: 0.02,
      power: 2.6,
      turn: [0, 0, -k * 0.21],
    })
    s.block('light', [k * 0.185, 0.728, 0.336], [0.085, 0.05, 0.1], { r: 0.02, power: 2.4 })
    s.on('head')
    s.block('plate', [k * 0.402, 1.62, 0.01], [0.125, 0.29, 0.36], { r: 0.055, power: 3.4 })
    s.block('joint', [k * 0.455, 1.625, 0.0], [0.03, 0.15, 0.23], { r: 0.014, power: 3.4 })
    s.block('light', [k * 0.469, 1.625, 0.0], [0.02, 0.06, 0.16], { r: 0.009 })
    s.blade('trim', [k * 0.432, 1.83, 0.115], [0.24, 0.48, 0.09], [0.5, PI / 2, 0], {})
    s.on('torso')
  }
  if (index === 4) royal(s)
}

// Golden wings, a diadem and a halo for the completed set.
function royal(s) {
  for (const k of sides) {
    s.on('torso')
    for (let j = 0; j < 4; j++)
      s.blade(
        'plate',
        [k * (0.49 - 0.05 * j), 1.24 - 0.115 * j, 0.42 + 0.012 * j],
        [0.15, 0.62 - 0.07 * j, 0.06],
        [0, 0, -k * (0.82 + j * 0.12)],
      )
    s.on('head')
    s.tube(
      'plate',
      [
        [k * 0.02, 1.8, -0.4],
        [k * 0.17, 1.83, -0.388],
        [k * 0.33, 1.9, -0.32],
        [k * 0.415, 1.97, -0.17],
      ],
      [
        [0.05, 0.02],
        [0.04, 0.018],
        [0.012, 0.01],
      ],
      { side: [0, 1, 0], power: 2.6 },
    )
  }
  s.on('head')
  s.block('plate', [0, 1.83, -0.4], [0.16, 0.16, 0.07], { r: 0.02, turn: [0, 0, PI / 4], power: 6 })
  s.block('light', [0, 1.83, -0.435], [0.087, 0.087, 0.04], {
    r: 0.014,
    turn: [0, 0, PI / 4],
    power: 6,
  })
  s.on('charm')
  s.ring('plate', [0, 2.18, 0.025], 0.4, [0.03, 0.02], [1.41, 0, 0], { step: 3 })
  s.ring('light', [0, 2.18, 0.025], 0.372, 0.008, [1.41, 0, 0], { step: 3, seg: 5 })
}
