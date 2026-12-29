import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Dig and Grow move the land's own surface, evenly, whichever way it faces.
const studio = await openStudio()
const { page, root, get, click, opened, save, drag, shot, files, errors } = studio
page.setDefaultTimeout(15000)
const middle = [695, 430]
const saved = () => JSON.parse(files['clay'])
const probe = (name, ...args) =>
  page.evaluate(([name, args]) => window.studioProbe[name](...args), [name, args])
async function brush(name) {
  await click('terrainTab')
  await click('landBrushes')
  await get('brushes').getByText(name, { exact: true }).click()
}
async function along(way) {
  const more = root.locator('details:has(#' + way + ')')
  if (!(await more.evaluate((el) => el.open))) await more.locator('summary').click()
  await click(way)
}
try {
  await click('newWorld')
  await get('newName').fill('Clay')
  await click('createScene')
  await opened('Clay')
  await get('busy').waitFor({ state: 'hidden' })

  await brush('Grow')
  await shot('grow-panel')
  await drag([560, 380], [840, 380])
  await shot('grow')
  await brush('Dig')
  await along('alongLand')
  await drag([560, 560], [840, 560])
  await shot('dig')
  await save()
  let { dug } = saved()
  assert.deepEqual(
    dug.map((d) => [d.mode, d.strength]),
    [
      ['Grow', 3],
      ['Dig', 3],
    ],
  )
  // Going back and forth is still one even change.
  await brush('Grow')
  await page.mouse.move(1080, 640)
  await page.mouse.down()
  for (const x of [1180, 1080, 1180, 1080]) await page.mouse.move(x, 640, { steps: 6 })
  await page.mouse.up()
  await save()
  ;({ dug } = saved())
  await click('play')
  for (const { mode, path } of dug) {
    assert.ok(path.length > 2 && path.every((p) => p[4] > 0.95), JSON.stringify([mode, path]))
    const [x, y, z] = path[Math.floor(path.length / 2)],
      moved = (await probe('height', x, z)) - y
    assert.ok(Math.abs(moved - (mode === 'Dig' ? -3 : 3)) < 0.2, mode + ' ' + moved)
  }
  await click('back')
  await click('undo')
  await save()
  assert.equal(saved().dug.length, 2)
  // A playtest starts from the land as it stands, so it has to follow every edit.
  const [x, y, z] = dug[2].path[Math.floor(dug[2].path.length / 2)]
  await click('play')
  assert.ok(Math.abs((await probe('height', x, z)) - y) < 0.05, 'undone in the playtest too')
  await click('back')

  // Dig goes straight where you look, however the land lies, and its edge can be uneven.
  await brush('Dig')
  await along('alongView')
  await get('uneven').fill('0.8')
  await get('jagged').fill('0.5')
  await page.mouse.move(1000, 700)
  await page.mouse.down()
  await page.mouse.move(1060, 700, { steps: 5 })
  await page.mouse.up()
  await shot('dig-along-view')
  await save()
  const looked = saved().dug.at(-1)
  assert.equal(looked.uneven, 0.8)
  assert.equal(looked.jagged, 0.5)
  assert.ok(looked.seed >= 0, 'the same bumps come back')
  assert.ok(looked.path[0][4] < 0.9, 'digs the way you look ' + looked.path[0])
  await click('undo')
  await along('alongLand')

  // Both brushes work on the side of a rock.
  await click('terrainTab')
  await click('landShapes')
  await get('shapeCards').locator('[data-asset="piece-ball"]').click()
  await get('hint').getByText('Place').waitFor()
  await page.mouse.click(1000, 400)
  await get('landBar').waitFor()
  await page.keyboard.press('Escape')
  await shot('rock')
  await brush('Dig')
  await page.mouse.move(1000, 330)
  await page.mouse.down()
  await page.waitForTimeout(900)
  await page.mouse.up()
  await shot('rock-dug')
  await save()
  assert.equal(saved().pieces[0].shape, 'ball')
  const hole = saved().dug.at(-1)
  assert.equal(saved().dug.length, 3)
  assert.ok(hole.strength > 3.2, 'holding still goes deeper')
  assert.ok(hole.path[0][4] < 0.95, 'faces the way the rock does')
  assert.deepEqual(errors, [])
  console.log('Studio digging passed: even strokes, back and forth, undo, files, rocks')
} catch (e) {
  await shot('failed-mould')
  throw e
} finally {
  await studio.close()
}
