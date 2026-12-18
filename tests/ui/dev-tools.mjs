import assert from 'node:assert/strict'
import { baseURL, injectMain, launchBrowser } from '../helpers/browser.mjs'
import { existingPlayer } from '../helpers/existing-player.mjs'

const browser = await launchBrowser()
try {
  const errors = []
  const attachErrorListeners = (page) => {
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text())
        console.error(m.text())
      }
    })
  }

  // 1. Verify production bundle does NOT include dev tools or dev HUD at all
  const prodPage = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  attachErrorListeners(prodPage)
  await prodPage.addInitScript(existingPlayer)
  await prodPage.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
  const bundleUrl = baseURL + '/prod-check/'
  await prodPage.route('**/*', (r) => {
    if (r.request().url() === bundleUrl) {
      return r.fulfill({ path: 'dist/index.html', contentType: 'text/html' })
    }
    return r.abort()
  })
  await prodPage.goto(bundleUrl)
  await prodPage.click('#pause')
  await prodPage.waitForSelector('#overlay:not([hidden])')
  assert.equal(await prodPage.locator('#devToolsTrigger').count(), 0, 'prod has no trigger')
  assert.equal(await prodPage.locator('#devTools').count(), 0, 'prod has no dialog')
  assert.equal(await prodPage.locator('#devHud').count(), 0, 'prod has no dev hud')
  assert.equal(await prodPage.evaluate(() => Boolean(window.__skyboundDev)), false, 'no global handle')
  await prodPage.close()
  console.log('1. Production bundle exclusion verified')

  // 2. Verify dev server UI, reorganized sidebar tabs, tinkering, Dev HUD & presets
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
  attachErrorListeners(page)
  await page.addInitScript(existingPlayer)
  await page.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
  await injectMain(
    page,
    `window.__qaStep = n => { while (n--) step(1 / 120) }
     window.__qaState = () => ({
       crash: player.crash,
       swimming: player.swimming,
       x: pos.x,
       y: pos.y,
       z: pos.z,
       world: region.worldIndex,
       isles: region.isles,
       lava: region.isles && Math.hypot(pos.x + 276, pos.z + 278) < 41 && pos.y <= lavaY + 0.5,
     })`,
  )
  await page.goto(baseURL)
  await page.evaluate(() => window.frame?.(performance.now()))

  // Floating trigger is hidden until paused
  await page.waitForSelector('#devToolsTrigger', { state: 'attached' })
  assert(!(await page.isVisible('#devToolsTrigger')), 'trigger hidden while unpaused')

  // Pause -> floating button appears centered right above the pause screen card
  await page.click('#pause')
  await page.waitForSelector('#devToolsTrigger', { state: 'visible' })
  const geom = await page.evaluate(() => {
    const btn = document.getElementById('devToolsTrigger').getBoundingClientRect()
    const card = document.querySelector('#overlay section').getBoundingClientRect()
    return {
      btnBottom: btn.bottom,
      cardTop: card.top,
      btnCenterX: btn.left + btn.width / 2,
      cardCenterX: card.left + card.width / 2,
      btnTop: btn.top,
    }
  })
  assert(geom.btnTop >= 4, 'trigger on-screen')
  assert(geom.btnBottom <= geom.cardTop + 2, 'trigger sits above pause card')
  assert(Math.abs(geom.btnCenterX - geom.cardCenterX) < 3, 'trigger centered above pause card')

  // Open Developer Tools modal
  await page.click('#devToolsTrigger')
  await page.waitForSelector('#devTools[open]')
  assert(!(await page.isVisible('#devToolsTrigger')), 'trigger hides while modal open')
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-presets.png' })
  }

  // Escape closes dev dialog back to pause screen without unpausing
  await page.keyboard.press('Escape')
  await page.waitForSelector('#devTools', { state: 'hidden' })
  await page.waitForSelector('#devToolsTrigger', { state: 'visible' })
  assert(await page.isVisible('#overlay'), 'still paused after closing dev tools')

  // Re-open and test Collectibles tab
  await page.click('#devToolsTrigger')
  await page.waitForSelector('#devTools[open]')
  await page.getByRole('tab', { name: 'Collectibles' }).click()
  await page.getByRole('button', { name: '199 (Portal-1)' }).first().click()
  assert.equal(await page.textContent('#count'), '199')

  // Test Campaign & Jigsaws tab
  await page.getByRole('tab', { name: 'Campaign & Jigsaws' }).click()
  await page.getByRole('button', { name: 'Solve' }).first().click()
  assert.match(await page.textContent('.dtSlotBar'), /POWER SLOTS: 1 \/ 3/)
  await page.getByRole('button', { name: 'Complete All 28 Courses' }).click()
  assert.match(await page.textContent('.dtStats'), /Levels 28\/28/)

  // Test Powerups & Flow tinkering tab
  await page.getByRole('tab', { name: /Powerups & Flow/ }).click()
  await page.locator('.dtToggleCard', { hasText: 'Infinite Stored Powers' }).click()
  await page.locator('.dtToggleCard', { hasText: 'Always Full Flow' }).click()
  assert.match(await page.textContent('.dtStats'), /2 Tweaks/)
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-powerups.png' })
  }

  // Test Physics & Player tinkering tab
  await page.getByRole('tab', { name: /Physics & Player/ }).click()
  await page.locator('.dtToggleCard', { hasText: 'No Fall / Impact Crash' }).click()
  await page.locator('.dtToggleCard', { hasText: 'Deploy Flight at Any Altitude' }).click()
  assert.match(await page.textContent('.dtStats'), /4 Tweaks/)
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-physics.png' })
  }

  // Test Dev HUD tab: enable HUD, configure metrics & position, verify live display
  await page.getByRole('tab', { name: /Dev HUD/ }).click()
  await page.locator('.dtToggleCard', { hasText: 'Show Dev HUD Overlay' }).click()
  await page.locator('.dtToggleCard', { hasText: 'Flow & Power Stack' }).click()
  await page.getByRole('button', { name: 'Bottom-Left' }).click()
  assert(await page.isVisible('#devHud'), 'dev HUD visible when enabled')
  const hudText = await page.textContent('#devHud')
  assert.match(hudText, /FPS/)
  assert.match(hudText, /POS/)
  assert.match(hudText, /FLOW/)
  assert.match(hudText, /Inf Powers/)
  assert.equal(await page.getAttribute('#devHud', 'data-pos'), 'bottom-left')
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-hud.png' })
  }

  // Reset Tweaks button restores defaults cleanly
  await page.getByRole('button', { name: 'Reset Tweaks' }).click()
  assert.equal(
    await page.evaluate(() => window.__skyboundDev.activeTuningOverrides().length),
    0,
    'all tuning overrides reset',
  )

  // Test Warp & Teleport tab and Raw Save tab (verifying skybound-dev-hud-v1 excluded from game save)
  await page.getByRole('tab', { name: 'Warp & Teleport' }).click()
  assert(await page.getByRole('button', { name: 'Near World Portal' }).isEnabled())
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-warp.png' })
  }

  await page.getByRole('tab', { name: 'Raw Save' }).click()
  const rawJson = await page.locator('.dtTextarea').inputValue()
  const parsed = JSON.parse(rawJson)
  assert(parsed['skybound-highland-outfits-v1'], 'outfits key in raw save')
  assert.equal(parsed['skybound-dev-hud-v1'], undefined, 'dev hud config excluded from game save export')

  // Responsive layout checks (portrait + landscape)
  await page.getByRole('tab', { name: 'Presets' }).click()
  for (const [width, height, label] of [
    [390, 844, 'portrait'],
    [812, 375, 'landscape'],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(100)
    const overflow = await page.evaluate(() => {
      const d = document.getElementById('devTools')
      return d.scrollWidth - d.clientWidth
    })
    assert(overflow <= 1, label + ' horizontal overflow: ' + overflow)
    if (process.env.SHOTS) {
      await page.screenshot({ path: 'test-artifacts/dev-v2-' + label + '.png' })
    }
  }
  await page.setViewportSize({ width: 1280, height: 820 })

  // 3. Full Landmark & Teleport Survival Audit across ALL 3 Worlds (180 physics ticks each!)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#devTools', { state: 'hidden' })
  const auditFailures = await page.evaluate(() => {
    const { dev } = window.__skyboundDev
    const failures = []
    const worldNames = ['Highland Park', 'Saffron Rift', 'Solara Isles']
    for (let w = 0; w < 3; w++) {
      dev.jumpToWorld(w)
      const landmarks = dev.getCurrentWorldLandmarks()
      for (const lm of landmarks) {
        const ok = dev.teleportToLandmark(lm)
        if (!ok) {
          failures.push(worldNames[w] + ' / ' + lm.name + ': no spot found')
          continue
        }
        const before = window.__qaState()
        window.__qaStep(180)
        const after = window.__qaState()
        if (after.crash || after.lava || after.swimming || before.y - after.y > 5) {
          failures.push(
            worldNames[w] +
              ' / ' +
              lm.name +
              ': unsafe (' +
              JSON.stringify({ before, after }) +
              ')',
          )
        }
      }
      // Also audit portal, next collectible, and next puzzle piece in each world
      for (const [label, fn] of [
        ['Portal', () => dev.teleportToPortal()],
        ['Next Collectible', () => dev.teleportToNearestCollectible()],
        ['Next Puzzle Piece', () => dev.teleportToNearestPuzzlePiece()],
      ]) {
        const ok = fn()
        if (!ok) continue
        const before = window.__qaState()
        window.__qaStep(180)
        const after = window.__qaState()
        if (after.crash || after.lava || after.swimming || before.y - after.y > 5) {
          failures.push(
            worldNames[w] + ' / ' + label + ': unsafe (' + JSON.stringify({ before, after }) + ')',
          )
        }
      }
    }
    return failures
  })
  assert.deepEqual(auditFailures, [], 'All teleports across all 3 worlds must be safe')
  console.log('2. All 50 landmarks + portal/collectible/piece teleports survived 180 ticks safely')

  // 4. Test Preset: Before Bonus Power Slot + reload persistence (including Dev HUD persistence)
  await page.click('#pause')
  await page.click('#devToolsTrigger')
  await page.waitForSelector('#devTools[open]')
  await page
    .locator('.dtPresetCard', { hasText: 'Before Bonus Power Slot' })
    .getByRole('button', { name: 'Load' })
    .click()
  await page.waitForSelector('#devTools', { state: 'hidden' })
  await page.evaluate(() => {
    for (let i = 0; i < 4; i++) window.frame?.(performance.now() + i * 16)
  })
  assert.equal(await page.textContent('#count'), '449')
  assert.equal(await page.title(), 'Skybound — Solara Isles')

  // Reload to verify both save state and Dev HUD config persist
  await page.reload()
  await page.waitForSelector('#devHud', { state: 'visible' })
  await page.evaluate(() => window.frame?.(performance.now()))
  if (process.env.SHOTS) {
    await page.screenshot({ path: 'test-artifacts/dev-v2-hud-ingame.png' })
  }
  await page.click('#pause')
  await page.click('#devToolsTrigger')
  await page.waitForSelector('#devTools[open]')
  assert.match(await page.textContent('.dtStats'), /Slices 449\/500/)
  assert.match(await page.textContent('.dtStats'), /Slots 2\/3/)

  // Disable Dev HUD and verify Fresh Save preset boots cleanly
  await page.getByRole('tab', { name: /Dev HUD/ }).click()
  await page.locator('.dtToggleCard', { hasText: 'Show Dev HUD Overlay' }).click()
  assert(!(await page.isVisible('#devHud')), 'dev HUD hidden after toggle off')

  await page.getByRole('tab', { name: 'Presets' }).click()
  await page
    .locator('.dtPresetCard', { hasText: 'Fresh Save (Welcome)' })
    .getByRole('button', { name: 'Load' })
    .click()
  await page.waitForSelector('#lesson[open]')
  assert.equal(await page.textContent('#lessonName'), 'Welcome to Skybound')

  assert.deepEqual(errors, [], 'no runtime errors')
  console.log('3. Dev tools sidebar, tinkering, Dev HUD, presets & reload persistence passed')
} finally {
  await browser.close()
}
