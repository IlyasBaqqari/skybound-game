import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Rounded building blocks, each made once and shared by everything that uses it.

function lump(detail, push) {
  const raw = new T.IcosahedronGeometry(1, detail)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const geometry = mergeVertices(raw, 1e-3),
    { position } = geometry.attributes,
    p = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize()
    p.multiplyScalar(push(p))
    position.setXYZ(i, p.x, p.y, p.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

const kept = new Map()
const once = (name, make) => () => {
  if (!kept.has(name)) kept.set(name, make())
  return kept.get(name)
}

const wobble = (p, f, s) =>
  Math.sin(p.x * f + s) * Math.sin(p.y * f * 1.13 + s * 1.7) * Math.sin(p.z * f * 0.91 + s * 2.3) +
  0.5 * Math.sin(p.x * f * 1.9 - p.z * f * 1.3 + s)

export const orb = once('orb', () => lump(2, () => 1))
export const bead = once('bead', () => lump(1, () => 1))
export const crown = once('crown', () => lump(2, (p) => 1 + 0.085 * wobble(p, 3.7, 1.2)))
export const crownFar = once('crownFar', () => lump(1, (p) => 1.02 + 0.07 * wobble(p, 3.7, 1.2)))
export const crownBlock = once('crownBlock', () => lump(0, () => 1.08))
export const cloud = once('cloud', () => lump(2, (p) => 1 + 0.1 * wobble(p, 4.1, 0.4)))

// Slice a sphere with a few planes to get broad, weathered faces.
const cuts = [
  [0.2, 1, 0.1, 0.8],
  [1, 0.24, 0.2, 0.84],
  [-0.9, 0.3, 0.5, 0.82],
  [0.1, 0.32, -1, 0.83],
  [-0.4, 0.5, -0.8, 0.86],
  [0.5, 0.2, 0.9, 0.82],
  [-0.8, -0.2, -0.5, 0.87],
  [0.7, 0.7, -0.5, 0.88],
].map(([x, y, z, d]) => [new T.Vector3(x, y, z).normalize(), d])
export const boulder = once('boulder', () =>
  lump(2, (p) => {
    let r = 1
    for (const [n, d] of cuts) {
      const along = p.dot(n)
      if (along > 0.02) r = Math.min(r, d / along)
    }
    return r * (1 + 0.025 * wobble(p, 5, 2))
  }),
)

// A tube that bends through its points and thins as it goes: trunks, limbs, horns.
export function limb(points, radii, sides = 7, rings = points.length * 2) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const position = [],
    index = [],
    frame = curve.computeFrenetFrames(rings, false),
    at = new T.Vector3()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings,
      k = t * (radii.length - 1),
      j = Math.min(radii.length - 2, Math.floor(k))
    const r = T.MathUtils.lerp(radii[j], radii[j + 1], k - j)
    curve.getPointAt(t, at)
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2,
        c = Math.cos(a) * r,
        d = Math.sin(a) * r,
        n = frame.normals[i],
        b = frame.binormals[i]
      position.push(at.x + n.x * c + b.x * d, at.y + n.y * c + b.y * d, at.z + n.z * c + b.z * d)
      if (i < rings) {
        const p = i * sides + s,
          q = i * sides + ((s + 1) % sides)
        index.push(p, q, p + sides, q, q + sides, p + sides)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// A turned profile, given as [radius, height] pairs. A lathe faces outwards only when its
// outline climbs the outside, so one drawn from the top is turned round first.
export function turned(profile, sides = 16) {
  const climb = profile.reduce((sum, [r, y], i) => {
    const [s, z] = profile[i + 1] ?? [r, y]
    return sum + (r + s) * (z - y)
  }, 0)
  const outline = climb < 0 ? [...profile].reverse() : profile
  return new T.LatheGeometry(
    outline.map((p) => new T.Vector2(...p)),
    sides,
  )
}

// A weathered block with a level top. Its plan is a rounded rectangle and the
// sides wander in and out, spreading slightly towards the foot. It has an underside too,
// since a cap often overhangs what holds it up.
export function crag(
  w,
  h,
  d,
  { rough = 0.22, spread = 0.05, lip = 0.12, seed = 0, step = 1.4 } = {},
) {
  const around = Math.max(14, Math.min(40, Math.round((w + d) / 0.8))),
    rows = Math.max(2, Math.min(14, Math.round(h / step)))
  const position = [],
    index = []
  const outline = (a) => {
    // A squared circle keeps the walkable corners almost full.
    const c = Math.cos(a),
      s = Math.sin(a),
      k = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7)
    return [c * k, s * k]
  }
  for (let j = 0; j <= rows + 1; j++) {
    const top = j > rows,
      t = top ? 1 : j / rows,
      y = top ? h / 2 : -h / 2 + (h - lip) * t
    for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * Math.PI * 2,
        [u, v] = outline(a)
      const n =
        Math.sin(a * 5 + seed + y * 0.7) * 0.5 +
        Math.sin(a * 11 - seed * 2 + y * 1.9) * 0.32 +
        Math.sin(a * 3 + y * 0.43 + seed * 3) * 0.4
      const push = top ? -lip * 0.45 : rough * (n * 0.7 + 0.25) + spread * h * (1 - t)
      position.push(u * (w / 2 + push), y, v * (d / 2 + push))
      if (j <= rows && i < around) {
        const k = j * (around + 1) + i
        index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2)
      }
    }
  }
  const start = position.length / 3
  position.push(0, h / 2, 0)
  const rim = (rows + 1) * (around + 1)
  for (let i = 0; i <= around; i++)
    position.push(position[(rim + i) * 3], h / 2, position[(rim + i) * 3 + 2])
  for (let i = 0; i < around; i++) index.push(start, start + i + 2, start + i + 1)
  const foot = position.length / 3
  position.push(...position.slice(0, around * 3))
  for (let i = 2; i < around; i++) index.push(foot, foot + i - 1, foot + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const { normal } = g.attributes
  // Close the seam where the outline meets itself.
  for (let j = 0; j <= rows + 1; j++) {
    const a = j * (around + 1),
      b = a + around
    const n = new T.Vector3()
      .fromBufferAttribute(normal, a)
      .add(new T.Vector3().fromBufferAttribute(normal, b))
      .normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
  }
  return g
}

// Four sloping sides between two rectangles: eaves, hipped roofs, plinths.
export function hip(w, d, w2, d2, h) {
  const corners = (a, b, y) => [
    [-a / 2, y, b / 2],
    [a / 2, y, b / 2],
    [a / 2, y, -b / 2],
    [-a / 2, y, -b / 2],
  ]
  const low = corners(w, d, -h / 2),
    high = corners(w2, d2, h / 2),
    position = []
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    for (const p of [low[i], low[j], high[j], low[i], high[j], high[i]]) position.push(...p)
  }
  const flat = (a, up) => {
    for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) position.push(...a[k])
  }
  flat(high, true)
  flat(low, false)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.computeVertexNormals()
  return g
}

