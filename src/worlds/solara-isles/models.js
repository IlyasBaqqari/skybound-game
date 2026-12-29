import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { rounded } from '../../core/shapes.js'
import { dyed, inSteps } from '../shared/tokens.js'
const { cos, sin, PI } = Math

// One solid wedge per collectible. All locations share the vertex positions
// and normals. Only the colour buffer changes between fruit varieties.
// `arc` and `corner` are how finely the rind and the soft corners are curved.
export const sliceGeometry = () =>
  inSteps(
    sliceShape({ arc: 24, corner: 6, layers: 3 }),
    sliceShape({ arc: 12, corner: 2, layers: 1 }),
    sliceShape({ arc: 6, corner: 1, layers: 1, glints: false }),
  )
function sliceShape({ arc, corner, layers, glints = true }) {
  const parts = [],
    tones = []
  function slab(shape, depth, bevel, shade, cream, curveSegments = corner) {
    const part = toCreasedNormals(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: bevel > 0.02 ? layers : 1,
        curveSegments,
      }),
      0.7,
    )
    part.translate(0, 0, -depth / 2)
    parts.push(part.translate(0, 0.33, 0).rotateZ(-0.29))
    tones.push([shade, cream])
  }
  function half(r, offset) {
    const shape = new T.Shape()
    shape.absarc(0, offset, r, PI, 2 * PI, false)
    shape.closePath()
    return shape
  }
  slab(half(0.728, 0), 0.27, 0.044, 0.55, 0, arc)
  slab(half(0.679, -0.018), 0.342, 0.013, 1, 0.89, arc)
  for (let i = 0; i < 6; i++) {
    const mid = PI + ((i + 0.5) * PI) / 6
    const point = (radius, offset) => [
      radius * cos(mid + offset),
      radius * sin(mid + offset) - 0.047,
    ]
    // A plump segment with soft corners.
    const shape = rounded(
      [point(0.077, 0), point(0.57, -0.19), point(0.6, 0), point(0.57, 0.19)],
      0.07,
    )
    slab(shape, 0.37, 0.03, i % 2 ? 1 : 0.82, 0)
    // Small juice glints on both faces.
    if (!glints) continue
    const glint = new T.Shape()
    glint.moveTo(...point(0.34, -0.08))
    glint.lineTo(...point(0.46, -0.095))
    glint.lineTo(...point(0.49, -0.045))
    glint.lineTo(...point(0.404, -0.02))
    glint.closePath()
    slab(glint, 0.44, 0.002, 1, 0.56)
  }
  const pith = new T.Color(0xfff2bc)
  return dyed(parts, (i, tint) => {
    const [shade, cream] = tones[i]
    return tint.multiplyScalar(shade).lerp(pith, cream)
  })
}
