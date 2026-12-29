import * as T from 'three'
import { flowHeat } from '../effects/takeoff.js'
import { flowInlet } from './flow-bar.js'

// The first counts wait round the runner until this one, then they all go into the bar.
const setOff = 3
// When a count sets off for the bar, how far behind it the next one is and how long it takes
// to get there, in seconds.
const flight = { wait: 0.3, apart: 0.1, time: 0.4, size: 0.34 }
// However soon the chain breaks, a count stays up long enough to read, in seconds.
const leastShown = 0.9

const box = document.getElementById('flow'),
  // Where each count pops up round the runner's head, in head heights across and up.
  spots = [
    [0.1, 0],
    [-0.75, 0.05],
    [0.8, 0.1],
    [0, 1.05],
    [0.55, 0.45],
    [-0.9, 0.3],
  ],
  // In first person they gather at the top of the view instead, two over one.
  perches = [
    [0, -0.95],
    [-0.85, 0],
    [0.85, 0],
  ],
  // What one head height comes to in ems, and how far a count rises before it settles.
  spread = { across: 2.6, up: 2 },
  settled = 0.4,
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  head = new T.Vector3(),
  idle = { waiting: false, flying: false, gain: 0, wait: 0, age: 0 },
  shown = []

// Enough for the first three to be flying off while the next ones arrive.
for (let i = 0; i < 5; i++) {
  const spot = box.appendChild(document.createElement('div'))
  spot.innerHTML = '<div><b></b><span>FLOW</span></div>'
  const text = spot.firstChild
  // `gain` is the Flow it's carrying to the bar, and `wait` how long until it sets off.
  shown.push({ spot, text, count: text.firstChild, moves: [], at: spots[0], ...idle })
}
let turn = 0,
  // The newest count is always in front.
  front = 0,
  // Where the counts gather at the top of the view, in pixels, or null outside first person.
  perch = null

// Top centre, under whatever is there already: a clock, a lesson, or on a phone the map.
function findPerch() {
  const em = parseFloat(getComputedStyle(box).fontSize),
    x = innerWidth / 2,
    reach = 4.2 * em
  let top = document.getElementById('brand').getBoundingClientRect().top
  for (const item of document.querySelectorAll(
    '#clock,#practice,#route,#pace,#map:not(.large),header .right',
  )) {
    const box = item.getBoundingClientRect()
    if (box.height && box.top < innerHeight / 3 && box.left < x + reach && box.right > x - reach)
      top = Math.max(top, box.bottom + 8)
  }
  return { x, y: top + 1.9 * em, em }
}
// The middle of the newest count, for the light that goes with it. Null outside first person.
export function flowOrigin() {
  if (!perch) return null
  const { x, y, em } = perch,
    [across, up] = shown[turn].at
  return { x: x + across * spread.across * em, y: y - (up * spread.up + settled + 0.5) * em }
}

function stop(item) {
  for (const move of item.moves) move.cancel()
  item.moves = []
  Object.assign(item, idle)
  item.spot.hidden = true
}
export function hideFlow() {
  shown.forEach(stop)
  box.hidden = true
}
function finish(item) {
  stop(item)
  if (shown.every(({ spot }) => spot.hidden)) box.hidden = true
}
// Flow that's been earned but hasn't reached the bar yet.
export function flowInFlight() {
  let sum = 0
  for (const item of shown) sum += item.gain
  return sum
}

// Counts that wait bob about, each in its own time, and hop when another one joins them.
function hover(item) {
  const lean = item.at[0] < 0 ? -4 : 4
  item.moves.push(
    item.text.animate(
      { translate: ['0 0.1em', '0 -0.16em'], rotate: [`${-lean}deg`, `${lean}deg`] },
      {
        duration: 430 + 70 * item.chain,
        delay: 260,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      },
    ),
  )
}
function hop(item) {
  item.moves.push(
    item.spot.firstChild.animate(
      { scale: ['1', '1.28 1.36', '0.94', '1'] },
      { duration: 340, easing: 'ease-out' },
    ),
  )
}
function fade(item) {
  item.waiting = false
  const move = item.text.animate({ opacity: 0, scale: 0.7 }, { duration: 320, fill: 'forwards' })
  move.onfinish = () => finish(item)
  item.moves.push(move)
}
// Send counts off one behind the other, with the Flow they've earned shared out between them.
function send(items, gain) {
  items.forEach((item, i) => {
    const share = i === items.length - 1 ? gain : Math.min(1, gain)
    gain -= share
    Object.assign(item, {
      waiting: false,
      flying: true,
      gain: share,
      wait: flight.wait + i * flight.apart,
    })
  })
}

