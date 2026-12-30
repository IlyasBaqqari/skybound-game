// Raise this when a change makes older saves wrong. The next load then starts a
// new game, so nothing has to convert old saves. Seeded test saves need the same
// number, in tests/helpers/existing-player.mjs and tests/progression/reset.mjs.
export const SAVE_VERSION = '1'
export const versionKey = 'skybound-save-version'
// How the player likes to play, not progress, so a new game keeps them.
export const autoRunKey = 'skybound-auto-run'
export const showKeysKey = 'skybound-show-keys'
export const swapSidesKey = 'skybound-swap-sides'
export const firstPersonKey = 'skybound-first-person'
export const soundVolumeKey = 'skybound-sound-volume'
export const musicVolumeKey = 'skybound-music-volume'
export const isChoice = (key) =>
  [autoRunKey, showKeysKey, swapSidesKey, firstPersonKey, soundVolumeKey, musicVolumeKey].includes(
    key,
  )

// The developer tools keep their own keys under dev-, which aren't the game's.
export const isGameKey = (key) => /^(skybound|valley)-(?!dev-)/.test(key)

// main.js imports this file first, so it runs before anything reads the save.
try {
  if (localStorage.getItem(versionKey) !== SAVE_VERSION) {
    for (const key of Object.keys(localStorage))
      if (isGameKey(key) && !isChoice(key)) localStorage.removeItem(key)
    localStorage.setItem(versionKey, SAVE_VERSION)
  }
} catch {}
