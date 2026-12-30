import * as T from 'three'
import { matter, of } from '../../core/art.js'
import { createGeometry } from '../../core/geometry.js'
import { createPlatforms } from '../shared/platforms.js'
import { makeBalloon } from '../shared/balloon.js'
import { createFlora } from '../shared/flora.js'
import { createRoads } from '../highland-park/roads.js'
import { createLandmarks } from '../highland-park/landmarks.js'
import { createSettlements } from '../highland-park/settlements.js'
import { createRiftSite } from '../saffron-rift/construction.js'
import { createIslandKit } from '../solara-isles/construction.js'
import { hue } from '../solara-isles/palette.js'
import { bent, deform } from './deform.js'
import {
  buildGeneric,
  buildSolidPlatform,
  dyedParts,
  partKeys,
  partsOfType,
  types,
} from './generic.js'
import { coat, coatParts } from './materials.js'
import { dress, join, paintFor } from './shading.js'
import { surfaces } from './surfaces.js'

// Every style calls the builder that made it in the game. A stand-in site at
// the origin with level ground replaces the world, so new pieces and originals
// can't drift apart.
const wood = 0x7d5539,
  plank = 0xc29a68,
  stone = 0xa09a90,
  cream = 0xf7e7c8
const geometry = createGeometry(),
  plantModel = createFlora(geometry)
export const paints = Array.from({ length: 8 }, (_, i) => '#' + new T.Color(hue(i)).getHexString())

function site() {
  const blocks = new T.Group(),
    platforms = [],
    height = () => 0,
    session = { mode: 0 },
    region = {},
    collections = { areas: [], trails: {}, regions: [] },
    surface = { height },
    none = () => {}
  const decks = createPlatforms({
    region,
    collections,
    session,
    world: blocks,
    rings: [],
    platforms,
    geometry: { ...geometry, rand: () => session.paint ?? 0 },
    blocks,
    wood,
    plank,
    stone,
    cream,
  })
  const shared = {
    blocks,
    platforms,
    geometry,
    region,
    collections,
    surface,
    decks,
    wood,
    plank,
    cream,
    practice: none,
  }
  const kit = { ...geometry, blocks, platforms, height, practice: none, coin: none, slice: none }
  return {
    blocks,
    session,
    decks,
    highland: () => ({
      ...createRoads(shared),
      ...createLandmarks(shared),
      ...createSettlements(shared),
    }),
    rift: () => createRiftSite(kit, 0),
    isles: () => createIslandKit(kit),
  }
}

export const platformStyles = {}
export const propStyles = {}
function platform(group, world, id, name, size, build, options = {}) {
  const [w, h, d] = size
  platformStyles[id] = { group, world, name, w, h, d, build, kind: 'rock', ...options }
}
const H = 'Highland Park',
  R = 'Saffron Rift',
  S = 'Solara Isles',
  open = { kind: 'bridge', open: 0.7 }

const deck = (kind) => (s, o) => s.decks.platform(0, o.h, 0, o.w, o.d, kind, false, 0)
platform('Decks', H, 'deck', 'Timber deck', [5, 1.4, 5], deck('deck'), { kind: 'deck' })
platform('Decks', H, 'crate', 'Supply crate', [4, 2, 4], deck('crate'), { kind: 'crate' })
platform('Decks', H, 'pad', 'Launch pad', [5, 1.4, 5], deck('pad'), { kind: 'pad' })
platform('Decks', H, 'check', 'Checkpoint gate', [7, 1.4, 7], deck('check'), {
  kind: 'deck',
  only: 'checkpoint',
})
platform('Decks', H, 'finish', 'Finish gate', [7, 1.4, 7], deck('finish'), {
  kind: 'deck',
  only: 'level',
})

platform('Bridges', H, 'bridge', 'Plank bridge', [5, 3, 9], deck('bridge'), open)
platform('Bridges', H, 'log', 'Log crossing', [6, 2.4, 6.5], deck('log'), open)
platform(
  'Bridges',
  H,
  'footbridge',
  'Railed footbridge',
  [5, 2, 16],
  (s, o) => s.highland().footbridge(0, 0, o.w, o.d, o.h),
  open,
)
platform(
  'Bridges',
  H,
  'road',
  'Road bridge',
  [30, 4, 8],
  (s, o) => {
    s.highland().roadBridge(0, 0, o.h, o.w)
    s.blocks.scale.z = o.d / 8
  },
  open,
)
const speedway =
  (kind, i = 0) =>
  (s, o) => {
    const across = o.w > o.d
    s.highland().speedwayDeck({
      x: 0,
      y: o.h,
      z: 0,
      across,
      length: across ? o.w : o.d,
      width: across ? o.d : o.w,
      kind,
      i,
      index: 0,
    })
  }
