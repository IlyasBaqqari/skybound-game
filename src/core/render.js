import { formatTime } from '../ui/hud.js'
import { drawCelebration } from '../effects/finish.js'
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
  drawEruption,
  $,
  hud,
  dashTrail,
  effects,
  transition,
  drawSuit,
  sortPlants,
  grass,
  resolution,
}) {
  const { player, powerState, pos, avatar } = actor
  const { session, race } = progress
  const { camera, renderer, scene } = display
  const { motionTrail, guide } = avatar
  const { updateShadow, followPlayer, updateLight } = view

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
    updateShadow()
    drawSuit()
    const normalFov = followPlayer(dt)
    drawEruption(region.isles, now * 0.001)
    motionTrail(
      session.paused ? 0 : dt,
      powerState.surfTime > 0 && !player.crash && !powerState.hover && !powerState.dash,
    )
    tide.draw(
      now * 0.001,
      pos,
      player.yaw,
      powerState.surfTime,
      // Lava keeps burning. A wall hit throws the same embers, faster.
      player.crash?.burning
        ? player.crash.time
        : player.crash?.burst
          ? player.crash.time * 1.35
          : null,
    )
    updateLight()
    sortPlants(camera, renderer.shadowMap.needsUpdate)
    grass.follow(tour.active ? camera.position : pos)
    hud()
    if (portal.cutaway) dashTrail.visible = guide.visible = false
    drawCelebration(effects.victoryLeft)
    drawWipe(tour.active ? tour.wipe : portal.wipe || transition.wipe)
    renderer.render(scene, camera)
    // Obstructions and cinematics only override the lens for this render.
    camera.fov = normalFov
  }
  return { animate, render }
}
