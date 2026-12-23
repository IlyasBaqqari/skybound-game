/**
 * @deprecated Parts of this file are slated for removal.
 * Scope: ONLY the `quick` and `development` modes, and result reuse (`--reuse`, `reuse`, `prior`,
 * `check.key` and everything imported from cache.mjs).
 * Keep: `baseline`, `full` (including `--base`, `--only` and the time limit) and `report`.
 * Why: the check table in AGENTS.md replaces those modes, and the full check always runs fresh.
 * When: after the full check catches all five deliberate regressions (Plan 5, Step 6).
 * How: remove the blocks marked "@deprecated part", every `development` or `quick` condition, and the
 * `verify` and `verify:quick` scripts in package.json, then rerun the full check and the regressions.
 * Until then: don't extend these parts or use them for new work.
 */
import { parseArgs } from 'node:util'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, linkSync, unlinkSync, writeFileSync } from 'node:fs'
import {
  affected,
  pushed,
  revisionInputs,
  digest,
  freeze,
  inputs,
  machine,
  read,
  root,
  save,
  tree,
} from './state.mjs'
import { checkpoint, eligible, fingerprint, invalidate, lookup, restore } from './cache.mjs'
import { inventory } from './inventory.mjs'
import { extra, planChecks } from './selection.mjs'
import { capture, trustedChecks, validateTrusted } from './reference.mjs'
import { coverage } from './evidence.mjs'
import { execute, serve } from './execute.mjs'
import { limitMessage, minutes } from '../limit.mjs'

const {
  values: args,
  positionals: [scope],
} = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string' },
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
    throw Error(
      'Parity fixture, configuration or lockfile changed. Review the change, then capture a named baseline of the unchanged game and use --phase.',
    )
  return paths
}

function summarize(report) {
  const passed = report.status === 'passed' && !report.stale
  report.certified =
    passed && report.scope === 'full' && !report.checks.some((c) => c.status !== 'passed')
  report.remaining = report.checks.filter((c) => !complete(c)).map((c) => c.id)
}
function describe(report) {
  summarize(report)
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
  if (report.plan) {
    console.log(
      'Base ' +
        report.comparisonBase.slice(0, 12) +
        ' · Tier ' +
        report.plan.tier +
        ' · ' +
        report.plan.reasons.join(', '),
    )
    const list = (items) =>
      items.length > 8 ? items.length + ' checks (see JSON)' : items.join(', ') || 'none'
    console.log(
      'Selected ' +
        list(checks.filter((c) => c.required).map((c) => c.id)) +
        ' · Remaining ' +
        list(report.remaining) +
        ' · ' +
        (report.certified ? 'Release certified' : 'No release certification'),
    )
    if (count('reused'))
      console.log('Reused ' + list(checks.filter((c) => c.status === 'reused').map((c) => c.id)))
  }
  if (totals && (totals.finishes.length || Object.keys(totals).length > 1))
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
      (report.machine && digest(report.machine) !== digest(machine())) ||
      !intact(report) ||
      (!report.gitBase &&
        (report.scope === 'baseline'
          ? reference(report.phase).id !== report.id
          : reference(report.phase).hash !== report.reference))
  } catch {
    report.stale = true
  }
  describe(report)
  if (report.stale || report.status !== 'passed') process.exitCode = 1
}

