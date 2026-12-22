// The stopwatch stops on contact. Confetti runs on the game clock so the
// runner can keep moving while the finish time stays fixed.
export const victorySeconds = 1.6
const canvas = document.createElement('canvas')
canvas.id = 'finishBurst'
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6'
canvas.hidden = true
document.body.append(canvas)
const ctx = canvas.getContext('2d')
const palette = ['#ff772e', '#ffda41', '#45ffda', '#fcfdff', '#72cfff', '#f0609b']
const gentle = matchMedia('(prefers-reduced-motion: reduce)')
let pieces = []
export function celebrate() {
  pieces = Array.from({ length: 144 }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    delay: Math.random() * 0.22,
    y: 0.56 + Math.random() * 0.24,
    speed: 0.1 + Math.random() * 0.36,
    lift: 1 + Math.random() * 0.75,
    turn: Math.random() * 8 + 5,
    color: palette[(i >> 1) % palette.length],
    size: 4 + Math.random() * 6,
  }))
}
export function drawCelebration(left) {
  if (!left) {
    canvas.hidden = true
    return
  }
  canvas.hidden = false
  const w = innerWidth,
    h = innerHeight,
    s = Math.min(devicePixelRatio, 2)
  if (canvas.width !== Math.round(w * s) || canvas.height !== Math.round(h * s)) {
    canvas.width = Math.round(w * s)
    canvas.height = Math.round(h * s)
  }
  ctx.setTransform(s, 0, 0, s, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const t = victorySeconds - left
  ctx.globalAlpha = Math.min(1, left * 3.8)
  if (!gentle.matches)
    for (const p of pieces) {
      const age = t - p.delay
      if (age < 0) continue
      const x = w * age * p.speed,
        y = h * (p.y - age * p.lift + age * age * 1.05)
      if (y > h + 15) continue
      ctx.save()
      ctx.translate(p.side === 1 ? x : w - x, y)
      ctx.rotate(p.side * p.turn * age)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.size / 2, -2, p.size, 5 * Math.cos(age * p.turn * 1.45))
      ctx.restore()
    }
  ctx.save()
  ctx.translate(w * 0.5, Math.max(76, Math.min(44, w * 0.03) + (w <= 650 ? 40 : 54) + 32, h * 0.18))
  ctx.scale(Math.min(1, w / 520), Math.min(1, w / 520))
  ctx.fillStyle = '#0c2039ed'
  ctx.beginPath()
  ctx.roundRect(-98, -21, 196, 42, 12)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#61ffda'
  ctx.font = 'italic 800 24px "Barlow Condensed",sans-serif'
  ctx.fillText('FINISH', 0, 8)
  ctx.fillStyle = 'white'
  for (const sign of [-1, 1])
    for (let x = 0; x < 3; x++)
      for (let y = 0; y < 4; y++) {
        if ((x + y) % 2 === 0) ctx.fillRect(sign * 71 + x * 8 - 12, y * 8 - 16, 8, 8)
      }
  ctx.restore()
}
