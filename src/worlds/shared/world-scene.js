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
}) {
  const { scene, renderer } = display
  const { scenery, balloons, clouds, tradeClouds } = skyLayers
  const { sky, sun } = lighting
  const { shadowCenter } = avatar
  const { batch } = geometry

  function setClimate() {
    drawEruption(region.isles, 0)
    const isles = region.climate === 'isles',
      rift = region.climate === 'rift'
    // The distant peaks ring a standard map. They would stand inside a large one.
    scenery.visible = region.climate === 'highland' && !region.wide
    balloons.visible = scenery.visible && !region.file
    clouds.position.y = rift ? 21 : 0
    clouds.visible = !isles
    tradeClouds.visible = isles
    sky.material.uniforms.desert.value = rift
    sky.material.uniforms.island.value = isles
    scene.fog.color.set(isles ? 0x9debee : rift ? 0xffc494 : 0xbceafa)
    sun.color.set(isles ? 0xffefd8 : rift ? 0xffdfbc : 0xfff3d9)
    skyline.capture()
    skyline.apply(region.sky, {
      climate: region.climate,
      limit: region.limit,
      ground: region.file?.ground.height,
    })
  }

  function clearObjects() {
    blocks.children.forEach((o) => {
      o.geometry.dispose()
      o.material.dispose()
    })
    blocks.clear()
    bolts.forEach((b) => world.remove(b.o))
    bolts.length = 0
    rings.forEach((o) => world.remove(o))
    rings.length = platforms.length = 0
  }

  function finishScene() {
    batch(blocks)
    showFountains(session.mode, region.worldIndex)
    blocks.children[0].castShadow = blocks.children[0].receiveShadow = true
    shadowCenter.set(999, 999, 999)
    renderer.shadowMap.needsUpdate = true
  }
  return { setClimate, clearObjects, finishScene, showFountains, rings }
}
