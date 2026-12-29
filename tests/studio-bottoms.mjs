import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The bottoms of land, caves and pools: how deep, how flat, which way they lean, their own
// edges and surface, and what the runner meets there.
const studio = await openStudio()
const { page, root, get, click, row, open, opened, files, save, drag, slide, shot, errors } = studio
page.setDefaultTimeout(9000)
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed)
    console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + JSON.stringify(seen))
  if (!passed) failed.push(name)
}
const pieces = () => JSON.parse(files.bottoms).pieces ?? [],
  piece = (id) => pieces().find((p) => p.id === id),
  height = (x, z) => page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z]),
  settle = () => page.waitForTimeout(700),
  dot = (name) => root.locator(`[data-handle="${name}"]`)
async function middle(name) {
  await dot(name).waitFor()
  const box = await dot(name).boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
async function pull(name, x, y) {
  const from = await middle(name)
  await drag(from, [from[0] + x, from[1] + y])
  await settle()
  await save()
}
async function pick(name) {
  await click('sceneTab')
  await row(name).click()
  await click('focus')
  await page.waitForTimeout(800)
}
try {
  await click('newWorld')
  await get('newName').fill('Bottoms')
  await click('createScene')
  await opened('Bottoms')
  await get('busy').waitFor({ state: 'hidden' })
  await save()
  files.bottoms = JSON.stringify({
    ...JSON.parse(files.bottoms),
    pieces: [
      { id: 'hill', shape: 'mound', at: [-60, 45, -40], size: [40, 10, 36], joined: false },
      { id: 'rock', shape: 'ball', at: [0, 34, -40], size: [18, 14, 18] },
      { id: 'isle', shape: 'island', at: [60, 34, -40], size: [44, 22, 40] },
      { id: 'low', shape: 'mound', at: [-60, 14, 60], size: [30, 8, 30] },
      { id: 'pool', shape: 'pool', at: [0, 8, 60], size: [30, 6, 28], liquid: 'water', bumps: 0 },
      { id: 'cone', shape: 'cone', at: [70, 14, 60], size: [70, 34, 70], bumps: 0 },
      { id: 'cave', shape: 'cave', at: [70, 14, 70], size: [30, 14, 34], bumps: 0 },
    ],
  })
  await open('Highland Park')
  await open('Bottoms')

  // A hill kept off the ground comes with a bottom, and the view goes under it.
  await pick('Hill')
  await shot('bottom-hill-before')
  await dot('bottom').click()
  await page.waitForTimeout(800)
  check('the bar has the bottom', await get('landLow').isVisible(), 0)
  check(
    'and only that',
    !(await get('landFeel').isVisible()) && !(await dot('width').first().isVisible()),
    0,
  )
  await shot('bottom-hill')
  await pull('bottom', 0, 50)
  const deep = piece('hill').bottom?.deep
  check('its dot makes it deeper', deep > 16, piece('hill'))
  await pull('bottom-lean', 60, 0)
  check('it leans', Math.hypot(...(piece('hill').bottom.lean ?? [0, 0])) > 2, piece('hill').bottom)
  await pull('bottom-shape', 60, 0)
  check('it gets flatter', piece('hill').bottom.flat > 0.3, piece('hill').bottom)
  await slide('lowBumps', 0.9)
  await get('lowSurface').selectOption('stone')
  await settle()
  await save()
  const hill = piece('hill')
  check(
    'with its own edges and surface',
    hill.bottom.bumps === 0.9 && hill.bottom.surface === 'stone' && hill.bumps !== 0.9,
    hill,
  )
  await shot('bottom-hill-after')
  await click('undo')
  await save()
  check(
    'undo takes back one step',
    !piece('hill').bottom.surface && piece('hill').bottom.bumps === 0.9,
    piece('hill').bottom,
  )
  await click('redo')
  // Joined to the ground there is nothing to shape, but it is remembered.
  await click('landBottom')
  await click('groundJoin')
  await save()
  check(
    'joining keeps it',
    piece('hill').bottom?.deep === deep && piece('hill').joined !== false,
    piece('hill'),
  )
  await click('landBottom')
  check('and has none to shape', !(await get('landLow').isVisible()), 0)
  await click('groundApart')
  await settle()

  // A rock, and an island.
  await pick('Rock')
  await click('landBottom')
  await page.waitForTimeout(700)
  await pull('bottom', 0, 60)
  await slide('lowFlat', 0)
  await settle()
  await save()
  check('a rock', piece('rock').bottom.deep > 8 && piece('rock').bottom.flat === 0, piece('rock'))
  await shot('bottom-rock')
  await pick('Sky island')
  await click('landBottom')
  await page.waitForTimeout(700)
  const isle = piece('isle')
  await pull('bottom', 0, 40)
  const longer = piece('isle')
  check(
    'an island hangs lower from the same top',
    longer.size[1] > isle.size[1] + 2 &&
      Math.abs(longer.at[1] + longer.size[1] - isle.at[1] - isle.size[1]) < 0.02,
    [isle, longer],
  )
  await slide('lowFlat', 0.8)
  await settle()
  await shot('bottom-isle')

  // The bed of a pool. The water stays where it stood.
  await pick('Water')
  const bed = await height(0, 60),
    side = await height(8, 60),
    water = () => page.evaluate(() => window.studioProbe.liquid(0, 60)),
    before = await water()
  await click('landBottom')
  await pull('bottom', 0, 60)
  const after = await water()
  check('a deeper pool', (await height(0, 60)) < bed - 1, [bed, await height(0, 60)])
  check('with its water where it was', Math.abs(after.level - before.level) < 0.3, [before, after])
  await slide('lowFlat', 1)
  await settle()
  await save()
  const flat = await height(8, 60)
  check('and a flat bed', flat < side - 1, [side, flat])
  await shot('bottom-pool')

  // A cave's floor.
  await pick('Cave')
  await click('landBottom')
  await shot('bottom-cave-before')
  await pull('bottom', 0, 50)
  await save()
  check('a cave with a deeper floor', piece('cave').bottom?.deep > 5, piece('cave'))
  await shot('bottom-cave')
  await page.keyboard.press('Escape')
  check(
    'Escape leaves the bottom',
    !(await get('landLow').isVisible()) && (await get('landBar').isVisible()),
    0,
  )

  // It is all there in a playtest, and under the hill is open air.
  await save()
  const kept = files.bottoms
  await open('Highland Park')
  await open('Bottoms')
  await save()
  check('it is saved and read back the same', files.bottoms === kept, 0)
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
  const solid = (...at) => page.evaluate((at) => window.studioProbe.filled(...at), at)
  const tip = piece('hill').bottom.lean ?? [0, 0]
  const under = [
    await solid(-60 + tip[0] * 0.5, 45 - deep * 0.4, -40 + tip[1] * 0.5),
    await solid(-60, 45 - deep - 8, -40),
  ]
  check('solid to its bottom and open below', under[0] && !under[1], under)
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  console.log('PASS bottoms')
} catch (error) {
  await shot('bottoms-failed')
  if (failed.length) console.log('Failed before it stopped: ' + failed.join(', '))
  throw error
} finally {
  await studio.close()
}
