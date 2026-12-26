// What the ground, terrain and platforms are made of. The pattern is drawn in
// metres by materials.js, so it repeats as a piece grows and never stretches.
//
//   sides   the surface used where a top drops away, such as dirt under grass
//   shine   0 is matt, 1 is polished
const make = (name, color, pattern, { sides, shine = 0 } = {}) => ({
  name,
  color,
  pattern,
  sides,
  shine,
})
export const surfaces = {
  grass: make('Grass', '#83b85a', 'blades', { sides: 'dirt' }),
  meadow: make('Dry meadow', '#b9b45c', 'blades', { sides: 'dirt' }),
  jungle: make('Jungle grass', '#72c49a', 'blades', { sides: 'rock' }),
  sand: make('Sand', '#e2a35b', 'ripples', { sides: 'sandstone' }),
  sandstone: make('Sandstone', '#c97f4c', 'layers'),
  stone: make('Stone', '#9aa3ae', 'cracks'),
  rock: make('Dark rock', '#6f7481', 'cracks'),
  basalt: make('Basalt', '#4a4350', 'cracks'),
  dirt: make('Dirt', '#8f6846', 'specks'),
  mud: make('Wet mud', '#6b4d39', 'ripples', { shine: 0.5 }),
  snow: make('Snow', '#eef6fb', 'specks', { sides: 'ice' }),
  ice: make('Ice', '#a9d8ec', 'cracks', { shine: 0.8 }),
  gravel: make('Gravel', '#a79f93', 'pebbles'),
  cobble: make('Cobbles', '#8d95a1', 'cobbles', { sides: 'stone' }),
  brick: make('Brick', '#b8623f', 'bricks'),
  tile: make('Tiles', '#d9c7a5', 'tiles', { sides: 'brick', shine: 0.3 }),
  planks: make('Planks', '#c98a4d', 'planks'),
  concrete: make('Concrete', '#b9bcc0', 'panels'),
  metal: make('Metal plate', '#7d8b9b', 'plates', { shine: 0.6 }),
  crystal: make('Crystal', '#7fd3e8', 'facets', { shine: 0.9 }),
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
