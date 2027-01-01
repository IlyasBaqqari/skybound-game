import { types } from '../player/abilities.js'
import { span } from './atlas.js'

const { PI, min, max } = Math
const ink = '#14292f',
  cream = '#fbf3e2',
  mint = '#8ee1c3',
  amber = '#ffc24a',
  coral = '#ff7631'
const middle = span / 2

function dot(ctx, x, z, r, color, edge = 0) {
  ctx.beginPath()
  ctx.arc(x, z, r, 0, PI * 2)
  if (edge) {
    ctx.strokeStyle = ink
    ctx.lineWidth = edge * 2
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.fill()
}

// Words straight on the ground, with a dark edge instead of a box behind them.
function lettering(ctx, text, x, y, color, size) {
  ctx.font = '700 ' + size + 'px Barlow'
  ctx.lineWidth = size * 0.3
  ctx.strokeStyle = '#14292fe6'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

// How much of an area is collected: a ring that fills in its colour, then a tick.
function progressRing(ctx, x, y, r, { found, total, color }) {
  if (!total) return dot(ctx, x, y, r * 0.6, color, r * 0.4)
  const whole = found >= total
  dot(ctx, x, y, r * 1.42, ink)
  ctx.lineWidth = r * 0.48
  ctx.strokeStyle = '#ffffff2e'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * PI)
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, -PI / 2, -PI / 2 + (2 * PI * found) / total)
  ctx.stroke()
  if (!whole) return
  ctx.strokeStyle = cream
  ctx.lineWidth = r * 0.36
  ctx.beginPath()
  ctx.moveTo(x - r * 0.42, y + r * 0.02)
  ctx.lineTo(x - r * 0.1, y + r * 0.34)
  ctx.lineTo(x + r * 0.45, y - r * 0.32)
  ctx.stroke()
}

// The caption only touches the page when its words change.
function caption(place, name, count, color = '') {
  const words = name + '|' + count + '|' + color
  if (place.dataset.words === words) return
  place.dataset.words = words
  place.style.setProperty('--area', color || 'transparent')
  place.innerHTML = '<b></b><span></span>'
  place.firstChild.textContent = name
  place.lastChild.textContent = count
}

function drawChart(ctx, { chart, atlasScale }) {
  const size = span / atlasScale
  ctx.drawImage(chart, -size / 2, -size / 2, size, size)
}

function drawCourse(ctx, place, scale, pos, { atlas, start, route, nextGate, total }) {
  if (atlas) drawChart(ctx, atlas)
  const line = (points, color, width) => {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x, p.z)
    ctx.strokeStyle = color
    ctx.lineWidth = width / scale
    ctx.stroke()
  }
  route = route.filter((p) => !p.gone)
  const along = (stops) => stops.flatMap((p) => [...(p.airLine ?? []), p])
  const done = route.filter((p) => p.order < nextGate)
  line([start, ...along(route)], '#fbf3e240', 7)
  line([start, ...along(done)], mint, 5)
  for (const p of route) {
    const next = p.order === nextGate,
      passed = p.order < nextGate
    if (p.airLine)
      for (const [i, h] of p.airLine.entries()) {
        const goal = next && i === p.airIndex
        const color = goal ? amber : passed || i < p.airIndex ? mint : cream
        dot(ctx, h.x, h.z, (goal ? 11 : 5) / scale, color)
      }
    const goal = next && !p.airLine?.[p.airIndex]
    if (!goal && p.order % 4) continue
    dot(
      ctx,
      p.x,
      p.z,
      max(goal ? 5 : 3, (goal ? 11 : 7) / scale),
      goal ? amber : passed ? mint : cream,
    )
  }
  caption(place, 'Gate ' + min(total, nextGate / 4) + ' / ' + total, Math.round(pos.y) + ' m')
}

function drawPortal(ctx, { x, z }, r, open) {
  dot(ctx, x, z, r, ink)
  ctx.strokeStyle = open ? amber : cream
  ctx.lineWidth = r * 0.3
  for (const turn of [0, PI]) {
    ctx.beginPath()
    ctx.arc(x, z, r * 0.62, turn, turn + PI * 0.8)
    ctx.stroke()
  }
  dot(ctx, x, z, r * 0.24, open ? amber : cream)
}

