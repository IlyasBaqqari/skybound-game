import { mechanics } from '../core/mechanics.js'

// Flight and hard landings use clearance above the surface directly below.
// Fixed when the game loads, so changing these mid-game does nothing.
export const HARD_FALL = mechanics.falling.hardLanding,
  OPEN_SUIT = mechanics.flight.suitOpenTime,
  OPEN_CHUTE = mechanics.flight.chuteOpenTime
