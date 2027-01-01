// Saving an original level in Studio puts the changes in the game itself.
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { injectMain, launchBrowser } from './helpers/browser.mjs'
import { findInScene, openStudio } from './helpers/studio.mjs'

const studio = await openStudio()
const { page, root, get, click, open, save, said, levels, shot, errors } = studio
page.setDefaultTimeout(15000)
const course = () => page.evaluate(() => window.studioProbe.course())
async function pick(search, index = 0) {
  await click('sceneTab')
  await findInScene(get, search, index)
}
async function shift(search, change, index) {
  await pick(search, index)
  for (const [id, amount] of Object.entries(change)) {
    const now = Number(await get(id).inputValue())
    await studio.set(id, +(now + amount).toFixed(3))
  }
}
async function put(kind, x, y) {
  await click('keyTab')
  await get('keyCards')
    .locator('[data-asset="' + kind + '"]')
    .click()
  await page.mouse.click(x, y)
  await get('inspector').waitFor()
}

// The real game, run by hand. `load` builds a level with the file that Studio saved for it.
const server = await createServer({
  cacheDir: join(tmpdir(), 'skybound-level-edits'),
  logLevel: 'error',
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null },
})
await server.listen()
const browser = await launchBrowser(),
  game = await browser.newPage(),
  skips = []
game.setDefaultTimeout(35000)
game.on('pageerror', (e) => errors.push(e.stack))
game.on('console', (m) => /Skybound skipped/.test(m.text()) && skips.push(m.text()))
if (!process.env.SHOTS) await game.addInitScript(() => (window.requestAnimationFrame = () => 0))
await injectMain(
  game,
  `
  import {levelEdits} from '/src/levels/edits.js'
  const place=p=>[p.x,p.y,p.z]
  window.load=(n,file)=>{delete levelEdits[n];if(file)levelEdits[n]=JSON.parse(file);build(n)
    return {course:[race.start,...route.filter(p=>p.order%4===0&&!p.gone)].map(p=>[...place(p),p.heading??0]),
      rings:rings.map(r=>place(r.position)),powers:abilities.built.map(a=>[a.kind,...place(a)]),
      placed:platforms.filter(p=>p.placed).map(p=>[p.id,...place(p)]),
      bolts:bolts.length,listening:!!blocks.userData.beforeBatch,sky:region.sky,light:region.light,
      marks:document.querySelectorAll('.segments b').length,bar:document.querySelector('#status').textContent}}
  // Stand on a gate, as a runner who got there would.
  const stand=p=>{transition.wipe=0;pos.set(p.x,p.y,p.z);player.vx=player.vy=player.vz=0;player.ground=p;player.flight=null;player.crash=null;step(1/120)}
  window.stand=(x,y,z)=>{stand(platforms.find(p=>p.placed&&Math.hypot(p.x-x,p.y-y,p.z-z)<.01));for(let i=0;i<12;i++)step(1/120);return state()}
  window.visit=n=>{for(const p of route.filter(p=>p.order%4===0&&!p.gone&&p.kind!=='finish').slice(0,n))stand(p);return state()}
  window.end=()=>{const p=route.at(-1);stand(p);step(1/120);return state()}
  // Jump, and see where that leaves them once they're down.
  window.hop=()=>{const from=place(pos);player.ground=null;player.vy=8;let wiped=false
    for(let i=0;i<240;i++){step(1/120);wiped||=!!transition.wipe}
    return [wiped,from,place(pos)]}
  window.fall=()=>{spawn();return state()}
  window.ground=(x,z)=>[height(x,z),surface.liquidAt?.(x,z)?.kind]
  const state=()=>({at:place(pos),passed:race.passed,won:race.won,next:race.nextGate,bar:document.querySelector('#status').textContent})
  `,
)
await game.goto('http://127.0.0.1:' + server.httpServer.address().port)
await game.waitForFunction(() => window.load, null, { polling: 100 })
const load = (n, file = levels[n]) => game.evaluate(([n, file]) => window.load(n, file), [n, file])
const near = (a, b, label) => {
  assert.equal(a.length, b.length, label)
  a.forEach((row, i) =>
    row.forEach((v, j) =>
      assert.ok(Math.abs(v - b[i][j]) < 0.02, `${label} ${i}: ${row} / ${b[i]}`),
    ),
  )
}

