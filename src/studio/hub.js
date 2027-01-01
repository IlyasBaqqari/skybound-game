import { markers } from '../worlds/format/format.js'
import { skies } from '../worlds/format/sky.js'
import { groundOf, surfaces } from '../worlds/format/surfaces.js'
import { checkLevel, checkWorld } from './checks.js'
import { node } from './dom.js'
import { environments } from './scenes.js'
import { worldPages } from './layout.js'

const inWorld = new Set(worldPages.map(([key]) => key))
const signs = { done: '✓', note: '–', missing: '!' }

// Which page of World holds what a check is about.
const pageOf = {
  pieces: 'keyTab',
  routes: 'routesTab',
  course: 'routesTab',
  places: 'areasTab',
  bounds: 'areasTab',
}

// World's first page: what each of its pages holds, and what is still missing. Then the
// settings that apply to the whole world.
export function createHub($, tools) {
  const { getDraft, change, show, arm, open, reload } = tools
  const of = (kind) => getDraft().objects.filter((o) => o.kind === kind)
  const isLevel = () => getDraft().world?.type === 'level',
    check = () => (isLevel() ? checkLevel : checkWorld)(getDraft(), tools.landUnder)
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
    outside: () => next(getDraft().objects.filter((o) => tools.isOutside(o))),
  }
  const verbs = {
    start: ['Place', 'Show'],
    portal: ['Place', 'Show'],
    collectibles: ['Add', 'Next'],
    outside: ['Next', 'Next'],
  }
  // A line on each tile, so there is no need to open one to see what is in it.
  function glance(rows) {
    const { world, sky, light } = getDraft(),
      { preset = 'auto', ...more } = sky ?? {},
      // A preset brings its own light.
      own =
        Object.keys(more).length ||
        (preset === 'auto' && Object.values(light).some((v) => v !== 1)),
      tile = (id, text, problem = false) => {
        $(id).querySelector('small').textContent = text
        $(id).classList.toggle('missing', problem)
      }
    tile(
      'settingsTab',
      world ? environments[world.climate] : tools.inLevel() ? 'Practice route' : 'Collectibles',
    )
    tile('playtestTab', tools.playtest.summary)
    tile('skyTab', own ? 'Custom' : preset === 'auto' ? 'Standard' : skies[preset].name)
    tile('audioTab', tools.track())
    tile('playerTab', tools.player.summary)
    tile('areasTab', String(tools.places() || 'None'))
    for (const { key, detail, problems } of rows)
      if (inWorld.has(pageOf[key])) tile(pageOf[key], detail, problems.length > 0)
  }
  function checklist(rows) {
    const problems = rows.flatMap((r) => r.problems)
    $('hubSummary').textContent = problems.length
      ? problems.length + (problems.length === 1 ? ' thing' : ' things') + ' to fix'
      : 'This ' + (isLevel() ? 'level' : 'world') + ' has everything it needs'
    $('hubSummary').className = problems.length ? 'summary missing' : 'summary done'
    // Only what still needs something. The rest is on its own page.
    const left = rows.filter(
      (r) => r.problems.length || (r.notes.length && (!pageOf[r.key] || r.key === 'bounds')),
    )
    $('checksTitle').hidden = !left.length
    $('checks').replaceChildren(
      ...left.map(({ key, label, detail, state, problems, notes }) => {
        const has = !/^(Missing|None|0 )/.test(detail)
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
          (actions[key] || pageOf[key]) &&
            node('button', {
              textContent: verbs[key]?.[+has] ?? 'Open',
              onclick: actions[key] ?? (() => open(pageOf[key])),
            }),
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
  $('groundHeight').onchange = () =>
    tools.reland(() => (getDraft().world.ground.height = clamp($('groundHeight').value, -50, 200)))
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
  setting('fallGround', (w, { checked }) => (w.falls.ground = checked))
  setting('fallWater', (w, { checked }) => (w.falls.water = checked))

  // The worlds that come with the game have all their pieces already, with names and hints in
  // the code.
  function ownPuzzle() {
    const pieces = tools.originals().filter((o) => o.kind === 'Puzzle piece')
    $('puzzleBox').hidden = !pieces.length
    $('puzzleState').className = 'summary done'
    $('puzzleState').textContent = pieces.length + ' puzzle pieces'
    $('pieceList').replaceChildren(
      ...pieces.map((o, i) =>
        node(
          'div',
          { className: 'item' + (tools.selected() === o.id ? ' on' : '') },
          node('button', { textContent: 'Piece ' + (i + 1), onclick: () => show(o.id) }),
        ),
      ),
    )
  }
  function puzzle() {
    const { puzzle } = getDraft(),
      pieces = of('Puzzle piece'),
      { detail, problems, notes } = checkWorld(getDraft()).find((r) => r.key === 'pieces')
    // There is nothing to say about a puzzle until it has a piece.
    $('puzzleBox').hidden = isLevel() || !(pieces.length || puzzle.reward || puzzle.name)
    $('puzzleName').value = puzzle.name
    $('puzzleReward').value = puzzle.reward ?? ''
    $('puzzleState').className = 'summary ' + (problems.length ? 'missing' : 'done')
    $('puzzleState').textContent = problems[0] ?? (pieces.length ? detail + ' pieces' : notes[0])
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
              render()
            },
          }),
        ),
      ),
    )
  }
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
    const { world } = getDraft(),
      rows = world ? check() : []
    glance(rows)
    tools.player.render()
    tools.playtest.render()
    $('puzzleFields').hidden = !world
    if (!world) return ownPuzzle()
    checklist(rows)
    settings()
    puzzle()
  }
  return { render, isMarker: (o) => !!markers[o?.kind] }
}
