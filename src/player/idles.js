// Small habits for standing about. Each base outfit has its own, and every outfit cut from
// that base shares it. A habit is a list of [seconds, pose], and anything a pose leaves out
// stays as it was at rest. The joints are on springs, so arms trail and settle by themselves.
import { mechanics } from '../core/mechanics.js'

const { sin, max, min, PI } = Math
const pair = (a, b = a) => [a, b]
// Limbs are listed left then right. Legs and arms are [forward, out, turned in].
export const rest = {
  legs: pair([0, 0.03, 0]),
  knees: pair(0.1),
  soles: pair(0),
  arms: pair([0, 0.08, 0]),
  elbows: pair(0.22),
  // Hips and waist turn, the chest leans back (forward below zero) and the whole body
  // lengthens or shortens.
  twist: 0,
  coil: 0,
  fold: 0,
  stretch: 0,
  // The head tips up (down below zero) and looks round.
  gaze: 0,
  look: 0,
  // The hips drop or rise, and lean over one foot.
  hips: 0,
  sway: 0,
}
const hip = [-0.32, 0.72, 0.85],
  folded = [0.5, 0.12, 1.02],
  loose = rest.arms[0]

// Arms folded, with a step in between so the hands go round the chest instead of through it.
const crossing = { arms: pair([0.35, 0.42, 0.3]), elbows: pair(0.9) },
  crossed = { arms: [folded, [0.62, 0.12, 1.02]], elbows: [1.85, 1.75] }

