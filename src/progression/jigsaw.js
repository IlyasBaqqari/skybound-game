import * as T from 'three'
import { cushion, enamel } from '../worlds/shared/tokens.js'
import { glyphs, types } from '../player/abilities.js'
import { face, lip } from '../ui/badge.js'
import jump from '../../assets/puzzles/jump.svg'
import dash from '../../assets/puzzles/dash.svg'
import run from '../../assets/puzzles/run.svg'

// Each world's puzzle is a drawing of the place with the badge it unlocks in the middle, if any.
const scenes = { jump, dash, surf: run }
const width = 800,
  height = 600,
  columns = 4,
  cell = width / columns

export function loadPicture(place, kind, ready) {
  const scene = new Image()
  scene.onload = () => {
    const picture = document.createElement('canvas')
    picture.width = width
    picture.height = height
    const c = picture.getContext('2d')
    c.drawImage(scene, 0, 0, width, height)
    if (kind) drawBadge(c, kind)
    ready(picture)
  }
  scene.src = scenes[place]
}

// The badge from the Gear menu, large, in front of the sun.
function drawBadge(c, kind) {
  const tint = new T.Color(types[kind].color)
  const mix = (part, other) => '#' + tint.clone().lerp(new T.Color(other), part).getHexString()
  const under = mix(0.7, '#0a1c26')
  const fill = (path, color) => {
    c.fillStyle = c.strokeStyle = color
    c.lineWidth = 9
    c.fill(path)
    c.stroke(path)
  }
  c.save()
  c.translate(width / 2, 280)
  c.scale(3.3, 3.3)
  c.translate(-50, -50)
  c.lineJoin = c.lineCap = 'round'
  const hoop = new Path2D()
  hoop.arc(50, 50, 45, 0, 2 * Math.PI)
  c.fillStyle = '#fdeec6'
  c.fill(hoop)
  for (const [drop, color] of [
    [2.5, under],
    [0, '#fffaf0'],
  ]) {
    c.lineWidth = 6
    c.strokeStyle = color
    c.save()
    c.translate(0, drop)
    c.stroke(hoop)
    c.restore()
  }
  c.save()
  c.translate(0, 3.5)
  fill(new Path2D(lip), under)
  c.restore()
  fill(new Path2D(lip), mix(0.25, '#ffffff'))
  fill(new Path2D(face), mix(0.08, '#12324a'))
  // The emblem is drawn in a box of 24.
  c.translate(50, 50)
  c.scale(1.5, 1.5)
  c.translate(-12, -12)
  c.lineWidth = kind === 'surf' ? 2.6 : 3.4
  const emblem = new Path2D(glyphs[kind])
  for (const [drop, color] of [
    [1.2, under],
    [0, '#fffdf4'],
  ]) {
    c.translate(0, drop)
    c.strokeStyle = color
    c.stroke(emblem)
    c.translate(0, -drop)
  }
  c.restore()
}

// One side of a piece, from 0 to 200 along it. The knob sits between two of these curves.
const knob = [
  [87, 0, 90, 8, 82, 19],
  [67, 40, 79, 60, 100, 60],
  [121, 60, 133, 40, 118, 19],
  [110, 8, 113, 0, 124, 0],
]
// Trace a piece onto a canvas path or a 3D shape, going round from the top left. `sides` lists
// top, right, bottom and left: 1 is a socket, -1 a knob and 0 a flat edge.
function trace(path, x, y, w, h, sides, corner = 0) {
  path.moveTo(x + corner, y)
  const turns = [
    [1, 0, w],
    [0, 1, h],
    [-1, 0, w],
    [0, -1, h],
  ]
  turns.forEach(([u, v, long], i) => {
    const middle = (long - 200) / 2,
      at = (s, t = 0) => [x + u * s - v * sides[i] * t, y + v * s + u * sides[i] * t]
    if (sides[i]) {
      path.lineTo(...at(middle + 76))
      for (const [a, b, c, d, e, f] of knob)
        path.bezierCurveTo(...at(middle + a, b), ...at(middle + c, d), ...at(middle + e, f))
    }
    path.lineTo(...at(long - corner))
    const end = at(long),
      [nu, nv] = turns[(i + 1) % 4]
    if (corner) path.quadraticCurveTo(...end, end[0] + nu * corner, end[1] + nv * corner)
    x = end[0]
    y = end[1]
  })
  path.closePath()
  return path
}

