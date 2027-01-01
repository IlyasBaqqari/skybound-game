import { lavaLevel } from '../worlds/shared/lava.js'
import { mechanics } from '../core/mechanics.js'
import { OPEN_SUIT, canopyTime, gravityFor } from './flight-limits.js'
import { createHanging } from './hanging.js'
import { play } from '../effects/sound.js'
import * as T from 'three'

export function createFlight({
  pos,
  platforms,
  collision,
  feedback,
  notice,
  powerState,
  endSurf,
  player,
  canopy,
  suit,
  dome,
  ready,
  spread,
  gear,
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
  const { below, move, localPlatforms, inside, openLand, readGround, meetRoof } = collision
  const { clearFlight, wreck } = recovery
  const { gateAt, gateLanding } = gates
  const { height } = surface
  const { runner, body, poses } = avatar
  const { waterAt, deepWater } = water
  const { finishLanding } = landing

  function enoughHeight() {
    if (pos.y - below() > mechanics.flight.minHeight) return true
    refuse('Need over 10 m')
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
    canopy.visible = true
    hanging.open()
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

  // Packed away in play, the canopy zips back into the backpack. Anything that moves the
  // runner elsewhere hides it at once.
  function packAway(stow, landed) {
    const shown = canopy.visible ? canopy : dome.visible ? dome : null
    stow()
    if (shown && !player.crash && !player.flight) hanging.close(shown, landed)
  }

  function releaseGear() {
    // Only a fully opened glider brakes a lethal fall.
    if (player.flight === 'land') player.apex = pos.y
    packAway(clearFlight)
    player.cutAway = true
    player.grace = player.wallTime = player.buffer = 0
  }

  function refuse(why, seconds) {
    play('denied')
    notice(why, seconds)
  }

  // Q operates the one selected item. What it does depends on the item.
  function useEquipment() {
    if (session.paused || portal.busy || transition.wipe || player.crash) return
    if (powerState.hover || powerState.dash || powerState.airCharge) return
    const item = equipment.current
    if (item === 'glider') toggleGlider()
    else if (item === 'wingsuit') useWingsuit()
    else refuse(equipment.inLevel ? 'No equipment in this level' : 'No equipment selected', 0.8)
  }

  function useWingsuit() {
    if (player.dome) {
      refuse('Ride the parachute down', 0.8)
      return
    }
    if (player.flight) {
      openDome()
      return
    }
    if (player.ground) {
      player.prepared = !player.prepared
      notice(player.prepared ? 'Wingsuit ready · Leave the edge' : 'Wingsuit stowed', 1)
      return
    }
    if (!player.swimming && !player.climb)
      refuse(player.prepared ? 'Opens over 10 m' : 'Ready the wingsuit on the ground', 1)
  }

  // Drape the suit as a cape while it waits, pull it taut to fly, and let it
  // hang again under the parachute.
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const hanging = createHanging({ body, canopy, dome, poses, calm })
  let taut = 0,
    trail = 0,
    flutter = 0,
    moved = false
  function shapeSuit(dt) {
    flutter += dt
    if (!player.flight) hanging.settle(dt)
    ready.visible = player.prepared
    if (!player.flight) suit.visible = player.prepared
    if (!suit.visible) return
    const flying = player.flight && player.flight !== 'land'
    const speed = Math.hypot(player.vx, player.vz)
    const wind = flying ? 0 : Math.min(1.05, speed * 0.045 + Math.max(0, -player.vy) * 0.05)
    trail = T.MathUtils.damp(trail, wind, 7, dt)
    taut = flying ? Math.min(1, taut + dt / OPEN_SUIT) : Math.max(0, taut - dt * 3)
    moved = true
  }
  // The cloth is only for show, so it is shaped once for each picture.
  function drawSuit() {
    const speed = Math.hypot(player.vx, player.vz)
    if (canopy.visible || dome.visible) gear.stir(flutter, ...hanging.stir(speed))
    gear.tie(hanging.gripped)
    if (!moved || !suit.visible) return
    moved = false
    const ripple = calm.matches ? 0 : Math.min(1, Math.hypot(speed, player.vy) / 24)
    spread(taut, trail, ripple, flutter, hanging.belly)
  }

  // Whether a deck is still within reach: close ahead and just below, or under
  // the current arc. The suit waits for these, so it never spoils a normal hop.
  function deckAhead() {
    const speed = Math.hypot(player.vx, player.vz)
    const near = []
    for (const p of platforms) {
      // Sloping pieces count as ground, below.
      if (p.sloped) continue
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
      if (spot.y <= height(spot.x, spot.z, spot.y)) return t < 0.81
      for (const p of near) if (from >= p.y && spot.y <= p.y && inside(p, spot)) return true
      from = spot.y
    }
    return false
  }

  // A power chain keeps the suit folded, so it can't cut in between two powers.
  const chaining = () => abilities.inLevel && abilities.slots > 1 && abilities.stack.length > 0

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
    hanging.begin()
    if (Math.hypot(player.vx, player.vz) > 2) player.yaw = Math.atan2(-player.vx, -player.vz)
  }

  // There is no way back into the suit once the parachute is out.
  function openDome() {
    player.dome = true
    player.flight = 'chute'
    player.deploy = 0
    dome.visible = true
    hanging.release()
    feedback('Parachute', 0.6)
  }

  function toggleGlider() {
    if (!canFly()) {
      if (player.ground) refuse('Jump first, then open the paraglider', 1)
      return
    }
    if (player.flight === 'land' || player.flight === 'chute') {
      releaseGear()
      notice('Paraglider closed')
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
      else refuse('Need over 10 m')
      return
    }
    openGlider()
  }

  // The speed, sink and turn of the wingsuit for how far it's tipped, and how steeply.
  function suitFlight() {
    const { flight } = mechanics
    const { lean, steep } = player
    const { lerp } = T.MathUtils
    const blend = (level, dive, brake) => lerp(level, lean < 0 ? dive : brake, Math.abs(lean))
    return {
      speed: blend(
        flight.wingsuitSpeed,
        lerp(flight.diveSpeed, flight.steepSpeed, steep),
        flight.brakeSpeed,
      ),
      sink: blend(
        flight.wingsuitSink,
        lerp(flight.diveSink, flight.steepSink, steep),
        flight.brakeSink,
      ),
      turn: blend(flight.wingsuitTurn, flight.diveTurn, flight.brakeTurn),
    }
  }

  function fly(dt, x, z) {
    player.deploy += dt
    if (player.flight === 'opening' && player.deploy >= OPEN_SUIT - 1e-8) player.flight = 'glide'
    const opened = canopyTime(player.dome)
    if (player.flight === 'chute' && player.deploy >= opened - 1e-8) {
      player.flight = 'land'
      if (player.dome) hanging.fill()
      suit.visible = player.dome
    }
    const open = player.flight === 'opening' ? player.deploy / OPEN_SUIT : 1
    const brake = player.flight === 'land' ? 1 : 0
    const falling = player.flight === 'chute' && !suit.visible
    const roll = T.MathUtils.clamp(x, -1, 1)
    const fromSuit = suit.visible
    const tip = player.flight === 'opening' ? 0 : T.MathUtils.clamp(z, -1, 1)
    player.lean = T.MathUtils.damp(player.lean, tip, mechanics.flight.tipRate, dt)
    // Holding a dive, it follows the camera down.
    const down = tip < 0 ? T.MathUtils.smoothstep(player.pitch, ...mechanics.flight.steepView) : 0
    player.steep = T.MathUtils.damp(player.steep, down, mechanics.flight.tipRate, dt)
    // The bank has weight behind it, and the turn comes from the bank.
    const pull = fromSuit ? mechanics.flight.suitBank : mechanics.flight.canopyBank
    player.bankRate += ((roll - player.bank) * pull - 2 * player.bankRate) * pull * dt
    player.bank += player.bankRate * dt
    const suited = suitFlight()
    // Until the parachute is open, the suit flies on as before.
    const drift = player.dome && player.flight === 'land'
    player.yaw -= player.bank * dt * (drift ? 0.9 : fromSuit ? suited.turn : 1.65 - brake * 0.45)
    const { gliderSpeed, speedLean, gliderSink, domeSpeed, domeSink, settleRate } = mechanics.flight
    // Under the dome, neutral input falls straight and steering barely drifts.
    const glide = player.dome
      ? -domeSpeed * T.MathUtils.clamp(z, -1, 1)
      : gliderSpeed - speedLean * z
    const speed = fromSuit ? suited.speed * (1 - brake) + glide * brake : glide
    if (!falling) {
      player.vx = T.MathUtils.damp(player.vx, -Math.sin(player.yaw) * speed, settleRate, dt)
      player.vz = T.MathUtils.damp(player.vz, -Math.cos(player.yaw) * speed, settleRate, dt)
    }
    // Reduce sink on low approaches so a late opening or a wide turn
    // doesn't compound into a missed final landing. Never gain altitude, and
    // never soften a dive the player asked for.
    let sink = drift ? -domeSink : -suited.sink * (1 - brake) - gliderSink * brake

    const airTarget = session.mode && gateAt()
    if (!drift && airTarget && (airSchool() || airTarget.dive) && player.flight !== 'opening') {
      const distance = Math.hypot(airTarget.x - pos.x, airTarget.z - pos.z)
      const deficit = airTarget.y + distance * 0.29 - pos.y
      const relief = T.MathUtils.smoothstep(deficit, 2, 13)
      sink *= 1 - 0.5 * relief * (1 + Math.min(0, player.lean))
    }
    player.vy = falling
      ? player.vy - mechanics.gravity.normal * dt
      : player.flight === 'opening'
        ? player.vy - mechanics.gravity.wingsuitOpening * dt
        : T.MathUtils.damp(player.vy, sink, settleRate, dt)
    const { x: lastX, y: from, z: lastZ } = pos
    move('x', player.vx * dt)
    move('z', player.vz * dt)
    pos.y += player.vy * dt
    openLand.settle(lastX, from, lastZ)
    if (meetRoof(lastX, from, lastZ)) return
    readGround()
    let surface = fieldFloor
    for (const p of localPlatforms())
      if (!p.sloped && inside(p) && from >= p.y && p.y > surface.y) surface = p
    runner.rotation.y = player.yaw
    if (fromSuit && !brake) {
      hanging.glide(dt, open, roll, player.bank, z, player.steep)
      if (player.dome)
        hanging.stream(player.deploy / opened, Math.hypot(player.vx, player.vz), -player.vy)
    } else hanging.hang(dt, roll, player.bank, z, brake ? pos.y - surface.y : 99)
    player.camY = T.MathUtils.damp(player.camY, pos.y, 12, dt)
    if (surface.y < pos.y) surface = gateLanding(from) || surface
    const level = waterAt(pos.x, pos.z)
    if (pos.y <= level && surface.y < level && deepWater(pos.x, pos.z)) {
      // An open parachute or glider has already broken the fall.
      const speedDrop = (player.vy * player.vy) / (2 * mechanics.gravity.normal)
      packAway(
        () =>
          splash(player.flight === 'land' ? speedDrop : Math.max(player.apex - level, speedDrop)),
        true,
      )
      return
    }
    if (mechanics.lava.burns && pos.y <= lavaLevel(region, pos.x, pos.z)) return
    if (pos.y <= surface.y) {
      pos.y = surface.y
      // Touching down before the suit is fully open is still an ordinary landing.
      if (player.flight !== 'land' && player.flight !== 'opening' && mechanics.falling.canCrash) {
        wreck()
        return
      }
      packAway(() => clearFlight(true), true)
      player.apex = pos.y
      finishLanding(surface)
    }
  }
  return { openGlider, openPreparedSuit, shapeSuit, drawSuit, canFly, useEquipment, fly }
}
