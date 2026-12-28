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

  // A sphere is a land shape of its own, and both brushes work on its side.
  await click('landShapes')
  await get('shapeCards').locator('button', { hasText: 'Sphere' }).click()
  await page.mouse.click(1000, 400)
  await get('inspector').waitFor()
  await page.keyboard.press('Escape')
  await shot('sphere')
  await brush('Dig')
  await page.mouse.move(1000, 330)
  await page.mouse.down()
  await page.waitForTimeout(900)
  await page.mouse.up()
  await shot('sphere-dug')
  await save()
  assert.equal(saved().terrain[0].shape, 'sphere')
  const hole = saved().dug.at(-1)
  assert.equal(saved().dug.length, 3)
  assert.ok(hole.strength > 3.2, 'holding still goes deeper')
  assert.ok(hole.path[0][4] < 0.95, 'faces the way the sphere does')
  assert.deepEqual(errors, [])
  console.log('Studio clay passed: even strokes, back and forth, undo, files, sphere')
} catch (e) {
  await shot('failed-mould')
  throw e
} finally {
  await studio.close()
}
