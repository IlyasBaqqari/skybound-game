import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Each part of a piece takes a material of its own, and comes back from the file the same.
const studio = await openStudio()
const { page, root, get, click, opened, save, shot, files, errors } = studio
const middle = [695, 430]
page.setDefaultTimeout(15000)
const saved = () => JSON.parse(files['pieces'])
const part = (name) => get('formConfig').getByLabel(name + ' material', { exact: true })
const colour = (name) => get('formConfig').getByLabel(name + ' colour', { exact: true })
async function place(category, asset) {
  await click('library')
  await get('category').getByText(category, { exact: true }).click()
  await root.locator('[data-asset="' + asset + '"]').click()
  await page.mouse.click(...middle)
  await get('inspector').waitFor()
}
try {
  await click('newWorld')
  await get('newName').fill('Pieces')
  await click('createScene')
  await opened('Pieces')
  await get('busy').waitFor({ state: 'hidden' })

  await place('Buildings', 'any-building')
  const look = get('material')
  assert.equal(await get('materialName').textContent(), 'All parts')
  assert.deepEqual(await get('formConfig').locator('.partRow > span').allTextContents(), [
    'Walls',
    'Roof',
    'Trim',
    'Windows',
  ])
  await part('Walls').selectOption('brick')
  assert.equal(await look.inputValue(), 'mixed')
  await part('Roof').selectOption('tile')
  await colour('Roof').fill('#3355aa')
  await colour('Roof').dispatchEvent('change')
  await shot('parts')
  await save()
  let [house] = saved().props
  assert.deepEqual(house.materials, { wall: 'brick', roof: 'tile' })
  assert.equal(house.form.roofColor, '#3355aa')
  assert.equal(house.material, undefined)

  // One material for everything is still one choice, and a part can then leave it.
  await look.selectOption('cobble')
  assert.equal(await part('Windows').inputValue(), 'cobble')
  await part('Windows').selectOption('crystal')
  assert.equal(await part('Walls').inputValue(), 'cobble')
  await part('Trim').selectOption('')
  await shot('parts-mixed')
  await save()
  ;[house] = saved().props
  assert.deepEqual(house.materials, { wall: 'cobble', roof: 'cobble', glass: 'crystal' })
  await click('undo')
  assert.equal(await part('Trim').inputValue(), 'cobble')
  await click('redo')
  assert.equal(await part('Trim').inputValue(), '')

  // Bend it over: the runner stands on the ground beside its foot, where it used to be solid.
  await get('formConfig').locator('summary', { hasText: 'Bend and twist' }).click()
  const bend = get('formConfig').locator('label', { hasText: /^Bend/ }).locator('input')
  await bend.fill('0.8')
  await bend.dispatchEvent('change')
  const toggled = () => get('collision').evaluate((input) => input.click())
  await toggled()
  await shot('bent')
  await toggled()
  await save()
  ;[house] = saved().props
  assert.equal(house.form.bend, 0.8)
  const [x, , z] = house.at
  await click('play')
  await page.waitForFunction(() => window.studioProbe.runner().y > -900)
  const land = async (dx, dz) => {
    await page.evaluate(([x, z]) => window.studioProbe.drop(x, 30, z), [x + dx, z + dz])
    await page.waitForTimeout(2500)
    return page.evaluate(() => window.studioProbe.runner())
  }
  const shapes = await page.evaluate(
    ([x, z]) => window.studioProbe.boxes().filter((b) => Math.hypot(b.x - x, b.z - z) < 12).length,
    [x, z],
  )
  assert.ok(shapes > 2 && shapes <= 24, shapes + ' shapes')
  const solid = (dx, dz) => page.evaluate((at) => window.studioProbe.solid(...at), [x + dx, z + dz])
  const [w, , d] = house.size ?? [8, 7, 7],
    spots = [-1, 1].flatMap((s) => [
      [(s * w) / 2 - s * 0.8, 0],
      [0, (s * d) / 2 - s * 0.8],
    ])
  let empty
  for (const spot of spots) if (!empty && !(await solid(...spot))) empty = spot
  if (empty) {
    const fell = await land(...empty)
    assert.ok(Math.abs(fell.y - fell.bed) < 0.3, JSON.stringify(fell))
  }
  const above = await land(0, 0)
  assert.ok(above.y > above.bed + 0.5, JSON.stringify(above))
  await shot('bent-play')
  assert.deepEqual(errors, [])
  console.log('Studio pieces passed: a material for each part, bent hitboxes')
} catch (e) {
  await shot('failed-pieces')
  throw e
} finally {
  await studio.close()
}
