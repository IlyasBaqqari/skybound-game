import * as T from 'three'
import { makeCrate } from '../cosmetics/crate.js'
import { column } from '../effects/column.js'
import { kinds, particlePool } from '../effects/particles.js'
import { items } from '../player/equipment.js'

// Equipment waiting at the top of a climb: the paraglider on the Highland
// summit and the wingsuit on Sunspire.
export function createFinds({
  scene,
  equipment,
  region,
  session,
  mountainPath,
  platforms,
  onFind,
}) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const { crate } = makeCrate()
  crate.scale.setScalar(0.85)
  const beam = column(0xffd45c)
  beam.scale.set(1.9, 0.8, 1.9)
  const motes = particlePool(root, 20)
  root.add(crate, beam)
  let waiting = null
  // The wingsuit waits near the end of Sunspire's launch deck, facing the hoops.
  function spot() {
    if (!region.worldIndex) return mountainPath.at(-1)
    const deck = platforms.find((p) => p.sailRun === 'Sunwake')
    return deck && { x: deck.x + deck.w / 2 - 4.5, y: deck.y, z: deck.z }
  }
  return {
    place() {
      const id =
        session.mode || session.studioBlank ? null : ['glider', 'wingsuit'][region.worldIndex]
      const top = id && spot()
      waiting = top && !equipment.owns(id) ? id : null
      root.visible = !!waiting
      if (waiting) root.position.copy(top)
    },
    get waiting() {
      return waiting && items[waiting]
    },
    step(pos, grounded) {
      if (!waiting || !grounded || pos.distanceTo(root.position) > 2.4) return
      const id = waiting
      waiting = null
      root.visible = false
      equipment.find(id)
      onFind(id)
    },
    draw(time) {
      if (!waiting) return
      crate.rotation.y = time * 0.9
      crate.position.y = 1.35 + 0.12 * Math.sin(time * 2)
      motes.begin()
      for (let i = 0; i < 2; i++) {
        const t = (time * 0.4 + i / 2) % 1
        motes.put(kinds.ring, 0, 0.1, 0, 0.8 + 1.1 * t, 0xffe08a, Math.min(1, 4 * t), t, i, 1)
      }
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4 + time * 0.7,
          t = (time * 0.3 + i * 0.618) % 1
        const size = 0.15 * Math.sin(Math.PI * t)
        motes.put(kinds.glint, 1.1 * Math.sin(a), 0.2 + 2.6 * t, 1.1 * Math.cos(a), size, 0xffe9a0)
      }
      motes.end()
    },
  }
}
