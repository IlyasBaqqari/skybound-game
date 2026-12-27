import { best, canEnter, completed, courseInfo, mastered, names } from '../levels/campaign.js'
import { nextLevel, setBefore, setName, setOpen, sets } from '../levels/campaign.js'
import { formatTime } from './hud.js'
import footwork from '../../assets/levels/footwork.webp'
import flight from '../../assets/levels/flight.webp'
import jump from '../../assets/levels/jump.webp'
import dash from '../../assets/levels/dash.webp'
import run from '../../assets/levels/run.webp'
import trials from '../../assets/levels/trials.webp'

// What each set looks like on the board, in the order of `sets`. Studio's menu uses the same views.
export const cards = [
  {
    view: footwork,
    tilt: -1.6,
    about: 'Jumps, edges, wall runs and Flow. Everything else builds on these.',
  },
  {
    view: flight,
    tilt: 1.1,
    about: 'Glide, dive and thread the hoops with the paraglider and wingsuit.',
  },
  {
    view: jump,
    tilt: -0.7,
    about: 'Charge up, let go and clear gaps no ordinary jump could reach.',
  },
  { view: dash, tilt: 1.4, about: 'Line up the landing, then cross the gap in a blink.' },
  { view: run, tilt: -1.2, about: 'Run on water, carve the bends and leap off the ramps.' },
  {
    view: trials,
    tilt: 0.8,
    about: 'One long course for each skill, then one that asks for all of them.',
  },
]
const lockIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>'
const prizeIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3a4 4 0 0 1-8 0"/></svg>'

const cleared = (set) => set.ids.filter((id) => best(id)).length
// What opens a set, unless that would give away the name of another one.
const howToOpen = (i) => {
  const before = setBefore(i)
  return setOpen(before)
    ? `Clear every level in ${sets[before].title} to unlock this set.`
    : 'Keep playing to unlock this set.'
}

function levelButton(id, number, enter) {
  const course = courseInfo(id)
  const open = canEnter(id)
  const time = best(id)
  const button = document.createElement('button')
  button.dataset.level = id
  button.disabled = !open
  button.className = time ? 'cleared' : open ? 'next' : ''
  button.innerHTML =
    `<i>${number}</i><span>${course.title}<em>${course.skill}</em></span>` +
    `<small>${time ? formatTime(time) : open ? 'Play' : lockIcon}</small>`
  if (!open) button.setAttribute('aria-label', course.title + ', locked')
  button.onclick = () => enter(id)
  return button
}

// A board with a card pinned up for each set of levels, and the open set beside it. On small
// screens the open set comes up over the board instead.
export function createLevelsBoard(root, enter) {
  root.innerHTML =
    '<div id="board"><svg aria-hidden="true"><path/></svg></div>' +
    '<div id="levelSet" role="region" aria-live="polite"></div>'
  const board = root.querySelector('#board')
  const string = board.querySelector('path')
  const panel = root.querySelector('#levelSet')

  const pins = sets.map((set, i) => {
    const pin = document.createElement('button')
    pin.className = 'pinned'
    pin.style.setProperty('--ink', set.color)
    pin.style.setProperty('--tilt', cards[i].tilt + 'deg')
    pin.onclick = () => {
      open(i)
      root.classList.add('choosing')
      panel.querySelector('#closeSet').focus({ preventScroll: true })
    }
    board.append(pin)
    return pin
  })

  function close() {
    root.classList.remove('choosing')
  }
  // The dimmed board behind the open set.
  root.onclick = (event) => {
    if (event.target === root) close()
  }

  function open(i) {
    const set = sets[i],
      locked = !setOpen(i)
    pins.forEach((pin, n) => pin.setAttribute('aria-pressed', String(n === i)))
    panel.style.setProperty('--ink', set.color)
    panel.setAttribute('aria-label', setName(i))
    panel.classList.toggle('shut', locked)
    panel.innerHTML =
      `<div class="view" style="background-image:url(${cards[i].view})"></div>` +
      `<button id="closeSet" aria-label="Back to the board"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>` +
      `<h2>${setName(i)}</h2><p>${locked ? howToOpen(i) : cards[i].about}</p>` +
      (locked
        ? `<div class="seal">${lockIcon}</div>`
        : `<div class="prize">${prizeIcon}<span>${mastered(i) ? `${set.reward} outfit earned` : 'Clear them all for a master outfit'}</span></div>` +
          '<div class="levels"></div>')
    panel.querySelector('.levels')?.append(...set.ids.map((id, n) => levelButton(id, n + 1, enter)))
    panel.querySelector('#closeSet').onclick = () => {
      close()
      pins[i].focus({ preventScroll: true })
    }
  }

  // String hangs from pin to pin, behind the cards.
  function hang() {
    const points = pins.map((pin) => [pin.offsetLeft + pin.offsetWidth / 2, pin.offsetTop + 1])
    string.setAttribute(
      'd',
      points
        .map(([x, y], i) => {
          if (!i) return `M${x} ${y}`
          const [fromX, fromY] = points[i - 1]
          return `Q${(x + fromX) / 2} ${(y + fromY) / 2 + 26} ${x} ${y}`
        })
        .join(''),
    )
  }
  new ResizeObserver(hang).observe(board)

  // Redraws the cards, and opens the set the player is on or due to play.
  return function show(mode) {
    const next = nextLevel(mode)
    const due = courseInfo(next)?.set
    sets.forEach((set, i) => {
      const isOpen = setOpen(i)
      pins[i].classList.toggle('shut', !isOpen)
      pins[i].innerHTML =
        `<div class="view" style="background-image:url(${cards[i].view})"></div>` +
        `<h3>${setName(i)}</h3><div class="ticks">` +
        set.ids.map((id) => `<i${best(id) ? ' class="done"' : ''}></i>`).join('') +
        `<em>${isOpen ? cleared(set) + ' / ' + set.ids.length : 'Locked'}</em></div>` +
        (i === due ? '<div class="badge">Next up</div>' : '')
    })
    close()
    open(courseInfo(mode)?.set ?? due ?? 0)
    return `${Math.floor((100 * completed()) / names.length)}% cleared`
  }
}
