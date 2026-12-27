import * as T from 'three'
import { idlePose } from './idles.js'
import { travels } from './travel-pose.js'
import { suitOpening } from './suit-opening.js'
import { gaits, beat, bounce, weights } from './gait.js'

const { lerp, smoothstep } = T.MathUtils
const { sin, cos, abs, max, min, PI } = Math

// How the runner holds themselves in every kind of movement. Each pose sets the body, legs
// and arms. `pose` carries the rest for motion.js: how far each knee and elbow folds, and
// how the figure twists. Pairs are listed left then right.
export function createPoses({ body, limbs, pose }) {
  // Angles forward are positive. `z` lifts a limb away from the body.
  function hold(
    kind,
    {
      legs,
      arms,
      knees = null,
      elbows = null,
      twist = 0,
      coil = 0,
      fold = 0,
      stretch = 0,
      gaze = 0,
      soles = null,
      hips = 0,
      give = 0,
      look = 0,
      sway = 0,
      brisk = 0,
    },
  ) {
    limbs.forEach(({ leg, arm, k }, i) => {
      const [lx, lz = 0.05, ly = 0] = legs[i],
        [ax, az = 0.15, ay = 0] = arms[i]
      leg.rotation.set(lx, k * ly, k * lz)
      arm.rotation.set(ax, k * ay, k * az)
    })
    Object.assign(pose, { kind, knees, elbows, twist, coil, fold, stretch, gaze })
    Object.assign(pose, { soles, hips, give, look, sway, brisk, grips: null })
  }
  // Add up several poses, each counting for its share.
  const sum = (poses, shares) =>
    Object.fromEntries(
      Object.keys(poses[0]).map((name) => {
        const add = (read) => poses.reduce((all, one, i) => all + shares[i] * read(one[name]), 0)
        const first = poses[0][name]
        if (!Array.isArray(first)) return [name, add((v) => v)]
        return [
          name,
          first.map((v, i) =>
            Array.isArray(v) ? [0, 1, 2].map((j) => add((p) => p[i][j] ?? 0)) : add((p) => p[i]),
          ),
        ]
      }),
    )
  // Pass through a list of poses in one movement, without stopping at any of them.
  const flow = ({ times, poses }, t) => sum(poses, weights(times, t))
  const blend = (a, b, t) =>
    Object.fromEntries(
      Object.keys(a).map((name) => [
        name,
        Array.isArray(a[name])
          ? a[name].map((v, i) =>
              Array.isArray(v)
                ? [0, 1, 2].map((j) => lerp(v[j] ?? 0, b[name][i][j] ?? 0, t))
                : lerp(v, b[name][i], t),
            )
          : lerp(a[name], b[name], t),
      ]),
    )

  // Steps lengthen with speed, so a sprint covers more ground without a blur of feet.
  const cadence = (speed) => min(25, speed * lerp(1.65, 1.04, smoothstep(speed, 3, 15)))

  // One leg or arm at its place in the stride, between the gaits either side of its speed.
  function limb(part, at, run, sprint) {
    const slow = run < 1 ? gaits.stroll[part](at) : null,
      mid = sprint < 1 ? gaits.jog[part](at) : null,
      fast = sprint > 0 ? gaits.sprint[part](at) : null
    return (slow ?? mid ?? fast).map((v, i) =>
      lerp(lerp(v, mid ? mid[i] : v, run), fast ? fast[i] : 0, sprint),
    )
  }
  const between = (read, run, sprint) =>
    lerp(lerp(read(gaits.stroll), read(gaits.jog), run), read(gaits.sprint), sprint)

  // From a stroll, to a run with pumping arms, to a flat-out sprint.
  function stride(phase, speed) {
    const go = smoothstep(speed, 0, 3),
      run = smoothstep(speed, 2.5, 8),
      sprint = smoothstep(speed, 10, 15),
      sides = [-1, 1]
    // Limbs have weight and take a moment to follow, so they're asked a little early.
    const late = cadence(speed) / (2 * PI),
      legs = sides.map((k) => limb('leg', beat(phase, k) + 0.024 * late, run, sprint)),
      arms = sides.map((k) => limb('arm', beat(phase, -k) + 0.034 * late, run, sprint)),
      { wave, air, give } = bounce(phase)
    body.position.y = 0
    body.rotation.x -= go * between((gait) => gait.lean, run, sprint)
    hold('ground', {
      legs: legs.map(([thigh]) => [go * thigh, 0.03]),
      knees: legs.map(([, knee]) => lerp(0.1, knee, go)),
      soles: legs.map(([, , sole]) => go * sole),
      arms: arms.map(([swing, out, cross]) => [go * swing, lerp(0.08, out, go), go * cross]),
      elbows: arms.map(([, , , elbow]) => lerp(0.22, elbow, go)),
      give: go * give * between((gait) => gait.give, run, sprint),
      // The chest dips a touch as each foot takes the weight.
      fold: 0.028 * go * run * wave,
      hips:
        go * between(({ hips: [base, sway, hop] }) => base + sway * wave + hop * air, run, sprint),
    })
  }

  // Standing still for a while brings out the outfit's own habit. Moving off fades it away.
  let habit = null,
    shown = 0
  function rest(seconds, dt) {
    const next = idlePose(pose.habit, seconds, flow)
    if (next) {
      habit = next
      // The feet stay where they are while the hips lean over them.
      habit.legs = habit.legs.map(([x, z, y], i) => [x, z - ((i ? 1 : -1) * habit.sway) / 0.7, y])
    }
    shown = next ? 1 : max(0, shown - dt * 3)
    if (shown) cover('ground', habit, smoothstep(shown, 0, 1))
  }

  // Reacting to a portal as it charges, from 0 to 1. Stepping off lets it go.
  let lured = 0,
    lure = 0
  function beckon(charge, dt) {
    if (charge) lured = charge
    lure = charge ? min(1, lure + dt * 5) : max(0, lure - dt * 4)
    if (lure) cover('ground', flow(travels.wait, lured), smoothstep(lure, 0, 1))
  }

  // Being taken by a portal, `out` or `in`, so many seconds after it starts.
  function travel(way, seconds) {
    lure = 0
    hold('ground', flow(travels[way], seconds))
  }

  // Drops a habit at once. What comes next eases in by itself.
  function stir() {
    shown = 0
  }

  const mirror = (lead, [near, far]) => (lead < 0 ? [near, far] : [far, near])

  // Jumps are lists of poses to pass through, from take-off at 0 to landing at 1. Pairs are
  // the leading side then the trailing one. The leading leg is the one that was coming
  // forward, and it's also the one that lands, so its arm goes back as the other goes ahead.
  const still = { twist: 0, fold: 0, stretch: 0, gaze: 0, pitch: 0 }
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
  const jumps = {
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
  }
  // Bursting up out of water: arms thrown high and legs streaming, then a tuck to land.
  jumps.breach = track(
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
  )
  // Still going down long after the jump: arms riding high and legs trailing.
  const drop = {
    ...still,
    legs: pair([0.4, 0.09], [-0.12, 0.1]),
    knees: [0.62, 0.8],
    arms: pair([-0.12, 1.3], [0.04, 1.22]),
    elbows: [0.42, 0.5],
    pitch: -0.06,
  }

  // `t` runs from 0 at take-off to 1 where a level jump would land, and `up` from 1 rising
  // to 0 falling. `power` is how big the jump is, from a hop to a flying leap, and `running`
  // is 0 for one made from standing.
  function jump({ kind, lead, up, t, time, span = 0, power = 0, running = 1 }) {
    const launch = {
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
    let now
    if (kind === 'float') {
      // Light gravity: a slow walk on air with the arms out like wings.
      const wave = time * 4.2,
        side = [1, -1]
      const float = {
        ...still,
        legs: side.map((k) => [0.25 + 0.62 * cos(wave) * k, 0.12]),
        arms: side.map((k) => [0.3 * sin(wave * 0.7 + k) - 0.1, 1.24 + 0.24 * sin(wave + 0.5 * k)]),
        knees: side.map((k) => 0.62 - 0.42 * sin(wave - 0.4) * k),
        elbows: side.map((k) => 0.32 + 0.14 * sin(wave - 0.9 + 0.5 * k)),
      }
      now = blend(
        flow(jumps.bound, t),
        float,
        smoothstep(t, 0.06, 0.34) * (1 - smoothstep(t, 0.74, 1)),
      )
    } else if (kind === 'launch') {
      // `up` holds at 1 until the speed is nearly spent, then falls through the crest.
      const shot = smoothstep(up, 0.72, 0.98)
      now = blend(launch.crest, launch.shot, shot)
      now = blend(now, drop, 1 - smoothstep(up, 0.08, 0.5))
      now.stretch = 0.17 * shot - 0.07 * sin(PI * smoothstep(up, 0.35, 0.8)) * (1 - shot)
      now.gaze = 0.5 * shot
    } else {
      if (kind === 'breach') now = flow(jumps.breach, t)
      else if (kind === 'kick') now = flow(jumps.kick, t)
      else if (kind === 'leap')
        now = blend(flow(jumps.hop, t), flow(jumps.leap, t), lerp(0.55, 1, power))
      else {
        now =
          power < 0.5
            ? blend(flow(jumps.hop, t), flow(jumps.bound, t), power * 2)
            : blend(flow(jumps.bound, t), flow(jumps.soar, t), power * 2 - 1)
        if (running < 1) now = blend(flow(jumps.spring, t), now, running)
      }
      now = blend(now, drop, smoothstep(time - span, 0.06, 0.42))
    }
    // Nothing ever holds quite still in moving air.
    const airy = kind === 'launch' ? 1 - smoothstep(up, 0.6, 0.9) : 1
    now.arms = now.arms.map(([x, z, y], i) => [
      x + 0.06 * airy * sin(time * 5.2 + i * 1.9),
      z + 0.06 * airy * sin(time * 6.1 + i * 1.3),
      y,
    ])
    for (const name of ['legs', 'arms', 'knees', 'elbows']) now[name] = mirror(lead, now[name])
    now.twist *= lead
    body.rotation.x += now.pitch
    hold('air', now)
  }

  // Turn the body about its waist, `back` metres behind where the feet are.
  function tip(angle, back = 0) {
    body.rotation.x = angle
    body.position.set(0, 0.95 * (1 - cos(angle)), back - 0.95 * sin(angle))
  }

  // Each power winds up in its own way. `f` is how full the charge is, and `jolt` runs from
  // 1 to 0 after each stage arrives.
  function charge(kind, f, time, jolt = 0) {
    const shake = 0.045 * f * f * sin(time * 58),
      grow = smoothstep(f, 0, 0.35)
    if (kind === 'dash') {
      // Braced low and leaning away from the target, with both hands drawn back to one hip
      // round the gathering light. Nothing points forward until it's let go.
      const wound = 0.6 * grow + 0.4 * f,
        aim = body.rotation.x
      tip(aim * 0.5 + 0.26 * wound + 0.1 * jolt + shake * 0.25, 0.26 * wound + 0.16 * jolt)
      body.position.x = shake * 0.3
      body.position.y += 0.03 * sin(time * 5) * grow - 0.1 * wound
      hold('charge', {
        legs: [
          [0.2 + 0.92 * wound, 0.08 + 0.12 * wound],
          [-0.05 - 0.38 * wound, 0.1 + 0.3 * wound, 0.3 * wound],
        ],
        knees: [0.2 + 1.25 * wound, 0.2 + 1.2 * wound],
        arms: [
          [0.2 + 0.42 * wound + shake, 0.1 - 0.62 * wound, 0.2 * wound],
          [-0.2 - 0.72 * wound + shake, 0.2 + 0.12 * wound, -0.2 * wound],
        ],
        elbows: [0.5 + 1.05 * wound, 0.4 + 0.95 * wound],
        coil: 0.78 * wound,
        fold: -0.1 * wound,
        stretch: -0.1 * wound - 0.09 * jolt,
      })
    } else if (kind === 'surf') {
      // Running on the spot, leaning in and winding up faster and faster.
      const step = time * (15 + 9 * f)
      body.rotation.x -= 0.1 + 0.2 * f
      hold('charge', {
        legs: [-1, 1].map((k) => [0.35 + 1.15 * sin(step) * k, 0.06]),
        arms: [-1, 1].map((k) => [-0.1 - (0.75 + 0.35 * f) * sin(step) * k, 0.3]),
        knees: [-1, 1].map((k) => 1.05 + 0.75 * cos(step) * k),
        elbows: [1.35, 1.35],
      })
    } else {
      // Coiled in a lunge with the arms swept back, sinking lower as the power builds.
      const lean = 0.3 + 0.16 * f,
        low = 0.55 + 0.45 * f
      body.rotation.x -= lean * grow
      const front = lerp(0.35, 1.28, low) * grow,
        back = lerp(0.1, -0.12, low) * grow
      hold('charge', {
        legs: [
          [front + lean, 0.12],
          [back + lean, 0.14],
        ],
        knees: [1.62 * low * grow + 0.1, 1.42 * low * grow + 0.1],
        arms: [
          [-0.65 - 0.5 * f + shake, 0.42],
          [-0.65 - 0.5 * f - shake, 0.42],
        ],
        elbows: [0.5 - 0.2 * f, 0.5 - 0.2 * f],
      })
      // The hips come down by however much the front leg has folded.
      const reach = 0.3 * cos(front) + 0.23 * cos(front - 1.62 * low * grow)
      body.position.y = 0.17 + reach - 0.7 * cos(lean * grow)
    }
  }

  // Arms let go in a gale, streaming behind like ribbons. One wave starts at the shoulder
  // and reaches the elbow and then the hand a beat later. `gale` is the wave's own clock,
  // and `up` lifts the arms on a fall and presses them down on a rise.
  function ribbons(gale, up = 0, wild = 1) {
    const sides = [-1, 1].map((k) => gale + (k > 0 ? 2.2 : 0))
    return {
      arms: sides.map((w) => [
        -1.36 - 0.36 * up + 0.4 * wild * sin(w),
        0.3 + 0.2 * abs(up) + 0.17 * wild * sin(w * 0.5 + 0.8),
        -0.12 + 0.12 * wild * sin(w * 0.5),
      ]),
      elbows: sides.map((w) => 0.2 + 0.62 * wild * sin(w - 1.35)),
    }
  }

  // A flat-out sprint into a gale of their own making. The body drives forward on a blur
  // of legs while the head and arms are dragged back by the speed.
  function superRun(phase, lean = 0, gale = 0) {
    const swing = sin(phase),
      steps = [-1, 1].map((k) => gaits.sprint.leg(beat(phase, k)))
    body.position.y = 0.075 * abs(swing)
    // On a steep hill they straighten up, so it's clear that they're standing on it.
    body.rotation.x =
      lean - lerp(0.42, 0.22, smoothstep(abs(lean), 0.2, 0.9)) + 0.02 * sin(gale * 0.5)
    hold('surf', {
      // The sprint's own stride, opened out further.
      legs: steps.map(([thigh]) => [0.06 + 1.22 * thigh, 0.05]),
      knees: steps.map(([, knee]) => knee),
      soles: steps.map(([, , sole]) => sole),
      ...ribbons(gale),
    })
  }

  // Jumping out of a Super Run is one enormous stride. They snap off the ground into a wide
  // split, hang there for a moment, then scissor through and reach for the ground at a run.
  // `phase` is the run's own, so the landing step follows straight on. `amount` eases it in
  // and out of the run and `t` goes from 0 at take-off to 1 landing.
  function superLeap(phase, t, amount, lean = 0, gale = 0) {
    superRun(phase, lean, gale)
    const swing = sin(phase),
      between = cos(phase) ** 2,
      snap = 1 - smoothstep(t, 0, 0.3),
      late = smoothstep(t, 0.6, 1),
      // Loose arms trail against whichever way they're going.
      wind = ribbons(gale, lerp(-0.75, 1, smoothstep(t, 0.12, 0.85)), 0.85)
    const legs = [-1, 1].map((k) => [0.26 + (1.5 - 0.42 * late) * swing * k, 0.08]),
      knees = [-1, 1].map(
        // The front knee drives up bent and the back leg kicks out long behind it.
        (k) => 0.18 + 1.5 * between + max(0, swing * k) * lerp(1.35, 0.3, smoothstep(t, 0.1, 0.9)),
      )
    const mix = (now, [x, z, y = 0], k) =>
      now.set(lerp(now.x, x, amount), lerp(now.y, k * y, amount), lerp(now.z, k * z, amount))
    limbs.forEach(({ leg, arm, k }, i) => {
      mix(leg.rotation, legs[i], k)
      mix(arm.rotation, wind.arms[i], k)
      pose.knees[i] = lerp(pose.knees[i], knees[i], amount)
      pose.elbows[i] = lerp(pose.elbows[i], wind.elbows[i], amount)
    })
    body.position.y *= 1 - amount
    // They're thrown up chest first, arc over the top and dive back into the run.
    body.rotation.x += amount * (0.34 * sin(PI * min(1, t * 1.7)) ** 2 * (1 - late) - 0.3 * late)
    pose.stretch = amount * (0.16 * snap + 0.05 * late)
    pose.gaze = amount * 0.14 * snap
  }

  // Lay a pose over the one already set, from not at all at 0 to completely at 1.
  function cover(kind, over, amount) {
    const under = {
      legs: limbs.map(({ leg, k }) => [leg.rotation.x, k * leg.rotation.z, k * leg.rotation.y]),
      arms: limbs.map(({ arm, k }) => [arm.rotation.x, k * arm.rotation.z, k * arm.rotation.y]),
    }
    for (const name in over)
      under[name] ??= pose[name] ?? (Array.isArray(over[name]) ? over[name].map(() => 0) : 0)
    hold(kind, { ...pose, ...blend(over, under, 1 - amount) })
  }
  // Sprinting along a wall. The feet are on it and the body leans out over the drop, with
  // one hand skimming the bricks and the other out for balance. `side` is 1 when the wall
  // is on the right. `lean` tips the body, `amount` fades the whole pose in and out, and
  // `plant` is the knees giving as the first foot takes the weight.
  function wallRun({ phase, side, lean, amount, plant }) {
    const swing = sin(phase),
      on = side > 0 ? 1 : 0,
      steps = [-1, 1].map((k) => gaits.sprint.leg(beat(phase, k)))
    body.position.y += (0.09 * abs(swing) ** 1.4 - 0.05 * plant) * amount
    body.position.x += 0.16 * lean
    body.rotation.x -= (0.2 - 0.06 * plant) * amount
    body.rotation.z += 0.52 * lean + 0.03 * swing * side * amount
    const pair = (wall, free) => (on ? [free, wall] : [wall, free])
    cover(
      'air',
      {
        legs: steps.map(([thigh], i) => [
          thigh + 0.14 * plant,
          0.05 + 0.16 * side * (i ? 1 : -1),
          0,
        ]),
        knees: steps.map(([, knee]) => knee + 0.26 * plant),
        arms: pair(
          [0.75 + 0.22 * sin(phase - 0.4) + 0.2 * plant, 0.72 + 0.1 * plant, 0],
          [0.15 + 0.75 * swing * side, 1.22 + 0.12 * sin(phase * 2), 0],
        ),
        elbows: pair(0.35 + 0.2 * plant, 0.45),
        twist: 0.14 * side,
        // Taken by the quick give of a footfall, as the landing spring is too slow for this.
        give: -0.05 * plant,
        brisk: 1,
      },
      amount,
    )
  }

  // Swimming. `stroke` runs from treading water at 0 to a front crawl at 1, and `under` is
  // how far they've plunged below the surface. `rising` turns a sink into a push back up.
  const tread = { legs: [], knees: [], arms: [], elbows: [] },
    crawl = new T.Quaternion(),
    angle = new T.Euler()
  function swim({ phase, stroke, under, tilt, rising, fast }) {
    const sides = [-1, 1],
      calm = 1 - under
    // Legs circle one after the other, and the hands scull out and in on the water.
    sides.forEach((k, i) => {
      const turn = phase + (k > 0 ? PI : 0),
        scull = phase * 0.8 + 0.4 * k
      tread.legs[i] = [0.55 + 0.32 * sin(turn), 0.26 + 0.12 * cos(turn), 0.15].map((v, j) =>
        lerp(v, [0.04, 0.05, 0][j], fast),
      )
      tread.knees[i] = lerp(0.95 + 0.5 * cos(turn - 0.3), 0.2, fast)
      tread.arms[i] = [0.62 + 0.2 * cos(scull), 0.72 + 0.34 * sin(scull), 0.35 * cos(scull)]
      tread.elbows[i] = 0.6 + 0.26 * sin(scull - 0.9)
      // Going under, the arms float up. On the spot they then sweep down to drive for the
      // surface, and on the move they stay ahead for a glide into the first stroke.
      const kick = phase * 3 + (k > 0 ? PI : 0),
        sunk = {
          leg: [lerp(0.05 + 0.08 * k, 0.3 * sin(kick), rising), 0.05],
          knee: lerp(0.16, 0.34 + 0.24 * cos(kick), rising),
          arm: [
            lerp(lerp(1.5, 0.12, rising), 1.6 + 0.8 * rising, fast),
            lerp(lerp(0.95, 0.42, rising), 0.75 - 0.4 * rising, fast),
          ],
          elbow: lerp(0.35, 0.2, rising),
        }
      tread.legs[i] = tread.legs[i].map((v, j) => lerp(v, sunk.leg[j] ?? 0, under))
      tread.arms[i] = tread.arms[i].map((v, j) => lerp(v, sunk.arm[j] ?? 0, under))
      tread.knees[i] = lerp(tread.knees[i], sunk.knee, under)
      tread.elbows[i] = lerp(tread.elbows[i], sunk.elbow, under)
    })
    const go = stroke * calm,
      reach = phase + 0.3 * sin(phase)
    hold('swim', {
      ...tread,
      soles: [lerp(-0.2, -0.75, max(stroke, under)), lerp(-0.2, -0.75, max(stroke, under))],
      // The body rolls towards whichever arm is reaching ahead, and lengthens with it.
      twist: -0.34 * cos(phase) * go,
      stretch: 0.03 * cos(2 * phase) * go + 0.06 * under + 0.012 * sin(phase * 2) * (1 - go) * calm,
      gaze: 0.12 * go,
      fold: 0.06 * go,
    })
    limbs.forEach(({ leg, arm, k }, i) => {
      // One arm pulls back beneath the body while the other comes over, out of the water.
      const at = reach + (k > 0 ? PI : 0),
        pull = max(0, sin(at)),
        over = max(0, -sin(at)),
        kick = phase * 3 + (k > 0 ? PI : 0)
      arm.quaternion.slerp(
        crawl.setFromEuler(angle.set(2.75 - at, 0, k * (0.26 + 0.5 * over + 0.06 * pull))),
        go,
      )
      leg.quaternion.slerp(crawl.setFromEuler(angle.set(0.02 + 0.3 * sin(kick), 0, k * 0.05)), go)
      pose.elbows[i] = lerp(pose.elbows[i], 0.16 + 0.55 * pull + 0.5 * over, go)
      pose.knees[i] = lerp(pose.knees[i], 0.3 + 0.24 * cos(kick), go)
    })
    // Turn about the waist, held just under the surface when flat and lower when upright.
    const bob = (0.035 * sin(phase * 0.8) * (1 - go) + 0.03 * cos(2 * phase) * go) * calm,
      waist = 0.9 + lerp(-0.27, -0.08, go) * calm + bob
    body.rotation.set(tilt, 0, 0)
    body.position.set(0, waist - 0.9 * cos(tilt), -0.9 * sin(tilt))
  }

  const climbs = {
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

  // Up onto a ledge. A low one is a big step with a hand down for balance. A high one is
  // caught with both hands, pulled up to the chest, then stepped onto. Either way the front
  // foot plants on top and the run carries on from it. `grip` finds where each hand goes.
  function climb(t, high, lead, grip) {
    const now = blend(flow(climbs.vault, t), flow(climbs.haul, t), high)
    for (const name of ['legs', 'arms', 'knees', 'elbows']) now[name] = mirror(lead, now[name])
    hold('climb', now)
    body.position.set(0, 0, 0)
    body.rotation.x = now.pitch
    body.rotation.z = -lead * 0.13 * (1 - high) * sin(PI * min(1, t * 1.5)) ** 2
    const grasp = smoothstep(t, 0, 0.2) * (1 - smoothstep(t, 0.42, 0.7))
    pose.grips = limbs.map(({ k }) => ({ ...grip(k), hold: k === -lead ? grasp : grasp * high }))
  }

  // A long drop: rocking on their front, arms windmilling and legs pedalling for ground
  // that isn't there. `amount` eases it in over whatever pose came before.
  function flail(amount, t) {
    const all = smoothstep(amount, 0.25, 1)
    body.rotation.x = lerp(body.rotation.x, -0.5 + 0.2 * sin(t * 4.7), amount)
    body.rotation.z += (0.24 * sin(t * 5.9) + 0.06 * sin(t * 13)) * amount
    limbs.forEach(({ leg, arm, k }, i) => {
      const turn = t * 11.5 + k * 1.25,
        kick = t * 13.5
      arm.rotation.set(
        lerp(arm.rotation.x, 1.15 + 1.85 * sin(turn), amount),
        0,
        lerp(arm.rotation.z, k * (1.05 + 0.62 * cos(turn)), amount),
      )
      leg.rotation.set(
        lerp(leg.rotation.x, 0.3 + 1.05 * k * sin(kick), amount),
        0,
        lerp(leg.rotation.z, k * (0.16 + 0.1 * cos(kick)), amount),
      )
      if (pose.knees) pose.knees[i] = lerp(pose.knees[i], 0.95 + 0.75 * k * cos(kick), amount)
      if (pose.elbows) pose.elbows[i] = lerp(pose.elbows[i], 0.35 + 0.3 * sin(turn * 2), amount)
    })
    pose.twist *= 1 - all
  }

  // Let go like a slingshot. The body snaps out flat and long behind one fist, then draws
  // its legs in for the landing. `time` is how long ago it left and `left` how long remains.
  function dash(climb, time, left) {
    const snap = smoothstep(time, 0, 0.07),
      gather = 1 - smoothstep(left, 0, 0.13),
      buzz = 0.04 * sin(time * 62) * (1 - gather)
    tip(climb - lerp(0.1, 1.4, snap) + 0.55 * gather + 0.02 * sin(time * 47), 0.3 * (1 - snap))
    hold('dash', {
      legs: [
        [-0.16 + buzz + 0.75 * gather, 0.05],
        [0.02 - buzz + 0.3 * gather + 0.24 * smoothstep(time, 0.1, 0.3), 0.06],
      ],
      knees: [0.06 + 0.8 * gather, 0.08 + 0.72 * smoothstep(time, 0.1, 0.3)],
      arms: [
        [2.95 - 1.2 * gather, 0.02],
        [-0.42 + buzz + 0.4 * gather, 0.26],
      ],
      elbows: [0.03 + 0.5 * gather, 0.12 + 0.4 * gather],
      coil: 0.34 * (1 - gather),
      stretch: 0.13 + 0.3 * Math.exp(-time * 6) - 0.2 * gather,
    })
  }

  // Flying flat in the wingsuit. `push` below zero sweeps the arms back and draws the legs
  // together into a dart. Above zero it throws everything wide to catch the air. `lead` is
  // how far the shoulders are ahead of a turn that the rest of the body is still following.
  function wingsuit(open, { roll, lead, push, time }) {
    const { reach, whip, kick, snap, twang } = suitOpening(open),
      dive = max(0, -push),
      slow = max(0, push),
      // Wide open, the cloth catches slow heavy gusts. A dart only trembles.
      air =
        (0.02 + 0.016 * slow - 0.012 * dive) * sin(time * 5.3) +
        0.012 * sin(time * 11.9) +
        0.007 * dive * sin(time * 27)
    hold('fly', {
      // The feet steer: they swing out late, then curve in with the turn.
      legs: [-1, 1].map((k) => [
        0.05 +
          0.5 * reach -
          0.28 * kick +
          0.05 * slow -
          0.03 * dive -
          0.1 * k * roll +
          0.025 * (1 - 0.7 * dive) * sin(time * 3.1 + k * 1.3),
        lerp(0.1, 0.5 - 0.31 * dive + 0.13 * slow, snap) +
          0.2 * twang +
          k * (0.1 * roll - 0.22 * lead),
      ]),
      // In a turn the low arm draws in and back, and the high one reaches over the top.
      arms: [-1, 1].map((k) => [
        -0.1 - 0.75 * reach + 0.3 * twang - 0.24 * dive + 0.2 * slow - 0.2 * roll * k + air * 0.6,
        lerp(0.3 - 0.12 * reach, wingArms - 0.93 * dive + 0.17 * slow, whip) +
          0.22 * twang +
          air * k -
          (0.2 - 0.08 * dive) * roll * k,
      ]),
      knees: [-1, 1].map(
        (k) =>
          0.07 +
          0.7 * reach +
          1.15 * kick +
          0.2 * slow -
          0.03 * dive +
          0.24 * max(0, k * roll) +
          0.03 * (1 - dive) * sin(time * 2.3 + k),
      ),
      elbows: [-1, 1].map(
        (k) => 0.05 + 1.05 * reach + 0.14 * slow + 0.05 * dive + 0.12 * max(0, k * roll),
      ),
      // Heels hold the corners of the cloth out behind.
      soles: [-0.4 - 0.4 * dive + 0.12 * slow, -0.4 - 0.4 * dive + 0.12 * slow],
      // The chest opens to the wind to slow down, and turns ahead of the hips.
      fold: 0.13 * slow - 0.03 * dive + 0.3 * reach - 0.16 * twang,
      coil: -0.34 * lead,
      // Gathered up small, then pulled long as it goes tight.
      stretch: 0.035 * dive - 0.015 * slow - 0.2 * reach - 0.08 * kick + 0.24 * twang,
      gaze: -0.06 * slow,
      // The eyes stay level with the horizon.
      look: -0.42 * roll + 0.2 * lead,
    })
  }

  // Hanging in a harness with a handle in each hand. A pull brings one hand down past the
  // chin, and both come down to the hips to slow for the ground.
  function canopy(pulls, { roll, flare, push, time, still, hung }) {
    const drift = still ? 0 : 1
    const legs = [-1, 1].map((k, i) => {
      const loose = drift * 0.05 * sin(time * 1.55 + i * 1.9),
        ahead = k < 0 ? 0.62 : 0.3
      return [
        lerp(0.2 + 0.07 * k + 0.12 * push + loose, ahead, flare),
        lerp(0.09 + 0.14 * max(0, k * roll), 0.08, flare),
      ]
    })
    hold('fly', {
      legs,
      knees: [-1, 1].map((k, i) =>
        lerp(0.42 - 0.13 * k + drift * 0.07 * sin(time * 1.55 + i * 1.9 - 0.8), 0.34, flare),
      ),
      soles: [lerp(-0.3, 0.12, flare), lerp(-0.42, 0, flare)],
      arms: [-1, 1].map((k, i) => {
        const pull = pulls[i],
          other = pulls[1 - i] * (1 - pull)
        return [
          lerp(lerp(2.28 + 0.1 * other, 1.02, pull), 0.55, flare * pull) +
            drift * 0.025 * sin(time * 1.9 + i * 2),
          lerp(0.56, 0.34, pull),
        ].map((v, j) => lerp(j ? wingArms : 0.1, v, smoothstep(hung, 0, 0.6)))
      }),
      elbows: pulls.map((pull) => lerp(lerp(0.62, 1.42, pull), 0.95, flare * pull)),
      gaze: -0.08 - 0.2 * flare,
    })
  }

  return {
    cadence,
    stride,
    jump,
    charge,
    superRun,
    superLeap,
    wallRun,
    rest,
    beckon,
    travel,
    stir,
    climb,
    swim,
    flail,
    dash,
    wingsuit,
    canopy,
  }
}

// How far the arms lift to hold the wingsuit open.
export const wingArms = 1.4
