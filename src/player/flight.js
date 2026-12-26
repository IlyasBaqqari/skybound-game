import { wingArms } from '../cosmetics/flight-gear.js'
import { atLava, lavaY } from '../worlds/solara-isles/isles.js'
import { mechanics } from '../core/mechanics.js'
import { OPEN_SUIT, OPEN_CHUTE, gravityFor } from './flight-limits.js'
import * as T from 'three'

export function createFlight({
  pos,
  platforms,
  collision,
  feedback,
  powerState,
  endSurf,
  player,
  canopy,
  suit,
  dome,
  ready,
  spread,
  equipment,
  abilities,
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
  const { height, grid } = surface
  const { runner, body, limbs } = avatar
  const { waterAt, deepWater } = water
  const { finishLanding } = landing

  function enoughHeight() {
    if (pos.y - below() > mechanics.flight.minHeight) return true
    feedback('Need over 10 m')
    return false
  }

  function openGlider() {
    powerState.autoChute = false
    if (!enoughHeight()) return
    if (powerState.surfTime) endSurf()
    powerState.boostJump = player.cutAway = false
    player.flight = 'chute'
    player.deploy = 0
    suit.visible = false
    canopy.scale.setScalar(0.01)
    canopy.visible = true
  }

  function canFly() {
    return (
      !player.ground &&
      !player.swimming &&
      !player.climb &&
      !powerState.hover &&
      !powerState.airCharge &&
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
    if (powerState.hover || powerState.dash || powerState.airCharge) return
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
      feedback(player.prepared ? 'Wingsuit ready · Leave the edge' : 'Wingsuit stowed', 1)
      return
    }
    if (!player.swimming && !player.climb)
      feedback(player.prepared ? 'Opens over 10 m' : 'Ready the wingsuit on the ground', 1)
  }

  // Drape the suit as a cape while it waits, pull it taut to fly, and let it
  // hang again under the parachute.
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let taut = 0,
    trail = 0,
    flutter = 0,
    moved = false
  function shapeSuit(dt) {
    ready.visible = player.prepared
    if (!player.flight) suit.visible = player.prepared
    if (!suit.visible) return
    const flying = player.flight && player.flight !== 'land'
    const speed = Math.hypot(player.vx, player.vz)
    const wind = flying ? 0 : Math.min(1.05, speed * 0.045 + Math.max(0, -player.vy) * 0.05)
    trail = T.MathUtils.damp(trail, wind, 7, dt)
    taut = flying ? Math.min(1, taut + dt / OPEN_SUIT) : Math.max(0, taut - dt * 3)
    flutter += dt
    moved = true
  }
  // The cloth is only for show, so it is shaped once for each picture.
  function drawSuit() {
    if (!moved || !suit.visible) return
    moved = false
    const speed = Math.hypot(player.vx, player.vz)
    const ripple = calm.matches ? 0 : Math.min(1, Math.hypot(speed, player.vy) / 24)
    spread(taut * taut * (3 - 2 * taut), trail, ripple, flutter)
  }

  // Whether a deck is still within reach: close ahead and just below, or under
  // the current arc. The suit waits for these, so it never spoils a normal hop.
  function deckAhead() {
    const speed = Math.hypot(player.vx, player.vz)
    const near = []
    for (const p of platforms) {
      const drop = pos.y - p.y
      if (drop < 0) continue
      const dx = p.x - pos.x,
        dz = p.z - pos.z
      const gap = Math.max(Math.abs(dx) - p.w / 2, Math.abs(dz) - p.d / 2)
      // Only these can meet the arc below.
      if (gap < speed * 1.21 + 1) near.push(p)
      if (drop > 20) continue
      if (inside(p)) return true
      if (drop > 8) continue
      const along = dx * player.vx + dz * player.vz
      if (gap < 9 && along > 0.4 * speed * Math.hypot(dx, dz)) return true
    }
    const gravity = gravityFor(powerState)
    let from = pos.y
    for (let t = 0.08; t < 1.21; t += 0.08) {
      const spot = { x: pos.x + player.vx * t, z: pos.z + player.vz * t }
      spot.y = pos.y + player.vy * t - (gravity / 2) * t * t
      if (spot.y <= height(spot.x, spot.z)) return t < 0.81
      for (const p of near) if (from >= p.y && spot.y <= p.y && inside(p, spot)) return true
      from = spot.y
    }
    return false
  }

  // A power chain keeps the suit folded, so it can't cut in between two powers.
  const chaining = () => session.mode && abilities.trialSlots > 1 && abilities.stack.length > 0

  // A ready suit opens by itself at the top of a jump into open air. Hops between
  // decks leave it folded.
  function openPreparedSuit() {
    if (!player.prepared || player.flight || player.vy > 0 || player.grace > 0 || !canFly()) return
    if (pos.y - below() <= mechanics.flight.minHeight || chaining() || deckAhead()) return
    if (powerState.surfTime) endSurf()
    powerState.boostJump = powerState.autoChute = player.cutAway = false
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
      if (
        pos.y - below() + (player.vy * player.vy) / (2 * gravityFor(powerState)) >
        mechanics.flight.minHeight
      )
        powerState.autoChute = true
      else feedback('Need over 10 m')
      return
    }
    openGlider()
  }

  function fly(dt, x, z) {
    player.deploy += dt
    if (player.flight === 'opening' && player.deploy >= OPEN_SUIT - 1e-8) player.flight = 'glide'
    if (player.flight === 'chute' && player.deploy >= OPEN_CHUTE - 1e-8) {
      player.flight = 'land'
      suit.visible = player.dome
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
    const { x: lastX, y: from, z: lastZ } = pos
    move('x', player.vx * dt)
    move('z', player.vz * dt)
    pos.y += player.vy * dt
    grid.volumeContact?.(pos, player, lastX, from, lastZ, dt)
    fieldFloor.y = height(pos.x, pos.z)
    let surface = fieldFloor
    for (const p of localPlatforms()) if (inside(p) && from >= p.y && p.y > surface.y) surface = p
    runner.rotation.y = player.yaw
    body.rotation.x = fromSuit ? -1.33 * open * (1 - brake) : 0
    body.position.y = fromSuit ? 1.05 * open * (1 - brake) : 0
    body.rotation.z = -roll * 0.35
    for (const { leg, arm, k } of limbs) {
      arm.rotation.set(0, 0, k * (wingArms + brake * 0.92))
      leg.rotation.set(0.2, 0, k * 0.18)
    }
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
      // An open parachute or glider has already broken the fall.
      const speedDrop = (player.vy * player.vy) / (2 * mechanics.gravity.normal)
      splash(player.flight === 'land' ? speedDrop : Math.max(player.apex - level, speedDrop))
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
      // Touching down before the suit is fully open is still an ordinary landing.
      if (player.flight !== 'land' && player.flight !== 'opening' && mechanics.falling.canCrash) {
        wreck()
        return
      }
      clearFlight(true)
      player.apex = pos.y
      finishLanding(surface)
    }
  }
  return { openGlider, openPreparedSuit, shapeSuit, drawSuit, canFly, useEquipment, fly }
}
