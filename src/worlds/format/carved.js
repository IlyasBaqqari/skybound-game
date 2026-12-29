import * as T from 'three'
import { tipOf } from './brush.js'
import { cubes } from './cubes.js'
import { RISE, SPLIT } from './mould.js'

// Draws the squares of ground that were dug or added to.
//
// Each square is split into small blocks, and each block into six tetrahedra. Inside one,
// the ground and the side of every hole are treated as flat, so where they cross can be cut
// exactly instead of guessed. Blocks that touch share their corners, so they agree on every
// edge: no gaps, and a hole's rim is one clean line along the real surface.
//
// Where strokes have dug or grown the land, a `mould` has numbers of its own for every corner,
// and the blocks they changed are drawn from those instead, wherever they are.
// The bottom and top faces use the same diagonal as the ground's own triangles.
const tets = [
  [1, 0, 2, 6],
  [1, 2, 3, 6],
  [1, 3, 7, 6],
  [1, 7, 5, 6],
  [1, 5, 4, 6],
  [1, 4, 0, 6],
]
// For every way a tetrahedron's corners can be in or out of the land: the edges its surface
// crosses, each from the solid end to the open one, then an open corner.
const cases = tets.map((tet) =>
  Array.from({ length: 16 }, (_, mask) => {
    const solid = tet.filter((_, n) => mask & (1 << n)),
      open = tet.filter((_, n) => !(mask & (1 << n)))
    if (!solid.length || !open.length) return null
    const edges =
      solid.length === 2
        ? [
            [solid[0], open[0]],
            [solid[0], open[1]],
            [solid[1], open[1]],
            [solid[1], open[0]],
          ]
        : solid.flatMap((p) => open.map((q) => [p, q]))
    return { from: edges.map(([p]) => p), to: edges.map(([, q]) => q), open: open[0] }
  }),
)
export const earth = new T.Color(0x786253)
const brown = new T.Vector3(earth.r, earth.g, earth.b),
  bare = [earth.r, earth.g, earth.b],
  // Inside a hollow there is little light, so the stone there is paler.
  pale = new T.Color(0xb79d85).toArray(),
  none = [0, 0, 0]

const below = (v) => v[0] < 0 && v[1] < 0 && v[2] < 0 && v[3] < 0
const above = (v) => v[0] >= 0 && v[1] >= 0 && v[2] >= 0 && v[3] >= 0
// A point in a tetrahedron is its share of each corner, so any flat value can be read there.
const read = (p, v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] + p[3] * v[3]
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)

// Where a flat value is zero inside a tetrahedron: nothing, a triangle or a four-sided face.
function slice(v) {
  const low = [],
    high = []
  for (let i = 0; i < 4; i++) (v[i] < 0 ? low : high).push(i)
  if (!low.length || !high.length) return null
  const cross = (a, b) => {
    // Always worked out from the same end, so two neighbours get the same answer.
    const t = v[a] / (v[a] - v[b]),
      p = [0, 0, 0, 0]
    p[a] = 1 - t
    p[b] = t
    return p
  }
  if (low.length === 2)
    return [
      cross(low[0], high[0]),
      cross(low[0], high[1]),
      cross(low[1], high[1]),
      cross(low[1], high[0]),
    ]
  return low.length === 1 ? high.map((n) => cross(low[0], n)) : low.map((n) => cross(n, high[0]))
}
// Cut a face along a flat value, into the part below zero and the rest.
function halve(face, v) {
  const at = face.map((p) => read(p, v))
  if (at.every((n) => n >= 0)) return [null, face]
  if (at.every((n) => n < 0)) return [face, null]
  const low = [],
    high = []
  for (let i = 0; i < face.length; i++) {
    const n = (i + 1) % face.length
    ;(at[i] < 0 ? low : high).push(face[i])
    if (at[i] < 0 === at[n] < 0) continue
    const p = mix(face[i], face[n], at[i] / (at[i] - at[n]))
    low.push(p)
    high.push(p)
  }
  return [low.length > 2 ? low : null, high.length > 2 ? high : null]
}
// Whether two flat values are zero in the same place: 1 facing the same way, -1 facing
// opposite ways. Rounding alone would decide which side of the other each one is on.
function level(a, b) {
  let n = 0
  for (let i = 1; i < 4; i++) if (Math.abs(a[i]) > Math.abs(a[n])) n = i
  const by = b[n] / a[n],
    near = 1e-7 * Math.abs(b[n])
  return a.every((v, i) => Math.abs(v * by - b[i]) <= near) ? Math.sign(by) : 0
}
// The parts of some faces outside a brush, and the parts inside it. The faces lie along
// `own`. Where the brush ends on that same plane, what counts is the side they face, which
// `past` says for a brush that came before.
function divide(faces, sides, own, past = false) {
  const outside = []
  for (const v of sides) {
    const same = level(v, own)
    if (same === 1 && past) return [[...outside, ...faces], []]
    if (same) continue
    const inside = []
    for (const face of faces) {
      const [low, high] = halve(face, v)
      if (low) inside.push(low)
      if (high) outside.push(high)
    }
    faces = inside
  }
  return [outside, faces]
}
// Points are written straight into one long list that is used again for every mesh.
const PARTS = [
  ['position', 3],
  ['normal', 3],
  ['color', 3],
  ['cliff', 3],
  ['uv', 2],
  ['finish', 3],
]
const WIDE = 17
let store = new Float32Array(WIDE * 6000),
  order = new Uint32Array(20000)
