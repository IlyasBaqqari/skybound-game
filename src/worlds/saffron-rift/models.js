import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const { cos, sin, PI, abs } = Math
import { umber } from './palette.js'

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

// Normalised models are instanced and dithered using the playground tree shader.
export function riftPlant(t, g, { mesh, rock, box }) {
  if (t === 0 || t === 1) {
    const h = t ? 0.68 : 0.77
    for (let i = 0; i < 5; i++)
      mesh(
        g,
        new T.CylinderGeometry(0.024, 0.039, h / 5 + 0.012, 7),
        i % 2 ? 0x9b5032 : 0xb66937,
        0.07 * (i / 4) ** 2,
        (h * (i + 0.5)) / 5,
        0,
      )
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4
      const leaf = rock(
        g,
        [0x117763, 0x25ab72, 0x7fc337, 0x438e4d][j % 4],
        0.07 + 0.15 * cos(a),
        h + 0.057 * sin(j * 4),
        0.15 * sin(a),
        0.25,
        0.04,
        0.082,
      )
      leaf.rotation.order = 'YXZ'
      leaf.rotation.y = -a
      leaf.rotation.z = 0.58 * sin(j * 4)
    }
    for (const k of [-1, 1]) rock(g, 0xde6720, 0.07 + k * 0.05, h - 0.06, 0.03, 0.048, 0.062, 0.048)
  } else if (t === 2) {
    mesh(g, new T.CylinderGeometry(0.08, 0.11, 0.8, 7), 0x238166, 0, 0.4, 0)
    for (const k of [-1, 1]) {
      box(g, 0x388d58, k * 0.13, 0.34 + k * 0.08, 0, 0.28, 0.12, 0.13)
      mesh(g, new T.CylinderGeometry(0.066, 0.08, 0.3, 6), 0x42a56d, k * 0.23, 0.48 + k * 0.08, 0)
    }
    rock(g, 0xff3e60, 0, 0.84, 0, 0.083, 0.08, 0.081)
  } else if (t === 3) {
    mesh(g, new T.CylinderGeometry(0.05, 0.13, 0.69, 6), umber, 0, 0.32, 0)
    for (const k of [-1, 0, 1])
      rock(g, k ? 0x568e44 : 0x92bc37, k * 0.27, 0.72 - abs(k) * 0.16, 0.09 * k, 0.46, 0.24, 0.41)
  } else if (t === 6 || t === 7) {
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4
      const v = mesh(
        g,
        new T.ConeGeometry(0.142, 0.75, 4),
        j % 2 ? (t === 6 ? 0x259e88 : 0xef7136) : 0x7ca04c,
        0.2 * cos(a),
        0.29,
        0.2 * sin(a),
      )
      v.rotation.order = 'YXZ'
      v.rotation.y = -a
      v.rotation.z = -0.6
    }
  } else if (t === 8) rock(g, 0xb56343, 0, 0.19, 0, 0.71, 0.47, 0.63)
  else
    for (let j = 0; j < 3; j++) {
      const m = mesh(
        g,
        new T.OctahedronGeometry(0.48),
        j % 2 ? 0x4ce3e6 : 0x9868c4,
        (j - 1) * 0.22,
        0.34,
        0,
      )
      m.scale.x = m.scale.z = 0.31
      m.rotation.z = (1 - j) * 0.37
    }
}
