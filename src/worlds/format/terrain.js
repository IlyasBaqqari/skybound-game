import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { code, flatten, STEEP } from './materials.js'
import { surfaces } from './surfaces.js'

// Land shapes. Each is a set of simple formulas rather than a sculpted mesh, so
// it stays sharp at any size and the runner collides with exactly what is drawn.
//
//   edge    how much of the shape its sides take up. 0 is a sheer drop
//   round   0 for straight sides, 1 for sides that curve in and out
//   corner  0 for a square outline, 1 for a round one
//   join    metres over which it blends into the ground. 0 is a hard line
//   merge   metres over which it blends into neighbouring shapes
//   rough   how uneven the outline and top are
//   float   leave it in the air instead of growing out of the ground
const base = { edge: 0.5, round: 1, corner: 1, join: 3, merge: 4, rough: 0, float: false }
const shape = (name, size, options) => ({
  name,
  size,
  options: { ...base, surface: 'ground', sides: 'auto', ...options },
})
export const shapes = {
  hill: shape('Hill', [36, 9, 36], { edge: 1, join: 6, merge: 8 }),
  ridge: shape('Ridge', [18, 9, 64], { edge: 1, join: 5, merge: 8, rough: 0.2 }),
  plateau: shape('Plateau', [32, 6, 26], { edge: 0.06, round: 0.4, corner: 0.35 }),
  ramp: shape('Ramp', [12, 6, 18], { edge: 0.02, round: 0, corner: 0, join: 0, merge: 0 }),
  steps: shape('Terraces', [34, 5.25, 34], { edge: 0.8, round: 0, corner: 0.5, join: 0, steps: 7 }),
  peak: shape('Peak', [44, 34, 44], { edge: 1, round: 0.15, rough: 0.5, surface: 'rock' }),
  boulder: shape('Boulder', [9, 6, 8], { edge: 0.8, join: 0.6, rough: 0.5, surface: 'stone' }),
  crater: shape('Crater', [40, 5.5, 40], { edge: 0.8, hollow: 0.8, surface: 'rock' }),
  arch: shape('Arch', [22, 14, 8], {
    edge: 0.3,
    round: 0.6,
    corner: 0,
    join: 0,
    surface: 'sandstone',
  }),
  island: shape('Floating island', [26, 12, 22], { edge: 0.15, rough: 0.5, float: true, join: 0 }),
}
// Which controls a shape uses. Studio shows only these.
export function controls({ shape, float }) {
  const list = ['edge', 'round', 'corner', 'rough']
  if (shape === 'arch') list.splice(2, 1)
  if (!float) list.push('join', 'merge')
  if (shape === 'steps') list.push('steps')
  if (shape === 'crater') list.push('hollow')
  return list
}
export const limits = {
  edge: [0, 1],
  round: [0, 1],
  corner: [0, 1],
  rough: [0, 1],
  join: [0, 20],
  merge: [0, 20],
  steps: [2, 20],
  hollow: [0, 1],
}

const { clamp, lerp, degToRad } = T.MathUtils
const { max, min, hypot, sin, cos, sqrt, abs, floor, ceil, PI } = Math
// The higher of two heights, with the crease between them filled over k metres.
function smoothMax(a, b, k) {
  if (k <= 0) return max(a, b)
  const h = max(k - abs(a - b), 0) / k
  return max(a, b) + (h * h * k) / 4
}
const curve = (t, round) => {
  const u = clamp(t, 0, 1)
  return lerp(u, u * u * (3 - 2 * u), round)
}
function seedOf(id = '') {
  let n = 7
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973
  return n
}

