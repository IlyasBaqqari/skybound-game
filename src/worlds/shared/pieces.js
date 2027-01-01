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
export function createPieces(scene) {
  const { blocks, stands, platforms, abilities, bolts, tide, finds, session, race, route } = scene
  const entries = new Map(),
    built = [],
    links = new Map(),
    owners = new Map(),
    areas = new Map()
  let attachments = new WeakMap(),
    course = []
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
        { gate, fixed } = link ?? {},
        shape = child.isGroup ? 'structure' : (child.geometry?.type ?? 'detail')
      const { part } = link ?? {},
        piece = { id: 'mesh:' + i, p, gate, fixed, shape, owner: attachments.get(child), spans: [] }
      // Code gave this one a name of its own.
      if (part)
        Object.assign(piece, { ...part, id: 'part:' + part.name, part: part.name, owner: null })
      // World edit files store these names, so don't change them.
      piece.type = p
        ? p.kind + ' platform'
        : shape === 'structure'
          ? shape
          : shape.replace('Geometry', '').toLowerCase() + ' detail'
      if (session.mode && !p && !gate && !fixed && !part) piece.owner ??= deckUnder(child)
      const before = owners.size
      while (i < end) blocks.children[i++].traverse((m) => m.isMesh && owners.set(m, piece))
      if (owners.size === before) continue
      built.push(piece)
      entries.set(piece.id, piece)
    }
    const surfaces = new Map()
    for (const r of built) {
      const owner = r.p ?? r.gate
      if (owner && !surfaces.has(owner)) surfaces.set(owner, r)
    }
    for (const part of built) {
      const parent = surfaces.get(part.owner ?? part.gate)
      if (!parent || parent === part) continue
      part.parent = parent
      ;(parent.parts ??= []).push(part)
      entries.delete(part.id)
    }
    links.clear()
  }
  // The deck that a level's gate posts, arrows and other markings were built on.
  const markings = new T.Box3()
  function deckUnder(child) {
    markings.setFromObject(child)
    if (markings.isEmpty()) return
    const { x, z } = markings.getCenter(v),
      { y } = markings.min
    let deck, side
    for (const p of platforms) {
      if (!p.w || ['ramp', 'hurdle', 'tree'].includes(p.kind)) continue
      const off = Math.max(Math.abs(x - p.x) - p.w / 2, Math.abs(z - p.z) - p.d / 2, 0)
      // Stripes down the side of a wall, or a flag that flies past the edge.
      if (off < 1.6 && y > p.y - 23 && y < p.y + 6 && !(side?.off < off)) side = { p, off }
      if (off > 0.6 || y < p.y - 1.5 || y > p.y + 5) continue
      // The start of a level can be a hidden square inside the deck that is drawn.
      if (!deck || p.y > deck.y + 0.1 || (p.y > deck.y - 0.1 && p.w > deck.w)) deck = p
    }
    return deck ?? side?.p
  }
  // Builders report surfaces and markings only while something is listening.
  function watch(on, onRecord) {
    links.clear()
    attachments = new WeakMap()
    const hooks = {
      attachPart: (p, child) => attachments.set(child, p),
      linkSurface: (p, first) => links.set(first, { p, end: blocks.children.length }),
      // A gate with no deck of its own: a flight ring, a finish in a pool or flags on water.
      linkGate: (gate, first) => links.set(first, { gate, end: blocks.children.length }),
      // A ramp or a curved wall is worked out where it was built, so it can't be moved.
      linkFixed: (first) => links.set(first, { fixed: true, end: blocks.children.length }),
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
    course = session.mode
      ? [race.start, ...route].map((p) => ({ p, x: p.x, z: p.z, heading: p.heading }))
      : []
    if (session.mode) for (const r of built) if (r.p) r.riders = ridersOn(r.p)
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
  // From level 4 the start is a hidden square on the deck that is drawn, so it goes with it.
  function ridersOn(deck) {
    const { start } = race
    if (!start || start === deck || deck.kind === 'start') return []
    const on =
      Math.abs(start.y - deck.y) < 0.1 &&
      Math.abs(start.x - deck.x) < deck.w / 2 &&
      Math.abs(start.z - deck.z) < deck.d / 2
    return on ? [{ p: start, base: { ...start } }] : []
  }
  // Steps that moved face the next one from where they are now. Falling puts players back
  // facing that way.
  function steer() {
    course.forEach((step, i) => {
      const next = course[i + 1]
      if (!next || step.heading === undefined || step.p.gone) return
      const live = course.slice(i + 1).find(({ p }) => !p.gone)
      if (!live) return
      const was = Math.atan2(step.x - next.x, step.z - next.z),
        now = Math.atan2(step.p.x - live.p.x, step.p.z - live.p.z)
      step.p.heading = step.heading + now - was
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
    if (r.gate) placeGate(r, matrix, scale, turn, removed)
    if (!r.p) return
    r.baseP ??= { ...r.p }
    // Players still have to start somewhere, so its floor stays when what is drawn goes.
    const keep = removed && session.mode && r.p === race.start
    if (session.mode) r.p.gone = !!removed
    for (const { p, base } of r.riders ?? []) {
      if (removed) v.set(base.x, base.y, base.z)
      else v.set(base.x, base.y, base.z).applyMatrix4(matrix)
      Object.assign(p, { x: v.x, y: v.y, z: v.z })
    }
    const p = r.baseP
    const box = new T.Box3(
      new T.Vector3(p.x - p.w / 2, p.bottom ?? Math.min(origin(r).y, p.y), p.z - p.d / 2),
      new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
    ).applyMatrix4(matrix)
    const centre = box.getCenter(new T.Vector3())
    Object.assign(r.p, {
      x: centre.x,
      y: removed && !keep ? -10000 : box.max.y,
      z: centre.z,
      w: box.max.x - box.min.x,
      d: box.max.z - box.min.z,
    })
    if (p.bottom !== undefined) r.p.bottom = box.min.y
    if (p.radius) r.p.radius = p.radius * Math.max(scale.x, scale.z)
  }
  function placeGate(r, matrix, scale, turn, removed) {
    const p = (r.baseGate ??= { ...r.gate }),
      size = Math.max(scale.x, scale.y, scale.z)
    v.set(p.x, p.y, p.z).applyMatrix4(matrix)
    Object.assign(r.gate, {
      x: v.x,
      y: removed ? -10000 : v.y,
      z: v.z,
      gone: !!removed,
    })
    for (const key of ['w', 'd', 'radius', 'poolRadius']) if (p[key]) r.gate[key] = p[key] * size
    if (p.nx === undefined) return
    v.set(p.nx, 0, p.nz).applyEuler(turn).setY(0).normalize()
    Object.assign(r.gate, { nx: v.x, nz: v.z })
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
    course = []
  }
  return {
    steer,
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
