import { parseArgs } from 'node:util'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, linkSync, unlinkSync, cpSync, writeFileSync } from 'node:fs'
import { affected, digest, freeze, inputs, machine, read, root, save, tree } from './state.mjs'
import { inventory, select } from './inventory.mjs'
import { coverage } from './evidence.mjs'
import { execute, serve } from './execute.mjs'

const {
  values: args,
  positionals: [scope],
} = parseArgs({
  allowPositionals: true,
  options: {
    phase: { type: 'string' },
    run: { type: 'string' },
    only: { type: 'string' },
    json: { type: 'boolean' },
    fresh: { type: 'boolean' },
    reuse: { type: 'boolean' },
  },
})
const label = (value) => {
  if (!/^[a-zA-Z0-9][\w-]{0,79}$/.test(value)) throw Error('Invalid run or phase name')
  return value
}
const runDir = (id) => root + '/runs/' + label(id)
const pointer = (phase) => root + '/references/' + label(phase) + '.json'
const readRun = (id) => read(runDir(id) + '/result.json')
// Vite sets this default on first listen. Reports and cached-only runs must agree.
process.env.NODE_ENV ??= 'development'
const version = 1
const complete = (check) => ['passed', 'reused'].includes(check.status)

function reference(phase) {
  const { id, hash } = read(pointer(phase))
  const report = readRun(id)
  if (
    report.version !== version ||
    report.scope !== 'baseline' ||
    report.phase !== phase ||
    report.status !== 'passed' ||
    digest(report) !== hash ||
    !intact(report)
  )
    throw Error('Incomplete or damaged reference ' + phase)
  return {
    dir: runDir(id) + '/evidence',
    id,
    hash,
    calibration: report.calibration,
    browser: report.browser,
    machine: report.machine,
    inputs: report.inputs,
  }
}
function intact(report) {
  return report.evidenceHash === digest(tree(runDir(report.id) + '/evidence'))
}
function compatible(report, ref) {
  if (digest(ref.machine) !== digest(report.machine))
    throw Error('Machine, browser, dependency or environment mismatch')
  const paths = affected(ref.inputs, report.inputs)
  if (
    paths.some(
      (path) =>
        /^(tests\/(helpers|parity)\/|tests\/worlds\/world-views\.|package-lock\.json|vite\.config\.js)/.test(
          path,
        ) && ref.inputs.files[path] !== report.inputs.files[path],
    )
  )
    throw Error('Parity fixture, configuration or lockfile changed')
  return paths
}

// A reuse record points only at a complete pass. Verify the report and all files again
// and copy the artifacts into this run, so deleting older runs cannot break a report.
function reuse(report) {
  try {
    const { id, hash } = read(root + '/cache/' + report.key + '.json')
    const old = readRun(id)
    if (
      old.status === 'passed' &&
      old.key === report.key &&
      digest(old) === hash &&
      intact(old) &&
      old.checks.every((c) => !c.required || complete(c))
    )
      return old
  } catch {
    /* Missing, partial and damaged evidence all require execution. */
  }
}

function describe(report) {
  if (args.json) {
    const { inputs, machine, calibration, ...summary } = report
    console.log(
      JSON.stringify({
        ...summary,
        revision: inputs?.revision,
        path: runDir(report.id) + '/result.json',
      }),
    )
    return
  }
  const { id, phase, status, scope, checks, totals, stale } = report
  const count = (state) => checks.filter((check) => check.status === state).length
  const counts = ['passed', 'reused', 'skipped', 'blocked', 'failed', 'inconclusive']
    .filter(count)
    .map((state) => count(state) + ' ' + state)
    .join(', ')
  console.log(
    [
      scope,
      status,
      stale ? 'STALE' : null,
      report.inputs?.revision.slice(0, 8),
      report.baseline,
      phase,
      (report.duration / 1000).toFixed(1) + 's',
      counts,
    ]
      .filter(Boolean)
      .join(' · '),
  )
  if (scope === 'quick' && report.reasons) {
    const skipped = checks.filter((c) => c.status === 'skipped')
    const groups = [...new Set(skipped.flatMap((c) => c.groups))]
    console.log(
      'Selected by ' +
        [...new Set(Object.values(report.reasons || {}).flat())].join(', ') +
        '. Unchecked ' +
        (groups.join(', ') || 'none') +
        '. Development only.',
    )
  }
  if (totals)
    console.log(
      Object.entries(totals)
        .map(([k, v]) => (Array.isArray(v) ? v.length : v) + ' ' + k)
        .join(' · '),
    )
  if (report.error) console.log(report.error)
  const problem = checks.find((c) => c.error)
  if (problem) console.log(problem.dir + '\n' + problem.rerun)
  console.log(runDir(id) + '/result.json')
}
function show() {
  const report = readRun(args.run || read(root + '/last.json').id)
  try {
    report.stale =
      digest(report.inputs) !== digest(inputs()) ||
      digest(report.machine) !== digest(machine()) ||
      !intact(report) ||
      (report.scope === 'baseline'
        ? reference(report.phase).id !== report.id
        : reference(report.phase).hash !== report.reference)
  } catch {
    report.stale = true
  }
  describe(report)
  if (report.stale || report.status !== 'passed') process.exitCode = 1
}