// Everything the game asks about one shape, as functions of world x and z.
function compile(o) {
  const yaw = degToRad(o.yaw || 0),
    c = cos(yaw),
    s = sin(yaw),
    hw = o.w / 2,
    hd = o.d / 2,
    half = min(hw, hd),
    corner = o.shape === 'arch' ? 0 : o.corner * half,
    run = max(o.edge * half, 0.02),
    seed = seedOf(o.id),
    wave = 5.2 / half,
    uneven = o.shape === 'arch' ? 0 : o.rough * half * 0.24,
    bumps = o.rough * min(o.h * 0.14, 1.6),
    arch = o.shape === 'arch',
    island = o.shape === 'island',
    floating = o.float || island,
    opening = hw * 0.62
  // 0 to 1, repeating slowly around the shape.
  const noise = (x, z) =>
    0.5 +
    0.25 * sin(x * wave + seed) * cos(z * wave * 0.83 + seed * 1.7) +
    0.17 * sin(x * wave * 2.1 - z * wave * 1.7 + seed * 0.6) +
    0.08 * cos(z * wave * 4.3 + x * wave * 3.1 + seed)
  const local = (x, z) => {
    const dx = x - o.x,
      dz = z - o.z
    return [dx * c - dz * s, dx * s + dz * c]
  }
  // Metres inside the outline, or below zero outside it.
  function depthAt(lx, lz) {
    const qx = abs(lx) - (hw - corner),
      qz = abs(lz) - (hd - corner)
    return corner - hypot(max(qx, 0), max(qz, 0)) - min(max(qx, qz), 0) - uneven * noise(lx, lz)
  }
  function rise(d, lx, lz) {
    const t = d / run
    switch (o.shape) {
      case 'ramp':
        return min(curve(t, o.round), clamp((hd - lz) / o.d, 0, 1))
      case 'steps':
        return min(o.steps, floor(t * o.steps) + 1) / o.steps
      case 'boulder': {
        const u = 1 - clamp(t, 0, 1)
        return sqrt(1 - u * u)
      }
      case 'crater': {
        const rim = run / 2
        return d < rim ? curve(d / rim, o.round) : 1 - o.hollow * curve((d - rim) / rim, o.round)
      }
      case 'arch':
        return 0.68 + 0.32 * curve(t, o.round)
      case 'island':
        return 0.88 + 0.12 * curve(t, o.round)
    }
    return curve(t, o.round)
  }
  const top = (d, lx, lz) => {
    const f = rise(d, lx, lz)
    return o.y + o.h * f - bumps * f * noise(lx * 1.7 + 9, lz * 1.7)
  }
  // The underside, or null where the shape is solid down to the ground.
  function under(d, lx, lz) {
    if (arch)
      return abs(lx) < opening
        ? o.y + o.h * 0.6 * sqrt(1 - (lx / opening) ** 2)
        : floating
          ? o.y
          : null
    if (island) {
      const t = clamp(d / half, 0, 1)
      return o.y + o.h * 0.8 * (1 - curve(t, 0.6)) * (0.82 + 0.18 * noise(lx * 2, lz * 2))
    }
    return floating ? o.y : null
  }
  return {
    o,
    c,
    s,
    hw,
    hd,
    half,
    corner,
    run,
    uneven,
    arch,
    island,
    floating,
    opening,
    noise,
    local,
    depthAt,
    top,
    under,
    join: floating || arch ? 0 : o.join,
    reach: hypot(hw, hd) + (floating ? 0 : o.join),
  }
}
const CELL = 32
const cellOf = (x, z) => floor(x / CELL) * 4096 + floor(z / CELL)

// All the shapes in a world, joined to the ground below and to each other.
export function createTerrain() {
  let list = []
  const cells = new Map(),
    none = []
  function set(objects) {
    list = objects.map(compile)
    cells.clear()
    for (const p of list)
      for (let x = floor((p.o.x - p.reach) / CELL); x <= floor((p.o.x + p.reach) / CELL); x++)
        for (let z = floor((p.o.z - p.reach) / CELL); z <= floor((p.o.z + p.reach) / CELL); z++) {
          const key = x * 4096 + z
          if (!cells.has(key)) cells.set(key, [])
          cells.get(key).push(p)
        }
  }
  const near = (x, z) => cells.get(cellOf(x, z)) ?? none

  // One shape with the ground: the height where it meets this column, or the
  // ground itself where it doesn't.
  function alone(p, x, z, ground, known) {
    const [lx, lz] = p.local(x, z),
      d = known ?? p.depthAt(lx, lz)
    if (d <= -p.join || (d <= 0 && !p.join)) return ground
    if (p.under(d, lx, lz) !== null) return ground
    const y = d > 0 ? p.top(d, lx, lz) : min(p.o.y, ground) + d
    return smoothMax(ground, y, p.join)
  }
  // The top of the land here, counting every shape that grows from the ground.
  // Mesh building passes the depth it already knows for its own shape.
  function height(x, z, ground, self, known) {
    let y = ground,
      blend = Infinity
    for (const p of near(x, z)) {
      if (p.floating) continue
      const own = alone(p, x, z, ground, p === self ? known : undefined)
      if (own <= ground) continue
      y = smoothMax(y, own, min(blend, p.o.merge, max(0, min(y, own) - ground)))
      blend = min(blend, p.o.merge)
    }
    return y
  }
  // The highest other shape here, which owns the spot if it beats this one.
  function rival(self, x, z, ground) {
    let y = ground,
      shape = null
    for (const p of near(x, z)) {
      if (p === self || p.floating) continue
      const other = alone(p, x, z, ground)
      if (other > y) {
        y = other
        shape = p
      }
    }
    return shape && { y, shape }
  }
  // Add the shapes to the solid spans of one column.
  function add(x, z, ground, spans) {
    const local = near(x, z)
    if (!local.length) return spans
    const next = spans.slice(),
      y = height(x, z, ground)
    if (y > ground) next.push([ground - 1, y])
    for (const p of local) {
      const [lx, lz] = p.local(x, z),
        d = p.depthAt(lx, lz)
      if (d <= 0) continue
      const lo = p.under(d, lx, lz)
      if (lo === null) continue
      const hi = p.top(d, lx, lz)
      if (hi > lo) next.push([lo, hi])
    }
    if (next.length === spans.length) return spans
    next.sort((a, b) => a[0] - b[0])
    const merged = []
    for (const [a, b] of next) {
      const last = merged.at(-1)
      if (last && last[1] >= a) last[1] = max(last[1], b)
      else merged.push([a, b])
    }
    return merged
  }
  return {
    set,
    near,
    height,
    alone,
    rival,
    add,
    find: (id) => list.find((p) => p.o.id === id),
    get size() {
      return list.length
    },
    get list() {
      return list
    },
  }
}

