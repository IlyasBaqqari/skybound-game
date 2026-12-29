import { noise as slowNoise } from './noise.js'
import * as T from 'three'
import { strokeOn, tipOf } from './brush.js'
import { angles } from '../shared/pieces.js'
import { flatten, landCode, underCode, own, STEEP } from './materials.js'
import { crease } from './shading.js'
import { surfaces } from './surfaces.js'

// Land shapes. Each is a set of simple formulas rather than a sculpted mesh, so
// it stays sharp at any size and the runner collides with exactly what is drawn.
//
//   edge    how much of the shape its sides take up. 0 is a sheer drop
//   round   0 for straight sides, 1 for sides that curve in and out
//   corner  0 for a square outline, 1 for a round one
//   join    metres over which it blends into the ground. 0 is a hard line
//   merge   metres over which it blends into neighbouring shapes
//   rough   how uneven the outline is
//   float   leave it in the air instead of growing out of the ground
//
// The rest start at zero, or whatever changes nothing, so a file only lists
// what someone chose. README.md describes each one.
const base = {
  edge: 0.5,
  round: 1,
  corner: 1,
  join: 3,
  merge: 4,
  rough: 0,
  float: false,
  scale: 1,
  crag: 0,
  taper: 0,
  bend: 0,
  bulge: 0,
  ledges: 0,
  ledge: 0.8,
  leanX: 0,
  leanZ: 0,
  dome: 0,
  hills: 0,
  tiltX: 0,
  tiltZ: 0,
  cap: 0,
  capSurface: 'snow',
}
const shape = (name, size, options) => ({
  name,
  size,
  options: { ...base, surface: 'ground', sides: 'auto', ...options },
})
export const shapes = {
  hill: shape('Hill', [36, 9, 36], { edge: 1, join: 6, merge: 8 }),
  ridge: shape('Ridge', [18, 9, 64], { edge: 1, join: 5, merge: 8, rough: 0.2 }),
  plateau: shape('Plateau', [32, 6, 26], { edge: 0.06, round: 0.4, corner: 0.35 }),
  mesa: shape('Mesa', [40, 16, 34], {
    edge: 0.5,
    round: 0.2,
    corner: 0.6,
    rough: 0.45,
    ledges: 3,
    ledge: 0.85,
    surface: 'sandstone',
  }),
  ramp: shape('Ramp', [12, 6, 18], {
    edge: 0.02,
    round: 0,
    corner: 0,
    join: 0,
    merge: 0,
    landing: 0,
  }),
  steps: shape('Terraces', [34, 5.25, 34], {
    edge: 0.8,
    round: 0,
    corner: 0.5,
    join: 0,
    steps: 7,
    soft: 0,
  }),
  peak: shape('Peak', [44, 34, 44], { edge: 1, round: 0.15, rough: 0.5, surface: 'rock' }),
  spire: shape('Spire', [14, 26, 14], {
    edge: 0.9,
    round: 0,
    rough: 0.6,
    crag: 0.6,
    bulge: 0.5,
    join: 1.5,
    surface: 'basalt',
  }),
  dune: shape('Dune', [44, 7, 30], {
    edge: 1,
    round: 0.8,
    leanZ: 0.6,
    bend: 0.35,
    join: 4,
    merge: 8,
    surface: 'sand',
  }),
  boulder: shape('Boulder', [9, 6, 8], { edge: 0.8, join: 0.6, rough: 0.5, surface: 'stone' }),
  sphere: shape('Sphere', [14, 14, 14], { edge: 1, float: true, join: 0, surface: 'stone' }),
  crater: shape('Crater', [40, 5.5, 40], { edge: 0.8, hollow: 0.8, rim: 0.5, surface: 'rock' }),
  arch: shape('Arch', [22, 14, 8], {
    edge: 0.3,
    round: 0.6,
    corner: 0,
    join: 0,
    gap: 0.62,
    rise: 0.6,
    square: 0,
    surface: 'sandstone',
  }),
  island: shape('Floating island', [26, 12, 22], {
    edge: 0.15,
    rough: 0.5,
    float: true,
    join: 0,
    belly: 1,
    drip: 0.18,
  }),
}
export const limits = {
  edge: [0, 1],
  round: [0, 1],
  corner: [0, 1],
  rough: [0, 1],
  join: [0, 20],
  merge: [0, 20],
  steps: [2, 20],
  soft: [0, 1],
  hollow: [0, 1],
  scale: [0.25, 4],
  crag: [0, 1],
  taper: [-1, 1],
  bend: [-1, 1],
  bulge: [-1, 1],
  ledges: [0, 10],
  ledge: [0, 1],
  leanX: [-0.9, 0.9],
  leanZ: [-0.9, 0.9],
  dome: [-1, 1],
  hills: [0, 1],
  tiltX: [-35, 35],
  tiltZ: [-35, 35],
  cap: [0, 1],
  landing: [0, 0.8],
  rim: [0.1, 0.9],
  gap: [0.2, 0.92],
  rise: [0.2, 0.9],
  square: [0, 1],
  belly: [0.15, 1],
  drip: [0, 1],
}
// These depend on the shape itself, so they have no single starting value.
export const seeds = [0, 9999]
export const bumpy = [0, 2]
export const seedOf = (o) => o.seed ?? nameSeed(o.id)
export const bumpsOf = (o) => o.bumps ?? o.rough ?? 0
// Which controls a shape uses. Studio shows only these.
export function controls({ shape, float }) {
  if (shape === 'sphere') return ['corner', 'taper', 'bend', 'seed', 'rough', 'bumps', 'scale']
  const arch = shape === 'arch',
    steps = shape === 'steps'
  return [
    ...(arch ? [] : ['corner']),
    ...['taper', 'bend', 'edge'],
    ...(steps ? ['steps', 'soft'] : ['round', 'bulge', 'ledges', 'ledge', 'leanX', 'leanZ']),
    ...(shape === 'ramp' ? ['landing'] : []),
    ...(shape === 'crater' ? ['hollow', 'rim'] : []),
    ...(arch ? ['gap', 'rise', 'square'] : []),
    ...(shape === 'island' ? ['belly', 'drip'] : []),
    ...(['island', 'plateau', 'mesa'].includes(shape) ? ['hills'] : []),
    ...['dome', 'tiltX', 'tiltZ', 'seed'],
    ...(arch ? [] : ['rough']),
    ...['bumps', 'scale', 'crag', 'cap'],
    ...(float ? [] : ['join', 'merge']),
  ]
}

