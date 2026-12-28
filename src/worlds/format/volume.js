import * as T from 'three'
import { tipOf } from './brush.js'
import { carved, earth } from './carved.js'
import { createMould, isStroke, RISE, SPLIT, strokeBox } from './mould.js'
import { terrainHit } from './sculpt.js'
import { groundOf } from './surfaces.js'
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
export function volumes(game, getDraft) {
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
    mould = createMould(surface, worked)
  // The colours of a face that was dug from a land shape or grown on one.
  mould.look = (o, facing) => {
    const { world } = getDraft()
    return faceOf(o, facing, groundOf(world), world?.ground.color, world?.ground.effect)
  }
  const group = new T.Group(),
    regions = new Map(),
    hidden = new Set()

  display.scene.add(group)
  function clear() {
    terrain.set([])
    terrain.dig([])
    worked.set([])
    others.set([])
    mould.clear()
    standing = ''
    for (const g of group.children) g.geometry.dispose()
    group.clear()
    regions.clear()
    hidden.clear()
    grid.volumeFloor = grid.volumeSolid = grid.volumeContact = grid.cutMask = undefined
    surface.toneAt = undefined
  }
  function render(tile) {
    const { ground } = landscapeSource
    tile.obj?.geometry.dispose()
    tile.obj?.removeFromParent()
    const { grid: g } = surface,
      [i, j] = [(tile.key % 1024) * 8, (tile.key >> 10) * 8],
      square = [i, j, Math.min(i + 8, g.stride - 1), Math.min(j + 8, g.zGrid.length - 1)]
    const obj = new T.Mesh(
      carved(surface, ground, tile.cells, tile.ops, tile.moulded ? mould : null, square),
      ground.material,
    )
    obj.receiveShadow = true
    obj.castShadow = true
    tile.obj = obj
    group.add(obj)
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
    if (!regions.has(key)) regions.set(key, { key, cells: new Set(), ops: [] })
    return regions.get(key)
  }
  // Strokes have reached these columns. Take the squares they change out of the flat ground.
  function mark({ a0, a1, b0, b1 }) {
    const { heights } = surface,
      { stride: s } = grid,
      touched = new Set(),
      [i1, j1] = [
        Math.min(s - 2, Math.floor(a1 / SPLIT)),
        Math.min(grid.zGrid.length - 2, Math.floor(b1 / SPLIT)),
      ]
    for (let j = Math.floor(b0 / SPLIT); j <= j1; j++)
      for (let i = Math.floor(a0 / SPLIT); i <= i1; i++) {
        const k = j * s + i,
          around = [heights[k], heights[k + 1], heights[k + s], heights[k + s + 1]],
          [low, high] = [Math.min(...around), Math.max(...around)]
        let some = false,
          open = false
        for (let n = 0; n < SPLIT * SPLIT; n++) {
          const range = mould.levels(i * SPLIT + (n % SPLIT), j * SPLIT + Math.floor(n / SPLIT))
          if (!range) continue
          some = true
          if (range[0] * RISE <= high && (range[1] + 1) * RISE >= low) open = true
        }
        if (!some) continue
        const tile = tileOf((j >> 3) * 1024 + (i >> 3))
        tile.moulded = true
        touched.add(tile)
        if (!open) continue
        tile.cells.add(k)
        if (hidden.has(k)) continue
        hidden.add(k)
        landscapeSource.ground.cut(k, true)
      }
    if (hidden.size) grid.cutMask = hidden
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
    }
  }
  // What strokes have dug, for the land shapes to be cut by.
  function digStrokes() {
    terrain.dig(
      getDraft()
        .volumes.filter((op) => isStroke(op) && op.mode === 'Dig')
        .map((op) => {
          const { path } = placed(op),
            box = strokeBox({ ...op, path }),
            at = new T.Vector3(),
            honest = Math.min(1, op.radius / (op.strength * 1.5))
          return {
            op,
            path,
            box,
            radius: op.radius,
            away: (x, y, z) =>
              box.distanceToPoint(at.set(x, y, z)) || (0.05 - mould.dug(x, y, z)) * honest,
          }
        }),
    )
  }
  // Work every stroke in again, in order, with the land as it is now.
  function remould(except) {
    mould.clear()
    share()
    const volumes = getDraft()
        .volumes.filter((op) => op !== except)
        .map(placed),
      touched = new Set(),
      boxes = volumes.map((op) => (isStroke(op) ? strokeBox(op) : null))
    volumes.forEach((op, n) => {
      if (isStroke(op)) {
        const box = mould.apply(op)
        mould.finish()
        if (box) for (const tile of mark(box)) touched.add(tile)
      } else if (boxes.some((box, later) => later > n && box && touches(op, box))) mould.bake(op)
    })
    digStrokes()
    standing = around()
    return touched
  }
  const touches = (op, box) =>
    box.distanceToPoint(new T.Vector3(op.x, op.y, op.z)) < Math.max(tipOf(op).reach, tipOf(op).rise)
  // The land shapes that strokes were made on, as they were at the time.
  let standing = ''
  function around() {
    const { objects, volumes } = getDraft(),
      on = new Set(volumes.flatMap((op) => op.on ?? []))
    return on.size
      ? JSON.stringify(objects.filter((o) => o.kind === 'Terrain' && on.has(o.id)))
      : ''
  }
  // Share the shapes out between those strokes were made on and the rest.
  function share() {
    const { objects, volumes } = getDraft(),
      on = new Set(volumes.flatMap((op) => op.on ?? [])),
      shapes = objects.filter((o) => o.kind === 'Terrain')
    worked.set(shapes.filter((o) => on.has(o.id)))
    others.set(volumes.some(isStroke) ? shapes.filter((o) => !on.has(o.id)) : [])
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
    const holes = getDraft().volumes.filter((o) => !isStroke(o))
    // Holes with exact edges become part of the land they are worked into.
    const crisp = (part) => {
      const box = strokeBox(part)
      return holes.filter((o) => !mould.baked(o) && touches(o, box))
    }
    mould.start(op)
    const show = (box) => {
      if (!box) return
      for (const tile of mark(box)) render(tile)
      digStrokes()
      if (!playing) hold()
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
            // The numbers have to hold this shape too, so work everything in again.
            for (const tile of redraw(op)) render(tile)
            for (const hole of crisp(op)) mould.bake(hole)
            mould.start(op)
            return show(mould.apply(op))
          }
        }
        const more = crisp({ ...op, path: op.path.slice(-1 - points.length) })
        if (!more.length) return show(points.map(mould.to).filter(Boolean).reduce(joinBoxes, null))
        mould.undo()
        for (const hole of more) mould.bake(hole)
        show(mould.apply(op))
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
  // Which way the land faces around a point, evened out over the size of a brush.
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
    if (isStroke(op)) {
      const box = mould.apply(placed(op))
      mould.finish()
      if (!box) return
      const tiles = mark(box)
      digStrokes()
      if (!defer) for (const tile of tiles) render(tile)
      return
    }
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
  // Strokes were worked in again, so everything they touched is drawn again.
  function redraw(except) {
    const old = [...regions.values()].filter((tile) => tile.moulded)
    for (const tile of old) {
      tile.moulded = false
      reclaim(tile)
    }
    const all = new Set([...old, ...remould(except)])
    if (!except) for (const tile of all) render(tile)
    return all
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
    if (getDraft().volumes.some((op) => isStroke(op) && strokeBox(placed(op)).intersectsBox(box)))
      redraw()
    const { xGrid: X, zGrid: Z } = grid
    for (const [key, tile] of regions) {
      if (tile.moulded) continue
      const i = (key % 1024) * 8,
        j = (key >> 10) * 8,
        iEnd = Math.min(i + 8, X.length - 1),
        jEnd = Math.min(j + 8, Z.length - 1)
      if (X[i] > x1 || X[iEnd] < x0 || Z[j] > z1 || Z[jEnd] < z0) continue
      reclaim(tile)
      render(tile)
    }
    if (!playing) hold()
  }
  function reset() {
    for (const k of hidden) landscapeSource.ground.cut(k, false)
    clear()
  }
  function rebuild() {
    reset()
    land()
    for (const op of getDraft().volumes) if (!isStroke(op)) update(op, true)
    remould()
    for (const tile of regions.values()) render(tile)
    if (!playing) hold()
  }
  function hit(ray) {
    const p = terrainHit(surface, ray.ray)
    const carved = ray.intersectObject(group, true)[0]
    return carved && (!p || carved.distance < ray.ray.origin.distanceTo(p)) ? carved.point : p
  }
  // Land shapes sit on the ground as it is now.
  function land() {
    const { objects, volumes } = getDraft()
    terrain.set(
      objects.filter((o) => o.kind === 'Terrain'),
      volumes.filter((op) => !isStroke(op)),
    )
    // A shape with strokes on it moved, so they are worked into its new place.
    if (mould.size && !mould.active && standing !== around()) redraw()
    else if (mould.size) share()
    if (!playing) hold()
  }
  function spans(x, z, y, before) {
    const tile = tileAt(x, z)
    if (tile?.moulded) {
      let shaped = mould.spans(x, z, solid(tile, x, z, y) ?? [[-Infinity, y]], before)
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
  // Every cut vertex with its open gaps, so liquids can follow tunnels.
  function openings() {
    const { xGrid: X, zGrid: Z, stride: s } = grid
    const result = new Map()
    for (const k of hidden)
      for (const n of [k, k + 1, k + s, k + s + 1])
        if (!result.has(n)) {
          const layers = cut(X[n % s], Z[Math.floor(n / s)], surface.heights[n])
          result.set(n, layers ? gaps(layers) : [[surface.heights[n], Infinity]])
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
    if (y < base - 0.3 || (tileAt(x, z)?.moulded && mould.dug(x, y, z) > 0.5))
      return !!out.copy(earth)
    // Grown land keeps the look of whatever it grew from.
    const shape = mould.under(x, y, z) ?? terrain.owner(x, z, base, y),
      { world } = getDraft()
    return !!shape && !!out.set(topColor(shape, groundOf(world), world.ground.color))
  }
  // While editing, the top of the land counts as the ground.
  function hold() {
    grid.volumeContact = grid.volumeSolid = undefined
    surface.toneAt = hidden.size || terrain.size || mould.size ? toneAt : undefined
    grid.volumeFloor =
      terrain.size || mould.size
        ? (x, z, y) =>
            (tileAt(x, z)?.moulded && spans(x, z, y)?.at(-1)[1]) || terrain.height(x, z, y)
        : undefined
  }
  const blocks = (rise, distance) => rise > 1.15 * distance + 0.001
  // Turn a step into a cliff into a step along it, so the runner slides past
  // instead of sticking. Head on, there is nothing left and they stop.
  function slide(pos, player, lastX, lastY, lastZ) {
    const floor = (x, z) => surface.height(x, z),
      feet = Math.max(lastY, pos.y),
      dx = pos.x - lastX,
      dz = pos.z - lastZ,
      distance = Math.hypot(dx, dz)
    if (distance < 1e-6 || !blocks(floor(pos.x, pos.z) - feet, distance)) return
    const low = player.ground && player.vy <= 0 && floor(pos.x, pos.z) - lastY <= 0.8
    if (low && floor(pos.x + (dx * 0.85) / distance, pos.z + (dz * 0.85) / distance) <= lastY + 0.8)
      return
    const e = 0.16,
      gx = floor(pos.x + e, pos.z) - floor(pos.x - e, pos.z),
      gz = floor(pos.x, pos.z + e) - floor(pos.x, pos.z - e),
      grade = Math.hypot(gx, gz)
    if (grade < 1e-6) return
    const nx = gx / grade,
      nz = gz / grade,
      into = dx * nx + dz * nz,
      push = player.vx * nx + player.vz * nz
    if (push > 0) {
      player.vx -= nx * push
      player.vz -= nz * push
    }
    pos.x = lastX + dx - nx * Math.max(0, into)
    pos.z = lastZ + dz - nz * Math.max(0, into)
    if (blocks(floor(pos.x, pos.z) - feet, Math.hypot(pos.x - lastX, pos.z - lastZ))) {
      pos.x = lastX
      pos.z = lastZ
    }
  }
  // Land too steep to climb carries the runner down. An edge has a slope on one
  // side only, so standing at the top of a cliff is safe.
  function slip(pos, player, dt) {
    if (player.ground?.kind !== 'field' || !terrain.near(pos.x, pos.z).length) return
    const e = 0.2,
      y = surface.height(pos.x, pos.z),
      slope = (x, z) => {
        const up = surface.height(pos.x + x * e, pos.z + z * e) - y,
          down = y - surface.height(pos.x - x * e, pos.z - z * e)
        return up * down > 0 ? (Math.sign(up) * Math.min(Math.abs(up), Math.abs(down))) / e : 0
      }
    const sx = slope(1, 0),
      sz = slope(0, 1),
      grade = Math.hypot(sx, sz)
    if (grade < 1.25 || grade > 12) return
    const speed = Math.min(8, 0.16 / (dt * grade))
    pos.x -= (sx / grade) * speed * dt
    pos.z -= (sz / grade) * speed * dt
  }
  let playing = false
  function play(active) {
    playing = active
    hold()
    if (!active || !(hidden.size || terrain.size || mould.size)) return
    // The camera asks about its own spot, not the runner's.
    grid.volumeSolid = (x, y, z) => {
      const ground = surface.baseHeight(x, z),
        layers = spans(x, z, ground)
      if (!layers) return y < ground + 0.25
      return layers.some(([a, b]) => y > a - 0.25 && y < b + 0.25)
    }
    grid.volumeFloor = (x, z, y) => {
      const layers = spans(x, z, y)
      if (!layers) return y
      let ground = layers[0][1]
      for (const [a, b] of layers) if (a < actor.pos.y + 1.3) ground = b
      return ground
    }
    grid.volumeContact = (pos, player, lastX, lastY, lastZ, dt, surfing) => {
      // A Super Run climbs almost anything and wrecks on the rest, as elsewhere.
      if (terrain.size && !surfing) {
        slip(pos, player, dt)
        slide(pos, player, lastX, lastY, lastZ)
      }
      const levels = spans(pos.x, pos.z, surface.baseHeight(pos.x, pos.z))
      if (!levels) return
      for (const [a, b] of levels) {
        if (b <= pos.y + 0.4 || a >= pos.y + 1.9) continue
        if (lastY + 1.9 <= a && player.vy > 0) {
          pos.y = a - 1.9
          player.vy = 0
        } else if (a > lastY) {
          pos.x = lastX
          pos.z = lastZ
        }
      }
    }
  }
  return {
    reset,
    clear,
    update,
    refresh,
    rebuild,
    draw,
    facing,
    trace,
    land,
    stamp,
    terrain,
    hit,
    play,
    spans,
    openings,
  }
}
