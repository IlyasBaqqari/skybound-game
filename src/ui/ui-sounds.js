import { play } from '../effects/sound.js'

// Buttons with a sound of their own are left out: the ones used while playing, the one that
// opens the menu, and anything inside `data-quiet`.
const SILENT = '#jump,#activate,#useGear,#flowCharge,#pause,[data-quiet] *'
// The first match decides the sound.
const SOUNDS = [
  ['[data-locked]', 'denied'],
  ['#resume,#puzzleDone', 'resume'],
  ['#back,#stay,#cancelReset,[aria-label^=Close],[aria-label^=Back]', 'back'],
  ['#levels,#progress,#settings', 'open'],
  ['#kitTabs button', 'tab'],
  // Gear plays its own when it's swapped, as a number key can swap it too.
  ['#looks .kitPick,#patterns .kitPick', 'outfit'],
]

// Clicks for every menu, from one place, so new buttons are covered too.
export function createUiSounds() {
  // Heard on the way down, before a button can be redrawn by its own click.
  document.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest?.('button')
      if (!button || button.disabled || button.matches(SILENT)) return
      // A switch hasn't moved yet.
      if (button.matches('.switch'))
        play(button.getAttribute('aria-pressed') === 'true' ? 'off' : 'on')
      else play(SOUNDS.find(([selector]) => button.matches(selector))?.[1] ?? 'click')
    },
    true,
  )
  // Each step of a slider clicks at the volume it has just been set to.
  document.addEventListener('input', (event) => {
    if (event.target.matches('.slider input')) play('click')
  })
  // Escape closes any window.
  document.addEventListener('cancel', () => play('back'), true)
}
