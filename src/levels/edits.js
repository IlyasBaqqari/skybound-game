import { emptyWorld, read } from '../worlds/format/format.js'

// What Studio has changed in the original levels. One file for each level that has changes.
const files = import.meta.glob('./edits/*.json', { eager: true, import: 'default' })
export const levelEdits = Object.fromEntries(
  Object.entries(files).map(([path, file]) => [path.match(/(\d+)\.json$/)[1], file]),
)

// The world file format needs more than a level's file holds, such as the lie of the land.
export const levelFrame = (level) => ({
  ...emptyWorld({ id: 'level-' + level, name: 'Level ' + level, type: 'level' }),
  start: undefined,
})
const kept = [
  'objects',
  'brushes',
  'volumes',
  'pools',
  'paths',
  'pois',
  'oob',
  'sky',
  'light',
  'ambience',
  'pickup',
  'bookmarks',
  'groups',
]

// Everything a level's file adds, in the draft Studio edits and the game builds from.
export function readLevel(level, file = levelEdits[level]) {
  const { copies = [], models = {}, ...rest } = file,
    draft = read({ ...levelFrame(level), ...rest })
  for (const { at, size, turn = [0, 0, 0], model, ...o } of copies) {
    const [x, y, z] = at,
      [w, h, d] = size,
      [pitch, yaw, roll] = turn
    if (!models[model]) throw Error('Level ' + level + ' has a copy of something it doesn’t hold')
    const made = { kind: 'Replica', color: '#ffffff', x, y, z, w, h, d, pitch, yaw, roll }
    draft.objects.push({ ...o, ...made, model: models[model] })
  }
  return Object.fromEntries(kept.map((key) => [key, draft[key]]))
}
