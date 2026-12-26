import { types } from '../player/abilities.js'

const highlandColors = ['#3f6247', '#4c7048', '#5f834b', '#7b9a55', '#99ad66', '#b9bd8b', '#e6dfc9']
const riftColors = [
  '#398e91',
  '#b46a48',
  '#d88857',
  '#ebac6c',
  '#dc8058',
  '#be5641',
  '#7e4058',
  '#563856',
]
// Badge centres in chart coordinates, offset so the paths remain visible.
const highlandLabels = [
  [224, 196],
  [346, 145],
  [120, 131],
  [204, 52],
  [387, 369],
  [70, 292],
  [182, 424],
  [390, 34],
  [63, 34],
  [140, 259],
  [276, 282],
  [359, 207],
  [283, 396],
  [52, 187],
  [66, 414],
]

function terrainColor({ isles, rift, wet, atLava }, x, z, y) {
  if (isles) {
    if (atLava(x, z)) return '#ff6426'
    if (y < 5) return y < -4 ? '#1f6f8c' : '#3fa9ae'
    return y < 9
      ? '#ecd29a'
      : y < 23
        ? '#8fae58'
        : y < 50
          ? '#4f8450'
          : y < 112
            ? '#84604c'
            : '#5c4550'
  }
  if (wet(x, z)) return '#58b3bf'
  if (rift) return riftColors[Math.min(7, Math.floor(y / 16))]
  if (Math.hypot(x + 216, z - 135) < 65) return '#9a7250'
  return highlandColors[Math.max(0, Math.min(6, Math.floor(y / 19)))]
}

