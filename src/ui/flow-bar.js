import { mechanics } from '../core/mechanics.js'

// The Flow bar is dark glass with a row of slits, lit like the runner's eyes. A lit row lies
// over the empty one and breathes as a piece.

// How quickly the shown level catches the real one, in cells a second.
const fillRate = 14
const cells = document.getElementById('cells')
let level = 0,
  lit = [],
  filled = []

// Where on screen the next bit of charge goes in.
export function flowInlet() {
  const { left, top, width, height } = cells.getBoundingClientRect()
  return { x: left + ((level + 0.5) / mechanics.flow.gaugeSize) * width, y: top + height / 2 }
}

function build(size) {
  const slits = '<i></i>'.repeat(size)
  cells.innerHTML = `${slits}<div id="lit">${slits}</div>`
  lit = [...cells.lastChild.children]
  filled = lit.map(() => 0)
}

// `stored` is in cells. While a Flow Charge runs it's what's left of it.
export function drawFlowBar(stored, draining, dt) {
  const { gaugeSize } = mechanics.flow
  if (lit.length !== gaugeSize) build(gaugeSize)
  level = draining ? stored : Math.min(stored, level + fillRate * dt)
  lit.forEach((slit, i) => {
    const part = Math.max(0, Math.min(1, level - i))
    if (part === filled[i]) return
    // Each one widens and narrows with its glow, so nothing has to be cut off.
    slit.style.transform = `scaleX(${part.toFixed(3)})`
    // The last sliver fades, or it would show as a stray line.
    slit.style.opacity = Math.min(1, part * 3)
    // Newly full, which sets off its flash.
    slit.classList.toggle('set', part === 1)
    filled[i] = part
  })
}
