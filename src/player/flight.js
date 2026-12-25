import { atLava, lavaY } from '../worlds/solara-isles/isles.js'
import { mechanics } from '../core/mechanics.js'
import { OPEN_SUIT, OPEN_CHUTE } from './flight-limits.js'
import * as T from 'three'

export function createFlight({
  pos,
  collision,
  feedback,
  powerState,
  endSurf,
  player,
  canopy,
  suit,
  session,
  portal,
  transition,
  recovery,
  gates,
  airSchool,
  fieldFloor,
  surface,
  avatar,
  water,
  splash,
  region,
  landing,
}) {
  const { below, move, localPlatforms, inside } = collision
  const { clearFlight, wreck } = recovery
  const { gateAt, gateLanding } = gates
  const { height } = surface
  const { runner, body, limbs } = avatar
  const { waterAt, deepWater } = water
  const { finishLanding } = landing

  function enoughHeight() {
    if (pos.y - below() > mechanics.flight.minHeight) return true
    feedback('Need over 10 m')
    return false
  }

  function openQuickChute() {
    powerState.autoChute = false
    if (!enoughHeight()) return
    if (powerState.surfTime) endSurf()
    powerState.boostJump = powerState.autoChute = false
    player.flight = 'land'
    player.deploy = OPEN_CHUTE
    player.vy = -3
    canopy.visible = true
    suit.visible = false
    canopy.scale.setScalar(1)
  }

  function canFly() {
    return (
      !player.ground &&
      !player.swimming &&
      !player.climb &&
      !powerState.hover &&
      !powerState.dash &&
      !player.crash &&
      !session.paused &&
      !portal.busy &&
      !transition.wipe
    )
  }

  function releaseGear() {
    // Only a fully opened glider brakes a lethal fall.
    if (player.flight === 'land') player.apex = pos.y
    clearFlight()
    player.cutAway = true
    player.grace = player.wallTime = player.buffer = 0
  }

  function toggleSuit() {
    if (session.mode === 27) return
    if (!canFly()) return
    if (player.flight === 'glide' || player.flight === 'opening') {
      releaseGear()
      feedback('Suit closed')
      return
    }
    if (!enoughHeight()) return
    if (player.flight) releaseGear()
    if (powerState.surfTime) endSurf()
    powerState.boostJump = powerState.autoChute = player.cutAway = false
    player.flight = 'opening'
    player.deploy = 0
    suit.visible = true
    canopy.visible = false
    if (Math.hypot(player.vx, player.vz) > 2) player.yaw = Math.atan2(-player.vx, -player.vz)
  }

  function toggleGlider() {
    if (session.mode === 28) return
    if (!canFly()) return
    if (player.flight === 'land' || player.flight === 'chute') {
      releaseGear()
      feedback('Glider closed')
      return
    }
    if (powerState.boostJump && player.vy > 0) {
      if (powerState.autoChute) {
        powerState.autoChute = false
        return
      }
      // A queued glider still checks the actual surface at the apex.
      if (pos.y - below() + (player.vy * player.vy) / 48 > mechanics.flight.minHeight)
        powerState.autoChute = true
      else feedback('Need over 10 m')
      return
    }
    if (!enoughHeight()) return
    if (powerState.boostJump) {
      openQuickChute()
      return
    }
    if (powerState.surfTime) endSurf()
    // Q can open the canopy from free fall as well as from the suit.
    player.cutAway = false
    player.flight = 'chute'
    player.deploy = 0
    canopy.scale.setScalar(0.01)
    canopy.visible = true
  }

  function fly(dt, x, z) {
    player.deploy += dt
    if (player.flight === 'opening' && player.deploy >= OPEN_SUIT - 1e-8) player.flight = 'glide'
    if (player.flight === 'chute' && player.deploy >= OPEN_CHUTE - 1e-8) {
      player.flight = 'land'
      suit.visible = false
    }
    const open = player.flight === 'opening' ? player.deploy / OPEN_SUIT : 1
    const brake = player.flight === 'land' ? 1 : 0
    const falling = player.flight === 'chute' && !suit.visible
    const roll = T.MathUtils.clamp(x, -1, 1)
    player.yaw -= roll * dt * (1.65 - brake * 0.45)
    const fromSuit = suit.visible
    const { wingsuitSpeed, gliderSpeed, speedLean, wingsuitSink, gliderSink, sinkLean } =
      mechanics.flight
    const glide = gliderSpeed - speedLean * z
    const speed = fromSuit ? (wingsuitSpeed - speedLean * z) * (1 - brake) + glide * brake : glide
    if (!falling) {
      player.vx = T.MathUtils.damp(player.vx, -Math.sin(player.yaw) * speed, 5, dt)
      player.vz = T.MathUtils.damp(player.vz, -Math.cos(player.yaw) * speed, 5, dt)
    }
    // Reduce sink on low approaches so a late opening or a wide turn
    // doesn't compound into a missed final landing. Never gain altitude.
    let sink = (-wingsuitSink + sinkLean * z) * (1 - brake) - gliderSink * brake

    const airTarget = session.mode && gateAt()
    if (airTarget && (airSchool() || airTarget.dive) && player.flight !== 'opening') {
      const distance = Math.hypot(airTarget.x - pos.x, airTarget.z - pos.z)
      const deficit = airTarget.y + distance * 0.29 - pos.y
      const relief = T.MathUtils.smoothstep(deficit, 2, 13)
      sink *= 1 - 0.5 * relief
    }
    player.vy = falling
      ? player.vy - mechanics.gravity.normal * dt
      : player.flight === 'opening'
        ? player.vy - mechanics.gravity.wingsuitOpening * dt
        : T.MathUtils.damp(player.vy, sink, 5, dt)
    const from = pos.y
    move('x', player.vx * dt)
    move('z', player.vz * dt)
    pos.y += player.vy * dt
    fieldFloor.y = height(pos.x, pos.z)
    let surface = fieldFloor
    for (const p of localPlatforms()) if (inside(p) && from >= p.y && p.y > surface.y) surface = p
    runner.rotation.y = player.yaw
    body.rotation.x = fromSuit ? -1.33 * open * (1 - brake) : 0
    body.position.y = fromSuit ? 1.05 * open * (1 - brake) : 0
    body.rotation.z = -roll * 0.35
    for (const { leg, arm, k } of limbs) {
      arm.rotation.set(0, 0, k * (1.62 + brake * 0.92))
      leg.rotation.set(0.2, 0, k * 0.18)
    }
    suit.scale.setScalar(Math.max(0.001, open * (1 - brake)))
    // The gathered canopy stays visibly narrow until the landing check switches.
    if (player.flight === 'land') canopy.scale.setScalar(1)
    else if (player.flight === 'chute') {
      const t = player.deploy / OPEN_CHUTE,
        spread = 0.07 + 0.52 * t * t
      canopy.scale.set(spread, 0.34 + 0.63 * Math.sqrt(t), spread)
    }
    player.camY = T.MathUtils.damp(player.camY, pos.y, 12, dt)
    if (surface.y < pos.y) surface = gateLanding(from) || surface
    const level = waterAt(pos.x, pos.z)
    if (pos.y <= level && surface.y < level && deepWater(pos.x, pos.z)) {
      splash(Math.max(player.apex - level, (player.vy * player.vy) / 48))
      return
    }
    if (
      mechanics.lava.burns &&
      region.isles &&
      !region.studioBlank &&
      atLava(pos.x, pos.z) &&
      pos.y <= lavaY
    )
      return
    if (pos.y <= surface.y) {
      pos.y = surface.y
      if (player.flight !== 'land' && mechanics.falling.canCrash) {
        wreck()
        return
      }
      clearFlight()
      player.apex = pos.y
      finishLanding(surface)
    }
  }
  return { openQuickChute, canFly, toggleSuit, toggleGlider, fly }
}
