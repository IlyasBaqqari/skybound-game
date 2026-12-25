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
  dome,
  equipment,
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

  // The suit hangs like a short cape while it waits.
  const FOLDED = 0.42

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

  // Q operates the one selected item. What it does depends on the item.
  function useEquipment() {
    if (session.paused || portal.busy || transition.wipe || player.crash) return
    if (powerState.hover || powerState.dash) return
    const item = equipment.current
    if (item === 'glider') toggleGlider()
    else if (item === 'wingsuit') useWingsuit()
    else if (session.mode) feedback('No equipment on this course', 0.8)
    else feedback('No equipment selected', 0.8)
  }

  function useWingsuit() {
    if (player.dome) {
      feedback('Ride the parachute down', 0.8)
      return
    }
    if (player.flight) {
      openDome()
      return
    }
    if (player.ground) {
      player.prepared = !player.prepared
      suit.visible = player.prepared
      suit.scale.setScalar(FOLDED)
      feedback(player.prepared ? 'Wingsuit ready · Leave the edge' : 'Wingsuit stowed', 1)
      return
    }
    if (!player.swimming && !player.climb)
      feedback(player.prepared ? 'Opens over 10 m' : 'Ready the wingsuit on the ground', 1)
  }

  // A ready suit opens by itself once the player is falling from a real height.
  function openPreparedSuit() {
    if (!player.prepared || player.flight || player.vy > 0 || !canFly()) return
    if (pos.y - below() <= mechanics.flight.minHeight) return
    if (powerState.surfTime) endSurf()
    powerState.boostJump = powerState.autoChute = player.cutAway = player.prepared = false
    player.flight = 'opening'
    player.deploy = 0
    suit.visible = true
    canopy.visible = dome.visible = false
    if (Math.hypot(player.vx, player.vz) > 2) player.yaw = Math.atan2(-player.vx, -player.vz)
  }

  // There is no way back into the suit once the parachute is out.
  function openDome() {
    player.dome = true
    player.flight = 'chute'
    player.deploy = 0
    dome.scale.setScalar(0.01)
    dome.visible = true
    feedback('Parachute', 0.6)
  }

  function toggleGlider() {
    if (!canFly()) {
      if (player.ground) feedback('Jump first, then open the paraglider', 1)
      return
    }
    if (player.flight === 'land' || player.flight === 'chute') {
      releaseGear()
      feedback('Paraglider closed')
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
    player.yaw -= roll * dt * (player.dome ? 0.9 : 1.65 - brake * 0.45)
    const fromSuit = suit.visible
    const { wingsuitSpeed, gliderSpeed, speedLean, wingsuitSink, gliderSink, sinkLean } =
      mechanics.flight
    const { domeSpeed, domeSink } = mechanics.flight
    const drift = player.dome && player.flight === 'land'
    // Under the dome, neutral input falls straight and steering barely drifts.
    const glide = player.dome
      ? -domeSpeed * T.MathUtils.clamp(z, -1, 1)
      : gliderSpeed - speedLean * z
    const speed = fromSuit ? (wingsuitSpeed - speedLean * z) * (1 - brake) + glide * brake : glide
    if (!falling) {
      player.vx = T.MathUtils.damp(player.vx, -Math.sin(player.yaw) * speed, 5, dt)
      player.vz = T.MathUtils.damp(player.vz, -Math.cos(player.yaw) * speed, 5, dt)
    }
    // Reduce sink on low approaches so a late opening or a wide turn
    // doesn't compound into a missed final landing. Never gain altitude.
    let sink = drift ? -domeSink : (-wingsuitSink + sinkLean * z) * (1 - brake) - gliderSink * brake

    const airTarget = session.mode && gateAt()
    if (!drift && airTarget && (airSchool() || airTarget.dive) && player.flight !== 'opening') {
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
    if (player.dome) {
      const t = Math.min(1, player.flight === 'land' ? 1 : player.deploy / OPEN_CHUTE)
      dome.scale.set(0.12 + 0.88 * t * t, 0.3 + 0.7 * Math.sqrt(t), 0.12 + 0.88 * t * t)
    } else if (player.flight === 'land') canopy.scale.setScalar(1)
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
    if (mechanics.lava.burns && region.isles && atLava(pos.x, pos.z) && pos.y <= lavaY) return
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
  return { openQuickChute, openPreparedSuit, canFly, useEquipment, fly }
}
