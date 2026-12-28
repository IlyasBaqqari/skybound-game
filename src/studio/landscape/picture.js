import * as T from 'three'
import { coverOf, landOf } from '../../worlds/format/landscape.js'
import { noise } from '../../worlds/format/noise.js'
import { surfaces } from '../../worlds/format/surfaces.js'

// A small picture of a landscape from above, shaded like a map. It is drawn from the same
// numbers as the land itself, so it is a true preview.
const top = new T.Color(),
  side = new T.Color(),
  ink = new T.Color(),
  water = [new T.Color(0x4fb3c8), new T.Color(0x1d5f86)]
const airs = {
  clouds: [new T.Color(0xa9c6d8), new T.Color(0xffffff)],
  sky: [new T.Color(0x6db2dc), new T.Color(0x9ed0ea)],
  void: [new T.Color(0x0b0f1c), new T.Color(0x141b30)],
}
export function shadeLand(draft, limit, size, pixels = new Uint8ClampedArray(size * size * 4)) {
  const heightAt = landOf(draft, limit),
    cover = coverOf(draft),
    { sea, below } = draft.world.ground,
    air = below && airs[below.kind],
    step = (limit * 2) / size,
    wide = size + 1,
    heights = new Float32Array(wide * wide)
  for (let j = 0; j < wide; j++)
    for (let i = 0; i < wide; i++)
      heights[j * wide + i] = heightAt(i * step - limit, j * step - limit)
  // Gentle land gets as much light and shade as steep land, or it would look empty.
  let low = Infinity,
    high = -Infinity
  for (const y of heights) {
    low = Math.min(low, y)
    high = Math.max(high, y)
  }
  const relief = Math.max(1, Math.min(5, 75 / (high - low + 1)))
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = j * wide + i,
        y = heights[k],
        dx = (y - heights[k + 1]) / step,
        dz = (y - heights[k + wide]) / step,
        up = 1 / Math.sqrt(1 + dx * dx + dz * dz),
        light = Math.max(
          0,
          (dx * relief * 0.62 + 0.62 + dz * relief * 0.5) / Math.hypot(1, dx * relief, dz * relief),
        )
      if (air && y < below.at) {
        const puff = below.kind === 'clouds' ? 0.5 + 0.5 * noise(i / 7, j / 7, 3) : 0.4
        ink.copy(air[0]).lerp(air[1], puff)
      } else if (sea !== null && y < sea) {
        ink.copy(water[0]).lerp(water[1], Math.min(1, (sea - y) / 16))
      } else {
        cover.paint(i * step - limit, y, j * step - limit, top, side)
        ink.copy(top).lerp(side, Math.min(1, Math.max(0, (0.84 - up) * 5)))
        ink.multiplyScalar(0.3 + 1.05 * light + Math.min(0.22, Math.max(0, y - 14) / 500))
      }
      ink.convertLinearToSRGB()
      const at = (j * size + i) * 4
      pixels[at] = ink.r * 255
      pixels[at + 1] = ink.g * 255
      pixels[at + 2] = ink.b * 255
      pixels[at + 3] = 255
    }
  return pixels
}
export function drawLand(canvas, draft, limit) {
  const { width } = canvas,
    image = new ImageData(width, width)
  shadeLand(draft, limit, width, image.data)
  const ink = canvas.getContext('2d'),
    scale = width / (limit * 2)
  ink.putImageData(image, 0, 0)
  // Islands from above, lowest first, each over its own shadow.
  const cover = '#' + coverOf(draft).main
  for (const o of (draft.objects ?? []).toSorted((a, b) => a.y - b.y)) {
    const spot = (dx, dy, color) => {
      ink.fillStyle = color
      ink.beginPath()
      ink.ellipse(
        (o.x + limit) * scale + dx,
        (o.z + limit) * scale + dy,
        Math.max(1.5, (o.w / 2) * scale),
        Math.max(1.5, (o.d / 2) * scale),
        (-o.yaw * Math.PI) / 180,
        0,
        7,
      )
      ink.fill()
    }
    spot(1.5, 2, '#0b223044')
    spot(0, 1.2, '#6d5a45')
    spot(0, 0, o.surface === 'ground' ? cover : surfaces[o.surface].color)
  }
}
