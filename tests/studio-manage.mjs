import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The menu on each world: rename, duplicate, add to the game and take out, delete and undo.
const studio = await openStudio({ viewport: { width: 1400, height: 860 } })
const { page, root, get, click, shot, save, files, errors } = studio
const card = (name) => root.locator('.sceneCard').filter({ hasText: name }).last()
const item = (name) => get('sceneMenu').locator('button').filter({ hasText: name })
const manage = async (from, name) => {
  await from.locator('.more').click()
  if (name) await item(name).click()
}
const told = (text) => get('menuUndo').filter({ hasText: text }).waitFor()
const parse = (id) => JSON.parse(files[id])
try {
  // Original worlds have a menu, but can't be deleted.
  await manage(card('Highland Park'))
  assert.equal(await item('Delete').count(), 0)
  await shot('manage-original')
  await page.keyboard.press('Escape')
  assert.equal(await get('browser').isVisible(), true)

  // The test world is a start for new worlds, not a world of its own.
  assert.equal(await root.locator('[data-scene="file:test-world"]').count(), 0)
  await click('newWorld')
  assert.equal(await get('newStart').getByText('Starter course').isVisible(), false)
  await get('newStart').getByText('Test world').click()
  assert.equal(await get('newSize').isVisible(), false)
  await shot('manage-template')
  await get('newName').fill('Sandbox')
  await click('createScene')
  await studio.opened('Sandbox')
  await get('busy').waitFor({ state: 'hidden' })
  assert.ok(parse('sandbox').platforms.length > 40)
  assert.equal(parse('sandbox').name, 'Sandbox')

  // Renaming the open world keeps its file, and reaches the editor.
  await click('mainMenu')
  await manage(card('Sandbox'), 'Rename')
  await get('sceneName').fill('Quarry')
  await get('sceneName').press('Enter')
  await told('Renamed to Quarry')
  assert.deepEqual([Object.keys(files), parse('sandbox').name], [['sandbox'], 'Quarry'])
  assert.equal(await get('sceneTitle').textContent(), 'Quarry')
  await click('closeBrowser')
  await click('worldTab')
  await click('settingsTab')
  await get('worldGoal').fill('4')
  await get('worldGoal').press('Tab')
  await save()
  assert.deepEqual([parse('sandbox').name, parse('sandbox').goal], ['Quarry', 4])

  // A copy has its own name and file, and everything that was in the first.
  await click('mainMenu')
  await manage(card('Quarry'), 'Duplicate')
  await told('Made Quarry (1)')
  assert.deepEqual({ ...parse('quarry-1'), id: 'sandbox', name: 'Quarry' }, parse('sandbox'))

  // In the game it can't be deleted, from here or by asking the server.
  await manage(card('Quarry (1)'))
  await shot('manage-menu')
  await item('Add to the game').click()
  await told('Quarry (1) is in the game')
  await manage(card('Quarry (1)'))
  assert.equal(await item('Delete').isDisabled(), true)
  assert.match(await item('Delete').textContent(), /Remove it from the game first/)
  await shot('manage-in-game')
  await item('Remove from the game').click()
  await told('Quarry (1) is out of the game')

  // Deleting asks first, and can be undone.
  const text = files['quarry-1']
  await manage(card('Quarry (1)'), 'Delete')
  await shot('manage-delete')
  await click('deleteCancel')
  assert.equal(files['quarry-1'], text)
  await manage(card('Quarry (1)'), 'Delete')
  await click('deleteConfirm')
  await told('Deleted Quarry (1)')
  assert.equal(files['quarry-1'], undefined)
  assert.equal(await root.locator('.sceneCard').filter({ hasText: 'Quarry (1)' }).count(), 0)
  await get('menuUndo').locator('button').click()
  await told('Undone')
  assert.equal(files['quarry-1'], text)
  await card('Quarry (1)').waitFor()

  // Deleting the open world leaves nothing to go back to, and its name can be used again.
  await root.locator('[data-scene="file:sandbox"]').last().locator('.more').click()
  await item('Delete').click()
  await click('deleteConfirm')
  await told('Deleted Quarry')
  assert.equal(await get('closeBrowser').isVisible(), false)
  assert.deepEqual(Object.keys(files), ['quarry-1'])
  await click('newWorld')
  await get('newName').fill('Sandbox')
  await click('createScene')
  await studio.opened('Sandbox')
  await get('busy').waitFor({ state: 'hidden' })
  assert.equal(parse('sandbox').platforms, undefined)

  // A level goes back to its place in its set.
  await click('mainMenu')
  const set = root.locator('.levelSet[data-set="footwork"]')
  await set.getByRole('button', { name: 'New level' }).click()
  await get('newName').fill('First hops')
  await click('createScene')
  await studio.opened('First hops')
  await get('busy').waitFor({ state: 'hidden' })
  await click('mainMenu')
  const row = set.locator('.levelRow').filter({ hasText: 'First hops' })
  await manage(row, 'Delete')
  await click('deleteConfirm')
  await told('Deleted First hops')
  assert.equal(await row.count(), 0)
  await get('menuUndo').locator('button').click()
  await told('Undone')
  assert.equal(await row.count(), 1)
  assert.deepEqual(errors, [])
  console.log('Managing worlds passed')
} catch (e) {
  await shot('manage-failed')
  throw e
} finally {
  await studio.close()
}
