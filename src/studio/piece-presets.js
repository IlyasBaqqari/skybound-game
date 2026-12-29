import { readForm, trimForm, types } from '../worlds/format/generic.js'
import { own } from '../worlds/format/materials.js'
import {
  platformStyles,
  propModel,
  propStyles,
  readMaterials,
  settingsType,
  typeOf,
} from '../worlds/format/styles.js'
import { effects, surfaces } from '../worlds/format/surfaces.js'
import { hex } from '../worlds/format/hex.js'
import { plainTint } from '../worlds/format/format.js'

// Ready-made settings for the blank assets: [name, size, settings]. Every one
// is only a starting point, so each stays fully editable once it is placed.
const starters = {
  platform: [
    ['Round deck', [6, 1, 6], { sides: 17 }],
    ['Hexagon deck', [7, 1, 7], { sides: 6 }],
    ['Triangle deck', [7, 1, 7], { sides: 3, corner: 0.2 }],
    ['Soft square', [6, 1, 6], { corner: 0.5, bevel: 0.25 }],
    ['Star', [9, 1, 9], { sides: 5, notch: 0.5 }],
    ['Ring', [12, 1, 12], { sides: 17, hollow: 0.6 }],
    ['Square frame', [10, 1, 10], { hollow: 0.65 }],
    ['Curved walkway', [18, 1, 18], { sides: 17, hollow: 0.72, arc: 180 }],
    ['Floating pyramid', [8, 5, 8], { taper: 0.85 }],
    ['Stepped island', [10, 5, 10], { sides: 8, tiers: 4, step: 0.7 }],
    ['Rough island', [9, 5, 9], { sides: 12, taper: 0.7, rough: 0.7 }],
    ['Twisted column', [4, 12, 4], { twist: 180 }],
  ],
  solid: [
    ['Column', [2, 10, 2], { sides: 17, bevel: 0.2 }],
    ['Dome', [8, 4, 8], { sides: 17, dome: 1 }],
    ['Pyramid', [10, 8, 10], { taper: 0.98 }],
    ['Stepped pyramid', [16, 9, 16], { tiers: 6, step: 0.85 }],
    ['Cone', [6, 9, 6], { sides: 17, taper: 0.98 }],
    ['Pipe', [5, 7, 5], { sides: 17, hollow: 0.75 }],
    ['Star block', [5, 3, 5], { sides: 5, notch: 0.5, topColor: '#ffd35c', sideColor: '#f0a63a' }],
    [
      'Vase',
      [3, 5, 3],
      { sides: 17, bulge: 0.7, taper: 0.35, topColor: '#7d3f2c', sideColor: '#c86f48' },
    ],
    ['Corkscrew tower', [4, 14, 4], { twist: 270, corner: 0.2 }],
  ],
  tree: [
    ['Tall pine', [5, 12, 5], { layers: 6, canopyFrom: 0.2, tip: 0.15 }],
    ['Snowy fir', [5, 9, 5], { layers: 5, tipColor: '#f4fbff', leafColor: '#4b8f78', tip: 0.12 }],
    [
      'Oak',
      [9, 9, 9],
      { canopy: 'cloud', layers: 9, trunkWidth: 0.12, roots: 0.4, branches: 4, canopyFrom: 0.3 },
    ],
    [
      'Blossom',
      [7, 7, 7],
      {
        canopy: 'cloud',
        layers: 7,
        leafColor: '#ef88ae',
        tipColor: '#ffc4d6',
        trunkColor: '#6f4638',
        bend: 0.12,
      },
    ],
    [
      'Orange tree',
      [5, 6, 5],
      { canopy: 'round', fruit: 12, fruitColor: '#ff9838', detail: 1, canopyFrom: 0.35 },
    ],
    [
      'Cypress',
      [2.6, 11, 2.6],
      { canopy: 'column', canopyFrom: 0.08, canopyWidth: 1.5, leafColor: '#2f7452' },
    ],
    [
      'Coconut palm',
      [8, 11, 8],
      {
        canopy: 'palm',
        layers: 9,
        trunkWidth: 0.07,
        bend: 0.25,
        fruit: 4,
        fruitColor: '#7a4a2a',
        tipColor: '#9bd35f',
      },
    ],
    [
      'Umbrella tree',
      [11, 8, 11],
      { canopy: 'flat', branches: 5, trunkWidth: 0.08, leafColor: '#7a9a45', tipColor: '#a9bf5d' },
    ],
    [
      'Dead tree',
      [5, 8, 5],
      {
        canopy: 'bare',
        branches: 10,
        trunkColor: '#76675c',
        trunkTaper: 0.8,
        bend: 0.2,
        roots: 0.5,
      },
    ],
  ],
  plant: [
    ['Round bush', [2, 1.6, 2], { leaves: 5, lumps: 0.15 }],
    ['Hedge', [4, 1.5, 1.2], { leaves: 14, length: 0.1, spread: 0.7 }],
    [
      'Tall grass',
      [1.2, 1.6, 1.2],
      { kind: 'blades', leaves: 18, width: 0.07, tipColor: '#c9e07a' },
    ],
    [
      'Agave',
      [2, 1.2, 2],
      {
        kind: 'blades',
        leaves: 16,
        width: 0.16,
        spread: 1.1,
        curl: -0.3,
        leafColor: '#5b9a86',
        tipColor: '#9cc9ae',
      },
    ],
    ['Fern', [2, 1.2, 2], { kind: 'fern', leaves: 11, curl: 0.9 }],
    ['Daisies', [1.4, 1, 1.4], { kind: 'flower', leaves: 7, petals: 10, bloomColor: '#ffffff' }],
    [
      'Tulips',
      [1.4, 1.2, 1.4],
      { kind: 'flower', leaves: 8, petals: 4, bloom: 0.2, bloomColor: '#ff5f5f' },
    ],
    [
      'Red mushrooms',
      [1.6, 1.3, 1.6],
      {
        kind: 'mushroom',
        leaves: 4,
        bloom: 0.6,
        length: 0.6,
        bloomColor: '#e8483d',
        heartColor: '#f7e6cf',
      },
    ],
  ],
  cactus: [
    ['Tall cactus', [3, 7, 3], { arms: 3, thick: 0.25 }],
    ['Barrel cactus', [1.8, 1.6, 1.8], { arms: 0, thick: 1, ribs: 12, blooms: 4 }],
    ['Many arms', [4, 5, 4], { arms: 7, thick: 0.2, blooms: 7 }],
  ],
  rock: [
    ['Boulder', [4, 3, 4], { detail: 1, jagged: 0.6 }],
    ['Flat stone', [5, 1, 4], { flat: 0.5, detail: 2 }],
    ['Mossy rocks', [6, 3, 5], { pieces: 6, moss: 0.6 }],
    ['Smooth pebbles', [3, 0.8, 3], { pieces: 8, detail: 3, jagged: 0.1, spread: 0.9 }],
    ['Snowy peak', [9, 11, 9], { jagged: 0.9, taper: 0.6, moss: 0.6, mossColor: '#f5fbff' }],
    [
      'Red spire',
      [4, 12, 4],
      { jagged: 0.8, detail: 2, taper: 0.3, rockColor: '#d9794a', darkColor: '#9c4a33' },
    ],
  ],
  crystal: [
    ['Single crystal', [1.6, 5, 1.6], { count: 1, thick: 0.8 }],
    [
      'Amethyst cluster',
      [4, 4, 4],
      { count: 12, rock: true, fan: 0.9, baseColor: '#7c45c9', tipColor: '#dcb2ff' },
    ],
    ['Ember crystals', [3, 4, 3], { count: 7, baseColor: '#d5452b', tipColor: '#ffd36b' }],
  ],
  building: [
    ['Cottage', [7, 6, 6], { floors: 1, roofRise: 0.45, chimney: true, eaves: 0.6 }],
    ['Town house', [6, 11, 7], { floors: 3, wallColor: '#e7a98c', roofColor: '#7c4a3a' }],
    [
      'Watchtower',
      [6, 16, 6],
      { sides: 8, floors: 4, windows: 1, roof: 'cone', roofRise: 0.25, wallColor: '#cfc6b8' },
    ],
    [
      'Domed tower',
      [7, 13, 7],
      {
        sides: 17,
        floors: 3,
        roof: 'dome',
        roofRise: 0.27,
        roofColor: '#3f8fb5',
        wallColor: '#fbf3e2',
      },
    ],
    [
      'Flat block',
      [10, 14, 10],
      {
        floors: 4,
        windows: 3,
        roof: 'flat',
        eaves: 0.2,
        roofColor: '#8d99a8',
        wallColor: '#e3e7ec',
      },
    ],
    [
      'Beach hut',
      [4, 4.5, 4],
      {
        floors: 1,
        windows: 0,
        wallColor: '#6cc3d5',
        roofColor: '#fff3df',
        trimColor: '#ffffff',
        base: 0.6,
      },
    ],
  ],
  post: [
    ['Street lamp', [2.4, 6, 2.4], { arms: 2, head: 'lantern' }],
    ['Globe lamp', [1.4, 4.5, 1.4], { head: 'ball' }],
    [
      'Signpost',
      [2, 3.4, 2],
      {
        head: 'arrow',
        headSize: 0.9,
        poleColor: '#8f5a36',
        headColor: '#d9a566',
        trimColor: '#6b4328',
        base: 0.2,
      },
    ],
    ['Flagpole', [3, 8, 3], { head: 'flag', headSize: 0.8, thick: 0.05, headColor: '#ff5b4d' }],
    [
      'Parasol',
      [4, 3.6, 4],
      { head: 'parasol', headSize: 1, thick: 0.04, headColor: '#ff8a5c', poleColor: '#ffffff' },
    ],
  ],
  fence: [
    [
      'Picket fence',
      [6, 1.3, 0.2],
      { infill: 'pickets', point: 'point', postColor: '#f6f1e6', railColor: '#fffaf0' },
    ],
    ['Ranch fence', [8, 1.6, 0.3], { infill: 'cross', gap: 2.6 }],
    [
      'Stone wall',
      [8, 1.6, 0.8],
      {
        infill: 'panel',
        gap: 4,
        post: 0.9,
        postColor: '#a9a294',
        railColor: '#bdb6a7',
        rails: 1,
        rail: 0.3,
      },
    ],
    [
      'Rope posts',
      [8, 1.1, 0.2],
      { gap: 2, point: 'ball', rails: 1, rail: 0.06, railColor: '#e6cf9f' },
    ],
  ],
  arch: [
    ['Square gateway', [8, 7, 2], { curve: 0, stones: false }],
    [
      'Slim arch',
      [10, 9, 1.2],
      { legs: 0.08, crown: 0.1, cap: 0, stones: false, stoneColor: '#f3f5f8' },
    ],
    ['Tunnel', [9, 7, 16], { legs: 0.14, cap: 0 }],
    ['Stone bridge arch', [18, 8, 5], { legs: 0.12, cap: 0.5, crown: 0.12 }],
  ],
  stairs: [
    ['Floating steps', [4, 5, 9], { open: true, steps: 9 }],
    ['Wide steps', [12, 2, 5], { steps: 5, stepColor: '#d9dee6', sideColor: '#aab4c2' }],
    ['Steep ladder steps', [3, 8, 6], { open: true, steps: 14, tread: 0.2, stepColor: '#a9794c' }],
  ],
  boat: [
    ['Rowing boat', [2, 1, 4.4], { hull: 0.8, masts: 0, hullColor: '#b9643a' }],
    ['Two-mast ship', [6, 12, 16], { masts: 2, cabin: true, hullColor: '#8f4a2d' }],
    [
      'Fishing boat',
      [4, 5, 9],
      { masts: 1, sail: 0, cabin: true, hullColor: '#3f8fb5', hull: 0.3 },
    ],
  ],
  balloon: [
    ['Plain balloon', [9, 13, 9], { stripes: 1, firstColor: '#ff6f61' }],
    [
      'Rainbow pair',
      [9, 12, 9],
      { stripes: 16, firstColor: '#3f8fb5', secondColor: '#ffd35c', narrow: 0.4 },
    ],
    ['Teardrop', [8, 16, 8], { stripes: 6, narrow: 0.85, ropes: 0.2 }],
  ],
}
const list = Object.entries(starters).flatMap(([type, rows]) =>
  rows.map(([name, size, form]) => ({
    id: 'start:' + type + ':' + name,
    name,
    type,
    style: 'any-' + type,
    size,
    form,
  })),
)
const table = (type) => (type === 'platform' ? platformStyles : propStyles)
const kindOf = (type) => (type === 'platform' ? 'Platform' : 'Prop')

