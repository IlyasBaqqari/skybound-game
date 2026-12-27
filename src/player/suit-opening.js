import { MathUtils } from 'three'

const { smoothstep } = MathUtils
// When each part of opening the wingsuit happens, as shares of the whole move.
const stages = {
  // Both hands reach behind and take hold of the cape's edges.
  reach: [0, 0.16],
  hold: [0.06, 0.2],
  // They whip out wide, and the cloth streams off them.
  whip: [0.2, 0.44],
  // The heels kick up, and the loose corners fly down and clip on to them.
  kick: [0.24, 0.46],
  clip: [0.4, 0.58],
  // The legs snap straight and pull it all tight.
  snap: [0.56, 0.74],
}
const during = (t, [from, to]) => smoothstep(t, from, to)

// `t` runs from 0 to 1 while the suit opens. The body and the cloth both follow this, so the
// corners always meet the hands and heels.
export function suitOpening(t) {
  const whip = during(t, stages.whip),
    snap = during(t, stages.snap),
    since = Math.max(0, t - stages.snap[0] - 0.06)
  return {
    reach: during(t, stages.reach) * (1 - whip),
    whip,
    kick: during(t, stages.kick) * (1 - snap),
    snap,
    // How firmly each end of the cloth is attached.
    hands: during(t, stages.hold),
    heels: during(t, stages.clip),
    // Loose cloth fills like a sail between the two, then twangs as it pulls tight.
    billow: Math.sin(Math.PI * smoothstep(t, 0.2, 0.66)),
    twang: Math.exp(-since * 8) * Math.sin(since * 27) * (1 - t) * 2.6,
  }
}
