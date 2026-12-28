import * as T from 'three'
import { tipOf } from './brush.js'

// Digging and growing. A stroke moves the land's own surface in or out by an even amount,
// the way that surface faces, so it works on a floor, a wall or the underside of a ledge.
//
// The land around the strokes is kept as numbers on a fine grid: below zero is solid, above
// is air, and the surface is where they cross. Everywhere else the ground and the land shapes
// are used as they are. Numbers no stroke has reached match them exactly, so the two meet.
export const SPLIT = 3
export const RISE = 0.75
const { abs, ceil, floor, hypot, max, min, sqrt } = Math
const { lerp, smoothstep } = T.MathUtils

export const strokeLimits = { radius: [1, 16], strength: [0.25, 40], points: 2000 }
export const isStroke = (op) => !!op.path

// Everything a stroke can reach, as a box.
export function strokeBox({ path, radius, strength, ...op }) {
  const far = max(tipOf({ radius, ...op }).reach, strength + radius),
    box = new T.Box3()
  for (const [x, y, z] of path) box.expandByPoint(new T.Vector3(x, y, z))
  return box.expandByScalar(far)
}
const falloff = (r, hard) => {
  const edge = max(0, (r - hard) / (1 - hard))
  return edge >= 1 ? 0 : 1 - edge * edge * (3 - 2 * edge)
}

// How far each number is from the surface, whatever the numbers themselves say.
function distances(v, [nx, ny, nz], [hx, hy, hz]) {
  const d = new Float32Array(v.length).fill(1e3),
    steps = [
      [1, nx, hx],
      [nx, nz, hz],
      [nx * nz, ny, hy],
    ],
    fixed = new Uint8Array(v.length)
  for (let k = 0, n = 0; k < ny; k++)
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, n++) {
        const at = [i, j, k]
        let sum = 0
        for (let axis = 0; axis < 3; axis++) {
          const [step, count, h] = steps[axis]
          let near = Infinity
          for (const way of [-1, 1]) {
            if (at[axis] + way < 0 || at[axis] + way >= count) continue
            const other = v[n + way * step]
            if (other < 0 !== v[n] < 0) near = min(near, (h * abs(v[n])) / (abs(v[n]) + abs(other)))
          }
          if (near < Infinity) sum += 1 / max(near, 1e-4) ** 2
        }
        if (!sum) continue
        d[n] = 1 / sqrt(sum)
        fixed[n] = 1
      }
  // Sweep outwards from the surface, once from every corner.
  const row = nx,
    layer = nx * nz
  for (let turn = 0; turn < 8; turn++) {
    const [fx, fz, fy] = [turn & 1, turn & 2, turn & 4]
    for (let q = 0; q < ny; q++) {
      const k = fy ? ny - 1 - q : q
      for (let r = 0; r < nz; r++) {
        const j = fz ? nz - 1 - r : r
        for (let s = 0; s < nx; s++) {
          const i = fx ? nx - 1 - s : s,
            n = k * layer + j * row + i
          if (fixed[n]) continue
          let a = min(i ? d[n - 1] : 1e3, i < nx - 1 ? d[n + 1] : 1e3),
            b = min(j ? d[n - row] : 1e3, j < nz - 1 ? d[n + row] : 1e3),
            c = min(k ? d[n - layer] : 1e3, k < ny - 1 ? d[n + layer] : 1e3),
            [ha, hb, hc] = [hx, hz, hy]
          if (a > b) [a, b, ha, hb] = [b, a, hb, ha]
          if (b > c) [b, c, hb, hc] = [c, b, hc, hb]
          if (a > b) [a, b, ha, hb] = [b, a, hb, ha]
          let best = a + ha
          if (best > b) {
            best = meet([a, b], [ha, hb])
            if (best > c) best = meet([a, b, c], [ha, hb, hc])
          }
          if (best < d[n]) d[n] = best
        }
      }
    }
  }
  return d
}
// The distance at a point whose neighbours' distances are known along two or three axes.
function meet(list, steps) {
  let A = 0,
    B = 0,
    C = -1
  list.forEach((v, i) => {
    const w = 1 / steps[i] ** 2
    A += w
    B += v * w
    C += v * v * w
  })
  return (B + sqrt(max(0, B * B - A * C))) / A
}

