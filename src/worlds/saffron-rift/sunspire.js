import * as T from 'three'
const { cos, sin, PI, hypot, min } = Math
import { ascent, dashes } from './terrain.js'
import { teal, tile, bronze, gilt, ember } from './palette.js'

export function sunspire(kit) {
  const {
    g,
    mesh,
    height,
    platforms,
    stations,
    stone,
    cyl,
    gem,
    hoop,
    pad,
    power,
    solid,
    sail,
    arrow,
  } = kit
  // Sunspire. Eroded terraces carry the low traverse, bridges on the
  // upper turn lead across fault lines to three vertical jump shrines.
  // A broken processional stair joins the canyon trail to the first gate.
  for (let j = 0; j < 3; j++) {
    const x = -86 - j * 6,
      z = 83 + j * 3
    pad(x, z, 34.64 - j * 1.25, 6.1, j === 1 ? 'masonry' : 'rock', 6, false)
  }
  const ledges = ascent.map(({ x, z, y, jump, dash }, i) => {
    const hub = [0, 11, 27, 44, 55].includes(i)
    const size = ledgeSize(hub, jump, dash, i)
    const p = pad(
      x,
      z,
      y,
      size,
      hub ? 'masonry' : i % 8 < 3 ? 'rock' : i % 8 === 6 ? 'timber' : 'span',
    )
    p.summit = true
    if (jump || dash) power(p, jump ? 'jump' : 'dash')

    if (hub) {
      const n = stations.length
      p.name = ['Pilgrim’s Gate', 'West altar', 'Dawn terrace', 'Cloud gallery', 'Solar crown'][n]
      p.summit = n + 1
      stations.push(p)
      for (const k of [-1, 1]) {
        const u = x + cos(angleAt(i)) * k * 3.6,
          v = z + sin(angleAt(i)) * k * 3.6
        cyl(teal, u, y + 1.94, v, 0.21, 0.32, 4)
        gem(0x65ffcb, u, y + 4.4, v, 0.79)
      }
    }
    if ([7, 22, 39, 52].includes(i)) sail(x + 2.32, y, z + 2.32, 6, i, ember)
    return p
  })
  for (const i of dashes) ledges[i].dashTo = ledges[i + 1]
  function angleAt(i) {
    return Math.atan2(ascent[i].z, ascent[i].x)
  }
  for (let i = 0; i < 55; i++)
    arrow(ledges[i], ledges[i + 1], ascent[i].jump ? 0x31b7ff : ascent[i].dash ? 0xab48ff : teal)
  function ledgeSize(hub, jump, dash, i) {
    return hub ? 9 : jump || dash || dashes.includes(i - 1) ? 8 : 6.3 + sin(i * 1.6) * 0.9
  }
  function buttresses() {
    // Weathered buttresses flank the recessed gullies of the spire.
    // Keep the airspace between consecutive landings free for the whole jump.
    for (let j = 0; j < 87; j++) {
      const a = j * 2.4,
        r = 32 + ((j * 23) % 75),
        x = r * cos(a),
        z = r * sin(a)
      const w = 3.2 + (1 + sin(j * 17)) * 1.8
      if (ascent.some((p) => hypot(x - p.x, z - p.z) < w + 9)) continue
      const y = height(x, z)
      const cap = y + 6 + 8 * (1 + cos(j * 11))
      const foot =
        min(
          y,
          ...[0, 1, 2, 3, 4, 5].map((n) =>
            height(x + w * cos((n * PI) / 3), z + w * sin((n * PI) / 3)),
          ),
        ) - 4
      const b = cyl(
        j % 2 ? 0xad4e3c : 0xb45a43,
        x,
        (cap + foot) / 2,
        z,
        w * 0.77,
        w * 1.16,
        cap - foot,
        7,
      )
      b.rotation.y = a
      for (let k = 0; k < 3; k++) {
        const width = w * (0.87 + k * 0.068)
        const layer = cyl(
          [0xffae66, 0xc97247, 0x873d3b][k],
          x,
          cap - k * 2,
          z,
          width,
          width + 0.3,
          k === 1 ? 0.58 : 1.61,
          7,
        )
        layer.rotation.y = a
      }
      platforms.push({ x, y: cap + 0.805, z, w: w * 1.42, d: w * 1.42, kind: 'rock' })
    }
  }
  function astrolabe(crown) {
    // Monumental solar astrolabe floating between the gilded pylons.
    for (const k of [-1, 1]) {
      const x = k * 12,
        z = -5.7 * k,
        y = height(x, z)
      cyl(bronze, x, (y + crown + 12) / 2, z, 1.2, 2.35, crown + 12 - y)
      solid(x, crown + 12.55, z, 3.6, 3.6).radius = 1.8
      cyl(gilt, x, crown + 12.2, z, 1.8, 1.8, 0.7)
      gem(tile, x, crown + 15, z, 2.25)
    }
    for (let i = 0; i < 3; i++) {
      const band = hoop(i === 1 ? tile : gilt, 0, crown + 13, 0, 10 - i * 1.55, i ? 0.39 : 0.68)
      band.rotation.y = -0.75 + i * 0.85
      band.rotation.x = i * 0.53
    }
    mesh(g, new T.IcosahedronGeometry(4.6, 1), 0xffb111, 0, crown + 13, 0)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      const blade = gem(gilt, 8.5 * cos(a), crown + 13 + 11.6 * sin(a), 7.92 * cos(a), 1.28)
      blade.scale.y = i % 2 ? 1.5 : 2.8
      blade.rotation.z = a - 1.57
    }
  }
  const crown = ascent[55].y + 1.2
  pad(0, 0, crown, 17, 'masonry', 17, false)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8
    cyl(teal, 7 * cos(a), crown + 1.8, 7 * sin(a), 0.34, 0.55, 3.6)
    gem(gilt, 7 * cos(a), crown + 4, 7 * sin(a), 0.52)
  }
  // Cantilever the launch over the east scarp, leaving the dash below it clear.
  const launch = pad(22, 0, crown, 27, 'span', 6, false)
  launch.sailRun = 'Sunwake'
  for (const x of [13, 20, 27, 32]) {
    for (const k of [-1, 1])
      stone(ember, x, crown + 0.04, k * 0.57, 0.4, 0.06, 1.62).rotation.y = -k * 0.69
  }
  buttresses()
  astrolabe(crown)
}
