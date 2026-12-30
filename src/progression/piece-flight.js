import * as T from 'three'
import { kinds } from '../effects/particles.js'
import { drawTile, pieceSize, tileShare } from './jigsaw.js'

const { min, sin, cos, PI, tan } = Math
const { lerp, clamp, smoothstep, smootherstep, degToRad } = T.MathUtils

// How a puzzle piece gets from the world into the picture, in seconds from being picked up. It
// shrinks and spins up over the runner, sets off for the board at `leave`, still spinning, and
// slows into its place at `landed`. The board stays for `rest` more. The last piece spins until
// `finale`, when the whole picture opens instead.
export const times = { leave: 0.8, landed: 1.5, rest: 1.6, finale: 0.95 }

const turns = 3,
  // The page is always in front of the world, so the board would cover a piece that's part of the
  // world. When it's edge-on after three quarters of a turn, it's swapped for a flat one on the
  // page, and the board opens behind that. This is when the smoothstep in `angle` gets there.
  swap = times.landed * (0.5 - sin(Math.asin(1 - 1.5 / turns) / 3)),
  small = 0.42,
  // Metres above the runner's feet.
  overhead = 2.75,
  // In first person it's this many metres ahead. The others are shares of the screen's height.
  ahead = 0.9,
  tall = 0.11,
  down = 0.27
const angle = (age) => 2 * PI * turns * smoothstep(age, 0, times.landed)

export function createPieceFlight({ group, model, mini, view }) {
  const piece = new T.Mesh(model.geometry, model.material),
    [tile, front, back] = [0, 0, 0].map(() => document.createElement('canvas')),
    calm = matchMedia('(prefers-reduced-motion: reduce)'),
    goal = new T.Vector3(),
    turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    screen = new T.Vector3()
  piece.visible = false
  group.add(piece)
  tile.id = 'flyingTile'
  tile.hidden = true
  tile.setAttribute('aria-hidden', 'true')
  mini.after(tile)
  let trip = null

  function stop() {
    trip = null
    piece.visible = false
    tile.hidden = true
    for (const a of tile.getAnimations()) a.cancel()
  }
  // Finish at once, for when there's nothing to watch or another piece is already waiting.
  function settle() {
    const last = trip
    stop()
    last?.open?.()
    last?.land?.()
  }

  // Leave the ground and hang over the runner's head.
  function rise(age, pos) {
    const { camera } = view,
      t = age / swap
    goal.copy(pos).y += overhead
    piece.position
      .copy(trip.from)
      .add(pos)
      .lerp(goal, smootherstep(t, 0, 1))
    piece.scale.setScalar(lerp(1 + 0.16 * sin(PI * min(1, t * 4)), small, smoothstep(t, 0.15, 1)))
    const { x, z } = piece.position
    piece.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z) + angle(age), 0)
  }
  // There's no head to hang over in first person, and the piece is already in the runner's face.
  // It appears at its small size near the top of the view instead, and stays put there.
  function hover(age) {
    const { camera } = view,
      height = 2 * ahead * tan(degToRad(camera.fov) / 2),
      grown = smoothstep(age, 0, 0.2)
    piece.position
      .set(0, height * (0.5 - down), -ahead)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    piece.scale.setScalar(((height * tall) / pieceSize) * grown * (1.5 - 0.5 * grown))
    piece.quaternion.copy(camera.quaternion).multiply(turn.setFromAxisAngle(up, angle(age)))
  }

  function sparkle(age, motes, tint) {
    const { x, y, z } = piece.position,
      size = piece.scale.x,
      shine = smoothstep(age, 0, 0.3) * (1 - smoothstep(age, times.leave - 0.1, times.leave + 0.15))
    motes.put(kinds.glow, x, y, z, 1.5 * size, tint, 0.55 * shine)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + age * 7,
        out = 1.03 * size,
        glint = 0.31 * size * shine * (0.6 + 0.4 * sin(age * 11 + i * 2))
      motes.put(
        kinds.glint,
        x + out * sin(a),
        y + 0.38 * size * sin(a * 2),
        z + out * cos(a),
        glint,
        tint,
      )
    }
  }

  // The flat piece has its part of the picture on the front and its own colour on the back.
  function paint() {
    drawTile(front, trip.picture, trip.i, trip.total)
    for (const c of [tile, back]) ({ width: c.width, height: c.height } = front)
    const ink = back.getContext('2d')
    ink.drawImage(front, 0, 0)
    ink.globalCompositeOperation = 'source-in'
    ink.fillStyle = trip.colour
    ink.fillRect(0, 0, back.width, back.height)
  }
  function show(face) {
    if (trip.face === face) return
    trip.face = face
    const ink = tile.getContext('2d')
    ink.clearRect(0, 0, tile.width, tile.height)
    ink.drawImage(face, 0, 0)
  }

  // Where the solid piece is on the screen, in pixels, and how wide.
  function onScreen() {
    const { camera } = view
    camera.updateMatrixWorld()
    screen.copy(piece.position).project(camera)
    const metre =
      innerHeight / (2 * tan(degToRad(camera.fov) / 2) * camera.position.distanceTo(piece.position))
    return {
      x: clamp((screen.x + 1) / 2, 0.05, 0.95) * innerWidth,
      y: clamp((1 - screen.y) / 2, 0.05, 0.95) * innerHeight,
      size: pieceSize * piece.scale.x * metre,
    }
  }

  function fly(age) {
    const board = mini.querySelector('canvas').getBoundingClientRect()
    if (!board.width || !trip.picture) return settle()
    if (!trip.face) paint()
    const from = onScreen(),
      { x, y, w, across } = tileShare(trip.i, trip.total),
      go = smootherstep(age, times.leave, times.landed),
      face = cos(angle(age)),
      left = lerp(from.x, board.left + board.width * x, go),
      top = lerp(from.y, board.top + board.height * y, go) - 24 * sin(PI * go),
      // It swells a little on the way, so it seems to come down onto the board.
      size = lerp(from.size / (board.width * w), 1, go) * (1 + 0.35 * sin(PI * go)),
      // Never quite edge-on, or it would blink out.
      wide = (face < 0 ? -1 : 1) * Math.max(0.1, Math.abs(face))
    show(face < 0 ? back : front)
    tile.hidden = false
    tile.style.width = across * board.width + 'px'
    tile.style.filter = `brightness(${lerp(0.7, 1, Math.abs(face))})`
    tile.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%) scale(${size * wide},${size})`
    if (age < times.landed) return
    const { land } = trip,
      { transform } = tile.style
    trip = null
    land()
    // The board has the piece now, so this one flashes and fades away over it.
    tile.animate(
      [
        { transform: transform + ' scale(1.22)', filter: 'brightness(2.1)', opacity: 1 },
        { transform, filter: 'brightness(1)', opacity: 0 },
      ],
      { duration: 380, easing: 'ease-out' },
    ).onfinish = () => (tile.hidden = true)
  }

  return {
    stop,
    settle,
    // Settle the last one first. `open` shows the board, and `land` fills the piece in. Without `land` it only spins.
    start({ time, at, pos, ...rest }) {
      trip = { ...rest, began: time, from: at.clone().sub(pos) }
      if (calm.matches) settle()
    },
    get calm() {
      return calm.matches
    },
    draw(time, pos, motes, tint) {
      if (!trip) return
      const age = time - trip.began
      if (!trip.land && age >= times.finale) return stop()
      if (view.inside()) hover(age)
      else rise(age, pos)
      sparkle(age, motes, tint)
      piece.visible = !trip.land || age < swap
      if (piece.visible) return
      trip.open?.()
      trip.open = null
      fly(age)
    },
  }
}
