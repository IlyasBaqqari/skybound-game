import { MathUtils } from 'three'

const { smoothstep } = MathUtils
// When each part of opening the wingsuit's parachute happens, as shares of the whole move.
const stages = {
  // Both hands leave the wings and reach back to the pack.
  reach: [0, 0.18],
  // They throw the bundle clear and spread out to fly again.
  throw: [0.22, 0.42],
  // The wind drags the lines and the gathered cloth out behind.
  stream: [0.2, 0.6],
  // A little air gets in at the crown, then the rest rushes in down to the hem.
  sip: [0.48, 0.74],
  burst: [0.66, 1],
}
const through = (t, [from, to]) => Math.min(1, Math.max(0, (t - from) / (to - from)))

// `t` runs from 0 to 1 while the parachute opens. The body and the cloth both follow this, and
// it's only full at the very end, when it starts to slow the fall.
export function parachuteOpening(t) {
  const burst = through(t, stages.burst) ** 2.4
  return {
    reach: smoothstep(t, ...stages.reach) * (1 - smoothstep(t, ...stages.throw)),
    out: 1 - (1 - through(t, stages.stream)) ** 2.2,
    full: 0.2 * smoothstep(t, ...stages.sip) * (1 - burst) + burst,
    // How hard it pulls on the harness.
    load: burst,
  }
}