// A flat panel with a round head, for doors and windows. Its base sits at zero.
export function arch(w, h, depth) {
  const s = new T.Shape(),
    r = w / 2
  s.moveTo(-r, 0)
  s.lineTo(r, 0)
  s.lineTo(r, h - r)
  s.absarc(0, h - r, r, 0, Math.PI, false)
  s.closePath()
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 5 })
}

// Cloth or any other thin sheet, seen from both sides. `at(u, v)` gives a point
// for u and v from 0 to 1.
export function drape(across, down, at) {
  const position = [],
    index = [],
    row = across + 1,
    half = row * (down + 1)
  for (let side = 0; side < 2; side++)
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) position.push(...at(i / across, j / down))
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const a = j * row + i,
        b = a + 1,
        c = a + row,
        d = c + 1
      index.push(a, c, b, b, c, d)
      index.push(a + half, b + half, c + half, b + half, d + half, c + half)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// A wall with a round-headed opening, standing on y = 0 and centred on z.
export function gateway(width, height, gap, spring, rise, depth) {
  const s = new T.Shape(),
    w = width / 2,
    r = gap / 2
  s.moveTo(-w, 0)
  s.lineTo(-r, 0)
  s.lineTo(-r, spring)
  for (let i = 1; i < 18; i++) {
    const a = Math.PI * (1 - i / 18)
    s.lineTo(Math.cos(a) * r, spring + Math.sin(a) ** 0.86 * rise)
  }
  s.lineTo(r, spring)
  s.lineTo(r, 0)
  s.lineTo(w, 0)
  s.lineTo(w, height)
  s.lineTo(-w, height)
  s.closePath()
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}

