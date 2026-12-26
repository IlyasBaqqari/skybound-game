// What the ground, terrain and platforms are made of. The pattern is drawn in
// metres by materials.js, so it repeats as a piece grows and never stretches.
// Sides is the surface used where a grass or sand top drops away.
const make = (name, color, pattern, sides) => ({ name, color, pattern, sides })
export const surfaces = {
  grass: make('Grass', '#83b85a', 'blades', 'dirt'),
  meadow: make('Dry meadow', '#b9b45c', 'blades', 'dirt'),
  jungle: make('Jungle grass', '#5fb07a', 'blades', 'rock'),
  sand: make('Sand', '#e8bd77', 'ripples', 'sandstone'),
  sandstone: make('Sandstone', '#c97f4c', 'layers'),
  stone: make('Stone', '#9aa3ae', 'cracks'),
  rock: make('Dark rock', '#6f7481', 'cracks'),
  basalt: make('Basalt', '#4a4350', 'cracks'),
  dirt: make('Dirt', '#8f6846', 'specks'),
  mud: make('Wet mud', '#6b4d39', 'ripples'),
  snow: make('Snow', '#eef6fb', 'specks', 'ice'),
  ice: make('Ice', '#a9d8ec', 'cracks'),
  gravel: make('Gravel', '#a79f93', 'pebbles'),
  cobble: make('Cobbles', '#8d95a1', 'cobbles', 'stone'),
  brick: make('Brick', '#b8623f', 'bricks'),
  tile: make('Tiles', '#d9c7a5', 'tiles', 'brick'),
  planks: make('Planks', '#c98a4d', 'planks'),
  concrete: make('Concrete', '#b9bcc0', 'panels'),
  metal: make('Metal plate', '#7d8b9b', 'plates'),
  crystal: make('Crystal', '#7fd3e8', 'facets'),
}
export const patterns = ['none', ...new Set(Object.values(surfaces).map((s) => s.pattern))]
for (const [id, surface] of Object.entries(surfaces)) surface.id = id
export const grain = (id) => patterns.indexOf(surfaces[id]?.pattern ?? 'none')
