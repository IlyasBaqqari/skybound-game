// A concave wall is one contact surface. The masonry panels are visual only.
// f points down the launch deck and b points towards the centre of curvature.
const { sin, cos, atan2, hypot } = Math
export const curves = []
export function addBend(a, heading, side, kit) {
  const { box, group, blocks, collectible, platforms } = kit
  const fx = sin(heading),
    fz = -cos(heading),
    bx = -fz * side,
    bz = fx * side
  const r = 14.5,
    arc = 1.12
  const x = a.x + fx * 4.6 + bx * (r - 2.65),
    z = a.z + fz * 4.6 + bz * (r - 2.65)
  const at = (t, offset = 0, extra = 0) => ({
    x: x + (r + offset) * (fx * sin(t) - bx * cos(t)) + extra * (fx * cos(t) + bx * sin(t)),
    z: z + (r + offset) * (fz * sin(t) - bz * cos(t)) + extra * (fz * cos(t) + bz * sin(t)),
  })
  const curve = {
    x,
    z,
    r,
    arc,
    fx,
    fz,
    bx,
    bz,
    side,
    y: a.y + 9,
    kind: 'bend',
    w: 2 * r + 5,
    d: 2 * r + 5,
  }
  curves.push(curve)
  platforms.push(curve)
  a.curve = curve
  a.rail = { nx: -bx, nz: -bz }
  const n = 24,
    h = arc / n,
    first = blocks.children.length
  for (let j = 0; j < n; j++) {
    const t = (j + 0.5) * h,
      p = at(t, 1)
    const g = group(blocks, p.x, a.y, p.z)
    g.rotation.y = -(heading + side * t) + Math.PI / 2
    box(g, j % 2 ? 0x33516b : 0x304b64, 0, -2, 0, (r + 2) * h + 0.02, 22, 2)
    box(g, 0xe6edf0, 0, 8.92, 0, (r + 2) * h + 0.03, 0.23, 2.08)
    for (const y of [1.7, 4.6])
      box(
        g,
        y > 2 ? 0x1f7787 : 0x2affcd,
        0,
        y,
        -side * 1.025,
        r * h + 0.01,
        y > 2 ? 0.12 : 0.39,
        0.09,
      )
    if (j % 4 === 1) {
      const u = at(t, -0.52)
      collectible(u.x, a.y + 0.6, u.z)
      box(g, 0xffbc41, 0, 3, -side * 1.03, 0.28, 0.81, 0.1).rotation.z = -0.46
    }
  }
  blocks.userData.linkFixed?.(first)
  return at(arc, -2.65, 5.6)
}
function local(c, p) {
  const u = p.x - c.x,
    v = p.z - c.z
  return atan2(u * c.fx + v * c.fz, -u * c.bx - v * c.bz)
}
export function inCurve(c, p) {
  const t = local(c, p),
    r = hypot(p.x - c.x, p.z - c.z)
  return t >= 0 && t <= c.arc && r > c.r - 0.23 && r < c.r + 2.23
}
export function contactCurve(p, sprint) {
  for (const c of curves) {
    const t = local(c, p)
    if (t < 0 || t > c.arc || p.y >= c.y - 0.001) continue
    const r = hypot(p.x - c.x, p.z - c.z)
    if (r < c.r - (sprint ? 0.92 : 0.67) || r > c.r + 0.04) continue
    const nx = (c.x - p.x) / r,
      nz = (c.z - p.z) / r
    return { p: c, nx, nz, tx: c.side * nz, tz: -c.side * nx }
  }
}
// Gives the direction out of the wall if it held them back.
export function slideCurve(p, oldX, oldZ) {
  let out = null
  for (const c of curves) {
    if (p.y >= c.y - 0.001 || !inCurve(c, p)) continue
    const old = hypot(oldX - c.x, oldZ - c.z)
    const within = old < c.r + 1,
      limit = within ? c.r - 0.231 : c.r + 2.231,
      away = hypot(p.x - c.x, p.z - c.z) * (within ? -1 : 1),
      k = limit / Math.abs(away)
    out = { x: (p.x - c.x) / away, z: (p.z - c.z) / away }
    p.x = c.x + (p.x - c.x) * k
    p.z = c.z + (p.z - c.z) * k
  }
  return out
}
