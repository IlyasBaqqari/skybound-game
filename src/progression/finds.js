import * as T from 'three'
import { makeCrate } from '../cosmetics/crate.js'
import { beacon, beaconParticles, beamStrength, drawBeacon } from '../effects/beacons.js'
import { particlePool } from '../effects/particles.js'
import { items } from '../player/equipment.js'

const light = { ring: 0xffe08a, glint: 0xffe9a0 },
  foot = { x: 0, y: 0, z: 0 }

// One crate on show, with its light and glints.
function createCrate(scene) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const { crate } = makeCrate()
  crate.scale.setScalar(0.85)
  const beam = beacon(0xffd45c, 0.8)
  const motes = particlePool(root, beaconParticles)
  root.add(crate, beam)
  return {
    root,
    draw(time, pos) {
      beam.material.opacity = beamStrength(pos.distanceTo(root.position))
      crate.rotation.y = time * 0.9
      crate.position.y = 1.35 + 0.12 * Math.sin(time * 2)
      motes.begin()
      drawBeacon(motes, foot, time, light)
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
    draw(time, pos) {
      for (const { crate } of waiting) crate.draw(time, pos)
    },
  }
}
