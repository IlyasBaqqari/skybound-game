import { mechanics } from '../../core/mechanics.js'
import { types } from '../../player/abilities.js'
import { inSection } from '../controls.js'
import { items } from '../../player/equipment.js'
import { el, sectionBar, settingsCard, toggleCard } from '../elements.js'

export function renderPowers(ui) {
  const { render, setStatus, game } = ui
  const { abilities, powerState, session, tide } = game
  const size = mechanics.flow.gaugeSize
  const locked = !session.mode && !abilities.capacity
  const stackLabel = abilities.stack.length
    ? abilities.stack.map((k) => types[k]?.name || k).join(' → ')
    : 'Empty'

  const liveCard = el('div', { class: 'dtCard', 'data-section': 'Right now' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Right now' }),
      el('span', {
        class: 'dtCardSub',
        text:
          'Flow ' + Math.round(abilities.points * 10) / 10 + '/' + size + ' · Stack: ' + stackLabel,
      }),
    ]),
    el('div', { class: 'dtBtnRow' }, [
      el('button', {
        class: 'dtBtn sm mint',
        type: 'button',
        text: 'Fill Flow (' + size + '/' + size + ')',
        onclick: () => {
          abilities.points = size
          setStatus('Flow meter filled')
          render()
        },
      }),
      ...['jump', 'dash', 'surf'].map((kind) =>
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: '+ ' + types[kind].name,
          disabled: locked,
          onclick: () => {
            const added = abilities.store(kind)
            const { name } = types[kind]
            setStatus(added ? 'Added ' + name + ' to power stack' : 'No room for ' + name)
            render()
          },
        }),
      ),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Clear Stack',
        onclick: () => {
          abilities.stack.length = abilities.points = powerState.surfTime = 0
          abilities.charge = null
          setStatus('Cleared stored powers & Flow meter')
          render()
        },
      }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Highlight Beacons (10s)',
        disabled: !!session.mode,
        onclick: () => {
          tide.reveal()
          setStatus('Puzzle piece beacons highlighted for 10s')
        },
      }),
    ]),
    locked &&
      el('p', {
        class: 'dtNote',
        text: 'Powers are locked in this save. Turn on Unlock All 3 Powers, or solve a jigsaw.',
      }),
  ])

  const { equipment, finds } = game
  const gearCard = el('div', { class: 'dtCard', 'data-section': 'Gear' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Gear' }),
      el('span', {
        class: 'dtCardSub',
        text: 'Equipped: ' + (items[equipment.selected]?.name || 'nothing'),
      }),
    ]),
    el(
      'div',
      { class: 'dtToggleGrid', style: { marginBottom: 0 } },
      Object.entries(items).map(([id, { name }]) =>
        toggleCard({
          title: name,
          hint: 'Unlocked and saved straight away',
          checked: equipment.owns(id),
          onChange: (on) => {
            game.setGear(id, on)
            setStatus(name + (on ? ' unlocked and equipped' : ' locked'))
            render()
          },
        }),
      ),
    ),
    finds.waiting &&
      el('p', { class: 'dtNote', text: finds.waiting.name + ' crate is waiting in this world.' }),
  ])

  ui.body.replaceChildren(
    sectionBar(['Right now', 'Gear', 'Powers', 'Flow']),
    el('div', { class: 'dtStack' }, [
      liveCard,
      gearCard,
      settingsCard(ui, 'Powers', inSection('Powers')),
      settingsCard(ui, 'Flow', inSection('Flow')),
    ]),
  )
}
