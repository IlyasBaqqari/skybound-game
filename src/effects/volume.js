// How loud the player wants the sound effects and the music. Each goes from 0, which is off, to
// `most`. At `usual` everything plays just as loud as it was made.
import { musicVolumeKey, soundVolumeKey } from '../core/save.js'

export const VOLUME = { most: 10, usual: 5 }
const keys = { sound: soundVolumeKey, music: musicVolumeKey }
const chosen = {},
  listeners = { sound: [], music: [] }

for (const kind in keys) {
  chosen[kind] = VOLUME.usual
  try {
    const saved = localStorage.getItem(keys[kind]),
      level = Number(saved)
    if (saved && Number.isInteger(level) && level >= 0 && level <= VOLUME.most) chosen[kind] = level
  } catch {}
}

export const volume = (kind) => chosen[kind]

// What to multiply the sound by. Ears need bigger steps on the way down than on the way up.
export function gainOf(kind) {
  const share = chosen[kind] / VOLUME.usual
  return share < 1 ? share ** 2 : share
}

export function setVolume(kind, level) {
  chosen[kind] = level
  try {
    localStorage.setItem(keys[kind], level)
  } catch {}
  for (const listener of listeners[kind]) listener()
}

export const onVolume = (kind, listener) => listeners[kind].push(listener)
