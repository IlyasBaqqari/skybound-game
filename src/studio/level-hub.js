import { contains } from '../worlds/shared/areas.js'
import { node } from './dom.js'

// What a level needs, in the same rows a world file uses. A level's own start
// and gates count until the draft adds others.
export function createLevelHub($, game, tools) {
  const { session, race, route } = game,
    { getDraft, show, arm, armGate, areas } = tools
  const styled = (style) => getDraft().objects.filter((o) => o.style === style)
  // The level's own start becomes a piece you can move. Deleting it goes back.
  function start() {
    const { objects } = getDraft(),
      own = objects.find((o) => o.kind === 'Start')
    if (own) return show(own.id)
    const { x, y, z, heading = 0 } = race.start
    tools.addStart({ x, y, z, yaw: Math.round((heading * 180) / Math.PI) })
  }
  function render() {
    if (!session.mode) return
    const { objects, oob } = getDraft(),
      moved = objects.some((o) => o.kind === 'Start'),
      count = (kind) => styled(kind).length + route.filter((p) => p.kind === kind).length,
      begin = objects.find((o) => o.kind === 'Start') ?? race.start,
      covered = oob.some((zone) => contains(zone, begin)),
      total = (n, one) => n + ' ' + one + (n === 1 ? '' : 's')
    const gate = (label, kind) => {
      const n = count(kind),
        mine = styled(kind)
      return [
        label,
        n ? total(n, 'gate') + ' placed' : kind === 'finish' ? 'Missing' : 'None',
        n ? 'done' : kind === 'finish' ? 'missing' : 'note',
        mine.length && ['Show', () => show(mine[0].id)],
        ['Add', () => armGate(kind)],
      ]
    }
    const rows = [
      [
        'Start',
        covered ? 'Inside an out of bounds area' : moved ? 'Moved in this draft' : 'From the level',
        covered ? 'missing' : 'done',
        ['Edit', start],
      ],
      gate('Checkpoints', 'check'),
      gate('Finish', 'finish'),
      [
        'Out of bounds',
        oob.length ? total(oob.length, 'area') : 'None. Falls end at the ground or water.',
        oob.length ? 'done' : 'note',
        ['Edit', () => tools.open('areasTab')],
      ],
    ]
    $('levelChecks').replaceChildren(
      ...rows.map(([label, detail, state, ...buttons]) => {
        const row = node(
          'div',
          { className: 'check-row ' + state },
          node('i', { textContent: { done: '✓', note: '–', missing: '!' }[state] }),
          node('div', {}, node('b', { textContent: label }), node('span', { textContent: detail })),
          ...buttons
            .filter(Boolean)
            .map(([textContent, onclick]) => node('button', { textContent, onclick })),
        )
        row.dataset.check = label
        return row
      }),
    )
  }
  $('boundsBelow').onclick = () => {
    const tops = [...game.platforms.filter((p) => p.y > -900), ...getDraft().objects].map(
      (p) => p.y,
    )
    areas.below(Math.min(race.start.y, ...tops))
  }
  $('boundsPlace').onclick = () => arm('Out of bounds')
  return { render }
}
