import { inventory } from './inventory.mjs'

export const extra = [
  ['docs', 'node tests/verify/docs.mjs'],
  ['schema', 'node tests/verify/workflow.mjs'],
  ['install', 'npm ci --no-audit --no-fund'],
  ['tooling', 'node --test tests/verify/verify.test.mjs'],
].map(([id, command]) => ({ id, command, groups: ['infrastructure'] }))

const documentation = /^(README\.md|AGENTS\.md|documentation\/.+\.md)$/
const workflow = '.github/workflows/standalone.yml'
const visuals =
  /^(styles\/[\w-]+\.css|assets\/icons\/[\w-]+\.svg|src\/ui\/(instruments|radar|map)\.js)$/
const courses = /^src\/levels\/(foothills|flight-school|sky-races|relays)\.js$/
const worlds = /^src\/worlds\/(highland-park|saffron-rift|solara-isles)\/[\w-]+\.js$/
const gear = /^src\/cosmetics\/patterns\/[\w-]+\.js$/

export function planChecks(paths, before, after, full = false) {
  if (!paths.length && !full)
    throw Error('Empty scope. Supply --base <starting commit> or run verify:full -- --fresh.')
  const checks = inventory()
  const selected = new Set(),
    reasons = new Set()
  let tier = 0
  function add(level, reason, ...ids) {
    tier = Math.max(tier, level)
    reasons.add(reason)
    for (const id of ids) selected.add(id)
  }
  const group = (name) => checks.filter((c) => c.groups.includes(name)).map((c) => c.id)
  if (full) add(4, 'release')
  for (const path of paths) {
    const consumers = checks.filter(
      (c) =>
        c.command.split(' ').includes(path) &&
        !c.groups.some((g) => ['parity', 'performance'].includes(g)),
    )
    if (documentation.test(path)) add(0, 'documentation', 'docs')
    else if (path === workflow || path === 'tests/bundle/first-run-bundle.mjs') {
      add(1, 'standalone workflow', 'install', 'build', 'first-run-bundle')
      if (path === workflow && Object.hasOwn(after, path)) add(1, 'workflow schema', 'schema')
    } else if (path.startsWith('tests/verify/')) {
      add(4, 'verification runner', 'tooling', 'install')
    } else if (path === 'dist/index.html') {
      add(1, 'standalone bytes', 'build', 'first-run-bundle')
    } else if (!Object.hasOwn(before, path) || !Object.hasOwn(after, path)) {
      add(4, 'unmapped addition or deletion')
    } else if (path.startsWith('tests/') && consumers.length) {
      add(
        1,
        'test consumers',
        'install',
        'build',
        'first-run-bundle',
        ...consumers.map((c) => c.id),
      )
    } else if (visuals.test(path)) {
      add(2, 'HUD and touch', 'replay', 'lesson-layout', ...group('refinements'))
      if (/wardrobe|reward|gear/.test(path)) add(2, 'equipment', 'gear', 'outfits', 'fabrics')
    } else if (gear.test(path)) {
      add(
        2,
        'gear and rewards',
        'fabrics',
        'gear',
        'outfits',
        'reward-check',
        'replay',
        'mobile-hud',
      )
    } else if (courses.test(path)) {
      add(
        3,
        'course and progression',
        'replay',
        ...group('campaign'),
        ...group('chains'),
        'level-pickups',
        'reset',
      )
    } else if (worlds.test(path)) {
      add(
        3,
        'worlds and travel',
        'replay',
        'world-views',
        ...group('game'),
        ...group('refinements'),
        ...group('delivery'),
      )
    } else add(4, 'shared or uncertain')
  }
  if (tier >= 2)
    add(tier, 'runtime cost and delivery', 'lint', 'format', 'build', 'first-run-bundle', 'scenes')
  if (tier === 4) for (const c of checks) selected.add(c.id)
  for (const id of selected)
    if (![...checks, ...extra].some((c) => c.id === id)) throw Error('Missing check ' + id)
  return { tier, ids: [...selected], reasons: [...reasons] }
}
