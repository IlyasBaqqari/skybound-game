// The painted chart of a world: relief from its own ground, then paths and platforms on top.
// It's drawn once when a world loads, and the map and the small radar both read from it.
// Studio draws the same chart again after an edit.
import { outline } from '../worlds/shared/areas.js'

const { min, max, round, hypot } = Math
export const span = 460
// Enough detail for Studio, which paints the chart again after every edit.
export const quickSamples = 307
const detail = 4

// Ground colours by height, blended in between.
const lands = {
  highland: [
    [0, '#5b9a4c'],
    [18, '#6faa52'],
    [40, '#93bd5e'],
    [62, '#aebd74'],
    [84, '#b1a581'],
    [106, '#cdc4b2'],
    [124, '#f6f1e6'],
  ],
  rift: [
    [0, '#2b8b98'],
    [13, '#4fb4ae'],
    [17, '#edcf95'],
    [30, '#dfa065'],
    [46, '#edb172'],
    [62, '#e19059'],
    [80, '#c8603f'],
    [98, '#944a56'],
    [118, '#663f5c'],
  ],
  isles: [
    [-14, '#1f6f94'],
    [-4, '#2b8caa'],
    [2, '#46b5ba'],
    [4.6, '#8fdcd0'],
    [5.2, '#f5e2b2'],
    [8.5, '#ecd39b'],
    [11, '#9cc062'],
    [24, '#79a953'],
    [48, '#5a8d52'],
    [70, '#94745a'],
    [112, '#6b4e55'],
  ],
}
const lake = '#4fb1c4',
  shallows = '#93dbd6',
  canyon = '#c67c4e',
  lava = '#ff7a2c'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// One colour for every quarter metre, so painting is only a lookup.
function palette(stops) {
  const colours = stops.map(([at, hex]) => [at, rgb(hex)])
  const low = stops[0][0],
    shades = []
  for (let y = low, i = 0; y <= stops.at(-1)[0]; y += 0.25) {
    while (i < colours.length - 2 && y > colours[i + 1][0]) i++
    const [from, a] = colours[i],
      [to, b] = colours[i + 1]
    shades.push(mix(a, b, min(1, (y - from) / (to - from))))
  }
  return (y) => shades[max(0, min(shades.length - 1, round((y - low) * 4)))]
}
for (const climate in lands) lands[climate] = palette(lands[climate])

// What a world can have below it instead of land.
const airs = { clouds: '#eaf3f7', sky: '#8cc7e8', void: '#141a2e' }
const small = document.createElement('canvas')
// `own` ground belongs to one of the original worlds. Anything else could be any shape.
function paintGround(ctx, { climate, own, dim = 1, samples = 690, ...world }, scale) {
  const { height, wet, lavaAt, colourAt, below } = world,
    air = below && rgb(airs[below.kind])
  const isles = own && climate === 'isles',
    highland = own && climate === 'highland'
  const n = samples,
    step = span / n / scale,
    side = n + 2
  const ground = new Float32Array(side * side),
    water = new Uint8Array(side * side)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const x = (i - side / 2) * step,
        z = (j - side / 2) * step
      ground[j * side + i] = height(x, z)
      water[j * side + i] = lavaAt(x, z) ? 2 : !isles && wet(x, z)
    }
  const image = ctx.createImageData(n, n),
    { data } = image
  const land = lands[climate]
  const [deep, shallow, clay, hot] = [lake, shallows, canyon, lava].map(rgb)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j + 1) * side + i + 1,
        y = ground[k],
        sea = isles && y < 5
      let colour = colourAt
          ? colourAt((i + 1 - side / 2) * step, (j + 1 - side / 2) * step)
          : land(y),
        light = 1
      if (air && y < below.at) {
        // A touch of shape, so clouds don't read as snow.
        colour = air
        light = 1 + 0.03 * Math.sin(i * 0.21 + 3 * Math.sin(j * 0.07)) * Math.sin(j * 0.16)
      } else if (water[k] === 2) colour = hot
      else if (water[k]) {
        // Paler beside the bank.
        const near = [k - 1, k + 1, k - side, k + side].some((q) => !water[q])
        colour = near ? shallow : deep
      } else {
        if (highland) {
          const x = (i - n / 2) * step + 216,
            z = (j - n / 2) * step - 135
          colour = mix(colour, clay, max(0, min(1, (70 - hypot(x, z)) / 14)))
        }
        // Light from the top left picks out the slopes, and faint lines follow the height.
        const slope = (ground[k + 1] - ground[k - 1] + ground[k + side] - ground[k - side]) / step
        light += (sea ? 0.05 : 0.2) * Math.tanh(slope * 0.4)
        const band = Math.floor(y / 12)
        if (
          !sea &&
          (band !== Math.floor(ground[k + 1] / 12) || band !== Math.floor(ground[k + side] / 12))
        )
          light *= 0.92
      }
      const o = (j * n + i) * 4
      for (let c = 0; c < 3; c++) data[o + c] = colour[c] * light * dim
      data[o + 3] = 255
    }
  small.width = small.height = n
  small.getContext('2d').putImageData(image, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, span, span)
}

