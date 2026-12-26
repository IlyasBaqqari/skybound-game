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

// A short course to change, rather than starting from nothing.
export function starterCourse(file) {
  const decks = [
    [0, 14, -12, 9, 9, 'Launch deck'],
    [0, 15, -26, 6, 6],
    [9, 16.5, -36, 6, 6],
    [20, 18, -40, 9, 9, 'Checkpoint deck'],
    [31, 19, -36, 5, 5],
    [40, 19.5, -28, 5, 5],
    [50, 21, -24, 11, 11, 'Finish deck'],
  ]
  file.platforms = decks.map(([x, y, z, w, d, name], i) => ({
    id: 'deck-' + (i + 1),
    style: 'deck',
    name,
    at: [x, y, z],
    size: [w, 1.4, d],
  }))
  file.routes[0].steps = decks.map((_, i) => ({
    object: 'deck-' + (i + 1),
    checkpoint: i === 3 || undefined,
    gate: i === decks.length - 1 ? 'chequered' : undefined,
  }))
  return file
}
