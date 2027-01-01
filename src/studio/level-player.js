import { types } from '../player/powers.js'
import { items } from '../player/equipment.js'
import { levelPlayer } from '../worlds/format/format.js'

const kinds = Object.keys(types),
  gear = Object.keys(items)

// What a level gives the player: storage slots, badges and gear. A level made in Studio keeps it
// in its own file. An original's is in the game's list, which Save writes to.
export function createLevelPlayer($, { getDraft, change, changed }) {
  const holder = () => getDraft().world ?? getDraft(),
    current = () => holder().player ?? levelPlayer
  function pick(next) {
    const player = { ...current(), ...next }
    change()
    holder().player = player
    changed()
  }
  $('levelSlots').onchange = () => pick({ slots: Number($('levelSlots').value) })
  for (const kind of kinds)
    $('level-' + kind).onchange = () => {
      const levels = kinds.map((kind) => [kind, Number($('level-' + kind).value)])
      pick({ badges: Object.fromEntries(levels.filter(([, level]) => level)) })
    }
  // The first item is the one in use at the start, so a new one goes at the end.
  for (const id of gear)
    $('level-' + id).onchange = () => {
      const others = current().gear.filter((other) => other !== id)
      pick({ gear: $('level-' + id).checked ? [...others, id] : others })
    }
  $('levelFirst').onchange = () => {
    const first = $('levelFirst').value
    pick({ gear: [first, ...current().gear.filter((id) => id !== first)] })
  }
  return {
    render() {
      const { slots, badges, gear: given } = current()
      $('levelSlots').value = slots
      for (const kind of kinds) $('level-' + kind).value = badges[kind] ?? 0
      for (const id of gear) $('level-' + id).checked = given.includes(id)
      $('levelFirstField').hidden = given.length < 2
      $('levelFirst').value = given[0] ?? ''
    },
    get current() {
      return current()
    },
    get summary() {
      const { slots } = current()
      return slots + (slots === 1 ? ' slot' : ' slots')
    },
  }
}
