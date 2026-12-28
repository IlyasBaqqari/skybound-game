import { chance } from './noise.js'
import { shapes } from './terrain.js'

// Sky islands made from a few numbers. They come out as ordinary floating land shapes, so
// each one can be moved, resized or sculpted afterwards like any other.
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
      height: ['Height above the ground level', -60, 240, 12, 1],
      rise: ['Height differences', 0, 200, 40, 1],
    },
  ],
  [
    'Size',
    {
      size: ['Size', 6, 180, 36, 1],
      vary: ['Size differences', 0, 1, 0.6, 0.01],
      long: ['Longer than wide', 0, 1, 0.25, 0.01],
      thick: ['Thickness', 0.15, 2, 0.55, 0.01],
    },
  ],
  [
    'Shape',
    {
      rough: ['Uneven outline', 0, 1, 0.5, 0.01],
      bumps: ['Uneven top', 0, 2, 0.4, 0.01],
      hills: ['Hills on top', 0, 1, 0.25, 0.01],
      dome: ['Dome or dish', -1, 1, 0.15, 0.01],
      edge: ['Edge slope', 0, 1, 0.15, 0.01],
      tilt: ['Tilt', 0, 20, 0, 1],
      crag: ['Cragginess', 0, 1, 0.2, 0.01],
      belly: ['Pointed underside', 0.15, 1, 0.95, 0.01],
      drip: ['Rough underside', 0, 1, 0.3, 0.01],
    },
  ],
]
export const islandSettings = Object.assign({}, ...islandGroups.map(([, group]) => group))
export const islandDefaults = Object.fromEntries(
  Object.entries(islandSettings).map(([key, [, , , usual]]) => [key, usual]),
)
const PREFIX = 'sky-island-'
export const isMade = (id) => String(id).startsWith(PREFIX)
const round = (v, to = 2) => +v.toFixed(to)

export function makeIslands(settings, ground, limit) {
  const o = { ...islandDefaults, layout: 'scatter', seed: 1, surface: 'ground', ...settings },
    { seed } = o,
    placed = [],
    made = []
  const roll = (n, k) => chance(n, k, seed),
    spread = Math.min(o.spread, limit - 20)
  // Where the nth try would like to go: x and z as shares of the spread, and its height.
  function spot(n, attempt) {
    const k = n + attempt * 1000,
      a = roll(k, 1) * Math.PI * 2,
      t = o.count > 1 ? n / (o.count - 1) : 0
    if (o.layout === 'ring') {
      const at = (n / o.count) * Math.PI * 2 + attempt * 0.05,
        r = 1 + (roll(k, 2) - 0.5) * 0.24
      return [r * Math.cos(at), r * Math.sin(at), roll(k, 3)]
    }
    if (o.layout === 'spiral') {
      const at = t * Math.PI * 2 * (1 + o.count / 14) + attempt * 0.04,
        r = 1 - 0.72 * t + attempt * 0.01
      return [r * Math.cos(at), r * Math.sin(at), t]
    }
    if (o.layout === 'trail') {
      const bend = Math.sin(t * 7 + seed) * 0.5 + (roll(k, 2) - 0.5) * 0.25
      return [bend, 1 - 2 * t, 0.5 + 0.5 * Math.sin(t * 5 + seed * 1.7)]
    }
    if (o.layout === 'clusters') {
      const group = n % Math.max(2, Math.round(o.count / 6)),
        at = roll(group, 11) * Math.PI * 2,
        far = 0.35 + 0.6 * roll(group, 12),
        r = 0.3 * Math.sqrt(roll(k, 2)) + attempt * 0.006
      return [
        far * Math.cos(at) + r * Math.cos(a),
        far * Math.sin(at) + r * Math.sin(a),
        0.6 * roll(group, 13) + 0.4 * roll(k, 3),
      ]
    }
    const r = Math.sqrt(roll(k, 2))
    return [r * Math.cos(a), r * Math.sin(a), roll(k, 3)]
  }
  for (let n = 0; n < o.count; n++) {
    const size = o.size * (1 + o.vary * (1.5 * roll(n, 4) * roll(n, 5) + 0.35 * roll(n, 6) - 0.55)),
      long = 1 + o.long * 1.6 * roll(n, 7),
      w = Math.max(4, size / Math.sqrt(long)),
      d = Math.max(4, size * Math.sqrt(long)),
      h = Math.max(2, size * o.thick * (0.8 + 0.4 * roll(n, 8))),
      reach = Math.max(w, d) / 2
    let found = null
    for (let attempt = 0; attempt < 40 && !found; attempt++) {
      const [u, v, up] = spot(n, attempt),
        x = u * spread,
        z = v * spread,
        top = ground + o.height + o.rise * up
      if (Math.max(Math.abs(x), Math.abs(z)) + reach > limit) continue
      // One may pass over another when there is room for a jump between them.
      if (
        placed.every(
          (p) =>
            Math.hypot(p.x - x, p.z - z) > p.reach + reach + o.gap ||
            top - h > p.top + 8 ||
            p.top - p.h > top + 8,
        )
      )
        found = { x, z, top, h, reach }
    }
    if (!found) continue
    placed.push(found)
    made.push({
      kind: 'Terrain',
      id: PREFIX + (n + 1),
      name: 'Sky island ' + (n + 1),
      shape: 'island',
      pitch: 0,
      roll: 0,
      yaw: Math.round(roll(n, 9) * 359),
      ...shapes.island.options,
      x: round(found.x),
      // The flat of the top sits at the chosen height.
      y: round(found.top - h),
      z: round(found.z),
      w: round(w),
      h: round(h),
      d: round(d),
      seed: Math.floor(roll(n, 10) * 9999),
      rough: o.rough,
      bumps: o.bumps,
      dome: o.dome,
      hills: round(o.hills * (0.4 + 0.6 * roll(n, 16))),
      edge: o.edge,
      tiltX: Math.round((roll(n, 14) - 0.5) * 2 * o.tilt),
      tiltZ: Math.round((roll(n, 15) - 0.5) * 2 * o.tilt),
      crag: o.crag,
      belly: o.belly,
      drip: o.drip,
      surface: o.surface,
      sides: 'auto',
      color: '#ffffff',
      sideColor: null,
      effect: null,
      solid: false,
    })
  }
  return made
}
// Whether someone has changed an island since it was made.
export const untouched = (o, made) =>
  !!made &&
  !o.strokes?.length &&
  !o.group &&
  Object.keys(made).every((k) => (o[k] ?? null) === (made[k] ?? null))
