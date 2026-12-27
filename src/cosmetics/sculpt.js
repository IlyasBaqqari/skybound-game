import * as T from 'three'
import { skin } from './clay.js'

// A small sculpting kit for the runner. Pieces are drawn in the runner's resting
// pose, with their feet at 0 and their back to +z, then cut into jointed parts.

// Each piece is dyed with one of these. The order is shared with the cloth shader.
export const roles = [
  'shell',
  'helm',
  'trim',
  'base',
  'joint',
  'plate',
  'light',
  'glass',
  'pack',
  'ear',
  'sole',
  'steel',
]

// Where every part turns.
export const pivots = {
  torso: [0, 0.74, 0],
  head: [0, 1.33, 0.02],
}
for (const k of [-1, 1]) {
  pivots['leg' + k] = [k * 0.165, 0.7, 0]
  pivots['shin' + k] = [k * 0.165, 0.4, 0]
  pivots['foot' + k] = [k * 0.165, 0.17, 0.03]
  pivots['arm' + k] = [k * 0.415, 1.24, 0]
  pivots['fore' + k] = [k * 0.415, 0.99, 0]
}

// Whatever floats round the head, such as a halo, and anything in orbit about that.
pivots.charm = pivots.orb = [0, 1.9, 0]

// The order the whole runner's bones are listed in.
export const bones = Object.keys(pivots)

const { lerp, clamp } = T.MathUtils
const curl = (v, power) => Math.sign(v) * Math.abs(v) ** (2 / power)

// A smooth curve through rows of numbers.
function along(rows, t) {
  const at = t * (rows.length - 1),
    i = Math.min(rows.length - 2, Math.floor(at)),
    f = at - i
  const [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[i + 2] ?? rows[i + 1]]
  return b.map((_, j) => {
    const m = (c[j] - a[j]) / 2,
      n = (d[j] - b[j]) / 2
    return (
      (2 * f ** 3 - 3 * f * f + 1) * b[j] +
      (f ** 3 - 2 * f * f + f) * m +
      (3 * f * f - 2 * f ** 3) * c[j] +
      (f ** 3 - f * f) * n
    )
  })
}

// Shapes shared by many outfits are only worked out once.
const kept = new Map()
export function shape(name, from, to, cell, field) {
  if (!kept.has(name)) kept.set(name, skin(field, from, to, cell * 1.22))
  return kept.get(name)
}

