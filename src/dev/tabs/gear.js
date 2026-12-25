import { items } from '../../player/equipment.js'
import { el, toggleCard } from '../elements.js'

export const gearIds = Object.keys(items)
export const gearWords = (id) => items[id].name + ' gear equipment unlock lock equip'

// One item's switch. Search shows it as well.
export function gearCard({ game, setStatus, render }, id) {
  const { name } = items[id]
  return toggleCard({
    title: name,
    hint: 'Unlocked and saved straight away',
    checked: game.equipment.owns(id),
    onChange: (on) => {
      game.setGear(id, on)
      setStatus(name + (on ? ' unlocked and equipped' : ' locked'))
      render()
    },
  })
}

// Every piece of equipment, found or not. New items appear here, and in search,
// by themselves.
export function renderGear(ui) {
  const { equipment, finds } = ui.game
  ui.body.replaceChildren(
    el('div', { class: 'dtStack' }, [
      el('div', { class: 'dtCard' }, [
        el('div', { class: 'dtCardHead' }, [
          el('h3', { text: 'Unlocked gear' }),
          el('span', {
            class: 'dtCardSub',
            text: 'Equipped: ' + (items[equipment.selected]?.name || 'nothing'),
          }),
        ]),
        el(
          'div',
          { class: 'dtToggleGrid', style: { marginBottom: 0 } },
          gearIds.map((id) => gearCard(ui, id)),
        ),
        finds.waiting &&
          el('p', {
            class: 'dtNote',
            text: finds.waiting.name + ' crate is waiting in this world.',
          }),
      ]),
    ]),
  )
}
