// Run one suite in order. Stop at the first failure or at the time limit.
import { spawn } from 'node:child_process'
import { limitMessage, minutes, stopGroup } from './limit.mjs'
import { suites } from './suites.mjs'

const name = process.argv[2]
if (!Object.hasOwn(suites, name)) throw Error('Expected one of ' + Object.keys(suites).join(', '))
let child, stopped
function stop(reason) {
  stopped ??= reason
  if (child) stopGroup(child)
}
const timer = setTimeout(() => stop(limitMessage), minutes * 60000)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop('Interrupted'))

const started = Date.now()
let done = 0
for (const command of suites[name]) {
  child = spawn(command, { shell: true, stdio: 'inherit', detached: process.platform !== 'win32' })
  const code = await new Promise((accept, reject) => {
    child.once('error', reject)
    child.once('close', accept)
  })
  child = null
  if (stopped || code !== 0) {
    console.error(name + ' failed · ' + (stopped || 'Exit code ' + code) + ' · ' + command)
    console.error(done + ' of ' + suites[name].length + ' passed before it')
    process.exitCode = 1
    break
  }
  done++
}
clearTimeout(timer)
if (!process.exitCode)
  console.log(
    name + ' passed · ' + done + ' checks · ' + Math.round((Date.now() - started) / 1000) + 's',
  )
