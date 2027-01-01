import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { matter, sceneryMaterial } from '../../core/art.js'
import { clear, finish } from './materials.js'

// Placed pieces are painted by the same shader as the rest of the game, with
// a finish on top. They share three paints, so any of them can be merged.
const sizes = { position: 3, normal: 3, color: 3, facing: 4, matter: 1, finish: 3 }

// Give a model every attribute the paints read, and nothing else.
export function dress(geometry) {
  const { count } = geometry.attributes.position
  for (const name of Object.keys(geometry.attributes))
    if (!sizes[name]) geometry.deleteAttribute(name)
  for (const [name, size] of Object.entries(sizes))
    if (!geometry.attributes[name])
      geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(count * size), size))
  if (!geometry.index)
    geometry.setIndex(
      new T.BufferAttribute(
        Uint32Array.from({ length: count }, (_, i) => i),
        1,
      ),
    )
  return geometry
}
export const join = (list) => mergeGeometries(list.map(dress))

const paints = {}
const leafy = ({ attributes }) =>
  attributes.matter.array.some((kind) => kind === matter.leaf || kind === matter.blade)
// Pieces borrow these, so they are never thrown away with one.
export function paintFor(geometry, effect) {
  const name = effect === 'glass' ? 'glass' : leafy(geometry) ? 'leaves' : 'solid'
  if (!paints[name]) {
    const leaves = name !== 'solid',
      material = sceneryMaterial({ side: leaves ? T.DoubleSide : T.FrontSide }, leaves)
    paints[name] = clear(finish(material), name === 'glass')
    paints[name].userData.shared = true
  }
  return paints[name]
}

// Smooth the light across a triangle soup, and keep the edges sharper than
// `limit` crisp. Leaves are always smooth.
export function crease(geometry, limit = 0.76) {
  const { array: p } = geometry.attributes.position,
    kinds = geometry.attributes.matter?.array,
    count = p.length / 3,
    size = 2 ** Math.ceil(Math.log2(count * 2 + 1)),
    heads = new Int32Array(size).fill(-1),
    next = new Int32Array(count),
    faces = new Float32Array(count * 3),
    areas = new Float32Array(count),
    normals = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 3) {
    const a = i * 3,
      ux = p[a + 3] - p[a],
      uy = p[a + 4] - p[a + 1],
      uz = p[a + 5] - p[a + 2],
      vx = p[a + 6] - p[a],
      vy = p[a + 7] - p[a + 1],
      vz = p[a + 8] - p[a + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      area = Math.hypot(x, y, z) || 1e-9
    for (let k = i; k < i + 3; k++) {
      faces[k * 3] = x / area
      faces[k * 3 + 1] = y / area
      faces[k * 3 + 2] = z / area
      areas[k] = area
      const at = slot(k)
      next[k] = heads[at]
      heads[at] = k
    }
  }
  function slot(k) {
    const x = Math.round(p[k * 3] * 1000),
      y = Math.round(p[k * 3 + 1] * 1000),
      z = Math.round(p[k * 3 + 2] * 1000)
    return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1)
  }
  for (let k = 0; k < count; k++) {
    const o = k * 3,
      least = kinds?.[k] === matter.leaf ? -1 : limit
    let x = 0,
      y = 0,
      z = 0
    for (let n = heads[slot(k)]; n >= 0; n = next[n]) {
      const q = n * 3
      if (
        Math.abs(p[q] - p[o]) > 0.001 ||
        Math.abs(p[q + 1] - p[o + 1]) > 0.001 ||
        Math.abs(p[q + 2] - p[o + 2]) > 0.001 ||
        faces[q] * faces[o] + faces[q + 1] * faces[o + 1] + faces[q + 2] * faces[o + 2] < least
      )
        continue
      x += faces[q] * areas[n]
      y += faces[q + 1] * areas[n]
      z += faces[q + 2] * areas[n]
    }
    const long = Math.hypot(x, y, z)
    normals[o] = long ? x / long : faces[o]
    normals[o + 1] = long ? y / long : faces[o + 1]
    normals[o + 2] = long ? z / long : faces[o + 2]
  }
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  return geometry
}

// A copy of an original piece is kept as its own triangles, a metre across each way.
export function copyGeometry(model) {
  const geometry = new T.BufferGeometry()
  for (const name of ['position', 'color'])
    geometry.setAttribute(name, new T.Float32BufferAttribute(model[name], 3))
  return crease(dress(geometry))
}
