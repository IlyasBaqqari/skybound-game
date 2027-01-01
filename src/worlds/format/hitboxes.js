import * as T from 'three'
import { matter } from '../../core/art.js'
import { undersideOf } from '../../core/open-decks.js'

// Works out what the runner can touch on a piece: a few solid shapes with flat faces that
// fit round its model. angled-shapes.js in the player folder does the sums during play.
//
// A model is split into the parts it was built from. A part that caves in anywhere, such as
// an arch or a bent wall, is cut across until every bit of it bulges outwards.
const LOOSE = 0.22, // How far a shape can stand off its model, in metres.
  SMALL = 0.22, // Parts smaller than this every way don't stop anyone.
  MOST = 24, // Shapes in one piece.
  TRIM = 0.4, // Trim standing out this far from a wall is part of the wall.
  ENOUGH = 300, // Triangles looked at when choosing where to cut.
  SIDES = 26 // Faces on one shape.
const { abs, cos, hypot, max, min } = Math

// ---- Parts of a model, as lists of triangles: nine numbers each
function parts(geometry, [w, h, d], soft) {
  const { position, matter: kinds } = geometry.attributes,
    { index } = geometry,
    total = (index ?? position).count,
    ids = new Map(),
    root = [],
    find = (n) => {
      while (root[n] !== n) n = root[n] = root[root[n]]
      return n
    },
    faces = []
  for (let n = 0; n < total; n += 3) {
    const tri = [],
      ends = [],
      first = index ? index.getX(n) : n,
      kind = kinds?.getX(first)
    // Players run through leaves.
    if (!soft && (kind === matter.leaf || kind === matter.blade)) continue
    for (let k = 0; k < 3; k++) {
      const i = index ? index.getX(n + k) : n + k,
        p = [position.getX(i) * w, position.getY(i) * h, position.getZ(i) * d],
        key = p.map((v) => Math.round(v * 500)).join()
      if (!ids.has(key)) root.push(ids.set(key, root.length).get(key))
      ends.push(ids.get(key))
      tri.push(...p)
    }
    root[find(ends[1])] = find(ends[0])
    root[find(ends[2])] = find(ends[0])
    faces.push([ends[0], tri])
  }
  const list = new Map()
  for (const [end, tri] of faces) {
    const key = find(end)
    if (!list.has(key)) list.set(key, [])
    list.get(key).push(tri)
  }
  return [...list.values()]
}
function boundsOf(tris) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (const t of tris)
    for (let i = 0; i < 9; i++) {
      box[i % 3] = min(box[i % 3], t[i])
      box[3 + (i % 3)] = max(box[3 + (i % 3)], t[i])
    }
  return box
}

// Triangles share most of their corners, so each is only looked at once.
function cornersOf(tris) {
  const list = new Map()
  for (const t of tris)
    for (let i = 0; i < 9; i += 3) {
      const key =
        Math.round(t[i] * 50) + Math.round(t[i + 1] * 50) * 4e4 + Math.round(t[i + 2] * 50) * 16e8
      if (!list.has(key)) list.set(key, [t[i], t[i + 1], t[i + 2]])
    }
  return [...list.values()]
}

