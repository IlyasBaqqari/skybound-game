import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inventory, select } from './inventory.mjs'
import { coverage, evidence } from './evidence.mjs'
import { affected, read } from './state.mjs'
import { calibrate, compareScenes, assessPair } from './scenes.mjs'

test('release inventory retains variants and shared consumers', () => {
  const checks = inventory()
  assert.equal(checks.length, 45)
  assert.equal(new Set(checks.map((c) => c.command)).size, checks.length)
  const groups = (id) => checks.find((c) => c.id === id).groups
  assert.deepEqual(groups('progression'), ['game', 'isles', 'campaign'])
  assert.deepEqual(groups('wings'), ['game', 'campaign', 'refinements'])
  for (const timing of ['early', 'late']) {
    assert.equal(
      checks.find((c) => c.id === timing).command,
      'TIMING=' + timing + ' node tests/gameplay/course-test.mjs 24 25 13 26',
    )
  }
  const scripts = read('package.json').scripts
  assert.throws(() => inventory({ ...scripts, test: scripts.test + ' && unsupported' }))
})

test('selection covers committed, staged, unstaged, deleted and untracked paths', () => {
  const before = {
    files: { old: 'A', edit: 'B' },
    index: { staged: 'C' },
    committed: { commit: 'D' },
  }
  const after = {
    files: { new: 'A', edit: 'X', unknown: 'E' },
    index: { staged: 'Y' },
    committed: { commit: 'Z' },
  }
  assert.deepEqual(affected(before, after), ['commit', 'edit', 'new', 'old', 'staged', 'unknown'])
  for (const path of [
    'unknown',
    'tests/helpers/browser.mjs',
    'src/main.js',
    'src/worlds/shared/build.js',
    'src/player/charging.js',
    'src/levels/campaign.js',
  ]) {
    assert(select([path]).all, path)
  }
  assert(select(['src/worlds/solara-isles/new.js'], false, {}).all)
  const groups = select(['src/ui/instruments.js', 'src/worlds/saffron-rift/rift.js'])
  for (const group of ['static', 'parity', 'refinements', 'game', 'delivery', 'performance'])
    assert(groups[group])
  assert.deepEqual(Object.keys(select(['README.md'])), ['static'])
})

test('missing finishes, timing inputs or traversals cannot count as passes', () => {
  assert.throws(() => evidence('wings', ''))
  assert.throws(() => evidence('early', 'OK 24 1 2 3'))
  assert.throws(() => evidence('rift-traversal', '{"passed":358,"failed":[]}'))
  assert.throws(() => coverage([{ metrics: { finishes: Array(28).fill(1) } }], true), /finish IDs/)
})

test('performance uses matched runs, resources and retention', () => {
  const sample = {
    scenes: Array.from({ length: 3 }, () => ({
      median: 40,
      p95: 60,
      frames: 60,
      heap: 1e7,
      listeners: 100,
      calls: 77,
      loops: 1,
    })),
    cycles: Array.from({ length: 2 }, () =>
      Array.from({ length: 5 }, () => ({ heap: 2e7, listeners: 100, loops: 1, textures: 6 })),
    ),
  }
  const ref = calibrate(sample, sample)
  const slow = structuredClone(sample)
  slow.scenes[0].median += 50
  const initial = compareScenes(ref, slow)
  assert.equal(assessPair(ref, initial, sample, slow).status, 'failed')
  assert.equal(assessPair(ref, initial, slow, slow).status, 'inconclusive')
  assert.equal(assessPair(ref, initial, sample, sample).status, 'passed')
  slow.cycles[1][4].heap += 1e6
  assert(compareScenes(ref, slow).some((item) => item.key === 'return growth'))
  for (const key of ['listeners', 'loops', 'textures']) {
    const leak = structuredClone(sample)
    leak.cycles[0][0][key]++
    assert.throws(() => compareScenes(ref, leak), new RegExp(key))
  }
})

import { planChecks } from './selection.mjs'
import { revisionInputs } from './state.mjs'

test('Phase 4 combines docs, schema and first launch without gameplay', () => {
  const before = revisionInputs('7593ac2')
  const after = revisionInputs('ffc558d')
  const plan = planChecks(affected(before, after), before.files, after.files)
  assert.equal(plan.tier, 1)
  assert.deepEqual(plan.ids.sort(), ['build', 'docs', 'first-run-bundle', 'install', 'schema'])
})

test('risk follows consumers and combines requirements', () => {
  const hud = 'src/ui/instruments.js',
    course = 'src/levels/foothills.js'
  const gear = 'src/cosmetics/patterns/isles.js',
    world = 'src/worlds/solara-isles/brasa.js'
  const files = Object.fromEntries([hud, course, world, gear].map((p) => [p, 'old']))
  const plan = (...paths) => planChecks(paths, files, files)
  assert.deepEqual(plan('README.md').ids, ['docs'])
  assert.equal(plan(hud).tier, 2)
  assert.equal(plan(course).tier, 3)
  for (const id of [
    'docs',
    'replay',
    'build',
    'first-run-bundle',
    'scenes',
    'mobile-hud',
    'course-test',
    'progression',
    'gates',
  ])
    assert(plan('README.md', hud, course).ids.includes(id), id)
  assert(plan(world).ids.includes('world-views'))
  assert(plan(gear).ids.includes('fabrics'))
  for (const path of [
    'src/player/readme.md',
    'tests/helpers/browser.mjs',
    'tests/verify/evidence.mjs',
    'mystery',
    'src/levels/layout.js',
    'src/worlds/shared/build.js',
    'src/core/simulation.js',
    'styles/unknown.css',
  ])
    assert.equal(plan(path).tier, 4, path)
  assert.equal(planChecks([hud], files, {}).tier, 4)
  assert.throws(() => plan(), /scope/)
})
