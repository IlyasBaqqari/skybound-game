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

// Play sets a target pose on the body, legs and arms. This turns it into movement:
// limbs swing through to it, the chest counters the hips, landings squash, jumps
// stretch, and the head and eyes keep watching where the runner is going.
export function createMotion({ body, rig, chest, head, eyes, limbs, wind, stride, pose }) {
  const squash = spring(260, 17),
    sway = spring(90, 13),
    pitch = spring(120, 15),
    turnLean = spring(70, 12),
    look = spring(110, 16)
  let clock = 0,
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
    blink = 2,
    glance = 0,
    glanceTo = 0,
    nextGlance = 3,
    wideEyes = 0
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
    Object.assign(limb, { last: 0, bend: 0.1, elbow: 0.2, toe: 0 })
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
    upper.quaternion.copy(undo.copy(arm.quaternion).invert()).multiply(armNow)
    fore.rotation.x = lerp(fore.rotation.x, fold, grip.hold)
    fore.rotation.z *= 1 - grip.hold
  }

  // A ragdoll already has its own weight, so only the pose shows.
  function limp() {
    rig.position.set(0, 0, 0)
    rig.rotation.set(0, 0, 0)
    rig.scale.setScalar(1)
    chest.rotation.set(0, 0, 0)
    head.rotation.set(0.12, 0, 0)
    eyes.scale.set(1, 0.35, 1)
    for (const { thigh, upper, foot, leg, arm, legNow, armNow } of limbs) {
      thigh.quaternion.identity()
      upper.quaternion.identity()
      legNow.copy(leg.quaternion)
      armNow.copy(arm.quaternion)
      foot.rotation.x = -0.3
    }
    for (const s of [squash, sway, pitch, turnLean, look]) s.set()
    settled = 0
    shown = false
  }

  // `speed` is along the ground and `rise` is vertical, in metres a second. `mode` names
  // what the runner is doing, so a change of mode eases across instead of snapping.
  return function articulate(dt, state = {}) {
    if (state.limp) return limp()
    if (dt <= 0) return
    const { speed = 0, rise = 0, yaw = 0, wide = false, mode = 'ground', charge = 0 } = state
    const still = state.still ?? false
    clock += dt
    const changed = mode !== mode0
    if (changed) {
      settled = mode0 ? 0 : 1
      if (mode0 === 'air' && mode === 'ground') squash.kick(-clamp(-rise0 * 0.115, 0.4, 2.1))
      if (mode0 === 'ground' && mode === 'air' && rise > 2) squash.kick(1.5)
      if (mode0 === 'charge') squash.kick(2.3)
      if (mode0 === 'climb' && mode === 'ground') squash.kick(-0.9)
      mode0 = mode
    }
    // A Super Run leaves and meets the ground without changing pose.
    else if (mode === 'surf') {
      if (!rise0 && rise > 4) squash.kick(1.8)
      if (!rise && rise0 < -4) squash.kick(-clamp(-rise0 * 0.1, 0.5, 1.9))
    }
    settled = min(1, settled + dt * 3.6)

    const grounded = mode === 'ground',
      pace = clamp(speed / 9, 0, 1.25),
      moving = smoothstep(speed, 0.3, 3)
    idle = damp(idle, grounded && speed < 0.4 && !charge ? 1 : 0, 5, dt)

    // Limbs swing to each new pose, then track the stride closely.
    const rate = still
        ? 1e3
        : mode === 'climb'
          ? lerp(18, 32, settled)
          : lerp(
              mode === 'air' ? 8 : 11,
              wide ? 16 : mode === 'surf' ? 90 : mode === 'air' ? 15 : 46,
              settled ** 2,
            ),
      share = 1 - Math.exp(-rate * dt)
    // Only follow the finer pose while it belongs to what's being shown.
    const held = pose?.kind === mode && !still ? pose : null
    coil = damp(coil, held?.coil ?? 0, 10, dt)
    let split = 0
    for (const [i, limb] of limbs.entries()) {
      const { leg, arm, thigh, upper, shin, fore, foot, legNow, armNow, k } = limb
      limb.legNow.slerp(leg.quaternion, share)
      limb.armNow.slerp(arm.quaternion, share)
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
      limb.bend = damp(limb.bend, still ? 0.1 + max(0, at) * 0.5 : min(2.1, knee), 26, dt)
      shin.rotation.x = -limb.bend
      // Toes push off behind and lift in front. They point in the air.
      const toe = wide
        ? -0.75
        : mode === 'air'
          ? -0.42 + clamp(-rise * 0.03, 0, 0.5)
          : limb.bend - at - body.rotation.x * 0.7 - (swinging < 0 && at < 0 ? 0.5 * pace : 0)
      limb.toe = damp(limb.toe, clamp(still ? limb.bend - at : toe, -0.8, 0.75), 18, dt)
      foot.rotation.x = limb.toe

      const spread = abs(arm.rotation.z)
      const pumping = grounded ? 0.25 + 1.15 * min(1, pace) + 0.3 * arm.rotation.x * pace : 0.42
      const elbow = wide || spread > 1.3 ? 0.05 : max(0.12, pumping * (1 - spread * 0.35))
      limb.elbow = damp(
        limb.elbow,
        still ? 0.3 + max(0, arm.rotation.x) * 0.3 : (held?.elbows?.[i] ?? elbow),
        18,
        dt,
      )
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
    const bounce = grounded || mode === 'surf' ? (abs(split) - 0.4) * 0.085 * min(1, pace) : 0
    const breath = sin(clock * 2.1) * 0.0085 * idle
    const s = squash.step(fall + bounce + stretch - charge * 0.045, dt)
    rise0 = mode === 'air' || mode === 'surf' ? rise : 0
    const tall = clamp(1 + s + breath, 0.76, 1.27),
      thin = 1 / Math.sqrt(tall)
    rig.scale.set(thin, tall, thin)

    const hips = sway.step(grounded || mode === 'surf' ? split * 0.1 * min(1, pace) : 0, dt)
    const shift = sin(clock * 0.85) * idle
    rig.position.set(hips * 0.16 + shift * 0.014, -0.012 * idle * (1 + sin(clock * 2.1)) * 0.5, 0)
    // Crouching drops the hips over bent knees.
    const drop = grounded ? min(...limbs.map(({ bend }) => bend)) : 0
    if (grounded && !still) rig.position.y -= (1 - cos(drop * 0.5)) * 0.17
    rig.rotation.set(push, hips * 0.6 + (held?.twist ?? 0), lean + hips * 0.2)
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
    const letGo = Math.exp(-dt * (mode === 'climb' ? 20 : 13))
    pitchLeft *= letGo
    rollLeft *= letGo
    drift.multiplyScalar(letGo)
    shown = true

    // The chest turns against the hips and settles a beat behind them.
    fold = damp(fold, held?.fold ?? 0, 20, dt)
    chest.rotation.set(
      fold - 0.05 * moving * pace + breath * 1.4,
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
    head.rotation.y = turning + split * 0.1 * min(1, pace) + coil * 0.92
    head.rotation.z =
      -body.rotation.z * 0.55 - lean * 0.55 - hips * 0.3 - shift * 0.03 + glance * 0.07

    // Blinks are quick, sometimes doubled. A long drop opens the eyes wide.
    blink -= dt
    if (blink < -0.13) blink = Math.random() < 0.2 ? 0.12 : 1.6 + Math.random() * 3.6
    const shut = blink < 0 && !still ? sin((-blink / 0.13) * PI) : 0
    wideEyes = damp(wideEyes, clamp(-rise * 0.03 - 0.2, 0, 0.35) - charge * 0.3, 9, dt)
    const open = still ? 1 : max(0.08, (1 + wideEyes) * (1 - shut))
    eyes.scale.set(1 + 0.12 * shut, open, 1)
    eyes.position.x = clamp(turning * 0.075, -0.035, 0.035)

    if (held?.grips) limbs.forEach((limb, i) => reach(limb, held.grips[i]))

    // Kilts and skirts part round the thighs.
    limbs.forEach(({ legNow }, i) => {
      const push_ = sin(clamp(2 * Math.asin(clamp(legNow.x, -1, 1)), -1.3, 1.3))
      stride.setComponent(i * 2, max(0, push_))
      stride.setComponent(i * 2 + 1, max(0, -push_))
    })
    // Air and gravity pull loose cloth one way. Find it in the body's own frame.
    const tilt = -body.rotation.x,
      down = -1 - rise * 0.085,
      behind = speed * 0.085
    const y = down * cos(tilt) - behind * sin(tilt),
      z = down * sin(tilt) + behind * cos(tilt),
      gust = Math.hypot(y, z)
    // A light breeze keeps it stirring when nothing else does.
    const breeze = 0.16 + 0.1 * sin(clock * 0.7)
    lift = damp(lift, clamp(Math.atan2(z, -y) + breeze * idle, -0.1, 1.9), 6, dt)
    flutter = damp(flutter, clamp(0.16 + 0.2 * (gust - 1) + speed * 0.014, 0.14, 0.58), 6, dt)
    clock += dt * min(6, speed * 0.25 + abs(rise) * 0.15) * (1 - idle)
    wind.set(clock * 2.2, lift, flutter, clamp(-lean * 0.8, -0.3, 0.3))
  }
}
