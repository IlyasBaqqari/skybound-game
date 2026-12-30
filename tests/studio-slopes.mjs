import './helpers/no-screen.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createTakeoff } from '../src/effects/takeoff.js'
import { wallBeside } from '../src/core/angled-shapes.js'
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
// There is floor behind the edge of a turned slab whichever way it faces, and when someone
// catches it just past a corner. A climb that found none threw the runner out of the world.
for (let turn = 1; turn < 90; turn += 4) {
  const x = Math.cos((turn * Math.PI) / 180),
    z = Math.sin((turn * Math.PI) / 180),
    faces = [
      [x, 0, -z, 1.8],
      [-x, 0, z, 1.8],
      [z, 0, x, 4.8],
      [-z, 0, -x, 4.8],
      [0, 1, 0, 2],
      [0, -1, 0, 0],
    ].flat()
  for (let along = -1.93; along < 1.94; along += 0.05) {
    const out = -5.2,
      wall = wallBeside({ faces }, x * along + z * out, 0.5, 2.4, x * out - z * along, 0.92, 0.18)
    assert.ok(wall?.deep >= 2.9, 'floor behind the edge ' + JSON.stringify({ turn, along, wall }))
  }
}
// A round shape can be caught from any side, not only square on to one of its flat faces.
{
  const faces = [0, 1, 0, 2, 0, -1, 0, 0]
  for (let i = 0; i < 17; i++) {
    const turn = (i / 17) * Math.PI * 2
    faces.push(Math.cos(turn), 0, Math.sin(turn), 1.7)
  }
  for (let turn = 0; turn < 6.28; turn += 0.02) {
    const wall = wallBeside(
      { faces },
      2.1 * Math.cos(turn),
      0.5,
      2.4,
      2.1 * Math.sin(turn),
      0.92,
      0.18,
    )
    assert.ok(wall?.deep >= 2.5 && wall.top === 2, 'round at ' + turn + JSON.stringify(wall))
  }
  // While the outside of a square corner still belongs to neither wall.
  const box = [1, 0, 0, 1, -1, 0, 0, 1, 0, 0, 1, 1, 0, 0, -1, 1, 0, 1, 0, 2, 0, -1, 0, 0]
  assert.equal(wallBeside({ faces: box }, 1.3, 0.5, 2.4, 1.3, 0.92, 0.18), null)
}
// The ring an edge jump leaves lies along the ground it left, never down the drop beside it.
for (const [grade, x] of [
  [0, 0.1],
  [0, -0.1],
  [0.4, -0.1],
]) {
  const scene = new T.Scene(),
    fieldFloor = {},
    surface = { height: (at, z) => (at > 0 ? -20 : 0) + z * grade },
    takeoff = createTakeoff({ scene, spray: { kick() {} }, surface, fieldFloor })
  takeoff.jump({ x, y: 0, z: 0, ground: fieldFloor, edge: true, chain: 0 }, new T.Color())
  takeoff.step(0.1)
  const { way } = scene.children[0].geometry.attributes
  assert.ok(Math.abs(way.getZ(0) - grade) < 0.01, 'flat ring ' + [grade, x, way.getZ(0)])
}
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
    // A tilted roof hung from the edge of a level one. Its end leans back into the level one.
    platforms: [
      { id: 'level', style: 'block', at: [100, 24, 0], size: [10, 2, 10] },
      {
        id: 'tilted',
        style: 'any-platform',
        at: [100, 23.689, -9.505],
        size: [9, 0.8, 10],
        turn: [-18.08, 0, 0],
      },
      { id: 'level2', style: 'block', at: [130, 24, 0], size: [10, 2, 10] },
      {
        id: 'steeper',
        style: 'any-platform',
        at: [130, 23.089, -9.143],
        size: [9, 0.8, 10],
        turn: [-26, 0, 0],
      },
      {
        id: 'round',
        style: 'any-platform',
        at: [160, 14, 0],
        size: [3.4, 1.6, 3.4],
        form: { sides: 17, bevel: 0.2 },
      },
      {
        id: 'stump',
        style: 'any-platform',
        at: [190, 13, 0],
        size: [9, 3.4, 9],
        form: { sides: 17, taper: 0.12, bevel: 0.08 },
      },
      { id: 'home', style: 'house', at: [220, 13, 0], size: [16.5, 8, 9], turn: [0, 23, 0] },
      { id: 'porch', style: 'block', at: [203, 20, 0], size: [10, 2, 10] },
      // Planks resting on level roofs, by their low end and by their high end.
      { id: 'base', style: 'block', at: [-130, 24, 0], size: [10, 2, 20] },
      {
        id: 'up',
        style: 'any-platform',
        at: [-130, 28.818, -9.171],
        size: [5, 0.8, 20],
        turn: [20, 0, 0],
      },
      { id: 'top', style: 'block', at: [-160, 24, 0], size: [10, 2, 10] },
      {
        id: 'down',
        style: 'any-platform',
        at: [-160, 23.239, -8.743],
        size: [5, 0.8, 10],
        turn: [-26, 0, 0],
      },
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
  // Walking from one roof onto the other, whichever spot near the join each step lands on.
  for (const [x, end] of [
    [100, 22.5],
    [130, 21.5],
  ])
    for (let i = 0; i < 16; i++) {
      const down = await drive({ from: [x, -2 - i * 0.011], to: [x, -14], y: 26, seconds: 1.2 })
      const where = 'step ' + i + ' ' + JSON.stringify([x, down])
      const on = down.end.on && down.end.z < -8 && down.end.y > end
      assert.ok(on && !down.slide, 'crosses between roofs ' + where)
    }
  // Onto planks laid over the edge of a roof, walking and at a sprint.
  for (const sprint of [false, true])
    for (const [x, to] of [
      [-130, -7],
      [-160, -9],
    ]) {
      const { end, slide } = await drive({
        from: [x, 4],
        to: [x, -30],
        y: 26,
        sprint,
        seconds: 1.7,
      })
      assert.ok(end.z < to && !slide, 'walks onto a plank ' + JSON.stringify([x, sprint, end]))
    }
  const stump = await drive({ from: [190, 9], to: [190, 0], jump: [40], seconds: 1.2 })
  assert.ok(stump.vault, 'climbs a wall that leans in ' + JSON.stringify(stump))
  // Also from a standstill against it, all the way round.
  for (let turn = 0; turn < 6.28; turn += 0.7) {
    const from = [190 + 7 * Math.cos(turn), 7 * Math.sin(turn)],
      up = await drive({ from, to: [190, 0], jump: [100], seconds: 1.4 })
    assert.ok(up.vault, 'jumps up beside a wall ' + JSON.stringify([turn, up]))
  }
  // Up onto a round platform from wherever they come at it.
  for (let turn = 0; turn < 6.28; turn += 0.35)
    for (const jump of [22, 90]) {
      const from = [160 + 5 * Math.cos(turn), 5 * Math.sin(turn)],
        up = await drive({ from, to: [160, 0], jump: [jump], seconds: 1.2 })
      const where = JSON.stringify([turn, jump, up])
      assert.ok(up.vault && up.top > 15.5, 'climbs a round platform ' + where)
    }
  // Onto a house with a tiled edge, and never down through it.
  for (let i = 0; i < 8; i++) {
    const { end } = await drive({
      from: [200, i * 0.4 - 1.4],
      to: [220, 0],
      y: 22,
      sprint: true,
      jump: [30 + i * 4],
      seconds: 1.5,
    })
    assert.ok(end.y > 19, 'lands on the roof ' + JSON.stringify([i, end]))
  }
  // A jump works while running up a slope, without throwing anyone off the top of it.
  const flat = await drive({ from: [-130, 9], to: [-130, 0], y: 26, sprint: true, jump: [45] })
  for (const [tick, least] of [
    [130, 0.5],
    [145, 0.5],
    [160, 0],
    [175, 0],
  ]) {
    const plain = { from: [-130, 9], to: [-130, -40], y: 26, sprint: true, seconds: 2.4 },
      run = await page.evaluate((o) => window.studioProbe.drive(o).trace.map((t) => t.y), plain),
      jump = await page.evaluate((o) => window.studioProbe.drive(o).trace.map((t) => t.y), {
        ...plain,
        jump: [tick],
      }),
      clear = Math.max(...jump.map((y, i) => y - run[i])),
      said = JSON.stringify({ tick, clear, top: Math.max(...jump), flat: flat.top })
    assert.ok(clear > least, 'jumps clear of a slope ' + said)
    assert.ok(Math.max(...jump) < Math.max(...run) + flat.top - 26 + 0.5, 'no launch ' + said)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Studio slopes passed: climbing, sliding, vaulting, no wall runs, cliff edges, joined roofs, slope jumps',
  )
} catch (e) {
  await shot('failed-slopes')
  throw e
} finally {
  await studio.close()
}
