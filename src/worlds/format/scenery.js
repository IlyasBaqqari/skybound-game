import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { angles } from '../shared/pieces.js'
import { seeThrough } from '../shared/vegetation.js'
import { finish } from './materials.js'
import { buildPlatform, copies, propModel, propStyles } from './styles.js'
import { buildTerrain, terrainMatrix } from './terrain.js'

// Large worlds stay in few draw calls: platforms merge into square chunks, and
// each prop style is one instanced mesh.
const CHUNK = 128
const place = (o, scale) =>
  new T.Matrix4().compose(
    new T.Vector3(o.x, o.y, o.z),
    new T.Quaternion().setFromEuler(angles(o)),
    scale,
  )

export function createScenery(scene, runner) {
  const root = new T.Group(),
    one = new T.Vector3(1, 1, 1)
  scene.add(root)
  function clear() {
    for (const mesh of root.children) {
      mesh.geometry.dispose()
      // Land shares the ground's material, which outlives it.
      if (!mesh.userData.land) mesh.material.dispose()
      mesh.dispose?.()
    }
    root.clear()
  }
  function show(mesh) {
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
  }
  function build(objects) {
    clear()
    const chunks = new Map(),
      props = new Map()
    const into = (map, key, value) => map.get(key)?.push(value) ?? map.set(key, [value])
    for (const o of objects)
      if (o.kind === 'Platform') {
        const mesh = buildPlatform(o)
        mesh.material.dispose()
        const key = Math.floor(o.x / CHUNK) + ':' + Math.floor(o.z / CHUNK)
        into(chunks, key, mesh.geometry.applyMatrix4(place(o, one)))
      } else if (o.kind === 'Prop') into(props, o.style, o)
    for (const parts of chunks.values()) {
      show(
        new T.Mesh(
          mergeGeometries(parts),
          finish(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })),
        ),
      )
      for (const part of parts) part.dispose()
    }
    for (const [style, list] of props) {
      const model = propModel(style),
        spots = list.flatMap((o) => copies(o).map((copy) => [o, copy])),
        mesh = new T.InstancedMesh(model.geometry.clone(), model.material.clone(), spots.length)
      spots.forEach(([o, { x, z, w, d }], i) => {
        const whole = place(o, new T.Vector3(o.w, o.h, o.d)),
          part = new T.Matrix4().makeScale(w, 1, d).setPosition(x, 0, z)
        mesh.setMatrixAt(i, whole.multiply(part))
      })
      if (propStyles[style].plant) seeThrough(mesh.material, runner)
      show(mesh)
    }
  }
  // Land shapes use the ground's own material, so paths run over them.
  function shape(objects, material, options) {
    const chunks = new Map()
    for (const o of objects) {
      const { geometry } = buildTerrain(o, material, options),
        key = Math.floor(o.x / CHUNK) + ':' + Math.floor(o.z / CHUNK)
      if (!chunks.has(key)) chunks.set(key, [])
      chunks.get(key).push(geometry.applyMatrix4(terrainMatrix(o)))
    }
    for (const parts of chunks.values()) {
      const mesh = new T.Mesh(mergeGeometries(parts), material)
      mesh.userData.land = true
      show(mesh)
      for (const part of parts) part.dispose()
    }
  }
  return { build, shape, clear, root }
}
