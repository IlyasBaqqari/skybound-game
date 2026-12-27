const { cos, sin, hypot } = Math
import { matter } from '../../core/art.js'
import { crag } from '../../core/shapes.js'
import {
  brasaX,
  brasaZ,
  exterior,
  interior,
  outerDashes,
  innerDashes,
  outerWalls,
  innerWalls,
} from './terrain.js'
import { sand, foam, hot, basalt } from './palette.js'

export function brasaClimbs(kit) {
  const {
    g,
    box,
    mesh,
    group,
    height,
    routes,
    beam,
    solid,
    token,
    power,
    sign,
    post,
    arrow,
    station,
  } = kit
  function supports(x, y, z, vault, i) {
    const gap = y - height(x, z)
    if (vault || gap > 10) {
      const a = Math.atan2(x - brasaX, z - brasaZ)
      const frame = group(g, x, y, z)
      frame.rotation.y = a
      for (const k of [-1, 1]) {
        box(frame, basalt, k * 2.7, -1.29, vault ? 7 : 0, 0.68, 1.34, vault ? 21 : 9)
        if (vault && i !== 23)
          box(frame, 0x84584e, k * 2.7, -4.7, 8, 0.56, 1.08, 17).rotation.x = 0.46
      }
      if (!vault)
        for (const k of [-1, 1]) post(basalt, x + 2.7 * k, z, y - 0.3, height(x, z) - 1, 1.21)
    } else
      mesh(
        g,
        crag(8, 5.8, 8, { seed: x, rough: 0.5, spread: 0.16, step: 1.8 }),
        0x7a5f66,
        x,
        y - 3,
        z,
      ).userData.matter = matter.stone
  }
  function markers(p, pts, i, vault, gaps) {
    const { x, y, z } = p
    const marks = vault ? [0, 4, 8, 12, 16, 21] : [0, 10, 23, 37, 51]
    if (marks.includes(i)) station(p, marks.indexOf(i) + 1)
    if (gaps.includes(i)) {
      power(p, 'dash')
    } else if (pts[i + 1]?.y - y > 4) power(p, 'jump')
    if (pts[i + 1]) arrow(p, pts[i + 1], foam)
    else sign(x + 3, y, z + 3, hot)
  }
  function wallStripes(p, x, z, alongX, side) {
    for (let n = -3; n <= 3; n++) {
      const u = alongX ? x + n * 2.03 : x - side * 1.04,
        v = alongX ? z - side * 1.04 : z + n * 2.03
      beam(0x7fe0c4, u, p.y + 1.61, v, alongX ? 1.84 : 0.12, 0.38, alongX ? 0.12 : 1.84)
      beam(0xf0764a, u, p.y - 1.28, v, alongX ? 1.74 : 0.09, 0.14, alongX ? 0.09 : 1.74)
    }
  }
  function wallPosts(p, x, z, alongX, span) {
    for (const k of [-1, 1])
      beam(
        0x4c3438,
        x + (alongX ? k * span * 0.4 : 0),
        p.y + 0.3,
        z + (alongX ? 0 : k * span * 0.4),
        1.4,
        12.6,
        1.4,
      )
  }
  function wall(p, q) {
    const alongX = Math.abs(q.x - p.x) > 10
    const midX = (p.x + q.x) / 2,
      midZ = (p.z + q.z) / 2
    const side = alongX ? Math.sign(midZ - brasaZ) : Math.sign(midX - brasaX)
    const x = midX + (alongX ? 0 : side * 3.65),
      z = midZ + (alongX ? side * 3.65 : 0)
    const span = hypot(q.x - p.x, q.z - p.z) - 6
    const wall = solid(x, p.y + 8, z, alongX ? span : 2, alongX ? 2 : span, 'wall')
    wall.bottom = p.y - 5
    p.wallLine = { side, alongX }
    beam(basalt, x, p.y + 1.5, z, wall.w, 13, wall.d)
    wallStripes(p, x, z, alongX, side)
    wallPosts(p, x, z, alongX, span)
  }
  // Stepping stones on the outside and bolted galleries on the inside.
  for (const [area, pts] of [
    [3, exterior],
    [4, interior],
  ]) {
    const line = pts.map(({ x, y, z }, i) => {
      const vault = area === 4
      const gaps = vault ? innerDashes : outerDashes
      const size = gaps.includes(i) || gaps.includes(i - 1) ? 6.6 : 8
      const p = solid(x, y, z, size, size)
      p.climbRoute = area
      p.segment = i
      const c = vault ? 0xf0803f : 0xf2c45c
      supports(x, y, z, vault, i)
      beam(basalt, x, y - 0.59, z, size + 0.2, 0.95, size + 0.2)
      beam(vault ? 0xa8664f : 0xd9a070, x, y - 0.12, z, size, 0.24, size)
      for (const k of [-1, 1]) beam(c, x + k * (size / 2 - 0.12), y + 0.016, z, 0.24, 0.04, 8)
      token(area, p)
      markers(p, pts, i, vault, gaps)
      return p
    })
    for (const i of area === 4 ? innerDashes : outerDashes) line[i].dashTo = line[i + 1]
    for (const j of area === 4 ? innerWalls : outerWalls) {
      const p = line[j],
        q = line[j + 1]
      wall(p, q)
    }
    if (area === 4)
      for (const [i, p] of line.entries()) if (line[i + 1]?.y - p.y > 30) halfway(p, i)
    routes.push(line)
  }
  // The inner walls are taller than one Super Jump. A ledge over the caldera
  // splits each climb in two. Even halves keep the drop from a full charge safe.
  function halfway(p, i) {
    const out = 10 / hypot(p.x - brasaX, p.z - brasaZ)
    const x = p.x + (brasaX - p.x) * out,
      z = p.z + (brasaZ - p.z) * out,
      y = p.y + 17
    const ledge = solid(x, y, z, 6.6, 6.6)
    ledge.halfway = i
    p.halfway = ledge
    supports(x, y, z, true, i)
    beam(basalt, x, y - 0.59, z, 6.8, 0.95, 6.8)
    beam(0xa8664f, x, y - 0.12, z, 6.6, 0.24, 6.6)
    for (const k of [-1, 1]) beam(0x55b4e6, x + k * 3.18, y + 0.016, z, 0.24, 0.04, 6.6)
    power(ledge, 'jump')
  }
}

