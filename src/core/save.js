// Raise this when a change makes older saves wrong. The next load then starts a
// new game, so nothing has to convert old saves.
export const SAVE_VERSION = '1'
export const versionKey = 'skybound-save-version'
export const autoRunKey = 'skybound-auto-run'

export const isGameKey = (key) =>
  /^(skybound|valley)-/.test(key) && !key.startsWith('skybound-dev-')

// main.js imports this file first, so it runs before anything reads the save.
try {
  if (localStorage.getItem(versionKey) !== SAVE_VERSION) {
    for (const key of Object.keys(localStorage))
      // Auto-run is a control choice, not progress.
      if (isGameKey(key) && key !== autoRunKey) localStorage.removeItem(key)
    localStorage.setItem(versionKey, SAVE_VERSION)
  }
} catch {}
