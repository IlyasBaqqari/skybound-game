import * as T from 'three'

const { damp, clamp, lerp, smoothstep } = T.MathUtils
const { sin, cos, abs, max, min, PI } = Math

// From the shoulder to the elbow, and on to the palm.
const UPPER = 0.25,
  FORE = 0.3

// A damped spring. `pull` is how tightly it holds and `drag` how soon it settles.
function spring(pull, drag) {
  let at = 0,
    speed = 0
  return {
    step(goal, dt) {
      // Small steps keep it steady when a frame runs long.
      for (let left = min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = min(left, 1 / 120)
        speed += ((goal - at) * pull - speed * drag) * h
        at += speed * h
      }
      return at
    },
    kick(v) {
      speed += v
    },
    set(v = 0) {
      at = v
      speed = 0
    },
    get value() {
      return at
    },
  }
}

// The same for a whole limb. It gathers speed into a pose and carries a little past it, so
// one move runs into the next instead of stopping at each.
const apart = new T.Quaternion(),
  turn = new T.Quaternion()
function follow(now, speed, target, pull, loose, dt) {
  const drag = 2 * loose * pull,
    steps = Math.ceil(min(dt, 0.1) * 120),
    h = min(dt, 0.1) / steps
  for (let i = 0; i < steps; i++) {
    apart.copy(now).conjugate().premultiply(target)
    const way = apart.w < 0 ? -2 : 2
    speed.x += apart.x * way * pull * pull * h
    speed.y += apart.y * way * pull * pull * h
    speed.z += apart.z * way * pull * pull * h
    speed.multiplyScalar(Math.exp(-drag * h))
    turn.set((speed.x * h) / 2, (speed.y * h) / 2, (speed.z * h) / 2, 1).normalize()
    now.premultiply(turn).normalize()
  }
  // A turn can be written with either sign, and a ragdoll may leave the negative one. It looks
  // the same, but the feet level themselves by its angle, which would be a full circle out.
  if (now.w < 0) now.set(-now.x, -now.y, -now.z, -now.w)
}

// How quickly arms, legs, elbows and knees answer in each kind of movement, and how much
// they're damped. Low numbers are loose and swing past.
const feel = {
  ground: { arm: [36, 0.72], leg: [75, 0.95], elbow: [30, 0.62], knee: [80, 0.95] },
  air: { arm: [15, 0.62], leg: [21, 0.76], elbow: [15, 0.52], knee: [21, 0.72] },
  // Along a wall, where every step still has to land.
  wall: { arm: [32, 0.8], leg: [75, 0.95], elbow: [30, 0.75], knee: [80, 0.95] },
  surf: { arm: [42, 0.6], leg: [100, 0.6], elbow: [40, 0.55], knee: [100, 0.6] },
  charge: { arm: [34, 0.8], leg: [48, 0.9], elbow: [32, 0.75], knee: [48, 0.9] },
  climb: { arm: [32, 0.85], leg: [30, 0.85], elbow: [30, 0.8], knee: [32, 0.85] },
  dash: { arm: [30, 0.75], leg: [28, 0.8], elbow: [28, 0.65], knee: [28, 0.8] },
  swim: { arm: [21, 0.82], leg: [26, 0.8], elbow: [18, 0.65], knee: [25, 0.75] },
  other: { arm: [17, 0.8], leg: [17, 0.85], elbow: [17, 0.7], knee: [20, 0.85] },
}

