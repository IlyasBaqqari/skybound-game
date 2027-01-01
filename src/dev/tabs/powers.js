import { mechanics } from '../../core/mechanics.js'
import { types } from '../../player/abilities.js'
import { inSection } from '../controls.js'
import { el, sectionBar, settingsCard } from '../elements.js'

export const badgeKinds = ['jump', 'dash', 'surf']
export const badgeWords = (kind) => types[kind].name + ' power badge level tier 1 2 3 i ii iii'

// Choose one power's badge level. Search shows this row as well.
export function badgeRow({ game, setStatus, render }, kind) {
  const { name } = types[kind]
  return el('div', { class: 'dtBtnRow dtBadgeRow' }, [
    el('b', { text: name }),
    ...[1, 2, 3].map((level) =>
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'I'.repeat(level),
        'aria-label': name + ' level ' + level,
        'aria-pressed': String(game.abilities.badges.level(kind) === level),
        onclick: () => {
          game.setBadge(kind, level)
          setStatus(name + ' badge set to level ' + 'I'.repeat(level))
          render()
        },
      }),
    ),
  ])
}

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
          abilities.loseBorrow()
          abilities.clear()
          abilities.points = powerState.surfTime = 0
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

  // Players only reach level I for now, so this is the way to try the others.
  const badgeCard = el('div', { class: 'dtCard', 'data-section': 'Badges' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Badge levels' }),
      el('span', {
        class: 'dtCardSub',
        text: 'II adds a stage or hill climbs · III carries two, with new moves',
      }),
    ]),
    ...badgeKinds.map((kind) => badgeRow(ui, kind)),
    el('p', { class: 'dtNote', text: 'Saved straight away. Courses always lend level II.' }),
  ])

  ui.body.replaceChildren(
    sectionBar(['Right now', 'Badges', 'Powers', 'Flow']),
    el('div', { class: 'dtStack' }, [
      liveCard,
      badgeCard,
      settingsCard(ui, 'Powers', inSection('Powers')),
      settingsCard(ui, 'Flow', inSection('Flow')),
    ]),
  )
}
