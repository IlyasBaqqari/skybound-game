import * as T from 'three'
import { makeCrate } from '../cosmetics/crate.js'
import { column } from '../effects/column.js'
import { kinds, particlePool } from '../effects/particles.js'
import { items } from '../player/equipment.js'

// One crate on show, with its light and glints.
function createCrate(scene) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const { crate } = makeCrate()
  crate.scale.setScalar(0.85)
  const beam = column(0xffd45c)
  beam.scale.set(1.9, 0.8, 1.9)
  const motes = particlePool(root, 20)
  root.add(crate, beam)
  return {
    root,
    draw(time) {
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

// Equipment waiting to be found: the paraglider on the Highland summit, the wingsuit on
// Sunspire, and whatever crates a world file has.
export function createFinds({
  scene,
  equipment,
  region,
  session,
  mountainPath,
  platforms,
  onFind,
}) {
  // Most worlds have one crate at most, so another is only made for a world with two.
  const crates = [createCrate(scene)]
  let waiting = []
  // The wingsuit waits near the end of Sunspire's launch deck, facing the hoops.
  function original() {
    if (!region.worldIndex) return [{ id: 'glider', ...mountainPath.at(-1) }]
    const deck = region.worldIndex === 1 && platforms.find((p) => p.sailRun === 'Sunwake')
    return deck ? [{ id: 'wingsuit', x: deck.x + deck.w / 2 - 4.5, y: deck.y, z: deck.z }] : []
  }
  function spots() {
    if (session.mode || region.level) return []
    if (!region.file) return original()
    // While a world is being edited, Studio draws its own.
    return region.editing ? [] : region.crates
  }
  return {
    place() {
      for (const { root } of crates) root.visible = false
      waiting = spots()
        // A playtest starts with everything, and its crates still have to open.
        .filter(({ id }) => !equipment.owns(id) || (region.file && region.studio))
        .map(({ id, x, y, z }, i) => {
          const crate = (crates[i] ??= createCrate(scene))
          crate.root.position.set(x, y, z)
          crate.root.visible = true
          return { id, crate }
        })
    },
    get waiting() {
      return waiting.length ? items[waiting[0].id] : null
    },
    step(pos, grounded) {
      if (!waiting.length || !grounded) return
      const found = waiting.find(({ crate }) => pos.distanceTo(crate.root.position) <= 2.4)
      if (!found) return
      waiting = waiting.filter((w) => w !== found)
      found.crate.root.visible = false
      if (!equipment.find(found.id)) equipment.select(found.id)
      onFind(found.id)
    },
    draw(time) {
      for (const { crate } of waiting) crate.draw(time)
    },
  }
}
