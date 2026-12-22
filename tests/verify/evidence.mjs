import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { read, sha } from './state.mjs'

const worlds = ['highland-park', 'saffron-rift', 'solara-isles']
function same(label, expected, actual) {
  if (JSON.stringify(expected) !== JSON.stringify(actual))
    throw Error(
      label + ' expected ' + JSON.stringify(expected) + ' actual ' + JSON.stringify(actual),
    )
}

function image(dir, reference, file) {
  const bytes = readFileSync(dir + '/' + file)
  assert(bytes.length > 8 && bytes.toString('ascii', 1, 4) === 'PNG', file + ' missing PNG')
  if (reference) {
    const expected = readFileSync(reference + '/' + file)
    if (!expected.equals(bytes)) same(file, sha(expected), sha(bytes))
  }
}

function rows(label, expected, actual) {
  for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
    if (JSON.stringify(expected[i]) === JSON.stringify(actual[i])) continue
    const a = expected[i],
      b = actual[i]
    if (Array.isArray(a) && Array.isArray(b)) {
      const field = a.findIndex((v, k) => JSON.stringify(v) !== JSON.stringify(b[k]))
      if (field >= 0) same(label + ' ' + i + ' field ' + field, a[field], b[field])
    }
    same(label + ' ' + i, a, b)
  }
}

// Also inspect partial files on child failure so the first diagnostic survives a short capture.
export function parity(id, dir, reference, partial = false) {
  const present = (file) => !partial || existsSync(dir + '/' + file)
  if (id === 'replay') {
    let ticks = 0
    for (const name of ['jump', 'kick', 'dash', 'flight']) {
      const file = name + '.jsonl'
      if (!present(file)) continue
      const load = (path) =>
        readFileSync(path + '/' + file, 'utf8')
          .split('\n')
          .map((line) => JSON.parse(line))
      const trace = load(dir)
      if (reference) rows(name + ' tick', load(reference), trace)
      same(name + ' ticks', name === 'flight' ? 900 : 240, trace.length)
      ticks += trace.length
    }
    const images = ['flight.png', 'map.png', 'charge.png'].filter(present)
    for (const file of images) image(dir, reference, file)
    return { ticks, images: images.length }
  }
  if (id === 'world-views') {
    let collectibles = 0
    for (const world of worlds) {
      const file = world + '.json'
      if (!present(file)) continue
      const items = read(dir + '/' + file)
      if (reference) rows(world + ' item', read(reference + '/' + file), items)
      collectibles += items.length
      if (present(world + '.png')) image(dir, reference, world + '.png')
    }
    if (reference && present('views.json')) {
      for (const world of worlds) {
        const expected = read(reference + '/views.json')[world],
          actual = read(dir + '/views.json')[world]
        for (const key of Object.keys(expected)) same(world + ' ' + key, expected[key], actual[key])
      }
    }
    if (!partial) same('collectibles', 1100, collectibles)
    return { images: worlds.length, collectibles }
  }
  if (id === 'fabrics' && present('prints.json')) {
    const prints = read(dir + '/prints.json')
    if (reference) {
      const expected = read(reference + '/prints.json')
      for (const [name, hash] of Object.entries(expected))
        same('texture ' + name, hash, prints[name])
    }
    same('textures', 81, Object.keys(prints).length)
    return { textures: Object.keys(prints).length }
  }
}

const sorted = (ids) => [...new Set(ids)].sort((a, b) => a - b)
export function evidence(id, log) {
  if (['course-test', 'early', 'late'].includes(id)) {
    const cases = [...log.matchAll(/^OK (\d+) \d+ \d+ \d+$/gm)].map((m) => Number(m[1]))
    if (id === 'course-test') {
      same('course cases', 24, cases.length)
      same('unique courses', 24, sorted(cases).length)
      return { finishes: cases, courses: cases.length }
    }
    same(id + ' chains', [24, 25, 13, 26], cases)
    return { timing: cases.length }
  }
  if (id === 'wings') {
    const flights = JSON.parse(log.match(/^Flight finishes (.+)$/m)?.[1] || '[]')
    const finishes = sorted(flights.map((row) => row[0]))
    same('flight courses', [11, 27, 28], finishes)
    same('flight cases', 7, flights.length)
    return { finishes }
  }
  if (id === 'progression') {
    const ids = [...log.matchAll(/^(?:First )?Tidal Lift \{ id: (\d+), time: [\d.]+ \}$/gm)].map(
      (m) => Number(m[1]),
    )
    same('Tidal Lift fresh and returning', [16, 16], ids)
    return { finishes: sorted(ids) }
  }
  if (id.endsWith('-traversal')) {
    const { passed, failed } = JSON.parse(log.match(/^\{"passed":.+$/m)?.[0] || '{}')
    same(id + ' failures', [], failed)
    same(id, id === 'rift-traversal' ? 359 : 1286, passed)
    return { traversals: passed }
  }
  if (id === 'mobile-hud') {
    const states = Number(log.match(/^0 failures across (\d+) mobile states/m)?.[1])
    same('mobile HUD', 154, states)
    return { states }
  }
  return {}
}
export function coverage(checks, full) {
  const totals = { finishes: [] }
  for (const { metrics } of checks) {
    for (const [key, value] of Object.entries(metrics || {})) {
      if (key === 'finishes') totals.finishes = sorted(totals.finishes.concat(value))
      else totals[key] = (totals[key] || 0) + value
    }
  }
  if (full) {
    same(
      'finish IDs',
      Array.from({ length: 28 }, (_, i) => i + 1),
      totals.finishes,
    )
    for (const [key, count] of Object.entries({
      ticks: 1620,
      images: 6,
      collectibles: 1100,
      traversals: 1645,
      courses: 24,
      timing: 8,
      states: 154,
      textures: 81,
    }))
      same(key, count, totals[key])
  }
  return totals
}
