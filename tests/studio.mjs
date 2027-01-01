// Original worlds and levels in Studio, from its menu to a saved draft.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import songs from '../src/worlds/music.json' with { type: 'json' }
import { launchBrowser } from './helpers/browser.mjs'
import { findInScene, openStudio } from './helpers/studio.mjs'

const studio = await openStudio()
const { page, root, get, click, row, open, opened, said, save, set, drag, slide, shot, errors } =
  studio
const middle = [695, 430]
try {
  assert.deepEqual(
    await page.evaluate(async () => {
      const { loopWindow } = await import('/src/studio/music.js')
      const getChannelData = () => [0, 1, 1, 1, 1, 0]
      return loopWindow({ sampleRate: 4, length: 6, numberOfChannels: 1, getChannelData }, true)
    }),
    [0.25, 1.25],
  )
  // The menu comes first. Everything built in code is marked, and nothing else is.
  const cards = get('catalogue').locator('.sceneRow').filter({ hasText: 'Worlds in the game' })
  assert.equal(await cards.locator('.sceneCard .legacy').count(), 3)
  assert.equal(await root.locator('.levelRow').count(), 28)
  assert.equal(await root.locator('.levelRow .legacy').filter({ hasText: 'Legacy' }).count(), 28)
  assert.equal(await page.locator('#brand svg').getAttribute('aria-label'), 'Skybound Studio')
  await shot('menu')
  await get('filters').getByText('Levels', { exact: true }).click()
  assert.equal(await root.locator('.worldCard').count(), 0)
  await get('filters').getByText('All', { exact: true }).click()
  await get('sceneSearch').fill('frostline')
  assert.equal(await root.locator('.levelRow').count(), 1)
  await open('Frostline Pass')
  await open('Highland Park')
  assert.equal(await page.evaluate(() => window.localStorage === window.sessionStorage), true)

  // Every asset is in one category, and the categories are one row that scrolls.
  const chips = get('category').locator('button'),
    names = await chips.allTextContents(),
    listed = []
  assert.deepEqual(names, ['Platforms', 'Rocks', 'Plants', 'Buildings', 'Decoration', 'Blocks'])
  await shot('assets')
  const tops = await chips.evaluateAll((all) => all.map((b) => b.offsetTop))
  assert.equal(new Set(tops).size, 1)
  assert.match(await get('category').getAttribute('class'), /after/)
  for (const name of names) {
    await get('category').getByText(name, { exact: true }).click()
    const cards = get('tiles').locator('.card')
    assert.ok((await cards.count()) > 3, name)
    listed.push(...(await cards.evaluateAll((all) => all.map((b) => b.dataset.asset))))
    await shot('assets-' + name.toLowerCase())
  }
  assert.equal(new Set(listed).size, listed.length)
  assert.equal(await get('tiles').getByText('undefined').count(), 0)
  await page.waitForFunction(
    () =>
      document.querySelector('#studio').shadowRoot?.querySelector('#category.before:not(.after)') ??
      document.querySelector('#category.before:not(.after)'),
  )
  // Types group their variants, and each category holds several types.
  await get('category').getByText('Platforms', { exact: true }).click()
  const groups = await get('tiles').locator('summary').allTextContents()
  assert.ok(groups.length >= 4, groups.join())
  assert.ok((await get('tiles').locator('.card').count()) >= 15)
  await click('worldTab')
  assert.match(await get('quota').textContent(), /300 \/ 300/)
  await shot('world')

  // The original worlds have no land shapes, so their water is still poured as pools.
  await click('terrainTab')
  await click('landBrushes')
  await click('top')
  await get('brushes').getByText('Lower', { exact: true }).click()
  await slide('worldRadius', 22)
  await slide('strength', 7)
  const point = [860, 485]
  await page.mouse.click(...point)
  assert.equal(await get('landShapes').isVisible(), false)
  await click('landPools')
  await click('hollow')
  await page.mouse.click(...point)
  await get('pools')
    .getByText(/Water 1/)
    .waitFor()
  const [x, y, z] = await page.evaluate(() => window.studioProbe.basinPoint())
  assert.ok(Number.isFinite(y))
  const [wet, line] = await page.evaluate(([x, z]) => window.studioProbe.water(x, z), [x, z])
  assert.ok(wet && Math.abs(line - y) < 0.02)
  await shot('water')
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

  // Place a deck, pull a face, turn it and copy it.
  await click('library')
  await click('home')
  await get('category').getByText('Platforms', { exact: true }).click()
  await root.locator('[data-asset="deck"]').click()
  await page.mouse.click(...middle)
  await get('inspector').waitFor()
  await click('extrude')
  await root.locator('.face').first().waitFor()
  assert.equal(await root.locator('.face').count(), 6)
  const top = await root.locator('.face').filter({ hasText: '+Y' }).boundingBox(),
    grip = [top.x + top.width / 2, top.y + top.height / 2],
    tall = Number(await get('h').inputValue())
  await drag(grip, [grip[0], grip[1] - 48], 3)
  assert.ok(Number(await get('h').inputValue()) > tall)
  await click('undo')
  assert.equal(Number(await get('h').inputValue()), tall)
  await click('rotate')
  await set('roll', 15)
  assert.equal(await get('roll').inputValue(), '15')
  await click('undo')
  await set('y', 108)
  // Every piece has a button to hide it. Copies share a row, so there are few enough here.
  const placed = async () => {
    await click('sceneTab')
    return get('sceneAll').locator('.treeRow [data-act=hidden]').count()
  }
  await click('clone')
  await click('undo')
  assert.equal(await placed(), 1)
  await click('redo')
  assert.equal(await placed(), 2)
  await click('delete')
  assert.equal(await placed(), 1)
  await click('terrainTab')
  await click('landBrushes')
  await get('brushes').getByText('Raise', { exact: true }).click()
  await drag([700, 507], [812, 540], 3)
  await click('undo')

  // Music, then save, export and reload.
  await click('worldTab')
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
  await save()
  const exported = page.waitForEvent('download')
  await click('fileMenu')
  await click('export')
  const file = await (await exported).path()
  await page.reload()
  await get('browser').waitFor()
  assert.equal(await cards.getByText('Edited').count(), 1)
  await open('Highland Park')
  await said('with your saved draft')
  await click('sceneTab')
  await row('Timber deck').click()
  assert.equal(await get('y').inputValue(), '108')
  const height = 108 + Number(await get('h').inputValue())
  await click('play')
  await get('run')
    .filter({ hasText: height.toFixed(1) + ' m' })
    .waitFor()
  await root.locator('#preview[aria-pressed="true"]').waitFor({ state: 'attached' })
  await page.keyboard.press('Escape')
  await get('work').waitFor()
  assert.equal(await get('preview').getAttribute('aria-pressed'), 'false')

  // Each scene keeps its own draft, and an exported one can be brought back.
  await open('Meadow Run')
  assert.equal(await get('trackName').textContent(), 'None')
  await open('Highland Park')
  await get('file').setInputFiles(file)
  await said('Imported')
  assert.equal(await get('trackName').textContent(), 'demo.wav')
  // One from before the game had music brings back the scene, and leaves the game's music alone.
  const old = JSON.parse(await readFile(file, 'utf8'))
  delete old.draft.track
  old.draft.volume = 0.45
  await get('file').setInputFiles({
    name: 'old.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(old)),
  })
  await page.waitForTimeout(500)
  assert.equal(await get('volume').inputValue(), String(songs.volume))
  const broken = JSON.parse(await readFile(file, 'utf8'))
  broken.draft.objects[0].w = -4
  await get('file').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(broken)),
  })
  await said('Invalid Skybound Studio file')
  assert.equal(await placed(), 1)
  // Leaving asks about changes that aren't saved.
  await click('browse')
  await get('catalogue').locator('.openScene').filter({ hasText: 'Meadow Run' }).first().click()
  await get('unsaved').waitFor()
  await click('stay')
  await save()

  // Originals can be moved, hidden and put back.
  for (const name of ['Highland Park', 'Saffron Rift', 'Solara Isles']) {
    const total = name === 'Solara Isles' ? 500 : 300
    if (name !== 'Highland Park') await open(name)
    await click('worldTab')
    assert.match(await get('quota').textContent(), RegExp(total + ' / ' + total))
    await click('settingsTab')
    await get('shape').selectOption('Coin')
    await click('sceneTab')
    await findInScene(get, 'Collectible ·')
    await set('x', 23)
    await click('delete')
    assert.match(await get('quota').textContent(), RegExp(total - 1 + ' / ' + total))
    await click('undo')
    assert.equal(await get('x').inputValue(), '23')
    await findInScene(get, name === 'Highland Park' ? 'oak' : 'palm')
    await set('z', 32)
    await click('revert')
    await save()
  }

  // The practice route in a level, measured and played.
  await open('Meadow Run')
  await click('worldTab')
  await click('settingsTab')
  await click('course')
  await click('sceneTab')
  // The deck it starts on is already selected, so its row is open.
  await row('Timber deck · 1').click()
  await click('measure')
  await row('Timber deck · 2').click()
  assert.match(await get('report').textContent(), /Gap 4.0 m/)
  await shot('route')
  await click('play')
  await get('run').filter({ hasText: '1 collectible' }).waitFor()
  assert.ok((await get('testing').boundingBox()).y < 15)
  await shot('playtest')
  await click('back')
  await opened('Meadow Run')
  assert.deepEqual(errors, [])

  // A file an ad blocker stops is reported, instead of loading forever.
  const browser = await launchBrowser({ loading: true })
  try {
    // One of the game's files, then one of Studio's own.
    for (const file of ['worlds/format/colliders.js', 'studio/assets.js']) {
      const blocked = await browser.newPage()
      await blocked.route('**/src/' + file, (route) => route.abort())
      await blocked.goto(page.url(), { waitUntil: 'commit' })
      await blocked.locator('#loading.failed').getByText('An ad blocker may have').waitFor()
      await blocked.close()
    }
  } finally {
    await browser.close()
  }
  console.log(
    'Studio passed: menu, assets, water, lava, undo, redo, music, save, export, reload, import, play and originals',
  )
} catch (e) {
  await shot('failed')
  throw e
} finally {
  await studio.close()
}
