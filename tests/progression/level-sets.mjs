// The game with its level sets changed in Studio: a level moved, sets reordered and one added.
import assert from 'node:assert/strict'
import { baseURL, launchBrowser } from '../helpers/browser.mjs'

const browser = await launchBrowser()
try {
  const page = await browser.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/src/worlds/progression.json*', async (route) => {
    const response = await route.fetch(),
      body = await response.text(),
      data = await page.evaluate(
        (text) => import('data:text/javascript,' + encodeURIComponent(text)).then((m) => m.default),
        body,
      )
    const set = (id) => data.levelSets.find((s) => s.id === id)
    set('super-jump').levels = [10, 17, 18]
    set('super-dash').levels.push(6, 'made-in-studio')
    set('super-run').levels = [20, 21, 8]
    const [run] = data.levelSets.splice(4, 1)
    data.levelSets.splice(2, 0, run, { id: 'set-1', title: 'Mine', about: 'New', levels: [16] })
    data.levelSets.splice(1, 0, { id: 'set-2', title: 'Empty', about: '', levels: [] })
    await route.fulfill({ response, body: 'export default ' + JSON.stringify(data) })
  })
  await page.goto(baseURL)
  await page.waitForFunction(() => !document.getElementById('loading'))
  const result = await page.evaluate(async () => {
    const game = await import('/src/levels/campaign.js'),
      { sets, order, finish, canEnter, mastered, openedTrial, medals, nextLevel } = game,
      at = (id) => sets.findIndex((s) => s.id === id),
      clear = (id) => sets[at(id)].ids.forEach((n) => finish(n, 10)),
      out = { ids: sets.map((s) => s.id), levels: [...order].sort((a, b) => a - b) }
    out.dash = sets[at('super-dash')].ids
    out.wrap = medals.find((m) => m.id === 6).name
    out.trialShut = canEnter(25)
    // Every regular level opens once those before it are done, whatever set it is in.
    const walked = []
    for (let n = nextLevel(); n && walked.length < 40; n = nextLevel(walked.at(-1))) {
      walked.push(n)
      if (n === 26) out.before = sets.slice(0, -1).every((_, i) => mastered(i))
      finish(n, 10)
    }
    out.walked = walked.length
    out.last = walked.at(-1)
    out.trials = sets.slice(0, -1).map((s) => openedTrial(s.ids.at(-1))?.id ?? null)
    out.outfits = medals.filter((m) => m.outfit).map((m) => m.outfit)
    return out
  })
  assert.deepEqual(result.ids, [
    'footwork',
    'flight-school',
    'super-run',
    'set-1',
    'super-jump',
    'super-dash',
    'master-trials',
  ])
  assert.deepEqual(
    result.levels,
    Array.from({ length: 28 }, (_, i) => i + 1),
  )
  assert.deepEqual(result.dash, [7, 9, 19, 12, 6])
  assert.equal(result.wrap, 'Glacial Circuit', 'A moved level keeps its wrap')
  assert.equal(result.trialShut, false)
  assert.equal(result.walked, 28, 'Every level can still be reached')
  assert.equal(result.last, 26)
  assert.ok(result.before)
  // Each trial opens with the set it tests. A new set has no trial or outfit.
  assert.deepEqual(result.trials, [22, 23, 13, null, 24, 25])
  assert.equal(new Set(result.outfits).size, 6)
  assert.deepEqual(errors, [])
  console.log('Changed level sets: order, unlocking, trials, wraps and outfits passed')
} finally {
  await browser.close()
}
