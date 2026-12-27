// The painted chart of a world: relief from its own ground, then paths and platforms on top.
// It's drawn once when a world loads, and the map and the small radar both read from it.
const { min, max, round, hypot } = Math
export const span = 460
const detail = 4,
  samples = 690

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

function paintGround(ctx, { isles, rift, height, wet, atLava }, scale) {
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
      water[j * side + i] = isles ? 2 * atLava(x, z) : wet(x, z)
    }
  const image = ctx.createImageData(n, n),
    { data } = image
  const land = palette(isles ? lands.isles : rift ? lands.rift : lands.highland)
  const [deep, shallow, clay, hot] = [lake, shallows, canyon, lava].map(rgb)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j + 1) * side + i + 1,
        y = ground[k],
        sea = isles && y < 5
      let colour = land(y),
        light = 1
      if (water[k] === 2) colour = hot
      else if (water[k]) {
        // Paler beside the bank.
        const near = [k - 1, k + 1, k - side, k + side].some((q) => !water[q])
        colour = near ? shallow : deep
      } else {
        if (!isles && !rift) {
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
      for (let c = 0; c < 3; c++) data[o + c] = colour[c] * light
      data[o + 3] = 255
    }
  const small = document.createElement('canvas')
  small.width = small.height = n
  small.getContext('2d').putImageData(image, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, span, span)
}

const roofs = { house: '#e8794a', pad: '#8ee1c3', bridge: '#c99a62' }
function paintPlatforms(ctx, platforms) {
  for (const p of platforms) {
    if (p.kind === 'tree' || p.kind === 'start') continue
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

// Keep live area references for counts.
export function buildAtlas(chart, world) {
  const { isles, rift, platforms, paths, summit, runs, areas, portalPad, mountainPath } = world
  const { labels = highlandLabels } = world
  const atlasScale = isles ? 0.455 : 0.68
  if (chart.width !== span * detail) chart.width = chart.height = span * detail
  const ctx = chart.getContext('2d')
  ctx.setTransform(detail, 0, 0, detail, 0, 0)
  paintGround(ctx, world, atlasScale)
  ctx.save()
  ctx.translate(span / 2, span / 2)
  ctx.scale(atlasScale, atlasScale)
  ctx.lineCap = ctx.lineJoin = 'round'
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
  // Sea lanes and connecting trails have counts but no single map location.
  const roaming = isles ? areas.find((a) => a.index === 21) : areas.at(-1)
  return { chart, atlasScale, isles, rift, areas, labels, roaming, runs, portalPad, mountainPath }
}
