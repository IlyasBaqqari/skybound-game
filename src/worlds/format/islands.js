// The settings sky islands are made with. Studio makes the islands, and a file keeps both.
// See studio/landscape/islands.js.
export const arrangements = {
  scatter: 'Scattered',
  clusters: 'Clusters',
  ring: 'Ring',
  spiral: 'Spiral climb',
  trail: 'Winding trail',
}
export const islandGroups = [
  [
    'Layout',
    {
      count: ['How many', 1, 80, 14, 1],
      spread: ['Spread out', 20, 460, 170, 5],
      gap: ['Space between', 0, 80, 12, 1],
      height: ['Height', -60, 240, 12, 1],
      rise: ['Height range', 0, 200, 40, 1],
    },
  ],
  [
    'Size',
    {
      size: ['Size', 6, 180, 36, 1],
      vary: ['Size variety', 0, 1, 0.6, 0.01],
      long: ['Length', 0, 1, 0.25, 0.01],
      thick: ['Thickness', 0.15, 2, 0.55, 0.01],
    },
  ],
  [
    'Look',
    {
      sharp: ['Sharpness', 0, 1, 0.45, 0.01],
      weather: ['Weathering', 0, 1, 0.6, 0.01],
      cliffs: ['Cliffs', 0, 1, 0.3, 0.01],
    },
  ],
]
export const islandSettings = Object.assign({}, ...islandGroups.map(([, group]) => group))
export const islandDefaults = Object.fromEntries(
  Object.entries(islandSettings).map(([key, [, , , usual]]) => [key, usual]),
)
