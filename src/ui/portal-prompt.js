import { play, stepUp } from '../effects/sound.js'

// The count that bounces in at the top of the screen as a portal charges.
const beats = [
  ['3', 'Get ready'],
  ['2', 'Hold tight'],
  ['1', 'Here we go'],
]
export const beatCount = beats.length

export function portalPrompt(hint, seconds) {
  hint.innerHTML =
    '<div><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="1"/></svg><b></b></div><span></span>'
  hint.style.setProperty('--wait', seconds + 's')
  const count = hint.querySelector('b'),
    line = hint.querySelector('span'),
    calm = matchMedia('(prefers-reduced-motion:reduce)')
  let shown = -1
  return {
    show(charge) {
      const beat = Math.min(beatCount - 1, Math.floor(charge * beatCount))
      hint.hidden = false
      hint.classList.remove('away')
      if (beat === shown) return
      shown = beat
      play('portal_beat', { rate: stepUp(beat) })
      count.textContent = beats[beat][0]
      line.textContent = beats[beat][1]
      if (calm.matches) return
      const lean = beat % 2 ? 9 : -9
      count.animate(
        [
          { transform: `scale(.3) rotate(${-2 * lean}deg)`, opacity: 0 },
          { transform: `scale(1.28,1.16) rotate(${lean}deg)`, opacity: 1, offset: 0.4 },
          { transform: `scale(.92,1.05) rotate(${-0.4 * lean}deg)`, offset: 0.68 },
          { transform: 'none' },
        ],
        { duration: 430, easing: 'ease-out' },
      )
    },
    // Off it goes with the runner.
    launch() {
      hint.classList.add('away')
    },
    hide() {
      hint.hidden = true
      shown = -1
    },
  }
}
