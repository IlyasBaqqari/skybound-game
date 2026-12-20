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
  const before = revisionInputs(report.comparisonBase, source)
  const captureChecks = selected.filter((c) => c.groups.includes('parity') || c.id === 'scenes')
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
  return {
    inputs: before,
    dir,
    hash,
    calibration: local.calibration,
    browser: local.browser,
    machine: report.machine,
  }
}

// Independent inventory and metrics from the Git revision. Keep old assertions
// even if a modified runner silently drops a suite or stops extracting totals.
export async function trustedChecks(base, revision, checks, paths) {
  const source = base + '/trusted'
  revisionInputs(revision, source)
  const load = (name) => import(pathToFileURL(source + '/tests/verify/' + name + '.mjs'))
  const trusted = await load('inventory')
  const original = trusted.inventory(read(source + '/package.json').scripts)
  assert.deepEqual(checks, original, 'Release inventory differs from trusted base')
  for (const path of paths) {
    if (
      !path.startsWith('tests/') ||
      path.startsWith('tests/verify/') ||
      !existsSync(source + '/' + path)
    )
      continue
    const current = readFileSync(path, 'utf8').split('\n')
    let next = 0
    for (const line of readFileSync(source + '/' + path, 'utf8').split('\n')) {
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
  return load('evidence')
}

export function validateTrusted(trusted, checks, full) {
  if (!trusted) return
  const verified = checks
    .filter((c) => c.required)
    .map((c) => {
      assert.equal(c.status, 'passed', c.id + ' requires fresh evidence')
      if (c.groups.includes('parity')) {
        const dest = c.dir + (c.id === 'replay' ? '/candidate' : '')
        return { metrics: trusted.parity(c.id, dest) }
      }
      if (c.id === 'scenes') {
        assert(read(c.dir + '/candidate/sample/scenes.json').scenes.length === 3)
        return { metrics: {} }
      }
      return { metrics: trusted.evidence(c.id, readFileSync(c.dir + '/output.log', 'utf8')) }
    })
  assert.deepEqual(trusted.coverage(verified, full), trusted.coverage(checks, full))
}
