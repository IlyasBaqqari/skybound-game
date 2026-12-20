import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const { cos, sin, PI } = Math

// One solid wedge per collectible. All locations share the vertex positions
// and normals. Only the colour buffer changes between fruit varieties.
export function sliceGeometry() {
  const parts = [],
    tones = []
  function slab(shape, depth, bevel, shade, cream) {
    const part = new T.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 8,
    })
    part.translate(0, 0, -depth / 2)
    parts.push(part)
    tones.push([part.attributes.position.count, shade, cream])
  }
  function half(r, offset) {
    const shape = new T.Shape()
    shape.absarc(0, offset, r, PI, 2 * PI, false)
    shape.closePath()
    return shape
  }
  slab(half(0.728, 0), 0.27, 0.044, 0.55, 0)
  slab(half(0.679, -0.018), 0.342, 0.013, 1, 0.89)
  for (let i = 0; i < 6; i++) {
    const mid = PI + ((i + 0.5) * PI) / 6
    const point = (radius, offset) => [
      radius * cos(mid + offset),
      radius * sin(mid + offset) - 0.047,
    ]
    const shape = new T.Shape()
    shape.moveTo(...point(0.077, 0))
    shape.lineTo(...point(0.54, -0.179))
    shape.lineTo(...point(0.576, -0.14))
    shape.lineTo(...point(0.59, 0))
    shape.lineTo(...point(0.576, 0.14))
    shape.lineTo(...point(0.54, 0.179))
    shape.closePath()
    slab(shape, 0.38, 0.019, i % 2 ? 1 : 0.82, 0)
    // Tiny faceted juice glints on both faces.
    const glint = new T.Shape()
    glint.moveTo(...point(0.34, -0.08))
    glint.lineTo(...point(0.46, -0.095))
    glint.lineTo(...point(0.49, -0.045))
    glint.lineTo(...point(0.404, -0.02))
    glint.closePath()
    slab(glint, 0.424, 0.002, 1, 0.56)
  }
  const body = mergeGeometries(parts).translate(0, 0.33, 0).rotateZ(-0.29)
  const pith = new T.Color(0xfff2bc)
  return (tint) => {
    const fruit = new T.BufferGeometry()
    for (const name of ['position', 'normal']) fruit.setAttribute(name, body.getAttribute(name))
    const colors = new Float32Array(body.attributes.position.count * 3)
    let index = 0
    for (const [count, shade, cream] of tones) {
      const c = new T.Color(tint).multiplyScalar(shade).lerp(pith, cream)
      for (let i = 0; i < count; i++) c.toArray(colors, 3 * index++)
    }
    return fruit.setAttribute('color', new T.BufferAttribute(colors, 3))
  }
}
export function plantIsles(t, g, kit, palm) {
  const { box, rock, mesh } = kit
  if (t < 2) return palm(t, g, kit)
  if (t < 6) {
    box(g, 0x844534, 0, 0.33, 0, 0.083, 0.68, 0.081)
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4
      rock(
        g,
        t === 3 ? 0xe9466f : t === 4 ? 0x72b92d : t === 5 ? 0x147950 : 0x339858,
        0.22 * sin(a),
        0.69 + 0.11 * (i % 3),
        0.22 * cos(a),
        0.33,
        0.235,
        0.31,
      )
      if (t === 4) rock(g, 0xff8f12, 0.29 * sin(a), 0.56, 0.29 * cos(a), 0.055, 0.065, 0.055)
    }
    return
  }
  if (t === 8) {
    rock(g, 0x665366, 0, 0.22, 0, 0.64, 0.46, 0.57)
    return
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4
    const leaf = mesh(g, new T.ConeGeometry(0.13, 0.86, 5), i % 2 ? 0x209660 : 0x95c838, 0, 0.28, 0)
    leaf.rotation.order = 'YXZ'
    leaf.rotation.y = a
    leaf.rotation.z = 0.89
    if (t !== 6)
      rock(g, t === 7 ? 0xff4769 : 0xffb613, 0.21 * cos(a), 0.58, 0.21 * sin(a), 0.14, 0.17, 0.14)
  }
}
