import * as T from 'three'
import { createPieces, angles } from '../worlds/shared/pieces.js'
import { positionAsset } from './assets.js'
import { propStyles } from '../worlds/format/styles.js'
import { fullShape } from '../worlds/shared/tokens.js'
import { matter } from '../core/art.js'
import { hitCopies } from './instances.js'
import { crateName, flagsOf } from '../worlds/format/format.js'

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
// Loose details are named after what they are painted as.
const detailNames = {
  wood: 'Timber',
  stone: 'Stonework',
  plaster: 'Wall',
  tiles: 'Roof',
  leaf: 'Foliage',
  turf: 'Turf',
  metal: 'Metalwork',
  blade: 'Plant',
  crystal: 'Crystal',
}
const kinds = new Map(Object.entries(matter).map(([kind, value]) => [value, kind]))
export function sources(game, placeName = () => '') {
  const { blocks, rings, session } = game
  const pieces = createPieces({ ...game, blocks })
  const { entries, built, areas, bounds } = pieces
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
    library = [],
    stands = []
  pieces.watch(true, () => {
    interactive.clear()
    previous.clear()
  })
  function nameParts() {
    for (const r of built) {
      const structure = r.shape === 'structure',
        [{ area, start }] = r.spans,
        kind = kinds.get(area.geometry.attributes.matter.getX(start))
      r.family = r.p ? 'Platforms' : structure ? 'Structures' : 'Details'
      r.label = r.p
        ? (pieceNames[r.p.kind] ?? 'Platform')
        : structure
          ? 'Structure'
          : (detailNames[kind] ?? 'Block')
    }
  }
  // The same species names the library uses.
  function plants(t) {
    const { region } = game.terrain
    let id = (region.isles ? 'isles-' : region.rift ? 'rift-' : 'highland-') + t
    if (region.isles && t < 2) id = 'rift-' + t
    return propStyles[id] && { id, name: propStyles[id].name }
  }
  function capture() {
    pieces.capture()
    nameParts()
    stands = game.stands.list.slice()
    for (const r of entries.values())
      if (r.stand) {
        const species = plants(r.stand.species)
        r.label = species?.name ?? (r.p ? 'Tree' : 'Plant')
        r.style = species?.id
      }
    library = Array.from(entries.values())
    // Everything in a world file is a placed piece, apart from the parts its code has named.
    if (game.terrain.region.file) {
      for (const r of entries.values()) if (!r.part) entries.delete(r.id)
      library = []
      stands = []
      return
    }
    rings.forEach((m, i) =>
      pieces.register('collectible:' + (m.ringId ?? i), 'collectible', m, {
        label: 'Collectible',
        ring: true,
        geometry: fullShape(m.geometry),
        material: m.material,
      }),
    )
    pieces.capturePickups(!!session.mode)
    for (const r of entries.values())
      if (r.root) {
        r.label ??= r.crate ? crateName(r.item) : pickupNames[r.type]
        r.root.traverse((n) => {
          if (n.isMesh) interactive.set(n, r)
        })
      }
  }
  // The original piece under a ray, and where it was met.
  function pick(caster) {
    const [found] = caster.intersectObjects([...areas.keys(), ...interactive.keys()], false)
    let best = found && {
      point: found.point,
      distance: found.distance,
      piece: interactive.get(found.object) ?? pieces.find(found.object, found.faceIndex),
    }
    stands.forEach((stand, j) => {
      const copy = hitCopies(stand, caster.ray)
      if (copy && (!best || copy.distance < best.distance))
        best = {
          point: copy.point,
          distance: copy.distance,
          piece: entries.get('plant:' + j + ':' + copy.n),
        }
    })
    return best
  }
  function describe(r) {
    if (r.o) return r.o
    if (r.part) return (r.o = describePart(r))
    const box = r.root ? new T.Box3() : bounds(r)
    if (r.root) {
      if (r.ring) box.setFromCenterAndSize(r.base, new T.Vector3(1.1, 1.1, 0.25))
      else if (r.label === 'Puzzle piece')
        box.setFromCenterAndSize(r.base, new T.Vector3(1.6, 1.6, 0.4))
      // Its light is far taller than the crate.
      else if (r.crate)
        box.setFromCenterAndSize(
          new T.Vector3(r.base.x, r.base.y + 1.1, r.base.z),
          new T.Vector3(1.7, 2.2, 1.7),
        )
      else box.setFromObject(r.root)
    }
    const size = box.getSize(new T.Vector3()),
      centre = box.getCenter(new T.Vector3())
    r.o = {
      id: r.id,
      name: [r.label, placeName(centre), r.id.split(':').slice(1).join(':')]
        .filter(Boolean)
        .join(' · '),
      kind: r.crate ? 'Gear crate' : r.label,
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
      ...r.flags,
      ...(r.crate && { item: r.item }),
    }
    return r.o
  }
  // A part's box is centred on its anchor, so it turns and grows from there.
  function describePart(r) {
    const { min, max } = bounds(r),
      [x, y, z] = r.anchor,
      words = r.part.replace(/[-_]+/g, ' '),
      across = (from, to, middle) => Math.max(0.1, 2 * Math.max(middle - from, to - middle))
    return {
      id: r.id,
      name: words[0].toUpperCase() + words.slice(1),
      kind: 'Part',
      x,
      y,
      z,
      w: across(min.x, max.x, x),
      h: Math.max(0.1, max.y - y),
      d: across(min.z, max.z, z),
      solid: r.solids.length > 0,
      yaw: 0,
      color: '#ffffff',
      native: true,
    }
  }
  // What the file keeps about a part: only what is different from how it was built.
  function changeOf(r, o) {
    const b = describe(r),
      differs = (list, usual, by) =>
        list.some((n, i) => Math.abs(n - usual[i]) > by) ? list : undefined
    if (o.removed) return { part: r.part, removed: true }
    return {
      part: r.part,
      to: differs([o.x, o.y, o.z], r.anchor, 0.0005),
      scale: differs([o.w / b.w, o.h / b.h, o.d / b.d], [1, 1, 1], 0.00001),
      turn: differs([o.pitch || 0, o.yaw || 0, o.roll || 0], [0, 0, 0], 0.0005),
    }
  }
  // Put back the changes a file holds. The rest name parts that aren't here any more.
  function restore(changes) {
    const edits = {},
      rest = []
    for (const change of changes) {
      const r = entries.get('part:' + change.part)
      if (!r) {
        rest.push(change)
        continue
      }
      const o = { ...describe(r), change },
        [w, h, d] = change.scale ?? [1, 1, 1]
      if (change.to) [o.x, o.y, o.z] = change.to
      if (change.turn) [o.pitch, o.yaw, o.roll] = change.turn
      edits[r.id] = { ...o, w: o.w * w, h: o.h * h, d: o.d * d }
      if (change.removed) edits[r.id].removed = true
    }
    return { edits, rest }
  }
  function matrixFor(o, b) {
    return new T.Matrix4()
      .makeTranslation(o.x, o.y, o.z)
      .multiply(new T.Matrix4().makeRotationFromEuler(angles(o)))
      .multiply(new T.Matrix4().makeScale(o.w / b.w, o.h / b.h, o.d / b.d))
      .multiply(new T.Matrix4().makeTranslation(-b.x, -b.y, -b.z))
  }
  // Where a plant stands now, against where it was planted.
  function moved(r) {
    return new T.Matrix4().fromArray(r.stand.data, r.index * 16).multiply(r.matrix.clone().invert())
  }
  function apply(o) {
    const r = entries.get(o.id)
    if (!r) return
    const b = describe(r)
    if (r.part) o.change = changeOf(r, o)
    pieces.place(r, {
      change: o.change,
      matrix: matrixFor(o, b),
      scale: new T.Vector3(o.w / b.w, o.h / b.h, o.d / b.d),
      turn: angles(o),
      removed: o.removed,
      hideMarks: o.hideMarks,
      flags: r.flags && flagsOf({ ...r.flags, ...o }),
      item: o.item,
    })
    if (r.ring) {
      r.studioScale = r.root.scale.clone()
      r.root.scale.multiplyScalar(r.styleSize ?? 1)
    }
    if (r.stand) r.stand.bounds = null
    previous.add(r.id)
  }
  function sync(edits) {
    for (const id of previous) if (!edits[id]) apply(describe(entries.get(id)))
    previous.clear()
    for (const o of Object.values(edits)) apply(o)
    pieces.steer()
  }
  function proxy(o) {
    const box = new T.Mesh(
      new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new T.MeshBasicMaterial({ visible: false }),
    )
    positionAsset(box, o)
    return box
  }
  // Pieces built the same way share a key, so the library shows each once.
  function familyKey(r) {
    if (r.stand) return 'plant:' + r.stand.species
    const total = r.spans.reduce((sum, span) => sum + span.count, 0),
      { area, start, count } = r.spans[0],
      { color } = area.geometry.attributes
    const sample = (i) =>
      [color.getX(i), color.getY(i), color.getZ(i)].map((n) => Math.round(15 * n)).join('.')
    return [
      r.label,
      total,
      sample(start),
      sample(start + count - 1),
      r.parts?.length,
      r.p?.w,
      r.p?.d,
    ].join(':')
  }
  // A copy of an original piece that can be placed anywhere.
  function replica(r) {
    if (!r || r.root) return
    const b = describe(r)
    if ([r, ...(r.parts ?? [])].flatMap((p) => p.spans ?? []).some((s) => s.faces > 100000)) return
    const { position, color } = pieces.soup(r),
      from = [b.x, b.y, b.z],
      size = [b.w, b.h, b.d]
    return {
      w: Math.min(b.w, 400),
      h: Math.min(b.h, 400),
      d: Math.min(b.d, 400),
      solid: b.solid,
      color: '#ffffff',
      model: {
        position: position.map((n, i) => +((n - from[i % 3]) / size[i % 3]).toFixed(4)),
        color: color.map((n) => +n.toFixed(4)),
      },
      name: b.name,
    }
  }
  return {
    entries,
    pieces,
    matrixFor,
    moved,
    capture,
    restore,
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