// Lists for one tile's points, used again for the next. A bit in `known` says which of them
// have been worked out for this tile, so the rest never need clearing.
const SHARE = 1,
  STRIPPED = 2,
  LIT = 4,
  FADED = 8
let lists = null,
  // The first point of this tile, counting on from the last one's. Edges hold these counts,
  // so whatever an earlier tile left there is too low to be mistaken for this one's.
  since = 1
function roomFor(size) {
  if (!lists || lists.known.length < size) {
    const most = Math.ceil(size * 1.5)
    lists = { known: new Uint8Array(most), light: new Float32Array(most * 3) }
    for (const name of ['value', 'share', 'stone', 'soil', 'fades'])
      lists[name] = new Float32Array(most)
    lists.edges = new Int32Array(most * 8)
    since = 1
  }
  if (since > 2e9) {
    lists.edges.fill(0)
    since = 1
  }
  lists.known.fill(0, 0, size)
  return lists
}
function createParts(finished) {
  let count = 0,
    corners = 0
  const parts = {
    // Whether any face has a finish, which few do.
    painted: false,
    get count() {
      return count
    },
    // Where to write another point: its place, light, colour, side colour, map and finish.
    point() {
      const at = count++ * WIDE
      if (at + WIDE > store.length) {
        const more = new Float32Array(store.length * 2)
        more.set(store)
        store = more
      }
      return at
    },
    // Three of these make a face.
    corner(n) {
      if (corners === order.length) {
        const more = new Uint32Array(order.length * 2)
        more.set(order)
        order = more
      }
      order[corners++] = n
    },
    // A point that belongs to one face alone.
    next() {
      parts.corner(count)
      return parts.point()
    },
    geometry() {
      const geometry = new T.BufferGeometry(),
        wide = finished && parts.painted ? WIDE : WIDE - 3,
        packed = new Float32Array(count * wide)
      if (wide === WIDE) packed.set(store.subarray(0, count * WIDE))
      else
        for (let n = 0, to = 0; n < count * WIDE; n += WIDE - wide)
          for (let k = 0; k < wide; k++) packed[to++] = store[n++]
      const all = new T.InterleavedBuffer(packed, wide)
      let from = 0
      for (const [name, size] of PARTS) {
        if (name === 'finish' && wide < WIDE) break
        geometry.setAttribute(name, new T.InterleavedBufferAttribute(all, size, from))
        from += size
      }
      const short = count < 65536 ? Uint16Array : Uint32Array
      geometry.setIndex(new T.BufferAttribute(new short(order.subarray(0, corners)), 1))
      return geometry
    },
  }
  return parts
}
export function carved(surface, ground, cells, ops, mould, square) {
  const {
      grid: { xGrid: X, zGrid: Z, stride: s },
      heights,
    } = surface,
    { color, cliff, normal } = ground.geometry.attributes,
    { split, rise } = mould ?? { split: SPLIT, rise: RISE },
    // One block can also cover several squares.
    steps = Array.from({ length: Math.ceil(split) }, (_, n) => n),
    made = createParts(!!mould),
    span = X.at(-1) * 2,
    way = new T.Vector3(),
    out = new T.Vector3(),
    A = new T.Vector3(),
    B = new T.Vector3(),
    points = Array.from({ length: 8 }, () => [0, 0, 0]),
    ways8 = Array.from({ length: 8 }, () => new T.Vector3())
  // The block being drawn from the mould, with how its corners look.
  let part = null
  // A brush made of several solids, such as a cross, is the same as several brushes.
  const solids = ops
    .filter((op) => op.target !== 'shapes')
    .flatMap((op) => {
      const { reach, rise: tall, solids } = tipOf(op)
      return solids.map((sides) => ({ op, dig: op.mode === 'Dig', sides, reach, tall }))
    })
  // The ground's own numbers part of the way across its square.
  function between(k, u, w, from, into) {
    const [a, b, c, wa, wb, wc] =
      u + w <= 1
        ? [k, k + 1, k + s, 1 - u - w, u, w]
        : [k + s + 1, k + s, k + 1, u + w - 1, 1 - u, 1 - w]
    const { array } = from
    return into.set(
      array[a * 3] * wa + array[b * 3] * wb + array[c * 3] * wc,
      array[a * 3 + 1] * wa + array[b * 3 + 1] * wb + array[c * 3 + 1] * wc,
      array[a * 3 + 2] * wa + array[b * 3 + 2] * wb + array[c * 3 + 2] * wc,
    )
  }
  const floorAt = (k, u, w) =>
    u + w <= 1
      ? heights[k] * (1 - u - w) + heights[k + 1] * u + heights[k + s] * w
      : heights[k + s + 1] * (u + w - 1) + heights[k + s] * (1 - u) + heights[k + 1] * (1 - w)

  function begin(x, y, z, way) {
    const at = made.next()
    store[at] = x
    store[at + 1] = y
    store[at + 2] = z
    store[at + 3] = way.x
    store[at + 4] = way.y
    store[at + 5] = way.z
    store[at + 12] = 0.5 + x / span
    store[at + 13] = 0.5 - z / span
    return at
  }
  // A face of the ground itself. Where land pieces run into it there are a great many, so its
  // points go in lists that are used again. One cut by a hole can have any number of them.
  const spots = [],
    ways = []
  function turf(k, i, j, face, tet) {
    way.set(0, 0, 0)
    for (let f = 0; f < face.length; f++) {
      const p = face[f]
      for (let a = 0; a < 3; a++) {
        let at = 0
        for (let c = 0; c < 4; c++) at += p[c] * points[tet[c]][a]
        spots[f * 3 + a] = at
      }
      const u = (spots[f * 3] - X[i]) / (X[i + 1] - X[i]),
        w = (spots[f * 3 + 2] - Z[j]) / (Z[j + 1] - Z[j])
      way.add(between(k, u, w, normal, out).normalize())
      out.toArray(ways, f * 3)
    }
    for (let c = 2; c < face.length; c++) {
      let b = c - 1,
        d = c
      out.fromArray(spots, 0)
      A.fromArray(spots, b * 3).sub(out)
      B.fromArray(spots, d * 3).sub(out)
      A.cross(B)
      if (A.lengthSq() < 1e-12) continue
      if (A.dot(way) < 0) [b, d] = [d, b]
      for (let e = 0; e < 3; e++) {
        const n = (e === 0 ? 0 : e === 1 ? b : d) * 3,
          x = spots[n],
          z = spots[n + 2],
          u = (x - X[i]) / (X[i + 1] - X[i]),
          w = (z - Z[j]) / (Z[j + 1] - Z[j]),
          at = begin(x, spots[n + 1], z, out.fromArray(ways, n))
        between(k, u, w, color, out).toArray(store, at + 6)
        between(k, u, w, cliff, out).toArray(store, at + 9)
        store[at + 14] = store[at + 15] = store[at + 16] = 0
      }
    }
  }
  // Add one face. A side of a brush takes its light from its true, curved shape.
  function put(k, i, j, face, tet, solid, side) {
    if (part && !solid) return coat(k, i, j, face, tet)
    if (!solid) return turf(k, i, j, face, tet)
    const spots = face.map((p) => {
      const at = [0, 0, 0]
      tet.forEach((n, c) => {
        for (let a = 0; a < 3; a++) at[a] += p[c] * points[n][a]
      })
      return at
    })
    const ways = spots.map(([x, y, z]) => {
      const { op, dig } = solid,
        e = 0.02,
        [dx, dy, dz] = [x - op.x, y - op.y, z - op.z],
        n = new T.Vector3(
          side(dx + e, dy, dz) - side(dx - e, dy, dz),
          side(dx, dy + e, dz) - side(dx, dy - e, dz),
          side(dx, dy, dz + e) - side(dx, dy, dz - e),
        )
      return n.multiplyScalar(dig ? -1 : 1).normalize()
    })
    way.set(0, 0, 0)
    for (const n of ways) way.add(n)
    for (let c = 2; c < spots.length; c++) {
      let [a, b, d] = [0, c - 1, c]
      A.fromArray(spots[b]).sub(out.fromArray(spots[a]))
      B.fromArray(spots[d]).sub(out)
      A.cross(B)
      if (A.lengthSq() < 1e-12) continue
      if (A.dot(way) < 0) [b, d] = [d, b]
      for (const n of [a, b, d]) {
        const [x, y, z] = spots[n],
          u = (x - X[i]) / (X[i + 1] - X[i]),
          w = (z - Z[j]) / (Z[j + 1] - Z[j])
        const at = begin(x, y, z, ways[n])
        for (const [skip, from] of [
          [6, color],
          [9, cliff],
        ]) {
          if (solid?.dig) out.set(earth.r, earth.g, earth.b)
          else between(k, u, w, from, out)
          out.toArray(store, at + skip)
        }
        store.fill(0, at + 14, at + 17)
      }
    }
  }
  // A face of dug or grown land. It looks like the land it came from, and bare earth shows
  // further into a hole.
  function coat(k, i, j, face, tet) {
    const spots = face.map((p) => {
        const at = [0, 0, 0]
        tet.forEach((n, c) => {
          for (let a = 0; a < 3; a++) at[a] += p[c] * points[n][a]
        })
        return at
      }),
      facing = face.map((p) => {
        const n = new T.Vector3()
        tet.forEach((c, m) => n.addScaledVector(ways8[c], p[m]))
        return n
      }),
      bare = face.map((p) => tet.reduce((sum, c, m) => sum + p[m] * part.soil[c], 0))
    // Air is the way the numbers rise. Where the corners disagree, a face goes by that alone.
    const [p0, p1, p2, p3] = tet.map((n) => points[n]),
      edges = [p1, p2, p3].map((p) => new T.Vector3(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2])),
      rises = [1, 2, 3].map((n) => part.values[tet[n]] - part.values[tet[0]]),
      size = edges[0].dot(out.crossVectors(edges[1], edges[2]))
    way.set(0, 0, 0)
    for (let n = 0; n < 3; n++)
      way.addScaledVector(out.crossVectors(edges[(n + 1) % 3], edges[(n + 2) % 3]), rises[n] / size)
    way.normalize()
    for (const n of facing) if (n.normalize().dot(way) < 0.2) n.copy(way)
    const look = part.look?.(way)
    for (let c = 2; c < spots.length; c++) {
      let [a, b, d] = [0, c - 1, c]
      A.fromArray(spots[b]).sub(out.fromArray(spots[a]))
      B.fromArray(spots[d]).sub(out)
      A.cross(B)
      if (A.lengthSq() < 1e-12) continue
      if (A.dot(way) < 0) [b, d] = [d, b]
      for (const n of [a, b, d]) {
        const [x, y, z] = spots[n],
          u = (x - X[i]) / (X[i + 1] - X[i]),
          w = (z - Z[j]) / (Z[j + 1] - Z[j]),
          mud = T.MathUtils.smoothstep(bare[n], 0.5, 2.2)
        const at = begin(x, y, z, facing[n])
        for (const [skip, name, from] of [
          [6, 'color', color],
          [9, 'cliff', cliff],
        ]) {
          if (look) out.fromArray(look[name])
          else between(k, u, w, from, out)
          out.lerp(brown, mud).toArray(store, at + skip)
        }
        store.set(look ? look.finish(x, y, z) : none, at + 14)
        if (look) made.painted = true
      }
    }
  }

  // What shows inside one tetrahedron.
  function draw(k, i, j, tet, soil, near) {
    let base = above(soil) ? false : below(soil) ? true : null,
      active = []
    for (const { solid, values } of near) {
      const sides = values.map((v) => [v[tet[0]], v[tet[1]], v[tet[2]], v[tet[3]]])
      if (sides.some(above)) continue
      if (sides.every(below)) {
        // Nothing before this brush is left here.
        base = !solid.dig
        active = []
        continue
      }
      active.push({ solid, sides })
    }
    if (!active.length && base !== null) return
    if (base === null) {
      let faces = [slice(soil)]
      for (const { sides } of active) [faces] = divide(faces, sides, soil)
      for (const face of faces) put(k, i, j, face, tet)
    }
    active.forEach(({ solid, sides }, order) => {
      sides.forEach((side, m) => {
        const whole = slice(side)
        if (!whole) return
        let faces = [whole]
        for (const [n, other] of sides.entries())
          if (n !== m) faces = faces.map((f) => halve(f, other)[0]).filter(Boolean)
        for (const later of active.slice(order + 1)) [faces] = divide(faces, later.sides, side)
        // Digging shows where there was land before, and adding where there was air.
        for (let n = order - 1; n >= 0 && faces.length; n--) {
          const [outside, inside] = divide(faces, active[n].sides, side, true)
          if (active[n].solid.dig !== solid.dig)
            for (const face of inside) put(k, i, j, face, tet, solid, solid.sides[m])
          faces = outside
        }
        const flush = base === null && level(soil, side)
        for (let face of faces) {
          if (flush) {
            if (flush > 0 === solid.dig) continue
          } else if (base === null) face = halve(face, soil)[solid.dig ? 0 : 1]
          else if (base !== solid.dig) continue
          if (face) put(k, i, j, face, tet, solid, solid.sides[m])
        }
      })
    })
  }

  // A square nothing reaches is drawn as it always was. There are many of these, so they are
  // copied straight from the ground.
  function flat(k, i, j) {
    face3(k + 1, k + s, k)
    face3(k + 1, k + s, k + s + 1)
    function face3(a, b, c) {
      place(A, b).sub(place(out, a))
      place(B, c).sub(out)
      A.cross(B)
      if (A.lengthSq() < 1e-12) return
      way.set(0, 0, 0)
      for (const n of [a, b, c]) way.add(out.fromArray(normal.array, n * 3).normalize())
      const turned = A.dot(way) < 0
      for (const n of turned ? [a, c, b] : [a, b, c]) {
        place(B, n)
        const at = begin(B.x, B.y, B.z, out.fromArray(normal.array, n * 3).normalize())
        for (let c = 0; c < 3; c++) {
          store[at + 6 + c] = color.array[n * 3 + c]
          store[at + 9 + c] = cliff.array[n * 3 + c]
          store[at + 14 + c] = 0
        }
      }
    }
    function place(to, n) {
      return to.set(X[n === k || n === k + s ? i : i + 1], heights[n], Z[n > k + 1 ? j + 1 : j])
    }
  }

  // Whether a rough block is drawn from the mould at every level between two heights. It covers
  // several squares, so what it says is kept.
  const asked = new Map()
  function whole(a, b, lo, hi) {
    for (let y = Math.floor(lo / rise); y <= Math.floor(hi / rise); y++) {
      const key = (b * 8192 + a) * 1024 + y + 512
      let is = asked.get(key)
      if (is === undefined) asked.set(key, (is = mould.drawn(a, b, y)))
      if (!is) return false
    }
    return true
  }
  for (const k of cells) {
    const i = k % s,
      j = Math.floor(k / s),
      wide = X[i + 1] - X[i],
      deep = Z[j + 1] - Z[j],
      corners = [heights[k], heights[k + 1], heights[k + s], heights[k + s + 1]]
    let lo = Math.min(...corners),
      hi = Math.max(...corners)
    // A block wider than a square can't draw part of one. It has no exact edges to follow.
    if (split < 1) {
      if (!whole(Math.floor(i * split), Math.floor(j * split), lo, hi)) flat(k, i, j)
      continue
    }
    const local = solids.filter(
      ({ op, reach }) =>
        op.x + reach > X[i] &&
        op.x - reach < X[i + 1] &&
        op.z + reach > Z[j] &&
        op.z - reach < Z[j + 1],
    )
    const moulded =
      !!mould &&
      steps.some((b) =>
        steps.some((a) => mould.levels(Math.floor(i * split) + a, Math.floor(j * split) + b)),
      )
    if (!local.length && !moulded) {
      flat(k, i, j)
      continue
    }
    for (const { op, tall } of local) {
      lo = Math.min(lo, op.y - tall)
      hi = Math.max(hi, op.y + tall)
    }
    const from = Math.floor(lo / rise) - 1,
      to = Math.ceil(hi / rise) + 1,
      row = split + 1
    // The ground, then every brush, at each corner of the blocks in this square.
    const floor = new Float64Array(row * row)
    for (let b = 0; b < row; b++)
      for (let a = 0; a < row; a++) floor[b * row + a] = floorAt(k, a / split, b / split)
    const layers = local.map(({ op, tall, sides, ...rest }) => {
      const first = Math.max(from, Math.floor((op.y - tall) / rise)),
        last = Math.min(to, Math.ceil((op.y + tall) / rise)),
        values = sides.map((side) => {
          const all = new Float64Array(row * row * (last - first + 1))
          let n = 0
          for (let y = first; y <= last; y++)
            for (let b = 0; b < row; b++)
              for (let a = 0; a < row; a++)
                all[n++] = side(
                  X[i] + (wide * a) / split - op.x,
                  y * rise - op.y,
                  Z[j] + (deep * b) / split - op.z,
                )
          return all
        })
      return { solid: { op, tall, sides, ...rest }, first, last, values }
    })
    const soil = new Float64Array(8)
    for (let y = from; y < to; y++) {
      const here = layers.filter((l) => y >= l.first && y < l.last)
      for (let b = 0; b < split; b++)
        for (let a = 0; a < split; a++) {
          let under = 0
          for (let n = 0; n < 8; n++) {
            const u = a + (n & 1),
              w = b + ((n >> 1) & 1)
            soil[n] = (y + (n >> 2)) * rise - floor[w * row + u]
            if (soil[n] < 0) under++
          }
          if (!here.length && (!under || under === 8)) continue
          const near = []
          for (const { solid, first, values } of here) {
            const block = values.map((all) => {
              const v = new Float64Array(8)
              for (let n = 0; n < 8; n++)
                v[n] = all[((y - first + (n >> 2)) * row + b + ((n >> 1) & 1)) * row + a + (n & 1)]
              return v
            })
            if (!block.some((v) => v.every((n) => n >= 0))) near.push({ solid, values: block })
          }
          if (!near.length && (!under || under === 8)) continue
          if (moulded && mould.drawn(i * split + a, j * split + b, y)) continue
          for (let n = 0; n < 8; n++) {
            points[n][0] = X[i] + (wide * (a + (n & 1))) / split
            points[n][1] = (y + (n >> 2)) * rise
            points[n][2] = Z[j] + (deep * (b + ((n >> 1) & 1))) / split
          }
          for (const tet of tets) {
            // Most of these are all land or all air.
            if (!near.length) {
              let under = 0
              for (let n = 0; n < 4; n++) if (soil[tet[n]] < 0) under++
              if (!under || under === 4) continue
            }
            draw(
              k,
              i,
              j,
              tet,
              tet.map((n) => soil[n]),
              near,
            )
          }
        }
    }
  }
  if (mould) mouldBlocks()
  function mouldBlocks() {
    // Holes that came after the strokes keep their exact edges.
    const later = solids.filter(({ op }) => !mould.baked(op)),
      [i0, j0, i1, j1] = square.map((n) => Math.ceil(n * split)),
      ranges = []
    let low = Infinity,
      high = -Infinity
    for (let b = j0; b < j1; b++)
      for (let a = i0; a < i1; a++) {
        const range = mould.levels(a, b)
        ranges.push(range)
        if (!range) continue
        low = Math.min(low, range[0])
        high = Math.max(high, range[1])
      }
    if (high < low) return
    // Everything about this tile in flat lists, with one more point on every side.
    // A column's levels lie next to each other: `east` and `south` lead to the next column.
    const wide = i1 - i0 + 3,
      layer = wide * (j1 - j0 + 3),
      bottom = low - 1,
      tall = high + 4 - bottom,
      east = tall,
      south = wide * tall,
      size = layer * tall,
      cols = new Array(layer),
      { known, value, share, stone, soil, light, fades, edges } = roomFor(size),
      lofty = mould.tones?.(),
      tone = new Float32Array(layer * 9),
      toned = new Uint8Array(layer)
    for (let b = -1, m = 0; b <= j1 - j0 + 1; b++)
      for (let a = -1; a <= i1 - i0 + 1; a++, m++) {
        const col = (cols[m] = mould.columnAt(i0 + a, j0 + b))
        // Only the levels that a block near here is drawn at, or takes its light from.
        let from = Infinity,
          to = -Infinity
        for (let v = Math.max(0, b - 2); v <= Math.min(j1 - j0 - 1, b + 1); v++)
          for (let u = Math.max(0, a - 2); u <= Math.min(i1 - i0 - 1, a + 1); u++) {
            const range = ranges[v * (i1 - i0) + u]
            if (!range) continue
            if (range[0] < from) from = range[0]
            if (range[1] > to) to = range[1]
          }
        if (to >= from)
          mould.fill(col, from - 1, to - from + 4, value, m * tall + from - 1 - bottom)
      }
    // How much of a stroke or a piece has reached a point, and how bare it is there. Only
    // points beside the surface are asked about, which are few.
    function reached(k) {
      if (!(known[k] & SHARE)) {
        known[k] |= SHARE
        share[k] = mould.reached(cols[Math.floor(k / tall)], bottom + (k % tall))
      }
      return share[k]
    }
    function strip(k) {
      if (known[k] & STRIPPED) return
      known[k] |= STRIPPED
      const col = cols[Math.floor(k / tall)]
      soil[k] = stone[k] = 0
      if (!col.v) return
      const n = bottom + (k % tall)
      soil[k] = mould.soil(col, n)
      stone[k] = mould.stony(col, n)
    }
    // The ground's colours and light at a column.
    function shade(m) {
      if (toned[m]) return
      toned[m] = 1
      const { a, b } = cols[m],
        i = Math.min(s - 2, Math.floor(a / split)),
        j = Math.min(Z.length - 2, Math.floor(b / split)),
        k = j * s + i,
        u = a / split - i,
        w = b / split - j,
        near = u + w <= 1,
        p = (near ? k : k + s + 1) * 3,
        q = (near ? k + 1 : k + s) * 3,
        r = (near ? k + s : k + 1) * 3,
        wp = near ? 1 - u - w : u + w - 1,
        wq = near ? u : 1 - u,
        wr = near ? w : 1 - w
      for (let from = 0, at = m * 9; from < 3; from++) {
        const { array } = from === 0 ? color : from === 1 ? cliff : normal
        for (let c = 0; c < 3; c++)
          tone[at++] = array[p + c] * wp + array[q + c] * wq + array[r + c] * wr
      }
    }
    // The way the surface faces at a point, eased into the ground around the stroke.
    function face(k) {
      if (known[k] & LIT) return
      known[k] |= LIT
      const m = Math.floor(k / tall),
        col = cols[m]
      let x = (value[k + east] - value[k - east]) / (cols[m + 1].x - cols[m - 1].x || 1),
        y = (value[k + 1] - value[k - 1]) / (2 * rise),
        z = (value[k + south] - value[k - south]) / (cols[m + wide].z - cols[m - wide].z || 1),
        long = Math.hypot(x, y, z) || 1
      x /= long
      y /= long
      z /= long
      const level = (bottom + (k % tall)) * rise
      if (Math.abs(level - col.ground) < 1.5 && reached(k) < 0.3) {
        shade(m)
        const t = 1 - share[k] / 0.3,
          at = m * 9 + 6
        x += (tone[at] - x) * t
        y += (tone[at + 1] - y) * t
        z += (tone[at + 2] - z) * t
      }
      light[k * 3] = x
      light[k * 3 + 1] = y
      light[k * 3 + 2] = z
    }
    const across = [0, 1, wide, wide + 1],
      corner = [0, east, south, south + east, 1, east + 1, south + 1, south + east + 1],
      ids = new Int32Array(12),
      spot = { x: 0, y: 0, z: 0 },
      // Next to a hole with exact edges, faces have to be split the way the hole's are.
      exact = later.length > 0
    // Where the surface crosses between a solid corner and an open one. The blocks around
    // that edge share the point.
    function cross(p, q, kind, m) {
      const key = Math.min(p, q) * 8 + kind
      if (edges[key] >= since) return edges[key] - since
      const t = value[p] / (value[p] - value[q]),
        mp = Math.floor(p / tall),
        mq = Math.floor(q / tall),
        yp = (bottom + p - mp * tall) * rise,
        yq = (bottom + q - mq * tall) * rise,
        id = made.count,
        at = made.point()
      edges[key] = since + id
      face(p)
      face(q)
      shade(mp)
      shade(mq)
      strip(p)
      strip(q)
      store[at] = cols[mp].x + (cols[mq].x - cols[mp].x) * t
      store[at + 1] = yp + (yq - yp) * t
      store[at + 2] = cols[mp].z + (cols[mq].z - cols[mp].z) * t
      let x = light[p * 3] + (light[q * 3] - light[p * 3]) * t,
        y = light[p * 3 + 1] + (light[q * 3 + 1] - light[p * 3 + 1]) * t,
        z = light[p * 3 + 2] + (light[q * 3 + 2] - light[p * 3 + 2]) * t
      const long = Math.sqrt(x * x + y * y + z * z) || 1,
        mud = T.MathUtils.smoothstep(soil[p] + (soil[q] - soil[p]) * t, 0.5, 2.2),
        bareRock = stone[p] + (stone[q] - stone[p]) * t
      store[at + 3] = x / long
      store[at + 4] = y / long
      store[at + 5] = z / long
      for (let i = 0; i < 6; i++) {
        let own = tone[mp * 9 + i] + (tone[mq * 9 + i] - tone[mp * 9 + i]) * t
        if (bareRock > 0 && lofty) own += (lofty[i] - own) * bareRock
        store[at + 6 + i] =
          own + (bare[i % 3] + (pale[i % 3] - bare[i % 3]) * Math.max(0, -bareRock) - own) * mud
      }
      store[at + 12] = 0.5 + store[at] / span
      store[at + 13] = 0.5 - store[at + 2] / span
      // Kept for faces with colours of their own.
      store[at + 14] = 0
      store[at + 15] = 0
      store[at + 16] = 0
      muds[id] = mud
      ends[id] = [p, q, t]
      return id
    }
    function block(k, m, look) {
      if (!exact) {
        let solid = 0
        for (let n = 0; n < 8; n++) if (value[k + corner[n]] < 0) solid |= 1 << n
        for (const loop of cubes[solid]) {
          for (let c = 0; c < loop.length; c++) {
            const [p, q] = loop[c]
            ids[c] = cross(k + corner[p], k + corner[q], p ^ q, m)
          }
          fan(loop.length, false, look)
        }
        return
      }
      for (let n = 0; n < 6; n++) {
        const tet = tets[n],
          found =
            cases[n][
              (value[k + corner[tet[0]]] < 0 ? 1 : 0) |
                (value[k + corner[tet[1]]] < 0 ? 2 : 0) |
                (value[k + corner[tet[2]]] < 0 ? 4 : 0) |
                (value[k + corner[tet[3]]] < 0 ? 8 : 0)
            ]
        if (!found) continue
        const { from, to, open } = found
        for (let c = 0; c < from.length; c++)
          ids[c] = cross(k + corner[from[c]], k + corner[to[c]], from[c] ^ to[c], m)
        spot.x = cols[m + across[open & 3]].x
        spot.y = (bottom + k - m * tall + (open >> 2)) * rise
        spot.z = cols[m + across[open & 3]].z
        fan(from.length, true, look)
      }
    }
    // Fill in one flat-ish face from its corners. `find` works out which way it faces from
    // `spot`, which is on its open side.
    function fan(size, find, look) {
      for (let c = 2; c < size; c++) {
        const a = ids[0] * WIDE,
          b = ids[c - 1] * WIDE,
          d = ids[c] * WIDE,
          ax = store[a],
          ay = store[a + 1],
          az = store[a + 2],
          bx = store[b] - ax,
          by = store[b + 1] - ay,
          bz = store[b + 2] - az,
          dx = store[d] - ax,
          dy = store[d + 1] - ay,
          dz = store[d + 2] - az
        let x = by * dz - bz * dy,
          y = bz * dx - bx * dz,
          z = bx * dy - by * dx
        const long = Math.sqrt(x * x + y * y + z * z)
        if (long < 1e-6) continue
        const turned = find && x * (spot.x - ax) + y * (spot.y - ay) + z * (spot.z - az) < 0,
          scale = (turned ? -1 : 1) / long
        x *= scale
        y *= scale
        z *= scale
        const paint = look && look(way.set(x, y, z)),
          second = turned ? ids[c] : ids[c - 1],
          third = turned ? ids[c - 1] : ids[c]
        point(ids[0], x, y, z, paint)
        point(second, x, y, z, paint)
        point(third, x, y, z, paint)
      }
    }
    // One corner of a face, shared with its neighbours unless its light or colour can't be.
    function point(id, x, y, z, paint) {
      const from = id * WIDE,
        bent = store[from + 3] * x + store[from + 4] * y + store[from + 5] * z <= 0.2
      if (!bent && !paint) return made.corner(id)
      // Faces with the same look can share a corner too.
      const look = paint ? paint.key + 1 : 0
      if (!bent && worn[id] === look && wornBy[id] === paint.owner) return made.corner(copies[id])
      if (!bent) {
        worn[id] = look
        wornBy[id] = paint.owner
        copies[id] = made.count
      }
      const at = made.next()
      store.copyWithin(at, from, from + WIDE)
      if (bent) {
        store[at + 3] = x
        store[at + 4] = y
        store[at + 5] = z
      }
      if (!paint) return
      const mud = muds[id],
        [p, q, t] = ends[id],
        own = fade(p) + (fade(q) - fade(p)) * t
      for (let i = 0; i < 6; i++) {
        const color = (i < 3 ? paint.color : paint.cliff)[i % 3],
          now = store[at + 6 + i]
        store[at + 6 + i] = now + (color + (bare[i % 3] - color) * mud - now) * own
      }
      if (own < 0.5) return
      store.set(paint.finish(store[at], store[at + 1], store[at + 2]), at + 14)
      made.painted = true
    }
    // How much a corner shows its piece's own colours, out of the land's around it.
    const fade = (k) => {
      if (!(known[k] & FADED)) {
        known[k] |= FADED
        fades[k] = mould.fade(cols[Math.floor(k / tall)], bottom + (k % tall))
      }
      return fades[k]
    }
    const ends = [],
      muds = [],
      worn = [],
      wornBy = [],
      copies = [],
      looks = new Map(),
      lookOf = (col, y) => {
        const o = mould.owner(col, y)
        if (!o) return null
        if (!looks.has(o)) looks.set(o, mould.look(o))
        const look = looks.get(o)
        return look?.at ? look.at(col.x, y, col.z) : look
      }
    for (let b = j0, r = 0; b < j1; b++)
      for (let a = i0; a < i1; a++, r++) {
        const range = ranges[r]
        if (!range) continue
        const m = (b - j0 + 1) * wide + a - i0 + 1,
          [first, last] = [cols[m], cols[m + wide + 1]],
          near = later.filter(
            ({ op, reach }) =>
              op.x + reach > first.x &&
              op.x - reach < last.x &&
              op.z + reach > first.z &&
              op.z - reach < last.z,
          )
        for (let y = range[0]; y <= range[1]; y++) {
          const k = m * tall + y - bottom
          let under = 0
          for (let n = 0; n < 4; n++) {
            const p = k + corner[n]
            if (value[p] < 0) under++
            if (value[p + 1] < 0) under++
          }
          // All land or all air, with no hole to draw through it.
          if (!near.length && (!under || under === 8)) continue
          if (!corner.some((n) => reached(k + n) > 0)) continue
          const holes = near.length ? holesIn(near, m, y) : near
          if (!holes.length) {
            if (under && under < 8) block(k, m, lookOf(first, (y + 0.5) * rise))
          } else cutBlock(a, b, k, m, y, holes)
        }
      }
    function holesIn(near, m, y) {
      for (let n = 0; n < 8; n++) {
        const col = cols[m + across[n & 3]]
        points[n][0] = col.x
        points[n][1] = (y + (n >> 2)) * rise
        points[n][2] = col.z
      }
      return near.flatMap((solid) => {
        const { op } = solid,
          values = solid.sides.map((side) =>
            points.map(([x, h, z]) => side(x - op.x, h - op.y, z - op.z)),
          )
        return values.some((list) => list.every((n) => n >= 0)) ? [] : [{ solid, values }]
      })
    }
    // A block that a hole with exact edges goes through.
    function cutBlock(a, b, k, m, y, holes) {
      const values = corner.map((n) => value[k + n]),
        i = Math.floor(a / split),
        j = Math.floor(b / split)
      corner.forEach((c, n) => {
        face(k + c)
        ways8[n].fromArray(light, (k + c) * 3)
      })
      part = {
        soil: corner.map((n) => (strip(k + n), soil[k + n])),
        values,
        look: lookOf(cols[m], (y + 0.5) * rise),
      }
      for (const tet of tets)
        draw(
          j * s + i,
          i,
          j,
          tet,
          tet.map((n) => values[n]),
          holes,
        )
      part = null
    }
    since += made.count
  }
  return made.geometry()
}
