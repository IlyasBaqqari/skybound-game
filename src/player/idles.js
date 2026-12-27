// Small habits for standing about. Each base outfit has its own, and every outfit cut from
// that base shares it. A habit is a list of [seconds, pose], and anything a pose leaves out
// stays as it was at rest. The joints are on springs, so arms trail and settle by themselves.
const { sin, max, min, PI } = Math
const pair = (a, b = a) => [a, b]
// Limbs are listed left then right. Legs and arms are [forward, out, turned in].
const rest = {
  legs: pair([0, 0.03, 0]),
  knees: pair(0.1),
  soles: pair(0),
  arms: pair([0, 0.08, 0]),
  elbows: pair(0.22),
  // Hips and waist turn, the chest folds forward and the whole body shortens or lengthens.
  twist: 0,
  coil: 0,
  fold: 0,
  stretch: 0,
  // The head nods and looks round.
  gaze: 0,
  look: 0,
  // The hips drop or rise, and lean over one foot.
  hips: 0,
  sway: 0,
}
const hip = [-0.32, 0.72, 0.85],
  folded = [0.5, 0.12, 1.02],
  loose = rest.arms[0]

const habits = {
  // Loosens up for the next run: a big stretch, a shake and a bounce on the toes.
  stretch: {
    keys: [
      [0.35, { fold: 0.2, stretch: -0.09, hips: -0.05, gaze: 0.12, arms: pair([0.35, 0.1, 0.3]) }],
      [
        1.1,
        {
          arms: pair([2.95, 0.24, 0]),
          elbows: pair(0.12),
          fold: -0.13,
          stretch: 0.13,
          soles: pair(-0.3),
          hips: 0.05,
          gaze: -0.2,
        },
      ],
      [
        1.9,
        { arms: pair([2.9, 0.5, 0]), elbows: pair(0.08), fold: -0.1, stretch: 0.1, sway: 0.05 },
      ],
      [2.5, { arms: pair([0.1, 0.55, 0]), fold: 0.1, stretch: -0.08, hips: -0.05 }],
      [3.1, { arms: pair([0.35, 0.16, 0.2]), elbows: pair(1.1), hips: -0.02 }],
      [4.3, { arms: pair([0.35, 0.16, 0.2]), elbows: pair(1.1), hips: -0.02 }],
    ],
    live: [
      2.9,
      4.4,
      (t, p) => {
        const hop = Math.abs(sin(t * 7.5))
        p.hips += 0.05 * hop
        p.stretch += 0.05 * hop - 0.03
        p.soles = pair(-0.25 * hop)
        p.arms = p.arms.map(([x, z, y], i) => [x + 0.14 * sin(t * 7.5 + i * PI), z, y])
      },
    ],
  },
  // Shades the visor and searches the horizon.
  scout: {
    keys: [
      [0.5, { arms: [hip, [1.5, 0.5, 0.4]], elbows: [1.5, 1.2], sway: 0.03 }],
      [
        1,
        {
          arms: [hip, [2.1, 0.42, 0.62]],
          elbows: [1.55, 1.3],
          fold: 0.07,
          look: 0.5,
          coil: 0.16,
          sway: 0.05,
        },
      ],
      [
        2,
        {
          arms: [hip, [2.1, 0.42, 0.62]],
          elbows: [1.55, 1.3],
          fold: 0.09,
          look: 0.42,
          coil: 0.14,
          sway: 0.05,
          stretch: 0.04,
        },
      ],
      [
        2.8,
        {
          arms: [hip, [2.1, 0.42, 0.62]],
          elbows: [1.55, 1.3],
          fold: 0.09,
          look: -0.55,
          coil: -0.2,
          sway: -0.04,
        },
      ],
      [
        3.7,
        {
          arms: [hip, [2.1, 0.42, 0.62]],
          elbows: [1.55, 1.3],
          fold: 0.05,
          look: -0.5,
          coil: -0.18,
          sway: -0.04,
          stretch: 0.04,
        },
      ],
      [4.2, { arms: [hip, [1.5, 0.75, 0.1]], elbows: [1.5, 0.5], gaze: -0.08 }],
    ],
  },
  // Dusts off a shoulder and kicks the sand out of one boot.
  dust: {
    keys: [
      [
        0.5,
        {
          arms: [loose, [1.05, 0.12, 0.95]],
          elbows: [0.25, 1.9],
          look: 0.42,
          gaze: 0.16,
          coil: 0.08,
        },
      ],
      [
        1.7,
        {
          arms: [loose, [1.1, 0.12, 0.95]],
          elbows: [0.25, 1.9],
          look: 0.42,
          gaze: 0.16,
          coil: 0.08,
        },
      ],
      [
        2.3,
        {
          arms: [
            [-0.1, 0.4, 0],
            [0.2, 0.4, 0],
          ],
          elbows: [0.4, 0.4],
          sway: -0.09,
          gaze: 0.24,
          legs: [
            [0, 0.02, 0],
            [0.42, 0.1, 0],
          ],
          knees: [0.16, 0.75],
        },
      ],
      [
        3.3,
        {
          arms: [
            [-0.1, 0.44, 0],
            [0.2, 0.44, 0],
          ],
          elbows: [0.4, 0.4],
          sway: -0.09,
          gaze: 0.24,
          legs: [
            [0, 0.02, 0],
            [0.46, 0.1, 0],
          ],
          knees: [0.16, 0.6],
        },
      ],
      [3.8, { arms: pair(hip), elbows: pair(1.5), stretch: -0.05, hips: -0.03 }],
      [4.8, { arms: pair(hip), elbows: pair(1.5), stretch: 0.05, fold: -0.07, gaze: -0.14 }],
    ],
    live: [
      0.6,
      3.4,
      (t, p) => {
        if (t < 1.7) p.elbows = [p.elbows[0], p.elbows[1] + 0.3 * sin(t * 17)]
        else if (t > 2.2) p.knees = [p.knees[0], p.knees[1] + 0.36 * sin(t * 19)]
      },
    ],
  },
  // Folds its arms and keeps watch, with one slow approving nod.
  guard: {
    keys: [
      [0.4, { arms: pair([0.35, 0.42, 0.3]), elbows: pair(0.9), stretch: 0.06, fold: -0.08 }],
      [
        0.9,
        { arms: [folded, [0.62, 0.12, 1.02]], elbows: [1.85, 1.75], stretch: -0.05, fold: 0.05 },
      ],
      [
        1.5,
        {
          arms: [folded, [0.62, 0.12, 1.02]],
          elbows: [1.85, 1.75],
          fold: -0.09,
          stretch: 0.04,
          gaze: -0.12,
          look: 0.3,
        },
      ],
      [
        2.7,
        {
          arms: [folded, [0.62, 0.12, 1.02]],
          elbows: [1.85, 1.75],
          fold: -0.08,
          stretch: 0.03,
          gaze: -0.1,
          look: -0.32,
        },
      ],
      [3.4, { arms: [folded, [0.62, 0.12, 1.02]], elbows: [1.85, 1.75], fold: 0.04, gaze: 0.24 }],
      [3.9, { arms: [folded, [0.62, 0.12, 1.02]], elbows: [1.85, 1.75], fold: -0.05, gaze: -0.08 }],
      [4.6, { arms: [folded, [0.62, 0.12, 1.02]], elbows: [1.85, 1.75], fold: -0.05 }],
    ],
  },
  // A slow island sway, with the arms rolling like waves.
  sway: {
    keys: [
      [0.7, { arms: pair([0.5, 0.95, 0]), elbows: pair(0.4), knees: pair(0.25), hips: -0.03 }],
      [4.6, { arms: pair([0.5, 0.95, 0]), elbows: pair(0.4), knees: pair(0.25), hips: -0.03 }],
    ],
    live: [
      0.3,
      5,
      (t, p, share) => {
        const beat = t * 3.6
        p.sway = 0.1 * share * sin(beat)
        p.twist = 0.12 * share * sin(beat - 0.5)
        p.coil = -0.14 * share * sin(beat - 0.7)
        p.stretch = 0.03 * share * sin(beat * 2)
        p.arms = p.arms.map(([x, z, y], i) => [
          x + 0.24 * share * sin(beat - 1.1 + i * PI),
          z + 0.32 * share * sin(beat - 0.5 + i * PI),
          y,
        ])
        p.elbows = p.elbows.map((e, i) => max(0.05, e + 0.4 * share * sin(beat - 1.6 + i * PI)))
        p.look = 0.2 * share * sin(beat - 0.9)
      },
    ],
  },
  // Fills its lungs, lets it all out, then taps the gauge on its wrist.
  breathe: {
    keys: [
      [0.4, { fold: 0.12, stretch: -0.06, hips: -0.03, gaze: 0.12 }],
      [
        1.5,
        {
          arms: pair([0.35, 0.8, 0]),
          elbows: pair(0.3),
          fold: -0.15,
          stretch: 0.11,
          gaze: -0.22,
          soles: pair(-0.14),
          hips: 0.02,
        },
      ],
      [
        1.9,
        {
          arms: pair([0.35, 0.86, 0]),
          elbows: pair(0.25),
          fold: -0.15,
          stretch: 0.12,
          gaze: -0.22,
          soles: pair(-0.14),
          hips: 0.02,
        },
      ],
      [
        2.7,
        {
          arms: pair([0.15, 0.12, 0]),
          elbows: pair(0.15),
          fold: 0.17,
          stretch: -0.09,
          gaze: 0.2,
          hips: -0.04,
        },
      ],
      [
        3.4,
        {
          arms: [
            [0.82, 0.12, 0.95],
            [0.75, 0.2, 0.7],
          ],
          elbows: [1.45, 1.4],
          gaze: 0.3,
          look: 0.18,
          fold: 0.05,
        },
      ],
      [
        4.6,
        {
          arms: [
            [0.84, 0.12, 0.95],
            [0.75, 0.2, 0.7],
          ],
          elbows: [1.45, 1.4],
          gaze: 0.3,
          look: 0.18,
          fold: 0.05,
        },
      ],
    ],
    live: [
      3.5,
      4.5,
      (t, p) => {
        p.elbows = [p.elbows[0], p.elbows[1] + 0.24 * max(0, sin(t * 13))]
      },
    ],
  },
  // Ruffles up, beats its wings and cocks its head like a bird.
  flap: {
    keys: [
      [0.3, { fold: 0.16, stretch: -0.1, hips: -0.05, look: 0.4 }],
      [0.7, { arms: pair([-0.1, 1.1, 0]), elbows: pair(0.35), stretch: 0.06, fold: -0.06 }],
      [
        1.9,
        {
          arms: pair([-0.1, 1.1, 0]),
          elbows: pair(0.35),
          stretch: 0.06,
          fold: -0.06,
          soles: pair(-0.2),
          hips: 0.04,
        },
      ],
      [2.4, { arms: pair([-0.35, 0.3, 0]), elbows: pair(0.5), stretch: -0.07, fold: 0.1 }],
      [2.7, { arms: pair([-0.3, 0.24, 0]), elbows: pair(0.5), look: 0.62, gaze: 0.08 }],
      [3.4, { arms: pair([-0.3, 0.24, 0]), elbows: pair(0.5), look: 0.62, gaze: 0.08 }],
      [3.6, { arms: pair([-0.3, 0.24, 0]), elbows: pair(0.5), look: -0.6, gaze: 0.2, fold: 0.1 }],
      [4.4, { arms: pair([-0.3, 0.24, 0]), elbows: pair(0.5), look: -0.6, gaze: 0.2, fold: 0.1 }],
    ],
    live: [
      0.5,
      2.2,
      (t, p, share) => {
        const beat = sin(t * 17)
        p.arms = p.arms.map(([x, z, y]) => [x, z + 0.55 * share * beat, y])
        p.elbows = p.elbows.map((e) => max(0.05, e - 0.25 * share * sin(t * 17 - 1)))
        p.stretch -= 0.05 * share * beat
      },
    ],
  },
  // Leans on one hip and taps along to a song nobody else can hear.
  groove: {
    keys: [
      [
        0.6,
        {
          arms: [hip, [0.1, 0.16, 0]],
          elbows: [1.5, 0.5],
          sway: -0.08,
          look: 0.2,
          legs: [
            [0, 0.02, 0],
            [0.16, 0.14, 0],
          ],
        },
      ],
      [
        3.4,
        {
          arms: [hip, [0.1, 0.16, 0]],
          elbows: [1.5, 0.5],
          sway: -0.08,
          look: 0.2,
          legs: [
            [0, 0.02, 0],
            [0.16, 0.14, 0],
          ],
        },
      ],
      [
        3.8,
        {
          arms: [
            [0.7, 0.3, 0.5],
            [0.9, 0.3, 0.3],
          ],
          elbows: [1.3, 1],
          fold: 0.12,
          stretch: -0.07,
        },
      ],
      [
        4.2,
        {
          arms: [
            [1.35, 0.35, 0.3],
            [0.45, 0.3, 0.75],
          ],
          elbows: [0.7, 1.35],
          fold: -0.12,
          stretch: 0.07,
          gaze: -0.2,
        },
      ],
      [
        4.7,
        {
          arms: [
            [1.3, 0.35, 0.3],
            [0.4, 0.3, 0.75],
          ],
          elbows: [0.7, 1.35],
          fold: -0.08,
          gaze: -0.1,
        },
      ],
    ],
    live: [
      0.6,
      3.5,
      (t, p, share) => {
        const beat = max(0, sin(t * 8.4))
        p.soles = [0, 0.3 * share * beat]
        p.gaze += 0.14 * share * beat
        p.fold += 0.035 * share * beat
        p.elbows = [p.elbows[0], p.elbows[1] + 0.25 * share * beat]
      },
    ],
  },
  // Brings a fist to its chest, bows its head and stands tall again.
  salute: {
    keys: [
      [
        0.5,
        {
          arms: [loose, [0.2, 0.75, 0]],
          elbows: [0.2, 0.8],
          stretch: 0.05,
          fold: -0.07,
          coil: -0.12,
        },
      ],
      [
        0.85,
        { arms: [loose, [0.62, 0.12, 1.05]], elbows: [0.2, 1.95], stretch: -0.04, fold: 0.04 },
      ],
      [1.6, { arms: [loose, [0.62, 0.12, 1.05]], elbows: [0.2, 1.95], fold: -0.05, stretch: 0.02 }],
      [
        2.4,
        {
          arms: [loose, [0.62, 0.12, 1.05]],
          elbows: [0.2, 1.95],
          fold: 0.17,
          gaze: 0.28,
          hips: -0.02,
        },
      ],
      [
        3.2,
        {
          arms: [loose, [0.62, 0.12, 1.05]],
          elbows: [0.2, 1.95],
          fold: 0.17,
          gaze: 0.28,
          hips: -0.02,
        },
      ],
      [
        4,
        { arms: pair([-0.1, 0.3, 0]), elbows: pair(0.3), fold: -0.13, stretch: 0.07, gaze: -0.14 },
      ],
      [
        4.5,
        {
          arms: pair([-0.08, 0.26, 0]),
          elbows: pair(0.3),
          fold: -0.08,
          stretch: 0.03,
          gaze: -0.06,
        },
      ],
    ],
  },
  // Forgets about gravity for a moment and drifts off the ground.
  float: {
    keys: [
      [0.5, { fold: 0.12, stretch: -0.1, hips: -0.07, arms: pair([0.1, 0.2, 0]) }],
      [
        1.3,
        {
          hips: 0.24,
          stretch: 0.08,
          arms: pair([0.35, 0.95, 0]),
          elbows: pair(0.35),
          legs: [
            [0.3, 0.1, 0],
            [-0.12, 0.1, 0],
          ],
          knees: [0.75, 0.5],
          soles: pair(-0.5),
        },
      ],
      [
        2.6,
        {
          hips: 0.3,
          stretch: 0.03,
          arms: pair([0.55, 1.15, 0]),
          elbows: pair(0.5),
          legs: [
            [-0.1, 0.12, 0],
            [0.3, 0.12, 0],
          ],
          knees: [0.5, 0.8],
          soles: pair(-0.5),
          gaze: -0.12,
        },
      ],
      [
        3.9,
        {
          hips: 0.2,
          stretch: 0.05,
          arms: pair([0.3, 0.9, 0]),
          elbows: pair(0.3),
          legs: [
            [0.12, 0.1, 0],
            [0, 0.1, 0],
          ],
          knees: [0.4, 0.3],
          soles: pair(-0.4),
        },
      ],
      [
        4.5,
        { hips: -0.06, stretch: -0.08, fold: 0.1, arms: pair([0.1, 0.5, 0]), knees: pair(0.3) },
      ],
    ],
    live: [
      1,
      4,
      (t, p, share) => {
        p.hips += 0.03 * share * sin(t * 3)
        p.sway = 0.05 * share * sin(t * 1.7)
        p.arms = p.arms.map(([x, z, y], i) => [x + 0.12 * share * sin(t * 2.6 + i * 1.7), z, y])
      },
    ],
  },
  // Crouches, sniffs the air and wiggles as if about to pounce.
  pounce: {
    keys: [
      [
        0.5,
        {
          fold: 0.05,
          gaze: -0.2,
          stretch: 0.05,
          look: 0.35,
          arms: pair([0.4, 0.14, 0.2]),
          elbows: pair(1.25),
        },
      ],
      [
        1.3,
        {
          fold: 0.05,
          gaze: -0.22,
          stretch: 0.05,
          look: -0.35,
          arms: pair([0.4, 0.14, 0.2]),
          elbows: pair(1.25),
        },
      ],
      [
        1.9,
        {
          fold: 0.52,
          hips: -0.17,
          stretch: -0.06,
          gaze: -0.42,
          arms: pair([0.75, 0.3, 0]),
          elbows: pair(0.7),
          knees: pair(0.8),
        },
      ],
      [
        3.3,
        {
          fold: 0.56,
          hips: -0.19,
          stretch: -0.07,
          gaze: -0.46,
          arms: pair([0.75, 0.3, 0]),
          elbows: pair(0.7),
          knees: pair(0.8),
        },
      ],
      [
        3.7,
        {
          fold: -0.1,
          hips: 0.05,
          stretch: 0.13,
          soles: pair(-0.3),
          arms: pair([0.5, 0.3, 0]),
          elbows: pair(1.3),
          gaze: -0.1,
        },
      ],
      [
        4.2,
        {
          fold: 0.05,
          hips: -0.04,
          stretch: -0.06,
          arms: pair([0.35, 0.16, 0.2]),
          elbows: pair(1.1),
        },
      ],
    ],
    live: [
      2,
      3.4,
      (t, p, share) => {
        p.sway = 0.07 * share * sin(t * 15)
        p.twist = 0.16 * share * sin(t * 15)
        p.coil = -0.16 * share * sin(t * 15)
      },
    ],
  },
  // Passes a slow wave from one hand to the other, as if pushing water.
  current: {
    keys: [
      [
        0.8,
        {
          arms: [
            [0.9, 0.4, 0.3],
            [0.6, 0.3, 0.6],
          ],
          elbows: [0.7, 1.1],
          hips: -0.09,
          knees: pair(0.4),
          legs: pair([0.05, 0.16, 0]),
          coil: 0.25,
          look: 0.1,
          sway: -0.05,
        },
      ],
      [
        1.8,
        {
          arms: [
            [0.6, 0.3, 0.75],
            [1.3, 0.75, 0],
          ],
          elbows: [1.15, 0.2],
          hips: -0.12,
          knees: pair(0.45),
          legs: pair([0.05, 0.18, 0]),
          coil: -0.4,
          look: -0.2,
          sway: 0.09,
          stretch: -0.03,
        },
      ],
      [
        2.9,
        {
          arms: [
            [1.3, 0.75, 0],
            [0.6, 0.3, 0.75],
          ],
          elbows: [0.2, 1.15],
          hips: -0.12,
          knees: pair(0.45),
          legs: pair([0.05, 0.18, 0]),
          coil: 0.4,
          look: 0.2,
          sway: -0.09,
          stretch: -0.03,
        },
      ],
      [
        3.8,
        {
          arms: pair([1.45, 0.2, 0.2]),
          elbows: pair(0.5),
          hips: -0.05,
          legs: pair([0.03, 0.14, 0]),
          stretch: 0.05,
        },
      ],
      [
        4.7,
        {
          arms: pair([0.45, 0.3, 0.3]),
          elbows: pair(0.6),
          hips: -0.02,
          stretch: -0.04,
          fold: 0.05,
        },
      ],
    ],
  },
  // Rests a hand on the hilt, lowers into a stance and lets the moment pass.
  stance: {
    keys: [
      [
        0.7,
        {
          arms: [
            [-0.25, 0.4, 0.4],
            [0.35, 0.12, 0.9],
          ],
          elbows: [1.1, 1.3],
          gaze: 0.12,
        },
      ],
      [
        1.5,
        {
          arms: [
            [-0.35, 0.42, 0.4],
            [0.5, 0.1, 1.15],
          ],
          elbows: [1.2, 1.35],
          hips: -0.14,
          knees: [0.5, 0.35],
          legs: [
            [-0.3, 0.12, 0],
            [0.34, 0.14, 0],
          ],
          fold: 0.24,
          coil: 0.3,
          gaze: -0.12,
          stretch: -0.05,
        },
      ],
      [
        2.9,
        {
          arms: [
            [-0.35, 0.42, 0.4],
            [0.5, 0.1, 1.15],
          ],
          elbows: [1.2, 1.35],
          hips: -0.16,
          knees: [0.5, 0.35],
          legs: [
            [-0.3, 0.12, 0],
            [0.34, 0.14, 0],
          ],
          fold: 0.27,
          coil: 0.34,
          gaze: -0.14,
          stretch: -0.06,
        },
      ],
      [
        3.7,
        {
          arms: [
            [-0.15, 0.3, 0.2],
            [0.2, 0.2, 0.5],
          ],
          elbows: [0.6, 0.7],
          fold: -0.06,
          stretch: 0.06,
          gaze: 0.02,
        },
      ],
      [
        4.5,
        {
          arms: [
            [-0.05, 0.14, 0],
            [0.05, 0.14, 0],
          ],
          fold: 0.13,
          gaze: 0.2,
        },
      ],
    ],
  },
}

// Seconds of standing still before the first one, and between one and the next.
const wait = { first: 2.6, between: 5.5, settle: 0.8 }
const tracks = Object.fromEntries(
  Object.entries(habits).map(([name, { keys, live }]) => {
    const end = keys.at(-1)[0] + wait.settle,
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
  if (!track || seconds < wait.first) return null
  const t = (seconds - wait.first) % (track.end + wait.between)
  if (t >= track.end) return null
  const pose = flow(track, t)
  if (track.live) {
    const [from, to, move] = track.live
    if (t > from && t < to) move(t, pose, min(1, (t - from) * 4, (to - t) * 4))
  }
  return pose
}
