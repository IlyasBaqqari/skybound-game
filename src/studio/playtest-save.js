import { PRESETS } from '../dev/presets.js'
import { sliceSlotCost, types } from '../player/abilities.js'
import { items } from '../player/equipment.js'
import { pickupName, powerOf } from '../worlds/format/format.js'

// How far through the game a playtest's player is. Each is one of the developer tools'
// saves, which have more of them.
export const stages = {
  'completionist-100': 'All unlocked',
  'playground-ready-clean': 'New player',
  'rift-portal-ready': 'At Saffron Rift',
  'isles-first-arrival': 'At Solara Isles',
}
const everything = 'completionist-100'
const kinds = Object.keys(types),
  gear = Object.keys(items)

// The save every playtest starts from. It is picked on World's Playtest page and kept for
// the next visit.
export function createPlaytestSave($, { game, store, keep, changed, inLevel }) {
  function plain(from) {
    const preset = PRESETS.find((p) => p.id === from),
      { stats } = game.tide
    return {
      from,
      powers: Object.fromEntries(
        kinds.map((kind) => [
          kind,
          Number(preset.puzzles[stats.findIndex((p) => p.kind === kind)] === 'all'),
        ]),
      ),
      slot: preset.slices >= sliceSlotCost,
      gear: gear.filter((id) => preset.kit?.includes(id)),
      starting: '',
    }
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
    edited = () => !same({ ...choice, starting: '' }, plain(choice.from))
  let choice = plain(everything)
  // A power that is locked can't be held from the start. A level has its own badges, and any power
  // can be held there.
  const canHold = (power) => inLevel() || !!choice.powers[powerOf[power]],
    held = () => (canHold(choice.starting) ? choice.starting : '')

  function render() {
    const { from, powers, slot } = choice
    $('playFrom').value = from
    for (const kind of kinds) $('play-' + kind).value = powers[kind]
    $('playSlot').checked = slot
    for (const id of gear) $('play-' + id).checked = choice.gear.includes(id)
    for (const option of $('power').options)
      option.disabled = option.value && !canHold(option.value)
    $('power').value = held()
  }
  function pick(next) {
    choice = { ...choice, ...next }
    choice.starting = held()
    keep(choice)
    render()
    changed()
  }
  $('playFrom').onchange = () => pick(plain($('playFrom').value))
  for (const kind of kinds)
    $('play-' + kind).onchange = () =>
      pick({ powers: { ...choice.powers, [kind]: Number($('play-' + kind).value) } })
  $('playSlot').onchange = () => pick({ slot: $('playSlot').checked })
  for (const id of gear)
    $('play-' + id).onchange = () =>
      pick({ gear: gear.filter((other) => $('play-' + other).checked) })
  $('power').onchange = () => pick({ starting: $('power').value })

  return {
    render,
    async load() {
      const kept = await store.get('playtest').catch(() => null)
      // One from an older Studio may lack something, or name a stage that has gone.
      if (stages[kept?.from]) {
        const base = plain(kept.from)
        choice = { ...base, ...kept, powers: { ...base.powers, ...kept.powers } }
      }
      render()
    },
    get choice() {
      return choice
    },
    get full() {
      return choice.from === everything && !edited()
    },
    // The power to hold from the start, if any.
    get starting() {
      return powerOf[held()]
    },
    get summary() {
      if (inLevel()) return held() ? pickupName(held()) : 'Holding nothing'
      return edited() ? 'Custom' : stages[choice.from]
    },
  }
}