async function verify() {
  const phase = label(
    args.phase ||
      (scope !== 'baseline' && existsSync(root + '/active.json')
        ? read(root + '/active.json').phase
        : 'default'),
  )
  const id = Date.now() + '-' + randomUUID().slice(0, 8)
  const started = Date.now()
  const base = runDir(id)
  const dir = base + '/evidence'
  for (const path of [dir, root + '/cache', root + '/references'])
    mkdirSync(path, { recursive: true })
  const report = {
    version,
    id,
    phase,
    scope: args.only ? 'diagnostic' : scope,
    started: new Date(started),
    status: 'blocked',
    checks: [],
  }
  const abort = new AbortController()
  const stop = () => abort.abort(Error('Interrupted'))
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, stop)
  let server, lock, active
  const ctx = { signal: abort.signal, base }
  const baseline = scope === 'baseline'
  const record = () => {
    report.duration = Date.now() - started
    save(base + '/result.json', report)
  }
  try {
    writeFileSync(root + '/lock', String(process.pid), { flag: 'wx' })
    lock = true
    if (
      process.env.SKYBOUND_PORT &&
      !(/^[1-9]\d*$/.test(process.env.SKYBOUND_PORT) && Number(process.env.SKYBOUND_PORT) <= 65535)
    )
      throw Error('Invalid SKYBOUND_PORT')
    if (args.only && scope !== 'quick') throw Error('--only requires verify:quick')
    if (baseline && existsSync(pointer(phase))) throw Error('Reference already frozen for ' + phase)
    report.inputs = inputs()
    report.machine = machine()
    const checks = inventory()
    report.checks = checks.map((check) => ({ ...check, required: true, status: 'blocked' }))
    if (!baseline) {
      if (!existsSync(pointer(phase))) throw Error('Missing reference for ' + phase)
      const ref = (ctx.baseline = reference(phase))
      report.reference = ref.hash
      report.baseline = ref.id
      report.browser = ref.browser
      report.changes = compatible(report, ref)
      report.reasons = select(report.changes, scope === 'full', ref.inputs.files)
    }
    report.checks = checks.map((check) => {
      const { groups, id } = check
      const required = args.only
        ? id === args.only
        : baseline
          ? groups.includes('parity') || ['build', 'scenes'].includes(id)
          : !!report.reasons.all || groups.some((group) => report.reasons[group])
      return { ...check, required, dir: dir + '/' + id, status: required ? 'blocked' : 'skipped' }
    })
    if (!report.checks.some((c) => c.required)) throw Error('No matching check')
    if (baseline) {
      freeze(dir + '/source', report.inputs.files)
      report.checks.sort((a, b) => Number(b.id === 'build') - Number(a.id === 'build'))
    }
    report.key = digest([version, report.inputs, report.machine, report.reference, checks])
    const old = !baseline && args.reuse && !args.fresh && reuse(report)
    record()
    for (const check of report.checks) {
      if (!check.required) continue
      ctx.signal.throwIfAborted()
      active = check
      const start = Date.now()
      const prior = old && old.checks.find((item) => item.id === check.id && complete(item))
      if (prior && check.groups.some((group) => ['static', 'parity'].includes(group))) {
        cpSync(prior.dir, check.dir, { recursive: true })
        check.metrics = prior.metrics
        check.status = 'reused'
        check.from = old.id
      } else {
        if (!server && !check.groups.includes('static') && check.id !== 'build') {
          server = await serve('.', base + '/vite-cache', process.env.SKYBOUND_PORT)
          report.port = ctx.port = server.port
        }
        check.metrics = await execute(check, ctx)
        check.status = 'passed'
      }
      check.duration = Date.now() - start
      active = null
      record()
    }
    ctx.signal.throwIfAborted()
    report.totals = coverage(report.checks, scope === 'full' || (!args.only && report.reasons?.all))
    report.calibration = ctx.calibration
    report.build = ctx.build
    if (baseline) {
      if (!ctx.browser || !ctx.calibration || !ctx.build) throw Error('Missing baseline metadata')
      report.browser = ctx.browser
    } else if (ctx.browser && ctx.browser !== report.browser) throw Error('Browser version changed')
    if (digest(report.inputs) !== digest(inputs()) || digest(report.machine) !== digest(machine()))
      throw Error('Inputs changed during verification')
    if (!baseline && reference(phase).hash !== report.reference) throw Error('Reference changed')
    report.status = 'passed'
  } catch (error) {
    report.status =
      ctx.signal.aborted ||
      error.code === 'EADDRINUSE' ||
      /Port \d+ is already in use/.test(error.message)
        ? 'blocked'
        : error.status === 'inconclusive'
          ? 'inconclusive'
          : active
            ? 'failed'
            : 'blocked'
    report.error = (active ? active.id + ' · ' : '') + error.message.slice(0, 350)
    if (active) {
      active.status = report.status
      active.error = report.error
      active.rerun = baseline
        ? 'npm run baseline -- --phase ' + phase
        : 'npm run verify:quick -- --phase ' + phase + ' --only ' + active.id + ' --fresh'
    }
  } finally {
    try {
      await server?.close()
      if (ctx.signal.aborted) {
        report.status = 'blocked'
        report.error = 'Interrupted'
      }
      report.evidenceHash = digest(tree(dir))
      record()
      if (report.status === 'passed') {
        const ref = { id, hash: digest(report) }
        if (baseline) {
          save(base + '/reference.json', ref)
          linkSync(base + '/reference.json', pointer(phase))
          save(root + '/active.json', { phase })
        } else if (!args.only) save(root + '/cache/' + report.key + '.json', ref)
      }
      save(root + '/last.json', { id })
    } finally {
      if (lock) unlinkSync(root + '/lock')
    }
  }
  describe(report)
  if (report.status !== 'passed') process.exitCode = 1
}

try {
  if (scope === 'report') show()
  else if (['baseline', 'quick', 'full'].includes(scope)) await verify()
  else throw Error('Expected baseline, quick, full or report')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
