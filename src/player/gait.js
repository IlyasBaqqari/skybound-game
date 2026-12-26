const { floor, max, PI } = Math

// How a pair of legs and arms move through one full stride. Everything is keyed around the
// loop, where 0 is a leg at its furthest forward, just before the foot comes down. A real
// stride is lopsided: the foot is snatched back quickly under the body, trails off behind,
// folds up, and swings through before it reaches out again.

// How much each of the four keys around `t` counts, for a curve that passes through them all
// without stopping. `at` finds the time of a key, which may lie outside the list.
function weigh(at, i, t) {
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
    s = (t - b) / (c - b),
    s2 = s * s,
    s3 = s2 * s,
    into = (s3 - 2 * s2 + s) * ((c - b) / (c - a)),
    out = (s3 - s2) * ((c - b) / (d - b))
  return [-into, 1 - 3 * s2 + 2 * s3 - out, 3 * s2 - 2 * s3 + into, out]
}

// Keys at the ends of a one-off move ease in and out.
export function weights(times, t) {
  const last = times.length - 1,
    now = Math.min(times[last], max(times[0], t))
  let i = 0
  while (i < last - 1 && now > times[i + 1]) i++
  const at = (n) =>
    n < 0 ? 2 * times[0] - times[1] : n > last ? 2 * times[last] - times[last - 1] : times[n]
  const shares = weigh(at, i, now),
    all = times.map(() => 0)
  shares.forEach((share, n) => (all[Math.min(last, max(0, i - 1 + n))] += share))
  return all
}

// A curve that joins up with itself.
function loop(...keys) {
  const count = keys.length,
    at = (n) => keys[(n + count) % count][0] + floor(n / count)
  return (u) => {
    let t = u - floor(u)
    if (t < keys[0][0]) t += 1
    let i = 0
    while (i < count - 1 && t > keys[i + 1][0]) i++
    const shares = weigh(at, i, t)
    return keys[0]
      .slice(1)
      .map((_, n) =>
        shares.reduce((sum, share, j) => sum + share * keys[(i - 1 + j + count) % count][n + 1], 0),
      )
  }
}

// Each leg row is the time, the thigh, the knee, and how the sole tips. From 0.12 to 0.34 the
// foot is planted, and those rows keep it there under a hip that dips and rises smoothly.
// Each arm row is the time, the swing, the lift away from the body, how far the hand crosses
// in front, and the elbow. `lean` tips the whole body and `hips` is its height, bounce and
// how far it leaves the ground between steps. `give` is how much it squashes and stretches.
export const gaits = {
  stroll: {
    leg: loop(
      [0, 0.48, 0.16, 0.2],
      [0.08, 0.4, 0.16, 0.08],
      [0.3, 0.06, 0.14, 0],
      [0.52, -0.28, 0.2, -0.18],
      [0.62, -0.3, 0.5, -0.6],
      [0.76, 0.1, 0.95, -0.4],
      [0.9, 0.46, 0.55, 0.08],
    ),
    arm: loop(
      [0, 0.34, 0.09, 0.22, 0.5],
      [0.25, 0, 0.1, 0.08, 0.24],
      [0.5, -0.36, 0.13, 0, 0.2],
      [0.76, 0.02, 0.1, 0.12, 0.38],
    ),
    lean: 0.05,
    hips: [0, 0.01, 0],
    give: 0.006,
  },
  jog: {
    leg: loop(
      [0, 1, 0.6, 0.22],
      [0.12, 0.7, 0.25, 0.1],
      [0.175, 0.46, 0.36, 0],
      [0.23, 0.2, 0.52, -0.03],
      [0.285, -0.18, 0.3, -0.25],
      [0.34, -0.52, 0.25, -0.75],
      [0.43, -0.74, 0.62, -1.3],
      [0.55, -0.42, 1.4, -1.6],
      [0.68, 0.36, 1.75, -1],
      [0.8, 0.94, 1.4, -0.25],
      [0.9, 1.16, 0.98, 0.12],
    ),
    arm: loop(
      [0, 0.92, 0.12, 0.5, 1.35],
      [0.18, 0.42, 0.13, 0.3, 1.05],
      [0.34, -0.46, 0.22, 0.04, 0.56],
      [0.5, -1.14, 0.36, -0.08, 0.64],
      [0.66, -0.62, 0.24, 0.08, 1.1],
      [0.84, 0.48, 0.14, 0.38, 1.3],
    ),
    lean: 0.1,
    hips: [0.02, 0.03, 0.05],
    give: 0.014,
  },
  sprint: {
    leg: loop(
      [0, 1.5, 0.78, 0.24],
      [0.12, 0.9, 0.25, 0.06],
      [0.175, 0.7, 0.6, 0],
      [0.23, 0.38, 0.78, -0.08],
      [0.285, -0.08, 0.42, -0.4],
      [0.34, -0.52, 0.2, -0.95],
      [0.43, -0.88, 0.55, -1.6],
      [0.55, -0.48, 1.62, -1.95],
      [0.68, 0.62, 2.1, -1.2],
      [0.8, 1.42, 1.75, -0.35],
      [0.9, 1.72, 1.25, 0.1],
    ),
    arm: loop(
      [0, 1.3, 0.12, 0.52, 1.45],
      [0.18, 0.72, 0.13, 0.3, 1.1],
      [0.34, -0.36, 0.24, 0.02, 0.58],
      [0.5, -1.24, 0.42, -0.12, 0.68],
      [0.66, -0.55, 0.26, 0.08, 1.22],
      [0.84, 0.78, 0.15, 0.4, 1.42],
    ),
    lean: 0.2,
    hips: [0.03, 0.04, 0.07],
    give: 0.017,
  },
}

// Where leg or arm `k` is in its stride. Arms go with the opposite leg.
export const beat = (phase, k) => phase / (2 * PI) - k / 4

// The phase that has leg `k` just meeting the ground.
export const footfall = (k) => (0.11 + k / 4) * 2 * PI

// The hips are lowest as the weight passes over a foot and highest between steps. `air` is
// the arc from one foot to the other, and `give` how the body squashes and stretches.
export function bounce(phase) {
  const half = beat(phase, 1) * 2,
    step = half - floor(half),
    off = (step < 0.5 ? step + 1 : step) - 0.65
  return {
    wave: -Math.cos(2 * PI * (step - 0.44)),
    // Squashed just after the foot takes the weight, stretched as it pushes off.
    give: -Math.cos(2 * PI * (step - 0.36)) - 0.25 * Math.cos(4 * PI * (step - 0.36)),
    air: off > 0 && off < 0.6 ? Math.sin((PI * off) / 0.6) ** 1.6 : 0,
  }
}
