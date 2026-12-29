import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Every sculpting tool, used with the mouse.
const studio = await openStudio({ viewport: { width: 1400, height: 860 } })
const { page, root, get, click, slide, drag, shot, save, files, errors } = studio
const height = (x, z) => page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z])
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} and ${b}`)
const undo = () => page.keyboard.press('Meta+z')
const middle = [700, 430]
const settle = () => page.waitForTimeout(250)
const written = () => JSON.parse(Object.values(files)[0])
async function tool(name) {
  await get('brushes').getByText(name, { exact: true }).click()
}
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
  const flat = await height(0, 0)

  // ---- Sculpting
  await click('terrainTab')
  await click('landBrushes')
  await click('top')
  await page.waitForTimeout(500)
  await tool('Raise')
  await slide('worldRadius', 12)
  await slide('strength', 6)
  // One drag lifts evenly, even going over the same place again.
  await page.mouse.move(...middle)
  await page.mouse.down()
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(790, 430, { steps: 5 })
    await page.mouse.move(...middle, { steps: 5 })
  }
  await page.mouse.up()
  await settle()
  near(await height(0, 0), flat + 6, 0.2, 'One drag should lift by the height on the slider')
  await shot('sculpt')
  await undo()
  await settle()
  near(await height(0, 0), flat, 0.01, 'One undo should take back the whole drag')
  // Holding still keeps going.
  await page.mouse.move(...middle)
  await page.mouse.down()
  await page.waitForFunction((h) => window.studioProbe.height(0, 0) > h + 9, flat)
  await page.mouse.up()
  await undo()
  await settle()
  // Shift does the opposite.
  await page.keyboard.down('Shift')
  await drag(middle, [702, 430])
  await page.keyboard.up('Shift')
  await settle()
  near(await height(0, 0), flat - 6, 0.3, 'Shift should lower')
  await undo()
  // Level makes a plateau, and Slope a ramp up to it.
  await tool('Level')
  await slide('lift', 10)
  await drag(middle, [702, 430])
  await settle()
  near(await height(0, 0), flat + 10, 0.1, 'Level should raise a plateau')
  await tool('Slope')
  await drag([880, 430], middle, 8)
  await settle()
  near(await height(0, 0), flat + 10, 0.6, 'A slope should end on the plateau')
  const ramp = await page.evaluate(() =>
    Array.from({ length: 12 }, (_, i) => window.studioProbe.height(i * 3, 0)),
  )
  assert.ok(
    ramp.every((y, i) => !i || y <= ramp[i - 1] + 0.3),
    'A slope should only go one way: ' + ramp.map((y) => y.toFixed(1)),
  )
  await shot('ramp')
  for (const name of ['Smooth', 'Roughen', 'Terrace', 'Erase']) {
    const was = await print()
    await tool(name)
    await drag([660, 400], [780, 460], 8)
    await settle()
    assert.notEqual(await print(), was, name + ' should change the land')
    if (name === 'Erase') continue
    await undo()
    await settle()
    near(await print(), was, 0.01, name + ' should undo')
  }
  // Straight through the plateau from side to side.
  await tool('Tunnel')
  await slide('worldRadius', 4)
  await drag([620, 430], [790, 430], 6)
  await settle()
  await save()
  assert.ok(written().dug.length > 4, 'A tunnel should be a row of holes')
  await undo()
  await save()
  assert.ok(!written().dug?.length, 'One undo should fill the whole tunnel')
  const strokes = written().sculpt ?? written().brushes ?? written().strokes
  assert.ok(strokes?.length >= 3 && strokes.every((s) => s.path), 'Strokes are saved as paths')
  // Built again from its file, the land is the same.
  const land = await print()
  await studio.open('Meadow Run')
  await studio.open('Terrain')
  near(await print(), land, 1, 'Strokes should open as they were saved')
  assert.deepEqual(errors, [])
  console.log('Sculpting tools passed')
} catch (e) {
  await shot('sculpt-failed')
  throw e
} finally {
  await studio.close()
}
