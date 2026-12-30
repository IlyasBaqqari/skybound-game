import { mechanics } from '../core/mechanics.js'
import { powerIcon, types } from '../player/powers.js'

const $ = (id) => document.getElementById(id)

// Whether any slot is about to lose the power it shows.
export const leaving = (slots, held) =>
  [...slots].some(({ dataset }, i) => {
    const power = dataset.power ?? 'empty'
    return power !== 'empty' && power !== held[i]?.kind
  })

// `role` says what the power is doing there, such as being next to go. When a slot changes hands,
// the old orb shrinks away and the new one grows in. The `change` can make the new one 'wait' for
// others to leave first, or 'cut' straight to it.
export function drawSlot(slot, power, role = '', change = '') {
  const key = power || 'empty',
    label = power ? (role && role + ', ') + types[power].name : 'Empty slot'
  if (slot.getAttribute('aria-label') !== label) {
    slot.setAttribute('role', 'img')
    slot.setAttribute('aria-label', label)
  }
  if (slot.dataset.power === key) return
  slot.dataset.power = key
  const tint = types[power]?.color || '#849cb6'
  slot.style.setProperty('--tint', tint)
  const old = slot.querySelector('.orb:not(.going)')
  slot.replaceChildren()
  if (old && change !== 'cut') {
    old.className = 'orb going'
    old.onanimationend = () => old.remove()
    slot.append(old)
  }
  if (!power) return
  const orb = document.createElement('span')
  orb.className = change === 'cut' ? 'orb' : `orb coming ${change}`.trim()
  orb.style.setProperty('--tint', tint)
  orb.innerHTML = powerIcon(power)
  orb.onanimationend = () => orb.classList.remove('coming', 'wait')
  slot.append(orb)
}

// What a charge, a banked jump, a run or a borrowed power shows in the case around the slots.
export function fillCase({ color, live = color, stage = '', stageOne = 0.5, label, fill }) {
  const el = $('ready')
  el.style.setProperty('--ability', color)
  el.style.setProperty('--live', live)
  el.style.setProperty('--stage-one', stageOne * 100 + '%')
  el.dataset.stage = stage
  // The last reading stays while the case closes over it.
  if (label) $('chargeStage').textContent = label
  $('charge').firstChild.style.transform = `translateX(${(fill - 1) * 100}%)`
}

// How the case pulses for a borrowed power, as shares of its time. Each stretch fits a whole number of
// pulses, so it starts lit and every change of pace comes at the top of one.
const pulses = [
  { share: 0.4, beats: 2 },
  { share: 0.2, beats: 2 },
  { share: 0.4, beats: 8 },
]
// How many pulses it has had so far.
export function beats(left) {
  let gone = 1 - left / mechanics.pickups.borrowTime,
    beat = 0
  for (const { share, beats: count } of pulses) {
    beat += count * Math.min(1, Math.max(0, gone / share))
    gone -= share
  }
  return beat
}
export const pulse = (left) => 0.5 + 0.5 * Math.cos(beats(left) * Math.PI * 2)
