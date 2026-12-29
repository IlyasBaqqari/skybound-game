import { emptyWorld, read, sizes } from '../../worlds/format/format.js'
import { landOf } from '../../worlds/format/landscape.js'
import { chance, noise } from '../../worlds/format/noise.js'
import { propModel, propStyles } from '../../worlds/format/styles.js'
import { makeIslands } from '../landscape/islands.js'
import { createLandPieces } from '../../worlds/format/land-pieces.js'
import { dressLand, landscapes, skyIslands } from '../landscape/presets.js'
import { starterCourse } from '../starter-course.js'
import { testWorld } from './test-world.js'

// Places to start a world or level from. Each is a landscape with its own sky, plants and
// starting point, made the same every time so it matches its picture. `plants` lists how many
// of each style to scatter, and `groves` how closely they gather. `start` is the least and most
// height to look for a level place to begin at.
const pines = { 'highland-0': 150, 'highland-1': 110 },
  meadow = { 'highland-6': 40, 'highland-7': 45, 'highland-8': 45 }
export const templates = {
  open: { name: 'Open ground', about: 'Flat and empty.', plain: true },
  course: {
    name: 'Starter course',
    about: 'Seven decks with a checkpoint and a finish.',
    plain: true,
    only: 'level',
  },
  valley: {
    name: 'River valley',
    about: 'Green hills, woods and a winding river.',
    climate: 'highland',
    land: {
      layer: { ...landscapes.river.layer, height: 34, riverBank: 1, riverWidth: 20 },
      sea: -2,
      cover: { low: { surface: 'sand', at: 13.4, fade: 0.05 } },
    },
    seed: 5,
    start: [16, 30],
    plants: { 'highland-2': 170, 'highland-4': 110, 'highland-3': 60, ...meadow },
    groves: 0.12,
  },
  peaks: {
    name: 'Snowy peaks',
    about: 'Steep mountains above pine woods.',
    climate: 'highland',
    land: {
      layer: { ...landscapes.mountains.layer, height: 105, floor: 0.3, erode: 0.75, detail: 0.45 },
      cover: { high: { surface: 'snow', at: 66, fade: 0.4 }, sides: 'stone' },
    },
    seed: 7,
    start: [14, 40],
    sky: { preset: 'clear', edge: { kind: 'mountains', height: 1.4 } },
    plants: pines,
    groves: 0.05,
  },
  canyon: {
    name: 'Canyon',
    about: 'Deep, winding gorges cut through red rock.',
    climate: 'rift',
    land: landscapes.canyon,
    seed: 7,
    start: [14, 60],
    sky: { preset: 'sunset', edge: { kind: 'mesas' } },
    plants: { 'rift-2': 60, 'rift-3': 40, 'rift-6': 50, 'rift-8': 35 },
  },
  dunes: {
    name: 'Dunes',
    about: 'Soft sand and a few palms at dawn.',
    climate: 'rift',
    land: {
      layer: { ...landscapes.dunes.layer, height: 34, size: 120 },
      cover: { sides: 'sand' },
    },
    seed: 9,
    sky: { preset: 'dawn', edge: { kind: 'hills', color: '#d9a878' } },
    ground: 'sand',
    plants: { 'rift-0': 45, 'rift-1': 30, 'rift-7': 30 },
    groves: 0.2,
  },
  islands: {
    name: 'Tropical islands',
    about: 'Green islands and beaches in a warm sea.',
    climate: 'isles',
    land: landscapes.islands,
    seed: 5,
    plants: { 'rift-0': 50, 'isles-2': 60, 'isles-4': 40, 'isles-6': 70, 'isles-7': 40 },
  },
  volcano: {
    name: 'Volcano',
    about: 'One dark peak in the sea, with a crater to climb into.',
    climate: 'isles',
    land: {
      layer: { ...landscapes.volcano.layer, rim: -0.6, rimWidth: 0.35 },
      sea: -5,
      cover: { low: { surface: 'sand', at: 11.6, fade: 0.1 }, ...landscapes.volcano.cover },
    },
    seed: 7,
    start: [11, 22],
    sky: { preset: 'sunset', edge: { kind: 'islands' } },
    plants: { 'isles-3': 50, 'isles-5': 60, 'isles-6': 60, 'isles-8': 40 },
  },
  sky: {
    name: 'Sky islands',
    about: 'Floating land over a floor of clouds.',
    climate: 'highland',
    land: { around: ['clouds', -30], islands: { count: 34, size: 34, rise: 46 } },
    seed: 4,
    sky: { preset: 'clear', edge: { kind: 'floating' } },
    plants: { 'highland-2': 70, 'highland-3': 40, ...meadow },
  },
  craters: {
    name: 'Moonlit craters',
    about: 'Grey craters and glowing crystals at night.',
    climate: 'highland',
    land: landscapes.craters,
    seed: 7,
    ground: 'stone',
    color: '#a9b0d6',
    sky: { preset: 'night', edge: { kind: 'crystals' } },
    plants: { 'rift-9': 150 },
    large: 2.2,
    looks: { effect: 'glow' },
  },
  test: {
    name: 'Test world',
    about: 'One of everything on plain concrete, to try new assets in.',
    only: 'world',
    make: testWorld,
  },
}

