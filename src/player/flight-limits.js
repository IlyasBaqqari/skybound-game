import { mechanics } from '../core/mechanics.js'

// Flight and hard landings use clearance above the surface directly below.
// Fixed when the game loads, so changing these mid-game does nothing.
export const HARD_FALL = mechanics.falling.hardLanding,
  OPEN_SUIT = mechanics.flight.suitOpenTime,
  OPEN_CHUTE = mechanics.flight.chuteOpenTime

export function gravityFor({ surfTime, flowTime, floating }) {
  const { normal, flowCharge, superRun } = mechanics.gravity
  if (surfTime > 0) return superRun
  return flowTime || floating ? flowCharge : normal
}
// Light gravity lifts a Super Jump higher but lands it just as softly, so the
// drop it can take grows to match. Ordinary falls keep the same limit.
export function hardFall(powerState) {
  if (!powerState.boostJump) return HARD_FALL
  return HARD_FALL * Math.max(1, mechanics.gravity.normal / gravityFor(powerState))
}
