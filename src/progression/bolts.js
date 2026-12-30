import * as T from 'three'
import { boltColor, boltShape, enamel } from '../worlds/shared/tokens.js'

export function createBolts({ world, bolts }) {
  const shape = boltShape()
  const lime = enamel(boltColor, 0.42)

  function lightning(x, y, z) {
    const o = new T.Mesh(shape, lime)
    o.position.set(x, y + 1.15, z)
    world.add(o)
    bolts.push({ o, y: y + 1.15, cooldown: 0 })
  }
  return { lightning }
}
