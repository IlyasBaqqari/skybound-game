// A level sets its own slots, badges and gear, whatever the player has earned.
import assert from 'node:assert/strict'
import { openStudio } from './helpers/studio.mjs'

const studio = await openStudio()
const { page, get, click, open, save, files, shot, errors } = studio
page.setDefaultTimeout(15000)
const probe = (name, ...args) =>
  page.evaluate(([name, args]) => window.studioProbe[name](...args), [name, args])
const level = (id, name, player) =>
  JSON.stringify({
    format: 1,
    type: 'level',
    id,
    name,
    climate: 'highland',
    size: 'standard',
    ground: { height: 14, sea: null },
    start: { id: 'start', at: [0, 14, 0] },
    player,
    pickups: [
      { id: 'j1', kind: 'Jump', at: [0, 14, -8] },
      { id: 'j2', kind: 'Jump', at: [0, 14, -14] },
      { id: 'd1', kind: 'Dash', at: [0, 14, -20] },
    ],
    routes: [
      {
        id: 'course',
        name: 'Course',
        steps: [
          { id: 's1', at: [0, 14, -30], size: [6, 4, 3], checkpoint: true },
          { id: 's2', at: [0, 14, -40], size: [6, 4, 3] },
        ],
      },
    ],
  })
const given = { slots: 2, badges: { jump: 3 }, gear: ['wingsuit', 'glider'] }
const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))
async function play() {
  await click('play')
  await page.waitForFunction(() => !document.body.classList.contains('editing'))
}
async function back() {
  await click('back')
  await page.waitForFunction(() => document.body.classList.contains('editing'))
}

try {
  files.given = level('given', 'Given', given)
  files.plain = level('plain', 'Plain')
  const wrong = level('wrong', 'Wrong', { slots: 9, badges: { jump: 4 }, gear: ['rocket'] })
  await page.reload()
  await get('browser').waitFor()

  await open('Given')
  await play()
  const before = await saved()
  let kit = await probe('kit')
  assert.deepEqual([kit.slots, kit.badges, kit.gear], [2, [3, 0, 0], 'wingsuit'])
  assert.deepEqual(kit.choice, ['glider', 'wingsuit'])

  // Two jumps fit at badge III, and both pickups come back quickly.
  await probe('touch', 0, 14, -8)
  await probe('touch', 0, 14, -14)
  kit = await probe('kit')
  assert.deepEqual(kit.stack, ['jump', 'jump'])
  assert(
    kit.waits.slice(0, 2).every((wait) => wait > 0 && wait <= 1.4),
    'quick return: ' + kit.waits,
  )
  // There's no badge for the dash here, so it's only lent.
  await probe('touch', 0, 14, -20)
  kit = await probe('kit')
  assert.deepEqual([kit.lent, kit.stack], ['dash', ['dash', 'jump']])
  await probe('fail')
  kit = await probe('kit')
  assert.deepEqual([kit.stack, kit.lent, kit.waits], [[], null, [0, 0, 0]])

  // Either item can be used, and a restart keeps the choice.
  await page.waitForTimeout(700)
  await page.keyboard.press('1')
  assert.equal((await probe('kit')).gear, 'glider')
  await probe('restart')
  assert.equal((await probe('kit')).gear, 'glider')
  await page.click('#outfits')
  await page.click('#kitTab')
  await shot('level-gear')
  assert.equal(await page.locator('#kitBadges .earned').count(), 1)
  assert.equal(await page.locator('#kitItems .kitCard').count(), 2)
  await page.click('#closeLooks')
  assert.equal(await saved(), before, 'nothing is added to the save')
  await back()
  await click('sceneTab')
  await save()
  assert.deepEqual(JSON.parse(files.given).player, given)

  await open('Plain')
  await play()
  kit = await probe('kit')
  assert.deepEqual([kit.slots, kit.badges, kit.gear, kit.choice], [1, [2, 2, 2], null, []])
  await back()

  // Settings that make no sense are named, rather than quietly changed.
  const problems = await page.evaluate(async (text) => {
    const { read } = await import('/src/worlds/format/format.js')
    try {
      read(JSON.parse(text))
    } catch (e) {
      return e.message
    }
  }, wrong)
  for (const part of ['player.slots', 'player.badges.jump', 'player.gear'])
    assert(problems?.includes(part), part + ' in ' + problems)
  assert.deepEqual(errors, [])
  console.log('Level slots, badges and gear passed')
} finally {
  await studio.close()
}
