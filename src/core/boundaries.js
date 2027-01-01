// Measure distance to the playable corridor, including the space between
// platforms. Flight legs get more room to bank and line up a landing.
export function outside(pos, start, route, mode) {
  let a = start
  for (const b of route) {
    if (b.gone) continue
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = Math.min(
      1,
      Math.max(0, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / Math.max(0.001, dx * dx + dz * dz)),
    )
    const r = b.aerial ? 66 : b.wave ? 30 : mode <= 3 ? 14 : 24
    const below = pos.y < Math.min(a.y, b.y) - (b.aerial ? 28 : mode <= 3 ? 4 : 10)
    if (!below && (pos.x - a.x - t * dx) ** 2 + (pos.z - a.z - t * dz) ** 2 < r * r) return false
    a = b
  }
  return true
}

// Each wipe draws on its own canvas inside the parent.
export function createWipe(parent) {
  const mask = document.createElement('canvas')
  mask.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;z-index:20;pointer-events:none'
  parent.append(mask)
  const ctx = mask.getContext('2d')
  return function drawWipe(time) {
    if (!time) {
      mask.hidden = true
      return
    }
    mask.hidden = false
    if (mask.width !== innerWidth || mask.height !== innerHeight) {
      mask.width = innerWidth
      mask.height = innerHeight
    }
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    const size = Math.max(12, innerWidth / 74)
    ctx.fillStyle = 'black'
    if (time >= 0.4 && time <= 0.55) {
      ctx.fillRect(0, 0, innerWidth, innerHeight)
      return
    }
    const fade = time < 0.4 ? time / 0.4 : (0.95 - time) / 0.4
    ctx.beginPath()
    for (let y = 0; y <= innerHeight + size; y += size)
      for (let x = 0; x <= innerWidth + size; x += size) {
        const phase = (0.72 * x) / (innerWidth + size) + (0.28 * y) / (innerHeight + size)
        const radius =
          0.74 * size * Math.min(1, Math.max(0, fade * 2 - (time < 0.4 ? phase : 1 - phase)))
        if (radius) {
          ctx.moveTo(x + radius, y)
          ctx.arc(x, y, radius, 0, Math.PI * 2)
        }
      }
    ctx.fill()
  }
}
export const drawWipe = createWipe(document.body)
