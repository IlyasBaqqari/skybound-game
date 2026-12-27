import * as T from 'three'
import { tipOf } from './brush.js'
import { terrainHit } from './sculpt.js'
import { groundOf } from './surfaces.js'
import { createTerrain, topColor } from './terrain.js'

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
// The bottom/top faces use the same diagonal as the underlying plane.
const tets = [
  [1, 0, 2, 6],
  [1, 2, 3, 6],
  [1, 3, 7, 6],
  [1, 7, 5, 6],
  [1, 5, 4, 6],
  [1, 4, 0, 6],
]
const earth = new T.Color(0x786253)
// Draw the squares that were dug or grown, in place of the flat ground there.
function patch(surface, ground, cells, ops) {
  const {
    grid: { xGrid: X, zGrid: Z, stride: s },
    heights,
  } = surface
  const { color, cliff, normal } = ground.geometry.attributes,
    made = { position: [], normal: [], color: [], cliff: [], uv: [] },
    tone = new T.Color(),
    span = X.at(-1) * 2,
    vertices = Array.from({ length: 8 }, () => new T.Vector3()),
    f = new Float64Array(8),
    middle = new T.Vector3(),
    way = new T.Vector3(),
    flat = new T.Vector3()
  const shapes = ops.filter((o) => o.target !== 'shapes').map((o) => ({ ...o, ...tipOf(o) }))
  const edge = (a, b) => vertices[a].clone().lerp(vertices[b], f[a] / (f[a] - f[b]))
  for (const k of cells) {
    const i = k % s,
      j = Math.floor(k / s),
      ids = [k, k + 1, k + s, k + s + 1]
    const local = shapes.filter(
      (o) =>
        o.x + o.reach > X[i] &&
        o.x - o.reach < X[i + 1] &&
        o.z + o.reach > Z[j] &&
        o.z - o.reach < Z[j + 1],
    )
    // Above nothing is solid. Also says which brush made the surface here, if any.
    function solid(v, level) {
      let value = v.y - level,
        by = null
      for (const op of local) {
        const r = op.away(v.x - op.x, v.y - op.y, v.z - op.z),
          next = op.mode === 'Dig' ? Math.max(value, -r) : Math.min(value, r)
        if (next !== value) by = op
        value = next
      }
      return [value, by]
    }
    const across = (v) => [(v.x - X[i]) / (X[i + 1] - X[i]), (v.z - Z[j]) / (Z[j + 1] - Z[j])]
    // Something the ground knows at its corners, part of the way between them.
    function between([u, w], read) {
      const [a, b, c, d] = ids.map(read)
      return (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w
    }
    function vertex(v, by) {
      const at = across(v)
      if (by) {
        // A curved wall takes its light from the brush that made it.
        const e = 0.05,
          x = v.x - by.x,
          y = v.y - by.y,
          z = v.z - by.z
        way
          .set(
            by.away(x + e, y, z) - by.away(x - e, y, z),
            by.away(x, y + e, z) - by.away(x, y - e, z),
            by.away(x, y, z + e) - by.away(x, y, z - e),
          )
          .multiplyScalar(by.mode === 'Dig' ? -1 : 1)
      } else
        way.set(
          between(at, (n) => normal.getX(n)),
          between(at, (n) => normal.getY(n)),
          between(at, (n) => normal.getZ(n)),
        )
      if (way.lengthSq() < 1e-12) way.copy(flat)
      way.normalize()
      made.position.push(v.x, v.y, v.z)
      made.normal.push(way.x, way.y, way.z)
      made.uv.push(0.5 + v.x / span, 0.5 - v.z / span)
      for (const [name, source] of [
        ['color', color],
        ['cliff', cliff],
      ]) {
        if (by?.mode === 'Dig') tone.copy(earth)
        else
          tone.setRGB(
            between(at, (n) => source.getX(n)),
            between(at, (n) => source.getY(n)),
            between(at, (n) => source.getZ(n)),
          )
        made[name].push(tone.r, tone.g, tone.b)
      }
    }
    function tri(a, b, c, inward) {
      flat.copy(b).sub(a).cross(way.copy(c).sub(a))
      if (flat.lengthSq() < 1e-13) return
      if (flat.dot(way.copy(vertices[inward]).sub(a)) > 0) {
        flat.negate()
        ;[b, c] = [c, b]
      }
      flat.normalize()
      middle.copy(a).add(b).add(c).divideScalar(3)
      const [, by] = solid(
        middle,
        between(across(middle), (n) => heights[n]),
      )
      for (const v of [a, b, c]) vertex(v, by)
    }
    let lo = Math.min(...ids.map((n) => heights[n])),
      hi = Math.max(...ids.map((n) => heights[n]))
    for (const op of local) {
      lo = Math.min(lo, op.y - op.rise)
      hi = Math.max(hi, op.y + op.rise)
    }
    const bottom = Math.floor(lo) - 1,
      top = Math.ceil(hi) + 1
    for (let y = bottom; y < top; y++) {
      let negative = 0
      for (let n = 0; n < 8; n++) {
        const v = vertices[n].set(X[i + (n & 1)], y + (n >> 2) + 0.001, Z[j + ((n >> 1) & 1)])
        f[n] = solid(v, heights[ids[n & 3]])[0]
        if (f[n] < 0) negative++
      }
      if (!negative || negative === 8) continue
      for (const tet of tets) {
        const a = [],
          b = []
        for (const n of tet) (f[n] < 0 ? a : b).push(n)
        if (!a.length || !b.length) continue
        if (a.length === 2) {
          const p = edge(a[0], b[0]),
            q = edge(a[0], b[1]),
            r = edge(a[1], b[0]),
            v = edge(a[1], b[1])
          tri(p, q, r, a[0])
          tri(q, r, v, a[0])
        } else {
          const [single, many] = a.length === 1 ? [a, b] : [b, a]
          tri(...many.map((n) => edge(single[0], n)), a[0])
        }
      }
    }
  }
  const geometry = new T.BufferGeometry()
  for (const name in made)
    geometry.setAttribute(name, new T.Float32BufferAttribute(made[name], name === 'uv' ? 2 : 3))
  return geometry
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
  const terrain = createTerrain()
  const group = new T.Group(),
    regions = new Map(),
    hidden = new Set()

  display.scene.add(group)
  function clear() {
    terrain.set([])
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
    const obj = new T.Mesh(patch(surface, ground, tile.cells, tile.ops), ground.material)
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
        const key = (j >> 3) * 1024 + (i >> 3)
        if (!regions.has(key)) regions.set(key, { cells: new Set(), ops: [] })
        const tile = regions.get(key)
        if (!touched.has(tile)) {
          tile.ops.push(op)
          touched.add(tile)
        }
        claim(tile, op, j * s + i)
      }
    grid.cutMask = hidden
    if (!defer) for (const tile of touched) render(tile)
  }
  // The ground moved inside this box, so draw the holes there again.
  function refresh({ x0, x1, z0, z1 }) {
    const { xGrid: X, zGrid: Z, stride: s } = grid
    for (const [key, tile] of regions) {
      const i = (key % 1024) * 8,
        j = (key >> 10) * 8,
        iEnd = Math.min(i + 8, X.length - 1),
        jEnd = Math.min(j + 8, Z.length - 1)
      if (X[i] > x1 || X[iEnd] < x0 || Z[j] > z1 || Z[jEnd] < z0) continue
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
    for (const op of getDraft().volumes) update(op, true)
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
      volumes,
    )
    if (!playing) hold()
  }
  function spans(x, z, y) {
    const tile = tileAt(x, z)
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
    if (y < base - 0.3) return !!out.copy(earth)
    const shape = terrain.owner(x, z, base, y),
      { world } = getDraft()
    return !!shape && !!out.set(topColor(shape, groundOf(world), world.ground.color))
  }
  // While editing, the top of the land counts as the ground.
  function hold() {
    grid.volumeContact = grid.volumeSolid = undefined
    surface.toneAt = hidden.size || terrain.size ? toneAt : undefined
    grid.volumeFloor = terrain.size ? (x, z, y) => terrain.height(x, z, y) : undefined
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
    if (!active || !(hidden.size || terrain.size)) return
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
    land,
    stamp,
    terrain,
    hit,
    play,
    spans,
    openings,
  }
}
