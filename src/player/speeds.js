import { mechanics } from '../core/mechanics.js'

// Fixed reference speeds. The jump curve, swimming and Super Run's exit use
// these, so tuning how fast the player runs leaves them alone.
export const WALK = mechanics.movement.walk,
  RUN = mechanics.movement.run
