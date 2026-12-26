// The full check. Tests decide whether the game works. Everything else is compared with
// another version, normally published main, and reported.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { limitMessage, minutes } from '../limit.mjs'
import { suites } from '../suites.mjs'
import { compare, judge, verdict } from './compare.mjs'
import { pool, run, serve } from './processes.mjs'
import { changed, checkout, git, inputs, published, read, root, save } from './state.mjs'

const { values: args } = parseArgs({
  options: {
    base: { type: 'string' },
    only: { type: 'string' },
    same: { type: 'boolean' },
    report: { type: 'boolean' },
  },
})
// These record what the game does, so two versions can be compared.
const probes = {
  replay: 'node tests/parity/replay.mjs',
  scenes: 'node tests/parity/scenes.mjs',
  'world-views': 'node tests/worlds/world-views.mjs',
  fabrics: 'node tests/parity/fabrics.mjs',
}
const alone = 'node tests/ui/dev-tools.mjs'
const usesBuild = ({ command }) => /tests\/bundle|dist\//.test(command)

// "TIMING=early node tests/gameplay/course-test.mjs 24" becomes early-course-test.
const idOf = (command) =>
  command
    .split(' ')
    .filter((word) => !/^(npm|run|node|--test|\d+)$/.test(word))
    .map((word) => word.replace(/^dist\/.*/, 'dist').replace(/^.*[/=]/, ''))
    .map((word) => word.replace(/\.\w+$/, '').replace(':', '-'))
    .join('-')

const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')

const lines = []
function say(line) {
  console.log(line)
  lines.push(line)
}

