import { accessible, worlds } from '../../worlds/shared/portal.js'
import { el } from '../elements.js'

const WORLD_ACCENTS = ['#ff9852', '#ffb560', '#27f6db']
const MILESTONES = [
  [
    [0, '0'],
    [29, '29 (Seafoam-1)'],
    [30, '30'],
    [79, '79'],
    [80, '80'],
    [149, '149'],
    [150, '150'],
    [199, '199 (Portal-1)'],
    [200, '200 (Portal)'],
    [299, '299'],
    [300, '300 (All)'],
  ],
  [
    [0, '0'],
    [29, '29 (Hibiscus-1)'],
    [30, '30'],
    [79, '79'],
    [80, '80'],
    [149, '149'],
    [150, '150'],
    [199, '199 (Portal-1)'],
    [200, '200 (Portal)'],
    [299, '299'],
    [300, '300 (All)'],
  ],
  [
    [0, '0'],
    [49, '49'],
    [50, '50'],
    [149, '149'],
    [199, '199'],
    [299, '299'],
    [349, '349 (Ring-1)'],
    [350, '350'],
    [449, '449 (Slot-1)'],
    [450, '450 (Slot 3)'],
    [499, '499'],
    [500, '500 (All)'],
  ],
]
const openAreas = [false, false, false]

export function renderCollectibles(ui, snap) {
  const { body, render, setStatus, save } = ui
  const stack = el('div', { class: 'dtStack' })
  worlds.forEach((world, worldIndex) => {
    const count = snap.counts[worldIndex]
    const max = world.total
    const accent = WORLD_ACCENTS[worldIndex]
    const tokenPlural = world.token + 's'
    const portalReady = accessible(worldIndex + 1, snap.counts)
    const statusLabel =
      worldIndex < 2
        ? count >= world.goal
          ? 'Portal unlocked'
          : world.goal - count + ' to portal'
        : count >= 450
          ? 'Bonus slot unlocked'
          : count >= world.goal
            ? 450 - count + ' to bonus slot'
            : world.goal - count + ' to outer ring'

    const card = el('div', { class: 'dtCard', style: { '--ink': accent } })
    card.append(
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: world.name + ' · ' + tokenPlural }),
        el('span', {
          class: 'dtCardSub',
          text:
            count + ' / ' + max + ' · ' + statusLabel + (worldIndex < 2 && portalReady ? ' ✓' : ''),
        }),
      ]),
    )

    const range = el('input', {
      type: 'range',
      min: 0,
      max,
      value: count,
      oninput: (e) => {
        num.value = e.target.value
      },
      onchange: (e) => {
        save.setCount(worldIndex, Number(e.target.value))
        setStatus(world.name + ' ' + tokenPlural + ' set to ' + e.target.value)
        render()
      },
    })
    const num = el('input', {
      class: 'dtNumInput',
      type: 'number',
      min: 0,
      max,
      value: count,
      onchange: (e) => {
        const val = Math.max(0, Math.min(max, Number(e.target.value) || 0))
        save.setCount(worldIndex, val)
        setStatus(world.name + ' ' + tokenPlural + ' set to ' + val)
        render()
      },
    })
    card.append(
      el('div', { class: 'dtSliderRow' }, [
        range,
        num,
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: '0',
          onclick: () => {
            save.setCount(worldIndex, 0)
            setStatus('Cleared ' + world.name + ' ' + tokenPlural)
            render()
          },
        }),
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Max',
          onclick: () => {
            save.setCount(worldIndex, max)
            setStatus('Maxed ' + world.name + ' ' + tokenPlural + ' (' + max + ')')
            render()
          },
        }),
      ]),
      el(
        'div',
        { class: 'dtMilestones' },
        MILESTONES[worldIndex].map(([value, label]) =>
          el('button', {
            type: 'button',
            class: count === value ? 'hit' : '',
            text: label,
            onclick: () => {
              save.setCount(worldIndex, value)
              setStatus(world.name + ' ' + tokenPlural + ' set to ' + value)
              render()
            },
          }),
        ),
      ),
    )

    const areaStats = save.areaStats(worldIndex)
    const details = el('details', { class: 'dtAreasToggle', open: openAreas[worldIndex] })
    details.ontoggle = () => {
      openAreas[worldIndex] = details.open
    }
    const completedSets = areaStats.filter((a) => a.total > 0 && a.found === a.total).length
    details.append(
      el('summary', {
        text: 'Flight gear areas (' + completedSets + ' / ' + areaStats.length + ' sets complete)',
      }),
    )

    details.append(
      el(
        'div',
        { class: 'dtAreaGrid' },
        areaStats.map((area) => {
          const done = area.total > 0 && area.found === area.total
          return el('div', { class: 'dtAreaRow' + (done ? ' done' : '') }, [
            el('span', { class: 'dtSwatch', style: { '--swatch': area.color } }),
            el('span', { class: 'dtAreaName', text: area.name }),
            el('span', { class: 'dtAreaCount', text: area.found + '/' + area.total }),
            el('div', { class: 'dtMiniBtns' }, [
              el('button', {
                type: 'button',
                text: '0',
                title: 'Clear area',
                onclick: () => {
                  save.setAreaCount(worldIndex, area.index, 0)
                  setStatus('Cleared ' + area.name)
                  render()
                },
              }),
              el('button', {
                type: 'button',
                text: '-1',
                title: 'All except 1 (test gear unlock)',
                onclick: () => {
                  save.setAreaCount(worldIndex, area.index, Math.max(0, area.total - 1))
                  setStatus(area.name + ' set to 1 remaining')
                  render()
                },
              }),
              el('button', {
                type: 'button',
                text: 'Full',
                title: 'Complete area flight gear set',
                onclick: () => {
                  save.setAreaCount(worldIndex, area.index, area.total)
                  setStatus('Completed ' + area.name + ' flight gear set')
                  render()
                },
              }),
            ]),
          ])
        }),
      ),
    )
    card.append(details)
    stack.append(card)
  })
  body.replaceChildren(stack)
}
