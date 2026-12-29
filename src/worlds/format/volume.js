import * as T from 'three'
import { tipOf } from './brush.js'
import { carved, earth } from './carved.js'
import { write } from './format.js'
import { beds, belowOf, createLandPieces } from './land-pieces.js'
import { createMould, isStroke, strokeBox } from './mould.js'
import { terrainHit } from './sculpt.js'
import { groundOf, surfaces } from './surfaces.js'
import { createTerrain, faceOf, topColor } from './terrain.js'

// Constructive brushes are evaluated in order. A column can have several
// disjoint solid intervals, unlike the fast landscape height field.
export function column(x, z, ground, ops, spans = [[-Infinity, ground]]) {
  for (const op of ops) {
    const h = tipOf(op).half(x - op.x, z - op.z)
    if (h <= 0) continue
    const lo = op.y - h,
      hi = op.y + h
    if (op.mode === 'Dig') {
      spans = spans.flatMap(([a, b]) =>
        b <= lo || a >= hi
          ? [[a, b]]
          : [...(a < lo ? [[a, lo]] : []), ...(b > hi ? [[hi, b]] : [])],
      )
    } else {
      spans.push([lo, hi])
      spans.sort((a, b) => a[0] - b[0])
      const merged = []
      for (const s of spans) {
        if (merged.length && merged.at(-1)[1] >= s[0])
          merged.at(-1)[1] = Math.max(s[1], merged.at(-1)[1])
        else merged.push(s)
      }
      spans = merged
    }
  }
  return spans
}
const onGround = (ops) => ops.filter((op) => op.target !== 'shapes')
// Two sets of solid spans as one.
function join(a, b) {
  const merged = []
  for (const s of [...a, ...b].sort((p, q) => p[0] - q[0]))
    if (merged.length && merged.at(-1)[1] >= s[0])
      merged.at(-1)[1] = Math.max(s[1], merged.at(-1)[1])
    else merged.push([...s])
  return merged
}
// Open air between the solid spans of one column, bottom to top.
export function gaps(spans) {
  return spans.map(([, top], i) => [top, spans[i + 1]?.[0] ?? Infinity])
}
// What the finished land depends on, as one text. Nothing for a world that isn't a file.
function landKey(draft, heights) {
  if (!draft?.world) return null
  const { ground, land, strokes, dug, terrain, pieces, climate, size } = write(draft)
  let sum = 0
  for (let n = 0; n < heights.length; n++) sum = (Math.imul(sum, 31) + heights[n] * 1000) | 0
  return JSON.stringify([sum, ground, land, strokes, dug, terrain, pieces, climate, size])
}
// `shown` says which land to draw, as Studio can hide some while editing.
export function volumes(game, getDraft, shown = () => true) {
  const landOf = (kind) => getDraft().objects.filter((o) => o.kind === kind && shown(o))
  const {
    terrain: { surface },
    landscapeSource,
    display,
    actor,
  } = game
  const { grid, axisIndex } = surface
  const terrain = createTerrain(),
    // The land shapes strokes were made on, and all the others, which strokes leave alone.
    worked = createTerrain(),
    others = createTerrain(),
    level = (x, z) => surface.baseHeight(x, z),
    pieces = createLandPieces(false, level),
    mould = createMould(surface, worked, pieces),
    // A quick, rough version of the same, for land pieces that are being dragged.
    held = createLandPieces(true, level),
    rough = createMould(surface, worked, held, 1, 2.25),
    // Rougher still, for a whole mountain.
    rougher = createMould(surface, worked, held, 0.5, 4.5),
    roughest = createMould(surface, worked, held, 0.25, 6),
    roughed = new Set(),
    // Tiles with land pieces that have been let go of, still to be worked out in full.
    due = new Set(),
    // The ones that have been, ready to be shown.
    ready = new Set()
  // The colours of a face that belongs to a land shape or a land piece. Pieces that were
  // given none look like the ground, which may be nothing special.
  const look = (o) => {
      if (o.liquid && o.surface === 'ground') o = { ...o, surface: beds[o.liquid] }
      const { world } = getDraft(),
        plain =
          o.kind === 'Land' &&
          o.surface === 'ground' &&
          o.sides === 'auto' &&
          o.color === '#ffffff' &&
          !o.sideColor &&
          !o.effect
      const top =
        plain && surfaces[groundOf(world)].natural
          ? null
          : faceOf(o, groundOf(world), world?.ground.color, world?.ground.effect)
      if ((o.lowSurface ?? 'auto') === 'auto') return top
      // A bottom with a surface of its own. In a hollow that is the floor, which faces up.
      const own = { ...o, id: o.id + '/low', surface: o.lowSurface, sides: o.lowSurface },
        plainly = { ...own, color: '#ffffff', sideColor: null },
        low = faceOf(plainly, groundOf(world), null, null, !o.hollow)
      if (o.hollow) return (way) => (way.y > 0.12 ? low(way) : (top?.(way) ?? null))
      // It starts at a level line round the piece, which makes a clean edge.
      const beneath = belowOf(o),
        both = (way) => (way.y < 0.6 ? low(way) : (top?.(way) ?? null))
      return Object.assign((way) => top?.(way) ?? null, {
        at: (x, y, z) => (beneath(x, y, z) ? both : top),
      })
    },
    // What the ground turns into on high land.
    tones = () => {
      const { world } = getDraft(),
        { high } = surfaces[groundOf(world)]
      return high && !world.ground.color ? high.flatMap((c) => new T.Color(c).toArray()) : null
    }
  for (const one of [mould, rough, rougher, roughest]) Object.assign(one, { look, tones })
  const group = new T.Group(),
    regions = new Map(),
    hidden = new Set(),
    // Tiles whose land has changed since they were last drawn.
    stale = new Set()

  display.scene.add(group)
  // Studio and its playtests show the same land, and working it in takes a while. In Studio
  // `region.shelf` is where one leaves it for the other.
  const { region } = game.terrain
  function leave() {
    if (!regions.size && !terrain.size) return
    // Land that is missing some of its pieces is no use to a playtest.
    if (!getDraft().objects.every(shown)) return forget()
    if (roughed.size) land()
    catchUp()
    let key = null
    try {
      key = landKey(getDraft(), surface.heights)
    } catch {
      // A draft with mistakes in it can't be played, so there is nothing to leave.
    }
    if (!key) return
    forget()
    region.shelf.land = {
      key,
      ops: [...getDraft().volumes],
      tiles: [...regions.values()].filter((tile) => tile.obj),
      hidden: [...hidden],
      reached: new Map(reached),
      mould: mould.take(),
      shapes: region.shelf.shapes(),
    }
    group.clear()
  }
  function forget() {
    for (const { obj } of region?.shelf?.land?.tiles ?? []) obj.geometry.dispose()
    if (region?.shelf) region.shelf.land = null
  }
  // Take up what was left, if the land is still the same. Says whether it was.
  function resume() {
    const left = region?.shelf?.land
    if (!left) return false
    if (!getDraft().objects.every(shown)) {
      forget()
      return false
    }
    if (left.key !== landKey(getDraft(), surface.heights)) {
      forget()
      return false
    }
    region.shelf.land = null
    region.shelf.made = left.shapes
    const { ground } = landscapeSource,
      own = new Map(left.ops.map((op, i) => [op, getDraft().volumes[i]])),
      same = (op) => own.get(op)
    share()
    mould.give(left.mould, same)
    for (const [op, box] of left.reached) if (same(op)) reached.set(same(op), box)
    for (const tile of left.tiles) {
      tile.ops = tile.ops.map(same)
      if (tile.moulded) tile.moulded = mould
      tile.obj.material = ground.material
      regions.set(tile.key, tile)
      group.add(tile.obj)
    }
    for (const k of left.hidden) {
      hidden.add(k)
      ground.cut(k, true)
    }
    if (hidden.size) grid.cutMask = hidden
    digStrokes()
    standing = stoodOn()
    return true
  }
  function clear() {
    if (region?.shelf) leave()
    drop()
  }
  function drop() {
    terrain.set([])
    terrain.dig([])
    worked.set([])
    others.set([])
    mould.clear()
    smooth()
    due.clear()
    pieces.clear()
    standing = new Map()
    for (const g of group.children) g.geometry.dispose()
    for (const tile of ready) tile.next?.geometry.dispose()
    ready.clear()
    group.clear()
    regions.clear()
    hidden.clear()
    stale.clear()
    reached.clear()
    grid.volumeFloor = grid.volumeSolid = grid.volumeContact = grid.cutMask = undefined
    grid.shaped = false
    surface.toneAt = undefined
  }
  function render(tile) {
    build(tile)
    show(tile)
  }
  function build(tile) {
    stale.delete(tile)
    tile.next?.geometry.dispose()
    tile.next = null
    if (!tile.moulded && !tile.cells.size) return
    tile.next = meshOf(tile.cells, tile.ops, tile.moulded, squareOf(tile))
    if (tile.moulded === mould && !mould.active) mould.rest(squareOf(tile))
  }
  function meshOf(cells, ops, from, square) {
    const { ground } = landscapeSource,
      mesh = new T.Mesh(carved(surface, ground, cells, ops, from ?? null, square), ground.material)
    mesh.receiveShadow = true
    mesh.castShadow = true
    return mesh
  }
  function show(tile) {
    swap(tile)
    takeDown(tile)
    tile.obj = tile.next
    tile.next = null
    if (tile.obj) group.add(tile.obj)
  }
  function takeDown(tile) {
    for (const mesh of [tile.obj, tile.block?.mesh]) {
      mesh?.geometry.dispose()
      mesh?.removeFromParent()
    }
    for (const one of tile.block?.tiles ?? []) one.block = null
    tile.obj = null
  }
  // Take the squares a tile covers out of the flat ground, and put back those it has left.
  function swap(tile) {
    const { ground } = landscapeSource
    ready.delete(tile)
    // The flat ground goes as its replacement arrives, so there is never a gap.
    for (const k of tile.freed ?? []) if (!tile.cells.has(k)) uncover(k)
    tile.freed = null
    for (const k of tile.fresh) {
      if (hidden.has(k)) continue
      hidden.add(k)
      ground.cut(k, true)
    }
    tile.fresh.length = 0
    if (hidden.size) grid.cutMask = hidden
  }
  // The flat ground comes back.
  function uncover(k) {
    if (hidden.delete(k)) landscapeSource.ground.cut(k, false)
  }
  // Draw what has changed, for about this many milliseconds. Says whether there is more.
  function catchUp(budget = Infinity) {
    const until = performance.now() + budget
    for (const tile of due) {
      due.delete(tile)
      mould.lay(roomIn(tile))
      remark(tile, mould, true)
      build(tile)
      ready.add(tile)
      // Rough and finished tiles don't meet exactly, so they change over all at once.
      if (!due.size) {
        for (const one of ready) show(one)
        smooth()
        if (!playing) hold()
      }
      if (performance.now() >= until) return true
    }
    for (const tile of stale) {
      render(tile)
      if (performance.now() >= until) break
    }
    return stale.size > 0
  }
  // Nothing is drawn roughly any more.
  function smooth() {
    rough.clear()
    rougher.clear()
    roughest.clear()
    roughed.clear()
    held.clear()
  }
  // Take a square out of the flat ground, unless the brush misses the surface there.
  function claim(tile, op, k) {
    if (hidden.has(k) || op.target === 'shapes') return
    // A hole through a shape above can leave the ground alone.
    const corners = [k, k + 1, k + grid.stride, k + grid.stride + 1]
    if (
      op.mode === 'Dig' &&
      op.y - tipOf(op).rise > Math.max(...corners.map((n) => surface.heights[n])) + 0.2
    )
      return
    hidden.add(k)
    tile.cells.add(k)
    landscapeSource.ground.cut(k, true)
  }
  const tileOf = (key) => {
    if (!regions.has(key)) regions.set(key, { key, cells: new Set(), fresh: [], ops: [] })
    return regions.get(key)
  }
  // How the columns of a mould change each square of some of the ground: not at all, only
  // above or below it, or right at its surface, so that it has to go.
  function around(i0, j0, i1, j1, { split, rise, levels }, each, done) {
    const { heights } = surface,
      { stride: s } = grid,
      steps = Math.ceil(split),
      // A rough block covers several squares, so ask about it once.
      [a0, b0] = [Math.floor(i0 * split), Math.floor(j0 * split)],
      wide = Math.floor(i1 * split) + steps - a0,
      asked = new Array(wide * (Math.floor(j1 * split) + steps - b0))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * s + i
        if (done?.[k]) continue
        if (done) done[k] = 1
        const low = Math.min(heights[k], heights[k + 1], heights[k + s], heights[k + s + 1]),
          high = Math.max(heights[k], heights[k + 1], heights[k + s], heights[k + s + 1])
        let some = false,
          open = false
        for (let n = 0; n < steps * steps; n++) {
          const a = Math.floor(i * split) + (n % steps),
            b = Math.floor(j * split) + Math.floor(n / steps),
            at = (b - b0) * wide + a - a0,
            range = (asked[at] ??= levels(a, b) ?? false)
          if (!range) continue
          some = true
          if (range[0] * rise <= high && (range[1] + 1) * rise >= low) open = true
        }
        each(k, some, open, i, j)
      }
  }
  // These columns have been worked on. Take the squares they change out of the flat ground.
  // `done` notes the squares seen, for boxes that overlap.
  function mark({ a0, a1, b0, b1 }, from = mould, done) {
    const { split } = from,
      touched = new Set(),
      i1 = Math.min(grid.stride - 2, Math.ceil((a1 + 1) / split) - 1),
      j1 = Math.min(grid.zGrid.length - 2, Math.ceil((b1 + 1) / split) - 1)
    const take = (k, some, open, i, j) => {
      if (!some) return
      const tile = tileOf((j >> 3) * 1024 + (i >> 3))
      tile.moulded = from
      touched.add(tile)
      if (!open) return
      tile.cells.add(k)
      if (!hidden.has(k)) tile.fresh.push(k)
    }
    around(Math.floor(a0 / split), Math.floor(b0 / split), i1, j1, from, take, done)
    return touched
  }
  // A stroke made on one land shape goes wherever that shape goes. `from` is where the shape
  // stood and how it was turned when the stroke was made.
  const poseOf = ({ x, y, z, yaw = 0 }) => [x, y, z, yaw]
  function placed(op) {
    const o = op.from && getDraft().objects.find(({ id }) => id === op.on[0])
    if (!o || poseOf(o).every((v, i) => Math.abs(v - op.from[i]) < 1e-6)) return op
    const [x, y, z, yaw] = op.from,
      turn = T.MathUtils.degToRad((o.yaw ?? 0) - yaw),
      up = new T.Vector3(0, 1, 0),
      at = new T.Vector3()
    return {
      ...op,
      path: op.path.map(([a, b, c, ...way]) => [
        ...at
          .set(a - x, b - y, c - z)
          .applyAxisAngle(up, turn)
          .add(o),
        ...at.fromArray(way).applyAxisAngle(up, turn),
      ]),
      turn: ((((op.turn ?? 0) + o.yaw - yaw) % 360) + 360) % 360,
      // Its uneven edge turns too.
      spin: o.yaw - yaw,
    }
  }
  // What strokes have dug, for the land shapes to be cut by.
  function digStrokes() {
    terrain.dig(
      getDraft().volumes.filter((op) => isStroke(op) && op.mode === 'Dig'),
      (x, y, z) => 0.05 - mould.dug(x, y, z),
      mould.reaches,
    )
  }
  // Where each stroke was worked in, as a box.
  const reached = new Map()
  // Work strokes in again, in order, with the land as it is now: all of them, or those that
  // have to do with the land inside a box. Returns the tiles to draw again.
  function remould(except, region) {
    share()
    const { volumes } = getDraft(),
      ops = volumes.filter((op) => op !== except).map((op) => ({ op, at: placed(op) }))
    for (const item of ops) if (isStroke(item.op)) item.box = strokeBox(item.at)
    if (region) {
      // A stroke worked in again changes the land under any other that crosses it.
      region = region.clone()
      const waiting = new Set(ops.filter(({ box }) => box))
      for (let before = -1; before !== waiting.size;) {
        before = waiting.size
        for (const item of waiting) {
          const was = reached.get(item.op)
          if (!region.intersectsBox(item.box) && !(was && region.intersectsBox(was))) continue
          waiting.delete(item)
          region.union(item.box)
          if (was) region.union(was)
        }
      }
      mould.forget(region)
    } else {
      mould.clear()
      reached.clear()
    }
    const inside = ({ op, box }) =>
        !region || (box ? region.intersectsBox(box) : touches(op, region)),
      again = ops.filter(inside),
      changed = new Set()
    const seen = new Uint8Array(surface.heights.length)
    for (const part of mould.lay(region))
      for (const tile of mark(part, mould, seen)) changed.add(tile)
    again.forEach(({ op, at, box }, n) => {
      if (box) {
        const part = mould.apply(at)
        mould.finish()
        reached.set(op, box)
        if (part) for (const tile of mark(part)) changed.add(tile)
      } else if (again.some((later, k) => k > n && later.box && touches(op, later.box)))
        mould.bake(op)
    })
    digStrokes()
    standing = stoodOn()
    return changed
  }
  const touches = (op, box) =>
    box.distanceToPoint(new T.Vector3(op.x, op.y, op.z)) < Math.max(tipOf(op).reach, tipOf(op).rise)
  // The land shapes that strokes were made on, as they were at the time.
  let standing = new Map()
  function stoodOn() {
    const { objects, volumes } = getDraft(),
      on = new Set(volumes.flatMap((op) => op.on ?? [])),
      list = new Map()
    if (on.size)
      for (const o of objects)
        if (o.kind === 'Terrain' && on.has(o.id)) list.set(o.id, { o, text: JSON.stringify(o) })
    return list
  }
  // The box round every one of those that has changed since, before and after. Nothing when
  // they are all as they were.
  function shifted() {
    const now = stoodOn(),
      region = new T.Box3()
    for (const id of new Set([...standing.keys(), ...now.keys()])) {
      if (standing.get(id)?.text === now.get(id)?.text) continue
      for (const item of [standing.get(id), now.get(id)]) if (item) region.union(roomOf(item.o))
      for (const op of getDraft().volumes) {
        if (!op.on?.includes(id)) continue
        region.union(strokeBox(placed(op)))
        if (reached.has(op)) region.union(reached.get(op))
      }
    }
    return region.isEmpty() ? null : region
  }
  // Everywhere a land shape can change the ground, at any height.
  function roomOf({ x, z, w, d }) {
    const far = Math.hypot(w, d) / 2 + 30
    return new T.Box3(new T.Vector3(x - far, -1e4, z - far), new T.Vector3(x + far, 1e4, z + far))
  }
  // Share the shapes out between those strokes were made on and the rest.
  function share() {
    const { volumes } = getDraft(),
      on = new Set(volumes.flatMap((op) => op.on ?? [])),
      shapes = landOf('Terrain')
    worked.set(shapes.filter((o) => on.has(o.id)))
    others.set(pieces.size || volumes.some(isStroke) ? shapes.filter((o) => !on.has(o.id)) : [])
  }
  // The shapes a stroke at this point works on: any that grow from the ground within its
  // reach, and one in the air only when it is the one pointed at.
  function under([x, y, z], radius) {
    return terrain.list
      .filter((p) => {
        const d = p.depthAt(...p.local(x, z))
        if (!p.floating && !p.arch) return d > -radius
        if (d < -0.4) return false
        const inner = Math.max(d, 1e-4),
          at = p.local(x, z)
        return y < p.top(inner, ...at) + 0.4 && y > (p.under(inner, ...at) ?? -1e4) - 0.4
      })
      .map((p) => p.o.id)
  }
  const joinBoxes = (a, b) =>
    a
      ? {
          a0: Math.min(a.a0, b.a0),
          a1: Math.max(a.a1, b.a1),
          b0: Math.min(a.b0, b.b0),
          b1: Math.max(a.b1, b.b1),
        }
      : b
  // Draw a stroke as it is made. `to` takes it to a new point, and `again` redoes it after
  // its strength has changed. Both say which land shapes to draw again.
  function draw(op) {
    if (due.size) catchUp()
    const holes = getDraft().volumes.filter((o) => !isStroke(o))
    // Holes with exact edges become part of the land they are worked into.
    const crisp = (part) => {
      const box = strokeBox(part)
      return holes.filter((o) => !mould.baked(o) && touches(o, box))
    }
    mould.start(op)
    digStrokes()
    const show = (box) => {
      if (!box) return
      for (const tile of mark(box)) stale.add(tile)
      reached.set(op, strokeBox(op))
      if (!playing) hold()
    }
    // Put the land back as it was around the stroke, then draw the stroke again.
    const over = (region) => {
      mould.finish()
      redraw(op, region)
      for (const hole of crisp(op)) mould.bake(hole)
      mould.start(op)
      show(mould.apply(op))
    }
    return {
      to(...points) {
        op.path.push(...points)
        const fresh = points
          .flatMap((p) => under(p, op.radius))
          .filter((id) => !op.on?.includes(id))
        if (fresh.length) {
          op.on = [...new Set([...(op.on ?? []), ...fresh])]
          const { objects, volumes } = getDraft(),
            [only] = objects.filter(({ id }) => id === op.on[0])
          if (op.on.length === 1) op.from = poseOf(only)
          else delete op.from
          const known = new Set(volumes.flatMap((o) => (o === op ? [] : (o.on ?? []))))
          if (fresh.some((id) => !known.has(id))) {
            // The numbers have to hold this shape too.
            const region = strokeBox(op)
            for (const o of objects) if (fresh.includes(o.id)) region.union(roomOf(o))
            return over(region)
          }
        }
        const more = crisp({ ...op, path: op.path.slice(-1 - points.length) })
        if (!more.length) return show(points.map(mould.to).filter(Boolean).reduce(joinBoxes, null))
        over(strokeBox(op))
      },
      again: () => show(mould.again()),
      end: () => mould.finish(),
    }
  }
  // The solid stretches at one spot, or how they were before the stroke being drawn.
  const solidAt = (x, z, before = false) => {
    const y = surface.baseHeight(x, z)
    return spans(x, z, y, before) ?? [[-Infinity, y]]
  }
  // The way the land faces around a point, evened out over the size of a brush.
  function facing(p, size) {
    const n = new T.Vector3()
    for (let j = -4; j <= 4; j++)
      for (let i = -4; i <= 4; i++) {
        const [dx, dz] = [(i / 4.4) * size, (j / 4.4) * size],
          tall = Math.sqrt(size * size - dx * dx - dz * dz)
        if (!(tall > 0)) continue
        for (const [a, b] of solidAt(p.x + dx, p.z + dz, true)) {
          const lo = Math.max(a - p.y, -tall),
            hi = Math.min(b - p.y, tall)
          if (hi <= lo) continue
          n.x -= dx * (hi - lo)
          n.y -= (hi * hi - lo * lo) / 2
          n.z -= dz * (hi - lo)
        }
      }
    return n.lengthSq() < 1e-6 ? n.set(0, 1, 0) : n.normalize()
  }
  // Where a line of sight meets the land as it was before the stroke being drawn.
  function trace({ origin, direction }, near, far) {
    const p = new T.Vector3(),
      inside = (t) => {
        p.copy(origin).addScaledVector(direction, t)
        return solidAt(p.x, p.z, true).some(([a, b]) => p.y > a && p.y < b)
      }
    for (let t = Math.max(0, near); t < far; t += 0.3) {
      if (!inside(t)) continue
      let [lo, hi] = [Math.max(0, t - 0.3), t]
      for (let i = 0; i < 8; i++) {
        const middle = (lo + hi) / 2
        if (inside(middle)) hi = middle
        else lo = middle
      }
      return p.copy(origin).addScaledVector(direction, hi).clone()
    }
    return null
  }
  function update(op, defer = false) {
    const { xGrid: X, zGrid: Z, stride: s } = grid
    const { reach } = tipOf(op)
    const i0 = Math.max(0, Math.floor(axisIndex(op.x - reach, -164, 76)) - 1)
    const i1 = Math.min(X.length - 2, Math.ceil(axisIndex(op.x + reach, -164, 76)))
    const j0 = Math.max(0, Math.floor(axisIndex(op.z - reach, -320, -92)) - 1)
    const j1 = Math.min(Z.length - 2, Math.ceil(axisIndex(op.z + reach, -320, -92)))
    const touched = new Set()
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const tile = tileOf((j >> 3) * 1024 + (i >> 3))
        if (!touched.has(tile)) {
          tile.ops.push(op)
          touched.add(tile)
        }
        claim(tile, op, j * s + i)
      }
    grid.cutMask = hidden
    if (!defer) for (const tile of touched) render(tile)
  }
  // Strokes were worked in again, everywhere or inside a box, so draw what they touch.
  function redraw(except, region) {
    if (due.size) catchUp()
    const changed = remould(except, region)
    for (const tile of regions.values()) {
      if (!tile.moulded || (region && !changed.has(tile) && !region.intersectsBox(roomIn(tile))))
        continue
      remark(tile)
    }
  }
  // Work out again which squares of the ground a tile replaces. With `later`, squares it no
  // longer needs come back when the tile is shown.
  function remark(tile, from = mould, later = false) {
    tile.moulded = null
    const [i, j, i1, j1] = squareOf(tile),
      { split } = from
    if (tile.ops.length) {
      reclaim(tile)
      mark({ a0: i * split, a1: i1 * split - 1, b0: j * split, b1: j1 * split - 1 }, from)
    } else {
      tile.fresh.length = 0
      // Most squares stay as they are, so only the ones that change are shown or hidden.
      around(i, j, i1 - 1, j1 - 1, from, (k, some, open) => {
        if (some) tile.moulded = from
        if (open) {
          if (!hidden.has(k)) tile.fresh.push(k)
          tile.cells.add(k)
        } else if (tile.cells.delete(k)) {
          if (later) (tile.freed ??= []).push(k)
          else uncover(k)
        }
      })
    }
    stale.add(tile)
  }
  // Draw land pieces roughly where they are now, quickly enough to follow a drag. The rest of
  // the land is left as it was until `land` works them in. Gives the box round what changed.
  function sketch() {
    const start = performance.now()
    if (!roughed.size) held.follow(pieces)
    const box = held.set(landPieces(), roughed.size ? undefined : pieces.known)
    if (!box) return null
    const { x, z } = box.getSize(new T.Vector3()),
      free = getDraft().volumes.every(isStroke),
      wide = free ? x * z : 0,
      size = Math.max(wide > 18000 ? 2 : wide > 5000 ? 1 : 0, free ? strain : 0),
      from = [rough, rougher, roughest][size]
    rough.forget(box)
    rougher.forget(box)
    roughest.forget(box)
    const { xGrid: X, zGrid: Z } = grid,
      last = (list) => (list.length - 2) >> 3,
      [i0, i1] = [box.min.x, box.max.x].map((x) => Math.floor(axisIndex(x, -164, 76)) >> 3),
      [j0, j1] = [box.min.z, box.max.z].map((z) => Math.floor(axisIndex(z, -320, -92)) >> 3),
      tiles = new Set()
    for (let j = Math.max(0, j0); j <= Math.min(last(Z), j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(last(X), i1); i++) {
        const tile = tileOf(j * 1024 + i)
        // Blocks are drawn again as a whole.
        for (const one of tile.block?.tiles ?? [tile]) tiles.add(one)
      }
    // Whole tiles, as the last ones may have been drawn from another of the rough moulds.
    // So few points go into the roughest tiles that most of the work would be their edges.
    const blocks = from.split < 1 && !getDraft().volumes.length ? inBlocks(tiles) : [],
      room = box.clone()
    for (const tile of tiles) room.union(roomIn(tile))
    from.lay(room)
    for (const tile of tiles) {
      remark(tile, from)
      if (!blocks.length) render(tile)
      due.delete(tile)
      roughed.add(tile)
    }
    for (const block of blocks) drawBlock(block, from)
    hold()
    // When this can't keep up with the screen, carry on more roughly.
    slow = performance.now() - start > 13 ? slow + 1 : 0
    if (slow > 1 && size < 2) {
      strain = size + 1
      slow = 0
    }
    return box
  }
  let strain = 0,
    slow = 0
  // Share tiles out into blocks of up to four by four, and add any that are missing from one.
  function inBlocks(tiles) {
    const blocks = new Map()
    for (const { key } of tiles) {
      const [i, j] = [key % 1024, key >> 10],
        name = (j >> 2) * 1024 + (i >> 2),
        block = blocks.get(name)
      if (!block) blocks.set(name, { i0: i, j0: j, i1: i, j1: j })
      else {
        block.i0 = Math.min(block.i0, i)
        block.j0 = Math.min(block.j0, j)
        block.i1 = Math.max(block.i1, i)
        block.j1 = Math.max(block.j1, j)
      }
    }
    return [...blocks.values()].map(({ i0, j0, i1, j1 }) => {
      const some = []
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) some.push(tileOf(j * 1024 + i))
      for (const tile of some) tiles.add(tile)
      return some
    })
  }
  // Draw a block of rough tiles as one mesh.
  function drawBlock(tiles, from) {
    const [i0, j0] = squareOf(tiles[0]),
      [, , i1, j1] = squareOf(tiles.at(-1)),
      mesh = meshOf(
        tiles.flatMap(({ cells }) => [...cells]),
        [],
        from,
        [i0, j0, i1, j1],
      ),
      block = { tiles, mesh }
    for (const tile of tiles) {
      stale.delete(tile)
      tile.next?.geometry.dispose()
      tile.next = null
      swap(tile)
      takeDown(tile)
    }
    for (const tile of tiles) tile.block = block
    group.add(mesh)
  }
  const landPieces = () => landOf('Land')
  // Strokes were added or taken away. False when it takes more than that to catch up.
  function restroke(ops) {
    if (!mould.size || !ops.every(isStroke)) return false
    const region = new T.Box3()
    for (const op of ops) {
      region.union(strokeBox(placed(op)))
      if (reached.has(op)) region.union(reached.get(op))
    }
    for (const op of ops) if (!getDraft().volumes.includes(op)) reached.delete(op)
    if (ops.length) redraw(null, region)
    if (!playing) hold()
    return true
  }
  const squareOf = ({ key }) => {
    const [i, j] = [(key % 1024) * 8, (key >> 10) * 8]
    return [i, j, Math.min(i + 8, grid.stride - 1), Math.min(j + 8, grid.zGrid.length - 1)]
  }
  function roomIn(tile) {
    const { xGrid: X, zGrid: Z } = grid,
      [i, j, i1, j1] = squareOf(tile)
    return new T.Box3(new T.Vector3(X[i], -1e4, Z[j]), new T.Vector3(X[i1], 1e4, Z[j1]))
  }
  // Take out only the squares its holes need.
  function reclaim(tile) {
    const { xGrid: X, zGrid: Z, stride: s } = grid,
      i = (tile.key % 1024) * 8,
      j = (tile.key >> 10) * 8,
      iEnd = Math.min(i + 8, X.length - 1),
      jEnd = Math.min(j + 8, Z.length - 1)
    for (const k of tile.cells) {
      hidden.delete(k)
      landscapeSource.ground.cut(k, false)
    }
    tile.cells.clear()
    tile.fresh.length = 0
    for (const op of tile.ops) {
      const { reach } = tipOf(op),
        // The same squares update() gives this brush.
        [u0, u1] = [op.x - reach, op.x + reach].map((x) => axisIndex(x, -164, 76)),
        [v0, v1] = [op.z - reach, op.z + reach].map((z) => axisIndex(z, -320, -92))
      for (let b = Math.max(j, Math.floor(v0) - 1); b < jEnd && b <= Math.ceil(v1); b++)
        for (let a = Math.max(i, Math.floor(u0) - 1); a < iEnd && a <= Math.ceil(u1); a++)
          claim(tile, op, b * s + a)
    }
  }
  // The ground moved inside this box, so draw the holes there again.
  function refresh({ x0, x1, z0, z1 }) {
    const box = new T.Box3(new T.Vector3(x0, -1e4, z0), new T.Vector3(x1, 1e4, z1))
    if (
      [...reached.values(), ...pieces.list.map((p) => p.box)].some((room) =>
        room.intersectsBox(box),
      )
    )
      redraw(null, box)
    const { xGrid: X, zGrid: Z } = grid
    for (const [key, tile] of regions) {
      if (tile.moulded) continue
      const i = (key % 1024) * 8,
        j = (key >> 10) * 8,
        iEnd = Math.min(i + 8, X.length - 1),
        jEnd = Math.min(j + 8, Z.length - 1)
      if (X[i] > x1 || X[iEnd] < x0 || Z[j] > z1 || Z[jEnd] < z0) continue
      reclaim(tile)
      stale.add(tile)
    }
    catchUp()
    if (!playing) hold()
  }
  function reset() {
    for (const k of hidden) landscapeSource.ground.cut(k, false)
    drop()
  }
  function rebuild() {
    reset()
    if (region?.shelf) region.shelf.made = null
    pieces.set(landPieces())
    land(true)
    if (resume()) {
      if (!playing) hold()
      return
    }
    for (const op of getDraft().volumes) if (!isStroke(op)) update(op, true)
    remould()
    for (const tile of regions.values()) render(tile)
    stale.clear()
    if (!playing) hold()
  }
  function hit(ray) {
    const p = terrainHit(surface, ray.ray)
    const carved = ray.intersectObject(group, true)[0]
    return carved && (!p || carved.distance < ray.ray.origin.distanceTo(p)) ? carved.point : p
  }
  // Land shapes sit on the ground as it is now.
  function land(opening = false) {
    const { volumes } = getDraft()
    terrain.set(
      landOf('Terrain'),
      volumes.filter((op) => !isStroke(op)),
    )
    // With no brushwork in the way, land pieces show roughly now and in full over the next
    // few frames.
    const drawn = regions.size || (!opening && landPieces().length)
    if (!playing && drawn && !volumes.length && !mould.active) {
      sketch()
      const moved = pieces.set(landPieces())
      if (moved) mould.forget(moved)
      share()
      for (const tile of roughed) due.add(tile)
      strain = slow = 0
      return hold()
    }
    // A land piece moved, or a shape with strokes on it, so both are worked in where they are.
    const moved = pieces.set(landPieces()),
      dragged = [...roughed],
      region = mould.size && !mould.active ? shifted() : null
    smooth()
    due.clear()
    if (moved || region) redraw(null, moved && region ? moved.union(region) : (moved ?? region))
    else if (mould.size) share()
    for (const tile of dragged) if (tile.moulded !== mould) remark(tile)
    if (region) catchUp()
    if (!playing) hold()
  }
  function spans(x, z, y, before) {
    const tile = tileAt(x, z)
    if (tile?.moulded) {
      let shaped = tile.moulded.spans(x, z, solid(tile, x, z, y) ?? [[-Infinity, y]], before)
      const rest = shaped && others.near(x, z).length ? others.add(x, z, y, []) : []
      if (rest.length) shaped = join(shaped, rest)
      if (shaped)
        return tile.ops.length
          ? column(
              x,
              z,
              y,
              tile.ops.filter((op) => !mould.baked(op)),
              shaped,
            )
          : shaped
    }
    return solid(tile, x, z, y)
  }
  // The same without any strokes.
  function solid(tile, x, z, y) {
    if (!terrain.near(x, z).length) return tile ? column(x, z, y, onGround(tile.ops)) : null
    const plain = [[-Infinity, y]],
      joined = terrain.add(x, z, y, plain)
    // Digging and growing work on the shapes as well as the ground, unless a
    // hole was made for only one of them.
    if (tile) {
      if (!tile.ops.some((op) => op.target)) return column(x, z, y, tile.ops, joined)
      const land = column(x, z, y, onGround(tile.ops), plain),
        shapes = column(
          x,
          z,
          y,
          tile.ops.filter((op) => op.target !== 'ground'),
          terrain.add(x, z, y, []),
        )
      return join(land, shapes)
    }
    return joined === plain ? null : joined
  }
  const tileAt = (x, z) =>
    regions.get(
      (Math.floor(axisIndex(z, -320, -92)) >> 3) * 1024 + (Math.floor(axisIndex(x, -164, 76)) >> 3),
    )
  function cut(x, z, y) {
    const tile = tileAt(x, z)
    if (tile?.moulded) return spans(x, z, y)
    return tile ? column(x, z, y, onGround(tile.ops)) : null
  }
  // Something worked out for a tile, kept until the tile is drawn again.
  function kept(tile, name, work) {
    const all = (tile.kept ??= {}),
      drawn = tile.block ?? tile.obj
    if (!drawn) return work()
    if (all[name]?.of !== drawn) all[name] = { of: drawn, list: work() }
    return all[name].list
  }
  // Every cut vertex with its open gaps, so liquids can follow tunnels.
  function openings() {
    const { xGrid: X, zGrid: Z, stride: s } = grid,
      result = new Map()
    for (const tile of regions.values()) {
      if (!tile.cells.size) continue
      const list = kept(tile, 'cut', () => {
        const all = new Map()
        for (const k of tile.cells)
          for (const n of hidden.has(k) ? [k, k + 1, k + s, k + s + 1] : [])
            if (!all.has(n)) {
              const layers = cut(X[n % s], Z[Math.floor(n / s)], surface.heights[n])
              all.set(n, layers ? gaps(layers) : [[surface.heights[n], Infinity]])
            }
        return [...all]
      })
      for (const [n, open] of list) if (!result.has(n)) result.set(n, open)
    }
    return result
  }
  // The same for land in the air, which leaves the ground below it whole.
  function aloft() {
    const { xGrid: X, zGrid: Z, stride: s } = grid,
      result = new Map()
    for (const tile of regions.values()) {
      if (!tile.moulded || !(tile.obj || tile.block)) continue
      const list = kept(tile, 'aloft', () => {
        const [i0, j0, i1, j1] = squareOf(tile),
          all = []
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const n = j * s + i,
              layers = spans(X[i], Z[j], surface.heights[n])
            if (layers?.length > 1) all.push([n, gaps(layers)])
          }
        return all
      })
      for (const [n, open] of list) result.set(n, open)
    }
    return result
  }
  // Liquids only know one height per grid vertex. Lend them the shapes while
  // they settle, pulled in a little so water still reaches the visible edge.
  function stamp() {
    const { xGrid: X, zGrid: Z, stride: s } = grid,
      saved = new Map()
    for (const p of terrain.list) {
      if (p.floating || p.arch) continue
      const inset = Math.min(2.4, p.half * 0.25)
      for (let j = 0; j < Z.length; j++) {
        if (Math.abs(Z[j] - p.o.z) > p.reach) continue
        for (let i = 0; i < s; i++) {
          if (Math.abs(X[i] - p.o.x) > p.reach) continue
          const k = j * s + i,
            ground = saved.get(k) ?? surface.heights[k]
          if (p.depthAt(...p.local(X[i], Z[j])) < inset) continue
          if (!saved.has(k)) saved.set(k, ground)
          surface.heights[k] = Math.max(surface.heights[k], terrain.height(X[i], Z[j], ground))
        }
      }
    }
    return () => {
      for (const [k, y] of saved) surface.heights[k] = y
    }
  }
  // Colour of whatever is on top here, so grass grows only on what is green.
  function toneAt(x, z, out) {
    if (!tileAt(x, z) && !terrain.near(x, z).length) return false
    const base = surface.baseHeight(x, z),
      y = playing ? surface.height(x, z) : (spans(x, z, base)?.at(-1)[1] ?? base)
    if (
      y < base - 0.3 ||
      (tileAt(x, z)?.moulded && (mould.dug(x, y, z) > 0.5 || mould.hollowed(x, y, z)))
    )
      return !!out.copy(earth)
    // Grown land keeps the look of whatever it grew from.
    const shape = mould.under(x, y, z) ?? terrain.owner(x, z, base, y),
      { world } = getDraft()
    return !!shape && !!out.set(topColor(shape, groundOf(world), world.ground.color))
  }
  // While editing, the top of the land counts as the ground.
  function hold() {
    grid.volumeContact = grid.volumeSolid = undefined
    grid.shaped = false
    surface.toneAt = hidden.size || terrain.size || mould.size || roughed.size ? toneAt : undefined
    grid.volumeFloor =
      terrain.size || mould.size || roughed.size
        ? (x, z, y) =>
            (tileAt(x, z)?.moulded && spans(x, z, y)?.at(-1)[1]) || terrain.height(x, z, y)
        : undefined
  }
  let playing = false
  function play(active) {
    playing = active
    catchUp()
    hold()
    // New worlds can have walls in the ground itself too.
    grid.shaped = active && !!(getDraft().world || hidden.size || terrain.size || mould.size)
    if (!active || !(hidden.size || terrain.size || mould.size)) return
    // The camera asks about its own spot, not the runner's.
    grid.volumeSolid = (x, y, z) => {
      const ground = surface.baseHeight(x, z),
        layers = spans(x, z, ground)
      if (!layers) return y < ground + 0.25
      return layers.some(([a, b]) => y > a - 0.25 && y < b + 0.25)
    }
    // Which layer is underfoot, looking from a height. The runner can step up onto a thin
    // one, or have it rise in front of them.
    grid.volumeFloor = (x, z, y, from) => {
      const layers = spans(x, z, y)
      if (!layers) return y
      const reach = from === undefined ? actor.pos.y + 1.3 : from + 0.4
      let ground = layers[0][1]
      for (const [a, b] of layers) if (a < reach) ground = b
      return ground
    }
    // Stops a body at a roof, and at the side of anything hanging. It reaches from its feet
    // up to `tall`, and gets over what is lower than `step`. Gives the way out of what it
    // met, or says it was a roof.
    const met = { x: 0, z: 0, roof: false }
    grid.volumeContact = (point, from, tall, step) => {
      const hangs = (x, z) =>
        spans(x, z, surface.baseHeight(x, z))?.find(
          ([a, b]) => b > point.y + step && a < point.y + tall && a > from.y,
        )
      const layer = hangs(point.x, point.z)
      if (!layer) return null
      met.roof = from.y + tall <= layer[0]
      if (met.roof) {
        point.y = layer[0] - tall
        return met
      }
      const x = from.x - point.x,
        z = from.z - point.z
      // Slide along it if either way is clear.
      met.x = met.z = 0
      if (!hangs(point.x, from.z)) met.z = Math.sign(z)
      else if (!hangs(from.x, point.z)) met.x = Math.sign(x)
      else {
        const length = Math.hypot(x, z) || 1
        met.x = x / length
        met.z = z / length
      }
      if (met.x) point.x = from.x
      if (met.z) point.z = from.z
      return met
    }
  }
  return {
    reset,
    clear,
    update,
    refresh,
    restroke,
    rebuild,
    draw,
    facing,
    trace,
    land,
    sketch,
    // The land piece that the surface belongs to at a point.
    // How high a land piece is at a spot, or how low its underside is, as it is right now.
    pieceTop(o, x, z, low) {
      const now = roughed.size ? held : pieces,
        here = now.near(x, z),
        part =
          here?.sets &&
          now
            .column(here, x, z, surface.baseHeight(x, z))
            .parts.find(({ set }) => set.heights.some((p) => p.o.id === o.id)),
        y = low ? part?.lo : part?.hi
      return Number.isFinite(y) ? y : null
    },
    // Whether a land piece has a bottom that can be shaped.
    bottomed: (o) => (roughed.size ? held : pieces).bottomed(o),
    pieceAt: ({ x, y, z }) => {
      // Still right while the finer version is being worked out.
      const o = tileAt(x, z)?.moulded?.under(x, y, z)
      return o?.kind === 'Land' ? o : null
    },
    stamp,
    terrain,
    hit,
    play,
    spans,
    openings,
    aloft,
    catchUp,
  }
}
