// The one piece of equipment in use. Ownership and selection persist in the
// Playground. Courses lend whatever they need without touching either.
export const items = {
  glider: {
    name: 'Paraglider',
    use: 'Open it in the air for a slow, steerable descent. It also works after a Super Jump.',
    find: 'Waits at a snowy summit.',
  },
  wingsuit: {
    name: 'Wingsuit',
    use: 'Ready it on the ground, then leave the edge. In flight it opens an emergency parachute.',
    find: 'Waits beyond the first portal.',
  },
}
export const equipmentKey = 'skybound-equipment-v1'
const flights = [4, 5, 11, 12, 13, 15, 18, 22, 23, 24, 25, 26, 28]

export function createEquipment(session) {
  let owned = [],
    selected = null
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
      if (!session.mode) return selected
      return session.mode === 27 ? 'glider' : flights.includes(session.mode) ? 'wingsuit' : null
    },
    owns: (id) => owned.includes(id),
    find(id) {
      if (owned.includes(id)) return false
      owned.push(id)
      selected = id
      save()
      return true
    },
    select(id) {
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
