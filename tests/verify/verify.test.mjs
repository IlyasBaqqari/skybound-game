import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compare, judge, verdict } from './compare.mjs'

test('comparison lists what differs and ignores what matches', () => {
  const root = mkdtempSync(join(tmpdir(), 'skybound-compare-'))
  const write = (side, files) => {
    mkdirSync(join(root, side))
    for (const [name, data] of Object.entries(files)) writeFileSync(join(root, side, name), data)
    return join(root, side)
  }
  const old = write('old', {
    'jump.jsonl': '{"vy":1}\n{"vy":2}\n{"vy":3}',
    'map.png': 'one',
    'scenes.json': '{"calls":89,"heap":12.1}',
    'output.log': 'old',
  })
  const now = write('new', {
    'jump.jsonl': '{"vy":1}\n{"vy":5}\n{"vy":6}',
    'map.png': 'two',
    'scenes.json': '{"calls":90,"heap":12.2}',
    'output.log': 'new',
  })
  assert.deepEqual(compare(old, old), [])
  assert.deepEqual(compare(old, now), [
    'jump · 2 of 3 ticks, first at 1 · vy 2 → 5',
    'map.png looks different',
    'scenes · calls 89 → 90',
  ])
})

test('frame times fail only on a slowdown that repeats, and noise never passes', () => {
  const sample = (ms) => ({ Sprint: { whole: ms } })
  const round = (before, after) => judge(before.map(sample), after.map(sample))
  const clean = round([100, 102], [101, 103])
  const slow = round([100, 102], [120, 125])
  const noisy = round([100, 140], [101, 103])
  assert.equal(verdict(clean), 'passed')
  assert.equal(verdict(slow), 'repeat')
  assert.equal(verdict(noisy), 'repeat')
  assert.equal(verdict(slow, slow), 'failed')
  assert.equal(verdict(slow, clean), 'inconclusive')
  assert.equal(verdict(noisy, slow), 'inconclusive')
  assert.equal(verdict(noisy, noisy), 'inconclusive')
  assert.equal(verdict(noisy, clean), 'passed')
})
