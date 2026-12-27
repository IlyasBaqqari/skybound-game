import * as T from 'three'
import { cushion, enamel } from '../worlds/shared/tokens.js'
import jump from '../../assets/puzzles/jump.webp'
import dash from '../../assets/puzzles/dash.webp'
import run from '../../assets/puzzles/run.webp'

// Each world's puzzle shows the power it unlocks, in a photo cut into four columns.
// The pieces in the world carry their own part of the same photo.
const photos = { jump, dash, surf: run }
const width = 800,
  height = 600,
  columns = 4,
  cell = width / columns

const loader = new T.TextureLoader()
export function loadPhoto(kind, ready) {
  const texture = loader.load(photos[kind], ready)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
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
export function drawBoard(board, layer, photo, { bits, total, lifted = -1 }) {
  const c = board.getContext('2d'),
    over = layer.getContext('2d'),
    whole = bits === (1 << total) - 1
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
  for (const [path, found, i] of pieces) {
    if (!found || !photo) continue
    const on = i === lifted ? over : c
    on.save()
    on.shadowColor = '#04101399'
    on.shadowBlur = 12
    on.shadowOffsetY = 5
    on.fillStyle = '#0a1a1e'
    on.fill(path)
    on.restore()
    on.save()
    on.clip(path)
    on.drawImage(photo, 0, 0, width, height)
    // Card has a lit top edge and a shaded bottom one. They settle once the picture is whole.
    on.globalAlpha = whole ? 0.4 : 1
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
    on.strokeStyle = whole ? '#06151a66' : '#06151ab3'
    on.lineWidth = 2
    on.stroke(path)
  }
}

// The floating piece: a thick rim in the world's colour, holding a piece of the photo.
const size = 1.24
export function createPieces(count) {
  const scale = size / cell
  const shape = trace(new T.Shape(), -cell / 2, -cell / 2, cell, cell, [1, -1, -1, 1], 16)
  const part = (thick, round, offset) =>
    cushion(shape, thick / scale, round / scale, 1, {
      curves: 8,
      layers: 3,
      offset: offset / scale,
    }).scale(scale, scale, scale)
  const frame = part(0.32, 0.07, -0.045),
    front = part(0.37, 0.025, -0.075)
  const rim = enamel(0xffffff, 0.45),
    face = enamel(0xffffff, 0.35)
  const spots = front.getAttribute('position')
  const pieces = Array.from({ length: count }, () => {
    const cut = new T.BufferGeometry()
    for (const name of ['position', 'normal', 'color'])
      cut.setAttribute(name, front.getAttribute(name))
    cut.setAttribute('uv', new T.BufferAttribute(new Float32Array(spots.count * 2), 2))
    const mesh = new T.Mesh(frame, rim)
    mesh.add(new T.Mesh(cut, face))
    return { mesh, uv: cut.getAttribute('uv') }
  })
  const { clamp } = T.MathUtils
  return {
    meshes: pieces.map((p) => p.mesh),
    // Give every piece the world's colour and its own part of the photo, clear of the border.
    dress(tint, photo, total) {
      rim.color.set(tint)
      rim.emissive.set(tint)
      face.map = face.emissiveMap = photo
      face.needsUpdate = true
      const across = cell / width / size,
        up = cell / height / size
      pieces.slice(0, total).forEach(({ uv }, i) => {
        const u = clamp(((i % columns) + 0.5) / columns, 0.2, 0.8),
          v = clamp(1 - (Math.floor(i / columns) + 0.5) / rowsOf(total), 0.27, 0.73)
        for (let n = 0; n < spots.count; n++)
          uv.setXY(n, u + spots.getX(n) * across, v + spots.getY(n) * up)
        uv.needsUpdate = true
      })
    },
  }
}
