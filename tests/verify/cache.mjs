/**
 * @deprecated Slated for removal.
 * Scope: THE WHOLE FILE.
 * Why: the lighter suites are quick enough to run fresh, so reusing old results only adds complexity.
 * When: after the full check catches all five deliberate regressions (Plan 5, Step 6).
 * How: remove its import and the reuse blocks in run.mjs, delete the "interrupted runs" test in
 * verify.test.mjs, delete this file, then rerun the full check and the regressions.
 * Until then: don't extend it or use it for new work.
 */
// Only immutable per-check passes can be reused. A run may stop after any
// checkpoint. Never infer a pass from a partial directory or an exit code.
import { cpSync, existsSync, unlinkSync } from 'node:fs'
import { digest, read, save, tree, root } from './state.mjs'

export function fingerprint(report, check) {
  // Conservatively include every project input except prose. This includes
  // indirect imports, helpers and the runner even for static checks.
  const files = Object.entries(report.inputs.files).filter(
    ([path]) => !/^(README\.md|AGENTS\.md|documentation\/.+\.md)$/.test(path),
  )
  return digest([
    report.version,
    check.id,
    check.command,
    check.groups,
    files,
    report.machine,
    report.comparisonBase,
    report.reference,
  ])
}

export function eligible(report, check) {
  if (report.scope === 'baseline' || report.scope === 'diagnostic') return false
  if (check.groups.includes('static') || check.groups.includes('parity')) return true
  return (
    report.scope !== 'full' &&
    !check.groups.some((g) => ['performance', 'delivery', 'infrastructure', 'chains'].includes(g))
  )
}

const pointer = (key) => root + '/cache/' + key + '.json'
export function invalidate(key) {
  if (existsSync(pointer(key))) unlinkSync(pointer(key))
}

export function checkpoint(id, check) {
  const { key, status, metrics, dir } = check
  if (status !== 'passed' || dir !== root + '/runs/' + id + '/evidence/' + check.id)
    throw Error('Invalid checkpoint')
  const pass = { id, key, check: check.id, status, metrics, hash: digest(tree(dir)) }
  save(pointer(key), { pass, hash: digest(pass) })
}

export function lookup(check) {
  try {
    const { pass, hash } = read(pointer(check.key))
    if (
      hash !== digest(pass) ||
      pass.key !== check.key ||
      pass.check !== check.id ||
      pass.status !== 'passed' ||
      !/^\d+-[a-f0-9]{8}$/.test(pass.id)
    )
      return
    const dir = root + '/runs/' + pass.id + '/evidence/' + check.id
    if (pass.hash !== digest(tree(dir))) return
    return { ...pass, dir }
  } catch {
    // Missing or damaged checkpoints are misses.
  }
}

export function restore(check, pass) {
  cpSync(pass.dir, check.dir, { recursive: true })
  if (digest(tree(check.dir)) !== pass.hash) throw Error('Evidence changed during reuse')
  check.metrics = pass.metrics
  check.status = 'reused'
  check.from = pass.id
}
