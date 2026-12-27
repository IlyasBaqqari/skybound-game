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
}) {
  const { renderer } = display
  const { scenery, clouds, tradeClouds } = skyLayers
  const { shadowCenter } = avatar
  const { batchAreas } = geometry

  function setClimate() {
    drawEruption(region.isles, 0)
    scenery.visible = !region.worldIndex
    clouds.position.y = region.rift ? 21 : 0
    clouds.visible = !region.isles
    tradeClouds.visible = region.isles
    lighting.setClimate(region.worldIndex)
    skyLayers.setClimate(region.worldIndex)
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
    renderer.shadowMap.needsUpdate = true
  }
  return { setClimate, clearObjects, finishScene, rings }
}
