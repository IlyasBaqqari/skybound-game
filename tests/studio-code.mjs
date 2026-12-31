import assert from 'node:assert/strict'
import { findInScene, openStudio } from './helpers/studio.mjs'

// A world that stands on code of its own. What Studio changes on the parts its code builds is
// saved in the file, reaches the game, and is still there after the code is changed.
const studio = await openStudio()
const { page, get, click, open, opened, save, set, shot, files, codes, errors } = studio
page.setDefaultTimeout(15000)
const probe = (name, ...args) =>
  page.evaluate(([name, args]) => window.studioProbe[name](...args), [name, args])

// Four huts on a plain with one hill. Each is a solid box, with a chimney somewhere on it.
const code = ({ tall = 4, first = '', names = ['moved', 'turned', 'grown', 'gone'] } = {}) => `
export default {
  height: (x, z, y) => y + (Math.hypot(x - 80, z) < 20 ? 5 : 0),
  build({ geometry: { box, rand }, blocks, platforms, part }) {
    ${first}
    ${JSON.stringify(names)}.forEach((name) => {
      const i = ['moved', 'turned', 'grown', 'gone', 'new'].indexOf(name),
        x = -60 + i * 30
      part(name + '-hut', [x, 14, 0], () => {
        box(blocks, 0xcc8855, x, 14 + ${tall} / 2, 0, 8, ${tall}, 4)
        box(blocks, 0x885533, x - 2 + rand() * 4, 14 + ${tall} + 0.5, 0, 1, 1, 1)
        platforms.push({ x, y: 14 + ${tall}, z: 0, w: 8, d: 4, kind: 'masonry', bottom: 14 })
      })
    })
  },
}`
const saved = () => JSON.parse(files['huts'])
const change = (name) => saved().changes?.find((c) => c.part === name + '-hut')
// The scenery drawn around a hut, and what the runner can stand on there.
const seen = async (x, z = 0) => ({
  drawn: await probe('drawn', [x - 9, 14.3, z - 9], [x + 9, 40, z + 9]),
  boxes: (await probe('boxes')).filter((b) => Math.hypot(b.x - x, b.z - z) < 9),
})
const near = (a, b, why) =>
  a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 0.03, why + ': ' + a + ' is not ' + b))
const spots = { moved: [-60, 25], turned: [-30], grown: [0], gone: [30] }
const look = async () => {
  const all = {}
  for (const [name, at] of Object.entries(spots)) all[name] = await seen(...at)
  return all
}
async function play() {
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
}
async function back() {
  await click('back')
  await page.waitForFunction(() => document.body.classList.contains('editing'))
}
async function reload() {
  await page.reload()
  await get('browser').waitFor()
  await open('Huts')
  await click('sceneTab')
}

try {
  await click('newWorld')
  await get('newName').fill('Huts')
  await click('createScene')
  await opened('Huts')
  await get('busy').waitFor({ state: 'hidden' })
  codes['test-huts'] = code()
  files['huts'] = JSON.stringify({ ...saved(), code: 'test-huts' })
  await reload()

  // The code's own ground and parts are there, and saving adds nothing to the file.
  assert.equal(await probe('height', 80, 0), (await probe('height', -60, 40)) + 5)
  assert.equal((await seen(-60)).boxes.length, 1)
  assert.equal(saved().changes, undefined)

  await findInScene(get, 'moved')
  await set('z', 25)
  await findInScene(get, 'turned')
  await set('yaw', 90)
  await findInScene(get, 'grown')
  await set('h', 2 * Number(await get('h').inputValue()))
  await findInScene(get, 'gone')
  await click('delete')
  await shot('code-edited')
  await save()
  assert.equal(saved().changes.length, 4)
  assert.deepEqual(change('moved').to, [-60, 14, 25])
  assert.deepEqual(change('turned').turn.map(Math.round), [0, 90, 0])
  near(change('grown').scale, [1, 2, 1], 'grown')
  assert.deepEqual(change('gone'), { part: 'gone-hut', removed: true })

  // The game builds what the editor shows, to look at and to stand on.
  await play()
  const before = await look()
  await shot('code-played')
  near(
    [0, 2, 3, 4, 5].map((k) => before.moved.drawn[k]),
    [-64, 23, -56, 19, 27],
    'moved',
  )
  assert.deepEqual(
    before.moved.boxes.map((b) => [b.x, b.y, b.z]),
    [[-60, 18, 25]],
  )
  assert.equal((await seen(-60)).boxes.length, 0)
  near([before.turned.drawn[0], before.turned.drawn[2]], [-32, -4], 'turned')
  near([before.grown.drawn[4], before.grown.boxes[0].y], [24, 22], 'grown')
  assert.deepEqual(before.gone, { drawn: [], boxes: [] })
  await back()

  // The file opens with the same changes, and saving it again keeps them.
  const kept = saved().changes
  await reload()
  await findInScene(get, 'moved')
  assert.equal(await get('z').inputValue(), '25')
  await set('x', -61)
  await save()
  assert.deepEqual(change('moved').to, [-61, 14, 25])
  await click('undo')
  await save()
  assert.deepEqual(saved().changes, kept)

  // The code now rolls more, builds taller, has a new hut and has lost one that was turned.
  codes['test-huts'] = code({
    tall: 6,
    first: 'for (let i = 0; i < 7; i++) rand();',
    names: ['new', 'grown', 'gone', 'moved'],
  })
  await reload()
  await click('worldTab')
  await get('checks').getByText('Built in code').waitFor()
  assert.match(await get('checks').textContent(), /turned-hut/)
  await shot('code-changed')
  await click('sceneTab')
  await findInScene(get, 'new')
  await set('z', 5)
  await save()
  assert.deepEqual(
    saved().changes.filter((c) => c.part !== 'new-hut'),
    kept,
  )
  await play()
  const after = await look()
  assert.deepEqual(
    after.moved.boxes.map((b) => [b.x, b.y, b.z]),
    [[-60, 20, 25]],
  )
  near([after.grown.drawn[4], after.grown.boxes[0].y], [28, 26], 'taller')
  assert.equal(after.turned.boxes.length + after.gone.boxes.length, 0)
  assert.equal((await seen(60, 5)).boxes.length, 1)
  await back()

  // When the lost part comes back, so does its change.
  codes['test-huts'] = code()
  await reload()
  await findInScene(get, 'turned')
  assert.equal(Number(await get('yaw').inputValue()), 90)
  await play()
  assert.deepEqual(await look(), before)
  assert.deepEqual(errors, [])
  console.log('Worlds built in code passed')
} catch (e) {
  await shot('failed')
  throw e
} finally {
  await studio.close()
}
