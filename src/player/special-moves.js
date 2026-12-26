import { waterline } from '../worlds/highland-park/valley.js'

// These modes can consume a whole simulation tick before ground movement.
export function createSpecialMoves({
  actor,
  progress,
  recovery,
  charging,
  dashStep,
  flightGearControls,
  swim,
  collectRings,
  surf,
}) {
  const { player, powerState, abilities } = actor
  const { session, race } = progress
  const { requestRespawn } = recovery
  const { hoverStep, bankJump, tickBank, releasePower } = charging
  const { openGlider, openPreparedSuit, shapeSuit, fly } = flightGearControls
  const { rideRamp } = surf

  function stepPower(dt, dx, dz) {
    tickBank(dt)
    if (powerState.hover && !bankJump(dx || dz)) {
      if (abilities.auto) player.yaw = abilities.auto.angle
      hoverStep(dt)
      if (abilities.auto && abilities.charge >= abilities.duration - 1e-8) releasePower('auto')
      return true
    }
    if (powerState.dash) {
      dashStep(dx, dz)
      return true
    }
    return false
  }

  function stepSpecial(dt, x, z, dx, dz) {
    if (stepPower(dt, dx, dz)) return true
    openPreparedSuit()
    shapeSuit(dt)
    if (powerState.autoChute && player.vy <= 0) openGlider()
    if (player.swimming) {
      if (session.mode && !session.studioBlank && !race.won) {
        requestRespawn(true)
        return true
      }
      swim(dt, dx, dz)
      if (race.won) player.camY = Math.max(player.camY, waterline)
      collectRings()
      return true
    }
    if (player.flight) {
      powerState.leap = false
      fly(dt, x, z)
      if (!player.crash) collectRings()
      return true
    }
    return rideRamp(dt, dx, dz)
  }
  return { stepSpecial }
}
