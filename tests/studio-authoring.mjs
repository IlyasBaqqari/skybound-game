import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { launchBrowser } from './helpers/browser.mjs'
import { instrumentStudio } from './helpers/studio-probes.mjs'

const server = await createServer({
  mode: 'studio',
  cacheDir: 'node_modules/.vite-author',
  server: { host: '127.0.0.1', strictPort: true, port: 5196 },
})
await server.listen()
let browser
try {
  browser = await launchBrowser()
  const page = await browser.newPage({
    viewport: { width: 1390, height: 860 },
    deviceScaleFactor: 0.35,
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(0, 500))
      console.error(errors.at(-1))
    }
  })
  await instrumentStudio(page)
  await page.goto('http://127.0.0.1:5196')
  const root = page.locator('#studio'),
    get = (id) => root.locator('#' + id),
    click = (id) => get(id).click()
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: 'test-artifacts/author-' + name + '.jpg', scale: 'css' })
  }
  const ready = async (name) =>
    page.waitForFunction((s) => document.title === 'Skybound Studio · ' + s, name)
  const centre = () => page.mouse.click(695, 430)
  const save = async () => {
    await click('save')
    await get('status').filter({ hasText: 'Saved locally' }).waitFor()
  }
  await ready('Highland Park')
  await click('terrainTab')
  await click('pathsTab')
  assert.ok((await get('pathList').locator('option').count()) > 10)
  await get('pathList').selectOption({ index: 1 })
  await get('pathStyle').selectOption('Road')
  await click('pathdraw')
  await page.mouse.move(600, 430)
  await page.mouse.down()
  await page.mouse.move(860, 440, { steps: 3 })
  await page.mouse.up()
  assert.ok(await get('pathList').inputValue())
  await shot('path')
  await click('library')
  await click('nativeTab')
  await get('tiles').locator('summary').first().click()
  await get('tiles').locator('.card').first().click()
  await centre()
  assert.equal(await get('inspector').isVisible(), true)
  await click('saveVariant')
  await get('status').filter({ hasText: 'Saved to Assets' }).waitFor()
  await shot('kit')
  await save()
  console.log('Native variants, path drawing and edits passed')
  async function create(name, kind) {
    await click('browse')
    await click('newScene')
    await get('newName').fill(name)
    await get('newMode').selectOption(kind)
    if (kind === 'World') await get('newType').selectOption('Checkpoint')
    await get('newEnv').selectOption('Tropical')
    await click('createScene')
    await ready(name)
  }
  await create('Atoll', 'World')
  assert.match(await get('quota').textContent(), /0 \/ 500/)
  await click('savedTab')
  await get('tiles').locator('.card').first().waitFor()
  await click('kitTab')
  await get('category').getByText('Gameplay').click()
  await root.locator('[data-asset="Collectible"]').click()
  await centre()
  // Areas are drawn from above, and colour and count what is inside.
  await click('areasTab')
  await click('area-circle')
  await page.mouse.move(695, 430)
  await page.mouse.down()
  await page.mouse.move(790, 430, { steps: 4 })
  await page.mouse.up()
  await get('rename').fill('Harbour')
  await get('rename').press('Tab')
  assert.match(await get('areaInfo').textContent(), /^1 collectible/)
  assert.match(await get('areaList').textContent(), /Harbour1/)
  await shot('area')
  await click('terrainTab')
  await click('top')
  await get('brushes').getByText('Raise', { exact: true }).click()
  await page.mouse.move(695, 430)
  await page.mouse.down()
  await page.waitForFunction(() => window.studioProbe.height(0, 0) > 17)
  await page.mouse.up()
  await page.keyboard.press('Meta+z')
  await page.waitForFunction(() => window.studioProbe.height(0, 0) === 14)
  await get('brushes').getByText('Dig', { exact: true }).click()
  await centre()
  await page.mouse.move(710, 454)
  await shot('dig')
  await get('brushes').getByText('Grow', { exact: true }).click()
  await centre()
  await click('play')
  await get('run').filter({ hasText: 'collectible' }).waitFor()
  await click('back')
  // A pool on a hill once drew over dry ground, so the player fell through it.
  await save()
  await create('Tarn', 'World')
  await click('terrainTab')
  await click('top')
  await get('brushes').getByText('Raise', { exact: true }).click()
  await get('worldRadius').fill('30')
  await page.mouse.move(695, 430)
  await page.mouse.down()
  await page.waitForFunction(() => window.studioProbe.height(0, 0) > 20)
  await page.mouse.up()
  await click('waterTab')
  await get('depth').fill('4')
  await centre()
  await page.waitForFunction(() => window.studioProbe.raised())
  // Filling the same place again selects that water instead of adding more.
  await centre()
  await centre()
  assert.equal(await get('pools').locator('.pool').count(), 1)
  const pool = await page.evaluate(() => window.studioProbe.raised())
  assert.ok(pool.bed > 15)
  await click('play')
  await page.evaluate((q) => window.studioProbe.drop(q.x, q.level + 3, q.z), pool)
  await page.waitForFunction(() => window.studioProbe.runner().swimming)
  await page.waitForTimeout(900)
  const swimmer = await page.evaluate(() => window.studioProbe.runner())
  assert.ok(swimmer.swimming && swimmer.y > pool.level - 1.3, JSON.stringify(swimmer))
  await click('back')
  await save()
  console.log('Blank checkpoint world, area, repeated brush, grouped undo and 3D sculpt passed')
  await create('Sprint', 'Level')
  assert.equal(await get('rules').isHidden(), true)
  assert.equal(await get('areasTab').isHidden(), true)
  await get('category').getByText('Gameplay').click()
  assert.equal(await root.locator('[data-asset="Flow bolt"]').count(), 0)
  await get('category').getByText('Platforms').click()
  await root.locator('[data-asset="masonry"]').click()
  await centre()
  // Arrows are separate pieces: each has a direction, and extruding moves none.
  for (let i = 0; i < 3; i++) await click('arrowAdd')
  const turns = () =>
    get('plan')
      .locator('.planArrow')
      .evaluateAll((all) => all.map((b) => [b.style.left, b.style.top, b.style.transform].join()))
  const before = await turns()
  assert.equal(new Set(before).size, 3)
  await get('w').fill('14')
  await get('w').press('Tab')
  assert.deepEqual(await turns(), before)
  assert.equal(await get('arrowSize').inputValue(), '0.5')
  await get('style').selectOption('raft')
  assert.deepEqual(await turns(), before)
  await click('undo')
  assert.equal(await get('style').inputValue(), 'masonry')
  await shot('platform')
  await click('play')
  await get('run').filter({ hasText: 'collectible' }).waitFor()
  await click('back')
  await save()
  await click('browse')
  await root.locator('.openScene').filter({ hasText: 'Atoll' }).click()
  await ready('Atoll')
  assert.match(await get('quota').textContent(), /1 \/ 500/)
  await click('browse')
  await root.locator('.openScene').filter({ hasText: 'Highland Park' }).first().click()
  await ready('Highland Park')
  assert.equal(await get('objects').locator('button').count(), 1)
  // Original worlds have their own areas, edited in the same way.
  const tally = (name) =>
    page.evaluate((n) => window.studioProbe.collectibles().filter((c) => c.area === n).length, name)
  await click('areasTab')
  assert.equal(await get('areaList').locator('button').count(), 14)
  assert.equal(await tally('Red Canyon'), 36)
  await get('areaList').getByText('Red Canyon').click()
  await get('w').fill('40')
  await get('w').press('Tab')
  const inside = await tally('Red Canyon')
  assert.ok(inside > 0 && inside < 36)
  await get('areaColors').locator('button').nth(1).click()
  const shades = await page.evaluate(() => [
    ...new Set(
      window.studioProbe
        .collectibles()
        .filter((c) => c.area === 'Red Canyon')
        .map((c) => c.color),
    ),
  ])
  assert.deepEqual(shades, [await get('areaColor').inputValue()])
  await click('revert')
  assert.equal(await tally('Red Canyon'), 36)
  await click('delete')
  assert.equal(await tally('Red Canyon'), 0)
  await click('undo')
  assert.equal(await tally('Red Canyon'), 36)
  await save()
  for (const title of ['Highland Park', 'Saffron Rift', 'Solara Isles', 'Meadow Run']) {
    if (title !== 'Highland Park') {
      await click('browse')
      await root.locator('.openScene').filter({ hasText: title }).first().click()
      await ready(title)
    }
    await click('library')
    await click('nativeTab')
    await get('tiles').locator('summary').first().waitFor()
    if (title !== 'Meadow Run') {
      assert.ok((await get('pathList').locator('option').count()) > 2)
      assert.ok((await get('areaList').locator('button').count()) >= 14)
    }
  }
  await click('sceneTab')
  await get('findOriginal').fill('log')
  await get('originals').locator('button').first().click()
  await get('marksOn').waitFor()
  await click('marksOn')
  await click('undo')
  assert.equal(await get('marksOn').isChecked(), true)
  assert.deepEqual(errors, [])
  console.log('Blank level, platform design, play, save and switch back passed')
} finally {
  await browser?.close()
  await server.close()
}
