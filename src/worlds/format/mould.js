import * as T from 'three'
import { edgeOf, tipOf } from './brush.js'

// Digging and growing. Every point of a stroke has a direction, and the stroke pushes the
// land straight along it: in for digging, out for growing. Digging usually goes the way you
// were looking and growing the way the land faces, so both work on floors, walls and the
// underside of a ledge.
//
// The land around the strokes is kept as numbers on a fine grid: below zero is solid, above
// is air, and the surface is where they cross. Everywhere else the ground and the land shapes
// are used as they are. Numbers no stroke has reached match them exactly, so the two meet.
export const SPLIT = 3
export const RISE = 0.75
const { abs, ceil, floor, max, min, sqrt } = Math
const { lerp, smoothstep } = T.MathUtils

export const strokeLimits = { radius: [1, 16], strength: [0.25, 40], points: 2000 }
export const isStroke = (op) => !!op.path

// How far from a surface the numbers have to be exact. Further out they only say which side.
const exactly = (rise) => 3 * rise
// How many levels are sure to be on the same side as one this far from the surface.
export const clear = (v, rise) => floor((abs(v) - exactly(rise)) / (rise * 1.3))
// How far along its direction a stroke follows a surface that slopes away from it.
const slant = (radius) => radius * 2.5
// Two ways across a direction, which follow the world where they can.
export function acrossOf(nx, ny, nz) {
  const tilt = Math.hypot(nx, ny),
    ux = tilt > 1e-3 ? ny / tilt : 1,
    uy = tilt > 1e-3 ? -nx / tilt : 0
  return [ux, uy, uy * nz, -ux * nz, ux * ny - uy * nx]
}
// Everything a stroke can reach, as a box.
export function strokeBox({ path, radius, strength, ...op }) {
  const wide = tipOf({ radius, ...op }).reach * edgeOf({ radius, ...op }).reach,
    far = slant(radius) + strength,
    box = new T.Box3(),
    at = new T.Vector3()
  for (const [x, y, z, a, b, c] of path)
    for (const t of [-far, far]) box.expandByPoint(at.set(x + a * t, y + b * t, z + c * t))
  return box.expandByScalar(wide)
}

// Columns by their place on the grid, in patches of 32 by 32. That is quicker to look up than
// one long list, and a whole patch can be let go of at once.
function createColumns() {
  let patches = new Array(65536),
    used = new Set(),
    size = 0
  const slot = (a, b) => ((b & 31) << 5) | (a & 31)
  const columns = {
    get: (a, b) => patches[((b >> 5) << 8) | (a >> 5)]?.[slot(a, b)],
    set(a, b, col) {
      const n = ((b >> 5) << 8) | (a >> 5)
      let patch = patches[n]
      if (!patch) {
        patch = patches[n] = new Array(1024).fill(undefined)
        used.add(n)
      }
      if (!patch[slot(a, b)]) size++
      patch[slot(a, b)] = col
    },
    *values() {
      for (const n of used) for (const col of patches[n]) if (col) yield col
    },
    // Let go of every column that `inside` picks, in each patch that `touches` does.
    drop(touches, inside) {
      for (const n of used) {
        const a = (n & 255) << 5,
          b = (n >> 8) << 5
        if (!touches(a, b, a + 31, b + 31)) continue
        const patch = patches[n]
        let left = 0
        for (let i = 0; i < 1024; i++) {
          if (!patch[i]) continue
          if (inside(patch[i])) {
            patch[i] = undefined
            size--
          } else left++
        }
        if (left) continue
        patches[n] = undefined
        used.delete(n)
      }
    },
    clear() {
      if (!size) return
      patches = new Array(65536)
      used = new Set()
      size = 0
    },
    get size() {
      return size
    },
  }
  return columns
}

