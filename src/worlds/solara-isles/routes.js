const { cos, sin, PI, abs, max } = Math
import { isleSites } from './terrain.js'
import { navy, wood } from './palette.js'
import { curve } from './paths.js'

export function createIslandRoutes(kit) {
  const { platforms, practice, height, routes, token, power, sign, tie, deck, arrow } = kit
  function addLaunches(line, c) {
    for (const p of [line[0], line.at(-1)]) {
      if (p.y - max(5, height(p.x, p.z)) <= 2.85) continue
      // A shore-side launch stage works even at the foot of a steep cliff.
      const next = p === line[0] ? line[1] : line.at(-2)
      const a = Math.atan2(p.z - next.z, p.x - next.x)
      for (const turn of [0, 0.72, -0.72, 1.5, -1.5]) {
        const x = p.x + 9.5 * cos(a + turn),
          z = p.z + 9.5 * sin(a + turn)
        const y = max(6.4, height(x, z) + 0.9)
        if (
          y >= p.y - 2.8 ||
          platforms.some((q) => abs(q.x - x) < q.w / 2 + 2.95 && abs(q.z - z) < q.d / 2 + 2.95)
        )
          continue
        const entry = deck(x, y, z, 5.8, 'pier', 0, c)
        power(entry, 'jump')
        arrow(entry, p, navy)
        break
      }
    }
  }
  function timed(id, name, style, knots, lift = 1.1, width = 7.6) {
    const [, , , , n, , , color] = isleSites[id],
      c = Number('0x' + color.slice(1))
    const pts = curve(knots, n - 1)
    // A rise may be approached in either direction. Propagate headroom to
    // neighbouring landings instead of demanding a slow mantle on every jump.
    const levels = pts.map(({ x, z }, j) =>
      max(6.35, height(x, z) + lift + 0.64 * (1 - cos(j * 1.2))),
    )
    for (let k = 1; k < n; k++) levels[k] = max(levels[k], levels[k - 1] - 1.42)
    for (let k = n - 2; k >= 0; k--) levels[k] = max(levels[k], levels[k + 1] - 1.42)
    const line = pts.map(({ x, z }, j) => {
      const y = levels[j]
      const look = Array.isArray(style) ? style[j % style.length] : style
      const p = deck(x, y, z, width + (j % 4 === 0 ? 0.9 : 0), look, j + id, c)
      token(id, p)
      return p
    })
    addLaunches(line, c)
    practice(name, 'Follow the mint arrows · Run either way', line)
    routes.push(line)
    return line
  }
  function braceGallery(id, x, y, z, px, pz, a) {
    // Cantilevered walkways attach to the structure rather than continuing
    // through all the floors beneath them.
    const brace = id === 9 ? wood : id === 12 ? navy : 0xb15839
    for (const k of [-1, 1]) {
      const u = -k * 2.52 * sin(a),
        v = k * 2.52 * cos(a)
      tie([x + u, y - 0.93, z + v], [px + u, y - 0.93, pz + v], brace, 0.49)
      tie([x + u, y - 13, z + v], [px + u, y - 0.93, pz + v], brace, 0.4)
    }
  }
  function markSpiral(pts, p, id, i, y, px, pz, a, c) {
    if (i && y - pts.at(-1).y > 3) power(pts.at(-1), 'jump')
    pts.push(p)
    token(id, p)
    if (i && i % 5 === 0) sign(px + 3 * cos(a), y, pz + 3 * sin(a), c)
  }
  // Spiral towers with acceleration lanes between launch pads.
  function spiral(id, name, style, r, step, boost) {
    const [, x, z, , n, , , tone] = isleSites[id],
      c = Number('0x' + tone.slice(1))
    const pts = [],
      a0 = id === 9 ? 1.44 : PI * 0.5
    let y = height(x + r * cos(a0), z + r * sin(a0)) + 1.33
    for (let i = 0; i < n; i++) {
      const a = a0 + (i * 12) / r,
        px = x + r * cos(a),
        pz = z + r * sin(a)
      if (i) y += boost.includes(i) ? 26 : step
      y = max(y, height(px, pz) + 1)
      const p = deck(px, y, pz, 8.2, i ? 'gallery' : style, i, c)
      if (i) braceGallery(id, x, y, z, px, pz, a)
      markSpiral(pts, p, id, i, y, px, pz, a, c)
    }
    for (let j = 0; j < n - 1; j++) arrow(pts[j], pts[j + 1], navy)
    const t = pts.at(-1)
    routes.push(pts)
    sign(t.x + 3, t.y, t.z, c)
    t.peakName = name
    return { top: t, y }
  }
  return { timed, spiral }
}
