import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { firmFloor } from './collision.js'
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
  dashTilt,
}) {
  const { body, runner, limbs } = avatar
  const { localPlatforms, inside, HEAD_HEIGHT } = collision

  const JUMP_HEIGHT = 2.1675
  // Whether the current or banked charge began during a Flow Charge.
  let begunInFlow = false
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
    powerState.autoChute = powerState.boostJump = powerState.leap = false
    body.rotation.x = body.rotation.z = 0
  }

  function hoverStep(dt) {
    const h = powerState.hover
    h.rise = Math.max(0, h.rise - mechanics.gravity.normal * dt)
    h.base += h.rise * dt
    const lift =
      abilities.armed === 'dash'
        ? (h.from ? 0.85 : 0) +
          (h.from ? 3.35 : JUMP_HEIGHT) *
            T.MathUtils.smoothstep(abilities.charge, 0, mechanics.superDash.chargeTime)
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
    body.rotation.x = T.MathUtils.damp(body.rotation.x, dashTilt(), 14, dt)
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
    abilities.flowing = true
    powerState.flowTime = mechanics.flow.chargeTime
    powerState.floating = !player.ground && !powerState.hover?.from
    race.started = true
    chime(523, 659, 784)
    feedback('Flow Charge', 0.9, true)
  }

  function pressJump() {
    if (
      (powerState.hover || powerState.airCharge) &&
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
      powerState.airCharge ||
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
    if (powerState.banked && abilities.armed === 'jump') {
      launchBanked()
      return
    }
    // Super Jump needs firm footing. Super Dash can also start in the air.
    if (abilities.armed === 'jump' && !firmFloor(player.ground)) {
      // At badge level III a second jump can charge while the first one flies.
      if (abilities.level('jump') > 2 && powerState.boostJump && !player.ground) {
        powerState.powerHold = source
        powerState.airCharge = true
        begunInFlow = powerState.flowTime > 0
        // The charge replaces a paraglider queued for the top of the jump.
        powerState.autoChute = false
        abilities.charge = 0
        return
      }
      feedback('Super Jump needs solid ground', 0.8, true)
      return
    }
    if (powerState.hoverSpent && !player.ground) {
      feedback('Land before charging again', 0.8, true)
      return
    }
    powerState.powerHold = source
    const { ground } = player
    abilities.lent = abilities.items.some(
      ({ kind, pad }) => pad && pad === ground && kind === abilities.armed,
    )
    abilities.charge = 0
    begunInFlow = powerState.flowTime > 0
    holdPower()
    hoverStep(0)
  }

  function launch(height) {
    player.vy = Math.sqrt(mechanics.superJump.launchFactor * height) + 0.1
    powerState.boostJump = true
    powerState.flowJump = begunInFlow && powerState.flowTime > 0
  }

  // Badge level III: moving off after a full charge banks it for a few seconds.
  // The player has to stand still at full charge first, so holding a direction
  // while charging never banks by accident.
  function bankJump(moving) {
    const h = powerState.hover
    if (abilities.auto || abilities.armed !== 'jump' || abilities.level('jump') < 3) return false
    if (abilities.chargeStage < 2) return false
    if (!moving) h.still = true
    if (!moving || !h.still) return false
    powerState.hover = powerState.powerHold = null
    abilities.charge = null
    abilities.lent = false
    player.ground = h.from
    powerState.banked = mechanics.superJump.bankTime
    feedback('Jump banked', 0.8, true)
    return true
  }
  function tickBank(dt) {
    if (!powerState.banked) return
    powerState.banked = Math.max(0, powerState.banked - dt)
    if (powerState.banked) return
    abilities.spend()
    feedback('Banked jump lost', 0.9, true)
  }
  function launchBanked() {
    powerState.banked = 0
    abilities.spend()
    abilities.burst('jump')
    chargeFX.fire('jump', 1)
    player.ground = null
    player.buffer = player.grace = player.edgeTime = player.wallTime = 0
    player.apex = pos.y
    powerState.leap = false
    launch(mechanics.superJump.stageTwoHeight)
    collectRings()
  }

  function releasePower(source = powerState.powerHold) {
    if (
      !(powerState.hover || powerState.airCharge) ||
      source !== powerState.powerHold ||
      abilities.charge === null
    )
      return
    if (portal.cinematic) {
      powerState.deferredRelease = true
      return
    }
    if (session.paused || transition.wipe) return
    if (player.climb || (!abilities.auto && !abilities.chargeStage)) {
      cancelHold()
      feedback('Hold longer', 0.5)
      return
    }
    powerState.powerHold = null
    const kind = abilities.armed,
      amount = abilities.distance,
      full = abilities.chargeStage === 2,
      strength = full ? 1 : 0.5
    const h = powerState.hover
    powerState.hover = null
    powerState.airCharge = false
    abilities.charge = null
    abilities.lent = false
    chargeFX.fire(kind, strength)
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
      // One charged in the air never stopped, so it keeps its speed.
      if (h) {
        const carry = full ? 0 : 0.35
        player.vx = h.vx * carry
        player.vz = h.vz * carry
      }
      launch(amount)
    } else {
      powerState.dash = plotDash(amount, player.yaw)
      runner.rotation.y = player.yaw
      player.vy = 0
    }
    collectRings()
  }
  return {
    holdPower,
    hoverStep,
    bankJump,
    tickBank,
    pressFlow,
    pressJump,
    pressPower,
    releasePower,
  }
}
