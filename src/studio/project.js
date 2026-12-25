import { catalog } from './catalog.js'
export function blank() {
  return {
    version: 1,
    objects: [],
    edits: {},
    style: { shape: 'Original', tint: '#ffffff', size: 1 },
    brushes: [],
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
  return (key, value) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', value ? 'readwrite' : 'readonly')
      const store = tx.objectStore('drafts')
      const req = value ? store.put(value, key) : store.get(key)
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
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

export function validate({ draft, music }) {
  function check(ok) {
    if (!ok) throw Error('Invalid Skybound Studio file.')
  }
  const num = (v, max = 1500) => Number.isFinite(v) && Math.abs(v) <= max
  const xyz = (o) => num(o.x) && num(o.y) && num(o.z)
  check(draft.version === 1 && Array.isArray(draft.objects) && draft.objects.length <= 1500)
  draft.edits ??= {}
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
        (!o.solid || o.yaw % 90 === 0),
    )
    check(
      Number.isInteger(o.parts) && o.parts > 0 && o.parts <= 48 && /^#[0-9a-f]{6}$/i.test(o.color),
    )
    check(typeof o.name === 'string' && typeof o.solid === 'boolean')
  }
  check(Array.isArray(draft.brushes) && draft.brushes.length <= 500)
  for (const b of draft.brushes)
    check(
      xyz(b) &&
        num(b.radius, 60) &&
        b.radius >= 1 &&
        num(b.strength, 12) &&
        (b.hardness === undefined || (num(b.hardness, 0.95) && b.hardness >= 0)) &&
        ['Raise', 'Lower', 'Flatten', 'Smooth', 'Restore', 'Plateau'].includes(b.mode),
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

// Reapply a short, ordered list to the original grid, not to yesterday's result.
export function sculpt(surface, mesh, original, brushes, incremental = false) {
  const { grid, heights } = surface
  const { xGrid, zGrid, stride } = grid
  if (!incremental) heights.set(original)
  for (const b of brushes) {
    const prior = b.mode === 'Smooth' ? heights.slice() : null
    for (let j = 1; j < zGrid.length - 1; j++) {
      const dz = zGrid[j] - b.z
      if (Math.abs(dz) > b.radius) continue
      for (let i = 1; i < stride - 1; i++) {
        const r = Math.hypot(xGrid[i] - b.x, dz) / b.radius
        if (r >= 1) continue
        const idx = i + j * stride
        const edge = Math.max(0, (r - (b.hardness || 0)) / (1 - (b.hardness || 0)))
        const weight = 1 - edge * edge * (3 - 2 * edge)
        let delta = b.mode === 'Lower' ? -b.strength : b.strength
        if (b.mode === 'Flatten') delta = b.y - heights[idx]
        if (b.mode === 'Plateau') delta = b.y + b.strength - heights[idx]
        if (b.mode === 'Restore') delta = original[idx] - heights[idx]
        if (prior)
          delta =
            (prior[idx - 1] + prior[idx + 1] + prior[idx - stride] + prior[idx + stride]) / 4 -
            prior[idx]
        heights[idx] += weight * delta
      }
    }
  }
  const g = mesh.geometry,
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, heights[i])
  p.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
}