// Paint the static terrain once per world. Keep live area references for counts.
export function buildAtlas(chart, world) {
  const {
    isles,
    rift,
    height,
    platforms,
    paths,
    summit,
    runs,
    areas,
    labels = highlandLabels,
    portalPad,
    mountainPath,
  } = world
  const atlasScale = isles ? 0.455 : 0.68
  if (chart.width !== 1840) chart.width = chart.height = 1840
  const ctx = chart.getContext('2d')
  ctx.setTransform(4, 0, 0, 4, 0, 0)
  for (let x = 0; x < 460; x += 0.75)
    for (let z = 0; z < 460; z += 0.75) {
      const u = (x - 230) / atlasScale,
        v = (z - 230) / atlasScale
      const y = height(u, v)
      ctx.fillStyle = terrainColor(world, u, v, y)
      ctx.fillRect(x, z, 0.75, 0.75)
    }
  ctx.save()
  ctx.translate(230, 230)
  ctx.scale(atlasScale, atlasScale)
  ctx.strokeStyle = '#fbf3e299'
  ctx.lineWidth = 4
  for (const path of paths) {
    ctx.beginPath()
    for (const p of path) ctx.lineTo(p.x, p.z)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.beginPath()
  for (const p of summit) ctx.lineTo(p.x, p.z)
  ctx.strokeStyle = '#6b4a35'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.strokeStyle = '#f6e2b4'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = '#8ee1c3'
  ctx.lineWidth = 1.35
  ctx.setLineDash([2, 2])
  for (const run of runs) {
    ctx.beginPath()
    for (const p of run.points) ctx.lineTo(p.x, p.z)
    ctx.stroke()
  }
  ctx.setLineDash([])
  for (const p of platforms) {
    if (p.kind === 'tree' || p.kind === 'start') continue
    ctx.fillStyle =
      p.kind === 'house'
        ? '#f0a070'
        : p.kind === 'pad'
          ? '#8ee1c3'
          : p.kind === 'bridge'
            ? '#e3c084'
            : '#c9d2c4'
    ctx.strokeStyle = '#14292f'
    ctx.lineWidth = 0.85
    ctx.strokeRect(p.x - p.w / 2, p.z - p.d / 2, p.w, p.d)
    ctx.fillRect(p.x - p.w / 2, p.z - p.d / 2, p.w, p.d)
  }
  ctx.restore()
  // Sea lanes and connecting trails have counts but no single map location.
  const markers = isles ? areas.filter((a) => a.index !== 21) : areas.slice(0, -1)
  return { chart, atlasScale, isles, rift, areas, labels, markers, runs, portalPad, mountainPath }
}

function mapBadges(ctx, resolution, { areas, labels, rift, isles }) {
  ctx.save()
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  areas.forEach((a, i) => {
    const [x, y] = labels[i]
    ctx.font = "700 14px 'Instrument Sans'"
    const w = Math.max(77, ctx.measureText(a.name).width + 18)
    ctx.fillStyle = '#14292ff2'
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - 20, w, 40, 9)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.fillText(a.name, x, y - 8)
    ctx.font = "700 14px 'Instrument Sans'"
    const count = a.found + ' / ' + a.total
    ctx.beginPath()
    ctx.arc(x - ctx.measureText(count).width / 2 - 4, y + 9, 4.5, 0, 2 * Math.PI)
    if (rift || isles) {
      ctx.fillStyle = a.color
      ctx.fill()
    } else {
      ctx.strokeStyle = a.color
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.fillStyle = a.found === a.total ? '#8ee1c3' : '#fbf3e2'
    ctx.fillText(count, x + 8, y + 9)
  })
  ctx.restore()
}

function dot(ctx, x, z, r, color) {
  ctx.beginPath()
  ctx.arc(x, z, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function drawCourse(ctx, place, scale, pos, { start, route, nextGate, total }) {
  ctx.beginPath()
  ctx.moveTo(start.x, start.z)
  for (const p of route) {
    if (p.airLine) for (const h of p.airLine) ctx.lineTo(h.x, h.z)
    ctx.lineTo(p.x, p.z)
  }
  ctx.strokeStyle = '#c9d2c488'
  ctx.lineWidth = Math.max(2, 3 / scale)
  ctx.stroke()
  for (const p of route) {
    if (p.airLine)
      for (const [i, h] of p.airLine.entries()) {
        const goal = p.order === nextGate && i === p.airIndex
        dot(
          ctx,
          h.x,
          h.z,
          (goal ? 11 : 5) / scale,
          goal ? '#f7b23b' : p.order < nextGate || i < p.airIndex ? '#8ee1c3' : '#fbf3e2',
        )
      }
    const active = p.order === nextGate && !p.airLine?.[p.airIndex]
    const radius = active ? 5 : p.order % 4 ? 2.5 : 4
    dot(
      ctx,
      p.x,
      p.z,
      Math.max(radius, (active ? 7 : 3) / scale),
      active ? '#f7b23b' : p.order < nextGate || p.kind === 'check' ? '#8ee1c3' : '#fbf3e2',
    )
  }
  place.style.color = 'white'
  place.textContent =
    'Gate ' + Math.min(total, nextGate / 4) + ' / ' + total + ' · ' + Math.round(pos.y) + ' m'
}

function drawWorld(
  ctx,
  place,
  resolution,
  { pos, large },
  { atlas, here, target, attempt, summitStage, items, rings, score, portalActive },
) {
  const { chart, atlasScale, isles, rift, areas, markers, runs, mountainPath, portalPad } = atlas
  ctx.drawImage(chart, -230 / atlasScale, -230 / atlasScale, 460 / atlasScale, 460 / atlasScale)
  if (target) {
    dot(ctx, target.x, target.z, large ? 9 : 5, '#f0764a')
  } else if (attempt) {
    const q = attempt.run.points[attempt.next]
    dot(ctx, q.x, q.z, large ? 8 : 4, '#f0764a')
  } else if (!large)
    for (const r of runs) {
      for (const q of [r.points[0], r.points.at(-1)]) dot(ctx, q.x, q.z, 3, '#8ee1c3')
    }
  for (const p of mountainPath)
    dot(
      ctx,
      p.x,
      p.z,
      large ? 6 : 3,
      p.summit <= summitStage ? '#8ee1c3' : p.summit === summitStage + 1 ? '#f0764a' : '#fff',
    )
  for (const p of items) {
    dot(ctx, p.x, p.z, large ? 9 : 3.6, '#14292f')
    dot(ctx, p.x, p.z, large ? 6 : 2.6, p.cooldown ? '#919caa' : types[p.kind].color)
  }
  if (!large)
    for (const r of rings) {
      if (
        !r.visible ||
        Math.abs(pos.x - r.position.x) > 130 ||
        Math.abs(pos.z - r.position.z) > 130
      )
        continue
      dot(ctx, r.position.x, r.position.z, 1.55, '#14292f')
      dot(ctx, r.position.x, r.position.z, 1.12, r.area.color)
    }
  for (const a of markers) {
    dot(ctx, a.x, a.z, large ? 11 : 3, '#14292f')
    dot(ctx, a.x, a.z, large ? 7 : 2, a.color)
  }
  if (large) {
    for (const run of runs)
      for (const p of [run.points[0], run.points.at(-1)]) {
        dot(ctx, p.x, p.z, 6, '#14292f')
        dot(ctx, p.x, p.z, 4, '#8ee1c3')
      }
    mapBadges(ctx, resolution, atlas)
  }
  const { x: gx, z: gz } = portalPad
  const pr = large ? 8 : 3.4
  dot(ctx, gx, gz, pr, '#14292f')
  dot(ctx, gx, gz, pr * 0.79, portalActive ? '#f7b23b' : '#fbf3e2')
  dot(ctx, gx, gz, pr * 0.44, '#1f3a4a')
  if (large) {
    ctx.fillStyle = '#14292f'
    ctx.fillRect(gx - 32, gz + 19, 64, 21)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f6d48c'
    ctx.font = "bold 16px 'Instrument Sans'"
    ctx.fillText('Portal', gx, gz + 35)
  }
  const title = isles
    ? 'Solara Isles  ·  Slices   '
    : rift
      ? 'Saffron Rift  ·  Coins   '
      : 'World rings   '
  const stage = !isles && here === areas[3] ? ' ' + summitStage + '/5' : ''
  place.textContent = large
    ? title + score + ' / ' + rings.length
    : here.name + stage + ' · ' + here.found + '/' + here.total
  place.style.color = large ? 'white' : here.color
}

export function drawMap(ctx, place, view, state) {
  const { pos, yaw, flight, large } = view
  const { mode, atlas } = state
  // Keep the island chart crisp when enlarged, and the small radar inexpensive.
  const resolution = large ? 2 : 1
  if (ctx.canvas.width !== 460 * resolution) ctx.canvas.width = ctx.canvas.height = 460 * resolution
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0)
  ctx.fillStyle = '#1c383f'
  ctx.fillRect(0, 0, 460, 460)
  ctx.save()
  ctx.translate(230, 230)
  // The 460px radar follows the player. M keeps the whole route in view.
  const overviewScale = mode > 3 ? 0.7 : mode ? 1.51 : atlas.atlasScale
  const scale = large
    ? overviewScale
    : atlas?.isles
      ? flight
        ? 2.65
        : 5.45
      : mode === 11
        ? 1.6
        : flight
          ? 1.85
          : 3.6
  ctx.scale(scale, scale)
  if (!large) ctx.translate(-pos.x, -pos.z)
  else if (mode && mode <= 3)
    ctx.translate(
      ...[
        [0, 0],
        [-54, 16],
        [60, -32],
        [-42, 94],
      ][mode],
    )
  if (mode) drawCourse(ctx, place, scale, pos, state)
  else drawWorld(ctx, place, resolution, view, state)
  const arrow = (large ? 0.57 : 1.43) / scale
  ctx.translate(pos.x, pos.z)
  ctx.rotate(-yaw)
  ctx.scale(arrow, arrow)
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(-16, 17)
  ctx.lineTo(0, 10)
  ctx.lineTo(16, 17)
  ctx.closePath()
  ctx.strokeStyle = '#14292f'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.fillStyle = 'white'
  ctx.fill()
  ctx.restore()
}
