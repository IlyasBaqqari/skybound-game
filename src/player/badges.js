// How far each power's badge has come. Solving a puzzle earns level I. Levels II
// and III aren't earned in the game yet, so only the developer tools set them.
//   I    One charge stage. Hills burn through a Super Run.
//   II   A second charge stage. Super Run climbs hills at the usual cost.
//   III  Two of that power can be stored at once. Super Jump can bank a full charge
//        and charge again in the air, Super Dash aims up and down, and Super Run
//        leaps far out from steep hillsides.
export const badgesKey = 'skybound-badges-v1'
const top = 3

export function createBadges() {
  let levels = {}
  try {
    levels = JSON.parse(localStorage.getItem(badgesKey)) || {}
  } catch {}
  return {
    level: (kind) => ([2, top].includes(levels[kind]) ? levels[kind] : 1),
    set(kind, level) {
      levels = { ...levels, [kind]: Math.min(top, Math.max(1, Math.round(level))) }
      try {
        localStorage.setItem(badgesKey, JSON.stringify(levels))
      } catch {}
    },
    reset() {
      levels = {}
      try {
        localStorage.removeItem(badgesKey)
      } catch {}
    },
  }
}
