import { mechanics } from '../core/mechanics.js'

// Flight and hard landings use clearance above the surface directly below.
// Fixed when the game loads, so changing these mid-game does nothing.
export const HARD_FALL = mechanics.falling.hardLanding,
  OPEN_SUIT = mechanics.flight.suitOpenTime,
  OPEN_CHUTE = mechanics.flight.chuteOpenTime

export function gravityFor({ surfTime, coasting, flowTime, floating, boostJump, flowJump }) {
  const { normal, flowCharge, superRun } = mechanics.gravity
  // A Super Jump keeps the gravity it launched with. Only one charged and
  // launched during a Flow Charge is light.
  if (boostJump) return flowJump && mechanics.flow.liftsSuperJump ? flowCharge : normal
  if (surfTime > 0 || coasting) return superRun
  return flowTime || floating ? flowCharge : normal
}
// Light gravity lands more softly, so it allows a longer drop.
export function hardFall(powerState) {
  return gravityFor(powerState) < mechanics.gravity.normal
    ? mechanics.falling.lightLanding
    : HARD_FALL
}
