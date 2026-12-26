import * as T from 'three'
import { tipOf } from './brush.js'
import { terrainHit } from './sculpt.js'
import { createTerrain } from './terrain.js'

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
function patch(surface, mesh, cells, ops) {
  const {
    grid: { xGrid: X, zGrid: Z, stride: s },
    heights,
  } = surface
  const pos = [],
    colors = [],
    uv = [],
    color = new T.Color(),
    span = X.at(-1) * 2
  const vertices = Array.from({ length: 8 }, () => new T.Vector3())
  const f = new Float64Array(8)
  const edge = (a, b) => vertices[a].clone().lerp(vertices[b], f[a] / (f[a] - f[b]))
  function vertex(p) {
    pos.push(p.x, p.y, p.z)
    colors.push(color.r, color.g, color.b)
    uv.push(0.5 + p.x / span, 0.5 - p.z / span)
  }
  function tri(a, b, c, inward) {
    const n = b.clone().sub(a).cross(c.clone().sub(a))
    if (n.lengthSq() < 1e-13) return
    if (n.dot(vertices[inward].clone().sub(a)) > 0) {
      vertex(c)
      vertex(b)
    } else {
      vertex(b)
      vertex(c)
    }
    vertex(a)
  }
  for (const k of cells) {
    const i = k % s,
      j = Math.floor(k / s),
      ids = [k, k + 1, k + s, k + s + 1]
    const local = ops
      .map((o) => ({ ...o, ...tipOf(o) }))
      .filter(
        (o) =>
          o.target !== 'shapes' &&
          o.x + o.reach > X[i] &&
          o.x - o.reach < X[i + 1] &&
          o.z + o.reach > Z[j] &&
          o.z - o.reach < Z[j + 1],
      )
    const low = Math.min(...ids.map((n) => heights[n]))
    let lo = low,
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
        let value = v.y - heights[ids[n & 3]]
        for (const op of local) {
          const r = op.away(v.x - op.x, v.y - op.y, v.z - op.z)
          value = op.mode === 'Dig' ? Math.max(value, -r) : Math.min(value, r)
        }
        f[n] = value
        if (value < 0) negative++
      }
      if (!negative || negative === 8) continue
      color.fromBufferAttribute(mesh.geometry.attributes.color, k)
      // Bare earth inside the cut, but not on a slope's own surface.
      if (y < low - 1) color.lerp(new T.Color(0x786253), 0.85)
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
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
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
    grid.volumeFloor = grid.volumeContact = grid.cutMask = undefined
  }
  function render(tile) {
    const mesh = landscapeSource.mesh
    tile.obj?.geometry.dispose()
    tile.obj?.removeFromParent()
    const obj = new T.Mesh(patch(surface, mesh, tile.cells, tile.ops), mesh.material)
    obj.receiveShadow = true
    obj.castShadow = true
    tile.obj = obj
    group.add(obj)
  }
  function update(op, defer = false) {
    const { xGrid: X, zGrid: Z, stride: s } = grid
    const index = landscapeSource.mesh.geometry.index,
      { reach, rise } = tipOf(op)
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
        const k = j * s + i
        if (hidden.has(k) || op.target === 'shapes') continue
        // A hole through a shape above can leave the ground alone.
        if (
          op.mode === 'Dig' &&
          op.y - rise >
            Math.max(...[k, k + 1, k + s, k + s + 1].map((n) => surface.heights[n])) + 0.2
        )
          continue
        hidden.add(k)
        tile.cells.add(k)
        const offset = 6 * (j * (s - 1) + i)
        index.array.fill(0, offset, offset + 6)
      }
    grid.cutMask = hidden
    index.needsUpdate = true
    if (!defer) for (const tile of touched) render(tile)
  }
  function reset() {
    const { stride: s } = grid,
      index = landscapeSource.mesh.geometry.index
    for (const k of hidden) {
      const j = Math.floor(k / s),
        i = k % s
      index.array.set([k, k + s, k + 1, k + s, k + s + 1, k + 1], 6 * (j * (s - 1) + i))
    }
    if (hidden.size) index.needsUpdate = true
    clear()
  }
  function rebuild() {
    reset()
    land()
    for (const op of getDraft().volumes) update(op, true)
    for (const tile of regions.values()) render(tile)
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
  // While editing, the top of the land counts as the ground.
  function hold() {
    grid.volumeContact = grid.volumeSolid = undefined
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
  return { reset, clear, update, rebuild, land, stamp, terrain, hit, play, spans, openings }
}
