import { types } from '../player/abilities.js'

const highlandColors = ['#315750', '#386459', '#427661', '#578966', '#74a77a', '#99ba9a', '#bbd5ce']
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
    if (y < 5) return y < -4 ? '#1267a2' : '#20bcce'
    return y < 9
      ? '#ffd17e'
      : y < 23
        ? '#6ac765'
        : y < 50
          ? '#268f61'
          : y < 112
            ? '#814f45'
            : '#54374d'
  }
  if (wet(x, z)) return '#31c8e6'
  if (rift) return riftColors[Math.min(7, Math.floor(y / 16))]
  if (Math.hypot(x + 216, z - 135) < 65) return '#966247'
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
  ctx.strokeStyle = '#ffdfaa99'
  ctx.lineWidth = 4
  for (const path of paths) {
    ctx.beginPath()
    for (const p of path) ctx.lineTo(p.x, p.z)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.beginPath()
  for (const p of summit) ctx.lineTo(p.x, p.z)
  ctx.strokeStyle = '#674332'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.strokeStyle = '#ffdf98'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = '#7af2ce'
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
        ? '#ffac77'
        : p.kind === 'pad'
          ? '#52ffc9'
          : p.kind === 'bridge'
            ? '#e8bc78'
            : '#a5ccd2'
    ctx.strokeStyle = '#193543'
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
    ctx.font = '700 14px Barlow'
    const w = Math.max(77, ctx.measureText(a.name).width + 18)
    ctx.fillStyle = '#102039f2'
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - 20, w, 40, 9)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.fillText(a.name, x, y - 8)
    ctx.font = '700 14px Barlow'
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
    ctx.fillStyle = a.found === a.total ? '#50ffd2' : '#dfedf5'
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
  ctx.strokeStyle = '#86b8c2'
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
          goal ? '#ffaf39' : p.order < nextGate || i < p.airIndex ? '#39efc3' : '#dbedee',
        )
      }
    const active = p.order === nextGate && !p.airLine?.[p.airIndex]
    const radius = active ? 5 : p.order % 4 ? 2.5 : 4
    dot(
      ctx,
      p.x,
      p.z,
      Math.max(radius, (active ? 7 : 3) / scale),
      active ? '#ffaf39' : p.order < nextGate || p.kind === 'check' ? '#39efc3' : '#dbedee',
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
    dot(ctx, target.x, target.z, large ? 9 : 5, '#ff7523')
  } else if (attempt) {
    const q = attempt.run.points[attempt.next]
    dot(ctx, q.x, q.z, large ? 8 : 4, '#ff7523')
  } else if (!large)
    for (const r of runs) {
      for (const q of [r.points[0], r.points.at(-1)]) dot(ctx, q.x, q.z, 3, '#22ffbc')
    }
  for (const p of mountainPath)
    dot(
      ctx,
      p.x,
      p.z,
      large ? 6 : 3,
      p.summit <= summitStage ? '#6bffd8' : p.summit === summitStage + 1 ? '#ff8732' : '#fff',
    )
  for (const p of items) {
    dot(ctx, p.x, p.z, large ? 9 : 3.6, '#12213f')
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
      dot(ctx, r.position.x, r.position.z, 1.55, '#102436')
      dot(ctx, r.position.x, r.position.z, 1.12, r.area.color)
    }
  for (const a of markers) {
    dot(ctx, a.x, a.z, large ? 11 : 3, '#132634')
    dot(ctx, a.x, a.z, large ? 7 : 2, a.color)
  }
  if (large) {
    for (const run of runs)
      for (const p of [run.points[0], run.points.at(-1)]) {
        dot(ctx, p.x, p.z, 6, '#102039')
        dot(ctx, p.x, p.z, 4, '#38ffba')
      }
    mapBadges(ctx, resolution, atlas)
  }
  const { x: gx, z: gz } = portalPad
  const pr = large ? 8 : 3.4
  dot(ctx, gx, gz, pr, '#121b38')
  dot(ctx, gx, gz, pr * 0.79, portalActive ? '#ff972a' : '#d9e0ef')
  dot(ctx, gx, gz, pr * 0.44, '#172942')
  if (large) {
    ctx.fillStyle = '#142037'
    ctx.fillRect(gx - 32, gz + 19, 64, 21)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffcf87'
    ctx.font = 'bold 16px Barlow'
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
  ctx.fillStyle = '#263f4d'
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
  ctx.strokeStyle = '#11253b'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.fillStyle = 'white'
  ctx.fill()
  ctx.restore()
}
