import { catalog } from './assets.js'
import ambience from '../worlds/ambience.json'
import songs from '../worlds/music.json'
import { readForm } from '../worlds/format/generic.js'
import { platformStyles, propStyles, readMaterials, settingsType } from '../worlds/format/styles.js'
import {
  digs,
  flagsValid,
  guides,
  liquids,
  objectLimit,
  pathStyles,
  pickupSounds,
  strokes,
  tokens,
  zoneShapes,
} from '../worlds/format/format.js'
import { items } from '../player/equipment.js'
import { types } from '../player/powers.js'
import { hex } from '../worlds/format/hex.js'
import { brushLimits, targets, tipNames } from '../worlds/format/brush.js'
import { bottomLimits, mostPoints, pieceLimits, pieceShapes } from '../worlds/format/land-pieces.js'
import { strokeLimits } from '../worlds/format/mould.js'
import { effects, surfaces } from '../worlds/format/surfaces.js'
import { limits, shapes } from '../worlds/format/terrain.js'

// How much of each kind of drawing one scene can hold.
export const most = { brushes: 4000, volumes: 800 }
// The shapes collectibles can take. The first is whatever the world always had.
export const tokenShapes = ['Original', ...Object.values(tokens)]

export function blank() {
  return {
    version: 2,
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
    light: { sun: 1, fill: 1, mist: 1 },
    volume: songs.volume,
    loop: true,
    bookmarks: [],
  }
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

// Check a saved or imported draft of an original world or level before it's used.
export function validate({ draft, music }) {
  function check(ok) {
    if (!ok) throw Error('Invalid Skybound Studio file.')
  }
  const num = (v, max = 1500) => Number.isFinite(v) && Math.abs(v) <= max
  const tipped = (o) =>
    (o.tip === undefined || tipNames.includes(o.tip)) &&
    num(o.turn ?? 0, 3600) &&
    [o.stretch ?? 1, o.tall ?? 1].every((n) => num(n, 10) && n >= 0.1) &&
    [o.uneven ?? 0, o.jagged ?? 0].every((n) => num(n, 1) && n >= 0) &&
    num(o.seed ?? 0) &&
    (o.target === undefined || Object.hasOwn(targets, o.target))
  const xyz = (o) => num(o.x) && num(o.y) && num(o.z)
  check(draft?.version === 2 && Array.isArray(draft.objects) && draft.objects.length <= objectLimit)
  check(
    Array.isArray(draft.volumes) &&
      draft.volumes.length <= most.volumes &&
      draft.volumes.every(
        (o) =>
          (o.path
            ? o.path.length <= strokeLimits.points &&
              o.path.every((p) => p.length === 6 && p.every((n) => num(n))) &&
              num(o.strength, strokeLimits.strength[1]) &&
              num(o.hardness ?? 0, 0.95) &&
              (o.from === undefined || (o.from.length === 4 && o.from.every((v) => num(v))))
            : xyz(o)) &&
          digs.includes(o.mode) &&
          num(o.radius, brushLimits.dig[1]) &&
          o.radius >= 0.5 &&
          tipped(o),
      ),
  )
  check(
    draft.groups === undefined ||
      (draft.groups &&
        Object.values(draft.groups).every((name) => typeof name === 'string' && name.length <= 60)),
  )
  for (const zones of [draft.pois, draft.oob]) check(Array.isArray(zones) && zones.length <= 150)
  const areaIds = new Set()
  for (const o of [...draft.pois, ...draft.oob]) {
    check(
      xyz(o) &&
        typeof o.id === 'string' &&
        !areaIds.has(o.id) &&
        zoneShapes.includes(o.shape) &&
        [o.w, o.h, o.d].every((n) => num(n, 1200) && n > 0) &&
        num(o.yaw, 3600) &&
        typeof o.name === 'string' &&
        hex.test(o.color),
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
          pathStyles.includes(o.style) &&
          o.points.length >= 2 &&
          o.points.length <= 2000 &&
          o.points.every((p) => num(p.x) && num(p.z)) &&
          num(o.width, 120) &&
          o.width > 0 &&
          typeof o.name === 'string',
      ),
  )
  check(draft.ambience == null || Object.hasOwn(ambience.places, draft.ambience))
  check(draft.pickup == null || Object.hasOwn(pickupSounds, draft.pickup))
  // A track that has been deleted since gives way to the usual one.
  if (draft.track != null && !Object.hasOwn(songs.tracks, draft.track)) draft.track = null
  const { player } = draft
  check(
    player == null ||
      ([0, 1, 2, 3].includes(player.slots) &&
        Object.entries(player.badges ?? {}).every(
          ([kind, level]) => Object.hasOwn(types, kind) && [1, 2, 3].includes(level),
        ) &&
        Array.isArray(player.gear) &&
        player.gear.every((id) => Object.hasOwn(items, id))),
  )
  check(draft.sky && typeof draft.sky === 'object' && !Array.isArray(draft.sky))
  check(
    Array.isArray(draft.pools) &&
      draft.pools.length <= 100 &&
      draft.pools.every((b) => xyz(b) && liquids.includes(b.kind)),
  )
  const { shape, tint, size } = draft.style
  check(tokenShapes.includes(shape) && hex.test(tint) && num(size, 3) && size >= 0.25)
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
        [o.w, o.h, o.d].every((n) => num(n, 2000) && n > 0) &&
        (o.item === undefined || Object.hasOwn(items, o.item)) &&
        flagsValid(o),
    )
  }
  const ids = new Set()
  for (const o of draft.objects) {
    check(Object.hasOwn(catalog, o.kind) && typeof o.id === 'string' && !ids.has(o.id) && xyz(o))
    ids.add(o.id)
    check(
      [o.w, o.h, o.d].every((n) => num(n, o.kind === 'Terrain' ? 900 : 400) && n >= 0.1) &&
        num(o.yaw, 3600) &&
        num(o.pitch ?? 0, 3600) &&
        num(o.roll ?? 0, 3600),
    )
    check(hex.test(o.color))
    check(typeof o.name === 'string' && typeof o.solid === 'boolean')
    check(flagsValid(o))
    check(o.kind !== 'Gear crate' || Object.hasOwn(items, o.item))
    check(o.group === undefined || typeof o.group === 'string')
    check(o.effect == null || Object.hasOwn(effects, o.effect))
    check(o.sideColor == null || hex.test(o.sideColor))
    if (o.kind === 'Platform') {
      check(Object.hasOwn(platformStyles, o.style) && guides.includes(o.guides))
      check(hex.test(o.ink) && Array.isArray(o.arrows) && o.arrows.length <= 24)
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
            hex.test(a.color),
        ),
      )
    }
    if (o.kind === 'Prop') check(Object.hasOwn(propStyles, o.style))
    if (o.form) o.form = readForm(settingsType(o), o.form, 'piece', () => check(false))
    check(o.material == null || Object.hasOwn(surfaces, o.material))
    if (['Platform', 'Prop'].includes(o.kind)) {
      check(o.sides == null || Object.hasOwn(surfaces, o.sides))
      o.materials = readMaterials(o, o.materials, 'piece', () => check(false))
    }
    if (o.kind === 'Land') {
      check(Object.hasOwn(pieceShapes, o.shape))
      for (const [key, [min, max]] of Object.entries(pieceLimits))
        check(o[key] === undefined || (num(o[key], max) && o[key] >= min))
      check(o.liquid == null || liquids.includes(o.liquid))
      check(num(o.leanX ?? 0, 400) && num(o.leanZ ?? 0, 400) && num(o.seed ?? 1, 1e4))
      check((o.points ?? []).length <= mostPoints)
      for (const p of [...(o.points ?? []), o.grain ?? []])
        check(Array.isArray(p) && p.every((n) => num(n, 3000)))
      check(o.surface === 'ground' || Object.hasOwn(surfaces, o.surface))
      check(o.sides === 'auto' || Object.hasOwn(surfaces, o.sides))
      for (const [key, [min, max]] of Object.entries(bottomLimits))
        check(o[key] == null || (num(o[key], max) && o[key] >= min))
      check(num(o.tipX ?? 0, 400) && num(o.tipZ ?? 0, 400))
      check((o.lowSurface ?? 'auto') === 'auto' || Object.hasOwn(surfaces, o.lowSurface))
    }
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
  check(Array.isArray(draft.brushes) && draft.brushes.length <= most.brushes)
  for (const b of draft.brushes)
    check(
      (b.path
        ? Array.isArray(b.path) &&
          b.path.length > 0 &&
          b.path.every((p) => num(p[0]) && num(p[1])) &&
          num(b.y ?? 0) &&
          num(b.end ?? 0)
        : xyz(b)) &&
        num(b.radius, 200) &&
        b.radius >= 0.5 &&
        num(b.strength, 60) &&
        tipped(b) &&
        (b.hardness === undefined || (num(b.hardness, 0.95) && b.hardness >= 0)) &&
        strokes.includes(b.mode),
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
