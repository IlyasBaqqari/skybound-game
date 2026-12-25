import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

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
  const dotShape = new T.SphereGeometry(0.086, 8, 6)
  const dotInk = new T.MeshBasicMaterial({
    color: 0xc38aff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
  const greyInk = dotInk.clone()
  greyInk.color.set(0xaab4c2)
  const dashDots = Array.from({ length: 14 }, () => {
    const dot = new T.Mesh(dotShape, dotInk)
    dashTrail.add(dot)
    return dot
  })
  // The ghost starts on the runner and moves out as the charge builds, passing
  // each stage's distance as that stage arrives. Dots turn purple as far as a
  // release would carry. Once released it stays put, even if the camera turns.

  function showDashAim() {
    dashTrail.visible = guide.visible =
      !!((powerState.hover && abilities.armed === 'dash') || powerState.dash) && !race.won
    $('ready').classList.remove('aligned')
    if (!guide.visible) return
    const { dash } = powerState
    const longest = abilities.auto?.amount ?? mechanics.superDash.stageTwoDistance
    const path = dash || plotDash(longest, player.yaw)
    const stage = dash || abilities.auto ? 2 : abilities.chargeStage
    // Turn a distance into a place along the plotted path, which walls cut short.
    const along = (metres) => Math.min(path.count, (metres / longest) * path.ticks)
    const progress = dash ? path.count : along(abilities.reach)
    const reached = dash ? path.count : stage ? along(abilities.distance) : 0
    const end = dashPath[Math.round(reached)]
    guide.rotation.y = path.heading
    guide.userData.showStage(stage)
    const i = Math.floor(progress)
    guide.position.lerpVectors(dashPath[i], dashPath[Math.min(i + 1, path.count)], progress - i)
    // Sample the actual path so dots follow slopes and disappear as we pass them.
    dashDots.forEach((dot, n) => {
      const t = (progress * (n + 1)) / (dashDots.length + 1)
      dot.visible = t > path.index
      if (!dot.visible) return
      dot.material = t <= reached ? dotInk : greyInk
      const j = Math.floor(t)
      dot.position.lerpVectors(dashPath[j], dashPath[Math.min(j + 1, path.count)], t - j)
      dot.position.y += 0.13
    })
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
