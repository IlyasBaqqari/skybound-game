import * as T from 'three'
const { sin, PI, hypot, min, max } = Math
const { lerp } = T.MathUtils
import { isleSites } from './terrain.js'
import { navy, teal, wood, sand, foam, hot, basalt, hue } from './palette.js'

export function createIslandKit({
  blocks: g,
  box,
  rock,
  group,
  mesh,
  platforms,
  practice,
  abilities,
  height,
  rand,
  slice,
}) {
  const routes = [],
    counts = isleSites.map(() => 0)
  const beam = (c, x, y, z, w, h, d) => box(g, c, x, y, z, w, h, d)
  const cyl = (c, x, y, z, r, R, h, n = 10) =>
    mesh(g, new T.CylinderGeometry(r, R, h, n), c, x, y, z)
  function solid(x, y, z, w, d, kind = 'bridge') {
    const p = { x, y, z, w, d, kind }
    platforms.push(p)
    return p
  }
  function token(i, p) {
    slice(i, p.x, p.y, p.z)
    counts[i]++
  }
  function power(p, kind) {
    p.launch = kind === 'jump' ? 'Super Jump' : 'Super Dash'
    abilities.place(kind, p.x, p.y, p.z, p)
    for (const s of [-1, 1])
      beam(
        kind === 'jump' ? 0x227fff : 0xa94fff,
        p.x + s * p.w * 0.41,
        p.y + 0.065,
        p.z,
        0.32,
        0.06,
        p.d * 0.83,
      )
  }
  function sign(x, y, z, c) {
    beam(navy, x, y + 2.2, z, 0.16, 4.4, 0.16)
    for (let j = 0; j < 3; j++)
      beam(j === 1 ? foam : c, x + 1.24 - j * 0.18, y + 4 - j * 0.43, z, 2.48 - j * 0.36, 0.44, 0.1)
  }
  function post(c, x, z, y, b, w = 0.44) {
    if (y > b) beam(c, x, (y + b) / 2, z, w, y - b, w)
  }
  function tie(a, b, c, r = 0.06) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      m = p.clone().lerp(q, 0.5)
    const o = cyl(c, m.x, m.y, m.z, r, r, p.distanceTo(q), 6)
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p.sub(q).normalize())
  }
  function bunting(x, y, z, u, v, w) {
    post(wood, x, z, y + 0.16, height(x, z) - 0.4, 0.23)
    post(wood, u, w, v + 0.16, height(u, w) - 0.4, 0.23)
    const n = Math.ceil(hypot(x - u, w - z) / 2.3)
    const point = (t) => [lerp(x, u, t), lerp(y, v, t) - sin(PI * t) * 1.8, lerp(z, w, t)]
    for (let i = 0; i < n; i++) {
      const a = point(i / n),
        b = point((i + 1) / n)
      tie(a, b, navy, 0.034)
      const m = point((i + 0.5) / n)
      const f = beam(hue(i), m[0], m[1] - 0.44, m[2], 1.05, 0.95, 0.06)
      f.rotation.y = Math.atan2(z - w, u - x)
      f.rotation.x = 0.25
    }
  }
  function house(p, i) {
    const { x, y, z, w, d } = p,
      c = hue(i),
      floor = height(x, z) - 3,
      h = y - floor
    p.kind = 'house'
    beam(c, x, y - h / 2 - 0.18, z, w, h - 0.36, d)
    beam(foam, x, y - 0.21, z, w + 0.18, 0.42, d + 0.18)
    beam(c, x, y + 0.016, z, w - 0.42, 0.048, d - 0.42)
    const floors = min(4, max(1, Math.floor((h - 1.4) / 3.4)))
    for (const s of [-1, 1]) {
      for (let j = 0; j < floors; j++) {
        const b = y - 2 - j * 3.42
        for (const k of [-1, 1]) {
          beam(navy, x + k * w * 0.254, b, z + (s * d) / 2, 1.73, 1.82, 0.14)
          beam(
            k === 1 ? 0x45c5dc : 0x58a3bd,
            x + k * w * 0.254,
            b + 0.05,
            z + s * (d / 2 + 0.074),
            1.33,
            1.34,
            0.05,
          )
          beam(foam, x + k * w * 0.254, b + 0.91, z + s * (d / 2 + 0.22), 2.12, 0.19, 0.61)
        }
        beam(navy, x + (s * w) / 2, b, z, 0.14, 1.59, 2.83)
      }
    }
    beam(wood, x, y - 3.17, z + d / 2, 1.64, 2.8, 0.22)
    if (i % 3 === 0) {
      cyl(navy, x + w * 0.33, y + 0.83, z - d * 0.34, 0.94, 0.86, 1.66)
      cyl(0x64ceea, x + w * 0.33, y + 1.73, z - d * 0.34, 0.98, 0.98, 0.2)
    }
  }
  function stoneDeck(p, bed, style, c) {
    const { x, y, z, w } = p
    p.kind = 'rock'
    const b = bed - 2.3,
      h = max(1, y - b)
    const stone = style === 'cliff' ? basalt : style === 'temple' ? 0xc96738 : 0xaa695b
    cyl(stone, x, y - h / 2 - 0.35, z, w * 0.61, w * 0.73, h, 8)
    cyl(
      style === 'cliff' ? 0x9d5649 : style === 'temple' ? sand : 0xffb477,
      x,
      y - 0.48,
      z,
      w * 0.603,
      w * 0.65,
      0.69,
      8,
    )
    cyl(c, x, y - 0.12, z, w * 0.58, w * 0.59, 0.24, 8)
    return p
  }
  function piles(x, y, z, w, style) {
    if ((style === 'raft' || style === 'barge' || style === 'drum') && y > 6.65) {
      for (const k of [-1, 1])
        for (const j of [-1, 1]) {
          const u = x + k * w * 0.31,
            v = z + j * w * 0.31
          post(style === 'drum' ? navy : wood, u, v, y - 0.74, height(u, v) - 0.68, 0.65)
        }
    }
  }
  function pier(x, y, z, w, style, c) {
    if (style !== 'gallery')
      for (const k of [-1, 1])
        for (const s of [-1, 1]) {
          const u = x + k * w * 0.38,
            v = z + s * w * 0.38
          post(wood, u, v, y - 0.19, height(u, v) - 1, 0.54)
          beam(c, u, y - 0.47, v, 0.59, 0.36, 0.59)
        }
    beam(navy, x, y - 0.58, z, w, 0.5, w)
  }
  function planks(x, y, z, w, style, i, c) {
    if (style === 'drum') cyl(foam, x, y - 0.09, z, w * 0.54, w * 0.54, 0.18)
    else {
      beam(i % 2 ? 0xf7bd78 : 0xe99e5e, x, y - 0.16, z, w, 0.32, w)
      if (style !== 'barge')
        for (let k = -2; k <= 2; k++)
          beam(wood, x, y + 0.018, z + k * w * 0.177, w - 0.66, 0.027, 0.052)
      for (const k of [-1, 1]) beam(c, x + k * (w / 2 - 0.15), y + 0.018, z, 0.31, 0.06, w + 0.04)
    }
  }
  function floatingDeck(x, y, z, w, style, i, c) {
    if (style === 'raft' || style === 'barge') {
      beam(i % 2 ? navy : c, x, y - 0.97, z, w - 0.06, 1.34, w - 0.06)
      for (const k of [-1, 1])
        beam(i % 2 ? c : foam, x + k * w * 0.44, y - 0.47, z, 0.39, 0.68, w + 0.03)
    } else if (style === 'drum') {
      cyl(navy, x, y - 1, z, w * 0.52, w * 0.51, 1.9)
      cyl(c, x, y - 0.43, z, w * 0.54, w * 0.54, 0.6)
      for (const k of [-1, 1]) beam(sand, x + k * w * 0.48, y - 1, z, 0.4, 1.8, 0.47)
    } else {
      pier(x, y, z, w, style, c)
    }
  }
  function deck(x, y, z, size, style, i = 0, c = teal) {
    const first = g.children.length
    const p = buildDeck(x, y, z, size, style, i, c)
    g.userData.linkSurface?.(p, first)
    return p
  }
  function buildDeck(x, y, z, size, style, i, c) {
    const p = solid(x, y, z, size, size)
    const bed = height(x, z),
      w = size
    if (style === 'house') {
      house(p, i)
      return p
    }
    if (style === 'cliff' || style === 'coral' || style === 'temple') {
      return stoneDeck(p, bed, style, c)
    }
    piles(x, y, z, w, style)
    floatingDeck(x, y, z, w, style, i, c)
    planks(x, y, z, w, style, i, c)
    return p
  }
  function arrow(p, q, c) {
    const a = group(g, p.x, p.y + 0.07, p.z)
    g.userData.attachPart?.(p, a)
    a.rotation.y = Math.atan2(p.x - q.x, p.z - q.z)
    for (const k of [-1, 1]) box(a, c, k * 0.5, 0, -1.45, 1.28, 0.06, 0.34).rotation.y = -k * 0.58
  }
  function station(p, n) {
    p.station = n
    for (const s of [-1, 1]) {
      const x = p.x + s * 3.16
      beam(navy, x, p.y + 0.86, p.z, 0.44, 1.72, 0.44)
      mesh(g, new T.OctahedronGeometry(0.65), 0x34ffce, x, p.y + 2.4, p.z).scale.y = 1.77
    }
  }
  function shade(x, y, z, c) {
    post(wood, x, z, y + 4.8, y, 0.2)
    for (let j = 0; j < 10; j++)
      mesh(
        g,
        new T.CylinderGeometry(0.22, 3.9, 1.55, 1, 1, true, (j * PI) / 5, PI / 5),
        j % 2 ? c : foam,
        x,
        y + 4.34,
        z,
      )
  }
  function ship(x, y, z, scale) {
    const ship = group(g, x, y, z)
    ship.scale.setScalar(scale)
    box(ship, wood, 0, 0.33, 0, 7.2, 3, 17)
    box(ship, foam, 0, 1.4, 0, 7.5, 0.46, 17.16)
    box(ship, navy, 0, -0.41, 0, 7.35, 0.5, 17.14)
    for (const k of [-1, 1]) box(ship, wood, 0, 0.44, k * 8, 6, 3.1, 6).rotation.y = PI / 4
    box(ship, wood, 0, 7.66, 0, 0.64, 16, 0.64)
    for (let j = 0; j < 2; j++) {
      const y = 6.6 + 5.65 * j
      box(ship, wood, 0, y + 2.45, 0, 11 - j * 2, 0.37, 0.46)
      box(ship, j ? hot : foam, 0, y, 0.18, 10 - j * 2, 4.89, 0.24)
      box(ship, j ? foam : hot, 0, y, 0.34, 1.93, 1.93, 0.16).rotation.z = 0.785
    }
    solid(x, y + 1.83 * scale, z, 7.2 * scale, 17 * scale)
  }

  function finish() {
    counts.forEach((n, i) => {
      if (i !== 22 && n !== isleSites[i][4])
        throw Error('Slice total ' + isleSites[i][0] + ': ' + n)
    })
    return routes
  }
  return {
    g,
    box,
    rock,
    group,
    mesh,
    platforms,
    practice,
    height,
    rand,
    routes,
    beam,
    cyl,
    solid,
    token,
    power,
    sign,
    post,
    tie,
    bunting,
    deck,
    arrow,
    station,
    shade,
    ship,
    finish,
  }
}
