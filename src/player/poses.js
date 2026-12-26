import * as T from 'three'

const { lerp, smoothstep } = T.MathUtils
const { sin, cos, abs, max, min, PI } = Math

// How the runner holds themselves in every kind of movement. Each pose sets the body, legs
// and arms. `pose` carries the rest for motion.js: how far each knee and elbow folds, and
// how the whole figure spins and twists. Pairs are listed left then right.
export function createPoses({ body, limbs, pose }) {
  // Angles forward are positive. `z` lifts a limb away from the body.
  function hold(kind, { legs, arms, knees = null, elbows = null, spin = 0, twist = 0, coil = 0 }) {
    limbs.forEach(({ leg, arm, k }, i) => {
      const [lx, lz = 0.05, ly = 0] = legs[i],
        [ax, az = 0.15, ay = 0] = arms[i]
      leg.rotation.set(lx, k * ly, k * lz)
      arm.rotation.set(ax, k * ay, k * az)
    })
    Object.assign(pose, { kind, knees, elbows, spin, twist, coil })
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
      reach = go * (0.42 + 0.44 * run + 0.2 * sprint)
    const side = [-1, 1]
    // The body is highest between footfalls and drops as each foot takes the weight.
    body.position.y = go * (0.02 + 0.075 * run + 0.045 * sprint) * abs(swing) ** 1.4
    body.rotation.x -= 0.05 * run + 0.13 * sprint
    body.rotation.z += 0.035 * run * swing
    hold('ground', {
      // Legs swing further forward than back as the knees drive up.
      legs: side.map((k) => [reach * (swing * k + 0.14 * run + 0.1 * sprint), 0.035]),
      // Arms trail the legs a touch. Elbows flare out and hands cross in front.
      arms: side.map((k) => {
        const a = -sin(phase - 0.32) * k
        return [
          go * (a * (0.4 + 0.62 * run + 0.3 * sprint) - 0.22 * run),
          0.05 + go * (0.09 + 0.24 * run + 0.12 * sprint) + 0.1 * run * max(0, -a),
          run * (0.16 + 0.34 * max(0, a)),
        ]
      }),
      elbows: side.map((k) => {
        const a = -sin(phase - 0.32) * k
        return 0.16 + go * (0.2 + 1.05 * run + 0.1 * sprint) + 0.32 * run * a
      }),
    })
  }

  // What each jump looks like. `up` runs from 1 rising to 0 falling, `t` from 0 to 1 over
  // the time in the air, and `lead` is the leg that was coming forward.
  const mirror = (lead, [near, far]) => (lead < 0 ? [near, far] : [far, near])
  function jump({ kind, lead, up, t, time }) {
    const order = (pair) => mirror(lead, pair)
    const land = {
      legs: order([
        [0.42, 0.07],
        [0.06, 0.07],
      ]),
      arms: order([
        [0.35, 1.05],
        [0.1, 1.2],
      ]),
      knees: order([0.42, 0.3]),
      elbows: [0.35, 0.35],
      twist: 0,
      spin: 0,
    }
    const poses = {
      // A quick hop.
      hop: () => ({
        legs: order([
          [0.95, 0.05],
          [-0.55, 0.05],
        ]),
        arms: order([
          [-0.85, 0.42],
          [1.15, 0.38],
        ]),
        knees: order([1.25, 0.55]),
        elbows: [0.9, 0.9],
        twist: 0,
        spin: 0,
      }),
      // A long bound, legs split and arms reaching.
      bound: () => ({
        legs: order([
          [1.38, 0.05],
          [-1.02, 0.08],
        ]),
        arms: order([
          [-1.25, 0.55],
          [1.95, 0.3],
        ]),
        knees: order([0.75, 0.5]),
        elbows: order([0.5, 0.35]),
        twist: 0,
        spin: 0,
      }),
      // Chest thrown open and both arms up.
      star: () => ({
        legs: order([
          [-0.55, 0.3],
          [-0.15, 0.34],
        ]),
        arms: [
          [2.65, 0.62],
          [2.65, 0.62],
        ],
        knees: order([1.25, 0.75]),
        elbows: [0.25, 0.25],
        twist: 0,
        spin: 0,
      }),
      // Knees to the chest for a somersault.
      tuck: () => ({
        legs: [
          [1.75, 0.08],
          [1.75, 0.08],
        ],
        arms: [
          [1.05, 0.3, 0.2],
          [1.05, 0.3, 0.2],
        ],
        knees: [1.95, 1.95],
        elbows: [1.2, 1.2],
        twist: 0,
        spin: 0,
      }),
      // A twisting leap off the very edge.
      twist: () => ({
        legs: order([
          [0.55, 0.05],
          [-0.35, 0.05],
        ]),
        arms: [
          [0.75, 0.5, 0.9],
          [0.75, 0.5, 0.9],
        ],
        knees: order([1.3, 0.85]),
        elbows: [1.55, 1.55],
        twist: 0,
        spin: 0,
      }),
      // One fist to the sky.
      launch: () => ({
        legs: [
          [-0.22, 0.03],
          [0.95, 0.05],
        ],
        arms: [
          [-0.5, 0.28],
          [2.95, 0.05],
        ],
        knees: [0.12, 1.55],
        elbows: [0.45, 0.04],
        twist: 0,
        spin: 0,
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
      spin: 0,
    }
    let now
    if (kind === 'float') {
      now = blend(poses.bound(), float, smoothstep(t, 0.06, 0.26))
      now = blend(now, land, smoothstep(t, 0.84, 1))
      // A lazy full turn at the top.
      now.twist = lead * PI * 2 * smoothstep(t, 0.3, 0.74)
    } else if (kind === 'tuck') {
      now = blend(poses.star(), poses.tuck(), smoothstep(t, 0.04, 0.2))
      now = blend(now, land, smoothstep(t, 0.66, 0.86))
      now.spin = -PI * 2 * smoothstep(t, 0.1, 0.8)
    } else if (kind === 'twist') {
      now = blend(poses.star(), poses.twist(), smoothstep(t, 0.06, 0.22))
      now = blend(now, land, smoothstep(t, 0.62, 0.86))
      now.twist = lead * PI * 2 * smoothstep(t, 0.06, 0.76)
    } else if (kind === 'launch') {
      now = blend(poses.launch(), float, smoothstep(up, 0.62, 0.3))
      now = blend(now, land, smoothstep(up, 0.24, 0))
    } else now = blend(land, poses[kind](), smoothstep(up, 0.1, 0.9))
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
      // Running flat out and going nowhere yet, arms winding up faster and faster.
      const step = time * (15 + 9 * f)
      body.rotation.x += 0.2 - 0.12 * f
      hold('charge', {
        legs: [-1, 1].map((k) => [0.35 + 1.15 * sin(step) * k, 0.06]),
        arms: [-1, 1].map((k) => [
          0.6 + 1.5 * sin(step * 0.5 + k * 1.57),
          0.55 + 0.35 * cos(step * 0.5 + k * 1.57),
        ]),
        knees: [-1, 1].map((k) => 1.05 + 0.75 * cos(step) * k),
        elbows: [0.75, 0.75],
        coil: 0,
      })
      body.rotation.z += 0.07 * sin(step * 0.5)
    } else {
      // An uppercut about to happen: standing tall on one leg, fist cocked at the hip.
      hold('charge', {
        legs: [
          [-0.12, 0.05],
          [0.5 + 0.6 * f, 0.08],
        ],
        arms: [
          [2.35 + 0.35 * f, 0.22],
          [-0.75 - 0.4 * f + shake, 0.34],
        ],
        knees: [0.14, 0.85 + 0.85 * f],
        elbows: [0.28, 1.45 + 0.4 * f],
        coil: -0.42 * grow,
      })
    }
  }

  // Legs a whirl and arms flung everywhere: the body can barely keep up with itself.
  function superRun(phase, lean = 0) {
    const swing = sin(phase),
      flap = phase * 0.5
    body.position.y = 0.1 * abs(swing) + 0.03 * sin(flap)
    body.rotation.x = lean - 0.3 + 0.07 * sin(flap)
    body.rotation.z = 0.13 * sin(flap + 0.6)
    hold('surf', {
      legs: [-1, 1].map((k) => [0.22 + 1.32 * swing * k, 0.07 + 0.05 * sin(flap * k)]),
      knees: [-1, 1].map((k) => 0.95 + 0.9 * cos(phase) * k),
      arms: [-1, 1].map((k) => [
        1.05 + 1.75 * sin(flap + k * 1.35),
        0.85 + 0.5 * cos(flap + k * 1.35),
        0.25 * sin(phase * 0.8),
      ]),
      elbows: [-1, 1].map((k) => 0.42 + 0.4 * sin(flap * 2 + k)),
    })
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
    pose.spin *= 1 - all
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

  return { cadence, stride, jump, charge, superRun, flail, dash, wingsuit }
}

// How far the arms lift to hold the wingsuit open.
export const wingArms = 1.4
