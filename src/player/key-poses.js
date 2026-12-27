// The fixed shapes the runner passes through in jumps and climbs. poses.js picks between
// them, blends them and plays them.

// Jumps are lists of poses to pass through, from take-off at 0 to landing at 1. Pairs are
// the leading side then the trailing one. The leading leg is the one that was coming
// forward, and it's also the one that lands, so its arm goes back as the other goes ahead.
export const still = { twist: 0, fold: 0, stretch: 0, gaze: 0, pitch: 0 }
const track = (...keys) => ({
  times: keys.map(([at]) => at),
  poses: keys.map(([, legs, knees, arms, elbows, rest]) => ({
    legs,
    knees,
    arms,
    elbows,
    ...still,
    ...rest,
  })),
})
const pair = (a, b = a) => [a, b]
// Each touches down as the next step of the run, with the arms already swinging into it.
const touch = [
  pair([0.56, 0.05], [-0.3, 0.05]),
  [0.3, 0.85],
  pair([-0.3, 0.42], [0.22, 0.36, 0.2]),
  [0.7, 0.85],
]
export const jumps = {
  // Straight up from standing. The arms swing up with the legs, float out, and settle.
  spring: track(
    [
      0,
      pair([0.02, 0.05], [-0.06, 0.05]),
      [0.12, 0.08],
      pair([0.35, 0.22, 0.1]),
      pair(0.35),
      { pitch: 0.03 },
    ],
    [
      0.3,
      pair([0.24, 0.08], [0.02, 0.09]),
      [0.5, 0.32],
      pair([0.42, 0.5, 0.1], [0.34, 0.54, 0.1]),
      pair(0.62),
    ],
    [
      0.58,
      pair([0.5, 0.1], [0.26, 0.11]),
      [0.92, 0.72],
      pair([0.05, 0.86], [-0.02, 0.92]),
      pair(0.55),
      { pitch: -0.05 },
    ],
    [
      0.84,
      pair([0.34, 0.09], [0.16, 0.1]),
      [0.5, 0.42],
      pair([-0.12, 0.86], [-0.16, 0.9]),
      pair(0.38),
      { pitch: -0.04 },
    ],
    [1, pair([0.16, 0.07], [0.08, 0.08]), [0.24, 0.22], pair([-0.05, 0.5]), pair(0.35)],
  ),
  // A hop on the run is one light, unhurried step.
  hop: track(
    [
      0,
      pair([0.8, 0.04], [-0.6, 0.04]),
      [1.15, 0.18],
      pair([-0.55, 0.24], [0.42, 0.18, 0.35]),
      [0.95, 1.25],
      { pitch: 0.05 },
    ],
    [
      0.3,
      pair([0.96, 0.05], [-0.62, 0.05]),
      [1.2, 0.62],
      pair([-0.42, 0.4], [0.4, 0.34, 0.25]),
      [0.75, 1.05],
      { pitch: 0.05 },
    ],
    [
      0.6,
      pair([0.82, 0.06], [-0.42, 0.06]),
      [0.8, 1.05],
      pair([-0.24, 0.56], [0.16, 0.54, 0.15]),
      [0.62, 0.8],
    ],
    [
      0.86,
      pair([0.7, 0.05], [-0.32, 0.06]),
      [0.42, 1],
      pair([-0.24, 0.54], [0.1, 0.5, 0.15]),
      [0.6, 0.75],
      { pitch: -0.05 },
    ],
    [1, ...touch, { pitch: -0.05 }],
  ),
  // A long bound. The back leg drives off straight, trails, folds, and comes through.
  bound: track(
    [
      0,
      pair([1.1, 0.05], [-0.82, 0.05]),
      [1.5, 0.1],
      pair([-0.72, 0.3], [0.66, 0.2, 0.4]),
      [1, 1.35],
      { pitch: 0.07 },
    ],
    [
      0.26,
      pair([1.36, 0.05], [-0.96, 0.07]),
      [1.35, 0.42],
      pair([-0.66, 0.54], [0.62, 0.46, 0.25]),
      [0.62, 0.95],
      { pitch: 0.09, stretch: 0.02 },
    ],
    [
      0.55,
      pair([1.24, 0.06], [-0.74, 0.09]),
      [0.78, 1.02],
      pair([-0.36, 0.86], [0.26, 0.82, 0.1]),
      [0.42, 0.55],
      { pitch: 0.02 },
    ],
    [
      0.82,
      pair([0.94, 0.06], [-0.44, 0.08]),
      [0.36, 1.12],
      pair([-0.26, 0.86], [0.04, 0.8, 0.1]),
      [0.45, 0.55],
      { pitch: -0.08 },
    ],
    [1, ...touch, { pitch: -0.09 }],
  ),
  // The biggest, at full pace: a knee driven high and the arms opening wide on the air.
  soar: track(
    [
      0,
      pair([1.35, 0.05], [-0.95, 0.06]),
      [1.75, 0.08],
      pair([-0.85, 0.34], [0.85, 0.24, 0.4]),
      [1.05, 1.4],
      { pitch: 0.1 },
    ],
    [
      0.24,
      pair([1.62, 0.06], [-1.02, 0.09]),
      [1.72, 0.45],
      pair([-0.7, 0.8], [0.74, 0.72, 0.2]),
      [0.5, 0.75],
      { pitch: 0.14, stretch: 0.03, twist: 0.06 },
    ],
    [
      0.54,
      pair([1.42, 0.07], [-0.86, 0.12]),
      [1.18, 1.2],
      pair([-0.4, 1.2], [0.2, 1.16]),
      [0.24, 0.32],
      { pitch: 0.04, twist: 0.1 },
    ],
    [
      0.82,
      pair([1.04, 0.07], [-0.5, 0.1]),
      [0.4, 1.3],
      pair([-0.3, 1.12], [-0.02, 1.06]),
      [0.35, 0.42],
      { pitch: -0.1, twist: 0.03 },
    ],
    [1, ...touch, { pitch: -0.12 }],
  ),
  // Shoved off a wall, with the pushing leg still long behind.
  kick: track(
    [
      0,
      pair([0.95, 0.07], [-0.85, 0.08]),
      [1.6, 0.06],
      pair([-0.8, 0.4], [0.5, 0.5, 0.3]),
      [0.8, 0.9],
      { pitch: 0.06, stretch: 0.04 },
    ],
    [
      0.28,
      pair([1.25, 0.08], [-1.02, 0.1]),
      [1.5, 0.3],
      pair([-0.7, 0.84], [0.3, 0.95]),
      [0.4, 0.5],
      { pitch: 0.06, twist: 0.1 },
    ],
    [
      0.6,
      pair([1.05, 0.08], [-0.72, 0.1]),
      [0.95, 1.1],
      pair([-0.36, 1.05], [0.06, 1.08]),
      [0.34, 0.4],
      { twist: 0.08 },
    ],
    [
      0.84,
      pair([0.82, 0.07], [-0.42, 0.09]),
      [0.4, 1.1],
      pair([-0.26, 0.92], [0.02, 0.86]),
      [0.45, 0.5],
      { pitch: -0.07 },
    ],
    [1, ...touch, { pitch: -0.07 }],
  ),
  // A long jump off the very edge. It drives off the back foot with both arms thrown
  // behind, then hangs, then swings everything forward to reach for the landing.
  leap: track(
    [
      0,
      pair([1.3, 0.05], [-0.95, 0.06]),
      [1.55, 0.08],
      pair([-1.05, 0.34]),
      pair(0.35),
      { pitch: 0.05, stretch: 0.03 },
    ],
    [
      0.2,
      pair([1.22, 0.06], [-1, 0.08]),
      [1.4, 0.35],
      pair([-1.5, 0.52], [-1.42, 0.56]),
      pair(0.16),
      { pitch: 0.16, stretch: 0.05 },
    ],
    [
      0.44,
      pair([0.5, 0.09], [-0.52, 0.1]),
      [1, 1.05],
      pair([-1.2, 1.15], [-1.08, 1.2]),
      pair(0.24),
      { pitch: 0.16 },
    ],
    [
      0.66,
      pair([1.02, 0.1], [0.7, 0.12]),
      [0.85, 1],
      pair([0.35, 1], [0.48, 0.96]),
      pair(0.28),
      { pitch: -0.08 },
    ],
    [
      0.86,
      pair([1.24, 0.09], [1, 0.11]),
      [0.4, 0.62],
      pair([1.2, 0.36], [1.26, 0.34]),
      pair(0.24),
      { pitch: -0.24, stretch: -0.02 },
    ],
    [
      1,
      pair([0.72, 0.07], [0.2, 0.08]),
      [0.42, 0.7],
      pair([0.5, 0.42], [0.62, 0.38]),
      pair(0.42),
      { pitch: -0.16 },
    ],
  ),
  // Bursting up out of water: arms thrown high and legs streaming, then a tuck to land.
  breach: track(
    [
      0,
      pair([-0.1, 0.03], [-0.3, 0.03]),
      [0.15, 0.3],
      pair([1.5, 0.35], [1.2, 0.4]),
      pair(0.3),
      { pitch: -0.12, stretch: 0.06, gaze: 0.2 },
    ],
    [
      0.25,
      pair([0.1, 0.04], [-0.42, 0.05]),
      [0.35, 0.4],
      pair([2.55, 0.42], [2.3, 0.5]),
      pair(0.18),
      { pitch: 0.12, stretch: 0.09, gaze: 0.25 },
    ],
    [
      0.55,
      pair([0.95, 0.08], [0.1, 0.1]),
      [1.25, 1.1],
      pair([1.1, 1.05], [0.9, 1.1]),
      pair(0.4),
      { pitch: 0.02 },
    ],
    [
      0.82,
      pair([0.85, 0.07], [-0.2, 0.09]),
      [0.55, 1.1],
      pair([0.05, 0.95], [0.12, 0.9]),
      pair(0.5),
      { pitch: -0.08 },
    ],
    [1, ...touch, { pitch: -0.08 }],
  ),
}
// Still going down long after the jump: arms riding high and legs trailing.
export const drop = {
  ...still,
  legs: pair([0.4, 0.09], [-0.12, 0.1]),
  knees: [0.62, 0.8],
  arms: pair([-0.12, 1.3], [0.04, 1.22]),
  elbows: [0.42, 0.5],
  pitch: -0.06,
}

