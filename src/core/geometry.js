import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function createGeometry() {
  const random = { seed: 11 }
  function resetSeed() {
    random.seed = 233
  }
  const rand = () => (random.seed = (random.seed * 16807) % 2147483647) / 2147483647
  const orange = 0xff570d,
    navy = 0x172942,
    white = 0xf6f7fc,
    mint = 0x28ffd2
  const materials = new Map()

  function mesh(parent, geo, c, x, y, z) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c, flatShading: true }))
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
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    )
  }

  function rock(g, c, x, y, z, w, h, d, n = 0) {
    const o = mesh(g, new T.DodecahedronGeometry(1, n), c, x, y, z)
    o.scale.set(w, h, d)
    return o
  }

  function batch(g) {
    g.userData.beforeBatch?.(g)
    g.updateWorldMatrix(true, true)
    const inv = g.matrixWorld.clone().invert(),
      parts = []
    g.traverse((o) => {
      if (!o.isMesh) return
      const geom = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
      geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      geom.deleteAttribute('uv')
      const colors = new Float32Array(geom.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) o.material.color.toArray(colors, i)
      geom.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(geom)
    })
    g.clear()
    g.add(
      new T.Mesh(
        mergeGeometries(parts),
        new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
      ),
    )
  }
  return { resetSeed, rand, orange, navy, white, mint, mesh, group, box, rock, batch }
}
