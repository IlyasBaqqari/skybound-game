import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Playtests start as a player who has finished the game, unless World's Playtest page says
// otherwise. The developer tools can go back to an earlier save, which lasts until Studio
// is opened again.
const studio = await openStudio()
const { page, get, click, open, save, said, levels, errors, shot } = studio
const game = (code) => page.evaluate(code)
const playing = () =>
  page.waitForFunction(() => !document.body.classList.contains('editing') && window.skyboundDev)
const leave = async () => {
  await click('back')
  await get('work').waitFor()
}
try {
  await open('Highland Park')
  await click('play')
  await playing()
  const gear = page.locator('#outfits')
  await gear.waitFor()
  assert.deepEqual(await game(() => skyboundDev.state().collected.slice(0, 3)), [300, 300, 500])
  assert.equal(await game(() => skyboundDev.state().slots), 2)
  assert.match(await get('run').textContent(), /· 0 collectibles/)
  await shot('player')
  await gear.click()
  await page.locator('#wardrobe[open]').waitFor()
  await shot('player-gear')
  assert.equal(await page.locator('#wardrobe [data-locked]').count(), 0)
  await page.keyboard.press('o')
  await page.waitForFunction(() => !skyboundDev.state().paused)
  await page.keyboard.press('o')
  await page.locator('#wardrobe[open]').waitFor()
  await page.keyboard.press('o')

  // An earlier save, then back in the same playtest.
  await game(() => skyboundDev.loadPreset('before-first-outfit'))
  await page.waitForEvent('load')
  await playing()
  await page.waitForFunction(() => skyboundDev.state().collected[0] === 29)
  assert.match(await get('run').textContent(), /· 29 collectibles/)
  // The tools open again after a preset, over the playtest.
  await page.keyboard.press('Escape')
  await leave()
  await page.reload()
  await get('browser').waitFor()
  assert.equal(await game(() => skyboundDev.state().collected[0]), 300)

  // A save chosen in World, for a world made here. Nothing loads again until Play.
  const state = () => game(() => skyboundDev.state())
  const kept = (key) => page.evaluate((key) => JSON.parse(localStorage[key] ?? '{}'), key)
  const held = async () => (await kept('skybound-equipment-v1')).owned.sort()
  const choose = (id, value) => get(id).selectOption(value)
  const playtestPage = async () => {
    await click('worldTab')
    await click('playtestTab')
  }
  const playAgain = async () => {
    const loaded = page.waitForEvent('load')
    await click('spawn')
    await loaded
    await playing()
  }
  await click('newWorld')
  await get('newName').fill('Early')
  await click('createScene')
  await studio.opened('Early')
  await get('busy').waitFor({ state: 'hidden' })
  await click('worldTab')
  assert.match(await get('playtestTab').textContent(), /All unlocked/)
  await shot('playtest-world')
  await playtestPage()
  await choose('playFrom', 'rift-portal-ready')
  assert.deepEqual(
    await Promise.all(['jump', 'dash', 'surf'].map((kind) => get('play-' + kind).inputValue())),
    ['1', '0', '0'],
  )
  assert.equal(await get('power').locator('[value=Dash]').isDisabled(), true)
  await get('play-glider').setChecked(false)
  await get('play-wingsuit').setChecked(true)
  await choose('power', 'Jump')
  await shot('playtest')
  // Something to undo and something to redo, which the page loading again has to keep.
  await click('worldTab')
  await click('settingsTab')
  const goal = await get('worldGoal').inputValue()
  for (const value of ['7', '9']) {
    await get('worldGoal').fill(value)
    await get('worldGoal').blur()
  }
  await click('undo')
  await playAgain()
  let now = await state()
  assert.deepEqual([now.collected[0], now.slots, now.powers], [200, 1, ['jump']])
  assert.deepEqual(await held(), ['wingsuit'])
  await leave()
  assert.equal(await get('sceneTitle').textContent(), 'Early')
  await click('worldTab')
  await click('settingsTab')
  assert.equal(await get('worldGoal').inputValue(), '7')
  await click('redo')
  assert.equal(await get('worldGoal').inputValue(), '9')
  await click('undo')
  await click('undo')
  assert.equal(await get('worldGoal').inputValue(), goal)
  // Nobody else has changed the file, so the first save goes through.
  await save()

  // Gear and badges need no loading.
  await game(() => (window.sameLoad = true))
  await playtestPage()
  await get('play-glider').setChecked(true)
  await choose('play-jump', '3')
  await click('spawn')
  await playing()
  assert.equal(await game(() => window.sameLoad), true)
  assert.deepEqual(await held(), ['glider', 'wingsuit'])
  assert.equal((await kept('skybound-badges-v1')).jump, 3)
  await leave()

  // The choice is there next time, and going back to everything takes one more load.
  await click('worldTab')
  assert.match(await get('playtestTab').textContent(), /Custom/)
  await playtestPage()
  await get('playSlot').setChecked(true)
  await playAgain()
  assert.equal((await state()).slots, 2)
  await leave()
  await playtestPage()
  assert.equal(await get('play-jump').inputValue(), '3')
  await choose('playFrom', 'completionist-100')
  await playAgain()
  now = await state()
  assert.deepEqual([now.collected.slice(0, 3), now.slots], [[300, 300, 500], 2])

  // A blank save has as little as a new player, but still has the welcome to come.
  await game(() => skyboundDev.loadPreset('fresh-save'))
  await page.waitForEvent('load')
  await playing()
  await page.locator('#devTools[open]').waitFor()
  await page.keyboard.press('Escape')
  assert.equal((await kept('skybound-onboarding-v1')).phase, 'welcome')
  await leave()
  await playtestPage()
  await choose('playFrom', 'playground-ready-clean')
  await playAgain()
  assert.equal((await kept('skybound-onboarding-v1')).phase, 'ready')
  await leave()

  // A level that was changed elsewhere before the page loaded again still isn't replaced.
  await open('Meadow Run')
  await click('worldTab')
  await studio.slide('sun', 0.5)
  await save()
  const other = JSON.stringify({ light: { sun: 0.7 } })
  levels[1] = other
  await playtestPage()
  await choose('playFrom', 'rift-portal-ready')
  await playAgain()
  await leave()
  await studio.slide('sun', 0.6)
  await click('save')
  await said('changed outside Studio')
  assert.match(errors.pop(), /409/)
  assert.equal(levels[1], other)
  assert.deepEqual(errors, [])
  console.log('Studio player passed: everything unlocked, gear, earlier saves, a chosen save')
} catch (e) {
  await shot('failed-player')
  throw e
} finally {
  await studio.close()
}
