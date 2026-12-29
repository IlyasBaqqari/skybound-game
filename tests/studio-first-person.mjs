import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// The first person view in a playtest: under a roof of land, and close beside a tilted piece,
// the view has to stay at the runner's eyes.
const { page, get, click, open, opened, files, save, shot, errors, close } = await openStudio()
page.setDefaultTimeout(9000)
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed)
    console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + JSON.stringify(seen))
  if (!passed) failed.push(name)
}
const eyes = (...at) => page.evaluate((at) => window.studioProbe.eyes(...at), at),
  level = ({ on, up, off }) => on && up > 1 && up < 2 && off < 0.9
try {
  await click('newWorld')
  await get('newName').fill('Eyes')
  await click('createScene')
  await opened('Eyes')
  await get('busy').waitFor({ state: 'hidden' })
  await save()
  files.eyes = JSON.stringify({
    ...JSON.parse(files.eyes),
    pieces: [
      { id: 'hill', shape: 'mound', at: [0, 14, -60], size: [70, 26, 60], bumps: 0 },
      { id: 'way', shape: 'passage', at: [0, 14, -60], size: [8, 7, 60], bumps: 0 },
      { id: 'pool', shape: 'pool', at: [60, 8, -60], size: [30, 6, 30], liquid: 'water', bumps: 0 },
    ],
    platforms: [
      { id: 'slab', style: 'block', at: [-60, 22, 0], size: [12, 1, 12], turn: [0, 0, 50] },
    ],
  })
  await open('Highland Park')
  await open('Eyes')
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
  const open_ = await eyes(30, 14.2, 40, 0)
  check('out in the open', level(open_), open_)
  const cave = await eyes(0, 15.2, -60, 0)
  check('in a tunnel', level(cave) && cave.y < 20, cave)
  await shot('first-person-cave')
  // Under the low side of a slab that leans over, where its box would push the view away.
  const under = await eyes(-60, 14.1, 0, 0.6)
  check('under a tilted piece', level(under), under)
  await shot('first-person-tilted')
  const pool = await eyes(60, 12.5, -60, 0)
  check('in a pool', pool.on && pool.off < 0.9, pool)
  await shot('first-person-pool')
  await eyes(30, 14.2, 40, 0, false)
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  console.log('PASS first person in Studio')
} finally {
  await close()
}