platform('Bridges', H, 'speed-pier', 'Speedway pier', [8, 3, 12], speedway('pier', 1), open)
platform('Bridges', H, 'speed-log', 'Speedway logs', [8, 3, 12], speedway('log'), open)
platform('Bridges', H, 'speed-arch', 'Stone viaduct', [8, 7, 12], speedway('arch'), {
  kind: 'bridge',
  open: 1.4,
})

const rock = (mode) => (s, o) => {
  s.session.mode = mode
  s.decks.platform(0, o.h, 0, o.w, o.d, 'rock', false, 0)
  // Course piers continue below the riverbed. Placed pieces stop at their base.
  if (mode) {
    const g = s.blocks.children[0]
    g.remove(...g.children.slice(0, 2))
  }
}
platform('Rocks and islands', H, 'rock', 'Grass rock', [6, 3, 6], rock(0))
platform('Rocks and islands', 'Levels', 'desert', 'Desert rock', [6, 3, 6], rock(2))
platform('Rocks and islands', 'Levels', 'snow', 'Snow rock', [6, 3, 6], rock(3))
platform('Rocks and islands', H, 'alpine', 'Alpine summit', [6, 7, 6], deck('alpine'))
const lake = (isle) => (s, o) => {
  const kit = s.highland(),
    h = Math.max(2.3, o.h)
  const p = kit.lakeRock(0, h + 3, 0, isle)
  if (isle) kit.lakeBushes(0, h + 3, 0)
  s.blocks.scale.set(o.w / p.w, o.h / h, o.d / p.d)
  s.blocks.position.y = -3 * (o.h / h)
}
platform('Rocks and islands', H, 'lake', 'Lake stone', [5.2, 3.5, 5.2], lake(false))
platform('Rocks and islands', H, 'islet', 'Grass islet', [6.5, 3.5, 6.5], lake(true))
platform('Rocks and islands', H, 'speed-isle', 'Speedway island', [9, 4, 12], speedway('isle'))
const rift = (style) => (s, o) => s.rift().pad(0, 0, o.h, o.w, style, o.d, false)
platform('Rocks and islands', R, 'pillar', 'Canyon pillar', [7, 7, 7], rift('rock'))
platform('Rocks and islands', R, 'salt', 'Salt chimney', [7, 7, 7], rift('salt'))
const isles = (style) => (s, o) => {
  const c = new T.Color(paints[o.paint ?? 1]).getHex()
  s.isles().deck(0, o.h, 0, o.w, style, o.paint ?? 1, c)
  s.blocks.scale.z = o.d / o.w
}
const painted = { paint: 1 }
platform('Rocks and islands', S, 'cliff', 'Basalt shelf', [7, 6, 7], isles('cliff'), painted)
platform('Rocks and islands', S, 'coral', 'Coral stack', [7, 4, 7], isles('coral'), painted)

platform('Stonework', H, 'masonry', 'Castle block', [6, 6, 6], deck('masonry'), { kind: 'masonry' })
platform('Stonework', H, 'ruin', 'Ruined columns', [8, 6, 8], deck('ruin'), {
  kind: 'bridge',
  open: 1.5,
})
platform('Stonework', R, 'terrace', 'Desert terrace', [7, 6, 7], rift('masonry'), {
  kind: 'masonry',
})
platform(
  'Stonework',
  R,
  'wallrun',
  'Wall-run wall',
  [3, 9, 24],
  (s, o) => s.rift().wall(0, 0, o.h, o.w, o.d),
  { kind: 'masonry', striped: true },
)
platform('Stonework', S, 'temple', 'Temple stone', [7, 5, 7], isles('temple'), painted)