// Thrown up by a power, and the top of that flight.
export const launch = {
  // Shot out of a cannon: arms pinned to the sides, legs together, toes pointed.
  shot: {
    ...still,
    legs: pair([-0.06, -0.03], [-0.02, -0.03]),
    arms: pair([-0.16, 0.02]),
    knees: [0.03, 0.03],
    elbows: [0.03, 0.03],
  },
  // Weightless at the top: knees gather and the arms drift out.
  crest: {
    ...still,
    legs: pair([0.95, 0.1], [0.3, 0.12]),
    arms: pair([-0.1, 1.1]),
    knees: [1.25, 0.95],
    elbows: [0.5, 0.5],
  },
}

// Getting up onto a ledge.
export const climbs = {
  // The front foot steps straight up while the far hand takes some weight, then both push.
  vault: track(
    [
      0,
      pair([1.1, 0.05], [-0.62, 0.05]),
      [1.1, 0.4],
      pair([-0.6, 0.26], [1.15, 0.22]),
      [0.8, 0.6],
      { pitch: -0.08, stretch: 0.04, gaze: 0.05 },
    ],
    [
      0.26,
      pair([1.78, 0.07], [-0.66, 0.06]),
      [1.85, 0.3],
      pair([-0.85, 0.42], [0.95, 0.24]),
      [0.75, 0.6],
      { pitch: -0.26, stretch: -0.05, fold: -0.16 },
    ],
    [
      0.5,
      pair([1.42, 0.06], [-0.6, 0.06]),
      [1.42, 0.55],
      pair([-0.6, 0.55], [0.4, 0.34]),
      [0.6, 0.6],
      { pitch: -0.3, stretch: -0.02, fold: -0.12 },
    ],
    [
      0.75,
      pair([1, 0.05], [-0.45, 0.05]),
      [0.8, 0.95],
      pair([-0.4, 0.4], [0.4, 0.26]),
      [0.8, 0.9],
      { pitch: -0.22, stretch: 0.05 },
    ],
  ),
  // Caught with both hands at full stretch, drawn up to the chest, then stepped onto.
  haul: track(
    [
      0,
      pair([0.8, 0.07], [-0.4, 0.05]),
      [0.9, 0.6],
      pair([2.3, 0.14]),
      pair(0.4),
      { pitch: 0.04, stretch: 0.05, gaze: 0.3 },
    ],
    [
      0.17,
      pair([0.62, 0.08], [-0.2, 0.06]),
      [0.85, 0.7],
      pair([2.5, 0.1]),
      pair(0.3),
      { pitch: 0.1, stretch: 0.1, fold: 0.1, gaze: 0.35 },
    ],
    [
      0.42,
      pair([1.45, 0.12], [0.02, 0.06]),
      [1.75, 0.65],
      pair([1.35, 0.2]),
      pair(0.75),
      { pitch: -0.08, stretch: 0.02, fold: -0.25, gaze: 0.2 },
    ],
    [
      0.6,
      pair([1.85, 0.12], [-0.12, 0.05]),
      [1.95, 0.35],
      pair([0.5, 0.26]),
      pair(0.5),
      { pitch: -0.26, stretch: -0.06, fold: -0.42, gaze: 0.1 },
    ],
    [
      0.82,
      pair([1.1, 0.06], [-0.42, 0.05]),
      [0.95, 0.9],
      pair([-0.4, 0.34], [0.45, 0.28]),
      [0.8, 0.85],
      { pitch: -0.27, stretch: 0.04, fold: -0.1 },
    ],
  ),
}
