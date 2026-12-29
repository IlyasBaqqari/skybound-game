import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { own } from './materials.js'
import { paintFor } from './shading.js'
import { copies, propKey, propModel, propStyles } from './styles.js'

// Props of one style share an instanced mesh. A crowded style splits into
// squares, so the ones behind the camera are never drawn. The game's own plants
// join its stands instead, which draw far ones more simply.
const SQUARE = 128,
  CROWD = 240
const tone = new T.Color(),
  part = new T.Matrix4()

const isPlant = (o) => !!propStyles[o.style].species && o.effect !== 'glass'

function propMatrix(o) {
  return new T.Matrix4().compose(
    new T.Vector3(o.x, o.y, o.z),
    new T.Quaternion().setFromEuler(angles(o)),
    new T.Vector3(o.w, o.h, o.d),
  )
}
export function sortProps(objects) {
  const styles = new Map(),
    batches = new Map()
  const into = (map, key, value) => map.get(key)?.push(value) ?? map.set(key, [value])
  for (const o of objects) into(styles, o.style + propKey(o), o)
  for (const [key, list] of styles)
    if (list.length < CROWD || isPlant(list[0])) batches.set(key, list)
    else
      for (const o of list)
        into(batches, key + ':' + Math.floor(o.x / SQUARE) + ':' + Math.floor(o.z / SQUARE), o)
  return batches
}
// One matrix for each of a prop's copies.
function write(o, data, start) {
  const whole = propMatrix(o)
  copies(o).forEach(({ x, z, w, d }, i) => {
    part
      .makeScale(w, 1, d)
      .setPosition(x, 0, z)
      .premultiply(whole)
      .toArray(data, (start + i) * 16)
  })
}
// Draws a batch, and can move or hide any one prop in it.
export function drawProps(list, stands, root) {
  const { effect } = list[0],
    model = propModel(list[0]),
    starts = [0]
  for (const o of list) starts.push(starts.at(-1) + copies(o).length)
  const count = starts.at(-1),
    data = new Float32Array(count * 16),
    colors = list.some((o) => own(o.color)) ? new Float32Array(count * 3) : null
  list.forEach((o, i) => {
    write(o, data, starts[i])
    if (colors)
      for (let n = starts[i]; n < starts[i + 1]; n++) tone.set(o.color).toArray(colors, n * 3)
  })
  const batch = { list, starts, count, data, model }
  const span = (i) => [starts[i], starts[i + 1]]
  if (isPlant(list[0])) {
    const most = Math.max(...list.map((o) => o.h)),
      stand = stands.add({
        models: model.levels,
        tree: most > 4.5,
        girth: Math.max(17, most, ...list.map((o) => Math.max(o.w, o.d))),
        data,
        colors,
        count,
      })
    return Object.assign(batch, {
      span,
      shape: model.levels[2],
      touch: stands.touch,
      move: (o, i) => write(o, data, starts[i]),
      remove: () => stands.remove(stand),
    })
  }
  const mesh = new T.InstancedMesh(model.geometry, paintFor(model.geometry, effect), count)
  mesh.instanceMatrix.array = data
  if (colors) mesh.instanceColor = new T.InstancedBufferAttribute(colors, 3)
  mesh.castShadow = effect !== 'glass'
  mesh.receiveShadow = true
  root.add(mesh)
  return Object.assign(batch, {
    span,
    shape: model.geometry,
    touch() {
      mesh.instanceMatrix.needsUpdate = true
      mesh.boundingSphere = null
    },
    move: (o, i) => write(o, data, starts[i]),
    remove() {
      mesh.removeFromParent()
      mesh.dispose()
    },
  })
}
