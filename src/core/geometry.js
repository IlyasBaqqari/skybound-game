import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { boulder, crown, orb } from './shapes.js'
import { matter, matterOf, sceneryMaterial } from './art.js'

export function createGeometry() {
  const random = { seed: 11 }
  function resetSeed() {
    random.seed = 233
  }
  const rand = () => (random.seed = (random.seed * 16807) % 2147483647) / 2147483647
  const orange = 0xec6438,
    navy = 0x1f3a4a,
    white = 0xf8f1e3,
    mint = 0x4fe0c0
  const materials = new Map()

  // Loose pieces keep a shared paint per colour. Batching turns them into one
  // surface that knows what each piece is made of.
  function mesh(parent, geo, c, x, y, z) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.82 }))
    const obj = new T.Mesh(geo, materials.get(c))
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }

  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }

  function box(g, c, x, y, z, w, h, d, r = 0) {
    return mesh(
      g,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    )
  }

  // Say what a piece is made of when its colour would not give it away.
  function of(kind, obj) {
    obj.userData.matter = matter[kind]
    return obj
  }

  // A rounded form. Greenery comes out leafy, stone chipped, the rest smooth.
  function rock(g, c, x, y, z, w, h, d) {
    const kind = matterOf(c, true)
    const shape = kind === matter.leaf ? crown : kind === matter.stone ? boulder : orb
    const o = mesh(g, shape(), c, x, y, z)
    o.userData.matter = kind
    o.scale.set(w, h, d)
    return o
  }

  function leaves(g, c, x, y, z, w, h, d) {
    const o = mesh(g, crown(), c, x, y, z)
    o.userData.matter = matter.leaf
    o.scale.set(w, h, d)
    return o
  }

  const scale = new T.Vector3()
  function finish(o, inverse) {
    const { geometry } = o
    const geom = new T.BufferGeometry()
    const position = geometry.attributes.position.clone(),
      count = position.count
    geom.setAttribute('position', position)
    if (geometry.attributes.normal) geom.setAttribute('normal', geometry.attributes.normal.clone())
    geom.setIndex(
      geometry.index ? [...geometry.index.array] : Array.from({ length: count }, (_, i) => i),
    )
    if (!geometry.attributes.normal) geom.computeVertexNormals()
    const kind = o.userData.matter ?? matterOf(o.material.color.getHex())
    const facing = new Float32Array(count * 4)
    if (geometry.type === 'BoxGeometry') {
      const { width, height, depth } = geometry.parameters,
        { uv } = geometry.attributes
      o.getWorldScale(scale)
      const w = width * Math.abs(scale.x),
        h = height * Math.abs(scale.y),
        d = depth * Math.abs(scale.z)
      for (let i = 0; i < count; i++) {
        const side = Math.floor(i / 4),
          across = side < 2 ? d : w,
          up = side === 2 || side === 3 ? d : h
        facing.set(
          [(uv.getX(i) - 0.5) * across, (uv.getY(i) - 0.5) * up, across / 2, up / 2],
          i * 4,
        )
      }
    }
    geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
    const colors = new Float32Array(count * 3)
    const tints = geometry.attributes.shade
    for (let i = 0; i < count; i++) {
      o.material.color.toArray(colors, i * 3)
      if (tints) for (let k = 0; k < 3; k++) colors[i * 3 + k] *= tints.getX(i)
      if (kind === matter.leaf)
        facing.set([position.getX(i), position.getY(i), position.getZ(i), 0], i * 4)
    }
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    geom.setAttribute('facing', new T.BufferAttribute(facing, 4))
    geom.setAttribute('matter', new T.BufferAttribute(new Float32Array(count).fill(kind), 1))
    return geom
  }

  // Merge without a mesh, for models that will be instanced.
  function shape(g) {
    g.updateWorldMatrix(true, true)
    const inverse = g.matrixWorld.clone().invert(),
      parts = []
    g.traverse((o) => {
      if (o.isMesh) parts.push(finish(o, inverse))
    })
    return mergeGeometries(parts)
  }

  function batch(g) {
    const merged = shape(g)
    g.clear()
    g.add(new T.Mesh(merged, sceneryMaterial()))
  }
  return {
    resetSeed,
    rand,
    orange,
    navy,
    white,
    mint,
    mesh,
    group,
    box,
    rock,
    leaves,
    of,
    shape,
    batch,
  }
}
