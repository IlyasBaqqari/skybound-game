import { formatTime } from '../ui/hud.js'
import { drawCelebration } from '../effects/finish.js'
import { cast } from './art.js'
import { thinnestFog } from './view.js'
import { drawWipe } from './boundaries.js'
import { fullShape, showDetail } from '../worlds/shared/tokens.js'

export function createRender({
  actor,
  region,
  water,
  progress,
  display,
  rings,
  view,
  portal,
  tour,
  tide,
  drawBlast,
  drawEruption,
  $,
  hud,
  dashTrail,
  effects,
  transition,
  drawSuit,
  runIncline,
  sortPlants,
  trimAreas,
  blocks,
  skyLayers,
  grass,
  resolution,
  firstPerson,
}) {
  const { player, powerState, pos, avatar } = actor
  const { session, race } = progress
  const { camera, renderer, scene } = display
  const { guide } = avatar
  const { followPlayer, updateLight } = view

  // Send a new world to the graphics card while the screen is still covered. Otherwise each
  // part stalls the run the first time it's seen or casts a shadow.
  function sendWorld() {
    const { shadowMap } = renderer,
      culled = []
    for (const o of blocks.children) o.visible = true
    scene.traverse((o) => {
      if (!o.frustumCulled || !o.geometry) return
      culled.push(o)
      o.frustumCulled = false
    })
    shadowMap.needsUpdate = true
    // Every colour of collectible also has simpler shapes for further away.
    for (const step of [0, 1, 2]) {
      for (const r of rings) {
        const full = fullShape(r.geometry)
        r.geometry = [full, ...(full.userData.simpler ?? [])][step] ?? full
      }
      renderer.render(scene, camera)
    }
    for (const o of culled) o.frustumCulled = true
    shadowMap.needsUpdate = true
    if (session.studio) renderer.compileAsync(scene, camera)
  }

  function animate(now) {
    if (session.mode) $('time').textContent = formatTime(race.elapsed)
    rings.forEach(
      (r, i) =>
        (r.rotation.y =
          region.token === 'slice'
            ? player.yaw + 0.61 * Math.sin(now * 0.0024 + i)
            : region.token === 'coin'
              ? now * 0.002 + i
              : Math.sin(now * 0.002 + i) * 0.76),
    )
  }

  function render(now, dt) {
    resolution.watch(now)
    const normalFov = followPlayer(dt)
    drawSuit()
    drawEruption(region.isles, now * 0.001)
    if (player.crash && !session.paused) tide.drift(dt, pos)
    tide.draw(
      now * 0.001,
      pos,
      player.yaw,
      powerState.surfTime,
      player.crash?.burning ? player.crash.time : null,
      !!player.crash?.burst,
      runIncline(),
      powerState.tip,
      avatar.runner.rotation.y,
    )
    drawBlast(session.paused ? 0 : dt, pos, player.crash)
    updateLight()
    if (blocks.userData.fresh) sendWorld()
    blocks.userData.fresh = false
    for (const r of rings) showDetail(r, camera.position)
    trimAreas(blocks, camera, renderer.domElement.height, thinnestFog(scene))
    skyLayers.gather(camera)
    sortPlants(camera)
    grass.follow(tour.active ? camera.position : pos, camera)
    hud()
    if (portal.cutaway) dashTrail.visible = guide.visible = false
    drawCelebration(effects.victoryLeft)
    drawWipe(tour.active ? tour.wipe : portal.wipe || transition.wipe)
    firstPerson.hideHead()
    water.drawFrom(camera.position, () => renderer.render(scene, camera))
    firstPerson.restore()
    // The wardrobe shares these materials, but not this shadow.
    cast[3] = 0
    // Obstructions and cinematics only override the lens for this render.
    camera.fov = normalFov
  }
  return { animate, render }
}