const rowsOf = (total) => total / columns
function tile(i, total) {
  const col = i % columns,
    row = Math.floor(i / columns),
    tall = height / rowsOf(total)
  const sides = [
    row ? 1 : 0,
    col < columns - 1 ? -1 : 0,
    row < rowsOf(total) - 1 ? -1 : 0,
    col ? 1 : 0,
  ]
  return trace(new Path2D(), col * cell, row * tall, cell, tall, sides)
}

// Lay the found pieces on the board. `lifted` goes on its own layer, ready to drop in.
// `seams` is how deep the cuts between pieces look, from 1 down to 0 for a whole picture.
export function drawBoard(board, layer, picture, { bits, total, lifted = -1, seams = 1 }) {
  const c = board.getContext('2d'),
    over = layer.getContext('2d')
  over.clearRect(0, 0, width, height)
  c.fillStyle = '#0e2227'
  c.fillRect(0, 0, width, height)
  const pieces = Array.from({ length: total }, (_, i) => [tile(i, total), bits & (1 << i), i])
  // Empty places first, so a neighbour's knob and shadow lie over them.
  for (const [path, found] of pieces) {
    if (found) continue
    c.fillStyle = '#173239'
    c.fill(path)
    c.strokeStyle = '#0a1a1e'
    c.lineWidth = 6
    c.stroke(path)
    c.strokeStyle = '#2d4c54'
    c.lineWidth = 1.5
    c.stroke(path)
  }
  if (!picture) return
  // A whole picture goes down in one, so no gaps show through where the seams have faded.
  if (seams < 1) c.drawImage(picture, 0, 0)
  for (const [path, found, i] of pieces)
    if (found) drawPiece(i === lifted ? over : c, path, picture, seams)
}

function drawPiece(on, path, picture, seams) {
  if (seams === 1) {
    on.save()
    on.shadowColor = '#04101399'
    on.shadowBlur = 12
    on.shadowOffsetY = 5
    on.fillStyle = '#0a1a1e'
    on.fill(path)
    on.restore()
  }
  on.save()
  on.clip(path)
  if (seams === 1) on.drawImage(picture, 0, 0)
  // Card has a lit top edge and a shaded bottom one.
  on.globalAlpha = seams
  on.lineWidth = 7
  for (const [shift, color] of [
    [-2.5, '#06151a80'],
    [2.5, '#ffffff8c'],
  ]) {
    on.save()
    on.translate(shift, shift)
    on.strokeStyle = color
    on.stroke(path)
    on.restore()
  }
  on.restore()
  on.globalAlpha = 0.1 + 0.6 * seams
  on.strokeStyle = '#06151a'
  on.lineWidth = 1 + seams
  on.stroke(path)
  on.globalAlpha = 1
}

// One found piece on a canvas of its own, with room round it for the knobs and shadow.
const room = 70
export function drawTile(canvas, picture, i, total) {
  const tall = height / rowsOf(total)
  canvas.width = cell + 2 * room
  canvas.height = tall + 2 * room
  const c = canvas.getContext('2d')
  c.translate(room - (i % columns) * cell, room - Math.floor(i / columns) * tall)
  drawPiece(c, tile(i, total), picture, 1)
}
// Where a piece's middle sits on the board and how wide it is, and how wide its own canvas is,
// all as shares of the board.
export const tileShare = (i, total) => ({
  x: ((i % columns) + 0.5) / columns,
  y: (Math.floor(i / columns) + 0.5) / rowsOf(total),
  w: 1 / columns,
  across: (cell + 2 * room) / width,
})

// Point the front and back straight out, or the rounded edge shades creases across them.
function flatten(geometry) {
  const { position, normal } = geometry.attributes
  for (let i = 0; i < position.count; i += 3) {
    const z = position.getZ(i)
    if (position.getZ(i + 1) !== z || position.getZ(i + 2) !== z) continue
    for (let n = i; n < i + 3; n++) normal.setXYZ(n, 0, 0, Math.sign(z))
  }
}

// The floating pieces: thick, rounded and all one colour.
export const pieceSize = 1.24
export function createPieces(count) {
  const scale = pieceSize / cell
  const shape = trace(new T.Shape(), -cell / 2, -cell / 2, cell, cell, [1, -1, -1, 1], 16)
  const solid = cushion(shape, 0.36 / scale, 0.1 / scale, 1, {
    curves: 8,
    layers: 5,
    offset: -0.06 / scale,
  }).scale(scale, scale, scale)
  flatten(solid)
  const colour = enamel(0xffffff, 0.42)
  return {
    meshes: Array.from({ length: count }, () => new T.Mesh(solid, colour)),
    paint(tint) {
      colour.color.set(tint)
      colour.emissive.set(tint)
    },
  }
}
