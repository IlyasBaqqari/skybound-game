import { islandDefaults } from '../../worlds/format/islands.js'
import { layerDefaults, layerSettings } from '../../worlds/format/landscape.js'
import { setAround } from './surroundings.js'

// Ready-made landscapes. Each is only a starting point: a set of the same sliders. `sea` is
// metres above the ground's own height, and `cover` the surfaces laid over the land.
const snow = (at, fade = 0.3) => ({ surface: 'snow', at, fade }),
  beach = (at, fade = 0.1) => ({ surface: 'sand', at, fade })
export const landscapes = {
  hills: { name: 'Rolling hills', layer: { height: 34, size: 150, detail: 0.3, erode: 0.4 } },
  plains: {
    name: 'Open plains',
    layer: { height: 14, size: 260, detail: 0.25, floor: 0.45, swirl: 0.3 },
  },
  downs: {
    name: 'Soft downs',
    layer: { pattern: 'billows', height: 30, size: 190, detail: 0.15, erode: 0.6, swirl: 0.35 },
  },
  mountains: {
    name: 'Mountains',
    layer: {
      pattern: 'ridges',
      height: 120,
      size: 300,
      detail: 0.55,
      erode: 0.6,
      fill: 0.4,
      swirl: 0.25,
    },
    cover: { high: snow(92), sides: 'stone' },
  },
  alps: {
    name: 'Alpine valley',
    layer: {
      pattern: 'ridges',
      height: 125,
      size: 210,
      detail: 0.6,
      erode: 0.7,
      fill: 0.3,
      floor: 0.3,
      swirl: 0.3,
      rim: 0.35,
      rimWidth: 0.5,
    },
    cover: { high: snow(80), sides: 'stone' },
  },
  bowl: {
    name: 'Ringed valley',
    layer: {
      height: 60,
      size: 130,
      detail: 0.5,
      fill: 0.25,
      floor: 0.35,
      rim: 0.95,
      rimWidth: 0.4,
    },
    cover: { high: snow(78), sides: 'stone' },
  },
  river: {
    name: 'River valleys',
    layer: {
      height: 42,
      size: 170,
      detail: 0.4,
      erode: 0.5,
      river: 6,
      riverWidth: 26,
      riverBank: 0.8,
    },
    sea: -2,
    cover: { low: beach(15) },
  },
  canyon: {
    name: 'Canyons',
    layer: {
      height: 14,
      size: 240,
      detail: 0.35,
      top: 0.4,
      river: 40,
      riverWidth: 46,
      riverGap: 190,
      riverBank: 0.12,
      riverBend: 0.7,
    },
    cover: { sides: 'sandstone' },
  },
  badlands: {
    name: 'Badlands',
    layer: {
      pattern: 'billows',
      height: 56,
      size: 110,
      detail: 0.4,
      erode: 0.5,
      floor: 0.2,
      terraces: 7,
      tread: 0.7,
      swirl: 0.4,
    },
    cover: { sides: 'sandstone' },
  },
  mesas: {
    name: 'Mesas',
    layer: { height: 46, size: 170, detail: 0.4, steep: 0.86, fill: 0.36, swirl: 0.4, rough: 0.6 },
    cover: { sides: 'sandstone' },
  },
  stacks: {
    name: 'Stone stacks',
    layer: { pattern: 'stacks', height: 52, size: 62, detail: 0.4, steep: 0.35, swirl: 0.25 },
    cover: { sides: 'rock' },
  },
  dunes: {
    name: 'Dunes',
    layer: {
      pattern: 'dunes',
      height: 22,
      size: 110,
      detail: 0.3,
      stretch: 1.6,
      turn: 25,
      swirl: 0.12,
    },
  },
  terraces: {
    name: 'Terraced hills',
    layer: {
      height: 60,
      size: 220,
      detail: 0.2,
      terraces: 11,
      tread: 0.75,
      erode: 0.2,
      swirl: 0.3,
    },
  },
  islands: {
    name: 'Islands',
    layer: {
      height: 58,
      size: 150,
      lift: -28,
      detail: 0.45,
      erode: 0.4,
      fill: 0.42,
      swirl: 0.3,
      rim: -0.55,
      rimWidth: 0.4,
    },
    sea: -4,
    cover: { low: beach(12.4) },
  },
  island: {
    name: 'One big island',
    layer: {
      height: 82,
      size: 130,
      lift: -26,
      detail: 0.55,
      erode: 0.6,
      centre: 0.72,
      rim: -0.6,
      rimWidth: 0.35,
    },
    sea: -5,
    cover: { low: beach(11.6), sides: 'rock' },
  },
  lagoon: {
    name: 'Lagoon',
    layer: {
      height: 46,
      size: 120,
      lift: -22,
      detail: 0.4,
      centre: -0.55,
      rim: -0.9,
      rimWidth: 0.3,
      swirl: 0.3,
    },
    sea: -4,
    cover: { low: beach(13) },
  },
  volcano: {
    name: 'Volcano',
    layer: {
      pattern: 'ridges',
      height: 118,
      size: 90,
      detail: 0.5,
      erode: 0.7,
      centre: 0.94,
      crater: 0.8,
    },
    cover: { high: { surface: 'basalt', at: 34, fade: 0.5 }, sides: 'basalt' },
  },
  fjords: {
    name: 'Fjords',
    layer: {
      pattern: 'ridges',
      height: 90,
      size: 240,
      lift: 2,
      detail: 0.5,
      erode: 0.6,
      fill: 0.55,
      top: 0.2,
      river: 16,
      riverWidth: 44,
      riverGap: 210,
      riverBank: 0.2,
      riverBend: 0.5,
    },
    sea: -3,
    cover: { high: snow(84), sides: 'stone' },
  },
  craters: {
    name: 'Crater field',
    layer: { pattern: 'craters', height: 40, size: 130, detail: 0.4 },
    cover: { sides: 'rock' },
  },
  skyIslands: {
    name: 'Sky islands',
    around: ['clouds', -30],
    islands: {},
  },
  archipelago: {
    name: 'Island clusters',
    around: ['sky', -60],
    islands: { layout: 'clusters', count: 34, size: 26, rise: 70, spread: 220, gap: 5, hills: 0.4 },
  },
  spiral: {
    name: 'Island spiral',
    around: ['clouds', -20],
    islands: {
      layout: 'spiral',
      count: 32,
      size: 22,
      rise: 130,
      height: 0,
      spread: 170,
      gap: 3,
      vary: 0.3,
      thick: 0.7,
    },
  },
  cloudPeaks: {
    name: 'Cloud peaks',
    layer: {
      pattern: 'ridges',
      height: 130,
      size: 230,
      lift: -34,
      detail: 0.55,
      erode: 0.6,
      fill: 0.34,
      swirl: 0.25,
      rim: -0.8,
      rimWidth: 0.4,
    },
    around: ['clouds', -4],
    cover: { high: snow(84), sides: 'stone' },
  },
  spikes: {
    name: 'Needles',
    layer: {
      pattern: 'ridges',
      height: 105,
      size: 78,
      detail: 0.35,
      erode: 0.9,
      fill: 0.18,
      floor: 0.1,
      swirl: 0.5,
    },
    cover: { sides: 'rock' },
  },
}
// Lay one over a draft. Heights are written for ground at 14 metres.
export function dressLand(draft, { layer, sea, around, cover = {} }, seed = 7) {
  const { ground } = draft.world,
    { land } = draft
  if (sea !== undefined) setAround(draft, 'sea', ground.height + sea)
  if (around) setAround(draft, around[0], ground.height + around[1])
  ground.open = !layer
  if (!layer && ground.sea === null && !ground.below) ground.open = false
  land.layers = layer ? [{ seed, ...layer }] : []
  const lift = (band) => band && { ...band, at: band.at + ground.height - 14 }
  land.cover = { low: lift(cover.low), high: lift(cover.high), sides: cover.sides }
}
export const skyIslands = (some, seed) => ({
  ...islandDefaults,
  layout: 'scatter',
  surface: 'ground',
  ...some,
  seed,
})

