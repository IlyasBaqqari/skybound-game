import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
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
  const crate = new T.Mesh(
    new RoundedBoxGeometry(1.1, 0.75, 0.8, 3, 0.1),
    new T.MeshStandardMaterial({ color: 0xec6438 }),
  )
  crate.position.y = 1.35
  const strap = new T.Mesh(
    new RoundedBoxGeometry(0.2, 0.8, 0.86, 2, 0.05),
    new T.MeshStandardMaterial({ color: 0x1f3a4a }),
  )
  crate.add(strap)
  const ring = new T.Mesh(
    new T.TorusGeometry(1.35, 0.06, 8, 56),
    new T.MeshBasicMaterial({ color: 0xffe98a }),
  )
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.12
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.5, 0.5, 34, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffd45c,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    }),
  )
  beam.position.y = 17
  root.add(crate, ring, beam)
  let waiting = null
  // The wingsuit waits near the end of Sunspire's launch deck, facing the hoops.
  function spot() {
    if (!region.worldIndex) return mountainPath.at(-1)
    const deck = platforms.find((p) => p.sailRun === 'Sunwake')
    return deck && { x: deck.x + deck.w / 2 - 4.5, y: deck.y, z: deck.z }
  }
  return {
    place() {
      const id = session.mode ? null : ['glider', 'wingsuit'][region.worldIndex]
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
    },
  }
}
