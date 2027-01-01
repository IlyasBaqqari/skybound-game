import * as T from 'three'
import { flagsOf } from '../format/format.js'
import { carry } from '../format/hitboxes.js'

export function angles(o) {
  const rad = T.MathUtils.degToRad
  return new T.Euler(rad(o.pitch || 0), rad(o.yaw || 0), rad(o.roll || 0), 'YXZ')
}

const v = new T.Vector3(),
  one = new T.Matrix4(),
  nothing = new T.Matrix4().makeScale(0, 0, 0)

// Finds single objects in a finished world and moves them. Studio and the game
// both use this, so an edit looks and collides the same in each.
//
// A finished world is drawn by area, with each object's vertices together inside
// one. A piece keeps a span for every part it was built from.
export function createPieces({ blocks, stands, platforms, abilities, bolts, tide, finds }) {
  const entries = new Map(),
    built = [],
    links = new Map(),
    owners = new Map(),
    areas = new Map()
  let attachments = new WeakMap()
  const key = (x, z) => x.toFixed(3) + ':' + z.toFixed(3)

  // Remember which object each mesh belongs to before they are merged.
  function record() {
    entries.clear()
    built.length = 0
    owners.clear()
    areas.clear()
    for (let i = 0; i < blocks.children.length;) {
      const link = links.get(i),
        child = blocks.children[i],
        end = Math.max(i + 1, link?.end ?? 0),
        p = link?.p,
        shape = child.isGroup ? 'structure' : (child.geometry?.type ?? 'detail')
      const { part } = link ?? {},
        piece = { id: 'mesh:' + i, p, shape, owner: attachments.get(child), spans: [] }
      // Code gave this one a name of its own.
      if (part)
        Object.assign(piece, { ...part, id: 'part:' + part.name, part: part.name, owner: null })
      // World edit files store these names, so don't change them.
      piece.type = p
        ? p.kind + ' platform'
        : shape === 'structure'
          ? shape
          : shape.replace('Geometry', '').toLowerCase() + ' detail'
      const before = owners.size
      while (i < end) blocks.children[i++].traverse((m) => m.isMesh && owners.set(m, piece))
      if (owners.size === before) continue
      built.push(piece)
      entries.set(piece.id, piece)
    }
    const surfaces = new Map(built.filter((r) => r.p).map((r) => [r.p, r]))
    for (const part of built) {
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
      linkPart: (first, part) => links.set(first, { part, end: blocks.children.length }),
      beforeBatch() {
        record()
        onRecord?.()
      },
      batched(area, list) {
        let start = 0,
          face = 0
        const ends = list.map(({ source, count, faces }, rank) => {
          const piece = owners.get(source)
          piece.spans.push({ area, rank, start, count, face, faces })
          start += count
          return { piece, end: (face += faces) }
        })
        areas.set(area, ends)
      },
    }
    for (const name in hooks)
      if (on) blocks.userData[name] = hooks[name]
      else delete blocks.userData[name]
  }
  function capture() {
    owners.clear()
    const trees = new Map(platforms.filter((p) => p.kind === 'tree').map((p) => [key(p.x, p.z), p]))
    stands.list.forEach((stand, j) => {
      for (let i = 0; i < stand.count; i++) {
        const matrix = new T.Matrix4().fromArray(stand.data, i * 16),
          p = trees.get(key(matrix.elements[12], matrix.elements[14])),
          id = 'plant:' + j + ':' + i
        entries.set(id, { id, type: 'plant ' + stand.species, stand, index: i, matrix, p })
      }
    })
  }
  function register(id, type, root, extra = {}) {
    const r = { id, type, root, base: root.position.clone(), ...extra }
    entries.set(id, r)
    return r
  }
  function capturePickups(level) {
    abilities.built.forEach((a, i) => {
      a.root.position.set(a.x, a.y, a.z)
      const type = (a.kind === 'surf' ? 'run' : a.kind) + ' pickup'
      register('power:' + i, type, a.root, { power: a, pad: a.pad, flags: flagsOf(a) })
    })
    bolts.forEach((b, i) => register('bolt:' + i, 'flow bolt', b.o, { bolt: b }))
    finds.gear.forEach((g, i) =>
      register('gear:' + i, 'gear crate', g.root, { crate: g, item: g.item }),
    )
    if (!level)
      tide.items.forEach((t, i) => {
        if (!t.root.visible) return
        if (t.piece) register('tide:' + i, 'puzzle piece', t.root)
        else register('tide:' + i, 'run token', t.root, { token: t, flags: flagsOf(t) })
      })
  }
  // The object under one triangle of an area.
  function find(area, face) {
    const list = areas.get(area)
    if (!list) return
    let low = 0,
      high = list.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (list[middle].end <= face) low = middle + 1
      else high = middle
    }
    const piece = list[low]?.piece
    return piece?.parent ?? piece
  }
  // A piece's own vertices, as they were built.
  const asBuilt = (span, name) => {
    if (span[name]) return span[name]
    const { array } = span.area.geometry.attributes[name]
    return array.subarray(span.start * 3, (span.start + span.count) * 3)
  }
  function bounds(r) {
    const box = new T.Box3()
    if (r.stand) {
      const { shape } = r.stand
      if (!shape.boundingBox) shape.computeBoundingBox()
      return box.copy(shape.boundingBox).applyMatrix4(r.matrix)
    }
    for (const span of r.spans) {
      const array = asBuilt(span, 'position')
      for (let i = 0; i < array.length; i += 3) box.expandByPoint(v.fromArray(array, i))
    }
    return box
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
  // Areas leave out parts too small to see, smallest last. Keep that order when one grows.
  function grow({ area, rank }, scale) {
    const { pieces } = area.userData,
      size = pieces[rank][0] * scale
    for (let i = rank; i >= 0 && pieces[i][0] < size; i--) pieces[i][0] = size
  }
  // Move one part of the drawn world, keeping its original vertices to go back to.
  function moveSpan(span, matrix, turned, hidden) {
    const { geometry } = span.area,
      { position, normal } = geometry.attributes,
      { boundingBox, boundingSphere } = geometry
    span.position ??= asBuilt(span, 'position').slice()
    span.normal ??= asBuilt(span, 'normal').slice()
    for (let i = 0; i < span.count; i++) {
      const at = span.start + i
      if (hidden) {
        position.setXYZ(at, 0, -10000, 0)
        continue
      }
      v.fromArray(span.position, i * 3).applyMatrix4(matrix)
      position.setXYZ(at, v.x, v.y, v.z)
      boundingBox.expandByPoint(v)
      v.fromArray(span.normal, i * 3)
        .applyMatrix3(turned)
        .normalize()
      normal.setXYZ(at, v.x, v.y, v.z)
    }
    boundingBox.getBoundingSphere(boundingSphere)
    for (const attribute of [position, normal]) {
      attribute.addUpdateRange(span.start * 3, span.count * 3)
      attribute.needsUpdate = true
    }
  }
  // `matrix` maps the original piece to its new place. `scale` and `turn` are
  // the parts of it that pickups and round colliders need separately.
  function place(r, { matrix, scale, turn, removed, hideMarks, flags, item, change }) {
    if (r.root) {
      r.root.position.copy(r.base).applyMatrix4(matrix)
      r.root.rotation.copy(turn)
      r.root.scale.copy(scale)
      r.root.visible = !removed
      if (removed) r.root.position.y = -10000
      if (r.power) {
        const { x, y, z } = r.root.position
        // Once it's moved off its deck, it has to be touched like any other.
        const moved = r.root.position.distanceTo(r.base) > 0.01
        Object.assign(r.power, { x, y, z, pad: moved ? null : r.pad })
      }
      if (r.flags) Object.assign(r.power ?? r.token, r.flags, flags)
      if (r.crate) {
        const { x, y, z } = r.root.position
        Object.assign(r.crate, { x, y, z, item: item ?? r.item })
      }
      if (r.bolt) r.bolt.y = r.root.position.y
    } else if (r.stand) {
      const next = removed ? nothing : one.multiplyMatrices(matrix, r.matrix)
      next.toArray(r.stand.data, r.index * 16)
      stands.touch()
    } else {
      origin(r)
      const turned = new T.Matrix3().getNormalMatrix(matrix)
      for (const part of [r, ...(r.parts ?? [])])
        for (const span of part.spans) {
          moveSpan(span, matrix, turned, removed || (hideMarks && part !== r))
          const most = Math.max(scale.x, scale.y, scale.z)
          if (most > 1) grow(span, most)
        }
    }
    if (r.solids) {
      r.built ??= r.solids.map((p) => ({ ...p }))
      const { to, scale: size, turn: angle } = change,
        still = !to && !size && !angle && !removed,
        next = removed ? { to: [r.anchor[0], -20000, r.anchor[2]] } : change
      r.solids.forEach((p, i) => {
        for (const key in p) delete p[key]
        Object.assign(p, still ? r.built[i] : carry(r.built[i], r.anchor, next))
      })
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
  // A triangle soup of one piece as it was built, for copies and highlights.
  function soup(r) {
    const position = [],
      color = []
    if (r.stand) {
      const { index, attributes } = r.stand.shape
      for (let i = 0; i < index.count; i++) {
        const at = index.getX(i)
        v.fromBufferAttribute(attributes.position, at).applyMatrix4(r.matrix)
        position.push(v.x, v.y, v.z)
        color.push(attributes.color.getX(at), attributes.color.getY(at), attributes.color.getZ(at))
      }
      return { position, color }
    }
    for (const part of [r, ...(r.parts ?? [])])
      for (const span of part.spans) {
        const { index, attributes } = span.area.geometry,
          from = asBuilt(span, 'position')
        for (let i = span.face * 3; i < (span.face + span.faces) * 3; i++) {
          const at = index.getX(i),
            n = (at - span.start) * 3
          position.push(from[n], from[n + 1], from[n + 2])
          color.push(
            attributes.color.getX(at),
            attributes.color.getY(at),
            attributes.color.getZ(at),
          )
        }
      }
    return { position, color }
  }
  function release() {
    entries.clear()
    areas.clear()
    built.length = 0
  }
  return {
    release,
    entries,
    built,
    areas,
    find,
    watch,
    capture,
    capturePickups,
    register,
    bounds,
    origin,
    place,
    soup,
  }
}
