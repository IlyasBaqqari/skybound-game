import assert from 'node:assert/strict'
import { baseURL, launchBrowser } from '../helpers/browser.mjs'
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

    // 1. Verify production bundle does NOT include dev tools at all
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
    await prodPage.close()
    console.log('1. Production bundle exclusion verified')

    // 2. Verify dev server floating trigger positioning, all tabs, live edits & presets
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
    attachErrorListeners(page)
    await page.addInitScript(existingPlayer)
    await page.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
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
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-pause-desktop.png' })
    }

    // Open Developer Tools modal
    await page.click('#devToolsTrigger')
    await page.waitForSelector('#devTools[open]')
    assert(!(await page.isVisible('#devToolsTrigger')), 'trigger hides while modal open')
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-presets-desktop.png' })
    }

    // Escape closes dev dialog back to pause screen without unpausing
    await page.keyboard.press('Escape')
    await page.waitForSelector('#devTools', { state: 'hidden' })
    await page.waitForSelector('#devToolsTrigger', { state: 'visible' })
    assert(await page.isVisible('#overlay'), 'still paused after closing dev tools')

    // Re-open and test Collectibles tab (slider/milestone + per-area sets)
    await page.click('#devToolsTrigger')
    await page.waitForSelector('#devTools[open]')
    await page.getByRole('tab', { name: 'Collectibles' }).click()
    await page.getByRole('button', { name: '199 (Portal-1)' }).first().click()
    assert.equal(await page.textContent('#count'), '199')
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-collectibles-desktop.png' })
    }

    // Test Powers & Puzzles tab
    await page.getByRole('tab', { name: 'Powers & Puzzles' }).click()
    await page.getByRole('button', { name: 'Solve' }).first().click()
    const slotText = await page.textContent('.dtSlotBar')
    assert.match(slotText, /POWER SLOTS: 1 \/ 3/)
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-powers-desktop.png' })
    }

    // Test Levels & Onboarding tab
    await page.getByRole('tab', { name: 'Levels & Onboarding' }).click()
    await page.getByRole('button', { name: 'Complete All 28 Courses' }).click()
    assert.match(await page.textContent('.dtStats'), /Levels 28\/28/)
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-levels-desktop.png' })
    }

    // Test Cosmetics & Warp tab
    await page.getByRole('tab', { name: 'Cosmetics & Warp' }).click()
    assert(await page.getByRole('button', { name: 'Near World Portal' }).isEnabled())
    if (process.env.SHOTS) {
        await page.screenshot({ path: 'test-artifacts/dev-cosmetics-desktop.png' })
    }

    // Test Raw Save tab
    await page.getByRole('tab', { name: 'Raw Save' }).click()
    const rawJson = await page.locator('.dtTextarea').inputValue()
    const parsed = JSON.parse(rawJson)
    assert(parsed['skybound-highland-outfits-v1'], 'outfits key in raw save')
    assert.equal(parsed['skybound-highland-jigsaw-v1'], '255', 'highland jigsaw saved')

    // Test responsive layouts (portrait mobile + landscape mobile)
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
            await page.screenshot({ path: 'test-artifacts/dev-presets-' + label + '.png' })
        }
    }
    await page.setViewportSize({ width: 1280, height: 820 })

    // Test Preset: Before Bonus Power Slot (449 slices, Solara Isles, 2 slots -> 1 away from 3rd)
    await page.locator('.dtPresetCard', { hasText: 'Before Bonus Power Slot' }).getByRole('button', { name: 'Load' }).click()
    await page.waitForSelector('#devTools', { state: 'hidden' })
    // Step a couple frames to verify teleport clearance doesn't auto-collect the 450th slice
    await page.evaluate(() => {
        for (let i = 0; i < 4; i++) window.frame?.(performance.now() + i * 16)
    })
    assert.equal(await page.textContent('#count'), '449')
    assert.equal(await page.title(), 'Skybound — Solara Isles')

    // Reload to verify persistence
    await page.reload()
    await page.click('#pause')
    await page.click('#devToolsTrigger')
    await page.waitForSelector('#devTools[open]')
    assert.match(await page.textContent('.dtStats'), /Slices 449\/500/)
    assert.match(await page.textContent('.dtStats'), /Slots 2\/3/)

    // Test Preset: 100% Everything Unlocked
    await page.locator('.dtPresetCard', { hasText: '100% Everything Unlocked' }).getByRole('button', { name: 'Load' }).click()
    await page.waitForSelector('#devTools', { state: 'hidden' })
    assert.equal(await page.textContent('#count'), '300')

    // Test Preset: Fresh Save (Welcome)
    await page.click('#pause')
    await page.click('#devToolsTrigger')
    await page.waitForSelector('#devTools[open]')
    await page.locator('.dtPresetCard', { hasText: 'Fresh Save (Welcome)' }).getByRole('button', { name: 'Load' }).click()
    await page.waitForSelector('#lesson[open]')
    assert.equal(await page.textContent('#lessonName'), 'Welcome to Skybound')

    // Dismiss welcome + first lesson, verify Dev Tools still accessible from pause during training
    await page.click('#lesson button')
    await page.waitForTimeout(80)
    await page.click('#lesson button')
    await page.waitForTimeout(80)
    await page.click('#pause')
    await page.waitForSelector('#devToolsTrigger', { state: 'visible' })

    // Test Preset: Before Saffron Rift Portal (199 rings) launched from a fresh training profile!
    await page.click('#devToolsTrigger')
    await page.waitForSelector('#devTools[open]')
    await page.locator('.dtPresetCard', { hasText: 'Before Saffron Rift Portal' }).getByRole('button', { name: 'Load' }).click()
    await page.waitForSelector('#devTools', { state: 'hidden' })
    assert.equal(await page.textContent('#count'), '199')
    assert.equal(await page.title(), 'Skybound — Highland Park')

    assert.deepEqual(errors, [], 'no runtime errors')
    console.log('2. Dev tools floating trigger, tabs, live edits, presets, reload & responsive layouts passed')
} finally {
    await browser.close()
}
