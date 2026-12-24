import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inventory } from './inventory.mjs'
import { coverage, evidence } from './evidence.mjs'
import { affected } from './state.mjs'
import { suites } from '../suites.mjs'
import { calibrate, compareScenes, assessPair } from './scenes.mjs'
import { extras } from './selection.mjs'
import { validateTrusted, assertPreserved } from './reference.mjs'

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

test('changes cover committed, staged, unstaged, deleted and untracked paths', () => {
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
})

test('the full check adds extra checks only when a change could affect them', () => {
  const ids = (...paths) => extras(paths).map((c) => c.id)
  assert.deepEqual(ids(), [])
  assert.deepEqual(ids('src/main.js'), [])
  assert.deepEqual(ids('README.md', 'src/main.js'), ['docs'])
  assert.deepEqual(ids('package-lock.json'), ['install'])
  assert.deepEqual(ids('tests/gameplay/physics.mjs'), ['install'])
  assert.deepEqual(ids('tests/verify/evidence.mjs'), ['install', 'tooling'])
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

test('independent verification rejects lost suites and weakened assertions even on green results', () => {
  assert.throws(
    () =>
      validateTrusted(
        { original: inventory() },
        inventory()
          .slice(1)
          .map((c) => ({ ...c, status: 'passed', required: true })),
      ),
    /Missing trusted/,
  )
  assert.throws(() => assertPreserved('probe', 'start\nassert(ok)\nend', 'start\nend'), /removed/)
  assertPreserved('probe', 'start\nassert(ok)\nend', 'start\nassert(extra)\nassert(ok)\nend')
})
