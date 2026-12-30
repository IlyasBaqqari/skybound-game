import { MathUtils } from 'three'
import { column } from './column.js'
import { kinds } from './particles.js'

const RINGS = 2,
  GLINTS = 16
// How strong a beam is nearby and from really far away, and the distances it builds up over.
const FAINT = 0.24,
  STRONG = 0.9,
  FAR = [250, 450]
// How many particles one beacon needs.
export const beaconParticles = RINGS + GLINTS

// The light that marks something worth finding: a wide shaft, with rings and glints that rise
// round whatever stands in it.
export function beacon(color, height = 1) {
  const beam = column(color)
  beam.scale.set(1.9, height, 1.9)
  return beam
}

// Beams stay faint until they're far enough away to need the help.
export const beamStrength = (distance) =>
  MathUtils.lerp(FAINT, STRONG, MathUtils.smoothstep(distance, ...FAR))

// `light` holds the colours of the rings and glints. The spot is the ground under the item.
export function drawBeacon(pool, { x, y, z }, time, light, alpha = 1) {
  for (let i = 0; i < RINGS; i++) {
    const t = (time * 0.4 + i / RINGS) % 1,
      fade = alpha * Math.min(1, 4 * t)
    pool.put(kinds.ring, x, y + 0.1, z, 0.8 + 1.1 * t, light.ring, fade, t, i, 1)
  }
  for (let i = 0; i < GLINTS; i++) {
    const a = i * 2.4 + time * 0.7,
      t = (time * 0.3 + i * 0.618) % 1,
      size = 0.15 * Math.sin(Math.PI * t)
    const from = 1.1 * Math.sin(a),
      to = 1.1 * Math.cos(a)
    pool.put(kinds.glint, x + from, y + 0.2 + 2.6 * t, z + to, size, light.glint, alpha)
  }
}