try {
  const plain = await load(1)
  assert.equal(plain.listening, false)

  await open('Meadow Run')
  near(await course(), plain.course, 'The same level in both')
  // Saving a level that hasn't changed leaves no file behind.
  await save()
  assert.deepEqual(levels, {})

  // Gates, the start and rings all move in the game, and what is put down is there too.
  await shift('Checkpoint gate', { x: 4, y: 2 })
  await shift('Start', { z: 3 })
  await shift('Collectible ·', { y: 1.5 })
  await pick('Collectible ·', 1)
  await click('delete')
  await pick('Checkpoint gate', 1)
  await click('customise')
  await put('Jump', 700, 430)
  await put('Collectible', 640, 470)
  await shot('level-edits')
  const edited = await course()
  await save()
  await said('Saved to the game')
  assert.equal(await get('published').isVisible(), false)
  const file = JSON.parse(levels[1])
  assert.equal(file.edits.length, 5)
  assert.equal(file.platforms.length, 1)

  const made = await load(1)
  near(made.course, edited, 'The edited course')
  assert.ok(Math.abs(made.course[0][2] - plain.course[0][2] - 3) < 0.01)
  assert.equal(made.rings.length, plain.rings.length)
  assert.equal(made.powers.length, plain.powers.length + 1)
  assert.equal(made.placed.length, 1)
  assert.equal(made.marks, plain.marks)
  assert.equal(made.bar, plain.bar)
  assert.equal(made.listening, false)

  // The course can still be finished, and the replaced checkpoint counts.
  const gates = plain.course.length - 1
  let now = await game.evaluate((n) => window.visit(n), gates)
  assert.equal(now.won, false)
  const [[, x, y, z]] = made.placed,
    before = now.passed
  now = await game.evaluate((at) => window.stand(...at), [x, y, z])
  assert.equal(now.passed, before + 1)
  now = await game.evaluate(() => window.fall())
  assert.ok(Math.hypot(now.at[0] - x, now.at[2] - z) < 1, 'Falling goes back to it')
  now = await game.evaluate(() => window.end())
  assert.equal(now.won, true)
  // A level without a file is as it was.
  assert.deepEqual(await load(1, null), plain)

  // It opens again as it was saved, in this browser or another.
  await open('Amber Crossing')
  await open('Meadow Run')
  near(await course(), edited, 'Opened again')
  await page.evaluate(
    () =>
      new Promise((done) => {
        const wipe = indexedDB.databases().then((all) => {
          for (const { name } of all) indexedDB.deleteDatabase(name)
        })
        wipe.then(done)
      }),
  )
  await page.reload()
  await get('browser').waitFor()
  await open('Meadow Run')
  near(await course(), edited, 'Opened from the game')
  const text = levels[1]
  await shift('Collectible ·', { y: 0 })
  await save()
  assert.deepEqual(JSON.parse(levels[1]), JSON.parse(text))

  // Everything else a level can hold: land, water, paths, a copy, a new start and finish,
  // an out of bounds area and a sky.
  const square = [
    -0.5, 1, -0.5, -0.5, 1, 0.5, 0.5, 1, 0.5, -0.5, 1, -0.5, 0.5, 1, 0.5, 0.5, 1, -0.5,
  ]
  const all = {
    light: { sun: 0.5 },
    sky: { top: '#220044' },
    start: { id: 'go', at: [plain.course[0][0], plain.course[0][1], plain.course[0][2] - 1] },
    bounds: [{ id: 'out', name: 'Out', shape: 'box', at: [200, 0, 200], size: [20, 60, 20] }],
    platforms: [{ id: 'end', style: 'finish', at: [150, 40, 150], size: [8, 1, 8] }],
    terrain: [{ id: 'hill', shape: 'hill', at: [-200, 10, -200], size: [60, 30, 60] }],
    strokes: [{ id: 'up', mode: 'Raise', at: [-100, 10, 200], radius: 25, strength: 20 }],
    paths: [
      {
        id: 'way',
        name: 'Way',
        style: 'Road',
        width: 5,
        points: [
          [0, 0],
          [60, 60],
        ],
      },
    ],
    copies: [
      { id: 'copy', name: 'Copy', at: [180, 30, 150], size: [6, 1, 6], solid: true, model: 'm1' },
    ],
    models: { m1: { position: square, color: square.map(() => 0.5) } },
  }
  const low = await game.evaluate(() => window.ground(-100, 200))
  const full = await load(1, JSON.stringify(all))
  assert.equal(full.light.sun, 0.5)
  assert.equal(full.sky.top, '#220044')
  assert.deepEqual(full.placed.map(([id]) => id).sort(), ['copy', 'end'])
  assert.ok(Math.abs(full.course[0][2] - plain.course[0][2] + 1) < 0.01)
  const [high] = await game.evaluate(() => window.ground(-100, 200))
  assert.ok(high > low[0] + 8, 'The land was raised ' + [high, low])
  const [hill] = await game.evaluate(() => window.ground(-200, -200))
  assert.ok(hill > 30, 'The hill is there ' + hill)
  const top = full.placed.find(([id]) => id === 'copy').slice(1)
  now = await game.evaluate((at) => window.stand(...at), top)
  assert.ok(Math.abs(now.at[1] - 31) < 0.05, 'The copy holds a runner up ' + now.at)
  // It's well away from the course, and can still be jumped on.
  const [wiped, from, to] = await game.evaluate(() => window.hop())
  assert.equal(wiped, false)
  near([to], [from], 'Back down on the copy')
  // The new finish needs the gates first.
  const end = full.placed.find(([id]) => id === 'end').slice(1)
  assert.equal((await game.evaluate((at) => window.stand(...at), end)).won, false)
  await game.evaluate((n) => window.visit(n), gates)
  assert.equal((await game.evaluate((at) => window.stand(...at), end)).won, true)

  // Out of bounds sends the player back.
  const over = { ...all, bounds: [{ ...all.bounds[0], at: [180, 33, 150] }] }
  await load(1, JSON.stringify(over))
  await game.evaluate((at) => window.stand(...at), top)
  assert.equal((await game.evaluate(() => window.hop()))[0], true)

  // Studio opens the same file, and saving it changes nothing.
  levels[1] = JSON.stringify(all)
  await open('Amber Crossing')
  await open('Meadow Run')
  await shot('level-edits-all')
  await get('sun').evaluate(() => {})
  await studio.slide('sun', 0.5)
  await save()
  assert.deepEqual(JSON.parse(levels[1]), all)

  // A level that someone else has changed since isn't replaced without a warning.
  levels[1] = JSON.stringify({ light: { sun: 0.7 } })
  await studio.slide('sun', 0.6)
  await click('save')
  await said('changed')
  assert.match(errors.pop(), /409/)
  assert.equal(JSON.parse(levels[1]).light.sun, 0.7)
  await save()
  assert.equal(JSON.parse(levels[1]).light.sun, 0.6)

  // Without another finish the last one can't go, and Save says so.
  await open('Amber Crossing')
  await pick('Finish gate')
  await click('delete')
  await save()
  assert.match(await get('published').innerText(), /A level needs a finish/)
  await shot('level-edits-report')
  await click('publishedClose')
  assert.equal(levels[2], undefined)

  // Every level still has its course once something in it has changed.
  for (let n = 1; n <= 28; n++) {
    const was = await load(n, null),
      is = await load(n, '{"light":{"sun":0.9},"edits":[]}')
    assert.deepEqual({ ...is, light: null, sky: null }, { ...was, light: null, sky: null })
  }
  assert.deepEqual(skips, [])
  assert.deepEqual(errors, [])
  console.log('Level edits passed')
} catch (e) {
  await page.screenshot({ path: 'test-artifacts/studio-level-edits-failure.png' })
  throw e
} finally {
  await browser.close()
  await server.close()
  await studio.close()
}
