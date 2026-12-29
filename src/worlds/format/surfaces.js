// What the ground, terrain and platforms are made of. The pattern is drawn in
// metres by materials.js, so it repeats as a piece grows and never stretches.
//
//   sides    the surface used where a top drops away, such as dirt under grass
//   shine    0 is matt, 1 is polished
//   matter   how the game's own shading paints it
//   covers   where that shading already draws the pattern: on flat 'faces', or 'always'
//   high     what its top and its sides turn into on high land
//   natural  the ground's shading draws it, so the pattern is only for pieces
const make = (name, color, pattern, options) => ({
  name,
  color,
  pattern,
  shine: 0,
  matter: 'paint',
  ...options,
})
const turf = { matter: 'turf', covers: 'always', natural: true },
  stone = { matter: 'stone', covers: 'always', natural: true }
export const surfaces = {
  grass: make('Grass', '#8cb14f', 'blades', {
    sides: 'dirt',
    high: ['#7f9c52', '#94877f'],
    ...turf,
  }),
  meadow: make('Dry meadow', '#bdb35a', 'blades', {
    sides: 'dirt',
    high: ['#a59c5c', '#9a8a7c'],
    ...turf,
  }),
  jungle: make('Jungle grass', '#6fa95a', 'blades', { sides: 'rock', ...turf }),
  sand: make('Sand', '#e2ab66', 'ripples', { sides: 'sandstone', natural: true }),
  sandstone: make('Sandstone', '#c27a4c', 'layers', { natural: true }),
  stone: make('Stone', '#a59f95', 'cracks', stone),
  rock: make('Dark rock', '#7f7a75', 'cracks', stone),
  basalt: make('Basalt', '#544b55', 'cracks', stone),
  dirt: make('Dirt', '#8f6b4b', 'specks', { natural: true }),
  mud: make('Wet mud', '#6b4d39', 'ripples', { shine: 0.5, natural: true }),
  snow: make('Snow', '#eef6fb', 'specks', { sides: 'ice', natural: true }),
  ice: make('Ice', '#a9d8ec', 'cracks', { shine: 0.8 }),
  gravel: make('Gravel', '#a79f93', 'pebbles'),
  cobble: make('Cobbles', '#9a958d', 'cobbles', { sides: 'stone' }),
  brick: make('Brick', '#b8623f', 'bricks'),
  tile: make('Tiles', '#dccbaa', 'tiles', { sides: 'brick', shine: 0.3 }),
  planks: make('Planks', '#c29a68', 'planks', { matter: 'wood', covers: 'faces' }),
  concrete: make('Concrete', '#bdbab4', 'panels'),
  metal: make('Metal plate', '#7d8b9b', 'plates', { matter: 'metal', shine: 0.6 }),
  crystal: make('Crystal', '#7fd3e8', 'facets', {
    matter: 'crystal',
    covers: 'always',
    shine: 0.9,
  }),
}
for (const [id, surface] of Object.entries(surfaces)) surface.id = id
export const patterns = ['none', ...new Set(Object.values(surfaces).map((s) => s.pattern))]
const native = { highland: 'grass', rift: 'sand', isles: 'jungle' }
// The surface a world's ground is made of, chosen or from its climate.
export const groundOf = (world) => world.ground.surface ?? native[world.climate]

// How a piece catches the light. It works over any material and colour. The
// order is part of the shader, so add new ones at the end.
export const effects = {
  standard: { name: 'Standard' },
  matte: { name: 'Matte' },
  satin: { name: 'Satin' },
  gloss: { name: 'Gloss' },
  metallic: { name: 'Metallic' },
  glow: { name: 'Glow' },
  pearl: { name: 'Pearl' },
  sparkle: { name: 'Sparkle' },
  // See-through, so it needs its own draw. Land shares one, and leaves it out.
  glass: { name: 'Glass', pieces: true },
}
const effectList = Object.keys(effects)
export const effectCode = (effect) => Math.max(0, effectList.indexOf(effect)) * 100
