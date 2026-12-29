import * as T from 'three'
import { strokeOn, tipOf } from './brush.js'

// Traverse the non-uniform grid in ray order, testing the two real triangles
// in each cell. Unlike a fixed-step height march, this won't skip a ridge.
function cell(axis, value) {
  let lo = 0,
    hi = axis.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (axis[m] <= value) lo = m
    else hi = m
  }
  return lo
}
export function terrainHit({ grid, heights }, ray) {
  const { xGrid: X, zGrid: Z, stride: s } = grid
  const { origin: o, direction: d } = ray
  let enter = 0,
    exit = Infinity
  for (const [axis, a] of [
    ['x', X],
    ['z', Z],
  ]) {
    if (Math.abs(d[axis]) < 1e-10) {
      if (o[axis] < a[0] || o[axis] > a.at(-1)) return null
      continue
    }
    const t0 = (a[0] - o[axis]) / d[axis],
      t1 = (a.at(-1) - o[axis]) / d[axis]
    enter = Math.max(enter, Math.min(t0, t1))
    exit = Math.min(exit, Math.max(t0, t1))
  }
  if (enter > exit) return null
  const v = ray.at(enter + 1e-7, new T.Vector3()),
    a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    e = a.clone()
  let i = cell(X, v.x),
    j = cell(Z, v.z)
  const sx = Math.sign(d.x),
    sz = Math.sign(d.z)
  while (i >= 0 && i < X.length - 1 && j >= 0 && j < Z.length - 1) {
    const k = j * s + i
    a.set(X[i], heights[k], Z[j])
    b.set(X[i], heights[k + s], Z[j + 1])
    c.set(X[i + 1], heights[k + 1], Z[j])
    e.set(X[i + 1], heights[k + s + 1], Z[j + 1])
    const first = ray.intersectTriangle(a, b, c, false, v)
    const second = ray.intersectTriangle(b, e, c, false, new T.Vector3())
    if ((first || second) && !grid.cutMask?.has(k))
      return !first
        ? second
        : !second || first.distanceToSquared(o) < second.distanceToSquared(o)
          ? first
          : second
    const tx = sx ? (X[i + (sx > 0 ? 1 : 0)] - o.x) / d.x : Infinity
    const tz = sz ? (Z[j + (sz > 0 ? 1 : 0)] - o.z) / d.z : Infinity
    if (Math.min(tx, tz) >= exit) break
    if (tx <= tz) i += sx
    if (tz <= tx) j += sz
  }
  return null
}

// The ground as something a stroke can be drawn on.
export function strokeOnGround({ grid, heights }, original, op) {
  const { xGrid, zGrid, stride } = grid
  return strokeOn(
    {
      wide: stride,
      deep: zGrid.length,
      X: (i) => xGrid[i],
      Z: (j) => zGrid[j],
      column: (x) => cell(xGrid, x),
      row: (z) => cell(zGrid, z),
      read: (k) => heights[k],
      write: (k, y) => (heights[k] = y),
      start: (k) => original[k],
    },
    op,
  )
}

// Shape the ground with every stroke in turn. Give `incremental` while painting,
// to add strokes to the ground as it is and redraw only what they touch.
export function sculpt(surface, ground, original, brushes, incremental = false) {
  const { grid, heights } = surface
  const { xGrid, zGrid, stride } = grid
  let shoreline = false
  if (!incremental) heights.set(original)
  for (const b of brushes) {
    if (b.target === 'shapes') continue
    if (b.path) {
      const stroke = strokeOnGround(surface, original, b)
      for (const p of b.path) stroke.to(p)
      continue
    }
    const { at, reach } = tipOf(b)
    const i0 = Math.max(1, cell(xGrid, b.x - reach)),
      i1 = Math.min(stride - 2, cell(xGrid, b.x + reach) + 1)
    const j0 = Math.max(1, cell(zGrid, b.z - reach)),
      j1 = Math.min(zGrid.length - 2, cell(zGrid, b.z + reach) + 1)
    const start = (j0 - 1) * stride
    const prior = b.mode === 'Smooth' ? heights.subarray(start, (j1 + 2) * stride) : null
    const smoothed = prior ? [] : null
    for (let j = j0; j <= j1; j++) {
      const dz = zGrid[j] - b.z
      if (Math.abs(dz) > reach) continue
      for (let i = i0; i <= i1; i++) {
        const r = at(xGrid[i] - b.x, dz)
        if (r >= 1) continue
        const idx = i + j * stride
        if (incremental && heights[idx] <= surface.waterCeiling + Math.abs(b.strength) + 2)
          shoreline = true
        const edge = Math.max(0, (r - (b.hardness || 0)) / (1 - (b.hardness || 0)))
        const weight = 1 - edge * edge * (3 - 2 * edge)
        let delta = b.mode === 'Lower' ? -b.strength : b.strength
        if (b.mode === 'Flatten') delta = b.y - heights[idx]
        if (b.mode === 'Plateau') delta = b.y + b.strength - heights[idx]
        if (b.mode === 'Restore') delta = original[idx] - heights[idx]
        if (prior) {
          const k = idx - start
          delta =
            (prior[k - 1] + prior[k + 1] + prior[k - stride] + prior[k + stride]) / 4 - prior[k]
          smoothed.push(idx, weight * delta)
        } else if (b.mode === 'Excavate')
          heights[idx] = Math.min(heights[idx], T.MathUtils.lerp(heights[idx], b.y, weight))
        else heights[idx] += weight * delta
      }
    }
    if (smoothed)
      for (let k = 0; k < smoothed.length; k += 2) heights[smoothed[k]] += smoothed[k + 1]
    if (incremental) ground.follow(i0, j0, i1, j1)
  }
  if (!incremental) ground.follow()
  return shoreline
}
