import * as T from 'three'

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
    },
  ) {
    limbs.forEach(({ leg, arm, k }, i) => {
      const [lx, lz = 0.05, ly = 0] = legs[i],
        [ax, az = 0.15, ay = 0] = arms[i]
      leg.rotation.set(lx, k * ly, k * lz)
      arm.rotation.set(ax, k * ay, k * az)
    })
    Object.assign(pose, { kind, knees, elbows, twist, coil, fold, stretch, gaze, grips: null })
  }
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
  const cadence = (speed) => min(25, speed * lerp(1.65, 1.22, smoothstep(speed, 3, 15)))

  // From a stroll, to a run with pumping arms, to a flat-out sprint.
  function stride(phase, speed) {
    const go = smoothstep(speed, 0, 4),
      run = smoothstep(speed, 4, 11),
      sprint = smoothstep(speed, 11, 15)
    const swing = sin(phase),
      side = [-1, 1]
    const reach = go * (0.4 + 0.34 * run + 0.26 * sprint)
    // The body is highest between footfalls and drops as each foot takes the weight.
    body.position.y = go * (0.02 + 0.06 * run + 0.06 * sprint) * abs(swing) ** 1.4
    body.rotation.x -= go * 0.03 + 0.09 * run + 0.17 * sprint
    // Everything stays square to the way they're going. The drive is all fore and aft.
    hold('ground', {
      // Knees lift higher in front as the pace builds, and each foot pushes off behind.
      legs: side.map((k) => [reach * swing * k + 0.16 * run + 0.16 * sprint, 0.03]),
      // Heels kick up on the way through, then the leg opens out to land.
      knees: side.map((k) => {
        const through = max(0, cos(phase + 0.4) * k)
        return (
          0.12 +
          go * (0.42 + 0.62 * run + 0.5 * sprint) * through +
          (0.1 + 0.3 * run + 0.25 * sprint) * max(0, swing * k)
        )
      }),
      // Arms swing against the legs, loose at a walk and pumping hard in a sprint.
      arms: side.map((k) => {
        const a = -sin(phase - 0.22) * k
        return [
          go * a * (0.36 + 0.4 * run + 0.34 * sprint) - 0.14 * run,
          0.07 + go * 0.05 + 0.13 * run + 0.05 * sprint,
          0.12 * run,
        ]
      }),
      elbows: side.map((k) => {
        const a = -sin(phase - 0.22) * k
        return 0.16 + go * 0.18 + 0.95 * run + 0.2 * sprint + (0.12 + 0.18 * run) * a
      }),
    })
  }

  // What each jump looks like. `up` runs from 1 rising to 0 falling, `t` from 0 to 1 over
  // the time in the air, and `lead` is the leg that was coming forward.
  const mirror = (lead, [near, far]) => (lead < 0 ? [near, far] : [far, near])
  // `power` is how big the jump is, from a hop to a flying leap, and `running` is 0 for one
  // made from standing.
  function jump({ kind, lead, up, t, time, power = 0, running = 1 }) {
    const order = (pair) => mirror(lead, pair)
    const land = {
      legs: order([
        [0.42, 0.07],
        [0.06, 0.07],
      ]),
      arms: order([
        [0.12, 0.72],
        [-0.12, 0.8],
      ]),
      knees: order([0.42, 0.3]),
      elbows: [0.35, 0.35],
      twist: 0,
    }
    const poses = {
      // A quick hop.
      hop: () => ({
        legs: order([
          [0.95, 0.05],
          [-0.55, 0.05],
        ]),
        arms: order([
          [-0.6, 0.38],
          [0.38, 0.4],
        ]),
        knees: order([1.25, 0.55]),
        elbows: [0.75, 0.75],
        twist: 0,
      }),
      // A long bound, legs split and arms out for balance.
      bound: () => ({
        legs: order([
          [1.38, 0.05],
          [-1.02, 0.08],
        ]),
        arms: order([
          [-0.85, 0.58],
          [0.55, 0.62],
        ]),
        knees: order([0.75, 0.5]),
        elbows: order([0.5, 0.35]),
        twist: 0,
      }),
      // Straight up from standing: knees drawn up a little and arms floating out.
      spring: () => ({
        legs: [
          [0.42, 0.1],
          [0.24, 0.1],
        ],
        arms: [
          [-0.18, 0.62],
          [-0.18, 0.62],
        ],
        knees: [0.8, 0.62],
        elbows: [0.45, 0.45],
        twist: 0,
      }),
      // Shoved off a wall, with the pushing leg still long behind.
      kick: () => ({
        legs: order([
          [1.2, 0.08],
          [-1, 0.1],
        ]),
        arms: order([
          [-0.75, 0.8],
          [-0.2, 0.95],
        ]),
        knees: order([1.45, 0.08]),
        elbows: [0.4, 0.4],
        twist: 0.12 * lead,
      }),
      // The biggest, at full pace: one knee driven high, arms spread wide on the air.
      soar: () => ({
        legs: order([
          [1.62, 0.06],
          [-0.78, 0.1],
        ]),
        arms: order([
          [-0.55, 1.12],
          [-0.2, 1.22],
        ]),
        knees: order([1.75, 0.95]),
        elbows: [0.3, 0.3],
        twist: 0.16 * lead,
      }),
      // A long jump off the very edge. It drives off the back foot with both arms thrown
      // behind, then hangs, then swings everything forward to reach for the landing.
      drive: () => ({
        legs: order([
          [1.35, 0.05],
          [-0.95, 0.06],
        ]),
        arms: [
          [-1.45, 0.42],
          [-1.45, 0.42],
        ],
        knees: order([1.5, 0.12]),
        elbows: [0.12, 0.12],
        twist: 0,
      }),
      hang: () => ({
        legs: order([
          [0.3, 0.09],
          [-0.55, 0.1],
        ]),
        arms: [
          [-2.1, 0.75],
          [-2.1, 0.75],
        ],
        knees: order([0.95, 1.05]),
        elbows: [0.3, 0.3],
        twist: 0,
      }),
      reach: () => ({
        legs: order([
          [1.32, 0.1],
          [1.12, 0.12],
        ]),
        arms: [
          [1.5, 0.22],
          [1.5, 0.22],
        ],
        knees: order([0.42, 0.5]),
        elbows: [0.18, 0.18],
        twist: 0,
      }),
      // Shot out of a cannon: arms pinned to the sides, legs together, toes pointed.
      launch: () => ({
        legs: [
          [-0.06, -0.03],
          [-0.02, -0.03],
        ],
        arms: [
          [-0.16, 0.02],
          [-0.16, 0.02],
        ],
        knees: [0.03, 0.03],
        elbows: [0.03, 0.03],
        twist: 0,
      }),
      // Weightless at the top: knees gather and the arms drift out.
      crest: () => ({
        legs: order([
          [0.95, 0.1],
          [0.3, 0.12],
        ]),
        arms: [
          [-0.1, 1.1],
          [-0.1, 1.1],
        ],
        knees: order([1.25, 0.95]),
        elbows: [0.5, 0.5],
        twist: 0,
      }),
    }
    // Light gravity: a slow walk on air with the arms out like wings.
    const wave = time * 4.2
    const float = {
      legs: [-1, 1].map((k) => [0.25 + 0.62 * sin(wave) * k, 0.12]),
      arms: [-1, 1].map((k) => [0.35 * sin(wave * 0.7 + k), 1.32 + 0.24 * sin(wave)]),
      knees: [-1, 1].map((k) => 0.62 + 0.42 * sin(wave - 0.9) * k),
      elbows: [0.3, 0.3],
      twist: 0,
    }
    let now
    if (kind === 'float') {
      now = blend(poses.bound(), float, smoothstep(t, 0.06, 0.26))
      now = blend(now, land, smoothstep(t, 0.84, 1))
    } else if (kind === 'leap') {
      now = blend(poses.drive(), poses.hang(), smoothstep(t, 0.18, 0.46))
      now = blend(now, poses.reach(), smoothstep(t, 0.48, 0.74))
      now = blend(now, land, smoothstep(t, 0.9, 1.06))
      // The chest leads off the edge, then folds forward over the legs.
      const fast = lerp(0.5, 1, power)
      now = blend(blend(land, poses.hop(), smoothstep(up, 0.1, 0.9)), now, fast)
      body.rotation.x += fast * (0.16 * smoothstep(t, 0.1, 0.4) - 0.42 * smoothstep(t, 0.46, 0.78))
    } else if (kind === 'launch') {
      // `up` holds at 1 until the speed is nearly spent, then falls through the crest.
      const shot = smoothstep(up, 0.72, 0.98)
      now = blend(poses.crest(), poses.launch(), shot)
      now = blend(now, land, 1 - smoothstep(up, 0.08, 0.42))
      now.stretch = 0.17 * shot - 0.07 * sin(PI * smoothstep(up, 0.35, 0.8)) * (1 - shot)
      now.gaze = 0.5 * shot
    } else {
      let shape = poses.kick()
      if (kind !== 'kick') {
        shape =
          power < 0.5
            ? blend(poses.hop(), poses.bound(), power * 2)
            : blend(poses.bound(), poses.soar(), power * 2 - 1)
        shape = blend(poses.spring(), shape, running)
      }
      now = blend(land, shape, smoothstep(up, 0.1, 0.9))
    }
    // Arms ride the air: they lift as the runner drops and never quite hold still.
    if (kind !== 'leap' && kind !== 'float')
      now.arms = now.arms.map(([x, z], i) => [
        x + 0.05 * sin(time * 5.2 + i * 1.7),
        z +
          (0.14 + 0.2 * power) * sin(PI * smoothstep(up, 0.05, 0.75)) +
          0.04 * sin(time * 6.1 + i),
      ])
    hold('air', now)
  }

  // Each power winds up in its own way. `f` is how full the charge is.
  function charge(kind, f, time) {
    const shake = 0.045 * f * f * sin(time * 58),
      grow = smoothstep(f, 0, 0.35)
    if (kind === 'dash') {
      // Sighting along one arm like an archer, with the other drawn back.
      body.rotation.x -= 0.16 * grow
      hold('charge', {
        legs: [
          [1.12, 0.06],
          [-0.72 - 0.25 * f, 0.1],
        ],
        arms: [
          [1.5, -0.02, 0.1],
          [-0.5 - 0.55 * f + shake, 0.62, -0.25],
        ],
        knees: [1.35, 0.4],
        elbows: [0.05, 1.5 + 0.35 * f],
        twist: 0,
        coil: 0.62 * grow,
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

  // A flat-out sprint into a gale of their own making. The body drives forward while the
  // head and arms are dragged back by the speed.
  function superRun(phase, lean = 0) {
    const swing = sin(phase),
      flap = phase * 0.62
    body.position.y = 0.075 * abs(swing)
    body.rotation.x = lean - 0.4 + 0.02 * sin(flap)
    hold('surf', {
      legs: [-1, 1].map((k) => [0.42 + 1.15 * swing * k, 0.05]),
      knees: [-1, 1].map((k) => 0.92 + 0.82 * cos(phase) * k),
      arms: [-1, 1].map((k) => [
        -1.12 + 0.13 * swing * k + 0.05 * sin(flap * 1.7 + k),
        0.34 + 0.07 * sin(flap + k * 1.2),
        -0.15,
      ]),
      elbows: [-1, 1].map((k) => 0.2 + 0.1 * sin(flap * 1.4 + k)),
    })
  }

  // Jumping out of a Super Run is one enormous stride. The front knee drives up, the legs
  // hang split and change over at the top, and the other foot reaches down to carry on.
  // `phase` is the run's own, slowed right down, so the landing step follows straight on.
  // `amount` eases it in and out of the run and `t` goes from 0 at take-off to 1 landing.
  function superLeap(phase, lead, t, amount, lean = 0) {
    superRun(phase, lean)
    const swing = sin(phase),
      between = cos(phase) ** 2,
      open = sin(PI * min(1, t)),
      early = 1 - smoothstep(t, 0.05, 0.5),
      late = smoothstep(t, 0.55, 1)
    const leap = {
      legs: [-1, 1].map((k) => [0.34 + (1.42 - 0.3 * late) * swing * k, 0.05 + 0.06 * open]),
      knees: [-1, 1].map(
        (k) => 0.26 + 0.95 * between + max(0, swing * k) * lerp(1.15, 0.3, smoothstep(t, 0, 0.8)),
      ),
      // The far arm punches up with the knee, then both ride the wind out wide.
      arms: [-1, 1].map((k) => [
        lerp(-0.95, k === -lead ? 0.95 : -1.3, early) - 0.15 * late,
        0.36 + 0.85 * open * (1 - 0.4 * early) + 0.04 * sin(phase * 3 + k),
        -0.15 * (1 - early),
      ]),
      elbows: [-1, 1].map((k) => lerp(0.22, k === -lead ? 0.95 : 0.3, early)),
    }
    limbs.forEach(({ leg, arm, k }, i) => {
      const mix = (now, [x, z, y = 0]) =>
        now.set(lerp(now.x, x, amount), lerp(now.y, k * y, amount), lerp(now.z, k * z, amount))
      mix(leg.rotation, leap.legs[i])
      mix(arm.rotation, leap.arms[i])
      pose.knees[i] = lerp(pose.knees[i], leap.knees[i], amount)
      pose.elbows[i] = lerp(pose.elbows[i], leap.elbows[i], amount)
    })
    body.position.y *= 1 - amount
    // The chest lifts off the ground, then tips forward again to chase the landing.
    body.rotation.x += amount * (0.3 * smoothstep(t, 0, 0.22) - 0.36 * smoothstep(t, 0.4, 0.95))
    pose.stretch = amount * (0.1 * early + 0.03 * late)
    pose.gaze = amount * 0.12 * early
  }

  // Sprinting along a wall. The feet are on it and the body leans out over the drop, with
  // one hand skimming the bricks and the other out for balance. `side` is 1 when the wall
  // is on the right, and `amount` eases the lean in and out.
  function wallRun(phase, side, amount) {
    const swing = sin(phase),
      on = side > 0 ? 1 : 0
    body.position.y = 0.09 * abs(swing) ** 1.4
    body.position.x = 0.16 * side * amount
    body.rotation.x -= 0.2
    body.rotation.z = (0.52 + 0.03 * swing) * side * amount
    const pair = (wall, free) => (on ? [free, wall] : [wall, free])
    hold('air', {
      legs: [-1, 1].map((k) => [0.32 + 1.02 * swing * k, 0.05 + 0.16 * side * k * amount]),
      knees: [-1, 1].map((k) => 0.85 + 0.75 * cos(phase) * k),
      arms: pair(
        [0.75 + 0.22 * sin(phase - 0.4), 0.72],
        [0.15 + 0.75 * swing * side, 1.22 + 0.12 * sin(phase * 2)],
      ),
      elbows: pair(0.35, 0.45),
      twist: 0.14 * side * amount,
    })
  }

  // Up onto a ledge. A low one is a big step with a hand down for balance. A high one is
  // caught with both hands, pulled up to the chest, then stepped onto. Either way the front
  // foot plants on top and the run carries on from it. `grip` finds where each hand goes.
  function climb(t, high, lead, grip) {
    const order = (pair) => mirror(lead, pair)
    const hang = {
      legs: order([
        [0.7, 0.08],
        [-0.3, 0.05],
      ]),
      knees: order([0.95, 0.75]),
      arms: [
        [2.5, 0.1],
        [2.5, 0.1],
      ],
      elbows: [0.35, 0.35],
      fold: 0.1,
      lean: 0.08,
      stretch: 0.09,
      gaze: 0.35,
    }
    const press = {
      legs: order([
        [1.95, 0.14],
        [0.05, 0.05],
      ]),
      knees: order([2, 0.3]),
      arms: [
        [0.6, 0.22],
        [0.6, 0.22],
      ],
      elbows: [0.5, 0.5],
      fold: -0.5,
      lean: -0.24,
      stretch: -0.05,
      gaze: 0.12,
    }
    const step = {
      legs: order([
        [1.5, 0.06],
        [-0.62, 0.05],
      ]),
      knees: order([1.5, 0.45]),
      arms: order([
        [-0.75, 0.24],
        [0.75, 0.2],
      ]),
      elbows: order([0.9, 0.7]),
      fold: -0.16,
      lean: -0.24,
      stretch: 0.03,
      gaze: 0,
    }
    // The hips come through over the planted foot.
    const rise = {
      ...step,
      legs: order([
        [1.05, 0.05],
        [-0.4, 0.05],
      ]),
      knees: order([0.95, 0.95]),
      lean: -0.3,
    }
    const pulled = blend(hang, press, smoothstep(t, 0.16, 0.5))
    const now = blend(
      blend(step, pulled, high),
      rise,
      smoothstep(t, lerp(0.3, 0.5, high), lerp(0.62, 0.76, high)),
    )
    hold('climb', now)
    body.position.set(0, 0, 0)
    body.rotation.x = now.lean
    body.rotation.z = -lead * 0.1 * (1 - high) * sin(PI * min(1, t * 1.4))
    const grasp = smoothstep(t, 0, 0.14) * (1 - smoothstep(t, 0.54, 0.76))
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

  // Shot from a bow: one arm out in front and everything else streaming behind.
  function dash(climb, time) {
    body.rotation.x = climb - 1.02
    const buzz = 0.05 * sin(time * 40)
    hold('dash', {
      legs: [
        [-0.12 + buzz, 0.05],
        [0.3 - buzz, 0.05],
      ],
      knees: [0.22, 0.95],
      arms: [
        [2.75, 0.02],
        [-0.55, 0.22],
      ],
      elbows: [0.04, 0.3],
      coil: 0.25,
    })
  }

  // Arms and legs hold the suit open. They dip into a turn and give a little in the air.
  function wingsuit(open, roll, time) {
    const air = 0.03 * sin(time * 7.3) + 0.02 * sin(time * 11.9)
    hold('fly', {
      legs: [-1, 1].map((k) => [0.05 + 0.02 * sin(time * 9 + k), 0.12 + 0.3 * open]),
      arms: [-1, 1].map((k) => [
        -0.1 + 0.16 * roll * k + air * 0.6,
        lerp(0.5, wingArms, open) + air * k - 0.14 * roll * k,
      ]),
      knees: [0.08, 0.08],
      elbows: [0.05, 0.05],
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
    climb,
    flail,
    dash,
    wingsuit,
  }
}

// How far the arms lift to hold the wingsuit open.
export const wingArms = 1.4
