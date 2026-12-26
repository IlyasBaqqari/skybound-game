import * as T from 'three'
import { drawProps, placeProp, sortProps } from '../worlds/format/prop-batches.js'
import { dispose } from '../worlds/format/assets.js'

// Draws every placed prop with a few instanced meshes, as the game does. A
// piece that is being edited on its own steps out and gets a model instead.
export function createProps(layer) {
  const root = new T.Group(),
    batches = new Map(),
    spots = new Map(),
    gone = new T.Matrix4().makeScale(0, 0, 0)
  layer.add(root)
  const sign = (o) =>
    [o.id, o.x, o.y, o.z, o.w, o.h, o.d, o.pitch, o.yaw, o.roll, o.color, o.repeat].join()

  // Only styles and squares that changed are built again.
  function sync(objects) {
    const wanted = sortProps(objects)
    for (const [key, batch] of batches)
      if (!wanted.has(key)) {
        dispose(batch.mesh)
        batches.delete(key)
      }
    spots.clear()
    for (const [key, list] of wanted) {
      const text = list.map(sign).join(';')
      let batch = batches.get(key)
      if (batch?.text !== text) {
        if (batch) dispose(batch.mesh)
        batch = { ...drawProps(list), text }
        batches.set(key, batch)
        root.add(batch.mesh)
        const owners = []
        list.forEach((o, i) => {
          for (let n = batch.starts[i]; n < (batch.starts[i + 1] ?? batch.mesh.count); n++)
            owners.push(o.id)
        })
        batch.mesh.userData.owners = owners
      }
      list.forEach((o, i) => spots.set(o.id, [batch, i]))
    }
  }
  function touched(batch) {
    batch.mesh.instanceMatrix.needsUpdate = true
    batch.mesh.boundingSphere = null
    // Its place no longer matches, so the next sync builds it properly.
    batch.text = ''
  }
  function each(id, fn) {
    const [batch, i] = spots.get(id) ?? []
    if (!batch) return
    const { starts, mesh } = batch
    for (let n = starts[i]; n < (starts[i + 1] ?? mesh.count); n++) fn(mesh, n)
    return batch
  }
  return {
    root,
    sync,
    move(o) {
      const [batch, i] = spots.get(o.id) ?? []
      if (!batch) return
      placeProp(batch.mesh, batch.starts[i], o)
      touched(batch)
    },
    hide(id) {
      const batch = each(id, (mesh, n) => mesh.setMatrixAt(n, gone))
      if (batch) touched(batch)
    },
    owner: ({ object, instanceId }) => object.userData.owners?.[instanceId],
    // A tinted copy of some props, to show what the pointer or selection holds.
    glow(ids, material) {
      const found = new Map(),
        group = new T.Group(),
        matrix = new T.Matrix4()
      for (const id of ids)
        each(id, (mesh, n) => {
          if (!found.has(mesh)) found.set(mesh, [])
          mesh.getMatrixAt(n, matrix)
          found.get(mesh).push(matrix.clone())
        })
      for (const [mesh, list] of found) {
        const copy = new T.InstancedMesh(mesh.geometry.clone(), material, list.length)
        list.forEach((m, i) => copy.setMatrixAt(i, m))
        group.add(copy)
      }
      return group
    },
  }
}
