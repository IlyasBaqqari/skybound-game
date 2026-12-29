import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Land pieces: shapes that join into mountains, caves and sky islands. Placing them, pulling
// points about, what joins with what, and moving over and through the result.
const studio = await openStudio()
const { page, root, get, click, row, open, opened, files, save, set, slide, drag, shot, errors } =
  studio
page.setDefaultTimeout(9000)
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed)
    console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + JSON.stringify(seen))
  if (!passed) failed.push(name)
}
const pieces = () => JSON.parse(files.pieces).pieces ?? []
const height = (x, z) => page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z])
async function drive(options) {
  const { trace } = await page.evaluate((o) => window.studioProbe.drive(o), options)
  return {
    end: trace.at(-1),
    top: Math.max(...trace.map((t) => t.y)),
    far: Math.min(...trace.map((t) => t.z)),
    slide: trace.filter((t) => t.slide || t.slip).length,
  }
}
async function put(look) {
  files.pieces = JSON.stringify({ ...JSON.parse(files.pieces), pieces: look })
  await open('Highland Park')
  await open('Pieces')
}
try {
  await click('newWorld')
  await get('newName').fill('Pieces')
  await click('createScene')
  await opened('Pieces')
  await get('busy').waitFor({ state: 'hidden' })

  // Place one from Terrain.
  await click('terrainTab')
  const cards = get('shapePage').locator('[data-asset^="piece-"]')
  assert.equal(await cards.count(), 10)
  const page1 = await get('shapePage').evaluate((el) => {
    const box = el.closest('aside, .panel, #left') ?? el.parentElement
    return [box.scrollHeight, box.clientHeight]
  })
  check('the shapes fit without scrolling', page1[0] <= page1[1] + 1, page1)
  await shot('land-piece-cards')
  await cards.and(root.locator('[data-asset="piece-mound"]')).click()
  await get('hint').getByText('Place').waitFor()
  await page.mouse.click(780, 480)
  await get('landBar').waitFor()
  check('land has a bar, not the panel', !(await get('right').isVisible()), 0)
  await save()
  let [one] = pieces()
  check('a hill is placed and saved', one?.shape === 'mound' && pieces().length === 1, one)
  check('it is small and plain', one.size[0] <= 32 && one.bumps <= 0.2, one)
  const [x, , z] = one.at
  check('it raises the ground', (await height(x, z)) > 18, await height(x, z))

  // A ready-made mountain is a group of plain shapes, gone again in one undo.
  await root.locator('#wholeCards [data-asset="group-mountain"]').click()
  await get('hint').getByText('Place').waitFor()
  await page.mouse.click(620, 330)
  await page.waitForTimeout(600)
  await save()
  const parts = pieces().slice(1)
  check(
    'a mountain is a group',
    parts.length === 4 && new Set(parts.map((p) => p.group)).size === 1,
    parts,
  )
  check(
    'of basic shapes',
    parts.every((p) => ['cone', 'ridge'].includes(p.shape)),
    parts,
  )
  await click('undo')
  await save()
  check('and one undo removes it', pieces().length === 1, pieces())
  await click('sceneTab')
  await row('Hill').click()

  // Its size dots.
  await click('focus')
  await page.waitForTimeout(900)
  const middle = async (of) => {
    const box = await of.boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  const dot = (name) => middle(root.locator(`[data-handle="${name}"]`).first())
  const top = await dot('height')
  await drag(top, [top[0], top[1] - 70])
  await save()
  const taller = pieces()[0]
  check('the height dot', taller.size[1] > one.size[1] + 2, [one.size, taller.size])
  await click('undo')
  await save()
  check('undo puts it back', pieces()[0].size[1] === one.size[1], pieces()[0].size)
  for (const name of ['width', 'depth']) {
    await save()
    const before = JSON.stringify(pieces()[0].size),
      from = await dot(name)
    await drag(from, [from[0] + 34, from[1] + 22])
    await save()
    check('the ' + name + ' dot', JSON.stringify(pieces()[0].size) !== before, pieces()[0])
  }

  // Points on the land itself.
  await put([{ id: 'peak', shape: 'peak', at: [0, 14, 0], size: [90, 40, 90], seed: 3 }])
  await click('sceneTab')
  await row('Peak').click()
  await click('focus')
  await page.waitForTimeout(900)
  const points = () => pieces()[0].points ?? []
  // A faint dot turns into a point when it is dragged. Take one that no panel is over.
  const offers = await Promise.all((await root.locator('.pieceHandle.offer').all()).map(middle)),
    from = offers
      .filter(([x, y]) => x > 420 && x < 860 && y > 120 && y < 680)
      .sort((a, b) => a[1] - b[1])
      .at(1)
  await drag(from, [from[0], from[1] - 110])
  await save()
  const pulled = points()
  check('dragging a faint dot adds a point', pulled.length === 1, pulled)
  const [u, , t, du, dv, dt] = pulled[0] ?? [],
    at = [(u + du) * 90, (t + dt) * 90]
  check('and pulls the land up there', dv > 0.1 && (await height(...at)) > 24, {
    dv,
    up: await height(...at),
  })
  await shot('land-points')
  await page.keyboard.press('Delete')
  await save()
  check('Delete takes the point away, not the land', !points().length && pieces().length === 1, 0)
  await click('undo')
  await save()
  check('undo brings the point back', JSON.stringify(points()) === JSON.stringify(pulled), points())
  const clear = [from[0] - 60, from[1] + 70]
  await page.mouse.dblclick(...clear)
  await save()
  check('a double-click adds one', points().length === 2, points())
  await slide('pointReach', 0.6)
  await save()
  check('how much land follows', points()[1]?.[6] === 0.6, points())
  await page.keyboard.press('Escape')
  await row('Peak').click()
  await click('landNumbers')
  await click('pointsClear')
  await save()
  check('all of them can go', !points().length, points())
  await put([{ ...pieces()[0], points: pulled }])
  await click('sceneTab')
  await row('Peak').click()
  check('a saved point still pulls', (await height(...at)) > 24, await height(...at))

  await get('landShape').locator('[data-shape="mesa"]').click()
  await slide('piece-bumps', 0.8)
  await save()
  check('panel settings', pieces()[0].bumps === 0.8 && pieces()[0].shape === 'mesa', pieces()[0])

  // What melts with what.
  const ball = (id, x, more) => ({
    id,
    shape: 'ball',
    at: [x, 40, -60],
    size: [20, 20, 20],
    bumps: 0,
    joined: false,
    soft: 12,
    ...more,
  })
  await put([ball('a', -10), ball('b', 11)])
  const neck = await height(0.5, -60)
  await put([ball('a', -10, { group: 'one' }), ball('b', 11, { group: 'two' })])
  const apart = await height(0.5, -60)
  check('close pieces melt together', neck > 40 && neck < 58, neck)
  check('other groups stay separate', apart < 20, apart)

  // Thin and stretched shapes keep their size. A rock's outline is a little uneven.
  await put([
    {
      id: 'wall',
      shape: 'block',
      at: [0, 14, -60],
      size: [60, 20, 2.4],
      sharp: 1,
      bumps: 0,
      spread: 0,
    },
    { id: 'long', shape: 'ball', at: [0, 30, 0], size: [90, 12, 14], bumps: 0, joined: false },
  ])
  const wall = await height(0, -60),
    long = [await height(0, 0), await height(40, 0), await height(0, 9)]
  check('a thin wall stays', Math.abs(wall - 34) < 1, wall)
  check('a stretched ball', Math.abs(long[0] - 42) < 1 && long[1] > 34 && long[2] < 20, long)

  // Walk, slide and go through.
  await put([
    { id: 'hill', shape: 'mound', at: [0, 14, -60], size: [90, 16, 90] },
    { id: 'peak', shape: 'peak', at: [0, 14, 60], size: [40, 60, 40], bumps: 0 },
    { id: 'rock', shape: 'block', at: [90, 14, -60], size: [50, 30, 60], bumps: 0.2 },
    {
      id: 'cave',
      shape: 'block',
      at: [90, 13, -40],
      size: [10, 9, 80],
      hollow: true,
      bumps: 0.2,
      soft: 1,
    },
    { id: 'low', shape: 'island', at: [-90, 30, 90], size: [50, 24, 50] },
    { id: 'high', shape: 'island', at: [-90, 80, 90], size: [50, 24, 50] },
    { id: 'shaft', shape: 'passage', at: [-90, -6, -52], size: [14, 14, 60], turn: [90, 0, 0] },
    { id: 'room', shape: 'cave', at: [-90, -34, -72], size: [44, 18, 40] },
  ])
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
  const walk = await drive({ from: [0, 0], to: [0, -60], seconds: 9 })
  check('walks up a hill', walk.top > 27, walk)
  const slip = await drive({ from: [0, 52], to: [0, 60], hold: [], seconds: 3 })
  check('slides down a peak', slip.slide > 20 && slip.end.y < 30, slip)
  const cave = await drive({ from: [90, -10], to: [90, -90], seconds: 9 })
  check('walks through a cave', cave.far < -66 && cave.top < 20, cave)
  const fall = await drive({ from: [-90, -60], to: [-90, -90], y: -22, seconds: 4 })
  check('falls down a shaft into a room', fall.end.y < -20 && fall.far < -70, fall)
  const between = await drive({ from: [-90, 90], to: [-90, 80], y: 68, hold: [], seconds: 3 })
  check('stacked islands stay apart', between.end.y > 45 && between.end.y < 60, between)
  await click('back')
  await get('work').waitFor()

  // The bar: how it meets the ground, what it adds or takes away, and what joins with what.
  await put([
    { id: 'high', shape: 'ball', at: [0, 44, -60], size: [16, 12, 14], bumps: 0 },
    { id: 'near', shape: 'mound', at: [70, 14, -60], size: [30, 14, 30] },
  ])
  await click('sceneTab')
  await row('Rock').click()
  const beside = () => height(12, -60),
    kept = await beside()
  await click('groundExtend')
  await page.waitForTimeout(700)
  const risen = await beside()
  check('the ground comes up to a raised piece', kept < 16 && risen > 24, [kept, risen])
  await slide('piece-flare', 1)
  await page.waitForTimeout(700)
  check('and out as far as you like', (await height(32, -60)) > 20, await height(32, -60))
  await save()
  check('which the file keeps', pieces()[0].raised === true && pieces()[0].flare === 1, pieces()[0])
  await click('landNumbers')
  await set('y', 60)
  await page.waitForTimeout(700)
  check('it follows the piece', (await beside()) > risen + 8, await beside())
  await click('landCarve')
  await save()
  check('carving out', pieces()[0].shape === 'cave' && !pieces()[0].raised, pieces()[0])
  await click('landAdd')
  await save()
  check('and back, as it was', pieces()[0].shape === 'ball' && pieces()[0].raised, pieces()[0])
  await click('groundApart')
  await save()
  check('apart from the ground', pieces()[0].joined === false, pieces()[0])
  await row('Hill').click({ modifiers: ['Shift'] })
  await click('landJoin')
  await save()
  const [p, q] = pieces()
  check('Join makes one landform', p.group && p.group === q.group, [p.group, q.group])
  await click('landSplit')
  await save()
  const [r, t2] = pieces()
  check('Separate keeps them apart', r.group !== t2.group, [r.group, t2.group])
  await slide('landEdges', 0)
  await save()
  check(
    'a slider sets them all',
    pieces().every((o) => o.bumps === 0),
    pieces(),
  )

  // A group moves and copies as one, and can be kept in the library.
  await put([ball('a', -10, { group: 'one' }), ball('b', 11, { group: 'one' })])
  await click('sceneTab')
  await row('One').click()
  await click('landNumbers')
  await set('x', 60)
  await save()
  const moved = pieces().map((p) => p.at)
  check('a group moves together', moved[1][0] - moved[0][0] === 21 && moved[0][1] === 40, moved)
  await click('landCopy')
  await save()
  const copies = pieces()
  check('copies', copies.length === 4 && new Set(copies.map((p) => p.group)).size === 2, copies)
  await click('landNumbers')
  await click('landKeep')
  await get('status').filter({ hasText: 'Saved to Assets' }).waitFor({ state: 'attached' })
  await click('library')
  await click('savedTab')
  await get('tiles').locator('.card').first().click()
  await get('hint').filter({ hasText: 'Place Rock' }).waitFor()
  await page.mouse.click(700, 420)
  await save()
  const placed = pieces().slice(4)
  check(
    'a saved group is placed again, together',
    placed.length === 2 && placed[0].group === placed[1].group && placed[0].group !== 'one',
    placed,
  )
  assert.deepEqual(failed, [])
  assert.deepEqual(errors, [])
  console.log('PASS land pieces')
} catch (e) {
  await shot('land-pieces-failed')
  throw e
} finally {
  await studio.close()
}
