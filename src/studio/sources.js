import * as T from 'three'
import { createPieces, angles } from '../worlds/shared/pieces.js'
import { positionAsset } from '../worlds/format/assets.js'
import { propStyles } from '../worlds/format/styles.js'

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
  const { blocks, rings, session } = game
  const pieces = createPieces({ ...game, blocks })
  const { entries, ranges, instances, bounds } = pieces
  const interactive = new Map(),
    pickupNames = {
      'jump pickup': 'Jump',
      'dash pickup': 'Dash',
      'run pickup': 'Run',
      'run token': 'Run',
      'flow bolt': 'Flow bolt',
      'puzzle piece': 'Puzzle piece',
    }
  let previous = new Set(),
    library = []
  pieces.watch(true, () => {
    interactive.clear()
    previous.clear()
    for (const r of ranges) {
      r.family = r.p ? 'Platforms' : r.shape === 'structure' ? 'Structures' : 'Details'
      r.label = r.p
        ? (pieceNames[r.p.kind] ?? 'Platform')
        : r.shape === 'structure'
          ? 'Structure'
          : (detailNames[r.shape] ?? 'Detail')
    }
  })
  // The same species names the library uses.
  function plants(t) {
    const { region } = game.terrain
    let id = (region.isles ? 'isles-' : region.rift ? 'rift-' : 'highland-') + t
    if (region.isles && t < 2) id = 'rift-' + t
    return propStyles[id] && { id, name: propStyles[id].name }
  }
  function capture() {
    pieces.capture(true)
    for (const r of entries.values())
      if (r.mesh) {
        const species = plants(r.mesh.userData.species)
        r.label = species?.name ?? (r.p ? 'Tree' : 'Plant')
        r.style = species?.id
      }
    library = Array.from(entries.values())
    if (session.studioBlank) {
      entries.clear()
      ranges.length = 0
      instances.clear()
      return
    }
    rings.forEach((m, i) =>
      pieces.register('collectible:' + (m.ringId ?? i), 'collectible', m, {
        label: 'Collectible',
        ring: true,
        geometry: m.geometry,
        material: m.material,
      }),
    )
    pieces.capturePickups(!!session.mode)
    for (const r of entries.values())
      if (r.root) {
        r.label ??= pickupNames[r.type]
        r.root.traverse((n) => {
          if (n.isMesh) interactive.set(n, r)
        })
      }
  }
  function identify(hit) {
    const { object, faceIndex, instanceId } = hit
    if (object === pieces.baked) {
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
    const box = r.root ? new T.Box3() : bounds(r)
    if (r.root) {
      if (r.ring) box.setFromCenterAndSize(r.base, new T.Vector3(1.1, 1.1, 0.25))
      else if (r.label === 'Puzzle piece')
        box.setFromCenterAndSize(r.base, new T.Vector3(1.6, 1.6, 0.4))
      else box.setFromObject(r.root)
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
    const b = describe(r)
    pieces.place(r, {
      matrix: matrixFor(o, b),
      scale: new T.Vector3(o.w / b.w, o.h / b.h, o.d / b.d),
      turn: angles(o),
      removed: o.removed,
      hideMarks: o.hideMarks,
      reset: o === b,
    })
    if (r.ring) {
      r.studioScale = r.root.scale.clone()
      r.root.scale.multiplyScalar(r.styleSize ?? 1)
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
    return ray.intersectObjects(
      [pieces.baked, ...instances.keys(), ...interactive.keys()],
      false,
    )[0]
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
    const color = pieces.baked.geometry.attributes.color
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
    const geo = r.mesh?.geometry ?? pieces.baked.geometry
    function append(i) {
      if (r.mesh) v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(r.matrix)
      else v.fromArray(pieces.original, i * 3)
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
    pieces,
    matrixFor,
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
