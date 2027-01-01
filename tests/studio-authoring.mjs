// New worlds and levels in Studio: made, built, played and saved as files.
import assert from 'node:assert/strict'
import { findInScene, openStudio } from './helpers/studio.mjs'

const studio = await openStudio()
const { page, root, get, click, open, opened, said, save, set, slide, drag, shot, files, errors } =
  studio
const middle = [695, 430]
const probe = (name, ...args) =>
  page.evaluate(([name, args]) => window.studioProbe[name](...args), [name, args])
const chip = (name) => get('category').getByText(name, { exact: true }).click()
// What was last written for a world.
const written = (id) => JSON.parse(files[id])
async function create(kind, name, picks = {}) {
  if (!(await get('browser').isVisible())) await click('browse')
  await click(kind === 'World' ? 'newWorld' : 'newLevel')
  if (name) await get('newName').fill(name)
  for (const [id, value] of Object.entries(picks))
    await get(id)
      .locator('[data-value="' + value + '"]')
      .click()
  const title = await get('newName').inputValue()
  await click('createScene')
  await opened(title)
  await get('busy').waitFor({ state: 'hidden' })
  return title
}
async function brush(name) {
  await click('terrainTab')
  await click('landBrushes')
  await get('brushes').getByText(name, { exact: true }).click()
}
try {
  // Names fill themselves in, and count up when one is taken.
  const first = await create('World'),
    second = await create('World'),
    level = await create('Level')
  const count = (name) => Number(name.match(/\((\d+)\)$/)?.[1] ?? 0)
  assert.match(first, /^New world( \(\d+\))?$/)
  assert.equal(second, 'New world (' + (count(first) + 1) + ')')
  assert.match(level, /^New level( \(\d+\))?$/)
  assert.equal(Object.keys(files).length, 3)

  // A Tropical world uses slices, a Desert one uses coins, and both can be tinted.
  await create('World', 'Dune', { newEnv: 'rift' })
  await click('keyTab')
  await root.locator('[data-asset="Collectible"]:visible').click()
  await page.mouse.click(...middle)
  await get('inspector').waitFor()
  // World's first page leads to the rest, and each leads back.
  await click('worldTab')
  assert.equal(await get('rail').locator('button').count(), 6)
  const tiles = root.locator('.places button:not([hidden])')
  assert.equal(await tiles.count(), 6)
  for (const tile of await tiles.all()) {
    await tile.click()
    assert.equal(await get('world').isVisible(), false)
    assert.match(await get('worldTab').getAttribute('class'), /on/)
    await root.locator('.back:visible').click()
    assert.equal(await get('world').isVisible(), true)
  }
  // Each tile says what is in it, and a problem shows up here too.
  await click('skyTab')
  await get('skyPreset').selectOption('sunset')
  await root.locator('.back:visible').click()
  assert.match(await get('skyTab').textContent(), /Sunset/)
  await click('keyTab')
  await root.locator('[data-asset="Puzzle piece"]:visible').click()
  await page.mouse.click(620, 520)
  await get('inspector').waitFor()
  await click('worldTab')
  assert.equal(await root.locator('[data-check="pieces"]').count(), 1)
  await click('undo')
  assert.equal(await root.locator('[data-check="pieces"]').count(), 0)
  await click('settingsTab')
  await get('tint').fill('#ff0088')
  await get('tint').press('Tab')
  await click('spawn')
  await get('run').filter({ hasText: 'collectible' }).waitFor()
  await click('back')
  await save()
  assert.equal(written('dune').collectibles.length, 1)
  assert.equal(written('dune').look.tint, '#ff0088')

  await create('World', 'Atoll', { newEnv: 'isles', newType: 'checkpoint' })
  assert.match(await get('quota').textContent(), /0 \/ 500/)
  await click('keyTab')
  await root.locator('[data-asset="Collectible"]:visible').click()
  await page.mouse.click(...middle)
  await get('inspector').waitFor()
  // Places are drawn from above, and count what is inside.
  await click('worldTab')
  await click('areasTab')
  await click('area-circle')
  await drag(middle, [790, 430])
  await set('rename', 'Harbour')
  assert.match(await get('areaInfo').textContent(), /1 collectible/)
  assert.match(await get('areaList').textContent(), /Harbour1/)
  await shot('place')
  // One stroke is one undo, and a brush keeps working while it is held.
  await brush('Raise')
  await click('top')
  const ground = await probe('height', 0, 0)
  await page.mouse.move(...middle)
  await page.mouse.down()
  await page.waitForFunction((h) => window.studioProbe.height(0, 0) > h + 3, ground)
  await page.mouse.up()
  await page.keyboard.press('Meta+z')
  await page.waitForFunction((h) => window.studioProbe.height(0, 0) === h, ground)
  for (const name of ['Dig', 'Grow']) {
    await get('brushes').getByText(name, { exact: true }).click()
    await page.mouse.click(...middle)
  }
  await shot('dig')
  await click('play')
  await get('run').filter({ hasText: 'collectible' }).waitFor()
  await click('back')
  await save()
  assert.deepEqual(
    written('atoll').dug.map((v) => v.mode),
    ['Dig', 'Grow'],
  )

  // A path drawn by hand is kept in the file.
  await click('pathsTab')
  await get('pathStyle').selectOption('Road')
  await click('pathdraw')
  await drag([600, 430], [860, 440])
  assert.ok(await get('pathList').inputValue())
  await save()
  assert.equal(written('atoll').paths[0].style, 'Road')
  console.log('Names, Desert and Tropical worlds, places, brushes, undo and paths passed')

  // A pool on a hill once drew over dry ground, so the player fell through it.
  await create('World', 'Tarn')
  await brush('Raise')
  await click('top')
  await page.waitForTimeout(500)
  await slide('worldRadius', 30)
  const flat = await probe('height', 0, 0)
  await page.mouse.move(...middle)
  await page.mouse.down()
  await page.waitForFunction((h) => window.studioProbe.height(0, 0) > h + 6, flat)
  await page.mouse.up()
  // Worlds from before water was a land shape keep their pools, and only they have the tab.
  assert.equal(await get('landPools').isVisible(), false)
  await save()
  const top = await probe('height', 0, 0)
  files.tarn = JSON.stringify({
    ...written('tarn'),
    strokes: [
      ...written('tarn').strokes,
      { id: 'dig', mode: 'Excavate', at: [0, top - 4, 0], radius: 12, strength: 1, hardness: 0.48 },
    ],
    pools: [{ id: 'tarn', kind: 'Water', at: [0, top - 0.35, 0], bed: top - 4, carve: 'dig' }],
  })
  await open('Highland Park')
  await open('Tarn')
  await page.waitForFunction(() => window.studioProbe.raised())
  await click('sceneTab')
  await studio.row('Water 1').click()
  assert.equal(await get('poolPage').isVisible(), true)
  assert.equal(await get('poolTools').isVisible(), false)
  assert.equal(await get('pools').locator('.pool').count(), 1)
  await shot('pool')
  const pool = await probe('raised')
  assert.ok(pool.bed > flat)
  await click('play')
  await probe('drop', pool.x, pool.level + 3, pool.z)
  // The drop takes them under first. Then they float.
  await page.waitForFunction(() => window.studioProbe.runner().swimming)
  await page.waitForTimeout(500)
  await page.waitForFunction((level) => {
    const { swimming, y } = window.studioProbe.runner()
    return swimming && y > level - 1.3
  }, pool.level)
  await click('back')
  // It can still be changed, moved and drained. The tab goes with the last of them.
  await click('terrainTab')
  await click('landPools')
  await get('pools')
    .getByText(/Water 1/)
    .click()
  await get('pools').getByText('Change to lava').click()
  await get('pools')
    .getByText(/Lava 1/)
    .waitFor()
  await click('undo')
  await get('pools')
    .getByText(/Water 1/)
    .click()
  await click('top')
  await page.waitForTimeout(500)
  await get('pools').getByText('Move', { exact: true }).click()
  await page.mouse.click(1060, 430)
  await save()
  assert.ok(written('tarn').pools[0].at[0] > 4, 'The pool should move')
  // Clicks go back to selecting, so another one doesn't dig a second pool.
  await page.mouse.click(620, 430)
  await get('pools').getByText('Drain', { exact: true }).click()
  await save()
  assert.equal(written('tarn').pools, undefined)
  await click('landShapes')
  assert.equal(await get('landPools').isVisible(), false)
  console.log('Hilltop pool passed')

  // A level has its own tools, and starts with a course when asked.
  await create('Level', 'Sprint', { newStart: 'course' })
  assert.ok(written('sprint').routes.length > 0)
  assert.equal(await get('areasTab').locator('span').textContent(), 'Bounds')
  await click('keyTab')
  assert.equal(await root.locator('[data-asset="Flow bolt"]:visible').count(), 0)
  await click('library')
  await chip('Platforms')
  await root.locator('[data-asset="masonry"]').click()
  await page.mouse.click(...middle)
  await get('inspector').waitFor()
  // Arrows are separate pieces: each has a direction, and extruding moves none.
  for (let i = 0; i < 3; i++) await click('arrowAdd')
  const turns = () =>
    get('plan')
      .locator('.planArrow')
      .evaluateAll((all) => all.map((b) => [b.style.left, b.style.top, b.style.transform].join()))
  const before = await turns()
  assert.equal(new Set(before).size, 3)
  await set('w', 14)
  assert.deepEqual(await turns(), before)
  await shot('platform')
  await click('saveVariant')
  await said('Saved to Assets')
  await click('spawn')
  await get('run').filter({ hasText: 'collectible' }).waitFor()
  await click('back')
  await save()
  await click('library')
  await click('savedTab')
  await get('tiles').locator('.card').first().waitFor()

  // Every scene comes back as it was saved.
  await open('Atoll')
  assert.match(await get('quota').textContent(), /1 \/ 500/)
  await open('Sprint')
  await click('sceneTab')
  assert.equal(await get('sceneAll').getByText('Castle block').count(), 1)
  // A file changed by someone else is never overwritten without a warning.
  await click('bookmark')
  files.sprint += '\n'
  await click('save')
  await said('changed outside Studio')
  assert.match(errors.pop(), /409/)
  await save()

  // Original worlds have their own areas, edited in the same way.
  await open('Highland Park')
  const tally = async (name) => (await probe('collectibles')).filter((c) => c.area === name).length
  await click('worldTab')
  await click('areasTab')
  assert.equal(await get('areaList').locator('button').count(), 14)
  assert.equal(await tally('Red Canyon'), 36)
  await get('areaList').getByText('Red Canyon').click()
  await set('w', 40)
  const inside = await tally('Red Canyon')
  assert.ok(inside > 0 && inside < 36)
  await get('areaColors').locator('button').nth(1).click()
  const shades = new Set(
    (await probe('collectibles')).filter((c) => c.area === 'Red Canyon').map((c) => c.color),
  )
  assert.deepEqual([...shades], [await get('areaColor').inputValue()])
  await click('revert')
  assert.equal(await tally('Red Canyon'), 36)
  await click('delete')
  assert.equal(await tally('Red Canyon'), 0)
  await click('undo')
  assert.equal(await tally('Red Canyon'), 36)
  await save()
  for (const title of ['Highland Park', 'Saffron Rift', 'Solara Isles', 'Meadow Run']) {
    if (title !== 'Highland Park') await open(title)
    await click('library')
    await click('nativeTab')
    await get('tiles').locator('summary').first().waitFor()
    if (title === 'Meadow Run') continue
    assert.ok((await get('pathList').locator('option').count()) > 2, title)
    assert.ok((await get('areaList').locator('button').count()) >= 14, title)
  }
  await click('sceneTab')
  await findInScene(get, 'log')
  await get('marksOn').waitFor()
  await click('marksOn')
  await click('undo')
  assert.equal(await get('marksOn').isChecked(), true)
  assert.deepEqual(errors, [])
  console.log('Levels, platform design, saved pieces, changed files and original areas passed')
} catch (e) {
  await shot('failed')
  throw e
} finally {
  await studio.close()
}
