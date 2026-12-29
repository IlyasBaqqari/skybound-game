import * as T from 'three'
import { matter } from '../../core/art.js'

// Works out what the runner can touch from a finished model, so a piece that is bent, tilted
// or lumpy is solid where it looks solid.
//
// The runner only collides with upright boxes that run along the world. So look straight down
// through the model on a grid, note where each column is solid, and join columns that match.
const FINE = 3, // Lines each way in one column, to find thin parts and trim the edges.
  JOIN = 0.3, // Gaps lower than this are filled.
  STEEP = 0.62, // Faces steeper than about 52° can't be walked up.
  MOST = 420
const { abs, ceil, floor, max, min, sqrt } = Math
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3()

// Every place a line straight down crosses a face, by line: height, and how it faces.
function scan(geometry, matrix, soft) {
  const { position, matter: kinds } = geometry.attributes,
    { index } = geometry,
    total = (index ?? position).count,
    at = (n) => (index ? index.getX(n) : n),
    points = new Float32Array(position.count * 3),
    box = new T.Box3(),
    faces = []
  for (let i = 0; i < position.count; i++)
    a.fromBufferAttribute(position, i)
      .applyMatrix4(matrix)
      .toArray(points, i * 3)
  for (let n = 0; n < total; n += 3) {
    const tri = [at(n), at(n + 1), at(n + 2)],
      kind = kinds?.getX(tri[0])
    // Players run through leaves.
    if (!soft && (kind === matter.leaf || kind === matter.blade)) continue
    a.fromArray(points, tri[0] * 3)
    b.fromArray(points, tri[1] * 3)
    c.fromArray(points, tri[2] * 3)
    box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
    faces.push(tri)
  }
  return { points, faces, box }
}
function cross({ points, faces, box }, cell) {
  const step = cell / FINE,
    nx = max(1, ceil((box.max.x - box.min.x) / cell)) * FINE,
    nz = max(1, ceil((box.max.z - box.min.z) / cell)) * FINE,
    // Off to one side a little, so lines don't run along the edges between faces.
    x0 = (box.min.x + box.max.x - nx * step) / 2 + step * 0.0137,
    z0 = (box.min.z + box.max.z - nz * step) / 2 + step * 0.0171,
    hits = new Array(nx * nz)
  for (const [i, j, k] of faces) {
    a.fromArray(points, i * 3)
    b.fromArray(points, j * 3)
    c.fromArray(points, k * 3)
    const turn = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)
    if (abs(turn) < 1e-9) continue
    const slope = abs(turn) / b.clone().sub(a).cross(c.clone().sub(a)).length(),
      facing = turn > 0 ? slope : -slope,
      u0 = max(0, ceil((min(a.x, b.x, c.x) - x0) / step - 0.5)),
      u1 = min(nx - 1, floor((max(a.x, b.x, c.x) - x0) / step - 0.5)),
      v0 = max(0, ceil((min(a.z, b.z, c.z) - z0) / step - 0.5)),
      v1 = min(nz - 1, floor((max(a.z, b.z, c.z) - z0) / step - 0.5))
    for (let v = v0; v <= v1; v++)
      for (let u = u0; u <= u1; u++) {
        const x = x0 + (u + 0.5) * step,
          z = z0 + (v + 0.5) * step,
          s = ((z - a.z) * (c.x - a.x) - (x - a.x) * (c.z - a.z)) / turn,
          t = ((b.z - a.z) * (x - a.x) - (b.x - a.x) * (z - a.z)) / turn
        if (s < 0 || t < 0 || s + t > 1) continue
        ;(hits[v * nx + u] ??= []).push([a.y + s * (b.y - a.y) + t * (c.y - a.y), facing])
      }
  }
  return { hits, nx, nz, x0, z0, step }
}
// The solid stretches of one line, from the top: [top, bottom, can't be walked up].
function solid(hits, cell) {
  if (!hits) return []
  hits.sort((p, q) => q[0] - p[0])
  const spans = [],
    lowest = hits.findLast((hit) => hit[1] < 0)?.[0] ?? Infinity
  let deep = 0,
    top
  const close = (bottom) => {
    const last = spans.at(-1)
    if (last && last[1] - top[0] < JOIN) last[1] = min(last[1], bottom)
    else spans.push([top[0], min(bottom, top[0] - 0.1), top[1] < STEEP])
  }
  for (const hit of hits)
    if (hit[1] > 0) {
      if (!deep++) top = hit
    } else if (deep && !--deep) close(hit[0])
  // An open shell is solid down to the next underside. A single sheet is as thick as it
  // drops within a column, so a steep one is still a wall.
  if (deep)
    close(
      lowest < top[0] ? lowest : top[0] - 0.1 - (cell * sqrt(1 - top[1] ** 2)) / max(top[1], 0.1),
    )
  return spans
}

