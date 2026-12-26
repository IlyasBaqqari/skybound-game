import * as T from 'three'
import { curves } from '../core/curves.js'

export function setupTemplate(game, item) {
  const {
    terrain: { surface, region },
    session,
    landscapeSource,
    platforms,
    blocks,
    grove,
    portal,
    abilities,
    bolts,
    rings,
    lighting,
    display,
    tide,
    race,
  } = game
  region.studioBlank = session.studioBlank = !!item?.empty
  blocks.visible = grove.visible = !session.studioBlank
  if (item?.empty) game.balloons.visible = false
  // World files start from an empty world, so there is nothing to clear.
  if (!item || item.file) return
  const geo = landscapeSource.mesh.geometry
  const env = item.env
  lighting.sky.material.uniforms.desert.value = env === 1
  lighting.sky.material.uniforms.island.value = env === 2
  lighting.sun.color.set([0xffefd8, 0xffdfbc, 0xfff3d9][env])
  display.scene.fog.color.set([0xbceafa, 0xffc494, 0x9debee][env])
  const color = geo.attributes.color,
    c = new T.Color([0x83b85a, 0xe2a35b, 0x72c49a][env])
  const base = region.isles ? 2 : region.rift ? 1 : 0
  if (base !== env || item.empty)
    for (let i = 0; i < color.count; i++) {
      const t = item.empty ? 0.96 + 0.045 * Math.sin(i * 1.86) : 0.68 + Math.min(0.5, color.getY(i))
      color.setXYZ(i, c.r * t, c.g * t, c.b * t)
    }
  color.needsUpdate = true
  if (!item.empty) return
  game.route.length = 0
  game.drawEruption(false, 0)
  curves.length = 0
  for (const b of bolts) b.o.removeFromParent()
  for (const r of rings) r.removeFromParent()
  platforms.length = rings.length = bolts.length = 0
  abilities.reset(session.mode)
  tide.load(-1, [], [], [])
  portal.place(false, 0, [0, 0, 0])
  game.finds.place()
  game.worldScene.showFountains(1)
  surface.heights.fill(14)
  const positions = geo.attributes.position
  for (let i = 0; i < positions.count; i++) positions.setY(i, 14)
  positions.needsUpdate = true
  geo.computeBoundingSphere()
  game.collision.indexIsles()
  race.start = race.checkpoint = { x: 0, y: 14, z: 0, w: 4, d: 4, kind: 'start' }
  race.score = 0
  game.recovery.spawn()
  game.terrain.water.fillWater(geo)
}
