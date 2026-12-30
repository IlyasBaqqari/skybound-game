import { mechanics } from '../core/mechanics.js'
import { powerIcon, types } from '../player/powers.js'

const $ = (id) => document.getElementById(id)

export function drawSlot(slot, power, next) {
  const key = power || 'empty'
  if (slot.dataset.power === key) return
  slot.dataset.power = key
  slot.style.setProperty('--tint', types[power]?.color || '#849cb6')
  slot.setAttribute('role', 'img')
  slot.setAttribute(
    'aria-label',
    power ? (next ? 'Next power, ' : '') + types[power].name : 'Empty slot',
  )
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

// How fast a borrowed power's case pulses: this many times a second, until so many are left.
const pulses = [
  { until: 3, rate: 1 },
  { until: 2, rate: 2 },
  { until: 0, rate: 4 },
]
// It starts lit, and every change of pace comes at the top of a pulse.
function pulse(left) {
  let from = mechanics.pickups.borrowTime,
    beats = 0
  for (const { until, rate } of pulses) {
    beats += rate * Math.max(0, from - Math.max(until, left))
    from = Math.min(from, until)
  }
  return 0.5 + 0.5 * Math.cos(beats * Math.PI * 2)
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
  drawSlot(el.querySelector('.stack').firstElementChild, kind, true)
  el.classList.toggle('charging', !!charge)
  el.style.setProperty('--pulse', pulse(left).toFixed(3))
  fillCase(el, { color: types[kind].color, ...(charge ?? { fill: 1 }) })
}
