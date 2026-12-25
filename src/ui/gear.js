import '../../styles/gear.css'
import { items } from '../player/equipment.js'
import { powerIcon, sliceSlotCost, types } from '../player/abilities.js'

export const marks = {
  wingsuit:
    '<circle cx="16" cy="6" r="3.3" fill="currentColor"/><path fill="currentColor" d="M2.8 6.3 12 10h8l9.2-3.7 1.2 2.8-6.2 8.8-4.1-.4 2.7 10-3.8 1.1-3-8-3 8-3.8-1.1 2.7-10-4.1.4-6.2-8.8z"/>',
  glider:
    '<path fill="currentColor" d="M2 14C2 6 9 2 16 2s14 4 14 12q-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m4 15 11 10m-5-10 6 10 6-10m6 0L17 25"/><rect x="13" y="23" width="6" height="7" rx="2" fill="currentColor"/>',
}
const icon = (id) =>
  '<svg viewBox="0 0 32 32" aria-hidden="true">' +
  (marks[id] || '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor"/>') +
  '</svg>'
const techniques = {
  jump: 'Hold on solid ground. 15 m at the first mark, 30 m at the second.',
  dash: 'Hold to aim, on the ground or in the air. 14 m, then 27 m.',
  surf: 'Tap for a full-speed run across land and water. Walls are fatal.',
}

// Equipment, badges and the power queue. Swaps need the player standing still.
export function createGearScreen({
  $,
  equipment,
  abilities,
  tide,
  actor,
  session,
  transition,
  portal,
  resetInput,
  resume,
  suit,
}) {
  const { player, powerState } = actor
  const dialog = $('gearScreen')

  function steady() {
    const floor = player.ground
    return (
      !!floor &&
      !['ramp', 'tree', 'pad', 'surf'].includes(floor.kind) &&
      !player.flight &&
      !player.climb &&
      !powerState.surfTime &&
      Math.hypot(player.vx, player.vz) < 0.6
    )
  }

  function card(id, label, note, chosen, open) {
    const button = document.createElement('button')
    button.innerHTML = (id === 'locked' ? '<b>?</b>' : icon(id)) + '<strong></strong><span></span>'
    button.querySelector('strong').textContent = label
    button.querySelector('span').textContent = note
    button.setAttribute('aria-pressed', String(chosen))
    button.disabled = !open
    $('gearItems').append(button)
    return button
  }

  function drawItems() {
    $('gearItems').replaceChildren()
    const free = !session.mode && steady()
    $('gearNote').textContent = session.mode
      ? 'Courses lend what they need'
      : free
        ? 'Choose one'
        : 'Stand still on solid ground to swap'
    if (session.mode) {
      const id = equipment.current
      if (id) card(id, items[id].name, items[id].use, true, false)
      else card('none', 'Nothing', 'This course uses no equipment.', true, false)
      return
    }
    const choose = (id) => {
      if (!steady()) return
      if (id !== equipment.selected) {
        player.prepared = false
        suit.visible = false
      }
      equipment.select(id)
      drawItems()
    }
    for (const [id, { name, use, find }] of Object.entries(items)) {
      const owned = equipment.owns(id)
      const button = card(
        owned ? id : 'locked',
        owned ? name : 'Undiscovered',
        owned ? use : find,
        equipment.selected === id,
        owned && free,
      )
      button.onclick = () => choose(id)
    }
    card('none', 'Nothing', 'Keep the slot empty.', !equipment.selected, free).onclick = () =>
      choose(null)
  }

  function drawBadges() {
    $('gearBadges').replaceChildren(
      ...tide.stats.map(({ kind, power, place, count, total }, world) => {
        const earned = tide.has(kind),
          known = world === 0 || tide.has(kind) || count > 0
        const el = document.createElement('div')
        el.className = earned ? 'earned' : ''
        el.style.setProperty('--tint', types[kind].color)
        el.innerHTML = powerIcon(kind) + '<strong></strong><span></span>'
        el.querySelector('strong').textContent = known ? power : 'Undiscovered'
        el.querySelector('span').textContent = earned
          ? techniques[kind]
          : known
            ? count + ' / ' + total + ' puzzle pieces in ' + place
            : 'Found in a later world'
        return el
      }),
    )
  }

  function drawQueue() {
    const { stack, slots, solved } = abilities
    $('gearQueue').replaceChildren(
      ...Array.from({ length: slots }, (_, i) => {
        const el = document.createElement('div')
        const kind = stack[i]
        el.className = kind ? 'filled' : ''
        if (kind) el.style.setProperty('--tint', types[kind].color)
        el.innerHTML = kind ? powerIcon(kind) : ''
        el.append(kind ? types[kind].name + (i ? '' : ' · Next') : 'Empty')
        return el
      }),
    )
    if (session.mode) return
    const next =
      solved < 1
        ? 'Solve a puzzle to open your first slot.'
        : solved < 3
          ? 'Solve all three puzzles for another slot.'
          : slots < 3
            ? 'Collect ' + sliceSlotCost + ' slices for another slot.'
            : ''
    const note = document.createElement('p')
    note.textContent = next
    if (next) $('gearQueue').append(note)
  }

  function openGear() {
    if ($('gearButton').hidden || session.paused || transition.wipe || player.crash || portal.busy)
      return
    session.paused = true
    resetInput()
    drawItems()
    drawBadges()
    drawQueue()
    dialog.showModal()
  }
  dialog.onclose = () => {
    $('gearButton').blur()
    resume()
  }
  $('closeGear').onclick = () => dialog.close()
  $('gearButton').onclick = openGear
  return { openGear }
}