const { clamp, lerp, degToRad, smoothstep } = T.MathUtils
const { max, min, hypot, sin, cos, tan, sqrt, abs, floor, ceil, round, sign, PI } = Math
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
function nameSeed(id = '') {
  let n = 7
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973
  return n
}

// Everything the game asks about one shape, as functions of world x and z.
function compile(item) {
  const o = { ...shapes[item.shape].options, ...item }
  const yaw = degToRad(o.yaw || 0),
    c = cos(yaw),
    s = sin(yaw),
    hw = o.w / 2,
    hd = o.d / 2,
    half = min(hw, hd),
    arch = o.shape === 'arch',
    island = o.shape === 'island',
    sphere = o.shape === 'sphere',
    corner = arch ? 0 : o.corner * half,
    run = max(o.edge * half, 0.02),
    seed = seedOf(o),
    wave = 5.2 / half / o.scale,
    uneven = arch ? 0 : o.rough * half * 0.24 * min(1, o.scale ** 0.7),
    bumps = bumpsOf(o) * min(o.h * 0.14, 1.6),
    floating = o.float || island || sphere,
    opening = hw * (o.gap ?? 0.62),
    // Bending and tapering move points sideways only, so they undo exactly.
    warped = !!(o.taper || o.bend),
    swing = o.bend * hd * 0.6,
    ex = hw + abs(swing),
    slopeX = tan(degToRad(o.tiltX)),
    slopeZ = tan(degToRad(o.tiltZ)),
    power = 2 ** (-1.6 * o.bulge)
  // 0 to 1, repeating slowly around the shape.
  const waves = (x, z) =>
    0.5 +
    0.25 * sin(x * wave + seed) * cos(z * wave * 0.83 + seed * 1.7) +
    0.17 * sin(x * wave * 2.1 - z * wave * 1.7 + seed * 0.6) +
    0.08 * cos(z * wave * 4.3 + x * wave * 3.1 + seed)
  // Craggy land folds the same waves into sharp creases.
  const noise = o.crag
    ? (x, z) => {
        const n = waves(x, z),
          fine = abs(sin(x * wave * 3.7 + seed) * cos(z * wave * 3.1 - seed * 0.8))
        return lerp(n, clamp(abs(2 * n - 1) * 1.1 + 0.3 * fine, 0, 1), o.crag)
      }
    : waves
  const local = (x, z) => {
    const dx = x - o.x,
      dz = z - o.z
    return [dx * c - dz * s, dx * s + dz * c]
  }
  const narrow = (z) => 1 - abs(o.taper) * 0.95 * (0.5 - (0.5 * sign(o.taper) * z) / hd),
    shift = (z) => swing * (1 - 2 * (z / hd) ** 2)
  // From the plain outline to the bent one, and back.
  const warp = (x, z) => (warped ? [x * narrow(z) + shift(z), z] : [x, z])
  const plain = (x, z) => (warped ? (x - shift(z)) / max(0.05, narrow(clamp(z, -hd, hd))) : x)
  // Metres inside the outline, or below zero outside it.
  function depthAt(lx, lz) {
    const x = plain(lx, lz),
      qx = abs(x) - (hw - corner),
      qz = abs(lz) - (hd - corner)
    return corner - hypot(max(qx, 0), max(qz, 0)) - min(max(qx, qz), 0) - uneven * noise(x, lz)
  }
  const side = (t) => (power === 1 ? curve(t, o.round) : curve(t, o.round) ** power)
  function rise(d, x, lz) {
    const lean = o.leanX || o.leanZ,
      t = d / (lean ? run * clamp(1 + (o.leanX * x) / hw + (o.leanZ * lz) / hd, 0.1, 2) : run)
    switch (o.shape) {
      case 'ramp':
        return min(side(t), clamp((hd - lz) / (o.d * (1 - (o.landing ?? 0))), 0, 1))
      case 'steps': {
        const at = max(0, t * o.steps),
          up = o.soft ? curve((at % 1) / (o.soft * 0.9), 0.5) : 1
        return min(o.steps, floor(at) + up) / o.steps
      }
      case 'boulder': {
        const u = 1 - clamp(t, 0, 1)
        return sqrt(1 - u * u) ** power
      }
      case 'crater': {
        const rim = run * (o.rim ?? 0.5)
        return d < rim
          ? side(d / rim)
          : 1 - o.hollow * curve((d - rim) / max(0.02, run - rim), o.round)
      }
      case 'arch': {
        const low = max(0.68, (o.rise ?? 0.6) + 0.06)
        return low + (1 - low) * side(t)
      }
      case 'island':
        return 0.88 + 0.12 * side(t)
    }
    return side(t)
  }
  // Ledges gather the sides into flat shelves with steep faces between them.
  function shelved(f) {
    if (!o.ledges || o.shape === 'steps') return f
    const at = f * o.ledges,
      step = floor(at),
      flat = (step + smoothstep(at - step, 0.6, 1)) / o.ledges
    return lerp(f, min(1, flat), o.ledge)
  }
  // How high a round shape is above its middle, from 0 at its outline to 1.
  const bow = (d) => sqrt(max(0, 1 - (1 - clamp(d / half, 0, 1)) ** 2))
  function smoothTop(d, lx, lz) {
    if (sphere) return o.h * (0.5 + 0.5 * bow(d)) - bumps * bow(d) * noise(lx * 1.7 + 9, lz * 1.7)
    const x = plain(lx, lz),
      f = shelved(rise(d, x, lz))
    let y = o.h * f - bumps * f * noise(lx * 1.7 + 9, lz * 1.7)
    if (o.dome) y += o.h * 0.5 * o.dome * f * (1 - (1 - clamp(d / half, 0, 1)) ** 2)
    if (slopeX || slopeZ) y += f * (slopeX * lx + slopeZ * lz)
    if (o.hills) {
      const u = lx / half / 0.85,
        v = lz / half / 0.85,
        rolling = slowNoise(u, v, seed) + 0.4 * slowNoise(u * 2.3, v * 2.3, seed + 7)
      y +=
        o.hills * half * 0.75 * smoothstep(d, run * 0.4, half * 0.75) * max(0, 0.45 + 0.7 * rolling)
    }
    return y
  }
  const carved = item.strokes?.length
    ? carve(item, { ex, hd, half, run }, (x, z) => smoothTop(max(depthAt(x, z), 0.01), x, z))
    : null
  const top = (d, lx, lz) => {
    let y = smoothTop(d, lx, lz)
    if (carved) y += carved(lx, lz) * (run > 2 ? smoothstep(d, 0, 2) : 1)
    y += o.y
    // Only what is chosen here could push the top through the underside.
    if (!(floating || arch) || !(carved || o.dome || slopeX || slopeZ)) return y
    const lo = under(d, lx, lz)
    return lo === null ? y : max(y, lo + 0.2)
  }
  // The underside, or null where the shape is solid down to the ground.
  function under(d, lx, lz) {
    if (arch) {
      const x = plain(lx, lz)
      return abs(x) < opening
        ? o.y + o.h * (o.rise ?? 0.6) * vault(abs(x) / opening)
        : floating
          ? o.y
          : null
    }
    if (sphere) return o.y + o.h * (0.5 - 0.5 * bow(d))
    if (island) {
      const t = clamp(d / half, 0, 1),
        drip = o.drip ?? 0.18
      return (
        o.y +
        o.h * 0.8 * (1 - (o.belly ?? 1) * curve(t, 0.6)) * (1 - drip + drip * noise(lx * 2, lz * 2))
      )
    }
    return floating ? o.y : null
  }
  const squared = 2 + 10 * (o.square ?? 0)
  const vault = (u) => (squared === 2 ? sqrt(1 - u * u) : (1 - u ** squared) ** (1 / squared))
  return {
    o,
    c,
    s,
    ex,
    hw,
    hd,
    half,
    corner,
    run,
    uneven,
    arch,
    island: island || sphere,
    floating,
    opening,
    noise,
    local,
    warp,
    depthAt,
    top,
    under,
    // How closely the mesh has to follow it, in metres.
    detail: detailOf(o, half),
    join: floating || arch ? 0 : o.join,
    reach: hypot(ex, hd) + (floating ? 0 : o.join),
  }
}
// Plain shapes need few triangles. Brushed and rugged ones need more.
function detailOf(o, half) {
  let step = 4
  for (const b of o.strokes ?? [])
    step = min(step, max(0.9, b.radius * min(1, b.stretch ?? 1) * 0.4))
  if (o.crag) step = min(step, 2.2, half * 0.14)
  if (o.scale < 1 && (o.rough || bumpsOf(o))) step = min(step, max(1.1, 4 * o.scale))
  if (o.dome || o.hills || o.leanX || o.leanZ) step = min(step, 2.6)
  return max(step, half / 45, 0.6)
}

