import { paintAscent } from '../solara-isles/wave-park.js'
import { paintIsles } from '../solara-isles/isles.js'
import { paintPaths } from '../saffron-rift/rift.js'
import { roads as routes } from '../highland-park/valley.js'
import * as T from 'three'

export function createPaving({ region, session, mountain, collections }) {
  const { traverse, breaks, pathLength } = mountain
  const { regions } = collections

  // Paint paths directly onto the terrain so they conform to every slope.
  const roadCanvas = document.createElement('canvas')
  roadCanvas.width = roadCanvas.height = 3072
  const paving = new T.CanvasTexture(roadCanvas)
  paving.colorSpace = T.SRGBColorSpace

  function roads() {
    const c = roadCanvas.getContext('2d')
    c.setTransform(3.84, 0, 0, 3.84, 1536, 1536)
    c.clearRect(-400, -400, 800, 800)
    c.lineCap = 'round'
    if (region.isles) {
      c.scale(800 / 1080, 800 / 1080)
      paintIsles(c)
      paving.needsUpdate = true
      return
    }
    if (region.rift) {
      paintPaths(c)
      paving.needsUpdate = true
      return
    }
    function line(x, z, u, v, width, color) {
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(u, v)
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
    if (!session.mode) {
      for (const [id, path] of routes.entries()) {
        c.beginPath()
        for (const p of path) c.lineTo(p.x, p.z)
        for (const [width, color] of [0, 1, 4, 6, 7, 10, 11].includes(id)
          ? [
              [4.9, '#a08660'],
              [3.9, '#d2b88a'],
            ]
          : [
              [8.4, '#c9b693'],
              [6.6, '#878782'],
              [0.22, '#efe4c8'],
            ]) {
          c.setLineDash(width < 1 ? [3, 4] : [])
          c.strokeStyle = color
          c.lineWidth = width
          c.stroke()
        }
        c.setLineDash([])
      }
      for (let j = 1; j < traverse.length; j++) {
        if (breaks.some((t) => Math.abs(t - j / 180) * pathLength < 8)) continue
        const p = traverse[j - 1],
          q = traverse[j]
        line(p.x, p.z, q.x, q.z, 3.5, p.y > 112 ? '#96b1c5' : '#d9b477')
      }
      // Footpaths connect trailheads to the nearest junctions.
      for (const [x, z, u, v] of [
        [-140, 9, -159, 10],
        [-143, 40, -160, 37],
        [-302, 14, -290, 10],
        [-302, -14, -283, -15],
        [-297, 46, -283, 41],
        [0, 27, 14, 30],
        [38, 262, 34, 238],
        [-48, -40, -65, -52],
      ]) {
        line(x, z, u, v, 3, '#dbb680')
      }
      line(-13, 104, 8, 120, 3.6, '#ebce94')
      line(114, 120, 124, 120, 3.6, '#ebce94')
      line(-42, 8, 38, 8, 4, '#e8c993')
      line(0, -42, 0, 28, 5, '#e8c993')
      for (const id of [4, 6]) {
        const [, x, z] = regions[id]
        c.fillStyle = '#ccae76'
        c.fillRect(x - 25, z - 16, 50, 32)
      }
      townGrid(c, 164, -80)
    } else {
      if (session.mode === 16) paintAscent(c)
    }
    paving.needsUpdate = true
  }

  function townGrid(c, x, z) {
    c.fillStyle = '#bcb7a9'
    c.fillRect(x - 32, z - 32, 64, 64)
    c.fillStyle = '#dad4bf'
    for (let i = -31; i <= 31; i += 2)
      for (let j = -31; j <= 31; j += 2) c.fillRect(x + i - 1, z + j - 1, 1.92, 1.92)
    for (const offset of [-30, -10, 10, 30]) {
      c.fillStyle = '#606975'
      c.fillRect(x + offset - 3, z - 33, 6, 66)
      c.fillRect(x - 33, z + offset - 3, 66, 6)
    }
    c.fillStyle = '#fff5ce'
    for (const offset of [-30, -10, 10, 30])
      for (let i = -26; i <= 26; i += 4) {
        if (Math.abs(i) % 20 === 10) continue
        c.fillRect(x + offset - 0.11, z + i, 0.22, 1.85)
        c.fillRect(x + i, z + offset - 0.11, 1.85, 0.22)
      }
    for (const i of [-10, 10])
      for (const j of [-10, 10])
        for (let k = -2; k <= 2; k++) {
          c.fillRect(x + i + k - 0.25, z + j + 3.4, 0.5, 1.5)
          c.fillRect(x + i - 5, z + j + k - 0.25, 1.5, 0.5)
        }
  }
  return { paving, roads }
}
