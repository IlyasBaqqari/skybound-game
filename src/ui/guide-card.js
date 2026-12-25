import '../../styles/guide-card.css'
import { powerIcon, types } from '../player/abilities.js'

// One card explains each piece of equipment and each power. It opens by itself
// when equipment is found, and again from the question marks on the Gear page.
const guides = {
  glider: {
    name: 'Paraglider',
    tint: '#6efab9',
    line: 'Turn any high place into a long, gentle flight.',
    steps: [
      ['Q', 'Paraglider', 'Open it in the air, over 10 m up'],
      ['W S', 'Stick', 'Push forward for range, pull back to slow down'],
      ['Q', 'Paraglider', 'Pack it away before you land'],
    ],
  },
  wingsuit: {
    name: 'Wingsuit',
    tint: '#ffae70',
    line: 'Leap from a ledge and carve through the air.',
    steps: [
      ['Q', 'Wingsuit', 'Ready it on the ground, then leave the edge'],
      ['A D', 'Stick', 'Bank left and right'],
      ['Q', 'Parachute', 'Open the parachute to drop in softly'],
    ],
  },
  jump: {
    line: 'Launch straight up.',
    steps: [
      ['Shift', 'Power', 'Hold on solid ground, then let go at stage I or II'],
      ['Space', 'Jump', 'Cancel and keep the power'],
    ],
  },
  dash: {
    line: 'Cross a gap in a blink.',
    steps: [
      ['Shift', 'Power', 'Hold to aim, on the ground or in the air'],
      ['Shift', 'Power', 'Let go once the ghost turns purple. Brighter goes further'],
      ['Space', 'Jump', 'Cancel and keep the power'],
    ],
  },
  surf: {
    line: 'Run flat out over land and water.',
    steps: [
      ['Shift', 'Power', 'Tap to start running'],
      ['Space', 'Jump', 'Jump anything in the way. Hitting a wall ends the run'],
    ],
  },
}
const revealTime = 3.1

export function createGuideCard(getShowcase) {
  const dialog = document.createElement('dialog')
  dialog.id = 'guideCard'
  dialog.setAttribute('aria-labelledby', 'guideName')
  dialog.innerHTML =
    '<div class="guideArt"><i></i><canvas width="760" height="560"></canvas><span></span></div>' +
    '<div class="guideTitle"><small></small><h2 id="guideName"></h2><p></p></div>' +
    '<div class="guideHow"><div><ul></ul><p class="guideNote"></p><button>Got it</button></div></div>'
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
      dialog.classList.toggle('opened', time > 0.8)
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
    open(id, { look, found = false, note = '', done = null }) {
      const { name = types[id]?.name, tint = types[id]?.color, line, steps } = guides[id]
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
      find('.guideArt span').innerHTML = power ? powerIcon(id) : ''
      find('ul').replaceChildren(
        ...steps.map(([key, touch, text]) => {
          const row = document.createElement('li')
          const label = document.createElement('kbd')
          label.textContent = coarse ? touch : key
          row.append(label, text)
          return row
        }),
      )
      find('.guideNote').textContent = note
      revealing = found && !still
      dialog.classList.toggle('revealing', revealing)
      dialog.showModal()
      dialog.scrollTop = 0
      if (!power) play(id, look, revealing ? 0 : 4)
      if (!revealing) explain()
    },
    get active() {
      return dialog.open
    },
  }
}
