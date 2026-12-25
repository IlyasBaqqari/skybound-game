import { baseURL, launchBrowser } from '../helpers/browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launchBrowser()
try {
  const page = await browser.newPage()
  await page.addInitScript(() => (window.requestAnimationFrame = () => 0))
  await page.goto(baseURL)
  const prints = await page.evaluate(async () => {
    const [{ fabric }, { medals }, { createCollections }] = await Promise.all([
      import('/src/cosmetics/flight-gear.js'),
      import('/src/levels/campaign.js'),
      import('/src/worlds/shared/collections.js'),
    ])
    const { areas, trails, coinAreas, sliceAreas } = createCollections()
    const results = {}
    for (const area of [...areas, trails, ...coinAreas, ...sliceAreas, ...medals]) {
      const texture = fabric(area)
      if (texture !== fabric(area)) throw Error(area.name + ' cache miss')
      const { data } = texture.image.getContext('2d').getImageData(0, 0, 512, 192)
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
      results[area.name] = Array.from(hash, (n) => n.toString(16).padStart(2, '0')).join('')
    }
    return results
  })
  assert.equal(Object.keys(prints).length, 81)
  const dir = process.env.SKYBOUND_ARTIFACTS || 'test-artifacts/fabrics'
  await mkdir(dir, { recursive: true })
  await writeFile(dir + '/prints.json', JSON.stringify(prints, null, 2))
  console.log('All 81 textures and cache identities checked')
} finally {
  await browser.close()
}