platform(
  'Rooftops',
  H,
  'house',
  'Townhouse',
  [10, 7, 9.5],
  (s, o) => {
    s.session.paint = ((o.paint ?? 0) % 4) / 4 + 0.01
    s.decks.platform(0, o.h, 0, o.w, o.d, 'house', false, 0)
  },
  { kind: 'house', paint: 0, paints: ['#f0cf98', '#e8a884', '#f6e6c6', '#df9a78'] },
)
platform('Rooftops', R, 'roof', 'Bazaar rooftop', [9, 7, 9], rift('roof'), { kind: 'house' })
platform('Rooftops', S, 'beach', 'Beach house', [9, 8, 9], isles('house'), {
  kind: 'house',
  paint: 3,
})

platform('Bridges', R, 'timber', 'Desert timber bridge', [7, 4, 7], rift('timber'), open)
platform('Bridges', R, 'span', 'Tiled span', [8, 4, 12], rift('span'), open)

platform('Piers and floats', S, 'pier', 'Pier', [7.6, 3, 7.6], isles('pier'), {
  ...open,
  paint: 1,
})
platform('Piers and floats', S, 'gallery', 'Gallery', [7.6, 1, 7.6], isles('gallery'), {
  kind: 'bridge',
  paint: 4,
})
const float = { kind: 'bridge', paint: 0 }
platform('Piers and floats', S, 'raft', 'Raft', [7, 1.6, 7], isles('raft'), float)
platform('Piers and floats', S, 'barge', 'Barge', [8, 1.6, 8], isles('barge'), float)
platform('Piers and floats', S, 'drum', 'Drum buoy', [7, 2, 7], isles('drum'), float)

const plain = (shape) => (s, o) => {
  const c = new T.Color(o.color ?? '#d5a578').getHex()
  if (shape === 'Rectangle') of('paint', geometry.box(s.blocks, c, 0, o.h / 2, 0, o.w, o.h, o.d))
  else {
    const body = new T.CylinderGeometry(0.5, 0.5, o.h, shape === 'Round' ? 40 : 8)
    of('paint', geometry.mesh(s.blocks, body, c, 0, o.h / 2, 0)).scale.set(o.w, 1, o.d)
  }
}
const custom = { kind: 'deck', tint: true }
platform('Plain shapes', 'Any', 'block', 'Block', [6, 1, 6], plain('Rectangle'), custom)
platform('Plain shapes', 'Any', 'round', 'Round', [6, 1, 6], plain('Round'), {
  ...custom,
  round: true,
})
platform('Plain shapes', 'Any', 'octagon', 'Octagon', [6, 1, 6], plain('Octagon'), custom)

// The blank platform. Its settings shape it.
platform('Adjustable', 'Any', 'any-platform', 'Platform', types.platform.size, null, {
  ...custom,
  type: 'platform',
})

