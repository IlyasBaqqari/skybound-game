// What a place sounds like while nothing is happening: a quiet bed that loops, with calls such as
// birds and gusts now and then, and water or lava when there's any near.
// `src/worlds/ambience.json` names the places, and `tools/sounds/ambience.py` makes them.
import * as T from 'three'
import settings from '../worlds/ambience.json'
import { lavaLevel } from '../worlds/shared/lava.js'
import { holdFrom, loadSounds, muted, playFrom, silence } from './sound.js'

const files = import.meta.glob('../../assets/ambience/*.mp3', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  lists = import.meta.glob('../../assets/ambience/*.json', { import: 'default', eager: true })
const folder = '../../assets/ambience/'
const { damp, randFloat, randFloatSpread, smoothstep } = T.MathUtils

// How slowly everything here comes and goes, in seconds.
const EASE = 0.6
const SLOW = { ease: EASE, fade: 0.4 }
// Water and lava are heard from this far off, in metres, and at their fullest from `near`.
const LIQUID = { near: 2, far: 42 }
// How many ways it looks for them, and how far. The last is far enough to tell a sea from a pond.
const LOOKS = { ways: 8, reach: [0, 4, 9, 16, 26, 42] }
// How much of the bed is left with their head under water.
const MUFFLED = 0.15

export const usualAmbience = (climate) => settings.usual[climate]

// Keeps one file loaded at a time.
function createPlayer() {
  let wanted = null,
    set = null
  return {
    use(name) {
      if (name === wanted) return
      wanted = name
      silence(set)
      set = null
      if (!files[folder + name + '.mp3']) return
      loadSounds(files[folder + name + '.mp3'], lists[folder + name + '.json']).then(
        (loaded) => wanted === name && (set = loaded),
        (error) => console.warn('No ambience', error),
      )
    },
    get set() {
      return set
    },
  }
}

function createPlace() {
  const player = createPlayer()
  let name = null,
    wait = 0,
    last = null
  return (next, dt, level) => {
    if (next !== name) {
      name = next
      wait = randFloat(2, 5)
    }
    player.use(name)
    const { set } = player
    if (!set) return
    holdFrom(set, 'bed', { ...SLOW, level, part: Math.random() })
    wait -= dt
    if (wait > 0) return
    wait = randFloat(...settings.places[name].every)
    const calls = Object.keys(set.list).filter((id) => id.startsWith('call') && id !== last)
    last = calls[Math.floor(Math.random() * calls.length)]
    playFrom(set, last, {
      gain: level * randFloat(0.35, 1),
      rate: 1 + randFloatSpread(0.08),
      pan: randFloatSpread(1.6),
    })
  }
}

export function createAmbience({ player, pos, region, climate, water }) {
  const place = createPlace(),
    wet = createPlayer(),
    hot = createPlayer()
  const waterLevel = (x, z) => (water.wet(x, z) ? water.waterAt(x, z) : undefined)
  let near = 0,
    sea = 0,
    heat = 0,
    look = 0,
    found = { near: 0, sea: 0, heat: 0 }

  // How close the nearest of something is, from 0 to 1, and how much of what's around is it.
  // `levelAt` gives its height at a spot, or nothing where there isn't any.
  function find(levelAt) {
    let closest = Infinity,
      hits = 0
    for (const reach of LOOKS.reach)
      for (let i = 0; i < (reach ? LOOKS.ways : 1); i++) {
        const angle = (i / LOOKS.ways) * Math.PI * 2,
          x = pos.x + Math.cos(angle) * reach,
          z = pos.z + Math.sin(angle) * reach
        const level = levelAt(x, z)
        if (level === undefined) continue
        hits++
        closest = Math.min(closest, Math.hypot(reach, Math.max(0, pos.y - level)))
      }
    return {
      near: 1 - smoothstep(closest, LIQUID.near, LIQUID.far),
      share: hits / (1 + LOOKS.ways * (LOOKS.reach.length - 1)),
    }
  }

  // Call it every frame that isn't paused. It fades out by itself once the calls stop.
  return function step(dt) {
    if (muted()) return
    look -= dt
    if (look <= 0) {
      look = 0.25
      const { near, share } = find(waterLevel)
      found = {
        near,
        sea: smoothstep(share, 0.4, 0.75),
        heat: find((x, z) => lavaLevel(region, x, z)).near,
      }
    }
    near = damp(near, found.near, 3, dt)
    sea = damp(sea, found.sea, 3, dt)
    heat = damp(heat, found.heat, 3, dt)
    const under = player.swimming ? smoothstep(player.under, 0.35, 0.8) : 0
    place(region.ambience ?? usualAmbience(climate()), dt, 1 - (1 - MUFFLED) * under)
    if (heat > 0.01) hot.use('lava')
    if (hot.set) holdFrom(hot.set, 'lava', { ...SLOW, level: heat * (1 - under) })
    if (near > 0.01) wet.use('water')
    if (!wet.set) return
    const above = near * (1 - under)
    holdFrom(wet.set, 'lake', { ...SLOW, level: above * Math.sqrt(1 - sea) })
    holdFrom(wet.set, 'shore', { ...SLOW, level: above * Math.sqrt(sea) })
    holdFrom(wet.set, 'under', { ...SLOW, ease: 0.12, level: under })
  }
}

// Plays a place in Studio without a runner in it. It gives back what stops it.
export function previewAmbience(name) {
  const place = createPlace(),
    every = 0.1
  const timer = setInterval(() => place(name, every, 1), every * 1000)
  return () => clearInterval(timer)
}
