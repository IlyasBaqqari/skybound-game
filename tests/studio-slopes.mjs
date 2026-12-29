import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// How the runner gets about on land shapes: up and down slopes, off steep ones, and over
// and along walls. The probe steps the game by hand, so timing doesn't matter.
const slope = (id, x, run, look) => ({
  id,
  shape: 'ramp',
  at: [x, 14, 0],
  size: [10, 8, run],
  landing: 0.001,
  surface: 'grass',
  ...look,
})
const block = (id, x, height) => ({
  id,
  shape: 'plateau',
  at: [x, 14, -60],
  size: [40, height, 16],
  edge: 0,
  corner: 0,
  join: 0,
  surface: 'stone',
})
const studio = await openStudio()
const { page, get, click, open, opened, files, shot, errors } = studio
page.setDefaultTimeout(15000)
async function drive(options) {
  const { trace } = await page.evaluate((o) => window.studioProbe.drive(o), options)
  const count = (name) => trace.filter((t) => t[name]).length
  return {
    end: trace.at(-1),
    top: Math.max(...trace.map((t) => t.y)),
    slide: count('slide') + count('slip'),
    vault: count('vault'),
    run: count('run'),
    crash: count('crash'),
  }
}
try {
  await click('newWorld')
  await get('newName').fill('Hills')
  await click('createScene')
  await opened('Hills')
  await get('busy').waitFor({ state: 'hidden' })
  files['hills'] = JSON.stringify({
    ...JSON.parse(files['hills']),
    terrain: [
      slope('gentle', -100, 16),
      slope('middling', -80, 10),
      slope('steep', -60, 5.3),
      slope('sheer', -40, 3.2),
      slope('rough', -20, 10, { bumps: 0.5, crag: 0.5, scale: 0.5 }),
      block('low', -60, 1.5),
      block('high', 20, 12),
    ],
  })
  await open('Highland Park')
  await open('Hills')
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))

  // Slopes a runner should manage, smooth and rough, walking and sprinting.
  for (const [name, x] of [
    ['gentle', -100],
    ['middling', -80],
    ['rough', -20],
  ])
    for (const sprint of [false, true]) {
      const { top, slide, crash } = await drive({
        from: [x, 14],
        to: [x, -14],
        sprint,
        seconds: 3,
      })
      const said = JSON.stringify({ name, sprint, top, slide, crash })
      assert.ok(top > 20.5, 'gets to the top ' + said)
      assert.ok(!slide && !crash, 'without slipping ' + said)
    }
  // And those that are too steep to climb, which also can't be stood on.
  for (const [name, x] of [
    ['steep', -60],
    ['sheer', -40],
  ]) {
    const up = await drive({ from: [x, 14], to: [x, -14], seconds: 3 })
    assert.ok(up.top < 17, name + ' stops a walk ' + up.top)
    const down = await drive({ from: [x, 0], to: [x, -14], y: 26, hold: [], seconds: 2 })
    assert.ok(down.slide > 5 && down.end.y < 15, name + ' slides ' + JSON.stringify(down))
  }
  await shot('slopes')

  const over = await drive({
    from: [-60, -45],
    to: [-60, -60],
    sprint: true,
    jump: [70],
    seconds: 2,
  })
  assert.ok(over.vault && over.top > 15.4, 'vaults a low wall ' + JSON.stringify(over))
  const along = await drive({
    from: [4, -51.5],
    to: [40, -51.8],
    sprint: true,
    jump: [60],
    seconds: 2,
  })
  assert.equal(along.run, 0, 'no wall runs on land ' + JSON.stringify(along))
  assert.ok(along.top < 18, 'or climbing it ' + JSON.stringify(along))
  const edge = await drive({ from: [20, -52.1], to: [20, -60], hold: [], seconds: 1 })
  assert.ok(edge.end.y > 25.9, 'stands at the edge of a cliff ' + JSON.stringify(edge))
  assert.deepEqual(errors, [])
  console.log('Studio slopes passed: climbing, sliding, vaulting, no wall runs, cliff edges')
} catch (e) {
  await shot('failed-slopes')
  throw e
} finally {
  await studio.close()
}
