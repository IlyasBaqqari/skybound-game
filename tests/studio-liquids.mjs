import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Water and lava as land shapes: placing them, filling hollows, raising the level, what joins
// with what, and swimming and burning in the result.
const studio = await openStudio()
const { page, root, get, click, row, open, opened, files, save, slide, drag, shot, errors } = studio
page.setDefaultTimeout(9000)
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed)
    console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + JSON.stringify(seen))
  if (!passed) failed.push(name)
}
const pieces = () => JSON.parse(files.liquids).pieces ?? []
// The liquid at a spot: its kind and how high it stands.
const at = (x, z) => page.evaluate(([x, z]) => window.studioProbe.liquid(x, z), [x, z])
const near = (a, b, by = 0.3) => Math.abs(a - b) < by
async function put(look) {
  files.liquids = JSON.stringify({ ...JSON.parse(files.liquids), pieces: look })
  await open('Highland Park')
  await open('Liquids')
  await click('sceneTab')
}
const settle = () => page.waitForTimeout(700)
const pool = (id, x, liquid, more) => ({
  id,
  shape: 'pool',
  at: [x, 8, -60],
  size: [32, 6, 28],
  liquid,
  bumps: 0,
  ...more,
})
try {
  await click('newWorld')
  await get('newName').fill('Liquids')
  await click('createScene')
  await opened('Liquids')
  await get('busy').waitFor({ state: 'hidden' })

  // Placed like a cave.
  await click('terrainTab')
  await shot('liquid-cards')
  await get('liquidCards').locator('[data-asset="piece-water"]').click()
  await get('hint').getByText('Place').waitFor()
  await page.mouse.click(780, 480)
  await get('landBar').waitFor()
  await settle()
  await save()
  const [one] = pieces()
  check('water is placed', one?.shape === 'pool' && one.liquid === 'water' && !one.name, one)
  const [x, , z] = one.at,
    first = await at(x, z)
  check('and filled', first?.kind === 'Water' && first.level > 12 && first.level < 14, first)
  await click('focus')
  await page.waitForTimeout(900)
  await shot('liquid-water')

  // Its level, by the dot and by the slider.
  const middle = async (of) => {
    const box = await of.boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  const dot = await middle(root.locator('[data-handle="level"]'))
  await drag(dot, [dot[0], dot[1] + 45])
  await settle()
  const lower = await at(x, z)
  check('the level dot', lower?.level < first.level - 0.4, [first, lower])
  await click('undo')
  await settle()
  check('undoes in one step', near((await at(x, z))?.level, first.level, 0.05), await at(x, z))
  await slide('piece-level', 0.5)
  await settle()
  check('the slider', near((await at(x, z))?.level, 14 - one.size[1] / 2), await at(x, z))
  await click('fillLava')
  await settle()
  await save()
  check(
    'turns to lava',
    (await at(x, z))?.kind === 'Lava' && pieces()[0].liquid === 'lava',
    pieces(),
  )
  await shot('liquid-lava')
  await click('fillNone')
  await settle()
  await save()
  check('and empties', !(await at(x, z)) && !pieces()[0].liquid, [await at(x, z), pieces()])

  // A hollow made with the brushes fills too, well past the shape itself.
  await put([])
  await click('terrainTab')
  await click('landBrushes')
  await get('brushes').getByText('Lower', { exact: true }).click()
  await slide('worldRadius', 60)
  await slide('strength', 10)
  await page.mouse.click(780, 480)
  await settle()
  await click('landShapes')
  await get('liquidCards').locator('[data-asset="piece-water"]').click()
  await page.mouse.click(780, 480)
  await get('landBar').waitFor()
  await settle()
  const low = await middle(root.locator('[data-handle="level"]'))
  await drag(low, [low[0], low[1] - 90])
  await settle()
  await save()
  const [dip] = pieces(),
    out = dip.at[0] + dip.size[0] / 2 + 6,
    beyond = await at(out, dip.at[2])
  check('a sculpted hollow fills', beyond?.kind === 'Water', [dip, out, beyond])
  await shot('liquid-hollow')

  // The same liquids join, and share one level. Water and lava stay apart.
  await put([pool('a', -12, 'water'), pool('b', 12, 'water', { level: 0.5 })])
  const [left, right] = [await at(-12, -60), await at(12, -60)]
  check('water joins water', left && near(left.level, right?.level, 0.01), [left, right])
  await row('Water').click()
  await slide('piece-level', 0.4)
  await settle()
  await save()
  check(
    'and they rise together',
    pieces().every((p) => near(p.level, 0.4, 0.02)),
    pieces().map((p) => p.level),
  )
  await put([pool('a', -12, 'water'), pool('b', 12, 'lava')])
  const [wet, hot] = [await at(-12, -60), await at(12, -60)]
  check('lava stays apart from water', wet?.kind === 'Water' && hot?.kind === 'Lava', [wet, hot])
  await row('Lava').click()
  await click('focus')
  await page.waitForTimeout(900)
  await shot('liquid-both')

  // On a slope it only holds what its low side can, and none at all where that is too low.
  const side = { id: 'side', shape: 'mound', at: [-100, 14, 60], size: [130, 14, 130], bumps: 0 }
  await put([side])
  const ground = await page.evaluate(() => window.studioProbe.height(-70, 60)),
    ledge = pool('ledge', -70, 'water', { at: [-70, ground - 6, 60], size: [24, 6, 24], level: 3 })
  await put([side, ledge])
  await settle()
  const held = await at(-70, 60)
  check('a slope holds what it can', held && held.level > ground - 5 && held.level < ground, {
    ground,
    held,
  })
  await row('Water').click()
  await settle()
  const says = await root.locator('[data-handle="level"]').getAttribute('data-name')
  check('and says it is full', says === 'Full to the brim', says)

  // In a cave, and on a sky island.
  await put([
    { id: 'hill', shape: 'mound', at: [0, 14, -60], size: [90, 22, 90] },
    { id: 'cave', shape: 'cave', at: [0, 13, -60], size: [36, 12, 60], liquid: 'lava', level: 0.4 },
    { id: 'sky', shape: 'island', at: [100, 40, 60], size: [70, 30, 60], group: 'isle' },
    pool('tarn', 100, 'water', { at: [100, 64, 60], size: [30, 6, 26], group: 'isle' }),
  ])
  await settle()
  const sky = await at(100, 60)
  check('a pool on a sky island', sky?.kind === 'Water' && sky.level > 66, sky)
  await row('Cave').click()
  await click('focus')
  await page.waitForTimeout(900)
  await shot('liquid-cave')
  await row('Isle').locator('.turn').click()
  await row('Water').click()
  await click('focus')
  await page.waitForTimeout(900)
  await shot('liquid-sky')

  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
  const probe = (name, ...args) =>
    page.evaluate(([name, args]) => window.studioProbe[name](...args), [name, args])
  await probe('drop', 100, sky.level + 1, 60)
  await page.waitForFunction(() => window.studioProbe.runner().swimming)
  await shot('liquid-swim')
  await probe('lavaBurns', true)
  await probe('lava', 0, 17, -60)
  await page.waitForFunction(() => window.studioProbe.burning())
  await click('back')
  await get('work').waitFor()
  assert.deepEqual(failed, [])
  assert.deepEqual(errors, [])
  console.log('PASS liquids')
} catch (e) {
  await shot('liquids-failed')
  if (failed.length) console.log('Failed before it stopped: ' + failed.join(', '))
  throw e
} finally {
  await studio.close()
}
