import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const { PI } = Math

export function coinShape() {
  const pieces = []
  function add(g, tint) {
    const part = g.index ? g.toNonIndexed() : g
    part.deleteAttribute('uv')
    const v = new Float32Array(part.attributes.position.count * 3)
    const c = new T.Color(tint)
    for (let i = 0; i < v.length; i += 3) c.toArray(v, i)
    part.setAttribute('color', new T.BufferAttribute(v, 3))
    pieces.push(part)
  }
  add(new T.CylinderGeometry(0.51, 0.51, 0.14, 20).rotateX(PI / 2), 0xbdbdbd)
  for (const k of [-1, 1]) {
    add(new T.TorusGeometry(0.466, 0.058, 5, 20).translate(0, 0, k * 0.063), 0xffffff)
    add(new T.OctahedronGeometry(0.285).scale(0.8, 1.13, 0.22).translate(0, 0, k * 0.083), 0xffffff)
  }
  return mergeGeometries(pieces)
}
