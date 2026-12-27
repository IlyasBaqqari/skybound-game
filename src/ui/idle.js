import { mechanics } from '../core/mechanics.js'

const inputs = ['pointerdown', 'pointermove', 'keydown', 'wheel']

// Fades the HUD away while nobody is playing, and back in at the first input.
export function createIdle(player) {
  let last = performance.now()
  const wake = () => {
    last = performance.now()
    document.body.classList.remove('idle')
  }
  for (const type of inputs) addEventListener(type, wake, { capture: true, passive: true })

  return function update(moving) {
    if (moving || player.flight || player.swimming || player.crash) wake()
    else if (performance.now() - last > mechanics.hud.hideAfter * 1000)
      document.body.classList.add('idle')
  }
}