// Plain green for the first links, which stay up while the chain lasts if the bar has `room`.
// The third takes them into the bar with it, and later ones follow on their own. From there
// the number grows, springs and glows more each time. With no room in the bar they fade above
// the runner's head.
export function showFlow(chain, gain = 0, room = true) {
  if (perch) perch = findPerch()
  // Any left over from a chain that broke don't join this one.
  for (const item of shown) if (item.waiting && item.chain >= chain) fade(item)
  const heat = flowHeat(chain),
    places = perch ? perches : spots,
    at = places[chain % places.length],
    [x, y] = at,
    last = shown[turn],
    flies = gain > 0 && !calm.matches,
    waits = chain < setOff && room && !calm.matches,
    // The ones that gather get a livelier entrance than their heat alone would give them.
    punch = waits || (flies && chain === setOff) ? Math.max(0.4, heat) : heat,
    before = waits ? [] : shown.filter((item) => item.waiting)
  before.sort((a, b) => a.chain - b.chain)
  // Hurry the count before it away.
  if (!last.waiting && !last.flying) for (const move of last.moves) move.playbackRate = 2.4
  turn = (turn + 1) % shown.length
  const item = shown[turn],
    { text, spot } = item
  stop(item)
  box.hidden = spot.hidden = false
  Object.assign(item, { chain, at, waiting: waits })
  spot.style.cssText = `--heat:${heat};z-index:${++front}`
  text.style.cssText = `left:${x * spread.across}em;bottom:${y * spread.up}em`
  item.count.textContent = '×' + chain
  const tilt = (x < 0 ? -1 : 1) * (2 + 9 * punch),
    rise = calm.matches ? 0 : 1,
    // Past full size on the way in, further the hotter it is.
    over = 1.06 + 0.34 * punch * rise,
    life = 1000 + 260 * heat
  const pose = (up, turned, wide, tall, opacity, offset) => ({
    opacity,
    offset,
    transform: `translate(-50%,${-up * rise}em) rotate(${turned * rise}deg) scale(${wide},${tall})`,
  })
  item.moves = [
    text.animate(
      [
        pose(-0.7, -tilt, 0.5, 0.3, 0, 0),
        pose(0.25, tilt * 0.7, over * 0.94, over * 1.08, 1, 0.13),
        pose(0.1, tilt * 0.2, 1.04, 0.94, 1, 0.24),
        pose(0.16, tilt * 0.4, 1, 1, 1, 0.34),
        pose(settled, tilt * 0.6, 1, 1, 1, 0.68),
        flies || waits
          ? pose(settled, 0, 1, 1, 1, 1)
          : pose(1.3 + 0.6 * heat, tilt * 1.6, 0.72, 0.86, 0, 1),
      ],
      { duration: life, easing: 'ease-out', fill: 'forwards' },
    ),
  ]
  if (waits) hover(item)
  shown.forEach((other) => other !== item && other.waiting && hop(other))
  if (flies) send([...before, item], gain)
  else {
    before.forEach(fade)
    if (!waits) item.moves[0].onfinish = () => finish(item)
  }
  // The number is what gets excited. The word beside it stays calm.
  if (punch && rise) {
    const beat = (size, turned, offset) => ({
      transform: `scale(${1 + size * punch}) rotate(${turned * punch}deg)`,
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

// Keeps the text over the runner's head, and flies what's been earned down to the bar. Counts
// still waiting go once `waiting` is over: the chain broke, or the bar has no room for them.
export function placeFlow(camera, pos, waiting, dt, firstPerson) {
  if (firstPerson !== !!perch) {
    hideFlow()
    box.classList.toggle('eyes', firstPerson)
    perch = firstPerson ? findPerch() : null
  }
  if (box.hidden) return
  head.set(pos.x, pos.y + 2.25, pos.z).project(camera)
  const x = perch?.x ?? ((head.x + 1) / 2) * innerWidth,
    y = perch?.y ?? ((1 - head.y) / 2) * innerHeight
  for (const item of shown) {
    if (item.spot.hidden) continue
    item.age += dt
    if (item.waiting && !waiting && item.age > leastShown) fade(item)
    let left = x,
      top = y,
      size = 1,
      k = 0
    const [across, up] = item.at
    if (item.flying) {
      item.wait -= dt
      const gone = Math.min(1, -item.wait / flight.time)
      if (gone === 1) {
        finish(item)
        continue
      }
      if (gone > 0) {
        // It swings out to the side, clear of the runner, and speeds up on the way down.
        k = gone * gone * (1.6 - 0.6 * gone)
        const to = flowInlet(),
          out = x + (across < 0 ? -1 : 1) * innerWidth * 0.13
        left = (1 - k) ** 2 * x + 2 * k * (1 - k) * out + k * k * to.x
        top = (1 - k) ** 2 * y + 2 * k * (1 - k) * (y + (to.y - y) * 0.3) + k * k * to.y
        size = 1 + (flight.size - 1) * k
      } else size = 1 + 0.3 * Math.max(0, 1 + gone) ** 2
    }
    // Its place beside the head closes up on the way, so it lands right on the bar.
    const inward = k * size
    item.spot.style.transform = `translate(calc(${left}px - ${inward * across * spread.across}em),calc(${top}px + ${inward * (up * spread.up + settled)}em)) scale(${size})`
  }
}
