import { readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { digest, read, revisionInputs, tree } from './state.mjs'
import { execute, serve } from './execute.mjs'

// Materialise the base, never the edited game. Missing evidence from an older
// phase is a blocker. Explicit Git comparisons have a private reference per run.
export async function capture(report, ctx, selected) {
  const dir = ctx.base + '/evidence/reference'
  const source = dir + '/source'

  const captureChecks = selected.filter((c) => c.groups.includes('parity') || c.id === 'scenes')
  revisionInputs(report.comparisonBase, source)
  const local = { signal: ctx.signal, base: ctx.base }
  const server = await serve(source, ctx.base + '/reference-cache', process.env.SKYBOUND_PORT)
  local.port = server.port
  try {
    report.captures = []
    for (const check of captureChecks) {
      const start = Date.now()
      await execute({ ...check, dir: dir + '/' + check.id }, local)
      report.captures.push({ id: check.id, duration: Date.now() - start })
    }
  } finally {
    await server.close()
  }
  const hash = digest(tree(dir))
  return { dir, id: report.id, hash, calibration: local.calibration, browser: local.browser }
}

// Independent inventory and metrics from the Git revision. Keep old assertions
// even if a modified runner silently drops a suite or stops extracting totals.
export async function trustedChecks(base, revision, checks, paths) {
  const source = base + '/trusted'
  revisionInputs(revision, source)
  const load = (name) => import(pathToFileURL(source + '/tests/verify/' + name + '.mjs'))
  const trusted = await load('inventory')
  // Revisions before tests/suites.mjs kept their suites in package.json.
  const original = existsSync(source + '/tests/suites.mjs')
    ? trusted.inventory()
    : trusted.inventory(read(source + '/package.json').scripts)
  assert.deepEqual(checks, original, 'Release inventory differs from trusted base')
  for (const path of paths) {
    if (
      !path.startsWith('tests/') ||
      (path.startsWith('tests/verify/') &&
        !['tests/verify/evidence.mjs', 'tests/verify/scenes.mjs'].includes(path)) ||
      !existsSync(source + '/' + path) ||
      // A listed check cannot go missing: the inventories match and it would fail to run.
      !existsSync(path)
    )
      continue
    assertPreserved(path, readFileSync(source + '/' + path, 'utf8'), readFileSync(path, 'utf8'))
  }
  return {
    evidence: await load('evidence'),
    scenes: await load('scenes'),
    original,
  }
}

export function validateTrusted(control, checks, baseline) {
  if (!control) return
  const trusted = control.evidence
  assert.deepEqual(
    checks.filter((c) => c.required && !c.groups.includes('infrastructure')).map((c) => c.command),
    control.original.map((c) => c.command),
    'Missing trusted release check',
  )
  const verified = checks
    .filter((c) => c.required)
    .map((c) => {
      assert.equal(c.status, 'passed', c.id + ' requires fresh evidence')
      if (c.groups.includes('parity')) {
        const dest = c.dir + (c.id === 'replay' ? '/candidate' : '')
        return {
          metrics: trusted.parity(
            c.id,
            dest,
            baseline.dir + '/' + c.id + (c.id === 'replay' ? '/reference' : ''),
          ),
        }
      }
      if (c.id === 'scenes') {
        const sample = (name) => read(c.dir + '/' + name + '/sample/scenes.json')
        const initial = control.scenes.compareScenes(baseline.calibration, sample('candidate'))
        if (initial.length) {
          const assess = (suffix) =>
            control.scenes.assessPair(
              baseline.calibration,
              initial,
              sample('control' + suffix),
              sample('paired' + suffix),
            )
          const pair = assess('')
          assert.equal(
            (pair.status === 'inconclusive' ? assess('-retry') : pair).status,
            'passed',
            'Trusted timing comparison failed',
          )
        }
        return { metrics: {} }
      }
      return { metrics: trusted.evidence(c.id, readFileSync(c.dir + '/output.log', 'utf8')) }
    })
  assert.deepEqual(trusted.coverage(verified, true), trusted.coverage(checks, true))
}

export function assertPreserved(path, before, after) {
  const current = after.split('\n')
  let next = 0
  for (const line of before.split('\n')) {
    if (!line.trim() || line.trim().startsWith('//')) continue
    const at = current.indexOf(line, next)
    if (at < 0)
      throw Error(
        'Trusted test line removed or replaced in ' +
          path +
          ' — review coverage before changing base',
      )
    next = at + 1
  }
}
