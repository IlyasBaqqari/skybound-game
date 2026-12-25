import * as T from 'three'
const { cos, sin, PI, abs, min, max } = Math
const { lerp } = T.MathUtils
import { teal, bronze, gilt, ivory, umber } from './palette.js'

// Bind coin ownership to the site. Every platform and pickup still uses the shared world arrays.
export function createRiftSite(
  { blocks: g, box, mesh, group, height, platforms, coin, practice, abilities, stations, rand },
  region,
) {
  const placeCoin = (x, y, z) => coin(region, x, y, z)
  const stone = (color, x, y, z, w, h, d) => box(g, color, x, y, z, w, h, d)
  const cyl = (color, x, y, z, a, b, h, n = 10) =>
    mesh(g, new T.CylinderGeometry(a, b, h, n), color, x, y, z)
  const gem = (color, x, y, z, r) => mesh(g, new T.OctahedronGeometry(r), color, x, y, z)
  const hoop = (color, x, y, z, r, t) => mesh(g, new T.TorusGeometry(r, t, 6, 48), color, x, y, z)
  function bridgeSupport(wood, u, v, y) {
    const length = max(0.46, y - height(u, v) + 1)
    stone(
      wood ? umber : 0xba6846,
      u,
      y - length / 2 - 0.3,
      v,
      wood ? 0.41 : 1,
      length,
      wood ? 0.41 : 1,
    )
    if (length > 8) {
      stone(wood ? bronze : gilt, u, y - 1.12, v, wood ? 0.72 : 1.32, 0.33, wood ? 0.72 : 1.32)
    }
  }
  function bridge(x, y, z, size, d, wood) {
    stone(wood ? umber : bronze, x, y - 0.32, z, size, 0.56, d)
    for (let j = -1; j <= 1; j++)
      stone(
        wood ? 0xc78049 : ivory,
        x,
        y - 0.095,
        z + (j * d) / 3,
        size + 0.044,
        0.19,
        d / 3 - 0.06,
      )
    for (const k of [-1, 1]) {
      stone(wood ? gilt : teal, x + k * (size * 0.5 - 0.24), y - 0.211, z, 0.44, 0.494, d + 0.048)
      for (const side of [-1, 1]) {
        if (size > 24 && k === 1) continue
        const u = x + k * (size * 0.5 - 0.6),
          v = z + side * (d * 0.5 - 0.6)
        bridgeSupport(wood, u, v, y)
      }
    }
  }
  function pillar(x, y, z, size, d, h, salt) {
    const r = min(size, d) * 0.59
    const pillar = cyl(salt ? 0x9473a1 : 0xa24b37, x, y - h / 2 - 0.28, z, r, r * 1.21, h, 8)
    pillar.scale.set(size / min(size, d), 1, d / min(size, d))
    for (let j = 1; j < h / 3; j++)
      cyl(
        salt ? 0x56a1ba : 0xd67648,
        x,
        y - j * 3,
        z,
        r * (1.03 + (j * 0.63) / h),
        r * (1.04 + (j * 0.63) / h),
        0.42,
        8,
      )
    stone(salt ? 0x75e8e3 : 0xec9954, x, y - 0.29, z, size, 0.58, d)
    stone(salt ? 0xe6fbfb : 0xffce82, x, y - 0.061, z, size - 0.3, 0.196, d - 0.3)
  }
  function masonry(x, y, z, size, d, h, roof) {
    stone(roof ? 0xffd9a3 : 0xb46346, x, y - h / 2 - 0.18, z, size - 0.32, h, d - 0.32)
    stone(roof ? teal : bronze, x, y - 0.47, z, size, 0.4, d)
    stone(roof ? 0xffe6b4 : ivory, x, y - 0.14, z, size, 0.28, d)
    for (const k of [-1, 1]) {
      stone(roof ? 0xefa661 : gilt, x + k * (size / 2 - 0.6), y - h / 2 - 0.3, z, 0.48, h, d - 0.21)
      if (roof && h > 4) {
        stone(0x47304b, x, y - 2.3, z + k * (d / 2 - 0.14), 2.4, 2.5, 0.16)
        stone(0xc06538, x, y - 1, z + (k * d) / 2, 2.9, 0.28, 0.6)
      }
    }
  }
  function drawPad({ x, y, z, w: size, d, kind }, h, style) {
    if (kind === 'bridge') bridge(x, y, z, size, d, style === 'timber')
    else if (style === 'rock' || style === 'salt') pillar(x, y, z, size, d, h, style === 'salt')
    else masonry(x, y, z, size, d, h, style === 'roof')
  }
  function pad(x, z, y, size = 7, style = 'rock', d = size, collect = true) {
    const ground = height(x, z)
    y = max(y, ground + 0.32)
    const h = max(0.6, y - ground + 0.9)
    const isBridge = style === 'timber' || style === 'span'
    const p = {
      x,
      y,
      z,
      w: size,
      d,
      kind: isBridge ? 'bridge' : style === 'roof' ? 'house' : style,
    }
    platforms.push(p)
    const first = g.children.length
    drawPad(p, h, style)
    g.userData.linkSurface?.(p, first)
    if (collect) placeCoin(x, y, z)
    return p
  }
  function power(p, kind) {
    p.launch = kind === 'jump' ? 'Climb · Super Jump' : 'Cross · Super Dash'
    abilities.place(kind, p.x, p.y, p.z, p)
    const color = kind === 'jump' ? 0x41adff : 0xb761ff
    for (let r of [1.55, 1.94]) hoop(color, p.x, p.y + 0.05, p.z, r, 0.075).rotation.x = PI / 2
  }
  // Traverse over a lintel, or go through the opening between its piers.
  function solid(x, y, z, w, d, kind = 'house', bottom) {
    const p = { x, y, z, w, d, kind, bottom }
    platforms.push(p)
    return p
  }
  function arch(x, y, z, width, rot = 0, color = teal) {
    const u = cos(rot),
      v = sin(rot)
    for (const k of [-1, 1]) {
      solid(x + (k * u * width) / 2, y + 6.6, z - (k * v * width) / 2, 1.54, 1.95)
    }
    const n = Math.abs(u * v) < 0.001 ? 1 : Math.ceil(width / 1.15)
    for (let j = 0; j < n; j++) {
      const w = (width + 2.8) / n,
        t = (j + 0.5 - n / 2) * w
      const top = solid(
        x + u * t,
        y + 7.695,
        z - v * t,
        abs(u) * w + abs(v) * 2.5,
        abs(v) * w + abs(u) * 2.5,
        'bridge',
        y + 6.56,
      )
      top.arch = true
    }
    const a = group(g, x, y, z)
    a.rotation.y = rot
    const brick = (c, u, v, w, h, d) => box(a, c, u, v, 0, w, h, d)
    for (const k of [-1, 1]) {
      brick(bronze, (k * width) / 2, 3, 1.45, 6, 1.8)
      brick(ivory, (k * width) / 2, 3, 1.22, 5.2, 2)
      for (let j = 0; j < 3; j++)
        brick(color, k * (width / 2 - 0.42 * j), 5.2 + 0.6 * j, 1.7, 0.67, 2.16)
      brick(gilt, (k * width) / 2, 1.1, 1.6, 0.41, 2.14)
    }
    brick(color, 0, 7, width + 2.3, 0.8, 2.35)
    brick(gilt, 0, 7.55, width + 2.8, 0.29, 2.5)
    brick(gilt, 0, 6.38, 0.88, 0.88, 2.5).rotation.z = 0.785
  }
  function sail(x, y, z, h, rot, c) {
    const a = group(g, x, y, z)
    a.rotation.y = rot
    box(a, umber, 0, h / 2, 0, 0.21, h, 0.21)
    for (let j = 0; j < 6; j++)
      box(
        a,
        j === 2 ? ivory : c,
        1.55 - j * 0.17,
        h * (0.87 - 0.095 * j),
        0.35 * sin(j),
        3.1 - j * 0.34,
        h * 0.102,
        0.12,
      )
  }
  function dome(x, y, z, r) {
    for (let i = 0; i < 4; i++) {
      const radius = r * Math.sqrt(1 - ((i + 0.5) / 4) ** 2)
      solid(x, y + (r * (i + 1)) / 4, z, 2 * radius, 2 * radius).radius = radius
    }
    mesh(g, new T.SphereGeometry(r, 12, 6, 0, PI * 2, 0, PI / 2), teal, x, y, z)
    cyl(gilt, x, y + r + 0.5, z, 0.12, 0.27, 1.5)
    gem(gilt, x, y + r + 1.5, z, 0.49)
  }
  function line(name, points, style, fast = true) {
    const road = points.map(([x, z, y, w = 7, skin = style, d = w]) => pad(x, z, y, w, skin, d))
    if (fast) for (const p of road) p.fastLine = true
    if (name) practice(name, 'Chain the marked landings in either direction', road)
    return road
  }
  function arrow(p, q, c = gilt) {
    const a = group(g, p.x, p.y + 0.04, p.z)
    g.userData.attachPart?.(p, a)
    a.rotation.y = Math.atan2(p.x - q.x, p.z - q.z)
    for (const k of [-1, 1])
      box(a, c, k * 0.54, 0, -min(p.w, p.d) * 0.31, 1.42, 0.055, 0.38).rotation.y = k * 0.6
  }
  // Damp stone steps that reach just below the surface let swimmers get
  // back onto the course without requiring a fresh launch from the rim.
  function jetty(x, z, end, steps = 3) {
    for (let j = 0; j < steps; j++) {
      const t = j / steps
      pad(lerp(x, end.x, t), lerp(z, end.z, t), lerp(5.29, end.y, t), 5.2, 'timber', 5.2, false)
    }
  }
  function wall(x, z, y, w, d) {
    const p = pad(x, z, y, w, 'masonry', d, false)
    for (const k of [-1, 1])
      for (let i = -3; i <= 3; i++) {
        stone(
          0x35ffd5,
          x + (w > d ? (i * w) / 7 : (k * w) / 2),
          y - 6.4,
          z + (w > d ? (k * d) / 2 : (i * d) / 7),
          w > d ? w / 7 - 0.28 : 0.15,
          0.44,
          w > d ? 0.15 : d / 7 - 0.28,
        )
      }
    return p
  }
  return {
    g,
    box,
    mesh,
    group,
    height,
    platforms,
    practice,
    stations,
    rand,
    stone,
    cyl,
    gem,
    hoop,
    pad,
    power,
    solid,
    arch,
    sail,
    dome,
    line,
    arrow,
    jetty,
    wall,
    placeCoin,
  }
}