async function verify() {
  // Compare with the last pushed version unless a named baseline is requested.
  if (scope === 'full' && !args.phase) args.base ??= pushed()
  const phase = args.base
    ? 'git'
    : label(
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
  const timer = setTimeout(() => abort.abort(Error(limitMessage)), minutes * 60000)
  let server, lock, active
  const ctx = { signal: abort.signal, base }
  const baseline = scope === 'baseline'
  const record = () => {
    report.duration = Date.now() - started
    summarize(report)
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
    if (args.only && !['quick', 'full'].includes(scope)) throw Error('--only requires verify:full')
    if (baseline && existsSync(pointer(phase))) throw Error('Reference already frozen for ' + phase)
    report.inputs = inputs()
    ctx.files = report.inputs.files
    if (args.base && (baseline || args.phase)) throw Error('Use --base without --phase')
    const checks = inventory()
    let before, trusted, reuse
    if (!baseline) {
      if (args.base) {
        report.gitBase = true
        before = revisionInputs(args.base)
      } else {
        if (!existsSync(pointer(phase)))
          throw Error(
            'Missing reference. Use verify -- --base <starting commit> or freeze a named baseline.',
          )
        ctx.baseline = reference(phase)
        before = ctx.baseline.inputs
        report.reference = ctx.baseline.hash
        report.baseline = ctx.baseline.id
        report.browser = ctx.baseline.browser
      }
      report.comparisonBase = ctx.docBase = before.revision
      report.changes = affected(before, report.inputs)
      report.plan = planChecks(
        report.changes,
        before.files,
        report.inputs.files,
        scope === 'full' || !!args.only,
      )
      if (args.only) report.plan = { tier: 'diagnostic', reasons: ['diagnostic'], ids: [args.only] }
    }
    const all = baseline
      ? checks
      : [...extra.filter((c) => report.plan.ids.includes(c.id) || args.only === c.id), ...checks]
    report.checks = all.map((check) => {
      const { id, groups } = check
      const required = args.only
        ? id === args.only
        : baseline
          ? groups.includes('parity') || ['build', 'scenes'].includes(id)
          : report.plan.ids.includes(id)
      return { ...check, required, dir: dir + '/' + id, status: required ? 'blocked' : 'skipped' }
    })
    if (!baseline && report.plan.tier === 1) {
      const rank = (c) => (c.groups.includes('infrastructure') ? 0 : c.id === 'build' ? 1 : 2)
      report.checks.sort((a, b) => rank(a) - rank(b))
    }
    const selected = report.checks.filter((c) => c.required)
    if (!selected.length) throw Error('No matching check')
    if (baseline || selected.some((c) => c.id !== 'docs')) report.machine = machine()
    if (baseline) {
      freeze(dir + '/source', report.inputs.files)
      report.checks.sort((a, b) => Number(b.id === 'build') - Number(a.id === 'build'))
    } else {
      if (
        !args.only &&
        report.changes.some((p) => p.startsWith('tests/') || p === 'package.json')
      ) {
        trusted = await trustedChecks(base, before.revision, checks, report.changes)
      }
      // @deprecated part: result reuse. See the note at the top of this file.
      reuse =
        !args.fresh &&
        !trusted &&
        (args.reuse || scope === 'development') &&
        !(scope === 'development' && report.plan?.tier === 4)
      if (selected.some((c) => c.groups.includes('parity') || c.id === 'scenes')) {
        if (report.gitBase) {
          compatible(report, { inputs: before, machine: report.machine })
          ctx.baseline = await capture(report, ctx, selected, reuse)
          report.reference = ctx.baseline.hash
          report.browser = ctx.baseline.browser
        } else compatible(report, ctx.baseline)
      }
    }
    record()
    for (const check of report.checks) {
      if (!check.required) continue
      ctx.signal.throwIfAborted()
      active = check
      const start = Date.now()
      if (!trusted && eligible(report, check)) check.key = fingerprint(report, check)
      // @deprecated part: result reuse. See the note at the top of this file.
      const prior = reuse && check.key && lookup(check)
      if (prior) restore(check, prior)
      else {
        if (check.key) invalidate(check.key)
        if (
          !server &&
          !check.groups.includes('static') &&
          !check.groups.includes('infrastructure') &&
          !['build', 'first-run-bundle'].includes(check.id)
        ) {
          server = await serve('.', base + '/vite-cache', process.env.SKYBOUND_PORT)
          report.port = ctx.port = server.port
        }
        check.metrics = await execute(check, ctx)
        check.status = 'passed'
        // @deprecated part: result reuse. See the note at the top of this file.
        if (check.key && !trusted) {
          if (
            digest(report.inputs) !== digest(inputs()) ||
            digest(report.machine) !== digest(machine())
          )
            throw Error('Inputs changed during ' + check.id)
          checkpoint(report.id, check)
        }
      }
      check.duration = Date.now() - start
      active = null
      record()
    }
    ctx.signal.throwIfAborted()
    const full = !args.only && report.plan?.tier === 4
    report.totals = coverage(report.checks, full)
    validateTrusted(trusted, report.checks, full, ctx.baseline)
    report.calibration = ctx.calibration
    report.build = ctx.build
    if (baseline) {
      if (!ctx.browser || !ctx.calibration || !ctx.build) throw Error('Missing baseline metadata')
      report.browser = ctx.browser
    } else if (ctx.browser && report.browser && ctx.browser !== report.browser)
      throw Error('Browser version changed')
    if (
      digest(report.inputs) !== digest(inputs()) ||
      (report.machine && digest(report.machine) !== digest(machine()))
    )
      throw Error('Inputs changed during verification')
    if (report.gitBase && ctx.baseline && digest(tree(ctx.baseline.dir)) !== report.reference)
      throw Error('Git reference changed')
    if (!baseline && !report.gitBase && reference(phase).hash !== report.reference)
      throw Error('Reference changed')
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
        : 'npm run verify:full -- ' +
          (report.gitBase ? '--base ' + report.comparisonBase : '--phase ' + phase) +
          ' --only ' +
          active.id +
          ' --fresh'
    }
  } finally {
    clearTimeout(timer)
    try {
      await server?.close()
      if (ctx.signal.aborted) {
        report.status = 'blocked'
        report.error = (active ? active.id + ' · ' : '') + ctx.signal.reason.message
      }
      report.evidenceHash = digest(tree(dir))
      record()
      if (report.status === 'passed') {
        const ref = { id, hash: digest(report) }
        if (baseline) {
          save(base + '/reference.json', ref)
          linkSync(base + '/reference.json', pointer(phase))
          save(root + '/active.json', { phase })
        }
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
  // @deprecated part: the `quick` and `development` modes. See the note at the top of this file.
  else if (['baseline', 'quick', 'full', 'development'].includes(scope)) await verify()
  else throw Error('Expected baseline, quick, full or report')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
