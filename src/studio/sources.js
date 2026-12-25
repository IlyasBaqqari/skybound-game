import * as T from 'three'
import { positionAsset, angles } from './catalog.js'

// Remember triangle ownership before the renderer turns the city into one draw.
export function sources(game) {
  const { blocks, grove, platforms, rings, abilities, bolts, tide, session } = game
  const entries = new Map(),
    ranges = [],
    links = new Map(),
    instances = new Map(),
    interactive = new Map()
  let baked,
    original,
    previous = new Set()
  const key = (x, z) => x.toFixed(3) + ':' + z.toFixed(3)
  blocks.userData.linkSurface = (p, first) => links.set(first, { p, end: blocks.children.length })
  blocks.userData.beforeBatch = () => {
    entries.clear()
    ranges.length = 0
    instances.clear()
    interactive.clear()
    previous.clear()
    let offset = 0
    for (let i = 0; i < blocks.children.length;) {
      const link = links.get(i),
        start = offset,
        end = Math.max(i + 1, link?.end ?? 0)
      const id = 'mesh:' + i
      while (i < end)
        blocks.children[i++].traverse((m) => {
          if (m.isMesh) offset += m.geometry.index?.count ?? m.geometry.attributes.position.count
        })
      if (start === offset) continue
      const record = { id, start, end: offset, p: link?.p, label: link?.p?.kind || 'Scenery' }
      ranges.push(record)
      entries.set(id, record)
    }
    links.clear()
  }
  function register(id, label, root, extra = {}) {
    const r = { id, label, root, base: root.position.clone(), ...extra }
    entries.set(id, r)
    root.traverse((n) => {
      if (n.isMesh) interactive.set(n, r)
    })
  }
  function capture() {
    baked = blocks.children[0]
    original = baked.geometry.attributes.position.array.slice()
    const trees = new Map(platforms.filter((p) => p.kind === 'tree').map((p) => [key(p.x, p.z), p]))
    grove.children.forEach((m, j) => {
      const records = []
      instances.set(m, records)
      for (let i = 0; i < m.count; i++) {
        const matrix = new T.Matrix4()
        m.getMatrixAt(i, matrix)
        const point = new T.Vector3().setFromMatrixPosition(matrix)
        const p = trees.get(key(point.x, point.z))
        const r = {
          id: 'plant:' + j + ':' + i,
          label: p ? 'Tree' : 'Vegetation',
          mesh: m,
          index: i,
          matrix,
          p,
        }
        records.push(r)
        entries.set(r.id, r)
      }
    })
    rings.forEach((m, i) =>
      register('collectible:' + (m.ringId ?? i), 'Collectible', m, {
        ring: true,
        geometry: m.geometry,
        material: m.material,
      }),
    )
    abilities.items.forEach((a, i) => {
      a.root.position.set(a.x, a.y, a.z)
      register(
        'power:' + i,
        a.kind === 'surf' ? 'Run' : a.kind === 'dash' ? 'Dash' : 'Jump',
        a.root,
        { power: a, pad: a.pad },
      )
    })
    bolts.forEach((b, i) => register('bolt:' + i, 'Flow bolt', b.o, { bolt: b }))
    if (!session.mode)
      tide.items.forEach((t, i) => {
        if (t.root.visible) register('tide:' + i, t.piece ? 'Puzzle piece' : 'Run', t.root)
      })
  }
  function identify(hit) {
    const { object, faceIndex, instanceId } = hit
    if (object === baked) {
      let lo = 0,
        hi = ranges.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (ranges[mid].end <= faceIndex * 3) lo = mid + 1
        else hi = mid
      }
      return ranges[lo]
    }
    return interactive.get(object) ?? instances.get(object)?.[instanceId]
  }
  function describe(r) {
    if (r.o) return r.o
    const box = new T.Box3()
    if (r.mesh) {
      r.mesh.geometry.computeBoundingBox()
      box.copy(r.mesh.geometry.boundingBox).applyMatrix4(r.matrix)
    } else if (r.root) {
      if (r.ring) box.setFromCenterAndSize(r.base, new T.Vector3(1.1, 1.1, 0.25))
      else if (r.label === 'Puzzle piece')
        box.setFromCenterAndSize(r.base, new T.Vector3(1.6, 1.6, 0.4))
      else box.setFromObject(r.root)
    } else {
      const attr = new T.BufferAttribute(original.subarray(r.start * 3, r.end * 3), 3)
      box.setFromBufferAttribute(attr)
    }
    const size = box.getSize(new T.Vector3()),
      centre = box.getCenter(new T.Vector3())
    r.o = {
      id: r.id,
      name: r.label + ' · ' + r.id.split(':').slice(1).join(':'),
      kind: r.label,
      x: centre.x,
      y: box.min.y,
      z: centre.z,
      w: Math.max(0.1, size.x),
      h: Math.max(0.1, size.y),
      d: Math.max(0.1, size.z),
      solid: !!r.p,
      yaw: 0,
      color: '#ffffff',
      native: true,
    }
    if (r.p)
      r.baseP = {
        x: r.p.x,
        y: r.p.y,
        z: r.p.z,
        w: r.p.w,
        d: r.p.d,
        bottom: r.p.bottom,
        radius: r.p.radius,
      }
    return r.o
  }
  function matrixFor(o, b) {
    return new T.Matrix4()
      .makeTranslation(o.x, o.y, o.z)
      .multiply(new T.Matrix4().makeRotationFromEuler(angles(o)))
      .multiply(new T.Matrix4().makeScale(o.w / b.w, o.h / b.h, o.d / b.d))
      .multiply(new T.Matrix4().makeTranslation(-b.x, -b.y, -b.z))
  }
  function apply(o) {
    const r = entries.get(o.id)
    if (!r) return
    const b = describe(r),
      matrix = matrixFor(o, b)
    if (r.root) {
      r.root.position.copy(r.base).applyMatrix4(matrix)
      r.root.rotation.copy(angles(o))
      r.root.scale.set(o.w / b.w, o.h / b.h, o.d / b.d)
      if (r.ring) {
        r.studioScale = r.root.scale.clone()
        r.root.scale.multiplyScalar(r.styleSize ?? 1)
      }
      r.root.visible = !o.removed
      if (o.removed) r.root.position.y = -10000
      if (r.power) {
        const { x, y, z } = r.root.position
        Object.assign(r.power, { x, y, z, pad: o === b ? r.pad : null })
      }
      if (r.bolt) r.bolt.y = r.root.position.y
    } else if (r.mesh) {
      r.mesh.setMatrixAt(
        r.index,
        o.removed ? new T.Matrix4().makeScale(0, 0, 0) : matrix.multiply(r.matrix),
      )
      r.mesh.instanceMatrix.needsUpdate = true
      r.mesh.boundingSphere = null
    } else {
      const a = baked.geometry.attributes.position,
        v = new T.Vector3()
      for (let i = r.start; i < r.end; i++) {
        v.fromArray(original, 3 * i).applyMatrix4(matrix)
        if (o.removed) v.set(0, 0, 0)
        a.setXYZ(i, v.x, v.y, v.z)
      }
      a.needsUpdate = true
      baked.geometry.boundingSphere = null
    }
    if (r.p) {
      const p = r.baseP
      const box = new T.Box3(
        new T.Vector3(p.x - p.w / 2, p.bottom ?? Math.min(b.y, p.y), p.z - p.d / 2),
        new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
      ).applyMatrix4(matrixFor(o, b))
      const centre = box.getCenter(new T.Vector3())
      Object.assign(r.p, {
        x: centre.x,
        y: o.removed ? -10000 : box.max.y,
        z: centre.z,
        w: box.max.x - box.min.x,
        d: box.max.z - box.min.z,
      })
      if (p.bottom !== undefined) r.p.bottom = box.min.y
      if (p.radius) r.p.radius = p.radius * Math.max(o.w / b.w, o.d / b.d)
    }
    previous.add(r.id)
  }
  function sync(edits) {
    for (const id of previous) if (!edits[id]) apply(describe(entries.get(id)))
    previous.clear()
    for (const o of Object.values(edits)) apply(o)
  }
  function pick(ray) {
    return ray.intersectObjects([baked, ...instances.keys(), ...interactive.keys()], false)[0]
  }
  function proxy(o) {
    const box = new T.Mesh(
      new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new T.MeshBasicMaterial({ visible: false }),
    )
    positionAsset(box, o)
    return box
  }
  return { entries, identify, capture, describe, apply, sync, pick, proxy }
}
