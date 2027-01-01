import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { prepareTrack } from '../../tools/sounds/track.js'
import { launchBrowser } from './browser.mjs'
import { instrumentStudio } from './studio-probes.mjs'

// Opens Studio in its own browser. New and saved world files stay in memory, so a test
// never writes to the repository or depends on the worlds someone is working on.
export async function openStudio({ viewport = { width: 1390, height: 860 } } = {}) {
  const server = await createServer({
    mode: 'studio',
    cacheDir: join(tmpdir(), 'skybound-studio-check'),
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1', hmr: false, watch: null },
  })
  await server.listen()
  let browser
  try {
    browser = await launchBrowser()
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: process.env.SHOTS ? 1 : 0.35,
    })
    page.setDefaultTimeout(35000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.stack)
    })
    page.on('console', (m) => {
      if (m.type() !== 'error') return
      errors.push(m.text().slice(0, 500))
      console.error(errors.at(-1))
    })
    const codes = {},
      given = [],
      { files, levels } = await keepFiles(page, codes, given)
    await instrumentStudio(page)
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port)
    const root = page.locator('#studio'),
      get = (id) => root.locator('#' + id),
      click = (id) => get(id).click()
    const tools = {
      page,
      root,
      get,
      click,
      errors,
      files,
      levels,
      codes,
      given,
      async shot(name) {
        if (process.env.SHOTS)
          await page.screenshot({ path: 'test-artifacts/studio-' + name + '.jpg', scale: 'css' })
      },
      opened: (title) =>
        page.waitForFunction((s) => document.title === 'Skybound Studio · ' + s, title),
      // A row of the scene list, by name.
      row: (name) => sceneRows(get).filter({ hasText: name }).first(),
      // The short message at the bottom.
      said: (text) => get('status').filter({ hasText: text }).waitFor({ state: 'attached' }),
      async open(title) {
        if (!(await get('browser').isVisible())) await click('browse')
        await get('catalogue').locator('.openScene').filter({ hasText: title }).first().click()
        await tools.opened(title)
        await get('busy').waitFor({ state: 'hidden' })
      },
      async save() {
        await click('save')
        await get('dirty').getByText('Saved', { exact: true }).waitFor()
      },
      async set(id, value) {
        await get(id).fill(String(value))
        await get(id).press('Tab')
      },
      // Every slider takes the real value, even where its handle moves unevenly.
      slide: (id, value) =>
        get(id).evaluate((input, value) => {
          input.value = value
          input.dispatchEvent(new Event('input', { bubbles: true }))
          input.dispatchEvent(new Event('change', { bubbles: true }))
        }, value),
      async drag(from, to, steps = 4) {
        await page.mouse.move(...from)
        await page.mouse.down()
        await page.mouse.move(...to, { steps })
        await page.mouse.up()
      },
      async close() {
        await browser.close()
        await server.close()
      },
    }
    await get('browser').waitFor()
    return tools
  } catch (e) {
    await browser?.close()
    await server.close()
    throw e
  }
}

const sceneRows = (get) => get('sceneAll').locator('.treeRow:not(.sectionRow)')
// Search the scene list and select one of the pieces it finds.
export async function findInScene(get, text, index = 0) {
  await get('findPlaced').fill(text)
  const rows = sceneRows(get),
    single = rows.filter({ hasNot: get('sceneAll').page().locator('button.turn') })
  while ((await single.count()) <= index)
    await rows.locator('button[aria-label="Open"]').first().click()
  await single.nth(index).click()
}

// Answers Studio's file requests as its server does.
// `codes` holds the text of any code a test's worlds stand on, by name, and `given` what was
// saved for the original levels.
async function keepFiles(page, codes, given) {
  const files = {},
    levels = {}
  let progression = await readFile('src/worlds/progression.json', 'utf8')
  const presets = await readFile('src/studio/presets.json', 'utf8')
  const songs = {}
  await page.route('**/__studio/**', async (route) => {
    const request = route.request(),
      name = new URL(request.url()).pathname.split('/').pop()
    if (request.method() === 'GET')
      return route.fulfill({
        body: name === 'presets' ? presets : JSON.stringify({ files, levels, progression }),
      })
    if (name === 'progression') {
      const { value, was } = request.postDataJSON()
      if (progression !== was) return route.fulfill({ status: 409, body: 'Changed on disk' })
      progression = JSON.stringify(value)
      return route.fulfill({ body: progression })
    }
    if (name === 'track') {
      const id = new URL(request.url()).searchParams.get('id')
      try {
        const { mp3, list } = await prepareTrack(request.postDataBuffer())
        songs[id] = mp3
        return route.fulfill({ body: JSON.stringify(list) })
      } catch (e) {
        return route.fulfill({ status: 500, body: e.message })
      }
    }
    if (name === 'tracks') return route.fulfill({ body: '' })
    // An original's choice of music only has to last for the visit.
    if (name === 'music') return route.fulfill({ body: '' })
    // The same goes for what an original level gives the player.
    if (name === 'player') {
      given.push(request.postDataJSON())
      return route.fulfill({ body: '' })
    }
    if (name === 'remove') {
      const { id, was } = request.postDataJSON()
      if (JSON.parse(progression).worlds.some((w) => w.id === id))
        return route.fulfill({ status: 500, body: 'Remove it from the game first' })
      if (files[id] !== was) return route.fulfill({ status: 409, body: 'Changed on disk' })
      delete files[id]
      return route.fulfill({ body: '' })
    }
    if (name === 'level') {
      const { level, text, was } = request.postDataJSON()
      if ((levels[level] ?? null) !== was)
        return route.fulfill({ status: 409, body: 'This file has changed on disk' })
      if (text) levels[level] = text
      else delete levels[level]
      return route.fulfill({ body: '' })
    }
    if (name !== 'worlds') return route.fulfill({ status: 405, body: 'Not kept in this test' })
    const { id, text, was } = request.postDataJSON()
    if ((files[id] ?? null) !== was)
      return route.fulfill({ status: 409, body: 'This file has changed on disk' })
    files[id] = text
    return route.fulfill({ body: '' })
  })
  await page.route('**/assets/music/*.mp3*', (route) => {
    const song = songs[new URL(route.request().url()).pathname.match(/([^/]+)\.mp3$/)[1]]
    return song ? route.fulfill({ contentType: 'audio/mpeg', body: song }) : route.continue()
  })
  // The levels have no music of their own here, whatever they've been given in the game.
  const { tracks, ...songList } = JSON.parse(await readFile('src/worlds/music.json', 'utf8')),
    first = [...Object.values(songList.usual), 'none'],
    plain = {
      ...songList,
      originals: {},
      tracks: Object.fromEntries(first.map((id) => [id, tracks[id]])),
    }
  await page.route('**/src/worlds/music.json*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export default ' + JSON.stringify(plain),
    }),
  )
  // The real server finds new files by the next load.
  await page.route('**/src/worlds/registry.js*', async (route) => {
    const response = await route.fetch(),
      made = '[' + Object.values(files).join() + ']'
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        Object.keys(codes)
          .map(
            (name, i) =>
              `\nimport code${i} from '/src/worlds/code/${name}.js'\ncodes.set('${name}', code${i})`,
          )
          .join('') +
        `\nfor (const file of ${made}) if (!worlds.some((w) => w.id === file.id)) registerWorld(file)`,
    })
  })
  await page.route('**/src/worlds/code/*.js*', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop().slice(0, -3)
    if (!(name in codes)) return route.continue()
    return route.fulfill({ contentType: 'text/javascript', body: codes[name] })
  })
  return { files, levels }
}
