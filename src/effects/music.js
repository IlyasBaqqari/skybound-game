// Each world's music. `src/worlds/music.json` says which track goes where and how loud they all
// play, and `tools/sounds/music.py` makes them equally loud and joins up their ends.
import settings from '../worlds/music.json'
import { worlds } from '../worlds/registry.js'
import { loadSounds, startMusic } from './sound.js'
import { gainOf } from './volume.js'

const files = import.meta.glob('../../assets/music/*.mp3', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  lists = import.meta.glob('../../assets/music/*.json', { import: 'default', eager: true })
const folder = '../../assets/music/'

// A world's music stays in the world. A level has none unless it's been given its own.
export const usualMusic = (climate, inLevel) => (inLevel ? 'none' : settings.usual[climate])

// Gets a track ready for `startMusic`, or nothing if it has no music in it.
export async function loadTrack(name) {
  const file = files[folder + name + '.mp3']
  return file ? readTrack(file, lists[folder + name + '.json']) : null
}
export async function readTrack(file, places) {
  const { buffer, list, shift } = await loadSounds(file, places),
    [from, length] = list.track[0],
    // A loop that ends between two samples would lose some treble each time round.
    whole = (seconds) => Math.round(seconds * buffer.sampleRate) / buffer.sampleRate
  return { buffer, from: whole(from + shift), length: whole(length) }
}

// A choice of music, with the usual for anything left out.
export const withUsual = (own) => ({ track: null, volume: settings.volume, loop: true, ...own })

// Where an original world or level keeps its choice in the settings: under its id, or its number.
// One made in Studio has its choice in its own file.
export const originalKey = (session, region) => session.mode || worlds[region.worldIndex].id
export const originalMusic = (session, region) => settings.originals[originalKey(session, region)]

// A track carries on until a place needs a different one.
export function createMusic({ session, region, climate }) {
  let wanted = null,
    playing = null
  // Gets the music for this place while the screen is covered, so that it's there from the start.
  function prepare() {
    // Nothing is decoded for a player who has turned it off.
    if (!playing && !gainOf('music')) return
    const { track, volume, loop } = withUsual(region.music ?? originalMusic(session, region)),
      name = track ?? usualMusic(climate(), session.mode || region.level),
      id = [name, volume, loop].join()
    if (id === wanted?.id) return
    playing?.stop()
    playing = null
    // Only the latest choice can start, even when it's the same track as one still loading.
    const next = (wanted = { id, level: volume, loop, track: null })
    loadTrack(name).then(
      (loaded) => (next.track = loaded),
      (error) => console.warn('No music', error),
    )
  }
  // Call it every frame once the screen starts to clear, even behind a menu.
  function step() {
    prepare()
    if (playing || !wanted?.track) return
    playing = startMusic(wanted.track, wanted)
  }
  return { prepare, step }
}
