import { contains } from '../worlds/shared/areas.js'
import { pieceCounts, rules, sizes } from '../worlds/format/format.js'

const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many)

// Changes Studio has kept for parts that the world's code doesn't build any more.
const lost = ({ changes }) => ({
  key: 'code',
  label: 'Built in code',
  detail: plural(changes.length, 'change') + ' not used',
  problems: [],
  notes: [
    'These are no longer in the code: ' +
      changes.map((c) => c.part).join(', ') +
      '. Their changes stay in the file.',
  ],
  state: 'note',
})

// What a world still needs. Problems should be fixed before players see it.
// Notes are only worth knowing.
// `landUnder` says how high the land is under a point, or nothing where there is none.
export function checkWorld(draft, landUnder = () => 0) {
  const { world, objects, routes, pois, puzzle } = draft
  const of = (kind) => objects.filter((o) => o.kind === kind)
  const rings = of('Collectible').length,
    pieces = of('Puzzle piece'),
    most = rules[world.rules]
  const row = (key, label, detail, problems = [], notes = []) => ({
    key,
    label,
    detail,
    problems,
    notes,
    state: problems.length ? 'missing' : notes.length ? 'note' : 'done',
  })
  const single = (key, label, why, note) => {
    const found = of(label)[0]
    return row(
      key,
      label,
      found ? 'Placed' : 'Missing',
      found ? [] : [why],
      found && note ? note(found) : [],
    )
  }
  // Something solid a short way down, whether that is land or a platform.
  const stands = (o) =>
    landUnder(o.x, o.z, o.y) !== null ||
    objects.some(
      (p) =>
        p.solid &&
        p.kind !== 'Terrain' &&
        p.kind !== 'Land' &&
        Math.hypot(p.x - o.x, p.z - o.z) < Math.max(p.w, p.d) / 2 &&
        p.y <= o.y + 1,
    )
  const rows = [
    single('start', 'Start', 'Place a start, so players know where they arrive.', (o) =>
      stands(o) ? [] : ['Nothing is under it yet, so players would fall.'],
    ),
    single('portal', 'Portal', 'Place a portal, so players can leave for the next world.'),
  ]

  const ringProblems = []
  if (!rings) ringProblems.push('Add some collectibles.')
  else if (rings < world.goal)
    ringProblems.push(
      'The goal is ' +
        world.goal +
        ', but there ' +
        (rings === 1 ? 'is' : 'are') +
        ' only ' +
        plural(rings, 'collectible') +
        '.',
    )
  if (rings > most) ringProblems.push('These rules allow ' + most + ' collectibles.')
  rows.push(
    row(
      'collectibles',
      'Collectibles',
      rings + ' of ' + most + ', goal ' + world.goal,
      ringProblems,
    ),
  )

  const count = pieces.length,
    wanted = pieceCounts.find((n) => n >= count) ?? pieceCounts.at(-1),
    pieceProblems = [],
    pieceNotes = []
  if (count && !pieceCounts.includes(count))
    pieceProblems.push(
      count > wanted
        ? 'A puzzle has at most ' + wanted + ' pieces.'
        : 'Add ' +
            plural(wanted - count, 'piece') +
            '. A puzzle has ' +
            pieceCounts.slice(0, -1).join(', ') +
            ' or ' +
            pieceCounts.at(-1) +
            '.',
    )
  if (!count && puzzle.reward) pieceProblems.push('The puzzle has a reward but no pieces.')
  if (!count) pieceNotes.push('No puzzle yet.')
  const silent = pieces.filter((o) => !o.hint).length
  if (count && silent) pieceNotes.push(plural(silent, 'piece has', 'pieces have') + ' no hint.')
  rows.push(
    row(
      'pieces',
      'Puzzle pieces',
      count ? count + ' of ' + wanted : 'None',
      pieceProblems,
      pieceNotes,
    ),
  )

  const owner = new Map(),
    routeProblems = []
  for (const route of routes) {
    if (route.steps.length < 2) routeProblems.push(route.name + ' needs at least two steps.')
    for (const { id } of route.steps) {
      const other = owner.get(id)
      if (other === route) routeProblems.push(route.name + ' uses ' + id + ' twice.')
      else if (other)
        routeProblems.push(
          route.name + ' and ' + other.name + ' both use ' + id + '. Use separate steps.',
        )
      owner.set(id, route)
    }
  }
  rows.push(
    row(
      'routes',
      'Routes',
      routes.length ? plural(routes.length, 'route') : 'None',
      routeProblems,
      routes.length ? [] : ['No routes yet. They give players something to race.'],
    ),
    row(
      'places',
      'Places',
      pois.length ? plural(pois.length, 'place') : 'None',
      [],
      pois.length ? [] : ['No named places yet, so the map has no labels.'],
    ),
  )

  const limit = sizes[world.size],
    outside = objects.filter((o) => Math.max(Math.abs(o.x), Math.abs(o.z)) > limit)
  if (outside.length)
    rows.push(
      row('outside', 'Out of bounds', plural(outside.length, 'item'), [
        plural(outside.length, 'item is', 'items are') + ' past the edge, where players can’t go.',
      ]),
    )
  if (draft.changes?.length) rows.push(lost(draft))
  return rows
}

// What a level still needs before it can be finished.
export function checkLevel(draft) {
  const { objects, routes, oob, world } = draft,
    steps = routes[0]?.steps ?? [],
    start = objects.find((o) => o.kind === 'Start'),
    saves = steps.filter((s, i) => s.checkpoint && i && i < steps.length - 1).length,
    covered = start && oob.some((zone) => contains(zone, start))
  const row = (key, label, detail, problems = [], note = '') => ({
    key,
    label,
    detail,
    problems,
    notes: note ? [note] : [],
    state: problems.length ? 'missing' : note ? 'note' : 'done',
  })
  const falls = [world.falls.ground && 'the ground', world.falls.water && 'water'].filter(Boolean)
  return [
    row(
      'start',
      'Start',
      !start ? 'Missing' : covered ? 'Inside an out of bounds area' : 'Placed',
      !start
        ? ['Place a start, so players know where they begin.']
        : covered
          ? ['Move the start or the area.']
          : [],
    ),
    row(
      'course',
      'Course',
      steps.length ? plural(steps.length, 'step') + ', ' + plural(saves, 'checkpoint') : 'None',
      steps.length > 1 ? [] : ['Add at least two steps. The last one is the finish.'],
    ),
    row(
      'collectibles',
      'Collectibles',
      String(objects.filter((o) => o.kind === 'Collectible').length || 'None'),
    ),
    row(
      'bounds',
      'Out of bounds',
      oob.length ? plural(oob.length, 'area') : 'None',
      [],
      oob.length || falls.length ? '' : 'Nothing sends players back when they fall.',
    ),
    ...(draft.changes?.length ? [lost(draft)] : []),
  ]
}
export const problemsIn = (draft) =>
  (draft.world.type === 'level' ? checkLevel : checkWorld)(draft).flatMap((r) => r.problems)
