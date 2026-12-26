import * as T from 'three'
import { cast } from '../core/art.js'

// The runner as thirteen rounded strokes: joint, start and end. Their widths are in the
// shader. Every surface works out its own shadow from these, so it wraps over steps and
// slopes and there's no extra picture to draw.
const strokes = [
  ['head', [-0.1, 0.27, 0], [0.1, 0.27, 0]],
  ['torso', [-0.17, 0.41, 0], [0.17, 0.41, 0]],
  ['torso', [-0.12, 0.08, 0], [0.12, 0.08, 0]],
]
for (const k of [0, 1])
  strokes.push(
    ['upper', [0, 0, 0], [0, -0.25, 0], k],
    ['fore', [0, 0, 0], [0, -0.36, 0], k],
    ['thigh', [0, 0, 0], [0, -0.3, 0], k],
    ['shin', [0, 0, 0], [0, -0.22, 0], k],
    ['foot', [0, -0.07, 0.05], [0, -0.07, -0.16], k],
  )

export function castShadow({ body, limbs, joints }) {
  const light = new T.Vector3(),
    across = new T.Vector3(),
    along = new T.Vector3(),
    at = new T.Vector3()
  const lines = strokes.map(([joint, a, b, k]) => ({
    joint: k === undefined ? joints[joint] : limbs[k][joint],
    ends: [new T.Vector3(...a), new T.Vector3(...b)],
  }))
  // The runner's own materials are left out, so it never falls on its caster.
  body.traverse(({ material }) => {
    if (material?.isMeshStandardMaterial) material.defines.ART_RUNNER = ''
  })
  return (shown, feet, from) => {
    cast[3] = shown ? 1 : 0
    if (!shown) return
    body.updateWorldMatrix(true, true)
    light.copy(from).normalize()
    across.set(light.z, 0, -light.x).normalize()
    along.crossVectors(light, across)
    feet.toArray(cast, 0)
    across.toArray(cast, 4)
    along.toArray(cast, 8)
    light.toArray(cast, 12)
    let i = 16
    for (const { joint, ends } of lines)
      for (const end of ends) {
        at.copy(end).applyMatrix4(joint.matrixWorld).sub(feet)
        cast[i++] = at.dot(across)
        cast[i++] = at.dot(along)
      }
  }
}
