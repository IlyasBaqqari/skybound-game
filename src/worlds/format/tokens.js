import { sliceGeometry } from '../solara-isles/isles.js'

// The game's own rings, coins and slices, in any colour.
export function createTokens({ ringGeometry, gold, coinGeometry, coinAreas, sliceAreas }) {
  const makeSlice = sliceGeometry(),
    made = new Map()
  const base = {
    ring: [ringGeometry, gold],
    coin: [coinGeometry, coinAreas[0].material],
    slice: [sliceAreas[0].geometry, sliceAreas[0].material],
  }
  return (token, color) => {
    const key = token + color
    if (!made.has(key)) {
      const [geometry, source] = base[token],
        material = source.clone()
      if (token !== 'slice') material.color.set(color)
      material.emissive.set(color)
      material.emissiveIntensity = Math.max(source.emissiveIntensity, 0.12)
      made.set(key, [token === 'slice' ? makeSlice(color) : geometry, material])
    }
    return made.get(key)
  }
}