// A point on the outline, moved d metres inwards. Corners take a fixed share of
// the points, so every ring of a shape lines up with the next.
function outline(p, count) {
  const { hw, hd, corner } = p,
    points = [],
    arc = max(2, ceil(count / 12))
  for (const [sx, sz, from] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ]) {
    for (let i = 0; i <= arc; i++) points.push({ sx, sz, a: ((from + i / arc) * PI) / 2 })
    const along = from % 2 ? hd - corner : hw - corner,
      extra = floor((along * 2) / max(2, ((hw + hd) * 4) / count))
    const [nx, nz] = [
      [-1, 1],
      [-1, -1],
      [1, -1],
      [1, 1],
    ][from]
    for (let i = 1; i <= extra; i++)
      points.push({ sx, sz, nx, nz, t: i / (extra + 1), a: ((from + 1) * PI) / 2 })
  }
  function at({ sx, sz, nx, nz, t, a }, inset) {
    const r = max(0, corner - inset),
      cx = max(0, hw - max(corner, inset)),
      cz = max(0, hd - max(corner, inset)),
      place = (u, v) => [u * cx + r * cos(a), v * cz + r * sin(a)]
    const p = place(sx, sz)
    if (t === undefined) return p
    const q = place(nx, nz)
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]
  }
  return { points, at }
}

