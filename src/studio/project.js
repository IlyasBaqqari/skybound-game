import { catalog, guideStyles, newArrow } from '../worlds/format/assets.js'
import { readForm } from '../worlds/format/generic.js'
import { platformStyles, propStyles, settingsType } from '../worlds/format/styles.js'
import { objectLimit } from '../worlds/format/format.js'
import { brushLimits, tipNames } from '../worlds/format/brush.js'
import { effects, surfaces } from '../worlds/format/surfaces.js'
import { limits, shapes } from '../worlds/format/terrain.js'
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
    oob: [],
    volumes: [],
    sky: {},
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
  const tipped = (o) =>
    (o.tip === undefined || tipNames.includes(o.tip)) &&
    num(o.turn ?? 0, 3600) &&
    [o.stretch ?? 1, o.tall ?? 1].every((n) => num(n, 10) && n >= 0.1) &&
    [undefined, 'both', 'ground', 'shapes'].includes(o.target)
  const xyz = (o) => num(o.x) && num(o.y) && num(o.z)
  check(draft.version === 1 && Array.isArray(draft.objects) && draft.objects.length <= objectLimit)
  draft.edits ??= {}
  draft.paths ??= []
  draft.pois ??= []
  draft.oob ??= []
  draft.volumes ??= []
  check(
    Array.isArray(draft.volumes) &&
      draft.volumes.length <= 800 &&
      draft.volumes.every(
        (o) =>
          xyz(o) &&
          ['Dig', 'Grow'].includes(o.mode) &&
          num(o.radius, brushLimits.dig[1]) &&
          o.radius >= 0.5 &&
          tipped(o),
      ),
  )
  for (const zones of [draft.pois, draft.oob]) check(Array.isArray(zones) && zones.length <= 150)
  const areaIds = new Set()
  for (const o of [...draft.pois, ...draft.oob]) {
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
          num(o.width, 120) &&
          o.width > 0 &&
          typeof o.name === 'string',
      ),
  )
  draft.sky ??= {}
  check(typeof draft.sky === 'object' && !Array.isArray(draft.sky))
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
      [o.w, o.h, o.d].every((n) => num(n, o.kind === 'Terrain' ? 900 : 400) && n >= 0.1) &&
        num(o.yaw, 3600) &&
        num(o.pitch ?? 0, 3600) &&
        num(o.roll ?? 0, 3600),
    )
    check(
      Number.isInteger(o.parts) && o.parts > 0 && o.parts <= 48 && /^#[0-9a-f]{6}$/i.test(o.color),
    )
    check(typeof o.name === 'string' && typeof o.solid === 'boolean')
    check(o.group === undefined || typeof o.group === 'string')
    check(o.effect == null || Object.hasOwn(effects, o.effect))
    for (const key of ['bark', 'roof', 'glass', 'sideColor'])
      if (o[key] != null) check(/^#[0-9a-f]{6}$/i.test(o[key]))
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
    if (o.form) o.form = readForm(settingsType(o), o.form, 'piece', () => check(false))
    check(o.material == null || Object.hasOwn(surfaces, o.material))
    if (o.kind === 'Terrain') {
      check(Object.hasOwn(shapes, o.shape))
      for (const key of ['surface', 'sides', 'capSurface'])
        check(
          o[key] == null || ['ground', 'auto'].includes(o[key]) || Object.hasOwn(surfaces, o[key]),
        )
      for (const key of [...Object.keys(limits), 'seed', 'bumps'])
        check(o[key] === undefined || num(o[key], 1e4))
    }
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
        num(b.radius, 200) &&
        b.radius >= 0.5 &&
        num(b.strength, 60) &&
        tipped(b) &&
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
