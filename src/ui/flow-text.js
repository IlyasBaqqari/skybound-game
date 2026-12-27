import * as T from 'three'
import { flowHeat } from '../effects/takeoff.js'

const box = document.getElementById('flow'),
  // Where each count pops up round the runner's head, in head heights across and up.
  spots = [
    [0.1, 0],
    [-0.75, 0.05],
    [0.8, 0.2],
    [-0.4, 0.4],
    [0.55, 0.45],
    [-0.9, 0.3],
  ],
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  head = new T.Vector3(),
  shown = []

// There are two, so one count can finish leaving while the next arrives.
for (let i = 0; i < 2; i++) {
  const text = box.appendChild(document.createElement('div'))
  text.innerHTML = '<b></b><span>FLOW</span>'
  shown.push({ text, count: text.firstChild, moves: [] })
}
let turn = 0

function stop(item) {
  for (const move of item.moves) move.cancel()
  item.moves = []
  item.text.hidden = true
}
export function hideFlow() {
  shown.forEach(stop)
  box.hidden = true
}

// Plain green for the first links. From the third the number grows, springs and glows more
// each time.
export function showFlow(chain) {
  const heat = flowHeat(chain),
    [x, y] = spots[chain % spots.length],
    last = shown[turn]
  // Hurry the count before it away.
  for (const move of last.moves) move.playbackRate = 2.4
  turn = 1 - turn
  const item = shown[turn],
    { text } = item
  stop(item)
  box.hidden = text.hidden = false
  text.style.cssText = `--heat:${heat};left:${x * 2.6}em;bottom:${y * 2}em`
  item.count.textContent = '×' + chain
  const tilt = (x < 0 ? -1 : 1) * (2 + 9 * heat),
    rise = calm.matches ? 0 : 1,
    // Past full size on the way in, further the hotter it is.
    over = 1.06 + 0.34 * heat * rise,
    life = 700 + 260 * heat
  const at = (up, turned, wide, tall, opacity, offset) => ({
    opacity,
    offset,
    transform: `translate(-50%,${-up * rise}em) rotate(${turned * rise}deg) scale(${wide},${tall})`,
  })
  item.moves = [
    text.animate(
      [
        at(-0.7, -tilt, 0.5, 0.3, 0, 0),
        at(0.25, tilt * 0.7, over * 0.94, over * 1.08, 1, 0.13),
        at(0.1, tilt * 0.2, 1.04, 0.94, 1, 0.24),
        at(0.16, tilt * 0.4, 1, 1, 1, 0.34),
        at(0.4, tilt * 0.6, 1, 1, 1, 0.68),
        at(1.3 + 0.6 * heat, tilt * 1.6, 0.72, 0.86, 0, 1),
      ],
      { duration: life, easing: 'ease-out', fill: 'forwards' },
    ),
  ]
  item.moves[0].onfinish = () => {
    stop(item)
    if (shown.every(({ text }) => text.hidden)) box.hidden = true
  }
  // The number is what gets excited. The word beside it stays calm.
  if (heat && rise) {
    const beat = (size, turned, offset) => ({
      transform: `scale(${1 + size * heat}) rotate(${turned * heat}deg)`,
      offset,
    })
    item.moves.push(
      item.count.animate(
        [
          beat(0, 0, 0),
          beat(0.34, -9, 0.3),
          beat(-0.1, 5, 0.6),
          beat(0.05, -2, 0.82),
          beat(0, 0, 1),
        ],
        { duration: 300, delay: 110, iterations: heat > 0.7 ? 2 : 1, easing: 'ease-out' },
      ),
    )
  }
}

// Keeps the text over the runner's head.
export function placeFlow(camera, pos) {
  if (box.hidden) return
  head.set(pos.x, pos.y + 2.25, pos.z).project(camera)
  box.style.transform = `translate(${((head.x + 1) / 2) * innerWidth}px,${((1 - head.y) / 2) * innerHeight}px)`
}
