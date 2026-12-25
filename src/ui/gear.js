import '../../styles/gear.css'
import { items } from '../player/equipment.js'
import { powerIcon, sliceSlotCost, types } from '../player/abilities.js'

export const marks = {
  wingsuit:
    '<circle cx="16" cy="6" r="3.3" fill="currentColor"/><path fill="currentColor" d="M2.8 6.3 12 10h8l9.2-3.7 1.2 2.8-6.2 8.8-4.1-.4 2.7 10-3.8 1.1-3-8-3 8-3.8-1.1 2.7-10-4.1.4-6.2-8.8z"/>',
  glider:
    '<path fill="currentColor" d="M2 14C2 6 9 2 16 2s14 4 14 12q-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m4 15 11 10m-5-10 6 10 6-10m6 0L17 25"/><rect x="13" y="23" width="6" height="7" rx="2" fill="currentColor"/>',
}
// One short line under each item on the left of the menu.
const lines = {
  glider: 'Glides far, lands softly',
  wingsuit: 'Fast and nimble, with a parachute',
}
const puzzle =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4 8h4.2c-.9-2.6.2-4.6 2.3-4.6s3.200 2 2.300 4.600H17v4.200c2.600-.9 4.600.2 4.600 2.300s-2 3.200-4.600 2.300V21h-4.400c.8-2.500-.2-4.200-2.100-4.200S7.600 18.500 8.400 21H4z"/></svg>'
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
  let chosen = null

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

  // A small question mark that opens an item's guide card.
  function helpButton(id, name, help) {
    const el = make('button', 'kitHelpMark', '?')
    el.setAttribute('aria-label', 'How ' + name + ' works')
    el.onclick = () => help(id, note(id))
    return el
  }
  // Tell players who own a power how to carry more of them.
  function note(id) {
    if (!types[id]) return ''
    const { solved, capacity } = abilities
    return solved < 3
      ? 'Solve every puzzle for another power slot.'
      : capacity < 3
        ? 'Collect ' + sliceSlotCost + ' slices for another power slot.'
        : ''
  }

  function drawItems(paint, choose, help) {
    $('kitItems').replaceChildren(
      ...shown().map((id) => {
        const { name } = items[id]
        const card = make('div', 'kitCard'),
          el = make('button', 'kitPick'),
          canvas = make('canvas', '')
        canvas.width = canvas.height = 260
        el.dataset.item = id
        el.setAttribute('aria-pressed', String(id === chosen))
        el.append(canvas, make('b', '', name))
        if (id === equipment.current)
          el.append(make('i', '', session.mode ? 'On loan' : 'Equipped'))
        paint(canvas, id)
        el.onclick = () => choose(id)
        card.append(el, helpButton(id, name, help))
        return card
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

  // A power appears once its puzzle is started. Until it is solved, only the
  // colour and the filling rim hint at what it is.
  const met = () => tide.stats.filter(({ kind, count }) => count > 0 || tide.has(kind))

  function drawBadges(help) {
    $('kitBadges').replaceChildren(
      ...met().map(({ kind, power, count, total }) => {
        const earned = tide.has(kind)
        const el = make('div', 'kitCard kitBadge' + (earned ? ' earned' : ''))
        el.dataset.power = kind
        el.style.setProperty('--tint', types[kind].color)
        el.style.setProperty('--part', count / total)
        const mark = make('span', 'medal')
        mark.innerHTML = earned ? powerIcon(kind) : puzzle
        el.append(mark)
        if (earned) el.append(make('b', '', power), helpButton(kind, power, help))
        else {
          el.setAttribute('role', 'img')
          el.setAttribute('aria-label', 'Puzzle, ' + count + ' of ' + total + ' pieces found')
        }
        return el
      }),
    )
  }

  return {
    // Equipment a wrap can be previewed on: whatever has been found.
    get models() {
      return Object.keys(items).filter(equipment.owns)
    },
    label: (id) => items[id].name,
    get chosen() {
      return chosen
    },
    get name() {
      return items[chosen]?.name || ''
    },
    get line() {
      return lines[chosen] || ''
    },
    // Start from whatever is in use each time the page opens.
    open() {
      chosen = equipment.current || shown()[0] || null
    },
    choose(id) {
      chosen = id
    },
    draw(paint, choose, help) {
      const gear = shown().length > 0,
        powers = met().length > 0 || abilities.slots > 0
      $('kitPowers').hidden = !powers
      $('kitGear').hidden = !gear
      $('kitEmpty').hidden = gear || powers
      drawSlots()
      drawBadges(help)
      drawItems(paint, choose, help)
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
