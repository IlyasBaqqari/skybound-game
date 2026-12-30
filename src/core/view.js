import * as T from 'three'
import { layer, mood, veil } from './art.js'
import { mechanics } from './mechanics.js'

// How thick the haze is at a height. It thins out as you climb.
export function hazeAt(climate, mist, mode, altitude) {
  const { lerp, smoothstep } = T.MathUtils
  const density = mode
    ? lerp(mode <= 3 ? 0.0062 : 0.0045, 0.00245, smoothstep(altitude, 40, 220))
    : climate === 'isles'
      ? lerp(0.0042, 0.00152, smoothstep(altitude, 60, 176))
      : (climate === 'rift' ? 0.00285 : 0.0034) - 0.0021 * smoothstep(altitude, 60, 150)
  return density * mechanics.camera.haze * mist
}
// This runs for every picture, so it makes nothing new.
function fill(four, below, above, from, over) {
  four[0] = below
  four[1] = above
  four[2] = from
  four[3] = over
}
let plain = 0
// How thick the air would be without any extra fog. Glowing things shine through the rest.
export const plainAir = (scene) => Math.min(plain, scene.fog.density)
// Set the fog for one picture. `scale` thins all of it. A world file can have fog that changes
// with height, such as mist in the valleys or cloud round the peaks. art.js draws that. What
// can't follow it takes the thickness at the height that is given.
export function setFog(scene, region, mode, altitude, scale = 1) {
  const fog = region.sky?.fog,
    { lerp, clamp } = T.MathUtils
  const mist = region.mist ?? 1
  layer[3] = 0
  plain = hazeAt(region.climate, 1, mode, altitude) * scale
  if (!fog) {
    const extra = plain * Math.max(0, mist - 1)
    fill(veil.value, extra, extra, 0, 1)
    return (scene.fog.density = plain * mist)
  }
  const usual = hazeAt(region.climate, 1, mode, 0),
    // Fog that only lies low is thin to look down through already.
    low = mist > fog.above ? lerp(1, scale, fog.above / mist) : scale
  fill(layer, usual * mist * low, usual * fog.above * scale, fog.from, fog.over)
  fill(
    veil.value,
    usual * Math.max(0, mist - 1) * low,
    usual * Math.max(0, fog.above - 1) * scale,
    fog.from,
    fog.over,
  )
  const t = clamp((altitude - fog.from) / fog.over, 0, 1)
  return (scene.fog.density = lerp(layer[0], layer[1], t))
}
// The least there is anywhere, for deciding what is hidden by it.
export const thinnestFog = (scene) => (layer[3] ? Math.min(layer[0], layer[1]) : scene.fog.density)
// Keep the shadows around whatever is being looked at.
export function followSun(sun, centre, focus, renderer) {
  if (centre.distanceTo(focus) <= 24) return
  centre.copy(focus)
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
    const { flight, dome } = player
    // Most of a steep wingsuit dive is straight down, so its speed counts that too.
    const drop = dome || flight === 'opening' || flight === 'glide' ? player.vy : 0
    const speed = powerState.dash ? 43 : park.riding ? 24 : Math.hypot(player.vx, player.vz, drop)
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
    // A level's haze goes by the runner, even while the camera is on tour.
    const altitude = tour.active && !session.mode ? camera.position.y : pos.y
    waterMaterial.uniforms.mist.value = setFog(scene, region, session.mode, altitude)
    sky.position.copy(camera.position)
    avatar.drawShadow(shadow.visible, pos, sun.userData.from)
    mood[0] = performance.now() * 0.001
    lighting.drift(mood[0])
    const focus = tour.active ? camera.position : portal.cutaway ? portal.root.position : pos
    followSun(sun, shadowCenter, focus, renderer)
  }
  return { followPlayer, updateLight }
}
