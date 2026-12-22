import * as T from 'three'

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
  const dashDots = Array.from({ length: 14 }, () => {
    const dot = new T.Mesh(dotShape, dotInk)
    dashTrail.add(dot)
    return dot
  })
  // The ghost sweeps out to minimum range during the initial charge grace period.
  // Once released it stays in world space, even if the camera turns.

  function showDashAim() {
    dashTrail.visible = guide.visible =
      !!((powerState.hover && abilities.armed === 'dash') || powerState.dash) && !race.won
    $('ready').classList.remove('aligned')
    if (!guide.visible) return
    const path = powerState.dash || plotDash(abilities.distance, player.yaw)
    const end = dashPath[path.count]
    guide.rotation.y = path.heading
    const progress = powerState.dash
      ? path.count
      : T.MathUtils.smoothstep(abilities.charge, 0, 0.1) * path.count
    const i = Math.floor(progress)
    guide.position.lerpVectors(dashPath[i], dashPath[Math.min(i + 1, path.count)], progress - i)
    // Sample the actual path so dots follow slopes and disappear as we pass them.
    dashDots.forEach((dot, n) => {
      const t = (progress * (n + 1)) / (dashDots.length + 1)
      dot.visible = t > path.index
      if (!dot.visible) return
      const j = Math.floor(t)
      dot.position.lerpVectors(dashPath[j], dashPath[j + 1], t - j)
      dot.position.y += 0.13
    })
    if (powerState.dash) return
    const goal = session.mode && (powerState.hover?.from?.dashTo || route[race.nextGate - 1])
    const { x, z } = end
    if (!goal || (!goal.sequence && goal.required !== 'dash')) return
    if (Math.abs(x - goal.x) < goal.w / 2 && Math.abs(z - goal.z) < goal.d / 2 && end.y >= goal.y) {
      $('ready').classList.add('aligned')
    }
  }
  return { dashTrail, dashDots, showDashAim }
}
