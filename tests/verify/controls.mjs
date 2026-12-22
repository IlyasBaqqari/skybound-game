// Negative controls. Serve only disposable copies, with the same probes and Chromium
// as the active phase. Do not touch the checkout, reference or real browser profiles.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { planChecks } from './selection.mjs'
import { inventory } from './inventory.mjs'
import { execute, serve } from './execute.mjs'
import { digest, read, root, tree } from './state.mjs'

const { phase } = read(root + '/active.json')
const { id, hash } = read(root + '/references/' + phase + '.json')
const base = root + '/runs/' + id
const report = read(base + '/result.json')
const baseline = { dir: base + '/evidence', calibration: report.calibration }
assert.equal(digest(report), hash)
assert.equal(digest(tree(baseline.dir)), report.evidenceHash)
assert.equal(report.status, 'passed')
mkdirSync(root + '/controls', { recursive: true })
const output = mkdtempSync(root + '/controls/check-')
console.log(output)

async function control(name, path, replace, checkId, expected) {
  const area = output + '/' + name
  const source = area + '/source'
  cpSync(baseline.dir + '/source', source, { recursive: true })
  const file = source + '/' + path
  const original = readFileSync(file, 'utf8')
  const changed = replace(original)
  assert.notEqual(changed, original, path + ' fixture no longer applies')
  writeFileSync(file, changed)
  const after = tree(source)
  const paths = Object.keys(after).filter((name) => after[name] !== report.inputs.files[name])
  const plan = planChecks(paths, report.inputs.files, after)
  const check = inventory().find((c) => c.id === checkId)
  assert(plan.ids.includes(checkId), 'Missed ' + name)
  console.log('Tier', plan.tier, plan.reasons.join(', '))
  check.dir = area + '/candidate'
  const server = await serve(source, area + '/cache')
  try {
    const ctx = { signal: new AbortController().signal, baseline, base: area, port: server.port }
    await assert.rejects(execute(check, ctx), (error) => {
      console.log(name, error.message.slice(0, 210))
      return error.status !== 'inconclusive' && expected.test(error.message)
    })
  } finally {
    await server.close()
  }
}
await control(
  'jump',
  'src/core/simulation.js',
  (s) =>
    s.replace(
      'function step(dt) {',
      `
  let pending = 0
  function step(dt) {
    const current = player.buffer
    player.buffer = pending
    pending = current
  `,
    ),
  'replay',
  /jump tick 60 .*expected .*actual/,
)
await control(
  'marker',
  'src/ui/instruments.js',
  (s) =>
    s +
    `
  document.body.appendChild(document.createElement('div')).style.cssText =
    'position:fixed;inset:0;z-index:99999;border:12px solid red;pointer-events:none'
  `,
  'replay',
  /flight.png expected .*actual/,
)
await control(
  'save',
  'src/ui/wardrobe.js',
  (s) => s.replace('look: equipped,', 'look: 0,'),
  'outfits',
  /Solar Crown after reload.*expected .*actual/,
)
await control(
  'listener',
  'src/main.js',
  (s) => s + "\nwindow.addEventListener('resize', () => {})",
  'scenes',
  /listeners expected .*actual/,
)
await control(
  'slow',
  'src/main.js',
  (s) =>
    s.replace(
      'render(now, dt)',
      `
  if (region.worldIndex === 0) {
    const end = Date.now() + 360
    while (Date.now() < end) {}
  }
  render(now, dt)`,
    ),
  'scenes',
  /Highland sprint (median|p95) expected .*actual/,
)
assert.equal(digest(tree(baseline.dir)), report.evidenceHash)