// ---- Changing one at random

const steps = ([, least, most, , step], value) => {
  const at = Math.max(least, Math.min(most, Math.round(value / step) * step))
  return +at.toFixed(3)
}
export const anySeed = () => Math.floor(Math.random() * 1e6)
// Move every setting that matters a little, or a lot. Settings that are off mostly stay off,
// so a hill stays a hill until you ask for something wilder.
export function vary(layer, amount, settings = layerSettings) {
  const next = { ...layer, seed: anySeed() }
  for (const [key, setting] of Object.entries(settings)) {
    const [, least, most] = setting
    const now = layer[key] ?? layerDefaults[key],
      off = ['terraces', 'river', 'crater', 'rough', 'centre', 'rim', 'floor', 'top'].includes(key)
    if (off && !now && Math.random() > amount * 0.35) continue
    const spread = (Math.random() + Math.random() - 1) * amount
    const value =
      key === 'size' || key === 'height'
        ? now * (1 + spread * 0.9)
        : key === 'turn'
          ? now + spread * 180
          : now + spread * (most - least) * 0.45
    next[key] = steps(setting, value)
  }
  return next
}
// Something new altogether: any landscape, pushed well away from where it started.
export function surprise() {
  const all = Object.values(landscapes),
    pick = all[Math.floor(Math.random() * all.length)]
  return pick.layer ? { ...pick, layer: vary(pick.layer, 0.6) } : pick
}

// One of each kind of place, shown before you ask for the rest.
export const favourites = [
  'hills',
  'mountains',
  'canyon',
  'river',
  'islands',
  'volcano',
  'skyIslands',
  'cloudPeaks',
  'dunes',
]
