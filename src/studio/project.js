import { catalog, guideStyles, newArrow } from './catalog.js'
import { platformStyles, propStyles } from './styles.js'
import * as T from 'three'
export function blank() {
  return {
    version: 1,
    objects: [],
    edits: {},
    style: { shape: 'Original', tint: '#ffffff', size: 1 },
    brushes: [],
    pools: [],
    paths: [],
    pois: [],
    volumes: [],
    light: { sun: 2.1, fill: 1.85, mist: 1 },
    volume: 0.45,
    loop: true,
    bookmarks: [],
  }
}
export async function database() {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('skybound-studio', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('drafts')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const storeDraft = (key, value) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', value ? 'readwrite' : 'readonly')
      const store = tx.objectStore('drafts')
      const req = value ? store.put(value, key) : store.get(key)
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
  storeDraft.remove = (key) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite')
      tx.objectStore('drafts').delete(key)
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
  storeDraft.keys = () =>
    new Promise((resolve, reject) => {
      const req = db.transaction('drafts').objectStore('drafts').getAllKeys()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  return storeDraft
}
export function readAudio(file) {
  if (file.size > 32 * 1024 * 1024) throw Error('Choose a track under 32 MB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const a = new Audio()
      a.onloadedmetadata = () => resolve({ name: file.name, url: reader.result })
      a.onerror = () => reject(Error('This browser cannot play that track.'))
      a.src = reader.result
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// The first platform editor had three plain shapes and one row of arrows.
function upgradePlatform(o) {
  o.style = { Rectangle: 'block', Round: 'round', Octagon: 'octagon' }[o.profile]
  const row = Math.max(0, Math.min(4, Math.round(o.arrows) || 0)),
    a = T.MathUtils.degToRad(o.heading || 0)
  o.arrows = Array.from({ length: row }, (_, i) => {
    const v = (i - (row - 1) / 2) * 0.16
    return {
      ...newArrow(),
      x: T.MathUtils.clamp((o.across || 0) + v * Math.sin(a), -0.5, 0.5),
      z: T.MathUtils.clamp((o.offset || 0) + v * Math.cos(a), -0.5, 0.5),
      angle: ((-(o.heading || 0) % 360) + 360) % 360,
      color: o.ink,
    }
  })
  for (const k of ['profile', 'finish', 'heading', 'offset', 'across']) delete o[k]
}
// Areas began as a radius with no height limit. Keep what they covered.
function upgradeArea(o) {
  if (o.shape) return
  Object.assign(o, {
    id: crypto.randomUUID(),
    shape: 'circle',
    y: o.y - 60,
    w: o.radius * 2,
    h: 260,
    d: o.radius * 2,
    yaw: 0,
  })
  delete o.radius
  delete o.count
}

export function validate({ draft, music }) {
  function check(ok) {
    if (!ok) throw Error('Invalid Skybound Studio file.')
  }
  const num = (v, max = 1500) => Number.isFinite(v) && Math.abs(v) <= max
  const xyz = (o) => num(o.x) && num(o.y) && num(o.z)
  check(draft.version === 1 && Array.isArray(draft.objects) && draft.objects.length <= 1500)
  draft.edits ??= {}
  draft.paths ??= []
  draft.pois ??= []
  draft.volumes ??= []
  check(
    Array.isArray(draft.volumes) &&
      draft.volumes.length <= 800 &&
      draft.volumes.every(
        (o) => xyz(o) && ['Dig', 'Grow'].includes(o.mode) && num(o.radius, 16) && o.radius >= 1,
      ),
  )
  check(Array.isArray(draft.pois) && draft.pois.length <= 150)
  const areaIds = new Set()
  for (const o of draft.pois) {
    upgradeArea(o)
    check(
      xyz(o) &&
        typeof o.id === 'string' &&
        !areaIds.has(o.id) &&
        ['box', 'circle', 'polygon'].includes(o.shape) &&
        [o.w, o.h, o.d].every((n) => num(n, 1200) && n > 0) &&
        num(o.yaw, 3600) &&
        typeof o.name === 'string' &&
        /^#[\da-f]{6}$/i.test(o.color),
    )
    areaIds.add(o.id)
    if (o.shape === 'polygon')
      check(
        Array.isArray(o.points) &&
          o.points.length >= 3 &&
          o.points.length <= 200 &&
          o.points.every(([u, v]) => num(u, 0.51) && num(v, 0.51)),
      )
  }
  check(
    Array.isArray(draft.paths) &&
      draft.paths.length <= 500 &&
      draft.paths.every(
        (o) =>
          Array.isArray(o.points) &&
          typeof o.id === 'string' &&
          ['Road', 'Trail', 'Gravel', 'Sand', 'Stone', 'Dirt'].includes(o.style) &&
          o.points.length >= 2 &&
          o.points.length <= 2000 &&
          o.points.every((p) => num(p.x) && num(p.z)) &&
          num(o.width, 40) &&
          o.width > 0 &&
          typeof o.name === 'string',
      ),
  )
  draft.pools ??= []
  // Older Studio drafts stored elliptical overlays as props. Retain the
  // original fill height and anchor without silently excavating the land.
  for (const o of draft.objects)
    if (['Water', 'Lava'].includes(o.kind))
      draft.pools.push({ kind: o.kind, x: o.x, z: o.z, y: o.y + o.h })
  draft.objects = draft.objects.filter((o) => !['Water', 'Lava'].includes(o.kind))
  check(
    Array.isArray(draft.pools) &&
      draft.pools.length <= 100 &&
      draft.pools.every((b) => xyz(b) && ['Water', 'Lava'].includes(b.kind)),
  )
  draft.style ??= blank().style
  const { shape, tint, size } = draft.style
  check(
    ['Original', 'Ring', 'Coin', 'Slice'].includes(shape) &&
      /^#[0-9a-f]{6}$/i.test(tint) &&
      num(size, 3) &&
      size >= 0.25,
  )
  check(draft.edits && typeof draft.edits === 'object' && !Array.isArray(draft.edits))
  for (const [id, o] of Object.entries(draft.edits)) {
    check(
      o.id === id &&
        o.native === true &&
        xyz(o) &&
        typeof o.name === 'string' &&
        num(o.pitch ?? 0, 3600) &&
        num(o.roll ?? 0, 3600) &&
        num(o.yaw, 3600) &&
        [o.w, o.h, o.d].every((n) => num(n, 2000) && n > 0),
    )
  }
  const ids = new Set()
  for (const o of draft.objects) {
    if (o.kind === 'Token') {
      o.kind = 'Collectible'
      o.name = o.name.replace(/^Token/, 'Collectible')
      o.w = o.d = o.h = 1
    }
    check(Object.hasOwn(catalog, o.kind) && typeof o.id === 'string' && !ids.has(o.id) && xyz(o))
    ids.add(o.id)
    check(
      [o.w, o.h, o.d].every((n) => num(n, 150) && n >= 0.1) &&
        num(o.yaw, 3600) &&
        num(o.pitch ?? 0, 3600) &&
        num(o.roll ?? 0, 3600),
    )
    check(
      Number.isInteger(o.parts) && o.parts > 0 && o.parts <= 48 && /^#[0-9a-f]{6}$/i.test(o.color),
    )
    check(typeof o.name === 'string' && typeof o.solid === 'boolean')
    for (const key of ['bark', 'roof', 'glass'])
      if (o[key] !== undefined) check(/^#[0-9a-f]{6}$/i.test(o[key]))
    if (o.layers !== undefined) check(Number.isInteger(o.layers) && o.layers >= 2 && o.layers <= 7)
    if (o.fronds !== undefined) check(Number.isInteger(o.fronds) && o.fronds >= 3 && o.fronds <= 16)
    if (o.glow !== undefined) check(num(o.glow, 3))
    if (o.kind === 'Platform') {
      if (o.profile) upgradePlatform(o)
      check(Object.hasOwn(platformStyles, o.style) && guideStyles.includes(o.guides))
      check(/^#[0-9a-f]{6}$/i.test(o.ink) && Array.isArray(o.arrows) && o.arrows.length <= 24)
      check(o.paint === undefined || (Number.isInteger(o.paint) && o.paint >= 0 && o.paint < 8))
      check(
        o.arrows.every(
          (a) =>
            num(a.x, 0.5) &&
            num(a.z, 0.5) &&
            num(a.angle, 360) &&
            num(a.size, 4) &&
            a.size >= 0.25 &&
            [1, 2, 3].includes(a.count) &&
            /^#[0-9a-f]{6}$/i.test(a.color),
        ),
      )
    }
    if (o.kind === 'Prop') check(Object.hasOwn(propStyles, o.style))
    if (o.kind === 'Replica')
      check(
        o.model &&
          o.model.position?.length > 0 &&
          o.model.position.length <= 900000 &&
          o.model.position.length % 9 === 0 &&
          o.model.color?.length === o.model.position.length &&
          o.model.position.every((v) => num(v, 100)) &&
          o.model.color.every((v) => num(v, 10)),
      )
  }
  check(Array.isArray(draft.brushes) && draft.brushes.length <= 4000)
  for (const b of draft.brushes)
    check(
      xyz(b) &&
        num(b.radius, 60) &&
        b.radius >= 1 &&
        num(b.strength, 12) &&
        (b.hardness === undefined || (num(b.hardness, 0.95) && b.hardness >= 0)) &&
        ['Raise', 'Lower', 'Flatten', 'Smooth', 'Restore', 'Plateau', 'Excavate'].includes(b.mode),
    )
  check(
    Array.isArray(draft.bookmarks) &&
      draft.bookmarks.length <= 20 &&
      draft.bookmarks.every((b) => xyz(b.eye) && xyz(b.target)),
  )
  const l = draft.light
  check(
    [l.sun, l.fill, l.mist].every((n) => num(n, 10) && n >= 0) &&
      num(draft.volume, 1) &&
      draft.volume >= 0 &&
      typeof draft.loop === 'boolean',
  )
  check(
    !music ||
      (typeof music.name === 'string' &&
        typeof music.url === 'string' &&
        /^data:audio\/[\w.+-]+;base64,/.test(music.url)),
  )
  return { draft, music }
}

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

export function sculpt(surface, mesh, original, brushes, incremental = false) {
  const { grid, heights } = surface
  const { xGrid, zGrid, stride } = grid
  const g = mesh.geometry,
    p = g.attributes.position
  let shoreline = false
  if (!incremental) heights.set(original)
  for (const b of brushes) {
    const i0 = Math.max(1, cell(xGrid, b.x - b.radius)),
      i1 = Math.min(stride - 2, cell(xGrid, b.x + b.radius) + 1)
    const j0 = Math.max(1, cell(zGrid, b.z - b.radius)),
      j1 = Math.min(zGrid.length - 2, cell(zGrid, b.z + b.radius) + 1)
    const start = (j0 - 1) * stride
    const prior = b.mode === 'Smooth' ? heights.subarray(start, (j1 + 2) * stride) : null
    const smoothed = prior ? [] : null
    for (let j = j0; j <= j1; j++) {
      const dz = zGrid[j] - b.z
      if (Math.abs(dz) > b.radius) continue
      for (let i = i0; i <= i1; i++) {
        const r = Math.hypot(xGrid[i] - b.x, dz) / b.radius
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
    if (incremental)
      for (let j = j0; j <= j1; j++) {
        for (let i = j * stride + i0; i <= j * stride + i1; i++) p.setY(i, heights[i])
        p.addUpdateRange((j * stride + i0) * 3, (i1 - i0 + 1) * 3)
      }
  }
  // Landscape uses flat shading (normal from fragment derivatives).
  if (!incremental) {
    p.clearUpdateRanges()
    for (let i = 0; i < p.count; i++) p.setY(i, heights[i])
  }
  p.needsUpdate = true
  mesh.frustumCulled = false
  return shoreline
}
