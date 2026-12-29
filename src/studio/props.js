import * as T from 'three'
import { drawProps, sortProps } from '../worlds/format/prop-batches.js'
import { hitCopies } from './instances.js'

// Draws every placed prop with a few instanced meshes, as the game does. A
// piece that is being edited on its own steps out and gets a model instead.
export function createProps(layer, stands) {
  const root = new T.Group(),
    batches = new Map(),
    spots = new Map()
  // Ones that are hidden while editing.
  let unseen = new Set()
  layer.add(root)
  const sign = (o) =>
    [
      unseen.has(o.id),
      o.id,
      o.x,
      o.y,
      o.z,
      o.w,
      o.h,
      o.d,
      o.pitch,
      o.yaw,
      o.roll,
      o.color,
      o.repeat,
    ].join()

  // Only styles and squares that changed are built again.
  function sync(objects) {
    const wanted = sortProps(objects)
    for (const [key, batch] of batches)
      if (!wanted.has(key)) {
        batch.remove()
        batches.delete(key)
      }
    spots.clear()
    for (const [key, list] of wanted) {
      const text = list.map(sign).join(';')
      let batch = batches.get(key)
      if (batch?.text !== text) {
        batch?.remove()
        batch = Object.assign(drawProps(list, stands, root), { text })
        batches.set(key, batch)
        const gone = list.flatMap((o, i) => (unseen.has(o.id) ? i : []))
        for (const i of gone) blank(batch, i)
        if (gone.length) batch.touch()
      }
      list.forEach((o, i) => spots.set(o.id, [batch, i]))
    }
  }
  function touched(batch) {
    batch.touch()
    // Its place no longer matches, so the next sync builds it properly.
    batch.text = ''
    batch.bounds = null
  }

  function blank(batch, i) {
    const [from, to] = batch.span(i)
    batch.data.fill(0, from * 16, to * 16)
    for (let n = from; n < to; n++) batch.data[n * 16 + 15] = 1
  }

  // `skip` says which ones the ray goes through.
  function hit(ray, skip = () => false) {
    let best = null
    for (const batch of batches.values()) {
      const nth = (n) => batch.starts.findLastIndex((from) => from <= n),
        found = hitCopies(batch, ray, (n) => skip(batch.list[nth(n)].id))
      if (!found || (best && best.distance <= found.distance)) continue
      best = { ...found, id: batch.list[nth(found.n)].id }
    }
    return best
  }
  return {
    root,
    sync,
    hit,
    veil: (ids) => (unseen = ids),
    move(o) {
      const [batch, i] = spots.get(o.id) ?? []
      if (!batch) return
      batch.move(o, i)
      if (unseen.has(o.id)) blank(batch, i)
      touched(batch)
    },
    hide(id) {
      const [batch, i] = spots.get(id) ?? []
      if (!batch) return
      blank(batch, i)
      touched(batch)
    },
    // A tinted copy of some props, to show what the pointer or selection holds.
    glow(ids, material) {
      const found = new Map(),
        group = new T.Group()
      for (const id of ids) {
        const [batch, i] = spots.get(id) ?? []
        if (!batch) continue
        const [from, to] = batch.span(i)
        if (!found.has(batch)) found.set(batch, [])
        found.get(batch).push(batch.data.slice(from * 16, to * 16))
      }
      for (const [{ shape }, parts] of found) {
        const count = parts.reduce((sum, part) => sum + part.length / 16, 0),
          copy = new T.InstancedMesh(shape, material, count)
        let at = 0
        for (const part of parts) {
          copy.instanceMatrix.array.set(part, at)
          at += part.length
        }
        group.add(copy)
      }
      return group
    },
  }
}
