import { arrangements, islandSettings } from './islands.js'
import {
  areaLimits,
  coverSurfaces,
  layerSettings,
  maxLayers,
  mixes,
  patterns,
  pictureSize,
} from './landscape.js'
import { surfaces } from './surfaces.js'

// The `land` part of a world file: the landscape as settings, and what covers it.
const seeds = [0, 999999]
const pictureLength = Math.ceil(pictureSize ** 2 / 3) * 4
export function readLand(item, { each, one, amount, point, bad }) {
  if (item == null) return null
  const layers = each(
    'land.layers',
    (o, where) => {
      const layer = {
        id: o.id,
        name: typeof o.name === 'string' ? o.name : undefined,
        pattern: one(o.pattern, Object.keys(patterns), where + ' "pattern"', 'hills'),
        mix: one(o.mix, Object.keys(mixes), where + ' "mix"', 'blend'),
        seed: amount(o.seed, where + ' "seed"', 1, ...seeds),
        hidden: o.hidden === true,
      }
      for (const [key, [, min, max, usual]] of Object.entries(layerSettings))
        layer[key] = amount(o[key], where + ' "' + key + '"', usual, min, max)
      if (o.area) {
        const at = where + ' "area"'
        layer.area = {
          at: [...point(o.area.at, at + ' "at"', 2)],
          radius: amount(o.area.radius, at + ' "radius"', 80, ...areaLimits.radius),
          fade: amount(o.area.fade, at + ' "fade"', 0.5, ...areaLimits.fade),
        }
      }
      if (o.picture !== undefined) {
        if (
          typeof o.picture === 'string' &&
          o.picture.length === pictureLength &&
          /^[A-Za-z0-9+/]+=*$/.test(o.picture)
        )
          layer.picture = o.picture
        else bad(where, '"picture" must be ' + pictureSize + ' by ' + pictureSize + ' heights')
      }
      return layer
    },
    item.layers ?? [],
  )
  if (layers.length > maxLayers) bad('land.layers', 'can hold up to ' + maxLayers)
  const land = { layers, cover: {} }
  if (item.clearing)
    land.clearing = {
      at: [...point(item.clearing.at ?? [0, 0], 'land.clearing "at"', 2)],
      radius: amount(item.clearing.radius, 'land.clearing "radius"', 14, 0, 200),
    }
  if (item.islands) {
    const set = item.islands
    land.islands = {
      layout: one(set.layout, Object.keys(arrangements), 'land.islands "layout"', 'scatter'),
      seed: amount(set.seed, 'land.islands "seed"', 1, ...seeds),
      surface: one(
        set.surface,
        ['ground', ...Object.keys(surfaces)],
        'land.islands "surface"',
        'ground',
      ),
    }
    for (const [key, [, min, max, usual]] of Object.entries(islandSettings))
      land.islands[key] = amount(set[key], 'land.islands "' + key + '"', usual, min, max)
  }
  for (const key of ['low', 'high']) {
    const band = item.cover?.[key]
    if (!band) continue
    const where = 'land.cover.' + key
    land.cover[key] = {
      surface: one(band.surface, coverSurfaces, where + ' "surface"'),
      at: amount(band.at, where + ' "at"', undefined, -100, 400),
      fade: amount(band.fade, where + ' "fade"', 0.3, 0, 1),
    }
  }
  if (item.cover?.sides)
    land.cover.sides = one(item.cover.sides, Object.keys(surfaces), 'land.cover.sides')
  return land
}
export function writeLand(land, num) {
  if (!land) return undefined
  const { layers, clearing, cover, islands } = land,
    band = (b) => b && { surface: b.surface, at: num(b.at), fade: num(b.fade) }
  const set = islands && {
    layout: islands.layout,
    seed: islands.seed,
    surface: islands.surface === 'ground' ? undefined : islands.surface,
  }
  for (const [key, [, , , usual]] of Object.entries(islandSettings))
    if (set && islands[key] !== usual) set[key] = num(islands[key])
  if (!layers.length && !cover.low && !cover.high && !cover.sides && !set) return undefined
  return {
    clearing: clearing && { at: clearing.at.map(num), radius: num(clearing.radius) },
    cover:
      cover.low || cover.high || cover.sides
        ? { low: band(cover.low), high: band(cover.high), sides: cover.sides ?? undefined }
        : undefined,
    islands: set,
    layers: layers.map((o) => {
      const item = {
        id: o.id,
        name: o.name || undefined,
        pattern: o.pattern,
        mix: o.mix === 'blend' ? undefined : o.mix,
        seed: o.seed,
        hidden: o.hidden || undefined,
        area: o.area && {
          at: o.area.at.map(num),
          radius: num(o.area.radius),
          fade: num(o.area.fade),
        },
      }
      for (const [key, [, , , usual]] of Object.entries(layerSettings))
        if (o[key] !== undefined && num(o[key]) !== usual) item[key] = num(o[key])
      if (o.picture) item.picture = o.picture
      return item
    }),
  }
}