export function sculptor() {
  const parts = {},
    notes = {}
  let current = 'torso'
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    euler = new T.Euler(),
    point = new T.Vector3()

  // `at` and `turn` place a piece that was drawn round the origin. `sway` says how
  // freely each point hangs, in metres of loose cloth above it. `skirt` cloth is pushed
  // aside by the thighs instead.
  // `bend(x, y, z)` shares points between joints as [name, weight] pairs, so cloth
  // stretches round an elbow instead of breaking there.
  function add(role, points, faces, o = {}) {
    const { at, turn, size, sway = 0, skirt, smooth = false } = o,
      { bend, normals, bends, rib = 0 } = o
    if (at || turn || size) {
      euler.set(...(turn ?? [0, 0, 0]))
      matrix.compose(
        new T.Vector3(...(at ?? [0, 0, 0])),
        spin.setFromEuler(euler),
        new T.Vector3(...(size ?? [1, 1, 1])),
      )
      points = points.map((p) =>
        point
          .set(...p)
          .applyMatrix4(matrix)
          .toArray(),
      )
    }
    // Turn the piece the right way out, whichever way it was drawn.
    const mid = [0, 0, 0]
    for (const p of points) for (let j = 0; j < 3; j++) mid[j] += p[j] / points.length
    let volume = 0
    for (let i = 0; i < faces.length; i += 3) {
      const a = points[faces[i]],
        b = points[faces[i + 1]],
        c = points[faces[i + 2]]
      const ax = a[0] - mid[0],
        ay = a[1] - mid[1],
        az = a[2] - mid[2],
        bx = b[0] - mid[0],
        by = b[1] - mid[1],
        bz = b[2] - mid[2],
        cx = c[0] - mid[0],
        cy = c[1] - mid[1],
        cz = c[2] - mid[2]
      volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)
    }
    if (volume < 0)
      for (let i = 0; i < faces.length; i += 3) [faces[i], faces[i + 1]] = [faces[i + 1], faces[i]]
    const loose = points.map((p) =>
      skirt
        ? -Math.max(0, skirt(...p))
        : typeof sway === 'function'
          ? Math.max(0, sway(...p))
          : sway,
    )
    ;(parts[current] ??= []).push({
      role: roles.indexOf(role),
      points,
      faces,
      loose,
      smooth,
      normals,
      bends,
      rib,
      held: bend && points.map((p) => bend(...p)),
    })
  }

  // Rings along one axis, each [place, middle u, middle v, half u, half v, power].
  // Half v can be [front, back]. Higher powers square the ring off.
  function loft(role, axis, rings, { seg = 18, sub = 3, fold = 0, open, ...rest } = {}) {
    const rows = rings.map(([s, u, v, hu, hv, power = 2]) => {
      const [front, back] = Array.isArray(hv) ? hv : [hv, hv]
      return [s, u, v, hu, front, back, power]
    })
    const steps = (rows.length - 1) * sub,
      points = [],
      faces = []
    for (let i = 0; i <= steps; i++) {
      const [s, u, v, hu, front, back, power] = along(rows, i / steps)
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          c = curl(Math.cos(a), Math.max(1.2, power)),
          d = curl(Math.sin(a), Math.max(1.2, power))
        // Creases run round a sleeve on a slant and die away on the smooth side.
        const crease = fold
          ? fold *
            Math.sin(s * 74 + 2.4 * Math.sin(a + s * 9) + rings[0][1] * 40) *
            (0.5 + 0.5 * Math.sin(a * 2 + s * 21))
          : 0
        const x = u + c * (Math.max(0.0004, hu) + crease),
          y = v + d * (Math.max(0.0004, d < 0 ? front : back) + crease)
        points.push(axis === 'y' ? [x, s, y] : axis === 'z' ? [x, y, s] : [s, x, y])
        if (i < steps) {
          const p = i * seg + j,
            q = i * seg + ((j + 1) % seg)
          faces.push(p, q, p + seg, q, q + seg, p + seg)
        }
      }
    }
    if (!open)
      for (const start of [0, steps * seg]) {
        const ring = points.slice(start, start + seg),
          n = points.length
        points.push([0, 1, 2].map((j) => ring.reduce((sum, p) => sum + p[j], 0) / seg))
        for (let j = 0; j < seg; j++) {
          const a = start + j,
            b = start + ((j + 1) % seg)
          faces.push(...(start ? [a, b, n] : [b, a, n]))
        }
      }
    add(role, points, faces, rest)
  }

  // A band swept through points. Sizes are [half width, half thickness] along it,
  // and `side` is the direction the width faces.
  function tube(role, pts, sizes, o = {}) {
    const { closed = false, seg = 8, power = 2, side, step = 4, twist = 0, ...rest } = o
    const curve = new T.CatmullRomCurve3(
      pts.map((p) => new T.Vector3(...p)),
      closed,
      'catmullrom',
      0.5,
    )
    const rows = (typeof sizes === 'number' ? [sizes, sizes] : sizes).map((s) =>
      typeof s === 'number' ? [s, s] : s,
    )
    if (rows.length === 1) rows.push(rows[0])
    const steps = (closed ? pts.length : pts.length - 1) * step,
      points = [],
      faces = []
    const span = new T.Vector3(...pts.at(-1)).sub(new T.Vector3(...pts[0]))
    const wide = side
      ? new T.Vector3(...side)
      : Math.abs(span.x) < span.length() * 0.7
        ? new T.Vector3(1, 0, 0)
        : new T.Vector3(0, 0, 1)
    const tangent = new T.Vector3(),
      across = new T.Vector3(),
      out = new T.Vector3(),
      p = new T.Vector3()
    const count = closed ? steps : steps + 1
    for (let i = 0; i < count; i++) {
      const t = i / steps
      curve.getPoint(t, p)
      curve.getTangent(t, tangent)
      across.copy(wide).addScaledVector(tangent, -wide.dot(tangent)).normalize()
      if (twist) across.applyAxisAngle(tangent, twist * t)
      out.crossVectors(tangent, across)
      const [w, h] = along(rows, t)
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2
        const c = curl(Math.cos(a), power) * Math.max(0.0005, w),
          d = curl(Math.sin(a), power) * Math.max(0.0005, h)
        points.push(
          [0, 1, 2].map(
            (n) => p.getComponent(n) + across.getComponent(n) * c + out.getComponent(n) * d,
          ),
        )
        if (closed || i < steps) {
          const q = i * seg,
            r = ((i + 1) % count) * seg,
            next = (j + 1) % seg
          faces.push(q + j, q + next, r + j, q + next, r + next, r + j)
        }
      }
    }
    if (!closed)
      for (const start of [0, steps * seg]) {
        const n = points.length
        curve.getPoint(start ? 1 : 0, p)
        points.push(p.toArray())
        for (let j = 0; j < seg; j++) {
          const a = start + j,
            b = start + ((j + 1) % seg)
          faces.push(...(start ? [a, b, n] : [b, a, n]))
        }
      }
    add(role, points, faces, rest)
  }

  // A belt or collar round an oval. `lift(angle)` raises it part of the way round.
  function band(role, [x, y, z], [rx, front, back = front], [h, t], o = {}) {
    const { count = 16, lift = () => 0, shape = 2.2, ...rest } = o
    const pts = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2,
        s = curl(Math.sin(a), shape)
      return [x + rx * curl(Math.cos(a), shape), y + lift(a), z + s * (s < 0 ? front : back)]
    })
    tube(role, pts, [[h / 2, t / 2]], {
      closed: true,
      side: [0, 1, 0],
      power: 3,
      step: 2,
      ...rest,
    })
  }

  // A block with softened edges, drawn round `at`.
  function slab(role, at, [w, h, d], turn, o = {}) {
    const b = (o.bevel ?? 0.28) * Math.min(w, h, d),
      { power = 6, ...rest } = o
    loft(
      role,
      'z',
      [
        [-d / 2, 0, 0, w / 2 - b, h / 2 - b, power],
        [b - d / 2, 0, 0, w / 2, h / 2, power],
        [d / 2 - b, 0, 0, w / 2, h / 2, power],
        [d / 2, 0, 0, w / 2 - b, h / 2 - b, power],
      ],
      { sub: 1, seg: 16, at, turn, ...rest },
    )
  }

  // A box with every edge rounded off and its sides gently swollen. `taper` widens the
  // top, and `grooves` cuts shallow seams round it at heights from -1 to 1.
  function block(role, at, [w, h, d], o = {}) {
    const { r = 0.32 * Math.min(w, h, d), power = 4.4, bulge = 0.045, taper = 0, ...rest } = o
    const { grooves = [], depth = 0.007, ...more } = rest
    const edge = Math.min(r, h / 2),
      rows = []
    const row = (y, inset) => {
      const swell = 1 + bulge * (1 - (y / (h / 2)) ** 2) + taper * (y / (h / 2))
      rows.push([
        y,
        0,
        0,
        Math.max(0.001, w / 2 - inset) * swell,
        Math.max(0.001, d / 2 - inset) * swell,
        power,
      ])
    }
    const arc = Math.min(w, d) / 2,
      round = Math.min(edge, arc),
      flat = h / 2 - edge
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * (Math.PI / 2)
      row(-flat - edge * Math.cos(a), round * (1 - Math.sin(a)))
    }
    const heights = [-1, -0.34, 0.34, 1].map((v) => v * flat)
    for (const g of grooves) for (const n of [-0.012, 0, 0.012]) heights.push((g * h) / 2 + n)
    heights.sort((a, b) => a - b)
    for (const y of heights)
      row(y, grooves.some((g) => Math.abs((g * h) / 2 - y) < 1e-6) ? depth : 0)
    for (let i = 3; i >= 0; i--) {
      const a = (i / 4) * (Math.PI / 2)
      row(flat + edge * Math.cos(a), round * (1 - Math.sin(a)))
    }
    loft(role, 'y', rows, { sub: 1, seg: Math.max(w, d) > 0.3 ? 28 : 16, at, ...more })
  }

  // A broad quill or armour blade with a rounded tip, drawn upright round `at`.
  function blade(role, at, [w, h, d], turn, o = {}) {
    loft(
      role,
      'y',
      [
        [-0.5 * h, 0, 0, w * 0.16, d * 0.2, 2.4],
        [-0.44 * h, 0, 0, w * 0.34, d * 0.42, 2.4],
        [-0.2 * h, 0, 0, w * 0.46, d * 0.5, 2.6],
        [0.18 * h, 0, 0, w * 0.52, d * 0.48, 2.6],
        [0.4 * h, 0, 0, w * 0.4, d * 0.36, 2.4],
        [0.5 * h, 0, 0, w * 0.1, d * 0.12, 2],
      ],
      { sub: 2, seg: 12, at, turn, ...o },
    )
  }

  // A rounded-square rim, such as the seal round a visor.
  function rim(role, at, [hw, hh], thick, o = {}) {
    const { shape = 4, wrap = 0, ...rest } = o
    const pts = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2,
        x = hw * curl(Math.cos(a), shape)
      return [x, hh * curl(Math.sin(a), shape), wrap * (x / hw) ** 4]
    })
    tube(role, pts, [Array.isArray(thick) ? thick : [thick, thick]], {
      closed: true,
      side: [0, 0, 1],
      step: 1,
      seg: 7,
      at,
      ...rest,
    })
  }

  // An egg, or the slice of one between two heights from 1 (top) to -1.
  function ball(role, at, [rx, ry, rz], o = {}) {
    const { from = 1, to = -1, seg = 18, rows = 10, ...rest } = o
    const points = [],
      faces = [],
      a0 = Math.acos(from),
      a1 = Math.acos(to)
    for (let i = 0; i <= rows; i++) {
      const a = lerp(a0, a1, i / rows)
      for (let j = 0; j < seg; j++) {
        const b = (j / seg) * Math.PI * 2
        points.push([
          rx * Math.sin(a) * Math.cos(b),
          ry * Math.cos(a),
          rz * Math.sin(a) * Math.sin(b),
        ])
        if (i < rows) {
          const p = i * seg + j,
            q = i * seg + ((j + 1) % seg)
          faces.push(p, q, p + seg, q, q + seg, p + seg)
        }
      }
    }
    add(role, points, faces, { at, ...rest })
  }

  function ring(role, at, radius, thick, turn, o = {}) {
    const pts = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2
      return [radius * Math.cos(a), radius * Math.sin(a), 0]
    })
    tube(role, pts, [Array.isArray(thick) ? thick : [thick, thick]], {
      closed: true,
      side: [0, 0, 1],
      step: 2,
      seg: 7,
      at,
      turn,
      ...o,
    })
  }

  // One quill, broad below the middle and thin at both ends.
  function feather(role, root, tip, width, o = {}) {
    const { bow = [0, 0, 0], ...rest } = o
    const mid = root.map((v, i) => (v + tip[i]) / 2 + bow[i])
    tube(
      role,
      [root, mid, tip],
      [
        [width * 0.34, width * 0.16],
        [width * 0.92, width * 0.2],
        [width, width * 0.16],
        [width * 0.72, width * 0.12],
        [width * 0.12, width * 0.05],
      ],
      { seg: 8, step: 5, power: 1.7, ...rest },
    )
  }

  // Loose cloth given as rows of points round a loop, `seg` to a row.
  function sheet(role, points, seg, o = {}) {
    const faces = []
    for (let p = 0; p < points.length - seg; p++) {
      const q = p % seg === seg - 1 ? p + 1 - seg : p + 1
      faces.push(p, q, p + seg, q, q + seg, p + seg)
    }
    add(role, points, faces, o)
  }

  // Any faces drawn by hand.
  const patch = (role, points, faces, o) => add(role, points, [...faces], o)

  // One continuous surface wrapped round a distance field. See clay.js.
  function sculpt(role, name, from, to, cell, field, o) {
    const { points, faces, normals, bends } = shape(name, from, to, cell, field)
    patch(role, points, faces, { normals, bends, ...o })
  }

  // Darken the places other pieces crowd, from a coarse map of the whole figure.
  function crevices() {
    const per = 1 / 0.036,
      low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity]
    const all = Object.values(parts).flat()
    for (const { points } of all)
      for (const p of points)
        for (let j = 0; j < 3; j++) {
          const v = Math.floor(p[j] * per)
          if (v < low[j]) low[j] = v
          if (v > high[j]) high[j] = v
        }
    const [x0, y0, z0] = low,
      w = high[0] - x0 + 1,
      h = high[1] - y0 + 1,
      d = high[2] - z0 + 1,
      map = new Uint8Array(w * h * d)
    const fill = (x, y, z) => {
      map[
        Math.floor(x * per) - x0 + w * (Math.floor(y * per) - y0 + h * (Math.floor(z * per) - z0))
      ] = 1
    }
    for (const { points, faces } of all) {
      for (const [x, y, z] of points) fill(x, y, z)
      for (let i = 0; i < faces.length; i += 3) {
        const a = points[faces[i]],
          b = points[faces[i + 1]],
          c = points[faces[i + 2]]
        fill((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3)
      }
    }
    // This runs six times for every point, so it's written out plainly.
    return (px, py, pz) => {
      const x = px * per - 0.5 - x0,
        y = py * per - 0.5 - y0,
        z = pz * per - 0.5 - z0,
        i = Math.floor(x),
        j = Math.floor(y),
        k = Math.floor(z),
        fx = x - i,
        fy = y - j,
        fz = z - k
      if (i < -1 || j < -1 || k < -1 || i >= w || j >= h || k >= d) return 0
      let sum = 0
      for (let c = 0; c < 2; c++) {
        if (k + c < 0 || k + c >= d) continue
        const wz = c ? fz : 1 - fz
        for (let b = 0; b < 2; b++) {
          if (j + b < 0 || j + b >= h) continue
          const row = w * (j + b + h * (k + c)),
            wy = wz * (b ? fy : 1 - fy)
          if (i >= 0 && map[row + i]) sum += wy * (1 - fx)
          if (i + 1 < w && map[row + i + 1]) sum += wy * fx
        }
      }
      return sum
    }
  }

  // Lamps throw a little of their light on whatever is close to them.
  function lamps() {
    const glow = roles.indexOf('light'),
      from = []
    for (const pieces of Object.values(parts))
      for (const { role, points } of pieces)
        if (role === glow)
          for (let i = 0; i < points.length; i += Math.ceil(points.length / 10))
            from.push(points[i])
    return (x, y, z) => {
      let sum = 0
      for (let i = 0; i < from.length; i++) {
        const a = x - from[i][0],
          b = y - from[i][1],
          c = z - from[i][2],
          d = a * a + b * b + c * c
        if (d < 0.03) sum += Math.exp(-d * 260)
      }
      return Math.min(1, sum * 0.16)
    }
  }

  // Everything as one mesh in the resting pose with `whole`, for a skeleton to move.
  // Otherwise each part on its own, drawn round its joint.
  function finish(whole = false) {
    const crowded = crevices(),
      lit = lamps(),
      done = {}
    const groups = whole
      ? [['whole', Object.entries(parts).flatMap(([name, list]) => list.map((p) => [name, p]))]]
      : Object.entries(parts).map(([name, list]) => [name, list.map((p) => [name, p])])
    for (const [title, pieces] of groups) {
      const total = pieces.reduce((n, [, p]) => n + p.points.length, 0)
      const position = new Float32Array(total * 3),
        normal = new Float32Array(total * 3),
        suit = new Float32Array(total * 4),
        joints = whole && new Uint8Array(total * 4),
        weights = whole && new Float32Array(total * 4),
        index = [],
        [ox, oy, oz] = whole ? [0, 0, 0] : pivots[title]
      let start = 0
      for (const [name, piece] of pieces) {
        const { role, points, faces, loose, smooth, held, bends, rib } = piece
        // Pieces without normals of their own take them from the faces round each point.
        const own = piece.normals,
          n = own ? null : new Float64Array(points.length * 3)
        for (let i = 0; i < faces.length; i++) index.push(start + faces[i])
        for (let i = 0; !own && i < faces.length; i += 3) {
          const a = points[faces[i]],
            b = points[faces[i + 1]],
            c = points[faces[i + 2]]
          const ux = b[0] - a[0],
            uy = b[1] - a[1],
            uz = b[2] - a[2],
            vx = c[0] - a[0],
            vy = c[1] - a[1],
            vz = c[2] - a[2]
          for (let j = 0; j < 3; j++) {
            const at = faces[i + j] * 3
            n[at] += uy * vz - uz * vy
            n[at + 1] += uz * vx - ux * vz
            n[at + 2] += ux * vy - uy * vx
          }
        }
        const bone = whole && bones.indexOf(name)
        for (let i = 0; i < points.length; i++) {
          const [x, y, z] = points[i],
            at = start + i
          let nx = own ? own[i][0] : n[i * 3],
            ny = own ? own[i][1] : n[i * 3 + 1],
            nz = own ? own[i][2] : n[i * 3 + 2]
          const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
          nx /= l
          ny /= l
          nz /= l
          position[at * 3] = x - ox
          position[at * 3 + 1] = y - oy
          position[at * 3 + 2] = z - oz
          normal[at * 3] = nx
          normal[at * 3 + 1] = ny
          normal[at * 3 + 2] = nz
          if (whole && held?.[i])
            for (let j = 0; j < held[i].length; j++) {
              joints[at * 4 + j] = bones.indexOf(held[i][j][0])
              weights[at * 4 + j] = held[i][j][1]
            }
          else if (whole) {
            joints[at * 4] = bone
            weights[at * 4] = 1
          }
          let dark = 0
          if (!smooth) {
            // Straight out near and far, then leaning to each side.
            const o = 0.095,
              s = 0.7
            dark =
              crowded(x + nx * 0.075, y + ny * 0.075, z + nz * 0.075) +
              crowded(x + nx * 0.12, y + ny * 0.12, z + nz * 0.12) +
              crowded(x + (nx + ny * s) * o, y + (ny - nx * s) * o, z + nz * o) +
              crowded(x + (nx - ny * s) * o, y + (ny + nx * s) * o, z + nz * o) +
              crowded(x + nx * o, y + (ny + nz * s) * o, z + (nz - ny * s) * o) +
              crowded(x + nx * o, y + (ny - nz * s) * o, z + (nz + ny * s) * o)
          }
          // Folds collect shade and edges catch the light.
          const worn = bends ? clamp(bends[i], -0.6, 0.35) * 0.55 : 0
          suit[at * 4] = role + rib * 0.25
          suit[at * 4 + 1] = (1 - 0.6 * clamp(dark / 5, 0, 1)) * (1 + worn)
          suit[at * 4 + 2] = loose[i]
          suit[at * 4 + 3] = lit(x, y, z)
        }
        start += points.length
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(position, 3))
      g.setAttribute('normal', new T.BufferAttribute(normal, 3))
      g.setAttribute('suit', new T.BufferAttribute(suit, 4))
      if (whole) {
        g.setAttribute('skinIndex', new T.BufferAttribute(joints, 4))
        g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
      }
      g.setIndex(index)
      g.computeBoundingSphere()
      Object.assign(g.userData, notes)
      done[title] = g
    }
    return done
  }

  return {
    // Anything a design wants to pass on with its shapes, such as its eyes.
    notes,
    loft,
    tube,
    band,
    slab,
    ball,
    ring,
    block,
    blade,
    rim,
    feather,
    sheet,
    patch,
    sculpt,
    finish,
    on(name) {
      current = name
    },
  }
}
