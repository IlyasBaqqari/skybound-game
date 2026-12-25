// The screen itself is in index.html and loading.css, so it needs none of the game's code.
// The built file holds everything, so there it shows once most of the file has arrived.
export async function createLoading() {
  const screen = document.getElementById('loading')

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

  let showing = true
  return {
    built: () => hold.remove(),
    // Called after every frame. Only the first has anything to reveal.
    reveal() {
      if (!showing) return
      showing = false
      screen.ontransitionend = () => screen.remove()
      screen.classList.add('done')
    },
  }
}
