import { outfits, outfitStarts } from '../../cosmetics/outfits.js'
import { sliceSlotCost } from '../../player/abilities.js'
import { accessible, legacyCount, nextWorld, worlds } from '../../worlds/registry.js'
import { el } from '../elements.js'

const WORLD_ACCENTS = ['#ff9852', '#ffb560', '#27f6db']
// Stop one short of each reward, or land exactly on it.
function goals(world) {
  const names = new Map()
  const add = (count, name) => names.set(count, [...(names.get(count) || []), name])
  const own = world < legacyCount ? outfits.slice(outfitStarts[world], outfitStarts[world + 1]) : []
  for (const { name, cost } of own) if (cost) add(cost, name)
  add(worlds[world].goal, world === 2 ? 'Outer ring' : 'Portal')
  if (world === 2) add(sliceSlotCost, 'Power slot')
  add(worlds[world].total, 'All')
  return [...names].sort(([a], [b]) => a - b)
}
const openAreas = []

export function renderCollectibles(ui, snap) {
  const { body, render, setStatus, save } = ui
  if (save.ensureHighland()) setStatus('Restarted your level to look up Highland’s rings')
  const stack = el('div', { class: 'dtStack' })
  worlds.forEach((world, worldIndex) => {
    const count = snap.counts[worldIndex]
    const max = world.total
    const accent = WORLD_ACCENTS[worldIndex] ?? '#5fe3c0'
    const tokenPlural = world.token + 's'
    const portalReady = accessible(nextWorld(worldIndex), snap.counts)
    const statusLabel =
      worldIndex !== 2
        ? count >= world.goal
          ? 'Portal unlocked'
          : world.goal - count + ' to portal'
        : count >= sliceSlotCost
          ? 'Bonus slot unlocked'
          : count >= world.goal
            ? sliceSlotCost - count + ' to bonus slot'
            : world.goal - count + ' to outer ring'

    const card = el('div', { class: 'dtCard', style: { '--ink': accent } })
    card.append(
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: world.name + ' · ' + tokenPlural }),
        el('span', {
          class: 'dtCardSub',
          text:
            count +
            ' / ' +
            max +
            ' · ' +
            statusLabel +
            (worldIndex !== 2 && portalReady ? ' ✓' : ''),
        }),
      ]),
    )

    const setTo = (value) => {
      const next = Math.max(0, Math.min(max, Math.round(value) || 0))
      save.setCount(worldIndex, next)
      setStatus(world.name + ' ' + tokenPlural + ' set to ' + next)
      render()
    }
    const range = el('input', {
      'aria-label': world.name + ' ' + tokenPlural,
      type: 'range',
      min: 0,
      max,
      value: count,
      oninput: (e) => {
        num.value = e.target.value
      },
      onchange: (e) => setTo(Number(e.target.value)),
    })
    const num = el('input', {
      class: 'dtNumInput',
      type: 'number',
      min: 0,
      max,
      value: count,
      'aria-label': world.name + ' ' + tokenPlural + ' amount',
      onchange: (e) => setTo(Number(e.target.value)),
    })
    card.append(
      el('div', { class: 'dtSliderRow' }, [
        range,
        num,
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Clear',
          onclick: () => setTo(0),
        }),
      ]),
      el(
        'div',
        { class: 'dtMilestones' },
        goals(worldIndex).map(([value, names]) =>
          el('div', { class: 'dtGoal' + (count >= value ? ' hit' : '') }, [
            el('span', { text: names.join(' · ') }),
            ...[value - 1, value].map((n) =>
              el('button', {
                type: 'button',
                'aria-pressed': String(count === n),
                'aria-label':
                  (n < value ? 'One before ' : 'Reach ') + names[0] + ', ' + n + ' ' + tokenPlural,
                text: String(n),
                onclick: () => setTo(n),
              }),
            ),
          ]),
        ),
      ),
    )

    const areaStats = save.areaStats(worldIndex)
    const details = el('details', { class: 'dtAreasToggle', open: !!openAreas[worldIndex] })
    details.ontoggle = () => {
      openAreas[worldIndex] = details.open
    }
    const completedSets = areaStats.filter((a) => a.total > 0 && a.found === a.total).length
    details.append(
      el('summary', {
        text:
          (worldIndex < legacyCount ? 'Flight gear areas (' : 'Places (') +
          completedSets +
          ' / ' +
          areaStats.length +
          ' sets complete)',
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
