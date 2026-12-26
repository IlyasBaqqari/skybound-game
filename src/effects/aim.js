import * as T from 'three'
import { createRibbons } from './energy.js'
import { kinds, particlePool } from './particles.js'

export function createAim({
  geometry,
  scene,
  avatar,
  powerState,
  abilities,
  race,
  $,
  plotDash,
  player,
  dashPath,
  session,
  route,
}) {
  const { group } = geometry
  const { guide } = avatar

  const dashTrail = group(scene)
  guide.renderOrder = dashTrail.renderOrder = 3
  const dashDots = Array.from({ length: 14 }, () => ({
    visible: false,
    position: new T.Vector3(),
  }))
  // A beam of energy runs along the dash through hoops of light, with bright pulses racing
  // down it towards the landing.
  const beam = createRibbons(dashTrail, 1, 28, 3)
  const way = Array.from({ length: 28 }, () => new T.Vector3())
  const hoops = new T.InstancedMesh(
    new T.TorusGeometry(1, 0.045, 8, 40),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.9,
    }),
    dashDots.length,
  )
  hoops.frustumCulled = false
  hoops.renderOrder = 3
  hoops.setColorAt(0, new T.Color(0xffffff))
  dashTrail.add(hoops)
  const trail = particlePool(dashTrail, 24, 3)
  const hoop = new T.Object3D(),
    ahead = new T.Vector3(),
    live = new T.Color(0x9b3dff),
    hot = new T.Color(0xe6c4ff),
    idle = new T.Color(0x5b6478),
    ink = new T.Color()
  const at = (path, t, out) => {
    const j = Math.max(0, Math.min(path.count, Math.floor(t)))
    return out.lerpVectors(dashPath[j], dashPath[Math.min(j + 1, path.count)], t - j)
  }
  // The ghost starts on the runner and moves out as the charge builds, passing
  // each stage's distance as that stage arrives. Dots turn purple as far as a
  // release would carry. Once released it stays put, even if the camera turns.

  function showDashAim() {
    dashTrail.visible = guide.visible =
      !!((powerState.hover && abilities.armed === 'dash') || powerState.dash) && !race.won
    $('ready').classList.remove('aligned')
    if (!guide.visible) return
    const { dash } = powerState
    const longest = abilities.longestDash
    const path = dash || plotDash(longest, player.yaw)
    const stage = dash || abilities.auto ? 2 : abilities.chargeStage
    // Turn a distance into a place along the plotted path, which walls cut short.
    const along = (metres) => Math.min(path.count, (metres / longest) * path.ticks)
    const progress = dash ? path.count : along(abilities.reach)
    const reached = dash ? path.count : stage ? along(abilities.distance) : 0
    const end = dashPath[Math.round(reached)]
    guide.rotation.set(path.climb, path.heading, 0, 'YXZ')
    const i = Math.floor(progress)
    guide.position.lerpVectors(dashPath[i], dashPath[Math.min(i + 1, path.count)], progress - i)
    const away = guide.position.distanceTo(dashPath[path.index ?? 0])
    guide.userData.showStage(stage, away)
    guide.visible = away > 1.4
    // Sample the actual path so the light follows slopes and goes out as we pass it.
    const time = performance.now() / 1000
    const from = path.index ?? 0
    way.forEach((p, n) => {
      at(path, T.MathUtils.lerp(Math.min(from, progress), progress, n / (way.length - 1)), p).y += 1
    })
    beam.line(
      0,
      way,
      stage ? 0x9b3dff : 0x77829a,
      (t) => 0.1 + 0.03 * Math.sin(t * 26 - time * 16),
      (t) =>
        (stage ? 0.85 : 0.4) *
        Math.min(1, away / 5, t * 7) *
        (0.55 + 0.45 * Math.sin(t * 20 - time * 18)),
    )
    beam.send()
    trail.begin()
    let shown = 0
    dashDots.forEach((dot, n) => {
      const t = (progress * (n + 1)) / (dashDots.length + 1)
      dot.visible = t > path.index
      if (!dot.visible) return
      const { x, y, z } = at(path, t, dot.position)
      at(path, Math.min(path.count, t + 1), ahead)
      hoop.position.set(x, y + 1, z)
      ahead.y += 1
      if (ahead.distanceToSquared(hoop.position) > 1e-6) hoop.lookAt(ahead)
      // Each hoop swells and flares as a pulse goes through it.
      const pulse = Math.max(0, Math.cos(n * 0.9 - time * 9)) ** 6,
        ready = t <= reached
      hoop.scale.setScalar((n % 2 ? 0.26 : 0.4) * (1 + 0.22 * pulse))
      hoop.updateMatrix()
      hoops.setMatrixAt(shown, hoop.matrix)
      hoops.setColorAt(shown++, ink.copy(ready ? live : idle).lerp(hot, ready ? pulse : 0))
      if (ready) trail.put(kinds.glow, x, y + 1, z, 0.5 + 0.5 * pulse, live, 0.35 + 0.4 * pulse)
    })
    hoops.count = shown
    hoops.instanceMatrix.needsUpdate = hoops.instanceColor.needsUpdate = true
    trail.put(
      kinds.pool,
      guide.position.x,
      guide.position.y + 0.07,
      guide.position.z,
      1.5,
      live,
      stage ? 0.7 : 0.2,
      0,
      0,
      1,
    )
    trail.end()
    if (dash || !stage) return
    const goal = session.mode && (powerState.hover?.from?.dashTo || route[race.nextGate - 1])
    const { x, z } = end
    if (!goal || (!goal.sequence && goal.required !== 'dash')) return
    if (Math.abs(x - goal.x) < goal.w / 2 && Math.abs(z - goal.z) < goal.d / 2 && end.y >= goal.y) {
      $('ready').classList.add('aligned')
    }
  }
  return { dashTrail, dashDots, showDashAim }
}
