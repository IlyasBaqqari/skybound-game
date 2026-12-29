import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The scene list: names, groups, picking several, searching, and hiding and locking.
const studio = await openStudio()
const { page, root, get, click, row, open, opened, files, save, shot, errors } = studio
page.setDefaultTimeout(9000)
const names = () => get('sceneAll').locator('.treeRow').allInnerTexts()
const saved = () => JSON.parse(files.scene)
const height = (x, z) => page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z])
const toggle = async (name, act) => {
  await row(name).hover()
  await row(name).locator(`[data-act="${act}"]`).click()
}
async function carry(from, to) {
  // The list settles first, as a save draws it again.
  await to.hover()
  await from.hover()
  const [a, b] = [await from.boundingBox(), await to.boundingBox()]
  await page.mouse.move(a.x + 80, a.y + 14)
  await page.mouse.down()
  await page.mouse.move(a.x + 86, a.y + 30, { steps: 3 })
  await page.mouse.move(b.x + 90, b.y + 14, { steps: 5 })
  await page.mouse.up()
}
try {
  await click('newWorld')
  await get('newName').fill('Scene')
  await click('createScene')
  await opened('Scene')
  await get('busy').waitFor({ state: 'hidden' })
  await save()
  const trees = Array.from({ length: 5 }, (_, i) => ({
    id: 'oak-' + i,
    style: 'highland-0',
    at: [30 + i * 6, 14, 40],
    size: [4.7, 9.9, 4.6],
  }))
  files.scene = JSON.stringify({
    ...saved(),
    props: trees,
    pieces: [
      { id: 'top', shape: 'peak', at: [0, 14, -80], size: [70, 40, 70], group: 'far-hills' },
      { id: 'low', shape: 'mound', at: [40, 14, -80], size: [40, 14, 40], group: 'far-hills' },
      { id: 'stone', shape: 'ball', at: [-60, 14, -20], size: [14, 11, 12] },
    ],
  })
  await open('Highland Park')
  await open('Scene')
  await click('sceneTab')
  await shot('scene-list')

  // Sections, clean names, and one row for many of the same thing.
  const [oak] = (await names()).filter((name) => name.endsWith('× 5'))
  assert.deepEqual(await names(), [
    'Essentials',
    'Start',
    'Land',
    'Far hills',
    'Rock',
    'Buildings and props',
    oak,
  ])
  await row('Far hills').locator('.turn').click()
  assert.deepEqual((await names()).slice(3, 6), ['Far hills', 'Hill', 'Peak'])

  // Names. Only the file's people see them, and the ids stay as they were.
  await row('Far hills').locator('.name').dblclick()
  await get('rowName').fill('The Fells')
  await page.keyboard.press('Enter')
  await row('The Fells').waitFor()
  await row('Rock').locator('.name').dblclick()
  await get('rowName').fill('Sitting stone')
  await page.keyboard.press('Enter')
  await save()
  assert.deepEqual(saved().groups, { 'far-hills': 'The Fells' })
  assert.equal(saved().pieces.find((o) => o.id === 'stone').name, 'Sitting stone')
  await open('Highland Park')
  await open('Scene')
  await click('sceneTab')
  await row('The Fells').waitFor()

  // Into a group and out again, each one step to undo.
  await carry(row('Sitting stone'), row('The Fells'))
  await save()
  assert.ok(saved().pieces.every((o) => o.group === 'far-hills'))
  if (!(await row('Sitting stone').isVisible())) await row('The Fells').locator('.turn').click()
  await carry(row('Sitting stone'), row('Start'))
  await save()
  assert.equal(saved().pieces.find((o) => o.id === 'stone').group, undefined)
  await click('undo')
  await save()
  assert.equal(saved().pieces.find((o) => o.id === 'stone').group, 'far-hills')
  await click('undo')
  await row('Sitting stone').waitFor()

  // Several at once, by row or by the row that stands for them.
  await row('Sitting stone').click()
  await row('The Fells').click({ modifiers: ['Meta'] })
  assert.equal(await get('landCount').textContent(), '3 shapes')
  await row(oak).click()
  assert.match(await get('groupInfo').textContent(), /^5 pieces/)
  await click('regroup')
  await save()
  assert.equal(new Set(saved().props.map((o) => o.group)).size, 1)
  await click('undo')

  // Search finds kinds as well as names.
  await get('findPlaced').fill('mountain')
  assert.ok((await names()).includes('Sitting stone'))
  assert.ok(!(await names()).includes('Start'))
  // From the start of a word, so tree doesn't find a street lamp.
  await get('findPlaced').fill('itting')
  assert.deepEqual(await names(), [])
  await get('findPlaced').fill('fells')
  assert.deepEqual((await names()).slice(0, 2), ['Land', 'The Fells'])
  await get('findPlaced').fill('')

  // Hidden land goes from the view, never from the file or a playtest.
  const tall = await height(0, -80)
  await toggle('The Fells', 'hidden')
  await page.waitForFunction(() => window.studioProbe.height(0, -80) < 16)
  await save()
  assert.equal(saved().pieces.length, 3)
  assert.ok(!JSON.stringify(saved()).includes('hidden'))
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
  assert.ok(Math.abs((await height(0, -80)) - tall) < 0.5)
  await click('back')
  await get('work').waitFor()
  await get('busy').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => window.studioProbe.height(0, -80) < 16)
  await click('sceneTab')
  await toggle('The Fells', 'hidden')
  await page.waitForFunction((y) => Math.abs(window.studioProbe.height(0, -80) - y) < 0.5, tall)

  // Locked pieces can be found here, but not moved or deleted.
  await toggle('Sitting stone', 'locked')
  await row('Sitting stone').click()
  assert.match(await get('select').getAttribute('class'), /on/)
  await page.keyboard.press('Delete')
  await studio.said('Unlock it')
  await toggle('Sitting stone', 'locked')

  // Saved views sit with the camera.
  await click('bookmark')
  await get('marks').getByText('1', { exact: true }).click()
  await save()
  assert.equal(saved().views.length, 1)
  await get('marks').locator('span').hover()
  await root.locator('#marks .gone').click()
  await save()
  assert.equal(saved().views, undefined)
  assert.deepEqual(errors, [])
  console.log('PASS scene list')
} catch (e) {
  await shot('scene-failed')
  throw e
} finally {
  await studio.close()
}
