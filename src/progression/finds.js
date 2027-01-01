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
  crate.position.y = 1.35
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
// Sunspire, and whatever crates Studio has added or a world file has.
export function createFinds({
  scene,
  equipment,
  region,
  session,
  mountainPath,
  platforms,
  onFind,
}) {
  const crates = []
  // Every crate in the world, and the ones still to be opened.
  let gear = [],
    waiting = []
  // The wingsuit waits near the end of Sunspire's launch deck, facing the hoops.
  function original() {
    if (!region.worldIndex) return [{ item: 'glider', ...mountainPath.at(-1) }]
    const deck = region.worldIndex === 1 && platforms.find((p) => p.sailRun === 'Sunwake')
    return deck ? [{ item: 'wingsuit', x: deck.x + deck.w / 2 - 4.5, y: deck.y, z: deck.z }] : []
  }
  function spots() {
    if (session.mode || region.level) return []
    if (!region.file) return original()
    // While a world is being edited, Studio draws its own.
    return region.editing ? [] : region.crates
  }
  function add({ item, x, y, z }) {
    const { root, draw } = (crates[gear.length] ??= createCrate(scene))
    root.position.set(x, y, z)
    gear.push({ item, x, y, z, root, draw })
  }
  return {
    add,
    build() {
      gear = []
      spots().forEach(add)
    },
    // Everything Studio can move.
    get gear() {
      return gear
    },
    // Take away the ones added after the first few.
    trim(count) {
      gear.length = count
    },
    place() {
      for (const { root } of crates) root.visible = false
      // A playtest can start with everything, and its crates still have to open.
      waiting = gear.filter(({ item, y }) => y > -9999 && (region.studio || !equipment.owns(item)))
      for (const { root, x, y, z } of waiting) {
        root.position.set(x, y, z)
        root.visible = true
      }
    },
    get waiting() {
      return waiting.length ? items[waiting[0].item] : null
    },
    step(pos, grounded) {
      if (!waiting.length || !grounded) return
      const found = waiting.find(({ root }) => pos.distanceTo(root.position) <= 2.4)
      if (!found) return
      const { item } = found
      // Any others with the same thing inside have nothing more to give.
      for (const { root } of waiting.filter((w) => w.item === item)) root.visible = false
      waiting = waiting.filter((w) => w.item !== item)
      if (!equipment.find(item)) equipment.select(item)
      onFind(item)
    },
    draw(time, pos) {
      for (const crate of waiting) crate.draw(time, pos)
    },
  }
}
