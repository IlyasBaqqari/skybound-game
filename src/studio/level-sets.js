import { levelTraits } from '../levels/campaign.js'
import progression from '../worlds/progression.json'
import { legacyCount, worlds } from '../worlds/registry.js'
import { fileId, fileKey } from './files.js'

// The sets levels come in, as progression.json lists them. An original level is a number
// there, and one made in Studio is its file's id. Every change is saved straight away.
let sets = structuredClone(progression.levelSets)
export const levelSets = () => sets
export const sceneOf = (level) =>
  typeof level === 'number' ? level + legacyCount - 1 : fileKey(level)
export const levelOf = (scene) => fileId(scene) ?? scene - legacyCount + 1
// The set a level is in and its place there.
export function setWith(level) {
  const set = sets.find(({ levels }) => levels.includes(level))
  return set && { set, at: set.levels.indexOf(level) }
}

// New players start in the first set. Each of the last one's trials tests another set, and
// the outfits belong to the original sets, so those can't be emptied.
const first = 'footwork',
  trials = 'master-trials',
  original = (level) => typeof level === 'number'
export const isTrials = (set) => set.id === trials
export const staysPut = (set) => set.id === first || isTrials(set)
const comesWithGame = new Set([
  first,
  'flight-school',
  'super-jump',
  'super-dash',
  'super-run',
  trials,
])
export const canRemove = (set) => !comesWithGame.has(set.id)
// Why a level can't go somewhere, or nothing if it can. `to` is null for no set at all.
export function whyNot(level, to) {
  const from = setWith(level)?.set
  if (from?.id === to) return null
  if (from && isTrials(from)) return 'Each trial tests one set, so the trials stay together'
  if (to === trials) return 'Master Trials is only for the trials'
  if (to === null && original(level)) return 'The original levels always belong to a set'
  if (!from || !comesWithGame.has(from.id) || !original(level)) return null
  const left = from.levels.filter(original).length - 1,
    least = from.id === first ? 2 : 1
  return left < least
    ? from.title + ' needs at least ' + (least === 1 ? 'one level' : least + ' levels')
    : null
}

export function createLevelSets(files, { notify, changed }) {
  let before = null,
    said = '',
    queue = Promise.resolve()
  const nameOf = (level) =>
    original(level) ? levelTraits(level).title : worlds.find((w) => w.id === level)?.name
  // One save at a time, each on top of the file as it is now.
  function save(edit, message) {
    queue = queue.then(async () => {
      try {
        const was = await files.order(),
          next = structuredClone(was)
        edit(next)
        await files.saveOrder(next)
        sets = next.levelSets
        // Only the lists go back, so nothing else saved since is lost.
        before = () =>
          save((value) => {
            value.levelSets = was.levelSets
            value.worlds = was.worlds
          }, 'Undone')
        said = message
      } catch (e) {
        notify('Not saved · ' + e.message)
      }
      changed()
    })
    return queue
  }
  const find = (value, id) => value.levelSets.find((set) => set.id === id)
  return {
    said: () => said,
    canUndo: () => !!before,
    async undo() {
      try {
        await before()
        said = 'Undone'
        before = null
      } catch (e) {
        notify('Not undone · ' + e.message)
      }
      changed()
    },
    // Say what else was done from the menu, and how to undo it if it can be.
    note(message, back = null) {
      said = message
      before = back
      changed()
    },
    joinGame(id) {
      return save(({ worlds: list }) => list.push({ id }), nameOf(id) + ' is in the game')
    },
    leaveGame(id) {
      return save(
        ({ worlds: list }) =>
          list.splice(
            list.findIndex((w) => w.id === id),
            1,
          ),
        nameOf(id) + ' is out of the game',
      )
    },
    place(level, to, at = Infinity) {
      const why = whyNot(level, to)
      if (why) return notify(why)
      const from = setWith(level)
      if (from?.set.id === to && (from.at === at || from.at + 1 === at)) return
      const title = to === null ? null : sets.find((set) => set.id === to).title
      return save(
        (value) => {
          const target = to === null ? null : find(value, to).levels
          for (const { levels } of value.levelSets) {
            const i = levels.indexOf(level)
            if (i < 0) continue
            levels.splice(i, 1)
            if (levels === target && i < at) at--
          }
          target?.splice(at, 0, level)
        },
        title === null
          ? nameOf(level) + ' is no longer in a set'
          : from?.set.id === to
            ? 'Moved ' + nameOf(level)
            : 'Moved ' + nameOf(level) + ' to ' + title,
      )
    },
    // Put a set before another, or a step earlier or later.
    order(id, at) {
      const i = sets.findIndex((set) => set.id === id)
      if (staysPut(sets[i])) return notify(sets[i].title + ' always stays where it is')
      if (at > i) at--
      at = Math.max(1, Math.min(sets.length - 2, at))
      if (at === i) return
      return save(
        ({ levelSets }) => levelSets.splice(at, 0, ...levelSets.splice(i, 1)),
        'Moved ' + sets[i].title,
      )
    },
    rename(id, title) {
      title = title.trim()
      const set = sets.find((s) => s.id === id)
      if (!title || title === set.title) return changed()
      return save((value) => (find(value, id).title = title), 'Renamed to ' + title)
    },
    describe(id, about) {
      if (about.trim() === sets.find((s) => s.id === id).about) return
      return save((value) => (find(value, id).about = about.trim()), 'Description saved')
    },
    // Before the trials, which always come last.
    async add() {
      const names = new Set(sets.map((set) => set.title)),
        ids = new Set(sets.map((set) => set.id))
      let title = 'New set'
      for (let n = 1; names.has(title); n++) title = 'New set (' + n + ')'
      let n = 1
      while (ids.has('set-' + n)) n++
      const id = 'set-' + n
      await save(
        ({ levelSets }) => levelSets.splice(-1, 0, { id, title, about: '', levels: [] }),
        'Added ' + title,
      )
      return id
    },
    // Its levels go to the set before it, so none are lost.
    remove(id) {
      const i = sets.findIndex((set) => set.id === id),
        { title, levels } = sets[i],
        to = sets[i - 1]
      return save(
        ({ levelSets }) => {
          levelSets.splice(i, 1)
          levelSets[i - 1].levels.push(...levels)
        },
        'Removed ' + title + (levels.length ? '. Its levels are in ' + to.title : ''),
      )
    },
    orderWorlds(id, at) {
      return save(
        ({ worlds: list }) => {
          const i = list.findIndex((w) => w.id === id)
          if (at > i) at--
          list.splice(Math.max(1, at), 0, ...list.splice(i, 1))
        },
        'Moved ' + worlds.find((w) => w.id === id).name,
      )
    },
  }
}
