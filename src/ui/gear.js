import '../../styles/gear.css'
import { items } from '../player/equipment.js'
import { firmFooting } from '../player/collision.js'
import { powerIcon, types } from '../player/abilities.js'
import { badge } from './badge.js'
import { play } from '../effects/sound.js'

export const marks = {
  wingsuit:
    '<circle cx="16" cy="6" r="3.3" fill="currentColor"/><path fill="currentColor" d="M2.8 6.3 12 10h8l9.2-3.7 1.2 2.8-6.2 8.8-4.1-.4 2.7 10-3.8 1.1-3-8-3 8-3.8-1.1 2.7-10-4.1.4-6.2-8.8z"/>',
  glider:
    '<path fill="currentColor" d="M2 14C2 6 9 2 16 2s14 4 14 12q-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0-3.4-3-7 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="m4 15 11 10m-5-10 6 10 6-10m6 0L17 25"/><rect x="13" y="23" width="6" height="7" rx="2" fill="currentColor"/>',
  // The wingsuit's own round parachute, with someone hanging under it.
  parachute:
    '<path fill="currentColor" d="M3.5 13.5C3.5 6 9 1.5 16 1.5S28.5 6 28.5 13.5q-3.1-2.4-6.2 0-3.2-2.4-6.3 0-3.1-2.4-6.3 0-3.1-2.4-6.2 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="m4.3 14.5 8.7 7.5m-3.2-7.5 4 6.5m13.9-6.5L19 22m3.2-7.5-4 6.5"/><circle cx="16" cy="20.2" r="2.3" fill="currentColor"/><path fill="currentColor" d="M12.6 21.2 14.3 23.3h3.4l1.7-2.1 1.1 1-2.1 3 .8 5.3h-2l-1.2-3.7-1.2 3.7h-2l.8-5.3-2.1-3z"/>',
}
// One short line under each item on the left of the menu.
const lines = {
  glider: 'Glides far, lands softly',
  wingsuit: 'Fast and nimble, with a parachute',
}
const puzzle =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4 8h4.2c-.9-2.6.2-4.6 2.3-4.6s3.200 2 2.300 4.600H17v4.200c2.600-.9 4.600.2 4.600 2.300s-2 3.200-4.600 2.300V21h-4.400c.8-2.500-.2-4.200-2.100-4.200S7.600 18.500 8.400 21H4z"/></svg>'
// The level mark beside a badge: one upright for each level, on a small shield.
export function levelIcon(level) {
  const bars = Array.from({ length: level }, (_, i) => {
    const x = 12 + (i - (level - 1) / 2) * 4
    return 'M' + x + ' 7.5v7'
  })
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="shield" d="M3 3h18v11q0 5-9 8-9-3-9-8Z"/><path d="' +
    bars.join('') +
    '"/></svg>'
  )
}
const $ = (id) => document.getElementById(id)
const make = (tag, className, text = '') => {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = text
  return el
}

// The Gear page of the wardrobe: one equipment slot, and the powers earned so
// far. The wardrobe owns the 3D preview.
export function createKit({ equipment, abilities, tide, actor, suit }) {
  const { player, powerState } = actor
  let chosen = null

  // Swaps need the player standing still on stable ground.
  function steady() {
    return (
      firmFooting(player) &&
      !player.flight &&
      !player.climb &&
      !powerState.surfTime &&
      Math.hypot(player.vx, player.vz) < 0.6
    )
  }
  // Only what has been found, or what a level lends. Nothing hints at the rest.
  const shown = () => equipment.available

  // A small question mark that opens an item's guide card.
  function helpButton(id, name, help) {
    const el = make('button', 'kitHelpMark', '?')
    el.setAttribute('aria-label', 'How ' + name + ' works')
    el.onclick = () => help(id)
    return el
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
          el.append(make('i', '', equipment.inLevel ? 'On loan' : 'Equipped'))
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
  }

  // A power appears once its puzzle is started. Until it is solved, only the
  // colour and the filling rim hint at what it is. A level shows the badges it gives instead.
  const earned = (kind) => (abilities.inLevel ? abilities.owns(kind) : tide.has(kind))
  const met = () =>
    tide.stats.filter(({ kind, count }) => (count > 0 && !abilities.inLevel) || earned(kind))

  function drawBadges(help) {
    $('kitBadges').replaceChildren(
      ...met().map(({ kind, power, count, total }) => {
        const full = earned(kind)
        const el = make('div', 'kitCard kitBadge' + (full ? ' earned' : ''))
        el.dataset.power = kind
        el.style.setProperty('--tint', types[kind].color)
        const mark = make('span', 'medal')
        mark.innerHTML = badge(full ? powerIcon(kind) : puzzle, full ? 1 : count / total)
        el.append(mark)
        if (full) {
          const level = abilities.level(kind)
          const rank = make('span', 'badgeLevel')
          rank.innerHTML = levelIcon(level)
          rank.setAttribute('role', 'img')
          rank.setAttribute('aria-label', 'Level ' + level)
          mark.append(rank)
          el.append(make('b', '', power), helpButton(kind, power, help))
        } else {
          el.setAttribute('role', 'img')
          el.setAttribute('aria-label', 'Puzzle, ' + count + ' of ' + total + ' pieces found')
        }
        return el
      }),
    )
  }

  return {
    level: (kind) => abilities.level(kind),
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
      if (chosen && chosen !== equipment.current) return 'Stand still on solid ground to swap'
      return lines[chosen] || ''
    },
    // Start from whatever is in use each time the page opens.
    open() {
      chosen = equipment.current || shown()[0] || null
    },
    draw(paint, choose, help) {
      const gear = shown().length > 0,
        powers = met().length > 0 || abilities.stack.length > 0
      $('kitPowers').hidden = !powers
      $('kitGear').hidden = !gear
      $('kitEmpty').hidden = gear || powers
      drawSlots()
      drawBadges(help)
      drawItems(paint, choose, help)
    },
    // Clicking an item uses it, unless the player is on the move.
    equip(id) {
      chosen = id
      if (equipment.current === id || !steady()) return
      player.prepared = suit.visible = false
      equipment.select(id)
      play('equip')
    },
    // The same from a number key. Says what happened, or nothing if the key has no use here.
    equipNumber(number) {
      const id = Object.keys(items)[number - 1]
      if (!equipment.available.includes(id) || equipment.current === id) return ''
      this.equip(id)
      if (equipment.current === id) return items[id].name + ' equipped'
      play('denied')
      return 'Stand still to swap'
    },
  }
}
