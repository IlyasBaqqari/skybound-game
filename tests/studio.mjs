import assert from 'node:assert/strict'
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
    deviceScaleFactor: process.env.SHOTS ? 1 : 0.4,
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
  assert.equal(await get('tiles').locator('button').count(), 29)
  assert.match(await get('quota').textContent(), /300 \/ 300/)
  if (process.env.SHOTS) await page.screenshot({ path: 'test-artifacts/studio.jpg' })
  const place = async (name) => {
    await root.locator('[data-asset="' + name + '"]').click()
    await page.mouse.click(695, 420)
    await get('inspector').waitFor()
  }
  await place('Water')
  const pool = async () =>
    Promise.all(['x', 'y', 'z'].map(async (id) => Number(await get(id).inputValue())))
  const [x, y, z] = await pool()
  const [wet, line] = await page.evaluate(([x, z]) => window.studioProbe.water(x, z), [x, z])
  assert.ok(wet && Math.abs(line - y - 1) < 0.02)
  await click('delete')
  await place('Lava')
  const lava = await pool()
  await click('play')
  await page.evaluate(([x, y, z]) => window.studioProbe.lava(x, y + 0.5, z), lava)
  await page.waitForFunction(() => window.studioProbe.burning())
  await click('back')
  await click('delete')
  await place('Deck')
  await click('select')
  await page.mouse.move(686, 425)
  await get('hint').filter({ hasText: 'Click to select' }).waitFor()
  await get('y').fill('108')
  await get('y').press('Tab')
  await click('clone')
  await click('undo')
  assert.equal(await get('objects').locator('button').count(), 1)
  await click('redo')
  assert.equal(await get('objects').locator('button').count(), 2)
  await click('delete')
  await click('worldTab')
  await get('brushes').getByText('Raise').click()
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
  await click('save')
  await get('status').filter({ hasText: 'Saved locally' }).waitFor()
  const exported = page.waitForEvent('download')
  await click('export')
  const file = await (await exported).path()
  await page.reload()
  await ready()
  await click('sceneTab')
  await get('objects').getByText('Deck 1').click()
  assert.equal(await get('y').inputValue(), '108')
  await click('play')
  await get('run').filter({ hasText: '108.6 m' }).waitFor()
  await root.locator('#preview[aria-pressed="true"]').waitFor({ state: 'attached' })
  await page.keyboard.press('Escape')
  await get('work').waitFor()
  assert.equal(await get('preview').getAttribute('aria-pressed'), 'false')
  await get('level').selectOption({ label: 'Meadow Run' })
  await ready()
  assert.equal(await get('trackName').textContent(), 'No track')
  await get('level').selectOption({ label: 'Highland Park' })
  await get('status').filter({ hasText: 'Restored' }).waitFor()
  await get('file').setInputFiles(file)
  await get('status').filter({ hasText: 'Imported' }).waitFor()
  assert.equal(await get('trackName').textContent(), 'demo.wav')
  async function save() {
    await click('save')
    await get('status').filter({ hasText: 'Saved locally' }).waitFor()
  }
  async function switchTo(label) {
    await get('level').selectOption({ label })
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
    await get('findOriginal').fill('mesh:')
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
  assert.equal(await get('objects').locator('button').count(), 11)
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
