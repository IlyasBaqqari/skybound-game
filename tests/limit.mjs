// Stop any test run that goes on too long, along with everything it started.
export const minutes = Number(process.env.SKYBOUND_TEST_MINUTES || 30)
if (!(minutes > 0)) throw Error('Invalid SKYBOUND_TEST_MINUTES')
export const limitMessage = 'Stopped after ' + minutes + ' minutes'

// Children run in their own process group. Ask first so Playwright can close its
// browser, then force anything still running.
export function stopGroup(child) {
  const send = (signal) => {
    try {
      if (process.platform === 'win32') child.kill(signal)
      else process.kill(-child.pid, signal)
    } catch (error) {
      if (error.code !== 'ESRCH') throw error
    }
  }
  if (!child.pid) return
  send('SIGTERM')
  const force = setTimeout(() => send('SIGKILL'), 5000)
  child.once('close', () => clearTimeout(force))
}