export function createMould(surface, terrain) {
  const { grid, heights, axisIndex } = surface
  let cols = new Map(),
    // Holes with exact edges that later strokes went over. They are part of the numbers.
    baked = [],
    active = null
  const wide = () => (grid.stride - 1) * SPLIT + 1,
    deep = () => (grid.zGrid.length - 1) * SPLIT + 1,
    place = (axis, n) => {
      const i = min(axis.length - 2, floor(n / SPLIT))
      return lerp(axis[i], axis[i + 1], n / SPLIT - i)
    },
    colOf = (x) => axisIndex(x, -164, 76) * SPLIT,
    rowOf = (z) => axisIndex(z, -320, -92) * SPLIT

  // ---- The land before any strokes
  function groundAt(a, b) {
    const s = grid.stride,
      i = min(s - 2, floor(a / SPLIT)),
      j = min(grid.zGrid.length - 2, floor(b / SPLIT)),
      u = a / SPLIT - i,
      w = b / SPLIT - j,
      k = j * s + i
    return u + w <= 1
      ? heights[k] * (1 - u - w) + heights[k + 1] * u + heights[k + s] * w
      : heights[k + s + 1] * (u + w - 1) + heights[k + s] * (1 - u) + heights[k + 1] * (1 - w)
  }
  function column(a, b) {
    const key = b * 8192 + a
    let col = cols.get(key)
    if (col) return col
    const x = place(grid.xGrid, a),
      z = place(grid.zGrid, b),
      ground = groundAt(a, b),
      top = terrain.height(x, z, ground),
      shapes = []
    for (const p of terrain.near(x, z)) {
      if (!p.floating && !p.arch) continue
      const at = p.local(x, z),
        d = p.depthAt(...at),
        inner = max(d, 1e-4)
      shapes.push({
        o: p.o,
        d,
        hi: p.top(inner, ...at),
        lo: p.under(inner, ...at) ?? min(ground, p.o.y) - 1,
      })
    }
    col = { a, b, x, z, ground, top, shapes, lo: 0, v: null, t0: Infinity, t1: -Infinity }
    cols.set(key, col)
    return col
  }
  const past = (col, y, v, op) => {
    if ((op.target === 'ground' && y > col.ground) || (op.target === 'shapes' && y <= col.ground))
      return v
    const away = tipOf(op).away(col.x - op.x, y - op.y, col.z - op.z)
    return op.mode === 'Dig' ? max(v, -away) : min(v, away)
  }
  function plain(col, y) {
    let v = y - col.top
    for (const s of col.shapes) v = min(v, max(-s.d, y - s.hi, s.lo - y))
    for (const op of baked) v = past(col, y, v, op)
    return v
  }
  // The shape the land here belongs to, or nothing for the ground.
  function owner(col, y) {
    if (y > col.top + 0.5)
      for (const s of col.shapes) if (s.d > -0.8 && y > s.lo - 0.8 && y < s.hi + 0.8) return s.o
    let best = abs(y - col.top),
      o = col.top > col.ground + 0.01 ? terrain.owner(col.x, col.z, col.ground, col.top) : null
    for (const s of col.shapes) {
      const off = abs(max(-s.d, y - s.hi, s.lo - y))
      if (off >= best) continue
      best = off
      o = s.o
    }
    return o
  }

  // ---- The numbers
  const kept = { v: 0, share: 0, soil: 0, was: 0, wasShare: 0, wasSoil: 0, w: 0, d: 1e3, r: 1e3 }
  function hold(col, from, to) {
    if (col.v && from >= col.lo && to < col.lo + col.v.length) return
    const lo = col.v ? min(col.lo, from - 2) : from,
      hi = col.v ? max(col.lo + col.v.length - 1, to + 2) : to,
      first = !col.v
    for (const name in kept) {
      if (first ? !['v', 'share', 'soil'].includes(name) : !col[name]) continue
      const next = new Float32Array(hi - lo + 1).fill(kept[name])
      if (name === 'v' || name === 'was')
        for (let n = lo; n <= hi; n++)
          if (first || n < col.lo || n >= col.lo + col.v.length) next[n - lo] = plain(col, n * RISE)
      if (!first) next.set(col[name], col.lo - lo)
      col['next' + name] = next
    }
    for (const name in kept)
      if (col['next' + name]) {
        col[name] = col['next' + name]
        delete col['next' + name]
      }
    col.lo = lo
  }
  function value(col, n, before) {
    const list = (before && col.was) || col.v,
      k = n - col.lo
    return list && k >= 0 && k < list.length ? list[k] : plain(col, n * RISE)
  }
  const reached = (col, n) => {
    const k = n - col.lo
    return col.share && k >= 0 && k < col.share.length ? col.share[k] : 0
  }

  // ---- Strokes
  function start(op) {
    active = { op, cols: new Set(), last: null, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }
  }
  function join(col) {
    if (active.cols.has(col)) return
    active.cols.add(col)
    col.was = col.v.slice()
    col.wasShare = col.share.slice()
    col.wasSoil = col.soil.slice()
    col.w = new Float32Array(col.v.length)
    // How far the surface is, and how far the side being worked on is.
    col.r = new Float32Array(col.v.length).fill(1e3)
    col.d = new Float32Array(col.v.length).fill(1e3)
    col.b0 = col.t0
    col.b1 = col.t1
  }
  // Take the stroke on to a new point: where it is, and which way the land faces there.
  function to(point) {
    const { op } = active,
      last = active.last ?? point,
      { radius: R, strength, hardness = 0 } = op,
      A = strength,
      grow = op.mode === 'Grow',
      { reach, at } = tipOf(op),
      // How far along its facing the stroke looks for the surface, each way.
      up = grow ? A + R * 0.8 : R,
      down = grow ? R : A + R * 0.8,
      box = new T.Box3()
    active.last = point
    for (const [x, y, z, ...n] of [last, point])
      for (const far of [up, -down]) {
        const c = [x, y, z].map((v, i) => v + n[i] * far),
          side = n.map((v) => sqrt(max(0, 1 - v * v)) * reach)
        box.expandByPoint(new T.Vector3(...c.map((v, i) => v - side[i])))
        box.expandByPoint(new T.Vector3(...c.map((v, i) => v + side[i])))
      }
    const a0 = max(0, floor(colOf(box.min.x)) - 1),
      a1 = min(wide() - 1, ceil(colOf(box.max.x)) + 1),
      b0 = max(0, floor(rowOf(box.min.z)) - 1),
      b1 = min(deep() - 1, ceil(rowOf(box.max.z)) + 1),
      n0 = floor(box.min.y / RISE) - 1,
      n1 = ceil(box.max.y / RISE) + 1,
      size = [a1 - a0 + 1, n1 - n0 + 1, b1 - b0 + 1],
      [nx, ny, nz] = size,
      here = []
    if (nx < 3 || nz < 3) return null
    const field = new Float32Array(nx * ny * nz)
    for (let b = b0; b <= b1; b++)
      for (let a = a0; a <= a1; a++) {
        const col = column(a, b),
          m = (b - b0) * nx + a - a0
        hold(col, n0, n1)
        join(col)
        here.push(col)
        for (let n = 0; n < ny; n++) field[n * nx * nz + m] = col.was[n0 + n - col.lo]
      }
    const hx = (here[nx - 1].x - here[0].x) / (nx - 1),
      hz = (here.at(-1).z - here[0].z) / (nz - 1),
      far = distances(field, size, [hx, RISE, hz]),
      layer = nx * nz,
      // The stroke's own line, and the two ways across it at each end.
      [p, q] = [last, point].map(([x, y, z, ...n]) => ({ at: [x, y, z], n })),
      along = p.at.map((v, i) => q.at[i] - v),
      long = along.reduce((sum, v) => sum + v * v, 0),
      signed = (n) => (field[n] < 0 ? -far[n] : far[n])
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const col = here[j * nx + i]
        let changed = false
        for (let k = 0; k < ny; k++) {
          const n = k * layer + j * nx + i
          // Growing fills air and digging clears land. The other side only keeps in step, so
          // the surface between them stays smooth.
          const fills = field[n] >= 0 === grow
          const y = (n0 + k) * RISE,
            t = long
              ? min(
                  1,
                  max(
                    0,
                    ((col.x - p.at[0]) * along[0] +
                      (y - p.at[1]) * along[1] +
                      (col.z - p.at[2]) * along[2]) /
                      long,
                  ),
                )
              : 0,
            w = weigh(col, y, t)
          if (!w) continue
          const m = n0 + k - col.lo,
            // The far side of a thin ledge is not the side being worked on.
            front = facing(n, i, j, k, t),
            share = grow || !fills ? w * front : w
          if (share <= 0) continue
          const depth =
            grow || !fills || front >= 1
              ? far[n]
              : max(far[n], lerp(depthOf(i, j, k, t), far[n], front))
          col.r[m] = min(col.r[m], far[n])
          col.d[m] = min(col.d[m], depth)
          if (share > col.w[m]) col.w[m] = share
          changed = true
        }
        if (changed) write(col)
      }
    function weigh(col, y, t) {
      const n = p.n.map((v, i) => lerp(v, q.n[i], t)),
        size = hypot(...n) || 1,
        [nx, ny, nz] = n.map((v) => v / size),
        dx = col.x - p.at[0] - t * along[0],
        dy = y - p.at[1] - t * along[1],
        dz = col.z - p.at[2] - t * along[2],
        s = dx * nx + dy * ny + dz * nz
      if (s > up || s < -down) return 0
      // Across the surface, along the world's own axes where it can.
      const tilt = hypot(nx, ny),
        [ux, uy] = tilt > 1e-3 ? [ny / tilt, -nx / tilt] : [1, 0],
        u = dx * ux + dy * uy,
        v = dx * uy * nz - dy * ux * nz + dz * (ux * ny - uy * nx),
        r = at(u, v)
      if (r >= 1) return 0
      const near = grow
        ? smoothstep(s, -R, -R * 0.5) * (1 - smoothstep(s, A + R * 0.3, up))
        : (1 - smoothstep(s, R * 0.5, R)) * smoothstep(s, -down, -A - R * 0.3)
      return falloff(r, hardness) * near
    }
    // How deep a point is below the side being dug, straight along the way it faces.
    function depthOf(i, j, k, t) {
      const [ux, uy, uz] = p.n.map((v, m) => lerp(v, q.n[m], t))
      for (let far = 0.4; far < strength + 1; far += 0.4) {
        const [a, c, b] = [i + (ux * far) / hx, k + (uy * far) / RISE, j + (uz * far) / hz].map(
          Math.round,
        )
        if (a < 0 || b < 0 || c < 0 || a >= nx || b >= nz || c >= ny) break
        if (field[c * layer + b * nx + a] >= 0) return far
      }
      return 1e3
    }
    function facing(n, i, j, k, t) {
      const slope = (step, at, count, h) => {
        const [lo, hi] = [at ? n - step : n, at < count - 1 ? n + step : n]
        return (signed(hi) - signed(lo)) / (h * ((hi - lo) / step))
      }
      const g = [slope(1, i, nx, hx), slope(layer, k, ny, RISE), slope(nx, j, nz, hz)],
        dot = g.reduce((sum, v, m) => sum + v * lerp(p.n[m], q.n[m], t), 0)
      return smoothstep(dot, -0.1, 0.4)
    }
    active.x0 = min(active.x0, a0)
    active.x1 = max(active.x1, a1)
    active.z0 = min(active.z0, b0)
    active.z1 = max(active.z1, b1)
    return { a0, a1, b0, b1 }
  }
  function write(col) {
    const {
        op: { mode, strength },
      } = active,
      grow = mode === 'Grow'
    col.t0 = col.b0
    col.t1 = col.b1
    for (let m = 0; m < col.v.length; m++) {
      const w = col.w[m]
      if (!w) {
        if (col.wasShare[m]) continue
      } else {
        const was = col.was[m],
          r = max(col.r[m], 1e-4),
          moved = grow
            ? (was < 0 ? -r : r) - strength * w
            : was >= 0
              ? r + strength * w
              : max(-r, strength * w - max(col.d[m], 1e-4))
        // At the stroke's edge the numbers run on into the ones around it.
        col.v[m] = moved * lerp(max(abs(was), 1e-4) / r, 1, smoothstep(w, 0, 0.35))
        col.share[m] = max(col.wasShare[m], w)
        col.soil[m] = grow ? col.wasSoil[m] * (1 - w) : max(col.wasSoil[m], strength * w)
        col.t0 = min(col.t0, col.lo + m)
        col.t1 = max(col.t1, col.lo + m)
      }
    }
  }
  function finish() {
    if (!active) return
    for (const col of active.cols)
      col.was = col.wasShare = col.wasSoil = col.w = col.d = col.r = col.b0 = col.b1 = undefined
    active = null
  }
  // Put everything back to how it was before the stroke.
  function undo() {
    for (const col of active.cols) {
      col.v = col.was
      col.share = col.wasShare
      col.soil = col.wasSoil
      col.t0 = col.b0
      col.t1 = col.b1
    }
    finish()
  }
  function apply(op) {
    start(op)
    let box = null
    for (const p of op.path) {
      const next = to(p)
      if (!next) continue
      box = box
        ? {
            a0: min(box.a0, next.a0),
            a1: max(box.a1, next.a1),
            b0: min(box.b0, next.b0),
            b1: max(box.b1, next.b1),
          }
        : next
    }
    return box
  }
  // A hole with exact edges, under a stroke that came later.
  function bake(op) {
    const { reach } = tipOf(op)
    for (const col of cols.values()) {
      if (!col.v || abs(col.x - op.x) > reach || abs(col.z - op.z) > reach) continue
      for (let m = 0; m < col.v.length; m++) col.v[m] = past(col, (col.lo + m) * RISE, col.v[m], op)
    }
    baked.push(op)
  }

  // ---- Reading it back
  const spot = (x, z) => {
    const a = min(wide() - 2, max(0, colOf(x))),
      b = min(deep() - 2, max(0, rowOf(z))),
      [i, j] = [floor(a), floor(b)],
      [u, w] = [a - i, b - j]
    return u + w <= 1
      ? [
          [i, j, 1 - u - w],
          [i + 1, j, u],
          [i, j + 1, w],
        ]
      : [
          [i + 1, j + 1, u + w - 1],
          [i, j + 1, 1 - u],
          [i + 1, j, 1 - w],
        ]
  }
  // The solid stretches of one column where strokes have been, bottom to top. `around` is
  // what is solid above and below them.
  function spans(x, z, around, before) {
    if (!cols.size) return null
    let lo = Infinity,
      hi = -Infinity
    const near = spot(x, z)
    for (const [a, b] of near) {
      const col = cols.get(b * 8192 + a)
      if (!col) continue
      lo = min(lo, (before ? col.b0 : undefined) ?? col.t0)
      hi = max(hi, (before ? col.b1 : undefined) ?? col.t1)
    }
    if (hi < lo) return null
    lo--
    hi++
    const parts = near.map(([a, b, w]) => [column(a, b), w]),
      read = (n) => parts.reduce((sum, [col, w]) => sum + (w ? w * value(col, n, before) : 0), 0),
      [bottom, top] = [lo * RISE, hi * RISE],
      list = []
    for (const [a, b] of around) {
      if (a < bottom) list.push([a, min(b, bottom)])
      if (b > top) list.push([max(a, top), b])
    }
    let last = read(lo),
      from = last < 0 ? bottom : null
    for (let n = lo + 1; n <= hi; n++) {
      const v = read(n)
      if (v < 0 !== last < 0) {
        const y = (n - 1 + last / (last - v)) * RISE
        if (v < 0) from = y
        else {
          list.push([from, y])
          from = null
        }
      }
      last = v
    }
    if (from !== null) list.push([from, top])
    list.sort((p, q) => p[0] - q[0])
    const merged = []
    for (const [a, b] of list) {
      const end = merged.at(-1)
      if (end && end[1] >= a - 1e-6) end[1] = max(end[1], b)
      else merged.push([a, b])
    }
    return merged
  }
  // The levels strokes have reached in one block of columns, or nothing.
  function levels(a, b) {
    let lo = Infinity,
      hi = -Infinity
    for (const key of [
      b * 8192 + a,
      b * 8192 + a + 1,
      (b + 1) * 8192 + a,
      (b + 1) * 8192 + a + 1,
    ]) {
      const col = cols.get(key)
      if (!col) continue
      lo = min(lo, col.t0)
      hi = max(hi, col.t1)
    }
    return hi < lo ? null : [lo - 1, hi]
  }
  const corners = (a, b) => [column(a, b), column(a + 1, b), column(a, b + 1), column(a + 1, b + 1)]
  // Whether a block is drawn from these numbers.
  const drawn = (a, b, n) =>
    [0, 1, 2, 3].some((c) => {
      const col = cols.get((b + (c >> 1)) * 8192 + a + (c & 1))
      return !!col && (reached(col, n) > 0 || reached(col, n + 1) > 0)
    })
  // The way the surface faces at a corner, leaving out how the numbers are scaled.
  function normal(col, n, into) {
    const { a, b } = col,
      at = (i, j, k) =>
        value(column(min(wide() - 1, max(0, a + i)), min(deep() - 1, max(0, b + j))), n + k)
    const [hx, hz] = [
      place(grid.xGrid, min(wide() - 1, a + 1)) - place(grid.xGrid, max(0, a - 1)),
      place(grid.zGrid, min(deep() - 1, b + 1)) - place(grid.zGrid, max(0, b - 1)),
    ]
    return into
      .set(
        (at(1, 0, 0) - at(-1, 0, 0)) / hx,
        (at(0, 0, 1) - at(0, 0, -1)) / (2 * RISE),
        (at(0, 1, 0) - at(0, -1, 0)) / hz,
      )
      .normalize()
  }
  // How far digging has taken the surface past a point. Land shapes are cut away there.
  function dug(x, y, z) {
    const n = y / RISE,
      k = floor(n)
    let sum = 0
    for (const [a, b, w] of spot(x, z)) {
      const col = cols.get(b * 8192 + a)
      if (!col?.soil || !w) continue
      const m = k - col.lo,
        at = (i) => (i >= 0 && i < col.soil.length ? col.soil[i] : 0)
      sum += w * lerp(at(m), at(m + 1), n - k)
    }
    return sum
  }
  // The land shape a point on the surface belongs to, or nothing for the ground.
  function under(x, y, z) {
    const [[a, b] = []] = [...spot(x, z)].sort((p, q) => q[2] - p[2]),
      col = cols.get(b * 8192 + a)
    return col && owner(col, y)
  }
  return {
    under,
    start,
    to,
    finish,
    undo,
    apply,
    bake,
    spans,
    levels,
    corners,
    drawn,
    value,
    reached,
    normal,
    owner,
    dug,
    soil: (col, n) => col.soil?.[n - col.lo] ?? 0,
    clear() {
      cols = new Map()
      baked = []
      active = null
    },
    // The same stroke, further.
    again() {
      const { op } = active
      undo()
      return apply(op)
    },
    baked: (op) => baked.includes(op),
    get size() {
      return cols.size
    },
    get active() {
      return active?.op
    },
  }
}
