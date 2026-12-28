import { isGameKey } from '../core/save.js'

// Landing gear. The real save is copied before the tools can change anything.
// While a test save is in use the copy is frozen, even across reloads.
const KEY = 'skybound-dev-backup'

export function readSave() {
  const save = {}
  for (const key of Object.keys(localStorage).filter(isGameKey).sort())
    save[key] = localStorage.getItem(key)
  return save
}
// Replaces the whole save, or puts the old one back if storage refuses.
export function writeSave(next) {
  const before = readSave()
  const put = (save) => {
    for (const key of Object.keys(readSave())) localStorage.removeItem(key)
    for (const [key, value] of Object.entries(save)) localStorage.setItem(key, value)
  }
  try {
    put(next)
  } catch (error) {
    put(before)
    throw error
  }
}
function load() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY))
    return kept?.save ? kept : null
  } catch {
    return null
  }
}
function store(testing, save) {
  const kept = { at: new Date().toISOString(), testing, save }
  localStorage.setItem(KEY, JSON.stringify(kept))
}

export const backup = {
  get testing() {
    return !!load()?.testing
  },
  // Call before anything that can change the save. Throws if there is no copy.
  // Always copies the save as it is now, including progress since the page loaded.
  protect() {
    if (load()?.testing) return
    try {
      store(true, readSave())
    } catch {
      throw Error('Could not back up your save, so nothing was changed.')
    }
    if (!load()?.testing) throw Error('Could not back up your save, so nothing was changed.')
  },
  // Go back to the save in use, not the one from before it, when a test save ends.
  adopt() {
    if (load()?.testing) store(true, readSave())
  },
  // Without a test save, the save in use is already the real one.
  restore() {
    const kept = load()
    if (!kept?.testing) return
    writeSave(kept.save)
    store(false, kept.save)
  },
  keep() {
    store(false, readSave())
  },
  // The game keeps its save in memory and writes all of it. Another tab still
  // on the test save would write that over the real one, so it has to reload.
  onEndedElsewhere(reload) {
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY) return
      const was = /"testing":true/.test(e.oldValue)
      if (was && !backup.testing) reload()
    })
  },
}
