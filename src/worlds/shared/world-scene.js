import { lookOf } from '../format/sky.js'

// Scene changes that must happen before layout, and shadow invalidation after batching.
export function createWorldScene({
  display,
  lighting,
  skyLayers,
  drawEruption,
  region,
  geometry,
  world,
  blocks,
  rings,
  platforms,
  bolts,
  avatar,
  session,
  showFountains,
  skyline,
  water,
}) {
  const { renderer } = display
  const { balloons, clouds, tradeClouds } = skyLayers
  const { shadowCenter } = avatar
  const { batchAreas } = geometry

  // Give the light, sky, water and far scenery the world's look. Studio calls this again
  // whenever a colour or a brightness changes.
  function setLook() {
    const { climate, sky, light, file, limit, wide } = region,
      isles = climate === 'isles',
      look = (region.look = lookOf({ climate, sky, light }))
    clouds.position.y = climate === 'rift' ? 21 : 0
    clouds.visible = !isles
    tradeClouds.visible = isles
    balloons.visible = climate === 'highland' && !file && !region.worldIndex
    lighting.setClimate(look)
    // The far ranges ring a standard map. They would stand inside a large one.
    skyLayers.setClimate(look, !isles && !wide && (sky?.edge?.kind ?? 'auto') === 'auto')
    skyline.apply(sky, { climate, limit, ground: file?.ground.height })
    water.setLook()
  }

  function setClimate() {
    drawEruption(region.isles, 0)
    setLook()
  }

  function clearObjects() {
    // Every world shares the same materials, so those stay compiled.
    blocks.children.forEach((o) => o.geometry.dispose())
    blocks.clear()
    bolts.forEach((b) => world.remove(b.o))
    bolts.length = 0
    rings.forEach((o) => world.remove(o))
    rings.length = platforms.length = 0
  }

  function finishScene() {
    batchAreas(blocks)
    showFountains(session.mode, region.worldIndex)
    for (const area of blocks.children) area.castShadow = area.receiveShadow = true
    shadowCenter.set(999, 999, 999)
    blocks.userData.fresh = true
    renderer.shadowMap.needsUpdate = true
  }
  return { setClimate, setLook, clearObjects, finishScene, showFountains, rings }
}
