import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

// Pieces that are turned or tilted: their walls stop the runner where they are drawn, their
// tops carry them, and one too steep to stand on slides them off like a hill.
const block = (id, x, size, turn, look) => ({
  id,
  style: 'any-solid',
  at: [x, 14, 0],
  size,
  turn,
  solid: true,
  ...look,
})
const studio = await openStudio()
const { page, get, click, open, opened, files, shot, errors } = studio
page.setDefaultTimeout(8000)
async function drive(options) {
  const { trace } = await page.evaluate((o) => window.studioProbe.drive(o), options)
  const count = (name) => trace.filter((t) => t[name]).length
  return {
    trace,
    end: trace.at(-1),
    top: Math.max(...trace.map((t) => t.y)),
    ...Object.fromEntries(
      ['slide', 'slip', 'vault', 'run', 'crash', 'on'].map((name) => [name, count(name)]),
    ),
  }
}
const say = ({ trace, ...rest }) => JSON.stringify(rest)
const failed = []
function check(name, passed, seen) {
  if (process.env.SAY || !passed) console.log((passed ? 'ok   ' : 'FAIL ') + name + ' ' + say(seen))
  if (!passed) failed.push(name)
}
try {
  await click('newWorld')
  await get('newName').fill('Blocks')
  await click('createScene')
  await opened('Blocks')
  await get('busy').waitFor({ state: 'hidden' })
  files['blocks'] = JSON.stringify({
    ...JSON.parse(files['blocks']),
    props: [
      block('turned', 40, [12, 9, 4], [0, 45, 0]),
      block('low', 80, [12, 1.5, 6], [0, 30, 0]),
      // Tilted about their long side, sunk so that the slope starts in the ground.
      block('easy', -40, [8, 3, 24], [22, 0, 0], { at: [-40, 12, 0] }),
      block('steep', -80, [8, 6, 24], [58, 0, 0], { at: [-80, 9, 0] }),
      block('over', 0, [10, 1, 14], [15, 0, 0], { at: [0, 19, 0] }),
      { ...block('bent', 120, [6, 12, 6], [0, 0, 0]), form: { bend: 0.6 } },
    ],
  })
  await open('Highland Park')
  await open('Blocks')
  const colliders = () => get('collision').evaluate((input) => input.click())
  await colliders()
  await shot('shapes')
  await colliders()
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))

  // Straight at a wall that stands at 45 degrees: stopped, and carried along it.
  const into = await drive({ from: [40, 14], to: [40, -14], seconds: 2 })
  const off = ({ x, z }) => Math.abs((x - 40) * Math.SQRT1_2 + z * Math.SQRT1_2)
  check('stays out of a turned wall', Math.min(...into.trace.map(off)) > 2.2, into)
  check('slides along it', Math.abs(into.end.x - 40) > 2 && into.top < 14.1, into)
  // Beside it, in the air: a wall run goes along the wall and not along x or z.
  const wall = 2 + 0.5,
    spot = (along, out) => [
      40 + (along * Math.SQRT1_2 + out * Math.SQRT1_2),
      -along * Math.SQRT1_2 + out * Math.SQRT1_2,
    ]
  const along = await drive({
    from: spot(-9, wall),
    to: spot(6, wall - 0.4),
    sprint: true,
    speed: 9,
    jump: [30],
    seconds: 2,
  })
  check('runs along a turned wall', along.run > 20, along)
  const over = await drive({ from: [80, 9], to: [80, -9], sprint: true, jump: [70], seconds: 2 })
  check('vaults a low turned wall', over.vault && over.top > 15.4, over)

  // A gentle slope is walked up and down without a slip, wherever they are on it.
  for (const sprint of [false, true]) {
    const up = await drive({ from: [-40, 15], to: [-40, -15], sprint, seconds: 3 })
    check('climbs a gentle piece ' + sprint, up.top > 19 && up.slide + up.slip < 5, up)
  }
  const rest = await drive({ from: [-40, 0], to: [-40, -9], y: 26, hold: [], seconds: 2 })
  check(
    'stands on a gentle piece',
    rest.end.on && !rest.slide && Math.hypot(rest.end.x + 40, rest.end.z) < 0.1,
    rest,
  )
  // One steeper than a hill can be: no walking up, no standing, no jumping up it.
  const climb = await drive({ from: [-80, 15], to: [-80, -15], seconds: 3 })
  check('stops a walk up a steep piece', climb.top < 16.5, climb)
  const hops = Array.from({ length: 12 }, (_, i) => 60 + i * 30)
  const jumps = await drive({ from: [-80, 15], to: [-80, -15], jump: hops, seconds: 4 })
  check('cannot be jumped up', jumps.top < 19, jumps)
  const down = await drive({ from: [-80, -1], to: [-80, -9], y: 28, hold: [], seconds: 3 })
  check('slides off a steep piece', down.slide > 20 && down.end.y < 14.5, down)
  const kick = await drive({
    from: [-80, 2],
    to: [-80, -9],
    y: 24,
    hold: [],
    jump: [130],
    seconds: 3,
  })
  check('and can be kicked off', kick.end.z > down.end.z + 1, kick)
  const surfaced = await drive({ from: [-80, 15], to: [-80, -15], surf: 9, seconds: 2 })
  check('which a Super Run climbs', surfaced.top > 21 && !surfaced.crash, surfaced)
  // Under a leaning slab is still under it.
  const under = await drive({ from: [0, 12], to: [0, -12], jump: [60], seconds: 3 })
  check('walks beneath a leaning slab', under.top < 17.8 && under.end.z < -8, under)
  const bent = await drive({ from: [120, 9], to: [120, -9], seconds: 2 })
  check('meets the foot of a bent piece', bent.end.z > 2.8 && bent.end.z < 4, bent)
  await shot('shapes-play')
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  console.log('Studio shapes passed: turned walls, sloping tops, steep pieces, leaning slabs')
} catch (e) {
  await shot('failed-shapes')
  throw e
} finally {
  await studio.close()
}
