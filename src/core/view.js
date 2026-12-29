import * as T from 'three'
import { mood } from './art.js'
import { mechanics } from './mechanics.js'

export function createView({
  actor,
  terrain,
  progress,
  display,
  lighting,
  portal,
  tour,
  speedEffects,
  chase,
  dashTilt,
  firstPerson,
  visor,
  lensWater,
  lensLava,
  lensPortal,
  $,
}) {
  const { player, powerState, pos, avatar, abilities } = actor
  const { region, park, water } = terrain
  const { session } = progress
  const { camera, renderer, scene } = display
  const { shadow, runner, shadowCenter } = avatar
  const { waterMaterial } = water
  const { sky, sun } = lighting

  function updateSpeed(dt) {
    const speed = powerState.dash ? 43 : park.riding ? 24 : Math.hypot(player.vx, player.vz)
    $('speed').textContent = speed.toFixed(1)
    speedEffects(speed, session.paused || portal.cinematic ? 0 : dt)
  }

  // Looking down a slide, the camera rises with the hill so it isn't buried in it.
  function slideIncline() {
    const { x, z, grade } = player.fall
    const ahead = -x * Math.sin(player.yaw) - z * Math.cos(player.yaw)
    return -Math.atan(grade * Math.max(0, ahead)) * player.slidePose
  }
  function followPlayer(dt) {
    chase.firstPerson = firstPerson.begin({
      away: portal.cutaway || chase.held,
      touring: tour.active,
      taken: !!portal.trip,
    })
    chase.unseen = firstPerson.settled
    firstPerson.turnView(session.paused ? 0 : dt)
    updateSpeed(dt)
    const normalFov = camera.fov
    const aim = chase.follow(session.paused ? 0 : dt, {
      pos,
      camY: player.camY,
      yaw: player.yaw,
      pitch: player.pitch,
      impact: player.impact,
      flight: player.flight,
      tilt: dashTilt(),
      pull: portal.pull,
      blast: player.crash?.burst ? T.MathUtils.smoothstep(player.crash.time, 0, 0.4) : 0,
      incline: powerState.surfTime
        ? park.riding
          ? park.tilt
          : Math.atan(powerState.grade)
        : slideIncline(),
    })
    const inside = firstPerson.on
    if (inside) firstPerson.turnBody(session.paused ? 0 : dt)
    avatar.articulate(session.paused ? 0 : dt, {
      speed: powerState.dash ? 30 : Math.hypot(player.vx, player.vz),
      rise: player.ground ? 0 : player.vy,
      yaw: runner.rotation.y,
      wide: !!player.flight,
      limp: !!player.crash,
      charge: powerState.hover ? 0.35 + 0.65 * abilities.fraction : 0,
      mode: player.flight
        ? 'fly'
        : powerState.dash
          ? 'dash'
          : player.swimming
            ? 'swim'
            : powerState.surfTime
              ? 'surf'
              : player.slidePose > 0.4
                ? 'slide'
                : powerState.hover
                  ? 'charge'
                  : player.climb && !player.climb.running
                    ? 'climb'
                    : player.ground || player.climb
                      ? 'ground'
                      : 'air',
    })
    if (inside) {
      // Undo the follow camera's own lens for tight spaces.
      camera.fov = normalFov
      firstPerson.place(session.paused ? 0 : dt, !!portal.trip)
      camera.updateProjectionMatrix()
    }
    runner.visible = inside || camera.position.distanceTo(aim) > 1.18
    shadow.visible = !player.crash?.burst
    portal.draw(session.paused ? 0 : dt, avatar, camera, inside)
    if (tour.active) tour.frame(camera, aim, runner, shadow)
    else if (portal.cutaway) portal.frameCamera(camera)
    else if (portal.pull) {
      camera.fov += 14 * portal.pull
      camera.updateProjectionMatrix()
    }
    visor(session.paused ? 0 : dt, inside)
    lensWater(session.paused ? 0 : dt, inside)
    lensLava(inside)
    lensPortal(inside, portal.trip)
    return normalFov
  }

  function updateLight() {
    const altitude = tour.active ? camera.position.y : pos.y
    scene.fog.density = session.mode
      ? T.MathUtils.lerp(
          session.mode <= 3 ? 0.0062 : 0.0045,
          0.00245,
          T.MathUtils.smoothstep(pos.y, 40, 220),
        )
      : region.isles
        ? T.MathUtils.lerp(0.0042, 0.00152, T.MathUtils.smoothstep(altitude, 60, 176))
        : (region.rift ? 0.00285 : 0.0034) - 0.0021 * T.MathUtils.smoothstep(altitude, 60, 150)
    scene.fog.density *= mechanics.camera.haze
    waterMaterial.uniforms.mist.value = scene.fog.density
    sky.position.copy(camera.position)
    avatar.drawShadow(shadow.visible, pos, sun.userData.from)
    mood[0] = performance.now() * 0.001
    lighting.drift(mood[0])
    const focus = tour.active ? camera.position : portal.cutaway ? portal.root.position : pos
    if (shadowCenter.distanceTo(focus) > 24) {
      shadowCenter.copy(focus)
      // Move in whole texels so shadow edges hold still.
      const { from } = sun.userData,
        texel = 256 / sun.shadow.mapSize.x
      const across = new T.Vector3(from.z, 0, -from.x).normalize(),
        along = new T.Vector3().crossVectors(from, across).normalize()
      sun.target.position.copy(focus)
      for (const axis of [across, along]) {
        const at = focus.dot(axis)
        sun.target.position.addScaledVector(axis, Math.round(at / texel) * texel - at)
      }
      sun.position.copy(sun.target.position).addScaledVector(from, 1.7)
      renderer.shadowMap.needsUpdate = true
    }
  }
  return { followPlayer, updateLight }
}
