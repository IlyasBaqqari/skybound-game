import { mechanics } from '../core/mechanics.js'
import { powerIcon, types } from '../player/powers.js'

const $ = (id) => document.getElementById(id)

// `role` says what the power is doing there, such as being next to go.
export function drawSlot(slot, power, role = '') {
  const key = power || 'empty',
    label = power ? (role && role + ', ') + types[power].name : 'Empty slot'
  if (slot.dataset.power === key && slot.getAttribute('aria-label') === label) return
  slot.dataset.power = key
  slot.style.setProperty('--tint', types[power]?.color || '#849cb6')
  slot.setAttribute('role', 'img')
  slot.setAttribute('aria-label', label)
  slot.innerHTML = power ? powerIcon(power) : ''
}

// What a charge, a banked jump or a run shows in the case around a power.
export function fillCase(el, { color, live = color, stage = '', stageOne = 0.5, label, fill }) {
  el.style.setProperty('--ability', color)
  el.style.setProperty('--live', live)
  el.style.setProperty('--stage-one', stageOne * 100 + '%')
  el.dataset.stage = stage
  // The last reading stays while the case closes over it.
  if (label) el.querySelector('.reading').textContent = label
  el.querySelector('.charge').firstChild.style.transform = `translateX(${(fill - 1) * 100}%)`
}

// How a borrowed power's case pulses, as shares of its time. Each stretch fits a whole number of
// pulses, so it starts lit and every change of pace comes at the top of one.
const pulses = [
  { share: 0.4, beats: 2 },
  { share: 0.2, beats: 2 },
  { share: 0.4, beats: 8 },
]
function pulse(left) {
  let gone = 1 - left / mechanics.pickups.borrowTime,
    beat = 0
  for (const { share, beats } of pulses) {
    beat += beats * Math.min(1, Math.max(0, gone / share))
    gone -= share
  }
  return 0.5 + 0.5 * Math.cos(beat * Math.PI * 2)
}

// A power held for a few seconds has a case of its own, lit in its colour and pulsing as the
// time runs out. Charging it stops the pulse and fills the case instead.
// Losing it unused zips the case shut.
export function drawBorrowed(borrowed, charge, closing) {
  const el = $('borrowed')
  el.hidden = !borrowed && !closing
  el.classList.toggle('lost', closing)
  el.style.setProperty('--close', mechanics.pickups.borrowClose + 's')
  if (!borrowed) return
  const { kind, left } = borrowed
  drawSlot(el.querySelector('.stack').firstElementChild, kind, 'Next power')
  el.classList.toggle('charging', !!charge)
  el.style.setProperty('--pulse', pulse(left).toFixed(3))
  fillCase(el, { color: types[kind].color, ...(charge ?? { fill: 1 }) })
}
