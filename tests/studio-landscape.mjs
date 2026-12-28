import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The landscape generator, what lies around the land, and sky islands, through to a saved file.
const studio = await openStudio({ viewport: { width: 1400, height: 860 } })
const { page, root, get, click, shot, save, files, errors } = studio
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} and ${b}`)
const undo = () => page.keyboard.press('Meta+z')
const settle = () => page.waitForTimeout(250)
const written = () => JSON.parse(Object.values(files)[0])
// Heights across the world, as one number to compare.
const print = () =>
  page.evaluate(() => {
    let all = 0,
      n = 0
    for (let x = -120; x <= 120; x += 4)
      for (let z = -120; z <= 120; z += 4) all += window.studioProbe.height(x, z) * (1 + (n++ % 7))
    return +all.toFixed(2)
  })
try {
  await click('newWorld')
  await get('newName').fill('Terrain')
  await click('createScene')
  await studio.opened('Terrain')
  await get('busy').waitFor({ state: 'hidden' })

  await click('terrainTab')
  const plain = await print()
  await root.locator('[data-preset="mountains"]').click()
  await settle()
  const mountains = await print()
  assert.notEqual(mountains, plain)
  // The start stands on the new land.
  await click('worldTab')
  assert.equal(await get('panel').getByText('Nothing is under it yet').count(), 0)
  await click('terrainTab')
  await undo()
  await settle()
  near(await print(), plain, 0.01, 'A landscape should undo')
  await root.locator('[data-preset="skyIslands"]').click()
  await settle()
  await shot('islands')
  assert.equal(await root.locator('#scapeAround [data-around="clouds"].on').count(), 1)
  await save()
  assert.equal(written().ground.below.kind, 'clouds')
  // The same choice in the World tab.
  await click('worldTab')
  await root.locator('#worldAround [data-around="void"]').click()
  await settle()
  await click('terrainTab')
  assert.equal(await root.locator('#scapeAround [data-around="void"].on').count(), 1)
  await shot('void')
  await root.locator('#scapeAround [data-around="clouds"]').click()
  await save()
  const before = await print(),
    text = Object.values(files)[0]
  // Another scene first, so this one is built again from its file.
  await studio.open('Meadow Run')
  await studio.open('Terrain')
  near(await print(), before, 0.5, 'The land should open as it was saved')
  assert.ok(text.length < 200000, 'The file should stay small: ' + text.length)
  // Falling into the clouds puts the player back.
  await click('play')
  await get('testing').waitFor()
  await page.evaluate(() => {
    const { x, y, z } = window.studioProbe.runner()
    window.fallFrom = y
    window.studioProbe.drop(x + 140, y + 2, z + 140)
  })
  await page.waitForFunction(() => window.studioProbe.runner().y < window.fallFrom - 15)
  await page.waitForFunction(() => Math.abs(window.studioProbe.runner().y - window.fallFrom) < 8)
  await page.waitForTimeout(1200)
  await shot('fell')
  await page.keyboard.press('Escape')
  await get('work').waitFor()
  assert.deepEqual(errors, [])
  console.log('Landscapes, surroundings, islands, saving and falling passed')
} catch (e) {
  await shot('landscape-failed')
  throw e
} finally {
  await studio.close()
}
