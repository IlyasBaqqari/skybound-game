import '../../styles/gear.css'
import { mechanics } from '../core/mechanics.js'
import { items } from '../player/equipment.js'
import { powerIcon, sliceSlotCost, types } from '../player/abilities.js'

export const marks = {
  wingsuit:
    '<circle cx="16" cy="6" r="3.3" fill="currentColor"/><path fill="currentColor" d="M2.8 6.3 12 10h8l9.2-3.7 1.2 2.8-6.2 8.8-4.1-.4 2.7 10-3.8 1.1-3-8-3 8-3.8-1.1 2.7-10-4.1.4-6.2-8.8z"/>',
  glider:
    '<path fill="currentColor" d="M2 14C2 6 9 2 16 2s14 4 14 12q-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m4 15 11 10m-5-10 6 10 6-10m6 0L17 25"/><rect x="13" y="23" width="6" height="7" rx="2" fill="currentColor"/>',
}
const techniques = {
  jump: 'Hold on solid ground. 15 m at stage I, 30 m at stage II.',
  dash: 'Hold to aim, on the ground or in the air. 14 m, then 27 m.',
  surf: 'Tap to run at full speed over land and water. Walls are fatal.',
}
const $ = (id) => document.getElementById(id)
const make = (tag, className, text = '') => {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = text
  return el
}

// The Gear page of the wardrobe: one equipment slot, and the powers earned so
// far. The wardrobe owns the 3D preview and the button that confirms a choice.
export function createKit({ equipment, abilities, tide, actor, session, suit }) {
  const { player, powerState } = actor
  let chosen = null,
    badge = 'jump'

  // Swaps need the player standing still on stable ground.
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
  // Only what has been found, or what a course lends. Nothing hints at the rest.
  const shown = () =>
    session.mode ? [equipment.current].filter(Boolean) : Object.keys(items).filter(equipment.owns)

  function drawItems(paint, choose) {
    const list = shown()
    $('kitItems').classList.toggle('single', list.length === 1)
    $('kitItems').replaceChildren(
      ...list.map((id) => {
        const el = make('button', ''),
          canvas = make('canvas', '')
        canvas.width = list.length === 1 ? 700 : 340
        canvas.height = 190
        el.dataset.item = id
        el.setAttribute('aria-pressed', String(id === chosen))
        const worn = id === equipment.current
        el.append(canvas, make('b', '', items[id].name))
        if (worn) el.append(make('i', '', session.mode ? 'On loan' : 'Equipped'))
        paint(canvas, id)
        el.onclick = () => choose(id)
        return el
      }),
    )
  }

  function drawGuide() {
    const { flight } = mechanics
    const glider = chosen === 'glider'
    const guide = $('kitGuide')
    if (!chosen) {
      const text = session.mode ? 'This course uses no equipment.' : 'You have no equipment yet.'
      guide.replaceChildren(make('p', '', text))
      return
    }
    const facts = make('div', 'kitFacts')
    for (const [value, label] of [
      [glider ? flight.gliderSpeed : flight.wingsuitSpeed, 'forward'],
      [glider ? flight.gliderSink : flight.wingsuitSink, 'descent'],
    ]) {
      const fact = make('span', '')
      fact.append(make('b', '', value + ' m/s'), ' ' + label)
      facts.append(fact)
    }
    const steps = glider
      ? ['Open it in the air, over 10 m up', 'Close it again near the ground']
      : ['Ready it on the ground, then leave the edge', 'In flight, open the emergency parachute']
    guide.replaceChildren(
      facts,
      ...steps.map((text) => {
        const step = make('div', 'kitStep')
        step.append(make('kbd', '', 'Q'), make('span', '', text))
        return step
      }),
    )
  }

  function drawSlots() {
    const { stack, slots } = abilities
    $('kitSlots').replaceChildren(
      ...Array.from({ length: slots }, (_, i) => {
        const kind = stack[i]
        const el = make('span', kind ? 'filled' : '')
        el.title = kind ? types[kind].name + (i ? '' : ', next to fire') : 'Empty slot'
        if (kind) {
          el.style.setProperty('--tint', types[kind].color)
          el.innerHTML = powerIcon(kind)
        }
        return el
      }),
    )
    $('kitSlotNote').textContent = slots
      ? stack.length
        ? 'Fires left to right'
        : 'Slots empty'
      : ''
  }

  // A power appears once its world's puzzle has been started.
  const met = () => tide.stats.filter(({ count }, world) => !world || count > 0)

  function drawBadges() {
    $('kitBadges').replaceChildren(
      ...met().map(({ kind, power, count, total }) => {
        const earned = tide.has(kind)
        const el = make('button', earned ? 'earned' : '')
        el.style.setProperty('--tint', types[kind].color)
        el.style.setProperty('--part', count / total)
        el.setAttribute('aria-pressed', String(kind === badge))
        const mark = make('span', 'medal')
        mark.innerHTML = powerIcon(kind)
        el.append(mark, make('b', '', power))
        el.onclick = () => {
          badge = kind
          drawBadges()
        }
        return el
      }),
    )
    const { kind, place, count, total } = tide.stats.find((p) => p.kind === badge)
    const { solved, capacity } = abilities
    const slot =
      solved < 1
        ? ''
        : solved < 3
          ? ' Solve every puzzle for another slot.'
          : capacity < 3
            ? ' Collect ' + sliceSlotCost + ' slices for another slot.'
            : ''
    $('kitBadgeNote').textContent = tide.has(kind)
      ? techniques[kind] + slot
      : count + ' of ' + total + ' puzzle pieces found in ' + place + '.'
  }

  return {
    // Models the Colours page can show. The paraglider comes first and is always
    // there. Others join it once they have been found.
    get models() {
      return Object.keys(items).filter((id, i) => !i || equipment.owns(id))
    },
    label: (id) => items[id].name,
    get chosen() {
      return chosen
    },
    get name() {
      return items[chosen]?.name || ''
    },
    // Start from whatever is in use each time the page opens.
    open() {
      chosen = equipment.current || shown()[0] || null
    },
    choose(id) {
      chosen = id
    },
    draw(paint, choose) {
      drawItems(paint, choose)
      drawGuide()
      drawSlots()
      drawBadges()
    },
    // The confirm button: its label, whether it works, and whether it is worn.
    get action() {
      if (!chosen) return null
      if (equipment.current === chosen)
        return { label: session.mode ? 'Lent for this course' : 'Equipped', worn: true }
      if (!steady()) return { label: 'Stand still to swap' }
      return { label: 'Equip ' + items[chosen].name.toLowerCase(), ready: true }
    },
    equip() {
      if (!this.action?.ready) return
      player.prepared = suit.visible = false
      equipment.select(chosen)
    },
  }
}
