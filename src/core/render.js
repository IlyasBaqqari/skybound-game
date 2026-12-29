import { formatTime } from '../ui/hud.js'
import { drawCelebration } from '../effects/finish.js'
import { cast } from './art.js'
import { drawWipe } from './boundaries.js'

export function createRender({
  actor,
  region,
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

  function animate(now) {
    if (session.mode) $('time').textContent = formatTime(race.elapsed)
    rings.forEach(
      (r, i) =>
        (r.rotation.y = region.isles
          ? player.yaw + 0.61 * Math.sin(now * 0.0024 + i)
          : region.rift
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
    trimAreas(blocks, camera, renderer.domElement.height, scene.fog.density)
    skyLayers.gather(camera)
    sortPlants(camera, renderer.shadowMap.needsUpdate)
    grass.follow(tour.active ? camera.position : pos, camera)
    hud()
    if (portal.cutaway) dashTrail.visible = guide.visible = false
    drawCelebration(effects.victoryLeft)
    drawWipe(tour.active ? tour.wipe : portal.wipe || transition.wipe)
    firstPerson.hideHead()
    renderer.render(scene, camera)
    firstPerson.restore()
    // The wardrobe shares these materials, but not this shadow.
    cast[3] = 0
    // Obstructions and cinematics only override the lens for this render.
    camera.fov = normalFov
  }
  return { animate, render }
}