function boxesAt(shape, cell) {
  const { hits, nx, nz, x0, z0, step } = cross(shape, cell),
    lines = Array.from(hits, (list) => solid(list, cell)),
    [cols, rows] = [nx / FINE, nz / FINE],
    cells = [],
    half = (FINE - 1) / 2
  // A column goes by the line in its middle.
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      cells.push(
        lines[(j * FINE + half) * nx + i * FINE + half].map(([top, bottom, steep]) => ({
          top,
          bottom,
          steep,
        })),
      )
  const list = [],
    match = (p, i, j) =>
      cells[j * cols + i].find(
        (q) =>
          !q.used &&
          q.steep === p.steep &&
          abs(q.top - p.top) < (p.steep ? 0.35 : 0.06) &&
          abs(q.bottom - p.bottom) < 0.45,
      )
  const solidAt = (u, v, y) =>
    u >= 0 &&
    v >= 0 &&
    u < nx &&
    v < nz &&
    lines[v * nx + u].some(([top, bottom]) => y < top + 0.02 && y > bottom - 0.02)
  // Move a side in or out by a line or so, to where the model really ends.
  function trim(box, y) {
    const filled = (side, n) => {
      const across = side < 2,
        [from, to] = across ? [box[2], box[3]] : [box[0], box[1]]
      let count = 0
      for (let k = from; k < to; k++) count += across ? solidAt(n, k, y) : solidAt(k, n, y)
      return count * 2 > to - from
    }
    for (const side of [0, 1, 2, 3]) {
      const out = side % 2 ? 1 : -1,
        inner = side % 2 ? -1 : 0
      if (filled(side, box[side] + inner + out)) box[side] += out
      else if (!filled(side, box[side] + inner)) box[side] -= out
    }
    return box
  }
  const put = ([u0, u1, v0, v1], top, bottom, steep) =>
    list.push({
      x: x0 + ((u0 + u1) / 2) * step,
      z: z0 + ((v0 + v1) / 2) * step,
      w: (u1 - u0) * step,
      d: (v1 - v0) * step,
      y: top,
      bottom,
      steep: steep || undefined,
    })
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      for (const p of cells[j * cols + i]) {
        if (p.used) continue
        const some = [p]
        p.used = true
        let [i1, j1] = [i + 1, j + 1]
        for (let q; i1 < cols && (q = match(p, i1, j)); i1++) {
          q.used = true
          some.push(q)
        }
        for (; j1 < rows; j1++) {
          const row = []
          for (let n = i; n < i1; n++) {
            const q = match(p, n, j1)
            if (!q) break
            row.push(q)
          }
          if (row.length < i1 - i) break
          for (const q of row) q.used = true
          some.push(...row)
        }
        const mean = (key) => some.reduce((sum, q) => sum + q[key], 0) / some.length,
          [top, bottom] = [mean('top'), mean('bottom')],
          sides = trim(
            [i, i1, j, j1].map((n) => n * FINE),
            (top + bottom) / 2,
          )
        if (sides[1] > sides[0] && sides[3] > sides[2]) put(sides, top, bottom, p.steep)
      }
  // Posts and rails that fall between the middles get a box of their own.
  const near = (i, j, [top, bottom]) =>
    i >= 0 &&
    j >= 0 &&
    i < cols &&
    j < rows &&
    cells[j * cols + i].some((p) => p.top > bottom && p.bottom < top)
  const thin = new Map()
  for (let v = 0; v < nz; v++)
    for (let u = 0; u < nx; u++)
      for (const span of lines[v * nx + u]) {
        const [i, j] = [floor(u / FINE), floor(v / FINE)]
        let found = false
        for (let y = -1; y < 2 && !found; y++)
          for (let x = -1; x < 2 && !found; x++) found = near(i + x, j + y, span)
        if (found) continue
        const key = [i, j, Math.round(span[0] / 0.5)].join(),
          p = thin.get(key)
        if (!p) thin.set(key, [u, u + 1, v, v + 1, ...span])
        else {
          p[0] = min(p[0], u)
          p[1] = max(p[1], u + 1)
          p[2] = min(p[2], v)
          p[3] = max(p[3], v + 1)
          p[4] = max(p[4], span[0])
          p[5] = min(p[5], span[1])
        }
      }
  for (const p of thin.values()) put(p, p[4], p[5], p[6])
  return list
}

// Boxes that follow a model placed in the world.
export function hitboxes(geometry, matrix) {
  let shape = scan(geometry, matrix)
  if (!shape.faces.length) shape = scan(geometry, matrix, true)
  if (!shape.faces.length) return []
  const { min: low, max: high } = shape.box,
    size = max(high.x - low.x, high.z - low.z)
  let cell = min(max(size / 24, 0.25), max(0.6, size / 96)),
    list
  do {
    list = boxesAt(shape, cell)
    cell *= 1.35
  } while (list.length > MOST)
  return list
}
