import { types } from '../player/abilities.js'
import { outline } from '../worlds/shared/areas.js'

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
export const highlandLabels = [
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

const palettes = {
  highland: {
    land: highlandColors,
    step: 19,
    shallow: '#31c8e6',
    deep: '#1d8fc0',
  },
  rift: { land: riftColors, step: 16, shallow: '#31c8e6', deep: '#1d8fc0' },
  isles: {
    land: ['#ffd17e', '#6ac765', '#268f61', '#814f45', '#54374d'],
    levels: [9, 23, 50, 112],
    shallow: '#20bcce',
    deep: '#1267a2',
  },
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
for (const p of Object.values(palettes))
  Object.assign(p, { land: p.land.map(rgb), shallow: rgb(p.shallow), deep: rgb(p.deep) })
const lava = rgb('#ff6426'),
  canyon = rgb('#966247')

function terrainColor({ palette, red, wet, waterAt, lavaAt }, x, z, y) {
  if (lavaAt(x, z)) return lava
  if (wet(x, z)) return waterAt(x, z) - y > 9 ? palette.deep : palette.shallow
  if (red && Math.hypot(x + 216, z - 135) < 65) return canyon
  const { land, levels, step } = palette
  const i = levels ? levels.findIndex((top) => y < top) : Math.floor(y / step)
  return land[i < 0 ? (levels ? land.length - 1 : 0) : Math.min(land.length - 1, i)]
}

const terrainImage = document.createElement('canvas')
// Colour by height, then light the slopes from the north-west.
function paintTerrain(ctx, world, scale, step) {
  const size = Math.ceil(460 / step),
    { height } = world
  terrainImage.width = terrainImage.height = size
  const brush = terrainImage.getContext('2d'),
    image = brush.createImageData(size, size),
    metres = step / scale
  let previous = new Float32Array(size + 1),
    row = new Float32Array(size + 1)
  for (let j = 0; j < size; j++) {
    const z = (j * step - 230) / scale
    for (let i = 0; i < size; i++) {
      const x = (i * step - 230) / scale,
        y = height(x, z)
      row[i + 1] = y
      const base = terrainColor(world, x, z, y)
      const slope = j && i ? (2 * y - row[i] - previous[i + 1]) / metres : 0
      const flat = base === lava || base === world.palette.shallow || base === world.palette.deep
      const light = flat ? 1 : 1 + Math.max(-0.24, Math.min(0.2, slope * 0.16))
      const k = 4 * (j * size + i)
      for (let c = 0; c < 3; c++) image.data[k + c] = base[c] * light * (world.dim ?? 1)
      image.data[k + 3] = 255
    }
    ;[previous, row] = [row, previous]
  }
  brush.putImageData(image, 0, 0)
  ctx.drawImage(terrainImage, 0, 0, size * step, size * step)
}

const labelWidth = (name) => Math.max(77, name.length * 7.6 + 18)
// Keep hand-placed labels. Fit the rest near their area, clear of the others.
function placeLabels(areas, labels, scale) {
  const placed = areas.flatMap((a, i) =>
    labels[i] ? { x: labels[i][0], y: labels[i][1], w: labelWidth(a.name) } : [],
  )
  return areas.map((a, i) => {
    if (labels[i]) return labels[i]
    const w = labelWidth(a.name),
      // Pickups outside every area have a count, not a place. Use the corner.
      cx = a.zone ? 230 + a.x * scale : 60,
      cy = a.zone ? 230 + a.z * scale : 430
    let best,
      least = Infinity
    for (const [dx, dy] of [
      [0, 34],
      [0, -34],
      [w / 2 + 16, 0],
      [-w / 2 - 16, 0],
      [w / 2, 42],
      [-w / 2, 42],
      [w / 2, -42],
      [-w / 2, -42],
      [0, 76],
      [0, -76],
    ]) {
      const x = Math.max(w / 2 + 4, Math.min(456 - w / 2, cx + dx)),
        y = Math.max(24, Math.min(436, cy + dy))
      let overlap = Math.hypot(x - cx, y - cy) * 0.5
      for (const p of placed)
        overlap +=
          Math.max(0, (w + p.w) / 2 + 3 - Math.abs(x - p.x)) * Math.max(0, 43 - Math.abs(y - p.y))
      if (overlap < least) {
        least = overlap
        best = { x, y, w }
      }
    }
    placed.push(best)
    return [best.x, best.y]
  })
}

function trace(ctx, points) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(p.x, p.z)
}

// Paint the static ground once per world, or after an edit in Studio. Keep live
// area references for counts.
export function buildAtlas(chart, world) {
  const {
    isles,
    rift,
    platforms,
    paths = [],
    summit = [],
    runs = [],
    areas = [],
    labels = [],
    portalPad,
    mountainPath = [],
    level,
    detail = 0.75,
  } = world
  const atlasScale = isles ? 0.455 : 0.68
  if (chart.width !== 1840) chart.width = chart.height = 1840
  const ctx = chart.getContext('2d')
  ctx.setTransform(4, 0, 0, 4, 0, 0)
  const palette = palettes[world.climate ?? (isles ? 'isles' : rift ? 'rift' : 'highland')]
  paintTerrain(
    ctx,
    {
      ...world,
      palette,
      red: palette === palettes.highland && !level && !world.blank,
      dim: level ? 0.62 : 1,
    },
    atlasScale,
    detail,
  )
  ctx.save()
  ctx.translate(230, 230)
  ctx.scale(atlasScale, atlasScale)
  ctx.lineJoin = 'round'
  for (const a of areas) {
    if (!a.zone) continue
    trace(ctx, outline(a.zone))
    ctx.closePath()
    ctx.globalAlpha = 0.2
    ctx.fillStyle = a.color
    ctx.fill()
    ctx.globalAlpha = 0.75
    ctx.strokeStyle = a.color
    ctx.lineWidth = 1.1 / atlasScale
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.strokeStyle = '#ffdfaa99'
  ctx.lineWidth = 4
  for (const path of paths) {
    trace(ctx, path)
    ctx.stroke()
  }
  ctx.setLineDash([])
  trace(ctx, summit)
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
    trace(ctx, run.points)
    ctx.stroke()
  }
  ctx.setLineDash([])
  for (const p of platforms) {
    if (p.kind === 'tree' || p.kind === 'start' || p.y < -9000) continue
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
  return {
    chart,
    atlasScale,
    isles,
    rift,
    areas,
    labels: placeLabels(areas, labels, atlasScale),
    // Sea lanes and connecting trails have counts but no single map location.
    markers: areas.filter((a) => a.zone),
    runs,
    portalPad,
    mountainPath,
    name: world.name,
  }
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

function drawChart(ctx, { chart, atlasScale }) {
  const size = 460 / atlasScale
  ctx.drawImage(chart, -size / 2, -size / 2, size, size)
}

function drawCourse(ctx, place, scale, pos, { atlas, start, route, nextGate, total }) {
  if (atlas) drawChart(ctx, atlas)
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

function drawPortal(ctx, portalPad, large, portalActive) {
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
}

function drawWorld(
  ctx,
  place,
  resolution,
  { pos, large },
  { atlas, here, target, attempt, summitStage, items, rings, score, portalActive },
) {
  const { isles, rift, areas, markers, runs, mountainPath, portalPad } = atlas
  drawChart(ctx, atlas)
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
  if (portalPad) drawPortal(ctx, portalPad, large, portalActive)
  const title = atlas.name
    ? atlas.name + '  ·  '
    : isles
      ? 'Solara Isles  ·  Slices   '
      : rift
        ? 'Saffron Rift  ·  Coins   '
        : 'World rings   '
  const stage = !isles && here === areas[3] && mountainPath.length ? ' ' + summitStage + '/5' : ''
  place.textContent = large
    ? title +
      score +
      ' / ' +
      (atlas.name ? atlas.areas.reduce((n, a) => n + a.total, 0) : rings.length)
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
