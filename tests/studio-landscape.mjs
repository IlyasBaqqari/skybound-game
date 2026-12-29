import assert from 'node:assert/strict'
import { islandSettings } from '../src/worlds/format/islands.js'
import { layerSettings } from '../src/worlds/format/landscape.js'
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
  await click('landScape')
  const plain = await print()
  await root.locator('[data-preset="mountains"]').click()
  await settle()
  const mountains = await print()
  assert.notEqual(mountains, plain)
  // The start stands on the new land.
  await click('worldTab')
  assert.equal(await get('panel').getByText('Nothing is under it yet').count(), 0)
  await click('terrainTab')
  // The camera steps back to show it, clear of the land.
  await page.waitForTimeout(500)
  const above = () =>
    page.evaluate(async () => {
      const { x, y, z } = await window.studioProbe.lookout()
      return y - window.studioProbe.height(x, z)
    })
  assert.ok((await above()) > 5, 'The camera should be above the land')
  // A few settings are on the bar, and all of them together behind its numbers button.
  const setting = (key) => root.locator(`#scapeDetail [data-setting="${key}"]`)
  const dial = (name) => root.locator(`#scapeDials [data-dial="${name}"]`)
  const put = async (input, value) => {
    await input.evaluate((input, value) => {
      input.value = value
      for (const type of ['input', 'change'])
        input.dispatchEvent(new Event(type, { bubbles: true }))
    }, value)
    await settle()
  }
  const slide = (key, value) => put(setting(key), value)
  const fits = async (id) => {
    const [all, seen] = await get(id).evaluate((o) => [o.scrollHeight, o.clientHeight])
    assert.ok(all <= seen, id + ' should fit without scrolling')
  }
  assert.equal(await root.locator('#scapeDials input').count(), 4)
  assert.equal(await get('scapeDetail').isVisible(), false)
  await click('scapeNumbers')
  await fits('left')
  await fits('scapeDetail')
  for (const key of Object.keys(layerSettings))
    assert.equal(await setting(key).count(), 1, key + ' has a slider')
  assert.equal(await setting('pattern').inputValue(), 'ridges')
  assert.equal(await setting('high').inputValue(), 'snow')
  // One that has no effect yet is hidden.
  assert.equal(await setting('riverWidth').isVisible(), false)
  await slide('river', 30)
  assert.equal(await setting('riverWidth').isVisible(), true)
  const river = await print()
  assert.notEqual(river, mountains)
  await undo()
  await settle()
  near(await print(), mountains, 0.01, 'A slider should undo in one step')
  assert.equal(await setting('riverWidth').isVisible(), false)
  await click('scapeNumbers')
  // The bar moves the same settings, also in one step each.
  await put(dial('Height'), 1)
  assert.equal(await setting('height').inputValue(), '160')
  assert.notEqual(await print(), mountains)
  assert.ok((await above()) > 5, 'The camera should stay above land that rises')
  await undo()
  await settle()
  assert.equal(await setting('height').inputValue(), '120')
  near(await print(), mountains, 0.01, 'The bar should undo in one step')
  // It makes way for whatever is selected, and for other pages.
  await click('landShapes')
  assert.equal(await get('scapeBar').isVisible(), false)
  await click('landScape')
  assert.equal(await get('scapeBar').isVisible(), true)
  await click('scapeVary')
  await root.locator('[data-option="2"]').click()
  await settle()
  assert.notEqual(await print(), mountains)
  await click('scapeVary')
  await undo()
  // Everything in the landscape is in one list.
  await click('islandsAdd')
  await settle()
  assert.equal(await root.locator('.layer').count(), 2)
  for (const key of Object.keys(islandSettings))
    assert.equal(await setting('island-' + key).count(), 1, key + ' has a slider')
  await slide('island-count', 5)
  await click('scapeArea')
  await settle()
  await fits('left')
  await slide('radius', 60)
  await shot('layers')
  await save()
  assert.equal(written().land.layers[1].area.radius, 60)
  assert.equal(written().land.islands.count, 5)
  await click('scapeClear')
  await settle()
  near(await print(), plain, 0.01, 'Clear should bring back flat ground')
  assert.equal(await get('scapeClear').isVisible(), false)
  await root.locator('[data-preset="skyIslands"]').click()
  await settle()
  await shot('islands')
  await save()
  assert.equal(written().ground.below.kind, 'clouds')
  // What lies around the world is with the sky, and the landscape set it too.
  await click('worldTab')
  await click('skyTab')
  assert.equal(await root.locator('[data-around].on').count(), 1)
  assert.equal(await root.locator('[data-around="clouds"].on').count(), 1)
  await root.locator('[data-around="void"]').click()
  await settle()
  assert.equal(await root.locator('[data-around="void"].on').count(), 1)
  await shot('void')
  await undo()
  await settle()
  assert.equal(await root.locator('[data-around="clouds"].on').count(), 1)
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
