import assert from 'node:assert/strict'
import { suites } from '../suites.mjs'

// Expand only the simple commands used here. Never drop an unfamiliar option or timing variant.
export function inventory(lists = suites) {
  const checks = new Map()
  function add(id, group, command) {
    const old = checks.get(id)
    if (old) {
      assert.equal(old.command, command, 'Conflicting invocations for ' + id)
      old.groups.push(group)
    } else checks.set(id, { id, groups: [group], command })
  }
  function expand(name, group) {
    for (const command of lists[name]) {
      const match = command.match(
        /^(?:TIMING=(early|late) )?node tests\/\w+\/([\w-]+)\.mjs(?: \d+)*$/,
      )
      assert(match, 'Review unsupported release command ' + command)
      add(match[1] || match[2], group, command)
    }
  }
  add('lint', 'static', 'npm run lint')
  add('format', 'static', 'npm run format:check')
  for (const id of ['replay', 'world-views', 'fabrics', 'scenes']) {
    add(
      id,
      id === 'scenes' ? 'performance' : 'parity',
      'node tests/' + (id === 'world-views' ? 'worlds/' : 'parity/') + id + '.mjs',
    )
  }
  for (const name of ['game', 'isles', 'campaign', 'chains', 'refinements']) expand(name, name)
  add('drive', 'game', 'node tests/worlds/drive.mjs')
  add('build', 'delivery', 'npm run build')
  expand('bundle', 'delivery')
  for (const id of ['offline', 'smoke']) add(id, 'delivery', 'node tests/bundle/' + id + '.mjs')
  return [...checks.values()]
}

export function changes(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((path) => before[path] !== after[path])
    .sort()
}
