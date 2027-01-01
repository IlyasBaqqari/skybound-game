import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Key items: the start, the portal, gear crates, collectibles, powers and the puzzle. Then the
// numbers you drag and the fog, which are set on other pages.
const studio = await openStudio()
const { page, get, click, open, opened, files, save, shot, slide, row, errors } = studio
page.setDefaultTimeout(9000)
const card = (kind) => get('keyCards').locator('[data-asset="' + kind + '"]')
const file = () => JSON.parse(files.keys)
async function put(kind, x, y) {
  await click('keyTab')
  await card(kind).click()
  await get('hint').getByText('Place').waitFor()
  await page.mouse.click(x, y)
  await get('inspector').waitFor()
}
try {
  await click('newWorld')
  await get('newName').fill('Keys')
  await click('createScene')
  await opened('Keys')
  await get('busy').waitFor({ state: 'hidden' })

  // One of each, on a page of their own, and none of them in Assets.
  await click('library')
  assert.equal(await get('category').getByText('Gameplay').count(), 0)
  await get('search').fill('paraglider')
  await get('tiles').locator('[data-asset="Gear crate"]').waitFor()
  await click('keyTab')
  assert.deepEqual(await get('keyCards').locator('h3').allTextContents(), [
    'Essentials',
    'Gear',
    'Collectibles and powers',
    'Puzzle',
  ])
  await shot('key-items')
  // A crate gives whatever is picked for it, starting with something the world doesn't have.
  await put('Gear crate', 640, 470)
  assert.equal(await get('gearItem').inputValue(), 'glider')
  await put('Gear crate', 760, 470)
  assert.equal(await get('gearItem').inputValue(), 'wingsuit')
  await get('gearItem').selectOption('glider')
  assert.match(await get('objectName').textContent(), /Paraglider crate/i)
  await get('gearItem').selectOption('wingsuit')
  assert.match(await get('objectName').textContent(), /Wingsuit crate/i)
  await click('keyTab')
  assert.equal(await card('Gear crate').locator('small').textContent(), '2 placed')
  await shot('gear-crates')
  await put('Collectible', 700, 560)
  await click('keyTab')
  assert.match(await card('Collectible').locator('small').textContent(), /^1 of \d+$/)
  // The puzzle's own settings show up with its first piece.
  assert.equal(await get('puzzleFields').isVisible(), false)
  await put('Puzzle piece', 600, 560)
  await click('keyTab')
  await get('puzzleReward').selectOption('jump')
  await shot('key-items-puzzle')

  // A power says whether it's needed to get on, and whether it lends the full charge.
  await put('Jump', 820, 560)
  assert.equal(await get('essential').isChecked(), false)
  await get('essential').check()
  await get('fullCharge').check()
  assert.equal(await get('needsBadge').isChecked(), false)
  await get('needsBadge').check()
  await shot('power-flags')
  // A run has no charge to lend, and neither means anything to a collectible.
  await put('Run', 880, 500)
  assert.equal(await get('fullCharge').isVisible(), false)
  await get('essential').check()
  await click('undo')
  await click('sceneTab')
  await row('Collectible').click()
  assert.equal(await get('powerFlags').isVisible(), false)
  await save()
  assert.deepEqual(
    file().pickups.map(({ kind, essential, fullCharge, needsBadge }) => [kind, essential, fullCharge, needsBadge]),
    [
      ['Jump', true, true, true],
      ['Run', undefined, undefined, undefined],
    ],
  )
  assert.deepEqual(
    file()
      .gear.map((g) => g.item)
      .sort(),
    ['glider', 'wingsuit'],
  )
  assert.equal(file().puzzle.reward, 'jump')
  await click('sceneTab')
  await row('Wingsuit crate').waitFor()

  // In play, a crate opens when you reach it.
  const { start = { at: [0, 14, 0] } } = file(),
    [x, y, z] = start.at
  files.keys = JSON.stringify({
    ...file(),
    start: { id: 'start', at: [x, y, z] },
    gear: [
      { id: 'glider', item: 'glider', at: [x + 1, y, z] },
      { id: 'wingsuit', item: 'wingsuit', at: [x + 30, y, z] },
    ],
  })
  await open('Highland Park')
  // A world that comes with the game lists its own crate and puzzle pieces here too.
  await click('keyTab')
  assert.equal(await card('Gear crate').locator('small').textContent(), '1 placed')
  assert.equal(await get('pieceList').locator('button').count(), 8)
  assert.equal(await get('puzzleFields').isVisible(), false)
  await shot('key-items-highland')
  await get('pieceList').locator('button').first().click()
  await get('inspector').waitFor()
  await click('sceneTab')
  await row('Paraglider crate').click()
  assert.equal(await get('gearItem').inputValue(), 'glider')
  await shot('highland-crate')
  await open('Keys')
  await click('spawn')
  await page.locator('#guideCard[open]').waitFor()
  assert.match(await page.locator('#guideCard').textContent(), /paraglider/i)
  await page.locator('#guideCard button').first().click()
  await page.locator('#guideCard').waitFor({ state: 'hidden' })
  await click('back')

  // A number changes when it is dragged, as one undo step. A click types in it.
  await click('worldTab')
  await click('settingsTab')
  const goal = get('worldGoal')
  await goal.fill('20')
  await goal.press('Tab')
  const box = await goal.boundingBox(),
    at = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(...at)
  await page.mouse.down()
  await page.mouse.move(at[0] + 40, at[1], { steps: 5 })
  await page.mouse.up()
  assert.equal(await goal.inputValue(), '30')
  assert.equal(await goal.evaluate((el) => el.getRootNode().activeElement === el), false)
  await page.keyboard.press('Meta+z')
  assert.equal(await goal.inputValue(), '20')
  await page.mouse.click(...at)
  await page.keyboard.type('45')
  await page.keyboard.press('Tab')
  assert.equal(await goal.inputValue(), '45')

  // The fog is as thick from high up as it is on the ground being looked at.
  await click('worldTab')
  await click('skyTab')
  // Read from a picture drawn after the change.
  const fog = () =>
    page.evaluate(async () => {
      const { y } = await window.studioProbe.lookout()
      return { ...window.studioProbe.fog(), high: y }
    })
  await click('top')
  await page.waitForTimeout(700)
  const usual = await fog()
  await slide('mist', 4)
  const thick = await fog()
  assert.ok(Math.abs(thick.density / usual.density - 4) < 0.05, JSON.stringify([usual, thick]))
  // The sky, clouds and scenery only fade once there is more fog than usual.
  assert.equal(usual.veil[0], 0)
  assert.ok(thick.veil[0] > 0 && thick.veil[1] > 0, String(thick.veil))
  // Seen from far away it thins so that the land still shows, but never because of the height.
  const shown = Math.min(1, 90 / (thick.high - 14))
  assert.ok(Math.abs(thick.density / thick.ground / shown - 1) < 0.1, JSON.stringify(thick))
  await slide('mist', 0)
  assert.equal((await fog()).density, 0)
  await page.keyboard.press('Meta+z')
  assert.ok((await fog()).density > 0)
  // It can also change with height, thinner or thicker further up.
  assert.equal((await fog()).layer[3], 0)
  assert.equal(await get('fogFields').isVisible(), false)
  await get('fogLayer').check()
  await slide('sky-fog-from', 20)
  await slide('sky-fog-over', 15)
  let { layer } = await fog()
  assert.ok(layer[0] > 0 && layer[1] === 0 && layer[2] === 20 && layer[3] === 15, String(layer))
  await slide('sky-fog-above', 8)
  layer = (await fog()).layer
  assert.ok(Math.abs(layer[1] / layer[0] - 2) < 0.01, String(layer))
  await shot('fog')
  await save()
  assert.deepEqual(file().sky.fog, { above: 8, from: 20, over: 15 })
  await click('spawn')
  await get('back').waitFor()
  await page.waitForFunction(() => window.studioProbe.fog().layer[3] === 15)
  await page.locator('#guideCard[open]').waitFor()
  await page.locator('#guideCard button').first().click()
  await page.locator('#guideCard').waitFor({ state: 'hidden' })
  await click('back')
  assert.deepEqual(errors, [])
  console.log('PASS studio key items')
} finally {
  await studio.close()
}
