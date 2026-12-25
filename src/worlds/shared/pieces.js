import * as T from 'three'

export function angles(o) {
  const rad = T.MathUtils.degToRad
  return new T.Euler(rad(o.pitch || 0), rad(o.yaw || 0), rad(o.roll || 0), 'YXZ')
}

// Finds single objects in a finished world and moves them. Studio and the game
// both use this, so an edit looks and collides the same in each.
export function createPieces({ blocks, grove, platforms, abilities, bolts, tide }) {
  const entries = new Map(),
    ranges = [],
    links = new Map(),
    instances = new Map()
  let attachments = new WeakMap(),
    baked,
    original
  const key = (x, z) => x.toFixed(3) + ':' + z.toFixed(3)

  // Remember triangle ownership before the renderer turns the city into one draw.
  function record() {
    entries.clear()
    ranges.length = 0
    instances.clear()
    let offset = 0
    for (let i = 0; i < blocks.children.length;) {
      const link = links.get(i),
        start = offset,
        end = Math.max(i + 1, link?.end ?? 0)
      const child = blocks.children[i],
        id = 'mesh:' + i,
        owner = attachments.get(child)
      while (i < end)
        blocks.children[i++].traverse((m) => {
          if (m.isMesh) offset += m.geometry.index?.count ?? m.geometry.attributes.position.count
        })
      if (start === offset) continue
      const p = link?.p,
        shape = child.isGroup ? 'structure' : (child.geometry?.type ?? 'detail')
      const piece = { id, start, end: offset, p, shape, owner }
      // World edit files store these names, so don't change them.
      piece.type = p
        ? p.kind + ' platform'
        : shape === 'structure'
          ? shape
          : shape.replace('Geometry', '').toLowerCase() + ' detail'
      ranges.push(piece)
      entries.set(id, piece)
    }
    const surfaces = new Map(ranges.filter((r) => r.p).map((r) => [r.p, r]))
    for (const part of ranges) {
      const parent = surfaces.get(part.owner)
      if (!parent || parent === part) continue
      part.parent = parent
      ;(parent.parts ??= []).push(part)
      entries.delete(part.id)
    }
    links.clear()
  }
  // Builders report surfaces and markings only while something is listening.
  function watch(on, onRecord) {
    links.clear()
    attachments = new WeakMap()
    const hooks = {
      attachPart: (p, child) => attachments.set(child, p),
      linkSurface: (p, first) => links.set(first, { p, end: blocks.children.length }),
      beforeBatch() {
        record()
        onRecord?.()
      },
    }
    for (const name in hooks)
      if (on) blocks.userData[name] = hooks[name]
      else delete blocks.userData[name]
  }
  // `keep` copies the untouched vertices so an edit can be changed or undone.
  function capture(keep = false) {
    baked = blocks.children[0]
    original = baked.geometry.attributes.position.array
    if (keep) original = original.slice()
    const trees = new Map(platforms.filter((p) => p.kind === 'tree').map((p) => [key(p.x, p.z), p]))
    grove.children.forEach((mesh, j) => {
      const plants = []
      instances.set(mesh, plants)
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new T.Matrix4()
        mesh.getMatrixAt(i, matrix)
        const point = new T.Vector3().setFromMatrixPosition(matrix),
          p = trees.get(key(point.x, point.z)),
          id = 'plant:' + j + ':' + i
        const r = { id, type: 'plant ' + mesh.userData.species, mesh, index: i, matrix, p }
        plants.push(r)
        entries.set(id, r)
      }
    })
  }
  function register(id, type, root, extra = {}) {
    const r = { id, type, root, base: root.position.clone(), ...extra }
    entries.set(id, r)
    return r
  }
  function capturePickups(level) {
    abilities.items.forEach((a, i) => {
      a.root.position.set(a.x, a.y, a.z)
      const type = (a.kind === 'surf' ? 'run' : a.kind) + ' pickup'
      register('power:' + i, type, a.root, { power: a, pad: a.pad })
    })
    bolts.forEach((b, i) => register('bolt:' + i, 'flow bolt', b.o, { bolt: b }))
    if (!level)
      tide.items.forEach((t, i) => {
        if (t.root.visible) register('tide:' + i, t.piece ? 'puzzle piece' : 'run token', t.root)
      })
  }
  function bounds(r) {
    const box = new T.Box3()
    if (r.mesh) {
      r.mesh.geometry.computeBoundingBox()
      return box.copy(r.mesh.geometry.boundingBox).applyMatrix4(r.matrix)
    }
    return box.setFromBufferAttribute(
      new T.BufferAttribute(original.subarray(r.start * 3, r.end * 3), 3),
    )
  }
  // Where a piece was built: a pickup's own position, or the middle of its base.
  function origin(r) {
    if (r.root) return r.base
    if (!r.origin) {
      const box = bounds(r)
      r.origin = box.getCenter(new T.Vector3()).setY(box.min.y)
    }
    return r.origin
  }
  // `matrix` maps the original piece to its new place. `scale` and `turn` are
  // the parts of it that pickups and round colliders need separately.
  function place(r, { matrix, scale, turn, removed, hideMarks, reset }) {
    if (r.root) {
      r.root.position.copy(r.base).applyMatrix4(matrix)
      r.root.rotation.copy(turn)
      r.root.scale.copy(scale)
      r.root.visible = !removed
      if (removed) r.root.position.y = -10000
      if (r.power) {
        const { x, y, z } = r.root.position
        Object.assign(r.power, { x, y, z, pad: reset ? r.pad : null })
      }
      if (r.bolt) r.bolt.y = r.root.position.y
    } else if (r.mesh) {
      r.mesh.setMatrixAt(
        r.index,
        removed ? new T.Matrix4().makeScale(0, 0, 0) : matrix.clone().multiply(r.matrix),
      )
      r.mesh.instanceMatrix.needsUpdate = true
      r.mesh.boundingSphere = null
    } else {
      origin(r)
      const a = baked.geometry.attributes.position,
        v = new T.Vector3()
      for (const part of [r, ...(r.parts ?? [])])
        for (let i = part.start; i < part.end; i++) {
          v.fromArray(original, 3 * i).applyMatrix4(matrix)
          if (removed || (hideMarks && part !== r)) v.set(0, 0, 0)
          a.setXYZ(i, v.x, v.y, v.z)
        }
      a.needsUpdate = true
      baked.geometry.boundingSphere = null
    }
    if (!r.p) return
    r.baseP ??= { ...r.p }
    const p = r.baseP
    const box = new T.Box3(
      new T.Vector3(p.x - p.w / 2, p.bottom ?? Math.min(origin(r).y, p.y), p.z - p.d / 2),
      new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
    ).applyMatrix4(matrix)
    const centre = box.getCenter(new T.Vector3())
    Object.assign(r.p, {
      x: centre.x,
      y: removed ? -10000 : box.max.y,
      z: centre.z,
      w: box.max.x - box.min.x,
      d: box.max.z - box.min.z,
    })
    if (p.bottom !== undefined) r.p.bottom = box.min.y
    if (p.radius) r.p.radius = p.radius * Math.max(scale.x, scale.z)
  }
  function release() {
    entries.clear()
    instances.clear()
    ranges.length = 0
    baked = original = null
  }
  return {
    release,
    entries,
    ranges,
    instances,
    watch,
    capture,
    capturePickups,
    register,
    bounds,
    origin,
    place,
    get baked() {
      return baked
    },
    get original() {
      return original
    },
  }
}
