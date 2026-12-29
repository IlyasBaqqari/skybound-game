import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Each place a new world can start from: it opens, stands you on dry land, and is always the same.
const studio = await openStudio({ viewport: { width: 1200, height: 900 } })
const { page, root, get, click, shot, files, errors } = studio
const pick = (row, value) => get(row).locator(`[data-value="${value}"]`)
async function create(kind, id, name, picks = {}) {
  if (!(await get('browser').isVisible())) await click('browse')
  await click(kind === 'world' ? 'newWorld' : 'newLevel')
  await get('newName').fill(name)
  await pick('newStart', id).click()
  for (const [row, value] of Object.entries(picks)) await pick(row, value).click()
  await click('createScene')
  await studio.opened(name)
  await get('busy').waitFor({ state: 'hidden' })
  return JSON.parse(files[name.toLowerCase().replaceAll(' ', '-')])
}
try {
  await click('newWorld')
  await shot('templates')
  const tiles = get('newStart').locator('button:visible')
  const ids = await tiles.evaluateAll((all) => all.map((b) => b.dataset.value))
  assert.equal(ids.length, 10)
  for (const tile of await tiles.all())
    assert.match(await tile.locator('.view').getAttribute('style'), /url\(".*(webp|image)/)
  // Sizes are plain numbers, and more collectibles come with more room.
  assert.deepEqual(await get('newSize').locator('button').allTextContents(), [
    '640 m across',
    '960 m across',
  ])
  await pick('newType', 'checkpoint').click()
  assert.match(await pick('newSize', 'large').getAttribute('class'), /on/)
  // Only open ground leaves the surroundings to you.
  assert.equal(await get('newEnv').isVisible(), true)
  await pick('newStart', 'valley').click()
  assert.equal(await get('newEnv').isVisible(), false)
  await click('cancelNew')

  for (const id of ids.filter((id) => !['open', 'test'].includes(id))) {
    const file = await create('world', id, 'Try ' + id),
      floor = file.ground.sea ?? file.ground.below?.at ?? -Infinity
    assert.ok(file.sky || file.land.cover, id)
    assert.ok(file.props.length >= 90, id + ' has ' + file.props.length + ' plants')
    assert.ok(file.start.at[1] > floor + 2, id + ' starts on dry land')
    for (const { at } of file.props) assert.ok(at[1] > floor + 1, id + ' has a plant in the water')
    // The start stands on the ground the game builds, not above or under it.
    {
      const [x, y, z] = file.start.at
      const ground = await page.evaluate(([x, z]) => window.studioProbe.height(x, z), [x, z])
      assert.ok(Math.abs(ground - y) < 0.6, `${id} starts at ${y} on ground at ${ground}`)
    }
  }
  const same = ({ id, name, ...rest }) => JSON.stringify(rest)
  assert.equal(
    same(await create('world', 'valley', 'Again')),
    same(JSON.parse(files['try-valley'])),
  )
  // The test world has one of everything there is, with nothing standing in anything else.
  const yard = await create('world', 'test', 'Yard')
  const all = await page.evaluate(async () => {
    const [{ platformStyles, propStyles }, { surfaces, effects }, { gateStyles }, f, land, g, p] =
      await Promise.all(
        [
          'worlds/format/styles.js',
          'worlds/format/surfaces.js',
          'worlds/format/gates.js',
          'worlds/format/format.js',
          'worlds/format/land-pieces.js',
          'worlds/format/generic.js',
          'studio/piece-presets.js',
        ].map((path) => import('/src/' + path)),
      )
    return {
      platforms: Object.keys(platformStyles).filter((id) => platformStyles[id].only !== 'level'),
      props: Object.keys(propStyles),
      surfaces: Object.keys(surfaces),
      effects: Object.keys(effects).length,
      gates: Object.keys(gateStyles).length,
      paths: f.pathStyles,
      pickups: f.pickups,
      shapes: Object.keys(land.pieceShapes).filter((id) => !land.oldShapes.includes(id)),
      ready: Object.keys(g.types).flatMap((type) => p.startersOf(type).map(({ name }) => name)),
    }
  })
  const lacks = (wanted, there) => wanted.filter((one) => !there.includes(one))
  const blocks = yard.platforms.filter((o) => o.style === 'block' && o.material)
  assert.equal(yard.ground.surface, 'concrete')
  assert.deepEqual(
    lacks(
      all.platforms,
      yard.platforms.map((o) => o.style),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.props,
      yard.props.map((o) => o.style),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.ready,
      [...yard.platforms, ...yard.props].map((o) => o.name),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.shapes,
      yard.pieces.map((o) => o.shape),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.surfaces,
      yard.pieces.map((o) => o.surface),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.paths,
      yard.paths.map((o) => o.style),
    ),
    [],
  )
  assert.deepEqual(
    lacks(
      all.pickups,
      yard.pickups.map((o) => o.kind),
    ),
    [],
  )
  assert.equal(yard.routes[0].steps.length, all.gates)
  for (const id of all.surfaces)
    assert.ok(
      new Set(blocks.filter((o) => o.material === id).map((o) => o.effect)).size >= all.effects,
      id,
    )
  const flat = [...yard.platforms, ...yard.props].filter((o) => !o.turn)
  const over = (a, b) =>
    [0, 2].every((k) => Math.abs(a.at[k] - b.at[k]) < (a.size[k] + b.size[k]) / 2 - 0.05)
  assert.deepEqual(
    flat.flatMap((a, i) =>
      flat
        .slice(i + 1)
        .filter((b) => over(a, b))
        .map((b) => a.id + ' in ' + b.id),
    ),
    [],
  )
  // It has one portal, and its card leads to it instead of offering another.
  await click('keyTab')
  const portal = root.locator('[data-asset="Portal"]:visible')
  assert.match(await portal.textContent(), /Placed/)
  await portal.click()
  assert.equal(await get('x').inputValue(), '40')
  await click('delete')
  assert.equal(await portal.textContent(), 'Portal')
  await click('undo')
  assert.match(await portal.textContent(), /Placed/)
  // Each power has its full name and a picture of its own.
  const powers = []
  for (const [kind, name] of [
    ['Jump', 'Super Jump'],
    ['Dash', 'Super Dash'],
    ['Run', 'Super Run'],
    ['Flow bolt', 'Flow bolt'],
  ]) {
    const card = root.locator(`[data-asset="${kind}"]`)
    await card.scrollIntoViewIfNeeded()
    assert.equal(await card.locator('b').textContent(), name)
    powers.push(await card.locator('img').getAttribute('src'))
  }
  assert.equal(new Set(powers).size, 4)
  await shot('powers')
  await click('save')
  await get('save').getByText('Saved').waitFor()
  // Levels can start from the same places, at either size.
  const level = await create('level', 'canyon', 'Gorge run', { newSize: 'large' })
  assert.deepEqual([level.type, level.size, level.climate], ['level', 'large', 'rift'])
  assert.deepEqual(errors, [])
  console.log('Templates passed')
} catch (e) {
  await shot('templates-failed')
  throw e
} finally {
  await studio.close()
}
