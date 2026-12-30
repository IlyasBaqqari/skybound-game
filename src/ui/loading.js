import { createWipe } from '../core/boundaries.js'
import { play } from '../effects/sound.js'

// The screen itself is in index.html and loading.css, so it needs none of the game's code.
// The built file holds everything, so there it shows once most of the file has arrived.
export async function createLoading() {
  let screen = document.getElementById('loading')
  // Studio's screen has no Play button, so it opens by itself.
  const start = screen.querySelector('.start')
  let waiting = !!start
  const holding = () => waiting && !!screen?.isConnected && screen.matches('.started')

  // Any key that types something will do, as well as Enter and the arrows. The rest are often
  // half of a shortcut, and Escape doesn't let a page make any sound.
  const anyKey = ({ key, repeat, ctrlKey, metaKey, altKey }) =>
    !repeat &&
    !ctrlKey &&
    !metaKey &&
    !altKey &&
    (key.length === 1 || /^(Enter|Arrow.+)$/.test(key))
  const press = () => {
    waiting = false
    start.classList.add('pressed')
    play('resume')
  }

  // The welcome card can be open and focused under the screen, so don't let anyone
  // dismiss it unseen. Movement keys still count, so they can be held early.
  const move = /^(Key[WASD]|Arrow.+)$/
  const block = (event) => {
    if (!screen.isConnected) return
    if (holding() && (event.type === 'click' || (event.type === 'keydown' && anyKey(event))))
      press()
    if (move.test(event.code)) return
    event.stopImmediatePropagation()
    // Browser shortcuts still work.
    if (event.type !== 'keydown' || ['Enter', 'Space', 'Escape'].includes(event.code))
      event.preventDefault()
  }
  // Blocking mousedown leaves the focus where it is.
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
    // Closing it gives the welcome card its focus back.
    if (screen.isConnected) screen.close()
    screen.remove()
    screen = drawWipe = null
  }
  return {
    built() {
      if (!screen.isConnected) return
      // Whatever went wrong on the way, the game did start.
      screen.classList.remove('failed')
      // On a first visit the welcome card is already open. Only a window opened after it can
      // cover it and still be clicked.
      screen.open = false
      screen.showModal()
    },
    // The game stays still until Play is pressed, so a tour or timer can't run unseen.
    holding,
    // Called after every drawn frame. The travel wipe closes over the screen, then opens on the game.
    // The game underneath runs from here, and takes clicks once the wipe is over.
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