// Play sets a target pose on the body, legs and arms. This turns it into movement:
// limbs swing through to it, the chest counters the hips, landings squash, jumps
// stretch, and the head and eyes keep watching where the runner is going.
export function createMotion({
  body,
  rig,
  chest,
  head,
  charm,
  orb,
  eyes,
  limbs,
  wind,
  stride,
  pose,
}) {
  const squash = spring(260, 17),
    sway = spring(90, 13),
    pitch = spring(120, 15),
    turnLean = spring(70, 12),
    dip = spring(210, 19),
    trunk = spring(150, 15),
    look = spring(110, 16),
    hover = spring(62, 7.5),
    trail = spring(46, 8.5),
    tip = spring(40, 6)
  // `clock` hurries in a wind, for loose cloth. `real` keeps time for the visor.
  let clock = 0,
    real = 0,
    lift = 0.1,
    flutter = 0.2,
    rise0 = 0,
    speed0 = 0,
    yaw0 = null,
    settled = 1,
    mode0 = '',
    pitchWas = 0,
    rollWas = 0,
    pitchLeft = 0,
    rollLeft = 0,
    shown = false,
    idle = 0,
    coil = 0,
    fold = 0,
    tread = 0,
    gazing = 0,
    leaned = 0,
    blink = 2,
    glance = 0,
    glanceTo = 0,
    nextGlance = 3,
    wideEyes = 0,
    hurry = 12,
    circling = 0
  const charmAt = charm.position.clone()
  const goal = new T.Vector3(),
    palm = new T.Vector3(),
    turned = new T.Quaternion(),
    undo = new T.Quaternion(),
    middle = new T.Vector3(),
    waist = new T.Vector3(),
    waistWas = new T.Vector3(),
    drift = new T.Vector3()
  for (const limb of limbs) {
    Object.assign(limb, { legNow: new T.Quaternion(), armNow: new T.Quaternion() })
    Object.assign(limb, { legSpeed: new T.Vector3(), armSpeed: new T.Vector3() })
    Object.assign(limb, { last: 0, bend: 0.1, elbow: 0.2, toe: 0, bending: 0, folding: 0 })
  }

  // Bend an arm so its hand lands on a point in the world.
  function reach({ arm, armNow, upper, fore }, grip) {
    if (!grip?.hold) return
    arm.parent.updateWorldMatrix(true, false)
    arm.parent.worldToLocal(goal.set(grip.x, grip.y, grip.z)).sub(arm.position)
    const far = clamp(goal.length(), 0.14, UPPER + FORE - 0.01)
    const fold =
      PI - Math.acos(clamp((UPPER ** 2 + FORE ** 2 - far ** 2) / (2 * UPPER * FORE), -1, 1))
    palm.set(0, -UPPER - FORE * cos(fold), -FORE * sin(fold)).normalize()
    armNow.slerp(turned.setFromUnitVectors(palm, goal.normalize()), grip.hold)
    upper.position.multiplyScalar(1 - grip.hold)
    upper.quaternion.copy(undo.copy(arm.quaternion).invert()).multiply(armNow)
    fore.rotation.x = lerp(fore.rotation.x, fold, grip.hold)
    fore.rotation.z *= 1 - grip.hold
  }

  // How high a sole is with the body tipped by `tip` and the hips `up` from where they rest,
  // if the leg folded by `more`.
  function clearance({ legNow, bend, toe }, tip, up, tall, more) {
    const thigh = tip + 2 * Math.atan2(legNow.x, legNow.w) + more * 0.55,
      shin = thigh - bend - more,
      sole = tip + 2 * Math.atan2(legNow.x, legNow.w) - bend + toe,
      ankle = 0.7 * cos(tip) - 0.3 * cos(thigh) - 0.23 * cos(shin)
    return up + tall * (ankle - 0.17 * cos(sole) + min(-0.15 * sin(sole), 0.24 * sin(sole)))
  }
  // Fold a leg just enough to keep its foot out of the ground. The hips never have to give
  // way for it, so they ride on one smooth line.
  function plant(limb, tip, up, tall) {
    let more = 0
    const low = clearance(limb, tip, up, tall, 0)
    if (low < 0) {
      let under = 0,
        over = 1.5
      for (let i = 0; i < 9; i++) {
        more = (under + over) / 2
        if (clearance(limb, tip, up, tall, more) < 0) under = more
        else over = more
      }
    }
    if (!more) return
    limb.thigh.rotateX(more * 0.55)
    limb.shin.rotation.x -= more
    limb.foot.rotation.x += more * 0.45
  }
  // Move a joint on its spring.
  function swing(limb, at, speed, goal, [pull, loose], dt) {
    const steps = Math.ceil(min(dt, 0.1) * 120),
      h = min(dt, 0.1) / steps
    for (let i = 0; i < steps; i++) {
      limb[speed] += (goal - limb[at]) * pull * pull * h
      limb[speed] *= Math.exp(-2 * loose * pull * h)
      limb[at] += limb[speed] * h
    }
  }

  // A ragdoll already has its own weight, so only the pose shows.
  function limp(dt) {
    rig.position.set(0, 0, 0)
    rig.rotation.set(0, 0, 0)
    rig.scale.setScalar(1)
    chest.rotation.set(0, 0, 0)
    head.rotation.set(0.12, 0, 0)
    eyes.scale.set(1, 0.35, real)
    for (const limb of limbs) {
      const { thigh, upper, foot, leg, arm, legNow, armNow } = limb
      limb.legSpeed.set(0, 0, 0)
      limb.armSpeed.set(0, 0, 0)
      limb.bending = limb.folding = 0
      upper.position.set(0, 0, 0)
      thigh.quaternion.identity()
      upper.quaternion.identity()
      legNow.copy(leg.quaternion)
      armNow.copy(arm.quaternion)
      foot.rotation.x = -0.3
    }
    for (const s of [squash, sway, pitch, turnLean, look, dip, trunk]) s.set()
    settled = 0
    shown = false
    // Loose cloth drops against the body.
    lift = damp(lift, 0, 7, dt)
    flutter = damp(flutter, 0.1, 7, dt)
    wind.set(clock * 2.2, lift, flutter, 0)
    levitate(dt, 0, 0, 0, 0)
  }

  // A halo or a sun hangs in the air by itself, so it lags a little behind every jump and
  // sprint, swings past when they end, and is never quite still.
  function levitate(dt, rise, speed, lean, calm) {
    const bob = calm * (0.011 * sin(real * 1.7) + 0.004 * sin(real * 2.9 + 1))
    charm.position.set(
      charmAt.x,
      charmAt.y + bob + hover.step(clamp(-rise * 0.0065, -0.045, 0.06), dt),
      charmAt.z + max(-0.008, trail.step(clamp(speed * 0.0042, 0, 0.05), dt)),
    )
    charm.rotation.x = trail.value * 1.5 + calm * 0.012 * sin(real * 1.3)
    charm.rotation.z = tip.step(clamp(lean * 0.3, -0.09, 0.09), dt) + calm * 0.016 * sin(real * 1.1)
    if (!pose.orbit) return
    circling = (circling + calm * dt * (0.7 + min(speed, 20) * 0.05)) % (2 * PI)
    const { centre, axis } = pose.orbit
    orb.quaternion.setFromAxisAngle(waist.fromArray(axis), circling)
    orb.position.fromArray(centre).sub(waist.fromArray(charm.userData.pivot))
    orb.position.sub(waist.copy(orb.position).applyQuaternion(orb.quaternion))
  }

  // `speed` is along the ground and `rise` is vertical, in metres a second. `mode` names
  // what the runner is doing, so a change of mode eases across instead of snapping.
  return function articulate(dt, state = {}) {
    if (state.limp) return limp(dt)
    if (dt <= 0) return
    const { speed = 0, rise = 0, yaw = 0, wide = false, mode = 'ground', charge = 0 } = state
    const still = state.still ?? false
    clock += dt
    real = (real + dt) % 1000
    const changed = mode !== mode0
    if (changed) {
      // Water slows every change of posture.
      hurry = mode === 'swim' || mode0 === 'swim' ? 5.5 : mode === 'climb' ? 14 : 12
      settled = mode0 ? 0 : 1
      if (mode0 === 'air' && mode === 'ground') {
        squash.kick(-clamp(-rise0 * 0.08, 0.3, 1.5))
        // Knees and chest take the landing, harder from higher.
        dip.kick(clamp(-rise0 * 0.62, 1, 11))
        trunk.kick(-clamp(-rise0 * 0.07, 0.1, 1.3))
      }
      if (mode0 === 'ground' && mode === 'air' && rise > 2) squash.kick(1.5)
      if (mode0 === 'swim' && mode === 'air') squash.kick(2)
      if (mode0 === 'swim' && mode === 'ground') dip.kick(2.5)
      if (mode === 'swim' && rise < -4) squash.kick(clamp(rise * 0.13, -1.8, -0.5))
      if (mode0 === 'charge') squash.kick(mode === 'dash' ? 3.4 : 2.3)
      // Pulling up out of a dash packs them together.
      if (mode0 === 'dash') squash.kick(-3)
      if (mode0 === 'climb' && mode === 'ground') {
        squash.kick(-0.7)
        dip.kick(3)
      }
      mode0 = mode
    }
    // A Super Run leaves and meets the ground without changing pose.
    else if (mode === 'surf') {
      if (!rise0 && rise > 4) squash.kick(2.4)
      if (!rise && rise0 < -4) squash.kick(-clamp(-rise0 * 0.1, 0.5, 1.9))
    }
    settled = min(1, settled + dt * 3.6)

    const grounded = mode === 'ground',
      pace = clamp(speed / 9, 0, 1.25),
      moving = smoothstep(speed, 0.3, 3)
    idle = damp(idle, grounded && speed < 0.4 && !charge ? 1 : 0, 5, dt)

    // A new move takes over gradually, so what the limbs were doing carries into it.
    const loose = feel.air,
      firm = feel[mode] ?? feel.other,
      ease = mode === 'air' ? 1 : lerp(0.35, 1, smoothstep(settled, 0, 0.75)),
      brisk = (pose?.kind === mode && !still && pose.brisk) || 0,
      give = (part) =>
        [lerp(loose[part][0], firm[part][0], ease), firm[part][1]].map((v, i) =>
          lerp(v, feel.wall[part][i], brisk),
        )
    const feelArm = give('arm'),
      feelLeg = give('leg'),
      feelElbow = give('elbow'),
      feelKnee = give('knee'),
      sink = max(0, dip.step(0, dt))
    // Only follow the finer pose while it belongs to what's being shown.
    const held = pose?.kind === mode && !still ? pose : null
    coil = damp(coil, held?.coil ?? 0, 10, dt)
    let split = 0
    for (const [i, limb] of limbs.entries()) {
      const { leg, arm, thigh, upper, shin, fore, foot, legNow, armNow, k } = limb
      if (still) {
        legNow.copy(leg.quaternion)
        armNow.copy(arm.quaternion)
      } else {
        follow(legNow, limb.legSpeed, leg.quaternion, ...feelLeg, dt)
        follow(armNow, limb.armSpeed, arm.quaternion, ...feelArm, dt)
      }
      thigh.quaternion.copy(undo.copy(leg.quaternion).invert()).multiply(legNow)
      upper.quaternion.copy(undo.copy(arm.quaternion).invert()).multiply(armNow)

      const at = leg.rotation.x,
        swinging = clamp((at - limb.last) / dt, -16, 16)
      limb.last = at
      split += k * Math.asin(clamp(2 * (legNow.x * legNow.w), -1, 1))
      // The knee folds as the leg swings through, then straightens to land. In the air
      // the leading knee tucks and both legs reach down for the ground.
      const run = 0.1 + 0.085 * max(0, swinging) + (at > 0 ? at * 0.5 : -at * 0.28)
      const air = clamp(0.5 + rise * 0.055, 0.12, 1.15) * (at > 0 ? 1.35 : 0.75)
      const knee =
        held?.knees?.[i] ??
        (mode === 'air'
          ? air
          : mode === 'charge'
            ? 0.75 + charge * 0.85
            : wide
              ? 0.14
              : grounded || mode === 'surf'
                ? run
                : 0.25 + abs(at) * 0.4)
      if (still) limb.bend = 0.1 + max(0, at) * 0.5
      else
        swing(limb, 'bend', 'bending', min(2.1, knee + (grounded ? sink * 0.9 : 0)), feelKnee, dt)
      limb.bend = clamp(limb.bend, 0.02, 2.15)
      shin.rotation.x = -limb.bend
      // Toes push off behind and lift in front. They point in the air.
      const toe = wide
        ? (held?.soles?.[i] ?? -0.75)
        : mode === 'swim'
          ? (held?.soles?.[i] ?? -0.5)
          : mode === 'air'
            ? -0.42 + clamp(-rise * 0.03, 0, 0.5)
            : limb.bend -
              2 * Math.atan2(legNow.x, legNow.w) -
              body.rotation.x * (held?.soles ? 1 : 0.7) +
              (held?.soles?.[i] ?? 0)
      limb.toe = damp(
        limb.toe,
        clamp(still ? limb.bend - at : toe, -0.85, 0.8),
        held?.soles && grounded ? 60 : 18,
        dt,
      )
      foot.rotation.x = limb.toe

      const spread = abs(arm.rotation.z)
      const pumping = grounded ? 0.25 + 1.15 * min(1, pace) + 0.3 * arm.rotation.x * pace : 0.42
      const elbow = wide || spread > 1.3 ? 0.05 : max(0.12, pumping * (1 - spread * 0.35))
      if (still) limb.elbow = 0.3 + max(0, arm.rotation.x) * 0.3
      else {
        // The forearm drags behind the upper arm and swings on when it stops.
        const trail = clamp(limb.armSpeed.x * 0.022, -0.3, 0.3)
        swing(limb, 'elbow', 'folding', (held?.elbows?.[i] ?? elbow) - trail, feelElbow, dt)
        // Only the wind of a Super Run bends an arm back on itself.
        limb.elbow = clamp(limb.elbow, mode === 'surf' ? -0.42 : 0.03, 2.2)
      }
      // The shoulder rolls with the swing instead of turning on a fixed pin.
      const reachOut = still ? 0 : sin(2 * Math.atan2(armNow.x, armNow.w))
      upper.position.set(0, 0.016 * abs(reachOut), -0.034 * reachOut)
      fore.rotation.x = limb.elbow
      fore.rotation.z = -k * 0.12 * (1 - idle)
    }
    split = clamp(split * 0.5, -1.2, 1.2)

    // Weight: gathered speed leans the trunk, and stopping throws it forward.
    const yawRate = yaw0 === null ? 0 : Math.atan2(sin(yaw - yaw0), cos(yaw - yaw0)) / dt
    yaw0 = yaw
    const surge = clamp((speed - speed0) / dt, -40, 40)
    speed0 = speed
    const lean = turnLean.step(clamp(yawRate * 0.03 * pace, -0.3, 0.3), dt),
      push = pitch.step(grounded ? clamp(-surge * 0.0055, -0.2, 0.2) : 0, dt)

    // Squash and stretch, keeping the volume. Fast rises and falls stretch, and every
    // stride has a small bounce with the low point as the feet pass.
    const stretch = held?.stretch ?? 0
    const fall = mode === 'air' ? clamp(abs(rise) * 0.0055, 0, 0.09) : 0
    const bounce = mode === 'surf' ? (abs(split) - 0.4) * 0.085 * min(1, pace) : 0
    const breath = sin(clock * 2.1) * 0.0085 * idle
    const s = squash.step(fall + bounce + stretch - charge * 0.045, dt)
    rise0 = mode === 'air' || mode === 'surf' ? rise : 0
    // Each footfall comes too soon for the spring, so it's added after.
    tread = damp(tread, held?.give ?? 0, 60, dt)
    const tall = clamp(1 + s + breath + tread, 0.74, mode === 'dash' ? 1.5 : 1.27),
      thin = 1 / Math.sqrt(tall)
    rig.scale.set(thin, tall, thin)

    const hips = sway.step(grounded || mode === 'surf' ? split * 0.1 * min(1, pace) : 0, dt)
    const shift = sin(clock * 0.85) * idle
    leaned = damp(leaned, held?.sway ?? 0, 14, dt)
    rig.position.set(
      hips * 0.16 + shift * 0.014 + leaned,
      -0.012 * idle * (1 + sin(clock * 2.1)) * 0.5,
      0,
    )
    const bow = trunk.step(0, dt)
    rig.rotation.set(push, hips * 0.6 + (held?.twist ?? 0), lean + hips * 0.2)
    // The hips rise and fall on one arc, and the legs find the ground beneath them.
    if (grounded && !still) {
      const tip = body.rotation.x + push
      rig.position.y += (held?.hips ?? 0) - sink * 0.12
      for (const limb of limbs) plant(limb, tip, rig.position.y, tall)
    }
    // Off the ground everything turns about the waist rather than the feet.
    if (mode === 'air') {
      middle.set(0, 0.9 * tall, 0).applyEuler(rig.rotation)
      rig.position.x -= middle.x
      rig.position.y += 0.9 - middle.y
      rig.position.z -= middle.z
    }

    // A new move starts from however the body was held in the last one, and lets go of the
    // difference over the next few frames.
    if (changed && shown) {
      pitchLeft = clamp(pitchWas - body.rotation.x - rig.rotation.x, -1.3, 1.3)
      rollLeft = clamp(rollWas - body.rotation.z - rig.rotation.z, -1, 1)
    }
    rig.rotation.x += pitchLeft
    rig.rotation.z += rollLeft
    waist
      .set(0, 0.9 * tall, 0)
      .applyEuler(rig.rotation)
      .add(rig.position)
      .applyEuler(body.rotation)
      .add(body.position)
    if (changed && shown) drift.copy(waistWas).sub(waist).clampLength(0, 0.7)
    waistWas.copy(waist).add(drift)
    pitchWas = body.rotation.x + rig.rotation.x
    rollWas = body.rotation.z + rig.rotation.z
    middle.copy(drift).applyQuaternion(undo.copy(body.quaternion).invert())
    rig.position.add(middle)
    const letGo = Math.exp(-dt * hurry)
    pitchLeft *= letGo
    rollLeft *= letGo
    drift.multiplyScalar(letGo)
    shown = true

    // The chest turns against the hips and settles a beat behind them.
    fold = damp(fold, held?.fold ?? 0, 20, dt)
    chest.rotation.set(
      fold + bow - 0.05 * moving * pace + breath * 1.4,
      -split * 0.13 * min(1, pace) + shift * 0.03 - coil,
      -hips * 0.3 + shift * 0.018 - lean * 0.25,
    )

    // Eyes stay near the horizon when the body leans, and lead every turn.
    if (idle > 0.6 && !still) {
      nextGlance -= dt
      if (nextGlance < 0) {
        nextGlance = 1.4 + Math.random() * 3.2
        glanceTo = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.1
      }
    } else glanceTo = 0
    glance = damp(glance, glanceTo, 7, dt)
    const turning = look.step(clamp(yawRate * 0.075, -0.5, 0.5) + glance, dt)
    // At full tilt the wind forces the chin up.
    const nod =
      clamp(-body.rotation.x * 0.7 - push * 0.8, -0.45, 0.95) + (mode === 'surf' ? 0.24 : 0)
    const watch = mode === 'air' && !wide ? clamp(rise * 0.022, -0.3, 0.14) : 0
    head.rotation.x = damp(head.rotation.x, nod + watch + (held?.gaze ?? 0), 13, dt)
    // Eyes stay on the target however far the shoulders are wound.
    gazing = damp(gazing, held?.look ?? 0, 10, dt)
    head.rotation.y =
      turning + split * 0.1 * min(1, pace) + coil * 0.92 - 0.8 * (held?.twist ?? 0) + gazing
    head.rotation.z =
      -body.rotation.z * 0.55 - lean * 0.55 - hips * 0.3 - shift * 0.03 + glance * 0.07

    // Blinks are quick, sometimes doubled. A long drop opens the eyes wide.
    blink -= dt
    if (blink < -0.13) blink = Math.random() < 0.2 ? 0.12 : 1.6 + Math.random() * 3.6
    const shut = blink < 0 && !still ? sin((-blink / 0.13) * PI) : 0
    wideEyes = damp(wideEyes, clamp(-rise * 0.03 - 0.2, 0, 0.35) - charge * 0.3, 9, dt)
    const open = still ? 1 : max(0.08, (1 + wideEyes) * (1 - shut))
    eyes.scale.set(1 + 0.12 * shut, open, real)
    eyes.position.x = clamp(turning * 0.075, -0.035, 0.035)

    if (held?.grips) limbs.forEach((limb, i) => reach(limb, held.grips[i]))

    // Kilts and skirts part round the thighs.
    limbs.forEach(({ legNow }, i) => {
      const swept = sin(clamp(2 * Math.asin(clamp(legNow.x, -1, 1)), -1.3, 1.3))
      stride.setComponent(i * 2, max(0, swept))
      stride.setComponent(i * 2 + 1, max(0, -swept))
    })
    levitate(dt, rise, speed, lean, still ? 0 : 1)
    // Air and gravity pull loose cloth one way. Find it in the body's own frame.
    const tilt = -body.rotation.x,
      down = -1 - rise * 0.085,
      behind = speed * 0.085
    const y = down * cos(tilt) - behind * sin(tilt),
      z = down * sin(tilt) + behind * cos(tilt),
      gust = Math.hypot(y, z)
    // A light breeze keeps it stirring when nothing else does.
    const breeze = 0.16 + 0.1 * sin(clock * 0.7)
    // The wingsuit holds everything under it flat.
    const free = wide && tilt > 0.7 ? 0 : 1.9
    lift = damp(lift, clamp(Math.atan2(z, -y) + breeze * idle, -0.1, free), 6, dt)
    flutter = damp(flutter, clamp(0.16 + 0.2 * (gust - 1) + speed * 0.014, 0.14, 0.58), 6, dt)
    clock += dt * min(6, speed * 0.25 + abs(rise) * 0.15) * (1 - idle)
    wind.set(clock * 2.2, lift, flutter, clamp(-lean * 0.8, -0.3, 0.3))
  }
}
