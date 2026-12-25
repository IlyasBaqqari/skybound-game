import { createWipe } from '../core/boundaries.js'

// The screen itself is in index.html and loading.css, so it needs none of the game's code.
// The built file holds everything, so there it shows once most of the file has arrived.
export async function createLoading() {
  let screen = document.getElementById('loading')

  // The tests expect a built game at the page's load event, which would otherwise
  // fire during the wait below. An open document holds it back until built().
  const hold = document.createElement('iframe')
  hold.hidden = true
  screen.append(hold)
  hold.contentDocument.open()

  // Building the world blocks the page, so let the screen paint first.
  // A background tab doesn't paint, so never wait long.
  await new Promise((done) => {
    new PerformanceObserver(done).observe({ type: 'paint', buffered: true })
    setTimeout(done, document.hidden ? 0 : 1000)
  })

  let drawWipe = null
  let time = 0
  return {
    built() {
      hold.remove()
      if (!screen?.isConnected) return
      // On a first visit the welcome card is already open, and only a popover can cover it.
      screen.popover = 'manual'
      screen.showPopover?.()
    },
    // Called after every frame. The travel wipe closes over the screen, then opens on the game.
    // It only covers the view. The game underneath is already running.
    wipe(dt) {
      if (!screen?.isConnected) return
      if (!drawWipe) {
        // The first frame is slow, so start counting from the next one.
        drawWipe = createWipe(screen)
        screen.classList.add('started')
        return
      }
      time += dt
      if (time >= 0.95) {
        screen.remove()
        screen = drawWipe = null
        return
      }
      drawWipe(time)
      if (time >= 0.4) screen.classList.add('covered')
    },
  }
}
