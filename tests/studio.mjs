import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { launchBrowser } from './helpers/browser.mjs'
import { loopWindow } from '../src/studio/music.js'
import { instrumentStudio } from './helpers/studio-probes.mjs'

assert.deepEqual(
  loopWindow(
    { sampleRate: 4, length: 6, numberOfChannels: 1, getChannelData: () => [0, 1, 1, 1, 1, 0] },
    true,
  ),
  [0.25, 1.25],
)

const server = await createServer({
  mode: 'studio',
  cacheDir: 'node_modules/.vite-studio-check',
  server: { port: 5197, host: '127.0.0.1', strictPort: true },
})
await server.listen()
let browser
try {
  browser = await launchBrowser()
  const page = await browser.newPage({
    viewport: { width: 1390, height: 840 },
    deviceScaleFactor: process.env.SHOTS ? 1 : 0.35,
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 260))
  })
  page.setDefaultTimeout(35000)
  await instrumentStudio(page)
  await page.goto('http://127.0.0.1:5197')
  const root = page.locator('#studio')
  const get = (id) => root.locator('#' + id)
  const click = (id) => get(id).click()
  const ready = async () =>
    get('status')
      .filter({ hasText: /Ready|Restored/ })
      .waitFor()
  await ready()
  assert.equal(await page.evaluate(() => window.localStorage === window.sessionStorage), true)
  // Types group their variants, and each category holds several types.
  const groups = await get('tiles').locator('summary').allTextContents()
  assert.ok(groups.length >= 6, groups.join())
  assert.ok((await get('tiles').locator('.card').count()) >= 35)
  assert.match(await get('quota').textContent(), /300 \/ 300/)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio.jpg' })
  const place = async (name) => {
    await root.locator('[data-asset="' + name + '"]').click()
    await page.mouse.click(695, 420)
    await get('inspector').waitFor()
  }
  await click('browse')
  await root.locator('.worldCard').first().waitFor()
  assert.equal(await root.locator('.courseCard').count(), 28)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio-scenes.jpg' })
  await click('closeBrowser')
  await click('viewMenu')
  await click('free')
  await click('flat')
  await page.keyboard.press('Escape')
  await click('terrainTab')
  await click('isolate')
  await click('top')
  await get('presets').getByText('Basin').click()
  const point = [860, 485]
  await page.mouse.click(...point)
  await click('waterTab')
  await click('hollow')
  await page.mouse.click(...point)
  await get('pools')
    .getByText(/Water 1/)
    .waitFor()
  const [x, y, z] = await page.evaluate(() => window.studioProbe.basinPoint())
  assert.ok(Number.isFinite(y))
  const [wet, line] = await page.evaluate(([x, z]) => window.studioProbe.water(x, z), [x, z])
  assert.ok(wet && Math.abs(line - y) < 0.02)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio-water.jpg' })
  await get('pools').getByText('Change to lava').click()
  await get('pools')
    .getByText(/Lava 1/)
    .waitFor()
  // Placed lava follows the same switch as the game's. Play starts beside the pool.
  await page.evaluate(() => window.studioProbe.lavaBurns(false))
  await click('play')
  await page.evaluate(([x, y, z]) => window.studioProbe.lava(x, y - 0.1, z), [x, y, z])
  await page.waitForTimeout(1500)
  assert.equal(await page.evaluate(() => window.studioProbe.burning()), false)
  await page.evaluate(() => window.studioProbe.lavaBurns(true))
  await page.evaluate(([x, y, z]) => window.studioProbe.lava(x, y - 0.1, z), [x, y, z])
  await page.waitForFunction(() => window.studioProbe.burning())
  await click('back')
  await click('library')
  await click('home')
  await place('deck')
  await click('select')
  await page.mouse.move(686, 425)
  await get('hint').filter({ hasText: 'Click to select' }).waitFor()
  await click('extrude')
  await root.locator('.face').first().waitFor()
  assert.equal(await root.locator('.face').count(), 6)
  const topHandle = await root.locator('.face').filter({ hasText: '+Y' }).boundingBox()
  const mx = topHandle.x + topHandle.width / 2,
    my = topHandle.y + topHandle.height / 2
  await page.mouse.move(mx, my)
  await page.mouse.down()
  await page.mouse.move(mx, my - 48, { steps: 3 })
  await page.mouse.up()
  assert.ok(Number(await get('h').inputValue()) > 0.6)
  await click('undo')
  await click('rotate')
  await get('roll').fill('15')
  await get('roll').press('Tab')
  assert.equal(await get('roll').inputValue(), '15')
  await click('undo')
  await get('y').fill('108')
  await get('y').press('Tab')
  await click('clone')
  await click('undo')
  assert.equal(await get('objects').locator('button').count(), 1)
  await click('redo')
  assert.equal(await get('objects').locator('button').count(), 2)
  await click('delete')
  await click('terrainTab')
  await get('brushes').getByText('Raise', { exact: true }).click()
  await page.mouse.move(700, 507)
  await page.mouse.down()
  await page.mouse.move(812, 540, { steps: 3 })
  await page.mouse.up()
  await click('undo')
  await click('audioTab')
  const wav = Buffer.alloc(16044)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24)
  wav.writeUInt32LE(16000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(16000, 40)
  for (let i = 0; i < 8000; i++) wav.writeInt16LE(Math.round(Math.sin(i * 0.22) * 1000), 44 + i * 2)
  await get('track').setInputFiles({ name: 'demo.wav', mimeType: 'audio/wav', buffer: wav })
  await get('trackName').filter({ hasText: 'demo.wav' }).waitFor()
  await click('preview')
  await page.waitForFunction(
    () => document.querySelector('#studio').shadowRoot.querySelector('#audioTime').value > 0.1,
  )
  await click('preview')
  assert.equal(await get('elapsed').textContent(), 'Stopped')
  await click('save')
  await get('status').filter({ hasText: 'Saved locally' }).waitFor()
  const exported = page.waitForEvent('download')
  await click('fileMenu')
  await click('export')
  const file = await (await exported).path()
  await page.reload()
  await ready()
  await click('sceneTab')
  await get('objects').getByText('Timber deck 1').click()
  assert.equal(await get('y').inputValue(), '108')
  await click('play')
  await get('run').filter({ hasText: '109.4 m' }).waitFor()
  await root.locator('#preview[aria-pressed="true"]').waitFor({ state: 'attached' })
  await page.keyboard.press('Escape')
  await get('work').waitFor()
  assert.equal(await get('preview').getAttribute('aria-pressed'), 'false')
  await switchTo('Meadow Run')
  await ready()
  assert.equal(await get('trackName').textContent(), 'No track')
  await switchTo('Highland Park')
  await get('status').filter({ hasText: 'Restored' }).waitFor()
  await get('file').setInputFiles(file)
  await get('status').filter({ hasText: 'Imported' }).waitFor()
  assert.equal(await get('trackName').textContent(), 'demo.wav')
  // Projects from the first platform and area editors still open.
  const older = JSON.parse(await readFile(file, 'utf8'))
  Object.assign(older.draft.objects[0], {
    kind: 'Platform',
    profile: 'Round',
    finish: 'Metal',
    guides: 'Sides',
    arrows: 2,
    heading: 90,
    offset: 0,
    across: 0,
    ink: '#fff3cd',
  })
  delete older.draft.objects[0].style
  older.draft.pois = [{ id: 'old', name: 'Old place', x: 0, y: 14, z: 0, radius: 20, color: '#ff8744' }]
  await get('file').setInputFiles({
    name: 'older.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(older)),
  })
  await get('areaList').getByText('Old place').waitFor({ state: 'attached' })
  await click('sceneTab')
  await get('objects').locator('button').first().click()
  assert.equal(await get('style').inputValue(), 'round')
  assert.equal(await get('plan').locator('.planArrow').count(), 2)
  async function save() {
    await click('save')
    await get('status').filter({ hasText: 'Saved locally' }).waitFor()
  }
  async function switchTo(label) {
    await click('browse')
    await root.locator('.openScene').filter({ hasText: label }).first().click()
    await page.waitForFunction((s) => document.title === 'Skybound Studio · ' + s, label)
  }
  for (const name of ['Highland Park', 'Saffron Rift', 'Solara Isles']) {
    if (name !== 'Highland Park') await switchTo(name)
    await click('worldTab')
    assert.match(
      await get('quota').textContent(),
      name === 'Solara Isles' ? /500 \/ 500/ : /300 \/ 300/,
    )
    await get('shape').selectOption('Coin')
    await click('sceneTab')
    await get('findOriginal').fill('collectible')
    await get('originals').locator('button').first().click()
    await get('x').fill('23')
    await get('x').press('Tab')
    await click('delete')
    assert.match(await get('quota').textContent(), /299|499/)
    await click('undo')
    assert.equal(await get('x').inputValue(), '23')
    await get('findOriginal').fill(name === 'Highland Park' ? 'oak' : 'palm')
    await get('originals').locator('button').first().click()
    await get('z').fill('32')
    await get('z').press('Tab')
    await click('revert')
    await save()
  }
  await switchTo('Meadow Run')
  await click('sceneTab')
  await click('worldTab')
  await click('course')
  assert.equal(await get('objects').locator('button').count(), 9)
  await click('sceneTab')
  await click('measure')
  await get('objects').getByText('Deck · 2').click()
  assert.match(await get('report').textContent(), /Gap 4.0 m/)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio-route.jpg' })
  await click('play')
  await get('run').filter({ hasText: '1 collectible' }).waitFor()
  assert.ok((await get('testing').boundingBox()).y < 15)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio-playtest.jpg' })
  await click('back')
  assert.deepEqual(errors, [])
  console.log(
    'Studio passed: assets, undo, redo, audio, save, export, reload, play, level separation, import',
  )
} finally {
  await browser?.close()
  await server.close()
}