// Brush strokes on a shape. They are kept as shares of its footprint, so they
// move, turn and stretch with it, and are worked into a fine grid of offsets.
const carvings = new Map()
function carve(o, { ex, hd, half }, topAt) {
  const plainShape = { ...o }
  for (const k of ['strokes', 'x', 'y', 'z', 'yaw', 'name', 'group', 'surface', 'sides'])
    delete plainShape[k]
  const key = JSON.stringify(plainShape),
    { strokes } = o
  let grid = carvings.get(o.id)
  const same = (count) =>
    count <= strokes.length && grid.done.slice(0, count).every((b, i) => b === strokes[i])
  if (grid?.key !== key) grid = null
  else if (!same(grid.done.length)) {
    // Only the last stroke changes while it is being drawn, so go back to before it.
    if (grid.prior && same(grid.done.length - 1)) {
      grid.offset.set(grid.prior)
      grid.done.pop()
    } else grid = null
  }
  if (!grid) {
    const step = max(0.5, half / 60),
      nx = clamp(ceil((ex * 2) / step), 8, 240) + 1,
      nz = clamp(ceil((hd * 2) / step), 8, 240) + 1,
      sx = (ex * 2) / (nx - 1),
      sz = (hd * 2) / (nz - 1),
      from = new Float32Array(nx * nz)
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) from[j * nx + i] = topAt(i * sx - ex, j * sz - hd)
    grid = { key, nx, nz, sx, sz, from, offset: new Float32Array(nx * nz), done: [] }
    if (carvings.size > 400) carvings.clear()
    carvings.set(o.id, grid)
  }
  const { nx, nz, sx, sz, from, offset } = grid
  for (const b of strokes.slice(grid.done.length)) {
    if (b === strokes.at(-1)) grid.prior = offset.slice()
    if (b.path) {
      const path = b.path.map(([x, z]) => [x * o.w, z * o.d]),
        stroke = strokeOn(
          {
            wide: nx,
            deep: nz,
            X: (i) => i * sx - ex,
            Z: (j) => j * sz - hd,
            column: (x) => clamp(floor((x + ex) / sx), 0, nx - 1),
            row: (z) => clamp(floor((z + hd) / sz), 0, nz - 1),
            read: (k) => from[k] + offset[k],
            write: (k, y) => (offset[k] = max(y - from[k], -from[k] - 40)),
            start: (k) => from[k],
          },
          { ...b, path },
        )
      for (const p of path) stroke.to(p)
      continue
    }
    const cx = b.x * o.w,
      cz = b.z * o.d,
      { at, reach: r } = tipOf(b),
      hard = b.hardness || 0,
      i0 = clamp(floor((cx - r + ex) / sx), 0, nx - 1),
      i1 = clamp(ceil((cx + r + ex) / sx), 0, nx - 1),
      j0 = clamp(floor((cz - r + hd) / sz), 0, nz - 1),
      j1 = clamp(ceil((cz + r + hd) / sz), 0, nz - 1),
      // Smoothing looks further out than one cell, so it works at any size.
      gap = max(1, round((b.radius * 0.18) / sx)),
      was = b.mode === 'Smooth' ? offset.slice() : null,
      height = (i, j) => {
        const k = clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)
        return from[k] + was[k]
      }
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const u = at(i * sx - ex - cx, j * sz - hd - cz)
        if (u >= 1) continue
        const edge = max(0, (u - hard) / (1 - hard)),
          weight = 1 - edge * edge * (3 - 2 * edge),
          k = j * nx + i,
          y = from[k] + offset[k]
        let delta = b.mode === 'Lower' ? -b.strength : b.strength
        if (b.mode === 'Flatten') delta = b.y - y
        else if (b.mode === 'Plateau') delta = b.y + b.strength - y
        else if (b.mode === 'Restore') delta = -offset[k]
        else if (was)
          delta =
            (height(i - gap, j) + height(i + gap, j) + height(i, j - gap) + height(i, j + gap)) /
              4 -
            y
        offset[k] = max(offset[k] + weight * delta, -from[k] - 40)
      }
  }
  grid.done = strokes.slice()
  return (x, z) => {
    const u = clamp((x + ex) / sx, 0, nx - 1.001),
      v = clamp((z + hd) / sz, 0, nz - 1.001),
      i = floor(u),
      j = floor(v),
      k = j * nx + i
    return lerp(
      lerp(offset[k], offset[k + 1], u - i),
      lerp(offset[k + nx], offset[k + nx + 1], u - i),
      v - j,
    )
  }
}
const CELL = 32
const cellOf = (x, z) => floor(x / CELL) * 4096 + floor(z / CELL)

