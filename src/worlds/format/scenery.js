import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { drawProps, sortProps } from './prop-batches.js'
import { join, paintFor } from './shading.js'
import { buildPlatform } from './styles.js'
import { buildTerrain, terrainMatrix } from './terrain.js'

// Large worlds stay in few draw calls: platforms and land merge into square
// chunks, and props of a style are instanced.
const CHUNK = 128
const chunkOf = (o) => Math.floor(o.x / CHUNK) + ':' + Math.floor(o.z / CHUNK)
const place = (o) => new T.Matrix4().makeRotationFromEuler(angles(o)).setPosition(o.x, o.y, o.z)

export function createScenery(scene, stands) {
  const root = new T.Group()
  let batches = []
  scene.add(root)
  function clear() {
    for (const batch of batches) batch.remove()
    batches = []
    for (const mesh of root.children) mesh.geometry.dispose()
    root.clear()
  }
  function merge(pieces, material, glass = false) {
    const geometry = join(pieces)
    for (const piece of pieces) piece.dispose()
    const mesh = new T.Mesh(geometry, material ?? paintFor(geometry, glass && 'glass'))
    mesh.castShadow = !glass
    mesh.receiveShadow = true
    root.add(mesh)
  }
  function gather(objects, make, keyOf = chunkOf) {
    const chunks = new Map()
    for (const o of objects) {
      const key = keyOf(o)
      if (!chunks.has(key)) chunks.set(key, [])
      chunks.get(key).push(make(o))
    }
    return chunks
  }
  function build(objects) {
    clear()
    const platforms = gather(
      objects.filter((o) => o.kind === 'Platform'),
      (o) => buildPlatform(o).geometry.applyMatrix4(place(o)),
      (o) => chunkOf(o) + (o.effect === 'glass' ? ':glass' : ''),
    )
    for (const [key, pieces] of platforms) merge(pieces, null, key.endsWith('glass'))
    for (const list of sortProps(objects.filter((o) => o.kind === 'Prop')).values())
      batches.push(drawProps(list, stands, root))
  }
  // Land shapes use the ground's own material, so paths run over them.
  function shape(objects, material, options) {
    const land = gather(objects, (o) =>
      buildTerrain(o, material, options).geometry.applyMatrix4(terrainMatrix(o)),
    )
    for (const pieces of land.values()) merge(pieces, material)
  }
  return { build, shape, clear }
}