// They're all small: a shift of weight, a glance, a breath. Hands stay below the shoulders,
// where a turning head can't meet them.
const habits = {
  // Rolls its shoulders and shifts its weight from foot to foot.
  loosen: {
    keys: [
      [0.9, { sway: 0.035, fold: -0.05, gaze: -0.05, arms: pair([-0.12, 0.14, 0]) }],
      [1.9, { sway: -0.035, fold: 0.04, gaze: 0.04, arms: pair([0.1, 0.12, 0]) }],
      [2.9, { fold: -0.05, stretch: 0.01, elbows: pair(0.32) }],
    ],
  },
  // Puts a hand on its hip and searches the horizon.
  scout: {
    keys: [
      [0.9, { arms: [hip, loose], elbows: [1.5, 0.22], sway: 0.03 }],
      [1.7, { arms: [hip, loose], elbows: [1.5, 0.22], sway: 0.03, look: 0.4, coil: 0.06 }],
      [2.6, { arms: [hip, loose], elbows: [1.5, 0.22], sway: 0.03, look: 0.36, coil: 0.06 }],
      [3.6, { arms: [hip, loose], elbows: [1.5, 0.22], sway: 0.02, look: -0.38, coil: -0.06 }],
      [4.4, { arms: [hip, loose], elbows: [1.5, 0.22], sway: 0.02, look: -0.34, coil: -0.06 }],
    ],
  },
  // Brushes the sand off its hands with its chin up.
  dust: {
    keys: [
      [0.8, { arms: pair([0.5, 0.12, 0.42]), elbows: pair(1.15), gaze: 0.18, fold: 0.04 }],
      [2.1, { arms: pair([0.5, 0.12, 0.42]), elbows: pair(1.15), gaze: 0.18, fold: 0.04 }],
    ],
    live: [
      0.8,
      2.1,
      (t, p, share) => {
        p.arms = p.arms.map(([x, z, y], i) => [x + 0.07 * share * sin(t * 11 + i * PI), z, y])
      },
    ],
  },
  // Folds its arms and keeps watch.
  guard: {
    keys: [
      [0.6, crossing],
      [1.2, crossed],
      [2.2, { ...crossed, fold: -0.04, look: 0.24 }],
      [3.6, { ...crossed, fold: -0.04, look: -0.24 }],
      [4.5, crossed],
      [5.1, crossing],
    ],
  },
  // Sways gently, as if there were music a long way off.
  sway: {
    keys: [
      [0.8, { arms: pair([0.08, 0.15, 0]), elbows: pair(0.3) }],
      [4.6, { arms: pair([0.08, 0.15, 0]), elbows: pair(0.3) }],
    ],
    live: [
      0.2,
      5.2,
      (t, p, share) => {
        const beat = t * 2.6
        p.sway = 0.04 * share * sin(beat)
        p.coil = -0.05 * share * sin(beat - 0.6)
        p.look = 0.08 * share * sin(beat - 0.9)
        p.arms = p.arms.map(([x, z, y]) => [x + 0.08 * share * sin(beat - 1), z, y])
      },
    ],
  },
  // Takes one deep breath, then raises the gauge on its wrist with its chin up.
  breathe: {
    keys: [
      [1.2, { arms: pair([0.02, 0.17, 0]), fold: -0.07, stretch: 0.014, gaze: -0.08 }],
      [2.3, { fold: 0.05, stretch: -0.008, gaze: 0.06 }],
      [3.2, { arms: [[0.5, 0.12, 0.55], loose], elbows: [1.2, 0.22], gaze: 0.2, look: 0.1 }],
      [4.3, { arms: [[0.5, 0.12, 0.55], loose], elbows: [1.2, 0.22], gaze: 0.2, look: 0.1 }],
    ],
  },
  // Settles its feathers and looks about in quick little turns, like a bird.
  perch: {
    keys: [
      [0.6, { arms: pair([-0.1, 0.18, 0]), elbows: pair(0.34), fold: 0.04, stretch: -0.008 }],
      [1.2, { arms: pair([-0.06, 0.12, 0]), look: 0.3, gaze: 0.04 }],
      [2.2, { arms: pair([-0.06, 0.12, 0]), look: 0.3, gaze: 0.04 }],
      [2.5, { arms: pair([-0.06, 0.12, 0]), look: -0.26, gaze: 0.08 }],
      [3.5, { arms: pair([-0.06, 0.12, 0]), look: -0.26, gaze: 0.08 }],
    ],
  },
  // Leans on one hip and taps a foot along to a song nobody else can hear.
  groove: {
    keys: [
      [0.8, { sway: -0.05, look: 0.12, legs: [rest.legs[0], [0.1, 0.1, 0]] }],
      [4.2, { sway: -0.05, look: 0.12, legs: [rest.legs[0], [0.1, 0.1, 0]] }],
    ],
    live: [
      0.8,
      4.2,
      (t, p, share) => {
        const beat = max(0, sin(t * 7.4))
        p.soles = [0, 0.2 * share * beat]
        p.gaze += 0.05 * share * beat
      },
    ],
  },
  // Brings a fist to its chest and stands tall, chin up.
  salute: {
    keys: [
      [0.7, { arms: [loose, [0.4, 0.4, 0.5]], elbows: [0.22, 1.2] }],
      [1.3, { arms: [loose, [0.6, 0.14, 1]], elbows: [0.22, 1.85] }],
      [2.2, { arms: [loose, [0.6, 0.14, 1]], elbows: [0.22, 1.85], fold: 0.07, gaze: 0.12 }],
      [3.2, { arms: [loose, [0.6, 0.14, 1]], elbows: [0.22, 1.85], fold: 0.07, gaze: 0.12 }],
      [3.9, { arms: [loose, [0.4, 0.4, 0.5]], elbows: [0.22, 1.2] }],
    ],
  },
  // Goes light on its feet, as if gravity had nearly let go.
  float: {
    keys: [
      [1.4, { hips: 0.035, soles: pair(-0.22), arms: pair([0.12, 0.26, 0]), gaze: -0.06 }],
      [3.4, { hips: 0.035, soles: pair(-0.22), arms: pair([0.12, 0.26, 0]), gaze: -0.06 }],
    ],
    live: [
      0.8,
      4.2,
      (t, p, share) => {
        p.sway = 0.02 * share * sin(t * 1.7)
        p.arms = p.arms.map(([x, z, y], i) => [x + 0.06 * share * sin(t * 2 + i * 1.7), z, y])
      },
    ],
  },
  // Lowers a little, ears up, and listens one way then the other.
  listen: {
    keys: [
      [0.8, { hips: -0.03, knees: pair(0.26), fold: 0.07, gaze: -0.1 }],
      [1.5, { hips: -0.03, knees: pair(0.26), fold: 0.07, gaze: -0.1, look: 0.34 }],
      [2.5, { hips: -0.03, knees: pair(0.26), fold: 0.07, gaze: -0.1, look: 0.34 }],
      [2.9, { hips: -0.03, knees: pair(0.26), fold: 0.07, gaze: -0.1, look: -0.3 }],
      [3.8, { hips: -0.03, knees: pair(0.26), fold: 0.07, gaze: -0.1, look: -0.3 }],
    ],
  },
  // Lets its hands drift at its waist, as if standing in slow water.
  current: {
    keys: [
      [
        1,
        {
          arms: [
            [0.34, 0.24, 0.2],
            [0.12, 0.2, 0],
          ],
          elbows: [0.6, 0.35],
          coil: 0.07,
        },
      ],
      [
        2.4,
        {
          arms: [
            [0.12, 0.2, 0],
            [0.34, 0.24, 0.2],
          ],
          elbows: [0.35, 0.6],
          coil: -0.07,
        },
      ],
      [
        3.8,
        {
          arms: [
            [0.34, 0.24, 0.2],
            [0.12, 0.2, 0],
          ],
          elbows: [0.6, 0.35],
          coil: 0.07,
        },
      ],
    ],
  },
  // Rests a hand near the hilt and settles its weight.
  stance: {
    keys: [
      [0.9, { arms: [loose, [0.35, 0.16, 0.7]], elbows: [0.22, 1.25], gaze: 0.05 }],
      [
        1.8,
        {
          arms: [loose, [0.35, 0.16, 0.7]],
          elbows: [0.22, 1.25],
          hips: -0.03,
          knees: pair(0.24),
          fold: 0.06,
          coil: 0.08,
        },
      ],
      [
        3.6,
        {
          arms: [loose, [0.35, 0.16, 0.7]],
          elbows: [0.22, 1.25],
          hips: -0.03,
          knees: pair(0.24),
          fold: 0.06,
          coil: 0.08,
        },
      ],
    ],
  },
}

// Seconds a habit takes to fade back into standing.
const settle = 1.1
const tracks = Object.fromEntries(
  Object.entries(habits).map(([name, { keys, live }]) => {
    const end = keys.at(-1)[0] + settle,
      all = [[0, {}], ...keys, [end, {}]]
    return [
      name,
      { live, end, times: all.map(([at]) => at), poses: all.map(([, p]) => ({ ...rest, ...p })) },
    ]
  }),
)

// The pose for having stood still for this many seconds, or nothing between habits.
export function idlePose(habit, seconds, flow) {
  const track = tracks[habit]
  const { habitAfter, habitGap } = mechanics.idle
  if (!track || seconds < habitAfter) return null
  const t = (seconds - habitAfter) % (track.end + habitGap)
  if (t >= track.end) return null
  const pose = flow(track, t)
  if (track.live) {
    const [from, to, move] = track.live
    if (t > from && t < to) move(t, pose, min(1, (t - from) * 4, (to - t) * 4))
  }
  return pose
}
