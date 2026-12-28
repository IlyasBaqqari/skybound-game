import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { matter } from '../../core/art.js'
import { boxFacing } from '../../core/geometry.js'

// Ways to bend any piece out of its usual shape. They work on the finished
// model, so the game's own trees and decks take them as well as blank assets.
// Props stay put at their base. Platforms stay put on top, where players land.
export const bends = {
  taper: { name: 'Taper', min: -1, max: 1, step: 0.01, usual: 0 },
  bulge: { name: 'Bulge', min: -1, max: 2, step: 0.01, usual: 0 },
  twist: { name: 'Twist', min: -720, max: 720, step: 1, usual: 0, unit: '°' },
  bend: { name: 'Bend', min: -2, max: 2, step: 0.01, usual: 0 },
  leanX: { name: 'Lean sideways', min: -2, max: 2, step: 0.01, usual: 0 },
  leanZ: { name: 'Lean forwards', min: -2, max: 2, step: 0.01, usual: 0 },
  rough: { name: 'Roughness', min: 0, max: 1, step: 0.01, usual: 0 },
  roughSize: { name: 'Bump size', min: 0.05, max: 2, step: 0.01, usual: 0.4 },
}
const { abs, cos, floor, max, min, PI, sin } = Math

export function random(seed) {
  let n = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0
  return () => {
    n = (n + 0x6d2b79f5) >>> 0
    let t = Math.imul(n ^ (n >>> 15), n | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (x, y, z, s) => {
  const n = sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453
  return n - floor(n)
}
export function noise(x, y, z, seed = 0) {
  const i = floor(x),
    j = floor(y),
    k = floor(z),
    ease = (t) => t * t * (3 - 2 * t),
    u = ease(x - i),
    v = ease(y - j),
    w = ease(z - k),
    mix = (a, b, t) => a + (b - a) * t,
    at = (a, b, c) => hash(i + a, j + b, k + c, seed)
  return mix(
    mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
    mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v),
    w,
  )
}
export const bent = (form) => !!form && Object.keys(bends).some((k) => k !== 'roughSize' && form[k])

// Long faces need more points before they can curve. Each edge decides for
// itself, so faces that share one always meet, and pieces never get too heavy.
function split(geometry, form) {
  const most = form.rough ? 0.13 : 0.17,
    names = Object.keys(geometry.attributes),
    at = names.indexOf('position')
  const half = (a, b) => a.map((v, n) => v.map((x, k) => (x + b[n][k]) / 2)),
    long = (a, b) => {
      const [p, q] = [a[at], b[at]],
        across = form.rough || abs(form.twist ?? 0) > 30 ? Math.hypot(p[0] - q[0], p[2] - q[2]) : 0
      return max(abs(p[1] - q[1]), across) > most
    }
  let source = geometry.index ? geometry.toNonIndexed() : geometry
  for (let pass = 0; pass < 4; pass++) {
    const { count } = source.attributes.position
    if (count > 40000) break
    const lists = names.map(() => []),
      put = (...points) => points.forEach((p) => p.forEach((v, n) => lists[n].push(...v))),
      read = (i) =>
        names.map((n) => {
          const { array, itemSize } = source.attributes[n]
          return Array.from(array.subarray(i * itemSize, (i + 1) * itemSize))
        })
    let changed = false
    for (let i = 0; i < count; i += 3) {
      let tri = [read(i), read(i + 1), read(i + 2)],
        cut = tri.map((p, k) => long(p, tri[(k + 1) % 3]))
      const cuts = cut.filter(Boolean).length
      if (!cuts) {
        put(...tri)
        continue
      }
      changed = true
      // Turn it so a cut edge comes first, and an uncut one last.
      while (!cut[0] || (cuts < 3 && cut[2])) {
        tri = [tri[1], tri[2], tri[0]]
        cut = [cut[1], cut[2], cut[0]]
      }
      const [a, b, c] = tri,
        ab = half(a, b)
      if (cuts === 1) put(a, ab, c, ab, b, c)
      else {
        const bc = half(b, c)
        put(ab, b, bc)
        if (cuts === 2) put(a, ab, c, ab, bc, c)
        else {
          const ca = half(c, a)
          put(a, ab, ca, ab, bc, ca, ca, bc, c)
        }
      }
    }
    if (!changed) break
    const next = new T.BufferGeometry()
    names.forEach((n, k) =>
      next.setAttribute(n, new T.Float32BufferAttribute(lists[k], source.attributes[n].itemSize)),
    )
    source = next
  }
  return source
}

// Works in shares of the piece: half a unit each way from the middle, one up.
export function deform(geometry, form, hung = false) {
  if (!bent(form)) return geometry
  const {
      taper = 0,
      bulge = 0,
      twist = 0,
      bend = 0,
      leanX = 0,
      leanZ = 0,
      rough = 0,
      roughSize = 0.4,
      seed = 0,
    } = form,
    next = split(geometry, form),
    { position, normal } = next.attributes
  function place(from, to) {
    let { x, y, z } = from
    const up = min(1, max(0, y)),
      t = hung ? 1 - up : up
    if (rough) {
      // Platforms keep a flat top to land on.
      const by = rough * 0.34 * (hung ? min(1, t * 5) : 1),
        k = 1 / roughSize,
        px = x * k + 9,
        py = y * k + 5,
        pz = z * k + 3
      x += (noise(px, py, pz, seed) - 0.5) * by
      if (!hung) y += (noise(px + 31, py, pz, seed) - 0.5) * by * min(1, up * 5)
      z += (noise(px, py + 17, pz, seed) - 0.5) * by
    }
    const width = max(0.02, 1 - taper * t) * max(0.05, 1 + bulge * sin(PI * up)),
      a = (twist * t * PI) / 180,
      c = cos(a) * width,
      s = sin(a) * width
    return to.set(x * c + z * s + leanX * t + bend * t * t, y, z * c - x * s + leanZ * t)
  }
  // Light follows the bent surface: see where two short steps across it end up.
  const at = new T.Vector3(),
    n = new T.Vector3(),
    u = new T.Vector3(),
    w = new T.Vector3(),
    step = 0.004
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    u.set(abs(n.y) > 0.9 ? 1 : 0, abs(n.y) > 0.9 ? 0 : 1, 0)
      .cross(n)
      .normalize()
    w.crossVectors(n, u)
    // Step inwards, as the shape stops changing past its ends.
    if (at.y + u.y * step > 1 || at.y + u.y * step < 0) u.negate()
    if (at.y + w.y * step > 1 || at.y + w.y * step < 0) w.negate()
    const turned = n.dot(u.clone().cross(w)) < 0
    u.multiplyScalar(step).add(at)
    w.multiplyScalar(step).add(at)
    place(u, u)
    place(w, w)
    place(at, at)
    u.sub(at).cross(w.sub(at))
    if (turned) u.negate()
    if (u.lengthSq() > 1e-20) u.normalize()
    else u.copy(n)
    position.setXYZ(i, at.x, at.y, at.z)
    normal.setXYZ(i, u.x, u.y, u.z)
  }
  position.needsUpdate = normal.needsUpdate = true
  next.computeBoundingBox()
  next.computeBoundingSphere()
  return next
}

// Collects coloured parts and hands back one model. A colour can carry what it
// is painted on, such as bark, and which part of the piece it belongs to.
export function maker() {
  const parts = [],
    tone = new T.Color(),
    size = new T.Vector3()
  function add(
    geometry,
    color,
    { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], shade, kind } = {},
  ) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry,
      { count } = g.attributes.position
    if (!g.attributes.facing) {
      const facing = new Float32Array(count * 4)
      if (geometry.type === 'BoxGeometry') {
        g.parameters = geometry.parameters
        boxFacing(g, size.fromArray(scale), facing)
      }
      g.setAttribute('facing', new T.BufferAttribute(facing, 4))
    }
    g.setAttribute(
      'matter',
      new T.BufferAttribute(new Float32Array(count).fill(matter[kind ?? color.kind ?? 'paint']), 1),
    )
    g.setAttribute('part', new T.BufferAttribute(new Float32Array(count).fill(color.part ?? 0), 1))
    g.deleteAttribute('uv')
    g.deleteAttribute('normal')
    g.applyMatrix4(
      new T.Matrix4().compose(
        new T.Vector3(...at),
        new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')),
        new T.Vector3(...scale),
      ),
    )
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      tone.set(color)
      if (shade) shade(tone, g.attributes.position.getY(i), i)
      tone.toArray(colors, i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
    return g
  }
  return {
    add,
    box: (color, x, y, z, w, h, d, turn) =>
      add(new T.BoxGeometry(w, h, d), color, { at: [x, y, z], turn }),
    tube: (color, x, y, z, r0, r1, h, sides = 7, turn) =>
      add(new T.CylinderGeometry(r1, r0, h, sides), color, { at: [x, y, z], turn }),
    ball: (color, x, y, z, w, h, d, detail = 1) =>
      add(new T.IcosahedronGeometry(0.5, detail), color, { at: [x, y, z], scale: [w, h, d] }),
    // A cylinder from one point to another.
    limb(color, a, b, r0, r1 = r0, sides = 6) {
      const from = new T.Vector3(...a),
        way = new T.Vector3(...b).sub(from),
        g = new T.CylinderGeometry(r1, r0, way.length(), sides).translate(0, way.length() / 2, 0)
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.clone().normalize()),
      )
      return add(g, color, { at: a })
    },
    finish() {
      const g = mergeGeometries(parts) ?? new T.BufferGeometry()
      for (const part of parts) part.dispose()
      return g
    },
  }
}
