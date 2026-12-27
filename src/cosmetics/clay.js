// Soft shapes that melt into each other. A garment is described by how far any point is
// from its surface, then skinned with one continuous mesh, so a sleeve grows out of a
// jacket and fingers grow out of a palm with no joins.

const { abs, cbrt, exp, hypot, max, min } = Math

export const mix = (a, b, t) => a + (b - a) * t
// From 0 at `a` to 1 at `b`, easing in and out.
export const ease = (v, a, b) => {
  const t = max(0, min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
// A bump that is 1 at `at` and dies away over `reach`.
export const near = (v, at, reach) => exp(-(((v - at) / reach) ** 2))

// The nearer of two shapes, melted together over `k` metres.
export function join(a, b, k) {
  const h = max(k - abs(a - b), 0) / (k || 1)
  return min(a, b) - (h * h * k) / 4
}
// Where two shapes overlap, or `a` with a bite taken out of it when `b` is negated.
export const meet = (a, b, k) => -join(-a, -b, k)

// A box round the origin, given half sizes and how far its edges are rounded.
export function brick(x, y, z, w, h, d, r) {
  const a = abs(x) - w + r,
    b = abs(y) - h + r,
    c = abs(z) - d + r
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r
}

// A tapered limb with a rounded square section. Each end is [x, y, z, half width, half depth].
export function limb(x, y, z, a, b) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2]
  const t = max(
    0,
    min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)),
  )
  const w = a[3] + (b[3] - a[3]) * t,
    d = a[4] + (b[4] - a[4]) * t,
    r = min(w, d)
  const p = abs(x - a[0] - ux * t) / w,
    q = abs(y - a[1] - uy * t) / r,
    s = abs(z - a[2] - uz * t) / d
  return (cbrt(p * p * p + q * q * q + s * s * s) - 1) * r
}

// A round rod. Each end is [x, y, z, radius].
export function rod(x, y, z, a, b) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2]
  const t = max(
    0,
    min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz)),
  )
  return hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - a[3] - (b[3] - a[3]) * t
}

// Wrap the zero surface of `field` in a mesh. Coarse blocks that sit well clear of the
// surface are skipped, so the cost follows the area rather than the volume.
export function skin(field, [x0, y0, z0], [x1, y1, z1], cell) {
  const B = 4,
    nx = Math.ceil((x1 - x0) / cell / B) * B + 1,
    ny = Math.ceil((y1 - y0) / cell / B) * B + 1,
    nz = Math.ceil((z1 - z0) / cell / B) * B + 1
  const grid = new Float32Array(nx * ny * nz),
    done = new Uint8Array(grid.length),
    far = cell * B * 1.25
  for (let k = 0; k < nz - 1; k += B)
    for (let j = 0; j < ny - 1; j += B)
      for (let i = 0; i < nx - 1; i += B) {
        const m = B / 2,
          d = field(x0 + (i + m) * cell, y0 + (j + m) * cell, z0 + (k + m) * cell),
          clear = abs(d) > far
        for (let c = 0; c <= B; c++)
          for (let b = 0; b <= B; b++)
            for (let a = 0; a <= B; a++) {
              const at = i + a + nx * (j + b + ny * (k + c))
              if (clear) {
                if (!done[at]) grid[at] = d
              } else if (done[at] < 1) {
                grid[at] = field(x0 + (i + a) * cell, y0 + (j + b) * cell, z0 + (k + c) * cell)
                done[at] = 1
              }
            }
      }
  const points = [],
    normals = [],
    bends = [],
    faces = [],
    named = new Int32Array(grid.length).fill(-1),
    e = cell * 0.8
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k)
        let sx = 0,
          sy = 0,
          sz = 0,
          n = 0
        // Average where the surface crosses the edges of this cell.
        for (let axis = 0; axis < 3; axis++)
          for (let u = 0; u < 2; u++)
            for (let v = 0; v < 2; v++) {
              const a = axis === 0 ? 0 : u,
                b = axis === 1 ? 0 : axis === 0 ? u : v,
                c = axis === 2 ? 0 : v
              const p = at + a + nx * (b + ny * c),
                g = grid[p],
                h = grid[p + (axis === 0 ? 1 : axis === 1 ? nx : nx * ny)]
              if (g < 0 === h < 0) continue
              const t = g / (g - h)
              sx += a + (axis === 0 ? t : 0)
              sy += b + (axis === 1 ? t : 0)
              sz += c + (axis === 2 ? t : 0)
              n++
            }
        if (!n) continue
        let x = x0 + (i + sx / n) * cell,
          y = y0 + (j + sy / n) * cell,
          z = z0 + (k + sz / n) * cell
        // Settle the point on the true surface and read which way it faces.
        let gx = 0,
          gy = 0,
          gz = 0,
          bend = 0
        for (let pass = 0; pass < 2; pass++) {
          const d = field(x, y, z),
            [a, b, c, f, g, h] = [
              field(x + e, y, z),
              field(x - e, y, z),
              field(x, y + e, z),
              field(x, y - e, z),
              field(x, y, z + e),
              field(x, y, z - e),
            ]
          gx = (a - b) / (2 * e)
          gy = (c - f) / (2 * e)
          gz = (g - h) / (2 * e)
          bend = (a + b + c + f + g + h - 6 * d) / e
          if (pass) break
          const push = max(-cell * 0.5, min(cell * 0.5, d / max(0.2, gx * gx + gy * gy + gz * gz)))
          x -= gx * push
          y -= gy * push
          z -= gz * push
        }
        const l = hypot(gx, gy, gz) || 1
        named[at] = points.length
        points.push([x, y, z])
        normals.push([gx / l, gy / l, gz / l])
        bends.push(bend)
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k),
          inside = grid[at] < 0
        for (const [step, u, v] of [
          [1, nx, nx * ny],
          [nx, nx * ny, 1],
          [nx * ny, 1, nx],
        ]) {
          if (inside === grid[at + step] < 0) continue
          const a = named[at],
            b = named[at - u],
            c = named[at - u - v],
            d = named[at - v]
          if (min(a, b, c, d) < 0) continue
          if (inside) faces.push(a, b, c, a, c, d)
          else faces.push(a, c, b, a, d, c)
        }
      }
  return { points, normals, bends, faces }
}