const roofs = { house: '#e8794a', pad: '#8ee1c3', bridge: '#c99a62' }
function paintPlatforms(ctx, platforms) {
  for (const part of platforms) {
    // A piece made of several boxes is drawn once, as a whole.
    const p = part.plan === undefined ? part : part.plan
    if (!p || p.kind === 'tree' || p.kind === 'start' || p.y < -800) continue
    const x = p.x - p.w / 2,
      z = p.z - p.d / 2,
      round = min(p.w, p.d) * 0.16
    // A soft shadow stands each one off the ground.
    ctx.fillStyle = '#14292f55'
    ctx.beginPath()
    ctx.roundRect(x + 0.2, z + 0.5, p.w + 0.7, p.d + 0.7, round)
    ctx.fill()
    ctx.fillStyle = roofs[p.kind] ?? '#efe3c8'
    ctx.beginPath()
    ctx.roundRect(x, z, p.w, p.d, round)
    ctx.fill()
    ctx.strokeStyle = '#3a2a2455'
    ctx.lineWidth = 0.4
    ctx.stroke()
  }
}

function trail(ctx, points, strokes) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(p.x, p.z)
  for (const [color, width, dash = []] of strokes) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.setLineDash(dash)
    ctx.stroke()
  }
  ctx.setLineDash([])
}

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

const labelWidth = (name) => max(56, name.length * 7 + 8)
// Keep hand-placed labels. Fit the rest near their area, clear of the others.
function placeLabels(areas, labels, scale) {
  const middle = span / 2
  const placed = areas.flatMap((a, i) =>
    labels[i] ? { x: labels[i][0], y: labels[i][1], w: labelWidth(a.name) } : [],
  )
  return areas.map((a, i) => {
    if (labels[i]) return labels[i]
    const w = labelWidth(a.name),
      // Pickups outside every area have a count, not a place. Use the corner.
      cx = a.zone ? middle + a.x * scale : 60,
      cy = a.zone ? middle + a.z * scale : span - 30
    let best,
      least = Infinity
    for (const [dx, dy] of [
      [0, 25],
      [0, -25],
      [w / 2 + 12, 0],
      [-w / 2 - 12, 0],
      [w / 2, 31],
      [-w / 2, 31],
      [w / 2, -31],
      [-w / 2, -31],
      [0, 58],
      [0, -58],
    ]) {
      const x = max(w / 2 + 4, min(span - 4 - w / 2, cx + dx)),
        y = max(20, min(span - 20, cy + dy))
      let overlap = hypot(x - cx, y - cy) * 0.5
      for (const p of placed)
        overlap += max(0, (w + p.w) / 2 + 3 - Math.abs(x - p.x)) * max(0, 33 - Math.abs(y - p.y))
      if (overlap < least) {
        least = overlap
        best = { x, y, w }
      }
    }
    placed.push(best)
    return [best.x, best.y]
  })
}

function paintZone(ctx, { zone, color }, scale) {
  ctx.beginPath()
  for (const p of outline(zone)) ctx.lineTo(p.x, p.z)
  ctx.closePath()
  ctx.globalAlpha = 0.16
  ctx.fillStyle = color
  ctx.fill()
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = color
  ctx.lineWidth = 1.4 / scale
  ctx.stroke()
  ctx.globalAlpha = 1
}

// Keep live area references for counts.
export function buildAtlas(chart, world) {
  const { wide, platforms, paths = [], summit = [], runs = [], areas = [], labels = [] } = world
  const { name, token, climate, portalPad, mountainPath = [], outlines } = world
  const atlasScale = wide ? 0.455 : 0.68
  if (chart.width !== span * detail) chart.width = chart.height = span * detail
  const ctx = chart.getContext('2d')
  ctx.setTransform(detail, 0, 0, detail, 0, 0)
  paintGround(ctx, world, atlasScale)
  ctx.save()
  ctx.translate(span / 2, span / 2)
  ctx.scale(atlasScale, atlasScale)
  ctx.lineCap = ctx.lineJoin = 'round'
  if (outlines) for (const a of areas) if (a.zone) paintZone(ctx, a, atlasScale)
  for (const path of paths)
    trail(ctx, path, [
      ['#4a382c40', 5],
      ['#f7e8c4', 3.2],
    ])
  trail(ctx, summit, [
    ['#4a382c66', 4],
    ['#ffd98a', 2],
  ])
  for (const run of runs) trail(ctx, run.points, [['#d8fff0cc', 1.4, [0.2, 3.4]]])
  paintPlatforms(ctx, platforms)
  ctx.restore()
  return {
    chart,
    atlasScale,
    wide,
    climate,
    name,
    token,
    areas,
    labels: placeLabels(areas, labels, atlasScale),
    runs,
    portalPad,
    mountainPath,
  }
}