// ---- One shape round some triangles
// It takes its faces from the way the triangles point, biggest first, so a level top stays
// level. Smaller ones that nearly agree share it, and each is pushed out until everything
// is behind it.
function wrap(tris) {
  const ways = []
  let area = 0
  for (const t of tris) {
    const [ax, ay, az] = [t[3] - t[0], t[4] - t[1], t[5] - t[2]],
      [bx, by, bz] = [t[6] - t[0], t[7] - t[1], t[8] - t[2]],
      n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx],
      size = hypot(...n)
    if (size < 1e-9) continue
    area += size
    ways.push([n[0] / size, n[1] / size, n[2] / size, size])
  }
  const pick = (angle) => {
    const near = cos(angle),
      groups = []
    for (const [x, y, z, size] of ways) {
      const group = groups.find((g) => g.x * x + g.y * y + g.z * z > near)
      if (group) group.size += size
      else groups.push({ x, y, z, size })
    }
    return groups.filter((g) => g.size > area * 0.004).sort((p, q) => q.size - p.size)
  }
  ways.sort((p, q) => q[3] - p[3])
  let angle = 0.06,
    groups = pick(angle)
  while (groups.length > SIDES && angle < 0.7) groups = pick((angle *= 1.6))
  const faces = []
  const points = cornersOf(tris)
  const add = (x, y, z) => {
    for (let i = 0; i < faces.length; i += 4)
      if (faces[i] * x + faces[i + 1] * y + faces[i + 2] * z > 0.9995) return
    let far = -Infinity
    for (const [a, b, c] of points) far = max(far, x * a + y * b + z * c)
    faces.push(x, y, z, far)
  }
  for (const g of groups.slice(0, SIDES)) add(g.x, g.y, g.z)
  // Its box closes off any side the model leaves open.
  for (let i = 0; i < 3; i++)
    for (const s of [1, -1]) add(...[0, 1, 2].map((k) => (k === i ? s : 0)))
  return faces
}
const behind = (faces, x, y, z) => {
  let least = Infinity
  for (let i = 0; i < faces.length; i += 4)
    least = min(least, faces[i + 3] - faces[i] * x - faces[i + 1] * y - faces[i + 2] * z)
  return least
}
// How far the model caves in from its shape, and where.
function dent(tris, faces) {
  let deep = 0,
    at = null,
    sum = 0
  const spots = cornersOf(tris)
  for (const t of tris)
    spots.push([(t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, (t[2] + t[5] + t[8]) / 3])
  for (const spot of spots) {
    const far = behind(faces, ...spot)
    sum += far
    if (far > deep) [deep, at] = [far, spot]
  }
  return { deep, at, mean: sum / spots.length }
}
// Both sides of a cut straight across.
function cut(tris, axis, where) {
  const sides = [[], []]
  for (const t of tris) {
    const ends = [t.slice(0, 3), t.slice(3, 6), t.slice(6)]
    for (const [n, sign] of [
      [0, 1],
      [1, -1],
    ]) {
      const kept = []
      ends.forEach((p, i) => {
        const q = ends[(i + 1) % 3],
          a = sign * (where - p[axis]),
          b = sign * (where - q[axis])
        if (a >= 0) kept.push(p)
        if (a > 0 !== b > 0 && a !== b) {
          const s = a / (a - b)
          kept.push(p.map((v, k) => v + (q[k] - v) * s))
        }
      })
      for (let i = 1; i + 1 < kept.length; i++)
        sides[n].push([...kept[0], ...kept[i], ...kept[i + 1]])
    }
  }
  return sides
}
const thin = (tris) => {
  const step = Math.ceil(tris.length / ENOUGH)
  return step > 1 ? tris.filter((_, i) => i % step === 0) : tris
}
const fit = (tris) => {
  const faces = wrap(tris)
  return { tris, faces, box: boundsOf(tris), ...dent(tris, faces) }
}
// The best place to cut a shape in two, or nothing when that wouldn't fit any better.
function split({ tris, box, at, mean }, loose) {
  const some = thin(tris)
  let best = null
  for (let axis = 0; axis < 3; axis++) {
    const long = box[axis + 3] - box[axis]
    if (long < loose * 2) continue
    for (const where of [(box[axis] + box[axis + 3]) / 2, at[axis]]) {
      if (min(where - box[axis], box[axis + 3] - where) < min(0.12, long / 4)) continue
      const sides = cut(some, axis, where)
      if (!sides[0].length || !sides[1].length) continue
      const score =
        sides.reduce((sum, side) => sum + dent(side, wrap(side)).mean * side.length, 0) /
        (sides[0].length + sides[1].length)
      if (!best || score < best.score) best = { score, axis, where }
    }
  }
  if (!best || best.score > mean * 0.97) return null
  const sides = cut(tris, best.axis, best.where)
  return sides[0].length && sides[1].length ? sides.map(fit) : null
}

// ---- A whole model
const sizeOf = ({ box }) => (box[3] - box[0]) * (box[4] - box[1]) * (box[5] - box[2])
const within = (box, outer) => {
  for (let i = 0; i < 8; i++)
    if (behind(outer.faces, box[i & 1 ? 3 : 0], box[i & 2 ? 4 : 1], box[i & 4 ? 5 : 2]) < -TRIM)
      return false
  return true
}
export function shapesOf(geometry, size) {
  let list = parts(geometry, size)
  if (!list.length) list = parts(geometry, size, true)
  list = list
    .map((tris) => ({ tris, box: boundsOf(tris) }))
    .filter(({ box }) => max(box[3] - box[0], box[4] - box[1], box[5] - box[2]) > SMALL)
    .sort((a, b) => sizeOf(b) - sizeOf(a))
  const loose = max(LOOSE, 0.02 * max(...size)),
    shapes = []
  // Windows and trim are part of the wall they are on, so only the wall counts.
  for (const { tris, box } of list)
    if (shapes.length < MOST && !shapes.some((big) => within(box, big))) shapes.push(fit(tris))
  // Cut whichever stands off the model the furthest, until all of them fit.
  while (shapes.length < MOST) {
    const worst = shapes.reduce(
      (a, b, i) => (b.deep > loose && !(shapes[a]?.deep >= b.deep) ? i : a),
      -1,
    )
    if (worst < 0) break
    const sides = split(shapes[worst], loose)
    if (sides) shapes.splice(worst, 1, ...sides)
    else shapes[worst].deep = 0
  }
  return shapes.sort((a, b) => sizeOf(b) - sizeOf(a)).map(({ faces, box }) => ({ faces, box }))
}
// A straight-sided shape from a flat outline that bulges outwards everywhere.
export function prism(loop, bottom, top) {
  const faces = [0, 1, 0, top, 0, -1, 0, -bottom],
    xs = loop.map((p) => p[0]),
    zs = loop.map((p) => p[1]),
    middle = [xs, zs].map((list) => list.reduce((a, b) => a + b) / list.length)
  loop.forEach(([x, z], i) => {
    const [u, v] = loop[(i + 1) % loop.length],
      long = hypot(u - x, v - z)
    if (long < 1e-6) return
    let [a, b] = [(v - z) / long, (x - u) / long]
    if (a * (middle[0] - x) + b * (middle[1] - z) > 0) [a, b] = [-a, -b]
    faces.push(a, 0, b, a * x + b * z)
  })
  return { faces, box: [min(...xs), bottom, min(...zs), max(...xs), top, max(...zs)] }
}

// ---- In the world
// Turn a shape with its piece and put it in place. `turn` is a 3 by 3 rotation, by rows.
export function placeShape({ faces, box }, turn, { x, y, z }) {
  const placed = new Float64Array(faces.length),
    [a, b, c, d, e, f, g, h, i] = turn
  let sloped = false,
    square = faces.length === 24
  for (let n = 0; n < faces.length; n += 4) {
    const [u, v, w] = [faces[n], faces[n + 1], faces[n + 2]],
      [p, q, r] = [a * u + b * v + c * w, d * u + e * v + f * w, g * u + h * v + i * w]
    placed.set([p, q, r, faces[n + 3] + p * x + q * y + r * z], n)
    if (q > 0.342 && q < 0.9999) sloped = true
    if (max(abs(p), abs(q), abs(r)) < 1 - 1e-9) square = false
  }
  const middle = [0, 1, 2].map((k) => (box[k] + box[k + 3]) / 2),
    half = [0, 1, 2].map((k) => (box[k + 3] - box[k]) / 2),
    across = (k) => {
      const row = turn.slice(k * 3, k * 3 + 3)
      return [
        row[0] * middle[0] + row[1] * middle[1] + row[2] * middle[2],
        abs(row[0]) * half[0] + abs(row[1]) * half[1] + abs(row[2]) * half[2],
      ]
    },
    [[mx, hx], [my, hy], [mz, hz]] = [0, 1, 2].map(across)
  return {
    x: x + mx,
    z: z + mz,
    w: hx * 2,
    d: hz * 2,
    y: y + my + hy,
    bottom: y + my - hy,
    // One that lines up with the world is a plain box, as in the older worlds.
    faces: square ? undefined : placed,
    // Its top reads as a slope, like land. Otherwise it is a level deck.
    sloped: sloped || undefined,
  }
}

// A collider built by code, taken from `anchor` to a new place, size and turn. It moves
// exactly as what is drawn does.
export function carry(p, anchor, { to = anchor, scale = [1, 1, 1], turn = [0, 0, 0] }) {
  const [ax, ay, az] = anchor,
    [sx, sy, sz] = scale,
    [pitch, yaw, roll] = turn.map(T.MathUtils.degToRad),
    m = new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).elements,
    rows = [0, 4, 8, 1, 5, 9, 2, 6, 10].map((n) => m[n]),
    // Something solid to the ground stops where it was built, as what is drawn does.
    floor = undersideOf(p) ?? min(ay, p.y - 0.35),
    top = (p.y - ay) * sy,
    bottom = (floor - ay) * sy,
    at = { x: to[0], y: to[1], z: to[2] },
    rest = { ...p }
  delete rest.faces
  delete rest.sloped
  const round = p.radius && !p.faces
  if (round && !pitch && !roll && abs(sx - sz) < 1e-6) {
    const x = (p.x - ax) * sx,
      z = (p.z - az) * sz
    return {
      ...rest,
      x: at.x + rows[0] * x + rows[2] * z,
      y: at.y + top,
      z: at.z + rows[6] * x + rows[8] * z,
      w: p.w * sx,
      d: p.d * sz,
      radius: p.radius * sx,
      bottom: at.y + bottom,
    }
  }
  delete rest.radius
  let shape
  if (p.faces) {
    const faces = new Float64Array(p.faces.length)
    for (let i = 0; i < faces.length; i += 4) {
      const [a, b, c, far] = p.faces.slice(i, i + 4),
        n = [a / sx, b / sy, c / sz],
        long = hypot(...n)
      faces.set([...n.map((v) => v / long), (far - a * ax - b * ay - c * az) / long], i)
    }
    const across = (v, from, by, half) => [(v - from - half) * by, (v - from + half) * by],
      [left, right] = across(p.x, ax, sx, p.w / 2),
      [back, front] = across(p.z, az, sz, p.d / 2)
    shape = { faces, box: [left, bottom, back, right, top, front] }
  } else {
    const corners = round
      ? Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12
          return [p.radius * cos(a), p.radius * Math.sin(a)]
        })
      : [
          [-p.w / 2, -p.d / 2],
          [p.w / 2, -p.d / 2],
          [p.w / 2, p.d / 2],
          [-p.w / 2, p.d / 2],
        ]
    shape = prism(
      corners.map(([x, z]) => [(p.x + x - ax) * sx, (p.z + z - az) * sz]),
      bottom,
      top,
    )
  }
  const { faces, sloped, ...box } = placeShape(shape, rows, at)
  return { ...rest, ...box, ...(faces && { faces }), ...(sloped && { sloped }) }
}