// All the shapes in a world, joined to the ground below and to each other.
export function createTerrain() {
  let list = [],
    digs = [],
    // Strokes that dig, how far a point is from what they dug and whether they reach a box.
    strokes = { ops: [] }
  const cells = new Map(),
    none = []
  function set(objects, dug = []) {
    digs = dug.filter((op) => op.mode === 'Dig' && op.target !== 'ground')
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
  // Which shape the land belongs to at a height, or nothing where that is the ground.
  function owner(x, z, ground, y) {
    let best = Math.abs(ground - y),
      shape = null
    for (const p of near(x, z)) {
      const [lx, lz] = p.local(x, z),
        d = p.depthAt(lx, lz)
      if (p.floating && d <= 0) continue
      const off = Math.abs((p.floating ? p.top(d, lx, lz) : alone(p, x, z, ground, d)) - y)
      if (off >= best) continue
      best = off
      shape = p.o
    }
    return shape
  }
  // The holes that reach one shape.
  const holes = (p) =>
    digs
      .filter((op) => hypot(op.x - p.o.x, op.z - p.o.z) < p.reach + tipOf(op).reach)
      .concat(dugBy(p.o.id) ?? [])
  // What strokes have dug counts as one hole, however many there were.
  function dugBy(id) {
    const ops = strokes.ops.filter((op) => op.on?.includes(id))
    if (!ops.length) return null
    const { away, reaches } = strokes
    return { ops, away, reaches, radius: min(...ops.map((op) => op.radius)) }
  }
  return {
    set,
    dig(ops, away, reaches) {
      strokes = { ops, away, reaches }
    },
    holes,
    near,
    height,
    alone,
    rival,
    owner,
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
    cliff = [],
    uv = [],
    finish = []
  return { position, color, cliff, uv, finish }
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  N = new T.Vector3(),
  tone = new T.Color(),
  other = new T.Color()

const topOf = (o, base) => surfaces[o.surface] ?? surfaces[base]
// A chosen colour, or the one the surface comes with.
export const topColor = (o, base, baseColor) =>
  own(o.color) ?? (surfaces[o.surface] ? null : own(baseColor)) ?? topOf(o, base).color

// What a shape is covered with, on top and down its sides.
export function coverOf(o, base, baseColor, baseEffect) {
  const surface = topOf(o, base),
    side = surfaces[o.sides] ?? surfaces[surface.sides] ?? surface,
    upper = topColor(o, base, baseColor)
  return {
    surface,
    side,
    upper,
    lower: own(o.sideColor) ?? (side === surface ? upper : side.color),
    natural: surface.natural && side.natural,
    effect: o.effect ?? (surfaces[o.surface] ? null : baseEffect),
  }
}
// The same for faces of it that were dug or grown, facing any way. `under` is for the bottom
// of something, where a natural surface needs its pattern drawn as well.
export function faceOf(o, base, baseColor, baseEffect, under) {
  const { surface, side, upper, lower, natural, effect } = coverOf(o, base, baseColor, baseEffect),
    list = (color) => new T.Color(color).toArray(),
    // Seen from above, and from either side.
    ways = [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ].map((way) => new T.Vector3(...way)),
    owner = o.id ?? o,
    kinds = [side, surface].map((kind, flat) => {
      const code = under ? underCode(kind) : landCode(kind, effect),
        boards = kind.pattern === 'planks'
      return ways.map((way, axis) => ({
        color: list(natural || flat ? upper : lower),
        cliff: list(!natural && flat ? upper : lower),
        finish: (x, y, z) => [...flatten(way, { x, y, z }, boards), code],
        owner,
        // Faces that share this look the same. Plain ground has no pattern to line up.
        key: natural && code < 0 ? 0 : 1 + flat * 3 + axis,
      }))
    })
  return ({ x, y, z }) => kinds[+(y > STEEP)][abs(y) > STEEP ? 0 : abs(x) > abs(z) ? 1 : 2]
}

// Draw one shape in its own space, in metres, with its base at the origin.
// Ground gives the land beneath it. Without a terrain it is drawn on its own.
export function buildTerrain(
  o,
  material,
  { terrain, ground = () => o.y, span = 800, base = 'grass', baseColor, baseEffect } = {},
) {
  // A preview has no world around it, so it is worked out on its own.
  const p = terrain?.find(o.id) ?? compile(o),
    solo = !terrain,
    parts = meshParts()
  const upper = (o) => coverOf(o, base, baseColor).upper,
    lower = (o) => coverOf(o, base, baseColor).lower
  // The ground's shading fades a natural top into natural sides. Anything made
  // is coloured face by face.
  const { surface, side, natural, effect } = coverOf(o, base, baseColor, baseEffect)
  const cap = p.o.cap ? surfaces[p.o.capSurface] : null,
    capFrom = o.y + o.h * (1 - (p.o.cap ?? 0)),
    holes = terrain?.holes(p) ?? [],
    // A dug shape is drawn finely, so its faces meet the walls of the hole.
    detail = holes.length ? min(p.detail, max(1.1, p.half / 40)) : p.detail,
    facing = new T.Vector3()
  const world = (lx, lz) => [o.x + lx * p.c + lz * p.s, o.z - lx * p.s + lz * p.c]

  // Neighbours fade into each other's colours over the distance they blend.
  const colours = [lower(o), upper(o)]
  function paint(into, flat, { mix, rival }, dim) {
    tone.set(colours[+flat])
    if (mix) tone.lerp(other.set(flat ? upper(rival.o) : lower(rival.o)), mix)
    tone.multiplyScalar(dim)
    into.push(tone.r, tone.g, tone.b)
  }
  function face(a, b, c, flip) {
    if (flip) [b, c] = [c, b]
    if (holes.length) cut(a, b, c)
    else draw(a, b, c)
  }
  function draw(a, b, c, inner = false) {
    A.set(...a.v)
    B.set(...b.v)
    C.set(...c.v)
    N.copy(B).sub(A).cross(C.clone().sub(A))
    if (N.lengthSq() < 1e-9) return
    N.normalize()
    // Patterns follow the world, so they carry on from one shape to the next.
    facing.set(N.x * p.c + N.z * p.s, N.y, N.z * p.c - N.x * p.s)
    const flat = !inner && N.y > STEEP,
      height = (A.y + B.y + C.y) / 3,
      capped =
        cap &&
        !inner &&
        N.y > 0.4 &&
        height > capFrom + (p.noise(A.x * 1.3, A.z * 1.3) - 0.5) * o.h * 0.12,
      kind = capped ? cap : flat ? surface : side,
      finish = landCode(kind, effect),
      dim = N.y < -0.2 ? 0.72 : 1
    for (const [v, from] of [
      [A, a],
      [B, b],
      [C, c],
    ]) {
      const [x, z] = world(v.x, v.z)
      parts.position.push(v.x, v.y - o.y, v.z)
      if (capped) {
        tone.set(cap.color).multiplyScalar(dim)
        parts.color.push(tone.r, tone.g, tone.b)
        parts.cliff.push(tone.r, tone.g, tone.b)
      } else {
        // The floor of a hole is bare, however level it is.
        paint(parts.color, !inner && (natural || flat), from, dim)
        paint(parts.cliff, !natural && flat, from, dim)
      }
      parts.uv.push(0.5 + x / span, 0.5 - z / span)
      parts.finish.push(...flatten(facing, { x, y: v.y, z }, kind.pattern === 'planks'), finish)
    }
  }
  // Cut round holes out of a face. Split it until it is finer than the hole,
  // then trim it where it crosses the edge.
  function cut(a, b, c, near = holes, depth = 0) {
    const at = [a, b, c].map(spotOf)
    const far = max(...at.map((q, i) => dist(q, at[(i + 1) % 3])))
    near = near.filter((op) => {
      if (!op.reaches) return away(op, at[0]) < far
      const [low, high] = [min, max].map((pick) =>
        [0, 1, 2].map((axis) => pick(at[0][axis], at[1][axis], at[2][axis])),
      )
      return op.reaches(...low, ...high)
    })
    if (!near.length) return draw(a, b, c)
    const within = near.some((op) => at.every((q) => away(op, q) < -far * 0.6))
    if (within) return
    if (
      far > min(0.8, near[0].radius * min(1, near[0].stretch ?? 1, near[0].tall ?? 1) * 0.22) &&
      depth < 6
    ) {
      const [ab, bc, ca] = [between(a, b), between(b, c), between(c, a)]
      cut(a, ab, ca, near, depth + 1)
      cut(ab, b, bc, near, depth + 1)
      cut(ca, bc, c, near, depth + 1)
      cut(ab, bc, ca, near, depth + 1)
      return
    }
    trim(
      [a, b, c],
      near.map((op) => (q) => away(op, q)),
    )
  }
  const away = (op, [x, y, z]) =>
    op.away ? op.away(x, y, z) : tipOf(op).away(x - op.x, y - op.y, z - op.z)
  const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const between = (a, b, t = 0.5) => ({
    ...(t < 0.5 ? a : b),
    covered: a.covered && b.covered,
    v: a.v.map((n, i) => lerp(n, b.v[i], t)),
  })
  const spotOf = ({ v }) => {
    const [x, z] = world(v[0], v[2])
    return [x, v[1], z]
  }
  // Keep the part of a face where every test is above zero. The crossings are searched for
  // along each edge, so faces that share one agree on where it ends and leave no gap.
  function trim(face, tests, inner = false) {
    for (const test of tests) {
      const value = face.map((q) => test(spotOf(q)))
      if (value.every((n) => n > 0)) continue
      if (value.every((n) => n <= 0)) return
      const kept = []
      face.forEach((q, i) => {
        const n = (i + 1) % face.length
        if (value[i] > 0) kept.push(q)
        if (value[i] > 0 === value[n] > 0) return
        let [inside, outside] = value[i] > 0 ? [q, face[n]] : [face[n], q]
        for (let step = 0; step < 11; step++) {
          const middle = between(inside, outside)
          if (test(spotOf(middle)) > 0) inside = middle
          else outside = middle
        }
        kept.push(inside)
      })
      face = kept
    }
    for (let i = 2; i < face.length; i++) draw(face[0], face[i - 1], face[i], inner)
  }
  // The walls of a hole: the parts of its ball that lie inside this shape.
  function drawHoles() {
    for (const op of holes) {
      // Dug by a stroke, which draws its own walls.
      if (op.away) continue
      const { flat, reach, rise, wall } = tipOf(op),
        size = max(reach, rise),
        ball = new T.IcosahedronGeometry(1, clamp(ceil(size * (flat ? 2.6 : 1.8)), 6, 28)),
        { position } = ball.attributes,
        others = holes.filter(
          (h) =>
            h !== op &&
            !h.away &&
            dist([h.x, h.y, h.z], [op.x, op.y, op.z]) <
              size * 1.5 + max(tipOf(h).reach, tipOf(h).rise) * 1.5,
        ),
        tests = [
          ...inside(),
          ...others.map((h) => (q) => away(h, q) + 0.01),
          ...holes.filter((h) => h.away).map((h) => (q) => away(h, q)),
        ]
      const spots = []
      for (let i = 0; i < position.count; i++) {
        const dir = [position.getX(i), position.getY(i), position.getZ(i)],
          far = wall(...dir),
          [lx, lz] = p.local(op.x + dir[0] * far, op.z + dir[2] * far)
        spots.push({ v: [lx, op.y + dir[1] * far, lz] })
      }
      for (let i = 0; i < spots.length; i += 3) {
        const [a, c, b] = spots.slice(i, i + 3)
        trim([a, b, c], tests, true)
      }
      ball.dispose()
    }
  }
  // What a spot has to pass to be inside this shape, each above zero there. They reach a
  // hair past the surface, as its mesh is not quite as smooth as the shape.
  function inside() {
    const slack = 0.03,
      depth = ([x, , z]) => p.depthAt(...p.local(x, z)),
      // Land that grows from the ground is one piece with whatever it blends into.
      joined = !p.floating && !p.arch,
      margin = joined ? p.join : 0
    const top = ([x, y, z]) => {
      if (joined) return terrain.height(x, z, ground(x, z)) - y + slack
      const [lx, lz] = p.local(x, z)
      return p.top(max(p.depthAt(lx, lz), 1e-4), lx, lz) - y + slack
    }
    const bottom = ([x, y, z]) => {
      const [lx, lz] = p.local(x, z)
      return y - (p.under(max(p.depthAt(lx, lz), 1e-4), lx, lz) ?? ground(x, z)) + slack
    }
    // Where shapes overlap, only the first one draws the wall.
    const earlier = []
    for (const q of terrain.list) {
      if (q === p) break
      if (hypot(q.o.x - o.x, q.o.z - o.z) > q.reach + p.reach) continue
      const grown = !q.floating && !q.arch
      earlier.push(([x, y, z]) => {
        const [u, v] = q.local(x, z),
          d = q.depthAt(u, v)
        if (grown) return -d - (joined ? q.join : 0)
        if (d <= 0) return -d + 1e-6
        return max(y - q.top(d, u, v), (q.under(d, u, v) ?? ground(x, z)) - y)
      })
    }
    return [(q) => depth(q) + margin, top, bottom, ...earlier]
  }
  if (p.arch) drawArch()
  else drawRings()
  if (holes.length) drawHoles()

  // Rings run from outside the foot, up the sides and in to the middle. Two
  // rings meet at every hard edge, which keeps cliffs sheer.
  function drawRings() {
    const reach = p.half,
      fine = detail < 4,
      count = fine
        ? clamp(ceil(((p.hw + p.hd) * 4) / min(2.4, detail)), 40, 240)
        : clamp(ceil(((p.hw + p.hd) * 4) / 2.4), 20, 132),
      { points, at } = outline(p, count),
      insets = []
    if (p.floating) insets.push(0)
    else if (p.join) insets.push(-p.join, -p.join * 0.6, -p.join * 0.28, -0.01, 0.01)
    else insets.push(-0.02, 0.01)
    if (o.shape === 'steps') {
      const tread = p.run / o.steps,
        soft = p.o.soft * 0.9
      for (let i = 0; i < o.steps; i++) {
        if (i) insets.push(tread * i - 0.01, tread * i + 0.01)
        if (soft) for (const t of [0.35, 0.7, 1]) insets.push(tread * (i + t * soft))
      }
    } else {
      const shelves = p.o.ledges * p.o.ledge ? p.o.ledges * 5 : 0,
        least = max(p.run < 0.4 ? 1 : clamp(ceil(p.run / 2.2), 2, 10), shelves),
        rows = fine ? max(least, ceil(p.run / detail)) : least
      for (let i = 1; i <= rows; i++) insets.push((p.run * i) / rows)
      if (o.shape === 'crater') insets.push(p.run * p.o.rim)
      insets.sort((a, b) => a - b)
    }
    const last = insets.at(-1),
      rows = max(1, ceil((reach - last) / detail))
    for (let i = 1; i <= rows; i++) insets.push(lerp(last, reach, i / rows))
    // Rings close to the outline are close together, so a round shape stays round.
    if (o.shape === 'sphere') {
      const n = clamp(ceil(reach * 1.2), 8, 28)
      insets.length = 0
      for (let i = 0; i <= n; i++) insets.push(reach * (1 - cos((PI / 2) * (i / n))))
    }
    // The outline is uneven, so look for the inset that gives the wanted depth.
    function spot(point, d) {
      let inset = d
      // Short, sharp bumps need a careful search. Long ones settle quickly.
      if (p.uneven && (p.o.scale < 1 || p.o.crag)) {
        const depth = (n) => p.depthAt(...p.warp(...at(point, n))) - d,
          step = p.uneven / 8
        let from = d
        while (from < d + p.uneven && depth(from + step) < 0) from += step
        let to = from + step
        for (let i = 0; i < 5; i++) {
          const middle = (from + to) / 2
          if (depth(middle) < 0) from = middle
          else to = middle
        }
        inset = to
      } else if (p.uneven)
        for (let i = 0; i < 5; i++) inset = d + p.uneven * p.noise(...at(point, min(inset, reach)))
      return p.warp(...at(point, min(inset, reach)))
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
    const rounds =
      o.shape === 'sphere'
        ? insets
        : p.island
          ? Array.from({ length: 7 }, (_, i) => (reach * i) / 6)
          : low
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
      cols = max(8, ceil(o.w / min(1.6, detail))),
      rows = max(2, ceil(o.d / min(2.5, detail))),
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
    const hi = (x, z) => {
      const [lx, lz] = p.warp(x, z)
      return p.top(max(p.depthAt(lx, lz), 1e-4), lx, lz)
    }
    const lo = (x, z) => {
      const [lx, lz] = p.warp(x, z),
        y = p.under(1, lx, lz)
      if (y !== null) return y
      const [u, v] = world(lx, lz)
      return (solo ? o.y : min(o.y, ground(u, v))) - (solo ? 0 : 0.7)
    }
    const quad = (a, b, c, d) => {
      ;[a, b, c, d] = [a, b, c, d].map(([x, y, z]) => {
        const [lx, lz] = p.warp(x, z)
        return { v: [lx, y, lz] }
      })
      face(a, b, c)
      face(a, c, d)
    }
    for (let i = 1; i < X.length; i++) {
      const [x0, x1] = [X[i - 1], X[i]],
        open = p.floating || abs(x0 + x1) / 2 < opening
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
  geometry.setAttribute('cliff', new T.Float32BufferAttribute(parts.cliff, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(parts.uv, 2))
  geometry.setAttribute('finish', new T.Float32BufferAttribute(parts.finish, 3))
  crease(geometry)
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
export const terrainMatrix = (o) =>
  new T.Matrix4().makeRotationFromEuler(angles({ yaw: o.yaw || 0 })).setPosition(o.x, o.y, o.z)