export function firebirdLaunch(kit) {
  const { beam, solid, sign, arrow } = kit
  // A clear takeoff shelf on the east lip, with the next hoop framed by flags.
  // A continuous basalt cap links both ascent routes to the runway.
  for (let j = 0; j < 18; j++) {
    const a = -1.92 + (j * 1.92) / 17,
      x = brasaX + 51.5 * cos(a),
      z = brasaZ + 51.5 * sin(a)
    if (j === 6 || j === 7) continue
    const y = 200.41 + j * 0.088
    solid(x, y, z, 6.94, 6.94)
    beam(basalt, x, y - 2.85, z, 6.94, 5.1, 6.94)
    beam(0xa8705f, x, y - 0.15, z, 6.96, 0.3, 6.96)
    if (j % 3 === 2) arrow({ x, y, z }, { x: x - sin(a), z: z + cos(a) }, sand)
  }
  const launch = solid(-215, 202, -278, 24, 10)
  launch.sailRun = 'Firebird'
  beam(basalt, -215, 200.9, -278, 23.96, 1.8, 9.96)
  beam(sand, -215, 201.91, -278, 24, 0.18, 10)
  for (let i = 0; i < 5; i++) arrow({ x: -225 + i * 4, y: 202, z: -278 }, { x: -180, z: -278 }, hot)
  for (const k of [-1, 1]) sign(-220, 202, -278 + k * 4, hot)
}
