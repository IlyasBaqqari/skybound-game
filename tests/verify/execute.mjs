import { spawn } from 'node:child_process'
import { openSync, closeSync, readFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { environment, read, sha, freeze } from './state.mjs'
import { evidence, parity } from './evidence.mjs'
import { assessPair, calibrate, compareScenes } from './scenes.mjs'

export async function serve(root, cacheDir, port) {
  const { createServer } = await import('vite')
  const server = await createServer({
    root: resolve(root),
    cacheDir: resolve(cacheDir),
    logLevel: 'silent',
    server: {
      host: 'localhost',
      port: Number(port || 3000),
      strictPort: !!port,
      watch: null,
      open: false,
    },
  })
  try {
    await server.listen()
    const actual = server.httpServer.address().port
    const response = await fetch('http://localhost:' + actual + '/', {
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok || !(await response.text()).includes('src/main.js'))
      throw Error('Vite readiness failed')
    return { port: String(actual), close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

function diagnostic(log) {
  const lines = log.split('\n')
  const actual = log.match(/^  actual: (.+),$/m)
  const expected = log.match(/^  expected: (.+),$/m)
  if (actual && expected) {
    const scenario = lines.find((line) => line.includes('AssertionError')) || 'Assertion'
    return (
      scenario.slice(0, 100) +
      ' expected ' +
      expected[1].slice(0, 70) +
      ' actual ' +
      actual[1].slice(0, 70)
    )
  }
  const i = lines.findIndex((line) =>
    /Error:|Error \[|Timeout \d+ms|^error |^✖|^\[warn\]/i.test(line),
  )
  return (i < 0 ? lines.slice(-6) : lines.slice(i, i + 6))
    .filter((line) => !/^\s+at /.test(line))
    .join(' ')
    .trim()
    .slice(0, 260)
}

export async function run(command, dir, port, reference, signal, options = {}) {
  signal.throwIfAborted()
  mkdirSync(dir, { recursive: true })
  const env = { ...environment(), SKYBOUND_ARTIFACTS: resolve(dir) }
  if (options.docBase) env.SKYBOUND_DOC_BASE = options.docBase
  if (port) env.SKYBOUND_PORT = port
  if (reference) env.SKYBOUND_REFERENCE = resolve(reference)
  const parts = command.split(' ')
  if (parts[0].startsWith('TIMING=')) env.TIMING = parts.shift().slice(7)
  const program = parts.shift()
  if (program === 'node' && parts[0] === 'tests/bundle/smoke.mjs')
    parts.push('http://localhost:' + port + '/dist/index.html')
  if (command === 'npm run build') parts.push('--', '--outDir', resolve(dir, 'build'))
  const path = dir + '/output.log'
  const fd = openSync(path, 'wx')
  let child
  try {
    child = spawn(program === 'node' ? process.execPath : program, parts, {
      env,
      cwd: options.cwd,
      stdio: ['ignore', fd, fd],
      detached: process.platform !== 'win32',
    })
  } finally {
    closeSync(fd)
  }
  const stop = () => {
    if (!child.pid) return
    try {
      if (process.platform === 'win32') child.kill()
      else process.kill(-child.pid, 'SIGTERM')
    } catch (error) {
      if (error.code !== 'ESRCH') throw error
    }
  }
  const timeout = AbortSignal.timeout(300000)
  const cancel = AbortSignal.any([signal, timeout])
  cancel.addEventListener('abort', stop, { once: true })
  try {
    const code = await new Promise((accept, reject) => {
      child.once('error', reject)
      child.once('close', accept)
    })
    cancel.throwIfAborted()
    const log = readFileSync(path, 'utf8')
    if (code !== 0) throw Error(diagnostic(log) || command + ' exited ' + code)
    return log
  } finally {
    cancel.removeEventListener('abort', stop)
  }
}

export async function execute(check, ctx) {
  const { id, command, dir } = check
  const { signal, port, baseline } = ctx
  const ref = baseline?.dir + '/' + id
  if (check.groups.includes('parity')) {
    const capture = async (dest, reference) => {
      let cmd = command
      if (id === 'replay' || id === 'fabrics') cmd += reference ? ' candidate' : ' reference'
      const path = id === 'replay' ? dest + (reference ? '/candidate' : '/reference') : dest
      try {
        const log = await run(cmd, dest, port, reference, signal)
        if (id === 'world-views') ctx.browser = log.match(/^Chromium (.+)$/m)?.[1]
      } catch (error) {
        parity(id, path, reference, true)
        throw error
      }
      return parity(id, path, reference)
    }
    const suffix = id === 'replay' ? '/reference' : ''
    const result = await capture(dir, baseline ? ref + suffix : undefined)
    if (!baseline) await capture(dir + '-repeat', dir + suffix)
    return result
  }
  if (id === 'scenes') {
    const sample = async (name, at = port) => {
      await run(command + ' sample', dir + '/' + name, at, undefined, signal)
      return read(dir + '/' + name + '/sample/scenes.json')
    }
    if (!baseline) {
      const first = await sample('first')
      const second = await sample('second')
      try {
        ctx.calibration = calibrate(first, second)
      } catch (error) {
        // Keep both original samples. Only timing noise can trigger a second
        // independent pair. Never retry a changed scene or listener count.
        if (!error.message.startsWith('Unstable references')) throw error
        check.noise = error.message
        const third = await sample('third')
        const fourth = await sample('fourth')
        try {
          ctx.calibration = calibrate(third, fourth)
        } catch (retry) {
          throw Object.assign(retry, { status: 'inconclusive' })
        }
        compareScenes(ctx.calibration, first)
        compareScenes(ctx.calibration, second)
      }
    } else {
      const initial = compareScenes(baseline.calibration, await sample('candidate'))
      if (initial.length) {
        check.noise = initial
        async function pair(suffix) {
          const server = await serve(baseline.dir + '/source', ctx.base + '/control-cache' + suffix)
          let control
          try {
            control = await sample('control' + suffix, server.port)
          } finally {
            await server.close()
          }
          return assessPair(baseline.calibration, initial, control, await sample('paired' + suffix))
        }
        let result = await pair('')
        if (result.status === 'inconclusive') {
          check.inconclusive = result.issue
          result = await pair('-retry')
        }
        if (result.issue) {
          const { key, expected, tolerance, actual } = result.issue
          throw Object.assign(
            Error(key + ' expected ≤ ' + (expected + tolerance) + ' actual ' + actual),
            { status: result.status },
          )
        }
      }
    }
    return {}
  }
  let cwd
  if (id === 'install') {
    // Keep the user's installation untouched.
    cwd = ctx.base + '/clean'
    mkdirSync(cwd)
    freeze(cwd, ctx.files)
    copyFileSync('package-lock.json', cwd + '/package-lock.json')
    ctx.clean = cwd
  }
  const log = await run(command, dir, port, undefined, signal, {
    cwd: id === 'build' ? ctx.clean : cwd,
    docBase: id === 'docs' ? ctx.docBase : undefined,
  })
  if (id === 'first-run-bundle' && !/^Chromium .+ WebGL 2/m.test(log))
    throw Error('Missing WebGL 2 evidence')
  if (id === 'build') {
    const hash = sha(readFileSync(dir + '/build/index.html'))
    const tracked = sha(readFileSync('dist/index.html'))
    if (hash !== tracked)
      throw Error(
        'dist/index.html expected ' +
          hash +
          ' actual ' +
          tracked +
          '. Run npm run build and review the diff.',
      )
    ctx.build = hash
  }
  return evidence(id, log)
}
