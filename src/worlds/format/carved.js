import * as T from 'three'
import { tipOf } from './brush.js'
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
export const earth = new T.Color(0x786253)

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
function split(face, v) {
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
      const [low, high] = split(face, v)
      if (low) inside.push(low)
      if (high) outside.push(high)
    }
    faces = inside
  }
  return [outside, faces]
}
export function carved(surface, ground, cells, ops, mould, square) {
  const {
      grid: { xGrid: X, zGrid: Z, stride: s },
      heights,
    } = surface,
    { color, cliff, normal } = ground.geometry.attributes,
    made = { position: [], normal: [], color: [], cliff: [], uv: [] },
    span = X.at(-1) * 2,
    way = new T.Vector3(),
    out = new T.Vector3(),
    A = new T.Vector3(),
    B = new T.Vector3(),
    points = Array.from({ length: 8 }, () => [0, 0, 0]),
    ways8 = Array.from({ length: 8 }, () => new T.Vector3())
  if (mould) made.finish = []
  // The block being drawn from the mould, with how its corners look.
  let block = null
  // A brush made of several solids, such as a cross, is the same as several brushes.
  const solids = ops
    .filter((op) => op.target !== 'shapes')
    .flatMap((op) => {
      const { reach, rise, solids } = tipOf(op)
      return solids.map((sides) => ({ op, dig: op.mode === 'Dig', sides, reach, rise }))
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

  // Add one face. A side of a brush takes its light from its true, curved shape.
  function put(k, i, j, face, tet, solid, side) {
    if (block && !solid) return coat(k, i, j, face, tet)
    const spots = face.map((p) => {
      const at = [0, 0, 0]
      tet.forEach((n, c) => {
        for (let a = 0; a < 3; a++) at[a] += p[c] * points[n][a]
      })
      return at
    })
    const ways = spots.map(([x, y, z]) => {
      const u = (x - X[i]) / (X[i + 1] - X[i]),
        w = (z - Z[j]) / (Z[j + 1] - Z[j])
      if (!solid) return between(k, u, w, normal, new T.Vector3()).normalize()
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
        made.position.push(x, y, z)
        made.normal.push(ways[n].x, ways[n].y, ways[n].z)
        made.uv.push(0.5 + x / span, 0.5 - z / span)
        for (const [name, from] of [
          ['color', color],
          ['cliff', cliff],
        ])
          if (solid?.dig) made[name].push(earth.r, earth.g, earth.b)
          else {
            between(k, u, w, from, out)
            made[name].push(out.x, out.y, out.z)
          }
        made.finish?.push(0, 0, 0)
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
      bare = face.map((p) => tet.reduce((sum, c, m) => sum + p[m] * block.soil[c], 0))
    // Air is the way the numbers rise. Where the corners disagree, a face goes by that alone.
    const [p0, p1, p2, p3] = tet.map((n) => points[n]),
      edges = [p1, p2, p3].map((p) => new T.Vector3(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2])),
      rises = [1, 2, 3].map((n) => block.values[tet[n]] - block.values[tet[0]]),
      size = edges[0].dot(out.crossVectors(edges[1], edges[2]))
    way.set(0, 0, 0)
    for (let n = 0; n < 3; n++)
      way.addScaledVector(out.crossVectors(edges[(n + 1) % 3], edges[(n + 2) % 3]), rises[n] / size)
    way.normalize()
    for (const n of facing) if (n.normalize().dot(way) < 0.2) n.copy(way)
    const look = block.look?.(way)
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
        made.position.push(x, y, z)
        made.normal.push(facing[n].x, facing[n].y, facing[n].z)
        made.uv.push(0.5 + x / span, 0.5 - z / span)
        for (const [name, from] of [
          ['color', color],
          ['cliff', cliff],
        ]) {
          if (look) out.set(look[name].r, look[name].g, look[name].b)
          else between(k, u, w, from, out)
          made[name].push(
            out.x + (earth.r - out.x) * mud,
            out.y + (earth.g - out.y) * mud,
            out.z + (earth.b - out.z) * mud,
          )
        }
        made.finish.push(...(look ? look.finish({ x, y, z }) : [0, 0, 0]))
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
          if (n !== m) faces = faces.map((f) => split(f, other)[0]).filter(Boolean)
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
          } else if (base === null) face = split(face, soil)[solid.dig ? 0 : 1]
          else if (base !== solid.dig) continue
          if (face) put(k, i, j, face, tet, solid, solid.sides[m])
        }
      })
    })
  }

  // A square nothing reaches is drawn as it always was.
  function flat(k, i, j) {
    points[0] = [X[i], heights[k], Z[j]]
    points[1] = [X[i + 1], heights[k + 1], Z[j]]
    points[2] = [X[i], heights[k + s], Z[j + 1]]
    points[3] = [X[i + 1], heights[k + s + 1], Z[j + 1]]
    const [a, b, c] = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
    ]
    put(k, i, j, [a, b, c], [0, 1, 2, 3])
    put(k, i, j, [a, b, c], [1, 2, 3, 0])
  }

  for (const k of cells) {
    const i = k % s,
      j = Math.floor(k / s),
      wide = X[i + 1] - X[i],
      deep = Z[j + 1] - Z[j],
      corners = [heights[k], heights[k + 1], heights[k + s], heights[k + s + 1]],
      local = solids.filter(
        ({ op, reach }) =>
          op.x + reach > X[i] &&
          op.x - reach < X[i + 1] &&
          op.z + reach > Z[j] &&
          op.z - reach < Z[j + 1],
      )
    const moulded =
      !!mould &&
      [0, 1, 2].some((b) => [0, 1, 2].some((a) => mould.levels(i * SPLIT + a, j * SPLIT + b)))
    if (!local.length && !moulded) {
      flat(k, i, j)
      continue
    }
    let lo = Math.min(...corners),
      hi = Math.max(...corners)
    for (const { op, rise } of local) {
      lo = Math.min(lo, op.y - rise)
      hi = Math.max(hi, op.y + rise)
    }
    const from = Math.floor(lo / RISE) - 1,
      to = Math.ceil(hi / RISE) + 1,
      row = SPLIT + 1
    // The ground, then every brush, at each corner of the blocks in this square.
    const floor = new Float64Array(row * row)
    for (let b = 0; b < row; b++)
      for (let a = 0; a < row; a++) floor[b * row + a] = floorAt(k, a / SPLIT, b / SPLIT)
    const layers = local.map(({ op, rise, sides, ...rest }) => {
      const first = Math.max(from, Math.floor((op.y - rise) / RISE)),
        last = Math.min(to, Math.ceil((op.y + rise) / RISE)),
        values = sides.map((side) => {
          const all = new Float64Array(row * row * (last - first + 1))
          let n = 0
          for (let y = first; y <= last; y++)
            for (let b = 0; b < row; b++)
              for (let a = 0; a < row; a++)
                all[n++] = side(
                  X[i] + (wide * a) / SPLIT - op.x,
                  y * RISE - op.y,
                  Z[j] + (deep * b) / SPLIT - op.z,
                )
          return all
        })
      return { solid: { op, rise, sides, ...rest }, first, last, values }
    })
    const soil = new Float64Array(8)
    for (let y = from; y < to; y++) {
      const here = layers.filter((l) => y >= l.first && y < l.last)
      for (let b = 0; b < SPLIT; b++)
        for (let a = 0; a < SPLIT; a++) {
          if (moulded && mould.drawn(i * SPLIT + a, j * SPLIT + b, y)) continue
          let under = 0
          for (let n = 0; n < 8; n++) {
            const u = a + (n & 1),
              w = b + ((n >> 1) & 1)
            soil[n] = (y + (n >> 2)) * RISE - floor[w * row + u]
            if (soil[n] < 0) under++
          }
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
          for (let n = 0; n < 8; n++) {
            points[n][0] = X[i] + (wide * (a + (n & 1))) / SPLIT
            points[n][1] = (y + (n >> 2)) * RISE
            points[n][2] = Z[j] + (deep * (b + ((n >> 1) & 1))) / SPLIT
          }
          for (const tet of tets)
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
  if (mould) mouldBlocks()
  function mouldBlocks() {
    // Holes that came after the strokes keep their exact edges.
    const later = solids.filter(({ op }) => !mould.baked(op)),
      [i0, j0, i1, j1] = square.map((n) => n * SPLIT)
    for (let b = j0; b < j1; b++)
      for (let a = i0; a < i1; a++) {
        const range = mould.levels(a, b)
        if (!range) continue
        const i = Math.floor(a / SPLIT),
          j = Math.floor(b / SPLIT),
          cols = mould.corners(a, b),
          near = later.filter(
            ({ op, reach }) =>
              op.x + reach > cols[0].x &&
              op.x - reach < cols[3].x &&
              op.z + reach > cols[0].z &&
              op.z - reach < cols[3].z,
          )
        for (let y = range[0]; y <= range[1]; y++) {
          if (!mould.drawn(a, b, y)) continue
          const v = new Float64Array(8)
          let under = 0
          for (let n = 0; n < 8; n++) {
            v[n] = mould.value(cols[n & 3], y + (n >> 2))
            if (v[n] < 0) under++
          }
          for (let n = 0; n < 8; n++) {
            points[n][0] = cols[n & 3].x
            points[n][1] = (y + (n >> 2)) * RISE
            points[n][2] = cols[n & 3].z
          }
          const holes = near.flatMap((solid) => {
            const { op } = solid,
              values = solid.sides.map((side) =>
                points.map(([x, h, z]) => side(x - op.x, h - op.y, z - op.z)),
              )
            return values.some((list) => list.every((n) => n >= 0)) ? [] : [{ solid, values }]
          })
          if (!holes.length && (!under || under === 8)) continue
          const soil = [],
            u = (a % SPLIT) / SPLIT,
            w = (b % SPLIT) / SPLIT
          for (let n = 0; n < 8; n++) {
            const col = cols[n & 3],
              level = y + (n >> 2)
            soil.push(mould.soil(col, level))
            mould.normal(col, level, ways8[n])
            // Ease into the light of the ground around it.
            const share = mould.reached(col, level)
            if (share < 0.3 && Math.abs(points[n][1] - col.ground) < 1.5)
              ways8[n].lerp(
                between(
                  j * s + i,
                  Math.min(1, u + (n & 1) / SPLIT),
                  Math.min(1, w + ((n >> 1) & 1) / SPLIT),
                  normal,
                  new T.Vector3(),
                ),
                1 - share / 0.3,
              )
          }
          const owner = mould.owner(cols[0], (y + 0.5) * RISE)
          block = { soil, values: v, look: owner && ((way) => mould.look(owner, way)) }
          for (const tet of tets)
            draw(
              j * s + i,
              i,
              j,
              tet,
              tet.map((n) => v[n]),
              holes,
            )
          block = null
        }
      }
  }
  const geometry = new T.BufferGeometry()
  for (const name in made)
    geometry.setAttribute(name, new T.Float32BufferAttribute(made[name], name === 'uv' ? 2 : 3))
  return geometry
}
