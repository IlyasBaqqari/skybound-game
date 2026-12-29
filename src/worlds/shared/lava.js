import { atLava, lavaY } from '../solara-isles/isles.js'

// How high lava stands at a spot, or nothing where there isn't any: a pool in a world file,
// or the crater of Solara Isles.
export const lavaLevel = (region, x, z) =>
  region.lavaAt?.(x, z) ?? (region.isles && atLava(x, z) ? lavaY : undefined)
