import { createWipe } from '../core/boundaries.js'

// The screen itself is in index.html and loading.css, so it needs none of the game's code.
// The built file holds everything, so there it shows once most of the file has arrived.
export async function createLoading() {
  let screen = document.getElementById('loading')

  // The welcome card can be open and focused under the screen, so don't let anyone
  // dismiss it unseen. Movement keys still count, so they can be held early.
  const block = (event) => {
    if (!screen.isConnected) return
    if (event.type === 'keydown' && !['Enter', 'Space', 'Escape'].includes(event.code)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  // Blocking mousedown keeps the card's button focused.
  const blocked = ['mousedown', 'click', 'keydown']
  for (const type of blocked) addEventListener(type, block, true)

  // Building the world blocks the page, so let the screen paint first.
  // A background tab doesn't paint, so never wait long.
  await new Promise((done) => {
    new PerformanceObserver(done).observe({ type: 'paint', buffered: true })
    setTimeout(done, document.hidden ? 0 : 1000)
  })

  let drawWipe = null
  let time = 0
  const end = () => {
    for (const type of blocked) removeEventListener(type, block, true)
    screen.remove()
    screen = drawWipe = null
  }
  return {
    built() {
      if (!screen.isConnected) return
      // Whatever went wrong on the way, the game did start.
      screen.classList.remove('failed')
      // On a first visit the welcome card is already open, and only a popover can cover it.
      screen.popover = 'manual'
      screen.showPopover?.()
    },
    // Called after every frame. The travel wipe closes over the screen, then opens on the game.
    // The game underneath is already running, and takes clicks once the wipe is over.
    wipe(dt) {
      if (!screen) return
      if (!screen.classList.contains('started')) {
        screen.classList.add('started')
        // The game has started, so index.html can stop watching for a failure.
        window.onerror = window.onunhandledrejection = null
        return
      }
      if (!drawWipe) {
        // This dt holds the slow first frame, so start counting from the next one.
        drawWipe = createWipe(screen)
        return
      }
      time += dt
      if (time >= 0.95 || !screen.isConnected) {
        end()
        return
      }
      drawWipe(time)
      if (time >= 0.4) screen.classList.add('covered')
    },
  }
}
