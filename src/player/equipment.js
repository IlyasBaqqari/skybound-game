// The one piece of equipment in use. Ownership and selection persist in the worlds. A level lends
// its own gear without touching either. Number keys follow this order, so new items go at the end.
export const items = {
  glider: {
    name: 'Paraglider',
  },
  wingsuit: {
    name: 'Wingsuit',
  },
}
export const equipmentKey = 'skybound-equipment-v1'

export function createEquipment() {
  let owned = [],
    selected = null,
    // What the level gives, or nothing outside one, which level that is, and the item in use.
    lent = null,
    lentBy = null,
    inHand = null
  try {
    const saved = JSON.parse(localStorage.getItem(equipmentKey))
    if (Array.isArray(saved?.owned)) owned = saved.owned.filter((id) => items[id])
    if (owned.includes(saved?.selected)) selected = saved.selected
  } catch {}
  function save() {
    try {
      localStorage.setItem(equipmentKey, JSON.stringify({ owned, selected }))
    } catch {}
  }
  return {
    get owned() {
      return owned
    },
    get selected() {
      return selected
    },
    // What Q operates right now.
    get current() {
      return lent ? inHand : selected
    },
    get inLevel() {
      return !!lent
    },
    // Everything there is to choose from here, in the order of the number keys.
    get available() {
      return Object.keys(items).filter((id) => (lent ?? owned).includes(id))
    },
    // The first item is in use to begin with. Restarting the same level keeps the player's choice.
    lend(gear, level) {
      if (level !== lentBy || !gear?.includes(inHand)) inHand = gear?.[0] ?? null
      lent = gear
      lentBy = level
    },
    owns: (id) => owned.includes(id),
    find(id) {
      if (owned.includes(id)) return false
      owned.push(id)
      selected = id
      save()
      return true
    },
    // Take an item away again. Only the developer tools do this.
    lose(id) {
      owned = owned.filter((other) => other !== id)
      if (selected === id) selected = owned[0] ?? null
      save()
    },
    select(id) {
      if (lent) {
        if (lent.includes(id)) inHand = id
        return
      }
      if (id && !owned.includes(id)) return
      selected = id
      save()
    },
    reset() {
      owned = []
      selected = null
      try {
        localStorage.removeItem(equipmentKey)
      } catch {}
    },
  }
}
