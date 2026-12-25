// Prove that the full check catches planted faults and ignores harmless test edits.
// Works in a throwaway copy, so this folder and its results are never touched.
import { execFileSync, spawn } from 'node:child_process'
import { constants, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { git } from './state.mjs'

const copy = mkdtempSync(tmpdir() + '/skybound-controls-')
const inCopy = (...args) => git('-C', copy, ...args)
const commit = (message) => {
  inCopy('add', '-A')
  inCopy('-c', 'user.name=x', '-c', 'user.email=x', 'commit', '-qm', message, '--allow-empty')
}
const listed = git('ls-files', '-coz', '--exclude-standard').split('\0').filter(Boolean)
for (const path of [...listed, 'node_modules', '.playwright'])
  cpSync(path, copy + '/' + path, {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE,
  })
inCopy('init', '-q')
commit('start')

function edit(path, from, to) {
  const before = readFileSync(copy + '/' + path, 'utf8')
  assert.ok(before.includes(from), path + ' no longer contains ' + from)
  writeFileSync(
    copy + '/' + path,
    before.replace(from, () => to),
  )
}
const append = (path, text) => writeFileSync(copy + '/' + path, text, { flag: 'a' })

async function control(name, options, plant, expected, during) {
  if (process.argv[2] && !process.argv[2].split(',').includes(name)) return
  await plant()
  const child = spawn(process.execPath, ['tests/verify/run.mjs', '--base', 'HEAD', ...options], {
    cwd: copy,
  })
  let output = ''
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => (output += data))
  if (during) setTimeout(() => during(child), 5000)
  await new Promise((done) => child.once('close', done))
  for (const pattern of expected) assert.match(output, pattern, name + '\n' + output)
  assert.equal(child.exitCode, / · PASSED.* in /.test(output) ? 0 : 1, name)
  const left = execFileSync('ps', ['-axo', 'command'], { encoding: 'utf8' })
  assert.ok(!left.includes(copy), name + ' left something running')
  console.log(name + ' ✓ ' + output.match(expected[0])[0])
  inCopy('reset', '-q', '--hard')
  inCopy('clean', '-qfd')
}

const breakGame = () => append('src/main.js', "\nthrow Error('planted')\n")
const lateJump = () =>
  edit(
    'src/core/simulation.js',
    'function step(dt) {',
    `let pending = 0
  function step(dt) {
    const current = player.buffer
    player.buffer = pending
    pending = current`,
  )

try {
  await control('late-jump', ['--only', 'replay'], lateJump, [/FAILED replay · AssertionError.*/])
  await control(
    'gravity',
    ['--only', 'replay', '--same'],
    () => edit('src/core/mechanics.js', 'normal: 36,', 'normal: 36.1,'),
    [/jump · \d+ of \d+ ticks, first at .*/, /FAILED replay · differs/],
  )
  // Without --same a difference is only reported.
  await control(
    'red-border',
    ['--only', 'replay'],
    () =>
      append(
        'src/ui/instruments.js',
        `\ndocument.body.appendChild(document.createElement('div')).style.cssText =
  'position:fixed;inset:0;z-index:99999;border:12px solid red;pointer-events:none'\n`,
      ),
    [/flight\.png looks different/, /· PASSED, REVIEW \d+ DIFFERENCES? in/],
  )
  await control(
    'extra-listener',
    ['--only', 'scenes', '--same'],
    () => append('src/main.js', "\nwindow.addEventListener('resize', () => {})\n"),
    [/listeners \d+ → \d+/, /FAILED scenes · differs/],
  )
  await control(
    'two-failures',
    ['--only', 'outfits,docs'],
    () => {
      edit('src/ui/wardrobe.js', 'look: equipped,', 'look: 0,')
      append('README.md', '\n[Planted](missing.md)\n')
    },
    [/FAILED outfits · .*/, /FAILED docs · .*/],
  )
  await control(
    'slow',
    ['--only', 'frames'],
    () => {
      edit(
        'src/main.js',
        'render(now, dt)',
        `const end = Date.now() + 2
  while (Date.now() < end) {}
  render(now, dt)`,
      )
      edit(
        'src/core/render.js',
        'renderer.render(scene, camera)',
        'renderer.render(scene, camera)\n    renderer.render(scene, camera)',
      )
    },
    [/FAILED frames · slower: .*/, /slower: .*whole frame/, /slower: .*game code/],
  )
  await control('new-broken', ['--only', 'replay,frames'], breakGame, [
    /FAILED replay · .*/,
    /FAILED frames · .*/,
  ])
  await control(
    'test-edits',
    ['--only', 'replay,docs,planted.test'],
    () => {
      edit(
        'tests/parity/replay.mjs',
        "import assert from 'node:assert/strict'",
        "import assert from 'node:assert'",
      )
      append('tests/helpers/browser.mjs', '\nexport const planted = true\n')
      append(
        'tests/verify/planted.test.mjs',
        "import { test } from 'node:test'\ntest('planted', () => {})\n",
      )
      edit('tests/suites.mjs', 'extra: [', "extra: ['node --test tests/verify/planted.test.mjs',")
    },
    [/Test lines changed or removed[^]*replay\.mjs/, /· PASSED in/],
  )
  await control(
    'edited-during',
    ['--only', 'fabrics,replay'],
    () => {},
    [/FAILED Files changed during the run · .*/],
    () => append('src/main.js', '\n'),
  )
  await control(
    'interrupted',
    ['--only', 'replay,scenes'],
    () => {},
    [/FAILED SIGTERM/],
    (child) => child.kill('SIGTERM'),
  )
  // Last, because it leaves a broken version as the base.
  breakGame()
  commit('broken')
  await control(
    'old-broken',
    ['--only', 'replay,frames'],
    () => inCopy('checkout', '-q', 'HEAD~1', '--', 'src/main.js'),
    [
      /replay · not compared.*/,
      /Frame times · not compared.*/,
      /· PASSED, REVIEW 2 CHECKS NOT COMPARED in/,
    ],
  )
} finally {
  rmSync(copy, { recursive: true, force: true })
}
