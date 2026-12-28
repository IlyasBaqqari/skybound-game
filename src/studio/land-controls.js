// How a land shape is built, in groups. Studio shows the ones its shape uses.
export const landGroups = [
  ['Outline', { corner: 'Roundness', taper: 'Taper', bend: 'Bend' }],
  [
    'Sides',
    {
      edge: 'Side slope',
      round: 'Side curve',
      bulge: 'Bulge',
      steps: 'Terraces',
      soft: 'Softer steps',
      ledges: 'Ledges',
      ledge: 'Ledge depth',
      leanX: 'Steeper left or right',
      leanZ: 'Steeper front or back',
    },
  ],
  [
    'Top',
    {
      hills: 'Hills on top',
      dome: 'Dome or dish',
      tiltX: 'Tilt sideways',
      tiltZ: 'Tilt front to back',
      landing: 'Flat landing',
      hollow: 'Hollow depth',
      rim: 'Rim width',
      cap: 'Capped from the top',
    },
  ],
  ['Opening', { gap: 'Width', rise: 'Height', square: 'Squareness' }],
  ['Underside', { belly: 'Depth', drip: 'Roughness' }],
  [
    'Unevenness',
    {
      seed: 'Seed',
      rough: 'Outline',
      bumps: 'Surface',
      scale: 'Bump size',
      crag: 'Cragginess',
    },
  ],
  ['Blending', { join: 'Into the ground', merge: 'Into neighbours' }],
]
export const landControls = Object.assign({}, ...landGroups.map(([, group]) => group))
const metres = (v) => (+v ? v + ' m' : 'Off'),
  units = {
    join: metres,
    merge: metres,
    steps: String,
    seed: String,
    ledges: (v) => (+v ? v : 'None'),
    tiltX: (v) => v + '°',
    tiltZ: (v) => v + '°',
    scale: (v) => Math.round(v * 100) + '%',
  }
export const landValue = (key, value) =>
  units[key]?.(value) ?? (+value ? Math.round(value * 100) + '%' : key in signed ? 'None' : '0%')
const signed = { taper: 1, bend: 1, bulge: 1, leanX: 1, leanZ: 1, dome: 1 }
export const landStep = (key, [min, max]) =>
  ({ scale: 0.05, join: 0.5, merge: 0.5 })[key] ?? (max - min > 2 ? 1 : 0.01)
