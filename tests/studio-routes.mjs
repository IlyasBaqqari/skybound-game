import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The Routes page: making a route, adding steps, and picking, moving, marking, naming and
// removing them from its list. A level's course uses the same page.
const studio = await openStudio()
const { page, root, get, click, open, opened, files, save, drag, shot, errors } = studio
page.setDefaultTimeout(9000)
const rows = get('routeRows').locator('.treeRow'),
  steps = get('routeRows').locator('.stepRow:not(.pressRow)'),
  row = (text) => rows.filter({ hasText: text }).first(),
  names = () => steps.locator('.name').allTextContents(),
  written = async (id = 'racer') => {
    await save()
    return JSON.parse(files[id]).routes ?? []
  },
  middle = async (of) => {
    const box = await of.boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
try {
  const deck = (id, name, x) => ({ id, name, style: 'deck', at: [x, 15, 0], size: [5, 1, 5] })
  await click('newWorld')
  await get('newName').fill('Racer')
  await click('createScene')
  await opened('Racer')
  await get('busy').waitFor({ state: 'hidden' })
  files.racer = JSON.stringify({
    ...JSON.parse(files.racer),
    platforms: ['One', 'Two', 'Three', 'Four'].map((name, i) => deck('d' + i, name, i * 10 - 15)),
    routes: [
      {
        id: 'dash',
        name: 'Dash',
        skill: 'Jump',
        steps: [{ object: 'd0' }, { object: 'd1' }, { object: 'd2' }],
      },
      { id: 'other', name: 'Other', steps: [{ object: 'd3' }] },
    ],
  })
  await open('Highland Park')
  await open('Racer')
  await click('worldTab')
  await click('routesTab')
  // Closed until you open one, with what players do there under the list.
  assert.equal(await rows.count(), 3)
  await shot('routes-closed')
  await row('Dash').click()
  assert.deepEqual(await names(), ['One', 'Two', 'Three'])
  assert.equal(await get('routeSkill').inputValue(), 'Jump')
  assert.equal(await get('stepEditor').isVisible(), false)
  // Picking a step picks its piece, and shows its gate instead.
  await row('Two').click()
  await get('inspector').waitFor()
  assert.equal(await get('rename').inputValue(), 'Two')
  assert.equal(await get('routeSkill').isVisible(), false)
  await get('stepGate').selectOption('hoop')
  await row('Two').hover()
  await shot('routes-step')
  await row('Two').locator('[data-act="check"]').click()
  let [dash] = await written()
  assert.equal(dash.steps[1].gate, 'hoop')
  assert.equal(dash.steps[1].checkpoint, true)
  // Dragged to the front, then back with one undo.
  const to = await steps.nth(0).boundingBox()
  await drag(await middle(row('Three').locator('.name')), [to.x + 80, to.y + 4], 8)
  assert.deepEqual(await names(), ['Three', 'One', 'Two'])
  await click('undo')
  assert.deepEqual(await names(), ['One', 'Two', 'Three'])
  // Let go where it was, nothing changes. On another route, it joins the end of it.
  await drag(await middle(row('One').locator('.name')), [to.x + 90, to.y + 20], 4)
  assert.deepEqual(await names(), ['One', 'Two', 'Three'])
  await drag(await middle(row('One').locator('.name')), await middle(row('Other')), 8)
  const [one, other] = await written()
  assert.deepEqual([one.steps.length, other.steps.length], [2, 2])
  await click('undo')
  // Something picked in the world opens its route and shows up here.
  await row('Dash').locator('[data-act="fold"]').click()
  assert.equal(await steps.count(), 0)
  await click('sceneTab')
  await get('findPlaced').fill('Four')
  await studio.row('Four').click()
  await click('worldTab')
  await click('routesTab')
  assert.deepEqual(await names(), ['Four'])
  assert.match(await row('Four').getAttribute('class'), /\bon\b/)
  // Its name is changed in place.
  await row('Dash').locator('.name').dblclick()
  await get('routeName').fill('Quick dash')
  await get('routeName').press('Enter')
  await row('Quick dash').waitFor()
  assert.equal((await written())[0].name, 'Quick dash')
  // A new one is ready for steps: a platform's neighbour, then open ground.
  await row('New route').click()
  await row('Done adding').waitFor()
  await page.mouse.click(700, 640)
  await page.mouse.click(860, 640)
  await row('Done adding').click()
  assert.equal(await row('Done adding').count(), 0)
  assert.equal((await written()).at(-1).steps.length, 2)
  await shot('routes-new')
  await row('Route 3').hover()
  await row('Route 3').locator('[data-act="delete"]').click()
  assert.equal((await written()).length, 2)
  await row('Quick dash').click()
  await row('Two').hover()
  await row('Two').locator('[data-act="remove"]').click()
  dash = (await written())[0]
  assert.deepEqual(
    dash.steps.map((s) => s.object),
    ['d0', 'd2'],
  )
  assert.equal(JSON.parse(files.racer).platforms.length, 4, 'Its platform stays')

  // A level has only its course, which is always open.
  await click('browse')
  await click('newLevel')
  await get('newName').fill('Lap')
  await get('newStart').locator('[data-value="course"]').click()
  await click('createScene')
  await opened('Lap')
  await get('busy').waitFor({ state: 'hidden' })
  await click('worldTab')
  await click('routesTab')
  assert.ok((await steps.count()) > 2)
  assert.equal(await row('New route').count(), 0)
  assert.match(await steps.last().textContent(), /Finish/)
  await shot('routes-course')
  assert.deepEqual(errors, [])
  console.log('Routes passed')
} catch (e) {
  await shot('routes-failed')
  throw e
} finally {
  await studio.close()
}