function markings(o, blocks) {
  const { w, h, d } = o
  const y = h + 0.075
  // Positions follow the deck. Size and shape stay fixed however it is pulled.
  for (const a of o.arrows ?? []) {
    const g = geometry.group(blocks, a.x * w, y, a.z * d)
    g.rotation.y = -T.MathUtils.degToRad(a.angle)
    g.scale.set(a.size, 1, a.size)
    const color = new T.Color(a.color).getHex()
    for (let i = 0; i < a.count; i++)
      geometry.chevron(g, color, 0, (i - (a.count - 1) / 2) * 0.95 - 0.3, 0.54, 1.42, 0.055, 0.38)
  }
  const ink = new T.Color(o.ink ?? '#fff3cd').getHex()
  const bar = (x, y, z, w, h, d) => of('paint', geometry.box(blocks, ink, x, y, z, w, h, d))
  if (o.guides === 'Sides' || o.guides === 'Border')
    for (const k of [-1, 1]) {
      bar(k * (w / 2 - 0.35), y, 0, 0.22, 0.05, d - 0.5)
      if (o.guides === 'Border') bar(0, y, k * (d / 2 - 0.35), w - 0.92, 0.05, 0.22)
    }
  if (o.guides === 'Launch')
    for (const k of [-1, 1]) {
      if (w > d) bar(k * (w / 2 - 1.2), y, 0, 0.22, 0.05, d * 0.63)
      else bar(0, y, k * (d / 2 - 1.2), w * 0.63, 0.05, 0.22)
    }
  if (o.guides === 'Wall run') {
    const along = Math.max(w, d),
      n = Math.max(1, Math.round(along / 3.6)),
      row = Math.max(h * 0.3, h - 6.4),
      { hollow = 0, arc = 360 } = o.form ?? {}
    // Part of a ring is marked along its curve, inside and out.
    if (hollow && arc < 360) {
      const sweep = T.MathUtils.degToRad(arc)
      for (const edge of [hollow, 1]) {
        const reach = (edge * along) / 2,
          count = Math.max(1, Math.round((sweep * reach) / 1.8))
        for (let i = 0; i < count; i++) {
          const a = ((i + 0.5) / count) * sweep,
            length = (sweep * reach) / count - (i % 2 ? 0.28 : 0)
          of(
            'paint',
            geometry.box(
              blocks,
              ink,
              (Math.sin(a) * edge * w) / 2,
              row,
              (-Math.cos(a) * edge * d) / 2,
              length,
              0.44,
              0.15,
            ),
          ).rotation.y = -a
        }
      }
      return
    }
    for (const k of [-1, 1])
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n - 0.5) * along,
          length = along / n - 0.28
        if (w > d) bar(t, row, k * (d / 2 + 0.03), length, 0.44, 0.15)
        else bar(k * (w / 2 + 0.03), row, t, 0.15, 0.44, length)
      }
  }
}
// One model from everything a builder made, wherever it moved or stretched the group.
function bake(blocks) {
  blocks.updateMatrix()
  return geometry.shape(blocks).applyMatrix4(blocks.matrix)
}
// The game's own models don't name their parts, but they do say what each is made of.
const partOfMatter = {}
for (const [name, n] of Object.entries(matter))
  partOfMatter[n] = { blade: 'leaf', grass: 'turf' }[name] ?? name
const keysByMatter =
  ({ matter: kinds }) =>
  (i) =>
    partOfMatter[kinds.getX(i)]