async function verify() {
  const started = Date.now()
  const dir = root + '/runs/' + started
  const before = inputs()
  const base = git('rev-parse', '--verify', (args.base || published()) + '^{commit}').trim()
  checkout(base, dir + '/old/game')

  // Each command once, however many suites list it. The slowest go first.
  const commands = [
    ...Object.values(probes),
    ...suites.extra,
    ...Object.values(suites).flat(),
    alone,
  ]
  const all = [...new Set(commands)].map((command) => ({ id: idOf(command), command }))
  if (git('diff', '--name-only', base, '--', 'package.json', 'package-lock.json')) {
    // Prove that the lockfile installs and builds from nothing.
    const clean = dir + '/install/game'
    for (const path of Object.keys(before.files))
      if (/^(src|styles|assets)\/|^(index\.html|package.*\.json|vite\.config\.js)$/.test(path))
        cpSync(path, clean + '/' + path)
    const command = 'cd ' + clean + ' && npm ci --no-audit --no-fund && npm run build'
    all.push({ id: 'install', command })
  }
  const names = [...all.map(({ id }) => id), 'frames']
  const wanted = args.only?.split(',') ?? names
  const unknown = wanted.find((id) => !names.includes(id))
  if (unknown) throw Error('No check called ' + unknown + '. Choose from ' + names.join(', '))
  const picked = all.filter(({ id }) => wanted.includes(id))

  const abort = new AbortController()
  const { signal } = abort
  const timer = setTimeout(() => abort.abort(limitMessage), minutes * 60000)
  const failures = [],
    times = {},
    recorded = new Set(),
    servers = []
  let unsure,
    built,
    differing = 0,
    uncompared = 0

  async function check({ id, command }) {
    if (signal.aborted) return
    const start = Date.now()
    const error = await run(command, dir + '/' + id, { signal, port: servers[0].port })
    times[id] = Math.round((Date.now() - start) / 1000)
    if (error) failures.push(id + ' · ' + error + '\n    ' + dir + '/' + id + '/output.log')
    else recorded.add(id)
  }
  // The old version only records, so nothing it does can fail the check.
  async function record(id, command) {
    const options = { signal, port: servers[1].port, SKYBOUND_RECORD: '1' }
    if (!(await run(command, dir + '/old/' + id, options))) recorded.add('old ' + id)
  }

  function differences(id) {
    if (!recorded.has(id)) return
    if (!recorded.has('old ' + id)) {
      say('  ' + id + ' · not compared, it doesn’t run on the old version')
      uncompared++
      if (args.same) unsure = id + ' was not compared'
      return
    }
    const found = compare(dir + '/old/' + id, dir + '/' + id)
    differing += found.length
    say('  ' + id + ' · ' + (found.length ? plural(found.length, 'difference') : 'no differences'))
    for (const line of found.slice(0, 6)) say('    ' + line)
    if (found.length > 6) say('    and ' + (found.length - 6) + ' more')
    if (args.same && found.length) failures.push(id + ' · differs, with --same')
  }

  async function frames() {
    const command = probes.scenes + ' frames'
    const rounds = []
    let result
    for (const round of [1, 2]) {
      const samples = [[], []]
      for (const n of [1, 2])
        for (const side of [1, 0]) {
          const out = dir + '/frames/' + [round, n, side ? 'old' : 'new'].join('-')
          const error = await run(command, out, { signal, port: servers[side].port })
          if (signal.aborted) return
          if (!error) samples[side].push(read(out + '/frames.json'))
          else if (!side) return failures.push('frames · ' + error + '\n    ' + out + '/output.log')
        }
      if (samples[1].length < 2) {
        uncompared++
        if (args.same) unsure = 'frame times were not compared'
        return say('Frame times · not compared, they don’t run on the old version')
      }
      rounds.push(judge(samples[1], samples[0]))
      result = verdict(...rounds)
      if (result !== 'repeat') break
    }
    say('Frame times · ' + result)
    const { slow, noisy, rows } = rounds.at(-1)
    for (const row of rows) say('  ' + row)
    if (result === 'failed') failures.push('frames · slower: ' + slow.join(', '))
    if (result === 'inconclusive')
      unsure = 'frame times varied too much: ' + [...rounds[0].slow, ...slow, ...noisy].join(', ')
  }

  try {
    servers.push(await serve('.', dir + '/cache'))
    servers.push(await serve(dir + '/old/game', dir + '/old/cache'))
    // Vite's own handler would exit before the tests are stopped.
    for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP'])
      process.removeAllListeners(name).on(name, () => abort.abort(name))
    // Bundle tests read dist, so they need this exact build.
    if (picked.some(usesBuild) || wanted.includes('build')) {
      rmSync('dist', { recursive: true, force: true })
      await check(all.find(({ id }) => id === 'build'))
      if (recorded.has('build')) built = readFileSync('dist/index.html', 'utf8')
    }
    const together = picked.filter(
      (test) => test.id !== 'build' && test.command !== alone && (built || !usesBuild(test)),
    )
    const compared = together.filter(({ id }) => probes[id])
    await pool(
      [
        ...compared.map(
          ({ id, command }) =>
            () =>
              record(id, command),
        ),
        ...together.map((test) => () => check(test)),
      ],
      3,
    )
    // This one starts its own servers and times out next to others.
    for (const test of picked) if (test.command === alone) await check(test)

    const ran = Object.keys(times).length
    say('Tests · ' + (ran - failures.length) + ' passed, ' + failures.length + ' failed')
    if (compared.length) say('Compared with ' + base.slice(0, 8))
    for (const { id } of compared) differences(id)
    if (wanted.includes('frames')) await frames()
  } finally {
    clearTimeout(timer)
    await Promise.all(servers.map((server) => server.close()))
  }

  const removed = git('diff', '-U0', base, '--', 'tests').match(/^(--- a|-(?!--)).*/gm)
  const counts = git('diff', '--numstat', base, '--', 'tests').match(/(?<=^\d+\t)[1-9].*/gm)
  if (counts) {
    writeFileSync(dir + '/removed-test-lines.txt', removed.join('\n') + '\n')
    say('Test lines changed or removed · ' + dir + '/removed-test-lines.txt')
    for (const count of counts) say('  ' + count.replace('\t', ' in '))
  }

  if (signal.aborted) failures.push(String(signal.reason))
  const after = inputs()
  const edits = changed(before, after)
  if (before.commit !== after.commit) edits.push('the commit')
  if (built && (!existsSync('dist') || readFileSync('dist/index.html', 'utf8') !== built))
    edits.push('dist/index.html')
  if (edits.length) failures.push('Files changed during the run · ' + edits.slice(0, 5).join(', '))

  // A pass that still needs someone to look says so.
  const review = [
    differing && plural(differing, 'difference'),
    uncompared && plural(uncompared, 'check') + ' not compared',
  ].filter(Boolean)
  const passed = 'PASSED' + (review.length ? ', REVIEW ' + review.join(' and ').toUpperCase() : '')
  const result = failures.length ? 'FAILED' : unsure ? 'INCONCLUSIVE' : passed
  for (const failure of failures) say('FAILED ' + failure)
  if (unsure) say('INCONCLUSIVE ' + unsure)
  const seconds = Math.round((Date.now() - started) / 1000)
  const time = Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'
  const scope = args.only ? 'Only ' + args.only : 'Full check'
  say(scope + ' of ' + before.commit.slice(0, 8) + ' · ' + result + ' in ' + time)
  save(root + '/last.json', { result, seconds, base, times, lines, inputs: before })
  if (!result.startsWith('PASSED')) process.exitCode = 1
}

function report() {
  const last = read(root + '/last.json')
  console.log(last.lines.join('\n'))
  const now = inputs()
  if (!last.result.startsWith('PASSED')) process.exitCode = 1
  if (last.inputs.commit === now.commit && !changed(last.inputs, now).length) return
  console.log('STALE · files have changed since')
  process.exitCode = 1
}

// Two runs in one folder would overwrite each other's build.
function lock() {
  const file = root + '/lock'
  mkdirSync(root, { recursive: true })
  try {
    process.kill(Number(readFileSync(file, 'utf8')), 0)
  } catch {
    writeFileSync(file, String(process.pid))
    process.on('exit', () => rmSync(file, { force: true }))
    return
  }
  throw Error('Another full check is running in this folder')
}

try {
  if (args.report) report()
  else {
    lock()
    await verify()
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
