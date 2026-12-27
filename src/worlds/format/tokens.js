import { sliceGeometry } from '../solara-isles/isles.js'
import { coinMaker, ringMaker } from '../shared/tokens.js'

// The game's own rings, coins and slices, in any colour. The colour is dyed into the
// shape, so rings and coins all share one material. Slices also glow in their colour.
export function createTokens({ gold, sliceAreas }) {
  const dye = { ring: ringMaker(), coin: coinMaker(), slice: sliceGeometry() },
    made = new Map()
  return (token, color) => {
    const key = token + color
    if (!made.has(key)) {
      const material = token === 'slice' ? sliceAreas[0].material.clone() : gold
      if (token === 'slice') material.emissive.set(color)
      made.set(key, [dye[token](color), material])
    }
    return made.get(key)
  }
}
