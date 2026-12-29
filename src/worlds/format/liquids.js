import { outOf } from './land-pieces.js'
import { gaps } from './volume.js'

// A body of liquid is the open space connected to its source below one level.
// Every column therefore holds at most one body with a single surface.
export function liquidSolver(surface, volume) {
  let cuts = new Map(),
    isCut = new Uint8Array(0)
  // Shared between floods. Each vertex is pushed at most once per open gap.
  let stack = new Int32Array(0)
  // The two world grids share one buffer, so its full length can be stale.
  const size = () => surface.grid.stride * surface.grid.zGrid.length
  const openings = (k) => (isCut[k] ? cuts.get(k) : undefined)
  // Whether a square has more to it than one height. `aloft` is for land in the air.
  let high = new Set()
  const layered = (cell) => !!surface.grid.cutMask?.has(cell) || high.has(cell)
  function refresh(pools) {
    cuts = volume.openings()
    high = new Set()
    const s = surface.grid.stride
    // Only a pool can be up there. The sea never is.
    for (const [n, open] of pools.length && volume.aloft ? volume.aloft() : []) {
      if (!cuts.has(n)) cuts.set(n, open)
      for (const cell of [n, n - 1, n - s, n - s - 1]) high.add(cell)
    }
    isCut = new Uint8Array(size())
    for (const k of cuts.keys()) isCut[k] = 1
  }
  function triangle(x, z) {
    const { grid, axisIndex } = surface
    const u = axisIndex(x, -164, 76),
      v = axisIndex(z, -320, -92)
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * grid.stride
    return {
      cell: k,
      corners: [k + 1, k + grid.stride, u - i + v - j <= 1 ? k : k + grid.stride + 1],
    }
  }
  // Returns null when a pool would run off the map. The sea is allowed to.
  function flood(seeds, levelAt, sea = false) {
    const { heights, grid } = surface,
      s = grid.stride,
      total = size()
    const mask = new Uint8Array(total),
      list = []
    let top = 0
    if (stack.length < total * 2 + cuts.size * 16)
      stack = new Int32Array(total * 2 + cuts.size * 16)
    const offsets = [1, -1, s, -s, 1 - s, s - 1]
    function add(k, g) {
      if (mask[k] & (1 << g)) return
      if (!mask[k]) list.push(k)
      mask[k] |= 1 << g
      stack[top++] = k
      stack[top++] = g
    }
    for (let i = 0; i < seeds.length; i += 2) add(seeds[i], seeds[i + 1])
    while (top) {
      const g = stack[--top],
        k = stack[--top],
        i = k % s
      const edge = !i || i === s - 1 || k < s || k >= total - s
      if (edge && !sea) return null
      const open = openings(k)
      const lo = open ? open[g][0] : heights[k],
        hi = open ? open[g][1] : Infinity
      for (const d of offsets) {
        const n = k + d
        if (n < 0 || n >= total || (edge && Math.abs((n % s) - i) > 1)) continue
        const next = openings(n)
        if (!next) {
          if (!mask[n] && Math.max(lo, heights[n]) < Math.min(hi, levelAt(n))) add(n, 0)
          continue
        }
        const level = levelAt(n)
        for (let h = 0; h < Math.min(8, next.length); h++)
          if (Math.max(lo, next[h][0]) < Math.min(hi, next[h][1], level)) add(n, h)
      }
    }
    return { mask, list }
  }
  function seedFor(p) {
    let best
    for (const k of triangle(p.x, p.z).corners) {
      const open = openings(k) ?? [[surface.heights[k], Infinity]]
      let g = open.findIndex(
        ([lo, hi]) => p.bed !== undefined && lo <= p.bed + 1 && hi > p.bed + 0.05,
      )
      if (g < 0) g = open.findIndex(([lo, hi]) => lo < p.y && hi >= p.y)
      if (g >= 0 && g < 8 && (!best || open[g][0] < best.lo)) best = { k, g, lo: open[g][0] }
    }
    return best
  }
  function pool(p) {
    const seed = seedFor(p)
    if (!seed || p.y <= seed.lo + 0.01) return null
    const at = (level) => flood([seed.k, seed.g], () => level)
    let level = p.y,
      region = at(level)
    if (!region) {
      // Settle at the lip rather than pouring over the rest of the map.
      let low = seed.lo,
        high = level
      for (let i = 0; i < 13; i++) {
        const mid = (low + high) / 2,
          next = at(mid)
        if (next) {
          region = next
          low = mid
        } else high = mid
      }
      if (!region || low - seed.lo < 0.04) return null
      level = low
    }
    return { ...region, level, kind: p.kind, pools: [p], spill: level < p.y - 0.01 }
  }
  function natural(seeds, levelAt) {
    const sources = []
    for (let k = 0; k < size(); k++) {
      if (!seeds[k]) continue
      const open = openings(k),
        level = levelAt(k)
      if (!open) {
        if (surface.heights[k] < level) sources.push(k, 0)
      } else {
        const g = open.findIndex(([lo, hi]) => lo < level && hi >= level)
        if (g >= 0 && g < 8) sources.push(k, g)
      }
    }
    return { ...flood(sources, levelAt, true), kind: 'Water', natural: true, pools: [] }
  }
  // Water and lava never mix. Where both reach, each spot goes to the hollow it is nearest
  // to the middle of. Other pools and the sea count as being at the rim.
  const near = ({ pools }, x, z) =>
    pools.length ? Math.min(...pools.map(({ piece }) => (piece ? outOf(piece, x, z) : 1))) : 1
  function part(body, other) {
    const { xGrid: X, zGrid: Z, stride: s } = surface.grid
    let met = false
    for (const k of body.list) {
      const both = body.mask[k] & other.mask[k]
      if (!both) continue
      const [x, z] = [X[k % s], Z[Math.floor(k / s)]],
        loser = near(body, x, z) < near(other, x, z) ? other : body
      loser.mask[k] &= ~both
      ;(loser.lost ??= new Set()).add(k)
      met = true
    }
    if (!met) return
    for (const [one, two] of [
      [body, other],
      [other, body],
    ]) {
      one.list = one.list.filter((k) => one.mask[k])
      // Above zero on its own side of the seam.
      ;(one.seams ??= []).push((x, z) => near(two, x, z) - near(one, x, z))
    }
  }
  // Higher liquid takes over whatever it reaches. Anything it meets joins it.
  function solve(pools, seeds, levelAt) {
    refresh(pools)
    const sea = natural(seeds, levelAt)
    const results = new Map(),
      bodies = []
    const candidates = pools
      .map((p) => ({ p, body: pool(p) }))
      .sort((a, b) => (b.body?.level ?? -Infinity) - (a.body?.level ?? -Infinity))
    for (const { p, body } of candidates) {
      if (!body) {
        results.set(p, { state: 'dry' })
        continue
      }
      for (const other of [...bodies, sea])
        if (other.kind !== body.kind && (p.piece || other.pools.some(({ piece }) => piece)))
          part(body, other)
      if (!body.list.length) {
        results.set(p, { state: 'dry' })
        continue
      }
      let joined, under
      for (const other of [...bodies, sea])
        for (const k of body.list) {
          if (!other.mask[k]) continue
          const level = other.natural ? levelAt(k) : other.level
          if (other.mask[k] & body.mask[k]) {
            if (level >= body.level - 0.001) joined = other
          } else under = other
          if (joined) break
        }
      if (joined) {
        joined.pools.push(p)
        results.set(p, { state: 'joined', body: joined })
      } else if (under) results.set(p, { state: 'under', body: under })
      else {
        for (const k of body.list) sea.mask[k] = 0
        bodies.push(body)
        results.set(p, { state: 'full', body })
      }
    }
    sea.list = sea.list.filter((k) => sea.mask[k])
    return { bodies, sea, results }
  }
  // `feet` picks the open gap in a dug column. Without it, use the sky side.
  function contains(body, level, x, z, feet) {
    const { cell, corners } = triangle(x, z)
    if (!corners.some((k) => body.mask[k])) return false
    if (!layered(cell)) return surface.baseHeight(x, z) < level
    const layers = volume.spans(x, z, surface.baseHeight(x, z))
    if (!layers) return surface.baseHeight(x, z) < level
    const open = gaps(layers)
    const own =
      (feet === undefined ? open.at(-1) : open.findLast(([lo]) => lo <= feet + 1.3)) ?? open[0]
    if (own[0] >= level) return false
    return corners.some((k) =>
      (openings(k) ?? [[surface.heights[k], Infinity]]).some(
        ([lo, hi], g) =>
          body.mask[k] & (1 << g) && Math.max(lo, own[0]) < Math.min(hi, own[1], level),
      ),
    )
  }
  // Uncut squares are clipped at the shore. In dug squares the ground itself
  // hides the outer edge, because a height per vertex can't describe a cave.
  function geometry(body, levelAt, cutOnly = false) {
    const { heights, grid } = surface
    const { xGrid: X, zGrid: Z, stride: s } = grid
    const squares = new Set(),
      positions = [],
      depth = []
    let volume = 0
    for (const k of body.list) for (const n of [k, k - 1, k - s, k - s - 1]) squares.add(n)
    // What is left of a triangle on this side of each seam.
    const trim = (poly) =>
      body.seams.reduce(
        (left, side) =>
          left.flatMap((a, n) => {
            const b = left[(n + 1) % left.length],
              [p, q] = [side(a[0], a[1]), side(b[0], b[1])],
              t = p / (p - q)
            return [
              ...(p >= 0 ? [a] : []),
              ...(p >= 0 !== q >= 0 ? [a.map((v, i) => v + t * (b[i] - v))] : []),
            ]
          }),
        poly,
      )
    function emit(poly, level) {
      for (let i = 2; i < poly.length; i++) {
        const a = poly[0],
          b = poly[i - 1],
          c = poly[i]
        const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
        volume += (area * (a[2] + b[2] + c[2])) / 3
        for (const [x, z, d] of [a, b, c]) {
          positions.push(x, level, z)
          depth.push(d)
        }
      }
    }
    function clip(ids, cut) {
      const source = ids.find((k) => body.mask[k])
      if (source === undefined) return
      // Up to a seam it is drawn as if it had both sides, then cut along the line between.
      const seam = !!body.lost && ids.some((k) => body.lost.has(k)),
        has = (k) => body.mask[k] || (seam && body.lost.has(k) ? 255 : 0),
        put = (poly) => emit(seam ? trim(poly) : poly, level)
      const level = levelAt(source),
        poly = []
      if (cut) {
        let any = false
        for (const k of ids) {
          const open = openings(k) ?? [[heights[k], Infinity]]
          const g = open.findIndex(([lo, hi], i) => has(k) & (1 << i) && lo < level && hi > level)
          any ||= g >= 0
          poly.push([X[k % s], Z[Math.floor(k / s)], g < 0 ? 0 : level - open[g][0]])
        }
        if (any) put(poly)
        return
      }
      for (let i = 0; i < 3; i++) {
        const a = ids[i],
          b = ids[(i + 1) % 3],
          x = X[a % s],
          z = Z[Math.floor(a / s)]
        if (has(a)) poly.push([x, z, level - heights[a]])
        if (!has(a) !== !has(b)) {
          // Under water on both sides, it ends halfway between them.
          const dry = has(a) ? b : a,
            t = heights[dry] < level ? 0.5 : (level - heights[a]) / (heights[b] - heights[a])
          poly.push([x + t * (X[b % s] - x), z + t * (Z[Math.floor(b / s)] - z), 0])
        }
      }
      put(poly)
    }
    for (const k of squares) {
      const i = k % s
      if (k < 0 || i === s - 1 || k + s + 1 >= size()) continue
      // The sea draws its own open squares, so it only needs those that are really cut.
      const cut = cutOnly ? !!grid.cutMask?.has(k) : layered(k)
      if (cutOnly && !cut) continue
      clip([k, k + s, k + 1], cut)
      clip([k + s, k + s + 1, k + 1], cut)
    }
    return { positions, depth, volume }
  }
  return { solve, contains, geometry }
}
