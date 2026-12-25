import * as T from 'three'
import { items } from '../player/equipment.js'

// Equipment waiting at the top of a climb: the paraglider on the Highland
// summit and the wingsuit on Sunspire.
export function createFinds({ scene, equipment, region, session, mountainPath, height, onFind }) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const crate = new T.Mesh(
    new T.BoxGeometry(1.1, 0.75, 0.8),
    new T.MeshStandardMaterial({ color: 0xff7a2c, flatShading: true }),
  )
  crate.position.y = 1.35
  const strap = new T.Mesh(
    new T.BoxGeometry(0.2, 0.8, 0.86),
    new T.MeshStandardMaterial({ color: 0x173150, flatShading: true }),
  )
  crate.add(strap)
  const ring = new T.Mesh(
    new T.TorusGeometry(1.35, 0.06, 6, 40),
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
  // A Super Jump token already stands on the Highland summit, so set the crate
  // beside it on the most level side.
  function beside({ x, y, z }) {
    const spots = Array.from({ length: 16 }, (_, i) => {
      const u = x + 4 * Math.sin((i * Math.PI) / 8),
        v = z + 4 * Math.cos((i * Math.PI) / 8)
      return { x: u, y: height(u, v), z: v }
    })
    return spots.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a))
  }
  return {
    place() {
      const id = session.mode ? null : ['glider', 'wingsuit'][region.worldIndex]
      const top = mountainPath.at(-1)
      waiting = id && top && !equipment.owns(id) ? id : null
      root.visible = !!waiting
      if (waiting) root.position.copy(region.worldIndex ? top : beside(top))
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
