import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { clear, finish, own } from './materials.js'
import { copies, propKey, propModel } from './styles.js'

// Props of one style share an instanced mesh. A crowded style splits into
// squares, so the ones behind the camera are never drawn.
const SQUARE = 128,
  CROWD = 240
const tone = new T.Color(),
  part = new T.Matrix4()

export function propMatrix(o) {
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
  for (const o of objects) into(styles, o.style + ':' + (o.effect ?? 'standard') + propKey(o), o)
  for (const [key, list] of styles)
    if (list.length < CROWD) batches.set(key, list)
    else
      for (const o of list)
        into(batches, key + ':' + Math.floor(o.x / SQUARE) + ':' + Math.floor(o.z / SQUARE), o)
  return batches
}
// Place one prop's copies, starting at the given instance.
export function placeProp(mesh, start, o) {
  const whole = propMatrix(o)
  copies(o).forEach(({ x, z, w, d }, i) => {
    part.makeScale(w, 1, d).setPosition(x, 0, z).premultiply(whole)
    mesh.setMatrixAt(start + i, part)
  })
}
export function drawProps(list) {
  const { effect, material } = list[0],
    model = propModel(list[0]),
    starts = [],
    glass = effect === 'glass'
  let count = 0
  for (const o of list) {
    starts.push(count)
    count += copies(o).length
  }
  const mesh = new T.InstancedMesh(model.geometry.clone(), model.material.clone(), count)
  list.forEach((o, i) => placeProp(mesh, starts[i], o))
  if (list.some((o) => own(o.color)))
    list.forEach((o, i) => {
      for (let n = starts[i]; n < (starts[i + 1] ?? count); n++)
        mesh.setColorAt(n, tone.set(o.color))
    })
  if (effect || material) clear(finish(mesh.material, { effect }), glass)
  mesh.castShadow = !glass
  mesh.receiveShadow = true
  return { mesh, starts }
}