// Everything in the full view is sized for the screen, so words stay readable on a phone.
function drawWhole(ctx, place, { pos }, state) {
  const { atlas, target, attempt, summitStage, items, rings, score, portalActive } = state
  const { chart, atlasScale, areas, labels, runs, mountainPath } = atlas
  const zoom = ctx.canvas.clientWidth / span || 1,
    text = max(10, min(14, 15 / zoom)),
    at = ({ x, z }) => ({ x: middle + x * atlasScale, z: middle + z * atlasScale })
  ctx.drawImage(chart, 0, 0, span, span)
  for (const p of items) {
    const { x, z } = at(p)
    dot(ctx, x, z, 2.1, types[p.kind].color + (p.open ? '' : '80'), 0.9)
  }
  for (const run of runs)
    for (const p of [run.points[0], run.points.at(-1)]) {
      const { x, z } = at(p)
      dot(ctx, x, z, 1.8, mint, 0.9)
    }
  for (const p of mountainPath) {
    const { x, z } = at(p),
      next = p.summit === summitStage + 1
    dot(ctx, x, z, next ? 3.2 : 2.2, p.summit <= summitStage ? mint : next ? coral : cream, 1)
  }
  const portal = atlas.portalPad && at(atlas.portalPad)
  if (portal) drawPortal(ctx, portal, text * 0.62, portalActive)
  // Sea lanes and connecting trails have counts but no single place.
  for (const a of areas) {
    if (!a.zone) continue
    const { x, z } = at(a)
    progressRing(ctx, x, z, text * 0.44, a)
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  areas.forEach((a, i) => {
    const whole = a.found >= a.total,
      mark = at(a)
    let [x, y] = labels[i]
    // Step off the area's own ring when the two would touch.
    const room = text * (whole ? 1.25 : 1.75)
    if (a.zone && Math.abs(x - mark.x) < text * 3 && Math.abs(y - mark.z) < room)
      y = mark.z + (y < mark.z ? -room : room)
    lettering(ctx, a.name, x, y - (whole ? 0 : text * 0.5), cream, text)
    if (!whole) lettering(ctx, a.found + ' / ' + a.total, x, y + text * 0.56, amber, text * 0.88)
  })
  if (portal) lettering(ctx, 'Portal', portal.x, portal.z + text * 1.25, amber, text * 0.88)
  const goal = target ?? attempt?.run.points[attempt.next]
  if (goal) {
    const { x, z } = at(goal)
    dot(ctx, x, z, 5, coral, 1.4)
  }
  caption(place, atlas.name, score + ' / ' + rings.length + ' ' + atlas.token + 's')
  return at(pos)
}

function drawNearby(ctx, place, { pos }, state) {
  const { atlas, here, target, attempt, summitStage, items, rings, portalActive } = state
  const { areas, runs, mountainPath, portalPad } = atlas
  drawChart(ctx, atlas)
  const goal = target ?? attempt?.run.points[attempt.next]
  if (goal) dot(ctx, goal.x, goal.z, 4.5, coral, 0.8)
  else
    for (const r of runs)
      for (const q of [r.points[0], r.points.at(-1)]) dot(ctx, q.x, q.z, 2.4, mint, 0.6)
  for (const p of mountainPath) {
    const next = p.summit === summitStage + 1
    dot(ctx, p.x, p.z, 2.6, p.summit <= summitStage ? mint : next ? coral : cream, 0.6)
  }
  for (const p of items) dot(ctx, p.x, p.z, 2.8, types[p.kind].color + (p.open ? '' : '66'), 0.9)
  for (const { visible, position, area } of rings) {
    if (!visible || Math.abs(pos.x - position.x) > 130 || Math.abs(pos.z - position.z) > 130)
      continue
    dot(ctx, position.x, position.z, 1.25, area.color, 0.45)
  }
  for (const a of areas) if (a.zone) dot(ctx, a.x, a.z, 2, a.color, 0.9)
  if (portalPad) drawPortal(ctx, portalPad, 4, portalActive)
  const stage = mountainPath.length && here === areas[3] ? ' ' + summitStage + '/5' : ''
  caption(place, here.name + stage, here.found + '/' + here.total, here.color)
}

function drawRunner(ctx, { x, z }, yaw, size) {
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(-yaw)
  ctx.scale(size, size)
  // What lies ahead, fading out.
  const view = ctx.createRadialGradient(0, 0, 8, 0, 0, 76)
  view.addColorStop(0, '#ffffff80')
  view.addColorStop(1, '#ffffff00')
  ctx.fillStyle = view
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, 76, -PI / 2 - 0.5, -PI / 2 + 0.5)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, -21)
  ctx.lineTo(-15, 15)
  ctx.lineTo(0, 8)
  ctx.lineTo(15, 15)
  ctx.closePath()
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 9
  ctx.stroke()
  ctx.fillStyle = coral
  ctx.fill()
  ctx.restore()
}

// How far in the small radar sits: closer on foot, further out in the air.
function nearScale(atlas, mode, flight) {
  if (atlas?.wide) return flight ? 2.65 : 5.45
  if (mode === 11) return 1.6
  return flight ? 1.85 : 3.6
}
// Where each of the first courses sits in the full view.
const courseCentres = [
  [0, 0],
  [-54, 16],
  [60, -32],
  [-42, 94],
]

export function drawMap(ctx, place, view, state) {
  const { pos, yaw, flight, large } = view
  const { mode, atlas } = state
  // Keep the island chart crisp when enlarged, and the small radar inexpensive.
  const resolution = large ? 3 : 1
  if (ctx.canvas.width !== span * resolution)
    ctx.canvas.width = ctx.canvas.height = span * resolution
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.fillStyle = mode ? '#1c363d' : '#1f6f94'
  ctx.fillRect(0, 0, span, span)
  if (large && !mode) {
    drawRunner(ctx, drawWhole(ctx, place, view, state), yaw, 0.52)
    return
  }
  const scale = !large ? nearScale(atlas, mode, flight) : mode > 3 ? 0.7 : 1.51
  ctx.save()
  ctx.translate(middle, middle)
  ctx.scale(scale, scale)
  if (!large) ctx.translate(-pos.x, -pos.z)
  else if (mode <= 3) ctx.translate(...courseCentres[mode])
  if (mode) drawCourse(ctx, place, scale, pos, state)
  else drawNearby(ctx, place, view, state)
  drawRunner(ctx, pos, yaw, (large ? 0.6 : 1.35) / scale)
  ctx.restore()
}
