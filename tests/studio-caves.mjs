import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Land with a roof: a tunnel through a block, a ball hanging over the ground, and the same
// block standing in the sea. Every way of moving has to stop at its walls and ceilings.
const block = {
  id: 'block',
  shape: 'plateau',
  at: [0, 14, -40],
  size: [60, 24, 50],
  edge: 0,
  corner: 0,
  join: 0,
  surface: 'stone',
}
const ball = { id: 'ball', shape: 'sphere', at: [60, 15, 0], size: [14, 12, 14], surface: 'stone' }
const tunnel = Array.from({ length: 11 }, (_, i) => ({
  id: 'dug-' + i,
  mode: 'Dig',
  at: [0, 17.6, -13 - i * 3],
  radius: 4,
}))
const studio = await openStudio()
const { page, get, click, open, opened, files, shot, errors } = studio
page.setDefaultTimeout(8000)
async function drive(options) {
  const { trace } = await page.evaluate((o) => window.studioProbe.drive(o), options)
  const count = (name) => trace.filter((t) => t[name]).length
  return {
    end: trace.at(-1),
    out: trace.find((t) => t.out)?.out,
    top: Math.max(...trace.map((t) => t.y)),
    low: Math.min(...trace.map((t) => t.y)),
    far: Math.min(...trace.map((t) => t.z)),
    ...Object.fromEntries(['slide', 'crash', 'on', 'swim'].map((name) => [name, count(name)])),
  }
}
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed)
    console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + JSON.stringify(seen))
  if (!passed) failed.push(name)
}
async function world(name, look) {
  const id = name.toLowerCase()
  if (!(await get('browser').isVisible())) await click('browse')
  await click('newWorld')
  await get('newName').fill(name)
  await click('createScene')
  await opened(name)
  await get('busy').waitFor({ state: 'hidden' })
  files[id] = JSON.stringify({ ...JSON.parse(files[id]), ...look })
  await open('Highland Park')
  await open(name)
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
}
async function leave() {
  await click('back')
  await get('work').waitFor()
}
try {
  await world('Caves', { terrain: [block, ball], dug: tunnel })
  const walk = await drive({ from: [0, -8], to: [0, -60], seconds: 6 })
  check('walks to the end of a tunnel', walk.far < -42 && walk.top < 18, walk)
  const jump = await drive({
    from: [0, -25],
    to: [0, -26],
    hold: [],
    jump: [5],
    lift: 14,
    y: 14.2,
    seconds: 1,
  })
  check('stops at the roof', jump.top < 19.8, jump)
  const dash = await drive({ from: [0, -8], to: [0, -60], dash: 60, seconds: 2 })
  check('a dash stops at the end wall', dash.far > -48 && dash.top < 18, dash)
  const side = await drive({ from: [0, -25], to: [20, -26], dash: 30, seconds: 2 })
  check('and at the side wall', side.end.x < 4.2 && side.top < 18, side)
  const under = await drive({ from: [60, 14], to: [60, -14], dash: 14, seconds: 1 })
  check('a dash stops at a hanging ball', under.far > 3.4 && under.top < 16, under)
  const run = await drive({ from: [60, 16], to: [60, -14], surf: 9, seconds: 2 })
  check('a Super Run crashes into a hanging ball', run.crash > 0, run)
  // Met at a slant, the way out is off the side it touched, not back along the run.
  const slant = await drive({ from: [68, 12], to: [52, -4], surf: 9, seconds: 2 })
  check(
    'and is thrown off the side it touched',
    slant.out && !slant.out[0] !== !slant.out[2],
    slant,
  )
  const climb = await drive({ from: [0, -25], to: [20, -26], surf: 9, seconds: 2 })
  check('and stays under the roof of a tunnel', climb.top < 18, climb)
  const tumble = await drive({
    from: [0, -16],
    to: [0, -60],
    y: 17,
    fall: 60,
    speed: 16,
    lift: -9,
    seconds: 2,
  })
  check('a tumble stays in the tunnel', tumble.crash && tumble.top < 18 && tumble.low > 13, tumble)
  await shot('caves')
  await leave()

  await world('Deep', { ground: { height: 14, sea: 18 }, terrain: [block, ball], dug: tunnel })
  const swim = await drive({ from: [20, -5], to: [20, -60], y: 17, seconds: 4 })
  check('swimmers stop at a sheer wall', swim.swim > 200 && swim.top < 19 && swim.far > -16, swim)
  const float = await drive({ from: [60, 16], to: [60, -14], y: 17, seconds: 4 })
  check('and at a hanging ball', float.swim > 200 && float.top < 19 && float.far > 4, float)
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  console.log('Studio caves passed: tunnels, roofs, dashes, Super Runs, tumbles, swimming')
} catch (e) {
  await shot('failed-caves')
  throw e
} finally {
  await studio.close()
}
