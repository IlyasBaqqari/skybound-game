import * as T from 'three'
import { positionAsset, angles } from './catalog.js'
import { propStyles } from './styles.js'

// Remember triangle ownership before the renderer turns the city into one draw.
const pieceNames = {
  deck: 'Timber deck',
  crate: 'Crate',
  pad: 'Launch pad',
  bridge: 'Bridge deck',
  log: 'Log crossing',
  rock: 'Rock',
  salt: 'Salt chimney',
  masonry: 'Stonework',
  ruin: 'Ruined columns',
  alpine: 'Alpine summit',
  house: 'Rooftop',
  check: 'Checkpoint gate',
  finish: 'Finish gate',
  start: 'Start',
  portal: 'Portal',
}
const detailNames = {
  BoxGeometry: 'Block',
  RoundedBoxGeometry: 'Block',
  CylinderGeometry: 'Column',
  ConeGeometry: 'Cone',
  DodecahedronGeometry: 'Boulder',
  OctahedronGeometry: 'Gem',
  TorusGeometry: 'Hoop',
  SphereGeometry: 'Dome',
}
export function sources(game, placeName = () => '') {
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
  const attachments = new WeakMap()
  blocks.userData.attachPart = (p, child) => attachments.set(child, p)
  let library = []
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
      const child = blocks.children[i],
        id = 'mesh:' + i,
        owner = attachments.get(child)
      while (i < end)
        blocks.children[i++].traverse((m) => {
          if (m.isMesh) offset += m.geometry.index?.count ?? m.geometry.attributes.position.count
        })
      if (start === offset) continue
      const record = {
        id,
        start,
        end: offset,
        p: link?.p,
        label: pieceNames[link?.p?.kind] ?? 'Platform',
      }
      record.family = link?.p ? 'Platforms' : child.isGroup ? 'Structures' : 'Details'
      if (!link?.p)
        record.label = child.isGroup ? 'Structure' : (detailNames[child.geometry?.type] ?? 'Detail')
      record.owner = owner
      ranges.push(record)
      entries.set(id, record)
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
  function register(id, label, root, extra = {}) {
    const r = { id, label, root, base: root.position.clone(), ...extra }
    entries.set(id, r)
    root.traverse((n) => {
      if (n.isMesh) interactive.set(n, r)
    })
  }
  // The same species names the library uses.
  function plants(t) {
    const { region } = game.terrain
    let id = (region.isles ? 'isles-' : region.rift ? 'rift-' : 'highland-') + t
    if (region.isles && t < 2) id = 'rift-' + t
    return propStyles[id] && { id, name: propStyles[id].name }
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
          label: plants(m.userData.species)?.name ?? (p ? 'Tree' : 'Plant'),
          style: plants(m.userData.species)?.id,
          mesh: m,
          index: i,
          matrix,
          p,
        }
        records.push(r)
        entries.set(r.id, r)
      }
    })
    library = Array.from(entries.values())
    if (session.studioBlank) {
      entries.clear()
      ranges.length = 0
      instances.clear()
      return
    }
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
      return ranges[lo]?.parent ?? ranges[lo]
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
      name: [r.label, placeName(centre), r.id.split(':').slice(1).join(':')]
        .filter(Boolean)
        .join(' · '),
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
      for (const part of [r, ...(r.parts ?? [])])
        for (let i = part.start; i < part.end; i++) {
          v.fromArray(original, 3 * i).applyMatrix4(matrix)
          if (o.removed || (o.hideMarks && part !== r)) v.set(0, 0, 0)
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
    if (session.studioBlank) return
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
  function familyKey(r) {
    if (r.mesh) return r.mesh.uuid
    const color = baked.geometry.attributes.color
    const sample = (i) =>
      Math.round(15 * color.getX(i)) +
      16 * Math.round(15 * color.getY(i)) +
      256 * Math.round(15 * color.getZ(i))
    return [
      r.label,
      r.end - r.start,
      sample(r.start),
      sample(r.end - 1),
      r.parts?.length,
      r.p?.w,
      r.p?.d,
    ].join(':')
  }
  function replica(r) {
    if (!r || r.root) return
    const b = describe(r),
      position = [],
      color = [],
      v = new T.Vector3(),
      c = new T.Color()
    const geo = r.mesh?.geometry ?? baked.geometry
    function append(i) {
      if (r.mesh) v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(r.matrix)
      else v.fromArray(original, i * 3)
      position.push(
        ...[(v.x - b.x) / b.w, (v.y - b.y) / b.h, (v.z - b.z) / b.d].map(
          (n) => Math.round(n * 10000) / 10000,
        ),
      )
      if (geo.attributes.color) c.fromBufferAttribute(geo.attributes.color, i)
      else c.copy(r.mesh.material.color)
      if (r.mesh?.instanceColor)
        c.multiply(new T.Color().fromBufferAttribute(r.mesh.instanceColor, r.index))
      color.push(...[c.r, c.g, c.b].map((n) => Math.round(n * 10000) / 10000))
    }
    if (r.mesh) {
      for (let i = 0; i < (geo.index?.count ?? geo.attributes.position.count); i++)
        append(geo.index ? geo.index.getX(i) : i)
    } else {
      const parts = [r, ...(r.parts ?? [])]
      if (parts.reduce((sum, p) => sum + p.end - p.start, 0) > 300000) return
      for (const part of parts) for (let i = part.start; i < part.end; i++) append(i)
    }
    return {
      w: Math.min(b.w, 150),
      h: Math.min(b.h, 150),
      d: Math.min(b.d, 150),
      solid: b.solid,
      color: '#ffffff',
      model: { position, color },
      name: b.name,
    }
  }
  return {
    entries,
    identify,
    capture,
    describe,
    apply,
    sync,
    pick,
    proxy,
    replica,
    familyKey,
    get library() {
      return library
    },
  }
}
