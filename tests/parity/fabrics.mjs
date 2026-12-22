import { baseURL, launchBrowser } from '../helpers/browser.mjs'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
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
      results[area.name] = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            'SHA-256',
            texture.image.getContext('2d').getImageData(0, 0, 512, 192).data,
          ),
        ),
      )
    }
    return results
  })
  const dir = process.env.SKYBOUND_ARTIFACTS || 'test-artifacts/3c'
  await mkdir(dir, { recursive: true })
  const file = dir + '/prints.json'
  assert.equal(Object.keys(prints).length, 81)
  if (process.argv[2] === 'reference' || process.env.SKYBOUND_REFERENCE)
    await writeFile(file, JSON.stringify(prints), { flag: 'wx' })
  if (process.argv[2] !== 'reference') {
    const expected = JSON.parse(
      await readFile((process.env.SKYBOUND_REFERENCE || dir) + '/prints.json'),
    )
    for (const [name, pixels] of Object.entries(prints))
      assert.deepEqual(pixels, expected[name], name)
    assert.deepEqual(prints, expected)
  }
  console.log('All 81 textures and cache identities checked')
} finally {
  await browser.close()
}
