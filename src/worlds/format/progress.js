import { worlds, legacyCount } from '../registry.js'

// What the player has found in each world file, stored by item id. Moving,
// reordering or editing items never changes who owns what.
const prefix = 'skybound-world-'
export const progressKey = (id) => prefix + id
const open = new Map()

export function worldProgress({ id, file }) {
  const known = open.get(id)
  if (known?.file === file) return known
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(prefix + id)) ?? {}
  } catch {}
  // Items since deleted from the file no longer count.
  const kept = (list, items = []) => {
    const ids = new Set(items.map((item) => item.id))
    return new Set((Array.isArray(list) ? list : []).filter((item) => ids.has(item)))
  }
  const progress = {
    file,
    found: kept(saved.found, file.collectibles),
    pieces: kept(saved.pieces, file.puzzle?.pieces),
    save() {
      try {
        localStorage.setItem(
          prefix + id,
          JSON.stringify({ found: [...this.found], pieces: [...this.pieces] }),
        )
      } catch {
        document.getElementById('saveWarning').hidden = false
      }
    },
  }
  open.set(id, progress)
  return progress
}
export const fileCounts = () =>
  worlds.slice(legacyCount).map((world) => worldProgress(world).found.size)
export const recordKey = (id, route) => prefix + id + '-run-' + route

export function forget(id) {
  open.delete(id)
  try {
    localStorage.removeItem(prefix + id)
  } catch {}
}
export function clearProgress() {
  open.clear()
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix)) localStorage.removeItem(key)
  } catch {}
}
// A solved puzzle in any world file can grant one of the existing powers.
export const granted = (kind) =>
  worlds.slice(legacyCount).some((world) => {
    const { puzzle } = world.file
    return (
      puzzle?.reward === kind &&
      puzzle.pieces?.length > 0 &&
      worldProgress(world).pieces.size === puzzle.pieces.length
    )
  })
