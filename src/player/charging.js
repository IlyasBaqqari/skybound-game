import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { chime } from '../effects/sound.js'

export function createCharging({
  park,
  powerState,
  pos,
  player,
  avatar,
  abilities,
  collision,
  collectRings,
  session,
  transition,
  portal,
  cancelHold,
  feedback,
  race,
  startSurf,
  chargeFX,
  endSurf,
  plotDash,
}) {
  const { body, runner, limbs } = avatar
  const { localPlatforms, inside, HEAD_HEIGHT } = collision

  const JUMP_HEIGHT = 2.1675
  // Starting a charge arrests a fall. Upward velocity finishes its arc.

  function holdPower() {
    park.reset()
    powerState.hover = {
      x: pos.x,
      z: pos.z,
      base: pos.y,
      rise: Math.max(0, player.vy),
      vx: player.vx,
      vz: player.vz,
      from: player.ground,
    }
    player.ground = null
    player.vx =
      player.vy =
      player.vz =
      player.wallTime =
      player.grace =
      player.buffer =
      player.edgeTime =
      player.kickLock =
        0
    player.pivot = null
    powerState.autoChute = powerState.boostJump = false
    body.rotation.x = body.rotation.z = 0
  }

  function hoverStep(dt) {
    const h = powerState.hover
    h.rise = Math.max(0, h.rise - 24 * dt)
    h.base += h.rise * dt
    const lift =
      abilities.armed === 'dash'
        ? (h.from ? 0.85 : 0) +
          (h.from ? 3.35 : JUMP_HEIGHT) *
            T.MathUtils.smoothstep(abilities.charge, 0, abilities.duration)
        : 0
    let nextY = h.base + lift
    // A charged rise must respect the same overhead arches as a normal jump.
    for (const p of localPlatforms()) {
      if (p.bottom === undefined || !inside(p) || pos.y + HEAD_HEIGHT > p.bottom + 0.001) continue
      if (nextY + HEAD_HEIGHT >= p.bottom) {
        nextY = p.bottom - HEAD_HEIGHT
        h.rise = 0
      }
    }
    pos.set(h.x, nextY, h.z)
    player.apex = Math.max(player.apex, pos.y)
    runner.rotation.y = player.yaw
    player.camY = T.MathUtils.damp(player.camY, pos.y, 9, dt)
    for (const { arm, leg, k } of limbs) {
      arm.rotation.set(-0.25, 0, k * (0.68 + 0.38 * abilities.fraction))
      leg.rotation.x = k * 0.26
    }
    collectRings()
  }

  abilities.onStage = (stage) => {
    chargeFX.step(stage)
    if (abilities.armed === 'jump') chime(...(stage === 1 ? [330] : [494, 740]))
    else chime(...(stage === 1 ? [392] : [587, 880]))
  }
  abilities.onRefuse = (reason) => feedback(reason, 0.9, true)

  // Four seconds of light gravity, on the ground or in the air.
  function pressFlow() {
    if (
      !abilities.full ||
      powerState.flowTime > 0 ||
      session.paused ||
      transition.wipe ||
      player.crash ||
      player.swimming ||
      player.flight ||
      race.won ||
      portal.busy
    )
      return
    abilities.points = 0
    powerState.flowTime = mechanics.flow.chargeTime
    powerState.floating = !player.ground
    race.started = true
    chime(523, 659, 784)
    feedback('Flow Charge', 0.9, true)
  }

  function pressJump() {
    if (
      powerState.hover &&
      !abilities.auto &&
      !session.paused &&
      !transition.wipe &&
      !portal.busy
    ) {
      cancelHold()
      feedback('Cancelled', 0.42)
      return
    }
    if (
      !session.paused &&
      !transition.wipe &&
      !player.crash &&
      !player.flight &&
      !powerState.hover &&
      !portal.busy &&
      !powerState.dash
    )
      player.buffer = 0.19
  }

  function firmFooting() {
    const floor = player.ground
    return !!floor && !['ramp', 'tree', 'pad', 'surf'].includes(floor.kind)
  }

  function pressPower(source = 'keyboard') {
    if (
      park.riding ||
      !abilities.armed ||
      session.paused ||
      transition.wipe ||
      player.crash ||
      player.climb ||
      player.flight ||
      powerState.dash ||
      powerState.hover ||
      portal.busy
    )
      return
    if (abilities.armed === 'surf') {
      const { duration, tidalLiftDuration } = mechanics.superRun
      const capacity = session.mode === 16 ? tidalLiftDuration : duration
      if (powerState.surfTime >= capacity) return
      abilities.spend()
      race.started = true
      startSurf(capacity)
      return
    }
    if (player.swimming) return
    // Super Jump needs firm footing. Super Dash can also start in the air.
    if (abilities.armed === 'jump' && !firmFooting()) {
      feedback('Super Jump needs solid ground', 0.8, true)
      return
    }
    powerState.powerHold = source
    abilities.charge = 0
    holdPower()
    hoverStep(0)
  }

  function releasePower(source = powerState.powerHold) {
    if (!powerState.hover || source !== powerState.powerHold || abilities.charge === null) return
    if (portal.cinematic) {
      powerState.deferredRelease = true
      return
    }
    if (session.paused || transition.wipe) return
    if (!abilities.auto && !abilities.chargeStage) {
      cancelHold()
      feedback('Hold longer', 0.5)
      return
    }
    powerState.powerHold = null
    const kind = abilities.armed,
      amount = abilities.distance,
      fraction = abilities.fraction
    const h = powerState.hover
    powerState.hover = null
    abilities.charge = null
    chargeFX.fire(kind, fraction)
    abilities.burst(kind)
    const assisted = abilities.auto
    if (session.mode === 13 && powerState.surfTime) endSurf()
    if (!assisted) {
      abilities.spend()
    } else {
      player.yaw = assisted.angle
      for (const other of abilities.items)
        if (other.pad && other.pad === assisted.target) other.receive = true
      abilities.auto = null
    }
    player.buffer = player.grace = player.edgeTime = player.wallTime = 0
    // Each fired move owns a new fall, even during a long drop.
    player.apex = pos.y
    if (kind === 'jump') {
      // A short charge keeps some of the approach. A full one takes a fresh line.
      const carry = fraction < 1 ? 0.35 : 0
      player.vx = h.vx * carry
      player.vz = h.vz * carry
      player.vy = Math.sqrt(mechanics.superJump.launchFactor * amount) + 0.1
      powerState.boostJump = true
    } else {
      powerState.dash = plotDash(amount, player.yaw)
      runner.rotation.y = player.yaw
      player.vy = 0
    }
    collectRings()
  }
  return { holdPower, hoverStep, pressFlow, pressJump, pressPower, releasePower }
}