function meshParts() {
  const position = [],
    color = [],
    uv = [],
    finish = []
  return { position, color, uv, finish }
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  N = new T.Vector3(),
  tone = new T.Color(),
  other = new T.Color()

// Draw one shape in its own space, in metres, with its base at the origin.
// Ground gives the land beneath it. Without a terrain it is drawn on its own.
export function buildTerrain(
  o,
  material,
  { terrain, ground = () => o.y, span = 800, base = 'grass' } = {},
) {
  const p = terrain?.find(o.id) ?? compile(o),
    solo = !terrain,
    parts = meshParts()
  const topOf = (o) => surfaces[o.surface] ?? surfaces[base],
    sideOf = (o) => surfaces[o.sides] ?? surfaces[topOf(o).sides] ?? topOf(o)
  const surface = topOf(o),
    side = sideOf(o),
    facing = new T.Vector3()
  const world = (lx, lz) => [o.x + lx * p.c + lz * p.s, o.z - lx * p.s + lz * p.c]

  // Neighbours fade into each other's colours over the distance they blend.
  function paint(kind, flat, { mix, rival }) {
    tone.set(kind.color)
    if (!mix) return
    other.set((flat ? topOf(rival.o) : sideOf(rival.o)).color)
    tone.lerp(other, mix)
  }
  function face(a, b, c, flip) {
    if (flip) [b, c] = [c, b]
    A.set(...a.v)
    B.set(...b.v)
    C.set(...c.v)
    N.copy(B).sub(A).cross(C.clone().sub(A))
    if (N.lengthSq() < 1e-9) return
    N.normalize()
    // Patterns follow the world, so they carry on from one shape to the next.
    facing.set(N.x * p.c + N.z * p.s, N.y, N.z * p.c - N.x * p.s)
    const flat = N.y > STEEP,
      kind = flat ? surface : side,
      shade = 0.95 + 0.09 * p.noise((A.x + B.x + C.x) * 3.1, (A.z + B.z + C.z) * 3.7 + A.y)
    for (const [v, from] of [
      [A, a],
      [B, b],
      [C, c],
    ]) {
      const [x, z] = world(v.x, v.z)
      paint(kind, flat, from)
      tone.multiplyScalar(shade * (N.y < -0.2 ? 0.72 : 1))
      parts.position.push(v.x, v.y - o.y, v.z)
      parts.color.push(tone.r, tone.g, tone.b)
      parts.uv.push(0.5 + x / span, 0.5 - z / span)
      parts.finish.push(...flatten(facing, { x, y: v.y, z }, kind.pattern === 'planks'), code(kind))
    }
  }
  if (p.arch) drawArch()
  else drawRings()

  // Rings run from outside the foot, up the sides and in to the middle. Two
  // rings meet at every hard edge, which keeps cliffs sheer.
  function drawRings() {
    const reach = p.half,
      count = clamp(ceil(((p.hw + p.hd) * 4) / 2.4), 20, 132),
      { points, at } = outline(p, count),
      insets = []
    if (p.floating) insets.push(0)
    else if (p.join) insets.push(-p.join, -p.join * 0.6, -p.join * 0.28, -0.01, 0.01)
    else insets.push(-0.02, 0.01)
    if (o.shape === 'steps')
      for (let i = 1; i < o.steps; i++)
        insets.push((p.run * i) / o.steps - 0.01, (p.run * i) / o.steps + 0.01)
    else {
      const rows = p.run < 0.4 ? 1 : clamp(ceil(p.run / 2.2), 2, 10)
      for (let i = 1; i <= rows; i++) insets.push((p.run * i) / rows)
    }
    const last = insets.at(-1),
      rows = max(1, ceil((reach - last) / 4))
    for (let i = 1; i <= rows; i++) insets.push(lerp(last, reach, i / rows))
    // The outline is uneven, so look for the inset that gives the wanted depth.
    function spot(point, d) {
      let inset = d
      if (p.uneven)
        for (let i = 0; i < 5; i++) inset = d + p.uneven * p.noise(...at(point, min(inset, reach)))
      return at(point, min(inset, reach))
    }
    const rings = insets.map((d, ring) =>
      points.map((point) => {
        const [lx, lz] = spot(point, d),
          [x, z] = world(lx, lz),
          own = max(d, p.floating ? 1e-4 : -Infinity)
        if (p.floating) return { v: [lx, p.top(own, lx, lz), lz] }
        // Hide the foot a little below the ground, whose own mesh is coarser.
        const sunk = ring ? 0 : p.join ? 0.04 : 0.7
        if (solo) return { v: [lx, (d > 0 ? p.top(d, lx, lz) : o.y) - sunk, lz] }
        const g = ground(x, z),
          bare = d <= 0 && !p.join,
          depth = bare ? -1 : d,
          alone = terrain.alone(p, x, z, g, depth),
          rival = terrain.rival(p, x, z, g),
          lead = rival ? rival.y - alone : -Infinity,
          blend = min(o.merge, rival?.shape.o.merge ?? 0),
          // Under a taller neighbour, stop at the crease instead of climbing it.
          y = min(terrain.height(x, z, g, p, depth), lead > 0 ? alone + blend / 4 : Infinity)
        return {
          v: [lx, y - sunk, lz],
          covered: lead > 0.02,
          buried: d > 0 && y <= g + 0.001,
          mix: rival && blend ? clamp(0.5 + lead / (2 * blend), 0, 1) : 0,
          rival: rival?.shape,
        }
      }),
    )
    skin(rings, false)
    if (!p.floating) return
    const low = insets.filter((d) => d >= 0).filter((d, i, all) => !i || d - all[i - 1] > 0.5)
    const rounds = p.island ? Array.from({ length: 7 }, (_, i) => (reach * i) / 6) : low
    skin(
      rounds.map((d) =>
        points.map((point) => {
          const [lx, lz] = spot(point, d)
          return { v: [lx, p.under(max(d, 1e-4), lx, lz), lz] }
        }),
      ),
      true,
    )
    // The lip between the top and the underside.
    const lower = points.map((point) => {
      const [lx, lz] = spot(point, 0)
      return { v: [lx, p.under(1e-4, lx, lz), lz] }
    })
    skin([lower, rings[0]], false)
  }
  function skin(rings, flip) {
    for (let r = 1; r < rings.length; r++) {
      const a = rings[r - 1],
        b = rings[r]
      for (let i = 0; i < a.length; i++) {
        const n = (i + 1) % a.length
        for (const [u, v, w] of [
          [a[i], b[i], a[n]],
          [b[i], b[n], a[n]],
        ]) {
          if (u.covered && v.covered && w.covered) continue
          if (u.buried && v.buried && w.buried) continue
          face(u, v, w, flip)
        }
      }
    }
  }
  // An arch is a slab with a tunnel through it, so it is drawn in columns.
  function drawArch() {
    const { hw, hd, opening } = p,
      xs = [],
      zs = [],
      cols = max(8, ceil(o.w / 1.6)),
      rows = max(2, ceil(o.d / 2.5)),
      bevel = min(p.run, hd)
    for (let i = 0; i <= cols; i++) xs.push(lerp(-hw, hw, i / cols))
    for (const a of [-opening, opening, -hw + bevel, hw - bevel]) xs.push(a - 0.01, a + 0.01)
    for (let i = 0; i <= 8; i++) xs.push(opening * cos((PI * i) / 8))
    for (let i = 0; i <= rows; i++) zs.push(lerp(-hd, hd, i / rows))
    zs.push(-hd + bevel, hd - bevel)
    const sort = (list, edge) =>
      [...new Set(list.map((n) => clamp(n, -edge, edge)))].sort((a, b) => a - b)
    const X = sort(xs, hw),
      Z = sort(zs, hd)
    const hi = (x, z) => p.top(max(p.depthAt(x, z), 1e-4), x, z)
    const lo = (x, z) => {
      const y = p.under(1, x, z)
      if (y !== null) return y
      const [u, v] = world(x, z)
      return (solo ? o.y : min(o.y, ground(u, v))) - (solo ? 0 : 0.7)
    }
    const quad = (a, b, c, d) => {
      ;[a, b, c, d] = [a, b, c, d].map((v) => ({ v }))
      face(a, b, c)
      face(a, c, d)
    }
    for (let i = 1; i < X.length; i++) {
      const [x0, x1] = [X[i - 1], X[i]],
        open = p.under(1, (x0 + x1) / 2, 0) !== null
      for (let j = 1; j < Z.length; j++) {
        const [z0, z1] = [Z[j - 1], Z[j]]
        quad([x0, hi(x0, z0), z0], [x0, hi(x0, z1), z1], [x1, hi(x1, z1), z1], [x1, hi(x1, z0), z0])
        if (open || x1 - x0 < 0.03)
          quad(
            [x0, lo(x0, z0), z0],
            [x1, lo(x1, z0), z0],
            [x1, lo(x1, z1), z1],
            [x0, lo(x0, z1), z1],
          )
      }
      quad([x0, lo(x0, hd), hd], [x1, lo(x1, hd), hd], [x1, hi(x1, hd), hd], [x0, hi(x0, hd), hd])
      quad(
        [x1, lo(x1, -hd), -hd],
        [x0, lo(x0, -hd), -hd],
        [x0, hi(x0, -hd), -hd],
        [x1, hi(x1, -hd), -hd],
      )
    }
    for (let j = 1; j < Z.length; j++) {
      const [z0, z1] = [Z[j - 1], Z[j]]
      quad([hw, lo(hw, z1), z1], [hw, lo(hw, z0), z0], [hw, hi(hw, z0), z0], [hw, hi(hw, z1), z1])
      quad(
        [-hw, lo(-hw, z0), z0],
        [-hw, lo(-hw, z1), z1],
        [-hw, hi(-hw, z1), z1],
        [-hw, hi(-hw, z0), z0],
      )
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(parts.position, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(parts.color, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(parts.uv, 2))
  geometry.setAttribute('finish', new T.Float32BufferAttribute(parts.finish, 3))
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
export const terrainMatrix = (o) =>
  new T.Matrix4().makeRotationFromEuler(angles({ yaw: o.yaw || 0 })).setPosition(o.x, o.y, o.z)
