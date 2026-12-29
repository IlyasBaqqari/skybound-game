import { climateNames, climates } from '../../core/climate.js'

// The sky, clouds and far scenery of a world. A world file lists only what
// differs from its climate, so an empty sky looks exactly like the originals.
export const skies = {
  auto: { name: 'Match the environment' },
  clear: { name: 'Clear day', top: '#1f6fe0', horizon: '#cfeeff', sun: '#fff6e0' },
  dawn: {
    name: 'Dawn',
    top: '#5b7fd6',
    horizon: '#ffcfae',
    sun: '#ffd9b0',
    disc: 'sun',
    clouds: { color: '#ffe6dc' },
  },
  sunset: {
    name: 'Sunset',
    top: '#39409e',
    horizon: '#ff8f5a',
    sun: '#ffb37a',
    disc: 'sun',
    clouds: { color: '#ffc3a8' },
    light: { sun: 0.95, fill: 0.81 },
  },
  dusk: {
    name: 'Dusk',
    top: '#1b1f52',
    horizon: '#a35a9c',
    sun: '#d9b0f0',
    stars: 0.45,
    night: 0.5,
    clouds: { color: '#8f6fa8' },
    light: { sun: 0.7, fill: 0.65 },
  },
  night: {
    name: 'Night',
    top: '#060a1f',
    horizon: '#24396b',
    sun: '#9db6f2',
    stars: 1,
    night: 1,
    disc: 'moon',
    clouds: { amount: 0.25, color: '#3b4c78' },
    light: { sun: 0.52, fill: 0.49 },
  },
  overcast: {
    name: 'Overcast',
    top: '#8fa1b3',
    horizon: '#c9d2da',
    sun: '#dfe6ee',
    clouds: { amount: 1, color: '#c4cdd6', size: 1.6 },
    light: { sun: 0.62, fill: 1.14 },
  },
  storm: {
    name: 'Storm',
    top: '#2c3644',
    horizon: '#66758a',
    sun: '#b9c8dc',
    night: 0.2,
    clouds: { amount: 1, color: '#55606f', size: 1.9, height: 85 },
    light: { sun: 0.48, fill: 0.76 },
  },
  candy: {
    name: 'Candy',
    top: '#7a5cff',
    horizon: '#ffb8ec',
    sun: '#ffe3f4',
    clouds: { color: '#ffd3f1', size: 1.3 },
  },
  alien: {
    name: 'Alien',
    top: '#0d3b3e',
    horizon: '#a8e86b',
    sun: '#e8ffbf',
    stars: 0.3,
    night: 0.3,
    disc: 'moon',
    clouds: { color: '#cdf5a0', amount: 0.3 },
  },
}
export const discs = { none: 'None', sun: 'Sun', moon: 'Moon' }
export const edges = {
  auto: 'Match the environment',
  none: 'None',
  mountains: 'Mountains',
  mesas: 'Mesas',
  hills: 'Rolling hills',
  islands: 'Sea stacks',
  forest: 'Forest',
  spires: 'Rock spires',
  crystals: 'Crystals',
  city: 'City skyline',
  floating: 'Floating islands',
}
// Least, most and usual, for every number a sky can set.
export const skyLimits = {
  stars: [0, 1, 0],
  'clouds.amount': [0, 1, 0.45],
  'clouds.height': [20, 260, 125],
  'clouds.size': [0.3, 3, 1],
  'clouds.flat': [0, 1, 0.45],
  // Fog above a height, where it starts to change and over how many metres. Without these it is
  // the same at every height.
  'fog.above': [0, 10, 0],
  'fog.from': [-50, 250, 30],
  'fog.over': [1, 200, 40],
  'edge.amount': [0.05, 1, 0.5],
  'edge.height': [0.2, 3, 1],
  'edge.fade': [0, 1, 0.55],
}
const edgeColours = {
  mountains: '#48759d',
  mesas: '#c4683f',
  hills: '#5f9e5a',
  islands: '#5d7f86',
  forest: '#2f6e50',
  spires: '#6f6478',
  crystals: '#69cfe6',
  city: '#54698c',
  floating: '#6fae66',
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0')
const number = (c) => (typeof c === 'number' ? c : parseInt(c.slice(1), 16))
// Mixed as screen colours, which is how the sky itself is painted.
function blend(a, b, t) {
  ;[a, b] = [number(a), number(b)]
  let out = 0
  for (const shift of [16, 8, 0]) {
    const x = (a >> shift) & 255,
      y = (b >> shift) & 255
    out |= Math.round(x + (y - x) * t) << shift
  }
  return out
}
const brightness = (c) => {
  const n = number(c)
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255
}
const climateOf = (name) => climates[climateNames.indexOf(name)]

// What a sky shows, once its preset and climate have filled the gaps. Studio's Sky page
// reads this, so everything here is a plain colour or number.
export function resolveSky(sky, climate) {
  const preset = skies[sky?.preset] ?? {},
    own = climateOf(climate),
    kind = sky?.edge?.kind ?? 'auto',
    pick = (key, usual) => sky?.[key] ?? preset[key] ?? usual,
    horizon = pick('horizon', hex(own.horizon))
  return {
    top: pick('top', hex(own.zenith)),
    horizon,
    haze: sky?.haze ?? horizon,
    sun: pick('sun', hex(own.light)),
    stars: pick('stars', 0),
    disc: pick('disc', 'auto'),
    night: preset.night ?? 0,
    clouds: {
      amount: skyLimits['clouds.amount'][2],
      height: skyLimits['clouds.height'][2],
      size: 1,
      flat: skyLimits['clouds.flat'][2],
      color: hex(own.cloud[0]),
      ...preset.clouds,
      ...sky?.clouds,
    },
    fog: {
      above: skyLimits['fog.above'][2],
      from: skyLimits['fog.from'][2],
      over: skyLimits['fog.over'][2],
      ...sky?.fog,
    },
    edge: { kind, amount: 0.5, height: 1, fade: 0.55, color: edgeColours[kind], ...sky?.edge },
    // Which parts differ from the climate's own.
    dome: !!(preset.top || sky?.top || sky?.horizon),
    puffs: !!(preset.clouds || Object.keys(sky?.clouds ?? {}).length),
    far: kind !== 'auto',
  }
}

// The one look a world has. Lighting, the sky, water and far scenery all read it, so a
// chosen sky colours everything the way an original world's does.
export function lookOf({ climate, sky, light }) {
  const own = climateOf(climate),
    { sun = 1, fill = 1 } = light ?? {},
    look = { ...own, power: own.power * sun, fill: own.fill * fill }
  if (!sky || !Object.keys(sky).length) return look
  const chosen = resolveSky(sky, climate),
    { top, horizon, disc, clouds } = chosen
  look.light = number(chosen.sun)
  look.stars = chosen.stars
  look.night = chosen.night
  if (sky.haze) look.haze = number(sky.haze)
  if (chosen.dome) {
    const lit = brightness(horizon)
    look.zenith = number(top)
    look.horizon = number(horizon)
    look.middle = blend(horizon, top, 0.5)
    look.above = blend(0xffffff, top, 0.3)
    look.below = blend(own.below, horizon, 0.25)
    look.ridge = [blend(horizon, top, 0.5), blend(horizon, top, 0.24)]
    // Water is as bright as the sky above it.
    look.water = own.water.map((c) =>
      blend(blend(0, c, Math.min(1, 0.25 + 0.85 * lit)), horizon, 0.08),
    )
  }
  if (chosen.puffs || chosen.dome) {
    const color = clouds.color
    look.cloud = [number(color), blend(color, top, 0.4)]
  }
  if (disc === 'none') Object.assign(look, { sun: false, moon: false })
  else if (disc === 'moon') Object.assign(look, { sun: false, moon: true })
  else if (disc === 'sun') {
    const [x, y, z] = own.disc
    Object.assign(look, { sun: true, moon: false, dusk: 1, disc: [x, Math.min(y, 0.2), z] })
  }
  return look
}