const partNames = {
  wood: 'Timber',
  stone: 'Stone',
  plaster: 'Light parts',
  tiles: 'Roof tiles',
  paint: 'Painted parts',
  metal: 'Metal',
  leaf: 'Leaves',
  turf: 'Details',
  crystal: 'Crystal',
}
const partNamesIn = {
  Rooftops: { plaster: 'Walls' },
  Landmarks: { plaster: 'Walls' },
  'Rocks and islands': { turf: 'Grass' },
}
const found = new Map()
// What a model is made of, leaving out anything too small to notice.
function partsOfModel(id, group, model) {
  if (!found.has(id)) {
    const { position, matter: kinds } = model.attributes,
      { index } = model,
      at = (n) => (index ? index.getX(n) : n),
      areas = {},
      [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
    let whole = 0
    for (let n = 0; n < (index ?? position).count; n += 3) {
      a.fromBufferAttribute(position, at(n))
      b.fromBufferAttribute(position, at(n + 1)).sub(a)
      c.fromBufferAttribute(position, at(n + 2)).sub(a)
      const area = b.cross(c).length(),
        key = partOfMatter[kinds.getX(at(n))]
      areas[key] = (areas[key] ?? 0) + area
      whole += area
    }
    const names = { ...partNames, ...partNamesIn[group] },
      parts = Object.keys(names).filter((key) => areas[key] > whole * 0.03)
    found.set(id, parts.length > 1 ? parts.map((key) => ({ key, name: names[key] })) : [])
  }
  return found.get(id)
}
// The parts of a piece that can each have a material. There are none when it is all one thing.
export function partsOf(o) {
  if (o.kind === 'Platform') {
    const { tint, group, w, h, d, paint } = platformStyles[o.style]
    if (tint) return []
    const id = 'platform ' + o.style
    if (found.has(id)) return found.get(id)
    const { geometry } = buildPlatform({ style: o.style, w, h, d, paint })
    partsOfModel(id, group, geometry)
    geometry.dispose()
    return found.get(id)
  }
  const { type, group } = propStyles[o.style]
  if (!type) return partsOfModel(o.style, group, original(o).geometry)
  const parts = partsOfType(type, o.form)
  return parts.length > 1 ? parts : []
}
// Check materials written by hand, and say exactly what is wrong.
export function readMaterials(o, materials, where, bad) {
  if (materials === undefined || materials === null) return undefined
  const known = partsOf(o).map(({ key }) => key),
    kept = {}
  for (const [key, id] of Object.entries(materials))
    if (!known.includes(key))
      bad(
        where + ' materials.' + key,
        known.length ? 'is not a part of this piece. It has ' + known.join(', ') : 'has no parts',
      )
    else if (!Object.hasOwn(surfaces, id))
      bad(where + ' materials.' + key, 'must be one of ' + Object.keys(surfaces).join(', '))
    else kept[key] = id
  return Object.keys(kept).length ? kept : undefined
}
// Built in metres with its base at the origin and its deck at o.h.
export function buildPlatform(o) {
  const { build, tint, type } = platformStyles[o.style]
  let body
  if (type) {
    const color = new T.Color(o.color === '#ffffff' ? '#d5a578' : o.color)
    body = buildSolidPlatform(o.form, o, color)
  } else {
    const s = site()
    build(s, o)
    body = bake(s.blocks)
  }
  if (bent(o.form)) {
    body.scale(1 / o.w, 1 / o.h, 1 / o.d)
    body = deform(body, o.form, true)
    body.scale(o.w, o.h, o.d)
  }
  body = dress(o.materials ? coatParts(body, o, { keysOf: keysByMatter }) : coat(body, o, tint))
  if (o.arrows?.length || (o.guides ?? 'None') !== 'None') {
    const g = new T.Group()
    markings(o, g)
    body = join([body, bake(g)])
  }
  const mesh = new T.Mesh(body, paintFor(body, o.effect))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function prop(group, world, id, name, build, options = {}) {
  propStyles[id] = { group, world, name, build, solid: false, ...options }
}
// The game's own plants, with the simpler models it draws from further away.
const plant = (group, world, id, name, species) =>
  prop(group, world, id, name, null, { plant: true, species })
for (const [group, t, h, name] of [
  ['Trees', 0, 9, 'Broad pine'],
  ['Trees', 1, 9, 'Slim pine'],
  ['Trees', 2, 7, 'Green oak'],
  ['Trees', 3, 7, 'Autumn maple'],
  ['Trees', 4, 7, 'Birch'],
  ['Trees', 5, 7, 'Dark elm'],
  ['Shrubs and flowers', 6, 1.2, 'Meadow bush'],
  ['Shrubs and flowers', 7, 1.2, 'Yellow flowers'],
  ['Shrubs and flowers', 8, 1.2, 'Pink flowers'],
  ['Cacti', 9, 2, 'Canyon cactus'],
])
  plant(group, H, 'highland-' + t, name, [0, t, h])
for (const [group, t, h, name] of [
  ['Trees', 0, 11, 'Date palm'],
  ['Trees', 1, 9, 'Short palm'],
  ['Cacti', 2, 4, 'Flowering cactus'],
  ['Trees', 3, 8, 'Acacia'],
  ['Shrubs and flowers', 6, 1.5, 'Agave'],
  ['Shrubs and flowers', 7, 1.5, 'Fire agave'],
  ['Boulders and crystals', 8, 2, 'Red boulder'],
  ['Boulders and crystals', 9, 4, 'Crystal cluster'],
])
  plant(group, R, 'rift-' + t, name, [1, t, h])
for (const [group, t, h, name] of [
  ['Trees', 2, 10, 'Jungle tree'],
  ['Trees', 3, 10, 'Hibiscus tree'],
  ['Trees', 4, 9, 'Mango tree'],
  ['Trees', 5, 11, 'Rainforest tree'],
  ['Shrubs and flowers', 6, 2, 'Fern'],
  ['Shrubs and flowers', 7, 2, 'Red bloom'],
  ['Shrubs and flowers', 9, 2, 'Golden bloom'],
  ['Boulders and crystals', 8, 2.5, 'Basalt boulder'],
])
  plant(group, S, 'isles-' + t, name, [2, t, h])

const landmark = (run) => (s) => run(s.highland())
prop(
  'Landmarks',
  H,
  'lighthouse',
  'Signal lamp',
  landmark((k) => k.lighthouse(0, 0, 0)),
  {
    solid: true,
  },
)
prop(
  'Landmarks',
  H,
  'windmill',
  'Windmill sails',
  landmark((k) => k.windmillSails(0, 9, 0)),
)
prop(
  'Landmarks',
  H,
  'mill',
  'Water wheel',
  landmark((k) => k.waterWheel(0, 4, 0)),
)
prop('Landmarks', R, 'arch', 'Desert arch', (s) => s.rift().arch(0, 0, 0, 9))
prop('Landmarks', R, 'arch-red', 'Amber arch', (s) => s.rift().arch(0, 0, 0, 9, 0, 0xe84032))
prop('Landmarks', R, 'dome', 'Tiled dome', (s) => s.rift().dome(0, 0, 0, 3), { solid: true })
prop(
  'Boats and sails',
  H,
  'dinghy',
  'Orange dinghy',
  landmark((k) => k.dinghy(0, 0, 0, 0xff570d)),
)
prop(
  'Boats and sails',
  H,
  'dinghy-teal',
  'Teal dinghy',
  landmark((k) => k.dinghy(0, 0, 0, 0x2fa7a5)),
)
prop(
  'Boats and sails',
  H,
  'dinghy-red',
  'Red dinghy',
  landmark((k) => k.dinghy(0, 0, 0, 0xd14640)),
)
for (const [id, name, color] of [
  ['balloon', 'Orange balloon', geometry.orange],
  ['balloon-red', 'Red balloon', 0xf53b42],
  ['balloon-teal', 'Teal balloon', 0x2fa7a5],
])
  prop('Balloons', H, id, name, (s) => {
    const g = geometry.group(s.blocks)
    g.scale.setScalar(4)
    makeBalloon(geometry, g, color)
  })
prop('Boats and sails', S, 'ship', 'Galleon', (s) => s.isles().ship(0, 1.8, 0, 1))
prop('Boats and sails', R, 'sail', 'Ember sail', (s) => s.rift().sail(0, 0, 0, 12, 0, 0xe84032))
prop('Boats and sails', R, 'sail-teal', 'Teal sail', (s) => s.rift().sail(0, 0, 0, 12, 0, 0x118e97))
prop('Signs and shade', H, 'flag', 'Route flag', (s) => s.decks.flag(0, 0, 0))
prop(
  'Signs and shade',
  H,
  'lamp',
  'Street lamp',
  landmark((k) => k.lamp(0, 0, 0)),
)
for (const [i, name] of [
  [0, 'Red'],
  [1, 'Blue'],
  [2, 'Yellow'],
]) {
  prop('Signs and shade', S, 'sign-' + i, name + ' signpost', (s) =>
    s.isles().sign(0, 0, 0, hue(i)),
  )
  prop('Signs and shade', S, 'shade-' + i, name + ' parasol', (s) =>
    s.isles().shade(0, 0, 0, hue(i)),
  )
}
prop('Signs and shade', S, 'bunting', 'Bunting', (s) => s.isles().bunting(-6, 5, 0, 6, 5, 0))
prop('Signs and shade', S, 'station', 'Station beacons', (s) =>
  s.isles().station({ x: 0, y: 0, z: 0 }, 0),
)

for (const [id, { name, group, solid, plant, kind }] of Object.entries(types))
  if (kind !== 'Platform')
    prop(group, 'Any', 'any-' + id, name, null, { solid: !!solid, plant, type: id })

// The blank type a style belongs with, so its presets sit together.
const byGroup = {}
for (const [id, { groups = [] }] of Object.entries(types)) for (const g of groups) byGroup[g] = id
export function typeOf(o) {
  if (o.kind === 'Platform') return 'platform'
  const style = propStyles[o.style]
  if (o.style === 'arch' || o.style === 'arch-red') return 'arch'
  if (o.style === 'rift-9') return 'crystal'
  return style?.type ?? byGroup[style?.group] ?? 'solid'
}
// Only a blank asset has its type's own settings. The rest can still be bent.
export const settingsType = (o) =>
  (o.kind === 'Platform' ? platformStyles : propStyles)[o.style]?.type

const baked = new Map(),
  shaped = new Map()
// Sizes a few percent apart share one model, so a scattered forest of slightly
// different trees is still only a few draws.
const near = (n) => 1.06 ** Math.round(Math.log(n) / Math.log(1.06))
// One copy's size, when a piece repeats.
const unit = (o) => {
  const [{ w, d }] = copies(o)
  return [o.w * w, o.h, o.d * d].map(near)
}
const sized = (o) => o.material || o.materials || types[propStyles[o.style]?.type]?.metric
// What makes one prop's model different from another's.
export function propKey(o) {
  if (!o.form && !o.material && !o.materials && !o.effect && !propStyles[o.style]?.type) return ''
  return JSON.stringify([
    o.form,
    o.material,
    o.material && o.sideColor,
    o.material && o.sides,
    o.materials && Object.entries(o.materials).sort(),
    o.effect,
    sized(o) && unit(o).map((n) => +n.toFixed(3)),
  ])
}
// Models are shared by every piece that looks the same, so nobody disposes of one.
function share(geometry) {
  geometry.userData.shared = true
  return dress(geometry)
}
function worn(o, source, type) {
  // An adjustable piece is bent as it is built.
  const model = !type && bent(o.form) ? deform(source.clone(), o.form) : source.clone()
  if (!o.material && !o.materials) return share(coat(model, { effect: o.effect }))
  const [w, h, d] = unit(o),
    { material, sides, sideColor, effect } = o
  if (o.materials) {
    const names = type && partKeys(type)
    return share(
      coatParts(
        model.scale(w, h, d),
        { w, d, materials: o.materials, effect },
        type
          ? {
              keysOf:
                ({ part }) =>
                (i) =>
                  names[part.getX(i)],
              dyed: dyedParts(type, o.form),
            }
          : { keysOf: keysByMatter },
      ).scale(1 / w, 1 / h, 1 / d),
    )
  }
  return share(
    coat(model.scale(w, h, d), { w, d, material, sides, sideColor, effect }).scale(
      1 / w,
      1 / h,
      1 / d,
    ),
  )
}
// Props scale as a whole, so keep one unit-sized copy of each. Give a style on
// its own for its usual look, or a piece for exactly how that piece looks.
export function propModel(o) {
  if (typeof o === 'string') return original({ style: o })
  const usual = original(o),
    key = propKey(o)
  if (!key) return usual
  const id = o.style + key
  let model = shaped.get(id)
  // The ones used last stay longest.
  if (model) shaped.delete(id)
  else {
    const { type } = propStyles[o.style]
    const levels = type
      ? [worn(o, buildGeneric(type, o.form, unit(o)), type)]
      : usual.levels.map((level) => worn(o, level))
    model = { geometry: levels[0], levels, size: usual.size }
  }
  shaped.set(id, model)
  if (shaped.size > 500) {
    const [oldest, { levels }] = shaped.entries().next().value
    for (const level of levels) level.dispose()
    shaped.delete(oldest)
  }
  return model
}
function original({ style: id }) {
  if (!baked.has(id)) {
    const { type, species, build } = propStyles[id]
    let levels,
      size = new T.Vector3()
    if (type) {
      size.set(...types[type].size)
      levels = [buildGeneric(type, undefined, size.toArray())]
    } else {
      if (species) levels = plantModel(species[0], species[1]).map((level) => level.clone())
      else {
        const s = site()
        build(s)
        levels = [bake(s.blocks)]
      }
      // Fit it to one unit each way, standing on the ground.
      levels[0].computeBoundingBox()
      const { min, max } = levels[0].boundingBox,
        floor = species ? 0 : Math.min(0, min.y)
      size.set(max.x - min.x, max.y - floor, max.z - min.z)
      for (const level of levels)
        level
          .translate(-(min.x + max.x) / 2, -floor, -(min.z + max.z) / 2)
          .scale(1 / size.x, 1 / size.y, 1 / size.z)
      if (species) size.multiplyScalar(species[2])
    }
    levels.forEach(share)
    baked.set(id, { geometry: levels[0], levels, size })
  }
  return baked.get(id)
}

// A repeated prop fills its size with whole copies, instead of stretching one.
// Each copy is a share of the piece, from its middle.
export function copies(o) {
  if (!o.repeat) return [{ x: 0, z: 0, w: 1, d: 1 }]
  const { size } = propModel(o.style),
    fit = (space, own) => T.MathUtils.clamp(Math.round(space / own), 1, 20),
    across = fit(o.w, size.x),
    along = fit(o.d, size.z),
    list = []
  for (let i = 0; i < across; i++)
    for (let j = 0; j < along; j++)
      list.push({
        x: (i + 0.5) / across - 0.5,
        z: (j + 0.5) / along - 0.5,
        w: 1 / across,
        d: 1 / along,
      })
  return list
}