// The band of stones around the same opening.
export function archivolt(gap, spring, rise, band, depth) {
  const s = new T.Shape(),
    line = (r, up, back) => {
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI * (back ? i / 18 : 1 - i / 18)
        s.lineTo(Math.cos(a) * r, spring + Math.sin(a) ** 0.86 * up)
      }
    }
  s.moveTo(-gap / 2, spring)
  line(gap / 2, rise, false)
  line(gap / 2 + band, rise + band, true)
  s.closePath()
  return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}

// A clinker-built hull. The deck is level at y = 0 and the bow points along +z.
export function hull(w, h, l, { bow = 0.34, stern = 0.72, sheer = 0.16 } = {}) {
  const rows = 14,
    ribs = 8,
    position = [],
    index = []
  const beamAt = (t) => {
    const front = Math.max(0, (t - (1 - bow * 2)) / (bow * 2))
    const back = Math.max(0, (-t - 0.4) / 0.6)
    return (w / 2) * Math.sqrt(Math.max(0, 1 - front ** 2.1)) * (1 - (1 - stern) * back * back)
  }
  for (let j = 0; j <= rows; j++) {
    const t = (j / rows) * 2 - 1,
      b = Math.max(0.02, beamAt(t)),
      up = sheer * h * t * t,
      keel = h * (1 - 0.42 * Math.max(0, t) ** 4 - 0.16 * t * t)
    for (let i = 0; i <= ribs; i++) {
      const a = (i / ribs) * Math.PI,
        c = Math.cos(a),
        s = Math.sin(a)
      position.push(
        Math.sign(c) * Math.abs(c) ** 0.55 * b,
        up - s ** 0.8 * (keel + up),
        (t * l) / 2,
      )
    }
  }
  const n = ribs + 1
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < ribs; i++) {
      const a = j * n + i
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
    }
  const deck = position.length / 3
  for (let j = 0; j <= rows; j++)
    for (const i of [0, ribs]) {
      const k = (j * n + i) * 3
      position.push(position[k], position[k + 1], position[k + 2])
    }
  for (let j = 0; j < rows; j++) {
    const a = deck + j * 2
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const back = position.length / 3
  for (let i = 0; i <= ribs; i++) position.push(...position.slice(i * 3, i * 3 + 3))
  for (let i = 1; i < ribs; i++) index.push(back, back + i, back + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// A closed outline with every corner rounded off by up to `r` metres.
export function rounded(points, r) {
  const shape = new T.Shape()
  points.forEach(([x, y], i) => {
    const [px, py] = points.at(i - 1),
      [nx, ny] = points[(i + 1) % points.length]
    const back = Math.hypot(px - x, py - y),
      on = Math.hypot(nx - x, ny - y)
    const a = Math.min(0.45, r / back),
      b = Math.min(0.45, r / on)
    const start = [x + (px - x) * a, y + (py - y) * a]
    if (i) shape.lineTo(...start)
    else shape.moveTo(...start)
    shape.quadraticCurveTo(x, y, x + (nx - x) * b, y + (ny - y) * b)
  })
  shape.closePath()
  return shape
}
