import { play } from '../effects/sound.js'

// Buttons with a sound of their own are left out: the ones used while playing, the one that
// opens the menu, and anything marked `data-quiet` or inside it.
const SILENT = '#jump,#activate,#useGear,#flowCharge,#pause,[data-quiet],[data-quiet] *'
const SWITCH = '.switch,#landBottom'
// The first match decides the sound. Studio's own are in the second half.
const SOUNDS = [
  ['[data-locked]', 'denied'],
  ['#resume,#puzzleDone', 'resume'],
  ['#back,#stay,#cancelReset,[aria-label^=Close],[aria-label^=Back]', 'back'],
  ['#levels,#progress,#settings', 'open'],
  ['#kitTabs button', 'tab'],
  // Gear plays its own when it's swapped, as a number key can swap it too.
  ['#looks .kitPick,#patterns .kitPick', 'outfit'],

  ['.back,[id$=Cancel],#cancelNew,#closeBrowser,#publishedClose,#undo', 'back'],
  ['#delete,#deleteConfirm,#remove', 'off'],
  ['#browse,#mainMenu,#fullMenu,#fileMenu,#newWorld,#newLevel,#helpOpen,#expandMap', 'open'],
  ['#rail button,.places button,.segmented button', 'tab'],
  ['#play,#spawn,#restart', 'resume'],
]

// Clicks for every menu, from one place, so new buttons are covered too. Studio's page is sealed off
// from the rest, so it passes its own `root`.
export function createUiSounds(root = document) {
  // Heard on the way down, before a button can be redrawn by its own click.
  root.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest?.('button')
      if (!button || button.disabled || button.matches(SILENT)) return
      // A switch hasn't moved yet.
      if (button.matches(SWITCH))
        play(button.getAttribute('aria-pressed') === 'true' ? 'off' : 'on')
      else play(SOUNDS.find(([selector]) => button.matches(selector))?.[1] ?? 'click')
    },
    true,
  )
  root.addEventListener('input', ({ target }) => {
    if (target.matches(SILENT)) return
    if (target.type === 'checkbox') play(target.checked ? 'on' : 'off')
    // Each step of a volume slider clicks at the volume it has just been set to.
    else if (target.matches('.slider input,select')) play('click')
  })
  // Escape closes any window.
  root.addEventListener('cancel', () => play('back'), true)
}
