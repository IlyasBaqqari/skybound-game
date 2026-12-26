import { aviator, trailblazer } from './highland.js'
import { diver, islander, macaw } from './isles.js'
import { duneScout, guardian } from './rift.js'
import { deepCurrent, fox, knight, rebel, ronin, stardust } from './trials.js'
import { sculptor } from '../sculpt.js'

// What each outfit is cut from, in the order they're listed in outfits.js.
export const designs = [
  ...Array(3).fill(trailblazer),
  ...Array(2).fill(aviator),
  ...Array(3).fill(duneScout),
  ...Array(2).fill(guardian),
  ...Array(3).fill(islander),
  ...Array(3).fill(diver),
  ...Array(3).fill(macaw),
  rebel,
  knight,
  stardust,
  fox,
  deepCurrent,
  ronin,
]

// One outfit's shapes, as a single skin over the resting figure.
export function cut(index) {
  const s = sculptor()
  designs[index](s, index)
  return s.finish(true).whole
}
