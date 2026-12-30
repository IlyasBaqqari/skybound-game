import * as T from 'three'

export function createSpeedEffects({
  chargeFX,
  drawAura,
  powerGlow,
  abilities,
  chase,
  powerState,
  portal,
  effects,
}) {
  // Screen-space streaks stay at the periphery and behind all controls.
  const wind = document.createElement('canvas')
  wind.id = 'wind'
  document.body.prepend(wind)
  const air = wind.getContext('2d')

  function speedEffects(speed, dt) {
    chargeFX.draw(dt, abilities, powerState.banked, powerState.dash)
    drawAura(dt, powerState)
    powerGlow.draw(dt)
    const intensity = T.MathUtils.smoothstep(speed, 8.6, 17)
    chase.updateLens(dt, {
      speed,
      intensity,
      hover: powerState.hover,
      airCharge: powerState.airCharge,
      armed: abilities.armed,
      fraction: abilities.fraction,
      running: powerState.surfTime > 0,
      zoom: portal.zoom,
    })
    const w = innerWidth,
      h = innerHeight
    if (wind.width !== w || wind.height !== h) {
      wind.width = w
      wind.height = h
    }
    const previousFlow = effects.airflow
    effects.airflow = T.MathUtils.damp(effects.airflow, intensity, 10, dt)
    if (effects.airflow < 0.005 && previousFlow < 0.005) return
    air.clearRect(0, 0, w, h)
    effects.drift += dt * (0.85 + effects.airflow * 1.1)
    const cx = w * 0.5,
      cy = h * 0.47
    for (let i = 0; i < 44; i++) {
      const t = (effects.drift * (0.78 + ((i * 7) % 13) / 25) + i * 0.618) % 1
      const angle =
        i * 2.4 + Math.floor(effects.drift * (0.78 + ((i * 7) % 13) / 25) + i * 0.618) * 0.83
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const extent = Math.min(cx / Math.abs(x), (h * 0.5) / Math.abs(y))
      const r = extent * (0.58 + 0.61 * t)
      const length = extent * (0.06 + effects.airflow * (0.08 + (i % 5) * 0.025))
      const width = 0.55 + (i % 4) * 0.37
      air.fillStyle = 'rgba(238,252,255,' + 0.62 * effects.airflow * Math.sin(t * Math.PI) + ')'
      air.beginPath()
      air.moveTo(cx + x * (r - length), cy + y * (r - length))
      air.lineTo(cx + x * r - y * width, cy + y * r + x * width)
      air.lineTo(cx + x * (r + length * 0.32), cy + y * (r + length * 0.32))
      air.lineTo(cx + x * r + y * width, cy + y * r - x * width)
      air.fill()
    }
  }
  return { speedEffects }
}
