import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Expand only the simple commands used here. Never drop an unfamiliar option or timing variant.
export function inventory(scripts = JSON.parse(readFileSync('package.json')).scripts) {
  const checks = new Map()
  function add(id, group, command) {
    const old = checks.get(id)
    if (old) {
      assert.equal(old.command, command, 'Conflicting invocations for ' + id)
      old.groups.push(group)
    } else checks.set(id, { id, groups: [group], command })
  }
  function expand(name, group) {
    for (const command of scripts[name].split(' && ')) {
      if (command === 'npm run test:isles') expand('test:isles', group)
      else {
        const match = command.match(
          /^(?:TIMING=(early|late) )?node tests\/\w+\/([\w-]+)\.mjs(?: \d+)*$/,
        )
        assert(match, 'Review unsupported release command ' + command)
        add(match[1] || match[2], group, command)
      }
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
  for (const name of ['test', 'test:isles', 'test:campaign', 'test:chains', 'test:refinements'])
    expand(name, name.split(':')[1] || 'game')
  add('drive', 'game', 'node tests/worlds/drive.mjs')
  add('build', 'delivery', 'npm run build')
  expand('test:bundle', 'delivery')
  for (const id of ['offline', 'smoke']) add(id, 'delivery', 'node tests/bundle/' + id + '.mjs')
  return [...checks.values()]
}

export function changes(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((path) => before[path] !== after[path])
    .sort()
}

// Map consumers too. Shared code, new paths and ambiguous edits fall through to everything.
export function select(paths, full = false, original) {
  const reasons = new Map()
  function include(reason, groups) {
    for (const group of groups.split(' ')) {
      if (!reasons.has(group)) reasons.set(group, new Set())
      reasons.get(group).add(reason)
    }
  }
  include('always', 'static')
  if (full) include('release', 'all')
  if (!paths.length) include('unchanged', 'parity')
  for (const path of paths) {
    if (/^(README\.md|AGENTS\.md|documentation\/.+\.md)$/.test(path)) continue
    if (original && !Object.hasOwn(original, path)) include('unmapped addition', 'all')
    else if (/^src\/ui\/(instruments|radar|map)\.js$/.test(path))
      include('HUD', 'parity refinements')
    else if (/^src\/worlds\/(highland-park|saffron-rift|solara-isles)\/[\w-]+\.js$/.test(path))
      include('worlds and travel', 'game parity performance refinements delivery')
    else if (/^src\/cosmetics\/patterns\/[\w-]+\.js$/.test(path))
      include('gear and rewards', 'game campaign parity performance delivery')
    else include('shared or uncertain', 'all')
  }
  return Object.fromEntries([...reasons].map(([key, value]) => [key, [...value]]))
}
