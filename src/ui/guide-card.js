import '../../styles/guide-card.css'
import { powerIcon, types } from '../player/abilities.js'
import { badge } from './badge.js'
import { levelIcon } from './gear.js'
import { play as sound } from '../effects/sound.js'

// One card explains each piece of equipment and each power. It opens by itself
// when equipment is found, and again from the question marks on the Gear page.
const guides = {
  glider: {
    name: 'Paraglider',
    tint: '#89dfc0',
    line: 'Turn any high place into a long, gentle flight.',
    steps: [
      ['Q', 'Paraglider', 'Open it in the air, over 10 m up'],
      ['W S', 'Stick', 'Push forward for range, pull back to slow down'],
      ['Q', 'Paraglider', 'Pack it away before you land'],
    ],
  },
  wingsuit: {
    name: 'Wingsuit',
    tint: '#f29e77',
    line: 'Leap from a ledge and carve through the air.',
    steps: [
      ['Q', 'Wingsuit', 'Ready it on the ground, then leave the edge'],
      ['W A S D', 'Stick', 'Bank, dive for speed or pull back to stay up'],
      ['Q', 'Parachute', 'Open the parachute to drop in softly'],
    ],
  },
  jump: {
    line: 'Launch straight up.',
    levels: [
      [
        ['Shift', 'Power', 'Hold on solid ground until stage I, then let go'],
        ['Space', 'Jump', 'Cancel and keep the power'],
      ],
      [['Shift', 'Power', 'Keep holding to stage II to go twice as high']],
      [
        ['×2', '×2', 'Carry two Super Jumps at once'],
        ['W A S D', 'Stick', 'Move at full charge to bank it, then launch within 5 seconds'],
        ['Shift', 'Power', 'Charge your second jump in mid-air during the first'],
      ],
    ],
  },
  dash: {
    line: 'Cross a gap in a blink.',
    levels: [
      [
        ['Shift', 'Power', 'Hold to aim, on the ground or in the air'],
        ['Shift', 'Power', 'Let go once the ghost turns purple'],
        ['Space', 'Jump', 'Cancel and keep the power'],
      ],
      [['Shift', 'Power', 'Hold until the ghost glows brighter to go further']],
      [
        ['×2', '×2', 'Carry two Super Dashes at once'],
        ['Drag', 'Swipe', 'Look up or down to dash that way, up to 45°'],
      ],
    ],
  },
  surf: {
    line: 'Run flat out over land and water.',
    levels: [
      [
        ['Shift', 'Power', 'Tap to start running'],
        ['Space', 'Jump', 'Jump anything in the way. Hitting a wall ends the run'],
      ],
      [['W', 'Stick', 'Climb steep hills without burning through the run']],
      [
        ['×2', '×2', 'Carry two Super Runs at once'],
        ['Space', 'Jump', 'Leap far out from a steep hillside'],
      ],
    ],
  },
}
const revealTime = 3.1,
  opensAt = 0.8

export function createGuideCard(getShowcase, badges) {
  const dialog = document.createElement('dialog')
  dialog.id = 'guideCard'
  dialog.setAttribute('aria-labelledby', 'guideName')
  dialog.innerHTML =
    '<div class="guideArt"><i></i><canvas width="760" height="560"></canvas><span class="medal"></span></div>' +
    '<div class="guideTitle"><div><small></small><h2 id="guideName"></h2><p></p></div></div>' +
    '<div class="guideHow"><div><ul></ul><button>Got it</button></div></div>'
  document.body.append(dialog)
  const find = (selector) => dialog.querySelector(selector)
  const canvas = find('canvas')
  let request = 0,
    revealing = false,
    after = null

  function explain() {
    revealing = false
    dialog.classList.remove('revealing')
    find('button').focus({ preventScroll: true })
  }
  function play(id, look, start) {
    const began = performance.now() - start * 1000
    const step = (now) => {
      if (!dialog.open) return
      const time = (now - began) / 1000
      getShowcase().unveil(canvas, id, time, look)
      dialog.classList.toggle('opened', time > opensAt)
      if (revealing && time > revealTime) explain()
      request = requestAnimationFrame(step)
    }
    step(performance.now())
  }

  dialog.onclick = () => revealing && dialog.classList.contains('opened') && explain()
  find('button').onclick = (event) => {
    event.stopPropagation()
    dialog.close()
  }
  // Escape finishes the reveal first, so the instructions are never missed.
  dialog.oncancel = (event) => {
    if (!revealing) return
    event.preventDefault()
    explain()
  }
  dialog.onclose = () => {
    cancelAnimationFrame(request)
    revealing = false
    const done = after
    after = null
    done?.()
  }

  return {
    // `found` plays the crate opening before the instructions.
    open(id, { look, found = false, done = null }) {
      const { name = types[id]?.name, tint = types[id]?.color, line, levels } = guides[id]
      const coarse = matchMedia('(pointer:coarse)').matches
      const power = !!types[id]
      const still = matchMedia('(prefers-reduced-motion:reduce)').matches
      after = done
      dialog.style.setProperty('--tint', tint)
      dialog.classList.toggle('power', power)
      dialog.classList.remove('opened')
      find('small').textContent = found ? 'New gear' : power ? 'Power' : 'Gear'
      find('h2').textContent = name
      find('.guideTitle p').textContent = line
      find('.medal').innerHTML = power ? badge(powerIcon(id)) : ''
      const describe = ([key, touch, text]) => {
        const row = document.createElement('li')
        const label = document.createElement('kbd')
        label.textContent = coarse ? touch : key
        row.append(label, text)
        return row
      }
      // A power lists what each badge level it has reached can do.
      const reached = power ? levels.slice(0, badges.level(id)) : []
      find('ul').replaceChildren(
        ...(power
          ? reached.flatMap((steps, i) => {
              const head = document.createElement('li')
              head.className = 'guideLevel'
              head.innerHTML = levelIcon(i + 1) + 'Level ' + 'I'.repeat(i + 1)
              return [head, ...steps.map(describe)]
            })
          : guides[id].steps.map(describe)),
      )
      revealing = found && !still
      dialog.classList.toggle('revealing', revealing)
      dialog.showModal()
      dialog.scrollTop = 0
      // The latch rattles for a moment before the lid goes.
      if (found) sound('gear_found', { delay: revealing ? opensAt - 0.3 : 0 })
      if (!power) play(id, look, revealing ? 0 : 4)
      if (!revealing) explain()
    },
    get active() {
      return dialog.open
    },
  }
}
