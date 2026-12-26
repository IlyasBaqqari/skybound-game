import { markers } from '../worlds/format/format.js'
import { groundOf, surfaces } from '../worlds/format/surfaces.js'
import { checkLevel, checkWorld } from './checks.js'

export const node = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children.filter(Boolean))
  return element
}
const signs = { done: '✓', note: '–', missing: '!' }

// Everything a world needs in one place: what is there, what is missing, and
// the settings that apply to the whole world.
export function createHub($, tools) {
  const { getDraft, change, show, arm, open, reload } = tools
  const of = (kind) => getDraft().objects.filter((o) => o.kind === kind)
  const isLevel = () => getDraft().world?.type === 'level',
    check = () => (isLevel() ? checkLevel : checkWorld)(getDraft())
  let last = 0
  // Step through items one at a time, such as every collectible in turn.
  function next(list) {
    if (!list.length) return
    last = (last + 1) % list.length
    show(list[last].id)
  }
  const actions = {
    start: () => (of('Start').length ? show(of('Start')[0].id) : arm('Start')),
    portal: () => (of('Portal').length ? show(of('Portal')[0].id) : arm('Portal')),
    collectibles: () => (of('Collectible').length ? next(of('Collectible')) : arm('Collectible')),
    pieces: () => open('puzzleTab'),
    routes: () => open('routesTab'),
    course: () => open('routesTab'),
    finish: () => open('routesTab'),
    bounds: () => open('areasTab'),
    places: () => open('areasTab'),
    outside: () => next(getDraft().objects.filter((o) => tools.isOutside(o))),
  }
  const verbs = {
    start: ['Place', 'Show'],
    portal: ['Place', 'Show'],
    collectibles: ['Add', 'Next'],
    pieces: ['Edit', 'Edit'],
    routes: ['Edit', 'Edit'],
    course: ['Edit', 'Edit'],
    finish: ['Edit', 'Edit'],
    bounds: ['Edit', 'Edit'],
    places: ['Edit', 'Edit'],
    outside: ['Next', 'Next'],
  }
  function checklist() {
    const rows = check(),
      problems = rows.flatMap((r) => r.problems)
    $('hubSummary').textContent = problems.length
      ? problems.length + (problems.length === 1 ? ' thing' : ' things') + ' to fix'
      : 'This ' + (isLevel() ? 'level' : 'world') + ' has everything it needs'
    $('hubSummary').className = problems.length ? 'summary missing' : 'summary done'
    $('checks').replaceChildren(
      ...rows.map(({ key, label, detail, state, problems, notes }) => {
        const has = detail !== 'Missing' && detail !== 'None'
        const row = node(
          'div',
          { className: 'check-row ' + state },
          node('i', {
            textContent: signs[state],
            title: state === 'missing' ? 'Needs fixing' : '',
          }),
          node(
            'div',
            {},
            node('b', { textContent: label }),
            node('span', { textContent: detail }),
            ...[...problems, ...notes].map((text) => node('small', { textContent: text })),
          ),
          key === 'collectibles' &&
            has &&
            node('button', { textContent: 'Add', onclick: () => arm('Collectible') }),
          node('button', { textContent: verbs[key][+has], onclick: actions[key] }),
        )
        row.dataset.check = key
        return row
      }),
    )
  }

  // Name and goal are only text and numbers. The rest changes the ground or
  // the sky, so the world is built again around the same draft.
  function settings() {
    const { world } = getDraft()
    $('worldName').value = world.name
    $('worldGoal').value = world.goal
    $('worldClimate').value = world.climate
    $('worldRules').value = world.rules
    $('worldSize').value = world.size
    $('groundHeight').value = world.ground.height
    $('groundSurface').value = world.ground.surface ?? ''
    $('groundColor').value = world.ground.color ?? surfaces[groundOf(world)].color
    $('groundReset').disabled = !world.ground.color
    $('groundEffect').value = world.ground.effect ?? 'standard'
    const { sea, height } = world.ground,
      scene = isLevel() ? 'level' : 'world'
    $('edgeSea').classList.toggle('on', sea !== null)
    $('edgeLand').classList.toggle('on', sea === null)
    $('seaLevel').parentElement.hidden = sea === null
    $('seaLevel').value = sea ?? height - 9
    $('seaLevelOut').textContent = (sea ?? 0) + ' m'
    $('edgeNote').textContent =
      sea === null
        ? 'The ground runs flat to the edge of the ' + scene + '.'
        : 'The ground slopes under the water all the way round.'
    $('seaInfo').textContent =
      sea === null ? 'This ' + scene + ' has no sea.' : 'The sea is at ' + sea + ' m.'
    $('seaSwitch').textContent = sea === null ? 'Surround it with sea' : 'Remove the sea'
    $('fallGround').checked = world.falls.ground
    $('fallWater').checked = world.falls.water
  }
  function setting(id, apply, rebuild = false) {
    $(id).onchange = () => {
      const { world } = getDraft()
      if (!world) return
      change()
      apply(world, $(id))
      if (rebuild) reload()
      else tools.renamed()
      render()
    }
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0))
  setting('worldName', (w, { value }) => (w.name = value.trim() || w.name))
  setting('worldGoal', (w, { value }) => (w.goal = Math.round(clamp(value, 1, tools.quota()))))
  setting('worldClimate', (w, { value }) => (w.climate = value), true)
  setting('worldRules', (w, { value }) => {
    w.rules = value
    w.goal = Math.min(w.goal, tools.quota())
  })
  setting('worldSize', (w, { value }) => (w.size = value), true)
  setting('groundHeight', (w, { value }) => (w.ground.height = clamp(value, -50, 200)), true)
  setting('groundSurface', (w, { value }) => (w.ground.surface = value || null), true)
  setting('groundColor', (w, { value }) => (w.ground.color = value), true)
  setting(
    'groundEffect',
    (w, { value }) => (w.ground.effect = value === 'standard' ? null : value),
    true,
  )
  $('groundReset').onclick = () => {
    change()
    getDraft().world.ground.color = null
    reload()
  }
  // Sea or land around the edge. The ground folds under the water by itself.
  function edge(on) {
    const { world } = getDraft()
    if (!world || (world.ground.sea !== null) === on) return
    change()
    world.ground.sea = on ? world.ground.height - 9 : null
    reload()
  }
  $('edgeSea').onclick = () => edge(true)
  $('edgeLand').onclick = () => edge(false)
  $('seaSwitch').onclick = () => edge(getDraft().world?.ground.sea === null)
  $('seaLevel').oninput = () => ($('seaLevelOut').textContent = $('seaLevel').value + ' m')
  setting('fallGround', (w, { checked }) => (w.falls.ground = checked))
  setting('fallWater', (w, { checked }) => (w.falls.water = checked))
  setting('seaLevel', (w, { value }) => (w.ground.sea = clamp(value, -50, 200)), true)

  function puzzle() {
    if (isLevel()) return
    const { puzzle } = getDraft(),
      pieces = of('Puzzle piece'),
      { detail, problems, notes } = checkWorld(getDraft()).find((r) => r.key === 'pieces')
    $('puzzleName').value = puzzle.name
    $('puzzleReward').value = puzzle.reward ?? ''
    $('puzzleState').className = 'summary ' + (problems.length ? 'missing' : 'done')
    $('puzzleState').textContent = problems[0] ?? (pieces.length ? detail + ' pieces' : notes[0])
    $('puzzleAdd').disabled = pieces.length >= 12
    $('pieceList').replaceChildren(
      ...pieces.map((o, i) =>
        node(
          'div',
          { className: 'item' + (tools.selected() === o.id ? ' on' : '') },
          node('button', { textContent: 'Piece ' + (i + 1), onclick: () => show(o.id) }),
          node('input', {
            value: o.hint ?? '',
            placeholder: 'Hint for players',
            maxLength: 120,
            onchange: (e) => {
              change()
              getDraft().objects.find((p) => p.id === o.id).hint = e.target.value.trim()
              checklist()
            },
          }),
        ),
      ),
    )
  }
  $('puzzleAdd').onclick = () => arm('Puzzle piece')
  $('puzzleName').onchange = () => {
    change()
    getDraft().puzzle.name = $('puzzleName').value.trim()
  }
  $('puzzleReward').onchange = () => {
    change()
    getDraft().puzzle.reward = $('puzzleReward').value || null
    render()
  }

  function render() {
    if (!getDraft().world) return
    checklist()
    settings()
    puzzle()
  }
  return { render, isMarker: (o) => !!markers[o?.kind] }
}
