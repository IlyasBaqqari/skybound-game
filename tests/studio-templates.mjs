import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Each place a new world can start from: it opens, stands you on dry land, and is always the same.
const studio = await openStudio({ viewport: { width: 1200, height: 900 } })
const { page, root, get, click, shot, files, errors } = studio
const pick = (row, value) => get(row).locator(`[data-value="${value}"]`)
async function create(kind, id, name, picks = {}) {
  if (!(await get('browser').isVisible())) await click('browse')
  await click(kind === 'world' ? 'newWorld' : 'newLevel')
  await get('newName').fill(name)
  await pick('newStart', id).click()
  for (const [row, value] of Object.entries(picks)) await pick(row, value).click()
  await click('createScene')
  await studio.opened(name)
  await get('busy').waitFor({ state: 'hidden' })
  return JSON.parse(files[name.toLowerCase().replaceAll(' ', '-')])
}
try {
  await click('newWorld')
  await shot('templates')
  const tiles = get('newStart').locator('button:visible')
  const ids = await tiles.evaluateAll((all) => all.map((b) => b.dataset.value))
  assert.equal(ids.length, 10)
  for (const tile of await tiles.all())
    assert.match(await tile.locator('.view').getAttribute('style'), /url\(".*(webp|image)/)
  // Sizes are plain numbers, and more collectibles come with more room.
  assert.deepEqual(await get('newSize').locator('button').allTextContents(), [
    '640 m across',
    '960 m across',
  ])
  await pick('newType', 'checkpoint').click()
  assert.match(await pick('newSize', 'large').getAttribute('class'), /on/)
  // Only open ground leaves the surroundings to you.
  assert.equal(await get('newEnv').isVisible(), true)
  await pick('newStart', 'valley').click()
  assert.equal(await get('newEnv').isVisible(), false)
  await click('cancelNew')

  for (const id of ids.filter((id) => !['open', 'test'].includes(id))) {
    const file = await create('world', id, 'Try ' + id),
      floor = file.ground.sea ?? file.ground.below?.at ?? -Infinity
    assert.ok(file.sky || file.land.cover, id)
    assert.ok(file.props.length >= 90, id + ' has ' + file.props.length + ' plants')
    assert.ok(file.start.at[1] > floor + 2, id + ' starts on dry land')
    for (const { at } of file.props) assert.ok(at[1] > floor + 1, id + ' has a plant in the water')
    // The start stands on the ground the game builds, not above or under it.
    if (!file.terrain) {
      const [x, y, z] = file.start.at
      const ground = await page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z])
      assert.ok(Math.abs(ground - y) < 0.6, `${id} starts at ${y} on ground at ${ground}`)
    }
  }
  const same = ({ id, name, ...rest }) => JSON.stringify(rest)
  assert.equal(
    same(await create('world', 'valley', 'Again')),
    same(JSON.parse(files['try-valley'])),
  )
  // The test world has one portal, and its card leads to it instead of offering another.
  await create('world', 'test', 'Yard')
  await click('library')
  await get('category').getByText('Gameplay').click()
  const portal = root.locator('[data-asset="Portal"]')
  assert.match(await portal.textContent(), /Placed/)
  await portal.click()
  assert.equal(await get('x').inputValue(), '-20')
  await click('delete')
  assert.match(await portal.textContent(), /One per world/)
  await click('undo')
  assert.match(await portal.textContent(), /Placed/)
  // Each power has its full name and a picture of its own.
  const powers = []
  for (const [kind, name] of [
    ['Jump', 'Super Jump'],
    ['Dash', 'Super Dash'],
    ['Run', 'Super Run'],
    ['Flow bolt', 'Flow bolt'],
  ]) {
    const card = root.locator(`[data-asset="${kind}"]`)
    await card.scrollIntoViewIfNeeded()
    assert.equal(await card.locator('b').textContent(), name)
    powers.push(await card.locator('img').getAttribute('src'))
  }
  assert.equal(new Set(powers).size, 4)
  await shot('powers')
  await click('save')
  await get('save').getByText('Saved').waitFor()
  // Levels can start from the same places, at either size.
  const level = await create('level', 'canyon', 'Gorge run', { newSize: 'large' })
  assert.deepEqual([level.type, level.size, level.climate], ['level', 'large', 'rift'])
  assert.deepEqual(errors, [])
  console.log('Templates passed')
} catch (e) {
  await shot('templates-failed')
  throw e
} finally {
  await studio.close()
}
