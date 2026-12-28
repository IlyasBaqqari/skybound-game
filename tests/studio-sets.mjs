import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Sets of levels, managed in Studio's menu. Everything is saved to the world order file,
// which the test keeps in memory.
const studio = await openStudio({ viewport: { width: 1400, height: 860 } })
const { page, root, get, click, shot, said, errors } = studio
const set = (id) => root.locator(`.levelSet[data-set="${id}"]`)
const names = (id) => set(id).locator('.levelRow b').allTextContents()
const titles = () => root.locator('.setTitle').evaluateAll((all) => all.map((el) => el.value))
const row = (name) => root.locator('.levelRow').filter({ hasText: name })
const stored = () =>
  page.evaluate(async () => {
    const { progression } = await (await fetch('/__studio/worlds')).json()
    return JSON.parse(progression)
  })
const told = (text) => get('menuUndo').filter({ hasText: text }).waitFor()
try {
  // The menu fills the page first, with nothing to go back to.
  assert.equal(await get('closeBrowser').isVisible(), false)
  await shot('sets')
  // Drag a level into another set.
  await row('Glacier Rise').dragTo(row('Crown').first())
  await said('Master Trials is only for the trials')
  await row('Glacier Rise').dragTo(row('Razor Ridge'))
  await told('Moved Glacier Rise to Super Dash')
  assert.ok((await names('super-dash')).includes('Glacier Rise'))
  assert.ok(!(await names('super-jump')).includes('Glacier Rise'))
  assert.ok((await stored()).levelSets.find((s) => s.id === 'super-dash').levels.includes(6))
  await get('menuUndo').locator('button').click()
  await told('Undone')
  assert.deepEqual((await names('super-jump'))[0], 'Glacier Rise')
  // Make a set, name it, fill it from the list on a row, and move it.
  await click('newSet')
  await told('Added New set')
  const fresh = root.locator('.levelSet[data-set="set-1"]')
  await fresh.locator('.setTitle').fill('Warm ups')
  await fresh.locator('.setTitle').press('Enter')
  await told('Renamed to Warm ups')
  await row('Tidal Lift').hover()
  await row('Tidal Lift').locator('select').selectOption('set-1')
  await told('Moved Tidal Lift to Warm ups')
  assert.deepEqual(await names('set-1'), ['Tidal Lift'])
  const order = await titles()
  await fresh.getByRole('button', { name: 'Move earlier' }).click()
  await told('Moved Warm ups')
  assert.equal((await titles()).indexOf('Warm ups'), order.indexOf('Warm ups') - 1)
  await shot('sets-new')
  // Removing it keeps its level.
  await fresh.getByRole('button', { name: 'Remove this set' }).click()
  await told('Removed Warm ups')
  const all = (await stored()).levelSets.flatMap((s) => s.levels)
  assert.equal(new Set(all).size, 28)
  // A level started from a set goes in it, and the menu can be closed again.
  await set('footwork').getByRole('button', { name: 'New level' }).click()
  await get('newName').fill('First hops')
  await click('createScene')
  await studio.opened('First hops')
  await get('busy').waitFor({ state: 'hidden' })
  assert.match(await get('sceneType').textContent(), /Footwork · 05/)
  await click('mainMenu')
  await get('closeBrowser').waitFor()
  assert.ok((await names('footwork')).includes('First hops'))
  await shot('sets-back')
  await click('closeBrowser')
  await get('browser').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('Level sets passed')
} catch (e) {
  await shot('sets-failed')
  throw e
} finally {
  await studio.close()
}