// Everything of one type that a piece can turn into: the blank one, the ready
// made ones, and the originals from the game's worlds.
export const blank = (type) => ({
  id: 'any-' + type,
  name: 'Blank',
  type,
  style: 'any-' + type,
  size: types[type].size,
})
export const startersOf = (type) => list.filter((p) => p.type === type)
export const originalsOf = (type) =>
  Object.entries(table(type))
    .filter(([id, s]) => !s.type && typeOf({ kind: kindOf(type), style: id }) === type)
    .map(([id, s]) => ({
      id: 'style:' + id,
      name: s.name,
      world: s.world,
      only: s.only,
      type,
      style: id,
    }))
const presetSize = (p) => {
  if (p.size) return p.size
  const s = table(p.type)[p.style]
  return p.type === 'platform'
    ? [s.w, s.h, s.d]
    : propModel(p.style)
        .size.toArray()
        .map((n) => Math.max(0.1, Math.round(n * 100) / 100))
}

// The parts of a piece that make up its look, without its place or size.
const parts = ['material', 'materials', 'sides', 'color', 'sideColor', 'effect', 'paint']
export function presetOf(o, name, id) {
  const type = typeOf(o),
    preset = { id, name, type, style: o.style, size: [o.w, o.h, o.d].map((n) => +n.toFixed(2)) }
  for (const key of parts)
    if (o[key] !== null && o[key] !== undefined && (key !== 'color' || own(o.color)))
      preset[key] = o[key]
  const form = trimForm(settingsType(o), o.form)
  if (form) preset.form = form
  return preset
}
// Turn a piece into a preset. It stays where it is.
export function applyPreset(o, preset, sized) {
  const styles = table(preset.type),
    style = styles[preset.style],
    plain = style.tint ? plainTint(preset.material) : '#ffffff'
  o.style = preset.style
  o.material = preset.material ?? null
  o.materials = preset.materials ? { ...preset.materials } : undefined
  o.sides = preset.sides
  o.color = preset.color ?? plain
  o.sideColor = preset.sideColor ?? null
  o.effect = preset.effect ?? null
  if (preset.type === 'platform') o.paint = preset.paint ?? style.paint
  o.form = preset.form ? { ...preset.form } : undefined
  if (sized) [o.w, o.h, o.d] = presetSize(preset)
  return o
}
const look = (o) => {
  const { type, style, material, materials, sides, color, sideColor, effect, form } = presetOf(o),
    sorted = (set) => Object.entries(set ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify([
    type,
    style,
    material,
    sorted(materials),
    sides,
    color,
    sideColor,
    effect,
    sorted(form),
  ])
}
// Whether a piece still looks exactly like a preset.
export const matches = (o, preset) => look(o) === look(applyPreset({ ...o }, preset))

// Check the saved presets, which are kept in a file that can be edited by hand.
export function readPresets(file) {
  const good = [],
    faults = [],
    used = new Set()
  for (const [i, p] of (file?.presets ?? []).entries()) {
    const where = p?.name || 'preset ' + (i + 1),
      before = faults.length,
      bad = (at, text) => faults.push(at + ' ' + text)
    if (!p?.id || !p.name || used.has(p.id)) bad(where, 'needs a name and an id of its own')
    if (!Object.hasOwn(types, p?.type)) bad(where, 'has an unknown type')
    else if (!Object.hasOwn(table(p.type), p.style)) bad(where, 'has an unknown style')
    else {
      readForm(table(p.type)[p.style].type, p.form, where, bad)
      for (const key of ['material', 'sides'])
        if (p[key] && !Object.hasOwn(surfaces, p[key])) bad(where, 'has an unknown material')
      const kind = p.type === 'platform' ? 'Platform' : 'Prop'
      readMaterials({ kind, style: p.style, form: p.form }, p.materials, where, bad)
      if (p.effect && !Object.hasOwn(effects, p.effect)) bad(where, 'has an unknown effect')
      for (const key of ['color', 'sideColor'])
        if (p[key] && !hex.test(p[key])) bad(where, 'has a colour that is not like #ffaa00')
      if (p.size && !(p.size.length === 3 && p.size.every((n) => n >= 0.1 && n <= 400)))
        bad(where, 'needs a size from 0.1 to 400')
    }
    used.add(p?.id)
    if (faults.length === before) good.push(p)
  }
  return { presets: good, faults }
}
