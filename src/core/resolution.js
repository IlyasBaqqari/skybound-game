import { quality } from './quality.js'

const sample = 90,
  slow = 20

// Keeps play smooth on modest graphics cards. When a run of frames is slow the
// picture is drawn a little smaller. A step that buys nothing is undone, since
// the display or processor is then the limit and sharpness costs nothing.
export function createResolution(renderer) {
  const full = () => Math.min(devicePixelRatio, quality.sharpness)
  let scale = 1,
    last = 0,
    total = 0,
    frames = 0,
    trial = 0,
    settled = false

  const apply = () => renderer.setPixelRatio(full() * scale)

  function watch(now) {
    if (settled) return
    const dt = now - last
    last = now
    // Loading, hidden tabs and hitches say nothing about steady speed.
    if (dt > 250) {
      total = frames = 0
      return
    }
    total += dt
    if (++frames < sample) return
    const average = total / frames
    total = frames = 0
    if (trial && average > trial * 0.93) {
      scale /= 0.8
      settled = true
      apply()
      return
    }
    trial = 0
    if (average > slow && scale > 0.6) {
      trial = average
      scale *= 0.8
      apply()
    }
  }
  return { apply, watch }
}
