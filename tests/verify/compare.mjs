import { existsSync, readFileSync, readdirSync } from 'node:fs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const show = (value) => {
  const text = JSON.stringify(value) ?? 'nothing'
  return text.length > 40 ? text.slice(0, 37) + '…' : text
}

// List each value that differs between two JSON documents.
function leaves(before, after, path, found) {
  if (before && after && typeof before === 'object' && typeof after === 'object') {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)]))
      leaves(before[key], after[key], [...path, key], found)
    return
  }
  const key = path.at(-1)
  // These repeat the images and collectibles compared on their own.
  if (key === 'png' || key === 'collectibles') return
  // Memory in MB, which varies slightly from run to run.
  if (['heap', 'growth'].includes(key) && Math.abs(before - after) < 0.13) return
  if (!same(before, after)) found.push(path.join(' ') + ' ' + show(before) + ' → ' + show(after))
}

function ticks(before, after) {
  const rows = [before, after].map((text) => text.split('\n').map((line) => JSON.parse(line)))
  const [a, b] = rows
  const length = Math.max(a.length, b.length)
  const differ = Array.from({ length }, (_, i) => i).filter((i) => !same(a[i], b[i]))
  if (!differ.length) return []
  const found = []
  leaves(a[differ[0]], b[differ[0]], [], found)
  return [differ.length + ' of ' + length + ' ticks, first at ' + differ[0] + ' · ' + found[0]]
}

// What one probe recorded for two versions, as a list of differences.
export function compare(before, after) {
  const recorded = (dir) => readdirSync(dir).filter((name) => /\.(jsonl?|png)$/.test(name))
  const names = [...new Set([...recorded(before), ...recorded(after)])].sort()
  return names.flatMap((name) => {
    const paths = [before + '/' + name, after + '/' + name]
    const missing = paths.findIndex((path) => !existsSync(path))
    if (missing >= 0) return [name + (missing ? ' missing' : ' new')]
    const [a, b] = paths.map((path) => readFileSync(path))
    if (a.equals(b)) return []
    if (name.endsWith('.png')) return [name + ' looks different']
    let found = []
    if (name.endsWith('.jsonl')) found = ticks(a.toString(), b.toString())
    else leaves(JSON.parse(a), JSON.parse(b), [], found)
    return found.map((line) => name.split('.')[0] + ' · ' + line)
  })
}

// Compare frame times from several alternating samples of each version. Only a gap between
// every sample counts as slow. A version that disagrees with itself can't be judged.
export function judge(before, after) {
  const limit = (ms) => Math.max(ms * 1.1, ms + 0.05)
  const slow = [],
    noisy = [],
    rows = []
  for (const scene of Object.keys(before[0]))
    for (const kind of Object.keys(before[0][scene])) {
      const [a, b] = [before, after].map((list) => list.map((sample) => sample[scene][kind]))
      const key = scene + ' ' + kind
      if (Math.min(...b) > limit(Math.max(...a))) slow.push(key)
      else if ([a, b].some((list) => Math.max(...list) > limit(Math.min(...list)))) noisy.push(key)
      const [from, to] = [a, b].map((list) => Math.min(...list).toFixed(2))
      rows.push(key + ' ' + from + ' → ' + to + ' ms')
    }
  return { slow, noisy, rows }
}

// A slowdown has to show up again in a second round. One that doesn't, or a noisy second
// round, proves nothing either way.
export function verdict(first, second) {
  if (!first.slow.length && !first.noisy.length) return 'passed'
  if (!second) return 'repeat'
  if (first.slow.some((key) => second.slow.includes(key))) return 'failed'
  if (first.slow.length || second.slow.length || second.noisy.length) return 'inconclusive'
  return 'passed'
}