export function createMould(surface, terrain, pieces, split = SPLIT, rise = RISE) {
  const { grid, heights, axisIndex } = surface
  const exact = exactly(rise)
  let cols = createColumns(),
    // Columns that are only the land as it was. They are quick to work out again, so only the
    // latest are kept.
    idle = createColumns(),
    // Holes with exact edges that later strokes went over. They are part of the numbers.
    baked = [],
    active = null
  const wide = () => ceil((grid.stride - 1) * split) + 1,
    deep = () => ceil((grid.zGrid.length - 1) * split) + 1,
    place = (axis, n) => {
      const i = min(axis.length - 2, floor(n / split))
      return lerp(axis[i], axis[i + 1], n / split - i)
    },
    colOf = (x) => axisIndex(x, -164, 76) * split,
    rowOf = (z) => axisIndex(z, -320, -92) * split

  // ---- The land before any strokes
  function groundAt(a, b) {
    const s = grid.stride,
      i = min(s - 2, floor(a / split)),
      j = min(grid.zGrid.length - 2, floor(b / split)),
      u = a / split - i,
      w = b / split - j,
      k = j * s + i
    return u + w <= 1
      ? heights[k] * (1 - u - w) + heights[k + 1] * u + heights[k + s] * w
      : heights[k + s + 1] * (u + w - 1) + heights[k + s] * (1 - u) + heights[k + 1] * (1 - w)
  }
  // `laying` stops at one the land pieces leave as it is, which is most of those near them.
  function column(a, b, laying) {
    let col = cols.get(a, b) ?? idle.get(a, b)
    if (col) return col
    const x = place(grid.xGrid, a),
      z = place(grid.zGrid, b),
      here = pieces?.near(x, z)
    if (laying && !here) return null
    const ground = groundAt(a, b),
      top = terrain.height(x, z, ground),
      made = here && pieces.column(here, x, z, top)
    if (laying && !made.range) return null
    let shapes = none
    for (const p of terrain.near(x, z)) {
      if (!p.floating && !p.arch) continue
      if (shapes === none) shapes = []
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
    // Filled in later, and here from the start so that every column is laid out the same.
    col.shaped = false
    col.here = col.mud = col.share = col.soil = null
    if (made?.range) stand(col, made)
    if (col.v) cols.set(a, b, col)
    else {
      if (idle.size > 20000) idle.clear()
      idle.set(a, b, col)
    }
    return col
  }
  const none = []
  // What the land pieces make of a column. It is large, so it is let go of once the land
  // there has been drawn.
  const standing = (col) =>
    (col.here ??= pieces.column(pieces.near(col.x, col.z), col.x, col.z, col.top))
  // How deep inside a hollow a level is.
  const muddy = (col, n) =>
    col.mud && n >= col.mud.from ? (col.mud.deep[n - col.mud.from] ?? 0) : 0
  // Work the land pieces into a column. They go under everything done with a brush.
  let room = new Float32Array(1024),
    murk = new Float32Array(1024)
  // There are hundreds of thousands of columns, so their numbers share long lists instead of
  // having one each.
  let store = new Float32Array(0),
    used = 0
  function pack(from, to) {
    const size = to - from
    if (used + size > store.length) {
      store = new Float32Array(max(size, 32768))
      used = 0
    }
    const v = store.subarray(used, (used += size))
    for (let n = 0; n < size; n++) v[n] = room[from + n]
    return v
  }
  function stand(col, made) {
    const { top } = col,
      [low, high] = made.range,
      from = floor(low / rise) - 1,
      to = ceil(high / rise) + 1
    if (to < from) return
    if (room.length <= to - from) {
      room = new Float32Array((to - from) * 2)
      murk = new Float32Array((to - from) * 2)
    }
    const bare = !col.shapes.length && !baked.length
    let first = Infinity,
      last = -Infinity,
      wet = Infinity,
      end = -Infinity
    for (let n = from; n <= to; n++) {
      const land = bare ? n * rise - top : plain(col, n * rise),
        v = pieces.measure(made, n * rise, land)
      room[n - from] = v
      if (abs(v) < exact ? abs(v - land) > 1e-3 : v < 0 !== land < 0) {
        first = min(first, n)
        last = n
      }
      murk[n - from] = pieces.made.deep
      if (pieces.made.deep > 0) {
        wet = min(wet, n)
        end = n
      }
      // No surface can be nearer than this says, so go straight past what is all one side.
      for (let skip = clear(v, rise); skip > 0 && n < to; skip--) {
        room[++n - from] = v
        murk[n - from] = 0
        if (v < 0 !== (bare ? n * rise - top : plain(col, n * rise)) < 0) {
          first = min(first, n)
          last = n
        }
      }
    }
    if (last < first) return
    col.lo = max(from, first - 3)
    col.v = pack(col.lo - from, min(to, last + 3) - from + 1)
    col.shaped = true
    col.here = made
    if (end >= wet) col.mud = { from: wet, deep: murk.slice(wet - from, end - from + 1) }
    col.t0 = first
    col.t1 = last
  }
  // Work out every column a land piece reaches, everywhere or inside a box. Gives the parts
  // of the grid they cover.
  function lay(region) {
    // Pieces overlap, and most of the room round one is empty, so note where has been done.
    const across = wide(),
      done = new Uint8Array(across * deep())
    return pieces.list.flatMap(({ box }) => {
      if (region && !region.intersectsBox(box)) return []
      const { min: from, max: to } = region ? box.clone().intersect(region) : box,
        part = {
          a0: max(0, floor(colOf(from.x))),
          a1: min(wide() - 1, ceil(colOf(to.x))),
          b0: max(0, floor(rowOf(from.z))),
          b1: min(deep() - 1, ceil(rowOf(to.z))),
        }
      for (let b = part.b0; b <= part.b1; b++)
        for (let a = part.a0; a <= part.a1; a++) {
          if (done[b * across + a]) continue
          done[b * across + a] = 1
          column(a, b, true)
        }
      return [part]
    })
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
  function owner(col, y, any) {
    if (col.shaped) {
      const piece = pieces.owner(standing(col), y, plain(col, y), any)
      if (piece) return piece
    }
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
  // A column keeps them between two levels: `v` itself, how much of a stroke has reached it
  // and how much has been dug there. While a stroke is on it, also how it was before and the
  // most the stroke has moved each one.
  const kept = { v: 0, share: 0, soil: 0, was: 0, wasSoil: 0, best: -1e9 }
  function hold(col, from, to) {
    const { v, lo: old } = col
    if (v && from >= old && to < old + v.length) return
    const lo = v ? min(old, from - 4) : from,
      hi = v ? max(old + v.length - 1, to + 4) : to,
      size = hi - lo + 1
    if (!v) {
      col.v = new Float32Array(size)
      for (let n = 0; n < size; n++) col.v[n] = plain(col, (lo + n) * rise)
      col.lo = lo
      return
    }
    for (const name in kept) {
      if (!col[name]) continue
      const next = new Float32Array(size)
      if (kept[name]) next.fill(kept[name])
      if (name === 'v' || name === 'was')
        for (let n = lo; n <= hi; n++)
          if (n < old || n >= old + v.length) next[n - lo] = plain(col, n * rise)
      next.set(col[name], old - lo)
      col[name] = next
    }
    col.lo = lo
  }
  function value(col, n, before) {
    const list = (before && col.was) || col.v,
      k = n - col.lo
    return list && k >= 0 && k < list.length ? list[k] : plain(col, n * rise)
  }
  // The numbers of one column at `tall` levels from `bottom` up.
  function fill(col, bottom, tall, into, at) {
    const { v, lo, top } = col,
      bare = !col.shapes.length && !baked.length,
      size = v ? v.length : 0
    for (let n = bottom, end = bottom + tall; n < end; n++, at++) {
      const k = n - lo
      into[at] = k >= 0 && k < size ? v[k] : bare ? n * rise - top : plain(col, n * rise)
    }
  }
  const reached = (col, n) => {
    const k = n - col.lo
    if (k < 0 || !col.v || k >= col.v.length) return 0
    const most = col.share ? col.share[k] : 0
    // Land pieces fade in from the ground they join.
    if (!col.shaped || most >= 1 || n < col.t0 || n > col.t1) return most
    const off = abs(col.v[k] - plain(col, n * rise))
    return off > 1e-3 ? max(most, min(1, off / 1.5)) : most
  }

  // ---- Strokes
  function start(op) {
    active = { op, cols: new Set(), last: null, faces: [], part: 0 }
  }
  function keep(col) {
    if (!cols.get(col.a, col.b)) cols.set(col.a, col.b, col)
  }
  function join(col) {
    if (col.was) return
    col.share ??= new Float32Array(col.v.length)
    active.cols.add(col)
    col.was = col.v.slice()
    col.best = new Float32Array(col.v.length).fill(-1e9)
    if (col.soil) col.wasSoil = col.soil.slice()
    else if (active.op.mode === 'Dig') col.soil = new Float32Array(col.v.length)
    col.b0 = col.t0
    col.b1 = col.t1
  }
  // Take the stroke on to a new point: where it is, and the way out of the land there.
  function to(point) {
    const { op } = active,
      last = active.last ?? point,
      { radius: R, strength: A } = op,
      dig = op.mode === 'Dig',
      side = dig ? 1 : -1,
      { reach, at } = tipOf(op),
      { reach: loose, rough } = edgeOf(op),
      [ox, oy, oz] = op.path[0],
      // An edge thinner than the grid would come out as steps.
      hard = max(0, min(op.hardness ?? 0, 1 - 1.3 / R)),
      ease = 1 / (1 - hard),
      deepest = slant(R)
    active.last = point
    let [nx, ny, nz] = [3, 4, 5].map((i) => last[i] + point[i])
    const size = Math.hypot(nx, ny, nz)
    if (size < 1e-6) [nx, ny, nz] = point.slice(3)
    else [nx, ny, nz] = [nx / size, ny / size, nz / size]
    const [ux, uy, vx, vy, vz] = acrossOf(nx, ny, nz),
      [px, py, pz] = last,
      [dx, dy, dz] = [point[0] - px, point[1] - py, point[2] - pz],
      qu = dx * ux + dy * uy,
      qv = dx * vx + dy * vy + dz * vz,
      qs = dx * nx + dy * ny + dz * nz,
      long = qu * qu + qv * qv
    // How far from the stroke's line a spot is, where 1 is the brush's edge.
    const across = (u, v) => {
      const t = long ? min(1, max(0, (u * qu + v * qv) / long)) : 0
      return at(u - t * qu, v - t * qv)
    }

    // ---- The surface as seen along the stroke
    // Spread out from the stroke's line over a flat grid that faces it, and follow the
    // surface up and down from each spot to the next. That keeps to the side being worked
    // on, whatever is above or behind it.
    // This part of the stroke may have been followed before, as when it only goes deeper.
    const known = active.faces[active.part],
      step = max(0.5, R / 18),
      margin = reach * loose + step * 2,
      u0 = min(0, qu) - margin,
      v0 = min(0, qv) - margin,
      nu = ceil((max(0, qu) + margin - u0) / step) + 1,
      nv = ceil((max(0, qv) + margin - v0) / step) + 1,
      u1 = u0 + nu * step,
      v1 = v0 + nv * step,
      face = known?.face ?? new Float32Array(nu * nv).fill(NaN),
      // Above zero where the stroke has land to work on. Below zero past the lip of a cliff
      // when growing, and inside a wall beside the brush when digging.
      free = known?.free ?? new Float32Array(nu * nv),
      queue = known ? null : new Int32Array(nu * nv)
    let count = 0,
      low = 0,
      high = 0
    const read = (u, v, s) =>
      sample(px + u * ux + v * vx + s * nx, py + u * uy + v * vy + s * ny, pz + v * vz + s * nz)
    function look(i, j, from) {
      const n = j * nu + i,
        u = u0 + i * step,
        v = v0 + j * step
      if (face[n] === face[n] || across(u, v) > loose + (step * 2) / R) return
      let s = from,
        was = read(u, v, s)
      const way = was < 0 ? 0.5 : -0.5
      for (let k = 0; k < 9; k++) {
        const next = read(u, v, s + way)
        if (next < 0 === was < 0) {
          was = next
          s += way
          continue
        }
        // Between the two, then once more for a surface that isn't flat.
        let t = was / (was - next)
        const middle = read(u, v, s + way * t)
        if (middle < 0 === was < 0) t += (1 - t) * (middle / (middle - next))
        else t *= was / (was - middle)
        from = s + way * t
        break
      }
      face[n] = max(-deepest, min(deepest, from))
      free[n] = side * read(u, v, face[n] + side) * 6
      if (free[n] > 0) {
        low = min(low, face[n])
        high = max(high, face[n])
      }
      queue[count++] = n
    }
    const spot = (u, v, s) => look(Math.round((u - u0) / step), Math.round((v - v0) / step), s)
    if (known) ({ low, high } = known)
    else {
      spot(0, 0, 0)
      spot(qu, qv, qs)
    }
    for (let n = 0; n < count; n++) {
      const k = queue[n],
        i = k % nu,
        j = (k - i) / nu
      if (i) look(i - 1, j, face[k])
      if (i < nu - 1) look(i + 1, j, face[k])
      if (j) look(i, j - 1, face[k])
      if (j < nv - 1) look(i, j + 1, face[k])
    }

    active.faces[active.part++] = { face, free, low, high }

    // ---- Every number the stroke moves
    const spare = 2.2,
      s0 = low - spare - (dig ? A : 0),
      s1 = high + spare + (dig ? 0 : A),
      span = (a, b, c) => [
        min(a * u0, a * u1) + min(b * v0, b * v1) + min(c * s0, c * s1),
        max(a * u0, a * u1) + max(b * v0, b * v1) + max(c * s0, c * s1),
      ],
      xs = span(ux, vx, nx),
      zs = span(0, vz, nz),
      a0 = max(0, floor(colOf(px + xs[0]))),
      a1 = min(wide() - 1, ceil(colOf(px + xs[1]))),
      b0 = max(0, floor(rowOf(pz + zs[0]))),
      b1 = min(deep() - 1, ceil(rowOf(pz + zs[1])))
    for (let b = b0; b <= b1; b++) {
      const z = place(grid.zGrid, b) - pz
      for (let a = a0; a <= a1; a++) {
        const x = place(grid.xGrid, a) - px,
          cu = x * ux,
          cv = x * vx + z * vz,
          cs = x * nx + z * nz
        // The part of this column that can be inside the brush.
        let y0 = -1e4,
          y1 = 1e4
        const within = (c, d, lo, hi) => {
          if (abs(d) < 1e-6) {
            if (c < lo || c > hi) y1 = -1e5
            return
          }
          const e = (lo - c) / d,
            f = (hi - c) / d
          y0 = max(y0, min(e, f))
          y1 = min(y1, max(e, f))
        }
        within(cu, uy, u0, u1)
        within(cv, vy, v0, v1)
        within(cs, ny, s0, s1)
        const n0 = ceil((py + y0) / rise),
          n1 = floor((py + y1) / rise)
        if (n1 < n0) continue
        let col = null
        for (let n = n0; n <= n1; n++) {
          const y = n * rise - py,
            u = cu + y * uy,
            v = cv + y * vy,
            s = cs + y * ny
          let r = across(u, v)
          if (r >= loose) continue
          const bump = rough ? rough(x + px - ox, y + py - oy, z + pz - oz) : 0
          r += bump
          if (r >= 1) continue
          // The surface here, from the four spots around it.
          const fu = (u - u0) / step,
            fv = (v - v0) / step,
            i = min(nu - 2, floor(fu)),
            j = min(nv - 2, floor(fv)),
            k = j * nu + i,
            tu = fu - i,
            tv = fv - j,
            top =
              (face[k] * (1 - tu) + face[k + 1] * tu) * (1 - tv) +
              (face[k + nu] * (1 - tu) + face[k + nu + 1] * tu) * tv
          if (top !== top) continue
          const edge = max(0, (r - hard) * ease),
            // Fade out where the surface runs away along the stroke.
            fade = 1 - smoothstep(abs(top), deepest * 0.7, deepest),
            w = (1 - edge * edge * (3 - 2 * edge)) * fade,
            far = (A - A * 0.5 * bump) * w,
            past = (top - s) * side
          if (w <= 0 || past < -spare || past > far + spare) continue
          if (!col) {
            col = column(a, b)
            hold(col, n0, n1)
            keep(col)
            join(col)
          }
          const m = n - col.lo,
            was = side * col.was[m],
            done = was >= 0
          // Land above a dig, or a gap under what is grown, is not in its way.
          if (!done && past < -1.5) continue
          // How far this is from the new surface, whether that is its floor or its wall.
          const lean = (6 * edge * (1 - edge) * ease * A) / R,
            room =
              (free[k] * (1 - tu) + free[k + 1] * tu) * (1 - tv) +
              (free[k + nu] * (1 - tu) + free[k + nu + 1] * tu) * tv
          let move = min((far - past) / sqrt(1 + lean * lean), room)
          if (done && move <= 0) continue
          // At the stroke's edge the numbers run on into the ones around it.
          if (w < 0.35) {
            const scale = min(20, max(0.05, abs(was) / max(abs(past), 0.02)))
            move *= lerp(scale, 1, smoothstep(w, 0, 0.35))
          }
          if (done && past >= 0) move = max(move, was)
          if (move > col.best[m]) {
            col.best[m] = move
            col.v[m] = side * move
          }
          if (w > col.share[m]) col.share[m] = w
          if (dig) col.soil[m] = max(col.soil[m], A * w)
          else if (col.wasSoil) col.soil[m] = min(col.soil[m], col.wasSoil[m] * (1 - w))
          if (n < col.t0) col.t0 = n
          if (n > col.t1) col.t1 = n
        }
      }
    }
    return { a0, a1, b0, b1 }
  }
  // The numbers between the points of the grid, as they were before this stroke.
  function level(col, n, t) {
    const list = col.was ?? col.v,
      k = list ? n - col.lo : -1
    if (k >= 0 && k < list.length - 1) return list[k] * (1 - t) + list[k + 1] * t
    return value(col, n, true) * (1 - t) + value(col, n + 1, true) * t
  }
  function sample(x, y, z) {
    const fa = max(0, min(wide() - 1.001, colOf(x))),
      fb = max(0, min(deep() - 1.001, rowOf(z))),
      a = floor(fa),
      b = floor(fb),
      n = floor(y / rise),
      u = fa - a,
      w = fb - b,
      t = y / rise - n
    return (
      (level(column(a, b), n, t) * (1 - u) + level(column(a + 1, b), n, t) * u) * (1 - w) +
      (level(column(a, b + 1), n, t) * (1 - u) + level(column(a + 1, b + 1), n, t) * u) * w
    )
  }
  function finish() {
    if (!active) return
    for (const col of active.cols) col.was = col.wasSoil = col.best = col.b0 = col.b1 = undefined
    active = null
    idle.clear()
  }
  function apply(op) {
    start(op)
    return follow()
  }
  // The whole path so far, from its start.
  function follow() {
    let box = null
    for (const p of active.op.path) {
      const next = to(p)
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
      for (let m = 0; m < col.v.length; m++) col.v[m] = past(col, (col.lo + m) * rise, col.v[m], op)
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
      const col = cols.get(a, b)
      if (!col) continue
      lo = min(lo, (before ? col.b0 : undefined) ?? col.t0)
      hi = max(hi, (before ? col.b1 : undefined) ?? col.t1)
    }
    if (hi < lo) return null
    lo--
    hi++
    const parts = near.map(([a, b, w]) => [column(a, b), w]),
      read = (n) => {
        let sum = 0
        for (const [col, w] of parts) if (w) sum += w * value(col, n, before)
        return sum
      },
      [bottom, top] = [lo * rise, hi * rise],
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
        const y = (n - 1 + last / (last - v)) * rise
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
    for (let n = 0; n < 4; n++) {
      const col = cols.get(a + (n & 1), b + (n >> 1))
      if (!col) continue
      lo = min(lo, col.t0)
      hi = max(hi, col.t1)
    }
    return hi < lo ? null : [lo - 1, hi]
  }
  // One column, or the last one before the edge of the world.
  const columnAt = (a, b) => column(min(wide() - 1, max(0, a)), min(deep() - 1, max(0, b)))
  // Whether a block is drawn from these numbers.
  function drawn(a, b, n) {
    for (let c = 0; c < 4; c++) {
      const col = cols.get(a + (c & 1), b + (c >> 1))
      if (col && (reached(col, n) > 0 || reached(col, n + 1) > 0)) return true
    }
    return false
  }
  // How far digging has taken the surface past a point. Land shapes are cut away there.
  function dug(x, y, z) {
    const n = y / rise,
      k = floor(n)
    let sum = 0
    for (const [a, b, w] of spot(x, z)) {
      const col = cols.get(a, b)
      if (!col?.soil || !w) continue
      const m = k - col.lo,
        at = (i) => (i >= 0 && i < col.soil.length ? col.soil[i] : 0)
      sum += w * lerp(at(m), at(m + 1), n - k)
    }
    return sum
  }
  // Whether strokes have worked on anything inside a box.
  function reaches(x0, y0, z0, x1, y1, z1) {
    const [a1, b1] = [ceil(colOf(x1)), ceil(rowOf(z1))],
      [lo, hi] = [floor(y0 / rise), ceil(y1 / rise)]
    for (let b = floor(rowOf(z0)); b <= b1; b++)
      for (let a = floor(colOf(x0)); a <= a1; a++) {
        const col = cols.get(a, b)
        if (col && col.t0 <= hi && col.t1 >= lo) return true
      }
    return false
  }
  // The land shape a point on the surface belongs to, or nothing for the ground.
  function under(x, y, z) {
    const [[a, b] = []] = [...spot(x, z)].sort((p, q) => q[2] - p[2]),
      col = cols.get(a, b)
    return col && owner(col, y, true)
  }
  return {
    split,
    rise,
    under,
    start,
    to,
    finish,
    apply,
    lay,
    bake,
    spans,
    levels,
    columnAt,
    drawn,
    value,
    fill,
    reached,
    owner,
    dug,
    reaches,
    // Drop everything inside a box, as the land there has changed.
    forget({ min: from, max: to }) {
      const { xGrid: X, zGrid: Z } = grid
      cols.drop(
        (a0, b0, a1, b1) =>
          place(X, a0) <= to.x &&
          place(X, min(a1, wide() - 1)) >= from.x &&
          place(Z, b0) <= to.z &&
          place(Z, min(b1, deep() - 1)) >= from.z,
        ({ x, z }) => x >= from.x && x <= to.x && z >= from.z && z <= to.z,
      )
      idle.clear()
      baked = baked.filter(({ x, z }) => x < from.x || x > to.x || z < from.z || z > to.z)
    },
    stony: (col, n) =>
      col.shaped ? pieces.stony(standing(col), n * rise, col.ground, muddy(col, n) > 0) : 0,
    fade: (col, n) => (col.shaped ? pieces.fade(standing(col), n * rise, col.top) : 1),
    // The land in these squares has been drawn, so let go of what only drawing it takes.
    rest([i0, j0, i1, j1]) {
      for (let b = j0 * split; b < j1 * split; b++)
        for (let a = i0 * split; a < i1 * split; a++) {
          const col = cols.get(a, b)
          if (col) col.here = null
        }
    },
    // Whether a point is on the inside of a hollow, where nothing grows.
    hollowed(x, y, z) {
      const [[a, b] = []] = [...spot(x, z)].sort((p, q) => q[2] - p[2]),
        col = cols.get(a, b),
        n = Math.round(y / rise)
      return !!col?.mud && [n - 1, n, n + 1].some((n) => muddy(col, n) > 0.5)
    },
    soil: (col, n) => max(col.soil?.[n - col.lo] ?? 0, muddy(col, n)),
    clear() {
      // A playtest may have been given the old ones.
      cols = createColumns()
      idle.clear()
      baked = []
      active = null
    },
    // The same stroke, further.
    again() {
      for (const col of active.cols) col.best.fill(-1e9)
      active.last = null
      active.part = 0
      return follow()
    },
    // Everything worked out so far, for another of these to carry on from. `same` finds its own
    // copy of a hole.
    take: () => ({ cols, baked }),
    give(from, same) {
      cols = from.cols
      idle.clear()
      baked = from.baked.map(same)
      active = null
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
