// The runner is one robot. Every outfit is this chassis with something worn over it, so
// the proportions, the square helmet and the lit eyes never change between them.

import { brick, join, limb, meet, rod } from './clay.js'
import { shape } from './sculpt.js'

export const sides = [-1, 1]

const { abs, atan2, exp, max, min, sin, PI } = Math
const ease = (v, a, b) => {
  const t = max(0, min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const near = (v, at, reach) => exp(-(((v - at) / reach) ** 2))
const mix = (a, b, t) => a + (b - a) * t

const flip = ([x, y, z]) => [-x, y, z]
// Add a shape made for the right side to the left as well.
export function pair(s, role, made, joints, o = {}) {
  for (const k of sides) {
    s.on(joints(k)[0])
    s.patch(role, k > 0 ? made.points : made.points.map(flip), made.faces, {
      normals: k > 0 ? made.normals : made.normals.map(flip),
      bends: made.bends,
      bend: joints(k)[1],
      ...o,
    })
  }
}

// The jacket's body: wide at the chest, drawn in at the waist and round at the shoulder.
export function coat(x, y, z) {
  const w = mix(0.286, 0.304, ease(y, 0.82, 1.12)),
    d = mix(0.196, 0.222, ease(y, 0.78, 1.1))
  return brick((x * 0.304) / w, y - 1.035, (z * 0.222) / d, 0.304, 0.345, 0.222, 0.135)
}
// One sleeve, hanging a little away from the ribs.
export const sleeve = (x, y, z) =>
  join(
    limb(x, y, z, [0.386, 1.245, 0, 0.098, 0.128], [0.424, 1, 0, 0.104, 0.142]),
    limb(x, y, z, [0.424, 1, 0, 0.104, 0.142], [0.43, 0.8, -0.008, 0.098, 0.132]),
    0.03,
  )
// Cloth bunches where it's sat on, bent or gathered.
function creases(x, y, z) {
  const a = atan2(z, abs(x) - 0.44),
    arm = ease(abs(x), 0.31, 0.35)
  const elbow = near(y, 0.985, 0.06) + 0.7 * near(y, 0.885, 0.035)
  const waist = near(y, 0.79, 0.06) + 0.35 * near(y, 1.0, 0.1)
  return (
    0.0062 * arm * elbow * sin(y * 125 + 1.5 * sin(a) + 0.8 * sin(a * 2 + 1)) +
    0.0056 * (1 - arm) * waist * sin(y * 88 + 1.7 * sin(x * 11 + (z > 0 ? 2 : 0)) + z * 6)
  )
}
// Stitched pads. The cloth pinches in at each seam.
const pads = (y, deep, rows) =>
  deep * (abs(sin(((y - 0.685) / 0.7) * rows * PI)) ** 0.6 * 1.7 - 1.15)

// The trousers, from the hips to the hem.
export function slacks(x, y, z) {
  const ax = abs(x)
  const hips = brick(x, y - 0.71, z, 0.272, 0.11, 0.186, 0.09)
  const leg = join(
    limb(ax, y, z, [0.158, 0.64, 0, 0.122, 0.148], [0.166, 0.4, -0.004, 0.11, 0.13]),
    limb(ax, y, z, [0.166, 0.4, -0.004, 0.11, 0.13], [0.166, 0.2, 0.012, 0.118, 0.14]),
    0.03,
  )
  const folds =
    0.0068 * near(y, 0.395, 0.05) * sin(y * 120 + 1.8 * sin(z * 12)) * (0.6 + z * 2.5) +
    0.0085 * near(y, 0.215, 0.05) * sin(y * 108 + 1.4 * sin(z * 10 + ax * 8)) +
    0.004 * near(y, 0.6, 0.06) * sin(y * 90 + ax * 30)
  return max(join(hips, leg, mix(0.012, 0.07, ease(y, 0.5, 0.62))) - folds, 0.182 - y)
}

// A chunky glove with four curled fingers and a thumb.
function glove(x, y, z) {
  x += 0.02
  let d = join(
    limb(x, y, z, [0.45, 0.85, -0.006, 0.068, 0.094], [0.45, 0.79, -0.004, 0.066, 0.1]),
    limb(x, y, z, [0.45, 0.78, -0.002, 0.066, 0.112], [0.454, 0.722, 0, 0.062, 0.118]),
    0.05,
  )
  // From the first finger back to the little one. They hang side by side, touching, and
  // curl loosely in towards the palm at each joint, as a hand does when it's at rest.
  let fingers = 9
  for (const [at, long, r] of [
    [-0.083, 0.94, 0.0335],
    [-0.028, 1.06, 0.0345],
    [0.027, 1, 0.0335],
    [0.078, 0.8, 0.03],
  ]) {
    const joint = (x, down, k, size) => [x, 0.705 - down * long, at * k, r * size],
      a = joint(0.464, 0, 1, 1.02),
      b = joint(0.468, 0.062, 0.99, 1),
      c = joint(0.45, 0.108, 0.96, 0.97),
      e = joint(0.422, 0.132, 0.93, 0.92)
    const finger = join(
      join(rod(x, y, z, a, b), rod(x, y, z, b, c), 0.014),
      rod(x, y, z, c, e),
      0.014,
    )
    fingers = join(fingers, finger, 0.006)
  }
  d = join(d, fingers, 0.026)
  // The thumb lies forward and down along the side of the first finger.
  const thumb = join(
    rod(x, y, z, [0.436, 0.795, -0.074, 0.044], [0.42, 0.728, -0.126, 0.041]),
    rod(x, y, z, [0.42, 0.728, -0.126, 0.041], [0.402, 0.672, -0.134, 0.036]),
    0.02,
  )
  return join(d, thumb, 0.03)
}

// How wide a shoe is along its length, from the round toe to the heel.
function last(z) {
  const toe = (-0.06 - z) / 0.262,
    heel = (z - 0.06) / 0.15,
    end = max(toe, heel)
  // Past either end the shoe is as far away as the overshoot.
  if (end > 0.985) return 0.024 - (end - 0.985) * 0.4
  return mix(0.137, 0.12, ease(z, -0.06, 0.06)) * (1 - max(0, end) ** 2.6) ** 0.42
}
// A padded high-top. The toe is broad and low, and the tongue leans back to the shin.
function shoe(x, y, z) {
  const px = abs(x - 0.165)
  const top = mix(0.136, 0.235, ease(z, -0.19, 0.03)) - 1.6 * px * px
  const sides = (px - last(z) + 0.004) * 0.75
  const body = meet(sides, brick(px * 0.2, y - top / 2, 0, 0.3, top / 2, 0.3, 0.05), 0.05)
  const ankle = limb(
    x,
    y,
    z,
    [0.165, 0.12, 0.052, 0.09, 0.108],
    [0.165, 0.225, 0.038, 0.096, 0.114],
  )
  return join(body, max(ankle, y - 0.24), 0.06)
}
const slice = (low, high, out) => (x, y, z) => {
  const rise = 0.035 * ease(z, -0.16, -0.33)
  return meet(
    (abs(x - 0.165) - last(z) - out) * 0.75,
    abs(y - rise - (low + high) / 2) - (high - low) / 2,
    0.022,
  )
}
const midsole = slice(0.022, 0.07, 0.011),
  tread = slice(-0.002, 0.03, 0.015)

// How each joint shares the cloth over it.
export const shoulder = (k) => (x, y) => {
  const reach = mix(0.003, 0.075, ease(y, 1.18, 1.27)),
    arm = ease(abs(x), 0.312 - reach, 0.312 + reach),
    fore = ease(y, 1.05, 0.93)
  const side = k ?? (x < 0 ? -1 : 1)
  return [
    ['torso', 1 - arm],
    ['arm' + side, arm * (1 - fore)],
    ['fore' + side, arm * fore],
  ]
}
export const elbow = (k) => (x, y) => [
  ['arm' + k, 1 - ease(y, 1.05, 0.93)],
  ['fore' + k, ease(y, 1.05, 0.93)],
]
export function hip(x, y) {
  const down = ease(y, 0.75, 0.6),
    right = ease(x, -0.05, 0.05),
    shin = ease(y, 0.465, 0.335)
  if (shin > 0) {
    const k = x < 0 ? -1 : 1
    return [
      ['leg' + k, 1 - shin],
      ['shin' + k, shin],
    ]
  }
  return [
    ['torso', 1 - down],
    ['leg-1', down * (1 - right)],
    ['leg1', down * right],
  ]
}

// The runner in outline, for light that follows their shape. `whole` melts everything into
// one soft envelope. Otherwise the limbs stay apart. It's light enough to draw many times.
export function husk(s, whole) {
  const head = (x, y, z) => brick(x, y - 1.6, z, 0.345, 0.33, 0.325, 0.17)
  const foot = (x, y, z) => brick(abs(x) - 0.165, y - 0.1, z + 0.05, 0.125, 0.1, 0.24, 0.08)
  const lower = (x, y, z) => join(slacks(x, y, z), foot(x, y, z), 0.08)
  const arm = (x, y, z) =>
    join(sleeve(x, y, z), rod(x, y, z, [0.45, 0.78, 0, 0.1], [0.44, 0.64, 0, 0.095]), 0.08)
  const upper = shoulder()
  const stance = (x, y) => {
    if (y > 1.32) return [['head', 1]]
    if (y < 0.22) return [['foot' + (x < 0 ? -1 : 1), 1]]
    return y < 0.62 || (y < 0.75 && abs(x) < 0.3) ? hip(x, y) : upper(x, y)
  }
  const cell = 0.052,
    low = [-0.66, -0.06, -0.44],
    high = [0.66, 2.02, 0.44]
  if (whole) {
    s.on('torso')
    const all = shape('envelope', low, high, cell, (x, y, z) =>
      join(
        join(join(coat(x, y, z), head(x, y, z), 0.16), lower(x, y, z), 0.14),
        arm(abs(x), y, z),
        0.1,
      ),
    )
    return s.patch('shell', all.points, all.faces, { ...all, smooth: true, bend: stance })
  }
  const part = (name, field, bend) => {
    const made = shape(name, low, high, cell, field)
    s.on('torso')
    s.patch('shell', made.points, made.faces, { ...made, smooth: true, bend })
  }
  part('huskHead', head, () => [['head', 1]])
  part(
    'huskBody',
    (x, y, z) => join(coat(x, y, z), lower(x, y, z), 0.05),
    (x, y) => (y > 0.75 ? [['torso', 1]] : stance(x, y)),
  )
  const limb_ = shape('huskArm', [0.2, 0.45, -0.3], high, cell, arm)
  pair(s, 'shell', limb_, (k) => ['arm' + k, elbow(k)], { smooth: true })
}

// A point on the front or back of the chest, `lift` metres off the cloth.
export function onChest(x, y, lift = 0, back = false) {
  const way = back ? 1 : -1
  let z = 0.3
  for (let i = 0; i < 24; i++) z -= coat(x, y, z * way) * 0.8
  return [x, y, way * (max(0.02, z) + lift)]
}

// A strap or seam laid over the chest through [x, y] places.
export function strap(s, role, places, [w, t], { back = false, lift = 0.008, ...o } = {}) {
  s.tube(
    role,
    places.map(([x, y]) => onChest(x, y, lift, back)),
    [[w, t]],
    { side: [1, 0, 0], power: 3.4, seg: 8, step: 4, ...o },
  )
}

export function neck(s) {
  s.on('torso')
  for (const [y, r] of [
    [1.335, 0.196],
    [1.385, 0.186],
  ])
    s.band('joint', [0, y, 0], [r, r * 0.9], [0.052, 0.05], { count: 14, step: 1, seg: 8 })
  s.block('joint', [0, 1.34, 0], [0.34, 0.16, 0.3], { r: 0.04 })
}

// The trunk of the jacket, kept until the sleeves are known so both are cut from one
// piece. `quilt` is how deep the padding is stitched and `rows` how many pads.
export function trunk(s, { coat = 'shell', quilt = 0, rows = 5, hem = 'base' } = {}) {
  s.notes.jacket = { coat, quilt, rows }
  s.on('torso')
  if (hem) {
    s.block(hem, [0, 0.69, 0], [0.575, 0.08, 0.4], { r: 0.034, power: 4, bulge: 0.03, rib: 1 })
  }
}

// Sleeves joined to the jacket, cuffs, and gloves.
export function arms(s, o = {}) {
  const { coat: tone, quilt, rows } = s.notes.jacket
  const { sleeve: top = tone, lower = top, cuff = 'plate', glove: hand = 'base' } = o
  const end = lower === top ? 0.852 : 1.035
  const cloth = (x, y, z) => {
    const arm = max(sleeve(abs(x), y, z), end - y)
    const d = join(coat(x, y, z), arm, mix(0.004, 0.075, ease(y, 1.16, 1.27)))
    // The armpit is cut right through, or the sleeve would drag the ribs up with it.
    const gap = meet(abs(abs(x) - 0.312) - 0.017, y - 1.185, 0.02)
    return max(d, 0.695 - y, -gap) - (quilt ? pads(y, quilt, rows) : creases(x, y, z))
  }
  s.on('torso')
  const jacket = shape(
    ['coat', quilt, rows, end].join(),
    [-0.6, 0.67, -0.27],
    [0.6, 1.42, 0.27],
    0.0185,
    cloth,
  )
  s.patch(tone, jacket.points, jacket.faces, { ...jacket, bend: shoulder() })
  if (lower !== top) {
    const under = shape('forearm', [0.31, 0.83, -0.18], [0.57, 1.14, 0.18], 0.014, (x, y, z) =>
      max(sleeve(x, y, z) + 0.012 - creases(x, y, z), 0.852 - y, y - 1.12),
    )
    pair(s, lower, under, (k) => ['fore' + k, elbow(k)])
    const roll = shape('roll', [0.31, 0.99, -0.19], [0.57, 1.09, 0.19], 0.012, (x, y, z) =>
      meet(abs(sleeve(x, y, z) - 0.002) - 0.012, abs(y - 1.043) - 0.017, 0.014),
    )
    pair(s, tone, roll, (k) => ['arm' + k, elbow(k)])
  }
  const mitt = shape('glove', [0.31, 0.49, -0.22], [0.53, 0.89, 0.16], 0.0092, glove)
  pair(s, hand, mitt, (k) => ['fore' + k])
  // A padded guard moulded over the knuckles and the back of the hand.
  const guard = shape('guard', [0.43, 0.64, -0.14], [0.54, 0.81, 0.14], 0.0118, (x, y, z) =>
    meet(glove(x, y, z) - 0.011, brick(x - 0.52, y - 0.735, z, 0.06, 0.052, 0.098, 0.03), 0.014),
  )
  pair(s, 'joint', guard, (k) => ['fore' + k])
  for (const k of sides) {
    s.on('fore' + k)
    if (cuff)
      s.block(cuff, [k * 0.43, 0.845, -0.006], [0.206, 0.062, 0.276], {
        r: 0.028,
        power: 3.2,
        rib: 1,
      })
  }
}

// Trousers in one piece, and laced high-tops over a thick sole.
export function legs(s, o = {}) {
  const { leg = 'base', boot = 'plate', heel = 'shell', knee = 'joint', shaft } = o
  s.on('torso')
  const cloth = shape('slacks', [-0.31, 0.16, -0.22], [0.31, 0.84, 0.22], 0.0185, slacks)
  s.patch(leg, cloth.points, cloth.faces, { ...cloth, bend: hip })
  const pad = shape('knee', [0.04, 0.32, -0.2], [0.29, 0.54, -0.04], 0.0125, (x, y, z) =>
    meet(
      slacks(x, y, z) - 0.017,
      brick(x - 0.165, y - 0.425, z + 0.14, 0.078, 0.068, 0.09, 0.045),
      0.02,
    ),
  )
  pair(s, knee, pad, (k) => ['shin' + k, hip])
  const upper = shape('shoe', [0.005, 0.03, -0.35], [0.325, 0.27, 0.24], 0.0145, shoe)
  pair(s, boot, upper, (k) => ['foot' + k])
  const sole = shape('tread', [-0.01, -0.02, -0.38], [0.34, 0.09, 0.26], 0.0145, tread)
  pair(s, 'sole', sole, (k) => ['foot' + k])
  const foam = shape('foam', [-0.01, 0, -0.38], [0.34, 0.13, 0.26], 0.0145, midsole)
  pair(s, 'plate', foam, (k) => ['foot' + k])
  if (shaft) {
    const wrap = shape('shaft', [-0.03, 0.15, -0.23], [0.33, 0.43, 0.23], 0.0165, (x, y, z) =>
      meet(
        slacks(x, y, z) - 0.015 - 0.016 * ease(y, 0.24, 0.37),
        max(abs(y - 0.285 - z * 0.12) - 0.085, 0.01 - x),
        0.022,
      ),
    )
    pair(s, shaft, wrap, (k) => ['shin' + k])
  }
  // Moulded pieces over the upper: a toe bumper, a heel cup and side panels.
  const cup = shape('heel', [0.005, 0.04, -0.2], [0.325, 0.24, 0.25], 0.0135, (x, y, z) => {
    const back = brick(x - 0.165, y - 0.13, z - 0.17, 0.2, 0.068, 0.085, 0.05),
      wing = brick(x - 0.165, y - 0.098 + z * 0.1, z - 0.04, 0.2, 0.021, 0.13, 0.02)
    return meet(shoe(x, y, z) - 0.009, join(back, wing, 0.03), 0.012)
  })
  pair(s, heel, cup, (k) => ['foot' + k])
  const bumper = shape('toe', [0.005, 0.04, -0.36], [0.325, 0.17, -0.12], 0.0135, (x, y, z) =>
    meet(
      shoe(x, y, z) - 0.02,
      brick(x - 0.165, y - 0.072, z + 0.33, 0.2, 0.04, 0.115, 0.012),
      0.012,
    ),
  )
  pair(s, 'joint', bumper, (k) => ['foot' + k])
  for (const k of sides) {
    const x = k * 0.165
    s.on('foot' + k)
    s.band('joint', [x, 0.232, 0.038], [0.1, 0.116], [0.062, 0.05], {
      count: 12,
      lift: (a) => -0.016 * sin(a),
    })
    // Laces lie on the slope of the tongue.
    s.sculpt(
      'joint',
      'tongue' + k,
      [x - 0.07, 0.09, -0.24],
      [x + 0.07, 0.27, 0],
      0.013,
      (a, y, z) =>
        meet(
          shoe(a * k, y, z) - 0.007,
          brick(a - x, y - 0.17, z + 0.085, 0.05, 0.2, 0.095, 0.03),
          0.01,
        ),
    )
    for (const z of [-0.145, -0.105, -0.065, -0.025]) {
      const y = mix(0.136, 0.235, ease(z, -0.19, 0.03)) + 0.011
      s.tube(
        'plate',
        [
          [x - 0.064, y - 0.009, z + 0.006],
          [x, y, z],
          [x + 0.064, y - 0.009, z + 0.006],
        ],
        [[0.0085, 0.0065]],
        { side: [0, 0, 1], power: 2.4, seg: 6, step: 2 },
      )
    }
  }
}

// The rounded square helmet. `open` is the half width and height of the visor's opening,
// and the shell rolls inwards round it.
export function helmet(s, o = {}) {
  const { role = 'helm', size = [0.71, 0.68, 0.67], at = [0, 1.6, 0] } = o,
    { open = [0.268, 0.186] } = o
  const [w, h, d] = size.map((v) => v / 2)
  const shell = shape(
    ['helm', size, at, open].join(),
    [-w - 0.03, at[1] - h - 0.03, -d - 0.03],
    [w + 0.03, at[1] + h + 0.03, d + 0.03],
    0.021,
    (x, y, z) => {
      const py = y - at[1]
      // A little narrower at the jaw, and domed on top.
      const jaw = 1 + 0.07 * ease(py, 0, -h),
        dome = 0.03 * (1 - (x / w) ** 2) * ease(py, 0.05, h)
      const a = abs(x * jaw) / w,
        b = abs(py - dome) / h,
        c = abs(z * jaw) / d
      const shell = ((a ** 4.2 + b ** 4.2 + c ** 4.2) ** (1 / 4.2) - 1) * h
      if (!open) return shell
      const hole = brick(x, py + 0.018, z + d + 0.03, open[0], open[1], 0.105, 0.1)
      return meet(shell, -hole, 0.035)
    },
  )
  s.on('head')
  s.patch(role, shell.points, shell.faces, { ...shell })
}
// Dark glass set back inside the opening.
export function visor(s, o = {}) {
  const { at = [0, 1.582, -0.2], size = [0.55, 0.39, 0.22], seal = 'joint' } = o
  s.on('head')
  s.block('glass', at, size, { r: 0.09, power: 4, bulge: 0.02, seg: 36 })
  if (seal)
    s.rim(seal, [0, at[1], -0.302], [size[0] / 2 - 0.012, size[1] / 2 - 0.012], [0.018, 0.02], {
      shape: 4,
      wrap: 0.02,
    })
}

// The eyes are a picture on the glass, so they stay crisp and can blink, squint and look
// about. `slant` tips the outer corners up, and `round` softens the shape.
export function eyes(
  s,
  { x = 0.118, y = 1.592, size = [0.088, 0.142], slant = 0, round = 1 } = {},
) {
  s.notes.eyes = { x, y, size, slant, round }
}

// Round ear pods with a lamp ring.
export function ears(s, { role = 'ear', band = true, at = [1.59, 0] } = {}) {
  s.on('head')
  const [y, z] = at
  if (band)
    s.tube(
      'joint',
      [
        [-0.385, y + 0.05, z],
        [-0.372, y + 0.25, z],
        [-0.27, y + 0.372, z],
        [0, y + 0.392, z],
        [0.27, y + 0.372, z],
        [0.372, y + 0.25, z],
        [0.385, y + 0.05, z],
      ],
      [[0.1, 0.03]],
      { side: [0, 0, 1], power: 3.6, seg: 12, step: 4 },
    )
  for (const k of sides) {
    const disc = (tone, x, r, w) =>
      s.loft(
        tone,
        'x',
        [
          [-w, 0, 0, r * 0.9, r * 0.9],
          [-w * 0.6, 0, 0, r, r],
          [w * 0.6, 0, 0, r, r],
          [w, 0, 0, r * 0.86, r * 0.86],
        ],
        { sub: 1, seg: 24, at: [k * x, y, z] },
      )
    disc('joint', 0.378, 0.165, 0.055)
    disc(role, 0.425, 0.118, 0.026)
    disc('joint', 0.445, 0.062, 0.018)
    s.ring('light', [k * 0.45, y, z], 0.084, 0.0085, [0, Math.PI / 2, 0], { step: 1 })
  }
}

// A box from the runner's first drawings, rounded properly.
export const boxes =
  (s) =>
  (role, x, y, z, w, h, d, r = 0, turn = [0, 0, 0]) =>
    s.block(role, [x, y, z], [w, h, d], {
      r: Math.min(0.49 * Math.min(w, h, d), Math.max(r * 1.25, 0.24 * Math.min(w, h, d))),
      turn,
    })

// The standard rucksack: straps, a flap, a pocket and a small status lamp.
export function rucksack(s, { pocket = 'pack', straps = true } = {}) {
  s.on('torso')
  s.block('base', [0, 1, 0.3], [0.5, 0.55, 0.21], { r: 0.08, power: 3.8, grooves: [0.42] })
  s.block(pocket, [0, 0.925, 0.408], [0.38, 0.25, 0.075], { r: 0.034, power: 3.8 })
  s.block('joint', [0, 1.03, 0.422], [0.4, 0.06, 0.07], { r: 0.026, power: 3.6 })
  s.block('plate', [0, 1.15, 0.402], [0.2, 0.06, 0.04], { r: 0.018 })
  s.block('light', [0, 1.15, 0.423], [0.1, 0.022, 0.018], { r: 0.008 })
  for (const k of sides) {
    s.block('joint', [k * 0.262, 0.92, 0.3], [0.07, 0.24, 0.15], { r: 0.032, power: 3.4 })
    s.block('steel', [k * 0.12, 1.032, 0.455], [0.045, 0.045, 0.02], { r: 0.008 })
    if (straps) {
      strap(
        s,
        'joint',
        [
          [k * 0.2, 0.86],
          [k * 0.195, 1.02],
          [k * 0.19, 1.18],
          [k * 0.185, 1.32],
        ],
        [0.036, 0.012],
      )
      const [x, y, z] = onChest(k * 0.194, 1.07, 0.022)
      s.block('steel', [x, y, z], [0.085, 0.042, 0.018], { r: 0.008 })
    }
  }
}
