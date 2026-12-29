import { collider } from '../worlds/format/colliders.js'
import { quickSamples, span as chartSpan } from '../ui/atlas.js'
import { drawMap } from '../ui/map.js'

// The editor's map is the chart the playtest uses, painted from the edited
// scene. Repaint after a pause in editing. Moving the camera only moves a marker.
export function createMinimap(game, tools) {
  const { navigation, session, terrain, race, route, rings, platforms, abilities } = game
  const { region } = terrain
  const { $, getDraft, areas, paths, camera, orbit, title } = tools
  const small = $('minimap'),
    ctx = small.getContext('2d'),
    size = small.width,
    large = $('bigMap').getContext('2d')
  const ground = document.createElement('canvas')
  ground.width = ground.height = size
  let timer,
    stale = true,
    since = 0,
    last = '',
    view = { x: 0, z: 0, metres: 1 }
  function paint(samples = quickSamples) {
    clearTimeout(timer)
    timer = null
    stale = false
    const { objects } = getDraft(),
      level = !!session.mode
    const placed = objects.filter((o) => o.solid).map(collider),
      list = level ? [] : areas.places.filter((a) => a.zone || a.total),
      details = level ? {} : navigation.atlasDetails()
    navigation.drawAtlas({
      ...details,
      areas: list,
      outlines: true,
      // A level's chart is drawn a little darker, so its course stands out.
      ...(level && { own: false, dim: 0.75 }),
      climate: navigation.climateFor(session.mode),
      name: title(),
      samples,
      // Original labels stay put until their area moves.
      labels: list.map((a) => (a.index >= 0 && !a.moved ? details.labels?.[a.index] : undefined)),
      platforms: [...platforms, ...placed],
      // Land in the air counts too, which the ground's own height leaves out.
      height: (x, z) => tools.top(x, z),
      ...(region.file || getDraft().paths.length ? { paths: paths.lines(), summit: [] } : {}),
    })
    const { chart, atlasScale } = navigation.atlas
    const g = ground.getContext('2d')
    // Fill the frame with the playable area.
    view = frame(level, placed)
    const px = atlasScale * (chart.width / chartSpan),
      span = view.metres * px
    g.imageSmoothingQuality = 'high'
    g.clearRect(0, 0, size, size)
    g.drawImage(
      chart,
      chart.width / 2 + view.x * px - span / 2,
      chart.width / 2 + view.z * px - span / 2,
      span,
      span,
      0,
      0,
      size,
      size,
    )
    if (level && route.length) {
      g.strokeStyle = '#e6f6f8'
      g.lineWidth = 3
      g.beginPath()
      for (const p of [race.start, ...route]) g.lineTo(...spot(p.x, p.z))
      g.stroke()
    }
    last = ''
  }
  // Worlds show everything. A course is small, so its map fits the route.
  function frame(level, placed) {
    const whole = { x: 0, z: 0, metres: region.limit * 2 * 1.03 },
      points = level ? [race.start, ...route, ...placed] : []
    if (points.length < 2) return whole
    const xs = points.map((p) => p.x),
      zs = points.map((p) => p.z),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs)
    const metres = Math.max(120, Math.max(x1 - x0, z1 - z0) * 1.3)
    if (metres >= whole.metres) return whole
    const most = (whole.metres - metres) / 2,
      centre = (a, b) => Math.max(-most, Math.min(most, (a + b) / 2))
    return { x: centre(x0, x1), z: centre(z0, z1), metres }
  }
  const spot = (x, z) => [x - view.x, z - view.z].map((v) => size / 2 + (v * size) / view.metres)
  function refresh() {
    clearTimeout(timer)
    // Steady editing puts it off for a second at most.
    if (!stale || !since) since = performance.now()
    stale = true
    timer = setTimeout(
      () => {
        paint()
        tools.invalidate()
      },
      Math.max(0, Math.min(350, since + 1000 - performance.now())),
    )
  }
  const yaw = () => {
    const d = camera.getWorldDirection(tools.vector())
    return Math.atan2(-d.x, -d.z)
  }
  function draw() {
    const { x, z } = orbit.target,
      angle = yaw()
    const key = [x.toFixed(1), z.toFixed(1), angle.toFixed(2), $('mapDialog').open].join()
    if (key === last) return
    last = key
    ctx.drawImage(ground, 0, 0)
    ctx.save()
    ctx.translate(...spot(x, z))
    ctx.rotate(-angle)
    ctx.fillStyle = '#ffffff40'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-38, -70)
    ctx.lineTo(38, -70)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.strokeStyle = '#11253b'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, -15)
    ctx.lineTo(-10, 11)
    ctx.lineTo(0, 6)
    ctx.lineTo(10, 11)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    if ($('mapDialog').open) full()
  }
  function full() {
    const from = { pos: orbit.target, yaw: yaw(), flight: false, large: true }
    drawMap(
      large,
      $('mapCount'),
      from,
      session.mode
        ? {
            mode: 4,
            atlas: navigation.atlas,
            start: race.start,
            route,
            nextGate: 0,
            total: route.length,
          }
        : {
            atlas: navigation.atlas,
            here: areas.places.at(-1),
            summitStage: 0,
            items: abilities.items,
            rings,
            score: 0,
            portalActive: false,
          },
    )
    // A course only has its name, which the window already shows.
    $('mapCount').hidden = !!session.mode
  }
  function travel(e, canvas, { x, z, metres }) {
    const box = canvas.getBoundingClientRect()
    tools.travel(
      x + ((e.clientX - box.left) / box.width - 0.5) * metres,
      z + ((e.clientY - box.top) / box.height - 0.5) * metres,
    )
  }
  small.onpointerdown = (e) => {
    small.setPointerCapture(e.pointerId)
    travel(e, small, view)
  }
  small.onpointermove = (e) => {
    if (small.hasPointerCapture(e.pointerId)) travel(e, small, view)
  }
  $('expandMap').onclick = () => {
    if (stale) paint()
    $('mapTitle').textContent = title()
    $('mapDialog').showModal()
    full()
  }
  $('closeMap').onclick = () => $('mapDialog').close()
  $('mapDialog').onclick = (e) => {
    if (e.target === $('mapDialog')) $('mapDialog').close()
  }
  $('bigMap').onclick = (e) => {
    travel(e, $('bigMap'), {
      x: 0,
      z: 0,
      metres: chartSpan / (session.mode ? 0.7 : navigation.atlas.atlasScale),
    })
    $('mapDialog').close()
  }
  return { refresh, draw, paint }
}
