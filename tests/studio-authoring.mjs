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
  await get('variants').locator('button').first().click()
  await centre()
  assert.equal(await get('objectName').textContent(), 'Replica')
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
  await get('variants').locator('button').first().waitFor()
  await click('kitTab')
  await root.locator('[data-asset="Collectible"]').click()
  await centre()
  await click('worldTab')
  await get('poiName').fill('Harbour')
  await click('poiAdd')
  await centre()
  assert.match(await get('poiInfo').textContent(), /1 collectibles?/)
  await shot('poi')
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
  await save()
  console.log('Blank checkpoint world, area, repeated brush, grouped undo and 3D sculpt passed')
  await create('Sprint', 'Level')
  assert.equal(await get('rules').isHidden(), true)
  assert.equal(await root.locator('[data-asset="Flow bolt"]').isHidden(), true)
  await root.locator('[data-asset="Platform"]').click()
  await centre()
  await get('profile').selectOption('Round')
  await get('finish').selectOption('Metal')
  await get('arrows').fill('3')
  await get('arrows').press('Tab')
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
  for (const title of ['Highland Park', 'Saffron Rift', 'Solara Isles', 'Meadow Run']) {
    if (title !== 'Highland Park') {
      await click('browse')
      await root.locator('.openScene').filter({ hasText: title }).first().click()
      await ready(title)
    }
    await click('nativeTab')
    await get('variants').locator('button').first().waitFor()
    const variants = await get('pageNo').textContent()
    await get('nativeFamily').selectOption('All copies')
    const copies = await get('pageNo').textContent()
    console.log(title, variants, copies)
    if (title !== 'Meadow Run') assert.ok((await get('pathList').locator('option').count()) > 2)
    await get('nativeFamily').selectOption('All variants')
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
