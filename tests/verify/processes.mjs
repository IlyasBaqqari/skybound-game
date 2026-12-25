import { spawn } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { stopGroup } from '../limit.mjs'

// Starting Vite sets NODE_ENV, which would turn later builds into development builds.
const { NODE_ENV, ...env } = process.env

export async function serve(root, cacheDir) {
  const { createServer } = await import('vite')
  const server = await createServer({
    root: resolve(root),
    cacheDir: resolve(cacheDir),
    logLevel: 'silent',
    // Both versions share this folder's node_modules.
    server: { port: 0, watch: null, open: false, fs: { allow: [process.cwd()] } },
  })
  try {
    await server.listen()
    const { port } = server.httpServer.address()
    const response = await fetch('http://localhost:' + port, { signal: AbortSignal.timeout(15000) })
    if (!(await response.text()).includes('src/main.js')) throw Error('Vite did not start')
    return { port, close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

function reason(log) {
  const lines = log.split('\n').filter((line) => line.trim() && !/^\s+at /.test(line))
  const at = lines.findIndex((line) => /Error\b|^✖|^\[warn\]|^FAILED/.test(line))
  return lines
    .slice(at < 0 ? -5 : at, at < 0 ? undefined : at + 5)
    .join(' ')
    .replace(/\s+/g, ' ')
    .slice(0, 300)
}

// Run a command with its output in dir/output.log. Resolves to an error message, or nothing.
export async function run(command, dir, { signal, port, ...extra }) {
  if (signal.aborted) return 'Not run'
  mkdirSync(dir, { recursive: true })
  const log = openSync(dir + '/output.log', 'w')
  const child = spawn(command, {
    shell: true,
    stdio: ['ignore', log, log],
    env: { ...env, SKYBOUND_PORT: port, SKYBOUND_ARTIFACTS: resolve(dir), ...extra },
    detached: process.platform !== 'win32',
  })
  closeSync(log)
  const limit = AbortSignal.timeout(300000)
  const cancel = AbortSignal.any([signal, limit])
  const stop = () => stopGroup(child)
  cancel.addEventListener('abort', stop, { once: true })
  const code = await new Promise((done) => {
    child.once('error', done)
    child.once('close', done)
  })
  cancel.removeEventListener('abort', stop)
  if (signal.aborted) return 'Interrupted'
  if (limit.aborted) return 'Stopped after 5 minutes'
  if (code !== 0) return reason(readFileSync(dir + '/output.log', 'utf8')) || 'Exit code ' + code
}

// Run jobs a few at a time, in order. Each job handles its own failure.
export async function pool(jobs, size) {
  const waiting = [...jobs]
  const work = async () => {
    for (let job; (job = waiting.shift());) await job()
  }
  await Promise.all(Array.from({ length: size }, work))
}
