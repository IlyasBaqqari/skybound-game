import { gravityFor } from '../player/flight-limits.js'
import { placeFlow } from './flow-text.js'
import { createIdle } from './idle.js'
import { hasLagoon } from '../worlds/solara-isles/wave-park.js'
import { drawPowerButton, drawPractice, drawTarget, drawFlight, drawFeedback } from './hud.js'

export function createInstruments({
  actor,
  terrain,
  progress,
  collections,
  runIncline,
  gates,
  trials,
  showDashAim,
  camera,
  collision,
  flightGearControls,
  effects,
  bolts,
  radarDisplay,
  equipment,
}) {
  const { player, powerState, pos, abilities } = actor
  const { region, park, water, fieldFloor, surface } = terrain
  const { session, race } = progress
  const { sliceAreas } = collections
  const { updateRadar } = radarDisplay
  const { gateAt } = gates
  const { below } = collision
  const { waterAt, deepWater, wet } = water
  const { canFly } = flightGearControls
  const { height } = surface

  const updateIdle = createIdle(player)

  function showAltitude(context, pull) {
    const floor = below()
    const surfaceLevel = waterAt(pos.x, pos.z)
    const elevated = player.ground && player.ground !== fieldFloor
    drawFlight(context, {
      deploy: player.deploy,
      autoChute: powerState.autoChute,
      vy: player.vy,
      gravity: gravityFor(powerState),
      item: equipment.current,
      prepared: player.prepared,
      dome: player.dome,
      flowReady: abilities.full && !powerState.flowTime,
      swimming: player.swimming,
      crash: player.crash,
      pull,
      canFly: canFly(),
      y: pos.y,
      clearance: pos.y - floor,
      surfaceLevel,
      afloat: deepWater(pos.x, pos.z) && floor === surfaceLevel,
      terrain: elevated
        ? Math.max(height(pos.x, pos.z), wet(pos.x, pos.z) ? surfaceLevel : -Infinity)
        : null,
    })
  }

  function hud() {
    placeFlow(camera, pos)
    updateIdle(Math.hypot(player.vx, player.vz) > 0.2)
    document.body.classList.toggle('aiming', !!powerState.hover)
    abilities.draw(
      player.yaw,
      player.chain,
      powerState.surfTime,
      powerState.surfSpan,
      runIncline(),
      powerState.flowTime,
      powerState.banked,
      pos,
    )
    drawPowerButton(abilities.armed, player.flight, abilities.auto)
    const gate = session.mode ? gateAt() : null
    const compact = matchMedia('(pointer:coarse),(max-width:650px)').matches
    const context = {
      mode: session.mode,
      gate,
      won: race.won,
      ground: player.ground,
      flight: player.flight,
      boostJump: powerState.boostJump,
      compact,
      usingPower: !!(powerState.hover || powerState.dash || powerState.airCharge),
    }
    drawPractice(context, {
      nextGate: race.nextGate,
      surfTime: powerState.surfTime,
      item: equipment.current,
      prepared: player.prepared,
      park,
      armed: abilities.armed,
      stack: abilities.stack,
      launch: !!player.ground?.waterStart && hasLagoon(session.mode),
      attempt: trials.attempt,
      worldIndex: region.worldIndex,
      descentLabel: trials.descent.label,
      climbSite: region.isles && player.ground?.climbRoute && sliceAreas[player.ground.climbRoute],
    })
    showDashAim()
    const pull = drawTarget({
      gate,
      pos,
      yaw: player.yaw,
      camera,
      crash: player.crash,
      flight: player.flight,
    })
    showAltitude(context, pull)
    drawFeedback({
      crash: player.crash,
      flowFlash: effects.flowFlash,
      action: effects.action,
      actionTime: effects.actionTime,
      surfTime: powerState.surfTime,
      runMessage: effects.runMessage,
    })
    for (const b of bolts) {
      b.o.position.y = b.y + 0.17 * Math.sin(performance.now() * 0.004)
      b.o.rotation.y = player.yaw + 0.4 * Math.sin(performance.now() * 0.003)
    }

    updateRadar()
  }
  return { hud }
}
