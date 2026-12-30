import { mechanics } from '../core/mechanics.js'

// Flight and hard landings use clearance above the surface directly below.
// Fixed when the game loads, so changing these mid-game does nothing.
export const HARD_FALL = mechanics.falling.hardLanding,
  OPEN_SUIT = mechanics.flight.suitOpenTime,
  OPEN_CHUTE = mechanics.flight.chuteOpenTime,
  OPEN_DOME = mechanics.flight.domeOpenTime

// How long the canopy takes to open: the wingsuit's parachute, or else the paraglider.
export const canopyTime = (dome) => (dome ? OPEN_DOME : OPEN_CHUTE)

// How far the wingsuit travels at this speed after its parachute is called for: all the time
// it takes to open, and then while it slows down.
export const parachuteCarry = (speed) => speed * (OPEN_DOME + 1 / mechanics.flight.settleRate)

export function gravityFor({ surfTime, coasting, flowTime, floating, boostJump }) {
  const { normal, flowCharge, superRun } = mechanics.gravity
  const flowing = flowTime > 0 || floating
  // A Flow Charge lightens a Super Jump like any other jump. A Super Run doesn't.
  if (boostJump) return flowing && mechanics.flow.liftsSuperJump ? flowCharge : normal
  if (surfTime > 0 || coasting) return superRun
  return flowing ? flowCharge : normal
}
// Light gravity lands more softly, so it allows a longer drop.
export function hardFall(powerState) {
  return gravityFor(powerState) < mechanics.gravity.normal
    ? mechanics.falling.lightLanding
    : HARD_FALL
}
