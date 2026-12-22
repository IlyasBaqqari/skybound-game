/**
 * @deprecated Parts of this file are slated for removal.
 * Scope: ONLY the tests marked below, which cover choosing checks by path and result reuse.
 * Keep: every other test, plus the `affected` assertion in the first marked test.
 * Why: the code they test is being removed.
 * When: after the full check catches all five deliberate regressions (Plan 5, Step 6).
 * How: delete them alongside that code, then rerun the full check and the regressions.
 * Until then: don't extend these parts or use them for new work.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inventory } from './inventory.mjs'
import { coverage, evidence } from './evidence.mjs'
import { affected } from './state.mjs'
import { suites } from '../suites.mjs'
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
  assert.throws(() => inventory({ ...suites, game: [...suites.game, 'unsupported'] }))
})

// @deprecated part: choosing checks by path. See the note at the top of this file.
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
    assert.equal(planChecks([path], {}, {}).tier, 4, path)
  }
  assert.equal(planChecks(['src/worlds/solara-isles/new.js'], {}, {}).tier, 4)
  const original = { 'src/ui/instruments.js': 'a', 'src/worlds/saffron-rift/rift.js': 'b' }
  const plan = planChecks(Object.keys(original), original, original)
  for (const group of ['static', 'parity', 'refinements', 'game', 'delivery', 'performance'])
    assert(
      inventory().some((c) => plan.ids.includes(c.id) && c.groups.includes(group)),
      group,
    )
  assert.deepEqual(planChecks(['README.md'], {}, {}).ids, ['docs'])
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

// @deprecated part: choosing checks by path. See the note at the top of this file.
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

import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { checkpoint, eligible, fingerprint, invalidate, lookup, restore } from './cache.mjs'
import { root } from './state.mjs'
import { validateTrusted, assertPreserved } from './reference.mjs'

// @deprecated part: result reuse. See the note at the top of this file.
test('interrupted runs retain only completed, matching, intact checks', () => {
  const files = { 'tests/helpers/browser.mjs': 'a', 'src/main.js': 'b', 'README.md': 'c' }
  const report = {
    scope: 'development',
    inputs: { files },
    machine: { binary: 'browser', dependencies: 'modules' },
    reference: 'a',
  }
  const check = inventory().find((c) => c.id === 'replay')
  const id = Date.now() + '-' + randomUUID().slice(0, 8)
  check.dir = root + '/runs/' + id + '/evidence/replay'
  mkdirSync(check.dir, { recursive: true })
  mkdirSync(root + '/cache', { recursive: true })
  writeFileSync(check.dir + '/output.log', 'complete')
  check.metrics = { ticks: 1620 }
  report.comparisonBase = id
  check.key = fingerprint(report, check)
  assert.equal(lookup(check), undefined)
  assert.throws(() => checkpoint(id, check))
  check.status = 'passed'
  checkpoint(id, check)
  files['README.md'] = 'unrelated'
  assert.equal(check.key, fingerprint(report, check))
  const copy = { ...check, dir: check.dir + '-resumed' }
  restore(copy, lookup(check))
  assert.equal(copy.from, id)
  assert.deepEqual(coverage([copy], false), coverage([check], false))
  for (const name of ['tests/helpers/browser.mjs', 'src/main.js']) {
    const old = files[name]
    files[name] = 'changed'
    assert.notEqual(check.key, fingerprint(report, check))
    files[name] = old
  }
  for (const change of [{ machine: { binary: 'other' } }, { reference: 'other' }])
    assert.notEqual(check.key, fingerprint({ ...report, ...change }, check))
  assert.notEqual(check.key, fingerprint(report, { ...check, command: check.command + ' ticks' }))
  writeFileSync(check.dir + '/output.log', 'damaged')
  assert.equal(lookup(check), undefined)
  writeFileSync(root + '/cache/' + check.key + '.json', '{')
  assert.equal(lookup(check), undefined)
  invalidate(check.key)
  for (const c of inventory().filter((c) =>
    ['scenes', 'early', 'late', 'offline', 'build'].includes(c.id),
  ))
    assert(!eligible(report, c))
})

test('independent verification rejects lost suites and weakened assertions even on green results', () => {
  assert.throws(
    () =>
      validateTrusted(
        { original: inventory() },
        inventory()
          .slice(1)
          .map((c) => ({ ...c, status: 'passed', required: true })),
        true,
      ),
    /Missing trusted/,
  )
  assert.throws(() => assertPreserved('probe', 'start\nassert(ok)\nend', 'start\nend'), /removed/)
  assertPreserved('probe', 'start\nassert(ok)\nend', 'start\nassert(extra)\nassert(ok)\nend')
})
