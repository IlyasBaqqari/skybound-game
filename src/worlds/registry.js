import progression from './progression.json'
import { codes } from './format/code.js'
import { goals, rules, sizes, tokenOf } from './format/format.js'

// Every world, in the order they were made. The place in this list is only for
// this visit: saves and files use the id. The first three are legacy worlds,
// built by their own code. The rest are files, built from src/worlds/files.
export const worlds = [
  { id: 'highland-park', name: 'Highland Park', token: 'ring', total: 300, climate: 'highland' },
  { id: 'saffron-rift', name: 'Saffron Rift', token: 'coin', total: 300, climate: 'rift' },
  { id: 'solara-isles', name: 'Solara Isles', token: 'slice', total: 500, climate: 'isles' },
]
export const legacyCount = worlds.length

// Files that progression.json doesn't list are drafts. Builds and
// `npm run dev:tools` leave them out.
const files = import.meta.glob('./files/*.json', { eager: true, import: 'default' })

// The code some worlds are built on, by file name. Drafts are left out the same way.
const code = import.meta.glob('./code/*.js', { eager: true, import: 'default' })
for (const [path, made] of Object.entries(code))
  if (made) codes.set(path.slice('./code/'.length, -'.js'.length), made)

// Add a world file, or replace the copy already here. Studio does this to play
// a draft before it is saved.
export function registerWorld(file) {
  const world = {
    id: file.id,
    name: file.name,
    token: tokenOf(file),
    total: file.collectibles?.length ?? 0,
    quota: rules[file.rules ?? 'regular'],
    limit: sizes[file.size ?? 'standard'],
    climate: file.climate,
    // Levels are never part of the world order.
    level: file.type === 'level',
    goal: file.goal ?? goals[file.rules ?? 'regular'],
    file,
  }
  const at = worlds.findIndex((w) => w.id === file.id)
  if (at >= 0 && at < legacyCount) throw Error(file.name + ' uses the id of an original world')
  if (at < 0) return worlds.push(world) - 1
  worlds[at] = world
  return at
}
for (const file of Object.values(files)) if (file) registerWorld(file)
// Studio deleted this world's file. It keeps its place in the list until the next visit,
// because the worlds after it are known by theirs.
export function dropWorld(id) {
  const at = worlds.findIndex((w) => w.id === id)
  if (at >= legacyCount) worlds[at] = { ...worlds[at], gone: true }
}

// The order players unlock worlds in. Reaching a world's goal opens the next.
export const order = []
export function setOrder({ worlds: list }) {
  order.length = 0
  for (const { id, goal } of list) {
    const i = worlds.findIndex((w) => w.id === id)
    if (i < 0 || worlds[i].level || worlds[i].gone) continue
    order.push(i)
    // A file keeps its own goal, so it plays the same wherever it is placed.
    if (i < legacyCount) worlds[i].goal = goal
  }
}
setOrder(progression)

export const nextWorld = (i) => {
  const at = order.indexOf(i)
  return at < 0 ? undefined : order[at + 1]
}
export const accessible = (i, counts) => {
  const at = order.indexOf(i)
  if (at < 1) return at === 0
  const before = order[at - 1]
  return accessible(before, counts) && counts[before] >= worlds[before].goal
}
// Worlds stay unnamed until their portal opens.
export const worldName = (i, counts) =>
  accessible(i, counts) ? worlds[i].name : 'Undiscovered world'
