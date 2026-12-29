import { MathUtils, Quaternion, Vector3 } from 'three'
import { mechanics } from './mechanics.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const { hypot, sin, cos, exp, atan2, abs, PI } = Math
const wrap = (angle) => atan2(sin(angle), cos(angle))

// The view through the runner's eyes. It works on top of the follow camera, which carries
// on underneath so either can take over at any moment. The pose is drawn as usual, and only
// slow or deliberate movements of the head reach the camera: never a stride or an idle.
export function createFirstPerson({ controls, chase, camera, actor, water }) {
  const { player, powerState, pos, avatar } = actor
  const { runner, body, head } = avatar
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const settings = mechanics.camera.firstPerson
  const offset = new Vector3(),
    goal = new Vector3(),
    up = new Vector3(),
    ahead = new Vector3(),
    eye = new Vector3(),
    spot = new Vector3(),
    from = new Vector3(),
    face = new Quaternion(),
    gaze = new Quaternion()
  let on = false,
    fresh = true,
    facing = 0,
    turned = null,
    lift = 0,
    drawnLift = null,
    steady = 0,
    clear = 1,
    roll = 0,
    striding = 0,
    arriving = 0,
    thrown = false,
    jolt = 0,
    // A turn the view is part way through: what's left, how fast it's going and how quick to be.
    left = 0,
    spin = 0,
    quick = 0,
    lastYaw = 0,
    wasKicked = false,
    lastKick = null,
    downhill = null

  const speed = () => hypot(player.vx, player.vz)

  // Whether the body is free to turn with the view, or is held to a wall, a slope or a glide.
  const loose = () =>
    !player.crash &&
    !player.climb &&
    !player.flight &&
    !player.pivot &&
    !powerState.hover &&
    !powerState.dash &&
    !powerState.surfTime &&
    !player.slipping &&
    player.slidePose < 0.1 &&
    player.wallPose.amount < 0.1

  // Kicking off a wall or sliding down a hill sends the runner somewhere the player isn't
  // looking, so the view swings round to it. It only ever adds to the player's own looking:
  // turning the same way gets there sooner, and turning against it calls it off.
  function turnView(dt) {
    const { kicked, slopeKick } = player
    const kick = (kicked && !wasKicked) || (slopeKick && slopeKick !== lastKick)
    wasKicked = kicked
    lastKick = slopeKick
    const { hover, dash, surfTime } = powerState
    const { crash, climb, flight, swimming, pivot } = player
    const taken = crash || climb || flight || swimming || pivot || hover || dash || surfTime
    if (!on || fresh || taken) {
      left = spin = 0
      downhill = null
      lastYaw = player.yaw
      return
    }
    const own = wrap(player.yaw - lastYaw)
    if (own && left) {
      const rest = left - (own * left > 0 ? own : -own * settings.turnRefusal)
      if (rest * left > 0) left = rest
      else left = spin = 0
    }
    if (kick) {
      left = wrap(atan2(-player.vx, -player.vz) - player.yaw)
      quick = settings.kickTurn
    }
    // Down a hill it follows each bend, and keeps to one side if that's where they're looking.
    // A slip of the foot isn't enough to start it.
    if (player.sliding && player.slidePose > 0.5) {
      const way = atan2(-player.fall.x, -player.fall.z)
      left = wrap(left + wrap(way - (downhill ?? player.yaw + left)))
      downhill = way
      quick = settings.slideTurn
    } else if (!player.sliding) downhill = null
    if (left || spin) {
      const push = (spin + quick * left) * dt,
        fade = exp(-quick * dt),
        rest = (left + push) * fade
      spin = (spin - quick * push) * fade
      player.yaw += left - rest
      left = rest
      if (abs(left) < 1e-3 && abs(spin) < 1e-2) left = spin = 0
    }
    lastYaw = player.yaw
  }

  // The runner turns to face wherever they're going, which would leave the player looking out
  // of the back of their own neck. Here the body stays roughly square to the view, and runs
  // backwards when it has to. Only the drawing turns: the real heading is put back afterwards.
  function turnBody(dt) {
    const real = runner.rotation.y,
      { yaw } = player
    if (fresh) facing = loose() ? yaw : real
    if (!loose()) {
      player.backwards = false
      facing += wrap(real - facing) * (1 - exp(-22 * dt))
    } else if (speed() < 0.3) {
      // Standing still, the feet stay put for small turns.
      player.backwards = false
      const away = wrap(facing - yaw)
      const held = clamp(away, -settings.standingTurn, settings.standingTurn)
      facing = yaw + (abs(away) > settings.standingTurn ? damp(away, held, 14, dt) : away)
    } else {
      const way = wrap(real - yaw)
      player.backwards = !player.swimming && abs(way) > (player.backwards ? 1.75 : 2.05)
      const along = player.backwards ? wrap(way + PI) : way
      const target = yaw + clamp(along, -settings.movingTurn, settings.movingTurn)
      facing += wrap(target - facing) * (1 - exp(-14 * dt))
    }
    turned = real
    runner.rotation.y = facing
  }

  // Where the pose has put the eyes, measured from the runner's feet. It is taken from the
  // neck and chest, so glances and nods don't count.
  function findEyes(yaw) {
    head.updateWorldMatrix(true, false)
    up.set(0, 1, 0).transformDirection(head.parent.matrixWorld)
    ahead.set(0, 0, -1).transformDirection(head.parent.matrixWorld)
    goal
      .setFromMatrixPosition(head.matrixWorld)
      .addScaledVector(up, settings.aboveNeck)
      .addScaledVector(ahead, settings.ahead)
      .sub(pos)
    // Tipped square to a steep hill, the chest comes between the eyes and the way ahead, so
    // they lean out past it.
    if (powerState.surfTime) {
      const tipped = sin(yaw) * up.x + cos(yaw) * up.z
      goal.addScaledVector(ahead, settings.hillCrane * smoothstep(tipped, 0.3, 0.8))
    }
  }

  // The lens draws from a little in front of the eyes. This is how far off its corners are, so
  // with this much room no part of the picture can start inside something.
  function room(spare = 0.04) {
    const tall = Math.tan((camera.fov * PI) / 360)
    return mechanics.camera.near.eyes * hypot(1, tall, tall * camera.aspect) + spare
  }

  // Afloat, the eyes stay on top of the water. If the runner goes under, so do they.
  function float() {
    if (!water.wet(eye.x, eye.z)) return
    const surface = water.waterAt(eye.x, eye.z),
      above = Math.max(eye.y, surface + settings.overWater)
    eye.y = lerp(eye.y, above, smoothstep(eye.y - surface, -0.2, 0))
  }

  // In a crash the ragdoll has the view: it looks wherever the face does, whichever way up,
  // and the player gets it back when they respawn.
  function tumble(dt) {
    head.updateWorldMatrix(true, false)
    head.getWorldQuaternion(face)
    up.set(0, 1, 0).applyQuaternion(face)
    ahead.set(0, 0, -1).applyQuaternion(face)
    eye
      .setFromMatrixPosition(head.matrixWorld)
      .addScaledVector(up, settings.crashEyes[0])
      .addScaledVector(ahead, settings.crashEyes[1])
    // Knocks to the head are taken with a little weight. It catches up within a few frames.
    if (fresh) gaze.copy(face)
    else gaze.slerp(face, 1 - exp(-(calm.matches ? 7 : 28) * dt))
    camera.quaternion.copy(gaze)
    // It starts from where the view was a moment ago.
    jolt = fresh ? 0 : thrown ? Math.max(0, jolt - dt / 0.12) : 1
    eye.lerp(from.copy(pos).add(offset), jolt)
    // Face down, it stops just above whatever they've landed on. Rough rock and trim stand a
    // little proud of the shapes used for this. Lava takes the eyes down with the head, and has
    // closed over the view by then.
    if (!player.crash.burning) {
      float()
      chase.keepClear(eye, room(0.1))
    }
    camera.position.copy(eye)
    camera.near = mechanics.camera.near.eyes
    thrown = true
    fresh = false
  }

  function place(dt, taken) {
    if (player.crash) return tumble(dt)
    // Back on their feet, somewhere else.
    if (thrown) fresh = true
    thrown = false
    const { yaw } = player
    findEyes(yaw)
    const standing = !player.climb && !powerState.dash && !powerState.surfTime && speed() < 0.4
    // A portal takes the view and brings it back without moving the eyes at all.
    const resting =
      taken ||
      (standing &&
        !powerState.hover &&
        (player.swimming || (player.ground && player.slidePose < 0.1)))
    // At rest the eyes hold one spot, however the body fidgets.
    steady = fresh ? +resting : damp(steady, resting ? 1 : 0, 9, dt)
    // Coming up from a plunge they're still higher out of the shoulders than when afloat.
    const height = player.swimming ? Math.max(settings.afloat, goal.y - 0.1) : settings.height
    from.set(-sin(yaw) * settings.ahead, height, -cos(yaw) * settings.ahead)
    goal.lerp(from, smoothstep(steady, 0, 1))
    // Strides and trembling are smoothed away. Rolls, dives and tumbles are followed closely.
    const rate = powerState.hover
      ? 4
      : powerState.dash || powerState.surfTime
        ? 22
        : player.ground && !player.climb && player.slidePose < 0.1
          ? 6
          : 11
    if (fresh) offset.copy(goal)
    else offset.lerp(goal, 1 - exp(-rate * dt))

    // Steps up and down are climbed smoothly, and the body is drawn along with the eyes.
    const { stepUp } = settings
    const rest = player.ground ? clamp(player.camY - pos.y, -stepUp, stepUp) : 0
    lift = fresh || player.ground ? rest : damp(lift, 0, 16, dt)
    eye.copy(pos).add(offset)
    eye.y += lift - player.impact * settings.landingDip

    // Each step dips the view as the foot takes the weight, and sways it over that foot.
    const pace = speed()
    const stepping =
      player.ground &&
      !player.climb &&
      !player.swimming &&
      !player.flight &&
      !powerState.hover &&
      !powerState.dash &&
      player.slidePose < 0.1 &&
      !calm.matches
    const stride = stepping ? smoothstep(pace, 0.3, 3) : 0
    striding = fresh ? stride : damp(striding, stride, stride ? 8 : 12, dt)
    const racing = powerState.surfTime > 0
    const bob =
      striding *
      (racing
        ? settings.superRunBob
        : lerp(settings.walkBob, settings.sprintBob, smoothstep(pace, 3, 13)))
    const swing = sin(player.phase)
    eye.y += bob * (0.5 - swing * swing)
    const sway = bob * settings.sway * swing
    eye.x += cos(yaw) * sway
    eye.z -= sin(yaw) * sway

    // The follow camera's usual angle looks a little down on the runner. From here that is level.
    const { bankPitch, tiltPose, tilt } = chase
    const look = player.pitch - settings.level - bankPitch * 0.82
    const angle = clamp(
      powerState.dash || tiltPose > 0.01 ? lerp(look, -tilt, tiltPose) : look,
      -1.5,
      1.5,
    )
    // The last of the way down goes further than it does from outside, to the runner's feet.
    const down = settings.lookDown * smoothstep(angle, 0.35, 1.02)
    // Looking down brings the eyes forward over the chest, so the legs and feet are in view.
    // Leaning back in a slide they're over the collar, so they start out further forward.
    const crane =
      settings.crane * smoothstep(player.pitch, 0.3, 1.15) +
      settings.slideCrane * (1 - 0.6 * smoothstep(player.pitch, 0.3, 1.15)) * player.slidePose
    eye.x -= sin(yaw) * crane
    eye.z -= cos(yaw) * crane

    // Leaning past a corner or under a deck mustn't put the eyes inside it.
    spot.set(pos.x, eye.y, pos.z)
    let open = 1
    while (open > 0 && chase.obstructed(from.lerpVectors(spot, eye, open))) open -= 0.25
    clear = fresh || open < clear ? open : damp(clear, open, 8, dt)
    eye.lerpVectors(spot, eye, Math.max(0, clear))
    if (!player.climb)
      eye.y = Math.max(eye.y, chase.height(eye.x, eye.z) + mechanics.camera.near.tight * 1.5)
    chase.keepClear(eye, room())
    float()

    // Lean with the body in turns, along walls and in a fall.
    const side = wrap(runner.rotation.y - yaw)
    const banked = body.rotation.z * cos(side) - body.rotation.x * sin(side) * 0.5
    const lean = clamp(banked * settings.roll, -0.3, 0.3)
    const wanted = calm.matches || steady > 0.5 ? 0 : lean
    roll = fresh ? wanted : damp(roll, wanted, 6, dt)

    if (arriving > 0) {
      // The tour ends behind the runner, and moves in from there.
      arriving = Math.max(0, arriving - dt / 0.6)
      const k = smoothstep(arriving, 0, 1)
      eye.lerp(camera.position, k)
      camera.rotation.set(lerp(-angle, camera.rotation.x, k), yaw, roll * (1 - k), 'YXZ')
    } else {
      const tip = settings.bobRoll * striding * swing * (racing ? 1.6 : 1)
      const nod = racing ? settings.superRunNod * striding * (0.5 - swing * swing) : 0
      camera.rotation.set(-Math.min(1.5, angle + down) + nod, yaw, roll - tip, 'YXZ')
    }
    camera.position.copy(eye)
    camera.near = mechanics.camera.near.eyes
    gaze.copy(camera.quaternion)
    fresh = false
  }

  return {
    get on() {
      return on
    },
    // Decided once a frame, before anything is drawn. Some moments keep the outside view:
    // tours, portal cutaways, and a wall hit, which leaves no runner to look out of.
    begin({ away, touring, taken }) {
      const was = on
      on = controls.firstPerson && !away && !touring && !player.crash?.burst
      if (touring) arriving = 1
      // A portal brings the view straight back to their eyes.
      else if (!on || taken) arriving = 0
      // Nothing of a turn or a lean carries over a respawn.
      if ((on && !was) || player.placed) fresh = true
      player.placed = false
      if (!on) player.backwards = false
      return on
    },
    turnView,
    turnBody,
    place,
    // Whether the view has finished moving in from the follow camera, and no longer needs it.
    get settled() {
      return on && !arriving
    },
    // How close the camera is to being inside the head.
    get inside() {
      return on && arriving < 0.35
    },
    // The head would fill the view, so it's left out of the picture. This comes after its
    // shadow has been cast, and is undone straight away.
    hideHead() {
      if (!on) return
      if (this.inside) head.scale.setScalar(1e-4)
      if (lift && !player.crash) {
        drawnLift = pos.y
        pos.y += lift
      }
    },
    restore() {
      if (turned !== null) runner.rotation.y = turned
      if (drawnLift !== null) pos.y = drawnLift
      turned = drawnLift = null
      head.scale.setScalar(1)
    },
  }
}