// A new draft, ready to save.
export function fromTemplate(id, options) {
  const plan = templates[id]
  if (plan.make) {
    const { file, objects } = plan.make(),
      draft = read({ ...file, id: options.id, name: options.name })
    draft.objects.push(...objects)
    return draft
  }
  if (plan.plain) {
    const file = emptyWorld(options)
    return read(id === 'course' ? starterCourse(file) : file)
  }
  const file = emptyWorld({ ...options, climate: plan.climate, sea: null })
  if (plan.sky) file.sky = plan.sky
  if (plan.ground) Object.assign(file.ground, { surface: plan.ground, color: plan.color })
  const draft = read(file),
    { land, seed } = plan
  draft.land = { layers: [], cover: {} }
  dressLand(draft, land, seed)
  Object.assign(draft.land.layers[0] ?? {}, { id: 'land-1', mix: 'blend' })
  const limit = sizes[file.size],
    { ground } = draft.world
  if (land.layer) draft.land.clearing = { at: levelSpot(draft, limit, plan.start), radius: 14 }
  if (land.islands) {
    draft.land.islands = skyIslands(land.islands, seed)
    draft.objects.push(...makeIslands(draft.land.islands, ground.height, limit))
  }
  const top = topsOf(draft, limit),
    start = draft.objects.find((o) => o.kind === 'Start')
  // Without ground, start on the biggest island near the middle.
  const home = draft.objects
    .filter((o) => o.kind === 'Land')
    .sort((a, b) => worth(b) - worth(a))[0]
  ;[start.x, start.z] = home ? [home.x, home.z] : draft.land.clearing.at
  start.y = top(start.x, start.z) ?? ground.height
  plant(draft, plan, { top, limit, start })
  return draft
}
// The most level spot near the middle, between two heights.
function levelSpot(draft, limit, [least, most] = [-Infinity, Infinity]) {
  const heightAt = landOf(draft, limit)
  let best = Infinity,
    spot = [0, 0]
  for (let x = -limit + 60; x <= limit - 60; x += 10)
    for (let z = -limit + 60; z <= limit - 60; z += 10) {
      const y = heightAt(x, z)
      if (y < least || y > most) continue
      let uneven = Math.hypot(x, z) / 14
      for (let a = 0; a < 6.2; a += 0.785)
        uneven += Math.abs(heightAt(x + 16 * Math.cos(a), z + 16 * Math.sin(a)) - y)
      if (uneven < best) [best, spot] = [uneven, [x, z]]
    }
  return spot
}
const worth = (o) => Math.min(o.w, o.d) - Math.hypot(o.x, o.z) / 12

// The height of the land at a point, or null over the sea, the clouds or nothing at all.
function topsOf(draft, limit) {
  const { sea, below } = draft.world.ground,
    heightAt = landOf(draft, limit),
    pieces = createLandPieces(),
    floor = sea ?? below?.at ?? -Infinity
  pieces.set(draft.objects.filter((o) => o.kind === 'Land'))
  return (x, z) => {
    let best = heightAt(x, z)
    if (best < floor + 1.2) best = null
    const here = pieces.near(x, z)
    // Stay in from the rim, where the land is thin.
    if (here)
      for (const { hi, lo } of pieces.column(here, x, z, best ?? floor).parts)
        if (hi - lo > 2) best = Math.max(best ?? -Infinity, hi)
    return best
  }
}

// Scatter the plants on level, dry land. Each style is one group, so it is easy to change or
// take out as a whole.
function plant(draft, { plants, seed, land, looks, large = 1, groves = 0 }, { top, limit, start }) {
  const reach = land.islands ? Math.min(limit, draft.land.islands.spread + 20) : limit - 20,
    // Nothing grows in the snow.
    line = land.cover?.high?.surface === 'snow' ? land.cover.high.at - 8 : Infinity,
    taken = []
  Object.entries(plants).forEach(([style, count], kind) => {
    const { size } = propModel(style),
      apart = Math.max(size.x, size.z) * 0.8 * large
    for (let n = 0, made = 0; made < count && n < count * 40; n++) {
      const roll = (k) => chance(n * 8 + k, kind + 1, seed),
        x = (roll(0) * 2 - 1) * reach,
        z = (roll(1) * 2 - 1) * reach
      if (noise(x / 55, z / 55, seed + 40) < groves) continue
      if (Math.hypot(x - start.x, z - start.z) < 11) continue
      const y = top(x, z)
      if (y === null || y > line) continue
      const steep = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ].some(([dx, dz]) => {
        const there = top(x + dx, z + dz)
        return there === null || Math.abs(there - y) > 1.1
      })
      if (steep || taken.some((p) => Math.hypot(p.x - x, p.z - z) < (p.apart + apart) / 2)) continue
      taken.push({ x, z, apart })
      const by = large * (0.8 + 0.5 * roll(2))
      draft.objects.push({
        kind: 'Prop',
        id: style + '-' + ++made,
        name: propStyles[style].name,
        style,
        group: 'plants-' + style,
        x,
        y: y - 0.1,
        z,
        w: size.x * by,
        h: size.y * by,
        d: size.z * by,
        pitch: 0,
        yaw: Math.floor(roll(3) * 72) * 5,
        roll: 0,
        solid: false,
        color: '#ffffff',
        ...looks,
      })
    }
  })
}
