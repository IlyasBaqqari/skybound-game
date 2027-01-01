// A level sets its own slots, badges and gear, whatever the player has earned, and Studio's
// Player page changes them.
import assert from 'node:assert/strict'
import { findInScene, openStudio } from './helpers/studio.mjs'

const studio = await openStudio()
const { page, get, click, open, save, files, given: sent, shot, errors } = studio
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
async function playerPage() {
  await click('worldTab')
  await click('playerTab')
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

  // Two jumps fit at badge III, from a pickup each. Waiting doesn't bring either back.
  await probe('touch', 0, 14, -8)
  await page.waitForTimeout(2000)
  await probe('touch', 0, 14, -8)
  kit = await probe('kit')
  assert.deepEqual([kit.stack, kit.waits], [['jump'], ['held', 0, 0]])
  await probe('touch', 0, 14, -14)
  kit = await probe('kit')
  assert.deepEqual([kit.stack, kit.waits], [['jump', 'jump'], ['held', 'held', 0]])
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

  // Changing them in Studio, for a level in a file.
  await open('Plain')
  await play()
  kit = await probe('kit')
  assert.deepEqual([kit.slots, kit.badges, kit.gear, kit.choice], [1, [2, 2, 2], null, []])
  await back()
  await playerPage()
  assert.equal(await get('levelSlots').inputValue(), '1')
  assert.equal(await get('levelFirstField').isVisible(), false)
  await get('levelSlots').selectOption('3')
  await get('level-jump').selectOption('3')
  await get('level-surf').selectOption('0')
  await get('level-glider').check()
  await get('level-wingsuit').check()
  await get('levelFirst').selectOption('wingsuit')
  await shot('level-player')
  await get('playerPage').locator('.back').click()
  await shot('level-player-tile')
  assert.match(await get('playerTab').textContent(), /3 slots/)
  await save()
  const made = { slots: 3, badges: { jump: 3, dash: 2 }, gear: ['wingsuit', 'glider'] }
  assert.deepEqual(JSON.parse(files.plain).player, made)
  await play()
  kit = await probe('kit')
  assert.deepEqual([kit.slots, kit.badges, kit.gear], [3, [3, 2, 0], 'wingsuit'])
  await back()
  await click('undo')
  await playerPage()
  assert.equal(await get('levelFirst').inputValue(), 'glider')
  await click('redo')
  await save()

  // What a world would have unlocked makes no difference to what can be held in a level.
  await get('playerPage').locator('.back').click()
  await click('playtestTab')
  assert.equal(await get('playPowers').isVisible(), false)
  await get('playFrom').selectOption('playground-ready-clean')
  await get('power').selectOption('Dash')
  await shot('level-playtest')
  // Playing as someone else loads the page again first.
  await click('play')
  await page.waitForFunction(() => window.studioProbe?.kit().stack[0] === 'dash')
  await back()

  // An original level's go in the game's own list, and a playtest uses them before that.
  await open('Meadow Run')
  await playerPage()
  assert.equal(await get('levelSlots').inputValue(), '0')
  await get('levelSlots').selectOption('2')
  await get('level-dash').selectOption('1')
  await get('level-glider').check()
  await play()
  kit = await probe('kit')
  assert.deepEqual([kit.slots, kit.badges, kit.gear], [2, [0, 1, 0], 'glider'])
  await shot('level-player-original')
  await back()
  await save()
  const now = { slots: 2, badges: { dash: 1 }, gear: ['glider'] }
  assert.deepEqual(sent, [{ level: 1, player: now }])
  await open('Night Express')
  await playerPage()
  assert.equal(await get('level-dash').inputValue(), '3')
  // Its own pickups can wait for a badge too.
  await get('level-dash').selectOption('0')
  await play()
  const all = (await probe('kit')).waits.length
  await back()
  await click('sceneTab')
  await findInScene(get, 'Dash')
  assert.equal(await get('fullCharge').isChecked(), true)
  assert.equal(await get('essentialField').isVisible(), false)
  await get('needsBadge').check()
  await shot('level-pickup')
  await play()
  assert.equal((await probe('kit')).waits.length, all - 1)
  await back()
  await save()
  await open('Meadow Run')
  await playerPage()
  assert.equal(await get('levelSlots').inputValue(), '2')

  // Worlds go by what the player has earned.
  await open('Highland Park')
  await click('worldTab')
  assert.equal(await get('playerTab').isVisible(), false)
  await click('playtestTab')
  assert.equal(await get('play-jump').isVisible(), true)
  assert.equal(await get('power').locator('[value=Dash]').isDisabled(), true)
  assert.equal(await get('power').inputValue(), '')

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
