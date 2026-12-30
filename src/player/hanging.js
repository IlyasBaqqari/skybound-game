import * as T from 'three'
import { parachuteOpening } from './parachute-opening.js'

const { lerp, damp, clamp, smoothstep } = T.MathUtils
const { sin, max, min } = Math

// How the body and canopy move against each other in flight. Under a canopy the wing tips
// first and the runner swings after it, like a weight on a string. In the wingsuit the whole
// body banks and pitches. Nothing here changes where the runner goes.
export function createHanging({ body, canopy, dome, poses, calm }) {
  // Each value gathers speed towards its goal and swings a little past.
  const weight = (pull, drag) => ({ at: 0, speed: 0, pull, drag })
  const wing = { roll: weight(150, 22), pitch: weight(38, 6.4) },
    man = { roll: weight(26, 5.4), pitch: weight(24, 5.2) },
    suit = { pitch: weight(34, 8.6), push: weight(26, 8.4) }
  const all = [wing, man, suit].flatMap(Object.values)
  function swing(w, goal, dt) {
    w.speed += ((goal - w.at) * w.pull - w.speed * w.drag) * dt
    w.at += w.speed * dt
    return w.at
  }
  // Where the lines meet the harness, and the runner's waist while flying flat.
  const harness = new T.Vector3(0, 1.47, 0.02),
    waist = new T.Vector3(0, 0.95, 0),
    level = new T.Vector3(0, 1.276, -0.922),
    // How the body was held as the parachute came out.
    launch = new T.Vector3(),
    tilted = new T.Euler(),
    from = new T.Vector3(),
    turned = new T.Vector3()
  // Out of the backpack and back again: how far out, and how full of air.
  const air = weight(64, 10.4)
  air.at = 1
  let out = 1,
    age = 9,
    closing = 0,
    hung = 0,
    flare = 0,
    clock = 0,
    stirred = 0,
    belly = 0,
    reach = 0,
    load = 0,
    thrown = false,
    left = { out: 1, full: 1 }
  const pulls = [0, 0]

  // Keep `point` of an object at `at`, however it's turned and scaled.
  function pin(object, point, at) {
    object.position
      .copy(at)
      .sub(turned.copy(point).multiply(object.scale).applyEuler(object.rotation))
  }

  // A canopy shoots out of the backpack behind the runner, fills, then swings overhead.
  function open() {
    for (const w of [...Object.values(wing), ...Object.values(man)]) w.at = w.speed = 0
    pulls.fill(0)
    flare = closing = age = out = 0
    air.at = air.speed = 0
    stirred = 2.4
    hung = 1
    thrown = false
    wing.pitch.at = 1.02
  }

  // The wingsuit's parachute takes longer. It's thrown, trails out along the way they came and
  // fills there, while the suit flies on.
  function release() {
    open()
    hung = reach = load = 0
    thrown = true
  }
  // `t` runs from 0 to 1 while it opens. This follows glide(), which has set the body.
  function stream(t, speed, drop) {
    const opening = parachuteOpening(t)
    ;({ out, reach, load } = opening)
    air.at = opening.full
    stirred = 2.4
    // As it fills it hauls the shoulders up and back.
    body.rotation.x += 0.4 * load
    pin(body, waist, from)
    launch.copy(harness).applyEuler(body.rotation).add(body.position)
    wing.pitch.at = Math.atan2(speed, max(drop, 0.1))
    dome.rotation.set(wing.pitch.at, 0, 0)
    pin(dome, harness, launch)
  }
  // Full of air, it swings overhead and the runner drops upright beneath it.
  function fill() {
    tilted.copy(body.rotation)
    out = air.at = 1
    air.speed = calm.matches ? 0 : 2.6
    if (!calm.matches) man.pitch.speed = 2.3
    reach = load = 0
    thrown = false
  }
  // Let the air out, drop it back, and zip it into the backpack. `landed` gives it a moment
  // longer to sink behind the runner.
  function close(shown, landed) {
    if (calm.matches) return
    shown.visible = true
    closing = landed ? 0.52 : 0.4
    age = 0
    // It may not have been all the way out.
    left = { out, full: min(1, air.at) }
    pulls.fill(0)
  }
  function settle(dt) {
    if (!closing) return
    const shown = dome.visible ? dome : canopy
    age += dt
    if (!shown.visible || age >= closing) {
      shown.visible = false
      closing = 0
      out = air.at = 1
      air.speed = 0
      return
    }
    const done = age / closing
    air.at = left.full * (1 - smoothstep(done, 0, 0.7))
    out = left.out * (1 - max(0, (done - 0.42) / 0.58) ** 2.4)
    wing.pitch.at = lerp(wing.pitch.at, 1.12, 1 - Math.exp(-dt * 9))
    wing.roll.at *= Math.exp(-dt * 8)
    shown.rotation.set(wing.pitch.at, 0, wing.roll.at)
    pin(shown, harness, harness)
  }
  function begin() {
    for (const w of all) w.at = w.speed = 0
    hung = flare = belly = reach = load = 0
    thrown = false
    suit.pitch.at = -1.33
  }

  // Flying flat. `open` runs from 0 to 1 as the suit is pulled taut. Pushing forward points
  // the body down into a dart, further for a `steep` dive, and pulling back lifts the chest
  // into the wind. `banked` is how far over they are, and `roll` how far they're trying to be.
  function glide(dt, amount, roll, banked, push, steep) {
    clock += dt
    const e = smoothstep(amount, 0, 1),
      lean = clamp(swing(suit.push, clamp(push, -1, 1) * e, dt), -1.1, 1.1),
      dive = max(0, -lean),
      slow = max(0, lean)
    const pitch = swing(suit.pitch, -1.33 - (0.52 + 0.6 * steep) * dive + 0.36 * slow, dt)
    // A dive rolls right over to carve its wide turns. A slow wide suit stays flatter and
    // swings its nose round instead.
    const most = 0.78 + 0.24 * dive - 0.2 * slow,
      swivel = 0.26 + 0.26 * slow - 0.08 * dive,
      bank = banked * most * e,
      lead = clamp(roll * e - bank / most, -1, 1)
    // Banking turns the body about its own length. The nose dips and leads it into the turn.
    body.rotation.set((pitch - 0.07 * Math.abs(bank)) * e, bank, -bank * swivel)
    from.copy(waist).lerp(level, e)
    pin(body, waist, from)
    poses.wingsuit(amount, {
      roll: bank / Math.max(0.78, most),
      lead,
      push: lean,
      time: clock,
      grab: reach,
      load,
    })
    belly = slow - dive
  }

  // Hanging under the glider or parachute. `room` is the height left to fall.
  function hang(dt, roll, banked, push, room) {
    clock += dt
    if (closing) {
      closing = 0
      out = air.at = 1
    }
    age += dt
    // The bundle is thrown clear on its lines before the air catches it.
    const was = air.at
    if (dome.visible) swing(air, 1, dt)
    else if (age < 1.6) {
      out = 1 - (1 - min(1, age / 0.26)) ** 2.6
      swing(air, age > 0.13 ? 1 : 0, dt)
      // The runner is pulled up short as it fills, and their legs swing on ahead.
      if (was < 0.55 && air.at >= 0.55 && !calm.matches) man.pitch.speed += 2.3
    } else out = air.at = 1
    const round = dome.visible,
      ease = calm.matches ? 0 : 1
    hung = damp(hung, 1, 8, dt)
    stirred = damp(stirred, 0, 2.2, dt)
    flare = damp(flare, 1 - smoothstep(room, 0.8, 4.2), 7, dt)
    const drift = ease * 0.028 * sin(clock * 1.25),
      bob = ease * 0.03 * sin(clock * 0.93 + 1)
    const shown = round ? dome : canopy,
      tip = swing(wing.roll, -banked * (round ? 0.2 : 0.4) + drift, dt),
      dive = swing(wing.pitch, push * (round ? 0.09 : 0.13) + 0.12 * flare, dt)
    // The runner follows the wing late, and swings back when it speeds away.
    const lean = swing(man.roll, tip * 1.05 - wing.roll.speed * 0.1, dt),
      kick = swing(man.pitch, push * 0.2 + bob + 0.16 * flare - wing.pitch.speed * 0.05, dt)
    shown.rotation.set(dive, 0, tip)
    from.copy(harness).lerp(launch, 1 - hung)
    pin(shown, harness, from)
    // Coming out of the suit, the body falls upright as the parachute takes its weight.
    body.rotation.set(
      lerp(tilted.x, kick, hung),
      lerp(tilted.y, 0, hung),
      lerp(tilted.z, lean, hung),
    )
    pin(body, harness, from)
    for (const [i, k] of [-1, 1].entries())
      pulls[i] = damp(pulls[i], clamp(max(0, k * roll) * 0.8 + flare * 0.95, 0, 1), 9, dt)
    poses.canopy(pulls, { roll: lean, flare, push, time: clock, still: calm.matches, hung })
  }
  // How the cloth stirs: each handle, how hard it's loaded, and how much it moves.
  const stir = (speed) => [
    pulls[0],
    pulls[1],
    clamp(-wing.roll.speed * 0.06, -0.15, 0.15) * Math.sign(wing.roll.at || 1) +
      stirred * 0.06 +
      max(0, air.at - 1) * 1.6,
    calm.matches ? 0 : 0.7 + 0.3 * smoothstep(speed, 6, 22) + stirred * 0.8,
    out,
    air.at,
  ]
  return {
    begin,
    open,
    release,
    stream,
    fill,
    close,
    settle,
    glide,
    hang,
    stir,
    // How full of air the wingsuit is: under 0 in a dart, over 0 held wide.
    get belly() {
      return belly
    },
    // Whether they're holding the handles, once it's open and until it's packed away.
    get gripped() {
      return !closing && !thrown
    },
  }
}
